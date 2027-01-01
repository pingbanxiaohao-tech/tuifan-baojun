// 《推翻暴君》多文件版独立音频管理器。
// 全部声音由 WebAudio 程序化合成，零音频文件、零外部依赖。
// 规则约定：技能释放本身静音由集成层保证；本模块把 windup 前摇提示声
// 与 melee 命中声拆开提供，集成层在命中/落地时才调用命中声。
// 手机扬声器可听性：低频重击一律叠加 120-300Hz 中频谐波，不只靠 <80Hz 基频。
// ---------------------------------------------------------------------------
// 枪口配件：消音器降响+低通、保留机械声；制退器爆鸣更强；
// 消焰器不消音（gain=1），只通过 flash 字段降低枪口火焰视觉。
// ---------------------------------------------------------------------------
export const MUZZLE_ATTACHMENTS = {
  none:       { gain: 1.0,  lowpass: 18000, mechGain: 1.0, flash: 1.0,  echo: 1.0 },
  suppressor: { gain: 0.35, lowpass: 900,   mechGain: 1.5, flash: 0.25, echo: 0.35 },
  brake:      { gain: 1.35, lowpass: 16000, mechGain: 0.8, flash: 1.3,  echo: 1.25 },
  flashHider: { gain: 1.0,  lowpass: 18000, mechGain: 1.0, flash: 0.45, echo: 1.0 }, };
// ---------------------------------------------------------------------------
// 七关环境音：elements 为随机事件池，loop 为常驻循环层，event 为事件间隔（秒）。
// ---------------------------------------------------------------------------
export const STAGE_AMBIENCE = [ {
    stage: 1, name: '腊味工厂', elements: ['肉钩碰撞', '压缩机', '传送带', '滴水', '金属碰撞', '工业低噪'],
    loop: { noise: 'brown', filterType: 'lowpass', freq: 420, q: 0.7, gain: 0.15, lfoRate: 0.07, lfoDepth: 120,
      layer: { noise: 'white', filterType: 'bandpass', freq: 900, q: 1.2, gain: 0.048, lfoRate: 0.13 },
      tone: { freq: 88, gain: 0.024, type: 'triangle' } },
    event: { minInterval: 2.2, maxInterval: 5.5, gain: 0.5 }, eventInterval: [2.2, 5.5], }, {
    stage: 2, name: '废弃都市', elements: ['锅炉', '蒸汽泄漏', '工业机器', '风', '管道震动'],
    loop: { noise: 'brown', filterType: 'lowpass', freq: 360, q: 0.8, gain: 0.14, lfoRate: 0.05, lfoDepth: 90,
      layer: { noise: 'white', filterType: 'bandpass', freq: 2400, q: 0.8, gain: 0.026, lfoRate: 0.09 },
      tone: { freq: 70, gain: 0.028, type: 'triangle' } },
    event: { minInterval: 2.6, maxInterval: 6.5, gain: 0.48 }, eventInterval: [2.6, 6.5], }, {
    stage: 3, name: '沼泽', elements: ['水泡', '昆虫', '蛙鸣', '水流', '远处低吼'],
    loop: { noise: 'pink', filterType: 'lowpass', freq: 700, q: 0.6, gain: 0.11, lfoRate: 0.11, lfoDepth: 220,
      layer: { noise: 'white', filterType: 'bandpass', freq: 5200, q: 2.0, gain: 0.014, lfoRate: 0.21 }, tone: null },
    event: { minInterval: 1.8, maxInterval: 4.6, gain: 0.45 }, eventInterval: [1.8, 4.6], }, {
    stage: 4, name: '森林军事基地', elements: ['树叶', '鸟惊飞', '树枝断裂', '铁笼震动', '远处兽吼'],
    loop: { noise: 'pink', filterType: 'bandpass', freq: 1100, q: 0.5, gain: 0.1, lfoRate: 0.09, lfoDepth: 420,
      layer: { noise: 'white', filterType: 'highpass', freq: 3800, q: 0.7, gain: 0.02, lfoRate: 0.17 }, tone: null },
    event: { minInterval: 2.4, maxInterval: 6.0, gain: 0.45 }, eventInterval: [2.4, 6.0], }, {
    stage: 5, name: '毁灭城市废墟', elements: ['寒风', '碎石', '残骸吱嘎', '远处崩塌', '远处熊吼'],
    loop: { noise: 'pink', filterType: 'bandpass', freq: 620, q: 0.9, gain: 0.2, lfoRate: 0.06, lfoDepth: 300,
      layer: { noise: 'brown', filterType: 'lowpass', freq: 240, q: 0.7, gain: 0.09, lfoRate: 0.04 }, tone: null },
    event: { minInterval: 2.8, maxInterval: 7.0, gain: 0.5 }, eventInterval: [2.8, 7.0], }, {
    stage: 6, name: '永恒太阳城', elements: ['克制防空警报', '广播', '探照灯机械', '车辆', '工业轰鸣'],
    loop: { noise: 'brown', filterType: 'lowpass', freq: 480, q: 0.7, gain: 0.14, lfoRate: 0.05, lfoDepth: 110,
      layer: { noise: 'white', filterType: 'bandpass', freq: 1500, q: 1.0, gain: 0.042, lfoRate: 0.08 },
      tone: { freq: 120, gain: 0.02, type: 'triangle' } },
    event: { minInterval: 3.0, maxInterval: 7.5, gain: 0.42 }, eventInterval: [3.0, 7.5], }, {
    stage: 7, name: '冰封帝国', elements: ['暴风雪', '冰层开裂', '巨型机械', '钢铁大门', '金属震动', '低沉警报'],
    loop: { noise: 'pink', filterType: 'bandpass', freq: 800, q: 1.1, gain: 0.16, lfoRate: 0.08, lfoDepth: 380,
      layer: { noise: 'white', filterType: 'highpass', freq: 4200, q: 0.8, gain: 0.024, lfoRate: 0.14 },
      tone: { freq: 55, gain: 0.02, type: 'sine' } },
    event: { minInterval: 2.6, maxInterval: 6.8, gain: 0.48 }, eventInterval: [2.6, 6.8], }, ];
// ---------------------------------------------------------------------------
// 七 Boss 材质嗓音参数：baseFreq 为吼叫基频，formant 为共振峰（中频，保证手机可听）。
// ---------------------------------------------------------------------------
export const BOSS_VOICES = [ { stage: 1, name: '腊味工厂Boss', material: '腊肉/肉钩金属', baseFreq: 82, breathFreq: 520,
    breathDur: 1.1, roarFreq: 78, stepFreq: 62, stepGain: 0.85, noiseFreq: 700,
    harmonicGain: 0.55, formant: [240, 620, 1180], windupFreq: 880 },
  { stage: 2, name: '废弃都市Boss', material: '咖啡/烟草/液体', baseFreq: 96, breathFreq: 900,
    breathDur: 0.9, roarFreq: 92, stepFreq: 66, stepGain: 0.8, noiseFreq: 1100,
    harmonicGain: 0.5, formant: [300, 760, 1420], windupFreq: 1050 },
  { stage: 3, name: '沼泽Boss', material: '蛙皮/水', baseFreq: 74, breathFreq: 380,
    breathDur: 1.3, roarFreq: 70, stepFreq: 54, stepGain: 0.9, noiseFreq: 520,
    harmonicGain: 0.6, formant: [200, 480, 960], windupFreq: 640 },
  { stage: 4, name: '森林军事基地Boss', material: '虎毛/利爪', baseFreq: 68, breathFreq: 460,
    breathDur: 1.0, roarFreq: 64, stepFreq: 58, stepGain: 0.82, noiseFreq: 640,
    harmonicGain: 0.58, formant: [220, 560, 1100], windupFreq: 780 },
  { stage: 5, name: '毁灭城市废墟Boss', material: '熊毛/厚掌', baseFreq: 58, breathFreq: 340,
    breathDur: 1.4, roarFreq: 55, stepFreq: 48, stepGain: 0.95, noiseFreq: 440,
    harmonicGain: 0.62, formant: [170, 420, 840], windupFreq: 560 },
  { stage: 6, name: '永恒太阳城Boss', material: '衣物/权杖金属', baseFreq: 88, breathFreq: 760,
    breathDur: 0.85, roarFreq: 84, stepFreq: 64, stepGain: 0.86, noiseFreq: 980,
    harmonicGain: 0.52, formant: [280, 700, 1340], windupFreq: 980 },
  { stage: 7, name: '冰封帝国Boss', material: '钢铁/冰', baseFreq: 64, breathFreq: 620,
    breathDur: 1.15, roarFreq: 60, stepFreq: 52, stepGain: 0.92, noiseFreq: 860,
    harmonicGain: 0.56, formant: [190, 520, 1240], windupFreq: 720 }, ];
// 七 Boss × 四招近战 = 28 招，顺序与游戏近战清单一一对应。
export const MELEE_SOUND_NAMES = [ ['肉钩横扫', '肉山砸击', '野蛮冲撞', '狂暴连砸'], ['烫咖啡泼击', '烟头灼烧', '烟雾冲拳', '疯狂连击'],
  ['舌头捕猎', '蛙腿蹬踢', '巨蛙扑压', '腹部碾压'], ['猛虎扑杀', '双爪撕裂', '旋身甩尾', '锁喉扑击'], ['巨熊拍击', '双掌震地', '野蛮抱摔', '狂暴碾压'],
  ['权杖重击', '肩部冲撞', '狂怒组合拳', '踏地震慑'], ['沙皇铁拳', '钢铁肘击', '战术擒拿', '终极震地拳'], ];
// 每招合成配方：[kind, 主频, 时长, 音量, 段数]，28 组参数组合互不相同。
const MELEE_RECIPES = [ ['sweep', 720, 0.45, 0.5, 1], ['slam', 92, 0.6, 0.9, 1],
  ['charge', 300, 0.7, 0.82, 1], ['multi', 86, 0.95, 0.86, 4], ['liquid', 920, 0.5, 0.56, 1], ['sizzle', 4300, 0.7, 0.42, 1],
  ['punch', 165, 0.35, 0.98, 1], ['combo', 152, 0.8, 0.76, 3], ['tongue', 1450, 0.4, 0.52, 1], ['kick', 122, 0.45, 0.86, 1],
  ['crush', 76, 0.82, 0.96, 1], ['grind', 225, 1.0, 0.8, 1], ['pounce', 510, 0.52, 0.82, 1], ['claw', 2650, 0.56, 0.56, 3],
  ['tail', 610, 0.46, 0.62, 1], ['choke', 185, 0.72, 0.8, 1], ['slap', 102, 0.5, 0.9, 1], ['quake', 66, 0.92, 1.0, 1],
  ['throw', 142, 0.82, 0.9, 2], ['crush', 70, 1.05, 1.0, 1], ['scepter', 325, 0.56, 0.86, 1], ['shoulder', 132, 0.52, 0.9, 1],
  ['combo', 172, 0.92, 0.82, 4], ['stomp', 73, 0.84, 1.0, 1], ['iron', 245, 0.52, 0.96, 1], ['elbow', 205, 0.42, 0.86, 1],
  ['grapple', 305, 0.84, 0.72, 3], ['ultimate', 56, 1.15, 1.0, 1], ];
// ---------------------------------------------------------------------------
// 七关原创程序化音乐：不同 root / 音阶 / 速度 / 音色 / 和声进行。
// scale 为半音音阶，progression 为音阶级数（0 起），rootMidi 与 root(Hz) 双写。
// ---------------------------------------------------------------------------
export const MUSIC_PROFILES = [ { stage: 1, name: '腊味工厂', root: 73.42, rootMidi: 38, scale: [0, 2, 3, 5, 7, 8, 10],
    scaleName: '自然小调', tempo: 92, timbre: '工业金属打击+低沉锯齿pad', wave: 'sawtooth',
    bassWave: 'square', leadWave: 'triangle', progression: [0, 5, 3, 4], drum: 'industrial', density: 0.5 },
  { stage: 2, name: '废弃都市', root: 65.41, rootMidi: 36, scale: [0, 1, 3, 5, 7, 8, 10],
    scaleName: '弗里吉亚', tempo: 104, timbre: '蒸汽嘶声+方波贝斯', wave: 'square',
    bassWave: 'sawtooth', leadWave: 'square', progression: [0, 1, 5, 4], drum: 'steam', density: 0.58 },
  { stage: 3, name: '沼泽', root: 55.0, rootMidi: 33, scale: [0, 2, 3, 5, 7, 9, 10],
    scaleName: '多利亚', tempo: 76, timbre: '水泡正弦+柔和三角pad', wave: 'triangle',
    bassWave: 'sine', leadWave: 'sine', progression: [0, 3, 4, 2], drum: 'water', density: 0.36 },
  { stage: 4, name: '森林军事基地', root: 82.41, rootMidi: 40, scale: [0, 2, 3, 5, 7, 8, 11],
    scaleName: '和声小调', tempo: 112, timbre: '军鼓式噪声+利爪高音', wave: 'sawtooth',
    bassWave: 'square', leadWave: 'sawtooth', progression: [0, 4, 5, 4], drum: 'military', density: 0.64 },
  { stage: 5, name: '毁灭城市废墟', root: 61.74, rootMidi: 35, scale: [0, 2, 3, 6, 7, 8, 10],
    scaleName: '洛克利亚色彩小调', tempo: 84, timbre: '寒风噪声+残骸金属', wave: 'triangle',
    bassWave: 'triangle', leadWave: 'triangle', progression: [0, 6, 3, 5], drum: 'rubble', density: 0.44 },
  { stage: 6, name: '永恒太阳城', root: 87.31, rootMidi: 41, scale: [0, 2, 4, 5, 7, 9, 11],
    scaleName: '大调（压迫式进行）', tempo: 118, timbre: '广播方波+进行曲打击', wave: 'square',
    bassWave: 'square', leadWave: 'square', progression: [0, 3, 4, 5], drum: 'march', density: 0.66 },
  { stage: 7, name: '冰封帝国', root: 49.0, rootMidi: 31, scale: [0, 1, 3, 5, 6, 8, 10],
    scaleName: '弗里吉亚减五', tempo: 96, timbre: '冰晶正弦+钢铁低鸣', wave: 'triangle',
    bassWave: 'sawtooth', leadWave: 'sine', progression: [0, 1, 6, 4], drum: 'steel', density: 0.52 }, ];
// 天气与环境音的增益协调（纯函数）：暴雨时雨层抬升、环境事件降频，避免打架。
const WEATHER_GAIN_TABLE = {
  clear: { rain: 0, wind: 0.02, ambienceScale: 1, eventIntervalScale: 1 },
  rain: { rain: 0.16, wind: 0.04, ambienceScale: 0.85, eventIntervalScale: 1.4 },
  storm: { rain: 0.26, wind: 0.12, ambienceScale: 0.7, eventIntervalScale: 1.9 },
  snow: { rain: 0.04, wind: 0.1, ambienceScale: 0.9, eventIntervalScale: 1.25 },
  fog: { rain: 0.015, wind: 0.01, ambienceScale: 0.8, eventIntervalScale: 1.3 },
  wind: { rain: 0, wind: 0.14, ambienceScale: 0.88, eventIntervalScale: 1.2 } };
export function weatherGainTarget(input = {}) {
  if (!input || typeof input !== 'object') input = {};
  const type = normalizeWeather(input.type ?? input.weather ?? 'clear', input.stage); const ambVol = parseVol(input.ambVol, 0.7);
  const inFight = input.inFight !== false;
  const t = WEATHER_GAIN_TABLE[type] || WEATHER_GAIN_TABLE.clear;
  const scale = inFight ? ambVol : 0; // 菜单不播环境/天气声，由集成层控制 start
  return { type, rain: t.rain * scale, wind: t.wind * scale,
    ambienceScale: t.ambienceScale, eventIntervalScale: t.eventIntervalScale, eventScale: t.eventIntervalScale };
}
// ---------------------------------------------------------------------------
// 小工具
// ---------------------------------------------------------------------------
function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, Number(v) || 0)); }
// 毒值不进 AudioParam/Panner (NaN/Infinity 赋值抛 TypeError 且可毒化整条链):
// 时长/延迟/速率/Q/距离参数一律先有限化再钳制, 非有限坐标按 0 处理。
function finClamp(v, lo, hi, d) { const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; }
function finCoord(v) { const n = Number(v);
  return Number.isFinite(n) ? Math.min(400, Math.max(-400, n)) : 0; }
function clamp01(v) { return clamp(v, 0, 1); }
// 毒值口径与 SET 一致: 音量只认数字/数字字符串, 布尔只认 true/false/1/0
// 及其字符串; 其余 (NaN/null/true/'x') 保持原值/回默认, 不永久静音或爆音。
function parseVol(v, fallback) {
  const n = (typeof v === 'number' || (typeof v === 'string' && v.trim() !== ''))
    ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback; }
function parseBool(v, fallback) {
  return (v === true || v === 1 || v === 'true' || v === '1') ? true
    : (v === false || v === 0 || v === 'false' || v === '0') ? false : fallback; }
function clampStage(s) { return clamp(Math.round(Number(s) || 1), 1, 7); }
function normalizeWeather(w, stage) {
  // 游戏天气词表 sunny/overcast/drizzle/storm/fog/dust 与音频表对齐:
  // 此前 drizzle/dust 不命中任何规则归 clear, 小雨/沙尘环境事件频率按晴天;
  // 雪关 drizzle/storm 是小雪/暴风雪、焦土 drizzle/storm 是热浪/沙尘暴, 按关映射
  const s = String(w ?? 'clear').toLowerCase(); const st = Number(stage);
  if ((st === 4 || st === 7) && /drizzle|storm|snow|雪/.test(s)) return 'snow';
  if (st === 6 && /drizzle|storm|dust|尘/.test(s)) return 'wind';
  if (/storm|暴雨|雷/.test(s)) return 'storm'; if (/drizzle|rain|雨/.test(s)) return 'rain';
  if (/snow|雪/.test(s)) return 'snow'; if (/fog|雾/.test(s)) return 'fog';
  if (/dust|wind|风|尘/.test(s)) return 'wind'; return 'clear';
}
function priorityValue(p) {
  if (typeof p === 'string') {
    return { low: 1, normal: 5, high: 8, critical: 10 }[p] ?? 5;
  }
  return clamp(Math.round(Number(p ?? 5)) || 0, 0, 10); // 小数优先级取整, droppedByPriority 键有界
}
function seededRng(seed) {
  let a = (seed >>> 0) || 123456789;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function readPos(pos) {
  if (!pos) return null; const p = typeof pos === 'function' ? pos() : pos; if (!p) return null;
  return { x: finCoord(p.x), y: finCoord(p.y), z: finCoord(p.z) };
}
// 同步消费版: 把坐标标量拷进复用对象, 调用方不得保留引用跨调用
function readPosInto(pos, out) {
  if (!pos) return null; const p = typeof pos === 'function' ? pos() : pos; if (!p) return null;
  out.x = finCoord(p.x); out.y = finCoord(p.y); out.z = finCoord(p.z); return out;
}
function degreeSemitone(scale, degree) {
  const n = scale.length; const oct = Math.floor(degree / n); return scale[((degree % n) + n) % n] + oct * 12;
}
// ---------------------------------------------------------------------------
// 管理器主体
// opts: { context（可注入 OfflineAudioContext 做探针）, destination, storageKey,
//         defaults:{master,music,sfx,ambience,boss,muted,musicOn,sfxOn},
//         maxVoices, seed, reverbMode }
// 总线拓扑：music/sfx/ambience/boss -> master -> compressor -> destination
//           各总线另有 reverb send -> 生成式卷积混响 -> master
// ---------------------------------------------------------------------------
export function createAudioManager(opts = {}) {
  if (!opts || typeof opts !== 'object') opts = {};
  const rng = seededRng(opts.seed ?? 20261215);
  const _mv = Number(opts.maxVoices); // NaN/Infinity 毒值回默认/钳制, 声部池不得无界或恒满
  const maxVoices = Number.isFinite(_mv) ? Math.min(64, Math.max(4, Math.round(_mv))) : 28;
  const storageKey = opts.storageKey ?? 'tuifan-audio-v1'; const injectedCtx = opts.context || null;
  const isOfflineCtx = (c) => !!c && typeof c.startRendering === 'function'; const offline = isOfflineCtx(injectedCtx);
  const volumes = { master: 0.9, music: 0.5, sfx: 0.9, ambience: 0.7, boss: 0.9, muted: false, musicOn: true, sfxOn: true };
  if (opts.defaults) Object.assign(volumes, opts.defaults); // defaults 只是首启迁移值
  // 存储毒值回 defaults (SET 迁移值), 不是写死值
  const volDefaults = { master:parseVol(volumes.master, 0.9),
    music:parseVol(volumes.music, 0.5), sfx:parseVol(volumes.sfx, 0.9),
    ambience:parseVol(volumes.ambience, 0.7), boss:parseVol(volumes.boss, 0.9) };
  const boolDefaults = { muted:parseBool(volumes.muted, false),
    musicOn:parseBool(volumes.musicOn, true), sfxOn:parseBool(volumes.sfxOn, true) };
  // 持久化读取（离线探针不读写，避免污染玩家设置）；存档优先于 defaults
  if (!offline && storageKey) {
    try {
      const raw = typeof localStorage !== 'undefined' && localStorage.getItem(storageKey);
      if (raw) Object.assign(volumes, JSON.parse(raw));
    } catch (e) { /* 存储不可用时静默 */ }
  }
  for (const k of Object.keys(volDefaults))
    volumes[k] = parseVol(volumes[k], volDefaults[k]);
  volumes.muted = parseBool(volumes.muted, boolDefaults.muted);
  volumes.musicOn = parseBool(volumes.musicOn, boolDefaults.musicOn);
  volumes.sfxOn = parseBool(volumes.sfxOn, boolDefaults.sfxOn);
  let ctx = null, ownCtx = false, disposed = false, graphReady = false;
  let masterGain = null, compressor = null, musicStateGain = null, musicWetGain = null;
  let convolver = null, wetGain = null;
  const busGains = {}, reverbSends = {}, noiseBuffers = {}, irCache = {};
  let reverbMode = opts.reverbMode === 'indoor' ? 'indoor' : 'outdoor'; const voices = new Set();
  let droppedVoices = 0, stolenVoices = 0; const droppedByPriority = {}; const emitters = new Map(); let listenerPos = { x: 0, y: 0, z: 0 };
  let pauseIntent = false, hiddenIntent = false; let three = null, threeRaf = 0;
  let spatial = opts.spatial !== false; const bossSub = { voice:1, attack:1 }; const subGains = {}; const now = () => (ctx ? ctx.currentTime : 0);
  const effMaster = () => (volumes.muted ? 0 : volumes.master);
  const effBus = (bus) => {
    if (bus === 'music') return volumes.musicOn ? volumes.music : 0;
    if (!volumes.sfxOn) return 0; // sfx 开关同时管 sfx/ambience/boss
    return volumes[bus] ?? volumes.sfx; };
  function makeNoiseBuffer(kind) {
    const len = ctx.sampleRate * 2; const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
    let last = 0, b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = rng() * 2 - 1;
      if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
      else if (kind === 'pink') {
        b0 = 0.997 * b0 + 0.029 * w; b1 = 0.985 * b1 + 0.032 * w; b2 = 0.95 * b2 + 0.048 * w;
        d[i] = (b0 + b1 + b2 + w * 0.05) * 1.6;
      } else d[i] = w;
    }
    return buf;
  }
  // 生成式混响 IR：室内短而亮，室外长而暗；一极点平滑模拟高频衰减。
  function makeIR(mode) {
    if (irCache[mode]) return irCache[mode]; const dur = mode === 'indoor' ? 1.25 : 2.8;
    const decay = mode === 'indoor' ? 3.2 : 2.4; const smooth = mode === 'indoor' ? 0.32 : 0.16;
    const len = Math.floor(ctx.sampleRate * dur); const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch); let lp = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay); lp += smooth * ((rng() * 2 - 1) - lp); d[i] = lp * env * 1.8;
      }
    }
    irCache[mode] = buf; return buf;
  }
  function buildGraph() {
    compressor = ctx.createDynamicsCompressor(); compressor.threshold.value = -14; compressor.knee.value = 18;
    compressor.ratio.value = 8; compressor.attack.value = 0.003; compressor.release.value = 0.24;
    compressor.connect(opts.destination || ctx.destination); masterGain = ctx.createGain(); masterGain.connect(compressor);
    for (const bus of ['music', 'sfx', 'ambience', 'boss']) {
      busGains[bus] = ctx.createGain(); busGains[bus].connect(masterGain); reverbSends[bus] = ctx.createGain();
      // send 增益随总线有效音量走，保证关 sfx/music 时混响尾巴也静音
    }
    for (const sub of ['bossVoice', 'bossAttack']) { // Boss 声音/攻击子总线: 合成层与采样层同受子音量滑杆
      subGains[sub] = ctx.createGain(); subGains[sub].gain.value = bossSub[sub === 'bossVoice' ? 'voice' : 'attack'];
      subGains[sub].connect(busGains.boss); }
    musicStateGain = ctx.createGain(); // 音乐状态淡入淡出层
    musicStateGain.gain.value = 0; musicStateGain.connect(busGains.music);
    musicWetGain = ctx.createGain(); musicWetGain.gain.value = 0; // 音乐湿声同受状态层管, 停止不留湿尾
    convolver = ctx.createConvolver();
    convolver.buffer = makeIR(reverbMode); wetGain = ctx.createGain(); wetGain.gain.value = reverbMode === 'indoor' ? 0.38 : 0.24;
    convolver.connect(wetGain); wetGain.connect(masterGain);
    for (const sub of ['bossVoice', 'bossAttack']) reverbSends[sub] = ctx.createGain();
    for (const bus of Object.keys(reverbSends)) reverbSends[bus].connect(convolver);
    musicWetGain.connect(reverbSends.music);
    for (const k of ['white', 'pink', 'brown']) noiseBuffers[k] = makeNoiseBuffer(k); graphReady = true; applyVolumes(0);
    if (!offline) ctx.onstatechange = () => { // iOS 中断结束 OS 自动恢复 running: 暂停/后台意图仍在必须再挂起, 否则暂停菜单漏音乐/环境
      if ((pauseIntent || hiddenIntent) && ctx.state === 'running') syncSuspend(); };
    setListener({ pos: listenerPos, forward: { x: 0, y: 0, z: -1 } });
  }
  // 创建/恢复 AudioContext；应在用户手势内调用 ensure()。
  function ensure() {
    if (disposed) return null;
    if (!ctx) {
      if (injectedCtx) { ctx = injectedCtx; }
      else {
        const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext); if (!AC) return null;
        ctx = new AC({ latencyHint: 'interactive' });
        ownCtx = true;
      }
      buildGraph();
    }
    // 暂停/切后台意图期间 ensure(任意 pointerdown) 不得误恢复, 否则暂停菜单里环境/音乐漏响;
    // iOS interrupted 与 suspended 同样在无意图时恢复。
    if ((ctx.state === 'suspended' || ctx.state === 'interrupted')
        && !isOfflineCtx(ctx) && !pauseIntent && !hiddenIntent) {
      const p = ctx.resume(); if (p && p.catch) p.catch(() => {});
    }
    return ctx;
  }
  function ensureGraph() { return graphReady ? ctx : ensure(); }
  // 暂停与切后台是两个独立意图: 暂停中切后台再回前台仍是暂停, 恢复游戏才出声;
  // 任一出口(恢复/退出/重开)必须 setPaused(false), 否则菜单/新局全程无声。
  function syncSuspend() {
    if (!ctx || isOfflineCtx(ctx)) return;
    if (pauseIntent || hiddenIntent) {
      if (ctx.state === 'running' || ctx.state === 'interrupted') {
        const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); }
    } else if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); }
  }
  function handleVisibility(hidden) { hiddenIntent = !!hidden; syncSuspend(); }
  function setPaused(v) { pauseIntent = !!v; syncSuspend(); return pauseIntent; }
  function setSpatial(v) { spatial = !!v;
    for (const e of emitters.values()) if (e._rewire) e._rewire(); // 长命 emitter 随开关直连/空间化
    return spatial; }
  function setBossSubVolumes(arg = {}) {
    if (!arg || typeof arg !== 'object') return { ...bossSub };
    const { voice, attack } = arg;
    const prevVoice = bossSub.voice, prevAttack = bossSub.attack;
    if (voice !== undefined) bossSub.voice = parseVol(voice, bossSub.voice);
    if (attack !== undefined) bossSub.attack = parseVol(attack, bossSub.attack);
    if (graphReady) { const t = now();
      for (const [node, v] of [[subGains.bossVoice, bossSub.voice], [subGains.bossAttack, bossSub.attack],
          [reverbSends.bossVoice, effBus('boss') * bossSub.voice],
          [reverbSends.bossAttack, effBus('boss') * bossSub.attack]]) {
        if (offline) node.gain.setValueAtTime(v, t);
        else { node.gain.cancelScheduledValues(t); node.gain.setTargetAtTime(v, t, 0.03); } }
      // 子滑杆拉到 0: 卷积器里已输入的湿尾巴一并冲掉, 不留数秒残响
      if ((prevVoice > 0 && bossSub.voice === 0)
          || (prevAttack > 0 && bossSub.attack === 0)) flushReverb(); }
    return { ...bossSub };
  }
  function flushReverb() {
    if (!convolver) return;
    try { convolver.buffer = makeIR(reverbMode); } catch (e) { /* 已释放 */ } }
  function applyVolumes(ramp = 0.05) {
    if (!graphReady) return; const t = now();
    const set = (param, v) => {
      if (ramp > 0 && !offline) {
        param.cancelScheduledValues(t); param.setTargetAtTime(v, t, ramp / 3);
      } else param.setValueAtTime(v, t); };
    set(masterGain.gain, effMaster());
    for (const bus of Object.keys(busGains)) {
      set(busGains[bus].gain, effBus(bus)); set(reverbSends[bus].gain, effBus(bus));
    }
    // Boss 子总线湿声 send 独立增益: 播放中拉子滑杆湿声实时跟随
    set(reverbSends.bossVoice.gain, effBus('boss') * bossSub.voice);
    set(reverbSends.bossAttack.gain, effBus('boss') * bossSub.attack);
  }
  function setVolumes(partial = {}) {
    if (!partial || typeof partial !== 'object') return getVolumes();
    const prevEff = [effMaster(), effBus('music'), effBus('sfx'),
      effBus('ambience'), effBus('boss')];
    for (const k of ['master', 'music', 'sfx', 'ambience', 'boss']) {
      if (partial[k] !== undefined) volumes[k] = parseVol(partial[k], volumes[k]);
    }
    // 兼容旧设置字段 vol / ambVol
    if (partial.vol !== undefined) volumes.master = parseVol(partial.vol, volumes.master);
    if (partial.ambVol !== undefined) volumes.ambience = parseVol(partial.ambVol, volumes.ambience);
    if (partial.muted !== undefined) volumes.muted = parseBool(partial.muted, volumes.muted);
    if (partial.musicOn !== undefined) volumes.musicOn = parseBool(partial.musicOn, volumes.musicOn);
    if (partial.sfxOn !== undefined) volumes.sfxOn = parseBool(partial.sfxOn, volumes.sfxOn);
    applyVolumes(0.06);
    // 任一总线有效音量落到 0: 冲掉卷积湿尾, 0 真静音不留残响
    const nextEff = [effMaster(), effBus('music'), effBus('sfx'),
      effBus('ambience'), effBus('boss')];
    if (graphReady && prevEff.some((v, i) => v > 0 && nextEff[i] === 0)) flushReverb();
    if (!offline && storageKey) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(storageKey, JSON.stringify(volumes));
        }
      } catch (e) { /* 忽略配额/隐私模式错误 */ }
    }
    return getVolumes();
  }
  function getVolumes() { return { ...volumes }; }
  function setReverbMode(mode) {
    const next = mode === 'indoor' ? 'indoor' : 'outdoor';
    // 每枪都调本函数: 同模式重复设置不得反复把湿声压到 0.001 再淡入(连发时混响恒被压没)
    if (graphReady && next === reverbMode) return reverbMode;
    reverbMode = next; if (!graphReady) return reverbMode;
    const wet = reverbMode === 'indoor' ? 0.38 : 0.24;
    if (offline) { convolver.buffer = makeIR(reverbMode); wetGain.gain.setValueAtTime(wet, now()); }
    else {
      // 湿声先淡出、换 IR、再淡入，避免爆音
      const t = now(); wetGain.gain.cancelScheduledValues(t); wetGain.gain.setTargetAtTime(0.001, t, 0.04);
      const targetMode = reverbMode;
      setTimeout(() => {
        if (disposed || !convolver || reverbMode !== targetMode) return; // 快速翻转陈旧回调不串模式
        convolver.buffer = makeIR(targetMode); wetGain.gain.setTargetAtTime(wet, now(), 0.08);
      }, 140);
    }
    return reverbMode;
  }
  // ---- 声部并发/优先级 -------------------------------------------------
  function stopVoice(v, fade = 0.02) {
    if (!v || v.ended) return; v.ended = true; voices.delete(v);
    try {
      v.gain.gain.cancelScheduledValues(now()); v.gain.gain.setTargetAtTime(0.0001, now(), fade / 3);
    } catch (e) { /* 节点已释放 */ }
    for (const s of v.sources) { try { s.stop(now() + fade + 0.02); } catch (e) { /* 已停 */ } }
    if (!offline) setTimeout(() => { for (const n of [v.gain, ...(v.nodes || [])]) {
      try { n.disconnect(); } catch (e) { /* 已断开 */ } } }, (fade + 0.06) * 1000);
  }
  // 返回 true 表示可发声；满时低优先级丢弃，高优先级抢占最低优先级声部。
  function allocate(priority) {
    if (voices.size < maxVoices) return true; let lowest = null;
    for (const v of voices) if (!lowest || v.priority < lowest.priority) lowest = v;
    // 同优先级旧尾音(>0.3s)可被新关键声抢占, 否则满池同为枪声时 Boss 吼/受伤被丢;
    // 优先级 10(爆炸/死亡)永不被抢。
    if (lowest && lowest.priority < 10 && (priority > lowest.priority
        || (priority === lowest.priority && now() - lowest.born > 0.22))) {
      stopVoice(lowest); stolenVoices++; return true;
    }
    droppedVoices++; droppedByPriority[priority] = (droppedByPriority[priority] || 0) + 1;
    return false;
  }
  function registerVoice(priority, gain, sources, nodes = [], bus = 'sfx') {
    const v = { priority, gain, sources, nodes, bus, ended: false, born: now() };
    voices.add(v); const main = sources[0];
    if (main) main.onended = () => {
      if (v.ended) return; v.ended = true; voices.delete(v);
      // 整条链(env/filter/panner/send)一并断开, 长时间战斗不堆积已连接节点
      for (const n of [gain, ...nodes]) { try { n.disconnect(); } catch (e) { /* 已断开 */ } } };
    return { stop: () => stopVoice(v), priority };
  }
  function stopVoicesByBus(bus, fade = 0.15) {
    for (const v of [...voices]) if (v.bus === bus) stopVoice(v, fade); }
  // 退标题/切关: 已排声部(含延迟层)全停并冲湿尾, 不带进菜单/下一关
  function stopAllVoices(fade = 0.08) {
    for (const v of [...voices]) stopVoice(v, fade);
    flushReverb(); }
  // ---- 空间化路由：env -> [occlusion lowpass] -> [panner|pan] -> bus ----
  function makePanner(pos, o = {}) {
    const p = ctx.createPanner();
    p.panningModel = 'equalpower'; // 安卓省电且左右定位稳定
    p.distanceModel = 'inverse';
    p.refDistance = finClamp(o.refDistance ?? opts.refDistance ?? 14, 0.1, 200, 14);
    p.maxDistance = finClamp(o.maxDistance ?? opts.maxDistance ?? 160, 1, 1000, 160);
    p.rolloffFactor = finClamp(o.rolloffFactor ?? opts.rolloffFactor ?? 0.45, 0, 4, 0.45);
    setPannerPos(p, pos); return p;
  }
  function setPannerPos(p, pos) {
    const x = finCoord(pos.x), y = finCoord(pos.y), z = finCoord(pos.z);
    if (p.positionX) {
      p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z;
    } else if (p.setPosition) p.setPosition(x, y, z);
  }
  function occlusionFreq(occ) {
    return 18000 * Math.pow(400 / 18000, clamp01(occ));
  }
  const _routePos = { x:0, y:0, z:0 }; // route 同步消费, 不保留引用
  function route(envGain, busName, pan, posIn, occlusion, echo, o = {}) {
    const sub = (busName === 'bossVoice' || busName === 'bossAttack') ? busName : null;
    const bus = sub ? 'boss' : (busGains[busName] ? busName : 'sfx');
    const dest = bus === 'music' ? musicStateGain : (sub ? subGains[sub] : busGains[bus]);
    const nodes = []; let node = envGain;
    if (occlusion > 0) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = occlusionFreq(occlusion); f.Q.value = 0.5;
      node.connect(f); node = f; nodes.push(f);
    }
    const pos = spatial ? readPosInto(posIn, _routePos) : null; // 空间关: 合成层与采样层一致直连
    if (pos) {
      const p = makePanner(pos, o);
      node.connect(p); p.connect(dest); nodes.push(p);
    } else if (pan && spatial) {
      const sp = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (sp) {
        sp.pan.value = clamp(pan, -1, 1);
        node.connect(sp); sp.connect(dest); nodes.push(sp);
      } else node.connect(dest);
    } else node.connect(dest);
    if (echo > 0) {
      const send = ctx.createGain();
      // 湿声 send 接子总线/音乐状态湿层: 播放中拉滑杆/停音乐湿声实时跟随,
      // 不再起始瞬间乘子音量 (原播放中拉到底湿尾巴仍响数秒)
      send.gain.value = clamp(echo, 0, 1) * 0.6;
      node.connect(send);
      send.connect(sub ? reverbSends[sub]
        : bus === 'music' ? musicWetGain : reverbSends[bus]);
      nodes.push(send);
    }
    return nodes;
  }
  function envelope(gainNode, t, dur, vol, o) {
    const attack = Math.min(finClamp(o.attack ?? 0.006, 0.001, 5, 0.006), dur * 0.4);
    const g = gainNode.gain; g.setValueAtTime(0.0001, t);
    g.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + attack);
    if (o.sustain) {
      const rel = Math.min(finClamp(o.release ?? dur * 0.3, 0.001, 10, dur * 0.3), dur * 0.8);
      g.setValueAtTime(Math.max(vol, 0.0002), Math.max(t + attack, t + dur - rel)); g.exponentialRampToValueAtTime(0.0001, t + dur);
    } else {
      g.exponentialRampToValueAtTime(0.0001, t + dur);
    }
  }
  // 底层噪声合成，兼容旧 noiseLayer 语义：
  // type 可为滤波类型（lowpass/bandpass/highpass/peaking）或噪声颜色（white/pink/brown）。
  const ctxBlocked = () => !!ctx && !offline && ctx.state !== 'running';
  function voiceNoise(o = {}) {
    if (!o || typeof o !== 'object') o = {};
    // 暂停/后台/外部挂起(iOS 中断/自动播放未解锁)期不排声: ctx 时间冻结时排的声
    // 全挤在同一时刻, 恢复瞬间堆积爆发且占满声部池
    if (disposed || pauseIntent || hiddenIntent || !ensureGraph() || ctxBlocked()) return null;
    const priority = priorityValue(o.priority); if (!allocate(priority)) return null;
    const dur = finClamp(o.dur ?? 0.3, 0.02, 15, 0.3);
    const t = now() + finClamp(o.delay ?? 0, 0, 15, 0);
    const colors = ['white', 'pink', 'brown'];
    const filterTypes = ['lowpass', 'bandpass', 'highpass', 'peaking', 'notch', 'lowshelf', 'highshelf'];
    const color = o.noise || (colors.includes(o.type) ? o.type : 'white'); const src = ctx.createBufferSource();
    src.buffer = noiseBuffers[color] || noiseBuffers.white; src.loop = true;
    src.playbackRate.value = finClamp(o.rate ?? 1, 0.1, 4, 1);
    const filter = ctx.createBiquadFilter();
    filter.type = filterTypes.includes(o.type) ? o.type : (o.filter || 'lowpass'); const f0 = clamp(o.freq ?? 1000, 30, 18000);
    filter.frequency.setValueAtTime(f0, t);
    if (o.freqEnd) {
      filter.frequency.exponentialRampToValueAtTime(clamp(o.freqEnd, 30, 18000), t + dur);
    }
    filter.Q.value = finClamp(o.q ?? 0.8, 0.01, 30, 0.8); const env = ctx.createGain();
    const vol = clamp(o.vol ?? 0.3, 0, 1.2) * (1 - 0.55 * clamp01(o.occlusion ?? 0)); envelope(env, t, dur, vol, o);
    src.connect(filter); filter.connect(env);
    const nodes = route(env, o.bus || 'sfx', o.pan, o.pos, o.occlusion ?? 0, o.echo ?? 0.15, o);
    src.start(t, rng() * 1.6); src.stop(t + dur + 0.05);
    return registerVoice(priority, env, [src], [filter, ...nodes], o.bus || 'sfx');
  }
  // 底层音调合成，兼容旧 toneLayer 语义；也支持对象参数形式。
  // harmonic: 叠加二倍频谐波增益（低频声靠它在手机扬声器上可听）。
  function voiceTone(f0, f1, dur, type, vol, delay, echo, bus, pos, priority, extra = {}) {
    if (f0 && typeof f0 === 'object') {
      const o = f0;
      return voiceTone(o.f0 ?? o.freq ?? 220, o.f1 ?? o.freqEnd ?? o.f0 ?? 220,
        o.dur ?? 0.3, o.type || 'sine', o.vol ?? 0.3, o.delay ?? 0, o.echo ?? 0.15, o.bus || 'sfx', o.pos || null, o.priority, o);
    }
    if (!extra || typeof extra !== 'object') extra = {};
    if (disposed || pauseIntent || hiddenIntent || !ensureGraph() || ctxBlocked()) return null; const pri = priorityValue(priority); if (!allocate(pri)) return null;
    const d = finClamp(dur ?? 0.3, 0.02, 15, 0.3);
    const t = now() + finClamp(delay ?? 0, 0, 15, 0); const osc = ctx.createOscillator();
    osc.type = ['sine', 'triangle', 'sawtooth', 'square'].includes(type) ? type : 'sine';
    const startF = clamp(f0 ?? 220, 20, 16000); const endF = clamp(f1 ?? startF, 20, 16000);
    osc.frequency.setValueAtTime(startF, t);
    if (endF !== startF) osc.frequency.exponentialRampToValueAtTime(endF, t + d);
    if (extra.detune) osc.detune.value = finClamp(extra.detune, -2400, 2400, 0);
    const env = ctx.createGain();
    const v = clamp(vol ?? 0.3, 0, 1.2) * (1 - 0.55 * clamp01(extra.occlusion ?? 0)); envelope(env, t, d, v, extra); let head = osc;
    if (extra.lowpass) {
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = clamp(extra.lowpass, 60, 18000);
      osc.connect(f); head = f;
    }
    head.connect(env); const sources = [osc];
    if (extra.harmonic > 0) {
      const h = ctx.createOscillator(); h.type = extra.harmonicType || 'triangle';
      const ratio = finClamp(extra.harmonicRatio ?? 2, 0.25, 8, 2);
      h.frequency.setValueAtTime(startF * ratio, t);
      if (endF !== startF) h.frequency.exponentialRampToValueAtTime(endF * ratio, t + d);
      const hg = ctx.createGain(); hg.gain.value = finClamp(extra.harmonic, 0, 2, 0);
      h.connect(hg); hg.connect(env); sources.push(h);
    }
    const nodes = route(env, bus || 'sfx', extra.pan, pos, extra.occlusion ?? 0, echo ?? 0.15, extra);
    for (const s of sources) { s.start(t); s.stop(t + d + 0.05); }
    return registerVoice(pri, env, sources, nodes, bus || 'sfx');
  }
  // 内部快捷方式
  const _nzScratch = {};
  const nz = (o) => { for (const k in _nzScratch) delete _nzScratch[k];
    _nzScratch.bus = 'sfx'; _nzScratch.priority = 5; _nzScratch.echo = 0.15;
    if (o) Object.assign(_nzScratch, o); return voiceNoise(_nzScratch); };
  const tn = (f0, f1, dur, type, vol, o = {}) => voiceTone(f0, f1, dur, type, vol,
    o.delay ?? 0, o.echo ?? 0.15, o.bus || 'sfx', o.pos || null, o.priority ?? 5, o);
  const distGain = (pos, dist) => {
    if (dist !== undefined && dist !== null && !pos) return clamp(9 / (9 + Math.max(0, dist)), 0.05, 1);
    if (dist !== undefined && dist !== null && pos) return clamp(26 / (26 + Math.max(0, dist)), 0.45, 1); return 1; };
  // ---- 听者与移动声源 ---------------------------------------------------
  function setListener(arg = {}) {
    const { pos, forward, up } = (arg && typeof arg === 'object') ? arg : {};
    readPosInto(pos, listenerPos); if (!ctx) return; const L = ctx.listener;
    const vec = (v, d) => { const x = Number(v?.x), y = Number(v?.y), z = Number(v?.z);
      return (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)
        && (x || y || z)) ? { x, y, z } : d; };
    const f = vec(forward, { x: 0, y: 0, z: -1 });
    const u = vec(up, { x: 0, y: 1, z: 0 });
    if (L.positionX) {
      L.positionX.value = listenerPos.x; L.positionY.value = listenerPos.y; L.positionZ.value = listenerPos.z;
      L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z;
      L.upX.value = u.x; L.upY.value = u.y; L.upZ.value = u.z;
    } else {
      if (L.setPosition) L.setPosition(listenerPos.x, listenerPos.y, listenerPos.z);
      if (L.setOrientation) L.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z);
    }
  }
  // 移动声源（如 Boss 呼吸/脚步的持续层）：input 接任意节点，逐帧 setPosition 跟随。
  function createEmitter(id, bus = 'boss') {
    if (disposed || !ensureGraph()) return null; if (emitters.has(id)) emitters.get(id).dispose(); const input = ctx.createGain();
    const occFilter = ctx.createBiquadFilter(); occFilter.type = 'lowpass'; occFilter.frequency.value = 18000;
    const panner = makePanner(listenerPos); const occGain = ctx.createGain();
    input.connect(occFilter); occFilter.connect(occGain);
    const sub = (bus === 'bossVoice' || bus === 'bossAttack') ? bus : null;
    const dest = sub ? subGains[sub] : (busGains[bus] || busGains.sfx);
    const rewire = () => { // 空间关直连子总线(与合成/采样层同口径), 开才走 panner
      try { occGain.disconnect(); } catch (e) { /* 已断开 */ }
      try { panner.disconnect(); } catch (e) { /* 已断开 */ }
      if (spatial) { occGain.connect(panner); panner.connect(dest); }
      else occGain.connect(dest); };
    rewire();
    const send = ctx.createGain(); send.gain.value = 0.18;
    occFilter.connect(send);
    send.connect(sub ? reverbSends[sub] : (reverbSends[bus] || reverbSends.sfx));
    const emitter = {
      id, input, _rewire: rewire, setPosition(pos) { const p = readPos(pos); if (p) setPannerPos(panner, p); }, setOcclusion(v) {
        const occ = clamp01(v); occFilter.frequency.setTargetAtTime(occlusionFreq(occ), now(), 0.05);
        occGain.gain.setTargetAtTime(1 - 0.55 * occ, now(), 0.05); }, dispose() {
        emitters.delete(id);
        for (const n of [input, occFilter, occGain, panner, send]) {
          try { n.disconnect(); } catch (e) { /* 已断开 */ }
        } }, };
    emitters.set(id, emitter); return emitter;
  }
  function updateEmitter(id, pos) {
    const e = emitters.get(id); if (e) e.setPosition(pos); return !!e;
  }
  // 可选 Three.js 集成：THREE 由集成层传入，不强制依赖。
  function attachThreeListener(THREE, camera) {
    if (!THREE || !camera || disposed) return null;
    if (three) { three.camera = camera; updateThreeListener(); return null; } // 重复 attach 不叠 RAF 循环
    ensure();
    // 不建 THREE.AudioListener: 它会另开一个 AudioContext(iOS 上下文数受限且恒挂起),
    // 本管理器直接把相机位姿写进自己 ctx 的 listener。
    three = { THREE, camera, listener: null, posV: THREE.Vector3 ? new THREE.Vector3() : null,
      dirV: THREE.Vector3 ? new THREE.Vector3() : null };
    updateThreeListener();
    if (!offline && typeof requestAnimationFrame !== 'undefined') {
      const tick = () => {
        if (disposed || !three) return; updateThreeListener(); threeRaf = requestAnimationFrame(tick); };
      threeRaf = requestAnimationFrame(tick);
    }
    return null;
  }
  function updateThreeListener() {
    if (!three) return; const { camera, posV, dirV } = three;
    let pos = camera.position, forward = { x: 0, y: 0, z: -1 };
    if (camera.getWorldPosition && posV) pos = camera.getWorldPosition(posV);
    if (camera.getWorldDirection && dirV) forward = camera.getWorldDirection(dirV);
    setListener({ pos, forward, up: camera.up || { x: 0, y: 1, z: 0 } });
  }
  function stats() {
    return {
      activeVoices: voices.size, maxVoices, droppedVoices, stolenVoices,
      droppedByPriority: { ...droppedByPriority },
      buses: { master: effMaster(), music: effBus('music'), sfx: effBus('sfx'),
        ambience: effBus('ambience'), boss: effBus('boss') },
      ambienceStage: amb.stage, musicStage: mus.stage, musicState: mus.state,
      reverbMode, reverbWet: wetGain ? wetGain.gain.value : 0, spatial,
      bossSub: { ...bossSub }, paused: pauseIntent,
      ctxState: ctx ? ctx.state : 'none', offline, };
  }
  // ---- 环境音 -----------------------------------------------------------
  const amb = { stage: 0, gain: null, sources: [], timer: null, weather: 'clear', rainGain: null, eventScale: 1, eventIndex: 0 };
  function metalClang(freq, vol, o = {}) {
    // 非谐泛音列模拟金属碰撞，中频为主保证手机可听
    for (const [ratio, g] of [[1, 1], [1.51, 0.6], [2.44, 0.35]]) { // 3 泛音+噪声=4 声部, 弹壳/金属命中不抢池
      tn(freq * ratio, freq * ratio * 0.98, 0.55, 'triangle', vol * g, { ...o, echo: o.echo ?? 0.4 });
    }
    nz({ dur: 0.05, type: 'highpass', freq: 2800, vol: vol * 0.7, ...o });
  }
  function debrisClicks(count, vol, o = {}, spread = 0.35) {
    for (let i = 0; i < count; i++) {
      nz({ dur: 0.04 + rng() * 0.05, type: 'bandpass', freq: 900 + rng() * 2600, q: 2.5, vol: vol * (0.5 + rng() * 0.7),
        delay: (o.delay ?? 0) + rng() * spread, pan: o.pan, pos: o.pos,
        bus: o.bus || 'sfx', priority: o.priority ?? 4, echo: o.echo ?? 0.25 });
    }
  }
  function distantRoar(freq, vol, o = {}) {
    tn(freq, freq * 0.78, 1.1, 'sawtooth', vol, { ...o, lowpass: 520, harmonic: 0.7, attack: 0.18, sustain: true, echo: 0.65 });
    nz({ dur: 1.0, type: 'lowpass', freq: 420, freqEnd: 220, vol: vol * 0.7, sustain: true, attack: 0.2, ...o, echo: 0.65 });
  }
  // 单个环境事件：按元素名关键词分发合成配方，音量克制不盖枪声。
  function ambEvent(stage, element, delay = 0) {
    const cfg = STAGE_AMBIENCE[stage - 1];
    const base = { bus: 'ambience', priority: 2, delay, pan: rng() * 1.6 - 0.8, echo: 0.3 };
    const g = cfg.event.gain; const el = String(element);
    if (el.includes('滴水')) {
      tn(1500, 720, 0.16, 'sine', 0.11 * g + 0.04, base); tn(1320, 640, 0.14, 'sine', 0.06, { ...base, delay: delay + 0.42 });
    } else if (el.includes('低沉警报')) {
      tn(196, 147, 1.4, 'triangle', 0.09, { ...base, sustain: true, attack: 0.3, harmonic: 0.5 });
    } else if (el.includes('警报')) {
      tn(622, 880, 0.7, 'sine', 0.045, { ...base, sustain: true, attack: 0.15 });
      tn(880, 622, 0.7, 'sine', 0.045, { ...base, delay: delay + 0.72, sustain: true, attack: 0.1 });
    } else if (el.includes('肉钩') || el.includes('金属碰撞') || el.includes('铁笼') || el.includes('钢铁大门') || el.includes('金属震动')) {
      metalClang(480 + rng() * 420, 0.13 * g + 0.05, base);
      if (el.includes('震动') || el.includes('铁笼')) {
        metalClang(360 + rng() * 200, 0.08, { ...base, delay: delay + 0.28 });
      }
    } else if (el.includes('压缩机') || el.includes('锅炉') || el.includes('工业机器') || el.includes('巨型机械')) {
      for (let i = 0; i < 2; i++) {
        tn(84, 48, 0.34, 'triangle', 0.16, { ...base, delay: delay + i * 0.46, harmonic: 0.8 });
        nz({ dur: 0.3, type: 'lowpass', freq: 520, vol: 0.12, ...base, delay: delay + i * 0.46 });
      }
    } else if (el.includes('传送带')) {
      for (let i = 0; i < 4; i++) {
        nz({ dur: 0.07, type: 'bandpass', freq: 760 + i * 90, q: 3, vol: 0.09, ...base, delay: delay + i * 0.19 });
      }
    } else if (el.includes('蒸汽')) {
      nz({ dur: 0.95, type: 'bandpass', freq: 3400, freqEnd: 1900, q: 0.7, vol: 0.11, sustain: true, attack: 0.22, ...base });
    } else if (el.includes('管道')) {
      tn(116, 108, 0.8, 'triangle', 0.11, { ...base, sustain: true, harmonic: 0.6 });
      metalClang(330, 0.06, { ...base, delay: delay + 0.12 });
    } else if (el.includes('水泡')) {
      for (let i = 0; i < 3; i++) {
        tn(280 + rng() * 220, 620 + rng() * 300, 0.14, 'sine', 0.09, { ...base, delay: delay + i * 0.21 });
      }
    } else if (el.includes('昆虫')) {
      for (let i = 0; i < 4; i++) {
        tn(4300 + rng() * 600, 3900, 0.07, 'square', 0.022, { ...base, delay: delay + i * 0.13, lowpass: 7000 });
      }
    } else if (el.includes('蛙鸣')) {
      for (let i = 0; i < 2; i++) {
        tn(196, 128, 0.26, 'sawtooth', 0.1, { ...base, delay: delay + i * 0.34, lowpass: 720, harmonic: 0.5 });
      }
    } else if (el.includes('水流')) {
      nz({ dur: 1.2, type: 'bandpass', freq: 820, freqEnd: 560, q: 0.6, vol: 0.1, sustain: true, attack: 0.3, ...base });
    } else if (el.includes('低吼') || el.includes('兽吼') || el.includes('熊吼')) {
      distantRoar(el.includes('熊') ? 62 : 76, 0.15, base);
    } else if (el.includes('树叶')) {
      nz({ dur: 0.85, type: 'highpass', freq: 2600, vol: 0.07, sustain: true, attack: 0.25, ...base });
    } else if (el.includes('鸟惊飞')) {
      for (let i = 0; i < 3; i++) {
        tn(2600 - i * 320, 1700 - i * 200, 0.11, 'sine', 0.055, { ...base, delay: delay + i * 0.14 });
        nz({ dur: 0.06, type: 'bandpass', freq: 1800, q: 1.4, vol: 0.06, ...base, delay: delay + i * 0.14 });
      }
    } else if (el.includes('树枝')) {
      nz({ dur: 0.05, type: 'highpass', freq: 1600, vol: 0.16, ...base });
      nz({ dur: 0.09, type: 'bandpass', freq: 950, q: 2, vol: 0.12, ...base, delay: delay + 0.09 });
    } else if (el.includes('碎石')) {
      debrisClicks(6, 0.1, { ...base, bus: 'ambience', priority: 2 }, 0.7);
    } else if (el.includes('吱嘎')) {
      tn(310, 540, 0.8, 'sawtooth', 0.04, { ...base, lowpass: 1100, sustain: true, attack: 0.2 });
    } else if (el.includes('崩塌')) {
      nz({ dur: 1.3, type: 'lowpass', freq: 380, freqEnd: 140, vol: 0.17, sustain: true, attack: 0.35, ...base, echo: 0.55 });
      tn(58, 40, 1.1, 'triangle', 0.13, { ...base, harmonic: 0.9, sustain: true, attack: 0.3 });
    } else if (el.includes('广播')) {
      for (let i = 0; i < 3; i++) {
        nz({ dur: 0.16, type: 'bandpass', freq: 950, q: 2.2, vol: 0.07, ...base, delay: delay + i * 0.24 });
        tn(740 + rng() * 240, 660, 0.13, 'square', 0.025, { ...base, delay: delay + i * 0.24, lowpass: 1600 });
      }
    } else if (el.includes('探照灯')) {
      tn(228, 342, 0.55, 'square', 0.035, { ...base, lowpass: 900, sustain: true, attack: 0.12 });
      nz({ dur: 0.04, type: 'highpass', freq: 2400, vol: 0.07, ...base, delay: delay + 0.58 });
    } else if (el.includes('车辆')) {
      nz({ dur: 1.5, type: 'lowpass', freq: 320, freqEnd: 760, vol: 0.13, sustain: true, attack: 0.5, ...base });
      tn(92, 128, 1.4, 'triangle', 0.08, { ...base, sustain: true, attack: 0.5, harmonic: 0.6 });
    } else if (el.includes('工业轰鸣') || el.includes('工业低噪')) {
      nz({ dur: 1.2, type: 'lowpass', freq: 300, vol: 0.14, sustain: true, attack: 0.3, ...base });
      tn(64, 58, 1.1, 'triangle', 0.1, { ...base, harmonic: 1.0, sustain: true, attack: 0.3 });
    } else if (el.includes('冰层')) {
      debrisClicks(7, 0.11, { ...base, bus: 'ambience', priority: 2 }, 0.55);
      tn(1860, 1240, 0.3, 'sine', 0.05, { ...base, delay: delay + 0.16 });
    } else if (el.includes('暴风雪') || el.includes('寒风') || el.includes('风')) {
      nz({ dur: 1.3, type: 'bandpass', freq: 430, freqEnd: 980, q: 1.1, vol: 0.14, sustain: true, attack: 0.4, ...base });
    } else {
      nz({ dur: 0.7, type: 'bandpass', freq: 900, q: 0.8, vol: 0.08, sustain: true, attack: 0.2, ...base });
    }
  }
  function ambLoopLayer(cfg, layer, dest, sources) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuffers[layer.noise] || noiseBuffers.pink; src.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = layer.filterType; filter.frequency.value = layer.freq;
    filter.Q.value = layer.q ?? 0.8; const g = ctx.createGain(); g.gain.value = layer.gain;
    src.connect(filter); filter.connect(g); g.connect(dest);
    // LFO 缓慢调制滤波频率，循环层不呆板
    const lfo = ctx.createOscillator();
    lfo.type = 'sine'; lfo.frequency.value = layer.lfoRate ?? cfg.lfoRate ?? 0.08; const lfoGain = ctx.createGain();
    lfoGain.gain.value = layer.lfoDepth ?? cfg.lfoDepth ?? layer.freq * 0.3;
    lfo.connect(lfoGain); lfoGain.connect(filter.frequency); src.start(now(), rng() * 1.6); lfo.start(now());
    sources.push(src, lfo);
  }
  function startAmbience(stage, opts2 = {}) {
    if (disposed || !ensureGraph()) return null; const st = clampStage(stage);
    if (opts2.weather !== undefined) amb.weather = normalizeWeather(opts2.weather, st);
    if (amb.stage === st && amb.gain && !opts2.restart) {
      setAmbienceWeather(amb.weather); return st;
    }
    if (amb.stage) stopAmbience(0.18); // 切关先停旧，避免叠加
    const cfg = STAGE_AMBIENCE[st - 1]; amb.stage = st; amb.eventIndex = 0; amb.gain = ctx.createGain();
    const fadeIn = finClamp(opts2.fade ?? (offline ? 0.05 : 0.9), 0.02, 5, 0.9);
    amb.gain.gain.setValueAtTime(0.0001, now());
    amb.gain.gain.exponentialRampToValueAtTime(0.75, now() + fadeIn); // 环境层克制不盖枪声/Boss
    amb.gain.connect(busGains.ambience); amb.sources = []; // 0909审计修复: 此行此前被写进注释, 七关环境循环层从未接通总线
    ambLoopLayer(cfg.loop, cfg.loop, amb.gain, amb.sources);
    if (cfg.loop.layer) ambLoopLayer(cfg.loop, cfg.loop.layer, amb.gain, amb.sources);
    if (cfg.loop.tone) {
      const osc = ctx.createOscillator(); osc.type = cfg.loop.tone.type; osc.frequency.value = cfg.loop.tone.freq;
      const og = ctx.createGain(); og.gain.value = cfg.loop.tone.gain; const harm = ctx.createOscillator();
      harm.type = 'triangle'; harm.frequency.value = cfg.loop.tone.freq * 2;
      const hg = ctx.createGain(); hg.gain.value = cfg.loop.tone.gain * 0.6; osc.connect(og); og.connect(amb.gain);
      harm.connect(hg); hg.connect(amb.gain); osc.start(now()); harm.start(now()); amb.sources.push(osc, harm);
    }
    // 天气雨层（与环境共用 ambience 总线，增益由 weatherGainTarget 协调）
    const rainSrc = ctx.createBufferSource(); rainSrc.buffer = noiseBuffers.white; rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass'; rainFilter.frequency.value = 1900; rainFilter.Q.value = 0.45;
    amb.rainGain = ctx.createGain(); amb.rainGain.gain.value = 0; rainSrc.connect(rainFilter); rainFilter.connect(amb.rainGain);
    amb.rainGain.connect(amb.gain); rainSrc.start(now(), rng() * 1.6); amb.sources.push(rainSrc); setAmbienceWeather(amb.weather);
    if (offline) {
      // 离线同步排满渲染时长：循环层 + 至少三个事件，不依赖真实定时器
      const dur = ctx.length && ctx.sampleRate ? ctx.length / ctx.sampleRate : 2.5;
      const times = [0.22, 0.95, 1.7, 2.35].filter((t) => t < dur - 0.15);
      times.forEach((t, i) => {
        ambEvent(st, cfg.elements[(i + st) % cfg.elements.length], t); });
    } else {
      const schedule = () => {
        if (disposed || amb.stage !== st) return; const { minInterval, maxInterval } = cfg.event;
        const wait = (minInterval + rng() * (maxInterval - minInterval))
          * amb.eventScale * 1000;
        amb.timer = setTimeout(() => {
          if (disposed || amb.stage !== st) return;
          // ctx 挂起(暂停/后台)时定时器照跑: 不排事件, 否则声部在冻结时间上堆积、恢复瞬间爆响
          if (ctx && ctx.state !== 'running') { schedule(); return; }
          const el = cfg.elements[Math.floor(rng() * cfg.elements.length)];
          ambEvent(st, el, 0); schedule();
        }, wait); };
      schedule();
    }
    return st;
  }
  function stopAmbience(fade = 0.5) {
    stopVoicesByBus('ambience', finClamp(fade, 0.02, 5, 0.5)); // 已排环境事件声一并停, 不串结算/菜单
    if (amb.timer) { clearTimeout(amb.timer); amb.timer = null; }
    if (!amb.gain) { amb.stage = 0; return; }
    const gain = amb.gain, sources = amb.sources; amb.gain = null; amb.sources = []; amb.rainGain = null; amb.stage = 0;
    const t = now(), f = finClamp(fade, 0.02, 5, 0.5);
    try {
      gain.gain.cancelScheduledValues(t); gain.gain.setTargetAtTime(0.0001, t, f / 3);
    } catch (e) { /* 已释放 */ }
    for (const s of sources) { try { s.stop(t + f + 0.05); } catch (e) { /* 已停 */ } }
    if (!offline) setTimeout(() => { try { gain.disconnect(); } catch (e) { /* 已断开 */ } }, (f + 0.15) * 1000);
  }
  function setAmbienceWeather(weather) {
    amb.weather = normalizeWeather(weather, amb.stage);
    const target = weatherGainTarget({ type: amb.weather, ambVol: 1, inFight: true });
    amb.eventScale = target.eventIntervalScale; // 暴雨时环境事件降频
    if (amb.rainGain && ctx) {
      amb.rainGain.gain.setTargetAtTime(0, now(), offline ? 0.01 : 0.4); // 雨声只用game层一套, 防双套叠加过响
    }
    return amb.weather;
  }
  // ---- Boss -------------------------------------------------------------
  const bossOpts = (pos, extra = {}, kind = 'attack') => ({ bus: kind === 'voice' ? 'bossVoice' : 'bossAttack',
    pos: pos || null, priority: 8, echo: 0.35, ...extra });
  function bossBreath(stage, pos) {
    const st = clampStage(stage), v = BOSS_VOICES[st - 1]; const o = bossOpts(pos, { priority: 6, echo: 0.3 }, 'voice');
    // 通用气息层：带通噪声扫频 + 低沉共振（非真人声）
    nz({ dur: v.breathDur, type: 'bandpass', freq: v.breathFreq * 0.7,
      freqEnd: v.breathFreq * 1.25, q: 1.1, vol: 0.21, sustain: true, attack: 0.3, ...o });
    tn(v.baseFreq, v.baseFreq * 0.92, v.breathDur, 'triangle', 0.1, { ...o, harmonic: 1.15, sustain: true, attack: 0.3 });
    if (st === 1) { // 腊肉喘息：湿润低喘 + 肉钩轻碰
      nz({ dur: 0.5, type: 'lowpass', freq: 620, vol: 0.12, ...o, delay: 0.25 });
      metalClang(720, 0.05, { ...o, delay: v.breathDur * 0.8 });
    } else if (st === 2) { // 咳嗽/吸烟/液体晃动
      for (let i = 0; i < 2; i++) {
        nz({ dur: 0.13, type: 'bandpass', freq: 1250, q: 1.2, vol: 0.2, ...o, delay: 0.18 + i * 0.24 });
      }
      tn(420, 260, 0.4, 'sine', 0.07, { ...o, delay: 0.55 }); // 咖啡液体晃
      nz({ dur: 0.6, type: 'bandpass', freq: 2600, q: 0.8, vol: 0.05,
        sustain: true, attack: 0.2, ...o, delay: 0.5 }); // 吸烟气声
    } else if (st === 3) { // 蛙鼓气：喉囊脉冲
      for (let i = 0; i < 3; i++) {
        tn(168, 118, 0.3, 'sawtooth', 0.13, { ...o, delay: i * 0.38, lowpass: 640, harmonic: 0.5 });
      }
    } else if (st === 4) { // 虎低吼：锯齿低鸣 + 气息
      tn(72, 60, 1.0, 'sawtooth', 0.16, { ...o, lowpass: 480, harmonic: 0.7, sustain: true, attack: 0.22 });
    } else if (st === 5) { // 熊深喘：更慢更沉
      nz({ dur: 1.2, type: 'lowpass', freq: 520, freqEnd: 340, vol: 0.18, sustain: true, attack: 0.45, ...o });
    } else if (st === 6) { // 衣物摩擦 + 格斗呼吸
      nz({ dur: 0.45, type: 'highpass', freq: 1800, vol: 0.09, ...o, delay: 0.1 });
      nz({ dur: 0.3, type: 'bandpass', freq: 980, q: 1, vol: 0.15, ...o, delay: 0.42 });
      nz({ dur: 0.26, type: 'bandpass', freq: 860, q: 1, vol: 0.13, ...o, delay: 0.68 });
    } else { // 沙皇冷酷低语：气声噪声 + 共振峰扫动 + 金属轻碰（无真人声）
      for (let i = 0; i < 3; i++) {
        nz({ dur: 0.32, type: 'bandpass', freq: v.formant[i % 3] * 1.6, freqEnd: v.formant[(i + 1) % 3] * 1.4, q: 4.5, vol: 0.11,
          sustain: true, attack: 0.08, ...o, delay: i * 0.36 });
      }
      metalClang(540, 0.045, { ...o, delay: 0.9 });
    }
  }
  function bossStep(stage, pos, dist) {
    const st = clampStage(stage), v = BOSS_VOICES[st - 1]; const g = distGain(pos, dist);
    const o = bossOpts(pos, { priority: 7, echo: 0.3 });
    tn(v.stepFreq + 34, v.stepFreq * 0.72, 0.34, 'triangle', 0.62 * v.stepGain * g,
      { ...o, harmonic: 1.25 }); // 中频谐波保证手机可听
    nz({ dur: 0.22, type: 'lowpass', freq: v.noiseFreq, freqEnd: 240, vol: 0.42 * g, ...o });
    nz({ dur: 0.16, type: 'bandpass', freq: 620, freqEnd: 340, q: 1.1, vol: 0.44 * g, ...o }); // 地面碾压中频, 手机扬声器可听
    if (st === 3) nz({ dur: 0.3, type: 'bandpass', freq: 700, q: 0.8, vol: 0.14 * g, ...o }); // 水花
    if (st === 7) metalClang(430, 0.1 * g, o); // 钢铁脚步
    if (st === 4) nz({ dur: 0.12, type: 'highpass', freq: 2200, vol: 0.08 * g, ...o }); // 爪尖
  }
  // 前摇提示声：短促材质声，与命中声分离（释放瞬间本身不由本模块发声）。
  function bossWindup(stage, idx = 0, pos) {
    const st = clampStage(stage), v = BOSS_VOICES[st - 1]; const o = bossOpts(pos, { priority: 8, echo: 0.25 });
    const mult = 1 + clamp(idx, 0, 3) * 0.14; nz({ dur: 0.22, type: 'bandpass', freq: v.windupFreq * 0.6 * mult,
      freqEnd: v.windupFreq * 1.5 * mult, q: 2.2, vol: 0.2, sustain: true, attack: 0.06, ...o });
    tn(v.baseFreq * 2.4 * mult, v.baseFreq * 3.4 * mult, 0.2, 'triangle', 0.1, o);
    if (st === 1 || st === 6 || st === 7) metalClang(v.windupFreq * 0.7, 0.07, o);
    if (st === 2) nz({ dur: 0.18, type: 'bandpass', freq: 2400, q: 1, vol: 0.1, ...o });
    if (st === 3) tn(320, 520, 0.18, 'sine', 0.1, o); // 鼓气蓄力
  }
  function heavyImpact(freq, vol, o, dur = 0.55) {
    tn(freq + 46, freq * 0.62, dur, 'triangle', vol, { ...o, harmonic: 1.15 });
    nz({ dur: dur * 0.8, type: 'lowpass', freq: 900, freqEnd: 200, vol: vol * 0.75, ...o });
    nz({ dur: 0.07, type: 'bandpass', freq: 1500, q: 1, vol: vol * 0.4, ...o });
  }
  // 28 招近战命中声：配方表驱动，kind 分发合成，每招参数组合不同。
  // hit=false 时只给极轻的挥空风声（集成层也可在未命中时不调用）。
  function bossMelee(stage, idx = 0, pos, hit = true) {
    const st = clampStage(stage), i = clamp(Math.round(idx) || 0, 0, 3);
    const [kind, freq, dur, vol, hits] = MELEE_RECIPES[(st - 1) * 4 + i]; const o = bossOpts(pos, { priority: 9, echo: 0.4 });
    if (hit === false) {
      nz({ dur: 0.28, type: 'bandpass', freq: freq * 1.4, freqEnd: freq * 0.7,
        q: 1.6, vol: 0.16, sustain: true, attack: 0.07, ...o, priority: 6 });
      return MELEE_SOUND_NAMES[st - 1][i];
    }
    // 招式签名音高层，保证同 kind 不同招也可辨
    tn(freq * 2.02, freq * 1.02, Math.min(dur, 0.3), 'triangle', vol * 0.22, o);
    switch (kind) {
      case 'sweep': case 'tail': nz({ dur, type: 'bandpass', freq: freq * 1.7, freqEnd: freq * 0.55,
          q: 1.8, vol: vol * 0.85, sustain: true, attack: 0.05, ...o });
        if (kind === 'sweep') metalClang(660, 0.12, { ...o, delay: dur * 0.55 });
        heavyImpact(88, vol * 0.55, { ...o, delay: dur * 0.5 }, 0.35);
        break;
      case 'slam': heavyImpact(freq, vol, o, dur); // 肉山砸击: 单发肉感重砸
        nz({ dur: dur * 0.7, type: 'bandpass', freq: 640, freqEnd: 240, q: 0.8, vol: vol * 0.55, sustain: true, attack: 0.08, ...o });
        debrisClicks(4, vol * 0.3, { ...o }, dur * 0.7); break;
      case 'quake': heavyImpact(freq, vol, o, dur); // 双掌震地: 双掌先后两记
        heavyImpact(freq * 0.86, vol * 0.85, { ...o, delay: 0.16 }, dur);
        debrisClicks(5, vol * 0.35, { ...o }, dur * 0.9); break;
      case 'stomp': heavyImpact(freq, vol, o, dur); // 踏地震慑: 踏地+地面回响
        tn(freq * 1.6, freq * 0.9, dur * 1.2, 'sine', vol * 0.4, { ...o, delay: 0.1, echo: 0.6 });
        debrisClicks(4, vol * 0.32, { ...o }, dur * 0.8); break;
      case 'ultimate': heavyImpact(freq, vol, o, dur); // 终极震地拳: 三段递进+冰裂
        heavyImpact(freq * 0.8, vol * 0.8, { ...o, delay: 0.2 }, dur);
        heavyImpact(freq * 0.62, vol * 0.65, { ...o, delay: 0.42 }, dur * 1.1);
        debrisClicks(6, vol * 0.4, { ...o }, dur);
        nz({ dur: 0.5, type: 'highpass', freq: 3800, freqEnd: 1600, vol: vol * 0.35, ...o, delay: 0.08 }); break;
      case 'crush': heavyImpact(freq, vol, o, dur); // 扑压/碾压: 持续碾压摩擦
        nz({ dur, type: 'lowpass', freq: 560, freqEnd: 180, vol: vol * 0.5, sustain: true, attack: 0.12, ...o });
        nz({ dur: dur * 0.8, type: 'bandpass', freq: 420, freqEnd: 200, q: 1.2, vol: vol * 0.4, sustain: true, attack: 0.2, ...o, delay: 0.12 });
        debrisClicks(4, vol * 0.3, { ...o }, dur * 0.8); break;
      case 'charge': case 'pounce': case 'shoulder': nz({ dur: dur * 0.7, type: 'lowpass', freq: 500, freqEnd: 1400,
          vol: vol * 0.55, sustain: true, attack: 0.18, ...o });
        heavyImpact(kind === 'pounce' ? 96 : 84, vol, { ...o, delay: dur * 0.55 }, 0.45);
        if (kind === 'pounce') nz({ dur: 0.3, type: 'bandpass', freq: 2400,
          freqEnd: 900, q: 2, vol: 0.22, ...o, delay: dur * 0.4 });
        break;
      case 'multi': case 'combo': for (let h = 0; h < hits; h++) {
          // 连打每记轻量两层(原 heavyImpact 三层+噪声=每招 17 声部挤爆池)
          tn(freq * (1 - h * 0.06) + 40, freq * 0.6, 0.34, 'triangle',
            vol * (0.8 + h * 0.12), { ...o, delay: h * 0.19, harmonic: 1.15 });
          nz({ dur: 0.2, type: 'bandpass', freq: 900 + h * 220, freqEnd: 320, q: 1.0,
            vol: vol * 0.55, ...o, delay: h * 0.19 });
        }
        break;
      case 'liquid': nz({ dur, type: 'bandpass', freq: 1050, freqEnd: 480, q: 0.7,
          vol: vol * 0.95, sustain: true, attack: 0.04, ...o });
        for (let dI = 0; dI < 4; dI++) {
          tn(900 - dI * 130, 420, 0.14, 'sine', 0.09, { ...o, delay: 0.12 + dI * 0.1 });
        }
        nz({ dur: 0.5, type: 'highpass', freq: 3600, vol: 0.12, ...o, delay: 0.18 }); // 烫
        break;
      case 'sizzle': nz({ dur, type: 'highpass', freq: 4200, vol: vol * 0.9, sustain: true, attack: 0.03, ...o });
        debrisClicks(8, 0.12, { ...o }, dur * 0.9); // 碎屑同走 bossAttack 子总线, 攻击滑杆归零不残留
        tn(2400, 1500, 0.3, 'sine', 0.06, o); break;
      case 'tongue': tn(1500, 2600, 0.14, 'sine', 0.16, o); nz({ dur: 0.3, type: 'bandpass', freq: 1800, freqEnd: 700, q: 2.4,
          vol: vol * 0.8, ...o, delay: 0.1 });
        nz({ dur: 0.16, type: 'lowpass', freq: 800, vol: vol * 0.6, ...o, delay: 0.3 }); // 粘液拍击
        break;
      case 'kick': case 'slap': case 'punch': case 'elbow':
        nz({ dur: 0.2, type: 'bandpass', freq: freq * 6, q: 1.2, vol: vol * 1.0, ...o });
        heavyImpact(freq * 0.72, vol, o, dur); if (kind === 'slap') nz({ dur: 0.28, type: 'bandpass', freq: 900,
          q: 0.8, vol: vol * 0.5, ...o, delay: 0.05 });
        break;
      case 'grind': nz({ dur, type: 'bandpass', freq: 480, freqEnd: 260, q: 1.4,
          vol: vol * 0.85, sustain: true, attack: 0.1, ...o });
        tn(freq * 0.5, freq * 0.36, dur, 'triangle', vol * 0.7, { ...o, harmonic: 1.2, sustain: true, attack: 0.1 });
        debrisClicks(4, vol * 0.3, { ...o }, dur);
        break;
      case 'claw': for (let h = 0; h < hits; h++) {
          nz({ dur: 0.24, type: 'bandpass', freq: freq, freqEnd: freq * 0.42, q: 3.2, vol: vol * 0.9, ...o, delay: h * 0.13 });
        }
        heavyImpact(92, vol * 0.6, { ...o, delay: 0.3 }, 0.35);
        break;
      case 'choke': case 'grapple': for (let h = 0; h < hits; h++) {
          nz({ dur: 0.22, type: 'bandpass', freq: 720 - h * 90, q: 2.6,
            vol: vol * 0.75, sustain: true, attack: 0.05, ...o, delay: h * 0.24 });
          tn(240 - h * 26, 180, 0.2, 'sawtooth', vol * 0.3, { ...o, delay: h * 0.24, lowpass: 800 });
        }
        heavyImpact(80, vol * 0.7, { ...o, delay: dur * 0.72 }, 0.4);
        break;
      case 'throw': nz({ dur: 0.4, type: 'bandpass', freq: 600, freqEnd: 1500, q: 1.4,
          vol: vol * 0.55, sustain: true, attack: 0.12, ...o });
        heavyImpact(freq * 0.7, vol, { ...o, delay: 0.38 }, 0.55);
        debrisClicks(3, vol * 0.3, { ...o, delay: 0.4 }, 0.4);
        break;
      case 'scepter': case 'iron': metalClang(freq * 1.9, vol * 0.55, o); heavyImpact(freq * 0.42, vol, o, dur); break;
      default: heavyImpact(freq, vol, o, dur);
    }
    return MELEE_SOUND_NAMES[st - 1][i];
  }
  function bossHit(stage, pos) { // 命中玩家/地面的重击
    const v = BOSS_VOICES[clampStage(stage) - 1];
    heavyImpact(v.stepFreq + 18, 0.95, bossOpts(pos, { priority: 8, echo: 0.45 }), 0.6);
  }
  function bossHurt(stage, pos) {
    const v = BOSS_VOICES[clampStage(stage) - 1]; const o = bossOpts(pos, { priority: 7 }, 'voice');
    tn(v.baseFreq * 1.5, v.baseFreq * 0.95, 0.32, 'sawtooth', 0.42, { ...o, lowpass: 1100, harmonic: 0.95 });
    nz({ dur: 0.24, type: 'bandpass', freq: v.noiseFreq, q: 1.1, vol: 0.34, ...o });
  }
  function bossRoar(stage, kind = 'entrance', pos) {
    const st = clampStage(stage), v = BOSS_VOICES[st - 1]; const o = bossOpts(pos, { priority: 9, echo: 0.55 }, 'voice');
    const conf = {
      entrance: { dur: 1.5, vol: 0.95, end: 0.82 }, phase2: { dur: 1.2, vol: 1.0, end: 1.18 },
      weak: { dur: 0.8, vol: 0.6, end: 0.7 }, death: { dur: 2.0, vol: 1.0, end: 0.45 }, enrage: { dur: 1.4, vol: 1.05, end: 1.25 },
    }[kind] || { dur: 1.2, vol: 0.5, end: 0.85 };
    // 锯齿基频 + 共振峰带通噪声 + 中频谐波，材质各异
    tn(v.roarFreq, v.roarFreq * conf.end, conf.dur, 'sawtooth', conf.vol,
      { ...o, lowpass: 760, harmonic: v.harmonicGain + 0.35, sustain: true, attack: 0.16 });
    for (const f of v.formant) {
      nz({ dur: conf.dur * 0.92, type: 'bandpass', freq: f, q: 3.2, vol: conf.vol * 0.58, sustain: true, attack: 0.18, ...o });
    }
    tn(v.roarFreq * 3, v.roarFreq * 3 * conf.end, conf.dur * 0.85, 'triangle', conf.vol * 0.32,
      { ...o, harmonic: 0.5, sustain: true, attack: 0.16 }); // 中频吼芯, 手机扬声器可听
    if (st === 3) tn(150, 96, conf.dur * 0.8, 'sawtooth', 0.22, { ...o, lowpass: 560 });
    if (st === 7) metalClang(392, 0.1, { ...o, delay: conf.dur * 0.5 });
    if (kind === 'death') {
      heavyImpact(64, 0.95, { ...o, delay: conf.dur * 0.72 }, 0.8);
      debrisClicks(5, 0.3, { ...o, delay: conf.dur * 0.75 }, 0.8);
    }
  }
  function bossEnrage(stage, pos) {
    bossRoar(stage, 'enrage', pos); const v = BOSS_VOICES[clampStage(stage) - 1];
    tn(v.baseFreq * 2, v.baseFreq * 4.2, 0.7, 'triangle', 0.16, bossOpts(pos, { priority: 8, echo: 0.4 }, 'voice'));
  }
  function bossDeath(stage, pos) { bossRoar(stage, 'death', pos); }
  function bossCharge(stage, pos) {
    const v = BOSS_VOICES[clampStage(stage) - 1]; const o = bossOpts(pos, { priority: 8, echo: 0.35 });
    nz({ dur: 0.75, type: 'lowpass', freq: 420, freqEnd: 1600, vol: 0.42, sustain: true, attack: 0.3, ...o });
    tn(v.baseFreq * 1.3, v.baseFreq * 1.9, 0.65, 'sawtooth', 0.24,
      { ...o, lowpass: 700, harmonic: 0.6, sustain: true, attack: 0.2 });
    for (let i = 0; i < 3; i++) { // 冲锋脚步渐密
      tn(v.stepFreq + 30, v.stepFreq * 0.75, 0.26, 'triangle', 0.34, { ...o, delay: i * 0.24, harmonic: 1.0 });
    }
  }
  // ---- 枪械 -------------------------------------------------------------
  const GUN_NAMES = ['rifle', 'shotgun', 'sniper', 'laser', 'freeze'];
  function gunIndex(w) {
    if (typeof w === 'string') {
      const map = { rifle: 0, shotgun: 1, sniper: 2, laser: 3, freeze: 4, '步枪': 0, '霰弹': 1, '狙击': 2, '激光': 3, '冷冻': 4 };
      return map[w] ?? 0;
    }
    return clamp(Math.round(Number(w) || 0), 0, 4);
  }
  function mechClick(vol, delay, o = {}, freq = 2600) {
    // 单声部机械咔哒(原噪声+音调双声部, 连发时每枪多占 3 声部挤掉 Boss 声)
    nz({ dur: 0.05, type: 'bandpass', freq, q: 1.6, vol: vol * 1.5, delay,
      priority: o.priority ?? 5, echo: 0.1, ...o });
  }
  // 五枪独立合成；attachment 应用 MUZZLE_ATTACHMENTS，返回 {flashScale} 调枪口火焰。
  function gun(w, opts2 = {}) {
    const i = gunIndex(w);
    const attName = MUZZLE_ATTACHMENTS[opts2.attachment] ? opts2.attachment : 'none'; const att = MUZZLE_ATTACHMENTS[attName];
    const echo = (opts2.indoor ? 0.5 : 0.2) * att.echo;
    const o = { bus: 'sfx', pos: opts2.pos || null, priority: 8, echo,
      refDistance: opts2.refDistance, rolloffFactor: opts2.rolloffFactor };
    const ob = { ...o, priority: 7 }; // 枪身/低频层低于爆裂层与 Boss 关键声
    const cap = (f) => Math.min(f, att.lowpass); const crackType = att.lowpass < 2000 ? 'lowpass' : 'highpass';
    const crackFreq = att.lowpass < 2000 ? att.lowpass : 1300;
    if (i === 0) { // AK: sharp crack + metallic bolt clack, short and dry
      nz({ dur: 0.10, type: crackType, freq: crackFreq, vol: 0.92 * att.gain, ...o });
      nz({ dur: 0.16, type: 'bandpass', freq: cap(2100), freqEnd: cap(900), q: 1.4, vol: 0.55 * att.gain, ...ob });
      nz({ dur: 0.18, type: 'lowpass', freq: cap(950), freqEnd: cap(320), vol: 0.62 * att.gain, ...ob });
      tn(190, 82, 0.12, 'triangle', 0.44 * att.gain, { ...ob, harmonic: 0.9 });
      mechClick(0.30 * att.mechGain, 0.07, o, 2100);
    } else if (i === 1) { // 霰弹: deep boom + 中频胸腔重击(手机频段占比原仅 0.056, 闷) + pump
      nz({ dur: 0.62, type: 'lowpass', freq: cap(680), freqEnd: cap(150), vol: 0.5 * att.gain, ...ob, echo: echo + 0.15 });
      nz({ dur: 0.14, type: crackType, freq: crackFreq, vol: 1.0 * att.gain, ...o });
      nz({ dur: 0.3, type: 'bandpass', freq: cap(560), freqEnd: cap(300), q: 0.9, vol: 1.15 * att.gain, ...ob });
      nz({ dur: 0.2, type: 'bandpass', freq: cap(1150), freqEnd: cap(650), q: 1.1, vol: 0.72 * att.gain, ...ob });
      tn(104, 40, 0.55, 'triangle', 0.28 * att.gain, { ...ob, harmonic: 1.15 });
      mechClick(0.2 * att.mechGain, 0.3, o, 1700); mechClick(0.24 * att.mechGain, 0.44, o, 1400);
    } else if (i === 2) { // 狙击: cannon crack + 中频爆鸣(手机频段原仅 0.018) + long echo tail + bolt
      nz({ dur: 0.20, type: crackType, freq: crackFreq, vol: 1.1 * att.gain, ...o, echo: echo + 0.45 });
      nz({ dur: 0.42, type: 'bandpass', freq: cap(820), freqEnd: cap(380), q: 0.9, vol: 1.2 * att.gain, ...ob, echo: echo + 0.4 });
      nz({ dur: 1.15, type: 'lowpass', freq: cap(500), freqEnd: cap(120), vol: 0.42 * att.gain, ...ob, echo: echo + 0.55 });
      tn(88, 34, 0.95, 'triangle', 0.28 * att.gain, { ...ob, harmonic: 1.25, echo: echo + 0.45 });
      mechClick(0.26 * att.mechGain, 0.55, o, 2100); mechClick(0.30 * att.mechGain, 0.78, o, 1500);
    } else if (i === 3) { // 激光: descending electric zap, no powder body
      tn(3300, 240, 0.34, 'sawtooth', 0.56 * att.gain, { ...o, lowpass: cap(7000), harmonic: 0.4 });
      tn(4300, 520, 0.24, 'square', 0.25 * att.gain, { ...o, lowpass: cap(8000) });
      tn(880, 1760, 0.16, 'sine', 0.19 * att.gain, { ...o, delay: 0.02 });
      nz({ dur: 0.2, type: 'highpass', freq: cap(3400), vol: 0.27 * att.gain, ...o });
      tn(120, 70, 0.2, 'triangle', 0.24 * att.gain, { ...o, harmonic: 1.0 });
    } else { // 冷冻：冰晶
      nz({ dur: 0.52, type: 'bandpass', freq: cap(3300), freqEnd: cap(1150),
        q: 1.1, vol: 0.42 * att.gain, sustain: true, attack: 0.05, ...o });
      [1568, 2093, 2637, 3520].forEach((f, k) => {
        tn(f, f * 0.92, 0.40, 'sine', 0.15 * att.gain, { ...o, delay: k * 0.06 }); });
      nz({ dur: 0.30, type: 'highpass', freq: cap(5200), vol: 0.22 * att.gain, ...o, delay: 0.05 }); // ice shatter
      debrisClicks(3, 0.14 * att.gain, { ...o, priority: 6 }, 0.4);
      tn(140, 82, 0.3, 'triangle', 0.2 * att.gain, { ...o, harmonic: 0.9 });
    }
    // 机械层：消音时相对突出（mechGain），制退器时被爆鸣盖住
    mechClick(0.16 * att.mechGain, 0.025, o, 2800);
    return { flashScale: att.flash, attachment: attName, weapon: GUN_NAMES[i] };
  }
  // 换弹分阶段机械声，与动画同步调用：start/magOut/magIn/bolt/pump/shell/charge/end
  function gunReload(w, phase = 'start', pos = null) {
    const i = gunIndex(w); const o = { bus: 'sfx', priority: 7, echo: 0.12, pos: pos || null,
      refDistance: 6, rolloffFactor: 1 };
    const pitch = [1, 0.82, 0.9, 1.35, 1.2][i];
    switch (phase) {
      case 'magOut': mechClick(0.34, 0, o, 1900 * pitch);
        nz({ dur: 0.16, type: 'bandpass', freq: 1100 * pitch, q: 2, vol: 0.22, ...o, delay: 0.05 });
        break;
      case 'magIn': nz({ dur: 0.12, type: 'bandpass', freq: 800 * pitch, q: 1.6, vol: 0.2, ...o });
        mechClick(0.3, 0.13, o, 1500 * pitch); break;
      case 'bolt': mechClick(0.26, 0, o, 2200 * pitch);
        nz({ dur: 0.14, type: 'bandpass', freq: 1600 * pitch, q: 2.4, vol: 0.13, ...o, delay: 0.06 });
        mechClick(0.32, 0.22, o, 1700 * pitch); break;
      case 'pump': nz({ dur: 0.13, type: 'bandpass', freq: 950, q: 1.8, vol: 0.22, ...o });
        mechClick(0.3, 0.16, o, 1350); break;
      case 'shell': mechClick(0.3, 0, o, 2400);
        nz({ dur: 0.1, type: 'bandpass', freq: 1250, q: 2, vol: 0.22, ...o, delay: 0.07 });
        break;
      case 'charge': // 激光/冷冻充能
        tn(i === 3 ? 420 : 660, i === 3 ? 1680 : 1320, 0.42, i === 3 ? 'sawtooth' : 'sine',
          0.16, { ...o, lowpass: 4200, sustain: true, attack: 0.08 });
        break;
      case 'end': mechClick(0.28, 0, o, 2000 * pitch);
        tn(520 * pitch, 780 * pitch, 0.09, 'triangle', 0.1, { ...o, delay: 0.04 });
        break;
      default: // start
        mechClick(0.22, 0, o, 2100 * pitch);
        nz({ dur: 0.1, type: 'bandpass', freq: 1000 * pitch, q: 2, vol: 0.12, ...o, delay: 0.06 });
    }
  }
  function gunEmpty(w) {
    const pitch = [1, 0.85, 0.92, 1.3, 1.15][gunIndex(w)];
    mechClick(0.55, 0, { bus: 'sfx', priority: 7, echo: 0.08 }, 3200 * pitch);
    tn(980 * pitch, 760 * pitch, 0.06, 'square', 0.07, { lowpass: 2600, priority: 7 });
  }
  function shellLand(w, pos) {
    const i = gunIndex(w); const o = { bus: 'sfx', pos: pos || null, priority: 4, echo: 0.2 };
    if (i === 3 || i === 4) { // 能量碎片
      tn(i === 3 ? 2340 : 2870, i === 3 ? 1560 : 1980, 0.22, 'sine', 0.17, o); debrisClicks(3, 0.11, o, 0.25);
    } else { // 弹壳金属叮 + 一次弹跳咔哒(原两次全泛音列=10 声部/壳)
      metalClang(2100 + rng() * 500, 0.09, o);
      mechClick(0.1, 0.16, { ...o, priority: 4 }, 2900);
    }
  }
  function weaponSwitch(w) {
    const pitch = [1, 0.85, 0.92, 1.3, 1.15][gunIndex(w)]; nz({ dur: 0.14, type: 'bandpass', freq: 900 * pitch, q: 1.6, vol: 0.16,
      priority: 7, echo: 0.1 });
    mechClick(0.36, 0.12, { priority: 7 }, 1900 * pitch);
    mechClick(0.28, 0.24, { priority: 7 }, 2300 * pitch);
  }
  // ---- 战斗 -------------------------------------------------------------
  function materialHit(mat, pos, dist) {
    const m = String(mat || 'concrete').toLowerCase(); const g = distGain(pos, dist) * 3.0; // 材质命中短促，提高峰值可听
    const o = { bus: 'sfx', pos: pos || null, priority: 6, echo: 0.28 };
    if (m.includes('metal') || m.includes('steel') || m.includes('金属')) {
      metalClang(880 + rng() * 500, 0.26 * g, o);
    } else if (m.includes('wood') || m.includes('木')) {
      tn(240, 130, 0.16, 'triangle', 0.3 * g, { ...o, harmonic: 0.7 });
      nz({ dur: 0.12, type: 'bandpass', freq: 1050, q: 1.6, vol: 0.24 * g, ...o });
      debrisClicks(3, 0.1 * g, o, 0.2);
    } else if (m.includes('glass') || m.includes('玻璃')) {
      nz({ dur: 0.22, type: 'highpass', freq: 4200, vol: 0.3 * g, ...o });
      debrisClicks(7, 0.14 * g, o, 0.45); tn(3200, 2100, 0.18, 'sine', 0.09 * g, o);
    } else if (m.includes('water') || m.includes('水')) {
      nz({ dur: 0.4, type: 'bandpass', freq: 950, freqEnd: 480, q: 0.7, vol: 0.32 * g, sustain: true, attack: 0.03, ...o });
      tn(620, 340, 0.22, 'sine', 0.12 * g, o);
    } else if (m.includes('mud') || m.includes('泥')) {
      nz({ dur: 0.24, type: 'lowpass', freq: 620, freqEnd: 260, vol: 0.3 * g, ...o });
      nz({ dur: 0.16, type: 'bandpass', freq: 780, freqEnd: 420, q: 1.0, vol: 0.22 * g, ...o }); // 湿泥拍击中频
      tn(150, 84, 0.18, 'triangle', 0.2 * g, { ...o, harmonic: 0.8 });
    } else if (m.includes('brick') || m.includes('砖')) {
      tn(320, 170, 0.15, 'triangle', 0.28 * g, { ...o, harmonic: 0.6 });
      nz({ dur: 0.16, type: 'bandpass', freq: 1400, q: 1.2, vol: 0.26 * g, ...o });
      debrisClicks(4, 0.1 * g, o, 0.3);
    } else if (m.includes('snow') || m.includes('雪')) { // 雪: 闷扑+雪粒沙沙, 无硬质脆响
      nz({ dur: 0.26, type: 'lowpass', freq: 480, freqEnd: 200, vol: 0.34 * g, sustain: true, attack: 0.02, ...o });
      nz({ dur: 0.2, type: 'bandpass', freq: 2600, freqEnd: 1500, q: 0.7, vol: 0.13 * g, ...o });
    } else if (m.includes('ice') || m.includes('冰')) { // 冰: 高频脆裂+冰面震鸣
      nz({ dur: 0.16, type: 'highpass', freq: 3400, vol: 0.3 * g, ...o });
      tn(1900, 1250, 0.3, 'sine', 0.14 * g, o); debrisClicks(4, 0.1 * g, o, 0.3);
    } else if (m.includes('grass') || m.includes('草')) { // 草地: 柔和叶簌
      nz({ dur: 0.24, type: 'bandpass', freq: 2100, freqEnd: 1100, q: 0.6, vol: 0.26 * g, sustain: true, attack: 0.03, ...o });
      nz({ dur: 0.14, type: 'lowpass', freq: 520, vol: 0.18 * g, ...o });
    } else if (m.includes('scorch') || m.includes('焦')) { // 焦土: 干裂脆响+灰烬沙沙
      nz({ dur: 0.14, type: 'bandpass', freq: 2200, freqEnd: 900, q: 1.3, vol: 0.38 * g, ...o });
      debrisClicks(5, 0.11 * g, o, 0.35);
      tn(260, 140, 0.14, 'triangle', 0.18 * g, { ...o, harmonic: 0.6 });
    } else if (m.includes('honey') || m.includes('蜜')) { // 蜜: 黏稠泼溅低中频
      nz({ dur: 0.34, type: 'bandpass', freq: 620, freqEnd: 300, q: 0.8, vol: 0.36 * g, sustain: true, attack: 0.03, ...o });
      tn(340, 170, 0.24, 'sine', 0.16 * g, o);
    } else { // concrete 及兜底
      nz({ dur: 0.18, type: 'bandpass', freq: 1250, freqEnd: 620, q: 0.9, vol: 0.34 * g, ...o });
      tn(210, 110, 0.16, 'triangle', 0.26 * g, { ...o, harmonic: 0.8 });
      debrisClicks(4, 0.1 * g, o, 0.35);
    }
  }
  function explosion(pos, scale = 1) {
    const s = clamp(scale, 0.3, 2.5); const o = { bus: 'sfx', pos: pos || null, priority: 10, echo: 0.6 };
    nz({ dur: 0.25, type: 'highpass', freq: 1800, vol: 0.5 * s, ...o });
    nz({ dur: 1.15 * s, type: 'lowpass', freq: 1100, freqEnd: 130, vol: 0.92 * s, sustain: true, attack: 0.012, ...o });
    tn(112, 36, 0.95 * s, 'triangle', 0.72 * s, { ...o, harmonic: 1.25 });
    debrisClicks(5, 0.28 * s, { ...o, delay: 0.25 }, 0.9);
  }
  function debris(pos) {
    const o = { bus: 'sfx', pos: pos || null, priority: 4, echo: 0.3 };
    debrisClicks(8, 0.16, o, 0.8); nz({ dur: 0.5, type: 'lowpass', freq: 700, freqEnd: 300, vol: 0.14,
      sustain: true, attack: 0.08, ...o });
  }
  function groundSlam(pos, scale = 1, kind = 'slam') {
    const s = clamp(scale, 0.3, 2.5); const o = { bus: 'bossAttack', pos: pos || null, priority: 9, echo: 0.5 };
    heavyImpact(kind === 'quake' ? 58 : 74, 0.92 * s, o, 0.75 * s); debrisClicks(5, 0.28 * s, { ...o }, 0.7);
    if (kind === 'ice') tn(1750, 1180, 0.4, 'sine', 0.1 * s, o); if (kind === 'metal') metalClang(460, 0.16 * s, o);
  }
  function playerHurt() {
    const o = { bus: 'sfx', priority: 9, echo: 0.1 };
    tn(190, 96, 0.24, 'triangle', 0.42, { ...o, harmonic: 0.9 });
    nz({ dur: 0.18, type: 'bandpass', freq: 780, q: 1, vol: 0.3, ...o });
  }
  function playerDeath() {
    const o = { bus: 'sfx', priority: 10, echo: 0.45 };
    tn(320, 62, 1.3, 'triangle', 0.4, { ...o, harmonic: 0.8, sustain: true, attack: 0.05 });
    nz({ dur: 1.0, type: 'lowpass', freq: 900, freqEnd: 200, vol: 0.3, sustain: true, attack: 0.1, ...o });
    heavyImpact(70, 0.6, { ...o, bus: 'sfx', delay: 0.55 }, 0.6);
  }
  function playerStep(mat, vol = 0.16, pos = null) {
    const m = String(mat || 'concrete').toLowerCase();
    const o = { bus: 'sfx', priority: 4, echo: 0.08, pos: pos || null,
      refDistance: 5, rolloffFactor: 1, pan: pos ? 0 : (rng() - 0.5) * 0.24 };
    // 材质各异(原雪/冰/草/焦土/蜜全落混凝土配方); 音量抬升: 原峰值 0.029 被音乐/雨声盖住
    const cfg = m.includes('metal') ? [1500, 1.1, 0.1] : m.includes('wood') ? [820, 1.4, 0.11]
      : m.includes('water') ? [620, 0.8, 0.16] : m.includes('mud') ? [480, 0.9, 0.14]
      : m.includes('snow') ? [2400, 0.6, 0.18] : m.includes('ice') ? [2900, 1.8, 0.09]
      : m.includes('grass') ? [1900, 0.6, 0.16] : m.includes('scorch') ? [1650, 1.3, 0.1]
      : m.includes('honey') ? [540, 0.8, 0.17] : [980, 1.1, 0.1];
    nz({ dur: cfg[2], type: 'bandpass', freq: cfg[0], q: cfg[1], vol: vol * 2.1, ...o });
    tn(m.includes('snow') || m.includes('grass') ? 96 : 128, 72, 0.1, 'triangle',
      vol * (m.includes('ice') || m.includes('metal') || m.includes('scorch') ? 0.55 : 1.25),
      { ...o, harmonic: 0.8 });
    if (m.includes('metal')) metalClang(1500, vol * 0.4, o);
    if (m.includes('water') || m.includes('honey')) nz({ dur: 0.18, type: 'bandpass',
      freq: m.includes('honey') ? 700 : 900, q: 0.7, vol: vol * 1.1, ...o });
    if (m.includes('ice')) tn(2300, 1600, 0.12, 'sine', vol * 0.55, o);
  }
  function playerJump() {
    nz({ dur: 0.22, type: 'bandpass', freq: 520, freqEnd: 1050, q: 1.4,
      vol: 0.14, priority: 4, echo: 0.08, sustain: true, attack: 0.05 });
  }
  function playerLand(mat) {
    const o = { bus: 'sfx', priority: 6, echo: 0.14 };
    tn(132, 64, 0.22, 'triangle', 0.4, { ...o, harmonic: 1.0 });
    nz({ dur: 0.16, type: 'lowpass', freq: 760, vol: 0.3, ...o });
    if (mat) materialHit(mat, null, 6);
  }
  // 小怪声走 boss 总线（与 Boss 同属敌方声场，设置里 boss 音量一并控制）
  function minionVoice(stage, kind = 'attack', pos) {
    const st = clampStage(stage), v = BOSS_VOICES[st - 1]; const o = bossOpts(pos, { priority: 6, echo: 0.3 }, 'voice');
    const base = v.baseFreq * 2.1; // 小怪音高约为 Boss 两倍
    if (kind === 'summon') {
      tn(base * 0.8, base * 1.5, 0.4, 'sawtooth', 0.6, { ...o, lowpass: 1300, harmonic: 0.7 });
      nz({ dur: 0.35, type: 'bandpass', freq: v.noiseFreq * 1.4, q: 1.4, vol: 0.42, ...o });
    } else if (kind === 'hurt') {
      tn(base * 1.6, base, 0.2, 'sawtooth', 0.62, { ...o, lowpass: 1500, harmonic: 0.6 });
    } else if (kind === 'death') {
      tn(base * 1.3, base * 0.42, 0.55, 'sawtooth', 0.68, { ...o, lowpass: 1200, harmonic: 0.7 });
      nz({ dur: 0.4, type: 'lowpass', freq: 700, vol: 0.4, ...o, delay: 0.15 });
    } else { // attack
      nz({ dur: 0.22, type: 'bandpass', freq: 1500, freqEnd: 700, q: 1.8, vol: 0.56, ...o });
      tn(base * 1.4, base * 0.9, 0.22, 'sawtooth', 0.6, { ...o, lowpass: 1400, harmonic: 0.6 });
    }
  }
  function minionStep(stage, pos) {
    const v = BOSS_VOICES[clampStage(stage) - 1]; const o = bossOpts(pos, { priority: 4, echo: 0.22 });
    tn(v.stepFreq + 58, v.stepFreq + 20, 0.16, 'triangle', 0.48, { ...o, harmonic: 1.1 });
    nz({ dur: 0.12, type: 'lowpass', freq: v.noiseFreq, vol: 0.28, ...o });
    nz({ dur: 0.1, type: 'bandpass', freq: 700, freqEnd: 420, q: 1.1, vol: 0.3, ...o });
  }
  // ---- 动态音乐 ---------------------------------------------------------
  // lookahead 调度器排 8 分音符步进：pad 和弦 + bass 脉冲 + 打击 + 稀疏 lead。
  // 状态切换靠强度层渐变（intensity 逐拍靠拢目标）+ 总线增益 ramp，不硬切。
  const mus = { stage: 0, state: 'off', timer: null, nextTime: 0, step: 0, intensity: 0, targetIntensity: 0 };
  const MUSIC_INTENSITY = { entrance: 0.35, battle: 0.75, enrage: 1, victory: 0.6, death: 0.3, off: 0 };
  function musicStepDur(profile) {
    let tempo = profile.tempo; if (mus.state === 'enrage') tempo *= 1.07; if (mus.state === 'death') tempo *= 0.7;
    if (mus.state === 'victory') tempo *= 0.95; return 60 / tempo / 2;
  }
  function scheduleMusicStep(step, time) {
    const profile = MUSIC_PROFILES[mus.stage - 1]; if (!profile) return;
    mus.intensity += (mus.targetIntensity - mus.intensity) * 0.09; const inten = mus.intensity; if (inten < 0.02) return;
    const delay = Math.max(0, time - now()); const stepDur = musicStepDur(profile);
    const bar = Math.floor(step / 16), inBar = step % 16;
    const scale = mus.state === 'victory' ? [0, 2, 4, 5, 7, 9, 11] : profile.scale;
    const prog = mus.state === 'death' ? [0, 5, 3, 0] : profile.progression; const degree = prog[bar % prog.length];
    const rootHz = profile.root * (mus.state === 'death' ? 0.5 : 1); const noteHz = (deg, oct = 0) => rootHz
      * Math.pow(2, (degreeSemitone(scale, deg) + oct * 12) / 12); const o = { bus: 'music', priority: 3, echo: 0.32, delay }; const oPad = { ...o, priority: 2 };
    if (inBar === 0) { // pad 和弦：每小节一次，长释放
      for (const d of [degree, degree + 2, degree + 4]) {
        tn(noteHz(d, 1), noteHz(d, 1), stepDur * 16 * 1.05, profile.wave,
          0.045 + 0.05 * inten, { ...oPad, lowpass: 2400, sustain: true, attack: stepDur * 3, release: stepDur * 5 });
      }
    }
    const bassSteps = mus.state === 'enrage' ? [0, 2, 4, 6, 8, 10, 12, 14] : inten > 0.5 ? [0, 3, 6, 8, 11, 14] : [0, 8];
    if (bassSteps.includes(inBar)) {
      tn(noteHz(degree, 0), noteHz(degree, 0) * 0.99, stepDur * 0.92, profile.bassWave, 0.1 + 0.13 * inten,
        { ...o, lowpass: 900, harmonic: 0.7 });
    }
    if ((mus.state === 'battle' || mus.state === 'enrage') && inten > 0.45) {
      if (inBar === 0 || inBar === 8 || (mus.state === 'enrage' && (inBar === 6 || inBar === 14))) {
        tn(126, 46, 0.18, 'triangle', 0.3 * inten, { ...o, harmonic: 1.0 }); // kick
      }
      if (inBar === 4 || inBar === 12) { // snare / 材质打击
        const snareFreq = profile.drum === 'steel' || profile.drum === 'industrial' ? 2400 : profile.drum === 'water' ? 950 : 1750;
        nz({ dur: 0.13, type: 'bandpass', freq: snareFreq, q: 1.1, vol: 0.13 * inten, ...o });
        if (profile.drum === 'march') tn(392, 392, 0.12, 'square', 0.05 * inten, { ...o, lowpass: 1800 });
      }
      if (inBar % 4 === 2) { // hat
        nz({ dur: 0.05, type: 'highpass', freq: 7200, vol: 0.05 * inten, ...o });
      }
    }
    // 稀疏 lead：确定性伪随机，离线探针可复现且不静音
    const pseudo = Math.abs(Math.sin(step * 12.9898 + mus.stage * 78.233) * 43758.5453) % 1;
    if (mus.state === 'victory' && inBar % 2 === 0) {
      const arp = [0, 2, 4, 7][Math.floor(inBar / 2) % 4]; tn(noteHz(degree + arp, 2), noteHz(degree + arp, 2), stepDur * 1.8,
        profile.leadWave, 0.09, { ...o, lowpass: 3600 });
    } else if (inten > 0.55 && inBar % 2 === 0 && pseudo < profile.density * 0.55) {
      const pick = [0, 2, 4, 7, 9][Math.floor(pseudo * 17) % 5]; tn(noteHz(degree + pick, 2), noteHz(degree + pick, 2) * 0.995,
        stepDur * 1.9, profile.leadWave, 0.075 * inten, { ...o, lowpass: 3400 });
    } else if (mus.state === 'entrance' && inBar === 8 && pseudo < 0.6) {
      tn(noteHz(degree + 4, 2), noteHz(degree + 4, 2), stepDur * 4,
        profile.leadWave, 0.06, { ...o, lowpass: 3000, sustain: true, attack: stepDur });
    }
  }
  function musicSchedulerTick() {
    const profile = MUSIC_PROFILES[mus.stage - 1]; if (!profile || mus.state === 'off') return;
    // 主线程长卡顿/定时器节流后 nextTime 大幅落后: 跳过错过步进, 不把数秒
    // pad/bass/鼓点以 delay=0 同帧追赶爆发 (lookahead 调度器标准防追赶)
    if (mus.nextTime < now() - 0.15) mus.nextTime = now() + 0.06;
    while (mus.nextTime < now() + 0.28) {
      scheduleMusicStep(mus.step, mus.nextTime); mus.nextTime += musicStepDur(profile); mus.step++;
    }
  }
  function rampMusicGain(v, time = 0.6) {
    if (!musicStateGain) return; const t = now();
    for (const node of [musicStateGain, musicWetGain]) {
      if (!node) continue; node.gain.cancelScheduledValues(t);
      if (offline) node.gain.setTargetAtTime(v, t, 0.02);
      else node.gain.setTargetAtTime(v, t, time / 3); }
  }
  function startMusic(stage, state = 'battle') {
    if (disposed || !ensureGraph()) return null; const st = clampStage(stage);
    const target = MUSIC_INTENSITY[state] !== undefined ? state : 'battle';
    if (mus.stage === st && mus.state !== 'off' && (mus.timer || offline)) {
      setMusicState(target); return st;
    }
    if (mus.timer) { clearInterval(mus.timer); mus.timer = null; }
    if (mus.stage && mus.stage !== st) stopVoicesByBus('music', 0.25); // 切关旧 pad 不串新关
    mus.stage = st; mus.state = target; mus.targetIntensity = MUSIC_INTENSITY[target];
    mus.intensity = Math.min(mus.intensity, 0.2); // 从低强度渐入
    mus.step = 0; rampMusicGain(1, 0.8);
    if (offline) {
      // 离线同步排满渲染时长
      const dur = ctx.length && ctx.sampleRate ? ctx.length / ctx.sampleRate : 2.5; let t = now() + 0.03;
      while (t < now() + dur - 0.05) {
        scheduleMusicStep(mus.step, t); t += musicStepDur(MUSIC_PROFILES[st - 1]); mus.step++;
      }
      mus.nextTime = t;
    } else {
      mus.nextTime = now() + 0.06; musicSchedulerTick(); mus.timer = setInterval(musicSchedulerTick, 90);
    }
    return st;
  }
  function setMusicState(state) {
    if (state === 'off') { stopMusic(0.7); return 'off'; }
    if (MUSIC_INTENSITY[state] === undefined) return mus.state;
    if (mus.state === 'off' || (!mus.timer && !offline)) {
      return startMusic(mus.stage || 1, state) && state;
    }
    mus.state = state;
    mus.targetIntensity = MUSIC_INTENSITY[state]; // 强度逐拍渐变，不硬切
    rampMusicGain(1, 0.5); return state;
  }
  function stopMusic(fade = 0.8) {
    stopVoicesByBus('music', finClamp(fade, 0.05, 5, 0.8)); // 已排 pad/bass 一并停
    if (mus.timer) { clearInterval(mus.timer); mus.timer = null; }
    mus.state = 'off'; mus.targetIntensity = 0;
    rampMusicGain(0, finClamp(fade, 0.05, 5, 0.8)); fade = finClamp(fade, 0.05, 5, 0.8);
    if (!offline) setTimeout(() => { if (mus.state === 'off') mus.intensity = 0; }, fade * 1000);
  }
  // 天气协调：计算目标增益并应用到环境雨层/事件频率；不自动 start 环境音
  // （菜单不播、只在 fight 播的规则由集成层控制）。旧天气循环保留时也可只取目标值。
  function setWeatherAudio(input = {}) {
    const target = weatherGainTarget({
      type: input.type ?? input.weather, stage: input.stage, inFight: input.inFight, ambVol: input.ambVol ?? volumes.ambience, });
    amb.eventScale = target.eventIntervalScale; if (amb.stage) setAmbienceWeather(target.type);
    else amb.weather = target.type; return target;
  }
  // ---- 释放 -------------------------------------------------------------
  function dispose() {
    if (disposed) return; disposed = true; stopAmbience(0.05); stopMusic(0.05); for (const v of [...voices]) stopVoice(v, 0.01);
    for (const e of [...emitters.values()]) e.dispose();
    if (threeRaf && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(threeRaf);
    }
    three = null;
    if (graphReady) {
      for (const n of [musicStateGain, musicWetGain, convolver, wetGain, masterGain, compressor,
        ...Object.values(busGains), ...Object.values(reverbSends), ...Object.values(subGains)]) {
        try { n.disconnect(); } catch (e) { /* 已断开 */ }
      }
      graphReady = false;
    }
    // 只关闭自己创建的 context；注入的 OfflineAudioContext 由调用方负责
    if (ownCtx && ctx && ctx.close) {
      const p = ctx.close(); if (p && p.catch) p.catch(() => {});
    }
  }
  const manager = {
    ensure, handleVisibility, setPaused, setSpatial, setBossSubVolumes, dispose, stopAllVoices, stopVoicesByBus, setVolumes, getVolumes, applyVolumes, voiceNoise, voiceTone, setReverbMode, stats,
    setListener, createEmitter, updateEmitter, attachThreeListener, updateThreeListener,
    startAmbience, stopAmbience, setAmbienceWeather, bossBreath, bossStep, bossWindup, bossMelee, bossHit, bossHurt,
    bossEnrage, bossDeath, bossRoar, bossCharge, gun, gunReload, gunEmpty, shellLand, weaponSwitch,
    materialHit, explosion, debris, groundSlam, playerHurt, playerDeath, playerStep, playerJump, playerLand,
    minionVoice, minionStep, startMusic, setMusicState, stopMusic, setWeatherAudio, weatherGainTarget, get ctx() { return ctx; },
    get activeVoices() { return voices.size; }, get droppedVoices() { return droppedVoices; },
    get stolenVoices() { return stolenVoices; }, get maxVoices() { return maxVoices; }, get volumes() { return getVolumes(); },
    get buses() { return busGains; }, get subBuses() { return subGains; },
    get spatial() { return spatial; }, get masterGain() { return masterGain; },
    get suspendedIntent() { return pauseIntent || hiddenIntent; }, };
  if (injectedCtx) ensure(); // 注入 context 时立即建图，探针可直接排声
  return manager;
}
// ---------------------------------------------------------------------------
// 离线探针：OfflineAudioContext(2ch, 44100) 渲染并返回 RMS/峰值/左右声道 RMS。
// kind 支持：
//   'ambience:1'..'ambience:7'              约 2.5s，含循环层 + 多个事件
//   'boss:<1-7>:breath|step|windup|melee0..3|hit|hurt|enrage|death|roar|charge'
//   'gun:0'..'gun:4'、'gun:0:suppressor|brake|flashHider'
//   'material:concrete|metal|wood|glass|water|mud|brick'
//   'explosion'、'music:<1-7>:<state>'、'spatial:left|right|near|far'
//   'concurrency'                            返回声部统计而非音频
// params 可含 { duration, volumes, weather, pos, attachment, scale }
// ---------------------------------------------------------------------------
export async function renderOfflineProbe(kind, params = {}) {
  if (!params || typeof params !== 'object') params = {};
  const parts = String(kind || '').split(':'); const head = parts[0];
  if (head === 'concurrency') {
    const OAC = globalThis.OfflineAudioContext; if (!OAC) throw new Error('OfflineAudioContext unavailable');
    const ctx = new OAC(2, 44100, 44100);
    const m = createAudioManager({ context: ctx, maxVoices: params.maxVoices ?? 28, defaults: params.volumes });
    for (let i = 0; i < 50; i++) {
      m.voiceNoise({ dur: 0.6, type: 'bandpass', freq: 900, vol: 0.1, priority: 1 });
    }
    for (let i = 0; i < 10; i++) {
      m.voiceNoise({ dur: 0.6, type: 'bandpass', freq: 1400, vol: 0.1, priority: 9 });
    }
    const s = m.stats();
    const result = { kind, rms: 0, peak: 0, leftRms: 0, rightRms: 0, duration: 0,
      active: s.activeVoices, max: s.maxVoices, dropped: s.droppedVoices, stolen: s.stolenVoices, activeVoices: s.activeVoices,
      maxVoices: s.maxVoices, droppedVoices: s.droppedVoices, stolenVoices: s.stolenVoices };
    m.dispose(); return result;
  }
  const defaultDur = head === 'ambience' || head === 'music' ? 2.5 : head === 'explosion' ? 2.0
    : head === 'boss' && (parts[2] === 'death' || parts[2] === 'enrage') ? 2.2 : head === 'gun' && parts[1] === '2' ? 1.8 : 1.4;
  const duration = finClamp(params.duration ?? defaultDur, 0.1, 10, defaultDur); const OAC = globalThis.OfflineAudioContext;
  if (!OAC) throw new Error('OfflineAudioContext unavailable'); const ctx = new OAC(2, Math.ceil(44100 * duration), 44100);
  const m = createAudioManager({ context: ctx, defaults: params.volumes, maxVoices: params.maxVoices });
  m.setListener({ pos: { x: 0, y: 0, z: 0 }, forward: { x: 0, y: 0, z: -1 } });
  const front = params.pos || { x: 0, y: 0, z: -6 };
  if (head === 'ambience') {
    m.startAmbience(clampStage(parts[1]), { weather: params.weather });
  } else if (head === 'boss') {
    const stage = clampStage(parts[1]); const action = parts[2] || 'breath'; if (action === 'breath') m.bossBreath(stage, front);
    else if (action === 'step') m.bossStep(stage, front, 6);
    else if (action === 'windup') m.bossWindup(stage, 0, front);
    else if (/^melee[0-3]$/.test(action)) m.bossMelee(stage, Number(action[5]), front, true);
    else if (action === 'hit') m.bossHit(stage, front);
    else if (action === 'hurt') m.bossHurt(stage, front);
    else if (action === 'enrage') m.bossEnrage(stage, front);
    else if (action === 'death') m.bossDeath(stage, front);
    else if (action === 'charge') m.bossCharge(stage, front);
    else m.bossRoar(stage, action === 'roar' ? 'entrance' : action, front);
  } else if (head === 'gun') {
    m.gun(gunIndexProbe(parts[1]), { attachment: parts[2] || params.attachment, indoor: !!params.indoor, pos: params.pos || null });
  } else if (head === 'reload') {
    m.gunReload(gunIndexProbe(parts[1]), parts[2] || 'start');
  } else if (head === 'material') {
    m.materialHit(parts[1] || 'concrete', front);
  } else if (head === 'explosion') {
    m.explosion(front, params.scale ?? 1);
  } else if (head === 'music') {
    m.startMusic(clampStage(parts[1]), parts[2] || 'battle');
  } else if (head === 'spatial') {
    const positions = {
      left: { x: -6, y: 0, z: -2 }, right: { x: 6, y: 0, z: -2 }, near: { x: 0, y: 0, z: -1.5 }, far: { x: 0, y: 0, z: -30 }, };
    const pos = positions[parts[1]] || positions.near;
    m.voiceNoise({ dur: 0.9, type: 'bandpass', freq: 1100, q: 0.8, vol: 0.55,
      bus: 'sfx', pos, priority: 9, echo: 0, sustain: true, attack: 0.02 });
    m.voiceTone(440, 440, 0.9, 'triangle', 0.3, 0, 0, 'sfx', pos, 9, { sustain: true, attack: 0.02, harmonic: 0.4 });
  } else if (head === 'minion') {
    m.minionVoice(clampStage(parts[1]), parts[2] || 'attack', front);
  } else {
    m.dispose(); throw new Error(`unknown probe kind: ${kind}`);
  }
  const buffer = await ctx.startRendering(); let sumL = 0, sumR = 0, peak = 0; const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
  for (let i = 0; i < left.length; i++) {
    sumL += left[i] * left[i]; sumR += right[i] * right[i]; const a = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (a > peak) peak = a;
  }
  const leftRms = Math.sqrt(sumL / left.length); const rightRms = Math.sqrt(sumR / right.length);
  const result = { kind, rms: Math.sqrt((sumL + sumR) / (left.length + right.length)),
    peak, leftRms, rightRms, duration: buffer.duration, sampleRate: buffer.sampleRate };
  m.dispose(); return result;
}
function gunIndexProbe(v) { return clamp(Math.round(Number(v) || 0), 0, 4); }
export default createAudioManager;
