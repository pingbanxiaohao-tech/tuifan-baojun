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
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
// Stage modules load on demand (only current stage parsed, not all 7):
// cuts ~450KB JS parse from first load; idle-preloaded after menu shows.
const STAGE_MODS = {
  1: () => Promise.all([import('./models/scene1.js?v=20270101-1209'), import('./models/boss.js?v=20270101-1209'), import('./models/minion.js?v=20270101-1209')]),
  2: () => Promise.all([import('./models/scene2.js?v=20270101-1209'), import('./models/boss2.js?v=20270101-1209'), import('./models/minion2.js?v=20270101-1209')]),
  3: () => Promise.all([import('./models/scene3.js?v=20270101-1209'), import('./models/boss3.js?v=20270101-1209'), import('./models/minion3.js?v=20270101-1209')]),
  4: () => Promise.all([import('./models/scene4.js?v=20270101-1209'), import('./models/boss4.js?v=20270101-1209'), import('./models/minion4.js?v=20270101-1209')]),
  5: () => Promise.all([import('./models/scene5.js?v=20270101-1209'), import('./models/boss5.js?v=20270101-1209'), import('./models/minion5.js?v=20270101-1209')]),
  6: () => Promise.all([import('./models/scene6.js?v=20270101-1209'), import('./models/boss6.js?v=20270101-1209'), import('./models/minion6.js?v=20270101-1209')]),
  7: () => Promise.all([import('./models/scene7.js?v=20270101-1209'), import('./models/boss7.js?v=20270101-1209'), import('./models/minion7.js?v=20270101-1209')]),
};
const stageModCache = {};
let curMinionBuilder = null, createBossCurveLayer = null, bossCurve = null;
async function loadStageMods(n) {
  if (stageModCache[n]) return stageModCache[n];
  // 动态 import 失败自动重试一次(等1.5秒): 慢网/瞬时断网不该直接卡死加载屏。
  // 失败不留半成品缓存, 重试仍失败才抛给 buildStage 顶层 catch 显示重试按钮。
  for (let attempt = 0; ; attempt++) {
    try {
      const [[sc, bo, mi], mat, wep, pla, bc] = await Promise.all([STAGE_MODS[n](),
        import('./materials.js?v=20270101-1209'), import('./models/weapons.js?v=20270101-1209'),
        import('./models/player.js?v=20270101-1209'), import('./boss-curves.js?v=20270101-1209')]);
      tex = mat.tex; MAT = mat.MAT; matMod = mat;
      if (pendingAniso) mat.setMaxAnisotropy(pendingAniso);
      buildWeapon = wep.buildWeapon;
      buildPlayer = pla.buildPlayer; buildFirstPersonBody = pla.buildFirstPersonBody; createBossCurveLayer = bc.createBossCurveLayer;
      if (sky && !sky.material.map) { sky.material.map = tex('sky'); sky.material.needsUpdate = true; }
      stageModCache[n] = {
        scene: sc['buildScene' + n], boss: bo[n === 1 ? 'buildBoss' : 'buildBoss' + n],
        minion: mi[n === 1 ? 'buildMinion' : 'buildMinion' + n] };
      return stageModCache[n];
    } catch (e) {
      delete stageModCache[n];
      if (attempt >= 1) throw e;
      console.warn('stage mods load fail, retry once', e);
      await new Promise(r => setTimeout(r, 1500));
    }
  }
}
let tex, MAT, buildWeapon, buildPlayer, buildFirstPersonBody;
// materials.js (and its texture data) loads with the stage, NOT at menu:
// static import here used to pull 1.1MB of inline textures into first load.
let matMod = null, pendingAniso = 0;
const setMaxAnisotropy = n => { pendingAniso = n; matMod?.setMaxAnisotropy(n); };
const charTexInfo = () => matMod ? matMod.charTexInfo() : {};
const loadPolyhavenTex = (v, s) => matMod.loadPolyhavenTex(v, s);
const setTextureStage = n => matMod?.setTextureStage(n);
const polyhavenTexReady = () => !!matMod?.polyhavenTexReady();
let fxDetail=null, sceneDetail=null, sceneDetailMod=null; // 3A阶段4/5细节层(动态加载,不拖菜单) // lazy: textures 1.1MB parse deferred past menu
import { grimify, mergeByMaterial } from './models/helpers.js?v=20270101-1209';
import { WEAPONS, INIT_RESERVE, RESERVE_MAX, AMMO_PICKUP, AMMO_CRATE_PICKUP,
  UPG_LINES, normalizeUpg, effectiveStats, upgradePrice, falloffMul, shotDamage,
  recoilYawAt, sampleSpread, statRows } from './weapon-system.js?v=20270101-1209';
import { createAudioManager, MUZZLE_ATTACHMENTS } from './audio-manager.js?v=20270101-1209';
import { CoopNet, createCoopPanel, buildDiagText } from './coop.js?v=20270101-1209';
import { createBossAudio } from './boss-audio.js?v=20270101-1209';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // menu|loading|fight|boss
const clamp = THREE.MathUtils.clamp;
const finNum = (v, d = 0) => Number.isFinite(v) ? v : d;
// 血甲/弹药毒类型与存档迁移同口径: 数字字符串解析, 布尔/null/对象回默认
// (此前字符串血 HUD 显示 0、受伤按满血 300/无甲结算、落盘写 300, 三处不一致)
const lifeNum = (v, d = 0) => { if (typeof v !== 'number' && typeof v !== 'string') return d;
  if (typeof v === 'string' && v.trim() === '') return d;
  const n = Number(v); return Number.isFinite(n) ? n : d; };
const dispInt = v => Math.max(0, Math.floor(finNum(v)));
const dispCeil = (v, hi) => Math.min(hi, Math.max(0, Math.ceil(finNum(v))));
const dispGold = v => Math.min(999999999, dispInt(v)); // 与存档迁移上限同口径
const dispWeapon = w => (Number.isInteger(w) && w >= 0 && w <= 4) ? w : 0; // 毒持枪/切枪来源下标显示回步枪,不显 undefined
// 武器运行时毒值自愈(与存档 migrate 同口径): 毒持枪下标此前让 stats 抛错
// 崩开火/换弹帧, 毒弹药 NaN 永不换弹/超大弹匣无限开火, 毒数组崩 HUD/persist。
// 合法值零影响: 弹匣钳强化后上限, 备弹钳 persist 上限 999999999(购买无上限口径不变)。
function healAmmoArr(mag, reserve) {
  if (!Array.isArray(mag)) mag = WEAPONS.map(w => w.mag);
  if (!Array.isArray(reserve)) reserve = [...INIT_RESERVE];
  for (let i = 0; i < 5; i++) {
    mag[i] = clamp(Math.floor(lifeNum(mag[i], WEAPONS[i].mag)), 0,
      effectiveStats(i, save.upg).mag);
    reserve[i] = clamp(Math.floor(lifeNum(reserve[i], INIT_RESERVE[i])), 0, 999999999); }
  return [mag, reserve]; }
function healWeaponState() {
  G.weapon = dispWeapon(G.weapon);
  if (!Number.isInteger(G.switchFrom) || G.switchFrom < 0 || G.switchFrom > 4)
    G.switchFrom = G.weapon;
  if (!Number.isInteger(G.switchQueued) || G.switchQueued < -1 || G.switchQueued > 4)
    G.switchQueued = -1; // 毒排队下标不吞换弹意图(完成时走 reloadQueued 分支)
  [G.mag, G.reserve] = healAmmoArr(G.mag, G.reserve);
  if (G.snapshot) [G.snapshot.mag, G.snapshot.reserve] =
    healAmmoArr(G.snapshot.mag, G.snapshot.reserve);
  if (G.reloadCues !== null && G.reloadCues !== undefined) {
    // 毒 cue 进度钳 [0,1]: 负值提前触发、>1 永不触发; 阶段白名单外回 start
    G.reloadCues = Array.isArray(G.reloadCues)
      ? G.reloadCues.filter(c => c && typeof c === 'object' &&
          Number.isFinite(c.p) && typeof c.phase === 'string')
          .map(c => ({ p:clamp(c.p, 0, 1), done:c.done === true,
            phase:['magOut','magIn','bolt','pump','shell','charge','end']
              .includes(c.phase) ? c.phase : 'start' })) : null; }
  // 毒布尔标志严格归一: 'yes' 真值此前让切枪永不换模(旧枪模型残留)
  G.switchSwapped = G.switchSwapped === true;
  G.switchCueDone = G.switchCueDone === true;
  G.reloadEmpty = G.reloadEmpty === true;
  G.reloadQueued = G.reloadQueued === true;
  G.adsQueued = G.adsQueued === true;
  G.shotSeq = clamp(Math.floor(finNum(G.shotSeq)), 0, 1000000); // 毒连发序号不毒化后坐图案
  const cap = effectiveStats(G.weapon, save.upg).mag;
  G.reloadShells = clamp(Math.floor(finNum(G.reloadShells)), 0, cap);
  G.reloadLoaded = clamp(Math.floor(finNum(G.reloadLoaded)), 0, G.reloadShells);
  G.bloom = clamp(finNum(G.bloom), 0, 1.2);
  G.recoilPitch = clamp(finNum(G.recoilPitch), -0.3, 0.3);
  G.recoilYaw = clamp(finNum(G.recoilYaw), -0.3, 0.3);
  G.recoilGun = clamp(finNum(G.recoilGun), 0, 0.85);
  const now = performance.now(); // 毒开火时刻不永久锁枪(合法 nextShotAt<=now+最长cd1.6s)
  if (!Number.isFinite(G.nextShotAt) || G.nextShotAt > now + 1700) G.nextShotAt = 0;
  if (!Number.isFinite(G.lastFireAt) || G.lastFireAt > now) G.lastFireAt = 0;
  if (!Number.isFinite(G.fireBufferUntil) || G.fireBufferUntil > now + 1000)
    G.fireBufferUntil = 0; }

// ---------------- i18n ----------------
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const lsDel = k => { try { localStorage.removeItem(k); } catch {} };
let lang = lsGet('tyrant_lang'); if (lang !== 'zh' && lang !== 'en') lang = 'zh';
let settingsFromMenu = false, settingsReady = false, coopPanelRefresh = null; // applyLang 刷新设置/键位/联机面板的就绪标记
let saveNoteKey = 'default';
let gyroNoteKind = ''; // ''|denied|nodata: 切语言/无数据定时器按种类重渲染, 拒绝原因不被覆盖 // 存档提示状态: 切语言时按当前语言重渲染(此前导入成功等提示残留旧语言)
function saveNoteText(k) { const zh = lang === 'zh'; return {
  default: zh ? '存档沿用旧版键，导出为文本文件，导入选择该文件。'
    : 'Save uses the legacy key. Export downloads a text file; import picks that file.',
  imported: zh ? '存档导入成功，已生效' : 'Save imported and applied',
  importFail: zh ? '导入失败' : 'Import failed',
  manual: zh ? '已手动存档（关卡/金币/武器/强化）' : 'Saved (stage/gold/weapons/upgrades)',
  saveFail: zh ? '存档失败：浏览器存储空间不足，进度只保留在本页，可导出存档备份'
    : 'Save failed: browser storage full; progress kept on this page only, export a backup',
  loaded: zh ? '已读取存档' : 'Save loaded',
  recovered: zh ? '主存档损坏，已从备份恢复' : 'Main save corrupted, recovered from backup',
  noSave: zh ? '无可用存档' : 'No save found',
  blockedCoop: zh ? '联机中不能导入/读取存档，回单机后再操作' : 'Cannot import/load a save during co-op',
  blockedBattle: zh ? '战斗中不能导入/读取存档，回菜单后再操作'
    : 'Cannot import/load a save in battle; return to the menu first' }[k]; }
function setSaveNote(k) { saveNoteKey = k; const el = $('save-note');
  if (el) el.textContent = saveNoteText(k); }
const T = {
  zh: { title:'推翻暴君', start:'开始游戏', coop:'邀请码联机', settings:'设置', best:'最高分',
    menuNote:'多文件版 · 七关完整可玩', coopNote:'联机将在后续阶段迁入（邀请码 WebRTC，架构已预留）',
    diff:'选择难度', easy:'简单', normal:'普通', hard:'困难', stage1:'第一关 · 腊味将军', cont:'继续游戏', restartGame:'重新开始', contLocked:'继续游戏使用存档难度，不能更改', restartPick:'重新开始可以选择难度', restartConfirm:'重新开始会清除关卡进度、金币、武器强化和子弹，确定吗？', back:'返回',
    intro:'废弃工业屠宰场里，腊味将军把整座城的肉都腌成了它的军粮。白纸革命者，举起你的枪——打碎它的肚脐弱点，推翻这个暴君。',
    fight:'开始战斗', pause:'暂停', quality:'画质', low:'低', medium:'中', high:'高', ultra:'极高', resMode:'分辨率', resSmooth:'流畅', resBalanced:'均衡', resClear:'清晰', resHint:'平板模糊选「清晰」，掉帧选「流畅」，平时用「均衡」。', sens:'灵敏度', vol:'音量',
    resume:'继续战斗', restart:'重开本关', quit:'返回标题', again:'再玩一次',
    gold:'金币', combo:'连击', hp:'生命', weak:'弱点!', head:'爆头!', win:'腊味将军倒下了！', lose:'你倒下了',
    winText:'通关！金币已保存（沿用老存档）。',
    loseText:'别灰心，再来一次。重试时弹药恢复到本关开始前的数量。',
    building:'正在构建关卡…', loadingTex:'加载贴图…', ready:'准备战斗！', loadFail:'资源加载失败，请检查网络',
    fire:'开火', aim:'瞄准', roll:'翻滚', jump:'跳', reload:'换弹', swap:'换枪',
    weapons:['步枪','霰弹枪','狙击枪','激光枪','冰冻枪'], bossName:'腊 味 将 军', stageLabel:'第一关 · 腊味将军',
    fullscreen:'⛶ 全屏', fsTitle:'iOS 全屏方法', fsText:'iPhone Safari 不支持网页全屏。1) 点浏览器底部「分享」 2) 选「添加到主屏幕」 3) 从桌面「推翻暴君」图标打开 4) 横屏游玩。就是全屏，没有地址栏。', fsOk:'知道了', entrance:'腊 味 将 军', phase2:'它发狂了！', ammoFull:'备弹已满', ammoCrate:'弹药箱：每把已解锁枪备弹 +50', noAmmo:'没子弹了，找子弹箱！', locked:(n,st)=>`${n} 第${st}关解锁` },
  en: { title:'OVERTHROW THE TYRANTS', start:'Start Game', coop:'Invite-Code Co-op', settings:'Settings', best:'Best Score',
    menuNote:'Multi-file edition · All 7 stages fully playable', coopNote:'Co-op arrives in a later phase (invite-code WebRTC, architecture reserved)',
    diff:'Select Difficulty', easy:'Easy', normal:'Normal', hard:'Hard', stage1:'Stage 1 · General Cured-Meat', cont:'Continue', restartGame:'Restart', contLocked:'Continue uses your saved difficulty', restartPick:'Restart lets you choose a difficulty', restartConfirm:'Restart clears stage progress, gold, weapon upgrades and ammo. Are you sure?', back:'Back',
    intro:'In the abandoned slaughterhouse, General Cured-Meat has cured the whole city\'s meat into its army rations. White-Paper Revolutionary, raise your gun — shatter its navel weak point and overthrow the tyrant.',
    fight:'Start Battle', pause:'Paused', quality:'Quality', low:'Low', medium:'Med', high:'High', ultra:'Ultra', resMode:'Resolution', resSmooth:'Smooth', resBalanced:'Balanced', resClear:'Sharp', resHint:'Blurry on tablet: Sharp. Frame drops: Smooth. Everyday: Balanced.', sens:'Sensitivity', vol:'Volume',
    resume:'Resume', restart:'Restart Stage', quit:'Back to Title', again:'Play Again',
    gold:'Gold', combo:'Combo', hp:'HP', weak:'WEAK!', head:'HEADSHOT!', win:'General Cured-Meat has fallen!', lose:'You have fallen',
    winText:'Stage clear! Gold saved (legacy save).',
    loseText:'Do not give up. Retry restores ammo to what you had at stage start.',
    building:'Building stage…', loadingTex:'Loading textures…', ready:'Ready!', loadFail:'Failed to load assets, check network',
    fire:'Fire', aim:'Aim', roll:'Roll', jump:'Jump', reload:'Reload', swap:'Swap',
    weapons:['Rifle','Shotgun','Sniper','Laser Gun','Freeze Gun'], bossName:'GENERAL CURED-MEAT', stageLabel:'Stage 1 · General Cured-Meat',
    fullscreen:'⛶ Fullscreen', fsTitle:'Fullscreen on iOS', fsText:'iPhone Safari does not allow web fullscreen. 1) Tap Share 2) Add to Home Screen 3) Open the home-screen icon 4) Play in landscape. Fullscreen, no address bar.', fsOk:'Got it', entrance:'GENERAL CURED-MEAT', phase2:'It is enraged!', ammoFull:'Reserve ammo full', ammoCrate:'Ammo crate: +50 reserve for each unlocked gun', noAmmo:'Out of ammo — find an ammo crate!', locked:(n,st)=>`${n} unlocks at Stage ${st}` },
};
const t = k => T[lang][k];
// 关卡配置：血量/金币沿用旧版（Boss 7680/10560，金币750/900+通关300，小弟=Boss/16）
const STAGES = {
  1: { hp: 7680, gold: 750, speed: 4.8,
    name: { zh: '第一关 · 腊味将军', en: 'Stage 1 · General Cured-Meat' },
    boss: { zh: '腊 味 将 军', en: 'GENERAL CURED-MEAT' },
    intro: { zh: '废弃工业屠宰场里，腊味将军把整座城的肉都腌成了它的军粮。白纸革命者，举起你的枪——打碎它的肚脐弱点，推翻这个暴君。',
             en: "In the abandoned slaughterhouse, General Cured-Meat has cured the whole city's meat into its army rations. White-Paper Revolutionary, raise your gun — shatter its navel weak point and overthrow the tyrant." },
    win: { zh: '腊味将军倒下了！', en: 'General Cured-Meat has fallen!' },
    lines: { zh: { entrance: '我的肥肉……在滋滋作响？！', half: '油锅翻了！你们都得下锅！', weak: '别碰我的肚脐！', death: '我的肥肉……化了……' },
             en: { entrance: 'My fat... is sizzling?!', half: 'The oil pot boils over!', weak: 'Hands off my navel!', death: 'My fat... is melting...' } } },
  2: { hp: 10560, gold: 900, speed: 5.0,
    name: { zh: '第二关 · 咖啡博士', en: 'Stage 2 · Dr. Coffee' },
    boss: { zh: '咖 啡 博 士', en: 'DR. COFFEE' },
    intro: { zh: '老工业咖啡烘焙厂里，咖啡博士强迫全街区每天喝八杯实验咖啡，谁打哈欠就罚双倍浓缩。打碎他胸口的压力表弱点，让这座城市睡个好觉。',
             en: 'In the old coffee roastery, Dr. Coffee forces the whole district to drink eight cups of experimental coffee a day. Shatter the pressure-gauge weak point on his chest and let the city sleep.' },
    win: { zh: '咖啡博士倒下了！', en: 'Dr. Coffee has fallen!' },
    lines: { zh: { entrance: '嘘——实验进行中，请保持清醒。', half: '压力……压力要爆表了！', weak: '别碰压力表！那是科学！', death: '咖啡……凉了……我也……困了……' },
             en: { entrance: 'Shh — experiment in progress. Stay awake.', half: 'The pressure... it is off the gauge!', weak: 'Hands off the gauge! That is science!', death: 'The coffee... is cold... I am... sleepy...' } } },
  3: { hp: 12960, gold: 1050, speed: 5.4,
    name: { zh: '第三关 · 蛤蟆王', en: 'Stage 3 · Toad King' },
    boss: { zh: '蛤 蟆 王', en: 'TOAD KING' },
    intro: { zh: '沼泽深处，蛤蟆王把整片湿地都泡成了它的毒池，夜夜蛙鸣逼得渔民不敢下水。白纸革命者，踩过木栈道——打爆它喉部的毒囊弱点，推翻这个暴君。',
             en: 'Deep in the swamp, the Toad King has turned the whole wetland into its poison pool, and its nightly croaking keeps every fisher ashore. Cross the boardwalk and burst the poison-sac weak point on its throat.' },
    win: { zh: '蛤蟆王倒下了！', en: 'The Toad King has fallen!' },
    lines: { zh: { entrance: '呱——沼泽是我的王国！', half: '呱呱！毒囊要胀破了！', weak: '别碰我的毒囊！呱！', death: '呱……沼泽……安静了……' },
             en: { entrance: 'Croak — the swamp is my kingdom!', half: 'Croak! My sac is bursting!', weak: 'Hands off my poison sac!', death: 'Croak... the swamp... is quiet...' } } },
  4: { hp: 12000, gold: 1200, speed: 5.27, // 雪域猛虎速度-15%(6.2*0.85,用户2026-12-17)
    name: { zh: '第四关 · 雪域猛虎', en: 'Stage 4 · The Frost Tiger' },
    boss: { zh: '雪 域 猛 虎', en: 'THE FROST TIGER' },
    intro: { zh: '雪域森林与山地是猛虎的领地，它速度极快，胸口嵌着发光的冰晶核心。激光枪已解锁——白纸革命者，踩过雪原，打碎冰晶弱点，推翻这个暴君。',
             en: 'The snowy forest and mountains are the Frost Tiger\'s territory. It is blindingly fast, and wears a glowing ice-crystal core in its chest. The laser gun is unlocked — cross the snowfield and shatter that crystal.' },
    win: { zh: '雪域猛虎倒下了！', en: 'The Frost Tiger has fallen!' },
    lines: { zh: { entrance: '雪域是我的领地。', half: '吼——雪崩要来了！', weak: '别碰我的冰晶！', death: '雪……停了……领地……归你们了……' },
             en: { entrance: 'The snowfield is my territory.', half: 'ROAR — the avalanche comes!', weak: 'Hands off my ice crystal!', death: 'The snow... has stopped... the territory... is yours...' } } },
  5: { hp: 17280, gold: 1350, speed: 5.6,
    name: { zh: '第五关 · 蜂蜜暴君', en: 'Stage 5 · The Honey Tyrant' },
    boss: { zh: '蜂 蜜 暴 君', en: 'THE HONEY TYRANT' },
    intro: { zh: '蜂蜜城里，黄色巨熊蜂蜜暴君把全城的蜜都锁进了自己的肚皮蜜罐，谁偷吃一勺就罚去喂蜂。白纸革命者，冷冻枪已解锁——打碎肚皮蜜罐的发光核心，推翻这个暴君。',
             en: 'In Honey City, the giant yellow bear called the Honey Tyrant has locked all the city\'s honey in the pot on its belly. The freeze gun is unlocked — shatter the glowing core of its belly honey pot and overthrow the tyrant.' },
    win: { zh: '蜂蜜暴君倒下了！', en: 'The Honey Tyrant has fallen!' },
    lines: { zh: { entrance: '吼——我的蜜，谁也不许碰！', half: '蜂群！都给我上！', weak: '别碰我的蜜罐！', death: '蜜……分给……孩子们吧……' },
             en: { entrance: 'ROAR — my honey, hands off!', half: 'Bees! Swarm them!', weak: 'Hands off my honey pot!', death: 'The honey... give it... to the children...' } } },
  6: { hp: 21600, gold: 1500, speed: 5.4,
    name: { zh: '第六关 · 太阳肥猪独裁者', en: 'Stage 6 · The Sun Pig Dictator' },
    boss: { zh: '太阳肥猪独裁者', en: 'THE SUN PIG DICTATOR' },
    intro: { zh: '烈日焦土之上，太阳肥猪独裁者自封太阳、住进行宫，把整片大地烤成了焦土，卫兵们高喊「肥猪万岁」。白纸革命者，五把枪已全部解锁——打碎巨肚太阳徽的发光核心，推翻这个暴君。',
             en: 'On the scorched earth, the Sun Pig Dictator has crowned itself the sun and baked the land dry from its palace. All five guns are unlocked — shatter the glowing sun-emblem core on its giant belly and overthrow the tyrant.' },
    win: { zh: '太阳肥猪独裁者倒下了！', en: 'The Sun Pig Dictator has fallen!' },
    lines: { zh: { entrance: '哼哼——太阳永不落，肥猪万岁！', half: '卫兵！都给我上！', weak: '别碰我的太阳徽！', death: '太阳……落山了……' },
             en: { entrance: 'Oink — the sun never sets, long live the pig!', half: 'Guards! All of you, attack!', weak: 'Hands off my sun emblem!', death: 'The sun... has set...' } } },
  7: { hp: 26000, gold: 1650, speed: 5.3,
    name: { zh: '第七关 · 钢铁沙皇', en: 'Stage 7 · The Iron Tsar' },
    boss: { zh: '钢 铁 沙 皇', en: 'THE IRON TSAR' },
    intro: { zh: '冰封帝国北境沙皇都城，钢铁沙皇披黑钢铠甲与深红披风，坐在巨型宫殿与钢铁城墙之间，暴风雪也吹不散他的统治。白纸革命者，最后一战——打碎他胸口双头鹰徽章的发光核心，推翻最后的暴君。',
             en: 'In the frozen capital of the northern empire, the Iron Tsar rules from his giant palace behind steel walls, clad in black steel and a crimson cape. Final battle, White-Paper Revolutionary — shatter the glowing double-headed eagle core on his chest and overthrow the last tyrant.' },
    win: { zh: '钢铁沙皇倒下了！七位暴君全部推翻！', en: 'The Iron Tsar has fallen! All seven tyrants overthrown!' },
    lines: { zh: { entrance: '北境的冬天……永远不会结束。', half: '卫队！为了帝国！', weak: '别碰双头鹰徽章！', death: '冰雪……化了……帝国……完了……' },
             en: { entrance: 'The northern winter... never ends.', half: 'Guards! For the empire!', weak: 'Hands off the double-headed eagle!', death: 'The ice... is melting... the empire... is finished...' } } },
};
const stageDef = () => STAGES[G.stage] || STAGES[1];
const stageName = () => stageDef().name[lang];
// 不能选关（用户2026-12-15）：只能一关一关打，进度以存档 unlockedStage 为准，
// 通关解锁下一关；save.stage 记录当前所在关。
function progressStage() { const v = (typeof save.unlockedStage === 'number' ||
    typeof save.unlockedStage === 'string') ? Math.floor(Number(save.unlockedStage)) : NaN;
  return Number.isFinite(v) ? Math.min(7, Math.max(1, v)) : 1; }
// 运行时毒值归一(与存档 migrate 同口径): cycle 只认数字/数字字符串钳 0..99,
// 关卡钳 1..7, 布尔只认 ===true(字符串 'false' 此前 truthy 误开新周目/剧透图鉴)
const normCycleVal = v => { const n = (typeof v === 'number' || typeof v === 'string')
    ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(99, Math.max(0, Math.floor(n))) : 0; };
const saveCycle = () => normCycleVal(save.cycle);
const clampStageVal = (v, d) => { const n = (typeof v === 'number' || typeof v === 'string')
    ? Math.floor(Number(v)) : NaN;
  return Number.isFinite(n) ? Math.min(7, Math.max(1, n)) : d; };
const ownUnlockedNorm = () => clampStageVal(
  window.__coop?.mp?.ownUnlocked, progressStage());
// ---- 新周目 NG+（旧版语义+本批口径）: 通关第七关后开启, 回到第一关顺序打(不能选关);
// 保留金币/武器强化/图鉴成就/已解锁武器(周目>=1五枪全解锁)/当前弹药, 难度保留;
// 普通「重新开始」清零周目(新战役), 继续游戏保留周目。联机以房主周目为准(coopCycle),
// 客机自身存档周目不被覆盖。强度: Boss/小弟HP +35%/周目(封顶+350%),
// Boss/小弟伤害 +15%/周目(封顶+150%), Boss移速 +3%/周目(封顶+15%);
// 旧版词缀: 技能冷却-15%/周目(封顶-45%)、弱点冷却+4s/周目(封顶+12, 100连革命之怒仍14s)、
// 金币收入+50%/周目(封顶+150%)。
let coopCycle = null; // 联机时房主周目(客机视角), null=单机用自己存档
const ngCycle = () => coopCycle == null ? saveCycle() : normCycleVal(coopCycle);
const ngFactors = (c = ngCycle()) => ({ hp: 1 + 0.35 * Math.min(c, 10),
  dmg: 1 + 0.15 * Math.min(c, 10), speed: 1 + 0.03 * Math.min(c, 5),
  skill: Math.max(0.55, 1 - 0.15 * c), weakAdd: Math.min(12, 4 * c),
  gold: 1 + Math.min(1.5, 0.5 * c) });
const ngGold = n => Math.round(n * ngFactors().gold);
const weaponUnlocked = i => { if (!Number.isInteger(i) || i < 0 || i > 4) return false; // 毒下标不崩
  // 单机以已解锁进度为准: 通关第三关后结算/菜单商店激光已解锁(此前 G.stage 仍=3 显示锁定); 客机以房主关卡为准, 不吃自己进度
  const guest = !!(window.__coop?.mp?.guestSession ||
    (window.__coop?.net?.connected && window.__coop.net.role === 'guest'));
  // 毒 G.stage(NaN)此前 Math.max 出 NaN 五枪全锁; 客机毒关回第一关口径, 单机回自己进度
  const st = guest ? clampStageVal(G.stage, 1)
    : Math.max(clampStageVal(G.stage, progressStage()), progressStage());
  return st >= WEAPONS[i].unlock || ngCycle() > 0; };
// 客机持枪上限跟随房主关/周目: 自己高关解锁的枪进房主低关局不得持有开火
const hostWeaponCap = (stage, cycle) =>
  normCycleVal(cycle) > 0 || stage >= 5 ? 4 : stage >= 4 ? 3 : 2;
const ngReady = () => { if (progressStage() < 7 || save.ngConsumed === true) return false;
  if (save.ngReady === true) return true;
  // 0055 前旧存档无 ngReady 字段(_ngLegacy): 才按累计击杀推断本轮是否通关
  // 七关(一周目>=7, 周目1未通关=13 不误开, 通关>=14 才开)。显式 ngReady=false
  // 的新档不推断: 否则清到第六关后反复刷第六关凑满7杀即可绕过第七关开新周目。
  if (!save._ngLegacy) return false;
  return Math.min(9999, dispInt(save.bossKills)) >= 7 * (saveCycle() + 1); };
function ngLabel(c = ngCycle()) { return lang === 'zh'
  ? (c > 0 ? `新周目 ${c} · Boss血量+${Math.round((ngFactors(c).hp-1)*100)}% 伤害+${Math.round((ngFactors(c).dmg-1)*100)}% 金币+${Math.round((ngFactors(c).gold-1)*100)}%` : '一周目')
  : (c > 0 ? `New Game+ Cycle ${c} · Boss HP +${Math.round((ngFactors(c).hp-1)*100)}%, damage +${Math.round((ngFactors(c).dmg-1)*100)}%, gold +${Math.round((ngFactors(c).gold-1)*100)}%` : 'Cycle 1'); }
let diffMode = null, restartDiff = 1; // 选难度页模式：continue 锁定存档难度 / restart 可选难度
const hasSaveProgress = () => dispInt(save.bossKills) > 0 || progressStage() > 1 || dispGold(save.score) > 0 || saveCycle() > 0 || save.ngReady === true ||
  // 金币恰好花到 0 但已投入强化/备弹: 仍是进度, 继续可用且重新开始必须确认(此前无声清档)
  Object.values(normalizeUpg(save.upg)).some(a => a.some(v => v > 0)) ||
  normAch(save.ach).length > 0 || // 金币花光只剩成就也是进度, 重新开始必须确认不无声清
  (Array.isArray(save.reserve) && save.reserve.some((v, i) => Number(v) > INIT_RESERVE[i]));
// 难度索引归一(与存档 migrate 同口径): 数字/数字字符串 floor 钳 0..2,
// NaN/布尔/null/对象回普通。毒 G.diff 此前让 DIFF.hp[NaN]=undefined,
// Boss max/移速/受伤全 NaN 且 persist 写 null 永久污染。
const normDiff = v => { if (typeof v !== 'number' && typeof v !== 'string') return 1;
  if (typeof v === 'string' && v.trim() === '') return 1;
  const n = Number(v); return Number.isFinite(n)
    ? Math.min(2, Math.max(0, Math.floor(n))) : 1; };
const savedDiff = () => normDiff(save.diff);
function refreshDiffMode(mode) {
  if (mode) diffMode = mode;
  if (!hasSaveProgress()) diffMode = 'restart';
  else if (!diffMode) diffMode = 'continue';
  const cont = diffMode === 'continue', sel = cont ? savedDiff() : restartDiff;
  const bc = $('btn-mode-continue'), br = $('btn-mode-restart');
  if (bc) { bc.classList.toggle('hidden', !hasSaveProgress()); bc.classList.toggle('on', cont);
    bc.textContent = t('cont') + ' · ' + STAGES[progressStage()].name[lang] + ' · ' + t('gold') + ' ' + dispGold(save.score); }
  if (br) { br.classList.toggle('on', !cont); br.textContent = t('restartGame'); }
  document.querySelectorAll('[data-diff]').forEach(x => {
    x.disabled = cont; x.classList.toggle('on', +x.dataset.diff === sel); });
  const note = $('diff-mode-note'); if (note) note.textContent = t(cont ? 'contLocked' : 'restartPick')
    + (ngCycle() > 0 ? ' · ' + ngLabel() : '');
  const go = $('btn-to-intro');
  if (go) go.textContent = cont ? t('cont') + ' · ' + STAGES[progressStage()].name[lang]
                                : t('restartGame') + ' · ' + STAGES[1].name[lang];
}
let _bannerLang = null;
function applyLang() {
  if (_bannerLang && _bannerLang !== lang) clearBanner(); // 旧语言横幅不残留(文案已烘焙无法重译, 清除优于错语言)
  _bannerLang = lang;
  lsSet('tyrant_lang', lang);
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.querySelectorAll('#langseg-menu button,#langseg-set button')
    .forEach(b => b.classList.toggle('on', b.dataset.lang === lang));
  $('game-title').textContent = t('title'); $('load-title').textContent = t('title');
  $('btn-start').textContent = t('start'); $('btn-coop').textContent = t('coop');
  { const nb = $('btn-ngplus-menu'); if (nb) { nb.classList.toggle('hidden', !ngReady());
      nb.textContent = lang === 'zh' ? `开启新周目 ${Math.min(99, ngCycle() + 1)}（保留金币/强化/武器）`
        : `Start New Game+ Cycle ${Math.min(99, ngCycle() + 1)} (keep gold/upgrades/guns)`; }
    const rb = $('btn-ngplus'); if (rb) rb.textContent = lang === 'zh'
      ? `开启新周目 ${Math.min(99, ngCycle() + 1)} · 回到第一关` : `Start New Game+ Cycle ${Math.min(99, ngCycle() + 1)} · Back to Stage 1`; }
  $('btn-settings-menu').textContent = t('settings');
  $('btn-shop-menu').textContent = lang==='zh' ? '商店' : 'Shop';
  $('btn-codex-menu').textContent = lang==='zh' ? '图鉴' : 'Codex';
  $('btn-char-menu').textContent = lang==='zh' ? '查看角色' : 'Character'; $('btn-fullscreen').textContent=t('fullscreen'); $('btn-fullscreen-pause').textContent=t('fullscreen'); $('fs-guide-title').textContent=t('fsTitle'); $('fs-guide-text').textContent=t('fsText'); $('btn-fs-guide-ok').textContent=t('fsOk'); $('menu-note').textContent = t('menuNote');
  $('diff-title').textContent = t('diff');
  refreshDiffMode();
  $('progress-note').textContent = lang === 'zh' ? '一关一关打，通关解锁下一关' : 'Clear each stage to unlock the next';
  const nxt = STAGES[Math.min(7, clampStageVal(G.stage, 1) + 1)]; // 毒 G.stage 不让切语言崩
  $('btn-next').textContent = (lang === 'zh' ? '进入' : 'Next: ') + nxt.name[lang];
  $('btn-diff-back').textContent = t('back');
  document.querySelector('[data-diff="0"]').textContent = t('easy');
  document.querySelector('[data-diff="1"]').textContent = t('normal');
  document.querySelector('[data-diff="2"]').textContent = t('hard');
  $('intro-title').textContent = stageName(); $('intro-text').textContent = stageDef().intro[lang];
  $('tutorial-text').textContent = lang==='zh'
    ? '教程：左摇杆移动（推满冲刺）· 右侧拖动瞄准 · 瞄准点按切换 · 翻滚无敌帧躲红圈 · 打发光弱点×4 · 油桶可打爆 · 弹药箱每把已解锁枪备弹+50'
    : 'Tutorial: left stick move (push full to sprint) · drag right side to aim · tap Aim to toggle ADS · roll through red circles · hit the glowing weak point x4 · shoot barrels · ammo crates +50 reserve per unlocked gun';
  $('btn-fight').textContent = t('fight'); $('btn-intro-back').textContent = t('back');
  $('pause-title').textContent = lang==='zh' ? '暂停 · 设置' : 'Paused · Settings'; $('set-quality-label').textContent = t('quality'); const rl=$('set-res-label'); if(rl) rl.textContent=t('resMode'); const rh=$('set-res-hint'); if(rh) rh.textContent=t('resHint'); document.querySelectorAll('[data-res]').forEach(b=>b.textContent=t(b.dataset.res==='smooth'?'resSmooth':b.dataset.res==='clear'?'resClear':'resBalanced'));
  $('btn-resume').textContent = settingsFromMenu ? t('back') : t('resume'); $('btn-restart').textContent = t('restart');
  $('btn-quit').textContent = t('quit'); $('btn-again').textContent = t('again');
  $('btn-result-menu').textContent = t('quit');
  document.querySelector('[data-q="low"]').textContent = t('low');
  document.querySelector('[data-q="medium"]').textContent = t('medium');
  document.querySelector('[data-q="high"]').textContent = t('high');
  const uq = document.querySelector('[data-q="ultra"]'); if (uq) uq.textContent = t('ultra');
  $('bossname').textContent = stageDef().boss[lang]; $('stage-label').textContent = stageName() + (ngCycle() > 0 ? (lang==='zh' ? ` · 新周目${ngCycle()}` : ` · NG+ Cycle ${ngCycle()}`) : '');
  $('btn-fire').textContent = t('fire'); $('btn-aim').textContent = t('aim');
  $('btn-roll').textContent = t('roll'); $('btn-jump').textContent = t('jump');
  $('btn-reload').textContent = t('reload'); $('btn-weapon').textContent = t('swap');
  // 静态标签/按钮(index.html 写死中文)与设置页/键位/联机面板一并刷新,
  // 否则 boot 英文或中途切 English 时这些位置残留中文
  const L = (zh, en) => lang==='zh' ? zh : en;
  $('layout-done').textContent = L('完成布局', 'Done');
  $('set-sens-label').textContent = L('触摸灵敏度', 'Touch Sensitivity');
  $('set-touch-hint').textContent = L('触屏：左摇杆移动（推满冲刺），右侧拖动瞄准，瞄准点按切换开镜。',
    'Touch: left stick to move (push full to sprint), drag right side to aim, tap Aim to toggle ADS.');
  $('set-gyrosens-label').textContent = L('陀螺仪灵敏度', 'Gyro Sensitivity');
  $('set-gyro-hint').textContent = L('横屏转动手机瞄准，可与触摸拖动同时用；方向不对就切换左右/上下反转。',
    'Tilt the phone in landscape to aim; works together with touch drag. Flip L/R or U/D if a direction feels reversed.');
  $('set-layout').textContent = L('按钮布局：拖动调整', 'Button Layout: Drag to Move');
  $('set-layout-reset').textContent = L('恢复默认布局', 'Reset Layout');
  $('set-btnscale-label').textContent = L('按钮大小', 'Button Size');
  $('set-keybind-hint').textContent = L('键位：WASD 移动 · 拖动视角 · Q 瞄准 · R 换弹 · E 翻滚 · 空格跳 · 1-5 切枪 · Esc 暂停。点键位按钮后按任意键改绑。',
    'Keys: WASD move · drag to look · Q aim · R reload · E roll · Space jump · 1-5 weapons · Esc pause. Tap a key button, then press any key to rebind.');
  $('set-fov-label').textContent = L('视野 FOV', 'FOV');
  $('set-lang-label').textContent = L('语言', 'Language');
  $('btn-shop-pause').textContent = L('商店 / 强化', 'Shop / Upgrades');
  $('btn-codex-pause').textContent = L('图鉴 / 成就', 'Codex / Achievements');
  $('btn-save-export').textContent = L('导出存档', 'Export Save');
  $('btn-save-import').textContent = L('导入存档', 'Import Save');
  $('btn-save-manual').textContent = L('手动存档', 'Save Now');
  $('btn-save-load').textContent = L('读取存档', 'Load Save');
  setSaveNote(saveNoteKey); // 已打开设置页的存档提示随语言刷新
  const gn = $('gyro-note');
  if (gn && gyroNoteKind === 'denied') gn.textContent = L(
    '陀螺仪权限被拒绝：触摸拖动仍可瞄准，可在浏览器设置里允许传感器。',
    'Gyro permission denied: touch drag still works; allow sensors in browser settings.');
  else if (gn && (gyroNoteKind === 'nodata' || gn.textContent)) gn.textContent = L(
    '未收到陀螺仪数据：请在浏览器允许传感器权限，或换 Safari/Chrome 打开。',
    'No gyro data: allow motion sensors in browser settings.');
  $('btn-shop-back').textContent = t('back'); $('btn-codex-back').textContent = t('back');
  $('btn-shop-result').textContent = L('商店 / 强化', 'Shop / Upgrades');
  if (settingsReady) { applySettings(); renderKeybinds(); }
  coopPanelRefresh?.();
  // 已打开的商店/图鉴切语言即时刷新(面板内容是打开时烘焙的, 不刷新会残留旧语言)
  if (curScreen === 'shop') renderShop();
  else if (curScreen === 'codex') renderCodex();
  else if (curScreen === 'char') { // 已打开角色屏切语言即时刷新, 不残留旧语言
    $('char-title').textContent = L('查看角色', 'Character');
    $('char-text').textContent = L(
      '白纸革命者：藏青中山装、红围巾、白袖标、背包纸卷。拖动旋转查看，第一人称战斗中低头可见腰腿靴，联机队友即此全身模型。',
      'The White-Paper Revolutionary: navy Zhongshan suit, red scarf, white armband, backpack paper roll. Drag to rotate; look down in first person to see waist, legs and boots. Your co-op teammate uses this full-body model.');
    $('btn-char-back').textContent = t('back');
    $('char-status').textContent = charPreviewState.ready ? L('拖动旋转', 'Drag to rotate')
      : charPreviewState.error ? L('人物模型加载失败，请检查网络后重试',
          'Character model failed to load; check network and retry')
      : L('人物模型加载中…', 'Loading character model…'); }
  if (typeof G !== 'undefined' && G.state === 'result') renderResult();
  updateBest(); updateHUD();
}
document.querySelectorAll('#langseg-menu button,#langseg-set button').forEach(b =>
  b.addEventListener('click', e => { e.stopPropagation(); lang = b.dataset.lang; applyLang(); }));

// ---------------- save (legacy keys, versioned migration) ----------------
const SAVE_KEY = 'tyrant_fps_combat_v3';
const SAVE_VER = 2; // v0/v1=无版本号旧存档; v2=本批起显式 _v
const DIFF = { hp:[.7,1,1.3], sp:[.8,1,1.2], dm:[.7,1,1.3] };
// Boss 合法 max 单源公式(难度x联机倍率已应用x新周目): 大有限/极小毒 max
// 此前不自愈, 半血阈值/HUD 比例全错; mulApplied 记当前 max 是否含联机
// 1.6(宽限期房主继续打仍含, 离开/到期缩放后不含), 与建关公式同源。
const bossLegitMax = () => Math.round(stageDef().hp * DIFF.hp[normDiff(G.diff)] *
  (MP.mulApplied === true ? 1.6 : 1) * ngFactors().hp);
const bossEntranceDur = () =>
  [2.4, 2.8, 2.4, 2.6, 2.8, 2.8, 3.0][clampStageVal(G.stage, 1) - 1];
const BOSS_HP = 7680, BOSS_SCALE = 2.05; // Boss 模型高5.82(拉高收窄) x2.05 ≈ 11.9m
const defaultSave = () => ({ _v:SAVE_VER, ammo: WEAPONS.map(w=>w.mag),
  reserve:[...INIT_RESERVE], armor:100, score:0, bossKills:0, runT:0,
  unlockedStage:1, stage:1, upg:null, ach:[], cycle:0, ngReady:false,
  ngConsumed:false, diff:1, weapon:0 });
let save = defaultSave();
let saveRecovered = false, saveMigratedFrom = null, saveFuture = false;
const saveChecksum = s => { let h = 5381; for (let i = 0; i < s.length; i++)
  h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); };
// 迁移链: 任意旧形状 -> 当前形状。逐字段抢救: 单字段缺失/类型错只回退该字段,
// 不整档作废(旧 validSave 要求 ammo/reserve 恰5个有限数, 少一格整档进度全丢)。
// 未知字段原样透传(未来版本字段不被本版 persist 抹掉); 毒值钳制口径同 0931 不回退。
const ACH_NAMES = { 'first-kill':['首杀小弟','First minion kill'],
  stage1:['推翻腊味将军','Overthrow General Cured-Meat'],
  stage2:['推翻咖啡博士','Overthrow Dr. Coffee'],
  stage3:['推翻蛤蟆王','Overthrow the Toad King'],
  stage4:['推翻雪域猛虎','Overthrow the Frost Tiger'],
  stage5:['推翻蜂蜜暴君','Overthrow the Honey Tyrant'],
  stage6:['推翻太阳肥猪独裁者','Overthrow the Sun Pig Dictator'],
  stage7:['推翻钢铁沙皇','Overthrow the Iron Tsar'],
  combo50:['50连击','50 combo'], rich:['金币1000','1000 gold'] };
// 成就表归一: 非数组(字符串子串此前冒充已达成)/未知/重复一律剔除, 显示=计数=落盘同源
const normAch = v => Array.isArray(v) // hasOwnProperty: 'toString'/'constructor' 原型键此前骗过真值检查永久落盘
  ? [...new Set(v.filter(a => Object.prototype.hasOwnProperty.call(ACH_NAMES, a)))] : [];
// 未知/未来字段透传但有界: 原型键剥离, 单字段/总量超限剥离(垃圾字段此前永久占盘,
// 够大可填满配额使 persist 静默失败); 小型未来字段仍保留不被本版抹掉。
const SAVE_KNOWN = new Set(['_v','_sum','_ngLegacy','ammo','reserve','armor','hp','score',
  'bossKills','runT','unlockedStage','stage','upg','ach','cycle','ngReady','ngConsumed',
  'diff','weapon','frag','smoke','mag']);
function sanitizeSaveUnknown(out) { let budget = 8192;
  for (const k of Object.keys(out)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') { delete out[k]; continue; }
    if (SAVE_KNOWN.has(k)) continue;
    let len = 0; try { len = JSON.stringify(out[k])?.length || 0; } catch { len = Infinity; }
    if (len > 2048 || len > budget) delete out[k]; else budget -= len; }
  return out; }
// 主档写入配额自救: 先删损坏/未来版留底副本重试, 仍失败删备份重试(主档旧值仍在,
// 不丢档); 返回是否落盘成功, 调用方据此如实提示不谎报已存。
function lsSetSaveMain(text, dropBak = true) {
  if (lsSet(SAVE_KEY, text)) return true;
  lsDel(SAVE_KEY + '_corrupt'); lsDel(SAVE_KEY + '_future');
  if (lsSet(SAVE_KEY, text)) return true;
  if (dropBak) { lsDel(SAVE_KEY + '_bak'); if (lsSet(SAVE_KEY, text)) return true; }
  return false; }
function migrateSave(rawObj) {
  if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) return null;
  const src = rawObj, out = sanitizeSaveUnknown({ ...src }); // 未知/未来字段有界透传, 原型/超大毒键剥离
  // 只认数字/数字字符串: null/布尔/数组/对象不是数值(此前 armor:null->0, score:true->1)
  const num = (v, d) => { if (typeof v !== 'number' && typeof v !== 'string') return d;
    if (typeof v === 'string' && v.trim() === '') return d;
    const n = Number(v); return Number.isFinite(n) ? n : d; };
  const ic = (v, lo, hi, d = lo) => Math.min(hi, Math.max(lo, Math.floor(num(v, d))));
  const arr5 = (v, dflt) => Array.from({ length:5 }, (_, i) =>
    ic(Array.isArray(v) ? v[i] : undefined, 0, 999999999, dflt[i])); // 子弹无上限,仅防负数/NaN
  out.upg = normalizeUpg((src.upg && typeof src.upg === 'object') ? src.upg : null);
  // 弹匣内子弹钳到该枪强化后弹匣上限(备弹无上限不钳): 毒档 ammo=999 继续游戏
  // 不能带 999 发弹匣进关; 合法存档 mag 本就 <= 上限, 不受影响
  out.ammo = WEAPONS.map((w, i) => ic(Array.isArray(src.ammo) ? src.ammo[i] : undefined,
    0, effectiveStats(i, out.upg).mag, w.mag));
  out.reserve = arr5(src.reserve, INIT_RESERVE);
  out.unlockedStage = ic(src.unlockedStage, 1, 7, 1);
  out.stage = ic(src.stage, 1, out.unlockedStage, out.unlockedStage); // 所在关不超已解锁(毒档 stage7/unlocked1 不开菜单商店全解锁)
  out.cycle = ic(src.cycle, 0, 99, 0);
  out.bossKills = ic(src.bossKills, 0, 9999, 0);
  out.score = ic(src.score, 0, 999999999, 0);
  out.runT = ic(src.runT, 0, 999999999, 0);
  // 当前武器钳到已解锁(激光4关/冷冻5关, 新周目全解锁): 毒档 weapon=4 只解锁1关时
  // 继续游戏不能直接持冷冻枪进关(switchWeapon force 路径不查解锁)
  out.weapon = ic(src.weapon, 0,
    out.cycle > 0 || out.unlockedStage >= 5 ? 4 : out.unlockedStage >= 4 ? 3 : 2, 0);
  out.diff = ic(src.diff, 0, 2, 1); // 数字字符串/小数与其它字段同口径("2"/2.9->2, true/null->1)
  out.armor = clamp(num(src.armor, 100), 0, 100); // 护甲上限100,旧存档200钳回; 缺失回100不回0
  out.hp = clamp(num(src.hp, 300), 0, 300);
  const bool = v => v === true || v === 1 || v === 'true' || v === '1';
  out.ngReady = bool(src.ngReady); out.ngConsumed = bool(src.ngConsumed);
  out._ngLegacy = (!('ngReady' in src) || src._ngLegacy === true) ? true : undefined; // 旧档推断标记, persist/load 锁定显式 ngReady 后清除不落盘
  out.ach = normAch(src.ach); // 毒档: 未知/重复成就剔除
  out.frag = ic(src.frag, 0, 99, 2); out.smoke = ic(src.smoke, 0, 99, 1);
  out.mag = WEAPONS.map(w => w.mag);
  out._v = SAVE_VER;
  delete out._sum;
  return out;
}
function validSave(s) { return !!migrateSave(s); } // 导入校验: 对象即可抢救迁移
// 解析一份原始存档文本。返回 {save, fromVer, future} 或 null(不可解析)。
// 校验和不符不再整档作废: 字段仍逐个抢救(校验和只作完整性提示, 抢救优先于丢档)。
function parseSaveFull(raw) { try { const s = JSON.parse(raw || 'null');
    const m = migrateSave(s); if (!m) return null;
    const fromVer = Number.isFinite(Number(s._v)) ? Math.floor(Number(s._v)) : 0;
    return { save:m, fromVer, future: fromVer > SAVE_VER,
      sumOk: !s._sum || (() => { const { _sum, ...rest } = s;
        return saveChecksum(JSON.stringify(rest)) === _sum; })() };
  } catch { return null; } }
function parseSave(raw) { return parseSaveFull(raw)?.save || null; }
// save 对象身份全程不变(与 persist 原地合并同口径): load/restart/import 此前
// 整体替换 save, 调用方先前捕获的引用读到旧档(成就/金币/强化), 写者矩阵交叉失效。
const assignSave = obj => { for (const k of Object.keys(save)) delete save[k];
  Object.assign(save, obj); };
function loadSaveData() { // 主档 -> 备份档 -> 默认; 损坏原文先备份再覆盖, 不无故清可恢复进度
  saveRecovered = false; saveMigratedFrom = null; saveFuture = false;
  const rawMain = lsGet(SAVE_KEY);
  let r = parseSaveFull(rawMain);
  if (!r) { // 主档损坏/缺失/空串都试备份档(此前缺失/空串直接默认档, 备份形同虚设)
    if (rawMain && rawMain.length <= 16384) // 原文留底只留最近一份且有界, 超大坏档不占配额
      lsSet(SAVE_KEY + '_corrupt', rawMain);
    r = parseSaveFull(lsGet(SAVE_KEY + '_bak'));
    if (r) saveRecovered = true;
  }
  if (!r) { assignSave(defaultSave()); return false; }
  saveMigratedFrom = r.fromVer; saveFuture = r.future;
  if (r.future && rawMain && rawMain.length <= 16384)
    lsSet(SAVE_KEY + '_future', rawMain); // 未来版原文有界留底, 本版只读已知字段
  assignSave({ ...defaultSave(), ...r.save });
  if (save._ngLegacy) { save.ngReady = save.ngReady === true || ngReady(); delete save._ngLegacy; } // 旧档推断立即锁定显式值, 刷新不丢入口也不留刷关推断
  if (saveRecovered || r.fromVer !== SAVE_VER || r.save._ngLegacy) { // 迁移/恢复结果立即落盘为当前版
    const data = sanitizeSaveUnknown({ ...save }); delete data._ngLegacy;
    data._sum = saveChecksum(JSON.stringify(data));
    lsSetSaveMain(JSON.stringify(data), false); } // 恢复落盘不删备份本身
  return true; }
loadSaveData();
function persist() { if (SHOT) return { ok:false, text:null }; let text = null;
  try { healWeaponState(); // 探针跳关不污染存档,毒弹药数组不崩落盘
  // 客机会话保护不只连接期间: 断线/离开回菜单后 G.stage/diff 仍是房主的,
  // 切后台/商店/手动存档的 persist 不能把房主关卡难度写进客机存档。
  // guestSession 在客机回自己进度(继续/重开/离开回菜单恢复)时清除。
  const guestSave = !!(window.__coop?.mp?.guestSession ||
    (window.__coop?.net?.connected && window.__coop.net.role === 'guest'));
  const ownUnlocked = ownUnlockedNorm();
  const ngReadyPersist = save.ngReady === true || ngReady(); delete save._ngLegacy; // 旧档推断锁定显式值后不再推断(刷关不绕第七关)
  // 解锁进度只认归一口径: 单机=自己进度(通关时 endStage 已推进, 毒 G.stage 不抬进度);
  // 客机封顶自己进度(通关自己当前关才 +1, 房主高关不跳关, 已挣解锁不回滚)
  const unlockedWritten = guestSave
    ? Math.min(progressStage(), ownUnlocked + (ownUnlocked === clampStageVal(G.stage, 0) ? 1 : 0))
    : progressStage();
  if (guestSave && unlockedWritten > ownUnlocked && window.__coop?.mp)
    window.__coop.mp.ownUnlocked = unlockedWritten; // 已挣解锁同步 ownUnlocked, 房主进下一关不回滚
  const maxWeaponWritten = saveCycle() > 0 || unlockedWritten >= 5 ? 4
    : unlockedWritten >= 4 ? 3 : 2;
  const weaponWritten = Math.min(maxWeaponWritten,
    Math.max(0, Math.floor(finNum(G.weapon)))); // 毒武器下标不落盘(客机靠房主关解锁的枪同钳)
  const data = { ...save, _v:SAVE_VER,
    ammo:G.mag.map(v => Math.min(999999999, dispInt(v))),
    reserve:G.reserve.map(v => Math.min(999999999, dispInt(v))),
    frag:Math.min(99, Math.max(0, Math.floor(finNum(
      (typeof save.frag === 'number' || typeof save.frag === 'string') ? Number(save.frag) : 2, 2)))),
    smoke:Math.min(99, Math.max(0, Math.floor(finNum(
      (typeof save.smoke === 'number' || typeof save.smoke === 'string') ? Number(save.smoke) : 1, 1)))), // 导入的 frag/smoke 不被写死值覆盖(导出往返等值)
    armor:clamp(lifeNum(G.armor, 100), 0, 100), // 小数血甲不取整, 导入/导出往返等值(HUD 显示另行 ceil)
    hp:clamp(lifeNum(G.hp, 300), 0, 300), score:dispGold(G.gold),
    bossKills:Math.min(9999, dispInt(G.bossKills)),
    unlockedStage: unlockedWritten, upg: normalizeUpg(save.upg), // 运行时毒强化不原样落盘(显示/购买/migrate 同归一口径)
    ach:normAch(save.ach), cycle:saveCycle(), ngReady:ngReadyPersist,
    ngConsumed:save.ngConsumed === true, runT:Math.min(999999999, dispInt(G.runT)),
    mag:WEAPONS.map(w=>w.mag),
    stage:Math.min(clampStageVal(guestSave ? save.stage : G.stage, unlockedWritten),
      unlockedWritten), // 所在关不超已解锁(毒/房主关不写进自己存档)
    diff:guestSave ? normDiff(save.diff) : normDiff(G.diff), // 客机只写自己难度: save.diff 毒 null 此前 ?? 回退房主 G.diff 写进客机档
    weapon:weaponWritten };
  delete data._sum;
  sanitizeSaveUnknown(data); // 运行时毒未知键同样不落盘占配额
  const prev = lsGet(SAVE_KEY);
  if (prev) { if (parseSave(prev)) lsSet(SAVE_KEY + '_bak', prev); // 备份上一份好存档
    else if (prev.length <= 16384) lsSet(SAVE_KEY + '_corrupt', prev); } // 坏档原文有界留底再覆盖
  data._sum = saveChecksum(JSON.stringify(data));
  text = JSON.stringify(data);
  const ok = lsSetSaveMain(text); // 配额满删留底副本自救重试, 不静默丢档
  for (const k of Object.keys(save)) if (!(k in data)) delete save[k]; // 被剥离的未知毒键不残留在 save 对象(磁盘干净但内存仍带, 后续导出/合并反复携带)
  Object.assign(save, data); // 原地合并保 save 对象身份: 成就即时落盘后, 调用方先前捕获的 save 引用不失效读到旧成就表; 落盘失败也保留本页内存进度
  return { ok, text }; } catch { return { ok:false, text }; } }
const achBannerText = id => (lang==='zh' ? '🏆 成就达成：' : '🏆 Achievement: ')
  + ACH_NAMES[id][lang==='zh'?0:1];
function grantAch(id, quiet = false) { save.ach = normAch(save.ach); // 毒成就表先归一再判定恰好一次
  if (save.ach.includes(id) || !Object.prototype.hasOwnProperty.call(ACH_NAMES, id)) return false;
  save.ach.push(id); // 成就达成即锁定且只发一次
  // 待报队列: toast 可能被 urgent 横幅/死亡结算清掉, 本局成就在结算行统一报告;
  // 迟到回执已直接补进结算行的由调用方从队列移除, 不在下一局重报
  if (typeof G !== 'undefined') { G._achPending = Array.isArray(G._achPending)
    ? G._achPending : []; if (!G._achPending.includes(id)) G._achPending.push(id); }
  persist(); // 立即落盘: 此前只等下次 persist, 菜单补锁后点继续/新周目读档即丢成就
  // quiet: 调用方把成就行拼进自己的 banner(连击里程碑/金币回执同帧覆盖会吞 toast)
  if (!quiet && G.state === 'fight') banner(achBannerText(id), 2200);
  return true; }
function updateBest() { $('best-label').textContent = `${t('best')} ${dispGold(save.score)}` + (ngCycle() > 0 ? ' · ' + ngLabel() : ''); }

// ---------------- renderer / scene ----------------
const renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:'high-performance' });
renderer.setClearColor(0x100b08, 1); // 清屏深色: 首帧/过渡帧未就绪时不白屏(SSAO深度pass会临时改白, 用后需恢复见其render)
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.94; // 去卡通: 压曝光增对比, 白天仍可视 // 白天：曝光收一点，反光不刺眼
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; // r187已移除PCFSoft, PCF+radius柔边
renderer.shadowMap.autoUpdate = false; // 阴影每帧更新（禁止隔帧阴影，真机曾更卡）
$('app').appendChild(renderer.domElement);
try { setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy()); } catch {} // 纹理各向异性拉满(平板斜面清晰)
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc7d6e2, 55, 205); // 白天雾色（无夜晚）
let envReady = false; // PMREM deferred to first buildStage (menu first)
scene.environmentIntensity = 0.5; // Poly Haven LDR天空环境光, 反射真实但不刺眼
const _envCache = {}; let _envKey = '';
async function applyPolyhavenEnv() {
  const ty = weather.type, stageAtCall = G.stage;
  const key = (G.stage === 7 || G.stage === 4) && ty !== 'sunny' ? 'snow'
    : ty === 'sunny' ? 'clear' : ty === 'dust' ? 'partly'
    : (G.stage <= 2 && ty === 'overcast') ? 'industrial' : 'overcast';
  if (key === _envKey && scene.environment) return;
  try {
    if (!_envCache[key]) {
      const { PH_HDRI_ONE } = await import(`./ph-env-${key}.js?v=20270101-1209`);
      const tex = await new THREE.TextureLoader().loadAsync(PH_HDRI_ONE);
      tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.SRGBColorSpace;
      const pmrem = new THREE.PMREMGenerator(renderer);
      _envCache[key] = pmrem.fromEquirectangular(tex).texture; pmrem.dispose(); tex.dispose();
    }
    // 上一关迟到的环境图不得覆盖本关(降级进关后切关, 旧 env 后到曾把
    // 本关环境换回上一关并 dispose 本关 PMREM); 只缓存不应用。
    if (G.stage !== stageAtCall || weather.type !== ty) return;
    const prevEnv = scene.environment;
    scene.environment = _envCache[key]; _envKey = key; envReady = true;
    for (const k of Object.keys(_envCache)) // 只留当前环境图, 旧 PMREM 还显存
      if (k !== key) { _envCache[k].dispose(); delete _envCache[k]; }
    // 非缓存旧环境图(RoomEnvironment 回退图)不在 _envCache 里, 此前替换后永不
    // dispose 常驻显存; 与新图不同且不在缓存中就释放。
    if (prevEnv && prevEnv !== scene.environment &&
        !Object.values(_envCache).includes(prevEnv)) prevEnv.dispose();
    window.__phEnv = key;
  } catch (e) { console.warn('ph env fail, RoomEnvironment fallback', e);
    if (!scene.environment) { const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; pmrem.dispose(); } }
}
scene.background = new THREE.Color(0xbfd9e8); // 白天亮度下限：贴图异常时也不黑天
const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 18),
  new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog:false, color:0xf4f9ff }));
sky.rotation.y = Math.PI; scene.add(sky);
const sun = new THREE.DirectionalLight(0xfff1da, 3.0); // 白天阳光（非黄昏橙）
sun.position.set(-45, 62, -55); sun.castShadow = true; // 西北高空：出生朝北可见太阳，影子朝东南清晰落地
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left:-34, right:34, top:34, bottom:-34, near:35, far:155 });
sun.shadow.intensity = 0.74; sun.shadow.radius = 2; // 阴影不死黑: 前景建筑投影区仍可读路(用户问黑影)
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight(0x9fc4e8, 1.25); // 强轮廓光勾压迫剪影
let sunK = 1; // 每关阳光系数(阴暗恶劣但白天)
let atmSky = 0xf4f9ff, atmBg = 0xbfd9e8, atmHemi = 0xd8ecf8, atmSun = 0xfff1da, weatherSnap = true; // 进关首帧天空/太阳/云直接到位, 不从晴天渐变 // 每关天空基色, updateWeather 按天气压暗/变灰 rim.position.set(30, 20, -45); scene.add(rim);
const hemi = new THREE.HemisphereLight(0xd8ecf8, 0x9a8a72, 0.95); scene.add(hemi); // 白天天光补亮阴影面
const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 600);
// 圆形柔边粒子贴图：所有 Points 都用它，杜绝方形小方块粒子
const softDotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'); const g = x.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(0.4,'rgba(255,255,255,0.7)');
  g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0,0,64,64);
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; return t; })();
// MSAA: renderer antialias only covers the default framebuffer; the bloom
// composer needs a multisampled render target or edges alias badly (锯齿).
// ---- 3A 第一阶段: 电影级色彩分级 (线性 HDR 空间, OutputPass 之前) ----
// 对比/饱和/冷暖分离色调/暗角/高光滚降, 每关 tint 由 ATM 表驱动。
const GradeShader = {
  uniforms: { tDiffuse:{value:null}, uStrength:{value:0.65}, uTint:{value:new THREE.Vector3(1,1,1)},
    uSat:{value:1.06}, uContrast:{value:1.07}, uVignette:{value:0.32} },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uStrength, uSat, uContrast, uVignette;
    uniform vec3 uTint; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSat);                       // 饱和
      col = (col - 0.18) * uContrast + 0.18;                  // 对比 (锚点避开死黑)
      col *= uTint;                                           // 每关主题色调
      vec3 shadowTint = vec3(0.94, 0.99, 1.07);               // 阴影偏冷
      vec3 highTint = vec3(1.05, 1.0, 0.92);                  // 高光偏暖
      float t = smoothstep(0.0, 0.85, luma);
      col *= mix(shadowTint, highTint, t);
      col = col / (1.0 + max(col - 1.0, 0.0) * 0.35);         // 高光软滚降防爆白
      float d = distance(vUv, vec2(0.5));
      col *= 1.0 - uVignette * smoothstep(0.55, 1.05, d);     // 暗角
      gl_FragColor = vec4(mix(c.rgb, max(col, 0.0), uStrength), c.a);
    }` };
// ---- 3A 第一阶段: SSAO (仅极高档) ----
// 独立半分辨率深度预渲染 + 深度重建法线 + 16 采样半球遮蔽。
// 不依赖 MSAA 深度 resolve, 安卓 WebGL2 可用; 成本只在极高档承担。
class SSAOPass extends Pass {
  constructor(scene, camera) {
    super(); this.sceneRef = scene; this.cameraRef = camera;
    this.depthRT = new THREE.WebGLRenderTarget(2, 2, {
      depthTexture: new THREE.DepthTexture(2, 2), depthBuffer: true });
    this.depthMat = new THREE.MeshDepthMaterial();
    this.uniforms = { tDiffuse:{value:null}, tDepth:{value:this.depthRT.texture},
      uNear:{value:camera.near}, uFar:{value:camera.far},
      uProjInv:{value:new THREE.Matrix4()}, uRes:{value:new THREE.Vector2(2,2)},
      uRadius:{value:0.85}, uStrength:{value:0.85} };
    this.material = new THREE.ShaderMaterial({ uniforms:this.uniforms, depthTest:false, depthWrite:false,
      vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }',
      fragmentShader:`
        uniform sampler2D tDiffuse, tDepth;
        uniform float uNear, uFar, uRadius, uStrength;
        uniform mat4 uProjInv; uniform vec2 uRes;
        varying vec2 vUv;
        float readDepth(vec2 uv){ return texture2D(tDepth, uv).x; }
        vec3 viewPos(vec2 uv){
          float d = readDepth(uv);
          vec4 ndc = vec4(uv*2.0-1.0, d*2.0-1.0, 1.0);
          vec4 v = uProjInv * ndc; return v.xyz / v.w; }
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        void main(){
          vec4 base = texture2D(tDiffuse, vUv);
          float d0 = readDepth(vUv);
          if (d0 > 0.9995) { gl_FragColor = base; return; }   // 天空不遮蔽
          vec3 P = viewPos(vUv);
          vec3 dx = dFdx(P), dy = dFdy(P);
          vec3 N = normalize(cross(dx, dy));
          if (N.z < 0.0) N = -N;
          float ang = hash(vUv * uRes) * 6.28318;
          float occ = 0.0; const int N_S = 16;
          float screenR = uRadius / max(1.0, -P.z) * 0.55;    // 世界半径->屏幕半径近似
          for (int i = 0; i < N_S; i++) {
            float fi = float(i) / float(N_S);
            float a = ang + fi * 6.28318 * 2.39996;           // 黄金角螺旋
            float r = screenR * sqrt(fi + 0.03);
            vec2 suv = vUv + vec2(cos(a), sin(a) * uRes.x / uRes.y) * r;
            if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) continue;
            vec3 Q = viewPos(suv);
            vec3 diff = Q - P; float dist = length(diff);
            if (dist < 0.02 || dist > uRadius * 2.2) continue;
            float nd = max(dot(N, diff / dist), 0.0);
            float range = smoothstep(uRadius * 2.2, uRadius * 0.35, dist);
            float bias = smoothstep(0.0, 0.06, dist);
            occ += nd * range * bias;
          }
          occ = clamp(occ / float(N_S) * 2.6, 0.0, 1.0);
          float ao = 1.0 - occ * uStrength * 0.62;
          gl_FragColor = vec4(base.rgb * ao, base.a);
        }` });
    this.fsQuad = new FullScreenQuad(this.material);
    this._hidden = [];
  }
  setSize(w, h) {
    const dw = Math.max(2, w >> 1), dh = Math.max(2, h >> 1); // 半分辨率深度
    this.depthRT.setSize(dw, dh);
    this.uniforms.uRes.value.set(dw, dh);
  }
  render(renderer, writeBuffer, readBuffer) {
    const scene = this.sceneRef, camera = this.cameraRef;
    // 深度预渲染: 隐藏粒子/线/精灵/透明物, 避免方块遮蔽伪影
    this._hidden.length = 0;
    scene.traverse(o => {
      if (!o.visible) return;
      if (o.isPoints || o.isLine || o.isSprite ||
          (o.material && o.material.transparent && o.material.opacity < 0.98)) {
        o.visible = false; this._hidden.push(o); } });
    const prevOverride = scene.overrideMaterial;
    const prevTarget = renderer.getRenderTarget();
    const prevBg = scene.background;
    try {
      scene.overrideMaterial = this.depthMat; scene.background = null;
      renderer.setRenderTarget(this.depthRT);
      renderer.setClearColor(0xffffff, 1); renderer.clear();
      renderer.render(scene, camera);
    } finally { // 深度 pass 抛错也必须恢复: 否则透明物永久隐藏/background 置空
      // 使 updateWeather lerp 崩帧、白清屏色泄漏到主画面
      renderer.setClearColor(0x100b08, 1); // 恢复深色清屏, 防白清屏色泄漏到主画面过渡帧
      scene.overrideMaterial = prevOverride; scene.background = prevBg;
      renderer.setRenderTarget(prevTarget);
      for (const o of this._hidden) o.visible = true; }
    this.uniforms.tDiffuse.value = readBuffer.texture;
    this.uniforms.tDepth.value = this.depthRT.depthTexture;
    this.uniforms.uNear.value = camera.near; this.uniforms.uFar.value = camera.far;
    this.uniforms.uProjInv.value.copy(camera.projectionMatrixInverse);
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.fsQuad.render(renderer);
    renderer.setRenderTarget(prevTarget);
  }
  dispose() { this.depthRT.dispose(); this.depthMat.dispose(); this.material.dispose(); this.fsQuad.dispose(); }
}
let composer = null, composerKey = '', gradePass = null, ssaoPass = null;
function makeComposer(cfg) {
  if (composer) { for (const p of composer.passes) { try { p.dispose?.(); } catch {} }
    composer.dispose(); composer = null; ssaoPass = null; gradePass = null; }
  // 低档直渲不用 composer: 此前仍建整套 HalfFloat 双缓冲+bloom RT 常驻
  // (844x390 DPR1 约 7.3MB, 手机高 DPR 更大), 低档本为省显存保帧却白占。
  // 切回带 bloom 档时 composerKey 不同会重建; 渲染路径低档走 renderer 直渲。
  if (!cfg.bloom) { composerKey = [cfg.samples, cfg.ssao, cfg.grade, cfg.bloomS].join('|');
    return; }
  const _vs0 = viewportSize();
  const rt = new THREE.WebGLRenderTarget(_vs0.w, _vs0.h,
    { samples: cfg.samples, type: THREE.HalfFloatType });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  ssaoPass = cfg.ssao ? new SSAOPass(scene, camera) : null;
  if (ssaoPass) composer.addPass(ssaoPass);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1,1), cfg.bloomS, 0.55, 0.88)); // 泛光阈值防过曝
  gradePass = new ShaderPass(GradeShader);
  gradePass.uniforms.uStrength.value = cfg.grade;
  if (window.__gradeTint) gradePass.uniforms.uTint.value.copy(window.__gradeTint);
  composer.addPass(gradePass);
  composer.addPass(new OutputPass());
  composerKey = [cfg.samples, cfg.ssao, cfg.grade, cfg.bloomS].join('|');
}
// 3A 第一阶段四档画质: 低(直渲保帧) / 中 / 高 / 极高(SSAO+强分级, 默认关需手动选)
const QUALITY = { ultra:{dpr:2.2,shadow:4096,bloom:true,bloomS:0.2,samples:8,particles:1.15,shadowEvery:1,ssao:true,grade:0.85},
                  high:{dpr:2.0,shadow:2048,bloom:true,bloomS:0.16,samples:4,particles:1,shadowEvery:1,ssao:false,grade:0.65},
                  medium:{dpr:1.6,shadow:2048,bloom:true,bloomS:0.16,samples:4,particles:0.75,shadowEvery:1,ssao:false,grade:0.5},
                  low:{dpr:1.15,shadow:1024,bloom:false,bloomS:0,samples:0,particles:0.45,shadowEvery:1,ssao:false,grade:0} };
const QTIERS = ['low', 'medium', 'high', 'ultra'];
// 毒 DPR(负数/字符串/NaN/Infinity)不进像素比: 负 DPR 曾使 cfg.dpr=-2、
// setPixelRatio(-2) 画布背板塌成默认 300x150
function safeDpr() { const d = Number(devicePixelRatio);
  return Number.isFinite(d) && d > 0 ? Math.min(d, 4) : 1; }
// 平板清晰度: 大屏像素多, 高档 3.2MP+8xMSAA+3072阴影掉帧 -> 自适应整档降到低(1.07MP)发糊且46-56fps不回升。
// 修: 分辨率模式(流畅/均衡/清晰)定像素预算+分辨率下限; 自适应先降特效/阴影/粒子, 分辨率不破下限; 回升门槛52fps。
let resMode = params.get('res') || lsGet('tyrant_mf_resmode') || 'balanced';
if (!['smooth','balanced','clear'].includes(resMode)) { resMode = 'balanced'; lsSet('tyrant_mf_resmode', resMode); } // 毒值归一落盘, 显示/生效/磁盘一致
function deviceClass() { const touch = navigator.maxTouchPoints > 0;
  const fin = v => Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0;
  const sw = Math.min(fin(screen.width) || fin(innerWidth), fin(screen.height) || fin(innerHeight));
  const iw = Math.min(fin(innerWidth), fin(innerHeight)), il = Math.max(fin(innerWidth), fin(innerHeight));
  if (touch && (sw >= 600 || (iw >= 540 && il >= 1000))) return 'tablet';
  return touch ? 'phone' : 'desktop'; }
function effectiveCfg(q) { if (!QTIERS.includes(q)) q = 'high'; // 原型键毒值(toString/constructor)不进 cfg 计算
  const base = QUALITY[q], cls = deviceClass();
  const budget = { tablet:{smooth:1.6e6,balanced:2.6e6,clear:3.4e6},
                   phone:{smooth:1.2e6,balanced:2.0e6,clear:2.6e6},
                   desktop:{smooth:2.0e6,balanced:3.2e6,clear:4.6e6} }[cls][resMode];
  const floor = cls === 'tablet' ? {smooth:1.15,balanced:1.5,clear:1.75}[resMode]
              : cls === 'phone' ? {smooth:1.0,balanced:1.15,clear:1.3}[resMode] : 1;
  const _vs = viewportSize(); const cssPx = Math.max(1, _vs.w * _vs.h);
  const dprCap = resMode==='clear' ? Math.max(base.dpr, 2.2) : base.dpr; // 清晰档手机也有效(预算仍封顶)
  let dpr = Math.min(safeDpr(), dprCap, Math.sqrt(budget / cssPx));
  const effFloor = q==='low' ? Math.min(floor,1.15) : floor; // low保帧不被下限反噬
  dpr = Math.max(dpr, Math.min(effFloor, safeDpr())); // 下限优先于预算: 宁降特效不糊
  if (!Number.isFinite(dpr) || dpr <= 0) dpr = 1;
  const cfg = { ...base, dpr, cls, budget, floor };
  if (cls === 'tablet' && resMode !== 'clear') { // 大屏先砍MSAA/阴影, 保分辨率
    cfg.samples = Math.min(cfg.samples, 4);
    cfg.shadow = Math.min(cfg.shadow, q === 'ultra' ? 3072 : 2048); }
  if (cls === 'tablet' && resMode === 'smooth') cfg.shadow = Math.min(cfg.shadow, 2048);
  if (cls === 'phone' && resMode !== 'clear') { cfg.samples = Math.min(cfg.samples, 2);
    cfg.shadow = Math.min(cfg.shadow, 1536); } // 手机显存峰值封顶防context lost
  return cfg; }
let currentCfg = null, qualityCeil = null, autoLowStreak = 0, autoHighStreak = 0, autoCooldownUntil = 0, lastAutoSampleAt = 0;
function autoQualityStep(fpsNow) { // 自适应: 降档先降特效/阴影/粒子(分辨率有下限), 帧率恢复>52升回用户上限
  if (!Number.isFinite(fpsNow) || fpsNow <= 0) return quality; // 毒帧不误升(Infinity)/不误降(-Infinity/0)
  if (typeof SET !== 'undefined' && SET.autoQ === false) return quality;
  if (performance.now() < autoCooldownUntil) return quality;
  // 连击过期: 暂停/切关/菜单隔数分钟的低帧样本不与旧连击拼凑降档
  if (performance.now() - lastAutoSampleAt > 5000) { autoLowStreak = 0; autoHighStreak = 0; }
  lastAutoSampleAt = performance.now();
  const idx = QTIERS.indexOf(quality), ceil = QTIERS.indexOf(qualityCeil || quality);
  if (fpsNow < 45 && idx > 0) { autoHighStreak = 0;
    if (++autoLowStreak >= 3) { autoLowStreak = 0; autoCooldownUntil = performance.now() + 3000; applyQuality(QTIERS[idx-1], true); } }
  else if (fpsNow > 52 && idx < ceil) { autoLowStreak = 0;
    if (++autoHighStreak >= 3) { autoHighStreak = 0; autoCooldownUntil = performance.now() + 3000; applyQuality(QTIERS[idx+1], true); } }
  else { autoLowStreak = 0; autoHighStreak = 0; }
  return quality; }
const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let quality = params.get('q') || lsGet('tyrant_mf_quality') || (IS_IOS ? 'medium' : 'high'); // iOS 默认中画质保帧率，自适应可升降
if (!QTIERS.includes(quality)) quality = IS_IOS ? 'medium' : 'high'; // 毒设置不崩 boot: QUALITY['toString'] 原型链真值曾骗过真值检查, cfg 全 NaN
function applyQuality(q, auto=false) {
  if (!QTIERS.includes(q)) q = QTIERS.includes(quality) ? quality : 'high'; // 毒档位(含原型键)不抛错/不毒化 quality 与存档
  quality = q; if (!auto) { qualityCeil = q; lsSet('tyrant_mf_quality', q);
    autoLowStreak = 0; autoHighStreak = 0; autoCooldownUntil = 0; lastAutoSampleAt = 0; } // 手动切档清自适应状态: 旧连击不得立刻降掉用户刚选的档
  const cfg = effectiveCfg(q); currentCfg = cfg;
  if ([cfg.samples, cfg.ssao, cfg.grade, cfg.bloomS].join('|') !== composerKey) makeComposer(cfg);
  if (renderer.getPixelRatio() !== cfg.dpr) renderer.setPixelRatio(cfg.dpr); // 同档/同DPR不重分配画布背板
  if (composer && composer._pixelRatio !== cfg.dpr) composer.setPixelRatio(cfg.dpr);
  if (sun.shadow.mapSize.x !== cfg.shadow) { sun.shadow.mapSize.set(cfg.shadow, cfg.shadow);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  document.querySelectorAll('[data-q]').forEach(b =>
    b.classList.toggle('on', b.dataset.q === (auto ? (qualityCeil || q) : q))); // 自适应临时降档不高亮漂移
  document.querySelectorAll('[data-res]').forEach(b => b.classList.toggle('on', b.dataset.res === resMode));
  fxDetail?.setQuality(q); resize(); }
function setResMode(m) { if (!['smooth','balanced','clear'].includes(m)) return;
  resMode = m; lsSet('tyrant_mf_resmode', m);
  autoLowStreak = 0; autoHighStreak = 0; autoCooldownUntil = 0; lastAutoSampleAt = 0; // 手动改分辨率同清自适应连击
  applyQuality(quality, true); }
// iOS Safari: 画布/UI 跟随 visualViewport(地址栏伸缩/刘海), 不用 innerHeight 猜
function viewportSize() { const vv = window.visualViewport;
  // 毒 visualViewport(NaN/Infinity)曾使画布 0x0、aspect NaN、--vvw:NaNpx
  const dim = (v, fb) => { v = Number(v);
    return Number.isFinite(v) && v > 0 ? Math.min(8192, Math.max(1, Math.round(v))) : fb; };
  const top = Number(vv ? vv.offsetTop : 0);
  return { w: dim(vv ? vv.width : innerWidth, dim(innerWidth, 844)),
           h: dim(vv ? vv.height : innerHeight, dim(innerHeight, 390)),
           top: Number.isFinite(top) ? Math.max(-8192, Math.min(8192, Math.round(top))) : 0 }; }
let _resizeRaf = 0, _lastResizeKey = '';
function resize() { if (_resizeRaf) return;
  const run = () => { if (!_resizeRaf) return; _resizeRaf = 0;
    const { w, h, top } = viewportSize();
    const _rk = w + 'x' + h + '|' + top + '|' + renderer.getPixelRatio();
    if (_rk === _lastResizeKey &&
        renderer.domElement.width === Math.floor(w * renderer.getPixelRatio()) &&
        renderer.domElement.height === Math.floor(h * renderer.getPixelRatio()))
      return; // 同尺寸 resize(scroll/兜底定时器)不重分配画布与 composer RT
    _lastResizeKey = _rk;
    const root = document.documentElement.style;
    root.setProperty('--vvw', w + 'px'); root.setProperty('--vvh', h + 'px');
    root.setProperty('--vvtop', top + 'px');
    camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.setSize(w, h); composer?.setSize(w, h);
    fxDetail?.setViewport(h, renderer.getPixelRatio());
    if (typeof layoutEdit === 'undefined' || !layoutEdit) applyLayout(); // 转屏/换设备按钮不飞出屏幕
    const rt = document.getElementById('rotate-tip');
    if (rt) { const coarse = matchMedia('(pointer:coarse)').matches;
      rt.style.display = (coarse && h > w) ? 'flex' : 'none'; } };
  _resizeRaf = requestAnimationFrame(run);
  setTimeout(run, 120); } // rAF被节流时兜底, 防画布尺寸卡旧值
addEventListener('resize', resize);
addEventListener('orientationchange', () => { resize();
  [120, 350, 700].forEach(ms => setTimeout(resize, ms)); }); // iOS 转屏尺寸分步到位
if (window.visualViewport) {
  visualViewport.addEventListener('resize', resize);
  visualViewport.addEventListener('scroll', resize); }
// DPR 变化不一定伴随 resize(窗口拖到不同缩放显示器): resolution mq 监听重挂
try { const armDpr = () => { const mq = matchMedia(`(resolution: ${safeDpr()}dppx)`);
    mq.addEventListener?.('change', () => { resize(); armDpr(); }, { once:true }); };
  armDpr(); } catch {}
// iOS 防双击缩放/捏合手势干扰多点触控
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('gesturechange', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });


// ---------------- weather (第一关：阴云/微雨/雾/风吹烟尘，主题适配) ----------------
// 规则：后续每关按主题做专属天气（雪原飘雪、焦土热浪沙尘等），粒子池化、
// 2 个 draw call，设置可开关。每局随机一种全程不变。全部白天（用户要求去掉夜晚），暴雨也保持白天亮度可视。
const WEATHER_TYPES = ['sunny', 'overcast', 'drizzle', 'storm', 'fog', 'dust']; // 晴/阴/小雨/暴雨/大雾/刮风烟尘
const WEATHER_WEIGHTS = [40, 20, 12, 10, 8, 10]; // 晴天权重最高，雨天合计22%，不存档固定
const WEATHER_WEIGHTS3 = [22, 18, 16, 20, 16, 8]; // 第三关沼泽：暴雨/浓雾权重略高，但不每次下雨
const WEATHER_WEIGHTS4 = [30, 20, 20, 12, 10, 8]; // 第四关雪原：晴/阴/小雪/暴风雪/雾/刮风雪尘，不每次暴雪
const WEATHER_WEIGHTS5 = [38, 18, 10, 6, 10, 18]; // 第五关蜂蜜城：晴空飞絮/阴/小雨/暴雨/雾/花粉风，晴权重最高不每次雨
const WEATHER_WEIGHTS7 = [26, 18, 20, 16, 12, 8]; // 第七关冰封帝国：晴/阴/小雪/暴风雪/雾/刮风雪尘，暴风雪权重高但不每次，白天可视
const WEATHER_WEIGHTS6 = [42, 16, 12, 8, 10, 12]; // 第六关焦土：烈日晴/阴/热浪/沙尘暴/雾/沙尘（drizzle=热浪 storm=沙尘暴，无雨无闪电），烈日权重最高不每次同一种
function pickWeather(stageNum) { const W = stageNum === 7 ? WEATHER_WEIGHTS7 : stageNum === 6 ? WEATHER_WEIGHTS6 : stageNum === 5 ? WEATHER_WEIGHTS5 : stageNum === 4 ? WEATHER_WEIGHTS4 : stageNum === 3 ? WEATHER_WEIGHTS3 : WEATHER_WEIGHTS;
  let r = Math.random() * 100;
  for (let i = 0; i < WEATHER_TYPES.length; i++) { r -= W[i]; if (r < 0) return WEATHER_TYPES[i]; }
  return 'sunny'; }
const weather = { type: WEATHER_TYPES.includes(params.get('weather')) ? params.get('weather') : pickWeather(),
  intensity: 0.65, target: 1, timer: 50 + Math.random() * 30, phase2Done: false };
function setWeather(type) { if (WEATHER_TYPES.includes(type)) weather.type = type; }
// 暴雨闪电：照亮场景双闪 + 雷声延迟（距离感）
let lightningT = 3 + Math.random() * 6, flashT = 0;
const lightningLight = new THREE.DirectionalLight(0xdfe8ff, 0);
lightningLight.position.set(30, 80, -40); scene.add(lightningLight);
function strikeLightning() {
  flashT = 0.55;
  audioLog.push({ kind:'lightning', t: performance.now() });
  const delay = 0.4 + Math.random() * 1.3; // 雷声延迟到达
  const strikeStage = G.stage;
  setTimeout(() => { if (G.state !== 'fight' || G.stage !== strikeStage ||
      weather.type !== 'storm' || bossState?.dead ||
      (typeof SET !== 'undefined' && SET.weather === false)) return;
    // 延迟雷声不得落进菜单/结算/暂停/下一关/已切晴或关天气/Boss死亡演出
    audioLog.push({ kind:'thunder', t: performance.now() });
    ensureAudio();
    noiseLayer({ dur:.26, type:'highpass', freq:1600, vol:.68, echo:.4, bus:'ambience', priority:7 }); // 炸雷脆响（环境总线）
    noiseLayer({ dur:1.4, type:'bandpass', freq:820, freqEnd:340, q:.8, vol:.42, echo:.5, bus:'ambience', priority:7 }); // 中频滚雷, 手机扬声器可听
    noiseLayer({ dur:2.2, type:'lowpass', freq:520, freqEnd:90, vol:.7, echo:.6, bus:'ambience', priority:7 }); // 滚雷
    toneLayer(72, 30, 1.8, 'sine', .38, 0, .4, 'ambience');
  }, delay * 1000);
}
function makeWeatherPoints(n, color, size, opacity) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i*3] = (Math.random()-.5) * 90;
    pos[i*3+1] = Math.random() * 32; pos[i*3+2] = (Math.random()-.5) * 90; }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color, size, map: softDotTex, transparent: true, opacity: 0,
    depthWrite: false, sizeAttenuation: true, alphaTest: 0.01 });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  pts.userData.baseOpacity = opacity; scene.add(pts); return pts;
}
const dustPts = makeWeatherPoints(380, 0xc9a878, 0.22, 0.35);
const snowPts = makeWeatherPoints(900, 0xffffff, 0.17, 0.85); // 第四/七关雪粒子（池化，1 draw call）
// 真实雨效（用户2026-12-15：雨太假）：旧版是圆点粒子+点状水花+几乎不可见的湿面。
// 现改为三层斜落雨丝（近细密/中层/远层雾化，风偏+阵风，顶点渐隐尾迹）、
// 环形涟漪实例池（扩散+淡出）+落点水花、程序化水洼 alpha 的湿润反光面、
// 地面雾气片。全部池化：雨丝3 draw call + 涟漪1 + 水花1 + 湿面1 + 雾气6，
// 画质档 particles 系数控制绘制数量，安卓保帧。
function makeRainLayer(count, radius, height, opacity, lenMin, lenMax) {
  const pos = new Float32Array(count * 6), col = new Float32Array(count * 6);
  const seed = new Float32Array(count * 5); // x,y,z,speedMul,len
  for (let i = 0; i < count; i++) {
    const r = radius * Math.sqrt(Math.random()), a = Math.random() * Math.PI * 2;
    seed[i*5] = Math.cos(a) * r; seed[i*5+1] = Math.random() * height;
    seed[i*5+2] = Math.sin(a) * r; seed[i*5+3] = 0.72 + Math.random() * 0.55;
    seed[i*5+4] = lenMin + Math.random() * (lenMax - lenMin);
    col.set([0.82,0.90,0.97, 0.10,0.14,0.18], i*6); // 头亮尾淡
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.LineBasicMaterial({ vertexColors:true, transparent:true,
    opacity:0, depthWrite:false, fog:true });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false; lines.visible = false; lines.renderOrder = 8;
  lines.userData = { count, radius, height, baseOpacity:opacity, seed };
  scene.add(lines); return lines;
}
const rainLayers = [
  makeRainLayer(720, 34, 26, 0.58, 0.8, 1.5),  // 近层：细密短丝
  makeRainLayer(1150, 58, 34, 0.42, 1.1, 1.9),  // 中层
  makeRainLayer(1350, 88, 44, 0.26, 1.4, 2.4),  // 远层：雾中长丝
];
let rainWind = { x:0, z:0 }, rainActiveCount = 0;
function updateRain(dt, active, storm, k, cx, cz) {
  const gust = Math.sin(G.time * 0.63) * 0.55 + Math.sin(G.time * 1.71 + 1.3) * 0.30;
  rainWind.x = (storm ? 6.8 : 2.4) * (1 + gust * (storm ? 0.55 : 0.35));
  rainWind.z = (storm ? 1.9 : 0.8) * (1 + gust * 0.4);
  const vy = storm ? -35 : -25;
  const qFrac = (currentCfg||QUALITY[quality])?.particles ?? 1;
  // 雨天掉帧优化: 近层保留密度, 中/远层减量; 大屏平板再缩放; 自适应降档经 particles 系数先降雨量
  const devF = (innerWidth * innerHeight > 1400000) ? 0.72 : (innerWidth * innerHeight > 900000) ? 0.85 : 1;
  const frac = Math.min(1, qFrac) * devF * (storm ? 1 : 0.46);
  const layerW = [1, 0.78, 0.42];
  rainActiveCount = 0;
  for (let li = 0; li < rainLayers.length; li++) { const layer = rainLayers[li];
    layer.visible = active && k > 0.02;
    if (!layer.visible) continue;
    const u = layer.userData, seed = u.seed;
    const pos = layer.geometry.attributes.position.array;
    const draw = Math.floor(u.count * frac * layerW[li]);
    rainActiveCount += draw;
    layer.geometry.setDrawRange(0, draw * 2);
    layer.material.opacity = u.baseOpacity * k * (storm ? 1 : 0.8);
    const vx = rainWind.x, vz = rainWind.z;
    const inv0 = 1 / Math.hypot(vx, vy, vz);
    if (draw > (u.prevDraw || 0)) for (let i = u.prevDraw || 0; i < draw; i++) { // 新启用雨丝就地重生, 防旧坐标跳入
      const r = u.radius * Math.sqrt(Math.random()), a = Math.random() * Math.PI * 2;
      seed[i*5] = cx + Math.cos(a) * r; seed[i*5+1] = Math.random() * u.height; seed[i*5+2] = cz + Math.sin(a) * r; }
    u.prevDraw = draw;
    for (let i = 0; i < draw; i++) { // 只更新绘制子集(旧版每帧更新全部3220种子)
      let x = seed[i*5], y = seed[i*5+1], z = seed[i*5+2];
      const sm = seed[i*5+3];
      x += vx * sm * dt; y += vy * sm * dt; z += vz * sm * dt;
      // 以玩家为中心环绕回收（池化，不新建）
      if (y < 0) { y = u.height * (0.82 + Math.random() * 0.18);
        const r = u.radius * Math.sqrt(Math.random()), a = Math.random() * Math.PI * 2;
        x = cx + Math.cos(a) * r; z = cz + Math.sin(a) * r; }
      if (x - cx > u.radius) x -= u.radius * 2; if (x - cx < -u.radius) x += u.radius * 2;
      if (z - cz > u.radius) z -= u.radius * 2; if (z - cz < -u.radius) z += u.radius * 2;
      seed[i*5] = x; seed[i*5+1] = y; seed[i*5+2] = z;
      const inv = seed[i*5+4] * (storm ? 1.18 : 0.9) * inv0;
      const o = i * 6;
      pos[o] = x; pos[o+1] = y; pos[o+2] = z;
      pos[o+3] = x - vx * inv; pos[o+4] = y - vy * inv; pos[o+5] = z - vz * inv;
    }
    layer.geometry.attributes.position.needsUpdate = true;
  }
}
// 地面涟漪：实例化圆环池，扩散+淡出；落点水花点同步
const RIPPLE_N = 260;
const rippleFade = new Float32Array(RIPPLE_N);
const rippleGeo = new THREE.RingGeometry(0.455, 0.50, 22);
rippleGeo.setAttribute('aFade', new THREE.InstancedBufferAttribute(rippleFade, 1));
const rippleMat = new THREE.ShaderMaterial({
  transparent:true, depthWrite:false,
  uniforms:{ uColor:{ value:new THREE.Color(0xd9e9f4) }, uOpacity:{ value:0 } },
  vertexShader:`attribute float aFade; varying float vFade;
    void main(){ vFade=aFade;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0); }`,
  fragmentShader:`uniform vec3 uColor; uniform float uOpacity; varying float vFade;
    void main(){ gl_FragColor=vec4(uColor, uOpacity*vFade); }` });
const ripples = new THREE.InstancedMesh(rippleGeo, rippleMat, RIPPLE_N);
ripples.frustumCulled = false; ripples.visible = false; ripples.renderOrder = 3;
scene.add(ripples);
const rippleState = Array.from({ length:RIPPLE_N }, () =>
  ({ x:0, z:0, age:Math.random(), life:0.55 + Math.random() * 0.5, maxR:0.16 + Math.random() * 0.26 }));
const _ripM = new THREE.Matrix4(), _ripQ = new THREE.Quaternion()
  .setFromEuler(new THREE.Euler(-Math.PI/2, 0, 0)), _ripV = new THREE.Vector3(), _ripS = new THREE.Vector3();
const splashPts = makeWeatherPoints(RIPPLE_N, 0xe2eef7, 0.13, 0.55);
let rippleActiveCount = 0;
function respawnRipple(r, cx, cz) {
  const dist = 3 + 33 * Math.pow(Math.random(), 1.6), a = Math.random() * Math.PI * 2; // 近处密远处疏
  r.x = cx + Math.cos(a) * dist; r.z = cz + Math.sin(a) * dist;
  r.age = 0; r.life = 0.5 + Math.random() * 0.55; r.maxR = 0.16 + Math.random() * 0.28;
}
function updateRipples(dt, active, storm, k, cx, cz) {
  ripples.visible = splashPts.visible = active && k > 0.02;
  if (!ripples.visible) { rippleActiveCount = 0; return; }
  const qFrac = Math.min(1, (currentCfg||QUALITY[quality])?.particles ?? 1);
  rippleActiveCount = Math.floor(RIPPLE_N * qFrac * (storm ? 0.8 : 0.42)); // 涟漪池上限下调保帧
  ripples.count = rippleActiveCount;
  rippleMat.uniforms.uOpacity.value = (storm ? 0.30 : 0.22) * k;
  splashPts.material.opacity = 0.55 * k;
  splashPts.geometry.setDrawRange(0, rippleActiveCount);
  const sp = splashPts.geometry.attributes.position.array;
  for (let i = 0; i < rippleActiveCount; i++) {
    const r = rippleState[i]; r.age += dt;
    if (r.age >= r.life) respawnRipple(r, cx, cz);
    const t = r.age / r.life, rad = 0.08 + r.maxR * (1 - Math.pow(1 - t, 2));
    _ripV.set(r.x, 0.055, r.z); _ripS.set(rad * 2, rad * 2, 1);
    _ripM.compose(_ripV, _ripQ, _ripS); ripples.setMatrixAt(i, _ripM);
    const dx = r.x - cx, dz = r.z - cz, distFade = Math.max(0, 1 - Math.hypot(dx, dz) / 42);
    rippleFade[i] = Math.sin(Math.min(1, t) * Math.PI) * distFade;
    sp[i*3] = r.x; sp[i*3+1] = 0.07 + Math.sin(Math.min(1, t * 2.2) * Math.PI) * 0.16;
    sp[i*3+2] = r.z;
  }
  ripples.instanceMatrix.needsUpdate = true;
  rippleGeo.attributes.aFade.needsUpdate = true;
  splashPts.geometry.attributes.position.needsUpdate = true;
}
// 湿润反光：程序化水洼 alpha（斑块状，不是整片塑料膜）+ clearcoat 湿膜
const wetAlphaTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0,0,512,512);
  for (let i = 0; i < 72; i++) { const x = Math.random()*512, y = Math.random()*512,
      rx = 10 + Math.random()*34, ry = rx * (0.35 + Math.random()*0.4);
    const gr = g.createRadialGradient(x,y,0,x,y,rx);
    const a = 0.18 + Math.random()*0.5;
    gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.save(); g.translate(x,y); g.scale(1, ry/rx); g.translate(-x,-y);
    g.fillStyle = gr; g.beginPath(); g.arc(x,y,rx,0,7); g.fill(); g.restore(); }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(6,6); return tex; })();
const wetSheen = new THREE.Mesh(new THREE.PlaneGeometry(120, 120),
  new THREE.MeshStandardMaterial({ color:0x39424a, roughness:0.18, metalness:0.12, // 标准材质代clearcoat物理材质, 雨天保帧
    transparent:true, opacity:0,
    alphaMap:wetAlphaTex, depthWrite:false, envMapIntensity:0.85, polygonOffset:true, polygonOffsetFactor:-4 }));
wetSheen.rotation.x = -Math.PI/2; wetSheen.position.y = 0.14; // 高于地面贴花层，防共面闪烁
wetSheen.receiveShadow = true; wetSheen.renderOrder = 2; scene.add(wetSheen);
// 地面雾气片（雨天水汽，6 个软精灵环绕玩家回收）
const mistSprites = [];
for (let i = 0; i < 4; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({
    map:softDotTex, color:0xc4d2da, transparent:true, opacity:0, depthWrite:false, fog:true }));
  m.scale.set(34 + i * 5, 7 + i, 1); m.position.y = 2.2 + i * 0.7;
  m.userData = { a:i / 4 * Math.PI * 2, r:26 + i * 8, sp:0.008 + i * 0.002 };
  m.renderOrder = 7; scene.add(m); mistSprites.push(m); }
let weatherAudio = null; // {rainGain, windGain} 在 ensureAudio 里建
const _wCol = new THREE.Color(), _wCol2 = new THREE.Color(), _wCol3 = new THREE.Color(); // 天气每帧颜色复用,零分配
const FOG_CFG = { sunny:[62,225,0xcfe0ec], overcast:[46,170,0xb4bfc6], drizzle:[32,125,0x99a8b2],
  storm:[26,108,0x7d8b96], fog:[16,80,0xc0c8c6], dust:[30,120,0xcdb184] };
function updateWeather(dt) {
  // 非战斗覆盖层(菜单/选难度/介绍/暂停/结算/加载外)天气不可见: 只归零
  // 环境音一次+隐藏粒子即返回, 不逐帧跑天空/云/雾/雨雪全量更新(菜单
  // 172us/帧纯浪费, 暂停暴雨还逐帧重算雨丝并上传几何)。进战斗首帧
  // weatherSnap 直接到位, 冻结期间的渐变不可见。联机商店 state=fight
  // 不在此列(共享世界继续), 建关中 buildingStage 同样全量。
  if (!buildingStage && G.state !== 'fight') {
    if (weatherAudio && AC && !updateWeather._audZero) {
      updateWeather._audZero = true;
      for (const gn of [weatherAudio.rainGain.gain, weatherAudio.patterGain.gain, weatherAudio.windGain.gain]) {
        gn.cancelScheduledValues(AC.currentTime); gn.setValueAtTime(0, AC.currentTime); } }
    for (const l of rainLayers) l.visible = false;
    ripples.visible = splashPts.visible = snowPts.visible = dustPts.visible = false;
    wetSheen.material.opacity = 0;
    for (const m of mistSprites) m.material.opacity = 0;
    rainActiveCount = 0; rippleActiveCount = 0;
    return; }
  updateWeather._audZero = false;
  const on = typeof SET === 'undefined' || SET.weather !== false;
  // 毒天气值自愈: 非法 type 此前 FOG_CFG[ty] undefined 每帧抛错;
  // intensity/target NaN 此前雨永久死且 rainT NaN 让 setTargetAtTime 每帧抛错
  if (!WEATHER_TYPES.includes(weather.type)) weather.type = 'sunny';
  weather.target = Number.isFinite(weather.target)
    ? Math.min(1, Math.max(0, weather.target)) : 1;
  weather.intensity = Number.isFinite(weather.intensity)
    ? Math.min(1, Math.max(0, weather.intensity)) : (on ? weather.target : 0);
  // 一次一种天气：进入时随机抽取，全程不变（不按时轮换）
  const snap = weatherSnap; // 进战斗首帧天空/太阳/云/光照全部直接到位
  const lk6 = snap ? 1 : Math.min(1, dt * .6);
  weather.intensity += ((on ? weather.target : 0) - weather.intensity) * (snap ? 1 : Math.min(1, dt * 1.4));
  const k = weather.intensity, ty = weather.type;
  const fogCfg = FOG_CFG[ty]; // 雨天雾色深灰, 远景不再洗白成晴天
  const fogK = (typeof G !== 'undefined') ? ({2:0.78,3:0.5,5:0.82,7:0.8}[G.stage] ?? 1) : 1; // 沼泽迷雾最浓/都市烟雾/废墟尘
  scene.fog.near += ((on ? fogCfg[0]*fogK : 52*fogK) - scene.fog.near) * lk6;
  scene.fog.far += ((on ? fogCfg[1]*fogK : 185*fogK) - scene.fog.far) * lk6;
  const fogCol = (typeof G !== 'undefined' && G.stage === 7 && on)
    ? { sunny:0xaec6d4, overcast:0x9db0be, drizzle:0x90a7b8, storm:0x7a8fa0, fog:0xa8babf, dust:0xafc0c8 }[ty] // 暴风雪灰蓝阴沉
    : (typeof G !== 'undefined' && G.stage === 6 && on)
    ? { sunny:0xe8d2ae, overcast:0xcdb696, drizzle:0xdcbc86, storm:0xba905a, fog:0xcfbc9a, dust:0xc8a068 }[ty] // 沙尘暴暖褐阴沉
    : (typeof G !== 'undefined' && G.stage === 2 && on)
    ? { sunny:0xb3a58c, overcast:0x968b78, drizzle:0x71685c, storm:0x595148, fog:0x9e9484, dust:0xa6936e }[ty]
    : (typeof G !== 'undefined' && G.stage === 1 && on)
    ? { sunny:0xbfb096, overcast:0xa29880, drizzle:0x776f60, storm:0x605a50, fog:0xa89c84, dust:0xb19a72 }[ty]
    : (typeof G !== 'undefined' && G.stage === 5 && on)
    ? { sunny:0xa8a184, overcast:0x8f8a72, drizzle:0x6c6854, storm:0x555242, fog:0x9a957c, dust:0xa49268 }[ty]
    : (typeof G !== 'undefined' && G.stage === 4 && on)
    ? { sunny:0x9db2c0, overcast:0x8ea1ae, drizzle:0x8498a8, storm:0x6c7e8c, fog:0x98a8b0, dust:0x9fb0ba }[ty]
    : (typeof G !== 'undefined' && G.stage === 3 && on)
    ? { sunny:0x8a9c84, overcast:0x76866f, drizzle:0x5a6a55, storm:0x495846, fog:0x7c8c74, dust:0x8e8468 }[ty] : (on ? fogCfg[2] : 0xc7d6e2);
  scene.fog.color.lerp(_wCol.set(fogCol), lk6);
  // 晴天要有太阳光影（用户2026-12-15）：晴天不受各关阴沉系数压暗，明亮+强投影；
  // 太阳本体/光晕随天气显隐，云层晴天变薄。
  const sunny = on && ty === 'sunny';
  // 雨天阴沉但战斗清楚(2205太暗用户反馈回调一档): 暴雨太阳光约晴天1/4, 仍无太阳/硬阴影感
  sun.intensity += (((!on ? 3.4 : sunny ? 4.4 : ty === 'storm' ? 1.15 : ty === 'drizzle' ? 1.45 : ty === 'overcast' ? 1.85 : ty === 'fog' ? 1.35 : 2.05) * (sunny || !on ? Math.max(sunK, 1.05) : sunK)) - sun.intensity)
    * lk6;
  hemi.intensity += (((sunny || !on) ? 1.05 : ty === 'storm' ? 0.9 : ty === 'drizzle' ? 0.92 : ty === 'overcast' ? 0.86 : ty === 'fog' ? 0.82 : 0.88) - hemi.intensity) * lk6;
  rim.intensity += (((sunny || !on) ? 1.25 : ty === 'storm' ? 0.5 : ty === 'drizzle' ? 0.62 : ty === 'overcast' ? 0.75 : ty === 'fog' ? 0.65 : 0.9) - rim.intensity) * lk6;
  renderer.toneMappingExposure += (((sunny || !on) ? 1.04 : ty === 'storm' ? 1.0 : ty === 'drizzle' ? 1.0 : ty === 'overcast' ? 1.0 : ty === 'fog' ? 0.98 : 1.0) - renderer.toneMappingExposure) * lk6;
  { // 天空与天气一致: 向天气目标色大幅混合(2115乘系数压暗不够, 暴雨天空仍111 vs 晴127)
    // 暴雨深灰蓝乌云天/小雨中等阴沉/阴天灰/大雾pale灰/沙尘暖黄灰/暴风雪灰蓝/沙尘暴暖褐
    const stg = typeof G !== 'undefined' ? G.stage : 1;
    const snowStg = stg === 4 || stg === 7, scorch = stg === 6;
    const tgt = !on || sunny ? null : scorch
      ? { overcast:[0xe8dabE,.9], drizzle:[0xf4daaa,.82], storm:[0xd4b07c,.95], fog:[0xeee0c2,.92], dust:[0xdfc08c,.93] }[ty]
      : snowStg
      ? { overcast:[0xd4dee4,.92], drizzle:[0xdce8f0,.9], storm:[0xbccdd8,.96], fog:[0xecf2f2,.93], dust:[0xe2ecf0,.92] }[ty]
      : { overcast:[0xd2dade,.92], drizzle:[0xbfccd4,.95], storm:[0x9fadb8,.97], fog:[0xe6eae4,.93], dust:[0xe2c8a0,.92] }[ty];
    const _c = _wCol2.set(atmSky), _b = _wCol3.set(atmBg);
    if (tgt) { _c.lerp(_wCol.set(tgt[0]), tgt[1]); _b.lerp(_wCol.set(tgt[0]).multiplyScalar(0.8), tgt[1]); }
    // 雨天换灰色乌云天空贴图: 晴天蓝天贴图乘灰色仍是饱和蓝(像黄昏), 灰贴图才是阴天
    if (sky.material.map) {
      if (!window.__skyTexSunny) window.__skyTexSunny = sky.material.map;
      if (!window.__skyTexGrey) { const c = document.createElement('canvas'); c.width = 512; c.height = 256;
        const x = c.getContext('2d'); const gr = x.createLinearGradient(0, 0, 0, 256);
        gr.addColorStop(0, '#aeb6bc'); gr.addColorStop(0.55, '#c6ccd0'); gr.addColorStop(1, '#dde1e2');
        x.fillStyle = gr; x.fillRect(0, 0, 512, 256);
        for (let i = 0; i < 260; i++) { const cx = Math.random() * 512, cy = Math.random() * 170,
            r = 18 + Math.random() * 55, dark = Math.random() < 0.62;
          const g2 = x.createRadialGradient(cx, cy, 0, cx, cy, r);
          g2.addColorStop(0, dark ? 'rgba(52,60,68,0.34)' : 'rgba(205,212,216,0.26)');
          g2.addColorStop(1, 'rgba(120,128,136,0)'); x.fillStyle = g2;
          x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
        t.wrapS = THREE.RepeatWrapping; window.__skyTexGrey = t; }
      const wantMap = tgt ? window.__skyTexGrey : window.__skyTexSunny;
      if (sky.material.map !== wantMap) { sky.material.map = wantMap; sky.material.needsUpdate = true; } }
    sky.material.color.lerp(_c, snap ? 1 : Math.min(1, dt * 2.2));
    scene.background.lerp(_b, snap ? 1 : Math.min(1, dt * 2.2));
    // 天光/阳光颜色同步转冷灰, 雨天不再暖晴光
    const cold = !on || sunny ? null : scorch ? [0xc09c6c,.6]
      : ty === 'storm' ? [0x72808c,.82] : ty === 'drizzle' ? [0x7e8a94,.72]
      : ty === 'overcast' ? [0x909aa2,.55] : ty === 'fog' ? [0x9ca49e,.6] : [0xac9674,.55];
    const _h = _wCol2.set(atmHemi), _s = _wCol3.set(atmSun);
    if (cold) { _h.lerp(_wCol.set(cold[0]), cold[1]); _s.lerp(_wCol.set(0x9fb2c4), cold[1] * 0.85); }
    hemi.color.lerp(_h, snap ? 1 : Math.min(1, dt * 2));
    sun.color.lerp(_s, snap ? 1 : Math.min(1, dt * 2)); }
  if (window.__sunCore) { const vis = !on || sunny ? 1 : ty === 'overcast' ? 0.12 : ty === 'dust' ? 0.3 : 0; // 雨/雾天无太阳
    window.__sunCore.material.opacity += (0.98 * vis - window.__sunCore.material.opacity) * (snap ? 1 : Math.min(1, dt * 2.5));
    window.__sunCore.visible = window.__sunHalo.visible = vis > 0 || window.__sunCore.material.opacity > 0.02; // 雨天太阳彻底隐藏
    window.__sunHalo.material.opacity += (0.35 * vis - window.__sunHalo.material.opacity) * (snap ? 1 : Math.min(1, dt * 2.5)); }
  if (window.__clouds) { const cloudCol = !on || sunny ? 0xc9ced4 : ty === 'storm' ? 0x3c454f
      : ty === 'drizzle' ? 0x545e68 : ty === 'overcast' ? 0x727c86 : ty === 'fog' ? 0x9ba29e : 0x9c8460;
    const cloudOp = !on || sunny ? 0.38 : ty === 'storm' ? 1.7 : ty === 'drizzle' ? 1.4
      : ty === 'overcast' ? 1.15 : ty === 'fog' ? 0.85 : 0.95; // 暴雨乌云深灰厚重覆盖
    const cloudScale = !on || sunny ? 1 : ty === 'storm' ? 1.55 : ty === 'drizzle' ? 1.32 : ty === 'overcast' ? 1.18 : 1.05;
    for (const c of window.__clouds) {
      if (!c.userData.baseScale) c.userData.baseScale = [c.scale.x, c.scale.y];
      const bs = c.userData.baseScale, lk = snap ? 1 : Math.min(1, dt * 1.5);
      c.scale.x += (bs[0] * cloudScale - c.scale.x) * lk;
      c.scale.y += (bs[1] * (1 + (cloudScale - 1) * 0.7) - c.scale.y) * lk;
      c.material.opacity += ((Math.min(0.98, c.userData.baseOp * cloudOp)) - c.material.opacity) * (snap ? 1 : lk6);
      c.material.color.lerp(_wCol.set(cloudCol).multiplyScalar(c.userData.tone ?? 1), snap ? 1 : Math.min(1, dt * 2)); } }
  if (window.__birds) for (const b of window.__birds) b.visible = !on || sunny || ty === 'overcast' || ty === 'dust'; // 雨雾天无鸟
  scene.environmentIntensity += (((!on || sunny) ? 0.58 : ty === 'storm' ? 0.4 : ty === 'drizzle' ? 0.44 : ty === 'overcast' ? 0.48 : ty === 'fog' ? 0.44 : 0.5)
    - scene.environmentIntensity) * lk6; // 雨天环境反射同步减弱(2115雨天反而更高)
  if (on && ty === 'storm' && G.stage !== 4 && G.stage !== 6 && G.stage !== 7 && G.state === 'fight' && !bossState?.dead) { lightningT -= dt; // 暴风雪/沙尘暴无闪电, Boss死亡演出不劈
    if (lightningT <= 0) { lightningT = 4 + Math.random() * 8; strikeLightning(); } }
  if (flashT > 0 && dt > 0) { flashT -= dt; // dt=0 单机暂停: 闪光冻结不重算包络跳变
    // 平滑双脉冲包络: 只变亮后平滑恢复, 不改曝光/无全屏遮挡, 绝不黑屏(用户2026-12-15疑似闪电黑屏)
    const p = Math.min(1, Math.max(0, 1 - flashT / 0.55));
    const env = Math.exp(-Math.pow((p - 0.12) / 0.09, 2)) + 0.75 * Math.exp(-Math.pow((p - 0.4) / 0.14, 2));
    lightningLight.intensity = 4.6 * env * (1 - p * 0.35);
  } else if (flashT <= 0) lightningLight.intensity = 0;
  const cx = G.pos.x, cz = G.pos.z;
  const drift = (pts, vy, vx, vz, active) => {
    pts.visible = active && k > 0.02;
    pts.material.opacity = pts.userData.baseOpacity * k;
    if (!pts.visible) return;
    // 雪/尘(花粉)与雨丝/涟漪同口径: particles 系数控制绘制数 (极高封顶 1, 池按高档 sizing)
    const qFrac = Math.min(1, (currentCfg||QUALITY[quality])?.particles ?? 1);
    pts.geometry.setDrawRange(0,
      Math.floor(pts.geometry.attributes.position.count * qFrac));
    const a = pts.geometry.attributes.position.array;
    const drawN = pts.geometry.drawRange.count; // 未绘制子集不逐帧更新(低档雪900只画405)
    for (let i = 0; i < drawN * 3; i += 3) {
      a[i] += vx * dt; a[i+1] += vy * dt; a[i+2] += vz * dt;
      if (a[i+1] < 0) a[i+1] = 30;
      if (a[i] - cx > 45) a[i] -= 90; if (a[i] - cx < -45) a[i] += 90;
      if (a[i+2] - cz > 45) a[i+2] -= 90; if (a[i+2] - cz < -45) a[i+2] += 90;
    }
    pts.geometry.attributes.position.needsUpdate = true;
  };
  const isSnowStage = typeof G !== 'undefined' && (G.stage === 4 || G.stage === 7);
  const isScorchStage = typeof G !== 'undefined' && G.stage === 6; // 焦土：热浪/沙尘暴代替雨
  const inWx = G.state === 'fight' || (G.state === 'pause' && !settingsFromMenu) || buildingStage; // 菜单设置借 pause 态: 不复活雨雪尘粒子 // 菜单/选难度/结算/退标题天气粒子不残留(环境音同口径); 建关中算战斗表现期, 揭屏首帧雨雪/fx微粒已在
  const rainActive = on && inWx && !isSnowStage && !isScorchStage && (ty === 'drizzle' || ty === 'storm');
  { const fxKey = (on && inWx) + '|' + ty + '|' + G.stage; // fx 环境微粒随天气开关/状态/种类同步(此前只进关设一次, 关天气/退标题仍飘)
    if (fxDetail && (updateWeather._fxKey !== fxKey || updateWeather._fxObj !== fxDetail)) {
      updateWeather._fxKey = fxKey; updateWeather._fxObj = fxDetail;
      fxDetail.setAmbient({ weather:ty, enabled:on && inWx }); } }
  updateRain(dt, rainActive, ty === 'storm', k, cx, cz);
  // 第四关：小雪慢飘 / 暴风雪斜吹（雪花横移+下坠，池化守帧率）
  drift(snowPts, ty === 'storm' ? -13 : -4.5, ty === 'storm' ? 11 : 2.2, 1.6,
    on && inWx && isSnowStage && (ty === 'drizzle' || ty === 'storm'));
  dustPts.material.color.set(isSnowStage ? 0xe8f2f8 : isScorchStage ? 0xe0aa6a : (typeof G !== 'undefined' && G.stage === 5) ? 0xf2dc9a : 0xc9a878); // 雪原吹雪尘/焦土沙尘热浪/蜂蜜城花粉飞絮
  updateRipples(dt, rainActive, ty === 'storm', k, cx, cz);
  if (!inWx) wetSheen.material.opacity = 0; // 菜单/结算/菜单设置不残留湿面(暂停dt=0淡出不动)
  else wetSheen.material.opacity += ((rainActive ? (ty === 'storm' ? 0.20 : 0.13) * k : 0)
    - wetSheen.material.opacity) * Math.min(1, dt * .8);
  wetSheen.position.x = Math.round(cx / 25) * 25; // 按水洼贴图周期吸附，防游动
  wetSheen.position.z = Math.round(cz / 25) * 25;
  for (const m of mistSprites) { const u = m.userData; u.a += u.sp * dt * (ty === 'storm' ? 2.2 : 1);
    m.position.x = cx + Math.cos(u.a) * u.r; m.position.z = cz + Math.sin(u.a) * u.r;
    if (!inWx) m.material.opacity = 0;
    else m.material.opacity += ((rainActive ? (ty === 'storm' ? 0.11 : 0.07) * k : 0)
      - m.material.opacity) * Math.min(1, dt * .8); }
  drift(dustPts, isScorchStage && ty === 'drizzle' ? 1.6 : -0.7, isScorchStage && ty === 'storm' ? 13 : 7.5, 2.4, on && inWx && (ty === 'dust' || ty === 'overcast' || (isScorchStage && (ty === 'drizzle' || ty === 'storm' || ty === 'sunny')) || (typeof G !== 'undefined' && G.stage === 5 && ty === 'sunny'))); // 焦土热浪上升尘/沙尘暴/烈日浮尘，蜂蜜城晴空飞絮
  if (weatherAudio && AC) {
    const amb = (typeof SET === 'undefined' ? 0.35 : (SET.ambVol ?? 0.35));
    const inFight = G.state === 'fight';
    const rainT = (inFight && on && G.stage !== 4 && G.stage !== 6 && G.stage !== 7 && (ty === 'drizzle' || ty === 'storm')) ? (ty === 'storm' ? 0.11 : 0.055) * k : 0; // 雨声走环境总线；雪原/焦土无雨声
    const windT = (inFight && on) ? (ty === 'storm' ? (G.stage === 4 || G.stage === 6 || G.stage === 7 ? 0.22 : 0.16) : ty === 'dust' ? 0.13 : (G.stage === 6 && ty === 'drizzle') ? 0.09 : ty === 'overcast' ? 0.05 : 0.03) * k : 0; // 暴风雪/沙尘暴风声，热浪低鸣
    if (!inFight) { // 建关中: 环境音归零一次, 不逐帧 cancel
      if (!updateWeather._audZero) { updateWeather._audZero = true;
        for (const gn of [weatherAudio.rainGain.gain, weatherAudio.patterGain.gain, weatherAudio.windGain.gain]) {
          gn.cancelScheduledValues(AC.currentTime); gn.setValueAtTime(0, AC.currentTime); } } }
    else if (updateWeather._lastRainT === undefined ||
        Math.abs(rainT - updateWeather._lastRainT) > 0.0015 ||
        Math.abs(windT - updateWeather._lastWindT) > 0.0015) {
      // 目标增益稳态不变时不逐帧 setTargetAtTime(音频参数 churn)
      updateWeather._lastRainT = rainT; updateWeather._lastWindT = windT;
      weatherAudio.rainGain.gain.setTargetAtTime(rainT, AC.currentTime, 0.8);
      weatherAudio.patterGain.gain.setTargetAtTime(rainT * 0.32, AC.currentTime, 0.8);
      weatherAudio.windGain.gain.setTargetAtTime(windT, AC.currentTime, 0.8); }
  }
  sun.shadow.intensity += (((!on||sunny)?0.74:ty==='storm'?0.45:ty==='drizzle'?0.55:0.62)-sun.shadow.intensity)*lk6; // 雨天阴影更淡不死黑
  weatherSnap = false;
}

// ---------------- audio (layered synth, no files) ----------------
// 每把枪按现实听感分层：瞬态爆裂(crack) + 枪身轰鸣(body) + 低频冲击(sub)
// + 机械动作(click) + 环境回声(echo)。Boss 脚步=低频震地+地面摩擦+碎石；
// 技能释放无声，只有落地冲击(boom+碎石+余震)。
let AC = null, volume = 0.8, masterBus = null, echoSend = null, echoWet = null, noiseBuf = null;
let audioMgr = null, bossAudio = null, audioBus = 'sfx', bossBreathT = 0, bossMoveT = 0, audioOccT = 0, bossOcclusion = 0;
function getBossAudio() { if (!bossAudio) { bossAudio = createBossAudio(getAudio(), { spatial: (typeof SET==='undefined' || SET.spatialAudio !== false) }); syncBossAudioSettings(); } return bossAudio; }
function syncBossAudioSettings() { if (typeof SET==='undefined') return;
  // 空间/子音量同时管采样层与合成层(原只管采样, 合成吼/近战滑杆拉到底仍响)
  getAudio().setSpatial(SET.spatialAudio !== false);
  getAudio().setBossSubVolumes({ voice: SET.bossVoiceVol ?? 1, attack: SET.bossAttackVol ?? 1 });
  if (!bossAudio) return;
  bossAudio.setSpatial(SET.spatialAudio !== false);
  bossAudio.setSubVolumes({ voice: SET.bossVoiceVol ?? 1, attack: SET.bossAttackVol ?? 1 }); }
function getAudio() { // 统一音频管理器（独立总线/空间/音乐/环境，程序化合成零文件）
  if (!audioMgr) {
    const s = (typeof SET !== 'undefined') ? SET : {};
    audioMgr = createAudioManager({ storageKey:'tyrant_mf_audio', maxVoices:40,
      defaults:{ master:Math.min(1, s.vol ?? 0.8), music:s.musicVol ?? 0.5, sfx:s.sfxVol ?? 0.9,
        ambience:s.ambVol ?? 0.7, boss:s.bossVol ?? 0.9, muted:!!s.muted,
        musicOn:s.music !== false, sfxOn:s.sfx !== false } });
  }
  return audioMgr;
}
function syncAudioVolumes() { if (typeof SET === 'undefined') return;
  getAudio().setVolumes({ master:Math.min(1, SET.vol), music:SET.musicVol ?? 0.5,
    sfx:SET.sfxVol ?? 0.9, ambience:SET.ambVol ?? 0.7, boss:SET.bossVol ?? 0.9,
    muted:!!SET.muted, musicOn:SET.music !== false, sfxOn:SET.sfx !== false }); }
const _bossPos3 = { x:0, y:3.2, z:0 };
const bossPos3 = () => { if (!bossState) return null;
  _bossPos3.x = bossState.pos.x; _bossPos3.z = bossState.pos.z; return _bossPos3; }; // 音频层同步读坐标不保留
const audioLog = []; // probe: {kind, t}
const _logPush = audioLog.push.bind(audioLog);
audioLog.push = (...a) => { const r = _logPush(...a); if (audioLog.length > 400) audioLog.splice(0, audioLog.length - 400); return r; };
function ensureAudio() { // 必须在用户手势内首次调用（开始按钮/任意点按已绑定）
  const mgr = getAudio(); AC = mgr.ensure();
  if (AC && !ensureAudio._unlocked) { ensureAudio._unlocked = true; // iOS 解锁：手势内播静音缓冲
    try { const b = AC.createBuffer(1, 1, 22050), s = AC.createBufferSource();
      s.buffer = b; s.connect(AC.destination); s.start(0); } catch {} }
  if (AC && !weatherAudio) { // 天气循环（雨/落点/风）接环境总线，菜单增益归零规则不变
    const n = AC.sampleRate * 2; noiseBuf = AC.createBuffer(1, n, AC.sampleRate);
    const d = noiseBuf.getChannelData(0); let last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1;
      last = last * 0.55 + w * 0.45; d[i] = w * 0.92 + last * 0.35; }
    const mkLoop = (type, freq, q) => { const s = AC.createBufferSource();
      s.buffer = noiseBuf; s.loop = true;
      const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const gn = AC.createGain(); gn.gain.value = 0;
      s.connect(f).connect(gn).connect(mgr.buses.ambience); s.start(); return { g:gn, f }; };
    const rain = mkLoop('highpass', 1500, 0.45), patter = mkLoop('bandpass', 3400, 0.8), wind = mkLoop('lowpass', 420, 0.8);
    const lfo = AC.createOscillator(), lfoG = AC.createGain();
    lfo.frequency.value = 0.13; lfoG.gain.value = 170;
    lfo.connect(lfoG).connect(wind.f.frequency); lfo.start();
    weatherAudio = { rainGain: rain.g, patterGain: patter.g, windGain: wind.g };
    mgr.attachThreeListener(THREE, camera); // AudioListener 跟随相机
  }
  return AC;
}
addEventListener('pointerdown', ensureAudio, { passive:true });
addEventListener('touchend', ensureAudio, { passive:true });
addEventListener('click', ensureAudio);
addEventListener('keydown', ensureAudio);
function noiseLayer(o = {}) { // 兼容旧调用，路由到管理器总线/空间/并发
  if (!ensureAudio()) return;
  getAudio().voiceNoise({ ...o, bus:o.bus || audioBus, priority:o.priority ?? 5,
    pos:o.pos || null, occlusion:o.occlusion ?? (String(o.bus || audioBus).startsWith('boss') ? bossOcclusion : 0) });
}
function toneLayer(f0, f1, dur, type='sine', vol=0.2, delay=0, echo=0, bus=null, pos=null) {
  if (!ensureAudio()) return;
  getAudio().voiceTone(f0, f1, dur, type, vol, delay, echo, bus || audioBus, pos, 5,
    { occlusion:String(bus || audioBus).startsWith('boss') ? bossOcclusion : 0, harmonic: f0 < 160 ? 0.7 : 0 });
}
function toneLayerPos(pos, f0, f1, dur, type='sine', vol=0.2, delay=0, echo=0) {
  toneLayer(f0, f1, dur, type, vol, delay, echo, 'bossAttack', pos); }
function beep(f0, f1, dur, type='square', vol=0.12) {
  ensureAudio(); toneLayer(f0, f1, dur, type, vol);
}
function noiseBurst(dur, freq, vol, kind) {
  audioLog.push({ kind, t: performance.now() });
  ensureAudio();
  noiseLayer({ dur, type:'lowpass', freq, freqEnd:Math.max(freq * 0.4, 60), vol });
}
// ---- 五把枪各自的现实特色 ----
function isIndoor() { // 靠近大建筑/屠宰场内侧=室内混响，空旷院子=室外开阔
  if (G.pos.z < -50 && Math.abs(G.pos.x) < 30) return true;
  return !!(stage?.colliders?.some(c => !c.bossOnly && Math.max(c.hw||0, c.hd||0) > 6
    && Math.abs(G.pos.x - c.x) < (c.hw||0) + 7 && Math.abs(G.pos.z - c.z) < (c.hd||0) + 7)); }
function gunSound(w) {
  const indoor = isIndoor();
  audioLog.push({ kind:'gun-' + w + (indoor ? '-indoor' : '-outdoor'), t: performance.now() });
  ensureAudio(); if (!AC) return { flashScale:1 };
  getAudio().setReverbMode(indoor ? 'indoor' : 'outdoor'); // 室内外不同混响
  return getAudio().gun(w, { indoor, attachment:G.muzzleAttachment || 'none' });
}
function boomSound(vol = 1, pos = null) {
  audioLog.push({ kind:'boom', t: performance.now() });
  ensureAudio(); if (!AC) return;
  getAudio().explosion(pos, vol); getAudio().debris(pos);
}
function skillImpactSound(x, z, scale = 1, kind = 'slam', tag = '') { const _sp = { x, y:1.2, z }; // 落点单层主体+专属层, 不再叠groundSlam五路压枪声
  audioLog.push({ kind:'skill-impact-' + kind + (tag ? '-' + tag : ''), t: performance.now() });
  ensureAudio();
  const dist = Math.hypot(G.pos.x - x, G.pos.z - z);
  const vol = clamp(1.25 - dist / 110, 0.3, 1) * scale;
  noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.07, type:'highpass', freq:2200, vol:.55 * vol, echo:.3 }); // 落地脆裂瞬态
  noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.6, type:'lowpass', freq:1250, freqEnd:170, vol:.85 * vol, echo:.45 });
  noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.34, type:'bandpass', freq:680, freqEnd:320, q:1.0, vol:.5 * vol, echo:.35 }); // 地裂中频主体, 手机扬声器可听
  toneLayerPos(_sp, 64, 26, .6, 'sine', .44 * vol, 0, .3);
  noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.18, type:'bandpass', freq:1700, freqEnd:600, q:.9, vol:.38 * vol }); // 地面开裂
  for (let i = 0; i < 3; i++)
    noiseLayer({ pos:_sp, priority:6, bus:'bossAttack', dur:.05, type:'bandpass', freq:1200 + Math.random() * 2400, q:2.2,
      vol:.09 * vol, delay:.1 + Math.random() * .5, pan:Math.random() * 1.4 - .7 }); // 碎石
  noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.7, type:'lowpass', freq:420, freqEnd:120, vol:.28 * vol, delay:.08 }); // 余震
  // 每招落地专属声（释放无声，砸到才响）：砸地/腊肠油爆/环裂/召唤落地
  if (kind === 'sausage') { // 油脂爆燃：滋滋油爆+火球呼啸
    noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.55, type:'bandpass', freq:2600, freqEnd:900, q:.7, vol:.5 * vol, echo:.3 });
    for (let i = 0; i < 4; i++) noiseLayer({ pos:_sp, priority:6, bus:'bossAttack', dur:.05, type:'highpass', freq:3400,
      vol:.16 * vol, delay:.05 + Math.random() * .45, pan:Math.random() * 1.2 - .6 }); // 油星噼啪
    toneLayerPos(_sp, 320, 90, .4, 'sawtooth', .18 * vol);
  } else if (kind === 'ring') { // 地面环裂：石板崩裂+裂纹蔓延
    for (let i = 0; i < 4; i++) noiseLayer({ pos:_sp, priority:6, bus:'bossAttack', dur:.09, type:'bandpass',
      freq:1500 - i * 170, freqEnd:500, q:1.6, vol:.3 * vol, delay:i * .09,
      pan:Math.sin(i * 1.05) * .8 });
    toneLayerPos(_sp, 180, 60, .5, 'triangle', .3 * vol);
  } else if (kind === 'steam' || kind === 'steamring') { // 蒸汽喷发：高压嘶鸣+锅炉闷响
    noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.7, type:'highpass', freq:3200, freqEnd:1400, vol:.55 * vol, echo:.3 });
    noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.5, type:'bandpass', freq:1800, freqEnd:700, q:.8, vol:.5 * vol });
    toneLayerPos(_sp, 210, 70, .5, 'triangle', .35 * vol, 0, .3);
  } else if (kind === 'coffee') { // 咖啡锅炉弹：蒸汽爆裂+滚烫咖啡泼洒+铜罐碎片
    noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.6, type:'highpass', freq:3600, freqEnd:1500, vol:.6 * vol, echo:.3 });
    noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.45, type:'bandpass', freq:1100, freqEnd:420, q:.9, vol:.55 * vol });
    for (let i = 0; i < 4; i++) noiseLayer({ pos:_sp, priority:6, bus:'bossAttack', dur:.05, type:'bandpass',
      freq:2200 + Math.random() * 1800, q:2.4, vol:.14 * vol,
      delay:.06 + Math.random() * .35, pan:Math.random() * 1.2 - .6 });
    toneLayerPos(_sp, 150, 55, .45, 'sine', .45 * vol);
  } else if (kind === 'venom' || kind === 'poison' || kind === 'poisonring') { // 毒液落地：泼溅+滋滋腐蚀+冒泡
    noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.5, type:'bandpass', freq:900, freqEnd:320, q:.8, vol:.6 * vol, echo:.3 });
    noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.7, type:'highpass', freq:2800, freqEnd:1500, vol:.4 * vol, echo:.25 }); // 腐蚀滋滋
    for (let i = 0; i < 5; i++) toneLayerPos(_sp, 300 + Math.random() * 500, 140,
      .14, 'sine', .22 * vol, i * .07 + Math.random() * .04); // 毒泡破裂
    toneLayerPos(_sp, 120, 45, .5, 'sine', .45 * vol, 0, .25);
  } else if (kind === 'ice' || kind === 'frost' || kind === 'icering') { // 冰锥/雪崩落地：冰裂脆响+雪尘闷响+碎冰叮铃
    noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.5, type:'highpass', freq:3800, freqEnd:1600, vol:.6 * vol, echo:.35 });
    noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.55, type:'lowpass', freq:700, freqEnd:180, vol:.55 * vol }); // 雪尘
    for (let i = 0; i < 5; i++) toneLayerPos(_sp, 2400 + Math.random() * 2400, 1500,
      .16, 'sine', .16 * vol, i * .06 + Math.random() * .04, .3); // 碎冰
    toneLayerPos(_sp, 190, 60, .5, 'triangle', .32 * vol, 0, .25);
  } else if (kind === 'honey' || kind === 'honeyring') { // 蜜罐落地：陶罐碎裂+蜂蜜黏稠泼溅+蜂群嗡鸣
    noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.4, type:'bandpass', freq:1500, freqEnd:500, q:1.4, vol:.55 * vol, echo:.3 }); // 陶罐碎裂
    for (let i = 0; i < 4; i++) noiseLayer({ pos:_sp, priority:6, bus:'bossAttack', dur:.06, type:'bandpass',
      freq:2000 + Math.random() * 2000, q:2.6, vol:.15 * vol,
      delay:.05 + Math.random() * .3, pan:Math.random() * 1.2 - .6 }); // 陶片
    noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.65, type:'lowpass', freq:520, freqEnd:160, vol:.6 * vol }); // 蜂蜜黏稠泼溅
    for (let i = 0; i < 3; i++) toneLayerPos(_sp, 165 + i * 28, 140 + i * 22, .5, 'sawtooth', .13 * vol, i * .05, .25); // 蜂群嗡鸣
    toneLayerPos(_sp, 110, 45, .5, 'sine', .45 * vol, 0, .25);
  } else if (kind === 'sun' || kind === 'sunring') { // 太阳盘/权杖落地：熔岩爆裂+金属太阳盘震鸣+焦土开裂
    noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.55, type:'bandpass', freq:2200, freqEnd:700, q:.8, vol:.55 * vol, echo:.3 }); // 熔火爆裂
    for (let i = 0; i < 4; i++) noiseLayer({ pos:_sp, priority:6, bus:'bossAttack', dur:.05, type:'highpass', freq:3600,
      vol:.15 * vol, delay:.04 + Math.random() * .4, pan:Math.random() * 1.2 - .6 }); // 熔岩噼啪
    toneLayerPos(_sp, 880, 440, .5, 'triangle', .3 * vol, 0, .35); // 金属盘震鸣
    toneLayerPos(_sp, 1320, 660, .35, 'sine', .18 * vol, .03, .3);
    noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.6, type:'lowpass', freq:640, freqEnd:180, vol:.55 * vol }); // 焦土闷响
    toneLayerPos(_sp, 120, 45, .5, 'sine', .45 * vol, 0, .25);
  } else if (kind === 'eagle' || kind === 'eaglering') { // 双头鹰刃/重劈落地：钢刃震鸣+冰面崩裂+碎冰
    noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.55, type:'highpass', freq:4000, freqEnd:1700, vol:.6 * vol, echo:.4 });
    toneLayerPos(_sp, 1560, 780, .55, 'triangle', .34 * vol, 0, .4); // 钢刃震鸣
    toneLayerPos(_sp, 2340, 1170, .4, 'sine', .2 * vol, .02, .35);
    for (let i = 0; i < 5; i++) toneLayerPos(_sp, 2600 + Math.random() * 2400, 1600,
      .16, 'sine', .15 * vol, i * .06 + Math.random() * .04, .3); // 碎冰叮铃
    noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.6, type:'lowpass', freq:760, freqEnd:190, vol:.55 * vol }); // 雪尘闷响
    toneLayerPos(_sp, 130, 48, .5, 'sine', .45 * vol, 0, .25);
  } else if (kind === 'summon') { // 小弟砸落：肉体闷响+嘶叫
    noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.32, type:'lowpass', freq:900, freqEnd:260, vol:.6 * vol });
    minionScreech('summon', dist, _sp); // 嘶吼在砸落点, 不在 Boss 处
  } else { // slam 砸地：巨响+金属震鸣
    toneLayerPos(_sp, 420, 140, .55, 'triangle', .22 * vol, 0, .35);
    noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.28, type:'bandpass', freq:750, freqEnd:300, q:.8, vol:.55 * vol });
  }
  if (tag) { // 分招签名层: 同 Boss 四招落点声也互不相同(音高/碎屑数由招式 id 确定性导出)
    let h = 0; for (let i = 0; i < tag.length; i++) h = (h * 31 + tag.charCodeAt(i)) >>> 0;
    toneLayerPos(_sp, 240 + (h % 13) * 55, 120 + (h % 7) * 30, .34, h % 2 ? 'triangle' : 'sine', .2 * vol, .02, .3);
    for (let i = 0; i < 2 + (h % 3); i++)
      noiseLayer({ pos:_sp, priority:7, bus:'bossAttack', dur:.05, type:'bandpass',
        freq:900 + ((h >> (i * 3)) % 16) * 160, q:2.4, vol:.1 * vol, delay:.05 + i * .07,
        pan:((h >> i) % 5 - 2) * .3 });
  }
}
// 小兵专属嘶吼：尖细嘶叫（高频滑音+气声），手机喇叭可听
function minionScreech(kind = 'summon', dist = 20, pos = null) {
  audioLog.push({ kind:'minion-' + kind, t: performance.now() });
  ensureAudio(); if (!AC) return;
  getAudio().minionVoice(G.stage, kind, pos || bossPos3());
}
function minionStepSound(dist, pos = null) {
  audioLog.push({ kind:'minion-step', t: performance.now() });
  ensureAudio(); if (!AC) return;
  getAudio().minionStep(G.stage, pos || bossPos3());
}
// Boss 沉重脚步：震地低频+鞋底摩擦+碎石碾压，距离衰减
function bossStepSound(dist) { // 脚掌落地事件触发：材质采样+合成重步，空间定位
  audioLog.push({ kind:'boss-step', t: performance.now() });
  ensureAudio(); if (!AC) return;
  getBossAudio().step(G.stage, bossPos3(), dist);
}
// 子弹打墙/地面：材质不同痕迹声（金属跳弹/混凝土碎屑/泥土闷响）
const _HIT_MATS = ['concrete','metal','wood','glass','mud','ice','snow',
  'snowpack','water','honey','grass','scorched','brick'];
const normHitMat = mat => _HIT_MATS.includes(mat) ? mat : 'concrete';
function wallHitSound(mat, dist, pos = null) { // 材质命中：混凝土/金属/木/玻璃/水各不同+空间
  mat = normHitMat(mat); // 未知/毒材质与 materialHit 兜底同口径, 日志不报假材质
  audioLog.push({ kind:'wall-hit-' + mat, t: performance.now() });
  ensureAudio(); if (!AC) return;
  getAudio().materialHit(mat, pos, dist);
}
// Boss 专属吼声：腊味将军油锅怒吼（低频锯齿+噪声咆哮）
function bossRoar(kind = 'entrance') { // Boss 专属吼：材质/体型区分，走 Boss 总线+空间
  if (bossCurve && kind !== 'weak' && kind !== 'death') bossCurve.roar();
  audioLog.push({ kind:'roar-' + kind, t: performance.now() });
  ensureAudio(); // ctx 挂起时只排一次: 原 350ms 重试重播, 恢复后双吼叠加且可无限重试堆声部
  if (!AC) return;
  const mgr = getAudio(), pos = bossPos3(), ba = getBossAudio();
  if (kind === 'death') { ba.death(G.stage, pos); mgr.setMusicState('victory'); }
  else if (kind === 'phase2') { ba.enrage(G.stage, pos); mgr.setMusicState('enrage'); }
  else if (kind === 'entrance') ba.entrance(G.stage, pos);
  else ba.roar(G.stage, pos, kind);
}
function materialAt(x, z) {
  if (typeof G !== 'undefined' && G.stage === 7) { // 冰封帝国：冰封河流/宫殿广场石材/深雪
    if (Math.abs(z - 6) < 7 && Math.abs(x) > 10) return 'ice';
    if (Math.abs(x) < 16 || Math.abs(z - 10) < 6.5 || Math.abs(z + 24) < 6.5) return 'concrete';
    return 'snow'; }
  if (typeof G !== 'undefined' && G.stage === 6) { // 焦土：竞技场熔岩裂地/石板大道/干裂焦土
    if (Math.hypot(x, z + 38) < 16) return 'scorched';
    if (Math.abs(x) < 8 || Math.abs(z - 10) < 6.5 || Math.abs(z + 24) < 6.5) return 'concrete';
    return 'scorched'; }
  if (typeof G !== 'undefined' && G.stage === 5) { // 蜂蜜城：蜜池竞技场/石板大道/花田草地
    if (Math.hypot(x, z + 38) < 16) return 'honey';
    if (Math.abs(x) < 8 || Math.abs(z - 10) < 6.5 || Math.abs(z + 24) < 6.5) return 'concrete';
    return 'grass'; }
  if (typeof G !== 'undefined' && G.stage === 4) { // 雪原：冰湖/压实雪道/深雪
    if (Math.hypot(x, z + 38) < 17) return 'ice';
    if (Math.abs(x) < 8 || Math.abs(z - 10) < 6.5 || Math.abs(z + 24) < 6.5) return 'snowpack';
    return 'snow'; }
  if (typeof G !== 'undefined' && G.stage === 3) { // 沼泽：木栈道/泥泞/水洼
    if (Math.abs(x) < 3.1 && z > -32 && z < 60) return 'wood';
    if (Math.hypot(x, z + 38) < 8) return 'water';
    return 'mud'; }
  if (Math.abs(z-14) < 1.3 || Math.abs(z+18) < 1.3) return 'metal';   // 铁轨
  if (Math.abs(x) < 7.5 || Math.abs(z-10) < 6 || Math.abs(z+24) < 6 ||
      Math.hypot(x, z+38) < 16) return 'concrete';                     // 水泥大道/竞技场
  return 'mud';                                                          // 泥土地面
}
function footstep(mat, vol = 0.1) { // 玩家材质脚步
  audioLog.push({ kind:'step-' + mat, t: performance.now() });
  ensureAudio(); if (!AC) return;
  getAudio().playerStep(mat, vol * 1.6);
}
let stepAcc = 0, bossStepAcc = 0, wasAirborne = false;

// ---------------- game state ----------------
const G = { state:'menu', stage: Math.min(7, Math.max(1, Math.floor(Number(save.stage)) || 1)), freshRun:true,
  diff:normDiff(save.diff), hp:clamp(save.hp ?? 300, 0, 300), // 与 armor/weapon 同口径按存档初始化, 菜单导出/手动存档不把存档 hp 覆盖成 300
  armor:clamp(save.armor ?? 100, 0, 100), stamina:100, gold:save.score|0,
  bossKills:save.bossKills|0, runT:save.runT||0, combo:0, comboT:0, maxCombo:0,
  weapon:Math.min(4, Math.max(0, save.weapon | 0)),
  mag:[...save.ammo], reserve:[...save.reserve], reloadT:0, reloadDur:0, reloadEmpty:false, reloadShells:0, reloadLoaded:0, reloadCues:null, fireBufferUntil:0, adsQueued:false,
  switchT:0, switchDur:0, switchFrom:0, switchSwapped:true, switchCueDone:true,
  switchQueued:-1, reloadQueued:false, // 切枪动画中途的输入缓冲: 最后一次切枪/换弹意图不丢弃
  gaitPhase:0, landT:0, sprintAmt:0, adsAmt:0, strafeAmt:0, pumpT:0, boltT:0, glowPulse:0,
  moveDirF:1, moveDirS:0, fireCD:0, ads:false, muzzleAttachment:'none', flashScale:1,
  yaw:0, pitch:0, bloom:0, recoilPitch:0, recoilYaw:0, recoilGun:0, nextShotAt:0, hurtT:0, pos:new THREE.Vector3(0, 1.72, 50), vy:0, rollT:0, rollCD:0, shake:0,
  snapshot:null, time:0 };
let drops = [];
let stage = null, boss = null, midGroup = null, bossState = null, player = null, fpBody = null,
    moveSpeed = 0, minions = [], zones = [], projectiles = [],
    particles = [], weaponModels = [], sens = 1;
const raycaster = new THREE.Raycaster();
// ---- 对象池: 投射物(按关专属模型)/红圈(按半径)/召唤小弟(按关模型) ----
// 复用时全字段重置(位置/旋转/缩放/可见/血量/状态/导航/归属标记), 防止串状态;
// 切关时池内对象随旧关一并 dispose, 不跨关保留 GPU 资源。零玩法/零数值变化。
const _projPool = [[], [], [], [], [], [], []];
const _zonePool = new Map();
// 技能共享几何/材质缓存: 红圈/预警/裂地每次施放不再新建 geometry/material
// (旧版近战预警每招新建 2 几何+2 材质且永不 dispose, 裂地每击 9 几何+2 材质,
//  一场战斗持续泄漏 GPU 资源+首放上传/编译卡顿)。shared 标记让 disposeObject
// 跳过, 跨关保留这批小资源; 数量有界(半径/招式参数组合有限)。
const _skillGeoCache = new Map();
function skillGeo(key, make) { let g = _skillGeoCache.get(key);
  if (!g) { g = make(); g.userData.shared = true; _skillGeoCache.set(key, g); } return g; }
const _sharedMat = m => { m.userData.shared = true; return m; };
// 红圈填充透明度由全局时间统一驱动(所有红圈同值), 可全场共享一个材质
const _zoneFillMat = _sharedMat(new THREE.MeshBasicMaterial({ color:0xff2a18,
  transparent:true, opacity:0.32, depthWrite:false }));
const _zoneRingMat = _sharedMat(new THREE.MeshBasicMaterial({ color:0xff5540,
  transparent:true, opacity:0.9, depthWrite:false, side:THREE.DoubleSide }));
// 近战预警同时只有一个(主机或客机), 填充闪烁材质可共享
const _teleFillMat = _sharedMat(new THREE.MeshBasicMaterial({ color:0xff2a18,
  transparent:true, opacity:.3, depthWrite:false, side:THREE.DoubleSide }));
const _teleEdgeMat = _sharedMat(new THREE.MeshBasicMaterial({ color:0xff5540,
  transparent:true, opacity:.95, depthWrite:false, side:THREE.DoubleSide }));
const _projTemplates = [null, null, null, null, null, null, null];
const _minionPool = []; let _minionPoolStage = 0;
const _poolStats = { projCreated:0, projReused:0, zoneCreated:0, zoneReused:0,
  minionCreated:0, minionReused:0 };
const _minionIdleOpts = { speed:0, attacking:false };
function poolStats() { let zp = 0; for (const pool of _zonePool.values()) zp += pool.length;
  return { ..._poolStats, projPooled:_projPool.reduce((a, b) => a + b.length, 0),
    zonePooled:zp, minionPooled:_minionPool.length }; }
function obtainProjectile(stageIdx, maker) {
  const pool = _projPool[stageIdx]; let p = pool.pop();
  if (p) _poolStats.projReused++;
  else { // 模板克隆: 同关投射物共享几何/材质, 首发齐射不再逐个新建上传
    let tpl = _projTemplates[stageIdx];
    if (!tpl) { tpl = maker();
      tpl.traverse(o => { if (o.geometry) o.geometry.userData.shared = true;
        const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of ms) m.userData.shared = true; });
      _projTemplates[stageIdx] = tpl; }
    const mesh = tpl.clone(true);
    p = { mesh, from:new THREE.Vector3(), to:new THREE.Vector3(), vel:new THREE.Vector3(),
      t:0, dur:0, dmg:0, life:0, spin:0, sausage:true, baseScale:mesh.scale.x, poolStage:stageIdx };
    _poolStats.projCreated++; }
  p.poolStage = stageIdx; p.sausage = true; p.t = 0; p.dmg = 0; p.vel.set(0, 0, 0);
  p.eagle = p.sun = p.honey = p.ice = p.venom = p.coffee = p.guest = false; p.arcH = 9.5;
  p.mesh.visible = true; p.mesh.rotation.set(0, 0, 0); p.mesh.scale.setScalar(p.baseScale);
  return p; }
function releaseProjectile(p) {
  scene.remove(p.mesh); p.mesh.visible = false;
  for (const [k, v] of MP.guestProjs) if (v === p) MP.guestProjs.delete(k); // 防客机映射指向已复用对象
  const pool = _projPool[p.poolStage ?? (G.stage - 1)];
  if (pool && pool.length < 24 && !pool.includes(p)) pool.push(p); }
function obtainZone(r) {
  let pool = _zonePool.get(r); if (!pool) { pool = []; _zonePool.set(r, pool); }
  let z = pool.pop();
  if (z) _poolStats.zoneReused++;
  else { const mesh = new THREE.Mesh(
      skillGeo('zc' + r, () => new THREE.CircleGeometry(r, 40)), _zoneFillMat);
    mesh.rotation.x = -Math.PI / 2;
    const ring = new THREE.Mesh(
      skillGeo('zr' + r, () => new THREE.RingGeometry(r - 0.35, r, 40)), _zoneRingMat);
    ring.rotation.x = -Math.PI / 2;
    z = { mesh, ring, x:0, z:0, r, dmg:0, t:0, kind:'slam', id:0, guest:false };
    _poolStats.zoneCreated++; }
  z.guest = false; z.fx = null; z.mesh.visible = true; z.ring.visible = true;
  return z; }
function releaseZone(z) {
  scene.remove(z.mesh, z.ring); z.mesh.visible = false; z.ring.visible = false;
  for (const [k, v] of MP.guestZones) if (v === z) MP.guestZones.delete(k);
  const pool = _zonePool.get(z.r);
  if (pool && pool.length < 24 && !pool.includes(z)) pool.push(z); }
function obtainMinion() {
  let mn = _minionPoolStage === G.stage ? _minionPool.pop() : null;
  if (mn) _poolStats.minionReused++;
  else { mn = { model:curMinionBuilder(), hp:1, max:1, dead:false, atkCD:0, speed:3.46, stepAcc:0 };
    pruneTinyCasters(mn.model.group);
    _poolStats.minionCreated++; }
  mn.dead = false; mn.gone = false; mn.deathT = 0; mn.hitReactT = 0; mn.lastSqueal = 0;
  mn.hitSlowT = 0; mn.freezeT = 0; if (mn._slowRing) mn._slowRing.visible = false;
  mn.snap = null; mn.atkCD = 0; mn.stepAcc = 0; mn.speed = 3.46;
  mn._nav = null; mn._navBlocked = false; mn._escT = 0; mn._stuckT = 0; mn._escFlip = false;
  mn._lastPos = null; mn._atkPose = false; mn._atkSeq = 0; mn._hitReactDur = 0.28;
  mn._sndNew = false; mn._sndAtk = false; mn._sndX = undefined; mn._sndZ = undefined;
  mn._sndAcc = 0; mn._sndSeq = undefined;
  const grp = mn.model.group;
  grp.visible = true; grp.rotation.set(0, 0, 0); grp.scale.setScalar(1.45); grp.position.set(0, 0, 0);
  mn.model.update(G.time, _minionIdleOpts); // 姿态/眼光回待机, 防死亡姿态残留
  grp.rotation.x = 0;
  return mn; }
function releaseMinion(mn) {
  if (mn._slowRing) mn._slowRing.visible = false;
  scene.remove(mn.model.group); mn.model.group.visible = false;
  if (_minionPoolStage === G.stage && _minionPool.length < 6 && !_minionPool.includes(mn))
    _minionPool.push(mn);
  else disposeObject(mn.model.group); } // 池满/跨关不入池的直接释放, 不留 GPU 资源
let _skillWarmCleanup = null; // 进关预热未收尾时切关先收尾, 防池对象悬空
function clearObjectPools() { // 切关: 池内对象 dispose, 不跨关保留
  if (_skillWarmCleanup) { const c = _skillWarmCleanup; _skillWarmCleanup = null; c(); }
  if (bossState?.melee) { scene.remove(bossState.melee.mesh, bossState.melee.edge);
    bossState.melee = null; } // 死亡/切关时预警圈不残留到下一关
  if (bossState?._pounceTel) { scene.remove(bossState._pounceTel.mesh, bossState._pounceTel.edge);
    bossState._pounceTel = null; }
  for (const c of meleeCracks) releaseCrack(c); meleeCracks.length = 0;
  for (const pool of _projPool) { for (const p of pool) disposeObject(p.mesh); pool.length = 0; }
  for (let i = 0; i < _projTemplates.length; i++) { const tpl = _projTemplates[i];
    if (tpl) { // 模板共享资源强制释放(disposeObject 会跳过 shared)
      tpl.traverse(o => { o.geometry?.dispose();
        const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of ms) m.dispose(); });
      _projTemplates[i] = null; } }
  for (const pool of _zonePool.values()) for (const z of pool) { disposeObject(z.mesh); disposeObject(z.ring); }
  _zonePool.clear();
  for (const mn of _minionPool) disposeObject(mn.model.group);
  _minionPool.length = 0; _minionPoolStage = G.stage; }

let curScreen = 'menu'; // 当前 UI 屏(null=战斗); 商店/图鉴/选难度不是 G.state, context 恢复靠它回原屏
function show(id) { curScreen = id;
  if (id !== 'pause') window.__clearKbWaiting?.(); // 改绑等待不泄漏到战斗/菜单
  if (id) window.__endLayoutEdit?.(); // 切到任何屏都结束布局编辑, 不带编辑态进战斗(按钮只拖不触发)
  for (const s of ['menu','diff','intro','pause','result','loading','shop','codex','char'])
  $(s).classList.toggle('hidden', s !== id);
  if (id === 'menu') { updateBest(); // 回菜单即同步金币/新周目入口, 不等下次 applyLang
    $('btn-ngplus-menu')?.classList.toggle('hidden', !ngReady()); }
  const inGame = !id;
  $('hud').classList.toggle('hidden', !inGame);
  $('touch').classList.toggle('hidden', !inGame);
  if (id) { const hd = $('hitdir'); if (hd) { clearTimeout(hd._t); hd.style.opacity = '0'; }
    const sc = $('scope'); if (sc) sc.style.display = 'none'; // 倍镜不残留 UI 屏, 不等下一帧(低帧时盖在暂停屏下透出)
    try { _lastScope = 'none'; } catch {} } // 同步帧内缓存, 恢复战斗帧内重显
  if (id) $(id).scrollTop = 0; // 切屏回顶部: 此前滚动位置残留, 标题/金币/页签在屏外
  if (id && id !== 'pause') clearBanner(); // 横幅只在战斗/暂停可见, 不盖商店/图鉴/角色/难度/介绍/菜单/结算/加载屏(暂停可见为既定口径)
  if (id === 'pause') renderPauseInfo();
  if (id === 'result') renderResult(); } // 商店购买后回结算金币行即时刷新(此前停在购买前金额)
function banner(text, ms=2200, urgent=false, key=null) { const b = $('banner'); const now = performance.now();
  // urgent(出场落地/二阶段/死亡台词)抢占队列: 此前 400ms 内紧跟旧横幅时
  // 被排队延迟 2.2s, 死亡台词在 2.8s 演出里只剩尾巴甚至被结算清掉
  if (urgent) { banner._q = []; showBanner(text, ms); return; }
  // key 横幅(救援进度每帧刷新): 此前每帧新%都排队, 显示滞后实际进度
  // 数十个百分点, 救起后陈旧%还播数秒、「已救起」被堵在队列后。
  // 同 key 原地更新文本+续期; 排队中同 key 只留最新一条。
  if (key) {
    banner._q = (banner._q || []).filter(q => q[2] !== key);
    if (b.style.opacity === '1' && banner._key === key) {
      showBanner(text, ms, key); return; }
    if (b.style.opacity === '1' && now - (banner._at || 0) < 400) {
      if (banner._q.length < 3) banner._q.push([text, ms, key]);
      return; }
    banner._q = []; showBanner(text, ms, key); return; }
  // 普通横幅让进度横幅让位: 不排在救援%后面, 也不留陈旧%在队列里
  if (b.style.opacity === '1' && banner._key) {
    banner._q = []; showBanner(text, ms); return; }
  // 同帧/近同帧多条横幅排队依次播, 不互相覆盖吞掉(成就+弹药箱/连按锁定武器);
  // 间隔较久的新横幅直接替换(死亡/出场等重要提示不被旧队列延迟)
  if (b.style.opacity === '1' && now - (banner._at || 0) < 400 && b.textContent !== text) {
    banner._q = banner._q || [];
    if (banner._q.length < 3 && !banner._q.some(q => q[0] === text))
      banner._q.push([text, ms]);
    return; }
  banner._q = []; showBanner(text, ms); }
function showBanner(text, ms, key=null) { const b = $('banner');
  b.textContent = text; b.style.opacity = 1; banner._at = performance.now();
  banner._key = key;
  clearTimeout(banner._t);
  const expire = () => { // 单机暂停横幅冻结: 真实时间到期不消失, 恢复后才播下一条/清除
    if (curScreen === 'pause' || (G.state === 'pause' && !settingsFromMenu)) {
      banner._t = setTimeout(expire, 200); return; } // 联机 uiPause(state=fight)同冻结, 不在暂停面板后过期
    const nxt = (banner._q || []).shift();
    if (nxt) showBanner(nxt[0], nxt[1], nxt[2] || null);
    else { b.style.opacity = 0; banner._key = null; } };
  banner._t = setTimeout(expire, ms); }
function clearBanner() { clearTimeout(banner._t); banner._q = []; banner._key = null;
  const b = $('banner'); if (b) b.style.opacity = '0'; }
const _hudCache = {};
function _hudText(id, v) { if (_hudCache[id] !== v) { _hudCache[id] = v;
  const el = $(id); if (el) el.textContent = v; } }
function _hudWidth(id, v) { const k = id + ':w';
  if (_hudCache[k] !== v) { _hudCache[k] = v;
    const el = $(id); if (el) el.style.width = v; } }
function updateHUD() {
  healWeaponState(); // 毒弹药数组不崩HUD
  if (!$('hud')) return;
  // 显示层全钳制: 毒存档/毒快照的 NaN/Infinity/负数不进 HUD 文本与条宽
  // 只写变化值: 静置时金币/连击/弹药等每16帧重复写DOM触发样式重算
  _hudText('gold-label', `${t('gold')} ${dispGold(G.gold)}`);
  _hudText('combo-label', `${t('combo')} ${dispInt(G.combo)}`);
  _hudText('hp-text', `${t('hp')} ${dispCeil(lifeNum(G.hp, 300), 300)} · ` +
    `${lang === 'zh' ? '护甲' : 'Armor'} ${dispCeil(lifeNum(G.armor), 100)}`);
  _hudWidth('hpfill', clamp(lifeNum(G.hp, 300) / 300 * 100, 0, 100) + '%');
  _hudWidth('armfill', clamp(lifeNum(G.armor), 0, 100) + '%');
  _hudWidth('stamfill', clamp(finNum(G.stamina), 0, 100) + '%');
  // HUD 跟随可见枪模型: 切枪收枪阶段(模型未换)显示旧枪弹药, 换模瞬间刷新
  const dw = dispWeapon((G.switchT > 0 && !G.switchSwapped) ? G.switchFrom : G.weapon);
  if (finNum(G.gold) >= 1000) grantAch('rich', true); // 静默锁定: 挣金币的调用方把 rich 拼进自己的合并横幅, 此处先弹会把合并横幅挤进队列延迟; 无调用方时结算待报队列报告。毒金币 Infinity 不误锁
  _hudText('ammo-num', `${dispInt(G.mag[dw])} / ${dispInt(G.reserve[dw])}`);
  _hudText('weapon-name', t('weapons')[dw] +
    (G.reloadT > 0 && dw === G.weapon ? ' …' : ''));
  if (bossState) { const bmax = finNum(bossState.max);
    const frac = bmax > 0 ? clamp(finNum(bossState.hp) / bmax, 0, 1) : 0;
    _hudWidth('bossfill', frac * 100 + '%');
    _hudText('boss-pct', (frac > 0 ? Math.max(1, Math.round(frac * 100)) : 0) + '%'); }
  renderPauseInfo();
}
function renderPauseInfoSoon() { setTimeout(renderPauseInfo, 0); }
function renderPauseInfo() { // 暂停面板数字与 HUD 同源 (关卡/难度/金币/血甲/弹药/连击)
  const el = $('pause-info'); if (!el || curScreen !== 'pause') return; // 只在暂停屏刷新, 不逐帧写 DOM
  const dw = dispWeapon((G.switchT > 0 && !G.switchSwapped) ? G.switchFrom : G.weapon);
  el.textContent = stageName() + ' · ' + t(['easy','normal','hard'][normDiff(G.diff)]) + // 显示与生效同归一口径
    ` · ${t('gold')} ${dispGold(G.gold)} · ${t('hp')} ${dispCeil(lifeNum(G.hp, 300), 300)} · ` +
    `${lang === 'zh' ? '护甲' : 'Armor'} ${dispCeil(lifeNum(G.armor), 100)} · ` +
    `${t('weapons')[dw]} ${dispInt(G.mag[dw])} / ${dispInt(G.reserve[dw])} · ` +
    `${t('combo')} ${dispInt(G.combo)}`;
}

// ---------------- stage build / loading ----------------
let assetsLoaded = 0, assetsTotal = 0;
// LoadingManager 计数是整个会话累计的: 每关开始记基线, 文件数只报本关
// (此前第二关显示 169/187 这种累计数, 与本关进度对不上)。
let assetsBaseLoaded = 0, assetsBaseTotal = 0;
THREE.DefaultLoadingManager.onProgress = (u, l, tot) => { assetsLoaded = l; assetsTotal = tot; };
let loadFailed = false;
THREE.DefaultLoadingManager.onError = url => { loadFailed = true;
  // 贴图/GLTF 等管理器资源失败都是可降级的(程序贴图/备用模型/无道具),
  // 不许在构建还在推进时弹「加载失败」吓用户点重试; 真失败由 buildStage
  // 顶层 catch 统一显示重试。loadFailed 只用来提前结束贴图等待循环。
  console.warn('asset load error (degraded):', url); };
$('loadretry').addEventListener('click', () => location.reload());
// 加载超时兜底: 动态 import / TextureLoader 挂起(慢网丢包不报错)时不能静默
// 卡在加载屏。60秒足够慢网下完本关模块, 超时按失败/降级处理。
const LOAD_TIMEOUT_MS = 60000;
function withLoadTimeout(p, label, ms = LOAD_TIMEOUT_MS) {
  if (!p) return p;
  let timer = 0;
  const timeout = new Promise((_, reject) => { timer = setTimeout(() =>
    reject(new Error('load timeout: ' + label)), ms); });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}
// env/phTex 本可降级: 超时降级继续而不是整关失败。迟到结果只会把环境图/
// PH贴图补上(升级), 不覆盖已降级的可用状态, 安全。
function degradeOnTimeout(p, label, fallback, ms) {
  return withLoadTimeout(p, label, ms).catch(e => {
    console.warn(label + ' slow/failed, degraded continue', e);
    try { fallback?.(); } catch {}
    return null; });
}
function applyRoomEnvFallback() {
  if (!scene.environment) { const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; pmrem.dispose(); } }
// 加载看门狗: 进度20秒无变化就显示重试按钮(不强制刷新, 用户可继续等);
// 进度推进后隐藏; 构建结束(buildStage finally)清除, 不留定时器。
// 18% 等待期的进度插值(quiet)不重挂看门狗, 否则重试按钮永远不出现。
let loadWatchTimer = 0, loadWatchPct = -1;
function armLoadWatchdog(pct) {
  clearTimeout(loadWatchTimer); loadWatchPct = pct;
  loadWatchTimer = setTimeout(() => {
    if (curScreen === 'loading')
      $('loadretry').classList.remove('hidden'); }, 20000);
}
function stopLoadWatchdog() { clearTimeout(loadWatchTimer); loadWatchTimer = 0; }
// WebGL 上下文丢失(手机 GPU 内存压力/上下文数超限): preventDefault 允许恢复。
// 菜单/商店/暂停/结算等 UI 屏保持原屏只提示, 不跳加载失败屏; 战斗/加载中才切
// 恢复屏(进度条清零不卡旧 100%), 恢复后回到中断前界面。重试按钮延迟 8s 才出现。
let ctxLost = false, ctxPrevScreen = 'menu', ctxRetryTimer = 0;
let loadFailScreen = false; // 加载失败屏已显示: ctx 恢复不得撤掉它的重试按钮
let loadBuildDone = false; // 本关构建已完成(与上一关残留的 G.state=fight 区分)
renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault();
  if (ctxLost) return;
  ctxLost = true; ctxPrevScreen = curScreen; window.__ctxLost = true;
  const msg = lang === 'zh' ? '画面中断（显存不足），正在恢复…' : 'Graphics interrupted, recovering…';
  if (curScreen === null || curScreen === 'loading') {
    show('loading');
    $('loadbar').style.width = '0%'; $('loadpct').textContent = ''; $('loadfile').textContent = '';
    $('loadstage').textContent = msg;
    $('loadretry').classList.add('hidden');
    clearTimeout(ctxRetryTimer);
    ctxRetryTimer = setTimeout(() => { if (ctxLost) $('loadretry').classList.remove('hidden'); }, 8000);
  } else banner(msg, 4000); });
renderer.domElement.addEventListener('webglcontextrestored', () => {
  ctxLost = false; window.__ctxLost = false; loadFailed = false;
  clearTimeout(ctxRetryTimer);
  // 显存不足恢复:自动降一档画质+流畅分辨率,防再次丢失卡死
  const qi = QTIERS.indexOf(quality);
  if (qi > 0) { quality = QTIERS[qi - 1]; qualityCeil = quality;
    lsSet('tyrant_mf_quality', quality); }
  if (resMode === 'clear') { resMode = 'balanced';
    lsSet('tyrant_mf_resmode', resMode); }
  try { applyQuality(quality, true); } catch {}
  try { scene.traverse(o => { const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of ms) { m.needsUpdate = true;
      for (const v of Object.values(m)) if (v && v.isTexture) v.needsUpdate = true; } }); } catch {}
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  resize();
  // 按恢复时刻的当前界面决定去向, 不按丢失时刻: 丢失期间用户可能已从菜单
  // 进商店/从暂停恢复战斗, 此前无条件 show(丢失前屏) 把人拽回去。
  // 当前在加载屏: 构建失败保留失败文案+重试; 构建已完成进战斗; 未完成继续等。
  // 当前在其它屏/战斗: 原地不动(商店重挂预览)。
  if (curScreen === 'loading') {
    if (loadFailScreen) { $('loadstage').textContent = t('loadFail');
      $('loadretry').classList.remove('hidden'); }
    else if (loadBuildDone) {
      $('loadretry').classList.add('hidden'); show(null); }
  } else $('loadretry').classList.add('hidden');
  if (curScreen === 'shop') renderShop(); });
// 切后台时 rAF 停摆: 只等 rAF 会让加载永久卡在当前百分比(回前台才继续)。
// 与 150ms 定时器竞速, 前台 rAF 先到(~16ms)行为不变, 后台靠定时器推进。
const nextFrame = () => new Promise(r => { let done = false;
  const go = () => { if (!done) { done = true; r(); } };
  requestAnimationFrame(go); setTimeout(go, 150); });
async function setLoad(frac, label, quiet) { const pct = Math.round(frac*100);
  if (!quiet) {
    if (pct !== loadWatchPct && !ctxLost)
      $('loadretry').classList.add('hidden'); // 进度推进: 撤下看门狗重试按钮
    armLoadWatchdog(pct); }
  $('loadbar').style.width = pct + '%'; $('loadpct').textContent = pct + '%';
  // 文件数与总进度是两个口径: 本关全部下完后不再显示, 免得和 82% 对不上
  const fileLoaded = assetsLoaded - assetsBaseLoaded;
  const fileTotal = assetsTotal - assetsBaseTotal;
  $('loadfile').textContent = (fileTotal > 0 && fileLoaded < fileTotal)
    ? `${fileLoaded}/${fileTotal}` : '';
  if (label) $('loadstage').textContent = label; await nextFrame(); }

// 微小网格不投阴影: 阴影图覆盖68m, 1024-2048档单纹素3-7cm, 眼睛/徽章/缝线
// 等<200面小件的影子不可见, 却每件占一次阴影绘制(Boss71件/小弟48件全投,
// 3小弟战斗峰值calls破千)。只关castShadow, 本体渲染不变。
function pruneTinyCasters(root) { let n = 0;
  root?.traverse(o => { if (!o.isMesh || !o.castShadow || !o.geometry) return;
    const g = o.geometry;
    const tris = (g.index ? g.index.count : (g.attributes.position?.count || 0)) / 3;
    if (tris < 200) { o.castShadow = false; n++; } });
  return n; }
function disposeObject(root) {
  const geos = new Set(), mats = new Set(), texs = new Set();
  root.traverse(o => {
    if (o.geometry && !o.geometry.userData.shared) geos.add(o.geometry);
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of ms) { if (m.userData.shared) continue; mats.add(m);
      for (const v of Object.values(m)) if (v && v.isTexture) texs.add(v);
      if (m.uniforms) for (const u of Object.values(m.uniforms))
        if (u && u.value && u.value.isTexture) texs.add(u.value); }
  });
  geos.forEach(g => g.dispose()); texs.forEach(t => t.dispose());
  mats.forEach(m => m.dispose());
}
function clearHurtFx() { // 死亡/重开/切关/继续: 清除受伤红屏/模糊/心跳喘息残留
  G.hurtT = 0; breathT = 0; heartT = 0;
  const hf = $('hurtflash'); if (hf) hf.style.opacity = '0';
  if (renderer?.domElement) renderer.domElement.style.filter = '';
  const hd = $('hitdir'); if (hd) hd.style.opacity = '0';
}
let buildingStage=false;
let stageBuildSeq = 0; // 每次建关递增: 寻路网格缓存随关卡实例失效(同关重进散布/道具不同)
async function buildStage(stageNum) { if (buildingStage) return; buildingStage=true;
  // 顶层 catch: 构建任何一步抛错都不许静默卡死加载屏。单人/联机房主客机/
  // 下一关/死亡重开/新周目都走这里, 一处覆盖全部进关路径。
  try { return await buildStageInner(stageNum); }
  catch (e) { console.warn('buildStage failed', e);
    if (curScreen === 'loading') { loadFailScreen = true;
      $('loadstage').textContent = t('loadFail');
      $('loadretry').classList.remove('hidden'); } }
  finally { buildingStage=false; stopLoadWatchdog(); } }
async function buildStageInner(stageNum) {
  stageBuildSeq++;
  G._achPending = []; // 待报成就只报本局: 菜单图鉴补锁已在图鉴✅报告, 不串进下一关结算行
  G.diff = normDiff(G.diff); // 进关先归一难度: Boss/小弟倍率不吃毒索引
  const buildEpoch = MP.buildEpoch || 0; MP.buildCancelRestore = null;
  // 建关中离开联机/客机断线: 构建完成不揭屏复活进战斗, 回菜单(恢复离开时关卡难度)
  const buildCancelled = () => {
    if ((MP.buildEpoch || 0) === buildEpoch) return false;
    loadBuildDone = false;
    if (MP.buildCancelRestore) { G.stage = MP.buildCancelRestore.stage;
      G.diff = normDiff(MP.buildCancelRestore.diff); MP.buildCancelRestore = null; }
    G.state = 'menu'; show('menu'); return true; };
  // 毒关卡值(小数/NaN/字符串/超界)进关入口钳制: 此前 2.5 原样进关
  // (stageDef 回第一关但模块/氛围按 2.5 查表)、'x' 变 NaN 全关毒化;
  // 无参进关(开战/再挑战/暂停重开)同样自愈毒 G.stage 回已解锁进度
  G.stage = stageNum != null ? clampStageVal(stageNum, clampStageVal(G.stage, progressStage()))
    : clampStageVal(G.stage, progressStage());
  // forcedWeather 只在联机中/宽限同关重开时有效: 房主宽限到期或进下一关后
  // 此前不清, 单机后续每关都卡死房主旧天气不再随机
  const forcedOk = WEATHER_TYPES.includes(MP.forcedWeather) &&
    ((MP.net?.connected && MP.started) || MP.grace?.stage === G.stage);
  if (forcedOk) weather.type = MP.forcedWeather; // 异常/旧版天气值不进 updateWeather 崩帧
  else { if (!MP.net?.connected) MP.forcedWeather = null;
    if (!params.has('weather')) weather.type = pickWeather(G.stage); }
  weatherSnap = true; // 每局真随机一种，全程不变（沼泽暴雨权重略高）
  lightningT = 3 + Math.random() * 6; flashT = 0; lightningLight.intensity = 0; // 上一关闪电计时/闪光不带进本关(进关即劈/菜单残闪)
  loadFailed = false; loadFailScreen = false; loadBuildDone = false;
  $('loadretry').classList.add('hidden');
  assetsBaseLoaded = assetsLoaded; assetsBaseTotal = assetsTotal;
  matMod?.setTextureStage(G.stage); // 先声明本关: 上一关迟到的 PH 包不得覆盖本关
  show('loading'); await setLoad(0.06, t('building'));
  // clear previous: 必须 dispose 几何/材质/贴图, 只 remove 会泄漏 GPU 资源,
  // 死亡重开几次后手机 WebGL context lost 全白屏(左上角小图标, HUD 还在)。
  // 共享材质/贴图被 dispose 后 three 会在下次渲染自动重新上传, 安全。
  for (const o of [stage?.group, boss?.group, midGroup, ...minions.map(m=>m.model.group),
                   ...zones.map(z=>z.mesh), ...zones.map(z=>z.ring),
                   ...projectiles.map(p=>p.mesh), ...drops.map(d=>d.mesh),
                   ...particles.map(p=>p.mesh), ...fx.map(f=>f.mesh)])
    if (o) { scene.remove(o); disposeObject(o); }
  clearObjectPools();
  minions = []; zones = []; projectiles = []; particles = []; drops = [];
  MP.guestZones.clear(); MP.guestProjs.clear(); MP.snapBoss = null;
  for (const d of MP.guestDrops) { scene.remove(d); disposeObject(d); } // 客机直达建关(房主开下一关)不走结算清理, 此前只摘不 dispose 泄漏几何/材质
  MP.guestDrops = []; fx.length = 0; midGroup = null;
  sceneDetail?.userData.dispose(); sceneDetail = null;
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } // 旧关阴影图先还显存
  matMod?.releaseStageTextures?.(G.stage); // 旧关 PH 贴图出缓存, 不与新关叠峰值
  resetBulletHoles(); fxDetail?.clear(); fxDetail?.resetBulletHoles();
  await setLoad(0.18, t('loadingTex'));
  // Parallel: stage modules, fx/detail, HDRI, PH textures, prop packs and
  // the current realistic weapon all download at once instead of serially.
  const modsP = loadStageMods(G.stage);
  const fxP = fxDetail ? null : import('./fx-detail.js?v=20270101-1209');
  const detailP = sceneDetailMod ? null : import('./models/scene-detail.js?v=20270101-1209');
  const envP = applyPolyhavenEnv();
  const phTexP = modsP.then(() => { setTextureStage(G.stage);
    return loadPolyhavenTex('20270101-1209', G.stage); });
  const phPropsP = import('./polyhaven.js?v=20270101-1209')
    .then(m => { m.releasePolyhavenProps?.(G.stage);
      m.preloadPolyhavenProps(G.stage, '20270101-1209'); return m; }).catch(() => null);
  const mintP = import('./mint.js?v=20270101-1209')
    .then(m => { m.releaseMintProps?.(G.stage);
      m.preloadMintProps(G.stage, '20270101-1209'); return m; }).catch(() => null);
  // Preload character limbs behind the loading screen (guns are
  // procedural, instant; no GLB gun download any more).
  if (!window.__rwInstall) for (const f of ['realistic','rw-soldier'])
    import(`./${f}.js?v=20270101-1209`).catch(() => {});
  // 先挂 noop catch 防未 await 到的分支 rejection 噪音(不影响下面 await 结果)
  for (const p of [modsP, fxP, detailP, envP, phTexP]) p?.catch(() => {});
  // 18% 等待期(2026-12-24 真机卡18%): 可选层(fx/场景细节/HDRI/贴图包)
  // 此前串行 await 各自超时(20+20+60+60s), 慢网/挂起时进度在 18% 停几分钟。
  // 改为全部并行等待、同一 14 秒截止降级(下载本就并行, 迟到结果仍会
  // 补上 PH_TEX/环境图供后续构建/下关用); 等待期进度 18→29% 插值推进,
  // 让用户看到在动。关卡模块是必需层, 45 秒超时走失败重试出口。
  const OPT_DEADLINE_MS = 14000;
  const optP = Promise.all([
    (!fxDetail && fxP) ? degradeOnTimeout(fxP, 'fx detail', null, OPT_DEADLINE_MS) : null,
    (!sceneDetailMod && detailP) ? degradeOnTimeout(detailP, 'scene detail', null, OPT_DEADLINE_MS) : null,
    degradeOnTimeout(envP, 'ph env', applyRoomEnvFallback, OPT_DEADLINE_MS),
    degradeOnTimeout(phTexP, 'ph tex', null, OPT_DEADLINE_MS), // 超时走程序贴图降级
  ]);
  const tickT0 = Date.now();
  const tickTimer = setInterval(() => {
    if (curScreen !== 'loading' || ctxLost) return;
    const k = Math.min(1, (Date.now() - tickT0) / OPT_DEADLINE_MS);
    setLoad(0.18 + 0.11 * k, null, true); }, 400);
  let mods, optRes;
  try {
    [mods, optRes] = await Promise.all([
      withLoadTimeout(modsP, 'stage mods', 45000), optP]);
  } finally { clearInterval(tickTimer); }
  if (buildCancelled()) return;
  curMinionBuilder = mods.minion;
  const [fxm, detailMod] = optRes;
  if (!fxDetail && fxm) try { fxDetail = fxm.createFxDetail({ scene, camera, quality, particleScale: (currentCfg||QUALITY[quality]).particles, maxLights: 3 });
    fxDetail.setViewport(viewportSize().h, renderer.getPixelRatio());
  } catch (e) { console.warn('fx detail init fail, degraded', e); fxDetail = null; }
  fxDetail?.setQuality(quality); _ambientOpts.stage = G.stage; _ambientOpts.weather = weather.type; fxDetail?.setAmbient(_ambientOpts);
  if (!sceneDetailMod && detailMod) sceneDetailMod = detailMod;
  await setLoad(0.3, t('building'));
  stage = mods.scene(); await setLoad(0.42, t('building'));
  // 爆炸物/弹药箱实体碰撞(此前全关可穿模走过去); 炸掉/冷却隐藏时自动失效
  for (const e of stage.explosives) stage.colliders.push({ x:e.position.x, z:e.position.z, r:0.68, h:1.6, prop:e });
  for (const c of stage.ammoCrates) stage.colliders.push({ x:c.position.x, z:c.position.z, hw:0.74, hd:0.49, h:0.8, ry:c.rotation.y, prop:c });
  try { sceneDetail = sceneDetailMod?.enhanceSceneDetail(G.stage, stage.group, stage.colliders, { quality }) || null; }
  catch (e) { console.warn('scene detail fail, degraded', e); sceneDetail = null; } // 3A阶段4:立面/地面/残骸/远景/尘烟,不挡路不改碰撞
  const grimOpts = G.stage <= 5 ? { dark: 0.78, desat: 0.4, noise: 0, seed: 3, maxL: 0.56 }
    : G.stage === 6 ? { dark: 0.92, desat: 0.18, noise: 0, seed: 6, maxL: 0.78 }
    : { dark: 0.9, desat: 0.22, noise: 0, seed: 7, maxL: 0.72 };
  grimify(stage.group, grimOpts);
  // Dressing props (PH + Mint, ~2.7MB stage 1) join asynchronously after
  // fight starts instead of blocking stage entry; colliders land with them.
  // Token guard: discard if the player already moved to another stage.
  const propStage = G.stage, propGroup = stage.group, propColliders = stage.colliders;
  window.__phProps = 0; window.__mintProps = 0;
  // 道具串行错峰加入: PH 先、Mint 后, 各等一拍, 不与进关/登场峰值叠加解码上传
  (async () => { const wait = ms => new Promise(r => setTimeout(r, ms));
    await wait(900);
    try { const ph = await phPropsP;
      if (ph && G.stage === propStage && stage?.group === propGroup) {
        const sub = new THREE.Group(); propGroup.add(sub);
        window.__phProps = await ph.addPolyhavenProps(propStage, sub, propColliders, '20270101-1209');
        grimify(sub, grimOpts); }
    } catch (e) { console.warn('polyhaven props fail', e); }
    await wait(1400);
    try { const mt = await mintP;
      if (mt && G.stage === propStage && stage?.group === propGroup) {
        const sub = new THREE.Group(); propGroup.add(sub);
        window.__mintProps = await mt.addMintProps(propStage, sub, propColliders, '20270101-1209');
        grimify(sub, grimOpts); }
    } catch (e) { console.warn('mint props fail', e); } })();
  await setLoad(0.5, t('building')); scene.add(stage.group);
  { // 每关天空/阳光/天光配色明显区分（全部白天）：1烟尘暖 2蒸汽 sepia 3沼泽青绿 4冰蓝 5蜂蜜金
    // 去卡通压迫氛围: 阴沉白天/低天光/强轮廓光, 每关色调不同但都恶劣
    const ATM = { 1:{sky:0xdcccae,bg:0xa89478,sun:0xe8c898,hemi:[0xc4b294,0x7a6a52],hemiI:0.72,rim:0xd8a868,sunK:0.88},
      2:{sky:0xb4aa9a,bg:0x746a5c,sun:0xd8bc8e,hemi:[0x9a8c76,0x5c4e3a],hemiI:0.64,rim:0xc8a878,sunK:0.8},
      3:{sky:0xa2b69a,bg:0x5c7058,sun:0xb8cc9e,hemi:[0x7e9478,0x46543c],hemiI:0.62,rim:0x9ec888,sunK:0.78},
      4:{sky:0xbccfda,bg:0x7c96a8,sun:0xc8dde8,hemi:[0x94aebc,0x3e4a42],hemiI:0.68,rim:0xa8d4ee,sunK:0.85},
      5:{sky:0xccb48c,bg:0x947c56,sun:0xe0bc7a,hemi:[0xb09a72,0x66543a],hemiI:0.64,rim:0xe8b868,sunK:0.82},
      6:{sky:0xecc9a0,bg:0xe0b98e,sun:0xffd9a8,hemi:[0xf2d8b2,0x7a5a42],hemiI:0.95,rim:0x9fc4e8,sunK:1},
      7:{sky:0xc4d6e2,bg:0x8299a8,sun:0xdcecf4,hemi:[0xaec6d4,0x3c3436],hemiI:0.74,rim:0xb8dcf2,sunK:0.92} }[G.stage];
    atmSky = ATM.sky; atmBg = ATM.bg; atmHemi = ATM.hemi[0]; atmSun = ATM.sun; sky.material.color.set(ATM.sky); scene.background.set(ATM.bg);
    sun.color.set(ATM.sun); hemi.color.set(ATM.hemi[0]); hemi.groundColor.set(ATM.hemi[1]);
    hemi.intensity = ATM.hemiI; rim.color.set(ATM.rim); sunK = ATM.sunK;
    { // 3A 分级每关色调: 1暖褐 2sepia 3沼泽青绿 4冰蓝 5蜂蜜金 6烈日金红 7冰封冷蓝
      const GT = {1:[1.05,0.99,0.9],2:[1.04,0.98,0.88],3:[0.94,1.04,0.92],4:[0.94,1.0,1.07],
        5:[1.07,1.0,0.86],6:[1.08,0.99,0.88],7:[0.93,1.0,1.09]}[G.stage];
      window.__gradeTint = new THREE.Vector3(...GT);
      if (gradePass) gradePass.uniforms.uTint.value.set(...GT); }
    if (window.__smoke) for (const sm of window.__smoke) sm.visible = G.stage <= 2; // 烟柱只在工厂关
  }
  await setLoad(0.55, t('building'));
  await setLoad(0.6, t('building')); boss = mods.boss(); pruneTinyCasters(boss.group);
  boss.group.scale.setScalar(BOSS_SCALE);
  { // 出场起点与 updateBoss 出场动画 k=0 一致, 首帧不瞬移 (二关地下/四-七关崖巢台阶)
    const ENT0 = [[0,-38],[-9.5,-38],[0,-38],[5,-56],[6,-54],[5.5,-54],[6,-55]][G.stage-1];
    boss.group.position.set(0, ENT0[0], ENT0[1]); }
  scene.add(boss.group);
  bossCurve = createBossCurveLayer ? createBossCurveLayer(G.stage) : null; // Mesh2Motion CC0 曲线层
  MP.mulApplied = coopOn(); MP.downed = false; MP.remoteDowned = false; MP.reviveT = 0; MP.downT = 0; MP.reviveGraceUntil = 0;
  const maxHp = bossLegitMax(); // 难度x联机1.6x新周目, 与运行时自愈同源
  bossState = { hp:maxHp, max:maxHp, pos:boss.group.position, yaw:0, speed:stageDef().speed*DIFF.sp[G.diff]*ngFactors().speed,
    skillCD:3.2, summonCD:30, weakCD:10, weakT:0, phase2:false, dead:false, attackT:0, hitFlash:0,
    entranceT: bossEntranceDur(), entranceDur: bossEntranceDur(),
    halfSummoned:false, weakLineT:-24, hitSlowT:0, freezeT:0, hopT:0, hopDur:0, hopFrom:null, hopTo:null, hopCD:0.6, crouch:0, jumping:false, jumpK:0, hopCount:0, pounceCD:5 };
  applyLang();
  await setLoad(0.68, t('building'));
  if (!weaponModels.length) { weaponModels = WEAPONS.map((_, i) => {
      const w = buildWeapon(i); w.position.set(0.38, -0.35, -0.55); w.scale.setScalar(1.34); // 占屏更大（参考视频校准）
      w.visible = false; camera.add(w); return w; });
    camera.add(muzzleFlash, muzzleLight);
    weaponModels.forEach((wm,i) => { const ap = makeWeaponAnimProps(i);
      wm.add(ap); wm.userData.animProps = ap.userData; wm.userData.reloadProp = ap.userData.mag; }); }
  if (!player) { player = buildPlayer(); pruneTinyCasters(player.group);
    scene.add(player.group);
    fpBody = buildFirstPersonBody(); pruneTinyCasters(fpBody.group);
    scene.add(fpBody.group); }
  if (!window.__rwInstall) { window.__rwInstall = true;
    window.__rwReady = import('./realistic.js?v=20270101-1209').then(m => m.installRealistic(
      { weaponModels, player, fpBody, version:'20270101-1209', currentWeapon:G.weapon }))
      .then(api => { window.__rwApi = api; return api.allReady; })
      .then(ok => { if (!ok) banner(lang==='zh' ? '人物模型加载失败，已用备用模型' : 'Character model failed to load; using fallback', 3200); return ok; })
      .catch(e => { console.warn('realistic fail', e); banner(lang==='zh' ? '人物模型加载失败，已用备用模型' : 'Character model failed to load; using fallback', 3200); return false; }); }
  scene.add(camera);
  if (!window.__skyDone) { window.__skyDone = true;
    // 云层：柔边精灵簇（多团叠加、大小/透明度/高度分层），不要白色椭圆片
    const cloudTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128;
      const x = c.getContext('2d');
      for (let i = 0; i < 26; i++) { const cx = 30 + Math.random() * 196, cy = 44 + Math.random() * 42,
          r = 16 + Math.random() * 30, g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.6, 'rgba(248,250,252,0.28)');
        g.addColorStop(1, 'rgba(248,250,252,0)'); x.fillStyle = g;
        x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    for (let i = 0; i < 22; i++) { const layer = i % 3; // 三层：近大远小、高低错落
      const m = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, fog: false,
        opacity: [0.85, 0.65, 0.45][layer], depthWrite: false,
        color: [0xb8bcc0, 0xa8adb2, 0x989ea6][layer] }); // 灰云非白云
      const sp = new THREE.Sprite(m); const a = Math.random() * Math.PI * 2;
      const dist = [150, 195, 240][layer] + Math.random() * 25;
      sp.position.set(Math.cos(a) * dist, [52, 72, 95][layer] + Math.random() * 16, Math.sin(a) * dist);
      const w = [95, 130, 170][layer] * (0.75 + Math.random() * 0.6);
      sp.scale.set(w, w * 0.34, 1); sp.userData.baseOp = m.opacity; sp.userData.tone = [1, 0.92, 0.84][layer];
      (window.__clouds ||= []).push(sp); scene.add(sp); }
    // 太阳：亮核 + 柔和光晕精灵
    const sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDotTex, color: 0xffe9a8,
      transparent: true, opacity: 0.55, fog: false, depthWrite: false,
      blending: THREE.AdditiveBlending }));
    sunHalo.position.set(-138, 158, -168); sunHalo.scale.set(125, 125, 1); scene.add(sunHalo);
    const sunCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDotTex, color: 0xfffbe8,
      transparent: true, opacity: 0.98, fog: false, depthWrite: false,
      blending: THREE.AdditiveBlending }));
    sunCore.position.copy(sunHalo.position); sunCore.scale.set(40, 40, 1); scene.add(sunCore);
    window.__sunCore = sunCore; window.__sunHalo = sunHalo; // 晴天太阳本体+光晕，updateWeather 控制显隐
    window.__birds = [];
    const birdMat = new THREE.MeshBasicMaterial({ color:0x2a2018, fog:false });
    for (let i=0;i<9;i++) { const b = new THREE.Mesh(new THREE.ConeGeometry(0.5,1.6,5), birdMat);
      b.rotation.z = Math.PI/2; scene.add(b); window.__birds.push(b); }
    // chimney smoke columns
    const smokeMat = new THREE.SpriteMaterial({ map: softDotTex, color:0x9a8d80, transparent:true, opacity:0.22, depthWrite:false });
    window.__smoke = [];
    for (const [sx,sz] of [[-52,-46],[48,-58],[-64,22],[60,30]])
      for (let i=0;i<5;i++) { const sm = new THREE.Sprite(smokeMat); sm.scale.set(3.2+i*1.8, 3.2+i*1.8, 1);
        sm.position.set(sx+i*0.7, 17+i*3.4, sz); scene.add(sm); window.__smoke.push(sm); }
  }
  if (G.stage === 1) { midGroup = new THREE.Group(); scene.add(midGroup);
    // 中场主题填充：挂肉架/腊肉串/木箱/路灯（两侧留通道，碰撞准确）
    const rackMat = new THREE.MeshStandardMaterial({ color:0x5a4230, roughness:0.8 });
    const meatMat = new THREE.MeshStandardMaterial({ color:0x7a2e22, roughness:0.35 });
    const fatMat = new THREE.MeshStandardMaterial({ color:0xe8d8b8, roughness:0.5 });
    const crateMat = new THREE.MeshStandardMaterial({ color:0x8a6a42, roughness:0.85 });
    const lampMat = new THREE.MeshStandardMaterial({ color:0xffc873, emissive:0xff9a3c, emissiveIntensity:0.7 });
    const spots = [[-19,34],[19,26],[-20,12],[20,2],[-19,-10],[19,-20],[-21,-30],[21,-34],[-9,18],[-24,44],[24,44]]; // 中路留空，出生点能直射Boss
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
      midGroup.add(rack);
      stage.colliders.push({ x, z, hw:1.9, hd:0.4, h:3.6, ry:(x>0?-1:1)*0.35 }); // OBB同挂肉架朝向(此前AABB拐角空气墙/对角穿模)
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.3,1.3,1.3), crateMat);
      crate.position.set(x+(x>0?2.6:-2.6), 0.65, z+1.6); crate.rotation.y = 0.4;
      crate.castShadow = true; midGroup.add(crate);
      stage.colliders.push({ x:crate.position.x, z:crate.position.z, hw:0.68, hd:0.68, h:1.3, ry:0.4 });
    } }
  if (midGroup) mergeByMaterial(midGroup); // 挂肉架99件按材质合并降draw calls
  // 二至七关场景已独立重建（scene2-7 自带中场），不再叠加共用中场道具层
  // reset props
  for (const b of stage.explosives) { b.visible = true; b.userData.hp = 30;
    b.userData.dead = false; }
  for (const c of stage.ammoCrates) { c.visible = true; c.userData.cool = 0; }
  G.pos.set(coopOn() ? (MP.net.role === 'host' ? -2.5 : 2.5) : 0, 1.72, 50); G.yaw = 0; G.pitch = 0;
  // Death-retry restores the pre-challenge snapshot (hp/armor/ammo);
  // a fresh challenge entry snapshots its starting values instead.
  // Gold is NOT snapshotted: existing death rule keeps earned gold.
  const snap = (G.restoreSnapshot && G.snapshot && G.snapshot.stage === G.stage)
    ? G.snapshot : null;
  G.restoreSnapshot = false;
  G.hp = snap ? clamp(lifeNum(snap.hp, 300), 1, 300) : 300; // 毒快照不带超上限血甲进关
  G.armor = snap ? clamp(lifeNum(snap.armor, 100), 0, 100) : clamp(save.armor ?? 100, 0, 100);
  G.stamina = 100; G.combo = 0; G.maxCombo = 0; G.reloadT = 0; G.reloadCues = null; G.ads = false; G.switchT = 0;
  clearPlayerStatus(); // 暂停重开/退菜单继续/新周目等不经结算的进关路径同样清残留
  G.fireBufferUntil = 0; G.adsQueued = false;
  G.switchQueued = -1; G.reloadQueued = false;
  // Reset every viewmodel transient: leftover adsAmt/FOV/recoil from a
  // death while ADS made the gun enter oversized, then shrink back.
  // Gun screen size itself is unchanged (hip 1.34 / ADS 1.662).
  G.adsAmt = 0; G.recoilGun = 0; G.recoilPitch = 0; G.recoilYaw = 0;
  G.bloom = 0; G.pumpT = 0; G.boltT = 0; G.glowPulse = 0; G.sprintAmt = 0; G.shake = 0;
  camera.fov = SET?.fov || 72; camera.updateProjectionMatrix();
  $('scope').style.display = 'none'; $('btn-aim').classList.remove('on');
  clearHurtFx(); // 满血开局画面干净,无红晕残留
  // 新战役/开始战斗：弹匣备弹重置初始（步枪30/180）；继续/下一关才保留进度。
  if (snap) { G.mag = [...snap.mag]; G.reserve = [...snap.reserve]; }
  else if (G.freshRun) { G.mag = WEAPONS.map((w,i) => magCap(i));
    G.reserve = INIT_RESERVE.map((v, i) => v + (G._resultBuy?.[i] || 0)); }
  G._resultBuy = null; // 结算页购买增量只兑现一次, 下一关/继续不重复加
  if (!snap) G.snapshot = { stage:G.stage, hp:clamp(lifeNum(G.hp, 300), 1, 300),
    armor:clamp(lifeNum(G.armor, 100), 0, 100),
    mag:[...G.mag], reserve:[...G.reserve] };
  // Snap every gun to hip size/pos so no ADS scale leaks into entry.
  moveSpeed = 0;
  for (const wm of weaponModels) { wm.scale.setScalar(1.34);
    wm.position.set(0.38, -0.35, -0.55); wm.rotation.set(0, 0, 0);
    wm.userData.lagX = 0; wm.userData.lagY = 0;
    wm.userData.lastYaw = 0; wm.userData.lastPitch = 0; } // 惯性残留不带进新关首帧
  switchWeapon(G.weapon, true);
  await setLoad(0.82, t('loadingTex'));
  // Fight starts only once every gun + FP limbs are installed, so the
  // first switch is instant with no old-gun/old-hand flash. Cap the wait
  // at the same 14s optional-layer deadline: a hung character-model
  // download previously trapped entry at 82% for 30s (watchdog retry
  // showing meanwhile); late install still swaps in mid-fight.
  if (window.__rwReady) await Promise.race([window.__rwReady,
    new Promise(r => setTimeout(r, 14000))]);
  await setLoad(0.86, t('ready'));
  const skillWarmCleanup = prewarmSkillFx(); // 技能首放建模/上传/编译移入加载期
  // Pre-compile shaders + upload textures behind the loading screen so the
  // first fight frame does not freeze compiling hundreds of materials.
  try { const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    if (!/swiftshader|software|llvmpipe/i.test(gpu))
      // 全场景预编译(含天空/枪/第一人称肢体/云层): 只编stage+boss时其余材质
      // 进关首帧才编译, 程序未就绪的物体不画, 只剩近白天空=加载完白屏一会。
      // 上限12s: 手机编几百材质常超旧2.5s上限, 超时才放行(仍有揭屏前预渲染兜底)。
      await Promise.race([renderer.compileAsync(scene, camera),
        new Promise(r => setTimeout(r, 12000))]); } catch {}
  await setLoad(0.95, t('ready'));
  const t0 = performance.now();
  while (assetsLoaded - assetsBaseLoaded < assetsTotal - assetsBaseTotal &&
         performance.now() - t0 < 3000 && !loadFailed) {
    await new Promise(r=>setTimeout(r,60)); }
  await setLoad(1, t('ready'));
  weatherSnap = true; // 加载中 snap 已被消耗, 进战斗首帧重新直接到位(雨天开局不再先晴后阴)
  // 揭屏前预渲染: 加载期间主循环不渲染(uiCovered), 画布是空的; 直接show(null)
  // 会先露出空/近白画布, 首帧编译上传多久就白多久。先等一帧让天气snap/相机/
  // 武器位姿在循环里到位, 再在加载屏后手动渲一整帧(含阴影/composer)并等它
  // 被合成呈现, 然后才隐藏加载屏, 露出的已是可玩画面。
  await nextFrame();
  try { if (!ctxLost) { renderer.shadowMap.needsUpdate = true;
      if ((currentCfg || QUALITY[quality]).bloom && composer) composer.render();
      else renderer.render(scene, camera);
      window.__preReveal = true; } } catch {}
  await nextFrame(); await nextFrame();
  skillWarmCleanup(); _skillWarmCleanup = null; // 预热对象回池, 不带进战斗
  if (buildCancelled()) return;
  resetInputs(); G.state = 'fight'; loadBuildDone = true;
  // 建关中到达的可靠 end(客机加载慢/房主已结算): 揭屏后立即结算, 不丢弃卡在已结算关
  if (MP.pendingEnd) { const pe = MP.pendingEnd; MP.pendingEnd = null;
    if (pe.stage === G.stage) endStage(pe.win); }
  MP.uiPause = false; settingsFromMenu = false; // 房主重开/切关时客机正开着联机暂停/菜单设置: 揭屏进新关不残留冻结输入与返回来源(布局/改绑由 show 清)
  // 上下文丢失期间构建完成: 不揭屏露出死画布+HUD, 留恢复屏等 restored 进战斗
  if (ctxLost) show('loading'); else show(null);
  updateHUD(); persist(); // 存档记录当前关; 加载期残留触摸不带进战斗
  if (MP.net?.connected) { MP.lastPong = performance.now(); MP.nextPingAt = 0;
    MP.heartbeatHoldUntil = performance.now() + 60000; } // 加载耗时不算心跳超时
  ensureAudio(); syncAudioVolumes();
  getAudio().setPaused(false); // 新关不继承暂停/客机冻结意图, 否则整关无声
  getAudio().stopAllVoices(0.05); if (bossAudio) bossAudio.stopAll(); // 上一关残留声不串新关
  getAudio().startAmbience(G.stage, { weather: SET.weather === false ? 'sunny' : weather.type, restart:true }); // 每关独立环境音，切关停旧; 本地关天气按晴起(同 audioOccT 口径)
  _weatherAudioOpts.type = SET.weather === false ? 'sunny' : weather.type; _weatherAudioOpts.stage = G.stage; getAudio().setWeatherAudio(_weatherAudioOpts);
  MP.guestSnd = { bossX:null, bossZ:null, stepAcc:0, atkAt:0 };
  MP.mateSnd = { x:null, z:null, stepAcc:0, reloading:0 };
  ensureAudio(); getBossAudio().preload(G.stage); getAudio().startMusic(G.stage, 'entrance'); // 登场音乐，平滑转战斗
  { const mySeq = stageBuildSeq; // 登场->战斗音乐: 暂停中到期不丢(此前恢复后整局卡登场音乐),
    const toBattle = () => { if (stageBuildSeq !== mySeq) return; // 重开/切关旧定时器不串新局
      if (G.state === 'pause') { setTimeout(toBattle, 500); return; }
      if (G.state === 'fight' && !bossState?.dead && !bossState?.phase2)
        getAudio().setMusicState('battle'); };
    setTimeout(toBattle, 2600); }
  banner(stageDef().boss[lang]); bossRoar('entrance'); G.shake = 0.35;
}

// ---------------- combat helpers ----------------
// 热路径 scratch: 只在同步调用内短暂持有, 调用方不得跨帧/跨回调保存引用
const _offV = new THREE.Vector3();
const _offY = (pos, dy) => { _offV.copy(pos); _offV.y += dy; return _offV; }; // burst/explosionFx 同步拷贝坐标
const _atV = new THREE.Vector3();
const _vAt = (x, y, z) => _atV.set(x, y, z);
// 模型/fx update opts 复用: 各模型 update 与 fx 同步读字段不保留引用(逐个核对),
// 每处全字段重写防残留; 不得跨帧保存这些对象。
const _EXP_KINDS = ['fire','coffee','venom','ice','honey','sun','eagle'];
const _fxKindOpts = { kind:'fire' };
const _impactOpts = { weapon:0, decal:true };
const _ambientOpts = { stage:1, weather:'sunny' };
const _weatherAudioOpts = { type:'sunny', stage:1, inFight:true };
const _bossOpts = { speed:0, attacking:false, phase2:false, weakExposed:false,
  jumping:false, jumpK:0, crouch:0, dead:false };
const setBossOpts = (speed, attacking, phase2, weakExposed, jumping, jumpK, crouch, dead) => {
  _bossOpts.speed = speed; _bossOpts.attacking = attacking; _bossOpts.phase2 = phase2;
  _bossOpts.weakExposed = weakExposed; _bossOpts.jumping = jumping;
  _bossOpts.jumpK = jumpK; _bossOpts.crouch = crouch; _bossOpts.dead = dead;
  return _bossOpts; };
const _curveCtx = { dt:0, moving:0, attacking:false, melee:false, cast:false,
  jumping:false, dead:false, deathK:0, phase2:false, weakExposed:false };
const setCurveCtx = (dt, moving, attacking, melee, cast, jumping, dead, deathK, phase2, weakExposed) => {
  _curveCtx.dt = dt; _curveCtx.moving = moving; _curveCtx.attacking = attacking;
  _curveCtx.melee = melee; _curveCtx.cast = cast; _curveCtx.jumping = jumping;
  _curveCtx.dead = dead; _curveCtx.deathK = deathK; _curveCtx.phase2 = phase2;
  _curveCtx.weakExposed = weakExposed; return _curveCtx; };
const _minionOpts = { speed:0, attacking:false };
const _playerOpts = { speed:0, dirF:1, dirS:0, ads:false, paper:false, weapon:0,
  sprint:false, hurt:0, dead:false, down:false, vy:0, recoil:0, switching:false,
  reloading:0, roll:false, airborne:false, reloadDur:0 };
const _weaponAnimOpts = { pumpK:0, boltK:0, rl:0, reloading:false };
const _boomV = new THREE.Vector3();
const _mateFxPos = { x:0, y:0, z:0 }, _mateGunOpts = { pos:_mateFxPos, refDistance:6, rolloffFactor:1 }; // 队友枪比 Boss 更快衰减, 远处不盖自己枪声
const _HOLE_SIZES = [0.26, 0.20, 0.36, 0.44, 0.34];
const _HOLE_COLORS = { concrete:0x9a8d7c, mud:0x8a6a4a, metal:0x777777, wood:0xb08a5e, glass:0xbfe0ea };
// 伤害数字 DOM 池: 每发命中不再 createElement + 独立 setInterval
const _dnPool = []; let _dnTimer = 0;
const _dnV = new THREE.Vector3();
function showHitmark() { const el = $('hitmark'); if (!el) return;
  el.style.opacity = 1; clearTimeout(el._t); // 连打续期: 此前每发独立定时器, 先发定时器把后发标记提前熄灭
  el._t = setTimeout(() => el.style.opacity = 0, 90); }
function dmgNum(worldPos, text, color='#ffe9b0', size=17) { if (typeof SET !== 'undefined' && !SET.dmgnum) return;
  if (!worldPos || ![worldPos.x, worldPos.y, worldPos.z].every(Number.isFinite)) return; // 毒坐标不占池显在默认位
  const v = _dnV.copy(worldPos).project(camera);
  if (!(v.z <= 1) || Math.abs(v.x) > 1.15 || Math.abs(v.y) > 1.15) return; // 身后/屏外不显
  let slot = null;
  for (const d of _dnPool) if (!d.active) { slot = d; break; }
  if (!slot) { if (_dnPool.length >= 40) return;
    const el = document.createElement('div'); el.className = 'dmgnum';
    $('dmgnums').appendChild(el); slot = { el, active:false, life:0, top:0 }; _dnPool.push(slot); }
  slot.active = true; slot.life = 0;
  slot.top = (-v.y*.5+.5)*innerHeight;
  const el = slot.el;
  el.textContent = text;
  el.style.left = (v.x*.5+.5)*innerWidth + 'px'; el.style.top = slot.top + 'px';
  el.style.color = color; el.style.fontSize = size + 'px'; el.style.opacity = 1;
  el.style.display = '';
  if (!_dnTimer) _dnTimer = setInterval(() => { let any = false;
    if ((G.state === 'pause' && !settingsFromMenu) || curScreen) return; // 伤害数字暂停/覆盖层(联机商店图鉴)冻结不飘走过期, 回战斗继续
    for (const d of _dnPool) { if (!d.active) continue; any = true; d.life += 50;
      d.top -= 2.2; d.el.style.top = d.top + 'px'; d.el.style.opacity = 1 - d.life/750;
      if (d.life > 750) { d.active = false; d.el.style.display = 'none'; } }
    if (!any) { clearInterval(_dnTimer); _dnTimer = 0; } }, 50);
}
const fx = [];
const flashLight = new THREE.PointLight(0xffa040, 0, 42, 1.8); scene.add(flashLight);
function spawnFx(mesh, life, grow, fade = 0.85) {
  mesh.material.transparent = true; mesh.material.depthWrite = false;
  scene.add(mesh); fx.push({ mesh, life, max: life, grow, fade,
    baseOpacity: mesh.material.opacity ?? 1, baseScale: mesh.scale.clone() });
}
function explosionFx(pos, scale = 1) { if (fxDetail) { _fxKindOpts.kind = _EXP_KINDS[G.stage-1]; fxDetail.explosionFx(pos, scale, _fxKindOpts); return; }
  scale = Number.isFinite(scale) ? clamp(scale, 0, 4) : 1;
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
function burst(pos, color, n=16, speed=7) { if (fxDetail) { fxDetail.burst(pos, color, n, speed); return; }
  if (!(n > 0)) return;
  n = Math.min(2048, Math.max(n >= 2 ? 2 : 1,
    Math.round(Math.min(n, 4096) * ((currentCfg||QUALITY[quality])?.particles ?? 1))));
  speed = Number.isFinite(speed) ? clamp(speed, 0, 120) : 7;
  const geo = new THREE.BufferGeometry(), pts = new Float32Array(n*3), vel = [];
  for (let i=0;i<n;i++){ pts.set([pos.x,pos.y,pos.z], i*3);
    vel.push(new THREE.Vector3((Math.random()-.5)*2, Math.random()*1.4, (Math.random()-.5)*2)
      .normalize().multiplyScalar(speed*(0.4+Math.random()))); }
  geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  const m = new THREE.Points(geo, new THREE.PointsMaterial({ color, size:0.24, map:softDotTex, transparent:true,
    blending: THREE.AdditiveBlending, depthWrite:false, alphaTest:0.01 })); // 圆点火花/烟，无小方块
  scene.add(m); particles.push({ mesh:m, vel, life:0.8 });
}
let breathT = 0, heartT = 0;
function breathSound(urgent) { // 呼吸急促/喘息：带通噪声吸气
  audioLog.push({ kind: urgent ? 'breath-urgent' : 'breath', t: performance.now() });
  noiseLayer({ dur: urgent ? .34 : .5, type:'bandpass', freq: urgent ? 950 : 700,
    freqEnd: urgent ? 520 : 420, vol: (urgent ? .20 : .10), q: 1.1, priority:6 }); }
function heartbeatSound() { audioLog.push({ kind:'heartbeat', t: performance.now() });
  toneLayer(64, 40, .16, 'sine', .55); toneLayer(58, 38, .13, 'sine', .4, .18); }
function hurtPlayer(dmg, fromX, fromZ, src) { if (!Number.isFinite(dmg) || dmg <= 0) return; // 毒伤害不毒化 hp/不回血/不秒杀
  if (src !== 'self' && src !== 'prescaled' && src !== 'dot') dmg *= ngFactors().dmg; // 新周目Boss/小弟伤害递增(自伤油桶/DoT致死判定不缩放)
  if (MP.downed) return;
  if (G.rollT > 0.13 || G.state !== 'fight' || bossState?.dead) return; // Boss死亡演出中不判负
  dmg *= DIFF.dm[normDiff(G.diff)];
  // 毒血甲自愈钳制: NaN 护甲此前吸收 NaN 使 hp 变 NaN 永生(HUD 却显示 0),
  // 负护甲反增伤害, 超上限血甲 HUD 显示钳制但实际吸收/承伤超额
  G.hp = clamp(lifeNum(G.hp, 300), 0, 300); G.armor = clamp(lifeNum(G.armor), 0, 100);
  const absorbed = src === 'dot' ? 0 : Math.min(G.armor, dmg * 0.6); // DoT 本就绕甲, 致死判定不得剥光护甲
  G.armor -= absorbed; G.hp -= dmg - absorbed;
  G.shake = Math.min(0.5, finNum(G.shake) + 0.18); // 毒震屏不毒化相机
  G.hurtT = Math.max(finNum(G.hurtT), 0.55); // 受伤踉跄+红晕模糊; 不缩短致盲(1.0/1.1)剩余时长
  if (typeof SET !== 'undefined' && SET.vibrate) navigator.vibrate?.(40);
  if (Number.isFinite(fromX) && Number.isFinite(fromZ)) { // 受击方向提示：弧形指示指向攻击来源（相对视角）; 毒坐标不亮指示
    const ang = Math.atan2(fromX - G.pos.x, fromZ - G.pos.z);
    let rel = ang - (G.yaw + Math.PI); while (rel > Math.PI) rel -= 2*Math.PI;
    while (rel < -Math.PI) rel += 2*Math.PI;
    const el = $('hitdir'); el.style.transform =
      `translate(-50%,-50%) rotate(${(-rel * 180/Math.PI).toFixed(1)}deg)`;
    el.style.opacity = 0.95; clearTimeout(el._t);
    el._t = setTimeout(() => el.style.opacity = 0, 750);
    audioLog.push({ kind:'hit-direction', t: performance.now() }); }
  breathSound(G.hp < 90);
  ensureAudio(); getAudio().playerHurt(); updateHUD();
  if (G.hp <= 0) {
    if (coopOn() && !MP.remoteDowned) { MP.downed = true; G.hp = 1; MP.downT = 0;
      MP.reviveT = 0; resetInputs(); G.switchQueued = -1; G.reloadQueued = false; // 倒地冻结输入+清排队意图, 救援后不自动切枪换弹
      _escT = 0; _stuckT = 0; _stuckAnchor = null; // 倒地不清脱困轻推: 倒地者被旧方向推着滑行
      G.ads = false; $('btn-aim').classList.remove('on'); $('scope').style.display = 'none';
      MP.net.send({ t:'downed', stage:G.stage, seq:++MP.downSeq }); // 带关卡: 跨关迟到不串关
      banner(coopT('你倒地了！等队友救援','You are down! Wait for revive'), 2600); updateHUD(); }
    else { if (coopOn() && MP.remoteDowned) MP.net.send({ t:'bothDown', stage:G.stage, seq:++MP.bothDownSeq }); // 双方倒地: 后倒者通知先倒者一起结算
      getAudio().playerDeath(); getAudio().setMusicState('death');
      getAudio().stopAmbience(1.2); endStage(false); } }
}
const mileSuffix = c => [10,25,50,100].includes(c)
  ? ' · ' + (lang==='zh' ? {10:'10连 · 疾风',25:'25连 · 熟手',50:'50连 · 破绽',100:'100连 · 革命之怒'}[c]
                          : {10:'10 Combo · Gale',25:'25 Combo · Adept',50:'50 Combo · Weak',100:'100 Combo · Revolutionary Wrath'}[c]) : '';
// 里程碑横幅刚报就被二阶段/死亡 urgent 横幅抢占清队列: 新鲜里程碑合并进
// urgent 文案不吞(房主同帧 combo 恰为里程碑; 客机快照晚到 combo 可已越过)。
const freshMileSuffix = (comboEq = false) => {
  if (![10,25,50,100].includes(G._mileCombo) ||
      (comboEq && G.combo !== G._mileCombo) ||
      performance.now() - (G._mileAt || 0) >= 1600) return '';
  const s = mileSuffix(G._mileCombo); G._mileCombo = 0; G._mileAt = 0; return s; };
function addCombo() { // 毒连击自愈: NaN/负数/小数此前永久毒化(奖励永不触发/横幅永不报)
  if (MP.downed) return; // 倒地者不涨连击: 连锁/回执迟到击杀只发金币, 窗口照常衰减
  G.combo = Math.min(9999, Math.max(0, Math.floor(finNum(G.combo))) + 1); // 大有限毒连击钳回联机同步上限
  G.maxCombo = Math.min(9999, Math.max(Math.max(0, Math.floor(finNum(G.maxCombo))), G.combo));
  G.comboT = G.combo >= 25 ? 2.5 : 2.0; // 25连熟手窗口2.5s
  const newAch = G.combo >= 50 && grantAch('combo50', true);
  if ([10,25,50,100].includes(G.combo)) { G._mileCombo = G.combo; G._mileAt = performance.now();
    banner((lang==='zh' ? {10:'10连 · 疾风 移速+10%',25:'25连 · 熟手 换弹+25%',50:'50连 · 破绽 弱点×5',100:'100连 · 革命之怒'}[G.combo]
                       : {10:'10 Combo · Gale +10% speed',25:'25 Combo · Adept +25% reload',50:'50 Combo · Weak x5',100:'100 Combo · Revolutionary Wrath'}[G.combo])
      + (newAch ? ' · ' + achBannerText('combo50') : ''), newAch ? 2200 : 1600); }
  else if (newAch) banner(achBannerText('combo50'), 2200); }

// 命中减速(用户2026-12-20): 五枪命中都触发, 刷新不叠加; 只减移动, 不影响技能/冷却/攻击。
// 冷冻枪冻结更强, 与命中减速取更强者不叠乘。数值集中在此可调。
const HIT_SLOW = { minionMul:0.65, minionDur:0.8, bossMul:0.85, bossDur:0.6,
  freezeMul:0.55, freezeDur:1.2 };
const bossSlowMul = () => Math.min(bossState?.hitSlowT > 0 ? HIT_SLOW.bossMul : 1,
  bossState?.freezeT > 0 ? HIT_SLOW.freezeMul : 1);
const minionSlowMul = mn => Math.min(mn.hitSlowT > 0 ? HIT_SLOW.minionMul : 1,
  mn.freezeT > 0 ? HIT_SLOW.freezeMul : 1);
// 减速视觉: 脚下蓝白小圈(冻结更亮), 共享几何/材质不逐帧新建, 无技能名字幕
const _slowRingGeo = new THREE.RingGeometry(0.78, 1, 36);
const _slowRingMat = new THREE.MeshBasicMaterial({ color:0x9fd4f2, transparent:true,
  opacity:0.55, depthWrite:false, side:THREE.DoubleSide });
const _freezeRingMat = new THREE.MeshBasicMaterial({ color:0xd8f4ff, transparent:true,
  opacity:0.8, depthWrite:false, side:THREE.DoubleSide });
let _bossSlowRing = null;
function updateBossSlowRing() {
  if (!_bossSlowRing) { _bossSlowRing = new THREE.Mesh(_slowRingGeo, _slowRingMat);
    _bossSlowRing.rotation.x = -Math.PI/2; _bossSlowRing.scale.setScalar(3.4);
    _bossSlowRing.renderOrder = 2; scene.add(_bossSlowRing); }
  const on = bossState && !bossState.dead &&
    (bossState.hitSlowT > 0 || bossState.freezeT > 0);
  _bossSlowRing.visible = !!on;
  if (on) { _bossSlowRing.position.set(bossState.pos.x, 0.07, bossState.pos.z);
    _bossSlowRing.material = bossState.freezeT > 0 ? _freezeRingMat : _slowRingMat; }
}
function minionSlowRing(mn) { // 挂小弟组(池复用), 随模型移动
  if (!mn._slowRing) { mn._slowRing = new THREE.Mesh(_slowRingGeo, _slowRingMat);
    mn._slowRing.rotation.x = -Math.PI/2; mn._slowRing.position.y = 0.05;
    mn._slowRing.scale.setScalar(0.95); mn._slowRing.renderOrder = 2;
    mn.model.group.add(mn._slowRing); }
  return mn._slowRing;
}
function updateMinionSlowRing(mn) {
  const on = !mn.dead && (mn.hitSlowT > 0 || mn.freezeT > 0);
  const ring = minionSlowRing(mn); ring.visible = !!on;
  if (on) ring.material = mn.freezeT > 0 ? _freezeRingMat : _slowRingMat;
}
function triggerPhase2() { // 二阶段恰好一次: 横幅+怒吼+半血召唤(满员不吞, updateBoss 腾位补召)
  if (!bossState || bossState.phase2 === true || bossState.dead) return;
  bossState.phase2 = true; banner(stageDef().lines[lang].half + freshMileSuffix(true), 2000, true); bossRoar('phase2');
  // 出场未落地不半血召唤(同近战/远程/跃砸出场门控): halfSummoned 保持
  // false, updateBoss 落地后补召不吞
  if (!(bossState.entranceT > 0) && bossState.halfSummoned !== true && summonMinions(2) > 0)
    bossState.halfSummoned = true; }
function damageBoss(dmg, pos, kind, weapon = G.weapon, byGuest = false) {
  if (!bossState || !Number.isFinite(dmg) || dmg <= 0) return; // 毒伤害不毒化/回血/刷连击
  if (bossState.dead === true) return; bossState.dead = false; // 毒 dead 字符串('false')不得假死挡伤害
  if (bossState.phase2 !== true) bossState.phase2 = false; // 毒标志('false'字符串)不得挡二阶段触发
  if (coopGuest() && kind !== 'boom') { const fc = MP.fireCtx || { w:G.weapon, lv:upgLvl(G.weapon,0), combo:G.combo };
    MP.claim++;
    MP.net.send({ t:'claim', stage:G.stage, seq:MP.claim, dmg, part:kind, w:fc.w, lv:fc.lv, combo:G.combo, // 该弹丸结算时连击: 霰弹跨50连后弹丸已按x5算, 带开火前连击会被房主上限钳掉
      dist:pos ? G.pos.distanceTo(pos) : 20, x:pos?.x ?? bossState.pos.x, y:pos?.y ?? 3, z:pos?.z ?? bossState.pos.z });
    addCombo(); dmgNum(pos, (kind==='weak' ? t('weak')+' ' : kind==='head' ? t('head')+' ' : '') + Math.round(dmg), kind==='weak' ? '#ff9933' : kind==='head' ? '#ff6655' : '#ffe9b0', kind==='weak' ? 23 : 17);
    showHitmark();
    updateHUD(); return; }
  if (coopHost()) { if (byGuest) MP.aggroGuest = finNum(MP.aggroGuest) + dmg;
    else MP.aggroHost = finNum(MP.aggroHost) + dmg; } // 客机伤害只涨客机仇恨(此前双计, Boss 索敌偏房主)
  bossState.max = bossLegitMax(); // 大有限/极小毒 max 同自愈: 此前只修 NaN/<=0, 阈值/HUD 全错
  bossState.hp = clamp(finNum(bossState.hp, bossState.max), 0, bossState.max) - dmg; // 毒血入口自愈: 帧间申领/油桶伤害不被 NaN 吞掉
  bossState.hitFlash = 0.12;
  if (weapon >= 0 && weapon <= 4) { bossState.hitSlowT = HIT_SLOW.bossDur; // 命中减速-15%/0.6s刷新不叠加
    if (weapon === 4) bossState.freezeT = HIT_SLOW.freezeDur; } // 冷冻枪冻结更强, 取强不叠乘
  if (performance.now() - (bossState.lastHurtSnd || 0) > 380) { bossState.lastHurtSnd = performance.now();
    ensureAudio(); getBossAudio().hurt(G.stage, bossPos3()); } if (!(bossState.hitReactT > 0)) bossState.hitReactT = bossState.hitReactDur = kind === 'weak' ? 0.3 : 0.18; if (bossCurve) bossCurve.hit(); if (!byGuest) addCombo(); // 客机申领连击算客机自己的, 不涨房主连击 // 受击动作+连击(后仰冷却: 连射不重置相位抽搐; addCombo 曾被行尾注释吞掉, 单人/房主打 Boss 不涨连击)
  burst(pos, kind === 'weak' ? 0xffb03a : 0xff6a3a, kind === 'weak' ? 22 : 10, 8);
  dmgNum(pos, (kind==='weak' ? t('weak')+' ' : kind==='head' ? t('head')+' ' : '') + Math.round(dmg),
    kind==='weak' ? '#ff9933' : kind==='head' ? '#ff6655' : '#ffe9b0', kind==='weak' ? 23 : 17);
  showHitmark();
  if (!bossState.phase2 && bossState.hp <= bossState.max/2 && bossState.hp > 0)
    triggerPhase2();
  updateHUD();
  if (bossState.hp <= 0) { bossState.dead = true; bossState.deathT = 2.8; bossState.cast = null;
    bossState.entranceT = 0; bossState.jumping = false; bossState.jumpK = 0; bossState.crouch = 0; bossState.weakT = 0; // 出场/跃空/弱点残留不带进死亡演出与快照
    if (bossState.melee) { scene.remove(bossState.melee.mesh, bossState.melee.edge); bossState.melee = null; } // 近战预警不残留死亡演出/客机快照 (此前整段被行尾注释吞掉)
    if (bossState._pounceTel) { scene.remove(bossState._pounceTel.mesh, bossState._pounceTel.edge); bossState._pounceTel = null; }
    // 致命一击恰跨连击里程碑: 里程碑横幅同帧被死亡横幅覆盖, 合并显示不吞
    const mile = freshMileSuffix(true); // 致命一击恰跨里程碑合并, 陈旧里程碑不重报
    banner(stageDef().lines[lang].death + mile, 2400, true); bossRoar('death'); boomSound(1.1, bossState.pos); G.shake = 0.5;
    burst(_offY(bossState.pos, 5), 0xff7722, 60, 12); }
}
function damageMinion(m, dmg, pos, kind, byGuest = false, weapon = G.weapon) {
  if (m.dead === true || !Number.isFinite(dmg) || dmg <= 0) return; m.dead = false; // 毒字符串 dead 不挡伤害 // 毒伤害不毒化/回血/刷连击 // 尸体不刷连击/不重复结算(霰弹同帧多弹丸/重复申领同路)
  if (coopGuest() && !byGuest) { const fc = MP.fireCtx || { w:G.weapon, lv:upgLvl(G.weapon,0), combo:G.combo };
    MP.claim++; const gp = m.model.group.position;
    MP.net.send({ t:'claimMin', stage:G.stage, seq:MP.claim, dmg, part:kind, w:fc.w, lv:fc.lv, combo:G.combo,
      dist:pos ? G.pos.distanceTo(pos) : 20, mx:gp.x, mz:gp.z,
      x:pos?.x ?? gp.x, y:pos?.y ?? 2, z:pos?.z ?? gp.z });
    if (!bossState?.dead) addCombo(); // 死亡演出客机打小弟不刷连击(与小弟停手口径一致)
    dmgNum(pos, (kind==='head' ? t('head')+' ' : '') + Math.round(dmg), kind==='head' ? '#ff6655' : '#cfe8a8', kind==='head' ? 19 : 15);
    showHitmark();
    updateHUD(); return; }
  if (coopHost()) { if (byGuest) MP.aggroGuest = finNum(MP.aggroGuest) + dmg * 0.5;
    else MP.aggroHost = finNum(MP.aggroHost) + dmg * 0.5; } // 打小弟仇恨归行动者 (此前只有客机申领记, 房主打小弟不涨仇恨不对称)
  m.hp = clamp(finNum(m.hp, finNum(m.max, 1)), 0,
    Number.isFinite(m.max) && m.max > 0 ? m.max : Math.max(1, finNum(m.hp, 1))) - dmg; // 毒血入口自愈同 Boss
  if (!(m.hitReactT > 0)) m.hitReactT = m._hitReactDur = kind === 'head' ? 0.28 : 0.18; if (!byGuest && !bossState?.dead) addCombo(); // 同上: 客机杀小弟不涨房主连击 // 受击动作(冷却内不重置防抽搐)
  if (weapon >= 0 && weapon <= 4) { m.hitSlowT = HIT_SLOW.minionDur; // 命中减速-35%/0.8s刷新不叠加
    if (weapon === 4) m.freezeT = HIT_SLOW.freezeDur; } // 冷冻枪冻结更强, 取强不叠乘
  dmgNum(pos, (kind==='head' ? t('head')+' ' : '') + Math.round(dmg),
    kind==='head' ? '#ff6655' : '#cfe8a8', kind==='head' ? 19 : 15);
  burst(pos, 0xff6a3a, kind==='head' ? 14 : 8, 7);
  const md = Math.hypot(G.pos.x-m.model.group.position.x, G.pos.z-m.model.group.position.z);
  if (m.hp > 0 && performance.now() - (m.lastSqueal || 0) > 450) {
    m.lastSqueal = performance.now(); minionScreech('hurt', md, pos); }
  showHitmark();
  if (m.hp <= 0 && !m.dead) { m.dead = true; m.deathT = 0.8;
    const bossDead = !!bossState?.dead; // 死亡演出击杀小弟只倒地不发金币/成就/掉落(此前2.8s内可刷)
    // 客机连锁中途断线: 无连接不抛错中断爆炸, 金币不转房主;
    // 断线宽限期客机击杀金币排队, 重连 resume/start 后补发回执(此前直接丢, 首杀成就永不归客机)
    if (!bossDead && byGuest) { const gn = ngGold(200 + 50 * (G.stage - 1));
      if (MP.net?.connected) { MP.goldSeq = (MP.goldSeq || 0) + 1;
        MP.net.send({ t:'gold', n:gn, seq:MP.goldSeq }); }
      else MP._pendingGuestGold = Math.min(999999999,
        Math.max(0, finNum(MP._pendingGuestGold)) + gn); }
    else if (!bossDead) { G.gold = Math.min(999999999, dispGold(G.gold) + ngGold(200 + 50 * (G.stage - 1))); m._newAch = grantAch('first-kill', true) ? 'first-kill' : null; } minionScreech('death', md, pos); // 小弟金币第一关200往后每关+50（用户2026-12-15定）
    if (!bossDead && Math.random() < 0.55) { // 掉落补给包：弹药+生命
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.55,0.35,0.55),
        new THREE.MeshStandardMaterial({ color:0x3f7a34, emissive:0x1d5a18, emissiveIntensity:0.7 }));
      mesh.position.copy(m.model.group.position).setY(0.35); scene.add(mesh);
      drops.push({ mesh, t:25 }); }
    burst(pos, 0xa83226, 26, 8); beep(220, 60, 0.35, 'triangle', 0.16);
    const hadRich = Array.isArray(save.ach) && save.ach.includes('rich'); updateHUD(); // rich 可能在此锁定
    const newRich = !hadRich && Array.isArray(save.ach) && save.ach.includes('rich');
    if (m._newAch || newRich) banner([m._newAch && achBannerText(m._newAch),
      newRich && achBannerText('rich')].filter(Boolean).join(' · '), 2200);
    m._newAch = null; } // 首杀/rich toast 同帧合并, 不互相覆盖
}
// 拾取发放统一口径: 备弹毒值(NaN/负数)此前 +50 后仍 NaN/欠账, HUD 显示 0
// 却永远装不上弹; 基数按显示口径钳制, 上限同 persist 的 999999999 防幻影弹
const grantReserve = (i, amt) => { const before =
    Math.min(999999999, Math.max(0, finNum(G.reserve[i])));
  G.reserve[i] = Math.min(999999999, before + amt);
  return G.reserve[i] - before; }; // 返回实际增量: 全满时调用方不消耗补给
const grantDropHp = () => { G.hp = clamp(lifeNum(G.hp, 300) + 40, 0, 300); };
const barrelHp = b => clamp(finNum(b.userData.hp, 30), 0, 30); // 毒 hp 桶此前永不引爆
function explodeBarrel(b, byGuest = false) {
  if (b.userData.dead === true) return; b.userData.dead = false; // 毒字符串不挡引爆
  if (coopGuest()) { coopExplodeVisual(b); return; }
  if (G.state !== 'fight') return; // 结算/菜单后迟到连锁不得再结算金币/掉落/伤害
  b.userData.dead = true; b.visible = false;
  const pos = _boomV.copy(b.position); pos.y += 0.6;
  burst(pos, 0xff7722, 70, 14); burst(pos, 0xffcf3d, 40, 10); explosionFx(pos, 1.25); boomSound(1, pos);
  G.shake = Math.min(0.7, finNum(G.shake) + 0.3); // 毒震屏不毒化相机
  const fall = (d, r, center, edge) => d >= r ? 0 : center + (edge-center) * (d/r);
  // 客机打爆的连击归客机: 按单机 addCombo 同口径计数(伤 Boss/小弟各+1,
  // Boss 被本桶炸死后小弟不再计), 随 expBoom 回执客机逐个 addCombo;
  // 此前只回金币不回连击, 客机油桶连击恒 0 与注释口径不符
  let comboN = 0;
  if (bossState && !bossState.dead) { const d = bossState.pos.distanceTo(b.position);
    const dmg = fall(d, 10, 400, 180);
    if (dmg) { comboN++; damageBoss(dmg, pos, 'boom', -1, byGuest); } } // 爆炸物非枪击, 不触发命中减速
  for (const m of minions) if (!m.dead) { const d = m.model.group.position.distanceTo(b.position);
    const dmg = fall(d, 8, 400, 160);
    if (dmg) { if (!bossState?.dead) comboN++;
      damageMinion(m, dmg, pos, undefined, byGuest, -1); } } // 客机打爆油桶: 小弟金币回执客机, 不进房主金币/连击
  if (coopHost()) { MP.expBoomSeq = (MP.expBoomSeq || 0) + 1;
    MP.net.send({ t:'expBoom', stage:G.stage, seq:MP.expBoomSeq,
      i:stage.explosives.indexOf(b), combo:byGuest ? comboN : 0 }); } // 带序号: 重开后旧爆炸重放不炸新桶
  // 客机自伤只由 expBoom 的 coopExplodeVisual 按同款衰减自判一次;
  // 此前房主再发 flat22 hurt, 客机贴桶吃双份伤害。
  const dp = G.pos.distanceTo(b.position), pd = fall(dp, 6, 30, 8);
  if (pd) hurtPlayer(pd, undefined, undefined, 'self');
  const stageRef = stage;
  for (const other of stage.explosives) // 连锁
    if (other !== b && other.userData.dead !== true && other.position.distanceTo(b.position) < 6.5) {
      const chain = () => setTimeout(() => {
        if (stage !== stageRef || G.state === 'result' || G.state === 'menu') return;
        if (G.state === 'pause') { chain(); return; } // 暂停冻结连锁, 恢复再爆
        explodeBarrel(other, byGuest); }, 260); // 连锁归属跟首爆一致
      chain(); }
}
const SUMMON_FORM = [ // 召唤阵型逐 Boss 专属(相对 Boss 朝向的角度/距离), 小弟模型本就逐关不同
  [[-1.35, 9], [1.35, 9]],        // 1 腊味: 两侧夹击
  [[-0.32, 10], [0.32, 10]],      // 2 咖啡: 正面双锅炉工并排推进
  [[2.7, 8], [-2.7, 8]],          // 3 蛤蟆: 身后毒池跃出
  [[-0.85, 11], [0.85, 11]],      // 4 老虎: 左右包抄扑袭位
  [[-1.57, 6], [1.57, 6]],        // 5 巨熊: 贴身左右护卫蜂
  [[-0.55, 9], [0.55, 9]],        // 6 肥猪: 仪仗队前排
  [[2.45, 10], [-2.45, 10]] ];    // 7 沙皇: 身后卫队仪仗
function summonMinions(n) {
  if (!bossState || bossState.dead || G.state !== 'fight') return 0; // Boss 死/结算后迟到召唤不复活小弟
  n = clamp(Math.floor(finNum(n)), 0, 3); // 毒数量不召
  const form = SUMMON_FORM[G.stage - 1];
  let spawned = 0;
  for (let i=0;i<n && minions.filter(m=>!m.dead).length < 3;i++) {
    const mn = obtainMinion(); const [off, dd] = form[i % form.length];
    const a = bossState.yaw + off, gp = mn.model.group.position;
    gp.set(bossState.pos.x + Math.sin(a)*dd, 0, bossState.pos.z + Math.cos(a)*dd);
    collide(gp, 0.9);
    // 落点解碰撞: collide 推出后仍可能压进相邻建筑(四关实证), 螺旋找空位
    if (pointBlocked(gp.x, gp.z, 0.9)) {
      const ox = gp.x, oz = gp.z; let placed = false;
      for (const r of [1.5, 3, 4.5, 6]) { for (let k = 0; k < 8 && !placed; k++) {
        gp.set(ox + Math.cos(k * Math.PI / 4) * r, 0, oz + Math.sin(k * Math.PI / 4) * r);
        collide(gp, 0.9);
        if (!pointBlocked(gp.x, gp.z, 0.9)) placed = true; }
        if (placed) break; }
      if (!placed) gp.set(ox, 0, oz); }
    // 不贴脸出生: 落点压在玩家身上时沿远离方向推到 3.6m 外再解碰撞
    const players = [G.pos];
    if (coopHost() && coopRemoteFresh()) players.push(MP.remote);
    for (const pp of players) { const dx = gp.x - pp.x, dz = gp.z - pp.z;
      const d = Math.hypot(dx, dz);
      if (d < 3.6) { const ux = d > 0.01 ? dx / d : Math.sin(a), uz = d > 0.01 ? dz / d : Math.cos(a);
        gp.x = pp.x + ux * 3.6; gp.z = pp.z + uz * 3.6; collide(gp, 0.9); } }
    // 贴脸推开后被墙推回 (压墙/仍贴脸) 再螺旋找空位, 不卡墙内不压脸出生
    if (pointBlocked(gp.x, gp.z, 0.9) ||
        players.some(pp => Math.hypot(gp.x - pp.x, gp.z - pp.z) < 3)) {
      const ox = gp.x, oz = gp.z; let placed = false;
      for (const r of [1.5, 3, 4.5, 6, 9]) { for (let k = 0; k < 8 && !placed; k++) {
        gp.set(ox + Math.cos(k * Math.PI / 4) * r, 0, oz + Math.sin(k * Math.PI / 4) * r);
        collide(gp, 0.9);
        if (!pointBlocked(gp.x, gp.z, 0.9) &&
            players.every(pp => Math.hypot(gp.x - pp.x, gp.z - pp.z) >= 3)) placed = true; }
        if (placed) break; }
      if (!placed) { gp.set(ox, 0, oz); collide(gp, 0.9); } }
    mn._lastPos = { x:gp.x, z:gp.z };
    scene.add(mn.model.group);
    burst(_offY(gp, 1.2), 0xffa03a, 16, 5); // 出生爆点预警, 不凭空 pop-in
    const hp = Math.round(stageDef().hp * DIFF.hp[normDiff(G.diff)] * ngFactors().hp / 16); // 小弟血量=缩放后Boss十六分之一
    mn.hp = hp; mn.max = hp; mn.atkCD = 0.6; // 出生宽限: 落地先嘶吼亮相, 不入圈即打
    minions.push(mn); spawned++; }
  if (spawned > 0) { const d0 = bossState ? Math.hypot(G.pos.x-bossState.pos.x, G.pos.z-bossState.pos.z) : 30;
    skillImpactSound(bossState?.pos.x ?? 0, bossState?.pos.z ?? 0, 0.7, 'summon'); } // 小弟落地嘶叫; 满员一只没召出不空响
  return spawned;
}

// ---------------- upgrades / shop (武器2.0 五线: 伤害/稳定性/精准度/换弹/弹匣) ----------------
const stats = w => effectiveStats(dispWeapon(w), save.upg); // 战斗与工作台共用生效属性,毒下标回步枪不崩
const upgLvl = (w,l) => normalizeUpg(save.upg)[w][l];
const magCap = w => stats(w).mag;
// tracer pool
const tracers = [];
for (let i=0;i<20;i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012,0.012,1,6),
  new THREE.MeshBasicMaterial({ color:0xffd27a, transparent:true, opacity:0,
    blending:THREE.AdditiveBlending, depthWrite:false }));
  m.visible = false; scene.add(m); tracers.push({ mesh:m, life:0 }); }
let tracerIdx = 0;
const _trDir = new THREE.Vector3(), _trFrom = new THREE.Vector3(),
      _trTo = new THREE.Vector3(), _upY = new THREE.Vector3(0,1,0);
function spawnTracer(toPoint) {
  const dir = camera.getWorldDirection(_trDir);
  const from = _trFrom.copy(G.pos); from.y -= 0.08; from.addScaledVector(dir, 1.2);
  const to = toPoint ? _trTo.copy(toPoint) : _trTo.copy(from).addScaledVector(dir, 42); // 曳光到实际命中点
  const tr = tracers[tracerIdx++ % tracers.length];
  tr.mesh.position.copy(from).add(to).multiplyScalar(0.5);
  tr.mesh.scale.set(1, from.distanceTo(to), 1);
  tr.mesh.quaternion.setFromUnitVectors(_upY, to.sub(from).normalize());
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
const _shRight = new THREE.Vector3(), _shPos = new THREE.Vector3();
function ejectShell() {
  const w = G.weapon;
  const right = _shRight.set(Math.cos(G.yaw),0,-Math.sin(G.yaw));
  // 抛壳点随朝向(右+前方), 此前激光/冷冻能量碎片固定世界轴偏移, 转身后偏到身侧/身后
  _shPos.copy(G.pos).addScaledVector(right, 0.28);
  _shPos.x += -Math.sin(G.yaw) * 0.35; _shPos.z += -Math.cos(G.yaw) * 0.35;
  if (w >= 3) { // laser/freeze: energy shards, no brass
    _shPos.y -= 0.1;
    burst(_shPos, w===3?0x7ae0ff:0xa8e6ff, 4, 2.5); return; }
  const sh = shells[shellIdx++ % shells.length];
  sh.mesh.position.copy(_shPos); sh.mesh.position.y -= 0.12;
  sh.mesh.scale.setScalar(w===0 ? 1 : w===1 ? 1.9 : 1.6); // 步枪小/霰弹大红/狙击大
  sh.mesh.material.color.set(w===1 ? 0xa8231c : 0xc9973f);
  sh.vel.copy(right).multiplyScalar(1.6 + Math.random()*0.7);
  sh.vel.y = 2.0 + Math.random()*0.8;
  sh.rot.set(Math.random()*14, Math.random()*14, Math.random()*14);
  sh.life = 1.15; sh.landed = false; sh.weapon = w; sh.mesh.visible = true; // 落地声按开枪武器, 切枪后不串能量碎片声
}
// ---- weapon animation props: detailed mag/shell/cell + action parts ----
// 换弹/切枪/射击动作件:弹匣(带肋纹底板)/红色霰弹壳/能量电池/冰罐 +
// 拉机柄/泵动护木/拉栓/能量环。只在动画期间可见,常驻零开销。
const MAG_HOME = [[0,-0.20,-0.08,0.28],[0,-0.105,-0.02,0],[0,-0.16,-0.06,-0.10],
                  [0,-0.145,-0.04,0],[0,-0.16,-0.05,0.12]];
function makeWeaponAnimProps(i) {
  const grp = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color:0x2c2c30, roughness:0.42, metalness:0.55 });
  const mag = new THREE.Group();
  let magMat = dark;
  if (i === 1) { // 红色大壳 + 黄铜底座
    magMat = new THREE.MeshStandardMaterial({ color:0xb02318, roughness:0.4 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.026,0.026,0.085,14), magMat);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.028,0.028,0.028,14),
      new THREE.MeshStandardMaterial({ color:0xc9973f, roughness:0.3, metalness:0.85 }));
    base.position.y = -0.055; mag.add(body, base);
  } else if (i === 3 || i === 4) { // 能量电池 / 冰罐(发光,充能时渐亮)
    magMat = new THREE.MeshStandardMaterial({ color:i===3?0x18c8ee:0x9fd4e8, roughness:0.25,
      emissive:i===3?0x18c8ee:0x7fc4e8, emissiveIntensity:0.9 });
    const cell = new THREE.Mesh(new THREE.CapsuleGeometry(0.040,0.11,6,14), magMat);
    cell.rotation.x = Math.PI/2; mag.add(cell);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.043,0.010,8,20), dark);
    ring.position.z = 0.05; mag.add(ring);
    const ring2 = ring.clone(); ring2.position.z = -0.05; mag.add(ring2);
  } else { // 步枪/狙击弹匣:匣身+肋纹+底板
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.052,i===0?0.19:0.21,i===0?0.135:0.105), dark);
    mag.add(body);
    for (let k=0;k<3;k++) { const rib = new THREE.Mesh(new THREE.BoxGeometry(0.058,0.014,i===0?0.142:0.112), dark);
      rib.position.y = -0.05 + k*0.05; mag.add(rib); }
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.062,0.022,i===0?0.148:0.118),
      new THREE.MeshStandardMaterial({ color:0x1c1c20, roughness:0.5 }));
    plate.position.y = i===0 ? -0.105 : -0.115; mag.add(plate);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.046,0.03,0.07),
      new THREE.MeshStandardMaterial({ color:0xc9973f, roughness:0.35, metalness:0.7 }));
    tip.position.y = i===0 ? 0.105 : 0.115; mag.add(tip); // 露出的子弹头
  }
  const [hx,hy,hz,hrx] = MAG_HOME[i];
  mag.position.set(hx,hy,hz); mag.rotation.x = hrx; mag.scale.setScalar(1.3); mag.visible = false;
  grp.add(mag);
  // 动作件:拉机柄/泵动护木/拉栓/能量环
  const act = new THREE.Group(); let actMat = dark;
  if (i === 0) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.11,0.022,0.035), dark);
    bar.position.set(0,0.085,0.30); act.add(bar); }
  else if (i === 1) { actMat = new THREE.MeshStandardMaterial({ color:0x7a5230, roughness:0.75 });
    const pump = new THREE.Mesh(new THREE.CapsuleGeometry(0.060,0.22,6,14), actMat);
    pump.rotation.x = Math.PI/2; pump.scale.set(0.95,1,1); pump.position.set(0,-0.032,-0.44);
    act.add(pump);
    for (let k=0;k<5;k++) { const gr = new THREE.Mesh(new THREE.TorusGeometry(0.058,0.007,6,18),
      new THREE.MeshStandardMaterial({ color:0x4a3420, roughness:0.8 }));
      gr.position.set(0,-0.032,-0.53+k*0.045); act.add(gr); } }
  else if (i === 2) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.009,0.009,0.09,10), dark);
    arm.rotation.z = 1.15; arm.position.set(0.055,0.015,0.235); act.add(arm);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.023,14,10),
      new THREE.MeshStandardMaterial({ color:0x3a3a40, roughness:0.35, metalness:0.6 }));
    knob.position.set(0.095,-0.012,0.235); act.add(knob); }
  else { actMat = new THREE.MeshStandardMaterial({ color:i===3?0x18c8ee:0x9fd4e8,
      emissive:i===3?0x18c8ee:0x7fc4e8, emissiveIntensity:1.2, roughness:0.3 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.058,0.011,8,24), actMat);
    ring.position.set(0,0,-0.02); act.add(ring); }
  act.visible = false; grp.add(act);
  grp.userData = { mag, act, magMat, actMat };
  return grp;
}
const makeReloadProp = i => makeWeaponAnimProps(i).userData.mag; // 兼容旧引用
// 动画轨道:关键帧 smoothstep 插值,位置/速度连续无跳变
const sstep = (a,b,x) => { const t = clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
const track = (p, pts) => { if (p <= pts[0][0]) return pts[0][1];
  for (let i=1;i<pts.length;i++) if (p <= pts[i][0]) {
    const [p0,v0] = pts[i-1], [p1,v1] = pts[i];
    return v0 + (v1-v0) * sstep(p0,p1,p); }
  return pts[pts.length-1][1]; };
const easeOutBack = x => { const c = 1.35; return 1 + (c+1)*Math.pow(x-1,3) + c*Math.pow(x-1,2); };
const TR_SHELL_Y = [[0,-0.30],[0.20,-0.02],[0.42,0.035],[0.62,-0.02],[1,-0.30]];
const TR_SHELL_Z = [[0,0.06],[0.20,0],[0.62,0],[1,0.06]];
const TR_RL_Y = [[0,0],[0.16,0],[0.34,-0.17],[0.50,-0.30],[0.66,-0.20],[0.76,0],[0.82,-0.02],[0.88,0],[1,0]];
const TR_RL_Z = [[0,0],[0.16,0],[0.34,0.045],[0.50,0.07],[0.66,0.03],[0.76,0],[1,0]];
const TR_ROCK = [ [[0,0],[0.16,0],[0.30,0.48],[0.50,0.22],[0.66,-0.30],[0.76,0],[1,0]],
                  null,
                  [[0,0],[0.16,0],[0.34,0.18],[0.66,-0.12],[0.76,0],[1,0]],
                  [[0,0],[0.16,0],[0.34,0.30],[0.66,-0.18],[0.76,0],[1,0]],
                  [[0,0],[0.16,0],[0.34,0.30],[0.66,-0.18],[0.76,0],[1,0]] ];
const _supPosV = new THREE.Vector3(), _boundPosV = new THREE.Vector3(),
      _firePosV = new THREE.Vector3(), _atBoltV = new THREE.Vector3();
const _zeroV = new THREE.Vector3(), _fgFallback = new THREE.Vector3(0, -0.145, 0);
const _boltAnchorS = new THREE.Vector3(0.09, 0, 0.235), _boltAnchorR = new THREE.Vector3(0, 0.085, 0.30);
const _gripDbg = { dispW:0, rl:0, rw:false, magPos:[0,0,0], magVisible:false, supGripPos:[0,0,0] };
const TR_MAG_Y = [[0,0],[0.16,0],[0.34,-0.19],[0.46,-0.28],[0.58,-0.28],[0.74,0],[0.80,-0.018],[0.86,0],[1,0]];
const TR_MAG_Z = [[0,0],[0.34,0.10],[0.58,0.10],[0.74,0],[1,0]];
const TR_HAND_Y = [[0,0],[0.16,-0.05],[0.34,-0.18],[0.50,-0.26],[0.74,-0.08],[0.86,-0.02],[1,0]];
const TR_HAND_Z = [[0,0],[0.16,0.24],[0.50,0.30],[0.74,0.26],[0.90,0.04],[1,0]];
const TR_CANT = [[0,0],[0.18,1],[0.80,1],[1,0]];
const SWITCH_DUR = [0.50, 0.62, 0.78, 0.55, 0.58]; // 步枪快/霰弹狙击沉/能量枪中
// ---------------- bullet holes (instanced decal pool, 1 draw call) ----------------
const HOLE_MAX = 160;
const holeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); x.clearRect(0, 0, 128, 128);
  const g = x.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(8,6,5,0.98)'); g.addColorStop(0.22, 'rgba(18,14,11,0.95)');
  g.addColorStop(0.45, 'rgba(70,58,46,0.55)'); g.addColorStop(0.75, 'rgba(120,104,84,0.22)');
  g.addColorStop(1, 'rgba(120,104,84,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  x.strokeStyle = 'rgba(30,24,18,0.65)'; x.lineWidth = 2; // 裂纹
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + (i % 3) * 0.35;
    const r0 = 13, r1 = 34 + (i * 17) % 26;
    x.beginPath(); x.moveTo(64 + Math.cos(a) * r0, 64 + Math.sin(a) * r0);
    x.lineTo(64 + Math.cos(a + 0.16) * r1, 64 + Math.sin(a + 0.16) * r1); x.stroke(); }
  x.fillStyle = 'rgba(0,0,0,0.98)'; x.beginPath(); x.arc(64, 64, 11, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const bulletHoles = new THREE.InstancedMesh(
  new THREE.PlaneGeometry(1, 1),
  new THREE.MeshBasicMaterial({ map: holeTex, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  HOLE_MAX);
bulletHoles.count = 0; bulletHoles.frustumCulled = false; bulletHoles.renderOrder = 2;
scene.add(bulletHoles);
let holeIdx = 0, holeTotal = 0, lastWallSnd = 0;
const _hm = new THREE.Matrix4(), _hq = new THREE.Quaternion(), _hz = new THREE.Vector3(0, 0, 1),
      _hs = new THREE.Vector3(), _hc = new THREE.Color(),
      _hq2 = new THREE.Quaternion(), _hp = new THREE.Vector3();
function spawnBulletHole(point, normal, mat) {
  if (!point || !normal || ![point.x, point.y, point.z,
      normal.x, normal.y, normal.z].every(Number.isFinite) ||
      Math.hypot(normal.x, normal.y, normal.z) < 1e-6) return; // 毒落点/法线不毒化弹孔实例
  mat = normHitMat(mat);
  if (fxDetail) { _impactOpts.weapon = G.weapon; fxDetail.impactFx(point, normal, mat, _impactOpts); return; }
  const size = _HOLE_SIZES[G.weapon] * (0.85 + Math.random() * 0.4); // 弹痕放大到真机看得清
  _hq.setFromUnitVectors(_hz, normal);
  _hq.multiply(_hq2.setFromAxisAngle(_hz, Math.random() * Math.PI * 2));
  _hm.compose(_hp.copy(point).addScaledVector(normal, 0.035), _hq, _hs.set(size, size, 1));
  bulletHoles.setMatrixAt(holeIdx, _hm);
  // 材质痕迹：混凝土灰黑/泥土棕/金属深灰/木头浅棕；激光焦痕偏橙、冷冻泛白蓝
  _hc.set(G.weapon === 3 ? 0xff9a55 : G.weapon === 4 ? 0xcfe6ff :
    _HOLE_COLORS[mat] || 0x9a8d7c);
  bulletHoles.setColorAt(holeIdx, _hc);
  holeIdx = (holeIdx + 1) % HOLE_MAX; holeTotal++;
  bulletHoles.count = Math.min(holeTotal, HOLE_MAX);
  bulletHoles.instanceMatrix.needsUpdate = true;
  if (bulletHoles.instanceColor) bulletHoles.instanceColor.needsUpdate = true;
}
function resetBulletHoles() { holeIdx = 0; holeTotal = 0; bulletHoles.count = 0; }
// 环境命中：地面 + 碰撞体(墙/掩体/建筑) + 边界墙，解析求交不做网格射线检测
// 返回复用的结果对象 {d, point, normal, mat}(point/normal 为模块 scratch),
// 调用方须同步使用、不得跨下一次 envHit 保存; 无命中返回 null。
const _envRes = { d:0, point:new THREE.Vector3(), normal:new THREE.Vector3(), mat:'concrete', c:null };
function envHit(origin, dir) {
  if (!origin || !dir || ![origin.x, origin.y, origin.z,
      dir.x, dir.y, dir.z].every(Number.isFinite) ||
      Math.hypot(dir.x, dir.y, dir.z) < 1e-9) return null; // 毒射线不产生 NaN 命中
  let bestD = Infinity, bestMat = null, bestC = null;
  const bp = _envRes.point, bn = _envRes.normal;
  const ox = origin.x, oy = origin.y, oz = origin.z;
  const dx = dir.x, dy = dir.y, dz = dir.z;
  if (dy < -0.0001) { const d = -oy / dy; // 地面
    if (d > 0.05 && d < 220) { const px = ox + dx * d, pz = oz + dz * d;
      if (Math.abs(px) < 88 && Math.abs(pz) < 88) {
        bestD = d; bestMat = materialAt(px, pz); bestC = null;
        bp.set(px, 0, pz); bn.set(0, 1, 0); } } }
  const metalStage = G.stage === 1 || G.stage === 2 || G.stage === 6 || G.stage === 7;
  if (stage?.colliders) for (const c of stage.colliders) { if (!c || !Number.isFinite(c.x) || !Number.isFinite(c.z) ||
      (c.h !== undefined && !(Number.isFinite(c.h) && c.h > 0)) ||
      (c.y0 !== undefined && !Number.isFinite(c.y0)) ||
      (c.ry !== undefined && !Number.isFinite(c.ry)) ||
      (c.r !== undefined && c.r !== null
        ? !(Number.isFinite(c.r) && c.r > 0)
        : !(Number.isFinite(c.hw) && c.hw > 0 &&
            Number.isFinite(c.hd) && c.hd > 0))) continue; // 毒碰撞体(NaN 坐标/朝向、Infinity 半宽、负半径)此前整发挡在 0.05 或 env 距离 NaN 穿墙
    if ((c.bossOnly && c.y0 === undefined) || (c.prop && !c.prop.visible)) continue; // bossOnly 无 y0=整块足印只挡Boss(空框架),子弹穿过; 有 y0=真实高空构件(屏面/水箱/棚顶/断板)子弹须命中
    const big = Math.max(c.hw || 0, c.hd || 0, c.r || 0);
    const h = c.h ?? (big > 10 ? 12 : big > 2.4 ? 5.0 : big > 1.4 ? 3.4 : 1.35); // 贴合视觉高度
    // 材质判定:场景标注优先;未标注的小型圆柱/薄盒在工业关多为金属设施
    // (管道/罐体/车辆/铁门/机械),大建筑为墙壁混凝土,木箱类为木材。
    const cmat = _HIT_MATS.includes(c.mat) ? c.mat : (c.r && c.r < 1.6 && metalStage ? 'metal'
      : !c.r && Math.min(c.hw,c.hd) < 0.9 && Math.max(c.hw,c.hd) > 1.6 && metalStage ? 'metal'
      : (c.hw < 1 && c.hd < 1) || (c.r && c.r < 0.9 && G.stage === 4) ? 'wood' : 'concrete');
    if (c.r) { // 圆柱掩体
      const r = Math.max(c.r - 0.12, 0.15), ex = ox - c.x, ez = oz - c.z;
      const y0 = c.y0 || 0;
      // xz 投影二次式须带 a=dx²+dz²: 此前陡射线(仰角大)判别式恒负,
      // 高圆柱掩体被子弹穿过打墙后; 顶/底盖同判(俯射打罐顶不穿)
      const a = dx * dx + dz * dz, b = ex * dx + ez * dz,
            cc = ex * ex + ez * ez - r * r;
      if (cc < 0 && oy >= y0 && oy <= h) { // 眼已在圆柱内(楔入): 子弹不得穿出打墙后
        if (bestD <= 0.05) continue;
        bestD = 0.05; bestMat = cmat; bestC = c;
        const nl = Math.hypot(dx, dz) || 1; bn.set(-dx / nl, 0, -dz / nl);
        bp.set(ox + dx * 0.3, oy, oz + dz * 0.3); continue; }
      let d = Infinity, capN = 0;
      const disc = b * b - a * cc;
      if (a > 1e-9 && disc >= 0) { const ds = (-b - Math.sqrt(disc)) / a;
        const ys = oy + dy * ds;
        if (ds > 0.05 && ys >= y0 && ys <= h) d = ds; }
      if (Math.abs(dy) > 1e-9) { const dc = ((dy < 0 ? h : y0) - oy) / dy;
        if (dc > 0.05 && dc < d) { const px = ox + dx * dc - c.x,
            pz = oz + dz * dc - c.z;
          if (px * px + pz * pz <= r * r) { d = dc; capN = dy < 0 ? 1 : -1; } } }
      if (!(d > 0.05) || d >= bestD || d >= 220) continue;
      const y = oy + dy * d;
      const px = ox + dx * d, pz = oz + dz * d;
      bestD = d; bestMat = cmat; bestC = c; // 贴花点推到视觉表面外,不被墙面吞掉
      if (capN) { bn.set(0, capN, 0);
        bp.set(px, y + capN * 0.16, pz); }
      else { const nx = (px - c.x) / r, nz = (pz - c.z) / r,
          nl = Math.hypot(nx, nz) || 1;
        bn.set(nx / nl, 0, nz / nl);
        bp.set(px + bn.x * 0.16, y, pz + bn.z * 0.16); }
    } else { // 盒体墙/掩体（支持旋转盒 OBB: ry 与模型朝向一致, 所见即所挡）
      const hw = Math.max(c.hw - 0.14, 0.1), hd = Math.max(c.hd - 0.14, 0.1);
      colliderTrig(c); const cs = c._cs, sn = c._sn;
      const ex = ox - c.x, ez = oz - c.z;
      const lox = ex * cs - ez * sn, loz = ex * sn + ez * cs;   // 世界->盒本地
      const ldx = dx * cs - dz * sn, ldz = dx * sn + dz * cs;
      let tmin = 0, tmax = 220, axis = -1, sign = 0, ok = true;
      if (Math.abs(ldx) < 1e-6) { if (lox < -hw || lox > hw) ok = false; }
      else { let t1 = (-hw - lox) / ldx, t2 = (hw - lox) / ldx;
        if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
        if (t1 > tmin) { tmin = t1; axis = 0; sign = ldx > 0 ? -1 : 1; }
        if (t2 < tmax) tmax = t2; if (tmin > tmax) ok = false; }
      if (ok) { if (Math.abs(ldz) < 1e-6) { if (loz < -hd || loz > hd) ok = false; }
        else { let t1 = (-hd - loz) / ldz, t2 = (hd - loz) / ldz;
          if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
          if (t1 > tmin) { tmin = t1; axis = 1; sign = ldz > 0 ? -1 : 1; }
          if (t2 < tmax) tmax = t2; if (tmin > tmax) ok = false; } }
      // y 板: 足印内向上打桥面底/向下打顶面也命中(axis=-1)
      if (ok && Math.abs(dy) > 1e-6) {
        const ty1 = ((c.y0 || 0) - oy) / dy, ty2 = (h - oy) / dy;
        const tEnter = Math.min(ty1, ty2), tExit = Math.max(ty1, ty2);
        if (tEnter > tmin && tEnter <= tmax) { tmin = tEnter; axis = 2; sign = dy > 0 ? -1 : 1; }
        if (tExit < tmax) tmax = tExit;
        if (tmin > tmax) ok = false;
      } else if (ok && (oy < (c.y0 || 0) || oy > h)) ok = false;
      if (!ok || tmin >= bestD) continue;
      if (axis < 0 || tmin <= 0.05) { // 眼已在盒内/贴面: 子弹不得穿墙(此前 d<=0.5 整段跳过)
        if (Math.abs(lox) > hw || Math.abs(loz) > hd ||
            oy < (c.y0 || 0) || oy > h || bestD <= 0.05) continue;
        bestD = 0.05; bestMat = cmat; bestC = c;
        const nl = Math.hypot(dx, dz) || 1; bn.set(-dx / nl, 0, -dz / nl);
        bp.set(ox + dx * 0.3, oy + dy * 0.3, oz + dz * 0.3); continue; }
      const y = oy + dy * tmin;
      bestD = tmin; bestMat = cmat; bestC = c;
      // 本地法线 -> 世界: local x=(cs,-sn), local z=(sn,cs)
      if (axis === 0) bn.set(sign * cs, 0, -sign * sn);
      else if (axis === 1) bn.set(sign * sn, 0, sign * cs);
      else bn.set(0, sign, 0);
      bp.set(ox + dx * tmin + bn.x * 0.18, y + bn.y * 0.18, oz + dz * tmin + bn.z * 0.18);
    }
  }
  // 边界墙
  for (let i = 0; i < 4; i++) {
    const isX = i < 2, val = (i & 1) ? -84.6 : 84.6; // 贴近各关围墙面(84.5-85.4), 弹孔不悬空
    const dd = isX ? dx : dz; if (Math.abs(dd) < 1e-6) continue;
    const d = (val - (isX ? ox : oz)) / dd; if (d <= 0.05 || d >= bestD || d >= 220) continue;
    const y = oy + dy * d; if (y < 0 || y > 18) continue;
    bestD = d; bestMat = 'concrete'; bestC = null;
    if (isX) bn.set(val > 0 ? -1 : 1, 0, 0); else bn.set(0, 0, val > 0 ? -1 : 1);
    bp.set(ox + dx * d, y, oz + dz * d);
  }
  if (bestMat === null) return null;
  _envRes.d = bestD; _envRes.mat = bestMat; _envRes.c = bestC;
  return _envRes;
}
// ---------------- weapons ----------------
function switchWeapon(i, force) {
  if (force) i = dispWeapon(i); // 内部恢复毒持枪回步枪,不全隐形
  if (!Number.isInteger(i) || i < 0 || i > 4) return; // 毒下标(NaN/负/超界/小数)不崩不隐形枪
  healWeaponState();
  if (!force && MP.downed) return; // 倒地不能切枪(force 为建关/恢复内部调用)
  if (!force && !weaponUnlocked(i)) { // 激光第4关/冷冻第5关解锁(新周目全解锁)
    banner(t('locked')(t('weapons')[i], WEAPONS[i].unlock), 1400); return; }
  if (force) { G.weapon = i; G.reloadT = 0; G.reloadCues = null; G.switchT = 0;
    G.switchQueued = -1; G.reloadQueued = false; G.adsQueued = false;
    G.ads = false; G.adsAmt = 0;
    G.recoilGun = 0; G.pumpT = 0; G.boltT = 0; G.glowPulse = 0;
    for (const wm of weaponModels) wm.scale.setScalar(1.34);
    $('btn-aim').classList.remove('on'); $('scope').style.display = 'none';
    weaponModels.forEach((w, k) => w.visible = k === i); updateHUD(); return; }
  if (G.switchT > 0) { // 切枪动画中途的输入缓冲: 只记最后一次意图, 切完立即执行
    if (i !== G.weapon) G.switchQueued = i; // 换弹意图保留, 最终停的那把换弹
    else G.switchQueued = -1;
    return; }
  if (i === G.weapon) return;
  G.fireBufferUntil = 0; // 切枪作废旧枪的缓冲待发, 不带到新枪
  G.adsQueued = false; // 旧枪排队瞄准不带到新枪自动开镜(切枪是更新意图, 新枪腰射起手)
  G.glowPulse = 0; // 能量枪辉光不残留到下一把
  G.switchFrom = G.weapon; G.weapon = i; G.reloadT = 0; G.reloadCues = null; // 切枪打断换弹,弹药状态不变
  G.ads = false; $('btn-aim').classList.remove('on'); $('scope').style.display = 'none';
  G.switchDur = SWITCH_DUR[i]; G.switchT = G.switchDur;
  G.switchSwapped = false; G.switchCueDone = false;
  updateHUD(); ensureAudio(); getAudio().weaponSwitch(i); // 收枪/掏枪声
}
function clearWeaponTransients() { healWeaponState(); // 结算/退标题/联机离开: 切枪换弹ADS瞬态不残留(霰弹已装发数已在弹匣内保留)
  G.reloadT = 0; G.reloadCues = null; G.switchT = 0;
  G.switchQueued = -1; G.reloadQueued = false; G.adsQueued = false;
  G.fireBufferUntil = 0; G.ads = false; G.adsAmt = 0; G.boltT = 0; G.pumpT = 0;
  G.glowPulse = 0;
  $('btn-aim').classList.remove('on'); $('scope').style.display = 'none';
  weaponModels.forEach((w, k) => w.visible = k === G.weapon); }
function startReload() { if (MP.downed) return; healWeaponState(); const w = stats(G.weapon);
  if (G.switchT > 0) { G.reloadQueued = true; return; } // 切枪中途按换弹: 切完自动换当前枪
  if (G.reloadT > 0 || G.mag[G.weapon] >= magCap(G.weapon) || G.reserve[G.weapon] <= 0) return;
  // Reload always exits ADS/scope so the animation is visible (sniper
  // scoped reload was hidden behind the scope overlay).
  if (G.ads) { G.ads = false; $('btn-aim').classList.remove('on');
    $('scope').style.display = 'none'; }
  G.reloadEmpty = G.mag[G.weapon] === 0;
  G.reloadShells = Math.min(magCap(G.weapon) - G.mag[G.weapon], G.reserve[G.weapon]);
  G.reloadLoaded = 0; // 霰弹逐发已装计数: 打断时已装发数保留
  // Shotgun: per-shell rhythm is constant. Fixed total duration made
  // an empty 8-shell reload race (8 cycles in 1.8s) while a manual
  // 2-shell top-up crawled. Duration now scales with shells loaded.
  G.reloadT = G.reloadDur = (G.weapon === 1
    ? (0.42 + 0.26 * Math.max(1, G.reloadShells)) * (w.rl / 1.8)
    : w.rl) * (G.combo >= 25 ? 0.8 : 1);
  // 声音同步点由动画时间轴在帧内触发(掉帧不跳过),不用 setTimeout
  const wpn = G.weapon;
  G.reloadCues = wpn === 1
    ? [...Array(Math.max(1, G.reloadShells))].map((_,k) =>
        ({ p: 0.10 + 0.70 * (k + 0.55) / Math.max(1, G.reloadShells), phase:'shell', done:false }))
        .concat([{ p:0.88, phase:'pump', done:false }])
    : [{ p:0.20, phase:'magOut', done:false },
       { p:0.70, phase: wpn >= 3 ? 'charge' : 'magIn', done:false },
       { p:0.86, phase: wpn === 2 || (wpn === 0 && G.reloadEmpty) ? 'bolt' : 'end', done:false }];
  ensureAudio(); getAudio().gunReload(G.weapon, 'start');
  updateHUD(); }
const muzzleLight = new THREE.PointLight(0xffc06a, 0, 18, 1.9);
const muzzleFlash = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(128,128,4,128,128,126);
  g.addColorStop(0,'rgba(255,255,240,1)'); g.addColorStop(0.25,'rgba(255,214,130,0.85)');
  g.addColorStop(0.38,'rgba(255,140,50,0.22)'); g.addColorStop(0.62,'rgba(255,110,30,0)'); g.addColorStop(1,'rgba(255,110,30,0)');
  x.fillStyle = g; x.fillRect(0,0,256,256);
  x.globalCompositeOperation = 'lighter';
  for (let i=0;i<6;i++){ const a=i/6*Math.PI*2+0.3; // 星芒尖刺
    x.save(); x.translate(128,128); x.rotate(a);
    const lg=x.createLinearGradient(0,0,104,0);
    lg.addColorStop(0,'rgba(255,240,200,0.95)'); lg.addColorStop(1,'rgba(255,140,50,0)');
    x.fillStyle=lg; x.beginPath(); x.moveTo(0,-7); x.quadraticCurveTo(52,-5,104,0); x.quadraticCurveTo(52,5,0,7); x.fill(); x.restore(); } // 火焰尖瓣，非方形面片
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
  const grp = new THREE.Group(); const mats = [];
  for (const rz of [0, Math.PI/2]) { // 交叉星芒面
    const m = new THREE.MeshBasicMaterial({ map:tex, transparent:true, opacity:0,
      blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.48,0.48), m);
    plane.rotation.z = rz; grp.add(plane); mats.push(m); }
  const flameCone = (r, len, color, z, op=0.85) => {
    const m = new THREE.MeshBasicMaterial({ color, transparent:true, opacity:0,
      blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide });
    m.userData.op = op;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, len, 14, 1, true), m);
    cone.rotation.x = -Math.PI/2; cone.position.z = z; grp.add(cone); mats.push(m); return cone; };
  flameCone(0.16, 0.72, 0xff7a22, -0.30, 0.55);   // 外层橙焰锥
  flameCone(0.105, 0.58, 0xffb84d, -0.24, 0.75);  // 中层黄焰
  flameCone(0.055, 0.42, 0xfff2cc, -0.16, 0.95);  // 白热焰芯
  for (const a of [0.6, 2.2, 3.8, 5.4]) { // 侧向火舌
    const t = flameCone(0.045, 0.34, 0xff9a3c, -0.14, 0.6);
    t.position.x = Math.cos(a) * 0.07; t.position.y = Math.sin(a) * 0.07;
    t.rotation.z = Math.cos(a) * 0.5; t.rotation.y = -Math.sin(a) * 0.5; }
  grp.userData.mats = mats; grp.visible = false; return grp;
})();
let muzzleT = 0;
const MF_COLORS = [0xffd98a, 0xffb45e, 0xffe6a8, 0x7ae0ff, 0xa8e6ff];
const _mzFallback = new THREE.Vector3(0, 0.02, -0.95);
const _wmFallback = new THREE.Vector3(0.38, -0.35, -0.55);
const _mzV = new THREE.Vector3(), _smokePos = new THREE.Vector3();
const _zeroEuler = new THREE.Euler();
const _fireCtx = { w:0, lv:0, combo:0 }; // MP.fireCtx 复用对象, 开火同步期有效
const _aimDir = new THREE.Vector3(), _aimTo = new THREE.Vector3(), _aimBest = new THREE.Vector3();
const _shotDir = new THREE.Vector3(), _sphereC = new THREE.Vector3(),
      _hitV = new THREE.Vector3(), _bestHit = new THREE.Vector3(),
      _firstEnd = new THREE.Vector3(), _endV = new THREE.Vector3(),
      _fwdV = new THREE.Vector3(), _sideV = new THREE.Vector3();
const _testSphereObj = new THREE.Sphere();

// 全身受击判定(2026-12-20 审计修复): 旧静态球表与实机姿态脱节——躯干前倾/
// 步态曲线使头/弱点/肩手实际位置偏离球心 1-2m, 弱点核心被胸口大球吞掉
// (一关瞄核心得胸口伤害)、瞄胸口反得弱点 x4、肩/手/四足前腿/尾巴大片
// 可见无判定, 且 3-7 关跳跃时 bp.y 双重计数球浮到模型上方。修法: 弱点/
// 头/肩肘手/髋膝踝/尾巴等球心取模型 parts 实时世界坐标(打哪看哪, 客机
// 快照姿态同路), 躯干/腹部保留静态球但收缩防串部位, 弱点球收缩到核心
// 周围。部位倍率/HP/伤害数值不变。球表每枪构建一次, 霰弹多弹丸共用。
const _hitSphs = []; let _hitSphN = 0;
function _pushSph(x, y, z, r, part, kind, ref) {
  if (![x, y, z, r].every(Number.isFinite) || r <= 0) return; // 毒坐标部件不进判定表(NaN 球此前污染库存/吸附角)
  let s = _hitSphs[_hitSphN];
  if (!s) { s = { x:0, y:0, z:0, r:0, part:'', kind:'', ref:null }; _hitSphs.push(s); }
  s.x = x; s.y = y; s.z = z; s.r = r; s.part = part; s.kind = kind; s.ref = ref || null;
  _hitSphN++; }
const _partV = new THREE.Vector3();
function _partSph(parts, name, r, part, kind, ref, dy = 0) {
  const o = parts?.[name]; if (!o?.getWorldPosition) return false;
  o.getWorldPosition(_partV);
  _pushSph(_partV.x, _partV.y + dy, _partV.z, r, part, kind, ref); return true; }
// Boss 静态躯干球 [胸y,胸fwd,胸r, 腹y,腹fwd,腹r] (相对 Boss 原点, y 只加一次 bp.y)
const _BOSS_TORSO = { 1:[6.7,0.5,2.3, 5.0,0.6,2.6], 2:[7.5,0.4,2.35, 5.2,0.4,2.55],
  3:[3.3,1.2,2.5, 3.2,-2.2,2.6], 4:[4.2,1.6,2.45, 4.1,-2.3,2.55],
  5:[7.6,0.4,2.4, 5.4,0.5,2.65], 6:[7.7,0.4,2.45, 5.5,0.5,2.7],
  7:[7.3,0.4,2.35, 5.3,0.4,2.55] };
function buildHitSpheres() {
  _hitSphN = 0;
  // 毒标志入口自愈(帧自愈前开火同口径): dead 字符串不得假死整表,
  // weakT 字符串不得开弱点、大有限钳回暴露上限
  if (bossState) { bossState.dead = bossState.dead === true;
    bossState.weakT = clamp(finNum(bossState.weakT), 0, 3.5); }
  for (const m of minions) m.dead = m.dead === true;
  if (stage) for (const b of stage.explosives)
    b.userData.dead = b.userData.dead === true;
  if (bossState && !bossState.dead) { // 出场动画期间也可造成伤害，无入场无敌
    const bp = bossState.pos, P = boss?.parts;
    const fx = Math.sin(bossState.yaw), fz = Math.cos(bossState.yaw);
    const sx = fz, sz = -fx;
    const S = (y, fo, so, r, part) => _pushSph(bp.x + fx * fo + sx * so,
      bp.y + y, bp.z + fz * fo + sz * so, r, part, 'boss');
    const quad = G.stage === 3 || G.stage === 4;
    // 弱点: 球心=发光核心实时位置(暴露期才有判定, 未暴露瞄核心是躯干伤害)
    if (bossState.weakT > 0 &&
        !_partSph(P, 'weakCore', G.stage === 3 ? 1.05 : 0.95, 'weak', 'boss'))
      S(quad ? 3 : 7, quad ? 5 : 2.4, 0, 0.95, 'weak');
    if (!_partSph(P, 'head', G.stage === 3 ? 1.5 : G.stage === 4 ? 1.55 : 1.4,
        'head', 'boss', null, G.stage === 4 ? 0.35 : quad ? 0.15 : 0.25))
      S(quad ? 4.5 : 10.2, quad ? 4.4 : 0.6, 0, 1.4, 'head');
    _partSph(P, 'jaw', quad ? 0.95 : 0.85, 'head', 'boss');
    _partSph(P, 'tongue', 0.7, 'head', 'boss');
    _partSph(P, 'neck', quad ? 1.1 : 0.9, 'head', 'boss');
    _partSph(P, 'cap', 0.85, 'head', 'boss');    // 一关军帽
    _partSph(P, 'cup', 0.9, 'head', 'boss');     // 二关杯帽
    _partSph(P, 'crown', 1.1, 'head', 'boss');   // 七关皇冠
    _partSph(P, 'halo', 1.0, 'head', 'boss');    // 六关日轮
    const T = _BOSS_TORSO[G.stage] || _BOSS_TORSO[1];
    S(T[0], T[1], 0, T[2], 'chest'); S(T[3], T[4], 0, T[5], 'abdomen');
    if (G.stage === 6 || G.stage === 7) { S(7.4, -2.2, 0, 1.8, 'chest'); // 披风
      S(5.2, -2.6, 0, 1.9, 'abdomen'); }
    if (G.stage === 2) { S(11.6, 1.2, -2.6, 1.0, 'chest'); // 背后烟囱组
      S(11.6, 1.2, 2.6, 1.0, 'chest'); }
    if (G.stage === 4) { S(7.6, 3.2, 0, 0.95, 'head'); // 鬃毛/耳尖
      S(7.2, 3.6, -1.6, 0.85, 'head'); S(7.2, 3.6, 1.6, 0.85, 'head'); }
    if (!quad) S(2.0, 0, 0, 2.2, 'leg');
    for (const sg of ['L', 'R']) { // 肩/肘/手实时球: 挥砍/步态摆臂都跟手
      _partSph(P, 'shoulder' + sg, 1.15, 'arm', 'boss');
      _partSph(P, 'elbow' + sg, 1.05, 'arm', 'boss');
      _partSph(P, 'hand' + sg, quad ? 1.1 : 0.95, 'arm', 'boss');
      _partSph(P, 'hip' + sg, quad ? 1.1 : 0.95, 'leg', 'boss');
      _partSph(P, 'knee' + sg, 0.9, 'leg', 'boss');
      _partSph(P, 'ankle' + sg, 0.85, 'leg', 'boss');
      _partSph(P, 'toe' + sg, 0.75, 'leg', 'boss'); }
    _partSph(P, 'saber', 0.95, 'arm', 'boss');   // 持械/盾与手同判
    _partSph(P, 'sword', 1.2, 'arm', 'boss');
    _partSph(P, 'scepter', 0.95, 'arm', 'boss');
    _partSph(P, 'shield', 1.35, 'arm', 'boss');
    if (G.stage === 3) _partSph(P, 'weapon', 1.0, 'abdomen', 'boss'); // 背上毒囊炮
    if (G.stage === 5) { _partSph(P, 'honeyTop', 0.85, 'abdomen', 'boss');
      _partSph(P, 'tail', 0.8, 'abdomen', 'boss');
      S(12.6, 0.8, 0, 1.1, 'head'); // 蜂蜜冠/触角顶
      S(11.0, 0.8, -2.8, 0.95, 'head'); S(11.0, 0.8, 2.8, 0.95, 'head'); }
    if (G.stage === 4) { _partSph(P, 'tail', 0.9, 'leg', 'boss'); // 虎尾全程
      S(5.0, -6.0, 0, 0.95, 'leg'); S(5.5, -7.6, 0, 0.9, 'leg');
      S(5.9, -8.8, 0, 0.8, 'leg'); }
  }
  for (const m of minions) if (!m.dead) { // 小兵全身受击：头×2/躯干/四肢
    const gp = m.model.group.position, P = m.model.parts;
    const ry = m.model.group.rotation.y;
    const fx = Math.sin(ry), fz = Math.cos(ry), sx = Math.cos(ry), sz = -Math.sin(ry);
    const S = (y, fo, so, r, part) => _pushSph(gp.x + fx * fo + sx * so,
      gp.y + y, gp.z + fz * fo + sz * so, r, part, 'minion', m);
    const quad = G.stage === 3 || G.stage === 4;
    if (!_partSph(P, 'head', 0.7, 'head', 'minion', m, 0.08))
      S(quad ? 1.9 : 3.05, quad ? 1.7 : 0, 0, 0.64, 'head');
    _partSph(P, 'jaw', 0.45, 'head', 'minion', m);
    _partSph(P, 'tongue', 0.4, 'head', 'minion', m);
    if (quad) { S(1.55, 0.35, 0, 1.0, 'chest'); S(1.5, -0.85, 0, 0.95, 'abdomen'); }
    else { S(2.05, 0, 0, 0.92, 'chest'); S(1.25, 0, 0, 0.85, 'abdomen');
      S(0.7, 0, -0.85, 0.45, 'leg'); S(0.7, 0, 0.85, 0.45, 'leg'); }
    for (const sg of ['L', 'R']) {
      _partSph(P, 'shoulder' + sg, 0.5, 'arm', 'minion', m);
      _partSph(P, 'elbow' + sg, 0.46, 'arm', 'minion', m);
      _partSph(P, 'hand' + sg, 0.44, 'arm', 'minion', m);
      _partSph(P, 'wing' + sg, 0.75, 'arm', 'minion', m);   // 五关蜂翅
      _partSph(P, 'antenna' + sg, 0.35, 'head', 'minion', m);
      _partSph(P, 'hip' + sg, 0.48, 'leg', 'minion', m);
      _partSph(P, 'knee' + sg, 0.44, 'leg', 'minion', m);
      _partSph(P, 'ankle' + sg, 0.42, 'leg', 'minion', m);
      _partSph(P, 'foot' + sg, 0.42, 'leg', 'minion', m);
      _partSph(P, 'toe' + sg, 0.4, 'leg', 'minion', m); }
    _partSph(P, 'shield', 0.55, 'arm', 'minion', m);
    _partSph(P, 'pennant', 0.5, 'arm', 'minion', m);
    _partSph(P, 'halberd', 0.45, 'arm', 'minion', m);
    _partSph(P, 'stinger', 0.4, 'abdomen', 'minion', m);
    if (G.stage === 4) { _partSph(P, 'tail', 0.45, 'leg', 'minion', m);
      S(1.95, -2.35, 0, 0.45, 'leg'); }
  }
  if (stage) for (const b of stage.explosives) if (!b.userData.dead)
    _pushSph(b.position.x, b.position.y + 0.7, b.position.z, 0.85, 'chest', 'barrel', b);
  return _hitSphN;
}
function fire() { healWeaponState();
  if (inputBlocked()) return false; // 联机 uiPause/加载屏/布局编辑/联机面板期不开火(输入层同门控, 入口再守一道)
  G.combo = clamp(Math.floor(finNum(G.combo)), 0, 9999); // 毒连击字符串不得抬弱点 x5(与 addCombo/帧自愈同口径)
  const w = stats(G.weapon); // 生效属性（含强化），与工作台显示同源
  // 射击间隔按真实时间戳判定（旧版口径 cd），低帧率下 dt 上限不会把间隔拉长
  const nowMs = performance.now();
  if (MP.downed || nowMs < G.nextShotAt || G.switchT > 0 || G.state !== 'fight') return false;
  if (G.reloadT > 0) { // 霰弹逐发装弹可开火打断(已装发数保留); 其余枪等换弹完(输入缓冲兜底)
    if (G.weapon === 1 && G.mag[1] > 0) { G.reloadT = 0; G.reloadCues = null; }
    else return false; }
  if (G.weapon === 2 && G.boltT > 0.02) return false; // 拉栓中不能开火
  if (G.mag[G.weapon] <= 0) { banner(t('noAmmo'), 1200); ensureAudio(); getAudio().gunEmpty(G.weapon); startReload();
    G.nextShotAt = nowMs + 300; G.fireCD = 0.3; return true; }
  ejectShell(); if (G.weapon === 1) G.pumpT = 0.42;
  else if (G.weapon === 2) { G.boltT = 0.55; $('scope').style.display = 'none'; } // 开枪即退镜拉栓
  else if (G.weapon >= 3) G.glowPulse = 1; // 泵动/拉栓/能量脉冲动作
  G.shotSeq = nowMs - (G.lastFireAt || 0) > 380 ? 0 : (G.shotSeq || 0) + 1; G.lastFireAt = nowMs; G.nextShotAt = nowMs + w.cd * 1000; G.fireCD = w.cd;
  // 后坐力：视角上跳+微横偏；ADS 只减弱不归零（红点明显跳动），连发累积后回正
  const adsMul = [0.82, 0.78, 0.82, 0.72, 0.76][G.weapon];
  const rk = w.recoil * (G.ads ? adsMul : 1);
  // Scoped sniper recoil is capped tighter: full recoil during the
  // un-scope/bolt/re-scope cycle threw the view and gun into the camera.
  G.recoilPitch = Math.min(G.recoilPitch + rk, G.weapon === 2 && G.ads ? 0.12 : 0.30);
  G.recoilYaw += recoilYawAt(w, G.shotSeq, Math.random() * 2 - 1) * (G.ads ? adsMul : 1); // 可控图案+小抖动
  G.recoilGun = Math.min(G.recoilGun + rk * 7, G.weapon === 2 && G.ads ? 0.42 : 0.85); G.mag[G.weapon]--; G.shake = Math.min(0.4, G.shake + (G.weapon===2?0.16:0.05));
  const _gs = gunSound(G.weapon); G.flashScale = _gs?.flashScale ?? 1; // 枪口附件影响火焰(消焰器只降火焰)
  // muzzle flash (color per weapon) + light kick
  for (const m of muzzleFlash.userData.mats) { if (!m.map) m.color.set(MF_COLORS[G.weapon]); m.opacity = 0.8 * (m.userData.op ?? 1); }
  { const wm = weaponModels[G.weapon];
    const mz = wm?.userData.muzzle || _mzFallback;
    // 枪口位置（相机空间）：模型位置 + 枪口局部×当前缩放并随枪模旋转,
    // 此前恒乘腰射缩放 1.34, ADS(1.662)时火焰离真枪口 0.3 以上
    muzzleFlash.position.copy(wm ? wm.position : _wmFallback)
      .add(_mzV.copy(mz).multiplyScalar(wm ? wm.scale.x : 1.34)
        .applyEuler(wm ? wm.rotation : _zeroEuler)); }
  muzzleFlash.rotation.z = Math.random() * Math.PI;
  muzzleFlash.scale.setScalar((G.flashScale ?? 1) * (G.weapon === 2 ? 1.35 : G.weapon === 1 ? 1.15 : G.weapon >= 3 ? 0.7 : 1.05)
    * (G.ads ? 0.8 : 1) * (0.85 + Math.random() * 0.35));
  muzzleFlash.visible = !fxDetail; muzzleT = 0.085;
  fxDetail?.muzzleFlash({ parent:camera, position:muzzleFlash.position, weapon:G.weapon, ads:G.ads }); // 3A阶段5枪口(fx 同步拷贝坐标)
  // 枪口烟 + 曳光
  burst(camera.localToWorld(_smokePos.copy(muzzleFlash.position)), 0xb8a898, 3, 1.6); // 枪口烟在枪口
  muzzleLight.color.set(MF_COLORS[G.weapon]); muzzleLight.intensity = 26;
  muzzleLight.position.copy(muzzleFlash.position);
  const moveK = clamp(moveSpeed / 7.4, 0, 1); // 移动射击稳定性：每枪不同，速度连续插值
  const spread = (G.ads ? w.adsSpr : w.spr) * (1 + G.bloom) * (1 + (w.moveSpreadMul - 1) * moveK);
  G.bloom = Math.min(G.bloom + w.bloomPerShot, w.bloomMax);
  _fireCtx.w = G.weapon; _fireCtx.lv = upgLvl(G.weapon,0); _fireCtx.combo = G.combo; MP.fireCtx = _fireCtx;
  if (coopOn()) { if (coopGuest()) MP.sent++;
    MP.net.send({ t:'fx', w:G.weapon, x:G.pos.x, y:G.pos.y, z:G.pos.z, yaw:G.yaw }); }
  const hitDmg = (part, d) => part === 'weak' // 弱点连击倍率不变，叠加距离衰减
    ? w.dmg * falloffMul(w, d) * (G.combo >= 50 ? 5 : 4) : shotDamage(w, d, part);
  let hasFirstEnd = false;
  // 辅助瞄准：准星接近 Boss/小弟任一部位球心时轻微吸附到最近部位
  // (旧版只吸附肚子高度, 强档会把爆头瞄准拽到胸口; 现头/弱点/躯干各算)
  const sphN = buildHitSpheres();
  const aimDir = _aimDir.set(0, 0, -1).applyQuaternion(camera.quaternion);
  { const aa = (typeof SET.aimAssist === 'number' ||
        (typeof SET.aimAssist === 'string' && SET.aimAssist.trim() !== ''))
      ? Number(SET.aimAssist) : NaN; // 与 healSettings 同口径: 毒大值此前远角全吸附拽相机
    SET.aimAssist = [0,1,2].includes(aa) ? aa : 1; }
  if (SET.aimAssist > 0) {
    let bestA = 0.09 * SET.aimAssist, hasBest = false;
    for (let i = 0; i < sphN; i++) { const s = _hitSphs[i];
      if (s.kind === 'barrel') continue;
      _aimTo.set(s.x - G.pos.x, s.y - G.pos.y, s.z - G.pos.z);
      const d = _aimTo.length();
      if (d < 4 || d > 90) continue;
      _aimTo.normalize();
      const ang = aimDir.angleTo(_aimTo);
      if (ang < bestA) { const env = envHit(G.pos, _aimTo); // 墙后不吸附(此前隔墙把准星拽向看不见的敌人)
        if (env && env.d < d - s.r - 0.1) continue;
        bestA = ang; _aimBest.copy(_aimTo); hasBest = true; } }
    if (hasBest) { aimDir.lerp(_aimBest, 0.35 * SET.aimAssist).normalize();
      camera.quaternion.setFromUnitVectors(_shotDir.set(0,0,-1), aimDir); }
  }
  for (let p=0;p<w.pel;p++) {
    // 圆形散布(sampleSpread 同公式内联, 免每发数组分配)
    const _sr = spread * Math.sqrt(Math.random()), _sa = Math.random() * Math.PI * 2;
    const dir = _shotDir.set(Math.cos(_sa) * _sr, Math.sin(_sa) * _sr, -1)
      .normalize().applyQuaternion(camera.quaternion);
    raycaster.set(G.pos, dir); raycaster.far = 220;
    const env = envHit(G.pos, dir); // 墙/地面/掩体挡弹并留弹孔(env 结果为复用对象, 同步消费)
    const envD = env ? env.d : Infinity;
    // analytic targets: 全身判定球表(buildHitSpheres, 每枪一次) 无网格射线。
    // 入口在环境命中之后的判定球已被遮挡, 不参与结算(此前头/弱点优先偏移
    // 能隔油桶吃弱点、或躯干可见却因弱点被墙隔而整发打墙)。油桶自身碰撞体
    // 例外: 桶顶边缘判定球入口在自身碰撞体之后, 仍应炸桶不是留弹孔。
    // 第一遍找最近的真实入口定实体, 第二遍只在同一实体内比部位优先:
    // 弱点/头优先(躯干大球表面常比头/核心更靠射手), Boss 胸口优先于腹部
    // (低角度瞄胸口球心先擦腹部大球); 距离衰减仍用真实入口 d。
    let bestD = Infinity, bestCmp = Infinity, bestPart = null, bestKind = null, bestRef = null;
    const sphHit = s => { _testSphereObj.center.set(s.x, s.y, s.z);
      _testSphereObj.radius = s.r;
      const hit = raycaster.ray.intersectSphere(_testSphereObj, _hitV);
      if (!hit) return -1;
      const d = hit.distanceTo(G.pos);
      if (d > envD + 0.02 && !(s.kind === 'barrel' && env?.c?.prop === s.ref))
        return -1;
      return d; };
    for (let i = 0; i < sphN; i++) { const s = _hitSphs[i];
      const d = sphHit(s);
      if (d >= 0 && d < bestD) { bestD = d; bestKind = s.kind; bestRef = s.ref; } }
    if (bestKind) { bestD = Infinity;
      for (let i = 0; i < sphN; i++) { const s = _hitSphs[i];
        if (s.kind !== bestKind || s.ref !== bestRef) continue;
        const d = sphHit(s); if (d < 0) continue;
        const cmp = d - (s.part === 'weak' ? 1.2
          : s.part === 'head' ? (s.kind === 'boss' ? 1.0 : 0.35)
          : s.part === 'chest' && s.kind === 'boss' ? 0.5 : 0);
        if (cmp < bestCmp) { bestCmp = cmp; bestD = d; bestPart = s.part;
          _bestHit.copy(_hitV); } } }
    if (!bestKind && env) {
      if (!hasFirstEnd) { _firstEnd.copy(env.point); hasFirstEnd = true; }
      spawnBulletHole(env.point, env.normal, env.mat);
      burst(env.point, G.weapon===3?0x7ae0ff:G.weapon===4?0xa8e6ff:
        env.mat==='glass'?0xbfe0ea:env.mat==='mud'?0x8a6a42:env.mat==='metal'?0xffd27a:0xcbb894,
        env.mat==='glass'?12:5, env.mat==='glass'?4.5:3.2); // 玻璃碎片/金属火花/混凝土碎屑
      const nowS = performance.now();
      if (nowS - lastWallSnd > 70) { lastWallSnd = nowS; wallHitSound(env.mat, env.d, env.point); }
    } else if (bestKind) {
      if (!hasFirstEnd) { _firstEnd.copy(_bestHit); hasFirstEnd = true; }
      const dmg = hitDmg(bestPart, bestD);
      if (bestKind === 'boss') damageBoss(dmg, _bestHit, bestPart);
      else if (bestKind === 'minion') damageMinion(bestRef, dmg, _bestHit, bestPart);
      else { const b = bestRef; // 爆炸物
        burst(_bestHit, 0xffcf3d, 6, 4);
        if (coopGuest()) { MP.claim++;
          MP.net.send({ t:'expHit', stage:G.stage, seq:MP.claim,
            i:stage.explosives.indexOf(b), dmg, w:G.weapon, lv:upgLvl(G.weapon,0),
            dist:G.pos.distanceTo(_bestHit) }); }
        else { b.userData.hp = barrelHp(b) - dmg; if (b.userData.hp <= 0) explodeBarrel(b); } }
    } else { _endV.copy(G.pos).addScaledVector(dir, 90);
      if (!hasFirstEnd) { _firstEnd.copy(_endV); hasFirstEnd = true; }
      burst(_endV, 0xccbbaa, 2, 1.5); }
  }
  MP.fireCtx = null;
  spawnTracer(hasFirstEnd ? _firstEnd : null); // 曳光到实际命中点
  if (G.mag[G.weapon] === 0) startReload();
  updateHUD();
  return true;
}

// ---------------- boss AI (self-centered, no lock-on, red circles only) ----------------
function explodeZoneVisual(x, z, r, kind) { // 红圈落地爆炸视觉+声, 主机/客机共用
  burst(_vAt(x, 0.5, z), (kind === 'eagle' || kind === 'eaglering') ? 0xa8dcf0 : (kind === 'sun' || kind === 'sunring') ? 0xff8a2a : (kind === 'honey' || kind === 'honeyring') ? 0xe8a81c : (kind === 'ice' || kind === 'frost' || kind === 'icering') ? 0x9fd8ee : (kind === 'venom' || kind === 'poison' || kind === 'poisonring') ? 0x7ab83a : 0xff5522, 34, 10);
  explosionFx(_vAt(x, 0.7, z), Math.max(0.8, r / 6));
  skillImpactSound(x, z, Math.max(0.8, r / 7), kind); }
function spawnZone(x, z, r, dmg, delay=1.1, kind='slam', fx=null) {
  if (![x, z, r, dmg, delay].every(Number.isFinite) || r <= 0 || dmg < 0 || delay < 0)
    return; // 毒红圈不入队(半径0/NaN 伤害/负延迟不得卡死或秒杀)
  // 大有限毒值钳回合法上限(同客机快照口径): 半径999/伤害1e9/延迟1e9
  // 此前巨圈秒杀且永不爆炸; 合法红圈 r<=15.5/dmg<=26/delay<=1.75 不受影响
  x = clamp(x, -90, 90); z = clamp(z, -90, 90);
  r = clamp(r, 0.5, 20); dmg = clamp(dmg, 0, 60); delay = clamp(delay, 0, 10);
  const zn = obtainZone(r);
  zn.mesh.position.set(x, 0.06, z); scene.add(zn.mesh);
  zn.ring.position.set(x, 0.07, z); scene.add(zn.ring);
  zn.x = x; zn.z = z; zn.r = r; zn.dmg = dmg; zn.t = delay; zn.kind = kind; zn.fx = fx; zn.id = ++MP.zoneSeq;
  zones.push(zn);
}
// 红圈落地附加状态(逐技能不同): 蜜/冰减速、耀斑致盲、毒/火持续伤害
function applyZoneFx(fx) {
  // 与 hurtPlayer 同守卫: 翻滚无敌/倒地/结算后/Boss 死亡演出中不叠状态
  // (此前倒地房主与死亡演出仍吃 DoT, 救援/结算后发作)
  if (!fx || G.rollT > 0.13 || MP.downed || G.state !== 'fight' ||
      bossState?.dead) return;
  if (fx === 'slow') fxSlow(0.68, 1.5);
  else if (fx === 'freeze') fxSlow(0.55, 1.6);
  else if (fx === 'blind') G.hurtT = Math.max(finNum(G.hurtT), 1.0);
  else if (fx === 'dot') fxDot(3.5, 2.0);
  G._lastZoneFx = fx;
}
// 腊味将军专属远程：甩出燃烧的腊肠链（麻绳串联+肉钩），抛物线飞向落点，
// 红圈预警，落地油脂爆炸。每关 Boss 远程攻击必须专属主题化，不用通用球体散射。
const _sausageMats = {
  meat: new THREE.MeshStandardMaterial({ color:0x6e2418, roughness:0.32, envMapIntensity:1.1 }),
  fat: new THREE.MeshStandardMaterial({ color:0xe4cfa4, roughness:0.5 }),
  twine: new THREE.MeshStandardMaterial({ color:0x9a7a4e, roughness:0.9 }),
  hook: new THREE.MeshStandardMaterial({ color:0x8a8f96, metalness:0.9, roughness:0.3 }),
  flame: new THREE.MeshBasicMaterial({ color:0xff8a2a, transparent:true, opacity:0.85,
    blending:THREE.AdditiveBlending, depthWrite:false }),
};
function makeSausageChain() {
  const grp = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const link = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.62, 6, 12), _sausageMats.meat);
    link.position.set(0, i * 0.78 - 0.78, 0); link.rotation.z = (i - 1) * 0.35;
    link.castShadow = true; grp.add(link);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.045, 8, 18), _sausageMats.fat);
    band.position.copy(link.position); band.rotation.x = Math.PI / 2; grp.add(band);
    if (i < 2) { const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 6),
      _sausageMats.twine); rope.position.set(0, i * 0.78 - 0.39, 0); grp.add(rope); }
  }
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 8, 20, Math.PI * 1.45),
    _sausageMats.hook);
  hook.position.y = 1.35; hook.rotation.z = Math.PI * 0.75; grp.add(hook);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 12), _sausageMats.flame);
  flame.position.y = -1.35; flame.rotation.x = Math.PI; grp.add(flame); // 油脂火焰拖尾
  grp.scale.setScalar(1.35);
  return grp;
}
function makeCoffeeBomb() { // 咖啡博士专属远程：高压蒸汽咖啡锅炉弹（铜罐+压力表+蒸汽拖尾）
  const grp = new THREE.Group();
  const copper = new THREE.MeshStandardMaterial({ color: 0x9a5c34, metalness: 0.8, roughness: 0.35, envMapIntensity: 0.7 });
  const bodyM = new THREE.Mesh(new THREE.SphereGeometry(0.52, 18, 14), copper);
  bodyM.scale.set(1, 1.15, 1); bodyM.castShadow = true; grp.add(bodyM);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.06, 8, 22),
    new THREE.MeshStandardMaterial({ color: 0xb02318, roughness: 0.5 }));
  band.rotation.x = Math.PI / 2; grp.add(band);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.4, 12), MAT.brass);
  neck.position.y = 0.68; grp.add(neck);
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.07, 16),
    new THREE.MeshStandardMaterial({ color: 0xf2e8d2, roughness: 0.35 }));
  dial.rotation.x = Math.PI / 2; dial.position.set(0, 0.15, 0.5); grp.add(dial);
  const steam = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.5, 12),
    new THREE.MeshBasicMaterial({ color: 0xe8f0f2, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false }));
  steam.position.y = -1.0; steam.rotation.x = Math.PI; grp.add(steam);
  grp.scale.setScalar(1.3);
  return grp;
}
function makeVenomGlob() { // 蛤蟆王专属远程：毒囊团（ translucent 毒囊+气泡+毒液滴须，非通用球）
  const grp = new THREE.Group();
  const sacM = new THREE.MeshStandardMaterial({ color: 0x8ac83a, roughness: 0.22,
    transparent: true, opacity: 0.82, emissive: 0x4a7a08, emissiveIntensity: 0.85,
    envMapIntensity: 0.6 });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 14), sacM);
  core.scale.set(1, 1.12, 1); core.castShadow = true; grp.add(core);
  for (let i = 0; i < 6; i++) { // satellite bubbles
    const a = i / 6 * Math.PI * 2;
    const bub = new THREE.Mesh(new THREE.SphereGeometry(0.14 + (i % 3) * 0.05, 12, 9), sacM);
    bub.position.set(Math.cos(a) * 0.42, Math.sin(a * 2) * 0.3, Math.sin(a) * 0.42);
    grp.add(bub);
  }
  const glowCore = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xc8ff5a, emissive: 0x7ac80a,
      emissiveIntensity: 2.2, roughness: 0.3 }));
  grp.add(glowCore);
  for (let i = 0; i < 4; i++) { // dripping tendrils
    const drip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.85, 9), sacM);
    drip.position.set((i - 1.5) * 0.22, -0.72, (i % 2 - 0.5) * 0.3);
    drip.rotation.x = Math.PI; grp.add(drip);
  }
  grp.scale.setScalar(1.35);
  return grp;
}
function makeIceShards() { // 雪域猛虎专属远程：冰锥簇（主冰锥+卫星碎冰+雪尘拖尾，非通用球）
  const grp = new THREE.Group();
  const iceM = new THREE.MeshStandardMaterial({ color: 0x9fd8ee, roughness: 0.15,
    transparent: true, opacity: 0.92, emissive: 0x2a7aa8, emissiveIntensity: 1.0,
    envMapIntensity: 0.9 });
  const main = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.7, 8), iceM);
  main.rotation.x = Math.PI; main.castShadow = true; grp.add(main);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), iceM);
  core.scale.set(0.85, 1.3, 0.85); core.position.y = 0.75; grp.add(core);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    const sh = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.85, 7), iceM);
    sh.position.set(Math.cos(a) * 0.42, 0.25 + (i % 2) * 0.3, Math.sin(a) * 0.42);
    sh.rotation.set(Math.PI + Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    grp.add(sh);
  }
  const trail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 12),
    new THREE.MeshBasicMaterial({ color: 0xe8f4fa, transparent: true, opacity: 0.45,
      blending: THREE.AdditiveBlending, depthWrite: false }));
  trail.position.y = 1.35; grp.add(trail); // 雪尘拖尾
  grp.scale.setScalar(1.35);
  return grp;
}
function makeHoneyPot() { // 蜂蜜暴君专属远程：甩出的蜜罐（陶罐+罐盖+蜂蜜流淌+蜂群点缀，非通用球）
  const grp = new THREE.Group();
  const clay = new THREE.MeshStandardMaterial({ color: 0x9a5a34, roughness: 0.62, envMapIntensity: 0.35 });
  const honeyM = new THREE.MeshStandardMaterial({ color: 0xe8a81c, roughness: 0.14,
    transparent: true, opacity: 0.92, emissive: 0x8a5200, emissiveIntensity: 0.55, envMapIntensity: 0.8 });
  const potPts = [[0.02,-0.55],[0.4,-0.5],[0.56,-0.12],[0.52,0.3],[0.34,0.52],[0.38,0.66],[0.02,0.7]]
    .map(([r,y]) => new THREE.Vector2(r,y));
  const pot = new THREE.Mesh(new THREE.LatheGeometry(potPts, 22), clay);
  pot.castShadow = true; grp.add(pot);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.055, 8, 22),
    new THREE.MeshStandardMaterial({ color: 0xb02318, roughness: 0.5 }));
  band.rotation.x = Math.PI / 2; band.position.y = 0.05; grp.add(band);
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 11), honeyM);
  lid.scale.set(1, 0.45, 1); lid.position.y = 0.68; grp.add(lid); // 蜂蜜封口
  for (let i = 0; i < 5; i++) { // 蜂蜜流淌滴
    const a = i / 5 * Math.PI * 2 + 0.4;
    const drip = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.34, 5, 9), honeyM);
    drip.position.set(Math.cos(a) * 0.5, 0.28 - (i % 3) * 0.16, Math.sin(a) * 0.5);
    grp.add(drip);
  }
  const beeM = new THREE.MeshStandardMaterial({ color: 0xf2c832, roughness: 0.5 });
  const darkM = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.7 });
  for (let i = 0; i < 6; i++) { // 绕罐小蜜蜂
    const a = i / 6 * Math.PI * 2;
    const bee = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), beeM);
    bee.scale.set(1, 0.85, 1.35);
    bee.position.set(Math.cos(a) * 0.85, 0.25 + Math.sin(a * 3) * 0.3, Math.sin(a) * 0.85);
    grp.add(bee);
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 6, 12), darkM);
    stripe.position.copy(bee.position); stripe.rotation.y = -a; grp.add(stripe);
  }
  const trail = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.5, 12),
    new THREE.MeshBasicMaterial({ color: 0xf2c86a, transparent: true, opacity: 0.42,
      blending: THREE.AdditiveBlending, depthWrite: false }));
  trail.position.y = -1.25; trail.rotation.x = Math.PI; grp.add(trail); // 蜂蜜拖尾
  grp.scale.setScalar(1.35);
  return grp;
}
function makeSunDisc() { // 太阳肥猪专属远程：旋转太阳盘（金盘+放射光芒+熔火核心+火焰拖尾，非通用球）
  const grp = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xd89a2a, metalness: 0.85,
    roughness: 0.3, emissive: 0x7a4204, emissiveIntensity: 0.7, envMapIntensity: 0.9 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.16, 24), gold);
  disc.rotation.x = Math.PI / 2; disc.castShadow = true; grp.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.07, 9, 26), gold);
  grp.add(rim);
  for (let i = 0; i < 12; i++) { // rays, alternating length
    const a = i / 12 * Math.PI * 2, len = i % 2 ? 0.34 : 0.52;
    const ray = new THREE.Mesh(new THREE.ConeGeometry(0.09, len, 7), gold);
    ray.position.set(Math.sin(a) * (0.52 + len * 0.34), Math.cos(a) * (0.52 + len * 0.34), 0);
    ray.rotation.z = -a; grp.add(ray);
  }
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xffc23a, emissive: 0xff7a08,
      emissiveIntensity: 2.0, roughness: 0.3 }));
  core.position.z = 0.12; grp.add(core);
  const trail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.6, 12),
    new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.45,
      blending: THREE.AdditiveBlending, depthWrite: false }));
  trail.position.y = -1.3; trail.rotation.x = Math.PI; grp.add(trail); // 熔火拖尾
  grp.scale.setScalar(1.35);
  return grp;
}
function makeEagleBlade() { // 钢铁沙皇专属远程：旋转双头鹰钢刃（黑钢圆刃+双鹰头+红核心+冰晶拖尾，非通用球）
  const grp = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color:0x2c3138, metalness:0.9, roughness:0.28, envMapIntensity:1.0 });
  const gold = new THREE.MeshStandardMaterial({ color:0xc9973f, metalness:0.9, roughness:0.3, emissive:0x5a3404, emissiveIntensity:0.6 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.55,0.55,0.14,24), steel);
  disc.rotation.x = Math.PI/2; disc.castShadow = true; grp.add(disc);
  grp.add(new THREE.Mesh(new THREE.TorusGeometry(0.55,0.07,9,26), gold));
  for (let i=0;i<10;i++) { const a=i/10*Math.PI*2;
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.1,0.5,7), steel);
    blade.position.set(Math.sin(a)*0.78, Math.cos(a)*0.78, 0); blade.rotation.z = -a; grp.add(blade); }
  for (const sg of [-1,1]) {
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17,12,9), gold);
    head.position.set(0.3*sg,0.34,0.14); head.scale.set(0.85,1.1,0.9); grp.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09,0.3,8), gold);
    beak.position.set(0.5*sg,0.3,0.16); beak.rotation.z = -sg*Math.PI/2.2; grp.add(beak); }
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.24,16,12),
    new THREE.MeshStandardMaterial({ color:0xff3a2a, emissive:0xc81a08, emissiveIntensity:2.2, roughness:0.3 }));
  core.position.z = 0.14; grp.add(core);
  const trail = new THREE.Mesh(new THREE.ConeGeometry(0.42,1.6,12),
    new THREE.MeshBasicMaterial({ color:0xa8dcf0, transparent:true, opacity:0.45,
      blending:THREE.AdditiveBlending, depthWrite:false }));
  trail.position.y = -1.3; trail.rotation.x = Math.PI; grp.add(trail);
  grp.scale.setScalar(1.35);
  return grp;
}

// ---------------- Boss 近战技能组（每 Boss 4 招专属近战，非贴身掉血） ----------------
// 距离判定触发：近距离优先近战、远程技能让位；每招固定前摇+红圈/扇形预警，
// 方向在起手时锁定，玩家走出预警区即可躲开；命中才结算伤害，落地震屏+裂地+专属音。
const MELEE_MOVES = [
 [ // 1 腊味将军：笨重力量压迫，攻速慢单伤高
  { n:'肉钩横扫', fx:'hook-drag', mech:'钩拖回拉+油脂减速', shape:'arc', range:10, r:12, arc:2.5, wind:.95, dmg:34, knock:7, cd:3.6, col:0xff8a4a },
  { n:'肉山砸击', fx:'meat-quake', mech:'双环:内圈重砸+延迟外圈油爆', shape:'circle', range:11, r:8, arc:6.29, wind:1.05, dmg:38, knock:5, cd:4.0, col:0xd86a3a },
  { n:'野蛮冲撞', fx:'charge-fireline', mech:'冲撞路径留腊油火线', shape:'lunge', range:18, r:7, arc:6.29, wind:.9, dmg:42, lunge:12, knock:9, charge:true, cd:4.4, col:0xff6a3a },
  { n:'狂暴连砸', fx:'triple-crack', mech:'三段末击十字裂地圈', shape:'circle', range:11, r:7.5, arc:6.29, wind:.8, dmg:20, cd:4.6, col:0xffa03a,
    hits:[{at:0,rMul:.8,dmg:18},{at:.55,rMul:.85,dmg:20},{at:1.15,rMul:1.25,dmg:36}] } ],
 [ // 2 咖啡香烟：狂躁快速烟雾，频率高单伤低，烟雾短暂不夺操作
  { n:'烫咖啡泼击', fx:'coffee-puddles', mech:'扇形三滩烫液持续伤害', shape:'arc', range:11, r:12.5, arc:1.6, wind:.5, dmg:16, cd:2.0, col:0x8a5a34 },
  { n:'烟头灼烧', fx:'ember-interrupt', mech:'灼烧致盲+打断换弹', shape:'arc', range:8, r:9, arc:.55, wind:.42, dmg:24, blind:true, cd:2.2, col:0xff7a2a },
  { n:'烟雾冲拳', fx:'smoke-through', mech:'烟雾穿身而过+呛咳减速', shape:'lunge', range:15, r:6, arc:6.29, wind:.45, dmg:18, lunge:8.5, cd:2.0, col:0xdfe8ea },
  { n:'疯狂连击', fx:'combo-launch', mech:'左右拳横推+膝撞挑飞', shape:'arc', range:9, r:10, arc:1.1, wind:.4, dmg:12, cd:2.8, col:0xffcf8a,
    hits:[{at:0,rMul:.9,dmg:11},{at:.38,rMul:.9,dmg:12},{at:.78,rMul:1.1,dmg:22,knock:5}] } ],
 [ // 3 蛤蟆王
  { n:'舌头捕猎', fx:'tongue-pin', mech:'舌拉至身前定点+毒液持续伤害', shape:'arc', range:14, r:15, arc:.5, wind:.55, dmg:20, grab:true, cd:2.8, col:0xff8aa8 },
  { n:'蛙腿蹬踢', fx:'mud-kick', mech:'环形蹬踢+泥浆减速', shape:'ring', range:10, r:11, arc:6.29, wind:.65, dmg:28, knock:8, cd:3.0, col:0x9ae04a },
  { n:'巨蛙扑压', fx:'frog-squash', mech:'扑压毒池+压制减速', shape:'lunge', range:17, r:7.5, arc:6.29, wind:.8, dmg:34, lunge:10.5, cd:3.6, col:0x7ab83a },
  { n:'腹部碾压', fx:'belly-roll', mech:'腹部碾压推进+毒液持续伤害', shape:'ring', range:9, r:10.5, arc:6.29, wind:.95, dmg:32, knock:6, cd:4.0, col:0xa8d84a } ],
 [ // 4 雪域猛虎
  // 雪域猛虎伤害-5%(用户2026-12-17): 34/20(18,24)/28/30 -> x0.95, 新周目倍率再叠加
  { n:'猛虎扑杀', fx:'pounce-bleed', mech:'扑杀爪痕流血', shape:'lunge', range:18, r:7, arc:6.29, wind:.65, dmg:32.3, lunge:11.5, cd:3.2, col:0xffffff },
  { n:'双爪撕裂', fx:'claw-mark', mech:'首爪标记,二爪命中增伤', shape:'arc', range:10, r:11.5, arc:1.8, wind:.5, dmg:19, cd:2.8, col:0xe8f4fa,
    hits:[{at:0,rMul:.95,dmg:17.1},{at:.42,rMul:1.05,dmg:22.8}] },
  { n:'旋身甩尾', fx:'tail-spin', mech:'切线击飞+雪盲', shape:'ring', range:10, r:12, arc:6.29, wind:.7, dmg:26.6, knock:7, cd:3.2, col:0xa8dcf0 },
  { n:'锁喉扑击', fx:'choke-pin', mech:'锁喉压制重减速+流血', shape:'lunge', range:15, r:6, arc:6.29, wind:.6, dmg:28.5, lunge:9, grab:true, cd:3.8, col:0x9fd8ee } ],
 [ // 5 蜂蜜暴君/黄色巨熊
  { n:'巨熊拍击', fx:'honey-slap', mech:'蜂蜜黏滞减速', shape:'arc', range:10, r:12, arc:1.9, wind:.7, dmg:32, knock:7, cd:3.4, col:0xf2c86a },
  { n:'双掌震地', fx:'fissure-line', mech:'裂地线向前蔓延三圈', shape:'circle', range:11, r:8, arc:6.29, wind:.95, dmg:36, knock:5, cd:3.8, col:0xe8a81c },
  { n:'野蛮抱摔', fx:'bear-throw', mech:'抱摔甩出+落地眩晕减速', shape:'arc', range:9, r:10, arc:1.0, wind:.75, dmg:34, grab:true, throwOut:true, knock:11, cd:4.2, col:0xffc23a },
  { n:'狂暴碾压', fx:'bear-trample', mech:'宽判定碾压+蜜迹圈', shape:'lunge', range:16, r:7.5, arc:6.29, wind:.85, dmg:38, lunge:10, charge:true, cd:4.4, col:0xd89a2a } ],
 [ // 6 太阳肥猪独裁者
  { n:'权杖重击', fx:'scepter-flare', mech:'太阳耀斑致盲+灼伤', shape:'arc', range:11, r:12.5, arc:1.2, wind:.8, dmg:34, knock:6, cd:3.6, col:0xffc23a },
  { n:'肩部冲撞', fx:'shoulder-recoil', mech:'肩撞后自身反震后退', shape:'lunge', range:16, r:7, arc:6.29, wind:.75, dmg:36, lunge:10, charge:true, knock:8, cd:3.8, col:0xff8a2a },
  { n:'狂怒组合拳', fx:'rage-combo', mech:'左右拳交替横推+双拳击退', shape:'arc', range:10, r:11, arc:1.3, wind:.55, dmg:16, cd:3.6, col:0xffa03a,
    hits:[{at:0,rMul:.9,dmg:15},{at:.4,rMul:.95,dmg:17},{at:.85,rMul:1.15,dmg:28,knock:6}] },
  { n:'踏地震慑', fx:'stomp-drain', mech:'震慑耗体力+翻滚冷却', shape:'ring', range:10, r:11.5, arc:6.29, wind:1.0, dmg:34, knock:6, cd:4.2, col:0xe86a1c } ],
 [ // 7 钢铁沙皇
  { n:'沙皇铁拳', fx:'iron-break', mech:'铁拳额外碎甲', shape:'arc', range:10, r:11.5, arc:1.1, wind:.6, dmg:32, knock:7, cd:3.0, col:0xa8dcf0 },
  { n:'钢铁肘击', fx:'elbow-spin', mech:'肘击打转视角', shape:'arc', range:9, r:10, arc:2.2, wind:.5, dmg:28, knock:6, cd:2.8, col:0xcfeaff },
  { n:'战术擒拿', fx:'grapple-face', mech:'拉近正对Boss+打断开镜', shape:'arc', range:9, r:10, arc:.8, wind:.65, dmg:26, grab:true, knock:5, cd:3.6, col:0x8ab8d8 },
  { n:'终极震地拳', fx:'ultimate-spikes', mech:'冰刺环二次圈+冻结减速', shape:'circle', range:12, r:9, arc:6.29, wind:1.1, dmg:44, knock:8, cd:4.8, col:0xd8f0fa } ],
];
const MELEE_SND = ['slam','steam','poison','frost','honey','sun','eagle'];
// ---- 28 招专属机制: 命中状态/位移(主机与客机共用, ctx=Boss 位置/朝向/段号) ----
// 每招 fx 唯一, 不再是同 shape 换皮; 数值同级(减速/持续伤害小额, 主伤害不变)。
function fxSlow(mul, t) { const cur = (Number.isFinite(G.fxSlowT) && G.fxSlowT > 0 &&
    Number.isFinite(G.fxSlowMul) && G.fxSlowMul > 0 && G.fxSlowMul <= 1) ? G.fxSlowMul : 1;
  G.fxSlowMul = Math.min(cur, mul);
  G.fxSlowT = Math.max(clamp(finNum(G.fxSlowT), 0, 1.6), t); } // 毒计时/倍率不粘住新状态
function fxDot(dps, t) { const cur = (Number.isFinite(G.fxDotT) && G.fxDotT > 0)
    ? clamp(finNum(G.fxDotDps), 0, 4) : 0;
  G.fxDotDps = Math.max(cur, dps);
  G.fxDotT = Math.max(clamp(finNum(G.fxDotT), 0, 2.4), t); }
function applyFxStatus(fx, ctx) {
  if (!fx || !ctx || !Number.isFinite(ctx.x) || !Number.isFinite(ctx.z) || G.rollT > 0.13 || MP.downed || G.state !== 'fight' || bossState?.dead) return; // 翻滚/倒地/结算/Boss死亡不吃状态位移, 与伤害一致
  G._lastFx = fx;
  const dx = G.pos.x - ctx.x, dz = G.pos.z - ctx.z, d = Math.max(Math.hypot(dx, dz), 0.01);
  const ux = dx / d, uz = dz / d;                       // Boss->玩家
  const rx = Math.cos(ctx.yaw), rz = -Math.sin(ctx.yaw); // Boss 右手方向
  const move = (mx, mz) => moveCollide(G.pos, mx, mz, 0.7, false, G.pos.y - 1.72); // 分步: 击飞/拉拽不穿薄墙
  switch (fx) {
    case 'hook-drag': move(-ux * Math.min(2.6, Math.max(d - 3, 0)), -uz * Math.min(2.6, Math.max(d - 3, 0))); fxSlow(0.85, 1.2); break;
    case 'coffee-puddles': G.hurtT = Math.max(finNum(G.hurtT), 0.7); break;
    case 'ember-interrupt': if (G.reloadT > 0) { G.reloadT = 0; G.reloadCues = null; } break; // 烟头烫手打断换弹
    case 'smoke-through': fxSlow(0.8, 1.0); G.hurtT = Math.max(finNum(G.hurtT), 0.8); break;
    case 'combo-launch': if (ctx.hitIdx >= 2) { G.vy = 4.6; G.pos.y += 0.3; } else move(ux * 0.8, uz * 0.8); break; // 膝撞挑飞
    case 'tongue-pin': move(ctx.x + ux * 3.6 - G.pos.x, ctx.z + uz * 3.6 - G.pos.z); fxDot(3, 2.0); break; // 拉到身前定点
    case 'mud-kick': fxSlow(0.72, 1.4); break;
    case 'frog-squash': fxSlow(0.58, 0.9); break;
    case 'belly-roll': fxDot(2.5, 2.4); break;
    case 'pounce-bleed': fxDot(4, 2.0); break;
    case 'claw-mark': G._clawMarkT = 1.2; break;
    case 'tail-spin': move(uz * 3.4, -ux * 3.4); G.hurtT = Math.max(finNum(G.hurtT), 0.6); break; // 切线击飞(非径向)
    case 'choke-pin': move(-dx * 0.25, -dz * 0.25); fxSlow(0.45, 1.6); fxDot(3, 2.0); break;
    case 'honey-slap': fxSlow(0.68, 1.5); break;
    case 'bear-throw': fxSlow(0.55, 1.0); break;
    case 'bear-trample': fxSlow(0.8, 1.0); break;
    case 'scepter-flare': G.hurtT = Math.max(finNum(G.hurtT), 1.0); fxDot(3, 2.0); break;
    case 'rage-combo': if (ctx.hitIdx < 2) move(rx * (ctx.hitIdx ? 1.8 : -1.8), rz * (ctx.hitIdx ? 1.8 : -1.8)); break;
    case 'stomp-drain': G.stamina = Math.max(0, clamp(finNum(G.stamina), 0, 100) - 40); G.rollCD = clamp(finNum(G.rollCD), 0, 2.4) + 0.8; fxSlow(0.82, 1.1); break; // 毒体力/翻滚CD不毒化
    case 'iron-break': G.armor = Math.max(0, clamp(lifeNum(G.armor), 0, 100) - 15); updateHUD(); break; // 额外碎甲(NaN 护甲不毒化)
    case 'elbow-spin': G.yaw = finNum(G.yaw) + 0.55; break; // 打转视角(毒朝向不触发帧内重生传送)
    case 'grapple-face': move(-dx * 0.35, -dz * 0.35);
      G.yaw = Math.atan2(-(ctx.x - G.pos.x), -(ctx.z - G.pos.z)); // 被擒正对 Boss
      if (G.ads) { G.ads = false; $('btn-aim').classList.remove('on'); $('scope').style.display = 'none'; } break;
    case 'ultimate-spikes': fxSlow(0.62, 1.4); break;
    default: break; // meat-quake/charge-fireline/triple-crack/fissure-line/shoulder-recoil: 机制在地形/Boss 位移侧
  }
}
function burstRing(x, z, r, col, n = 10, y = 0.7) { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2;
  burst(_vAt(x + Math.sin(a) * r, y, z + Math.cos(a) * r), col, 5, 4.5); } }
// 主机侧地形/Boss 位移机制 + 分招特效几何(环/线/扇/十字各招不同, 非统一爆点)
function meleeFxTerrain(m, hitIdx, ix, iz) {
  const mv = m.mv, bp = bossState.pos, fx = mv.fx;
  const fxDirX = Math.sin(m.yaw), fxDirZ = Math.cos(m.yaw);
  switch (fx) {
    case 'hook-drag': for (let i = 0; i < 7; i++) { const a = m.yaw + (i / 6 - 0.5) * mv.arc;
      burst(_vAt(bp.x + Math.sin(a) * mv.r * 0.8, 1.6, bp.z + Math.cos(a) * mv.r * 0.8), 0xb8bcc2, 4, 3); } break; // 肉钩链弧
    case 'meat-quake': spawnZone(m.cx, m.cz, 11.5, 8, 0.6, 'sausage', 'dot'); burstRing(ix, iz, 6, 0xffa03a, 12, 1.2); break;
    case 'charge-fireline': for (let i = 1; i <= 3; i++)
      spawnZone(m.fromX + fxDirX * i * 4, m.fromZ + fxDirZ * i * 4, 3.6, 8, 0.75, 'sausage', 'dot'); break;
    case 'triple-crack': if (hitIdx >= 2) for (const [ox, oz] of [[6,0],[-6,0],[0,6],[0,-6]])
      spawnZone(ix + ox, iz + oz, 3.4, 8, 0.65, 'sausage', 'dot'); break;
    case 'coffee-puddles': for (const off of [-0.5, 0, 0.5]) { const a = m.yaw + off;
      spawnZone(bp.x + Math.sin(a) * 7.5, bp.z + Math.cos(a) * 7.5, 3.8, 7, 1.25, 'coffee', 'dot'); } break;
    case 'smoke-through': moveCollide(bp, fxDirX * 2.2, fxDirZ * 2.2, 2.6, true); // 穿身而过(分步不穿墙)
      for (let i = 0; i < 5; i++) burst(_vAt(m.fromX + fxDirX * i * 2.4, 1.7, m.fromZ + fxDirZ * i * 2.4), 0xcfd8da, 14, 2.6); break;
    case 'ember-interrupt': burst(_vAt(ix, 1.8, iz), 0xff7a2a, 26, 5); break;
    case 'frog-squash': spawnZone(m.cx, m.cz, 6, 8, 0.85, 'venom', 'slow'); burstRing(ix, iz, 5, 0x9ae04a, 10, 0.5); break;
    case 'belly-roll': moveCollide(bp, fxDirX * 3, fxDirZ * 3, 2.6, true); // 腹部碾压推进(分步不穿墙)
      burstRing(bp.x, bp.z, 4.5, 0x7ab83a, 10, 0.5); break;
    case 'mud-kick': burstRing(bp.x, bp.z, 8, 0x6a5a34, 12, 0.6); break;
    case 'claw-mark': for (let i = 0; i < 6; i++) { const k = i / 5 - 0.5;
      burst(_vAt(ix + k * 5, 1.8 - Math.abs(k) * 1.6, iz), 0xffffff, 4, 3.5);
      burst(_vAt(ix - k * 5, 1.8 - Math.abs(k) * 1.6, iz), 0xe8f4fa, 4, 3.5); } break; // X 爪痕
    case 'tail-spin': burstRing(bp.x, bp.z, 9, 0xffffff, 14, 1.0); break;
    case 'honey-slap': burst(_vAt(ix, 1.0, iz), 0xe8a81c, 34, 6); break;
    case 'fissure-line': for (let i = 1; i <= 3; i++)
      spawnZone(bp.x + fxDirX * i * 5.5, bp.z + fxDirZ * i * 5.5, 4, 8, 0.35 + i * 0.25, 'honey', 'slow'); break;
    case 'bear-trample': for (let i = 1; i <= 2; i++)
      spawnZone(m.fromX + fxDirX * i * 4.5, m.fromZ + fxDirZ * i * 4.5, 3.8, 7, 0.8, 'honey', 'slow'); break;
    case 'scepter-flare': burst(_vAt(ix, 2.4, iz), 0xffc23a, 40, 7); burstRing(ix, iz, 5, 0xff8a2a, 10, 1.6); break;
    case 'shoulder-recoil': moveCollide(bp, -fxDirX * 2.5, -fxDirZ * 2.5, 2.6, true); // 反震后退(分步不穿墙)
      burst(_vAt(bp.x, 0.5, bp.z), 0xe8b07a, 24, 7); break;
    case 'stomp-drain': burstRing(bp.x, bp.z, 8.5, 0xe86a1c, 14, 0.5); break;
    case 'iron-break': burst(_vAt(ix, 1.7, iz), 0xcfeaff, 30, 8); break;
    case 'ultimate-spikes': for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2;
      spawnZone(ix + Math.sin(a) * 8, iz + Math.cos(a) * 8, 3.2, 8, 0.65, 'eagle', 'freeze'); }
      burstRing(ix, iz, 8, 0xa8dcf0, 12, 0.8); break;
    default: break;
  }
}
const meleeCracks = [];
const _crackPool = [];
function makeCrack() { // 裂地池槽: 共享单位几何(缩放成形), 材质按槽独有(淡出/主题色)
  const grp = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color:0x1a120c, transparent:true, opacity:.85, depthWrite:false });
  const segs = [];
  for (let i=0;i<8;i++) { const seg = new THREE.Mesh(
      skillGeo('crackSeg', () => new THREE.PlaneGeometry(1, 1)), mat);
    grp.add(seg); segs.push(seg); }
  const ringMat = new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true,
    opacity:.5, depthWrite:false, side:THREE.DoubleSide });
  const ring = new THREE.Mesh(
    skillGeo('crackRing', () => new THREE.RingGeometry(0.42, 0.5, 36)), ringMat);
  ring.rotation.x = -Math.PI/2; grp.add(ring);
  return { grp, mat, ringMat, ring, segs, t:0 };
}
function releaseCrack(c) { scene.remove(c.grp);
  if (_crackPool.length < 8 && !_crackPool.includes(c)) _crackPool.push(c); }
function spawnMeleeCrack(x, z, r, col) { // 裂地：放射裂纹贴地淡出，池化复用零新建
  const c = _crackPool.pop() || makeCrack();
  c.ringMat.color.set(col); c.mat.opacity = .85; c.ringMat.opacity = .5; c.t = 4;
  for (let i=0;i<8;i++) { const len = r*(0.55+Math.random()*0.6);
    const seg = c.segs[i], a = i/8*Math.PI*2 + Math.random()*0.5;
    seg.scale.set(0.16+Math.random()*0.14, len, 1);
    seg.rotation.set(-Math.PI/2, 0, a);
    seg.position.set(Math.sin(a)*len/2, 0, Math.cos(a)*len/2); }
  c.ring.scale.set(r, r, r);
  c.grp.position.set(x, 0.09, z); scene.add(c.grp);
  meleeCracks.push(c);
  if (meleeCracks.length > 6) releaseCrack(meleeCracks.shift());
}
function updateMeleeCracks(dt) {
  if (!Number.isFinite(G.fxSlowT)) G.fxSlowT = 0; // 毒状态计时自愈
  if (!Number.isFinite(G.fxSlowMul) || G.fxSlowMul <= 0 || G.fxSlowMul > 1)
    G.fxSlowMul = 1; // 毒减速倍率不永久粘住/反加速
  if (!Number.isFinite(G.fxDotT)) G.fxDotT = 0;
  G.fxSlowT = clamp(G.fxSlowT, 0, 1.6); // 大有限毒值钳回合法上限: 减速/DoT 不永久粘住
  G.fxDotT = clamp(G.fxDotT, 0, 2.4);
  G.fxDotDps = clamp(finNum(G.fxDotDps), 0, 4);
  if (!Number.isFinite(G._clawMarkT)) G._clawMarkT = 0;
  G._clawMarkT = clamp(G._clawMarkT, 0, 1.2);
  if (G.fxSlowT > 0) G.fxSlowT -= dt; // 技能减速/持续伤害状态 tick
  if (G._clawMarkT > 0) G._clawMarkT -= dt;
  if (G.fxDotT > 0 && G.state === 'fight') { G.fxDotT -= dt; // 倒地期间计时照常到期(同减速/爪痕), 不冻结到救援后发作
    if (!MP.downed && !bossState?.dead) { // Boss死亡演出DoT只到期不扣血, 与hurtPlayer门控一致
      G.hp = clamp(lifeNum(G.hp, 300), 0, 300); // 毒血自愈: NaN血此前DoT永不判死
      if (G.rollT <= 0.13) G.hp -= Math.max(0, finNum(G.fxDotDps)) * dt; // 翻滚无敌帧内不扣血, 与 hurtPlayer/状态施加口径一致(此前穿翻滚扣到负血不判死)
      updateHUD();
      if (G.hp <= 0) hurtPlayer(9999, bossState?.pos.x, bossState?.pos.z, 'dot'); } }
  for (let i=meleeCracks.length-1;i>=0;i--) { const c = meleeCracks[i]; c.t -= dt;
    const o = clamp(c.t/4, 0, 1); c.mat.opacity = .85*o; c.ringMat.opacity = .5*o;
    if (c.t <= 0) { releaseCrack(c); meleeCracks.splice(i,1); } }
}
function meleeTelegraph(mv, yaw, bp) { // 红圈/扇形预警，固定在起手位置与方向
  // 几何按招式参数缓存共享、材质全场共享: 每招施放零新建零泄漏(主机/客机同路)
  let mesh, cx = bp.x, cz = bp.z;
  if (mv.shape === 'arc') {
    mesh = new THREE.Mesh(skillGeo(`ta${mv.r}|${mv.arc}`,
      () => new THREE.CircleGeometry(mv.r, 36, Math.PI/2 - mv.arc/2, mv.arc)), _teleFillMat);
    mesh.rotation.x = -Math.PI/2; mesh.rotation.z = yaw + Math.PI; // 扇形中心对齐 Boss 前方(sin,cos), 此前 -yaw 使扇面镜像到身后
  } else {
    const off = mv.shape === 'ring' ? 0 : mv.shape === 'lunge' ? mv.lunge : mv.r*0.72;
    cx = bp.x + Math.sin(yaw)*off; cz = bp.z + Math.cos(yaw)*off;
    mesh = new THREE.Mesh(skillGeo('tc' + mv.r,
      () => new THREE.CircleGeometry(mv.r, 40)), _teleFillMat);
    mesh.rotation.x = -Math.PI/2;
  }
  mesh.position.set(cx, 0.08, cz); scene.add(mesh);
  const edge = new THREE.Mesh(skillGeo(`te${mv.shape}|${mv.r}|${mv.arc}`,
    () => new THREE.RingGeometry(
      mv.shape==='arc' ? mv.r-0.4 : mv.r-0.35, mv.r, 40,
      1, mv.shape==='arc' ? Math.PI/2 - mv.arc/2 : 0,
      mv.shape==='arc' ? mv.arc : Math.PI*2)), _teleEdgeMat);
  edge.rotation.x = -Math.PI/2; if (mv.shape === 'arc') edge.rotation.z = yaw + Math.PI;
  edge.position.set(cx, 0.1, cz); scene.add(edge);
  // 预警半径必须覆盖实际命中半径: 多段末段 rMul>1 与狂暴碾压宽判定 1.25
  // 此前红圈比命中圈小, 站在圈外仍被打。按最大段缩放预警(判定数值不动)。
  const telScale = Math.max(...(mv.hits ? mv.hits.map(h => h.rMul ?? 1) : [1]),
    mv.fx === 'bear-trample' ? 1.25 : 1);
  if (telScale !== 1) { mesh.scale.set(telScale, telScale, 1);
    edge.scale.set(telScale, telScale, 1); }
  return { mesh, edge, cx, cz };
}
function circleTelegraph(x, z, r) { // 跃砸落点预警圈(半径=落地伤害半径)
  const mesh = new THREE.Mesh(skillGeo('tc' + r,
    () => new THREE.CircleGeometry(r, 40)), _teleFillMat);
  mesh.rotation.x = -Math.PI/2; mesh.position.set(x, 0.08, z); scene.add(mesh);
  const edge = new THREE.Mesh(skillGeo(`tecircle|${r}|6.29`,
    () => new THREE.RingGeometry(r - 0.35, r, 40)), _teleEdgeMat);
  edge.rotation.x = -Math.PI/2; edge.position.set(x, 0.1, z); scene.add(edge);
  return { mesh, edge, cx:x, cz:z, r };
}
function spawnPounceTel(x, z, r) { clearPounceTel();
  bossState._pounceTel = circleTelegraph(x, z, r); }
function clearPounceTel() { if (bossState?._pounceTel) {
  scene.remove(bossState._pounceTel.mesh, bossState._pounceTel.edge);
  bossState._pounceTel = null; } }
function startMelee(dist, targetYaw) {
  if (!bossState || bossState.dead || G.state !== 'fight') return false; // 死亡/结算后不再起近战
  // 入口互斥门控与调用方同口径: 施放/跃空/出场中不起近战(此前只靠
  // updateBoss 调用方挡, 入口本身可与 cast/jumping/entrance 重叠)
  if (bossState.cast || bossState.jumping || bossState.entranceT > 0) return false;
  const moves = MELEE_MOVES[G.stage-1];
  let idx = Number.isInteger(bossState.meleeIdx) &&
    bossState.meleeIdx >= 0 && bossState.meleeIdx < moves.length ? bossState.meleeIdx : 0;
  let mv = moves[idx]; // 毒轮换下标自愈, 不读 undefined 招式崩溃
  if (dist > mv.range) { // 太远：换突进招拉近（七关无突进招, 无招可用就继续追近不崩）
    const li = moves.findIndex(m => m.shape === 'lunge');
    if (li >= 0 && dist <= moves[li].range) { idx = li; mv = moves[li]; } else return false; }
  // 朝向门控: 玩家绕到身后时不背身放招(前摇锁向必 whiff), 转过身再打; 环形招居中不需朝向
  if (targetYaw !== undefined && mv.shape !== 'ring') {
    let dy = targetYaw - bossState.yaw;
    while (dy > Math.PI) dy -= Math.PI*2; while (dy < -Math.PI) dy += Math.PI*2;
    if (Math.abs(dy) > 0.65) return false; }
  bossState.meleeIdx = (idx + 1) % moves.length; // 轮换出招，4 招都会用
  if (bossState.melee) { scene.remove(bossState.melee.mesh, bossState.melee.edge);
    bossState.melee = null; } // 重起近战先清旧预警, 不留孤儿红圈
  const yaw = bossState.yaw, bp = bossState.pos;
  const tel = meleeTelegraph(mv, yaw, bp);
  bossState.melee = { mv, idx, t:0, wind:mv.wind*(bossState.phase2?0.85:1),
    yaw, x:bp.x, z:bp.z, ...tel, struck:false, fromX:bp.x, fromZ:bp.z };
  bossState.attackT = mv.wind + 0.5;
  ensureAudio(); getBossAudio().windup(G.stage, idx, bossPos3()); // 释放静音规则: 前摇蓄力/破风不吼, 落点才响
  audioLog.push({ kind:'melee-windup-' + G.stage + '-' + idx, t:performance.now() });
  return true;
}
function strikeMelee(m, spec) {
  const mv = m.mv, bp = bossState.pos;
  const dx = G.pos.x - m.x, dz = G.pos.z - m.z, dBoss = Math.hypot(dx, dz);
  let dmg = spec?.dmg ?? mv.dmg; const baseDmg = dmg; const hitIdx = spec ? mv.hits.indexOf(spec) : 0; // m.hitIdx 调用前已自增, 用 spec 反查段号
  const rMul = (spec?.rMul ?? 1) * (mv.fx === 'bear-trample' ? 1.25 : 1); // 狂暴碾压宽判定(双臂抡扫)
  let hit = false;
  if (mv.shape === 'arc') {
    let da = Math.atan2(dx, dz) - m.yaw;
    while (da > Math.PI) da -= Math.PI*2; while (da < -Math.PI) da += Math.PI*2;
    hit = dBoss <= mv.r*rMul && Math.abs(da) <= mv.arc/2;
  } else hit = Math.hypot(G.pos.x-m.cx, G.pos.z-m.cz) <= mv.r*rMul;
  if (G.pos.y > 3.2) hit = false; // 跳起可躲地面重击
  if (hit && !lineClear(bp.x, bp.z, G.pos.x, G.pos.z, 0.3, true, 1.8))
    hit = false; // 隔墙不命中: 前摇后躲到墙后须有效(低掩体不挡 Boss 手臂)
  if (mv.fx === 'claw-mark') { if (hitIdx === 0 && hit) m.fxMark = true;
    else if (hitIdx >= 1 && hit && m.fxMark) dmg *= 1.35; } // 首爪标记命中, 二爪增伤(主机/客机同判)
  const ix = mv.shape === 'arc' ? bp.x + Math.sin(m.yaw)*mv.r*0.62 : m.cx;
  const iz = mv.shape === 'arc' ? bp.z + Math.cos(m.yaw)*mv.r*0.62 : m.cz;
  burst(_vAt(ix, 0.6, iz), mv.col, 42, 11);
  burst(_vAt(ix, 0.4, iz), 0x8a7a66, 26, 8); // 碎石尘土
  burst(_vAt(ix, 1.1, iz), mv.col, 22, 6.5); // 招式主题色命中特效
  if (mv.shape === 'arc') for (let i=0;i<5;i++) { const aa = m.yaw + (i/4-0.5)*mv.arc*0.8;
    burst(_vAt(bp.x+Math.sin(aa)*mv.r*0.55, 1.4, bp.z+Math.cos(aa)*mv.r*0.55), mv.col, 7, 4); } // 横扫/扇形轨迹粒子
  explosionFx(_vAt(ix, 0.7, iz), Math.max(0.9, mv.r/6));
  spawnMeleeCrack(ix, iz, mv.r*0.8, mv.col);
  ensureAudio(); if (hit) { getBossAudio().meleeHit(G.stage, m.idx, { x:ix, y:1.4, z:iz }); getAudio().bossHit(G.stage, { x:ix, y:1.4, z:iz }); } else getAudio().bossMelee(G.stage, m.idx, { x:ix, y:1.4, z:iz }, false); skillImpactSound(ix, iz, 1.25, MELEE_SND[G.stage-1], mv.fx); // 分招签名落点声
  const pd = Math.hypot(G.pos.x-ix, G.pos.z-iz);
  if (pd < 34) G.shake = Math.max(G.shake, 0.42*(1-pd/34)); // 重击震屏
  if (mv.shape === 'lunge') getAudio().bossCharge(G.stage, bossPos3());
  audioLog.push({ kind:'melee-strike-' + G.stage + '-' + m.idx + (hit?'-hit':'-miss'), t:performance.now() });
  meleeFxTerrain(m, hitIdx, ix, iz); // 专属地形/Boss位移/特效几何
  if (coopHost() && coopRemoteFresh() && !MP.remoteDowned) {
    const gx = MP.remote.x - m.x, gz = MP.remote.z - m.z;
    let gHit = false;
    if (mv.shape === 'arc') { let da = Math.atan2(gx, gz) - m.yaw;
      while (da > Math.PI) da -= Math.PI*2; while (da < -Math.PI) da += Math.PI*2;
      gHit = Math.hypot(gx, gz) <= mv.r*rMul && Math.abs(da) <= mv.arc/2; }
    else gHit = Math.hypot(MP.remote.x-m.cx, MP.remote.z-m.cz) <= mv.r*rMul;
    if (MP.remote.y > 3.2) gHit = false; // 与房主跳跃躲阈值一致(原4.9客机永远躲不掉)
    if (gHit && !lineClear(bp.x, bp.z, MP.remote.x, MP.remote.z, 0.3, true, 1.8))
      gHit = false; // 客机隔墙同样不结算
    let gDmg = baseDmg; // 双爪标记按客机自己首爪是否命中结算, 不借房主标记(此前房主中/客机未中也增伤, 反之客机中了不增伤)
    if (mv.fx === 'claw-mark') { if (hitIdx === 0 && gHit) m.fxMarkGuest = true;
      else if (hitIdx >= 1 && gHit && m.fxMarkGuest) gDmg *= 1.35; }
    if (gHit) coopHurtGuest(gDmg, bp.x, bp.z, { knock:(mv.fx === 'hook-drag' || mv.fx === 'tail-spin') ? 0 : (spec?.knock ?? mv.knock),
      blind:!!mv.blind, throwOut:!!mv.throwOut, grab:!!mv.grab, fx:mv.fx, hitIdx,
      mx:m.x, mz:m.z, fxX:bp.x, fxZ:bp.z, yaw:m.yaw }); } // fx 位移基准=打击时 Boss 位(同房主), 击退基准=起手位
  if (hit) { hurtPlayer(dmg, bp.x, bp.z);
    // 翻滚无敌/倒地/已被击杀结算: 不击退不致盲不抓取不叠状态(此前只免伤害)
    if (G.rollT > 0.13 || MP.downed || G.state !== 'fight') return;
    const knock = (mv.fx === 'hook-drag' || mv.fx === 'tail-spin') ? 0 : (spec?.knock ?? mv.knock); // 钩拖/甩尾改切线/回拉位移
    if (knock) { const kd = Math.max(dBoss,1);
      moveCollide(G.pos, dx/kd*knock*0.55, dz/kd*knock*0.55, 0.7, false, G.pos.y-1.72); } // 击退分步不穿墙
    if (mv.blind) G.hurtT = Math.max(finNum(G.hurtT), 1.1); // 烟头灼烧短暂视野干扰，不夺操作
    if (mv.throwOut) { // 野蛮抱摔：先抱到身前再甩出（与清单抱摔一致）, 分步不甩穿墙
      const tx = bp.x + Math.sin(m.yaw)*4.2 + dx/Math.max(dBoss,1)*7;
      const tz = bp.z + Math.cos(m.yaw)*4.2 + dz/Math.max(dBoss,1)*7;
      moveCollide(G.pos, tx-G.pos.x, tz-G.pos.z, 0.7, false, G.pos.y-1.72); }
    else if (mv.grab && !['tongue-pin','choke-pin','grapple-face'].includes(mv.fx))
      moveCollide(G.pos, (bp.x-G.pos.x)*0.45, (bp.z-G.pos.z)*0.45, 0.7, false, G.pos.y-1.72); // 其余抓取拉近, 分步不拉穿墙
    applyFxStatus(mv.fx, { x:bp.x, z:bp.z, yaw:m.yaw, hitIdx }); // 专属命中状态/位移
  } else if (mv.grab) m.recoverBonus = 0.7; // 抓取失败硬直恢复
}
function updateMelee(dt) { // 返回动画阶段 0..1；前摇站桩蓄力，突进招在打击段位移
  const m = bossState.melee; if (!m) return 0;
  dt = clamp(finNum(dt), 0, 0.05);
  if (![m.cx, m.cz, m.x, m.z, m.yaw].every(Number.isFinite)) {
    scene.remove(m.mesh, m.edge); bossState.melee = null; bossState.crouch = 0;
    return 0; } // 毒中心/朝向取消招式, 预警与判定不脱节卡死
  if (!Number.isFinite(m.t)) m.t = 0; // 毒 t/wind 此前招式永不结束姿态卡死
  if (!(m.wind > 0 && Number.isFinite(m.wind))) m.wind = m.mv.wind || 0.8;
  // 大有限/负毒值钳回合法区间: t=-100/wind=1e9/recover/stun=1e9 此前
  // 前摇或收招永久卡死(Boss 站桩+红圈常驻); 合法 wind=mv.wind 或二阶段x0.85
  m.wind = clamp(m.wind, (m.mv.wind || 0.8) * 0.85, m.mv.wind || 0.8);
  if (!Number.isFinite(m.recoverBonus)) m.recoverBonus = 0;
  if (!Number.isFinite(m.stun)) m.stun = 0;
  m.recoverBonus = clamp(m.recoverBonus, 0, 0.7);
  m.stun = clamp(m.stun, 0, 1.1);
  m.t = clamp(m.t, 0, m.wind + (m.mv.shape === 'lunge' ? 0.3 : 0.22) +
    (m.mv.hits ? m.mv.hits[m.mv.hits.length - 1].at : 0) + 0.45 +
    m.recoverBonus + m.stun);
  if (m.hitIdx !== undefined && (!Number.isInteger(m.hitIdx) || m.hitIdx < 0))
    m.hitIdx = 0;
  m.t += dt;
  const lastHit = m.mv.hits ? m.mv.hits[m.mv.hits.length-1].at : 0;
  const strikeDur = (m.mv.shape === 'lunge' ? 0.3 : 0.22) + lastHit, recover = 0.45 + (m.recoverBonus||0) + (m.stun||0);
  if (m.t < m.wind) { // 前摇：预警闪烁加密，Boss 蓄力不动（可走出红圈）
    const k = m.t / m.wind;
    m.mesh.material.opacity = 0.24 + 0.3*k*Math.abs(Math.sin(G.time*(8+10*k)));
    bossState.crouch = k;
    return k * 0.4;
  }
  if (!m.struck) { m.struck = true; m.hitIdx = 0;
    if (!m.mv.hits && m.mv.shape !== 'lunge') { strikeMelee(m);
      scene.remove(m.mesh, m.edge); } } // 多段/突进预警存续到末段/抵达, 不首段即消失
  if (m.mv.hits) { while (m.hitIdx < m.mv.hits.length &&
      m.t - m.wind >= m.mv.hits[m.hitIdx].at) { strikeMelee(m, m.mv.hits[m.hitIdx++]);
      if (G.state !== 'fight' || bossState.dead) break; } // 首段击杀/结算后余段不再结算
    if (m.hitIdx >= m.mv.hits.length && m.mesh.parent) scene.remove(m.mesh, m.edge); }
  const st = (m.t - m.wind) / strikeDur;
  if (st < 1) {
    if (m.mv.shape === 'lunge') { const e = 1-(1-st)*(1-st);
      // 从当前位置分步逼近落点: 此前每帧从起点重算坐标覆盖碰撞结果, 隔墙突进穿墙
      const tx = m.fromX + Math.sin(m.yaw)*m.mv.lunge*e;
      const tz = m.fromZ + Math.cos(m.yaw)*m.mv.lunge*e;
      bossState.pos.y = Math.sin(st*Math.PI)*1.1;
      moveCollide(bossState.pos, tx-bossState.pos.x, tz-bossState.pos.z, 2.6, true);
      if (m.mv.charge && Math.hypot(bossState.pos.x-tx, bossState.pos.z-tz) > 1.2 && !m.stun) {
        m.stun = 1.1; audioLog.push({kind:'melee-charge-stun',t:performance.now()}); } } // 冲撞障碍硬直
    bossState.crouch = Math.max(0, 1-st*1.6);
    if (m.mv.shape === 'lunge' && !m.lungeStruck && st >= 0.6) {
      m.lungeStruck = true; strikeMelee(m); scene.remove(m.mesh, m.edge);
    } // 突进判定等本体抵达落点圈再结算, 不前摇刚结束就隔空命中
    return 0.4 + st*0.35;
  }
  if (m.mv.shape === 'lunge' && !m.lungeStruck) { // 大 dt 跳过打击段也补判定
    m.lungeStruck = true; strikeMelee(m); scene.remove(m.mesh, m.edge); }
  bossState.pos.y = 0;
  const rt = (m.t - m.wind - strikeDur) / recover;
  if (rt >= 1) { bossState.melee = null; bossState.crouch = 0;
    bossState.meleeCD = (m.mv.cd || 3) * (bossState.phase2 ? 0.8 : 1) + Math.random()*0.5; return 0; } // 每招独立冷却
  return 0.75 + rt*0.25;
}
// ---------------- Boss 上半身技能姿态层（28 近战逐招 + 远程施放） ----------------
// 分层混合：模型 update() 负责行走/呼吸/待机（下半身+基础摆臂），本层在其后
// 叠加技能姿态偏移（肩/肘/躯干/头/下颌/尾/舌/武器/髋膝），行走时放远程
// 技能腿继续迈步、手做施放动作；近战站桩时躯干手臂全程参与。姿态目标由
// 前摇(蓄力姿)->打击帧(命中姿，判定瞬间到达)->收招(平滑回零) 时间线驱动，
// 偏移量再经帧率无关指数平滑，杜绝跳变/卡顿。每招姿态与清单动作一一对应。
const POSE_CH = ['shLx','shLz','shRx','shRz','elL','elR','torX','torY','torZ','torY2',
  'headX','headY','jaw','hipLx','hipRx','kneeL','kneeR','tailY','tailX','tongue','weapX','weapZ'];
// 约定：shX 负=抬臂向前/过头，正=后摆；shZ 左负右正=外展；el 负=屈肘；
 // torX 正=前倾，torY=扭腰，torY2=躯干升降；headX 正=低头前探；hipX 负=抬腿向前
const MELEE_POSES = [
 [ // 1 腊味将军
  { w:{shRx:-1.5,shRz:1.15,elR:-0.5,torY:-0.55,torX:-0.08,headY:-0.3,jaw:0.35,shLx:0.35,shLz:-0.7}, // 肉钩横扫：右臂高抬外展扭腰蓄力
    s:{shRx:-1.35,shRz:-0.95,elR:-0.15,torY:0.62,torX:0.22,headY:0.35,jaw:0.55,shLx:-0.5,shLz:0.45,weapZ:-0.9} }, // 横向挥过身体大扇形
  { w:{shLx:-2.75,shRx:-2.75,shLz:-0.35,shRz:0.35,elL:-0.35,elR:-0.35,torX:-0.22,torY2:0.12,headX:-0.3,jaw:0.6,hipLx:0.25,hipRx:-0.25}, // 肉山砸击：双手举过头顶
    s:{shLx:-0.55,shRx:-0.55,shLz:0.3,shRz:-0.3,elL:-0.1,elR:-0.1,torX:0.62,torY2:-0.22,headX:0.42,jaw:0.7,hipLx:-0.3,hipRx:0.3} }, // 猛砸地面前倾下沉
  { w:{torX:0.38,torY2:-0.14,shLx:0.75,shRx:0.75,shLz:-0.55,shRz:0.55,elL:-0.7,elR:-0.7,headX:0.3,jaw:0.4,hipLx:-0.45,hipRx:0.5,kneeL:0.5}, // 野蛮冲撞：身体前倾双臂后摆蓄力
    s:{torX:0.55,torY2:-0.05,shLx:0.95,shRx:0.95,shLz:-0.85,shRz:0.85,elL:-0.35,elR:-0.35,headX:0.18,jaw:0.65,hipLx:0.55,hipRx:-0.6,kneeR:0.45} }, // 冲锋臂后掠腿交替
  { w:{shLx:-2.5,shRx:-2.5,torX:-0.15,headX:-0.25,jaw:0.55},
    hits:[{shLx:-0.6,shRx:-2.3,torX:0.42,torY:-0.3,headX:0.35,jaw:0.6}, // 狂暴连砸1 左砸
          {shLx:-2.3,shRx:-0.6,torX:0.46,torY:0.3,headX:0.38,jaw:0.65}, // 2 右砸
          {shLx:-0.45,shRx:-0.45,shLz:0.35,shRz:-0.35,torX:0.72,torY2:-0.26,headX:0.5,jaw:0.8}] } ], // 3 双手大砸
 [ // 2 咖啡与香烟
  { w:{shRx:-2.2,shRz:0.5,elR:-0.9,torY:-0.35,torX:-0.1,headX:-0.2,jaw:0.4,shLx:-0.7,elL:-1.0,weapX:-0.8}, // 烫咖啡泼击：举起咖啡容器
    s:{shRx:-1.15,shRz:-0.25,elR:-0.15,torY:0.4,torX:0.38,headX:0.3,jaw:0.6,shLx:0.45,weapX:1.15} }, // 向前泼洒容器倾倒
  { w:{shRx:-0.85,elR:-1.65,torY:-0.42,torX:0.12,headY:-0.25,headX:0.1,jaw:0.25,shLx:0.5}, // 烟头灼烧：收臂蓄势贴近
    s:{shRx:-1.5,elR:-0.08,torY:0.35,torX:0.45,headX:0.38,headY:0.15,jaw:0.55,shLx:0.75,shLz:-0.6} }, // 燃烧烟头直刺+头前探
  { w:{shRx:-0.55,elR:-1.9,torY:-0.5,torX:0.18,headX:0.22,jaw:0.5,shLx:-0.9,elL:-0.6}, // 烟雾冲拳：吸气收拳扭腰
    s:{shRx:-1.62,elR:-0.05,torY:0.45,torX:0.42,headX:0.3,jaw:0.7,shLx:0.85,shLz:-0.75,hipLx:-0.5,hipRx:0.55} }, // 快速冲拳全身送出
  { w:{shLx:-0.8,shRx:-0.8,elL:-1.7,elR:-1.7,torX:0.15,jaw:0.45},
    hits:[{shLx:-1.55,elL:-0.08,shRx:-0.7,elR:-1.8,torY:-0.42,torX:0.3,headY:-0.2,jaw:0.55}, // 疯狂连击 左拳
          {shRx:-1.55,elR:-0.08,shLx:-0.7,elL:-1.8,torY:0.42,torX:0.34,headY:0.2,jaw:0.6}, // 右拳
          {shLx:-0.9,shRx:-0.9,elL:-1.4,elR:-1.4,torX:0.5,torY2:0.1,headX:0.35,jaw:0.75,hipRx:-1.25,kneeR:1.15,hipLx:0.3}] } ], // 膝撞末击
 [ // 3 蛤蟆王（四足：前肢=臂，后腿=髋膝，舌/喉囊参与）
  { w:{torX:-0.14,torY2:0.1,headX:-0.28,jaw:0.25,tongue:-0.25,shLx:0.25,shRx:0.25}, // 舌头捕猎：仰头张口蓄势
    s:{torX:0.3,headX:0.42,jaw:0.85,tongue:2.6,shLx:-0.45,shRx:-0.45,elL:-0.4,elR:-0.4} }, // 舌头弹射抓取
  { w:{torY:-0.3,torX:0.16,torY2:-0.12,hipRx:0.55,kneeR:0.85,headY:-0.3,jaw:0.4,shLx:-0.3}, // 蛙腿蹬踢：后腿折叠蓄力扭身
    s:{torY:0.55,torX:0.28,hipRx:-1.15,kneeR:-0.25,headY:0.35,jaw:0.65,shLx:0.4,shRx:-0.5} }, // 后腿横扫蹬出
  { w:{torX:0.3,torY2:-0.2,shLx:0.5,shRx:0.5,elL:-0.8,elR:-0.8,hipLx:0.45,hipRx:0.45,kneeL:0.8,kneeR:0.8,headX:0.2,jaw:0.35}, // 巨蛙扑压：蹲伏蓄力
    s:{torX:0.52,torY2:-0.08,shLx:-1.25,shRx:-1.25,shLz:-0.8,shRz:0.8,elL:-0.15,elR:-0.15,hipLx:-0.7,hipRx:-0.7,headX:0.45,jaw:0.8} }, // 扑出前肢张开腹部压下
  { w:{torX:-0.2,torY2:0.22,headX:-0.3,jaw:0.5,shLx:-0.85,shRx:-0.85,shLz:-0.6,shRz:0.6}, // 腹部碾压：抬起前身
    s:{torX:0.48,torY2:-0.3,torZ:0.22,headX:0.4,jaw:0.75,shLx:0.55,shRx:0.55,shLz:0.4,shRz:-0.4} } ], // 腹部碾压地面滚动
 [ // 4 老虎（四足：前爪/头/尾）
  { w:{torX:0.24,torY2:-0.16,shLx:0.45,shRx:0.45,elL:-0.7,elR:-0.7,hipLx:0.4,hipRx:0.4,headX:0.28,jaw:0.45,tailX:-0.4}, // 猛虎扑杀：压低前身蓄力
    s:{torX:-0.12,torY2:0.12,shLx:-1.45,shRx:-1.45,shLz:-0.55,shRz:0.55,elL:-0.2,elR:-0.2,hipLx:-0.8,hipRx:-0.8,headX:0.15,jaw:0.9,tailX:0.5} }, // 扑出双爪前伸张口
  { w:{shLx:-1.7,shRx:-1.7,shLz:-0.7,shRz:0.7,elL:-0.55,elR:-0.55,torX:-0.14,headX:-0.15,jaw:0.6},
    hits:[{shLx:-0.55,shLz:0.55,elL:-0.1,shRx:-1.85,torY:-0.38,torX:0.3,headY:-0.25,jaw:0.75}, // 双爪撕裂 左爪下撕
          {shRx:-0.55,shRz:-0.55,elR:-0.1,shLx:-1.85,torY:0.38,torX:0.36,headY:0.25,jaw:0.85}] }, // 右爪下撕
  { w:{torY:-0.65,headY:-0.5,tailY:-1.15,torX:0.18,torY2:-0.1,jaw:0.4,shLx:0.3,shRx:-0.3}, // 旋身甩尾：扭身蓄势尾巴卷起
    s:{torY:1.5,headY:0.7,tailY:1.7,tailX:0.35,torX:0.3,torZ:0.18,jaw:0.7,shLx:-0.7,shRx:0.6} }, // 旋身甩尾横扫一圈
  { w:{torX:0.3,torY2:-0.14,headX:0.35,jaw:0.3,shLx:0.4,shRx:0.4,hipLx:0.4,hipRx:0.4,tailX:-0.45}, // 锁喉扑击：低头蓄力
    s:{torX:0.42,torY2:0.05,headX:0.55,jaw:1.0,shLx:-1.3,shRx:-1.3,shLz:0.45,shRz:-0.45,elL:-0.85,elR:-0.85,hipLx:-0.6,hipRx:-0.6} } ], // 扑向喉咙咬合抓取
 [ // 5 黄色巨熊
  { w:{shRx:-2.45,shRz:0.75,elR:-0.45,torY:-0.42,torX:-0.12,headY:-0.25,jaw:0.55,shLx:-0.6,shLz:-0.7}, // 巨熊拍击：右掌高举
    s:{shRx:-0.5,shRz:-0.35,elR:-0.12,torY:0.38,torX:0.5,torY2:-0.14,headX:0.4,jaw:0.8,shLx:0.55} }, // 熊掌拍下
  { w:{shLx:-2.7,shRx:-2.7,shLz:-0.5,shRz:0.5,elL:-0.3,elR:-0.3,torX:-0.2,torY2:0.14,headX:-0.32,jaw:0.65}, // 双掌震地：双掌过头
    s:{shLx:-0.42,shRx:-0.42,shLz:0.4,shRz:-0.4,elL:-0.08,elR:-0.08,torX:0.68,torY2:-0.26,headX:0.48,jaw:0.85,hipLx:-0.28,hipRx:0.28} }, // 双掌砸地震地
  { w:{shLx:-1.35,shRx:-1.35,shLz:-1.05,shRz:1.05,elL:-0.35,elR:-0.35,torX:-0.06,jaw:0.6,headX:-0.12}, // 野蛮抱摔：双臂大张
    s:{shLx:-1.5,shRx:-1.5,shLz:0.75,shRz:-0.75,elL:-1.15,elR:-1.15,torX:0.58,torY:0.3,torY2:-0.16,headX:0.45,jaw:0.85} }, // 合抱抱摔扭身甩出
  { w:{torX:0.4,torY2:-0.16,shLx:0.7,shRx:0.7,shLz:-0.8,shRz:0.8,elL:-0.6,elR:-0.6,headX:0.3,jaw:0.6,hipLx:-0.45,hipRx:0.5}, // 狂暴碾压：俯身蓄力
    s:{torX:0.58,shLx:-1.9,shRx:0.85,shLz:-0.9,shRz:0.9,torY:-0.35,headX:0.22,jaw:0.85,hipLx:0.6,hipRx:-0.65,kneeR:0.5} } ], // 碾压冲锋双臂抡扫
 [ // 6 太阳肥猪独裁者
  { w:{shRx:-2.65,shRz:0.45,elR:-0.5,torY:-0.3,torX:-0.16,headX:-0.3,jaw:0.5,shLx:-0.85,shLz:-0.65,weapX:-0.7}, // 权杖重击：权杖高举过头
    s:{shRx:-0.62,shRz:-0.2,elR:-0.12,torY:0.28,torX:0.58,torY2:-0.18,headX:0.45,jaw:0.75,shLx:0.5,weapX:0.95} }, // 权杖重砸
  { w:{torY:-0.62,torX:0.3,torY2:-0.12,shLx:-0.95,elL:-1.25,shRx:0.65,headY:-0.35,headX:0.2,jaw:0.45,hipLx:-0.45,hipRx:0.5}, // 肩部冲撞：侧身沉肩蓄力
    s:{torY:-0.78,torX:0.48,shLx:-1.1,elL:-1.45,shRx:0.9,shRz:0.7,headY:-0.3,headX:0.28,jaw:0.7,hipLx:0.6,hipRx:-0.65} }, // 肩膀领冲
  { w:{shLx:-0.85,shRx:-0.85,elL:-1.75,elR:-1.75,torX:0.14,jaw:0.5},
    hits:[{shLx:-1.6,elL:-0.08,shRx:-0.75,elR:-1.85,torY:-0.45,torX:0.32,headY:-0.22,jaw:0.65}, // 狂怒组合拳 左
          {shRx:-1.6,elR:-0.08,shLx:-0.75,elL:-1.85,torY:0.45,torX:0.36,headY:0.22,jaw:0.7}, // 右
          {shLx:-1.75,shRx:-1.75,elL:-0.1,elR:-0.1,torX:0.55,torY2:0.08,headX:0.4,jaw:0.9,hipRx:-0.55,kneeR:0.6}] }, // 双拳重击末段
  { w:{hipRx:-1.05,kneeR:0.95,torY2:0.18,torX:-0.12,shLx:-2.15,shRx:-2.15,shLz:-0.75,shRz:0.75,headX:-0.28,jaw:0.6,hipLx:0.18}, // 踏地震慑：抬腿双臂上扬
    s:{hipRx:0.32,kneeR:0.08,torY2:-0.24,torX:0.42,shLx:-0.55,shRx:-0.55,shLz:0.45,shRz:-0.45,headX:0.42,jaw:0.85} } ], // 猛踏震地双臂下压
 [ // 7 钢铁沙皇
  { w:{shRx:-0.6,elR:-1.95,torY:-0.52,torX:0.1,headY:-0.28,jaw:0.35,shLx:-1.05,elL:-1.1,weapX:0.6}, // 沙皇铁拳：右拳收至腰侧蓄力（盾护身前）
    s:{shRx:-1.66,elR:-0.05,torY:0.48,torX:0.4,headX:0.32,headY:0.18,jaw:0.65,shLx:0.7,shLz:-0.6,hipLx:-0.45,hipRx:0.5,weapX:-0.5} }, // 铁拳直轰
  { w:{shRx:-1.25,elR:-2.15,torY:-0.68,torX:0.16,headY:-0.4,jaw:0.4,shLx:-0.7,elL:-0.9}, // 钢铁肘击：屈肘扭身蓄势
    s:{shRx:-1.45,elR:-2.3,torY:0.85,torX:0.34,torZ:0.16,headY:0.45,headX:0.28,jaw:0.65,shLx:0.65,shLz:-0.8} }, // 肘部横扫旋身
  { w:{shLx:-1.15,shLz:-0.55,elL:-0.55,torY:0.32,torX:0.08,headY:0.2,jaw:0.35,shRx:0.45,elR:-0.8}, // 战术擒拿：左手探出瞄准
    s:{shLx:-1.62,shLz:0.3,elL:-1.25,torY:-0.42,torX:0.46,headX:0.38,jaw:0.6,shRx:-0.85,elR:-1.5} }, // 擒拿抓握回拉扭身
  { w:{shLx:-2.8,shRx:-2.8,shLz:-0.4,shRz:0.4,elL:-0.4,elR:-0.4,torX:-0.24,torY2:0.16,headX:-0.36,jaw:0.6,hipLx:-0.3,kneeL:0.4}, // 终极震地拳：双拳过头蓄力
    s:{shLx:-0.5,shRx:-0.5,shLz:0.35,shRz:-0.35,elL:-0.08,elR:-0.08,torX:0.72,torY2:-0.3,headX:0.52,jaw:0.85,hipLx:-0.75,kneeL:1.05,hipRx:0.35} } ], // 双拳砸地半跪
];
// 逐 Boss 施放姿态修正(扭腰方向/前倾/左右臂不对称/头/下颌): 腊味右臂主导笨重,
// 咖啡双臂高频不对称, 蛤蟆仰头喉囊, 老虎压身低头, 巨熊双掌对称大开, 肥猪挺腹,
// 沙皇左盾右剑式不对称。四足 Boss 以头/躯干为主。
const CAST_MOD = [
  { twist:-0.34, lean:0.10, armL:0.25, armR:-0.45, head:0.10, jaw:0.15 },
  { twist:0.42, lean:0.18, armL:-0.55, armR:0.30, head:-0.12, jaw:0.30 },
  { twist:0.10, lean:-0.22, armL:0.35, armR:0.35, head:-0.45, jaw:0.45 },
  { twist:-0.18, lean:0.30, armL:-0.40, armR:-0.40, head:0.35, jaw:0.35 },
  { twist:0.06, lean:0.14, armL:-0.30, armR:-0.30, head:0.18, jaw:0.25 },
  { twist:0.28, lean:-0.16, armL:0.40, armR:-0.35, head:-0.20, jaw:0.20 },
  { twist:-0.46, lean:0.08, armL:0.55, armR:-0.55, head:0.06, jaw:0.10 },
];
// 远程施放姿态（kind: 0 环形砸地 1 专属投掷 2 远环召唤阵 3 召唤小弟）
const CAST_POSES = [
 { w:{shLx:-2.55,shRx:-2.55,shLz:-0.6,shRz:0.6,torX:-0.18,headX:-0.32,jaw:0.6},
   s:{shLx:-0.5,shRx:-0.5,shLz:0.4,shRz:-0.4,torX:0.6,torY2:-0.2,headX:0.45,jaw:0.8} },
 { w:{shRx:-2.35,shRz:0.65,elR:-0.85,torY:-0.5,torX:-0.1,headY:-0.3,jaw:0.5,shLx:-0.8,shLz:-0.7},
   s:{shRx:-1.3,shRz:-0.55,elR:-0.12,torY:0.55,torX:0.36,headY:0.3,headX:0.28,jaw:0.7,shLx:0.55} },
 { w:{shLx:-1.5,shRx:-1.5,shLz:-1.25,shRz:1.25,elL:-0.4,elR:-0.4,torX:-0.14,headX:-0.35,jaw:0.65},
   s:{shLx:-1.85,shRx:-1.85,shLz:-1.45,shRz:1.45,elL:-0.15,elR:-0.15,torX:0.22,headX:0.1,jaw:0.85,torY2:0.08} },
 { w:{shLx:-2.3,shRx:-2.3,shLz:-0.85,shRz:0.85,torX:-0.16,headX:-0.4,jaw:0.7},
   s:{shLx:-1.7,shRx:-1.7,shLz:-1.3,shRz:1.3,elL:-0.25,elR:-0.25,torX:0.3,headX:0.3,jaw:0.9} },
];
const _poseTarget = {}; for (const c of POSE_CH) _poseTarget[c] = 0;
function _poseLerp(a, b, k, out) { for (const c of POSE_CH) out[c] = (a?.[c] || 0) + ((b?.[c] || 0) - (a?.[c] || 0)) * k; }
const _smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const _easeOut = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
// 当前技能姿态目标：前摇 0->蓄力姿(70%)->打击姿(判定瞬间到达)，连击逐段
// 收招回蓄力再打出下一段，收招平滑回零。无技能时目标为零（行走/待机层）。
function bossPoseTarget() {
  for (const c of POSE_CH) _poseTarget[c] = 0;
  const m = bossState?.melee;
  if (m && Number.isFinite(m.t) && m.wind > 0 && Number.isFinite(m.wind)) {
    const pose = MELEE_POSES[G.stage - 1][m.idx];
    const hits = pose.hits || [pose.s];
    const hitTimes = m.mv.hits ? m.mv.hits.map(h => h.at) : [0];
    const lastHit = hitTimes[hitTimes.length - 1];
    const strikeDur = (m.mv.shape === 'lunge' ? 0.3 : 0.22) + lastHit;
    const recover = 0.45 + (m.recoverBonus || 0) + (m.stun || 0);
    if (m.t < m.wind * 0.7) _poseLerp(null, pose.w, _easeOut(m.t / (m.wind * 0.7)), _poseTarget);
    else if (m.t < m.wind) _poseLerp(pose.w, hits[0], _smooth((m.t - m.wind * 0.7) / (m.wind * 0.3)), _poseTarget); // 挥击段快速到达打击姿
    else if (m.t < m.wind + strikeDur) {
      const st = m.t - m.wind;
      let seg = 0; while (seg < hitTimes.length - 1 && st >= hitTimes[seg + 1]) seg++;
      const segStart = hitTimes[seg], segEnd = seg < hitTimes.length - 1 ? hitTimes[seg + 1] : strikeDur;
      const k = (st - segStart) / Math.max(segEnd - segStart, 0.01);
      if (seg < hitTimes.length - 1) // 连击：先收回蓄力姿再打出下一段
        _poseLerp(hits[seg], k < 0.55 ? pose.w : hits[seg + 1],
          k < 0.55 ? _smooth(k / 0.55) : _smooth((k - 0.55) / 0.45), _poseTarget);
      else _poseLerp(hits[seg], hits[seg], 1, _poseTarget); // 打击姿保持至收招
    } else {
      const rt = (m.t - m.wind - strikeDur) / recover;
      _poseLerp(hits[hits.length - 1], null, _smooth(rt), _poseTarget);
    }
    return _poseTarget;
  }
  const cast = bossState?.cast;
  if (cast && Number.isFinite(cast.t)) { // 远程施放：0.32s 蓄力 -> 0.18s 释放 -> 收招回零（与投射物出手同步）
    const pose = CAST_POSES[cast.kind] || CAST_POSES[0];
    let env = 1;
    if (cast.t < 0.32) { env = _easeOut(cast.t / 0.32); _poseLerp(null, pose.w, env, _poseTarget); }
    else if (cast.t < 0.5) _poseLerp(pose.w, pose.s, _smooth((cast.t - 0.32) / 0.18), _poseTarget);
    else { env = 1 - _smooth((cast.t - 0.5) / 0.45); _poseLerp(pose.s, null, 1 - env, _poseTarget); }
    const cm = CAST_MOD[G.stage - 1]; // 逐 Boss 施放姿态修正: 同类远程动作也不再同模
    _poseTarget.torY += cm.twist * env; _poseTarget.torX += cm.lean * env;
    _poseTarget.shLx += cm.armL * env; _poseTarget.shRx += cm.armR * env;
    _poseTarget.headX += cm.head * env; _poseTarget.jaw += cm.jaw * env;
  }
  return _poseTarget;
}
// 把平滑后的偏移叠加到模型 update() 已写好的基础姿态上（不累积：每帧基础
// 姿态由 update 重写）。只动上半身+招式相关髋膝，行走步态不受影响。
function applyBossSkillPose(dt) {
  if (!boss?.parts || bossState?.dead) return;
  dt = clamp(finNum(dt), 0, 0.05);
  // 毒施放/姿态自愈: cast.t=NaN 此前永不清 cast 且姿态目标 NaN 毒化关节
  if (bossState.cast && (!Number.isFinite(bossState.cast.t) ||
      !Number.isInteger(bossState.cast.kind) || bossState.cast.kind < 0 || bossState.cast.kind > 3))
    bossState.cast = null;
  if (bossState.cast) { bossState.cast.t = clamp(bossState.cast.t, 0, 1.2) + dt;
    if (bossState.cast.t > 0.98) bossState.cast = null; } // 负毒 t 此前施放永不结束, 近战/跃砸被 cast 门控永久挡住
  const target = bossPoseTarget();
  const cur = bossState.poseCur || (bossState.poseCur = {});
  const alpha = 1 - Math.exp(-dt * 12); // 帧率无关平滑，快速跟随但不跳变/不抽搐
  let energy = 0;
  for (const c of POSE_CH) { // 超大有限毒 poseCur 此前关节转 1e9 rad 数秒不回
    const cv = clamp(finNum(cur[c]), -3.2, 3.2);
    cur[c] = cv + (clamp(finNum(target[c]), -3.2, 3.2) - cv) * alpha;
    energy += Math.abs(cur[c]); }
  const P = boss.parts, add = (o, x, y, z) => { if (o) { o.rotation.x += x; o.rotation.y += y; o.rotation.z += z; } };
  // 模型 update 不重置 torso.rotation.y / neck（逐帧叠加会累积旋转），
  // 这两处用绝对赋值；其余通道模型每帧重写基础姿态，叠加偏移不累积。
  if (P.torso) P.torso.rotation.y = cur.torY;
  if (energy < 0.004) { bossState.poseEnergy = 0;
    if (!P.saber && !P.scepter && !P.sword && P.handR) P.handR.rotation.x = 0; // 腕转残留回零
    return; } // 无技能时零开销+腰补偿归零
  add(P.shoulderL, cur.shLx, 0, cur.shLz); add(P.shoulderR, cur.shRx, 0, cur.shRz);
  add(P.elbowL, cur.elL, 0, 0); add(P.elbowR, cur.elR, 0, 0);
  // 躯干节点支点在地面原点、腿不在躯干下: 直接叠 torX/torZ 会让腰部绕地面
  // 大幅甩动与下半身脱节抽搐。收敛幅度 + 腰点补偿(旋转后把腰点拉回原位,
  // 只转上半身), torY2 升降减半。
  if (P.torso) {
    const torX = cur.torX * 0.55, torZ = cur.torZ * 0.55;
    const waistY = [1.62, 1.72, 1.35, 1.9, 1.78, 1.78, 2.0][G.stage - 1] || 1.7;
    add(P.torso, torX, 0, torZ);
    // 腰点 (0,waistY,0) 经 torX/torZ 旋转后的位移, 反向补偿 position
    const cy = Math.cos(torZ), sy = Math.sin(torZ), cx = Math.cos(torX), sx = Math.sin(torX);
    // 先绕 X 再绕 Z 近似(Euler XYZ): p' = Rz*Rx*(0,w,0)
    const py = waistY * cx, pz = waistY * sx;
    P.torso.position.x += py * sy;  // 曲线层 restore 已把 x/z 归零, 这里叠加本层补偿
    P.torso.position.y += (waistY - py * cy) + cur.torY2 * 0.5;
    P.torso.position.z += -pz;
  }
  add(P.head, cur.headX, cur.headY, 0);
  add(P.jaw, cur.jaw, 0, 0);
  add(P.hipL, cur.hipLx, 0, 0); add(P.hipR, cur.hipRx, 0, 0);
  add(P.kneeL, cur.kneeL, 0, 0); add(P.kneeR, cur.kneeR, 0, 0);
  add(P.tail, cur.tailX, cur.tailY, 0);
  if (P.tongue && cur.tongue) P.tongue.scale.z *= 1 + cur.tongue; // 舌头捕猎伸长
  const weap = P.saber || P.scepter || P.sword; // 这三者模型每帧重置旋转，叠加不累积
  add(weap, cur.weapX, 0, cur.weapZ);
  if (!weap && P.handR) P.handR.rotation.x = cur.weapX; // 咖啡容器随手腕倾倒（绝对赋值防累积）
  bossState.poseEnergy = energy; // 探针用：技能时上半身姿态量
}
// 远程技能对照表: 四类(kind0 近身环/kind1 投掷/kind2 阵型圈/kind3 召唤)逐 Boss
// 图案/数量/半径/延迟/附加状态/弹道弧高全不同, 不再同几何换模型。伤害大盘不变
// (单圈 24-26 档, 分散型单圈降档), 红圈预警/不锁玩家规则不变。
const REMOTE_SKILLS = [
 { boss:'腊味将军', k0:['油锅沸腾','中心大圈+4油星卫星圈二次溅射'], k1:['腊肠链波次','5链扇形逐个延迟落地'], k2:['钩链火线','横排6圈封走位'], k3:['屠夫召唤','两侧夹击阵型'] },
 { boss:'咖啡博士·黑烟暴君', k0:['蒸汽柱推进','前方三柱蒸汽依次喷发'], k1:['锅炉重弹','3发大半径慢速锅炉弹'], k2:['烟雾圈','8小圈密环烟幕'], k3:['锅炉工召唤','正面并排推进阵型'] },
 { boss:'蛤蟆王', k0:['毒沼蔓延','内圈毒爆+延迟外圈蔓延'], k1:['毒囊菱阵','4毒囊菱形落点'], k2:['蛙卵波浪圈','6圈交替延迟波浪'], k3:['沼泽召唤','身后毒池跃出阵型'] },
 { boss:'雪域猛虎', k0:['雪崩环','8圈环绕雪崩无中心圈'], k1:['冰锥齐射','7冰锥宽扇低弧快落'], k2:['冰刺十字','十字5圈冰刺阵'], k3:['兽群召唤','左右包抄阵型'] },
 { boss:'黄色巨熊·蜂蜜暴君', k0:['蜜池震荡','中心圈+蜂蜜黏滞减速'], k1:['蜜罐弧阵','4蜜罐弧形落点+黏滞'], k2:['蜂群绕圈','6圈顺时针依次爆'], k3:['护卫蜂召唤','贴身左右护卫阵型'] },
 { boss:'太阳肥猪独裁者', k0:['太阳耀斑','中心大圈+致盲'], k1:['太阳盘双波','3盘先至+2盘延迟'], k2:['日冕环','6圈环+中心延迟小圈'], k3:['仪仗召唤','前排仪仗阵型'] },
 { boss:'钢铁沙皇', k0:['冰封王座','中心圈+冻结减速'], k1:['鹰刃齐射线','5刃同距一线齐落'], k2:['钢铁方阵','前方2行x3列方阵圈'], k3:['卫队召唤','身后卫队阵型'] },
];
const REMOTE_MAKERS = [makeSausageChain, makeCoffeeBomb, makeVenomGlob, makeIceShards, makeHoneyPot, makeSunDisc, makeEagleBlade];
const REMOTE_ZONE_KIND = ['sausage', 'coffee', 'venom', 'ice', 'honey', 'sun', 'eagle'];
const REMOTE_FLAG = [null, 'coffee', 'venom', 'ice', 'honey', 'sun', 'eagle'];
const REMOTE_ARC = [11, 7, 8, 4.5, 10, 6.5, 5]; // 弹道弧高逐 Boss: 腊肠高抛/冰锥低平快
// ---- 进关预热: 技能首放成本(建模/几何上传/着色器编译)移到加载屏后 ----
// 投射物齐射数/红圈半径按各关 bossSkill+近战地形圈实表; 对象放地下 y=-60
// 强制 frustumCulled=false 参与 compileAsync+揭屏前预渲染, 揭屏前收尾回池。
// 客机走同一 buildStage, 预热同样覆盖客机投射物/红圈/预警/小弟。
const _PREWARM_PROJ = [5, 3, 4, 7, 4, 5, 5];
const _PREWARM_ZONE_R = [
  [11, 4, 5.2, 4.6, 11.5, 3.6, 3.4, 5], [5.5, 7, 4.5, 3.8, 5],
  [10, 15.5, 5.4, 5.6, 6, 5], [5, 4, 5.5],
  [12.5, 6, 5.6, 4, 3.8, 5], [13, 5.4, 5.8, 6.5, 5], [12, 5, 3.2]];
function prewarmSkillFx() {
  const held = [], fcSaved = [];
  const noCull = obj => obj.traverse(o => {
    fcSaved.push([o, o.frustumCulled]); o.frustumCulled = false; });
  try {
    const st = G.stage;
    for (let i = 0; i < _PREWARM_PROJ[st - 1]; i++) {
      const p = obtainProjectile(st - 1, REMOTE_MAKERS[st - 1]);
      p.mesh.position.set(i * 2 - 6, -60, -20); noCull(p.mesh);
      scene.add(p.mesh); held.push(() => releaseProjectile(p)); }
    for (const r of _PREWARM_ZONE_R[st - 1]) for (let i = 0; i < 2; i++) {
      const z = obtainZone(r);
      z.mesh.position.set(0, -60, -20); z.ring.position.set(0, -60, -20);
      noCull(z.mesh); noCull(z.ring);
      scene.add(z.mesh, z.ring); held.push(() => releaseZone(z)); }
    for (const mv of MELEE_MOVES[st - 1]) {
      const tel = meleeTelegraph(mv, 0, { x:0, z:-20 });
      tel.mesh.position.y = -60; tel.edge.position.y = -60;
      noCull(tel.mesh); noCull(tel.edge);
      held.push(() => scene.remove(tel.mesh, tel.edge)); }
    for (let i = 0; i < 2; i++) {
      spawnMeleeCrack(0, -20, 6, 0xff8a4a);
      const c = meleeCracks[meleeCracks.length - 1];
      c.grp.position.y = -60; noCull(c.grp);
      held.push(() => { const k = meleeCracks.indexOf(c);
        if (k >= 0) meleeCracks.splice(k, 1); releaseCrack(c); }); }
    if (curMinionBuilder) for (let i = 0; i < 2; i++) {
      const mn = obtainMinion();
      mn.model.group.position.set(i * 3 - 3, -60, -30); noCull(mn.model.group);
      scene.add(mn.model.group); held.push(() => releaseMinion(mn)); }
    fxDetail?.warmup?.(true);
    held.push(() => fxDetail?.warmup?.(false));
  } catch (e) { console.warn('skill prewarm fail', e); }
  const cleanup = () => { for (const [o, v] of fcSaved) o.frustumCulled = v;
    for (const fn of held) try { fn(); } catch {} };
  _skillWarmCleanup = cleanup;
  return cleanup;
}
function bossSkill() {
  if (!bossState || bossState.dead || G.state !== 'fight') return; // 死亡/结算后不再施放
  // 入口互斥门控与调用方同口径: 近战/施放中/跃空/出场中不叠放远程
  if (bossState.melee || bossState.cast || bossState.jumping ||
      bossState.entranceT > 0) return;
  const bp = bossState.pos, st = G.stage;
  let kind = Math.floor(Math.random()*4);
  if (kind === 3 && (bossState.summonCD > 0 ||
      minions.filter(mn => !mn.dead).length >= 3)) kind = 0; // 召唤冷却75秒; 满员改放其它远程, 不空施放吞冷却（半血固定召唤除外）
  bossState.attackT = 0.9;
  bossState.cast = { kind, t:0 }; // 上半身施放姿态（蓄力->释放，与投射物同步, 逐Boss修正见 CAST_MOD）
  const zk = REMOTE_ZONE_KIND[st - 1];
  const ringKind = ['ring','steamring','poisonring','icering','honeyring','sunring','eaglering'][st - 1];
  const slamKind = ['slam','steam','poison','frost','honey','sun','eagle'][st - 1];
  const dmgMul = st === 4 ? 0.95 : 1; // 雪域猛虎伤害-5% 既有规则
  const at = (off, dist) => { const a = bossState.yaw + off;
    return [clamp(bp.x + Math.sin(a) * dist, -80, 80), clamp(bp.z + Math.cos(a) * dist, -80, 80), a]; };
  const zoneAt = (off, dist, r, dmg, delay, kind2, fx) => { const [x, z] = at(off, dist);
    spawnZone(x, z, r, dmg * dmgMul, delay, kind2 || ringKind, fx || null); };
  const throwAt = (off, dist, r, dmg, dur, fx) => { const [tx, tz, a] = at(off, dist);
    spawnZone(tx, tz, r, dmg * dmgMul, dur, zk, fx || null);
    const p = obtainProjectile(st - 1, REMOTE_MAKERS[st - 1]);
    p.from.set(bp.x + Math.sin(a) * 2.3, bp.y + 8.4, bp.z + Math.cos(a) * 2.3); p.to.set(tx, 0.4, tz);
    p.t = 0; p.dur = dur; p.life = dur; p.spin = 4.5 + st * 0.6 + Math.abs(off) * 2;
    p.arcH = REMOTE_ARC[st - 1];
    if (REMOTE_FLAG[st - 1]) p[REMOTE_FLAG[st - 1]] = true;
    p.mesh.position.copy(p.from); scene.add(p.mesh); projectiles.push(p); };
  if (kind === 3) { summonMinions(2); bossState.summonCD = 75; return; }
  if (st === 1) { // 腊味将军: 油锅/腊肠波次/火线
    if (kind === 0) { spawnZone(bp.x, bp.z, 11, 24, 1.1, slamKind, 'dot');
      for (let i = 0; i < 4; i++) zoneAt(i / 4 * Math.PI * 2 + 0.4, 13.5, 4, 12, 1.55, zk, 'dot'); }
    else if (kind === 1) { const offs = [-0.95, -0.48, 0, 0.48, 0.95], ds = [17, 23, 28, 23, 17];
      offs.forEach((o, i) => throwAt(o, ds[i], 5.2, 24, 1.0 + i * 0.2 + ds[i] * 0.015, 'dot')); } // 逐个延迟波次
    else for (let i = 0; i < 6; i++) { const lx = (i - 2.5) * 7; // 横排火线封走位
      const x = clamp(bp.x + Math.sin(bossState.yaw) * 19 + Math.cos(bossState.yaw) * lx, -80, 80);
      const z = clamp(bp.z + Math.cos(bossState.yaw) * 19 - Math.sin(bossState.yaw) * lx, -80, 80);
      spawnZone(x, z, 4.6, 20, 1.15, zk, 'dot'); }
  } else if (st === 2) { // 咖啡博士: 蒸汽柱/重弹/烟圈
    if (kind === 0) [8, 15, 22].forEach((d, i) => zoneAt(0, d, 5.5, 22, 0.9 + i * 0.28, slamKind, 'blind'));
    else if (kind === 1) [-0.62, 0, 0.62].forEach(o => throwAt(o, 24, 7, 26, 1.55, 'blind')); // 少而大慢
    else for (let i = 0; i < 8; i++) zoneAt(i / 8 * Math.PI * 2 + G.time * 0.5, 16, 4.5, 16, 1.3, ringKind, 'blind');
  } else if (st === 3) { // 蛤蟆王: 毒沼蔓延/菱阵/波浪圈
    if (kind === 0) { spawnZone(bp.x, bp.z, 10, 22, 1.0, slamKind, 'dot');
      spawnZone(bp.x, bp.z, 15.5, 14, 1.75, zk, 'dot'); }
    else if (kind === 1) [[0, 28], [-0.55, 21], [0.55, 21], [0, 15]].forEach(([o, d]) => throwAt(o, d, 5.4, 24, 1.25 + d * 0.012, 'dot'));
    else for (let i = 0; i < 6; i++) zoneAt(i / 6 * Math.PI * 2 + G.time * 0.6, 19, 5.6, 20, i % 2 ? 1.55 : 0.95, ringKind, 'slow');
  } else if (st === 4) { // 雪域猛虎: 雪崩环/冰锥齐射/十字
    if (kind === 0) for (let i = 0; i < 8; i++) zoneAt(i / 8 * Math.PI * 2, 13, 5, 20, 1.0, slamKind, 'freeze');
    else if (kind === 1) { const offs = [-1.05, -0.7, -0.35, 0, 0.35, 0.7, 1.05];
      offs.forEach(o => throwAt(o, 24 - Math.abs(o) * 5, 4, 20, 0.95, 'freeze')); } // 多而窄快
    else { zoneAt(0, 0, 5.5, 20, 1.1, ringKind, 'freeze');
      for (const o of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) zoneAt(o, 13, 5.5, 20, 1.25, ringKind, 'freeze'); }
  } else if (st === 5) { // 蜂蜜暴君: 蜜池/蜜罐弧/蜂群绕圈
    if (kind === 0) spawnZone(bp.x, bp.z, 12.5, 24, 1.15, slamKind, 'slow');
    else if (kind === 1) [[-0.8, 16], [-0.27, 23], [0.27, 23], [0.8, 16]].forEach(([o, d]) => throwAt(o, d, 6, 24, 1.35 + d * 0.014, 'slow'));
    else for (let i = 0; i < 6; i++) zoneAt(i / 6 * Math.PI * 2 + G.time * 0.4, 20, 5.6, 20, 0.85 + i * 0.16, ringKind, 'slow');
  } else if (st === 6) { // 太阳肥猪: 耀斑/双波盘/日冕环
    if (kind === 0) spawnZone(bp.x, bp.z, 13, 26, 1.1, slamKind, 'blind');
    else if (kind === 1) { [-0.55, 0, 0.55].forEach(o => throwAt(o, 25, 5.4, 24, 1.2, 'blind'));
      [-0.95, 0.95].forEach(o => throwAt(o, 18, 5.4, 24, 1.75, 'blind')); } // 双波
    else { for (let i = 0; i < 6; i++) zoneAt(i / 6 * Math.PI * 2 + G.time * 0.5, 18, 5.8, 20, 1.1, ringKind, 'blind');
      spawnZone(bp.x, bp.z, 6.5, 22, 1.65, zk, 'blind'); }
  } else { // 钢铁沙皇: 冰封/齐射线/方阵
    if (kind === 0) spawnZone(bp.x, bp.z, 12, 24, 1.1, slamKind, 'freeze');
    else if (kind === 1) [-0.8, -0.4, 0, 0.4, 0.8].forEach(o => throwAt(o, 26, 5, 24, 1.25, 'freeze')); // 同距一线
    else for (let row = 0; row < 2; row++) for (let col = -1; col <= 1; col++) {
      const fwd = 14 + row * 9, lx = col * 8;
      const x = clamp(bp.x + Math.sin(bossState.yaw) * fwd + Math.cos(bossState.yaw) * lx, -80, 80);
      const z = clamp(bp.z + Math.cos(bossState.yaw) * fwd - Math.sin(bossState.yaw) * lx, -80, 80);
      spawnZone(x, z, 5, 20, 1.05 + row * 0.3, ringKind, 'freeze'); }
  }
}
const _toPlayerV = new THREE.Vector3(), _toPlayerNV = new THREE.Vector3(),
      _bossDirV = new THREE.Vector3(), _probeV = new THREE.Vector3();
function updateBoss(dt) {
  dt = clamp(finNum(dt), 0, 0.05); // 毒 dt 此前 Boss 瞬移贴脸/出场跳过(帧 dt 本就钳 0.05)
  if (!bossState || G.state !== 'fight') return; // 同帧已结算(油桶/连击致死)不再施放
  if (coopGuest()) { coopGuestBossVisual(dt); return; }
  // 毒计时器自愈: NaN/Infinity 不得让技能/近战/弱点/召唤永久卡死(合法负 skillCD 不动)
  for (const [k, d] of [['meleeCD', 1], ['skillCD', 3.2], ['weakCD', 22], ['weakT', 0],
      ['summonCD', 30], ['hitSlowT', 0], ['freezeT', 0], ['entranceT', 0], ['attackT', 0],
      ['pounceCD', 5], ['hopCD', 0.6], ['deathT', 0]])
    if (!Number.isFinite(bossState[k])) bossState[k] = d;
  // 二阶段/弱点毒值归一: 大有限值此前弱点永开(weakT=1e9)/永闭(weakCD=1e9),
  // 毒 phase2 字符串挡触发, 毒 max/hp 让阈值永不/乱触发, 毒 weakLineT 永久哑横幅
  // 大有限毒值同钳回合法上限(弱点已有): 1e9 此前技能/召唤/近战永久卡死、减速冻结永久粘住
  bossState.skillCD = Math.min(bossState.skillCD, 5);
  bossState.meleeCD = Math.min(bossState.meleeCD, 6);
  bossState.summonCD = clamp(bossState.summonCD, 0, 75);
  bossState.pounceCD = clamp(bossState.pounceCD, 0, 7);
  bossState.hopCD = clamp(bossState.hopCD, 0, 0.92);
  bossState.hitSlowT = clamp(bossState.hitSlowT, 0, 0.6);
  bossState.freezeT = clamp(bossState.freezeT, 0, 1.2);
  bossState.attackT = clamp(bossState.attackT, 0, 2);
  bossState.deathT = Math.min(bossState.deathT, 2.8);
  bossState.weakT = clamp(bossState.weakT, 0, 3.5);
  bossState.weakCD = clamp(bossState.weakCD, 0, 22 + ngFactors().weakAdd);
  bossState.entranceDur = bossEntranceDur(); // 毒大 entranceDur 此前出场永不落地, 弱点/半血召唤全锁
  bossState.entranceT = clamp(bossState.entranceT, 0, bossState.entranceDur);
  if (bossState.phase2 !== true) bossState.phase2 = false;
  if (bossState.halfSummoned !== true) bossState.halfSummoned = false;
  if (bossState.dead !== true) bossState.dead = false; // 毒 dead 字符串不得假死结算
  if (bossState.jumping !== true) bossState.jumping = false;
  if (!Number.isFinite(bossState.weakLineT) || bossState.weakLineT > G.time)
    bossState.weakLineT = -24; // 未来戳毒值此前弱点横幅永久哑火
  if (!Number.isFinite(bossState.weakEndedAt) ||
      bossState.weakEndedAt > performance.now()) bossState.weakEndedAt = 0;
  bossState.max = bossLegitMax(); // 难度/周目毒值与 max/移速/受伤/暂停显示同口径
  if (!Number.isFinite(bossState.hp)) bossState.hp = bossState.max;
  bossState.hp = clamp(bossState.hp, 0, bossState.max);
  if (!bossState.phase2 && !bossState.dead && bossState.hp > 0 &&
      bossState.hp <= bossState.max / 2) triggerPhase2(); // 血已过半但标志丢失/毒值: 补触发不依赖伤害路径
  const bp = bossState.pos;
  // 毒坐标/朝向/速度自愈: NaN 此前让 Boss 永久消失/站桩 (dist NaN 所有分支不进)
  if (!Number.isFinite(bp.x) || !Number.isFinite(bp.z)) { bp.x = 0; bp.z = -38; bossState._nav = null; }
  if (!Number.isFinite(bp.y)) bp.y = 0;
  bp.x = clamp(bp.x, -81.6, 81.6); bp.z = clamp(bp.z, -81.6, 81.6);
  bp.y = clamp(bp.y, -10, 15); // 大有限毒高度此前 Boss 永久浮空(模型/判定球上天)
  if (bossState.entranceT <= 0 && !bossState.jumping && !bossState.dead)
    bp.y += (0 - bp.y) * Math.min(1, dt * 10); // 非出场/跃空高度回地面(近战突进随后覆写)
  if (!Number.isFinite(bossState.yaw)) bossState.yaw = 0;
  else bossState.yaw = Math.atan2(Math.sin(bossState.yaw), Math.cos(bossState.yaw));
  { const baseSp = stageDef().speed * DIFF.sp[normDiff(G.diff)] * ngFactors().speed;
    if (!SHOT) bossState.speed = baseSp; // 毒极小速度此前 Boss 近乎站桩; SHOT 截图置0保留
    else if (!Number.isFinite(bossState.speed) || bossState.speed < 0 ||
        bossState.speed > baseSp * 1.25) bossState.speed = baseSp; }
  if (!Number.isFinite(bossState.crouch)) bossState.crouch = 0;
  bossState.crouch = clamp(bossState.crouch, 0, 1); // 毒 crouch 此前蓄力姿态永不回正/瞬发跃砸
  if (bossState.jumping) { bossState.hopH = clamp(finNum(bossState.hopH), 0, 8);
    bossState.jumpK = clamp(finNum(bossState.jumpK), 0, 1); } // 毒 hopH 此前跃空飞天
  if (bossState.jumping && (!bossState.hopFrom || !bossState.hopTo ||
      ![bossState.hopFrom.x, bossState.hopFrom.z, bossState.hopTo.x, bossState.hopTo.z,
        bossState.hopT, bossState.hopDur].every(Number.isFinite) || bossState.hopDur <= 0)) {
    bossState.jumping = false; bossState.jumpK = 0; bp.y = 0; clearPounceTel(); }
  const _bp0x = bp.x, _bp0z = bp.z;
  if (bossState.dead) { bossState.deathT -= dt; // 专属结束动画（各关不同）
    bp.y += (0 - bp.y) * Math.min(1, dt * 3); if (Math.abs(bp.y) < 0.02) bp.y = 0; // 空中/地下击杀尸体落回地面不浮空不沉地
    boss.group.rotation.x = 0; // 受击后仰不残留到尸体
    if (boss.parts?.weakCore) boss.parts.weakCore.visible = false; // 弱点随死亡熄灭
    if (boss.parts?.torso) boss.parts.torso.rotation.y *= Math.exp(-dt * 6); // 技能扭腰回正
    bossState.poseCur = {}; bossState.poseEnergy = 0; bossState.cast = null;
    if (bossCurve) bossCurve.restore();
    boss.update(G.time, setBossOpts(0, false, bossState.phase2, false, false, 0, 0, true));
    if (bossCurve) bossCurve.apply(boss.parts, setCurveCtx(dt, 0, false, false, false, false, true, 1 - Math.max(bossState.deathT,0)/2.8, false, false));
    if (Math.random() < dt*7) burst(_offY(bp,4),
      G.stage === 7 ? 0xcfe4f2 : G.stage === 6 ? 0xe8b07a : G.stage === 5 ? 0xf2c86a : G.stage === 4 ? 0xd8f0fa : G.stage === 3 ? 0x9ae04a : G.stage === 2 ? 0xe8f0f2 : 0xcccccc, 9, 3.4); // 六关热气/五关蜂蜜/四关雪尘/三关毒液/二关蒸汽/一关冒烟
    if (G.stage === 2 && Math.random() < dt*4)
      burst(_offY(bp,6.5), 0x3d2412, 10, 5); // 咖啡泼洒
    if (G.stage === 3 && Math.random() < dt*5)
      burst(_offY(bp,2.5), 0xc8ff5a, 12, 5.5); // 毒囊破裂喷溅
    if (G.stage === 4 && Math.random() < dt*5)
      burst(_offY(bp,3.2), 0x9fd8ee, 12, 5.5); // 胸口冰晶碎裂
    if (G.stage === 5 && Math.random() < dt*6)
      burst(_offY(bp,3.6), 0xe8a81c, 14, 6); // 肚皮蜜罐打翻蜂蜜流淌
    if (G.stage === 6 && Math.random() < dt*6)
      burst(_offY(bp,4.2), 0xff8a2a, 14, 6); // 太阳徽熄灭余烬+热气蒸腾
    if (G.stage === 7 && Math.random() < dt*6)
      burst(_offY(bp,4.6), 0xa8dcf0, 14, 6); // 双头鹰徽熄灭+冰晶崩碎
    updateBossSlowRing();
    if (bossState.deathT <= 0 && G.state === 'fight') endStage(true);
    return; }
  const _tgt = coopBossTargetPos(dt);
  const toPlayer = _toPlayerV.set(_tgt.x - bp.x, 0, _tgt.z - bp.z);
  const dist = toPlayer.length();
  const toPlayerN = _toPlayerNV.copy(toPlayer).normalize();
  const navD = (bossState.entranceT > 0 || bossState.melee || bossState.jumping)
    ? toPlayerN : navDir(bossState, bp, _tgt, 2.6, true, dt);
  bossState.navDir = navD;
  const faceVec = bossState._navBlocked && dist > 5 ? navD : toPlayer;
  const targetYaw = Math.atan2(faceVec.x, faceVec.z);
  let dy = targetYaw - bossState.yaw;
  while (dy > Math.PI) dy -= Math.PI*2; while (dy < -Math.PI) dy += Math.PI*2;
  if (!bossState.melee) bossState.yaw += clamp(dy, -dt*1.1, dt*1.1); // 近战前摇方向锁定，可躲
  boss.group.rotation.y = bossState.yaw;
  let moving = 0;
  if (bossState.entranceT > 0) { // 专属出场动画（各关不同）
    const prev = bossState.entranceT; bossState.entranceT -= dt;
    const dur = bossEntranceDur();
    const k = 1 - Math.max(bossState.entranceT, 0) / dur; // 0..1
    if (G.stage === 7) { // 钢铁沙皇：从宫殿台阶跃下砸裂冰面，巨剑插地暴风雪怒吼
      const kk = Math.min(k / 0.55, 1);
      bp.z = -55 + 17 * kk;
      boss.group.position.y = k < 0.55 ? Math.sin(kk * Math.PI) * 7.5 + (1 - kk) * 6 : 0;
      if (Math.random() < dt * 30) burst(_vAt(bp.x+(Math.random()-.5)*8, bp.y+Math.max(boss.group.position.y, 0.4), bp.z+(Math.random()-.5)*8), 0xe8f4fa, 7, 6);
      if (prev > dur * 0.45 && bossState.entranceT <= dur * 0.45) {
        bp.z = -38; boss.group.position.y = 0; G.shake = Math.max(G.shake, 0.68);
        skillImpactSound(bp.x, bp.z, 1.5, 'eagle'); bossRoar('entrance');
        banner(stageDef().lines[lang].entrance, 2200, true);
        burst(_offY(bp,0.6), 0xffffff, 64, 12);
        burst(_offY(bp,0.6), 0xa8dcf0, 42, 9); }
    } else if (G.stage === 6) { // 太阳肥猪：从行宫台阶跃下砸裂焦土，权杖插地光环展开怒吼
      const kk = Math.min(k / 0.55, 1);
      bp.z = -54 + 16 * kk; // 行宫台阶(z=-54)跃向焦土竞技场(z=-38)
      boss.group.position.y = k < 0.55 ? Math.sin(kk * Math.PI) * 7.0 + (1 - kk) * 5.5 : 0;
      if (Math.random() < dt * 28) burst(_vAt(bp.x+(Math.random()-.5)*7, bp.y+Math.max(boss.group.position.y, 0.4), bp.z+(Math.random()-.5)*7), 0xe8b07a, 6, 5);
      if (prev > dur * 0.45 && bossState.entranceT <= dur * 0.45) {
        bp.z = -38; boss.group.position.y = 0; G.shake = Math.max(G.shake, 0.62);
        skillImpactSound(bp.x, bp.z, 1.4, 'sun'); bossRoar('entrance');
        banner(stageDef().lines[lang].entrance, 2100, true);
        burst(_offY(bp,0.6), 0xff8a2a, 58, 11);
        burst(_offY(bp,0.6), 0xe8b07a, 38, 8); }
    } else if (G.stage === 5) { // 蜂蜜暴君：从北面巨型蜂巢破巢跃下，砸蜜怒吼蜂群四散
      const kk = Math.min(k / 0.55, 1);
      bp.z = -54 + 16 * kk; // 巨巢(z=-54)跃向蜜池竞技场(z=-38)
      boss.group.position.y = k < 0.55 ? Math.sin(kk * Math.PI) * 7.5 + (1 - kk) * 6 : 0;
      if (Math.random() < dt * 28) burst(_vAt(bp.x+(Math.random()-.5)*7, bp.y+Math.max(boss.group.position.y, 0.4), bp.z+(Math.random()-.5)*7), 0xf2c86a, 6, 5);
      if (prev > dur * 0.45 && bossState.entranceT <= dur * 0.45) {
        bp.z = -38; boss.group.position.y = 0; G.shake = Math.max(G.shake, 0.6);
        skillImpactSound(bp.x, bp.z, 1.35, 'honey'); bossRoar('entrance');
        banner(stageDef().lines[lang].entrance, 2100, true);
        burst(_offY(bp,0.6), 0xe8a81c, 56, 11);
        burst(_offY(bp,0.6), 0xf2dc9a, 36, 8); }
    } else if (G.stage === 4) { // 雪域猛虎：从北面雪崖/松林高高跃下，砸雪怒吼
      const kk = Math.min(k / 0.55, 1);
      bp.z = -56 + 18 * kk; // 雪崖(z=-56)跃向冰湖竞技场(z=-38)
      boss.group.position.y = k < 0.55 ? Math.sin(kk * Math.PI) * 8.5 + (1 - kk) * 5 : 0;
      if (Math.random() < dt * 26) burst(_vAt(bp.x+(Math.random()-.5)*6, bp.y+Math.max(boss.group.position.y, 0.4), bp.z+(Math.random()-.5)*6), 0xe8f4fa, 6, 5);
      if (prev > dur * 0.45 && bossState.entranceT <= dur * 0.45) {
        bp.z = -38; boss.group.position.y = 0; G.shake = Math.max(G.shake, 0.6);
        skillImpactSound(bp.x, bp.z, 1.35, 'frost'); bossRoar('entrance');
        banner(stageDef().lines[lang].entrance, 2100, true);
        burst(_offY(bp,0.6), 0xffffff, 60, 12);
        burst(_offY(bp,0.6), 0x9fd8ee, 36, 9); }
    } else if (G.stage === 3) { // 蛤蟆王：从沼泽毒池中高高跃出，砸落水花四溅，蛙鸣怒吼
      boss.group.position.y = k < 0.55 ? Math.sin(k / 0.55 * Math.PI) * 7.5 : 0;
      if (Math.random() < dt * 30) burst(_vAt(bp.x+(Math.random()-.5)*7, bp.y+0.4, bp.z+(Math.random()-.5)*7), 0x7ab83a, 7, 6);
      if (prev > dur * 0.45 && bossState.entranceT <= dur * 0.45) {
        boss.group.position.y = 0; G.shake = Math.max(G.shake, 0.55);
        skillImpactSound(bp.x, bp.z, 1.3, 'poison'); bossRoar('entrance');
        banner(stageDef().lines[lang].entrance, 2100, true);
        burst(_offY(bp,0.6), 0x9ae04a, 56, 11);
        burst(_offY(bp,0.6), 0xd8f0b8, 34, 8); }
    } else if (G.stage === 2) { // 咖啡博士：蒸汽井盖喷发中升起，汽笛怒吼
      boss.group.position.y = k < 0.55 ? -9.5 * (1 - k / 0.55) : 0;
      if (Math.random() < dt * 26) burst(_vAt(bp.x+(Math.random()-.5)*6, bp.y+0.4, bp.z+(Math.random()-.5)*6), 0xe8f0f2, 7, 5.5);
      if (prev > dur * 0.45 && bossState.entranceT <= dur * 0.45) {
        boss.group.position.y = 0; G.shake = Math.max(G.shake, 0.5);
        skillImpactSound(bp.x, bp.z, 1.25, 'steam'); bossRoar('entrance');
        banner(stageDef().lines[lang].entrance, 2100, true);
        burst(_offY(bp,1), 0xe8f0f2, 52, 10); }
    } else { // 腊味将军：从屠宰场屋顶跃下砸地，展臂怒吼
      boss.group.position.y = k < 0.5 ? Math.sin(k/0.5 * Math.PI/2) * 5.0 * (1 - Math.pow(k/0.5, 3)) : 0; // 落地连续归零, 不瞬降
      if (prev > 1.2 && bossState.entranceT <= 1.2) {
        boss.group.position.y = 0; G.shake = Math.max(G.shake, 0.55);
        skillImpactSound(bp.x, bp.z, 1.3, 'slam'); bossRoar('entrance');
        banner(stageDef().lines[lang].entrance, 2100, true);
        burst(_offY(bp,0.4), 0x9a7a5a, 46, 9); }
    }
    bossState.attackT = Math.max(bossState.attackT, 0.4);
  }
  else if (bossState.melee) { bossState.meleePhase = updateMelee(dt); } // 近战前摇/打击/收招站桩
  else if ((G.stage === 6 || G.stage === 7) && (bossState.jumping || dist > 4.4)) { // 六关举权杖砸地 / 七关举巨剑重劈（红圈预警+近身冲击+震屏碎地）
    const sp = bossState.speed * (bossState.phase2 ? 1.15 : 1) * bossSlowMul();
    bossState.pounceCD = Math.max(0, (bossState.pounceCD ?? 5) - dt);
    if (bossState.jumping) { // 权杖砸地跃砸：短距前扑，权杖砸裂焦土
      bossState.hopT += dt;
      const k = Math.min(bossState.hopT / bossState.hopDur, 1);
      bossState.jumpK = k;
      bp.lerpVectors(bossState.hopFrom, bossState.hopTo, k);
      bp.y = Math.sin(k * Math.PI) * bossState.hopH;
      moving = sp * 1.4;
      if (k >= 1) {
        bossState.jumping = false; bossState.jumpK = 0; bp.y = 0; clearPounceTel();
        bossState.pounceCD = bossState.phase2 ? 5.5 : 7;
        bossState.crouch = 0;
        collide(bp, 2.6, true); resolveActorPos(bp, 2.6, true); // 落点不压建筑内
        bossStepSound(dist);
        skillImpactSound(bp.x, bp.z, G.stage === 7 ? 1.15 : 0.95, G.stage === 7 ? 'eagle' : 'sun');
        spawnZone(bp.x, bp.z, 9.5, 26, 0.55, G.stage === 7 ? 'eagle' : 'sun', G.stage === 7 ? 'freeze' : 'blind'); // 7关冻结/6关耀斑致盲
        burst(_offY(bp,0.5), G.stage === 7 ? 0xa8dcf0 : 0xff8a2a, 42, 10);
        burst(_offY(bp,0.5), G.stage === 7 ? 0xffffff : 0xe8b07a, 26, 8);
        if (dist < 36) G.shake = Math.max(G.shake, (G.stage === 7 ? 0.34 : 0.26) * (1 - dist/36)); // 重击镜头震动
        { const ld = G.stage === 7 ? 27 : 25; // 落地冲击按各自位置判: 索客机时不误伤远处房主, 客机在落点也吃
          if (Math.hypot(G.pos.x-bp.x, G.pos.z-bp.z) < 8 && G.pos.y < 3.2) hurtPlayer(ld, bp.x, bp.z); // 高处躲落地冲击, 与客机 coopHurtGuestNear 同口径
          coopHurtGuestNear(bp.x, bp.z, ld, 8); }
      }
    } else if (dist >= 10 && dist <= 30 && bossState.pounceCD <= 0 && !bossState.cast && !bossState._navBlocked) { // 举权杖怒吼蓄力后砸地
      bossState.crouch = clamp((bossState.crouch || 0) + dt * 1.9, 0, 1);
      bossState.attackT = Math.max(bossState.attackT, 0.3);
      if (bossState.crouch >= 1) {
        const dir = _bossDirV.copy(bossState.navDir || toPlayerN);
        const probe = _probeV.copy(bp).addScaledVector(dir, 6);
        const blocked = stage?.colliders?.some(c => isLargeCollider(c) &&
          Math.abs(probe.x - c.x) < (c.hw || c.r || 0) + 2.4 && Math.abs(probe.z - c.z) < (c.hd || c.r || 0) + 2.4);
        if (blocked) dir.applyAxisAngle(_upY, 0.8);
        const len = Math.min(11, Math.max(6, dist - 5));
        (bossState.hopFrom ??= new THREE.Vector3()).copy(bp); bossState.hopFrom.y = 0;
        (bossState.hopTo ??= new THREE.Vector3()).copy(bp).addScaledVector(dir, len); bossState.hopTo.y = 0;
        bossState.hopTo.x = clamp(bossState.hopTo.x, -82, 82);
        bossState.hopTo.z = clamp(bossState.hopTo.z, -82, 82);
        bossState.hopDur = clamp(len / 14, 0.5, 0.85) / bossSlowMul(); // 减速时跃砸飞行同步变慢
        bossState.hopH = 2.2 + len * 0.12;
        bossState.hopT = 0; bossState.jumping = true; bossState.jumpK = 0;
        bossState.crouch = 0; bossState.hopCount = (bossState.hopCount || 0) + 1;
        spawnPounceTel(bossState.hopTo.x, bossState.hopTo.z, 9.5); // 落点预警=落地红圈半径9.5(即时冲击8, 此前圈8站圈外仍被红圈打)
        bossRoar('weak');
        burst(_offY(bp,0.4), G.stage === 7 ? 0xe8f4fa : 0xe8b07a, 16, 6);
      }
    } else { // 真迈步追近（步幅大、甲胄沉重）
      bossState.crouch = Math.max(0, (bossState.crouch || 0) - dt * 3);
      const stepLen = bossState._navBlocked ? sp*dt : Math.min(sp*dt, Math.max(dist-4.2, 0));
      const beforeX = bp.x, beforeZ = bp.z;
      if (stepLen > 0) { const nd = bossState.navDir||toPlayerN;
        moveCollide(bp, nd.x*stepLen, nd.z*stepLen, 2.6, true); moving = sp; }
      collide(bp, 2.6, true);
      const moved = Math.hypot(bp.x-beforeX, bp.z-beforeZ);
      if (stepLen > 0 && moved < stepLen*0.65 && dist > 6)
        tangentStep(bp, bossState.navDir||toPlayerN, sp, dt, 2.6, true);
      bossStepAcc += stepLen;
      if (bossStepAcc > 3.8) { bossStepAcc = 0; bossStepSound(dist);
        if (dist < 26) G.shake = Math.max(G.shake, 0.13 * (1 - dist/26)); }
    }
  }
  else if (G.stage === 5 && (bossState.jumping || dist > 4.4)) { // 蜂蜜暴君：真迈步追近 + 周期站立怒吼拍胸后熊掌拍地（红圈预警+近身冲击）
    const sp = bossState.speed * (bossState.phase2 ? 1.15 : 1) * bossSlowMul();
    bossState.pounceCD = Math.max(0, (bossState.pounceCD ?? 5) - dt);
    if (bossState.jumping) { // 熊掌拍地跃砸：短距前扑砸地
      bossState.hopT += dt;
      const k = Math.min(bossState.hopT / bossState.hopDur, 1);
      bossState.jumpK = k;
      bp.lerpVectors(bossState.hopFrom, bossState.hopTo, k);
      bp.y = Math.sin(k * Math.PI) * bossState.hopH;
      moving = sp * 1.4;
      if (k >= 1) {
        bossState.jumping = false; bossState.jumpK = 0; bp.y = 0; clearPounceTel();
        bossState.pounceCD = bossState.phase2 ? 5.5 : 7;
        bossState.crouch = 0;
        collide(bp, 2.6, true); resolveActorPos(bp, 2.6, true); // 落点不压建筑内
        bossStepSound(dist);
        skillImpactSound(bp.x, bp.z, 0.9, 'honey');
        spawnZone(bp.x, bp.z, 9, 26, 0.55, 'honey', 'slow'); // 蜜掌拍地黏滞减速
        burst(_offY(bp,0.5), 0xe8a81c, 36, 9);
        burst(_offY(bp,0.5), 0xf2dc9a, 20, 7);
        if (dist < 32) G.shake = Math.max(G.shake, 0.24 * (1 - dist/32));
        if (Math.hypot(G.pos.x-bp.x, G.pos.z-bp.z) < 8 && G.pos.y < 3.2) hurtPlayer(24, bp.x, bp.z); // 熊掌拍地近身冲击(按各自位置)
        coopHurtGuestNear(bp.x, bp.z, 24, 8);
      }
    } else if (dist >= 10 && dist <= 30 && bossState.pounceCD <= 0 && !bossState.cast && !bossState._navBlocked) { // 站立怒吼拍胸蓄力后拍地
      bossState.crouch = clamp((bossState.crouch || 0) + dt * 1.9, 0, 1);
      bossState.attackT = Math.max(bossState.attackT, 0.3);
      if (bossState.crouch >= 1) {
        const dir = _bossDirV.copy(bossState.navDir || toPlayerN);
        const probe = _probeV.copy(bp).addScaledVector(dir, 6);
        const blocked = stage?.colliders?.some(c => isLargeCollider(c) &&
          Math.abs(probe.x - c.x) < (c.hw || c.r || 0) + 2.4 && Math.abs(probe.z - c.z) < (c.hd || c.r || 0) + 2.4);
        if (blocked) dir.applyAxisAngle(_upY, 0.8);
        const len = Math.min(11, Math.max(6, dist - 5));
        (bossState.hopFrom ??= new THREE.Vector3()).copy(bp); bossState.hopFrom.y = 0;
        (bossState.hopTo ??= new THREE.Vector3()).copy(bp).addScaledVector(dir, len); bossState.hopTo.y = 0;
        bossState.hopTo.x = clamp(bossState.hopTo.x, -82, 82);
        bossState.hopTo.z = clamp(bossState.hopTo.z, -82, 82);
        bossState.hopDur = clamp(len / 14, 0.5, 0.85) / bossSlowMul(); // 减速时跃砸飞行同步变慢
        bossState.hopH = 2.2 + len * 0.12;
        bossState.hopT = 0; bossState.jumping = true; bossState.jumpK = 0;
        bossState.crouch = 0; bossState.hopCount = (bossState.hopCount || 0) + 1;
        spawnPounceTel(bossState.hopTo.x, bossState.hopTo.z, 9); // 落点预警=落地红圈半径9(即时冲击8, 此前圈8站圈外仍被红圈打)
        bossRoar('weak');
        burst(_offY(bp,0.4), 0xf2c86a, 16, 6);
      }
    } else { // 真迈步追近（巨熊步幅大）
      bossState.crouch = Math.max(0, (bossState.crouch || 0) - dt * 3);
      const stepLen = bossState._navBlocked ? sp*dt : Math.min(sp*dt, Math.max(dist-4.2, 0));
      const beforeX = bp.x, beforeZ = bp.z;
      if (stepLen > 0) { const nd = bossState.navDir||toPlayerN;
        moveCollide(bp, nd.x*stepLen, nd.z*stepLen, 2.6, true); moving = sp; }
      collide(bp, 2.6, true);
      const moved = Math.hypot(bp.x-beforeX, bp.z-beforeZ);
      if (stepLen > 0 && moved < stepLen*0.65 && dist > 6)
        tangentStep(bp, bossState.navDir||toPlayerN, sp, dt, 2.6, true);
      bossStepAcc += stepLen;
      if (bossStepAcc > 3.8) { bossStepAcc = 0; bossStepSound(dist);
        if (dist < 26) G.shake = Math.max(G.shake, 0.12 * (1 - dist/26)); }
    }
  }
  else if (G.stage === 4 && (bossState.jumping || dist > 6.6)) { // 雪域猛虎：快速追近 + 周期扑击（蓄力蹲伏->扑出->砸雪）
    const sp = bossState.speed * (bossState.phase2 ? 1.18 : 1) * bossSlowMul();
    bossState.pounceCD = Math.max(0, (bossState.pounceCD ?? 5) - dt);
    if (bossState.jumping) {
      bossState.hopT += dt;
      const k = Math.min(bossState.hopT / bossState.hopDur, 1);
      bossState.jumpK = k;
      bp.lerpVectors(bossState.hopFrom, bossState.hopTo, k);
      bp.y = Math.sin(k * Math.PI) * bossState.hopH;
      moving = sp * 1.6;
      if (k >= 1) { // 扑落：雪尘四溅+冰裂声+近距伤害
        bossState.jumping = false; bossState.jumpK = 0; bp.y = 0; clearPounceTel();
        bossState.pounceCD = bossState.phase2 ? 5.5 : 7;
        bossState.crouch = 0;
        collide(bp, 2.6, true); resolveActorPos(bp, 2.6, true); // 落点不压建筑内
        bossStepSound(dist);
        skillImpactSound(bp.x, bp.z, 0.8, 'frost');
        burst(_offY(bp,0.5), 0xffffff, 34, 9);
        burst(_offY(bp,0.5), 0x9fd8ee, 18, 7);
        if (dist < 32) G.shake = Math.max(G.shake, 0.2 * (1 - dist/32));
        if (Math.hypot(G.pos.x-bp.x, G.pos.z-bp.z) < 8 && G.pos.y < 3.2) { hurtPlayer(20.9, bp.x, bp.z); applyFxStatus('pounce-bleed', { x:bp.x, z:bp.z, yaw:bossState.yaw, hitIdx:0 }); } // 扑击爪痕流血(按各自位置)
        coopHurtGuestNear(bp.x, bp.z, 20.9, 8, { fx:'pounce-bleed', mx:bp.x, mz:bp.z, fxX:bp.x, fxZ:bp.z, yaw:bossState.yaw }); // 客机同吃流血(此前只有房主)
      }
    } else if (dist >= 13 && dist <= 34 && bossState.pounceCD <= 0 && !bossState.cast && !bossState._navBlocked) { // 蓄力后扑出（落点红圈预警）
      bossState.crouch = clamp((bossState.crouch || 0) + dt * 2.4, 0, 1);
      if (bossState.crouch >= 1) {
        const dir = _bossDirV.copy(bossState.navDir || toPlayerN);
        const probe = _probeV.copy(bp).addScaledVector(dir, 7);
        const blocked = stage?.colliders?.some(c => isLargeCollider(c) &&
          Math.abs(probe.x - c.x) < (c.hw || c.r || 0) + 2.4 && Math.abs(probe.z - c.z) < (c.hd || c.r || 0) + 2.4);
        if (blocked) dir.applyAxisAngle(_upY, 0.8);
        const len = Math.min(16, Math.max(7, dist - 6.2));
        (bossState.hopFrom ??= new THREE.Vector3()).copy(bp); bossState.hopFrom.y = 0;
        (bossState.hopTo ??= new THREE.Vector3()).copy(bp).addScaledVector(dir, len); bossState.hopTo.y = 0;
        bossState.hopTo.x = clamp(bossState.hopTo.x, -82, 82);
        bossState.hopTo.z = clamp(bossState.hopTo.z, -82, 82);
        bossState.hopDur = clamp(len / 17, 0.55, 0.95) / bossSlowMul(); // 减速时跃砸飞行同步变慢
        bossState.hopH = 3.2 + len * 0.16;
        bossState.hopT = 0; bossState.jumping = true; bossState.jumpK = 0;
        bossState.crouch = 0; bossState.hopCount = (bossState.hopCount || 0) + 1;
        spawnPounceTel(bossState.hopTo.x, bossState.hopTo.z, 8); // 落点预警=落地伤害半径
        burst(_offY(bp,0.4), 0xffffff, 16, 6);
      }
    } else { // 快速真迈步追近（七关最快档）
      bossState.crouch = Math.max(0, (bossState.crouch || 0) - dt * 3);
      const stepLen = bossState._navBlocked ? sp*dt : Math.min(sp*dt, Math.max(dist-6.4, 0));
      const beforeX = bp.x, beforeZ = bp.z;
      if (stepLen > 0) { const nd = bossState.navDir||toPlayerN;
        moveCollide(bp, nd.x*stepLen, nd.z*stepLen, 2.6, true); moving = sp; }
      collide(bp, 2.6, true);
      const moved = Math.hypot(bp.x-beforeX, bp.z-beforeZ);
      if (stepLen > 0 && moved < stepLen*0.65 && dist > 6)
        tangentStep(bp, bossState.navDir||toPlayerN, sp, dt, 2.6, true);
      bossStepAcc += stepLen;
      if (bossStepAcc > 3.6) { bossStepAcc = 0; bossStepSound(dist);
        if (dist < 26) G.shake = Math.max(G.shake, 0.10 * (1 - dist/26)); }
    }
  }
  else if (G.stage === 3 && (bossState.jumping || dist > 6.2)) { // 蛤蟆王：跳跃为主要接近方式（蹲伏蓄力->跃起->砸落，真动作不平移）
    const sp = bossState.speed * (bossState.phase2 ? 1.18 : 1) * bossSlowMul();
    if (bossState.jumping) {
      bossState.hopT += dt;
      const k = Math.min(bossState.hopT / bossState.hopDur, 1);
      bossState.jumpK = k;
      bp.lerpVectors(bossState.hopFrom, bossState.hopTo, k);
      bp.y = Math.sin(k * Math.PI) * bossState.hopH;
      moving = sp;
      if (k >= 1) { // 砸落：水花/毒液溅射+沉重落地声+近距震屏
        bossState.jumping = false; bossState.jumpK = 0; bp.y = 0; clearPounceTel();
        bossState.hopCD = bossState.phase2 ? 0.62 : 0.92; // 蛤蟆跳太快:落点停顿加长
        collide(bp, 2.6, true); resolveActorPos(bp, 2.6, true); // 落点不压建筑内
        bossStepSound(dist);
        skillImpactSound(bp.x, bp.z, 0.55, 'poison');
        burst(_offY(bp,0.5), 0x7ab83a, 26, 8);
        burst(_offY(bp,0.5), 0xd8f0b8, 16, 6);
        if (dist < 30) G.shake = Math.max(G.shake, 0.16 * (1 - dist/30));
        if (Math.hypot(G.pos.x-bp.x, G.pos.z-bp.z) < 7.5 && G.pos.y < 3.2) { hurtPlayer(18, bp.x, bp.z); applyZoneFx('dot'); } coopHurtGuestNear(bp.x, bp.z, 18, 7.5, { zoneFx:'dot' }); // 砸落毒液溅射(按各自位置), 客机同吃毒 DoT
      }
    } else {
      bossState.hopCD -= dt;
      bossState.crouch = clamp(1 - Math.max(bossState.hopCD, 0) / (bossState.phase2 ? 0.62 : 0.92), 0, 1);
      if (bossState.hopCD <= 0 && !bossState.cast) { // 起跳：朝玩家方向跃进（落点红圈预警）
        const dir = _bossDirV.copy(bossState.navDir || toPlayerN);
        // 绕障：前方被大建筑挡住时切线偏转
        const probe = _probeV.copy(bp).addScaledVector(dir, 6);
        const blocked = stage?.colliders?.some(c => isLargeCollider(c) &&
          Math.abs(probe.x - c.x) < (c.hw || c.r || 0) + 2.4 && Math.abs(probe.z - c.z) < (c.hd || c.r || 0) + 2.4);
        if (blocked) dir.applyAxisAngle(_upY, 0.8);
        const len = Math.min(9.5, Math.max(3.5, dist - 5.9)) * (bossState.phase2 ? 1.12 : 1);
        (bossState.hopFrom ??= new THREE.Vector3()).copy(bp); bossState.hopFrom.y = 0;
        (bossState.hopTo ??= new THREE.Vector3()).copy(bp).addScaledVector(dir, len); bossState.hopTo.y = 0;
        bossState.hopTo.x = clamp(bossState.hopTo.x, -82, 82);
        bossState.hopTo.z = clamp(bossState.hopTo.z, -82, 82);
        bossState.hopDur = clamp(len / (sp * 1.30), 0.85, 1.35) / bossSlowMul(); // 跳跃飞行放慢保留压迫感; 命中减速/冻结同步变慢(同4-7关跃砸)
        bossState.hopH = 2.8 + len * 0.22;
        bossState.hopT = 0; bossState.jumping = true; bossState.jumpK = 0;
        bossState.crouch = 0; bossState.hopCount = (bossState.hopCount || 0) + 1;
        spawnPounceTel(bossState.hopTo.x, bossState.hopTo.z, 7.5); // 落点预警=砸落溅射半径
        burst(_offY(bp,0.4), 0x7ab83a, 14, 5.5);
      }
    }
  }
  else if (dist > 4.4) { const sp = bossState.speed * (bossState.phase2 ? 1.15 : 1) * bossSlowMul();
    const stepLen = bossState._navBlocked ? sp*dt : Math.min(sp*dt, dist-4.2);
    const beforeX = bp.x, beforeZ = bp.z;
    { const nd = bossState.navDir||toPlayerN;
      moveCollide(bp, nd.x*stepLen, nd.z*stepLen, 2.6, true); } moving = sp;
    collide(bp, 2.6, true);
    // 卡住绕障：实际位移远小于预期时切线绕行
    const moved = Math.hypot(bp.x-beforeX, bp.z-beforeZ);
    if (moved < stepLen*0.65 && dist > 6)
      tangentStep(bp, bossState.navDir||toPlayerN, sp, dt, 2.6, true);
    bossStepAcc += stepLen;
    if (bossStepAcc > 3.4) { bossStepAcc = 0; // 沉重脚步，距离衰减
      bossStepSound(dist); // 沉重脚步：震地+摩擦+碎石
      if (dist < 26) G.shake = Math.max(G.shake, 0.10 * (1 - dist/26)); } }
  if (G.state !== 'fight') return; // 同帧已结算(近战/跃砸击杀玩家): 余段不再弱点暴露/补召唤/起近战/放远程, 此前结算屏仍召唤小弟+红圈预警
  // 命中减速/冻结计时(只减移动, 技能冷却照常走); 弱点暴露期也照常衰减
  if (bossState.hitSlowT > 0) bossState.hitSlowT = Math.max(0, bossState.hitSlowT - dt);
  if (bossState.freezeT > 0) bossState.freezeT = Math.max(0, bossState.freezeT - dt);
  updateBossSlowRing();
  // weak point cycle: cd 22s (16 phase2), exposed 3.5s, initial 10s
  if (bossState.weakT > 0) { bossState.weakT -= dt;
    if (bossState.weakT <= 0) bossState.weakEndedAt = performance.now(); }
  else { bossState.weakCD -= dt; // 冷却照常走, 但出场未落地不暴露弱点(横幅/怒吼与出场重叠且窗口白耗)
    if (bossState.weakCD <= 0 && bossState.entranceT <= 0) { bossState.weakT = 3.5;
      bossState.weakCD = Math.max(G.combo, coopHost() && coopRemoteFresh() ? (MP.remote?.combo || 0) : 0) >= 100 ? 14 : (bossState.phase2 ? 16 : 22) + ngFactors().weakAdd; // 客机100连革命之怒同样生效(此前只认房主连击, 客机横幅白报); 旧版词缀弱点冷却+4s/周目, 100连14s不叠加
      bossRoar('weak'); // 此前被行尾注释吞掉, 弱点暴露无怒吼
      if (G.time - bossState.weakLineT > 24) { bossState.weakLineT = G.time;
        banner(stageDef().lines[lang].weak, 1500); } } }
  bossState.summonCD = Math.max(0, bossState.summonCD - dt);
  if (bossState.phase2 && !bossState.halfSummoned && bossState.entranceT <= 0 &&
      minions.filter(mn => !mn.dead).length < 3 && summonMinions(2) > 0)
    bossState.halfSummoned = true; // 半血时满员召不出, 腾位后补召不吞
  if (boss.parts?.weakCore) boss.parts.weakCore.visible = bossState.weakT > 0;
  // 近战 AI：距离判定——16m 内优先近战轮换 4 招，远程技能让位不抢招
  bossState.meleeCD = Math.max(0, (bossState.meleeCD ?? 1.0) - dt);
  if (!bossState.melee && !bossState.cast && bossState.entranceT <= 0 && !bossState.jumping &&
      bossState.meleeCD <= 0 && dist <= 16 &&
      lineClear(bp.x, bp.z, _tgt.x, _tgt.z, 0.3, true, 1.8)) // LOS 门控同打击判定: 门洞口袋身体过不去但看得见须能打, 此前 _navBlocked 让 Boss 在口袋外永不施放; 近战结束同帧 _navBlocked 残留也不隔墙施放
    startMelee(dist, Math.atan2(toPlayer.x, toPlayer.z));
  bossState.skillCD -= dt * (bossState.phase2 ? 1.2 : 1);
  // 远程门控: 背身不放(扇形落点在身后)、超射程不放(最远落点约33m, 70m外纯浪费含召唤)
  let skillDy = Math.atan2(toPlayer.x, toPlayer.z) - bossState.yaw;
  while (skillDy > Math.PI) skillDy -= Math.PI*2; while (skillDy < -Math.PI) skillDy += Math.PI*2;
  if (bossState.skillCD <= 0 && bossState.entranceT <= 0 && !bossState.melee &&
      !bossState.jumping && // 跃空不放远程(投射物/红圈与跳跃姿态脱节)
      dist > 15 && dist <= 40 && Math.abs(skillDy) < 0.95 &&
      lineClear(bp.x, bp.z, _tgt.x, _tgt.z, 0.3, true, 1.8)) { // 同近战 LOS 口径
    bossSkill(); bossState.skillCD = (3.4 + Math.random()*1.6) * ngFactors().skill; } // 旧版词缀技能冷却-15%/周目
  bossState.attackT = Math.max(0, bossState.attackT - dt);
  if (((G.stage === 3 || G.stage === 4) && dist <= 6.6 || (G.stage === 5 || G.stage === 6 || G.stage === 7) && dist <= 4.4) && !bossState.jumping && !bossState.melee) bossState.crouch = 0;
  // 技能期间上半身由姿态层按招驱动，关掉模型通用挥砍/crouch 举臂避免串招；
  // 行走/呼吸/待机仍由模型层负责（分层混合，腿不停、手做招式动作）
  // 步态按实际位移: 楔墙/贴墙时 moving 仍报全速会原地迈步滑行 (快照同步同口径)
  if (moving > 0 && dt > 0 && !bossState.jumping && !bossState.melee &&
      bossState.entranceT <= 0)
    moving = Math.min(moving, Math.hypot(bp.x - _bp0x, bp.z - _bp0z) / dt);
  if (bossCurve) bossCurve.restore();
  bossState.moving = moving;
  boss.update(G.time, setBossOpts(moving,
    (!bossState.melee && !bossState.cast && bossState.attackT > 0),
    bossState.phase2, bossState.weakT > 0, !!bossState.jumping,
    bossState.jumpK || 0, bossState.melee ? 0 : (bossState.crouch || 0), false));
  if (bossCurve) bossCurve.apply(boss.parts, setCurveCtx(dt, moving, // Mesh2Motion 曲线:步态/待机/咆哮/受击,技能时上半身衰减
    (!bossState.melee && !bossState.cast && bossState.attackT > 0),
    !!bossState.melee, !!bossState.cast, !!bossState.jumping, false, 0, false, false));
  if (bossState._pounceTel) _teleFillMat.opacity =
    0.24 + 0.3 * Math.abs(Math.sin(G.time * 14)); // 落点圈闪烁加密
  applyBossSkillPose(dt); // 技能上半身分层叠加（行走腿部不受影响）
  if (bossState.hitReactT > 0) { bossState.hitReactT -= dt; // 受击后仰（不改位置/弱点坐标）
    boss.group.rotation.x = -0.045 * Math.sin((1 - Math.max(bossState.hitReactT,0) / (bossState.hitReactDur || 0.3)) * Math.PI); }
  else boss.group.rotation.x = 0;
  updateMeleeCracks(dt); // 裂地淡出（近战伤害只在招式打击帧结算，无贴身掉血）
}
// 大构件判定: 建筑/大掩体 + 显式 boss 标记(断桥板等 r<=1.6 但体量大, 此前 Boss 无视穿模)
// bossOnly: 桥面/传送带等净空<12m 的高空构件, 只挡 Boss(绕行), 玩家/小弟可从下面过
function isLargeCollider(c) { return !!(c.boss || c.bossOnly || c.r > 1.6 || c.hw > 2.2 || c.hd > 2.2); }
// 演员身高: 高空构件(y0)净空按身高判, 此前一律按玩家1.8m/Boss寻路 y0>3 跳过,
// Boss(高约11.9m)能穿宣传屏/棚顶/倒地牌面, 桥面 y0=12.7 反而挡 Boss 寻路。
function actorHead(radius, largeOnly) {
  return largeOnly ? 11.9 : radius > 0.75 ? 3.4 : 1.8; } // Boss/小弟/玩家
function colliderBlocksActor(c, radius, largeOnly, head) {
  if (c.prop && !c.prop.visible) return false;
  if (c.bossOnly && !largeOnly) return false; // 只挡 Boss, 玩家/小弟从下过
  if (largeOnly && !isLargeCollider(c)) return false;
  if (c.h !== undefined && c.h <= 0.55 && !(c.y0 > 0.55)) return false; // 膝高迈步, 寻路与实体一致
  if (c.y0 !== undefined && c.y0 >= head) return false; // 净空够高从下过
  return true; }
// 碰撞体三角缓存: ry 建关后不变, 此前 collide/support/pointBlocked/lineClear
// 每帧对每个盒碰撞体重复 cos/sin(六关124盒x3passx多演员=掉帧源之一)。
// ry 若被改写则按 _ry 失配重算, 结果与逐帧算三角完全一致。
function colliderTrig(c) { const ry = c.ry || 0;
  if (c._ry !== ry) { c._ry = ry; c._cs = Math.cos(ry); c._sn = Math.sin(ry);
    c._reach = Math.hypot(c.hw || 0, c.hd || 0); }
  return c; }
// 碰撞空间网格: 此前 collide/support/pointBlocked 每帧全表扫描全部碰撞体
// (四/五关465个), 多演员x3pass 是 CPU 热点。按 AABB+3.2m(最大演员半径)
// 入桶(8m格), 查询只取所在格; 桶内保持原碰撞体顺序, 推出结果与全表一致。
// 道具异步追加碰撞体时以 length 变化重建; 半径>3.2 回退全表。
let _colGrid = null, _colGridKey = '';
function colliderCandidates(x, z, radius) {
  const cols = stage?.colliders;
  if (!cols || radius > 3.2) return cols || [];
  const key = stageBuildSeq + '|' + cols.length;
  if (_colGridKey !== key) { _colGridKey = key; _colGrid = new Map();
    for (const c of cols) { colliderTrig(c);
      const ex = c.r ? c.r + 3.2
        : Math.abs((c.hw+3.2)*c._cs) + Math.abs((c.hd+3.2)*c._sn);
      const ez = c.r ? c.r + 3.2
        : Math.abs((c.hw+3.2)*c._sn) + Math.abs((c.hd+3.2)*c._cs);
      const x0 = Math.floor((c.x-ex)/8), x1 = Math.floor((c.x+ex)/8);
      const z0 = Math.floor((c.z-ez)/8), z1 = Math.floor((c.z+ez)/8);
      for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
        const k = gx + ',' + gz;
        let b = _colGrid.get(k); if (!b) { b = []; _colGrid.set(k, b); }
        b.push(c); } } }
  return _colGrid.get(Math.floor(x/8) + ',' + Math.floor(z/8)) || [];
}
function pointBlocked(x, z, radius, largeOnly=false, headH) {
  const lim = 84.2 - radius; // 边界按半径收, 模型不穿围墙
  if (Math.abs(x) > lim || Math.abs(z) > lim) return true;
  if (!stage?.colliders) return false;
  const head = headH ?? actorHead(radius, largeOnly);
  return colliderCandidates(x, z, radius).some(c => {
    if (!colliderBlocksActor(c, radius, largeOnly, head)) return false;
    const dx = x-c.x, dz = z-c.z;
    if (c.r) { const m = c.r+radius; return dx*dx + dz*dz < m*m; }
    if (!c.ry) return Math.abs(dx) < c.hw+radius && Math.abs(dz) < c.hd+radius;
    colliderTrig(c);
    if (Math.abs(dx) > c._reach+radius*1.42 || Math.abs(dz) > c._reach+radius*1.42) return false;
    return Math.abs(dx*c._cs - dz*c._sn) < c.hw+radius &&
      Math.abs(dx*c._sn + dz*c._cs) < c.hd+radius; });
}
// stuck against a building: slide along the wall, choosing the side whose
// probe point is actually free (fixed-side tangent wedged into corners)

// ---------------- A* 网格寻路（Boss/小弟绕障，不再顶墙走）----------------
// 2m 网格覆盖 176x176；按半径类别预计算阻挡（Boss 只避大建筑/小弟避全部），
// 直线通畅走直线，被挡走 A* 路径点并做视线平滑；0.8s 或目标移动>5m 重规划。
const NAV = { cell:1, n:165, origin:-82, grids:new Map() }; // 1m网格: 2m网格会把桥墩间/楼间窄道误判封死(二关东侧口袋)
function navGrid(radius, largeOnly, headH) {
  // 缓存键含建关序号+道具显隐: 油桶炸掉/弹药箱冷却后网格不再留空气墙,
  // 同关重进(散布重掷)不复用旧网格; LRU 上限 12 防多半径寻路互相挤掉反复重建
  let vis = '';
  if (stage?.colliders) for (const c of stage.colliders)
    if (c.prop) vis += c.prop.visible ? '1' : '0';
  const key = `${stageBuildSeq}|${G.stage}|${radius}|${largeOnly}|${headH ?? ''}|${stage?.colliders?.length||0}|${vis}`;
  if (NAV.grids.has(key)) { const g = NAV.grids.get(key);
    NAV.grids.delete(key); NAV.grids.set(key, g); return g; }
  const blocked = new Uint8Array(NAV.n*NAV.n);
  for (let iz=0; iz<NAV.n; iz++) for (let ix=0; ix<NAV.n; ix++)
    blocked[iz*NAV.n+ix] = pointBlocked(NAV.origin+ix*NAV.cell, NAV.origin+iz*NAV.cell, radius, largeOnly, headH) ? 1 : 0;
  const g = { blocked }; NAV.grids.set(key, g);
  while (NAV.grids.size > 12) NAV.grids.delete(NAV.grids.keys().next().value);
  return g;
}
const navIdx = v => Math.max(0, Math.min(NAV.n-1, Math.round((v-NAV.origin)/NAV.cell)));
function navNearestFree(g, ix, iz) {
  if (!g.blocked[iz*NAV.n+ix]) return [ix,iz];
  for (let r=1; r<24; r++) for (let dz=-r; dz<=r; dz++) for (let dx=-r; dx<=r; dx++) {
    const x=ix+dx, z=iz+dz;
    if (x>=0 && z>=0 && x<NAV.n && z<NAV.n && !g.blocked[z*NAV.n+x]) return [x,z]; }
  return [ix,iz];
}
function findPath(sx, sz, tx, tz, radius=2.6, largeOnly=true) {
  const g = navGrid(radius, largeOnly, actorHead(radius, largeOnly)), n = NAV.n;
  const [ax,az] = navNearestFree(g, navIdx(sx), navIdx(sz));
  const [bx,bz] = navNearestFree(g, navIdx(tx), navIdx(tz));
  const start=az*n+ax, goal=bz*n+bx;
  // 复用 A* 缓冲(1m网格27k节点, 每0.8s重规划不反复分配); 只重置访问过的节点
  if (!NAV.bufs || NAV.bufs.g.length < n*n) NAV.bufs = { g:new Float32Array(n*n).fill(Infinity),
    f:new Float32Array(n*n).fill(Infinity), came:new Int32Array(n*n).fill(-1), closed:new Uint8Array(n*n) };
  const gScore=NAV.bufs.g, came=NAV.bufs.came, closed=NAV.bufs.closed, visited=[];
  const heap=[start]; gScore[start]=0;
  const hOf=i=>Math.hypot(i%n-bx, (i/n|0)-bz);
  const fScore=NAV.bufs.f; fScore[start]=hOf(start); visited.push(start);
  const push=i=>{ heap.push(i); let c=heap.length-1; while(c>0){ const par=(c-1)>>1;
    if(fScore[heap[par]]<=fScore[heap[c]]) break; [heap[par],heap[c]]=[heap[c],heap[par]]; c=par; } };
  const pop=()=>{ const top=heap[0], last=heap.pop(); if(heap.length){ heap[0]=last; let c=0;
    for(;;){ let l=c*2+1, r=l+1, m=c; if(l<heap.length&&fScore[heap[l]]<fScore[heap[m]])m=l;
      if(r<heap.length&&fScore[heap[r]]<fScore[heap[m]])m=r; if(m===c)break;
      [heap[m],heap[c]]=[heap[c],heap[m]]; c=m; } } return top; };
  let found=false;
  while(heap.length){ const cur=pop(); if(closed[cur]) continue; closed[cur]=1;
    if(cur===goal){ found=true; break; }
    const cx=cur%n, cz=cur/n|0;
    for(let dz=-1;dz<=1;dz++) for(let dx=-1;dx<=1;dx++){ if(!dx&&!dz) continue;
      const x=cx+dx, z=cz+dz; if(x<0||z<0||x>=n||z>=n) continue;
      const ni=z*n+x; if(g.blocked[ni]||closed[ni]) continue;
      if(dx&&dz&&(g.blocked[cz*n+x]||g.blocked[z*n+cx])) continue; // 不切墙角
      const ng=gScore[cur]+(dx&&dz?1.414:1);
      if(ng<gScore[ni]){ if(gScore[ni]===Infinity) visited.push(ni);
        gScore[ni]=ng; fScore[ni]=ng+hOf(ni); came[ni]=cur; push(ni); } } }
  const resetBufs=()=>{ for(const i of visited){ gScore[i]=Infinity; fScore[i]=Infinity; came[i]=-1; closed[i]=0; } };
  if(!found){ resetBufs(); return []; }
  const pts=[]; for(let i=goal;i!==-1;i=came[i])
    pts.push({x:NAV.origin+(i%n)*NAV.cell, z:NAV.origin+(i/n|0)*NAV.cell});
  pts.reverse(); pts.push({x:tx,z:tz}); resetBufs();
  // 视线平滑：跳过能直达的中间点
  const out=[]; let from={x:sx,z:sz};
  for(let i=0;i<pts.length;i++){ const last=i===pts.length-1;
    if(last || !lineClear(from.x,from.z,pts[i+1].x,pts[i+1].z,radius*0.95,largeOnly,actorHead(radius,largeOnly))){ out.push(pts[i]); from=pts[i]; } }
  return out;
}
// 解析线段-碰撞体距离(此前 1m 采样: 薄墙/墙角可整段跳过, 隔墙视线/寻路误判通畅)
function _segPtDist(px, pz, x1, z1, x2, z2) {
  const dx = x2-x1, dz = z2-z1, l2 = dx*dx + dz*dz;
  const t = l2 ? Math.max(0, Math.min(1, ((px-x1)*dx + (pz-z1)*dz) / l2)) : 0;
  return Math.hypot(px - (x1 + dx*t), pz - (z1 + dz*t)); }
function _segSegDist(ax, az, bx, bz, cx, cz, dx, dz) {
  const d1 = (bx-ax)*(cz-az) - (bz-az)*(cx-ax), d2 = (bx-ax)*(dz-az) - (bz-az)*(dx-ax);
  const d3 = (dx-cx)*(az-cz) - (dz-cz)*(ax-cx), d4 = (dx-cx)*(bz-cz) - (dz-cz)*(bx-cx);
  if (((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0))) return 0; // 相交
  return Math.min(_segPtDist(ax,az,cx,cz,dx,dz), _segPtDist(bx,bz,cx,cz,dx,dz),
    _segPtDist(cx,cz,ax,az,bx,bz), _segPtDist(dx,dz,ax,az,bx,bz)); }
function lineClear(x1,z1,x2,z2,radius,largeOnly=false,headH){
  if (!stage?.colliders) return true;
  // 默认口径: 大半径大构件=Boss 本体(身高11.9), 其余=视线(眼高1.8, 低掩体不挡视线)
  const head = headH ?? (largeOnly && radius > 1.2 ? 11.9 : 1.8);
  const minx = Math.min(x1,x2), maxx = Math.max(x1,x2);
  const minz = Math.min(z1,z2), maxz = Math.max(z1,z2);
  for (const c of stage.colliders) {
    if (!colliderBlocksActor(c, radius, largeOnly, head)) continue;
    if (head <= 1.8 && c.h !== undefined && c.h < 1.6 && !(c.y0 > 0)) continue; // 低掩体不挡眼高视线
    const reach = (c.r || Math.hypot(c.hw, c.hd)) + radius;
    if (c.x < minx-reach || c.x > maxx+reach || c.z < minz-reach || c.z > maxz+reach) continue;
    if (c.r) { if (_segPtDist(c.x, c.z, x1, z1, x2, z2) < c.r + radius) return false; }
    else { colliderTrig(c); const cs = c._cs, sn = c._sn;
      const ax = (x1-c.x)*cs - (z1-c.z)*sn, az = (x1-c.x)*sn + (z1-c.z)*cs;
      const bx = (x2-c.x)*cs - (z2-c.z)*sn, bz = (x2-c.x)*sn + (z2-c.z)*cs;
      const hw = c.hw, hd = c.hd;
      if ((Math.abs(ax) <= hw && Math.abs(az) <= hd) ||
          (Math.abs(bx) <= hw && Math.abs(bz) <= hd)) return false;
      const d = Math.min(
        _segSegDist(ax,az,bx,bz,-hw,-hd,hw,-hd), _segSegDist(ax,az,bx,bz,hw,-hd,hw,hd),
        _segSegDist(ax,az,bx,bz,hw,hd,-hw,hd), _segSegDist(ax,az,bx,bz,-hw,hd,-hw,-hd));
      if (d < radius) return false; } }
  return true;
}
// 返回朝目标的移动方向（被挡时朝 A* 路径点）；owner 持有路径状态
function navDir(owner, pos, target, radius, largeOnly, dt) {
  // 寻路状态毒值自愈: 毒 _nav/_escT/_escDir 此前永久卡死或返回 NaN 方向
  if (!Number.isFinite(owner._escT) || owner._escT < 0 || owner._escT > 1.1 ||
      (owner._escT > 0 && (!owner._escDir ||
        !Number.isFinite(owner._escDir.x) || !Number.isFinite(owner._escDir.z))))
    owner._escT = 0;
  if (!Number.isFinite(owner._stuckT) || owner._stuckT < 0) owner._stuckT = 0;
  if (owner._lastPos && (!Number.isFinite(owner._lastPos.x) ||
      !Number.isFinite(owner._lastPos.z))) owner._lastPos = null;
  { const nv = owner._nav;
    if (nv && (!Array.isArray(nv.pts) || !Number.isFinite(nv.t) ||
        !Number.isFinite(nv.tx) || !Number.isFinite(nv.tz) ||
        !Number.isInteger(nv.i) || nv.i < 0)) owner._nav = null; }
  if (!Number.isFinite(target.x) || !Number.isFinite(target.z))
    target = pos; // 毒目标原地不动, 不返回 NaN 方向毒化移动
  const dx=target.x-pos.x, dz=target.z-pos.z, dist=Math.hypot(dx,dz)||1;
  const direct=(owner._navDirV ??= new THREE.Vector3()).set(dx/dist,0,dz/dist);
  if (dist<0.9 || lineClear(pos.x,pos.z,target.x,target.z,radius,largeOnly,actorHead(radius,largeOnly))) {
    owner._nav=null; owner._navBlocked=false; return direct; } // 3m 内隔墙也须绕行, 不直撞墙站桩
  owner._navBlocked=true;
  const nav=owner._nav;
  const stale=!nav || !nav.pts.length || (nav.t+=dt)>0.8 ||
    Math.hypot(target.x-nav.tx,target.z-nav.tz)>5;
  const navR = radius + (radius >= 1.2 ? 0.45 : 0.35); // 路径留净空: 贴墙最短路会把 Boss 楔在墙角往返振荡(二关实证)
  if (stale) { let pts=findPath(pos.x,pos.z,target.x,target.z,navR,largeOnly);
    if (!pts.length) pts=findPath(pos.x,pos.z,target.x,target.z,radius,largeOnly);
    else { // 净空半径把体型能过的窄口 (门洞) 判死时会绕墙端远路: 路径远长于直线时
      // 用体型半径复核, 明显更短才换 (平时不双算 A*, 防楔墙净空仍优先)
      const pathLen = q => { let L = 0, px = pos.x, pz = pos.z;
        for (const pt of q) { L += Math.hypot(pt.x - px, pt.z - pz); px = pt.x; pz = pt.z; }
        return L; };
      const L = pathLen(pts);
      if (L > dist * 1.6 + 8) { const exact = findPath(pos.x,pos.z,target.x,target.z,radius,largeOnly);
        if (exact.length && pathLen(exact) < L * 0.75) pts = exact; } }
    // 口袋逃逸: 全半径无路(被近战冲刺/跳砸推进窄口袋)时降半径找出口, 不顶墙卡死
    if (!pts.length && radius > 1.2) pts=findPath(pos.x,pos.z,target.x,target.z,radius*0.62,largeOnly);
    if (!pts.length && radius > 1.2) pts=findPath(pos.x,pos.z,target.x,target.z,0.9,false);
    if (!pts.length && radius > 0.5) pts=findPath(pos.x,pos.z,target.x,target.z,0.55,false);
    owner._nav={ pts, i:0, t:0, tx:target.x, tz:target.z }; }
  // 卡住逃逸: 被挡且1.2s几乎没动(墙角楔住) -> 沿墙切线滑出0.7s再重规划
  if (owner._escT > 0) { owner._escT -= dt; return owner._escDir; }
  if (!owner._lastPos || Math.hypot(pos.x-owner._lastPos.x, pos.z-owner._lastPos.z) > 0.35) {
    owner._lastPos = { x:pos.x, z:pos.z }; owner._stuckT = 0;
  } else if ((owner._stuckT = (owner._stuckT || 0) + dt) > 1.0) {
    owner._stuckT = 0; owner._nav = null;
    // 墙角/房子旁楔住逃逸: 两侧探 6m 选通畅侧, 重复卡住换边, 滑出 1.1s 再重规划
    owner._escFlip = !owner._escFlip;
    let cands = [[-direct.z, direct.x], [direct.z, -direct.x]];
    if (owner._escFlip) cands.reverse();
    const pick = cands.find(([tx,tz]) => !pointBlocked(pos.x + tx*6, pos.z + tz*6, radius, largeOnly, actorHead(radius,largeOnly))
      && !pointBlocked(pos.x + tx*3, pos.z + tz*3, radius, largeOnly, actorHead(radius,largeOnly))) || cands[0];
    (owner._escDir ??= new THREE.Vector3()).set(pick[0], 0, pick[1]); owner._escT = 1.1;
    owner._lastPos = { x:pos.x, z:pos.z }; return owner._escDir; }
  const cur=owner._nav;
  // 路点推进: 近距跳过须下一路点视线通畅, 否则跳过绕障路点直冲障碍振荡
  // (三关小弟在小柱前卡死实证: 路点 2.24m 内被跳过, 直线被柱挡)
  while(cur.i<cur.pts.length-1 &&
      (Math.hypot(cur.pts[cur.i].x-pos.x,cur.pts[cur.i].z-pos.z)<0.7 ||
       lineClear(pos.x,pos.z,cur.pts[cur.i+1].x,cur.pts[cur.i+1].z,navR,largeOnly,actorHead(radius,largeOnly)))) cur.i++;
  const wp=cur.pts[cur.i];
  if(!wp){ owner._nav=null; return direct; }
  const wx=wp.x-pos.x, wz=wp.z-pos.z, wd=Math.hypot(wx,wz)||1;
  return direct.set(wx/wd,0,wz/wd);
}

// 落点解碰撞: collide 推出后仍压进相邻建筑 (跃砸/召唤实证) 时螺旋找空位
function resolveActorPos(pos, radius, largeOnly=false) {
  if (!pointBlocked(pos.x, pos.z, radius, largeOnly)) return;
  const ox = pos.x, oz = pos.z;
  for (const r of [1.5, 3, 4.5, 6, 9]) for (let k = 0; k < 8; k++) {
    pos.x = ox + Math.cos(k * Math.PI / 4) * r;
    pos.z = oz + Math.sin(k * Math.PI / 4) * r;
    collide(pos, radius, largeOnly);
    if (!pointBlocked(pos.x, pos.z, radius, largeOnly)) return; }
  pos.x = ox; pos.z = oz; collide(pos, radius, largeOnly); }
function tangentStep(pos, dir, speed, dt, radius, largeOnly=false) {
  const free1 = !pointBlocked(pos.x - dir.z*speed*dt*2.2 + dir.x*1.2,
                              pos.z + dir.x*speed*dt*2.2 + dir.z*1.2, radius, largeOnly);
  const tx = free1 ? -dir.z : dir.z, tz = free1 ? dir.x : -dir.x;
  moveCollide(pos, tx*speed*dt*0.95, tz*speed*dt*0.95, radius, largeOnly);
}
function collide(pos, radius, largeOnly=false, feetY=0, headH) {
  if (!Number.isFinite(pos.x) || !Number.isFinite(pos.z)) return; // 毒坐标不进推出运算
  const lim = 84.2 - radius; // 边界按半径收: Boss 中心贴 83.5 时模型穿围墙
  if (!stage?.colliders) { pos.x = clamp(pos.x, -lim, lim); pos.z = clamp(pos.z, -lim, lim); return; }
  const head = headH ?? actorHead(radius, largeOnly);
  for (let pass = 0; pass < 3; pass++) { // 3 passes: 墙角重叠碰撞体推出干净
    const px0 = pos.x, pz0 = pos.z;
    pos.x = clamp(pos.x, -lim, lim); pos.z = clamp(pos.z, -lim, lim);
    for (const c of colliderCandidates(pos.x, pos.z, radius)) {
      if (c.bossOnly && !largeOnly) continue; if (largeOnly && !isLargeCollider(c)) continue;
      if (c.prop && !c.prop.visible) continue;
      if (c.y0 !== undefined && feetY + head < c.y0) continue; // 净空够高从下过(按身高, Boss 不穿屏/棚顶)
      if (c.h !== undefined && feetY > c.h - 0.05 && c.h <= 1.7) continue; // 站在低障碍/油桶/木箱顶上不被推开
      if (c.y0 === undefined && c.h !== undefined && c.h <= 1.6 &&
          feetY > 0.15 && feetY > c.h - 0.75) continue; // 跳跃攀爬低障碍顶(1.3箱/1.6桶): 此前脚高须>h-0.05, 顶点0.92永远够不着
      if (feetY > 0.02 && c.h !== undefined && feetY > c.h + 0.02) continue; // 跳过低障碍不被推开
      if (feetY <= 0.02 && c.h !== undefined && c.h <= 0.55) continue; // 膝盖高碎石/断板自动迈步, 不再顶住像空气墙
      if (c.r) { const dx = pos.x-c.x, dz = pos.z-c.z, min = c.r+radius;
        const d2 = dx*dx + dz*dz;
        if (d2 <= 1e-6) { pos.x = c.x + min; pos.z = c.z; } // 圆心重合也要推出(此前卡在柱心)
        else if (d2 < min*min) { const d = Math.sqrt(d2);
          pos.x = c.x + dx/d*min; pos.z = c.z + dz/d*min; } }
      else { // 旋转盒: 圆与 OBB 最近点推出, 拐角不空气墙/不穿模
        const dx = pos.x-c.x, dz = pos.z-c.z;
        colliderTrig(c);
        if (Math.abs(dx) > c._reach+radius*1.42 || Math.abs(dz) > c._reach+radius*1.42) continue;
        const cs = c._cs, sn = c._sn;
        const lx = dx*cs - dz*sn, lz = dx*sn + dz*cs;
        const qx = clamp(lx, -c.hw, c.hw), qz = clamp(lz, -c.hd, c.hd);
        let ox = lx-qx, oz = lz-qz; const d2 = ox*ox + oz*oz;
        if (d2 > 1e-8) { if (d2 < radius*radius) { const d = Math.sqrt(d2);
          const nlx = qx + ox/d*radius, nlz = qz + oz/d*radius;
          pos.x = c.x + nlx*cs + nlz*sn; pos.z = c.z - nlx*sn + nlz*cs; } }
        else { // 圆心在盒内: 沿最小穿透轴推出
          const px = c.hw+radius-Math.abs(lx), pz = c.hd+radius-Math.abs(lz);
          let nlx = lx, nlz = lz;
          if (px < pz) nlx = Math.sign(lx||1)*(c.hw+radius); else nlz = Math.sign(lz||1)*(c.hd+radius);
          pos.x = c.x + nlx*cs + nlz*sn; pos.z = c.z - nlx*sn + nlz*cs; } }
    }
    if (pos.x === px0 && pos.z === pz0) break; // 本 pass 无推出: 后续 pass 结果不变, 省全表扫描
  }
  pos.x = clamp(pos.x, -lim, lim); pos.z = clamp(pos.z, -lim, lim);
}
// 分步位移: 单步 <=0.35m 逐步解碰撞, 瞬时大位移(击退/抓取/抱摔/突进/低帧率翻滚)
// 不再整段跳过薄墙后靠终点最小轴推出到墙另一侧。
function moveCollide(pos, dx, dz, radius, largeOnly=false, feetY=0, headH) {
  if (!Number.isFinite(pos.x) || !Number.isFinite(pos.z)) return pos;
  if (!Number.isFinite(dx)) dx = 0; if (!Number.isFinite(dz)) dz = 0; // Infinity 位移此前 steps 无限循环挂死
  let dist = Math.hypot(dx, dz);
  if (dist > 250) { dx *= 250 / dist; dz *= 250 / dist; dist = 250; } // 合法上限=跨图拉拽对角~236, 毒大位移不挂死
  const steps = Math.max(1, Math.ceil(dist / 0.35));
  for (let i = 0; i < steps; i++) {
    pos.x += dx / steps; pos.z += dz / steps;
    collide(pos, radius, largeOnly, feetY, headH); }
  return pos;
}
// 低障碍支撑高度(可跳上 <=1.7m 的箱/石/沙袋/油桶顶), 无支撑返回 0
function supportHeight(x, z) {
  if (!stage?.colliders) return 0;
  let best = 0;
  for (const c of colliderCandidates(x, z, 0.7)) {
    if (c.bossOnly || c.h === undefined || c.h > 1.7 || c.h <= best) continue; // 油桶1.6/木箱1.3 顶可站
    if (c.y0 !== undefined && c.y0 > 0.2) continue; // 高空构件不是地面支撑
    if (c.prop && !c.prop.visible) continue; // 隐藏的爆炸物/弹药箱不再当支撑
    const dx = x-c.x, dz = z-c.z;
    if (c.r) { if (dx*dx+dz*dz < c.r*c.r*0.72) best = c.h; }
    else { colliderTrig(c);
      if (Math.abs(dx) > c._reach || Math.abs(dz) > c._reach) continue;
      if (Math.abs(dx*c._cs-dz*c._sn) < c.hw*0.92 &&
          Math.abs(dx*c._sn+dz*c._cs) < c.hd*0.92) best = c.h; }
  }
  return best;
}
function silenceWeatherAudio() { // 菜单/结算天气循环立即归零, 不等下一帧 updateWeather
  flashT = 0; lightningLight.intensity = 0; // 闪光不残留到菜单/结算
  if (!weatherAudio || !AC) return;
  for (const gn of [weatherAudio.rainGain.gain, weatherAudio.patterGain.gain, weatherAudio.windGain.gain]) {
    gn.cancelScheduledValues(AC.currentTime); gn.setValueAtTime(0, AC.currentTime); } }
function silenceAllAudio() { // 回标题/离开联机: 循环+音乐+已排声部/采样全停, 不带进菜单
  getAudio().setPaused(false); silenceWeatherAudio();
  getAudio().stopAmbience(0.6); getAudio().stopMusic(0.8);
  getAudio().stopAllVoices(0.08); if (bossAudio) bossAudio.stopAll(); }
function clearPlayerStatus() { // 结算/进关: 玩家状态不残留到结果屏/下一关/重开
  // 此前减速/持续伤害/爪痕/翻滚/竖直速度/连击窗口全不清: 通关进下一关、
  // 死亡重开、暂停重开都带减速+DoT 掉血进关 (combo 本体保留给结算显示,
  // 进关时 buildStage 另清 combo=0)。
  G.comboT = 0; G.fxSlowT = 0; G.fxSlowMul = 1; G.fxDotT = 0; G.fxDotDps = 0;
  G._clawMarkT = 0; G.rollT = 0; G.rollCD = 0; G.vy = 0; G.hurtT = 0;
  G.fireCD = 0; G.sprintAmt = 0; G.strafeAmt = 0;
  _escT = 0; _stuckT = 0; _stuckAnchor = null; } // 脱困轻推不残留到结算/标题/下一关出生点(此前出生被旧方向推走并吞输入)
function clearSkillFx() { // 结算/切关: 技能预警/红圈/投射物/裂地不残留到结果屏或下一关
  if (bossState) bossState.weakT = 0; // 弱点暴露中玩家死亡: 核心发光不残留结果屏/标题背景
  if (boss?.parts?.weakCore) boss.parts.weakCore.visible = false;
  if (bossState?.melee) { scene.remove(bossState.melee.mesh, bossState.melee.edge);
    bossState.melee = null; }
  if (bossState) bossState.cast = null;
  clearPounceTel();
  for (const z of [...zones]) releaseZone(z); zones.length = 0;
  for (const p of [...projectiles]) releaseProjectile(p); projectiles.length = 0;
  for (const c of meleeCracks) releaseCrack(c); meleeCracks.length = 0;
  for (const mn of minions) if (mn._slowRing) mn._slowRing.visible = false;
  if (_bossSlowRing) _bossSlowRing.visible = false; // 减速圈不残留结果屏
  for (const d of drops) { scene.remove(d.mesh); disposeObject(d.mesh); }
  drops = []; // 掉落包不残留标题画面(暂停退标题/联机离开此前冻结在菜单背景)
  for (const d of MP.guestDrops) { scene.remove(d); disposeObject(d); }
  MP.guestDrops = [];
  // 瞬态特效同清: 此前结算/退标题/联机离开后火花/爆炸rig/曳光/弹壳残留
  // 菜单背景继续飘 (fxDetail 只在 buildStage 清, 曳光/弹壳从不清)
  fxDetail?.clear();
  for (const d of _dnPool) { d.active = false; d.el.style.display = 'none'; } // 伤害数字不残留结算/菜单/下一关(面板冻结后更须清)
  for (const tr of tracers) { tr.life = 0; tr.mesh.visible = false; }
  for (const sh of shells) { sh.life = 0; sh.mesh.visible = false; }
  for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i];
    scene.remove(p.mesh); p.mesh.geometry.dispose(); p.mesh.material.dispose(); }
  particles.length = 0;
  for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i];
    scene.remove(f.mesh); f.mesh.geometry.dispose(); f.mesh.material.dispose(); }
  fx.length = 0;
  flashLight.intensity = 0; muzzleLight.intensity = 0; muzzleT = 0;
  muzzleFlash.visible = false; }
function endStage(win) {
  if (G.state !== 'fight') return;
  const pendingAtEntry = Array.isArray(G._achPending) ? [...G._achPending] : []; // 本局待报快照: 结算过程 applyLang/updateHUD 新锁的 rich 不冒充本局成就串到下一局
  G.stage = clampStageVal(G.stage, progressStage()); // 毒关卡结算不写小数成就/解锁
  G.state = 'result'; resetInputs(); clearHurtFx();
  clearWeaponTransients(); // ADS/切枪/换弹/排队意图不残留结果屏
  moveSpeed = 0;
  clearSkillFx(); clearPlayerStatus();
  for (const d of drops) { scene.remove(d.mesh); disposeObject(d.mesh); }
  drops = []; // 掉落包不残留结果屏
  for (const d of MP.guestDrops) { scene.remove(d); disposeObject(d); }
  MP.guestDrops = [];
  G._resultBuy = null; // 本次结算页购买增量重新累计
  silenceWeatherAudio();
  MP.downed = false; MP.remoteDowned = false; MP.reviveT = 0; MP.downT = 0;
  MP.uiPause = false; // uiPause 期结算不清残留: 下一关输入被 inputBlocked 冻结
  if (coopHost()) { MP.endSeq = (MP.endSeq || 0) + 1;
    MP.net.send({ t:'end', stage:G.stage, win:!!win, seq:MP.endSeq }); }
  // 结算走可靠通道: 快照是不可靠通道, 客机漏收 dead 快照会永远不结算
  ensureAudio(); getAudio().stopAmbience(1.0);
  // 结算清战斗残留声: 延迟碎石/枪械机械/Boss 近战层/小弟/心跳不得在结果屏响
  // (Boss 死亡吼在 deathT 2.8s 演出期已播完, 只留胜利/死亡音乐)
  for (const bus of ['sfx', 'bossAttack', 'boss', 'bossVoice'])
    getAudio().stopVoicesByBus(bus, 0.12);
  if (bossAudio) bossAudio.stopAll();
  if (win) getAudio().setMusicState('victory'); else getAudio().setMusicState('death');
  G._newAch = null; G._newAchList = []; G._resultEarned = 0; // 上一局成就行不残留到本局结算
  if (win) { const goldBefore = dispGold(G.gold);
    G.gold = goldBefore + ngGold(stageDef().gold + 300); // Boss金币+通关300(新周目金币词缀)
    G._resultEarned = dispGold(G.gold) - goldBefore; // 奖励行=实际入账: 贴金币上限时不报超发数
    // 客机通关不计 bossKills: 否则靠联机重复刷关凑满7次会绕过第七关
    // ngReady 的客机守卫、回单机误开新周目; 成就按关锁定记自己档。
    const guestProg = coopGuest() || !!window.__coop?.mp?.guestSession;
    if (!guestProg) G.bossKills++;
    if (grantAch('stage' + G.stage, true)) G._newAchList.push('stage' + G.stage);
    // 通关金币跨 1000 同样锁 rich(此前只 updateHUD 锁, 结算后花掉就永久错过);
    // 与关卡成就同局双新时结算行都显示(此前只报关卡成就, rich 静默锁定)
    if (finNum(G.gold) >= 1000 && grantAch('rich', true)) G._newAchList.push('rich');
    G._newAch = G._newAchList[0] || null;
    if (!guestProg) save.unlockedStage = Math.max(progressStage(), Math.min(7, G.stage + 1));
    else if (G.stage === ownUnlockedNorm()) { // 客机通关自己当前关才解锁下一关并同步 ownUnlocked
      save.unlockedStage = Math.max(progressStage(), Math.min(7, G.stage + 1));
      if (window.__coop?.mp) window.__coop.mp.ownUnlocked = save.unlockedStage; }
    if (G.stage === 7 && !guestProg) { save.ngReady = true; save.ngConsumed = false; } } // 通关第七关可开启新周目(客机不改自己存档)
  else if (G.snapshot) { // 死亡回弹到挑战前:血量/护甲/各枪弹药全恢复,金币按现有规则保留
    G.hp = clamp(lifeNum(G.snapshot.hp, 300), 1, 300); // 毒快照回弹钳制, 与落盘同口径
    G.armor = clamp(lifeNum(G.snapshot.armor, 100), 0, 100);
    G.mag = [...G.snapshot.mag]; G.reserve = [...G.snapshot.reserve];
    G.restoreSnapshot = true; }
  // 本局待报成就统一进结算行(胜/负都报): 此前死亡结算只报关卡/rich,
  // combo50/首杀 toast 被 urgent 横幅或结算清屏吞掉后无处可见
  G._newAchList = [...new Set([...G._newAchList, ...pendingAtEntry])].filter(id =>
    Object.prototype.hasOwnProperty.call(ACH_NAMES, id));
  G._achPending = []; G._newAch = G._newAchList[0] || null;
  G.lastWin = win;
  persist(); loadSaveData(); // 经迁移/钳制回读, 不裸 JSON.parse 绕过规范化
  G.gold = dispGold(save.score); // 大数金币结算显示与存档/继续标注一致
  $('btn-next').classList.toggle('hidden', !(win && G.stage < 7));
  $('btn-ngplus')?.classList.toggle('hidden', !(win && G.stage === 7 && !coopGuest() && !window.__coop?.mp?.guestSession));
  applyLang(); G._achPending = []; renderResult(); // applyLang 内 updateHUD 补锁的成就已在图鉴/存档, 不留待报串下一局
  show('result'); updateBest();
}
function renderResult() { // 结算行与实际到账/最高连击一致; 切语言即时刷新数字不变
  if (G.state !== 'result') return;
  const win = !!G.lastWin;
  $('result-title').textContent = win ? stageDef().win[lang] : t('lose');
  $('result-text').textContent = (win ? t('winText') : t('loseText')) +
    (win ? (lang === 'zh' ? ` 通关奖励 +${dispInt(G._resultEarned)} ·`
                          : ` Clear bonus +${dispInt(G._resultEarned)} ·`) : ' ') +
    ` ${t('gold')} ${dispGold(G.gold)} · ` +
    (lang === 'zh' ? `最高连击 ${dispInt(G.maxCombo)}` : `Best combo ${dispInt(G.maxCombo)}`) +
    (() => { const ids = [...new Set(Array.isArray(G._newAchList) &&
        G._newAchList.length ? G._newAchList : G._newAch ? [G._newAch] : [])]
        .filter(id => Object.prototype.hasOwnProperty.call(ACH_NAMES, id));
      // 毒成就行(未知/重复 id)此前切语言 renderResult 抛错整行不刷新
      return ids.length
        ? (lang==='zh' ? ' · 🏆 成就达成：' : ' · 🏆 Achievement: ') +
          ids.map(id => ACH_NAMES[id][lang==='zh' ? 0 : 1]).join(' · ')
        : ''; })();
}

// ---------------- input ----------------
const keys = {}; let firing = false, joyVec = { x:0, y:0 };
const KB_DEFAULTS = { forward:'KeyW', back:'KeyS', left:'KeyA', right:'KeyD',
  reload:'KeyR', aim:'KeyQ', roll:'KeyE', jump:'Space' };
// 保留键不可绑: Escape/KeyP 暂停, 数字/小键盘切枪, 方向键硬编码移动,
// Shift 硬编码冲刺, Tab/Alt/Meta/CapsLock/Enter 切焦点或触发聚焦按钮:
// 绑上会双触发(前进+跳)或失焦, 此前 ArrowUp/ShiftLeft/Tab 可绑
const kbReserved = code => code === 'Escape' || code === 'KeyP' ||
  /^Digit\d$/.test(code) || /^Numpad\d$/.test(code) ||
  code.startsWith('Arrow') || code === 'ShiftLeft' || code === 'ShiftRight' ||
  code === 'Tab' || code === 'AltLeft' || code === 'AltRight' ||
  code === 'MetaLeft' || code === 'MetaRight' || code === 'CapsLock' ||
  code === 'Enter' || code === 'NumpadEnter';
const kbValid = code => typeof code === 'string' &&
  /^[A-Za-z][A-Za-z0-9]{0,19}$/.test(code) && !kbReserved(code);
const KEYBINDS = { ...KB_DEFAULTS };
try { const _kb = JSON.parse(lsGet('tyrant_mf_keybinds') || '{}');
  if (_kb && typeof _kb === 'object' && !Array.isArray(_kb)) {
    const used = new Set(), pending = [];
    for (const k of Object.keys(KB_DEFAULTS)) // 合法且不重复的存档键位先占位
      if (kbValid(_kb[k]) && !used.has(_kb[k])) { KEYBINDS[k] = _kb[k]; used.add(_kb[k]); }
      else pending.push(k);
    for (const k of pending) { // 其余回默认, 默认被占则取第一个空闲键, 永不双绑
      const pool = [KB_DEFAULTS[k], 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL'];
      KEYBINDS[k] = pool.find(c => !used.has(c)) || KB_DEFAULTS[k];
      used.add(KEYBINDS[k]); } }
} catch {}
lsSet('tyrant_mf_keybinds', JSON.stringify(KEYBINDS)); // 毒键位归一落盘, 显示/生效/磁盘一致
joyVec = { x:0, y:0 };
// 联机独立暂停(设置开着世界继续)/联机面板打开时, 战斗输入全门控:
// 此前 G.state 仍为 fight, 在设置里按 WASD/Q/开火/陀螺仪照样动角色。
// 加载屏同理: 建关期 G.state 仍为 fight(客机跟随房主重开/切关), 此前键盘/
// 陀螺仪/触屏全泄漏进半成品关卡(能移动切枪转视角)。布局编辑态残留进战斗
// (联机 teardown 清 uiPause 时布局编辑仍开)时按钮只拖不触发, 但键鼠/画布/
// 陀螺仪此前照样泄漏, 一并门控。
const inputBlocked = () => !!(window.__coop?.mp?.uiPause ||
  window.__layoutEdit || curScreen === 'loading' ||
  document.getElementById('mp')?.style.display === 'flex');
const isFormField = e => { const t = e.target;
  return !!t && (t.isContentEditable || t.tagName === 'TEXTAREA' ||
    (t.tagName === 'INPUT' && !['range','checkbox','radio','file','button'].includes(t.type))); };
addEventListener('keydown', e => {
  if (isFormField(e)) { // 邀请码框打字不触发战斗输入, Escape 只退焦不暂停/恢复
    if (e.code === 'Escape') e.target.blur?.(); return; }
  keys[e.code] = true;
  if (typeof kbWaiting !== 'undefined' && kbWaiting) return; // 改绑捕获中: 只绑键, Escape/KeyP 不误恢复/暂停
  if (e.repeat) return; // 按住不重复触发瞄准切换/翻滚/换枪
  if (e.code === 'Escape' || e.code === 'KeyP') { // 按当前屏返回来源页, 不跳战斗
    if (document.getElementById('mp')?.style.display === 'flex') { // 联机面板 z70 在引导层 z50 之上: 先关最上层, 不关看不见的引导
      MP.panel?.close();
      if (!MP.net?.connected && !MP.grace) coopLeave(); // 与面板关闭钮同口径
      return; }
    if (!$('fs-guide').classList.contains('hidden')) { // 引导层: 只关引导, 不恢复战斗
      $('fs-guide').classList.add('hidden'); return; }
    if (curScreen === 'loading') return; // 加载中不揭屏/不误恢复半成品关卡
    if (curScreen === 'diff') { show('menu'); return; }
    if (curScreen === 'intro') { refreshDiffMode(); show('diff'); return; }
    if (window.__layoutEdit) { window.__endLayoutEdit?.(); show('pause'); return; } // 布局编辑中 Esc 先退编辑, 不带编辑态恢复战斗
    if (curScreen === 'shop') { stopPreview(); show(shopReturn); return; }
    if (curScreen === 'codex') { show(codexReturn); return; }
    if (curScreen === 'char') { charPreview?.stop?.(); show('menu'); return; }
    if (G.state === 'fight') { if (MP.uiPause) resumeGame(); else pauseGame(); return; }
    if (G.state === 'pause') { resumeGame(); return; } }
  if (G.state === 'fight' && !inputBlocked()) {
    if (e.code.startsWith('Arrow')) e.preventDefault(); // 方向键移动不滚屏
    if (e.code.startsWith('Digit') || e.code.startsWith('Numpad')) {
      const i = +e.code.slice(-1)-1; if (i>=0 && i<5) switchWeapon(i); } // 小键盘同数字行切枪(保留键口径一致)
    if (e.code === KEYBINDS.reload) startReload();
    if (e.code === KEYBINDS.aim) toggleAds();
    if (e.code === KEYBINDS.roll) doRoll();
    if (e.code === KEYBINDS.jump) { jump(); e.preventDefault(); }
  }
});
addEventListener('keyup', e => keys[e.code] = false);
// 开火来源隔离: 鼠标左键与开火按钮各自登记, 一方松开不误停另一方;
// 半自动武器开火后 firing=false 为闩锁, 来源仍登记故按住不连发, 松开重按才再打。
const fireSrcs = new Set();
function setFire(src, on) { if (on && MP.downed) return; // 倒地期点按不登记不排缓冲: 此前救援后 250ms 内自动打出排队一枪, 按住救援即开火
  if (on) { fireSrcs.add(src); firing = true;
    G.fireBufferUntil = performance.now() + 250; } // 开火输入缓冲: cd/拉栓/换弹尾段点按不吞
  else { fireSrcs.delete(src); if (!fireSrcs.size) firing = false; } }
const btnResets = [];
let joyResetFn = null;
function resetInputs() { // 切后台/失焦/暂停/结算/进关: 全清防卡键(开火/摇杆/拖视角/键盘)
  for (const k of Object.keys(keys)) keys[k] = false;
  fireSrcs.clear(); firing = false; lookPtrs.clear(); dragLook = null;
  G.fireBufferUntil = 0; G.adsQueued = false;
  G.jumpBufferUntil = 0; G.rollBufferUntil = 0;
  joyVec = { x:0, y:0 }; joyResetFn?.();
  for (const r of btnResets) r(); }
// 视角拖拽多指交接: 所有候选指登记坐标, 最新指主导; 主导指抬起/取消时
// 回退到仍按着的上一指(此前单 dragLook 抬起即失效, 另一指按着也滑不动)
const lookPtrs = new Map(); let dragLook = null;
function lookAdd(id, x, y, src) { if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  lookPtrs.set(id, { x, y, src }); dragLook = { id, x, y, src }; }
function lookEnd(id) { if (!lookPtrs.delete(id)) return;
  if (dragLook?.id === id) { const last = [...lookPtrs].pop();
    dragLook = last ? { id:last[0], ...last[1] } : null; } }
renderer.domElement.addEventListener('pointerdown', e => {
  if (G.state !== 'fight' || inputBlocked()) return; e.preventDefault();
  if (e.pointerType === 'mouse' && e.button === 0) setFire('mouse', true);
  if (e.pointerType === 'mouse' && e.button === 2) toggleAds();
  lookAdd(e.pointerId, e.clientX, e.clientY, 'canvas'); });
addEventListener('pointerup', e => { if (e.pointerType === 'mouse' && e.button === 0) setFire('mouse', false);
  // 鼠标同 pointerId 多键: 松右键(ADS)/中键不得杀掉左键仍按着的视角拖拽,
  // 全部按键松开(buttons=0)才结束; 触摸/笔抬起即结束
  if (e.pointerType !== 'mouse' || !e.buttons) lookEnd(e.pointerId); });
// pointercancel(系统手势/通知/边缘滑动打断)必须清拖拽登记: 否则旧 id 占位,
// 下一指建不了新拖拽, 视角滑动永久失效(真机: 一瞄准就滑不动)
addEventListener('pointercancel', e => { if (e.pointerType === 'mouse') setFire('mouse', false);
  lookEnd(e.pointerId); });
addEventListener('lostpointercapture', e => lookEnd(e.pointerId));
addEventListener('pointermove', e => {
  // 鼠标在窗外松开后移回: buttons=0 说明已松开, 停火清拖防无按键转视角/卡开火
  if (e.pointerType === 'mouse' && e.buttons === 0) {
    setFire('mouse', false); lookEnd(e.pointerId); return; }
  const p = lookPtrs.get(e.pointerId);
  if (!p || !Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) return;
  const active = dragLook?.id === e.pointerId;
  p.x = e.clientX; p.y = e.clientY; // 非主导指也更新坐标, 交接时不跳变
  if (!active) return;
  if (G.state !== 'fight' || inputBlocked()) {
    dragLook.x = e.clientX; dragLook.y = e.clientY; return; } // 面板/暂停期滑动不积攒, 关闭不跳变
  // 画布触摸拖视角只认右半屏(避摇杆区); 开火/瞄准按钮起拖不限区:
  // 自定义布局把按钮挪到左侧后此前按住起滑永远转不了视角
  if (e.pointerType !== 'mouse' && dragLook.src === 'canvas' &&
      e.clientX < innerWidth*0.4) {
    dragLook.x = e.clientX; dragLook.y = e.clientY; return; } // 跨区更新坐标防视角跳变
  if (e.pointerType !== 'mouse' && dragLook.src === 'canvas' &&
      dragLook.x < innerWidth*0.4) { // 左区滑入右区首帧只算越界部分, 区内行程不整段跳视角
    dragLook.x = innerWidth*0.4; dragLook.y = e.clientY; }
  const rawSens = (typeof SET !== 'undefined' ? SET.sens : sens);
  const ts = Number.isFinite(rawSens) ? clamp(rawSens, .3, 3) : 1; // 灵敏度实时生效+毒值钳制
  G.yaw -= (e.clientX - dragLook.x) * 0.0032 * ts;
  G.yaw = Math.atan2(Math.sin(G.yaw), Math.cos(G.yaw)); // 长时间转视角不累积浮点误差
  G.pitch = clamp(G.pitch - (e.clientY - dragLook.y) * 0.0032 * ts, -1.02, 1.15);
  dragLook.x = e.clientX; dragLook.y = e.clientY; });
addEventListener('contextmenu', e => e.preventDefault());
function toggleAds() { if (MP.downed) return; healWeaponState();
  if (G.switchT > 0 || G.reloadT > 0) { G.adsQueued = !G.adsQueued; return; } // 排队, 动作完自动进/出 ADS
  G.ads = !G.ads; $('btn-aim').classList.toggle('on', G.ads);
  $('scope').style.display = (G.ads && G.weapon === 2) ? 'block' : 'none'; }
function grounded() { const sup = supportHeight(G.pos.x, G.pos.z);
  const floorY = 1.72 + (sup > 0 && (sup <= 0.55 || G.pos.y - 1.72 > sup - 0.75) ? sup : 0);
  return G.pos.y <= floorY + 0.02; } // 与帧内落地判定同口径(含站低障碍)
function jump() { if (MP.downed || G.state !== 'fight' || inputBlocked()) return;
  // 此前只看 |vy|<0.01: 跳跃顶点 vy 过零时按跳可二段跳; 改真接地判定
  if (grounded() && G.vy <= 0.01) { G.jumpBufferUntil = 0; G.vy = 5.2;
    ensureAudio(); getAudio().playerJump(); }
  else G.jumpBufferUntil = G.time + 0.25; } // 落地前点按缓冲(游戏时间), 不吞
function doRoll() { if (MP.downed || G.state !== 'fight' || inputBlocked()) return;
  if (G.rollCD > 0 || G.stamina < 25) {
    G.rollBufferUntil = G.time + 0.25; return; } // 冷却尾段点按缓冲(游戏时间)
  G.rollBufferUntil = 0;
  G.stamina -= 25; G.rollT = 0.45; G.rollCD = 1.6; beep(220, 90, 0.25, 'triangle', 0.08); }
// joystick (多指交接同视角拖拽: 主指抬起, 仍按着的第二指接管)
const joy = $('joy'), knob = $('joyknob'); let joyId = null;
const joyPtrs = new Map();
joy.addEventListener('pointerdown', e => { e.preventDefault();
  if (window.__layoutEdit || G.state !== 'fight' || inputBlocked() || MP.downed) return; // 倒地期推摇杆不登记: 此前按住救援即自动移动
  if (!Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) return;
  joyPtrs.set(e.pointerId, { x:e.clientX, y:e.clientY });
  try { joy.setPointerCapture(e.pointerId); } catch {}
  if (joyId === null) { joyId = e.pointerId; moveJoy(e); } });
joy.addEventListener('pointermove', e => { const p = joyPtrs.get(e.pointerId);
  if (!p) return; e.preventDefault();
  if (Number.isFinite(e.clientX) && Number.isFinite(e.clientY)) {
    p.x = e.clientX; p.y = e.clientY; }
  if (e.pointerId === joyId) moveJoy(e); });
const endJoy = e => { if (!joyPtrs.delete(e.pointerId)) return;
  if (e.pointerId !== joyId) return;
  const next = [...joyPtrs].pop();
  if (next) { joyId = next[0];
    moveJoy({ clientX:next[1].x, clientY:next[1].y }); } // 第二指接管不回中
  else { joyId = null; joyVec = {x:0,y:0};
    knob.style.transform = 'translate(-50%,-50%)'; } };
joy.addEventListener('pointerup', endJoy); joy.addEventListener('pointercancel', endJoy);
joy.addEventListener('lostpointercapture', endJoy); // 捕获丢失不卡摇杆
joyResetFn = () => { joyId = null; joyPtrs.clear();
  knob.style.transform = 'translate(-50%,-50%)'; };
function moveJoy(e) { if (!Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) return;
  const r = joy.getBoundingClientRect();
  if (!(r.width > 0) || !(r.height > 0)) return; // 摇杆隐藏/零尺寸时除零把 joyVec 毒成 NaN
  let dx = (e.clientX - (r.left+r.width/2)) / (r.width/2), dy = (e.clientY - (r.top+r.height/2)) / (r.height/2);
  let m = Math.hypot(dx, dy); if (m > 1) { dx/=m; dy/=m; m=1; } if (m<0.12){dx=0;dy=0;} else { const k=(m-0.12)/0.88/m; dx*=k; dy*=k; } // 死区防漂移
  joyVec = { x:dx, y:dy };
  knob.style.transform = `translate(calc(-50% + ${dx*36}px), calc(-50% + ${dy*36}px))`; }
const bindBtn = (id, down, up, lookDrag = false) => { const el = $(id);
  const activePtrs=new Set();
  el.addEventListener('pointerdown', e => { e.preventDefault();
    if (window.__layoutEdit || G.state !== 'fight' || inputBlocked()) return; // 布局拖动/非战斗/联机暂停不触发
    if (activePtrs.has(e.pointerId)) return; activePtrs.add(e.pointerId);
    try { el.setPointerCapture(e.pointerId); } catch {}
    el.classList.add('on'); if (activePtrs.size===1) down();
    // 开火/瞄准按钮上起滑也能转视角(点开镜不抬手直接滑/按住开火滑枪):
    // 此前 dragLook 只在画布 pointerdown 启动, 按钮捕获手指后滑动全被吞
    if (lookDrag) lookAdd(e.pointerId, e.clientX, e.clientY, 'btn'); });
  const end = e => { if (!activePtrs.has(e.pointerId)) return; // up 后紧跟的 lostcapture 不重复触发
    e.preventDefault?.(); activePtrs.delete(e.pointerId);
    lookEnd(e.pointerId);
    if (activePtrs.size) return; // 还有手指按着: 不停火/不熄高亮
    el.classList.remove('on'); up?.();
    if (id === 'btn-aim') el.classList.toggle('on', G.ads); }; // 瞄准高亮跟随ADS状态
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', end); // 此前不删 activePtrs: 残留 id 使按钮永久失效
  btnResets.push(() => { if (!activePtrs.size) return; activePtrs.clear();
    el.classList.remove('on'); up?.();
    if (id === 'btn-aim') el.classList.toggle('on', G.ads); }); };
bindBtn('btn-fire', () => setFire('btn', true), () => setFire('btn', false), true);
bindBtn('btn-aim', () => toggleAds(), null, true);
bindBtn('btn-roll', () => doRoll());
bindBtn('btn-jump', () => jump());
bindBtn('btn-reload', () => startReload());
bindBtn('btn-weapon', () => { // 连按以排队落点为基准递增: 此前恒以当前目标枪算,
  // 切枪动画中连按多次只排同一把, 落点不是最后一次意图
  let n = (G.switchT > 0 && G.switchQueued >= 0) ? G.switchQueued : G.weapon;
  const base = n;
  do { n = (n+1)%5; } while (!weaponUnlocked(n) && n !== base);
  switchWeapon(n); });
bindBtn('btn-pause', () => pauseGame());

// ---------------- fullscreen ----------------
const IS_STANDALONE = navigator.standalone === true ||
  matchMedia('(display-mode: fullscreen)').matches ||
  matchMedia('(display-mode: standalone)').matches;
async function goFullscreen() {
  if (IS_STANDALONE || document.fullscreenElement) { resize(); return; } // 已全屏
  const isIPhone = /iPhone|iPod/.test(navigator.userAgent); // iPhone Safari 无元素全屏
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (isIPhone || !req) { $('fs-guide').classList.remove('hidden'); return; }
  try { await req.call(el, { navigationUI:'hide' }); } // iPad Safari/安卓/桌面真全屏
  catch { try { await req.call(el); } catch {
    $('fs-guide').classList.remove('hidden'); return; } }
  try { await screen.orientation?.lock?.('landscape'); } catch {}
  [60, 300].forEach(ms => setTimeout(resize, ms));
}
if (IS_STANDALONE) { // 主屏幕打开已全屏, 隐藏全屏按钮免误导
  $('btn-fullscreen').style.display = 'none';
  $('btn-fullscreen-pause').style.display = 'none'; }
$('btn-fullscreen').addEventListener('click', goFullscreen);
$('btn-fullscreen-pause').addEventListener('click', goFullscreen);
$('btn-fs-guide-ok').addEventListener('click', () => $('fs-guide').classList.add('hidden'));
addEventListener('fullscreenchange', () => [60,300].forEach(ms=>setTimeout(resize,ms)));
addEventListener('webkitfullscreenchange', () => [60,300].forEach(ms=>setTimeout(resize,ms)));
addEventListener('orientationchange', () => setTimeout(resize, 120));

// ---------------- menus ----------------
function pauseGame() { if (G.state !== 'fight') return; settingsFromMenu = false; renderPauseInfoSoon();
  muzzleFlash.visible = false; muzzleLight.intensity = 0; // 枪口焰/光不冻结残留在暂停屏下
  gyroReset(); // 暂停期转动手机不积攒基准差, 恢复首事件不跳视角
  moveSpeed = 0; // 暂停不清残留移速曾让低头腿/队友步态在暂停中继续走
  $('btn-resume').textContent = t('resume'); // 防菜单设置「返回」标签滞留到真暂停
  $('btn-restart').style.display = ''; $('btn-quit').style.display = '';
  resetInputs();
  if (coopOn() || MP.grace?.role === 'host') { MP.uiPause = true; MP.reviveT = 0; // 救援进度开面板清零: 世界继续, 冻结保留恢复可秒救
    show('pause'); persist(); return; } // 联机/重连宽限暂停独立，不冻结队友/不挡重连恢复
  G.state = 'pause'; G._pauseAt = performance.now(); show('pause'); persist();
  getAudio().setPaused(true); } // 暂停挂起音频(独立意图, 点按/切后台回前台不误恢复)+自动存档; 单机暂停射速CD同冻结(真实时间戳恢复时平移,联机uiPause世界继续不平移)
function resumeGame() { if (MP.grace?.role === 'guest') return; // 客机断线冻结等新码, Escape/恢复不得解冻成单机局
  gyroReset(); // 恢复首个传感器事件只建基准, 不按暂停期姿态差跳变
  if (settingsFromMenu) { settingsFromMenu = false;
    $('btn-resume').textContent = t('resume'); G.state = 'menu'; show('menu'); return; }
  if (MP.uiPause) { MP.uiPause = false; show(null); ensureAudio(); return; }
  if (G.state !== 'pause') return; G.state = 'fight'; show(null);
  if (Number.isFinite(G._pauseAt)) { const shift = performance.now() - G._pauseAt;
    if (shift > 0) { if (G.nextShotAt > 0) G.nextShotAt += shift;
      if (G.lastFireAt > 0) G.lastFireAt += shift; } G._pauseAt = null; }
  getAudio().setPaused(false); ensureAudio(); } // 恢复音频上下文
$('btn-start').addEventListener('click', () => { loadSaveData(); diffMode = null; refreshDiffMode(); show('diff'); });
$('btn-coop').addEventListener('click', () => coopOpenPanel());
$('btn-settings-menu').addEventListener('click', () => { settingsFromMenu = true; G.state = 'pause'; show('pause');
  $('btn-resume').textContent = t('back');
  $('btn-restart').style.display = 'none'; $('btn-quit').style.display = 'none'; }); // 菜单设置无本关可重开/退出
$('btn-diff-back').addEventListener('click', () => show('menu'));
document.querySelectorAll('[data-diff]').forEach(b => b.addEventListener('click', () => {
  if (diffMode !== 'restart') return; // 继续游戏不能选难度，用存档难度
  restartDiff = +b.dataset.diff; refreshDiffMode(); })); // 未确认重开不改 G.diff: 返回后菜单 persist 会把未确认难度写进存档, 继续锁定漂移
$('btn-mode-continue')?.addEventListener('click', () => refreshDiffMode('continue'));
$('btn-mode-restart')?.addEventListener('click', () => refreshDiffMode('restart'));
function restoreFromSave() { if (window.__coop?.mp) window.__coop.mp.guestSession = false; loadSaveData();
  G._resultBuy = null;
  G.stage = progressStage(); G.freshRun = false;
  G.mag = [...save.ammo]; G.reserve = [...save.reserve];
  G.gold = dispGold(save.score); G.bossKills = Math.min(9999, dispInt(save.bossKills));
  G.runT = dispInt(save.runT); G.armor = clamp(save.armor ?? 100, 0, 100);
  G.hp = clamp(save.hp ?? 300, 0, 300); // 导入/读档 hp 立即生效, 不被随后 persist 写回旧值
  G.combo = 0; G.comboT = 0; G.maxCombo = 0; G._achPending = []; // 导入/读档换档: 上一档待报成就不得串进新档结算行
  G.snapshot = null; G.restoreSnapshot = false; G.lastWin = false;
  diffMode = null; // 导入/读档后回继续模式判定, 不滞留导入前的重新开始模式
  G.diff = normDiff(save.diff);
  G.weapon = Math.min(saveCycle() > 0 || progressStage() >= 5 ? 4
    : progressStage() >= 4 ? 3 : 2, Math.max(0, Math.floor(finNum(save.weapon))));
  document.querySelectorAll('[data-diff]').forEach(x =>
    x.classList.toggle('on', +x.dataset.diff === G.diff));
  applyLang(); }
$('btn-to-intro').addEventListener('click', () => { // 选难度页确认：继续用存档难度 / 重新开始用所选难度
  if (diffMode === 'continue' && hasSaveProgress()) { restoreFromSave(); show('intro'); return; }
  if (hasSaveProgress() && !confirm(t('restartConfirm'))) return;
  if (window.__coop?.mp) window.__coop.mp.guestSession = false; // 单机重新开始: 回自己战役
  const keepAch = normAch(save.ach); // 成就保留(确认文案只清进度/金币/强化/子弹)
  assignSave({ ammo: WEAPONS.map(w=>w.mag), reserve:[...INIT_RESERVE], armor:100,
    score:0, bossKills:0, runT:0, unlockedStage:1, stage:1, upg:null,
    ach:keepAch, cycle:0, ngReady:false, ngConsumed:false });
  G.stage = 1; G.freshRun = true; G.gold = 0; G.bossKills = 0; G.runT = 0;
  G.hp = 300; G.armor = 100; G.weapon = 0; G.combo = 0; G.diff = normDiff(restartDiff);
  G.snapshot = null; G.restoreSnapshot = false; G.lastWin = false; G._resultBuy = null;
  G.mag = WEAPONS.map(w=>w.mag); G.reserve = [...INIT_RESERVE]; // 子弹重置
  persist(); applyLang(); show('intro'); });
$('btn-intro-back').addEventListener('click', () => { refreshDiffMode(); show('diff'); });
$('btn-fight').addEventListener('click', () => buildStage());
$('btn-resume').addEventListener('click', () => {
  // 菜单设置「返回」: 不得先清 settingsFromMenu 再 resumeGame, 否则
  // bossState 残留时从菜单设置直接跳进战斗; resumeGame 内部分支处理返回菜单
  if (settingsFromMenu || MP.uiPause) { resumeGame(); return; }
  $('btn-resume').textContent = t('resume');
  if (bossState && G.state === 'pause') resumeGame(); else { G.state='menu'; show('menu'); } });
$('btn-restart').addEventListener('click', () => { if (settingsFromMenu) return; MP.uiPause = false;
  getAudio().setPaused(false); // 暂停重开出口清暂停意图, 否则新局全程无声
  if (coopGuest() || MP.guestSession) { coopHint(coopT('等房主重开','Wait for the host to restart')); show(null); return; }
  G.freshRun = false;
  if (G.snapshot) { G.hp = clamp(lifeNum(G.snapshot.hp, 300), 1, 300);
    G.armor = clamp(lifeNum(G.snapshot.armor, 100), 0, 100);
    G.mag = [...G.snapshot.mag]; G.reserve = [...G.snapshot.reserve];
    G.restoreSnapshot = true; }
  if (coopHost()) coopStartHost(G.stage, G.diff); else buildStage(); });
$('btn-quit').addEventListener('click', () => { if (coopOn()) { coopLeave(); return; } settingsFromMenu = false; $('btn-resume').textContent = t('resume'); clearSkillFx(); clearPlayerStatus(); clearHurtFx(); clearWeaponTransients(); G.state='menu'; show('menu'); persist(); silenceAllAudio(); });
function startNewGamePlus() { // 开启新周目: 保留金币/强化/武器/弹药/难度, 回第一关顺序打
  if (coopGuest() || MP.guestSession) { coopHint(coopT('联机周目以房主为准','Co-op cycle follows the host')); return; }
  loadSaveData();
  const resultWin7 = G.lastWin === true && G.stage === 7 && G.state === 'result';
  if (!ngReady() && !resultWin7) return; // 中途/非第七关通关不能误开新周目跳关
  G.lastWin = false;
  save.cycle = Math.min(99, saveCycle() + 1);
  if (window.__coop?.mp) window.__coop.mp.ownUnlocked = 1;
  save.ngReady = false; save.ngConsumed = true;
  save.unlockedStage = 1; save.stage = 1;
  G.gold = Math.max(dispGold(G.gold), dispGold(save.score)); // 金币保留(取当前与存档较大, 防结算页未落盘)
  G.stage = 1; G.freshRun = false; G.snapshot = null; G.restoreSnapshot = false;
  G.hp = 300; G.armor = clamp(Math.max(lifeNum(G.armor), save.armor ?? 100), 0, 100); G.combo = 0; // 毒甲不吞存档甲
  // 弹药保留当前 mag/reserve(不重置); 武器全解锁由 ngCycle()>0 判定
  persist(); applyLang();
  banner(lang === 'zh' ? `新周目 ${save.cycle} 开启！` : `New Game+ Cycle ${save.cycle}!`, 2400);
  if (coopHost()) coopStartHost(1, G.diff); else buildStage(1); }
$('btn-ngplus')?.addEventListener('click', startNewGamePlus);
$('btn-ngplus-menu')?.addEventListener('click', () => { loadSaveData(); restoreFromSave(); startNewGamePlus(); });
$('btn-again').addEventListener('click', () => {
  if (coopGuest() || MP.guestSession) { coopHint(coopT('等房主开始','Wait for the host')); return; } // 房主已离开也一样: 不擅自重开/跳关
  if (coopHost()) { coopStartHost(G.stage, G.diff); return; }
  if (G.lastWin === false && G.snapshot) { // 死亡再挑战:恢复挑战前血量护甲弹药,不重置子弹
    G.freshRun = false; G.restoreSnapshot = true; buildStage(); return; }
  G.freshRun = true; buildStage(); });
$('btn-next').addEventListener('click', () => {
  if (coopGuest() || MP.guestSession) { coopHint(coopT('等房主进下一关','Wait for the host')); return; }
  if (coopHost()) { coopStartHost(Math.min(7, G.stage + 1), G.diff); return; }
  G.freshRun = false; buildStage(Math.min(7, G.stage + 1)); });
$('btn-result-menu').addEventListener('click', () => { if (coopOn()) { coopLeave(); return; }
  if (MP.guestSession) coopRestoreOwnProgress(); // 房主已离开: 回自己关卡难度再回菜单
  clearSkillFx(); clearPlayerStatus(); clearHurtFx(); clearWeaponTransients(); G.state='menu'; show('menu'); silenceAllAudio(); });
document.querySelectorAll('[data-q]').forEach(b =>
  b.addEventListener('click', () => applyQuality(b.dataset.q)));
document.querySelectorAll('[data-res]').forEach(b =>
  b.addEventListener('click', () => setResMode(b.dataset.res)));

// ---------------- minimap ----------------
const mmEl = $('minimap'), mm = mmEl.getContext('2d');
{ const md = Math.min(safeDpr(), 2); mmEl.width = 118 * md; mmEl.height = 118 * md; mm.setTransform(md, 0, 0, md, 0, 0); } // 平板小地图按DPR放大背板不糊
function drawMinimap() {
  const S = 118, scale = S/176, cx = S/2, cy = S/2;
  mm.clearRect(0,0,S,S); mm.fillStyle = 'rgba(40,32,22,.9)'; mm.fillRect(0,0,S,S);
  const dot = (x,z,color,r=3) => { if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    mm.fillStyle = color; mm.beginPath();
    mm.arc(cx+x*scale, cy+z*scale, r, 0, 7); mm.fill(); };
  if (stage) { for (const c of stage.ammoCrates) if (c.visible === true) dot(c.position.x, c.position.z, '#ffc84d', 3);
    for (const b of stage.explosives) if (b.userData.dead !== true) dot(b.position.x, b.position.z, '#ff7a2a', 3.5); }
  for (const d of drops) if (d.mesh.visible === true) dot(d.mesh.position.x, d.mesh.position.z, '#57d977', 3); // 补给包绿点(此前小地图无补给标记)
  for (const mesh of MP.guestDrops) if (mesh.visible === true) dot(mesh.position.x, mesh.position.z, '#57d977', 3); // 客机补给同口径
  for (const m of minions) if (m.dead !== true) dot(m.model.group.position.x, m.model.group.position.z, '#ff5540', 2.5); // 毒字符串 dead 不吞标记
  if (bossState && bossState.dead !== true) dot(bossState.pos.x, bossState.pos.z, '#ff2222', 5);
  if (coopOn() && MP.remote) // 队友青点(倒地粉红), 单机/离房不残留
    dot(MP.remote.x, MP.remote.z, MP.remoteDowned ? '#ff3860' : '#50dcff', 3.5);
  dot(G.pos.x, G.pos.z, '#ffffff', 3.5);
  mm.strokeStyle = '#fff'; mm.beginPath(); mm.moveTo(cx+G.pos.x*scale, cy+G.pos.z*scale);
  mm.lineTo(cx+(G.pos.x-Math.sin(G.yaw)*10)*scale, cy+(G.pos.z-Math.cos(G.yaw)*10)*scale); mm.stroke();
}

// ---------------- main loop ----------------
const _vmHip = new THREE.Vector3(), _vmAds = new THREE.Vector3(), _vmTgt = new THREE.Vector3();
function advanceWeaponTimers(dt) { healWeaponState();
  if (MP.downed) return; // 倒地冻结切枪/换弹/拉栓计时, 救援后继续(此前倒地白嫖换弹切枪)
  dt = Math.max(0, finNum(dt));
  // 毒计时自愈: reloadT/switchT=Infinity 此前永久卡换弹/切枪 (枪姿态 rl=NaN),
  // reloadDur/switchDur=NaN 让进度 NaN; 非有限剩余时间按即将完成处理走正常结算
  if (!Number.isFinite(G.reloadT)) G.reloadT = G.reloadCues ? 0.001 : 0;
  G.reloadT = clamp(G.reloadT, 0, 5); // 大有限毒值不永久卡换弹(合法上限霰弹满装约4.1s)
  if (Number.isFinite(G.reloadDur)) G.reloadDur = clamp(G.reloadDur, 0, 5);
  if (G.reloadT > 0 && !(G.reloadDur > 0 && Number.isFinite(G.reloadDur)))
    G.reloadDur = Math.max(G.reloadT, 0.01);
  if (!Number.isFinite(G.switchT)) G.switchT = G.switchSwapped === false ? 0.001 : 0;
  G.switchT = clamp(G.switchT, 0, 0.78); // 大有限毒值不永久卡切枪(合法上限狙击0.78)
  if (Number.isFinite(G.switchDur)) G.switchDur = clamp(G.switchDur, 0, 0.78);
  if (G.switchT > 0 && !(G.switchDur > 0 && Number.isFinite(G.switchDur)))
    G.switchDur = Math.max(G.switchT, 0.01);
  if (G.reloadT > 0) { G.reloadT -= dt;
    const rp = 1 - Math.max(G.reloadT, 0) / (G.reloadDur || 1);
    if (G.weapon === 1 && G.reloadShells > 0) { // 霰弹逐发入膛: 装好一发转一发,
      // 切枪/开火打断时已装的保留(此前整段结束才结算, 打断全丢)
      const n = G.reloadShells;
      const target = Math.max(0, Math.min(n,
        Math.floor((rp * (0.42 + 0.26 * n) - 0.42) / 0.26)));
      while (G.reloadLoaded < target && G.reserve[1] > 0 && G.mag[1] < magCap(1)) {
        G.mag[1]++; G.reserve[1]--; G.reloadLoaded++; }
      if (G.reloadLoaded > 0) updateHUD(); }
    if (G.reloadCues) for (const cue of G.reloadCues) // 声音对齐动画关键帧,掉帧补触发
      if (!cue.done && rp >= cue.p) { cue.done = true;
        ensureAudio(); getAudio().gunReload(G.weapon, cue.phase); }
    if (G.reloadT <= 0) { G.reloadT = 0; const w = WEAPONS[G.weapon];
      // 只装本次换弹开始时计数的发数: 中途买弹/补给到账不瞬装超额(霰弹逐发节奏不被绕过)
      const remain = Math.max(0, (G.reloadShells || 0) -
        (G.weapon === 1 ? (G.reloadLoaded || 0) : 0));
      const take = Math.min(magCap(G.weapon) - G.mag[G.weapon],
        G.reserve[G.weapon], remain);
      G.mag[G.weapon] += take; G.reserve[G.weapon] -= take; G.reloadCues = null; updateHUD(); } }
  if (G.switchT > 0) { G.switchT -= dt;
    const sp = 1 - Math.max(G.switchT, 0) / (G.switchDur || 1);
    if (!G.switchSwapped && sp >= 0.38) { G.switchSwapped = true;
      const from = weaponModels[G.switchFrom], to = weaponModels[G.weapon];
      if (from && to) { to.position.copy(from.position); to.rotation.copy(from.rotation);
        to.userData.lagX = from.userData.lagX; to.userData.lagY = from.userData.lagY;
        to.userData.lastYaw = from.userData.lastYaw; to.userData.lastPitch = from.userData.lastPitch; }
      G.adsAmt = 0; // new gun enters at hip size, no ADS scale leak
      weaponModels.forEach((w, k) => { w.visible = k === G.weapon;
        if (k === G.weapon) w.scale.setScalar(1.34); });
      updateHUD(); } // 换模瞬间 HUD 切到新枪, 与可见模型同步
    if (!G.switchCueDone && sp >= 0.80) { G.switchCueDone = true; // 掏枪末尾标志动作声
      ensureAudio(); getAudio().gunReload(G.weapon,
        G.weapon === 1 ? 'pump' : G.weapon === 2 || G.weapon === 0 ? 'bolt' : 'charge'); }
    if (G.switchT <= 0) { G.switchT = 0;
      if (G.switchQueued >= 0 && G.switchQueued !== G.weapon) {
        const q = G.switchQueued; G.switchQueued = -1; switchWeapon(q); }
      else { G.switchQueued = -1;
        if (G.reloadQueued) { G.reloadQueued = false; startReload(); } } } }
  if (G.adsQueued && G.reloadT <= 0 && G.switchT <= 0) { // 换弹/切枪中按的瞄准不吞
    G.adsQueued = false; if (!MP.downed && G.state === 'fight') toggleAds(); }
  G.pumpT = Math.max(0, finNum(G.pumpT) - dt); G.boltT = Math.max(0, finNum(G.boltT) - dt); // NaN 此前永久毒化(狙击倍镜永不开)
  G.glowPulse = finNum(G.glowPulse) * Math.exp(-dt * 9); G.landT = finNum(G.landT) * Math.exp(-dt * 7);
}
function updateWeaponView(dt) { healWeaponState();
dt = Math.max(0, finNum(dt));
// 枪位姿量毒值钳回合法域: 超大有限 sprintAmt/landT/adsAmt 此前枪飞出
// 画面数秒, gaitPhase/hurtT NaN 让枪位姿 NaN 永久消失(帧内自愈只在
// fight 分支, 菜单/结算同样调本函数)
G.adsAmt = clamp(finNum(G.adsAmt, G.ads ? 1 : 0), 0, 1);
G.recoilGun = clamp(finNum(G.recoilGun), 0, 0.85);
G.sprintAmt = clamp(finNum(G.sprintAmt), 0, 1);
G.strafeAmt = clamp(finNum(G.strafeAmt), -1, 1);
G.landT = clamp(finNum(G.landT), 0, 1);
G.glowPulse = clamp(finNum(G.glowPulse), 0, 1.2);
G.hurtT = clamp(finNum(G.hurtT), 0, 1.1);
G.rollT = clamp(finNum(G.rollT), 0, 0.45);
if (!Number.isFinite(G.gaitPhase)) G.gaitPhase = 0;
if (!Number.isFinite(G.vy)) G.vy = 0;
const dispW = (G.switchT > 0 && !G.switchSwapped) ? G.switchFrom : G.weapon;
const wm = weaponModels[dispW];
if (wm) {
  const hipPos = _vmHip.set(0.38, -0.35, -0.55);
  // ADS: gun bigger and pulled back toward the eye (user: too far
  // forward, make it bigger). Scale grows with adsAmt; sight line
  // stays on screen centre because adsY scales with the viewmodel.
  const vmScale = 1.34 * (1 + (dispW === 2 ? 0.06 : 0.24) * G.adsAmt);
  wm.scale.setScalar(vmScale);
  const sightY = wm.userData.rwSightY ?? (-(WEAPONS[dispW].adsY || -0.235) / 1.34);
  // 无 +0.008 抬升: 瞄具环心必须=屏幕中心=命中点(此前环心偏上约3.4px@390p)
  const adsPos = _vmAds.set(0, -sightY * vmScale,
    wm.userData.rwAdsZ ?? WEAPONS[dispW].adsZ ?? -0.34);
  const sprinting = G.sprintAmt > 0.4 && G.reloadT <= 0 && G.switchT <= 0
    && !firing && performance.now() - (G.lastFireAt || 0) > 380; // 冲刺点开枪立即回正
  const dYaw = G.yaw - (wm.userData.lastYaw ?? G.yaw), dPitch = G.pitch - (wm.userData.lastPitch ?? G.pitch);
  wm.userData.lastYaw = G.yaw; wm.userData.lastPitch = G.pitch;
  wm.userData.lagX = (finNum(wm.userData.lagX) + clamp(finNum(dYaw), -.3, .3) * 0.55) * Math.exp(-dt * 9);
  wm.userData.lagY = (finNum(wm.userData.lagY) + clamp(finNum(dPitch), -.3, .3) * 0.45) * Math.exp(-dt * 9);
  const target = _vmTgt.copy(hipPos).lerp(adsPos, G.adsAmt); // 抬枪贴腮平滑过渡
  const gaitAmp = clamp(moveSpeed / 5.5, 0, 1.25) * (1 - G.adsAmt * 0.65);
  // 持枪晃动与步态相位同步 + 呼吸微晃 + 横移侧倾
  target.x += Math.sin(G.gaitPhase) * 0.016 * gaitAmp + clamp(wm.userData.lagX || 0, -0.09, 0.09);
  target.y += Math.abs(Math.cos(G.gaitPhase)) * 0.014 * gaitAmp
    + Math.sin(G.time * 1.9) * 0.0035 * (1 - G.adsAmt * 0.55) // 开镜屏息微晃
    + clamp(wm.userData.lagY || 0, -0.07, 0.07);
  target.x += 0.06 * G.sprintAmt * (sprinting ? 1 : 0.3);
  target.y -= 0.085 * G.sprintAmt * (sprinting ? 1 : 0.3);
  target.z += G.recoilGun * 0.22; target.y += G.recoilGun * 0.06; // 后坐传到手臂
  target.y -= clamp(G.vy, -6, 6) * 0.004;                        // 跳跃枪身惯性
  target.y -= G.landT * 0.05;                                    // 落地缓冲下沉
  // 换弹姿态(五枪分化,轨道插值连续)
  const rl = G.reloadT > 0 ? clamp(1 - finNum(G.reloadT) / (Number.isFinite(G.reloadDur) && G.reloadDur > 0 ? G.reloadDur : stats(G.weapon).rl), 0, 1) : 0;
  const cant = G.reloadT > 0 ? track(rl, TR_CANT) : 0;
  let rotX = cant * (dispW === 1 ? 0.42 : 0.58) + G.recoilGun * 0.38
    + 0.34 * G.sprintAmt * (sprinting ? 1 : 0.3) + clamp(wm.userData.lagY || 0, -0.2, 0.2)
    + G.landT * 0.16 + (G.rollT > 0 ? Math.sin((0.45-G.rollT)/0.45*Math.PI) * 0.55 : 0);
  let rotY = cant * 0.32 + clamp(wm.userData.lagX || 0, -0.25, 0.25);
  let rotZ = -0.42 * G.sprintAmt * (sprinting ? 1 : 0.3) - G.strafeAmt * 0.07
    + cant * -0.30 + clamp(G.hurtT, 0, 0.55) * 0.22; // 受伤枪口偏斜
  if (G.reloadT > 0) { target.x -= cant * 0.20; target.y += cant * 0.20; target.z -= cant * 0.16; } // 换弹抬枪到画面中央看得清弹匣
  // 切枪:收枪下沉退出 -> 掏枪升起回弹落位 -> 标志动作
  let readyK = 0;
  if (G.switchT > 0) {
    const sp = clamp(1 - finNum(G.switchT) / (Number.isFinite(G.switchDur) && G.switchDur > 0 ? G.switchDur : 1), 0, 1);
    if (sp < 0.38) { const k = sstep(0, 0.38, sp);
      target.y -= 0.46 * k; target.x += 0.10 * k; rotX += 0.9 * k; rotZ -= 0.28 * k; }
    else { const q = (sp - 0.38) / 0.62, rise = easeOutBack(clamp(q / 0.62, 0, 1));
      target.y -= 0.46 * (1 - rise); target.x += 0.10 * (1 - rise);
      rotX += 0.9 * (1 - rise); rotZ -= 0.28 * (1 - rise);
      readyK = sstep(0.55, 0.78, q) * (1 - sstep(0.86, 1, q)); // 标志动作窗口
      target.y -= readyK * 0.018; rotX += readyK * 0.10; }
  }
  if (![wm.position.x, wm.position.y, wm.position.z].every(Number.isFinite))
    wm.position.set(0.38, -0.35, -0.55); // 毒位姿 NaN 不永久消失
  wm.position.lerp(target, 1 - Math.exp(-dt * 18)); // 帧率无关平滑
  wm.rotation.set(rotX, rotY, rotZ);
  // ---- 动画件 + 双手跟随 ----
  // 左手抓握点绑定弹匣/霰弹全程跟随(抓取-拔出-取新-插入-拍紧),
  // 弹匣道具中心对齐写实 GLB 弹匣包围盒(realistic.js 校准锚点),
  // 不再抓弹匣前面的空气。右手拉栓时伸到拉栓/拉机柄锚点。
  const ap = wm.userData.animProps, hands = wm.userData.hands;
  const sup = hands?.sup, fireHand = hands?.fire;
  const rw = !!wm.userData.rwReady;
  let supRotX = 0, supRotZ = 0, fireRotX = 0, fireRotZ = 0, supPos = null, firePos = null;
  const supGrip = sup?.userData.gripLocal || _zeroV;
  const bindSup = (x, y, z, out) => out.set(x - supGrip.x, y - supGrip.y, z - supGrip.z);
  if (ap) {
    const { mag, act, magMat, actMat } = ap;
    const [hx,hy,hz,hrx] = wm.userData.rwMagHome || MAG_HOME[dispW];
    if (wm.userData.rwMagScale) mag.scale.set(...wm.userData.rwMagScale);
    else mag.scale.setScalar(1.3);
    mag.visible = false; act.visible = false;
    let pumpK = 0, boltK = 0, chargeK = 0;
    if (dispW === 1 && G.pumpT > 0) pumpK = Math.sin((1 - G.pumpT / 0.42) * Math.PI);
    if (dispW === 2 && G.boltT > 0) boltK = Math.sin((1 - G.boltT / 0.55) * Math.PI);
    if (dispW >= 3) chargeK = G.glowPulse;
    if (G.reloadT > 0 && dispW === G.weapon) {
      if (dispW === 1) { // 逐发装填:红壳夹在左手指间推入弹仓口,手壳同轨
        const n = Math.max(1, Math.min(G.reloadShells, 8));
        const seg = clamp((rl - 0.08) / 0.74, 0, 0.999), cyc = seg * n, q = cyc - Math.floor(cyc);
        const offY = track(q, TR_SHELL_Y);
        const offZ = track(q, TR_SHELL_Z);
        // shell sits in the fingers: grip point is shell centre, palm below-left
        mag.position.set(hx - 0.01, hy + offY, hz + offZ);
        mag.rotation.x = -0.5 + sstep(0.20, 0.42, q) * 0.5;
        mag.visible = q < 0.55 && rl < 0.84;
        supPos = bindSup(mag.position.x, mag.position.y - 0.02, mag.position.z, _supPosV);
        if (rl < 0.08) supPos.lerpVectors(sup.userData.basePos, supPos, sstep(0, 0.08, rl));
        if (rl > 0.82) supPos.lerp(sup.userData.basePos, sstep(0.82, 0.90, rl));
        supRotX = 0.55; supRotZ = 0.25;
        if (rl > 0.84) pumpK = Math.sin(clamp((rl - 0.84) / 0.14, 0, 1) * Math.PI);
      } else { // 抓匣下段 -> 摇出/拔出 -> 下去取新匣 -> 插入 -> 掌心拍紧 -> 回护木
        const offY = track(rl, TR_RL_Y);
        const offZ = track(rl, TR_RL_Z);
        const rock = track(rl, TR_ROCK[dispW]);
        mag.position.set(hx, hy + offY, hz + offZ);
        mag.rotation.x = hrx + rock;
        mag.visible = rw ? (rl >= 0.16 && rl < 0.88) : (rl < 0.40 || rl > 0.52);
        // fingers wrap the lower third of the magazine, palm on its left face;
        // at seat time the palm slides under the baseplate and pats it home.
        const pat = sstep(0.76, 0.84, rl) * (1 - sstep(0.88, 0.96, rl));
        const gripOffY = (dispW >= 3 ? 0 : -0.045) - pat * 0.055;
        const bound = bindSup(mag.position.x, mag.position.y + gripOffY, mag.position.z, _boundPosV);
        if (rl < 0.16) supPos = _supPosV.copy(sup.userData.basePos).lerp(bound, sstep(0.02, 0.16, rl));
        else if (rl < 0.88) supPos = bound;
        else supPos = bound.lerp(sup.userData.basePos, sstep(0.88, 1, rl));
        supRotX = 0.35 + rock * 0.7; supRotZ = 0.30 - pat * 0.15;
        if (dispW >= 3 && magMat.emissiveIntensity !== undefined)
          magMat.emissiveIntensity = rl < 0.40 ? 0.12 : 0.25 + sstep(0.70, 0.97, rl) * 1.5;
        if (rl > 0.84) { const ak = Math.sin(clamp((rl - 0.84) / 0.15, 0, 1) * Math.PI);
          if (dispW === 2 || (dispW === 0 && G.reloadEmpty)) boltK = Math.max(boltK, ak);
          if (dispW >= 3) chargeK = Math.max(chargeK, sstep(0.74, 1, rl)); }
      }
    }
    if (readyK > 0) { // 掏枪标志动作
      if (dispW === 1) pumpK = Math.max(pumpK, readyK);
      else if (dispW === 2 || dispW === 0) boltK = Math.max(boltK, readyK);
      else chargeK = Math.max(chargeK, readyK);
    }
    if (pumpK > 0.01) { // 泵动:写实泵节点移动,左手跟随同量;程序化回退用道具泵
      const travel = rw ? 0.055 : 0.17;
      if (!rw) { act.visible = true; act.position.z = pumpK * travel; }
      if (!supPos) supPos = _supPosV.copy(sup.userData.basePos);
      supPos.z += pumpK * travel; }
    if (boltK > 0.01) { // 拉栓/拉机柄:右手伸到锚点抓握后拉
      if (!rw) { act.visible = true;
        act.position.z = boltK * 0.13; act.position.y = boltK * 0.03;
        act.rotation.x = boltK * (dispW === 2 ? -0.7 : 0); }
      const anchor = wm.userData.rwBoltAnchor || (dispW === 2 ? _boltAnchorS : _boltAnchorR);
      const fg = fireHand?.userData.gripLocal || _fgFallback;
      const atBolt = _atBoltV.set(anchor.x - fg.x, anchor.y - fg.y,
                                       anchor.z - fg.z + boltK * 0.05);
      firePos = _firePosV.copy(fireHand.userData.basePos).lerp(atBolt, boltK * 0.92);
      fireRotX = -0.5 * boltK; fireRotZ = -0.35 * boltK; }
    if (dispW >= 3) { const glow = 0.85 + chargeK * 1.8 + Math.sin(G.time * 3.2) * 0.12;
      if (wm.userData.glowMat) wm.userData.glowMat.emissiveIntensity = glow;
      if (chargeK > 0.03) { act.visible = true;
        if (rw) act.position.set(hx, hy, hz + 0.02); // 能量环套在电池上
        act.scale.setScalar(1 + chargeK * 0.35);
        if (actMat.emissiveIntensity !== undefined) actMat.emissiveIntensity = 1 + chargeK * 2.2; } }
    window.__rwPumpK = pumpK; window.__rwBoltK = boltK;
    _gripDbg.dispW = dispW; _gripDbg.rl = +rl.toFixed(3); _gripDbg.rw = rw;
    _gripDbg.magPos[0] = mag.position.x; _gripDbg.magPos[1] = mag.position.y; _gripDbg.magPos[2] = mag.position.z;
    _gripDbg.magVisible = mag.visible;
    if (supPos) { if (!_gripDbg.supGripPos) _gripDbg.supGripPos = [0,0,0];
      _gripDbg.supGripPos[0] = supPos.x + supGrip.x;
      _gripDbg.supGripPos[1] = supPos.y + supGrip.y; _gripDbg.supGripPos[2] = supPos.z + supGrip.z; }
    else _gripDbg.supGripPos = null;
    window.__gripDebug = _gripDbg;
  }
  if (window.__rwApi && ap) { _weaponAnimOpts.pumpK = window.__rwPumpK||0;
    _weaponAnimOpts.boltK = window.__rwBoltK||0;
    _weaponAnimOpts.rl = rl;
    _weaponAnimOpts.reloading = G.reloadT > 0 && dispW === G.weapon;
    window.__rwApi.weaponAnim(dispW, _weaponAnimOpts); }
  if (sup) { sup.position.copy(supPos || sup.userData.basePos); sup.rotation.set(supRotX, 0, supRotZ); }
  if (fireHand) { fireHand.position.copy(firePos || fireHand.userData.basePos); fireHand.rotation.set(fireRotX, 0, fireRotZ); }
}
  return wm;
}
function updateAdsState(dt) {
  dt = Math.max(0, finNum(dt));
  if (!Number.isFinite(G.adsAmt)) G.adsAmt = G.ads ? 1 : 0;
  if (!Number.isFinite(G.recoilPitch)) G.recoilPitch = 0;
  if (!Number.isFinite(G.recoilYaw)) G.recoilYaw = 0;
  if (!Number.isFinite(G.recoilGun)) G.recoilGun = 0;
  if (!Number.isFinite(G.boltT)) G.boltT = 0;
  // Sniper bolt cycle: adsAmt eases down while un-scoped for the bolt
  // animation, then back to full scope. Previously adsAmt stayed 1 with
  // the gun at ADS size/pos while FOV snapped wide -- first scoped shot
  // looked broken (huge gun + recoil into the camera).
  const boltOut = G.weapon === 2 && G.boltT > 0.02;
  const adsTarget = G.ads ? (boltOut ? 0.22 : 1) : 0;
  G.adsAmt += (adsTarget - G.adsAmt) * (1 - Math.exp(-dt * (boltOut ? 9 : 11)));
  G.recoilPitch *= Math.exp(-dt * 6.2); G.recoilYaw *= Math.exp(-dt * 6.2);
  G.recoilGun *= Math.exp(-dt * 10);
  const baseFov = SET?.fov || 72, adsFov = G.weapon === 2 ? 30 : 55;
  const fovTgt = baseFov + (adsFov - baseFov) * clamp(G.adsAmt, 0, 1);
  camera.fov += (fovTgt - camera.fov) * Math.min(1, dt * 10);
  const scoped = G.ads && G.weapon === 2 && G.state === 'fight'
    && G.boltT <= 0.02 && G.reloadT <= 0 && G.adsAmt > 0.85;
  const _sd = scoped && !curScreen ? 'block' : 'none'; // 倍镜不盖暂停/商店屏
  if (_sd !== _lastScope) { _lastScope = _sd; _elScope.style.display = _sd; }
  return scoped;
}
const _mtGuest = { x:0, y:0, z:0, guest:true };
const _sndPos = { x:0, y:0, z:0 }; // 声音坐标复用(同步消费)
const clock = new THREE.Clock(); let frames = 0, fpsT = performance.now(), fps = 0, shotFrames = 0;
// 热路径 DOM 缓存+只在变化时写(此前每帧 getElementById+style 写 5 处, 移动端掉帧源之一)
const _elScope = $('scope'), _elCross = $('crosshair'), _elHurt = $('hurtflash');
let _lastScope = '', _lastCrossOp = '', _lastCrossTf = '', _lastHurtOp = '';
let _stuckT = 0, _stuckAnchor = null, _escT = 0, _escDir = { x: 0, z: 0 }; // 脱困状态(见 frame 移动段)
function antiStuckStep(dt, f, s) {
  // 脱困: 持续输入但 1.5s 位移≈0, 且输入向+双垂直向探针全挡(楔角/口袋;
  // 平墙贴墙时垂直向通畅不触发, 正常移动/贴墙滑行零影响) -> 沿净空最大
  // 方向轻推 0.45s。几何已修的卡点之外, 击退/道具异步落地等挤入的残余楔点靠它兜底。
  const inMag = Math.hypot(f, s);
    if (_escT > 0) { _escT -= dt;
      moveCollide(G.pos, _escDir.x * 3.4 * dt, _escDir.z * 3.4 * dt, 0.7, false, G.pos.y - 1.72);
      _stuckAnchor = { x: G.pos.x, z: G.pos.z }; _stuckT = 0; }
    else if (inMag > 0.35) {
      if (G.pos.y < 2.6) { // 地面/低障碍顶才计卡住(跳跃顶点不误计)
        if (!_stuckAnchor || Math.hypot(G.pos.x - _stuckAnchor.x, G.pos.z - _stuckAnchor.z) > 0.35) {
          _stuckAnchor = { x: G.pos.x, z: G.pos.z }; _stuckT = 0; }
        else if ((_stuckT += dt) > 1.5) {
          _stuckT = 0; _stuckAnchor = { x: G.pos.x, z: G.pos.z };
          const ix = (-Math.sin(G.yaw) * f + Math.cos(G.yaw) * s) / inMag;
          const iz = (-Math.cos(G.yaw) * f - Math.sin(G.yaw) * s) / inMag;
          const probe = (dx, dz, d) => { const x = G.pos.x + dx * d, z = G.pos.z + dz * d;
            if (Math.abs(x) > 83.5 || Math.abs(z) > 83.5) return true;
            return !!stage?.colliders?.some(c => { // 膝高障碍可迈步, 不算楔墙
              if (c.bossOnly || (c.prop && !c.prop.visible)) return false;
              if (c.y0 >= 1.8 || (c.h !== undefined && c.h <= 0.55)) return false; // 高空构件不算楔墙
              if (c.r) return Math.hypot(x - c.x, z - c.z) < c.r + 0.62;
              const ddx = x - c.x, ddz = z - c.z; colliderTrig(c);
              if (Math.abs(ddx) > c._reach + 0.88 || Math.abs(ddz) > c._reach + 0.88) return false;
              return Math.abs(ddx * c._cs - ddz * c._sn) < c.hw + 0.62 &&
                Math.abs(ddx * c._sn + ddz * c._cs) < c.hd + 0.62; }); };
          if (probe(ix, iz, 0.95) && probe(-iz, ix, 0.95) && probe(iz, -ix, 0.95)) {
            let best = null, bestClear = 0;
            for (let a = 0; a < 16; a++) { const dx = Math.cos(a * Math.PI / 8), dz = Math.sin(a * Math.PI / 8);
              let clear = 0; for (const d of [0.7, 1.1, 1.5, 2.0]) { if (probe(dx, dz, d)) break; clear = d; }
              if (clear > bestClear) { bestClear = clear; best = [dx, dz]; } }
            if (best && bestClear >= 1.1) { _escDir = { x: best[0], z: best[1] }; _escT = 0.45; } } } } }
    else { _stuckT = 0; _stuckAnchor = { x: G.pos.x, z: G.pos.z }; }
}
function frame() {
  requestAnimationFrame(frame);
  // 单人 context 丢失进恢复屏期间逻辑冻结: 此前 Boss 继续推进而输入被
  // 加载屏挡住, 玩家无画面挨打; 联机共享世界不冻结(队友/房主继续)
  const dt = (ctxLost && !coopOn()) ? (clock.getDelta(), 0)
    : Math.min(clock.getDelta(), 0.05);
  const fdt = G.state === 'pause' ? 0 : dt; // 暂停粒子/天气/曳光冻结, 与红圈/投射物同口径
  if (!Number.isFinite(G.time)) G.time = 0; // 毒时钟自愈: NaN 此前动画/缓冲比较全失效永不恢复
  if (!Number.isFinite(G.runT)) G.runT = 0;
  G.time += fdt; // 游戏时钟单机暂停不推进: 鸟/烟/呼吸/弱点横幅节流恢复不跳变(此前 dt 直加)
  fxDetail?.update(fdt, G.pos); sceneDetail?.userData.update(fdt, G.time); // 场景尘烟同冻结(此前 dt 推进)
  if (G.state === 'fight') {
    // 毒移动值自愈: NaN vy/roll/stamina/pos/yaw 此前永久毒化(眼睛 NaN、
    // 体力 NaN 翻滚免体力、位置 NaN 出不了关), 与毒计时器自愈同口径
    // 血甲帧内归一: 超上限/字符串/负值此前 HUD 钳制显示但实际值超额或负血永生
    G.hp = clamp(lifeNum(G.hp, 300), 0, 300);
    G.armor = clamp(lifeNum(G.armor), 0, 100);
    if (G.hp <= 0 && MP.downed !== true && !bossState?.dead && G.rollT <= 0.13)
      hurtPlayer(9999, bossState?.pos.x, bossState?.pos.z, 'dot'); // 毒负/零血判死(绕甲不剥甲), 翻滚/Boss死亡演出不判负
    if (!Number.isFinite(G.vy)) G.vy = 0;
    if (!Number.isFinite(G.rollT)) G.rollT = 0;
    if (!Number.isFinite(G.rollCD)) G.rollCD = 0;
    if (!Number.isFinite(G.sprintAmt)) G.sprintAmt = 0;
    if (!Number.isFinite(G.strafeAmt)) G.strafeAmt = 0;
    if (!Number.isFinite(G.gaitPhase)) G.gaitPhase = 0;
    if (!Number.isFinite(G.landT)) G.landT = 0;
    if (!Number.isFinite(G.hurtT)) G.hurtT = 0;
    if (!Number.isFinite(G.adsAmt)) G.adsAmt = G.ads ? 1 : 0;
    if (!Number.isFinite(G.recoilGun)) G.recoilGun = 0;
    if (!Number.isFinite(G.pumpT)) G.pumpT = 0;
    if (!Number.isFinite(G.boltT)) G.boltT = 0;
    // 大有限毒值钳回合法上限: 翻滚1e9永久无敌/连击窗口永不衰减/红闪永亮/开火CD永锁
    G.rollT = clamp(G.rollT, 0, 0.45); G.rollCD = clamp(G.rollCD, 0, 2.4);
    G.hurtT = clamp(G.hurtT, 0, 1.1); G.pumpT = clamp(G.pumpT, 0, 0.42);
    G.boltT = clamp(G.boltT, 0, 0.55); G.adsAmt = clamp(G.adsAmt, 0, 1);
    if (!Number.isFinite(G.fireCD)) G.fireCD = 0;
    G.fireCD = Math.min(G.fireCD, 1.6);
    if (!Number.isFinite(G.pos.x) || !Number.isFinite(G.pos.y) ||
        !Number.isFinite(G.pos.z) || !Number.isFinite(G.yaw)) {
      G.pos.set(coopOn() ? (MP.net.role === 'host' ? -2.5 : 2.5) : 0, 1.72, 50);
      G.yaw = 0; G.pitch = 0; G.vy = 0; }
    G.vy = clamp(G.vy, -16, 5.2); // 大有限毒 vy 此前飞天/深坠(合法上限=跳跃初速5.2, 挑飞4.6)
    if (G.pos.y > 4.6) G.pos.y = 4.6; // 毒眼高钳回联机 pos 同口径(桶顶跳跃~4.4), 不悬空躲技能
    // 毒缓冲自愈: 1e9 缓冲此前落地判定恒真, 站着自动跳/滚
    if (!Number.isFinite(G.jumpBufferUntil) || G.jumpBufferUntil > G.time + 0.25)
      G.jumpBufferUntil = 0;
    if (!Number.isFinite(G.rollBufferUntil) || G.rollBufferUntil > G.time + 0.25)
      G.rollBufferUntil = 0;
    // 减速/DoT 毒值在移动前自愈: 此前只在 updateMeleeCracks(移动后)修,
    // 毒倍率 5/-2 首帧反加速/反向移动一帧
    if (!Number.isFinite(G.fxSlowT)) G.fxSlowT = 0;
    if (!Number.isFinite(G.fxSlowMul) || G.fxSlowMul <= 0 || G.fxSlowMul > 1)
      G.fxSlowMul = 1;
    G.fxSlowT = clamp(G.fxSlowT, 0, 1.6);
    if (!Number.isFinite(G.fxDotT)) G.fxDotT = 0;
    G.fxDotT = clamp(G.fxDotT, 0, 2.4);
    G.fxDotDps = clamp(finNum(G.fxDotDps), 0, 4);
    if (!Number.isFinite(G.pitch)) G.pitch = 0;
    G.pitch = clamp(G.pitch, -1.02, 1.15); // 有限超界毒 pitch 此前不自愈, 相机翻转
    if (Math.abs(G.yaw) > Math.PI) // 有限超大毒 yaw 归一, 不累积圈数毒化朝向/同步
      G.yaw = Math.atan2(Math.sin(G.yaw), Math.cos(G.yaw));
    G.runT += dt; G.fireCD -= dt; G.rollCD -= dt; G.hurtT = Math.max(0, G.hurtT - dt);
    G.stamina = clamp(finNum(G.stamina) + dt*16, 0, 100);
    // 连击毒值自愈: NaN comboT 此前让连击永不衰减(重连恢复漏 comboT 同类)
    if (!Number.isFinite(G.combo)) G.combo = 0;
    G.combo = clamp(Math.floor(G.combo), 0, 9999); // 大有限/负毒连击帧内钳回合法区间
    if (!Number.isFinite(G.maxCombo)) G.maxCombo = G.combo;
    G.maxCombo = clamp(Math.floor(G.maxCombo), G.combo, 9999);
    if (!Number.isFinite(G.comboT))
      G.comboT = G.combo > 0 ? (G.combo >= 25 ? 2.5 : 2.0) : 0;
    G.comboT = clamp(G.comboT, 0, 2.5);
    // Boss 死亡演出 2.8s > 连击窗口上限 2.5s: 演出期冻结衰减, 否则结算连击恒 0
    if (G.comboT > 0 && !bossState?.dead) { G.comboT -= dt; if (G.comboT <= 0) { G.combo = 0; updateHUD(); } }
    else if (G.combo > 0 && !(G.comboT > 0) && !bossState?.dead) { G.combo = 0; updateHUD(); } // 有连击无窗口=残留态, 立即断连不永生
    advanceWeaponTimers(dt);
    if (!inputBlocked()) { // 跳/滚缓冲到期执行(暂停/联机设置中不偷跑)
      if (G.jumpBufferUntil && G.time <= G.jumpBufferUntil &&
          grounded() && G.vy <= 0.01) jump();
      else if (G.jumpBufferUntil && G.time > G.jumpBufferUntil)
        G.jumpBufferUntil = 0;
      if (G.rollBufferUntil && G.time <= G.rollBufferUntil &&
          G.rollCD <= 0 && G.stamina >= 25) doRoll();
      else if (G.rollBufferUntil && G.time > G.rollBufferUntil)
        G.rollBufferUntil = 0; }
    if (inputBlocked() && G.fireBufferUntil > 0 &&
        performance.now() >= G.fireBufferUntil)
      G.fireBufferUntil = 0; // 面板/加载阻断期过期缓冲作废: 此前关面板补打一枪(帧迟到口径只认未阻断)
    if (!inputBlocked() && (firing || G.fireBufferUntil > 0)) { // 缓冲待发: 帧迟到(cd 已好)仍打出,
      const shot = fire();                 // 只有帧观察到仍被挡且已过期才作废
      if (shot) { G.fireBufferUntil = 0;
        if (!WEAPONS[G.weapon].auto) firing = false; } // 半自动闩锁, 松开再按
      else if (fireSrcs.size > 0) // 仍按住: 切枪/换弹/拉栓/CD 中按下半自动,
        G.fireBufferUntil = performance.now() + 250; // 就绪打出首发(此前缓冲过期闩锁吞掉)
      else if (performance.now() >= (G.fireBufferUntil || 0)) {
        G.fireBufferUntil = 0;
        if (!WEAPONS[G.weapon].auto) firing = false; } }
    // move
    const inpOff = MP.downed || inputBlocked(); // 倒地/联机暂停/面板打开不移动
    const sprint = !inpOff && (keys.ShiftLeft || keys.ShiftRight || Math.hypot(joyVec.x, joyVec.y) > 0.92); // 摇杆推满=冲刺
    let f = inpOff ? 0 : (keys[KEYBINDS.forward] || keys.ArrowUp ?1:0) -
      (keys[KEYBINDS.back] || keys.ArrowDown ?1:0) - finNum(joyVec.y); // 方向键同 WASD
    let s = inpOff ? 0 : (keys[KEYBINDS.right] || keys.ArrowRight ?1:0) -
      (keys[KEYBINDS.left] || keys.ArrowLeft ?1:0) + finNum(joyVec.x);
    const m = Math.hypot(f, s); if (m > 1) { f/=m; s/=m; }
    const speed = (sprint ? 7.4 : 5.5) * (G.combo >= 10 ? 1.1 : 1) * (G.ads ? 0.6 : 1) * (G.rollT > 0 ? 2.1 : (G.fxSlowT > 0 ? (G.fxSlowMul || 1) : 1)); // 技能减速(翻滚不受)
    moveSpeed = Math.hypot(f, s) * speed;
    G.moveDirF = m > 0.05 ? f / Math.max(m, 0.001) : 1;
    G.moveDirS = m > 0.05 ? s / Math.max(m, 0.001) : 0;
    { const stride = clamp(0.7 + moveSpeed * 0.23, 0.85, 2.45); // 步频=移速/步长
      G.gaitPhase += dt * (moveSpeed / stride) * Math.PI * (G.moveDirF < -0.25 ? -1 : 1); }
    G.sprintAmt += ((sprint && moveSpeed > 5.8 && !G.ads ? 1 : 0) - G.sprintAmt) * (1 - Math.exp(-dt * 6));
    G.strafeAmt += (G.moveDirS * Math.min(moveSpeed / 5.5, 1) - G.strafeAmt) * (1 - Math.exp(-dt * 8));
    if (_escT <= 0) // 脱困轻推期间暂不叠加输入位移(否则输入把人顶回楔角); 分步防低帧率翻滚穿薄墙
      moveCollide(G.pos, (-Math.sin(G.yaw)*f + Math.cos(G.yaw)*s) * speed * dt,
        (-Math.cos(G.yaw)*f - Math.sin(G.yaw)*s) * speed * dt, 0.7, false, G.pos.y-1.72);
    else collide(G.pos, 0.7, false, G.pos.y-1.72);
    if (!inpOff) antiStuckStep(dt, f, s); // 倒地/联机暂停不脱困推人
    if (G.pos.y <= 1.73 && moveSpeed > 0.4) { stepAcc += moveSpeed * dt;
      const stride = sprint ? 3.1 : 2.3;
      if (stepAcc > stride) { stepAcc = 0;
        footstep(materialAt(G.pos.x, G.pos.z), sprint ? 0.16 : 0.10); } }
    if (wasAirborne && G.pos.y <= 1.73) { G.landT = 1; ensureAudio(); getAudio().playerLand(materialAt(G.pos.x, G.pos.z)); } // 落地声+枪口下沉缓冲
    wasAirborne = G.pos.y > 1.8;
    if (G.rollT > 0) G.rollT -= dt;
    { let remain = dt; while (remain > 0) { const h = Math.min(remain, 1/60);
        G.vy -= 14*h; G.pos.y += G.vy*h; remain -= h; } } // 重力子步<=1/60: 低帧率(dt0.05)半隐式积分顶点0.84够不着1.6桶顶攀爬阈值0.85, 60fps顶点0.923不变
    { const sup = (G.vy <= 0.01) ? supportHeight(G.pos.x, G.pos.z) : 0;
      const floorY = 1.72 + (sup > 0 && (sup <= 0.55 || G.pos.y - 1.72 > sup - 0.75) ? sup : 0); // 迈步上低障碍时抬脚跟随
      if (G.pos.y < floorY) { G.pos.y = floorY; G.vy = 0; } }
    // ammo crates pickup
    if (stage) for (const c of stage.ammoCrates) {
      // 毒 cool 自愈: 负数/NaN 隐藏箱此前永不复活, Infinity/超大值冷却永不到期
      if (!Number.isFinite(c.userData.cool) || c.userData.cool < 0) c.userData.cool = 0;
      else if (c.userData.cool > 45) c.userData.cool = 45;
      if (c.userData.cool > 0) { c.userData.cool -= dt; if (c.userData.cool <= 0) c.visible = true; continue; }
      if (!c.visible) c.visible = true; // 冷却已到却隐藏的残留态同自愈
      if (!MP.downed && !bossState?.dead && G.pos.y < 3.2 && c.visible && (G.pos.x-c.position.x)**2 + (G.pos.z-c.position.z)**2 < 4.41 &&
          lineClear(G.pos.x, G.pos.z, c.position.x, c.position.z, 0.3, true, 1.8)) { // 隔墙不拾取(低掩体不挡); Boss 死亡演出拾取不发
        if (coopGuest()) { if (performance.now()-(c.userData.claimT||0)>900) {
          c.userData.claimT = performance.now();
          MP.net.send({ t:'ammoCrate', stage:G.stage, i:stage.ammoCrates.indexOf(c) }); } continue; }
        let gained = false;
        for (let i=0;i<5;i++) if (weaponUnlocked(i) &&
          grantReserve(i, AMMO_CRATE_PICKUP) > 0) gained = true; // 全已解锁枪备弹贴上限: 不消耗箱子进冷却
        if (gained) { c.visible = false; c.userData.cool = 45; beep(700, 1050, 0.15, 'sine', 0.1);
          banner(t('ammoCrate'), 1100); updateHUD(); }
        else if (performance.now()-(c.userData.fullT||0)>2500) { c.userData.fullT=performance.now(); banner(t('ammoFull'), 900); } } }
    if (coopGuest() && !MP.downed && !bossState?.dead && G.pos.y < 3.2) for (const mesh of MP.guestDrops) if (mesh.visible &&
        (G.pos.x-mesh.position.x)**2 + (G.pos.z-mesh.position.z)**2 < 3.61 &&
        lineClear(G.pos.x, G.pos.z, mesh.position.x, mesh.position.z, 0.3, true, 1.8) &&
        performance.now()-(mesh.userData.claimT||0)>900) { // 隔墙不申领掉落包
        mesh.userData.claimT = performance.now();
        MP.net.send({ t:'dropClaim', stage:G.stage, x:mesh.position.x, z:mesh.position.z }); }
    for (let i=drops.length-1;i>=0;i--) { const d = drops[i];
      d.t = (Number.isFinite(d.t) ? Math.min(d.t, 25) : 0) - dt; // 毒 t 不得永不过期
      d.mesh.rotation.y += dt*2.4; d.mesh.position.y = 0.35 + Math.sin(G.time*3+i)*0.07;
      if (d.t <= 0) { scene.remove(d.mesh); disposeObject(d.mesh); drops.splice(i,1); continue; }
      if (!MP.downed && !bossState?.dead && G.pos.y < 3.2 && (G.pos.x-d.mesh.position.x)**2 + (G.pos.z-d.mesh.position.z)**2 < 3.61 &&
          lineClear(G.pos.x, G.pos.z, d.mesh.position.x, d.mesh.position.z, 0.3, true, 1.8)) { // 隔墙不拾取; 死亡演出迟到拾取不发, 结算清包
        for (let k=0;k<5;k++) if (weaponUnlocked(k)) grantReserve(k, AMMO_PICKUP[k]);
        grantDropHp(); banner(lang==='zh'?'补给包：弹药+生命':'Supply: ammo + HP', 1100);
        beep(700,1050,0.15,'sine',0.1); scene.remove(d.mesh); disposeObject(d.mesh); drops.splice(i,1); updateHUD(); } } // 掉落包几何/材质不泄漏
    // explosive markers pulse
    if (stage) for (const b of stage.explosives) if (!b.userData.dead && b.userData.marker) {
      const mk = b.userData.marker; mk.rotation.y = G.time*2.4;
      mk.position.y = (b.userData.markerY ?? 1.28) + Math.sin(G.time*3 + b.position.x)*0.07;
      if (b.userData.ring) b.userData.ring.material.opacity = 0.55 + Math.sin(G.time*5)*0.3; }
    // 防重叠：玩家不能钻进 Boss/小弟模型里（镜头进模型会全黑）
    if (bossState && !bossState.dead) { let dx=G.pos.x-bossState.pos.x, dz=G.pos.z-bossState.pos.z, d=Math.hypot(dx,dz);
      if (d<3.4) { if (d<=0.01) { dx=Math.sin(G.yaw); dz=Math.cos(G.yaw); d=1; } // 精确重叠中心此前 d>0.01 守卫不推, 卡模型内全黑; 沿来向退出
        moveCollide(G.pos, bossState.pos.x+dx/d*3.4-G.pos.x, bossState.pos.z+dz/d*3.4-G.pos.z, 0.7, false, G.pos.y-1.72); } } // 分步: 墙边挤压不穿墙
    for (const mn of minions) if (!mn.dead) { const gp=mn.model.group.position; let dx=G.pos.x-gp.x, dz=G.pos.z-gp.z, d=Math.hypot(dx,dz);
      if (d<1.6 && lineClear(gp.x, gp.z, G.pos.x, G.pos.z, 0.3, true)) { if (d<=0.01) { dx=Math.sin(G.yaw); dz=Math.cos(G.yaw); d=1; }
        moveCollide(G.pos, gp.x+dx/d*1.6-G.pos.x, gp.z+dz/d*1.6-G.pos.z, 0.7, false, G.pos.y-1.72); } } // 隔墙不推人穿墙
    coopTick(dt);
    updateBoss(dt);
    // Boss 待机呼吸（材质专属，空间定位）+ 遮挡近似（0.25s 节流射线）
    bossBreathT -= dt;
    if (bossBreathT <= 0 && bossState && !bossState.dead && bossState.entranceT <= 0) {
      bossBreathT = bossState.phase2 ? 2.2 : 3.4;
      ensureAudio(); getBossAudio().breath(G.stage, bossPos3(), bossState.phase2); }
    bossMoveT -= dt;
    if (bossMoveT <= 0 && bossState && !bossState.dead && bossState.entranceT <= 0) {
      bossMoveT = 3.2; ensureAudio(); getBossAudio().move(G.stage, bossPos3()); }
    audioOccT -= dt;
    if (audioOccT <= 0 && bossState) { audioOccT = 0.25;
      try { bossOcclusion = lineClear(G.pos.x, G.pos.z, bossState.pos.x, bossState.pos.z, 2.6) ? 0 : 0.65; }
      catch { bossOcclusion = 0; }
      getAudio().setWeatherAudio({ type:SET.weather === false ? 'sunny' : weather.type, stage:G.stage, inFight:true }); } // 本地关天气环境事件频率同步回晴
    // minions
    for (const mn of minions) { if (G.state !== 'fight') break; // 同帧已结算小弟不再攻击
      if (mn.dead !== true && mn.dead !== false) mn.dead = false; // 毒字符串 dead 不假死小弟(模型/标记/受击一致)
      const gp = mn.model.group.position;
      if (coopGuest()) { // 客机小弟：快照插值，同款模型动画
        if (mn.dead) { if (mn._slowRing) mn._slowRing.visible = false;
          { const em = mn.model.parts?.eyeMat || mn.model.parts?.eyeMaterial;
            if (em) em.emissiveIntensity *= Math.exp(-dt * 7); } // 死亡眼光熄灭
          mn.deathT = (Number.isFinite(mn.deathT) ? mn.deathT : 0.8) - dt; // 毒 deathT 客机尸体不残留
          mn.model.group.rotation.x = Math.min(1.4, mn.model.group.rotation.x + dt*3);
          if (mn.deathT <= 0) mn.model.group.visible = false; continue; }
        mn.model.group.visible = true;
        if (mn.snap) { mn.hitSlowT = mn.snap.slowT || 0; mn.freezeT = mn.snap.freezeT || 0;
          mn.hitReactT = mn.snap.hitReactT || 0; }
        if (mn.hitReactT > 0) { mn.hitReactT = Math.max(0, mn.hitReactT - dt);
          mn.model.group.rotation.x = -0.16 *
            Math.sin(mn.hitReactT / (mn._hitReactDur || 0.28) * Math.PI); }
        else mn.model.group.rotation.x = 0;
        updateMinionSlowRing(mn);
        if (mn.snap) { const k = 1 - Math.exp(-dt*10);
          const ox = gp.x, oz = gp.z;
          gp.x += (mn.snap.x-gp.x)*k; gp.y += (mn.snap.y-gp.y)*k; gp.z += (mn.snap.z-gp.z)*k;
          let dy = mn.snap.yaw - mn.model.group.rotation.y;
          while (dy > Math.PI) dy -= Math.PI*2; while (dy < -Math.PI) dy += Math.PI*2;
          mn.model.group.rotation.y += dy*k;
          const spd = Math.hypot(gp.x-ox, gp.z-oz) / Math.max(dt, 0.001);
          _minionOpts.speed = Math.min(spd, 4); _minionOpts.attacking = !!mn.snap.atk; mn.model.update(G.time, _minionOpts); }
        continue; }
      if (mn.dead) { if (mn._slowRing) mn._slowRing.visible = false;
        { const em = mn.model.parts?.eyeMat || mn.model.parts?.eyeMaterial;
          if (em) em.emissiveIntensity *= Math.exp(-dt * 7); } // 死亡眼光熄灭
        if (!Number.isFinite(mn.deathT)) mn.deathT = 0.8; // 毒 deathT 尸体永不回收
        mn.deathT -= dt; mn.model.group.rotation.x = Math.min(1.4, mn.model.group.rotation.x + dt*3);
        if (mn.deathT <= 0) { releaseMinion(mn); mn.gone = true; } continue; }
      if (bossState?.dead) { // Boss 死亡演出: 小弟停手停追, 不空挥嘶吼/不刷金币连击
        mn._atkPose = false; if (mn._slowRing) mn._slowRing.visible = false;
        _minionOpts.speed = 0; _minionOpts.attacking = false;
        mn.model.update(G.time, _minionOpts); continue; }
      // 毒坐标/速度/朝向自愈: NaN 此前小弟永久消失站桩 (d NaN 不追不打)
      if (!Number.isFinite(gp.x) || !Number.isFinite(gp.z)) {
        gp.set(bossState?.pos.x ?? 0, 0, bossState?.pos.z ?? -38); collide(gp, 0.9); mn._nav = null; }
      gp.y = 0; // 房主小弟恒贴地, 毒高度不浮空
      mn.speed = 3.46; // 毒大/极小速度同自愈(合法恒定, 不随难度/周目)
      { const legitMax = Math.round(stageDef().hp * DIFF.hp[normDiff(G.diff)] *
          ngFactors().hp / 16);
        mn.max = legitMax; // 毒极小 max 此前小弟一碰就死, 与 Boss 合法公式同口径
        if (!Number.isFinite(mn.hp)) mn.hp = mn.max; // 毒 hp 此前无敌永不死
        mn.hp = clamp(mn.hp, 1, mn.max); }
      if (!Number.isFinite(mn.model.group.rotation.y)) mn.model.group.rotation.y = 0;
      const _mt = (coopHost() && coopRemoteFresh() && !MP.remoteDowned &&
        (MP.downed || Math.hypot(MP.remote.x-gp.x, MP.remote.z-gp.z) < Math.hypot(G.pos.x-gp.x, G.pos.z-gp.z)))
        ? _mtGuest : G.pos; // 倒地者不被小弟索敌, 改追存活者
      if (_mt === _mtGuest) { _mtGuest.x = MP.remote.x; _mtGuest.y = MP.remote.y; _mtGuest.z = MP.remote.z; }
      if (!Number.isFinite(mn.atkCD)) mn.atkCD = 0; // 毒计时器自愈, 不得永不攻击
      if (mn.atkCD < 0) mn.atkCD = 0.6; // 负毒值绕过出生宽限贴脸瞬打: 合法 atkCD 帧首永不为负(圈内扣到<=0同帧重置1.2)
      mn.atkCD = Math.min(mn.atkCD, 1.2); // 大有限毒值同钳(合法上限=攻击间隔1.2)
      if (!Number.isFinite(mn.hitSlowT)) mn.hitSlowT = 0;
      mn.hitSlowT = clamp(mn.hitSlowT, 0, 0.8);
      if (!Number.isFinite(mn.freezeT)) mn.freezeT = 0;
      mn.freezeT = clamp(mn.freezeT, 0, 1.2);
      if (mn.hitSlowT > 0) mn.hitSlowT = Math.max(0, mn.hitSlowT - dt);
      if (mn.freezeT > 0) mn.freezeT = Math.max(0, mn.freezeT - dt);
      updateMinionSlowRing(mn);
      const mSpd = mn.speed * minionSlowMul(mn); // 命中减速只减移动, 攻击冷却不变
      const d = Math.hypot(_mt.x-gp.x, _mt.z-gp.z);
      const mdir = navDir(mn, gp, _mt, 0.9, false, dt);
      { let mdy = Math.atan2(mdir.x, mdir.z) - mn.model.group.rotation.y; // 转向平滑不瞬移
        while (mdy > Math.PI) mdy -= Math.PI*2; while (mdy < -Math.PI) mdy += Math.PI*2;
        mn.model.group.rotation.y += clamp(mdy, -dt*4, dt*4); }
      const _mgx = gp.x, _mgz = gp.z;
      const losOk = lineClear(gp.x, gp.z, _mt.x, _mt.z, 0.3, true);
      let fdy = Math.atan2(_mt.x - gp.x, _mt.z - gp.z) - mn.model.group.rotation.y;
      while (fdy > Math.PI) fdy -= Math.PI*2; while (fdy < -Math.PI) fdy += Math.PI*2;
      const canAtk = d <= 2.6 && (_mt.y ?? 1.72) <= 3.2 && losOk && Math.abs(fdy) <= 1.2; // 背对玩家不攻击: 先转身(atkCD 不消耗), 此前出生朝向随机背身也打
      mn._atkPose = canAtk;
      if (d > 2.6 || !losOk) { const bx = gp.x, bz = gp.z, dir = mdir;
        // 攻击圈内隔墙不站桩: 沿寻路绕墙端; 高处够不着则在圈内等玩家下来
        gp.x += dir.x*mSpd*dt; gp.z += dir.z*mSpd*dt; collide(gp, 0.9);
        if (Math.hypot(gp.x-bx, gp.z-bz) < mSpd*dt*0.35 && (d > 4 || !losOk))
          tangentStep(gp, dir, mSpd, dt, 0.9); // 绕建筑追侧翼玩家，不卡墙
        mn.stepAcc = (mn.stepAcc || 0) + mSpd * dt;
        if (mn.stepAcc > 2.2) { mn.stepAcc = 0; _sndPos.x = gp.x; _sndPos.y = 1; _sndPos.z = gp.z; minionStepSound(d, _sndPos); } }
      else if (canAtk) {
        mn.atkCD -= dt; if (mn.atkCD <= 0) { mn.atkCD = 1.2; mn._atkSeq = (mn._atkSeq || 0) + 1;
        _sndPos.x = gp.x; _sndPos.y = 1.6; _sndPos.z = gp.z; minionScreech('attack', d, _sndPos);
        if (_mt.guest) coopHurtGuest(17.6, gp.x, gp.z); else hurtPlayer(17.6, gp.x, gp.z); } }
      // 小弟互斥与 Boss 占位: 不叠成一团/不穿 Boss 身体
      for (const other of minions) { if (other === mn || other.dead) continue;
        const op = other.model.group.position; let dx = gp.x - op.x, dz = gp.z - op.z;
        let od = Math.hypot(dx, dz);
        if (od < 1.7) { if (od <= 0.01) { dx = 1; dz = 0; od = 1; } // 精确重叠不叠团
          moveCollide(gp, op.x + dx / od * 1.7 - gp.x, op.z + dz / od * 1.7 - gp.z, 0.9); } }
      if (bossState && !bossState.dead) { let dx = gp.x - bossState.pos.x,
          dz = gp.z - bossState.pos.z, bd = Math.hypot(dx, dz);
        if (bd < 3.0) { if (bd <= 0.01) { dx = 1; dz = 0; bd = 1; }
          moveCollide(gp, bossState.pos.x + dx / bd * 3.0 - gp.x,
            bossState.pos.z + dz / bd * 3.0 - gp.z, 0.9); } }
      // 步态随减速放慢且按实际位移: 楔墙时不原地迈步滑行
      _minionOpts.speed = (d > 2.6 || !losOk)
        ? Math.min(mSpd, Math.hypot(gp.x - _mgx, gp.z - _mgz) / Math.max(dt, 0.001)) : 0;
      _minionOpts.attacking = canAtk; mn.model.update(G.time, _minionOpts);
      if (mn.hitReactT > 0) { mn.hitReactT -= dt;
        mn.model.group.rotation.x = -0.16 *
          Math.sin(Math.max(mn.hitReactT,0) / (mn._hitReactDur || 0.28) * Math.PI); }
      else mn.model.group.rotation.x = 0; }
    { let anyGone = false; for (const mn of minions) if (mn.gone) { anyGone = true; break; }
      if (anyGone) minions = minions.filter(mn => !mn.gone); }
    // zones (red circles)
    for (let i=zones.length-1;i>=0;i--) { const z = zones[i]; if (!z) break; // 同帧击杀结算已清圈
      if (![z.x, z.z, z.r, z.dmg, z.t].every(Number.isFinite) ||
          z.r <= 0 || z.r > 20 || z.dmg < 0 || z.dmg > 60 || z.t > 10) {
        releaseZone(z); zones.splice(i, 1); continue; } // 毒红圈静默回收: t=NaN 此前永不爆炸常驻
      z.t -= dt;
      z.mesh.material.opacity = 0.3 + 0.25*Math.abs(Math.sin(G.time*12));
      if (z.t <= 0) { releaseZone(z); zones.splice(i,1);
        explodeZoneVisual(z.x, z.z, z.r, z.kind); // 落地爆炸+专属声(客机同路)
        if (coopHost() && G.state === 'fight' && !bossState?.dead) MP.net.send({ t:'zoneBoom', stage:G.stage, id:z.id, x:z.x, z:z.z, r:z.r, dmg:z.dmg, fx:z.fx }); // 死亡演出红圈只爆视觉不结算客机
        if (!coopGuest() && Math.hypot(G.pos.x-z.x, G.pos.z-z.z) < z.r && G.pos.y < 3) { hurtPlayer(z.dmg, z.x, z.z); applyZoneFx(z.fx); }
        if (G.state !== 'fight') break; } } // 击杀结算后余圈已清, 不再迭代
    // projectiles
    for (let i=projectiles.length-1;i>=0;i--) { const p = projectiles[i];
      if (p.sausage && (![p.from?.x, p.from?.y, p.from?.z, p.to?.x, p.to?.y,
            p.to?.z, p.t, p.dur].every(Number.isFinite) || p.dur <= 0)) {
        releaseProjectile(p); projectiles.splice(i, 1); continue; } // 毒投射物静默回收: dur<0/t=NaN 此前永不落地
      if (p.sausage) { p.dur = clamp(p.dur, 0.05, 10); p.t = clamp(p.t, 0, p.dur);
        p.spin = Number.isFinite(p.spin) ? clamp(p.spin, -20, 20) : 5;
        p.arcH = Number.isFinite(p.arcH) ? clamp(p.arcH, 0, 20) : 9.5;
        // 腊肠链抛物线：旋转翻滚+火焰拖尾，落点与红圈同步爆炸
        p.t += dt; const k = Math.min(p.t / p.dur, 1);
        p.mesh.position.lerpVectors(p.from, p.to, k);
        p.mesh.position.y += Math.sin(k * Math.PI) * (p.arcH ?? 9.5); // 抛物线弧高逐Boss不同
        p.mesh.rotation.x += p.spin * dt; p.mesh.rotation.z += p.spin * 0.6 * dt;
        if (Math.random() < dt * 22) burst(p.mesh.position, p.eagle ? 0xcfeaff : p.sun ? 0xffa03a : p.honey ? 0xf2c86a : p.ice ? 0xe8f4fa : p.venom ? 0x9ae04a : p.coffee ? 0xdfe8ea : 0xff8a2a, 2, 1.2);
        if (k >= 1) { burst(_offY(p.to,0.5), p.eagle ? 0x5c7a8a : p.sun ? 0xc85a06 : p.honey ? 0x9a5a34 : p.ice ? 0xffffff : p.venom ? 0x5a9a22 : p.coffee ? 0x3d2412 : 0x8a3a1e, 22, 8);
          burst(_offY(p.to,0.5), p.eagle ? 0xa8dcf0 : p.sun ? 0xffc23a : p.honey ? 0xe8a81c : p.ice ? 0x9fd8ee : p.venom ? 0xc8ff5a : p.coffee ? 0xe8f0f2 : 0xffa03a, 18, 10);
          releaseProjectile(p); projectiles.splice(i,1); } // 爆炸声/伤害由同步红圈结算
        continue; }
      if (![p.vel?.x, p.vel?.y, p.vel?.z, p.life, p.dmg,
          p.mesh.position.x, p.mesh.position.z].every(Number.isFinite)) {
        releaseProjectile(p); projectiles.splice(i, 1); continue; } // 毒投射物回收: life/vel NaN 此前永不落地常驻
      p.mesh.position.addScaledVector(p.vel, dt); p.life -= dt;
      if (p.mesh.position.distanceTo(G.pos) < 1.1) { hurtPlayer(p.dmg, p.mesh.position.x, p.mesh.position.z); p.life = 0;
        skillImpactSound(p.mesh.position.x, p.mesh.position.z, 0.45, 'sausage'); }
      else if (p.life <= 0) { // 技能弹砸到远处才响，释放时无声
        burst(p.mesh.position, 0xff7722, 10, 5);
        skillImpactSound(p.mesh.position.x, p.mesh.position.z, 0.3, 'sausage'); }
      if (p.life <= 0) { releaseProjectile(p); projectiles.splice(i,1); } }
    if ((frames%5)===0) drawMinimap(); // 小地图12Hz足够, 省CPU
    if ((frames & 15) === 0) updateHUD();
  }
  for (const tr of tracers) if (tr.life > 0) { tr.life -= fdt;
    tr.mesh.material.opacity = Math.max(0, tr.life/0.09) * 0.75;
    if (tr.life <= 0) tr.mesh.visible = false; }
  for (const sh of shells) if (sh.life > 0) { sh.life -= fdt;
    sh.vel.y -= 9.8*fdt; sh.mesh.position.addScaledVector(sh.vel, fdt);
    if (sh.mesh.position.y < 0.03) { if (sh.vel.y < -1.2 && !sh.landed) { sh.landed = true;
        ensureAudio(); getAudio().shellLand(sh.weapon ?? G.weapon, sh.mesh.position); }
      sh.mesh.position.y = 0.03; sh.vel.y *= -0.35; sh.vel.x *= 0.6; sh.vel.z *= 0.6; }
    sh.mesh.rotation.x += sh.rot.x*fdt; sh.mesh.rotation.z += sh.rot.z*fdt;
    if (sh.life <= 0) sh.mesh.visible = false; }
  updateWeather(fdt);
  // particles always (暂停冻结)
  for (let i=particles.length-1;i>=0;i--) { const p = particles[i]; p.life -= fdt;
    const arr = p.mesh.geometry.attributes.position.array;
    for (let k = 0; k < p.vel.length; k++) { const v = p.vel[k]; v.y -= 9*fdt; arr[k*3]+=v.x*fdt; arr[k*3+1]+=v.y*fdt; arr[k*3+2]+=v.z*fdt; }
    p.mesh.geometry.attributes.position.needsUpdate = true;
    p.mesh.material.opacity = clamp(p.life/0.8, 0, 1);
    if (p.life <= 0) { scene.remove(p.mesh); p.mesh.geometry.dispose(); p.mesh.material.dispose(); particles.splice(i,1); } }
  // fx: fireballs / shockwaves / pillars expand + fade; flash lights decay
  for (let i=fx.length-1;i>=0;i--) { const f = fx[i]; f.life -= fdt;
    const k = 1 - Math.max(f.life, 0) / f.max;
    f.mesh.scale.copy(f.baseScale).multiplyScalar(1 + k * f.grow);
    f.mesh.material.opacity = f.baseOpacity * Math.pow(1 - k, 1.4);
    if (f.life <= 0) { scene.remove(f.mesh); f.mesh.geometry.dispose();
      f.mesh.material.dispose(); fx.splice(i,1); } }
  flashLight.intensity *= Math.exp(-fdt * 14);
  if (muzzleT > 0) { muzzleT -= fdt;
    for (const m of muzzleFlash.userData.mats) m.opacity = Math.max(0, muzzleT / 0.085) * 0.8 * (m.userData.op ?? 1);
    if (muzzleT <= 0) muzzleFlash.visible = false; }
  muzzleLight.intensity *= Math.exp(-fdt * 42);
  // camera + weapon
  G.shake = clamp(finNum(G.shake), 0, 0.5) * Math.exp(-fdt*7); // 震屏暂停冻结+毒大值钳制
  camera.position.set(G.pos.x+(Math.random()-.5)*G.shake*0.12, G.pos.y+(Math.random()-.5)*G.shake*0.1, G.pos.z);
  { // 受伤红晕+视野模糊+低血脉动/心跳/喘息
    const low = G.state === 'fight' && !curScreen && G.hp < 90;
    const pulse = low ? 0.34 + Math.sin(G.time * 5.2) * 0.16 : 0;
    const _ho = (curScreen ? 0 :
      Math.max(clamp(G.hurtT / 0.55, 0, 1) * 0.9, pulse)).toFixed(2); // 红闪不盖暂停/商店屏
    if (_ho !== _lastHurtOp || _elHurt.style.opacity !== _ho) { _lastHurtOp = _ho; _elHurt.style.opacity = _ho; } // clearHurtFx 外部清零后同值不被缓存吞掉
    const blur = curScreen ? 0 : G.hurtT > 0.08 ? 1.4 : low ? 0.7 : 0;
    const filt = blur ? `blur(${blur}px) saturate(1.15)` : '';
    if (renderer.domElement.style.filter !== filt) renderer.domElement.style.filter = filt;
    if (G.state === 'fight' && (low || G.hurtT > 0)) {
      breathT -= dt; if (breathT <= 0) { breathT = low ? 0.85 : 1.3; breathSound(low); }
      if (low) { heartT -= dt; if (heartT <= 0) { heartT = 0.82; heartbeatSound(); } } }
  }
  const animDt = G.state === 'pause' ? 0 : dt; // 单机暂停冻结枪/ADS/后坐/人物剪辑, 恢复不跳变 (联机界面暂停 state=fight 不冻共享世界)
  if (animDt > 0) updateAdsState(animDt);
  G.bloom = finNum(G.bloom) * Math.exp(-animDt * 5);
  const _ct = `translate(-50%,-50%) scale(${(1 + G.bloom * 0.9 + (G.ads ? -0.25 : 0)).toFixed(3)})`;
  if (_ct !== _lastCrossTf) { _lastCrossTf = _ct; _elCross.style.transform = _ct; }
  camera.rotation.set(G.pitch + G.recoilPitch, G.yaw + G.recoilYaw, (typeof SET !== 'undefined' && SET.lowhp && G.hp < 75 && G.state==='fight' ? 0.045 : 0), 'YXZ'); // 翻滚视角保持水平不倾斜
  if (Math.abs(camera.fov-(window.__lastFov||0))>0.01){camera.updateProjectionMatrix();window.__lastFov=camera.fov;}
  const wm = animDt > 0 ? updateWeaponView(animDt) : weaponModels[(G.switchT > 0 && !G.switchSwapped) ? G.switchFrom : G.weapon];
  // protagonist model kept for co-op teammate/death; own view is first-person only (fpBody legs/torso looking down)
  if (player) {
    const pState = _playerOpts;
    pState.speed = G.state === 'fight' ? moveSpeed : 0;
    pState.dirF = G.moveDirF; pState.dirS = G.moveDirS;
    pState.ads = G.ads; pState.paper = false; pState.weapon = G.weapon;
    pState.sprint = G.state === 'fight' && moveSpeed > 6; pState.hurt = clamp(G.hurtT / 0.4, 0, 1);
    pState.dead = G.state === 'result' && G.hp <= 0; pState.down = false; pState.vy = G.vy;
    pState.recoil = clamp(G.recoilGun, 0, 1); pState.switching = G.switchT > 0;
    pState.reloading = G.reloadT > 0 ? 1 - G.reloadT / (G.reloadDur || stats(G.weapon).rl) : 0;
    pState.roll = G.rollT > 0; pState.airborne = G.pos.y > 1.74;
    pState.reloadDur = G.reloadDur;
    player.group.position.set(G.pos.x, G.pos.y - 1.72, G.pos.z);
    player.group.rotation.y = G.yaw;
    player.group.rotation.x = G.rollT > 0 ? Math.sin((0.45-G.rollT)/0.45*Math.PI) * -1.9 : 0;
    player.group.visible = false; // first-person only: full body never shown to self
    // 不可见全身模型不逐帧更新步态(联机队友另建实例), 省CPU
    fpBody.group.position.set(G.pos.x, G.pos.y - 1.72, G.pos.z);
    fpBody.group.rotation.y = G.yaw;
    fpBody.group.visible = G.state === 'fight';
    if (animDt > 0) { fpBody.update(G.time, pState);
      if (window.__rwApi) window.__rwApi.update(animDt, pState); }
    if (wm) wm.visible = SHOT !== 'feet';
  }
  const scoped = G.ads && G.weapon === 2 && G.state === 'fight'
    && G.boltT <= 0.02 && G.reloadT <= 0 && G.adsAmt > 0.85; // 拉栓退镜,回镜到位才显示倍镜
  const _sd2 = scoped && !curScreen ? 'block' : 'none';
  if (_sd2 !== _lastScope) { _lastScope = _sd2; _elScope.style.display = _sd2; }
  const _co = (G.ads && G.weapon !== 4) ? '0' : '1'; // 步枪红点/霰弹机瞄/狙击倍镜/激光青环自带准星, ADS 只留一个; 冰冻无瞄具准星, 保留居中 HUD 准心
  if (_co !== _lastCrossOp) { _lastCrossOp = _co; _elCross.style.opacity = _co; }
  if (wm && scoped) wm.visible = false; // 倍镜内不挡目标
  if (window.__birds) for (let i = 0; i < window.__birds.length; i++) { const b = window.__birds[i];
    const a = G.time*0.05 + i*0.7;
    b.position.set(Math.cos(a)*95, 44+Math.sin(G.time+i)*2.5, Math.sin(a)*95);
    b.rotation.y = -a; }
  if (window.__smoke) for (let i = 0; i < window.__smoke.length; i++) { const sm = window.__smoke[i];
    sm.position.y += fdt*0.55; sm.position.x += fdt*0.35; // 烟柱暂停冻结
    if (sm.position.y > 36) sm.position.y = 17; }
  // sun shadow follows player
  sun.position.set(G.pos.x-45, 62, G.pos.z-55); sun.target.position.copy(G.pos);
  rim.position.set(G.pos.x+30,20,G.pos.z-45); rim.target.position.copy(G.pos); lightningLight.position.set(G.pos.x+20,80,G.pos.z-30); lightningLight.target.position.copy(G.pos);
  renderer.shadowMap.needsUpdate = (frames % ((currentCfg||QUALITY[quality]).shadowEvery || 1)) === 0;
  renderer.info.autoReset = false; renderer.info.reset();
  if (!Number.isFinite(sun.intensity) || !Number.isFinite(renderer.toneMappingExposure)) { sun.intensity = 3; renderer.toneMappingExposure = 0.95; } // 防黑屏兜底
  // UI 屏(暂停/商店/结算/图鉴/选难度/介绍)与加载屏已有不透明底, 不再全屏渲染
  // 场景叠加 GPU 峰值(商店买东西时主画面+预览双渲是显存中断元凶之一)
  const uiCovered = !!curScreen; // 菜单海报不透明, 同样不渲染场景(此前菜单全速渲整关, 纯耗电发热)
  if (!ctxLost && !uiCovered) { if ((currentCfg||QUALITY[quality]).bloom) composer.render(); else renderer.render(scene, camera); }
  frames++; const now = performance.now();
  if (now - fpsT > 500) { const span = now - fpsT;
    fps = Math.round(frames*1000/span); frames = 0; fpsT = now;
    const info = renderer.info.render;
    if ($('stats').style.display !== 'none') // 隐藏时不写 DOM(此前每0.5s无谓写)
      $('stats').textContent = `${quality} · ${fps} FPS\ncalls ${info.calls}\ntris ${(info.triangles/1000).toFixed(0)}k`;
    window.__stats = { quality, fps, calls:info.calls, triangles:info.triangles };
    // 只采样实际渲染的开放战斗帧: 加载/uiPause/商店等 UI 屏主画面未渲染,
    // fps 不代表战斗负载(曾在加载屏与联机暂停中误降档); 长间隔窗口
    // (切后台/长卡顿回来)帧数被稀释同样不采样
    if (G.state === 'fight' && !curScreen && !ctxLost && span <= 2000)
      autoQualityStep(fps); }
  if (SHOT && ++shotFrames === 14) window.__ready = true;
}

// ---------------- settings (六页) / shop / codex ----------------
let SET = { sens:1, fov:72, vol:0.8, ambVol:0.7, musicVol:0.5, sfxVol:0.9, bossVol:0.9, bossVoiceVol:1, bossAttackVol:1, spatialAudio:true, muted:false, gyro:false, gyroSens:1, invX:false, invY:false,
  aimAssist:1, crosshair:0, music:true, sfx:true, vibrate:true, dmgnum:true,
  fps:false, lowhp:true, colorblind:false, weather:true, autoQ:true };
try { const _set = JSON.parse(lsGet('tyrant_mf_settings') || '{}');
  if (_set && typeof _set === 'object' && !Array.isArray(_set))
    for (const k of Object.keys(SET)) if (k in _set) SET[k] = _set[k]; // 只认已知键: 未知毒垃圾不永久占盘(配额满后设置静默不落盘)
} catch {}
function healSettings() { const _n = (k, lo, hi, d, step) => { const raw = SET[k];
    // 只认数字/数字字符串(null/布尔/数组/对象回默认), 再量化到滑杆步进:
    // 离步进毒值(sens1.03/fov72.6/vol0.37)此前滑杆位置/数值标签/生效/落盘四处不一致
    const v = (typeof raw === 'number' || (typeof raw === 'string' && raw.trim() !== ''))
      ? Number(raw) : NaN;
    let out = Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
    out = Math.min(hi, Math.max(lo, Math.round(out / step) * step));
    SET[k] = step >= 1 ? Math.round(out) : +out.toFixed(2); };
  // 钳制范围与步进与设置滑杆一致, 毒值不再出现滑杆满格但生效超格(fov110/Boss1.5)
  _n('sens', .3, 3, 1, .05); _n('fov', 60, 100, 72, 1); _n('vol', 0, 1, .8, .05);
  _n('ambVol', 0, 1, .7, .05); _n('musicVol', 0, 1, .5, .05); _n('sfxVol', 0, 1, .9, .05);
  _n('bossVol', 0, 1, .9, .05); _n('bossVoiceVol', 0, 1, 1, .05); _n('bossAttackVol', 0, 1, 1, .05);
  _n('gyroSens', .3, 3, 1, .05);
  { const aa = (typeof SET.aimAssist === 'number' ||
      (typeof SET.aimAssist === 'string' && SET.aimAssist.trim() !== ''))
      ? Number(SET.aimAssist) : NaN; // 数字字符串与滑杆字段同口径("2"->强, true->默认中)
    SET.aimAssist = [0,1,2].includes(aa) ? aa : 1; }
  SET.crosshair = (SET.crosshair === true || SET.crosshair === 1 ||
      SET.crosshair === 'true' || SET.crosshair === '1') ? 1 : 0; // 'false'/'0' 不再字符串真值误开十字
  // 布尔毒值归一: 0/'false'=关, 1/'true'=开, 其余垃圾回该项默认, 标签与生效同源
  // (原 music:0 标签关但 musicOn 真; weather:'false' 字符串真值误开)
  const _bd = { spatialAudio:true, muted:false, gyro:false, invX:false, invY:false,
    music:true, sfx:true, vibrate:true, dmgnum:true, fps:false, lowhp:true,
    colorblind:false, weather:true, autoQ:true };
  for (const k of Object.keys(_bd)) { const raw = SET[k];
    SET[k] = (raw === true || raw === 1 || raw === 'true' || raw === '1') ? true
      : (raw === false || raw === 0 || raw === 'false' || raw === '0') ? false : _bd[k]; } }
healSettings(); // 冷启动归一; 运行时毒值(灵敏度999/NaN)保存前同口径自愈, 不毒化存档/标签
sens = SET.sens; volume = SET.vol;
function saveSet() { healSettings(); sens = SET.sens;
  lsSet('tyrant_mf_settings', JSON.stringify(SET)); }
function applySettings() { healSettings();
  sens = SET.sens; volume = SET.sfx ? SET.vol : 0; syncAudioVolumes();
  $('sens').value = SET.sens; $('fov').value = SET.fov; $('vol').value = Math.min(1, SET.vol); $('amb-vol').value = SET.ambVol ?? 0.7;
  $('music-vol').value = SET.musicVol ?? 0.5; $('sfx-vol').value = SET.sfxVol ?? 0.9; $('boss-vol').value = SET.bossVol ?? 0.9;
  $('boss-voice-vol').value = SET.bossVoiceVol ?? 1; $('boss-attack-vol').value = SET.bossAttackVol ?? 1; syncBossAudioSettings();
  $('set-vol-label').textContent = lang==='zh' ? '主音量' : 'Master';
  $('set-musicvol-label').textContent = lang==='zh' ? '音乐音量' : 'Music Volume';
  $('set-sfxvol-label').textContent = lang==='zh' ? '音效音量' : 'SFX Volume';
  $('set-amb-label').textContent = lang==='zh' ? '环境音量' : 'Ambience Volume';
  $('set-bossvol-label').textContent = lang==='zh' ? 'Boss音量' : 'Boss Volume';
  $('set-bossvoice-label').textContent = lang==='zh' ? 'Boss呼吸咆哮' : 'Boss Voice';
  $('set-bossattack-label').textContent = lang==='zh' ? 'Boss攻击音量' : 'Boss Attack';
  $('gyro-sens').value = SET.gyroSens;
  for (const [id, v] of [['sens-val', SET.sens], ['gyro-sens-val', SET.gyroSens],
                         ['fov-val', SET.fov], ['vol-val', Math.min(1,SET.vol)], ['amb-vol-val', SET.ambVol ?? 0.7], ['music-vol-val', SET.musicVol ?? 0.5], ['sfx-vol-val', SET.sfxVol ?? 0.9], ['boss-vol-val', SET.bossVol ?? 0.9], ['boss-voice-vol-val', SET.bossVoiceVol ?? 1], ['boss-attack-vol-val', SET.bossAttackVol ?? 1]]) {
    const el = $(id); if (el) el.textContent = (+v).toFixed(id === 'fov-val' ? 0 : 2) + (id.endsWith('sens-val') ? 'x' : ''); }
  const onoff = v => lang==='zh' ? (v?'开':'关') : (v?'On':'Off');
  $('set-gyro').textContent = (lang==='zh'?'陀螺仪：':'Gyro: ') + onoff(SET.gyro);
  $('set-gyro-invx').textContent = (lang==='zh'?'陀螺仪左右：':'Gyro L/R: ') + (SET.invX?(lang==='zh'?'反转':'Inv'):(lang==='zh'?'正常':'Normal'));
  $('set-gyro-invy').textContent = (lang==='zh'?'陀螺仪上下：':'Gyro U/D: ') + (SET.invY?(lang==='zh'?'反转':'Inv'):(lang==='zh'?'正常':'Normal'));
  $('set-aimassist').textContent = (lang==='zh'?'辅助瞄准：':'Aim Assist: ') + (lang==='zh'?['关','中','强']:['Off','Mid','Strong'])[SET.aimAssist];
  $('set-crosshair').textContent = (lang==='zh'?'准星：':'Crosshair: ') + (SET.crosshair?(lang==='zh'?'十字':'Cross'):(lang==='zh'?'圆':'Circle'));
  $('set-music').textContent = (lang==='zh'?'音乐：':'Music: ') + onoff(SET.music);
  $('set-sfx').textContent = (lang==='zh'?'音效：':'SFX: ') + onoff(SET.sfx);
  $('set-mute').textContent = (lang==='zh'?'静音：':'Mute: ') + onoff(!!SET.muted);
  $('set-spatial').textContent = (lang==='zh'?'空间音频：':'Spatial Audio: ') + onoff(SET.spatialAudio !== false);
  $('set-vibrate').textContent = (lang==='zh'?'震动：':'Vibration: ') + onoff(SET.vibrate);
  $('set-dmgnum').textContent = (lang==='zh'?'伤害数字：':'Damage Numbers: ') + onoff(SET.dmgnum);
  $('set-fps').textContent = (lang==='zh'?'帧率显示：':'FPS: ') + onoff(SET.fps);
  $('set-lowhp').textContent = (lang==='zh'?'低血倾斜：':'Low-HP Tilt: ') + onoff(SET.lowhp);
  $('set-colorblind').textContent = (lang==='zh'?'色盲模式：':'Colorblind: ') + onoff(SET.colorblind);
  const wEl = $('set-weather'); if (wEl) wEl.textContent = (lang==='zh'?'天气系统：':'Weather: ') + onoff(SET.weather !== false);
  const aqEl = $('set-autoq'); if (aqEl) aqEl.textContent = (lang==='zh'?'自适应画质：':'Auto Quality: ') + onoff(SET.autoQ !== false);
  document.querySelectorAll('[data-setpage]').forEach(b => {
    const names = lang === 'zh' ? ['操作','陀螺仪','键位布局','画面','声音','系统存档']
                                : ['Controls','Gyro','Keys/Layout','Graphics','Audio','System/Save'];
    b.textContent = names[+b.dataset.setpage] || b.textContent; });
  $('stats').style.display = SET.fps ? '' : 'none';
  $('crosshair').classList.toggle('circle', !SET.crosshair); // 圆=环+中心点, 十字=四线(原只改borderRadius, 元素无边框不可见)
  document.body.style.filter = SET.colorblind ? 'saturate(0.55) hue-rotate(28deg)' : '';
  saveSet();
}
document.querySelectorAll('[data-setpage]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('[data-setpage]').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('.setpage').forEach(pg =>
    pg.classList.toggle('hidden', pg.dataset.page !== b.dataset.setpage)); }));
const toggleSet = (id, key, after) => $(id).addEventListener('click', () => {
  healSettings(); SET[key] = !SET[key]; applySettings(); after?.(); }); // 毒布尔先归一再翻转, 显示与生效同源
toggleSet('set-gyro','gyro', async () => { gyroSeen = false; // 重新开启重新验数据, 不吃旧状态
  gyroReset(); // 快速关开不吃关期间姿态差: 此前首事件按旧基准跳视角
  if (!SET.gyro) { gyroNoteKind = ''; $('gyro-note').textContent = ''; return; }
  if (typeof DeviceOrientationEvent !== 'undefined' &&
      DeviceOrientationEvent.requestPermission)
    try { const r = await DeviceOrientationEvent.requestPermission();
      if (r !== 'granted') { gyroNoteKind = 'denied';
        $('gyro-note').textContent = lang==='zh'
          ? '陀螺仪权限被拒绝：触摸拖动仍可瞄准，可在浏览器设置里允许传感器。'
          : 'Gyro permission denied: touch drag still works; allow sensors in browser settings.'; }
      else if (gyroNoteKind === 'denied') { gyroNoteKind = '';
        $('gyro-note').textContent = ''; }
    } catch {} });
toggleSet('set-gyro-invx','invX'); toggleSet('set-gyro-invy','invY');
toggleSet('set-music','music'); toggleSet('set-sfx','sfx'); toggleSet('set-mute','muted'); toggleSet('set-spatial','spatialAudio');
toggleSet('set-vibrate','vibrate'); toggleSet('set-dmgnum','dmgnum');
toggleSet('set-fps','fps'); toggleSet('set-weather','weather'); toggleSet('set-autoq','autoQ'); toggleSet('set-lowhp','lowhp'); toggleSet('set-colorblind','colorblind');
$('set-aimassist').addEventListener('click', () => { healSettings(); SET.aimAssist = (SET.aimAssist+1)%3; applySettings(); });
$('set-crosshair').addEventListener('click', () => { healSettings(); SET.crosshair = 1-SET.crosshair; applySettings(); });
$('fov').addEventListener('input', e => { SET.fov = +e.target.value; $('fov-val').textContent = SET.fov; saveSet(); });
$('gyro-sens').addEventListener('input', e => { SET.gyroSens = +e.target.value; $('gyro-sens-val').textContent = SET.gyroSens.toFixed(2) + 'x'; saveSet(); });
$('sens').addEventListener('input', e => { SET.sens = +e.target.value; sens = SET.sens; $('sens-val').textContent = SET.sens.toFixed(2) + 'x'; saveSet(); });
$('vol').addEventListener('input', e => { SET.vol = +e.target.value; volume = SET.sfx ? SET.vol : 0; $('vol-val').textContent = SET.vol.toFixed(2); syncAudioVolumes(); saveSet(); });
$('amb-vol').addEventListener('input', e => { SET.ambVol = +e.target.value; $('amb-vol-val').textContent = SET.ambVol.toFixed(2); syncAudioVolumes(); saveSet(); });
for (const [id, key] of [['music-vol','musicVol'],['sfx-vol','sfxVol'],['boss-vol','bossVol'],['boss-voice-vol','bossVoiceVol'],['boss-attack-vol','bossAttackVol']])
  $(id).addEventListener('input', e => { SET[key] = +e.target.value; $(id+'-val').textContent = SET[key].toFixed(2); syncAudioVolumes(); syncBossAudioSettings(); saveSet(); });
// 陀螺仪：沿用旧版真机验证算法——横屏原始轴增量，alpha=左右转头，gamma=上下俯仰，
// 两轴独立叠加（触摸拖动可同时用）；增量按事件间隔钳制防尖峰，停顿>120ms丢弃防瞬移。
let gyroPrevAlpha = null, gyroPrevGamma = null, gyroLastT = 0;
// 度数取模归一: 此前 while 逐圈减, 极大角度毒值可挂死主线程数秒
function gyroDelta(cur, prev, dtMs) {
  if (!Number.isFinite(cur) || !Number.isFinite(prev)) return 0;
  const deg = ((cur - prev + 540) % 360 + 360) % 360 - 180;
  const d = deg * Math.PI / 180;
  const max = Math.max(0.05, Math.min(0.35, dtMs / 1000 * 4.2));
  return Math.max(-max, Math.min(max, d)); }
function gyroReset() { gyroPrevAlpha = null; gyroPrevGamma = null; gyroLastT = 0; }
addEventListener('visibilitychange', () => { getAudio().handleVisibility(document.hidden); if (document.hidden) { gyroReset(); resetInputs(); persist();
  if (G.state === 'fight') pauseGame(); } // 切后台自动暂停+存档+清卡键
  else resize(); }); // 回前台对齐后台期间变化的视口(旋转/地址栏), 不等下一次 resize 事件
addEventListener('blur', () => { gyroReset(); resetInputs();
  if (G.state === 'fight') pauseGame(); }); // 失焦(切App/通知)同切后台, 防回来卡开火/卡摇杆
addEventListener('pagehide', () => { resetInputs(); persist(); }); // 退出保存当前状态
setInterval(() => { if (G.state === 'fight') persist(); }, 20000); // 自动保存进度
addEventListener('orientationchange', gyroReset);
addEventListener('deviceorientation', e => { if (!SET.gyro || e.alpha === null) return;
  const gamma = e.gamma === null || e.gamma === undefined ? 0 : e.gamma;
  if (!Number.isFinite(e.alpha) || !Number.isFinite(gamma)) { gyroReset(); return; } // 毒传感器值不毒化视角
  const now = performance.now();
  if (gyroPrevAlpha === null || G.state !== 'fight' || inputBlocked() ||
      now - gyroLastT > 120) { // 暂停/菜单/联机设置阶段不转视角, 只刷新基准
    gyroPrevAlpha = e.alpha; gyroPrevGamma = gamma; gyroLastT = now; return; }
  const dtMs = now - gyroLastT; gyroLastT = now;
  const orient = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  const landscapeFlip = (orient === 270 || orient === -90) ? -1 : 1;
  const dAlpha = gyroDelta(e.alpha, gyroPrevAlpha, dtMs);
  const dGamma = gyroDelta(gamma, gyroPrevGamma, dtMs);
  gyroPrevAlpha = e.alpha; gyroPrevGamma = gamma;
  const gs = Number.isFinite(SET.gyroSens) ? clamp(SET.gyroSens, .3, 3) : 1;
  let dy = dAlpha * gs;                                 // 陀螺仪灵敏度滑杆实时生效
  let dp = -dGamma * gs * landscapeFlip;
  if (SET.invX) dy = -dy;
  if (SET.invY) dp = -dp;
  G.yaw += dy;
  G.yaw = Math.atan2(Math.sin(G.yaw), Math.cos(G.yaw));
  G.pitch = clamp(G.pitch + dp, -1.02, 1.15); });
// shop + 武器工作台（2.0，无配件槽：配件本阶段不做）
const SHOP = [ // 用户规则:血量/护甲有上限满了不能买,子弹购买无上限
  { name:['步枪弹药','Rifle Ammo'], price:150, ammo:0, amt:60 },
  { name:['霰弹枪弹药','Shotgun Ammo'], price:180, ammo:1, amt:24 },
  { name:['狙击枪弹药','Sniper Ammo'], price:225, ammo:2, amt:15 },
  { name:['激光枪弹药','Laser Ammo'], price:195, ammo:3, amt:40 },
  { name:['冰冻枪弹药','Freeze Ammo'], price:195, ammo:4, amt:30 },
  { name:['医疗箱','Medkit'], price:225, amt:120, // 菜单/通关结算买医疗箱必浪费(进关恒满血300), 直接禁用明示
    full:()=>lifeNum(G.hp, 300)>=300 || MP.downed || shopReturn==='menu' ||
      (shopReturn==='result' && G.lastWin),
    fn:()=>G.hp=Math.min(300,clamp(lifeNum(G.hp),0,300)+120) }, // 毒负血不吃交付
  { name:['护甲','Armor'], price:150, amt:60, full:()=>lifeNum(G.armor)>=100 || MP.downed, // 倒地买甲绕过救援, 与医疗箱同门控
    fn:()=>G.armor=Math.min(100,clamp(lifeNum(G.armor),0,100)+60) },
];
let shopTab = 0, shopReturn = 'menu', shopWeapon = 0, preview = null;
// 工作台预览只用一个 WebGL 上下文(单 canvas+单 renderer 全程复用):
// 旧实现每次 renderShop(每次购买/选枪)新建 renderer 且 stopPreview 只取消
// RAF 使 tick 里的 dispose 永不执行, 上下文泄漏累积到浏览器上限后把主画面
// 上下文回收 -> 商店买东西突然跳显存中断屏。
let previewCanvas = null, previewRenderer = null, previewScene = null, previewWrap = null;
function stopPreview() { if (preview) { cancelAnimationFrame(preview.raf); preview = null; } }
async function mountPreview(wi) {
  stopPreview();
  try {
    if (!buildWeapon) { const wep = await import('./models/weapons.js?v=20270101-1209');
      buildWeapon = wep.buildWeapon; }
    if (curScreen !== 'shop' || shopTab !== 1) return;
    // renderShop 先建 previewCanvas 占位, 这里不能以 canvas 是否存在判初始化:
    // 旧条件跳过 renderer 创建后 previewRenderer.setSize 空指针被 catch 吞掉,
    // 工作台预览从未渲染。以 renderer 为准, canvas 缺失才补建。
    if (!previewRenderer) {
      if (!previewCanvas) { previewCanvas = document.createElement('canvas');
        previewCanvas.style.cssText = 'flex:none;width:min(320px,86vw);height:160px;background:radial-gradient(ellipse at 50% 60%,rgba(227,179,78,.18),rgba(0,0,0,.35));border:1px solid rgba(227,179,78,.5)'; }
      previewRenderer = new THREE.WebGLRenderer({ canvas: previewCanvas, antialias:true, alpha:true });
      previewRenderer.setPixelRatio(Math.min(safeDpr(), 1.5));
      previewScene = new THREE.Scene();
      previewScene.add(new THREE.HemisphereLight(0xfff2dd, 0x40342a, 1.6));
      const key = new THREE.DirectionalLight(0xffe2b0, 2.6); key.position.set(2, 3, 3); previewScene.add(key);
      const rim2 = new THREE.DirectionalLight(0x9fc4e8, 1.4); rim2.position.set(-3, 1, -2); previewScene.add(rim2);
      window.__previewCtx = 1; }
    const canvas = previewCanvas;
    previewRenderer.setPixelRatio(Math.min(safeDpr(), 1.5)); // DPR 变化后重开预览对齐
    previewRenderer.setSize(canvas.clientWidth || 300, canvas.clientHeight || 150, false);
    if (previewWrap) { previewScene.remove(previewWrap); disposeObject(previewWrap); previewWrap = null; }
    const model = buildWeapon(wi);
    if (model.userData.hands) { model.userData.hands.sup.visible = false; model.userData.hands.fire.visible = false; } // 预览只看枪
    const bb = new THREE.Box3().setFromObject(model), c = bb.getCenter(new THREE.Vector3()),
          size = bb.getSize(new THREE.Vector3());
    model.position.sub(c); const wrap = new THREE.Group(); wrap.add(model);
    wrap.scale.setScalar(2.1 / Math.max(size.x, size.y, size.z, 0.01));
    wrap.rotation.set(0.12, -0.7, 0); previewScene.add(wrap); previewWrap = wrap;
    const cam = new THREE.PerspectiveCamera(38, (canvas.clientWidth||300)/(canvas.clientHeight||150), 0.05, 20);
    cam.position.set(0, 0.35, 2.6); cam.lookAt(0, 0, 0);
    const pv = { raf:0 }; preview = pv;
    const tick = () => { if (preview !== pv || !canvas.isConnected) return; // renderer 复用不 dispose
      const cw = canvas.clientWidth || 300, ch = canvas.clientHeight || 150;
      const pr = Math.min(safeDpr(), 1.5);
      if (previewRenderer.getPixelRatio() !== pr) previewRenderer.setPixelRatio(pr);
      if (canvas.width !== Math.round(cw * pr) || canvas.height !== Math.round(ch * pr)) {
        previewRenderer.setSize(cw, ch, false); cam.aspect = cw / ch;
        cam.updateProjectionMatrix(); } // 开着商店旋转/DPR 变化背板跟随不拉伸
      wrap.rotation.y += 0.012; previewRenderer.render(previewScene, cam);
      pv.raf = requestAnimationFrame(tick); };
    tick();
  } catch { /* 预览失败不挡强化 */ }
}
function renderShop() {
  $('shop-title').textContent = shopTab === 1
    ? (lang==='zh' ? '武器工作台' : 'Weapon Workbench')
    : (lang==='zh' ? '商店' : 'Shop');
  $('shop-gold').textContent = `${t('gold')} ${dispGold(G.gold)}`;
  document.querySelectorAll('[data-shoptab]').forEach((x, i) =>
    x.textContent = lang==='zh' ? ['补给','武器工作台'][i] : ['Supply','Workbench'][i]);
  const box = $('shop-items'); box.innerHTML = '';
  const mk = (label, price, fn, dis, guard) => { const b = document.createElement('button');
    b.className = 'btn small cut';
    // 金币不足明示(此前只有灰按钮, 分不清是锁定/满值还是没钱); 锁定/满值已有各自文案不叠加
    const poor = !dis && Number.isFinite(Number(price)) &&
      !(Number.isFinite(G.gold) && G.gold >= Number(price));
    b.textContent = `${label}${poor ? (lang==='zh' ? ' 金币不足' : ' Not enough gold') : ''} · ${price}`;
    // 有限化: NaN 金币此前显示 0 却按钮可用、点击免费交付且金币变 NaN
    const priceNum = Number(price);
    const affordable = () => Number.isFinite(priceNum) && Number.isFinite(G.gold) && G.gold >= priceNum;
    b.disabled = dis || !affordable();
    let bought = false;
    b.onclick = () => { if (bought || dis || !affordable()) return;
      // 陈旧节点重验当前状态: 重渲染后旧钮(已满/已锁定/等级已变)不得按旧价再扣再发
      if (guard && !guard()) { renderShop(); return; }
      bought = true; b.disabled = true; G.gold = dispGold(G.gold) - priceNum; // 连点旧节点不重复扣款; 超上限毒金币按显示口径扣, 不免费买
      audioLog.push({ kind:'shop-buy', t:performance.now() });
      beep(880, 1318, 0.12, 'sine', 0.12); // 购买/强化确认声(原商店全程无声)
      const hp0 = G.hp, ar0 = G.armor, res0 = [...G.reserve]; fn();
      // 死亡/重开快照同步购买增量: 否则暂停或死亡结算页买的弹药/血甲会被快照恢复吞掉(金币白花)
      if (G.snapshot && G.snapshot.stage === G.stage) {
        // 快照毒基数不按满值默认过额: NaN 快照血此前按 300+增量钳满, 死亡恢复白送满血;
        // 毒基数回退购买前当前值再加增量, 与交付同口径
        const snapHp = clamp(lifeNum(G.snapshot.hp, clamp(lifeNum(hp0), 1, 300)), 1, 300);
        const snapAr = clamp(lifeNum(G.snapshot.armor, clamp(lifeNum(ar0), 0, 100)), 0, 100);
        G.snapshot.hp = clamp(snapHp + Math.max(0, lifeNum(G.hp) - lifeNum(hp0)), 1, 300);
        G.snapshot.armor = clamp(snapAr + Math.max(0, lifeNum(G.armor) - lifeNum(ar0)), 0, 100);
        if (!Array.isArray(G.snapshot.reserve)) G.snapshot.reserve = [...res0];
        G.reserve.forEach((v, i) => G.snapshot.reserve[i] =
          (Number.isFinite(G.snapshot.reserve[i]) ? G.snapshot.reserve[i] : finNum(res0[i])) +
          Math.max(0, finNum(v) - finNum(res0[i]))); }
      // 通关结算页买的弹药: 点「再玩一次」freshRun 重置备弹不得吞购买,
      // 增量记账, 进关时叠加到初始备弹上(下一关则本就保留 reserve 不重复加)。
      if (shopReturn === 'result' && G.lastWin && G.state === 'result') {
        G._resultBuy = Array.isArray(G._resultBuy) ? G._resultBuy : [0, 0, 0, 0, 0];
        G.reserve.forEach((v, i) => G._resultBuy[i] = finNum(G._resultBuy[i]) +
          Math.max(0, finNum(v) - finNum(res0[i]))); } // 毒账本值不字符串拼接进备弹
      persist(); renderShop(); updateHUD(); };
    box.appendChild(b); return b; };
  if (shopTab === 0) { stopPreview();
    SHOP.forEach(it => {
      if (it.ammo !== undefined) {
        const locked = !weaponUnlocked(it.ammo); // 未解锁枪弹药不卖(激光4关/冰冻5关; 新周目全解锁)
        // 锁定只显示解锁关不显示价格(与工作台强化锁定同口径)
        mk(`${locked ? '🔒' : ''}${it.name[lang==='zh'?0:1]} +${it.amt} (${dispInt(G.reserve[it.ammo])})`,
          locked ? (lang==='zh' ? `第${WEAPONS[it.ammo].unlock}关解锁后可买` : `Unlocks at Stage ${WEAPONS[it.ammo].unlock}`) : it.price,
          () => G.reserve[it.ammo] = Math.min(999999999,
            Math.max(0, finNum(G.reserve[it.ammo])) + it.amt), // 子弹无上限,毒负备弹不吃交付(同 grantReserve)
          locked, () => weaponUnlocked(it.ammo));
      } else { const full = it.full();
        const cur = it.name[0] === '医疗箱' ? `${dispCeil(lifeNum(G.hp, 300), 300)}/300` : `${dispCeil(lifeNum(G.armor), 100)}/100`;
        const waste = it.name[0] === '医疗箱' && lifeNum(G.hp, 300) < 300 && !MP.downed && full;
        const downedMed = MP.downed; // 倒地血甲不满,不得误报已满
        mk(`${it.name[lang==='zh'?0:1]} +${it.amt} (${cur})${full ? (downedMed
          ? (lang==='zh' ? ' 倒地不能买' : ' Downed')
          : waste
          ? (lang==='zh' ? ' 进关满血无需买' : ' Full HP on entry')
          : (lang==='zh' ? ' 已满' : ' FULL')) : ''}`,
          it.price, it.fn, full, () => !it.full()); } });
    return;
  }
  // ---- 工作台：选枪 / 三维预览 / 属性 / 五线强化前后对比（无配件槽）----
  const wi = Number.isInteger(shopWeapon) && shopWeapon >= 0 && shopWeapon <= 4
    ? shopWeapon : 0; // 毒持枪下标打开工作台不崩,回步枪
  const w = WEAPONS[wi], locked = !weaponUnlocked(wi);
  const sel = document.createElement('div'); sel.className = 'row';
  WEAPONS.forEach((ww, i) => { const b = document.createElement('button');
    const total = normalizeUpg(save.upg)[i].reduce((a, v) => a + v, 0);
    b.className = 'btn small cut' + (i === wi ? ' on' : '');
    b.textContent = `${weaponUnlocked(i) ? '' : '🔒'}${t('weapons')[i]} Lv${total}`;
    b.onclick = () => { shopWeapon = i; renderShop(); }; sel.appendChild(b); });
  box.appendChild(sel);
  const panel = document.createElement('div');
  panel.style.cssText = 'display:flex;gap:14px;flex-wrap:wrap;justify-content:center;align-items:flex-start;width:min(820px,94vw)';
  if (!previewCanvas) { previewCanvas = document.createElement('canvas');
    previewCanvas.style.cssText = 'flex:none;width:min(320px,86vw);height:160px;background:radial-gradient(ellipse at 50% 60%,rgba(227,179,78,.18),rgba(0,0,0,.35));border:1px solid rgba(227,179,78,.5)'; }
  panel.appendChild(previewCanvas); // 同一 canvas 复用, 不新建 WebGL 上下文
  const info = document.createElement('div');
  info.style.cssText = 'flex:1;text-align:left;font-size:13.5px;line-height:1.75;min-width:min(280px,86vw)';
  const total = normalizeUpg(save.upg)[wi].reduce((a, v) => a + v, 0);
  info.innerHTML = `<b style="color:var(--gold);font-size:17px">${t('weapons')[wi]}</b> Lv${total}` +
    (locked ? ` <span class="muted">${lang==='zh' ? `第${w.unlock}关解锁` : `Unlocks stage ${w.unlock}`}</span>` : '') +
    '<br>' + statRows(wi, save.upg, lang).map(([k, v]) => `${k} <b>${v}</b>`).join(' · ');
  panel.appendChild(info); box.appendChild(panel);
  mountPreview(wi);
  const names = lang==='zh' ? ['伤害','稳定性','精准度','换弹','弹匣']
                            : ['Damage','Stability','Accuracy','Reload','Magazine'];
  const fmt = (li, s) => [ // 与实际生效同源: 霰弹伤害×弹丸/逐发换弹, 稳定含射速, 精准含 ADS 散布
    s.pel > 1 ? `${s.dmg.toFixed(1)}×${s.pel}` : s.dmg.toFixed(1),
    `${Math.round(s.recoil*1000)}·${(1/s.cd).toFixed(2)}/s`,
    `${(s.spr*1000).toFixed(0)}/${(s.adsSpr*1000).toFixed(0)}`,
    wi === 1 ? `${(0.26*s.rl/1.8).toFixed(2)}s/${lang==='zh'?'发':'shell'}` : s.rl.toFixed(2)+'s',
    s.mag][li];
  UPG_LINES.forEach((ln, li) => {
    const lvl = upgLvl(wi, li), price = upgradePrice(wi, li, lvl);
    const before = effectiveStats(wi, save.upg);
    const hypo = normalizeUpg(save.upg); if (lvl < 3) hypo[wi][li]++;
    const after = effectiveStats(wi, hypo);
    mk(lvl >= 3 ? `${names[li]} Lv${lvl}/3 ${fmt(li, before)}`
                : `${names[li]} Lv${lvl}/3 ${fmt(li, before)}→${fmt(li, after)}`,
      locked ? (lang==='zh' ? `第${w.unlock}关解锁` : `Unlocks stage ${w.unlock}`)
        : lvl >= 3 ? (lang==='zh' ? '已满级' : 'MAX') : price, () => {
      save.upg = normalizeUpg(save.upg);
      save.upg[wi][li] = Math.min(3, save.upg[wi][li] + 1); // 不超上限
      if (wi === G.weapon) G.mag[wi] = Math.min(finNum(G.mag[wi]), magCap(wi));
    }, locked || lvl >= 3,
    () => weaponUnlocked(wi) && upgLvl(wi, li) === lvl); // 陈旧钮等级已变不按旧价买
  });
}
document.querySelectorAll('[data-shoptab]').forEach(b => b.addEventListener('click', () => {
  shopTab = +b.dataset.shoptab; $('shop').scrollTop = 0; // 换页签回顶部, 不停在上一页底部
  document.querySelectorAll('[data-shoptab]').forEach(x => x.classList.toggle('on', x === b));
  renderShop(); }));
function openShop(from) { shopReturn = from;
  shopWeapon = Number.isInteger(G.weapon) && G.weapon >= 0 && G.weapon <= 4 ? G.weapon : 0;
  renderShop(); show('shop'); }
$('btn-shop-menu').addEventListener('click', () => openShop('menu'));
$('btn-shop-pause').addEventListener('click', () => openShop('pause'));
$('btn-shop-result').addEventListener('click', () => openShop('result'));
$('btn-shop-back').addEventListener('click', () => { stopPreview(); show(shopReturn); });
// codex + achievements
const ACH = [
  ['first-kill','首杀小弟','First minion kill'],
  ['stage1','推翻腊味将军','Overthrow General Cured-Meat'],
  ['stage2','推翻咖啡博士','Overthrow Dr. Coffee'],
  ['stage3','推翻蛤蟆王','Overthrow the Toad King'],
  ['stage4','推翻雪域猛虎','Overthrow the Frost Tiger'],
  ['stage5','推翻蜂蜜暴君','Overthrow the Honey Tyrant'],
  ['stage6','推翻太阳肥猪独裁者','Overthrow the Sun Pig Dictator'],
  ['stage7','推翻钢铁沙皇','Overthrow the Iron Tsar'],
  ['combo50','50连击','50 combo'],
  ['rich','金币1000','1000 gold'],
].map(([id, zh, en]) => [id, zh, en, () => Array.isArray(save.ach) && save.ach.includes(id)]); // 只认锁定表, 显示=计数同源
// 旧档无 ach 字段时按可靠进度推断并立即补锁(显示过却没锁定, 重开/花钱后会消失):
// 解锁第 n+1 关必通关第 n 关; 新周目/待开新周目必通关全部七关。
// 累计 bossKills 不作推断——反复刷同一关也会涨, 会冒充逐关成就并剧透图鉴。
function backfillAch() {
  save.ach = normAch(save.ach); // 毒成就表先归一, 字符串子串不冒充已达成
  const unlocked = progressStage();
  const clearedAll = saveCycle() > 0 ||
    (save.ngReady === true && unlocked >= 7); // ngReady 与 ngReady() 同口径: 未到第七关的毒/不一致 ngReady 不补锁全成就不剧透图鉴; ngConsumed 单独毒值不冒充全通关
  for (let n = 1; n <= 7; n++)
    if (clearedAll || unlocked >= n + 1) grantAch('stage' + n, true);
  if (finNum(G.gold) >= 1000) grantAch('rich', true);
  if (finNum(G.combo) >= 50 || finNum(G.maxCombo) >= 50) grantAch('combo50', true); }
// 图鉴条目: [关, zh, en]; 未到达关(未解锁且未通关过)遮罩, 小弟条目随关揭示。
// 惧怕文案与机制对齐: 无元素克制倍率, 冷冻减速对所有 Boss 同样生效(见命中减速行)。
const CODEX_ROWS = [
  [1, '腊味将军：烟熏腊肉成精的军阀，弱点在肚脐发光核心，暴露时×4。',
      'General Cured-Meat: weak point is the glowing navel core, x4 while exposed.'],
  [1, '小风干肥肉怪：腊味将军召唤的小弟，血量为 Boss 的十六分之一，全身可打、可爆头。',
      'Little Cured-Meat: summoned minion, 1/16 of boss HP, whole body hittable, headshots count.'],
  [2, '咖啡博士：烘焙厂里的蒸汽怪物，弱点在胸口压力表发光核心，暴露时×4。',
      'Dr. Coffee: weak point is the glowing pressure gauge on his chest, x4 while exposed.'],
  [2, '小咖啡怪：咖啡博士召唤的小弟，血量为 Boss 的十六分之一，全身可打、可爆头。',
      'Little Coffee Bean: summoned minion, 1/16 of boss HP, whole body hittable, headshots count.'],
  [3, '蛤蟆王：沼泽毒池里的巨蛤蟆，跳跃接近、喷吐毒液，弱点在喉部毒囊发光核心，暴露时×4。',
      'Toad King: hops to approach and spits venom; weak point is the glowing throat poison sac, x4 while exposed.'],
  [3, '小蛤蟆怪：蛤蟆王召唤的小弟，血量为 Boss 的十六分之一，全身可打、可爆头。',
      'Little Toad: summoned minion, 1/16 of boss HP, whole body hittable, headshots count.'],
  [4, '雪域猛虎：雪域森林与山地的领主，速度极快、会扑击、甩冰锥，弱点在胸口冰晶发光核心，暴露时×4。激光枪本关解锁。',
      'The Frost Tiger: lord of the snowy forest, blindingly fast, pounces and hurls ice shards. Weak point is the glowing chest ice crystal, x4 while exposed. Laser gun unlocks here.'],
  [4, '小雪虎崽：雪域猛虎召唤的小弟，血量为 Boss 的十六分之一，全身可打、可爆头。',
      'Snow Tiger Cub: summoned minion, 1/16 of boss HP, whole body hittable, headshots count.'],
  [5, '蜂蜜暴君：蜂蜜城的黄色巨熊，会站立怒吼拍胸、熊掌拍地、甩蜜罐，弱点在肚皮蜜罐发光核心，暴露时×4。冷冻枪本关解锁。',
      'The Honey Tyrant: giant yellow bear of Honey City; rears up roaring, slams its paws and hurls honey pots. Weak point is the glowing belly honey-pot core, x4 while exposed. Freeze gun unlocks here.'],
  [5, '小蜜蜂怪：蜂蜜暴君召唤的小弟，血量为 Boss 的十六分之一，全身可打、可爆头。',
      'Little Bee: summoned minion, 1/16 of boss HP, whole body hittable, headshots count.'],
  [6, '太阳肥猪独裁者：烈日焦土行宫里的肥猪，自封太阳、红制服金肩章、皇冠光环太阳权杖，会举权杖砸地、甩旋转太阳盘，弱点在巨肚太阳徽发光核心，暴露时×4。五把枪全部解锁。',
      'The Sun Pig Dictator: a fat pig in a red uniform with gold epaulettes, crown, sun halo and scepter, ruling the scorched earth from its palace; slams its scepter and hurls spinning sun discs. Weak point is the glowing sun-emblem core on its giant belly, x4 while exposed. All five guns unlocked.'],
  [6, '小肥猪卫兵：太阳肥猪独裁者召唤的小弟，血量为 Boss 的十六分之一，全身可打、可爆头。',
      'Pig Guard: summoned minion, 1/16 of boss HP, whole body hittable, headshots count.'],
  [7, '钢铁沙皇：冰封帝国北境都城的最后暴君，黑钢铠甲深红披风虎纹肩甲，会举巨剑重劈砸裂冰面、甩旋转双头鹰钢刃，弱点在胸口双头鹰徽章发光核心，暴露时×4。推翻他，七位暴君全部倒下。',
      'The Iron Tsar: last tyrant of the frozen northern capital, black steel armor, crimson cape and tiger-stripe pauldrons; slams his greatsword through the ice and hurls spinning double-headed eagle blades. Weak point is the glowing eagle core on his chest, x4 while exposed. Overthrow him and all seven tyrants fall.'],
  [7, '冰封帝国卫兵：钢铁沙皇召唤的小弟，血量为 Boss 的十六分之一，全身可打、可爆头。',
      'Imperial Guard: summoned minion, 1/16 of boss HP, whole body hittable, headshots count.'],
];
function codexRevealed(stage) { // 到达过即揭示: 已解锁/通关锁定/新周目全通关/客机正在打的房主关
  const guest = !!(window.__coop?.mp?.guestSession ||
    (window.__coop?.net?.connected && window.__coop.net.role === 'guest'));
  return stage <= progressStage() ||
    (Array.isArray(save.ach) && save.ach.includes('stage' + stage)) ||
    saveCycle() > 0 ||
    (save.ngReady === true && progressStage() >= 7) ||
    (guest && stage === clampStageVal(G.stage, 1)); } // 客机只揭示正在打的房主关, 前置关未到达同样遮罩不剧透 Boss 名
function renderCodex() {
  backfillAch(); // 推断成就先补锁再计数, 进度 x/10 与 ✅ 行数同源
  const achDone = ACH.filter(a => a[3]()).length;
  $('codex-title').textContent = lang==='zh' ? '图鉴 · 成就' : 'Codex · Achievements';
  const rows = CODEX_ROWS.map(([st, zh, en]) => codexRevealed(st)
    ? (lang==='zh' ? zh : en)
    : (lang==='zh' ? `？？？：尚未到达第${st}关，推翻前一位暴君后解锁。`
                   : `???: Stage ${st} not reached yet. Overthrow the previous tyrant to reveal.`));
  $('codex-text').innerHTML = rows.join('<br>') + '<br>' + (lang==='zh'
    ? `白纸革命者：主角，红围巾、白袖标。打发光弱点×4 推翻暴君。<br>
       命中减速：五把枪击中敌人都会使其减速——小弟移速-35%持续0.8秒，Boss移速-15%持续0.6秒，连续命中只刷新不叠加；冷冻枪冻结更强（移速-45%持续1.2秒），取更强者不叠乘。减速只影响移动，不影响技能与攻击。<br>
       连击奖励：10连移速+10% · 25连换弹+25% · 50连弱点×5 · 100连革命之怒（弱点冷却14秒）。<br><br>成就（${achDone}/${ACH.length}）：<br>`
    : `The White-Paper Revolutionary: the hero, red scarf and white armband. Hit the glowing weak point x4 to overthrow the tyrants.<br>
       Hit slow: every gun slows enemies on hit — minions -35% move speed for 0.8s, bosses -15% for 0.6s; repeated hits refresh, never stack. The freeze gun freezes harder (-45% move speed for 1.2s); only the stronger effect applies. Slow affects movement only, not skills or attacks.<br>
       Combo rewards: 10 combo +10% move speed · 25 combo +25% reload · 50 combo weak x5 · 100 combo Revolutionary Wrath (weak point cooldown 14s).<br><br>Achievements (${achDone}/${ACH.length}):<br>`)
    + ACH.map(a => { const m = /^stage([1-7])$/.exec(a[0]);
        const masked = m && !a[3]() && !codexRevealed(+m[1]); // 未达关成就名不剧透 Boss 名
        return `${a[3]() ? '✅' : '⬜'} ${masked ? (lang==='zh' ? '？？？' : '???') : (lang==='zh' ? a[1] : a[2])}`; }).join('<br>');
}
let codexReturn = 'menu';
$('btn-codex-menu').addEventListener('click', () => { codexReturn='menu'; renderCodex(); show('codex'); });
$('btn-codex-pause').addEventListener('click', () => { codexReturn='pause'; renderCodex(); show('codex'); });
$('btn-codex-back').addEventListener('click', () => show(codexReturn));
// 查看角色: 真模型预览(与战斗内同一中山装 GLB, 点开才懒加载不挡菜单首载)
let charPreview = null, charPreviewState = { ready:false, info:null, error:null };
async function openCharacter() {
  show('char');
  $('char-title').textContent = lang==='zh' ? '查看角色' : 'Character';
  $('char-text').textContent = lang==='zh'
    ? '白纸革命者：藏青中山装、红围巾、白袖标、背包纸卷。拖动旋转查看，第一人称战斗中低头可见腰腿靴，联机队友即此全身模型。'
    : 'The White-Paper Revolutionary: navy Zhongshan suit, red scarf, white armband, backpack paper roll. Drag to rotate; look down in first person to see waist, legs and boots. Your co-op teammate uses this full-body model.';
  $('btn-char-back').textContent = t('back');
  if (!charPreview?.ready)
    $('char-status').textContent = lang==='zh' ? '人物模型加载中…' : 'Loading character model…';
  try {
    const m = await import('./realistic.js?v=20270101-1209');
    if (curScreen !== 'char') return;
    charPreview = await m.mountCharacterPreview($('char-canvas'), '20270101-1209');
    charPreviewState = { ready:true, info:charPreview.info, error:null };
    if (curScreen === 'char') $('char-status').textContent = lang==='zh' ? '拖动旋转' : 'Drag to rotate';
  } catch (e) { // 加载失败明示, 不拿旧模型静默充数
    charPreviewState = { ready:false, info:null, error:String(e && e.message || e) };
    if (curScreen === 'char') $('char-status').textContent = lang==='zh'
      ? '人物模型加载失败，请检查网络后重试' : 'Character model failed to load; check network and retry';
  }
}
$('btn-char-menu').addEventListener('click', openCharacter);
$('btn-char-back').addEventListener('click', () => { charPreview?.stop?.(); show('menu'); });
// save export/import
$('btn-save-export').addEventListener('click', () => {
  const r = persist(); // 配额满落盘失败时导出当前内存档, 不导出磁盘旧档冒充最新
  const blob = new Blob([r?.text || lsGet(SAVE_KEY) || '{}'], { type:'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'tuifan-baojun-save.json'; a.click(); });
// 导入/读取只在菜单设置生效: 战斗暂停中半应用(金币弹药变了关卡难度快照没变)
 // 会与本局脱节且随后 persist 把导入档覆盖回旧档。菜单导入立即全量同步。
const saveIoBlocked = () => coopOn() || !!MP.grace || !settingsFromMenu ||
  G.state === 'fight' || G.state === 'result' || G.state === 'loading'; // 断线宽限/战斗/结算/加载同样拒绝(与本局快照脱节)
const saveIoNote = () => setSaveNote(coopOn() || MP.grace ? 'blockedCoop' : 'blockedBattle');
$('btn-save-import').addEventListener('click', () => {
  if (saveIoBlocked()) { saveIoNote(); return; }
  $('save-file').click(); });
$('save-file').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return;
  e.target.value = ''; // 同一文件可再次导入
  if (saveIoBlocked()) { saveIoNote(); return; }
  try { const parsed = JSON.parse(await f.text());
    // 空对象/无关 JSON 不是存档: 此前 {} 也"导入成功"并把进度清成新档。
    // 至少含一个已知存档字段才抢救迁移(旧档部分字段仍可导入)。
    const SAVE_FIELDS = ['_v','ammo','reserve','armor','hp','score','bossKills','runT',
      'unlockedStage','stage','upg','ach','cycle','ngReady','ngConsumed','diff',
      'weapon','frag','smoke','mag'];
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) ||
        !SAVE_FIELDS.some(k => k in parsed)) throw new Error('not a save file');
    const data = migrateSave(parsed);
    if (!data) throw new Error('invalid save');
    const prev = lsGet(SAVE_KEY);
    if (prev) { if (parseSave(prev)) lsSet(SAVE_KEY + '_bak', prev);
      else if (prev.length <= 16384) lsSet(SAVE_KEY + '_corrupt', prev); }
    data._sum = saveChecksum(JSON.stringify(data));
    if (!lsSetSaveMain(JSON.stringify(data), false)) // 配额自救删留底副本, 不删刚备份的旧档
      throw new Error('storage unavailable');
    restoreFromSave(); updateHUD(); updateBest(); // 立即生效, 不等刷新也不被后续 persist 覆盖
    setSaveNote('imported');
  } catch { setSaveNote('importFail'); } });
$('btn-save-manual')?.addEventListener('click', () => { const r = persist();
  setSaveNote(r?.ok ? 'manual' : 'saveFail'); }); // 配额满不谎报已存
$('btn-save-load')?.addEventListener('click', () => {
  if (saveIoBlocked()) { saveIoNote(); return; } // 联机/战斗中读档会与房主判定/本局快照脱节
  const prevSave = { ...save }; // 无可用存档时 loadSaveData 会把内存 save 原地重置默认, 先留副本:
  const ok = loadSaveData(); // 提示"无可用"却抹掉强化/成就/周目, 随后 persist 落盘清档
  const recovered = saveRecovered; // restoreFromSave 内二次 load 会清掉恢复标记, 先记下
  if (ok) { restoreFromSave(); updateHUD(); updateBest(); } // 关卡/难度/武器/金币/弹药全量同步
  else assignSave(prevSave); // 原地恢复, 身份不变
  setSaveNote(ok ? (recovered ? 'recovered' : 'loaded') : 'noSave'); });
// keybind UI: click action then press key
const KB_LABELS = { zh:{ forward:'前进',back:'后退',left:'左移',right:'右移',reload:'换弹',
    aim:'瞄准',roll:'翻滚',jump:'跳' },
  en:{ forward:'Forward',back:'Back',left:'Left',right:'Right',reload:'Reload',
    aim:'Aim',roll:'Roll',jump:'Jump' } };
let kbWaiting = null;
function renderKeybinds() { const row = $('keybind-row'); row.innerHTML = '';
  for (const [act, code] of Object.entries(KEYBINDS)) { const b = document.createElement('button');
    b.className = 'btn small cut';
    b.textContent = kbWaiting === act ? KB_LABELS[lang][act] + (lang==='zh' ? ': 按任意键…' : ': press any key...')
      : `${KB_LABELS[lang][act]}: ${code.replace('Key','')}`;
    b.onclick = () => { kbWaiting = act; renderKeybinds(); };
    row.appendChild(b); } }
window.__clearKbWaiting = () => { if (kbWaiting) { kbWaiting = null; renderKeybinds(); } };
addEventListener('keydown', e => { if (!kbWaiting) return;
  if (isFormField(e)) return;
  if (e.code === 'Escape') { kbWaiting = null; renderKeybinds(); return; } // Escape 取消改绑
  if (!kbValid(e.code)) return; // 保留键(暂停/切枪)不绑, 继续等待其它键
  const other = Object.keys(KEYBINDS).find(k => k !== kbWaiting && KEYBINDS[k] === e.code);
  if (other) KEYBINDS[other] = KEYBINDS[kbWaiting]; // 重复键交换, 不双绑同键双触发
  KEYBINDS[kbWaiting] = e.code; kbWaiting = null;
  lsSet('tyrant_mf_keybinds', JSON.stringify(KEYBINDS)); renderKeybinds(); });
renderKeybinds();
// touch layout: drag buttons in edit mode, save positions + scale
let layoutEdit = false;
const LAYOUT_IDS = ['joy','btn-fire','btn-aim','btn-roll','btn-jump','btn-reload','btn-weapon','btn-pause'];
function clampLayoutPos(el, x, y) { // 按元素实际尺寸+缩放钳制, 按钮完整留在屏内
  const sc = Number.parseFloat(el.style.scale) || 1;
  const w = el.offsetWidth || 64, h = el.offsetHeight || 64;
  const ox = w * (sc - 1) / 2, oy = h * (sc - 1) / 2; // scale 以中心为原点
  return { x:Math.max(2 + ox, Math.min(innerWidth - w - ox - 2, x)),
           y:Math.max(2 + oy, Math.min(innerHeight - h - oy - 2, y)) }; }
const layoutNumOk = v => (typeof v === 'number' ||
  (typeof v === 'string' && v.trim() !== '')) && Number.isFinite(Number(v));
// 毒布局归一落盘: 只留白名单合法坐标, 非白名单/毒坐标项不永久占盘
// (此前 apply 只忽略不清除, 拖动保存还把毒项原样写回)
function cleanLayout(lay) { const out = {};
  if (!lay || typeof lay !== 'object' || Array.isArray(lay)) return out;
  for (const [id, pos] of Object.entries(lay))
    if (LAYOUT_IDS.includes(id) && layoutNumOk(pos?.x) && layoutNumOk(pos?.y))
      out[id] = { x:Number(pos.x), y:Number(pos.y) };
  return out; }
function applyLayout() { try {
  let lay = null;
  try { lay = JSON.parse(lsGet('tyrant_mf_layout')||'{}'); }
  catch { lsDel('tyrant_mf_layout'); lay = {}; } // 损坏 JSON 不永久占盘
  lay = cleanLayout(lay);
  if (lsGet('tyrant_mf_layout') !== null &&
      lsGet('tyrant_mf_layout') !== JSON.stringify(lay))
    lsSet('tyrant_mf_layout', JSON.stringify(lay));
  const scRaw = +(lsGet('tyrant_mf_btnscale')||1);
  // 与按钮大小滑杆范围/步进一致并归一落盘: 离步进毒值(1.03)此前滑杆/生效/磁盘三处不一致
  const sc = Number.isFinite(scRaw)
    ? +Math.min(1.35, Math.max(.75, Math.round(scRaw / .05) * .05)).toFixed(2) : 1;
  if (lsGet('tyrant_mf_btnscale') !== null && lsGet('tyrant_mf_btnscale') !== String(sc))
    lsSet('tyrant_mf_btnscale', String(sc));
  $('btn-scale').value = sc;
  document.querySelectorAll('.tbtn,#joy').forEach(el => el.style.scale = sc);
  for (const [id,pos] of Object.entries(lay)) { const el = $(id);
    if (!el) continue; // 白名单+合法坐标已由 cleanLayout 保证
    const c = clampLayoutPos(el, Number(pos.x), Number(pos.y)); // 换设备/转屏/毒坐标不飞出屏幕
    el.style.left = c.x + 'px'; el.style.top = c.y + 'px';
    el.style.right='auto'; el.style.bottom='auto'; }
} catch {} }
$('set-layout').addEventListener('click', () => { layoutEdit = true; window.__layoutEdit = true;
  show(null); $('layout-done').classList.remove('hidden');
  banner(lang==='zh'?'拖动按钮调整位置，点完成布局保存':'Drag buttons, tap Done to save', 2200); });
window.__endLayoutEdit = () => { if (!layoutEdit) return;
  layoutEdit = false; window.__layoutEdit = false;
  $('layout-done').classList.add('hidden'); };
$('layout-done').addEventListener('click', () => { window.__endLayoutEdit();
  show('pause'); });
$('set-layout-reset').addEventListener('click', () => {
  // 原地恢复默认不整页重载: 战斗暂停/联机中点它此前 reload 断局断联机
  lsDel('tyrant_mf_layout'); lsDel('tyrant_mf_btnscale');
  for (const id of LAYOUT_IDS) { const el = $(id); if (!el) continue;
    el.style.left = ''; el.style.top = ''; el.style.right = ''; el.style.bottom = ''; }
  applyLayout(); }); // 按钮大小滑杆/scale 同步回 1
$('btn-scale').addEventListener('input', e => {
  lsSet('tyrant_mf_btnscale', e.target.value); applyLayout(); });
for (const id of LAYOUT_IDS) { const el = $(id); let drag = null;
  el.addEventListener('pointerdown', e => { if (!layoutEdit || drag) return;
    e.preventDefault(); e.stopPropagation();
    drag = { id:e.pointerId, dx: e.clientX - el.offsetLeft, dy: e.clientY - el.offsetTop };
    try { el.setPointerCapture(e.pointerId); } catch {} }, true);
  el.addEventListener('pointermove', e => { if (!layoutEdit || !drag || e.pointerId !== drag.id) return;
    const c = clampLayoutPos(el, e.clientX - drag.dx, e.clientY - drag.dy); // 拖不出屏幕外丢失按钮
    el.style.left = c.x + 'px'; el.style.top = c.y + 'px';
    el.style.right='auto'; el.style.bottom='auto'; }, true);
  const endDrag = e => { if (!drag || e.pointerId !== drag.id) return; drag = null;
    if (!layoutEdit) return;
    let lay = {}; try { lay = JSON.parse(lsGet('tyrant_mf_layout')||'{}') || {}; } catch {}
    lay = cleanLayout(lay); // 拖动保存不把毒项写回
    lay[id] = { x: el.offsetLeft, y: el.offsetTop };
    lsSet('tyrant_mf_layout', JSON.stringify(lay)); };
  el.addEventListener('pointerup', endDrag, true);
  el.addEventListener('pointercancel', endDrag, true);
  el.addEventListener('lostpointercapture', endDrag, true); }
applyLayout();
// gyro no-data warning
let gyroSeen = false;
addEventListener('deviceorientation', e => { if (e.alpha!==null) { gyroSeen = true;
  if (gyroNoteKind === 'nodata') { gyroNoteKind = '';
    $('gyro-note').textContent = ''; } } }); // 数据到达清无数据提示, 拒绝提示保留
toggleSet; // (gyro toggle defined above)
$('set-gyro').addEventListener('click', () => setTimeout(() => {
  if (gyroNoteKind === 'denied') return; // 拒绝原因不被无数据定时器覆盖
  if (SET.gyro && !gyroSeen) { gyroNoteKind = 'nodata';
    $('gyro-note').textContent = lang==='zh'
      ? '未收到陀螺仪数据：请在浏览器允许传感器权限，或换 Safari/Chrome 打开。'
      : 'No gyro data: allow motion sensors in browser settings.'; }
  else { gyroNoteKind = ''; $('gyro-note').textContent = ''; } }, 1600));
applySettings(); settingsReady = true;
// 动态音乐由 audio-manager 状态机驱动（登场/战斗/狂暴/胜利/死亡平滑切换）
const MP = { net:null, panel:null, started:false, downed:false, remoteDowned:false,
  remote:null, mate:null, recv:0, sent:0, claim:0, bossTarget:null, aggroHost:0,
  aggroGuest:0, targetT:0, posT:0, snapT:0, pingT:0, topT:0, fireCtx:null,
  forcedWeather:null, mulApplied:false, ownUnlocked:1, reviveT:0, downT:0,
  guestZones:new Map(), guestProjs:new Map(), guestDrops:[], zoneSeq:0,
  claimWin:[], uiPause:false, mateRecoil:0, lastSnapStage:0,
  role:null, grace:null, graceT:null, lastPong:0, remoteAt:0, guestSession:false, reviveGraceUntil:0, buildEpoch:0, buildCancelRestore:null,
  sid:Date.now().toString(36) + Math.random().toString(36).slice(2, 8), peerSid:undefined,
  posSeq:0, snapSeq:0, lastPosSeq:0, lastSnapSeq:0, downSeq:0, reviveSeq:0, bothDownSeq:0,
  guestSnd:{ bossX:null, bossZ:null, stepAcc:0, atkAt:0 },
  mateSnd:{ x:null, z:null, stepAcc:0, reloading:0 } };
const coopOn = () => !!(MP.net && MP.net.connected && MP.started);
const coopGuest = () => coopOn() && MP.net.role === 'guest';
const coopHost = () => coopOn() && MP.net.role === 'host';
// ---------------- boot / shot modes ----------------
applyQuality(quality); applyLang(); show('menu'); frame();
clearInterval(window.__bootTimer); $('bootbar').style.width='100%';
setTimeout(() => $('boot').remove(), 180); // 模块加载完才撤遮罩，按钮此时已绑定
// Idle-prefetch current stage behind the menu (menu already interactive):
// stage modules + PH tex/props + Mint + current weapon, so Start is fast.
// Skipped on data-saver / 2G so first load stays lean there.
const _conn = navigator.connection || {};
if (!_conn.saveData && !/2g/.test(_conn.effectiveType || '')) {
  const warm = async () => { try {
    await loadStageMods(G.stage);
    setTextureStage(G.stage);
    loadPolyhavenTex('20270101-1209', G.stage).catch(() => {});
    import('./polyhaven.js?v=20270101-1209').then(m => m.preloadPolyhavenProps(G.stage, '20270101-1209')).catch(() => {});
    import('./mint.js?v=20270101-1209').then(m => m.preloadMintProps(G.stage, '20270101-1209')).catch(() => {});
    for (const f of ['realistic','rw-soldier'])
      import(`./${f}.js?v=20270101-1209`).catch(() => {}); // 人物肢体菜单期预载(枪为程序化)
  } catch {} };
  if (window.requestIdleCallback) requestIdleCallback(warm, { timeout: 2500 });
  else setTimeout(warm, 1200);
}
$('btn-start').addEventListener('pointerdown', () => loadStageMods(G.stage).catch(()=>{}), { passive:true }); // 触摸开始即预载
if (params.has('stats')) $('stats').style.display='';
else if (!SET.fps) $('stats').style.display='none'; // 帧率显示设置刷新后仍生效(原无条件隐藏覆盖 applySettings)
window.__game = { G, get bossState(){return bossState}, get stage(){return stage},
  get bossCurve(){return bossCurve}, get boss(){return boss}, get bossState(){return bossState}, get minions(){return minions}, get joyVec(){return joyVec}, get firing(){return firing}, WEAPONS, stats, effectiveStats, normalizeUpg, get save(){return save}, set save(v){save=v}, renderShop, openShop, startReload, audioLog, materialAt, bossRoar, buildStage, fire, explodeBarrel, damageBoss, damageMinion, summonMinions, buildHitSpheres,
  hitSpheres(){ const n = buildHitSpheres(); return _hitSphs.slice(0, n).map(s => ({ x:s.x, y:s.y, z:s.z, r:s.r, part:s.part, kind:s.kind })); }, HIT_SLOW, bossSlowMul, minionSlowMul, updateBoss, renderCodex, scene, camera,
  gunSound, bossStepSound, skillImpactSound, bossSkill, MELEE_MOVES, MELEE_POSES, REMOTE_SKILLS, applyFxStatus, applyBossSkillPose, startMelee, endStage, STAGES, stageDef, switchWeapon, toggleAds, minionScreech, muzzleFlash, coopApplySnap, coopGuestBossVisual, coopTick, get weaponModels(){return weaponModels}, ensureAudio, get audioState(){return AC?.state}, get audio(){return getAudio()}, MUZZLE_ATTACHMENTS,
  get holeTotal(){return fxDetail?.decalCount ?? holeTotal}, get holeCount(){return fxDetail?.decalCount ?? bulletHoles.count},
  envHit, spawnBulletHole, get tracers(){return tracers}, get shells(){return shells}, advanceWeaponTimers, updateWeaponView, ngCycle, ngFactors, ngGold, ngReady, weaponUnlocked, startNewGamePlus, pointBlocked, get coopCycle(){return coopCycle}, set coopCycle(v){coopCycle=v},
  stepWeaponAnim(dt){ G.time+=dt; advanceWeaponTimers(dt); updateAdsState(dt); return updateWeaponView(dt); }, get fpBody(){return fpBody}, get thirdPerson(){return false},
  charState(){ const a=window.__rwApi; return { soldierReady:!!a?.soldierReady, soldierError:a?.soldierError||null,
    fpLegsReady:!!a?.fpLegsReady, fpArms:a?.fpArms||null, mateAttached:!!MP.mate?.userData?.mxAttached,
    preview:charPreviewState }; },
  get animState(){ return { switchT:G.switchT, switchDur:G.switchDur, dispW:(G.switchT>0&&!G.switchSwapped)?G.switchFrom:G.weapon,
    reloadP:G.reloadT>0?1-G.reloadT/(G.reloadDur||1):0, gaitPhase:G.gaitPhase,
    playerGait:player?.parts?.gait||null, fpGait:fpBody?.group?.userData?.gait||null,
    hurtOpacity:parseFloat($('hurtflash').style.opacity||'0'), filter:renderer.domElement.style.filter,
    wmPos:weaponModels[G.weapon]?.position.toArray(), wmRot:weaponModels[G.weapon]?.rotation.toArray() }; },
  get projectiles(){return projectiles}, get zones(){return zones}, get SET(){return SET}, get bossAudio(){return bossAudio}, poolStats, spawnZone, releaseZone, releaseProjectile,
  get boss(){return boss}, get fxDetail(){return fxDetail}, get sceneDetail(){return sceneDetail}, get player(){return player}, weather, setWeather, pickWeather, updateWeather, strikeLightning, get ambientGain(){return weatherAudio ? {rain:weatherAudio.rainGain.gain.value, patter:weatherAudio.patterGain?.gain.value ?? 0, wind:weatherAudio.windGain.gain.value} : null}, get rainInfo(){return {active:rainActiveCount, layers:rainLayers.map(l=>({visible:l.visible,draw:l.geometry.drawRange.count/2,opacity:+l.material.opacity.toFixed(3)})), ripples:rippleActiveCount, wet:+wetSheen.material.opacity.toFixed(3), mist:mistSprites.map(m=>+m.material.opacity.toFixed(3)), wind:{...rainWind}}}, applyQuality, autoQualityStep, setResMode, effectiveCfg, deviceClass, get resMode(){return resMode}, get currentCfg(){return currentCfg}, charTexInfo, findPath, navDir, lineClear, collide, moveCollide, actorHead, supportHeight, pointBlocked, antiStuckStep, get stuckState(){return {t:_stuckT, escT:_escT, dir:_escDir}}, renderer, disposeObject, get ctxLost(){return ctxLost}, get curScreen(){return curScreen}, show, texCacheInfo:()=>matMod?.texCacheInfo?.(), get composer(){return composer}, get gradePass(){return gradePass}, get ssaoPass(){return ssaoPass}, QUALITY, pauseGame, resumeGame, persist, loadSaveData, parseSave, get quality(){return quality}, get saveRecovered(){return saveRecovered}, get saveMigratedFrom(){return saveMigratedFrom}, get saveFuture(){return saveFuture}, migrateSave, resetInputs, get keys(){return keys}, wallHitSound, isIndoor, hurtPlayer };
if (SHOT === 'loading') { show('loading'); setLoad(0.63, t('building')); }
else if (['fight','boss','fx','ads','hands','feet','lookdown','entrance','midfield','jump'].includes(SHOT)) {
  const shotStage = parseInt(params.get('stage') || '1', 10);
  buildStage(Math.min(7, Math.max(1, shotStage))).then(() => {
    const wIdx = parseInt(params.get('w') || '0', 10);
    if (wIdx >= 0 && wIdx < 5) switchWeapon(wIdx, true);
    if (SHOT === 'boss' || SHOT === 'fx') { G.pos.set(6, 1.72, -18); G.yaw = 0.28; G.pitch = 0.10; }
    if (SHOT === 'ads') { G.pos.set(0, 1.72, 20); G.ads = true;
      weaponModels[G.weapon].position.set(0, WEAPONS[G.weapon].adsY, -0.58); }
    if (SHOT === 'hands') { G.pos.set(0, 1.72, 26); G.pitch = -0.06; }
    if (SHOT === 'lookdown') { G.pos.set(0, 1.72, 26); G.pitch = -0.95; }
    if (SHOT === 'feet') { G.pos.set(3.1, 0.95, -30.2); G.yaw = 0.34; G.pitch = -0.14;
      weaponModels.forEach(w => w.visible = false);
      if (bossState) bossState.speed = 0; }
    if (SHOT === 'fx') setTimeout(() => { const b = stage.explosives[3];
      if (b) explodeBarrel(b); firing = true; setTimeout(() => firing = false, 700); }, 350);
    else if (SHOT === 'fight') { G.pos.set(0, 1.72, 34); }
    if (SHOT === 'jump') { G.pos.set(10, 2.4, -14); G.yaw = 0.5; G.pitch = 0.16;
      if (bossState) { bossState.entranceT = 0; bossState.jumping = true;
        bossState.hopFrom = bossState.pos.clone(); bossState.hopFrom.y = 0;
        bossState.hopTo = bossState.pos.clone().add(new THREE.Vector3(3, 0, 9));
        bossState.hopDur = 100; bossState.hopT = 42; bossState.hopH = 5.2; } }
    if (SHOT === 'entrance') { G.pos.set(9, 2.2, -16); G.yaw = 0.42; G.pitch = 0.08;
      if (bossState) { bossState.entranceT = bossState.entranceDur * 0.62; } }
    if (SHOT === 'midfield') { G.pos.set(0, 3.2, 30); G.yaw = 0.12; G.pitch = -0.04; }
    if (bossState && SHOT !== 'entrance') { bossState.weakT = 3.5; if (SHOT !== 'jump') bossState.entranceT = 0; }
    shotFrames = 0; });
}

// ---------------- 双人联机（邀请码 WebRTC，房主权威）----------------
// 规则：Boss 血量×1.6；通关 Boss 金币+300 双方全额；小弟金币归击杀者；
// 补给包归拾取者。客机金币/弹药/强化存自己存档；客机不改自己关卡进度，
// 仅当客机自身进度正好等于本关时通关才解锁下一关（不跳关、不覆盖房主存档）。
// 房主按继续/重新开始规则选关卡与难度（继续锁定存档难度），天气房主随机同步。
const coopT = (zh, en) => lang === 'zh' ? zh : en;
const coopPair = (zh, en) => [zh, en]; // 面板状态行存双语对, 切语言重渲染不残留旧语言
const COOP_GRACE_MS = 300000; // 断线重连宽限 5 分钟(邀请码信令无服务器, 须换新码重进)
const coopRemoteFresh = () => !!MP.remote && performance.now() - MP.remoteAt < 6000;
// 重连恢复连击窗口: 带剩余窗口按剩余钳制[0,2.5]; 旧版对端没带 comboT
// 时给满窗口(有界), 有连击窗口却为0不得恢复成永不衰减
const coopComboWindow = (combo, comboT) => !(combo > 0) ? 0
  : Number.isFinite(Number(comboT)) && Number(comboT) > 0
    ? clamp(Number(comboT), 0, 2.5) : (combo >= 25 ? 2.5 : 2.0);
function coopClearGrace() { MP.grace = null; clearTimeout(MP.graceT); MP.graceT = null; }
function coopGraceSnapshot(role) {
  return { role, stage:G.stage, diff:normDiff(G.diff), weather:weather.type,
    cycle:ngCycle(), until:Date.now() + COOP_GRACE_MS,
    pos:{ x:G.pos.x, y:G.pos.y, z:G.pos.z, yaw:G.yaw, pitch:G.pitch },
    hp:G.hp, armor:G.armor, mag:[...G.mag], reserve:[...G.reserve],
    gold:G.gold, weapon:G.weapon, downed:MP.downed === true, combo:G.combo, maxCombo:G.maxCombo, comboT:G.comboT, // 断线恢复连击不归零(弱点x5/革命之怒/结算最高连击与房主一致); comboT 同带, 否则恢复后窗口为0连击永不衰减
    remote:MP.remote ? { x:MP.remote.x, y:MP.remote.y, z:MP.remote.z,
      yaw:MP.remote.yaw, hp:MP.remote.hp, downed:MP.remoteDowned === true, combo:MP.remote.combo,
      maxCombo:MP.remote.maxCombo, comboT:MP.remote.comboT } : null,
    bossHp:bossState?.hp, bossMax:bossState?.max }; }
function coopArmGraceExpiry() {
  clearTimeout(MP.graceT);
  MP.graceT = setTimeout(() => { const g = MP.grace; if (!g) return; coopClearGrace();
    if (g.role === 'host') MP.expiredGrace = g; // 到期后重进仍可按当前状态恢复
    if (g.role === 'host') { // 宽限到期队友未回: Boss 血按比例恢复单机口径
      if (MP.mulApplied && bossState && !bossState.dead) {
        bossState.hp = Math.max(1, Math.round(bossState.hp / 1.6));
        bossState.max = Math.round(bossState.max / 1.6); MP.mulApplied = false; updateHUD(); }
      if (MP.downed === true) { MP.downed = false; G.hp = clamp(lifeNum(G.hp), 150, 300); updateHUD(); } // 倒地等不到队友: 按救援血量站起回单机(毒血自愈)
      coopHint(coopT('重连宽限已过，回到单机继续', 'Reconnect window expired, continuing solo'));
    } else if (G.state === 'pause') { // 客机等不到房主: 明确回标题, 不卡战斗画面
      coopRestoreOwnProgress(); clearSkillFx(); clearPlayerStatus();
      clearWeaponTransients();
      G.state = 'menu'; show('menu'); silenceAllAudio(); // 宽限到期回标题停环境/音乐
      if (MP.panel) MP.panel.setStatus(coopPair('重连宽限已过，已回标题（可重新联机）',
        'Reconnect window expired, back to title'), false);
      coopHint(coopT('重连宽限已过，已回标题', 'Reconnect window expired')); }
  }, COOP_GRACE_MS); }
function coopHint(s) { banner(s, 2200); }
function coopEnsureMate() {
  if (!buildPlayer || MP.mate) return; // 显隐由 coopTick 队友段统一管 (吸附判定靠 visible)
  MP.mate = buildPlayer(); MP.mate.userData ||= {}; // realistic attachMate 读写 userData.mxAttached
  MP.mate.group.visible = false; scene.add(MP.mate.group);
}
function coopDiagText() {
  return buildDiagText({ ...(MP.net ? MP.net.diagFields() : {}),
    stageText: stageName(), started: MP.started, playing: G.state === 'fight',
    topCounter: MP.panel ? MP.panel.statusEl.textContent : '-',
    recv: MP.recv, sent: MP.sent, claim: MP.claim,
    bossHp: bossState ? Math.round(bossState.hp) + ' / ' + Math.round(bossState.max) : '-',
    bossTarget: MP.bossTarget, hp: Math.round(G.hp),
    mateHp: MP.remote ? Math.round(MP.remote.hp) : '-' }, coopT);
}
function coopTopCounter() {
  if (!MP.panel || !MP.net?.connected) return;
  const c = MP.net.role === 'host'
    ? coopT(`联机：收到伤害申领 ${MP.recv}`, `Co-op: claims received ${MP.recv}`)
    : coopT(`联机：开火 ${MP.sent} · 命中申领 ${MP.claim}`,
        `Co-op: shots ${MP.sent} · hit claims ${MP.claim}`);
  MP.panel.setTopCounter(c + (MP.net.ping != null ? ` · ${MP.net.ping}ms` : ''));
}
function coopOpenPanel() {
  ensureAudio();
  if (!MP.net) {
    MP.net = new CoopNet({
      onMessage: coopOnMsg,
      onState: (s, connected) => {
        if (s === 'role') { MP.role = MP.net.role; return; } // 新会话角色立即同步, 旧角色不残留
        if (!MP.panel) return;
        if (s === 'connected') {
          MP.role = MP.net.role; MP.lastPong = performance.now();
          if (!MP.grace && MP.expiredGrace && MP.net.role === 'host' &&
              MP.expiredGrace.stage === G.stage) MP.grace = MP.expiredGrace;
          if (MP.grace?.role === 'host' && MP.net.role === 'host' &&
              (G.state === 'fight' || G.state === 'pause')) {
            coopResumeHost(); return; } // 宽限内重进: 中途恢复, 不重开本关
          MP.panel.setStatus(MP.net.role === 'host'
            ? coopPair('已连接 ✓ 你是房主', 'Connected ✓ you are host')
            : coopPair('已连接 ✓ 你是队员', 'Connected ✓ you are guest'), true);
          coopHint(coopT('联机已连接！', 'Co-op connected!') +
            (MP.net.role === 'host' ? coopT('点「开始联机战斗」', 'Tap Start Co-op Battle')
              : coopT('等房主开始', 'Wait for the host')));
          coopEnsureMate();
        } else if (s === 'unstable')
          MP.panel.setStatus(coopPair('连接不稳，等待恢复…（别切后台）', 'Connection unstable, recovering...'), true);
        else if (s === 'slow')
          MP.panel.setStatus(coopPair('连接较慢：确认应答码完整，或换个网络重试', 'Slow connection: check the answer code or network'), false);
        coopTopCounter();
      },
      onDisconnect: reason => coopTeardown(reason),
    });
    MP.panel = createCoopPanel({ T: coopT, net: MP.net,
      onHostStart: () => coopStartHost(), onLeave: () => coopLeave(),
      onClose: () => { if (!MP.grace) coopLeave(); }, // 宽限期关面板=继续单机打/等新码, 不退房
      getDiagText: coopDiagText });
    coopPanelRefresh = () => MP.panel?.refreshLang?.();
  }
  MP.panel.open();
  MP.panel.setStatus(MP.net.connected
    ? coopPair('已连接 ✓', 'Connected ✓')
    : coopPair('创建房间或粘贴邀请码加入', 'Create a room or paste an invite code'),
    MP.net.connected);
}
function coopRestoreOwnProgress() { // 客机回单机: 关卡/难度回自己存档, 设置/金币/弹药保留
  MP.guestSession = false; coopCycle = null; MP.forcedWeather = null;
  loadSaveData();
  G.stage = Math.min(clampStageVal(save.stage, progressStage()), progressStage());
  G.diff = normDiff(save.diff);
  // 靠房主关卡解锁的枪不带回自己菜单(与 persist 客机武器钳制同口径)
  const maxW = saveCycle() > 0 || progressStage() >= 5 ? 4
    : progressStage() >= 4 ? 3 : 2;
  G.weapon = Math.min(maxW, Math.max(0, Math.floor(finNum(G.weapon))));
  weaponModels.forEach((w, k) => w.visible = k === G.weapon); }
function coopTeardown(reason) {
  // 重复断线通知(connection+ice 双发/迟到 leave)不毁已建宽限不二次缩放
  if (MP.grace && !MP.started && reason !== 'left') return;
  const wasStarted = MP.started, role = MP.net?.role || MP.role; // 当前会话角色优先于残留
  const inFight = wasStarted && (G.state === 'fight' || G.state === 'pause');
  // 战斗中断线(非主动离开): 保留槽位宽限期, 换新邀请码中途重进恢复。
  // 信令是手动邀请码、无服务器, 做不到无感自动重连; 这是可行最佳努力。
  const wantGrace = inFight && reason !== 'peer-left' && reason !== 'left' && !!role;
  const snap = wantGrace ? coopGraceSnapshot(role) : null;
  const wasDowned = MP.downed === true; // 毒字符串倒地标志不保留假倒地
  MP.started = false; MP.remoteDowned = false; MP.remote = null; MP.reviveT = 0;
  // 房主宽限期继续战斗等队友重连救援: 倒地保留(原清掉变 hp1 站立打);
  // 客机冻结靠快照恢复; 非宽限队友离开无人救援, 按救援血量站起继续单机。
  MP.downed = !!(snap && role === 'host' && wasDowned);
  if (!snap && wasDowned && G.state === 'fight') G.hp = clamp(lifeNum(G.hp), 150, 300); // 毒血不带回单机
  MP.bossTarget = null; MP.uiPause = false;
  if (MP.mate) MP.mate.group.visible = false;
  resetInputs();
  if (snap) {
    MP.grace = snap; coopArmGraceExpiry();
    if (role === 'guest') { // 房主断线: 客机冻结等新码, 不独自把 Boss 打成单机局
      coopCycle = snap.cycle; MP.forcedWeather = snap.weather;
      MP.snapBoss = null;
      for (const d of MP.guestDrops) d.visible = false;
      G.state = 'pause'; show(null);
      getAudio().setPaused(true); // 客机冻结同单机暂停挂起音频, 不在等待面板播战斗声
      if (MP.panel) { MP.panel.open();
        MP.panel.setStatus(coopPair('房主已断线：等房主发新邀请码，5 分钟内粘贴「加入房间」可中途恢复；点「断开联机」回标题',
          'Host disconnected: paste a new invite within 5 min to resume, or Disconnect to title'), false);
        MP.panel.statusEl.style.display = 'none'; MP.panel.diagFloat.style.display = 'none'; }
      coopHint(coopT('房主已断线，等待新邀请码重连', 'Host disconnected, waiting to reconnect'));
    } else { // 客机断线: 房主继续打(Boss 血暂保联机口径), Boss 改索房主, 不冻结
      coopCycle = snap.cycle; MP.forcedWeather = snap.weather;
      if (MP.panel) { MP.panel.open();
        MP.panel.setStatus(coopPair('队友已断线：重新「创建房间」发新邀请码，5 分钟内队友重进可中途恢复；关面板可先单机继续',
          'Teammate disconnected: create a new invite within 5 min to resume'), false);
        MP.panel.statusEl.style.display = 'none'; MP.panel.diagFloat.style.display = 'none'; }
      coopHint(coopT('队友已断线，可发新邀请码等重连', 'Teammate disconnected, send a new invite'));
    }
    MP.role = null; // 宽限期角色由 grace.role 记, 不残留判下一次 teardown
    return;
  }
  MP.pendingEnd = null;
  // 客机红圈/投射物/快照不残留进单机: 此前房主离开后红圈继续在单机倒计时、投射物继续飞
  for (const z of [...MP.guestZones.values()]) releaseZone(z);
  zones = zones.filter(q => !q.guest); MP.guestZones.clear();
  for (const pr of [...MP.guestProjs.values()]) releaseProjectile(pr);
  projectiles = projectiles.filter(q => !q.guest); MP.guestProjs.clear();
  MP.snapBoss = null;
  if (role === 'guest') MP.buildEpoch = (MP.buildEpoch || 0) + 1; // 客机建关中途断开不揭屏进房主关
  if (role === 'guest' && G.state === 'fight') {
    for (const mesh of MP.guestDrops)
      if (mesh.visible && Math.abs(mesh.position.x) <= 84 &&
          Math.abs(mesh.position.z) <= 84 &&
          !drops.some(d => d.mesh === mesh)) // 同网格不得双入表双发补给
        drops.push({ mesh, t:25 }); // 转真实掉落: 可拾取会过期(毒快照钳界外的不转)
      else if (!drops.some(d => d.mesh === mesh)) { scene.remove(mesh); disposeObject(mesh); }
    MP.guestDrops = []; }
  coopCycle = null; MP.forcedWeather = null; coopClearGrace();
  // 客机非战斗中断开(结算/菜单): 保留 guestSession 到回菜单/继续游戏才恢复
  // 自己关卡难度; 若立即恢复并清会话, 结算页点下一关/再玩会按单机跳关。
  // persist 期间仍按客机口径保护自己存档(0609)。
  if (role === 'guest' && (wasStarted || MP.guestSession)) MP.guestSession = true;
  MP.role = null; // 菜单未开局断开不留 guestSession/角色污染单机
  if (MP.mulApplied && bossState && !bossState.dead) { // 剩余玩家继续，Boss 血按比例恢复
    bossState.hp = Math.max(1, Math.round(bossState.hp / 1.6));
    bossState.max = Math.round(bossState.max / 1.6); MP.mulApplied = false; updateHUD();
  }
  if (MP.panel) { MP.panel.setStatus(coopPair('已断开（单机）', 'Disconnected (solo)'), false);
    MP.panel.statusEl.style.display = 'none'; MP.panel.diagFloat.style.display = 'none'; }
  if (wasStarted && G.state === 'fight')
    coopHint(reason === 'failed'
      ? coopT('连接失败：换个网络（如手机流量）或两人连同一 WiFi 重试',
          'Connection failed: try mobile data or the same Wi-Fi')
      : coopT('队友已离开，回到单机继续', 'Teammate left, continuing solo'));
}
function flushPendingGuestGold() { // 断线期客机击杀金币补发回执, 客机首杀/rich 成就照常归属
  const gn = Math.max(0, Math.floor(finNum(MP._pendingGuestGold)));
  if (!gn || !MP.net?.connected) return;
  MP._pendingGuestGold = 0; MP.goldSeq = (MP.goldSeq || 0) + 1;
  MP.net.send({ t:'gold', n:gn, seq:MP.goldSeq }); }
function coopResumeHost() { // 宽限内客机重进: 发恢复包, 本关不重开
  const g = MP.grace; coopClearGrace(); MP.expiredGrace = null;
  MP.started = true; MP.role = 'host'; coopCycle = g.cycle;
  MP.remote = null; MP.remoteAt = 0; // 恢复包重发只认恢复后客机新 pos, 旧 pos 不误停重发
  MP.forcedWeather = g.weather; MP.lastPong = performance.now();
  MP.heartbeatHoldUntil = performance.now() + 180000;
  if (!MP.mulApplied && bossState && !bossState.dead) { // 宽限曾到期已缩放则补回联机口径
    bossState.hp = Math.round(bossState.hp * 1.6);
    bossState.max = Math.round(bossState.max * 1.6); MP.mulApplied = true; updateHUD(); }
  const resumeMsg = { t:'resume', sid:MP.sid, stage:G.stage, diff:normDiff(G.diff), weather:g.weather, // 房主当前关卡难度为准: 宽限期退出重开后旧快照难度已过期
    cycle:g.cycle, guest:g.remote,
    boss:bossState ? { hp:bossState.hp, max:bossState.max,
      phase2:bossState.phase2 === true, weakT:clamp(finNum(bossState.weakT), 0, 3.5) } : null }; // 恢复二阶段/弱点: 此前客机重建一阶段靠快照补横幅重播
  MP.net.send(resumeMsg); flushPendingGuestGold();
  // 通道刚打开瞬间关键消息可能被丢(send 静默): 客机位置回来前每 2s 重发, 客机防重复
  clearInterval(MP.resumeRetryT); let tries = 0;
  MP.resumeRetryT = setInterval(() => {
    if (!MP.net?.connected || coopRemoteFresh() || ++tries > 15)
      { clearInterval(MP.resumeRetryT); return; }
    MP.net.send(resumeMsg); }, 2000);
  MP.uiPause = false; if (G.state === 'pause') G.state = 'fight';
  getAudio().setPaused(false);
  if (curScreen === 'pause') show(null);
  if (MP.panel) MP.panel.close();
  coopHint(coopT('队友已重连，继续战斗！', 'Teammate reconnected!'));
}
const COOP_SEEN_GUEST = ['_goldSeen','_hurtSeen','_ammoGrantSeen','_dropGrantSeen',
  '_endSeen','_boomSeen','_expBoomSeen','_downSeen','_reviveSeen','_bothDownSeen'];
const COOP_SEEN_HOST = ['_claimSeen','_claimMinSeen','_expHitSeen',
  '_downSeen','_reviveSeen','_bothDownSeen'];
function coopClearSeen(names) { for (const n of names) { MP[n]?.clear?.(); delete MP[n + 'Hw']; } }
// 对端换页/换房主 = 新会话: 其 seq 计数从头, 旧会话 seen 集/序号水位必须清,
// 否则新会话 start/gold/claim seq 与旧值碰撞被误挡(金币不发/打 Boss 无伤害/进不了关)。
// 同会话内 sid 不变, 去重照常。无 sid 的消息不触发清序号: 否则同会话重复
// start(无 sid 重放)会被误判新会话而重建本关; 旧版房主跨会话序号碰撞为已知取舍。
function coopPeerSession(sid, names) {
  // sid 毒值(对象/数组每次新引用)不得冒充新会话反复清序号去重
  if (typeof sid !== 'string' || !sid || sid.length > 64) return false;
  const id = sid;
  if (id === MP.peerSid) return false;
  MP.peerSid = id; coopClearSeen(names);
  MP.lastPosSeq = 0; MP.lastSnapSeq = 0; MP.lastStartSeq = 0;
  return true; }
async function coopGuestResume(m) {
  if (!Number.isInteger(m.stage) || m.stage < 1 || m.stage > 7) return; // 毒恢复包不串关
  if (MP.started && !MP.grace) return; // 战斗中陈旧/重放 resume 不重建本关回血重置 Boss(真重连时 started 已清/有宽限)
  if (coopPeerSession(m.sid, COOP_SEEN_GUEST)) MP.resumedAt = 0; // 新房主会话恢复不被旧防重计时挡
  if (MP.started && MP.resumedAt && performance.now() - MP.resumedAt < 60000) return; // 重发防重复建关
  MP.resumedAt = performance.now();
  const g = (MP.grace?.role === 'guest' && MP.grace.stage === m.stage) ? MP.grace : null;
  const freshPage = !MP.guestSession; // 下方会置 guestSession=true, 先记是否换页重进
  coopClearGrace();
  loadSaveData(); MP.ownUnlocked = progressStage();
  // 旧版房主 resume 不带 diff/毒值: 用宽限快照难度, 无快照同会话保持当前, 换页首进才回普通
  G.diff = [0,1,2].includes(m.diff) ? m.diff
    : normDiff(g?.diff ?? (freshPage ? 1 : G.diff));
  coopCycle = Number.isFinite(m.cycle) ? Math.min(99, Math.max(0, m.cycle | 0)) : 0;
  G.freshRun = false; MP.guestSession = true;
  MP.forcedWeather = WEATHER_TYPES.includes(m.weather) ? m.weather : null;
  if (!g && freshPage) { // 换页重进无本地快照: 金币/弹药/武器以自己存档为准(同首进联机, 不吃菜单残留 G; 同会话宽限过期则保留本局数字)
    G.gold = save.score | 0; G.bossKills = save.bossKills | 0;
    G.mag = [...save.ammo]; G.reserve = [...save.reserve];
    G.armor = clamp(save.armor ?? 100, 0, 100);
    G.weapon = Math.min(4, Math.max(0, save.weapon | 0)); }
  G.weapon = Math.min(hostWeaponCap(m.stage, coopCycle),
    Math.max(0, Math.floor(finNum(G.weapon)))); // 持枪跟随房主关解锁(同 start)
  MP.started = true; MP.role = 'guest';
  MP.downed = false; MP.remoteDowned = false; MP.lastPong = performance.now();
  MP.heartbeatHoldUntil = performance.now() + 180000;
  if (MP.panel) MP.panel.close();
  { const epoch = MP.buildEpoch || 0; // 建关中收到恢复不丢弃/不把快照套到旧关
    while (buildingStage) { await new Promise(r => setTimeout(r, 100));
      if ((MP.buildEpoch || 0) !== epoch || !MP.started) return; } }
  await buildStage(m.stage);
  // 恢复断线瞬间状态: 本机快照优先(位置/血/护甲/弹药/金币/武器/倒地), 其次房主记的客机位置血量
  if (g) { const fin = (v, d) => Number.isFinite(v) ? v : d;
    G.pos.set(clamp(fin(g.pos.x, 0), -83.5, 83.5), clamp(fin(g.pos.y, 1.72), 1.72, 4.6),
      clamp(fin(g.pos.z, 50), -83.5, 83.5)); // 宽限快照毒坐标不带回战斗
    G.yaw = Math.atan2(Math.sin(fin(g.pos.yaw, 0)), Math.cos(fin(g.pos.yaw, 0)));
    G.pitch = clamp(fin(g.pos.pitch, 0), -1.02, 1.15);
    G.hp = clamp(lifeNum(g.hp, 300), 1, 300); G.armor = clamp(lifeNum(g.armor), 0, 100); G.mag = [...g.mag]; // 宽限快照毒血甲不带回战斗
    G.reserve = [...g.reserve]; G.gold = dispGold(g.gold);
    G.weapon = Math.min(hostWeaponCap(m.stage, coopCycle),
      Math.max(0, Math.floor(finNum(g.weapon)))); // 宽限快照毒金币/持枪自愈, 不带 NaN 余额/未解锁枪进战斗/商店
    G.combo = clamp(Math.floor(Number(g.combo)) || 0, 0, 9999);
    G.maxCombo = Math.max(G.combo, clamp(Math.floor(Number(g.maxCombo)) || 0, 0, 9999));
    G.comboT = coopComboWindow(G.combo, g.comboT);
    MP.downed = g.downed === true; if (MP.downed) { G.hp = 1; resetInputs(); } // 毒字符串不假倒地
    switchWeapon(G.weapon, true); }
  else if (m.guest) { const fin = (v, d) => Number.isFinite(v) ? v : d;
    G.pos.set(clamp(fin(m.guest.x, G.pos.x), -83.5, 83.5), clamp(fin(m.guest.y, 1.72), 1.72, 4.6),
      clamp(fin(m.guest.z, G.pos.z), -83.5, 83.5)); // 毒坐标不进位置(此前±84/y0: 眼睛埋地里贴墙外)
    G.yaw = Math.atan2(Math.sin(fin(m.guest.yaw, 0)), Math.cos(fin(m.guest.yaw, 0)));
    G.hp = clamp(lifeNum(m.guest.hp, G.hp), 1, 300);
    G.combo = clamp(Math.floor(Number(m.guest.combo)) || 0, 0, 9999); // 房主记的客机连击(换页恢复不归零)
    G.maxCombo = Math.max(G.maxCombo || 0, G.combo,
      clamp(Math.floor(Number(m.guest.maxCombo)) || 0, 0, 9999)); // 房主记的最高连击同恢复, 换页结算不低报
    G.comboT = coopComboWindow(G.combo, m.guest.comboT);
    MP.downed = m.guest.downed === true; if (MP.downed) { G.hp = 1; resetInputs(); } }
  if (m.boss && bossState && Number.isFinite(m.boss.hp) && Number.isFinite(m.boss.max)) {
    bossState.max = clamp(m.boss.max, 1, Math.round(stageDef().hp * 1.3 * 1.6 * 4.5)); // 合法上限=困难x联机x周目封顶, 毒大 max 不毒化血条/二阶段派生
    bossState.hp = clamp(m.boss.hp, 1, bossState.max);
    // 二阶段恢复不重播半血横幅/怒吼; 旧版房主缺字段按血量比例派生, 毒字符串不误判
    bossState.phase2 = m.boss.phase2 === true ||
      (m.boss.phase2 === undefined && bossState.hp <= bossState.max / 2);
    bossState.weakT = Number.isFinite(m.boss.weakT)
      ? clamp(m.boss.weakT, 0, 3.5) : 0;
    if (bossState.weakT > 0) bossState.weakLineT = G.time;
    if (boss?.parts?.weakCore)
      boss.parts.weakCore.visible = bossState.weakT > 0; }
  MP.uiPause = false; updateHUD(); persist();
  MP.net?.send({ t:'hello', sid:MP.sid }); // 告知房主本页会话, 换页后 claim seq 从头不清会被误挡
  coopHint(coopT('已重连，恢复战斗！', 'Reconnected, battle resumed!'));
}
function coopLeave() {
  const wasGuest = MP.role === 'guest' || MP.net?.role === 'guest' || MP.guestSession;
  MP.expiredGrace = null; // 主动离房后过期宽限不残留劫持下一次新会话误发 resume
  persist(); // 离房先落盘本局金币/弹药: 此前战斗中离开不存, 菜单最高分旧值且继续游戏按存档回滚已赚金币(客机 persist 自带关卡/难度保护)
  coopClearGrace();
  if (MP.net?.connected) MP.net.send({ t:'leave' });
  MP.net?.close(false); coopTeardown('left');
  MP.role = null;
  if (wasGuest) coopRestoreOwnProgress(); // 主动离开回菜单: 关卡难度回自己存档
  MP.buildEpoch = (MP.buildEpoch || 0) + 1; // 建关中离开: 构建完成不揭屏复活
  MP.buildCancelRestore = { stage:G.stage, diff:G.diff };
  clearWeaponTransients(); // ADS/换弹/切枪瞬态不残留菜单
  if (MP.panel) MP.panel.close();
  // 结算页离房同样回菜单: 此前客机停在结果屏且 guestSession 已清,
  // 点下一关/新周目会按单机跳过自己进度(房主关卡当自己进度)
  if (G.state === 'fight' || G.state === 'pause' || G.state === 'result') {
    clearSkillFx(); clearPlayerStatus(); clearHurtFx();
    G.state = 'menu'; show('menu');
    silenceAllAudio(); }
}
async function coopStartHost(stageNum, diff) {
  if (!MP.net?.connected || MP.net.role !== 'host' || buildingStage) return; // 双击下一关/重开不重复发 start
  if (stageNum == null && MP.started) { // 诊断面板误触开始不重开已开局战斗
    coopHint(coopT('已在联机战斗中', 'Co-op battle already started')); return; }
  if (stageNum == null) { // 面板开始：继续锁定存档难度/进度，重新开始可选难度
    loadSaveData();
    if (hasSaveProgress()) restoreFromSave();
    else { G.stage = 1; G.diff = normDiff(restartDiff); G.freshRun = true; G.gold = 0;
      G.bossKills = 0; G.weapon = 0; }
    stageNum = G.stage; diff = G.diff;
  } else { G.diff = normDiff(diff ?? G.diff); G.freshRun = false;
    stageNum = clampStageVal(stageNum, clampStageVal(G.stage, progressStage())); } // 毒关卡不发出: 客机拒毒 start 而房主自建毒关必分叉
  coopClearGrace(); MP.expiredGrace = null; // 全新开局不吃过期宽限快照
  MP.role = 'host'; MP.guestSession = false; MP.lastPong = performance.now(); MP.heartbeatHoldUntil = performance.now() + 180000;
  MP.ownUnlocked = progressStage();
  const weatherType = pickWeather(stageNum);
  MP.forcedWeather = weatherType; MP.started = true; coopCycle = saveCycle(); // 房主周目为准
  MP.startSeq = (MP.startSeq || 0) + 1;
  MP.net.send({ t:'start', sid:MP.sid, seq:MP.startSeq, stage:stageNum, diff:G.diff, weather:weatherType, cycle:coopCycle });
  flushPendingGuestGold(); // 宽限过期后以新局重进同样补发断线期客机金币
  if (MP.panel) MP.panel.close();
  await buildStage(stageNum);
}
async function coopGuestStart(m) {
  if (!Number.isInteger(m.stage) || m.stage < 1 || m.stage > 7) return; // 毒关卡不串关
  if (MP.started && typeof m.sid === 'string' && m.sid && MP.peerSid &&
      m.sid !== MP.peerSid) return; // 战斗中异 sid start 不清去重集放行旧回执重放(换房主须先断开走宽限)
  coopPeerSession(m.sid, COOP_SEEN_GUEST); // 新房主会话先清旧序号水位再判 seq
  // seq 毒跳变不毒化水位(合法 start 序号逐次+1, 单页不可能上万次开局)
  if (!Number.isInteger(m.seq) || m.seq < 1 || m.seq > 10000 ||
      m.seq <= (MP.lastStartSeq || 0) ||
      ((MP.lastStartSeq || 0) > 0 && m.seq > MP.lastStartSeq + 1000)) return; // 重复/旧 start 不重建本关(回满血/回出生点)
  MP.lastStartSeq = m.seq;
  const firstJoin = !MP.started;
  coopClearGrace(); MP.role = 'guest'; MP.lastPong = performance.now(); MP.heartbeatHoldUntil = performance.now() + 180000;
  loadSaveData(); MP.ownUnlocked = progressStage();
  if (firstJoin) { // 首进联机: 金币/弹药/武器/护甲以自己存档为准(导入未刷新也不被旧 G 覆盖)
    G.gold = save.score | 0; G.bossKills = save.bossKills | 0;
    G.mag = [...save.ammo]; G.reserve = [...save.reserve];
    G.armor = clamp(save.armor ?? 100, 0, 100);
    G.weapon = Math.min(4, Math.max(0, save.weapon | 0)); }
  // 旧版房主 start 不带 diff/毒值: 会话内保持房主难度不掉回普通, 首进才回普通(快照再纠正)
  G.diff = [0,1,2].includes(m.diff) ? m.diff : (firstJoin ? 1 : normDiff(G.diff));
  coopCycle = Number.isFinite(m.cycle) ? Math.min(99, Math.max(0, m.cycle | 0)) : 0; // 以房主周目为准, 不写自己存档 cycle
  // 持枪跟随房主关解锁: 自己高关枪/上一局高关枪进房主低关局钳回已解锁
  G.weapon = Math.min(hostWeaponCap(m.stage, coopCycle),
    Math.max(0, Math.floor(finNum(G.weapon))));
  G.freshRun = false; MP.guestSession = true;
  MP.forcedWeather = WEATHER_TYPES.includes(m.weather) ? m.weather : null;
  MP.started = true;
  MP.downed = false; MP.remoteDowned = false;
  if (MP.panel) MP.panel.close();
  MP.net?.send({ t:'hello', sid:MP.sid }); // 房主据此清旧客机 claim 去重(换页 seq 从头)
  // 建关中收到下一关 start(客机加载慢/房主已结算进下一关): 排队等当前构建完再建,
  // 此前 buildStage 守卫直接丢弃, 客机卡旧关与房主快照关卡不一致
  const epoch = MP.buildEpoch || 0;
  while (buildingStage) { await new Promise(r => setTimeout(r, 100));
    if ((MP.buildEpoch || 0) !== epoch || !MP.started || MP.role !== 'guest') return; }
  buildStage(m.stage);
}
const coopWeaponOk = w => Number.isInteger(w) && w >= 0 &&
  w <= hostWeaponCap(clampStageVal(G.stage, 1), ngCycle()); // 房主关未解锁枪申领/持枪/fx不按锁定枪结算显示(客机持枪钳同口径,新周目全解锁)
const coopWeakOpen = () => { const _we = bossState?.weakEndedAt;
  return !!(bossState && (bossState.weakT > 0 ||
    (Number.isFinite(_we) && _we > 0 && _we <= performance.now() &&
      performance.now() - _we < 600))); }; // 毒未来戳不得永久按弱点倍率放行申领
function coopClaimCap(w, lv, part, dist, combo) {
  if (!coopWeaponOk(w)) return 0; // 毒消息 w 越界此前让 effectiveStats 抛错崩房主帧
  const st = effectiveStats(w, { [w]:[clamp(Math.floor(finNum(lv)), 0, 3),0,0,0,0] }); // 毒 lv 字符串不抬上限
  const weakOpen = coopWeakOpen();
  const comboN = (typeof combo === 'number' && Number.isFinite(combo))
    ? clamp(Math.floor(combo), 0, 9999) : 0; // 毒连击(Infinity/字符串)不抬弱点上限
  const pm = part === 'weak' && weakOpen ? (comboN >= 50 ? 5 : 4)
    : part === 'head' ? st.headMul : (st.partMul[part] ?? 1);
  const d = Number.isFinite(dist) ? Math.max(0, dist) : 20;
  return st.dmg * falloffMul(st, d) * pm * 1.15 + 1;
}
const coopClaimDmg = (m, cap) => Number.isFinite(m.dmg)
  ? Math.min(Math.max(0, m.dmg), cap) : 0; // NaN 伤害不得毒化 Boss/油桶 hp
const coopClaimPart = part => ['weak','head','chest','abdomen','arm','leg']
  .includes(part) ? part : 'chest'; // 部位白名单, 毒部位不进伤害/飘字口径
function coopClaimDist(m, tx, tz) {
  let d = Number.isFinite(m.dist) ? Math.max(0, m.dist) : 20;
  if (coopRemoteFresh() && Number.isFinite(MP.remote.x) &&
      Number.isFinite(MP.remote.z))
    d = Math.max(d, Math.hypot(MP.remote.x - tx, MP.remote.z - tz) - 15);
  return d; }
function coopRateOk() { // 申领限速：霰弹逐弹丸也够用，防刷
  const now = performance.now();
  MP.claimWin = MP.claimWin.filter(x => now - x < 1000);
  if (MP.claimWin.length >= 60) return false;
  MP.claimWin.push(now); return true;
}
function coopHurtGuest(dmg, fromX, fromZ, extra = {}) {
  if (!coopHost() || MP.remoteDowned || !coopRemoteFresh()) return;
  MP.hurtSeq = (MP.hurtSeq || 0) + 1; // 序号供客机去重, 重复消息不双结算
  MP.net.send({ t:'hurt', seq:MP.hurtSeq, stage:G.stage, dmg, fromX, fromZ, ...extra });
}
function coopSeenOnce(setName, id) { // 重复/乱序消息去重(有界集合+高水位)
  // 无序号/小数/负数/天文序号=毒包, 拒绝且不毒化水位(合法 seq 逐条+1,
  // 单会话不可能五百万条; 已建立水位后跳变超 20 万同样拒收不消费)
  if (!Number.isInteger(id) || id < 0 || id > 5000000) return true;
  if ((MP[setName + 'Hw'] || 0) > 0 && id > MP[setName + 'Hw'] + 200000) return true;
  // 集合只留最近 128 个: 更旧序号重放靠高水位挡(合法消息可靠有序/红圈乱序幅度远小于 128)
  if (id <= (MP[setName + 'Hw'] || 0) - 128) return true;
  const set = MP[setName] || (MP[setName] = new Set());
  if (set.has(id)) return true;
  set.add(id); if (set.size > 128) set.delete(set.values().next().value);
  MP[setName + 'Hw'] = Math.max(MP[setName + 'Hw'] || 0, id);
  return false; }
const coopSeenOnceOpt = (setName, id) => // 旧版对端无 seq 的消息兼容接受, 带 seq 才去重
  Number.isFinite(id) ? coopSeenOnce(setName, id) : false;
function coopHurtGuestNear(x, z, dmg, r, extra) {
  if (!coopHost() || !coopRemoteFresh() || MP.remoteDowned) return;
  if (Math.hypot(MP.remote.x - x, MP.remote.z - z) < r && MP.remote.y < 3.2)
    coopHurtGuest(dmg, x, z, extra || {});
}
function coopBossTargetPos(dt = 1/60) { // 距离+仇恨衰减，1.5s 重评，倒地不选
  if (MP.bossTarget !== 'host' && MP.bossTarget !== 'guest') MP.bossTarget = null; // 毒 target 不进快照/诊断
  if (!coopHost() || !coopRemoteFresh() ||
      !Number.isFinite(MP.remote?.x) || !Number.isFinite(MP.remote?.z)) {
    MP.bossTarget = coopOn() ? 'host' : MP.bossTarget; return G.pos; }
  if (!Number.isFinite(MP.targetT) || MP.targetT > 1.5) MP.targetT = 0; // 毒重评计时此前永不重评
  if (MP.downed && !MP.remoteDowned) { MP.bossTarget = 'guest'; // 房主倒地立即改索客机,不等重评
    return { x:MP.remote.x, y:MP.remote.y, z:MP.remote.z }; }
  if (MP.remoteDowned && !MP.downed) { MP.bossTarget = 'host'; return G.pos; }
  MP.targetT -= Number.isFinite(dt) && dt > 0 ? dt : 1/60; // 按真实 dt: 低帧时固定 1/60 让重评拉长数倍
  if (MP.targetT <= 0) {
    MP.targetT = 1.5;
    const bp = bossState.pos;
    const dH = Math.hypot(G.pos.x - bp.x, G.pos.z - bp.z);
    const dG = Math.hypot(MP.remote.x - bp.x, MP.remote.z - bp.z);
    MP.aggroHost = clamp(finNum(MP.aggroHost), 0, 30000);
    MP.aggroGuest = clamp(finNum(MP.aggroGuest), 0, 30000); // 毒仇恨自愈, NaN 此前让客机永不被索敌
    const sH = (MP.downed ? -1e9 : 60 / (10 + dH) + MP.aggroHost * 0.02);
    const sG = (MP.remoteDowned ? -1e9 : 60 / (10 + dG) + MP.aggroGuest * 0.02);
    MP.bossTarget = sG > sH ? 'guest' : 'host';
  }
  return MP.bossTarget === 'guest' && !MP.remoteDowned
    ? { x:MP.remote.x, y:MP.remote.y, z:MP.remote.z } : G.pos;
}
function coopExplodeVisual(b) {
  if (!b || b.userData.dead === true) return; b.userData.dead = true; b.visible = false;
  const pos = _boomV.copy(b.position); pos.y += 0.6;
  burst(pos, 0xff7722, 70, 14); burst(pos, 0xffcf3d, 40, 10);
  explosionFx(pos, 1.25); boomSound(1, pos);
  if (G.state === 'fight') G.shake = Math.min(0.7, finNum(G.shake) + 0.3); // 结算屏迟到爆炸只同步隐藏不震屏
  const d = G.pos.distanceTo(b.position);
  if (d < 6) hurtPlayer(30 + (8 - 30) * (d / 6), undefined, undefined, 'self'); // 客机自判油桶自伤不吃周目缩放
}
function coopGrantAmmo() {
  let gained = false;
  for (let i = 0; i < 5; i++) if (weaponUnlocked(i) &&
    grantReserve(i, AMMO_CRATE_PICKUP) > 0) gained = true; // 全满报已满不报假获得
  if (gained) { beep(700, 1050, 0.15, 'sine', 0.1); banner(t('ammoCrate'), 1100); updateHUD(); }
  else banner(t('ammoFull'), 900);
  return gained;
}
function coopOnMsg(m) {
  if (!m || !m.t) return;
  switch (m.t) {
    case 'ping': MP.net.send({ t:'pong', ts:m.ts }); break;
    case 'pong': if (Number.isFinite(m.ts)) MP.net.ping =
        clamp(Math.round(performance.now() - m.ts), 0, 10000); // 毒 ts 不把延迟显示成负数/NaN
      MP.lastPong = performance.now(); coopTopCounter(); break;
    case 'hello': if (MP.net.role === 'host' && coopPeerSession(m.sid, COOP_SEEN_HOST))
        MP.claimWin = []; break; // 客机换页: claim seq 从头, 清旧去重
    case 'leave': MP.net.close(false); coopTeardown('peer-left'); break;
    case 'start': if (MP.net.role === 'guest') coopGuestStart(m); break;
    case 'resume': if (MP.net.role === 'guest') coopGuestResume(m); break;
    case 'pos': if (![m.x, m.y, m.z].every(Number.isFinite)) break; // 毒坐标不进队友/Boss索敌
      if (Number.isFinite(m.stage) && m.stage !== G.stage) break; // 上一关迟到 pos 不串关
      if (!Number.isInteger(m.seq) || m.seq < 1 || m.seq > 5000000 ||
          m.seq <= MP.lastPosSeq ||
          (MP.lastPosSeq > 0 && m.seq > MP.lastPosSeq + 200000)) break; // 缺/毒/跳变 seq 与旧包同拒, 不毒化水位冻住队友
      MP.lastPosSeq = m.seq;
      m.x = clamp(m.x, -83.5, 83.5); m.y = clamp(m.y, 1.72, 4.6); m.z = clamp(m.z, -83.5, 83.5); // 玩家真实边界±83.5/眼高[1.72,桶顶跳跃~4.4]
      // 姿态字段同钳: NaN yaw 曾永久毒化队友朝向 (dy=NaN 后好 pos 也救不回),
      // 极大 yaw 让朝向归一 while 挂死, NaN speed/hurt/reloading 毒化步态平滑量
      { const fin = (v, d) => Number.isFinite(v) ? v : d;
        m.yaw = Math.atan2(Math.sin(fin(m.yaw, MP.remote?.yaw || 0)),
          Math.cos(fin(m.yaw, MP.remote?.yaw || 0)));
        m.pitch = clamp(fin(m.pitch, 0), -1.2, 1.2);
        m.hp = clamp(lifeNum(m.hp, 300), 0, 300);
        m.combo = clamp(Math.floor(fin(m.combo, 0)), 0, 9999); // 客机连击同步(100连革命之怒弱点冷却房主判定)
        m.maxCombo = clamp(Math.floor(fin(m.maxCombo, 0)), 0, 9999); // 换页重连恢复最高连击
        m.comboT = clamp(fin(m.comboT, 0), 0, 2.5); // 换页重连恢复剩余窗口
        m.rev = clamp(lifeNum(m.rev, 0), 0, 3);
        m.speed = clamp(fin(m.speed, 0), 0, 18); // 合法上限=冲刺7.4*连击1.1*翻滚2.1=17.1, 此前钳12低报队友翻滚步态
        m.dirF = clamp(fin(m.dirF, 1), -1, 1); m.dirS = clamp(fin(m.dirS, 0), -1, 1);
        m.hurt = clamp(fin(m.hurt, 0), 0, 1);
        m.reloading = clamp(fin(m.reloading, 0), 0, 1);
        m.reloadDur = clamp(fin(m.reloadDur, 0), 0, 4);
        m.weapon = coopWeaponOk(m.weapon) ? m.weapon : 0; // 毒持枪下标钳制, 队友模型不隐形
        m.sprint = !!m.sprint; m.ads = !!m.ads; m.roll = !!m.roll;
        m.airborne = !!m.airborne; m.switching = !!m.switching; m.crouch = !!m.crouch; }
      MP.remote = m; MP.remoteAt = performance.now();
      // 救援完成瞬间陈旧 pos(倒地者处理 revive 前发出)不得把 remoteDowned 回滚成 true,
      // 否则救援者紧接着倒地会被误判双方倒地直接结算; 真再倒地有 downed 消息清宽限。
      if (!(m.downed === true && performance.now() < MP.reviveGraceUntil)) MP.remoteDowned = m.downed === true; // 毒字符串 'false' 不误判队友倒地
      if (MP.downed && m.rev > 0) banner(coopT(`队友救援中… ${Math.min(100, Math.round(m.rev/3*100))}%`,
        `Teammate reviving... ${Math.min(100, Math.round(m.rev/3*100))}%`), 500, false, 'revive'); // 倒地者也看到救援进度,双方一致
      break;
    case 'fx': { if (!coopOn() || G.state !== 'fight' || MP.remoteDowned) break; // 菜单/结算/倒地队友不响枪声不刷火花
      // 队友枪声空间化 + 枪口火光 + 持枪后坐
      if (![m.x, m.y, m.z, m.yaw].every(Number.isFinite)) break; // 毒坐标不进粒子/音频
      m.x = clamp(m.x, -83.5, 83.5); m.y = clamp(m.y, 0, 8); m.z = clamp(m.z, -83.5, 83.5);
      m.yaw = Math.atan2(Math.sin(m.yaw), Math.cos(m.yaw));
      MP.mateRecoil = 1;
      _mateFxPos.x = m.x; _mateFxPos.y = m.y; _mateFxPos.z = m.z;
      if (coopWeaponOk(m.w)) { ensureAudio(); getAudio().gun(m.w, _mateGunOpts); }
      burst(_vAt(m.x - Math.sin(m.yaw) * 0.8, m.y - 0.1,
        m.z - Math.cos(m.yaw) * 0.8), 0xffc06a, 5, 3);
      break; }
    case 'claim': { // 房主：客机 Boss 伤害申领限幅结算
      if (MP.net?.role !== 'host' || coopSeenOnce('_claimSeen', m.seq)) break; // 先消费序号: 结算期申领重放到同关重开不白打 Boss
      if (!coopHost() || G.state !== 'fight' || MP.remoteDowned || !bossState || bossState.dead || m.stage !== G.stage) break; // 结算后迟到申领不结算
      if (!coopRateOk()) break;
      MP.recv++;
      let part = coopClaimPart(m.part);
      if (part === 'weak' && !coopWeakOpen()) part = 'chest'; // 弱点已关申领部位降级躯干(飘字/受击动作不报假弱点, 与小弟 weak 归 chest 同口径)
      const cap = coopClaimCap(m.w, m.lv, part,
        coopClaimDist(m, bossState.pos.x, bossState.pos.z), m.combo);
      const dmg = coopClaimDmg(m, cap);
      if (dmg > 0) { const fin = (v, d) => Number.isFinite(v) ? clamp(v, -90, 90) : d;
        damageBoss(dmg, _vAt(fin(m.x, bossState.pos.x), fin(m.y, 3), fin(m.z, bossState.pos.z)),
          part, m.w, true); } // 房主按客机枪械判减速/冻结; 仇恨在 damageBoss 按归属记一次
      coopTopCounter(); break; }
    case 'claimMin': {
      if (MP.net?.role !== 'host' || coopSeenOnce('_claimMinSeen', m.seq)) break; // 先消费序号, 且不吃限速窗
      if (!coopHost() || G.state !== 'fight' || MP.remoteDowned || m.stage !== G.stage) break;
      if (!coopRateOk()) break;
      MP.recv++;
      let best = null, bd = 7;
      if (!Number.isFinite(m.mx) || !Number.isFinite(m.mz)) { coopTopCounter(); break; } // 毒坐标不靠字符串强转匹配
      for (const mn of minions) { if (mn.dead) continue;
        const gp = mn.model.group.position;
        const d = Math.hypot(gp.x - m.mx, gp.z - m.mz);
        if (d < bd) { bd = d; best = mn; } } // 坐标就近匹配不串怪
      if (best) { const gp = best.model.group.position;
        const part = coopClaimPart(m.part) === 'weak' ? 'chest'
          : coopClaimPart(m.part); // 小弟无弱点部位, 不吃 Boss 弱点倍率上限
        const cap = coopClaimCap(m.w, m.lv, part,
          coopClaimDist(m, gp.x, gp.z), m.combo);
        const dmg = coopClaimDmg(m, cap);
        if (dmg > 0) { const fin = (v, d) => Number.isFinite(v) ? clamp(v, -90, 90) : d; // 小弟仇恨在 damageMinion 按归属单源记
          damageMinion(best, dmg, _vAt(fin(m.x, gp.x),
            fin(m.y, 2), fin(m.z, gp.z)), part, true, m.w); } }
      coopTopCounter(); break; }
    case 'expHit': {
      if (MP.net?.role !== 'host' || coopSeenOnce('_expHitSeen', m.seq)) break; // 先消费序号: 结算期申领不扣新桶 hp
      if (!coopHost() || G.state !== 'fight' || MP.remoteDowned || m.stage !== G.stage) break;
      if (!coopRateOk()) break;
      const b = (Number.isInteger(m.i) && stage && m.i >= 0 &&
        m.i < stage.explosives.length) ? stage.explosives[m.i] : null; // 毒索引('length'等)不抛错
      if (b && b.userData.dead !== true) {
        const cap = coopClaimCap(m.w, m.lv, 'chest',
          coopClaimDist(m, b.position.x, b.position.z), 0); // 与 Boss/小弟申领同上限: 此前 x2.6 伪造一发申领炸桶(合法逐弹丸伤害本就在上限内)
        b.userData.hp = barrelHp(b) - coopClaimDmg(m, cap);
        if (b.userData.hp <= 0) explodeBarrel(b, true); } // 客机打爆: 金币/连击/仇恨归客机
      break; }
    case 'expBoom': if (MP.net?.role === 'guest' && !coopSeenOnceOpt('_expBoomSeen', m.seq) &&
        coopGuest() && (m.stage == null || m.stage === G.stage) &&
        Number.isInteger(m.i) && stage && m.i >= 0 && m.i < stage.explosives.length) {
      coopExplodeVisual(stage.explosives[m.i]);
      // 客机打爆的连击回执: 逐个 addCombo 保阈值横幅恰达; 上限=Boss+3小弟
      const cn = clamp(Math.floor(finNum(m.combo)), 0, 4);
      if (cn > 0 && G.state === 'fight') { for (let k = 0; k < cn; k++) addCombo();
        updateHUD(); } }
      break; // 上一关迟到/重开后重放爆炸不炸本关新桶(旧版对端无 stage/seq 兼容)
    case 'ammoCrate': {
      if (!coopHost() || G.state !== 'fight' || MP.remoteDowned || m.stage !== G.stage ||
          bossState?.dead || !coopRemoteFresh()) break; // 结算/死亡演出不发回执污染客机快照恢复
      const c = (Number.isInteger(m.i) && stage && m.i >= 0 &&
        m.i < stage.ammoCrates.length) ? stage.ammoCrates[m.i] : null;
      if (c && c.visible && !(c.userData.cool > 0) && MP.remote &&
          Number.isFinite(MP.remote.y) && MP.remote.y < 3.2 &&
          Math.hypot(MP.remote.x - c.position.x, MP.remote.z - c.position.z) < 3.2 &&
          lineClear(MP.remote.x, MP.remote.z, c.position.x, c.position.z, 0.3, true, 1.8)) { // 房主同验隔墙申领
        c.visible = false; c.userData.cool = 45;
        MP.ammoGrantSeq = (MP.ammoGrantSeq || 0) + 1;
        MP.net.send({ t:'ammoGrant', seq:MP.ammoGrantSeq }); }
      break; }
    case 'ammoGrant': if (coopGuest() && !coopSeenOnce('_ammoGrantSeen', m.seq) &&
        G.state === 'fight' && !bossState?.dead && !MP.downed) coopGrantAmmo(); // 倒地迟到回执不发弹药(序号照消费), 与单机拾取倒地门控一致 break; // 死亡演出迟到回执不发, 序号照消费 // 先消费序号: 结算期迟到回执不改血弹, 也不留到下一关重放
    case 'dropClaim': {
      if (!coopHost() || G.state !== 'fight' || MP.remoteDowned || m.stage !== G.stage ||
          bossState?.dead || !coopRemoteFresh()) break; // 死亡演出申领不发
      let i = -1, bd = 2.6;
      drops.forEach((d, k) => { const dd = Math.hypot(d.mesh.position.x - m.x,
        d.mesh.position.z - m.z); if (dd < bd) { bd = dd; i = k; } });
      // 最近匹配: 此前取第一个 2.6m 内的包, 两包相邻时申领 B 被 A 的距离判定挡死
      // 按人到掉落包本体的距离判定(此前按申领点, 人可隔 5.8m 隔空领取)
      if (i >= 0 && MP.remote && Number.isFinite(MP.remote.y) && MP.remote.y < 3.2 &&
          Math.hypot(MP.remote.x - drops[i].mesh.position.x,
            MP.remote.z - drops[i].mesh.position.z) < 3.2 &&
          lineClear(MP.remote.x, MP.remote.z, drops[i].mesh.position.x,
            drops[i].mesh.position.z, 0.3, true, 1.8)) { // 房主同验隔墙申领
        scene.remove(drops[i].mesh); disposeObject(drops[i].mesh);
        drops.splice(i, 1);
        MP.dropGrantSeq = (MP.dropGrantSeq || 0) + 1;
        MP.net.send({ t:'dropGrant', seq:MP.dropGrantSeq }); }
      break; }
    case 'dropGrant': if (coopGuest() && !coopSeenOnce('_dropGrantSeen', m.seq) &&
        G.state === 'fight' && !bossState?.dead) { // 同 ammoGrant 先消费序号防跨关重放, 死亡演出不发
      for (let k = 0; k < 5; k++) if (weaponUnlocked(k))
        grantReserve(k, AMMO_PICKUP[k]);
      if (!MP.downed) grantDropHp(); // 倒地不靠补给包回血绕过救援
      banner(coopT('补给包：弹药+生命', 'Supply: ammo + HP'), 1100); updateHUD(); }
      break;
    case 'gold': { if (!coopGuest() || !Number.isFinite(m.n) || coopSeenOnce('_goldSeen', m.seq)) break; // 回执只发客机, 房主不吃
      const gn = clamp(Math.round(m.n), 0, 5000); // 重复/毒金币回执不双发不刷钱
      const goldBefore = dispGold(G.gold);
      G.gold = Math.min(999999999, goldBefore + gn); // 贴上限不产生幻影金
      const credited = G.gold - goldBefore; // 横幅报实际入账, 不报超发数
      const newFirst = gn > 0 && grantAch('first-kill', true);
      const hadRich = Array.isArray(save.ach) && save.ach.includes('rich');
      updateHUD(); // 客机击杀小弟金币回执; rich 可能在此锁定
      const newRich = !hadRich && Array.isArray(save.ach) && save.ach.includes('rich');
      persist(); // 回执即落盘: 结算后迟到回执此前只进内存, 结算数字旧值且回菜单继续游戏按存档回滚
      if (G.state === 'result') { // 迟到首杀/rich 补进结算成就行, 不静默锁定
        G._newAchList = G._newAchList || (G._newAch ? [G._newAch] : []);
        if (newFirst) G._newAchList.push('first-kill');
        if (newRich) G._newAchList.push('rich');
        if (Array.isArray(G._achPending)) G._achPending =
          G._achPending.filter(id => id !== 'first-kill' && id !== 'rich'); // 已补进本结算行, 下一局不重报
        G._newAch = G._newAchList[0] || null;
        renderResult(); updateBest(); }
      else if (G.state === 'fight') banner(coopT(`金币 +${credited}`, `Gold +${credited}`) +
        (newFirst ? ' · ' + achBannerText('first-kill') : '') +
        (newRich ? ' · ' + achBannerText('rich') : ''),
        (newFirst || newRich) ? 2200 : 1100);
      else { updateBest();
        if (newFirst || newRich) banner([newFirst && achBannerText('first-kill'),
          newRich && achBannerText('rich')].filter(Boolean).join(' · '), 2200); }
      break; }
    case 'hurt': if (MP.net?.role === 'guest' && !coopSeenOnce('_hurtSeen', m.seq) &&
        coopGuest() && G.state === 'fight' && (m.stage == null || m.stage === G.stage) && !MP.downed && Number.isFinite(m.dmg)) { // 先消费序号: 倒地期 hurt 被救起后重放不扣血 // 伤害只房主->客机; 结算/菜单屏击退致盲状态不残留, 跨关迟到不结算
      hurtPlayer(clamp(m.dmg, 0, 999), m.fromX, m.fromZ);
      // 翻滚无敌/已被击倒或击杀结算/Boss 死亡演出迟到: 不击退不致盲不抓取不叠状态
      // (此前只免伤害: 致命一击倒地后仍被甩飞+致盲, 死亡演出迟到 hurt 同样)
      // 零/负伤害毒包同样不击退致盲叠状态(合法命中 dmg 恒>0)
      if (!(m.dmg > 0) || G.rollT > 0.13 || MP.downed || G.state !== 'fight' || bossState?.dead) break;
      if (['slow','freeze','blind','dot'].includes(m.zoneFx)) applyZoneFx(m.zoneFx);
      if (Number.isFinite(m.knock) && m.knock && Number.isFinite(m.mx) && Number.isFinite(m.mz)) { const dx = G.pos.x - m.mx, dz = G.pos.z - m.mz;
        const kd = Math.max(Math.hypot(dx, dz), 1);
        const kk = clamp(m.knock, 0, 15);
        moveCollide(G.pos, dx/kd*kk*0.55, dz/kd*kk*0.55, 0.7, false, G.pos.y-1.72); } // 客机击退分步不穿墙
      if (m.blind === true) G.hurtT = Math.max(finNum(G.hurtT), 1.1); // 毒字符串标志不致盲
      if (m.throwOut === true && bossState && Number.isFinite(m.yaw) && Number.isFinite(m.mx) && Number.isFinite(m.mz)) {
        const tx = bossState.pos.x + Math.sin(m.yaw)*4.2 + (G.pos.x-m.mx)/Math.max(Math.hypot(G.pos.x-m.mx,G.pos.z-m.mz),1)*7;
        const tz = bossState.pos.z + Math.cos(m.yaw)*4.2 + (G.pos.z-m.mz)/Math.max(Math.hypot(G.pos.x-m.mx,G.pos.z-m.mz),1)*7;
        moveCollide(G.pos, tx-G.pos.x, tz-G.pos.z, 0.7, false, G.pos.y-1.72); }
      else if (m.grab === true && bossState && Number.isFinite(m.mx) && Number.isFinite(m.mz) && !['tongue-pin','choke-pin','grapple-face'].includes(m.fx))
        moveCollide(G.pos, (bossState.pos.x - G.pos.x) * 0.45,
          (bossState.pos.z - G.pos.z) * 0.45, 0.7, false, G.pos.y-1.72);
      if (m.fx && Number.isFinite(m.mx) && Number.isFinite(m.mz) && Number.isFinite(m.yaw)) applyFxStatus(m.fx, { x:Number.isFinite(m.fxX) ? m.fxX : m.mx, z:Number.isFinite(m.fxZ) ? m.fxZ : m.mz, yaw:m.yaw, hitIdx:m.hitIdx || 0 }); }
      break;
    case 'zoneBoom': if (MP.net?.role === 'guest' && !coopSeenOnce('_boomSeen', m.id) &&
        coopGuest() && !MP.downed && G.state === 'fight' && !bossState?.dead && m.stage === G.stage && // 先消费 id: 倒地期红圈站起后重放不结算
        [m.x, m.z, m.r, m.dmg].every(Number.isFinite) &&
        Math.hypot(G.pos.x - m.x, G.pos.z - m.z) < clamp(m.r, 0, 20) && G.pos.y < 3)
      { hurtPlayer(clamp(m.dmg, 0, 60), m.x, m.z);
        if (m.dmg > 0) applyZoneFx(['slow','freeze','blind','dot'].includes(m.fx) ? m.fx : null); } // 零伤害毒红圈不致盲叠状态
      break; // 红圈客机自判，翻滚无敌保留; 重复/毒数值不双结算不秒杀
    case 'downed': if (!coopSeenOnceOpt('_downSeen', m.seq) &&
        coopOn() && G.state === 'fight' && !MP.remoteDowned &&
        !(Number.isFinite(m.stage) && m.stage !== G.stage)) { MP.remoteDowned = true; // 先消费序号: 救援后重放不误报再倒地
        MP.reviveGraceUntil = 0;
        coopHint(coopT('队友倒地！靠近救援', 'Teammate down! Get close to revive')); } break; // 重复/乱序 downed 不重复提示
    case 'revive': if (!coopSeenOnceOpt('_reviveSeen', m.seq) &&
        coopOn() && MP.downed && G.state === 'fight' &&
        !(Number.isFinite(m.stage) && m.stage !== G.stage)) { MP.downed = false; G.hp = 150; // 先消费序号: 未倒地时到达的 revive 下次倒地重放不免救援
        clearHurtFx(); updateHUD();
        coopHint(coopT('被队友救起！', 'Revived by teammate!')); } break; // 救援后血量既有口径150
    case 'bothDown': if (!coopSeenOnceOpt('_bothDownSeen', m.seq) &&
        coopOn() && G.state === 'fight' && MP.downed && !bossState?.dead &&
        !(Number.isFinite(m.stage) && m.stage !== G.stage)) endStage(false); break; // 先消费序号, 迟到/重复 bothDown 不误结算
    case 'end': { if (MP.net?.role !== 'guest' || coopSeenOnce('_endSeen', m.seq)) break;
      if (!coopGuest() || m.stage !== G.stage) break;
      if (buildingStage) MP.pendingEnd = { stage:m.stage, win:!!m.win }; // 建关中结算: 揭屏后结算不丢失
      else if (G.state === 'fight' || G.state === 'pause') { G.state = 'fight'; endStage(!!m.win); }
      break; } // 房主结算可靠同步, 漏 dead 快照/客机暂停/加载慢也结算
    case 'snap': if (coopGuest()) coopApplySnap(m); break;
  }
}
function coopSendSnap() {
  if (!coopHost() || !bossState) return;
  const bs = bossState, m = bs.melee;
  MP.net.send({ t:'snap', seq:++MP.snapSeq, stage:G.stage, diff:normDiff(G.diff), cycle:ngCycle(), weather:weather.type, // 快照带房主难度: 客机 start 难度丢失/旧版房主时靠快照纠正 // 快照带天气: 客机 start 天气丢失/毒值时靠快照纠正一致
    boss:{ x:bs.pos.x, y:bs.pos.y, z:bs.pos.z, yaw:bs.yaw, hp:bs.hp, max:bs.max,
      dead:bs.dead, deathT:bs.deathT || 0, phase2:bs.phase2, weakT:bs.weakT,
      entranceT:bs.entranceT, attackT:bs.attackT, crouch:bs.crouch || 0,
      jumping:!!bs.jumping, jumpK:bs.jumpK || 0, moving:bs.moving || 0,
      hitReactT:bs.hitReactT || 0, hitReactDur:bs.hitReactDur || 0.3, slowT:bs.hitSlowT || 0, freezeT:bs.freezeT || 0, target:MP.bossTarget,
      melee:m ? { idx:m.idx, t:m.t, wind:m.wind, yaw:m.yaw, x:m.x, z:m.z,
        cx:m.cx, cz:m.cz } : null,
      cast:bs.cast ? { kind:bs.cast.kind, t:bs.cast.t } : null,
      pounce:bs._pounceTel ? { x:bs._pounceTel.cx, z:bs._pounceTel.cz,
        r:bs._pounceTel.r } : null },
    minions:minions.map(mn => ({ x:mn.model.group.position.x,
      y:mn.model.group.position.y, z:mn.model.group.position.z,
      yaw:mn.model.group.rotation.y, hp:mn.hp, max:mn.max, dead:mn.dead,
      atk:!!mn._atkPose, atkSeq:mn._atkSeq || 0, // 攻击姿态=真在圈内可打, 追击中 atkCD=0 不再误报攻击
      hitReactT:mn.hitReactT || 0, hitReactDur:mn._hitReactDur || 0.28,
      slowT:mn.hitSlowT || 0, freezeT:mn.freezeT || 0 })),
    zones:zones.map(z => ({ id:z.id, x:z.x, z:z.z, r:z.r, t:z.t, kind:z.kind, fx:z.fx })),
    projs:projectiles.filter(p => p.sausage).map(p => ({
      fx:p.from.x, fy:p.from.y, fz:p.from.z, tx:p.to.x, ty:p.to.y, tz:p.to.z,
      t:p.t, dur:p.dur, spin:p.spin, arcH:p.arcH })),
    crates:stage ? stage.ammoCrates.map(c => Math.ceil(c.userData.cool || 0)) : [],
    exps:stage ? stage.explosives.map(b => b.userData.dead === true ? 1 : 0) : [],
    drops:drops.map(d => ({ x:d.mesh.position.x, z:d.mesh.position.z })) });
}
function coopApplySnap(m) {
  if (!m || typeof m !== 'object' || m.stage !== G.stage || !bossState ||
      G.state !== 'fight') return; // 切关不串扰; 毒快照不崩客机
  if (m.seq != null) { // 毒/跳变 seq 不毒化水位冻住 Boss 快照(合法 10Hz 逐条+1)
    if (!Number.isInteger(m.seq) || m.seq < 1 || m.seq > 5000000 ||
        m.seq <= MP.lastSnapSeq ||
        (MP.lastSnapSeq > 0 && m.seq > MP.lastSnapSeq + 200000)) return;
    MP.lastSnapSeq = m.seq; }
  if ([0,1,2].includes(m.diff)) G.diff = m.diff; // 房主难度为准纠正客机漂移; 旧版快照无字段/毒值不改本地
  if (Number.isInteger(m.cycle)) coopCycle = clamp(m.cycle, 0, 99); // 快照带周目: start/resume 周目丢失此前整关无纠正通道(受伤/金币/弱点冷却全错档); 毒类型不改本地
  if (WEATHER_TYPES.includes(m.weather) && m.weather !== weather.type) {
    weather.type = m.weather; MP.forcedWeather = m.weather; weatherSnap = true;
    flashT = 0; lightningLight.intensity = 0; // 旧天气闪光不残留到新天气(切晴仍亮)
    lightningT = 3 + Math.random() * 6; // 切入暴雨不吃旧计时进局即劈
    fxDetail?.setAmbient({ weather:m.weather, enabled:SET.weather !== false }); }
  // 毒天气/旧版快照无天气字段不改本地; 本地关天气只关表现不改房主类型
  const b = m.boss, bs = bossState;
  if (!b || typeof b !== 'object') return;
  const fin = (v, d) => Number.isFinite(v) ? v : d;
  const arr = v => Array.isArray(v) ? v : [];
  m = { ...m, minions:arr(m.minions), zones:arr(m.zones), projs:arr(m.projs),
    crates:arr(m.crates), exps:arr(m.exps), drops:arr(m.drops) };
  b.x = clamp(fin(b.x, bs.pos.x), -83.5, 83.5); // 毒坐标钳界内, Boss 模型不飞出地图
  b.y = clamp(fin(b.y, bs.pos.y), -10, 15); b.z = clamp(fin(b.z, bs.pos.z), -83.5, 83.5);
  const normYaw = v => Math.atan2(Math.sin(v), Math.cos(v)); // 毒 yaw 归一化, 防 while 归一挂死
  b.yaw = normYaw(fin(b.yaw, bs.yaw));
  b.max = clamp(fin(b.max, bs.max), 1, Math.round(stageDef().hp * 1.3 * 1.6 * 4.5)); // 毒大 max 钳合法上限, 血条/半血派生不全错
  b.hp = clamp(fin(b.hp, bs.hp), 0, b.max); // hp 不超 max, 血条百分比不爆表
  b.dead = b.dead === true; b.jumping = b.jumping === true; // 毒字符串 'false' 不得假死 Boss/假跳跃
  b.deathT = clamp(fin(b.deathT, 0), 0, 3.5);
  b.weakT = b.weakT === undefined ? clamp(fin(bs.weakT, 0), 0, 3.5)
    : clamp(fin(b.weakT, 0), 0, 3.5); // 旧版快照缺 weakT 不清客机本地窗口; 合法暴露上限3.5
  b.entranceT = clamp(fin(b.entranceT, 0), 0, 4); b.attackT = clamp(fin(b.attackT, 0), 0, 2);
  b.crouch = clamp(fin(b.crouch, 0), 0, 1); b.jumpK = clamp(fin(b.jumpK, 0), 0, 1);
  b.moving = clamp(fin(b.moving, 0), 0, 12);
  b.hitReactT = clamp(fin(b.hitReactT, 0), 0, 0.5);
  b.hitReactDur = clamp(fin(b.hitReactDur, 0.3), 0.1, 0.5);
  b.slowT = clamp(fin(b.slowT, 0), 0, 2); b.freezeT = clamp(fin(b.freezeT, 0), 0, 2);
  // 客机派生声: 房主侧触发的 Boss 声客机原本听不到(二阶段吼/近战/脚步/小弟), 按快照跳变补齐且不双份
  // 二阶段闩锁: 合法房主同关内只进不退, 毒/抖动 false 快照不得回退客机二阶段再重播横幅;
  // 旧版房主缺 phase2 字段按血量比例派生, 毒字符串('false')不误判
  const snapPhase2 = bs.phase2 === true || b.phase2 === true ||
    (b.phase2 === undefined && b.hp > 0 && b.hp <= b.max / 2);
  if (snapPhase2 && bs.phase2 !== true && !b.dead) { banner(stageDef().lines[lang].half + freshMileSuffix(), 2000, true); bossRoar('phase2'); } // 客机刚达里程碑不被二阶段 urgent 横幅吞
  if (b.weakT > 0 && !(bs.weakT > 0) && !b.dead) { bossRoar('weak');
    if (!Number.isFinite(bs.weakLineT) || bs.weakLineT > G.time) bs.weakLineT = -24;
    if (G.time - bs.weakLineT > 24) { bs.weakLineT = G.time;
      banner(stageDef().lines[lang].weak, 1500); } } // 客机弱点暴露横幅/怒吼与房主同口径(此前客机静默)
  // 客机出场落地派生: 房主落地横幅/吼/震屏此前客机全缺(只有揭屏一次),
  // 按 entranceT 跨过落地阈值补齐且只一次; 首快照已 0(慢加载/重连中途)
  // 不补播, 防中途重连冒出场台词
  { const landAt = G.stage === 1 ? 1.2 : bossEntranceDur() * 0.45;
    if (!b.dead && b.entranceT > 0 && bs.entranceT > landAt &&
        b.entranceT <= landAt) {
      banner(stageDef().lines[lang].entrance, G.stage === 7 ? 2200 : 2100, true);
      bossRoar('entrance');
      G.shake = Math.max(G.shake, [0.55,0.5,0.55,0.6,0.6,0.62,0.68][G.stage-1] || 0.55); } }
  bs.hp = b.hp; bs.max = b.max; bs.phase2 = snapPhase2;
  bs.weakT = b.dead ? 0 : b.weakT;
  bs.entranceT = b.entranceT; bs.attackT = b.attackT; bs.crouch = b.crouch;
  bs.jumping = b.jumping; bs.jumpK = b.jumpK; bs.moving = b.moving;
  bs.hitReactT = b.hitReactT; bs.hitReactDur = b.hitReactDur; bs.hitSlowT = b.slowT; bs.freezeT = b.freezeT;
  if (b.target === 'host' || b.target === 'guest') MP.bossTarget = b.target; // 毒 target(对象/原型键)不进诊断/索敌显示
  if (b.dead && !bs.dead) { bs.dead = true; bs.deathT = Math.max(b.deathT, 0.1);
    banner(stageDef().lines[lang].death + freshMileSuffix(), 2400, true); bossRoar('death'); } // 客机致命一击里程碑不被死亡快照横幅吞
  if (b.dead) bs.deathT = Math.min(bs.deathT || b.deathT, b.deathT + 0.3);
  MP.snapBoss = b; MP.snapBossAt = performance.now();
  // 大跳变 (重连/切关首快照) 吸附不横穿地图滑行, 同队友/小弟 >12m 口径; 毒坐标同吸附
  if (!Number.isFinite(bs.pos.x) || !Number.isFinite(bs.pos.z) ||
      Math.hypot(b.x - bs.pos.x, b.z - bs.pos.z) > 12) {
    bs.pos.set(b.x, b.y, b.z); bs.yaw = b.yaw; }
  if (boss?.parts?.weakCore) boss.parts.weakCore.visible = bs.weakT > 0 && !b.dead; // 死亡快照弱点不复亮
  // 近战预警+姿态：同招同时间线
  if (b.melee && !(Number.isInteger(b.melee.idx) && b.melee.idx >= 0 && b.melee.idx < 4 &&
      [b.melee.t, b.melee.wind, b.melee.yaw, b.melee.x, b.melee.z].every(Number.isFinite)))
    b.melee = null; // 毒近战字段不进预警/姿态
  if (b.melee) {
    const mv = MELEE_MOVES[G.stage-1][b.melee.idx];
    if (!bs.melee || bs.melee.idx !== b.melee.idx || b.melee.t < bs.melee.t - 0.3) {
      if (bs.melee) scene.remove(bs.melee.mesh, bs.melee.edge);
      b.melee.x = clamp(b.melee.x, -83.5, 83.5); b.melee.z = clamp(b.melee.z, -83.5, 83.5);
      if (Number.isFinite(b.melee.cx)) b.melee.cx = clamp(b.melee.cx, -90, 90);
      if (Number.isFinite(b.melee.cz)) b.melee.cz = clamp(b.melee.cz, -90, 90);
      const tel = meleeTelegraph(mv, b.melee.yaw, { x:b.melee.x, z:b.melee.z });
      // 毒 t/wind 钳回合法区间(同主机): wind=999 此前客机预警比房主打击晚数秒
      bs.melee = { mv, idx:b.melee.idx,
        t:clamp(b.melee.t, 0, mv.wind + (mv.hits ? mv.hits[mv.hits.length-1].at : 0) + 0.95),
        wind:clamp(b.melee.wind, mv.wind * 0.85, mv.wind),
        yaw:normYaw(b.melee.yaw), x:b.melee.x, z:b.melee.z, cx:b.melee.cx, cz:b.melee.cz, ...tel,
        struck:false, fromX:b.melee.x, fromZ:b.melee.z };
      ensureAudio(); getBossAudio().windup(G.stage, b.melee.idx, bossPos3());
      audioLog.push({ kind:'melee-windup-' + G.stage + '-' + b.melee.idx, t:performance.now() });
    } else { const mv2 = bs.melee.mv;
      bs.melee.wind = clamp(bs.melee.wind, mv2.wind * 0.85, mv2.wind);
      bs.melee.t = Math.max(bs.melee.t, clamp(b.melee.t, 0,
        mv2.wind + (mv2.hits ? mv2.hits[mv2.hits.length-1].at : 0) + 0.95)); }
  } else if (bs.melee && bs.melee.t > bs.melee.wind +
      (bs.melee.mv.hits ? bs.melee.mv.hits[bs.melee.mv.hits.length - 1].at : 0) + 0.6) {
    scene.remove(bs.melee.mesh, bs.melee.edge); bs.melee = null; }
  bs.cast = (b.cast && Number.isInteger(b.cast.kind) && b.cast.kind >= 0 &&
    b.cast.kind < 4 && Number.isFinite(b.cast.t))
    ? { kind:b.cast.kind, t:clamp(Math.max(bs.cast?.t || 0, b.cast.t), 0, 1.2) } : bs.cast;
  // 跃砸落点预警圈快照派生: 房主起跳即有圈, 落地消失
  // 跃砸只有三至七关, 半径逐关固定: 一/二关毒快照不凭空出圈, r=999
  // 不画出比落地大得多的假预警(站圈内圈外都误判)
  const pounceR = [0, 0, 7.5, 8, 9, 9.5, 9.5][G.stage - 1];
  if (pounceR && b.pounce && [b.pounce.x, b.pounce.z, b.pounce.r].every(Number.isFinite)) {
    b.pounce.x = clamp(b.pounce.x, -83.5, 83.5); b.pounce.z = clamp(b.pounce.z, -83.5, 83.5);
    const pr = pounceR;
    if (!bs._pounceTel || Math.abs(bs._pounceTel.cx - b.pounce.x) > 0.2 ||
        Math.abs(bs._pounceTel.cz - b.pounce.z) > 0.2 || bs._pounceTel.r !== pr)
      spawnPounceTel(b.pounce.x, b.pounce.z, pr);
  } else clearPounceTel();
  // 小弟：同款模型插值 (房主存活上限 3 + 尸体, 毒快照封顶 8 不得塞爆建模)
  m.minions = m.minions.slice(0, 8);
  while (minions.length < m.minions.length && curMinionBuilder) {
    const mn = obtainMinion(); mn.hp = 1; mn.max = 1; mn.atkCD = 9; mn._sndNew = true;
    scene.add(mn.model.group);
    minions.push(mn); }
  while (minions.length > m.minions.length) releaseMinion(minions.pop()); // 尾部回收不残留
  m.minions.forEach((sm, i) => { const mn = minions[i];
    if (!mn || !sm || !Number.isFinite(sm.x) || !Number.isFinite(sm.z)) return;
    // 毒字段校验钳制: NaN y/yaw/hp 不得毒化客机小弟位置与状态
    sm = { ...sm, x:clamp(sm.x, -90, 90), z:clamp(sm.z, -90, 90),
      y:Number.isFinite(sm.y) ? clamp(sm.y, 0, 6) : 0,
      yaw:Number.isFinite(sm.yaw) ? Math.atan2(Math.sin(sm.yaw), Math.cos(sm.yaw)) : mn.model.group.rotation.y,
      max:Number.isFinite(sm.max) && sm.max > 0 ? clamp(sm.max, 1, Math.round(stageDef().hp * 1.3 * 4.5 / 16)) : mn.max,
      hp:Number.isFinite(sm.hp) ? clamp(sm.hp, 0,
        Number.isFinite(sm.max) && sm.max > 0 ? clamp(sm.max, 1, Math.round(stageDef().hp * 1.3 * 4.5 / 16)) : mn.max) : mn.hp, // hp<=max, 毒大 max 钳合法上限
      atk:sm.atk === true, dead:sm.dead === true, // 毒字符串不假死小弟/不误报攻击
      atkSeq:Number.isFinite(sm.atkSeq) ? clamp(Math.floor(sm.atkSeq), 0, 1e9) : 0,
      hitReactT:Number.isFinite(sm.hitReactT) ? clamp(sm.hitReactT, 0, 0.5) : 0,
      hitReactDur:Number.isFinite(sm.hitReactDur) ? clamp(sm.hitReactDur, 0.1, 0.5) : 0.28,
      slowT:Number.isFinite(sm.slowT) ? clamp(sm.slowT, 0, 2) : 0,
      freezeT:Number.isFinite(sm.freezeT) ? clamp(sm.freezeT, 0, 2) : 0 };
    mn.hp = sm.hp; mn.max = sm.max; mn.snap = sm; mn._hitReactDur = sm.hitReactDur;
    const sp = { x:sm.x, y:1.4, z:sm.z }, gp = mn.model.group.position;
    const distP = Math.hypot(G.pos.x - sm.x, G.pos.z - sm.z);
    // 索引复用(尸体顶位新召唤/数组移位): 瞬移到新落点+召唤嘶吼, 不滑行横穿/静默复活
    const reused = !sm.dead && (mn.dead || !Number.isFinite(gp.x) || !Number.isFinite(gp.z) ||
      Math.hypot(sm.x - gp.x, sm.z - gp.z) > 12);
    if (mn._sndNew || reused) { mn._sndNew = false; mn._sndX = sm.x; mn._sndZ = sm.z;
      mn._sndAcc = 0; mn._sndSeq = sm.atkSeq; mn.dead = false; mn.deathT = 0;
      gp.set(sm.x, sm.y, sm.z); mn.model.group.rotation.x = 0;
      mn.model.group.visible = true;
      if (!sm.dead) { burst(_offY(gp, 1.2), 0xffa03a, 16, 5);
        minionScreech('summon', distP, sp); } }
    if (sm.dead && !mn.dead) { mn.dead = true; mn.deathT = 0.8;
      minionScreech('death', distP, sp); }
    if (!sm.dead) mn.dead = false;
    if (!sm.dead && mn._sndSeq !== undefined && sm.atkSeq !== mn._sndSeq) {
      minionScreech('attack', distP, sp); } // 攻击序号跳变才响, 重复快照不双响
    mn._sndSeq = sm.atkSeq; mn._sndAtk = !!sm.atk;
    if (!sm.dead && mn._sndX !== undefined) {
      mn._sndAcc = (mn._sndAcc || 0) + Math.hypot(sm.x - mn._sndX, sm.z - mn._sndZ);
      mn._sndX = sm.x; mn._sndZ = sm.z;
      if (mn._sndAcc > 2.2) { mn._sndAcc = 0;
        minionStepSound(distP, sp); } } });
  // 红圈
  const seen = new Set();
  for (const sz of m.zones.slice(0, 48)) { // 毒快照不得塞爆红圈建模(合法并发远小于此)
    if (!sz || ![sz.id, sz.x, sz.z, sz.r, sz.t].every(Number.isFinite)) continue;
    seen.add(sz.id);
    let z = MP.guestZones.get(sz.id);
    const zoneKind = ['slam','steam','poison','frost','honey','sun','eagle',
      'ring','steamring','poisonring','icering','honeyring','sunring','eaglering',
      'sausage','coffee','venom','ice'].includes(sz.kind) ? sz.kind : 'slam';
    const zoneFx = ['slow','freeze','blind','dot'].includes(sz.fx) ? sz.fx : null;
    if (!z) { spawnZone(clamp(sz.x, -90, 90), clamp(sz.z, -90, 90), clamp(sz.r, 0.5, 20), 0,
        clamp(sz.t, 0.05, 10), zoneKind, zoneFx);
      z = zones[zones.length-1]; z.id = sz.id; z.guest = true;
      MP.guestZones.set(sz.id, z); }
    z.kind = zoneKind; z.fx = zoneFx; // 毒 kind/fx 不进落地声/状态, 后续合法快照可纠正
    z.t = clamp(sz.t, 0, 10); } // 与房主倒计时对齐, 不只延不缩拖晚爆炸
  for (const [id, z] of MP.guestZones) if (!seen.has(id)) {
    // 房主已爆而客机本地倒计时未到: 补爆炸视觉+声, 不静默消失(伤害走 zoneBoom)
    if (z.t <= 0.45) explodeZoneVisual(z.x, z.z, z.r, z.kind);
    releaseZone(z);
    zones = zones.filter(q => q !== z); MP.guestZones.delete(id); }
  // 投射物（专属模型，本地抛物线）
  const makers = [makeSausageChain, makeCoffeeBomb, makeVenomGlob, makeIceShards,
    makeHoneyPot, makeSunDisc, makeEagleBlade];
  const pseen = new Set();
  for (const sp of m.projs.slice(0, 32)) { // 毒快照不得塞爆投射物建模
    if (!sp || ![sp.fx, sp.fy, sp.fz, sp.tx, sp.ty, sp.tz, sp.t, sp.dur]
        .every(Number.isFinite) || sp.dur <= 0) continue;
    const key = `${sp.tx.toFixed(1)},${sp.tz.toFixed(1)},${sp.dur.toFixed(2)}`;
    pseen.add(key);
    if (!MP.guestProjs.has(key)) {
      const p = obtainProjectile(G.stage - 1, makers[G.stage-1]);
      p.from.set(clamp(sp.fx, -90, 90), clamp(sp.fy, 0, 15), clamp(sp.fz, -90, 90));
      p.to.set(clamp(sp.tx, -90, 90), clamp(sp.ty, 0, 15), clamp(sp.tz, -90, 90));
      p.t = clamp(sp.t, 0, 10); p.dur = clamp(sp.dur, 0.05, 10); p.life = p.dur;
      if (REMOTE_FLAG[G.stage - 1]) p[REMOTE_FLAG[G.stage - 1]] = true; // 客机投射物专属标记同房主: 此前拖尾/落地色走通用橙, 与专属模型不一致
      p.spin = Number.isFinite(sp.spin) ? clamp(sp.spin, -20, 20) : 5;
      p.arcH = Number.isFinite(sp.arcH) ? clamp(sp.arcH, 0, 20) : 9.5; p.guest = true;
      p.mesh.position.copy(p.from); scene.add(p.mesh);
      projectiles.push(p); MP.guestProjs.set(key, p); } }
  for (const [key, p] of MP.guestProjs) if (!pseen.has(key) && p.t >= p.dur)
    MP.guestProjs.delete(key);
  // 弹药箱/爆炸物/补给包
  if (stage) { m.crates.forEach((cool, i) => { const c = stage.ammoCrates[i];
      if (c) { const ck = Number.isFinite(cool) ? clamp(cool, 0, 45) : 0;
        c.userData.cool = ck; c.visible = ck <= 0; } }); // 毒 cool 不得隐藏/毒化弹药箱
    m.exps.forEach((dead, i) => { const b = stage.explosives[i];
      if (b) { const wasDead = b.userData.dead === true;
        const isDead = dead === true || dead === 1; // 房主快照发 1/0: 此前只认 true, 炸掉的桶客机 0.1s 复活可见可打; 毒字符串仍不炸桶
        b.userData.dead = isDead; b.visible = !isDead;
        if (isDead) b.userData.hp = Math.min(barrelHp(b), 0);
        else if (wasDead || !(b.userData.hp > 0) || !Number.isFinite(b.userData.hp))
          b.userData.hp = 30; } }); } // 快照复活桶 hp 回满: 此前残血/毒 hp 复活一碰就爆或永不爆
    // 双向同步同弹药箱: 此前只置死不复活, 迟到 expBoom 炸掉的新桶快照也救不回
  m.drops = m.drops.slice(0, 8); // 毒快照不得塞爆掉落包建模
  while (MP.guestDrops.length < m.drops.length) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.55,0.35,0.55),
      new THREE.MeshStandardMaterial({ color:0x3f7a34, emissive:0x1d5a18,
        emissiveIntensity:0.7 }));
    scene.add(mesh); MP.guestDrops.push(mesh); }
  MP.guestDrops.forEach((mesh, i) => { const d = m.drops[i];
    mesh.visible = !!(d && Number.isFinite(d.x) && Number.isFinite(d.z));
    if (mesh.visible) mesh.position.set(clamp(d.x, -90, 90), 0.35, clamp(d.z, -90, 90)); });
  updateHUD(); // 血条只跟快照走，只降不回满
}
function coopGuestBossVisual(dt) {
  dt = clamp(finNum(dt), 0, 0.05); // 毒 dt 不跳过客机死亡/近战演出
  const bs = bossState, bp = bs.pos, b = MP.snapBoss;
  updateBossSlowRing(); // 客机脚下减速圈跟房主快照走
  if (bs.dead) { bs.deathT -= dt;
    bp.y += (0 - bp.y) * Math.min(1, dt * 3); if (Math.abs(bp.y) < 0.02) bp.y = 0; // 客机尸体同落地面
    boss.group.rotation.x = 0;
    if (boss.parts?.weakCore) boss.parts.weakCore.visible = false;
    if (boss.parts?.torso) boss.parts.torso.rotation.y *= Math.exp(-dt * 6);
    bs.poseCur = {}; bs.poseEnergy = 0; bs.cast = null;
    if (bs.melee) { scene.remove(bs.melee.mesh, bs.melee.edge); bs.melee = null; }
    if (bossCurve) bossCurve.restore();
    boss.update(G.time, setBossOpts(0, false, bs.phase2, false, false, 0, 0, true));
    if (bossCurve) bossCurve.apply(boss.parts, setCurveCtx(dt, 0, false, false,
      false, false, true, 1 - Math.max(bs.deathT,0)/2.8, false, false));
    if (bs.deathT <= 0 && G.state === 'fight') endStage(true);
    return; }
  if (b) { const k = 1 - Math.exp(-dt * 10);
    bp.x += (b.x - bp.x) * k; bp.y += (b.y - bp.y) * k; bp.z += (b.z - bp.z) * k;
    let dy = b.yaw - bs.yaw;
    while (dy > Math.PI) dy -= Math.PI*2; while (dy < -Math.PI) dy += Math.PI*2;
    bs.yaw += dy * k; }
  boss.group.rotation.y = bs.yaw;
  if (bossCurve) bossCurve.restore(); // 客机此前漏 restore: 曲线/腰补偿逐帧累积抽搐
  if (bs.melee) { bs.melee.t += dt;
    const mm = bs.melee;
    // 客机逐段落点: 多段招每段声+特效+裂地, 预警存续到末段; 突进等抵达
    const segTimes = mm.mv.hits ? mm.mv.hits.map(h => h.at)
      : [mm.mv.shape === 'lunge' ? 0.18 : 0];
    mm.hitIdx = mm.hitIdx || 0;
    while (mm.hitIdx < segTimes.length && mm.t - mm.wind >= segTimes[mm.hitIdx]) {
      mm.hitIdx++;
      const ix = mm.cx ?? bp.x, iz = mm.cz ?? bp.z;
      ensureAudio(); getBossAudio().meleeHit(G.stage, mm.idx, { x:ix, y:1.4, z:iz });
      getAudio().bossHit(G.stage, { x:ix, y:1.4, z:iz });
      skillImpactSound(ix, iz, 1.25, MELEE_SND[G.stage-1], mm.mv.fx);
      burst(_vAt(ix, 0.6, iz), mm.mv.col, 42, 11);
      burst(_vAt(ix, 0.4, iz), 0x8a7a66, 26, 8);
      spawnMeleeCrack(ix, iz, mm.mv.r * 0.8, mm.mv.col);
      audioLog.push({ kind:'melee-strike-' + G.stage + '-' + mm.idx + '-hit', t:performance.now() }); }
    if (mm.hitIdx >= segTimes.length && mm.mesh.parent)
      scene.remove(mm.mesh, mm.edge);
    else if (mm.mesh.parent) mm.mesh.material.opacity =
      0.24 + 0.3 * Math.min(mm.t / mm.wind, 1) * Math.abs(Math.sin(G.time * 12));
    const lastAt = segTimes[segTimes.length - 1];
    if (mm.t > mm.wind + lastAt + 0.95) {
      scene.remove(mm.mesh, mm.edge); bs.melee = null; } }
  if (bs._pounceTel) _teleFillMat.opacity =
    0.24 + 0.3 * Math.abs(Math.sin(G.time * 14)); // 客机落点圈闪烁
  { // 客机 Boss 脚步: 按快照插值位移累计步距触发, 与房主步态同量级
    const gs = MP.guestSnd;
    if (gs.bossX === null) { gs.bossX = bp.x; gs.bossZ = bp.z; }
    gs.stepAcc += Math.hypot(bp.x - gs.bossX, bp.z - gs.bossZ);
    gs.bossX = bp.x; gs.bossZ = bp.z;
    if (gs.stepAcc > 3.8 && !bs.dead && bs.entranceT <= 0) { gs.stepAcc = 0;
      bossStepSound(Math.hypot(G.pos.x - bp.x, G.pos.z - bp.z)); } }
  // 快照停更(房主卡顿/断线)客机弱点本地衰减: 此前 weakT 冻结, 核心永亮+判定球永在;
  // 快照新鲜时以房主为准不衰减, 停更350ms后按真实时间关窗(房主申领宽限600ms兜底)
  if (bs.weakT > 0 && MP.snapBossAt &&
      performance.now() - MP.snapBossAt > 350) {
    bs.weakT = Math.max(0, bs.weakT - dt);
    if (boss?.parts?.weakCore) boss.parts.weakCore.visible = bs.weakT > 0; }
  const _gMoving = (MP.snapBossAt && performance.now() - MP.snapBossAt > 600)
    ? 0 : (bs.moving || 0); // 快照停更 (房主卡顿/断线宽限) 不原地迈步
  boss.update(G.time, setBossOpts(_gMoving,
    (!bs.melee && !bs.cast && bs.attackT > 0), bs.phase2, bs.weakT > 0,
    !!bs.jumping, bs.jumpK || 0, bs.melee ? 0 : (bs.crouch || 0), false));
  if (bossCurve) bossCurve.apply(boss.parts, setCurveCtx(dt, _gMoving,
    (!bs.melee && !bs.cast && bs.attackT > 0), !!bs.melee, !!bs.cast,
    !!bs.jumping, false, 0, false, false)); // 与房主同参数, 双屏姿态一致
  applyBossSkillPose(dt);
  if (bs.hitReactT > 0) { bs.hitReactT -= dt;
    boss.group.rotation.x = -0.045 * Math.sin((1 - Math.max(bs.hitReactT,0) / (bs.hitReactDur || 0.3)) * Math.PI); }
  else boss.group.rotation.x = 0;
  updateMeleeCracks(dt);
}
function coopTick(dt) {
  if (!MP.net?.connected) return;
  if (MP.started && MP.lastPong && performance.now() > (MP.heartbeatHoldUntil || 0) &&
      performance.now() - MP.lastPong > 20000) { // 开始/恢复后加载保护期内不判心跳超时
    MP.net.close(false); coopTeardown('lost'); return; } // 心跳超时: 通道假活也判定线走重连
  MP.aggroHost = finNum(MP.aggroHost) * Math.exp(-dt * 0.05); MP.aggroGuest = finNum(MP.aggroGuest) * Math.exp(-dt * 0.05);
  // 心跳按真实时间调度: dt 有 0.05 钳制, 低帧时按 dt 计时 ping 间隔被拉长数倍会误判线
  if (performance.now() >= (MP.nextPingAt || 0)) { MP.nextPingAt = performance.now() + 2000;
    MP.net.send({ t:'ping', ts:performance.now() }); }
  MP.topT -= dt; if (MP.topT <= 0) { MP.topT = 0.5; coopTopCounter(); }
  if (G.state !== 'fight') return;
  MP.posT -= dt;
  if (MP.posT <= 0) { MP.posT = 1/15; // 位置+持枪/步态状态 15Hz
    MP.net.send({ t:'pos', seq:++MP.posSeq, stage:G.stage, x:G.pos.x, y:G.pos.y, z:G.pos.z, yaw:G.yaw,
      pitch:G.pitch, hp:G.hp, downed:MP.downed, rev:MP.reviveT, speed:moveSpeed, combo:G.combo,
      maxCombo:G.maxCombo, comboT:G.comboT,
      dirF:G.moveDirF, dirS:G.moveDirS, sprint:moveSpeed > 6, ads:G.ads,
      // 同步可见枪(切枪收枪阶段仍是旧枪), 队友看到的持枪与本地模型一致
      weapon:(G.switchT > 0 && !G.switchSwapped) ? G.switchFrom : G.weapon,
      roll:G.rollT > 0, airborne:G.pos.y > 1.74,
      hurt:clamp(G.hurtT / 0.4, 0, 1), switching:G.switchT > 0,
      reloading:G.reloadT > 0 ? 1 - G.reloadT/(G.reloadDur || stats(G.weapon).rl) : 0,
      reloadDur:G.reloadT > 0 ? G.reloadDur : 0 }); }
  if (coopHost()) { MP.snapT -= dt;
    if (MP.snapT <= 0) { MP.snapT = 0.1; coopSendSnap(); } } // 快照 10Hz
  // 倒地救援：靠近队友 3 秒救起；双方倒地才重开
  MP.reviveT = clamp(finNum(MP.reviveT), 0, 3); // 毒救援进度不拼字符串/不秒救
  if (MP.downed) { G.hp = clamp(lifeNum(G.hp), 1, 300); MP.downT = finNum(MP.downT) + dt; // 毒血倒地自愈不误判
    if (MP.remoteDowned && coopHost() && !bossState?.dead) { MP.net.send({ t:'bothDown', stage:G.stage, seq:++MP.bothDownSeq }); endStage(false); } } // 死亡演出双方倒地不覆盖胜利
  if (MP.downed) MP.reviveT = 0; // 救援者自己倒地: 进度清零,不残留到被救后
  if (!MP.remoteDowned) MP.reviveT = 0; // 队友已站起: 旧救援进度清零, 不残留到下次倒地近身秒救
  if (MP.remoteDowned && !MP.downed && MP.remote && coopRemoteFresh() && !MP.uiPause) {
    const d = Math.hypot(G.pos.x - MP.remote.x, G.pos.z - MP.remote.z);
    if (d < 3.2 && lineClear(G.pos.x, G.pos.z, MP.remote.x, MP.remote.z, 0.3, true, 1.8)) { MP.reviveT += dt; // 隔墙不救援: 此前只看水平距离, 薄墙另一侧照样救起
      banner(coopT(`救援中… ${Math.min(100, Math.round(MP.reviveT/3*100))}%`,
        `Reviving... ${Math.min(100, Math.round(MP.reviveT/3*100))}%`), 400, false, 'revive');
      if (MP.reviveT >= 3) { MP.reviveT = 0; MP.remoteDowned = false;
        MP.reviveGraceUntil = performance.now() + 1500; // 防陈旧 pos 回滚 remoteDowned
        MP.net.send({ t:'revive', stage:G.stage, seq:++MP.reviveSeq });
        coopHint(coopT('已救起队友！', 'Teammate revived!')); } }
    else MP.reviveT = 0;
  }
  // 队友脚步/换弹声: pos 已同步速度/换弹进度, 按位移与换弹边沿派生(原队友只有枪声)
  if (MP.remote && coopRemoteFresh() && !MP.remoteDowned) {
    const r = MP.remote, ms = MP.mateSnd;
    if (ms.x === null) { ms.x = r.x; ms.z = r.z; }
    ms.stepAcc += Math.hypot(r.x - ms.x, r.z - ms.z); ms.x = r.x; ms.z = r.z;
    if (ms.stepAcc > 2.3 && (r.speed || 0) > 0.5 && !r.airborne) { ms.stepAcc = 0;
      audioLog.push({ kind:'mate-step', t:performance.now() });
      ensureAudio(); getAudio().playerStep(materialAt(r.x, r.z), r.sprint ? 0.13 : 0.1,
        { x:r.x, y:1, z:r.z }); }
    if ((r.reloading || 0) > 0 && !ms.reloading) {
      audioLog.push({ kind:'mate-reload', t:performance.now() });
      ensureAudio(); getAudio().gunReload(coopWeaponOk(r.weapon) ? r.weapon : 0, 'start', { x:r.x, y:1.4, z:r.z }); }
    ms.reloading = r.reloading || 0;
  } else { MP.mateSnd.x = null; MP.mateSnd.reloading = 0; }
  // 队友模型：新版主角全身+步态+持枪体系
  coopEnsureMate();
  if (MP.mate && coopRemoteFresh()) {
    const r = MP.remote, g = MP.mate.group;
    // 首次出现/重连/切关后吸附到队友真实位置: 此前从原点 (0,0,0) 或
    // 上一关位置滑行横穿地图 (实测出现时距真实位置 12m)
    if (!g.visible || !Number.isFinite(g.position.x + g.position.y + g.position.z +
        g.rotation.y) || Math.hypot(r.x - g.position.x, r.z - g.position.z) > 12) {
      g.position.set(r.x, r.y - 1.72, r.z); g.rotation.y = r.yaw;
    }
    g.visible = true;
    const k = 1 - Math.exp(-dt * 12);
    g.position.x += (r.x - g.position.x) * k;
    g.position.y += ((r.y - 1.72) - g.position.y) * k;
    g.position.z += (r.z - g.position.z) * k;
    const dy = Math.atan2(Math.sin(r.yaw - g.rotation.y),
      Math.cos(r.yaw - g.rotation.y)); // 归一化不用 while (极大 yaw 挂死)
    g.rotation.y = Math.atan2(Math.sin(g.rotation.y + dy * k),
      Math.cos(g.rotation.y + dy * k)); // 朝向保持 [-pi,pi] 不累积圈数
    g.rotation.x = 0; // 翻滚由动作剪辑自身完成, 不再叠加绝对时间正弦双重旋转
    MP.mateRecoil *= Math.exp(-dt * 9);
    const mo = _playerOpts;
    mo.speed = r.speed || 0; mo.dirF = r.dirF ?? 1; mo.dirS = r.dirS || 0;
    mo.ads = !!r.ads; mo.paper = false; mo.weapon = coopWeaponOk(r.weapon) ? r.weapon : 0;
    mo.sprint = !!r.sprint; mo.hurt = r.hurt || 0; mo.dead = false; mo.down = !!r.downed;
    mo.vy = 0; mo.recoil = MP.mateRecoil; mo.switching = !!r.switching;
    mo.reloading = r.reloading || 0; mo.roll = !!r.roll; mo.airborne = !!r.airborne;
    mo.reloadDur = r.reloadDur || 0; mo.crouch = !!r.crouch;
    if (window.__rwApi?.attachMate && !MP.mate.userData.mxAttached)
      window.__rwApi.attachMate(MP.mate);
    if (window.__rwApi?.updateMate && MP.mate.userData.mxAttached)
      window.__rwApi.updateMate(dt, mo);
    else MP.mate.update(G.time, mo);
  } else if (MP.mate) MP.mate.group.visible = false;
}
window.__coop = { net:null, mp:MP, onMsg:coopOnMsg, teardown:coopTeardown, startHost:(s, d) => coopStartHost(s, d),
  leave:() => coopLeave(), diagText:coopDiagText, open:coopOpenPanel };
Object.defineProperty(window.__coop, 'net', { get:() => MP.net });

export const NET = { get connected(){ return !!MP.net?.connected; },
  get role(){ return MP.net?.role ?? null; }, connect:() => coopOpenPanel() };
