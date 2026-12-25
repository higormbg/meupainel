/**
 * Agenda do Google: uma agenda por pessoa ("Painel Fulano"), com a aba dela mais a Comum. São
 * criadas na conta do dono do script; a das outras pessoas é compartilhada com elas só para leitura.
 * Só de ida: o painel escreve na agenda, e nada mudado na agenda volta. Sem lembretes nos
 * eventos: o aviso continua sendo só o push das 8h.
 *
 * Escopos: calendar.app.created (só enxerga agendas criadas por este script) e calendar.acls
 * (para compartilhar). Guardado nas propriedades: AGENDA_* (ID da agenda) e AGENDA_LEITORES_*.
 */

var API_AGENDA_ = 'https://www.googleapis.com/calendar/v3/';
var URL_APP_ = 'https://higormbg.github.io/meupainel/';

/** Chamada à API do Calendar. Devolve { codigo, corpo }; erro fora de `aceita` vira exceção. */
function agendaApi_(metodo, caminho, corpo, aceita) {
  var op = { method: metodo, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } };
  if (corpo) { op.contentType = 'application/json'; op.payload = JSON.stringify(corpo); }
  var res = UrlFetchApp.fetch(API_AGENDA_ + caminho, op);
  var codigo = res.getResponseCode(), dados = {};
  try { dados = JSON.parse(res.getContentText() || '{}'); } catch (e) { dados = {}; }
  if (codigo >= 300 && (aceita || []).indexOf(codigo) < 0) {
    throw new Error('Agenda: ' + codigo + ' ' + str_(dados.error && dados.error.message).slice(0, 120));
  }
  return { codigo: codigo, corpo: dados };
}

/** As agendas que devem existir e quem, além do dono, pode ler cada uma. */
function agendasDesejadas_() {
  return allowedEmails_().map(function (e) { return { aba: abaDe_(e), nome: 'Painel ' + abaDe_(e), leitores: ehDono_(e) ? [] : [e] }; });
}

/** Cria e compartilha o que faltar e preenche. Pode rodar de novo sem duplicar (configurar chama). */
function ligarAgendas() {
  var p = propsScript_();
  agendasDesejadas_().forEach(function (a) {
    var chave = chaveAba_('AGENDA_', a.aba), chaveLeitores = chaveAba_('AGENDA_LEITORES_', a.aba);
    var id = p.getProperty(chave);
    if (id && agendaApi_('get', 'calendars/' + encodeURIComponent(id), null, [403, 404, 410]).codigo >= 300) id = '';
    if (!id) {
      id = agendaApi_('post', 'calendars', { summary: a.nome, timeZone: TZ, description: 'Atualizada pelo Meu Painel. Para mudar, use o app.' }).corpo.id;
      p.setProperty(chave, id);
      p.deleteProperty(chaveLeitores);
    }
    var ja = str_(p.getProperty(chaveLeitores)).split(',').filter(String);
    a.leitores.filter(function (e) { return ja.indexOf(e) < 0; }).forEach(function (e) {
      // O Google manda o convite por e-mail para a pessoa adicionar a agenda.
      agendaApi_('post', 'calendars/' + encodeURIComponent(id) + '/acl', { role: 'reader', scope: { type: 'user', value: e } });
      ja.push(e);
      p.setProperty(chaveLeitores, ja.join(','));
    });
  });
  return atualizarAgendas();
}

/** Texto em hexadecimal, só com letras aceitas em ID de evento. */
function hex_(txt) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, txt, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

/** Item → evento de dia inteiro. O ID sai do item, então o mesmo item é sempre o mesmo evento. */
function eventoDe_(it) {
  var d = it.vence.split('-').map(Number);
  var fim = new Date(Date.UTC(d[0], d[1] - 1, d[2] + 1)).toISOString().slice(0, 10);
  var ev = {
    id: 'mp' + hex_(it.aba + '/' + it.id).slice(0, 30),
    summary: it.item,
    description: (it.obs ? it.obs + '\n\n' : '') + 'Para mudar ou marcar como feito: ' + URL_APP_,
    start: { date: it.vence }, end: { date: fim },
    transparency: 'transparent', status: 'confirmed',
    reminders: { useDefault: false, overrides: [] },
  };
  ev.extendedProperties = { private: { mp: hex_(JSON.stringify(ev)).slice(0, 16) } };
  return ev;
}

/** Deixa a agenda de uma pessoa igual à planilha (aba dela + Comum), mexendo só no que mudou. */
function sincronizarAgenda_(aba, hoje) {
  var id = propsScript_().getProperty(chaveAba_('AGENDA_', aba));
  var base = 'calendars/' + encodeURIComponent(id) + '/events', atuais = {}, pagina = '';
  do {
    var r = agendaApi_('get', base + '?maxResults=250&showDeleted=false' + (pagina ? '&pageToken=' + encodeURIComponent(pagina) : '')).corpo;
    (r.items || []).forEach(function (ev) {
      if (/^mp[0-9a-f]{30}$/.test(ev.id)) atuais[ev.id] = (ev.extendedProperties && ev.extendedProperties.private || {}).mp || '-';
    });
    pagina = r.nextPageToken || '';
  } while (pagina);
  lerAbaVenc_(aba).concat(lerAbaVenc_(ABA_COMUM)).forEach(function (it) {
    if (!it.ativo || !it.vence || situacao_(it, hoje).estado === 'feito') return;
    var ev = eventoDe_(it), tem = atuais[ev.id];
    delete atuais[ev.id];
    if (tem === ev.extendedProperties.private.mp) return;
    // 409: o ID já existiu e foi apagado; atualizar traz o evento de volta.
    if (tem || agendaApi_('post', base, ev, [409]).codigo === 409) agendaApi_('put', base + '/' + ev.id, ev);
  });
  Object.keys(atuais).forEach(function (velho) { agendaApi_('delete', base + '/' + velho, null, [404, 410]); });
}

/** Gatilho de hora em hora (Setup.gs): pega também o que foi mudado direto na planilha. */
function atualizarAgendas() {
  atualizarFipe_();
  return comAgenda_([ABA_COMUM]);
}

/**
 * Sincroniza as agendas que mostram estas abas (a Comum está em todas). Nunca derruba quem
 * chamou: gravar o vencimento vale mais que a agenda.
 */
function comAgenda_(abas) {
  var p = propsScript_();
  var todas = abas.indexOf(ABA_COMUM) >= 0;
  var ligadas = agendasDesejadas_().map(function (a) { return a.aba; })
    .filter(function (a) { return (todas || abas.indexOf(a) >= 0) && p.getProperty(chaveAba_('AGENDA_', a)); });
  if (!ligadas.length) return false;
  try {
    var hoje = hojeIso_();
    ligadas.forEach(function (a) { sincronizarAgenda_(a, hoje); });
    registrarRotina_('agenda', true, 'em dia');
    return true;
  } catch (e) {
    registrarRotina_('agenda', false, e.message);
    console.warn(e);
    return false;
  }
}

/** Para a tela Mais: situação e link da agenda da própria pessoa. O link só abre para quem tem acesso. */
function agendaDe_(aba) {
  var id = propsScript_().getProperty(chaveAba_('AGENDA_', aba)), r = lerRotina_('agenda');
  if (!id) return null;
  return { q: r ? r.q : '', ok: !!(r && r.ok), link: 'https://calendar.google.com/calendar/u/0?cid=' + Utilities.base64EncodeWebSafe(id).replace(/=+$/, '') };
}

/** Desfaz tudo: apaga as agendas criadas pelo painel (os vencimentos ficam na planilha). */
function desligarAgendas() {
  var p = propsScript_();
  agendasDesejadas_().forEach(function (a) {
    var chave = chaveAba_('AGENDA_', a.aba), id = p.getProperty(chave);
    if (id) agendaApi_('delete', 'calendars/' + encodeURIComponent(id), null, [403, 404, 410]);
    p.deleteProperty(chave);
    p.deleteProperty(chaveAba_('AGENDA_LEITORES_', a.aba));
  });
  p.deleteProperty('ROTINA_agenda');
}
