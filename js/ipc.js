/* المرحلة 2: المستخلصات (4.1 المستخلصات، 4.2 اعتماد العميل والطباعة، 4.3 تجهيز مستخلص جديد).
   المستخلص بيتجهز من الحصر المعتمد اللي لسه ما دخلش مستخلص، لحد تاريخ بتختاره. بعد اعتماد المدير السكريبت بيكتب رقمه على سطور الحصر
   ويضيف رأسه في «30 سجل المستخلصات» (أو «33» للباطن)، ومعادلات الورقة بتحسب التأمين والدفعة المقدمة والضرايب والصافي.
   الدفعات منفصلة: بتتسجل على العقد «تحت الحساب»، ومش لازم تتربط بمستخلص. */
(window.ESS_EXT = window.ESS_EXT || []).push(function (R) {
  'use strict';
  var S = R.S, IC = R.IC, esc = R.esc, num = R.num, qn = R.qn, money = R.money, short = R.short;
  var D = { busy: false, set: null };

  function rep() { return R.fin ? R.fin.rep() : null; }
  function isSub(c) { return /^[SP]/.test(c || ''); }
  function term(code) { var r = rep(), t = ((r && r.terms) || []).filter(function (x) { return x[0] === code; })[0]; return t ? { retCap: t[1] || 0, advRec: t[2] || 0, penCap: t[3] || 0 } : { retCap: 0, advRec: 0, penCap: 0 }; }
  function contractOf(code) { return R.fin.contracts().filter(function (c) { return c.code === code; })[0] || null; }
  /* سطور الحصر المعتمد من غير مستخلص: [العقد، الكود، التاريخ، البند، البيان، الكمية، القيمة] */
  function unbilled(code, to) {
    var r = rep(); if (!r) return [];
    return (r.unbilled || []).filter(function (x) { return x[0] === code && (!to || !x[2] || x[2] <= to); });
  }
  function ipcsOf(code) { var r = rep(); return ((r && r.ipcs) || []).filter(function (x) { return x[1] === code; }).sort(function (a, b) { return a[2] - b[2]; }); }
  function contractsWithUnbilled() {
    var by = {}; ((rep() || {}).unbilled || []).forEach(function (x) { by[x[0]] = (by[x[0]] || 0) + x[6]; });
    return Object.keys(by).map(function (k) { return { code: k, value: by[k], c: contractOf(k) || { code: k, desc: R.contract(k).desc, party: R.contract(k).party } }; });
  }
  /* نفس خصومات معادلة «30»: على الأعمال التراكمية، والحالي = التراكمي − السابق */
  function ded(c, t, g) {
    var ret = t.retCap > 0 ? Math.min(g * (c.ret || 0), t.retCap * (c.value || 0)) : g * (c.ret || 0);
    var adv = Math.min(g * (t.advRec || 0), c.adv || 0), wht = g * (c.wht || 0), vat = g * (c.vat || 0);
    return { ret: ret, adv: adv, wht: wht, vat: vat };
  }
  function calc(F) {
    var c = contractOf(F.contract); if (!c) return null;
    var t = term(F.contract), rows = unbilled(F.contract, F.to), cur = rows.reduce(function (s, x) { return s + x[6]; }, 0);
    var prev = ipcsOf(F.contract).filter(function (x) { return x[6] !== 'ملغى'; }).reduce(function (s, x) { return s + (x[7] || 0); }, 0);
    var a = ded(c, t, prev + cur), b = ded(c, t, prev), pen = Number(F.penalty) || 0, oth = Number(F.otherDed) || 0;
    var d = { ret: a.ret - b.ret, adv: a.adv - b.adv, wht: a.wht - b.wht, vat: a.vat - b.vat };
    return { c: c, rows: rows, cur: cur, prev: prev, d: d, pen: pen, oth: oth, net: cur - d.ret - d.adv - d.wht - pen - oth + d.vat, n: ipcsOf(F.contract).reduce(function (m, x) { return Math.max(m, x[2] || 0); }, 0) + 1 };
  }
  function preview(F) {
    if (!rep()) { R.fin.load(); return '<div class="fh">بنجيب الحصر المعتمد من ملف المشروع…</div>'; }
    if (!F.contract) return '';
    var k = calc(F); if (!k) return '';
    if (!k.rows.length) return '<div class="alert warn">' + IC.alert + '<div>مفيش حصر معتمد على ' + esc(F.contract) + ' من غير مستخلص' + (F.to ? ' لحد ' + esc(R.dateShort(R.isoTime(F.to))) : '') + '. اعتمد الحصر الأول، أو غيّر التاريخ.</div></div>';
    var by = {}; k.rows.forEach(function (x) { var o = by[x[3]] = by[x[3]] || { code: x[3], desc: x[4], qty: 0, v: 0, n: 0 }; o.qty += x[5]; o.v += x[6]; o.n++; });
    var items = Object.keys(by).map(function (i) { return by[i]; }).sort(function (a, b) { return b.v - a.v; });
    var line = function (l, v, cls) { return '<div class="fb-r' + (cls ? ' ' + cls : '') + '"><span>' + l + '</span><b>' + money(v) + '</b></div>'; };
    var sub = isSub(F.contract), c = k.c;
    return '<div class="card pad finbox ipcp"><div class="acct-h">مستخلص ' + esc(F.contract) + '-' + ('0' + k.n).slice(-2) + ' (تقديري)</div>' +
      line('أعمال سابقة في مستخلصات', k.prev) + line('الأعمال الحالية — ' + k.rows.length + ' سطر حصر', k.cur) +
      (k.d.ret ? line('− تأمين أعمال ' + num((c.ret || 0) * 100, 1) + '%', k.d.ret) : '') + (k.d.adv ? line('− استهلاك الدفعة المقدمة', k.d.adv) : '') +
      (k.d.wht ? line('− خصم منبع ' + num((c.wht || 0) * 100, 1) + '%', k.d.wht) : '') + (k.pen ? line('− غرامات', k.pen) : '') + (k.oth ? line('− خصومات أخرى', k.oth) : '') +
      (k.d.vat ? line('+ ض.ق.م ' + num((c.vat || 0) * 100, 1) + '%', k.d.vat) : '') + line('= صافي المستخلص', k.net, 'tot ' + (k.net < 0 ? 'red' : 'green')) + '</div>' +
      (!c.ret && !c.wht && !c.vat && !sub ? '<div class="alert info">' + IC.info + '<div>العقد ده مفيهوش تأمين ولا ضرايب في «11 العقود»، فالصافي = الأعمال. لو فيه نسب، سجّلها في العقد قبل الاعتماد.</div></div>' : '') +
      '<div class="sect">البنود<span class="s">' + items.length + ' بند</span></div><div class="list boxed">' + items.slice(0, document.body.classList.contains('wide') ? 400 : 8).map(function (o) {
        return '<div class="row">' + R.lead('ruler', 'ink') + '<span class="rm"><span class="rt"><span class="ltr">' + esc(o.code) + '</span> ' + esc(o.desc) + '</span><span class="rs">' + qn(o.qty) + ' ' + esc(R.boq(o.code).unit || '') + ' • ' + o.n + ' سطر حصر</span></span><span class="re"><span class="amt">' + money(o.v) + '</span></span></div>';
      }).join('') + (items.length > 8 && !document.body.classList.contains('wide') ? '<div class="row more">و ' + (items.length - 8) + ' بند كمان</div>' : '') + '</div>' +
      '<div class="fh">الأرقام النهائية بتحسبها «' + (sub ? '33 سجل مستخلصات الباطن' : '30 سجل المستخلصات') + '» بعد الترحيل، بنفس الشروط.' + (sub ? ' مستخلص الباطن بيتعتمد على طول مع اعتماد المدير.' : ' مستخلص العميل بيتسجل «مقدَّم» لحد ما تسجّل اعتماد العميل.') + '</div>';
  }

  /* ---------- شاشة المستخلصات ---------- */
  function chipOf(s) { return /معتمد/.test(s) ? 'c-ok' : /ملغى/.test(s) ? 'c-void' : /مقد/.test(s) ? 'c-reg' : 'c-draft'; }
  function viewIpcs() {
    var cl = R.role() === 'client';
    var w = R.fin.waitBox('المستخلصات من «30 سجل المستخلصات» و«33 سجل مستخلصات الباطن».');
    if (w) return R.head({ title: 'المستخلصات', back: !cl, pbar: true }) + '<main class="view">' + w + '</main>' + R.nav('ipcs');
    var r = rep(), canNew = R.canDo('ipc'), canSet = ['acc', 'owner', 'admin'].indexOf(R.role()) >= 0;
    var cts = R.fin.contracts().filter(function (c) { return !cl || c.party === (S.data.user || {}).party; });
    var pend = R.docs(function (x) { return x.type === 'ipc' && x.status === 'مسجَّل'; });
    var waiting = (r.ipcs || []).filter(function (x) { return /مقد/.test(x[6]); });
    var ubAll = cl ? 0 : (r.unbilled || []).reduce(function (s, x) { return s + x[6]; }, 0);
    var top = cl ? '' : '<div class="kgrid">' + R.kpiCard('حصر من غير مستخلص', short(ubAll), (r.unbilled || []).length + ' سطر', ubAll ? 'gold' : '') +
      R.kpiCard('مستني اعتماد العميل', waiting.length, waiting.length ? short(waiting.reduce(function (s, x) { return s + (x[8] || 0); }, 0)) + ' صافي' : 'مفيش', waiting.length ? 'gold' : '') + '</div>' +
      (pend.length ? '<div class="alert info">' + IC.clock + '<div>' + pend.length + ' مستخلص في التطبيق مستني اعتماد المدير قبل ما يتسجل في الشيت.</div></div>' : '');
    var due = !cl && R.fin.ipcDue ? R.fin.ipcDue() : [];
    var dueHtml = due.length ? '<div class="sect">مستخلص الشهر مستحق<span class="s">' + due.length + '</span></div><div class="list boxed">' + due.map(function (d) {
      var ub = unbilled(d.code).reduce(function (s, x) { return s + x[6]; }, 0);
      return '<div class="row">' + R.lead('stmt', 'gold') + '<span class="rm"><span class="rt">' + esc(d.code + ' — ' + R.party(d.party).name) + '</span><span class="rs">' + (d.last ? 'آخر مستخلص معتمد ' + esc(R.dateShort(R.isoTime(d.last))) + ' (' + d.days + ' يوم)' : 'مفيش ولا مستخلص معتمد') + '</span>' +
        (canNew && ub ? '<span class="rx"><button class="lnk" data-act="ipc-new" data-c="' + esc(d.code) + '">' + IC.plus + 'جهّز المستخلص (' + short(ub) + ')</button></span>' : '') + '</span><span class="amt">' + short(d.unbilled) + '</span></div>';
    }).join('') + '</div>' : '';
    var list = cts.map(function (c) {
      var xs = ipcsOf(c.code), ub = cl ? [] : unbilled(c.code), ubv = ub.reduce(function (s, x) { return s + x[6]; }, 0);
      var live = xs.filter(function (x) { return x[6] !== 'ملغى'; }), lastLive = live[live.length - 1];
      var mine = pend.filter(function (x) { return x.contract === c.code; });
      return '<details class="card boqc"' + (cts.length < 4 || ubv || mine.length || xs.some(function (x) { return /مقد/.test(x[6]); }) ? ' open' : '') + '><summary><span class="bc ltr">' + esc(c.code) + '</span><span class="bn">' + esc(R.party(c.party).name) + '<small>' + xs.length + ' مستخلص — ' + esc(c.desc) + '</small></span><b>' + short(c.sub ? c.works : c.executed) + '</b></summary>' +
        '<div class="boql">' + (xs.length ? xs.map(function (x) {
          var acts = '';
          if (!cl) acts += '<button class="lnk" data-act="ipc-pdf" data-code="' + esc(x[0]) + '">' + IC.download + 'PDF</button>';
          if (canSet && !c.sub && /مقد/.test(x[6])) acts += '<button class="lnk" data-act="ipc-ok" data-code="' + esc(x[0]) + '">' + IC.check + 'اعتمده العميل</button>';
          if (canSet && x === lastLive && x[6] !== 'ملغى') acts += '<button class="lnk red" data-act="ipc-void" data-code="' + esc(x[0]) + '">' + IC.x + 'إلغاء</button>';
          if (cl && R.LIVE) acts += '<button class="lnk" data-act="ipc-pdf" data-code="' + esc(x[0]) + '">' + IC.download + 'PDF</button>';
          return '<div class="bi"><div class="bt"><span class="ltr">' + esc(x[0]) + '</span> — ' + esc(x[3] || '') + ' <span class="chip ' + chipOf(x[6]) + '">' + esc(x[6] || '') + '</span></div>' +
            '<div class="bs">الأعمال ' + num(x[7]) + ' — الصافي ' + num(x[8]) + (x[4] ? ' — اتقدّم ' + esc(R.dateShort(R.isoTime(x[4]))) : '') + (x[5] ? ' — اتعتمد ' + esc(R.dateShort(R.isoTime(x[5]))) : '') + '</div>' +
            (acts ? '<div class="subacts">' + acts + '</div>' : '') + '</div>';
        }).join('') : '<div class="bi"><div class="bs">لسه مفيش مستخلصات على العقد ده.</div></div>') +
        (mine.length ? mine.map(function (x) { return '<div class="bi"><div class="bt">' + esc(x.no) + ' — مستخلص في التطبيق <span class="chip c-reg">مستني المدير</span></div><div class="bs">' + money(x.ipcGross) + ' — حصر لحد ' + esc(x.to) + '</div></div>'; }).join('') : '') +
        (ubv ? '<div class="bi"><div class="bs"><b>' + money(ubv) + '</b> حصر معتمد من غير مستخلص (' + ub.length + ' سطر)</div>' + (canNew ? '<div class="subacts"><button class="lnk" data-act="ipc-new" data-c="' + esc(c.code) + '">' + IC.plus + 'جهّز مستخلص جديد</button></div>' : '') + '</div>' : '') +
        '</div></details>';
    }).join('');
    return R.head({ title: 'المستخلصات', back: !cl, pbar: true }) + '<main class="view">' + top + dueHtml +
      (canNew && !cl ? '<button class="btn wide" data-act="go" data-to="new/ipc">' + IC.plus + 'مستخلص جديد</button>' : '') +
      '<div class="sect">العقود</div>' + list +
      (cl ? '' : '<p class="hint">الدفعات منفصلة عن المستخلصات: بتتسجل على العقد تحت الحساب، و«24 دفتر النقدية» بيوزعها. المستخلص = الأعمال المعتمدة ناقص التأمين والدفعة المقدمة والضرايب.</p>') + '</main>' + R.nav('ipcs');
  }

  /* ---------- اعتماد العميل / الإلغاء ---------- */
  function openSet(code, status) {
    var x = ((rep() || {}).ipcs || []).filter(function (y) { return y[0] === code; })[0]; if (!x) return;
    var el = document.getElementById('sheet'); el.className = 'sheet'; el.hidden = false;
    var ok = status === 'معتمد';
    el.innerHTML = '<div class="panel" role="dialog" aria-labelledby="ipc-h"><div class="ph"><b id="ipc-h">' + (ok ? 'اعتماد العميل للمستخلص ' : 'إلغاء المستخلص ') + esc(code) + '</b><button class="hbtn" data-act="sheet-close" aria-label="إغلاق">' + IC.x + '</button></div><div class="body form">' +
      (ok ? '<div class="fld"><label class="fl" for="ipc-date">تاريخ اعتماد العميل<span class="rq">*</span></label><div class="fb"><input type="date" id="ipc-date" max="' + R.today() + '" value="' + R.today() + '"></div></div>' +
        '<div class="fld"><label class="fl" for="ipc-doc">قيمة مستند العميل<span class="tag">اختياري</span></label><div class="fb"><input id="ipc-doc" inputmode="decimal" placeholder="' + num(x[8]) + '"><span class="u">' + R.cur() + '</span></div><div class="fh">الصافي اللي العميل اعتمده فعلًا. الشيت بيحسب الفرق عن المحسوب.</div></div>' +
        '<div class="fld"><label class="fl" for="ipc-pen">غرامات خصمها العميل<span class="tag">اختياري</span></label><div class="fb"><input id="ipc-pen" inputmode="decimal" placeholder="0"><span class="u">' + R.cur() + '</span></div></div>'
        : '<div class="fld"><label class="fl" for="ipc-why">السبب<span class="rq">*</span></label><div class="fb tall"><textarea id="ipc-why" rows="2" placeholder="اتقدّم غلط، أو العميل رفضه…"></textarea></div><div class="fh">سطور الحصر بتاعته بترجع من غير رقم مستخلص، فتقدر تعمل مستخلص جديد بيها.</div></div>') +
      '<div id="ipc-err"></div><button class="btn wide' + (ok ? '' : ' dngf') + '" data-act="ipc-do" data-code="' + esc(code) + '" data-st="' + status + '">' + (ok ? IC.check + 'سجّل الاعتماد' : IC.x + 'إلغاء المستخلص') + '</button></div></div>';
  }
  function doSet(b) {
    var code = b.getAttribute('data-code'), st = b.getAttribute('data-st'), g = function (id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; };
    var payload = { action: 'ipcSet', project: S.project, code: code, status: st, date: g('ipc-date'), clientDoc: g('ipc-doc').replace(/,/g, ''), penalty: g('ipc-pen').replace(/,/g, ''), reason: g('ipc-why') };
    var err = function (m) { var e = document.getElementById('ipc-err'); if (e) e.innerHTML = '<div class="alert err">' + IC.alert + '<div>' + esc(m) + '</div></div>'; };
    if (st === 'ملغى' && !payload.reason) return err('اكتب سبب الإلغاء.');
    if (payload.clientDoc && !(Number(payload.clientDoc) >= 0)) return err('قيمة مستند العميل لازم رقم.');
    if (!R.LIVE) { demoSet(payload); R.closeSheet(); R.toast(st === 'معتمد' ? 'اتسجل اعتماد العميل.' : 'اتلغى المستخلص ورجع الحصر بتاعه.'); return R.render(true); }
    if (D.busy) return; D.busy = true; b.disabled = true; b.textContent = 'بنكتب في ملف المشروع…';
    payload.idToken = S.token;
    R.post(R.CFG.WRITE_URL, payload, 60000).then(function (res) {
      D.busy = false;
      if (!res || !res.ok) { b.disabled = false; b.textContent = 'جرّب تاني'; return err((res && res.message) || 'ما اتسجلش. اتأكد من النت.'); }
      R.closeSheet(); R.toast(st === 'معتمد' ? 'اتسجل اعتماد العميل في «30 سجل المستخلصات».' : 'اتلغى المستخلص ورجع الحصر بتاعه.'); R.fin.load('fresh');
    });
  }
  /* ---------- PDF ---------- */
  function pdf(b) {
    var code = b.getAttribute('data-code');
    if (!R.LIVE) return demoPrint(code);
    if (D.busy) return; D.busy = true; var t = b.innerHTML; b.disabled = true; b.textContent = 'بنجهّز الـ PDF…';
    R.post(R.CFG.API_URL, { action: 'ipcPdf', idToken: S.token, project: S.project, code: code }, 90000).then(function (res) {
      D.busy = false; b.disabled = false; b.innerHTML = t;
      if (!res || !res.ok) return R.toast((res && res.message) || 'الـ PDF ما وصلش. جرّب تاني.');
      var bin = atob(res.data), arr = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([arr], { type: 'application/pdf' })), a = document.createElement('a');
      a.href = url; a.download = res.name; a.target = '_blank'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      if (res.check && /⚠/.test(res.check)) R.toast(res.check);
    });
  }

  /* ---------- التجربة ---------- */
  function demoData(r) {
    if (r.unbilled) return false;
    var day = function (n) { return R.iso(Date.now() - n * 864e5); }, out = [], k = 300;
    (S.data.boq || []).forEach(function (b, i) { if (b[5] > 0 && i % 2 === 0) { var q = Math.round(b[5] * 0.2 * 100) / 100; out.push([b[6], 'QS-0' + (k++), day(6 + i), b[0], b[1], q, Math.round(q * b[4])]); } });
    (S.data.subItems || []).forEach(function (b, i) { if (b[5] > 0 && i % 2 === 0) { var q = Math.round(b[5] * 0.25 * 100) / 100; out.push([b[6], 'SQ-0' + (k++), day(4 + i), b[0], b[1], q, Math.round(q * b[4])]); } });
    R.docs(function (x) { return (x.type === 'qs' || x.type === 'sq') && x.status === 'معتمد'; }).forEach(function (x) {
      var b = R.boq(x.type === 'qs' ? x.boq : x.item), q = x.approvedQty != null ? x.approvedQty : x.qty; if (b.contract && b.rate) out.push([b.contract, x.id || x.no, x.date, b.code, b.name, q, Math.round(q * b.rate)]);
    });
    r.unbilled = out; r.terms = (r.contracts || []).map(function (c) { return [c[0], /^C/.test(c[0]) ? 0.05 : 0, /^C/.test(c[0]) ? 0.1 : 0, 0.1]; });
    (r.contracts || []).forEach(function (c) { if (/^[SP]/.test(c[0])) c[7] = c[7] || 0.05; });
    return true;
  }
  R.ipcDemoId = function (x) { var n = ipcsOf(x.contract).reduce(function (m, y) { return Math.max(m, y[2] || 0); }, 0) + 1; return x.contract + '-' + ('0' + n).slice(-2); };
  function demoApply(x) {
    var r = rep(); if (!r || x.type !== 'ipc' || x.status !== 'معتمد') return;
    var k = calc(x); if (!k) return;
    var n = Number(String(x.id || '').split('-')[1]) || k.n, sub = isSub(x.contract);
    r.unbilled = (r.unbilled || []).filter(function (y) { return !(y[0] === x.contract && (!x.to || y[2] <= x.to)); });
    r.ipcs = (r.ipcs || []).concat([[x.id || R.ipcDemoId(x), x.contract, n, x.kind, x.date, sub ? R.today() : '', sub ? 'معتمد' : 'مقدَّم', k.cur, Math.round(k.net), 0, Math.round(k.net), Math.round(k.d.ret)]]);
    R.store('ess_rep_' + S.project, r);
  }
  function demoSet(p) {
    var r = rep(), x = (r.ipcs || []).filter(function (y) { return y[0] === p.code; })[0]; if (!x) return;
    if (p.status === 'معتمد') { x[6] = 'معتمد'; x[5] = p.date || R.today(); if (p.clientDoc) x[8] = Number(p.clientDoc); }
    else { x[6] = 'ملغى'; }
    R.store('ess_rep_' + S.project, r);
  }
  function demoPrint(code) {
    var r = rep(), x = (r.ipcs || []).filter(function (y) { return y[0] === code; })[0]; if (!x) return;
    var c = contractOf(x[1]) || {}, p = R.project();
    var html = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>' + esc(code) + '</title><style>body{font-family:Cairo,Tahoma,sans-serif;margin:28px;color:#111}h1{font-size:20px;margin:0 0 4px}' +
      '.bar{background:#151515;color:#C9A227;padding:10px 14px;border-radius:8px;margin-bottom:14px}table{width:100%;border-collapse:collapse;margin-top:10px}td,th{border:1px solid #ccc;padding:7px 10px;text-align:right}th{background:#f3efe4}.t{font-weight:800}</style></head><body>' +
      '<div class="bar"><b>ESS — Egypt Smart Solution</b></div><h1>مستخلص ' + esc(code) + ' — ' + esc(x[3] || '') + '</h1><div>' + esc(p.code + ' — ' + (p.name || '')) + ' • ' + esc(R.party(c.party).name) + ' • ' + esc(c.desc || '') + '</div>' +
      '<table><tr><th>البيان</th><th>القيمة</th></tr><tr><td>أعمال المستخلص</td><td>' + num(x[7]) + '</td></tr><tr><td>تأمين أعمال (تراكمي)</td><td>' + num(x[11]) + '</td></tr><tr class="t"><td>صافي المستخلص</td><td>' + num(x[8]) + '</td></tr>' +
      '<tr><td>الحالة</td><td>' + esc(x[6]) + '</td></tr><tr><td>تاريخ التقديم</td><td>' + esc(x[4] || '') + '</td></tr></table><p style="color:#777;font-size:12px">نسخة تجربة. في التشغيل الـ PDF بيطلع من «31 المستخلص» بكل البنود والكميات.</p></body></html>';
    var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0'; document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
    setTimeout(function () { try { f.contentWindow.print(); } catch (e) { } setTimeout(function () { f.remove(); }, 2000); }, 300);
  }

  /* ---------- الربط ---------- */
  R.ipc = { preview: preview, calc: calc, unbilled: unbilled, contractsWithUnbilled: contractsWithUnbilled };
  R.views.ipcs = viewIpcs;
  R.acts['ipc-new'] = function (b) { R.prefill('ipc', { contract: b.getAttribute('data-c') }); };
  R.acts['ipc-ok'] = function (b) { openSet(b.getAttribute('data-code'), 'معتمد'); };
  R.acts['ipc-void'] = function (b) { openSet(b.getAttribute('data-code'), 'ملغى'); };
  R.acts['ipc-do'] = function (b) { doSet(b); };
  R.acts['ipc-pdf'] = function (b) { pdf(b); };
  R.on.decided = (R.on.decided || []).concat([function (x) { if (!R.LIVE) demoApply(x); else if (x.type === 'ipc') R.fin.load('fresh'); }]);
  R.on.render = (R.on.render || []).concat([function () { if (!R.LIVE) { var r = rep(); if (r && demoData(r)) setTimeout(function () { R.render(true); }, 0); } }]);
});
