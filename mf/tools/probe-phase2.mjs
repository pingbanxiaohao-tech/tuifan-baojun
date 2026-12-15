// 3A phase 2 probe: textures/normals/PBR audit + screenshots.
// Usage: node tools/probe-phase2.mjs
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
const browser = await puppeteer.launch({ executablePath:'/opt/meta-chromium/chrome', headless:true, protocolTimeout:600000,
  args:['--enable-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage','--no-sandbox',
    '--hatch-webgl-allowed-domains-file=/home/hatch/workspace/bearing-film/webgl-domains.txt',
    '--hatch-webgl-allowed-domains-sha256=c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e'] });
fs.mkdirSync(path.join(ROOT,'shots'), { recursive:true });
const results = {};
for (const [name, qs] of [
  ['stage1-fight', '?shot=fight&stage=1&q=high&weather=sunny'],
  ['stage1-boss', '?shot=boss&stage=1&q=high&weather=sunny'],
  ['stage4-boss', '?shot=boss&stage=4&q=high&weather=sunny'],
  ['stage5-boss', '?shot=boss&stage=5&q=high&weather=sunny'],
  ['stage7-boss', '?shot=boss&stage=7&q=high&weather=sunny'],
]) {
  const page = await browser.newPage(); const errs = [], bad = [];
  page.on('pageerror', e=>errs.push(String(e).slice(0,300)));
  page.on('console', m=>{ if (m.type()==='error') errs.push(m.text().slice(0,300)); });
  page.on('response', r=>{ if (r.status()>=400) bad.push(r.status()+' '+r.url()); });
  page.on('requestfailed', r=>bad.push('FAIL '+r.url()));
  await page.setViewport({ width:844, height:390, isMobile:true, hasTouch:true, deviceScaleFactor:1 });
  await serveLocal(page);
  const t0 = Date.now();
  await page.goto(`http://example.com/index.html${qs}`, { waitUntil:'load', timeout:60000 });
  await page.waitForFunction('window.__ready===true', { timeout:150000 }).catch(()=>{});
  await sleep(1100);
  const audit = await page.evaluate(() => {
    const g = window.__game; if (!g) return null;
    const out = { mats:0, normal:0, rough:0, metal:0, bump:0, clearcoat:0, physical:0, sizes:{}, normalSizes:{}, state:g.G.state, stage:g.G.stage };
    const seen = new Set();
    const visit = o => { (o.children||[]).forEach(visit);
      const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      for (const m of ms) { if (seen.has(m.uuid)) continue; seen.add(m.uuid); out.mats++;
        if (m.normalMap) out.normal++; if (m.roughnessMap) out.rough++;
        if (m.metalnessMap) out.metal++; if (m.bumpMap) out.bump++;
        if ((m.clearcoat||0)>0) out.clearcoat++; if (m.isMeshPhysicalMaterial) out.physical++;
        const ni = m.normalMap && m.normalMap.image;
        if (ni && ni.width) out.normalSizes[ni.width+'x'+ni.height] = (out.normalSizes[ni.width+'x'+ni.height]||0)+1;
        const im = m.map && m.map.image;
        if (im && im.width) out.sizes[im.width+'x'+im.height] = (out.sizes[im.width+'x'+im.height]||0)+1; } };
    if (g.scene) visit(g.scene);
    return out;
  }).catch(e=>String(e).slice(0,200));
  results[name] = { loadMs: Date.now()-t0, stats: await page.evaluate(()=>window.__stats||null).catch(()=>null),
    audit, errs, bad };
  await page.screenshot({ path:path.join(ROOT,'shots',`phase2-${name}.png`) });
  await page.close();
}
await browser.close();
console.log(JSON.stringify(results, null, 1));
