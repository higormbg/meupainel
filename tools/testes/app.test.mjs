// Regras do aparelho (web/js/regras.js): têm de dar o mesmo que a API, porque a tela muda antes de a
// planilha confirmar. Dados fictícios.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregar, planilhaFake } from './ambiente.mjs';

// Os módulos do app são .js de navegador: carrega como texto, com o ui.js embutido.
const web = new URL('../../web/js/', import.meta.url);
const url = (txt) => `data:text/javascript;base64,${Buffer.from(txt).toString('base64')}`;
const ui = url(readFileSync(new URL('ui.js', web), 'utf8'));
const W = await import(url(readFileSync(new URL('regras.js', web), 'utf8').replace(/'\.\/ui\.js[^']*'/, `'${ui}'`)));
const { quandoTxt } = await import(ui);
const { ctx: R } = carregar({ planilhas: { p: planilhaFake() }, props: { SPREADSHEET_ID: 'p' } });
const hoje = '2027-01-10';
const item = (o) => ({ id: 'x', item: 'Item', tipo: 'Outro', aba: 'Beto', origem: 'painel', vence: '', repete: 0, avisar: 30, obs: '', ativo: true, feitoEm: '', feitoPor: '', anterior: '', ...o });

test('situação e ordem iguais às da API', () => {
  const xs = ['', '2027-01-09', '2027-01-10', '2027-02-09', '2027-02-10', '2031-01-21'].flatMap((vence) => [0, 12].flatMap((repete) => ['', '2027-01-01'].map((feitoEm) => item({ id: `${vence}${repete}${feitoEm}`, vence, repete, feitoEm }))));
  xs.forEach((it) => assert.deepEqual({ ...W.situacao(it, hoje) }, { ...R.situacao_(it, hoje) }));
  const api = R.ordenarItens_(xs.map((it) => ({ ...it, ...R.situacao_(it, hoje) }))).map((i) => i.id);
  assert.deepEqual(W.arrumar(xs, hoje).map((i) => i.id), [...api]);
});

test('já fiz pula o ciclo, desfazer volta, e data já mudada não faz nada', () => {
  const xs = [item({ vence: '2027-01-31', repete: 1 }), item({ aba: 'Comum', vence: '2027-01-31', repete: 1 })];
  const p = { id: 'x', aba: 'Beto', vence: '2027-01-31', hoje };
  const f = W.aplicarFeito(xs, { ...p, feito: true });
  assert.equal(f[0].vence, R.somaMesesIso_('2027-01-31', 1));
  assert.equal(f[1].vence, '2027-01-31', 'mesmo ID em outra aba não muda');
  assert.deepEqual(W.aplicarFeito(f, { ...p, feito: true }), f);
  assert.deepEqual(W.aplicarFeito(f, { ...p, feito: false }), xs);
});

test('salvar: cria, edita, troca de aba e zera o "Já fiz" só se a data mudou', () => {
  const v = item({ vence: '2027-05-01', feitoEm: hoje });
  const e = { id: 'x', item: 'Novo', tipo: 'Casa', aba: 'Comum', abaOriginal: 'Beto', vence: '2027-05-01', repete: '6', avisar: '7', obs: '' };
  const [a] = W.aplicarSalvar([v], e, 'n');
  assert.deepEqual([a.item, a.aba, a.repete, a.feitoEm], ['Novo', 'Comum', 6, hoje]);
  assert.equal(W.aplicarSalvar([v], { ...e, vence: '2027-06-01' }, 'n')[0].feitoEm, '');
  assert.deepEqual(W.aplicarSalvar([v], { ...e, id: '' }, 'n').map((i) => i.id), ['x', 'n']);
  assert.equal(W.aplicarExcluir([v, item({ aba: 'Comum' })], 'x', 'Beto').length, 1);
});

test('quando vence: dias, meses e anos', () => {
  assert.deepEqual([0, 1, 60, 61, 364, 1490, 3252, -2].map(quandoTxt), ['hoje', 'amanhã', 'em 60 dias', 'em 2 meses', 'em 12 meses', 'em 4 anos', 'em 9 anos', 'venceu há 2 dias']);
});

test('repetição em dias conta de quando foi feito, igual na API e no app', () => {
  assert.deepEqual(['15 dias', '1 dia', '-15', -15, '12', '', 'x'].map((v) => R.repeticao_(v)), [-15, -1, -15, -15, 12, 0, 0]);
  assert.deepEqual([-15, 12, 0].map((v) => R.repeticaoParaCelula_(v)), ['15 dias', 12, 0]);
  const p = { id: 'x', aba: 'Beto', vence: '2027-01-03', hoje };
  const [f] = W.aplicarFeito([item({ vence: '2027-01-03', repete: -15 })], { ...p, feito: true });
  assert.equal(f.vence, '2027-01-25', '15 dias depois de hoje, mesmo atrasado');
  assert.equal(f.vence, R.proximoCiclo_('2027-01-03', -15, hoje));
  assert.equal(W.aplicarFeito([f], { ...p, feito: false })[0].vence, '2027-01-03');
});
