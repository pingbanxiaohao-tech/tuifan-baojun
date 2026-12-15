// 全方位优化探针: 七关 fight/HP/道具/阴影强度/无第三人称/截图
import puppeteer from '/home/hatch/workspace/bearing-film/bearing/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = process.env.ROOT || path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html':'text/html', '.js':'text/javascript' };
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/opt/meta-chromium/chrome', headless:true, protocolTimeout:600000,
  args:['--enable-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage','--no-sandbox',
    '--hatch-webgl-allowed-domains-file=/home/hatch/workspace/bearing-film/webgl-domains.txt',
    '--hatch-webgl-allowed-domains-sha256=c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e'] });
const p = await browser.newPage(); const errs = [];
p.on('console',m=>console.log('console',m.type(),m.text().slice(0,200))); p.on('pageerror', e=>errs.push(String(e).slice(0,250)));
await p.setViewport({width:960,height:540});
await p.setRequestInterception(true);
p.on('request', req => { const u = new URL(req.url());
  if (u.hostname !== 'example.com') return req.continue();
  const f = path.join(ROOT, decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory())
    return req.respond({ status:404, body:'nf' });
  req.respond({ status:200, contentType:MIME[path.extname(f)]||'application/octet-stream', body:fs.readFileSync(f) }); });
const R = {};
for (let st=(+process.env.START||1); st<=(+process.env.STAGES||7); st++) {
  await p.goto(`http://example.com/index.html?shot=fight&stage=${st}&q=low&weather=sunny`, { waitUntil:'load', timeout:60000 });
  await p.waitForFunction('window.__game && window.__game.G.state==="fight"', { timeout:120000 });
  await sleep(2500);
  R[st] = await p.evaluate(() => { const g=window.__game;
    return { state:g.G.state, stage:g.G.stage, bossHp:g.bossState?.hp, bossMax:g.bossState?.max,
      phProps:window.__phProps, btnThird:!!document.getElementById('btn-third'),
      stats:window.__stats, exposure:undefined }; });
  await p.screenshot({ path: path.join(ROOT,'shots',`optimize-stage${st}.png`) });
  console.log(st, JSON.stringify(R[st]));
}
R.errs = errs;
console.log(JSON.stringify(R));
await browser.close();
