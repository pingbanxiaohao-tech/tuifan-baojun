// 平板模糊+掉帧+人物糊探针。无头软件渲染跑不动平板原生分辨率全屏, 故:
// 1) 平板CSS视口+DPR覆写测各档/模式实际buffer像素(逻辑值, 与真机同公式)
// 2) 人物近景 shot=third 同机位截图(修复前后 ROOT_ENV 对比)
// 3) 自适应降/升序列 4) 七关抽查。帧耗时仅相对指标。
import puppeteer from '/home/hatch/workspace/bearing-film/bearing/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = process.env.ROOT_ENV || path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TAG = process.env.TAG || 'after';
const MIME = { '.html':'text/html', '.js':'text/javascript' };
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/opt/meta-chromium/chrome', headless:true, protocolTimeout:600000,
  args:['--enable-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage','--no-sandbox',
    '--hatch-webgl-allowed-domains-file=/home/hatch/workspace/bearing-film/webgl-domains.txt',
    '--hatch-webgl-allowed-domains-sha256=c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e'] });
async function page(qs, vp, fakeDpr=null, waitFight=true) {
  const p = await browser.newPage(); p.errs = [];
  p.on('pageerror', e=>p.errs.push(String(e).slice(0,250)));
  await p.setViewport(vp);
  if (fakeDpr) await p.evaluateOnNewDocument(d => {
    Object.defineProperty(window,'devicePixelRatio',{get:()=>d});
    Object.defineProperty(screen,'width',{get:()=>1138});
    Object.defineProperty(screen,'height',{get:()=>712});
    Object.defineProperty(navigator,'maxTouchPoints',{get:()=>5});
  }, fakeDpr);
  await p.setRequestInterception(true);
  p.on('request', req => { const u = new URL(req.url());
    if (u.hostname !== 'example.com') return req.continue();
    const f = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory())
      return req.respond({ status:404, body:'nf' });
    req.respond({ status:200, contentType:MIME[path.extname(f)]||'application/octet-stream', body:fs.readFileSync(f) }); });
  await p.goto(`http://example.com/index.html${qs}`, { waitUntil:'load', timeout:60000 });
  await p.waitForFunction(waitFight ? 'window.__game && window.__game.G.state==="fight"' : '!!window.__game', { timeout:120000 });
  return p;
}
const R = { tag:TAG };
// 1) 平板 1138x712 DPR2.25 各模式/档 buffer (菜单态测公式, 不渲染全屏)
{
  const p = await page('?q=low&weather=sunny', {width:1138,height:712}, 2.25, false);
  await sleep(1500);
  R.tablet = await p.evaluate(() => { const g=window.__game, out={cls:g.deviceClass?.()||'n/a(旧版)'};
    for (const mode of ['smooth','balanced','clear']) { g.setResMode?.(mode); out[mode]={};
      for (const q of ['low','medium','high','ultra']) {
        const c=g.effectiveCfg?g.effectiveCfg(q):{...g.QUALITY[q],dpr:Math.min(devicePixelRatio,g.QUALITY[q].dpr)};
        const w=Math.round(innerWidth*c.dpr), h=Math.round(innerHeight*c.dpr);
        out[mode][q]={dpr:+c.dpr.toFixed(2),buf:`${w}x${h}`,mp:+(w*h/1e6).toFixed(2),samples:c.samples,shadow:c.shadow,bloom:c.bloom}; } }
    g.setResMode?.('balanced'); g.applyQuality('high');
    out.charTex=g.charTexInfo?.(); out.maxAniso=g.renderer.capabilities.getMaxAnisotropy();
    out.minimap=document.getElementById('minimap').width;
    return out; });
  // 自适应序列
  R.adaptive = await p.evaluate(async () => { const g=window.__game; const seq=[g.quality];
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    for (let k=0;k<2;k++){ g.autoQualityStep(30);g.autoQualityStep(30);g.autoQualityStep(30); seq.push(g.quality); await wait(3200); }
    for (let k=0;k<2;k++){ g.autoQualityStep(55);g.autoQualityStep(55);g.autoQualityStep(55); seq.push(g.quality); await wait(3200); }
    return seq; });
  R.tabletErrs=p.errs; await p.close(); console.error('tablet done',JSON.stringify(R.tablet),JSON.stringify(R.adaptive));
}
// 2) 手机 854x385 DPR3.75 (覆写) 不退步
{
  const p = await page('?q=low&weather=sunny', {width:854,height:385}, 3.75, false);
  await sleep(1200);
  R.phone = await p.evaluate(() => { const g=window.__game, out={cls:g.deviceClass?.()||'n/a'};
    for (const q of ['low','medium','high','ultra']) {
      const c=g.effectiveCfg?g.effectiveCfg(q):{dpr:Math.min(devicePixelRatio,g.QUALITY[q].dpr)};
      const w=Math.round(innerWidth*c.dpr), h=Math.round(innerHeight*c.dpr);
      out[q]={dpr:+c.dpr.toFixed(2),buf:`${w}x${h}`,mp:+(w*h/1e6).toFixed(2)}; }
    return out; });
  R.phoneErrs=p.errs; await p.close(); console.error('phone done',JSON.stringify(R.phone));
}
// 3) 人物近景 + 场景同机位
{
  const p = await page('?shot=third&stage=1&q=medium&weather=sunny', {width:844,height:390,deviceScaleFactor:1.5});
  await sleep(2200);
  await p.screenshot({ path:path.join(ROOT,'shots',`tablet-player-${TAG}.png`) });
  R.playerStats = await p.evaluate(() => window.__stats);
  R.playerErrs=p.errs; await p.close();
}
if (!process.env.QUICK) { R.stages={};
  for (let s=1;s<=7;s++) {
    const p = await page(`?shot=midfield&stage=${s}&q=medium&weather=sunny`, {width:844,height:390});
    await sleep(1300);
    R.stages[s]=await p.evaluate(()=>({stage:window.__game.G.stage,state:window.__game.G.state}));
    R.stages[s].errs=p.errs; await p.close();
  } }
await browser.close();
console.log(JSON.stringify(R,null,1));
