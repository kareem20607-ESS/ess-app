// التشغيل: python -m http.server 8765 ، و node tests/api/server.js ، وبعدين node tests/api/live.js
// التطبيق الحقيقي وهو متوصّل بسكريبت الربط (على ملفات وهمية): حصر من الموقع ← اعتماد بكمية معدّلة ← ترحيل للشيت،
// مصروف عهدة ← اعتماد المحاسب، تقرير يومي ← رفض ← تعديل ← اعتماد، وسند المحاسب بيتعتمد مع التسجيل.
const { chromium } = require('playwright');
const path = require('path');
const APP = 'http://localhost:8765/', API = 'http://127.0.0.1:8791/exec';
const PHOTO = path.join(__dirname, '../photo.jpg');
const SHOTS = path.join(__dirname, '../shots'); require('fs').mkdirSync(SHOTS, { recursive: true });
const results = []; const ok = (n, c, x) => results.push([c ? 'PASS' : 'FAIL', n, x === undefined ? '' : String(x)]);
const get = (u) => fetch(u).then(r => r.json());

(async () => {
  const jwt = await get('http://127.0.0.1:8791/tokens');
  const browser = await chromium.launch();
  const errs = [];
  async function as(who) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block',
      geolocation: { latitude: 30.07, longitude: 31.64 }, permissions: ['geolocation'] });
    await ctx.route('**/js/config.js*', route => route.fulfill({ contentType: 'application/javascript',
      body: "window.ESS_CONFIG={CLIENT_ID:'1056725226044-sa1oso1svf0ro3vuamvr1mijg1sf00hm.apps.googleusercontent.com',API_URL:'" + API + "',WRITE_URL:'" + API + "',PREVIEW:false,BUILD:'test'};" }));
    await ctx.addInitScript(([t]) => { try { sessionStorage.setItem('ess_idt', t); } catch (e) { } }, [jwt[who]]);
    const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(who + ' pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errs.push(who + ' console: ' + m.text()); });
    return { ctx, page };
  }
  const click = async (page, s) => { await page.locator(s).first().click(); await page.waitForTimeout(250); };
  const pick = async (page, f, v) => { await click(page, '[data-act="pick"][data-f="' + f + '"]'); await click(page, '#sheet [data-act="sheet-pick"][data-v="' + v + '"]'); };
  const toast = async (page) => (await page.locator('#toast').textContent()) || '';
  const sheet = () => get('http://127.0.0.1:8791/sheet');
  const waitText = (page, re, ms) => page.waitForFunction((s) => new RegExp(s).test(document.body.textContent), re.source, { timeout: ms || 15000 }).then(() => true, () => false);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());

  /* ---- مهندس الموقع ---- */
  const site = await as('site'), sp = site.page;
  await sp.goto(APP); await sp.waitForSelector('.greet', { timeout: 20000 });
  ok('site home loads from the script', /مصنع النور/.test(await sp.locator('.pbar').textContent()));
  ok('greeting uses the name from the users sheet', /هاني الموقع/.test(await sp.locator('.greet').textContent()));
  ok('no sample strip in live mode', (await sp.locator('.strip').count()) === 0);
  await sp.screenshot({ path: path.join(SHOTS, 'live-01-site-home.png') });

  await click(sp, '[data-act="go"][data-to="new/qs"]'); await sp.waitForSelector('.form');
  await pick(sp, 'boq', 'C1-B02');
  await sp.fill('#f-qty', '12');
  ok('estimated value from the BOQ rate', /7,200/.test(await sp.locator('#f-value').textContent()));
  await sp.fill('#f-area', 'السور الشرقي');
  await sp.setInputFiles('#f-photo-in', PHOTO); await sp.waitForSelector('#w-photo .photo img');
  await click(sp, '[data-act="save"]');
  ok('qs reaches the script and waits for approval', await waitText(sp, /A-0001/), await toast(sp));
  let sh = await sheet();
  ok('qs not in the project sheet before approval', sh.qs.length === 1);
  await sp.screenshot({ path: path.join(SHOTS, 'live-02-site-mine.png') });

  /* مصروف من العهدة */
  await sp.goto(APP + '#new/cash'); await sp.waitForSelector('.form');
  await pick(sp, 'account', 'عهدة م. هاني');
  await sp.fill('#f-amount', '850'); await sp.fill('#f-desc', 'نقل مياه');
  ok('balance of the custody from the treasury sheet', /20,000/.test(await sp.locator('#f-cashinfo').textContent()));
  await click(sp, '[data-act="save"]');
  ok('site cash needs a receipt photo', /الإيصال/.test(await sp.locator('#w-photo').textContent()) && (await sp.locator('#e-photo').count()) === 1);
  await sp.setInputFiles('#f-photo-in', PHOTO); await sp.waitForSelector('#w-photo .photo img');
  await click(sp, '[data-act="save"]');
  ok('site expense registered', await waitText(sp, /A-0002/), await toast(sp));

  /* تقرير يومي */
  await sp.goto(APP + '#new/dr'); await sp.waitForSelector('.form');
  await click(sp, '[data-act="seg"][data-f="weather"][data-v="حار"]');
  await sp.fill('#f-labor', '22'); await sp.fill('#f-works', 'صب خرسانة عادية للسور');
  await click(sp, '[data-act="save"]');
  ok('daily report registered', await waitText(sp, /A-0003/), await toast(sp));

  /* ---- مدير المشروع: يعتمد الحصر بكمية معدّلة، ويرفض التقرير ---- */
  const pm = await as('pm'), pp = pm.page;
  await pp.goto(APP + '#inbox'); await pp.waitForSelector('.chips', { timeout: 20000 });
  ok('pm inbox has the qs and the report but not the expense', await waitText(pp, /C1-B02/) && /تقرير/.test(await pp.locator('main').textContent()) && !/نقل مياه/.test(await pp.locator('main').textContent()));
  await pp.screenshot({ path: path.join(SHOTS, 'live-03-pm-inbox.png') });
  const qsKey = await pp.locator('[data-act="doc"]').filter({ hasText: 'C1-B02' }).first().getAttribute('data-key');
  await pp.goto(APP + '#doc/' + encodeURIComponent(qsKey)); await pp.waitForSelector('#ed-qty');
  ok('photo served through the script', await pp.waitForSelector('.dhero img', { timeout: 10000 }).then(() => true, () => false));
  await pp.fill('#ed-qty', '11.5');
  await click(pp, '[data-act="approve"]'); await click(pp, '[data-act="dlg-ok"]');
  ok('qs approved and numbered from the sheet', await waitText(pp, /QS-0002/), await toast(pp));
  sh = await sheet();
  const q = sh.qs[1] || [], C = sh.cols.qs;
  ok('qs row written with submitted and approved qty', q[C['الكمية المقدمة'] - 1] === 12 && q[C['الكمية المعتمدة'] - 1] === 11.5 && q[C['الحالة'] - 1] === 'معتمد' && q[C['الموقع / المنطقة'] - 1] === 'السور الشرقي', JSON.stringify(q));
  ok('qs entered-by is the site engineer', q[C['المُدخِل'] - 1] === 'هاني الموقع');
  ok('no formula column broken', sh.broken.length === 0, sh.broken.join());

  const drKey = await (async () => { await pp.goto(APP + '#inbox'); await pp.waitForSelector('.chips'); return pp.locator('[data-act="doc"]').filter({ hasText: 'تقرير' }).first().getAttribute('data-key'); })();
  await pp.goto(APP + '#reject/' + encodeURIComponent(drKey)); await pp.waitForSelector('#rej-note');
  await click(pp, '[data-act="rej-reason"][data-v="أخرى"]'); await pp.fill('#rej-note', 'اكتب عدد المعدات');
  await click(pp, '[data-act="rej-confirm"]'); await click(pp, '[data-act="dlg-ok"]');
  ok('report rejected', /اترفض/.test(await toast(pp)) || await waitText(pp, /اترفض/, 4000));

  /* ---- المهندس يعدّل التقرير ---- */
  await sp.goto(APP + '#mine'); await sp.click('[data-act="sync"]'); await sp.waitForTimeout(1200);
  ok('rejected report shows in mine with the reason', await waitText(sp, /اكتب عدد المعدات|أخرى/));
  await sp.goto(APP + '#edit/' + encodeURIComponent(drKey)); await sp.waitForSelector('#f-equipment');
  ok('edit form shows the rejection note', /اكتب عدد المعدات/.test(await sp.locator('main').textContent()));
  await sp.fill('#f-equipment', '3');
  await click(sp, '[data-act="save"]');
  ok('resubmitted', await waitText(sp, /وصل التعديل|بانتظار الاعتماد/), await toast(sp));
  await pp.goto(APP + '#inbox'); await pp.click('[data-act="sync"]'); await pp.waitForTimeout(1200);
  await pp.goto(APP + '#doc/' + encodeURIComponent(drKey)); await pp.waitForSelector('[data-act="approve"]');
  await click(pp, '[data-act="approve"]'); await click(pp, '[data-act="dlg-ok"]');
  ok('report approved after the edit', await waitText(pp, /DR-001/), await toast(pp));
  sh = await sheet();
  const d = sh.dr[0] || [], CD = sh.cols.dr;
  ok('report row has equipment and status', d[CD['عدد المعدات'] - 1] === 3 && d[CD['الحالة'] - 1] === 'معتمد' && d[CD['الطقس'] - 1] === 'حار', JSON.stringify(d));

  /* ---- المحاسب: يعتمد المصروف من القائمة، ويسجّل سند بيتعتمد مع التسجيل ---- */
  const acc = await as('acc'), ap = acc.page;
  await ap.goto(APP + '#inbox'); await ap.waitForSelector('.chips', { timeout: 20000 });
  await waitText(ap, /نقل مياه/);
  await click(ap, '[data-act="quick"]'); await click(ap, '[data-act="dlg-ok"]');
  ok('accountant approves the expense from the list', await waitText(ap, /اتعتمد ورُحِّل برقم PV-/), await toast(ap));
  await ap.goto(APP + '#new/cash'); await ap.waitForSelector('.form');
  await pick(ap, 'kind', 'صرف لمقاول باطن');
  await pick(ap, 'account', 'البنك');
  await ap.fill('#f-amount', '30000'); await ap.fill('#f-desc', 'دفعة تحت الحساب');
  await pick(ap, 'party', 'PTY-002 │ عم سيد');
  await pick(ap, 'contract', 'S1');
  ok('cash info says it posts directly', /بيتعتمد مع التسجيل/.test(await ap.locator('#f-cashinfo').textContent()));
  await click(ap, '[data-act="save"]');
  ok('accountant voucher approved on registration', await waitText(ap, /اتسجّل واتعتمد/), await toast(ap));
  sh = await sheet();
  const CC = sh.cols.cash, pv = sh.cash.find(r => r && r[CC['منصرف'] - 1] === 30000);
  ok('voucher in the cash book with party and contract', pv && pv[CC['الطرف'] - 1] === 'PTY-002 │ عم سيد' && pv[CC['العقد'] - 1] === 'S1' && pv[CC['المُدخِل'] - 1] === 'عادل المحاسب', JSON.stringify(pv));
  ok('site expense in the cash book from the custody', sh.cash.some(r => r && r[CC['الحساب'] - 1] === 'عهدة م. هاني' && r[CC['منصرف'] - 1] === 850));
  await ap.goto(APP + '#dash'); await ap.waitForSelector('.dashhead');
  ok('dash shows the project KPIs', /3\.00 م|3 م/.test(await ap.locator('.kgrid').textContent()) || /قيمة العقود/.test(await ap.locator('.kgrid').textContent()));
  await ap.screenshot({ path: path.join(SHOTS, 'live-04-acc-dash.png') });

  ok('no console errors', errs.length === 0, errs.join(' | '));
  await browser.close();
  const fails = results.filter(x => x[0] === 'FAIL');
  results.forEach(x => console.log(x[0], x[1], x[2] ? '— ' + x[2] : ''));
  console.log('\n' + (results.length - fails.length) + '/' + results.length + ' passed');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
