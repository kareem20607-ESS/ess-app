/* المرحلة 3: أوراق المشروع (5.1 الرئيسية، 5.2 العقد ومرفقاته، 5.3 اللوحات المعتمدة، 5.4 المستخلصات المعتمدة، 5.5 عارض اللوحة، 5.6 رفع ورقة).
   الملفات في فولدر «📎 أوراق المشروع» جنب ملف المشروع على Drive، وكل ملف ليه سطر في «66 أوراق المشروع».
   اللوحة اللي اتفتحت مرة بتتحفظ على الجهاز، فتفتح في الموقع من غير نت. الصور من الكاميرا بتتجمع PDF واحد على الموبايل قبل الرفع. */
(window.ESS_EXT = window.ESS_EXT || []).push(function (R) {
  'use strict';
  var S = R.S, IC = R.IC, esc = R.esc, num = R.num, money = R.money, short = R.short;
  var P = {}, loading = {}, V = { flt: 'all', old: false, ipcTab: 'C', add: null, busy: false, err: '', zoom: 1, view: null };
  var KIND = { dwg: 'لوحة', ipc: 'مستخلص', doc: 'عقد', grt: 'ضمان' };
  var CATS = {
    dwg: ['معمارى', 'إنشائى', 'واجهات', 'كهرباء', 'صحى', 'تكييف', 'لاندسكيب', 'أخرى'],
    doc: ['العقد الموقّع', 'المقايسة التعاقدية', 'المواصفات الفنية', 'محضر تسليم الموقع', 'ملحق عقد', 'أخرى'],
    grt: ['ضمان دفعة مقدمة', 'ضمان حسن تنفيذ', 'ضمان ابتدائى', 'أخرى']
  };
  var DWG_ST = ['للتنفيذ', 'بملاحظات', 'للعلم', 'ملغاة'];
  var REASONS = ['خصم كميات', 'فرق فئات', 'استقطاعات', 'سبب تانى'];
  var REQ_DOCS = ['العقد الموقّع', 'المقايسة التعاقدية', 'المواصفات الفنية', 'محضر تسليم الموقع'];
  var PREFIX = { A: 'معمارى', S: 'إنشائى', F: 'واجهات', E: 'كهرباء', P: 'صحى', M: 'تكييف', L: 'لاندسكيب' };

  function role() { return R.role(); }
  function canSee() { return role() !== 'client'; }
  function canUp(kind) { var r = role(); if (['pm', 'owner', 'admin'].indexOf(r) >= 0) return true; return r === 'acc' && kind !== 'dwg'; }
  function siteOnly() { return role() === 'site'; }
  function dmy(s) { return s ? R.dateShort(R.isoTime(String(s).slice(0, 10))) + (String(s).slice(0, 4) !== String(new Date().getFullYear()) ? ' ' + String(s).slice(0, 4) : '') : '—'; }
  function slash(s) { return s ? String(s).slice(0, 10).split('-').reverse().join('/') : '—'; }
  function daysTo(s) { return s ? Math.round((R.isoTime(s) - R.isoTime(R.today())) / 864e5) : null; }

  /* ---------- البيانات ---------- */
  function key(p) { return 'ess_pap_' + (p || S.project); }
  function pap() {
    if (P[S.project]) return P[S.project];
    var c = R.load(key()); if (c && c.project === S.project) { P[S.project] = c; return c; }
    return null;
  }
  function loadP(force) {
    var p = S.project; if (!p || !S.data || !canSee()) return Promise.resolve(null);
    var have = P[p];
    if (!force && have && Date.now() - (have.at || 0) < 3 * 60e3) return Promise.resolve(have);
    if (loading[p]) return loading[p];
    var done = function (d) {
      loading[p] = null;
      if (d && d.ok) { d.at = d.at || Date.now(); P[p] = d; R.store(key(p), d); if (S.project === p) setTimeout(function () { R.render(true); }, 0); }
      else if (d && !d.ok) { V.loadErr = d.message || 'الأوراق ما وصلتش.'; R.render(true); }
      return d;
    };
    if (!R.LIVE) return Promise.resolve(done(demoPapers()));
    if (navigator.onLine === false || !R.tokenFresh()) return Promise.resolve(have || null);
    return (loading[p] = R.post(R.CFG.API_URL, { action: 'papers', idToken: S.token, project: p }, 60000).then(done, function () { loading[p] = null; return null; }));
  }
  function wait() {
    var d = pap();
    if (d) { if (Date.now() - (d.at || 0) > 3 * 60e3) loadP(); return ''; }
    loadP();
    if (V.loadErr) return '<div class="alert err">' + IC.alert + '<div>' + esc(V.loadErr) + '</div></div><button class="btn" data-act="pap-reload">جرّب تاني</button>';
    return '<div class="card pad empty-lite">' + IC.folder + '<b>بنجيب أوراق المشروع…</b><span>من «66 أوراق المشروع» وفولدر المشروع على Drive.' + (navigator.onLine === false ? ' محتاجة نت أول مرة.' : '') + '</span></div>';
  }
  function rows(kind) { return ((pap() || {}).rows || []).filter(function (x) { return !kind || x.kind === kind; }); }
  function byCode(code) { return rows().filter(function (x) { return x.code === code; })[0] || null; }
  function contractsX() {
    var d = pap() || {};
    if (d.contracts && d.contracts.length) return d.contracts.map(function (c) { return { code: c[0], kind: c[1], party: c[2], desc: c[3], sign: c[4], start: c[5], days: c[6], finish: c[7], status: c[8], value: c[9], adv: c[10], ret: c[11] }; });
    return (S.data.contracts || []).map(function (c) { return { code: c[0], kind: c[1], party: c[2], desc: c[3], status: c[4] }; });
  }
  function clientContract() { var cs = contractsX(); return cs.filter(function (c) { return /^C/.test(c.code); })[0] || cs[0] || null; }

  /* اللوحات: آخر مراجعة لكل رقم هي الساريّة (لو مش ملغاة)، والأقدم مستبدلة */
  function drawingSets() {
    var by = {};
    rows('dwg').forEach(function (x) { (by[x.ref] = by[x.ref] || []).push(x); });
    return Object.keys(by).map(function (k) {
      var revs = by[k].sort(function (a, b) { return (b.rev || 0) - (a.rev || 0) || (b.code > a.code ? 1 : -1); });
      return { ref: k, cur: revs[0], live: revs[0].status !== 'ملغاة', revs: revs, cat: revs[0].cat || 'أخرى' };
    }).sort(function (a, b) { return a.ref < b.ref ? -1 : 1; });
  }
  function isCurrent(x) { var s = drawingSets().filter(function (d) { return d.ref === x.ref; })[0]; return !!(s && s.cur.code === x.code); }
  function isNew(x) { return x.upAt && daysTo(x.upAt) >= -7; }

  /* ---------- الملفات على الجهاز ---------- */
  function bkey(x) { return 'pap:' + S.project + ':' + x.code; }
  function offList() { return R.load('ess_pap_off') || {}; }
  function isOff(x) { return !!offList()[bkey(x)]; }
  function markOff(x, on) { var o = offList(); if (on) o[bkey(x)] = Date.now(); else delete o[bkey(x)]; R.store('ess_pap_off', o); }
  function b64ToBlob(b64, mime) {
    var bin = atob(b64), n = bin.length, a = new Uint8Array(n);
    for (var i = 0; i < n; i++) a[i] = bin.charCodeAt(i);
    return new Blob([a], { type: mime || 'application/pdf' });
  }
  var getting = {};
  function getFile(x) {
    return R.blob.get(bkey(x)).then(function (v) {
      if (v) { if (!isOff(x)) markOff(x, true); return v; }
      if (!R.LIVE) return null;
      if (navigator.onLine === false || !R.tokenFresh()) return null;
      var k = bkey(x);
      if (!getting[k]) getting[k] = R.post(R.CFG.API_URL, { action: 'paperFile', idToken: S.token, project: S.project, code: x.code }, 120000).then(function (r) {
        delete getting[k];
        if (!r || !r.ok) { V.fileErr = (r && r.message) || 'الملف ما وصلش.'; return null; }
        var b = b64ToBlob(r.data, r.mime);
        return R.blob.put(k, b).then(function () { markOff(x, true); return b; });
      });
      return getting[k];
    });
  }
  function bulkOffline(btn) {
    var list = drawingSets().filter(function (d) { return d.live && !isOff(d.cur); }).map(function (d) { return d.cur; });
    if (!list.length) return R.toast('كل اللوحات السارية متاحة من غير نت.');
    if (!R.LIVE) { list.forEach(function (x) { markOff(x, true); }); R.toast('اتحفظت ' + list.length + ' لوحة على الجهاز.'); return R.render(true); }
    if (navigator.onLine === false) return R.toast('محتاج نت عشان تحمّل اللوحات.');
    var i = 0, ok = 0;
    btn.disabled = true;
    (function next() {
      if (i >= list.length) { R.toast('اتحفظت ' + ok + ' من ' + list.length + ' لوحة على الجهاز.'); return R.render(true); }
      btn.textContent = 'بنحمّل ' + (i + 1) + ' من ' + list.length + '…';
      getFile(list[i++]).then(function (b) { if (b) ok++; next(); });
    })();
    preloadPdfJs();
  }

  /* ---------- أجزاء مشتركة ---------- */
  function shell(title, body, o) {
    o = o || {};
    var on = (R.ROLES[role()].nav || []).some(function (t) { return t[0] === 'papers'; }) ? 'papers' : '';
    return R.head({ title: title, back: o.back !== false, pbar: true }) + '<main class="view' + (o.cls ? ' ' + o.cls : '') + '">' + body + '</main>' + (o.bar || R.nav(on));
  }
  function chipSt(s) {
    var c = s === 'للتنفيذ' || s === 'الأصل' || s === 'مطابق' || s === 'موقّع' || s === 'ساري' || s === 'مطابقة' ? 'c-ok' : s === 'بملاحظات' || s === 'جديد' || s === 'مش موقّع' || s === 'ينتهى قريب' ? 'c-reg' : s === 'ناقص' || s === 'ناقص النسخة' || s === 'منتهى' ? 'c-rej' : 'c-void';
    return '<span class="chip ' + c + '">' + esc(s) + '</span>';
  }
  function upBtn(kind, extra, label) {
    if (!canUp(kind)) return '';
    return '<button class="btn wide" data-act="go" data-to="papers/add/' + kind + (extra ? '/' + encodeURIComponent(extra) : '') + '">' + IC.upload + esc(label || 'ارفع ورقة') + '</button>';
  }
  function fresh() {
    var d = pap(); if (!d || !R.LIVE) return '';
    return '<p class="hint">آخر تحديث ' + esc(R.when(d.at)) + ' — <button class="lnk" data-act="pap-reload">حدّث دلوقتي</button></p>';
  }

  /* ---------- 5.1 أوراق المشروع ---------- */
  function signedFor(code) { return rows('doc').filter(function (x) { return x.contract === code && x.cat === 'العقد الموقّع'; }); }
  function ipcRep() { var r = R.fin && R.fin.rep(); return r ? (r.ipcs || []) : null; }
  function missingIpc() {
    var l = ipcRep(); if (!l) return [];
    var have = {}; rows('ipc').forEach(function (x) { have[x.ipc] = 1; });
    return l.filter(function (x) { return x[6] === 'معتمد' && !have[x[0]]; });
  }
  function grtState(x) { var d = daysTo(x.expiry); return d == null ? '' : d < 0 ? 'منتهى' : d <= 30 ? 'ينتهى قريب' : 'ساري'; }
  function viewHome() {
    if (!canSee()) return shell('أوراق المشروع', '<div class="empty"><b>الشاشة دي للفريق</b>العميل بيشوف كشف حسابه ومستخلصاته من الرئيسية.</div>');
    var w = wait(); if (w) return shell('أوراق المشروع', w, { back: false });
    if (siteOnly()) return viewDrawings();
    if (R.fin && !R.fin.rep()) R.fin.load();
    var d = pap(), cc = clientContract(), cts = contractsX(), sets = drawingSets(), live = sets.filter(function (s) { return s.live; });
    var docsN = rows('doc').length, grts = rows('grt'), miss = missingIpc(), l = ipcRep() || [];
    var newN = live.filter(function (s) { return isNew(s.cur); }).length, lastDw = live.map(function (s) { return s.cur.date; }).sort().pop();
    var unsigned = cts.filter(function (c) { return !signedFor(c.code).length; });
    var soon = grts.filter(function (x) { return /منتهى|قريب/.test(grtState(x)); });
    var card = cc ? '<button class="card cashc tap" data-act="go" data-to="papers/contract/' + esc(cc.code) + '"><div class="cl">العقد • ' + esc(R.party(cc.party).name) + '</div>' +
      '<div class="pc-h"><b class="cv" style="font-size:20px">' + esc(cc.code) + ' — ' + esc(R.project().short || R.project().name || '') + '</b>' + chipSt(cc.status === 'موقّع' ? 'ساري' : (cc.status || '—')) + '</div>' +
      '<div class="pc-g"><div><small>قيمة العقد</small><b>' + num(cc.value || R.project().contract || 0) + '</b></div><div><small>البدء</small><b class="ltr">' + slash(cc.start || (d.proj || {}).start) + '</b></div></div>' +
      '<div class="cr"><span>' + ((cc.days || (d.proj || {}).duration) ? 'المدة ' + num(cc.days || d.proj.duration) + ' يوم — التسليم ' + slash(cc.finish || (d.proj || {}).finish) : 'المدة والتسليم المخطط مش متسجلين') + '</span>' + IC.next + '</div></button>' : '';
    var sec = function (to, icon, t, s, end) { return '<button class="row" data-act="go" data-to="' + to + '">' + R.lead(icon, 'ink') + '<span class="rm"><span class="rt">' + t + '</span><span class="rs">' + s + '</span></span><span class="re">' + (end || '') + '</span>' + IC.next + '</button>'; };
    var cl = l.filter(function (x) { return /^C/.test(x[1]) && x[6] !== 'ملغى'; }).length, sb = l.filter(function (x) { return /^[SP]/.test(x[1]) && x[6] !== 'ملغى'; }).length;
    var att = [];
    if (unsigned.length) att.push(['red', 'sign', unsigned.length + ' عقد من غير نسخة موقّعة مرفوعة', 'ارفع النسخ الموقّعة من «العقد ومرفقاته»', 'papers/contract']);
    if (miss.length) att.push(['red', 'stmt', miss.length + ' مستخلص معتمد من غير النسخة الموقّعة', 'ارفع النسخة اللي العميل أو المقاول مضى عليها', 'papers/ipcs']);
    if (d.proj && !d.proj.duration && !(cc && cc.days)) att.push(['gold', 'clock', 'تاريخ التعاقد والمدة فاضيين', 'من غيرهم مفيش جدول زمنى ولا حساب تأخير — «10 بيانات المشروع»', 'papers/contract']);
    soon.forEach(function (x) { att.push([grtState(x) === 'منتهى' ? 'red' : 'gold', 'shield', x.cat + ' ' + x.contract + ' — ' + (grtState(x) === 'منتهى' ? 'انتهى' : 'بينتهى') + ' ' + dmy(x.expiry), money(x.value) + (x.ref ? ' — ' + x.ref : ''), 'papers/grt']); });
    var body = card +
      '<div class="sect">الأوراق<span class="s">بتتحدث مع كل رفع</span></div><div class="list boxed">' +
      sec('papers/contract', 'sign', 'العقد ومرفقاته', cts.length + ' عقد • ' + docsN + ' مستند') +
      sec('papers/drawings', 'layers', 'اللوحات المعتمدة', live.length + ' سارية' + (lastDw ? ' • آخر اعتماد ' + slash(lastDw) : ''), newN ? '<span class="chip c-reg">جديد ' + newN + '</span>' : '') +
      sec('papers/ipcs', 'stmt', 'المستخلصات المعتمدة', 'عميل ' + cl + ' • باطن ' + sb, miss.length ? '<span class="chip c-rej">ناقص ' + miss.length + '</span>' : '') +
      sec('papers/grt', 'shield', 'خطابات الضمان', grts.length ? grts.length + ' خطاب' : 'مفيش خطابات', soon.length ? '<span class="chip c-reg">' + soon.length + ' قريب</span>' : '') + '</div>' +
      (att.length ? '<div class="sect">محتاج انتباه<span class="s">' + att.length + '</span></div>' + att.map(function (a) {
        return '<button class="notice' + (a[0] === 'red' ? ' red' : ' gold') + '" data-act="go" data-to="' + a[4] + '">' + IC[a[1]] + '<span><b>' + esc(a[2]) + '</b>' + esc(a[3]) + '</span>' + IC.next + '</button>';
      }).join('') : '') +
      '<div style="height:12px"></div>' + upBtn('doc', '', 'ارفع ورقة') +
      '<p class="hint">' + IC.lock + ' العقد والمستخلصات للمدير ومدير المنظومة والمحاسب ومدير المشروع؛ مهندس الموقع بيشوف اللوحات بس.' + (d.sheet === false && R.LIVE ? ' ورقة «66 أوراق المشروع» بتتعمل في ملف المشروع مع أول رفع.' : '') + '</p>' + fresh();
    return shell('أوراق المشروع', body, { back: false });
  }

  /* ---------- 5.2 العقد ومرفقاته ---------- */
  function viewContract(code) {
    var w = wait(); if (w) return shell('العقد ومرفقاته', w);
    if (siteOnly()) return shell('العقد ومرفقاته', '<div class="empty"><b>العقود للمكتب</b>مهندس الموقع بيشوف اللوحات بس.</div>');
    var cts = contractsX(), c = cts.filter(function (x) { return x.code === code; })[0] || clientContract();
    if (!c) return shell('العقد ومرفقاته', '<div class="empty"><b>مفيش عقود في «11 العقود»</b></div>');
    var d = pap(), pj = d.proj || {}, isC = /^C/.test(c.code), docs = rows('doc').filter(function (x) { return x.contract === c.code; });
    var grts = rows('grt').filter(function (x) { return x.contract === c.code; });
    var start = c.start || (isC ? pj.start : ''), days = c.days || (isC ? pj.duration : 0), fin = c.finish || (isC ? pj.finish : '');
    var line = function (l, v, cls) { return '<div class="kv-r"><span>' + l + '</span><b class="' + (cls || '') + '">' + v + '</b></div>'; };
    var data = '<div class="card pad kvc"><div class="acct-h">بيانات العقد<span class="ltr">' + esc(c.code) + '</span></div>' +
      line('الطرف', esc(R.party(c.party).name)) + line('النوع', esc(c.kind || '—')) + (c.value != null ? line('القيمة', money(c.value)) : '') +
      (c.ret ? line('المحتجز (تأمين)', esc(c.ret)) : '') + (c.adv ? line('الدفعة المقدمة', money(c.adv)) : '') +
      line('تاريخ التوقيع', c.sign ? slash(c.sign) : (isC && pj.contractDate ? slash(pj.contractDate) : 'ناقص'), c.sign || (isC && pj.contractDate) ? 'ltr' : 'red') +
      line('تسليم الموقع / البدء', start ? slash(start) : 'ناقص', start ? 'ltr' : 'red') +
      line('المدة', days ? num(days) + ' يوم' : 'ناقصة', days ? '' : 'red') + line('الانتهاء المخطط', fin ? slash(fin) : '—', 'ltr') +
      line('الحالة', esc(c.status || '—')) +
      '<div class="fh">الأرقام دى من «10 بيانات المشروع» و«11 العقود»، ولازم تتراجع على العقد الموقّع.</div></div>';
    var req = isC ? REQ_DOCS : ['العقد الموقّع'];
    var reqRows = req.map(function (cat) {
      var have = docs.filter(function (x) { return x.cat === cat; });
      var sub = cat === 'المقايسة التعاقدية' ? (d.boqN ? num(d.boqN) + ' بند في «12 المقايسة»' : '') : '';
      if (have.length) {
        var x = have[have.length - 1];
        return '<button class="row" data-act="go" data-to="papers/view/' + esc(x.code) + '">' + R.lead(cat === 'العقد الموقّع' ? 'sign' : 'list', 'green') + '<span class="rm"><span class="rt">' + esc(cat) + '</span><span class="rs">' + [x.date ? slash(x.date) : '', x.pages ? x.pages + ' صفحة' : '', sub].filter(String).join(' • ') + '</span></span><span class="re">' + chipSt(cat === 'العقد الموقّع' ? 'الأصل' : cat === 'المقايسة التعاقدية' ? 'مطابقة' : 'مرفوع') + '</span></button>';
      }
      return '<button class="row" data-act="go" data-to="papers/add/doc/' + encodeURIComponent(c.code + '|' + cat) + '"' + (canUp('doc') ? '' : ' disabled') + '>' + R.lead('upload', 'gold') + '<span class="rm"><span class="rt">' + esc(cat) + '</span><span class="rs">' + (sub || 'لسه ما اترفعش') + '</span></span><span class="re">' + chipSt('ناقص') + '</span></button>';
    }).join('');
    var others = docs.filter(function (x) { return req.indexOf(x.cat) < 0; }).map(function (x) {
      return '<button class="row" data-act="go" data-to="papers/view/' + esc(x.code) + '">' + R.lead('folder', 'ink') + '<span class="rm"><span class="rt">' + esc(x.title || x.cat) + '</span><span class="rs">' + esc(x.cat) + (x.date ? ' • ' + slash(x.date) : '') + '</span></span>' + IC.next + '</button>';
    }).join('');
    var subs = isC ? cts.filter(function (x) { return !/^C/.test(x.code); }) : [];
    var pick = '<div class="chips flat ctr-pick">' + cts.map(function (x) { return '<button type="button" class="' + (x.code === c.code ? 'on' : '') + '" data-act="go" data-to="papers/contract/' + esc(x.code) + '"><span class="ltr">' + esc(x.code) + '</span></button>'; }).join('') + '</div>';
    var body = pick + data +
      '<div class="sect">مستندات العقد</div><div class="list boxed">' + reqRows + others + '</div>' +
      (grts.length ? '<div class="sect">خطابات الضمان</div><div class="list boxed">' + grts.map(grtRow).join('') + '</div>' : '') +
      (subs.length ? '<div class="sect">عقود الباطن<span class="s">' + subs.length + '</span></div><div class="list boxed">' + subs.map(function (s) {
        var sg = signedFor(s.code).length;
        return '<button class="row" data-act="go" data-to="papers/contract/' + esc(s.code) + '">' + R.lead('hat', sg ? 'green' : 'gold') + '<span class="rm"><span class="rt"><span class="ltr">' + esc(s.code) + '</span> ' + esc(R.party(s.party).name) + '</span><span class="rs">' + (s.value != null ? money(s.value) + ' • ' : '') + esc(s.desc || '') + '</span></span><span class="re">' + chipSt(sg ? 'موقّع' : 'مش موقّع') + '</span></button>';
      }).join('') + '</div><p class="hint">«مش موقّع» = لسه مفيش نسخة موقّعة من العقد مرفوعة في التطبيق، حتى لو حالته في «11 العقود» موقّع.</p>' : '') +
      '<div style="height:10px"></div>' + upBtn('doc', c.code, 'ارفع مستند للعقد ' + c.code) + (canUp('grt') ? '<button class="btn out wide" style="margin-top:8px" data-act="go" data-to="papers/add/grt/' + esc(c.code) + '">' + IC.shield + 'خطاب ضمان</button>' : '');
    return shell('العقد ومرفقاته', body);
  }
  function grtRow(x) {
    var st = grtState(x), dd = daysTo(x.expiry);
    return '<button class="row" data-act="go" data-to="papers/view/' + esc(x.code) + '">' + R.lead('shield', st === 'منتهى' ? 'red' : st === 'ينتهى قريب' ? 'gold' : 'green') +
      '<span class="rm"><span class="rt">' + esc(x.cat) + ' — <span class="ltr">' + esc(x.contract) + '</span></span><span class="rs">' + esc(x.ref || '') + (x.ref ? ' • ' : '') + 'ينتهى ' + slash(x.expiry) + (dd != null && dd >= 0 ? ' (بعد ' + dd + ' يوم)' : '') + '</span></span>' +
      '<span class="re"><span class="amt">' + money(x.value) + '</span>' + chipSt(st) + '</span></button>';
  }
  function viewGrt() {
    var w = wait(); if (w) return shell('خطابات الضمان', w);
    var l = rows('grt').sort(function (a, b) { return (a.expiry || '') < (b.expiry || '') ? -1 : 1; });
    return shell('خطابات الضمان', (l.length ? '<div class="list boxed">' + l.map(grtRow).join('') + '</div>' : '<div class="card empty"><b>مفيش خطابات ضمان مرفوعة</b>ضمان الدفعة المقدمة وحسن التنفيذ بتاريخ انتهائه، والتطبيق بينبّه قبلها بشهر.</div>') +
      '<div style="height:12px"></div>' + upBtn('grt', '', 'ارفع خطاب ضمان'));
  }

  /* ---------- 5.3 اللوحات المعتمدة ---------- */
  function dwgRow(x, cur) {
    var st = !cur ? 'مستبدلة' : isNew(x) ? 'جديد' : x.status;
    return '<button class="row" data-act="go" data-to="papers/view/' + esc(x.code) + '">' + R.lead('layers', cur ? (x.status === 'بملاحظات' ? 'gold' : 'ink') : 'gray') +
      '<span class="rm"><span class="rt"><span class="ltr">' + esc(x.ref) + '</span> • ' + esc(x.title) + '</span><span class="rs"><span class="ltr">Rev ' + (x.rev || 0) + '</span> • اعتماد ' + slash(x.date) + (x.scale ? ' • <span class="ltr">' + esc(x.scale) + '</span>' : '') + (isOff(x) ? ' • ' + IC.download : '') + '</span></span>' +
      '<span class="re">' + chipSt(st) + '</span></button>';
  }
  function viewDrawings() {
    var w = wait(); if (w) return shell('اللوحات المعتمدة', w, { back: !siteOnly() });
    var sets = drawingSets(), live = sets.filter(function (s) { return s.live; });
    var cats = {}; live.forEach(function (s) { cats[s.cat] = (cats[s.cat] || 0) + 1; });
    var order = CATS.dwg.filter(function (c) { return cats[c]; });
    if (V.flt !== 'all' && !cats[V.flt]) V.flt = 'all';
    var shown = live.filter(function (s) { return V.flt === 'all' || s.cat === V.flt; });
    var off = live.filter(function (s) { return isOff(s.cur); }).length;
    var chips = '<div class="chips flat dwg-flt">' + '<button type="button" class="' + (V.flt === 'all' ? 'on' : '') + '" data-act="pap-flt" data-v="all">الكل ' + live.length + '</button>' +
      order.map(function (c) { return '<button type="button" class="' + (V.flt === c ? 'on' : '') + '" data-act="pap-flt" data-v="' + esc(c) + '">' + esc(c) + ' ' + cats[c] + '</button>'; }).join('') + '</div>';
    var offBox = live.length ? '<div class="alert ' + (off === live.length ? 'ok' : 'info') + ' offb">' + IC.download + '<div><b>' + off + ' من ' + live.length + ' متاحين من غير نت</b>' +
      (off < live.length ? '<span>حمّل الباقي قبل ما تنزل الموقع</span><button class="lnk" data-act="pap-bulk">' + IC.download + 'حمّل الباقي</button>' : '<span>كل اللوحات السارية محفوظة على الجهاز.</span>') + '</div></div>' : '';
    var groups = (V.flt === 'all' ? order : [V.flt]).map(function (c) {
      var g = shown.filter(function (s) { return s.cat === c; }); if (!g.length) return '';
      return '<div class="sect">' + esc(c) + '<span class="s">' + g.length + '</span></div><div class="list boxed">' + g.map(function (s) {
        return dwgRow(s.cur, true) + (V.old ? s.revs.slice(1).map(function (o) { return dwgRow(o, false); }).join('') : '');
      }).join('') + '</div>';
    }).join('');
    var dead = sets.filter(function (s) { return !s.live; });
    var body = chips + offBox + (live.length ? groups : '<div class="card empty"><b>لسه مفيش لوحات مرفوعة</b>' + (canUp('dwg') ? 'ارفع اللوحات المعتمدة من هنا أو من الكمبيوتر بالجملة.' : 'مدير المشروع بيرفع اللوحات المعتمدة، وبتظهر هنا.') + '</div>') +
      (sets.some(function (s) { return s.revs.length > 1; }) ? '<label class="chk"><input type="checkbox" data-act="pap-old"' + (V.old ? ' checked' : '') + '><span>اعرض المراجعات القديمة كمان</span></label>' : '') +
      (dead.length && V.old ? '<div class="sect">لوحات ملغاة</div><div class="list boxed">' + dead.map(function (s) { return dwgRow(s.cur, false); }).join('') + '</div>' : '') +
      '<div style="height:10px"></div>' + upBtn('dwg', '', 'ارفع لوحة') + fresh();
    return shell('اللوحات المعتمدة', body, { back: !siteOnly() });
  }

  /* ---------- 5.4 المستخلصات المعتمدة ---------- */
  function viewIpcCopies() {
    var w = wait(); if (w) return shell('المستخلصات المعتمدة', w);
    var fw = R.fin.waitBox('المستخلصات من «30 سجل المستخلصات» و«33».'); if (fw) return shell('المستخلصات المعتمدة', fw);
    var l = (ipcRep() || []).filter(function (x) { return x[6] !== 'ملغى'; });
    var copies = {}; rows('ipc').forEach(function (x) { copies[x.ipc] = x; });
    var isS = function (x) { return /^[SP]/.test(x[1]); };
    var tab = V.ipcTab, list = l.filter(function (x) { return tab === 'C' ? !isS(x) : isS(x); }).sort(function (a, b) { return (b[4] || '') > (a[4] || '') ? 1 : -1; });
    var nC = l.filter(function (x) { return !isS(x); }).length, nS = l.length - nC;
    var appr = list.filter(function (x) { return x[6] === 'معتمد'; }), withCopy = appr.filter(function (x) { return copies[x[0]]; });
    var diff = withCopy.reduce(function (s, x) { var c = copies[x[0]]; return s + ((c.approved || 0) - (c.value != null ? c.value : x[8])); }, 0);
    var seg = '<div class="seg g2 mini-seg ipc-seg" role="radiogroup" aria-label="النوع"><button type="button" role="radio" aria-checked="' + (tab === 'C') + '" class="' + (tab === 'C' ? 'on' : '') + '" data-act="pap-ipctab" data-v="C">العميل ' + nC + '</button>' +
      '<button type="button" role="radio" aria-checked="' + (tab === 'S') + '" class="' + (tab === 'S' ? 'on' : '') + '" data-act="pap-ipctab" data-v="S">الباطن ' + nS + '</button></div>';
    var kp = '<div class="kgrid">' + R.kpiCard('معاهم نسخة معتمدة', withCopy.length + ' من ' + appr.length, 'المستخلصات المعتمدة', withCopy.length < appr.length ? 'gold' : '') +
      R.kpiCard('فرق المقدَّم والمعتمد', '<span class="' + (diff < 0 ? 'red' : '') + '">' + num(diff) + '</span>', 'على كل النسخ المرفوعة') + '</div>';
    var cards = list.map(function (x) {
      var c = copies[x[0]], sub = isS(x), pty = R.party(R.contract(x[1]).party).name;
      var head = '<div class="ipcc-h"><b><span class="ltr">' + esc(x[0]) + '</span> — ' + esc(pty) + '</b>';
      if (c) {
        var sv = c.value != null ? c.value : x[8], d = (c.approved || 0) - sv, pctD = sv ? Math.abs(d) / sv : 0;
        return '<button class="card pad ipcc" data-act="go" data-to="papers/view/' + esc(c.code) + '">' + head + (Math.abs(d) < 1 ? chipSt('مطابق') : '<span class="chip c-reg">فرق ' + num(pctD * 100, 1) + '%</span>') + '</div>' +
          (Math.abs(d) < 1 ? '<div class="rs">المقدَّم = المعتمد = ' + num(c.approved) + (c.pages ? ' • ' + c.pages + ' صفحات' : '') + '</div>'
            : '<div class="ipcc-t"><span><small>المقدَّم</small><b>' + num(sv) + '</b></span><span><small>المعتمد</small><b>' + num(c.approved) + '</b></span><span><small>الفرق</small><b class="' + (d < 0 ? 'red' : 'green') + '">' + num(d) + '</b></span></div>' +
              '<div class="rs">السبب: ' + esc(c.reason || '—') + (c.pages ? ' • ' + c.pages + ' صفحات' : '') + '</div>') + '</button>';
      }
      if (x[6] === 'معتمد') return '<div class="card pad ipcc miss">' + head + chipSt('ناقص النسخة') + '</div><div class="rs">الأعمال ' + num(x[7]) + ' • الصافي ' + num(x[8]) + (x[5] ? ' • اعتمد ' + slash(x[5]) : '') + '</div>' +
        (canUp('ipc') ? '<button class="btn gold wide sm" data-act="go" data-to="papers/add/ipc/' + esc(x[0]) + '">' + IC.upload + 'ارفع النسخة المعتمدة</button>' : '') + '</div>';
      return '<div class="card pad ipcc dim">' + head + '<span class="chip c-reg">' + esc(x[6] || 'مقدَّم') + '</span></div><div class="rs">الصافي المقدَّم ' + num(x[8]) + (x[4] ? ' • اتقدّم ' + slash(x[4]) : '') + ' — النسخة بتترفع بعد ما ' + (sub ? 'المقاول يمضي' : 'العميل يعتمد') + '</div></div>';
    }).join('');
    return shell('المستخلصات المعتمدة', seg + kp + (cards || '<div class="card empty"><b>مفيش مستخلصات ' + (tab === 'C' ? 'للعميل' : 'للباطن') + '</b>المستخلصات بتتعمل من شاشة المستخلصات.</div>') +
      '<p class="hint">«المقدَّم» = صافي المستخلص من المنظومة، و«المعتمد» = من النسخة الموقّعة. القيمة المعتمدة لمستخلص العميل بتتكتب في «قيمة مستند العميل» في «30» لو كانت فاضية.</p>');
  }

  /* ---------- 5.5 العارض ---------- */
  function viewViewer(code) {
    var w = wait(); if (w) return shell('الورقة', w);
    var x = byCode(code);
    if (!x) return shell('الورقة', '<div class="empty"><b>الورقة دي مش موجودة</b>ممكن تكون اتشالت من «66 أوراق المشروع».</div>');
    var set = x.kind === 'dwg' ? drawingSets().filter(function (s) { return s.ref === x.ref; })[0] : null;
    var cur = set ? set.cur : x, old = set && cur.code !== x.code;
    var title = x.kind === 'dwg' ? x.ref + ' • ' + x.title : x.title || KIND[x.kind];
    var warn = old ? '<div class="vw-warn">' + IC.alert + '<div><b>بتشوف Rev ' + (x.rev || 0) + ' — دي مش آخر مراجعة</b><span>الساري Rev ' + (cur.rev || 0) + ' من ' + slash(cur.date) + ' — </span><button class="lnk" data-act="go" data-to="papers/view/' + esc(cur.code) + '">افتح الساري</button></div></div>'
      : set && !set.live ? '<div class="vw-warn">' + IC.alert + '<div><b>اللوحة دي ملغاة</b><span>متتنفذش منها.</span></div></div>' : '';
    var revs = set && set.revs.length > 1 ? '<div class="vw-revs">' + set.revs.slice().reverse().map(function (r) {
      return '<button class="' + (r.code === x.code ? 'on ' : '') + (r.code === cur.code ? 'cur' : '') + '" data-act="go" data-to="papers/view/' + esc(r.code) + '"><span class="ltr">Rev ' + (r.rev || 0) + '</span>' + (r.code === cur.code ? ' • سارية' : r.code === x.code ? ' • مفتوحة' : '') + '</button>';
    }).join('') + '</div>' : '';
    var acts = [['pap-off', isOff(x) ? 'ok' : 'download', isOff(x) ? 'على الجهاز' : 'من غير نت'], ['pap-info', 'info', 'البيانات'], ['pap-share', 'send', 'مشاركة']];
    if (x.items) acts.push(['pap-items', 'list', 'البنود']);
    if (x.kind === 'dwg' && canUp('dwg') && !old) acts.push(['pap-rev', 'plus', 'مراجعة جديدة']);
    var bar = '<nav class="vw-bar" aria-label="أوامر الورقة">' + acts.map(function (a) { return '<button data-act="' + a[0] + '" data-code="' + esc(x.code) + '">' + IC[a[1]] + '<span>' + a[2] + '</span></button>'; }).join('') + '</nav>';
    var body = warn + '<div class="vw-tools"><div class="vw-zoom"><button data-act="pap-zoom" data-v="-1" aria-label="تصغير">−</button><span id="vw-z">' + Math.round(V.zoom * 100) + '%</span><button data-act="pap-zoom" data-v="1" aria-label="تكبير">+</button></div>' + revs + '</div>' +
      '<div class="vw-stage" id="vw-stage" data-code="' + esc(x.code) + '"><div class="vw-load">' + IC.clock + '<span>بنفتح الورقة…</span></div></div>';
    return R.head({ title: title, back: true }) + '<main class="view viewer">' + body + '</main>' + bar;
  }
  var pdfjsP = null;
  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (pdfjsP) return pdfjsP;
    pdfjsP = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = 'vendor/pdfjs/pdf.min.js?v=3.11';
      s.onload = function () { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdfjs/pdf.worker.min.js?v=3.11'; res(window.pdfjsLib); };
      s.onerror = function () { pdfjsP = null; rej(new Error('pdfjs')); };
      document.head.appendChild(s);
    });
    return pdfjsP;
  }
  function preloadPdfJs() { loadPdfJs().then(function () { try { fetch('vendor/pdfjs/pdf.worker.min.js?v=3.11'); } catch (e) { } }, function () { }); }
  var paintSeq = 0;
  function paintViewer() {
    var st = document.getElementById('vw-stage'); if (!st) return;
    var code = st.getAttribute('data-code'), x = byCode(code); if (!x) return;
    var my = ++paintSeq;
    V.fileErr = '';
    getFile(x).then(function (b) {
      if (my !== paintSeq || !document.getElementById('vw-stage')) return;
      if (!b) {
        if (!R.LIVE) { st.innerHTML = '<div class="vw-page art">' + drawingArt(x) + '</div>'; return; }
        st.innerHTML = '<div class="vw-load err">' + IC.offline + '<span>' + esc(V.fileErr || (navigator.onLine === false ? 'الورقة دي مش محفوظة على الجهاز، ومحتاجة نت أول مرة.' : 'الملف ما وصلش.')) + '</span></div>';
        return;
      }
      V.view = { code: code, blob: b };
      if (/^image\//.test(b.type)) { var u = URL.createObjectURL(b); st.innerHTML = '<div class="vw-page"><img alt="" src="' + u + '" style="width:' + Math.round(V.zoom * 100) + '%"></div>'; return; }
      renderPdf(st, b, my);
    });
  }
  function renderPdf(st, b, my) {
    loadPdfJs().then(function (lib) {
      return b.arrayBuffer().then(function (buf) { return lib.getDocument({ data: new Uint8Array(buf) }).promise; });
    }).then(function (doc) {
      if (my !== paintSeq) return;
      st.innerHTML = '';
      var wid = Math.max(280, st.clientWidth - 8) * V.zoom, dpr = Math.min(window.devicePixelRatio || 1, 2), n = Math.min(doc.numPages, 40), i = 1;
      (function next() {
        if (i > n || my !== paintSeq) { if (doc.numPages > 40 && my === paintSeq) st.insertAdjacentHTML('beforeend', '<div class="fh">بيظهر أول 40 صفحة بس.</div>'); return; }
        doc.getPage(i++).then(function (pg) {
          var v0 = pg.getViewport({ scale: 1 }), k = wid / v0.width, vp = pg.getViewport({ scale: k * dpr });
          var c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height); c.style.width = Math.round(vp.width / dpr) + 'px';
          var box = document.createElement('div'); box.className = 'vw-page'; box.appendChild(c); st.appendChild(box);
          return pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        }).then(next, next);
      })();
    }).catch(function () {
      if (my !== paintSeq) return;
      st.innerHTML = '<div class="vw-load err">' + IC.alert + '<span>العارض ما اشتغلش على الجهاز ده.</span><button class="lnk" data-act="pap-share" data-code="' + esc(st.getAttribute('data-code')) + '">افتحه في تطبيق تاني</button></div>';
    });
  }
  /* رسم لوحة في التجربة مكان الملف */
  function drawingArt(x) {
    var t = esc(x.ref || ''), n = esc(x.title || ''), r = 'Rev ' + (x.rev || 0);
    if (x.kind !== 'dwg') return '<svg viewBox="0 0 420 594"><rect width="420" height="594" fill="#fff"/><rect x="30" y="30" width="360" height="40" fill="#F4EEDD"/><text x="210" y="56" font-family="Cairo" font-size="16" font-weight="700" text-anchor="middle" fill="#222">' + esc(x.title || KIND[x.kind]) + '</text>' +
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(function (i) { return '<line x1="50" x2="370" y1="' + (110 + i * 30) + '" y2="' + (110 + i * 30) + '" stroke="#DDD"/>'; }).join('') + '<circle cx="320" cy="520" r="28" fill="none" stroke="#1F4FA3" stroke-width="2"/><text x="210" y="580" font-size="11" text-anchor="middle" fill="#888" font-family="Cairo">نسخة تجربة — في التشغيل بيظهر الملف المرفوع</text></svg>';
    return '<svg viewBox="0 0 594 420"><rect width="594" height="420" fill="#fff"/><rect x="10" y="10" width="574" height="400" fill="none" stroke="#222" stroke-width="2"/>' +
      '<polygon points="80,140 297,60 514,140" fill="none" stroke="#222" stroke-width="2"/><rect x="80" y="140" width="434" height="210" fill="none" stroke="#222" stroke-width="2"/><circle cx="297" cy="110" r="10" fill="none" stroke="#C9A227" stroke-width="2"/>' +
      '<rect x="110" y="170" width="130" height="80" fill="none" stroke="#222"/><rect x="354" y="170" width="130" height="80" fill="none" stroke="#222"/><rect x="250" y="250" width="94" height="100" fill="none" stroke="#222"/>' +
      '<rect x="410" y="350" width="170" height="55" fill="#fff" stroke="#222"/><text x="572" y="368" font-family="Cairo" font-size="11" font-weight="700" text-anchor="end">' + t + ' ' + n + '</text><text x="572" y="384" font-family="Cairo" font-size="9" text-anchor="end" fill="#555">' + r + ' • ' + esc(x.scale || '') + ' • ' + slash(x.date) + '</text>' +
      '<text x="572" y="399" font-family="Cairo" font-size="8" text-anchor="end" fill="#999">نسخة تجربة</text></svg>';
  }
  function info(code) {
    var x = byCode(code); if (!x) return;
    var L = [['الكود', x.code], ['النوع', ESS_T(x.kind)], ['التصنيف', x.cat], ['الرقم / المرجع', x.ref], ['المراجعة', x.kind === 'dwg' ? 'Rev ' + (x.rev || 0) : ''], ['التاريخ', slash(x.date)], ['الحالة', x.status],
      ['المقياس', x.scale], ['اعتمدها', x.by], ['العقد', x.contract], ['المستخلص', x.ipc], ['القيمة', x.value != null ? num(x.value) : ''], ['القيمة المعتمدة', x.approved != null ? num(x.approved) : ''],
      ['الفرق', x.diff != null ? num(x.diff) : ''], ['سبب الفرق', x.reason], ['ينتهى', x.expiry ? slash(x.expiry) : ''], ['الصفحات', x.pages || ''], ['رفعها', (x.upBy || '') + (x.upAt ? ' — ' + slash(x.upAt) : '')], ['ملاحظات', x.notes]]
      .filter(function (r) { return r[1] && r[1] !== '—'; });
    R.openSheet({ title: 'بيانات الورقة', search: false, items: L.map(function (r) { return { v: '', name: r[0], end: String(r[1]) }; }), onPick: function () { } });
    var chg = x.kind === 'dwg' && ['pm', 'owner', 'admin'].indexOf(role()) >= 0;
    if (chg) document.getElementById('sheet-list').insertAdjacentHTML('beforeend', '<div class="pad" style="padding:12px"><div class="fl">تغيير الحالة</div><div class="seg g4">' + DWG_ST.map(function (s) { return '<button type="button" class="' + (x.status === s ? 'on' : '') + '" data-act="pap-st" data-code="' + esc(x.code) + '" data-v="' + s + '">' + s + '</button>'; }).join('') + '</div></div>');
  }
  function ESS_T(k) { return { dwg: 'لوحة', ipc: 'مستخلص معتمد', doc: 'مستند عقد', grt: 'خطاب ضمان' }[k] || k; }
  function setStatus(b) {
    var x = byCode(b.getAttribute('data-code')), st = b.getAttribute('data-v'); if (!x || x.status === st) return;
    var apply = function () { x.status = st; R.store(key(), pap()); R.closeSheet(); R.toast('الحالة بقت «' + st + '».'); R.render(true); };
    if (!R.LIVE) { saveDemo(); return apply(); }
    b.disabled = true;
    R.post(R.CFG.WRITE_URL, { action: 'paperSet', idToken: S.token, project: S.project, code: x.code, status: st }, 45000).then(function (r) {
      if (!r || !r.ok) { b.disabled = false; return R.toast((r && r.message) || 'ما اتغيرتش. اتأكد من النت.'); }
      apply();
    });
  }
  function share(code) {
    var x = byCode(code); if (!x) return;
    getFile(x).then(function (b) {
      if (!b) return R.toast(R.LIVE ? 'الملف لسه ما وصلش.' : 'في التجربة مفيش ملف حقيقي.');
      var name = (x.kind === 'dwg' ? x.ref + ' Rev' + (x.rev || 0) : x.code) + (/pdf/.test(b.type) ? '.pdf' : '.jpg');
      try {
        var f = new File([b], name, { type: b.type });
        if (navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f], title: x.title || name }).catch(function () { });
      } catch (e) { }
      var u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = name; a.target = '_blank'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
    });
  }
  function items(code) {
    var x = byCode(code); if (!x || !x.items) return;
    var codes = x.items.split(/[،,\s]+/).filter(String);
    R.openSheet({ title: 'البنود اللي اللوحة بتخدمها', search: codes.length > 7, items: codes.map(function (c) { var b = R.boq(c); return { v: c, code: c, name: b.name, sub: R.canDo('qs') && b.client ? 'المس عشان تفتح حصر جديد على البند' : (b.unit || '') }; }),
      onPick: function (c) { if (R.canDo('qs') && R.boq(c).client) R.prefill('qs', { boq: c }); } });
  }

  /* ---------- 5.6 رفع ورقة ---------- */
  function freshAdd(kind, extra) {
    var A = { kind: kind, pages: [], file: null, date: R.today(), err: {}, cat: '', rev: 0, status: 'للتنفيذ' };
    if (kind === 'dwg') { A.cat = 'معمارى'; if (extra) { var s = drawingSets().filter(function (d) { return d.ref === extra; })[0]; if (s) { A.ref = s.ref; A.title = s.cur.title; A.cat = s.cur.cat; A.scale = s.cur.scale; A.by = s.cur.by; A.items = s.cur.items; A.rev = (s.cur.rev || 0) + 1; A.prev = s.cur.code; } } }
    if (kind === 'ipc') { A.ipc = extra || ''; }
    if (kind === 'doc') { var p = String(extra || '').split('|'); A.contract = p[0] || (clientContract() || {}).code || ''; A.cat = p[1] || 'العقد الموقّع'; }
    if (kind === 'grt') { A.contract = extra || (clientContract() || {}).code || ''; A.cat = 'ضمان دفعة مقدمة'; A.date = R.today(); }
    return A;
  }
  function ipcOpt(code) { return (ipcRep() || []).filter(function (x) { return x[0] === code; })[0] || null; }
  function lab(t, rq, tag, id) { return '<label class="fl"' + (id ? ' for="' + id + '"' : '') + '>' + t + (rq ? '<span class="rq">*</span>' : '') + (tag ? '<span class="tag">' + tag + '</span>' : '') + '</label>'; }
  function fErr(k) { var e = V.add.err[k]; return e ? '<div class="fh" style="color:var(--red)">' + esc(e) + '</div>' : ''; }
  function inp(id, k, o) {
    o = o || {}; var A = V.add;
    return '<div class="fld">' + lab(o.l, o.rq, o.tag, 'pa-' + id) + '<div class="fb' + (A.err[k] ? ' err' : '') + '"><input id="pa-' + id + '" data-k="' + k + '"' + (o.type ? ' type="' + o.type + '"' : '') + (o.im ? ' inputmode="' + o.im + '"' : '') + (o.cls ? ' class="' + o.cls + '"' : '') +
      ' value="' + esc(A[k] == null ? '' : A[k]) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + (o.max ? ' max="' + o.max + '"' : '') + '>' + (o.u ? '<span class="u">' + o.u + '</span>' : '') + '</div>' + (o.h ? '<div class="fh">' + o.h + '</div>' : '') + fErr(k) + '</div>';
  }
  function segF(k, list, label, rq, g) {
    var A = V.add;
    return '<div class="fld"><div class="fl">' + label + (rq ? '<span class="rq">*</span>' : '') + '</div><div class="' + (g ? 'seg ' + g : 'chips flat') + '" role="radiogroup">' + list.map(function (v) {
      return '<button type="button" role="radio" aria-checked="' + (A[k] === v) + '" class="' + (A[k] === v ? 'on' : '') + '" data-act="pa-set" data-k="' + k + '" data-v="' + esc(v) + '">' + esc(v) + '</button>';
    }).join('') + '</div>' + fErr(k) + '</div>';
  }
  function viewAdd(r) {
    var parts = String(r.arg || '').split('/'), kind = parts[0] || 'dwg', extra = decodeURIComponent(parts.slice(1).join('/') || '');
    var w = wait(); if (w) return shell('إضافة ورقة', w);
    var kinds = ['dwg', 'ipc', 'doc', 'grt'].filter(canUp);
    if (!kinds.length) return shell('إضافة ورقة', '<div class="empty"><b>رفع الأوراق للمكتب</b>مدير المشروع والمحاسب والمدير.</div>');
    if (kinds.indexOf(kind) < 0) kind = kinds[0];
    if (!V.add || V.add._for !== r.arg) { V.add = freshAdd(kind, extra); V.add._for = r.arg; V.err = ''; }
    var A = V.add;
    if (A.kind === 'ipc' && !R.fin.rep()) R.fin.load();
    var f = '<div class="form">' +
      '<div class="fld"><div class="fl">نوع الورقة<span class="rq">*</span></div><div class="seg g4" role="radiogroup">' + kinds.map(function (k) {
        return '<button type="button" role="radio" aria-checked="' + (A.kind === k) + '" class="' + (A.kind === k ? 'on' : '') + '" data-act="pa-kind" data-v="' + k + '">' + KIND[k] + '</button>'; }).join('') + '</div></div>';
    if (A.kind === 'dwg') {
      f += segF('cat', CATS.dwg, 'التخصص', true) +
        '<div class="two">' + inp('ref', 'ref', { l: 'رقم اللوحة', rq: true, ph: 'A-301', cls: 'ltr' }) + inp('rev', 'rev', { l: 'المراجعة', rq: true, im: 'numeric', u: 'Rev', h: A.prev ? 'المراجعة الجاية بعد ' + esc(byCode(A.prev) ? 'Rev ' + byCode(A.prev).rev : '') : '' }) + '</div>' +
        inp('title', 'title', { l: 'العنوان', rq: true, ph: 'الواجهة الأمامية — ناصية' }) +
        '<div class="two">' + inp('date', 'date', { l: 'تاريخ الاعتماد', rq: true, type: 'date', max: R.today() }) + inp('scale', 'scale', { l: 'المقياس', tag: 'اختياري', ph: '1:50', cls: 'ltr' }) + '</div>' +
        segF('status', DWG_ST.slice(0, 3), 'الحالة', true, 'g3') +
        inp('by', 'by', { l: 'اعتمدها', tag: 'اختياري', ph: 'الاستشارى' }) +
        inp('items', 'items', { l: 'البنود اللي بتخدمها', tag: 'اختياري', ph: 'C1-B01، C1-B02', cls: 'ltr', h: 'أكواد من المقايسة، ومن العارض بتفتح حصر جديد على البند.' });
    } else if (A.kind === 'ipc') {
      var rep = ipcRep();
      var opts = (rep || []).filter(function (x) { return x[6] !== 'ملغى'; });
      var have = {}; rows('ipc').forEach(function (x) { have[x.ipc] = 1; });
      var x = ipcOpt(A.ipc), sv = x ? x[8] : 0, d = A.approved !== '' && A.approved != null && x ? Number(String(A.approved).replace(/,/g, '')) - sv : null;
      f += '<div class="fld">' + lab('المستخلص', true) + '<button type="button" class="fb' + (A.err.ipc ? ' err' : '') + '" data-act="pa-pickipc">' + (x ? '<span class="v">مستخلص ' + x[2] + ' — <span class="ltr">' + esc(x[0]) + '</span> • المقدَّم ' + num(sv) + '<small>' + esc(R.party(R.contract(x[1]).party).name) + ' • ' + esc(x[6]) + '</small></span>' : '<span class="plh">' + (rep ? 'اختار المستخلص' : 'بنجيب المستخلصات…') + '</span>') + IC.down + '</button>' + fErr('ipc') + '</div>' +
        pagesField(true) +
        '<div class="two">' + inp('approved', 'approved', { l: 'القيمة المعتمدة', rq: true, im: 'decimal', u: R.cur() }) + inp('date', 'date', { l: 'تاريخ الاعتماد', rq: true, type: 'date', max: R.today() }) + '</div>' +
        (d != null && !isNaN(d) && Math.abs(d) >= 1 ? '<div class="alert warn">' + IC.info + '<div><b>' + (d < 0 ? 'أقل' : 'أكتر') + ' من المقدَّم بـ ' + num(Math.abs(d)) + ' (' + num(sv ? Math.abs(d) / sv * 100 : 0, 1) + '%)</b> اختار سبب الفرق.</div></div>' + segF('reason', REASONS, 'سبب الفرق', true) : '') +
        (x && have[x[0]] ? '<div class="alert info">' + IC.info + '<div>المستخلص ده مرفوع له نسخة قبل كده؛ دي هتتضاف كنسخة تانية.</div></div>' : '');
    } else if (A.kind === 'doc') {
      f += contractField() + segF('cat', CATS.doc, 'نوع المستند', true) + inp('title', 'title', { l: 'العنوان', tag: 'اختياري', ph: A.cat }) +
        '<div class="two">' + inp('date', 'date', { l: 'التاريخ', type: 'date', max: R.today() }) + inp('ref', 'ref', { l: 'رقم / مرجع', tag: 'اختياري' }) + '</div>';
    } else {
      f += contractField() + segF('cat', CATS.grt, 'نوع الضمان', true) +
        '<div class="two">' + inp('value', 'value', { l: 'قيمة الضمان', rq: true, im: 'decimal', u: R.cur() }) + inp('ref', 'ref', { l: 'البنك والرقم', ph: 'بنك مصر 12345' }) + '</div>' +
        '<div class="two">' + inp('date', 'date', { l: 'تاريخ الإصدار', type: 'date', max: R.today() }) + inp('expiry', 'expiry', { l: 'تاريخ الانتهاء', rq: true, type: 'date' }) + '</div>';
    }
    if (A.kind !== 'ipc') f += pagesField(false);
    f += '<div class="fld">' + lab('ملاحظات', false, 'اختياري', 'pa-notes') + '<div class="fb tall"><textarea id="pa-notes" data-k="notes" rows="2">' + esc(A.notes || '') + '</textarea></div></div>' +
      (V.err ? '<div class="alert err">' + IC.alert + '<div>' + esc(V.err) + '</div></div>' : '') +
      '<p class="hint">الملف بيتحفظ في فولدر «📎 أوراق المشروع» جنب ملف المشروع، وسطره في «66 أوراق المشروع». الرفع محتاج نت.</p></div>';
    return R.head({ title: 'إضافة ورقة', back: true, noSync: true }) + '<main class="view form-view">' + f + '</main>' +
      '<div class="fbar"><button class="btn" data-act="pa-save"' + (V.busy ? ' disabled' : '') + '>' + IC.upload + (V.busy ? esc(V.busy === true ? 'بنرفع…' : V.busy) : 'حفظ ورفع') + '</button><button class="btn out fit" data-act="pa-cancel">إلغاء</button></div>';
  }
  function contractField() {
    var A = V.add, c = A.contract ? R.contract(A.contract) : null;
    return '<div class="fld">' + lab('العقد', true) + '<button type="button" class="fb' + (A.err.contract ? ' err' : '') + '" data-act="pa-pickct">' + (c ? '<span class="v"><span class="ltr">' + esc(A.contract) + '</span> — ' + esc(R.party(c.party).name) + '<small>' + esc(c.desc || '') + '</small></span>' : '<span class="plh">اختار العقد</span>') + IC.down + '</button>' + fErr('contract') + '</div>';
  }
  function pagesField(rq) {
    var A = V.add, th = A.pages.map(function (p, i) { return '<div class="pg-th"><img alt="" src="' + p + '"><button type="button" data-act="pa-delpg" data-i="' + i + '" aria-label="شيل الصفحة ' + (i + 1) + '">' + IC.x + '</button><i>' + (i + 1) + '</i></div>'; }).join('');
    return '<div class="fld" id="pa-pages">' + lab(A.kind === 'ipc' ? 'صفحات النسخة الموقّعة' : 'الملف', true) +
      (A.file ? '<div class="pdf-pick">' + IC.stmt + '<span><b>' + esc(A.file.name) + '</b>' + num(A.file.size / 1048576, 1) + ' ميجا' + (A.pages.length ? '' : '') + '</span><button type="button" class="lnk red" data-act="pa-delfile">' + IC.x + 'شيله</button></div>'
        : '<div class="pg-grid">' + th + '<label class="pg-add" for="pa-cam">' + IC.camera + '<span>' + (A.pages.length ? 'صفحة كمان' : 'صوّر') + '</span></label></div>' +
          '<input class="file-in" type="file" id="pa-cam" accept="image/*" capture="environment" multiple>') +
      (A.pages.length ? '' : '<div class="pdf-or"><label class="lnk" for="pa-pdf">' + IC.folder + (A.file ? 'غيّر الملف' : 'أو اختار PDF من الجهاز') + '</label><input class="file-in" type="file" id="pa-pdf" accept="application/pdf"></div>') +
      '<div class="fh">' + (A.pages.length ? 'الصفحات بتتجمع PDF واحد على الموبايل قبل الرفع.' : 'PDF لحد 25 ميجا، أو صوّر الصفحات بالكاميرا.') + '</div>' + fErr('file') + '</div>';
  }
  function readField(el) { var k = el.getAttribute('data-k'); if (!k || !V.add) return; V.add[k] = el.value; if (V.add.err[k]) { delete V.add.err[k]; } }
  function collect() { document.querySelectorAll('[data-k]').forEach(function (el) { if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') readField(el); }); }
  function validate() {
    collect();
    var A = V.add, e = {}, n = function (v) { return Number(String(v == null ? '' : v).replace(/,/g, '')); };
    if (!A.file && !A.pages.length) e.file = A.kind === 'ipc' ? 'صوّر صفحات النسخة الموقّعة أو اختار PDF.' : 'اختار الملف أو صوّر الصفحات.';
    if (A.kind === 'dwg') {
      if (!String(A.ref || '').trim()) e.ref = 'اكتب رقم اللوحة.';
      if (!String(A.title || '').trim()) e.title = 'اكتب العنوان.';
      if (!(n(A.rev) >= 0) || String(A.rev).trim() === '') e.rev = 'رقم المراجعة.';
      if (!A.date) e.date = 'تاريخ الاعتماد.';
      var dup = rows('dwg').filter(function (x) { return x.ref === String(A.ref || '').trim().toUpperCase() && Number(x.rev) === n(A.rev); })[0];
      if (dup) e.rev = 'Rev ' + n(A.rev) + ' مرفوعة قبل كده (' + dup.code + ').';
    } else if (A.kind === 'ipc') {
      var x = ipcOpt(A.ipc);
      if (!x) e.ipc = 'اختار المستخلص.';
      if (!(n(A.approved) >= 0) || String(A.approved || '').trim() === '') e.approved = 'اكتب القيمة المعتمدة.';
      if (!A.date) e.date = 'تاريخ الاعتماد.';
      if (x && Math.abs(n(A.approved) - x[8]) >= 1 && !A.reason) e.reason = 'اختار سبب الفرق.';
    } else {
      if (!A.contract) e.contract = 'اختار العقد.';
      if (A.kind === 'grt') { if (!(n(A.value) > 0)) e.value = 'اكتب قيمة الضمان.'; if (!A.expiry) e.expiry = 'تاريخ الانتهاء.'; }
    }
    A.err = e;
    return !Object.keys(e).length;
  }
  function shrinkPage(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var max = 2000, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        res(c.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('img')); };
      img.src = url;
    });
  }
  /* PDF من صور JPEG: صفحة A4 لكل صورة (بالعرض لو الصورة عريضة) */
  function imagesToPdf(dataUrls) {
    var enc = function (s) { var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; };
    var imgs = dataUrls.map(function (u) {
      var b = atob(u.split(',')[1]), a = enc(b), i = 2, w = 0, h = 0;
      while (i < a.length) {
        if (a[i] !== 0xFF) { i++; continue; }
        var m = a[i + 1];
        if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) { h = (a[i + 5] << 8) | a[i + 6]; w = (a[i + 7] << 8) | a[i + 8]; break; }
        i += 2 + ((a[i + 2] << 8) | a[i + 3]);
      }
      return { a: a, w: w || 1000, h: h || 1414 };
    });
    var parts = [], off = 0, xref = [], objs = 2 + imgs.length * 3;
    var push = function (x) { var u = typeof x === 'string' ? enc(x) : x; parts.push(u); off += u.length; };
    var obj = function (n, body) { xref[n] = off; push(n + ' 0 obj\n'); body(); push('\nendobj\n'); };
    push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, function () { push('<< /Type /Catalog /Pages 2 0 R >>'); });
    obj(2, function () { push('<< /Type /Pages /Count ' + imgs.length + ' /Kids [' + imgs.map(function (_, i) { return (3 + i * 3) + ' 0 R'; }).join(' ') + '] >>'); });
    imgs.forEach(function (im, i) {
      var land = im.w > im.h, W = land ? 842 : 595, H = land ? 595 : 842, mg = 14, k = Math.min((W - 2 * mg) / im.w, (H - 2 * mg) / im.h);
      var dw = im.w * k, dh = im.h * k, x = (W - dw) / 2, y = (H - dh) / 2, n = 3 + i * 3;
      var cs = 'q ' + dw.toFixed(2) + ' 0 0 ' + dh.toFixed(2) + ' ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' cm /Im' + i + ' Do Q';
      obj(n, function () { push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /XObject << /Im' + i + ' ' + (n + 2) + ' 0 R >> >> /Contents ' + (n + 1) + ' 0 R >>'); });
      obj(n + 1, function () { push('<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream'); });
      obj(n + 2, function () { push('<< /Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + im.a.length + ' >>\nstream\n'); push(im.a); push('\nendstream'); });
    });
    var xo = off, total = objs + 1;
    push('xref\n0 ' + total + '\n0000000000 65535 f \n');
    for (var i = 1; i < total; i++) push(('0000000000' + xref[i]).slice(-10) + ' 00000 n \n');
    push('trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xo + '\n%%EOF');
    var out = new Uint8Array(off), p = 0; parts.forEach(function (u) { out.set(u, p); p += u.length; });
    return out;
  }
  function bytesToB64(u8) { var s = '', CH = 0x8000; for (var i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH)); return btoa(s); }
  function save() {
    if (V.busy) return;
    if (!validate()) { V.err = 'كمّل الخانات اللي عليها علامة.'; return R.render(true); }
    V.err = '';
    var A = V.add;
    if (R.LIVE && navigator.onLine === false) { V.err = 'الرفع محتاج نت. افتح النت وجرّب تاني.'; return R.render(true); }
    var getBytes = A.file ? Promise.resolve({ b64: A.file.b64, mime: 'application/pdf' }) : Promise.resolve({ b64: bytesToB64(imagesToPdf(A.pages)), mime: 'application/pdf' });
    V.busy = 'بنجهّز الملف…'; R.render(true);
    getBytes.then(function (f) {
      var n = function (v) { var s = String(v == null ? '' : v).replace(/,/g, '').trim(); return s === '' ? '' : Number(s); };
      var paper = { kind: A.kind, cat: A.cat, ref: String(A.ref || '').trim(), title: String(A.title || '').trim(), rev: n(A.rev), date: A.date, status: A.status, scale: A.scale, by: A.by, items: A.items,
        contract: A.contract, ipc: A.ipc, approved: n(A.approved), reason: A.reason, value: n(A.value), expiry: A.expiry, notes: A.notes, pages: A.pages.length || A.file && A.file.pages || '' };
      if (!R.LIVE) return demoAdd(paper, f);
      V.busy = 'بنرفع ' + num(f.b64.length * 0.75 / 1048576, 1) + ' ميجا…'; R.render(true);
      return R.post(R.CFG.WRITE_URL, { action: 'paperAdd', idToken: S.token, project: S.project, paper: paper, file: { name: A.file ? A.file.name : 'scan.pdf', data: 'data:' + f.mime + ';base64,' + f.b64 } }, 300000).then(function (r) {
        V.busy = false;
        if (!r || !r.ok) { V.err = (r && r.message) || 'ما اترفعش. اتأكد من النت وجرّب تاني.'; return R.render(true); }
        var d = pap(); if (d && r.paper) { d.rows = (d.rows || []).concat([r.paper]); d.sheet = true; R.store(key(), d); }
        if (r.paper) R.blob.put(bkey(r.paper), b64ToBlob(f.b64, 'application/pdf')).then(function () { markOff(r.paper, true); });
        V.add = null; R.toast('اترفعت واتسجلت في «66 أوراق المشروع» برقم ' + r.code + '.');
        if (A.kind === 'ipc' && R.fin) R.fin.load('fresh');
        R.backTo(A.kind === 'dwg' ? 'papers/drawings' : A.kind === 'ipc' ? 'papers/ipcs' : A.kind === 'grt' ? 'papers/grt' : 'papers/contract/' + A.contract);
        loadP(true);
      });
    }).catch(function () { V.busy = false; V.err = 'الملف ما اتجهزش. جرّب تصوّر تاني.'; R.render(true); });
  }
  function onFiles(e) {
    var t = e.target; if (!V.add || (t.id !== 'pa-cam' && t.id !== 'pa-pdf')) return false;
    var files = Array.prototype.slice.call(t.files || []); if (!files.length) return true;
    if (t.id === 'pa-pdf') {
      var f = files[0];
      if (f.size > 25 * 1048576) { V.add.err.file = 'الملف أكبر من 25 ميجا.'; R.render(true); return true; }
      f.arrayBuffer().then(function (buf) {
        var u8 = new Uint8Array(buf), head = String.fromCharCode.apply(null, u8.subarray(0, 5));
        if (head !== '%PDF-') { V.add.err.file = 'الملف ده مش PDF.'; return R.render(true); }
        var m = String.fromCharCode.apply(null, u8.subarray(0, Math.min(u8.length, 400000))).match(/\/Type\s*\/Page[^s]/g);
        collect(); V.add.file = { name: f.name, size: f.size, b64: bytesToB64(u8), pages: m ? m.length : '' }; delete V.add.err.file;
        if (V.add.kind === 'dwg') guessFromName(f.name);
        R.render(true);
      });
      return true;
    }
    collect();
    Promise.all(files.slice(0, 30).map(shrinkPage)).then(function (urls) { V.add.pages = V.add.pages.concat(urls).slice(0, 40); delete V.add.err.file; R.render(true); }, function () { V.add.err.file = 'الصورة مش مقروءة.'; R.render(true); });
    return true;
  }
  /* «A-301_Rev3.pdf» ← الرقم A-301 والمراجعة 3 */
  function parseName(name) {
    var b = String(name || '').replace(/\.pdf$/i, ''), m = /([A-Za-z]{1,3})[-_ ]?(\d{2,4})/.exec(b), rv = /(?:rev|r)[-_ .]?(\d{1,2})/i.exec(b);
    if (!m) return null;
    var ref = m[1].toUpperCase() + '-' + m[2], rest = b.replace(m[0], '').replace(rv ? rv[0] : '', '').replace(/[_-]+/g, ' ').trim();
    return { ref: ref, rev: rv ? Number(rv[1]) : 0, title: rest, cat: PREFIX[m[1].toUpperCase().charAt(0)] || 'أخرى' };
  }
  function guessFromName(name) {
    var g = parseName(name), A = V.add; if (!g) return;
    if (!A.ref) A.ref = g.ref; if (!A.prev && (A.rev === 0 || A.rev === '0' || A.rev === '')) A.rev = g.rev; if (!A.title && g.title) A.title = g.title;
    if (A.cat === 'معمارى' && g.cat) A.cat = g.cat;
  }

  /* ---------- التجربة ---------- */
  function demoKey() { return 'ess_demo_pap_' + S.project; }
  function demoPapers() {
    var saved = R.load(demoKey());
    var day = function (n) { return R.iso(Date.now() - n * 864e5); };
    var base = saved || (S.project === 'PRJ-001' ? [
      ['A-301', 'الواجهة الأمامية — ناصية', 3, 6, 'واجهات', '1:50', 'للتنفيذ', 1], ['A-301', 'الواجهة الأمامية — ناصية', 2, 24, 'واجهات', '1:50', 'للتنفيذ', 24],
      ['A-302', 'الواجهة الخلفية', 2, 24, 'واجهات', '1:50', 'للتنفيذ', 24], ['A-305', 'تفاصيل الكرانيش', 1, 41, 'واجهات', '1:5', 'بملاحظات', 41],
      ['A-101', 'مسقط الدور الأرضى', 2, 29, 'معمارى', '1:100', 'للتنفيذ', 29], ['A-110', 'غرفة الطلمبات', 1, 39, 'معمارى', '1:100', 'للتنفيذ', 39],
      ['S-201', 'تسليح سور الموقع', 1, 60, 'إنشائى', '1:50', 'للتنفيذ', 60], ['E-201', 'إنارة الواجهات', 0, 33, 'كهرباء', '1:100', 'بملاحظات', 33], ['P-401', 'تغذية خزان الحريق', 1, 48, 'صحى', '1:100', 'للتنفيذ', 48]
    ].map(function (d, i) { return { code: 'PAP-' + ('00' + (i + 1)).slice(-3), kind: 'dwg', ref: d[0], title: d[1], rev: d[2], date: day(d[3]), cat: d[4], scale: d[5], status: d[6], by: 'الاستشارى', upAt: day(d[7]), upBy: 'م. محمود رأفت', items: i === 0 ? 'C1-B01, C1-B02' : '' }; })
      .concat([{ code: 'PAP-010', kind: 'doc', contract: 'C1', cat: 'العقد الموقّع', title: 'العقد الموقّع', date: day(150), pages: 12, upAt: day(140), upBy: 'المدير' },
        { code: 'PAP-011', kind: 'doc', contract: 'C1', cat: 'المقايسة التعاقدية', title: 'المقايسة التعاقدية', date: day(150), pages: 6, upAt: day(140), upBy: 'المدير' },
        { code: 'PAP-012', kind: 'grt', contract: 'C1', cat: 'ضمان حسن تنفيذ', ref: 'بنك القاهرة 55120', value: 174000, date: day(145), expiry: day(-21), upAt: day(140), upBy: 'المحاسب' }]) : []);
    return { ok: true, at: Date.now(), project: S.project, rows: base, sheet: true, boqN: (S.data.boq || []).length,
      contracts: (S.data.contracts || []).map(function (c, i) { return [c[0], c[1], c[2], c[3], /^C/.test(c[0]) ? day(152) : '', day(150 - i * 5), /^C/.test(c[0]) ? 0 : 90, '', c[4], [3480000, 820000, 360000, 240000, 180000][i] || 150000, 0, /^C/.test(c[0]) ? '5%' : '']; }),
      proj: { contractDate: '', start: R.project().start, duration: 0, finish: '', consultant: 'الاستشارى' } };
  }
  function saveDemo() { var d = pap(); if (d) R.store(demoKey(), d.rows); }
  function demoAdd(paper, f) {
    var d = pap(), n = (d.rows || []).reduce(function (m, x) { return Math.max(m, Number(String(x.code).split('-')[1]) || 0); }, 0) + 1;
    var x = JSON.parse(JSON.stringify(paper)); x.code = 'PAP-' + ('00' + n).slice(-3); x.upAt = R.today(); x.upBy = R.me().name;
    if (x.kind === 'dwg') x.ref = x.ref.toUpperCase();
    if (x.kind === 'ipc') { var o = ipcOpt(x.ipc); x.value = o ? o[8] : 0; x.contract = x.ipc.split('-')[0]; x.diff = x.approved - x.value; x.title = 'مستخلص ' + x.ipc + ' — النسخة المعتمدة'; x.ref = x.ipc; }
    if (x.kind === 'grt') x.title = x.cat + (x.ref ? ' — ' + x.ref : '');
    if (x.kind === 'doc' && !x.title) x.title = x.cat;
    d.rows = (d.rows || []).concat([x]); R.store(key(), d); saveDemo();
    return R.blob.put(bkey(x), b64ToBlob(f.b64, f.mime)).then(function () {
      markOff(x, true); V.busy = false; var A = V.add; V.add = null;
      R.toast('اترفعت (في التجربة على الجهاز بس) برقم ' + x.code + '.');
      R.backTo(A.kind === 'dwg' ? 'papers/drawings' : A.kind === 'ipc' ? 'papers/ipcs' : A.kind === 'grt' ? 'papers/grt' : 'papers/contract/' + A.contract);
    });
  }

  /* ---------- الربط ---------- */
  R.views.papers = function (r) {
    if (r.sub === 'contract') return viewContract(decodeURIComponent(r.arg || ''));
    if (r.sub === 'drawings') return viewDrawings();
    if (r.sub === 'ipcs') return viewIpcCopies();
    if (r.sub === 'grt') return viewGrt();
    if (r.sub === 'view') return viewViewer(decodeURIComponent(r.arg || ''));
    if (r.sub === 'add') return viewAdd(r);
    return viewHome();
  };
  R.papers = { load: loadP, rows: rows, drawingSets: drawingSets, getFile: getFile, parseName: parseName, isOff: isOff, dwgRow: dwgRow, canUp: canUp, byCode: byCode, slash: slash, chipSt: chipSt, drawingArt: drawingArt,
    loadPdfJs: loadPdfJs, b64ToBlob: b64ToBlob, bytesToB64: bytesToB64, demoAdd: function (paper, f) { return demoAdd(paper, f); }, store: function () { R.store(key(), pap()); }, pap: pap, V: V };
  R.acts['pap-reload'] = function () { V.loadErr = ''; loadP(true); R.toast('بنحدّث الأوراق…'); };
  R.acts['pap-flt'] = function (b) { V.flt = b.getAttribute('data-v'); R.render(true); };
  R.acts['pap-old'] = function (b) { V.old = !!b.checked; R.render(true); };
  R.acts['pap-bulk'] = function (b) { bulkOffline(b); };
  R.acts['pap-ipctab'] = function (b) { V.ipcTab = b.getAttribute('data-v'); R.render(true); };
  R.acts['pap-info'] = function (b) { info(b.getAttribute('data-code')); };
  R.acts['pap-st'] = function (b) { setStatus(b); };
  R.acts['pap-share'] = function (b) { share(b.getAttribute('data-code')); };
  R.acts['pap-items'] = function (b) { items(b.getAttribute('data-code')); };
  R.acts['pap-rev'] = function (b) { var x = byCode(b.getAttribute('data-code')); if (x) R.go('papers/add/dwg/' + encodeURIComponent(x.ref)); };
  R.acts['pap-off'] = function (b) {
    var x = byCode(b.getAttribute('data-code')); if (!x) return;
    if (isOff(x)) { R.blob.del(bkey(x)); markOff(x, false); R.toast('اتشالت من الجهاز.'); return R.render(true); }
    if (!R.LIVE) { markOff(x, true); R.toast('اتحفظت على الجهاز.'); return R.render(true); }
    getFile(x).then(function (f) { R.toast(f ? 'اتحفظت على الجهاز، وتفتح من غير نت.' : 'ما اتحفظتش. اتأكد من النت.'); R.render(true); });
    preloadPdfJs();
  };
  R.acts['pap-zoom'] = function (b) {
    var z = [0.6, 1, 1.5, 2, 3, 4], i = z.indexOf(V.zoom); if (i < 0) i = 1;
    i = Math.max(0, Math.min(z.length - 1, i + Number(b.getAttribute('data-v')))); V.zoom = z[i];
    var t = document.getElementById('vw-z'); if (t) t.textContent = Math.round(V.zoom * 100) + '%';
    paintViewer();
  };
  R.acts['pa-kind'] = function (b) { collect(); var k = b.getAttribute('data-v'); if (V.add.kind === k) return; var keep = { pages: V.add.pages, file: V.add.file, notes: V.add.notes, _for: V.add._for }; V.add = freshAdd(k, ''); for (var q in keep) V.add[q] = keep[q]; R.render(true); };
  R.acts['pa-set'] = function (b) { collect(); var k = b.getAttribute('data-k'); V.add[k] = b.getAttribute('data-v'); delete V.add.err[k]; R.render(true); };
  R.acts['pa-delpg'] = function (b) { collect(); V.add.pages.splice(Number(b.getAttribute('data-i')), 1); R.render(true); };
  R.acts['pa-delfile'] = function () { collect(); V.add.file = null; R.render(true); };
  R.acts['pa-cancel'] = function () { V.add = null; R.back(); };
  R.acts['pa-save'] = function () { save(); };
  R.acts['pa-pickct'] = function () {
    collect();
    R.openSheet({ title: 'العقد', value: V.add.contract, items: contractsX().map(function (c) { return { v: c.code, code: c.code, name: R.party(c.party).name, sub: c.desc }; }), onPick: function (v) { V.add.contract = v; delete V.add.err.contract; R.render(true); } });
  };
  R.acts['pa-pickipc'] = function () {
    collect(); var l = (ipcRep() || []).filter(function (x) { return x[6] !== 'ملغى'; }); if (!l.length) return R.toast(ipcRep() ? 'مفيش مستخلصات.' : 'بنجيب المستخلصات…');
    var have = {}; rows('ipc').forEach(function (x) { have[x.ipc] = 1; });
    R.openSheet({ title: 'المستخلص', value: V.add.ipc, items: l.map(function (x) { return { v: x[0], code: x[0], name: R.party(R.contract(x[1]).party).name, sub: x[6] + ' • الصافي ' + num(x[8]) + (have[x[0]] ? ' • ليه نسخة' : ''), end: have[x[0]] ? '✓' : '' }; }),
      onPick: function (v) { V.add.ipc = v; delete V.add.err.ipc; R.render(true); } });
  };
  R.inputs.push(function (e) {
    if (!V.add || !e.target.getAttribute) return false;
    var k = e.target.getAttribute('data-k'); if (!k || !/^pa-/.test(e.target.id || '')) return false;
    readField(e.target);
    if (V.add.kind === 'ipc' && k === 'approved') { clearTimeout(V.t); V.t = setTimeout(function () { var el = document.activeElement, id = el && el.id, pos = el && el.selectionStart; R.render(true); var n = id && document.getElementById(id); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) { } } }, 600); }
    return true;
  });
  R.changes.push(onFiles);
  R.on.render = (R.on.render || []).concat([function (r) { if (r && r.name === 'papers' && r.sub === 'view') setTimeout(paintViewer, 0); }]);
  R.on.leave = (R.on.leave || []).concat([function (o) { if (o.from && o.from.name === 'papers' && o.from.sub === 'view' && !(o.to.name === 'papers' && o.to.sub === 'view')) { paintSeq++; V.zoom = 1; } }]);
  R.on.data = (R.on.data || []).concat([function () { if (canSee() && pap() && Date.now() - pap().at > 10 * 60e3) loadP(); }]);
});
