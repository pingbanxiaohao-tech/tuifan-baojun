// Probe + screenshot harness. Usage:
// node tools/probe.mjs '<query>' <shotname> [evalJS]
// e.g. node tools/probe.mjs '?shot=fight&stage=2&weather=storm&q=medium' stage2-spawn
import puppeteer from '/home/hatch/workspace/bearing-film/bearing/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html':'text/html', '.js':'text/javascript', '.jpg':'image/jpeg', '.png':'image/png' };
const qs = process.argv[2] || '?shot=fight&q=medium';
const name = process.argv[3] || 'probe';
let evalJS = process.argv[4] || '';
if (evalJS.startsWith('@')) evalJS = fs.readFileSync(evalJS.slice(1), 'utf8');
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/opt/meta-chromium/chrome', headless:true,
  args:['--enable-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage','--no-sandbox',
    '--hatch-webgl-allowed-domains-file=/home/hatch/workspace/bearing-film/webgl-domains.txt',
    '--hatch-webgl-allowed-domains-sha256=c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e'] });
const page = await browser.newPage(); const errs = [];
page.on('pageerror', e=>errs.push(String(e).slice(0,300)));
page.on('console', m=>{ if (m.type()==='error') errs.push(m.text().slice(0,300)); });
await page.setViewport({ width:844, height:390, isMobile:true, hasTouch:true, deviceScaleFactor:1 });
await page.setRequestInterception(true);
page.on('request', req => { const u = new URL(req.url());
  if (u.hostname !== 'example.com') return req.continue();
  const p = path.join(ROOT, decodeURIComponent(u.pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory())
    return req.respond({ status:404, body:'nf' });
  req.respond({ status:200, contentType:MIME[path.extname(p)]||'application/octet-stream',
    body:fs.readFileSync(p) }); });
await page.goto(`http://example.com/index.html${qs}`, { waitUntil:'load', timeout:60000 });
await page.waitForFunction('window.__game && window.__game.G.state==="fight"', { timeout:90000 }).catch(()=>{});
await sleep(2500);
let probe = null;
if (evalJS) probe = await page.evaluate(evalJS).catch(e=>({evalErr:String(e).slice(0,400)}));
await sleep(1600);
const stats = await page.evaluate(()=>({stats:window.__stats||null, state:window.__game?.G.state,
  stage:window.__game?.G.stage, weather:window.__game?.weather.type,
  bossHp:window.__game?.bossState?.hp, bossMax:window.__game?.bossState?.max})).catch(()=>null);
fs.mkdirSync(path.join(ROOT,'shots'), { recursive:true });
await page.screenshot({ path:path.join(ROOT,'shots',`${name}.png`) });
console.log(JSON.stringify({ name, stats, probe, errs }, null, 1));
await browser.close();
