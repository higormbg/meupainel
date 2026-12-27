/**
 * Instalação. Rodar UMA vez no editor do Apps Script, depois de preencher as propriedades
 * (Configurações do projeto › Propriedades do script):
 *   SPREADSHEET_ID   ID da planilha "Meu Painel" (o trecho da URL entre /d/ e /edit)
 *   DONOS            quem entra e qual aba é de quem: "seu@gmail.com=Nome1, dela@gmail.com=Nome2"
 * Opcionais:
 *   DESPESAS_ID      planilha do Minhas Despesas (lê Lembretes e Faturas OF; nunca grava)
 *   VOOS_ID          planilha do Meus Voos (lê a aba Voos; nunca grava)
 *   BACKUP_ID        planilha vazia, sua, que recebe o backup semanal (vazia: sem backup)
 *   ALERT_EMAIL      para onde vão os alertas de segurança (padrão: o dono)
 *   SEGURANCA_ALERTAS=0 desliga os e-mails de segurança
 * Gravadas pelo script: SESSION_SECRET, SESSION_VERSION, DONO_EMAIL, PUSH_*, AVISADOS_*, AVISO_*, ROTINA_*, AGENDA_*, BACKUP_ULTIMO.
 * Abas opcionais: Veículos (valor na Tabela FIPE) e Tempo (cidade da previsão do fim de semana).
 */

function configurar() {
  var p = propsScript_();
  if (!p.getProperty('SPREADSHEET_ID')) throw new Error('Falta a propriedade SPREADSHEET_ID.');
  var dono = Session.getEffectiveUser().getEmail().toLowerCase();
  if (!p.getProperty('DONOS')) throw new Error('Falta a propriedade DONOS.');
  p.setProperty('DONO_EMAIL', dono);
  if (!p.getProperty('SESSION_SECRET')) {
    var bytes = [];
    for (var i = 0; i < 4; i++) bytes = bytes.concat(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Date.now() + Math.random()));
    p.setProperty('SESSION_SECRET', Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, ''));
  }
  if (!p.getProperty('SESSION_VERSION')) p.setProperty('SESSION_VERSION', '1');
  PROPS_ = null;

  // Uma aba por pessoa de DONOS, a Comum e a Auditoria (as que já existem ficam como estão).
  Object.keys(donos_()).forEach(function (e) { aba_(abaDe_(e), COLS_VENC); });
  aba_(ABA_COMUM, COLS_VENC);
  aba_(ABA_AUDITORIA, COLS_AUDITORIA);
  aba_(ABA_VEICULOS, COLS_VEICULOS);
  aba_(ABA_TEMPO, COLS_TEMPO);
  aba_(ABA_GARAGEM, COLS_GARAGEM);

  // Gatilho do aviso diário, por volta das 8h. Recria sem duplicar.
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (['avisarDiario', 'atualizarAgendas'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('avisarDiario').timeBased().atHour(8).nearMinute(0).everyDays(1).inTimezone(TZ).create();
  // Agendas do Google, conferidas de hora em hora.
  ScriptApp.newTrigger('atualizarAgendas').timeBased().everyHours(1).create();
  var agenda;
  try { agenda = ligarAgendas() ? 'ok' : 'erro: ' + (lerRotina_('agenda') || {}).m; } catch (e) { agenda = 'erro: ' + e.message; }

  var fontes = {};
  lerLembretesDespesas_(fontes);
  lerVoosExternos_(fontes);
  Logger.log('Pronto. Acesso: ' + allowedEmails_().join(', ') + '. Minhas Despesas: ' + (fontes.despesas || '?')
    + '. Meus Voos: ' + (fontes.voos || '?') + '. Agendas: ' + agenda + '.');
}

/** Teste: mostra no registro o que o painel do dono veria hoje. */
function testarPainel() {
  var r = handleDados_({}, propOpcional_('DONO_EMAIL') || allowedEmails_()[0]);
  Logger.log(JSON.stringify({ fontes: r.fontes, itens: r.itens.length, atencao: r.itens.filter(precisaAtencao_).map(function (i) { return i.item + ' (' + textoDias_(i.dias) + ')'; }), faturas: r.faturas, voos: r.voos }, null, 2));
}
