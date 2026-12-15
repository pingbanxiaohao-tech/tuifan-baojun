import puppeteer from '/home/hatch/workspace/bearing-film/bearing/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html':'text/html', '.js':'text/javascript', '.jpg':'image/jpeg', '.png':'image/png' };
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/opt/meta-chromium/chrome', headless:true,
  args:['--enable-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage','--no-sandbox',
    '--hatch-webgl-allowed-domains-file=/home/hatch/workspace/bearing-film/webgl-domains.txt',
    '--hatch-webgl-allowed-domains-sha256=c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e'] });
async function page(qs) {
  const p = await browser.newPage(); p.errs = [];
  p.on('pageerror', e=>p.errs.push(String(e).slice(0,250)));
  await p.setViewport({ width:1152, height:648 });
  await p.setRequestInterception(true);
  p.on('request', req => { const u = new URL(req.url());
    if (u.hostname !== 'example.com') return req.continue();
    const f = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory())
      return req.respond({ status:404, body:'nf' });
    req.respond({ status:200, contentType:MIME[path.extname(f)]||'application/octet-stream', body:fs.readFileSync(f) }); });
  await p.goto(`http://example.com/index.html${qs}`, { waitUntil:'load', timeout:60000 });
  return p;
}
const out = {};
// menu: no stage select, sequential label from save
let p = await page('?q=low');
await p.waitForFunction('window.__game', { timeout:60000 }); await sleep(500);
out.menu = await p.evaluate(async () => {
  document.getElementById('btn-start').click();
  await new Promise(r=>setTimeout(r,300));
  return { stageBtns: document.querySelectorAll('[id^="btn-stage"]').length,
    entry: document.getElementById('btn-to-intro').textContent,
    note: document.getElementById('progress-note').textContent };
});
await p.screenshot({ path:path.join(ROOT,'shots','layout-menu-seq.png') });
// win stage1 -> unlock 2, save records stage; entry label advances
out.seq = await p.evaluate(async () => {
  const g = window.__game;
  document.getElementById('btn-to-intro').click();
  document.getElementById('btn-fight').click();
  await new Promise(r=>{ const iv=setInterval(()=>{ if(g.G.state==='fight'){clearInterval(iv);r();} },200); });
  const before = JSON.parse(localStorage.getItem('tyrant_fps_combat_v3')||'{}');
  g.endStage(true);
  const after = JSON.parse(localStorage.getItem('tyrant_fps_combat_v3')||'{}');
  return { enteredStage: g.G.stage, saveStageOnEnter: before.stage, unlockedAfterWin: after.unlockedStage, saveStageAfterWin: after.stage };
});
out.menuErrs = p.errs; await p.close();
// sunny stage3 (grim stage): sun visible + bright
p = await page('?shot=midfield&stage=3&q=high&weather=sunny');
await p.waitForFunction('window.__game && window.__game.G.state==="fight"', { timeout:60000 });
await sleep(2500);
out.sunny = await p.evaluate(() => { const g = window.__game;
  window.__pin = setInterval(()=>{ g.G.pos.set(0,2.0,52); g.G.yaw=0.35; g.G.pitch=0.22; g.G.vy=0; },16);
  return { type: g.weather.type, sunCoreOp: window.__sunCore?.material.opacity,
    sunHaloOp: window.__sunHalo?.material.opacity }; });
await sleep(600);
await p.screenshot({ path:path.join(ROOT,'shots','layout-stage3-sunny.png') });
out.sunnyErrs = p.errs; await p.close();
await browser.close();
console.log(JSON.stringify(out, null, 1));
