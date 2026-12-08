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
  VERSION: '2026-12-08.1',
  CLIENT_ID: '1056725226044-sa1oso1svf0ro3vuamvr1mijg1sf00hm.apps.googleusercontent.com',
  MASTER_ID: '1b2xAjC7MnefS9X9kCdqQLWkFQoWLKhr1Dml72aOh2Yo',      // ESS-ADM-001 — المنظومة الرئيسية v3
  APP_URL: 'https://kareem20607-ess.github.io/ess-app/',
  M: { projects: '13 المشاريع', parties: '12 الأطراف', users: '70 مستخدمو التطبيق', settings: '71 إعدادات التطبيق', log: '72 سجل التطبيق' },
  P: {
    data: '10 بيانات المشروع', contracts: '11 العقود', boq: '12 المقايسة', subItems: '13 بنود الباطن', lists: '15 القوائم',
    qs: '20 حصر الأعمال', sq: '21 حصر الباطن', ir: '22 طلبات الفحص', cash: '24 دفتر النقدية', mt: '25 التوريدات', dr: '61 التقارير اليومية',
    treasury: '42 الخزنة والعهد', co: '23 أوامر التغيير', nc: '62 المراسلات والمتابعة', ipcC: '30 سجل المستخلصات', ipcS: '33 سجل مستخلصات الباطن',
    sched: '14 الجدول الزمنى', mats: '45 مطابقة الخامات', partners: '48 الشركاء', subs: '41 حسابات المقاولين', alerts: '44 التنبيهات'
  },
  HEAD: 7, FIRST: 8,                          // صف الرؤوس وأول صف بيانات في أوراق ملفات v3
  LOG_FIRST: 4,                               // أوراق التطبيق في الرئيسي: 1 عنوان، 2 شرح، 3 رؤوس
  /* القوائم في «15 القوائم» بنفس النطاقات اللي التحقق في الأوراق بيقرا منها */
  L: { accounts: 'AZ8:AZ60', cashTypes: 'H42:N61', materials: 'P8:P37', units: 'K8:K37', onAccount: 'Q8:Q37', irResults: 'N8:N37', parties: 'BD8:BD207', weather: null, sections: 'C42:C61', partners: 'AV8:AX20' },
  TYPES: ['qs', 'sq', 'ir', 'mt', 'cash', 'dr', 'co', 'nc', 'bi', 'si', 'pt', 'pr', 'ev', 'rec', 'tk', 'ipc'],
  TYPE_NAME: { qs: 'حصر أعمال', sq: 'حصر باطن', ir: 'طلب فحص', mt: 'توريد خامات', cash: 'سند نقدية', dr: 'تقرير يومي',
    co: 'أمر تغيير', nc: 'ملاحظة موقع', bi: 'بند مقايسة جديد', si: 'بند باطن جديد', pt: 'طرف جديد', pr: 'طلب دفع لمقاول', ev: 'تقييم مقاول', rec: 'مطابقة بنكية', tk: 'مهمة', ipc: 'مستخلص' },
  LOG_ONLY: ['pr', 'ev', 'rec', 'tk'],              /* مستندات بتتحفظ في «72 سجل التطبيق» بس، من غير ورقة في ملف المشروع */
  AUTO: ['ev', 'rec'],                        /* بتتعتمد مع التسجيل */
  NC_KIND: { NCR: 'NCR — عدم مطابقة', SNG: 'SNG — ملاحظة تسليم', RFI: 'RFI — طلب معلومات', DLY: 'LTR — مراسلة' },
  PARTY_TYPES: ['عميل', 'مقاول باطن', 'مورد', 'موظف', 'شريك', 'أخرى'],
  ROLE: { 'مهندس الموقع': 'site', 'مدير المشروع': 'pm', 'المحاسب': 'acc', 'المدير': 'owner', 'مدير المنظومة': 'admin', 'العميل': 'client' },
  ROLE_NAME: { site: 'مهندس الموقع', pm: 'مدير المشروع', acc: 'المحاسب', owner: 'المدير', admin: 'مدير المنظومة', client: 'العميل' },
  /* مين يسجّل إيه */
  CAN_SUBMIT: { site: ['qs', 'sq', 'ir', 'mt', 'dr', 'cash', 'nc', 'ev'], pm: ['qs', 'sq', 'ir', 'mt', 'dr', 'cash', 'co', 'nc', 'bi', 'si', 'pr', 'ev', 'pt', 'tk', 'ipc'],
    acc: ['cash', 'mt', 'pr', 'rec', 'pt', 'tk', 'ipc'], owner: ['cash', 'co', 'pr', 'rec', 'pt', 'ev', 'tk', 'ipc'],
    admin: ['qs', 'sq', 'ir', 'mt', 'cash', 'dr', 'co', 'nc', 'bi', 'si', 'pt', 'pr', 'ev', 'rec', 'tk', 'ipc'], client: [] },
  WEATHER: ['صافى', 'غائم', 'مغبر', 'حار', 'ممطر', 'رياح شديدة'],
  SET: { limit: 'حد اعتماد المحاسب للسندات', late: 'أيام تأخير الاعتماد', folder: 'فولدر صور التطبيق', appUrl: 'رابط التطبيق',
    cap: 'حد السلف من الربح المحقق %', ret: 'تأمين الأعمال الافتراضى للباطن %', overhead: 'تحميل المصروفات الإدارية %', digest: 'إيميلات الملخص الأسبوعى' },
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
  if (act === 'reports') return essReports_(me, String(b.project || ''), !!b.fresh);
  if (act === 'users') return essUsers_(me);
  if (act === 'ipcSet') return essIpcSet_(me, b);
  if (act === 'ipcPdf') return essIpcPdf_(me, b);
  if (act === 'userSave') return essUserSave_(me, b.user || {});
  if (act === 'papers') return essPapers_(me, b);
  if (act === 'paperAdd') return essPaperAdd_(me, b);
  if (act === 'paperSet') return essPaperSet_(me, b);
  if (act === 'paperFile') return essPaperFile_(me, b);
  if (act === 'printList') return essPrintList_(me, b);
  if (act === 'printPdf') return essPrintPdf_(me, b);
  if (act === 'exportXlsx') return essExportXlsx_(me, b);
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
    var pm = /PTY-\d+/.exec(String(v[C.notes - 1] || ''));
    if (role === 'client' && !pm) break;                 /* العميل لازم يكون مربوط بطرفه في «ملاحظات» */
    return {
      email: tok.email, name: String(v[C.name - 1] || '').trim() || tok.name || tok.email.split('@')[0], role: role,
      all: role !== 'client' && (!pr || pr === 'الكل'), projects: pr.split(/[،,\s]+/).filter(String), party: pm ? pm[0] : ''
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

/* «50» أو «50%» أو «0.5» ← 0.5 */
function essFrac_(v, d) {
  if (v === '' || v === null || v === undefined) return d;
  var n = typeof v === 'number' ? v : essNum_(v);
  if (isNaN(n)) return d;
  return n > 1 ? n / 100 : n;
}
function essSettings_() {
  var sh = essMasterSheet_(ESS.M.settings), o = {};
  essRows_(sh, ESS.LOG_FIRST, 2).forEach(function (r) { o[String(r.v[0]).trim()] = r.v[1]; });
  var pct = function (v, d) { var n = essNum_(v); return n ? n : d; };
  return {
    voucherLimit: pct(o[ESS.SET.limit], 50000),
    lateDays: pct(o[ESS.SET.late], 3),
    folder: String(o[ESS.SET.folder] || '').replace(/^.*folders\//, '').replace(/[?#].*$/, '').trim(),
    appUrl: String(o[ESS.SET.appUrl] || ESS.APP_URL),
    capPct: essFrac_(o[ESS.SET.cap], 0.5), retPct: essFrac_(o[ESS.SET.ret], 0.05), overheadPct: essFrac_(o[ESS.SET.overhead], 0.03),
    digest: String(o[ESS.SET.digest] || '')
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
  out.currency = String(kv.P_CURRENCY || kv.P_CUR || '').trim();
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
    onAccount: essList_(L, ESS.L.onAccount), irResults: essList_(L, ESS.L.irResults), parties: essList_(L, ESS.L.parties), weather: ESS.WEATHER,
    sections: essList_(L, ESS.L.sections)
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
  var st = essSettings_(), parties = essParties_(), projects = all.map(function (p) { return p.code === cur.code ? cur : p; });
  if (me.role === 'client') {                    /* العميل بيشوف عقوده وبنوده بس، من غير تكلفة ولا ربح ولا خزنة */
    pd.contracts = pd.contracts.filter(function (c) { return essPtyCode_(c[2]) === me.party; });
    var mine = pd.contracts.map(function (c) { return c[0]; });
    pd.boq = pd.boq.filter(function (b) { return mine.indexOf(b[6]) >= 0; });
    pd.subItems = []; pd.balances = []; pd.cashTypes = []; docs = [];
    parties = parties.filter(function (x) { return x[0] === me.party; });
    projects = projects.map(function (p) { return { code: p.code, name: p.name, short: p.short, client: p.client, kind: p.kind, city: p.city, status: p.status, start: p.start, finish: p.finish,
      contract: p.contract, executed: p.executed, progress: p.progress, approved: p.approved, collected: p.collected, dueClient: p.dueClient, location: p.location }; });
    st = { voucherLimit: 0, lateDays: st.lateDays };
  }
  return {
    ok: true, version: ESS.VERSION,
    user: { email: me.email, name: me.name, role: me.role, party: me.party || '' },
    settings: st,
    projects: projects,
    project: cur.code, currency: pd.currency,
    parties: parties,
    contracts: pd.contracts, boq: pd.boq, subItems: pd.subItems, lists: pd.lists, cashTypes: pd.cashTypes, balances: pd.balances,
    team: me.role === 'client' ? [] : essTeam_(cur.code),
    docs: docs
  };
}
/* فريق المشروع (للتكليف بالمهام): كل مستخدم نشط عنده المشروع ده، من غير العملاء */
function essTeam_(code) {
  var C = ESS.UC;
  return essRows_(essMasterSheet_(ESS.M.users), ESS.LOG_FIRST, C.n).map(function (r) { return r.v; }).filter(function (v) {
    var role = ESS.ROLE[String(v[C.role - 1]).trim()], pr = String(v[C.projects - 1] || '').trim();
    return String(v[0]).trim() && role && role !== 'client' && !/^لا/.test(String(v[C.active - 1]).trim()) && (!pr || pr === 'الكل' || pr.split(/[،,\s]+/).indexOf(code) >= 0);
  }).map(function (v) { return [String(v[0]).toLowerCase().trim(), String(v[C.name - 1] || '').trim() || String(v[0]).split('@')[0], ESS.ROLE[String(v[C.role - 1]).trim()]]; });
}

/* ======================= التسجيل ======================= */

var ESS_FIELDS = {
  qs: ['date', 'boq', 'loc', 'qty', 'ir', 'ref', 'notes', 'photo'],
  sq: ['date', 'item', 'qty', 'ir', 'ref', 'notes', 'photo'],
  ir: ['date', 'boq', 'loc', 'qty', 'exec', 'inspector', 'result', 'replyDate', 'notes', 'photo'],
  mt: ['date', 'ticket', 'material', 'desc', 'unit', 'qtyTicket', 'qtyScale', 'onAccount', 'party', 'boq', 'notes', 'photo'],
  cash: ['date', 'account', 'kind', 'party', 'contract', 'ipc', 'desc', 'amount', 'toAccount', 'ref', 'notes', 'photo'],
  dr: ['date', 'weather', 'labor', 'equipment', 'works', 'materials', 'plan', 'issues', 'safety', 'engineer', 'photo'],
  co: ['date', 'boq', 'change', 'reason', 'clientStatus', 'clientRef', 'notes', 'photo'],
  nc: ['date', 'kind', 'subject', 'details', 'from', 'to', 'priority', 'due', 'contract', 'ref', 'delayDays', 'notes', 'photo'],
  bi: ['date', 'contract', 'section', 'name', 'unit', 'qty', 'rate', 'co', 'notes'],
  si: ['date', 'contract', 'section', 'name', 'unit', 'qty', 'rate', 'link', 'notes'],
  pt: ['date', 'name', 'legal', 'ptype', 'spec', 'phone', 'tax', 'notes'],
  pr: ['date', 'contract', 'amount', 'ipc', 'desc', 'notes'],
  ev: ['date', 'contract', 'quality', 'time', 'safety', 'coop', 'notes'],
  rec: ['date', 'account', 'stmtBalance', 'notes', 'photo'],
  tk: ['date', 'title', 'to', 'due', 'ref', 'notes'],
  ipc: ['date', 'contract', 'kind', 'to', 'penalty', 'otherDed', 'dedNote', 'clientDoc', 'notes'],
  cashExtra: ['pr']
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
    if (type === 'cash') essGuardCash_(p, d);
    var photoId = '';
    if (raw.photoData) photoId = essSaveImage_(raw.photoData, p.code + ' ' + ESS.TYPE_NAME[type] + ' ' + d.date);
    else if (isResub && /^drive:/.test(String(raw.photo || ''))) photoId = String(raw.photo).replace(/^drive:/, '');
    var summary = essSummary_(type, d, pd), amount = essAmount_(type, d, pd), C = ESS.LC, sh = essLogSheet_(), now = new Date();
    var st = essSettings_();
    /* السند اللي المحاسب أو المدير سجّله لحد حد المحاسب بيتعتمد مع التسجيل، زي ما بيتكتب في الدفتر */
    var auto = (type === 'cash' && (me.role === 'acc' || me.role === 'admin' || me.role === 'owner') && (me.role !== 'acc' || amount <= st.voucherLimit) && !(d.flags && d.flags.length)) ||
      ESS.AUTO.indexOf(type) >= 0 || (type === 'pt' && ['acc', 'owner', 'admin'].indexOf(me.role) >= 0);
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
      if (type === 'tk') essTaskMail_(p, d, me, no);
    }
    var res = { ok: true, no: String(sh.getRange(row, C.no).getValue()), status: 'مسجَّل' };
    if (auto) {
      var posted = essPost_(p, type, d, photoId, me, me);
      essWriteLog_(row, d, { status: 'معتمد', decidedBy: me.name, decidedAt: new Date(), sheetId: posted.id, sheetRow: posted.row });
      essEvent_(row, posted.id ? 'اعتُمد ضمن حد اعتماده ورُحِّل للشيت برقم ' + posted.id : 'اتسجّل واتعتمد في سجل التطبيق', me.name);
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
  var d = { type: type }, f = ESS_FIELDS[type].concat(type === 'cash' ? ESS_FIELDS.cashExtra : []);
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
    if (d.kind === 'تحصيل من العميل' && !d.contract) bad('دفعة العميل لازم تتربط بعقد العميل، عشان كشف حسابه يطلع كامل.');
    if (d.pr && !/^A-\d{4}$/.test(d.pr)) bad('رقم طلب الدفع زي A-0042.');
  }
  var any = function (k, label, req) {             /* رقم ممكن يبقى سالب */
    if (d[k] === '' || d[k] === undefined) { if (req) bad('اكتب ' + label + '.'); delete d[k]; return; }
    var n = Number(d[k]); if (isNaN(n)) bad(label + ' لازم رقم.'); d[k] = n;
  };
  var ccodes = pd.contracts.map(function (c) { return c[0]; });
  var subC = ccodes.filter(function (c) { return /^[SP]\d/.test(c); }), cliC = ccodes.filter(function (c) { return /^C\d/.test(c); });
  if (type === 'co') {
    inList('boq', boqCodes, 'بند المقايسة', true); any('change', 'التغيير في الكمية', true);
    if (d.change === 0) bad('التغيير ما ينفعش يبقى صفر.');
    if (!d.reason) bad('اكتب سبب التغيير.');
    if (['مقدَّم', 'معتمد'].indexOf(d.clientStatus) < 0) d.clientStatus = 'مقدَّم';
  }
  if (type === 'nc') {
    if (!ESS.NC_KIND[d.kind]) bad('اختار نوع الملاحظة.');
    if (!d.subject) bad('اكتب الموضوع.'); if (!d.details) bad('اكتب التفاصيل.');
    if (['عادى', 'عاجل', 'حرج'].indexOf(d.priority) < 0) d.priority = 'عادى';
    if (d.due && !/^\d{4}-\d{2}-\d{2}$/.test(d.due)) bad('تاريخ الرد المطلوب غلط.');
    if (d.contract) inList('contract', ccodes, 'العقد');
    pos('delayDays', 'أيام التأخير', d.kind === 'DLY');
  }
  if (type === 'bi' || type === 'si') {
    inList('contract', type === 'bi' ? cliC : subC, 'العقد', true);
    inList('section', pd.lists.sections, 'القسم', true); inList('unit', pd.lists.units, 'الوحدة', true);
    if (!d.name) bad('اكتب بيان البند.'); pos('qty', 'الكمية', true); pos('rate', 'الفئة', true);
    if (type === 'bi' && d.co && !/^CO-\d{3}$/.test(d.co)) bad('رقم أمر التغيير زي CO-004.');
    if (type === 'si' && d.link) inList('link', boqCodes, 'بند العميل المرتبط');
  }
  if (type === 'pt') {
    if (!d.name) bad('اكتب اسم الطرف.');
    if (ESS.PARTY_TYPES.indexOf(d.ptype) < 0) bad('اختار نوع الطرف.');
    if (d.phone && !/^[0-9+\s]{7,16}$/.test(d.phone)) bad('رقم التليفون مش مقروء.');
    var norm = function (x) { return String(x || '').replace(/[ًٌٍَُِّْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim(); };
    var same = essParties_().filter(function (x) { return norm(x[1]) === norm(d.name) || (d.phone && String(x[4]).replace(/\D/g, '') === d.phone.replace(/\D/g, '')); })[0];
    if (same) bad('الطرف موجود قبل كده: ' + same[0] + ' — ' + same[1] + '.');
  }
  if (type === 'pr') {
    inList('contract', subC, 'عقد الباطن أو التوريد', true); pos('amount', 'المبلغ', true);
    if (!d.desc) bad('اكتب سبب الطلب.');
    if (d.ipc && !/^[SP]\d{1,2}-\d{2}$/.test(d.ipc)) bad('كود مستخلص الباطن زي S13-02.');
  }
  if (type === 'ev') {
    inList('contract', subC, 'عقد الباطن', true);
    ['quality', 'time', 'safety', 'coop'].forEach(function (k) { var n = Number(d[k]); if (!(n >= 1 && n <= 5)) bad('التقييم من 1 لـ 5.'); d[k] = Math.round(n); });
  }
  if (type === 'rec') {
    inList('account', pd.lists.accounts, 'الحساب', true); any('stmtBalance', 'رصيد كشف البنك', true);
    var sys = pd.balances.filter(function (b) { return b[0] === d.account; })[0];
    d.sysBalance = sys ? sys[1] : 0; d.diff = Math.round((d.stmtBalance - d.sysBalance) * 100) / 100;
  }
  if (type === 'ipc') {
    var ct = pd.contracts.filter(function (c) { return c[0] === d.contract; })[0];
    if (!ct) bad('اختار العقد.');
    if (['جارى', 'ختامى'].indexOf(d.kind || 'جارى') < 0) bad('نوع المستخلص جارى أو ختامى.'); d.kind = d.kind || 'جارى';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d.to || ''))) d.to = d.date;
    if (d.to > essToday_()) bad('آخر تاريخ للحصر ما ينفعش بعد النهارده.');
    pos('penalty', 'الغرامات', false); pos('otherDed', 'الخصومات الأخرى', false); pos('clientDoc', 'قيمة مستند العميل', false);
    if (/^[SP]/.test(d.contract)) delete d.clientDoc;
    var pr = essProjects_().filter(function (x) { return x.code === String(raw.project || ''); })[0];
    var ub = pr ? essUnbilled_(essFile_(pr.id), d.contract, d.to) : [];
    if (!ub.length) bad('مفيش حصر معتمد على ' + d.contract + ' من غير مستخلص لحد ' + d.to + '.');
    d.ipcRows = ub.length; d.ipcGross = Math.round(ub.reduce(function (a, r) { return a + r.value; }, 0) * 100) / 100;
  }
  if (type === 'tk') {
    if (!d.title) bad('اكتب المطلوب.');
    var mate = essTeam_(String(raw.project || '')).filter(function (u) { return u[0] === String(d.to || '').toLowerCase(); })[0];
    if (!mate) bad('اختار حد من فريق المشروع.');
    d.to = mate[0]; d.toName = mate[1]; d.toRole = mate[2];
    if (d.due && !/^\d{4}-\d{2}-\d{2}$/.test(String(d.due))) bad('ميعاد التسليم غلط.');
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
  if (type === 'co') return d.boq + ' — ' + (d.change > 0 ? '+' : '') + d.change + ' — ' + d.reason;
  if (type === 'nc') return ESS.NC_KIND[d.kind] + ' — ' + d.subject;
  if (type === 'bi' || type === 'si') return d.contract + ' — ' + d.name + ' — ' + d.qty + ' ' + d.unit;
  if (type === 'pt') return d.ptype + ' — ' + d.name;
  if (type === 'pr') return d.contract + ' — ' + d.desc;
  if (type === 'ev') return d.contract + ' — ' + ((d.quality + d.time + d.safety + d.coop) / 4).toFixed(1) + ' من 5';
  if (type === 'rec') return d.account + ' — فرق ' + d.diff;
  if (type === 'tk') return 'مهمة لـ ' + d.toName + ' — ' + d.title;
  if (type === 'ipc') return 'مستخلص ' + d.kind + ' على ' + d.contract + ' — ' + d.ipcRows + ' سطر حصر لحد ' + d.to;
  return '';
}
function essAmount_(type, d, pd) {
  if (type === 'cash') return d.amount;
  if (type === 'qs') { var b = pd.boq.filter(function (x) { return x[0] === d.boq; })[0]; return b ? b[4] * d.qty : ''; }
  if (type === 'sq') { var s = pd.subItems.filter(function (x) { return x[0] === d.item; })[0]; return s ? s[4] * d.qty : ''; }
  if (type === 'co') { var c = pd.boq.filter(function (x) { return x[0] === d.boq; })[0]; return c ? c[4] * d.change : ''; }
  if (type === 'bi' || type === 'si') return d.qty * d.rate;
  if (type === 'pr') return d.amount;
  if (type === 'rec') return d.diff;
  if (type === 'ipc') return d.ipcGross;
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
  if (type === 'co') return { sheet: ESS.P.co, v: { 'التاريخ': dt, 'كود البند': d.boq, 'وصف التغيير / السبب': [d.reason, d.notes, photoUrl].filter(String).join(' — '), 'التغيير (+ / −)': d.change,
    'الحالة': d.clientStatus === 'معتمد' ? 'معتمد' : 'مقدَّم', 'تاريخ الاعتماد': d.clientStatus === 'معتمد' ? dt : '', 'مرجع اعتماد العميل': d.clientRef || '' }, soft: ['مرجع اعتماد العميل', 'تاريخ الاعتماد'] };
  if (type === 'nc') return { sheet: ESS.P.nc, v: { 'النوع': ESS.NC_KIND[d.kind], 'التاريخ': dt, 'الموضوع': (d.kind === 'DLY' ? '⏱ تأخير — ' : '') + d.subject,
    'التفاصيل / الوصف': [d.details, d.kind === 'DLY' ? 'أيام التأخير المتوقعة: ' + d.delayDays : '', d.notes, photoUrl].filter(String).join(' — '), 'من': d.from || who, 'إلى': d.to || '',
    'الأولوية': d.priority || 'عادى', 'مطلوب الرد قبل': d.due ? essToDate_(d.due) : '', 'الحالة': 'مفتوح', 'العقد': d.contract || '', 'مرجع (بند / رسم / موقع)': d.ref || '' },
    soft: ['من', 'إلى', 'العقد', 'مرجع (بند / رسم / موقع)', 'مطلوب الرد قبل'] };
  if (type === 'bi') return { sheet: ESS.P.boq, v: { 'كود البند': d.code, 'القسم': d.section, 'البيان': d.name, 'الوحدة': d.unit, 'الكمية التعاقدية': d.qty, 'الفئة': d.rate,
    'الوصف الفنى': [d.co ? 'أمر تغيير ' + d.co : '', d.notes, 'من التطبيق — ' + who].filter(String).join(' • ') }, soft: ['الوصف الفنى'] };
  if (type === 'si') return { sheet: ESS.P.subItems, v: { 'كود البند': d.code, 'القسم': d.section, 'البيان': d.name, 'الوحدة': d.unit, 'الكمية': d.qty, 'الفئة': d.rate,
    'بند العميل المرتبط': d.link || '', 'نسبة التخصيص': d.link ? 1 : '', 'ملاحظات': [d.notes, 'من التطبيق — ' + who].filter(String).join(' • ') }, soft: ['بند العميل المرتبط', 'نسبة التخصيص', 'ملاحظات'] };
  if (type === 'pt') return { master: true, sheet: ESS.M.parties, v: { 'الكود': d.code, 'الاسم (الشهرة)': d.name, 'الاسم القانونى الكامل': d.legal || '', 'النوع': d.ptype,
    'التخصص / النشاط': d.spec || '', 'التليفون': d.phone || '', 'الرقم الضريبى': d.tax || '', 'الحالة': 'نشط' },
    soft: ['الكود', 'الاسم القانونى الكامل', 'التخصص / النشاط', 'التليفون', 'الرقم الضريبى', 'الحالة'] };
  throw essErr_('invalid', 'نوع غير معروف.');
}
/* بيكتب المستند في أول صف فاضي في ورقته، في الأعمدة اللي من غير معادلة بس، وبيرجّع الرقم اللي الشيت ولّده */
function essPost_(p, type, d, photoId, approver, by) {
  if (ESS.LOG_ONLY.indexOf(type) < 0) essRepStale_(p.code);
  if (ESS.LOG_ONLY.indexOf(type) >= 0) return { id: '', row: '', sheet: ESS.M.log };
  if (type === 'ipc') return essPostIpc_(p, d, approver);
  if (type === 'bi' || type === 'si') d.code = essNextItemCode_(p, d.contract);
  if (type === 'pt') d.code = essNextParty_();
  var spec = essSheetValues_(type, d, photoId ? 'https://drive.google.com/file/d/' + photoId + '/view' : '', approver, by);
  var ss = spec.master ? essMaster_() : essFile_(p.id), soft = spec.soft || [];
  var sh = spec.master ? essMasterSheet_(spec.sheet) : essSheet_(ss, spec.sheet), h = essHeaders_(sh);
  var inputs = Object.keys(h.col).filter(function (n) { return !h.formula[n]; });
  Object.keys(spec.v).forEach(function (n) {
    if (!h.col[n]) { if (spec.v[n] === '' || soft.indexOf(n) >= 0 || n === 'المُدخِل' || n === 'وقت الإدخال' || n === 'مرفق') return; throw essErr_('sheet_changed', 'عمود «' + n + '» مش موجود في «' + spec.sheet + '». الشيت اتغيّر؛ كلّم مدير المنظومة.'); }
    if (h.formula[n] && soft.indexOf(n) < 0) throw essErr_('sheet_changed', 'عمود «' + n + '» في «' + spec.sheet + '» بقى معادلة، فالسكريبت مش هيكتب فيه. كلّم مدير المنظومة.');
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
      if (!h.col[n] || h.formula[n]) return;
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
  var up = function () { return d.byRole === 'owner' ? ['admin'] : d.byRole === 'admin' ? ['owner'] : ['owner', 'admin']; };
  if (d.type === 'tk') return [];
  if (['co', 'bi', 'si', 'pr', 'pt', 'ipc'].indexOf(d.type) >= 0) return up();
  if (d.type === 'cash' && d.flags && d.flags.length) return up();     /* سلفة فوق الحد، أو صرف فوق المعتمد، أو من غير طلب دفع: للمدير */
  var site = ['qs', 'sq', 'ir', 'mt', 'dr', 'nc'].indexOf(d.type) >= 0;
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
  if (d.type === 'tk') return d.status === 'مسجَّل' && String(d.to || '') === me.email;     /* المهمة بيقفلها اللي اتكلّف بيها بس */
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
    essEvent_(r.row, posted.id ? 'اعتُمد ورُحِّل لـ«' + posted.sheet + '» برقم ' + posted.id : 'اعتُمد', me.name);
    return { ok: true, status: 'معتمد', id: posted.id };
  } finally {
    lock.releaseLock();
  }
}


/* ======================= أكواد البنود والأطراف الجديدة ======================= */

/* C6-B135 ← آخر رقم في نفس العقد + 1، بنفس عدد الخانات */
function essNextItemCode_(p, contract) {
  var pd = essProjectData_(p), list = /^C/.test(contract) ? pd.boq : pd.subItems, max = 0, width = 2;
  var re = new RegExp('^' + contract + '-B(\\d+)$');
  list.forEach(function (b) { var m = re.exec(b[0]); if (m) { max = Math.max(max, Number(m[1])); width = Math.max(width, m[1].length); } });
  var n = String(max + 1); while (n.length < width) n = '0' + n;
  return contract + '-B' + n;
}
function essNextParty_() {
  var max = 0, width = 3;
  essParties_().forEach(function (x) { var m = /^PTY-(\d+)$/.exec(x[0]); if (m) { max = Math.max(max, Number(m[1])); width = Math.max(width, m[1].length); } });
  var n = String(max + 1); while (n.length < width) n = '0' + n;
  return 'PTY-' + n;
}

/* ======================= الأرقام المالية للمشروع ======================= */

/* «K_PROFIT_BASIS» ← قيمته من الخلية اللي جنبه (أوراق المؤشرات 40–48) */
function essKmap_(sh) {
  var o = {}; if (!sh) return o;
  var v = sh.getRange(1, 1, Math.min(sh.getLastRow(), 120), Math.min(sh.getLastColumn(), 30)).getValues();
  v.forEach(function (r) { for (var j = 0; j < r.length - 1; j++) if (/^K_[A-Z0-9_]+$/.test(String(r[j]))) o[String(r[j])] = r[j + 1]; });
  return o;
}
/* جدول جوه ورقة تقرير: بيدوّر على صف رؤوس فيه الأسماء دي، ويقرا لحد أول صف فاضي أو «الإجمالى» */
function essBlock_(sh, must) {
  if (!sh) return [];
  var v = sh.getRange(1, 1, Math.min(sh.getLastRow(), 200), Math.min(sh.getLastColumn(), 30)).getValues(), hr = -1, idx = {};
  for (var i = 0; i < v.length && hr < 0; i++) {
    var a = v[i].map(function (x) { return String(x).trim(); });
    if (must.every(function (m) { return a.indexOf(m) >= 0; })) { hr = i; a.forEach(function (n, j) { if (n && idx[n] === undefined) idx[n] = j; }); }
  }
  if (hr < 0) return [];
  var out = [];
  for (var k = hr + 1; k < v.length; k++) {
    var row = v[k], first = String(row[idx[must[0]]] || '').trim();
    if (!first || /^الإجمال/.test(first)) break;
    var o = {}; Object.keys(idx).forEach(function (n) { o[n] = row[idx[n]]; }); out.push(o);
  }
  return out;
}
var ESS_FIN = {};
var ESS_REV = ['تحصيل من العميل', 'دفعة مقدمة من العميل', 'إيراد آخر'];
var ESS_NOT_COST = ['مسحوبات شريك', 'تحويل للشركة', 'تحويل بين الحسابات', 'سلفة لشخص', 'توزيع أرباح', 'رد سلفة', 'تحويل من الشركة'];
function essFin_(p) {
  if (ESS_FIN[p.code]) return ESS_FIN[p.code];
  var ss = essFile_(p.id), st = essSettings_();
  var pf = function (v) { var n = typeof v === 'number' ? v : essNum_(v); return n > 1 ? n / 100 : n; };
  var led = essTable_(essSheet_(ss, ESS.P.cash)).map(function (r) {
    return { no: String(r['السند'] || '').trim(), date: essIso_(r['التاريخ']), acc: String(r['الحساب'] || '').trim(), kind: String(r['النوع'] || '').trim(), party: essPtyCode_(r['الطرف']),
      contract: String(r['العقد'] || '').trim(), ipc: String(r['المستخلص'] || '').trim(), desc: String(r['البيان'] || ''), inn: essNum_(r['وارد']), out: essNum_(r['منصرف']), to: String(r['إلى حساب'] || '').trim() };
  }).filter(function (x) { return x.inn || x.out; });
  var cts = essTable_(essSheet_(ss, ESS.P.contracts)).filter(function (r) { return /^[CSP]\d/.test(String(r['كود العقد'] || '').trim()); }).map(function (r) {
    return { code: String(r['كود العقد']).trim(), kind: String(r['النوع'] || ''), party: essPtyCode_(r['الطرف']), desc: String(r['الوصف / نطاق الأعمال'] || ''), status: String(r['الحالة'] || ''),
      value: essNum_(r['قيمة العقد']), executed: essNum_(r['المنفذ']), ipcApproved: essNum_(r['المستخلص المعتمد']), paidSheet: essNum_(r['المحصّل / المدفوع']),
      ret: pf(r['eff_ret'] !== undefined && r['eff_ret'] !== '' ? r['eff_ret'] : r['تأمين أعمال %']), retCap: pf(r['eff_retcap'] || r['سقف التأمين %']),
      adv: essNum_(r['الدفعة المقدمة']), advRec: pf(r['eff_advrec'] || r['استهلاك الدفعة %']), penCap: pf(r['eff_pencap'] || r['سقف الغرامة %']), wht: pf(r['eff_wht'] || r['خصم المنبع %']), vat: pf(r['eff_vat'] || r['ض.ق.م %']), start: essIso_(r['تاريخ البدء']), payDays: essNum_(r['أيام السداد']) };
  });
  var works = {}, pending = {}, items = [];
  essTable_(essSheet_(ss, ESS.P.subItems)).forEach(function (r) {
    var c = String(r['العقد'] || '').trim(); if (!c) return;
    works[c] = (works[c] || 0) + essNum_(r['قيمة المنفذ']); pending[c] = (pending[c] || 0) + essNum_(r['مطالبات معلّقة']);
  });
  essTable_(essSheet_(ss, ESS.P.boq)).forEach(function (r) {
    var code = String(r['كود البند'] || '').trim(), c = String(r['العقد'] || '').trim(); if (!/^C\d+-/.test(code)) return;
    var dv = essNum_(r['قيمة المنفذ']); works[c] = (works[c] || 0) + dv;
    items.push([code, c, String(r['القسم'] || ''), String(r['البيان'] || ''), String(r['الوحدة'] || ''), essNum_(r['الكمية المعدّلة'] || r['الكمية التعاقدية']), essNum_(r['الفئة']),
      essNum_(r['المنفذ']), dv, essNum_(r['تكلفة الباطن المنفذة']), essNum_(r['الهامش']), pf(r['الهامش %'])]);
  });
  var moneyIn = {}, moneyOut = {}, inflow = 0, costs = 0, withdrawn = {}, wTotal = 0;
  led.forEach(function (x) {
    if (x.contract) { moneyIn[x.contract] = (moneyIn[x.contract] || 0) + x.inn; moneyOut[x.contract] = (moneyOut[x.contract] || 0) + x.out; }
    if (ESS_REV.indexOf(x.kind) >= 0) inflow += x.inn;
    if (x.out && ESS_NOT_COST.indexOf(x.kind) < 0 && !x.to) costs += x.out;
    if (x.kind === 'مسحوبات شريك') { withdrawn[x.party] = (withdrawn[x.party] || 0) + x.out; wTotal += x.out; }
  });
  var by = {}, subDue = 0;
  cts.forEach(function (c) {
    var sub = /^[SP]/.test(c.code), w = works[c.code] || 0, ret = sub ? (c.ret || st.retPct) : c.ret;
    by[c.code] = { code: c.code, sub: sub, works: w, pending: pending[c.code] || 0, paid: moneyOut[c.code] || 0, collected: moneyIn[c.code] || 0, ret: ret,
      retHeld: sub ? w * ret : 0, available: sub ? w * (1 - ret) - (moneyOut[c.code] || 0) : 0 };
    if (sub) subDue += Math.max(0, w - (moneyOut[c.code] || 0));
  });
  var K = essKmap_(ss.getSheetByName(ESS.P.partners));
  var pr = essBlock_(ss.getSheetByName(ESS.P.partners), ['الشريك', 'النسبة']).map(function (r) {
    var code = essPtyCode_(r['الطرف']); return { code: code, name: String(r['الشريك'] || ''), pct: pf(r['النسبة']), est: essNum_(r['نصيبه من الربح المقدّر']), withdrawn: withdrawn[code] || 0 };
  }).filter(function (x) { return x.code; });
  if (!pr.length) {                                   /* احتياطي: قائمة الشركاء الافتراضية في «15 القوائم» */
    try { essSheet_(ss, ESS.P.lists).getRange(ESS.L.partners).getValues().forEach(function (r) { var code = essPtyCode_(r[1]); if (code) pr.push({ code: code, name: String(r[0]), pct: pf(r[2]), est: 0, withdrawn: withdrawn[code] || 0 }); }); } catch (e) { }
  }
  var realized = inflow - costs - subDue, profitEst = essNum_(K.K_PROFIT_BASIS) || p.profit || 0, overhead = st.overheadPct * (p.executed || 0);
  pr.forEach(function (x) { x.allowed = Math.max(0, realized * x.pct * st.capPct - x.withdrawn); x.est = x.est || profitEst * x.pct; });
  return (ESS_FIN[p.code] = { ledger: led, contracts: cts, by: by, items: items, partners: pr,
    fin: { inflow: inflow, costs: costs, subDue: subDue, realized: realized, profitEst: profitEst, overhead: overhead, profitNet: profitEst - overhead, withdrawn: wTotal,
      executed: p.executed || 0, collected: p.collected || 0, cash: p.cash || 0, capPct: st.capPct, retPct: st.retPct, overheadPct: st.overheadPct } });
}

/* قبل السند: سلفة الشريك في حدها؟ الدفعة للمقاول جوه أعماله المعتمدة؟ وعليها طلب دفع معتمد؟ */
function essGuardCash_(p, d) {
  var f = essFin_(p), flags = [], g = {};
  if (d.kind === 'مسحوبات شريك') {
    var pa = f.partners.filter(function (x) { return x.code === essPtyCode_(d.party); })[0];
    g.realized = Math.round(f.fin.realized); g.allowed = pa ? Math.round(pa.allowed) : 0; g.share = pa ? pa.pct : 0; g.withdrawn = pa ? pa.withdrawn : 0;
    if (!pa) flags.push('notPartner');
    if (d.amount > g.allowed) flags.push('overCap');
  }
  if ((d.kind === 'صرف لمقاول باطن' || d.kind === 'صرف لمورد' || d.kind === 'سلفة لمقاول باطن') && d.contract && f.by[d.contract]) {
    var c = f.by[d.contract];
    g.works = Math.round(c.works); g.paid = Math.round(c.paid); g.ret = c.ret; g.available = Math.round(c.available);
    if (d.kind === 'صرف لمقاول باطن' && d.amount > c.available) flags.push('overApproved');
  }
  if (/مقاول باطن/.test(d.kind)) {
    if (!d.pr) flags.push('noPr');
    else {
      var rows = essLogRows_().map(function (r) { return essDocFrom_(r, ''); });
      var req = rows.filter(function (x) { return x.no === d.pr && x.type === 'pr' && x.project === p.code; })[0];
      if (!req || req.status !== 'معتمد' || req.contract !== d.contract) flags.push('badPr');
      else {
        var used = rows.filter(function (x) { return x.type === 'cash' && x.pr === d.pr && x.status !== 'مرفوض'; }).reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0);
        g.prLeft = Math.round(req.amount - used);
        if (d.amount > req.amount - used) flags.push('overPr');
      }
    }
  }
  d.flags = flags; d.guard = g;
}

/* ======================= تقارير المشروع (كشف الحساب، الشركاء، الهوامش، القيمة المكتسبة، الخامات، الملاحظات) ======================= */

function essReports_(me, code, fresh) {
  var p = essProjectById_(me, code), full = essRepCached_(p, fresh);
  var out = JSON.parse(JSON.stringify(full)); out.cached = !!full.cachedAt;
  var f = { executed: full.fin.executed, collected: full.fin.collected };
  if (me.role === 'client') {
    var mine = full.contracts.filter(function (c) { return c[2] === me.party; }).map(function (c) { return c[0]; });
    out.contracts = full.contracts.filter(function (c) { return mine.indexOf(c[0]) >= 0; }).map(function (c) { return c.slice(0, 12).concat([0, 0, c[14], 0, c[16], c[17]]); });
    out.ledger = full.ledger.filter(function (x) { return x[4] === me.party && ESS_REV.indexOf(x[3]) >= 0 || (x[3] === 'مصروف مسترد من العميل' && mine.indexOf(x[5]) >= 0); });
    out.items = full.items.filter(function (i) { return mine.indexOf(i[1]) >= 0; }).map(function (i) { return i.slice(0, 9).concat([0, 0, 0]); });
    out.ipcs = full.ipcs.filter(function (x) { return mine.indexOf(x[1]) >= 0; });
    out.sched = []; out.issues = full.issues.filter(function (x) { return mine.indexOf(x[8]) >= 0 && /^(SNG|RFI)/.test(x[1]); }); out.mats = {}; out.partners = [];
    out.treasury = null; out.subs = null; out.alerts = null; out.fin = f; out.unbilled = []; out.terms = [];
    return out;
  }
  if (['owner', 'admin', 'acc', 'pm'].indexOf(me.role) < 0) { out.partners = []; out.fin = f; out.treasury = null; out.subs = null; out.alerts = null; }
  if (me.role === 'pm') out.partners = [];
  return out;
}

/* التقارير الكاملة بتتحسب مرة وتتحفظ في ملف على Drive، فالفتح بعدها بياخد ثانية مش 20.
   بتتمسح مع أي ترحيل للمشروع (اعتماد)، وبتتجدد لوحدها لو عدّى عليها ساعتين، وكل يوم 5 الصبح (essWarmReports). */
var ESS_REP_TTL = 2 * 3600e3;
function essRepCached_(p, fresh) {
  var pr = PropertiesService.getScriptProperties(), meta = null;
  try { meta = JSON.parse(pr.getProperty('REP_' + p.code) || 'null'); } catch (e) { meta = null; }
  if (!fresh && meta && meta.id && meta.at && meta.v === ESS.VERSION && Date.now() - meta.at < ESS_REP_TTL) {
    try { var o = JSON.parse(DriveApp.getFileById(meta.id).getBlob().getDataAsString()); o.cachedAt = meta.at; return o; } catch (e) { var readErr = String(e); }
  }
  var full = essReportsFull_(p);
  if (readErr) full.cacheErr = 'read: ' + readErr;
  try {
    var txt = JSON.stringify(full), file = null;
    if (meta && meta.id) { try { file = DriveApp.getFileById(meta.id); file.setContent(txt); } catch (e) { file = null; } }
    if (!file) file = essFolder_().createFile('ess-rep-' + p.code + '.json', txt, 'application/json');
    pr.setProperty('REP_' + p.code, JSON.stringify({ id: file.getId(), at: Date.now(), v: ESS.VERSION }));
  } catch (e) { console.warn('rep cache: ' + e); full.cacheErr = (full.cacheErr ? full.cacheErr + ' | ' : '') + 'write: ' + e; }
  return full;
}
function essRepStale_(code) {
  try {
    var pr = PropertiesService.getScriptProperties(), meta = JSON.parse(pr.getProperty('REP_' + code) || 'null');
    if (meta) { meta.at = 0; pr.setProperty('REP_' + code, JSON.stringify(meta)); }
  } catch (e) { }
  delete ESS_FIN[code];
}
function essWarmReports() {
  essProjects_().filter(function (p) { return p.status === 'جارى'; }).forEach(function (p) { try { essRepCached_(p, true); } catch (e) { console.warn(p.code + ': ' + e); } });
}

function essReportsFull_(p) {
  var f = essFin_(p), ss = essFile_(p.id);
  var ipc = function (name, paidCol) {
    var sh = ss.getSheetByName(name); if (!sh) return [];
    return essTable_(sh).filter(function (r) { return r._row <= 107 && /^[CSP]\d+-\d+$/.test(String(r['كود المستخلص'] || '').trim()) && String(r['العقد'] || '').trim(); }).map(function (r) {
      return [String(r['كود المستخلص']).trim(), String(r['العقد']).trim(), essNum_(r['رقم المستخلص']), String(r['النوع'] || ''), essIso_(r['تاريخ التقديم']), essIso_(r['تاريخ الاعتماد']),
        String(r['الحالة'] || ''), essNum_(r['أعمال المستخلص']), essNum_(r['صافى المستخلص']), essNum_(r[paidCol]), essNum_(r['المتبقى']), essNum_(r['تأمين أعمال (تراكمى)'])];
    });
  };
  var sched = [], issues = [];
  var shS = ss.getSheetByName(ESS.P.sched);
  if (shS) sched = essTable_(shS).filter(function (r) { return String(r['حزمة العمل'] || '').trim(); }).map(function (r) {
    return [String(r['الكود'] || ''), String(r['حزمة العمل']), String(r['العقد'] || ''), essNum_(r['القيمة التعاقدية']) || essNum_(r['القيمة التقديرية']), essIso_(r['البداية المخططة']),
      essIso_(r['النهاية المخططة']), essNum_(r['الوزن %']), essNum_(r['الإنجاز الفعلى']), String(r['الموقف'] || '')];
  });
  var shN = ss.getSheetByName(ESS.P.nc);
  if (shN) issues = essTable_(shN).filter(function (r) { return String(r['الموضوع'] || '').trim(); }).map(function (r) {
    return [String(r['الرقم'] || ''), String(r['النوع'] || ''), essIso_(r['التاريخ']), String(r['الموضوع']), String(r['الحالة'] || ''), essIso_(r['مطلوب الرد قبل']),
      essIso_(r['تاريخ الرد / الإغلاق']), String(r['الأولوية'] || ''), String(r['العقد'] || ''), String(r['مرجع (بند / رسم / موقع)'] || ''), essNum_(r['أيام التأخير'])];
  });
  var mats = {}, K = essKmap_(ss.getSheetByName(ESS.P.mats));
  Object.keys(K).forEach(function (k) { if (/^K_(STEEL|CONC|NO_SCALE)/.test(k)) mats[k] = essNum_(K[k]); });
  var led = f.ledger.map(function (x) { return [x.no, x.date, x.acc, x.kind, x.party, x.contract, x.ipc, x.desc, x.inn, x.out, x.to]; });
  var cts = f.contracts.map(function (c) { var b = f.by[c.code] || {}; return [c.code, c.kind, c.party, c.desc, c.value, c.executed, c.ipcApproved, c.ret, c.vat, c.wht, c.adv, c.status, b.works || 0, b.paid || 0, b.collected || 0, b.pending || 0, c.start, c.payDays]; });
  return { ok: true, at: Date.now(), project: p.code, ledger: led, contracts: cts, items: f.items, ipcs: ipc(ESS.P.ipcC, 'المحصّل').concat(ipc(ESS.P.ipcS, 'المدفوع للمقاول')),
    sched: sched, issues: issues, mats: mats, partners: f.partners.map(function (x) { return [x.code, x.name, x.pct, x.est, x.withdrawn, x.allowed]; }), fin: f.fin,
    treasury: essTreasuryFull_(ss), subs: essSubsFull_(ss), alerts: essAlertsFull_(ss), unbilled: essUnbilledAll_(ss),
    terms: f.contracts.map(function (c) { return [c.code, c.retCap, c.advRec, c.penCap]; }) };
}
var ESS_K = function (K, names) { var o = {}; names.forEach(function (n) { var v = K[n]; if (v === undefined || v === '' || v === '–') return; o[n] = typeof v === 'number' ? v : v instanceof Date ? essIso_(v) : String(v).trim(); }); return o; };
/* «42 الخزنة والعهد»: كل حساب وعهدة، والسلف الشخصية، والتدفق الشهري، ومؤشرات النقدية */
function essTreasuryFull_(ss) {
  var sh = ss.getSheetByName(ESS.P.treasury); if (!sh) return null;
  var S = function (v) { return v instanceof Date ? essIso_(v) : String(v == null ? '' : v).trim(); };
  var acc = essBlock_(sh, ['الحساب / العهدة', 'الرصيد']).map(function (r) {
    return [S(r['الحساب / العهدة']), S(r['النوع']), S(r['المسؤول']), essNum_(r['الوارد']), essNum_(r['المنصرف']), essNum_(r['تحويلات داخلة']), essNum_(r['تحويلات خارجة']),
      essNum_(r['الرصيد']), essNum_(r['عدد الحركات']), S(r['آخر حركة']).replace(/\//g, '-'), S(r['الحكم'])];
  });
  var adv = essBlock_(sh, ['الشخص / الطرف', 'القائم']).filter(function (r) { return !/^مفيش/.test(S(r['الشخص / الطرف'])); }).map(function (r) {
    return [S(r['الشخص / الطرف']), essNum_(r['السلف']), essNum_(r['المردود']), essNum_(r['القائم']), S(r['أول سلفة']).replace(/\//g, '-'), essNum_(r['أيام من أول سلفة']), S(r['الحكم'])];
  });
  var months = essBlock_(sh, ['الشهر', 'الوارد', 'المنصرف']).map(function (r) {
    return [S(r['الشهر']).replace(/\//g, '-'), essNum_(r['الوارد']), essNum_(r['المنصرف']), essNum_(r['الرصيد آخر الشهر'])];
  });
  var K = essKmap_(sh);
  return { acc: acc, adv: adv, months: months, k: ESS_K(K, ['K_CASH', 'K_CASH_IN', 'K_CASH_OUT', 'K_BURN', 'K_COVER', 'K_NEG_ACC', 'K_CUSTODY_OVER', 'K_PERS_ADV', 'K_DRAWINGS', 'K_FUND_NET']) };
}
/* «41 حسابات المقاولين»: موقف كل عقد باطن أو أمر توريد */
function essSubsFull_(ss) {
  var sh = ss.getSheetByName(ESS.P.subs); if (!sh) return null;
  var rows = essBlock_(sh, ['العقد — المقاول / المورد', 'الأعمال المعتمدة']).map(function (r) {
    var t = String(r['العقد — المقاول / المورد'] || '').trim(), m = /^([CSP]\d+)\s*—\s*(PTY-\d+)?\s*│?\s*(.*)$/.exec(t);
    return [m ? m[1] : t, m && m[2] ? m[2] : '', m ? m[3].trim() : t, essNum_(r['قيمة العقد']), essNum_(r['الأعمال المعتمدة']), essNum_(r['مطالبات معلّقة']), essNum_(r['فى مستخلصات معتمدة']),
      essNum_(r['المدفوع']), essNum_(r['السلف']), essNum_(r['المحتجز']), essNum_(r['المتبقى على المعتمد']), essNum_(r['الالتزام القائم']), essNum_(r['نسبة الصرف']), String(r['الحكم'] || '').trim()];
  });
  return { rows: rows, k: ESS_K(essKmap_(sh), ['K_SUB_N', 'K_SUB_OVERPAY', 'K_SUB_LATE_N', 'K_CONC_SHARE', 'K_CONC_PARTY', 'K_CASH_AFTER_SUB', 'K_SUB_PREPAY_N']) };
}
/* «44 التنبيهات»: كل تنبيه بحدّه وحالته والإجراء، وsev = 3 إنذار، 2 مراقبة، 1 معلومة، 0 سليم */
function essAlertsFull_(ss) {
  var sh = ss.getSheetByName(ESS.P.alerts); if (!sh) return null;
  var S = function (v) { return v instanceof Date ? essIso_(v) : String(v == null ? '' : v).trim(); };
  var rows = essBlock_(sh, ['المجال', 'التنبيه', 'sev']).map(function (r) {
    return [essNum_(r['#']), S(r['المجال']), S(r['التنبيه']), S(r['value_text']) || S(r['القيمة']), S(r['الحد']), S(r['الحالة']), S(r['الإجراء المطلوب']), S(r['الصفحة']), essNum_(r['sev'])];
  });
  return { rows: rows, k: ESS_K(essKmap_(sh), ['K_HEALTH', 'K_RED', 'K_AMBER', 'K_INFO_N', 'K_AX_PROFIT', 'K_AX_LIQ', 'K_AX_COLL', 'K_AX_SUB', 'K_AX_MAT', 'K_AX_SCHED', 'K_AX_GOV']) };
}

/* ======================= المستخدمون (مدير المنظومة) ======================= */

function essUsers_(me) {
  if (me.role !== 'admin' && me.role !== 'owner') throw essErr_('forbidden', 'جدول المستخدمين لمدير المنظومة والمدير بس.');
  var C = ESS.UC;
  var users = essRows_(essMasterSheet_(ESS.M.users), ESS.LOG_FIRST, C.n).filter(function (r) { return String(r.v[0]).trim(); }).map(function (r) {
    var v = r.v; return { row: r.row, email: String(v[0]).toLowerCase().trim(), name: String(v[C.name - 1] || ''), role: ESS.ROLE[String(v[C.role - 1]).trim()] || '',
      projects: String(v[C.projects - 1] || ''), active: !/^لا/.test(String(v[C.active - 1]).trim()), notes: String(v[C.notes - 1] || '') };
  });
  return { ok: true, users: users, projects: essProjects_().map(function (p) { return [p.code, p.name]; }), canEdit: me.role === 'admin' };
}
function essUserSave_(me, u) {
  if (me.role !== 'admin') throw essErr_('forbidden', 'الإضافة والتعديل لمدير المنظومة بس.');
  var email = String(u.email || '').toLowerCase().trim(), role = String(u.role || ''), name = String(u.name || '').trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw essErr_('invalid', 'الإيميل غلط.');
  if (!ESS.ROLE_NAME[role]) throw essErr_('invalid', 'اختار الدور.');
  if (!name) throw essErr_('invalid', 'اكتب الاسم.');
  var codes = essProjects_().map(function (p) { return p.code; });
  var pr = String(u.projects || '').trim() || 'الكل';
  if (pr !== 'الكل') pr.split(/[،,\s]+/).filter(String).forEach(function (c) { if (codes.indexOf(c) < 0) throw essErr_('invalid', 'المشروع ' + c + ' مش في «13 المشاريع».'); });
  var notes = String(u.notes || '').trim();
  if (role === 'client') {
    if (pr === 'الكل') throw essErr_('invalid', 'العميل لازم يتحدد له مشروعه.');
    var pm = /PTY-\d+/.exec(String(u.party || '') + ' ' + notes);
    if (!pm) throw essErr_('invalid', 'اختار طرف العميل من «12 الأطراف».');
    if (notes.indexOf(pm[0]) < 0) notes = (pm[0] + ' ' + notes).trim();
  }
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var sh = essMasterSheet_(ESS.M.users), C = ESS.UC, rows = essRows_(sh, ESS.LOG_FIRST, C.n);
    var hit = rows.filter(function (r) { return String(r.v[0]).toLowerCase().trim() === email; })[0];
    var active = u.active === false ? 'لا' : 'نعم';
    if (email === me.email && (role !== 'admin' || active === 'لا')) throw essErr_('invalid', 'ما ينفعش تشيل صلاحية مدير المنظومة من نفسك.');
    var row = hit ? hit.row : Math.max(sh.getLastRow() + 1, ESS.LOG_FIRST);
    sh.getRange(row, 1, 1, C.n).setValues([[email, name, ESS.ROLE_NAME[role], pr, active, notes || (hit ? '' : 'مضاف من التطبيق — ' + me.name)]]);
    return { ok: true, row: row, added: !hit };
  } finally { lock.releaseLock(); }
}

/* إيميل لصاحب المهمة (لو الصلاحية متاحة) */
function essTaskMail_(p, d, me, no) {
  try {
    var st = essSettings_();
    MailApp.sendEmail({ to: d.to, subject: 'مهمة جديدة من ' + me.name + ' — ' + p.code, name: 'تطبيق ESS',
      htmlBody: '<div dir="rtl" style="font-family:Tahoma,Arial;font-size:14px"><p>' + me.name + ' كلّفك بمهمة على <b>' + p.code + ' ' + (p.name || '') + '</b>:</p>' +
        '<p style="font-size:16px"><b>' + d.title + '</b></p>' + (d.notes ? '<p>' + d.notes + '</p>' : '') + (d.due ? '<p>المطلوب قبل: ' + d.due + '</p>' : '') +
        '<p>افتح التطبيق وقفّلها من «صندوق الاعتماد» لما تخلص: ' + st.appUrl + '</p><p style="color:#888">رقمها ' + no + '</p></div>' });
  } catch (e) { console.warn('task mail: ' + e); }
}


/* ======================= المستخلصات (المرحلة 2) =======================
   المستخلص في v3 = رقم بيتكتب على سطور الحصر المعتمد («رقم المستخلص» في 20، و«رقم مستخلص الباطن» في 21) + سطر رأس في «30» أو «33».
   الأعمال والخصومات والصافي بتحسبها معادلات الورقة نفسها من الحصر وشروط «11 العقود»، فالسكريبت بيكتب المدخلات بس.
   الدفعات منفصلة عن المستخلص: بتتسجل على العقد «تحت الحساب»، والورقة بتوزعها. */
function essIpcSpec_(contract) {
  return /^[SP]/.test(contract) ? { sub: true, qs: ESS.P.sq, col: 'رقم مستخلص الباطن', item: 'كود بند الباطن', qty: 'الكمية', val: 'القيمة المعتمدة', reg: ESS.P.ipcS, view: '34 مستخلص الباطن' }
    : { sub: false, qs: ESS.P.qs, col: 'رقم المستخلص', item: 'كود البند', qty: 'الكمية المحتسبة', val: 'القيمة', reg: ESS.P.ipcC, view: '31 المستخلص' };
}
/* سطور الحصر المعتمد اللي لسه ما دخلتش مستخلص */
function essUnbilled_(ss, contract, to) {
  var s = essIpcSpec_(contract), sh = ss.getSheetByName(s.qs); if (!sh) return [];
  return essTable_(sh).filter(function (r) {
    return String(r['العقد'] || '').trim() === contract && String(r['الحالة'] || '').trim() === 'معتمد' && String(r[s.col] === undefined ? '' : r[s.col]).trim() === '' &&
      (!to || essIso_(r['التاريخ']) <= to) && essNum_(r[s.val]);
  }).map(function (r) { return { row: r._row, code: String(r['الكود'] || ''), date: essIso_(r['التاريخ']), item: String(r[s.item] || ''), desc: String(r['البيان'] || ''), qty: essNum_(r[s.qty]), value: essNum_(r[s.val]) }; });
}
function essUnbilledAll_(ss) {
  var out = [];
  [ESS.P.qs, ESS.P.sq].forEach(function (name) {
    var sub = name === ESS.P.sq, sh = ss.getSheetByName(name); if (!sh) return;
    var s = essIpcSpec_(sub ? 'S' : 'C');
    essTable_(sh).forEach(function (r) {
      var c = String(r['العقد'] || '').trim();
      if (!c || String(r['الحالة'] || '').trim() !== 'معتمد' || String(r[s.col] === undefined ? '' : r[s.col]).trim() !== '' || !essNum_(r[s.val])) return;
      out.push([c, String(r['الكود'] || ''), essIso_(r['التاريخ']), String(r[s.item] || ''), String(r['البيان'] || ''), essNum_(r[s.qty]), essNum_(r[s.val])]);
    });
  });
  return out;
}
function essIpcRegRows_(sh) {
  var h = essHeaders_(sh);
  return essTable_(sh).filter(function (r) { return r._row <= 107 && /^[CSP]\d+$/.test(String(r['العقد'] || '').trim()) && essNum_(r['رقم المستخلص']); }).map(function (r) {
    return { row: r._row, code: String(r['كود المستخلص'] || '').trim(), contract: String(r['العقد']).trim(), n: essNum_(r['رقم المستخلص']), status: String(r['الحالة'] || '').trim() };
  });
}
function essPostIpc_(p, d, approver) {
  var ss = essFile_(p.id), s = essIpcSpec_(d.contract), reg = essSheet_(ss, s.reg), qs = essSheet_(ss, s.qs);
  var rows = essUnbilled_(ss, d.contract, d.to);
  if (!rows.length) throw essErr_('invalid', 'مفيش حصر معتمد على ' + d.contract + ' من غير مستخلص لحد ' + d.to + '. ممكن يكون اتعمل مستخلص عليه قبل كده.');
  var have = essIpcRegRows_(reg).filter(function (x) { return x.contract === d.contract; });
  var n = have.reduce(function (m, x) { return Math.max(m, x.n); }, 0) + 1, code = d.contract + '-' + ('0' + n).slice(-2);
  var h = essHeaders_(reg), qh = essHeaders_(qs);
  if (!qh.col[s.col] || qh.formula[s.col]) throw essErr_('sheet_changed', 'عمود «' + s.col + '» في «' + s.qs + '» مش مكانه أو بقى معادلة.');
  ['العقد', 'رقم المستخلص', 'النوع', 'تاريخ التقديم', 'الحالة'].forEach(function (k) { if (!h.col[k] || h.formula[k]) throw essErr_('sheet_changed', 'عمود «' + k + '» في «' + s.reg + '» مش مكانه.'); });
  /* أول صف فاضي في «العقد» */
  var cc = h.col['العقد'], vals = reg.getRange(ESS.FIRST, cc, reg.getMaxRows() - ESS.FIRST + 1, 1).getValues(), row = 0;
  for (var i = 0; i < vals.length && !row; i++) if (vals[i][0] === '' || vals[i][0] === null) row = ESS.FIRST + i;
  if (!row || row > 107) throw essErr_('sheet_full', '«' + s.reg + '» اتملت (100 مستخلص). كلّم مدير المنظومة.');
  var put = { 'العقد': d.contract, 'رقم المستخلص': n, 'النوع': d.kind || 'جارى', 'تاريخ التقديم': essToDate_(d.date), 'تاريخ الاعتماد': s.sub ? essToDate_(essToday_()) : '',
    'الحالة': s.sub ? 'معتمد' : 'مقدَّم', 'غرامات المستخلص': d.penalty || '', 'خصومات أخرى': d.otherDed || '', 'بيان الخصومات': d.dedNote || '',
    'ملاحظات': ['من التطبيق — اعتمده ' + approver.name, d.notes || ''].filter(String).join(' — ') };
  if (!s.sub && d.clientDoc) put['قيمة مستند العميل'] = d.clientDoc;
  var wrote = [], stamped = [];
  try {
    Object.keys(put).forEach(function (k) { if (!h.col[k] || h.formula[k] || put[k] === '' || put[k] === null) return; reg.getRange(row, h.col[k]).setValue(put[k]); wrote.push(h.col[k]); });
    rows.forEach(function (r) { qs.getRange(r.row, qh.col[s.col]).setValue(n); stamped.push(r.row); });
    SpreadsheetApp.flush();
    var got = String(reg.getRange(row, h.keyCol).getDisplayValue() || '').trim();
    if (/^#/.test(got) || /^#/.test(String(reg.getRange(ESS.FIRST, h.col['الأعمال التراكمية'] || h.keyCol).getDisplayValue()))) throw essErr_('sheet_broken', 'الكتابة كسرت معادلة في «' + s.reg + '»؛ اتلغت.');
    d.ipcCode = got || code; d.ipcRows = rows.length; d.ipcGross = rows.reduce(function (a, r) { return a + r.value; }, 0);
    return { id: got || code, row: row, sheet: s.reg };
  } catch (err) {
    wrote.forEach(function (c) { try { reg.getRange(row, c).setValue(''); } catch (e) { } });
    stamped.forEach(function (r) { try { qs.getRange(r, qh.col[s.col]).setValue(''); } catch (e) { } });
    throw err;
  }
}
/* اعتماد العميل للمستخلص، أو إلغاؤه (آخر مستخلص بس، والحصر بتاعه يرجع من غير رقم) */
function essIpcSet_(me, b) {
  if (['acc', 'owner', 'admin'].indexOf(me.role) < 0) throw essErr_('forbidden', 'تسجيل اعتماد المستخلص للمحاسب والمدير.');
  var p = essProjectById_(me, String(b.project || '')), code = String(b.code || '').trim(), st = String(b.status || '');
  if (['معتمد', 'ملغى'].indexOf(st) < 0) throw essErr_('invalid', 'الحالة لازم معتمد أو ملغى.');
  var m = /^([CSP]\d+)-(\d+)$/.exec(code); if (!m) throw essErr_('invalid', 'كود المستخلص غلط.');
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var ss = essFile_(p.id), s = essIpcSpec_(m[1]), reg = essSheet_(ss, s.reg), h = essHeaders_(reg);
    var all = essIpcRegRows_(reg).filter(function (x) { return x.contract === m[1]; }), x = all.filter(function (y) { return y.code === code; })[0];
    if (!x) throw essErr_('not_found', 'المستخلص ' + code + ' مش في «' + s.reg + '».');
    if (x.status === 'ملغى') throw essErr_('decided', 'المستخلص ده ملغى.');
    var note = String(reg.getRange(x.row, h.col['ملاحظات']).getValue() || '');
    if (st === 'معتمد') {
      var ad = /^\d{4}-\d{2}-\d{2}$/.test(String(b.date || '')) ? b.date : essToday_();
      if (ad > essToday_()) throw essErr_('invalid', 'تاريخ الاعتماد ما ينفعش بعد النهارده.');
      reg.getRange(x.row, h.col['الحالة']).setValue('معتمد');
      reg.getRange(x.row, h.col['تاريخ الاعتماد']).setValue(essToDate_(ad));
      if (b.clientDoc && h.col['قيمة مستند العميل']) reg.getRange(x.row, h.col['قيمة مستند العميل']).setValue(Number(b.clientDoc));
      if (b.penalty != null && b.penalty !== '' && h.col['غرامات المستخلص']) reg.getRange(x.row, h.col['غرامات المستخلص']).setValue(Number(b.penalty) || '');
      reg.getRange(x.row, h.col['ملاحظات']).setValue((note ? note + ' — ' : '') + 'اعتماد العميل ' + ad + ' سجّله ' + me.name);
    } else {
      var later = all.filter(function (y) { return y.n > x.n && y.status !== 'ملغى'; });
      if (later.length) throw essErr_('invalid', 'فيه مستخلص بعده (' + later[0].code + ')؛ الإلغاء للأخير بس.');
      var qs = essSheet_(ss, s.qs), qh = essHeaders_(qs);
      essTable_(qs).forEach(function (r) { if (String(r['العقد'] || '').trim() === m[1] && essNum_(r[s.col]) === x.n) qs.getRange(r._row, qh.col[s.col]).setValue(''); });
      reg.getRange(x.row, h.col['الحالة']).setValue('ملغى');
      reg.getRange(x.row, h.col['ملاحظات']).setValue((note ? note + ' — ' : '') + 'ألغاه ' + me.name + ' ' + essToday_() + (b.reason ? ': ' + b.reason : ''));
    }
    SpreadsheetApp.flush();
    essRepStale_(p.code);
    return { ok: true, code: code, status: st };
  } finally { lock.releaseLock(); }
}
/* PDF المستخلص من «31 المستخلص» أو «34 مستخلص الباطن» بنفس تنسيق الشيت */
function essIpcPdf_(me, b) {
  var p = essProjectById_(me, String(b.project || '')), code = String(b.code || '').trim(), m = /^([CSP]\d+)-(\d+)$/.exec(code);
  if (!m) throw essErr_('invalid', 'كود المستخلص غلط.');
  if (me.role === 'client') { var mine = essFin_(p).contracts.filter(function (c) { return c.party === me.party; }).map(function (c) { return c.code; }); if (mine.indexOf(m[1]) < 0) throw essErr_('forbidden', 'المستخلص ده مش على عقودك.'); }
  else if (['pm', 'acc', 'owner', 'admin'].indexOf(me.role) < 0) throw essErr_('forbidden', 'الطباعة للمكتب.');
  var lock = LockService.getScriptLock(), keep = null; lock.waitLock(30000);
  try {
    var ss = essFile_(p.id), s = essIpcSpec_(m[1]), sh = essSheet_(ss, s.view);
    keep = [sh, sh.getRange('D5').getValue(), sh.getRange('G5').getValue()];
    sh.getRange('D5').setValue(m[1]); sh.getRange('G5').setValue(Number(m[2]));
    SpreadsheetApp.flush();
    var msg = String(sh.getRange('H5').getDisplayValue() || '');
    if (/مش متسجل/.test(msg)) throw essErr_('not_found', msg.replace(/^⚠\s*/, ''));
    var n = sh.getRange('P15:P430').getValues().filter(function (r) { return String(r[0]).trim(); }).length;
    var url = 'https://docs.google.com/spreadsheets/d/' + ss.getId() + '/export?format=pdf&size=A4&fitw=true&gridlines=false&printtitle=false&sheetnames=false&pagenum=CENTER&fzr=false&horizontal_alignment=CENTER&portrait=false&gid=' + sh.getSheetId() + '&range=B6%3AO' + (14 + n);
    var r = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw essErr_('server', 'جوجل ما رجّعتش الـ PDF (' + r.getResponseCode() + '). جرّب تاني بعد دقيقة.');
    return { ok: true, name: p.code + ' ' + code + '.pdf', data: Utilities.base64Encode(r.getBlob().getBytes()), check: msg };
  } finally {
    try { if (keep) { keep[0].getRange('D5').setValue(keep[1]); keep[0].getRange('G5').setValue(keep[2]); } } catch (e) { }
    lock.releaseLock();
  }
}

/* ======================= أوراق المشروع (المرحلة 3) =======================
   الورق الرسمي للمشروع: اللوحات المعتمدة، والنسخ الموقّعة من المستخلصات، ومستندات العقود، وخطابات الضمان.
   الملفات بتتحفظ في فولدر «📎 أوراق المشروع» جنب ملف المشروع على Drive (خاص، والتطبيق بيوصلها عن طريق السكريبت بس)،
   وكل ملف ليه سطر في ورقة «66 أوراق المشروع» في ملف المشروع: بتتعمل لوحدها مع أول ورقة. */
var ESS_PAP = {
  sheet: '66 أوراق المشروع',
  cols: ['الكود', 'النوع', 'التصنيف', 'الرقم / المرجع', 'العنوان', 'المراجعة', 'التاريخ', 'الحالة', 'المقياس', 'اعتمدها', 'العقد', 'المستخلص', 'القيمة',
    'القيمة المعتمدة', 'الفرق', 'سبب الفرق', 'تاريخ الانتهاء', 'الصفحات', 'البنود المرتبطة', 'الملف', 'File ID', 'رفعها', 'تاريخ الرفع', 'ملاحظات'],
  types: { dwg: 'لوحة', ipc: 'مستخلص معتمد', doc: 'مستند عقد', grt: 'خطاب ضمان' },
  folders: { dwg: 'اللوحات المعتمدة', ipc: 'المستخلصات المعتمدة', doc: 'العقود ومرفقاتها', grt: 'خطابات الضمان' },
  cats: { dwg: ['معمارى', 'إنشائى', 'واجهات', 'كهرباء', 'صحى', 'تكييف', 'لاندسكيب', 'أخرى'],
    doc: ['العقد الموقّع', 'المقايسة التعاقدية', 'المواصفات الفنية', 'محضر تسليم الموقع', 'ملحق عقد', 'أخرى'],
    grt: ['ضمان دفعة مقدمة', 'ضمان حسن تنفيذ', 'ضمان ابتدائى', 'أخرى'] },
  dwgStatus: ['للتنفيذ', 'بملاحظات', 'للعلم', 'ملغاة'],
  reasons: ['خصم كميات', 'فرق فئات', 'استقطاعات', 'سبب تانى'],
  maxBytes: 25 * 1024 * 1024
};
function essPapRole_(me, kind) {
  if (me.role === 'client') return false;
  if (me.role === 'site') return kind === 'dwg';
  return true;
}
function essPapSheet_(ss, create) {
  var sh = ss.getSheetByName(ESS_PAP.sheet);
  if (sh || !create) return sh;
  sh = ss.insertSheet(ESS_PAP.sheet, ss.getNumSheets());
  sh.setRightToLeft(true);
  var n = ESS_PAP.cols.length;
  sh.getRange(1, 2).setValue('ايجيبت سمارت سوليوشن للمقاولات والتوريدات   │   Egypt Smart Solution – ESS').setFontWeight('bold').setFontColor('#C9A227');
  sh.getRange(1, 1, 2, n + 1).setBackground('#151515');
  sh.getRange(2, 2).setValue('📎  66  │  أوراق المشروع').setFontWeight('bold').setFontSize(14).setFontColor('#FFFFFF');
  sh.getRange(3, 2).setValue('اللوحات المعتمدة والنسخ الموقّعة من المستخلصات ومستندات العقود وخطابات الضمان — كل سطر بيتكتب من التطبيق مع رفع الملف، والملف نفسه فى فولدر «📎 أوراق المشروع» جنب الملف ده').setFontColor('#555555');
  sh.getRange(5, 2).setValue('لو عايز تصحّح بيان، صحّحه فى السطر هنا. ما تمسحش «الكود» ولا «File ID».').setFontColor('#8A6D0B');
  sh.getRange(ESS.HEAD, 2, 1, n).setValues([ESS_PAP.cols]).setFontWeight('bold').setBackground('#151515').setFontColor('#C9A227').setWrap(true);
  sh.setFrozenRows(ESS.HEAD);
  sh.setColumnWidth(1, 18);
  [80, 110, 110, 100, 220, 70, 90, 90, 70, 120, 70, 80, 110, 110, 100, 110, 90, 60, 140, 120, 60, 130, 90, 200].forEach(function (w, i) { sh.setColumnWidth(i + 2, w); });
  try { sh.protect().setDescription('أوراق المشروع — التطبيق بيكتب هنا').setWarningOnly(true); } catch (e) { }
  SpreadsheetApp.flush();
  ESS_HDR = {};
  return sh;
}
function essPapRows_(ss) {
  var sh = essPapSheet_(ss, false); if (!sh) return [];
  return essTable_(sh).filter(function (r) { return /^PAP-\d+$/.test(String(r['الكود'] || '').trim()); }).map(function (r) {
    var kind = ''; Object.keys(ESS_PAP.types).forEach(function (k) { if (ESS_PAP.types[k] === String(r['النوع'] || '').trim()) kind = k; });
    var num = function (k) { return r[k] === '' || r[k] === null || r[k] === undefined ? null : essNum_(r[k]); };
    return { code: String(r['الكود']).trim(), kind: kind, cat: String(r['التصنيف'] || ''), ref: String(r['الرقم / المرجع'] || '').trim(), title: String(r['العنوان'] || ''),
      rev: num('المراجعة'), date: essIso_(r['التاريخ']), status: String(r['الحالة'] || ''), scale: String(r['المقياس'] || ''), by: String(r['اعتمدها'] || ''),
      contract: String(r['العقد'] || '').trim(), ipc: String(r['المستخلص'] || '').trim(), value: num('القيمة'), approved: num('القيمة المعتمدة'), diff: num('الفرق'),
      reason: String(r['سبب الفرق'] || ''), expiry: essIso_(r['تاريخ الانتهاء']), pages: num('الصفحات'), items: String(r['البنود المرتبطة'] || ''),
      file: String(r['File ID'] || '').trim(), upBy: String(r['رفعها'] || ''), upAt: essIso_(r['تاريخ الرفع']), notes: String(r['ملاحظات'] || ''), row: r._row };
  }).filter(function (x) { return x.kind; });
}
/* فولدر أوراق المشروع جنب ملف المشروع، وجواه فولدر لكل نوع */
function essPapFolder_(p, kind) {
  var props = PropertiesService.getScriptProperties(), key = 'PAP_' + p.code, id = props.getProperty(key), root = null;
  if (id) try { root = DriveApp.getFolderById(id); if (root.isTrashed()) root = null; } catch (e) { root = null; }
  if (!root) {
    var parent = null;
    try { var it = DriveApp.getFileById(p.id).getParents(); if (it.hasNext()) parent = it.next(); } catch (e) { }
    if (!parent) parent = essFolder_();
    root = parent.createFolder('📎 أوراق المشروع — ' + p.code);
    props.setProperty(key, root.getId());
  }
  var name = ESS_PAP.folders[kind], it2 = root.getFoldersByName(name);
  return it2.hasNext() ? it2.next() : root.createFolder(name);
}
/* بيانات العقود والمشروع اللي شاشة «العقد ومرفقاته» محتاجاها */
function essPapContext_(p, ss) {
  var kv = {};
  try {
    var d = ss.getSheetByName(ESS.P.data);
    if (d) d.getRange(1, 1, Math.min(d.getLastRow(), 120), 8).getValues().forEach(function (r) {
      for (var j = 0; j < r.length; j++) if (/^P_[A-Z_]+$/.test(String(r[j]))) { kv[String(r[j])] = r[3]; break; }
    });
  } catch (e) { }
  var cts = essTable_(essSheet_(ss, ESS.P.contracts)).filter(function (r) { return /^[CSP]\d/.test(String(r['كود العقد'] || '').trim()); }).map(function (r) {
    return [String(r['كود العقد']).trim(), String(r['النوع'] || ''), String(r['الطرف'] || ''), String(r['الوصف / نطاق الأعمال'] || ''), essIso_(r['تاريخ التوقيع']), essIso_(r['تاريخ البدء']),
      essNum_(r['المدة (يوم)']), essIso_(r['الانتهاء المخطط']), String(r['الحالة'] || ''), essNum_(r['قيمة العقد']), essNum_(r['الدفعة المقدمة']), String(r['تأمين أعمال %'] || '')];
  });
  var boqN = 0; try { boqN = essTable_(essSheet_(ss, ESS.P.boq)).filter(function (r) { return /^C\d+-/.test(String(r['كود البند'] || '')); }).length; } catch (e) { }
  return { contracts: cts, boqN: boqN,
    proj: { contractDate: essIso_(kv.P_CONTRACT_DATE), start: essIso_(kv.P_START), duration: essNum_(kv.P_DURATION), finish: essIso_(kv.P_FINISH_PLAN), finishRev: essIso_(kv.P_FINISH_REV),
      consultant: String(kv.P_CONSULTANT || ''), client: String(kv.P_CLIENT || '') } };
}
function essPapers_(me, b) {
  var p = essProjectById_(me, String(b.project || ''));
  if (me.role === 'client') throw essErr_('forbidden', 'أوراق المشروع للفريق.');
  var ss = essFile_(p.id), rows = essPapRows_(ss);
  if (me.role === 'site') rows = rows.filter(function (x) { return x.kind === 'dwg'; });
  var out = { ok: true, at: Date.now(), project: p.code, rows: rows, sheet: !!essPapSheet_(ss, false), lists: { cats: ESS_PAP.cats, dwgStatus: ESS_PAP.dwgStatus, reasons: ESS_PAP.reasons } };
  if (me.role !== 'site') { var c = essPapContext_(p, ss); out.contracts = c.contracts; out.boqN = c.boqN; out.proj = c.proj; }
  return out;
}
/* رفع ورقة: الملف PDF (أو صور اتجمعت PDF على الموبايل) + سطر في «66» */
function essPaperAdd_(me, b) {
  var p = essProjectById_(me, String(b.project || '')), x = b.paper || {}, f = b.file || {};
  var kind = String(x.kind || '');
  if (!ESS_PAP.types[kind]) throw essErr_('invalid', 'نوع الورقة غلط.');
  if (['pm', 'acc', 'owner', 'admin'].indexOf(me.role) < 0) throw essErr_('forbidden', 'رفع الأوراق لمدير المشروع والمحاسب والمدير.');
  if (me.role === 'acc' && kind === 'dwg') throw essErr_('forbidden', 'رفع اللوحات لمدير المشروع والمدير.');
  var m = /^data:(application\/pdf|image\/(?:jpeg|png));base64,(.+)$/.exec(String(f.data || ''));
  if (!m) throw essErr_('invalid', 'الملف لازم PDF أو صورة.');
  var bytes = Utilities.base64Decode(m[2]);
  if (bytes.length > ESS_PAP.maxBytes) throw essErr_('invalid', 'الملف أكبر من 25 ميجا. صغّره أو قسّمه.');
  var t = function (v, n) { return String(v == null ? '' : v).trim().slice(0, n || 200); };
  var day = function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : ''; };
  var nb = function (v) { var s = String(v == null ? '' : v).replace(/[,\s]/g, ''); return s === '' ? null : (isNaN(Number(s)) ? NaN : Number(s)); };
  var ss = essFile_(p.id), row = { kind: kind };
  if (kind === 'dwg') {
    row.cat = t(x.cat, 40); row.ref = t(x.ref, 40).toUpperCase(); row.title = t(x.title); row.rev = Math.max(0, Math.round(Number(x.rev) || 0)); row.date = day(x.date);
    row.status = ESS_PAP.dwgStatus.indexOf(x.status) >= 0 ? x.status : 'للتنفيذ'; row.scale = t(x.scale, 30); row.by = t(x.by, 80); row.items = t(x.items, 400);
    if (!row.ref || !row.title || !row.date) throw essErr_('invalid', 'رقم اللوحة والعنوان وتاريخ الاعتماد مطلوبين.');
    if (ESS_PAP.cats.dwg.indexOf(row.cat) < 0) row.cat = 'أخرى';
    var same = essPapRows_(ss).filter(function (y) { return y.kind === 'dwg' && y.ref === row.ref && y.rev === row.rev; });
    if (same.length) throw essErr_('invalid', 'اللوحة ' + row.ref + ' Rev ' + row.rev + ' مرفوعة قبل كده (' + same[0].code + '). ارفعها كمراجعة جديدة.');
  } else if (kind === 'ipc') {
    row.ipc = t(x.ipc, 20); var mm = /^([CSP]\d+)-(\d+)$/.exec(row.ipc);
    if (!mm) throw essErr_('invalid', 'اختار المستخلص.');
    row.contract = mm[1]; row.approved = nb(x.approved); row.date = day(x.date); row.reason = t(x.reason, 200);
    if (!(row.approved >= 0) || !row.date) throw essErr_('invalid', 'القيمة المعتمدة وتاريخ الاعتماد مطلوبين.');
    var s = essIpcSpec_(mm[1]), reg = essSheet_(ss, s.reg), ipcRow = essTable_(reg).filter(function (r) { return r._row <= 107 && String(r['كود المستخلص'] || '').trim() === row.ipc; })[0];
    if (!ipcRow) throw essErr_('not_found', 'المستخلص ' + row.ipc + ' مش في «' + s.reg + '».');
    row.value = essNum_(ipcRow['صافى المستخلص']); row.diff = Math.round((row.approved - row.value) * 100) / 100;
    if (Math.abs(row.diff) >= 1 && !row.reason) throw essErr_('invalid', 'فيه فرق ' + row.diff + ' بين المقدَّم والمعتمد. اختار سبب الفرق.');
    row.title = 'مستخلص ' + row.ipc + ' — النسخة المعتمدة'; row.ref = row.ipc;
  } else if (kind === 'doc') {
    row.contract = t(x.contract, 20); row.cat = ESS_PAP.cats.doc.indexOf(x.cat) >= 0 ? x.cat : 'أخرى'; row.title = t(x.title) || row.cat; row.date = day(x.date); row.ref = t(x.ref, 60);
    if (!row.contract) throw essErr_('invalid', 'اختار العقد.');
  } else {
    row.contract = t(x.contract, 20); row.cat = ESS_PAP.cats.grt.indexOf(x.cat) >= 0 ? x.cat : 'أخرى'; row.ref = t(x.ref, 80); row.value = nb(x.value); row.date = day(x.date); row.expiry = day(x.expiry);
    row.title = row.cat + (row.ref ? ' — ' + row.ref : '');
    if (!row.contract || !(row.value > 0) || !row.expiry) throw essErr_('invalid', 'العقد وقيمة الضمان وتاريخ الانتهاء مطلوبين.');
  }
  row.pages = Math.max(0, Math.round(Number(x.pages) || 0)) || null; row.notes = t(x.notes, 400);
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  var file = null;
  try {
    var sh = essPapSheet_(ss, true), h = essHeaders_(sh);
    ESS_PAP.cols.forEach(function (c) { if (!h.col[c]) throw essErr_('sheet_changed', 'عمود «' + c + '» مش موجود في «' + ESS_PAP.sheet + '».'); });
    var all = essPapRows_(ss), n = all.reduce(function (mx, y) { return Math.max(mx, Number(y.code.split('-')[1]) || 0); }, 0) + 1, code = 'PAP-' + ('00' + n).slice(-3);
    var ext = m[1] === 'application/pdf' ? '.pdf' : m[1] === 'image/png' ? '.png' : '.jpg';
    var nm = (kind === 'dwg' ? row.ref + ' Rev' + row.rev + ' — ' + row.title : kind === 'ipc' ? row.ipc + ' معتمد ' + row.date : row.contract + ' — ' + row.title).replace(/[\\\/:*?"<>|]/g, '-').slice(0, 120);
    file = essPapFolder_(p, kind).createFile(Utilities.newBlob(bytes, m[1], nm + ext));
    var vals = { 'الكود': code, 'النوع': ESS_PAP.types[kind], 'التصنيف': row.cat || '', 'الرقم / المرجع': row.ref || '', 'العنوان': row.title || '', 'المراجعة': kind === 'dwg' ? row.rev : '',
      'التاريخ': row.date ? essToDate_(row.date) : '', 'الحالة': row.status || (kind === 'ipc' ? 'معتمد' : ''), 'المقياس': row.scale || '', 'اعتمدها': row.by || '', 'العقد': row.contract || '',
      'المستخلص': row.ipc || '', 'القيمة': row.value == null ? '' : row.value, 'القيمة المعتمدة': row.approved == null ? '' : row.approved, 'الفرق': row.diff == null ? '' : row.diff,
      'سبب الفرق': row.reason || '', 'تاريخ الانتهاء': row.expiry ? essToDate_(row.expiry) : '', 'الصفحات': row.pages || '', 'البنود المرتبطة': row.items || '',
      'الملف': '=HYPERLINK("' + file.getUrl() + '","📎 افتح")', 'File ID': file.getId(), 'رفعها': me.name, 'تاريخ الرفع': essToDate_(essToday_()), 'ملاحظات': row.notes || '' };
    var at = Math.max(sh.getLastRow() + 1, ESS.FIRST), line = [];
    for (var c = 1; c <= h.width; c++) line.push('');
    Object.keys(vals).forEach(function (k) { line[h.col[k] - 1] = vals[k]; });
    sh.getRange(at, 1, 1, h.width).setValues([line]);
    /* النسخة المعتمدة من مستخلص العميل: قيمتها بتتكتب في «قيمة مستند العميل» لو الخانة فاضية */
    if (kind === 'ipc' && !/^[SP]/.test(row.contract)) {
      try {
        var rg = essSheet_(ss, ESS.P.ipcC), rh = essHeaders_(rg), rr = essIpcRegRows_(rg).filter(function (y) { return y.code === row.ipc; })[0];
        if (rr && rh.col['قيمة مستند العميل'] && !rh.formula['قيمة مستند العميل'] && String(rg.getRange(rr.row, rh.col['قيمة مستند العميل']).getValue()) === '') rg.getRange(rr.row, rh.col['قيمة مستند العميل']).setValue(row.approved);
      } catch (e) { }
      essRepStale_(p.code);
    }
    SpreadsheetApp.flush();
    var back = essPapRows_(ss).filter(function (y) { return y.code === code; })[0];
    return { ok: true, paper: back, code: code };
  } catch (err) {
    if (file) try { file.setTrashed(true); } catch (e) { }
    throw err;
  } finally { lock.releaseLock(); }
}
/* تعديل حالة لوحة (ملغاة / للتنفيذ / بملاحظات) */
function essPaperSet_(me, b) {
  if (['pm', 'owner', 'admin'].indexOf(me.role) < 0) throw essErr_('forbidden', 'تعديل الأوراق لمدير المشروع والمدير.');
  var p = essProjectById_(me, String(b.project || '')), ss = essFile_(p.id), sh = essPapSheet_(ss, false);
  if (!sh) throw essErr_('not_found', 'مفيش أوراق مرفوعة.');
  var x = essPapRows_(ss).filter(function (y) { return y.code === String(b.code || ''); })[0];
  if (!x) throw essErr_('not_found', 'الورقة مش موجودة.');
  var h = essHeaders_(sh), st = String(b.status || '');
  if (x.kind !== 'dwg' || ESS_PAP.dwgStatus.indexOf(st) < 0) throw essErr_('invalid', 'الحالة غلط.');
  sh.getRange(x.row, h.col['الحالة']).setValue(st);
  if (b.note) sh.getRange(x.row, h.col['ملاحظات']).setValue((x.notes ? x.notes + ' — ' : '') + String(b.note).slice(0, 200) + ' (' + me.name + ' ' + essToday_() + ')');
  return { ok: true };
}
/* الملف نفسه للعرض أو للحفظ على الجهاز */
function essPaperFile_(me, b) {
  var p = essProjectById_(me, String(b.project || '')), ss = essFile_(p.id);
  var x = essPapRows_(ss).filter(function (y) { return y.code === String(b.code || ''); })[0];
  if (!x || !x.file) throw essErr_('not_found', 'الورقة مش موجودة.');
  if (!essPapRole_(me, x.kind)) throw essErr_('forbidden', 'الورقة دي مش من صلاحياتك.');
  var file = DriveApp.getFileById(x.file), mime = file.getMimeType();
  if (file.getSize() > 32 * 1024 * 1024) throw essErr_('invalid', 'الملف كبير على الموبايل. افتحه من Drive.');
  return { ok: true, code: x.code, mime: mime, name: file.getName(), data: Utilities.base64Encode(file.getBlob().getBytes()) };
}

/* ======================= التقارير والطباعة (6.4) =======================
   كل نموذج مطبوع في الشيت (70–81) فيه خانة اختيار في D5 (وخانة الصفحة في G5 للنماذج الطويلة) ورابط الطباعة في الصف 4.
   السكريبت بيختار الرقم، ويطلع الـ PDF بنفس النطاق اللي في رابط الشيت، ويرجّع الاختيار زي ما كان. */
var ESS_PRINT = {
  '00 لوحة المشروع': { n: 'لوحة المشروع', g: 'project', roles: ['pm', 'acc', 'owner', 'admin'] },
  '47 موقف المشروع': { n: 'موقف المشروع — ورقة الإدارة', g: 'project', roles: ['pm', 'acc', 'owner', 'admin'] },
  '70 سند مطبوع': { n: 'سند قبض / صرف', g: 'fin', src: '24 دفتر النقدية', roles: ['pm', 'acc', 'owner', 'admin'] },
  '75 محضر حصر': { n: 'محضر حصر أعمال', g: 'fin', src: '30 سجل المستخلصات', roles: ['pm', 'acc', 'owner', 'admin'] },
  '76 عرض سعر بالمقايسة': { n: 'عرض سعر بالمقايسة', g: 'fin', src: '11 العقود', roles: ['pm', 'acc', 'owner', 'admin'] },
  '73 طلب فحص': { n: 'طلب فحص (IR)', g: 'site', src: '22 طلبات الفحص', roles: ['site', 'pm', 'owner', 'admin'] },
  '78 تقرير يومى': { n: 'تقرير موقع يومى', g: 'site', src: '61 التقارير اليومية', roles: ['site', 'pm', 'owner', 'admin'] },
  '71 أمر تغيير': { n: 'أمر تغيير', g: 'site', src: '23 أوامر التغيير', roles: ['pm', 'owner', 'admin'] },
  '79 مراسلة': { n: 'مراسلة (RFI / NCR / خطاب)', g: 'site', src: '62 المراسلات والمتابعة', roles: ['site', 'pm', 'owner', 'admin'] },
  '72 طلب توريد': { n: 'طلب توريد', g: 'supply', src: '26 طلبات الصرف', roles: ['site', 'pm', 'acc', 'owner', 'admin'] },
  '74 إذن استلام': { n: 'إذن استلام خامات', g: 'supply', src: '25 التوريدات', roles: ['site', 'pm', 'acc', 'owner', 'admin'] },
  '77 مقارنة عروض': { n: 'مقارنة عروض', g: 'supply', src: '64 مقارنة العروض', roles: ['pm', 'owner', 'admin'] },
  '80 محضر اجتماع': { n: 'محضر اجتماع', g: 'site', src: '63 الاجتماعات', roles: ['pm', 'owner', 'admin'] },
  '81 شهادة إتمام': { n: 'شهادة إتمام / إفراج', g: 'fin', src: '65 شهادات الإتمام والإفراج', roles: ['pm', 'owner', 'admin'] }
};
function essPrintSpec_(me, name) {
  var s = ESS_PRINT[name];
  if (!s) throw essErr_('invalid', 'النموذج ده مش في قائمة الطباعة.');
  if (s.roles.indexOf(me.role) < 0) throw essErr_('forbidden', 'النموذج ده مش من صلاحياتك.');
  return s;
}
/* قائمة الأرقام اللي تتطبع من كل نموذج: من عمود الاختيار L7:L106 في النموذج نفسه (الأحدث أولًا) */
function essPrintList_(me, b) {
  var p = essProjectById_(me, String(b.project || '')), ss = essFile_(p.id);
  var out = Object.keys(ESS_PRINT).filter(function (k) { return ESS_PRINT[k].roles.indexOf(me.role) >= 0; }).map(function (k) {
    var s = ESS_PRINT[k], sh = ss.getSheetByName(k), ids = [];
    if (!sh) return null;
    if (s.src) {
      var src = ss.getSheetByName(s.src), info = {};
      if (src) {
        var last = Math.min(src.getLastRow(), 1100);
        if (last >= ESS.FIRST) src.getRange(ESS.FIRST, 2, last - ESS.FIRST + 1, 3).getDisplayValues().forEach(function (r) { var id = String(r[0]).trim(); if (id) info[id] = [r[1], r[2]].filter(String).join(' • '); });
      }
      ids = sh.getRange('L7:L106').getDisplayValues().map(function (r) { return String(r[0]).trim(); }).filter(String).map(function (id) { return [id, info[id] || '']; });
    }
    return { sheet: k, n: s.n, g: s.g, ids: ids, single: !s.src };
  }).filter(Boolean);
  return { ok: true, at: Date.now(), project: p.code, forms: out };
}
function essPrintPdf_(me, b) {
  var p = essProjectById_(me, String(b.project || '')), name = String(b.sheet || ''), s = essPrintSpec_(me, name);
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  var sh, oldD = null, oldG = null;
  try {
    var ss = essFile_(p.id); sh = essSheet_(ss, name);
    var f4 = sh.getRange(4, 1, 1, Math.min(sh.getLastColumn(), 20)).getFormulas()[0].filter(function (x) { return /gid=\d+/.test(x); })[0] || '';
    var q = (/(&portrait=[^"]*)"/.exec(f4) || [])[1] || ('&portrait=true&gid=' + sh.getSheetId());
    var check = '', pages = 1, page = Math.max(1, Math.round(Number(b.page) || 1));
    if (s.src) {
      var id = String(b.id || '').trim();
      if (!id) throw essErr_('invalid', 'اختار الرقم اللي عايز تطبعه.');
      oldD = sh.getRange('D5').getValue();
      var hasPage = /الصفحة/.test(String(sh.getRange('F5').getValue()));
      if (hasPage) oldG = sh.getRange('G5').getValue();
      sh.getRange('D5').setValue(id);
      if (hasPage) sh.getRange('G5').setValue(page);
      SpreadsheetApp.flush();
      check = String(sh.getRange('B6').getDisplayValue() || '');
      if (/^⚠/.test(check)) throw essErr_('not_found', check.replace(/^⚠\s*/, ''));
      var pm = /صفحة\s*(\d+)\s*من\s*(\d+)/.exec(check); if (pm) pages = Number(pm[2]) || 1;
    }
    var base = 'https://docs.google.com/spreadsheets/d/' + ss.getId() + '/export?format=pdf&size=A4&fitw=true&gridlines=false&printtitle=false&sheetnames=false&pagenum=UNDEFINED&fzr=false&horizontal_alignment=CENTER';
    var r = UrlFetchApp.fetch(base + q, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw essErr_('server', 'جوجل ما رجّعتش الـ PDF (' + r.getResponseCode() + '). جرّب تاني بعد دقيقة.');
    var fn = p.code + ' ' + s.n + (b.id ? ' ' + b.id : '') + (pages > 1 ? ' ص' + page : '') + '.pdf';
    return { ok: true, name: fn.replace(/[\\\/:*?"<>|]/g, '-'), data: Utilities.base64Encode(r.getBlob().getBytes()), check: check, pages: pages, page: page };
  } finally {
    try { if (sh && oldD !== null) sh.getRange('D5').setValue(oldD); if (sh && oldG !== null) sh.getRange('G5').setValue(oldG); } catch (e) { }
    lock.releaseLock();
  }
}
/* نسخة Excel من ملف المشروع كله (بالقيم والتنسيق) */
function essExportXlsx_(me, b) {
  if (['pm', 'acc', 'owner', 'admin'].indexOf(me.role) < 0) throw essErr_('forbidden', 'التصدير للمكتب.');
  var p = essProjectById_(me, String(b.project || ''));
  var r = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + p.id + '/export?format=xlsx', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw essErr_('server', 'جوجل ما رجّعتش الملف (' + r.getResponseCode() + ').');
  var bytes = r.getBlob().getBytes();
  if (bytes.length > 30 * 1024 * 1024) throw essErr_('invalid', 'الملف كبير. نزّله من Google Sheets مباشرة.');
  return { ok: true, name: p.code + ' ' + p.name + ' ' + essToday_() + '.xlsx', data: Utilities.base64Encode(bytes) };
}

/* ======================= الملخص الأسبوعي للمدير ======================= */

function essWeeklyDigest() {
  var st = essSettings_();
  var to = essRows_(essMasterSheet_(ESS.M.users), ESS.LOG_FIRST, ESS.UC.n).map(function (r) { return r.v; })
    .filter(function (v) { return /^(المدير|مدير المنظومة)$/.test(String(v[ESS.UC.role - 1]).trim()) && !/^لا/.test(String(v[ESS.UC.active - 1]).trim()); })
    .map(function (v) { return String(v[0]).toLowerCase().trim(); });
  st.digest.split(/[,،;\s]+/).forEach(function (x) { if (/@/.test(x) && to.indexOf(x.toLowerCase()) < 0) to.push(x.toLowerCase()); });
  to = to.filter(String); if (!to.length) return 'مفيش إيميلات للملخص.';
  var f0 = function (n) { return Math.round(Number(n) || 0).toLocaleString('en-US'); };
  var docs = essLogRows_().map(function (r) { return essDocFrom_(r, ''); }), week = Date.now() - 7 * 864e5, late = Date.now() - st.lateDays * 864e5;
  var rows = essProjects_().filter(function (p) { return p.status === 'جارى'; }).map(function (p) {
    var neg = []; try { neg = essTreasury_(essFile_(p.id)).filter(function (b) { return b[1] < 0; }); } catch (e) { }
    var pend = docs.filter(function (d) { return d.project === p.code && d.status === 'مسجَّل'; });
    return '<tr><td><b>' + p.code + '</b><br>' + p.name + '</td><td>' + Math.round(p.progress * 100) + '%</td><td>' + f0(p.collected) + '</td><td>' + f0(p.dueClient) + '</td><td>' + f0(p.dueSubs) +
      '</td><td style="color:' + (p.cash < 0 ? '#B42318' : '#111') + '">' + f0(p.cash) + '</td><td>' + f0(p.profit) + '</td><td>' + pend.length + (pend.filter(function (d) { return d.at < late; }).length ? ' (متأخر ' + pend.filter(function (d) { return d.at < late; }).length + ')' : '') +
      '</td><td>' + docs.filter(function (d) { return d.project === p.code && d.at >= week; }).length + '</td><td>' + (neg.length ? neg.map(function (b) { return b[0] + ' ' + f0(b[1]); }).join('<br>') : '✔') + '</td></tr>';
  }).join('');
  var html = '<div dir="rtl" style="font-family:Tahoma,Arial;font-size:13px;color:#111"><h2 style="color:#C9A227;background:#151515;padding:10px 14px;margin:0">ملخص ESS الأسبوعى</h2>' +
    '<table cellpadding="6" style="border-collapse:collapse;width:100%;margin-top:8px" border="1" bordercolor="#ddd"><tr style="background:#f3efe4"><th>المشروع</th><th>الإنجاز</th><th>المحصّل</th><th>على العميل</th><th>للمقاولين</th><th>النقدية</th><th>صافى الربح</th><th>مستنى اعتماد</th><th>مستندات الأسبوع</th><th>حسابات بالسالب</th></tr>' + rows + '</table>' +
    '<p style="color:#666">الأرقام من «13 المشاريع» و«42 الخزنة والعهد» و«72 سجل التطبيق». افتح التطبيق: ' + st.appUrl + '</p></div>';
  MailApp.sendEmail({ to: to.join(','), subject: 'ملخص ESS الأسبوعى — ' + essToday_(), htmlBody: html, name: 'تطبيق ESS' });
  return 'اتبعت لـ ' + to.join(', ');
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
   [ESS.SET.appUrl, ESS.APP_URL, 'رابط التطبيق.'],
   [ESS.SET.cap, 50, 'الشريك يسحب لحد النسبة دى من نصيبه فى الربح المحقق نقديًا (المحصّل − المصروف − المستحق للمقاولين). فوقها السند يروح للمدير.'],
   [ESS.SET.ret, 5, 'تأمين الأعمال اللى بيتحجز من مستحقات المقاول لحد الاستلام، لما العقد نفسه ما يحددش نسبة.'],
   [ESS.SET.overhead, 3, 'نسبة من المنفذ بتتخصم من ربح المشروع فى التطبيق كمصروفات إدارية (مكتب، مرتبات، انتقالات).'],
   [ESS.SET.digest, '', 'إيميلات زيادة للملخص الأسبوعى (غير المدير ومدير المنظومة)، مفصولة بفاصلة.']].forEach(function (x) {
    if (!cur[x[0]]) S.sh.getRange(Math.max(S.sh.getLastRow() + 1, ESS.LOG_FIRST), 1, 1, 3).setValues([x]);
  });

  var Lg = mk(ESS.M.log, '📱 سجل التطبيق', 'كل مستند من التطبيق بحالته. المعتمد بيترحّل لورقته في ملف المشروع وياخد رقمه من هناك. ما تعدّلش في الورقة دي باليد.',
    ['المفتاح', 'الرقم', 'النوع', 'المشروع', 'الحالة', 'التاريخ', 'الملخص', 'القيمة', 'الإيميل', 'الاسم', 'الدور', 'وقت التسجيل', 'القرار بواسطة', 'وقت القرار',
     'سبب الرفض', 'ملاحظة الرفض', 'رقمه في الشيت', 'صفه في الشيت', 'الصورة', 'البيانات', 'السجل'], [120, 70, 70, 80, 80, 90, 320, 100, 190, 130, 70, 130, 120, 130, 140, 180, 100, 70, 120, 200, 200]);
  if (Lg.fresh) try { Lg.sh.protect().setDescription('سجل التطبيق — السكريبت بس بيكتب هنا').setWarningOnly(true); } catch (e) { }
  var hasT = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'essWeeklyDigest'; });
  if (!hasT) ScriptApp.newTrigger('essWeeklyDigest').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(8).inTimezone(essTz_()).create();
  var hasW = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'essWarmReports'; });
  if (!hasW) ScriptApp.newTrigger('essWarmReports').timeBased().everyDays(1).atHour(5).inTimezone(essTz_()).create();
  return 'تمام: أوراق التطبيق جاهزة في الملف الرئيسي، والملخص الأسبوعى كل أحد 8 الصبح، وتجهيز التقارير كل يوم 5 الصبح، وفولدر الصور ' + folderId + '. املأ «' + ESS.M.users + '» وبعدين انشر السكريبت كتطبيق ويب.';
}
