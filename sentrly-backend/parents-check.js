const { MongoMemoryServer } = require('mongodb-memory-server');
const { spawn } = require('child_process');
const puppeteer = require('/tmp/sb/sentrly/sentrly-frontend/node_modules/puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FE = 'http://localhost:4300', BE = 'http://localhost:4000/api/v1';

(async () => {
  const mongo = await MongoMemoryServer.create();
  const env = { ...process.env, MONGO_URI: mongo.getUri(), NODE_ENV: 'development', PORT: '4000',
    JWT_ACCESS_SECRET: 'x'.repeat(48), JWT_REFRESH_SECRET: 'y'.repeat(48), CORS_ORIGIN: FE, QUEUE_DRIVER: 'inline' };
  await new Promise((res, rej) => { const p = spawn('npx', ['tsx', 'scripts/seed.ts'], { env, stdio: 'ignore' }); p.on('exit', (c) => c === 0 ? res() : rej(new Error('seed'))); });
  const server = spawn('npx', ['tsx', 'src/server.ts'], { env, stdio: 'ignore' });
  const statics = spawn('node', ['/tmp/sb/spa-server.js', '/tmp/sb/sentrly/sentrly-frontend/dist/sentrly-frontend/browser', '4300'], { stdio: 'ignore' });
  await sleep(4000);

  const api = async (path, token, options = {}) => {
    const r = await fetch(BE + path, { ...options, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) } });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };

  const owner = await api('/auth/login', null, { method: 'POST', body: JSON.stringify({ email: 'owner@nile.test', password: 'Passw0rd!123' }) });
  const ownerToken = owner.body.data.accessToken;
  const parentRecord = await api('/parents', ownerToken, { method: 'POST', body: JSON.stringify({ fullName: 'أحمد والد الطالب', relation: 'father', phone: '01000000077', email: 'guardian@example.test' }) });
  const students = await api('/students', ownerToken);
  // the seed already links one student to the seeded parent account; this extra
  // record takes a student that is still unlinked, so it must not steal that link
  const firstStudent = students.body.data.find((s) => !s.parentId) ?? students.body.data[0];
  const link = await api('/students/' + firstStudent._id, ownerToken, { method: 'PATCH', body: JSON.stringify({ parentId: parentRecord.body.data._id }) });
  console.log('setup: parent', parentRecord.status, '| link', link.status);

  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const setSession = async (page, email) => {
    await page.goto(FE + '/login', { waitUntil: 'domcontentloaded' });
    await page.evaluate(async (mail) => {
      const r = await fetch('http://localhost:4000/api/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: mail, password: 'Passw0rd!123' }) });
      const j = await r.json();
      localStorage.setItem('sentrly.accessToken', j.data.accessToken);
      localStorage.setItem('sentrly.refreshToken', j.data.refreshToken);
      localStorage.setItem('sentrly.user', JSON.stringify(j.data.user));
    }, email);
  };

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1000 });
  await setSession(page, 'owner@nile.test');
  await page.goto(FE + '/parents', { waitUntil: 'networkidle2' });
  await sleep(1500);
  const nav = await page.evaluate(() => Array.from(document.querySelectorAll('nav a')).map((a) => a.textContent.trim()));
  const rows = await page.evaluate(() => Array.from(document.querySelectorAll('tbody tr')).map((tr) => tr.innerText.replace(/\s+/g, ' ').trim()));
  console.log('owner sidebar:', nav.join(' · '));
  console.log('owner /parents rows:', rows.length);
  rows.slice(0, 3).forEach((r) => console.log('   ', r.slice(0, 80)));

  // toggle SMS consent for the first student and confirm it persisted
  const before = await api('/notifications/consents', ownerToken);
  await page.evaluate(() => { document.querySelectorAll('input[type=checkbox]')[0]?.click(); });
  await sleep(1200);
  const after = await api('/notifications/consents', ownerToken);
  console.log('consents before:', before.body.data.length, '| after toggle:', after.body.data.length);
  await page.screenshot({ path: '/downloads/sentrly-09-parents.png' });

  await page.goto(FE + '/children', { waitUntil: 'networkidle2' });
  await sleep(900);
  console.log('owner /children ->', await page.evaluate(() => location.pathname), '|', await page.evaluate(() => document.querySelector('h1')?.textContent?.trim()));

  const parentPage = await browser.newPage();
  await parentPage.setViewport({ width: 1440, height: 1000 });
  await setSession(parentPage, 'parent@nile.test');
  await parentPage.goto(FE + '/children', { waitUntil: 'networkidle2' });
  await sleep(1400);
  const probe = await parentPage.evaluate(async () => {
    const t = localStorage.getItem('sentrly.accessToken');
    const r = await fetch('http://localhost:4000/api/v1/me/children', { headers: { authorization: 'Bearer ' + t } });
    return { status: r.status, body: (await r.text()).slice(0, 200) };
  });
  console.log('parent direct /me/children:', JSON.stringify(probe));
  const childRows = await parentPage.evaluate(() => Array.from(document.querySelectorAll('tbody tr')).map((tr) => tr.innerText.replace(/\s+/g, ' ').trim()));
  const parentNav = await parentPage.evaluate(() => Array.from(document.querySelectorAll('nav a')).map((a) => a.textContent.trim()));
  console.log('parent sidebar:', parentNav.join(' · '));
  console.log('parent /children rows:', JSON.stringify(childRows));
  await parentPage.screenshot({ path: '/downloads/sentrly-10-children.png' });
  await parentPage.goto(FE + '/students', { waitUntil: 'networkidle2' });
  await sleep(900);
  console.log('parent /students ->', await parentPage.evaluate(() => location.pathname), '|', await parentPage.evaluate(() => document.querySelector('h1')?.textContent?.trim()));

  await browser.close(); server.kill('SIGKILL'); statics.kill('SIGKILL'); await mongo.stop(); process.exit(0);
})().catch((e) => { console.error('CHECK FAIL', e.message); process.exit(1); });
