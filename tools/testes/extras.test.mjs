// Tabela FIPE (api/Fipe.gs) e previsão do fim de semana (web/js/tempo.js), com dados fictícios.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregar, planilhaFake, abaFake } from './ambiente.mjs';

const CAB = ['Veículo', 'Tipo', 'Código FIPE', 'Ano', 'Combustível', 'Modelo FIPE', 'Valor', 'Histórico', 'Conferido em'];
const montar = (respostas, linha = ['Carro', 'Carro', '000001-2', 2020, 'Flex', '', '', '', '']) => {
  const p = planilhaFake({ 'Veículos': abaFake([CAB, linha, ['Sem código', 'Moto', '', '', '', '', '', '', '']]), Tempo: abaFake([['Cidade', 'Latitude', 'Longitude'], ['Cidade X', '-10,123', 20.456]]) });
  const env = carregar({ planilhas: { P: p }, props: { SPREADSHEET_ID: 'P' } });
  const pedidos = [];
  env.ctx.UrlFetchApp = { fetch: (u) => { pedidos.push(u); const r = respostas(u); return { getResponseCode: () => (r ? 200 : 429), getContentText: () => JSON.stringify(r || {}) }; } };
  return { env, pedidos, aba: p.abas['Veículos'].v };
};
const BOA = { model: 'Carro Fictício 1.0', price: 'R$ 98.000,00', referenceMonth: 'janeiro de 2027', priceHistory: [{ month: 'dezembro de 2026', price: 'R$ 99.000,00' }, { month: 'março de 2026', price: 'R$ 105.500,00' }] };

test('FIPE: preenche a aba, soma ao histórico e não consulta de novo no mesmo mês', () => {
  const { env, pedidos, aba } = montar((u) => (u.includes('parallelum') ? BOA : null), ['Carro', 'Carro', '000001-2', 2020, 'Flex', '', '', '2025-12=110000', '']);
  env.ctx.atualizarFipe_();
  assert.deepEqual(pedidos, ['https://fipe.parallelum.com.br/api/v2/cars/000001-2/years/2020-5/history']);
  assert.deepEqual(aba[1].slice(5, 8), ['Carro Fictício 1.0', 98000, '2025-12=110000 2026-03=105500 2026-12=99000 2027-01=98000']);
  env.ctx.atualizarFipe_();
  assert.equal(pedidos.length, 1);
  const x = env.ctx.extras_();
  assert.equal(x.veiculos.length, 1, 'linha sem código fica de fora');
  assert.deepEqual([...x.veiculos[0].hist.at(-1)], ['2027-01', 98000]);
  assert.deepEqual({ ...x.tempo }, { cidade: 'Cidade X', lat: -10.12, lon: 20.46 });
});

test('FIPE: usa a reserva se a principal falhar; se as duas falharem, guarda o valor e espera', () => {
  const b = montar((u) => (u.includes('brasilapi') ? [{ anoModelo: 2020, combustivel: 'Gasolina', valor: 'R$ 1,00', mesReferencia: 'janeiro de 2027 ' }, { anoModelo: 2020, combustivel: 'Flex', modelo: 'M', valor: 'R$ 97.000,00', mesReferencia: 'janeiro de 2027 ' }] : null));
  b.env.ctx.atualizarFipe_();
  assert.equal(b.aba[1][6], 97000);
  const c = montar(() => null, ['Carro', 'Carro', '000001-2', 2020, 'Flex', 'M', 99000, '2026-12=99000', new Date('2027-01-02T12:00:00Z')]);
  c.env.ctx.atualizarFipe_();
  assert.equal(c.aba[1][6], 99000);
  assert.equal(JSON.parse(c.env.store.ROTINA_fipe).ok, false);
  c.env.ctx.atualizarFipe_();
  assert.equal(c.pedidos.length, 2, 'não insiste na mesma hora');
});

test('sem as abas, nada muda', () => {
  const { ctx } = carregar({ planilhas: { P: planilhaFake() }, props: { SPREADSHEET_ID: 'P' } });
  ctx.atualizarFipe_();
  assert.equal(ctx.extras_().veiculos.length, 0);
  assert.equal(ctx.extras_().tempo, null);
});

const web = new URL('../../web/js/', import.meta.url);
const url = (t) => `data:text/javascript;base64,${Buffer.from(t).toString('base64')}`;
const ui = url(readFileSync(new URL('ui.js', web), 'utf8'));
const T = await import(url(readFileSync(new URL('tempo.js', web), 'utf8').replace(/'\.\/ui\.js[^']*'/, `'${ui}'`)));

test('fim de semana: que dias mostrar', () => {
  assert.deepEqual(T.diasDoFimDeSemana('2027-01-04'), ['2027-01-09', '2027-01-10']); // segunda
  assert.deepEqual(T.diasDoFimDeSemana('2027-01-08'), ['2027-01-09', '2027-01-10']); // sexta
  assert.deepEqual(T.diasDoFimDeSemana('2027-01-09'), ['2027-01-09', '2027-01-10']);
  assert.deepEqual(T.diasDoFimDeSemana('2027-01-10'), ['2027-01-10']);
});

test('fim de semana: manhã e tarde, horas que já passaram e dica da moto', () => {
  const dias = ['2027-01-09', '2027-01-10'];
  const time = dias.flatMap((d) => Array.from({ length: 24 }, (_, h) => `${d}T${String(h).padStart(2, '0')}:00`));
  const j = { hourly: { time, precipitation: time.map(() => 0), precipitation_probability: time.map((t) => (t.startsWith(dias[1]) && Number(t.slice(11, 13)) >= 14 ? 70 : t.endsWith('T03:00') ? 90 : 5)) },
    daily: { time: dias, weather_code: [1, 61], temperature_2m_max: [30.4, 25], temperature_2m_min: [18, 17] } };
  const d = T.resumir(j);
  assert.equal(d[0].horas.length, 10);
  const html = T.tempoHtml(d, true, '2027-01-08T10');
  assert.match(html, /sáb, seco, bom para a moto/);
  assert.match(html, /dom, chuva à tarde \(70%\)/);
  assert.ok(!/bom para a moto/.test(T.tempoHtml(d, false, '2027-01-08T10')));
  assert.match(T.tempoHtml(d, true, '2027-01-10T13'), /hoje, chuva \(70%\)/);
  assert.ok(!/sáb/.test(T.tempoHtml(d, true, '2027-01-09T19')), 'sábado à noite: só o domingo');
  assert.equal(T.tempoHtml(null, true), '');
});

test('previsão no local da pessoa: vale só hoje; sem ele, a cidade da planilha', () => {
  const c = { cidade: 'Cidade <X>', lat: 1, lon: 2 };
  const m = {};
  globalThis.localStorage = { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } };
  assert.equal(T.onde(c, '2027-01-08'), c);
  m.mp_local = JSON.stringify({ dia: '2027-01-08', lat: -10.12, lon: -20.34 });
  assert.deepEqual(T.onde(c, '2027-01-08'), { cidade: 'Meu local', lat: -10.12, lon: -20.34 });
  assert.equal(T.onde(c, '2027-01-09'), c);
  delete globalThis.localStorage;
  const h = T.tempoHtml([{ dia: '2027-01-09', max: 29, min: 20, codigo: 1, horas: [{ h: 9, p: 5, mm: 0 }, { h: 14, p: 5, mm: 0 }] }], true, '2027-01-08T10', { cidade: c.cidade, hora: '20:44' });
  assert.match(h, /data-action="tempo-local"[^>]*>Cidade &lt;X&gt;/);
  assert.match(h, /Atualizado às 20:44/);
});
