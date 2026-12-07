/* المالية المتقدمة: تقارير المشروع من السكريبت (action: reports)، كشف حساب أي طرف بالطباعة والواتساب، الشركاء وحد السلف،
   المستخلصات وتذكير المستخلص الشهري، فحص جودة البيانات، وشاشة العميل. وكمان الفحوص اللي بتظهر في السند قبل الحفظ.
   القواعد هي نفس قواعد السكريبت (essFin_ و essGuardCash_)، فاللي بيشوفه المستخدم قبل الحفظ هو نفس اللي السكريبت هيقرره. */
(window.ESS_EXT = window.ESS_EXT || []).push(function (R) {
  'use strict';
  var S = R.S, IC = R.IC, esc = R.esc, num = R.num, qn = R.qn, money = R.money, short = R.short, pct = R.pct;
  var REV = ['تحصيل من العميل', 'دفعة مقدمة من العميل', 'إيراد آخر'];
  var NOT_COST = ['مسحوبات شريك', 'تحويل للشركة', 'تحويل بين الحسابات', 'سلفة لشخص', 'توزيع أرباح', 'رد سلفة', 'تحويل من الشركة'];
  var REP = {}, loading = {};
  var ST = { party: '', from: '', to: '', basis: 'works', q: '' };

  /* ---------- تحميل التقارير ---------- */
  function cacheKey() { return 'ess_rep_' + S.project; }
  function rep() {
    if (REP[S.project]) return REP[S.project];
    var c = R.load(cacheKey()); if (c && c.project === S.project) { REP[S.project] = c; return c; }
    return null;
  }
  function load(force) {
    var p = S.project; if (!p || !S.data) return Promise.resolve(null);
    var have = REP[p];
    if (!force && have && Date.now() - (have.at || 0) < 5 * 60e3) return Promise.resolve(have);
    if (loading[p]) return loading[p];
    var done = function (d) {
      loading[p] = null;
      if (d && d.ok) { d.at = d.at || Date.now(); REP[p] = d; R.store('ess_rep_' + p, d); if (S.project === p) R.render(true); }
      return d;
    };
    if (!R.LIVE) return Promise.resolve(done(demoReports()));
    if (navigator.onLine === false || !R.tokenFresh()) return Promise.resolve(have || null);
    return (loading[p] = R.post(R.CFG.API_URL, { action: 'reports', idToken: S.token, project: p, fresh: force === 'fresh' }, 90000).then(done, function () { loading[p] = null; return null; }));
  }
  function waitBox(t) {
    var r0 = rep();
    if (r0) { if (Date.now() - (r0.at || 0) > 5 * 60e3) load(); return ''; }
    load();
    return '<div class="card pad empty-lite">' + (window.ESS_ART ? '<div class="mascot">' + window.ESS_ART.burgul('ruler', 76) + '</div>' : IC.clock) + '<b>بنجيب أرقام المشروع…</b><span>' + esc(t || 'من ملف المشروع على Google Sheets.') +
      ' أول مرة بتاخد لحد نص دقيقة، وبعدها بتفتح على طول.' + (navigator.onLine === false ? ' محتاجة نت أول مرة.' : '') + '</span></div>';
  }

  /* ---------- الحسابات (نفس منطق السكريبت) ---------- */
  function C(row) {        /* صف عقد من التقارير */
    return { code: row[0], kind: row[1], party: row[2], desc: row[3], value: row[4], executed: row[5], ipcApproved: row[6], ret: row[7], vat: row[8], wht: row[9], adv: row[10], status: row[11],
      works: row[12], paid: row[13], collected: row[14], pending: row[15], start: row[16], payDays: row[17], sub: /^[SP]/.test(row[0]) };
  }
  function L(x) { return { no: x[0], date: x[1], acc: x[2], kind: x[3], party: x[4], contract: x[5], ipc: x[6], desc: x[7], inn: x[8], out: x[9], to: x[10] }; }
  function contracts() { var r = rep(); return r ? r.contracts.map(C) : []; }
  function ledger() { var r = rep(); return r ? r.ledger.map(L) : []; }
  function st() { var r = rep(), f = (r && r.fin) || {}; return { cap: f.capPct != null ? f.capPct : 0.5, ret: f.retPct != null ? f.retPct : 0.05, oh: f.overheadPct != null ? f.overheadPct : 0.03 }; }
  function contractInfo(code) {
    var c = contracts().filter(function (x) { return x.code === code; })[0]; if (!c) return null;
    var ret = c.sub ? (c.ret || st().ret) : c.ret;
    var paidApp = pendingPaid(code);
    return { code: code, works: c.works, paid: c.paid, pendingApp: paidApp, ret: ret, retHeld: c.sub ? c.works * ret : 0, available: c.sub ? c.works * (1 - ret) - c.paid - paidApp : 0,
      collected: c.collected, value: c.value, executed: c.executed, party: c.party, desc: c.desc, ipcApproved: c.ipcApproved, sub: c.sub };
  }
  /* سندات من التطبيق لسه مستنية الاعتماد على نفس العقد (عشان المتاح ما يتحسبش مرتين) */
  function pendingPaid(code) {
    return R.docs(function (x) { return x.type === 'cash' && x.contract === code && x.status === 'مسجَّل' && x.dir === 'out'; }).reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0);
  }
  function partners() { var r = rep(); return r ? (r.partners || []).map(function (p) { return { code: p[0], name: p[1], pct: p[2], est: p[3], withdrawn: p[4], allowed: p[5] }; }) : []; }
  function fin() { var r = rep(); return (r && r.fin) || {}; }
  function byNo(no) { return (S.data.docs || []).filter(function (x) { return x.no === no; })[0] || null; }

  /* فحوص السند في التجربة (في التشغيل السكريبت بيعملها) */
  function guard(d) {
    if (d.type !== 'cash') return;
    var flags = [], g = {};
    if (d.kind === 'مسحوبات شريك') {
      var pa = partners().filter(function (x) { return x.code === R.party(d.party).code; })[0];
      g.realized = Math.round(fin().realized || 0); g.allowed = pa ? Math.round(pa.allowed) : 0; g.share = pa ? pa.pct : 0; g.withdrawn = pa ? pa.withdrawn : 0;
      if (!pa) flags.push('notPartner'); if (d.amount > g.allowed) flags.push('overCap');
    }
    if (/صرف لمقاول باطن|صرف لمورد|سلفة لمقاول باطن/.test(d.kind) && d.contract) {
      var c = contractInfo(d.contract);
      if (c) { g.works = Math.round(c.works); g.paid = Math.round(c.paid); g.ret = c.ret; g.available = Math.round(c.available); if (d.kind === 'صرف لمقاول باطن' && d.amount > c.available) flags.push('overApproved'); }
    }
    if (/مقاول باطن/.test(d.kind)) {
      if (!d.pr) flags.push('noPr');
      else { var q = byNo(d.pr); if (!q || q.type !== 'pr' || q.status !== 'معتمد' || q.contract !== d.contract) flags.push('badPr'); else { var used = usedOn(d.pr); g.prLeft = q.amount - used; if (d.amount > q.amount - used) flags.push('overPr'); } }
    }
    d.flags = flags; d.guard = g;
  }
  function usedOn(no) { return R.docs(function (y) { return y.type === 'cash' && y.pr === no && y.status !== 'مرفوض'; }).reduce(function (s, y) { return s + (Number(y.amount) || 0); }, 0); }

  /* ---------- اللي بيظهر في السند قبل الحفظ ---------- */
  function cashContext(F) {
    var out = [], a = Number(F.amount) || 0;
    if (!rep()) { if (F.kind && /عميل|باطن|مورد|شريك/.test(F.kind)) { load(); out.push(['info', 'بنجيب حساب الطرف من ملف المشروع…']); } return out; }
    if (F.kind === 'تحصيل من العميل' || F.kind === 'دفعة مقدمة من العميل') {
      if (!F.contract) out.push(['warn', 'اربط الدفعة بعقد العميل؛ الدفعة من غير عقد بتختفي من كشف حسابه.']);
      else { var ci = contractInfo(F.contract); if (ci) { var due = ci.executed - ci.collected; out.push(['ok', 'على العميل في ' + esc(F.contract) + ': المنفّذ ' + money(ci.executed) + ' − المحصّل ' + money(ci.collected) + ' = <b>' + money(due) + '</b>' + (a ? '، وبعد الدفعة <b>' + money(due - a) + '</b>' : '') + '.']); } }
    }
    if (/صرف لمقاول باطن|سلفة لمقاول باطن|صرف لمورد/.test(F.kind) && F.contract) {
      var c = contractInfo(F.contract);
      if (c) {
        var after = c.available - a, ok = !(F.kind === 'صرف لمقاول باطن' && a > c.available);
        out.push([ok ? 'ok' : 'warn', 'أعماله المعتمدة ' + money(c.works) + '، اتدفع له ' + money(c.paid) + (c.pendingApp ? ' + ' + money(c.pendingApp) + ' مستني اعتماد' : '') + '، تأمين ' + num(c.ret * 100, 0) + '% (' + money(c.retHeld) + ').<br>المتاح للصرف <b>' + money(c.available) + '</b>' + (a ? '، وبعد السند <b>' + money(after) + '</b>' : '') + '.' + (ok ? '' : ' هتدفع له أكتر من شغله، فالسند هيروح للمدير.')]);
      }
      if (/مقاول باطن/.test(F.kind) && !F.pr) out.push(['info', 'من غير طلب دفع معتمد، السند هيروح للمدير يعتمده.']);
    }
    if (F.kind === 'مسحوبات شريك' && F.party) {
      var pa = partners().filter(function (x) { return x.code === R.party(F.party).code; })[0], f = fin();
      if (!pa) out.push(['err', 'الطرف ده مش في قائمة شركاء المشروع («48 الشركاء»).']);
      else out.push([a > pa.allowed ? 'warn' : 'ok', 'الربح المحقق نقديًا للمشروع ' + money(f.realized) + ' (المحصّل − المصروف − المستحق للمقاولين). نصيب ' + esc(pa.name) + ' ' + num(pa.pct * 100, 0) + '%، سحب ' + money(pa.withdrawn) +
        '، والمسموح دلوقتي بحد ' + num(st().cap * 100, 0) + '%: <b>' + money(pa.allowed) + '</b>.' + (a > pa.allowed ? ' السلفة أكبر من الحد، فهتروح للمدير.' : '')]);
    }
    return out;
  }
  function contractCard(code, a) {
    if (!code) return '';
    if (!rep()) { load(); return '<div class="fh">بنجيب حساب المقاول…</div>'; }
    var c = contractInfo(code); if (!c) return '';
    var reqd = R.docs(function (x) { return x.type === 'pr' && x.contract === code && x.status === 'مسجَّل'; }).reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0);
    var left = c.available - reqd - a;
    return '<div class="card pad acct"><div class="acct-h">حساب ' + esc(R.party(c.party).name) + ' على ' + esc(code) + '</div>' +
      '<div class="acct-g"><div><span>أعمال معتمدة</span><b>' + short(c.works) + '</b></div><div><span>اتدفع له</span><b>' + short(c.paid) + '</b></div><div><span>تأمين ' + num(c.ret * 100, 0) + '%</span><b>' + short(c.retHeld) + '</b></div><div><span>المتاح</span><b class="' + (c.available < 0 ? 'red' : 'green') + '">' + short(c.available) + '</b></div></div>' +
      (reqd ? '<div class="fh">فيه طلبات دفع مستنية اعتماد بـ ' + money(reqd) + '.</div>' : '') +
      (a ? (left < 0 ? '<div class="alert warn">' + IC.alert + '<div>الطلب أكبر من المتاح بـ <b>' + money(-left) + '</b>.</div></div>' : '<div class="fh">بعد الطلب يفضل متاح ' + money(left) + '.</div>') : '') + '</div>';
  }
  function norm(x) { return String(x || '').replace(/[ًٌٍَُِّْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim(); }
  function words(x) { return norm(x).split(' ').filter(function (w) { return w.length > 2; }); }
  function itemHints(F, plain) {
    var out = [];
    if (F.name && F.contract) {
      var list = /^C/.test(F.contract) ? S.data.boq || [] : S.data.subItems || [], w = words(F.name);
      var sim = list.filter(function (b) { return b[6] === F.contract || b[0].indexOf(F.contract + '-') === 0; }).filter(function (b) {
        var bw = words(b[1]); var hit = w.filter(function (x) { return bw.indexOf(x) >= 0; }).length; return w.length && hit / w.length >= 0.6;
      })[0];
      if (sim) out.push('فيه بند شبهه: ' + sim[0] + ' «' + sim[1] + '» — اتأكد إنه مش تكرار.');
    }
    if (F.type === 'si' && F.link && Number(F.rate)) {
      var cl = R.boq(F.link); if (cl.rate && Number(F.rate) >= cl.rate) out.push('فئة الباطن ' + num(F.rate) + ' أكبر من أو تساوي فئة العميل ' + num(cl.rate) + ' — البند هيخسر.');
      else if (cl.rate) out.push('هامش البند ' + num((1 - Number(F.rate) / cl.rate) * 100, 1) + '%.');
    }
    if (plain) return out.join(' ');
    return out.map(function (t) { return '<div class="alert ' + (/تكرار|هيخسر/.test(t) ? 'warn' : 'info') + '">' + IC[/تكرار|هيخسر/.test(t) ? 'alert' : 'info'] + '<div>' + esc(t) + '</div></div>'; }).join('');
  }
  function partyDup(F) {
    var n = norm(F.name), ph = String(F.phone || '').replace(/\D/g, '');
    return (S.data.parties || []).filter(function (p) { return (n && norm(p[1]) === n) || (ph.length > 6 && String(p[4] || '').replace(/\D/g, '') === ph); })[0] || null;
  }
  function partyHints(F) {
    var d = partyDup(F); if (d) return '<div class="alert err">' + IC.bad + '<div>موجود قبل كده: <b>' + esc(d[0] + ' — ' + d[1]) + '</b> (' + esc(d[2]) + '). استخدمه بدل ما تعمل طرف جديد.</div></div>';
    var w = words(F.name); if (!w.length) return '';
    var near = (S.data.parties || []).filter(function (p) { var pw = words(p[1]); return w.some(function (x) { return pw.indexOf(x) >= 0; }); }).slice(0, 3);
    return near.length ? '<div class="alert info">' + IC.info + '<div>أسماء قريبة: ' + near.map(function (p) { return esc(p[0] + ' ' + p[1]); }).join('، ') + '</div></div>' : '';
  }

  /* ---------- كشف حساب طرف ---------- */
  function partiesInProject() {
    var seen = {}, out = [];
    contracts().forEach(function (c) { if (c.party && !seen[c.party]) { seen[c.party] = 1; out.push(c.party); } });
    partners().forEach(function (p) { if (!seen[p.code]) { seen[p.code] = 1; out.push(p.code); } });
    ledger().forEach(function (x) { if (x.party && !seen[x.party]) { seen[x.party] = 1; out.push(x.party); } });
    return out;
  }
  function kindOf(code) {
    var cs = contracts().filter(function (c) { return c.party === code; });
    if (cs.some(function (c) { return /^C/.test(c.code); })) return 'client';
    if (cs.length) return 'sub';
    if (partners().some(function (p) { return p.code === code; })) return 'partner';
    return 'other';
  }
  function statement(code, from, to, basis) {
    var kind = kindOf(code), cs = contracts().filter(function (c) { return c.party === code; }), mine = cs.map(function (c) { return c.code; });
    var rows = [], end = to || R.today(), r = rep(), ipcs = (r && r.ipcs) || [];
    var add = function (date, desc, doc, dr, cr) { rows.push({ date: date || '', desc: desc, doc: doc || '', dr: dr || 0, cr: cr || 0 }); };
    var led = ledger();
    if (kind === 'client') {
      cs.forEach(function (c) {
        if (basis === 'ipc') ipcs.filter(function (x) { return x[1] === c.code && /معتمد/.test(x[6]); }).forEach(function (x) { add(x[5] || x[4], 'مستخلص معتمد رقم ' + x[2] + ' — ' + c.code, x[0], x[8], 0); });
        else add('', 'أعمال منفذة معتمدة حتى ' + end + ' — ' + c.code, 'الحصر', c.executed, 0);
      });
      var single = contracts().filter(function (c) { return /^C/.test(c.code); }).map(function (c) { return c.party; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).length === 1;
      led.forEach(function (x) {
        if (x.party === code && REV.indexOf(x.kind) >= 0) add(x.date, x.desc || x.kind, x.no, 0, x.inn);
        else if (x.kind === 'مصروف مسترد من العميل' && (mine.indexOf(x.contract) >= 0 || (single && !x.contract))) add(x.date, 'مصروف مسترد: ' + (x.desc || ''), x.no, x.out, 0);
      });
    } else if (kind === 'sub') {
      cs.forEach(function (c) {
        var ret = c.ret || st().ret;
        if (basis === 'ipc') ipcs.filter(function (x) { return x[1] === c.code && /معتمد/.test(x[6]); }).forEach(function (x) { add(x[5] || x[4], 'مستخلص باطن معتمد رقم ' + x[2] + ' — ' + c.code, x[0], 0, x[8]); });
        else { add('', 'أعمال معتمدة حتى ' + end + ' — ' + c.code, 'الحصر', 0, c.works); if (ret) add('', 'تأمين أعمال محتجز ' + num(ret * 100, 0) + '% لحد الاستلام', '', c.works * ret, 0); }
      });
      led.forEach(function (x) { if (x.party === code && x.out) add(x.date, x.desc || x.kind, x.no, x.out, 0); else if (x.party === code && x.inn) add(x.date, x.desc || x.kind, x.no, 0, -x.inn); });
    } else if (kind === 'partner') {
      var pa = partners().filter(function (p) { return p.code === code; })[0];
      if (pa) add('', 'نصيبه من ربح المشروع المقدّر (' + num(pa.pct * 100, 0) + '%)', '48', 0, pa.est);
      led.forEach(function (x) { if (x.party === code && x.out) add(x.date, x.desc || x.kind, x.no, x.out, 0); if (x.party === code && x.inn) add(x.date, x.desc || x.kind, x.no, 0, x.inn); });
    } else {
      led.forEach(function (x) { if (x.party === code) add(x.date, (x.kind ? x.kind + ' — ' : '') + (x.desc || ''), x.no, x.out, x.inn); });
    }
    rows.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    var sign = kind === 'client' ? 1 : -1;          /* العميل: مدين − دائن = عليه. المقاول والشريك: دائن − مدين = ليه */
    var open = 0, out = [];
    rows.forEach(function (x) { var v = (x.dr - x.cr) * sign; if (from && x.date && x.date < from) open += v; else if (!to || !x.date || x.date <= to) out.push(x); });
    var bal = open; out.forEach(function (x) { bal += (x.dr - x.cr) * sign; x.bal = bal; });
    var dr = out.reduce(function (s, x) { return s + x.dr; }, 0), cr = out.reduce(function (s, x) { return s + x.cr; }, 0);
    return { kind: kind, code: code, rows: out, open: open, close: bal, dr: dr, cr: cr, contracts: cs };
  }
  var KIND_NAME = { client: 'عميل', sub: 'مقاول / مورد', partner: 'شريك', other: 'طرف' };
  function balWord(k, v) { if (Math.abs(v) < 1) return 'مسدد'; if (k === 'client') return v > 0 ? 'عليه' : 'ليه (مقدم)'; return v > 0 ? 'ليه' : 'عليه (مدفوع زيادة)'; }
  function viewStatement() {
    var me = R.role() === 'client';
    var w = waitBox('كشف الحساب بيتحسب من «24 دفتر النقدية» و«11 العقود» والمستخلصات.');
    if (w) return R.head({ title: 'كشف حساب', back: !me, pbar: true }) + '<main class="view">' + w + '</main>' + R.nav('statement');
    var list = partiesInProject();
    if (me) ST.party = (S.data.user && S.data.user.party) || ST.party || (list.filter(function (c) { return kindOf(c) === 'client'; })[0] || '');
    if (!ST.party || list.indexOf(ST.party) < 0 && !me) ST.party = list.filter(function (c) { return kindOf(c) === 'client'; })[0] || list[0] || '';
    if (!ST.party) return R.head({ title: 'كشف حساب طرف', back: true, pbar: true }) + '<main class="view"><div class="empty"><b>مفيش أطراف في المشروع</b>سجّل عقد أو حركة نقدية الأول.</div></main>' + R.nav('');
    var s = statement(ST.party, ST.from, ST.to, ST.basis), pp = R.party(ST.party);
    var head = '<div class="card pad stmt-h">' + (me ? '' : '<button class="fb" data-act="st-party" style="margin-bottom:8px">' + IC.search + '<span class="v">' + esc(pp.name || ST.party) + '<small>' + esc(KIND_NAME[s.kind] + ' — ' + ST.party) + '</small></span>' + IC.down + '</button>') +
      '<div class="two"><div class="fld"><label class="fl" for="st-from">من</label><div class="fb"><input type="date" id="st-from" data-st="from" value="' + esc(ST.from) + '"></div></div><div class="fld"><label class="fl" for="st-to">إلى</label><div class="fb"><input type="date" id="st-to" data-st="to" value="' + esc(ST.to) + '"></div></div></div>' +
      (s.kind === 'client' || s.kind === 'sub' ? '<div class="seg g2" role="radiogroup" aria-label="أساس الكشف"><button type="button" class="' + (ST.basis === 'works' ? 'on' : '') + '" data-act="st-basis" data-v="works">الأعمال المعتمدة</button><button type="button" class="' + (ST.basis === 'ipc' ? 'on' : '') + '" data-act="st-basis" data-v="ipc">المستخلصات المعتمدة</button></div>' : '') + '</div>';
    var k = '<div class="kgrid">' + R.kpiCard(s.kind === 'client' ? 'مدين (عليه)' : 'اتدفع له / عليه', short(s.dr), s.rows.filter(function (x) { return x.dr; }).length + ' حركة') +
      R.kpiCard(s.kind === 'client' ? 'دائن (دفع)' : 'ليه', short(s.cr), s.rows.filter(function (x) { return x.cr; }).length + ' حركة') + '</div>' +
      '<div class="card pad baltile ' + (s.close > 0 && s.kind === 'client' ? 'gold' : s.close < 0 && s.kind !== 'client' ? 'red' : '') + '"><span>' + balWord(s.kind, s.close) + '</span><b>' + money(Math.abs(s.close)) + '</b></div>';
    var warn = '';
    if (s.kind === 'client' && ST.basis === 'ipc' && !s.rows.some(function (x) { return x.dr; })) warn = '<div class="alert warn">' + IC.alert + '<div>مفيش مستخلصات معتمدة على عقود العميل، فالكشف بالمستخلصات مش هيبيّن اللي عليه. اعرضه بالأعمال المعتمدة، وجهّز المستخلص.</div></div>';
    if (s.kind === 'client') { var nc = ledger().filter(function (x) { return x.party === ST.party && REV.indexOf(x.kind) >= 0 && !x.contract; }); if (nc.length) warn += '<div class="alert info">' + IC.info + '<div>' + nc.length + ' دفعة متسجلة من غير عقد (' + money(nc.reduce(function (a, x) { return a + x.inn; }, 0)) + ')؛ محسوبة في الكشف لأنها باسم العميل، بس اربطها بالعقد في الشيت.</div></div>'; }
    var tbl = '<div class="card stmt-t"><table class="tbl2"><thead><tr><th>التاريخ</th><th>البيان</th><th>' + (s.kind === 'client' ? 'مدين' : 'مدفوع') + '</th><th>' + (s.kind === 'client' ? 'دائن' : 'ليه') + '</th><th>الرصيد</th></tr></thead><tbody>' +
      (ST.from ? '<tr class="op"><td></td><td>رصيد أول المدة</td><td></td><td></td><td class="n">' + num(s.open) + '</td></tr>' : '') +
      s.rows.map(function (x) { return '<tr><td class="d">' + esc(x.date ? R.dateShort(R.isoTime(x.date)) : '') + '</td><td>' + esc(x.desc) + (x.doc ? '<small class="ltr">' + esc(x.doc) + '</small>' : '') + '</td><td class="n">' + (x.dr ? num(x.dr) : '') + '</td><td class="n">' + (x.cr ? num(x.cr) : '') + '</td><td class="n b">' + num(x.bal) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td></td><td>الإجمالي</td><td class="n">' + num(s.dr) + '</td><td class="n">' + num(s.cr) + '</td><td class="n b">' + num(s.close) + '</td></tr></tfoot></table></div>';
    return R.head({ title: me ? 'كشف حسابي' : 'كشف حساب طرف', back: !me, pbar: true }) + '<main class="view">' + head + k + warn + tbl +
      '<p class="hint">' + (ST.basis === 'works' ? 'على أساس الأعمال المعتمدة: الموقف الفعلي حتى لو المستخلص لسه ما اتعملش.' : 'على أساس المستخلصات المعتمدة: الموقف الرسمي اللي العميل أو المقاول ماضي عليه.') + ' آخر تحديث ' + R.ago(rep().at) + '.</p></main>' +
      '<div class="fbar"><button class="btn" data-act="st-print">' + IC.download + 'PDF للطباعة</button><button class="btn out fit" data-act="st-wa">' + IC.send + 'واتساب</button></div>';
  }
  function printStatement() {
    var s = statement(ST.party, ST.from, ST.to, ST.basis), pp = R.party(ST.party), p = R.project(), title = { client: 'كشف حساب عميل', sub: 'كشف حساب مقاول / مورد', partner: 'كشف حساب شريك', other: 'كشف حساب' }[s.kind];
    var css = '@page{size:A4;margin:14mm}body{font-family:Cairo,Tahoma,Arial,sans-serif;direction:rtl;color:#151515;font-size:11px}h1{font-size:18px;margin:0}.top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #C9A227;padding-bottom:8px}' +
      '.meta{display:grid;grid-template-columns:1fr 1fr;gap:4px 16px;margin:10px 0}.meta span{color:#777}table{width:100%;border-collapse:collapse;margin-top:6px}th{background:#151515;color:#fff;padding:6px;font-size:10.5px;text-align:right}td{padding:5px 6px;border-bottom:1px solid #eee}td.n{text-align:left;direction:ltr;white-space:nowrap}' +
      'tfoot td{background:#151515;color:#fff;font-weight:800}.bal{margin-top:10px;background:#F1EFEA;padding:8px 10px;border-radius:6px;font-size:12px}.sig{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin-top:46px;text-align:center;color:#555}.sig div{border-top:1px solid #aaa;padding-top:5px}' +
      '.foot{margin-top:18px;color:#999;font-size:9px;text-align:center}.brand{font-weight:800;color:#C9A227;font-size:13px}';
    var html = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>' + esc(title + ' — ' + (pp.name || '')) + '</title><style>' + css + '</style></head><body>' +
      '<div class="top"><div><div class="brand">ESS — إيجيبت سمارت سوليوشن</div><div style="color:#777">للمقاولات والتوريدات</div></div><div style="text-align:left"><h1>' + esc(title) + '</h1><div style="color:#777">' + esc(p.code + ' — ' + (p.short || p.name || '')) + '</div></div></div>' +
      '<div class="meta"><div><span>الطرف: </span><b>' + esc(pp.name || ST.party) + '</b> <span class="ltr">' + esc(ST.party) + '</span></div><div><span>الفترة: </span><b>' + esc((ST.from || 'من البداية') + ' ← ' + (ST.to || R.today())) + '</b></div>' +
      '<div><span>العقود: </span><b>' + esc(s.contracts.map(function (c) { return c.code; }).join('، ') || '—') + '</b></div><div><span>الأساس: </span><b>' + (ST.basis === 'ipc' ? 'المستخلصات المعتمدة' : 'الأعمال المعتمدة') + '</b></div></div>' +
      '<table><thead><tr><th>التاريخ</th><th>المستند</th><th>البيان</th><th>' + (s.kind === 'client' ? 'مدين' : 'مدفوع') + '</th><th>' + (s.kind === 'client' ? 'دائن' : 'ليه') + '</th><th>الرصيد</th></tr></thead><tbody>' +
      (ST.from ? '<tr><td></td><td></td><td>رصيد أول المدة</td><td></td><td></td><td class="n">' + num(s.open) + '</td></tr>' : '') +
      s.rows.map(function (x) { return '<tr><td>' + esc(x.date) + '</td><td>' + esc(x.doc) + '</td><td>' + esc(x.desc) + '</td><td class="n">' + (x.dr ? num(x.dr) : '') + '</td><td class="n">' + (x.cr ? num(x.cr) : '') + '</td><td class="n"><b>' + num(x.bal) + '</b></td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td colspan="3">الإجمالي</td><td class="n">' + num(s.dr) + '</td><td class="n">' + num(s.cr) + '</td><td class="n">' + num(s.close) + '</td></tr></tfoot></table>' +
      '<div class="bal">الرصيد: <b>' + money(Math.abs(s.close)) + '</b> — ' + balWord(s.kind, s.close) + '.</div>' +
      '<div class="sig"><div>المحاسب</div><div>المدير الفني</div><div>توقيع ' + (s.kind === 'client' ? 'العميل' : s.kind === 'sub' ? 'المقاول' : 'الطرف') + ' بالاطلاع</div></div>' +
      '<div class="foot">مطبوع من تطبيق ESS في ' + esc(R.today()) + ' — الأرقام من ملف المشروع ' + esc(p.code) + '</div></body></html>';
    var fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;left:-9999px;width:800px;height:1000px;border:0'; document.body.appendChild(fr);
    var d = fr.contentWindow.document; d.open(); d.write(html); d.close();
    setTimeout(function () { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { R.toast('المتصفح منع الطباعة.'); } setTimeout(function () { fr.remove(); }, 60000); }, 450);
  }
  function shareStatement() {
    var s = statement(ST.party, ST.from, ST.to, ST.basis), pp = R.party(ST.party), p = R.project();
    var t = 'كشف حساب ' + (pp.name || ST.party) + ' — ' + (p.short || p.code) + '\n' + (ST.basis === 'ipc' ? 'على المستخلصات المعتمدة' : 'على الأعمال المعتمدة') + ' لحد ' + (ST.to || R.today()) + '\n' +
      (s.kind === 'client' ? 'المستحق: ' + num(s.dr) + '\nالمحصّل: ' + num(s.cr) : 'ليه: ' + num(s.cr) + '\nاتدفع له: ' + num(s.dr)) + '\nالرصيد: ' + num(Math.abs(s.close)) + ' (' + balWord(s.kind, s.close) + ')\n— ESS';
    var ph = String(pp.phone || '').replace(/\D/g, ''); if (/^01\d{9}$/.test(ph)) ph = '2' + ph;
    window.open('https://wa.me/' + (ph.length > 9 ? ph : '') + '?text=' + encodeURIComponent(t), '_blank');
  }

  /* ---------- الشركاء والسلف ---------- */
  function viewPartners() {
    var w = waitBox(); if (w) return R.head({ title: 'الشركاء والسلف', back: true, pbar: true }) + '<main class="view">' + w + '</main>' + R.nav('');
    var f = fin(), ps = partners(), s = st();
    var box = '<div class="card pad finbox"><div class="fb-r"><span>المحصّل من العميل</span><b>' + money(f.inflow) + '</b></div><div class="fb-r"><span>− المصروف (مقاولين وموردين وموقع)</span><b>' + money(f.costs) + '</b></div>' +
      '<div class="fb-r"><span>− المستحق للمقاولين على أعمالهم المعتمدة</span><b>' + money(f.subDue) + '</b></div><div class="fb-r tot ' + (f.realized < 0 ? 'red' : 'green') + '"><span>= الربح المحقق نقديًا</span><b>' + money(f.realized) + '</b></div></div>' +
      (f.realized < 0 ? '<div class="alert warn">' + IC.alert + '<div>الفلوس اللي اتحصلت لسه مش مغطية المصروف والمستحق للمقاولين، فمفيش ربح محقق يتسحب منه دلوقتي. أي سلفة هتروح للمدير.</div></div>' : '');
    var est = '<div class="kgrid">' + R.kpiCard('الربح المقدّر', short(f.profitEst), 'من «48 الشركاء»') + R.kpiCard('بعد المصروفات الإدارية ' + num(s.oh * 100, 0) + '%', short(f.profitNet), 'ناقص ' + short(f.overhead), f.profitNet < 0 ? 'red' : 'green') + '</div>';
    var cards = ps.length ? ps.map(function (p) {
      var used = p.est ? Math.min(1, p.withdrawn / p.est) : 0;
      return '<div class="card pad ptr"><div class="ptr-h">' + R.lead('user', 'gold') + '<div><b>' + esc(p.name) + '</b><small>' + esc(p.code) + ' — ' + num(p.pct * 100, 0) + '%</small></div></div>' +
        '<div class="acct-g"><div><span>نصيبه المقدّر</span><b>' + short(p.est) + '</b></div><div><span>سحب</span><b>' + short(p.withdrawn) + '</b></div><div><span>الباقي له</span><b>' + short(p.est - p.withdrawn) + '</b></div><div><span>المسموح الآن</span><b class="' + (p.allowed > 0 ? 'green' : 'red') + '">' + short(p.allowed) + '</b></div></div>' +
        '<div class="prog sm"><i style="width:' + (used * 100).toFixed(1) + '%"></i></div><div class="fh">سحب ' + num(used * 100, 0) + '% من نصيبه المقدّر. الحد: ' + num(s.cap * 100, 0) + '% من نصيبه في الربح المحقق نقديًا.</div>' +
        (R.canDo('cash') && R.role() !== 'site' ? '<button class="btn out sm" data-act="go-partner" data-p="' + esc(p.code) + '">' + IC.plus + 'سلفة جديدة</button>' : '') + '</div>';
    }).join('') : '<div class="empty"><b>مفيش شركاء متسجلين للمشروع</b>النسب بتتكتب في «10 بيانات المشروع» وبتظهر في «48 الشركاء».</div>';
    return R.head({ title: 'الشركاء والسلف', back: true, pbar: true }) + '<main class="view">' + box + est + '<div class="sect">الشركاء</div>' + cards +
      '<p class="hint">السلفة من الأرباح = سند «مسحوبات شريك». بتتخصم من نصيبه في «48 الشركاء». الحد والنسبة الإدارية بيتغيروا من «71 إعدادات التطبيق».</p></main>' + R.nav('');
  }

  /* ---------- المستخلصات وتذكير الشهر ---------- */
  function ipcDue() {
    var r = rep(); if (!r) return [];
    var out = [], ipcs = r.ipcs || [], now = R.today();
    contracts().forEach(function (c) {
      var mine = ipcs.filter(function (x) { return x[1] === c.code; }), ok = mine.filter(function (x) { return /معتمد/.test(x[6]); });
      var last = ok.map(function (x) { return x[5] || x[4]; }).filter(String).sort().pop() || '';
      var billed = c.sub ? mine.reduce(function (s, x) { return s + (x[7] || 0); }, 0) : c.ipcApproved;
      var unbilled = (c.sub ? c.works : c.executed) - billed;
      var days = last ? Math.round((R.isoTime(now) - R.isoTime(last)) / 864e5) : null;
      if (unbilled > 1000 && (days == null || days > 30)) out.push({ code: c.code, party: c.party, sub: c.sub, unbilled: unbilled, last: last, days: days });
    });
    return out;
  }
  function viewIpcs() {
    var w = waitBox(); if (w) return R.head({ title: 'المستخلصات', back: R.role() !== 'client', pbar: true }) + '<main class="view">' + w + '</main>' + R.nav('ipcs');
    var r = rep(), due = ipcDue(), byC = {};
    (r.ipcs || []).forEach(function (x) { (byC[x[1]] = byC[x[1]] || []).push(x); });
    var dueHtml = due.length ? '<div class="sect">مستخلص الشهر مستحق<span class="s">' + due.length + '</span></div><div class="list boxed">' + due.map(function (d) {
      return '<div class="row">' + R.lead('stmt', 'gold') + '<span class="rm"><span class="rt">' + esc(d.code + ' — ' + R.party(d.party).name) + '</span><span class="rs">' + (d.last ? 'آخر مستخلص معتمد ' + esc(R.dateShort(R.isoTime(d.last))) + ' (' + d.days + ' يوم)' : 'مفيش ولا مستخلص معتمد') + '</span></span><span class="amt">' + short(d.unbilled) + '</span></div>';
    }).join('') + '</div><p class="hint">المبلغ = أعمال معتمدة لسه ما دخلتش مستخلص. المستخلص المعتمد هو المستند الرسمي للمطالبة، والتأمين والضرايب بتتحسب عليه.</p>' : '<div class="alert ok">' + IC.ok + '<div>كل العقود ليها مستخلص معتمد في آخر 30 يوم.</div></div>';
    var list = contracts().filter(function (c) { return R.role() !== 'client' || c.party === (S.data.user || {}).party; }).map(function (c) {
      var xs = (byC[c.code] || []).sort(function (a, b) { return a[2] - b[2]; });
      return '<details class="card boqc"><summary><span class="bc ltr">' + esc(c.code) + '</span><span class="bn">' + esc(R.party(c.party).name) + '<small>' + xs.length + ' مستخلص — ' + esc(c.desc) + '</small></span><b>' + short(c.sub ? c.works : c.executed) + '</b></summary>' +
        '<div class="boql">' + (xs.length ? xs.map(function (x) { return '<div class="bi"><div class="bt"><span class="ltr">' + esc(x[0]) + '</span> — ' + esc(x[3] || '') + ' <span class="chip ' + (/معتمد/.test(x[6]) ? 'c-ok' : 'c-reg') + '">' + esc(x[6] || '') + '</span></div><div class="bs">الأعمال ' + num(x[7]) + ' — الصافي ' + num(x[8]) + ' — ' + (c.sub ? 'المدفوع ' : 'المحصّل ') + num(x[9]) + '</div></div>'; }).join('') : '<div class="bi"><div class="bs">لسه مفيش مستخلصات على العقد ده.</div></div>') + '</div></details>';
    }).join('');
    return R.head({ title: 'المستخلصات', back: R.role() !== 'client', pbar: true }) + '<main class="view">' + (R.role() === 'client' ? '' : dueHtml) + '<div class="sect">العقود</div>' + list + '</main>' + R.nav('ipcs');
  }

  /* ---------- فحص جودة البيانات ---------- */
  function quality() {
    var out = [], r = rep(); if (!r) return out;
    var led = ledger(), types = (S.data.cashTypes || []).map(function (t) { return t[0]; });
    var noC = led.filter(function (x) { return REV.indexOf(x.kind) >= 0 && !x.contract; });
    if (noC.length) out.push(['warn', 'دفعات عميل من غير عقد', noC.length + ' دفعة بـ ' + money(noC.reduce(function (s, x) { return s + x.inn; }, 0)) + '. اكتب العقد في عمود «العقد» في «24 دفتر النقدية».', 'statement']);
    var neg = (S.data.balances || []).filter(function (b) { return b[1] < 0; });
    if (neg.length) out.push(['err', 'حسابات بالسالب', neg.map(function (b) { return b[0] + ' ' + money(b[1]); }).join('، ') + '. اعمل مطابقة بنكية للحساب، وغالبًا فيه وارد أو تحويل ما اتسجّلش.', 'new/rec']);
    var bad = led.filter(function (x) { return x.kind && types.length && types.indexOf(x.kind) < 0; });
    if (bad.length) out.push(['err', 'حركات نوعها مش معرّف', bad.length + ' حركة (' + bad.slice(0, 3).map(function (x) { return x.no; }).join('، ') + '). صحّح النوع.', '']);
    var over = contracts().filter(function (c) { return c.sub && c.paid > c.works + 1; });
    if (over.length) out.push(['warn', 'مقاولين مدفوع لهم أكتر من شغلهم', over.map(function (c) { return c.code + ' (' + money(c.paid - c.works) + ')'; }).join('، ') + '. يا حصر ناقص، يا سلفة لازم تتسجل كسلفة.', 'statement']);
    var noRet = contracts().filter(function (c) { return c.sub && !c.ret; });
    if (noRet.length) out.push(['info', 'عقود باطن من غير تأمين أعمال', noRet.length + ' عقد. التطبيق بيحسب ' + num(st().ret * 100, 0) + '% افتراضي؛ حط النسبة في «11 العقود» لو مختلفة.', '']);
    var noIpc = contracts().filter(function (c) { return !c.sub && c.executed > 0 && !c.ipcApproved; });
    if (noIpc.length) out.push(['warn', 'أعمال منفذة من غير مستخلص معتمد', noIpc.map(function (c) { return c.code + ' ' + short(c.executed); }).join('، ') + '.', 'ipcs']);
    var tax = contracts().filter(function (c) { return !c.sub && !c.vat && !c.wht; });
    if (tax.length) out.push(['info', 'عقود عميل من غير ضرايب متسجلة', 'القيمة المضافة وخصم المنبع صفر في ' + tax.map(function (c) { return c.code; }).join('، ') + '. اتأكد مع المحاسب وسجّلها في «11 العقود».', '']);
    if (!(r.sched || []).length) out.push(['info', 'الجدول الزمني فاضي', 'من غيره مفيش قيمة مخططة (PV) ولا SPI. املأ «14 الجدول الزمنى» بحزم العمل والتواريخ.', 'evm']);
    var f = fin(); if (f.withdrawn && f.realized < f.withdrawn) out.push(['warn', 'مسحوبات أكبر من الربح المحقق', 'الشركاء سحبوا ' + money(f.withdrawn) + ' والربح المحقق نقديًا ' + money(f.realized) + '.', 'partners']);
    var stale = R.docs(function (x) { return x.status === 'مسجَّل' && Date.now() - x.at > (S.data.settings.lateDays || 3) * 864e5; });
    if (stale.length) out.push(['warn', 'مستندات متأخرة في الاعتماد', stale.length + ' مستند أقدم من ' + (S.data.settings.lateDays || 3) + ' أيام.', 'inbox']);
    var recs = R.docs(function (x) { return x.type === 'rec'; });
    (S.data.lists.accounts || []).filter(function (a) { return !/عهد|خزنة/.test(a); }).forEach(function (a) {
      var last = recs.filter(function (x) { return x.account === a; }).map(function (x) { return x.date; }).sort().pop();
      if (!last || R.isoTime(R.today()) - R.isoTime(last) > 35 * 864e5) out.push(['info', 'مطابقة ' + a, last ? 'آخر مطابقة ' + last + '.' : 'ما اتعملتش مطابقة للحساب ده لسه.', 'new/rec']);
    });
    return out;
  }
  function viewQuality() {
    var w = waitBox(); if (w) return R.head({ title: 'فحص البيانات', back: true, pbar: true }) + '<main class="view">' + w + '</main>' + R.nav('');
    var q = quality(), n = { err: 0, warn: 0, info: 0 }; q.forEach(function (x) { n[x[0]]++; });
    var art = window.ESS_ART ? '<div class="mascot">' + window.ESS_ART.burgul(q.length ? 'think' : 'thumbs', 84) + '</div>' : '';
    return R.head({ title: 'فحص البيانات', back: true, pbar: true }) + '<main class="view">' +
      '<div class="card pad qhead">' + art + '<div><b>' + (q.length ? q.length + ' ملاحظة على بيانات المشروع' : 'البيانات نضيفة') + '</b><span>' + n.err + ' لازم تتصلح • ' + n.warn + ' مهمة • ' + n.info + ' للعلم</span></div></div>' +
      q.map(function (x) { return '<div class="alert ' + x[0] + '">' + IC[{ err: 'bad', warn: 'alert', info: 'info' }[x[0]]] + '<div><b>' + esc(x[1]) + '</b><br>' + x[2] + (x[3] ? '<br><a href="#' + x[3] + '" class="lnk">افتح ←</a>' : '') + '</div></div>'; }).join('') +
      '<p class="hint">الفحص بيتعمل على ملف المشروع وسجل التطبيق. قبل إقفال أي شهر لازم الأحمر يبقى صفر.</p></main>' + R.nav('');
  }

  /* ---------- رئيسية العميل ---------- */
  function viewClientHome() {
    var p = R.project(), me = (S.data.user && S.data.user.party) || '', w = waitBox();
    var top = '<div class="card pad dashhead"><div class="dh2">' + esc(p.name || '') + '</div><div class="dh3">' + esc([p.city, p.status].filter(String).join(' — ')) + '</div></div>' + R.progressCard(p.progress);
    if (w) return R.head({ title: 'مشروعي', pbar: true }) + '<main class="view">' + top + w + '</main>' + R.nav('home');
    var s = statement(me, '', '', 'works');
    var open = ((rep().issues) || []).filter(function (x) { return x[4] === 'مفتوح'; });
    return R.head({ title: 'مشروعي', pbar: true }) + '<main class="view">' + top +
      '<div class="kgrid">' + R.kpiCard('المنفذ', short(p.executed), 'قيمة الأعمال') + R.kpiCard('المعتمد', short(p.approved), 'مستخلصات') + R.kpiCard('المدفوع منك', short(s.cr), 'تحصيلات') + R.kpiCard('الرصيد', short(Math.abs(s.close)), balWord('client', s.close), s.close > 0 ? 'gold' : '') + '</div>' +
      '<div class="list boxed"><a class="row" href="#statement">' + R.lead('receipt', 'gold') + '<span class="rm"><span class="rt">كشف حسابك</span><span class="rs">بالحركات، وتقدر تطبعه أو تبعته</span></span>' + IC.next + '</a>' +
      '<a class="row" href="#ipcs">' + R.lead('stmt', 'ink') + '<span class="rm"><span class="rt">المستخلصات</span><span class="rs">المعتمد والمحصّل</span></span>' + IC.next + '</a>' +
      '<a class="row" href="#issues">' + R.lead('clipcheck', 'ink') + '<span class="rm"><span class="rt">الملاحظات وطلبات المعلومات</span><span class="rs">' + open.length + ' مفتوحة</span></span>' + IC.next + '</a></div>' +
      '<p class="hint">ده عرض للقراءة بس. أي استفسار كلّم مدير المشروع.</p></main>' + R.nav('home');
  }

  /* ---------- بانر المكتب: مستخلص الشهر وفحص البيانات ---------- */
  function banner() {
    if (['pm', 'acc', 'owner', 'admin'].indexOf(R.role()) < 0 || !rep()) return '';
    var due = ipcDue(), q = quality().filter(function (x) { return x[0] !== 'info'; });
    if (!due.length && !q.length) return '';
    return '<div class="card pad bnr">' + (window.ESS_ART ? '<div class="mascot sm">' + window.ESS_ART.burgul(due.length ? 'clip' : 'think', 58) + '</div>' : '') + '<div class="bnr-t">' +
      (due.length ? '<a href="#ipcs"><b>مستخلص الشهر مستحق على ' + due.length + ' عقد</b><span>' + short(due.reduce(function (s, d) { return s + d.unbilled; }, 0)) + ' أعمال معتمدة من غير مستخلص</span></a>' : '') +
      (q.length ? '<a href="#quality"><b>' + q.length + ' ملاحظة على البيانات</b><span>حسابات بالسالب، دفعات من غير عقد، وغيرها</span></a>' : '') + '</div></div>';
  }

  /* ---------- بيانات التجربة (وهمية، من عيّنة المشروع) ---------- */
  function demoReports() {
    var d = S.data, today = R.today(), day = function (n) { return R.iso(Date.now() - n * 864e5); };
    var cts = (d.contracts || []).map(function (c) {
      var sub = /^[SP]/.test(c[0]), items = sub ? (d.subItems || []).filter(function (b) { return b[6] === c[0]; }) : (d.boq || []).filter(function (b) { return b[6] === c[0]; });
      var value = items.reduce(function (s, b) { return s + b[3] * b[4]; }, 0), works = items.reduce(function (s, b) { return s + b[5] * b[4]; }, 0);
      return [c[0], c[1], R.party(c[2]).code || c[2], c[3], value, works, sub ? 0 : Math.round(works * 0.55), sub ? 0 : 0.05, sub ? 0 : 0.14, sub ? 0 : 0.01, 0, c[4], works, 0, 0, 0, day(120), 30];
    });
    var led = [], n = 100, P = function (c) { return (cts.filter(function (x) { return x[0] === c; })[0] || [])[2] || ''; };
    var push = function (dd, acc, kind, party, contract, desc, inn, out) { n++; led.push([(inn ? 'RV-' : 'PV-') + ('0000' + n).slice(-4), day(dd), acc, kind, party, contract, '', desc, inn || 0, out || 0, '']); };
    cts.forEach(function (c) {
      if (/^C/.test(c[0])) { push(90, 'البنك', 'تحصيل من العميل', c[2], c[0], 'دفعة 1 تحت الحساب', Math.round(c[5] * 0.3), 0); push(45, 'البنك', 'تحصيل من العميل', c[2], c[0], 'دفعة 2', Math.round(c[5] * 0.25), 0); push(20, 'البنك', 'تحصيل من العميل', c[2], '', 'دفعة 3 (من غير عقد)', Math.round(c[5] * 0.15), 0); }
      else { push(60, 'البنك', 'صرف لمقاول باطن', c[2], c[0], 'دفعة 1', 0, Math.round(c[12] * 0.5)); push(15, 'خزنة (كاش)', 'صرف لمقاول باطن', c[2], c[0], 'دفعة 2', 0, Math.round(c[12] * (c[0] === 'S1' ? 0.62 : 0.3))); }
    });
    push(30, 'خزنة (كاش)', 'مصروف موقع', '', '', 'إيجار معدات', 0, 18000);
    push(25, 'البنك', 'مسحوبات شريك', 'PTY-013', '', 'سلفة من الأرباح', 0, 20000);
    led.forEach(function (x) { cts.forEach(function (c) { if (c[0] === x[5]) { c[13] += x[9]; c[14] += x[8]; } }); });
    var items = (d.boq || []).map(function (b) {
      var subs = (d.subItems || []).filter(function (s) { return s[8] === b[0]; }), sc = subs.reduce(function (s, x) { return s + x[5] * x[4]; }, 0), dv = b[5] * b[4];
      return [b[0], b[6], b[7], b[1], b[2], b[3], b[4], b[5], dv, sc, dv - sc, dv ? (dv - sc) / dv : 0];
    });
    var ipcs = cts.filter(function (c) { return /^C/.test(c[0]); }).map(function (c) { return [c[0] + '-01', c[0], 1, 'جارى', day(50), day(44), 'معتمد', c[6], Math.round(c[6] * 0.84), Math.round(c[6] * 0.6), Math.round(c[6] * 0.24), Math.round(c[6] * 0.05)]; });
    var p = R.project(), sched = [['WP-01', 'أعمال التربة', 'C2', 400000, day(150), day(90), 0.2, 1, 'منتهى'], ['WP-02', 'القواعد والأعمدة', 'C1', 1200000, day(120), day(30), 0.45, 0.8, 'متأخر'],
      ['WP-03', 'العزل والمباني', 'C2', 700000, day(60), day(-30), 0.25, 0.4, 'جارى'], ['WP-04', 'خزان الحريق', 'C1', 480000, day(20), day(-60), 0.1, 0, 'لم يبدأ']];
    var issues = [['NCR-001', 'NCR — عدم مطابقة', day(9), 'تعشيش في عمود السور محور 5', 'مفتوح', day(2), '', 'عاجل', 'S2', 'C1-B04', 0], ['RFI-001', 'RFI — طلب معلومات', day(6), 'منسوب أرضية خزان الحريق', 'تم الرد', day(3), day(4), 'عادى', 'C1', 'C1-B06', 0],
      ['LTR-001', 'LTR — مراسلة', day(12), '⏱ تأخير — تأخير توريد الحديد من المورد', 'مفتوح', '', '', 'عاجل', '', '', 4], ['SNG-001', 'SNG — ملاحظة تسليم', day(3), 'تسوية حواف السملات', 'مفتوح', day(-5), '', 'عادى', 'S4', 'C1-B05', 0]];
    var mats = { K_STEEL_TICKET: 38000, K_STEEL_SCALE: 38900, K_STEEL_THEO: 36400, K_STEEL_ALLOWED: 38220, K_STEEL_GAP: 680, K_CONC_REQ: 820, K_CONC_RECV: 812, K_CONC_THEO: 790, K_CONC_ALLOWED: 813.7, K_CONC_GAP: -1.7 };
    var inflow = 0, costs = 0, wd = {}, wt = 0; led.forEach(function (x) { if (REV.indexOf(x[3]) >= 0) inflow += x[8]; if (x[9] && NOT_COST.indexOf(x[3]) < 0) costs += x[9]; if (x[3] === 'مسحوبات شريك') { wd[x[4]] = (wd[x[4]] || 0) + x[9]; wt += x[9]; } });
    var subDue = cts.filter(function (c) { return /^[SP]/.test(c[0]); }).reduce(function (s, c) { return s + Math.max(0, c[12] - c[13]); }, 0), realized = inflow - costs - subDue, prof = p.profit || 0, oh = 0.03 * (p.executed || 0);
    var parts = [['PTY-013', 'م. شريك أول', 0.6], ['PTY-014', 'م. شريك تاني', 0.4]].map(function (x) { var w0 = wd[x[0]] || 0; return [x[0], x[1], x[2], prof * x[2], w0, Math.max(0, realized * x[2] * 0.5 - w0)]; });
    return { ok: true, at: Date.now(), project: S.project, ledger: led, contracts: cts, items: items, ipcs: ipcs, sched: sched, issues: issues, mats: mats, partners: parts,
      fin: { inflow: inflow, costs: costs, subDue: subDue, realized: realized, profitEst: prof, overhead: oh, profitNet: prof - oh, withdrawn: wt, executed: p.executed || 0, collected: p.collected || 0, cash: p.cash || 0, capPct: 0.5, retPct: 0.05, overheadPct: 0.03 } };
  }

  /* ---------- الربط ---------- */
  R.fin = { load: load, rep: rep, cashContext: cashContext, contractCard: contractCard, contractInfo: contractInfo, itemHints: itemHints, partyHints: partyHints, partyDup: partyDup,
    contracts: contracts, ledger: ledger, partners: partners, fin: fin, quality: quality, ipcDue: ipcDue, waitBox: waitBox, settings: st,
    openStatement: function (p) { ST.party = p; R.go('statement'); } };
  R.byNo = byNo; R.guard = guard;
  R.views.statement = viewStatement;
  R.views.partners = viewPartners;
  R.views.ipcs = viewIpcs;
  R.views.quality = viewQuality;
  R.views.clienthome = viewClientHome;
  R.acts['st-party'] = function () {
    R.openSheet({ title: 'الطرف', search: true, value: ST.party, items: partiesInProject().map(function (c) { var o = R.party(c); return { v: c, code: c, name: o.name || c, sub: KIND_NAME[kindOf(c)] + (o.spec ? ' — ' + o.spec : '') }; }),
      onPick: function (v) { ST.party = v; R.render(); } });
  };
  R.acts['st-basis'] = function (b) { ST.basis = b.getAttribute('data-v'); R.render(true); };
  R.acts['st-print'] = function () { printStatement(); };
  R.acts['st-wa'] = function () { shareStatement(); };
  R.acts['go-partner'] = function (b) {
    var code = b.getAttribute('data-p'), lab = (S.data.lists.parties || []).filter(function (x) { return x.indexOf(code) === 0; })[0] || code;
    R.store('ess_draft_' + S.project + '_cash', { type: 'cash', key: R.uid(), date: R.today(), kind: 'مسحوبات شريك', party: lab, account: '', amount: '', desc: 'سلفة من أرباح المشروع', dir: 'out', toAccount: '', contract: '', ipc: '', ref: '', notes: '', photo: '', pr: '', preset: 'partner', loc: null, errs: {} });
    R.go('new/cash');
  };
  R.changes.push(function (e) { var k = e.target.getAttribute && e.target.getAttribute('data-st'); if (!k) return false; ST[k] = e.target.value; R.render(true); return true; });
  R.on.render = (R.on.render || []).concat([function (r) {
    var v = document.querySelector('main.view'); if (!v) return;
    if ((r.name === 'home' && !r.ext) || r.name === 'dash') {
      if (['pm', 'acc', 'owner', 'admin'].indexOf(R.role()) >= 0) { if (!rep()) load(); var h = banner(); if (h) v.insertAdjacentHTML('afterbegin', h); }
    }
  }]);
  R.on.online = (R.on.online || []).concat([function () { load(true); }]);
});
