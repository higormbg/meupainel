// Service worker: guarda só o "casco" do app (HTML, CSS, JS, ícones). Nunca guarda respostas da API.

// Mantenha igual a CONFIG.VERSION (js/config.js). Mudar este valor publica uma versão nova.
const VERSION = 'mp-0.6.2';
// Sessão do aparelho (o app grava aqui) para buscar o texto do aviso quando chega um push.
const SESSAO = 'mp-sessao';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './css/app.css', './fonts/figtree.woff2',
  './js/app.js', './js/telas.js', './js/api.js', './js/ui.js', './js/config.js', './js/demo.js', './js/blocos.js', './js/toque.js', './js/tempo.js', './js/garagem.js', './js/regras.js',
  './assets/icons/icon-192.png', './assets/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await Promise.all(SHELL.map(async (u) => {
      const res = await fetch(new Request(`${u}${u.includes('?') ? '&' : '?'}v=${VERSION}`, { cache: 'reload' }));
      if (!res.ok) throw new Error(`${u}: ${res.status}`);
      await cache.put(u, res);
    }));
    await self.skipWaiting();
  })());
});

// Os outros apps moram no mesmo endereço e dividem este espaço: só apaga o que é deste app (mp-).
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('mp-') && k !== VERSION && k !== SESSAO).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.endsWith('/sw.js')) return;
  if (!url.pathname.startsWith(new URL('./', self.registration.scope).pathname)) return;
  event.respondWith(caches.open(VERSION).then(async (cache) => (await cache.match(event.request, { ignoreSearch: true })) || fetch(event.request)));
});

// Aviso (Web Push). Chega sem conteúdo, de propósito: nada sobre os vencimentos passa pelo serviço
// de push da Apple/Google. Aqui, com a sessão do aparelho, o app pede à API o último aviso.
async function ultimoAviso() {
  try {
    const cache = await caches.open(SESSAO);
    const r = await cache.match('./__sessao');
    if (!r) return null;
    const { api, s } = await r.json();
    if (!api || !s) return null;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 7000);
    const res = await fetch(api, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', signal: ctrl.signal,
      body: JSON.stringify({ action: 'avisos.ultimos', params: {}, session: s }),
    });
    clearTimeout(t);
    const d = await res.json();
    if (!d.ok) return null;
    if (typeof d.session === 'string' && d.session.length < 2048) await cache.put('./__sessao', new Response(JSON.stringify({ api, s: d.session })));
    const agora = Date.now();
    const teste = d.result.teste && agora - Date.parse(d.result.teste) < 5 * 60e3;
    const aviso = d.result.aviso && agora - Date.parse(d.result.aviso.q) < 3 * 3600e3 ? d.result.aviso : null;
    return { teste, aviso };
  } catch { return null; }
}

self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    const r = await ultimoAviso();
    const titulo = r && r.teste ? 'Meu Painel' : r && r.aviso ? r.aviso.titulo : 'Meu Painel';
    const corpo = r && r.teste ? 'Teste: os avisos estão chegando neste aparelho.'
      : r && r.aviso ? r.aviso.corpo : 'Um vencimento entrou no prazo. Toque para ver.';
    await self.registration.showNotification(titulo, {
      body: String(corpo).slice(0, 240),
      icon: './assets/icons/icon-192.png',
      badge: './assets/icons/icon-192.png',
      tag: 'painel',
      data: { url: './#/painel' },
    });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const alvo = new URL((event.notification.data && event.notification.data.url) || './', self.registration.scope).href;
  event.waitUntil((async () => {
    const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const aberta = janelas.find((c) => c.url.startsWith(self.registration.scope));
    if (aberta) { await aberta.focus(); if ('navigate' in aberta) await aberta.navigate(alvo).catch(() => {}); return; }
    await self.clients.openWindow(alvo);
  })());
});
