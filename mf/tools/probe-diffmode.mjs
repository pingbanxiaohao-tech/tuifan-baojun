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
const p = await browser.newPage(); const errs = [];
p.on('pageerror', e=>errs.push(String(e).slice(0,250)));
await p.setViewport({ width:1152, height:648 });
await p.evaluateOnNewDocument(() => {
  localStorage.setItem('tyrant_lang','zh');
  localStorage.setItem('tyrant_fps_combat_v3', JSON.stringify({
    ammo:[11,8,5,40,30], reserve:[99,120,80,160,80], armor:80, score:1234,
    bossKills:2, unlockedStage:3, stage:3, diff:2, weapon:0, runT:60 }));
});
await p.setRequestInterception(true);
p.on('request', req => { const u = new URL(req.url());
  if (u.hostname !== 'example.com') return req.continue();
  const f = path.join(ROOT, decodeURIComponent(u.pathname));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory())
    return req.respond({ status:404, body:'nf' });
  req.respond({ status:200, contentType:MIME[path.extname(f)]||'application/octet-stream', body:fs.readFileSync(f) }); });
await p.goto('http://example.com/index.html?q=low', { waitUntil:'load', timeout:60000 });
await p.waitForFunction('window.__game', { timeout:60000 }); await sleep(400);
const out = {};
out.continueMode = await p.evaluate(async () => {
  const menuHas = !!document.querySelector('#menu #btn-mode-continue, #menu #btn-continue-menu, #menu #btn-restart-menu');
  document.getElementById('btn-start').click();
  await new Promise(r=>setTimeout(r,250));
  const diffs = [...document.querySelectorAll('[data-diff]')];
  const before = { menuHas,
    diffVisible: !document.getElementById('diff').classList.contains('hidden'),
    contText: document.getElementById('btn-mode-continue').textContent,
    contOn: document.getElementById('btn-mode-continue').classList.contains('on'),
    disabled: diffs.map(d=>d.disabled), selected: diffs.findIndex(d=>d.classList.contains('on')),
    note: document.getElementById('diff-mode-note').textContent,
    go: document.getElementById('btn-to-intro').textContent };
  diffs[0].click(); // disabled: must not change
  before.selectedAfterClick = diffs.findIndex(d=>d.classList.contains('on'));
  document.getElementById('btn-to-intro').click();
  await new Promise(r=>setTimeout(r,250));
  const g = window.__game;
  return { ...before, intro: !document.getElementById('intro').classList.contains('hidden'),
    stage: g.G.stage, diff: g.G.diff, gold: g.G.gold, mag0: g.G.mag[0], reserve0: g.G.reserve[0] };
});
await p.screenshot({ path:path.join(ROOT,'shots','diffmode-intro.png') });
out.restartMode = await p.evaluate(async () => {
  document.getElementById('btn-intro-back').click();
  await new Promise(r=>setTimeout(r,200));
  document.getElementById('btn-mode-restart').click();
  const diffs = [...document.querySelectorAll('[data-diff]')];
  const before = { disabled: diffs.map(d=>d.disabled),
    note: document.getElementById('diff-mode-note').textContent,
    go: document.getElementById('btn-to-intro').textContent };
  diffs[0].click(); // easy selectable on restart
  before.selected = diffs.findIndex(d=>d.classList.contains('on'));
  window.confirm = () => true;
  document.getElementById('btn-to-intro').click();
  await new Promise(r=>setTimeout(r,250));
  const g = window.__game, save = JSON.parse(localStorage.getItem('tyrant_fps_combat_v3'));
  return { ...before, intro: !document.getElementById('intro').classList.contains('hidden'),
    stage: g.G.stage, diff: g.G.diff, gold: g.G.gold, mag0: g.G.mag[0], reserve0: g.G.reserve[0],
    saveDiff: save.diff, saveStage: save.stage, saveScore: save.score };
});
out.english = await p.evaluate(async () => {
  document.getElementById('btn-intro-back').click();
  document.getElementById('btn-diff-back').click();
  document.querySelector('#langseg-menu [data-lang="en"]').click();
  document.getElementById('btn-start').click();
  await new Promise(r=>setTimeout(r,250));
  return { restart: document.getElementById('btn-mode-restart').textContent,
    contHidden: document.getElementById('btn-mode-continue').classList.contains('hidden'),
    note: document.getElementById('diff-mode-note').textContent,
    go: document.getElementById('btn-to-intro').textContent,
    diffs: [...document.querySelectorAll('[data-diff]')].map(d=>d.textContent) };
});
await p.screenshot({ path:path.join(ROOT,'shots','diffmode-en.png') });
out.errs = errs;
await browser.close();
console.log(JSON.stringify(out, null, 1));
const ok = !out.continueMode.menuHas && out.continueMode.disabled.every(Boolean)
  && out.continueMode.selected === 2 && out.continueMode.selectedAfterClick === 2
  && out.continueMode.stage === 3 && out.continueMode.diff === 2 && out.continueMode.gold === 1234
  && out.restartMode.disabled.every(d=>!d) && out.restartMode.selected === 0
  && out.restartMode.stage === 1 && out.restartMode.diff === 0 && out.restartMode.gold === 0
  && out.restartMode.mag0 === 30 && out.restartMode.reserve0 === 180 && out.restartMode.saveDiff === 0
  && out.english.restart === 'Restart' && errs.length === 0;
console.log(ok ? 'DIFFMODE PASS' : 'DIFFMODE FAIL');
process.exit(ok ? 0 : 1);
