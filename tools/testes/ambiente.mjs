// Apps Script simulado para testar api/*.gs no Node, com planilhas em memória e dados fictícios.
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import cripto from 'node:crypto';

const TZ = 'America/Sao_Paulo';
const partes = (d) => Object.fromEntries(new Intl.DateTimeFormat('en-US', {
  timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
}).formatToParts(d).map((x) => [x.type, x.value]));

function formatDate(d, tz, f) {
  const p = partes(d);
  return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute);
}

/** Aba em memória: matriz de valores (linha 1 = cabeçalho). */
export function abaFake(valores = []) {
  const v = valores.map((l) => [...l]);
  let maxRows = 1000;
  const aba = {
    v,
    getLastRow: () => v.length,
    getLastColumn: () => (v[0] ? v[0].length : 0),
    getMaxRows: () => maxRows,
    getRange: (r, c, nr = 1, nc = 1) => ({
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (__, j) => (v[r - 1 + i] || [])[c - 1 + j] ?? '')),
      getValue: () => (v[r - 1] || [])[c - 1] ?? '',
      setValues: (vals) => { vals.forEach((l, i) => { v[r - 1 + i] = v[r - 1 + i] || []; l.forEach((x, j) => { v[r - 1 + i][c - 1 + j] = x; }); }); return { setFontWeight() {} }; },
      setValue: (x) => { v[r - 1] = v[r - 1] || []; v[r - 1][c - 1] = x; },
      setNumberFormat() { return this; }, setFontWeight() { return this; },
    }),
    appendRow: (l) => { v.push([...l]); },
    deleteRow: (n) => { v.splice(n - 1, 1); },
    setFrozenRows() {},
  };
  return aba;
}

export function planilhaFake(abas = {}) {
  return {
    abas,
    getSheetByName: (n) => abas[n] || null,
    insertSheet: (n) => { abas[n] = abaFake(); return abas[n]; },
  };
}

/**
 * Carrega api/*.gs num contexto. planilhas: { id: planilhaFake }. agora: Date fixa (relógio).
 * tokens: { idToken: info do tokeninfo }.
 */
export function carregar({ planilhas, props = {}, agora = new Date('2027-01-10T12:00:00Z'), tokens = {} }) {
  const cache = new Map();
  const enviados = [];
  const emails = [];
  const RealDate = Date;
  class FakeDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(agora.getTime()); }
    static now() { return agora.getTime(); }
  }
  const store = { ...props };
  const ctx = {
    console: { log() {}, warn() {}, error() {} }, JSON, Math, Date: FakeDate, Number, String, Array, Object, RegExp, BigInt, isNaN, isFinite,
    encodeURIComponent, Error,
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (k) => store[k] ?? null, setProperty: (k, val) => { store[k] = String(val); }, deleteProperty: (k) => { delete store[k]; },
      getProperties: () => ({ ...store }), setProperties: (o) => { Object.entries(o).forEach(([k, val]) => { store[k] = String(val); }); },
    }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, val) => { cache.set(k, String(val)); }, remove: (k) => cache.delete(k) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    SpreadsheetApp: { openById: (id) => { if (!planilhas[id]) throw new Error('sem acesso ' + id); return planilhas[id]; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ texto: t, setMimeType() { return this; } }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'dono@exemplo.com' }) },
    MailApp: { sendEmail: (m) => emails.push(m) },
    ScriptApp: { getProjectTriggers: () => [], deleteTrigger() {}, newTrigger: () => { const t = { timeBased: () => t, atHour: () => t, nearMinute: () => t, everyDays: () => t, inTimezone: () => t, create: () => t }; return t; } },
    Logger: { log() {} },
    Utilities: {
      formatDate,
      getUuid: () => cripto.randomUUID(),
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest: (alg, txt) => [...cripto.createHash('sha256').update(typeof txt === 'string' ? txt : Buffer.from(txt.map((x) => x & 255))).digest()].map((b) => (b > 127 ? b - 256 : b)),
      computeHmacSha256Signature: (dado, chave) => [...cripto.createHmac('sha256', typeof chave === 'string' ? chave : Buffer.from(chave.map((x) => x & 255)))
        .update(typeof dado === 'string' ? dado : Buffer.from(dado.map((x) => x & 255))).digest()].map((b) => (b > 127 ? b - 256 : b)),
      base64EncodeWebSafe: (b) => Buffer.from(typeof b === 'string' ? Buffer.from(b) : b.map((x) => x & 255)).toString('base64url') + '=',
      base64DecodeWebSafe: (s) => [...Buffer.from(s.replace(/=+$/, ''), 'base64url')].map((b) => (b > 127 ? b - 256 : b)),
      newBlob: (bytes) => ({ getDataAsString: () => Buffer.from(bytes.map((x) => x & 255)).toString('utf8') }),
    },
    UrlFetchApp: { fetch: (url) => {
      const u = String(url);
      if (u.startsWith('https://oauth2.googleapis.com/tokeninfo')) {
        const tok = decodeURIComponent(u.split('id_token=')[1]);
        const info = tokens[tok];
        return { getResponseCode: () => (info ? 200 : 400), getContentText: () => JSON.stringify(info || {}) };
      }
      enviados.push(u);
      return { getResponseCode: () => 201, getContentText: () => '' };
    } },
  };
  vm.createContext(ctx);
  const dir = new URL('../../api/', import.meta.url);
  readdirSync(dir).filter((f) => f.endsWith('.gs')).sort().forEach((f) => vm.runInContext(readFileSync(new URL(f, dir), 'utf8'), ctx, { filename: f }));
  const chamar = (action, params = {}, session = null) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action, params, session }) } }).texto);
  return { ctx, chamar, store, enviados, emails, cache };
}
