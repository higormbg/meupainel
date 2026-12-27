// Backup semanal (api/Backup.gs) com planilhas em memória e dados fictícios.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregar, planilhaFake, abaFake } from './ambiente.mjs';

const CAB = ['ID', 'Item', 'Tipo', 'Vence em'];
const montar = (backup, props = {}, dia = '2027-01-10') => carregar({
  planilhas: {
    P: planilhaFake({ Beto: abaFake([CAB, ['b1', 'CNH', 'Documento', '']]), Comum: abaFake([CAB]), Auditoria: abaFake([['Quando'], ['x']]) }),
    B: backup,
  },
  props: { SPREADSHEET_ID: 'P', DONOS: 'dono@exemplo.com=Beto', BACKUP_ID: 'B', ...props },
  agora: new Date(`${dia}T11:00:00Z`),
});

test('backup: copia no aviso das 8h, uma vez por semana, sem a Auditoria', () => {
  const b = planilhaFake({ 'Página1': abaFake() });
  const env = montar(b);
  env.ctx.avisarDiario();
  assert.deepEqual(Object.keys(b.abas), ['Beto 2027-01-10', 'Comum 2027-01-10']);
  assert.equal(b.abas['Beto 2027-01-10'].v[1][1], 'CNH');
  assert.equal(JSON.parse(env.store.ROTINA_backup).ok, true);
  const seguinte = montar(b, { BACKUP_ULTIMO: env.store.BACKUP_ULTIMO }, '2027-01-16');
  seguinte.ctx.avisarDiario();
  assert.equal(Object.keys(b.abas).length, 2, 'seis dias depois: ainda não');
  const semana = montar(b, { BACKUP_ULTIMO: env.store.BACKUP_ULTIMO }, '2027-01-17');
  semana.ctx.avisarDiario();
  assert.equal(Object.keys(b.abas).length, 4, 'uma semana depois: copia');
  semana.ctx.backupAgora();
  assert.equal(Object.keys(b.abas).length, 4, 'no mesmo dia troca, não duplica');
});

test('backup: guarda 8 semanas e não mexe em aba com conteúdo que não é cópia', () => {
  const abas = { 'Anotações': abaFake([['minha nota']]) };
  for (let i = 1; i <= 9; i++) { abas[`Beto 2026-11-0${i}`] = abaFake([CAB]); abas[`Comum 2026-11-0${i}`] = abaFake([CAB]); }
  const b = planilhaFake(abas);
  montar(b).ctx.backupSemanal_();
  const nomes = Object.keys(b.abas);
  assert.equal(nomes.length, 1 + 8 * 2);
  assert.ok(nomes.includes('Anotações') && nomes.includes('Beto 2026-11-03') && !nomes.includes('Beto 2026-11-02'));
});

test('backup: sem BACKUP_ID não faz nada; se falhar, o aviso sai e tenta de novo no outro dia', () => {
  const sem = montar(planilhaFake({}), { BACKUP_ID: '' });
  sem.ctx.avisarDiario();
  assert.equal(sem.store.ROTINA_backup, undefined);
  const falha = montar(planilhaFake({}), { BACKUP_ID: 'nao-existe' });
  falha.ctx.avisarDiario();
  assert.equal(JSON.parse(falha.store.ROTINA_aviso).ok, true);
  assert.equal(JSON.parse(falha.store.ROTINA_backup).ok, false);
  assert.equal(falha.store.BACKUP_ULTIMO, undefined);
  const mesma = montar(planilhaFake({}), { BACKUP_ID: 'P' });
  mesma.ctx.backupSemanal_();
  assert.match(JSON.parse(mesma.store.ROTINA_backup).m, /própria planilha/);
});
