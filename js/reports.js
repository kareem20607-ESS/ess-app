/* 6.4 التقارير والطباعة: تقرير المشروع، والنماذج المطبوعة 70–81 من الشيت (سند، محضر حصر، طلب فحص، تقرير يومي…)، ونسخة Excel من ملف المشروع.
   الـ PDF بيطلع من نفس صفحات الطباعة اللي في الشيت بهوية ESS، فالشكل واحد سواء اتطبع من التطبيق أو من الشيت. */
(window.ESS_EXT = window.ESS_EXT || []).push(function (R) {
  'use strict';
  var S = R.S, IC = R.IC, esc = R.esc, num = R.num;
  var L = {}, loading = {}, busy = false;
  var GROUPS = [['project', 'تقارير المشروع', 'pie'], ['fin', 'المالية والمستخلصات', 'money'], ['site', 'الموقع والجودة', 'clipcheck'], ['supply', 'التوريدات', 'truck']];
  var ICONS = { '00 لوحة المشروع': 'pie', '47 موقف المشروع': 'stamp', '70 سند مطبوع': 'receipt', '75 محضر حصر': 'ruler', '76 عرض سعر بالمقايسة': 'list', '81 شهادة إتمام': 'check',
    '73 طلب فحص': 'clipcheck', '78 تقرير يومى': 'cal', '71 أمر تغيير': 'edit', '79 مراسلة': 'chat', '80 محضر اجتماع': 'users', '72 طلب توريد': 'truck', '74 إذن استلام': 'boxout', '77 مقارنة عروض': 'scale' };

  function key() { return 'ess_prn_' + S.project; }
  function data() { if (L[S.project]) return L[S.project]; var c = R.load(key()); if (c && c.project === S.project) return (L[S.project] = c); return null; }
  function load(force) {
    var p = S.project; if (!p) return Promise.resolve(null);
    var have = L[p]; if (!force && have && Date.now() - have.at < 10 * 60e3) return Promise.resolve(have);
    if (loading[p]) return loading[p];
    var done = function (d) { loading[p] = null; if (d && d.ok) { L[p] = d; R.store('ess_prn_' + p, d); if (S.project === p) setTimeout(function () { R.render(true); }, 0); } return d; };
    if (!R.LIVE) return Promise.resolve(done(demo()));
    if (navigator.onLine === false || !R.tokenFresh()) return Promise.resolve(have || null);
    return (loading[p] = R.post(R.CFG.API_URL, { action: 'printList', idToken: S.token, project: p }, 60000).then(done, function () { loading[p] = null; return null; }));
  }
  function download(b64, name, mime) {
    var bl = R.papers ? R.papers.b64ToBlob(b64, mime) : new Blob([Uint8Array.from(atob(b64), function (c) { return c.charCodeAt(0); })], { type: mime });
    var u = URL.createObjectURL(bl), a = document.createElement('a');
    a.href = u; a.download = name; a.target = '_blank'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
  }
  function print(sheet, id, page, btn) {
    if (busy) return R.toast('فيه ملف بيتجهز… استنى ثواني.');
    if (!R.LIVE) return demoPrint(sheet, id);
    if (navigator.onLine === false) return R.toast('الطباعة محتاجة نت.');
    busy = true; R.toast('بنجهّز الـ PDF من الشيت…');
    if (btn) btn.classList.add('busy');
    R.post(R.CFG.API_URL, { action: 'printPdf', idToken: S.token, project: S.project, sheet: sheet, id: id || '', page: page || 1 }, 120000).then(function (r) {
      busy = false; if (btn) btn.classList.remove('busy');
      if (!r || !r.ok) return R.toast((r && r.message) || 'الـ PDF ما وصلش. جرّب تاني.');
      download(r.data, r.name, 'application/pdf');
      if (r.pages > 1) pagePick(sheet, id, r.pages, r.page);
    });
  }
  function pagePick(sheet, id, pages, done) {
    var items = []; for (var i = 1; i <= pages; i++) if (i !== done) items.push({ v: String(i), name: 'الصفحة ' + i + ' من ' + pages });
    R.openSheet({ title: 'النموذج ' + pages + ' صفحات — نزّلت صفحة ' + done, search: false, items: items, onPick: function (v) { print(sheet, id, Number(v)); } });
  }
  function pickId(f) {
    if (f.single) return print(f.sheet, '', 1);
    if (!f.ids.length) return R.toast('مفيش ولا رقم متسجل في السجل بتاع النموذج ده لسه.');
    R.openSheet({ title: f.n, ph: 'ابحث بالرقم', items: f.ids.map(function (x) { return { v: x[0], code: x[0], name: x[1] || f.n }; }), onPick: function (v) { print(f.sheet, v, 1); } });
  }
  function xlsx(btn) {
    if (!R.LIVE) return R.toast('في التجربة مفيش ملف مشروع حقيقي.');
    if (busy) return; busy = true; btn.classList.add('busy'); R.toast('بنجهّز نسخة Excel من ملف المشروع… ممكن تاخد دقيقة.');
    R.post(R.CFG.API_URL, { action: 'exportXlsx', idToken: S.token, project: S.project }, 180000).then(function (r) {
      busy = false; btn.classList.remove('busy');
      if (!r || !r.ok) return R.toast((r && r.message) || 'الملف ما وصلش.');
      download(r.data, r.name, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    });
  }
  function view() {
    var role = R.role();
    if (role === 'client') return R.head({ title: 'التقارير والطباعة', back: true, pbar: true }) + '<main class="view"><div class="empty"><b>الشاشة دي للفريق</b>كشف حسابك ومستخلصاتك من الرئيسية.</div></main>' + R.nav('');
    var d = data(); if (!d || Date.now() - d.at > 10 * 60e3) load();
    var office = ['pm', 'acc', 'owner', 'admin'].indexOf(role) >= 0;
    var quick = office ? '<div class="sect">من التطبيق</div><div class="list boxed">' +
      '<button class="row" data-act="go" data-to="statement">' + R.lead('receipt', 'ink') + '<span class="rm"><span class="rt">كشف حساب طرف</span><span class="rs">عميل أو مقاول أو شريك — طباعة وواتساب</span></span>' + IC.next + '</button>' +
      '<button class="row" data-act="go" data-to="ipcs">' + R.lead('stmt', 'ink') + '<span class="rm"><span class="rt">المستخلص</span><span class="rs">PDF من «31 المستخلص» و«34 مستخلص الباطن»</span></span>' + IC.next + '</button>' +
      '<button class="row" data-act="go" data-to="subaccts">' + R.lead('hat', 'ink') + '<span class="rm"><span class="rt">حسابات المقاولين</span><span class="rs">كشف حساب كل مقاول باطن</span></span>' + IC.next + '</button></div>' : '';
    var body;
    if (!d) body = '<div class="card pad empty-lite">' + IC.clock + '<b>بنجيب قائمة النماذج…</b><span>من صفحات الطباعة 70–81 في ملف المشروع.' + (navigator.onLine === false ? ' محتاجة نت.' : '') + '</span></div>';
    else body = GROUPS.map(function (g) {
      var fs = d.forms.filter(function (f) { return f.g === g[0]; }); if (!fs.length) return '';
      return '<div class="sect">' + g[1] + '</div><div class="list boxed">' + fs.map(function (f) {
        var n = f.ids.length;
        return '<button class="row prn" data-act="rep-pick" data-s="' + esc(f.sheet) + '"' + (!f.single && !n ? ' disabled' : '') + '>' + R.lead(ICONS[f.sheet] || 'stmt', f.single || n ? 'ink' : 'gray') +
          '<span class="rm"><span class="rt">' + esc(f.n) + '</span><span class="rs">«' + esc(f.sheet) + '»' + (f.single ? ' — الصفحة كلها' : n ? ' — ' + n + ' متسجل، آخرهم ' + esc(f.ids[0][0]) : ' — لسه مفيش ولا واحد متسجل') + '</span></span>' +
          '<span class="re">' + IC.download + '</span></button>';
      }).join('') + '</div>';
    }).join('');
    var exp = office ? '<div class="sect">تصدير</div><div class="list boxed"><button class="row prn" data-act="rep-xlsx">' + R.lead('grid', 'green') + '<span class="rm"><span class="rt">ملف المشروع Excel</span><span class="rs">نسخة من كل صفحات ملف المشروع بالقيم والتنسيق</span></span><span class="re">' + IC.download + '</span></button></div>' : '';
    return R.head({ title: 'التقارير والطباعة', back: true, pbar: true }) + '<main class="view">' + quick + body + exp +
      '<p class="hint">الـ PDF بيطلع من نفس صفحات الطباعة اللي في الشيت (A4 بالتوقيعات وهوية ESS). النماذج الطويلة بتتطبع صفحة صفحة.' + (d && R.LIVE ? ' آخر تحديث للقائمة ' + esc(R.when(d.at)) + ' — <button class="lnk" data-act="rep-reload">حدّث</button>' : '') + '</p></main>' + R.nav('');
  }

  /* ---------- التجربة ---------- */
  function demo() {
    var docs = function (t) { return R.docs(function (x) { return x.type === t && x.id; }).map(function (x) { return [x.id, R.title(x).split(' — ').slice(1).join(' — ')]; }); };
    return { ok: true, at: Date.now(), project: S.project, forms: [
      { sheet: '00 لوحة المشروع', n: 'لوحة المشروع', g: 'project', ids: [], single: true }, { sheet: '47 موقف المشروع', n: 'موقف المشروع — ورقة الإدارة', g: 'project', ids: [], single: true },
      { sheet: '70 سند مطبوع', n: 'سند قبض / صرف', g: 'fin', ids: docs('cash') }, { sheet: '75 محضر حصر', n: 'محضر حصر أعمال', g: 'fin', ids: [['C1-01', 'C1 • جارى']] },
      { sheet: '81 شهادة إتمام', n: 'شهادة إتمام / إفراج', g: 'fin', ids: [] },
      { sheet: '73 طلب فحص', n: 'طلب فحص (IR)', g: 'site', ids: docs('ir') }, { sheet: '78 تقرير يومى', n: 'تقرير موقع يومى', g: 'site', ids: docs('dr') }, { sheet: '71 أمر تغيير', n: 'أمر تغيير', g: 'site', ids: docs('co') },
      { sheet: '79 مراسلة', n: 'مراسلة (RFI / NCR / خطاب)', g: 'site', ids: docs('nc') }, { sheet: '74 إذن استلام', n: 'إذن استلام خامات', g: 'supply', ids: docs('mt') }
    ].filter(function (f) { return R.role() !== 'site' || ['site', 'supply'].indexOf(f.g) >= 0; }) };
  }
  function demoPrint(sheet, id) {
    var p = R.project(), f = (data().forms || []).filter(function (x) { return x.sheet === sheet; })[0] || { n: sheet };
    var html = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>' + esc(f.n) + '</title><style>body{font-family:Cairo,Tahoma,sans-serif;margin:28px;color:#111}.bar{background:#151515;color:#C9A227;padding:10px 14px;border-radius:8px;margin-bottom:14px}h1{font-size:20px}</style></head><body>' +
      '<div class="bar"><b>ESS — Egypt Smart Solution</b></div><h1>' + esc(f.n) + (id ? ' — ' + esc(id) : '') + '</h1><p>' + esc(p.code + ' — ' + (p.name || '')) + '</p>' +
      '<p style="color:#777;font-size:12px">نسخة تجربة. في التشغيل الـ PDF بيطلع من «' + esc(sheet) + '» في ملف المشروع بنفس شكل الشيت.</p></body></html>';
    var fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;width:0;height:0;border:0'; document.body.appendChild(fr);
    fr.contentDocument.open(); fr.contentDocument.write(html); fr.contentDocument.close();
    setTimeout(function () { try { fr.contentWindow.print(); } catch (e) { } setTimeout(function () { fr.remove(); }, 2000); }, 300);
  }

  R.views.reports = view;
  R.acts['rep-pick'] = function (b) { var d = data(); if (!d) return; var f = d.forms.filter(function (x) { return x.sheet === b.getAttribute('data-s'); })[0]; if (f) pickId(f); };
  R.acts['rep-xlsx'] = function (b) { xlsx(b); };
  R.acts['rep-reload'] = function () { load(true); };
  R.printForm = print;
});
