// 武器2.0探针: 七关射击/部位/衰减/强化/商店封顶/工作台/存档迁移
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
await page.setViewport({ width:844, height:390, isMobile:true, hasTouch:true });
await page.setRequestInterception(true);
page.on('request', req => { const u = new URL(req.url());
  if (u.hostname !== 'example.com') return req.continue();
  const p = path.join(ROOT, decodeURIComponent(u.pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory())
    return req.respond({ status:404, body:'nf' });
  req.respond({ status:200, contentType:MIME[path.extname(p)]||'application/octet-stream',
    body:fs.readFileSync(p) }); });
if (process.env.SKIP_STAGES) await page.evaluateOnNewDocument(()=>{window.__skipStages=true});
await page.goto('http://example.com/index.html?shot=fight&stage=1&q=low', { waitUntil:'load', timeout:60000 });
await page.waitForFunction('window.__game && window.__game.G.state==="fight"', { timeout:300000 });
await sleep(1500);

const out = await page.evaluate(async () => {
  const g = window.__game, G = g.G, R = {};
  const ws = await import('/src/weapon-system.js');
  R.migrate = ws.normalizeUpg({0:[1,2,3,1]})[0];
  R.clamp = ws.normalizeUpg({0:[9,-1,'x',2,3]})[0];
  R.shotgunClose = ws.shotDamage(ws.effectiveStats(1,null), 5, 'chest');
  R.shotgunFar = ws.shotDamage(ws.effectiveStats(1,null), 60, 'chest');
  R.sniperHead = ws.shotDamage(ws.effectiveStats(2,null), 50, 'head');
  R.pattern = [0,1,2,3].map(i => +ws.recoilYawAt(ws.effectiveStats(0,null), i, 0).toFixed(5));
  const aimAt = (x,y,z) => { const dx=x-G.pos.x, dy=y-G.pos.y, dz=z-G.pos.z;
    G.yaw = Math.atan2(-dx,-dz); G.pitch = Math.asin(dy/Math.hypot(dx,dy,dz)); };
  const shootBoss = (x,y,z,weak=false) => {
    const bs = g.bossState; bs.entranceT = 0; bs.speed = 0; bs.dead = false;
    bs.hp = bs.max; bs.weakT = weak ? 3.5 : 0;
    G.hp = 99999; bs.pos.set(0,0,-38); bs.yaw = Math.atan2(0-bs.pos.x, -16-bs.pos.z);
    G.pos.set(0,1.72,-16); G.ads = true; G.mag[G.weapon] = 30; G.reloadT = 0;
    G.nextShotAt = 0; G.bloom = 0; aimAt(x,y,z);
    g.camera.position.copy(G.pos); g.camera.rotation.set(G.pitch, G.yaw, 0, 'YXZ');
    const before = bs.hp, magBefore = G.mag[G.weapon];
    g.fire();
    return { dmg: +(before-bs.hp).toFixed(2), magUsed: magBefore-G.mag[G.weapon],
             hitReact: +(bs.hitReactT||0).toFixed(2) };
  };
  // 第一关部位（步枪, 距离衰减区内）
  g.switchWeapon(0, true);
  R.parts = {
    head: shootBoss(0.35,10.2,-38),
    chest: shootBoss(0,5.9,-38),
    abdomen: shootBoss(0,3.9,-38),
    arm: shootBoss(3.4,6.4,-38),
    leg: shootBoss(0,2.2,-38),
    weak: shootBoss(0,6.15,-35.85,true),
  };
  // 强化生效: 全3级后胸口伤害/弹匣/换弹/后坐力
  const s0 = g.stats(0);
  g.save.upg = g.normalizeUpg({0:[3,3,3,3,3]});
  const s3 = g.stats(0);
  R.upg = { dmg:[s0.dmg, +s3.dmg.toFixed(2)], mag:[s0.mag, s3.mag],
    rl:[s0.rl, +s3.rl.toFixed(2)], recoil:[s0.recoil, +s3.recoil.toFixed(4)],
    spr:[s0.spr, +s3.spr.toFixed(4)], chestDmg: shootBoss(0,5.9,-38).dmg };
  g.save.upg = g.normalizeUpg(null);
  // 换弹扣备弹
  G.hp = 99999; G.state = 'fight'; G.mag[0] = 10; G.reserve[0] = 100; G.reloadT = 0; g.startReload();
  R.reload = { t: +G.reloadT.toFixed(2) };
  G.reloadT = 0.01;
  await new Promise(r=>setTimeout(r,3000));
  R.reload.after = [G.mag[0], G.reserve[0]];
  // 商店封顶 + 工作台
  G.gold = 9999; G.reserve[0] = 180; g.openShop('menu');
  const btns0 = [...document.querySelectorAll('#shop-items button')];
  R.shopCap = { rifleAmmoDisabled: btns0[0].disabled, label: btns0[0].textContent };
  document.querySelector('[data-shoptab="1"]').click();
  await new Promise(r=>setTimeout(r,1200));
  const wbText = document.querySelector('#shop').textContent;
  R.workbench = { canvas: !!document.querySelector('#shop-items canvas'),
    hasStats: /伤害|Damage/.test(wbText) && /有效射程|Range/.test(wbText),
    hasCompare: /→/.test(wbText), noAccessory: !/配件|attachment/i.test(wbText),
    title: document.querySelector('#shop-title').textContent };
  const upBtn = [...document.querySelectorAll('#shop-items button')]
    .find(b => /伤害|Damage/.test(b.textContent) && /Lv0\/3/.test(b.textContent));
  const goldBefore = G.gold; upBtn?.click();
  await new Promise(r=>setTimeout(r,300));
  R.workbench.bought = { lvl: g.normalizeUpg(g.save.upg)[0][0], goldSpent: goldBefore-G.gold };
  g.save.upg = g.normalizeUpg(null);
  document.querySelector('#btn-shop-back').click();
  // 七关逐关射击
  R.stages = [];
  for (let st=1; st<=(window.__skipStages?0:7); st++) {
    await g.buildStage(st);
    await new Promise(r=>setTimeout(r,600));
    g.switchWeapon(0, true);
    const bs = g.bossState;
    const chestY = [5.9,7.6,3.28,4.2,7.7,7.7,7.4][st-1];
    const chestZ = st===3 ? -36.56 : st===4 ? -36.26 : -38;
    const r = shootBoss(0, chestY, chestZ);
    R.stages.push({ st, bossMax: bs.max, chestDmg: r.dmg, state: G.state });
  }
  return R;
}).catch(e=>({evalErr:String(e).slice(0,500)}));
await sleep(800);
fs.mkdirSync(path.join(ROOT,'shots'), { recursive:true });
await page.screenshot({ path:path.join(ROOT,'shots','weapon2-stage7.png') });
// 工作台截图
await page.evaluate(() => { window.__game.openShop('menu');
  document.querySelector('[data-shoptab="1"]').click(); });
await sleep(1600);
await page.screenshot({ path:path.join(ROOT,'shots','weapon2-workbench.png') });
console.log(JSON.stringify({ out, errs }, null, 1));
await browser.close();
