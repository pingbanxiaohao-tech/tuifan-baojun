// 推翻暴君 · 多文件版第一关完整可玩
// 玩法口径沿用单文件版：Boss HP 7680、小弟 HP=Boss/16、玩家 300 血、
// 五武器数值/备弹/拾取量、难度倍率、存档键 tyrant_fps_combat_v3 / tyrant_lang。
// Boss 放技能不显示技能名提示，只保留地面红圈预警（用户要求）。
// 联机：本阶段预留 net 接口（见底部 NET stub），协议后续按单文件版邀请码 WebRTC 迁入。
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildBoss } from './models/boss.js';
import { buildScene1 } from './models/scene1.js';
import { buildWeapon } from './models/weapons.js';
import { buildMinion } from './models/minion.js';
import { buildPlayer, buildFirstPersonBody, buildFirstPersonPaper } from './models/player.js';
import { tex } from './materials.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // menu|loading|fight|boss
const clamp = THREE.MathUtils.clamp;

// ---------------- i18n ----------------
let lang = localStorage.getItem('tyrant_lang') || 'zh';
const T = {
  zh: { title:'推翻暴君', start:'开始游戏', coop:'邀请码联机', settings:'设置', best:'最高分',
    menuNote:'多文件版 · 第一关完整可玩（其余六关逐关迁移中）', coopNote:'联机将在后续阶段迁入（邀请码 WebRTC，架构已预留）',
    diff:'选择难度', easy:'简单', normal:'普通', hard:'困难', stage1:'第一关 · 腊味将军', cont:'继续', back:'返回',
    intro:'废弃工业屠宰场里，腊味将军把整座城的肉都腌成了它的军粮。白纸革命者，举起你的枪——打碎它的肚脐弱点，推翻这个暴君。',
    fight:'开始战斗', pause:'暂停', quality:'画质', low:'低', medium:'中', high:'高', sens:'灵敏度', vol:'音量',
    resume:'继续战斗', restart:'重开本关', quit:'返回标题', again:'再玩一次',
    gold:'金币', combo:'连击', hp:'生命', weak:'弱点!', head:'爆头!', win:'腊味将军倒下了！', lose:'你倒下了',
    winText:'第一关通过。金币与弹药已保存（沿用老存档）。其余六关正在逐关迁移。',
    loseText:'别灰心，再来一次。重试时弹药恢复到本关开始前的数量。',
    building:'正在构建第一关…', loadingTex:'加载贴图…', ready:'准备战斗！', loadFail:'资源加载失败，请检查网络',
    fire:'开火', aim:'瞄准', roll:'翻滚', jump:'跳', reload:'换弹', swap:'换枪',
    weapons:['步枪','霰弹枪','狙击枪','激光枪','冰冻枪'], bossName:'腊 味 将 军', stageLabel:'第一关 · 腊味将军',
    entrance:'腊 味 将 军', phase2:'它发狂了！', ammoFull:'备弹已满', noAmmo:'没子弹了，找子弹箱！' },
  en: { title:'OVERTHROW THE TYRANTS', start:'Start Game', coop:'Invite-Code Co-op', settings:'Settings', best:'Best Score',
    menuNote:'Multi-file edition · Stage 1 fully playable (other stages migrating)', coopNote:'Co-op arrives in a later phase (invite-code WebRTC, architecture reserved)',
    diff:'Select Difficulty', easy:'Easy', normal:'Normal', hard:'Hard', stage1:'Stage 1 · General Cured-Meat', cont:'Continue', back:'Back',
    intro:'In the abandoned slaughterhouse, General Cured-Meat has cured the whole city\'s meat into its army rations. White-Paper Revolutionary, raise your gun — shatter its navel weak point and overthrow the tyrant.',
    fight:'Start Battle', pause:'Paused', quality:'Quality', low:'Low', medium:'Med', high:'High', sens:'Sensitivity', vol:'Volume',
    resume:'Resume', restart:'Restart Stage', quit:'Back to Title', again:'Play Again',
    gold:'Gold', combo:'Combo', hp:'HP', weak:'WEAK!', head:'HEADSHOT!', win:'General Cured-Meat has fallen!', lose:'You have fallen',
    winText:'Stage 1 clear. Gold and ammo saved (legacy save). The other six stages are migrating.',
    loseText:'Do not give up. Retry restores ammo to what you had at stage start.',
    building:'Building Stage 1…', loadingTex:'Loading textures…', ready:'Ready!', loadFail:'Failed to load assets, check network',
    fire:'Fire', aim:'Aim', roll:'Roll', jump:'Jump', reload:'Reload', swap:'Swap',
    weapons:['Rifle','Shotgun','Sniper','Laser Gun','Freeze Gun'], bossName:'GENERAL CURED-MEAT', stageLabel:'Stage 1 · General Cured-Meat',
    entrance:'GENERAL CURED-MEAT', phase2:'It is enraged!', ammoFull:'Reserve ammo full', noAmmo:'Out of ammo — find an ammo crate!' },
};
const t = k => T[lang][k];
function applyLang() {
  localStorage.setItem('tyrant_lang', lang);
  document.querySelectorAll('#langseg-menu button,#langseg-set button')
    .forEach(b => b.classList.toggle('on', b.dataset.lang === lang));
  $('game-title').textContent = t('title'); $('load-title').textContent = t('title');
  $('btn-start').textContent = t('start'); $('btn-coop').textContent = t('coop');
  $('btn-settings-menu').textContent = t('settings'); $('menu-note').textContent = t('menuNote');
  $('diff-title').textContent = t('diff'); $('btn-to-intro').textContent = t('stage1');
  $('btn-continue').textContent = t('cont'); $('btn-diff-back').textContent = t('back');
  document.querySelector('[data-diff="0"]').textContent = t('easy');
  document.querySelector('[data-diff="1"]').textContent = t('normal');
  document.querySelector('[data-diff="2"]').textContent = t('hard');
  $('intro-title').textContent = t('stage1'); $('intro-text').textContent = t('intro');
  $('btn-fight').textContent = t('fight'); $('btn-intro-back').textContent = t('back');
  $('pause-title').textContent = t('pause'); $('set-quality-label').textContent = t('quality');
  $('set-sens-label').textContent = t('sens'); $('set-vol-label').textContent = t('vol');
  $('btn-resume').textContent = t('resume'); $('btn-restart').textContent = t('restart');
  $('btn-quit').textContent = t('quit'); $('btn-again').textContent = t('again');
  $('btn-result-menu').textContent = t('quit');
  document.querySelector('[data-q="low"]').textContent = t('low');
  document.querySelector('[data-q="medium"]').textContent = t('medium');
  document.querySelector('[data-q="high"]').textContent = t('high');
  $('bossname').textContent = t('bossName'); $('stage-label').textContent = t('stageLabel');
  $('btn-fire').textContent = t('fire'); $('btn-aim').textContent = t('aim');
  $('btn-roll').textContent = t('roll'); $('btn-jump').textContent = t('jump');
  $('btn-reload').textContent = t('reload'); $('btn-weapon').textContent = t('swap');
  updateBest(); updateHUD();
}
document.querySelectorAll('#langseg-menu button,#langseg-set button').forEach(b =>
  b.addEventListener('click', e => { e.stopPropagation(); lang = b.dataset.lang; applyLang(); }));

// ---------------- save (legacy keys) ----------------
const SAVE_KEY = 'tyrant_fps_combat_v3';
const WEAPONS = [ // 单文件版口径: cd/dmg/mag(补给层)/pel/spr/adsSpr/rl
  { cd:.144, dmg:13, mag:30, pel:1, spr:.035, adsSpr:.004, rl:1.4 },
  { cd:1.1,  dmg:9,  mag:8,  pel:8, spr:.09,  adsSpr:.05,  rl:1.8 },
  { cd:1.6,  dmg:70, mag:5,  pel:1, spr:.065, adsSpr:0,    rl:2.0 },
  { cd:.22,  dmg:18, mag:40, pel:1, spr:.028, adsSpr:.003, rl:1.6 },
  { cd:.3,   dmg:11, mag:30, pel:1, spr:.038, adsSpr:.006, rl:1.5 },
];
const INIT_RESERVE = [180,120,80,160,80], RESERVE_MAX = [180,180,120,240,120],
      AMMO_PICKUP = [15,12,10,20,10];
const DIFF = { hp:[.7,1,1.3], sp:[.8,1,1.2], dm:[.7,1,1.3] };
const BOSS_HP = 7680, BOSS_SCALE = 2.05; // Boss 模型高5.82(拉高收窄) x2.05 ≈ 11.9m
let save = { ammo: WEAPONS.map(w=>w.mag), reserve:[...INIT_RESERVE], armor:100, score:0, bossKills:0, runT:0 };
try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  if (s && Array.isArray(s.ammo) && s.ammo.length === 5) save = { ...save, ...s }; } catch {}
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({
  ammo:[...G.mag], reserve:[...G.reserve], frag:2, smoke:1, armor:Math.round(G.armor),
  score:G.gold, bossKills:G.bossKills, runT:Math.round(G.runT), mag:WEAPONS.map(w=>w.mag) })); } catch {} }
function updateBest() { $('best-label').textContent = `${t('best')} ${save.score|0}`; }

// ---------------- renderer / scene ----------------
const renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.09;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('app').appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc99a78, 52, 185);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.58;
const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 18),
  new THREE.MeshBasicMaterial({ map: tex('sky'), side: THREE.BackSide, fog:false }));
sky.rotation.y = Math.PI; scene.add(sky);
const sun = new THREE.DirectionalLight(0xffbe82, 3.25);
sun.position.set(-40, 55, 25); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left:-38, right:38, top:38, bottom:-38, far:160 });
sun.shadow.radius = 4; // softer PCFSoft edges
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight(0x86b4e0, 1.25); rim.position.set(30, 20, -45); scene.add(rim);
scene.add(new THREE.HemisphereLight(0xa8bed4, 0x5f4630, 0.48));
const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 600);
// MSAA: renderer antialias only covers the default framebuffer; the bloom
// composer needs a multisampled render target or edges alias badly (锯齿).
let composer = null, composerSamples = -1;
function makeComposer(samples) {
  if (composer) composer.dispose();
  const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight,
    { samples, type: THREE.HalfFloatType });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1,1), 0.40, 0.5, 0.82));
  composer.addPass(new OutputPass());
  composerSamples = samples;
}
const QUALITY = { high:{dpr:1.85,shadow:2048,bloom:true,samples:4},
                  medium:{dpr:1.4,shadow:1024,bloom:true,samples:2},
                  low:{dpr:1.0,shadow:512,bloom:false,samples:0} };
let quality = params.get('q') || localStorage.getItem('tyrant_mf_quality') || 'high';
if (!QUALITY[quality]) quality = 'high';
function applyQuality(q) { quality = q; localStorage.setItem('tyrant_mf_quality', q);
  const cfg = QUALITY[q], dpr = Math.min(devicePixelRatio || 1, cfg.dpr);
  if (cfg.samples !== composerSamples) makeComposer(cfg.samples);
  renderer.setPixelRatio(dpr); composer.setPixelRatio(dpr);
  if (sun.shadow.mapSize.x !== cfg.shadow) { sun.shadow.mapSize.set(cfg.shadow, cfg.shadow);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  document.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === q));
  resize(); }
function resize() { camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); }
addEventListener('resize', resize);

// ---------------- audio (synth, no files) ----------------
let AC = null, volume = 0.8;
function beep(f0, f1, dur, type='square', vol=0.12) {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } }
  if (AC.state === 'suspended') AC.resume();
  const o = AC.createOscillator(), g = AC.createGain(), now = AC.currentTime;
  o.type = type; o.frequency.setValueAtTime(f0, now);
  o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), now + dur);
  g.gain.setValueAtTime(vol * volume, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
  o.connect(g).connect(AC.destination); o.start(now); o.stop(now + dur);
}
function boomSound() { beep(120, 32, 0.7, 'sawtooth', 0.3); beep(60, 24, 0.9, 'triangle', 0.32); }

// ---------------- game state ----------------
const G = { state:'menu', diff:1, hp:300, armor:100, stamina:100, gold:save.score|0,
  bossKills:save.bossKills|0, runT:save.runT||0, combo:0, comboT:0, weapon:0,
  mag:[...save.ammo], reserve:[...save.reserve], reloadT:0, fireCD:0, ads:false,
  yaw:0, pitch:0, pos:new THREE.Vector3(0, 1.72, 50), vy:0, rollT:0, rollCD:0, shake:0,
  snapshot:null, time:0 };
let stage = null, boss = null, bossState = null, player = null, fpBody = null, fpPaper = null, thirdPerson = false,
    paperUp = false, moveSpeed = 0, minions = [], zones = [], projectiles = [],
    particles = [], weaponModels = [], sens = 1;
const raycaster = new THREE.Raycaster();

function show(id) { for (const s of ['menu','diff','intro','pause','result','loading'])
  $(s).classList.toggle('hidden', s !== id);
  const inGame = !id;
  $('hud').classList.toggle('hidden', !inGame);
  $('touch').classList.toggle('hidden', !inGame); }
function banner(text, ms=2200) { const b = $('banner'); b.textContent = text; b.style.opacity = 1;
  clearTimeout(banner._t); banner._t = setTimeout(() => b.style.opacity = 0, ms); }
function updateHUD() {
  if (!$('hud')) return;
  $('gold-label').textContent = `${t('gold')} ${G.gold}`;
  $('combo-label').textContent = `${t('combo')} ${G.combo}`;
  $('hp-text').textContent = `${t('hp')} ${Math.max(0, Math.ceil(G.hp))}`;
  $('hpfill').style.width = clamp(G.hp/300*100, 0, 100) + '%';
  $('armfill').style.width = clamp(G.armor, 0, 100) + '%';
  $('stamfill').style.width = clamp(G.stamina, 0, 100) + '%';
  $('ammo-num').textContent = `${G.mag[G.weapon]} / ${G.reserve[G.weapon]}`;
  $('weapon-name').textContent = t('weapons')[G.weapon] + (G.reloadT > 0 ? ' …' : '');
  if (bossState) $('bossfill').style.width =
    clamp(bossState.hp / bossState.max * 100, 0, 100) + '%';
}

// ---------------- stage build / loading ----------------
let assetsLoaded = 0, assetsTotal = 0;
THREE.DefaultLoadingManager.onProgress = (u, l, tot) => { assetsLoaded = l; assetsTotal = tot; };
let loadFailed = false;
THREE.DefaultLoadingManager.onError = () => { loadFailed = true;
  $('loadstage').textContent = t('loadFail'); $('loadretry').classList.remove('hidden'); };
$('loadretry').addEventListener('click', () => location.reload());
const nextFrame = () => new Promise(r => requestAnimationFrame(r));
async function setLoad(frac, label) { const pct = Math.round(frac*100);
  $('loadbar').style.width = pct + '%'; $('loadpct').textContent = pct + '%';
  $('loadfile').textContent = assetsTotal ? `${assetsLoaded}/${assetsTotal}` : '';
  if (label) $('loadstage').textContent = label; await nextFrame(); }

async function buildStage() {
  show('loading'); await setLoad(0.06, t('building'));
  // clear previous
  for (const o of [stage?.group, boss?.group, ...minions.map(m=>m.model.group),
                   ...zones.map(z=>z.mesh), ...projectiles.map(p=>p.mesh)])
    if (o) scene.remove(o);
  minions = []; zones = []; projectiles = []; particles = [];
  await setLoad(0.3, t('loadingTex'));
  stage = buildScene1(); scene.add(stage.group);
  await setLoad(0.55, t('building'));
  boss = buildBoss(); boss.group.scale.setScalar(BOSS_SCALE);
  boss.group.position.set(0, 0, -38); scene.add(boss.group);
  const maxHp = Math.round(BOSS_HP * DIFF.hp[G.diff]);
  bossState = { hp:maxHp, max:maxHp, pos:boss.group.position, yaw:0, speed:4.8*DIFF.sp[G.diff],
    skillCD:3.2, summonCD:18, weakCD:10, weakT:0, phase2:false, dead:false, attackT:0, hitFlash:0,
    entranceT:2.4, halfSummoned:false };
  await setLoad(0.75, t('building'));
  if (!weaponModels.length) { weaponModels = WEAPONS.map((_, i) => {
      const w = buildWeapon(i); w.position.set(0.33, -0.33, -0.66); w.scale.setScalar(0.86);
      w.visible = false; camera.add(w); return w; });
    camera.add(muzzleFlash, muzzleLight); }
  if (!player) { player = buildPlayer(); scene.add(player.group);
    fpBody = buildFirstPersonBody(); scene.add(fpBody.group);
    fpPaper = buildFirstPersonPaper(); camera.add(fpPaper); }
  scene.add(camera);
  // reset props
  for (const b of stage.explosives) { b.visible = true; b.userData.hp = b.userData.hp ?? 30;
    b.userData.dead = false; }
  for (const c of stage.ammoCrates) { c.visible = true; c.userData.cool = 0; }
  G.pos.set(0, 1.72, 50); G.yaw = 0; G.pitch = 0; G.hp = 300; G.armor = save.armor ?? 100;
  G.stamina = 100; G.combo = 0; G.reloadT = 0; G.ads = false;
  G.snapshot = { mag:[...G.mag], reserve:[...G.reserve] };
  switchWeapon(G.weapon, true);
  await setLoad(0.92, t('ready'));
  // wait textures (real progress), never trap
  const t0 = performance.now();
  while (assetsTotal && assetsLoaded < assetsTotal && performance.now() - t0 < 8000 && !loadFailed) {
    await setLoad(0.92 + 0.08 * assetsLoaded / assetsTotal); await new Promise(r=>setTimeout(r,80)); }
  await setLoad(1, t('ready'));
  G.state = 'fight'; show(null); updateHUD();
  banner(t('entrance')); beep(90, 45, 1.1, 'sawtooth', 0.22);
}

// ---------------- combat helpers ----------------
function dmgNum(worldPos, text, color='#ffe9b0', size=17) {
  const v = worldPos.clone().project(camera); if (v.z > 1) return;
  const el = document.createElement('div'); el.className = 'dmgnum'; el.textContent = text;
  el.style.left = (v.x*.5+.5)*innerWidth + 'px'; el.style.top = (-v.y*.5+.5)*innerHeight + 'px';
  el.style.color = color; el.style.fontSize = size + 'px'; $('dmgnums').appendChild(el);
  let life = 0; const iv = setInterval(() => { life += 50;
    el.style.top = (parseFloat(el.style.top) - 2.2) + 'px'; el.style.opacity = 1 - life/750;
    if (life > 750) { clearInterval(iv); el.remove(); } }, 50);
}
const fx = [];
const flashLight = new THREE.PointLight(0xffa040, 0, 42, 1.8); scene.add(flashLight);
function spawnFx(mesh, life, grow, fade = 0.85) {
  mesh.material.transparent = true; mesh.material.depthWrite = false;
  scene.add(mesh); fx.push({ mesh, life, max: life, grow, fade,
    baseOpacity: mesh.material.opacity ?? 1, baseScale: mesh.scale.clone() });
}
function explosionFx(pos, scale = 1) {
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1.5 * scale, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0xff8a2a, opacity: 0.62, blending: THREE.AdditiveBlending }));
  ball.position.copy(pos); spawnFx(ball, 0.42, 3.4);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.85 * scale, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe6a8, opacity: 0.95, blending: THREE.AdditiveBlending }));
  core.position.copy(pos); spawnFx(core, 0.30, 2.6);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9 * scale, 1.25 * scale, 44),
    new THREE.MeshBasicMaterial({ color: 0xffb45e, opacity: 0.55, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(pos.x, 0.12, pos.z);
  spawnFx(ring, 0.55, 7.5);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55 * scale, 1.0 * scale, 4.2 * scale, 18, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff7a22, opacity: 0.22, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  pillar.position.set(pos.x, 1.9 * scale, pos.z); spawnFx(pillar, 0.5, 1.7);
  flashLight.position.copy(pos).y += 1.2; flashLight.intensity = 170 * scale;
  burst(pos, 0x554a42, Math.round(26 * scale), 5); // smoke/debris
}
function burst(pos, color, n=16, speed=7) {
  const geo = new THREE.BufferGeometry(), pts = new Float32Array(n*3), vel = [];
  for (let i=0;i<n;i++){ pts.set([pos.x,pos.y,pos.z], i*3);
    vel.push(new THREE.Vector3((Math.random()-.5)*2, Math.random()*1.4, (Math.random()-.5)*2)
      .normalize().multiplyScalar(speed*(0.4+Math.random()))); }
  geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  const m = new THREE.Points(geo, new THREE.PointsMaterial({ color, size:0.24, transparent:true,
    blending: THREE.AdditiveBlending, depthWrite:false }));
  scene.add(m); particles.push({ mesh:m, vel, life:0.8 });
}
function hurtPlayer(dmg) {
  if (G.rollT > 0.13 || G.state !== 'fight') return; // 翻滚前0.32s无敌
  dmg *= DIFF.dm[G.diff];
  const absorbed = Math.min(G.armor, dmg * 0.6); G.armor -= absorbed; G.hp -= dmg - absorbed;
  G.shake = Math.min(0.5, G.shake + 0.18);
  $('hurtflash').style.opacity = 0.9; setTimeout(() => $('hurtflash').style.opacity = 0, 130);
  beep(160, 70, 0.18, 'sawtooth', 0.14); updateHUD();
  if (G.hp <= 0) endStage(false);
}
function addCombo() { G.combo++; G.comboT = 2.0; }
function damageBoss(dmg, pos, kind) {
  if (!bossState || bossState.dead) return;
  bossState.hp -= dmg; bossState.hitFlash = 0.12; addCombo();
  burst(pos, kind === 'weak' ? 0xffb03a : 0xff6a3a, kind === 'weak' ? 22 : 10, 8);
  dmgNum(pos, (kind==='weak' ? t('weak')+' ' : kind==='head' ? t('head')+' ' : '') + Math.round(dmg),
    kind==='weak' ? '#ff9933' : kind==='head' ? '#ff6655' : '#ffe9b0', kind==='weak' ? 23 : 17);
  $('hitmark').style.opacity = 1; setTimeout(() => $('hitmark').style.opacity = 0, 90);
  if (!bossState.phase2 && bossState.hp <= bossState.max/2 && bossState.hp > 0) {
    bossState.phase2 = true; banner(t('phase2')); beep(70, 40, 1.2, 'sawtooth', 0.25);
    if (!bossState.halfSummoned) { bossState.halfSummoned = true; summonMinions(2); } }
  updateHUD();
  if (bossState.hp <= 0) { bossState.dead = true; bossState.deathT = 2.8; boomSound();
    burst(bossState.pos.clone().add(new THREE.Vector3(0,5,0)), 0xff7722, 60, 12); }
}
function damageMinion(m, dmg, pos) {
  m.hp -= dmg; addCombo(); dmgNum(pos, Math.round(dmg), '#cfe8a8', 15);
  if (m.hp <= 0 && !m.dead) { m.dead = true; m.deathT = 0.8; G.gold += 300; // 小弟金币300起
    burst(pos, 0xa83226, 26, 8); beep(220, 60, 0.35, 'triangle', 0.16); updateHUD(); }
}
function explodeBarrel(b) {
  if (b.userData.dead) return; b.userData.dead = true; b.visible = false;
  const pos = b.position.clone().add(new THREE.Vector3(0, 0.6, 0));
  burst(pos, 0xff7722, 70, 14); burst(pos, 0xffcf3d, 40, 10); explosionFx(pos, 1.25); boomSound();
  G.shake = Math.min(0.7, G.shake + 0.3);
  const fall = (d, r, center, edge) => d >= r ? 0 : center + (edge-center) * (d/r);
  if (bossState && !bossState.dead) { const d = bossState.pos.distanceTo(b.position);
    const dmg = fall(d, 10, 400, 180); if (dmg) damageBoss(dmg, pos, 'boom'); }
  for (const m of minions) if (!m.dead) { const d = m.model.group.position.distanceTo(b.position);
    const dmg = fall(d, 8, 400, 160); if (dmg) damageMinion(m, dmg, pos); }
  const dp = G.pos.distanceTo(b.position), pd = fall(dp, 6, 30, 8);
  if (pd) hurtPlayer(pd);
  for (const other of stage.explosives) // 连锁
    if (other !== b && !other.userData.dead && other.position.distanceTo(b.position) < 6.5)
      setTimeout(() => explodeBarrel(other), 260);
}
function summonMinions(n) {
  for (let i=0;i<n && minions.filter(m=>!m.dead).length < 3;i++) {
    const model = buildMinion(), a = (i / Math.max(n,1)) * Math.PI*2 + G.time;
    model.group.position.set(bossState.pos.x + Math.sin(a)*9, 0, bossState.pos.z + Math.cos(a)*9);
    scene.add(model.group);
    const hp = Math.round(BOSS_HP * DIFF.hp[G.diff] / 16); // 小弟血量 Boss 十六分之一
    minions.push({ model, hp, max:hp, dead:false, atkCD:0, speed:3.46 }); }
  beep(180, 90, 0.5, 'sawtooth', 0.16);
}

// ---------------- weapons ----------------
function switchWeapon(i, force) {
  if (i === G.weapon && !force) return; G.weapon = i; G.reloadT = 0;
  weaponModels.forEach((w, k) => w.visible = k === i); updateHUD(); beep(500, 300, 0.07, 'square', 0.05);
}
function startReload() { const w = WEAPONS[G.weapon];
  if (G.reloadT > 0 || G.mag[G.weapon] >= w.mag || G.reserve[G.weapon] <= 0) return;
  G.reloadT = w.rl; beep(320, 180, 0.12, 'square', 0.07); updateHUD(); }
const muzzleLight = new THREE.PointLight(0xffc06a, 0, 18, 1.9);
const muzzleFlash = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 10),
  new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false }));
muzzleFlash.rotation.x = -Math.PI / 2; muzzleFlash.visible = false;
let muzzleT = 0;
function fire() {
  const w = WEAPONS[G.weapon];
  if (G.fireCD > 0 || G.reloadT > 0 || G.state !== 'fight') return;
  if (G.mag[G.weapon] <= 0) { banner(t('noAmmo'), 1200); startReload(); G.fireCD = 0.3; return; }
  G.fireCD = w.cd; G.mag[G.weapon]--; G.shake = Math.min(0.4, G.shake + (G.weapon===2?0.16:0.05));
  beep([900,500,300,1400,1100][G.weapon], 120, G.weapon===2?0.3:0.12, 'square', 0.13);
  // muzzle flash (color per weapon) + light kick
  const mfColors = [0xffd98a, 0xffb45e, 0xffe6a8, 0x7ae0ff, 0xa8e6ff];
  muzzleFlash.material.color.set(mfColors[G.weapon]);
  muzzleFlash.position.set(G.ads ? 0 : 0.33, G.ads ? -0.16 : -0.27, -1.28);
  muzzleFlash.rotation.z = Math.random() * Math.PI;
  muzzleFlash.scale.setScalar(G.weapon === 2 ? 1.7 : G.weapon === 1 ? 1.35 : 1);
  muzzleFlash.visible = true; muzzleFlash.material.opacity = 0.95; muzzleT = 0.045;
  muzzleLight.color.set(mfColors[G.weapon]); muzzleLight.intensity = 26;
  muzzleLight.position.copy(muzzleFlash.position);
  const spread = G.ads ? w.adsSpr : w.spr;
  for (let p=0;p<w.pel;p++) {
    const dir = new THREE.Vector3((Math.random()-.5)*2*spread, (Math.random()-.5)*2*spread, -1)
      .normalize().applyQuaternion(camera.quaternion);
    raycaster.set(G.pos, dir); raycaster.far = 220;
    // analytic targets: boss spheres / minions / barrels (fast, no mesh raycast)
    let best = null;
    const testSphere = (c, r, fn) => { const hit = raycaster.ray.intersectSphere(
      new THREE.Sphere(c, r), new THREE.Vector3());
      if (hit) { const d = hit.distanceTo(G.pos); if (!best || d < best.d) best = { d, hit, fn }; } };
    if (bossState && !bossState.dead) {
      const bp = bossState.pos, fwd = new THREE.Vector3(Math.sin(bossState.yaw), 0, Math.cos(bossState.yaw));
      // weak core (only while exposed) — belly navel, front
      if (bossState.weakT > 0) { const wc = bp.clone().add(fwd.clone().multiplyScalar(2.15))
          .add(new THREE.Vector3(0, 6.15, 0));
        testSphere(wc, 1.15, hit => damageBoss(w.dmg * (G.combo>=50?5:4), hit, 'weak')); }
      testSphere(bp.clone().add(new THREE.Vector3(0,10.2,0)).add(fwd.clone().multiplyScalar(0.35)), 1.45,
        hit => damageBoss(w.dmg*2, hit, 'head'));
      testSphere(bp.clone().add(new THREE.Vector3(0,5.9,0)), 2.95,
        hit => damageBoss(w.dmg, hit, 'body'));
      testSphere(bp.clone().add(new THREE.Vector3(0,2.0,0)), 2.05,
        hit => damageBoss(w.dmg*0.7, hit, 'leg'));
    }
    for (const m of minions) if (!m.dead)
      testSphere(m.model.group.position.clone().add(new THREE.Vector3(0,1.5,0)), 1.25,
        hit => damageMinion(m, w.dmg, hit));
    for (const b of stage.explosives) if (!b.userData.dead)
      testSphere(b.position.clone().add(new THREE.Vector3(0,0.7,0)), 0.85, hit => {
        b.userData.hp -= w.dmg; burst(hit, 0xffcf3d, 6, 4);
        if (b.userData.hp <= 0) explodeBarrel(b); });
    if (best) best.fn(best.hit);
    else { const end = G.pos.clone().add(dir.multiplyScalar(90)); burst(end, 0xccbbaa, 2, 1.5); }
  }
  if (G.mag[G.weapon] === 0) startReload();
  updateHUD();
}

// ---------------- boss AI (self-centered, no lock-on, red circles only) ----------------
function spawnZone(x, z, r, dmg, delay=1.1) {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 40),
    new THREE.MeshBasicMaterial({ color:0xff2a18, transparent:true, opacity:0.32, depthWrite:false }));
  mesh.rotation.x = -Math.PI/2; mesh.position.set(x, 0.06, z); scene.add(mesh);
  const ring = new THREE.Mesh(new THREE.RingGeometry(r-0.35, r, 40),
    new THREE.MeshBasicMaterial({ color:0xff5540, transparent:true, opacity:0.9, depthWrite:false, side:THREE.DoubleSide }));
  ring.rotation.x = -Math.PI/2; ring.position.set(x, 0.07, z); scene.add(ring);
  zones.push({ mesh, ring, x, z, r, dmg, t:delay });
}
function bossSkill() {
  const bp = bossState.pos, kind = Math.floor(Math.random()*4);
  bossState.attackT = 0.9;
  if (kind === 0) { // ring slam around boss
    spawnZone(bp.x, bp.z, 14, 26); beep(80, 40, 0.6, 'sawtooth', 0.18);
  } else if (kind === 1) { // radial projectiles
    for (let i=0;i<14;i++){ const a = i/14*Math.PI*2 + G.time;
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10),
        new THREE.MeshStandardMaterial({ color:0xff7722, emissive:0xff4400, emissiveIntensity:2.2 }));
      mesh.position.copy(bp).add(new THREE.Vector3(0, 4.5, 0)); scene.add(mesh);
      projectiles.push({ mesh, vel:new THREE.Vector3(Math.sin(a)*16, 0, Math.cos(a)*16), dmg:18, life:4 }); }
    beep(300, 90, 0.5, 'sawtooth', 0.14);
  } else if (kind === 2) { // far ring zones around boss (self-centered)
    for (let i=0;i<6;i++){ const a = i/6*Math.PI*2 + G.time*0.7;
      spawnZone(bp.x + Math.sin(a)*20, bp.z + Math.cos(a)*20, 6, 24); }
    beep(110, 50, 0.6, 'sawtooth', 0.16);
  } else { summonMinions(2); }
}
function updateBoss(dt) {
  if (!bossState) return;
  const bp = bossState.pos;
  if (bossState.dead) { bossState.deathT -= dt;
    boss.group.rotation.x = Math.min(Math.PI/2.4, boss.group.rotation.x + dt*1.4);
    boss.group.position.y = Math.max(-1.2, boss.group.position.y - dt*0.8);
    if (bossState.deathT <= 0 && G.state === 'fight') endStage(true);
    return; }
  const toPlayer = new THREE.Vector3().subVectors(G.pos, bp); toPlayer.y = 0;
  const dist = toPlayer.length();
  const targetYaw = Math.atan2(toPlayer.x, toPlayer.z);
  let dy = targetYaw - bossState.yaw;
  while (dy > Math.PI) dy -= Math.PI*2; while (dy < -Math.PI) dy += Math.PI*2;
  bossState.yaw += clamp(dy, -dt*1.1, dt*1.1);
  boss.group.rotation.y = bossState.yaw;
  let moving = 0;
  if (bossState.entranceT > 0) { bossState.entranceT -= dt; }
  else if (dist > 11) { const sp = bossState.speed * (bossState.phase2 ? 1.15 : 1);
    bp.add(toPlayer.normalize().multiplyScalar(Math.min(sp*dt, dist-10))); moving = 1;
    collide(bp, 3.4); }
  // weak point cycle: cd 22s (16 phase2), exposed 3.5s, initial 10s
  if (bossState.weakT > 0) bossState.weakT -= dt;
  else { bossState.weakCD -= dt;
    if (bossState.weakCD <= 0) { bossState.weakT = 3.5;
      bossState.weakCD = bossState.phase2 ? 16 : 22; beep(880, 1320, 0.25, 'sine', 0.1); } }
  if (boss.parts?.weakCore) boss.parts.weakCore.visible = bossState.weakT > 0;
  bossState.skillCD -= dt * (bossState.phase2 ? 1.2 : 1);
  if (bossState.skillCD <= 0 && bossState.entranceT <= 0) {
    bossSkill(); bossState.skillCD = 3.4 + Math.random()*1.6; }
  bossState.attackT = Math.max(0, bossState.attackT - dt);
  boss.update(G.time, { speed:moving, attacking:bossState.attackT > 0,
    phase2:bossState.phase2, weakExposed:bossState.weakT > 0 });
  // melee touch
  if (dist < 5.2 && bossState.entranceT <= 0) { bossState.meleeCD = (bossState.meleeCD||0) - dt;
    if (bossState.meleeCD <= 0) { bossState.meleeCD = 1.4; hurtPlayer(24); } }
}
function collide(pos, radius) {
  pos.x = clamp(pos.x, -83.5, 83.5); pos.z = clamp(pos.z, -83.5, 83.5);
  if (!stage?.colliders) return;
  for (const c of stage.colliders) {
    if (c.r) { const dx = pos.x-c.x, dz = pos.z-c.z, d = Math.hypot(dx,dz), min = c.r+radius;
      if (d > 0.001 && d < min) { pos.x = c.x + dx/d*min; pos.z = c.z + dz/d*min; } }
    else { const dx = pos.x-c.x, dz = pos.z-c.z;
      if (Math.abs(dx) < c.hw+radius && Math.abs(dz) < c.hd+radius) {
        if (c.hw+radius-Math.abs(dx) < c.hd+radius-Math.abs(dz))
          pos.x = c.x + Math.sign(dx||1)*(c.hw+radius);
        else pos.z = c.z + Math.sign(dz||1)*(c.hd+radius); } }
  }
}
function endStage(win) {
  if (G.state !== 'fight') return; G.state = 'result';
  if (win) { G.gold += 750 + 300; G.bossKills++; } // Boss金币750 + 通关300
  else if (G.snapshot) { G.mag = [...G.snapshot.mag]; G.reserve = [...G.snapshot.reserve]; }
  persist(); save = JSON.parse(localStorage.getItem(SAVE_KEY));
  $('result-title').textContent = win ? t('win') : t('lose');
  $('result-text').textContent = (win ? t('winText') : t('loseText')) +
    ` ${t('gold')} ${G.gold} · ${t('combo')} ${G.combo}`;
  show('result'); updateBest();
}

// ---------------- input ----------------
const keys = {}; let firing = false, joyVec = { x:0, y:0 };
addEventListener('keydown', e => { keys[e.code] = true;
  if (G.state === 'fight') {
    if (e.code.startsWith('Digit')) { const i = +e.code.slice(5)-1; if (i>=0 && i<5) switchWeapon(i); }
    if (e.code === 'KeyR') startReload();
    if (e.code === 'KeyQ') toggleAds();
    if (e.code === 'KeyV') thirdPerson = !thirdPerson;
    if (e.code === 'KeyF') paperUp = !paperUp;
    if (e.code === 'KeyE' || e.code === 'ShiftLeft' && e.repeat === false && keys._shiftTap) doRoll();
    if (e.code === 'Space') { jump(); e.preventDefault(); }
    if (e.code === 'Escape' || e.code === 'KeyP') pauseGame();
  } else if (G.state === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) resumeGame();
});
addEventListener('keyup', e => keys[e.code] = false);
let dragLook = null;
renderer.domElement.addEventListener('pointerdown', e => {
  if (G.state !== 'fight') return;
  if (e.pointerType === 'mouse' && e.button === 0) firing = true;
  if (e.pointerType === 'mouse' && e.button === 2) toggleAds();
  dragLook = { x:e.clientX, y:e.clientY, id:e.pointerId }; });
addEventListener('pointerup', e => { if (e.pointerType === 'mouse') firing = false;
  if (dragLook?.id === e.pointerId) dragLook = null; });
addEventListener('pointermove', e => { if (!dragLook || dragLook.id !== e.pointerId || G.state !== 'fight') return;
  // touch look only on right half; mouse drag anywhere
  if (e.pointerType !== 'mouse' && e.clientX < innerWidth*0.4) return;
  G.yaw -= (e.clientX - dragLook.x) * 0.0032 * sens;
  G.pitch = clamp(G.pitch - (e.clientY - dragLook.y) * 0.0032 * sens, -1.15, 1.15);
  dragLook.x = e.clientX; dragLook.y = e.clientY; });
addEventListener('contextmenu', e => e.preventDefault());
function toggleAds() { G.ads = !G.ads; $('btn-aim').classList.toggle('on', G.ads); }
function jump() { if (G.pos.y <= 1.73) G.vy = 5.2; }
function doRoll() { if (G.rollCD > 0 || G.stamina < 25 || G.state !== 'fight') return;
  G.stamina -= 25; G.rollT = 0.45; G.rollCD = 1.6; beep(220, 90, 0.25, 'triangle', 0.08); }
// joystick
const joy = $('joy'), knob = $('joyknob'); let joyId = null;
joy.addEventListener('pointerdown', e => { joyId = e.pointerId; joy.setPointerCapture(joyId); moveJoy(e); });
joy.addEventListener('pointermove', e => { if (e.pointerId === joyId) moveJoy(e); });
const endJoy = e => { if (e.pointerId === joyId) { joyId = null; joyVec = {x:0,y:0};
  knob.style.transform = 'translate(-50%,-50%)'; } };
joy.addEventListener('pointerup', endJoy); joy.addEventListener('pointercancel', endJoy);
function moveJoy(e) { const r = joy.getBoundingClientRect();
  let dx = (e.clientX - (r.left+r.width/2)) / (r.width/2), dy = (e.clientY - (r.top+r.height/2)) / (r.height/2);
  const m = Math.hypot(dx, dy); if (m > 1) { dx/=m; dy/=m; }
  joyVec = { x:dx, y:dy };
  knob.style.transform = `translate(calc(-50% + ${dx*36}px), calc(-50% + ${dy*36}px))`; }
const bindBtn = (id, down, up) => { const el = $(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); el.classList.add('on'); down(); });
  el.addEventListener('pointerup', () => { el.classList.remove('on'); up?.(); });
  el.addEventListener('pointercancel', () => { el.classList.remove('on'); up?.(); }); };
bindBtn('btn-fire', () => firing = true, () => firing = false);
bindBtn('btn-aim', () => toggleAds());
bindBtn('btn-roll', () => doRoll());
bindBtn('btn-jump', () => jump());
bindBtn('btn-reload', () => startReload());
bindBtn('btn-weapon', () => switchWeapon((G.weapon+1)%5));
bindBtn('btn-pause', () => pauseGame());

// ---------------- menus ----------------
function pauseGame() { if (G.state !== 'fight') return; G.state = 'pause'; show('pause'); }
function resumeGame() { if (G.state !== 'pause') return; G.state = 'fight'; show(null); }
$('btn-start').addEventListener('click', () => { show('diff');
  $('btn-continue').classList.toggle('hidden', !(save.bossKills > 0)); });
$('btn-coop').addEventListener('click', () => { $('menu-note').textContent = t('coopNote'); });
$('btn-settings-menu').addEventListener('click', () => { G.state = 'pause'; show('pause');
  $('btn-resume').textContent = t('back'); });
$('btn-diff-back').addEventListener('click', () => show('menu'));
document.querySelectorAll('[data-diff]').forEach(b => b.addEventListener('click', () => {
  G.diff = +b.dataset.diff;
  document.querySelectorAll('[data-diff]').forEach(x => x.classList.toggle('on', x === b)); }));
$('btn-to-intro').addEventListener('click', () => show('intro'));
$('btn-continue').addEventListener('click', () => show('intro'));
$('btn-intro-back').addEventListener('click', () => show('diff'));
$('btn-fight').addEventListener('click', () => buildStage());
$('btn-resume').addEventListener('click', () => { $('btn-resume').textContent = t('resume');
  if (bossState && G.state === 'pause') resumeGame(); else { G.state='menu'; show('menu'); } });
$('btn-restart').addEventListener('click', () => buildStage());
$('btn-quit').addEventListener('click', () => { G.state='menu'; show('menu'); persist(); });
$('btn-again').addEventListener('click', () => buildStage());
$('btn-result-menu').addEventListener('click', () => { G.state='menu'; show('menu'); });
document.querySelectorAll('[data-q]').forEach(b =>
  b.addEventListener('click', () => applyQuality(b.dataset.q)));
$('sens').addEventListener('input', e => sens = +e.target.value);
$('vol').addEventListener('input', e => volume = +e.target.value);

// ---------------- minimap ----------------
const mm = $('minimap').getContext('2d');
function drawMinimap() {
  const S = 118, scale = S/176, cx = S/2, cy = S/2;
  mm.clearRect(0,0,S,S); mm.fillStyle = 'rgba(40,32,22,.9)'; mm.fillRect(0,0,S,S);
  const dot = (x,z,color,r=3) => { mm.fillStyle = color; mm.beginPath();
    mm.arc(cx+x*scale, cy+z*scale, r, 0, 7); mm.fill(); };
  if (stage) { for (const c of stage.ammoCrates) if (c.visible) dot(c.position.x, c.position.z, '#ffc84d', 3);
    for (const b of stage.explosives) if (!b.userData.dead) dot(b.position.x, b.position.z, '#ff7a2a', 3.5); }
  for (const m of minions) if (!m.dead) dot(m.model.group.position.x, m.model.group.position.z, '#ff5540', 2.5);
  if (bossState && !bossState.dead) dot(bossState.pos.x, bossState.pos.z, '#ff2222', 5);
  dot(G.pos.x, G.pos.z, '#ffffff', 3.5);
  mm.strokeStyle = '#fff'; mm.beginPath(); mm.moveTo(cx+G.pos.x*scale, cy+G.pos.z*scale);
  mm.lineTo(cx+(G.pos.x-Math.sin(G.yaw)*10)*scale, cy+(G.pos.z-Math.cos(G.yaw)*10)*scale); mm.stroke();
}

// ---------------- main loop ----------------
const clock = new THREE.Clock(); let frames = 0, fpsT = performance.now(), fps = 0, shotFrames = 0;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05); G.time += dt;
  if (G.state === 'fight') {
    G.runT += dt; G.fireCD -= dt; G.rollCD -= dt;
    G.stamina = clamp(G.stamina + dt*16, 0, 100);
    if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) { G.combo = 0; updateHUD(); } }
    if (G.reloadT > 0) { G.reloadT -= dt;
      if (G.reloadT <= 0) { const w = WEAPONS[G.weapon];
        const take = Math.min(w.mag - G.mag[G.weapon], G.reserve[G.weapon]);
        G.mag[G.weapon] += take; G.reserve[G.weapon] -= take; updateHUD(); } }
    if (firing) fire();
    // move
    const sprint = keys.ShiftLeft || keys.ShiftRight;
    let f = (keys.KeyW?1:0) - (keys.KeyS?1:0) - joyVec.y;
    let s = (keys.KeyD?1:0) - (keys.KeyA?1:0) + joyVec.x;
    const m = Math.hypot(f, s); if (m > 1) { f/=m; s/=m; }
    const speed = (sprint ? 7.4 : 5.5) * (G.ads ? 0.6 : 1) * (G.rollT > 0 ? 2.1 : 1);
    moveSpeed = Math.hypot(f, s) * speed;
    G.pos.x += (-Math.sin(G.yaw)*f + Math.cos(G.yaw)*s) * speed * dt;
    G.pos.z += (-Math.cos(G.yaw)*f - Math.sin(G.yaw)*s) * speed * dt;
    collide(G.pos, 0.7);
    if (G.rollT > 0) G.rollT -= dt;
    G.vy -= 14*dt; G.pos.y += G.vy*dt;
    if (G.pos.y < 1.72) { G.pos.y = 1.72; G.vy = 0; }
    // ammo crates pickup
    if (stage) for (const c of stage.ammoCrates) {
      if (c.userData.cool > 0) { c.userData.cool -= dt; if (c.userData.cool <= 0) c.visible = true; continue; }
      if (c.visible && G.pos.distanceTo(c.position.clone().setY(G.pos.y)) < 2.1) {
        let gained = false;
        for (let i=0;i<5;i++) if (G.reserve[i] < RESERVE_MAX[i]) { gained = true;
          G.reserve[i] = Math.min(RESERVE_MAX[i], G.reserve[i] + AMMO_PICKUP[i]); }
        if (gained) { c.visible = false; c.userData.cool = 45; beep(700, 1050, 0.15, 'sine', 0.1); updateHUD(); }
        else banner(t('ammoFull'), 900); } }
    // explosive markers pulse
    if (stage) for (const b of stage.explosives) if (!b.userData.dead && b.userData.marker) {
      const mk = b.userData.marker; mk.rotation.y = G.time*2.4;
      mk.position.y = (b.userData.markerY ?? 1.28) + Math.sin(G.time*3 + b.position.x)*0.07;
      if (b.userData.ring) b.userData.ring.material.opacity = 0.55 + Math.sin(G.time*5)*0.3; }
    updateBoss(dt);
    // minions
    for (const mn of minions) { const gp = mn.model.group.position;
      if (mn.dead) { mn.deathT -= dt; mn.model.group.rotation.x = Math.min(1.4, mn.model.group.rotation.x + dt*3);
        if (mn.deathT <= 0) { scene.remove(mn.model.group); mn.gone = true; } continue; }
      const to = new THREE.Vector3().subVectors(G.pos, gp); to.y = 0; const d = to.length();
      mn.model.group.rotation.y = Math.atan2(to.x, to.z);
      if (d > 2.6) { gp.add(to.normalize().multiplyScalar(mn.speed*dt)); collide(gp, 0.9); }
      else { mn.atkCD -= dt; if (mn.atkCD <= 0) { mn.atkCD = 1.2; hurtPlayer(17.6); } }
      mn.model.update(G.time, { speed: d > 2.6 ? 1 : 0, attacking: d <= 2.6 }); }
    minions = minions.filter(mn => !mn.gone);
    // zones (red circles)
    for (let i=zones.length-1;i>=0;i--) { const z = zones[i]; z.t -= dt;
      z.mesh.material.opacity = 0.3 + 0.25*Math.abs(Math.sin(G.time*12));
      if (z.t <= 0) { scene.remove(z.mesh, z.ring); zones.splice(i,1);
        burst(new THREE.Vector3(z.x, 0.5, z.z), 0xff5522, 34, 10);
        explosionFx(new THREE.Vector3(z.x, 0.7, z.z), Math.max(0.8, z.r / 6)); boomSound();
        if (Math.hypot(G.pos.x-z.x, G.pos.z-z.z) < z.r && G.pos.y < 3) hurtPlayer(z.dmg); } }
    // projectiles
    for (let i=projectiles.length-1;i>=0;i--) { const p = projectiles[i];
      p.mesh.position.add(p.vel.clone().multiplyScalar(dt)); p.life -= dt;
      if (p.mesh.position.distanceTo(G.pos) < 1.1) { hurtPlayer(p.dmg); p.life = 0; }
      if (p.life <= 0) { scene.remove(p.mesh); projectiles.splice(i,1); } }
    drawMinimap();
    if ((frames & 15) === 0) updateHUD();
  }
  // particles always
  for (let i=particles.length-1;i>=0;i--) { const p = particles[i]; p.life -= dt;
    const arr = p.mesh.geometry.attributes.position.array;
    p.vel.forEach((v, k) => { v.y -= 9*dt; arr[k*3]+=v.x*dt; arr[k*3+1]+=v.y*dt; arr[k*3+2]+=v.z*dt; });
    p.mesh.geometry.attributes.position.needsUpdate = true;
    p.mesh.material.opacity = clamp(p.life/0.8, 0, 1);
    if (p.life <= 0) { scene.remove(p.mesh); particles.splice(i,1); } }
  // fx: fireballs / shockwaves / pillars expand + fade; flash lights decay
  for (let i=fx.length-1;i>=0;i--) { const f = fx[i]; f.life -= dt;
    const k = 1 - Math.max(f.life, 0) / f.max;
    f.mesh.scale.copy(f.baseScale).multiplyScalar(1 + k * f.grow);
    f.mesh.material.opacity = f.baseOpacity * Math.pow(1 - k, 1.4);
    if (f.life <= 0) { scene.remove(f.mesh); f.mesh.geometry.dispose();
      f.mesh.material.dispose(); fx.splice(i,1); } }
  flashLight.intensity *= Math.exp(-dt * 14);
  if (muzzleT > 0) { muzzleT -= dt; if (muzzleT <= 0) muzzleFlash.visible = false; }
  muzzleLight.intensity *= Math.exp(-dt * 42);
  for (const p of projectiles) p.mesh.scale.setScalar(1 + Math.sin(G.time * 22) * 0.22);
  // camera + weapon
  G.shake *= Math.exp(-dt*7);
  camera.position.copy(G.pos).add(new THREE.Vector3(
    (Math.random()-.5)*G.shake*0.12, (Math.random()-.5)*G.shake*0.1, 0));
  camera.rotation.set(G.pitch, G.yaw, G.rollT > 0 ? Math.sin((0.45-G.rollT)/0.45*Math.PI)*0.5 : 0, 'YXZ');
  camera.fov += ((G.ads ? (G.weapon===2 ? 32 : 55) : 72) - camera.fov) * Math.min(1, dt*10);
  camera.updateProjectionMatrix();
  const wm = weaponModels[G.weapon];
  if (wm) { const adsPos = new THREE.Vector3(0, -0.185, -0.55), hipPos = new THREE.Vector3(0.33, -0.33, -0.66);
    const sprinting = (keys.ShiftLeft || keys.ShiftRight) && !G.ads && G.state === 'fight';
    const target = (G.ads ? adsPos : hipPos).clone();
    if (sprinting) { target.x += 0.05; target.y -= 0.045; } // gun drops across body
    wm.position.lerp(target, Math.min(1, dt*12));
    wm.position.y += Math.sin(G.time*(sprinting ? 11 : 1.7))*(sprinting ? 0.012 : 0.003);
    wm.position.x += sprinting ? Math.sin(G.time*5.5)*0.008 : 0;
    // reload: gun cants while the support hand leaves the fore-end, drops
    // to the magazine and comes back; firing hand never leaves the grip.
    // Roll/sprint tilt the whole gun+hands together (hands are children).
    const rl = G.reloadT > 0 ? 1 - G.reloadT / WEAPONS[G.weapon].rl : 0;
    const rlDip = G.reloadT > 0 ? Math.sin(Math.min(rl, 1) * Math.PI) : 0;
    wm.rotation.set(rlDip * 0.38, rlDip * -0.18,
      (sprinting ? -0.42 : 0) + (G.rollT > 0 ? Math.sin((0.45-G.rollT)/0.45*Math.PI)*0.35 : 0));
    const hands = wm.userData.hands;
    if (hands) { const sup = hands.sup;
      sup.position.copy(sup.userData.basePos).add(new THREE.Vector3(
        -0.035 * rlDip, -0.17 * rlDip, 0.30 * rlDip));
      sup.rotation.x = rlDip * 0.55; } }
  // protagonist model: full body in third person, legs/torso looking down
  if (player) {
    const pState = { speed: moveSpeed, ads: G.ads, paper: paperUp, weapon: G.weapon,
      reloading: G.reloadT > 0 ? 1 - G.reloadT / WEAPONS[G.weapon].rl : 0,
      roll: G.rollT > 0, airborne: G.pos.y > 1.74 };
    player.group.position.set(G.pos.x, G.pos.y - 1.72, G.pos.z);
    player.group.rotation.y = G.yaw + ((SHOT === 'third' || SHOT === 'paper') ? 2.75 : 0);
    player.group.rotation.x = G.rollT > 0 ? Math.sin((0.45-G.rollT)/0.45*Math.PI) * -1.9 : 0;
    player.group.visible = thirdPerson;
    player.update(G.time, pState);
    fpBody.group.position.set(G.pos.x, G.pos.y - 1.72, G.pos.z);
    fpBody.group.rotation.y = G.yaw;
    fpBody.group.visible = !thirdPerson && G.state === 'fight';
    fpBody.update(G.time, pState);
    if (wm) wm.visible = !thirdPerson && !paperUp && SHOT !== 'feet';
    if (fpPaper) fpPaper.visible = paperUp && !thirdPerson && G.state === 'fight';
    if (thirdPerson) { const cd = (SHOT === 'third' || SHOT === 'paper') ? 2.7 : 4.4;
      camera.position.add(new THREE.Vector3(
        Math.sin(G.yaw) * cd, cd * 0.28, Math.cos(G.yaw) * cd)); }
  }
  // sun shadow follows player
  sun.position.set(G.pos.x-40, 55, G.pos.z+25); sun.target.position.copy(G.pos);
  renderer.info.autoReset = false; renderer.info.reset();
  if (QUALITY[quality].bloom) composer.render(); else renderer.render(scene, camera);
  frames++; const now = performance.now();
  if (now - fpsT > 500) { fps = Math.round(frames*1000/(now-fpsT)); frames = 0; fpsT = now;
    const info = renderer.info.render;
    $('stats').textContent = `${quality} · ${fps} FPS\ncalls ${info.calls}\ntris ${(info.triangles/1000).toFixed(0)}k`;
    window.__stats = { quality, fps, calls:info.calls, triangles:info.triangles }; }
  if (SHOT && ++shotFrames === 14) window.__ready = true;
}

// ---------------- boot / shot modes ----------------
applyQuality(quality); applyLang(); show('menu'); frame();
if (!params.has('stats')) $('stats').style.display='none';
window.__game = { G, get bossState(){return bossState}, get stage(){return stage},
  get minions(){return minions}, buildStage, fire, explodeBarrel, damageBoss, summonMinions, scene, camera };
if (SHOT === 'loading') { show('loading'); setLoad(0.63, t('building')); }
else if (['fight','boss','fx','ads','hands','feet','third','paper','lookdown'].includes(SHOT)) {
  buildStage().then(() => {
    const wIdx = parseInt(params.get('w') || '0', 10);
    if (wIdx >= 0 && wIdx < 5) switchWeapon(wIdx, true);
    if (SHOT === 'boss' || SHOT === 'fx') { G.pos.set(6, 1.72, -18); G.yaw = 0.28; G.pitch = 0.10; }
    if (SHOT === 'ads') { G.pos.set(0, 1.72, 20); G.ads = true;
      weaponModels[G.weapon].position.set(0, -0.185, -0.55); }
    if (SHOT === 'hands') { G.pos.set(0, 1.72, 26); G.pitch = -0.06; }
    if (SHOT === 'third' || SHOT === 'paper') { G.pos.set(-3, 1.72, 18); G.yaw = 0.38; G.pitch = -0.05;
      thirdPerson = true; paperUp = SHOT === 'paper'; }
    if (SHOT === 'lookdown') { G.pos.set(0, 1.72, 26); G.pitch = -0.95; }
    if (SHOT === 'feet') { G.pos.set(3.1, 0.95, -30.2); G.yaw = 0.34; G.pitch = -0.14;
      weaponModels.forEach(w => w.visible = false);
      if (bossState) bossState.speed = 0; }
    if (SHOT === 'fx') setTimeout(() => { const b = stage.explosives[3];
      if (b) explodeBarrel(b); firing = true; setTimeout(() => firing = false, 700); }, 350);
    else if (SHOT === 'fight') { G.pos.set(0, 1.72, 34); }
    if (bossState) { bossState.weakT = 3.5; bossState.entranceT = 0; }
    shotFrames = 0; });
}
// NET stub: co-op architecture reserved. Next phase ports invite-code WebRTC
// (host-authoritative: boss/minions/barrels/crates state sync) from single-file.
export const NET = { connected:false, role:null, connect(){ throw new Error('co-op not migrated yet'); } };
