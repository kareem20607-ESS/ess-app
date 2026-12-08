/* تطبيق ESS — النواة: الدخول، البيانات، التنقل، القائمة، طابور الإرسال، والشغل من غير نت.
   نفس طريقة تطبيق منظومة البديوي: صفحات ثابتة، دخول بحساب جوجل، وسكريبت Apps Script بيقرا ويكتب في منظومة ESS v3. */
(function () {
  'use strict';
  var CFG = window.ESS_CONFIG || {};
  var LIVE = !!(CFG.CLIENT_ID && CFG.API_URL);
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var app = $('#app');
  var S = {
    data: null, token: null, user: null, loginErr: '', loading: false, offline: false, dataAt: null, netErr: false, noProject: '',
    role: 'site', tab: {}, q: '', installEvt: null
  };
  var IC = window.IC;

  /* ---------- أدوات ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(n, dec) {
    n = Number(n) || 0;
    var d = dec != null ? dec : (Math.abs(n - Math.round(n)) > 0.004 ? 2 : 0);
    return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function qn(n) { n = Number(n) || 0; return n.toLocaleString('en-US', { maximumFractionDigits: 3 }); }   /* كميات: من غير أصفار زيادة */
  /* العملة من ملف المشروع (P_CURRENCY)، والجنيه افتراضي */
  var CUR = { 'ريال سعودى': 'ر.س', 'ريال سعودي': 'ر.س', 'SAR': 'ر.س', 'درهم إماراتى': 'د.إ', 'AED': 'د.إ', 'ريال قطرى': 'ر.ق', 'دينار كويتى': 'د.ك', 'دولار': '$', 'USD': '$' };
  function cur() { var c = S.data && S.data.currency; return (c && (CUR[c] || c)) || 'ج'; }
  function money(n) { return n == null || n === '' ? '—' : num(n) + ' ' + cur(); }
  function short(n) {               /* 4027775 → 4.03 م */
    n = Number(n) || 0;
    if (Math.abs(n) >= 1e6) return (Math.round(n / 1e4) / 100).toLocaleString('en-US') + ' م';
    if (Math.abs(n) >= 1e4) return (Math.round(n / 100) / 10).toLocaleString('en-US') + ' ألف';
    return num(n);
  }
  function pct(x, d) { return num((Number(x) || 0) * 100, d == null ? 1 : d) + '%'; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return iso(Date.now()); }
  function hm(t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  function dayName(t) { return DAYS[new Date(t).getDay()]; }
  function dateLong(t) { var d = new Date(t); return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); }
  function dateShort(t) { var d = new Date(t); return d.getDate() + ' ' + MONTHS[d.getMonth()]; }
  function isoTime(s) { return new Date(s + 'T12:00').getTime(); }
  /* «اليوم 11:05» · «أمس 16:40» · «منذ 4 أيام» · «20 أكتوبر» */
  function when(t) {
    if (!t) return '';
    var d = new Date(t), n = new Date(), days = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    if (days <= 0) return 'اليوم ' + hm(t);
    if (days === 1) return 'أمس ' + hm(t);
    if (days < 7) return 'منذ ' + (days === 2 ? 'يومين' : days + ' أيام');
    return dateShort(t) + (d.getFullYear() !== n.getFullYear() ? ' ' + d.getFullYear() : '');
  }
  function ago(t) {
    var m = Math.round((Date.now() - t) / 6e4);
    if (m < 1) return 'الآن';
    if (m < 60) return 'منذ ' + (m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتين' : m <= 10 ? m + ' دقائق' : m + ' دقيقة');
    var h = Math.round(m / 60); if (h < 24) return 'منذ ' + (h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : h <= 10 ? h + ' ساعات' : h + ' ساعة');
    var d = Math.floor(h / 24); return 'منذ ' + (d === 1 ? 'يوم' : d === 2 ? 'يومين' : d <= 10 ? d + ' أيام' : d + ' يومًا');
  }
  function uid() { var a = new Uint8Array(8); crypto.getRandomValues(a); return Date.now().toString(36) + '-' + Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function store(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  var toastT;
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, 3400); }

  /* ---------- الأدوار ---------- */
  /* nav = الشريط السفلي، more = شاشات زيادة في القائمة الجانبية */
  var ROLES = {
    site: { n: 'مهندس الموقع', home: 'site', nav: [['home', 'الرئيسية', 'home'], ['new/qs', 'حصر جديد', 'ruler'], ['new/dr', 'تقرير اليوم', 'cal'], ['new/cash', 'مصروف', 'receipt'], ['mine', 'سجلاتي', 'folder']],
      more: [['new/sq', 'حصر باطن', 'hat'], ['new/ir', 'طلب فحص', 'clipcheck'], ['new/mt', 'توريد خامات', 'truck'], ['new/nc', 'ملاحظة أو تأخير', 'alert'], ['new/ev', 'تقييم مقاول', 'users'],
        ['issues', 'الملاحظات والتأخيرات', 'clipcheck'], ['papers/drawings', 'اللوحات المعتمدة', 'layers'], ['reports', 'الطباعة', 'download'], ['dash', 'لوحة المشروع', 'pie'], ['me', 'إنجازاتي', 'check']] },
    pm: { n: 'مدير المشروع', home: 'site', nav: [['home', 'الرئيسية', 'home'], ['inbox', 'الاعتماد', 'inbox'], ['new/qs', 'حصر جديد', 'ruler'], ['dash', 'اللوحة', 'pie'], ['mine', 'سجلاتي', 'folder']],
      more: [['papers', 'أوراق المشروع', 'layers'], ['papers/drawings', 'اللوحات المعتمدة', 'layers'], ['reports', 'التقارير والطباعة', 'download'],
        ['new/sq', 'حصر باطن', 'hat'], ['new/ir', 'طلب فحص', 'clipcheck'], ['new/mt', 'توريد خامات', 'truck'], ['new/dr', 'تقرير يومي', 'cal'], ['new/cash', 'سند أو مصروف', 'money'],
        ['new/co', 'أمر تغيير', 'edit'], ['new/nc', 'ملاحظة أو تأخير', 'alert'], ['new/pr', 'طلب دفع لمقاول', 'send'], ['new/bi', 'بند مقايسة جديد', 'plus'], ['new/si', 'بند باطن جديد', 'plus'], ['new/ev', 'تقييم مقاول', 'users'],
        ['statement', 'كشف حساب طرف', 'receipt'], ['ipcs', 'المستخلصات', 'stmt'], ['margins', 'ربح البنود', 'bars'], ['evm', 'القيمة المكتسبة', 'gauge'], ['materials', 'مطابقة الخامات', 'scale'],
        ['issues', 'الملاحظات والتأخيرات', 'clipcheck'], ['productivity', 'الإنتاجية', 'tools'], ['subs', 'تقييم المقاولين', 'users'], ['quality', 'فحص البيانات', 'filter'],
        ['subaccts', 'حسابات المقاولين', 'hat'], ['treasury', 'الخزنة والعهد', 'wallet'], ['alerts', 'التنبيهات', 'bell'], ['new/tk', 'تكليف بمهمة', 'check'], ['new/ipc', 'مستخلص جديد', 'stmt'],
        ['log', 'كل المستندات', 'list'], ['parties', 'الأطراف', 'users'], ['portfolio', 'محفظة المشاريع', 'building'], ['me', 'إنجازاتي', 'check']] },
    acc: { n: 'المحاسب', home: 'office', nav: [['home', 'الرئيسية', 'home'], ['inbox', 'الاعتماد', 'inbox'], ['new/cash', 'سند جديد', 'money'], ['log', 'المستندات', 'list'], ['parties', 'الأطراف', 'users']],
      more: [['papers', 'أوراق المشروع', 'layers'], ['reports', 'التقارير والطباعة', 'download'], ['treasury', 'الخزنة والعهد', 'wallet'], ['subaccts', 'حسابات المقاولين', 'hat'], ['alerts', 'التنبيهات', 'bell'], ['statement', 'كشف حساب طرف', 'receipt'], ['partners', 'الشركاء والسلف', 'users'], ['ipcs', 'المستخلصات', 'stmt'], ['new/ipc', 'مستخلص جديد', 'stmt'], ['new/pr', 'طلب دفع لمقاول', 'send'], ['new/rec', 'مطابقة بنكية', 'building'], ['new/tk', 'تكليف بمهمة', 'check'],
        ['new/pt', 'طرف جديد', 'plus'], ['quality', 'فحص البيانات', 'filter'], ['new/mt', 'توريد خامات', 'truck'], ['dash', 'لوحة المشروع', 'pie'], ['mine', 'سجلاتي', 'folder']] },
    owner: { n: 'المدير', home: 'office', nav: [['home', 'الرئيسية', 'home'], ['inbox', 'الاعتماد', 'inbox'], ['dash', 'اللوحة', 'pie'], ['portfolio', 'المشاريع', 'building'], ['papers', 'الأوراق', 'layers']],
      more: [['reports', 'التقارير والطباعة', 'download'], ['parties', 'الأطراف', 'users'], ['alerts', 'التنبيهات', 'bell'], ['treasury', 'الخزنة والعهد', 'wallet'], ['subaccts', 'حسابات المقاولين', 'hat'], ['statement', 'كشف حساب طرف', 'receipt'], ['partners', 'الشركاء والسلف', 'users'], ['ipcs', 'المستخلصات', 'stmt'], ['margins', 'ربح البنود', 'bars'], ['evm', 'القيمة المكتسبة', 'gauge'],
        ['materials', 'مطابقة الخامات', 'scale'], ['issues', 'الملاحظات والتأخيرات', 'clipcheck'], ['subs', 'تقييم المقاولين', 'users'], ['quality', 'فحص البيانات', 'filter'],
        ['new/tk', 'تكليف بمهمة', 'check'], ['new/ipc', 'مستخلص جديد', 'stmt'], ['users', 'المستخدمون والأدوار', 'shield'], ['new/co', 'أمر تغيير', 'edit'], ['new/pr', 'طلب دفع لمقاول', 'send'], ['new/rec', 'مطابقة بنكية', 'building'], ['log', 'كل المستندات', 'list'], ['new/cash', 'سند جديد', 'money'], ['mine', 'سجلاتي', 'folder']] },
    admin: { n: 'مدير المنظومة', home: 'office', nav: [['home', 'الرئيسية', 'home'], ['inbox', 'الاعتماد', 'inbox'], ['dash', 'اللوحة', 'pie'], ['portfolio', 'المشاريع', 'building'], ['papers', 'الأوراق', 'layers']],
      more: [['reports', 'التقارير والطباعة', 'download'], ['log', 'كل المستندات', 'list'], ['new/qs', 'حصر أعمال', 'ruler'], ['new/sq', 'حصر باطن', 'hat'], ['new/ir', 'طلب فحص', 'clipcheck'], ['new/mt', 'توريد خامات', 'truck'], ['new/dr', 'تقرير يومي', 'cal'],
        ['new/cash', 'سند نقدية', 'money'], ['new/co', 'أمر تغيير', 'edit'], ['new/nc', 'ملاحظة أو تأخير', 'alert'], ['new/bi', 'بند مقايسة جديد', 'plus'], ['new/si', 'بند باطن جديد', 'plus'],
        ['new/pt', 'طرف جديد', 'plus'], ['new/pr', 'طلب دفع لمقاول', 'send'], ['new/rec', 'مطابقة بنكية', 'building'], ['new/ev', 'تقييم مقاول', 'users'], ['new/tk', 'تكليف بمهمة', 'check'], ['new/ipc', 'مستخلص جديد', 'stmt'],
        ['alerts', 'التنبيهات', 'bell'], ['treasury', 'الخزنة والعهد', 'wallet'], ['subaccts', 'حسابات المقاولين', 'hat'], ['users', 'المستخدمون والأدوار', 'shield'],
        ['statement', 'كشف حساب طرف', 'receipt'], ['partners', 'الشركاء والسلف', 'users'], ['ipcs', 'المستخلصات', 'stmt'], ['margins', 'ربح البنود', 'bars'], ['evm', 'القيمة المكتسبة', 'gauge'],
        ['materials', 'مطابقة الخامات', 'scale'], ['issues', 'الملاحظات والتأخيرات', 'clipcheck'], ['productivity', 'الإنتاجية', 'tools'], ['subs', 'تقييم المقاولين', 'users'], ['quality', 'فحص البيانات', 'filter'],
        ['parties', 'الأطراف', 'users'], ['mine', 'سجلاتي', 'folder'], ['me', 'إنجازاتي', 'check']] },
    client: { n: 'العميل', home: 'client', nav: [['home', 'الرئيسية', 'home'], ['statement', 'كشف الحساب', 'receipt'], ['ipcs', 'المستخلصات', 'stmt'], ['issues', 'الملاحظات', 'clipcheck']], more: [] }
  };
  var CAN_SUBMIT = { site: ['qs', 'sq', 'ir', 'mt', 'dr', 'cash', 'nc', 'ev'], pm: ['qs', 'sq', 'ir', 'mt', 'dr', 'cash', 'co', 'nc', 'bi', 'si', 'pr', 'ev', 'pt', 'tk', 'ipc'],
    acc: ['cash', 'mt', 'pr', 'rec', 'pt', 'tk', 'ipc'], owner: ['cash', 'co', 'pr', 'rec', 'pt', 'ev', 'tk', 'ipc'], admin: ['qs', 'sq', 'ir', 'mt', 'cash', 'dr', 'co', 'nc', 'bi', 'si', 'pt', 'pr', 'ev', 'rec', 'tk', 'ipc'], client: [] };
  /* فريق المشروع للتكليف: [المعرّف، الاسم، الدور]. في التجربة المعرّف هو الدور */
  function team() {
    if (!S.data) return [];
    if (S.data.demo) return ['site', 'pm', 'acc', 'owner'].map(function (r) { return [r, S.data.names[r], r]; });
    return S.data.team || [];
  }
  function myId() { return LIVE ? ((S.user && S.user.email) || '').toLowerCase() : S.role; }
  function role() { return S.role; }
  function canSubmit(t) { return (CAN_SUBMIT[S.role] || []).indexOf(t) >= 0; }
  function me() {
    var dn = S.data && S.data.demo && S.data.names ? S.data.names[S.role] : '';
    return { role: S.role, name: (S.data && S.data.user && S.data.user.name) || (S.user && S.user.name) || dn || ROLES[S.role].n, email: (S.user && S.user.email) || '' };
  }

  /* ---------- البيانات ---------- */
  var IX = {};
  function setData(d) {
    S.data = d;
    d.settings = d.settings || {}; d.lists = d.lists || {}; d.docs = d.docs || [];
    if (d.user && d.user.role && ROLES[d.user.role]) S.role = d.user.role;
    if (d.demo) d.user = { name: '', role: '', party: d.clientParty || '' };
    var p = load('ess_project'); S.project = (p && (d.projects || []).some(function (x) { return x.code === p; })) ? p : (d.project || ((d.projects || [])[0] || {}).code);
    /* العيّنة فيها بيانات أكتر من مشروع؛ في التشغيل السكريبت بيرجّع بيانات المشروع الحالي بس */
    if (d.demo && d.byProject && d.byProject[S.project]) { var bp = d.byProject[S.project]; ['boq', 'subItems', 'contracts', 'balances'].forEach(function (k) { d[k] = bp[k] || []; }); }
    IX.party = {}; (d.parties || []).forEach(function (p) { IX.party[p[0]] = { code: p[0], name: p[1], type: p[2], spec: p[3] || '', phone: p[4] || '', status: p[5] || '' }; });
    IX.boq = {}; (d.boq || []).forEach(function (b) { IX.boq[b[0]] = { code: b[0], name: b[1], unit: b[2], qty: b[3], rate: b[4], done: b[5], contract: b[6], section: b[7], client: true }; });
    (d.subItems || []).forEach(function (b) { IX.boq[b[0]] = { code: b[0], name: b[1], unit: b[2], qty: b[3], rate: b[4], done: b[5], contract: b[6], sub: b[7], link: b[8], client: false }; });
    IX.ct = {}; (d.contracts || []).forEach(function (c) { IX.ct[c[0]] = { code: c[0], kind: c[1], party: c[2], desc: c[3], status: c[4] }; });
    IX.cash = {}; (d.cashTypes || []).forEach(function (t) { IX.cash[t[0]] = { name: t[0], dir: t[1], cat: t[2], needParty: t[3], needContract: t[4] }; });
    if (d.demo) {                     /* في التجربة: اللي اتسجّل على الجهاز ده بيفضل بعد إعادة الفتح */
      var saved = load('ess_demo_docs'); if (saved && saved.length) d.docs = saved;
      var seq = load('ess_demo_seq'); if (seq) d.seq = seq;
    }
  }
  function saveDemo() {
    if (!S.data || !S.data.demo) return;
    store('ess_demo_docs', (S.data.docs || []).filter(function (d) { return !d._tmp; }));
    store('ess_demo_seq', S.data.seq || {});
  }
  function project(code) { var c = code || S.project; return (S.data.projects || []).filter(function (x) { return x.code === c; })[0] || {}; }
  /* الطرف بيتكتب في الشيت «PTY-003 │ إسلام الكيال» */
  function party(label) {
    var s = String(label || ''), m = /^(PTY-\d+)\s*│\s*(.*)$/.exec(s);
    var code = m ? m[1] : s, base = IX.party[code];
    return { code: code, label: s, name: m ? m[2] : (base ? base.name : s || '—'), type: base ? base.type : '', phone: base ? base.phone : '', spec: base ? base.spec : '' };
  }
  function partyLabel(code) { var p = IX.party[code]; return p ? code + ' │ ' + p.name : code; }
  function boq(c) { return IX.boq[c] || { code: c, name: c || '—', unit: '', client: /^C/.test(c || '') }; }
  function contract(c) { return IX.ct[c] || { code: c, desc: '', party: '' }; }
  function cashType(k) { return IX.cash[k] || { name: k, dir: 'منصرف', needParty: false, needContract: false }; }
  function docs(f) { return (S.data.docs || []).filter(function (x) { return x.project === S.project && (!f || f(x)); }); }
  function byKey(k) { return (S.data.docs || []).filter(function (x) { return x.key === k; })[0] || null; }
  function isMine(x) { return S.data.demo ? x.by === S.role : !!x.mine; }

  /* ---------- أنواع المستندات ---------- */
  var TYPE = { qs: 'حصر أعمال', sq: 'حصر باطن', ir: 'طلب فحص', mt: 'توريد خامات', cash: 'سند نقدية', dr: 'تقرير يومي',
    co: 'أمر تغيير', nc: 'ملاحظة موقع', bi: 'بند مقايسة جديد', si: 'بند باطن جديد', pt: 'طرف جديد', pr: 'طلب دفع لمقاول', ev: 'تقييم مقاول', rec: 'مطابقة بنكية', tk: 'مهمة', ipc: 'مستخلص' };
  var ICON = { qs: 'ruler', sq: 'hat', ir: 'clipcheck', mt: 'truck', cash: 'money', dr: 'cal', co: 'edit', nc: 'alert', bi: 'plus', si: 'plus', pt: 'user', pr: 'send', ev: 'users', rec: 'building', tk: 'check', ipc: 'stmt' };
  var SHEET = { qs: '20 حصر الأعمال', sq: '21 حصر الباطن', ir: '22 طلبات الفحص', mt: '25 التوريدات', cash: '24 دفتر النقدية', dr: '61 التقارير اليومية',
    co: '23 أوامر التغيير', nc: '62 المراسلات والمتابعة', bi: '12 المقايسة', si: '13 بنود الباطن', pt: '12 الأطراف', pr: '72 سجل التطبيق', ev: '72 سجل التطبيق', rec: '72 سجل التطبيق', tk: '72 سجل التطبيق', ipc: '30 سجل المستخلصات' };
  var LOG_ONLY = ['pr', 'ev', 'rec', 'tk'];
  var NC_NAME = { NCR: 'عدم مطابقة', SNG: 'ملاحظة تسليم', RFI: 'طلب معلومات', DLY: 'تأخير' };
  function typeName(x) {
    if (x.type === 'cash') return x.dir === 'in' ? 'سند قبض' : cashType(x.kind).dir === 'داخلى' ? 'تحويل بين الحسابات' : 'سند صرف';
    return TYPE[x.type] || '';
  }
  function value(x) {
    if (x.type === 'cash') return Number(x.amount) || 0;
    if (x.type === 'qs' || x.type === 'sq') { var b = boq(x.type === 'qs' ? x.boq : x.item); var q = x.approvedQty != null ? x.approvedQty : x.qty; return b.rate ? q * b.rate : null; }
    if (x.type === 'co') { var c = boq(x.boq); return c.rate ? c.rate * (Number(x.change) || 0) : null; }
    if (x.type === 'bi' || x.type === 'si') return (Number(x.qty) || 0) * (Number(x.rate) || 0);
    if (x.type === 'pr') return Number(x.amount) || 0;
    if (x.type === 'rec') return Number(x.diff) || 0;
    if (x.type === 'ipc') return Number(x.ipcGross) || 0;
    return null;
  }
  function title(x) {
    var no = x.id || x.no || 'بلا رقم بعد';
    if (x.type === 'qs') return no + ' — ' + x.boq;
    if (x.type === 'sq') return no + ' — ' + x.item + (boq(x.item).sub ? ' — ' + boq(x.item).sub : '');
    if (x.type === 'ir') return no + ' — ' + x.boq;
    if (x.type === 'mt') return no + ' — ' + x.material;
    if (x.type === 'cash') return no + ' — ' + (x.party ? party(x.party).name : x.kind);
    if (x.type === 'dr') return no + ' — تقرير ' + (x.date ? dateShort(isoTime(x.date)) : '');
    if (x.type === 'co') return no + ' — أمر تغيير ' + x.boq;
    if (x.type === 'nc') return no + ' — ' + (NC_NAME[x.kind] || 'ملاحظة');
    if (x.type === 'bi' || x.type === 'si') return no + ' — بند جديد في ' + x.contract;
    if (x.type === 'pt') return no + ' — ' + (x.name || 'طرف جديد');
    if (x.type === 'pr') return no + ' — طلب دفع ' + x.contract;
    if (x.type === 'ev') return no + ' — تقييم ' + x.contract;
    if (x.type === 'rec') return no + ' — مطابقة ' + x.account;
    if (x.type === 'tk') return no + ' — مهمة لـ ' + (x.toName || '');
    if (x.type === 'ipc') return no + ' — مستخلص ' + (x.contract || '');
    return no;
  }
  function sub(x) {
    if (x.type === 'qs' || x.type === 'ir') { var b = boq(x.boq); return b.name + '‏ — ' + qn(x.approvedQty != null ? x.approvedQty : x.qty) + ' ' + b.unit + (x.type === 'ir' && x.result ? '‏ — ' + x.result : ''); }
    if (x.type === 'sq') { var s = boq(x.item); return s.name + '‏ — ' + qn(x.approvedQty != null ? x.approvedQty : x.qty) + ' ' + s.unit; }
    if (x.type === 'mt') return (x.desc || x.material) + '‏ — ' + qn(x.qtyTicket) + ' ' + (x.unit || '') + (x.party ? '‏ — ' + party(x.party).name : '');
    if (x.type === 'cash') return x.kind + '‏ — ' + (x.desc || '') + '‏ — ' + x.account;
    if (x.type === 'dr') return (x.labor != null ? x.labor + ' عامل‏ — ' : '') + (x.works || '');
    if (x.type === 'co') return boq(x.boq).name + '‏ — ' + (x.change > 0 ? '+' : '') + qn(x.change) + ' ' + (boq(x.boq).unit || '') + '‏ — ' + (x.reason || '');
    if (x.type === 'nc') return (x.subject || '') + (x.priority && x.priority !== 'عادى' ? '‏ — ' + x.priority : '');
    if (x.type === 'bi' || x.type === 'si') return (x.name || '') + '‏ — ' + qn(x.qty) + ' ' + (x.unit || '') + ' × ' + num(x.rate);
    if (x.type === 'pt') return (x.ptype || '') + (x.spec ? '‏ — ' + x.spec : '') + (x.phone ? '‏ — ' + x.phone : '');
    if (x.type === 'pr') return (contract(x.contract).desc || '') + '‏ — ' + money(x.amount);
    if (x.type === 'ev') return 'الجودة ' + x.quality + ' • الالتزام ' + x.time + ' • السلامة ' + x.safety + ' • التعاون ' + x.coop;
    if (x.type === 'rec') return 'الكشف ' + money(x.stmtBalance) + '‏ — الفرق ' + money(x.diff);
    if (x.type === 'tk') return (x.title || '') + (x.due ? '‏ — قبل ' + dateShort(isoTime(x.due)) : '');
    if (x.type === 'ipc') return (x.kind || 'جارى') + '‏ — ' + party(contract(x.contract).party).name + '‏ — حصر لحد ' + (x.to ? dateShort(isoTime(x.to)) : '') + (x.ipcRows ? ' (' + x.ipcRows + ' سطر)' : '');
    return '';
  }

  /* ---------- أجزاء الواجهة ---------- */
  var CHIP = { 'مسجَّل': ['c-reg', 'clock'], 'معتمد': ['c-ok', 'check'], 'مرفوض': ['c-rej', 'x'], 'ملغى': ['c-void', 'x'], 'بانتظار المزامنة': ['c-sync', 'upload'] };
  function chip(s) { var c = CHIP[s] || ['c-void', 'dot']; return '<span class="chip ' + c[0] + '">' + IC[c[1]] + esc(s === 'مسجَّل' ? 'بانتظار الاعتماد' : s) + '</span>'; }
  function lead(icon, tone) { return '<span class="ld t-' + (tone || 'ink') + '">' + IC[icon] + '</span>'; }
  function toneOf(s) { return s === 'معتمد' ? 'green' : s === 'مرفوض' ? 'red' : s === 'ملغى' ? 'gray' : s === 'بانتظار المزامنة' ? 'ink' : 'gold'; }
  function docRow(x, o) {
    o = o || {};
    var v = value(x), st = x.pending ? 'بانتظار المزامنة' : x.status;
    var meta = x.pending ? 'سُجّل ' + when(x.at) + (navigator.onLine === false ? ' بدون إنترنت' : '') :
      st === 'مرفوض' ? 'السبب: ' + (x.reason || '') :
      st === 'معتمد' ? 'اعتُمد ' + when(x.decidedAt || x.at) + (x.id ? ' — في الشيت' : '') : when(x.at) + (x.byName && !isMine(x) ? ' — ' + x.byName : '');
    var late = st === 'مسجَّل' && (Date.now() - x.at) > (S.data.settings.lateDays || 3) * 864e5;
    return '<button class="row" data-act="doc" data-key="' + esc(x.key) + '">' + lead(ICON[x.type], toneOf(st)) +
      '<span class="rm"><span class="rt">' + esc(title(x)) + '</span><span class="rs">' + esc(sub(x)) + '</span>' +
      '<span class="rx' + (st === 'مرفوض' ? ' red' : late ? ' gold' : '') + '">' + esc(meta) + '</span></span>' +
      '<span class="re">' + (v != null ? '<span class="amt' + (x.type === 'cash' && x.dir === 'in' ? ' green' : '') + '">' + money(v) + '</span>' : '') + (o.noChip ? '' : chip(st)) + '</span></button>';
  }
  function head(o) {
    o = o || {};
    var pend = outbox().length;
    return '<header class="head"><div class="head-row">' +
      (o.back ? '<button class="hbtn" data-act="back" aria-label="رجوع">' + IC.back + '</button>' : '<button class="hbtn" data-act="menu" aria-label="القائمة">' + IC.menu + '</button>') +
      '<h1>' + esc(o.title || '') + '</h1>' +
      (o.noSync || !R.notifCount || S.role === 'client' ? '' : (function (n) { return '<button class="hbtn" data-act="go" data-to="notif" aria-label="الإشعارات' + (n ? '، ' + n + ' جديد' : '') + '">' + IC.bell + (n ? '<i class="h-count">' + n + '</i>' : '') + '</button>'; })(R.notifCount())) +
      (o.noSync ? '' : '<button class="hbtn" data-act="sync" aria-label="مزامنة">' + IC.sync + (pend ? '<i class="h-count">' + pend + '</i>' : '') + '</button>') +
      '</div>' + (o.pbar ? pbar() : '') + '<div class="netbar" role="status" hidden></div></header>';
  }
  function pbar() {
    var p = project();
    return '<div class="pbar">' + IC.pin + '<span><b class="ltr">' + esc(p.code || '') + '</b> ' + esc(p.short || p.name || '') + '</span><button data-act="go" data-to="prefs">تغيير' + IC.down + '</button></div>';
  }
  function nav(on) {
    var r = ROLES[S.role], inbox = inboxDocs().length, pend = outbox().length;
    return '<nav class="nav" aria-label="التنقل">' + r.nav.map(function (t) {
      var badge = t[0] === 'inbox' && inbox ? inbox : t[0] === 'mine' && pend ? pend : 0;
      return '<button data-act="tab" data-to="' + t[0] + '"' + (t[0] === on ? ' class="on" aria-current="page"' : '') + '>' + IC[t[2]] + '<span>' + t[1] + '</span>' +
        (badge ? '<i class="dotc">' + badge + '</i>' : '') + '</button>';
    }).join('') + '</nav>';
  }
  function strip() {
    if (LIVE) return '';
    return '<div class="strip">' + IC.info + '<div><b>بيانات عيّنة للتجربة.</b> الأسماء والأرقام وهمية، واللي بتسجّله بيتحفظ على الجهاز ده بس. جرّب الأدوار من القائمة.</div></div>';
  }

  /* ---------- الصور: على الجهاز في IndexedDB، وصور العيّنة رسومات ---------- */
  var mem = {}, dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (res) {
      try {
        var r = indexedDB.open('ess', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('files'); };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { res(null); };
      } catch (e) { res(null); }
    });
    return dbp;
  }
  var blob = {
    put: function (k, v) {
      mem[k] = v;
      return db().then(function (d) { if (!d) return; return new Promise(function (res) { try { var t = d.transaction('files', 'readwrite'); t.objectStore('files').put(v, k); t.oncomplete = res; t.onerror = res; } catch (e) { res(); } }); });
    },
    get: function (k) {
      if (mem[k]) return Promise.resolve(mem[k]);
      return db().then(function (d) {
        if (!d) return null;
        return new Promise(function (res) { try { var q = d.transaction('files').objectStore('files').get(k); q.onsuccess = function () { if (q.result) mem[k] = q.result; res(q.result || null); }; q.onerror = function () { res(null); }; } catch (e) { res(null); } });
      });
    },
    del: function (k) { delete mem[k]; return db().then(function (d) { if (!d) return; try { d.transaction('files', 'readwrite').objectStore('files').delete(k); } catch (e) { } }); }
  };
  /* رسم مستند ورقي مكان صورة العيّنة */
  function docArt(seed, kind) {
    seed = Number(seed) || 0;
    var titles = { qs: 'محضر حصر', sq: 'حصر مقاول باطن', ir: 'طلب استلام أعمال', mt: 'بونة توريد', cash: 'إيصال نقدية', dr: 'تقرير موقع يومي' };
    var bg = ['#B6AC9C', '#A7B1BC', '#C1B4A0', '#9EA8B3', '#B3A793', '#AEB6B0', '#B9B0A2', '#A9B3BD', '#BDB3A6'][seed % 9];
    var rot = [-4, 3, -2, 5, -3, 2, -1, 4, -2][seed % 9], lines = '', scr = '';
    for (var i = 0; i < 6; i++) {
      var y = 58 + i * 15; lines += '<line x1="74" y1="' + y + '" x2="246" y2="' + y + '" stroke="#D3D6DB"/>';
      var x0 = 150 - ((seed * 7 + i * 13) % 60), d = 'M' + x0 + ' ' + (y - 3), x = x0, k = seed + i;
      while (x < 240) { k = (k * 37 + 11) % 97; var w = 7 + k % 6; d += ' q ' + w / 2 + ' ' + ((k % 2) ? -(2 + k % 3) : (2 + k % 3)) + ' ' + w + ' 0'; x += w; }
      scr += '<path d="' + d + '" fill="none" stroke="#1F4FA3" stroke-width="1.5" stroke-linecap="round"/>';
    }
    return '<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice"><rect width="320" height="180" fill="' + bg + '"/>' +
      '<g transform="rotate(' + rot + ' 160 92)"><rect x="66" y="21" width="200" height="152" rx="2" fill="#000" opacity=".2"/><rect x="62" y="16" width="200" height="152" rx="2" fill="#FBFAF6"/>' +
      '<rect x="62" y="16" width="200" height="22" fill="#F4EEDD"/><text x="162" y="32" font-family="Cairo" font-size="12" font-weight="700" fill="#2A2A2A" text-anchor="middle">' + (titles[kind] || 'مستند') + '</text>' +
      lines + scr + '<circle cx="104" cy="140" r="16" fill="none" stroke="#9C7A12" stroke-width="2" opacity=".7"/></g></svg>';
  }
  /* صور المستندات الحقيقية في فولدر خاص على Drive، وبتوصل عن طريق السكريبت بعد التأكد من الدخول، وبتتحفظ على الجهاز */
  var fetching = {};
  function drivePhoto(ref) {
    return blob.get(ref).then(function (v) {
      if (v) return v;
      if (!LIVE || !S.token) return null;
      if (!fetching[ref]) fetching[ref] = post(CFG.API_URL, { action: 'photo', idToken: S.token, id: ref }, 45000).then(function (r) {
        delete fetching[ref];
        if (r && r.ok && r.data) { blob.put(ref, r.data); return r.data; }
        return null;
      });
      return fetching[ref];
    });
  }
  var NOPHOTO = '<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice"><rect width="320" height="180" fill="#E6E2D8"/>' +
    '<text x="160" y="96" font-family="Cairo" font-size="13" font-weight="700" fill="#5F5A50" text-anchor="middle">الصورة مش متاحة دلوقتي</text></svg>';
  function photoHtml(ref, kind) {
    if (!ref) return Promise.resolve('');
    var m = /^sample:(\d+)/.exec(ref);
    if (m) return Promise.resolve(docArt(m[1], kind));
    if (/^drive:/.test(ref)) return drivePhoto(ref).then(function (v) { return v ? '<img alt="" src="' + v + '">' : NOPHOTO; });
    if (/^(https?:|data:)/.test(ref)) return Promise.resolve('<img alt="" src="' + esc(ref) + '">');
    return blob.get(ref).then(function (v) { return v ? '<img alt="" src="' + v + '">' : docArt(3, kind); });
  }
  function fillPhotos(root) {
    (root || document).querySelectorAll('[data-photo]').forEach(function (el) {
      photoHtml(el.getAttribute('data-photo'), el.getAttribute('data-kind')).then(function (h) { if (h) el.innerHTML = h + (el.getAttribute('data-ov') || ''); });
    });
  }

  /* ---------- طابور الإرسال ----------
     كل مستند بيتسجّل بمفتاح فريد ويستنى هنا لحد ما السكريبت يأكّد إنه اتسجّل. من غير نت بيفضل لحد ما النت يرجع. */
  function outbox() { return load('ess_outbox') || []; }
  function saveOutbox(l) { store('ess_outbox', l); }
  var flushing = false;
  function queue(op) {
    var l = outbox(); l.push({ key: op.key, op: op, at: Date.now(), tries: 0 }); saveOutbox(l);
    emit('queued', op);
    setTimeout(flush, 150);
  }
  /* سند المحاسب لحد حده، وسند المدير أو مدير المنظومة، بيتعتمدوا مع التسجيل (نفس قاعدة السكريبت) */
  function cashAuto(d, r) { r = r || S.role; return d.type === 'cash' && !(d.flags && d.flags.length) && (r === 'admin' || r === 'owner' || (r === 'acc' && Number(d.amount) <= (S.data.settings.voucherLimit || 0))); }
  function autoDoc(d, r) { r = r || S.role; return cashAuto(d, r) || d.type === 'ev' || d.type === 'rec' || (d.type === 'pt' && ['acc', 'owner', 'admin'].indexOf(r) >= 0); }
  /* في التجربة: الشيت هو اللي بيدّي الرقم عند الترحيل، فبنقلّده بعدّاد لكل ورقة */
  var SEQ_PREFIX = { qs: ['QS-', 4], sq: ['SQ-', 4], ir: ['IR-', 3], mt: ['MT-', 4], dr: ['DR-', 3], co: ['CO-', 3], pt: ['PTY-', 3] };
  function demoSheetId(x) {
    if (LOG_ONLY.indexOf(x.type) >= 0) return '';
    if (x.type === 'ipc') return R.ipcDemoId ? R.ipcDemoId(x) : '';
    if (x.type === 'nc') { x.type = 'nc'; var pre = { NCR: 'NCR-', SNG: 'SNG-', RFI: 'RFI-', DLY: 'LTR-' }[x.kind] || 'LTR-'; var sq0 = S.data.seq || (S.data.seq = {}), k0 = x.project + '|nc|' + x.kind; sq0[k0] = (sq0[k0] || 0) + 1; return pre + ('000' + sq0[k0]).slice(-3); }
    if (x.type === 'bi' || x.type === 'si') {
      var list = x.type === 'bi' ? S.data.boq : S.data.subItems, mx = 0, re = new RegExp('^' + x.contract + '-B(\\d+)$');
      (list || []).forEach(function (b) { var m = re.exec(b[0]); if (m) mx = Math.max(mx, Number(m[1])); });
      return x.contract + '-B' + ('00' + (mx + 1)).slice(-2);
    }
    var sq = S.data.seq || (S.data.seq = {}), k = x.project + '|' + x.type, n = (sq[k] || 0) + 1; sq[k] = n;
    if (x.type === 'cash') return (x.dir === 'in' ? 'RV-' : 'PV-') + ('0000' + n).slice(-4);
    var p = SEQ_PREFIX[x.type]; return p[0] + ('0000' + n).slice(-p[1]);
  }
  function demoNo() { var sq = S.data.seq || (S.data.seq = {}), n = (sq.app || 0) + 1; sq.app = n; return 'A-' + ('0000' + n).slice(-4); }
  /* تطبيق العملية على البيانات المحلية (في التجربة، أو لحد ما التحديث الجاي يجيب نسخة السيرفر) */
  function applyLocal(op, res) {
    var list = S.data.docs || (S.data.docs = []);
    if (op.action === 'submit') {
      var d = JSON.parse(JSON.stringify(op.doc)); d.key = op.key;
      if (d.type === 'cash') { var ct = cashType(d.kind); d.dir = ct.dir === 'وارد' ? 'in' : ct.dir === 'وارد/منصرف' ? (d.dir === 'in' ? 'in' : 'out') : 'out'; }
      d.no = (res && res.no) || demoNo();
      if (!LIVE && R.guard) R.guard(d);                 /* في التجربة: نفس فحوص السكريبت قبل السند */
      d.status = (res && res.status) || (autoDoc(d) ? 'معتمد' : 'مسجَّل');
      d.at = op.at; d.by = LIVE ? (S.user && S.user.email) || '' : S.role; d.byRole = S.role; d.byName = me().name; d.mine = true;
      d.log = [[op.at, 'سُجّل' + (op.queuedAt ? ' بدون إنترنت' : ''), me().name]];
      if (d.status === 'معتمد') {
        d.id = (res && res.id) || demoSheetId(d); d.decidedBy = me().name; d.decidedAt = Date.now() + 1;
        d.log.push([d.decidedAt, d.id ? 'اعتُمد ضمن حد اعتماده ورُحِّل للشيت برقم ' + d.id : 'اتسجّل واتعتمد', me().name]);
      }
      list.unshift(d); saveDemo(); return d;
    }
    if (op.action === 'resubmit') {
      var x = byKey(op.target); if (!x) return null;
      for (var k in op.doc) x[k] = op.doc[k];
      x.log = (x.log || []).slice();
      x.status = 'مسجَّل'; x.reason = ''; x.note = ''; x.decidedAt = null; x.decidedBy = ''; delete x.approvedQty;
      x.log.push([Date.now(), 'عُدّل وأُعيد إرساله', me().name]);
      saveDemo(); return x;
    }
    return null;
  }
  function flush() {
    if (flushing) return;
    var l = outbox(); if (!l.length) return;
    if (navigator.onLine === false) { paintNet(); return; }
    if (LIVE && (!CFG.WRITE_URL || !tokenFresh())) return;
    flushing = true;
    var e = l[0];
    var send = LIVE ? prepare(e.op).then(function (op) { return post(CFG.WRITE_URL, { action: op.action, idToken: S.token, op: op }); })
      : new Promise(function (res) { setTimeout(function () { res({ ok: true }); }, 650); });
    send.then(function (r) {
      flushing = false;
      var l2 = outbox(), i = -1; l2.forEach(function (x, j) { if (x.key === e.key) i = j; });
      if (r === null) { if (i >= 0) { l2[i].tries++; saveOutbox(l2); } paintNet(); return; }        /* الشبكة: يفضل في الطابور */
      if (!r.ok) {
        if (i >= 0) { l2[i].err = r.message || r.error || 'server'; l2[i].tries++; saveOutbox(l2); }
        toast('السكريبت رفض المستند: ' + (r.message || r.error || '')); render(); return;
      }
      if (i >= 0) l2.splice(i, 1); saveOutbox(l2);
      var d = applyLocal(e.op, r);
      toast(e.op.action === 'resubmit' ? 'وصل التعديل، وراجع للاعتماد.' : d && d.status === 'معتمد'
        ? (d.id ? 'اتسجّل واتعتمد، ورُحِّل للشيت برقم ' + d.id : 'اتسجّل واتعتمد.')
        : 'وصل وبينتظر الاعتماد (' + (d && d.no || '') + ')');
      if (e.op.action === 'submit') emit('sent', d);
      render();
      if (LIVE) bootstrap();
      if (l2.length) setTimeout(flush, 300);
    });
  }
  /* قبل الإرسال الحقيقي: الصورة من الجهاز بتتبعت مع المستند */
  function prepare(op) {
    var o = JSON.parse(JSON.stringify(op)), ref = o.doc && o.doc.photo;
    if (!ref || /^(sample:|https?:|drive:)/.test(ref)) return Promise.resolve(o);
    return blob.get(ref).then(function (v) { if (v) o.doc.photoData = v; return o; });
  }
  /* مستندات الطابور بشكل صفوف (لـ«سجلاتي») */
  function pendingDocs() {
    return outbox().filter(function (e) { return e.op.action === 'submit'; }).map(function (e) {
      var d = JSON.parse(JSON.stringify(e.op.doc)); d.key = e.key; d.id = null; d.no = null; d.pending = true; d.at = e.op.at; d.by = S.role; d.mine = true; d.err = e.err; return d;
    });
  }
  /* قبل ما مستند يتعدّل: هل فيه تعديل ليه لسه في الطابور؟ */
  function queuedFor(key) { return outbox().some(function (e) { return e.op.target === key; }); }

  /* ---------- القرارات (اعتماد/رفض) ----------
     في التجربة بتتطبّق على الجهاز. في التشغيل بتتبعت للسكريبت فورًا (محتاجة نت لأنها قرار وبتكتب في ملف المشروع). */
  function decide(x, kind, extra) {
    extra = extra || {};
    var apply = function (r) {
      var who = me().name, t = Date.now();
      if (kind === 'approve') {
        if (extra.edits) { if (extra.edits.approvedQty !== undefined && extra.edits.approvedQty !== '') x.approvedQty = Number(extra.edits.approvedQty);
          if (extra.edits.result) { x.result = extra.edits.result; x.replyDate = extra.edits.replyDate || today(); } }
        x.status = 'معتمد'; x.decidedBy = who; x.decidedAt = t; x.id = (r && r.id) || demoSheetId(x);
        x.log = (x.log || []).concat([[t, x.id ? 'اعتُمد ورُحِّل لـ«' + SHEET[x.type] + '» برقم ' + x.id : 'اعتُمد', who]]);
      } else {
        x.status = 'مرفوض'; x.reason = extra.reason; x.note = extra.note || ''; x.decidedBy = who; x.decidedAt = t;
        x.log = (x.log || []).concat([[t, 'رُفض: ' + extra.reason, who]]);
      }
      saveDemo(); emit('decided', x); return r;
    };
    if (!LIVE) return Promise.resolve(apply({ ok: true }));
    if (navigator.onLine === false) return Promise.resolve({ ok: false, error: 'offline' });
    return post(CFG.WRITE_URL, { action: kind, idToken: S.token, key: x.key, reason: extra.reason, note: extra.note, edits: extra.edits })
      .then(function (r) { if (r && r.ok) { apply(r); bootstrap(); } return r || { ok: false, error: 'offline' }; });
  }
  /* مين يقرر في المستند (نفس قاعدة السكريبت): محدش يعتمد حاجة سجّلها بنفسه */
  function approvers(x) {
    var up = function () { return x.byRole === 'owner' ? ['admin'] : x.byRole === 'admin' ? ['owner'] : ['owner', 'admin']; };
    if (['co', 'bi', 'si', 'pr', 'pt', 'ipc'].indexOf(x.type) >= 0) return up();
    if (x.type === 'cash' && x.flags && x.flags.length) return up();
    if (x.type === 'ev' || x.type === 'rec' || x.type === 'tk') return [];
    if (x.type === 'cash') {
      var lim = S.data.settings.voucherLimit || 0;
      if (Number(x.amount) > lim) return x.byRole === 'owner' ? ['admin'] : ['owner', 'admin'];
      return x.byRole === 'acc' ? ['owner', 'admin'] : ['acc', 'owner', 'admin'];
    }
    if (x.byRole === 'pm') return ['owner', 'admin'];
    if (x.byRole === 'admin') return ['owner'];
    return ['pm', 'admin'].concat(x.type === 'mt' ? ['acc'] : []);
  }
  function inboxDocs() {
    if (!S.data) return [];
    return docs(function (x) { return x.status === 'مسجَّل' && (x.type === 'tk' ? x.to === myId() : !isMine(x) && approvers(x).indexOf(S.role) >= 0); }).sort(function (a, b) { return a.at - b.at; });
  }

  /* ---------- الدخول (نفس تطبيق البديوي: تحويل لجوجل والرجوع برمز الدخول) ---------- */
  function parseJwt(t) { try { var p = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(decodeURIComponent(escape(atob(p)))); } catch (e) { return null; } }
  function setToken(t) {
    var p = t && parseJwt(t);
    if (!p || p.exp * 1000 < Date.now() + 30000) { S.token = null; S.user = null; try { sessionStorage.removeItem('ess_idt'); } catch (e) { } return false; }
    S.token = t; S.user = { name: p.given_name || p.name || '', email: p.email || '' };
    try { sessionStorage.setItem('ess_idt', t); } catch (e) { }
    return true;
  }
  var REDIRECT = location.origin + location.pathname.replace(/[^/]*$/, '');
  function rnd() { var a = new Uint8Array(16); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function startLogin(silent) {
    var nonce = rnd(), hint = load('ess_hint');
    store('ess_nonce', { n: nonce, at: Date.now(), silent: !!silent, back: location.hash });
    location.assign('https://accounts.google.com/o/oauth2/v2/auth?client_id=' + encodeURIComponent(CFG.CLIENT_ID) +
      '&response_type=id_token&scope=' + encodeURIComponent('openid email profile') + '&redirect_uri=' + encodeURIComponent(REDIRECT) +
      '&nonce=' + nonce + (silent && hint ? '&prompt=none&login_hint=' + encodeURIComponent(hint) : '&prompt=select_account'));
  }
  function finishLogin() {
    var h = location.hash.replace(/^#/, '');
    if (!/(^|&)(id_token|error)=/.test(h)) return false;
    var q = {}; h.split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) q[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); });
    var st = load('ess_nonce') || {}; store('ess_nonce', null);
    history.replaceState(null, '', location.pathname + location.search + (st.back && !/id_token/.test(st.back) ? st.back : '#home'));
    if (q.error) { if (!st.silent) S.loginErr = q.error === 'access_denied' ? 'الدخول اتلغى، أو الحساب ده مش مضاف عند جوجل.' : 'جوجل رفضت طلب الدخول (' + q.error + '). جرّب تاني.'; return true; }
    var p = parseJwt(q.id_token || '');
    if (!p || !st.n || p.nonce !== st.n || Date.now() - st.at > 600000) { S.loginErr = 'طلب الدخول ما اكتملش. جرّب تاني.'; return true; }
    if (setToken(q.id_token)) { store('ess_hint', S.user.email); S.loginErr = ''; S.fresh = true; }
    return true;
  }
  function signOut() {
    if (outbox().length && !confirm('فيه ' + outbox().length + ' مستند لسه ما اتبعتش. لو خرجت هيفضلوا على الجهاز لحد ما تدخل تاني. تخرج؟')) return;
    try { sessionStorage.removeItem('ess_idt'); } catch (e) { }
    store('ess_cache', null); store('ess_hint', null); store('ess_nonce', null);
    S.token = null; S.user = null; S.data = null; S.offline = false; S.dataAt = null; S.noProject = '';
    closeDrawer(); render();
  }
  var ERR = {
    not_allowed: 'الإيميل ده مش في جدول المستخدمين. كلّم مدير المنظومة يضيفه.',
    bad_token: 'جلسة الدخول انتهت. ادخل تاني.', no_token: 'ادخل الأول بحساب جوجل.',
    server: 'حصلت مشكلة في قراءة البيانات. جرّب تاني بعد دقيقة.'
  };
  var OFFLINE_MAX = 3 * 24 * 3600 * 1000, PROBE = 'https://www.gstatic.com/generate_204';
  function usableCache() {
    var c = load('ess_cache'), h = load('ess_hint');
    return c && c.data && c.at && h && c.email === h && Date.now() - c.at < OFFLINE_MAX ? c : null;
  }
  function probe() {
    if (navigator.onLine === false) return Promise.resolve(false);
    return new Promise(function (res) {
      var done = false, ac = window.AbortController ? new AbortController() : null;
      function fin(v) { if (done) return; done = true; clearTimeout(t); if (!v && ac) { try { ac.abort(); } catch (e) { } } res(v); }
      var t = setTimeout(function () { fin(false); }, 3000);
      fetch(PROBE, { mode: 'no-cors', cache: 'no-store', signal: ac ? ac.signal : undefined }).then(function () { fin(true); }, function () { fin(false); });
    });
  }
  function goOffline(c) { S.offline = true; S.dataAt = c.at; S.user = { name: (c.data.user && c.data.user.name) || '', email: c.email }; setData(c.data); render(); }
  function tryLogin(silent) {
    return probe().then(function (up) {
      if (up) { if (silent) { try { sessionStorage.setItem('ess_silent', '1'); } catch (e) { } } return startLogin(silent); }
      if (S.data) { S.offline = true; paintNet(); toast('لسه مفيش اتصال بالنت.'); return; }
      var c = usableCache(); if (c) return goOffline(c);
      S.loginErr = 'مفيش اتصال بالنت. افتح النت وجرّب تاني.'; render();
    });
  }
  function tokenFresh() { var p = S.token && parseJwt(S.token); return !!(p && p.exp * 1000 > Date.now() + 30000); }
  function reconnect() { if (!LIVE) { flush(); return toast(outbox().length ? 'بنبعت اللي في الطابور…' : 'كل حاجة متزامنة.'); } if (tokenFresh()) return bootstrap(true); return tryLogin(true); }
  function post(url, body, ms) {
    var ac = window.AbortController ? new AbortController() : null, timer = setTimeout(function () { if (ac) { try { ac.abort(); } catch (e) { } } }, ms || 45000);
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ac ? ac.signal : undefined })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'server' }; }); }, function () { return null; })
      .then(function (d) { clearTimeout(timer); return d; });
  }
  var loadP = null;
  function bootstrap(manual) {
    if (!LIVE) return Promise.resolve();
    if (S.loading) return loadP || Promise.resolve();
    S.loading = true; S.netErr = false; S.noProject = ''; if (!S.data) render();
    return (loadP = post(CFG.API_URL, { action: 'bootstrap', idToken: S.token, project: load('ess_project') || '' }, 60000).then(function (d) {
      S.loading = false;
      if (d === null) { if (S.data) { S.offline = true; paintNet(); if (manual) toast('لسه مفيش اتصال. اللي ظاهر آخر نسخة اتحمّلت.'); } else { S.netErr = true; render(); } return; }
      if (!d.ok) {
        var code = d.error || 'server';
        if (code === 'no_project') { S.noProject = d.message || 'لسه مفيش مشروع.'; store('ess_cache', null); S.data = null; S.offline = false; render(); return; }
        if (code === 'project_file') { store('ess_project', null); toast(d.message); if (!S.data) { S.netErr = true; render(); } return; }
        if (code === 'not_allowed' || code === 'bad_token' || code === 'no_token') {
          setToken(null);
          if (code !== 'not_allowed' && !S.fresh && load('ess_hint')) return startLogin(true);
          S.loginErr = ERR[code]; store('ess_cache', null); S.data = null; S.offline = false; render();
        } else if (S.data) { toast(ERR.server); paintNet(); }
        else { S.netErr = true; render(); }
        return;
      }
      S.offline = false; S.dataAt = Date.now(); S.noProject = '';
      if (d.user && d.user.name && S.user) S.user.name = d.user.name;
      setData(d); store('ess_project', S.project); store('ess_cache', { at: S.dataAt, email: S.user && S.user.email, data: d }); render(true);
      if (manual) toast('البيانات اتحدّثت.');
      flush(); emit('data');
    }));
  }
  function paintNet() {
    var el = $('.netbar'); if (!el) return;
    var pend = outbox().length, off = navigator.onLine === false || (LIVE && S.offline);
    if (!off && !pend) { el.hidden = true; el.innerHTML = ''; return; }
    el.innerHTML = '<span>' + (off ? 'بتشتغل من غير نت' + (pend ? ' — ' + pend + ' مستند محفوظ على الجهاز وهيتبعت لما النت يرجع' : '') + (LIVE && S.dataAt ? ' · آخر تحديث ' + when(S.dataAt) : '')
      : pend + ' مستند بيتبعت دلوقتي…') + '</span>' + (off ? '' : '<button data-act="sync">إرسال</button>');
    el.hidden = false;
  }

  /* ---------- لوحات الاختيار والتأكيد ---------- */
  var sheetCb = null;
  function openSheet(o) {
    /* o: { title, items: [{v, code, name, sub, end, endCls}], value, search, onPick } */
    var el = $('#sheet');
    sheetCb = o.onPick; S.sheet = o;
    el.className = 'sheet'; el.hidden = false;
    el.innerHTML = '<div class="panel" role="document"><div class="ph"><h2>' + esc(o.title) + '</h2><button data-act="sheet-close" aria-label="إغلاق">' + IC.x + '</button></div>' +
      (o.search === false ? '' : '<label class="srch">' + IC.search + '<input id="sheet-q" type="search" autocomplete="off" aria-label="' + esc('بحث في ' + o.title) + '" placeholder="' + esc(o.ph || 'ابحث بالكود أو الاسم') + '"></label>') +
      '<div class="body" id="sheet-list">' + sheetList('') + '</div></div>';
    setTimeout(function () { var q = $('#sheet-q'); if (q && o.items.length > 7) q.focus(); }, 80);
  }
  function sheetList(q) {
    var o = S.sheet; q = (q || '').trim().toLowerCase();
    var list = o.items.filter(function (it) { return !q || ((it.code || '') + ' ' + it.name + ' ' + (it.sub || '')).toLowerCase().indexOf(q) >= 0; });
    if (!list.length) return '<div class="empty"><b>مفيش نتيجة</b>جرّب كلمة تانية أو جزء من الكود.</div>';
    return list.slice(0, 250).map(function (it) {
      return '<button class="opt' + (it.v === o.value ? ' on' : '') + '" data-act="sheet-pick" data-v="' + esc(it.v) + '">' + (it.code ? '<span class="oc ltr">' + esc(it.code) + '</span>' : '') +
        '<span class="on2">' + esc(it.name) + (it.sub ? '<small>' + esc(it.sub) + '</small>' : '') + '</span>' + (it.end ? '<span class="op ' + (it.endCls || '') + '">' + esc(it.end) + '</span>' : '') +
        (it.v === o.value ? IC.check : '') + '</button>';
    }).join('');
  }
  function closeSheet() { var el = $('#sheet'); el.hidden = true; el.innerHTML = ''; sheetCb = null; S.sheet = null; }
  function confirmBox(o) {
    var el = $('#sheet'); el.className = 'sheet center'; el.hidden = false; S.sheet = null;
    sheetCb = o.onOk;
    el.innerHTML = '<div class="dlg" role="alertdialog" aria-labelledby="dlg-t"><h3 id="dlg-t">' + esc(o.title) + '</h3><p>' + esc(o.text || '') + '</p>' +
      '<div class="acts2"><button class="btn ' + (o.okCls || '') + '" data-act="dlg-ok">' + esc(o.ok || 'تأكيد') + '</button><button class="btn out" data-act="sheet-close">رجوع</button></div></div>';
  }

  /* ---------- الرئيسية ---------- */
  function greet(top, name) {
    var t = Date.now();
    return '<div class="card greet"><div><div class="g1">' + esc(top) + '</div><div class="g2">' + esc(name) + '</div></div>' +
      '<div class="gd">' + dayName(t) + '<b>' + dateShort(t) + '</b></div></div>';
  }
  function hello() { var h = new Date().getHours(); return h < 12 ? 'صباح الخير' : 'مساء الخير'; }
  var ACTS = {
    qs: ['new/qs', 'حصر أعمال', 'كمية منفذة لبند من المقايسة', 'ruler', 'ink'],
    sq: ['new/sq', 'حصر باطن', 'كمية نفذها مقاول باطن', 'hat', 'ink'],
    ir: ['new/ir', 'طلب فحص', 'طلب استلام أعمال', 'clipcheck', 'green'],
    mt: ['new/mt', 'توريد خامات', 'بونة بكمية البونة والميزان', 'truck', 'green'],
    dr: ['new/dr', 'تقرير اليوم', 'العمالة والأعمال والمعوقات', 'cal', 'gold'],
    cash: ['new/cash', 'مصروف أو سند', 'من العهدة أو الخزنة', 'receipt', 'gold']
  };
  function viewSiteHome() {
    var mine = docs(isMine).concat(pendingDocs()), t = today();
    var tdy = mine.filter(function (x) { return iso(x.at) === t; });
    var cnt = function (ty) { return tdy.filter(function (x) { return x.type === ty; }).length; };
    var drToday = docs(function (x) { return x.type === 'dr' && x.date === t && x.status !== 'مرفوض'; }).length + pendingDocs().filter(function (x) { return x.type === 'dr' && x.date === t; }).length;
    var acts = ['qs', 'sq', 'ir', 'mt', 'dr', 'cash'].filter(canSubmit).map(function (k) { return ACTS[k]; });
    var recent = mine.sort(function (a, b) {
      var ra = a.pending ? 0 : a.status === 'مرفوض' ? 1 : 2, rb = b.pending ? 0 : b.status === 'مرفوض' ? 1 : 2;
      return ra - rb || b.at - a.at;
    }).slice(0, 5);
    var rej = mine.filter(function (x) { return x.status === 'مرفوض'; }).length, inbox = inboxDocs().length;
    return head({ title: 'الرئيسية', pbar: true }) + '<main class="view">' + strip() + greet(hello(), me().name) +
      (rej ? '<button class="notice red" data-act="go" data-to="mine">' + IC.bad + '<span><b>' + (rej === 1 ? 'مستند مرفوض' : rej + ' مستندات مرفوضة') + '</b>المس عشان تعدّل وتعيد الإرسال</span>' + IC.next + '</button>' : '') +
      (S.role === 'pm' && inbox ? '<button class="notice" data-act="go" data-to="inbox">' + IC.inbox + '<span><b>' + inbox + ' بانتظار اعتمادك</b>الحصر والفحص والتوريد والتقارير</span>' + IC.next + '</button>' : '') +
      (!drToday && canSubmit('dr') ? '<button class="notice gold" data-act="go" data-to="new/dr">' + IC.cal + '<span><b>تقرير النهارده لسه ما اتسجّلش</b>تقرير واحد لكل يوم: العمالة والأعمال والمعوقات</span>' + IC.next + '</button>' : '') +
      '<div class="tiles">' + acts.map(function (a) {
        return '<button class="tile ' + a[4] + '" data-act="go" data-to="' + a[0] + '"><span class="ti">' + IC[a[3]] + '</span><span class="tt">' + a[1] + '</span><span class="ts">' + esc(a[2]) + '</span></button>';
      }).join('') + '</div>' +
      (R.views.papers ? '<button class="notice" data-act="go" data-to="papers/drawings">' + IC.layers + '<span><b>اللوحات المعتمدة</b>آخر مراجعة لكل لوحة، وبتفتح من غير نت</span>' + IC.next + '</button>' : '') +
      '<div class="sect">اليوم</div><div class="minis">' +
      '<div class="card mini"><b>' + cnt('qs') + '</b><span>حصر</span></div><div class="card mini"><b>' + (cnt('ir') + cnt('sq')) + '</b><span>فحص وباطن</span></div><div class="card mini"><b>' + cnt('mt') + '</b><span>توريدات</span></div>' +
      '</div><div class="sect">آخر ما سجّلته<button class="s" data-act="go" data-to="mine">عرض الكل</button></div>' +
      (recent.length ? '<div class="list boxed">' + recent.map(function (x) { return docRow(x); }).join('') + '</div>' : '<div class="card empty"><b>لم تسجّل شيئًا بعد</b>ابدأ من الأزرار اللي فوق.</div>') +
      '</main>' + nav('home');
  }
  function kpiCard(label, v, subTxt, cls) { return '<div class="card kpi ' + (cls || '') + '"><div class="kl">' + label + '</div><div class="kv">' + v + '</div><div class="ks">' + (subTxt || '') + '</div></div>'; }
  function viewOfficeHome() {
    var r = S.role, p = project(), inbox = inboxDocs(), t = today();
    var tdy = docs(function (x) { return iso(x.at) === t || (x.decidedAt && iso(x.decidedAt) === t); });
    var cashIn = 0, cashOut = 0; tdy.forEach(function (x) { if (x.type === 'cash' && x.status === 'معتمد') { if (x.dir === 'in') cashIn += x.amount; else cashOut += x.amount; } });
    var bal = (S.data.balances || []);
    return head({ title: 'الرئيسية', pbar: true }) + '<main class="view">' + strip() + greet(hello(), me().name) +
      '<div class="sect">بانتظار اعتمادك<span class="s">' + inbox.length + '</span></div>' +
      (inbox.length ? '<div class="list boxed gold-edge">' + inbox.slice(0, 3).map(function (x) { return docRow(x, { noChip: true }); }).join('') +
        (inbox.length > 3 ? '<button class="row more" data-act="go" data-to="inbox">عرض الكل (' + inbox.length + ')</button>' : '') + '</div>'
        : '<div class="card empty" style="padding:22px"><b>لا شيء ينتظرك</b>كل المستندات اتراجعت.</div>') +
      '<div class="sect">' + esc(p.short || p.name || '') + '<button class="s" data-act="go" data-to="dash">اللوحة كاملة</button></div><div class="kgrid">' +
      kpiCard('قيمة العقود', short(p.contract), 'عقود العميل') + kpiCard('المنفذ', short(p.executed), 'الإنجاز ' + pct(p.progress)) +
      kpiCard('المحصّل', short(p.collected), 'على العميل ' + short(p.dueClient)) + kpiCard('النقدية', short(p.cash), 'رصيد المشروع') + '</div>' +
      progressCard(p.progress) +
      (bal.length ? '<div class="sect">الحسابات والعهد</div><div class="list boxed">' + bal.map(function (b) {
        return '<div class="row">' + lead(/عهد/.test(b[0]) ? 'wallet' : /بنك/.test(b[0]) ? 'building' : 'money', b[1] < 0 ? 'red' : 'ink') + '<span class="rm"><span class="rt">' + esc(b[0]) + '</span></span><span class="amt' + (b[1] < 0 ? ' red' : '') + '">' + money(b[1]) + '</span></div>';
      }).join('') + '</div>' : '') +
      '<div class="sect">حركة النهارده</div><div class="list boxed">' +
      '<div class="row">' + lead('money', 'green') + '<span class="rm"><span class="rt">الوارد المعتمد</span></span><span class="amt green">' + money(cashIn) + '</span></div>' +
      '<div class="row">' + lead('money', 'gold') + '<span class="rm"><span class="rt">المنصرف المعتمد</span></span><span class="amt">' + money(cashOut) + '</span></div>' +
      '<div class="row">' + lead('list', 'ink') + '<span class="rm"><span class="rt">مستندات اتسجّلت</span><span class="rs">من الموقع والمكتب</span></span><span class="amt">' + tdy.filter(function (x) { return iso(x.at) === t; }).length + '</span></div></div>' +
      '</main>' + nav('home');
  }
  function progressCard(v) {
    v = Number(v) || 0;
    return '<div class="card pad progc"><div class="pl"><span>نسبة الإنجاز</span><b>' + pct(v) + '</b></div>' +
      '<div class="prog"><i style="width:' + Math.min(100, v * 100).toFixed(1) + '%"></i></div><div class="ps">من قيمة عقود العميل، بأرقام ملف المشروع</div></div>';
  }
  function viewSettings() {
    var ps = S.data.projects || [];
    return head({ title: 'المشروع الحالي', back: true, noSync: true }) + '<main class="view">' +
      '<div class="sect" style="margin-top:2px">اختار المشروع</div><div class="list boxed">' +
      ps.map(function (p) {
        return '<button class="lrow" data-act="project" data-code="' + esc(p.code) + '">' + IC.pin + '<span style="flex:1;min-width:0"><b class="ltr">' + esc(p.code) + '</b> ' + esc(p.short || p.name) + '<small>' + esc(p.status || '') + (p.city ? ' — ' + esc(p.city) : '') + (p.client ? ' — ' + esc(party(p.client).name) : '') + '</small></span>' +
          (p.code === S.project ? '<span class="e" style="color:var(--green)">' + IC.ok + '</span>' : '') + '</button>';
      }).join('') + (ps.length < 2 ? '<div class="lrow" style="color:var(--faint)">' + IC.folder + '<span>أي مشروع يتضاف في «13 المشاريع» ويتسند لك في جدول المستخدمين يظهر هنا</span></div>' : '') + '</div>' +
      '<p class="hint">كل مستند بتسجّله بيروح للمشروع ده. البيانات بتتقري من ملف المشروع نفسه على Google Sheets.</p>' +
      '<div class="sect">الحساب</div><div class="list boxed"><div class="lrow">' + IC.user + '<span>' + esc(me().name) + '<small>' + esc(ROLES[S.role].n) + (me().email ? ' — ' + esc(me().email) : '') + '</small></span></div></div>' +
      '</main>' + nav('prefs');
  }
  function viewLogin() {
    return '<div class="login"><div class="top"><img src="icons/icon-192.png" alt="" width="84" height="84"><b>تطبيق ESS</b><small>ايجيبت سمارت سوليوشن للمقاولات والتوريدات</small><div class="lane" style="margin-top:12px"></div></div>' +
      '<div class="box"><h2>سجّل الدخول للمتابعة</h2><p>الدخول بحساب جوجل المسجّل في جدول المستخدمين.</p>' +
      (S.loginErr ? '<div class="login-err" role="alert">' + esc(S.loginErr) + '</div>' : '') +
      '<button class="btn wide" data-act="login">الدخول بحساب جوجل</button>' +
      '<small style="color:var(--muted);font-size:12px">هتتحوّل لصفحة جوجل وترجع هنا تلقائيًا.</small></div><div class="slogan">BUILD BETTER TOGETHER</div></div>';
  }
  function viewLoading() { return head({ title: 'تطبيق ESS', noSync: true }) + '<main class="view"><div class="skeleton" style="height:64px"></div><div class="skeleton" style="height:150px"></div><div class="skeleton"></div><div class="skeleton"></div></main>'; }
  function viewNetErr() {
    return head({ title: 'تطبيق ESS', noSync: true }) + '<main class="view"><div class="empty"><b>البيانات ما وصلتش</b>اتأكد إن النت شغّال وجرّب تاني.' +
      '<div style="margin-top:16px"><button class="btn" data-act="retry">جرّب تاني</button></div></div></main>';
  }
  function viewNoProject() {
    var u = S.user || {};
    return '<header class="head"><div class="head-row"><h1>تطبيق ESS</h1></div></header><main class="view"><div class="card empty noproj" style="padding:34px 22px">' +
      '<b>لسه مفيش مشروع</b>' + esc(S.noProject) +
      (u.email ? '<small style="display:block;margin-top:10px;color:var(--muted);font-size:12px" class="ltr">' + esc(u.email) + '</small>' : '') +
      '<div style="margin-top:18px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><button class="btn" data-act="retry">تحديث</button>' +
      (LIVE ? '<button class="btn out" data-act="signout">دخول بحساب تاني</button>' : '') + '</div></div></main>';
  }

  /* ---------- التنقل ---------- */
  var R = window.ESS = { S: S, CFG: CFG, LIVE: LIVE, views: {}, acts: {}, inputs: [], changes: [], on: {}, ROLES: ROLES };
  function emit(name, arg) { (R.on[name] || []).forEach(function (f) { try { f(arg); } catch (e) { } }); }
  function route() {
    var h = decodeURIComponent(location.hash.replace(/^#\/?/, '')), p = h.split('/');
    if (p[0] === 'prefs') return { name: 'prefs' };
    if (R.views[p[0]]) return { name: p[0], sub: p[1] || '', arg: p.slice(2).join('/'), ext: true };
    return { name: 'home' };
  }
  var current = null;
  function render(keepScroll) {
    var r = route(), y = window.scrollY;
    if (LIVE && !S.token && !(S.offline && S.data)) { current = { name: 'login' }; app.innerHTML = viewLogin(); return; }
    if (!S.data) { current = { name: 'loading' }; app.innerHTML = S.noProject && !S.loading ? viewNoProject() : S.netErr ? viewNetErr() : viewLoading(); return; }
    var same = current && current.name === r.name && current.sub === r.sub && current.arg === r.arg;
    emit('leave', { from: current, to: r });
    current = r;
    app.innerHTML = r.ext ? R.views[r.name](r) : r.name === 'prefs' ? viewSettings() : ROLES[S.role].home === 'client' && R.views.clienthome ? R.views.clienthome(r) : (ROLES[S.role].home === 'site' ? viewSiteHome() : R.views.officehome ? R.views.officehome(r) : viewOfficeHome());
    track(decodeURIComponent(location.hash.replace(/^#\/?/, '')));
    window.scrollTo(0, keepScroll || same ? y : 0);
    fillPhotos(app); paintNet(); emit('render', r);
  }
  function go(h) { if (location.hash === '#' + h) render(); else location.hash = h; }
  var trail = [];
  function track(k) { var i = trail.lastIndexOf(k); if (i >= 0) trail = trail.slice(0, i + 1); else trail.push(k); }
  function goBack() {
    if (trail.length < 2) return go('');
    if (!CFG.PREVIEW) return history.back();
    trail.pop(); location.replace('#' + trail[trail.length - 1]);
  }
  function inTrail(h) { var i = trail.lastIndexOf(h); return i >= 0 && i < trail.length - 1; }
  function backTo(h) {
    var i = trail.lastIndexOf(h);
    if (i >= 0 && i < trail.length - 1 && !CFG.PREVIEW) return history.go(i - (trail.length - 1));
    if (i >= 0) trail = trail.slice(0, i + 1); else trail.pop();
    location.replace('#' + h);
  }

  /* تغيير المشروع: في التشغيل بيانات المشروع (المقايسة والقوائم والخزنة) بتتحمّل من ملفه */
  function setProject(c) {
    if (!c || c === S.project) return;
    S.project = c; store('ess_project', c);
    if (!LIVE) { setData(S.data); return; }
    { S.data.docs = []; S.data.boq = []; S.data.subItems = []; S.data.balances = []; setData(S.data); S.project = c; bootstrap(); toast('بنحمّل بيانات المشروع…'); }
  }

  /* ---------- القائمة الجانبية ---------- */
  function openDrawer() {
    var d = $('#drawer'), u = me(), r = S.role, pend = outbox().length;
    var items = [['home', 'الرئيسية', 'home']];
    ROLES[r].nav.slice(1).concat(ROLES[r].more || []).forEach(function (t) { if (!items.some(function (x) { return x[0] === t[0]; })) items.push(t); });
    d.innerHTML = '<div class="dr-head">' + IC.mark + '<div><b>تطبيق ESS</b><small>' + esc(u.name) + ' — ' + esc(ROLES[r].n) + '</small></div></div>' +
      '<div style="padding:8px 0">' + items.map(function (t) { return '<button class="dr-item" data-act="nav" data-to="' + t[0] + '">' + IC[t[2]] + '<span>' + t[1] + '</span></button>'; }).join('') +
      '<button class="dr-item" data-act="nav" data-to="all">' + IC.grid + '<span>كل الشاشات<small>خريطة التطبيق</small></span></button>' +
      '<div class="dr-sep"></div>' +
      '<button class="dr-item" data-act="sync">' + IC.sync + '<span>مزامنة<small>' + (pend ? pend + ' مستند في الطابور' : LIVE && S.dataAt ? 'آخر تحديث ' + when(S.dataAt) : 'كل حاجة متزامنة') + '</small></span></button>' +
      '<button class="dr-item" data-act="nav" data-to="prefs">' + IC.pin + '<span>المشروع الحالي<small>' + esc(project().short || project().name || '') + '</small></span></button>' +
      (CFG.PREVIEW ? '' : '<button class="dr-item" data-act="install">' + IC.download + '<span>تثبيت التطبيق على الموبايل</span></button>') +
      (LIVE ? '<button class="dr-item" data-act="signout">' + IC.out + '<span>تسجيل الخروج</span></button>' : '') +
      (LIVE ? '' : '<div class="dr-sep"></div><div class="dr-lab">تجربة الأدوار (بيانات العيّنة)</div><div class="roles">' +
        ['site', 'pm', 'acc', 'owner', 'client'].map(function (k) { return '<button class="' + (k === r ? 'on' : '') + '" data-act="role" data-r="' + k + '">' + ROLES[k].n + '</button>'; }).join('') +
        '</div><button class="dr-item" data-act="reset-demo">' + IC.undo + '<span>إرجاع بيانات العيّنة لأصلها</span></button>') +
      '</div><div class="dr-meta">نسخة <span class="ltr">' + esc(CFG.BUILD || '') + '</span> — Egypt Smart Solution</div>';
    d.hidden = false; $('#drawer-scrim').hidden = false;
    var f = d.querySelector('.dr-item'); if (f) f.focus();
  }
  function closeDrawer() { $('#drawer').hidden = true; $('#drawer-scrim').hidden = true; }
  function install() {
    closeDrawer();
    if (S.installEvt) { S.installEvt.prompt(); S.installEvt = null; return; }
    if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) return toast('التطبيق متثبّت فعلًا على الجهاز ده.');
    if (/iphone|ipad|ipod/i.test(navigator.userAgent)) return toast('من زر المشاركة في Safari اختار «إضافة إلى الشاشة الرئيسية».');
    toast('من قائمة المتصفح (⋮) اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».');
  }

  /* ---------- الأحداث ---------- */
  document.addEventListener('click', function (e) {
    if (e.target.id === 'drawer-scrim') return closeDrawer();
    if (e.target.id === 'sheet') return closeSheet();
    var b = e.target.closest('[data-act]'); if (!b) return;
    var a = b.getAttribute('data-act');
    if (a === 'menu') return openDrawer();
    if (a === 'login') { b.disabled = true; b.textContent = 'بنحوّلك لجوجل…'; return tryLogin(false); }
    if (a === 'retry') { b.disabled = true; return reconnect(); }
    if (a === 'back') return goBack();
    if (a === 'sync') { closeDrawer(); return reconnect(); }
    if (a === 'tab' || a === 'go' || a === 'nav') { var to = b.getAttribute('data-to'); closeDrawer(); return go(to); }
    if (a === 'doc') return go('doc/' + encodeURIComponent(b.getAttribute('data-key')));
    if (a === 'sheet-close') return closeSheet();
    if (a === 'sheet-pick') { var cb = sheetCb, v = b.getAttribute('data-v'); closeSheet(); if (cb) cb(v); return; }
    if (a === 'dlg-ok') { var ok = sheetCb; closeSheet(); if (ok) ok(); return; }
    if (a === 'install') return install();
    if (a === 'signout') return signOut();
    if (a === 'role') { S.role = b.getAttribute('data-r'); store('ess_role', S.role); closeDrawer(); toast('بتجرّب التطبيق دلوقتي كـ' + ROLES[S.role].n); return go('home'); }
    if (a === 'reset-demo') { store('ess_demo_docs', null); store('ess_demo_seq', null); saveOutbox([]); S.data = null; closeDrawer(); setData(JSON.parse(JSON.stringify(window.ESS_SAMPLE))); toast('رجعت بيانات العيّنة لأصلها.'); return go('home'); }
    if (a === 'project') { setProject(b.getAttribute('data-code')); return render(true); }
    if (R.acts[a]) return R.acts[a](b, e);
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'sheet-q') { $('#sheet-list').innerHTML = sheetList(e.target.value); return; }
    for (var i = 0; i < R.inputs.length; i++) if (R.inputs[i](e)) return;
  });
  document.addEventListener('change', function (e) { for (var i = 0; i < R.changes.length; i++) if (R.changes[i](e)) return; });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!$('#sheet').hidden) return closeSheet();
    if (!$('#drawer').hidden) closeDrawer();
  });
  window.addEventListener('hashchange', function () { closeSheet(); render(); });
  window.addEventListener('offline', function () { if (LIVE && S.data) S.offline = true; paintNet(); });
  window.addEventListener('online', function () { emit('online'); if (LIVE && S.offline && tokenFresh()) bootstrap(); flush(); paintNet(); });
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); S.installEvt = e; });

  /* ---------- اللي باقي الملفات بتستخدمه ---------- */
  var X = {
    esc: esc, num: num, qn: qn, money: money, short: short, pct: pct, iso: iso, isoTime: isoTime, today: today, hm: hm, when: when, ago: ago, dateLong: dateLong, dateShort: dateShort, dayName: dayName,
    uid: uid, store: store, load: load, toast: toast, me: me, role: role, canSubmit: canSubmit, project: project, party: party, partyLabel: partyLabel, boq: boq, contract: contract, cashType: cashType,
    docs: docs, byKey: byKey, isMine: isMine, value: value, title: title, sub: sub, chip: chip, lead: lead, docRow: docRow, head: head, nav: nav, strip: strip, kpiCard: kpiCard, progressCard: progressCard,
    go: go, back: goBack, backTo: backTo, render: render, IC: IC, blob: blob, docArt: docArt, photoHtml: photoHtml, fillPhotos: fillPhotos, queue: queue, outbox: outbox, pendingDocs: pendingDocs, queuedFor: queuedFor,
    decide: decide, approvers: approvers, inboxDocs: inboxDocs, openSheet: openSheet, closeSheet: closeSheet, confirmBox: confirmBox, post: post,
    setProject: setProject, TYPE: TYPE, ICON: ICON, SHEET: SHEET, emit: emit, tokenFresh: tokenFresh, typeName: typeName, saveDemo: saveDemo, inTrail: inTrail, cashAuto: cashAuto,
    autoDoc: autoDoc, cur: cur, team: team, myId: myId, LOG_ONLY: LOG_ONLY, NC_NAME: NC_NAME, canDo: function (t) { return (CAN_SUBMIT[S.role] || []).indexOf(t) >= 0; }
  };
  for (var k in X) R[k] = X[k];
  (window.ESS_EXT || []).forEach(function (f) { f(R); });

  /* ---------- التشغيل ---------- */
  if ('serviceWorker' in navigator && !CFG.PREVIEW && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    try { navigator.serviceWorker.register('sw.js').catch(function () { }); } catch (e) { }
  }
  if (!LIVE) {
    var rl = load('ess_role'); if (rl && ROLES[rl]) S.role = rl;
    setData(JSON.parse(JSON.stringify(window.ESS_SAMPLE))); render(); setTimeout(flush, 400);
  } else {
    var came = finishLogin(), savedT = null;
    if (!S.token) { try { savedT = sessionStorage.getItem('ess_idt'); } catch (e) { } if (savedT) setToken(savedT); }
    if (S.token) {
      var c = load('ess_cache'); if (c && c.data && c.email === S.user.email) { S.dataAt = c.at || null; setData(c.data); }
      render(); bootstrap();
    } else {
      var tried = null; try { tried = sessionStorage.getItem('ess_silent'); } catch (e) { }
      var oc = came ? null : usableCache();
      if (!came && !tried && load('ess_hint')) tryLogin(true);
      else if (oc && navigator.onLine === false) goOffline(oc);
      else render();
    }
  }
})();
