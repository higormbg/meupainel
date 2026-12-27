/**
 * Aviso diário (gatilho às 8h, Setup.gs). Para cada pessoa de DONOS: se algum vencimento
 * ENTROU no prazo (ou venceu) desde a última checagem, manda UM push com a lista. Nos outros
 * dias, nada. Faturas e voos não geram push aqui: o Minhas Despesas e o Meus Voos já avisam.
 *
 * No fim, faz o backup da semana, se for o dia (Backup.gs).
 *
 * Guardado nas propriedades: AVISADOS_* (chaves já avisadas) e AVISO_* (texto do
 * último aviso, que o service worker busca quando o push chega).
 */

/** Nome de propriedade por pessoa (a aba pode ter acento: vira base64). */
function chaveAba_(prefixo, aba) { return prefixo + Utilities.base64EncodeWebSafe(aba).replace(/=+$/, ''); }

function avisarDiario() {
  try {
    var hoje = hojeIso_(), fontes = {}, subs = lerAssinaturas_(), p = propsScript_(), resumo = [];
    Object.keys(donos_()).forEach(function (email) {
      var aba = abaDe_(email);
      var itens = itensDe_(email, hoje, fontes);
      var avisados = [];
      try { avisados = JSON.parse(p.getProperty(chaveAba_('AVISADOS_', aba)) || '[]'); } catch (e) { avisados = []; }
      var n = novidades_(itens, avisados);
      p.setProperty(chaveAba_('AVISADOS_', aba), JSON.stringify(n.chaves.slice(0, 300)));
      var texto = textoAviso_(n.novos);
      if (!texto) return;
      p.setProperty(chaveAba_('AVISO_', aba), JSON.stringify({ q: agoraIso_(), titulo: texto.titulo, corpo: texto.corpo }));
      var entregues = enviarPush_(subs.filter(function (s) { return s.email === email; }));
      resumo.push(aba + ': ' + n.novos.length + (entregues ? '' : ' (sem aparelho com avisos ligados)'));
    });
    var falhas = Object.keys(fontes).filter(function (k) { return fontes[k] === 'erro'; });
    registrarRotina_('aviso', !falhas.length, (resumo.length ? 'avisou ' + resumo.join('; ') : 'nada novo')
      + (falhas.length ? '; não leu: ' + falhas.join(', ') : ''));
  } catch (e) {
    registrarRotina_('aviso', false, e.message);
    throw e;
  } finally {
    backupSemanal_();
  }
}

/** Para o service worker montar o texto do push (só o aviso da própria pessoa). */
function handleAvisosUltimos_(params, email) {
  var aviso = null, teste = '';
  try { aviso = JSON.parse(propsScript_().getProperty(chaveAba_('AVISO_', abaDe_(email))) || 'null'); } catch (e) { aviso = null; }
  try { teste = CacheService.getScriptCache().get('PUSH_TESTE:' + email) || ''; } catch (e) { teste = ''; }
  return { aviso: aviso, teste: teste ? new Date(Number(teste)).toISOString() : '' };
}
