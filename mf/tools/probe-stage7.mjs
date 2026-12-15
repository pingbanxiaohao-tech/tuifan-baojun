// Stage 7 （钢铁沙皇） screenshots + gameplay probes.
// Usage: node tools/probe-stage6.mjs
import puppeteer from '/home/hatch/workspace/bearing-film/bearing/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html':'text/html', '.js':'text/javascript', '.jpg':'image/jpeg', '.png':'image/png' };
async function serveLocal(page) {
  await page.setRequestInterception(true);
  page.on('request', req => { const u = new URL(req.url());
    if (u.hostname !== 'example.com') return req.continue();
    const p = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory())
      return req.respond({ status:404, body:'nf' });
    req.respond({ status:200, contentType:MIME[path.extname(p)]||'application/octet-stream',
      body:fs.readFileSync(p) }); });
}
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/opt/meta-chromium/chrome', headless:true, protocolTimeout:600000,
  args:['--enable-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage','--no-sandbox',
    '--hatch-webgl-allowed-domains-file=/home/hatch/workspace/bearing-film/webgl-domains.txt',
    '--hatch-webgl-allowed-domains-sha256=c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e'] });
fs.mkdirSync(path.join(ROOT,'shots'), { recursive:true });
const results = {};
for (const [name, qs, adjust] of (process.argv[2] === 'probe' ? [] : [
  ['spawn', '?shot=fight&stage=7&q=high&weather=sunny',
    () => { const g=window.__game; g.G.pos.set(0,1.72,50); g.G.yaw=0; g.G.pitch=0.03;
      g.bossState.entranceT=0; g.bossState.pos.set(0,0,-38); g.bossState.weakT=3.5; }],
  ['boss-close', '?shot=boss&stage=7&q=high&weather=sunny', null],
  ['entrance', '?shot=entrance&stage=7&q=high&weather=sunny',
    () => { window.__game.G.pitch=0.22; }],
  ['midfield', '?shot=midfield&stage=7&q=high&weather=storm', null],
  ['flank-left', '?shot=fight&stage=7&q=high&weather=sunny',
    () => { const g=window.__game; g.G.pos.set(-34,1.72,20); g.G.yaw=0.25; g.G.pitch=0.05;
      g.bossState.entranceT=0; g.bossState.pos.set(0,0,-38); }],
  ['slam', '?shot=jump&stage=7&q=high&weather=sunny', null],
])) {
  const page = await browser.newPage(); const errs = [];
  page.on('pageerror', e=>errs.push(String(e).slice(0,300)));
  page.on('console', m=>{ if (m.type()==='error') errs.push(m.text().slice(0,300)); });
  await page.setViewport({ width:844, height:390, isMobile:true, hasTouch:true, deviceScaleFactor:1 });
  await serveLocal(page);
  await page.goto(`http://example.com/index.html${qs}`, { waitUntil:'load', timeout:60000 });
  await page.waitForFunction('window.__ready===true', { timeout:150000 }).catch(()=>{});
  if (adjust) await page.evaluate(adjust);
  await sleep(1100);
  results[name] = { stats: await page.evaluate(()=>window.__stats||null).catch(()=>null), errs };
  await page.screenshot({ path:path.join(ROOT,'shots',`stage7-${name}.png`) });
  await page.close();
}
// gameplay probes: stage5 clear -> stage6, full stage6 checks, regressions
const page = await browser.newPage(); const errs = [];
page.on('pageerror', e=>errs.push(String(e).slice(0,300)));
page.on('console', m=>{ if (m.type()==='error') errs.push(m.text().slice(0,300)); });
await page.setViewport({ width:844, height:390 }); await serveLocal(page);
await page.goto('http://example.com/index.html?shot=fight&stage=6&q=low', { waitUntil:'load', timeout:60000 });
await page.waitForFunction('window.__game && window.__game.G.state==="fight" && window.__game.G.stage===6', { timeout:240000 });
await sleep(500);
results.transition = await page.evaluate(async () => {
  const g = window.__game, out = { stage6Hp: g.bossState.max };
  g.endStage(true);
  out.nextVisible = !document.getElementById('btn-next').classList.contains('hidden');
  out.nextLabel = document.getElementById('btn-next').textContent;
  document.getElementById('btn-next').click();
  return out;
});
await page.waitForFunction('window.__game.G.stage===7 && window.__game.G.state==="fight"', { timeout:240000 });
await sleep(500);
results.probe = await page.evaluate(async () => {
  const g = window.__game, out = {};
  const sleep = ms => new Promise(r=>setTimeout(r,ms));
  g.SET.aimAssist = 0;
  out.afterTransitionHp = g.bossState.max;
  // fresh run ammo reset 30/180
  g.G.freshRun = true; await g.buildStage(7); await sleep(300);
  out.state = g.G.state; out.stage = g.G.stage;
  out.bossHp = g.bossState.hp; out.bossMax = g.bossState.max; out.bossSpeed = g.bossState.speed;
  out.barrels = g.stage.explosives.length; out.crates = g.stage.ammoCrates.length;
  out.colliders = g.stage.colliders.length;
  out.mag0 = g.G.mag[0]; out.reserve0 = g.G.reserve[0];
  out.bossName = document.getElementById('bossname').textContent;
  out.stageLabel = document.getElementById('stage-label').textContent;
  out.menuNote = document.getElementById('menu-note')?.textContent;
  const resetBoss = () => { g.bossState.entranceT = 0; g.bossState.pos.set(0,0,-38);
    g.bossState.yaw = 0; g.bossState.weakT = 0; g.bossState.skillCD = 999; };
  const shoot = async (y, z=-20) => { g.G.pos.set(0,y,z); g.G.yaw = 0; g.G.pitch = 0;
    g.camera.rotation.set(0,0,0,'YXZ'); g.camera.position.copy(g.G.pos);
    g.G.nextShotAt = 0; await sleep(120); const hp0 = g.bossState.hp;
    const origRnd = Math.random; Math.random = () => 0.5; // zero spread: sphere under test must win
    g.fire(); Math.random = origRnd;
    return Math.round((hp0 - g.bossState.hp) * 10) / 10; };
  resetBoss(); out.bodyDmg = await shoot(7.4);
  resetBoss(); g.bossState.weakT = 3.5; out.weakDmg = await shoot(7.65);
  resetBoss(); out.headDmg = await shoot(11.0);
  // laser + freeze both unlocked stage6 (all five guns)
  g.switchWeapon(3); out.laserWeapon = g.G.weapon;
  resetBoss(); out.laserDmg = await shoot(7.4);
  g.switchWeapon(4); out.freezeWeapon = g.G.weapon;
  resetBoss(); out.freezeDmg = await shoot(7.4);
  g.switchWeapon(0);
  // ice-sealed ammo pile explosion 400 center (356 at 2m)
  const b = g.stage.explosives[0];
  g.bossState.pos.set(b.position.x+2, 0, b.position.z);
  const hp1 = g.bossState.hp; g.explodeBarrel(b);
  out.kegDmg = Math.round(hp1 - g.bossState.hp);
  // minion hp 1625 + headshot x2
  resetBoss(); g.bossState.pos.set(40,0,-60);
  g.summonMinions(2); out.minions = g.minions.length; out.minionHp = g.minions[0]?.hp;
  const m = g.minions[0]; m.model.group.position.set(0,0,-24);
  g.G.pos.set(0,3.05,-14); g.G.yaw = 0; g.G.pitch = 0; g.G.nextShotAt = 0;
  g.camera.rotation.set(0,0,0,'YXZ'); g.camera.position.copy(g.G.pos);
  await sleep(120); const mhp0 = m.hp;
  const origRnd2 = Math.random; Math.random = () => 0.5; // zero spread: head sphere must win
  g.fire(); Math.random = origRnd2;
  out.minionHeadDmg = Math.round(mhp0 - m.hp);
  // joint meshes retained after merge (boss6 + minion6 animated joints)
  const countMeshes = o => { let n = 0; o?.traverse(c => { if (c.isMesh) n++; }); return n; };
  const P = g.boss.parts;
  out.bossJoints = { shoulderL: countMeshes(P.shoulderL), elbowL: countMeshes(P.elbowL),
    handR: countMeshes(P.handR), head: countMeshes(P.head), jaw: countMeshes(P.jaw),
    hipL: countMeshes(P.hipL), kneeL: countMeshes(P.kneeL),
    torso: countMeshes(P.torso), sword: countMeshes(P.sword),
    shield: countMeshes(P.shield), crown: countMeshes(P.crown),
    cape: countMeshes(P.cape), emblem: countMeshes(P.emblemGroup) };
  const MP = g.minions[0]?.model.parts;
  out.minionJoints = MP ? { shoulderL: countMeshes(MP.shoulderL),
    head: countMeshes(MP.head), jaw: countMeshes(MP.jaw), halberd: countMeshes(MP.halberd),
    hipL: countMeshes(MP.hipL), kneeL: countMeshes(MP.kneeL) } : null;
  // ammo crate +50 each unlocked (all five), 45s cool
  g.G.reserve = [0,0,0,0,0];
  const crate = g.stage.ammoCrates[0];
  g.G.pos.set(crate.position.x, 1.72, crate.position.z);
  for (let i=0;i<60 && g.G.reserve[0]===0;i++) await sleep(500); // frame loop pickup (headless slow)
  out.crateReserve = [...g.G.reserve]; out.crateCool = Math.round(crate.userData.cool);
  // remote eagle blades: 5 projectiles + 5 red zones, silent release
  resetBoss(); g.G.pos.set(0,1.72,20);
  const z0 = g.zones.length, p0 = g.projectiles.length, a0 = g.audioLog.length;
  const origRandom = Math.random; Math.random = () => 0.3;
  g.bossSkill(); Math.random = origRandom;
  out.remoteProjectiles = g.projectiles.length - p0;
  out.remoteZones = g.zones.length - z0;
  out.remoteKind = g.zones[g.zones.length-1]?.kind;
  out.remoteSilent = g.audioLog.length === a0;
  // weather distribution stage6 (blazing sun highest, never always same)
  const counts = {};
  for (let i=0;i<4000;i++) { const w = g.pickWeather(7); counts[w] = (counts[w]||0)+1; }
  out.weather4000 = counts;
  out.materials = [g.materialAt(0,-38), g.materialAt(0,20), g.materialAt(40,40)];
  // greatsword slam triggers when player 24m away
  resetBoss(); g.bossState.pounceCD = 0; g.bossState.crouch = 0; g.bossState.hopCount = 0;
  g.G.pos.set(0,1.72,-14); g.G.hp = 300;
  for (let i=0;i<90 && !g.bossState.hopCount;i++) await sleep(500); // headless frame loop is slow, dt capped
  out.slamCount = g.bossState.hopCount; out.slamJumping = g.bossState.jumping;
  // clear gold 1650+300, final stage no next
  g.bossState.jumping = false; g.bossState.pos.set(0,0,-38);
  const gold0 = g.G.gold; g.endStage(true);
  out.clearGold = g.G.gold - gold0;
  out.nextHiddenAfter7 = document.getElementById('btn-next').classList.contains('hidden');
  out.unlockedStage = JSON.parse(localStorage.getItem('tyrant_fps_combat_v3')).unlockedStage;
  // stage5 regression
  g.G.freshRun = true; await g.buildStage(6); await sleep(300);
  out.stage6 = { hp: g.bossState.max, barrels: g.stage.explosives.length,
    crates: g.stage.ammoCrates.length };
  g.switchWeapon(4); out.stage6.freezeWeapon = g.G.weapon; g.switchWeapon(0);
  // stage1 regression
  g.G.freshRun = true; await g.buildStage(1); await sleep(300);
  out.stage1 = { hp: g.bossState.max, mag: g.G.mag[0], reserve: g.G.reserve[0],
    barrels: g.stage.explosives.length, crates: g.stage.ammoCrates.length };
  // seven-stage full regression: build every stage, check hp/explosives/crates
  out.allStages = {};
  for (let st = 1; st <= 7; st++) { g.G.freshRun = true; await g.buildStage(st); await sleep(250);
    out.allStages[st] = { hp: g.bossState.max, barrels: g.stage.explosives.length,
      crates: g.stage.ammoCrates.length, colliders: g.stage.colliders.length,
      name: document.getElementById('bossname').textContent }; }
  out.whitePaperBtn = !!document.querySelector('[id*=paper]');
  return out;
});
results.probeErrs = errs;
await page.close();
await browser.close();
console.log(JSON.stringify(results, null, 1));
