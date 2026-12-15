// 3A phase1 probe: 4 quality tiers, SSAO ultra only, color grade, stage7 regression.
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
  const p = await browser.newPage(); const errs = [];
  p.on('pageerror', e=>errs.push(String(e).slice(0,300)));
  p.on('console', m=>{ if (m.type()==='error') errs.push(m.text().slice(0,300)); });
  await p.setViewport({ width:480, height:270, isMobile:true, hasTouch:true, deviceScaleFactor:1 });
  await p.setRequestInterception(true);
  p.on('request', req => { const u = new URL(req.url());
    if (u.hostname !== 'example.com') return req.continue();
    const fp = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory())
      return req.respond({ status:404, body:'nf' });
    req.respond({ status:200, contentType:MIME[path.extname(fp)]||'application/octet-stream', body:fs.readFileSync(fp) }); });
  await p.goto(`http://example.com/index.html${qs}`, { waitUntil:'load', timeout:60000 });
  await p.waitForFunction('window.__game && window.__game.G.state==="fight"', { timeout:60000 });
  await sleep(700);
  return { p, errs };
}
const out = {};
{ // stage1 high -> ultra -> low -> medium -> high switching
  const { p, errs } = await page('?shot=boss&q=high');
  await p.screenshot({ path:path.join(ROOT,'shots/phase1-stage1-high.png') });
  out.switching = await p.evaluate(async () => {
    const g = window.__game, res = {}; g.SET.autoQ=false;
    const snap = () => ({ q:g.quality, passes:g.composer.passes.map(x=>x.constructor.name),
      ssao:!!g.ssaoPass, grade:g.gradePass?.uniforms.uStrength.value,
      tint:g.gradePass?.uniforms.uTint.value.toArray().map(v=>+v.toFixed(2)),
      bossHp:g.bossState.hp, state:g.G.state });
    res.high = snap();
    g.applyQuality('ultra'); await new Promise(r=>setTimeout(r,350)); res.ultra = snap();
    g.applyQuality('low'); await new Promise(r=>setTimeout(r,250)); res.low = snap();
    g.applyQuality('medium'); await new Promise(r=>setTimeout(r,250)); res.medium = snap();
    g.applyQuality('ultra'); await new Promise(r=>setTimeout(r,350)); res.ultra2 = snap();
    res.ultraBtn = !!document.querySelector('[data-q="ultra"]');
    res.ultraBtnText = document.querySelector('[data-q="ultra"]')?.textContent;
    return res;
  });
  
  out.errs1 = errs; console.log('SWITCH',JSON.stringify(out)); await p.close();
}
{ // stage7 ultra regression (boss 26000, grade tint cold)
  const { p, errs } = await page('?shot=boss&stage=7&q=high');
  out.stage7 = await p.evaluate(async () => { const g = window.__game; g.SET.autoQ=false; g.applyQuality('ultra'); await new Promise(r=>setTimeout(r,600));
    return { q:g.quality, ssao:!!g.ssaoPass, bossHp:g.bossState.hp, stage:g.G.stage,
      tint:g.gradePass.uniforms.uTint.value.toArray().map(v=>+v.toFixed(2)),
      stats:window.__stats }; });
  
  out.errs7 = errs; await p.close();
}
{ // stage3 high (swamp tint) + fire/reload sanity
  const { p, errs } = await page('?shot=boss&stage=3&q=high');
  out.stage3 = await p.evaluate(async () => { const g = window.__game;
    const hp0 = g.bossState.hp; g.fire(); await new Promise(r=>setTimeout(r,400));
    return { bossHp:hp0, tint:g.gradePass.uniforms.uTint.value.toArray().map(v=>+v.toFixed(2)),
      mag:g.G.mag[g.G.weapon], state:g.G.state }; });
  out.errs3 = errs; await p.close();
}
console.log(JSON.stringify(out, null, 1));
await browser.close();
