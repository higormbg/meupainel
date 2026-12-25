/**
 * Carro e moto pela Tabela FIPE (grátis, sem chave). A aba "Veículos" diz quais são; o script
 * preenche modelo, valor e histórico, e só consulta de novo quando sai a tabela do mês.
 * Fonte: fipe.parallelum.com.br; se falhar, brasilapi.com.br. Só o código FIPE e o ano saem daqui.
 */

var ABA_VEICULOS = 'Veículos';
var COLS_VEICULOS = ['Veículo', 'Tipo', 'Código FIPE', 'Ano', 'Combustível', 'Modelo FIPE', 'Valor', 'Histórico', 'Conferido em', 'Revisão (km)'];
var MESES_FIPE_ = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
var COMBUSTIVEIS_FIPE_ = { gasolina: 1, alcool: 2, etanol: 2, diesel: 3, eletrico: 4, flex: 5, hibrido: 6 };

/** "dezembro de 2026" → "2026-12"; vazio se não for mês. */
function mesFipe_(txt) {
  var m = /^([a-z]+)\s*(?:de|\/)\s*(\d{4})$/.exec(semAcento_(str_(txt).trim()));
  var i = m ? MESES_FIPE_.map(semAcento_).indexOf(m[1]) : -1;
  return i < 0 ? '' : m[2] + '-' + ('0' + (i + 1)).slice(-2);
}

/** Histórico guardado na célula: "2026-11=133862 2026-12=132346". */
function lerHistorico_(txt) {
  var out = {};
  str_(txt).split(/\s+/).forEach(function (p) {
    var m = /^(\d{4}-\d{2})=(\d+(?:\.\d+)?)$/.exec(p);
    if (m) out[m[1]] = Number(m[2]);
  });
  return out;
}
function textoHistorico_(h) { return Object.keys(h).sort().slice(-36).map(function (m) { return m + '=' + h[m]; }).join(' '); }

function veiculoDeLinha_(r) {
  return {
    linha: r._linha, nome: limpo_(r['Veículo'], 60), tipo: /moto/i.test(str_(r['Tipo'])) ? 'moto' : 'carro',
    codigo: limpo_(r['Código FIPE'], 10), ano: Number(r['Ano']) || 0, comb: COMBUSTIVEIS_FIPE_[semAcento_(limpo_(r['Combustível'], 20))] || 0,
    modelo: limpo_(r['Modelo FIPE'], 120), hist: lerHistorico_(r['Histórico']), conferido: dataCelula_(r['Conferido em']),
  };
}
function lerVeiculos_() {
  return linhasDeAba_(planilha_(), ABA_VEICULOS).map(veiculoDeLinha_)
    .filter(function (v) { return v.nome && /^\d{6}-\d$/.test(v.codigo) && v.ano && v.comb; });
}

/** Precisa consultar? Nunca consultou, ou já virou o mês e a última consulta tem 3 dias ou mais. */
function fipeVencida_(v, hoje) {
  var ultimo = Object.keys(v.hist).sort().pop();
  if (!ultimo || !v.conferido) return true;
  return ultimo < hoje.slice(0, 7) && v.conferido <= somaDiasIso_(hoje, -3);
}

function jsonDe_(url) {
  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: { Accept: 'application/json' } });
  if (res.getResponseCode() !== 200) throw new Error(url.split('/')[2] + ' ' + res.getResponseCode());
  return JSON.parse(res.getContentText());
}

/** { modelo, hist: { 'AAAA-MM': valor } } de um veículo. */
function consultarFipe_(v) {
  var out = { modelo: '', hist: {} };
  var por = function (mes, preco) { var m = mesFipe_(mes), n = numero_(preco); if (m && n > 0) out.hist[m] = n; };
  var erro;
  try {
    var a = jsonDe_('https://fipe.parallelum.com.br/api/v2/' + (v.tipo === 'moto' ? 'motorcycles' : 'cars') + '/' + v.codigo + '/years/' + v.ano + '-' + v.comb + '/history');
    out.modelo = limpo_(a.model, 120);
    (a.priceHistory || []).forEach(function (p) { por(p.month, p.price); });
    por(a.referenceMonth, a.price);
  } catch (e) { erro = e; }
  if (!Object.keys(out.hist).length) {
    try {
      var b = jsonDe_('https://brasilapi.com.br/api/fipe/preco/v1/' + v.codigo).filter(function (x) {
        return Number(x.anoModelo) === v.ano && COMBUSTIVEIS_FIPE_[semAcento_(limpo_(x.combustivel, 20))] === v.comb;
      })[0];
      if (b) { out.modelo = limpo_(b.modelo, 120); por(b.mesReferencia, b.valor); }
    } catch (e) { erro = new Error((erro ? erro.message + "; " : "") + e.message); }
  }
  if (!Object.keys(out.hist).length) throw erro || new Error('veículo não encontrado');
  return out;
}

/** Roda junto com a conferência de hora em hora; quase sempre não tem nada a fazer. Nunca derruba quem chamou. */
function atualizarFipe_() {
  try {
    var hoje = hojeIso_();
    var xs = lerVeiculos_().filter(function (v) { return fipeVencida_(v, hoje); });
    if (!xs.length) return;
    var antes = lerRotina_('fipe');
    if (antes && !antes.ok && Date.now() - Date.parse(antes.q) < 6 * 3600e3) return; // falhou há pouco: espera
    var falhas = [];
    xs.forEach(function (v) {
      try {
        var r = consultarFipe_(v);
        Object.keys(r.hist).forEach(function (m) { v.hist[m] = r.hist[m]; });
        var ultimo = Object.keys(v.hist).sort().pop();
        planilha_().getSheetByName(ABA_VEICULOS).getRange(v.linha, COLS_VEICULOS.indexOf('Modelo FIPE') + 1, 1, 4)
          .setValues([[seguro_(r.modelo || v.modelo), v.hist[ultimo], textoHistorico_(v.hist), new Date()]]);
      } catch (e) { falhas.push(v.nome + ' (' + e.message + ')'); }
    });
    CacheService.getScriptCache().remove('extras');
    registrarRotina_('fipe', !falhas.length, falhas.length ? 'não leu: ' + falhas.join('; ') : 'em dia');
  } catch (e) {
    registrarRotina_('fipe', false, e.message);
    console.warn(e);
  }
}

// ---------- Tempo ----------
// A aba "Tempo" guarda a cidade da previsão (primeira linha). Quem consulta a previsão é o aparelho.

var ABA_TEMPO = 'Tempo';
var COLS_TEMPO = ['Cidade', 'Latitude', 'Longitude'];

function lerCidade_() {
  var r = linhasDeAba_(planilha_(), ABA_TEMPO)[0];
  if (!r || !str_(r['Cidade']) || str_(r['Latitude']) === '' || str_(r['Longitude']) === '') return null;
  var lat = coordenada_(r['Latitude']), lon = coordenada_(r['Longitude']);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { cidade: limpo_(r['Cidade'], 60), lat: lat, lon: lon } : null;
}
function coordenada_(v) { var n = typeof v === 'number' ? v : Number(str_(v).replace(',', '.')); return Math.round(n * 100) / 100; }

/** Veículos e cidade para a tela. Os dois são do casal. Sem as abas, a tela fica como antes. */
function extras_() {
  try {
    return comCache_('extras', function () {
      return {
        veiculos: lerVeiculos_().map(function (v) {
          var meses = Object.keys(v.hist).sort().slice(-13);
          return { nome: v.nome, tipo: v.tipo, modelo: v.modelo, hist: meses.map(function (m) { return [m, v.hist[m]]; }) };
        }).filter(function (v) { return v.hist.length; }),
        tempo: lerCidade_(),
      };
    });
  } catch (e) {
    console.warn('Extras: ' + e);
    return { veiculos: [], tempo: null };
  }
}
