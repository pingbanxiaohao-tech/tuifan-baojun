// 天气三问题探针: 雨天晴空/闪电黑屏/雨天掉帧 + 标语清理逐关截图 (2026-12-15)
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
async function page(qs, vp={width:844,height:390}) {
  const p = await browser.newPage(); p.errs = [];
  p.on('pageerror', e=>p.errs.push(String(e).slice(0,250)));
  await p.setViewport(vp);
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
// 1) 天空随天气: 晴/小雨/暴雨同机位截图 + 太阳/云数值
for (const w of ['sunny','drizzle','storm']) {
  const p = await page(`?shot=midfield&stage=1&q=high&weather=${w}`);
  await sleep(2600);
  R[w] = await p.evaluate(() => { const g = window.__game;
    g.G.pos.set(0,1.72,52); g.G.yaw=0.15; g.G.pitch=0.32;
    return { type:g.weather.type, sunCoreOp:+(window.__sunCore?.material.opacity??-1).toFixed(3),
      cloudOp:+(window.__clouds?.[0]?.material.opacity??-1).toFixed(3),
      cloudCol:window.__clouds?.[0]?.material.color.getHexString(),
      rain:g.rainInfo, stats:window.__stats }; });
  await sleep(700);
  await p.screenshot({ path:path.join(ROOT,'shots',`weather-stage1-${w}.png`) });
  R[w].errs = p.errs; await p.close();
}
// 2) 闪电亮度曲线: 暴雨强制多次闪电, 连续截图存档供亮度分析
{
  const p = await page('?shot=midfield&stage=1&q=high&weather=storm');
  await sleep(2200);
  await p.evaluate(() => { const g=window.__game; g.G.pos.set(0,1.72,52); g.G.yaw=0; g.G.pitch=0.1; });
  const frames = [];
  for (let i=0;i<10;i++) {
    if (i===2||i===6) await p.evaluate(() => window.__game.strikeLightning());
    await sleep(90);
    const f = path.join(ROOT,'shots',`weather-lightning-${i}.png`);
    await p.screenshot({ path:f }); frames.push(f);
  }
  R.lightning = { frames: frames.length, errs:p.errs };
  await p.close();
}
// 3) 雨天性能: 晴 vs 暴雨 draw calls / 雨丝数 / rAF 帧耗时(相对指标)
for (const w of ['sunny','storm']) {
  const p = await page(`?shot=midfield&stage=2&q=high&weather=${w}`, {width:1138,height:712});
  await sleep(3000);
  R['perf_'+w] = await p.evaluate(async () => { const g=window.__game;
    const t0=performance.now(); let n=0;
    await new Promise(r=>{ const step=()=>{ if(++n>=60) r(); else requestAnimationFrame(step); }; requestAnimationFrame(step); });
    return { frameMs:+((performance.now()-t0)/60).toFixed(1), stats:window.__stats, rain:g.rainInfo }; });
  R['perf_'+w].errs = p.errs; await p.close();
}
// 4) 七关截图(标语核对) + Boss HP
R.stages = {};
for (let s=1;s<=7;s++) {
  const p = await page(`?shot=midfield&stage=${s}&q=medium&weather=sunny`);
  await sleep(1800);
  R.stages[s] = await p.evaluate(() => { const g=window.__game;
    g.G.pos.set(0,1.72,52); g.G.yaw=0; g.G.pitch=0.05;
    return { stage:g.G.stage, bossHp:g.G.bossHp ?? g.boss?.hp ?? null }; });
  await sleep(500);
  await p.screenshot({ path:path.join(ROOT,'shots',`slogan-stage${s}.png`) });
  R.stages[s].errs = p.errs; await p.close();
}
await browser.close();
console.log(JSON.stringify(R, null, 1));
