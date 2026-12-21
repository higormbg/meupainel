/**
 * Leitura (só leitura) dos outros apps, na conta do dono:
 *  - Minhas Despesas (DESPESAS_ID): abas Lembretes e "Faturas OF";
 *  - Meus Voos (VOOS_ID): aba Voos.
 * Sem o ID, a fonte fica desligada. Guardado 10 min no cache do servidor; falha numa fonte
 * não derruba o painel (fica marcada em fontes).
 */

var CACHE_FONTES_S = 600;

function comCache_(chave, fn) {
  var cache = CacheService.getScriptCache();
  var hit = cache.get(chave);
  if (hit) { try { return JSON.parse(hit); } catch (e) { /* refaz */ } }
  var v = fn();
  try { cache.put(chave, JSON.stringify(v), CACHE_FONTES_S); } catch (e) { /* grande demais: segue sem cache */ }
  return v;
}

function lerFonte_(fontes, nome, prop, fn) {
  var id = propOpcional_(prop);
  if (!id) { fontes[nome] = 'desligada'; return []; }
  try {
    var v = comCache_('fonte:' + nome, function () { return fn(SpreadsheetApp.openById(id)); });
    fontes[nome] = 'ok';
    return v;
  } catch (e) {
    console.warn('Fonte ' + nome + ': ' + e);
    fontes[nome] = 'erro';
    return [];
  }
}

function linhasDeAba_(ss, nome) {
  var sh = ss.getSheetByName(nome);
  return sh ? linhas_(sh) : [];
}

/** Número de célula (número ou texto "1.234,56"). */
function numero_(v) {
  if (typeof v === 'number') return v;
  var s = str_(v).replace(/[R$\s]/g, '');
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  var n = Number(s);
  return isFinite(n) ? n : 0;
}

function lerLembretesDespesas_(fontes) {
  return lerFonte_(fontes, 'despesas', 'DESPESAS_ID', function (ss) {
    return linhasDeAba_(ss, 'Lembretes').filter(function (r) { return str_(r['ID']) && str_(r['Lembrete']); })
      .map(function (r) { return itemDeLinha_(comDatas_(r), 'Minhas Despesas', 'despesas'); });
  });
}

function lerFaturas_(fontes) {
  return lerFonte_(fontes, 'faturas', 'DESPESAS_ID', function (ss) {
    return linhasDeAba_(ss, 'Faturas OF').map(function (r) {
      return { cartao: limpo_(r['Cartao'], 60), vence: dataCelula_(r['Vencimento']), total: numero_(r['Total']), pago: numero_(r['Pago']) };
    }).filter(function (f) { return f.cartao && f.vence; });
  });
}

/** Só os voos de ontem até daqui a 30 dias (o resto não interessa ao painel). */
function lerVoosExternos_(fontes) {
  var hoje = hojeIso_(), ini = somaDiasIso_(hoje, -1), fim = somaDiasIso_(hoje, 30);
  return lerFonte_(fontes, 'voos', 'VOOS_ID', function (ss) {
    return linhasDeAba_(ss, 'Voos').map(function (r) {
      var data = dataCelula_(r['data']);
      var partida = ehData_(r['partida']) ? Utilities.formatDate(r['partida'], TZ, 'HH:mm') : limpo_(r['partida'], 5);
      return { id: limpo_(r['id'], 40), data: data, voo: limpo_(r['voo'], 12), origem: limpo_(r['origem'], 4), destino: limpo_(r['destino'], 4),
        partida: partida, status: limpo_(r['status'], 20), quem: limpo_(r['quem'], 80) };
    }).filter(function (v) { return v.data && v.data >= ini && v.data <= fim; });
  });
}
