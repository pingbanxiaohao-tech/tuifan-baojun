// Headless screenshots + gameplay probes for multi-file stage 1.
// Usage: node tools/test.mjs
import puppeteer from '/home/hatch/workspace/bearing-film/bearing/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html':'text/html', '.js':'text/javascript', '.jpg':'image/jpeg', '.png':'image/png' };
async function serveLocal(page) {
  await page.setRequestInterception(true);
  page.on('request', req => { const u = new URL(req.url());
    if (u.hostname !== 'example.com') return req.continue();
    const p = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory())
      return req.respond({ status:404, body:'nf' });
    req.respond({ status:200, contentType:MIME[path.extname(p)]||'application/octet-stream',
      body:fs.readFileSync(p) }); });
}
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/opt/meta-chromium/chrome', headless:true,
  args:['--enable-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage','--no-sandbox',
    '--hatch-webgl-allowed-domains-file=/home/hatch/workspace/bearing-film/webgl-domains.txt',
    '--hatch-webgl-allowed-domains-sha256=c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e'] });
fs.mkdirSync(path.join(ROOT,'shots'), { recursive:true });
const results = {};
for (const [name, qs, vp] of (process.argv[2]==='probe' ? [] : [
  ['menu', '', { width:1152, height:648 }],
  ['loading', '?shot=loading', { width:1152, height:648 }],
  ['fight', '?shot=fight&q=high', { width:844, height:390, isMobile:true, hasTouch:true, deviceScaleFactor:2 }],
  ['boss-close', '?shot=boss&q=high', { width:844, height:390, isMobile:true, hasTouch:true, deviceScaleFactor:2 }],
  ['fx', '?shot=fx&q=high', { width:844, height:390, isMobile:true, hasTouch:true, deviceScaleFactor:2 }],
  ['phone', '?shot=fight&q=medium', { width:844, height:390, isMobile:true, hasTouch:true, deviceScaleFactor:2 }],
  ['hands-rifle', '?shot=hands&q=high&w=0', { width:844, height:390, isMobile:true, hasTouch:true, deviceScaleFactor:2 }],
  ['hands-shotgun', '?shot=hands&q=high&w=1', { width:844, height:390, isMobile:true, hasTouch:true, deviceScaleFactor:2 }],
  ['ads', '?shot=ads&q=high&w=0', { width:844, height:390, isMobile:true, hasTouch:true, deviceScaleFactor:2 }],
  ['boss-feet', '?shot=feet&q=high', { width:844, height:390, isMobile:true, hasTouch:true, deviceScaleFactor:2 }],
  ['player-third', '?shot=third&q=high', { width:844, height:390, isMobile:true, hasTouch:true, deviceScaleFactor:2 }],
  ['player-paper', '?shot=paper&q=high', { width:844, height:390, isMobile:true, hasTouch:true, deviceScaleFactor:2 }],
  ['player-lookdown', '?shot=lookdown&q=high', { width:844, height:390, isMobile:true, hasTouch:true, deviceScaleFactor:2 }],
]).filter(([n])=>!process.argv[2]||process.argv[2]==='probe'||process.argv[2].split(',').includes(n))) {
  const page = await browser.newPage(); const errs = [];
  page.on('pageerror', e=>errs.push(String(e).slice(0,300)));
  page.on('console', m=>{ if (m.type()==='error') errs.push(m.text().slice(0,300)); });
  await page.setViewport(vp); await serveLocal(page);
  await page.goto(`http://example.com/index.html${qs}`, { waitUntil:'load', timeout:60000 });
  await page.waitForFunction('window.__ready===true', { timeout:40000 }).catch(()=>{});
  await sleep(900);
  results[name] = { stats: await page.evaluate(()=>window.__stats||null).catch(()=>null), errs };
  await page.screenshot({ path:path.join(ROOT,'shots',`stage1-${name}.png`) });
  await page.close();
}
// gameplay probes
if (!process.argv[2] || process.argv[2]==='probe') {
const page = await browser.newPage(); const errs = [];
page.on('pageerror', e=>errs.push(String(e).slice(0,300)));
await page.setViewport({ width:1152, height:648 }); await serveLocal(page);
await page.goto('http://example.com/index.html?shot=fight&q=low', { waitUntil:'load', timeout:60000 });
await page.waitForFunction('window.__game && window.__game.G.state==="fight"', { timeout:60000 });
await sleep(600);
results.probe = await page.evaluate(async () => {
  const g = window.__game, out = {};
  out.state = g.G.state; out.bossHp = g.bossState.hp; out.bossMax = g.bossState.max;
  out.barrels = g.stage.explosives.length; out.crates = g.stage.ammoCrates.length;
  out.colliders = g.stage.colliders.length;
  // shoot boss body point-blank aim
  g.G.pos.set(0, 4.8, -20); g.G.yaw = 0; g.G.pitch = 0; g.G.fireCD = 0;
  const hp0 = g.bossState.hp; g.fire(); out.rifleDmg = hp0 - g.bossState.hp;
  // barrel explosion 400 center: teleport boss next to barrel0
  const b = g.stage.explosives[0];
  g.bossState.pos.set(b.position.x+2, 0, b.position.z);
  const hp1 = g.bossState.hp; g.explodeBarrel(b); out.barrelDmg = Math.round(hp1 - g.bossState.hp);
  // summon minion hp = boss/16
  g.summonMinions(2); out.minions = g.minions.length; out.minionHp = g.minions[0]?.hp;
  // weak exposed damage x4 via damageBoss path check combo
  out.combo = g.G.combo; out.mag = g.G.mag[0];
  return out;
});
results.probeErrs = errs;
await page.close(); }
await browser.close();
console.log(JSON.stringify(results, null, 1));
