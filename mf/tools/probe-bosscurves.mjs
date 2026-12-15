// Mesh2Motion Boss曲线探针: 七关fight零报错/Boss HP/曲线层存在/关节角度变化/截图
import puppeteer from '/home/hatch/workspace/bearing-film/bearing/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html':'text/html', '.js':'text/javascript' };
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/opt/meta-chromium/chrome', headless:true, protocolTimeout:600000,
  args:['--enable-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage','--no-sandbox',
    '--hatch-webgl-allowed-domains-file=/home/hatch/workspace/bearing-film/webgl-domains.txt',
    '--hatch-webgl-allowed-domains-sha256=c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e'] });
const p = await browser.newPage(); const errs = [];
p.on('pageerror', e=>errs.push(String(e).slice(0,250)));
await p.setViewport({width:960,height:540});
await p.setRequestInterception(true);
p.on('request', req => { const u = new URL(req.url());
  if (u.hostname !== 'example.com') return req.continue();
  const f = path.join(ROOT, decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory())
    return req.respond({ status:404, body:'nf '+u.pathname });
  req.respond({ status:200, contentType:MIME[path.extname(f)]||'application/octet-stream', body:fs.readFileSync(f) }); });
const HP=[7680,10560,12960,12000,17280,21600,26000];
for (let stage=(+process.env.STAGE||1); stage<=(+process.env.STAGE||7); stage++) {
  await p.goto(`http://example.com/index.html?shot=fight&stage=${stage}&q=low&weather=sunny`, { waitUntil:'load', timeout:60000 });
  await p.waitForFunction('window.__game && window.__game.G.state==="fight"', { timeout:300000 });
  await sleep(2500);
  const snap = () => p.evaluate(() => { const g=window.__game, b=g.boss;
    const ang=k=>b?.parts?.[k]?Math.round(2*Math.acos(Math.min(1,Math.abs(b.parts[k].quaternion.w)))*180/Math.PI):null;
    return { state:g.G.state, hp:g.bossState?.hp, curve:!!g.bossCurve,
      hipL:ang('hipL'), hipR:ang('hipR'), shL:ang('shoulderL'), jaw:ang('jaw') }; });
  const a=await snap(); await sleep(900); const b=await snap();
  console.log('stage',stage,JSON.stringify(a),'->',JSON.stringify(b),'hpOk',a.hp===HP[stage-1]);
  await p.screenshot({ path:path.join(ROOT,'shots',`bosscurve-stage${stage}.png`) });
}
console.log('errs',errs);
await browser.close();
