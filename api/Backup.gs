/**
 * Backup semanal: copia as abas da planilha Meu Painel (menos a Auditoria) para uma planilha separada,
 * uma aba por cópia ("Comum 2027-01-10"), guardando as 8 últimas semanas.
 * Roda junto com o aviso das 8h, mas só copia quando já passou uma semana. Se falhar, tenta no dia seguinte.
 * Usa só a permissão de planilhas que o script já tem (não pede acesso ao Drive).
 * Propriedades: BACKUP_ID (planilha de backup; vazia desliga) e BACKUP_ULTIMO (ms da última cópia).
 * Para restaurar: abrir a aba da data, copiar as linhas e colar na aba de mesmo nome da planilha principal.
 */

var BACKUP_SEMANAS_ = 8;
var BACKUP_INTERVALO_MS_ = 7 * 86400e3 - 2 * 3600e3; // uma semana, com folga para o horário do gatilho
var BACKUP_NOME_ = /^.+ (\d{4}-\d{2}-\d{2})$/;

/** Abas de backup a apagar: as de datas mais antigas que as `semanas` últimas. */
function backupsVelhos_(nomes, semanas) {
  var datas = {};
  nomes.forEach(function (n) { var m = BACKUP_NOME_.exec(n); if (m) datas[m[1]] = true; });
  var ficam = Object.keys(datas).sort().reverse().slice(0, semanas);
  return nomes.filter(function (n) { var m = BACKUP_NOME_.exec(n); return m && ficam.indexOf(m[1]) < 0; });
}

/** Copia se já passou uma semana (ou se forcar). Devolve true se copiou. Nunca atrapalha quem chamou. */
function backupSemanal_(forcar) {
  try {
    var p = propsScript_(), id = p.getProperty('BACKUP_ID'), agora = Date.now();
    if (!id) return false;
    if (!forcar && agora - Number(p.getProperty('BACKUP_ULTIMO') || 0) < BACKUP_INTERVALO_MS_) return false;
    if (id === p.getProperty('SPREADSHEET_ID')) throw new Error('BACKUP_ID é a própria planilha do painel');
    var destino = SpreadsheetApp.openById(id), dia = hojeIso_();
    var abas = planilha_().getSheets().filter(function (s) { return s.getName() !== ABA_AUDITORIA; });
    abas.forEach(function (s) {
      var nome = s.getName() + ' ' + dia, repetida = destino.getSheetByName(nome);
      var copia = s.copyTo(destino);
      if (repetida) destino.deleteSheet(repetida);
      copia.setName(nome);
    });
    // Só depois de copiar tudo: apaga as semanas antigas e a aba vazia que vem na planilha nova.
    var velhas = backupsVelhos_(destino.getSheets().map(function (s) { return s.getName(); }), BACKUP_SEMANAS_);
    destino.getSheets().forEach(function (s) {
      var n = s.getName();
      if (velhas.indexOf(n) >= 0 || (!BACKUP_NOME_.test(n) && s.getLastRow() === 0)) destino.deleteSheet(s);
    });
    p.setProperty('BACKUP_ULTIMO', String(agora));
    registrarRotina_('backup', true, abas.length + ' abas copiadas');
    return true;
  } catch (e) {
    registrarRotina_('backup', false, e.message);
    return false;
  }
}

/** Para rodar no editor do Apps Script, se quiser um backup na hora. */
function backupAgora() {
  Logger.log(backupSemanal_(true) ? 'Backup feito.' : 'Não fez: ' + ((lerRotina_('backup') || {}).m || 'falta a propriedade BACKUP_ID'));
}
