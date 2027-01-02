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

  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1200 });
  await page.goto(FE + '/login', { waitUntil: 'domcontentloaded' });
  await page.evaluate(async () => {
    const r = await fetch('http://localhost:4000/api/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'parent@nile.test', password: 'Passw0rd!123' }) });
    const j = await r.json();
    localStorage.setItem('sentrly.accessToken', j.data.accessToken);
    localStorage.setItem('sentrly.refreshToken', j.data.refreshToken);
    localStorage.setItem('sentrly.user', JSON.stringify(j.data.user));
  });

  await page.goto(FE + '/children', { waitUntil: 'networkidle2' });
  await sleep(1500);
  await page.screenshot({ path: '/downloads/sentrly-12-children-list.png' });
  const linkText = await page.evaluate(() => document.querySelector('tbody tr a')?.textContent?.trim());
  console.log('children list detail link:', JSON.stringify(linkText));
  await page.click('tbody tr a');
  await sleep(2000);
  console.log('url after click:', await page.evaluate(() => location.pathname));
  const head = await page.evaluate(() => document.querySelector('h1')?.textContent?.trim());
  const stats = await page.evaluate(() => Array.from(document.querySelectorAll('.stat')).map((s) => s.innerText.replace(/\s+/g, ' ').trim()));
  const tables = await page.evaluate(() => Array.from(document.querySelectorAll('section.card')).map((c) => ({ h2: c.querySelector('h2')?.textContent?.trim(), rows: Array.from(c.querySelectorAll('tbody tr')).map((tr) => tr.innerText.replace(/\s+/g, ' ').trim()) })));
  console.log('h1:', head);
  console.log('stats:', JSON.stringify(stats));
  tables.forEach((t) => console.log(' section', t.h2, '->', JSON.stringify(t.rows.slice(0, 3))));
  await page.screenshot({ path: '/downloads/sentrly-11-child-detail.png' });

  // a parent must not reach another guardian's child by typing an id
  const probe = await page.evaluate(async () => {
    const t = localStorage.getItem('sentrly.accessToken');
    const list = await (await fetch('http://localhost:4000/api/v1/me/children', { headers: { authorization: 'Bearer ' + t } })).json();
    return list.data.length;
  });
  console.log('children visible to parent:', probe);

  await browser.close(); server.kill('SIGKILL'); statics.kill('SIGKILL'); await mongo.stop(); process.exit(0);
})().catch((e) => { console.error('CHECK FAIL', e.message); process.exit(1); });
