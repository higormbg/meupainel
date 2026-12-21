/**
 * Utilitários comuns: datas no fuso de Brasília, texto seguro para a planilha, abas e auditoria.
 * Planilha "Meu Painel": abas uma por pessoa e Comum (mesmas colunas) e Auditoria.
 */

var TZ = 'America/Sao_Paulo';
var ABA_COMUM = 'Comum';
var ABA_AUDITORIA = 'Auditoria';
var COLS_VENC = ['ID', 'Item', 'Tipo', 'Vence em', 'Repete (meses)', 'Avisar (dias antes)', 'Observação', 'Ativo',
  'Feito em', 'Feito por', 'Vencimento anterior'];
var COLS_AUDITORIA = ['Quando', 'E-mail', 'Ação', 'Detalhe'];

function str_(v) { return v === null || v === undefined ? '' : String(v); }
function iso_(d) { return Utilities.formatDate(d, TZ, 'yyyy-MM-dd'); }
function hojeIso_() { return iso_(new Date()); }
function agoraIso_() { return new Date().toISOString(); }
function limpo_(v, max) { return str_(v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max); }
/** Começando com = + - @ o Sheets trataria como fórmula: o apóstrofo guarda como texto. */
function seguro_(v) { var s = str_(v); return /^[=+\-@\t\r]/.test(s) ? "'" + s : s; }

/** Data de célula (Date, "dd/mm/aaaa" ou "aaaa-mm-dd") para AAAA-MM-DD; vazio se não for data. */
function ehData_(v) { return Object.prototype.toString.call(v) === '[object Date]'; }
function dataCelula_(v) {
  if (ehData_(v)) return isNaN(v.getTime()) ? '' : iso_(v);
  return isoDeTexto_(v);
}

/** Data ao meio-dia (evita virar o dia por fuso) para gravar na planilha. */
function dataParaCelula_(isoTxt) {
  var p = String(isoTxt).split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2], 12);
}

var PROPS_ = null;
function propsScript_() { return PropertiesService.getScriptProperties(); }
function prop_(key) {
  if (!PROPS_) PROPS_ = propsScript_().getProperties();
  var value = PROPS_[key] || PADROES_[key];
  if (!value) throw apiError_('MISCONFIGURED', 'Propriedade ausente: ' + key);
  return value;
}
function propOpcional_(key) {
  if (!PROPS_) PROPS_ = propsScript_().getProperties();
  return PROPS_[key] || '';
}

var PLANILHA_ = null;
function planilha_() {
  if (!PLANILHA_) PLANILHA_ = SpreadsheetApp.openById(prop_('SPREADSHEET_ID'));
  return PLANILHA_;
}

/** Aba com cabeçalho; cria se não existir. Colunas de data em dd/MM/aaaa. */
function aba_(nome, cols) {
  var ss = planilha_();
  var sh = ss.getSheetByName(nome);
  if (!sh) {
    sh = ss.insertSheet(nome);
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
    if (cols === COLS_VENC) {
      ['Vence em', 'Feito em', 'Vencimento anterior'].forEach(function (c) {
        sh.getRange(2, cols.indexOf(c) + 1, sh.getMaxRows() - 1, 1).setNumberFormat('dd/MM/yyyy');
      });
    }
  }
  return sh;
}

/** Lê uma aba como objetos (cabeçalho na linha 1). Cada objeto traz _linha. */
function linhas_(sh) {
  var n = sh.getLastRow();
  if (n < 2) return [];
  var valores = sh.getRange(1, 1, n, sh.getLastColumn()).getValues();
  var cab = valores.shift().map(str_);
  return valores.map(function (r, i) {
    var o = { _linha: i + 2 };
    cab.forEach(function (c, j) { if (c) o[c] = r[j]; });
    return o;
  });
}

function audit_(email, acao, detalhe) {
  try {
    aba_(ABA_AUDITORIA, COLS_AUDITORIA).appendRow([agoraIso_(), seguro_(email), seguro_(acao), seguro_(str_(detalhe).slice(0, 500))]);
  } catch (e) {
    console.warn('Auditoria falhou: ' + e);
  }
}

/** Registro curto da última execução de cada rotina (mostrado em Mais). */
function registrarRotina_(nome, ok, msg) {
  try {
    propsScript_().setProperty('ROTINA_' + nome, JSON.stringify({ q: agoraIso_(), ok: !!ok, m: str_(msg).slice(0, 160) }));
  } catch (e) { console.warn('Rotina: ' + e); }
}
function lerRotina_(nome) {
  try { return JSON.parse(propsScript_().getProperty('ROTINA_' + nome) || 'null'); } catch (e) { return null; }
}
