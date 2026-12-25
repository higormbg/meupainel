/**
 * Ponto de entrada da API (Web App), no mesmo esquema do Minhas Despesas e do Meus Voos.
 * Implantação: executar como "Eu", acesso "Qualquer pessoa". A proteção não depende disso:
 * toda ação, exceto auth.login, exige sessão válida e e-mail em DONOS.
 * Não há GET: qualquer GET dá erro.
 */

var PUBLIC_ACTIONS = { 'auth.login': true };

function handlers_() {
  return {
    'auth.login': function (params) {
      var email;
      try {
        email = verifyGoogleIdToken_(params.idToken);
      } catch (e) {
        if (e && e.suspeita) suspeita_();
        if (e && e.code === 'FORBIDDEN') alertDeniedLogin_({ email: e.email, nome: e.nome, aparelho: params.aparelho });
        throw e;
      }
      var sessao = issueSession_(email); // antes da auditoria: só registra login que deu certo
      audit_(email, 'auth.login', 'Login');
      return { session: sessao, user: email };
    },
    'auth.logout': function (params, email) {
      audit_(email, 'auth.logout', 'Logout');
      return { ok: true };
    },
    'painel.dados': handleDados_,
    'venc.salvar': handleSalvar_,
    'venc.excluir': handleExcluir_,
    'venc.feito': handleFeito_,
    'garagem.salvar': handleServicoSalvar_,
    'garagem.excluir': handleServicoExcluir_,
    'push.chave': handlePushChave_,
    'push.assinar': handlePushAssinar_,
    'push.cancelar': handlePushCancelar_,
    'push.teste': handlePushTeste_,
    'avisos.ultimos': handleAvisosUltimos_,
  };
}

function doPost(e) {
  try {
    var bruto = (e && e.postData && e.postData.contents) || '{}';
    if (bruto.length > 32000) throw apiError_('BAD_REQUEST', 'Requisição grande demais.');
    var body = JSON.parse(bruto);
    if (!body || typeof body !== 'object') throw apiError_('BAD_REQUEST', 'Requisição inválida.');
    var action = String(body.action || '');
    var params = body.params && typeof body.params === 'object' ? body.params : {};
    // Só nomes da lista: "constructor" e outros herdados do objeto não contam como ação.
    var lista = handlers_();
    var handler = temChave_(lista, action) ? lista[action] : null;
    if (!handler) throw apiError_('NOT_FOUND', 'Ação desconhecida.');
    var email = null, session = null;
    if (temChave_(PUBLIC_ACTIONS, action)) {
      rateLimit_('anon', 30);
    } else {
      try {
        session = verifySession_(body.session);
      } catch (err) {
        if (err && err.suspeita) suspeita_();
        throw err;
      }
      email = session.email;
      rateLimit_(email, 60);
    }
    var out = { ok: true, result: handler(params, email) };
    var renovada = session && action !== 'auth.logout' ? renewedSession_(session) : null;
    if (renovada) out.session = renovada;
    return json_(out);
  } catch (err) {
    var code = err && err.code ? err.code : 'INTERNAL';
    var message = err && err.code ? err.message : 'Erro interno.';
    if (!err || !err.code) console.error(err);
    return json_({ ok: false, error: code, message: message });
  }
}

function doGet() {
  return json_({ ok: false, error: 'METHOD_NOT_ALLOWED', message: 'Use POST.' });
}

function temChave_(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function apiError_(code, message) {
  var err = new Error(message);
  err.code = code;
  return err;
}
