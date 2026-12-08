/* عامل الخدمة: يفتح التطبيق من غير نت.
   - الملفات اللي ليها رقم نسخة (?v=) والخطوط والأيقونات: من المحفوظ أولًا.
   - الصفحة نفسها: من الشبكة أولًا عشان التحديث يوصل فورًا، ولو الشبكة اتأخرت أو وقعت نرجع للمحفوظ.
   اسم الحفظ مختلف عن تطبيق البديوي (bdw-shell) لأن الاتنين على نفس الدومين. */
var CACHE = 'ess-shell-v6';
var SHELL = ['./', 'index.html', 'css/app.css?v=6', 'css/fonts.css?v=6',
  'fonts/cairo-arabic-400-normal.woff2', 'fonts/cairo-arabic-600-normal.woff2', 'fonts/cairo-arabic-700-normal.woff2', 'fonts/cairo-arabic-800-normal.woff2',
  'fonts/cairo-latin-400-normal.woff2', 'fonts/cairo-latin-600-normal.woff2', 'fonts/cairo-latin-700-normal.woff2', 'fonts/cairo-latin-800-normal.woff2',
  'js/config.js?v=6', 'js/sample.js?v=6', 'js/icons.js?v=6', 'js/pages.js?v=6', 'js/forms.js?v=6', 'js/approve.js?v=6', 'js/office.js?v=6', 'js/burgul.js?v=6', 'js/finance.js?v=6', 'js/eng.js?v=6', 'js/fun.js?v=6', 'js/ops.js?v=6', 'js/ipc.js?v=6', 'js/papers.js?v=6', 'js/reports.js?v=6', 'js/desk.js?v=6', 'js/app.js?v=6',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-180.png'];
var NET_WAIT = 3500;
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(SHELL.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});
/* بيمسح النسخ القديمة بتاعة ESS بس، ومش بيلمس حفظ تطبيق البديوي */
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return /^ess-shell-/.test(k) && k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
function keep(req, res) { if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); } return res; }
function saved(req) {
  return caches.open(CACHE).then(function (c) { return c.match(req).then(function (m) { return m || (req.mode === 'navigate' ? c.match('index.html') : undefined); }); });
}
function cacheFirst(req) {
  return saved(req).then(function (m) { return m || fetch(req).then(function (res) { return keep(req, res); }); });
}
function netFirst(req) {
  return new Promise(function (resolve, reject) {
    var done = false;
    function finish(r) { if (!done && r) { done = true; clearTimeout(t); resolve(r); return true; } return false; }
    var t = setTimeout(function () { saved(req).then(finish); }, NET_WAIT);
    fetch(req).then(function (res) { keep(req, res); finish(res); }, function () {
      saved(req).then(function (m) { if (!finish(m) && !done) { done = true; clearTimeout(t); reject(new TypeError('offline')); } });
    });
  });
}
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  var fixed = url.searchParams.has('v') || /\/(fonts|icons)\//.test(url.pathname);
  e.respondWith(fixed ? cacheFirst(req) : netFirst(req));
});
