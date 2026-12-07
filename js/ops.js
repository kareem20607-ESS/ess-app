/* المرحلة 1 من خطة التنفيذ: الخزنة والعهد (3.2)، حسابات المقاولين (3.3)، التنبيهات (6.3) والتكليف بمهمة،
   الإشعارات (7.3)، المستخدمون والأدوار (7.2)، ورئيسية المكتب (0.3) وكروت لوحة المشروع (6.1).
   الأرقام من أوراق ملف المشروع نفسها: «42 الخزنة والعهد» و«41 حسابات المقاولين» و«44 التنبيهات»، عن طريق تقارير السكريبت.
   في التجربة (أو لو السكريبت أقدم) بتتحسب من دفتر النقدية والعقود بنفس المنطق. */
(window.ESS_EXT = window.ESS_EXT || []).push(function (R) {
  'use strict';
  var S = R.S, IC = R.IC, esc = R.esc, num = R.num, money = R.money, short = R.short, pct = R.pct;
  var V = { al: '3', sub: 'all', users: null, uErr: '', uBusy: false, uEdit: null };
  var OFFICE = ['pm', 'acc', 'owner', 'admin'];
  var INTERNAL = ['تحويل بين الحسابات'];
  var REV = ['تحصيل من العميل', 'دفعة مقدمة من العميل', 'إيراد آخر'];
  var NOT_OP = ['مسحوبات شريك', 'تحويل للشركة', 'تحويل بين الحسابات', 'سلفة لشخص', 'توزيع أرباح', 'رد سلفة', 'تحويل من الشركة', 'تسوية'];

  function rep() { return R.fin ? R.fin.rep() : null; }
  function wait(t) { return R.fin ? R.fin.waitBox(t) : ''; }
  function shell(title, body, on, back) { return R.head({ title: title, back: back !== false, pbar: true }) + '<main class="view">' + body + '</main>' + R.nav(on || ''); }
  function fresh() {
    var r = rep(); if (!r || !R.LIVE) return '';
    return '<p class="hint">آخر حساب للأرقام ' + esc(R.when(r.at)) + (r.cached ? ' (محفوظ)' : '') + ' — <button class="lnk" data-act="ops-refresh">حدّث دلوقتي</button></p>';
  }
  function dmy(s) { return s ? R.dateShort(R.isoTime(String(s).slice(0, 10))) : ''; }

  /* ======================= الخزنة والعهد ======================= */
  function treasury() {
    var r = rep(); if (!r) return null;
    if (r.treasury && r.treasury.acc && r.treasury.acc.length) {
      var t = r.treasury;
      return { acc: t.acc.map(function (a) { return { name: a[0], type: a[1], owner: a[2], inn: a[3], out: a[4], tin: a[5], tout: a[6], bal: a[7], n: a[8], last: a[9], verdict: a[10] }; }),
        adv: (t.adv || []).map(function (a) { return { who: a[0], given: a[1], back: a[2], open: a[3], first: a[4], days: a[5], verdict: a[6] }; }),
        months: (t.months || []).map(function (m) { return { m: m[0], inn: m[1], out: m[2], bal: m[3] }; }), k: t.k || {} };
    }
    return treasuryFromLedger(r);
  }
  /* نفس حساب «42 الخزنة والعهد» من الدفتر: الوارد والمنصرف والتحويلات الداخلية لكل حساب */
  function treasuryFromLedger(r) {
    var led = (r.ledger || []).map(function (x) { return { no: x[0], date: x[1], acc: x[2], kind: x[3], inn: x[8], out: x[9], to: x[10] }; });
    var names = (S.data.lists.accounts || []).slice(), A = {};
    led.forEach(function (x) { if (x.acc && names.indexOf(x.acc) < 0) names.push(x.acc); if (x.to && names.indexOf(x.to) < 0) names.push(x.to); });
    names.forEach(function (n) { A[n] = { name: n, type: /عهد/.test(n) ? 'عهدة' : 'حساب شركة', owner: /عهد/.test(n) ? n.replace(/^عهدة\s*/, '') : 'الشركة', inn: 0, out: 0, tin: 0, tout: 0, bal: 0, n: 0, last: '' }; });
    var mon = {}, cin = 0, cout = 0, since = R.iso(Date.now() - 90 * 864e5), opout = 0, first = '';
    led.forEach(function (x) {
      var a = A[x.acc], internal = INTERNAL.indexOf(x.kind) >= 0 || !!x.to;
      if (internal) { if (a) { a.tout += x.out || x.inn; a.n++; } if (A[x.to]) { A[x.to].tin += x.out || x.inn; A[x.to].n++; if (x.date > A[x.to].last) A[x.to].last = x.date; } }
      else if (a) { a.inn += x.inn; a.out += x.out; a.n++; cin += x.inn; cout += x.out; }
      if (a && x.date > a.last) a.last = x.date;
      if (!internal) { var m = String(x.date).slice(0, 7); mon[m] = mon[m] || { m: m, inn: 0, out: 0 }; mon[m].inn += x.inn; mon[m].out += x.out; }
      if (!internal && x.out && x.date >= since && NOT_OP.indexOf(x.kind) < 0) opout += x.out;
      if (!first || x.date < first) first = x.date;
    });
    var bals = {}; (S.data.balances || []).forEach(function (b) { bals[b[0]] = b[1]; });
    var acc = names.map(function (n) { var a = A[n]; a.bal = bals[n] != null ? bals[n] : a.inn - a.out + a.tin - a.tout;
      a.verdict = a.bal < 0 ? '⛔ رصيد سالب — صرف من غير رصيد كافى' : a.type === 'عهدة' && a.bal > custodyCap() ? '⚠ فوق سقف العهدة' : '✔'; return a; }).filter(function (a) { return a.n || a.bal; });
    var cash = acc.reduce(function (s, a) { return s + a.bal; }, 0), span = Math.max(1, Math.min(90, first ? Math.round((Date.now() - R.isoTime(first)) / 864e5) : 90));
    var burn = opout / span, bal = 0;
    var months = Object.keys(mon).sort().map(function (k) { bal += mon[k].inn - mon[k].out; return { m: k, inn: mon[k].inn, out: mon[k].out, bal: bal }; });
    return { acc: acc, adv: [], months: months, k: { K_CASH: cash, K_CASH_IN: cin, K_CASH_OUT: cout, K_BURN: burn, K_COVER: burn ? cash / burn : null, K_NEG_ACC: acc.filter(function (a) { return a.bal < 0; }).length } };
  }
  function custodyCap() {
    var a = alerts().filter(function (x) { return /عهد فوق السقف/.test(x.title); })[0];
    var n = a ? Number(String(a.limit).replace(/[^\d.]/g, '')) : 0;
    return n || 50000;
  }
  function coverTone(d) { return d == null ? '' : d < 15 ? 'red' : d < 30 ? 'gold' : 'green'; }
  function accIcon(a) { return /عهد/.test(a.type + a.name) ? 'user' : /بنك|شيك/.test(a.name) ? 'building' : /إنستا|محفظ|فودا/.test(a.name) ? 'phone' : 'wallet'; }

  function viewTreasury(r) {
    var w = wait('الأرصدة من «42 الخزنة والعهد» في ملف المشروع.'); if (w) return shell('الخزنة والعهد', w);
    var T = treasury(), k = T.k;
    if (r.sub) return viewAccount(T, r.sub);
    var cust = T.acc.filter(function (a) { return /عهد/.test(a.type + a.name); }), main = T.acc.filter(function (a) { return cust.indexOf(a) < 0; });
    var cover = k.K_COVER != null ? Math.round(k.K_COVER) : null, cap = custodyCap();
    var top = '<div class="card cashc"><div class="cl">إجمالي النقدية</div><div class="cv' + (k.K_CASH < 0 ? ' red' : '') + '">' + money(k.K_CASH) + '</div>' +
      '<div class="cr"><span>وارد ' + short(k.K_CASH_IN) + '</span><span>منصرف ' + short(k.K_CASH_OUT) + '</span></div>' +
      '<div class="cr"><span>صرف يومي ' + short(k.K_BURN) + '</span>' + (cover != null ? '<span>تغطية <b class="cov ' + coverTone(cover) + '">' + num(cover) + ' يوم</b></span>' : '') + '</div></div>';
    var neg = T.acc.filter(function (a) { return a.bal < 0; });
    var warn = neg.length ? '<div class="alert err">' + IC.alert + '<div><b>' + (neg.length === 1 ? 'حساب رصيده سالب' : neg.length + ' حسابات رصيدها سالب') + ': ' + neg.map(function (a) { return esc(a.name); }).join('، ') + '</b><br>' +
      'صرف من حساب مفيهوش رصيد — غالبًا وارد أو تحويل ما اتسجّلش، أو سند اتسجّل على الحساب الغلط. اعمل مطابقة للحساب ده.</div></div>' : '';
    if (cover != null && cover < 15) warn += '<div class="alert warn">' + IC.clock + '<div>النقدية تكفي ' + num(cover) + ' يوم بس بمعدل الصرف الحالي. سرّع التحصيل أو رتّب تمويل.</div></div>';
    var row = function (a) {
      var bad = a.bal < 0, over = /عهد/.test(a.type + a.name) && a.bal > cap;
      return '<button class="row' + (bad ? ' neg' : '') + '" data-act="go" data-to="treasury/' + encodeURIComponent(a.name) + '">' + R.lead(accIcon(a), bad ? 'red' : over ? 'gold' : 'ink') +
        '<span class="rm"><span class="rt">' + esc(a.name) + '</span><span class="rs">' + num(a.n) + ' حركة' + (a.last ? ' • آخر حركة ' + dmy(a.last) : '') + (/عهد/.test(a.type + a.name) ? ' • سقف ' + short(cap) : '') + '</span>' +
        (a.verdict && !/^✔/.test(a.verdict) ? '<span class="rx ' + (/⛔/.test(a.verdict) ? 'red' : 'gold') + '">' + esc(a.verdict) + '</span>' : '') + '</span>' +
        '<span class="re"><span class="amt' + (bad ? ' red' : '') + '">' + money(a.bal) + '</span></span></button>';
    };
    var canCash = R.canDo('cash') && R.role() !== 'site';
    var acts = canCash ? '<div class="sacts"><button class="btn out" data-act="ops-xfer">' + IC.swap + 'تحويل بين حسابين</button><button class="btn out" data-act="go" data-to="new/rec">' + IC.building + 'مطابقة حساب</button></div>' : '';
    var custHtml = cust.length ? '<div class="sect">العهد<span class="s">السقف ' + short(cap) + '</span></div><div class="list boxed">' + cust.map(function (a) {
      return row(a) + (canCash && a.bal > 0 ? '<div class="rowact"><button class="lnk" data-act="ops-settle" data-a="' + esc(a.name) + '">' + IC.undo + 'تسوية: رجّع الباقي ' + money(a.bal) + '</button></div>' : '');
    }).join('') + '</div>' : '';
    var adv = T.adv.length ? '<div class="sect">السلف الشخصية</div><div class="list boxed">' + T.adv.map(function (a) {
      return '<div class="row">' + R.lead('user', 'gold') + '<span class="rm"><span class="rt">' + esc(a.who) + '</span><span class="rs">سلف ' + short(a.given) + ' • اترد ' + short(a.back) + (a.days ? ' • من ' + num(a.days) + ' يوم' : '') + '</span></span><span class="re"><span class="amt">' + money(a.open) + '</span></span></div>';
    }).join('') + '</div>' : '';
    var ms = T.months.slice(-6), mx = Math.max.apply(null, ms.map(function (m) { return Math.max(m.inn, m.out); }).concat([1]));
    var flow = ms.length ? '<div class="sect">التدفق الشهري</div><div class="card pad flow">' + ms.map(function (m) {
      return '<div class="fm"><span class="fmn">' + esc(m.m) + '</span><span class="fbars"><i class="in" style="width:' + (m.inn / mx * 100).toFixed(1) + '%"></i><i class="out" style="width:' + (m.out / mx * 100).toFixed(1) + '%"></i></span><span class="fmv' + (m.inn - m.out < 0 ? ' red' : '') + '">' + short(m.inn - m.out) + '</span></div>';
    }).join('') + '<div class="flegend"><span><i class="in"></i>وارد</span><span><i class="out"></i>منصرف</span><span>الرقم = الصافي</span></div></div>' : '';
    return shell('الخزنة والعهد', top + warn + acts + '<div class="sect">الحسابات</div><div class="list boxed">' + main.map(row).join('') + '</div>' + custHtml + adv + flow +
      '<p class="hint">من «42 الخزنة والعهد»: الرصيد = الوارد − المنصرف ± التحويلات الداخلية. المس أي حساب تشوف حركاته.</p>' + fresh());
  }
  /* حركات حساب واحد برصيد متراكم */
  function viewAccount(T, name) {
    var a = T.acc.filter(function (x) { return x.name === name; })[0] || { name: name, bal: 0, inn: 0, out: 0, tin: 0, tout: 0 };
    var led = (rep().ledger || []).map(function (x) { return { no: x[0], date: x[1], acc: x[2], kind: x[3], party: x[4], desc: x[7], inn: x[8], out: x[9], to: x[10] }; })
      .filter(function (x) { return x.acc === name || x.to === name; }).sort(function (p, q) { return p.date < q.date ? -1 : p.date > q.date ? 1 : 0; });
    var run = 0;
    var rows = led.map(function (x) {
      var internal = INTERNAL.indexOf(x.kind) >= 0 || !!x.to, v;
      if (internal) v = x.to === name ? (x.out || x.inn) : -(x.out || x.inn); else v = x.inn - x.out;
      run += v; return { x: x, v: v, run: run, internal: internal };
    }).reverse();
    var pend = R.docs(function (d) { return d.type === 'cash' && d.status === 'مسجَّل' && (d.account === name || d.toAccount === name); });
    var head = '<div class="card pad"><div class="acct-h">' + esc(name) + '</div><div class="acct-g"><div><span>وارد</span><b>' + short(a.inn) + '</b></div><div><span>منصرف</span><b>' + short(a.out) + '</b></div>' +
      '<div><span>تحويلات ±</span><b>' + short((a.tin || 0) - (a.tout || 0)) + '</b></div><div><span>الرصيد</span><b class="' + (a.bal < 0 ? 'red' : 'green') + '">' + short(a.bal) + '</b></div></div>' +
      (a.verdict && !/^✔/.test(a.verdict) ? '<div class="fh ' + (/⛔/.test(a.verdict) ? 'red' : '') + '">' + esc(a.verdict) + '</div>' : '') + '</div>';
    var list = rows.length ? '<div class="list boxed">' + rows.map(function (o) {
      var x = o.x;
      return '<div class="row">' + R.lead(o.internal ? 'swap' : o.v >= 0 ? 'money' : 'receipt', o.v >= 0 ? 'green' : 'gold') + '<span class="rm"><span class="rt">' + esc(x.no) + ' — ' + esc(o.internal ? (x.to === name ? 'تحويل من ' + x.acc : 'تحويل إلى ' + x.to) : (x.party ? R.party(x.party).name : x.kind)) + '</span>' +
        '<span class="rs">' + esc(dmy(x.date)) + ' — ' + esc(o.internal ? (x.desc || x.kind) : x.kind + (x.desc ? '‏ — ' + x.desc : '')) + '</span><span class="rx">الرصيد بعدها ' + money(o.run) + '</span></span>' +
        '<span class="re"><span class="amt' + (o.v >= 0 ? ' green' : '') + '">' + (o.v >= 0 ? '+' : '−') + num(Math.abs(o.v)) + '</span></span></div>';
    }).join('') + '</div>' : '<div class="card empty"><b>مفيش حركات على الحساب ده</b></div>';
    return R.head({ title: name, back: true }) + '<main class="view">' + head +
      (pend.length ? '<div class="alert info">' + IC.clock + '<div>فيه ' + pend.length + ' سند على الحساب ده مستني الاعتماد، ومش داخلين في الرصيد.</div></div>' : '') +
      '<div class="sect">الحركات<span class="s">الأحدث أولًا</span></div>' + list + '</main>' + R.nav('');
  }

  /* ======================= حسابات المقاولين ======================= */
  function subs() {
    var r = rep(); if (!r) return null;
    if (r.subs && r.subs.rows && r.subs.rows.length) return { rows: r.subs.rows.map(function (x) {
      return { code: x[0], party: x[1], name: x[2], value: x[3], works: x[4], pending: x[5], inIpc: x[6], paid: x[7], adv: x[8], held: x[9], left: x[10], commit: x[11], ratio: x[12], verdict: x[13] };
    }), k: r.subs.k || {} };
    var rows = R.fin.contracts().filter(function (c) { return c.sub; }).map(function (c) {
      var commit = c.works - c.paid, ratio = c.works ? c.paid / c.works : 0;
      return { code: c.code, party: R.party(c.party).code, name: R.party(c.party).name, value: c.value, works: c.works, pending: c.pending, inIpc: 0, paid: c.paid, adv: 0, held: 0, left: 0, commit: commit, ratio: ratio,
        verdict: commit < 0 ? '⛔ مدفوع له أكتر من أعماله المعتمدة بـ ' + num(-commit) : c.paid && c.works ? '⚠ مدفوع قبل المستخلص ' + num(c.paid) + ' (مغطى بأعمال معتمدة)' : '' };
    });
    return { rows: rows, k: { K_SUB_N: rows.length, K_SUB_OVERPAY: rows.filter(function (x) { return x.commit < 0; }).length } };
  }
  function viewSubaccts() {
    var w = wait('من «41 حسابات المقاولين» في ملف المشروع.'); if (w) return shell('حسابات المقاولين', w);
    var D = subs(), rows = D.rows;
    var tw = rows.reduce(function (s, x) { return s + x.works; }, 0), tp = rows.reduce(function (s, x) { return s + x.paid; }, 0), tc = rows.reduce(function (s, x) { return s + x.commit; }, 0);
    var over = rows.filter(function (x) { return x.commit < 0; }), due = rows.filter(function (x) { return x.commit > 0; });
    var segs = [['all', 'الكل ' + rows.length], ['over', '⛔ زيادة ' + over.length], ['due', 'مستحق ' + due.length]];
    var list = V.sub === 'over' ? over : V.sub === 'due' ? due : rows;
    list = list.slice().sort(function (a, b) { return (a.commit < 0 ? 0 : 1) - (b.commit < 0 ? 0 : 1) || b.commit - a.commit; });
    var top = '<div class="card pad"><div class="acct-g"><div><span>الأعمال المعتمدة</span><b>' + short(tw) + '</b></div><div><span>المدفوع</span><b>' + short(tp) + '</b></div><div><span>الالتزام القائم</span><b class="' + (tc < 0 ? 'red' : '') + '">' + short(tc) + '</b></div><div><span>عقود</span><b>' + rows.length + '</b></div></div>' +
      '<div class="prog sm"><i style="width:' + Math.min(100, tw ? tp / tw * 100 : 0).toFixed(1) + '%"></i></div><div class="fh">نسبة الصرف ' + pct(tw ? tp / tw : 0) + (D.k.K_CONC_PARTY ? ' • أكبر مقاول: ' + esc(String(D.k.K_CONC_PARTY).replace(/^PTY-\d+\s*│\s*/, '')) + ' (' + pct(D.k.K_CONC_SHARE || 0, 0) + ' من تكلفة الباطن)' : '') + '</div></div>';
    var seg = '<div class="seg g3 mini-seg" role="radiogroup" aria-label="التصفية">' + segs.map(function (s) { return '<button type="button" role="radio" aria-checked="' + (V.sub === s[0]) + '" class="' + (V.sub === s[0] ? 'on' : '') + '" data-act="ops-subseg" data-v="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>';
    var canPr = R.canDo('pr');
    var cards = list.length ? list.map(function (x) {
      var bad = x.commit < 0, r0 = x.works ? x.paid / x.works : 0;
      return '<div class="card pad subc' + (bad ? ' bad' : '') + '"><div class="subh"><div><b><span class="ltr">' + esc(x.code) + '</span> ' + esc(x.name) + '</b><small>معتمد ' + num(x.works) + ' • مدفوع ' + num(x.paid) + (x.pending ? ' • معلّق ' + num(x.pending) : '') + '</small></div>' +
        '<span class="chip ' + (bad ? 'c-rej' : x.commit > 0 ? 'c-ok' : 'c-void') + '">' + (bad ? '+' + num(-x.commit) : x.commit > 0 ? 'باقي ' + num(x.commit) : 'متسوّي') + '</span></div>' +
        '<div class="prog sm' + (bad ? ' over' : '') + '"><i style="width:' + Math.min(100, r0 * 100).toFixed(1) + '%"></i></div>' +
        (x.verdict ? '<div class="fh ' + (/⛔/.test(x.verdict) ? 'red' : '') + '">' + esc(x.verdict) + '</div>' : '') +
        '<div class="subacts"><button class="lnk" data-act="ops-stmt" data-p="' + esc(x.party) + '">' + IC.receipt + 'كشف حساب</button>' +
        (canPr && !bad && x.commit > 0 ? '<button class="lnk" data-act="ops-pr" data-c="' + esc(x.code) + '">' + IC.send + 'طلب دفع</button>' : '') + '</div></div>';
    }).join('') : '<div class="card empty"><b>مفيش عقود هنا</b></div>';
    return shell('حسابات المقاولين', top + (over.length ? '<div class="alert err">' + IC.alert + '<div><b>' + over.length + ' ' + (over.length === 1 ? 'عقد مدفوع له' : 'عقود مدفوع لها') + ' أكتر من الأعمال المعتمدة</b><br>أوقف الصرف عليهم لحد ما الحصر المعتمد يغطي المدفوع.</div></div>' : '') +
      seg + cards + '<p class="hint">من «41 حسابات المقاولين»: الالتزام القائم = الأعمال المعتمدة − المدفوع. أي دفعة جديدة لازم يكون عليها طلب دفع معتمد.</p>' + fresh());
  }

  /* ======================= التنبيهات ======================= */
  var PAGE = { '41': 'subaccts', '42': 'treasury', '43': 'treasury', '24': 'treasury', '30': 'ipcs', '35': 'ipcs', '33': 'ipcs', '40': 'dash', '12': 'margins', '20': 'log', '21': 'inbox', '22': 'log',
    '23': 'log', '25': 'materials', '45': 'materials', '14': 'evm', '46': 'evm', '11': 'quality', '15': 'parties', '44': 'quality', '62': 'issues', '48': 'partners' };
  function alerts() {
    var r = rep(); if (!r) return [];
    if (r.alerts && r.alerts.rows && r.alerts.rows.length) return r.alerts.rows.map(function (a) { return { n: a[0], domain: a[1], title: a[2], value: a[3], limit: a[4], status: a[5], action: a[6], page: a[7], sev: Number(a[8]) || 0 }; });
    return r.demoAlerts || [];
  }
  function sevName(s) { return s >= 3 ? 'إنذار' : s === 2 ? 'مراقبة' : s === 1 ? 'معلومة' : 'سليم'; }
  function taskFor(a) { return R.docs(function (d) { return d.type === 'tk' && d.status === 'مسجَّل' && d.ref === 'تنبيه ' + a.n; })[0] || null; }
  function alertCard(a, compact) {
    var to = PAGE[String(a.page).slice(0, 2)], tk = taskFor(a), cls = a.sev >= 3 ? 'r' : a.sev === 2 ? 'y' : a.sev === 1 ? 'b' : 'g';
    return '<div class="card alc ' + cls + '"><div class="ald">' + esc(a.domain) + ' • ' + sevName(a.sev) + '</div><b class="alt">' + esc(a.title) + '</b>' +
      (a.value && a.value !== '–' && a.value !== '0' ? '<div class="alv">القيمة <b>' + esc(a.value) + '</b>' + (a.limit ? ' — الحد ' + esc(a.limit) : '') + '</div>' : '') +
      (compact ? '' : '<div class="ala">' + esc(a.action) + '</div>') +
      (tk ? '<div class="alk">' + IC.user + 'متكلّف بيها ' + esc(tk.toName || '') + (tk.due ? ' — قبل ' + dmy(tk.due) : '') + '</div>' : '') +
      (compact ? '' : '<div class="subacts">' + (to ? '<button class="lnk" data-act="go" data-to="' + to + '">' + IC.next + 'افتح ' + esc(String(a.page).replace(/^(\d+).*/, '$1')) + '</button>' : '') +
        (R.canDo('tk') && a.sev > 0 && !tk ? '<button class="lnk" data-act="ops-assign" data-n="' + esc(a.n) + '">' + IC.user + 'كلّف حد</button>' : '') + '</div>') + '</div>';
  }
  function viewAlerts() {
    var w = wait('من «44 التنبيهات» في ملف المشروع.'); if (w) return shell('التنبيهات', w);
    var all = alerts(), r = rep(), k = (r.alerts && r.alerts.k) || {};
    var cnt = function (s) { return all.filter(function (a) { return s === 'all' ? a.sev > 0 : a.sev === Number(s); }).length; };
    var segs = [['3', '⛔ ' + cnt('3')], ['2', '⚠ ' + cnt('2')], ['1', 'ℹ ' + cnt('1')], ['all', 'كله']];
    var list = all.filter(function (a) { return V.al === 'all' ? true : a.sev === Number(V.al); }).sort(function (a, b) { return b.sev - a.sev || a.n - b.n; });
    var head = k.K_HEALTH ? '<div class="card pad healthc"><span>الحكم العام على المشروع</span><b>' + esc(k.K_HEALTH) + '</b>' +
      '<div class="axes">' + [['K_AX_COLL', 'التحصيل'], ['K_AX_PROFIT', 'الربحية'], ['K_AX_SUB', 'الباطن'], ['K_AX_LIQ', 'السيولة'], ['K_AX_MAT', 'الخامات'], ['K_AX_SCHED', 'الجدول'], ['K_AX_GOV', 'الحوكمة']]
        .filter(function (x) { return k[x[0]]; }).map(function (x) { return '<span>' + esc(k[x[0]]) + ' ' + x[1] + '</span>'; }).join('') + '</div></div>' : '';
    var seg = '<div class="seg g4 mini-seg" role="radiogroup" aria-label="الخطورة">' + segs.map(function (s) { return '<button type="button" role="radio" aria-checked="' + (V.al === s[0]) + '" class="' + (V.al === s[0] ? 'on' : '') + '" data-act="ops-alseg" data-v="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>';
    return shell('التنبيهات', head + seg + (list.length ? list.map(function (a) { return alertCard(a); }).join('') : '<div class="card empty"><b>مفيش تنبيهات هنا</b>كله سليم في الدرجة دي.</div>') +
      '<p class="hint">التنبيهات بحدودها من «44 التنبيهات» في ملف المشروع (الحدود في «10 بيانات المشروع»). «كلّف حد» بتعمل مهمة توصله في الاعتماد والإشعارات، وبيقفلها لما يخلّص.</p>' + fresh(), '', true);
  }

  /* ======================= الإشعارات ======================= */
  function seenKey() { return 'ess_seen_' + (R.myId() || S.role); }
  function notifItems() {
    if (!S.data) return [];
    var out = [], me = R.myId(), since = Date.now() - 21 * 864e5;
    R.docs(function (d) { return d.type === 'tk' && d.to === me && d.status === 'مسجَّل'; }).forEach(function (d) {
      out.push({ t: d.at, icon: 'check', tone: 'gold', title: 'مهمة من ' + (d.byName || ''), sub: d.title + (d.due ? ' — قبل ' + dmy(d.due) : ''), to: 'doc/' + encodeURIComponent(d.key), count: true });
    });
    R.docs(function (d) { return R.isMine(d) && d.decidedAt && d.decidedAt >= since && (d.status === 'معتمد' || d.status === 'مرفوض') && !R.autoDocDone(d); }).forEach(function (d) {
      var tk = d.type === 'tk';
      out.push({ t: d.decidedAt, icon: d.status === 'مرفوض' ? 'bad' : 'ok', tone: d.status === 'مرفوض' ? 'red' : 'green',
        title: tk ? (d.status === 'معتمد' ? (d.toName || '') + ' خلّص المهمة' : (d.toName || '') + ' اعتذر عن المهمة') : (d.status === 'معتمد' ? 'اتعتمد ' : 'اترفض ') + R.typeName(d) + ' ' + (d.no || ''),
        sub: tk ? d.title + (d.reason ? ' — ' + d.reason : '') : (d.status === 'مرفوض' ? 'السبب: ' + (d.reason || '') : R.title(d)) + (d.decidedBy ? ' — ' + d.decidedBy : ''), to: 'doc/' + encodeURIComponent(d.key), count: true });
    });
    var ib = R.inboxDocs().filter(function (d) { return d.type !== 'tk'; });
    if (ib.length) out.push({ t: ib[ib.length - 1].at, icon: 'inbox', tone: 'gold', title: ib.length + (ib.length === 1 ? ' مستند مستني اعتمادك' : ' مستندات مستنية اعتمادك'), sub: 'الأقدم ' + R.ago(ib[0].at), to: 'inbox', count: false });
    if (OFFICE.indexOf(S.role) >= 0) alerts().filter(function (a) { return a.sev >= 3; }).slice(0, 4).forEach(function (a) {
      out.push({ t: (rep() || {}).at || 0, icon: 'alert', tone: 'red', title: a.title, sub: a.action, to: 'alerts', count: false });
    });
    return out.sort(function (a, b) { return b.t - a.t; });
  }
  function notifCount() { var seen = R.load(seenKey()) || 0; return notifItems().filter(function (x) { return x.count && x.t > seen; }).length; }
  function viewNotif() {
    var items = notifItems(), seen = R.load(seenKey()) || 0;
    setTimeout(function () { R.store(seenKey(), Date.now()); }, 600);
    var body = items.length ? '<div class="list boxed">' + items.map(function (x) {
      return '<button class="row' + (x.count && x.t > seen ? ' unread' : '') + '" data-act="go" data-to="' + x.to + '">' + R.lead(x.icon, x.tone) + '<span class="rm"><span class="rt">' + esc(x.title) + '</span><span class="rs">' + esc(x.sub || '') + '</span>' +
        (x.t ? '<span class="rx">' + esc(R.when(x.t)) + '</span>' : '') + '</span>' + IC.next + '</button>';
    }).join('') + '</div>' : '<div class="card empty"><b>مفيش إشعارات</b>قرارات مستنداتك والمهام اللي تتكلّف بيها بتظهر هنا.</div>';
    return R.head({ title: 'الإشعارات', back: true }) + '<main class="view">' + body + '<p class="hint">بيظهر هنا: قرار أي مستند سجّلته، والمهام المطلوبة منك' + (OFFICE.indexOf(S.role) >= 0 ? '، والمستني اعتمادك، وأهم الإنذارات' : '') + '.' +
      (R.LIVE ? ' المهام كمان بتوصل على الإيميل.' : '') + '</p></main>' + R.nav('');
  }

  /* ======================= المستخدمون والأدوار ======================= */
  var ROLE_ORDER = ['admin', 'owner', 'pm', 'acc', 'site', 'client'];
  function demoUsers() {
    var saved = R.load('ess_demo_users'); if (saved) return saved;
    var n = S.data.names || {};
    return [{ email: 'admin@ess.example', name: n.admin, role: 'admin', projects: 'الكل', active: true }, { email: 'owner@ess.example', name: n.owner, role: 'owner', projects: 'الكل', active: true },
      { email: 'pm@ess.example', name: n.pm, role: 'pm', projects: 'PRJ-001، PRJ-002', active: true }, { email: 'acc@ess.example', name: n.acc, role: 'acc', projects: 'الكل', active: true },
      { email: 'site@ess.example', name: n.site, role: 'site', projects: 'PRJ-001', active: true }, { email: 'client@ess.example', name: n.client, role: 'client', projects: 'PRJ-001', active: true, notes: 'PTY-001' }];
  }
  function loadUsers(force) {
    if (V.users && !force) return;
    if (!R.LIVE) { V.users = { users: demoUsers(), projects: (S.data.projects || []).map(function (p) { return [p.code, p.name]; }), canEdit: true }; return; }
    V.users = { loading: true };
    R.post(R.CFG.API_URL, { action: 'users', idToken: S.token }, 45000).then(function (r) {
      V.users = r && r.ok ? r : { err: (r && r.message) || 'الجدول ما وصلش. جرّب تاني.' }; R.render(true);
    });
  }
  function viewUsers(r) {
    if (['admin', 'owner'].indexOf(S.role) < 0) return shell('المستخدمون والأدوار', '<div class="empty"><b>الشاشة دي لمدير المنظومة والمدير</b></div>');
    loadUsers();
    var U = V.users;
    if (!U || U.loading) return shell('المستخدمون والأدوار', '<div class="skeleton"></div><div class="skeleton"></div>');
    if (U.err) return shell('المستخدمون والأدوار', '<div class="alert err">' + IC.alert + '<div>' + esc(U.err) + '</div></div><button class="btn" data-act="ops-users-reload">جرّب تاني</button>');
    if (r.sub) return viewUserEdit(r.sub === 'new' ? null : decodeURIComponent(r.sub));
    var by = {}; U.users.forEach(function (u) { (by[u.role || '?'] = by[u.role || '?'] || []).push(u); });
    var body = ROLE_ORDER.filter(function (k) { return by[k]; }).map(function (k) {
      return '<div class="sect">' + esc(R.ROLES[k].n) + '<span class="s">' + by[k].length + '</span></div><div class="list boxed">' + by[k].map(function (u) {
        return '<button class="row" data-act="go" data-to="users/' + encodeURIComponent(u.email) + '"' + (U.canEdit ? '' : ' disabled') + '>' + R.lead(k === 'client' ? 'building' : 'user', u.active ? 'ink' : 'gray') +
          '<span class="rm"><span class="rt">' + esc(u.name || u.email) + '</span><span class="rs ltr">' + esc(u.email) + '</span><span class="rx">المشاريع: ' + esc(u.projects || 'الكل') + (u.notes && /PTY-/.test(u.notes) ? ' — ' + esc(R.party(/PTY-\d+/.exec(u.notes)[0]).name) : '') + '</span></span>' +
          '<span class="re">' + (u.active ? '' : '<span class="chip c-void">موقوف</span>') + '</span></button>';
      }).join('') + '</div>';
    }).join('');
    return shell('المستخدمون والأدوار', (U.canEdit ? '<button class="btn wide" data-act="go" data-to="users/new">' + IC.plus + 'إضافة مستخدم</button>' : '<div class="alert info">' + IC.info + '<div>الإضافة والتعديل لمدير المنظومة بس.</div></div>') + body +
      '<p class="hint">من «70 مستخدمو التطبيق» في الملف الرئيسي. أي حد مش في الجدول أو موقوف ما يقدرش يدخل، والمشاريع بتحدد هو يشوف إيه.</p>', '', true);
  }
  function viewUserEdit(email) {
    var U = V.users, u = email ? U.users.filter(function (x) { return x.email === email; })[0] : null;
    if (!V.uEdit || V.uEdit._for !== (email || 'new')) {
      V.uEdit = u ? JSON.parse(JSON.stringify(u)) : { email: '', name: '', role: 'site', projects: S.project, active: true, notes: '' };
      V.uEdit._for = email || 'new'; V.uEdit.party = (/PTY-\d+/.exec(V.uEdit.notes || '') || [''])[0]; V.uErr = '';
    }
    var E = V.uEdit, all = E.projects === 'الكل' || !E.projects, sel = all ? [] : String(E.projects).split(/[،,\s]+/).filter(String);
    var roles = ['site', 'pm', 'acc', 'owner', 'admin', 'client'];
    var clients = (S.data.parties || []).filter(function (p) { return p[2] === 'عميل'; });
    var f = '<div class="form">' +
      '<div class="fld"><label class="fl" for="u-email">الإيميل<span class="rq">*</span></label><div class="fb"><input id="u-email" class="ltr" inputmode="email" autocomplete="off" value="' + esc(E.email) + '"' + (u ? ' disabled' : '') + ' placeholder="name@gmail.com"></div><div class="fh">حساب جوجل اللي هيدخل بيه.</div></div>' +
      '<div class="fld"><label class="fl" for="u-name">الاسم<span class="rq">*</span></label><div class="fb"><input id="u-name" value="' + esc(E.name) + '"></div></div>' +
      '<div class="fld"><div class="fl" id="l-urole">الدور<span class="rq">*</span></div><div class="seg g3" role="radiogroup" aria-labelledby="l-urole">' + roles.map(function (k) {
        return '<button type="button" role="radio" aria-checked="' + (E.role === k) + '" class="' + (E.role === k ? 'on' : '') + '" data-act="u-role" data-v="' + k + '">' + R.ROLES[k].n + '</button>'; }).join('') + '</div></div>' +
      '<div class="fld"><div class="fl">المشاريع</div><div class="chips flat">' + (E.role === 'client' ? '' : '<button type="button" class="' + (all ? 'on' : '') + '" data-act="u-proj" data-v="الكل">الكل</button>') +
        U.projects.map(function (p) { return '<button type="button" class="' + (sel.indexOf(p[0]) >= 0 ? 'on' : '') + '" data-act="u-proj" data-v="' + esc(p[0]) + '"><span class="ltr">' + esc(p[0]) + '</span> ' + esc(p[1]) + '</button>'; }).join('') + '</div></div>' +
      (E.role === 'client' ? '<div class="fld"><div class="fl">طرف العميل<span class="rq">*</span></div><div class="chips flat">' + clients.map(function (p) { return '<button type="button" class="' + (E.party === p[0] ? 'on' : '') + '" data-act="u-party" data-v="' + p[0] + '">' + esc(p[1]) + '</button>'; }).join('') + '</div><div class="fh">العميل بيشوف عقوده بس، قراءة من غير تعديل.</div></div>' : '') +
      '<label class="chk"><input type="checkbox" id="u-active"' + (E.active ? ' checked' : '') + '><span>نشط — يقدر يدخل التطبيق</span></label>' +
      (V.uErr ? '<div class="alert err">' + IC.alert + '<div>' + esc(V.uErr) + '</div></div>' : '') + '</div>';
    return R.head({ title: u ? 'تعديل مستخدم' : 'مستخدم جديد', back: true, noSync: true }) + '<main class="view form-view">' + f + '</main>' +
      '<div class="fbar"><button class="btn" data-act="u-save"' + (V.uBusy ? ' disabled' : '') + '>' + IC.check + (V.uBusy ? 'بنحفظ…' : 'حفظ في الجدول') + '</button><button class="btn out fit" data-act="back">رجوع</button></div>';
  }
  function saveUser() {
    var E = V.uEdit, em = document.getElementById('u-email'), nm = document.getElementById('u-name'), ac = document.getElementById('u-active');
    if (em && !em.disabled) E.email = em.value.trim().toLowerCase(); if (nm) E.name = nm.value.trim(); if (ac) E.active = ac.checked;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(E.email)) { V.uErr = 'اكتب إيميل صحيح.'; return R.render(true); }
    if (!E.name) { V.uErr = 'اكتب الاسم.'; return R.render(true); }
    if (E.role === 'client' && (!E.party || !E.projects || E.projects === 'الكل')) { V.uErr = 'العميل محتاج طرفه ومشروعه.'; return R.render(true); }
    var payload = { email: E.email, name: E.name, role: E.role, projects: E.projects || 'الكل', active: E.active, party: E.party, notes: E.notes || '' };
    if (!R.LIVE) {
      var l = demoUsers().filter(function (x) { return x.email !== E.email; }); payload.notes = E.role === 'client' ? E.party : ''; l.push(payload); R.store('ess_demo_users', l);
      V.users = null; V.uEdit = null; R.toast('اتحفظ (في التجربة على الجهاز بس).'); return R.backTo('users');
    }
    V.uBusy = true; R.render(true);
    R.post(R.CFG.WRITE_URL || R.CFG.API_URL, { action: 'userSave', idToken: S.token, user: payload }, 45000).then(function (r) {
      V.uBusy = false;
      if (!r || !r.ok) { V.uErr = (r && r.message) || 'ما اتحفظش. اتأكد من النت وجرّب تاني.'; return R.render(true); }
      R.toast(r.added ? 'اتضاف في «70 مستخدمو التطبيق».' : 'اتعدّل في «70 مستخدمو التطبيق».'); V.users = null; V.uEdit = null; R.backTo('users');
    });
  }

  /* ======================= رئيسية المكتب (0.3) ======================= */
  function viewOfficeHome() {
    var p = R.project(), inbox = R.inboxDocs(), prof = ['pm', 'acc', 'owner', 'admin'].indexOf(S.role) >= 0, r = rep();
    if (!r && R.fin) R.fin.load();
    var T = r ? treasury() : null, cover = T && T.k.K_COVER != null ? Math.round(T.k.K_COVER) : null, f = r ? R.fin.fin() : {};
    var collected = p.contract ? p.collected / p.contract : 0;
    var hero = '<button class="card cashc tap" data-act="go" data-to="treasury"><div class="cl">نقدية ' + esc(p.short || p.code || '') + '</div><div class="cv' + (p.cash < 0 ? ' red' : '') + '">' + money(T ? T.k.K_CASH : p.cash) + '</div>' +
      (cover != null ? '<div class="cr"><span>تغطية <b class="cov ' + coverTone(cover) + '">' + num(cover) + ' يوم</b></span><span>صرف يومي ' + short(T.k.K_BURN) + '</span></div>' : '') +
      '<div class="prog dk"><i style="width:' + Math.min(100, collected * 100).toFixed(1) + '%"></i></div><div class="cr"><span>المحصّل ' + short(p.collected) + ' من ' + short(p.contract) + ' (' + pct(collected) + ')</span>' + IC.next + '</div></button>';
    var oldest = inbox.length ? R.ago(inbox[0].at) : '';
    var subC = r ? subs().rows.reduce(function (s, x) { return s + Math.max(0, x.commit); }, 0) : p.dueSubs;
    var k = '<div class="kgrid">' + R.kpiCard('مستني اعتمادك', inbox.length, inbox.length ? 'الأقدم ' + oldest : 'مفيش حاجة', inbox.length ? 'gold' : '') +
      R.kpiCard('على العميل', short(p.dueClient), 'مستحق', p.dueClient > 0 ? 'gold' : '') +
      R.kpiCard('التزام الباطن', short(subC), r ? subs().rows.length + ' عقد' : 'للمقاولين') +
      (prof ? R.kpiCard('صافي الربح', f.profitNet != null && p.executed ? pct(f.profitNet / p.executed) : pct(p.margin), short(f.profitNet != null ? f.profitNet : p.profit) + ' ' + R.cur(), (f.profitNet != null ? f.profitNet : p.profit) < 0 ? 'red' : (f.profitNet != null && p.executed && f.profitNet / p.executed < 0.1) ? 'gold' : 'green') : '') + '</div>';
    var ib = '<div class="sect">مستني اعتمادك<span class="s">' + inbox.length + '</span></div>' +
      (inbox.length ? '<div class="list boxed gold-edge">' + inbox.slice(0, 3).map(function (x) { return R.docRow(x, { noChip: true }); }).join('') +
        (inbox.length > 3 ? '<button class="row more" data-act="go" data-to="inbox">عرض الكل (' + inbox.length + ')</button>' : '') + '</div>' : '<div class="card empty" style="padding:18px"><b>مفيش حاجة مستنياك</b>كل المستندات اتراجعت.</div>');
    var red = alerts().filter(function (a) { return a.sev >= 3; });
    var dec = r ? '<div class="sect">محتاج قرار<button class="s" data-act="go" data-to="alerts">التنبيهات ←</button></div>' + (red.length ? red.slice(0, 3).map(function (a) {
      return '<button class="notice red" data-act="go" data-to="' + (PAGE[String(a.page).slice(0, 2)] || 'alerts') + '">' + IC.alert + '<span><b>' + esc(a.title) + (a.value && a.value !== '–' ? ' (' + esc(a.value) + ')' : '') + '</b>' + esc(a.action) + '</span>' + IC.next + '</button>';
    }).join('') : '<div class="card empty" style="padding:14px"><b>مفيش إنذارات</b>كل حدود «44 التنبيهات» سليمة.</div>') : '';
    var short4 = '<div class="qacts">' + [['treasury', 'الخزنة والعهد', 'wallet'], ['subaccts', 'المقاولين', 'hat'], ['statement', 'كشف حساب', 'receipt'], ['alerts', 'التنبيهات', 'bell']].map(function (a) {
      return '<button data-act="go" data-to="' + a[0] + '">' + IC[a[2]] + '<span>' + a[1] + '</span></button>'; }).join('') + '</div>';
    var ps = (S.data.projects || []), projs = ps.length > 1 && ['owner', 'admin', 'pm'].indexOf(S.role) >= 0 ? '<div class="sect">المشاريع<button class="s" data-act="go" data-to="portfolio">المحفظة ←</button></div><div class="list boxed">' + ps.map(function (q) {
      var h = String(q.health || ''), cls = /🔴|خطر/.test(h) ? 'c-rej' : /🟡|متابعة/.test(h) ? 'c-reg' : /🟢|سليم/.test(h) ? 'c-ok' : 'c-void';
      return '<button class="row" data-act="project" data-code="' + esc(q.code) + '">' + R.lead('building', q.code === S.project ? 'gold' : 'ink') + '<span class="rm"><span class="rt"><span class="ltr">' + esc(q.code) + '</span> ' + esc(q.short || q.name) + '</span><span class="rs">إنجاز ' + pct(q.progress, 0) + ' • محصّل ' + short(q.collected) + '</span></span>' +
        (h ? '<span class="chip ' + cls + '">' + esc(h.replace(/^[🔴🟡🟢]\s*/u, '')) + '</span>' : '') + '</button>';
    }).join('') + '</div>' : '';
    var mine = R.docs(function (d) { return d.type === 'tk' && d.to === R.myId() && d.status === 'مسجَّل'; });
    var tasks = mine.length ? '<div class="sect">مطلوب منك<span class="s">' + mine.length + '</span></div><div class="list boxed">' + mine.map(function (d) { return R.docRow(d, { noChip: true }); }).join('') + '</div>' : '';
    var h = new Date().getHours();
    return R.head({ title: 'الرئيسية', pbar: true }) + '<main class="view">' + R.strip() + '<div class="greet"><div class="g">' + (h < 12 ? 'صباح الخير' : 'مساء الخير') + '</div><div class="gd">' + esc(R.me().name) + '</div></div>' +
      hero + k + short4 + tasks + ib + dec + projs + '</main>' + R.nav('home');
  }
  /* كروت لوحة المشروع (6.1): النقدية والتغطية، والتنبيهات، والتزام الباطن */
  function dashCards() {
    var r = rep(); if (!r) return '';
    var T = treasury(), cover = T.k.K_COVER != null ? Math.round(T.k.K_COVER) : null, al = alerts(), D = subs();
    var neg = T.acc.filter(function (a) { return a.bal < 0; }).length, over = D.rows.filter(function (x) { return x.commit < 0; }).length, c3 = al.filter(function (a) { return a.sev >= 3; }).length, c2 = al.filter(function (a) { return a.sev === 2; }).length;
    var tc = D.rows.reduce(function (s, x) { return s + Math.max(0, x.commit); }, 0);
    return '<div class="sect">الخزنة والباطن والتنبيهات</div><div class="list boxed">' +
      '<button class="row" data-act="go" data-to="treasury">' + R.lead('wallet', neg ? 'red' : 'ink') + '<span class="rm"><span class="rt">الخزنة والعهد</span><span class="rs">' + T.acc.length + ' حساب' + (cover != null ? ' • تغطية ' + num(cover) + ' يوم' : '') + (neg ? ' • ' + neg + ' بالسالب' : '') + '</span></span><span class="re"><span class="amt' + (T.k.K_CASH < 0 ? ' red' : '') + '">' + short(T.k.K_CASH) + '</span></span></button>' +
      '<button class="row" data-act="go" data-to="subaccts">' + R.lead('hat', over ? 'red' : 'ink') + '<span class="rm"><span class="rt">حسابات المقاولين</span><span class="rs">' + D.rows.length + ' عقد' + (over ? ' • ' + over + ' مدفوع لهم زيادة' : '') + '</span></span><span class="re"><span class="amt">' + short(tc) + '</span></span></button>' +
      '<button class="row" data-act="go" data-to="alerts">' + R.lead('bell', c3 ? 'red' : c2 ? 'gold' : 'green') + '<span class="rm"><span class="rt">التنبيهات</span><span class="rs">⛔ ' + c3 + ' إنذار • ⚠ ' + c2 + ' مراقبة</span></span>' + IC.next + '</button></div>';
  }

  /* ======================= بيانات التجربة ======================= */
  if (!R.LIVE) {
    var base = null;
    R.on.render = (R.on.render || []).concat([function () {
      var r = rep(); if (!r || r.demoAlerts) return;
      var T = treasuryFromLedger(r), D = subs(), a = [];
      var neg = T.acc.filter(function (x) { return x.bal < 0; }), over = D.rows.filter(function (x) { return x.commit < 0; }), cover = T.k.K_COVER != null ? Math.round(T.k.K_COVER) : 99;
      a.push({ n: 1, domain: '💰 التحصيل', title: 'أعمال منفذة لسه ما دخلتش مستخلص معتمد', value: num(R.project().executed - R.project().approved), limit: '10% من المنفذ', status: 'ℹ معلومة', action: 'ضيفها في المستخلص الجاي', page: '40 الموقف المالى', sev: 1 });
      a.push({ n: 6, domain: '📈 الربحية', title: 'الهامش الدفترى للمشروع', value: pct(R.project().margin), limit: 'أدنى 15% • صحى 20%', status: R.project().margin < 0.15 ? '⛔ إنذار' : '✔ سليم', action: 'راجع فئات الباطن مقابل فئات العميل', page: '40 الموقف المالى', sev: R.project().margin < 0.15 ? 3 : 0 });
      a.push({ n: 9, domain: '🧱 الباطن', title: 'عقود باطن مدفوع لها أكتر من أعمالها المعتمدة', value: String(over.length), limit: '0', status: over.length ? '⛔ إنذار' : '✔ سليم', action: 'أوقف الصرف لحد ما الحصر المعتمد يغطى المدفوع', page: '41 حسابات المقاولين', sev: over.length ? 3 : 0 });
      a.push({ n: 15, domain: '💵 النقدية', title: 'أيام التغطية النقدية', value: String(cover), limit: 'إنذار < 15 • مراقبة < 30', status: cover < 15 ? '⛔ إنذار' : cover < 30 ? '⚠ مراقبة' : '✔ سليم', action: 'سرّع التحصيل أو اطلب تمويل', page: '42 الخزنة والعهد', sev: cover < 15 ? 3 : cover < 30 ? 2 : 0 });
      a.push({ n: 17, domain: '💵 النقدية', title: 'حسابات برصيد سالب', value: String(neg.length), limit: '0', status: neg.length ? '⛔ إنذار' : '✔ سليم', action: 'فيه صرف من حساب مفيهوش رصيد — سند ناقص أو حساب غلط', page: '42 الخزنة والعهد', sev: neg.length ? 3 : 0 });
      a.push({ n: 18, domain: '💵 النقدية', title: 'عهد فوق السقف', value: '0', limit: '50,000', status: '✔ سليم', action: 'سوّى العهدة أو رجّع الزيادة للبنك', page: '42 الخزنة والعهد', sev: 0 });
      a.push({ n: 26, domain: '🛡️ الحوكمة', title: 'حصر بدون طلب فحص مقبول', value: '7', limit: '0', status: '⚠ مراقبة', action: 'مفيش حصر يتعتمد من غير استلام فنى موقّع', page: '20 حصر الأعمال', sev: 2 });
      a.push({ n: 28, domain: '🛡️ الحوكمة', title: 'عقود عليها تنفيذ ومش موقّعة', value: '2', limit: '0', status: '⚠ مراقبة', action: 'كمّل التوقيع — مفيش سند قانونى للشروط', page: '11 العقود', sev: 2 });
      a.push({ n: 29, domain: '🛡️ الحوكمة', title: 'أطراف عقود المشروع بدون رقم ضريبى', value: '4', limit: '0', status: 'ℹ معلومة', action: 'كمّل بياناتهم في «12 الأطراف»', page: '15 القوائم', sev: 1 });
      r.demoAlerts = a;
      r.alerts = { rows: a.map(function (x) { return [x.n, x.domain, x.title, x.value, x.limit, x.status, x.action, x.page, x.sev]; }), k: { K_HEALTH: a.some(function (x) { return x.sev >= 3; }) ? '🔴 خطر' : '🟡 متابعة', K_AX_COLL: '🟢', K_AX_PROFIT: R.project().margin < 0.15 ? '🔴' : '🟢', K_AX_SUB: over.length ? '🔴' : '🟢', K_AX_LIQ: neg.length || cover < 15 ? '🔴' : '🟢', K_AX_GOV: '🟡' } };
      if (base === null) { base = 1; setTimeout(function () { R.render(true); }, 0); }
    }]);
  }

  /* ======================= الربط ======================= */
  R.views.treasury = viewTreasury;
  R.views.subaccts = viewSubaccts;
  R.views.alerts = viewAlerts;
  R.views.notif = viewNotif;
  R.views.users = viewUsers;
  R.views.officehome = viewOfficeHome;
  R.opsDashCards = dashCards;
  R.notifCount = notifCount;
  R.autoDocDone = function (d) { return d.decidedAt && d.at && Math.abs(d.decidedAt - d.at) < 5000 && d.status === 'معتمد'; };
  R.ops = { treasury: treasury, subs: subs, alerts: alerts };
  R.acts['ops-refresh'] = function (b) { b.disabled = true; b.textContent = 'بنحسب…'; R.fin.load('fresh'); };
  R.acts['ops-subseg'] = function (b) { V.sub = b.getAttribute('data-v'); R.render(true); };
  R.acts['ops-alseg'] = function (b) { V.al = b.getAttribute('data-v'); R.render(true); };
  R.acts['ops-stmt'] = function (b) { R.fin.openStatement(b.getAttribute('data-p')); };
  R.acts['ops-pr'] = function (b) { var c = b.getAttribute('data-c'); R.prefill('pr', { contract: c }); };
  R.acts['ops-xfer'] = function () { R.prefill('cash', { kind: 'تحويل بين الحسابات', desc: 'تحويل بين الحسابات' }); };
  R.acts['ops-settle'] = function (b) {
    var a = b.getAttribute('data-a'), T = treasury(), acc = T.acc.filter(function (x) { return x.name === a; })[0] || {};
    var main = (S.data.lists.accounts || []).filter(function (x) { return /خزنة/.test(x); })[0] || '';
    R.prefill('cash', { kind: 'تحويل بين الحسابات', account: a, toAccount: main, amount: String(Math.round((acc.bal || 0) * 100) / 100), desc: 'تسوية عهدة — رد الباقي' });
  };
  R.acts['ops-assign'] = function (b) {
    var n = Number(b.getAttribute('data-n')), a = alerts().filter(function (x) { return x.n === n; })[0]; if (!a) return;
    R.prefill('tk', { title: a.title + ' — ' + a.action, ref: 'تنبيه ' + a.n, notes: (a.value ? 'القيمة ' + a.value : '') + (a.limit ? ' — الحد ' + a.limit : '') });
  };
  R.acts['ops-users-reload'] = function () { V.users = null; R.render(); };
  R.acts['u-role'] = function (b) { keepUserInputs(); V.uEdit.role = b.getAttribute('data-v'); if (V.uEdit.role === 'client' && V.uEdit.projects === 'الكل') V.uEdit.projects = S.project; R.render(true); };
  R.acts['u-party'] = function (b) { keepUserInputs(); V.uEdit.party = b.getAttribute('data-v'); R.render(true); };
  R.acts['u-proj'] = function (b) {
    keepUserInputs();
    var v = b.getAttribute('data-v'), E = V.uEdit, cur = E.projects === 'الكل' || !E.projects ? [] : String(E.projects).split(/[،,\s]+/).filter(String);
    if (v === 'الكل') E.projects = 'الكل';
    else { var i = cur.indexOf(v); if (i >= 0) cur.splice(i, 1); else cur.push(v); E.projects = cur.length ? cur.join('، ') : (E.role === 'client' ? '' : 'الكل'); }
    R.render(true);
  };
  R.acts['u-save'] = function () { saveUser(); };
  function keepUserInputs() { var E = V.uEdit, em = document.getElementById('u-email'), nm = document.getElementById('u-name'), ac = document.getElementById('u-active'); if (em && !em.disabled) E.email = em.value.trim(); if (nm) E.name = nm.value; if (ac) E.active = ac.checked; }
  R.on.render = (R.on.render || []).concat([function (r) {
    if (['treasury', 'subaccts', 'alerts', 'notif'].indexOf(r.name) >= 0 && R.fin) { var x = rep(); if (!x || Date.now() - (x.at || 0) > 5 * 60e3) R.fin.load(); }
    if (r.name !== 'users') V.uEdit = r.name === 'users' ? V.uEdit : null;
  }]);
});
