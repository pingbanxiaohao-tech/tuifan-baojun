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
const out = {};
const page = await browser.newPage(); const errs = [];
const STAGES=(process.env.STAGES||'1,2,3,4,5,6').split(',').map(Number);
for (const stage of STAGES) { const first = stage === STAGES[0];
  page.on('pageerror', e=>errs.push(String(e).slice(0,250)));
  await page.setViewport({ width:844, height:390 });
  if(first) await page.setRequestInterception(true);
  if(first) page.on('request', req => { const u = new URL(req.url());
    if (u.hostname !== 'example.com') return req.continue();
    const p = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory())
      return req.respond({ status:404, body:'nf' });
    req.respond({ status:200, contentType:MIME[path.extname(p)]||'application/octet-stream',
      body:fs.readFileSync(p) }); });
  if(first){ await page.goto(`http://example.com/index.html?shot=midfield&stage=${stage}&q=low&weather=sunny`, { waitUntil:'load', timeout:60000 });
  await page.waitForFunction('window.__game && window.__game.G.state==="fight"', { timeout:60000 }); }
  else await page.evaluate(async st=>{ await window.__game.buildStage(st); window.__game.bossState.entranceT=0; }, stage);
  await sleep(500);
  out[stage] = await page.evaluate(() => { const g = window.__game, cols = g.stage.colliders;
    // BFS on 1m grid, same collider semantics as game collide()
    const bfs = (radius, largeOnly, sx, sz) => {
      const grid=new Uint8Array(167*167), idx=(x,z)=>(x+83)*167+(z+83);
      for(const c of cols){ if (largeOnly && !(c.r>1.6||c.hw>2.2||c.hd>2.2)) continue;
        const ex=(c.hw??c.r)+radius, ez=(c.hd??c.r)+radius;
        for(let x=Math.max(-83,Math.floor(c.x-ex));x<=Math.min(83,Math.ceil(c.x+ex));x++)
          for(let z=Math.max(-83,Math.floor(c.z-ez));z<=Math.min(83,Math.ceil(c.z+ez));z++)
            if(c.r!==undefined ? Math.hypot(x-c.x,z-c.z)<c.r+radius
              : Math.abs(x-c.x)<c.hw+radius && Math.abs(z-c.z)<c.hd+radius) grid[idx(x,z)]=1; }
      const seen=new Map(), q=[[Math.round(sx),Math.round(sz),0]]; seen.set(q[0][0]+','+q[0][1],0);
      for(let qi=0;qi<q.length;qi++){ const [x,z,d]=q[qi];
        for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){ const nx=x+dx,nz=z+dz,k=nx+','+nz;
          if(Math.abs(nx)<=83&&Math.abs(nz)<=83&&!seen.has(k)&&!grid[idx(nx,nz)]){
            seen.set(k,d+1);q.push([nx,nz,d+1]);} } }
      return seen; };
    const near = (seen,x,z) => { let best=null;
      for(let dx=-3;dx<=3;dx++)for(let dz=-3;dz<=3;dz++){const v=seen.get((x+dx)+','+(z+dz));
        if(v!==undefined&&(best===null||v<best))best=v;} return best; };
    const player=bfs(0.7,false,0,52), boss=bfs(2.6,true,0,-38), minion=bfs(0.9,false,0,-38);
    const bands={}; for(const z of [40,20,0,-20,-38]){ let L=0,R=0;
      for(const k of player.keys()){const [x,zz]=k.split(',').map(Number);
        if(Math.abs(zz-z)<=4){L=Math.min(L,x);R=Math.max(R,x);}}
      bands[z]=[L,R]; }
    const targets=[[-34,20],[34,20],[-58,-30],[58,-30],[-34,-38],[34,-38],[-70,40],[70,40]];
    return { colliders:cols.length, bounds:g.stage.bounds, reachableCells:player.size,
      bands, playerTargets:Object.fromEntries(targets.map(t=>[t.join(','),near(player,...t)])),
      bossToFlank:{'-34,20':near(boss,-34,20),'34,20':near(boss,34,20),'-58,-30':near(boss,-58,-30),'58,-30':near(boss,58,-30)},
      minionToFlank:{'-34,20':near(minion,-34,20),'34,20':near(minion,34,20)},
      crates:g.stage.ammoCrates.map(c=>[+c.position.x.toFixed(1),+c.position.z.toFixed(1),near(player,Math.round(c.position.x),Math.round(c.position.z))]),
      explosives:g.stage.explosives.map(c=>[+c.position.x.toFixed(1),+c.position.z.toFixed(1),near(player,Math.round(c.position.x),Math.round(c.position.z))]) }; });
  // flank screenshots: left and right lanes looking north
  for (const [name,x] of [['left',-34],['right',34]]) {
    await page.evaluate((x) => { const g=window.__game; g.weaponModels.forEach(w=>w.visible=false);
      clearInterval(window.__pin);
      window.__pin=setInterval(()=>{g.G.pos.set(x,2.0,20);g.G.yaw=0;g.G.pitch=-0.02;g.G.vy=0;},16); }, x);
    await sleep(420);
    await page.screenshot({ path:path.join(ROOT,'shots',`flank-stage${stage}-${name}.png`) }); }
  out[stage].errs=[...errs]; errs.length=0;
}
await browser.close();
console.log(JSON.stringify(out,null,1));
const fail=[];
for(const [s,r] of Object.entries(out)){
  if(r.errs.length) fail.push(`stage${s} errs`);
  for(const [k,v] of Object.entries(r.playerTargets)) if(v===null) fail.push(`stage${s} player ${k}`);
  for(const [k,v] of Object.entries(r.bossToFlank)) if(v===null) fail.push(`stage${s} boss ${k}`);
  for(const [k,v] of Object.entries(r.minionToFlank)) if(v===null) fail.push(`stage${s} minion ${k}`);
  if(r.crates.some(c=>c[2]===null)||r.explosives.some(c=>c[2]===null)) fail.push(`stage${s} pickups`);
}
console.log(fail.length?'FAIL '+fail.join('; '):'FLANK PASS');
if(fail.length) process.exitCode=1;
