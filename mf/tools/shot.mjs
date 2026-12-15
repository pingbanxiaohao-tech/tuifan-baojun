// Screenshot the prototype (and optionally the old single-file stage 1).
// Usage: node tools/shot.mjs [new|old|both]
import puppeteer from '/home/hatch/workspace/bearing-film/bearing/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg',
  '.png': 'image/png', '.json': 'application/json', '.md': 'text/plain' };
// Serve via request interception (headless Chrome blocks loopback here).
async function serveLocal(page) {
  await page.setRequestInterception(true);
  page.on('request', req => {
    const u = new URL(req.url());
    if (u.hostname !== 'example.com') return req.continue();
    const p = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory())
      return req.respond({ status: 404, body: 'nf' });
    req.respond({ status: 200,
      contentType: MIME[path.extname(p)] || 'application/octet-stream',
      body: fs.readFileSync(p) });
  });
}
const BASE = 'http://example.com';
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: '/opt/meta-chromium/chrome', headless: true,
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--no-sandbox',
    '--hatch-webgl-allowed-domains-file=/home/hatch/workspace/bearing-film/webgl-domains.txt',
    '--hatch-webgl-allowed-domains-sha256=c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e'],
});
const mode = process.argv[2] || 'both';
fs.mkdirSync(path.join(ROOT, 'shots'), { recursive: true });

if (mode !== 'old' && mode !== 'loading') {
  for (const q of ['high', 'low']) {
    const page = await browser.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
    await page.setViewport({ width: 1152, height: 648, deviceScaleFactor: 1 });
    await serveLocal(page);
    await page.goto(`${BASE}/index.html?shot=1&q=${q}`,
      { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction('window.__ready === true', { timeout: 30000 }).catch(() => {});
    await sleep(600);
    const stats = await page.evaluate(() => window.__stats || null).catch(() => null);
    await page.screenshot({ path: path.join(ROOT, 'shots', `new-stage1-${q}.png`) });
    console.log('NEW', q, JSON.stringify(stats), 'errors=', JSON.stringify(errs));
    await page.close();
  }
  // phone landscape with HUD
  const page = await browser.newPage();
  await page.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await serveLocal(page);
  await page.goto(`${BASE}/index.html?shot=1&q=high`,
    { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction('window.__ready === true', { timeout: 30000 }).catch(() => {});
  await sleep(500);
  await page.screenshot({ path: path.join(ROOT, 'shots', 'new-stage1-phone.png') });
  console.log('NEW phone done');
  await page.close();
  // loading-screen UI review shot (bar frozen at 63%)
  const lp = await browser.newPage();
  await lp.setViewport({ width: 1152, height: 648 });
  await serveLocal(lp);
  await lp.goto(`${BASE}/index.html?shot=1&loading=0.63`, { waitUntil: 'load', timeout: 60000 });
  await sleep(2500);
  await lp.screenshot({ path: path.join(ROOT, 'shots', 'loading-ui.png') });
  console.log('LOADING done');
  await lp.close();
}

if (mode === 'loading') {
  const lp = await browser.newPage();
  await lp.setViewport({ width: 1152, height: 648 });
  await serveLocal(lp);
  await lp.goto(`${BASE}/index.html?shot=1&loading=0.63`, { waitUntil: 'load', timeout: 60000 });
  await sleep(4000);
  await lp.screenshot({ path: path.join(ROOT, 'shots', 'loading-ui.png') });
  console.log('LOADING done');
  await lp.close();
}
if (mode === 'both' || mode === 'old') {
  // Old single-file stage 1, player moved to a comparable distance from boss.
  const html = fs.readFileSync(
    '/home/hatch/workspace/goals/fps-game/files/推翻暴君-武器重制版.html', 'utf8');
  const three = fs.readFileSync('/tmp/three.min.js', 'utf8');
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await page.setRequestInterception(true);
  page.on('request', req => {
    if (req.url().includes('example.com/game.html'))
      req.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
    else if (req.url().includes('three'))
      req.respond({ status: 200, contentType: 'application/javascript', body: three });
    else req.continue();
  });
  await page.setViewport({ width: 1280, height: 720 });
  await page.goto('http://example.com/game.html', { waitUntil: 'load', timeout: 60000 });
  await sleep(3000);
  await page.evaluate(() => { document.getElementById('go').click(); });
  await sleep(1500);
  await page.evaluate(() => { start(0); begin(); });
  await sleep(2500);
  await page.evaluate(() => {
    // freeze boss near its spawn, put player ~19m in front, hide HUD layers
    if (boss && boss.g) { boss.g.position.set(0, boss.g.position.y, -38); }
    P.x = 0; P.z = -13; P.y = 1.7;
    if (typeof yaw !== 'undefined') yaw = 0;
    document.querySelectorAll('body > div').forEach(d => {
      if (!d.querySelector('canvas')) d.style.display = 'none';
    });
  });
  await sleep(1200);
  await page.screenshot({ path: path.join(ROOT, 'shots', 'old-stage1.png') });
  console.log('OLD done errors=', JSON.stringify(errs.slice(0, 3)));
  await page.close();
}
await browser.close();
