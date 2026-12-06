/**
 * تطبيق ESS — سكريبت الربط (ESS_API.gs)
 *
 * بيستقبل طلبات التطبيق، ويقرا من «ESS-ADM-001 — المنظومة الرئيسية v3» وملفات المشاريع، ويكتب فيهم.
 * كل طلب لازم يكون معاه رمز دخول جوجل صادر لمعرّف التطبيق، والإيميل لازم يكون في ورقة «70 مستخدمو التطبيق» ونشط.
 *
 * طريقة الشغل:
 *  - أي مستند من التطبيق (حصر، حصر باطن، طلب فحص، توريد، سند، تقرير يومي) بيتسجّل الأول في «72 سجل التطبيق» في الملف الرئيسي،
 *    بحالة «مسجَّل». ملفات المشاريع ما بتتلمسش لحد الاعتماد، فالتقارير والمستخلصات بتفضل على المعتمد بس.
 *  - لما المستند يتعتمد، السكريبت بيكتبه في ورقته في ملف المشروع (أول صف فاضي)، وبياخد رقمه من الشيت (QS-0039 مثلًا).
 *  - السكريبت عمره ما بيكتب في عمود فيه معادلة: العمود اللي أول صف بيانات فيه (الصف 8) معادلة بيتقري بس.
 *    ولو الكتابة كسرت معادلة (#REF!) بيمسح اللي كتبه ويرجّع خطأ.
 *
 * التركيب (مرة واحدة):
 *  1. script.google.com ← مشروع جديد ← اسمه «ESS App API» ← الصق الملف ده كله مكان Code.gs ← احفظ.
 *  2. اختار الدالة setupEssApp من فوق ← تشغيل ← وافق على الصلاحيات.
 *     بتعمل في الملف الرئيسي: 70 مستخدمو التطبيق، 71 إعدادات التطبيق، 72 سجل التطبيق، وفولدر لصور التطبيق، وبتضيفك مدير منظومة.
 *  3. املأ «70 مستخدمو التطبيق» بالفريق وأدوارهم ومشروعاتهم.
 *  4. نشر ← نشر جديد ← تطبيق ويب ← التنفيذ باسم: أنا ← مين يقدر يوصل: أي حد ← نشر ← انسخ الرابط وحطه في js/config.js.
 *     «أي حد» معناها إن الطلب يوصل للسكريبت؛ السكريبت نفسه بيرفض أي إيميل مش في «70 مستخدمو التطبيق».
 *
 * أي تعديل بعد كده: احفظ ← نشر ← إدارة عمليات النشر ← ✏️ ← الإصدار: إصدار جديد ← نشر. كده الرابط بيفضل هو هو.
 * كل دوال الملف بتبدأ بـ ess، فلو حطيته جنب سكريبتات تانية مش هيتعارض معاها.
 */

var ESS = {
  VERSION: '2026-12-06.1',
  CLIENT_ID: '1056725226044-sa1oso1svf0ro3vuamvr1mijg1sf00hm.apps.googleusercontent.com',
  MASTER_ID: '1b2xAjC7MnefS9X9kCdqQLWkFQoWLKhr1Dml72aOh2Yo',      // ESS-ADM-001 — المنظومة الرئيسية v3
  APP_URL: 'https://kareem20607-ess.github.io/ess-app/',
  M: { projects: '13 المشاريع', parties: '12 الأطراف', users: '70 مستخدمو التطبيق', settings: '71 إعدادات التطبيق', log: '72 سجل التطبيق' },
  P: {
    data: '10 بيانات المشروع', contracts: '11 العقود', boq: '12 المقايسة', subItems: '13 بنود الباطن', lists: '15 القوائم',
    qs: '20 حصر الأعمال', sq: '21 حصر الباطن', ir: '22 طلبات الفحص', cash: '24 دفتر النقدية', mt: '25 التوريدات', dr: '61 التقارير اليومية',
    treasury: '42 الخزنة والعهد'
  },
  HEAD: 7, FIRST: 8,                          // صف الرؤوس وأول صف بيانات في أوراق ملفات v3
  LOG_FIRST: 4,                               // أوراق التطبيق في الرئيسي: 1 عنوان، 2 شرح، 3 رؤوس
  /* القوائم في «15 القوائم» بنفس النطاقات اللي التحقق في الأوراق بيقرا منها */
  L: { accounts: 'AZ8:AZ60', cashTypes: 'H42:N61', materials: 'P8:P37', units: 'K8:K37', onAccount: 'Q8:Q37', irResults: 'N8:N37', parties: 'BD8:BD207', weather: null },
  TYPES: ['qs', 'sq', 'ir', 'mt', 'cash', 'dr'],
  TYPE_NAME: { qs: 'حصر أعمال', sq: 'حصر باطن', ir: 'طلب فحص', mt: 'توريد خامات', cash: 'سند نقدية', dr: 'تقرير يومي' },
  ROLE: { 'مهندس الموقع': 'site', 'مدير المشروع': 'pm', 'المحاسب': 'acc', 'المدير': 'owner', 'مدير المنظومة': 'admin' },
  ROLE_NAME: { site: 'مهندس الموقع', pm: 'مدير المشروع', acc: 'المحاسب', owner: 'المدير', admin: 'مدير المنظومة' },
  /* مين يسجّل إيه */
  CAN_SUBMIT: { site: ['qs', 'sq', 'ir', 'mt', 'dr', 'cash'], pm: ['qs', 'sq', 'ir', 'mt', 'dr', 'cash'], acc: ['cash', 'mt'], owner: ['cash'], admin: ['qs', 'sq', 'ir', 'mt', 'cash', 'dr'] },
  WEATHER: ['صافى', 'غائم', 'مغبر', 'حار', 'ممطر', 'رياح شديدة'],
  SET: { limit: 'حد اعتماد المحاسب للسندات', late: 'أيام تأخير الاعتماد', folder: 'فولدر صور التطبيق', appUrl: 'رابط التطبيق' },
  /* أعمدة «72 سجل التطبيق» */
  LC: { key: 1, no: 2, type: 3, project: 4, status: 5, date: 6, summary: 7, amount: 8, email: 9, name: 10, role: 11, at: 12, decidedBy: 13, decidedAt: 14,
    reason: 15, note: 16, sheetId: 17, sheetRow: 18, photo: 19, data: 20, events: 21, n: 21 },
  UC: { email: 1, name: 2, role: 3, projects: 4, active: 5, notes: 6, n: 6 }
};

/* ======================= الدخول للسكريبت ======================= */

function doPost(e) {
  var out;
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    out = essRoute_(body);
  } catch (err) {
    out = essFail_(err);
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'ess-api', version: ESS.VERSION }))
    .setMimeType(ContentService.MimeType.JSON);
}

function essRoute_(b) {
  var act = String(b.action || '');
  var me = essUser_(essVerify_(b.idToken));
  if (act === 'bootstrap') return essBootstrap_(me, String(b.project || ''));
  if (act === 'submit') return essSubmit_(me, b.op, false);
  if (act === 'resubmit') return essSubmit_(me, b.op, true);
  if (act === 'approve') return essDecide_(me, b, 'approve');
  if (act === 'reject') return essDecide_(me, b, 'reject');
  if (act === 'photo') return essPhoto_(me, String(b.id || ''));
  throw essErr_('invalid', 'طلب غير معروف.');
}

function essErr_(code, message) { return { ess: true, code: code, message: message || '' }; }
function essFail_(err) {
  if (err && err.ess) return { ok: false, error: err.code, message: err.message };
  console.error(err && err.stack ? err.stack : err);
  return { ok: false, error: 'server', message: 'حصلت مشكلة في السكريبت. جرّب تاني بعد دقيقة.' };
}

/* ======================= رمز الدخول والمستخدم ======================= */

/* رمز الدخول بيتراجع عند جوجل نفسها (توقيعه وصلاحيته)، وبعدين بنتأكد إنه صادر لتطبيقنا والإيميل متأكَّد */
function essVerify_(idToken) {
  if (!idToken) throw essErr_('no_token', 'ادخل الأول بحساب جوجل.');
  var cache = CacheService.getScriptCache();
  var ck = 'tok:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(idToken))).slice(0, 40);
  var info = null, hit = cache.get(ck);
  if (hit) info = JSON.parse(hit);
  if (!info) {
    var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken), { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw essErr_('bad_token', 'جلسة الدخول انتهت. ادخل تاني.');
    info = JSON.parse(r.getContentText());
    var ttl = Math.floor(Number(info.exp) - Date.now() / 1000);
    if (ttl > 30) cache.put(ck, JSON.stringify(info), Math.min(300, ttl));
  }
  var iss = String(info.iss || '');
  if (info.aud !== essClientId_() || (iss !== 'accounts.google.com' && iss !== 'https://accounts.google.com') ||
      String(info.email_verified) !== 'true' || Number(info.exp) * 1000 < Date.now() || !info.email) {
    throw essErr_('bad_token', 'جلسة الدخول انتهت. ادخل تاني.');
  }
  return { email: String(info.email).toLowerCase().trim(), name: String(info.name || info.given_name || '') };
}
function essClientId_() { return PropertiesService.getScriptProperties().getProperty('CLIENT_ID') || ESS.CLIENT_ID; }

function essUser_(tok) {
  var sh = essMasterSheet_(ESS.M.users), C = ESS.UC;
  var rows = essRows_(sh, ESS.LOG_FIRST, C.n);
  for (var i = 0; i < rows.length; i++) {
    var v = rows[i].v;
    if (String(v[C.email - 1]).toLowerCase().trim() !== tok.email) continue;
    if (/^لا/.test(String(v[C.active - 1]).trim())) break;
    var roleTxt = String(v[C.role - 1]).trim(), role = ESS.ROLE[roleTxt] || (ESS.ROLE_NAME[roleTxt] ? roleTxt : '');
    if (!role) break;
    var pr = String(v[C.projects - 1] || '').trim();
    return {
      email: tok.email, name: String(v[C.name - 1] || '').trim() || tok.name || tok.email.split('@')[0], role: role,
      all: !pr || pr === 'الكل', projects: pr.split(/[،,\s]+/).filter(String)
    };
  }
  throw essErr_('not_allowed', 'الإيميل ده مش في جدول المستخدمين. كلّم مدير المنظومة يضيفه.');
}
function essCanSee_(me, project) { return me.all || me.projects.indexOf(project) >= 0; }

/* ======================= أدوات الأوراق ======================= */

var ESS_MASTER = null, ESS_FILES = {}, ESS_HDR = {};
function essMaster_() {
  if (ESS_MASTER) return ESS_MASTER;
  var id = PropertiesService.getScriptProperties().getProperty('MASTER_ID') || ESS.MASTER_ID;
  return (ESS_MASTER = SpreadsheetApp.openById(id));
}
function essMasterSheet_(name) {
  var sh = essMaster_().getSheetByName(name);
  if (!sh) throw essErr_('server', 'ورقة «' + name + '» مش موجودة في الملف الرئيسي. شغّل setupEssApp.');
  return sh;
}
function essFile_(id) {
  if (ESS_FILES[id]) return ESS_FILES[id];
  try { return (ESS_FILES[id] = SpreadsheetApp.openById(id)); }
  catch (e) { throw essErr_('project_file', 'ملف المشروع مش متاح لحساب السكريبت. اتأكد إن الرابط في «13 المشاريع» صح وإن الملف مش في سلة المحذوفات.'); }
}
function essSheet_(ss, name) {
  var sh = ss.getSheetByName(name);
  if (!sh) throw essErr_('sheet_missing', 'ورقة «' + name + '» مش موجودة في ملف المشروع.');
  return sh;
}
/* صفوف ورقة من صف معيّن: [{row, v: [...]}] للصفوف اللي فيها أي قيمة */
function essRows_(sh, first, ncols) {
  var last = sh.getLastRow();
  if (last < first) return [];
  return sh.getRange(first, 1, last - first + 1, ncols).getValues().map(function (v, i) { return { row: first + i, v: v }; })
    .filter(function (r) { return r.v.some(function (x) { return x !== '' && x !== null; }); });
}
/* رؤوس ورقة v3 (الصف 7): الاسم ← رقم العمود، ومعاها الأعمدة اللي فيها معادلة في أول صف بيانات */
function essHeaders_(sh) {
  var k = sh.getParent ? sh.getParent().getId() + '|' + sh.getName() : sh.getName();
  if (ESS_HDR[k]) return ESS_HDR[k];
  var width = sh.getLastColumn ? Math.max(sh.getLastColumn(), 2) : 40;
  var names = sh.getRange(ESS.HEAD, 1, 1, width).getValues()[0];
  var fx = sh.getRange(ESS.FIRST, 1, 1, width).getFormulas()[0];
  var col = {}, formula = {}, first = 0;
  names.forEach(function (n, i) {
    n = String(n || '').trim(); if (!n) return;
    if (!first) first = i + 1;
    if (!col[n]) col[n] = i + 1;
    if (fx[i]) formula[n] = true;
  });
  return (ESS_HDR[k] = { col: col, formula: formula, first: first, width: width, keyCol: first });
}
/* قيم ورقة v3 كجدول بأسماء الأعمدة (للقراءة بس) */
function essTable_(sh) {
  var h = essHeaders_(sh), last = sh.getLastRow();
  if (last < ESS.FIRST) return [];
  var vals = sh.getRange(ESS.FIRST, 1, last - ESS.FIRST + 1, h.width).getValues();
  return vals.map(function (v, i) {
    var o = { _row: ESS.FIRST + i };
    Object.keys(h.col).forEach(function (n) { o[n] = v[h.col[n] - 1]; });
    return o;
  });
}
function essCell_(v) { return v === null || v === undefined ? '' : v; }
function essNum_(v) {
  if (typeof v === 'number') return v;
  var s = String(v == null ? '' : v).replace(/[,\s]/g, '').replace('–', '').replace('%', '');
  if (s === '' || s === '-') return 0;
  var n = Number(s); return isNaN(n) ? 0 : n;
}
function essTz_() { return 'Africa/Cairo'; }
function essIso_(d) {
  if (!d) return '';
  if (Object.prototype.toString.call(d) === '[object Date]') return isNaN(d.getTime()) ? '' : Utilities.formatDate(d, essTz_(), 'yyyy-MM-dd');
  var m = /^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/.exec(String(d));
  return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : '';
}
function essToDate_(iso) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return null;
  return Utilities.parseDate(iso + ' 12:00', essTz_(), 'yyyy-MM-dd HH:mm');
}
function essToday_() { return Utilities.formatDate(new Date(), essTz_(), 'yyyy-MM-dd'); }
function essList_(sh, a1) {
  return sh.getRange(a1).getValues().map(function (r) { return String(r[0] || '').trim(); }).filter(String);
}
/* «PTY-003 │ إسلام الكيال» ← PTY-003 */
function essPtyCode_(label) { var m = /^(PTY-\d+)/.exec(String(label || '').trim()); return m ? m[1] : ''; }

/* ======================= الإعدادات ======================= */

function essSettings_() {
  var sh = essMasterSheet_(ESS.M.settings), o = {};
  essRows_(sh, ESS.LOG_FIRST, 2).forEach(function (r) { o[String(r.v[0]).trim()] = r.v[1]; });
  var pct = function (v, d) { var n = essNum_(v); return n ? n : d; };
  return {
    voucherLimit: pct(o[ESS.SET.limit], 50000),
    lateDays: pct(o[ESS.SET.late], 3),
    folder: String(o[ESS.SET.folder] || '').replace(/^.*folders\//, '').replace(/[?#].*$/, '').trim(),
    appUrl: String(o[ESS.SET.appUrl] || ESS.APP_URL)
  };
}

/* ======================= المشاريع والأطراف (من الرئيسي) ======================= */

function essProjects_() {
  var t = essTable_(essMasterSheet_(ESS.M.projects));
  return t.map(function (r) {
    var code = String(r['الكود'] || '').trim(), link = String(r['رابط ملف المشروع'] || ''), id = String(r['ID'] || '').trim();
    if (!id) { var m = /\/d\/([\w-]{20,})/.exec(link); id = m ? m[1] : ''; }
    if (!/^PRJ-/.test(code) || !id) return null;
    return {
      code: code, id: id, name: String(r['اسم المشروع'] || ''), client: String(r['العميل'] || ''), kind: String(r['النوع'] || ''),
      city: String(r['المدينة'] || ''), status: String(r['الحالة'] || ''), start: essIso_(r['البدء']), finish: essIso_(r['التسليم المخطط']),
      contract: essNum_(r['قيمة العقود']), executed: essNum_(r['المنفذ']), progress: essNum_(r['نسبة الإنجاز']), approved: essNum_(r['المعتمد (مستخلصات)']),
      collected: essNum_(r['المحصّل']), dueClient: essNum_(r['المستحق على العميل']), dueSubs: essNum_(r['مستحقات الباطن']), cash: essNum_(r['النقدية']),
      profit: essNum_(r['صافى الربح']), margin: essNum_(r['الهامش']), alerts: essNum_(r['التنبيهات']), health: String(r['الصحة'] || '')
    };
  }).filter(Boolean);
}
function essParties_() {
  return essTable_(essMasterSheet_(ESS.M.parties)).map(function (r) {
    var code = String(r['الكود'] || '').trim(); if (!/^PTY-/.test(code)) return null;
    return [code, String(r['الاسم (الشهرة)'] || ''), String(r['النوع'] || ''), String(r['التخصص / النشاط'] || ''), String(r['التليفون'] || ''), String(r['الحالة'] || '')];
  }).filter(Boolean);
}
function essProjectById_(me, code) {
  var p = essProjects_().filter(function (x) { return x.code === code; })[0];
  if (!p) throw essErr_('invalid', 'المشروع ' + code + ' مش موجود في «13 المشاريع».');
  if (!essCanSee_(me, code)) throw essErr_('forbidden', 'المشروع ده مش من مشروعاتك.');
  return p;
}

/* ======================= بيانات ملف المشروع ======================= */

function essProjectData_(p) {
  var ss = essFile_(p.id), out = {};
  var kv = {};
  try {
    var d = ss.getSheetByName(ESS.P.data);
    if (d) d.getRange(1, 1, Math.min(d.getLastRow(), 120), 8).getValues().forEach(function (r) {
      for (var j = 0; j < r.length; j++) if (/^P_[A-Z_]+$/.test(String(r[j]))) { kv[String(r[j])] = r[3]; break; }
    });
  } catch (e) { }
  out.short = String(kv.P_SHORT || '') || p.name;
  out.location = String(kv.P_LOCATION || '');
  out.contracts = essTable_(essSheet_(ss, ESS.P.contracts)).filter(function (r) { return String(r['كود العقد'] || '').trim(); }).map(function (r) {
    return [String(r['كود العقد']).trim(), String(r['النوع'] || ''), String(r['الطرف'] || ''), String(r['الوصف / نطاق الأعمال'] || ''), String(r['الحالة'] || '')];
  });
  out.boq = essTable_(essSheet_(ss, ESS.P.boq)).filter(function (r) { return /^C\d+-/.test(String(r['كود البند'] || '')); }).map(function (r) {
    return [String(r['كود البند']).trim(), String(r['البيان'] || ''), String(r['الوحدة'] || ''), essNum_(r['الكمية المعدّلة'] || r['الكمية التعاقدية']), essNum_(r['الفئة']),
      essNum_(r['المنفذ']), String(r['العقد'] || ''), String(r['القسم'] || '')];
  });
  out.subItems = essTable_(essSheet_(ss, ESS.P.subItems)).filter(function (r) { return /^[SP]\d+-/.test(String(r['كود البند'] || '')); }).map(function (r) {
    return [String(r['كود البند']).trim(), String(r['البيان'] || ''), String(r['الوحدة'] || ''), essNum_(r['الكمية']), essNum_(r['الفئة']),
      essNum_(r['المنفذ المعتمد']), String(r['العقد'] || ''), String(r['المقاول / المورد'] || ''), String(r['بند العميل المرتبط'] || '')];
  });
  var L = essSheet_(ss, ESS.P.lists);
  out.lists = {
    accounts: essList_(L, ESS.L.accounts), materials: essList_(L, ESS.L.materials), units: essList_(L, ESS.L.units),
    onAccount: essList_(L, ESS.L.onAccount), irResults: essList_(L, ESS.L.irResults), parties: essList_(L, ESS.L.parties), weather: ESS.WEATHER
  };
  out.cashTypes = L.getRange(ESS.L.cashTypes).getValues().filter(function (r) { return String(r[0] || '').trim(); }).map(function (r) {
    return [String(r[0]).trim(), String(r[1] || ''), String(r[2] || ''), String(r[3]) === 'نعم', String(r[4]) === 'نعم'];
  });
  out.balances = essTreasury_(ss);
  return out;
}
/* رصيد كل حساب أو عهدة من «42 الخزنة والعهد» */
function essTreasury_(ss) {
  var sh = ss.getSheetByName(ESS.P.treasury); if (!sh) return [];
  var v = sh.getRange(1, 1, Math.min(sh.getLastRow(), 60), 12).getValues(), hr = -1, cName = -1, cBal = -1;
  for (var i = 0; i < v.length && hr < 0; i++) {
    var a = v[i].map(function (x) { return String(x).trim(); });
    if (a.indexOf('الحساب / العهدة') >= 0 && a.indexOf('الرصيد') >= 0) { hr = i; cName = a.indexOf('الحساب / العهدة'); cBal = a.indexOf('الرصيد'); }
  }
  if (hr < 0) return [];
  var out = [];
  for (var j = hr + 1; j < v.length; j++) {
    var n = String(v[j][cName] || '').trim();
    if (!n || n === 'الإجمالى' || n === 'الإجمالي') break;
    out.push([n, essNum_(v[j][cBal])]);
  }
  return out;
}

/* ======================= سجل التطبيق ======================= */

function essLogSheet_() { return essMasterSheet_(ESS.M.log); }
function essLogRows_() {
  return essRows_(essLogSheet_(), ESS.LOG_FIRST, ESS.LC.n).filter(function (r) { return String(r.v[0]).trim(); });
}
function essDocFrom_(r, meEmail) {
  var v = r.v, C = ESS.LC, d = {};
  try { d = JSON.parse(String(v[C.data - 1] || '{}')); } catch (e) { d = {}; }
  var ev = []; try { ev = JSON.parse(String(v[C.events - 1] || '[]')); } catch (e) { ev = []; }
  d.key = String(v[C.key - 1]); d.no = String(v[C.no - 1]); d.type = String(v[C.type - 1]); d.project = String(v[C.project - 1]);
  d.status = String(v[C.status - 1]); d.date = essIso_(v[C.date - 1]) || d.date || '';
  d.by = String(v[C.email - 1]); d.byName = String(v[C.name - 1]); d.byRole = String(v[C.role - 1]);
  d.at = v[C.at - 1] ? new Date(v[C.at - 1]).getTime() : 0;
  d.decidedBy = String(v[C.decidedBy - 1] || ''); d.decidedAt = v[C.decidedAt - 1] ? new Date(v[C.decidedAt - 1]).getTime() : null;
  d.reason = String(v[C.reason - 1] || ''); d.note = String(v[C.note - 1] || '');
  d.id = String(v[C.sheetId - 1] || ''); d.photo = String(v[C.photo - 1] || '') ? 'drive:' + String(v[C.photo - 1]) : (d.photo && /^drive:/.test(d.photo) ? d.photo : '');
  d.log = ev; d.mine = !!meEmail && d.by === meEmail; d._row = r.row;
  delete d.photoData;
  return d;
}
function essFindLog_(key) {
  var rows = essLogRows_();
  for (var i = 0; i < rows.length; i++) if (String(rows[i].v[0]) === String(key)) return rows[i];
  return null;
}
function essNextNo_() {
  var max = 0;
  essLogRows_().forEach(function (r) { var m = /^A-(\d+)$/.exec(String(r.v[ESS.LC.no - 1])); if (m && Number(m[1]) > max) max = Number(m[1]); });
  return 'A-' + ('0000' + (max + 1)).slice(-4);
}
function essWriteLog_(row, d, patch) {
  var sh = essLogSheet_(), C = ESS.LC;
  Object.keys(patch).forEach(function (k) { sh.getRange(row, C[k]).setValue(patch[k]); });
}
function essEvent_(row, text, who) {
  var sh = essLogSheet_(), cell = sh.getRange(row, ESS.LC.events), ev = [];
  try { ev = JSON.parse(String(cell.getValue() || '[]')); } catch (e) { ev = []; }
  ev.push([Date.now(), text, who || '']);
  cell.setValue(JSON.stringify(ev));
}

/* ======================= التحميل ======================= */

function essBootstrap_(me, wanted) {
  var all = essProjects_().filter(function (p) { return essCanSee_(me, p.code); });
  if (!all.length) throw essErr_('no_project', me.all ? 'لسه مفيش مشروع متربط في «13 المشاريع» بالملف الرئيسي.' : 'الحساب ده لسه مش مربوط بمشروع في «70 مستخدمو التطبيق».');
  var cur = all.filter(function (p) { return p.code === wanted; })[0] || all.filter(function (p) { return p.status === 'جارى'; })[0] || all[0];
  var pd = essProjectData_(cur);
  cur.short = pd.short; cur.location = pd.location;
  var since = Date.now() - 120 * 864e5;
  var docs = essLogRows_().map(function (r) { return essDocFrom_(r, me.email); })
    .filter(function (d) { return d.project === cur.code && (d.status === 'مسجَّل' || d.at >= since); });
  return {
    ok: true, version: ESS.VERSION,
    user: { email: me.email, name: me.name, role: me.role },
    settings: essSettings_(),
    projects: all.map(function (p) { return p.code === cur.code ? cur : p; }),
    project: cur.code,
    parties: essParties_(),
    contracts: pd.contracts, boq: pd.boq, subItems: pd.subItems, lists: pd.lists, cashTypes: pd.cashTypes, balances: pd.balances,
    docs: docs
  };
}

/* ======================= التسجيل ======================= */

var ESS_FIELDS = {
  qs: ['date', 'boq', 'loc', 'qty', 'ir', 'ref', 'notes', 'photo'],
  sq: ['date', 'item', 'qty', 'ir', 'ref', 'notes', 'photo'],
  ir: ['date', 'boq', 'loc', 'qty', 'exec', 'inspector', 'result', 'replyDate', 'notes', 'photo'],
  mt: ['date', 'ticket', 'material', 'desc', 'unit', 'qtyTicket', 'qtyScale', 'onAccount', 'party', 'boq', 'notes', 'photo'],
  cash: ['date', 'account', 'kind', 'party', 'contract', 'ipc', 'desc', 'amount', 'toAccount', 'ref', 'notes', 'photo'],
  dr: ['date', 'weather', 'labor', 'equipment', 'works', 'materials', 'plan', 'issues', 'safety', 'engineer', 'photo']
};
function essSubmit_(me, op, isResub) {
  if (!op || !op.key || !op.doc) throw essErr_('invalid', 'المستند ناقص.');
  var key = String(op.key), raw = op.doc, type = String(raw.type || '');
  if (ESS.TYPES.indexOf(type) < 0) throw essErr_('invalid', 'نوع المستند غير معروف.');
  if ((ESS.CAN_SUBMIT[me.role] || []).indexOf(type) < 0) throw essErr_('forbidden', 'دورك ما بيسجّلش ' + ESS.TYPE_NAME[type] + '.');
  var p = essProjectById_(me, String(raw.project || ''));
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var target = null;
    if (isResub) {
      target = essFindLog_(String(op.target || ''));
      if (!target) throw essErr_('not_found', 'المستند الأصلي مش موجود.');
      var t = essDocFrom_(target, me.email);
      if (t.by !== me.email) throw essErr_('forbidden', 'المستند ده مش بتاعك.');
      var seen = (t.log || []).some(function (e) { return e[3] === key; });
      if (seen) return { ok: true, duplicate: true, no: t.no, status: t.status };          /* نفس التعديل وصل قبل كده */
      if (t.status !== 'مرفوض') throw essErr_('invalid', 'المستند ده مش مرفوض، فمفيش تعديل عليه.');
      if (t.type !== type) throw essErr_('invalid', 'نوع المستند اتغيّر.');
    } else {
      var dup = essFindLog_(key);
      if (dup) { var dd = essDocFrom_(dup, me.email); return { ok: true, duplicate: true, no: dd.no, status: dd.status, id: dd.id }; }
    }
    var pd = essProjectData_(p);
    var d = essValidate_(me, type, raw, pd);
    d.project = p.code;
    var photoId = '';
    if (raw.photoData) photoId = essSaveImage_(raw.photoData, p.code + ' ' + ESS.TYPE_NAME[type] + ' ' + d.date);
    else if (isResub && /^drive:/.test(String(raw.photo || ''))) photoId = String(raw.photo).replace(/^drive:/, '');
    var summary = essSummary_(type, d, pd), amount = essAmount_(type, d, pd), C = ESS.LC, sh = essLogSheet_(), now = new Date();
    var st = essSettings_();
    /* السند اللي المحاسب أو المدير سجّله لحد حد المحاسب بيتعتمد مع التسجيل، زي ما بيتكتب في الدفتر */
    var auto = type === 'cash' && (me.role === 'acc' || me.role === 'admin' || me.role === 'owner') && (me.role !== 'acc' || amount <= st.voucherLimit);
    var row;
    if (isResub) {
      row = target.row;
      essWriteLog_(row, d, { status: 'مسجَّل', date: essToDate_(d.date), summary: summary, amount: amount, decidedBy: '', decidedAt: '', reason: '', note: '', photo: photoId, data: JSON.stringify(d) });
      essEventKey_(row, 'عُدّل وأُعيد إرساله', me.name, key);
    } else {
      row = Math.max(sh.getLastRow() + 1, ESS.LOG_FIRST);
      var no = essNextNo_(), v = [];
      for (var i = 0; i < C.n; i++) v.push('');
      v[C.key - 1] = key; v[C.no - 1] = no; v[C.type - 1] = type; v[C.project - 1] = p.code; v[C.status - 1] = 'مسجَّل'; v[C.date - 1] = essToDate_(d.date);
      v[C.summary - 1] = summary; v[C.amount - 1] = amount; v[C.email - 1] = me.email; v[C.name - 1] = me.name; v[C.role - 1] = me.role; v[C.at - 1] = now;
      v[C.photo - 1] = photoId; v[C.data - 1] = JSON.stringify(d); v[C.events - 1] = JSON.stringify([[now.getTime(), 'سُجّل', me.name, key]]);
      sh.getRange(row, 1, 1, C.n).setValues([v]);
    }
    var res = { ok: true, no: String(sh.getRange(row, C.no).getValue()), status: 'مسجَّل' };
    if (auto) {
      var posted = essPost_(p, type, d, photoId, me, me);
      essWriteLog_(row, d, { status: 'معتمد', decidedBy: me.name, decidedAt: new Date(), sheetId: posted.id, sheetRow: posted.row });
      essEvent_(row, 'اعتُمد ضمن حد اعتماده ورُحِّل للشيت برقم ' + posted.id, me.name);
      res.status = 'معتمد'; res.id = posted.id;
    }
    return res;
  } finally {
    lock.releaseLock();
  }
}
function essEventKey_(row, text, who, key) {
  var sh = essLogSheet_(), cell = sh.getRange(row, ESS.LC.events), ev = [];
  try { ev = JSON.parse(String(cell.getValue() || '[]')); } catch (e) { ev = []; }
  ev.push([Date.now(), text, who || '', key]);
  cell.setValue(JSON.stringify(ev));
}

/* التحقق من المستند على قوائم ملف المشروع نفسه، بنفس قواعد التحقق في الأوراق */
function essValidate_(me, type, raw, pd) {
  var d = { type: type }, f = ESS_FIELDS[type];
  f.forEach(function (k) { if (raw[k] !== undefined && raw[k] !== null && k !== 'photo') d[k] = typeof raw[k] === 'string' ? raw[k].trim() : raw[k]; });
  var bad = function (m) { throw essErr_('invalid', m); };
  var pos = function (k, label, req) {
    if (d[k] === '' || d[k] === undefined) { if (req) bad('اكتب ' + label + '.'); delete d[k]; return; }
    var n = Number(d[k]); if (!(n >= 0) || (req && !(n > 0))) bad(label + ' لازم رقم أكبر من صفر.'); d[k] = n;
  };
  var inList = function (k, list, label, req) {
    if (!d[k]) { if (req) bad('اختار ' + label + '.'); return; }
    if (list.indexOf(d[k]) < 0) bad(label + ' «' + d[k] + '» مش في قوائم المشروع.');
  };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d.date || ''))) bad('التاريخ غلط.');
  if (d.date > essToday_()) bad('التاريخ ما ينفعش يكون بعد النهارده.');
  var boqCodes = pd.boq.map(function (b) { return b[0]; }), subCodes = pd.subItems.map(function (b) { return b[0]; });
  var parties = pd.lists.parties;
  if (type === 'qs') {
    inList('boq', boqCodes, 'بند المقايسة', true); pos('qty', 'الكمية', true);
    if (d.ir && !/^IR-\d+$/.test(d.ir)) bad('رقم طلب الفحص بيبدأ بـ IR-.');
  }
  if (type === 'sq') {
    inList('item', subCodes, 'بند الباطن', true); pos('qty', 'الكمية', true);
    if (d.ir && !/^IR-\d+$/.test(d.ir)) bad('رقم طلب الفحص بيبدأ بـ IR-.');
  }
  if (type === 'ir') {
    inList('boq', boqCodes.concat(subCodes), 'البند', true); pos('qty', 'الكمية', true);
    if (d.exec && d.exec !== 'ESS') inList('exec', parties, 'المقاول المنفذ');
    if (d.result) inList('result', pd.lists.irResults, 'نتيجة الفحص');
    if (d.replyDate && !/^\d{4}-\d{2}-\d{2}$/.test(d.replyDate)) bad('تاريخ الرد غلط.');
  }
  if (type === 'mt') {
    inList('material', pd.lists.materials, 'نوع الخامة', true); inList('unit', pd.lists.units, 'الوحدة', true);
    pos('qtyTicket', 'كمية البونة', true); pos('qtyScale', 'كمية الميزان', false);
    inList('onAccount', pd.lists.onAccount, 'على حساب مين', true);
    if (d.party) inList('party', parties, 'المورد');
    if (d.boq) inList('boq', boqCodes, 'البند المرتبط');
  }
  if (type === 'cash') {
    var types = pd.cashTypes.map(function (t) { return t[0]; });
    inList('account', pd.lists.accounts, 'الحساب', true); inList('kind', types, 'نوع الحركة', true); pos('amount', 'المبلغ', true);
    var ct = pd.cashTypes.filter(function (t) { return t[0] === d.kind; })[0];
    if (ct[3] && !d.party) bad('النوع «' + d.kind + '» محتاج الطرف.');
    if (d.party) inList('party', parties, 'الطرف');
    var cc = pd.contracts.map(function (c) { return c[0]; });
    if (ct[4] && !d.contract) bad('النوع «' + d.kind + '» محتاج العقد.');
    if (d.contract) inList('contract', cc, 'العقد');
    if (d.ipc && !/^[CSP]\d{1,2}-\d{2}$/.test(d.ipc)) bad('كود المستخلص زي C1-07.');
    if (ct[1] === 'داخلى') { inList('toAccount', pd.lists.accounts, 'إلى حساب', true); if (d.toAccount === d.account) bad('اختار حساب تاني للتحويل.'); }
    else delete d.toAccount;
    /* الاتجاه من نوع الحركة؛ «التسوية» بس بتختار، والتحويل الداخلي بيتكتب في المنصرف من «الحساب» لـ«إلى حساب» */
    d.dir = ct[1] === 'وارد' ? 'in' : ct[1] === 'وارد/منصرف' ? (raw.dir === 'in' ? 'in' : 'out') : 'out';
    if (!d.desc) bad('اكتب البيان.');
  }
  if (type === 'dr') {
    if (d.weather && ESS.WEATHER.indexOf(d.weather) < 0) bad('الطقس من القائمة.');
    pos('labor', 'عدد العمالة', false); pos('equipment', 'عدد المعدات', false);
    if (!d.works) bad('اكتب الأعمال المنفذة اليوم.');
  }
  var g = raw.gps;
  if (g && typeof g === 'object' && g.lat != null) d.gps = { lat: Number(g.lat), lng: Number(g.lng), acc: Math.round(Number(g.acc) || 0) };
  if (typeof d.loc !== 'string') delete d.loc;                 /* «loc» هو المنطقة المكتوبة بس */
  return d;
}
function essItemName_(list, code) { var x = list.filter(function (b) { return b[0] === code; })[0]; return x ? x[1] : code; }
function essSummary_(type, d, pd) {
  if (type === 'qs') return d.boq + ' — ' + essItemName_(pd.boq, d.boq) + ' — ' + d.qty;
  if (type === 'sq') return d.item + ' — ' + essItemName_(pd.subItems, d.item) + ' — ' + d.qty;
  if (type === 'ir') return d.boq + ' — ' + d.qty;
  if (type === 'mt') return d.material + ' — ' + d.qtyTicket + ' ' + d.unit;
  if (type === 'cash') return d.kind + (d.party ? ' — ' + d.party : '') + ' — ' + d.desc;
  if (type === 'dr') return 'تقرير ' + d.date;
  return '';
}
function essAmount_(type, d, pd) {
  if (type === 'cash') return d.amount;
  if (type === 'qs') { var b = pd.boq.filter(function (x) { return x[0] === d.boq; })[0]; return b ? b[4] * d.qty : ''; }
  if (type === 'sq') { var s = pd.subItems.filter(function (x) { return x[0] === d.item; })[0]; return s ? s[4] * d.qty : ''; }
  return '';
}

/* ======================= الكتابة في ملف المشروع ======================= */

/* القيم بأسماء رؤوس الأعمدة في ورقة v3 */
function essSheetValues_(type, d, photoUrl, approver, by) {
  var dt = essToDate_(d.date), now = new Date(), who = by.name;
  if (type === 'qs') return { sheet: ESS.P.qs, v: { 'التاريخ': dt, 'كود البند': d.boq, 'الموقع / المنطقة': d.loc || '', 'الكمية المقدمة': d.qty,
    'الكمية المعتمدة': d.approvedQty != null ? d.approvedQty : d.qty, 'طلب الفحص': d.ir || '', 'الحالة': 'معتمد', 'مرجع / مرفق': d.ref || photoUrl || '',
    'ملاحظات': d.notes || '', 'المُدخِل': who, 'وقت الإدخال': now } };
  if (type === 'sq') return { sheet: ESS.P.sq, v: { 'التاريخ': dt, 'كود بند الباطن': d.item, 'الكمية': d.approvedQty != null ? d.approvedQty : d.qty, 'الحالة': 'معتمد',
    'طلب الفحص': d.ir || '', 'مرجع / مرفق': d.ref || photoUrl || '', 'ملاحظات': d.notes || '', 'المُدخِل': who, 'وقت الإدخال': now } };
  if (type === 'ir') return { sheet: ESS.P.ir, v: { 'التاريخ': dt, 'كود البند': d.boq, 'الموقع / المنطقة': d.loc || '', 'الكمية': d.qty, 'المقاول المنفذ': d.exec || 'ESS',
    'المهندس الفاحص': d.inspector || '', 'النتيجة': d.result || '', 'تاريخ الرد': d.replyDate ? essToDate_(d.replyDate) : '', 'ملاحظات الفحص': [d.notes, photoUrl].filter(String).join(' — ') } };
  if (type === 'mt') return { sheet: ESS.P.mt, v: { 'التاريخ': dt, 'رقم الإذن / البونة': d.ticket || '', 'نوع الخامة': d.material, 'الوصف': d.desc || '', 'الوحدة': d.unit,
    'كمية البونة': d.qtyTicket, 'كمية الميزان': d.qtyScale != null ? d.qtyScale : '', 'على حساب': d.onAccount, 'المورد': d.party || '', 'البند المرتبط': d.boq || '',
    'ملاحظات': [d.notes, photoUrl].filter(String).join(' — ') } };
  if (type === 'cash') {
    var v = { 'التاريخ': dt, 'الحساب': d.account, 'النوع': d.kind, 'الطرف': d.party || '', 'العقد': d.contract || '', 'المستخلص': d.ipc || '', 'البيان': d.desc,
      'وارد': d.dir === 'in' ? d.amount : '', 'منصرف': d.dir === 'out' ? d.amount : '', 'إلى حساب': d.toAccount || '', 'المرجع / رقم التحويل': d.ref || '', 'مرفق': photoUrl || '',
      'ملاحظات': d.notes || '', 'المُدخِل': who, 'وقت الإدخال': now };
    return { sheet: ESS.P.cash, v: v };
  }
  if (type === 'dr') return { sheet: ESS.P.dr, v: { 'التاريخ': dt, 'الطقس': d.weather || '', 'عدد العمالة': d.labor != null ? d.labor : '', 'عدد المعدات': d.equipment != null ? d.equipment : '',
    'الأعمال المنفذة اليوم': d.works, 'التوريدات والمواد الواردة': d.materials || '', 'الأعمال المخططة لليوم التالى': d.plan || '', 'المعوقات / ملاحظات': [d.issues, photoUrl].filter(String).join(' — '),
    'السلامة والصحة المهنية': d.safety || '', 'مهندس الموقع': d.engineer || who, 'الحالة': 'معتمد' } };
  throw essErr_('invalid', 'نوع غير معروف.');
}
/* بيكتب المستند في أول صف فاضي في ورقته، في الأعمدة اللي من غير معادلة بس، وبيرجّع الرقم اللي الشيت ولّده */
function essPost_(p, type, d, photoId, approver, by) {
  var ss = essFile_(p.id), spec = essSheetValues_(type, d, photoId ? 'https://drive.google.com/file/d/' + photoId + '/view' : '', approver, by);
  var sh = essSheet_(ss, spec.sheet), h = essHeaders_(sh);
  var inputs = Object.keys(h.col).filter(function (n) { return !h.formula[n]; });
  Object.keys(spec.v).forEach(function (n) {
    if (!h.col[n]) { if (spec.v[n] === '' || n === 'المُدخِل' || n === 'وقت الإدخال' || n === 'مرفق') return; throw essErr_('sheet_changed', 'عمود «' + n + '» مش موجود في «' + spec.sheet + '». الشيت اتغيّر؛ كلّم مدير المنظومة.'); }
    if (h.formula[n]) throw essErr_('sheet_changed', 'عمود «' + n + '» في «' + spec.sheet + '» بقى معادلة، فالسكريبت مش هيكتب فيه. كلّم مدير المنظومة.');
  });
  if (type === 'dr') {                             /* تقرير واحد لكل يوم، زي تحقق الورقة */
    var dup = essTable_(sh).filter(function (r) { return essIso_(r['التاريخ']) === d.date; })[0];
    if (dup) throw essErr_('duplicate_day', 'فيه تقرير يومي متسجّل ليوم ' + d.date + ' في الشيت.');
  }
  var max = sh.getMaxRows(), width = h.width;
  var block = sh.getRange(ESS.FIRST, 1, max - ESS.FIRST + 1, width).getValues(), row = 0;
  for (var i = 0; i < block.length && !row; i++) {
    var empty = inputs.every(function (n) { var x = block[i][h.col[n] - 1]; return x === '' || x === null; });
    if (empty) row = ESS.FIRST + i;
  }
  if (!row) throw essErr_('sheet_full', 'ورقة «' + spec.sheet + '» اتملت. كلّم مدير المنظومة يزوّد صفوفها.');
  var written = [];
  try {
    Object.keys(spec.v).forEach(function (n) {
      if (!h.col[n]) return;
      var val = spec.v[n]; if (val === '' || val === null || val === undefined) return;
      sh.getRange(row, h.col[n]).setValue(val); written.push(h.col[n]);
    });
    SpreadsheetApp.flush();
    var id = String(sh.getRange(row, h.keyCol).getDisplayValue() || '').trim();
    var probe = String(sh.getRange(ESS.FIRST, h.keyCol).getDisplayValue() || '');
    if (/^#/.test(probe) || /^#/.test(id)) throw essErr_('sheet_broken', 'الكتابة كسرت معادلة في «' + spec.sheet + '»؛ اتلغت.');
    return { id: id || (spec.sheet + ' صف ' + row), row: row, sheet: spec.sheet };
  } catch (err) {
    written.forEach(function (c) { try { sh.getRange(row, c).setValue(''); } catch (e) { } });
    throw err;
  }
}

/* ======================= الاعتماد والرفض ======================= */

/* مين يقرر في المستند: محدش يعتمد حاجة سجّلها بنفسه */
function essApprovers_(d, st) {
  var site = ['qs', 'sq', 'ir', 'mt', 'dr'].indexOf(d.type) >= 0;
  if (site) {
    if (d.byRole === 'pm') return ['owner', 'admin'];
    if (d.byRole === 'admin') return ['owner'];
    return ['pm', 'admin'].concat(d.type === 'mt' ? ['acc'] : []);
  }
  if (d.type === 'cash') {
    var amt = Number(d.amount) || 0;
    if (amt > st.voucherLimit) return d.byRole === 'owner' ? ['admin'] : ['owner', 'admin'];
    return d.byRole === 'acc' ? ['owner', 'admin'] : ['acc', 'owner', 'admin'];
  }
  return ['admin'];
}
function essCanDecide_(me, d, st) {
  return d.status === 'مسجَّل' && d.by !== me.email && essApprovers_(d, st).indexOf(me.role) >= 0;
}
function essDecide_(me, b, kind) {
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var r = essFindLog_(String(b.key || ''));
    if (!r) throw essErr_('not_found', 'المستند مش موجود.');
    var d = essDocFrom_(r, me.email), st = essSettings_();
    if (d.status !== 'مسجَّل') throw essErr_('decided', 'المستند ده اتقرر فيه قبل كده (' + d.status + ').');
    if (!essCanDecide_(me, d, st)) throw essErr_('forbidden', 'القرار في المستند ده مش من صلاحيتك.');
    var p = essProjectById_(me, d.project);
    if (kind === 'reject') {
      var reason = String(b.reason || '').trim(), note = String(b.note || '').trim();
      if (!reason) throw essErr_('invalid', 'اختار سبب الرفض.');
      essWriteLog_(r.row, d, { status: 'مرفوض', decidedBy: me.name, decidedAt: new Date(), reason: reason, note: note });
      essEvent_(r.row, 'رُفض: ' + reason, me.name);
      return { ok: true, status: 'مرفوض' };
    }
    /* تعديلات المعتمِد قبل الترحيل: الكمية المعتمدة في الحصر، ونتيجة الفحص */
    var edits = b.edits || {}, dataPatch = false;
    if ((d.type === 'qs' || d.type === 'sq') && edits.approvedQty !== undefined && edits.approvedQty !== '') {
      var aq = Number(edits.approvedQty); if (!(aq >= 0)) throw essErr_('invalid', 'الكمية المعتمدة لازم رقم.');
      d.approvedQty = aq; dataPatch = true;
    }
    if (d.type === 'ir' && edits.result) {
      var pd = essProjectData_(p);
      if (pd.lists.irResults.indexOf(edits.result) < 0) throw essErr_('invalid', 'نتيجة الفحص من القائمة.');
      d.result = edits.result; d.replyDate = /^\d{4}-\d{2}-\d{2}$/.test(String(edits.replyDate || '')) ? edits.replyDate : essToday_(); dataPatch = true;
    }
    var by = { name: d.byName, email: d.by };
    var photoId = String(r.v[ESS.LC.photo - 1] || '');
    var posted = essPost_(p, d.type, d, photoId, me, by);
    var clean = {}; Object.keys(d).forEach(function (k) { if (['key', 'no', 'status', 'by', 'byName', 'byRole', 'at', 'decidedBy', 'decidedAt', 'reason', 'note', 'id', 'photo', 'log', 'mine', '_row'].indexOf(k) < 0) clean[k] = d[k]; });
    var patch = { status: 'معتمد', decidedBy: me.name, decidedAt: new Date(), sheetId: posted.id, sheetRow: posted.row };
    if (dataPatch) patch.data = JSON.stringify(clean);
    essWriteLog_(r.row, d, patch);
    essEvent_(r.row, 'اعتُمد ورُحِّل لـ«' + posted.sheet + '» برقم ' + posted.id, me.name);
    return { ok: true, status: 'معتمد', id: posted.id };
  } finally {
    lock.releaseLock();
  }
}

/* ======================= الصور ======================= */

function essFolder_() {
  var id = essSettings_().folder || PropertiesService.getScriptProperties().getProperty('PHOTOS_FOLDER');
  if (!id) throw essErr_('server', 'فولدر صور التطبيق مش متحدد. شغّل setupEssApp.');
  return DriveApp.getFolderById(id);
}
function essSaveImage_(dataUrl, name) {
  var m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(String(dataUrl || ''));
  if (!m) throw essErr_('invalid', 'الصورة مش مقروءة. صوّرها تاني.');
  var bytes = Utilities.base64Decode(m[2]);
  if (bytes.length > 6 * 1024 * 1024) throw essErr_('invalid', 'الصورة كبيرة جدًا.');
  var ext = m[1] === 'image/png' ? '.png' : m[1] === 'image/webp' ? '.webp' : '.jpg';
  return essFolder_().createFile(Utilities.newBlob(bytes, m[1], name + ext)).getId();
}
/* الصورة بتوصل للتطبيق عن طريق السكريبت، فالفولدر بيفضل خاص. وبس الصور المذكورة في سجل التطبيق، ولمشروعات المستخدم */
function essPhoto_(me, id) {
  id = id.replace(/^drive:/, '');
  if (!/^[\w-]{20,}$/.test(id)) throw essErr_('invalid', 'رقم الصورة غلط.');
  var row = essLogRows_().filter(function (r) { return String(r.v[ESS.LC.photo - 1]) === id; })[0];
  if (!row || !essCanSee_(me, String(row.v[ESS.LC.project - 1]))) throw essErr_('forbidden', 'الصورة دي مش تبع مستنداتك.');
  var file = DriveApp.getFileById(id), mime = file.getMimeType();
  if (file.getSize() <= 1500000 && /^image\//.test(mime)) return { ok: true, data: 'data:' + mime + ';base64,' + Utilities.base64Encode(file.getBlob().getBytes()) };
  try {
    var r = UrlFetchApp.fetch('https://drive.google.com/thumbnail?sz=w1400&id=' + encodeURIComponent(id),
      { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (r.getResponseCode() === 200) { var tb = r.getBlob(); return { ok: true, data: 'data:' + (tb.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(tb.getBytes()) }; }
  } catch (e) { }
  throw essErr_('not_found', 'الصورة مش متاحة.');
}

/* ======================= التركيب ======================= */

/* بتعمل أوراق التطبيق في الملف الرئيسي لو مش موجودة، وفولدر الصور، وبتضيف صاحب السكريبت مدير منظومة. تشغيلها تاني آمن. */
function setupEssApp() {
  var ss = essMaster_(), owner = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
  var mk = function (name, title, note, heads, widths) {
    var sh = ss.getSheetByName(name), fresh = !sh;
    if (fresh) {
      sh = ss.insertSheet(name);
      sh.setRightToLeft(true);
      sh.getRange(1, 1).setValue('ايجيبت سمارت سوليوشن — Egypt Smart Solution   │   ' + title).setFontWeight('bold').setFontSize(13).setFontColor('#C9A227').setBackground('#111111');
      sh.getRange(1, 1, 1, heads.length).setBackground('#111111');
      sh.getRange(2, 1).setValue(note).setFontColor('#555555');
      sh.getRange(3, 1, 1, heads.length).setValues([heads]).setFontWeight('bold').setBackground('#111111').setFontColor('#C9A227');
      sh.setFrozenRows(3);
      (widths || []).forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
    }
    return { sh: sh, fresh: fresh };
  };
  var U = mk(ESS.M.users, '👤 مستخدمو التطبيق', 'مين يدخل التطبيق ودوره. الإيميل لازم يكون حساب جوجل اللي هيدخل بيه. المشروعات: «الكل» أو أكواد زي PRJ-001، PRJ-003.',
    ['الإيميل', 'الاسم', 'الدور', 'المشروعات', 'نشط', 'ملاحظات'], [230, 160, 130, 160, 70, 220]);
  U.sh.getRange(ESS.LOG_FIRST, ESS.UC.role, 300, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(Object.keys(ESS.ROLE), true).setAllowInvalid(false).build());
  U.sh.getRange(ESS.LOG_FIRST, ESS.UC.active, 300, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['نعم', 'لا'], true).setAllowInvalid(false).build());
  var has = essRows_(U.sh, ESS.LOG_FIRST, 1).some(function (r) { return String(r.v[0]).toLowerCase().trim() === owner; });
  if (owner && !has) U.sh.getRange(Math.max(U.sh.getLastRow() + 1, ESS.LOG_FIRST), 1, 1, 6).setValues([[owner, 'كريم أبوبكر', 'مدير المنظومة', 'الكل', 'نعم', 'مضاف من الإعداد']]);

  var S = mk(ESS.M.settings, '⚙️ إعدادات التطبيق', 'القيم دي التطبيق والسكريبت بيقروها مع كل طلب.', ['البند', 'القيمة', 'شرح'], [230, 330, 420]);
  var cur = {}; essRows_(S.sh, ESS.LOG_FIRST, 1).forEach(function (r) { cur[String(r.v[0]).trim()] = r.row; });
  var folderId = PropertiesService.getScriptProperties().getProperty('PHOTOS_FOLDER');
  if (!folderId) {
    var parent = null;
    try { var it = DriveApp.getFileById(ss.getId()).getParents(); if (it.hasNext()) parent = it.next(); } catch (e) { }
    var f = DriveApp.createFolder('ESS — صور التطبيق');
    if (parent) try { f.moveTo(parent); } catch (e) { }
    folderId = f.getId(); PropertiesService.getScriptProperties().setProperty('PHOTOS_FOLDER', folderId);
  }
  [[ESS.SET.limit, 50000, 'السند لحد المبلغ ده يعتمده المحاسب، وفوقه المدير. وسند المحاسب لحد المبلغ ده بيتعتمد مع التسجيل.'],
   [ESS.SET.late, 3, 'المستند اللي عدّى الأيام دي من غير قرار يظهر بالأحمر في صندوق الاعتماد.'],
   [ESS.SET.folder, 'https://drive.google.com/drive/folders/' + folderId, 'صور المستندات بتتحفظ هنا، والتطبيق بيعرضها عن طريق السكريبت بس.'],
   [ESS.SET.appUrl, ESS.APP_URL, 'رابط التطبيق.']].forEach(function (x) {
    if (!cur[x[0]]) S.sh.getRange(Math.max(S.sh.getLastRow() + 1, ESS.LOG_FIRST), 1, 1, 3).setValues([x]);
  });

  var Lg = mk(ESS.M.log, '📱 سجل التطبيق', 'كل مستند من التطبيق بحالته. المعتمد بيترحّل لورقته في ملف المشروع وياخد رقمه من هناك. ما تعدّلش في الورقة دي باليد.',
    ['المفتاح', 'الرقم', 'النوع', 'المشروع', 'الحالة', 'التاريخ', 'الملخص', 'القيمة', 'الإيميل', 'الاسم', 'الدور', 'وقت التسجيل', 'القرار بواسطة', 'وقت القرار',
     'سبب الرفض', 'ملاحظة الرفض', 'رقمه في الشيت', 'صفه في الشيت', 'الصورة', 'البيانات', 'السجل'], [120, 70, 70, 80, 80, 90, 320, 100, 190, 130, 70, 130, 120, 130, 140, 180, 100, 70, 120, 200, 200]);
  if (Lg.fresh) try { Lg.sh.protect().setDescription('سجل التطبيق — السكريبت بس بيكتب هنا').setWarningOnly(true); } catch (e) { }
  return 'تمام: أوراق التطبيق جاهزة في الملف الرئيسي، وفولدر الصور ' + folderId + '. املأ «' + ESS.M.users + '» وبعدين انشر السكريبت كتطبيق ويب.';
}
