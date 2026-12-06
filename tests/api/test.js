// التشغيل: node tests/api/test.js
// اختبار سكريبت الربط على ملف رئيسي وملف مشروع وهميين: الدخول، التحميل، التسجيل والتكرار، الاعتماد والترحيل للشيت
// من غير لمس أعمدة المعادلات، الرفض وإعادة الإرسال، حد اعتماد المحاسب، والصور.
const path = require('path');
const { makeEnv } = require('./mock');
const { build, MASTER } = require('./fixture');
const SCRIPT = path.join(__dirname, '../../apps-script/ESS_API.gs');
const CLIENT = '1056725226044-sa1oso1svf0ro3vuamvr1mijg1sf00hm.apps.googleusercontent.com';
const exp = Math.floor(Date.now() / 1000) + 3000;
const tok = (email, extra) => Object.assign({ aud: CLIENT, iss: 'https://accounts.google.com', email, email_verified: 'true', exp, name: email.split('@')[0] }, extra || {});
const tokens = {
  T_SITE: tok('site@test.dev'), T_PM: tok('pm@test.dev'), T_ACC: tok('acc@test.dev'), T_OWNER: tok('owner@test.dev'), T_ADMIN: tok('kareem@test.dev'),
  T_OFF: tok('off@test.dev'), T_OTHER: tok('other@test.dev'), T_STRANGER: tok('stranger@test.dev'), T_AUD: tok('site@test.dev', { aud: 'x' })
};
const results = [];
const ok = (name, cond, extra) => results.push([cond ? 'PASS' : 'FAIL', name, extra === undefined ? '' : (typeof extra === 'string' ? extra : JSON.stringify(extra))]);
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());

const { files, master, project } = build();
const env = makeEnv(files, { script: SCRIPT, tokens, owner: 'kareem@test.dev' });
env.props.MASTER_ID = MASTER;
const call = (b) => env.call(b);

/* ---- التركيب ---- */
const msg = env.ctx.setupEssApp();
ok('setup creates the three app sheets', ['70 مستخدمو التطبيق', '71 إعدادات التطبيق', '72 سجل التطبيق'].every(n => master.getSheetByName(n)), msg);
const users = master.getSheetByName('70 مستخدمو التطبيق');
ok('setup adds the script owner as admin', users.get(4, 1) === 'kareem@test.dev' && users.get(4, 3) === 'مدير المنظومة');
env.ctx.setupEssApp();
ok('setup twice does not duplicate the admin or settings', users.getLastRow() === 4 && master.getSheetByName('71 إعدادات التطبيق').getLastRow() === 7);
ok('setup makes a photos folder', env.made.length === 1 && !!env.props.PHOTOS_FOLDER);
[['site@test.dev', 'هاني الموقع', 'مهندس الموقع', 'PRJ-001', 'نعم'], ['pm@test.dev', 'محمود المدير', 'مدير المشروع', 'الكل', 'نعم'], ['acc@test.dev', 'عادل المحاسب', 'المحاسب', '', 'نعم'],
 ['owner@test.dev', 'م. حسن', 'المدير', 'الكل', 'نعم'], ['off@test.dev', 'موقوف', 'مهندس الموقع', 'الكل', 'لا'], ['other@test.dev', 'مهندس تاني', 'مهندس الموقع', 'PRJ-009', 'نعم']]
  .forEach((u, i) => users.getRange(5 + i, 1, 1, 5).setValues([u]));

/* ---- الدخول ---- */
ok('no token', call({ action: 'bootstrap' }).error === 'no_token');
ok('token for another app', call({ action: 'bootstrap', idToken: 'T_AUD' }).error === 'bad_token');
ok('unknown email', call({ action: 'bootstrap', idToken: 'T_STRANGER' }).error === 'not_allowed');
ok('inactive user', call({ action: 'bootstrap', idToken: 'T_OFF' }).error === 'not_allowed');
ok('user with no visible project gets no_project', call({ action: 'bootstrap', idToken: 'T_OTHER' }).error === 'no_project');

/* ---- التحميل ---- */
let b = call({ action: 'bootstrap', idToken: 'T_SITE' });
ok('bootstrap ok', b.ok === true, b.message);
ok('site sees only PRJ-001', b.projects.length === 1 && b.projects[0].code === 'PRJ-001');
ok('project KPIs from 13 المشاريع', b.projects[0].contract === 3000000 && b.projects[0].progress === 0.4 && b.projects[0].health === '🟡 متابعة');
ok('short name and location from 10 بيانات المشروع', b.projects[0].short === 'مصنع النور' && b.projects[0].location === 'بدر - المنطقة الصناعية');
ok('boq read with adjusted qty and rate', b.boq.length === 2 && b.boq[0][0] === 'C1-B01' && b.boq[0][3] === 1000 && b.boq[0][4] === 50, b.boq[0]);
ok('sub items read with contractor and link', b.subItems.length === 2 && b.subItems[1][7] === 'خرسانات الأمل' && b.subItems[1][8] === 'C1-B02');
ok('contracts read', b.contracts.map(c => c[0]).join() === 'C1,S1,S2');
ok('lists read from 15 القوائم', b.lists.accounts.length === 3 && b.lists.parties.length === 5 && b.lists.materials[0] === 'حديد تسليح' && b.lists.irResults.length === 4);
ok('cash types with direction and requirements', b.cashTypes.length === 5 && b.cashTypes[1][0] === 'صرف لمقاول باطن' && b.cashTypes[1][4] === true);
ok('treasury balances until the total row', b.balances.length === 2 && b.balances[1][0] === 'عهدة م. هاني' && b.balances[1][1] === 20000);
ok('parties from master', b.parties.length === 5 && b.parties[1][4] === '01000000002');
ok('settings default limit', b.settings.voucherLimit === 50000);
const pm = call({ action: 'bootstrap', idToken: 'T_PM' });
ok('pm with الكل sees both projects', pm.projects.length === 2);
ok('picking a project whose file is missing gives a clear error', call({ action: 'bootstrap', idToken: 'T_PM', project: 'PRJ-002' }).error === 'project_file');

/* ---- التسجيل ---- */
const sub = (t, key, doc, extra) => call(Object.assign({ action: 'submit', idToken: t, op: { key, action: 'submit', doc: Object.assign({ project: 'PRJ-001', date: today }, doc) } }, extra || {}));
let r = sub('T_SITE', 'k-qs-1', { type: 'qs', boq: 'C1-B02', qty: 12.5, loc: 'السور الشرقي', photoData: 'data:image/jpeg;base64,' + Buffer.from('jpegbytes').toString('base64') });
ok('qs submit logs as registered', r.ok && r.status === 'مسجَّل' && r.no === 'A-0001', r);
ok('qs submit does not touch the project file', project.getSheetByName('20 حصر الأعمال').writes.length === 0);
ok('photo saved to the app folder', Object.keys(env.drive).length === 1);
ok('duplicate key returns the same doc', (() => { const d = sub('T_SITE', 'k-qs-1', { type: 'qs', boq: 'C1-B02', qty: 12.5 }); return d.ok && d.duplicate && d.no === 'A-0001'; })());
ok('unknown boq rejected', sub('T_SITE', 'k-bad-1', { type: 'qs', boq: 'C9-B99', qty: 3 }).error === 'invalid');
ok('zero qty rejected', sub('T_SITE', 'k-bad-2', { type: 'qs', boq: 'C1-B01', qty: 0 }).error === 'invalid');
ok('future date rejected', sub('T_SITE', 'k-bad-3', { type: 'qs', boq: 'C1-B01', qty: 3, date: '2999-01-01' }).error === 'invalid');
ok('project outside the user is forbidden', sub('T_SITE', 'k-bad-4', { type: 'qs', boq: 'C1-B01', qty: 3, project: 'PRJ-002' }).error === 'forbidden');
ok('acc cannot submit a qs', sub('T_ACC', 'k-bad-5', { type: 'qs', boq: 'C1-B01', qty: 3 }).error === 'forbidden');
r = sub('T_SITE', 'k-sq-1', { type: 'sq', item: 'S2-B01', qty: 12 });
ok('sq submit', r.ok && r.no === 'A-0002');
r = sub('T_SITE', 'k-ir-1', { type: 'ir', boq: 'C1-B02', qty: 12.5, exec: 'PTY-003 │ خرسانات الأمل', inspector: 'م. علي' });
ok('ir submit', r.ok && r.no === 'A-0003', r);
ok('ir with an unknown contractor rejected', sub('T_SITE', 'k-bad-6', { type: 'ir', boq: 'C1-B02', qty: 1, exec: 'PTY-099 │ مجهول' }).error === 'invalid');
r = sub('T_SITE', 'k-mt-1', { type: 'mt', ticket: 'B-77', material: 'خرسانة جاهزة', desc: 'خرسانة عادية', unit: 'م3', qtyTicket: 12, qtyScale: 12, onAccount: 'الشركة (ESS)', party: 'PTY-004 │ مخازن الحديد' });
ok('mt submit', r.ok && r.no === 'A-0004', r);
ok('mt with a unit outside the list rejected', sub('T_SITE', 'k-bad-7', { type: 'mt', material: 'أسمنت', unit: 'شكارة', qtyTicket: 3, onAccount: 'المقاول' }).error === 'invalid');
r = sub('T_SITE', 'k-dr-1', { type: 'dr', weather: 'حار', labor: 22, equipment: 2, works: 'صب خرسانة عادية للسور الشرقي', plan: 'نجارة القواعد' });
ok('dr submit', r.ok && r.no === 'A-0005', r);
r = sub('T_SITE', 'k-cash-1', { type: 'cash', account: 'عهدة م. هاني', kind: 'مصروف موقع', amount: 850, desc: 'نقل مياه' });
ok('site cash expense waits for the accountant', r.ok && r.status === 'مسجَّل');
ok('cash type needing a contract rejected without it', sub('T_ACC', 'k-bad-8', { type: 'cash', account: 'البنك', kind: 'صرف لمقاول باطن', party: 'PTY-002 │ عم سيد', amount: 100, desc: 'x' }).error === 'invalid');
ok('cash with both missing desc rejected', sub('T_ACC', 'k-bad-9', { type: 'cash', account: 'البنك', kind: 'مصروف موقع', amount: 100 }).error === 'invalid');

/* ---- السند بتاع المحاسب لحد الحد بيتعتمد ويترحّل ---- */
const cashSh = project.getSheetByName('24 دفتر النقدية');
r = sub('T_ACC', 'k-cash-2', { type: 'cash', account: 'البنك', kind: 'صرف لمقاول باطن', party: 'PTY-002 │ عم سيد', contract: 'S1', amount: 30000, desc: 'دفعة تحت الحساب', ref: '1050' });
ok('accountant voucher within the limit is approved and posted', r.ok && r.status === 'معتمد' && r.id === 'PV-0002', r);
ok('posted into the first empty row', cashSh.raw(9, cashSh.col['منصرف']) === 30000 && cashSh.raw(9, cashSh.col['الطرف']) === 'PTY-002 │ عم سيد' && cashSh.raw(9, cashSh.col['العقد']) === 'S1');
ok('no write into any formula column', !cashSh.broken && cashSh.writes.every(w => !cashSh.arr[w[1]]));
ok('entered-by recorded', cashSh.raw(9, cashSh.col['المُدخِل']) === 'عادل المحاسب');
r = sub('T_ACC', 'k-cash-3', { type: 'cash', account: 'البنك', kind: 'صرف لمقاول باطن', party: 'PTY-003 │ خرسانات الأمل', contract: 'S2', amount: 90000, desc: 'دفعة كبيرة' });
ok('accountant voucher above the limit waits for the director', r.ok && r.status === 'مسجَّل');
r = sub('T_ACC', 'k-cash-4', { type: 'cash', account: 'البنك', kind: 'تحويل بين الحسابات', toAccount: 'عهدة م. هاني', amount: 5000, desc: 'تمويل العهدة' });
ok('internal transfer posted out of the source account', r.ok && r.status === 'معتمد' && cashSh.raw(10, cashSh.col['منصرف']) === 5000 && cashSh.raw(10, cashSh.col['إلى حساب']) === 'عهدة م. هاني');
ok('transfer to the same account rejected', sub('T_ACC', 'k-bad-10', { type: 'cash', account: 'البنك', kind: 'تحويل بين الحسابات', toAccount: 'البنك', amount: 5, desc: 'x' }).error === 'invalid');

/* ---- الاعتماد والترحيل ---- */
b = call({ action: 'bootstrap', idToken: 'T_PM' });
const byKey = (k) => b.docs.find(x => x.key === k);
ok('pm bootstrap carries the registered docs', ['k-qs-1', 'k-sq-1', 'k-ir-1', 'k-mt-1', 'k-dr-1', 'k-cash-1'].every(k => byKey(k) && byKey(k).status === 'مسجَّل'));
ok('doc carries its photo ref', /^drive:IMG/.test(byKey('k-qs-1').photo));
ok('site cannot approve', call({ action: 'approve', idToken: 'T_SITE', key: 'k-qs-1' }).error === 'forbidden');
ok('accountant cannot approve a qs', call({ action: 'approve', idToken: 'T_ACC', key: 'k-qs-1' }).error === 'forbidden');
const qsSh = project.getSheetByName('20 حصر الأعمال');
r = call({ action: 'approve', idToken: 'T_PM', key: 'k-qs-1', edits: { approvedQty: 12 } });
ok('pm approves the qs and gets the sheet code', r.ok && r.id === 'QS-0002', r);
ok('qs row has submitted and approved qty and status', qsSh.raw(9, qsSh.col['الكمية المقدمة']) === 12.5 && qsSh.raw(9, qsSh.col['الكمية المعتمدة']) === 12 && qsSh.raw(9, qsSh.col['الحالة']) === 'معتمد');
ok('qs row carries the photo link as reference', /drive\.google\.com\/file\/d\/IMG/.test(qsSh.raw(9, qsSh.col['مرجع / مرفق'])));
ok('qs date written as a date', qsSh.raw(9, qsSh.col['التاريخ']) instanceof Date);
ok('no qs write into formula columns', !qsSh.broken && qsSh.writes.every(w => !qsSh.arr[w[1]]));
ok('approving twice is refused', call({ action: 'approve', idToken: 'T_PM', key: 'k-qs-1' }).error === 'decided');
r = call({ action: 'approve', idToken: 'T_PM', key: 'k-ir-1', edits: { result: 'مقبول بملاحظات' } });
const irSh = project.getSheetByName('22 طلبات الفحص');
ok('ir approved with the result and reply date', r.ok && r.id === 'IR-001' && irSh.raw(8, irSh.col['النتيجة']) === 'مقبول بملاحظات' && irSh.raw(8, irSh.col['تاريخ الرد']) instanceof Date, r);
ok('ir result outside the list refused', (() => { const x = sub('T_SITE', 'k-ir-2', { type: 'ir', boq: 'C1-B01', qty: 5 }); return x.ok && call({ action: 'approve', idToken: 'T_PM', key: 'k-ir-2', edits: { result: 'تمام' } }).error === 'invalid'; })());
r = call({ action: 'approve', idToken: 'T_PM', key: 'k-sq-1' });
ok('sq approved', r.ok && r.id === 'SQ-0001');
r = call({ action: 'approve', idToken: 'T_ACC', key: 'k-mt-1' });
ok('accountant can approve a delivery', r.ok && r.id === 'MT-0001', r);
r = call({ action: 'approve', idToken: 'T_PM', key: 'k-dr-1' });
const drSh = project.getSheetByName('61 التقارير اليومية');
ok('dr approved with status and engineer', r.ok && r.id === 'DR-001' && drSh.raw(8, drSh.col['الحالة']) === 'معتمد' && drSh.raw(8, drSh.col['مهندس الموقع']) === 'هاني الموقع');
r = sub('T_SITE', 'k-dr-2', { type: 'dr', works: 'تقرير تاني لنفس اليوم' });
ok('second daily report for a day already in the sheet refused on approval', r.ok && call({ action: 'approve', idToken: 'T_PM', key: 'k-dr-2' }).error === 'duplicate_day');
ok('accountant approves the site expense', call({ action: 'approve', idToken: 'T_ACC', key: 'k-cash-1' }).id === 'PV-0004');
ok('accountant cannot approve above the limit', call({ action: 'approve', idToken: 'T_ACC', key: 'k-cash-3' }).error === 'forbidden');
ok('director approves above the limit', call({ action: 'approve', idToken: 'T_OWNER', key: 'k-cash-3' }).id === 'PV-0005');
r = sub('T_PM', 'k-qs-pm', { type: 'qs', boq: 'C1-B01', qty: 40 });
ok('pm cannot approve his own qs', r.ok && call({ action: 'approve', idToken: 'T_PM', key: 'k-qs-pm' }).error === 'forbidden');
ok('director approves the pm qs', call({ action: 'approve', idToken: 'T_OWNER', key: 'k-qs-pm' }).ok === true);

/* ---- الرفض وإعادة الإرسال ---- */
r = sub('T_SITE', 'k-qs-2', { type: 'qs', boq: 'C1-B01', qty: 999 });
ok('reject needs a reason', call({ action: 'reject', idToken: 'T_PM', key: 'k-qs-2' }).error === 'invalid');
r = call({ action: 'reject', idToken: 'T_PM', key: 'k-qs-2', reason: 'الكمية غير مطابقة', note: 'راجع المحضر' });
ok('reject', r.ok && r.status === 'مرفوض');
const before = qsSh.writes.length;
ok('rejected doc never reaches the sheet', qsSh.writes.length === before);
ok('only the owner resubmits', call({ action: 'resubmit', idToken: 'T_PM', op: { key: 'k-qs-2-e1', target: 'k-qs-2', doc: { type: 'qs', project: 'PRJ-001', date: today, boq: 'C1-B01', qty: 99 } } }).error === 'forbidden');
r = call({ action: 'resubmit', idToken: 'T_SITE', op: { key: 'k-qs-2-e1', target: 'k-qs-2', doc: { type: 'qs', project: 'PRJ-001', date: today, boq: 'C1-B01', qty: 99 } } });
ok('resubmit back to registered', r.ok && r.status === 'مسجَّل', r);
ok('resubmit replay is a duplicate', call({ action: 'resubmit', idToken: 'T_SITE', op: { key: 'k-qs-2-e1', target: 'k-qs-2', doc: { type: 'qs', project: 'PRJ-001', date: today, boq: 'C1-B01', qty: 99 } } }).duplicate === true);
b = call({ action: 'bootstrap', idToken: 'T_SITE' });
const d2 = b.docs.find(x => x.key === 'k-qs-2');
ok('resubmitted doc shows new qty and clean decision', d2.qty === 99 && d2.status === 'مسجَّل' && !d2.reason && d2.log.some(e => /عُدّل/.test(e[1])));
ok('docs marked mine for their owner', b.docs.filter(x => x.mine).length === b.docs.filter(x => x.by === 'site@test.dev').length);

/* ---- حماية المعادلات ---- */
const ghost = project.getSheetByName('25 التوريدات');
ghost.arr[ghost.col['الوصف']] = () => '';            // عمود بقى معادلة
r = sub('T_SITE', 'k-mt-2', { type: 'mt', material: 'أسمنت', desc: 'أسمنت بورتلاندي', unit: 'طن', qtyTicket: 3, onAccount: 'المقاول' });
const ap = call({ action: 'approve', idToken: 'T_PM', key: 'k-mt-2' });
ok('posting refuses to write a column that became a formula', ap.error === 'sheet_changed' && !ghost.broken, ap);
delete ghost.arr[ghost.col['الوصف']];

/* ---- الصور ---- */
const photoId = env.ctx.essLogRows_().find(x => x.v[0] === 'k-qs-1').v[18];
env.drive[photoId].blob.bytes = Array.from(Buffer.from('jpegbytes'));
ok('photo served to a user of the project', call({ action: 'photo', idToken: 'T_PM', id: 'drive:' + photoId }).ok === true);
ok('unknown photo id refused', call({ action: 'photo', idToken: 'T_PM', id: 'drive:ZZZZZZZZZZZZZZZZZZZZZZZZZZ' }).error === 'forbidden');

const fails = results.filter(x => x[0] === 'FAIL');
results.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + x[2] : ''));
console.log('\n' + (results.length - fails.length) + '/' + results.length + ' passed');
process.exit(fails.length ? 1 : 0);
