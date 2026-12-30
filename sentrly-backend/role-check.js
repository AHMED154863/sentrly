const { MongoMemoryServer } = require('mongodb-memory-server');
const { spawn } = require('child_process');
const puppeteer = require('/tmp/sb/sentrly/sentrly-frontend/node_modules/puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FE = 'http://localhost:4300';
const BE = 'http://localhost:4000';

(async () => {
  const mongo = await MongoMemoryServer.create();
  const env = { ...process.env, MONGO_URI: mongo.getUri(), NODE_ENV: 'development', PORT: '4000',
    JWT_ACCESS_SECRET: 'x'.repeat(48), JWT_REFRESH_SECRET: 'y'.repeat(48), CORS_ORIGIN: FE, QUEUE_DRIVER: 'inline' };
  await new Promise((res, rej) => { const p = spawn('npx', ['tsx', 'scripts/seed.ts'], { env, stdio: 'ignore' }); p.on('exit', (c) => c === 0 ? res() : rej(new Error('seed'))); });
  const server = spawn('npx', ['tsx', 'src/server.ts'], { env, stdio: 'ignore' });
  const statics = spawn('node', ['/tmp/sb/spa-server.js', '/tmp/sb/sentrly/sentrly-frontend/dist/sentrly-frontend/browser', '4300'], { stdio: 'ignore' });
  await sleep(4000);

  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage'] });

  for (const role of ['owner', 'admin', 'accountant', 'teacher', 'assistant']) {
    const email = `${role}@nile.test`;
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 960 });
    page.on('pageerror', (e) => console.log('pageerror:', String(e).slice(0, 200)));

    await page.goto(FE + '/login', { waitUntil: 'domcontentloaded' });
    const session = await page.evaluate(async (mail) => {
      const response = await fetch('http://localhost:4000/api/v1/auth/login', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: mail, password: 'Passw0rd!123' }),
      });
      const body = await response.json();
      if (!body.data) return { error: body };
      localStorage.setItem('sentrly.accessToken', body.data.accessToken);
      localStorage.setItem('sentrly.refreshToken', body.data.refreshToken);
      localStorage.setItem('sentrly.user', JSON.stringify(body.data.user));
      return { role: body.data.user.role };
    }, email);
    if (session.error) { console.log(role, 'LOGIN FAILED', JSON.stringify(session.error).slice(0, 120)); continue; }

    await page.goto(FE + '/dashboard', { waitUntil: 'networkidle2' });
    await sleep(1200);
    const landing = await page.evaluate(() => location.pathname);
    const nav = await page.evaluate(() => Array.from(document.querySelectorAll('nav a')).map((a) => a.textContent.trim()));
    console.log(`\n[${role} / ${session.role}] landing: ${landing} | sidebar: ${nav.join(' · ')}`);

    for (const path of ['/students', '/attendance', '/finance', '/notifications']) {
      await page.goto(FE + path, { waitUntil: 'networkidle2' });
      await sleep(900);
      const where = await page.evaluate(() => location.pathname);
      const heading = await page.evaluate(() => document.querySelector('h1')?.textContent?.trim() ?? '(none)');
      const verdict = where === path ? `OK  ${heading}` : `BLOCKED -> ${where} (${heading})`;
      console.log(`   ${path.padEnd(15)} ${verdict}`);
    }
    await page.close();
  }

  await browser.close(); server.kill('SIGKILL'); statics.kill('SIGKILL'); await mongo.stop(); process.exit(0);
})().catch((e) => { console.error('ROLE CHECK FAIL', e.message); process.exit(1); });
