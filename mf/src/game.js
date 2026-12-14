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
    fullscreen:'⛶ 全屏', fsTitle:'iOS 全屏方法', fsText:'iPhone Safari 不支持网页全屏。点浏览器「分享」→「添加到主屏幕」，再从桌面图标打开，就是全屏横屏。', fsOk:'知道了', entrance:'腊 味 将 军', phase2:'它发狂了！', ammoFull:'备弹已满', noAmmo:'没子弹了，找子弹箱！', locked:(n,st)=>`${n} 第${st}关解锁` },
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
    fullscreen:'⛶ Fullscreen', fsTitle:'Fullscreen on iOS', fsText:'iPhone Safari does not allow web fullscreen. Tap Share → Add to Home Screen, then open from the home-screen icon for fullscreen landscape.', fsOk:'Got it', entrance:'GENERAL CURED-MEAT', phase2:'It is enraged!', ammoFull:'Reserve ammo full', noAmmo:'Out of ammo — find an ammo crate!', locked:(n,st)=>`${n} unlocks at Stage ${st}` },
};
const t = k => T[lang][k];
function applyLang() {
  localStorage.setItem('tyrant_lang', lang);
  document.querySelectorAll('#langseg-menu button,#langseg-set button')
    .forEach(b => b.classList.toggle('on', b.dataset.lang === lang));
  $('game-title').textContent = t('title'); $('load-title').textContent = t('title');
  $('btn-start').textContent = t('start'); $('btn-coop').textContent = t('coop');
  $('btn-settings-menu').textContent = t('settings'); $('btn-fullscreen').textContent=t('fullscreen'); $('btn-fullscreen-pause').textContent=t('fullscreen'); $('fs-guide-title').textContent=t('fsTitle'); $('fs-guide-text').textContent=t('fsText'); $('btn-fs-guide-ok').textContent=t('fsOk'); $('menu-note').textContent = t('menuNote');
  $('diff-title').textContent = t('diff'); $('btn-to-intro').textContent = t('stage1');
  $('btn-continue').textContent = t('cont'); $('btn-diff-back').textContent = t('back');
  document.querySelector('[data-diff="0"]').textContent = t('easy');
  document.querySelector('[data-diff="1"]').textContent = t('normal');
  document.querySelector('[data-diff="2"]').textContent = t('hard');
  $('intro-title').textContent = t('stage1'); $('intro-text').textContent = t('intro');
  $('tutorial-text').textContent = lang==='zh'
    ? '教程：左摇杆移动（推满冲刺）· 右侧拖动瞄准 · 瞄准点按切换 · 翻滚无敌帧躲红圈 · 打发光弱点×4 · 油桶可打爆 · 子弹箱补弹 · 举白纸逼 Boss 露弱点'
    : 'Tutorial: left stick move (push full to sprint) · drag right side to aim · tap Aim to toggle ADS · roll through red circles · hit the glowing weak point x4 · shoot barrels · ammo crates refill · raise the White Paper to force the weak point open';
  $('btn-fight').textContent = t('fight'); $('btn-intro-back').textContent = t('back');
  $('pause-title').textContent = t('pause'); $('set-quality-label').textContent = t('quality');
  $('set-vol-label').textContent = t('vol');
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
  { cd:.144, dmg:13, mag:30, pel:1, spr:.035, adsSpr:.004, rl:1.4, recoil:.013, auto:true, unlock:1, adsY:-0.151 },
  { cd:1.1,  dmg:9,  mag:8,  pel:8, spr:.09,  adsSpr:.05,  rl:1.8, recoil:.058, auto:false, unlock:1, adsY:-0.108 },
  { cd:1.6,  dmg:70, mag:5,  pel:1, spr:.065, adsSpr:0,    rl:2.0, recoil:.09, auto:false, unlock:1, adsY:-0.151 },
  { cd:.22,  dmg:18, mag:40, pel:1, spr:.028, adsSpr:.003, rl:1.6, recoil:.006, auto:true, unlock:4, adsY:-0.151 },
  { cd:.3,   dmg:11, mag:30, pel:1, spr:.038, adsSpr:.006, rl:1.5, recoil:.009, auto:true, unlock:5, adsY:-0.120 },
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
  score:G.gold, bossKills:G.bossKills, unlockedStage:Math.max(save.unlockedStage||1, G.stage), upg:save.upg||null, ach:save.ach||[], cycle:save.cycle||0, runT:Math.round(G.runT), mag:WEAPONS.map(w=>w.mag) })); } catch {} }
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
const audioLog = []; // probe: {kind, t}
function ensureAudio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch {} }
  if (AC && AC.state === 'suspended') AC.resume(); }
addEventListener('pointerdown', ensureAudio, { passive:true });
addEventListener('keydown', ensureAudio);
function noiseBurst(dur, freq, vol, kind) {
  audioLog.push({ kind, t: performance.now() });
  if (!AC || volume <= 0) return;
  const n = Math.max(1, AC.sampleRate * dur), buf = AC.createBuffer(1, n, AC.sampleRate);
  const d = buf.getChannelData(0);
  for (let i=0;i<n;i++) d[i] = (Math.random()*2-1) * (1 - i/n);
  const src = AC.createBufferSource(); src.buffer = buf;
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = AC.createGain(); g.gain.value = vol * volume;
  src.connect(f).connect(g).connect(AC.destination); src.start();
}
// Boss 专属吼声：腊味将军油锅怒吼（低频锯齿+噪声咆哮）
function bossRoar(kind = 'entrance') {
  audioLog.push({ kind:'roar-'+kind, t: performance.now() });
  const base = { entrance:[72,38,1.5,.34], phase2:[88,44,1.2,.32],
                 weak:[110,66,.55,.2], death:[64,26,2.2,.36] }[kind] || [72,38,1,.3];
  beep(base[0], base[1], base[2], 'sawtooth', base[3]);
  beep(base[0]*1.5, base[1]*1.4, base[2]*0.8, 'square', base[3]*0.45);
  noiseBurst(base[2]*0.7, 520, base[3]*0.8, 'roar-noise');
}
function materialAt(x, z) {
  if (Math.abs(z-14) < 1.3 || Math.abs(z+18) < 1.3) return 'metal';   // 铁轨
  if (Math.abs(x) < 7.5 || Math.abs(z-10) < 6 || Math.abs(z+24) < 6 ||
      Math.hypot(x, z+38) < 16) return 'concrete';                     // 水泥大道/竞技场
  return 'mud';                                                          // 泥土地面
}
function footstep(mat, vol = 0.1) {
  const cfg = { concrete:[900,.07], mud:[260,.11], metal:[2400,.09],
                water:[1400,.12], wood:[600,.08] }[mat] || [700,.08];
  noiseBurst(cfg[1], cfg[0], vol, 'step-'+mat);
}
let stepAcc = 0, bossStepAcc = 0, wasAirborne = false;

// ---------------- game state ----------------
const G = { state:'menu', stage:1, diff:1, hp:300, armor:100, stamina:100, gold:save.score|0,
  bossKills:save.bossKills|0, runT:save.runT||0, combo:0, comboT:0, weapon:0,
  mag:[...save.ammo], reserve:[...save.reserve], reloadT:0, fireCD:0, ads:false,
  yaw:0, pitch:0, bloom:0, recoilPitch:0, recoilYaw:0, recoilGun:0, nextShotAt:0, pos:new THREE.Vector3(0, 1.72, 50), vy:0, rollT:0, rollCD:0, shake:0,
  snapshot:null, time:0 };
let drops = [];
let stage = null, boss = null, bossState = null, player = null, fpBody = null, fpPaper = null, thirdPerson = false,
    paperUp = false, paperT = 0, paperCD = 0, moveSpeed = 0, minions = [], zones = [], projectiles = [],
    particles = [], weaponModels = [], sens = 1;
const raycaster = new THREE.Raycaster();

function show(id) { for (const s of ['menu','diff','intro','pause','result','loading','shop','codex'])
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
  const wb = $('weaponbar');
  if (wb) wb.innerHTML = WEAPONS.map((w,i) => {
    const locked = G.stage < w.unlock;
    return `<span class="${i===G.weapon?'on':''} ${locked?'lock':''}">${locked?'🔒':''}${t('weapons')[i]}${locked?' · '+(lang==='zh'?'第'+w.unlock+'关':'Stage '+w.unlock):''}</span>`;
  }).join('');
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
    camera.add(muzzleFlash, muzzleLight);
    weaponModels.forEach((wm,i) => { const rp = makeReloadProp(i);
      rp.visible = false; wm.add(rp); wm.userData.reloadProp = rp; }); }
  if (!player) { player = buildPlayer(); scene.add(player.group);
    fpBody = buildFirstPersonBody(); scene.add(fpBody.group);
    fpPaper = buildFirstPersonPaper(); camera.add(fpPaper); }
  scene.add(camera);
  if (!window.__skyDone) { window.__skyDone = true;
    const cloudMat = new THREE.MeshBasicMaterial({ color:0xf6e8dc, transparent:true, opacity:0.55, fog:false });
    for (let i=0;i<14;i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(9+Math.random()*13,12,8), cloudMat);
      c.scale.y = 0.32; const a = i/14*Math.PI*2;
      c.position.set(Math.cos(a)*190, 62+Math.random()*26, Math.sin(a)*190); scene.add(c); }
    const sunGlow = new THREE.Mesh(new THREE.CircleGeometry(26,32),
      new THREE.MeshBasicMaterial({ color:0xffd9a0, transparent:true, opacity:0.5, fog:false }));
    sunGlow.position.set(-150, 105, -190); sunGlow.lookAt(0,10,0); scene.add(sunGlow);
    window.__birds = [];
    const birdMat = new THREE.MeshBasicMaterial({ color:0x2a2018, fog:false });
    for (let i=0;i<9;i++) { const b = new THREE.Mesh(new THREE.ConeGeometry(0.5,1.6,5), birdMat);
      b.rotation.z = Math.PI/2; scene.add(b); window.__birds.push(b); }
    // chimney smoke columns
    const smokeMat = new THREE.MeshBasicMaterial({ color:0x8a7a6e, transparent:true, opacity:0.28 });
    window.__smoke = [];
    for (const [sx,sz] of [[-52,-46],[48,-58],[-64,22],[60,30]])
      for (let i=0;i<5;i++) { const sm = new THREE.Mesh(new THREE.SphereGeometry(1.6+i*0.9,10,8), smokeMat);
        sm.position.set(sx+i*0.7, 17+i*3.4, sz); scene.add(sm); window.__smoke.push(sm); }
  }
  if (!window.__midDone) { window.__midDone = true;
    // 中场主题填充：挂肉架/腊肉串/木箱/路灯（两侧留通道，碰撞准确）
    const rackMat = new THREE.MeshStandardMaterial({ color:0x5a4230, roughness:0.8 });
    const meatMat = new THREE.MeshStandardMaterial({ color:0x7a2e22, roughness:0.35 });
    const fatMat = new THREE.MeshStandardMaterial({ color:0xe8d8b8, roughness:0.5 });
    const crateMat = new THREE.MeshStandardMaterial({ color:0x8a6a42, roughness:0.85 });
    const lampMat = new THREE.MeshStandardMaterial({ color:0xffc873, emissive:0xff9a3c, emissiveIntensity:1.6 });
    const spots = [[-11,34],[11,26],[-12,12],[12,2],[-11,-10],[11,-20],[-13,-30],[13,-34],[0,18],[-16,44],[16,44]];
    for (const [x,z] of spots) {
      const rack = new THREE.Group();
      for (const dx of [-1.6,1.6]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.11,3.4,8), rackMat);
        post.position.set(dx,1.7,0); post.castShadow = true; rack.add(post); }
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,3.6,8), rackMat);
      bar.rotation.z = Math.PI/2; bar.position.y = 3.3; rack.add(bar);
      for (let i=0;i<4;i++) { const meat = new THREE.Mesh(new THREE.CapsuleGeometry(0.34,1.15,6,12),
          i%2 ? meatMat : fatMat);
        meat.position.set(-1.25+i*0.83, 2.15, 0); meat.castShadow = true; rack.add(meat); }
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.17,10,8), lampMat);
      lamp.position.set(0,3.62,0); rack.add(lamp);
      rack.position.set(x,0,z); rack.rotation.y = (x>0?-1:1)*0.35;
      scene.add(rack);
      stage.colliders.push({ x, z, hw:1.9, hd:0.55 });
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.3,1.3,1.3), crateMat);
      crate.position.set(x+(x>0?2.6:-2.6), 0.65, z+1.6); crate.rotation.y = 0.4;
      crate.castShadow = true; scene.add(crate);
      stage.colliders.push({ x:crate.position.x, z:crate.position.z, hw:0.75, hd:0.75 });
    } }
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
  banner(t('entrance')); bossRoar('entrance'); G.shake = 0.35;
}

// ---------------- combat helpers ----------------
function dmgNum(worldPos, text, color='#ffe9b0', size=17) { if (typeof SET !== 'undefined' && !SET.dmgnum) return;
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
  if (typeof SET !== 'undefined' && SET.vibrate) navigator.vibrate?.(40);
  $('hurtflash').style.opacity = 0.9; setTimeout(() => $('hurtflash').style.opacity = 0, 130);
  beep(160, 70, 0.18, 'sawtooth', 0.14); updateHUD();
  if (G.hp <= 0) endStage(false);
}
function addCombo() { G.combo++; G.comboT = G.combo >= 25 ? 2.5 : 2.0; // 25连熟手窗口2.5s
  if ([10,25,50,100].includes(G.combo))
    banner(lang==='zh' ? {10:'10连 · 疾风 移速+10%',25:'25连 · 熟手 换弹+25%',50:'50连 · 破绽 弱点×5',100:'100连 · 白纸之怒'}[G.combo]
                       : {10:'10 Combo · Gale +10% speed',25:'25 Combo · Adept +25% reload',50:'50 Combo · Weak x5',100:'100 Combo · White-Paper Wrath'}[G.combo], 1600); }
function damageBoss(dmg, pos, kind) {
  if (!bossState || bossState.dead) return;
  bossState.hp -= dmg; bossState.hitFlash = 0.12; addCombo();
  burst(pos, kind === 'weak' ? 0xffb03a : 0xff6a3a, kind === 'weak' ? 22 : 10, 8);
  dmgNum(pos, (kind==='weak' ? t('weak')+' ' : kind==='head' ? t('head')+' ' : '') + Math.round(dmg),
    kind==='weak' ? '#ff9933' : kind==='head' ? '#ff6655' : '#ffe9b0', kind==='weak' ? 23 : 17);
  $('hitmark').style.opacity = 1; setTimeout(() => $('hitmark').style.opacity = 0, 90);
  if (!bossState.phase2 && bossState.hp <= bossState.max/2 && bossState.hp > 0) {
    bossState.phase2 = true; banner(t('phase2')); bossRoar('phase2');
    if (!bossState.halfSummoned) { bossState.halfSummoned = true; summonMinions(2); } }
  updateHUD();
  if (bossState.hp <= 0) { bossState.dead = true; bossState.deathT = 2.8; bossRoar('death'); boomSound(); G.shake = 0.5;
    burst(bossState.pos.clone().add(new THREE.Vector3(0,5,0)), 0xff7722, 60, 12); }
}
function damageMinion(m, dmg, pos) {
  m.hp -= dmg; addCombo(); dmgNum(pos, Math.round(dmg), '#cfe8a8', 15);
  if (m.hp <= 0 && !m.dead) { m.dead = true; m.deathT = 0.8; G.gold += 300; // 小弟金币300起
    if (Math.random() < 0.55) { // 掉落补给包：弹药+生命
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.55,0.35,0.55),
        new THREE.MeshStandardMaterial({ color:0x3f7a34, emissive:0x1d5a18, emissiveIntensity:0.7 }));
      mesh.position.copy(m.model.group.position).setY(0.35); scene.add(mesh);
      drops.push({ mesh, t:25 }); }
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
    const model = buildMinion(); model.group.scale.setScalar(1.45); const a = (i / Math.max(n,1)) * Math.PI*2 + G.time;
    model.group.position.set(bossState.pos.x + Math.sin(a)*9, 0, bossState.pos.z + Math.cos(a)*9);
    scene.add(model.group);
    const hp = Math.round(BOSS_HP * DIFF.hp[G.diff] / 16); // 小弟血量 Boss 十六分之一
    minions.push({ model, hp, max:hp, dead:false, atkCD:0, speed:3.46 }); }
  // 召唤无声
}

// ---------------- upgrades / shop (旧版口径) ----------------
const UPG_LINES = ['dmg','cd','mag','rl'], UPG_PRICE = [200,350,550];
const upgLvl = (w,l) => (save.upg?.[w]?.[l]) || 0;
const magCap = w => Math.round(WEAPONS[w].mag * (1 + 0.25 * upgLvl(w,2)));
const dmgMul = w => 1 + 0.08 * upgLvl(w,0);
const cdMul = w => Math.pow(0.94, upgLvl(w,1));
// tracer pool
const tracers = [];
for (let i=0;i<20;i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012,0.012,1,6),
  new THREE.MeshBasicMaterial({ color:0xffd27a, transparent:true, opacity:0,
    blending:THREE.AdditiveBlending, depthWrite:false }));
  m.visible = false; scene.add(m); tracers.push({ mesh:m, life:0 }); }
let tracerIdx = 0;
function spawnTracer() {
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  const from = G.pos.clone().add(new THREE.Vector3(0,-0.08,0)).addScaledVector(dir, 1.2);
  const to = from.clone().addScaledVector(dir, 42);
  const tr = tracers[tracerIdx++ % tracers.length];
  tr.mesh.position.copy(from).add(to).multiplyScalar(0.5);
  tr.mesh.scale.set(1, from.distanceTo(to), 1);
  tr.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), dir);
  tr.mesh.material.color.set([0xffd27a,0xffa04a,0xffe9a8,0x7ae0ff,0xa8e6ff][G.weapon]);
  tr.mesh.material.opacity = 0.75; tr.life = 0.09; tr.mesh.visible = true;
}
// ejected shells pool (per-weapon size/color; laser/freeze = energy shards)
const shells = [];
for (let i=0;i<28;i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.011,0.011,0.045,8),
  new THREE.MeshStandardMaterial({ color:0xc9973f, metalness:0.9, roughness:0.3 }));
  m.visible = false; scene.add(m);
  shells.push({ mesh:m, vel:new THREE.Vector3(), rot:new THREE.Vector3(), life:0 }); }
let shellIdx = 0;
function ejectShell() {
  const w = G.weapon; if (w >= 3) { // laser/freeze: energy shards, no brass
    burst(G.pos.clone().add(new THREE.Vector3(0.3,-0.1,-0.4)), w===3?0x7ae0ff:0xa8e6ff, 4, 2.5); return; }
  const sh = shells[shellIdx++ % shells.length];
  const right = new THREE.Vector3(Math.cos(G.yaw),0,-Math.sin(G.yaw));
  sh.mesh.position.copy(G.pos).add(right.clone().multiplyScalar(0.28)).add(new THREE.Vector3(0,-0.12,0));
  sh.mesh.scale.setScalar(w===0 ? 1 : w===1 ? 1.9 : 1.6); // 步枪小/霰弹大红/狙击大
  sh.mesh.material.color.set(w===1 ? 0xa8231c : 0xc9973f);
  sh.vel.copy(right).multiplyScalar(1.6 + Math.random()*0.7);
  sh.vel.y = 2.0 + Math.random()*0.8;
  sh.rot.set(Math.random()*14, Math.random()*14, Math.random()*14);
  sh.life = 1.15; sh.mesh.visible = true;
}
// reload magazine prop per weapon (visible mag in hand during reload)
function makeReloadProp(i) {
  const mats = [0x2c2c30, 0xa8231c, 0x2c2c30, 0x18c8ee, 0x9fd4e8];
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, i===1?0.09:0.17, 0.085),
    new THREE.MeshStandardMaterial({ color:mats[i], roughness:0.45,
      emissive: i>=3 ? mats[i] : 0x000000, emissiveIntensity: i>=3 ? 0.9 : 0 }));
  m.position.set(0, -0.20, -0.08); m.rotation.x = i===0 ? 0.28 : 0.08;
  return m;
}
// ---------------- weapons ----------------
function switchWeapon(i, force) {
  if (!force && G.stage < WEAPONS[i].unlock) { // 激光第4关/冷冻第5关解锁
    banner(t('locked')(t('weapons')[i], WEAPONS[i].unlock), 1400); return; }
  if (i === G.weapon && !force) return; G.weapon = i; G.reloadT = 0; G.ads = false;
  $('btn-aim').classList.remove('on');
  weaponModels.forEach((w, k) => w.visible = k === i); updateHUD(); beep(500, 300, 0.07, 'square', 0.05);
}
function startReload() { const w = WEAPONS[G.weapon];
  if (G.reloadT > 0 || G.mag[G.weapon] >= magCap(G.weapon) || G.reserve[G.weapon] <= 0) return;
  G.reloadT = w.rl * (G.combo >= 25 ? 0.8 : 1) * Math.pow(0.88, upgLvl(G.weapon,3)); beep(320, 180, 0.12, 'square', 0.07); updateHUD(); }
const muzzleLight = new THREE.PointLight(0xffc06a, 0, 18, 1.9);
const muzzleFlash = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 10),
  new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false }));
muzzleFlash.visible = false;
let muzzleT = 0;
function fire() {
  const w = WEAPONS[G.weapon];
  // 射击间隔按真实时间戳判定（旧版口径 cd），低帧率下 dt 上限不会把间隔拉长
  const nowMs = performance.now();
  if (nowMs < G.nextShotAt || G.reloadT > 0 || G.state !== 'fight') return;
  if (G.mag[G.weapon] <= 0) { banner(t('noAmmo'), 1200); startReload();
    G.nextShotAt = nowMs + 300; G.fireCD = 0.3; return; }
  ejectShell(); G.nextShotAt = nowMs + w.cd * cdMul(G.weapon) * 1000; G.fireCD = w.cd * cdMul(G.weapon);
  // 后坐力：视角上跳+微横偏，ADS 减弱，连发累积后在主循环回正
  const rk = w.recoil * (G.ads ? 0.55 : 1);
  G.recoilPitch = Math.min(G.recoilPitch + rk, 0.16);
  G.recoilYaw += (Math.random() - 0.5) * rk * 0.7;
  G.recoilGun = Math.min(G.recoilGun + rk * 6, 0.55); G.mag[G.weapon]--; G.shake = Math.min(0.4, G.shake + (G.weapon===2?0.16:0.05));
  beep([900,500,300,1400,1100][G.weapon], 120, G.weapon===2?0.3:0.12, 'square', 0.13);
  // muzzle flash (color per weapon) + light kick
  const mfColors = [0xffd98a, 0xffb45e, 0xffe6a8, 0x7ae0ff, 0xa8e6ff];
  muzzleFlash.userData.mat.color.set(mfColors[G.weapon]);
  muzzleFlash.position.set(G.ads ? 0 : 0.33, G.ads ? -0.16 : -0.27, -1.28);
  muzzleFlash.rotation.z = Math.random() * Math.PI;
  muzzleFlash.scale.setScalar((G.weapon === 2 ? 2.0 : G.weapon === 1 ? 1.6 : 1.25) * (G.ads ? 0.55 : 1));
  muzzleFlash.visible = true; muzzleFlash.userData.mat.opacity = 0.95; muzzleT = 0.075;
  // 枪口烟 + 曳光
  burst(G.pos.clone().add(new THREE.Vector3(0,-0.1,-0.5)), 0xb8a898, 3, 1.6);
  spawnTracer();
  muzzleLight.color.set(mfColors[G.weapon]); muzzleLight.intensity = 26;
  muzzleLight.position.copy(muzzleFlash.position);
  const spread = (G.ads ? w.adsSpr : w.spr) * (1 + G.bloom) * (moveSpeed > 3 ? 1.35 : 1); G.bloom = Math.min(G.bloom + 0.22, 1.1); const dmg = w.dmg * dmgMul(G.weapon);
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
        testSphere(wc, 1.15, hit => damageBoss(dmg * (G.combo>=50?5:4), hit, 'weak')); }
      testSphere(bp.clone().add(new THREE.Vector3(0,10.2,0)).add(fwd.clone().multiplyScalar(0.35)), 1.45,
        hit => damageBoss(dmg*2, hit, 'head'));
      testSphere(bp.clone().add(new THREE.Vector3(0,5.9,0)), 2.95,
        hit => damageBoss(dmg, hit, 'body'));
      testSphere(bp.clone().add(new THREE.Vector3(0,2.0,0)), 2.05,
        hit => damageBoss(dmg*0.7, hit, 'leg'));
    }
    for (const m of minions) if (!m.dead)
      testSphere(m.model.group.position.clone().add(new THREE.Vector3(0,1.5,0)), 1.25,
        hit => damageMinion(m, dmg, hit));
    for (const b of stage.explosives) if (!b.userData.dead)
      testSphere(b.position.clone().add(new THREE.Vector3(0,0.7,0)), 0.85, hit => {
        b.userData.hp -= dmg; burst(hit, 0xffcf3d, 6, 4);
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
    spawnZone(bp.x, bp.z, 14, 26); // 放技能无声，落地才响
  } else if (kind === 1) { // radial projectiles
    for (let i=0;i<14;i++){ const a = i/14*Math.PI*2 + G.time;
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10),
        new THREE.MeshStandardMaterial({ color:0xff7722, emissive:0xff4400, emissiveIntensity:2.2 }));
      mesh.position.copy(bp).add(new THREE.Vector3(0, 4.5, 0)); scene.add(mesh);
      projectiles.push({ mesh, vel:new THREE.Vector3(Math.sin(a)*16, 0, Math.cos(a)*16), dmg:18, life:4 }); }
    // 放技能无声
  } else if (kind === 2) { // far ring zones around boss (self-centered)
    for (let i=0;i<6;i++){ const a = i/6*Math.PI*2 + G.time*0.7;
      spawnZone(bp.x + Math.sin(a)*20, bp.z + Math.cos(a)*20, 6, 24); }
    // 放技能无声
  } else { summonMinions(2); }
}
function updateBoss(dt) {
  if (!bossState) return;
  const bp = bossState.pos;
  if (bossState.dead) { bossState.deathT -= dt; // 专属结束：仰面倒下、肚皮朝天蒸汽
    boss.update(G.time, { dead:true, phase2:bossState.phase2 });
    if (Math.random() < dt*6) burst(bp.clone().add(new THREE.Vector3(0,4,0)), 0xcccccc, 8, 3);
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
  if (bossState.entranceT > 0) { // 专属出场：从屠宰场屋顶跃下砸地，展臂怒吼
    const prev = bossState.entranceT; bossState.entranceT -= dt;
    const k = 1 - Math.max(bossState.entranceT, 0) / 2.4; // 0..1
    boss.group.position.y = k < 0.5 ? Math.sin(k/0.5 * Math.PI/2) * 6.5 * (1-k*1.4) : 0;
    if (prev > 1.2 && bossState.entranceT <= 1.2) { // 砸地瞬间
      boss.group.position.y = 0; G.shake = Math.max(G.shake, 0.55);
      noiseBurst(0.5, 180, 0.4, 'boss-land'); beep(55, 28, 0.7, 'sine', 0.36);
      burst(bp.clone().add(new THREE.Vector3(0,0.4,0)), 0x9a7a5a, 46, 9); }
    bossState.attackT = Math.max(bossState.attackT, 0.4); // 展臂咆哮姿态
  }
  else if (dist > 4.4) { const sp = bossState.speed * (bossState.phase2 ? 1.15 : 1);
    const stepLen = Math.min(sp*dt, dist-4.2);
    const beforeX = bp.x, beforeZ = bp.z;
    bp.add(toPlayer.normalize().multiplyScalar(stepLen)); moving = sp;
    collide(bp, 2.6, true);
    // 卡住绕障：实际位移远小于预期时切线绕行
    const moved = Math.hypot(bp.x-beforeX, bp.z-beforeZ);
    if (moved < stepLen*0.35 && dist > 6) {
      const tx = -toPlayer.z, tz = toPlayer.x;
      bp.x += tx * sp * dt * 0.9; bp.z += tz * sp * dt * 0.9; collide(bp, 2.6, true); }
    bossStepAcc += stepLen;
    if (bossStepAcc > 3.4) { bossStepAcc = 0; // 沉重脚步，距离衰减
      const vol = clamp(0.34 * (1 - dist/70), 0.02, 0.34);
      noiseBurst(0.22, 150, vol, 'boss-step'); beep(48, 30, 0.25, 'sine', vol*0.8);
      if (dist < 26) G.shake = Math.max(G.shake, 0.10 * (1 - dist/26)); } }
  // weak point cycle: cd 22s (16 phase2), exposed 3.5s, initial 10s
  if (bossState.weakT > 0) bossState.weakT -= dt;
  else { bossState.weakCD -= dt;
    if (bossState.weakCD <= 0) { bossState.weakT = 3.5;
      bossState.weakCD = G.combo >= 100 ? 14 : bossState.phase2 ? 16 : 22; bossRoar('weak'); } }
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
function collide(pos, radius, largeOnly=false) {
  pos.x = clamp(pos.x, -83.5, 83.5); pos.z = clamp(pos.z, -83.5, 83.5);
  if (!stage?.colliders) return;
  for (const c of stage.colliders) { if (largeOnly && !(c.r > 1.6 || c.hw > 2.2 || c.hd > 2.2)) continue;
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
const keys = {}; let firing = false, joyVec = { x:0, y:0 },
  KEYBINDS = { forward:'KeyW', back:'KeyS', left:'KeyA', right:'KeyD', reload:'KeyR',
    aim:'KeyQ', roll:'KeyE', jump:'Space', paper:'KeyF', third:'KeyV' };
try { KEYBINDS = { ...KEYBINDS, ...JSON.parse(localStorage.getItem('tyrant_mf_keybinds')||'{}') }; } catch {} joyVec = { x:0, y:0 };
addEventListener('keydown', e => { keys[e.code] = true;
  if (G.state === 'fight') {
    if (e.code.startsWith('Digit')) { const i = +e.code.slice(5)-1; if (i>=0 && i<5) switchWeapon(i); }
    if (e.code === KEYBINDS.reload) startReload();
    if (e.code === KEYBINDS.aim) toggleAds();
    if (e.code === KEYBINDS.third) thirdPerson = !thirdPerson;
    if (e.code === KEYBINDS.paper) raisePaper();
    if (e.code === KEYBINDS.roll || e.code === 'ShiftLeft' && e.repeat === false && keys._shiftTap) doRoll();
    if (e.code === KEYBINDS.jump) { jump(); e.preventDefault(); }
    if (e.code === 'Escape' || e.code === 'KeyP') pauseGame();
  } else if (G.state === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) resumeGame();
});
addEventListener('keyup', e => keys[e.code] = false);
let dragLook = null;
renderer.domElement.addEventListener('pointerdown', e => {
  if (G.state !== 'fight') return; e.preventDefault();
  if (e.pointerType === 'mouse' && e.button === 0) firing = true;
  if (e.pointerType === 'mouse' && e.button === 2) toggleAds();
  dragLook = { x:e.clientX, y:e.clientY, id:e.pointerId }; });
addEventListener('pointerup', e => { if (e.pointerType === 'mouse') firing = false;
  if (dragLook?.id === e.pointerId) dragLook = null; });
addEventListener('pointermove', e => { if (!dragLook || dragLook.id !== e.pointerId || G.state !== 'fight') return;
  // touch look only on right half; mouse drag anywhere
  if (e.pointerType !== 'mouse' && e.clientX < innerWidth*0.4) return;
  G.yaw -= (e.clientX - dragLook.x) * 0.0032 * sens;
  G.pitch = clamp(G.pitch - (e.clientY - dragLook.y) * 0.0032 * sens, -1.02, 1.15);
  dragLook.x = e.clientX; dragLook.y = e.clientY; });
addEventListener('contextmenu', e => e.preventDefault());
function toggleAds() { G.ads = !G.ads; $('btn-aim').classList.toggle('on', G.ads); }
function jump() { if (G.pos.y <= 1.73) G.vy = 5.2; }
function doRoll() { if (G.rollCD > 0 || G.stamina < 25 || G.state !== 'fight') return;
  G.stamina -= 25; G.rollT = 0.45; G.rollCD = 1.6; beep(220, 90, 0.25, 'triangle', 0.08); }
// joystick
const joy = $('joy'), knob = $('joyknob'); let joyId = null;
joy.addEventListener('pointerdown', e => { e.preventDefault(); joyId = e.pointerId;
  try { joy.setPointerCapture(joyId); } catch {} moveJoy(e); });
joy.addEventListener('pointermove', e => { if (e.pointerId === joyId) { e.preventDefault(); moveJoy(e); } });
const endJoy = e => { if (e.pointerId === joyId) { joyId = null; joyVec = {x:0,y:0};
  knob.style.transform = 'translate(-50%,-50%)'; } };
joy.addEventListener('pointerup', endJoy); joy.addEventListener('pointercancel', endJoy);
function moveJoy(e) { const r = joy.getBoundingClientRect();
  let dx = (e.clientX - (r.left+r.width/2)) / (r.width/2), dy = (e.clientY - (r.top+r.height/2)) / (r.height/2);
  const m = Math.hypot(dx, dy); if (m > 1) { dx/=m; dy/=m; }
  joyVec = { x:dx, y:dy };
  knob.style.transform = `translate(calc(-50% + ${dx*36}px), calc(-50% + ${dy*36}px))`; }
const bindBtn = (id, down, up) => { const el = $(id);
  el.addEventListener('pointerdown', e => { e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch {}
    el.classList.add('on'); down(); });
  const end = e => { e.preventDefault(); el.classList.remove('on'); up?.(); };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', () => { el.classList.remove('on'); up?.(); }); };
bindBtn('btn-fire', () => firing = true, () => firing = false);
bindBtn('btn-aim', () => toggleAds());
bindBtn('btn-roll', () => doRoll());
bindBtn('btn-jump', () => jump());
bindBtn('btn-reload', () => startReload());
bindBtn('btn-weapon', () => { let n = G.weapon;
  do { n = (n+1)%5; } while (G.stage < WEAPONS[n].unlock && n !== G.weapon);
  switchWeapon(n); });
bindBtn('btn-pause', () => pauseGame());

// ---------------- fullscreen ----------------
async function goFullscreen() {
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS || !document.documentElement.requestFullscreen) {
    $('fs-guide').classList.remove('hidden'); return; }
  try { await document.documentElement.requestFullscreen({ navigationUI:'hide' }); }
  catch { try { await document.documentElement.requestFullscreen(); } catch {
    $('fs-guide').classList.remove('hidden'); return; } }
  try { await screen.orientation?.lock?.('landscape'); } catch {}
  setTimeout(resize, 60);
}
$('btn-fullscreen').addEventListener('click', goFullscreen);
$('btn-fullscreen-pause').addEventListener('click', goFullscreen);
$('btn-fs-guide-ok').addEventListener('click', () => $('fs-guide').classList.add('hidden'));
addEventListener('fullscreenchange', () => setTimeout(resize, 60));
addEventListener('orientationchange', () => setTimeout(resize, 120));

function raisePaper() { if (G.state !== 'fight' || paperCD > 0 || paperUp) return;
  paperUp = true; paperT = 2; paperCD = 45; firing = false;
  if (bossState && !bossState.dead) { bossState.weakT = 3.5; bossRoar('weak'); }
  banner(lang==='zh'?'你举起了白纸——什么都没写':'You raised the White Paper — nothing written', 1600); }
bindBtn('btn-paper', () => raisePaper());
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
    G.runT += dt; G.fireCD -= dt; G.rollCD -= dt; paperCD -= dt;
    if (paperUp) { paperT -= dt; if (paperT <= 0) paperUp = false; }
    G.stamina = clamp(G.stamina + dt*16, 0, 100);
    if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) { G.combo = 0; updateHUD(); } }
    if (G.reloadT > 0) { G.reloadT -= dt;
      if (G.reloadT <= 0) { const w = WEAPONS[G.weapon];
        const take = Math.min(magCap(G.weapon) - G.mag[G.weapon], G.reserve[G.weapon]);
        G.mag[G.weapon] += take; G.reserve[G.weapon] -= take; updateHUD(); } }
    if (firing && !paperUp) { fire(); if (!WEAPONS[G.weapon].auto) firing = false; } // 霰弹/狙击半自动，松开再按
    // move
    const sprint = keys.ShiftLeft || keys.ShiftRight || Math.hypot(joyVec.x, joyVec.y) > 0.92; // 摇杆推满=冲刺
    let f = (keys[KEYBINDS.forward]?1:0) - (keys[KEYBINDS.back]?1:0) - joyVec.y;
    let s = (keys[KEYBINDS.right]?1:0) - (keys[KEYBINDS.left]?1:0) + joyVec.x;
    const m = Math.hypot(f, s); if (m > 1) { f/=m; s/=m; }
    const speed = (sprint ? 7.4 : 5.5) * (G.combo >= 10 ? 1.1 : 1) * (G.ads ? 0.6 : 1) * (G.rollT > 0 ? 2.1 : 1);
    moveSpeed = Math.hypot(f, s) * speed;
    G.pos.x += (-Math.sin(G.yaw)*f + Math.cos(G.yaw)*s) * speed * dt;
    G.pos.z += (-Math.cos(G.yaw)*f - Math.sin(G.yaw)*s) * speed * dt;
    collide(G.pos, 0.7);
    if (G.pos.y <= 1.73 && moveSpeed > 0.4) { stepAcc += moveSpeed * dt;
      const stride = sprint ? 3.1 : 2.3;
      if (stepAcc > stride) { stepAcc = 0;
        footstep(materialAt(G.pos.x, G.pos.z), sprint ? 0.16 : 0.10); } }
    if (wasAirborne && G.pos.y <= 1.73) footstep(materialAt(G.pos.x, G.pos.z), 0.18); // 落地声
    wasAirborne = G.pos.y > 1.8;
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
    for (let i=drops.length-1;i>=0;i--) { const d = drops[i]; d.t -= dt;
      d.mesh.rotation.y += dt*2.4; d.mesh.position.y = 0.35 + Math.sin(G.time*3+i)*0.07;
      if (d.t <= 0) { scene.remove(d.mesh); drops.splice(i,1); continue; }
      if (G.pos.distanceTo(d.mesh.position.clone().setY(G.pos.y)) < 1.9) {
        for (let k=0;k<5;k++) G.reserve[k] = Math.min(RESERVE_MAX[k], G.reserve[k] + AMMO_PICKUP[k]);
        G.hp = Math.min(300, G.hp + 40); banner(lang==='zh'?'补给包：弹药+生命':'Supply: ammo + HP', 1100);
        beep(700,1050,0.15,'sine',0.1); scene.remove(d.mesh); drops.splice(i,1); updateHUD(); } }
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
      mn.model.update(G.time, { speed: d > 2.6 ? 3.46 : 0, attacking: d <= 2.6 }); }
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
  for (const tr of tracers) if (tr.life > 0) { tr.life -= dt;
    tr.mesh.material.opacity = Math.max(0, tr.life/0.09) * 0.75;
    if (tr.life <= 0) tr.mesh.visible = false; }
  for (const sh of shells) if (sh.life > 0) { sh.life -= dt;
    sh.vel.y -= 9.8*dt; sh.mesh.position.addScaledVector(sh.vel, dt);
    if (sh.mesh.position.y < 0.03) { sh.mesh.position.y = 0.03; sh.vel.y *= -0.35; sh.vel.x *= 0.6; sh.vel.z *= 0.6; }
    sh.mesh.rotation.x += sh.rot.x*dt; sh.mesh.rotation.z += sh.rot.z*dt;
    if (sh.life <= 0) sh.mesh.visible = false; }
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
  G.bloom *= Math.exp(-dt * 5); $('crosshair').style.transform = `translate(-50%,-50%) scale(${1 + G.bloom * 0.9 + (G.ads ? -0.25 : 0)})`;
  G.recoilPitch *= Math.exp(-dt * 7.5); G.recoilYaw *= Math.exp(-dt * 7.5);
  G.recoilGun *= Math.exp(-dt * 10);
  camera.rotation.set(G.pitch + G.recoilPitch, G.yaw + G.recoilYaw, (typeof SET !== 'undefined' && SET.lowhp && G.hp < 75 && G.state==='fight' ? 0.045 : 0) + (G.rollT > 0 ? Math.sin((0.45-G.rollT)/0.45*Math.PI)*0.5 : 0), 'YXZ');
  camera.fov += ((G.ads ? (G.weapon===2 ? 20 : 55) : (SET?.fov || 72)) - camera.fov) // 狙击约4倍镜 * Math.min(1, dt*10);
  camera.updateProjectionMatrix();
  const wm = weaponModels[G.weapon];
  if (wm) { const adsPos = new THREE.Vector3(0, WEAPONS[G.weapon].adsY, -0.58), hipPos = new THREE.Vector3(0.33, -0.33, -0.66);
    const sprinting = (keys.ShiftLeft || keys.ShiftRight) && !G.ads && G.state === 'fight';
    const target = (G.ads ? adsPos : hipPos).clone();
    if (sprinting) { target.x += 0.05; target.y -= 0.045; } // gun drops across body
    target.z += G.recoilGun * 0.16; target.y += G.recoilGun * 0.035;
    wm.position.lerp(target, Math.min(1, dt*18));
    wm.position.y += Math.sin(G.time*(sprinting ? 11 : 1.7))*(sprinting ? 0.012 : 0.003);
    wm.position.x += sprinting ? Math.sin(G.time*5.5)*0.008 : 0;
    // reload: gun cants while the support hand leaves the fore-end, drops
    // to the magazine and comes back; firing hand never leaves the grip.
    // Roll/sprint tilt the whole gun+hands together (hands are children).
    const rl = G.reloadT > 0 ? 1 - G.reloadT / WEAPONS[G.weapon].rl : 0;
    const rlDip = G.reloadT > 0 ? Math.sin(Math.min(rl, 1) * Math.PI) : 0;
    wm.rotation.set(rlDip * 0.38 + G.recoilGun * 0.22, rlDip * -0.18,
      (sprinting ? -0.42 : 0) + (G.rollT > 0 ? Math.sin((0.45-G.rollT)/0.45*Math.PI)*0.35 : 0));
    const rp = wm.userData.reloadProp;
    if (rp) { rp.visible = G.reloadT > 0;
      if (G.reloadT > 0) { const ph = rl; // 拔旧匣->手持新匣->装上拍紧
        const dip = ph < 0.35 ? ph/0.35 : ph < 0.65 ? 1 : 1 - (ph-0.65)/0.35;
        rp.position.set(-0.02*dip, -0.20 - 0.20*dip, -0.08 + 0.10*dip);
        rp.rotation.x = 0.28 + dip*0.5; } }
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
  const scoped = G.ads && G.weapon === 2 && G.state === 'fight' && !thirdPerson;
  $('scope').style.display = scoped ? 'block' : 'none';
  $('crosshair').style.opacity = G.ads ? 0 : 1; // ADS 用红点/十字线，不叠准星
  if (wm && scoped) wm.visible = false; // 倍镜内不挡目标
  if (window.__birds) window.__birds.forEach((b,i) => { const a = G.time*0.05 + i*0.7;
    b.position.set(Math.cos(a)*95, 44+Math.sin(G.time+i)*2.5, Math.sin(a)*95);
    b.rotation.y = -a; });
  if (window.__smoke) window.__smoke.forEach((sm,i) => {
    sm.position.y += dt*0.55; sm.position.x += dt*0.35;
    if (sm.position.y > 36) sm.position.y = 17; });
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

// ---------------- settings (三页) / shop / codex ----------------
let SET = { sens:1, fov:72, vol:0.8, gyro:false, gyroSens:1, invX:false, invY:false,
  aimAssist:1, crosshair:0, music:true, sfx:true, vibrate:true, dmgnum:true,
  fps:false, lowhp:true, colorblind:false };
try { SET = { ...SET, ...JSON.parse(localStorage.getItem('tyrant_mf_settings') || '{}') }; } catch {}
sens = SET.sens; volume = SET.vol;
function saveSet() { localStorage.setItem('tyrant_mf_settings', JSON.stringify(SET)); }
function applySettings() {
  sens = SET.sens; volume = SET.sfx ? SET.vol : 0;
  $('sens').value = SET.sens; $('fov').value = SET.fov; $('vol').value = SET.vol;
  $('gyro-sens').value = SET.gyroSens;
  const onoff = v => lang==='zh' ? (v?'开':'关') : (v?'On':'Off');
  $('set-gyro').textContent = (lang==='zh'?'陀螺仪：':'Gyro: ') + onoff(SET.gyro);
  $('set-gyro-invx').textContent = (lang==='zh'?'陀螺仪左右：':'Gyro L/R: ') + (SET.invX?(lang==='zh'?'反转':'Inv'):(lang==='zh'?'正常':'Normal'));
  $('set-gyro-invy').textContent = (lang==='zh'?'陀螺仪上下：':'Gyro U/D: ') + (SET.invY?(lang==='zh'?'反转':'Inv'):(lang==='zh'?'正常':'Normal'));
  $('set-aimassist').textContent = (lang==='zh'?'辅助瞄准：':'Aim Assist: ') + ['关','中','强'][SET.aimAssist] ;
  $('set-crosshair').textContent = (lang==='zh'?'准星：':'Crosshair: ') + (SET.crosshair?(lang==='zh'?'十字':'Cross'):(lang==='zh'?'圆':'Circle'));
  $('set-music').textContent = (lang==='zh'?'音乐：':'Music: ') + onoff(SET.music);
  $('set-sfx').textContent = (lang==='zh'?'音效：':'SFX: ') + onoff(SET.sfx);
  $('set-vibrate').textContent = (lang==='zh'?'震动：':'Vibration: ') + onoff(SET.vibrate);
  $('set-dmgnum').textContent = (lang==='zh'?'伤害数字：':'Damage Numbers: ') + onoff(SET.dmgnum);
  $('set-fps').textContent = (lang==='zh'?'帧率显示：':'FPS: ') + onoff(SET.fps);
  $('set-lowhp').textContent = (lang==='zh'?'低血倾斜：':'Low-HP Tilt: ') + onoff(SET.lowhp);
  $('set-colorblind').textContent = (lang==='zh'?'色盲模式：':'Colorblind: ') + onoff(SET.colorblind);
  $('stats').style.display = SET.fps ? '' : 'none';
  $('crosshair').style.borderRadius = SET.crosshair ? '0' : '50%';
  document.body.style.filter = SET.colorblind ? 'saturate(0.55) hue-rotate(28deg)' : '';
  saveSet();
}
document.querySelectorAll('[data-setpage]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('[data-setpage]').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('.setpage').forEach(pg =>
    pg.classList.toggle('hidden', pg.dataset.page !== b.dataset.setpage)); }));
const toggleSet = (id, key, after) => $(id).addEventListener('click', () => {
  SET[key] = !SET[key]; applySettings(); after?.(); });
toggleSet('set-gyro','gyro', async () => { if (SET.gyro &&
  typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission)
  try { await DeviceOrientationEvent.requestPermission(); } catch {} });
toggleSet('set-gyro-invx','invX'); toggleSet('set-gyro-invy','invY');
toggleSet('set-music','music'); toggleSet('set-sfx','sfx');
toggleSet('set-vibrate','vibrate'); toggleSet('set-dmgnum','dmgnum');
toggleSet('set-fps','fps'); toggleSet('set-lowhp','lowhp'); toggleSet('set-colorblind','colorblind');
$('set-aimassist').addEventListener('click', () => { SET.aimAssist = (SET.aimAssist+1)%3; applySettings(); });
$('set-crosshair').addEventListener('click', () => { SET.crosshair = 1-SET.crosshair; applySettings(); });
$('fov').addEventListener('input', e => { SET.fov = +e.target.value; saveSet(); });
$('gyro-sens').addEventListener('input', e => { SET.gyroSens = +e.target.value; saveSet(); });
$('sens').addEventListener('input', e => { SET.sens = +e.target.value; sens = SET.sens; saveSet(); });
$('vol').addEventListener('input', e => { SET.vol = +e.target.value; volume = SET.sfx ? SET.vol : 0; saveSet(); });
let lastGyro = null;
addEventListener('deviceorientation', e => { if (!SET.gyro || G.state !== 'fight' || e.alpha === null) return;
  if (lastGyro) { let dy = e.alpha - lastGyro.a, dp = e.beta - lastGyro.b;
    if (dy > 180) dy -= 360; if (dy < -180) dy += 360;
    G.yaw += dy * 0.006 * SET.gyroSens * (SET.invX ? -1 : 1);
    G.pitch = clamp(G.pitch + dp * 0.006 * SET.gyroSens * (SET.invY ? -1 : 1), -1.02, 1.15); }
  lastGyro = { a:e.alpha, b:e.beta }; });
// shop
const SHOP = [ // 旧版价格 150-225
  { name:['步枪弹药','Rifle Ammo'], price:150, fn:()=>G.reserve[0]+=60 },
  { name:['霰弹枪弹药','Shotgun Ammo'], price:180, fn:()=>G.reserve[1]+=24 },
  { name:['狙击枪弹药','Sniper Ammo'], price:225, fn:()=>G.reserve[2]+=15 },
  { name:['激光枪弹药','Laser Ammo'], price:195, fn:()=>G.reserve[3]+=40 },
  { name:['冰冻枪弹药','Freeze Ammo'], price:195, fn:()=>G.reserve[4]+=30 },
  { name:['医疗箱','Medkit'], price:225, fn:()=>G.hp=Math.min(300,G.hp+120) },
  { name:['护甲','Armor'], price:150, fn:()=>G.armor=Math.min(100,G.armor+60) },
];
let shopTab = 0, shopReturn = 'menu';
function renderShop() {
  $('shop-title').textContent = lang==='zh' ? '商店' : 'Shop';
  $('shop-gold').textContent = `${t('gold')} ${G.gold}`;
  const box = $('shop-items'); box.innerHTML = '';
  const mk = (label, price, fn, dis) => { const b = document.createElement('button');
    b.className = 'btn small cut'; b.textContent = `${label} · ${price}`;
    b.disabled = dis || G.gold < price;
    b.onclick = () => { if (G.gold < price) return; G.gold -= price; fn(); persist(); renderShop(); updateHUD(); };
    box.appendChild(b); };
  if (shopTab === 0) SHOP.forEach(it => mk(it.name[lang==='zh'?0:1], it.price, it.fn));
  else WEAPONS.forEach((w, wi) => UPG_LINES.forEach((ln, li) => {
    const lvl = upgLvl(wi, li), locked = G.stage < w.unlock;
    const names = lang==='zh' ? ['伤害+8%','射速-6%','弹匣+25%','换弹-12%']
                              : ['Damage+8%','FireRate-6%','Mag+25%','Reload-12%'];
    mk(`${locked?'🔒':''}${t('weapons')[wi]} ${names[li]} Lv${lvl}/3`,
       lvl >= 3 ? 0 : UPG_PRICE[lvl], () => {
         save.upg = save.upg || {}; save.upg[wi] = save.upg[wi] || [0,0,0,0];
         save.upg[wi][li]++; }, locked || lvl >= 3); }));
}
document.querySelectorAll('[data-shoptab]').forEach(b => b.addEventListener('click', () => {
  shopTab = +b.dataset.shoptab;
  document.querySelectorAll('[data-shoptab]').forEach(x => x.classList.toggle('on', x === b));
  renderShop(); }));
function openShop(from) { shopReturn = from; renderShop(); show('shop'); }
$('btn-shop-menu').addEventListener('click', () => openShop('menu'));
$('btn-shop-pause').addEventListener('click', () => openShop('pause'));
$('btn-shop-result').addEventListener('click', () => openShop('result'));
$('btn-shop-back').addEventListener('click', () => show(shopReturn));
// codex + achievements
const ACH = [
  ['first-kill','首杀小弟','First minion kill', () => G.bossKills >= 0 && save.ach?.includes('first-kill')],
  ['stage1','推翻腊味将军','Overthrow General Cured-Meat', () => G.bossKills >= 1],
  ['combo50','50连击','50 combo', () => G.combo >= 50],
  ['rich','金币1000','1000 gold', () => G.gold >= 1000],
];
function renderCodex() {
  $('codex-title').textContent = lang==='zh' ? '图鉴 · 成就' : 'Codex · Achievements';
  $('codex-text').innerHTML = (lang==='zh'
    ? `腊味将军（已解锁）：烟熏腊肉成精的军阀，弱点在肚脐发光核心，暴露时×4。<br>
       其余六位暴君随关卡迁移逐个解锁：咖啡博士 / 沼泽蛤蟆王 / 雪域猛虎 / 蜂蜜暴君 / 太阳肥猪独裁者 / 钢铁沙皇。<br>
       白纸革命者：主角，举起纯白无字的纸逼 Boss 露出弱点。<br><br>成就：<br>`
    : `General Cured-Meat (unlocked): weak point is the glowing navel core, x4 while exposed.<br>
       Six more tyrants unlock as stages migrate.<br><br>Achievements:<br>`)
    + ACH.map(a => `${a[3]() ? '✅' : '⬜'} ${lang==='zh' ? a[1] : a[2]}`).join('<br>');
}
let codexReturn = 'menu';
$('btn-codex-menu').addEventListener('click', () => { codexReturn='menu'; renderCodex(); show('codex'); });
$('btn-codex-pause').addEventListener('click', () => { codexReturn='pause'; renderCodex(); show('codex'); });
$('btn-codex-back').addEventListener('click', () => show(codexReturn));
$('btn-char-menu').addEventListener('click', () => {
  $('menu-note').textContent = lang==='zh'
    ? '白纸革命者：红围巾、白袖标、背包白纸卷。战斗中按 V 看第三人称全身，F 举白纸。'
    : 'The White-Paper Revolutionary: red scarf, white armband, paper roll. Press V in battle for third person, F to raise the paper.'; });
// save export/import
$('btn-save-export').addEventListener('click', () => {
  persist(); const blob = new Blob([localStorage.getItem(SAVE_KEY) || '{}'], { type:'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'tuifan-baojun-save.json'; a.click(); });
$('btn-save-import').addEventListener('click', () => $('save-file').click());
$('save-file').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return;
  try { const data = JSON.parse(await f.text());
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    $('save-note').textContent = lang==='zh' ? '存档导入成功，刷新生效' : 'Save imported, reload to apply';
  } catch { $('save-note').textContent = lang==='zh' ? '导入失败' : 'Import failed'; } });
// keybind UI: click action then press key
const KB_LABELS = { forward:'前进',back:'后退',left:'左移',right:'右移',reload:'换弹',
  aim:'瞄准',roll:'翻滚',jump:'跳',paper:'白纸',third:'第三人称' };
let kbWaiting = null;
function renderKeybinds() { const row = $('keybind-row'); row.innerHTML = '';
  for (const [act, code] of Object.entries(KEYBINDS)) { const b = document.createElement('button');
    b.className = 'btn small cut'; b.textContent = `${KB_LABELS[act]}: ${code.replace('Key','')}`;
    b.onclick = () => { kbWaiting = act; b.textContent = KB_LABELS[act] + ': 按任意键…'; };
    row.appendChild(b); } }
addEventListener('keydown', e => { if (!kbWaiting) return;
  KEYBINDS[kbWaiting] = e.code; kbWaiting = null;
  localStorage.setItem('tyrant_mf_keybinds', JSON.stringify(KEYBINDS)); renderKeybinds(); });
renderKeybinds();
// touch layout: drag buttons in edit mode, save positions + scale
let layoutEdit = false;
const LAYOUT_IDS = ['joy','btn-fire','btn-aim','btn-roll','btn-jump','btn-reload','btn-weapon','btn-paper','btn-pause'];
function applyLayout() { try { const lay = JSON.parse(localStorage.getItem('tyrant_mf_layout')||'{}');
  for (const [id,pos] of Object.entries(lay)) { const el = $(id); if (!el) continue;
    el.style.left = pos.x+'px'; el.style.top = pos.y+'px'; el.style.right='auto'; el.style.bottom='auto'; }
  const sc = +(localStorage.getItem('tyrant_mf_btnscale')||1);
  $('btn-scale').value = sc;
  document.querySelectorAll('.tbtn,#joy').forEach(el => el.style.scale = sc);
} catch {} }
$('set-layout').addEventListener('click', () => { layoutEdit = true;
  show(null); $('layout-done').classList.remove('hidden');
  banner(lang==='zh'?'拖动按钮调整位置，点完成布局保存':'Drag buttons, tap Done to save', 2200); });
$('layout-done').addEventListener('click', () => { layoutEdit = false;
  $('layout-done').classList.add('hidden'); show('pause'); });
$('set-layout-reset').addEventListener('click', () => {
  localStorage.removeItem('tyrant_mf_layout'); localStorage.removeItem('tyrant_mf_btnscale');
  location.reload(); });
$('btn-scale').addEventListener('input', e => {
  localStorage.setItem('tyrant_mf_btnscale', e.target.value); applyLayout(); });
for (const id of LAYOUT_IDS) { const el = $(id); let drag = null;
  el.addEventListener('pointerdown', e => { if (!layoutEdit) return;
    e.preventDefault(); e.stopPropagation();
    drag = { dx: e.clientX - el.offsetLeft, dy: e.clientY - el.offsetTop };
    try { el.setPointerCapture(e.pointerId); } catch {} }, true);
  el.addEventListener('pointermove', e => { if (!layoutEdit || !drag) return;
    el.style.left = (e.clientX - drag.dx)+'px'; el.style.top = (e.clientY - drag.dy)+'px';
    el.style.right='auto'; el.style.bottom='auto'; }, true);
  el.addEventListener('pointerup', () => { if (!layoutEdit || !drag) return; drag = null;
    const lay = JSON.parse(localStorage.getItem('tyrant_mf_layout')||'{}');
    lay[id] = { x: el.offsetLeft, y: el.offsetTop };
    localStorage.setItem('tyrant_mf_layout', JSON.stringify(lay)); }, true); }
applyLayout();
// gyro no-data warning
let gyroSeen = false;
addEventListener('deviceorientation', () => { gyroSeen = true; }, { once:true });
toggleSet; // (gyro toggle defined above)
$('set-gyro').addEventListener('click', () => setTimeout(() => {
  if (SET.gyro && !gyroSeen) $('gyro-note').textContent = lang==='zh'
    ? '未收到陀螺仪数据：请在浏览器允许传感器权限，或换 Safari/Chrome 打开。'
    : 'No gyro data: allow motion sensors in browser settings.';
  else $('gyro-note').textContent = ''; }, 1600));
applySettings();
setInterval(() => { if (SET.music && AC && G.state === 'fight')
  beep(196, 147, 1.6, 'triangle', 0.035); }, 4200); // 环境音乐垫
// ---------------- boot / shot modes ----------------
applyQuality(quality); applyLang(); show('menu'); frame();
clearInterval(window.__bootTimer); $('bootbar').style.width='100%';
setTimeout(() => $('boot').remove(), 180); // 模块加载完才撤遮罩，按钮此时已绑定
if (!params.has('stats')) $('stats').style.display='none';
window.__game = { G, get bossState(){return bossState}, get stage(){return stage},
  get minions(){return minions}, get joyVec(){return joyVec}, get firing(){return firing}, WEAPONS, audioLog, materialAt, bossRoar, buildStage, fire, explodeBarrel, damageBoss, summonMinions, scene, camera };
if (SHOT === 'loading') { show('loading'); setLoad(0.63, t('building')); }
else if (['fight','boss','fx','ads','hands','feet','third','paper','lookdown'].includes(SHOT)) {
  buildStage().then(() => {
    const wIdx = parseInt(params.get('w') || '0', 10);
    if (wIdx >= 0 && wIdx < 5) switchWeapon(wIdx, true);
    if (SHOT === 'boss' || SHOT === 'fx') { G.pos.set(6, 1.72, -18); G.yaw = 0.28; G.pitch = 0.10; }
    if (SHOT === 'ads') { G.pos.set(0, 1.72, 20); G.ads = true;
      weaponModels[G.weapon].position.set(0, WEAPONS[G.weapon].adsY, -0.58); }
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
