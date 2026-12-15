// 断桥实体/Boss绕行/死亡重开白屏探针 (2026-12-15 用户真机报告)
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
    body: fs.readFileSync(p) }); });
await page.goto('http://example.com/index.html', { waitUntil:'load', timeout:60000 });
await page.waitForFunction('window.__game', { timeout:90000 });
const R = {};
await page.evaluate(async () => { await window.__game.buildStage(2); });
await sleep(600);
// 看向断桥截图
await page.evaluate(() => { const g=window.__game; g.G.pos.set(6,1.72,21); g.G.yaw=-Math.PI/2; g.G.pitch=0.06; });
await sleep(500);
await page.screenshot({ path: path.join(ROOT,'shots/fix-bridge-stage2.png') });

R.nav = await page.evaluate(() => {
  const g = window.__game, out = {};
  const sim = (sx,sz,tx,tz,radius,largeOnly,reach) => {
    const owner={}, pos={x:sx,y:0,z:sz}, target={x:tx,z:tz};
    let t=0, stuck=0, last={...pos}, maxInSlab=0;
    while (t<60 && Math.hypot(tx-pos.x,tz-pos.z)>reach) {
      const dir=g.navDir(owner,pos,target,radius,largeOnly,0.05);
      pos.x+=dir.x*5*0.05; pos.z+=dir.z*5*0.05; g.collide(pos,radius,largeOnly); t+=0.05;
      if (Math.abs(pos.x-20.5)<4.6 && Math.abs(pos.z-21)<5.3) maxInSlab++;
      if (Math.hypot(pos.x-last.x,pos.z-last.z)<0.01) stuck+=0.05; last={x:pos.x,z:pos.z};
    }
    return { reached: Math.hypot(tx-pos.x,tz-pos.z)<=reach, t:+t.toFixed(1),
      stuck:+stuck.toFixed(2), end:[+pos.x.toFixed(1),+pos.z.toFixed(1)], inSlabFrames:maxInSlab,
      pathPts: g.findPath(sx,sz,tx,tz,radius,largeOnly).length };
  };
  out.bossWestToEast = sim(10,21,32,21,2.6,true,4.4);   // 断桥西->东(桥下)
  out.bossEastToWest = sim(32,21,10,21,2.6,true,4.4);   // 东->西
  out.bossNorthToSouth = sim(20.5,6,20.5,36,2.6,true,4.4); // 纵贯断板
  out.minionWestToEast = sim(10,21,32,21,0.9,false,2.6);
  // 玩家穿模: 从西往东硬走, 应被断板挡住 x<=15.2
  const pp={x:12,y:1.72,z:21};
  for(let i=0;i<200;i++){ pp.x+=0.1; g.collide(pp,0.7); }
  out.playerBlockedX = +pp.x.toFixed(2);
  const pp2={x:20.5,y:1.72,z:10};
  for(let i=0;i<200;i++){ pp2.z+=0.1; g.collide(pp2,0.7); }
  out.playerBlockedZ = +pp2.z.toFixed(2);
  out.slabCollider = g.stage.colliders.filter(c=>Math.abs(c.x-20.5)<0.1&&Math.abs(c.z-21)<0.1);
  out.bossPillars = g.stage.colliders.filter(c=>c.boss).length;
  return out;
});

// 死亡 -> 重新开始 x3 (第二关) + 抽查一/五关
async function deathRestart(stage, shot) {
  await page.evaluate(async (st) => { await window.__game.buildStage(st); }, stage);
  await sleep(400);
  await page.evaluate(() => { const g=window.__game; g.G.hp=300; g.hurtPlayer(99999,0,0); });
  await sleep(300);
  const st1 = await page.evaluate(() => window.__game.G.state);
  await page.evaluate(() => document.getElementById('btn-again').click());
  await page.waitForFunction(() => window.__game.G.state==='fight', { timeout:120000 });
  await sleep(700);
  const info = await page.evaluate(() => { const g=window.__game;
    return { state:g.G.state, hp:g.G.hp, bossHp:g.bossState.hp, bossMax:g.bossState.max,
      stage:g.G.stage, ctxLost:!!window.__ctxLost }; });
  await page.screenshot({ path: path.join(ROOT,'shots',shot) });
  return { afterDeath: st1, ...info };
}
R.death2a = await deathRestart(2,'fix-white-stage2-a.png');
R.death2b = await deathRestart(2,'fix-white-stage2-b.png');
R.death2c = await deathRestart(2,'fix-white-stage2-c.png');
R.death1 = await deathRestart(1,'fix-white-stage1.png');
R.death5 = await deathRestart(5,'fix-white-stage5.png');
// 五关断高架悬空断板 bossOnly + 桥墩 boss 标记核对
R.stage5colliders = await page.evaluate(() => { const g=window.__game;
  return { bossOnly: g.stage.colliders.filter(c=>c.bossOnly).map(c=>[+c.x.toFixed(1),+c.z.toFixed(1),c.r]),
           bossPillars: g.stage.colliders.filter(c=>c.boss).length }; });

// 强制 WebGL context lost -> restored
await page.evaluate(async () => { await window.__game.buildStage(2); });
await sleep(500);
R.ctx = await page.evaluate(async () => {
  const g=window.__game, gl=g.renderer.getContext();
  const ext=gl.getExtension('WEBGL_lose_context'); if(!ext) return {noExt:true};
  window.__loseExt=ext; ext.loseContext();
  await new Promise(r=>setTimeout(r,600));
  const lost={ctxLost:!!window.__ctxLost,
    overlay:!document.getElementById('loading').classList.contains('hidden'),
    retry:!document.getElementById('loadretry').classList.contains('hidden')};
  ext.restoreContext();
  await new Promise(r=>setTimeout(r,1500));
  return { lost, after:{ ctxLost:!!window.__ctxLost, state:g.G.state,
    overlayHidden:document.getElementById('loading').classList.contains('hidden') } };
});
await sleep(600);
await page.screenshot({ path: path.join(ROOT,'shots/fix-white-ctx-restored.png') });
R.errs = errs;
console.log(JSON.stringify(R,null,1));
await browser.close();
