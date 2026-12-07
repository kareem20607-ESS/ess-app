/* شاشات المكتب والإدارة: لوحة المشروع، محفظة المشاريع، الأطراف وبطاقة الطرف، كل المستندات، وخريطة الشاشات.
   الأرقام كلها من منظومة ESS v3 نفسها («13 المشاريع» في الملف الرئيسي، والمقايسة والخزنة في ملف المشروع)، فبتطابق لوحة الشيت. */
(window.ESS_EXT = window.ESS_EXT || []).push(function (R) {
  'use strict';
  var S = R.S, IC = R.IC, esc = R.esc, num = R.num, qn = R.qn, money = R.money, short = R.short, pct = R.pct;
  var V = { pq: '', pt: '', lq: '', lt: '', ls: '' };

  function health(h) {
    h = String(h || '');
    var cls = /🔴|خطر/.test(h) ? 'c-rej' : /🟡|متابعة/.test(h) ? 'c-reg' : /🟢|سليم|جيد/.test(h) ? 'c-ok' : 'c-void';
    return h ? '<span class="chip ' + cls + '">' + esc(h.replace(/^[🔴🟡🟢]\s*/u, '')) + '</span>' : '';
  }
  function bar(v, cls) { v = Math.max(0, Number(v) || 0); return '<div class="prog sm' + (cls ? ' ' + cls : '') + '"><i style="width:' + Math.min(100, v * 100).toFixed(1) + '%"></i></div>'; }
  var SEE_PROFIT = ['pm', 'acc', 'owner', 'admin'];

  /* ---------- لوحة المشروع ---------- */
  function viewDash() {
    var p = R.project(), prof = SEE_PROFIT.indexOf(R.role()) >= 0;
    var boq = (S.data.boq || []).slice(), byC = {};
    boq.forEach(function (b) { (byC[b[6] || '—'] = byC[b[6] || '—'] || []).push(b); });
    var month = R.today().slice(0, 7), act = {};
    R.docs(function (x) { return R.iso(x.at).slice(0, 7) === month; }).forEach(function (x) { act[x.type] = (act[x.type] || 0) + 1; });
    var head = '<div class="card pad dashhead"><div class="dh1"><b class="ltr">' + esc(p.code || '') + '</b>' + health(p.health) + (p.alerts ? '<span class="chip c-void">' + IC.alert + p.alerts + ' تنبيه في الشيت</span>' : '') + '</div>' +
      '<div class="dh2">' + esc(p.name || '') + '</div><div class="dh3">' + esc([R.party(p.client).name, p.kind, p.city, p.status].filter(String).join(' — ')) + '</div>' +
      (p.start ? '<div class="dh3">البدء ' + esc(R.dateShort(R.isoTime(p.start))) + (p.finish ? ' — التسليم المخطط ' + esc(R.dateLong(R.isoTime(p.finish))) : '') + '</div>' : '') + '</div>';
    var k = '<div class="kgrid">' +
      R.kpiCard('قيمة العقود', short(p.contract), 'عقود العميل') + R.kpiCard('المنفذ', short(p.executed), 'الإنجاز ' + pct(p.progress)) +
      R.kpiCard('المعتمد', short(p.approved), 'مستخلصات العميل') + R.kpiCard('المحصّل', short(p.collected), 'من العميل') +
      R.kpiCard('على العميل', short(p.dueClient), 'المستحق', p.dueClient > 0 ? 'gold' : '') + R.kpiCard('مستحقات الباطن', short(p.dueSubs), 'علينا', p.dueSubs > 0 ? 'gold' : '') +
      R.kpiCard('النقدية', short(p.cash), 'رصيد المشروع', p.cash < 0 ? 'red' : '') +
      (prof ? R.kpiCard('صافي الربح', short(p.profit), 'الهامش ' + pct(p.margin), p.profit < 0 ? 'red' : 'green') : R.kpiCard('مستندات الشهر', num(Object.keys(act).reduce(function (s, t) { return s + act[t]; }, 0)), 'من التطبيق')) +
      '</div>';
    var bal = S.data.balances || [];
    var balHtml = bal.length ? '<div class="sect">الحسابات والعهد</div><div class="list boxed">' + bal.map(function (b) {
      return '<div class="row">' + R.lead(/عهد/.test(b[0]) ? 'wallet' : /بنك/.test(b[0]) ? 'building' : 'money', b[1] < 0 ? 'red' : 'ink') + '<span class="rm"><span class="rt">' + esc(b[0]) + '</span></span><span class="amt' + (b[1] < 0 ? ' red' : '') + '">' + money(b[1]) + '</span></div>';
    }).join('') + '</div>' : '';
    var boqHtml = Object.keys(byC).length ? '<div class="sect">إنجاز بنود المقايسة<span class="s">' + boq.length + ' بند</span></div>' + Object.keys(byC).sort().map(function (c) {
      var items = byC[c], val = items.reduce(function (s, b) { return s + b[3] * b[4]; }, 0), done = items.reduce(function (s, b) { return s + Math.min(b[5], b[3] * 1.5) * b[4]; }, 0);
      var ct = R.contract(c);
      return '<details class="card boqc"' + (Object.keys(byC).length === 1 ? ' open' : '') + '><summary><span class="bc ltr">' + esc(c) + '</span><span class="bn">' + esc(ct.desc || 'عقد ' + c) + '<small>' + items.length + ' بند — ' + short(val) + ' ج</small></span><b>' + pct(val ? done / val : 0, 0) + '</b></summary>' +
        '<div class="boql">' + items.map(function (b) {
          var r = b[3] ? b[5] / b[3] : 0;
          return '<div class="bi"><div class="bt"><span class="ltr">' + esc(b[0]) + '</span> ' + esc(b[1]) + '</div><div class="bs">' + qn(b[5]) + ' من ' + qn(b[3]) + ' ' + esc(b[2]) + '<b class="' + (r > 1 ? 'red' : '') + '">' + num(r * 100, 0) + '%</b></div>' + bar(r, r > 1 ? 'over' : '') + '</div>';
        }).join('') + '</div></details>';
    }).join('') : '';
    var types = [['qs', 'حصر'], ['sq', 'باطن'], ['ir', 'فحص'], ['mt', 'توريد'], ['cash', 'سندات'], ['dr', 'تقارير']];
    var actHtml = '<div class="sect">من التطبيق الشهر ده</div><div class="minis six">' + types.map(function (t) { return '<div class="card mini"><b>' + (act[t[0]] || 0) + '</b><span>' + t[1] + '</span></div>'; }).join('') + '</div>';
    if (R.fin && !R.fin.rep() && prof) R.fin.load();
    var ops = prof && R.opsDashCards ? R.opsDashCards() : '';
    return R.head({ title: 'لوحة المشروع', pbar: true }) + '<main class="view">' + R.strip() + head + k + R.progressCard(p.progress) + (ops || balHtml) + boqHtml + actHtml +
      '<p class="hint">الأرقام من «13 المشاريع» في الملف الرئيسي ومن ملف المشروع، وبتتحدّث مع كل مزامنة. المستندات اللي لسه بانتظار الاعتماد مش داخلة فيها.</p></main>' + R.nav('dash');
  }

  /* ---------- محفظة المشاريع ---------- */
  function viewPortfolio() {
    var ps = S.data.projects || [], prof = SEE_PROFIT.indexOf(R.role()) >= 0;
    var sum = function (k) { return ps.reduce(function (s, p) { return s + (Number(p[k]) || 0); }, 0); };
    var run = ps.filter(function (p) { return p.status === 'جارى'; }).length;
    return R.head({ title: 'محفظة المشاريع' }) + '<main class="view">' + R.strip() +
      '<div class="kgrid">' + R.kpiCard('المشاريع', ps.length, run + ' جاري') + R.kpiCard('قيمة العقود', short(sum('contract')), 'كل المشاريع') +
      R.kpiCard('على العملاء', short(sum('dueClient')), 'مستحق', 'gold') + R.kpiCard(prof ? 'صافي الربح' : 'النقدية', short(prof ? sum('profit') : sum('cash')), prof ? 'كل المشاريع' : 'أرصدة المشاريع', prof ? 'green' : '') + '</div>' +
      '<div class="sect">المشاريع</div>' + ps.map(function (p) {
        return '<button class="card pcard2" data-act="open-project" data-code="' + esc(p.code) + '"><div class="pc1"><b class="ltr">' + esc(p.code) + '</b>' + health(p.health) + '<span class="pst">' + esc(p.status || '') + '</span></div>' +
          '<div class="pc2">' + esc(p.short || p.name) + '</div><div class="pc3">' + esc([R.party(p.client).name, p.city].filter(String).join(' — ')) + '</div>' +
          '<div class="pc4"><span>الإنجاز <b>' + pct(p.progress, 0) + '</b></span><span>العقود <b>' + short(p.contract) + '</b></span><span>المحصّل <b>' + short(p.collected) + '</b></span><span>النقدية <b class="' + (p.cash < 0 ? 'red' : '') + '">' + short(p.cash) + '</b></span></div>' +
          bar(p.progress) + '</button>';
      }).join('') + (ps.length ? '' : '<div class="empty"><b>مفيش مشاريع</b>المشروع بيظهر هنا لما يتربط في «13 المشاريع».</div>') + '</main>' + R.nav('portfolio');
  }

  /* ---------- الأطراف ---------- */
  var PT = [['', 'الكل'], ['عميل', 'العملاء'], ['مقاول باطن', 'الباطن'], ['مورد', 'الموردين'], ['موظف', 'الموظفين']];
  function partyRow(p) {
    return '<button class="row" data-act="party" data-code="' + esc(p[0]) + '">' + R.lead(p[2] === 'عميل' ? 'building' : p[2] === 'مقاول باطن' ? 'hat' : p[2] === 'مورد' ? 'truck' : 'user', p[2] === 'عميل' ? 'green' : 'ink') +
      '<span class="rm"><span class="rt">' + esc(p[1]) + '</span><span class="rs">' + esc([p[2], p[3]].filter(String).join(' — ')) + '</span><span class="rx ltr">' + esc(p[0]) + (p[4] ? ' · ' + esc(p[4]) : '') + '</span></span>' +
      (p[5] && p[5] !== 'نشط' ? '<span class="chip c-void">' + esc(p[5]) + '</span>' : '') + '</button>';
  }
  function partyList() {
    var q = V.pq.trim().toLowerCase();
    var list = (S.data.parties || []).filter(function (p) { return (!V.pt || p[2] === V.pt) && (!q || (p[0] + ' ' + p[1] + ' ' + p[3] + ' ' + p[4]).toLowerCase().indexOf(q) >= 0); });
    return list.length ? '<div class="list boxed">' + list.map(partyRow).join('') + '</div>' : '<div class="card empty"><b>مفيش أطراف مطابقة</b>جرّب كلمة تانية.</div>';
  }
  function viewParties(r) {
    if (r.sub) return viewParty(r.sub);
    var all = S.data.parties || [];
    return R.head({ title: 'الأطراف' }) + '<div class="chips" role="tablist" aria-label="نوع الطرف">' + PT.map(function (t) {
      var n = all.filter(function (p) { return !t[0] || p[2] === t[0]; }).length;
      return '<button role="tab" aria-selected="' + (V.pt === t[0]) + '" class="' + (V.pt === t[0] ? 'on' : '') + '" data-act="pt" data-t="' + esc(t[0]) + '">' + t[1] + '<span class="cnt">' + n + '</span></button>';
    }).join('') + '</div><main class="view"><label class="srch boxed">' + IC.search + '<input id="pt-q" type="search" placeholder="دوّر بالاسم أو الكود أو التليفون" aria-label="دوّر في الأطراف" value="' + esc(V.pq) + '"></label>' +
      '<div id="pt-list">' + partyList() + '</div><p class="hint">سجل الأطراف من «12 الأطراف» في الملف الرئيسي. أي طرف جديد بيتضاف هناك.</p></main>' + R.nav('parties');
  }
  function viewParty(code) {
    var p = (S.data.parties || []).filter(function (x) { return x[0] === code; })[0];
    if (!p) return R.head({ title: 'طرف', back: true }) + '<main class="view"><div class="empty"><b>الطرف ده مش موجود</b></div></main>' + R.nav('');
    var label = code + ' │ ' + p[1], phone = String(p[4] || '').replace(/[^\d+]/g, '');
    var wa = phone ? 'https://wa.me/' + (phone.indexOf('0') === 0 ? '2' + phone : phone.replace(/^\+/, '')) : '';
    var cts = (S.data.contracts || []).filter(function (c) { return c[2] === label || c[2].indexOf(code + ' ') === 0; });
    var ds = R.docs(function (x) { return x.party === label || x.exec === label || (x.type === 'sq' && R.boq(x.item).sub === p[1]); }).sort(function (a, b) { return b.at - a.at; });
    var paid = ds.filter(function (x) { return x.type === 'cash' && x.status === 'معتمد'; }).reduce(function (s, x) { return s + (x.dir === 'in' ? 1 : -1) * x.amount; }, 0);
    return R.head({ title: p[1], back: true }) + '<main class="view"><div class="card pad pcard"><div class="pt">' + esc(p[1]) + '</div><div class="pn">' + esc([p[2], p[3]].filter(String).join(' — ')) + '</div><div class="pn ltr">' + esc(code) + '</div>' +
      (phone ? '<div class="pact"><a class="btn sm" href="tel:' + esc(phone) + '">' + IC.phone + 'اتصال</a><a class="btn sm out" href="' + esc(wa) + '" target="_blank" rel="noopener">' + IC.chat + 'واتساب</a></div>' : '<div class="pn" style="margin-top:8px">مفيش رقم تليفون في «12 الأطراف».</div>') + '</div>' +
      '<div class="sect">عقوده في المشروع ده<span class="s">' + cts.length + '</span></div>' +
      (cts.length ? '<div class="list boxed">' + cts.map(function (c) { return '<div class="row">' + R.lead('stmt', 'ink') + '<span class="rm"><span class="rt"><span class="ltr">' + esc(c[0]) + '</span> — ' + esc(c[1]) + '</span><span class="rs">' + esc(c[3]) + '</span></span><span class="chip c-void">' + esc(c[4]) + '</span></div>'; }).join('') + '</div>'
        : '<div class="card empty" style="padding:18px"><b>مفيش عقود ليه في المشروع ده</b></div>') +
      '<div class="sect">مستنداته من التطبيق<span class="s">' + ds.length + '</span></div>' +
      (ds.length ? '<div class="list boxed">' + ds.slice(0, 20).map(function (x) { return R.docRow(x); }).join('') + '</div>' + (paid ? '<p class="hint">صافي السندات المعتمدة من التطبيق: ' + money(Math.abs(paid)) + (paid < 0 ? ' مدفوع له' : ' مقبوض منه') + '. كشف الحساب الكامل في «41 كشف حساب طرف» بالملف الرئيسي.</p>' : '')
        : '<div class="card empty" style="padding:18px"><b>لسه مفيش</b>السندات والحصر اللي بتتسجّل باسمه هتظهر هنا.</div>') +
      '</main>' + R.nav('parties');
  }

  /* ---------- كل المستندات ---------- */
  var LT = [['', 'الكل'], ['qs', 'الحصر'], ['sq', 'الباطن'], ['ir', 'الفحص'], ['mt', 'التوريد'], ['cash', 'السندات'], ['dr', 'التقارير']];
  var LS = [['', 'كل الحالات'], ['مسجَّل', 'بانتظار'], ['معتمد', 'معتمد'], ['مرفوض', 'مرفوض']];
  function logList() {
    var q = V.lq.trim().toLowerCase();
    var list = R.docs(function (x) {
      if (V.lt && x.type !== V.lt) return false;
      if (V.ls && x.status !== V.ls) return false;
      return !q || (R.title(x) + ' ' + R.sub(x) + ' ' + (x.byName || '') + ' ' + (x.no || '')).toLowerCase().indexOf(q) >= 0;
    }).sort(function (a, b) { return b.at - a.at; });
    if (!list.length) return '<div class="card empty" style="padding:22px"><b>مفيش مستندات مطابقة</b>غيّر النوع أو الحالة أو كلمة البحث.</div>';
    var groups = {}, order = [];
    list.forEach(function (x) { var d = R.iso(x.at); if (!groups[d]) { groups[d] = []; order.push(d); } groups[d].push(x); });
    return order.map(function (d) {
      var g = groups[d], tot = g.reduce(function (s, x) { return s + (x.type === 'cash' && x.status !== 'مرفوض' ? (x.dir === 'in' ? x.amount : -x.amount) : 0); }, 0);
      return '<div class="gh">' + esc(R.dayName(R.isoTime(d)) + ' ' + R.dateShort(R.isoTime(d))) + '<span class="n">' + g.length + '</span>' + (tot ? '<span class="s ltr">' + (tot > 0 ? '+' : '−') + num(Math.abs(tot)) + ' ج</span>' : '') + '</div>' +
        '<div class="list">' + g.map(function (x) { return R.docRow(x); }).join('') + '</div>';
    }).join('');
  }
  function viewLog() {
    return R.head({ title: 'كل المستندات', pbar: true }) + '<div class="chips" role="tablist" aria-label="نوع المستند">' + LT.map(function (t) {
      return '<button role="tab" aria-selected="' + (V.lt === t[0]) + '" class="' + (V.lt === t[0] ? 'on' : '') + '" data-act="lt" data-t="' + t[0] + '">' + t[1] + '</button>';
    }).join('') + '</div><main class="view flush"><div class="logtools"><label class="srch">' + IC.search + '<input id="lg-q" type="search" placeholder="دوّر بالبند أو الطرف أو الاسم" aria-label="دوّر في المستندات" value="' + esc(V.lq) + '"></label>' +
      '<div class="seg g4 mini-seg" role="radiogroup" aria-label="الحالة">' + LS.map(function (s) { return '<button type="button" role="radio" aria-checked="' + (V.ls === s[0]) + '" class="' + (V.ls === s[0] ? 'on' : '') + '" data-act="ls" data-s="' + esc(s[0]) + '">' + s[1] + '</button>'; }).join('') + '</div></div>' +
      '<div id="lg-list">' + logList() + '</div><p class="hint">المستندات اللي اتسجّلت من التطبيق في آخر 4 شهور، وكل اللي لسه بانتظار الاعتماد. اللي اتكتب في الشيت باليد موجود في ملف المشروع نفسه.</p></main>' + R.nav('log');
  }

  /* ---------- خريطة الشاشات ---------- */
  function viewAll() {
    var r = R.role();
    return R.head({ title: 'كل الشاشات', back: true, noSync: true }) + '<main class="view">' +
      '<p class="hint" style="margin-top:0">الشاشات المتاحة لدورك بتفتح على طول. الباقي لأدوار تانية.</p>' +
      (window.ESS_PAGES || []).map(function (sec) {
        return '<section class="pg-sec"><h3>' + IC[sec.i] + esc(sec.n) + '</h3><div class="list boxed">' + sec.pages.map(function (pg) {
          var ok = pg.roles === '*' || (pg.roles || '').split(' ').indexOf(r) >= 0;
          return '<button class="pg' + (ok ? '' : ' dim') + '" data-act="' + (ok ? 'go' : 'other-role') + '" data-to="' + esc(pg.to) + '"><span class="pc ltr">' + pg.c + '</span>' +
            '<span class="pn">' + esc(pg.n) + '<small>' + esc(pg.d) + '</small></span>' + (ok ? IC.next : '<span class="soon">لدور آخر</span>') + '</button>';
        }).join('') + '</div></section>';
      }).join('') + '</main>' + R.nav('');
  }

  R.views.dash = viewDash;
  R.views.portfolio = viewPortfolio;
  R.views.parties = viewParties;
  R.views.log = viewLog;
  R.views.all = viewAll;
  R.acts['open-project'] = function (b) {
    R.setProject(b.getAttribute('data-code'));
    R.go('dash');
  };
  R.acts.party = function (b) { R.go('parties/' + encodeURIComponent(b.getAttribute('data-code'))); };
  R.acts.pt = function (b) { V.pt = b.getAttribute('data-t'); R.render(true); };
  R.acts.lt = function (b) { V.lt = b.getAttribute('data-t'); R.render(true); };
  R.acts.ls = function (b) { V.ls = b.getAttribute('data-s'); R.render(true); };
  R.acts['other-role'] = function () { R.toast('الشاشة دي لدور تاني.'); };
  R.inputs.push(function (e) {
    if (e.target.id === 'pt-q') { V.pq = e.target.value; document.getElementById('pt-list').innerHTML = partyList(); return true; }
    if (e.target.id === 'lg-q') { V.lq = e.target.value; document.getElementById('lg-list').innerHTML = logList(); return true; }
    return false;
  });
});
