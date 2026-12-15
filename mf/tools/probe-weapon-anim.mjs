// 切枪/换弹动画 + 步态 + 弹痕 + 红晕清除探针
import puppeteer from '/home/hatch/workspace/bearing-film/bearing/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html':'text/html', '.js':'text/javascript', '.jpg':'image/jpeg', '.png':'image/png' };
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/opt/meta-chromium/chrome', headless:true, protocolTimeout:900000,
  args:['--enable-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage','--no-sandbox',
    '--hatch-webgl-allowed-domains-file=/home/hatch/workspace/bearing-film/webgl-domains.txt',
    '--hatch-webgl-allowed-domains-sha256=c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e'] });
const page = await browser.newPage(); const errs = [];
page.on('pageerror', e=>errs.push(String(e).slice(0,300)));
page.on('console', m=>{ if (m.type()==='error') errs.push(m.text().slice(0,300)); });
await page.setViewport({ width:560, height:260, isMobile:true, hasTouch:true });
await page.setRequestInterception(true);
page.on('request', req => { const u = new URL(req.url());
  if (u.hostname !== 'example.com') return req.continue();
  const p = path.join(ROOT, decodeURIComponent(u.pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory())
    return req.respond({ status:404, body:'nf' });
  req.respond({ status:200, contentType:MIME[path.extname(p)]||'application/octet-stream',
    body:fs.readFileSync(p) }); });
await page.goto('http://example.com/index.html?shot=fight&stage=1&q=low', { waitUntil:'load', timeout:60000 });
await page.waitForFunction('window.__game && window.__game.G.state==="fight"', { timeout:300000 });
await sleep(1500);
fs.mkdirSync(path.join(ROOT,'shots'), { recursive:true });
const shot = n => page.screenshot({ path:path.join(ROOT,'shots',n+'.png') });
const ev = (fn, ...a) => page.evaluate(fn, ...a);
const R = { weapons:{}, gait:{}, holes:{}, red:{} };

// 准备: Boss 静止, 解锁全部武器(临时 stage=7 只影响解锁判定)
await ev(() => { const g=window.__game, G=g.G;
  g.bossState.entranceT=0; g.bossState.speed=0; G.hp=99999; G.stage=7;
  G.pos.set(0,1.72,34); G.yaw=0; G.pitch=-0.02; });

// 同步步进验证(无头帧率极低,用 stepWeaponAnim 按 30/60/120fps 确定性推进)
R.fpsConsistency = await ev(() => {
  const g=window.__game, G=g.G, out={};
  for (const fps of [30,60,120]) {
    g.switchWeapon(0,true); G.mag[2]=3; G.reserve[2]=100;
    g.switchWeapon(2); let steps=0, maxJump=0, prev=null;
    while (G.switchT>0 && steps<500) { const wm=g.stepWeaponAnim(1/fps); steps++;
      const pos=wm.position.toArray();
      if (prev) maxJump=Math.max(maxJump, Math.hypot(pos[0]-prev[0],pos[1]-prev[1],pos[2]-prev[2]));
      prev=pos; }
    out[fps]={ dur:+(steps/fps).toFixed(3), steps, maxJump:+maxJump.toFixed(3) };
  }
  return out;
});
console.log('FPS', JSON.stringify(R.fpsConsistency));
for (let w=0; w<5; w++) {
  R.weapons[w] = await ev((w) => {
    const g=window.__game, G=g.G;
    g.switchWeapon((w+4)%5, true); G.mag[w]=Math.max(1,Math.floor(g.stats(w).mag/2)); G.reserve[w]=200;
    g.switchWeapon(w); const fireBlocked=(()=>{ const m=G.mag[w]; g.fire(); return G.mag[w]===m; })();
    let steps=0; while(G.switchT>0&&steps<300){ g.stepWeaponAnim(1/60); steps++; }
    const switchDur=+(steps/60).toFixed(2);
    G.mag[w]= w===1?2:0; G.reserve[w]=200; g.startReload();
    let rsteps=0, maxJump=0, prev=null, magSeen=false;
    while(G.reloadT>0&&rsteps<400){ const wm=g.stepWeaponAnim(1/60); rsteps++;
      const pos=wm.position.toArray();
      if(prev) maxJump=Math.max(maxJump,Math.hypot(pos[0]-prev[0],pos[1]-prev[1],pos[2]-prev[2]));
      prev=pos;
      if (wm.userData.animProps?.mag.visible) magSeen=true; }
    return { switchDur, fireBlocked, reloadDur:+(rsteps/60).toFixed(2),
             expect:+g.stats(w).rl.toFixed(2), magAfter:G.mag[w], maxJump:+maxJump.toFixed(3), magSeen };
  }, w);
  console.log('WEAPON',w,JSON.stringify(R.weapons[w]));
  if ([0,1,3].includes(w)) {
    await ev((w)=>{ const g=window.__game,G=g.G; g.switchWeapon(w,true);
      G.mag[w]= w===1?2:0; G.reserve[w]=200; g.startReload();
      const target=G.reloadDur*(w===1?0.45:0.32);
      window.__pin=setInterval(()=>{ if(G.reloadT>0) G.reloadT=target; },40); }, w);
    await sleep(600); await shot(`anim-reload-w${w}-pin`);
    await ev(()=>{ clearInterval(window.__pin); window.__game.G.reloadT=0.001; });
    await sleep(300);
  }
}
// 步态: 第三人称移动采样髋关节 + 4帧截图
R.gait = await ev(async () => {
  const g=window.__game, G=g.G; G.stage=1; g.setThird(true);
  G.pos.set(0,1.72,40); G.yaw=0; G.pitch=-0.05;
  const hips=[]; let t=G.time;
  for (let i=0;i<180;i++){ t+=1/60;
    g.player.update(t,{speed:5.5,dirF:1,dirS:0,sprint:false,ads:false,weapon:0,reloading:0,roll:false,airborne:false,hurt:0,dead:false});
    hips.push(+g.player.parts.hipL.rotation.x.toFixed(3)); }
  const gait=g.player.parts.gait;
  g.joyVec.x=0; g.joyVec.y=-1;
  return { hipMin:Math.min(...hips), hipMax:Math.max(...hips),
           cadence:+gait.cadence.toFixed(2), stride:+gait.stride.toFixed(2),
           expectCadence:+(5.5/gait.stride).toFixed(2) };
});
console.log('GAIT', JSON.stringify(R.gait));
for (let i=0;i<2;i++){ await shot(`anim-gait-${i}`); await sleep(500); }
await ev(()=>{ const g=window.__game; g.joyVec.y=0; g.setThird(false);
  g.G.pitch=-0.95; g.joyVec.y=-1; });
await sleep(700); await shot('anim-lookdown-legs');
await ev(()=>{ const g=window.__game; g.joyVec.y=0; g.G.pitch=0; });

// 弹痕: 金属设施 + 建筑墙壁
R.holes = await ev(async () => {
  const g=window.__game, G=g.G; const out={};
  const aimAt=(x,y,z)=>{ const dx=x-G.pos.x, dy=y-G.pos.y, dz=z-G.pos.z;
    G.yaw=Math.atan2(-dx,-dz); G.pitch=Math.asin(dy/Math.hypot(dx,dy,dz));
    g.camera.position.copy(G.pos); g.camera.rotation.set(G.pitch,G.yaw,0,'YXZ'); };
  const cols=g.stage.colliders;
  const metal=cols.find(c=>c.r&&c.r<1.6&&Math.abs(c.x)<40&&c.z>-60);
  const wall=cols.find(c=>!c.r&&Math.max(c.hw,c.hd)>4&&Math.abs(c.x)<60);
  g.switchWeapon(0,true); G.mag[0]=30; G.reserve[0]=180; G.ads=false;
  const shootAt=(c,label)=>{ const cx=c.x, cz=c.z;
    G.pos.set(cx,1.72,cz+7); aimAt(cx,1.3,cz);
    const dir=new (Object.getPrototypeOf(g.camera.position).constructor)(0,0,-1)
      .applyQuaternion(g.camera.quaternion);
    const env=g.envHit(G.pos,dir);
    const before=g.holeTotal; G.nextShotAt=0; g.fire();
    out[label]={ collider:{x:cx,z:cz,r:c.r||null,hw:c.hw||null},
      envMat:env?.mat||null, envD:env?+env.d.toFixed(1):null,
      holesAdded:g.holeTotal-before, holeCount:g.holeCount };
    return env; };
  if (metal) shootAt(metal,'metal');
  if (wall) shootAt(wall,'wall');
  // 霰弹多弹丸
  g.switchWeapon(1,true); G.mag[1]=8;
  if (wall){ const before=g.holeTotal; G.pos.set(wall.x,1.72,wall.z+8);
    aimAt(wall.x,1.4,wall.z); G.nextShotAt=0; g.fire();
    out.shotgunPellets=g.holeTotal-before; }
  return out;
});
console.log('HOLES',JSON.stringify(R.holes));
// 金属近景
await ev(()=>{ const g=window.__game,G=g.G;
  const metal=g.stage.colliders.find(c=>c.r&&c.r<1.6&&Math.abs(c.x)<40&&c.z>-60);
  if (metal){ G.pos.set(metal.x+2.5,1.72,metal.z+4.5);
    const dx=metal.x-G.pos.x, dz=metal.z-G.pos.z;
    G.yaw=Math.atan2(-dx,-dz); G.pitch=-0.05; } });
await sleep(600); await shot('anim-bulletholes-metal');

// 红晕: 受伤出现 -> 死亡重开清除 -> 低血出现
R.red.hurt = await ev(async () => { const g=window.__game,G=g.G;
  G.hp=300; g.hurtPlayer(40, G.pos.x+5, G.pos.z);
  await new Promise(r=>setTimeout(r,350));
  return { opacity:g.animState.hurtOpacity, filter:g.animState.filter }; });
console.log('RED-HURT',JSON.stringify(R.red.hurt));
R.red.afterRestart = await ev(async () => { const g=window.__game,G=g.G;
  await g.buildStage(2); G.hp=300;
  await new Promise(r=>setTimeout(r,600));
  return { opacity:g.animState.hurtOpacity, filter:g.animState.filter, hp:G.hp, stage:G.stage }; });
await shot('anim-restart-clean');
R.red.lowHp = await ev(async () => { const g=window.__game,G=g.G;
  G.hp=50; await new Promise(r=>setTimeout(r,700));
  const o=g.animState.hurtOpacity; G.hp=300; return { opacity:o }; });

// 七关抽查进入+切枪换弹无报错
R.stages = {};
for (const st of [2,7]) {
  R.stages[st] = await ev(async (st) => { const g=window.__game,G=g.G;
    await g.buildStage(st); G.hp=99999;
    g.switchWeapon(1); await new Promise(r=>setTimeout(r,900));
    G.mag[1]=2; G.reserve[1]=100; g.startReload();
    await new Promise(r=>setTimeout(r,600));
    return { state:G.state, stage:G.stage, weapon:G.weapon, reloadP:+g.animState.reloadP.toFixed(2) };
  }, st);
}
console.log(JSON.stringify({ R, errs }, null, 1));
await browser.close();
