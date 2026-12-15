// 音频系统探针: 离线渲染RMS/空间/配件/并发/总线持久化/七关进入/死亡重开非白屏
import puppeteer from '/home/hatch/workspace/bearing-film/bearing/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html':'text/html', '.js':'text/javascript', '.jpg':'image/jpeg', '.png':'image/png' };
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/opt/meta-chromium/chrome', headless:true, protocolTimeout:900000,
  args:['--enable-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage','--no-sandbox','--autoplay-policy=no-user-gesture-required',
    '--hatch-webgl-allowed-domains-file=/home/hatch/workspace/bearing-film/webgl-domains.txt',
    '--hatch-webgl-allowed-domains-sha256=c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e'] });
const page = await browser.newPage(); const errs = [];
page.on('pageerror', e=>errs.push(String(e).slice(0,300)));
page.on('console', m=>{ if (m.type()==='error') errs.push(m.text().slice(0,300)); });
await page.setViewport({ width:844, height:390, isMobile:true, hasTouch:true });
await page.setRequestInterception(true);
page.on('request', req => { const u = new URL(req.url());
  if (u.hostname !== 'example.com') return req.continue();
  const p = path.join(ROOT, decodeURIComponent(u.pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory())
    return req.respond({ status:404, body:'nf' });
  req.respond({ status:200, contentType:MIME[path.extname(p)]||'application/octet-stream',
    body:fs.readFileSync(p) }); });
const t0 = Date.now();
await page.goto('http://example.com/index.html?shot=fight&stage=1&q=low', { waitUntil:'load', timeout:60000 });
await page.waitForFunction('window.__game && window.__game.G.state==="fight"', { timeout:300000 });
const loadMs = Date.now() - t0;
await sleep(1200);
await page.evaluate(()=>{ window.__raf=requestAnimationFrame; window.requestAnimationFrame=()=>0; }); // 停渲染循环，离线音频独占CPU

const out = await page.evaluate(async () => {
  const g = window.__game, R = { loadMs: 0 };
  const am = await import('/src/audio-manager.js');
  R.exports = Object.keys(am);
  R.meleeNames = am.MELEE_SOUND_NAMES.flat().length;
  R.meleeUnique = new Set(am.MELEE_SOUND_NAMES.flat()).size;
  const kinds = [];
  for (let s=1;s<=7;s++) kinds.push('ambience:'+s);
  for (let s=1;s<=7;s++) for (const a of ['breath','step','windup','melee0','melee1','melee2','melee3','hit','hurt','enrage','death'])
    kinds.push(`boss:${s}:${a}`);
  for (let w=0;w<5;w++) kinds.push('gun:'+w);
  kinds.push('gun:0:suppressor','gun:0:brake','gun:0:flashHider');
  for (const m of ['concrete','metal','wood','glass','water']) kinds.push('material:'+m);
  kinds.push('explosion');
  for (let s=1;s<=7;s++) kinds.push(`music:${s}:battle`);
  kinds.push('music:1:entrance','music:1:enrage','music:1:victory','music:1:death');
  kinds.push('spatial:left','spatial:right','spatial:near','spatial:far','concurrency');
  R.probes = {};
  for (const k of kinds) {
    try { const r = await am.renderOfflineProbe(k);
      R.probes[k] = { rms:+(r.rms??0).toFixed(5), peak:+(r.peak??0).toFixed(3),
        l:+(r.leftRms??0).toFixed(5), r:+(r.rightRms??0).toFixed(5),
        active:r.active, max:r.max, dropped:r.dropped, stolen:r.stolen };
    } catch(e) { R.probes[k] = { error:String(e).slice(0,160) }; }
  }
  // 总线/静音/持久化（用游戏内 manager 若已集成，否则新建）
  const mgr = g.audio || am.createAudioManager({});
  mgr.ensure();
  mgr.setVolumes({ master:0.9, music:0.4, sfx:0.7, ambience:0.3, boss:0.85, muted:false });
  R.volumes = mgr.getVolumes();
  R.stats = mgr.stats();
  R.persisted = JSON.parse(localStorage.getItem('tyrant_mf_audio') || 'null');
  mgr.setVolumes({ muted:true }); R.mutedStats = mgr.stats();
  mgr.setVolumes({ muted:false });
  // 环境切换: 起1关 -> 切2关 -> 停
  mgr.startAmbience(1, {}); R.amb1 = mgr.stats().ambienceStage;
  mgr.startAmbience(2, {}); R.amb2 = mgr.stats().ambienceStage;
  mgr.stopAmbience(0.1);
  await new Promise(r=>setTimeout(r,350));
  R.ambStopped = mgr.stats().ambienceStage;
  // 音乐状态机
  mgr.startMusic(1,'entrance'); R.music1 = mgr.stats().musicState;
  mgr.setMusicState('battle'); R.music2 = mgr.stats().musicState;
  mgr.setMusicState('enrage'); R.music3 = mgr.stats().musicState;
  mgr.stopMusic(0.1);
  R.gameAudio = { hasManager: !!g.audio, state: g.audioState,
    ambienceStage: g.audio?.stats().ambienceStage, musicState: g.audio?.stats().musicState,
    logTail: g.audioLog.slice(-8).map(x=>x.kind) };
  return R;
});
out.loadMs = loadMs;

await page.evaluate(()=>{ window.requestAnimationFrame=window.__raf; });
// 七关进入 + 死亡重开非白屏（像素均值）
const stages = [];
for (let s=1;s<=7;s++) {
  const r = await page.evaluate(async (s) => {
    const g = window.__game;
    await g.buildStage(s);
    await new Promise(r=>setTimeout(r,600));
    const gl = g.renderer.getContext();
    g.renderer.render(g.scene, g.camera);
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    const px = new Uint8Array(4*64);
    gl.readPixels(Math.floor(w/2)-4, Math.floor(h/2)-4, 8, 8, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let sum=0; for (let i=0;i<px.length;i+=4) sum += (px[i]+px[i+1]+px[i+2])/3;
    return { stage:s, state:g.G.state, bossHp:g.bossState?.hp, centerMean:+(sum/64).toFixed(1),
      ambienceStage:g.audio?.stats().ambienceStage, musicState:g.audio?.stats().musicState };
  }, s);
  stages.push(r);
}
const death = await page.evaluate(async () => {
  const g = window.__game;
  await g.buildStage(2);
  await new Promise(r=>setTimeout(r,500));
  g.G.hp = 1; g.hurtPlayer(9999, g.bossState.pos.x, g.bossState.pos.z);
  await new Promise(r=>setTimeout(r,400));
  const afterDeath = g.G.state;
  document.getElementById('btn-again').click();
  for(let i=0;i<60 && g.G.state!=='fight';i++) await new Promise(r=>setTimeout(r,1000));
  const gl = g.renderer.getContext();
  g.renderer.render(g.scene, g.camera);
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
  const px = new Uint8Array(4*256);
  gl.readPixels(Math.floor(w/2)-8, Math.floor(h/2)-8, 16, 16, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let sum=0, white=0;
  for (let i=0;i<px.length;i+=4) { const m=(px[i]+px[i+1]+px[i+2])/3; sum+=m; if (m>245) white++; }
  return { afterDeath, state:g.G.state, hp:g.G.hp, centerMean:+(sum/256).toFixed(1), whiteFrac:+(white/256).toFixed(3) };
});
await page.screenshot({ path: path.join(ROOT,'shots','audio-probe.png') });
console.log(JSON.stringify({ ...out, stages, death, errs }, null, 1));
await browser.close();
