/* نماذج الموقع والمكتب: حصر أعمال، حصر باطن، طلب فحص، توريد خامات، سند نقدية، تقرير يومي — وسجلاتي.
   النموذج بيتحفظ مسودة على الجهاز أول بأول، والحفظ بيحط المستند في طابور الإرسال بمفتاح فريد.
   القوائم كلها من ملف المشروع نفسه (المقايسة، بنود الباطن، العقود، 15 القوائم)، بنفس قيم التحقق في الشيت. */
(window.ESS_EXT = window.ESS_EXT || []).push(function (R) {
  'use strict';
  var S = R.S, IC = R.IC, esc = R.esc, num = R.num, qn = R.qn, money = R.money;
  var $ = function (s) { return document.querySelector(s); };
  var F = null, asked = null;
  var FORM = { qs: 'حصر أعمال جديد', sq: 'حصر باطن جديد', ir: 'طلب فحص جديد', mt: 'توريد خامات', cash: 'سند نقدية', dr: 'التقرير اليومي',
    co: 'أمر تغيير', nc: 'ملاحظة أو تأخير', bi: 'بند مقايسة جديد', si: 'بند باطن أو توريد جديد', pt: 'طرف جديد', pr: 'طلب دفع لمقاول', ev: 'تقييم مقاول', rec: 'مطابقة بنكية', tk: 'تكليف بمهمة', ipc: 'مستخلص جديد' };
  var NUMS = ['qty', 'qtyTicket', 'qtyScale', 'amount', 'labor', 'equipment', 'rate', 'delayDays', 'change', 'stmtBalance', 'penalty', 'otherDed', 'clientDoc'];
  var SIGNED = ['change', 'stmtBalance'];
  var PRESETS = [['client', 'دفعة عميل', 'تحصيل من العميل'], ['sub', 'دفعة مقاول', 'صرف لمقاول باطن'], ['partner', 'سلفة أرباح', 'مسحوبات شريك'], ['exp', 'مصروف', 'مصروف موقع'], ['xfer', 'تحويل بين حسابين', 'تحويل بين الحسابات']];
  var NCK = [['NCR', 'عدم مطابقة'], ['SNG', 'ملاحظة تسليم'], ['RFI', 'طلب معلومات'], ['DLY', 'تأخير']];

  /* ---------- حالة النموذج ---------- */
  function fresh(type) {
    var f = { type: type, key: R.uid(), date: R.today(), photo: '', notes: '', loc: null, errs: {} };
    if (type === 'qs') { f.boq = ''; f.area = ''; f.qty = ''; f.ir = ''; f.ref = ''; }
    if (type === 'sq') { f.item = ''; f.qty = ''; f.ir = ''; f.ref = ''; }
    if (type === 'ir') { f.boq = ''; f.area = ''; f.qty = ''; f.exec = 'ESS'; f.inspector = ''; }
    if (type === 'mt') { f.ticket = ''; f.material = ''; f.desc = ''; f.unit = ''; f.qtyTicket = ''; f.qtyScale = ''; f.onAccount = ''; f.party = ''; f.boq = ''; }
    if (type === 'cash') {
      var site = R.role() === 'site' || R.role() === 'pm';
      f.kind = site ? 'مصروف موقع' : ''; f.account = ''; f.dir = 'out'; f.toAccount = ''; f.party = ''; f.contract = ''; f.ipc = ''; f.amount = ''; f.desc = ''; f.ref = '';
      var acc = (S.data.lists.accounts || []), cust = acc.filter(function (a) { return /عهد/.test(a); });
      if (site && cust.length === 1) f.account = cust[0];
    }
    if (type === 'dr') { f.weather = ''; f.labor = ''; f.equipment = ''; f.works = ''; f.materials = ''; f.plan = ''; f.issues = ''; f.safety = ''; f.engineer = R.me().name; }
    if (type === 'cash') { f.preset = ''; f.pr = ''; }
    if (type === 'co') { f.boq = ''; f.change = ''; f.reason = ''; f.clientStatus = 'مقدَّم'; f.clientRef = ''; }
    if (type === 'nc') { f.kind = 'NCR'; f.subject = ''; f.details = ''; f.to = ''; f.priority = 'عادى'; f.due = ''; f.contract = ''; f.ref = ''; f.delayDays = ''; }
    if (type === 'bi' || type === 'si') { f.contract = ''; f.section = ''; f.name = ''; f.unit = ''; f.qty = ''; f.rate = ''; f.co = ''; f.link = ''; }
    if (type === 'pt') { f.name = ''; f.legal = ''; f.ptype = ''; f.spec = ''; f.phone = ''; f.tax = ''; }
    if (type === 'pr') { f.contract = ''; f.amount = ''; f.ipc = ''; f.desc = ''; }
    if (type === 'ev') { f.contract = ''; f.quality = ''; f.time = ''; f.safety = ''; f.coop = ''; }
    if (type === 'rec') { f.account = ''; f.stmtBalance = ''; }
    if (type === 'tk') { f.title = ''; f.to = ''; f.due = ''; f.ref = ''; }
    if (type === 'ipc') { f.contract = ''; f.kind = 'جارى'; f.to = R.today(); f.penalty = ''; f.otherDed = ''; f.dedNote = ''; f.clientDoc = ''; }
    return f;
  }
  function draftKey(t) { return 'ess_draft_' + S.project + '_' + t; }
  function saveDraft() { if (F && !F.edit) { var c = JSON.parse(JSON.stringify(F)); c.errs = {}; R.store(draftKey(F.type), c); } }
  function open(type, editKey) {
    if (editKey) {
      var x = R.byKey(editKey); if (!x) return null;
      if (F && F.edit === editKey) return F;
      var f = fresh(x.type); for (var k in f) if (x[k] !== undefined && k !== 'key' && k !== 'errs') f[k] = x[k];
      f.area = typeof x.loc === 'string' ? x.loc : ''; f.loc = x.gps || null;     /* «loc» في المستند هو المنطقة المكتوبة، والإحداثيات في «gps» */
      f.edit = editKey; f.errs = {}; f.reason = x.reason; f.note = x.note; f.decidedBy = x.decidedBy;
      return (F = f);
    }
    if (F && F.type === type && !F.edit) return F;
    var d = R.load(draftKey(type));
    F = d && d.type === type ? d : fresh(type);
    F.errs = {};
    return F;
  }

  /* ---------- أدوات الحقول ---------- */
  function lab(t, req, tag, k, ctl) {
    var g = ctl ? 'label' : 'div';
    return '<' + g + ' class="fl"' + (k ? ' id="l-' + k + '"' : '') + (ctl ? ' for="' + ctl + '"' : '') + '>' + t + (req ? '<span class="rq" aria-hidden="true">*</span>' : '') + (tag ? '<span class="tag">' + tag + '</span>' : '') + '</' + g + '>';
  }
  function aria(k, hint) {
    var d = ((hint ? 'h-' + k : '') + (F.errs[k] ? ' e-' + k : '')).trim();
    return (F.errs[k] ? ' aria-invalid="true"' : '') + (d ? ' aria-describedby="' + d + '"' : '');
  }
  function err(k) { return F.errs[k] ? '<div class="fe" id="e-' + k + '">' + IC.alert + esc(F.errs[k]) + '</div>' : ''; }
  function refField(k, label, val, sub, ph, req, tag) {
    return '<div class="fld" id="w-' + k + '">' + lab(label, req, tag, k) + '<button type="button" class="fb' + (F.errs[k] ? ' err' : '') + '" id="b-' + k + '" aria-labelledby="l-' + k + ' b-' + k + '"' + (F.errs[k] ? ' aria-describedby="e-' + k + '"' : '') + ' data-act="pick" data-f="' + k + '">' + IC.search +
      (val ? '<span class="v">' + esc(val) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>' : '<span class="plh">' + esc(ph) + '</span>') + IC.down + '</button>' + err(k) + '</div>';
  }
  function numField(k, label, unit, req, hint, tag) {
    return '<div class="fld" id="w-' + k + '">' + lab(label, req, tag || '', k, 'f-' + k) + '<div class="fb' + (F.errs[k] ? ' err' : '') + '"><input id="f-' + k + '" data-f="' + k + '" inputmode="decimal" autocomplete="off"' + aria(k, hint) + ' value="' + esc(F[k]) + '" placeholder="0">' +
      (unit ? '<span class="u">' + esc(unit) + '</span>' : '') + '</div>' + (hint ? '<div class="fh" id="h-' + k + '">' + hint + '</div>' : '') + err(k) + '</div>';
  }
  function textField(k, label, req, ph, long, tag, hint) {
    return '<div class="fld" id="w-' + k + '">' + lab(label, req, tag || '', k, 'f-' + k) + '<div class="fb' + (F.errs[k] ? ' err' : '') + (long ? ' tall' : '') + '">' +
      (long ? '<textarea id="f-' + k + '" data-f="' + k + '" rows="' + (long === true ? 3 : long) + '"' + aria(k, hint) + ' placeholder="' + esc(ph || '') + '">' + esc(F[k]) + '</textarea>' : '<input id="f-' + k + '" data-f="' + k + '" autocomplete="off"' + aria(k, hint) + ' value="' + esc(F[k]) + '" placeholder="' + esc(ph || '') + '">') +
      '</div>' + (hint ? '<div class="fh" id="h-' + k + '">' + hint + '</div>' : '') + err(k) + '</div>';
  }
  function dateField(k, label) {
    k = k || 'date';
    return '<div class="fld" id="w-' + k + '">' + lab(label || 'التاريخ', true, '', k, 'f-' + k) + '<div class="fb' + (F.errs[k] ? ' err' : '') + '"><input type="date" id="f-' + k + '" data-f="' + k + '"' + aria(k) + ' max="' + R.today() + '" value="' + esc(F[k]) + '">' + IC.cal + '</div>' + err(k) + '</div>';
  }
  function autoField(label, id, val) {
    return '<div class="fld">' + lab(label, false, 'تلقائي') + '<div class="fb auto"><span class="v" id="' + id + '">' + val + '</span>' + IC.lock + '</div></div>';
  }
  function seg(k, label, opts, cls, req) {
    return '<div class="fld" id="w-' + k + '">' + (label ? lab(label, req, '', k) : '') + '<div class="seg ' + (cls || '') + '" role="radiogroup"' + (label ? ' aria-labelledby="l-' + k + '"' : '') + '>' + opts.map(function (o) {
      var v = o[0], t = o[1] || o[0];
      return '<button type="button" role="radio" aria-checked="' + (F[k] === v) + '" class="' + (F[k] === v ? 'on' : '') + '" data-act="seg" data-f="' + k + '" data-v="' + esc(v) + '">' + esc(t) + '</button>';
    }).join('') + '</div>' + err(k) + '</div>';
  }
  var SHOT = { qs: 'المحضر', sq: 'محضر الباطن', ir: 'الأعمال أو الطلب', mt: 'البونة', cash: 'الإيصال', dr: 'الموقع', co: 'خطاب العميل أو المحضر', nc: 'الملاحظة', rec: 'كشف البنك' };
  function photoField(label, optional) {
    var input = '<input class="file-in" type="file" id="f-photo-in" accept="image/*" capture="environment">';
    if (F.photo) return '<div class="fld" id="w-photo">' + lab(label, !optional) + '<label for="f-photo-in" class="photo" style="display:block" data-photo="' + esc(F.photo) + '" data-kind="' + F.type + '" data-ov="' + esc('<span class="ov">' + IC.camera + 'إعادة التصوير</span>') + '"></label>' + input + '</div>';
    return '<div class="fld" id="w-photo">' + lab(label, !optional, optional ? 'اختياري' : '') + '<label for="f-photo-in" class="photo-empty' + (F.errs.photo ? ' err' : '') + '">' + IC.camera + '<span>صوّر ' + SHOT[F.type] + '</span><small>بالكاميرا أو من المعرض</small></label>' + input + err('photo') + '</div>';
  }
  function locHtml() {
    var l = F.loc;
    if (!l) return '<span class="ld t-ink">' + IC.pin + '</span><span><b>جارٍ تحديد الموقع…</b><small>اسمح للتطبيق بالموقع لو المتصفح سأل</small></span>';
    if (l.err) return '<span class="ld t-gold">' + IC.pin + '</span><span><b>' + (R.CFG.PREVIEW ? 'الموقع مش متاح في نسخة العرض' : 'تعذّر تحديد الموقع') + '</b><small>المستند هيتسجّل بدون إحداثيات</small></span>' + (R.CFG.PREVIEW ? '' : '<button type="button" data-act="loc">إعادة</button>');
    return '<span class="ld t-green">' + IC.pin + '</span><span><b>التُقط الموقع</b><small>دقة ' + Math.round(l.acc || 0) + ' م — بيتحفظ مع المستند في سجل التطبيق</small></span><button type="button" data-act="loc">تحديث</button>';
  }
  function locField() { return '<div class="fld">' + lab('مكان التسجيل', false, 'تلقائي') + '<div class="locbox" id="f-loc">' + locHtml() + '</div></div>'; }
  function locate() {
    if (!navigator.geolocation) { F.loc = { err: 2 }; return paintLoc(); }
    var f = F;
    navigator.geolocation.getCurrentPosition(function (p) {
      if (F !== f) return;
      F.loc = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }; saveDraft(); paintLoc();
    }, function (e) { if (F !== f) return; F.loc = { err: e.code === 1 ? 1 : 2 }; paintLoc(); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }
  function paintLoc() { var el = $('#f-loc'); if (el) el.innerHTML = locHtml(); }
  function alertBox(cls, html) { return '<div class="alert ' + cls + '">' + IC[{ warn: 'alert', err: 'bad', ok: 'ok', info: 'info' }[cls]] + '<div>' + html + '</div></div>'; }

  /* ---------- حسابات مساعدة ---------- */
  /* المنفّذ من الشيت + اللي اتسجّل من التطبيق ولسه ما اترحّلش (عشان تنبيه تجاوز الكمية) */
  function pendingQty(code, field, exceptKey) {
    var t = field === 'item' ? 'sq' : 'qs';
    return R.docs(function (x) { return x.type === t && x[field] === code && x.status === 'مسجَّل' && x.key !== exceptKey; }).reduce(function (s, x) { return s + (Number(x.qty) || 0); }, 0) +
      R.pendingDocs().filter(function (x) { return x.type === t && x[field] === code; }).reduce(function (s, x) { return s + (Number(x.qty) || 0); }, 0);
  }
  function overHtml() {
    var code = F.type === 'sq' ? F.item : F.boq; if (!code) return '';
    var b = R.boq(code), q = Number(F.qty) || 0;
    if (!b.qty) return '';
    var before = (Number(b.done) || 0) + pendingQty(code, F.type === 'sq' ? 'item' : 'boq', F.edit), after = before + q, r = after / b.qty;
    var bar = '<div class="prog sm"><i style="width:' + Math.min(100, before / b.qty * 100).toFixed(1) + '%"></i><i class="add" style="width:' + Math.max(0, Math.min(100, r * 100) - Math.min(100, before / b.qty * 100)).toFixed(1) + '%"></i></div>';
    var txt = 'المنفّذ قبل ده ' + qn(before) + ' من ' + qn(b.qty) + ' ' + esc(b.unit) + (q ? '، وبعده <b>' + qn(after) + ' (' + num(r * 100, 0) + '%)</b>' : '') + '.';
    return r > 1 ? alertBox('warn', txt + ' الكمية هتعدّي كمية ' + (F.type === 'sq' ? 'عقد الباطن' : 'المقايسة') + '؛ المراجع هيشوف التنبيه.') + bar : '<div class="fh">' + txt + '</div>' + bar;
  }
  function estValue() { var code = F.type === 'sq' ? F.item : F.boq, b = R.boq(code), q = Number(F.qty) || 0; return b.rate && q ? q * b.rate : null; }
  function scaleDiff() { var a = Number(F.qtyTicket), b = Number(F.qtyScale); return a > 0 && b > 0 ? (b - a) / a : null; }
  function balOf(acc) { var r = (S.data.balances || []).filter(function (b) { return b[0] === acc; })[0]; return r ? r[1] : null; }
  function cashInfo() {
    var ct = R.cashType(F.kind), lim = S.data.settings.voucherLimit || 0, a = Number(F.amount) || 0, out = [];
    if (!F.kind) return '';
    if (ct.dir === 'داخلى') out.push(['info', 'تحويل بين حسابين: بيتكتب في المنصرف من «' + esc(F.account || 'الحساب') + '» لـ«' + esc(F.toAccount || 'إلى حساب') + '»، وصافيه على المشروع صفر.']);
    var b = balOf(F.account);
    if (b != null && F.account && (ct.dir !== 'وارد' && !(ct.dir === 'وارد/منصرف' && F.dir === 'in'))) {
      var left = b - a; out.push([left < 0 ? 'warn' : 'ok', 'رصيد «' + esc(F.account) + '» في الشيت ' + money(b) + (a ? '، وبعد السند <b>' + money(left) + '</b>' : '') + '.']);
    }
    var tmp = { type: 'cash', kind: F.kind, amount: a, party: F.party, contract: F.contract, pr: F.pr };
    if (R.guard && R.fin && R.fin.rep()) R.guard(tmp);
    if (a) out.push(R.cashAuto(tmp) ? ['ok', 'السند ده بيتعتمد مع التسجيل ويتكتب في «24 دفتر النقدية» على طول.'] :
      ['info', tmp.flags && tmp.flags.length ? 'السند ده هيروح للمدير يعتمده (فوق الحد أو من غير طلب دفع).' : a > lim ? 'فوق حد اعتماد المحاسب (' + money(lim) + ')، فاعتماده للمدير.' : 'بيروح للمحاسب يعتمده، وبعدها يتكتب في «24 دفتر النقدية».']);
    if (R.fin) (R.fin.cashContext(F) || []).forEach(function (w) { out.push(w); });
    return out.map(function (w) { return alertBox(w[0], w[1]); }).join('');
  }

  /* ---------- النماذج ---------- */
  function viewForm(r) {
    var editKey = r.name === 'edit' ? r.sub : '', type = r.name === 'new' ? r.sub : '';
    if (editKey) { var src = R.byKey(editKey); if (!src || !R.isMine(src) || src.status !== 'مرفوض') return R.views.doc({ name: 'doc', sub: editKey }); }
    if (!editKey && (!FORM[type] || !R.canSubmit(type))) return R.head({ title: 'نموذج', back: true }) + '<main class="view"><div class="empty"><b>النموذج ده مش متاح لدورك</b>ارجع للرئيسية واختار من الأزرار المتاحة.</div></main>' + R.nav('');
    open(type, editKey);
    var b = '', T = F.type;
    if (F.edit) b += '<div class="alert err" style="margin-bottom:12px">' + IC.bad + '<div><b>رفضه ' + esc(F.decidedBy || 'المراجع') + ': ' + esc(F.reason || '') + '</b>' + (F.note ? '<br>«' + esc(F.note) + '»' : '') + '<br>عدّل المطلوب واحفظ؛ المستند يرجع للاعتماد.</div></div>';
    if (T === 'qs') {
      var bq = F.boq ? R.boq(F.boq) : null, v = estValue();
      b += dateField() + refField('boq', 'بند المقايسة', bq ? F.boq + ' — ' + bq.name : '', bq ? (bq.section || '') + ' — العقد ' + (bq.contract || '') : '', 'اختار البند من المقايسة', true) +
        numField('qty', 'الكمية المنفذة', bq ? bq.unit : '', true) + '<div id="f-over">' + overHtml() + '</div>' +
        autoField('القيمة التقديرية بفئة العقد', 'f-value', v != null ? money(v) : '—') +
        textField('area', 'الموقع / المنطقة', false, 'مثال: السور الشرقي — المحور 3', false, 'اختياري') +
        textField('ir', 'رقم طلب الفحص', false, 'IR-012', false, 'اختياري', 'لو الأعمال اتفحصت قبل كده') +
        photoField('صورة المحضر', true) + textField('notes', 'ملاحظات', false, '', 2, 'اختياري') + locField();
    }
    if (T === 'sq') {
      var si = F.item ? R.boq(F.item) : null, v2 = estValue();
      b += dateField() + refField('item', 'بند الباطن', si ? F.item + ' — ' + si.name : '', si ? (si.sub || '') + ' — العقد ' + (si.contract || '') : '', 'اختار البند من بنود الباطن', true) +
        numField('qty', 'الكمية اللي نفذها المقاول', si ? si.unit : '', true) + '<div id="f-over">' + overHtml() + '</div>' +
        autoField('القيمة بفئة الباطن', 'f-value', v2 != null ? money(v2) : '—') +
        textField('ir', 'رقم طلب الفحص', false, 'IR-012', false, 'اختياري') + textField('ref', 'مرجع', false, 'رقم المحضر الورقي', false, 'اختياري') +
        photoField('صورة محضر الباطن', true) + textField('notes', 'ملاحظات', false, '', 2, 'اختياري') + locField();
    }
    if (T === 'ir') {
      var ib = F.boq ? R.boq(F.boq) : null;
      b += dateField() + refField('boq', 'البند', ib ? F.boq + ' — ' + ib.name : '', ib ? (ib.client ? 'بند عميل' : 'بند باطن — ' + (ib.sub || '')) : '', 'بند عميل أو بند باطن', true) +
        numField('qty', 'الكمية المطلوب فحصها', ib ? ib.unit : '', true) +
        refField('exec', 'المقاول المنفذ', F.exec === 'ESS' ? 'ESS — تنفيذ ذاتي' : R.party(F.exec).name, '', 'ESS أو مقاول الباطن', false) +
        textField('area', 'الموقع / المنطقة', false, 'مثال: خزان الحريق — الحوائط', false, 'اختياري') +
        textField('inspector', 'المهندس الفاحص', false, 'ممثل المالك أو الاستشاري', false, 'اختياري') +
        '<div class="fh" style="margin:-4px 2px 12px">النتيجة بيكتبها مدير المشروع وقت الاعتماد، بعد رد الفاحص.</div>' +
        photoField('صورة الأعمال', true) + textField('notes', 'ملاحظات', false, '', 2, 'اختياري') + locField();
    }
    if (T === 'mt') {
      var dfr = scaleDiff(), lists = S.data.lists;
      b += dateField() + textField('ticket', 'رقم الإذن / البونة', false, 'مثال: CN-014', false, 'اختياري') +
        refField('material', 'نوع الخامة', F.material, '', 'حديد، خرسانة، أسمنت…', true) + textField('desc', 'الوصف', false, 'مثال: قطر 12 و 16 مم — خرسانة مسلحة', false, 'اختياري') +
        refField('unit', 'الوحدة', F.unit, '', 'م3، طن، كجم…', true) +
        '<div class="two">' + numField('qtyTicket', 'كمية البونة', F.unit, true) + numField('qtyScale', 'كمية الميزان', F.unit, false, '', 'اختياري') + '</div>' +
        '<div id="f-diff">' + (dfr != null ? (Math.abs(dfr) > 0.03 ? alertBox('warn', 'فرق الميزان عن البونة <b>' + num(dfr * 100, 1) + '%</b>.') : '<div class="fh">فرق الميزان عن البونة ' + num(dfr * 100, 1) + '%.</div>') : '') + '</div>' +
        seg('onAccount', 'على حساب', (lists.onAccount || []).map(function (x) { return [x]; }), 'g3', true) +
        refField('party', 'المورد', F.party ? R.party(F.party).name : '', '', 'اختار المورد', false, 'اختياري') +
        refField('boq', 'البند المرتبط', F.boq ? F.boq + ' — ' + R.boq(F.boq).name : '', '', 'بند من المقايسة', false, 'اختياري') +
        photoField('صورة البونة', false) + textField('notes', 'ملاحظات', false, '', 2, 'اختياري') + locField();
    }
    if (T === 'cash') {
      var ct = R.cashType(F.kind), c = F.contract ? R.contract(F.contract) : null;
      if (R.role() !== 'site') b += '<div class="fld"><div class="fl">اختصار</div><div class="chips flat">' + PRESETS.filter(function (pz) { return (S.data.cashTypes || []).some(function (t) { return t[0] === pz[2]; }); }).map(function (pz) {
        return '<button type="button" class="' + (F.kind === pz[2] ? 'on' : '') + '" data-act="preset" data-v="' + pz[0] + '">' + pz[1] + '</button>'; }).join('') + '</div></div>';
      b += dateField() + refField('kind', 'نوع الحركة', F.kind, F.kind ? ct.dir + ' — ' + (ct.cat || '') : '', 'اختار نوع الحركة', true) +
        (ct.dir === 'وارد/منصرف' && F.kind ? seg('dir', 'الاتجاه', [['in', 'وارد'], ['out', 'منصرف']], 'g2', true) : '') +
        refField('account', ct.dir === 'وارد' ? 'الحساب اللي استلم' : 'الحساب أو العهدة', F.account, balOf(F.account) != null ? 'رصيده ' + money(balOf(F.account)) : '', 'اختار الحساب', true) +
        (ct.dir === 'داخلى' ? refField('toAccount', 'إلى حساب', F.toAccount, balOf(F.toAccount) != null ? 'رصيده ' + money(balOf(F.toAccount)) : '', 'الحساب أو العهدة المحوَّل لها', true) : '') +
        numField('amount', 'المبلغ', 'ج', true) +
        textField('desc', 'البيان', true, ct.dir === 'وارد' ? 'مثال: دفعة رقم 16 تحت الحساب' : 'مثال: نقلات مياه — إيجار لودر', false) +
        (ct.dir !== 'داخلى' ? refField('party', 'الطرف', F.party ? R.party(F.party).name : '', F.party ? R.party(F.party).type : '', 'اختار الطرف', ct.needParty, ct.needParty ? '' : 'اختياري') : '') +
        (ct.dir !== 'داخلى' ? refField('contract', 'العقد', c ? F.contract + ' — ' + c.desc : '', c ? R.party(c.party).name : '', 'اختار العقد', ct.needContract, ct.needContract ? '' : 'اختياري') : '') +
        (F.contract ? textField('ipc', 'المستخلص', false, F.contract + '-07', false, 'اختياري', 'فاضي = على الحساب') : '') +
        (/مقاول باطن/.test(F.kind) ? refField('pr', 'طلب الدفع المعتمد', F.pr ? F.pr + ' — ' + money((R.byNo(F.pr) || {}).amount) : '', F.pr ? (R.byNo(F.pr) || {}).desc || '' : '', 'اختار طلب الدفع', false, 'من غيره يروح للمدير') : '') +
        textField('ref', 'المرجع / رقم التحويل', false, 'رقم الشيك أو التحويل أو الإيصال', false, 'اختياري') +
        '<div id="f-cashinfo">' + cashInfo() + '</div>' +
        photoField('صورة الإيصال', R.role() !== 'site') + textField('notes', 'ملاحظات', false, '', 2, 'اختياري');
    }
    if (T === 'dr') {
      b += dateField('date', 'تاريخ التقرير') + seg('weather', 'الطقس', (S.data.lists.weather || []).map(function (x) { return [x]; }), 'g3') +
        '<div class="two">' + numField('labor', 'عدد العمالة', 'عامل', false) + numField('equipment', 'عدد المعدات', 'معدة', false) + '</div>' +
        textField('works', 'الأعمال المنفذة اليوم', true, 'اكتب كل بند في سطر', 4) +
        textField('materials', 'التوريدات والمواد الواردة', false, '', 2, 'اختياري') + textField('plan', 'الأعمال المخططة لبكرة', false, '', 2, 'اختياري') +
        textField('issues', 'المعوقات / ملاحظات', false, '', 2, 'اختياري') + textField('safety', 'السلامة والصحة المهنية', false, '', 2, 'اختياري') +
        textField('engineer', 'مهندس الموقع', false, '', false) + photoField('صورة من الموقع', true);
    }
    if (T === 'co') {
      var cb = F.boq ? R.boq(F.boq) : null, cv = cb && cb.rate && Number(F.change) ? cb.rate * Number(F.change) : null;
      b += dateField() + refField('boq', 'البند', cb ? F.boq + ' — ' + cb.name : '', cb ? 'التعاقدى ' + qn(cb.qty) + ' ' + cb.unit + ' — المنفّذ ' + qn(cb.done) : '', 'بند من المقايسة', true) +
        numField('change', 'التغيير في الكمية (+ زيادة / − نقص)', cb ? cb.unit : '', true, 'اكتب سالب للنقص، زي -12') +
        autoField('قيمة الأمر بفئة العقد', 'f-value', cv != null ? money(cv) : '—') +
        (cb ? '<div class="fh" id="f-coafter">الكمية بعد الأمر: <b>' + qn((Number(cb.qty) || 0) + (Number(F.change) || 0)) + ' ' + esc(cb.unit) + '</b></div>' : '') +
        textField('reason', 'سبب التغيير', true, 'طلب العميل، تعديل رسم، ظروف موقع…', 2) +
        seg('clientStatus', 'موقف العميل', [['مقدَّم', 'اتقدّم للعميل'], ['معتمد', 'العميل اعتمده']], 'g2', true) +
        (F.clientStatus === 'معتمد' ? textField('clientRef', 'مرجع اعتماد العميل', false, 'رقم الخطاب أو المحضر', false, 'اختياري') : '') +
        photoField('صورة خطاب العميل أو المحضر', true) + textField('notes', 'ملاحظات', false, '', 2, 'اختياري') +
        '<div class="fh">بعد اعتماد المدير بيتكتب في «23 أوامر التغيير». «المعتمد» بس بيزوّد الكمية التعاقدية في المقايسة. لبند جديد خالص استخدم «بند مقايسة جديد».</div>';
    }
    if (T === 'nc') {
      b += seg('kind', 'النوع', NCK, 'g2', true) + dateField() +
        textField('subject', 'الموضوع', true, F.kind === 'DLY' ? 'مثال: تأخير توريد الرخام من المورد' : F.kind === 'RFI' ? 'مثال: منسوب الدرج غير واضح في اللوحة' : 'مثال: شروخ في لياسة الحائط الشمالي', false) +
        textField('details', 'التفاصيل', true, '', 3) +
        (F.kind === 'DLY' ? numField('delayDays', 'أيام التأخير المتوقعة', 'يوم', true, 'بتتسجّل علشان تبقى سند لو طلبت مد مدة') : '') +
        refField('contract', 'العقد / المقاول', F.contract ? F.contract + ' — ' + R.party(R.contract(F.contract).party).name : '', '', 'اختار العقد', false, 'اختياري') +
        textField('ref', 'مرجع (بند / لوحة / مكان)', false, 'C6-B134 أو A-301 أو الدور الأول', false, 'اختياري') +
        textField('to', 'موجّه إلى', false, F.kind === 'RFI' ? 'الاستشاري' : 'المقاول المسؤول', false, 'اختياري') +
        seg('priority', 'الأولوية', [['عادى'], ['عاجل'], ['حرج']], 'g3', true) +
        '<div class="fld" id="w-due">' + '<label class="fl" for="f-due">مطلوب الرد / الإغلاق قبل<span class="tag">اختياري</span></label><div class="fb"><input type="date" id="f-due" data-f="due" value="' + esc(F.due) + '">' + IC.cal + '</div></div>' +
        photoField('صورة', true) + locField() +
        '<div class="fh">بعد الاعتماد بيتكتب في «62 المراسلات والمتابعة» بحالة «مفتوح»، ويتقفل من الشيت لما يتحل.</div>';
    }
    if (T === 'bi' || T === 'si') {
      var bc = F.contract ? R.contract(F.contract) : null, bv = Number(F.qty) * Number(F.rate);
      b += dateField() + refField('contract', T === 'bi' ? 'عقد العميل' : 'عقد الباطن أو أمر التوريد', bc ? F.contract + ' — ' + bc.desc : '', bc ? R.party(bc.party).name : '', 'اختار العقد', true) +
        refField('section', 'القسم', F.section, '', 'رخام، تشطيبات، نجارة…', true) +
        textField('name', 'بيان البند', true, 'مثال: وزرة رخام بيانكو 10 سم — السلم الداخلي', 2) +
        refField('unit', 'الوحدة', F.unit, '', 'م2، م.ط، عدد…', true) +
        '<div class="two">' + numField('qty', T === 'bi' ? 'الكمية التعاقدية' : 'الكمية', F.unit, true) + numField('rate', 'الفئة', R.cur(), true) + '</div>' +
        autoField('القيمة', 'f-value', bv ? money(bv) : '—') +
        (T === 'si' ? refField('link', 'بند العميل المرتبط', F.link ? F.link + ' — ' + R.boq(F.link).name : '', F.link && R.boq(F.link).rate ? 'فئة العميل ' + num(R.boq(F.link).rate) : '', 'علشان هامش البند يتحسب', false, 'اختياري') : '') +
        (T === 'bi' ? textField('co', 'أمر التغيير', false, 'CO-004', false, 'اختياري', 'لو البند جاي من أمر تغيير') : '') +
        '<div id="f-dup">' + (R.fin ? R.fin.itemHints(F) : '') + '</div>' + textField('notes', 'ملاحظات', false, '', 2, 'اختياري') +
        '<div class="fh">الكود بيتعمل لوحده (آخر كود في العقد + 1) لما المدير يعتمد، والبند يتكتب في «' + (T === 'bi' ? '12 المقايسة' : '13 بنود الباطن') + '».</div>';
    }
    if (T === 'pt') {
      b += textField('name', 'الاسم (الشهرة)', true, 'مثال: محمود عبد العال', false) + '<div id="f-dup">' + (R.fin ? R.fin.partyHints(F) : '') + '</div>' +
        seg('ptype', 'النوع', [['عميل'], ['مقاول باطن'], ['مورد'], ['موظف'], ['شريك'], ['أخرى']], 'g3', true) +
        textField('spec', 'التخصص / النشاط', false, 'محارة، رخام، مواد بناء…', false, 'اختياري') + textField('phone', 'التليفون', false, '01xxxxxxxxx', false, 'اختياري') +
        textField('legal', 'الاسم القانوني الكامل', false, '', false, 'اختياري') + textField('tax', 'الرقم الضريبي', false, '', false, 'اختياري') + textField('notes', 'ملاحظات', false, '', 2, 'اختياري') +
        '<div class="fh">بيتضاف في «12 الأطراف» بالملف الرئيسي برقم PTY جديد، وبيظهر في قوائم كل المشاريع.</div>';
    }
    if (T === 'pr') {
      var pc = F.contract ? R.contract(F.contract) : null;
      b += dateField() + refField('contract', 'عقد الباطن أو التوريد', pc ? F.contract + ' — ' + pc.desc : '', pc ? R.party(pc.party).name : '', 'اختار العقد', true) +
        '<div id="f-acct">' + (R.fin ? R.fin.contractCard(F.contract, Number(F.amount) || 0) : '') + '</div>' +
        numField('amount', 'المبلغ المطلوب', R.cur(), true) + textField('ipc', 'مستخلص الباطن', false, (F.contract || 'S1') + '-03', false, 'اختياري') +
        textField('desc', 'سبب الطلب', true, 'مثال: دفعة على أعمال الرخام المعتمدة لحد 30/11', 2) + textField('notes', 'ملاحظات', false, '', 2, 'اختياري') +
        '<div class="fh">المدير بيعتمد الطلب، وبعدها المحاسب يصرف عليه سند «صرف لمقاول باطن» مربوط برقمه. الصرف من غير طلب معتمد بيروح للمدير.</div>';
    }
    if (T === 'ev') {
      var ec = F.contract ? R.contract(F.contract) : null, sc = [['1'], ['2'], ['3'], ['4'], ['5']];
      b += dateField() + refField('contract', 'المقاول والعقد', ec ? F.contract + ' — ' + R.party(ec.party).name : '', ec ? ec.desc : '', 'اختار عقد الباطن', true) +
        seg('quality', 'جودة الشغل', sc, 'g5', true) + seg('time', 'الالتزام بالمواعيد', sc, 'g5', true) + seg('safety', 'السلامة والنظافة', sc, 'g5', true) + seg('coop', 'التعاون والتواصل', sc, 'g5', true) +
        textField('notes', 'ملاحظات', false, 'إيه اللي يتحسّن؟', 2, 'اختياري') + '<div class="fh">1 = ضعيف، 5 = ممتاز. التقييمات بتتجمع في «تقييم المقاولين» علشان تختار مقاولين المشاريع الجاية.</div>';
    }
    if (T === 'rec') {
      var sb = balOf(F.account), df = F.account && String(F.stmtBalance).trim() !== '' ? Number(F.stmtBalance) - (sb || 0) : null;
      b += dateField('date', 'تاريخ الكشف') + refField('account', 'الحساب', F.account, sb != null ? 'رصيده في الشيت ' + money(sb) : '', 'البنك أو إنستاباي أو المحفظة', true) +
        numField('stmtBalance', 'الرصيد في كشف البنك / التطبيق', R.cur(), true, 'اكتب سالب لو الكشف بالسالب') +
        '<div id="f-recdiff">' + (df != null ? (Math.abs(df) < 1 ? alertBox('ok', 'مطابق للشيت.') : alertBox('warn', 'الفرق <b>' + money(df) + '</b> — ' + (df > 0 ? 'الكشف أكتر من الشيت: غالبًا وارد ما اتسجّلش.' : 'الشيت أكتر من الكشف: غالبًا صرف ما اتسجّلش أو اتسجّل على حساب غلط.'))) : '') + '</div>' +
        photoField('صورة كشف البنك', true) + textField('notes', 'ملاحظات', false, 'السندات اللي ناقصة أو المتسجلة غلط', 2, 'اختياري') +
        '<div class="fh">المطابقة بتتحفظ في سجل التطبيق بتاريخها، ومحتاجة تتعمل لكل حساب مرة في الشهر على الأقل.</div>';
    }
    if (T === 'ipc') {
      var ic = F.contract ? R.contract(F.contract) : null, sub = /^[SP]/.test(F.contract || '');
      b += refField('contract', 'العقد', ic ? F.contract + ' — ' + (ic.desc || '') : '', ic ? R.party(ic.party).name : '', 'عقد عميل أو باطن عليه حصر معتمد', true) +
        seg('kind', 'نوع المستخلص', [['جارى'], ['ختامى']], 'g2', true) +
        '<div class="fld" id="w-to"><label class="fl" for="f-to">الحصر المعتمد لحد تاريخ<span class="rq" aria-hidden="true">*</span></label><div class="fb' + (F.errs.to ? ' err' : '') + '"><input type="date" id="f-to" data-f="to" max="' + R.today() + '" value="' + esc(F.to) + '">' + IC.cal + '</div>' +
        '<div class="fh">كل سطر حصر معتمد على العقد لحد التاريخ ده ولسه ما دخلش مستخلص هيدخل.</div>' + err('to') + '</div>' +
        '<div id="f-ipc">' + (R.ipc ? R.ipc.preview(F) : '') + '</div>' +
        '<div class="two">' + numField('penalty', 'غرامات', R.cur(), false, '', 'اختياري') + numField('otherDed', 'خصومات أخرى', R.cur(), false, '', 'اختياري') + '</div>' +
        ((Number(F.penalty) || Number(F.otherDed)) ? textField('dedNote', 'بيان الخصومات', true, 'مثال: غرامة تأخير أسبوعين', false) : '') +
        (sub ? '' : numField('clientDoc', 'قيمة مستند العميل', R.cur(), false, 'لو العميل أو الاستشاري طلّع رقم صافي مختلف', 'اختياري')) +
        dateField('date', 'تاريخ التقديم') + textField('notes', 'ملاحظات', false, '', 2, 'اختياري') +
        '<div class="fh">المدير بيعتمد المستخلص، وبعدها السكريبت بيكتب رقمه على سطور الحصر ويسجل رأسه في «' + (sub ? '33 سجل مستخلصات الباطن' : '30 سجل المستخلصات') + '». الدفعات مش مربوطة بيه.</div>';
    }
    if (T === 'tk') {
      var mate = (R.team() || []).filter(function (u) { return u[0] === F.to; })[0];
      b += textField('title', 'المطلوب', true, 'مثال: سجّل سند الوارد الناقص على إنستاباى', 2) +
        refField('to', 'مين هيعملها', mate ? mate[1] : '', mate ? R.ROLES[mate[2]].n : '', 'اختار حد من فريق المشروع', true) +
        '<div class="fld" id="w-due"><label class="fl" for="f-due">مطلوبة قبل<span class="tag">اختياري</span></label><div class="fb"><input type="date" id="f-due" data-f="due" min="' + R.today() + '" value="' + esc(F.due) + '">' + IC.cal + '</div></div>' +
        textField('ref', 'المرجع', false, 'التنبيه أو المستند اللي المهمة جاية منه', false, 'اختياري') + textField('notes', 'تفاصيل', false, '', 2, 'اختياري') + dateField() +
        '<div class="fh">المهمة بتوصله في صندوق الاعتماد والإشعارات' + (R.LIVE ? ' وعلى الإيميل' : '') + '، وبيقفلها هو لما يخلّص.</div>';
    }
    var foot = '<div class="fbar"><button class="btn" data-act="save">' + IC.check + (F.edit ? 'احفظ وأعد الإرسال' : 'احفظ وأرسل') + '</button><button class="btn out fit" data-act="cancel">' + (F.edit ? 'رجوع' : 'إلغاء') + '</button></div>';
    return R.head({ title: F.edit ? 'تعديل ' + (R.byKey(F.edit).no || '') : FORM[T], back: true, noSync: true, pbar: !F.edit }) +
      '<main class="view form-view"><div class="form">' + b + '</div></main>' + foot;
  }

  /* ---------- الاختيار من القوائم ---------- */
  function pick(k) {
    var L = S.data.lists, items = [], title = '', val = F[k];
    var boqItems = function (client, sub) {
      var out = [];
      if (client) (S.data.boq || []).forEach(function (b) { out.push({ v: b[0], code: b[0], name: b[1], sub: (b[7] ? b[7] + ' — ' : '') + 'المنفّذ ' + qn(b[5]) + ' من ' + qn(b[3]) + ' ' + b[2], end: b[3] && b[5] / b[3] > 1 ? 'تعدّى' : '', endCls: 'red' }); });
      if (sub) (S.data.subItems || []).forEach(function (b) { out.push({ v: b[0], code: b[0], name: b[1], sub: b[7] + ' — المنفّذ ' + qn(b[5]) + ' من ' + qn(b[3]) + ' ' + b[2] }); });
      return out;
    };
    if (k === 'boq') { title = F.type === 'ir' ? 'البند (عميل أو باطن)' : F.type === 'mt' ? 'البند المرتبط' : 'بند المقايسة'; items = boqItems(true, F.type === 'ir'); if (F.type === 'mt') items.unshift({ v: '', name: 'بدون بند' }); }
    if (k === 'item') { title = 'بند الباطن'; items = boqItems(false, true); }
    if (k === 'exec') {
      title = 'المقاول المنفذ';
      items = [{ v: 'ESS', code: 'ESS', name: 'تنفيذ ذاتي — ESS' }].concat((L.parties || []).filter(function (p) { return R.party(p).type === 'مقاول باطن' || !R.party(p).type; })
        .map(function (p) { var o = R.party(p); return { v: p, code: o.code, name: o.name, sub: o.spec }; }));
    }
    if (k === 'party') {
      var want = F.type === 'mt' ? ['مورد'] : null, kind = F.kind || '';
      if (F.type === 'cash') want = /عميل/.test(kind) ? ['عميل'] : /باطن/.test(kind) ? ['مقاول باطن'] : /مورد/.test(kind) ? ['مورد'] : /شريك/.test(kind) ? ['شريك'] : null;
      title = F.type === 'mt' ? 'المورد' : 'الطرف';
      items = (L.parties || []).map(function (p) { var o = R.party(p); return { v: p, code: o.code, name: o.name, sub: [o.type, o.spec].filter(String).join(' — '), w: !want || want.indexOf(o.type) >= 0 }; })
        .sort(function (a, b) { return (b.w ? 1 : 0) - (a.w ? 1 : 0); });
      if (F.type === 'mt' || !R.cashType(F.kind).needParty) items.unshift({ v: '', name: 'بدون طرف' });
    }
    if (k === 'contract' && F.type === 'ipc') {
      title = 'العقد';
      items = (R.ipc ? R.ipc.contractsWithUnbilled() : []).map(function (x) { return { v: x.code, code: x.code, name: x.c.desc || '', sub: R.party(x.c.party).name + ' — حصر من غير مستخلص', end: R.short(x.value) }; });
      if (!items.length) return R.toast(R.fin && R.fin.rep() ? 'مفيش حصر معتمد من غير مستخلص على أي عقد.' : 'لسه بنجيب الحصر من ملف المشروع… جرّب كمان ثواني.');
    }
    else if (k === 'contract' && F.type !== 'cash') {
      title = 'العقد';
      var okc = F.type === 'bi' ? /^C/ : ['si', 'pr', 'ev'].indexOf(F.type) >= 0 ? /^[SP]/ : /./;
      items = (S.data.contracts || []).filter(function (c) { return okc.test(c[0]); }).map(function (c) { return { v: c[0], code: c[0], name: c[3], sub: R.party(c[2]).name + ' — ' + c[4] }; });
      if (F.type === 'nc') items.unshift({ v: '', name: 'بدون عقد' });
    }
    else if (k === 'contract') {
      var kd = F.kind || '', pref = /عميل/.test(kd) ? 'C' : /باطن/.test(kd) ? 'S' : /مورد/.test(kd) ? 'P' : '';
      title = 'العقد';
      items = (S.data.contracts || []).filter(function (c) { return !pref || c[0].charAt(0) === pref; }).filter(function (c) { return !F.party || c[2] === F.party || pref === 'C'; })
        .map(function (c) { return { v: c[0], code: c[0], name: c[3], sub: R.party(c[2]).name + ' — ' + c[4] }; });
      if (!R.cashType(F.kind).needContract) items.unshift({ v: '', name: 'بدون عقد' });
    }
    if (k === 'kind') {
      title = 'نوع الحركة';
      var site = R.role() === 'site';
      items = (S.data.cashTypes || []).filter(function (t) { return !site || t[1] === 'منصرف'; }).map(function (t) { return { v: t[0], name: t[0], sub: t[1] + ' — ' + t[2], end: t[1] === 'وارد' ? 'وارد' : t[1] === 'منصرف' ? 'منصرف' : '', endCls: t[1] === 'وارد' ? 'green' : '' }; });
    }
    if (k === 'account' || k === 'toAccount') {
      title = k === 'account' ? 'الحساب أو العهدة' : 'إلى حساب';
      items = (L.accounts || []).filter(function (a) { return k === 'account' || a !== F.account; }).map(function (a) { var bl = balOf(a); return { v: a, name: a, end: bl != null ? money(bl) : '' }; });
    }
    if (k === 'section') { title = 'القسم'; items = (L.sections || []).map(function (x) { return { v: x, name: x }; }); }
    if (k === 'link') { title = 'بند العميل المرتبط'; items = [{ v: '', name: 'بدون ربط' }].concat(boqItems(true, false)); }
    if (k === 'pr') {
      title = 'طلب الدفع المعتمد';
      items = R.docs(function (x) { return x.type === 'pr' && x.status === 'معتمد' && (!F.contract || x.contract === F.contract); }).map(function (x) {
        var left = (Number(x.amount) || 0) - R.docs(function (y) { return y.type === 'cash' && y.pr === x.no && y.status !== 'مرفوض'; }).reduce(function (s2, y) { return s2 + (Number(y.amount) || 0); }, 0);
        return { v: x.no, code: x.no, name: x.desc, sub: x.contract + ' — المتبقي ' + money(left), end: money(x.amount) }; });
      items.unshift({ v: '', name: 'بدون طلب (يروح للمدير)' });
    }
    if (k === 'to' && F.type === 'tk') { title = 'مين هيعملها'; items = (R.team() || []).map(function (u) { return { v: u[0], name: u[1], sub: R.ROLES[u[2]] ? R.ROLES[u[2]].n : '' }; }); }
    if (k === 'material') { title = 'نوع الخامة'; items = (L.materials || []).map(function (x) { return { v: x, name: x }; }); }
    if (k === 'unit') { title = 'الوحدة'; items = (L.units || []).map(function (x) { return { v: x, name: x }; }); }
    if (!items.length) return R.toast('القائمة دي فاضية في ملف المشروع. كلّم مدير المنظومة.');
    R.openSheet({ title: title, items: items, value: val, search: items.length > 6, onPick: function (v) {
      F[k] = v; delete F.errs[k];
      if (k === 'kind') { var ct = R.cashType(v); if (ct.dir === 'داخلى') { F.party = ''; F.contract = ''; } if (!ct.needContract && F.contract && F.contract.charAt(0) !== (/عميل/.test(v) ? 'C' : 'S')) F.contract = ''; }
      if (k === 'contract' && v && !F.party && F.type === 'cash') { var c = R.contract(v); if (c.party) F.party = c.party; }
      if (k === 'pr' && v) { var rq = R.byNo(v); if (rq) { F.contract = rq.contract; F.party = R.contract(rq.contract).party || F.party; if (!F.amount) F.amount = String(rq.amount); } }
      if (k === 'party' && F.contract && R.contract(F.contract).party !== v && F.contract.charAt(0) !== 'C') F.contract = '';
      if (k === 'material' && !F.unit) { F.unit = /حديد/.test(v) ? ((L.units || []).indexOf('كجم') >= 0 ? 'كجم' : '') : /خرسانة/.test(v) ? 'م3' : ''; }
      saveDraft(); R.render(true);
    } });
  }

  /* ---------- الصورة: تصغير قبل الحفظ ---------- */
  function shrink(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var max = 1600, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        res(c.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('img')); };
      img.src = url;
    });
  }

  /* ---------- التحقق والحفظ ---------- */
  function n(k) { return String(F[k] == null ? '' : F[k]).trim() === '' ? null : Number(F[k]); }
  function validate() {
    var e = {}, T = F.type;
    if (!F.date) e.date = 'اختار التاريخ'; else if (F.date > R.today()) e.date = 'التاريخ ما ينفعش يكون بعد النهارده';
    var pos = function (k, msg) { var v = n(k); if (!(v > 0)) e[k] = msg || 'اكتب رقمًا أكبر من صفر'; };
    var irOk = function () { if (F.ir && !/^IR-\d+$/i.test(String(F.ir).trim())) e.ir = 'رقم طلب الفحص زي IR-012'; };
    if (T === 'qs') { if (!F.boq) e.boq = 'اختار البند'; pos('qty', 'اكتب الكمية المنفذة'); irOk(); }
    if (T === 'sq') { if (!F.item) e.item = 'اختار بند الباطن'; pos('qty', 'اكتب الكمية'); irOk(); }
    if (T === 'ir') { if (!F.boq) e.boq = 'اختار البند'; pos('qty', 'اكتب الكمية'); }
    if (T === 'mt') {
      if (!F.material) e.material = 'اختار نوع الخامة'; if (!F.unit) e.unit = 'اختار الوحدة'; pos('qtyTicket', 'اكتب كمية البونة');
      if (n('qtyScale') != null && !(n('qtyScale') >= 0)) e.qtyScale = 'رقم الميزان مش مقروء';
      if (!F.onAccount) e.onAccount = 'على حساب مين؟'; if (!F.photo) e.photo = 'صوّر البونة قبل الحفظ';
    }
    if (T === 'cash') {
      var ct = R.cashType(F.kind);
      if (!F.kind) e.kind = 'اختار نوع الحركة'; if (!F.account) e.account = 'اختار الحساب'; pos('amount', 'اكتب مبلغًا أكبر من صفر');
      if (!String(F.desc || '').trim()) e.desc = 'اكتب البيان';
      if (ct.dir === 'داخلى') { if (!F.toAccount) e.toAccount = 'اختار الحساب المحوَّل له'; else if (F.toAccount === F.account) e.toAccount = 'اختار حساب غير حساب المصدر'; }
      else { if (ct.needParty && !F.party) e.party = 'النوع ده محتاج الطرف'; if (ct.needContract && !F.contract) e.contract = 'النوع ده محتاج العقد'; }
      if (F.ipc && !/^[CSP]\d{1,2}-\d{2}$/.test(String(F.ipc).trim())) e.ipc = 'كود المستخلص زي ' + (F.contract || 'C1') + '-07';
      if (R.role() === 'site' && !F.photo) e.photo = 'صوّر الإيصال قبل الحفظ';
    }
    if (T === 'cash' && F.kind === 'تحصيل من العميل' && !F.contract) e.contract = 'اربط الدفعة بعقد العميل علشان كشف حسابه يطلع كامل';
    var txt = function (k, m) { if (!String(F[k] || '').trim()) e[k] = m; };
    var anyN = function (k, m) { var v = n(k); if (v == null || isNaN(v)) e[k] = m; return v; };
    if (T === 'co') { if (!F.boq) e.boq = 'اختار البند'; var ch = anyN('change', 'اكتب التغيير'); if (ch === 0) e.change = 'التغيير ما ينفعش يبقى صفر'; txt('reason', 'اكتب السبب'); }
    if (T === 'nc') { txt('subject', 'اكتب الموضوع'); txt('details', 'اكتب التفاصيل'); if (F.kind === 'DLY') pos('delayDays', 'اكتب أيام التأخير'); }
    if (T === 'bi' || T === 'si') { if (!F.contract) e.contract = 'اختار العقد'; if (!F.section) e.section = 'اختار القسم'; txt('name', 'اكتب البيان'); if (!F.unit) e.unit = 'اختار الوحدة'; pos('qty'); pos('rate');
      if (T === 'bi' && F.co && !/^CO-\d{3}$/i.test(String(F.co).trim())) e.co = 'رقم الأمر زي CO-004'; }
    if (T === 'pt') { txt('name', 'اكتب الاسم'); if (!F.ptype) e.ptype = 'اختار النوع'; if (F.phone && !/^[0-9+\s]{7,16}$/.test(F.phone)) e.phone = 'رقم مش مقروء'; if (R.fin && R.fin.partyDup(F)) e.name = 'الطرف ده موجود قبل كده'; }
    if (T === 'pr') { if (!F.contract) e.contract = 'اختار العقد'; pos('amount'); txt('desc', 'اكتب سبب الطلب'); }
    if (T === 'ev') { if (!F.contract) e.contract = 'اختار العقد'; ['quality', 'time', 'safety', 'coop'].forEach(function (k) { if (!F[k]) e[k] = 'اختار من 1 لـ 5'; }); }
    if (T === 'rec') { if (!F.account) e.account = 'اختار الحساب'; anyN('stmtBalance', 'اكتب رصيد الكشف'); }
    if (T === 'tk') { txt('title', 'اكتب المطلوب'); if (!F.to) e.to = 'اختار مين هيعملها'; }
    if (T === 'ipc') {
      if (!F.contract) e.contract = 'اختار العقد';
      if (!F.to) e.to = 'اختار التاريخ'; else if (F.to > R.today()) e.to = 'التاريخ ما ينفعش بعد النهارده';
      ['penalty', 'otherDed', 'clientDoc'].forEach(function (k) { var v = n(k); if (v != null && !(v >= 0)) e[k] = 'رقم مش مقروء'; });
      if ((n('penalty') || n('otherDed')) && !String(F.dedNote || '').trim()) e.dedNote = 'اكتب بيان الخصومات';
      if (F.contract && R.ipc && R.fin.rep() && !R.ipc.unbilled(F.contract, F.to).length) e.contract = 'مفيش حصر معتمد من غير مستخلص على العقد ده لحد التاريخ ده';
    }
    if (T === 'dr') {
      if (!String(F.works || '').trim()) e.works = 'اكتب الأعمال المنفذة';
      ['labor', 'equipment'].forEach(function (k) { var v = n(k); if (v != null && !(v >= 0)) e[k] = 'رقم مش مقروء'; });
      var dup = R.docs(function (x) { return x.type === 'dr' && x.date === F.date && x.status !== 'مرفوض' && x.key !== F.edit; }).length + R.pendingDocs().filter(function (x) { return x.type === 'dr' && x.date === F.date; }).length;
      if (dup) e.date = 'فيه تقرير متسجّل لليوم ده؛ تقرير واحد لكل يوم';
    }
    return e;
  }
  function save() {
    F.errs = validate();
    var keys = Object.keys(F.errs);
    if (keys.length) {
      R.render(true);
      var first = document.getElementById('w-' + keys[0]); if (first) first.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return R.toast(keys.length === 1 ? 'فيه حقل محتاج تكمّله.' : 'فيه ' + keys.length + ' حقول محتاجة تكمّلها.');
    }
    var T = F.type, s = function (k) { return String(F[k] || '').trim(); };
    var d = { type: T, project: S.project, date: F.date, photo: F.photo, notes: s('notes') };
    if (F.loc && !F.loc.err) d.gps = F.loc;
    if (T === 'qs') { d.boq = F.boq; d.qty = n('qty'); d.loc = s('area'); d.ir = s('ir').toUpperCase(); d.ref = s('ref'); }
    if (T === 'sq') { d.item = F.item; d.qty = n('qty'); d.ir = s('ir').toUpperCase(); d.ref = s('ref'); }
    if (T === 'ir') { d.boq = F.boq; d.qty = n('qty'); d.loc = s('area'); d.exec = F.exec || 'ESS'; d.inspector = s('inspector'); }
    if (T === 'mt') { d.ticket = s('ticket'); d.material = F.material; d.desc = s('desc'); d.unit = F.unit; d.qtyTicket = n('qtyTicket'); if (n('qtyScale') != null) d.qtyScale = n('qtyScale'); d.onAccount = F.onAccount; d.party = F.party || ''; d.boq = F.boq || ''; }
    if (T === 'cash') {
      var ct = R.cashType(F.kind);
      d.kind = F.kind; d.account = F.account; d.amount = n('amount'); d.desc = s('desc'); d.ref = s('ref');
      d.dir = ct.dir === 'وارد' ? 'in' : ct.dir === 'وارد/منصرف' ? F.dir : 'out';
      if (ct.dir === 'داخلى') d.toAccount = F.toAccount; else { d.party = F.party || ''; d.contract = F.contract || ''; d.ipc = s('ipc').toUpperCase(); }
    }
    if (T === 'cash' && F.pr && /مقاول باطن/.test(F.kind)) d.pr = F.pr;
    if (T === 'co') { d.boq = F.boq; d.change = n('change'); d.reason = s('reason'); d.clientStatus = F.clientStatus; d.clientRef = s('clientRef'); }
    if (T === 'nc') { d.kind = F.kind; d.subject = s('subject'); d.details = s('details'); d.to = s('to'); d.priority = F.priority || 'عادى'; d.due = F.due || ''; d.contract = F.contract || ''; d.ref = s('ref'); if (F.kind === 'DLY') d.delayDays = n('delayDays'); }
    if (T === 'bi' || T === 'si') { d.contract = F.contract; d.section = F.section; d.name = s('name'); d.unit = F.unit; d.qty = n('qty'); d.rate = n('rate'); if (T === 'bi') d.co = s('co').toUpperCase(); else d.link = F.link || ''; }
    if (T === 'pt') { ['name', 'legal', 'spec', 'phone', 'tax'].forEach(function (k) { d[k] = s(k); }); d.ptype = F.ptype; delete d.photo; }
    if (T === 'pr') { d.contract = F.contract; d.amount = n('amount'); d.ipc = s('ipc').toUpperCase(); d.desc = s('desc'); }
    if (T === 'ev') { d.contract = F.contract; ['quality', 'time', 'safety', 'coop'].forEach(function (k) { d[k] = Number(F[k]); }); }
    if (T === 'rec') { d.account = F.account; d.stmtBalance = n('stmtBalance'); var sb2 = balOf(F.account); d.sysBalance = sb2 || 0; d.diff = Math.round((d.stmtBalance - d.sysBalance) * 100) / 100; }
    if (T === 'ipc') { d.contract = F.contract; d.kind = F.kind || 'جارى'; d.to = F.to; ['penalty', 'otherDed', 'clientDoc'].forEach(function (k) { if (n(k) != null) d[k] = n(k); }); d.dedNote = s('dedNote');
      var pk = R.ipc && R.ipc.calc(F); if (pk) { d.ipcRows = pk.rows.length; d.ipcGross = Math.round(pk.cur * 100) / 100; } delete d.photo; }
    if (T === 'tk') { d.title = s('title'); d.to = F.to; d.due = F.due || ''; d.ref = s('ref'); var tm = (R.team() || []).filter(function (u) { return u[0] === F.to; })[0]; if (tm) { d.toName = tm[1]; d.toRole = tm[2]; } delete d.photo; }
    if (T === 'dr') { d.weather = F.weather || ''; if (n('labor') != null) d.labor = n('labor'); if (n('equipment') != null) d.equipment = n('equipment');
      ['works', 'materials', 'plan', 'issues', 'safety', 'engineer'].forEach(function (k) { d[k] = s(k); }); }
    var op = { action: F.edit ? 'resubmit' : 'submit', key: F.edit ? R.uid() : F.key, target: F.edit || null, at: Date.now(), doc: d };
    if (navigator.onLine === false) op.queuedAt = Date.now();
    var was = F.edit;
    R.queue(op);
    if (!was) R.store(draftKey(T), null);
    F = null;
    R.toast(navigator.onLine === false ? 'اتحفظ على الجهاز، وهيتبعت لما النت يرجع.' : was ? 'التعديل في الطريق للمراجع…' : 'اتحفظ، وبيتبعت دلوقتي…');
    R.backTo('mine');
  }

  /* ---------- سجلاتي ---------- */
  var FILTERS = [['', 'الكل'], ['qs', 'الحصر'], ['sq', 'الباطن'], ['ir', 'الفحص'], ['mt', 'التوريد'], ['cash', 'السندات'], ['dr', 'التقارير'], ['co', 'أوامر التغيير'], ['nc', 'الملاحظات'], ['pr', 'طلبات الدفع'], ['bi', 'بنود جديدة'], ['ev', 'التقييمات'], ['rec', 'المطابقات']];
  function gh(text, n, tone, s) { return '<div class="gh ' + (tone || '') + '">' + esc(text) + (n != null ? '<span class="n">' + n + '</span>' : '') + (s ? '<span class="s">' + s + '</span>' : '') + '</div>'; }
  function viewMine() {
    var f = S.tab.mine || '', inF = function (x) { return !f || x.type === f; };
    var all = R.docs(R.isMine), pend = R.pendingDocs().filter(inF), mine = all.filter(inF);
    var rej = mine.filter(function (x) { return x.status === 'مرفوض'; }), reg = mine.filter(function (x) { return x.status === 'مسجَّل'; }).sort(function (a, b) { return a.at - b.at; }),
      ok = mine.filter(function (x) { return x.status === 'معتمد'; }).sort(function (a, b) { return (b.decidedAt || b.at) - (a.decidedAt || a.at); });
    var types = FILTERS.filter(function (t) { return !t[0] || R.canSubmit(t[0]) || all.some(function (x) { return x.type === t[0]; }); });
    var body = '';
    if (pend.length) body += gh('بانتظار المزامنة', pend.length, '', navigator.onLine === false ? 'تُرسل عند الاتصال' : 'جارٍ الإرسال') + '<div class="list">' + pend.map(function (x) { return R.docRow(x); }).join('') + '</div>';
    if (rej.length) body += gh('مرفوض — يحتاج تعديلك', rej.length, 'red') + '<div class="list">' + rej.map(function (x) { return R.docRow(x); }).join('') + '</div>';
    if (reg.length) body += gh('بانتظار الاعتماد', reg.length, 'gold', 'الأقدم أولًا') + '<div class="list">' + reg.map(function (x) { return R.docRow(x, { noChip: true }); }).join('') + '</div>';
    if (ok.length) body += gh('معتمد ومترحّل للشيت', ok.length, 'green') + '<div class="list">' + ok.slice(0, 30).map(function (x) { return R.docRow(x, { noChip: true }); }).join('') + '</div>';
    if (!body) body = '<div class="empty"><b>مفيش مستندات هنا لسه</b>كل ما تسجّله يظهر هنا بحالته لحد ما يتعتمد ويتكتب في ملف المشروع.</div>';
    return R.head({ title: 'سجلاتي', pbar: true }) + '<div class="chips" role="tablist" aria-label="نوع المستند">' + types.map(function (t) {
      var c = R.pendingDocs().filter(function (x) { return !t[0] || x.type === t[0]; }).length + all.filter(function (x) { return (!t[0] || x.type === t[0]) && x.status === 'مرفوض'; }).length;
      return '<button role="tab" aria-selected="' + (t[0] === f) + '" class="' + (t[0] === f ? 'on' : '') + '" data-act="mine-f" data-t="' + t[0] + '">' + t[1] + (c ? '<span class="cnt">' + c + '</span>' : '') + '</button>';
    }).join('') + '</div><main class="view flush">' + body + '</main>' + R.nav('mine');
  }

  /* ---------- الربط بالنواة ---------- */
  R.views.new = viewForm;
  R.views.edit = viewForm;
  R.views.mine = viewMine;
  R.acts.pick = function (b) { pick(b.getAttribute('data-f')); };
  R.acts.seg = function (b) { var k = b.getAttribute('data-f'), v = b.getAttribute('data-v'); F[k] = F[k] === v && k === 'weather' ? '' : v; delete F.errs[k]; saveDraft(); R.render(true); };
  R.acts.preset = function (b) {
    var v = b.getAttribute('data-v'), pz = PRESETS.filter(function (x) { return x[0] === v; })[0]; if (!pz || !F) return;
    F.kind = pz[2]; F.party = ''; F.contract = ''; F.ipc = ''; F.pr = ''; F.errs = {};
    if (v === 'client') { var cc = (S.data.contracts || []).filter(function (c) { return /^C/.test(c[0]); }); if (cc.length === 1) { F.contract = cc[0][0]; F.party = cc[0][2]; } }
    if (v === 'exp') F.party = '';
    saveDraft(); R.render(true);
    if (R.fin) R.fin.load();
  };
  /* فتح نموذج بقيم جاهزة (من الخزنة أو حسابات المقاولين أو التنبيهات) */
  R.prefill = function (type, vals) { F = fresh(type); for (var k in vals) F[k] = vals[k]; saveDraft(); R.go('new/' + type); };
  R.acts.loc = function () { F.loc = null; asked = F.key; paintLoc(); locate(); };
  R.acts.save = function () { save(); };
  R.acts.cancel = function () {
    var t = F && F.type, ed = F && F.edit;
    if (F && !ed) { R.store(draftKey(t), null); if (F.photo) R.blob.del(F.photo); }
    F = null; R.back();
  };
  R.acts['mine-f'] = function (b) { S.tab.mine = b.getAttribute('data-t'); R.render(); };
  R.inputs.push(function (e) {
    var k = e.target.getAttribute && e.target.getAttribute('data-f'); if (!k || !F) return false;
    var v = e.target.value;
    if (NUMS.indexOf(k) >= 0) { v = v.replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/٫/g, '.').replace(/[−–]/g, '-');
      v = SIGNED.indexOf(k) >= 0 ? v.replace(/[^\d.\-]/g, '').replace(/(?!^)-/g, '') : v.replace(/[^\d.]/g, ''); }
    if (v !== e.target.value) e.target.value = v;
    F[k] = v;
    if (F.errs[k]) { delete F.errs[k]; var w = document.getElementById('e-' + k); if (w) w.remove(); var fb = e.target.closest('.fb'); if (fb) fb.classList.remove('err'); e.target.removeAttribute('aria-invalid'); }
    if ((F.type === 'qs' || F.type === 'sq') && k === 'qty') { var ov = $('#f-over'), fv = $('#f-value'), ev = estValue(); if (ov) ov.innerHTML = overHtml(); if (fv) fv.textContent = ev != null ? money(ev) : '—'; }
    if (F.type === 'mt' && (k === 'qtyTicket' || k === 'qtyScale')) { var df = $('#f-diff'), r = scaleDiff(); if (df) df.innerHTML = r != null ? (Math.abs(r) > 0.03 ? alertBox('warn', 'فرق الميزان عن البونة <b>' + num(r * 100, 1) + '%</b>.') : '<div class="fh">فرق الميزان عن البونة ' + num(r * 100, 1) + '%.</div>') : ''; }
    if (F.type === 'cash' && k === 'amount') { var ci = $('#f-cashinfo'); if (ci) ci.innerHTML = cashInfo(); }
    if (F.type === 'co' && k === 'change') { var cb2 = R.boq(F.boq), fv2 = $('#f-value'), fa = $('#f-coafter'); if (fv2) fv2.textContent = cb2.rate && Number(v) ? money(cb2.rate * Number(v)) : '—'; if (fa) fa.innerHTML = 'الكمية بعد الأمر: <b>' + qn((Number(cb2.qty) || 0) + (Number(v) || 0)) + ' ' + esc(cb2.unit || '') + '</b>'; }
    if ((F.type === 'bi' || F.type === 'si') && (k === 'qty' || k === 'rate')) { var fv3 = $('#f-value'), q3 = Number(F.qty) * Number(F.rate); if (fv3) fv3.textContent = q3 ? money(q3) : '—'; var fd = $('#f-dup'); if (fd && R.fin) fd.innerHTML = R.fin.itemHints(F); }
    if ((F.type === 'bi' || F.type === 'si') && k === 'name') { var fd2 = $('#f-dup'); if (fd2 && R.fin) fd2.innerHTML = R.fin.itemHints(F); }
    if (F.type === 'pt' && (k === 'name' || k === 'phone')) { var fd3 = $('#f-dup'); if (fd3 && R.fin) fd3.innerHTML = R.fin.partyHints(F); }
    if (F.type === 'ipc' && ['to', 'penalty', 'otherDed'].indexOf(k) >= 0) { var fi = $('#f-ipc'); if (fi && R.ipc) fi.innerHTML = R.ipc.preview(F); if ((k === 'penalty' || k === 'otherDed') && !document.getElementById('f-dedNote') && (Number(F.penalty) || Number(F.otherDed))) { saveDraft(); R.render(true); return true; } }
    if (F.type === 'pr' && k === 'amount') { var fa2 = $('#f-acct'); if (fa2 && R.fin) fa2.innerHTML = R.fin.contractCard(F.contract, Number(v) || 0); }
    if (F.type === 'rec' && k === 'stmtBalance') { var rd = $('#f-recdiff'), sb3 = balOf(F.account), d3 = String(v).trim() !== '' && v !== '-' ? Number(v) - (sb3 || 0) : null;
      if (rd) rd.innerHTML = d3 != null ? (Math.abs(d3) < 1 ? alertBox('ok', 'مطابق للشيت.') : alertBox('warn', 'الفرق <b>' + money(d3) + '</b> — ' + (d3 > 0 ? 'الكشف أكتر من الشيت: غالبًا وارد ما اتسجّلش.' : 'الشيت أكتر من الكشف: غالبًا صرف ما اتسجّلش أو اتسجّل على حساب غلط.'))) : ''; }
    saveDraft(); return true;
  });
  R.changes.push(function (e) {
    if (e.target.id !== 'f-photo-in' || !F) return false;
    var file = e.target.files && e.target.files[0]; if (!file) return true;
    var f = F; R.toast('بنجهّز الصورة…');
    shrink(file).then(function (data) {
      if (F !== f) return;
      var k = F.key + ':photo:' + Date.now();
      if (F.photo && F.photo.indexOf(F.key) === 0) R.blob.del(F.photo);
      return R.blob.put(k, data).then(function () { F.photo = k; delete F.errs.photo; saveDraft(); R.render(true); });
    }).catch(function () { R.toast('الصورة ما اتقرتش. جرّب تصوّر تاني.'); });
    return true;
  });
  R.on.render = (R.on.render || []).concat([function (r) {
    if ((r.name === 'new' || r.name === 'edit') && F && ['qs', 'sq', 'ir', 'mt', 'nc'].indexOf(F.type) >= 0 && !F.loc && asked !== F.key) { asked = F.key; locate(); }
    if ((r.name === 'new' || r.name === 'edit') && F && ['cash', 'pr', 'bi', 'si', 'pt', 'ipc'].indexOf(F.type) >= 0 && R.fin) R.fin.load();
  }]);
});
