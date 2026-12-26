// Casco do app: login, roteador e eventos. As telas ficam em telas.js.

import { CONFIG } from './config.js?v=0.6.1';
import { api } from './api.js?v=0.6.1';
import { esc, icon, toast, dataCurta, dataLonga, hojeIso, proximoCiclo } from './ui.js?v=0.6.1';
import {
  telaPainel, telaVencimentos, telaForm, telaMais, telaGaragem, telaServico, mudarGaragem, ligarPush, desligarPush,
  versaoPublicada, abrirLinha, zerarTela, abrirNaLista, tempoNoMeuLocal,
} from './telas.js?v=0.6.1';
import { lerServico, proximaRevisao } from './garagem.js?v=0.6.1';
import { iniciarToque, ocupado } from './toque.js?v=0.6.1';

// Não abre dentro de moldura de outro site (o GitHub Pages não permite frame-ancestors).
if (window.top !== window.self) {
  document.documentElement.textContent = '';
  throw new Error('Meu Painel não abre dentro de outra página.');
}

const $view = document.getElementById('view');
const $top = document.getElementById('topbar');
const $tabs = document.getElementById('tabbar');
const $folha = document.getElementById('folha');
const $fundo = document.getElementById('fundo');

const TODAS_ABAS = [
  { rota: 'painel', txt: 'Painel', ico: 'home' },
  { rota: 'vencimentos', txt: 'Vencimentos', ico: 'calendar' },
  { rota: 'garagem', txt: 'Garagem', ico: 'garagem' },
  { rota: 'mais', txt: 'Mais', ico: 'more' },
];
const abas = () => TODAS_ABAS.filter((a) => a.rota !== 'garagem' || api.temGaragem());
const TITULOS = { painel: 'Meu Painel', vencimentos: 'Vencimentos', garagem: 'Garagem', mais: 'Mais', novo: 'Novo vencimento', editar: 'Editar vencimento', servico: 'Registrar serviço' };
const SUB = ['novo', 'editar', 'servico']; // abrem na folha, por cima da tela em uso

function rota() {
  const partes = (location.hash.replace(/^#\/?/, '') || 'painel').split('/').map(decodeURIComponent);
  return { nome: TITULOS[partes[0]] ? partes[0] : 'painel', arg: partes[1] || '', arg2: partes[2] || '' };
}

function barras(nome) {
  const data = nome === 'painel' ? `<p class="data-hoje">${esc(dataLonga(hojeIso()).replace(/^./, (c) => c.toUpperCase()))}${api.mode === 'demo' ? ' <span class="demo-tag">demonstração</span>' : ''}</p>` : '';
  $top.innerHTML = `<div class="topo-txt">${data}<h1 class="titulo">${esc(TITULOS[nome])}</h1></div>
      ${nome !== 'mais' ? `<a class="btn-mais" href="${nome === 'garagem' ? '#/servico' : '#/novo'}" aria-label="${nome === 'garagem' ? 'Registrar serviço' : 'Novo vencimento'}">${icon('plus')}</a>` : ''}`;
  const ABAS = abas();
  if ($tabs.querySelectorAll('.aba').length !== ABAS.length) {
    $tabs.innerHTML = `<div class="abas">${ABAS.map((a) => `<a href="#/${a.rota}" class="aba" data-rota="${a.rota}">${icon(a.ico)}<span>${a.txt}</span></a>`).join('')}</div>`;
  }
  $tabs.firstElementChild.style.setProperty('--n', ABAS.length);
  $tabs.querySelectorAll('.aba').forEach((a) => {
    const on = a.dataset.rota === nome;
    a.classList.toggle('is-on', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

// ---------- Folha (cadastro) ----------

let rascunho = null;
let folhaDeDentro = false; // aberta a partir de uma tela do app: "voltar" é voltar no histórico
const naFolha = () => $folha.classList.contains('is-on');
async function abrirFolha(nome, arg, arg2) {
  const digitado = rascunho; rascunho = null;
  const t = await (nome === 'servico' ? telaServico(arg, digitado) : telaForm(nome === 'novo' ? '' : arg, nome === 'novo' ? '' : arg2, digitado));
  if (rota().nome !== nome) return;
  $folha.innerHTML = `<h2 id="folha-titulo" tabindex="-1">${esc(nome === 'servico' && arg ? 'Editar serviço' : TITULOS[nome])}</h2>${t.html}`;
  $folha.scrollTop = 0;
  document.getElementById('toast')?.classList.remove('is-on');
  [$folha, $fundo].forEach((x) => x.classList.add('is-on'));
  [$view, $top, $tabs].forEach((x) => { x.inert = true; });
  document.getElementById('folha-titulo').focus({ preventScroll: true });
}
function recolherFolha() {
  if (!naFolha()) return;
  if ($folha.contains(document.activeElement)) document.activeElement.blur();
  [$folha, $fundo].forEach((x) => x.classList.remove('is-on'));
  [$view, $top, $tabs].forEach((x) => { x.inert = false; });
}
function fecharFolha() {
  if (folhaDeDentro) { folhaDeDentro = false; history.back(); } else location.replace(`#/${$view.dataset.rota || 'painel'}`);
}

let renderId = 0;
async function render() {
  if (!api.isAuthenticated()) { telaLogin(); return; }
  document.body.classList.remove('is-login');
  const { nome, arg, arg2 } = rota();
  const meu = ++renderId;
  const temTela = TODAS_ABAS.some((a) => a.rota === $view.dataset.rota);
  if (SUB.includes(nome) && temTela) { await abrirFolha(nome, arg, arg2).catch((e) => toast(e.message)); return; }
  const base = nome === 'servico' ? 'garagem' : SUB.includes(nome) ? 'painel' : nome;
  if (!SUB.includes(nome)) recolherFolha();
  barras(base);
  if ($view.dataset.rota !== base) { zerarTela(); $view.innerHTML = '<div class="carregando" role="status"><span class="spinner"></span></div>'; }
  try {
    const t = await (base === 'vencimentos' ? telaVencimentos() : base === 'garagem' ? telaGaragem() : base === 'mais' ? telaMais() : telaPainel());
    if (meu !== renderId) return;
    $view.dataset.rota = base;
    $view.innerHTML = t.html;
    if (t.titulo) $top.querySelector('.titulo').textContent = t.titulo;
    if ($tabs.querySelectorAll('.aba').length !== abas().length) barras(base); // os dados chegaram e dizem se há Garagem
    if (t.depois) t.depois($view);
    if (SUB.includes(nome)) await abrirFolha(nome, arg, arg2);
  } catch (e) {
    if (meu !== renderId) return;
    if (!api.isAuthenticated()) { telaLogin(); return; }
    $view.dataset.rota = '';
    $view.innerHTML = `<div class="vazio">${icon('alert', 'ico ico-xl')}<h1>Não deu para carregar</h1><p class="muted">${esc(e.message || 'Erro')}</p><button class="btn" data-action="recarregar">${icon('refresh')} Tentar de novo</button></div>`;
  }
}

function telaLogin() {
  recolherFolha();
  document.body.classList.add('is-login');
  $top.innerHTML = ''; $tabs.innerHTML = '';
  $view.dataset.rota = 'login';
  $view.innerHTML = `<div class="login">
    <div class="login-logo"><img src="assets/icons/icon-192.png" alt="" width="88" height="88"></div>
    <h1>${esc(CONFIG.APP_NAME)}</h1>
    <p class="muted">Vencimentos e o que precisa da sua atenção na semana, num lugar só.</p>
    ${CONFIG.MODE === 'demo'
    ? '<button class="btn btn-pri" data-action="entrar-demo">Ver a demonstração</button><p class="fine muted">Demonstração com dados fictícios.</p>'
    : `<div id="gsi"></div><p class="fine muted">${icon('lock', 'ico ico-sm')} Acesso restrito a usuários autorizados.</p>`}
    <p class="fine muted">v${esc(CONFIG.VERSION)}</p></div>`;
  if (CONFIG.MODE === 'live') iniciarGoogle();
}

function erroLogin(e) {
  if (e.code === 'FORBIDDEN') return 'Este e-mail não tem acesso.';
  if (e.code === 'MISCONFIGURED') return 'Falta rodar a função configurar no Apps Script.';
  if (e.code === 'RATE_LIMITED') return 'Muitas tentativas. Espere um minuto.';
  return `Não foi possível entrar. ${e.message || ''} (${e.code || 'erro'})`;
}

function iniciarGoogle() {
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client';
  s.async = true;
  s.onload = () => {
    window.google.accounts.id.initialize({
      client_id: CONFIG.GOOGLE_CLIENT_ID, ux_mode: 'popup',
      callback: async ({ credential }) => {
        $view.innerHTML = '<div class="carregando" role="status"><span class="spinner"></span>Entrando…</div>';
        try { await api.loginWithGoogle(credential); render(); } catch (e) { telaLogin(); toast(erroLogin(e)); }
      },
    });
    window.google.accounts.id.renderButton(document.getElementById('gsi'), { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', locale: 'pt-BR' });
  };
  s.onerror = () => {
    const caixa = document.getElementById('gsi');
    if (caixa) caixa.innerHTML = '<p class="muted">Não deu para carregar o login do Google. Confira a conexão e abra de novo.</p>';
  };
  document.head.appendChild(s);
}

// ---------- Eventos ----------

async function salvarForm(form) {
  const f = new FormData(form);
  const item = Object.fromEntries(['item', 'vence', 'tipo', 'repete', 'avisar', 'aba', 'obs'].map((k) => [k, String(f.get(k) ?? '').trim()]));
  if (!item.item) { toast('Dê um nome ao vencimento.'); form.item.focus(); return; }
  item.id = form.dataset.id || '';
  item.abaOriginal = form.dataset.abaOriginal || '';
  form.querySelector('[type=submit]').disabled = true;
  const gravou = api.salvar(item); // a lista já muda; a planilha é gravada por trás
  const destino = item.id ? `#/editar/${encodeURIComponent(item.abaOriginal)}/${encodeURIComponent(item.id)}` : '#/novo';
  fecharFolha();
  try {
    await gravou;
    toast(item.vence ? 'Salvo.' : 'Salvo sem data: ele fica em "Sem data" até você pôr uma.');
  } catch (e) {
    toast(`Não salvou. ${e.message}`, { txt: 'Abrir de novo', fn: () => { rascunho = item; location.hash = destino; } });
  }
}

async function salvarServico(form) {
  const d = await api.dados();
  const { servico, erro } = lerServico(new FormData(form), d, form.dataset.id);
  if (erro) { toast(erro); return; }
  form.querySelector('[type=submit]').disabled = true;
  const prox = servico.id ? null : proximaRevisao(servico, d);
  const gravou = Promise.all([api.servicoSalvar(servico), prox ? api.salvar(prox) : null]);
  gravou.catch(() => {}); // tratado abaixo
  mudarGaragem({ veiculo: servico.veiculo, filtro: '' });
  fecharFolha();
  try {
    await gravou;
    toast(prox ? `Salvo. Próxima revisão em ${dataCurta(prox.vence, '')}.` : 'Salvo.');
  } catch (e) {
    toast(`Não salvou. ${e.message}`, { txt: 'Abrir de novo', fn: () => { rascunho = servico; location.hash = `#/servico${servico.id ? `/${encodeURIComponent(servico.id)}` : ''}`; } });
  }
}

const semMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const redesenhar = () => { if (!SUB.includes(rota().nome)) render(); };

/** "Já fiz": recolhe a linha na hora, grava por trás e oferece desfazer. */
async function marcarFeito(li) {
  if (li.dataset.ocupado) return;
  li.dataset.ocupado = '1';
  const { id, aba, vence } = li.dataset, repete = Number(li.dataset.repete) || 0;
  const gravou = api.feito(id, aba, vence, true);
  gravou.catch(() => {}); // tratado abaixo, depois da animação
  if (!semMovimento()) { li.classList.add('sumindo'); await new Promise((ok) => { setTimeout(ok, 330); }); }
  zerarTela();
  toast(repete ? `Feito. Próximo em ${dataCurta(proximoCiclo(vence, repete, hojeIso()), '')}.` : 'Feito.', { txt: 'Desfazer', fn: () => desfazer(id, aba, vence) });
  redesenhar();
  try {
    const r = await gravou;
    if (r && r.semMudanca) toast('Já estava marcado.');
  } catch (e) { toast(`Não marcou. ${e.message}`); }
}
async function desfazer(id, aba, vence) {
  const gravou = api.feito(id, aba, vence, false);
  gravou.catch(() => {});
  await Promise.resolve();
  redesenhar();
  try { await gravou; toast('Desfeito.'); } catch (e) { toast(`Não desfez. ${e.message}`); }
}

const ACOES = {
  abrir: (el) => abrirLinha(el.closest('.li')),
  'ver-item': (el) => abrirNaLista(el.dataset.chave), // o link leva à lista
  'ver-veiculo': (el) => mudarGaragem({ veiculo: el.dataset.veiculo, filtro: '' }),
  'tempo-local': async (el) => {
    el.disabled = true; el.classList.add('girando');
    try { toast(await tempoNoMeuLocal()); } catch { toast('Não deu para atualizar a previsão. Confira a conexão.'); el.disabled = false; el.classList.remove('girando'); }
  },
  'entrar-demo': async () => { await api.loginDemo(); render(); },
  recarregar: async () => { await api.dados({ forcar: true }).catch(() => {}); render(); },
  voltar: () => fecharFolha(),
  feito: (el) => marcarFeito(el.closest('.li')),
  desfazer: async (el) => {
    el.disabled = true;
    const { id, aba, vence } = el.dataset;
    fecharFolha();
    await desfazer(id, aba, vence);
  },
  excluir: () => { const c = document.getElementById('confirmar'); c.hidden = false; c.scrollIntoView({ block: 'center', behavior: 'smooth' }); },
  'excluir-nao': () => { document.getElementById('confirmar').hidden = true; },
  'excluir-sim': async (el) => {
    el.disabled = true;
    const gravou = api.excluir(el.dataset.id, el.dataset.aba);
    fecharFolha();
    try { await gravou; toast('Excluído.'); } catch (e) { toast(`Não excluiu. ${e.message}`); }
  },
  veiculo: (el) => { mudarGaragem({ veiculo: el.dataset.veiculo, filtro: '' }); render(); },
  filtro: (el) => { mudarGaragem({ filtro: el.dataset.filtro }); render(); },
  'servico-excluir': async (el) => {
    el.disabled = true;
    const gravou = api.servicoExcluir(el.dataset.id);
    fecharFolha();
    try { await gravou; toast('Excluído.'); } catch (e) { toast(`Não excluiu. ${e.message}`); }
  },
  'push-ligar': async () => { try { await ligarPush(); toast('Avisos ligados.'); render(); } catch (e) { toast(e.message || 'Não deu para ligar os avisos.'); } },
  'push-desligar': async () => { await desligarPush(); toast('Avisos desligados.'); render(); },
  'push-teste': async () => { try { const r = await api.push('teste'); toast(r.enviados ? 'Teste enviado.' : 'Nenhum aparelho recebeu.'); } catch (e) { toast(e.message); } },
  versao: async (el) => {
    el.disabled = true;
    const v = await versaoPublicada();
    el.disabled = false;
    if (!v) { toast('Não deu para checar. Confira a conexão.'); return; }
    if (v === CONFIG.VERSION) { toast('Você já está na versão mais nova.'); return; }
    // O service worker novo assume e recarrega o app; se não houver um, recarrega direto.
    toast(`Baixando a versão ${v}…`);
    const reg = 'serviceWorker' in navigator && await navigator.serviceWorker.getRegistration();
    if (reg) await reg.update().catch(() => {});
    setTimeout(() => location.reload(), 6000);
  },
  atualizar: async (el) => {
    el.disabled = true; el.textContent = 'Atualizando…';
    try { await api.dados({ forcar: true }); toast('Dados atualizados.'); render(); } catch (e) { toast(e.message); el.disabled = false; el.textContent = 'Atualizar dados'; }
  },
  // Sair também desliga os avisos deste aparelho.
  sair: async () => { if (api.mode === 'live') await desligarPush().catch(() => {}); await api.logout(); location.hash = '#/painel'; render(); },
};

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el) return;
  const fn = ACOES[el.dataset.action];
  if (fn) fn(el, ev);
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && naFolha()) fecharFolha();
});
iniciarToque({ feito: marcarFeito });
document.addEventListener('submit', (ev) => {
  if (ev.target.id === 'form-venc') { ev.preventDefault(); salvarForm(ev.target); }
  if (ev.target.id === 'form-servico') { ev.preventDefault(); salvarServico(ev.target); }
});

let rotaAntes = rota().nome;
window.addEventListener('hashchange', () => {
  const antes = rotaAntes;
  rotaAntes = rota().nome;
  // A folha abre e fecha sem mexer na rolagem da tela de baixo.
  const comFolha = SUB.includes(antes) || SUB.includes(rotaAntes);
  if (SUB.includes(rotaAntes)) folhaDeDentro = !SUB.includes(antes);
  render();
  if (!comFolha) window.scrollTo(0, 0);
});
// Voltou para o app: busca os dados de novo (a tela só muda se algo mudou).
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && api.mode === 'live' && api.isAuthenticated()) api.atualizarEmSegundoPlano(); });
// Chegaram dados novos: redesenha, mas espera se a pessoa está arrastando um item.
function atualizarTela() {
  if (SUB.includes(rota().nome)) return;
  if (ocupado() || $view.querySelector('[data-ocupado]')) { setTimeout(atualizarTela, 400); return; }
  render();
}
api.onChange((t) => { if (t === 'data') atualizarTela(); else if (t === 'auth') render(); });

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // Versão nova publicada: o service worker novo assume e o app recarrega sozinho, a não ser
  // no meio de um cadastro (aí recarrega na próxima troca de tela).
  const jaTinha = !!navigator.serviceWorker.controller;
  let recarregar = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!jaTinha) return;
    if (SUB.includes(rota().nome)) recarregar = true; else location.reload();
  });
  window.addEventListener('hashchange', () => { if (recarregar) location.reload(); });
  navigator.serviceWorker.register('sw.js').catch(() => { /* segue sem offline */ });
}

render();
