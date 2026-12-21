/**
 * Alertas de segurança por e-mail (versão enxuta do Meus Voos), para ALERT_EMAIL ou o dono:
 *  - negado:     conta Google fora de DONOS tentou entrar (na hora; no máximo 1 por hora por conta);
 *  - credencial: sessão adulterada ou token inválido 5 vezes em 10 min.
 * A contagem fica no CacheService; há teto de 5 e-mails de segurança por dia.
 * SEGURANCA_ALERTAS=0 desliga os e-mails (a Auditoria continua).
 */

var SEG_JANELA_MS = 10 * 60 * 1000;
var SEG_LIMITE_CREDENCIAL = 5;
var SEG_EMAILS_DIA = 5;

function destinoAlerta_() { return propOpcional_('ALERT_EMAIL') || propOpcional_('DONO_EMAIL') || allowedEmails_()[0]; }

function emailSeg_(assunto, corpo) {
  var p = propsScript_();
  if (p.getProperty('SEGURANCA_ALERTAS') === '0' || !destinoAlerta_()) return false;
  var dia = hojeIso_();
  var cont = {};
  try { cont = JSON.parse(p.getProperty('SEG_DIA') || '{}'); } catch (e) { cont = {}; }
  if (cont.dia !== dia) cont = { dia: dia, n: 0 };
  if (cont.n >= SEG_EMAILS_DIA) return false;
  cont.n++;
  p.setProperty('SEG_DIA', JSON.stringify(cont));
  MailApp.sendEmail({ to: destinoAlerta_(), subject: 'Meu Painel: ' + assunto, body: corpo });
  return true;
}

function quandoSp_() { return Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm'); }

function alertDeniedLogin_(info) {
  try {
    info = info || {};
    var email = limpo_(info.email, 120) || '(desconhecida)';
    var cache = CacheService.getScriptCache();
    var key = 'alert:' + Utilities.base64EncodeWebSafe(email).slice(0, 200);
    if (cache.get(key)) return;
    cache.put(key, '1', ALERT_THROTTLE_SECONDS);
    var aparelho = limpo_(info.aparelho, 60);
    audit_(email, 'auth.negado', 'Tentativa de login negada' + (aparelho ? ' (' + aparelho + ')' : ''));
    emailSeg_('tentativa de acesso negada',
      'Uma conta Google fora da lista de acesso tentou entrar no Meu Painel.\n\n'
      + 'Conta: ' + email + '\n' + (info.nome ? 'Nome na conta: ' + limpo_(info.nome, 80) + '\n' : '')
      + (aparelho ? 'Aparelho (informado pelo navegador): ' + aparelho + '\n' : '')
      + 'Quando: ' + quandoSp_() + '\n\nO acesso foi bloqueado e nenhum dado saiu. Se não reconhece a conta, '
      + 'não precisa fazer nada; se for de vocês, confira a propriedade DONOS.');
  } catch (e) {
    console.warn('Alerta de login negado não enviado: ' + e);
  }
}

/** Sessão adulterada ou token inválido: vira alerta só quando se repete. */
function suspeita_() {
  try {
    var cache = CacheService.getScriptCache();
    var chave = 'seg:cred:' + Math.floor(Date.now() / SEG_JANELA_MS);
    var n = Number(cache.get(chave) || 0) + 1;
    cache.put(chave, String(n), Math.ceil(SEG_JANELA_MS / 1000) + 60);
    if (n !== SEG_LIMITE_CREDENCIAL || cache.get('segpausa')) return;
    cache.put('segpausa', '1', 6 * 3600);
    audit_('(anônimo)', 'seguranca.credencial', n + '+ tentativas em 10 min');
    emailSeg_('tentativas de acesso com sessão inválida',
      'Nos últimos 10 minutos chegaram ' + n + ' ou mais pedidos com sessão adulterada ou login inválido.\n\n'
      + 'Quando: ' + quandoSp_() + '\n\nTodos foram recusados e nenhum dado saiu. Se continuar, rode a função '
      + 'revogarSessoes no Apps Script (vocês entram de novo com o Google).');
  } catch (e) {
    console.warn('Registro de segurança falhou: ' + e);
  }
}

/** No editor: derruba todas as sessões (todo mundo entra de novo com o Google). */
function revogarSessoes() {
  var p = propsScript_();
  var v = Number(p.getProperty('SESSION_VERSION') || 1) + 1;
  p.setProperty('SESSION_VERSION', String(v));
  PROPS_ = null;
  console.log('Sessões revogadas. SESSION_VERSION agora é ' + v + '.');
}
