// Camada de dados. As telas só falam com este módulo.
// 'demo': vencimentos fictícios em memória. 'live': API do Apps Script (POST text/plain + sessão
// assinada, mesmo esquema dos outros apps). A última resposta fica no aparelho (só com sessão
// válida) para abrir rápido; quem decide acesso é sempre a API.

import { CONFIG } from './config.js?v=0.6.2';
import { aplicarServico } from './garagem.js?v=0.6.2';
import { arrumar, aplicarSalvar, aplicarExcluir, aplicarFeito } from './regras.js?v=0.6.2';

const SESSION_KEY = 'mp_session';
const CACHE_KEY = 'mp_cache';
const CONF_KEY = 'mp_conferido'; // quando os dados vieram da planilha pela última vez
const DEMO = CONFIG.MODE === 'demo';
let demoLogado = false;
let dados = null;
const ouvintes = new Set();
const emitir = (t) => ouvintes.forEach((f) => { try { f(t); } catch { /* a tela trata */ } });

const ler = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const gravar = (k, v) => {
  try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* sem storage */ }
  if (k === SESSION_KEY) espelharSessao(v);
};
// O service worker não lê o localStorage: guarda a sessão também no Cache Storage, só para ele
// buscar o texto do aviso quando chega um push. Sai junto no logout.
function espelharSessao(v) {
  if (DEMO || !('caches' in self)) return;
  caches.open('mp-sessao').then((c) => (v ? c.put('./__sessao', new Response(JSON.stringify({ api: CONFIG.API_URL, s: v }))) : c.delete('./__sessao'))).catch(() => {});
}

function sessaoExpMs() {
  const tok = ler(SESSION_KEY);
  if (!tok) return 0;
  try { return Number(JSON.parse(atob(tok.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))).exp) * 1000 || 0; } catch { return 0; }
}
const sessaoValida = () => sessaoExpMs() > Date.now();
function limparLocal() { gravar(SESSION_KEY, null); gravar(CACHE_KEY, null); gravar(CONF_KEY, null); gravar('mp_tempo', null); gravar('mp_local', null); dados = null; }
if (!DEMO && ler(SESSION_KEY) && !sessaoValida()) limparLocal();
else if (!DEMO && sessaoValida()) espelharSessao(ler(SESSION_KEY));

function erro(code, message) { const e = new Error(message); e.code = code; return e; }

async function request(action, params = {}, limiteMs = 30000, keepalive = false) {
  if (!CONFIG.API_URL) throw erro('MISCONFIGURED', 'API_URL não configurada.');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), limiteMs);
  let data;
  try {
    // text/plain evita o preflight de CORS, que o Apps Script não trata.
    const res = await fetch(CONFIG.API_URL, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', signal: ctrl.signal,
      keepalive, // gravação: segue mesmo se a pessoa fechar o app
      body: JSON.stringify({ action, params, session: ler(SESSION_KEY) }),
    });
    const txt = await res.text();
    try { data = JSON.parse(txt); } catch { throw erro('BAD_RESPONSE', 'Resposta inesperada do servidor. Tente de novo em instantes.'); }
  } catch (e) {
    if (e.code) throw e;
    if (e.name === 'AbortError') throw erro('TIMEOUT', 'O servidor não respondeu a tempo. Tente de novo.');
    throw erro('OFFLINE', 'Sem conexão com o servidor.');
  } finally { clearTimeout(timer); }
  if (data.ok && typeof data.session === 'string' && data.session.length < 2048) gravar(SESSION_KEY, data.session);
  if (!data.ok) {
    if (data.error === 'UNAUTHENTICATED' || data.error === 'FORBIDDEN') { limparLocal(); emitir('auth'); }
    throw erro(data.error, data.message || 'Erro na API');
  }
  return data.result;
}

/** Resumo curto do aparelho ("iPhone · Safari"), só para o alerta de conta sem acesso. */
export function aparelho(ua = navigator.userAgent) {
  const so = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
    : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : 'outro sistema';
  const nav = /EdgA?\/|EdgiOS/.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'navegador';
  return `${so} · ${nav}`;
}

let demo = null;
async function demoDados() {
  if (!demo) { const m = await import('./demo.js?v=0.6.2'); demo = m.criarDemo(); }
  return demo;
}

// ---------- Leitura e gravação por trás ----------

let confirmado = null; // última cópia que veio da planilha
let fila = Promise.resolve(); // gravações, uma de cada vez e na ordem dos toques
let pendentes = 0, novos = 0, mudancas = 0, falhou = false;

/** Lê a planilha. Se a pessoa mudou algo no meio da leitura, a resposta já nasceu velha: descarta. */
async function lerPlanilha() {
  const antes = mudancas;
  const d = await request('painel.dados');
  if (!sessaoValida()) return false; // saiu enquanto carregava: não guarda nada no aparelho
  if (antes !== mudancas && dados) return false;
  confirmado = dados = d;
  gravar(CACHE_KEY, JSON.stringify(d));
  gravar(CONF_KEY, new Date().toISOString());
  return true;
}

/** Mudança num vencimento. Os lembretes do Minhas Despesas já vêm com a situação certa e só entram na ordem. */
const emItens = (aplicar, id, aba) => (d) => ({
  ...d, itens: arrumar(aplicar(d.itens).map((it) => (it.origem === 'painel' && it.id === id && it.aba === aba ? { ...it, pendente: true } : it)), d.hoje),
});
/** Mudança no histórico da Garagem. */
const emServicos = (aplicar, id) => (d) => ({
  ...d, garagem: { ...d.garagem, servicos: aplicar(d.garagem.servicos).map((s) => (s.id === id ? { ...s, pendente: true } : s)) },
});
const semPendente = (d) => {
  const limpar = (xs) => xs.map((x) => ({ ...x, pendente: undefined }));
  return { ...d, itens: limpar(d.itens), ...(d.garagem ? { garagem: { ...d.garagem, servicos: limpar(d.garagem.servicos) } } : {}) };
};

function gravarPorTras(mudar, action, params) {
  mudancas += 1; pendentes += 1;
  dados = mudar(dados);
  const p = fila.then(() => request(action, params, 30000, true));
  p.catch(() => { falhou = true; });
  fila = p.catch(() => {}).then(async () => {
    pendentes -= 1;
    if (pendentes || !dados) return;
    try { await lerPlanilha(); } catch {
      // Não deu para reler: sem falha, vale o que está na tela; com falha, volta ao último confirmado.
      if (dados) dados = falhou ? confirmado : semPendente(dados);
    }
    if (pendentes) return;
    falhou = false;
    emitir('data');
  });
  return p;
}

export const api = {
  mode: CONFIG.MODE,
  onChange(fn) { ouvintes.add(fn); return () => ouvintes.delete(fn); },
  isAuthenticated() { return DEMO ? demoLogado : sessaoValida(); },

  async loginDemo() { demoLogado = true; },
  async loginWithGoogle(idToken) {
    const r = await request('auth.login', { idToken, aparelho: aparelho() });
    gravar(SESSION_KEY, r.session);
    return r;
  },
  async logout() {
    if (DEMO) { demoLogado = false; return; }
    await fila;
    try { await request('auth.logout'); } catch { /* ignora */ }
    limparLocal();
  },

  /** Tudo que as telas usam. Abre com a cópia do aparelho e atualiza em seguida. */
  async dados({ forcar = false } = {}) {
    if (DEMO) return (await demoDados()).dados();
    if (!forcar && dados) return dados;
    if (!forcar) {
      const c = ler(CACHE_KEY);
      if (c && sessaoValida()) {
        try {
          confirmado = dados = JSON.parse(c);
          this.atualizarEmSegundoPlano();
          return dados;
        } catch { /* refaz */ }
      }
    }
    await fila;
    await lerPlanilha();
    return dados;
  },
  atualizarEmSegundoPlano() {
    if (pendentes) return;
    const antes = JSON.stringify(dados);
    lerPlanilha().then((leu) => { if (leu && JSON.stringify(dados) !== antes) emitir('data'); }).catch(() => emitir('offline'));
  },
  /** Data e hora (ISO) da última leitura da planilha, ou '' se ainda não houve. */
  conferidoEm() { return DEMO ? new Date().toISOString() : ler(CONF_KEY) || ''; },

  // Gravações: a tela muda na hora e a planilha é gravada por trás. A promessa devolvida termina
  // quando a planilha confirma (ou falha, e aí a tela volta ao que está gravado).
  async salvar(item) {
    if (DEMO) return (await demoDados()).salvar(item);
    const idNovo = `novo-${++novos}`;
    return gravarPorTras(emItens((xs) => aplicarSalvar(xs, item, idNovo), item.id || idNovo, item.aba), 'venc.salvar', { item });
  },
  async excluir(id, aba) {
    if (DEMO) return (await demoDados()).excluir(id, aba);
    return gravarPorTras(emItens((xs) => aplicarExcluir(xs, id, aba), id, aba), 'venc.excluir', { id, aba });
  },
  /** Já fiz (feito = true) ou Desfazer (feito = false). vence: a data que a tela mostra. */
  async feito(id, aba, vence, feito = true) {
    if (DEMO) return (await demoDados()).feito(id, aba, vence, feito);
    return gravarPorTras(emItens((xs) => aplicarFeito(xs, { id, aba, vence, feito, hoje: dados.hoje }), id, aba), 'venc.feito', { id, aba, vence, feito });
  },
  async servicoSalvar(servico) {
    if (DEMO) return (await demoDados()).servicoSalvar(servico);
    const idNovo = `novo-${++novos}`;
    return gravarPorTras(emServicos((xs) => aplicarServico(xs, servico, idNovo), servico.id || idNovo), 'garagem.salvar', { servico });
  },
  async servicoExcluir(id) {
    if (DEMO) return (await demoDados()).servicoExcluir(id);
    return gravarPorTras(emServicos((xs) => xs.filter((s) => s.id !== id), id), 'garagem.excluir', { id });
  },
  /** A API que está no ar já entrega a Garagem? (a aba só aparece se sim) */
  temGaragem() { return DEMO || !!(dados && dados.garagem); },
  async push(acao, params = {}) {
    if (DEMO) throw erro('DEMO', 'Indisponível na demonstração.');
    return request(`push.${acao}`, params);
  },
};
