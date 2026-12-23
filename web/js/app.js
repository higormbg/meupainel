// Casco do app: login, roteador e eventos. As telas ficam em telas.js.

import { CONFIG } from './config.js?v=0.1.2';
import { api } from './api.js?v=0.1.2';
import { esc, icon, toast, dataCurta, somaMeses } from './ui.js?v=0.1.2';
import { telaPainel, telaVencimentos, telaForm, telaMais, ligarPush, desligarPush } from './telas.js?v=0.1.2';

// Não abre dentro de moldura de outro site (o GitHub Pages não permite frame-ancestors).
if (window.top !== window.self) {
  document.documentElement.textContent = '';
  throw new Error('Meu Painel não abre dentro de outra página.');
}

const $view = document.getElementById('view');
const $top = document.getElementById('topbar');
const $tabs = document.getElementById('tabbar');

const ABAS = [
  { rota: 'painel', txt: 'Painel', ico: 'home' },
  { rota: 'vencimentos', txt: 'Vencimentos', ico: 'calendar' },
  { rota: 'mais', txt: 'Mais', ico: 'more' },
];
const TITULOS = { painel: 'Painel', vencimentos: 'Vencimentos', mais: 'Mais', novo: 'Novo vencimento', editar: 'Vencimento' };
const SUB = ['novo', 'editar'];

function rota() {
  const partes = (location.hash.replace(/^#\/?/, '') || 'painel').split('/').map(decodeURIComponent);
  return { nome: TITULOS[partes[0]] ? partes[0] : 'painel', arg: partes[1] || '', arg2: partes[2] || '' };
}

function barras(nome) {
  const sub = SUB.includes(nome);
  $top.classList.toggle('topbar-sub', sub);
  $top.innerHTML = sub
    ? `<a class="voltar" href="#/vencimentos" data-action="voltar">${icon('back')}<span>Voltar</span></a><h1 class="titulo">${esc(TITULOS[nome])}</h1><span class="lado"></span>`
    : `<h1 class="titulo">${esc(TITULOS[nome])}</h1>
      ${nome !== 'mais' ? `<a class="btn-redondo" href="#/novo" aria-label="Novo vencimento">${icon('plus')}</a>` : ''}`;
  $tabs.innerHTML = ABAS.map((a) => `<a href="#/${a.rota}" class="aba ${a.rota === nome ? 'is-on' : ''}" ${a.rota === nome ? 'aria-current="page"' : ''}>${icon(a.ico)}<span>${a.txt}</span></a>`).join('');
}

let renderId = 0;
async function render() {
  if (!api.isAuthenticated()) { telaLogin(); return; }
  document.body.classList.remove('is-login');
  const { nome, arg, arg2 } = rota();
  const meu = ++renderId;
  barras(nome);
  if ($view.dataset.rota !== nome) $view.innerHTML = '<div class="carregando" role="status"><span class="spinner"></span></div>';
  try {
    let t;
    if (nome === 'vencimentos') t = await telaVencimentos();
    else if (nome === 'novo') t = await telaForm('', '');
    else if (nome === 'editar') t = await telaForm(arg, arg2);
    else if (nome === 'mais') t = await telaMais();
    else t = await telaPainel();
    if (meu !== renderId) return;
    $view.dataset.rota = nome;
    const volta = $top.querySelector('.voltar');
    if (volta && t.volta) volta.setAttribute('href', t.volta);
    $view.innerHTML = t.html;
    if (t.depois) t.depois($view);
  } catch (e) {
    if (meu !== renderId) return;
    if (!api.isAuthenticated()) { telaLogin(); return; }
    $view.innerHTML = `<div class="vazio">${icon('alert', 'ico ico-xl')}<h1>Não deu para carregar</h1><p class="muted">${esc(e.message || 'Erro')}</p><button class="btn" data-action="recarregar">${icon('refresh')} Tentar de novo</button></div>`;
  }
}

function telaLogin() {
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
  const btn = form.querySelector('[type=submit]');
  btn.disabled = true; btn.textContent = 'Salvando…';
  try {
    await api.salvar(item);
    toast(item.vence ? 'Salvo.' : 'Salvo sem data: ele fica em "Sem data" até você pôr uma.');
    location.hash = '#/vencimentos';
  } catch (e) { toast(e.message); btn.disabled = false; btn.textContent = 'Salvar'; }
}

const ACOES = {
  'entrar-demo': async () => { await api.loginDemo(); render(); },
  recarregar: async () => { await api.dados({ forcar: true }).catch(() => {}); render(); },
  voltar: (el, ev) => { if (history.length > 1) { ev.preventDefault(); history.back(); } },
  feito: async (el) => {
    el.disabled = true; el.textContent = '…';
    const { id, aba, vence } = el.dataset;
    const repete = Number(el.dataset.repete) || 0;
    try {
      const r = await api.feito(id, aba, vence, true);
      toast(r && r.semMudanca ? 'Já estava marcado.' : repete ? `Feito. Próximo em ${dataCurta(somaMeses(vence, repete), '')}.` : 'Feito.');
      render();
    } catch (e) { toast(e.message); el.disabled = false; el.textContent = 'Já fiz'; }
  },
  desfazer: async (el) => {
    el.disabled = true;
    try { await api.feito(el.dataset.id, el.dataset.aba, el.dataset.vence, false); toast('Desfeito.'); render(); } catch (e) { toast(e.message); el.disabled = false; }
  },
  excluir: () => { const c = $view.querySelector('#confirmar'); c.hidden = false; c.scrollIntoView({ block: 'center', behavior: 'smooth' }); },
  'excluir-nao': () => { $view.querySelector('#confirmar').hidden = true; },
  'excluir-sim': async (el) => {
    el.disabled = true;
    try { await api.excluir(el.dataset.id, el.dataset.aba); toast('Excluído.'); location.hash = '#/vencimentos'; } catch (e) { el.disabled = false; toast(e.message); }
  },
  'push-ligar': async () => { try { await ligarPush(); toast('Avisos ligados.'); render(); } catch (e) { toast(e.message || 'Não deu para ligar os avisos.'); } },
  'push-desligar': async () => { await desligarPush(); toast('Avisos desligados.'); render(); },
  'push-teste': async () => { try { const r = await api.push('teste'); toast(r.enviados ? 'Teste enviado.' : 'Nenhum aparelho recebeu.'); } catch (e) { toast(e.message); } },
  // Sair também desliga os avisos deste aparelho.
  sair: async () => { if (api.mode === 'live') await desligarPush().catch(() => {}); await api.logout(); location.hash = '#/painel'; render(); },
};

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el) return;
  const fn = ACOES[el.dataset.action];
  if (fn) fn(el, ev);
});
document.addEventListener('submit', (ev) => {
  if (ev.target.id === 'form-venc') { ev.preventDefault(); salvarForm(ev.target); }
});

window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
// Voltou para o app: busca os dados de novo (a tela só muda se algo mudou).
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && api.mode === 'live' && api.isAuthenticated()) api.atualizarEmSegundoPlano(); });
api.onChange((t) => { if ((t === 'data' && !SUB.includes(rota().nome)) || t === 'auth') render(); });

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
