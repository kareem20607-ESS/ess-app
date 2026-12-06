/* المتابعة الهندسية: ربح كل بند، القيمة المكتسبة (CPI / SPI)، مطابقة الخامات، الملاحظات والتأخيرات، الإنتاجية، وتقييم المقاولين.
   الأرقام من «12 المقايسة» و«13 بنود الباطن» و«14 الجدول الزمنى» و«45 مطابقة الخامات» و«62 المراسلات والمتابعة» وسجل التطبيق. */
(window.ESS_EXT = window.ESS_EXT || []).push(function (R) {
  'use strict';
  var S = R.S, IC = R.IC, esc = R.esc, num = R.num, qn = R.qn, money = R.money, short = R.short, pct = R.pct;
  var V = { mq: '', ms: 'low', it: 'open' };
  function wait(t, nav) { var w = R.fin.waitBox(); return w ? R.head({ title: t, back: true, pbar: true }) + '<main class="view">' + w + '</main>' + R.nav(nav || '') : ''; }
  function rep() { return R.fin.rep(); }
  function bar(v, cls) { v = Math.max(0, Math.min(1, Number(v) || 0)); return '<div class="prog sm' + (cls ? ' ' + cls : '') + '"><i style="width:' + (v * 100).toFixed(1) + '%"></i></div>'; }
  function mascot(pose, size) { return window.ESS_ART ? '<div class="mascot">' + window.ESS_ART.burgul(pose, size || 84) + '</div>' : ''; }

  /* ---------- ربح كل بند ---------- */
  function viewMargins() {
    var w = wait('ربح البنود'); if (w) return w;
    var it = (rep().items || []).map(function (x) { return { code: x[0], contract: x[1], section: x[2], name: x[3], unit: x[4], qty: x[5], rate: x[6], done: x[7], dv: x[8], sc: x[9], m: x[10], mp: x[11] }; });
    var done = it.filter(function (x) { return x.dv > 0; });
    var tv = done.reduce(function (s, x) { return s + x.dv; }, 0), tc = done.reduce(function (s, x) { return s + x.sc; }, 0);
    var neg = done.filter(function (x) { return x.m < 0; }), low = done.filter(function (x) { return x.m >= 0 && x.mp < 0.05; }), nocost = done.filter(function (x) { return !x.sc; });
    var sec = {}; done.forEach(function (x) { var k = x.section || 'بدون قسم'; sec[k] = sec[k] || { v: 0, c: 0, n: 0 }; sec[k].v += x.dv; sec[k].c += x.sc; sec[k].n++; });
    var q = V.mq.trim(), list = done.filter(function (x) { return !q || (x.code + ' ' + x.name).indexOf(q) >= 0; });
    if (V.ms === 'low') list.sort(function (a, b) { return a.mp - b.mp; }); else list.sort(function (a, b) { return b.dv - a.dv; });
    return R.head({ title: 'ربح البنود', back: true, pbar: true }) + '<main class="view">' +
      '<div class="kgrid">' + R.kpiCard('قيمة المنفذ', short(tv), done.length + ' بند') + R.kpiCard('تكلفة الباطن', short(tc), 'المرتبطة بالبنود') + R.kpiCard('الهامش', short(tv - tc), pct(tv ? (tv - tc) / tv : 0), tv - tc < 0 ? 'red' : 'green') +
      R.kpiCard('بنود بخسارة', neg.length, low.length + ' هامشها أقل من 5%', neg.length ? 'red' : '') + '</div>' +
      (nocost.length ? '<div class="alert info">' + IC.info + '<div>' + nocost.length + ' بند منفّذ من غير تكلفة باطن مربوطة (تنفيذ ذاتي أو ربط ناقص في «13 بنود الباطن»)، فهامشه بيبان 100%.</div></div>' : '') +
      '<div class="sect">حسب القسم</div><div class="list boxed">' + Object.keys(sec).sort(function (a, b) { return sec[b].v - sec[a].v; }).map(function (k) {
        var x = sec[k], mp = x.v ? (x.v - x.c) / x.v : 0;
        return '<div class="row">' + R.lead('layers', mp < 0 ? 'red' : mp < 0.05 ? 'gold' : 'green') + '<span class="rm"><span class="rt">' + esc(k) + '</span><span class="rs">' + x.n + ' بند — منفذ ' + short(x.v) + ' — تكلفة ' + short(x.c) + '</span></span><span class="amt' + (mp < 0 ? ' red' : '') + '">' + pct(mp) + '</span></div>';
      }).join('') + '</div>' +
      '<div class="sect">البنود<span class="s"><button class="lnk" data-act="m-sort">' + (V.ms === 'low' ? 'الأقل هامشًا أولًا' : 'الأكبر قيمة أولًا') + '</button></span></div>' +
      '<div class="fb srch">' + IC.search + '<input id="m-q" data-mq="1" placeholder="بحث بالكود أو الاسم" value="' + esc(V.mq) + '"></div>' +
      '<div class="list boxed">' + list.slice(0, 80).map(function (x) {
        return '<div class="row">' + R.lead(x.m < 0 ? 'alert' : 'bars', x.m < 0 ? 'red' : x.mp < 0.05 ? 'gold' : 'ink') + '<span class="rm"><span class="rt"><span class="ltr">' + esc(x.code) + '</span> ' + esc(x.name) + '</span><span class="rs">' + qn(x.done) + ' ' + esc(x.unit) + ' × ' + num(x.rate) + ' = ' + short(x.dv) + ' — تكلفة ' + short(x.sc) + '</span></span><span class="amt' + (x.m < 0 ? ' red' : '') + '">' + pct(x.mp) + '</span></div>';
      }).join('') + '</div><p class="hint">الهامش = قيمة المنفذ بفئة العميل − تكلفة الباطن المعتمدة المرتبطة بالبند (من «12 المقايسة»). البند اللي بيخسر بيتراجع فئته أو كميته قبل المستخلص الجاي.</p></main>' + R.nav('');
  }

  /* ---------- القيمة المكتسبة ---------- */
  function viewEvm() {
    var w = wait('القيمة المكتسبة'); if (w) return w;
    var r = rep(), f = r.fin || {}, it = r.items || [], led = R.fin.ledger();
    var EV = it.reduce(function (s, x) { return s + x[8]; }, 0) || f.executed || 0;
    var subCost = R.fin.contracts().filter(function (c) { return c.sub; }).reduce(function (s, c) { return s + c.works; }, 0);
    var direct = led.filter(function (x) { return (x.kind === 'مصروف موقع' || (x.kind === 'صرف لمورد' && !x.contract)); }).reduce(function (s, x) { return s + x.out; }, 0);
    var AC = subCost + direct;
    var BAC = R.fin.contracts().filter(function (c) { return !c.sub; }).reduce(function (s, c) { return s + c.value; }, 0);
    var today = R.isoTime(R.today()), PV = 0, hasS = (r.sched || []).length > 0;
    (r.sched || []).forEach(function (x) {
      var v = x[3] || 0, a = x[4] ? R.isoTime(x[4]) : null, b = x[5] ? R.isoTime(x[5]) : null; if (!v || !a || !b) return;
      PV += v * Math.max(0, Math.min(1, (today - a) / Math.max(1, b - a)));
    });
    var CPI = AC ? EV / AC : 0, SPI = PV ? EV / PV : 0, budget = BAC ? BAC * (AC && EV ? AC / EV : 1) : 0;
    var tile = function (t, v, s2, good) { return '<div class="card kpi ' + (good == null ? '' : good ? 'green' : 'red') + '"><div class="kl">' + t + '</div><div class="kv">' + v + '</div><div class="ks">' + s2 + '</div></div>'; };
    return R.head({ title: 'القيمة المكتسبة', back: true, pbar: true }) + '<main class="view">' +
      '<div class="kgrid">' + tile('EV — المكتسب', short(EV), 'قيمة المنفذ بفئة العميل') + tile('AC — التكلفة الفعلية', short(AC), 'باطن معتمد ' + short(subCost) + ' + مباشر ' + short(direct)) +
      tile('PV — المخطط', hasS ? short(PV) : '—', hasS ? 'من «14 الجدول الزمنى»' : 'الجدول فاضي') + tile('BAC — قيمة العقود', short(BAC), 'عقود العميل') + '</div>' +
      '<div class="kgrid">' + tile('CPI', AC ? num(CPI, 2) : '—', CPI >= 1 ? 'كل جنيه تكلفة بيجيب ' + num(CPI, 2) : 'التكلفة أعلى من المكتسب', AC ? CPI >= 1 : null) +
      tile('SPI', hasS && PV ? num(SPI, 2) : '—', hasS ? (SPI >= 1 ? 'سابق الجدول' : 'متأخر عن الجدول') : 'محتاج جدول زمني', hasS && PV ? SPI >= 1 : null) + '</div>' +
      (hasS ? '<div class="sect">حزم العمل</div><div class="list boxed">' + r.sched.map(function (x) {
        var a = x[4] ? R.isoTime(x[4]) : 0, b = x[5] ? R.isoTime(x[5]) : 0, plan = a && b ? Math.max(0, Math.min(1, (today - a) / Math.max(1, b - a))) : 0, act = x[7] || 0;
        return '<div class="row col">' + '<span class="rm"><span class="rt">' + esc(x[1]) + ' <small class="ltr">' + esc(x[0]) + '</small></span><span class="rs">مخطط ' + pct(plan, 0) + ' — فعلي ' + pct(act, 0) + (act + 0.05 < plan ? ' — <b class="red">متأخر</b>' : '') + '</span></span>' +
          bar(plan, 'plan') + bar(act, act + 0.05 < plan ? 'over' : '') + '</div>';
      }).join('') + '</div>' : '<div class="card pad empty-lite">' + mascot('think', 70) + '<b>الجدول الزمني فاضي</b><span>املأ «14 الجدول الزمنى» بحزم العمل (القيمة والبداية والنهاية والإنجاز)، والتطبيق يحسب المخطط ومؤشر الجدول SPI لوحده.</span></div>') +
      '<div class="card pad finbox"><div class="fb-r"><span>لو الأداء فضل كده، تكلفة إكمال العقود</span><b>' + short(budget) + '</b></div><div class="fb-r tot ' + (BAC - budget < 0 ? 'red' : 'green') + '"><span>الربح المتوقع عند الإكمال</span><b>' + short(BAC - budget) + '</b></div></div>' +
      '<p class="hint">CPI أقل من 1 = بنصرف أكتر من اللي بنكسبه. SPI أقل من 1 = متأخرين عن الخطة. التكلفة هنا = أعمال الباطن المعتمدة + المصروف المباشر، من غير الإدارية.</p></main>' + R.nav('');
  }

  /* ---------- مطابقة الخامات ---------- */
  function viewMaterials() {
    var w = wait('مطابقة الخامات'); if (w) return w;
    var m = rep().mats || {}, has = Object.keys(m).some(function (k) { return m[k]; });
    var card = function (t, unit, sup, sc, theo, allow, gap) {
      var mx = Math.max(sup, sc, theo, allow, 1), row = function (l, v, cls) { return '<div class="mrow"><span>' + l + '</span>' + bar(v / mx, cls) + '<b>' + qn(Math.round(v * 10) / 10) + ' ' + unit + '</b></div>'; };
      var st2 = gap > 0 ? ['red', 'فوق المسموح بـ ' + qn(Math.round(gap * 10) / 10) + ' ' + unit + ' — راجع الهالك والسرقة والبونات'] : sup && theo && sup < theo * 0.97 ? ['gold', 'المورّد أقل من النظري — يا حصر زيادة يا توريد ناقص'] : ['green', 'جوه نطاق الهدر المسموح'];
      return '<div class="card pad mat"><div class="mat-h"><b>' + t + '</b><span class="chip c-' + (st2[0] === 'red' ? 'rej' : st2[0] === 'gold' ? 'reg' : 'ok') + '">' + st2[1] + '</span></div>' +
        row('المورّد بالبونة', sup) + (sc ? row('الموزون بالميزان', sc) : '') + row('النظري من المنفّذ', theo, 'plan') + row('المسموح بعد الهدر', allow, 'plan') + '</div>';
    };
    return R.head({ title: 'مطابقة الخامات', back: true, pbar: true }) + '<main class="view">' +
      (has ? card('حديد التسليح', 'كجم', m.K_STEEL_TICKET || 0, m.K_STEEL_SCALE || 0, m.K_STEEL_THEO || 0, m.K_STEEL_ALLOWED || 0, m.K_STEEL_GAP || 0) +
        card('الخرسانة الجاهزة', 'م3', m.K_CONC_RECV || 0, 0, m.K_CONC_THEO || 0, m.K_CONC_ALLOWED || 0, m.K_CONC_GAP || 0) :
        '<div class="card pad empty-lite">' + mascot('think', 70) + '<b>مفيش حديد ولا خرسانة متسجلين في المشروع ده</b><span>المطابقة بتشتغل لوحدها أول ما بونات الحديد والخرسانة تتسجل من «توريد خامات»، ومعدل التسليح يتكتب في «12 المقايسة».</span></div>') +
      '<p class="hint">النظري = الكمية المنفذة × معدل التسليح أو الخرسانة لكل بند. المسموح = النظري + الهدر من الإعدادات. الأرقام من «45 مطابقة الخامات».</p></main>' + R.nav('');
  }

  /* ---------- الملاحظات والتأخيرات ---------- */
  function viewIssues() {
    var me = R.role() === 'client', w = wait(me ? 'الملاحظات' : 'الملاحظات والتأخيرات', 'issues'); if (w) return w;
    var rows = (rep().issues || []).map(function (x) { return { no: x[0], type: x[1], date: x[2], subj: x[3], status: x[4], due: x[5], closed: x[6], pr: x[7], contract: x[8], ref: x[9], delay: x[10], sheet: true }; });
    R.docs(function (x) { return x.type === 'nc' && x.status === 'مسجَّل'; }).forEach(function (x) { rows.unshift({ no: x.no, type: x.kind === 'DLY' ? 'LTR' : x.kind, date: x.date, subj: (x.kind === 'DLY' ? '⏱ تأخير — ' : '') + x.subject, status: 'بانتظار الاعتماد', due: x.due, pr: x.priority, contract: x.contract, ref: x.ref, delay: x.delayDays, key: x.key }); });
    var today = R.today(), late = function (x) { return x.status === 'مفتوح' && x.due && x.due < today; };
    var dl = rows.filter(function (x) { return /تأخير/.test(x.subj); }), dd = R.docs(function (x) { return x.type === 'nc' && x.kind === 'DLY' && x.status === 'معتمد'; }).reduce(function (s, x) { return s + (Number(x.delayDays) || 0); }, 0);
    var tabs = [['open', 'المفتوح'], ['late', 'متأخر'], ['delay', 'التأخيرات'], ['all', 'الكل']];
    var list = rows.filter(function (x) { return V.it === 'all' || (V.it === 'open' && x.status !== 'مغلق' && x.status !== 'ملغى') || (V.it === 'late' && late(x)) || (V.it === 'delay' && /تأخير/.test(x.subj)); });
    var tone = function (x) { return late(x) ? 'red' : x.status === 'مغلق' ? 'green' : x.status === 'تم الرد' ? 'ink' : 'gold'; };
    var ico = function (t) { return /^NCR/.test(t) ? 'alert' : /^SNG/.test(t) ? 'check' : /^RFI/.test(t) ? 'help' : 'clock'; };
    return R.head({ title: me ? 'الملاحظات' : 'الملاحظات والتأخيرات', back: !me, pbar: true }) +
      '<div class="chips" role="tablist">' + tabs.map(function (t) { var n = rows.filter(function (x) { return t[0] === 'all' || (t[0] === 'open' && x.status !== 'مغلق' && x.status !== 'ملغى') || (t[0] === 'late' && late(x)) || (t[0] === 'delay' && /تأخير/.test(x.subj)); }).length;
        return '<button role="tab" aria-selected="' + (V.it === t[0]) + '" class="' + (V.it === t[0] ? 'on' : '') + '" data-act="it-tab" data-t="' + t[0] + '">' + t[1] + (n ? '<span class="cnt">' + n + '</span>' : '') + '</button>'; }).join('') + '</div>' +
      '<main class="view flush">' + (V.it === 'delay' && !me ? '<div class="card pad" style="margin:12px">' + R.lead('clock', 'gold') + ' <b>' + dl.length + ' تأخير متسجّل</b> — مجموع الأيام من التطبيق ' + dd + ' يوم. السجل ده سندك لو طلبت مد مدة أو تعويض.</div>' : '') +
      (list.length ? '<div class="list">' + list.map(function (x) {
        return '<' + (x.key ? 'a href="#doc/' + encodeURIComponent(x.key) + '"' : 'div') + ' class="row">' + R.lead(ico(x.type), tone(x)) + '<span class="rm"><span class="rt">' + esc(x.subj) + '</span><span class="rs"><span class="ltr">' + esc(x.no || '') + '</span> — ' + esc(x.date ? R.dateShort(R.isoTime(x.date)) : '') +
          (x.contract ? ' — ' + esc(x.contract) : '') + (x.due ? ' — مطلوب قبل ' + esc(R.dateShort(R.isoTime(x.due))) : '') + (x.delay ? ' — ' + x.delay + ' يوم' : '') + '</span></span><span class="chip ' + (late(x) ? 'c-rej' : x.status === 'مغلق' ? 'c-ok' : 'c-reg') + '">' + esc(late(x) ? 'متأخر' : x.status) + '</span></' + (x.key ? 'a' : 'div') + '>';
      }).join('') + '</div>' : '<div class="empty">' + mascot('thumbs', 90) + '<b>مفيش حاجة هنا</b>' + (V.it === 'late' ? 'مفيش ملاحظات عدّت ميعادها.' : 'سجّل ملاحظة أو تأخير من «ملاحظة أو تأخير».') + '</div>') +
      (R.canDo('nc') ? '<div style="padding:12px"><a class="btn" href="#new/nc">' + IC.plus + 'ملاحظة أو تأخير جديد</a></div>' : '') + '</main>' + R.nav('issues');
  }

  /* ---------- الإنتاجية ---------- */
  function viewProductivity() {
    var qs = R.docs(function (x) { return x.type === 'qs' && x.status !== 'مرفوض'; }), drs = R.docs(function (x) { return x.type === 'dr' && x.status !== 'مرفوض'; });
    var labor = {}; drs.forEach(function (x) { if (x.labor) labor[x.date] = Number(x.labor); });
    var sec = {};
    qs.forEach(function (x) {
      var b = R.boq(x.boq), k = (b.section || 'بدون قسم') + '|' + (b.unit || ''), q = Number(x.approvedQty != null ? x.approvedQty : x.qty) || 0;
      sec[k] = sec[k] || { name: b.section || 'بدون قسم', unit: b.unit || '', q: 0, days: {}, val: 0 }; sec[k].q += q; sec[k].days[x.date] = 1; sec[k].val += q * (b.rate || 0);
    });
    var rows = Object.keys(sec).map(function (k) {
      var s = sec[k], days = Object.keys(s.days), wd = days.reduce(function (a, d) { return a + (labor[d] || 0); }, 0);
      return { name: s.name, unit: s.unit, q: s.q, days: days.length, perDay: days.length ? s.q / days.length : 0, perWorker: wd ? s.q / wd : 0, val: s.val, wd: wd };
    }).sort(function (a, b) { return b.val - a.val; });
    var totWD = Object.keys(labor).reduce(function (a, d) { return a + labor[d]; }, 0), totVal = rows.reduce(function (a, x) { return a + x.val; }, 0);
    return R.head({ title: 'الإنتاجية', back: true, pbar: true }) + '<main class="view">' +
      '<div class="kgrid">' + R.kpiCard('أيام بتقرير', Object.keys(labor).length, 'آخر 120 يوم') + R.kpiCard('يوم-عامل', num(totWD), 'من التقارير اليومية') + R.kpiCard('قيمة المحصور', short(totVal), 'من التطبيق') + R.kpiCard('قيمة اليوم-عامل', totWD ? short(totVal / totWD) : '—', 'متوسط') + '</div>' +
      (rows.length ? '<div class="list boxed">' + rows.map(function (x) {
        return '<div class="row">' + R.lead('tools', 'ink') + '<span class="rm"><span class="rt">' + esc(x.name) + '</span><span class="rs">' + qn(Math.round(x.q * 10) / 10) + ' ' + esc(x.unit) + ' في ' + x.days + ' يوم — ' + qn(Math.round(x.perDay * 10) / 10) + ' ' + esc(x.unit) + '/يوم' +
          (x.perWorker ? ' — ' + qn(Math.round(x.perWorker * 100) / 100) + ' ' + esc(x.unit) + '/عامل/يوم' : '') + '</span></span><span class="amt">' + short(x.val) + '</span></div>';
      }).join('') + '</div>' : '<div class="empty">' + mascot('ruler', 90) + '<b>لسه مفيش حصر كفاية من التطبيق</b>الإنتاجية بتتحسب من الحصر اليومي وعدد العمالة في التقرير اليومي لنفس اليوم.</div>') +
      '<p class="hint">المعدلات دي (م2 أو م3 لكل عامل في اليوم) بتتجمع مع الوقت، وهي اللي تسعّر بيها المناقصات الجاية بدل التخمين. الدقة بتزيد لما التقرير اليومي يتكتب كل يوم.</p></main>' + R.nav('');
  }

  /* ---------- تقييم المقاولين ---------- */
  function viewSubs() {
    var ev = R.docs(function (x) { return x.type === 'ev' && x.status !== 'مرفوض'; }), cs = R.fin.rep() ? R.fin.contracts().filter(function (c) { return c.sub; }) : [];
    if (!R.fin.rep()) R.fin.load();
    var by = {};
    cs.forEach(function (c) { by[c.party] = by[c.party] || { party: c.party, codes: [], n: 0, q: 0, t: 0, s: 0, c: 0, works: 0, paid: 0 }; by[c.party].codes.push(c.code); by[c.party].works += c.works; by[c.party].paid += c.paid; });
    ev.forEach(function (x) { var p = R.contract(x.contract).party; var code = R.party(p).code || p; var o = by[code] = by[code] || { party: code, codes: [x.contract], n: 0, q: 0, t: 0, s: 0, c: 0, works: 0, paid: 0 }; o.n++; o.q += x.quality; o.t += x.time; o.s += x.safety; o.c += x.coop; });
    var rows = Object.keys(by).map(function (k) { var o = by[k]; o.avg = o.n ? (o.q + o.t + o.s + o.c) / (4 * o.n) : 0; return o; }).sort(function (a, b) { return b.avg - a.avg; });
    var stars = function (v) { var s = ''; for (var i = 1; i <= 5; i++) s += '<i class="st' + (v >= i - 0.25 ? ' on' : '') + '">★</i>'; return '<span class="stars">' + s + '</span>'; };
    return R.head({ title: 'تقييم المقاولين', back: true, pbar: true }) + '<main class="view">' +
      (rows.length ? '<div class="list boxed">' + rows.map(function (o) {
        var over = o.paid > o.works + 1;
        return '<div class="row">' + R.lead('users', o.n ? (o.avg >= 4 ? 'green' : o.avg >= 3 ? 'gold' : 'red') : 'ink') + '<span class="rm"><span class="rt">' + esc(R.party(o.party).name || o.party) + ' <small class="ltr">' + esc(o.codes.join(' • ')) + '</small></span>' +
          '<span class="rs">' + (o.n ? stars(o.avg) + ' ' + num(o.avg, 1) + ' من ' + o.n + ' تقييم — جودة ' + num(o.q / o.n, 1) + ' • مواعيد ' + num(o.t / o.n, 1) + ' • سلامة ' + num(o.s / o.n, 1) : 'لسه ما اتقيّمش') +
          (over ? ' — <b class="red">مدفوع له زيادة ' + short(o.paid - o.works) + '</b>' : '') + '</span></span></div>';
      }).join('') + '</div>' : '<div class="empty">' + mascot('think', 90) + '<b>مفيش مقاولين أو تقييمات لسه</b>قيّم المقاول من «تقييم مقاول» بعد كل مرحلة أو مستخلص.</div>') +
      (R.canDo('ev') ? '<div style="padding:12px 0"><a class="btn" href="#new/ev">' + IC.plus + 'تقييم جديد</a></div>' : '') +
      '<p class="hint">التقييم من 1 لـ 5 في الجودة والمواعيد والسلامة والتعاون. استخدمه وانت بتختار مقاولين المشروع الجاي، جنب «مدفوع له زيادة» من حساباته.</p></main>' + R.nav('');
  }

  R.views.margins = viewMargins;
  R.views.evm = viewEvm;
  R.views.materials = viewMaterials;
  R.views.issues = viewIssues;
  R.views.productivity = viewProductivity;
  R.views.subs = viewSubs;
  R.acts['m-sort'] = function () { V.ms = V.ms === 'low' ? 'big' : 'low'; R.render(true); };
  R.acts['it-tab'] = function (b) { V.it = b.getAttribute('data-t'); R.render(); };
  R.inputs.push(function (e) {
    if (!e.target.getAttribute || !e.target.getAttribute('data-mq')) return false;
    V.mq = e.target.value; var pos = e.target.selectionStart; R.render(true);
    var el = document.getElementById('m-q'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (x) { } }
    return true;
  });
});
