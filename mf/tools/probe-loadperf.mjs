// Load-perf probe: bytes downloaded to menu, then to fight (stage 1),
// then seven-stage fight/HP/props regression. Local file serving, no gzip
// (report raw + gzip-estimate separately). SW disabled via fresh profile.
import puppeteer from '/home/hatch/workspace/bearing-film/bearing/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
const ROOT = process.env.ROOT || path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/opt/meta-chromium/chrome', headless: true, protocolTimeout: 600000,
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage', '--no-sandbox',
    '--hatch-webgl-allowed-domains-file=/home/hatch/workspace/bearing-film/webgl-domains.txt',
    '--hatch-webgl-allowed-domains-sha256=c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e'] });
const p = await browser.newPage(); const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 250)));
await p.setViewport({ width: 960, height: 540 });
let phase = 'menu'; const bytes = { menu: 0, menuGz: 0, fight: 0, fightGz: 0 };
const files = { menu: [], fight: [] };
await p.setRequestInterception(true);
p.on('request', req => { const u = new URL(req.url());
  if (u.hostname !== 'example.com') return req.continue();
  let f = path.join(ROOT, decodeURIComponent(u.pathname));
  if (u.pathname.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory())
    return req.respond({ status: 404, body: 'nf' });
  const body = fs.readFileSync(f);
  if (phase === 'menu' || phase === 'fight') {
    bytes[phase] += body.length;
    bytes[phase + 'Gz'] += zlib.gzipSync(body).length;
    files[phase].push([u.pathname, body.length]);
  }
  req.respond({ status: 200, contentType: f.endsWith('.html') ? 'text/html' : 'text/javascript', body }); });
// Menu first load (no shot param): measure until menu interactive.
const t0 = Date.now();
if (!process.env.SKIP_MEASURE) {
await p.goto('http://example.com/index.html?q=low', { waitUntil: 'load', timeout: 60000 });
await p.waitForFunction('window.__game && !document.getElementById("boot")', { timeout: 60000 });
const menuMs = Date.now() - t0;
console.log('MENU ms', menuMs, 'raw', bytes.menu, 'gz', bytes.menuGz);
console.log('MENU files', JSON.stringify(files.menu.sort((a, b) => b[1] - a[1]).slice(0, 12)));
// Enter stage 1 fight via API (same path as Start button).
phase = 'fight'; const t1 = Date.now();
await p.evaluate(() => window.__game.buildStage(1));
await p.waitForFunction('window.__game.G.state==="fight"', { timeout: 120000 });
const fightMs = Date.now() - t1;
console.log('FIGHT1 ms', fightMs, 'raw', bytes.fight, 'gz', bytes.fightGz);
console.log('FIGHT1 files', JSON.stringify(files.fight.sort((a, b) => b[1] - a[1]).slice(0, 16)));
await sleep(1500);
console.log('RW ready', await p.evaluate(() => window.__rw?.ready), 'phProps',
  await p.evaluate(() => window.__phProps), 'mintProps', await p.evaluate(() => window.__mintProps));
await p.screenshot({ path: path.join(ROOT, 'shots', 'loadperf-stage1.png') });
} // Seven-stage regression.
phase = 'rest'; const R = {};
for (const st of (process.env.STAGES||'1,2,3,4,5,6,7').split(',').map(Number)) {
  await p.goto(`http://example.com/index.html?shot=fight&stage=${st}&q=low&weather=sunny`, { waitUntil: 'load', timeout: 60000 });
  await p.waitForFunction('window.__game && window.__game.G.state==="fight"', { timeout: 120000 });
  await p.waitForFunction('window.__phProps>0 && window.__mintProps>0',{timeout:120000}).catch(()=>{}); await sleep(600);
  R[st] = await p.evaluate(() => ({ hp: window.__game.bossState?.hp,
    ph: window.__phProps, mint: window.__mintProps, env: window.__phEnv }));
  console.log(st, JSON.stringify(R[st]));
}
console.log('errs', JSON.stringify(errs));
await browser.close();
