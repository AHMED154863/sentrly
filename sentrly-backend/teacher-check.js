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
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 960 });
  await page.goto(FE + '/login', { waitUntil: 'domcontentloaded' });
  await page.evaluate(async () => {
    const r = await fetch('http://localhost:4000/api/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'teacher@nile.test', password: 'Passw0rd!123' }) });
    const j = await r.json();
    localStorage.setItem('sentrly.accessToken', j.data.accessToken);
    localStorage.setItem('sentrly.refreshToken', j.data.refreshToken);
    localStorage.setItem('sentrly.user', JSON.stringify(j.data.user));
  });
  await page.goto(FE + '/students', { waitUntil: 'networkidle2' });
  await sleep(1500);
  const rows = await page.evaluate(() => Array.from(document.querySelectorAll('tbody tr')).map((tr) => tr.innerText.replace(/\s+/g, ' ').trim()));
  const addButton = await page.evaluate(() => Array.from(document.querySelectorAll('button')).some((b) => b.textContent.includes('إضافة طالب')));
  const archiveButtons = await page.evaluate(() => Array.from(document.querySelectorAll('button')).filter((b) => b.textContent.includes('أرشفة')).length);
  console.log('teacher students rows:', rows.length);
  rows.forEach((r) => console.log('   ', r));
  console.log('add button visible:', addButton, '| archive buttons:', archiveButtons);
  await page.screenshot({ path: '/downloads/sentrly-08-teacher-students.png' });
  await browser.close(); server.kill('SIGKILL'); statics.kill('SIGKILL'); await mongo.stop(); process.exit(0);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
