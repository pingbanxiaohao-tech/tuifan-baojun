// 移除第三人称探针: 无视角按钮/V键无效/相机第一人称/ADS翻滚死亡重开无偏移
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
await p.evaluateOnNewDocument(() => { // 旧存档带 third 键位, 应被清理不报错
  localStorage.setItem('tyrant_mf_keybinds', JSON.stringify({third:'KeyV',forward:'KeyW'})); });
await p.setRequestInterception(true);
p.on('request', req => { const u = new URL(req.url());
  if (u.hostname !== 'example.com') return req.continue();
  const f = path.join(ROOT, decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory())
    return req.respond({ status:404, body:'nf' });
  req.respond({ status:200, contentType:MIME[path.extname(f)]||'application/octet-stream', body:fs.readFileSync(f) }); });
await p.goto('http://example.com/index.html?shot=fight&q=low&weather=sunny', { waitUntil:'load', timeout:60000 });
await p.waitForFunction('window.__game && window.__game.G.state==="fight"', { timeout:120000 });
await sleep(1500);
const snap = () => p.evaluate(() => { const g=window.__game;
  return { btnThird: !!document.getElementById('btn-third'),
    thirdPerson: g.thirdPerson, playerVisible: g.player?.group.visible,
    fpVisible: g.fpBody?.group.visible,
    cam: g.camera.position.toArray().map(v=>+v.toFixed(2)),
    pos: g.G.pos.toArray().map(v=>+v.toFixed(2)),
    kbText: document.body.innerText.includes('第三人称'),
    state: g.G.state, hp: g.G.hp }; });
const R = { before: await snap() };
await p.keyboard.press('KeyV'); await sleep(600);
R.afterV = await snap();
await p.evaluate(() => { window.__game.toggleAds(); }); await sleep(500);
R.ads = await snap();
await p.evaluate(() => { window.__game.toggleAds();
  dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE'})); }); await sleep(700);
R.roll = await snap();
await p.screenshot({ path: path.join(ROOT,'shots','nothird-stage1-fp.png') });
// 死亡重开
await p.evaluate(() => { const g=window.__game; g.hurtPlayer(99999, null); });
await sleep(1200);
R.dead = await snap();
await p.evaluate(async () => { await window.__game.buildStage(1); });
await sleep(1500);
R.restart = await snap();
R.errs = errs;
console.log(JSON.stringify(R, null, 1));
await browser.close();
