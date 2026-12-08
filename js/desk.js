/* المرحلة 4: نفس التطبيق على شاشة المكتب (أعرض من 1100 بكسل).
   قائمة جانبية ثابتة بدل الشريط السفلي، والمحتوى أعرض، والاعتماد وكل المستندات جدول ومعاينة جنب بعض،
   واللوحات المعتمدة جدول كامل بمعاينة ورفع بالجملة (الرقم والمراجعة بيتقروا من اسم الملف، زي A-301_Rev3.pdf). */
(window.ESS_EXT = window.ESS_EXT || []).push(function (R) {
  'use strict';
  var S = R.S, IC = R.IC, esc = R.esc;
  var W = 1100, D = { sel: {}, dsel: '', bulk: [], up: false };
  function wide() { return window.innerWidth >= W; }
  function apply() { document.body.classList.toggle('wide', wide()); }
  apply();
  var rt = null;
  window.addEventListener('resize', function () { var was = document.body.classList.contains('wide'); apply(); if (was !== wide()) { clearTimeout(rt); rt = setTimeout(function () { R.render(true); }, 120); } });
  function cur() { return decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/'); }

  /* ---------- القائمة الجانبية ---------- */
  var GROUPS = [
    ['الأساسي', /^(home|inbox|dash|portfolio|alerts|notif|mine)$/],
    ['أوراق المشروع', /^(papers|reports)/],
    ['تسجيل جديد', /^new\//],
    ['المالية', /^(treasury|subaccts|statement|partners|ipcs|parties|log)$/],
    ['المتابعة الهندسية', /^(margins|evm|materials|productivity|subs|quality|issues)$/],
    ['الإعدادات', /^(users|me|all|prefs)$/]
  ];
  function side() {
    var r = R.ROLES[S.role]; if (!r) return '';
    var items = [['home', 'الرئيسية', 'home']], seen = { home: 1 };
    r.nav.concat(r.more || []).forEach(function (t) { if (!seen[t[0]]) { seen[t[0]] = 1; items.push(t); } });
    items.push(['all', 'كل الشاشات', 'grid']);
    var h = cur().join('/') || 'home', inbox = R.inboxDocs().length;
    var on = function (to) { return h === to || (to !== 'home' && h.indexOf(to + '/') === 0 && !items.some(function (x) { return x[0] !== to && x[0].length > to.length && h.indexOf(x[0]) === 0; })); };
    var used = {}, html = GROUPS.map(function (g) {
      var l = items.filter(function (t) { return !used[t[0]] && g[1].test(t[0]); }); l.forEach(function (t) { used[t[0]] = 1; });
      if (!l.length) return '';
      return '<div class="sd-g">' + g[0] + '</div>' + l.map(function (t) {
        var badge = t[0] === 'inbox' && inbox ? '<i class="dotc">' + inbox + '</i>' : '';
        return '<button class="sd-i' + (on(t[0]) ? ' on' : '') + '" data-act="nav" data-to="' + t[0] + '"' + (on(t[0]) ? ' aria-current="page"' : '') + '>' + IC[t[2]] + '<span>' + esc(t[1]) + '</span>' + badge + '</button>';
      }).join('');
    }).join('');
    var rest = items.filter(function (t) { return !used[t[0]]; });
    if (rest.length) html += '<div class="sd-g">شاشات تانية</div>' + rest.map(function (t) { return '<button class="sd-i" data-act="nav" data-to="' + t[0] + '">' + IC[t[2]] + '<span>' + esc(t[1]) + '</span></button>'; }).join('');
    var u = R.me();
    return '<aside class="side" aria-label="القائمة"><div class="sd-h">' + IC.mark + '<div><b>تطبيق ESS</b><small>' + esc(u.name) + ' — ' + esc(R.ROLES[S.role].n) + '</small></div></div>' +
      '<nav class="sd-l">' + html + '</nav><div class="sd-f"><button class="sd-i" data-act="sync">' + IC.sync + '<span>مزامنة</span></button>' +
      (R.LIVE ? '<button class="sd-i" data-act="signout">' + IC.out + '<span>خروج</span></button>' : '<button class="sd-i" data-act="menu">' + IC.users + '<span>تجربة الأدوار</span></button>') + '</div></aside>';
  }

  /* ---------- الاعتماد وكل المستندات: جدول ومعاينة ---------- */
  function splitDocs(name, html) {
    var a = html.indexOf('<main'), b = html.lastIndexOf('</main>'); if (a < 0 || b < 0) return html;
    var open = html.indexOf('>', a) + 1, inner = html.slice(open, b);
    var keys = []; inner.replace(/data-act="doc" data-key="([^"]+)"/g, function (_, k) { keys.push(k); return _; });
    var k = D.sel[name]; if (!k || keys.indexOf(k) < 0) k = keys[0];
    var pane = '<div class="dk-empty">' + IC.list + '<b>اختار مستند من القائمة</b><span>المعاينة والاعتماد بيظهروا هنا.</span></div>';
    if (k) {
      var dh = R.views.doc({ name: 'doc', sub: k }), da = dh.indexOf('<main'), db = dh.lastIndexOf('</main>');
      var dinner = da >= 0 ? dh.slice(dh.indexOf('>', da) + 1, db) : '', tail = db >= 0 ? dh.slice(db + 7) : '';
      var acts = /^<div class="fbar">/.test(tail) ? tail.replace(/^<div class="fbar">/, '<div class="dk-acts">') : '';
      pane = '<div class="paper dk-doc">' + dinner + '</div>' + acts;
      inner = inner.split('data-act="doc" data-key="' + k + '"').join('data-act="doc" data-key="' + k + '" aria-current="true"');
    }
    return html.slice(0, a) + '<main class="view dk-view"><div class="dk-split"><section class="dk-list">' + inner + '</section><aside class="dk-pane" aria-label="معاينة المستند">' + pane + '</aside></div></main>' + html.slice(b + 7);
  }
  ['inbox', 'log'].forEach(function (n) {
    var orig = R.views[n]; if (!orig) return;
    R.views[n] = function (r) { var h = orig(r); return wide() ? splitDocs(n, h) : h; };
  });
  document.addEventListener('click', function (e) {
    if (!wide()) return;
    var b = e.target.closest && e.target.closest('[data-act="doc"]'); if (!b) return;
    var c = cur()[0]; if (c !== 'inbox' && c !== 'log') return;
    if (!b.closest('.dk-list')) return;
    e.stopPropagation(); e.preventDefault();
    D.sel[c] = b.getAttribute('data-key'); R.render(true);
    var p = document.querySelector('.dk-pane'); if (p) p.scrollTop = 0;
  }, true);
  /* بعد القرار من المعاينة: نفضل في نفس الشاشة */
  var backTo = R.backTo;
  R.backTo = function (h) { var c = cur()[0]; if (wide() && (c === 'inbox' || c === 'log') && h === 'inbox') { D.sel[c] = ''; return R.render(true); } return backTo(h); };
  R.on.decided = (R.on.decided || []).concat([function () { var c = cur()[0]; if (wide() && (c === 'inbox' || c === 'log')) setTimeout(function () { R.render(true); }, 0); }]);

  /* ---------- اللوحات المعتمدة على الكمبيوتر ---------- */
  var P = function () { return R.papers; };
  function dwgDesk(orig) {
    var a = orig.indexOf('<main'), b = orig.lastIndexOf('</main>');
    if (a < 0 || !R.papers || !R.papers.pap()) return orig;
    var sets = P().drawingSets(), V = P().V, slash = P().slash;
    var live = sets.filter(function (s) { return s.live; }), cats = {};
    live.forEach(function (s) { cats[s.cat] = (cats[s.cat] || 0) + 1; });
    var shown = sets.filter(function (s) { return (s.live || V.old) && (V.flt === 'all' || s.cat === V.flt); });
    var selSet = shown.filter(function (s) { return s.cur.code === D.dsel || s.revs.some(function (x) { return x.code === D.dsel; }); })[0] || shown[0];
    var sel = selSet ? (selSet.revs.filter(function (x) { return x.code === D.dsel; })[0] || selSet.cur) : null;
    var canUp = P().canUp('dwg');
    var bar = '<div class="dk-bar"><h2>اللوحات المعتمدة <small>' + live.length + ' سارية</small></h2>' +
      '<div class="chips flat">' + ['all'].concat(Object.keys(cats)).map(function (c) { return '<button type="button" class="' + (V.flt === c ? 'on' : '') + '" data-act="pap-flt" data-v="' + esc(c) + '">' + (c === 'all' ? 'كل التخصصات' : esc(c) + ' ' + cats[c]) + '</button>'; }).join('') + '</div>' +
      '<label class="chk sm"><input type="checkbox" data-act="pap-old"' + (V.old ? ' checked' : '') + '><span>المراجعات القديمة</span></label>' +
      (canUp ? '<label class="btn sm" for="dk-files">' + IC.upload + 'رفع لوحات</label><input class="file-in" type="file" id="dk-files" accept="application/pdf" multiple>' : '') + '</div>';
    var rows = shown.map(function (s) {
      var list = V.old ? s.revs : [s.cur];
      return list.map(function (x, i) {
        var isCur = i === 0 && s.live, st = !isCur ? (i === 0 ? 'ملغاة' : 'مستبدلة') : (x.upAt && (R.isoTime(x.upAt) > Date.now() - 7 * 864e5) ? 'جديد' : x.status);
        return '<tr data-act="dk-dsel" data-code="' + esc(x.code) + '" class="' + (sel && sel.code === x.code ? 'on' : '') + (isCur ? '' : ' old') + '"' + (sel && sel.code === x.code ? ' aria-selected="true"' : '') + ' tabindex="0"><td class="ltr b">' + esc(x.ref) + '</td><td>' + esc(x.title) + '</td><td>' + esc(x.cat) + '</td><td class="ltr">Rev ' + (x.rev || 0) + '</td><td class="ltr">' + slash(x.date) + '</td><td>' + P().chipSt(st) + '</td></tr>';
      }).join('');
    }).join('');
    var table = '<div class="card dk-tbl"><table><thead><tr><th>الرقم</th><th>العنوان</th><th>التخصص</th><th>المراجعة</th><th>الاعتماد</th><th>الحالة</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="6" class="empty-td">لسه مفيش لوحات. ' + (canUp ? 'اسحب ملفات PDF هنا.' : '') + '</td></tr>') + '</tbody></table></div>';
    var drop = canUp ? '<label class="dk-drop" for="dk-files" id="dk-drop">' + IC.upload + '<span>اسحب ملفات PDF هنا — الرقم والمراجعة بيتقروا من اسم الملف، زى <b class="ltr">A-301_Rev3.pdf</b></span></label>' : '';
    var bulk = D.bulk.length ? bulkBox() : '';
    var pane = sel ? '<div class="card dk-prev"><h3><span class="ltr">' + esc(sel.ref) + '</span> • ' + esc(sel.title) + '</h3><div class="dk-thumb" id="dk-thumb" data-code="' + esc(sel.code) + '"></div>' +
      '<div class="kv-r"><span>المراجعة</span><b class="ltr">Rev ' + (sel.rev || 0) + ' • ' + slash(sel.date) + '</b></div>' + (sel.by ? '<div class="kv-r"><span>اعتمدها</span><b>' + esc(sel.by) + '</b></div>' : '') +
      (sel.scale ? '<div class="kv-r"><span>المقياس</span><b class="ltr">' + esc(sel.scale) + '</b></div>' : '') +
      (selSet && selSet.revs.length > 1 ? '<div class="kv-r"><span>المراجعات</span><b class="ltr">' + selSet.revs.map(function (x) { return 'Rev ' + (x.rev || 0); }).join('، ') + '</b></div>' : '') +
      '<div class="kv-r"><span>رفعها</span><b>' + esc(sel.upBy || '—') + '</b></div>' +
      '<div class="dk-pa"><button class="btn sm out" data-act="go" data-to="papers/view/' + esc(sel.code) + '">' + IC.eye + 'افتح</button><button class="btn sm out" data-act="pap-share" data-code="' + esc(sel.code) + '">' + IC.download + 'تحميل</button>' +
      (canUp && selSet && selSet.cur.code === sel.code ? '<button class="btn sm gold" data-act="pap-rev" data-code="' + esc(sel.code) + '">' + IC.plus + 'مراجعة جديدة</button>' : '') + '</div></div>' : '<div class="dk-empty">' + IC.layers + '<b>مفيش لوحات</b></div>';
    return orig.slice(0, a) + '<main class="view dk-view"><div class="dk-split dwg"><section class="dk-list">' + bar + table + drop + bulk + '</section><aside class="dk-pane">' + pane + '</aside></div></main>' + orig.slice(b + 7);
  }
  function thumb() {
    var el = document.getElementById('dk-thumb'); if (!el || !R.papers) return;
    var x = R.papers.byCode(el.getAttribute('data-code')); if (!x) return;
    var code = x.code;
    R.papers.getFile(x).then(function (b) {
      if (!document.getElementById('dk-thumb') || el.getAttribute('data-code') !== code) return;
      if (!b) { el.innerHTML = R.LIVE ? '<div class="dk-empty sm">' + IC.offline + '<span>المعاينة محتاجة نت</span></div>' : R.papers.drawingArt(x); return; }
      if (/^image\//.test(b.type)) { el.innerHTML = '<img alt="" src="' + URL.createObjectURL(b) + '">'; return; }
      R.papers.loadPdfJs().then(function (lib) { return b.arrayBuffer().then(function (buf) { return lib.getDocument({ data: new Uint8Array(buf) }).promise; }); }).then(function (doc) { return doc.getPage(1); }).then(function (pg) {
        var v0 = pg.getViewport({ scale: 1 }), w = el.clientWidth || 320, vp = pg.getViewport({ scale: (w / v0.width) * 2 });
        var c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; c.style.width = '100%';
        el.innerHTML = ''; el.appendChild(c); return pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      }).catch(function () { el.innerHTML = '<div class="dk-empty sm">' + IC.alert + '<span>المعاينة ما اشتغلتش</span></div>'; });
    });
  }
  /* الرفع بالجملة */
  var CATS = ['معمارى', 'إنشائى', 'واجهات', 'كهرباء', 'صحى', 'تكييف', 'لاندسكيب', 'أخرى'];
  function addFiles(files) {
    files = Array.prototype.slice.call(files || []).filter(function (f) { return /\.pdf$/i.test(f.name) || f.type === 'application/pdf'; });
    if (!files.length) return R.toast('اختار ملفات PDF.');
    var have = P().rows('dwg');
    files.forEach(function (f) {
      var g = P().parseName(f.name) || { ref: '', rev: 0, title: f.name.replace(/\.pdf$/i, ''), cat: 'أخرى' };
      var dup = have.some(function (x) { return x.ref === g.ref && Number(x.rev) === Number(g.rev); });
      D.bulk.push({ f: f, ref: g.ref, rev: g.rev, title: g.title, cat: g.cat, st: dup ? 'dup' : f.size > 25 * 1048576 ? 'big' : '', msg: dup ? 'مرفوعة قبل كده' : f.size > 25 * 1048576 ? 'أكبر من 25 ميجا' : '' });
    });
    R.render(true);
  }
  function bulkBox() {
    return '<div class="card pad dk-bulk"><div class="acct-h">' + D.bulk.length + ' ملف جاهز للرفع<span class="s">راجع الرقم والعنوان والتخصص</span></div><table><thead><tr><th>الملف</th><th>الرقم</th><th>Rev</th><th>العنوان</th><th>التخصص</th><th></th></tr></thead><tbody>' +
      D.bulk.map(function (x, i) {
        return '<tr class="' + (x.st === 'ok' ? 'done' : x.st ? 'bad' : '') + '"><td class="ltr fn">' + esc(x.f.name) + '</td><td><input class="ltr" data-bk="' + i + '" data-f="ref" value="' + esc(x.ref) + '"></td><td><input class="ltr sm" data-bk="' + i + '" data-f="rev" inputmode="numeric" value="' + esc(x.rev) + '"></td>' +
          '<td><input data-bk="' + i + '" data-f="title" value="' + esc(x.title) + '"></td><td><select data-bk="' + i + '" data-f="cat">' + CATS.map(function (c) { return '<option' + (c === x.cat ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></td>' +
          '<td>' + (x.st === 'ok' ? '<span class="chip c-ok">اترفعت</span>' : x.st === 'up' ? '<span class="chip c-reg">بترفع…</span>' : x.msg ? '<span class="chip c-rej">' + esc(x.msg) + '</span>' : '<button class="lnk red" data-act="dk-bdel" data-i="' + i + '">' + IC.x + '</button>') + '</td></tr>';
      }).join('') + '</tbody></table><div class="dk-bf"><label>تاريخ الاعتماد <input type="date" id="dk-bdate" value="' + esc(D.bdate || R.today()) + '" max="' + R.today() + '"></label>' +
      '<label>الحالة <select id="dk-bst"><option>للتنفيذ</option><option>بملاحظات</option><option>للعلم</option></select></label>' +
      '<button class="btn sm" data-act="dk-bgo"' + (D.up ? ' disabled' : '') + '>' + IC.upload + (D.up ? 'بنرفع…' : 'ارفع الكل') + '</button><button class="btn sm out" data-act="dk-bclr"' + (D.up ? ' disabled' : '') + '>مسح القائمة</button></div></div>';
  }
  function bulkGo() {
    var date = (document.getElementById('dk-bdate') || {}).value || R.today(), st = (document.getElementById('dk-bst') || {}).value || 'للتنفيذ';
    D.bdate = date;
    var todo = D.bulk.filter(function (x) { return !x.st; });
    if (!todo.length) return R.toast('مفيش ملفات جاهزة.');
    if (todo.some(function (x) { return !x.ref || !x.title; })) return R.toast('كل ملف محتاج رقم وعنوان.');
    if (R.LIVE && navigator.onLine === false) return R.toast('الرفع محتاج نت.');
    D.up = true; var i = 0, ok = 0;
    (function next() {
      if (i >= todo.length) { D.up = false; R.toast('اترفعت ' + ok + ' من ' + todo.length + ' لوحة.'); if (R.LIVE) R.papers.load(true); return R.render(true); }
      var x = todo[i++]; x.st = 'up'; R.render(true);
      x.f.arrayBuffer().then(function (buf) {
        var b64 = R.papers.bytesToB64(new Uint8Array(buf));
        var paper = { kind: 'dwg', cat: x.cat, ref: String(x.ref).toUpperCase(), title: x.title, rev: Number(x.rev) || 0, date: date, status: st };
        if (!R.LIVE) {
          var d = R.papers.pap(), n = (d.rows || []).reduce(function (m, y) { return Math.max(m, Number(String(y.code).split('-')[1]) || 0); }, 0) + 1;
          var row = JSON.parse(JSON.stringify(paper)); row.code = 'PAP-' + ('00' + n).slice(-3); row.upAt = R.today(); row.upBy = R.me().name;
          d.rows.push(row); R.papers.store(); R.store('ess_demo_pap_' + S.project, d.rows);
          return R.blob.put('pap:' + S.project + ':' + row.code, R.papers.b64ToBlob(b64)).then(function () { x.st = 'ok'; ok++; next(); });
        }
        return R.post(R.CFG.WRITE_URL, { action: 'paperAdd', idToken: S.token, project: S.project, paper: paper, file: { name: x.f.name, data: 'data:application/pdf;base64,' + b64 } }, 300000).then(function (r) {
          if (r && r.ok) { x.st = 'ok'; ok++; var d = R.papers.pap(); if (d && r.paper) { d.rows.push(r.paper); R.papers.store(); } }
          else { x.st = 'bad'; x.msg = (r && r.message) || 'ما اترفعش'; }
          next();
        });
      });
    })();
  }
  R.acts['dk-dsel'] = function (b) { D.dsel = b.getAttribute('data-code'); R.render(true); };
  R.acts['dk-bdel'] = function (b) { D.bulk.splice(Number(b.getAttribute('data-i')), 1); R.render(true); };
  R.acts['dk-bclr'] = function () { D.bulk = []; R.render(true); };
  R.acts['dk-bgo'] = function () { bulkGo(); };
  R.inputs.push(function (e) { var i = e.target.getAttribute && e.target.getAttribute('data-bk'); if (i == null) return false; var x = D.bulk[Number(i)]; if (x) x[e.target.getAttribute('data-f')] = e.target.value; return true; });
  R.changes.push(function (e) {
    var i = e.target.getAttribute && e.target.getAttribute('data-bk'); if (i != null) { var x = D.bulk[Number(i)]; if (x) x[e.target.getAttribute('data-f')] = e.target.value; return true; }
    if (e.target.id === 'dk-files') { addFiles(e.target.files); e.target.value = ''; return true; }
    return false;
  });
  document.addEventListener('dragover', function (e) { if (!document.getElementById('dk-drop')) return; e.preventDefault(); document.getElementById('dk-drop').classList.add('over'); });
  document.addEventListener('dragleave', function (e) { var d = document.getElementById('dk-drop'); if (d && e.target === d) d.classList.remove('over'); });
  document.addEventListener('drop', function (e) { var d = document.getElementById('dk-drop'); if (!d) return; e.preventDefault(); d.classList.remove('over'); addFiles(e.dataTransfer && e.dataTransfer.files); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.getAttribute && e.target.getAttribute('data-act') === 'dk-dsel') e.target.click(); });

  var origPapers = R.views.papers;
  if (origPapers) R.views.papers = function (r) { var h = origPapers(r); return wide() && r.sub === 'drawings' ? dwgDesk(h) : h; };

  R.on.render = (R.on.render || []).concat([function (r) {
    if (!wide()) return;
    var app = document.getElementById('app'); if (app && !app.querySelector('.side') && app.querySelector('.head')) app.insertAdjacentHTML('afterbegin', side());
    if (r && r.name === 'papers' && r.sub === 'drawings') setTimeout(thumb, 0);
  }]);
  R.desk = { wide: wide };
});
