// Conferências do app web a cada publicação: versão igual em todo lugar, casco do service worker
// completo, CSP sem brechas e nada de estilo inline (a CSP bloqueia).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

const web = new URL('../../web/', import.meta.url);
const ler = (f) => readFileSync(new URL(f, web), 'utf8');

test('mesma versão no config, no service worker e nos links do index', () => {
  const v = /VERSION: '([^']+)'/.exec(ler('js/config.js'))[1];
  assert.match(ler('sw.js'), new RegExp(`const VERSION = 'mp-${v.replace(/\./g, '\\.')}'`));
  const vs = [...ler('index.html').matchAll(/\?v=([\d.]+)/g)].map((m) => m[1]);
  assert.ok(vs.length > 3 && vs.every((x) => x === v), 'index.html');
  readdirSync(new URL('js/', web)).forEach((f) => {
    [...ler(`js/${f}`).matchAll(/\.js\?v=([\d.]+)/g)].forEach((m) => assert.equal(m[1], v, `js/${f}`));
  });
});

test('todo arquivo do casco existe', () => {
  const shell = /const SHELL = \[([\s\S]*?)\];/.exec(ler('sw.js'))[1].match(/'[^']+'/g).map((s) => s.slice(1, -1));
  shell.filter((u) => u !== './').forEach((u) => assert.ok(existsSync(new URL(u, web)), u));
});

test('CSP: sem inline, sem eval e só os hosts necessários', () => {
  const csp = /Content-Security-Policy" content="([^"]+)"/.exec(ler('index.html'))[1];
  assert.ok(!/unsafe-inline|unsafe-eval/.test(csp));
  assert.match(csp, /form-action 'none'/);
  assert.match(csp, /object-src 'none'/);
  const connect = /connect-src ([^;]+)/.exec(csp)[1].split(/\s+/);
  assert.deepEqual(connect.sort(), ["'self'", 'https://accounts.google.com', 'https://script.google.com', 'https://script.googleusercontent.com', 'https://api.open-meteo.com'].sort());
  readdirSync(new URL('js/', web)).forEach((f) => assert.ok(!/style="/.test(ler(`js/${f}`)), `estilo inline em js/${f}`));
});

test('nada de segredo ou dado real no config', () => {
  const c = ler('js/config.js');
  assert.ok(!/@gmail\.com|SPREADSHEET|SECRET/.test(c));
});
