// محاكاة لخدمات Apps Script اللي سكريبت ESS بيستخدمها، عشان نختبره محليًا على ملف رئيسي وملف مشروع وهميين.
// عمود المعادلة (arr) زي ARRAYFORMULA في الشيت الحقيقي: المعادلة في الصف 8، والقيم محسوبة لكل الصفوف، والكتابة في أي صف منه بتكسرها.
const vm = require('vm');
const fs = require('fs');
const crypto = require('crypto');
const TZ = 'Africa/Cairo';

function tzParts(date, tz) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const o = {}; f.formatToParts(date).forEach(p => { o[p.type] = p.value; });
  return o;
}
function colNum(s) { let n = 0; for (const ch of s) n = n * 26 + (ch.charCodeAt(0) - 64); return n; }

class Range {
  constructor(sh, r, c, nr, nc) { this.sh = sh; this.r = r; this.c = c; this.nr = nr || 1; this.nc = nc || 1; }
  getValues() { const out = []; for (let i = 0; i < this.nr; i++) { const row = []; for (let j = 0; j < this.nc; j++) row.push(this.sh.get(this.r + i, this.c + j)); out.push(row); } return out; }
  getValue() { return this.sh.get(this.r, this.c); }
  getDisplayValue() { if (this.sh.broken) return '#REF!'; const v = this.sh.get(this.r, this.c); return v instanceof Date ? v.toISOString() : String(v); }
  getFormulas() { const out = []; for (let i = 0; i < this.nr; i++) { const row = []; for (let j = 0; j < this.nc; j++) row.push(this.r + i === 8 && this.sh.arr[this.c + j] ? '=ARRAYFORMULA(x)' : ''); out.push(row); } return out; }
  setValues(v) { v.forEach((row, i) => row.forEach((x, j) => this.sh.put(this.r + i, this.c + j, x))); return this; }
  setValue(x) { for (let i = 0; i < this.nr; i++) for (let j = 0; j < this.nc; j++) this.sh.put(this.r + i, this.c + j, x); return this; }
  setDataValidation(rule) { for (let j = 0; j < this.nc; j++) this.sh.validators[this.c + j] = rule.values; return this; }
}
['setFontWeight', 'setFontSize', 'setFontColor', 'setBackground', 'setHorizontalAlignment', 'setWrap', 'setNumberFormat'].forEach(m => { Range.prototype[m] = function () { return this; }; });

class Sheet {
  /* arr: { عمود: (r, sheet) => قيمة } — عمود معادلة صفيف من الصف 8 */
  constructor(name, rows, arr, first) { this.name = name; this.rows = rows || []; this.arr = arr || {}; this.first = first || 8; this.validators = {}; this.writes = []; this.broken = false; this.maxRows = 0; }
  raw(r, c) { const row = this.rows[r - 1]; const v = row ? row[c - 1] : undefined; return v === undefined || v === null ? '' : v; }
  get(r, c) { const f = this.arr[c]; if (f && r >= this.first) return f(r, this); return this.raw(r, c); }
  put(r, c, v) {
    if (this.arr[c] && r >= this.first) { this.broken = true; throw new Error('كتابة فوق عمود معادلة: ' + this.name + ' R' + r + 'C' + c); }
    const allowed = this.validators[c];
    if (allowed && r >= 4 && v !== '' && allowed.indexOf(v) < 0) throw new Error('validation: ' + v);
    while (this.rows.length < r) this.rows.push([]);
    this.rows[r - 1][c - 1] = v; this.writes.push([r, c, v]);
  }
  getLastRow() { for (let i = this.rows.length - 1; i >= 0; i--) if ((this.rows[i] || []).some(x => x !== '' && x !== undefined && x !== null)) return i + 1; return 0; }
  getLastColumn() { let m = 0; this.rows.forEach(r => { if (r && r.length > m) m = r.length; }); Object.keys(this.arr).forEach(c => { if (+c > m) m = +c; }); return m; }
  getRange(r, c, nr, nc) {
    if (typeof r === 'string') { const m = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(r); const c1 = colNum(m[1]), r1 = +m[2], c2 = colNum(m[3]), r2 = +m[4]; return new Range(this, r1, c1, r2 - r1 + 1, c2 - c1 + 1); }
    return new Range(this, r, c, nr, nc);
  }
  getName() { return this.name; }
  getParent() { return this.ss; }
  getMaxRows() { return this.maxRows || Math.max(60, this.rows.length + 20); }
  setRightToLeft() { return this; } setFrozenRows() { return this; } setColumnWidth() { return this; }
  protect() { const o = { setDescription() { return o; }, setWarningOnly() { return o; } }; return o; }
}
class Spreadsheet {
  constructor(id, sheets) { this.id = id; this.sheets = sheets; sheets.forEach(s => { s.ss = this; }); }
  getSheetByName(n) { return this.sheets.find(s => s.name === n) || null; }
  insertSheet(n) { const s = new Sheet(n, []); s.ss = this; this.sheets.push(s); return s; }
  getId() { return this.id; }
}

function makeEnv(files, opts) {
  opts = opts || {};
  const props = {}, cache = {}, drive = {}, made = [];
  let seq = 0;
  const fileApi = (id) => {
    const f = drive[id] || (files[id] ? { id, name: 'sheet', blob: { bytes: [], mime: 'application/vnd.google-apps.spreadsheet' } } : null);
    if (!f) throw new Error('No item with the given ID could be found');
    return { getId: () => id, getMimeType: () => f.blob.mime, getSize: () => f.blob.bytes.length, getBlob: () => ({ getBytes: () => f.blob.bytes }),
      getParents: () => { let done = false; return { hasNext: () => !done, next: () => { done = true; return folderApi('PARENT00000000000000000000'); } }; } };
  };
  const folderApi = (id) => ({ getId: () => id, moveTo: () => {}, createFile: (blob) => { const fid = 'IMG' + String(++seq).padStart(24, '0'); drive[fid] = { id: fid, name: blob.name, blob, folder: id }; return fileApi(fid); } });
  const tokens = opts.tokens || {};
  const ctx = {
    console,
    SpreadsheetApp: {
      openById: (id) => { if (!files[id]) throw new Error('Unexpected error while getting the method or property openById'); return files[id]; },
      flush: () => {},
      newDataValidation: () => { const b = { values: null, requireValueInList(v) { b.values = v; return b; }, setAllowInvalid() { return b; }, build() { return { values: b.values }; } }; return b; }
    },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    CacheService: { getScriptCache: () => ({ get: k => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = v; } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = v; } }) },
    UrlFetchApp: {
      fetch: (url) => {
        const m = /tokeninfo\?id_token=([^&]+)/.exec(url);
        if (m) { const t = tokens[decodeURIComponent(m[1])]; return { getResponseCode: () => (t ? 200 : 400), getContentText: () => JSON.stringify(t || {}) }; }
        return { getResponseCode: () => 404, getBlob: () => null };
      }
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest: (alg, s) => Array.from(crypto.createHash('sha256').update(String(s)).digest()),
      base64EncodeWebSafe: (b) => Buffer.from(b.map(x => (x + 256) % 256)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      base64Encode: (b) => Buffer.from(b).toString('base64'),
      base64Decode: (s) => Array.from(Buffer.from(s, 'base64')),
      newBlob: (bytes, mime, name) => ({ bytes, mime, name }),
      formatDate: (d, tz, fmt) => { const p = tzParts(d, tz || TZ); return fmt.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute); },
      parseDate: (s) => { const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/.exec(s); return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 2, +m[5])); }
    },
    DriveApp: { getFolderById: (id) => folderApi(id), getFileById: (id) => fileApi(id), createFolder: (n) => { made.push(n); return folderApi('FOLDER' + String(made.length).padStart(20, '0')); } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ setMimeType() { return this; }, getContent: () => s }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => opts.owner || 'kareem@test.dev' }) },
    ScriptApp: { getOAuthToken: () => 'oauth-test' }
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(opts.script, 'utf8'), ctx, { filename: 'ESS_API.gs' });
  /* كل طلب في تشغيل جديد للسكريبت: الذاكرة المؤقتة جوه الملف بتتمسح زي الحقيقة */
  const reset = () => vm.runInContext('ESS_MASTER = null; ESS_FILES = {}; ESS_HDR = {};', ctx);
  return { ctx, props, drive, made, call: (body) => { reset(); return JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).getContent()); } };
}

module.exports = { Sheet, Spreadsheet, makeEnv, TZ };
