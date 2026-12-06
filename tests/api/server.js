// سيرفر محلي بيشغّل سكريبت الربط على الملف الرئيسي وملف المشروع الوهميين، عشان التطبيق يتختبر وهو «متوصّل» بجد.
const http = require('http');
const path = require('path');
const { makeEnv } = require('./mock');
const { build, MASTER } = require('./fixture');
const CLIENT = '1056725226044-sa1oso1svf0ro3vuamvr1mijg1sf00hm.apps.googleusercontent.com';
const b64u = (o) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const exp = Math.floor(Date.now() / 1000) + 3 * 3600;
const people = { site: ['site@test.dev', 'هاني'], pm: ['pm@test.dev', 'محمود'], acc: ['acc@test.dev', 'عادل'], owner: ['owner@test.dev', 'المدير'] };
const tokens = {}, jwt = {};
Object.keys(people).forEach(k => {
  const [email, name] = people[k];
  const claims = { aud: CLIENT, iss: 'https://accounts.google.com', email, email_verified: 'true', exp, name, given_name: name };
  const t = b64u({ alg: 'RS256' }) + '.' + b64u(claims) + '.sig'; tokens[t] = claims; jwt[k] = t;
});
const { files, master, project } = build();
const env = makeEnv(files, { script: path.join(__dirname, '../../apps-script/ESS_API.gs'), tokens, owner: 'kareem@test.dev' });
env.props.MASTER_ID = MASTER;
env.ctx.setupEssApp();
const users = master.getSheetByName('70 مستخدمو التطبيق');
[['site@test.dev', 'هاني الموقع', 'مهندس الموقع', 'PRJ-001', 'نعم'], ['pm@test.dev', 'محمود مدير المشروع', 'مدير المشروع', 'الكل', 'نعم'],
 ['acc@test.dev', 'عادل المحاسب', 'المحاسب', 'الكل', 'نعم'], ['owner@test.dev', 'المدير', 'المدير', 'الكل', 'نعم']].forEach((u, i) => users.getRange(5 + i, 1, 1, 5).setValues([u]));
const dump = (sh) => sh.rows.slice(7).map(r => (r || []).map(v => v instanceof Date ? v.toISOString() : v));
http.createServer((req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  const json = (o) => { res.writeHead(200, Object.assign({ 'Content-Type': 'application/json' }, cors)); res.end(JSON.stringify(o)); };
  if (req.url === '/tokens') return json(jwt);
  if (req.url === '/sheet') {
    const col = (sh) => sh.col;
    return json({ qs: dump(project.getSheetByName('20 حصر الأعمال')), cash: dump(project.getSheetByName('24 دفتر النقدية')), dr: dump(project.getSheetByName('61 التقارير اليومية')),
      cols: { qs: col(project.getSheetByName('20 حصر الأعمال')), cash: col(project.getSheetByName('24 دفتر النقدية')), dr: col(project.getSheetByName('61 التقارير اليومية')) },
      broken: project.sheets.filter(s => s.broken).map(s => s.name), log: master.getSheetByName('72 سجل التطبيق').rows.slice(3) });
  }
  let body = '';
  req.on('data', c => { body += c; });
  req.on('end', () => {
    let out;
    try { out = env.call(JSON.parse(body || '{}')); } catch (e) { out = { ok: false, error: 'server', message: String(e) }; }
    setTimeout(() => json(out), 120);
  });
}).listen(8791, '127.0.0.1', () => console.log('api on 8791'));
