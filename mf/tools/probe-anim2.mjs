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
 const R={};
 R.fps=await ev(()=>{ const g=window.__game,G=g.G,out={};
   for(const fps of [30,60,120]){ g.switchWeapon(0,true); g.switchWeapon(2);
     let steps=0,maxJump=0,prev=null;
     while(G.switchT>0&&steps<500){ const wm=g.stepWeaponAnim(1/fps); steps++;
       const pos=wm.position.toArray();
       if(prev) maxJump=Math.max(maxJump,Math.hypot(pos[0]-prev[0],pos[1]-prev[1],pos[2]-prev[2]));
       prev=pos; }
     out[fps]={dur:+(steps/fps).toFixed(3),maxJump:+maxJump.toFixed(3)}; }
   return out; });
 console.log('FPS',JSON.stringify(R.fps));
 // 金属罐近景弹痕: 站到罐前朝罐开火
 R.metal=await ev(()=>{ const g=window.__game,G=g.G;
   const c=g.stage.colliders.find(c=>c.r&&c.r>1.1&&c.r<1.7&&c.z>10&&c.z<45);
   G.pos.set(c.x,1.72,c.z+4.2); G.yaw=0; G.pitch=-0.10; G.hp=99999;
   g.switchWeapon(0,true); G.mag[0]=30; G.reserve[0]=200;
   const before=g.holeTotal;
   for(let i=0;i<6;i++){ G.nextShotAt=0; G.yaw=(i-2.5)*0.02; g.fire(); }
   return {before, after:g.holeTotal, c:{x:+c.x.toFixed(1),z:+c.z.toFixed(1),r:c.r}}; });
 console.log('METAL',JSON.stringify(R.metal));
 await sleep(800); await shot('anim-bulletholes-metal');
 // 墙壁弹痕: 朝工厂墙
 R.wall=await ev(()=>{ const g=window.__game,G=g.G;
   const c=g.stage.colliders.filter(c=>c.hw>2&&(c.hd||0)<3).sort((a,b)=>Math.abs(a.z-20)-Math.abs(b.z-20))[0];
   G.pos.set(c.x,1.72,c.z+c.hd+5); G.yaw=0; G.pitch=-0.03;
   const before=g.holeTotal;
   for(let i=0;i<6;i++){ G.nextShotAt=0; G.yaw=(i-2.5)*0.025; g.fire(); }
   return {before, after:g.holeTotal, c:{x:+c.x.toFixed(1),z:+c.z.toFixed(1),hw:c.hw,hd:c.hd}}; });
 console.log('WALL',JSON.stringify(R.wall));
 await sleep(800); await shot('anim-bulletholes-wall');
 // 红屏: 受伤出现 -> 死亡重开清除 -> 低血量出现
 await ev(()=>{ const g=window.__game,G=g.G; G.hp=300; G.maxHp=300; g.hurtPlayer(40);
   window.__pin=setInterval(()=>{ G.hurtT=0.5; },40); });
 await sleep(900);
 R.hurt=await ev(()=>window.__game.animState);
 console.log('HURT',JSON.stringify({op:R.hurt.hurtOpacity,filter:R.hurt.filter}));
 await shot('anim-hurt-red'); await ev(()=>clearInterval(window.__pin));
 await ev(async()=>{ const g=window.__game,G=g.G; G.hp=1; g.hurtPlayer(50);
   await new Promise(r=>setTimeout(r,300)); await g.buildStage(1); });
 await sleep(2500);
 R.restart=await ev(()=>{ const g=window.__game; return {...g.animState,hp:g.G.hp}; });
 console.log('RESTART',JSON.stringify({op:R.restart.hurtOpacity,filter:R.restart.filter,hp:R.restart.hp}));
 await shot('anim-restart-clean');
 await ev(()=>{ const g=window.__game; g.G.hp=60; g.G.hurtT=0; });
 await sleep(1200);
 R.low=await ev(()=>window.__game.animState.hurtOpacity);
 console.log('LOWHP',R.low);
 console.log(JSON.stringify({R:{fps:R.fps,metal:R.metal,wall:R.wall,low:R.low},errs}));
await browser.close();
