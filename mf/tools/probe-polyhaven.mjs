// Poly Haven 接入探针: 七关进入/道具数/环境光/截图/网格数/帧耗时
import puppeteer from '/home/hatch/workspace/bearing-film/bearing/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html':'text/html', '.js':'text/javascript', '.jpg':'image/jpeg', '.png':'image/png', '.webp':'image/webp' };
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const STAGES = (process.env.STAGES || '1,2,3,4,5,6,7').split(',').map(Number);
const results = {};
for (const stage of STAGES) {
  const browser = await puppeteer.launch({ executablePath:'/opt/meta-chromium/chrome', headless:true, protocolTimeout:900000,
    args:['--enable-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
      '--disable-dev-shm-usage','--no-sandbox','--autoplay-policy=no-user-gesture-required',
      '--hatch-webgl-allowed-domains-file=/home/hatch/workspace/bearing-film/webgl-domains.txt',
      '--hatch-webgl-allowed-domains-sha256=c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e'] });
  const page = await browser.newPage(); const errs = [];
  page.on('crash', () => console.log(stage, 'PAGE CRASH'));
  page.on('pageerror', e=>errs.push(String(e).slice(0,250)));
  page.on('console', m=>{ if (m.type()==='error') errs.push(m.text().slice(0,250)); });
  await page.setViewport({ width:640, height:360, isMobile:true, hasTouch:true });
  await page.setRequestInterception(true);
  page.on('request', req => { const u = new URL(req.url());
    if (u.hostname !== 'example.com') return req.continue();
    const p = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) {
      console.log('404', u.pathname); return req.respond({ status:404, body:'nf' }); }
    req.respond({ status:200, contentType:MIME[path.extname(p)]||'application/octet-stream',
      body:fs.readFileSync(p) }); });
  const t0 = Date.now();
  try {
    await page.goto(`http://example.com/index.html?shot=fight&stage=${stage}&q=low&weather=sunny`, { waitUntil:'load', timeout:60000 });
    await page.waitForFunction('window.__game && window.__game.G.state==="fight"', { timeout:300000, polling:1000 });
    await sleep(2000);
    const info = await page.evaluate(async () => {
      const g = window.__game;
      let meshes = 0, tris = 0;
      g.scene.traverse(o => { if (o.isMesh && o.visible) { meshes++;
        const geo = o.geometry; if (geo) tris += (geo.index ? geo.index.count : geo.attributes.position?.count || 0) / 3; } });
      return { state: g.G.state, stage: g.G.stage, bossHp: g.bossState?.hp, phProps: window.__phProps,
        phEnv: window.__phEnv, envI: +g.scene.environmentIntensity.toFixed(2),
        colliders: g.stage?.colliders?.length, meshes, tris: Math.round(tris) };
    });
    results[stage] = { loadMs: Date.now()-t0, ...info, errs };
    console.log(stage, JSON.stringify(results[stage]));
    try { await page.screenshot({ path: path.join(ROOT, 'shots', `polyhaven-stage${stage}.png`) }); }
    catch (e) { results[stage].shotError = String(e).slice(0,160); console.log(stage, 'shot fail'); }
  } catch (e) { results[stage] = { error: String(e).slice(0,300), errs }; console.log(stage, JSON.stringify(results[stage])); }
  try { await browser.close(); } catch {}
  fs.writeFileSync(path.join(ROOT,'shots','polyhaven-probe.json'), JSON.stringify(results,null,1));
}
const bad = Object.values(results).filter(r=>r.error || (r.errs&&r.errs.length));
console.log('DONE bad=', bad.length);
