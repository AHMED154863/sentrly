const { MongoMemoryServer } = require('mongodb-memory-server');
const { spawn } = require('child_process');
const puppeteer = require('/tmp/sb/sentrly/sentrly-frontend/node_modules/puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FE = 'http://localhost:4300';
const BE = 'http://localhost:4000';

(async () => {
  const mongo = await MongoMemoryServer.create();
  const env = { ...process.env, MONGO_URI: mongo.getUri(), NODE_ENV: 'development', PORT: '4000',
    JWT_ACCESS_SECRET: 'x'.repeat(48), JWT_REFRESH_SECRET: 'y'.repeat(48),
    CORS_ORIGIN: FE, QUEUE_DRIVER: 'inline' };

  await new Promise((res, rej) => {
    const p = spawn('npx', ['tsx', 'scripts/seed.ts'], { env, stdio: 'ignore' });
    p.on('exit', (c) => (c === 0 ? res() : rej(new Error('seed failed'))));
  });

  const server = spawn('npx', ['tsx', 'src/server.ts'], { env, stdio: 'ignore' });
  const statics = spawn('node', ['/tmp/sb/spa-server.js', '/tmp/sb/sentrly/sentrly-frontend/dist/sentrly-frontend/browser', '4300'], { stdio: 'ignore' });
  await sleep(4000);

  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--window-size=1440,960'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 960 });
  page.on('console', (m) => { if (m.type() === 'error') console.log('console error:', m.text().slice(0, 200)); });
  page.on('pageerror', (e) => console.log('page error:', String(e).slice(0, 300)));

  page.on('requestfailed', (r) => console.log('request failed:', r.url().slice(0, 120)));
  page.on('response', (r) => { if (r.status() >= 400) console.log('http', r.status(), r.url().slice(0, 120)); });
  await page.goto(FE + '/login', { waitUntil: 'networkidle2' });
  await sleep(1200);
  console.log('TITLE', await page.title());
  console.log('BODY', (await page.evaluate(() => document.body.innerText)).slice(0, 200));
  console.log('HTML', (await page.content()).slice(0, 400));
  await page.screenshot({ path: '/downloads/sentrly-01-login.png' });

  await page.type('input[name=password]', 'Passw0rd!123');
  await page.click('button[type=submit]');
  await page.waitForFunction(() => location.pathname.includes('dashboard'), { timeout: 15000 });
  await sleep(1500);
  await page.screenshot({ path: '/downloads/sentrly-02-dashboard.png' });

  const shots = [['students', 'sentrly-03-students'], ['attendance', 'sentrly-04-attendance'], ['finance', 'sentrly-05-finance'], ['notifications', 'sentrly-06-notifications']];
  for (const [path, name] of shots) {
    await page.goto(FE + '/' + path, { waitUntil: 'networkidle2' });
    await sleep(1200);
    await page.screenshot({ path: `/downloads/${name}.png` });
  }

  // public directory, signed out
  const page2 = await browser.newPage();
  await page2.setViewport({ width: 1440, height: 960 });
  await page2.goto(FE + '/centres', { waitUntil: 'networkidle2' });
  await sleep(2500);
  await page2.screenshot({ path: '/downloads/sentrly-07-directory.png' });

  await browser.close();
  server.kill('SIGKILL'); statics.kill('SIGKILL');
  await mongo.stop();
  console.log('e2e done');
  process.exit(0);
})().catch(async (e) => { console.error('E2E FAIL', e.message); process.exit(1); });
