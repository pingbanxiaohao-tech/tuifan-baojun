// 暴雨天空压暗探针: 晴/小雨/暴雨同机位 + 七关暴雨/暴风雪/沙尘暴天空 + 闪电无黑帧
import puppeteer from '/home/hatch/workspace/bearing-film/bearing/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html':'text/html', '.js':'text/javascript' };
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/opt/meta-chromium/chrome', headless:true, protocolTimeout:900000,
  args:['--enable-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage','--no-sandbox',
    '--hatch-webgl-allowed-domains-file=/home/hatch/workspace/bearing-film/webgl-domains.txt',
    '--hatch-webgl-allowed-domains-sha256=c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e'] });
async function page(qs) {
  const p = await browser.newPage(); p.errs = [];
  p.on('pageerror', e=>p.errs.push(String(e).slice(0,250)));
  await p.setViewport({width:844,height:390});
  await p.setRequestInterception(true);
  p.on('request', req => { const u = new URL(req.url());
    if (u.hostname !== 'example.com') return req.continue();
    const f = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory())
      return req.respond({ status:404, body:'nf' });
    req.respond({ status:200, contentType:MIME[path.extname(f)]||'application/octet-stream', body:fs.readFileSync(f) }); });
  await p.goto(`http://example.com/index.html${qs}`, { waitUntil:'load', timeout:60000 });
  await p.waitForFunction('window.__game && window.__game.G.state==="fight"', { timeout:90000 });
  return p;
}
const R = {};
async function shot(name, qs) {
  const p = await page(qs);
  await sleep(1500);
  R[name] = await p.evaluate(() => { const g = window.__game;
    g.G.pos.set(0,1.72,52); g.G.yaw=0.15; g.G.pitch=0.32;
    return { type:g.weather.type, stage:g.G.stage,
      sunCoreOp:+(window.__sunCore?.material.opacity??-1).toFixed(3),
      sunCoreVis:window.__sunCore?.visible,
      cloudCol:window.__clouds?.[0]?.material.color.getHexString(),
      cloudOp:+(window.__clouds?.[0]?.material.opacity??-1).toFixed(3) }; });
  await sleep(700);
  await p.screenshot({ path:path.join(ROOT,'shots',`stormsky-${name}.png`) });
  R[name].errs = p.errs; await p.close();
  console.log(name, JSON.stringify(R[name]));
}
for (const w of ['sunny','drizzle','storm'])
  await shot(`stage1-${w}`, `?shot=midfield&stage=1&q=high&weather=${w}`);
for (const st of [6,7])
  await shot(`stage${st}-storm`, `?shot=midfield&stage=${st}&q=high&weather=storm`);
// 闪电无黑帧
{
  const p = await page('?shot=midfield&stage=1&q=high&weather=storm');
  await sleep(2200);
  await p.evaluate(() => { const g=window.__game; g.G.pos.set(0,1.72,52); g.G.yaw=0; g.G.pitch=0.1; });
  for (let i=0;i<8;i++) {
    if (i===2||i===5) await p.evaluate(() => window.__game.strikeLightning());
    await sleep(90);
    await p.screenshot({ path:path.join(ROOT,'shots',`stormsky-lightning-${i}.png`) });
  }
  R.lightning = { errs:p.errs }; await p.close();
  console.log('lightning', JSON.stringify(R.lightning));
}
await browser.close();
console.log('DONE');
