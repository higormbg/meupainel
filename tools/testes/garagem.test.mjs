// Garagem (api/Garagem.gs e web/js/garagem.js), com dados fictícios.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregar, planilhaFake, abaFake } from './ambiente.mjs';

const dia = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const VEIC = ['Veículo', 'Tipo', 'Código FIPE', 'Ano', 'Combustível', 'Modelo FIPE', 'Valor', 'Histórico', 'Conferido em', 'Revisão (km)'];
function montar() {
  const p = planilhaFake({
    'Veículos': abaFake([VEIC, ['Azul', 'Carro', '', '', '', '', '', '', '', 10000], ['Preta', 'Moto', '', '', '', '', '', '', '', 6000]]),
    // Aba antiga: sem coluna ID, e com uma coluna que alguém criou.
    Garagem: abaFake([['Veículo', 'Data', 'Km', 'Serviço', 'Valor (R$)', 'Oficina', 'Detalhes', 'Nota'],
      ['Azul', dia('2026-04-25'), '', 'Revisão', 873.58, 'X', '', 'guardar'], ['Vendido', dia('2020-01-01'), 1, 'Revisão', 1, '', '', ''], ['Preta', dia('2026-12-17'), '14.493', 'Revisão', 3002, '', '', '']]),
  });
  const env = carregar({ planilhas: { P: p }, props: { SPREADSHEET_ID: 'P', DONOS: 'dono@exemplo.com=Beto, ela@exemplo.com=Zoé', DONO_EMAIL: 'dono@exemplo.com', SESSION_SECRET: 's', SESSION_VERSION: '1' } });
  return { env, v: p.abas.Garagem.v, s: env.ctx.issueSession_('ela@exemplo.com') };
}
const novo = (o) => ({ veiculo: 'Preta', data: '2027-01-09', km: 15000, servico: 'Pneus', valor: 1300, oficina: 'Y', detalhes: '=1+1', ...o });

test('API: lê só os veículos cadastrados e dá ID às linhas antigas sem mexer no resto', () => {
  const { env, v, s } = montar();
  const g = env.chamar('painel.dados', {}, s).result.garagem;
  assert.deepEqual(g.veiculos.map((x) => [x.nome, x.tipo, x.revisaoKm]), [['Azul', 'carro', 10000], ['Preta', 'moto', 6000]]);
  assert.deepEqual(g.servicos.map((x) => [x.veiculo, x.data, x.km, x.valor]), [['Azul', '2026-04-25', null, 873.58], ['Preta', '2026-12-17', 14493, 3002]]);
  assert.equal(v[0][8], 'ID');
  assert.equal(v[1][8], g.servicos[0].id);
  assert.equal(v[1][7], 'guardar');
});

test('API: registra, edita e exclui; recusa o que não faz sentido', () => {
  const { env, v, s } = montar();
  const { id } = env.chamar('garagem.salvar', { servico: novo() }, s).result;
  assert.deepEqual([v[4][0], v[4][2], v[4][3], v[4][4], v[4][6], v[4][8]], ['Preta', 15000, 'Pneus', 1300, "'=1+1", id], 'fórmula vira texto');
  const az = env.chamar('painel.dados', {}, s).result.garagem.servicos[0];
  assert.ok(env.chamar('garagem.salvar', { servico: { ...az, km: 28300 } }, s).ok);
  assert.deepEqual([v[1][2], v[1][7]], [28300, 'guardar'], 'coluna de fora continua');
  assert.ok(env.chamar('garagem.excluir', { id }, s).ok);
  assert.equal(v.length, 4);
  for (const ruim of [{ veiculo: 'Vendido' }, { data: '2027-01-11' }, { data: 'x' }, { km: 'abc' }, { servico: ' ' }, { valor: -1 }, { id: '../x' }]) {
    assert.equal(env.chamar('garagem.salvar', { servico: novo(ruim) }, s).error, 'INVALID', JSON.stringify(ruim));
  }
  assert.equal(env.chamar('garagem.salvar', { servico: novo() }).error, 'UNAUTHENTICATED');
});

const web = new URL('../../web/js/', import.meta.url);
const url = (t) => `data:text/javascript;base64,${Buffer.from(t).toString('base64')}`;
const ler = (f) => readFileSync(new URL(f, web), 'utf8');
const ui = url(ler('ui.js'));
const grafico = url(ler('grafico.js').replace(/'\.\/ui\.js[^']*'/, `'${ui}'`));
const G = await import(url(ler('garagem.js').replace(/'\.\/ui\.js[^']*'/, `'${ui}'`).replace(/'\.\/grafico\.js[^']*'/, `'${grafico}'`)));
const hoje = '2027-01-10';
const sv = (o) => ({ id: Math.random().toString(36).slice(2), veiculo: 'Preta', data: '2026-12-17', km: 14493, servico: 'Revisão', valor: 100, oficina: '', detalhes: '', ...o });
const venc = { id: 'r', item: 'Revisão da moto (óleo)', tipo: 'Outro', aba: 'Beto', origem: 'painel', vence: '2027-06-17', repete: 6, avisar: 15, obs: '' };
const moto = { nome: 'Preta', tipo: 'moto', revisaoKm: 6000 };
const d = (servicos, itens = [venc]) => ({ hoje, itens, garagem: { veiculos: [moto], servicos }, veiculos: [] });

test('cartão: km atual, próxima revisão por data ou km e gasto de 12 meses', () => {
  const r = G.resumo(moto, [sv(), sv({ data: '2027-01-08', km: 17493, servico: 'Quilometragem', valor: 0 }), sv({ data: '2026-01-10', valor: 999 }), sv({ data: '2026-01-11', servico: 'Seguro', valor: 50 })], [venc], hoje);
  assert.deepEqual([r.km, r.proxKm, r.proxData, r.gasto12, r.ciclo], [17493, 20493, '2027-06-17', 150, 0.5]);
  const semKm = G.resumo(moto, [sv({ km: null })], [], hoje);
  assert.deepEqual([semKm.km, semKm.proxKm, semKm.proxData], [null, null, '']);
});

test('formulário: números em pt-BR e km que só cresce', () => {
  const f = (o) => new Map(Object.entries({ veiculo: 'Preta', servico: 'Pneus', data: '2027-01-05', km: '15.200', valor: '1.234,56', oficina: '', detalhes: '', ...o }));
  const base = d([sv()]);
  const ok = G.lerServico(f(), base, '').servico;
  assert.deepEqual([ok.km, ok.valor], [15200, 1234.56]);
  assert.deepEqual(['1300', '1.300', '99,9', ''].map((v) => G.lerServico(f({ valor: v }), base, '').servico.valor), [1300, 1300, 99.9, 0]);
  assert.match(G.lerServico(f({ km: '14.000' }), base, '').erro, /14\.493 km/);
  assert.match(G.lerServico(f({ km: '15000', data: '2026-12-01' }), base, '').erro, /depois dessa data/);
  assert.match(G.lerServico(f({ data: '2027-02-01' }), base, '').erro, /não chegou/);
  assert.match(G.lerServico(f({ servico: 'Quilometragem', km: '' }), base, '').erro, /km/);
});

test('revisão nova empurra o vencimento; pneu, registro antigo e quem não vê o item não mexem', () => {
  const base = d([sv()]);
  assert.equal(G.proximaRevisao(sv({ data: '2027-01-09' }), base).vence, '2027-07-09');
  assert.equal(G.proximaRevisao(sv({ data: '2027-01-09', servico: 'Troca de óleo e filtro' }), base).abaOriginal, 'Beto');
  assert.equal(G.proximaRevisao(sv({ data: '2027-01-09', servico: 'Pneus' }), base), null);
  assert.equal(G.proximaRevisao(sv({ data: '2026-05-01' }), base), null);
  assert.equal(G.proximaRevisao(sv({ data: '2027-01-09' }), d([], [])), null);
});

test('tela: escapa o texto da planilha e filtra', () => {
  const html = G.garagemHtml(d([sv({ servico: '<b>x</b>', detalhes: '<img>' }), sv({ servico: 'Seguro' })]), { veiculo: '', filtro: 'seguro' });
  assert.ok(!html.includes('<img>') && !html.includes('<b>x</b>'));
  assert.equal((html.match(/class="li"/g) || []).length, 1);
});
