const { MongoMemoryServer } = require('mongodb-memory-server');
const { spawn } = require('child_process');
const puppeteer = require('/tmp/sb/sentrly/sentrly-frontend/node_modules/puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FE = 'http://localhost:4300';

(async () => {
  const mongo = await MongoMemoryServer.create();
  const env = { ...process.env, MONGO_URI: mongo.getUri(), NODE_ENV: 'development', PORT: '4000',
    JWT_ACCESS_SECRET: 'x'.repeat(48), JWT_REFRESH_SECRET: 'y'.repeat(48), CORS_ORIGIN: FE, QUEUE_DRIVER: 'inline' };
  await new Promise((res, rej) => { const p = spawn('npx', ['tsx', 'scripts/seed.ts'], { env, stdio: 'ignore' }); p.on('exit', (c) => c === 0 ? res() : rej(new Error('seed'))); });
  const server = spawn('npx', ['tsx', 'src/server.ts'], { env, stdio: 'ignore' });
  const statics = spawn('node', ['/tmp/sb/spa-server.js', '/tmp/sb/sentrly/sentrly-frontend/dist/sentrly-frontend/browser', '4300'], { stdio: 'ignore' });
  await sleep(4000);

  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--window-size=1440,960'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 960 });
  const chunks = new Set();
  page.on('request', (r) => { const m = r.url().match(/chunk-[A-Za-z0-9_-]+\.js/); if (m) chunks.add(m[0]); });
  page.on('pageerror', (e) => console.log('PAGE ERROR', String(e).slice(0, 200)));

  // signed out: a protected route must land on /login
  await page.goto(FE + '/students', { waitUntil: 'networkidle2' });
  await sleep(900);
  console.log('signed-out /students ->', await page.evaluate(() => location.pathname));

  await page.goto(FE + '/login', { waitUntil: 'networkidle2' });
  await page.type('input[name=password]', 'Passw0rd!123');
  await page.click('button[type=submit]');
  await page.waitForFunction(() => location.pathname.includes('dashboard'), { timeout: 15000 });
  await sleep(800);

  const routes = ['/dashboard', '/students', '/attendance', '/finance', '/notifications', '/centres', '/no-such-page'];
  for (const path of routes) {
    await page.goto(FE + path, { waitUntil: 'networkidle2' });
    await sleep(1100);
    const info = await page.evaluate(() => ({ path: location.pathname, heading: document.querySelector('h1')?.textContent?.trim() ?? '(none)' }));
    console.log(`${path} -> ${info.path} | h1: ${info.heading}`);
  }
  const centreId = await page.evaluate(async () => {
    const r = await fetch('http://localhost:4000/api/v1/public/centres');
    const j = await r.json();
    return j.data[0]._id;
  });
  await page.goto(FE + '/centres/' + centreId, { waitUntil: 'networkidle2' });
  await sleep(900);
  console.log('/centres/:id ->', await page.evaluate(() => location.pathname), '| h1:', await page.evaluate(() => document.querySelector('h1')?.textContent?.trim()));

  console.log('distinct chunks fetched in this session:', chunks.size);
  await browser.close(); server.kill('SIGKILL'); statics.kill('SIGKILL'); await mongo.stop(); process.exit(0);
})().catch((e) => { console.error('ROUTE CHECK FAIL', e.message); process.exit(1); });
