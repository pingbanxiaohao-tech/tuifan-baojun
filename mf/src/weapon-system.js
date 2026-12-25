// 武器系统 2.0：纯配置 + 计算，战斗与工作台 UI 共用同一数据源。
// 配件系统本阶段不做（用户确认先别做配件），无配件槽/配件属性。
// 旧存档强化 4 线 [伤害,射速,弹匣,换弹] 迁移到 5 线
// [伤害,稳定性,精准度,换弹,弹匣]：旧射速等级转稳定性（稳定性含小幅射速收益，
// 不让已投入金币凭空消失），旧弹匣/换弹等级原样保留，精准度从 0 开始。

export const UPG_LINES = ['dmg', 'stab', 'acc', 'rl', 'mag'];
export const UPG_MAX = 3;
const BASE_PRICE = [200, 350, 550];

// growth[w][line] = 每级增益（伤害/弹匣为 +比例，稳定/精准/换弹为 -比例）；
// priceMul[w] 让强力武器强化更贵、成长更克制，低级武器追不上绝对最强。
export const WEAPONS = [
  { id:'rifle',   cd:.144, dmg:13, mag:30, pel:1, spr:.035, adsSpr:.004, rl:1.4, recoil:.023,
    auto:true,  unlock:1, adsY:-0.235, adsZ:-0.52,
    rangeStart:35, rangeEnd:85,  minDmgMul:.55, headMul:2.0, moveSpreadMul:1.28,
    partMul:{ chest:1, abdomen:.92, arm:.78, leg:.72 },
    bloomPerShot:.22, bloomMax:1.1, recoilPattern:[.12,-.18,.28,-.34,.42,-.30,.18,-.12,.36,-.44],
    growth:{ dmg:.08, stab:.10, acc:.09, rl:.12, mag:.25 }, priceMul:1 },
  { id:'shotgun', cd:1.1,  dmg:9,  mag:8,  pel:8, spr:.09,  adsSpr:.05,  rl:1.8, recoil:.098,
    auto:false, unlock:1, adsY:-0.177, adsZ:-0.54,
    rangeStart:8,  rangeEnd:32,  minDmgMul:.25, headMul:1.6, moveSpreadMul:1.18,
    partMul:{ chest:1, abdomen:.90, arm:.75, leg:.70 },
    bloomPerShot:.30, bloomMax:.9,  recoilPattern:[.30,-.42,.52,-.36,.24,-.50],
    growth:{ dmg:.07, stab:.12, acc:.07, rl:.10, mag:.20 }, priceMul:1.05 },
  { id:'sniper',  cd:1.6,  dmg:70, mag:5,  pel:1, spr:.065, adsSpr:0,    rl:2.0, recoil:.145,
    auto:false, unlock:1, adsY:-0.235, adsZ:-0.56,
    rangeStart:90, rangeEnd:180, minDmgMul:.85, headMul:2.6, moveSpreadMul:1.65,
    partMul:{ chest:1.05, abdomen:.95, arm:.80, leg:.75 },
    bloomPerShot:.35, bloomMax:1.2, recoilPattern:[.22,-.30,.38,-.26,.18],
    growth:{ dmg:.05, stab:.09, acc:.05, rl:.09, mag:.18 }, priceMul:1.35 },
  { id:'laser',   cd:.22,  dmg:18, mag:40, pel:1, spr:.028, adsSpr:.003, rl:1.6, recoil:.013,
    auto:true,  unlock:4, adsY:-0.235, adsZ:-0.52,
    rangeStart:45, rangeEnd:110, minDmgMul:.70, headMul:2.2, moveSpreadMul:1.15,
    partMul:{ chest:1, abdomen:.94, arm:.80, leg:.74 },
    bloomPerShot:.16, bloomMax:.9,  recoilPattern:[.08,-.12,.16,-.20,.14,-.10,.18,-.16],
    growth:{ dmg:.06, stab:.08, acc:.08, rl:.10, mag:.22 }, priceMul:1.2 },
  { id:'freeze',  cd:.3,   dmg:11, mag:30, pel:1, spr:.038, adsSpr:.006, rl:1.5, recoil:.017,
    auto:true,  unlock:5, adsY:-0.255, adsZ:-0.70,
    rangeStart:28, rangeEnd:75,  minDmgMul:.60, headMul:1.9, moveSpreadMul:1.22,
    partMul:{ chest:1, abdomen:.93, arm:.79, leg:.73 },
    bloomPerShot:.18, bloomMax:1.0, recoilPattern:[.14,-.20,.26,-.18,.32,-.28,.16,-.14],
    growth:{ dmg:.07, stab:.09, acc:.09, rl:.11, mag:.24 }, priceMul:1.15 },
];

export const INIT_RESERVE = [180, 120, 80, 160, 80];
export const RESERVE_MAX = [180, 180, 120, 240, 120];
export const AMMO_PICKUP = [15, 12, 10, 20, 10];
export const AMMO_CRATE_PICKUP = 50;

// 只认数字/数字字符串: null/布尔/数组不是等级(true 此前变 Lv1)
const clampLvl = v => { const n = (typeof v === 'number' ||
    (typeof v === 'string' && v.trim() !== '')) ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.max(0, Math.min(UPG_MAX, Math.floor(n))) : 0; };

// 校验 + 迁移任意存档 upg 结构，永远返回 {0:[5级],...} 完整对象。
export function normalizeUpg(raw) {
  const out = {};
  for (let w = 0; w < WEAPONS.length; w++) {
    const a = raw && (raw[w] ?? raw[String(w)]);
    if (Array.isArray(a) && a.length >= 5)
      out[w] = [clampLvl(a[0]), clampLvl(a[1]), clampLvl(a[2]), clampLvl(a[3]), clampLvl(a[4])];
    else if (Array.isArray(a) && a.length === 4) // 旧 4 线 [dmg,cd,mag,rl]
      out[w] = [clampLvl(a[0]), clampLvl(a[1]), 0, clampLvl(a[3]), clampLvl(a[2])];
    else out[w] = [0, 0, 0, 0, 0];
  }
  return out;
}
// 单枪等级读取(与 normalizeUpg 同口径, 不构建整表)
function levelsOf(upg, w) {
  const a = upg && (upg[w] ?? upg[String(w)]);
  if (Array.isArray(a) && a.length >= 5)
    return [clampLvl(a[0]), clampLvl(a[1]), clampLvl(a[2]), clampLvl(a[3]), clampLvl(a[4])];
  if (Array.isArray(a) && a.length === 4) // 旧 4 线 [dmg,cd,mag,rl]
    return [clampLvl(a[0]), clampLvl(a[1]), 0, clampLvl(a[3]), clampLvl(a[2])];
  return [0, 0, 0, 0, 0];
}
export const upgLevels = (upg, w) => levelsOf(upg, w);

export function upgradePrice(w, line, lvl) {
  if (lvl >= UPG_MAX) return 0;
  return Math.round(BASE_PRICE[lvl] * WEAPONS[w].priceMul / 5) * 5;
}

// 唯一生效属性：战斗、HUD、工作台对比全部读这里，杜绝显示与实际不一致。
// 按 (武器, 五线等级) 缓存: 每发开火/HUD 不再整表 normalize + spread 拷贝。
// 返回对象只读, 调用方不得修改(等级变化自动换键)。
const _statsCache = new Map();
export function effectiveStats(w, upg) {
  const lv = levelsOf(upg, w);
  const key = (((((w * 4 + lv[0]) * 4 + lv[1]) * 4 + lv[2]) * 4 + lv[3]) * 4 + lv[4]);
  const hit = _statsCache.get(key);
  if (hit) return hit;
  const b = WEAPONS[w], g = b.growth;
  const stabK = Math.pow(1 - g.stab, lv[1]);          // 后坐力/扩散增长
  const accK = Math.pow(1 - g.acc, lv[2]);            // 基础散布
  const out = {
    ...b,
    lvl: lv,
    dmg: b.dmg * (1 + g.dmg * lv[0]),
    cd: b.cd * Math.pow(0.98, lv[1]),                 // 稳定性附带小幅射速（旧射速线迁移补偿）
    mag: Math.round(b.mag * (1 + g.mag * lv[4])),
    rl: b.rl * Math.pow(1 - g.rl, lv[3]),
    spr: b.spr * accK,
    adsSpr: b.adsSpr * accK,
    recoil: b.recoil * stabK,
    bloomPerShot: b.bloomPerShot * stabK,
    bloomMax: b.bloomMax * Math.pow(1 - g.stab * 0.6, lv[1]),
    moveSpreadMul: 1 + (b.moveSpreadMul - 1) * Math.pow(1 - g.stab, lv[1]),
  };
  _statsCache.set(key, out);
  return out;
}

// 距离衰减：rangeStart 内满伤，rangeEnd 外 minDmgMul，中间平滑插值。
export function falloffMul(stats, dist) {
  if (dist <= stats.rangeStart) return 1;
  if (dist >= stats.rangeEnd) return stats.minDmgMul;
  const k = (dist - stats.rangeStart) / (stats.rangeEnd - stats.rangeStart);
  const s = k * k * (3 - 2 * k);
  return 1 + (stats.minDmgMul - 1) * s;
}

// 部位倍率：head 用每枪 headMul，weak 由连击规则在 game 层决定（x4/x5 不变）。
export function partMul(stats, part) {
  if (part === 'head') return stats.headMul;
  return stats.partMul[part] ?? 1;
}
export const shotDamage = (stats, dist, part) =>
  stats.dmg * falloffMul(stats, dist) * partMul(stats, part);

// 可控后坐力图案：固定横偏序列（可压枪预判）+ 小抖动，jitter 由调用方传入 [-1,1]。
export function recoilYawAt(stats, shotIndex, jitter = 0) {
  const pat = stats.recoilPattern;
  return (pat[shotIndex % pat.length] + jitter * 0.18) * stats.recoil;
}

// 圆形均匀散布（原方形均匀分布改圆盘，sqrt 保证面积均匀）。
export function sampleSpread(spread, r1, r2) {
  const r = spread * Math.sqrt(Math.max(0, Math.min(1, r1)));
  const a = r2 * Math.PI * 2;
  return [Math.cos(a) * r, Math.sin(a) * r];
}

// 工作台属性行：当前值与强化后值同源 effectiveStats。散布=腰射/ADS 双值,
// 射程带衰减下限%, 射速两位小数(一位小数把狙击 0.625/s 显示成 0.6/s)。
export function statRows(w, upg, lang = 'zh') {
  const s = effectiveStats(w, upg);
  const dps = s.dmg * s.pel / s.cd;
  // 霰弹逐发装弹: 实际时长随发数变(空仓 8 发 2.50s/补 1 发 0.68s),
  // 显示逐发口径与战斗公式 (0.42+0.26*n)*(rl/1.8) 同源, 不再显示 rl=1.80s 误导。
  const rlTxt = lang === 'zh'
    ? (w === 1 ? `${(0.26 * s.rl / 1.8).toFixed(2)}s/发` : `${s.rl.toFixed(2)}s`)
    : (w === 1 ? `${(0.26 * s.rl / 1.8).toFixed(2)}s/shell` : `${s.rl.toFixed(2)}s`);
  const rows = lang === 'zh' ? [
    ['伤害', s.pel > 1 ? `${s.dmg.toFixed(1)}×${s.pel}` : s.dmg.toFixed(1)],
    ['射速', `${(1 / s.cd).toFixed(2)}/s`],
    ['弹匣', `${s.mag}`],
    ['换弹', rlTxt],
    ['有效射程', `${s.rangeStart}-${s.rangeEnd}m·最低${Math.round(s.minDmgMul * 100)}%`],
    ['爆头倍率', `×${s.headMul.toFixed(1)}`],
    ['后坐力', `${Math.round(s.recoil * 1000)}`],
    ['散布', `${(s.spr * 1000).toFixed(0)}/${(s.adsSpr * 1000).toFixed(0)}`],
    ['移动稳定性', `${Math.round(100 / s.moveSpreadMul)}`],
    ['理论DPS', `${Math.round(dps)}`],
  ] : [
    ['Damage', s.pel > 1 ? `${s.dmg.toFixed(1)}x${s.pel}` : s.dmg.toFixed(1)],
    ['Fire rate', `${(1 / s.cd).toFixed(2)}/s`],
    ['Magazine', `${s.mag}`],
    ['Reload', rlTxt],
    ['Range', `${s.rangeStart}-${s.rangeEnd}m·min ${Math.round(s.minDmgMul * 100)}%`],
    ['Headshot', `x${s.headMul.toFixed(1)}`],
    ['Recoil', `${Math.round(s.recoil * 1000)}`],
    ['Spread', `${(s.spr * 1000).toFixed(0)}/${(s.adsSpr * 1000).toFixed(0)}`],
    ['Move stability', `${Math.round(100 / s.moveSpreadMul)}`],
    ['DPS', `${Math.round(dps)}`],
  ];
  return rows;
}
