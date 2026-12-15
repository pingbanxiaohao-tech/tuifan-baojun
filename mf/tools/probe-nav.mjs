// 寻路/召唤/金币/加载探针: 七关 A* 绕障模拟 + 数值核对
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
const page = await browser.newPage(); const errs = []; let bytes = 0, reqs = 0;
page.on('pageerror', e=>errs.push(String(e).slice(0,300)));
page.on('console', m=>{ if (m.type()==='error') errs.push(m.text().slice(0,300)); });
await page.setViewport({ width:844, height:390, isMobile:true, hasTouch:true });
await page.setRequestInterception(true);
page.on('request', req => { const u = new URL(req.url());
  if (u.hostname !== 'example.com') return req.continue();
  const p = path.join(ROOT, decodeURIComponent(u.pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory())
    return req.respond({ status:404, body:'nf' });
  const body = fs.readFileSync(p); bytes += body.length; reqs++;
  req.respond({ status:200, contentType:MIME[path.extname(p)]||'application/octet-stream', body }); });
const t0 = Date.now();
await page.goto('http://example.com/index.html', { waitUntil:'load', timeout:60000 });
await page.waitForFunction('window.__game', { timeout:90000 });
const menuMs = Date.now()-t0, menuBytes = bytes, menuReqs = reqs;
await page.evaluate(async () => { await window.__game.buildStage(2); });
const fightMs = Date.now()-t0;
const out = await page.evaluate(async () => {
  const g = window.__game, R = { stages: [] };
  R.summonCD0 = g.bossState.summonCD;
  for (let st=2; st<=2; st++) {
    // 找一个大建筑, Boss 与玩家分居两侧
    const cols = g.stage.colliders.filter(c => (c.hw>4 && c.hd>4) && Math.abs(c.x)<60 && Math.abs(c.z)<60);
    const c = cols.sort((a,b)=>(b.hw*b.hd)-(a.hw*a.hd))[0];
    const boss = { x:c.x, z:c.z-(c.hd+7) }, player = { x:c.x, z:c.z+(c.hd+7) };
    const path = g.findPath(boss.x,boss.z,player.x,player.z,2.6,true);
    // 模拟 Boss 沿 navDir 移动 60s 游戏时间
    const owner = {}, pos = { x:boss.x, y:0, z:boss.z };
    let t=0, stuck=0, last={...pos};
    while (t<60 && Math.hypot(player.x-pos.x,player.z-pos.z)>4.4) {
      const dir = g.navDir(owner,pos,player,2.6,true,0.05);
      pos.x += dir.x*5*0.05; pos.z += dir.z*5*0.05; g.collide(pos,2.6,true); t+=0.05;
      if (Math.hypot(pos.x-last.x,pos.z-last.z)<0.01) stuck+=0.05; last={x:pos.x,z:pos.z};
    }
    // 小弟半径寻路
    const mpath = g.findPath(boss.x,boss.z,player.x,player.z,0.9,false);
    R.stages.push({ st, collider:[c.x,c.z,c.hw,c.hd], pathPts:path.length,
      reached: Math.hypot(player.x-pos.x,player.z-pos.z)<=4.4, simT:+t.toFixed(1),
      stuck:+stuck.toFixed(1), minionPts:mpath.length,
      summonCD0:g.bossState.summonCD });
  }
  g.summonMinions(1); const m = g.minions.find(x=>!x.dead);
  const gold0 = g.G.gold; if (m) g.damageMinion(m, 99999, m.model.group.position.clone().setY(2), 'body');
  R.minionGoldStage2 = g.G.gold - gold0; // 期望 250
  return R;
}).catch(e=>({evalErr:String(e).slice(0,500)}));
console.log(JSON.stringify({ menuMs, menuBytes, menuReqs, fightMs, totalBytes:bytes, totalReqs:reqs, out, errs }, null, 1));
await browser.close();
