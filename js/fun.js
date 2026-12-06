/* اللمسة الفنية جوه التطبيق: احتفال بُرجل والإستيكر بعد الإرسال، بُرجل في الشاشات الفاضية، و«إنجازاتي» بالسلسلة والشارات.
   حدود المرح: مفيش احتفال في الرفض ولا في السلفة الموقوفة ولا التنبيهات المالية، و«الوضع الجاد» بيقفل كل ده. */
(window.ESS_EXT = window.ESS_EXT || []).push(function (R) {
  'use strict';
  var S = R.S, IC = R.IC, esc = R.esc, num = R.num, short = R.short;
  var ART = window.ESS_ART;
  function serious() { return !!R.load('ess_serious'); }
  var STICK = {
    qs: ['عاش يا هندسة!', 'الحصر اتبعت لمدير المشروع', 'thumbs', 'gold'], sq: ['تمام يا ريّس', 'حصر الباطن اتبعت', 'clip', 'ink'], ir: ['اتسلّم الطلب', 'مستني رد الاستشاري', 'clip', 'green'],
    mt: ['الميزان مظبوط', 'البونة اتسجلت', 'clip', 'cream'], dr: ['يومك اتقفل', 'التقرير اليومي وصل', 'sleep', 'green'], cash: ['تمام يا ريّس', 'السند اتسجّل', 'thumbs', 'ink'],
    co: ['أمر التغيير طالع', 'للمدير يعتمده', 'clip', 'gold'], nc: ['اتسجّلت', 'الملاحظة اتبعتت', 'think', 'cream'], bi: ['بند جديد!', 'بانتظار الاعتماد', 'ruler', 'gold'], si: ['بند جديد!', 'بانتظار الاعتماد', 'ruler', 'gold'],
    pt: ['أهلًا بيه', 'الطرف اتضاف', 'wave', 'cream'], pr: ['الطلب اتبعت', 'المدير هيعتمده', 'clip', 'ink'], ev: ['شكرًا على التقييم', 'بيساعدنا نختار صح', 'thumbs', 'green'], rec: ['المطابقة اتسجلت', 'حسابات نضيفة', 'thumbs', 'green']
  };

  /* ---------- الاحتفال بعد الإرسال ---------- */
  function celebrate(d) {
    if (serious() || !d || !ART) return;
    if (d.flags && d.flags.length) return;                      /* السند اللي راح للمدير مش لحظة احتفال */
    var s = STICK[d.type]; if (!s) return;
    var streak = d.type === 'dr' ? drStreak() : 0;
    if (d.type === 'dr' && streak >= 7) s = [streak + ' أيام ورا بعض', 'تقارير من غير ما تفوّت', 'party', 'gold'];
    var el = document.createElement('div'); el.className = 'cele'; el.setAttribute('role', 'status');
    el.innerHTML = '<div class="cele-in"><div class="cele-m">' + ART.burgul(s[2], 120) + '</div><div class="stk stk-' + s[3] + '"><b>' + esc(s[0]) + '</b><span>' + esc(s[1]) + '</span></div></div>';
    el.addEventListener('click', function () { el.remove(); });
    document.body.appendChild(el);
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 300); }, 2100);
  }

  /* ---------- الإنجازات ---------- */
  function mine() { return (S.data.docs || []).filter(function (x) { return R.isMine(x); }); }
  function drStreak() {
    var days = {}; mine().filter(function (x) { return x.type === 'dr' && x.status !== 'مرفوض'; }).forEach(function (x) { days[x.date] = 1; });
    R.pendingDocs().filter(function (x) { return x.type === 'dr'; }).forEach(function (x) { days[x.date] = 1; });
    var n = 0, t = Date.now();
    for (var i = 0; i < 400; i++) { var d = R.iso(t - i * 864e5); if (days[d]) n++; else if (i > 0) break; }
    return n;
  }
  function badges() {
    var m = mine(), ok = m.filter(function (x) { return x.status === 'معتمد'; }), month = R.today().slice(0, 7);
    var cnt = function (t) { return ok.filter(function (x) { return x.type === t; }).length; };
    var mt = ok.filter(function (x) { return x.type === 'mt' && x.qtyScale != null && x.qtyTicket && Math.abs(x.qtyScale - x.qtyTicket) / x.qtyTicket < 0.01; }).length;
    var mm = m.filter(function (x) { return R.iso(x.at).slice(0, 7) === month; }), rej = mm.filter(function (x) { return x.status === 'مرفوض'; }).length;
    var decided = (S.data.docs || []).filter(function (x) { return x.decidedBy && x.decidedBy === R.me().name && x.decidedAt && x.at; });
    var avgH = decided.length ? decided.reduce(function (s, x) { return s + (x.decidedAt - x.at); }, 0) / decided.length / 36e5 : 0;
    var neg = (S.data.balances || []).some(function (b) { return b[1] < 0; });
    return [
      ['tape', 'أسطى الحصر', '50 حصر معتمد', Math.min(1, cnt('qs') / 50), cnt('qs') + ' من 50'],
      ['daily', 'ملك التقارير', '30 يوم تقارير ورا بعض', Math.min(1, drStreak() / 30), drStreak() + ' من 30'],
      ['scale', 'عين الميزان', '20 بونة فرقها أقل من 1%', Math.min(1, mt / 20), mt + ' من 20'],
      ['stamp', 'صفر مرفوض', 'شهر كامل من غير رفض (10 مستندات على الأقل)', mm.length >= 10 && !rej ? 1 : Math.min(0.99, mm.length / 10) * (rej ? 0.5 : 1), mm.length + ' مستند — ' + rej + ' مرفوض'],
      ['safe', 'الخزنة السليمة', 'مفيش حساب بالسالب في المشروع', neg ? 0 : 1, neg ? 'فيه حساب بالسالب' : 'كل الحسابات موجبة'],
      ['sync', 'الاعتماد السريع', 'متوسط قرارك أقل من 4 ساعات (10 قرارات)', decided.length >= 10 && avgH < 4 ? 1 : Math.min(0.99, decided.length / 10), decided.length ? decided.length + ' قرار — متوسط ' + num(avgH, 1) + ' ساعة' : 'لسه مفيش قرارات']
    ];
  }
  var BIC = { tape: 'ruler', daily: 'cal', scale: 'scale', stamp: 'stamp', safe: 'wallet', sync: 'clock' };
  function viewMe() {
    var u = R.me(), m = mine(), ok = m.filter(function (x) { return x.status === 'معتمد'; }), st = drStreak(), b = badges();
    var days = []; for (var i = 6; i >= 0; i--) { var d = R.iso(Date.now() - i * 864e5); days.push([d, m.some(function (x) { return x.type === 'dr' && x.date === d && x.status !== 'مرفوض'; })]); }
    return R.head({ title: 'إنجازاتي', back: true }) + '<main class="view">' +
      '<div class="card pad mehead">' + (ART && !serious() ? '<div class="mascot">' + ART.burgul(st >= 7 ? 'party' : 'wave', 84) + '</div>' : '') + '<div><b>' + esc(u.name) + '</b><span>' + esc(R.ROLES[S.role].n) + ' — ' + ok.length + ' مستند معتمد</span></div></div>' +
      '<div class="card pad"><div class="sect" style="margin:0 0 8px">سلسلة التقارير<span class="s">' + st + ' يوم</span></div><div class="week">' + days.map(function (d) {
        return '<span class="' + (d[1] ? 'on' : '') + '">' + esc(R.dayName(R.isoTime(d[0])).slice(0, 3)) + '</span>'; }).join('') + '</div><div class="fh">سجّل تقريرك كل يوم علشان السلسلة ما تتقطعش.</div></div>' +
      '<div class="sect">الشارات</div><div class="badges">' + b.map(function (x) {
        var done = x[3] >= 1;
        return '<div class="card badge' + (done ? ' on' : '') + '"><span class="bi2">' + IC[BIC[x[0]]] + '</span><b>' + esc(x[1]) + '</b><small>' + esc(x[2]) + '</small><div class="prog sm"><i style="width:' + (Math.min(1, x[3]) * 100).toFixed(0) + '%"></i></div><small>' + esc(x[4]) + '</small></div>';
      }).join('') + '</div>' +
      '<div class="card pad lrow2"><label class="sw"><input type="checkbox" data-act="serious"' + (serious() ? ' checked' : '') + '><span></span></label><div><b>الوضع الجاد</b><small>يقفل بُرجل والإستيكرات والاحتفالات.</small></div></div>' +
      '</main>' + R.nav('');
  }

  R.views.me = viewMe;
  R.acts.serious = function (b) { R.store('ess_serious', b.checked ? 1 : null); R.toast(b.checked ? 'الوضع الجاد شغّال.' : 'بُرجل رجع.'); R.render(true); };
  R.on.sent = (R.on.sent || []).concat([celebrate]);
  /* بُرجل في الشاشات الفاضية */
  R.on.render = (R.on.render || []).concat([function () {
    if (serious() || !ART) return;
    document.querySelectorAll('.empty').forEach(function (el) {
      if (el.querySelector('.mascot')) return;
      el.insertAdjacentHTML('afterbegin', '<div class="mascot">' + ART.burgul(/اعتماد|ينتظرك|مستني/.test(el.textContent) ? 'sleep' : 'think', 92) + '</div>');
    });
  }]);
});
