// Shared PBR materials. All textures are original procedural work
// (tools/make_textures.py, inlined by tools/embed_textures.py).
// 3A phase 2: 1024 key color maps + real normal maps (height-derived) +
// roughness maps + metalness maps for metals. Normal replaces the old
// bump-from-roughness trick (one less texture fetch, correct lighting).
import * as THREE from 'three';
import { TEX_DATA as TEX_CORE } from './textures-core.js?v=20270101-1209'; // 核心贴图(肉/布/枪钢/天空); 砖木锈铁等由 Poly Haven 按关包提供
const TEX_DATA = TEX_CORE; // 直接用模块对象: 贴图建好后删字符串真释放(见 tex()); PH 包失败时并入 textures-fallback
const _knownTex = new Set(Object.keys(TEX_DATA)); // 字符串释放后 _normal/_metal 存在性靠此集
let _fallbackObj = null;

const loader = new THREE.TextureLoader();
const cache = new Map(); // variant key -> Texture (克隆, 共享 source)
const baseCache = new Map(); // name|srgb -> Texture (唯一解码/GPU 上传)

let MAX_ANISO = 16; // 平板大屏斜面发糊: 颜色图各向异性拉到设备上限(≤16), 粗糙/法线≤8省带宽
export function setMaxAnisotropy(n) { MAX_ANISO = Math.max(1, Math.min(16, n || 1));
  for (const t of cache.values()) { t.anisotropy = Math.min(t.anisotropy || 1, MAX_ANISO); t.needsUpdate = true; }
  for (const t of _detailTexList) { t.anisotropy = MAX_ANISO; t.needsUpdate = true; } }
const _detailTexList = [];
// Poly Haven CC0 PBR sets (lazy-loaded at first stage build, menu untouched).
// pbr() surface names map onto real scanned textures; ground/concrete are
// stage-aware. Falls back to procedural TEX_DATA if the module fails.
let PH_TEX = null, _phStage = 1;
const _phLoaded = new Set(); const _phKeys = {}; // stage -> pack keys
export function setTextureStage(n) { _phStage = Math.min(7, Math.max(1, n || 1)); }
// Per-stage pack: only this stage's ground/concrete + shared surfaces
// (~1.1-1.5MB) instead of the 2.1MB all-stage monolith.
export async function loadPolyhavenTex(version, stage = _phStage) {
  if (_phLoaded.has(stage)) return true;
  try { const pack = (await import(`./ph-tex-s${stage}.js?v=${version}`)).PH_TEX;
    // 上一关迟到的贴图包不得覆盖本关(降级进关后切关, 旧包后到曾把
    // PH_TEX/_phLoaded 换回上一关, 本关地面/混凝土 slug 随之错位)。
    if (_phStage !== stage) return false;
    _phKeys[stage] = Object.keys(pack);
    // 只保留当前关贴图包: 旧关 dataURL/解码图不再驻留, 切关显存峰值不叠加
    PH_TEX = { ...pack }; _phLoaded.clear(); _phLoaded.add(stage);
    releaseStageTextures(stage); return true; }
  catch (e) { console.warn('ph-tex load fail, procedural fallback', e);
    try { _fallbackObj =
        (await import(`./textures-fallback.js?v=${version}`)).TEX_FALLBACK;
      for (const k of Object.keys(_fallbackObj)) {
        if (!TEX_DATA[k]) TEX_DATA[k] = _fallbackObj[k]; _knownTex.add(k); } }
    catch {}
    return false; }
}
export function polyhavenTexReady() { return !!PH_TEX; }
const PH_GROUND = { 1:'concrete_wall_008', 2:'asphalt_03', 3:'mud_cracked_dry_03',
  4:'snow_02', 5:'asphalt_03', 6:'patterned_slate_tiles', 7:'snow_02' };
function phSlug(name) {
  if (!PH_TEX) return null;
  if (name === 'ground') return PH_GROUND[_phStage];
  if (name === 'concrete') return _phStage === 5 ? 'concrete_block_wall_03' : 'concrete_wall_008';
  return { brick:'red_brick_03', wood:'brown_planks_03', rustmetal:'rusty_metal_02',
    corrugated:'corrugated_iron' }[name] || null;
}
export function tex(name, rx = 1, ry = 1, srgb = true, aniso = 8) {
  const key = `${name}|${rx}|${ry}|${srgb}|${aniso}`;
  if (cache.has(key)) return cache.get(key);
  // 内存(20270101-1209): 此前每个 repeat 变体都 loader.load 同一 dataURL,
  // 新解码图+新 source 各上传一份 GPU 贴图(七关重复浪费 73-115MB)。
  // 改为每 name|srgb 只建一张 base, 变体 clone 共享 source(three r187
  // 按 source 上传, repeat/aniso 是采样器状态), 渲染逐像素一致。
  const baseKey = `${name}|${srgb}`;
  let base = baseCache.get(baseKey);
  if (!base) {
    const fromData = !(PH_TEX && PH_TEX[name]) && !!TEX_DATA[name];
    base = loader.load((PH_TEX && PH_TEX[name]) || TEX_DATA[name] ||
      `./assets/textures/${name}.jpg?v=20270101-1209`);
    base.wrapS = base.wrapT = THREE.RepeatWrapping;
    base.generateMipmaps = true; base.minFilter = THREE.LinearMipmapLinearFilter;
    base.magFilter = THREE.LinearFilter;
    if (srgb) base.colorSpace = THREE.SRGBColorSpace;
    baseCache.set(baseKey, base);
    // 核心/回退包字符串: base 已持有解码图(重传走 image), 且 base 永不
    // 出缓存, 字符串可真释放。PH 按关包字符串保留: 切关回来靠模块缓存
    // 复用, 删了只能 cache-bust 重取(离线回访会失败), 约1.2MB 不值得。
    if (fromData) { delete TEX_DATA[name];
      if (_fallbackObj) delete _fallbackObj[name]; }
  }
  const t = base.clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = Math.min(aniso >= 8 ? 16 : 8, MAX_ANISO);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, t);
  return t;
}
function hasTex(name) { return _knownTex.has(name) || !!TEX_DATA[name]; }

// Per-surface PBR defaults: normal strength (restrained, no plastic look),
// metalness, env reflection. Stone/wood/cloth/skin stay dielectric; only
// gunmetal/rustmetal are metallic (rust patches drop out via metalnessMap).
const SURFACE = {
  ground:    { normal: 0.55, metalness: 0,    env: 0.30 },
  brick:     { normal: 0.85, metalness: 0,    env: 0.35 },
  concrete:  { normal: 0.50, metalness: 0,    env: 0.35 },
  curedmeat: { normal: 0.50, metalness: 0,    env: 0.55 },
  wood:      { normal: 0.65, metalness: 0,    env: 0.32 },
  cloth:     { normal: 0.35, metalness: 0,    env: 0.18 },
  rustmetal: { normal: 0.60, metalness: 0.85, env: 0.75 },
  corrugated:{ normal: 0.80, metalness: 0.70, env: 0.65 },
  gunmetal:  { normal: 0.30, metalness: 0.95, env: 1.15 },
};

// name = texture base name; expects <name> + <name>_rough + <name>_normal
// (+ <name>_metal for metals) in TEX_DATA. `bump` is kept as the call-site
// relief dial (existing scenes pass 0.25-1.4) and scales normalScale.
const _pbrCache = new Map();
export function pbr(name, { rx = 1, ry = 1, color = 0xffffff, roughness = 1,
  metalness, bump = 0.6, env } = {}) {
  // 缓存键含实际命中的 PH slug: PH 包迟到/切关换 slug(混凝土五关不同)时
  // 此前同参命中旧材质, 程序贴图/上一关贴图被永久毒化进缓存。
  const _slug = phSlug(name);
  const _effSlug = (_slug && PH_TEX[_slug + '_diff']) ? _slug : 'proc';
  const _key = [name, rx, ry, color, roughness, metalness, bump, env, _effSlug].join('|');
  if (_pbrCache.has(_key)) return _pbrCache.get(_key); // 同参材质共享: 降材质数/合并组数
  const _mat = _pbrMake(name, { rx, ry, color, roughness, metalness, bump, env });
  _pbrCache.set(_key, _mat); return _mat;
}
function _pbrMake(name, { rx = 1, ry = 1, color = 0xffffff, roughness = 1,
  metalness, bump = 0.6, env } = {}) {
  const s = SURFACE[name] || { normal: 0.5, metalness: 0, env: 0.4 };
  const ns = Math.min(1.15, Math.max(0.08, s.normal * (0.45 + bump * 0.62)));
  const slug = phSlug(name);
  if (slug && PH_TEX[slug + '_diff']) {
    // Real scanned set: diff + nor_gl + arm (R=AO G=Rough B=Metal in one map).
    // Scene tints were authored for pale procedural maps, so lift dark
    // tints toward white or asphalt/mud would go near-black.
    const tint = new THREE.Color(color);
    if (name === 'ground' && slug !== 'snow_02') tint.lerp(new THREE.Color(0xffffff), 0.55);
    const arm = tex(slug + '_arm', rx, ry, false, 4);
    return new THREE.MeshStandardMaterial({
      map: tex(slug + '_diff', rx, ry),
      normalMap: tex(slug + '_nor', rx, ry, false, 4),
      normalScale: new THREE.Vector2(ns, ns),
      roughnessMap: arm, metalnessMap: arm, aoMap: arm, aoMapIntensity: 0.65,
      color: tint, roughness,
      metalness: metalness !== undefined ? metalness : s.metalness,
      envMapIntensity: (env !== undefined ? env : s.env) * 0.8,
    });
  }
  const mat = new THREE.MeshStandardMaterial({
    map: tex(name, rx, ry),
    roughnessMap: tex(name + '_rough', rx, ry, false, 4),
    normalMap: hasTex(name + '_normal') ? tex(name + '_normal', rx, ry, false, 4) : null,
    normalScale: new THREE.Vector2(ns, ns),
    color, roughness,
    metalness: metalness !== undefined ? metalness : s.metalness,
    envMapIntensity: (env !== undefined ? env : s.env) * 0.8,
  });
  if (hasTex(name + '_metal'))
    mat.metalnessMap = tex(name + '_metal', rx, ry, false, 4);
  return mat;
}

// Faint fabric/skin relief for plain-color materials (shared cloth normal).
function fabricNormal(scale, rx = 3, ry = 3) {
  return { normalMap: tex('cloth_normal', rx, ry, false, 4),
           normalScale: new THREE.Vector2(scale, scale) };
}


// ---- Phase-2 theme surfaces: snow / wet ice / standing liquid ----
// Runtime canvas textures (512, seeded, zero download bytes): snow gets
// drift blotches + sparkle grain, ice gets fracture webs + trapped
// bubbles; both derive a real normal map via normalFromTex below.
// Wet ice / water / honey use MeshPhysicalMaterial clearcoat: a glossy
// wet film over a rougher base, env reflection kept restrained so
// daytime snow/ice never blows out on a phone screen.
const _surfTex = {};
function surfaceTex(kind) {
  if (_surfTex[kind]) return _surfTex[kind];
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d');
  let seed = kind === 'snow' ? 20261215 : 987123;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  x.fillStyle = kind === 'snow' ? '#eef4f9' : '#a9cede'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 300; i++) { // soft drift / depth blotches (wrap-drawn)
    const px = rnd() * S, py = rnd() * S, r = 16 + rnd() * 74;
    x.fillStyle = kind === 'snow'
      ? (rnd() < 0.5 ? `rgba(205,222,238,${0.05 + rnd() * 0.13})` : `rgba(255,255,255,${0.06 + rnd() * 0.14})`)
      : (rnd() < 0.5 ? `rgba(225,243,250,${0.05 + rnd() * 0.16})` : `rgba(96,150,185,${0.05 + rnd() * 0.15})`);
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      x.beginPath(); x.ellipse(px + ox, py + oy, r, r * (0.35 + rnd() * 0.3), rnd() * 3, 0, 7); x.fill(); }
  }
  if (kind === 'ice') for (let i = 0; i < 52; i++) { // fracture webs
    let px = rnd() * S, py = rnd() * S, a = rnd() * Math.PI * 2;
    x.strokeStyle = i % 4 === 0 ? 'rgba(40,78,100,.55)' : 'rgba(242,250,255,.7)';
    x.lineWidth = i % 4 === 0 ? 2.2 : 1.3; x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 7; k++) { a += (rnd() - 0.5) * 1.1;
      px += Math.cos(a) * (18 + rnd() * 40); py += Math.sin(a) * (18 + rnd() * 40); x.lineTo(px, py); }
    x.stroke();
  }
  for (let i = 0; i < (kind === 'snow' ? 2600 : 700); i++) { // sparkle / bubbles
    x.fillStyle = `rgba(255,255,255,${0.12 + rnd() * 0.4})`;
    x.beginPath(); x.arc(rnd() * S, rnd() * S, 0.6 + rnd() * (kind === 'snow' ? 1.4 : 2.2), 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(kind === 'snow' ? 6 : 4, kind === 'snow' ? 6 : 4);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAX_ANISO; _detailTexList.push(t);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  _surfTex[kind] = t; return t;
}
function surfaceNormal(kind, strength) {
  const n = normalFromTex(surfaceTex(kind), strength);
  if (n) n.repeat.copy(surfaceTex(kind).repeat);
  return n;
}
// Snow: textured + normal relief, stays bright in daytime (grimify
// honours userData.bright). Colour is blue-white, not pure white, so
// the map product reads as shaded snow instead of blown-out paper.
export function snowMat(color = 0xcfe0ec) {
  const m = new THREE.MeshStandardMaterial({ map: surfaceTex('snow'), color,
    roughness: 0.88, metalness: 0, envMapIntensity: 0.3,
    normalMap: surfaceNormal('snow', 1.1), normalScale: new THREE.Vector2(0.32, 0.32) });
  m.userData.bright = true; return m;
}
// Wet ice: clearcoat film (wet sheen) over cracked-ice base.
export function wetIce({ color = 0xa8d4e8, opacity = 1, emissive = 0x000000,
  emissiveIntensity = 1, map = null, roughness = 0.36, env = 0.55 } = {}) {
  const base = map || surfaceTex('ice');
  const n = map ? normalFromTex(map, 1.4) : surfaceNormal('ice', 1.4);
  if (n && map) n.repeat.copy(map.repeat);
  const m = new THREE.MeshPhysicalMaterial({ map: base, color, roughness,
    metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.16,
    normalMap: n, normalScale: new THREE.Vector2(0.38, 0.38),
    envMapIntensity: env, emissive, emissiveIntensity,
    transparent: opacity < 1, opacity });
  m.userData.bright = true; return m;
}
// Standing liquid (puddle / swamp water / honey): clearcoat wet film.
export function wetSurface({ color, opacity = 1, emissive = 0x000000,
  emissiveIntensity = 1, roughness = 0.42, env = 0.45 } = {}) {
  return new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: env,
    emissive, emissiveIntensity, transparent: opacity < 1, opacity });
}


// ---- 人物细节贴图 (平板近景发糊修复): 程序化1024布纹/皮肤 + 512头发/皮革/纸纹,
// 近白灰度图乘材质色, 零下载体积, 懒生成一次共享。纯色块 -> 有织纹褶皱缝线毛孔发丝。
const _charTex = {};
function charTex(kind) {
  if (_charTex[kind]) return _charTex[kind];
  const S = (kind === 'cloth' || kind === 'skin') ? 1024 : 512;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d');
  let seed = { cloth: 7101, skin: 7202, hair: 7303, leather: 7404, paper: 7505 }[kind];
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  x.fillStyle = kind === 'paper' ? '#f7f2e6' : '#e8e4dc'; x.fillRect(0, 0, S, S);
  if (kind === 'cloth') {
    for (let i = 0; i < S; i += 3) { // 经纬织纹
      x.fillStyle = `rgba(90,84,74,${0.10 + (i % 6 === 0 ? 0.10 : 0)})`; x.fillRect(i, 0, 1, S);
      x.fillStyle = `rgba(255,255,255,${0.08 + (i % 6 === 3 ? 0.08 : 0)})`; x.fillRect(0, i, S, 1); }
    for (let i = 0; i < 90; i++) { // 褶皱阴影带
      const px = rnd() * S, py = rnd() * S, len = 60 + rnd() * 260, a = rnd() * Math.PI;
      x.strokeStyle = `rgba(70,64,54,${0.05 + rnd() * 0.10})`; x.lineWidth = 3 + rnd() * 9;
      x.beginPath(); x.moveTo(px, py);
      x.quadraticCurveTo(px + Math.cos(a) * len / 2, py + Math.sin(a) * len / 2 + 14,
        px + Math.cos(a) * len, py + Math.sin(a) * len); x.stroke(); }
    x.strokeStyle = 'rgba(60,54,44,.5)'; x.lineWidth = 2; x.setLineDash([9, 7]); // 缝线
    for (const yy of [S * 0.25, S * 0.75]) { x.beginPath(); x.moveTo(0, yy); x.lineTo(S, yy); x.stroke(); }
    x.setLineDash([]);
    for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(80,74,64,${rnd() * 0.16})`;
      x.fillRect(rnd() * S, rnd() * S, 2, 2); } // 磨损脏点
  } else if (kind === 'skin') {
    for (let i = 0; i < 5200; i++) { x.fillStyle = `rgba(150,104,78,${0.04 + rnd() * 0.10})`;
      x.beginPath(); x.arc(rnd() * S, rnd() * S, 0.7 + rnd() * 1.8, 0, 7); x.fill(); } // 毛孔
    for (let i = 0; i < 130; i++) { const px = rnd() * S, py = rnd() * S, a = rnd() * 6.28, len = 24 + rnd() * 90;
      x.strokeStyle = `rgba(146,100,74,${0.05 + rnd() * 0.08})`; x.lineWidth = 1.2;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len); x.stroke(); } // 细纹
    for (let i = 0; i < 60; i++) { const px = rnd() * S, py = rnd() * S, r = 20 + rnd() * 70;
      x.fillStyle = `rgba(196,138,104,${0.04 + rnd() * 0.06})`;
      x.beginPath(); x.ellipse(px, py, r, r * 0.6, rnd() * 3, 0, 7); x.fill(); } // 血色斑
  } else if (kind === 'hair') {
    for (let i = 0; i < 900; i++) { const px = rnd() * S, py = rnd() * S, len = 50 + rnd() * 190;
      x.strokeStyle = rnd() < 0.35 ? `rgba(255,244,228,${0.10 + rnd() * 0.22})` : `rgba(38,28,20,${0.16 + rnd() * 0.30})`;
      x.lineWidth = 1 + rnd() * 1.8; x.beginPath(); x.moveTo(px, py);
      x.quadraticCurveTo(px + 8 - rnd() * 16, py + len / 2, px + 14 - rnd() * 28, py + len); x.stroke(); } // 发丝
  } else if (kind === 'leather') {
    for (let i = 0; i < 240; i++) { const px = rnd() * S, py = rnd() * S, r = 8 + rnd() * 34;
      x.strokeStyle = `rgba(52,36,24,${0.10 + rnd() * 0.18})`; x.lineWidth = 1.4;
      x.beginPath(); x.ellipse(px, py, r, r * (0.5 + rnd() * 0.5), rnd() * 3, 0, 7); x.stroke(); } // 皮纹格
    for (let i = 0; i < 3200; i++) { x.fillStyle = `rgba(60,42,28,${rnd() * 0.18})`;
      x.fillRect(rnd() * S, rnd() * S, 2, 2); }
    for (let i = 0; i < 46; i++) { const px = rnd() * S, py = rnd() * S, a = rnd() * 6.28, len = 20 + rnd() * 80;
      x.strokeStyle = `rgba(230,214,188,${0.10 + rnd() * 0.16})`; x.lineWidth = 1.3;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len); x.stroke(); } // 划痕磨损
  } else { // paper: 极淡纤维, 保持空白白纸无字
    for (let i = 0; i < 1500; i++) { const px = rnd() * S, py = rnd() * S, a = rnd() * 6.28, len = 6 + rnd() * 26;
      x.strokeStyle = `rgba(190,178,154,${0.05 + rnd() * 0.09})`; x.lineWidth = 1;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len); x.stroke(); }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(kind === 'cloth' ? 2 : 1, kind === 'cloth' ? 2 : 1);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAX_ANISO;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.userData.size = S; _detailTexList.push(t); _charTex[kind] = t; return t;
}
export function charTexInfo() { return Object.fromEntries(Object.entries(_charTex).map(([k, t]) => [k, t.userData.size])); }

export const MAT = {
  get ground()    { return pbr('ground',    { rx: 22, ry: 22, bump: 1.0, env: 0.3, color: 0x9a8d80 }); },
  get brick()     { return pbr('brick',     { rx: 3, ry: 1.6, bump: 1.4 }); },
  get brickFar()  { return pbr('brick',     { rx: 6, ry: 2.4, bump: 1.0, color: 0xbfae9f }); },
  get concrete()  { return pbr('concrete',  { rx: 2, ry: 1, bump: 0.9 }); },
  get rustMetal() { return pbr('rustmetal', { rx: 2, ry: 2, metalness: 0.55, bump: 0.8, env: 0.8 }); },
  get meat()      { return pbr('curedmeat', { rx: 2, ry: 2, bump: 0.35, env: 0.45 }); },
  get meatSmall() { return pbr('curedmeat', { rx: 1, ry: 1, bump: 0.25, env: 0.7 }); },
  // monster Boss skin: smoked 腊肉 — fat/lean strata texture at large scale
  // (low repeat so the layers read), oily sheen, strong bump for dried cracks.
  get meatMonster()      { return pbr('curedmeat', { rx: 2, ry: 1.4, bump: 0.9, env: 0.8, roughness: 0.5 }); },
  get meatMonsterSmall() { return pbr('curedmeat', { rx: 0.8, ry: 0.8, bump: 0.65, env: 0.9, roughness: 0.45 }); },
  // hanging 腊肉条 strips: same texture, darker smoke tint
  get meatStrip() { return pbr('curedmeat', { rx: 0.7, ry: 1.6, bump: 0.7, env: 0.85, roughness: 0.42, color: 0xb98a72 }); },
  get sausage()   { return pbr('curedmeat', { rx: 1, ry: 1, bump: 0.3, env: 1.0, roughness: 0.26, color: 0x8a4632 }); },
  // cured-fat cream (cut-face layers / fat bands), hemp rope, butcher apron
  fatCream: new THREE.MeshStandardMaterial({ color: 0xd6ab7c, roughness: 0.34, envMapIntensity: 0.95 }),
  hemp:     new THREE.MeshStandardMaterial({ color: 0xa8895c, roughness: 0.95, envMapIntensity: 0.25, ...fabricNormal(0.3, 2, 2) }),
  apron:    new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.82, envMapIntensity: 0.35, ...fabricNormal(0.22) }),
  saltMat:  new THREE.MeshStandardMaterial({ color: 0xf0e9d8, roughness: 0.55, envMapIntensity: 0.6 }),
  get clothTattered() { return pbr('cloth', { rx: 3, ry: 3, bump: 0.4, env: 0.2, roughness: 0.95, color: 0x6f7460 }); },
  get cloth()     { return pbr('cloth',     { rx: 3, ry: 3, bump: 0.25, env: 0.3 }); },
  get clothDark() { return pbr('cloth',     { rx: 3, ry: 3, bump: 0.25, env: 0.3, color: 0x8a8f7a }); },
  get wood()      { return pbr('wood',      { rx: 1.5, ry: 1.5, bump: 0.7 }); },
  get gunmetal()  { return pbr('gunmetal',  { rx: 2, ry: 2, metalness: 0.8, bump: 0.15, env: 1.25, color: 0xc9ced2 }); },
  get darkMetal() { return pbr('gunmetal',  { rx: 1, ry: 1, metalness: 0.8, color: 0x9aa0a4, bump: 0.1, env: 1.0 }); },
  gold:   new THREE.MeshStandardMaterial({ color: 0xc9973f, metalness: 1, roughness: 0.32, envMapIntensity: 1.3 }),
  brass:  new THREE.MeshStandardMaterial({ color: 0xa87f3d, metalness: 1, roughness: 0.42, envMapIntensity: 1.1 }),
  leather:new THREE.MeshStandardMaterial({ map: charTex('leather'), color: 0x8a6a4c, roughness: 0.68, metalness: 0, envMapIntensity: 0.5, ...fabricNormal(0.14, 2, 2) }),
  glove:  new THREE.MeshStandardMaterial({ map: charTex('skin'), color: 0xc08e66, roughness: 0.9, envMapIntensity: 0.25, ...fabricNormal(0.2, 2, 2) }),
  glovePad:new THREE.MeshStandardMaterial({ color: 0x9a7350, roughness: 0.85, envMapIntensity: 0.3 }),
  sleeve: new THREE.MeshStandardMaterial({ map: charTex('cloth'), color: 0x1f2735, roughness: 0.95, envMapIntensity: 0.2, ...fabricNormal(0.28) }),
  bootLeather:new THREE.MeshStandardMaterial({ map: charTex('leather'), color: 0x6e4e34, roughness: 0.55, envMapIntensity: 0.65, ...fabricNormal(0.16, 2, 2) }),
  bootSole:new THREE.MeshStandardMaterial({ color: 0x211a14, roughness: 0.92, envMapIntensity: 0.18 }),
  skin:   new THREE.MeshStandardMaterial({ map: charTex('skin'), color: 0xdba67e, roughness: 0.58, envMapIntensity: 0.45, ...fabricNormal(0.07, 2, 2) }),
  shirtWhite:new THREE.MeshStandardMaterial({ map: charTex('cloth'), color: 0x27303e, roughness: 0.95, envMapIntensity: 0.12, ...fabricNormal(0.24) }),
  paperWhite:new THREE.MeshStandardMaterial({ map: charTex('paper'), color: 0xf7f1e2, roughness: 1, envMapIntensity: 0, side:THREE.DoubleSide }),
  pants:  new THREE.MeshStandardMaterial({ map: charTex('cloth'), color: 0x333b47, roughness: 0.92, envMapIntensity: 0.22, ...fabricNormal(0.26) }),
  scarfRed:new THREE.MeshStandardMaterial({ map: charTex('cloth'), color: 0xc03228, roughness: 0.85, envMapIntensity: 0.3, ...fabricNormal(0.24) }),
  eyeWhite:new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.18, envMapIntensity: 0.9 }),
  eyeDark: new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.08, envMapIntensity: 1.4 }),
  hair:   new THREE.MeshStandardMaterial({ map: charTex('hair'), color: 0x4a382a, roughness: 0.85, envMapIntensity: 0.3 }),
  blade:  new THREE.MeshStandardMaterial({ color: 0xd8dee2, metalness: 1, roughness: 0.16, envMapIntensity: 1.5 }),
  glassDark: new THREE.MeshStandardMaterial({ color: 0x1c242c, metalness: 0.4, roughness: 0.12, envMapIntensity: 1.4 }),
  lens:   new THREE.MeshStandardMaterial({ color: 0x9fd4e8, metalness: 0.1, roughness: 0.05,
            transparent: true, opacity: 0.12, depthWrite: false,
            emissive: 0x2a7a9a, emissiveIntensity: 0.12, envMapIntensity: 1.6 }),
  redDot: new THREE.MeshStandardMaterial({ color: 0xff2010, emissive: 0xff1806,
            emissiveIntensity: 2.0, roughness: 0.3 }),
  weakCore: new THREE.MeshStandardMaterial({ color: 0xffb03a, emissive: 0xff7a12,
            emissiveIntensity: 3.2, roughness: 0.3 }),
  lampBulb: new THREE.MeshStandardMaterial({ color: 0xffe2b8, emissive: 0xffb45e, emissiveIntensity: 1.6 }), // 白天灯泡不刺眼
  get puddle() { return wetSurface({ color: 0x5e6e7a, roughness: 0.45, env: 0.4 }); }, // 水洼 clearcoat 湿膜,反光收敛
  sandbag:new THREE.MeshStandardMaterial({ color: 0x77694e, roughness: 0.96, envMapIntensity: 0.22, ...fabricNormal(0.4, 2, 2) }),
  // monster Boss detail materials (cracks / scars / fangs / glowing eyes)
  crackDark: new THREE.MeshStandardMaterial({ color: 0x2a140e, roughness: 0.92, envMapIntensity: 0.15 }),
  scar:      new THREE.MeshStandardMaterial({ color: 0x9a6a58, roughness: 0.6, envMapIntensity: 0.5 }),
  bone:      new THREE.MeshStandardMaterial({ color: 0xd9c9a3, roughness: 0.42, envMapIntensity: 0.7 }),
  mouthDark: new THREE.MeshStandardMaterial({ color: 0x2b0708, roughness: 0.35, envMapIntensity: 0.6 }),
  tongue:    new THREE.MeshStandardMaterial({ color: 0x7e2430, roughness: 0.22, envMapIntensity: 0.95 }),
  socketDark:new THREE.MeshStandardMaterial({ color: 0x180b08, roughness: 0.9, envMapIntensity: 0.1 }),
  bloodStain:new THREE.MeshStandardMaterial({ color: 0x4d0d10, roughness: 0.32, envMapIntensity: 0.75 }),
  eyeGlow:   new THREE.MeshStandardMaterial({ color: 0x330000, emissive: 0xff1806,
               emissiveIntensity: 2.2, roughness: 0.25 }),
};

// Derive a tangent-space normal map from a canvas texture's luminance
// (boss skins 2-7 are canvas-painted). Cached per source image; 256px is
// plenty for relief and keeps stage-load cost negligible.
const normalCache = new WeakMap();
export function normalFromTex(srcTex, strength = 1.6) {
  const img = srcTex && srcTex.image;
  if (!img) return null;
  if (normalCache.has(img)) return normalCache.get(img);
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0, S, S);
  const d = x.getImageData(0, 0, S, S).data;
  const h = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++)
    h[i] = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) / 255;
  const out = x.createImageData(S, S), o = out.data;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const gx = (h[j * S + (i + 1) % S] - h[j * S + (i + S - 1) % S]) * strength;
    const gy = (h[((j + S - 1) % S) * S + i] - h[((j + 1) % S) * S + i]) * strength;
    const inv = 1 / Math.sqrt(gx * gx + gy * gy + 1), k = (j * S + i) * 4;
    o[k] = (-gx * inv * 0.5 + 0.5) * 255; o[k + 1] = (gy * inv * 0.5 + 0.5) * 255;
    o[k + 2] = (inv * 0.5 + 0.5) * 255; o[k + 3] = 255;
  }
  x.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, MAX_ANISO);
  normalCache.set(img, t);
  return t;
}

// 切关释放: 当前关用不到的 Poly Haven 贴图 dispose 并出缓存(核心程序贴图保留)。
// 旧关材质已随 buildStage dispose, 这里清的是 tex() 缓存里仍驻留 GPU 的副本。
const PH_SLUGS = ['concrete_wall_008','asphalt_03','mud_cracked_dry_03','snow_02',
  'patterned_slate_tiles','concrete_block_wall_03','red_brick_03','brown_planks_03',
  'rusty_metal_02','corrugated_iron'];
export function releaseStageTextures(stage) {
  const keep = new Set([PH_GROUND[stage],
    stage === 5 ? 'concrete_block_wall_03' : 'concrete_wall_008',
    'red_brick_03','brown_planks_03','rusty_metal_02','corrugated_iron']);
  let freed = 0;
  for (const [key, t] of [...cache]) {
    const base = key.split('|')[0].replace(/_(diff|nor|arm)$/, '');
    if (PH_SLUGS.includes(base) && !keep.has(base)) { t.dispose(); cache.delete(key); freed++; } }
  for (const [key, t] of [...baseCache]) { // base 同步出缓存, 回访该关从 PH 字符串重建
    const base = key.split('|')[0].replace(/_(diff|nor|arm)$/, '');
    if (PH_SLUGS.includes(base) && !keep.has(base)) { t.dispose(); baseCache.delete(key); } }
  return freed;
}
export function texCacheInfo() {
  let retainedStringBytes = 0;
  for (const v of Object.values(TEX_DATA)) retainedStringBytes += v?.length || 0;
  if (PH_TEX) for (const v of Object.values(PH_TEX)) retainedStringBytes += v?.length || 0;
  return { cached: cache.size, bases: baseCache.size, pbrCached: _pbrCache.size,
    phStages: [..._phLoaded], retainedStringBytes };
}
