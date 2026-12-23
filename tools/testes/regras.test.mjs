// Regras de data, situação, aviso e quem vê o quê (api/Regras.gs). Dados fictícios.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregar, planilhaFake } from './ambiente.mjs';

const { ctx: R } = carregar({ planilhas: { p: planilhaFake() }, props: { SPREADSHEET_ID: 'p' } });
const item = (o) => ({ id: 'x', item: 'Item', tipo: 'Documento', aba: 'Beto', origem: 'painel', vence: '', repete: 0, avisar: 30, ativo: true, feitoEm: '', ...o });

test('datas: texto da planilha, meses e dias', () => {
  assert.equal(R.isoDeTexto_('05/01/2027'), '2027-01-05');
  assert.equal(R.isoDeTexto_('5/1/2027'), '2027-01-05');
  assert.equal(R.isoDeTexto_('2027-02-28'), '2027-02-28');
  assert.equal(R.isoDeTexto_('31/02/2027'), '', 'data que não existe');
  assert.equal(R.isoDeTexto_('amanhã'), '');
  assert.equal(R.somaMesesIso_('2027-01-31', 1), '2027-02-28');
  assert.equal(R.somaMesesIso_('2028-01-31', 1), '2028-02-29', 'ano bissexto');
  assert.equal(R.somaMesesIso_('2027-06-15', 120), '2037-06-15', '10 anos');
  assert.equal(R.diasEntre_('2027-01-10', '2027-02-09'), 30);
  assert.equal(R.diasEntre_('2027-01-10', '2027-01-09'), -1);
  assert.equal(R.diasEntre_('2026-10-31', '2026-11-02'), 2, 'sem efeito de horário de verão');
});

test('situação: sem data, depois, no prazo, hoje, vencido e feito', () => {
  const hoje = '2027-01-10';
  assert.equal(R.situacao_(item({}), hoje).estado, 'semdata');
  assert.deepEqual({ ...R.situacao_(item({ vence: '2027-03-01' }), hoje) }, { estado: 'depois', dias: 50 });
  assert.equal(R.situacao_(item({ vence: '2027-02-09' }), hoje).estado, 'prazo', 'exatamente 30 dias antes');
  assert.equal(R.situacao_(item({ vence: '2027-02-10' }), hoje).estado, 'depois', '31 dias: ainda não');
  assert.equal(R.situacao_(item({ vence: hoje }), hoje).estado, 'prazo');
  assert.equal(R.situacao_(item({ vence: '2027-01-09' }), hoje).estado, 'vencido');
  assert.equal(R.situacao_(item({ vence: '2027-01-09', feitoEm: '2027-01-09' }), hoje).estado, 'feito', 'não repete e já foi feito');
  assert.equal(R.situacao_(item({ vence: '2027-01-09', repete: 12, feitoEm: '2026-01-09' }), hoje).estado, 'vencido', 'repete: o feito do ciclo anterior não conta');
  assert.equal(R.textoDias_(0), 'vence hoje');
  assert.equal(R.textoDias_(1), 'vence amanhã');
  assert.equal(R.textoDias_(12), 'vence em 12 dias');
  assert.equal(R.textoDias_(-1), 'venceu ontem');
  assert.equal(R.textoDias_(-3), 'venceu há 3 dias');
});

test('quem vê: a própria aba, a Comum e os lembretes do casal (Sistema só para o dono)', () => {
  const beto = item({ aba: 'Beto' }), zoe = item({ aba: 'Zoé' }), comum = item({ aba: 'Comum' });
  const seguro = item({ origem: 'despesas', aba: 'Minhas Despesas', tipo: 'Seguro' });
  const sistema = item({ origem: 'despesas', aba: 'Minhas Despesas', tipo: 'Sistema' });
  assert.deepEqual([beto, zoe, comum, seguro, sistema].map((i) => R.visivel_(i, 'Beto', true)), [true, false, true, true, true]);
  assert.deepEqual([beto, zoe, comum, seguro, sistema].map((i) => R.visivel_(i, 'Zoé', false)), [false, true, true, true, false]);
  assert.equal(R.visivel_(item({ ativo: false }), 'Beto', true), false, 'inativo some');
});

test('aviso: só o que entrou no prazo desde a última checagem, em um texto só', () => {
  const hoje = '2027-01-10';
  const xs = [item({ id: 'a', item: 'CNH', vence: '2027-01-20' }), item({ id: 'b', item: 'Passaporte', vence: '2027-06-01', avisar: 180 }), item({ id: 'c', item: 'Garantia', vence: '2027-05-01' })]
    .map((i) => Object.assign(i, R.situacao_(i, hoje)));
  const r1 = R.novidades_(xs, []);
  assert.deepEqual(r1.novos.map((i) => i.item), ['CNH', 'Passaporte']);
  const t1 = R.textoAviso_(r1.novos);
  assert.equal(t1.titulo, '2 vencimentos chegando');
  assert.equal(t1.corpo, 'CNH e Passaporte.');
  // No dia seguinte, nada novo: nenhum push.
  const r2 = R.novidades_(xs, r1.chaves);
  assert.equal(r2.novos.length, 0);
  assert.equal(R.textoAviso_(r2.novos), null);
  // Feito com repetição: data nova não está no prazo, sai da lista; volta a avisar no ciclo seguinte.
  const um = R.textoAviso_([Object.assign(item({ item: 'CNH', vence: '2027-01-20' }), { estado: 'prazo', dias: 10 })]);
  assert.deepEqual({ ...um }, { titulo: 'Vencimento chegando', corpo: 'CNH: vence em 10 dias.' });
  const seis = Array.from({ length: 6 }, (_, i) => ({ item: `I${i}`, estado: 'prazo', dias: 1 }));
  assert.equal(R.textoAviso_(seis).corpo, 'I0, I1, I2, I3 e mais 2.');
});

test('faturas e voos da semana', () => {
  const hoje = '2027-01-10';
  const fat = R.faturasDaSemana_([
    { cartao: 'Cartão A', vence: '2027-01-15', total: 100, pago: 0 },
    { cartao: 'Cartão B', vence: '2027-01-12', total: 50, pago: 50 },
    { cartao: 'Cartão C', vence: '2027-01-20', total: 80, pago: 0 },
    { cartao: 'Cartão D', vence: '2027-01-09', total: 80, pago: 0 },
    { cartao: 'Cartão E', vence: '2027-01-11', total: 300, pago: 100 },
  ], hoje);
  assert.deepEqual(fat.map((f) => [f.cartao, f.valor, f.dias]), [['Cartão E', 200, 1], ['Cartão A', 100, 5]]);
  const voos = R.voosDaSemana_([
    { id: '1', data: '2027-01-12', partida: '08:00', voo: 'XX 1', quem: 'Beto, Zoé' },
    { id: '2', data: '2027-01-11', partida: '10:00', voo: 'XX 2', quem: 'Beto' },
    { id: '3', data: '2027-01-30', partida: '10:00', voo: 'XX 3', quem: 'Beto' },
    { id: '4', data: '2027-01-13', partida: '10:00', voo: 'XX 4', quem: '' },
  ], hoje, 'Zoé');
  assert.deepEqual(voos.map((v) => v.id), ['1', '4']);
  assert.deepEqual(R.voosDaSemana_([{ id: '1', data: '2027-01-12', partida: '08:00', quem: 'Beto, Zoé' }], hoje, 'Zoe').map((v) => v.id), ['1'], 'com ou sem acento');
});

test('validação do que vem do app', () => {
  const ok = R.validarEntrada_({ item: ' Passaporte ', aba: 'Beto', vence: '2027-06-01', tipo: 'Documento', repete: '120', avisar: '180' }, ['Beto', 'Comum']);
  assert.equal(ok.item, 'Passaporte');
  assert.equal(ok.repete, 120);
  assert.throws(() => R.validarEntrada_({ item: 'X', aba: 'Zoé' }, ['Beto', 'Comum']), /não pode gravar/);
  assert.throws(() => R.validarEntrada_({ item: '', aba: 'Beto' }, ['Beto', 'Comum']), /nome/);
  assert.throws(() => R.validarEntrada_({ item: 'X', aba: 'Beto', vence: '31/02/2027' }, ['Beto', 'Comum']), /Data inválida/);
  assert.equal(R.validarEntrada_({ item: 'X', aba: 'Comum', tipo: 'Foguete' }, ['Beto', 'Comum']).tipo, 'Outro');
  assert.equal(R.seguro_('=IMPORTXML()'), "'=IMPORTXML()", 'fórmula vira texto');
});
