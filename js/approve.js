/* الاعتماد: صندوق الاعتماد، ومراجعة المستند واعتماده (وبيترحّل لورقته في ملف المشروع)، والرفض وإعادة الإرسال.
   نفس شاشة المستند بتتفتح للمُدخِل (للعرض، وللتعديل لو اترفض) وللمعتمِد (للقرار). */
(window.ESS_EXT = window.ESS_EXT || []).push(function (R) {
  'use strict';
  var S = R.S, IC = R.IC, esc = R.esc, num = R.num, qn = R.qn, money = R.money;
  var TK_REASONS = ['مش من اختصاصي', 'محتاج بيانات ناقصة', 'اتعملت قبل كده', 'أخرى'];
  var REASONS = ['الكمية غير مطابقة', 'بند أو عقد خطأ', 'صورة غير واضحة', 'المبلغ غير مطابق', 'مستند مكرر', 'أخرى'];
  var TABS = [['', 'الكل'], ['qs', 'الحصر'], ['sq', 'الباطن'], ['ir', 'الفحص'], ['mt', 'التوريد'], ['cash', 'السندات'], ['dr', 'التقارير'], ['co', 'أوامر التغيير'], ['nc', 'الملاحظات'], ['pr', 'طلبات الدفع'], ['bi', 'بنود جديدة'], ['si', 'بنود باطن']];
  var FLAG = {
    overCap: ['warn', 'السلفة أكبر من حد الشريك من الربح المحقق نقديًا.'],
    notPartner: ['err', 'الطرف مش في قائمة شركاء المشروع.'],
    overApproved: ['warn', 'الدفعة أكبر من مستحق المقاول على أعماله المعتمدة بعد التأمين.'],
    noPr: ['info', 'من غير طلب دفع معتمد، فاعتماده للمدير.'],
    badPr: ['err', 'طلب الدفع المربوط مش معتمد أو مش لنفس العقد.'],
    overPr: ['warn', 'الدفعة أكبر من المتبقي في طلب الدفع.']
  };
  var rej = { reason: '', note: '', key: '', err: '' };
  var ed = { key: '', approvedQty: '', result: '' };
  var busy = false;

  /* ---------- اللي بيشوفه المراجع قبل القرار ---------- */
  function warnings(x) {
    var w = [], st = S.data.settings;
    if (x.type === 'qs' || x.type === 'sq') {
      var code = x.type === 'qs' ? x.boq : x.item, b = R.boq(code);
      if (!b.name || b.name === code) w.push(['err', 'البند ' + esc(code) + ' مش موجود في ' + (x.type === 'qs' ? 'المقايسة' : 'بنود الباطن') + ' دلوقتي.']);
      else if (b.qty) {
        var other = R.docs(function (y) { return y.type === x.type && (y.boq || y.item) === code && y.status === 'مسجَّل' && y.key !== x.key && y.at < x.at; }).reduce(function (s, y) { return s + (Number(y.qty) || 0); }, 0);
        var after = (Number(b.done) || 0) + other + Number(x.qty || 0), r = after / b.qty;
        if (r > 1) w.push(['warn', 'بعد ده المنفّذ يبقى <b>' + qn(after) + ' ' + esc(b.unit) + ' = ' + num(r * 100, 0) + '%</b> من كمية ' + (x.type === 'qs' ? 'المقايسة' : 'العقد') + ' (' + qn(b.qty) + ').']);
        else w.push(['ok', 'في حدود الكمية: بعده ' + num(r * 100, 0) + '% من ' + qn(b.qty) + ' ' + esc(b.unit) + '.']);
      }
      if (!x.ir) w.push(['info', 'من غير طلب فحص مربوط.']);
    }
    if (x.type === 'mt') {
      if (x.qtyScale != null && x.qtyTicket) { var d = (x.qtyScale - x.qtyTicket) / x.qtyTicket; if (Math.abs(d) > 0.03) w.push(['warn', 'فرق الميزان عن البونة <b>' + num(d * 100, 1) + '%</b>.']); }
      else w.push(['info', 'كمية الميزان مش متسجلة.']);
      if (!x.photo) w.push(['err', 'من غير صورة البونة.']);
    }
    if (x.type === 'cash') {
      var lim = st.voucherLimit || 0;
      if (Number(x.amount) > lim) w.push(['info', 'فوق حد اعتماد المحاسب (' + money(lim) + ')، فاعتماده للمدير.']);
      var bal = (S.data.balances || []).filter(function (b) { return b[0] === x.account; })[0];
      if (bal && x.dir === 'out') { var left = bal[1] - Number(x.amount); w.push([left < 0 ? 'warn' : 'ok', 'رصيد «' + esc(x.account) + '» في الشيت ' + money(bal[1]) + '، وبعد السند ' + money(left) + '.']); }
      if (!x.photo) w.push(['info', 'من غير صورة إيصال.']);
    }
    if (x.type === 'dr' && R.docs(function (y) { return y.type === 'dr' && y.date === x.date && y.status === 'معتمد'; }).length) w.push(['err', 'فيه تقرير معتمد لنفس اليوم؛ الشيت بيقبل تقرير واحد لكل يوم.']);
    (x.flags || []).forEach(function (f) { if (FLAG[f]) w.push(FLAG[f]); });
    var g = x.guard || {};
    if (g.allowed != null) w.push([x.amount > g.allowed ? 'warn' : 'ok', 'الربح المحقق نقديًا ' + money(g.realized) + '؛ نصيب الشريك ' + num(g.share * 100, 0) + '%، سحب قبل كده ' + money(g.withdrawn) + '، والمسموح دلوقتي ' + money(g.allowed) + '.']);
    if (g.available != null) w.push([x.amount > g.available ? 'warn' : 'ok', 'أعماله المعتمدة ' + money(g.works) + '، اتدفع له ' + money(g.paid) + '، تأمين ' + num((g.ret || 0) * 100, 0) + '%، والمتاح للصرف ' + money(g.available) + '.']);
    if (g.prLeft != null) w.push(['info', 'المتبقي في طلب الدفع ' + x.pr + ': ' + money(g.prLeft) + '.']);
    if (x.type === 'co') { var cb = R.boq(x.boq); if (!cb.name || cb.name === x.boq) w.push(['err', 'البند مش في المقايسة.']); else w.push(['info', 'الكمية بعد الأمر ' + qn((Number(cb.qty) || 0) + Number(x.change)) + ' ' + esc(cb.unit) + (x.clientStatus === 'معتمد' ? '، والعميل اعتمده.' : '، ولسه مقدَّم للعميل.')]); }
    if ((x.type === 'bi' || x.type === 'si') && R.fin) { var h = R.fin.itemHints(x, true); if (h) w.push(['warn', h]); }
    if (x.type === 'pr' && R.fin) { var cc = R.fin.contractInfo(x.contract); if (cc) w.push([x.amount > cc.available ? 'warn' : 'ok', 'أعمال المقاول المعتمدة ' + money(cc.works) + '، اتدفع له ' + money(cc.paid) + '، والمتاح بعد التأمين ' + money(cc.available) + '.']); }
    return w;
  }
  function clean(x) { return !warnings(x).some(function (w) { return w[0] === 'warn' || w[0] === 'err'; }); }
  function alertHtml(w) { var icon = { warn: 'alert', err: 'bad', ok: 'ok', info: 'info' }[w[0]]; return '<div class="alert ' + w[0] + '">' + IC[icon] + '<div>' + w[1] + '</div></div>'; }
  function canDecide(x) { return R.inboxDocs().some(function (y) { return y.key === x.key; }); }
  function waiting(n) { return n === 1 ? 'مستند واحد ينتظرك' : n === 2 ? 'مستندان ينتظرانك' : n <= 10 ? n + ' مستندات تنتظرك' : n + ' مستندًا ينتظرك'; }
  function thumb(x) { return x.photo ? '<span class="thumb" data-photo="' + esc(x.photo) + '" data-kind="' + x.type + '"></span>' : R.lead(R.ICON[x.type], 'gold'); }
  /* الاعتماد السريع من القائمة للمستند السليم اللي مش محتاج تعديل من المعتمِد */
  function quickOk(x) { return clean(x) && x.type !== 'ir'; }

  function history(x) {
    var log = (x.log || []).slice(), has = function (re) { return log.some(function (l) { return re.test(l[1]); }); };
    if (!has(/^سُجّل/)) log.push([x.at, 'سُجّل', x.byName || '']);
    if (x.status === 'معتمد' && x.decidedAt && !has(/^اعتُمد/)) log.push([x.decidedAt, 'اعتُمد', x.decidedBy || '']);
    if (x.status === 'مرفوض' && x.decidedAt && !has(/^رُفض/)) log.push([x.decidedAt, 'رُفض: ' + (x.reason || ''), x.decidedBy || '']);
    return log.sort(function (a, b) { return a[0] - b[0]; });
  }

  /* ---------- صندوق الاعتماد ---------- */
  function viewInbox() {
    var all = R.inboxDocs(), tab = S.tab.inbox || '';
    var tabs = TABS.filter(function (t) { return !t[0] || all.some(function (x) { return x.type === t[0]; }); });
    if (!tabs.some(function (t) { return t[0] === tab; })) tab = '';
    var list = all.filter(function (x) { return !tab || x.type === tab; }), late = S.data.settings.lateDays || 3;
    var body = list.length ? '<div style="padding:10px 12px 2px">' + alertHtml(['info', '<b>' + waiting(list.length) + '</b> — ' + (list.length === 1 ? 'وصل ' : 'أقدمها ') + R.ago(list[0].at)]) + '</div>' +
      '<div class="list">' + list.map(function (x) {
        var old = Date.now() - x.at > late * 864e5, v = R.value(x), ok = quickOk(x);
        var end = ok
          ? '<span class="ra"><button class="y" data-act="quick" data-key="' + esc(x.key) + '" aria-label="اعتماد ' + esc(x.no || '') + '">' + IC.check + '</button><button class="n" data-act="reject" data-key="' + esc(x.key) + '" aria-label="رفض ' + esc(x.no || '') + '">' + IC.x + '</button></span>'
          : clean(x) ? '<span class="cv" style="color:var(--faint)">' + IC.next + '</span>' : '<span class="chip c-reg">' + IC.alert + 'راجِع</span>';
        return '<div class="row"><button class="rmain" data-act="doc" data-key="' + esc(x.key) + '">' + thumb(x) +
          '<span class="rm"><span class="rt">' + esc(R.title(x)) + '</span><span class="rs">' + esc(R.sub(x)) + '</span>' +
          '<span class="rx' + (old ? ' red' : '') + '">' + esc(x.byName || '') + ' — ' + R.ago(x.at) + (v != null ? ' — <b class="ink">' + money(v) + '</b>' : '') + '</span></span></button>' + end + '</div>';
      }).join('') + '</div><div class="foot-hint">الأقدم أولًا — المس المستند لمراجعته</div>'
      : '<div class="empty"><b>لا شيء ينتظر اعتمادك</b>أي مستند جديد من الموقع أو المكتب يوصلك هنا.</div>';
    return R.head({ title: 'الاعتماد', pbar: true }) + '<div class="chips" role="tablist" aria-label="نوع المستند">' + tabs.map(function (t) {
      var n = all.filter(function (x) { return !t[0] || x.type === t[0]; }).length;
      return '<button role="tab" aria-selected="' + (t[0] === tab) + '" class="' + (t[0] === tab ? 'on' : '') + '" data-act="inbox-tab" data-t="' + t[0] + '">' + t[1] + (n ? '<span class="cnt">' + n + '</span>' : '') + '</button>';
    }).join('') + '</div><main class="view flush">' + body + '</main>' + R.nav('inbox');
  }

  /* ---------- المستند ---------- */
  function fields(x) {
    var kv = [];
    if (x.type === 'qs') {
      var b = R.boq(x.boq);
      kv = [['البند', x.boq], ['العقد', b.contract || '—'], ['الكمية المقدمة', qn(x.qty) + ' ' + b.unit]];
      if (x.approvedQty != null) kv.push(['الكمية المعتمدة', qn(x.approvedQty) + ' ' + b.unit]);
      kv.push(['القيمة بفئة العقد', money(R.value(x))], ['الموقع / المنطقة', x.loc || '—'], ['طلب الفحص', x.ir || '—'], ['التاريخ', x.date]);
    }
    if (x.type === 'sq') {
      var s = R.boq(x.item);
      kv = [['البند', x.item], ['المقاول', s.sub || '—'], ['الكمية', qn(x.qty) + ' ' + s.unit]];
      if (x.approvedQty != null) kv.push(['الكمية المعتمدة', qn(x.approvedQty) + ' ' + s.unit]);
      kv.push(['القيمة بفئة الباطن', money(R.value(x))], ['بند العميل المرتبط', s.link || '—'], ['طلب الفحص', x.ir || '—'], ['التاريخ', x.date]);
    }
    if (x.type === 'ir') {
      var ib = R.boq(x.boq);
      kv = [['البند', x.boq], ['الكمية', qn(x.qty) + ' ' + ib.unit], ['المنفذ', x.exec === 'ESS' || !x.exec ? 'ESS — تنفيذ ذاتي' : R.party(x.exec).name], ['الفاحص', x.inspector || '—'],
        ['الموقع / المنطقة', x.loc || '—'], ['النتيجة', x.result || 'لسه'], ['التاريخ', x.date]];
      if (x.replyDate) kv.push(['تاريخ الرد', x.replyDate]);
    }
    if (x.type === 'mt') kv = [['الخامة', x.material], ['الوصف', x.desc || '—'], ['كمية البونة', qn(x.qtyTicket) + ' ' + x.unit], ['كمية الميزان', x.qtyScale != null ? qn(x.qtyScale) + ' ' + x.unit : '—'],
      ['على حساب', x.onAccount], ['المورد', x.party ? R.party(x.party).name : '—'], ['رقم البونة', x.ticket || '—'], ['البند المرتبط', x.boq || '—'], ['التاريخ', x.date]];
    if (x.type === 'cash') {
      kv = [['المبلغ', money(x.amount)], ['الاتجاه', x.dir === 'in' ? 'وارد' : 'منصرف'], ['الحساب', x.account]];
      if (x.toAccount) kv.push(['إلى حساب', x.toAccount]);
      kv.push(['نوع الحركة', x.kind], ['الطرف', x.party ? R.party(x.party).name : '—'], ['العقد', x.contract || '—'], ['المستخلص', x.ipc || 'على الحساب'], ['المرجع', x.ref || '—'], ['التاريخ', x.date]);
    }
    if (x.type === 'cash' && x.pr) kv.push(['طلب الدفع', x.pr]);
    if (x.type === 'co') { var cb = R.boq(x.boq); kv = [['البند', x.boq], ['التغيير', (x.change > 0 ? '+' : '') + qn(x.change) + ' ' + (cb.unit || '')], ['الفئة', money(cb.rate)], ['قيمة الأمر', money(R.value(x))], ['موقف العميل', x.clientStatus === 'معتمد' ? 'معتمد' + (x.clientRef ? ' — ' + x.clientRef : '') : 'مقدَّم'], ['التاريخ', x.date]]; }
    if (x.type === 'nc') kv = [['النوع', R.NC_NAME[x.kind] || x.kind], ['الأولوية', x.priority || 'عادى'], ['العقد', x.contract || '—'], ['المرجع', x.ref || '—'], ['موجّه إلى', x.to || '—'], ['مطلوب قبل', x.due || '—'], ['التاريخ', x.date]].concat(x.kind === 'DLY' ? [['أيام التأخير', x.delayDays]] : []);
    if (x.type === 'bi' || x.type === 'si') kv = [['العقد', x.contract], ['القسم', x.section], ['الوحدة', x.unit], ['الكمية', qn(x.qty)], ['الفئة', money(x.rate)], ['القيمة', money(R.value(x))]].concat(x.link ? [['بند العميل', x.link + ' — فئة ' + num(R.boq(x.link).rate)]] : []).concat(x.co ? [['أمر التغيير', x.co]] : []);
    if (x.type === 'pt') kv = [['الاسم', x.name], ['النوع', x.ptype], ['التخصص', x.spec || '—'], ['التليفون', x.phone || '—'], ['الاسم القانوني', x.legal || '—'], ['الرقم الضريبي', x.tax || '—']];
    if (x.type === 'pr') kv = [['العقد', x.contract], ['المقاول', R.party(R.contract(x.contract).party).name], ['المبلغ', money(x.amount)], ['المستخلص', x.ipc || '—'], ['التاريخ', x.date]];
    if (x.type === 'ev') kv = [['العقد', x.contract], ['المقاول', R.party(R.contract(x.contract).party).name], ['الجودة', x.quality + ' / 5'], ['المواعيد', x.time + ' / 5'], ['السلامة', x.safety + ' / 5'], ['التعاون', x.coop + ' / 5']];
    if (x.type === 'rec') kv = [['الحساب', x.account], ['رصيد الكشف', money(x.stmtBalance)], ['رصيد الشيت', money(x.sysBalance)], ['الفرق', money(x.diff)], ['التاريخ', x.date]];
    if (x.type === 'ipc') kv = [['العقد', x.contract + ' — ' + R.party(R.contract(x.contract).party).name], ['النوع', x.kind || 'جارى'], ['الحصر لحد', x.to ? R.dateLong(R.isoTime(x.to)) : '—'], ['سطور الحصر', x.ipcRows || '—'],
      ['الأعمال الحالية', money(x.ipcGross)], ['غرامات', x.penalty ? money(x.penalty) : '—'], ['خصومات أخرى', x.otherDed ? money(x.otherDed) + (x.dedNote ? ' — ' + x.dedNote : '') : '—']].concat(x.clientDoc ? [['قيمة مستند العميل', money(x.clientDoc)]] : []).concat([['تاريخ التقديم', x.date]]);
    if (x.type === 'tk') kv = [['المطلوب من', x.toName || '—'], ['من', x.byName || '—'], ['مطلوبة قبل', x.due ? R.dateLong(R.isoTime(x.due)) : '—'], ['المرجع', x.ref || '—'], ['التاريخ', x.date]];
    if (x.type === 'dr') kv = [['التاريخ', x.date + ' — ' + R.dayName(R.isoTime(x.date))], ['الطقس', x.weather || '—'], ['العمالة', x.labor != null ? x.labor + ' عامل' : '—'], ['المعدات', x.equipment != null ? x.equipment + ' معدة' : '—'], ['مهندس الموقع', x.engineer || x.byName || '—']];
    var html = '<div class="kv2">' + kv.map(function (k) { return '<div><div class="k">' + k[0] + '</div><div class="v">' + esc(k[1]) + '</div></div>'; }).join('') + '</div>';
    if (x.type === 'co' && x.reason) html += '<div class="para"><div class="k">السبب</div><div class="v">' + esc(x.reason) + '</div></div>';
    if (x.type === 'nc') html += '<div class="para"><div class="k">' + esc(x.subject || '') + '</div><div class="v">' + esc(x.details || '').replace(/\n/g, '<br>') + '</div></div>';
    if ((x.type === 'pr' || x.type === 'bi' || x.type === 'si') && (x.desc || x.name)) html += '<div class="para"><div class="k">' + (x.type === 'pr' ? 'سبب الطلب' : 'البيان') + '</div><div class="v">' + esc(x.desc || x.name) + '</div></div>';
    if (x.notes && ['co', 'nc', 'bi', 'si', 'pt', 'pr', 'ev', 'rec'].indexOf(x.type) >= 0) html += '<div class="para"><div class="k">ملاحظات</div><div class="v">' + esc(x.notes) + '</div></div>';
    if (x.type === 'dr') html += [['الأعمال المنفذة', x.works], ['التوريدات والمواد', x.materials], ['المخطط لبكرة', x.plan], ['المعوقات', x.issues], ['السلامة', x.safety]].filter(function (p) { return p[1]; })
      .map(function (p) { return '<div class="para"><div class="k">' + p[0] + '</div><div class="v">' + esc(p[1]).replace(/\n/g, '<br>') + '</div></div>'; }).join('');
    return html;
  }
  function heading(x) {
    if (x.type === 'qs' || x.type === 'ir') return R.boq(x.boq).name;
    if (x.type === 'sq') return R.boq(x.item).name;
    if (x.type === 'mt') return x.material + (x.party ? ' — ' + R.party(x.party).name : '');
    if (x.type === 'cash') return x.desc || x.kind;
    if (x.type === 'dr') return 'تقرير الموقع — ' + R.dateLong(R.isoTime(x.date));
    if (x.type === 'co') return 'أمر تغيير — ' + R.boq(x.boq).name;
    if (x.type === 'nc') return (R.NC_NAME[x.kind] || 'ملاحظة') + ': ' + (x.subject || '');
    if (x.type === 'bi' || x.type === 'si') return x.name || '';
    if (x.type === 'pt') return 'طرف جديد: ' + (x.name || '');
    if (x.type === 'pr') return 'طلب دفع — ' + R.party(R.contract(x.contract).party).name;
    if (x.type === 'ev') return 'تقييم ' + R.party(R.contract(x.contract).party).name;
    if (x.type === 'rec') return 'مطابقة ' + x.account;
    if (x.type === 'tk') return x.title || 'مهمة';
    if (x.type === 'ipc') return 'مستخلص ' + (x.kind || 'جارى') + ' — ' + R.party(R.contract(x.contract).party).name;
    return '';
  }
  /* تعديلات المعتمِد قبل الترحيل */
  function editBox(x) {
    if (ed.key !== x.key) ed = { key: x.key, approvedQty: x.qty != null ? String(x.qty) : '', result: x.result || '' };
    if (x.type === 'qs' || x.type === 'sq') {
      var u = R.boq(x.type === 'qs' ? x.boq : x.item).unit;
      return '<div class="card pad edbox"><label class="fl" for="ed-qty">الكمية المعتمدة<span class="tag">قبل الترحيل</span></label><div class="fb"><input id="ed-qty" inputmode="decimal" value="' + esc(ed.approvedQty) + '"><span class="u">' + esc(u) + '</span></div>' +
        '<div class="fh">بتتكتب في «' + (x.type === 'qs' ? 'الكمية المعتمدة' : 'الكمية') + '» في الشيت. سيبها زي ما هي لو مطابقة.</div></div>';
    }
    if (x.type === 'ir') {
      var res = (S.data.lists.irResults || []);
      return '<div class="card pad edbox"><div class="fl" id="l-ed-res">نتيجة الفحص<span class="rq" aria-hidden="true">*</span></div><div class="seg g2" role="radiogroup" aria-labelledby="l-ed-res">' + res.map(function (t) {
        return '<button type="button" role="radio" aria-checked="' + (ed.result === t) + '" class="' + (ed.result === t ? 'on' : '') + '" data-act="ed-res" data-v="' + esc(t) + '">' + esc(t) + '</button>';
      }).join('') + '</div><div class="fh">بتتكتب في «النتيجة» بتاريخ رد النهارده.</div></div>';
    }
    return '';
  }
  function viewDoc(r) {
    var x = R.byKey(r.sub);
    if (!x) {
      var p = R.pendingDocs().filter(function (y) { return y.key === r.sub; })[0];
      if (p) return R.head({ title: 'بانتظار المزامنة', back: true }) + '<main class="view"><div class="list boxed">' + R.docRow(p) + '</div>' +
        (p.err ? alertHtml(['err', 'السكريبت رفضه: ' + esc(p.err)]) : alertHtml(['info', 'المستند محفوظ على الجهاز وهيتبعت أول ما النت يوصل.'])) + '</main>' + R.nav('');
      return R.head({ title: 'مستند', back: true }) + '<main class="view"><div class="empty"><b>المستند ده مش موجود</b>ممكن يكون تبع مشروع تاني.</div></main>' + R.nav('');
    }
    var decide = canDecide(x), mine = R.isMine(x);
    var hero = x.photo ? '<button class="dhero" data-act="zoom" data-ref="' + esc(x.photo) + '" data-kind="' + x.type + '" data-photo="' + esc(x.photo) + '" aria-label="تكبير صورة المستند" data-ov="' + esc('<span class="ov">' + IC.eye + ' المس للتكبير</span>') + '"></button>' : '';
    var who = '<div class="who">' + IC.user + '<span>سجّله ' + esc(x.byName || 'المُدخِل') + ' — ' + R.when(x.at) + (x.gps ? ' — بالموقع ✓' : '') + '</span></div>';
    var rejBox = x.status === 'مرفوض' ? alertHtml(['err', '<b>رفضه ' + esc(x.decidedBy || 'المراجع') + ': ' + esc(x.reason || '') + '</b>' + (x.note ? '<br>«' + esc(x.note) + '»' : '')]) : '';
    var sheetBox = x.status === 'معتمد' && x.id ? alertHtml(['ok', 'مترحّل لـ«' + esc(R.SHEET[x.type]) + '» برقم <b class="ltr">' + esc(x.id) + '</b> في ملف المشروع.']) : '';
    var tl = '<div class="sect" style="margin-top:16px">سجل المستند</div><div class="tlx">' + history(x).map(function (l) {
      var cls = /^اعتُمد/.test(l[1]) ? ' ok' : /^رُفض/.test(l[1]) ? ' rej' : '';
      return '<div class="st' + cls + '"><div class="a">' + esc(l[1]) + (l[2] ? ' — ' + esc(l[2]) : '') + '</div><div class="b">' + R.when(l[0]) + '</div></div>';
    }).join('') + '</div>';
    var foot = '';
    if (decide) foot = '<div class="fbar"><button class="btn" data-act="approve" data-key="' + esc(x.key) + '">' + IC.check + (x.type === 'tk' ? 'خلصت المهمة' : 'اعتماد وترحيل') + '</button><button class="btn dng fit" data-act="reject" data-key="' + esc(x.key) + '">' + IC.x + (x.type === 'tk' ? 'اعتذار' : 'رفض') + '</button></div>';
    else if (mine && x.status === 'مرفوض' && !R.queuedFor(x.key)) foot = '<div class="fbar"><button class="btn" data-act="go" data-to="edit/' + encodeURIComponent(x.key) + '">' + IC.edit + 'عدّل وأعد الإرسال</button></div>';
    var date = x.date ? R.dateLong(R.isoTime(x.date)) : '';
    var v = R.value(x);
    return R.head({ title: x.id || x.no || R.typeName(x), back: true }) + '<main class="view ' + (foot ? 'form-view' : 'flush') + ' paper">' + hero +
      '<div class="pad14">' +
      '<div class="dmeta">' + R.chip(x.status) + '<span>' + R.typeName(x) + (date ? ' — ' + esc(date) : '') + '</span>' + (x.no && x.id ? '<span class="ltr faint">' + esc(x.no) + '</span>' : '') + '</div>' +
      '<h2 class="dtitle">' + esc(heading(x)) + '</h2>' + (v != null ? '<div class="dval' + (x.type === 'cash' && x.dir === 'in' ? ' green' : '') + '">' + money(v) + '</div>' : '') + fields(x) + (x.type === 'ipc' && x.status === 'مسجَّل' && R.ipc ? '<div style="margin-top:12px">' + R.ipc.preview(x) + '</div>' : '') +
      (x.notes ? '<div class="fh" style="margin-top:8px;font-size:12.5px">ملاحظات: ' + esc(x.notes) + '</div>' : '') +
      '<div style="margin-top:12px">' + (x.status === 'مسجَّل' ? warnings(x).map(alertHtml).join('') : '') + sheetBox + rejBox + '</div>' +
      (decide ? editBox(x) : '') + who + tl + '</div></main>' + (foot || R.nav(''));
  }

  /* ---------- الرفض ---------- */
  function viewReject(r) {
    var x = R.byKey(r.sub);
    if (!x || !canDecide(x)) return viewDoc(r);
    if (rej.key !== x.key) rej = { reason: '', note: '', key: x.key, err: '' };
    var v = R.value(x);
    var summary = '<div class="card" style="display:flex;gap:10px;align-items:center;padding:10px">' + thumb(x) +
      '<span class="rm"><span class="rt">' + esc(R.title(x)) + '</span><span class="rs">' + esc(R.sub(x)) + '</span>' + (v != null ? '<span class="amt">' + money(v) + '</span>' : '') + '</span></div>';
    return R.head({ title: 'رفض ' + (x.no || ''), back: true, noSync: true }) + '<main class="view form-view"><div class="form">' + summary + '<div style="height:14px"></div>' +
      '<div class="fld" id="w-reason"><div class="fl" id="l-reason">سبب الرفض<span class="rq" aria-hidden="true">*</span></div><div class="seg g2" role="radiogroup" aria-labelledby="l-reason">' + (x.type === 'tk' ? TK_REASONS : REASONS).map(function (t) {
        return '<button type="button" role="radio" aria-checked="' + (rej.reason === t) + '" class="' + (rej.reason === t ? 'on' : '') + '" data-act="rej-reason" data-v="' + esc(t) + '">' + esc(t) + '</button>';
      }).join('') + '</div>' + (rej.err === 'reason' ? '<div class="fe">' + IC.alert + 'اختار سبب الرفض</div>' : '') + '</div>' +
      '<div class="fld"><label class="fl" for="rej-note">ملاحظة للمُدخِل' + (rej.reason === 'أخرى' ? '<span class="rq" aria-hidden="true">*</span>' : '') + '</label><div class="fb tall' + (rej.err === 'note' ? ' err' : '') + '"><textarea id="rej-note" rows="3" placeholder="اكتب المطلوب تعديله بالظبط">' + esc(rej.note) + '</textarea></div>' +
      '<div class="fh">بتوصل زي ما هي، والمستند يرجع له يعدّله ويعيد إرساله. المرفوض عمره ما بيوصل لملف المشروع.</div>' + (rej.err === 'note' ? '<div class="fe">' + IC.alert + 'مع «أخرى» اكتب السبب في الملاحظة</div>' : '') + '</div></div></main>' +
      '<div class="fbar"><button class="btn dngf" data-act="rej-confirm" data-key="' + esc(x.key) + '">' + IC.x + 'رفض المستند</button><button class="btn out fit" data-act="back">رجوع</button></div>';
  }

  /* ---------- القرارات ---------- */
  function fail(res) {
    R.toast(res && res.error === 'offline' ? 'القرار محتاج نت. جرّب أول ما النت يرجع.' : 'القرار ما اتسجّلش' + (res && (res.message || res.error) ? ': ' + (res.message || res.error) : '') + '.');
  }
  function doApprove(x, fromList) {
    var edits = null;
    if (!fromList && (x.type === 'qs' || x.type === 'sq')) {
      var q = String(ed.key === x.key ? ed.approvedQty : '').trim();
      if (q !== '' && !(Number(q) >= 0)) return R.toast('الكمية المعتمدة لازم رقم.');
      if (q !== '' && Number(q) !== Number(x.qty)) edits = { approvedQty: Number(q) };
    }
    if (x.type === 'ir') {
      if (!ed.result || ed.key !== x.key) { if (fromList) return R.go('doc/' + encodeURIComponent(x.key)); return R.toast('اختار نتيجة الفحص الأول.'); }
      edits = { result: ed.result, replyDate: R.today() };
    }
    var sheet = R.SHEET[x.type];
    var text = (edits && edits.approvedQty != null ? 'بكمية معتمدة ' + qn(edits.approvedQty) + ' بدل ' + qn(x.qty) + '. ' : '') +
      (R.LOG_ONLY.indexOf(x.type) >= 0 ? 'هيتعتمد ويتسجّل في «72 سجل التطبيق»' + (x.type === 'pr' ? '، والمحاسب يقدر يصرف عليه.' : '.') :
        x.type === 'pt' ? 'هيتضاف في «12 الأطراف» بالملف الرئيسي برقم جديد.' : 'هيتكتب في «' + sheet + '» في ملف المشروع وياخد رقمه من الشيت، ويتقفل.');
    if (x.type === 'ipc') text = /^[SP]/.test(x.contract) ? 'هيتسجل معتمد في «33 سجل مستخلصات الباطن» برقم جديد، والحصر بتاعه هيتعلّم برقمه.' : 'هيتسجل في «30 سجل المستخلصات» برقم جديد وحالته «مقدَّم»، والحصر بتاعه هيتعلّم برقمه. اعتماد العميل بتسجله بعدين من شاشة المستخلصات.';
    if (x.type === 'tk') text = 'هتتقفل وتوصل إشعار لـ' + (x.byName || 'اللي كلّفك') + ' إنها خلصت.';
    R.confirmBox({ title: (x.type === 'tk' ? 'خلصت ' : 'اعتماد ') + (x.no || '') + '؟', text: text, ok: x.type === 'tk' ? 'أيوه خلصت' : 'اعتماد وترحيل', onOk: function () {
      if (busy) return; busy = true;
      R.toast('بنكتب في ملف المشروع…');
      R.decide(x, 'approve', { edits: edits }).then(function (res) {
        busy = false;
        if (!res || !res.ok) return fail(res);
        R.toast(x.type === 'tk' ? 'اتقفلت المهمة.' : x.id ? 'اتعتمد ورُحِّل برقم ' + x.id + '.' : 'اتعتمد.');
        if (fromList) R.render(true); else R.backTo('inbox');
      });
    } });
  }
  R.views.inbox = viewInbox;
  R.views.doc = viewDoc;
  R.views.reject = viewReject;
  R.acts['inbox-tab'] = function (b) { S.tab.inbox = b.getAttribute('data-t'); R.render(); };
  R.acts.quick = function (b) { var x = R.byKey(b.getAttribute('data-key')); if (x) doApprove(x, true); };
  R.acts.approve = function (b) { var x = R.byKey(b.getAttribute('data-key')); if (x) doApprove(x, false); };
  R.acts.reject = function (b) { R.go('reject/' + encodeURIComponent(b.getAttribute('data-key'))); };
  R.acts['ed-res'] = function (b) { ed.result = b.getAttribute('data-v'); R.render(true); };
  R.acts['rej-reason'] = function (b) {
    var n = document.getElementById('rej-note'); if (n) rej.note = n.value;
    rej.reason = b.getAttribute('data-v'); rej.err = ''; R.render(true);
    if (rej.reason === 'أخرى') { var t = document.getElementById('rej-note'); if (t) t.focus(); }
  };
  R.acts['rej-confirm'] = function (b) {
    var x = R.byKey(b.getAttribute('data-key')); if (!x) return;
    var n = document.getElementById('rej-note'); rej.note = n ? n.value.trim() : String(rej.note || '').trim();
    if (!rej.reason) { rej.err = 'reason'; return R.render(true); }
    if (rej.reason === 'أخرى' && !rej.note) { rej.err = 'note'; R.render(true); var t = document.getElementById('rej-note'); if (t) t.focus(); return; }
    R.confirmBox({ title: 'رفض ' + (x.no || '') + '؟', text: 'يرجع لـ' + (x.byName || 'المُدخِل') + ' بالسبب «' + rej.reason + '»' + (rej.note ? ' والملاحظة' : '') + ' عشان يعدّله ويعيد إرساله.', ok: 'رفض المستند', okCls: 'dngf', onOk: function () {
      if (busy) return; busy = true;
      R.decide(x, 'reject', { reason: rej.reason, note: rej.note }).then(function (res) {
        busy = false;
        if (!res || !res.ok) return fail(res);
        R.toast('اترفض ' + (x.no || '') + '، ووصل السبب لـ' + (x.byName || 'المُدخِل') + '.');
        rej = { reason: '', note: '', key: '', err: '' };
        R.backTo('inbox');
      });
    } });
  };
  R.acts.zoom = function (b) {
    var el = document.getElementById('sheet'); el.className = 'sheet center'; el.hidden = false;
    el.innerHTML = '<div class="zoomwrap"><div class="zoom" data-photo="' + esc(b.getAttribute('data-ref')) + '" data-kind="' + esc(b.getAttribute('data-kind')) + '"></div>' +
      '<button class="btn out wide" style="margin-top:10px" data-act="sheet-close">إغلاق</button></div>';
    R.fillPhotos(el);
  };
  R.inputs.push(function (e) {
    if (e.target.id === 'rej-note') { rej.note = e.target.value; if (rej.err === 'note' && rej.note.trim()) rej.err = ''; return true; }
    if (e.target.id === 'ed-qty') { var v = e.target.value.replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[^\d.]/g, ''); if (v !== e.target.value) e.target.value = v; ed.approvedQty = v; return true; }
    return false;
  });
});
