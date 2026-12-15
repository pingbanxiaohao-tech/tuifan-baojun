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
const out = {};
for (let stage = 1; stage <= 6; stage++) {
  const page = await browser.newPage(); const errs = [];
  page.on('pageerror', e=>errs.push(String(e).slice(0,250)));
  await page.setViewport({ width:1152, height:648 });
  await page.setRequestInterception(true);
  page.on('request', req => { const u = new URL(req.url());
    if (u.hostname !== 'example.com') return req.continue();
    const p = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory())
      return req.respond({ status:404, body:'nf' });
    req.respond({ status:200, contentType:MIME[path.extname(p)]||'application/octet-stream',
      body:fs.readFileSync(p) }); });
  await page.goto(`http://example.com/index.html?shot=midfield&stage=${stage}&q=high&weather=sunny`, { waitUntil:'load', timeout:60000 });
  await page.waitForFunction('window.__game && window.__game.G.state==="fight"', { timeout:60000 });
  await sleep(700);
  out[stage] = await page.evaluate(() => { const g = window.__game;
    // center lane clearance: colliders intruding |x|<5 between spawn and boss
    const lane = g.stage.colliders.filter(c => Math.abs(c.x) < 5 + (c.hw||c.r||0) && c.z > -46 && c.z < 52 && Math.abs(c.x) - (c.hw||c.r||0) < 4.2);
    return { colliders: g.stage.colliders.length, laneBlockers: lane, bossHp: g.bossState.hp,
      explosives: g.stage.explosives.length, crates: g.stage.ammoCrates.length }; });
  await page.evaluate(() => { const g = window.__game;
    g.weaponModels.forEach(w=>w.visible=false);
    window.__pin = setInterval(()=>{ g.G.pos.set(0,2.0,52); g.G.yaw=0; g.G.pitch=-0.03; g.G.vy=0; },16); });
  await sleep(450);
  await page.screenshot({ path:path.join(ROOT,'shots',`layout-stage${stage}-spawn.png`) });
  await page.evaluate(() => { const g = window.__game; clearInterval(window.__pin);
    window.__pin = setInterval(()=>{ g.G.pos.set(38,52,78); g.G.yaw=0.42; g.G.pitch=-0.62; g.G.vy=0; },16); });
  await sleep(450);
  await page.screenshot({ path:path.join(ROOT,'shots',`layout-stage${stage}-aerial.png`) });
  out[stage].errs = errs;
  await page.close();
}
await browser.close();
console.log(JSON.stringify(out, null, 1));
