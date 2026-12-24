// Fluxo da API de ponta a ponta com planilhas em memória e dados fictícios:
// login, painel, salvar, Já fiz/Desfazer, permissões e o aviso das 8h.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregar, planilhaFake, abaFake } from './ambiente.mjs';

const CAB = ['ID', 'Item', 'Tipo', 'Vence em', 'Repete (meses)', 'Avisar (dias antes)', 'Observação', 'Ativo', 'Feito em', 'Feito por', 'Vencimento anterior'];
const dia = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const CLIENT = '408089292111-hr51798btbhq1uh8p3h8s43smfoe5jnt.apps.googleusercontent.com';
const tok = (email) => ({ aud: CLIENT, iss: 'accounts.google.com', exp: String(Math.floor(new Date('2027-01-10T12:00:00Z').getTime() / 1000) + 600), email_verified: 'true', email });

function montar() {
  const painel = planilhaFake({
    Beto: abaFake([CAB, ['h1', 'CNH (Beto)', 'Documento', dia('2027-01-25'), 120, 30, '', 'Sim', '', '', ''], ['', 'Linha digitada à mão', 'Outro', '', '', '', '', '', '', '', '']]),
    'Zoé': abaFake([CAB, ['a1', 'Passaporte (Zoé)', 'Documento', dia('2027-05-01'), 120, 180, '', 'Sim', '', '', '']]),
    Comum: abaFake([CAB, ['c1', 'Reajuste do aluguel', 'Casa', dia('2027-03-01'), 12, 30, '', 'Sim', '', '', ''], ['c2', 'Vacinas do Rex', 'Pet', '', 12, 15, '', 'Sim', '', '', '']]),
  });
  const despesas = planilhaFake({
    Lembretes: abaFake([
      ['ID', 'Lembrete', 'Tipo', 'Vence em', 'Repete (meses)', 'Avisar (dias antes)', 'Valor', 'Como fazer', 'Ativo', 'Feito em', 'Feito por', 'Vencimento anterior'],
      ['L1', 'Seguro fictício', 'Seguro', dia('2027-01-30'), 12, 30, 100, 'Cotar', 'Sim', '', '', ''],
      ['L2', 'Chave do app', 'Sistema', dia('2027-01-15'), 12, 30, '', '', 'Sim', '', '', ''],
      ['L3', 'Desligado', 'Seguro', dia('2027-01-15'), 12, 30, '', '', 'Não', '', '', ''],
    ]),
    'Faturas OF': abaFake([['Atualizado em', 'Cartao', 'Vencimento', 'Fechamento', 'Total', 'Pagamento minimo', 'Encargos', 'Tipos de encargo', 'Pago', 'ID'],
      ['', 'Cartão X', dia('2027-01-15'), '', 321.5, 0, 0, '', 0, 'f1']]),
  });
  const voos = planilhaFake({ Voos: abaFake([['id', 'data', 'voo', 'origem', 'destino', 'partida', 'status', 'quem'], ['v1', '2027-01-12', 'XX 100', 'AAA', 'BBB', '07:30', 'programado', 'Beto']]) });
  return carregar({
    planilhas: { P: painel, D: despesas, V: voos },
    props: { SPREADSHEET_ID: 'P', DESPESAS_ID: 'D', VOOS_ID: 'V', DONOS: 'dono@exemplo.com=Beto, ela@exemplo.com=Zoé', DONO_EMAIL: 'dono@exemplo.com', SESSION_SECRET: 's3gr3d0', SESSION_VERSION: '1' },
    tokens: { th: tok('dono@exemplo.com'), ta: tok('ela@exemplo.com'), tx: tok('estranho@exemplo.com') },
  });
}

const entrar = (env, t) => env.chamar('auth.login', { idToken: t }).result.session;

test('login: só quem está em DONOS; estranho gera alerta por e-mail', () => {
  const env = montar();
  assert.ok(entrar(env, 'th'));
  const r = env.chamar('auth.login', { idToken: 'tx', aparelho: 'iPhone · Safari' });
  assert.equal(r.error, 'FORBIDDEN');
  assert.equal(env.emails.length, 1);
  assert.match(env.emails[0].subject, /acesso negada/);
  assert.equal(env.chamar('painel.dados', {}, 'forjada.assinatura').error, 'UNAUTHENTICATED');
});

test('painel: cada um vê o seu e o Comum; Sistema só para o dono; faturas e voos', () => {
  const env = montar();
  const h = env.chamar('painel.dados', {}, entrar(env, 'th')).result;
  assert.deepEqual(h.abas, ['Beto', 'Comum']);
  const nomes = h.itens.map((i) => i.item);
  assert.ok(nomes.includes('CNH (Beto)') && nomes.includes('Reajuste do aluguel') && nomes.includes('Chave do app'));
  assert.ok(!nomes.includes('Passaporte (Zoé)') && !nomes.includes('Desligado'));
  assert.ok(nomes.includes('Linha digitada à mão'), 'linha sem ID aparece');
  assert.ok(env.ctx.planilha_().getSheetByName('Beto').v[2][0], 'e ganha um ID na planilha');
  assert.deepEqual(h.itens.filter((i) => i.estado === 'prazo').map((i) => i.item), ['Chave do app', 'CNH (Beto)', 'Seguro fictício']);
  assert.equal(h.faturas[0].valor, 321.5);
  assert.equal(h.voos[0].voo, 'XX 100');
  assert.deepEqual({ ...h.fontes }, { despesas: 'ok', faturas: 'ok', voos: 'ok' });

  const a = env.chamar('painel.dados', {}, entrar(env, 'ta')).result;
  const nomesA = a.itens.map((i) => i.item);
  assert.ok(nomesA.includes('Passaporte (Zoé)') && nomesA.includes('Seguro fictício'));
  assert.ok(!nomesA.includes('CNH (Beto)') && !nomesA.includes('Chave do app'));
  assert.equal(a.voos.length, 0, 'voo só do Beto');
});

test('salvar, mudar de aba, Já fiz, Desfazer e excluir', () => {
  const env = montar();
  const s = entrar(env, 'th');
  const novo = env.chamar('venc.salvar', { item: { item: 'Passaporte (Beto)', aba: 'Beto', tipo: 'Documento', vence: '2027-06-01', repete: 120, avisar: 180 } }, s).result;
  assert.ok(novo.id);
  assert.equal(env.chamar('venc.salvar', { item: { item: 'X', aba: 'Zoé' } }, s).error, 'FORBIDDEN', 'não grava na aba dela');
  assert.equal(env.chamar('venc.excluir', { id: 'a1', aba: 'Zoé' }, s).error, 'FORBIDDEN');

  // Já fiz numa CNH que repete a cada 10 anos: a data pula; Desfazer volta.
  assert.ok(env.chamar('venc.feito', { id: 'h1', aba: 'Beto', vence: '2027-01-25' }, s).ok);
  let cnh = env.chamar('painel.dados', {}, s).result.itens.find((i) => i.id === 'h1');
  assert.equal(cnh.vence, '2037-01-25');
  assert.equal(cnh.anterior, '2027-01-25');
  assert.equal(env.chamar('venc.feito', { id: 'h1', aba: 'Beto', vence: '2027-01-25' }, s).result.semMudanca, true, 'toque duplo não pula de novo');
  env.chamar('venc.feito', { id: 'h1', aba: 'Beto', vence: '2027-01-25', feito: false }, s);
  cnh = env.chamar('painel.dados', {}, s).result.itens.find((i) => i.id === 'h1');
  assert.equal(cnh.vence, '2027-01-25');
  assert.equal(cnh.feitoEm, '');

  // Mudar de aba (Beto → Comum) leva a linha junto.
  env.chamar('venc.salvar', { item: { id: novo.id, abaOriginal: 'Beto', item: 'Passaporte (Beto)', aba: 'Comum', tipo: 'Documento', vence: '2027-06-01', repete: 120, avisar: 180 } }, s);
  const depois = env.chamar('painel.dados', {}, s).result.itens.filter((i) => i.id === novo.id);
  assert.deepEqual(depois.map((i) => i.aba), ['Comum']);
  assert.ok(env.chamar('venc.excluir', { id: novo.id, aba: 'Comum' }, s).ok);
  assert.ok(!env.chamar('painel.dados', {}, s).result.itens.some((i) => i.id === novo.id));
  assert.ok(env.ctx.planilha_().getSheetByName('Auditoria').v.length > 4, 'auditoria registrada');
});

test('aviso das 8h: um push por pessoa só com novidade, e nada no dia seguinte', () => {
  const env = montar();
  const s = entrar(env, 'th');
  env.chamar('push.assinar', { endpoint: 'https://web.push.apple.com/abc' }, s);
  assert.equal(env.chamar('push.assinar', { endpoint: 'https://evil.example.com/x' }, s).error, 'BAD_REQUEST');
  env.ctx.avisarDiario();
  assert.equal(env.enviados.filter((u) => u.startsWith('https://web.push.apple.com')).length, 1);
  const txt = env.chamar('avisos.ultimos', {}, s).result.aviso;
  assert.equal(txt.titulo, '3 vencimentos chegando');
  assert.match(txt.corpo, /CNH \(Beto\)/);
  assert.match(JSON.parse(env.store.ROTINA_aviso).m, /avisou Beto: 3; Zoé: 2 \(sem aparelho/);

  env.ctx.avisarDiario();
  assert.equal(env.enviados.length, 1, 'mesma situação: nenhum push novo');
  assert.equal(JSON.parse(env.store.ROTINA_aviso).m, 'nada novo');
});

test('segurança: ações herdadas do objeto, configuração incompleta e aparelho de outra pessoa', () => {
  const env = montar();
  ['constructor', 'toString', 'valueOf', '__proto__', 'hasOwnProperty'].forEach((a) => assert.equal(env.chamar(a, { x: 1 }).error, 'NOT_FOUND', a));
  ['painel.dados', 'venc.salvar', 'venc.excluir', 'venc.feito', 'push.chave', 'push.assinar', 'push.cancelar', 'push.teste', 'avisos.ultimos', 'auth.logout']
    .forEach((a) => assert.equal(env.chamar(a).error, 'UNAUTHENTICATED', `${a} sem sessão`));
  const s = entrar(env, 'th'), z = entrar(env, 'ta');
  assert.equal(env.chamar('painel.dados', {}, `${z.split('.')[0]}.${s.split('.')[1]}`).error, 'UNAUTHENTICATED', 'corpo de um com assinatura de outro');
  env.chamar('push.assinar', { endpoint: 'https://web.push.apple.com/abc' }, s);
  env.chamar('push.cancelar', { endpoint: 'https://web.push.apple.com/abc' }, z);
  assert.equal(env.chamar('painel.dados', {}, s).result.aparelhos, 1, 'não desliga o aparelho do outro');
  env.store.SESSION_VERSION = '2'; env.ctx.PROPS_ = null;
  assert.equal(env.chamar('painel.dados', {}, s).error, 'UNAUTHENTICATED', 'sessão revogada');
  // Sem rodar configurar: erro claro e nada de "Login" na auditoria.
  const nova = montar(); delete nova.store.SESSION_SECRET;
  assert.equal(nova.chamar('auth.login', { idToken: 'th' }).error, 'MISCONFIGURED');
  const aud = nova.ctx.planilha_().getSheetByName('Auditoria');
  assert.ok(!aud || !aud.v.some((l) => l[2] === 'auth.login'));
});

test('agendas: uma por pessoa, cada uma com o seu e o Comum, sem duplicar', () => {
  const env = montar();
  const nomes = () => Object.values(env.agendas.cal).map((c) => [c.summary, c.acl.join()]);
  env.ctx.configurar();
  const esperado = [['Painel Beto', ''], ['Painel Zoé', 'reader:ela@exemplo.com']];
  assert.deepEqual(nomes(), esperado);
  const ev = (nome) => Object.values(Object.values(env.agendas.cal).find((c) => c.summary === nome).eventos).filter((e) => e.status !== 'cancelled');
  assert.deepEqual(ev('Painel Beto').map((e) => [e.summary, e.start.date, e.end.date]), [['CNH (Beto)', '2027-01-25', '2027-01-26'], ['Reajuste do aluguel', '2027-03-01', '2027-03-02']], 'sem data não entra');
  assert.deepEqual(ev('Painel Zoé').map((e) => e.summary), ['Passaporte (Zoé)', 'Reajuste do aluguel'], 'nada do Beto');
  assert.ok(ev('Painel Beto').every((e) => /^[a-v0-9]{5,1024}$/.test(e.id) && !e.reminders.useDefault && !e.reminders.overrides.length));
  const antes = env.agendas.log.length;
  env.ctx.configurar();
  assert.equal(env.agendas.log.length, antes, 'rodar de novo não grava nada');
  assert.deepEqual(nomes(), esperado);

  // Salvar, já fiz, excluir e recriar refletem na hora; trocar de aba muda de agenda.
  const s = entrar(env, 'th');
  const item = { id: 'h1', item: 'CNH (Beto)', tipo: 'Documento', aba: 'Beto', abaOriginal: 'Beto', vence: '2027-01-25', repete: 12, avisar: 30, obs: 'Levar foto' };
  assert.ok(env.chamar('venc.salvar', { item }, s).ok);
  assert.match(ev('Painel Beto')[0].description, /Levar foto/);
  assert.ok(env.chamar('venc.feito', { id: 'h1', aba: 'Beto', vence: '2027-01-25' }, s).ok);
  assert.equal(ev('Painel Beto')[0].start.date, '2028-01-25');
  assert.ok(env.chamar('venc.salvar', { item: { ...item, aba: 'Comum' } }, s).ok);
  assert.equal(ev('Painel Beto').length, 2);
  assert.equal(ev('Painel Zoé').length, 3, 'no Comum, os dois veem');
  assert.ok(env.chamar('venc.salvar', { item: { ...item, abaOriginal: 'Comum' } }, s).ok);
  assert.equal(ev('Painel Beto').length, 2, 'evento apagado volta');
  assert.equal(ev('Painel Zoé').length, 2, 'voltou a ser só dele');
  const dele = env.chamar('painel.dados', {}, s).result.agenda, dela = env.chamar('painel.dados', {}, entrar(env, 'ta')).result.agenda;
  assert.equal(dele.ok, true);
  const id = (a) => Buffer.from(a.link.split('cid=')[1], 'base64url').toString();
  assert.deepEqual([dele, dela].map((a) => env.agendas.cal[id(a)].summary), ['Painel Beto', 'Painel Zoé'], 'cada um recebe só o seu link');
});

test('agenda fora do ar não impede de salvar; sem agenda ligada nada é chamado', () => {
  const env = montar(), s = entrar(env, 'th');
  const item = { item: 'Novo', tipo: 'Outro', aba: 'Beto', vence: '2027-06-01', repete: 0, avisar: 0, obs: '' };
  assert.ok(env.chamar('venc.salvar', { item }, s).ok);
  assert.equal(env.agendas.log.length, 0);
  env.ctx.configurar();
  env.agendas.quebrada = true;
  assert.ok(env.chamar('venc.salvar', { item }, s).ok);
  assert.equal(env.chamar('painel.dados', {}, s).result.agenda.ok, false);
  env.agendas.quebrada = false;
  env.ctx.desligarAgendas();
  assert.equal(Object.keys(env.agendas.cal).length, 0);
});

test('repete a cada 15 dias: grava "15 dias" na planilha e pula a partir de hoje', () => {
  const env = montar(), s = entrar(env, 'th');
  const { id } = env.chamar('venc.salvar', { item: { item: 'Cortar cabelo', tipo: 'Outro', aba: 'Beto', vence: '2027-01-08', repete: '-15', avisar: '2', obs: '' } }, s).result;
  const linha = () => env.ctx.planilha_().getSheetByName('Beto').v.find((l) => l[0] === id);
  assert.equal(linha()[4], '15 dias');
  assert.ok(env.chamar('venc.feito', { id, aba: 'Beto', vence: '2027-01-08' }, s).ok);
  const it = env.chamar('painel.dados', {}, s).result.itens.find((i) => i.id === id);
  assert.deepEqual([it.vence, it.repete, it.estado], ['2027-01-25', -15, 'depois']);
  assert.equal(linha()[4], '15 dias');
});
