// 推翻暴君 mf · 3A 阶段5 特效细节层（独立模块，未集成前不影响现有 game.js）
//
// 设计目标（Android 优先）：
// - 全部池化：构造时一次性分配，运行期 spawn/update 不新建几何/材质/纹理，
//   也不在热路径分配 Vector3（复用临时量）。池满时环形覆盖最旧者，永不扩容。
// - 画质系数与 game.js 的 QUALITY.particles 对齐：low .45 / medium .75 /
//   high 1 / ultra 1.15；同时控制环境粒子数、弹孔上限、动态光预算与点精灵
//   最大像素（防近距离烟雾 fill-rate 爆炸）。
// - 动态光预算：PointLight 池上限 low1/medium2/high3/ultra4，优先级抢占
//   （爆炸 > 命中闪光 > 枪口），灯常驻场景只改 intensity，避免灯数变化
//   触发全场景 shader 重编译。集成时请在 renderer.compileAsync 之前构造。
// - 纹理全部程序化 DataTexture（枪口星芒/烟雾团/弹孔图集/柔边点），无外部
//   资源、无 canvas 依赖；dispose() 释放全部几何/材质/纹理/灯，可重复调用。
//
// 与现有 game.js 命名的对应关系（集成时可直接替换同名实现）：
//   burst(pos,color,n,speed)        -> fx.burst(...)          同签名
//   explosionFx(pos,scale)          -> fx.explosionFx(...)    同签名
//   spawnBulletHole(point,normal,mat) -> fx.spawnBulletHole(...) 同签名（多传 opts）
//   resetBulletHoles()              -> fx.resetBulletHoles()
//   muzzleFlash/muzzleLight 手工逻辑 -> fx.muzzleFlash({parent:camera,...})
//   envHit 命中后的 burst            -> fx.impactFx(point,normal,mat,{weapon,dir})
//   updateWeather 旁的环境氛围       -> fx.setAmbient({stage,weather}) + update 内驱动
//
// 典型集成（game.js 内，勿在本文件里反向 import game）：
//   import { createFxDetail } from './fx-detail.js?v=...';
//   const fxDetail = createFxDetail({ scene, camera, quality,
//     particleScale: QUALITY[quality].particles });
//   // applyQuality() 末尾: fxDetail.setQuality(q);
//   // frame() 内:        fxDetail.update(dt, G.pos);
//   // resize() 内:       fxDetail.setViewport(innerHeight, renderer.getPixelRatio());
//   // buildStage() 内:   fxDetail.clear(); fxDetail.resetBulletHoles();
//   //                    fxDetail.setAmbient({ stage:G.stage, weather:weather.type });

import * as THREE from 'three';

// ---------------------------------------------------------------- 画质档
// particles 与 game.js QUALITY 表保持一致；lights 为动态光预算上限。
export const FX_QUALITY = {
  low:    { particles: 0.45, lights: 1, ambient: 90,  decals: 96,  maxPoint: 128, detail: 0 },
  medium: { particles: 0.75, lights: 2, ambient: 180, decals: 144, maxPoint: 192, detail: 1 },
  high:   { particles: 1.0,  lights: 3, ambient: 270, decals: 192, maxPoint: 256, detail: 2 },
  ultra:  { particles: 1.15, lights: 4, ambient: 340, decals: 224, maxPoint: 320, detail: 2 },
};
const QNAMES = Object.keys(FX_QUALITY);
// 毒值有限化: NaN/Infinity/极大值进特效 API 不抛错/不挂死/不毒化池 (与音频批同口径)
const fin = (v, d) => Number.isFinite(v) ? v : d;
const clampN = (v, lo, hi, d) => Math.min(hi, Math.max(lo, fin(v, d)));
// 原型键毒值(toString/constructor/__proto__)不进档案查表: 此前 setQuality
// 毒化 qcfg 使 burst 发 0/灯预算 0, impactFx mat 原型键直接抛错
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;

// ------------------------------------------------------------ 武器枪口档案
// 下标与 WEAPONS 一致：0步枪 1霰弹 2狙击 3激光 4冰冻；字符串 id 亦可。
export const FX_WEAPON_PROFILES = [
  { id: 'rifle',   life: 0.085, scale: 1.05, len: 1.0,  width: 1.0,
    colors: [0xff7a22, 0xffb84d, 0xfff2cc], light: 0xffc06a, lightI: 26,
    smoke: 3, sparks: 5, smokeColor: 0xb8a898 },
  { id: 'shotgun', life: 0.11,  scale: 1.3,  len: 0.8,  width: 1.45,
    colors: [0xff6a1a, 0xffa63d, 0xffe9b0], light: 0xffb45e, lightI: 38,
    smoke: 6, sparks: 9, smokeColor: 0xa89a8c },
  { id: 'sniper',  life: 0.13,  scale: 1.45, len: 1.7,  width: 0.9,
    colors: [0xff8a2a, 0xffcf6a, 0xfff6da], light: 0xffe6a8, lightI: 46,
    smoke: 5, sparks: 7, smokeColor: 0xc4b8a8 },
  { id: 'laser',   life: 0.07,  scale: 0.72, len: 1.35, width: 0.55,
    colors: [0x1a9ad8, 0x4ad8ff, 0xe8fbff], light: 0x7ae0ff, lightI: 20,
    smoke: 1, sparks: 6, smokeColor: 0x9ad4e8 },
  { id: 'freeze',  life: 0.09,  scale: 0.78, len: 1.05, width: 0.8,
    colors: [0x5ab8e8, 0xa8e6ff, 0xffffff], light: 0xa8e6ff, lightI: 18,
    smoke: 4, sparks: 5, smokeColor: 0xdceef6 },
];

// ------------------------------------------------------------ 命中材质档案
// 键名与 game.js materialAt()/envHit() 的 mat 字符串一致，另加 flesh/energy。
// spark: 火花(加色) / debris: 实体碎屑(实例化) / dust: 粉尘烟雾(普通混合)
// decal: 弹孔染色与尺寸倍率；bounce: 碎屑落地反弹系数。
export const FX_MATERIAL_PROFILES = {
  concrete: { spark: [0xffd9a0, 4, 4.2], debris: [0x9a8d7c, 5, 2.6], dust: [0xcbb894, 6, 1.5],
              decal: [0x9a8d7c, 1.0], gravity: 9.5, bounce: 0.25 },
  mud:      { spark: [0x8a6a42, 0, 0],   debris: [0x6a4e30, 6, 2.2], dust: [0x8a6a42, 5, 1.2],
              decal: [0x8a6a4a, 1.25], gravity: 10.5, bounce: 0.05 },
  metal:    { spark: [0xffe9a8, 11, 6.5], debris: [0x8a8f96, 2, 3.0], dust: [0x6a6e74, 2, 1.0],
              decal: [0x9aa2ac, 1.05], gravity: 9.5, bounce: 0.45 },
  wood:     { spark: [0xd8b078, 2, 2.5], debris: [0xb08a5e, 7, 2.8], dust: [0xc8a878, 4, 1.1],
              decal: [0xb08a5e, 1.1], gravity: 9.5, bounce: 0.2, splinter: true },
  glass:    { spark: [0xd8f4ff, 6, 4.5], debris: [0xbfe0ea, 9, 3.6], dust: [0xe8f6fa, 3, 1.0],
              decal: [0xbfe0ea, 1.5], gravity: 9.8, bounce: 0.35, splinter: true },
  ice:      { spark: [0xeaf8ff, 7, 4.8], debris: [0xcfeaf6, 7, 3.2], dust: [0xf2fafc, 8, 1.4],
              decal: [0xd8f0fa, 1.2], gravity: 9.5, bounce: 0.3 },
  snow:     { spark: [0xffffff, 0, 0],   debris: [0xf4f9fc, 4, 1.8], dust: [0xffffff, 10, 1.3],
              decal: [0xe8f2f8, 1.35], gravity: 6.5, bounce: 0.02 },
  snowpack: { spark: [0xf2fafc, 2, 2.5], debris: [0xe2eef6, 5, 2.2], dust: [0xf6fbfd, 7, 1.2],
              decal: [0xdceaf4, 1.15], gravity: 8.5, bounce: 0.08 },
  water:    { spark: [0xcfeaf6, 3, 3.0], debris: [0x9fd0e4, 8, 3.0], dust: [0xd8eef6, 4, 1.0],
              decal: [0x9fc8dc, 1.3], gravity: 10.5, bounce: 0 },
  grass:    { spark: [0xa8d878, 1, 2.0], debris: [0x6a9a44, 7, 2.4], dust: [0x9ab878, 4, 1.0],
              decal: [0x7a9a58, 1.2], gravity: 8.0, bounce: 0.05, splinter: true },
  honey:    { spark: [0xffd95e, 2, 2.2], debris: [0xe8a81c, 8, 2.0], dust: [0xf2dc9a, 3, 0.8],
              decal: [0xe8b83a, 1.3], gravity: 11.5, bounce: 0 },
  scorched: { spark: [0xffa63d, 8, 4.5], debris: [0x4a3a30, 6, 2.8], dust: [0x8a7a6a, 6, 1.4],
              decal: [0x5a4a3e, 1.1], gravity: 9.5, bounce: 0.2, ember: true },
  flesh:    { spark: [0xff8a5a, 3, 3.0], debris: [0xa83226, 5, 2.4], dust: [0xc86a52, 4, 1.0],
              decal: [0x8a3a2c, 1.0], gravity: 9.8, bounce: 0.05 },
  energy:   { spark: [0x9ae8ff, 9, 5.0], debris: [0x4ad8ff, 3, 2.6], dust: [0xbfeaf6, 3, 1.0],
              decal: [0x9adcf2, 1.0], gravity: 4.0, bounce: 0.1 },
};
const DEFAULT_MAT = FX_MATERIAL_PROFILES.concrete;

// ------------------------------------------------------------ 环境氛围档案
// 按关主题的漂浮微粒（与 game.js 雨/雪天气粒子互补，只做近景氛围层）。
export const FX_STAGE_AMBIENT = {
  1: { color: 0xd8c4a0, size: 0.045, alpha: 0.32, rise: 0.06, drift: 0.35 }, // 屠宰场浮尘
  2: { color: 0xe8dcc8, size: 0.06,  alpha: 0.26, rise: 0.16, drift: 0.25 }, // 咖啡蒸汽絮
  3: { color: 0xcfe0b0, size: 0.05,  alpha: 0.34, rise: 0.05, drift: 0.3 },  // 沼泽孢子
  4: { color: 0xffffff, size: 0.055, alpha: 0.5,  rise: -0.35, drift: 0.5 }, // 雪原细雪
  5: { color: 0xffe9a8, size: 0.05,  alpha: 0.4,  rise: 0.1,  drift: 0.45 }, // 蜂蜜城花粉
  6: { color: 0xffb45e, size: 0.04,  alpha: 0.55, rise: 0.42, drift: 0.4 },  // 焦土余烬
  7: { color: 0xd8f2fc, size: 0.045, alpha: 0.45, rise: -0.22, drift: 0.45 },// 冰封冰晶尘
};

// 爆炸配色（kind 对应各关 Boss 技能/油桶，默认 fire）
const EXPLOSION_KINDS = {
  fire:   { core: 0xfff2cc, ball: 0xff8a2a, ring: 0xffb45e, light: 0xffa040,
            spark: 0xffcf3d, debris: 0x554a42, smoke: 0x6a5c50, dust: 0xa88a6c },
  ice:    { core: 0xffffff, ball: 0x9fd8ee, ring: 0xd8f2fc, light: 0xa8dcf0,
            spark: 0xeaf8ff, debris: 0xcfeaf6, smoke: 0xdcecf2, dust: 0xf2fafc },
  venom:  { core: 0xeaffc8, ball: 0x7ab83a, ring: 0xc8ff5a, light: 0x9ae04a,
            spark: 0xc8ff5a, debris: 0x4a6a2c, smoke: 0x8aa86a, dust: 0xb8c89a },
  honey:  { core: 0xfff6da, ball: 0xe8a81c, ring: 0xf2dc9a, light: 0xffc23a,
            spark: 0xffd95e, debris: 0xa8741c, smoke: 0xd8b878, dust: 0xe8d4a0 },
  coffee: { core: 0xf2e8da, ball: 0x8a5a34, ring: 0xc8a878, light: 0xd8a868,
            spark: 0xe8c898, debris: 0x3d2412, smoke: 0x9a8a7c, dust: 0xb8a48c },
  sun:    { core: 0xfffbe8, ball: 0xff7a1a, ring: 0xffcf3d, light: 0xffb03a,
            spark: 0xffe9a8, debris: 0x6a3a22, smoke: 0xa87a5c, dust: 0xd8a878 },
  eagle:  { core: 0xeaf8ff, ball: 0x5ab8e8, ring: 0xa8dcf0, light: 0x8ad4f2,
            spark: 0xd8f4ff, debris: 0x5c7a8a, smoke: 0xb8ccd6, dust: 0xd8e8f0 },
};

// ------------------------------------------------------------ 程序化纹理
const hash2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function valueNoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return hash2(xi, yi) * (1 - u) * (1 - v) + hash2(xi + 1, yi) * u * (1 - v)
       + hash2(xi, yi + 1) * (1 - u) * v + hash2(xi + 1, yi + 1) * u * v;
}
function makeTexture(size, fill) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const o = (y * size + x) * 4, px = fill(x / size, y / size, x, y);
    data[o] = px[0]; data[o + 1] = px[1]; data[o + 2] = px[2]; data[o + 3] = px[3];
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  return tex;
}
// 柔边圆点（火花/环境微粒）
const softDotTexture = () => makeTexture(64, (u, v) => {
  const d = Math.hypot(u - 0.5, v - 0.5) * 2;
  const a = Math.max(0, 1 - d); return [255, 255, 255, Math.round(255 * a * a * (3 - 2 * a))];
});
// 烟雾团：fbm 噪声塑形，边缘不规则（非完美圆片）
const smokeTexture = () => makeTexture(128, (u, v) => {
  const d = Math.hypot(u - 0.5, v - 0.5) * 2;
  const n = valueNoise(u * 5, v * 5) * 0.55 + valueNoise(u * 11, v * 11) * 0.3
          + valueNoise(u * 23, v * 23) * 0.15;
  const a = THREE.MathUtils.clamp((1 - d) * 1.6 * (0.35 + n), 0, 1);
  const shade = 205 + Math.round(n * 50);
  return [shade, shade, shade, Math.round(255 * a * a)];
});
// 枪口星芒：亮核 + 6 道尖瓣 + 外晕，白色供材质染色
const muzzleTexture = () => makeTexture(256, (u, v) => {
  const x = u - 0.5, y = v - 0.5, d = Math.hypot(x, y) * 2, ang = Math.atan2(y, x);
  const core = Math.exp(-d * d * 14);
  const spike = Math.pow(Math.max(0, Math.cos(ang * 3 + 0.3)), 24) * Math.exp(-d * 3.2)
              + Math.pow(Math.max(0, Math.cos(ang * 3 + 0.3 + Math.PI / 3)), 40) * Math.exp(-d * 4.5);
  const halo = Math.exp(-d * 4.2) * 0.35;
  const a = Math.min(1, core + spike + halo);
  return [255, 255, 255, Math.round(255 * a)];
});
// 弹孔图集 2x2：中心深孔 + 放射裂纹 + 崩边噪点 + 焦痕晕，四种变体
const decalAtlasTexture = () => makeTexture(256, (u, v) => {
  const qx = u < 0.5 ? 0 : 1, qy = v < 0.5 ? 0 : 1, variant = qy * 2 + qx;
  const lu = (u - qx * 0.5) * 2 - 0.5, lv = (v - qy * 0.5) * 2 - 0.5;
  const d = Math.hypot(lu, lv) * 2, ang = Math.atan2(lv, lu);
  let a = 0, shade = 255;
  const holeR = 0.16 + variant * 0.02;
  if (d < holeR) { a = 1; shade = 18; }                                  // 深孔
  else if (d < holeR + 0.1) { a = 0.92; shade = 52; }                    // 孔壁阴影
  const chip = valueNoise(lu * 14 + variant * 7, lv * 14) * 0.5
             + valueNoise(lu * 30, lv * 30 + variant * 3) * 0.5;
  const rim = Math.exp(-Math.pow((d - holeR - 0.16) * 6, 2)) * (0.35 + chip * 0.5);
  if (rim > a) { a = rim; shade = 150 + Math.round(chip * 70); }         // 崩边亮 rim
  const cracks = 5 + variant;                                            // 放射裂纹
  for (let i = 0; i < cracks; i++) {
    const ca = (i / cracks) * Math.PI * 2 + hash2(variant, i) * 0.7;
    let da = Math.abs(((ang - ca) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
    const len = 0.55 + hash2(i, variant) * 0.4;
    if (d > holeR && d < len && da < 0.028 / Math.max(d, 0.12)) {
      const ca2 = 0.75 * (1 - d / len); if (ca2 > a) { a = ca2; shade = 40; }
    }
  }
  const scorch = Math.exp(-d * 2.6) * 0.4;                               // 焦痕晕
  if (scorch > a) { a = scorch; shade = 70; }
  return [shade, shade, shade, Math.round(255 * Math.min(1, a))];
});

// ------------------------------------------------------------ 点粒子池
// 一次 draw call 一池：per-particle 颜色/尺寸/透明度走 attribute，
// 速度/寿命/重力/阻力/膨胀全在预分配 Float32Array 里，CPU 更新零分配。
const POINTS_VERT = `
  attribute vec3 aColor; attribute float aSize; attribute float aAlpha;
  varying vec3 vColor; varying float vAlpha;
  uniform float uScale; uniform float uMaxPoint;
  void main() {
    vColor = aColor; vAlpha = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * uScale / max(-mv.z, 0.1), 0.0, uMaxPoint);
    if (aAlpha <= 0.001) gl_PointSize = 0.0;
    gl_Position = projectionMatrix * mv;
  }`;
const POINTS_FRAG = `
  uniform sampler2D uMap; varying vec3 vColor; varying float vAlpha;
  void main() {
    float a = texture2D(uMap, gl_PointCoord).a * vAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor, a);
  }`;

class ParticlePool {
  constructor(capacity, texture, blending, renderOrder) {
    this.capacity = capacity; this.cursor = 0; this.active = 0;
    this.pos = new Float32Array(capacity * 3);
    this.vel = new Float32Array(capacity * 3);
    this.col = new Float32Array(capacity * 3);
    this.size = new Float32Array(capacity);
    this.alpha = new Float32Array(capacity);
    // life, maxLife, gravity, drag, baseSize, growth, baseAlpha, fadePow
    this.par = new Float32Array(capacity * 8);
    const geo = new THREE.BufferGeometry();
    const dyn = THREE.DynamicDrawUsage;
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(dyn));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(dyn));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(dyn));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(dyn));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    this.material = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: texture }, uScale: { value: 900 }, uMaxPoint: { value: 256 } },
      vertexShader: POINTS_VERT, fragmentShader: POINTS_FRAG,
      transparent: true, depthWrite: false, blending });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false; this.points.renderOrder = renderOrder;
    this.geometry = geo;
  }
  spawn(x, y, z, vx, vy, vz, r, g, b, life, size, alpha, gravity, drag, growth, fadePow = 1.4) {
    x = clampN(x, -500, 500, 0); y = clampN(y, -500, 500, 0); z = clampN(z, -500, 500, 0);
    vx = clampN(vx, -200, 200, 0); vy = clampN(vy, -200, 200, 0); vz = clampN(vz, -200, 200, 0);
    r = clampN(r, 0, 1, 1); g = clampN(g, 0, 1, 1); b = clampN(b, 0, 1, 1);
    life = clampN(life, 0.01, 30, 0.7); size = clampN(size, 0, 8, 0.16);
    alpha = clampN(alpha, 0, 1, 0.9); gravity = clampN(gravity, -40, 40, 9);
    drag = clampN(drag, 0, 12, 0.6); growth = clampN(growth, -2, 12, 0);
    fadePow = clampN(fadePow, 0, 5, 1.4);
    const i = this.cursor; this.cursor = (this.cursor + 1) % this.capacity;
    const o3 = i * 3, o8 = i * 8;
    if (this.par[o8] <= 0) this.active++;
    this.pos[o3] = x; this.pos[o3 + 1] = y; this.pos[o3 + 2] = z;
    this.vel[o3] = vx; this.vel[o3 + 1] = vy; this.vel[o3 + 2] = vz;
    this.col[o3] = r; this.col[o3 + 1] = g; this.col[o3 + 2] = b;
    this.par[o8] = life; this.par[o8 + 1] = life; this.par[o8 + 2] = gravity;
    this.par[o8 + 3] = drag; this.par[o8 + 4] = size; this.par[o8 + 5] = growth;
    this.par[o8 + 6] = alpha; this.par[o8 + 7] = fadePow;
    this.size[i] = size; this.alpha[i] = alpha;
  }
  update(dt) {
    if (!this.active) return;
    const { pos, vel, par, size, alpha, capacity } = this;
    for (let i = 0; i < capacity; i++) {
      const o8 = i * 8;
      if (par[o8] <= 0) continue;
      par[o8] -= dt;
      if (par[o8] <= 0) { alpha[i] = 0; size[i] = 0; this.active--; continue; }
      const o3 = i * 3, dragK = Math.max(0, 1 - par[o8 + 3] * dt);
      vel[o3] *= dragK; vel[o3 + 2] *= dragK;
      vel[o3 + 1] = vel[o3 + 1] * dragK - par[o8 + 2] * dt;
      pos[o3] += vel[o3] * dt; pos[o3 + 1] += vel[o3 + 1] * dt; pos[o3 + 2] += vel[o3 + 2] * dt;
      const k = par[o8] / par[o8 + 1];               // 剩余寿命比例 1->0
      alpha[i] = par[o8 + 6] * Math.pow(k, par[o8 + 7]);
      size[i] = par[o8 + 4] * (1 + par[o8 + 5] * (1 - k));
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aColor.needsUpdate = true;
    this.geometry.attributes.aSize.needsUpdate = true;
    this.geometry.attributes.aAlpha.needsUpdate = true;
  }
  clear() {
    this.par.fill(0); this.alpha.fill(0); this.size.fill(0); this.active = 0;
    this.geometry.attributes.aAlpha.needsUpdate = true;
    this.geometry.attributes.aSize.needsUpdate = true;
  }
  dispose() { this.geometry.dispose(); this.material.dispose(); }
}

// ------------------------------------------------------------ 实体碎屑池
// InstancedMesh 1 draw call：四面体碎块/木屑/玻璃碴，带旋转、重力、落地反弹。
class DebrisPool {
  constructor(capacity) {
    this.capacity = capacity; this.cursor = 0; this.active = 0;
    this.pos = new Float32Array(capacity * 3);
    this.vel = new Float32Array(capacity * 3);
    this.rot = new Float32Array(capacity * 4);   // axis xyz + angle
    this.spin = new Float32Array(capacity);
    this.scl = new Float32Array(capacity * 3);
    this.par = new Float32Array(capacity * 4);   // life, maxLife, gravity, bounce
    this.groundY = new Float32Array(capacity);
    const geo = new THREE.TetrahedronGeometry(1, 0);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05, flatShading: true });
    this.mesh = new THREE.InstancedMesh(geo, mat, capacity);
    this.mesh.frustumCulled = false; this.mesh.castShadow = false;
    this.mesh.receiveShadow = false; this.mesh.renderOrder = 4;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.geometry = geo; this.material = mat;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion();
    this._v = new THREE.Vector3(); this._s = new THREE.Vector3();
    this._axis = new THREE.Vector3(); this._c = new THREE.Color();
    for (let i = 0; i < capacity; i++) this._hide(i);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  _hide(i) {
    this._m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this._m);
  }
  spawn(x, y, z, vx, vy, vz, color, life, sx, sy, sz, gravity, bounce, groundY) {
    x = clampN(x, -500, 500, 0); y = clampN(y, -500, 500, 0); z = clampN(z, -500, 500, 0);
    vx = clampN(vx, -200, 200, 0); vy = clampN(vy, -200, 200, 0); vz = clampN(vz, -200, 200, 0);
    color = fin(color, 0x9a8d7c); life = clampN(life, 0.01, 30, 0.9);
    sx = clampN(sx, 0, 4, 0.07); sy = clampN(sy, 0, 4, 0.07); sz = clampN(sz, 0, 4, 0.07);
    gravity = clampN(gravity, -40, 40, 9.5); bounce = clampN(bounce, 0, 1, 0.25);
    groundY = clampN(groundY, -50, 100, 0);
    const i = this.cursor; this.cursor = (this.cursor + 1) % this.capacity;
    const o3 = i * 3, o4 = i * 4;
    if (this.par[o4] <= 0) this.active++;
    this.pos[o3] = x; this.pos[o3 + 1] = y; this.pos[o3 + 2] = z;
    this.vel[o3] = vx; this.vel[o3 + 1] = vy; this.vel[o3 + 2] = vz;
    const ax = Math.random() - 0.5, ay = Math.random() - 0.5, az = Math.random() - 0.5;
    const al = Math.hypot(ax, ay, az) || 1;
    this.rot[o4] = ax / al; this.rot[o4 + 1] = ay / al; this.rot[o4 + 2] = az / al;
    this.rot[o4 + 3] = Math.random() * Math.PI * 2;
    this.spin[i] = (Math.random() - 0.5) * 22;
    this.scl[o3] = sx; this.scl[o3 + 1] = sy; this.scl[o3 + 2] = sz;
    this.par[o4] = life; this.par[o4 + 1] = life;
    this.par[o4 + 2] = gravity; this.par[o4 + 3] = bounce;
    this.groundY[i] = groundY;
    this.mesh.setColorAt(i, this._c.set(color));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt) {
    if (!this.active) return;
    for (let i = 0; i < this.capacity; i++) {
      const o4 = i * 4;
      if (this.par[o4] <= 0) continue;
      this.par[o4] -= dt;
      if (this.par[o4] <= 0) { this._hide(i); this.active--; continue; }
      const o3 = i * 3;
      this.vel[o3 + 1] -= this.par[o4 + 2] * dt;
      this.pos[o3] += this.vel[o3] * dt;
      this.pos[o3 + 1] += this.vel[o3 + 1] * dt;
      this.pos[o3 + 2] += this.vel[o3 + 2] * dt;
      const gy = this.groundY[i] + this.scl[o3 + 1] * 0.5;
      if (this.pos[o3 + 1] < gy && this.vel[o3 + 1] < 0) {
        this.pos[o3 + 1] = gy;
        this.vel[o3 + 1] *= -this.par[o4 + 3];
        this.vel[o3] *= 0.62; this.vel[o3 + 2] *= 0.62; this.spin[i] *= 0.55;
        if (Math.abs(this.vel[o3 + 1]) < 0.35) this.vel[o3 + 1] = 0;
      }
      this.rot[o4 + 3] += this.spin[i] * dt;
      const k = this.par[o4] / this.par[o4 + 1];
      const shrink = k < 0.22 ? k / 0.22 : 1;          // 末段缩小消失，不硬切
      this._axis.set(this.rot[o4], this.rot[o4 + 1], this.rot[o4 + 2]);
      this._q.setFromAxisAngle(this._axis, this.rot[o4 + 3]);
      this._v.set(this.pos[o3], this.pos[o3 + 1], this.pos[o3 + 2]);
      this._s.set(this.scl[o3] * shrink, this.scl[o3 + 1] * shrink, this.scl[o3 + 2] * shrink);
      this._m.compose(this._v, this._q, this._s);
      this.mesh.setMatrixAt(i, this._m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() {
    for (let i = 0; i < this.capacity; i++) if (this.par[i * 4] > 0) this._hide(i);
    this.par.fill(0); this.active = 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.geometry.dispose(); this.material.dispose(); this.mesh.dispose?.(); }
}

// ------------------------------------------------------------ 动态光预算
// 灯池上限 4（ultra），实际可用数由画质档决定；超预算按优先级抢占最弱者。
// 灯常驻场景（intensity=0 时不摘除），避免灯数变化触发 shader 重编译。
class LightBudget {
  constructor(parent, maxLights) {
    this.parent = parent; this.budget = maxLights; this.slots = [];
    for (let i = 0; i < maxLights; i++) {
      const light = new THREE.PointLight(0xffa040, 0, 30, 1.8);
      light.castShadow = false; parent.add(light);
      this.slots.push({ light, life: 0, maxLife: 1, peak: 0, priority: -1, flicker: 0 });
    }
  }
  setBudget(n) {
    this.budget = Math.max(0, Math.min(this.slots.length, Math.floor(fin(n, 0))));
    for (let i = this.budget; i < this.slots.length; i++) {
      this.slots[i].life = 0; this.slots[i].light.intensity = 0;
    }
  }
  // priority: 爆炸 3 / 命中闪光 2 / 枪口 1。返回是否拿到灯。
  request(pos, parent, color, peak, distance, life, priority, flicker = 0) {
    peak = clampN(peak, 0, 900, 0); distance = clampN(distance, 0, 120, 30); // 峰值同钳: 大有限值不爆光
    life = clampN(life, 0.01, 5, 0.5); color = fin(color, 0xffa040);
    priority = clampN(priority, -1, 9, 0); flicker = clampN(flicker, 0, 1, 0);
    if (!this.budget || peak <= 0) return false;
    let slot = null, weakest = null, weakestScore = Infinity;
    for (let i = 0; i < this.budget; i++) {
      const s = this.slots[i];
      if (s.life <= 0) { slot = s; break; }
      const score = s.priority * 10 + (s.life / s.maxLife);
      if (score < weakestScore) { weakestScore = score; weakest = s; }
    }
    if (!slot) {
      if (!weakest || priority < weakest.priority) return false;
      slot = weakest;                                   // 抢占：同级或更高级可顶替
    }
    const host = parent || this.parent;
    if (slot.light.parent !== host) host.add(slot.light);
    slot.light.position.set(clampN(pos?.x, -500, 500, 0),
      clampN(pos?.y, -500, 500, 0), clampN(pos?.z, -500, 500, 0));
    slot.light.color.set(color); slot.light.distance = distance;
    slot.light.intensity = peak;
    slot.life = life; slot.maxLife = life; slot.peak = peak;
    slot.priority = priority; slot.flicker = flicker;
    return true;
  }
  update(dt, time) {
    for (const s of this.slots) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) { s.light.intensity = 0; s.priority = -1; continue; }
      const k = s.life / s.maxLife;
      let v = s.peak * Math.pow(k, 1.55);
      if (s.flicker) v *= 1 + s.flicker * Math.sin(time * 61 + s.peak);
      s.light.intensity = Math.max(0, v);
    }
  }
  clear() { for (const s of this.slots) { s.life = 0; s.light.intensity = 0; s.priority = -1; } }
  get used() { let n = 0; for (const s of this.slots) if (s.life > 0) n++; return n; }
  dispose() { for (const s of this.slots) s.light.parent?.remove(s.light); this.slots.length = 0; }
}

// ------------------------------------------------------------ 主工厂
const CAP = { sparks: 1024, dust: 512, debris: 192, decals: 224,
              ambient: 384, muzzleRigs: 4, explosionRigs: 6, lights: 4 };
const WEAPON_HOLE_SIZE = [0.26, 0.20, 0.36, 0.44, 0.34]; // 放大:真机看得清(金属/墙壁弹痕)

export function createFxDetail(options = {}) {
  const scene = options.scene;
  if (!scene) throw new Error('createFxDetail: options.scene 必填');
  const camera = options.camera || null;
  const root = new THREE.Group(); root.name = 'fx-detail'; scene.add(root);

  const texDot = softDotTexture(), texSmoke = smokeTexture();
  const texMuzzle = muzzleTexture(), texDecal = decalAtlasTexture();
  const disposables = new Set([texDot, texSmoke, texMuzzle, texDecal]);
  const track = o => { disposables.add(o); return o; };

  const sparks = new ParticlePool(CAP.sparks, texDot, THREE.AdditiveBlending, 9);
  const dust = new ParticlePool(CAP.dust, texSmoke, THREE.NormalBlending, 7);
  const debris = new DebrisPool(CAP.debris);
  // maxLights 可压低灯池实体数（默认 4）；注意 three 按场景内灯总数编译
  // shader，预算只限制同时点亮数——低端机集成可传 maxLights:2 换帧率。
  const lights = new LightBudget(root,
    clampN(options.maxLights ?? CAP.lights, 0, CAP.lights, CAP.lights));
  root.add(sparks.points, dust.points, debris.mesh);

  // ---- 弹孔贴花池：InstancedMesh + 图集变体 + 新鲜焦痕辉光（激光/爆炸后渐冷）
  const decalGeo = track(new THREE.PlaneGeometry(1, 1));
  const decalData = new Float32Array(CAP.decals * 4); // birth, kind, variant, seed
  decalGeo.setAttribute('aData', new THREE.InstancedBufferAttribute(decalData, 4)
    .setUsage(THREE.DynamicDrawUsage));
  const decalMat = track(new THREE.ShaderMaterial({
    uniforms: { uMap: { value: texDecal }, uTime: { value: 0 } },
    vertexShader: `
      attribute vec4 aData; varying vec2 vUv; varying vec4 vData;
      void main() { vUv = uv; vData = aData;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform float uTime;
      varying vec2 vUv; varying vec4 vData;
      void main() {
        vec2 cell = vec2(mod(vData.z, 2.0), floor(vData.z / 2.0));
        vec4 tex = texture2D(uMap, (vUv + cell) * 0.5);
        if (tex.a < 0.01) discard;
        float age = uTime - vData.x;
        vec3 col = tex.rgb;
        if (vData.y > 0.5 && vData.y < 1.5)       // 激光焦痕：橙红余烬渐冷
          col += vec3(1.0, 0.42, 0.12) * exp(-age * 5.0) * (1.0 - tex.r) * 0.9;
        else if (vData.y > 2.5 && vData.y < 3.5) {  // 金属:凹痕暗心+刮擦亮边
          float rim = smoothstep(0.25, 0.55, tex.a) * (1.0 - smoothstep(0.55, 0.9, tex.a));
          col = mix(col * 0.55, vec3(0.85, 0.90, 0.96), rim * 0.85); }
        else if (vData.y > 3.5 && vData.y < 4.5)    // 木材:浅棕木屑边
          col = mix(col, vec3(0.72, 0.55, 0.36), 0.45 * tex.a);
        else if (vData.y > 4.5)                     // 玻璃:亮裂纹
          col = mix(col, vec3(0.85, 0.95, 1.0), 0.65 * tex.a);
        else if (vData.y > 1.5)                    // 冰冻：泛白蓝霜边
          col = mix(col, vec3(0.82, 0.93, 1.0), 0.45 * tex.a);
        gl_FragColor = vec4(col, tex.a * (0.92 + vData.w * 0.08));
      }`,
    transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  const decals = new THREE.InstancedMesh(decalGeo, decalMat, CAP.decals);
  decals.count = 0; decals.frustumCulled = false; decals.renderOrder = 2;
  decals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(decals);
  let decalIdx = 0, decalTotal = 0;

  // ---- 环境氛围微粒池（独立 Points，环绕焦点回收）
  const ambPos = new Float32Array(CAP.ambient * 3);
  const ambSeed = new Float32Array(CAP.ambient * 4); // phase, speedMul, sizeMul, alphaMul
  for (let i = 0; i < CAP.ambient; i++) {
    ambPos[i * 3] = (Math.random() - 0.5) * 64;
    ambPos[i * 3 + 1] = Math.random() * 14;
    ambPos[i * 3 + 2] = (Math.random() - 0.5) * 64;
    ambSeed.set([Math.random() * Math.PI * 2, 0.6 + Math.random() * 0.8,
                 0.6 + Math.random() * 0.9, 0.5 + Math.random() * 0.5], i * 4);
  }
  const ambGeo = track(new THREE.BufferGeometry());
  const ambCol = new Float32Array(CAP.ambient * 3);
  const ambSize = new Float32Array(CAP.ambient), ambAlpha = new Float32Array(CAP.ambient);
  ambGeo.setAttribute('position', new THREE.BufferAttribute(ambPos, 3).setUsage(THREE.DynamicDrawUsage));
  ambGeo.setAttribute('aColor', new THREE.BufferAttribute(ambCol, 3).setUsage(THREE.DynamicDrawUsage));
  ambGeo.setAttribute('aSize', new THREE.BufferAttribute(ambSize, 1).setUsage(THREE.DynamicDrawUsage));
  ambGeo.setAttribute('aAlpha', new THREE.BufferAttribute(ambAlpha, 1).setUsage(THREE.DynamicDrawUsage));
  ambGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  const ambMat = track(new THREE.ShaderMaterial({
    uniforms: { uMap: { value: texDot }, uScale: { value: 900 }, uMaxPoint: { value: 64 } },
    vertexShader: POINTS_VERT, fragmentShader: POINTS_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const ambientPts = new THREE.Points(ambGeo, ambMat);
  ambientPts.frustumCulled = false; ambientPts.renderOrder = 6;
  root.add(ambientPts);
  const ambient = { enabled: true, stage: 1, weather: 'sunny', intensity: 1,
                    profile: FX_STAGE_AMBIENT[1], centerX: 0, centerZ: 0, placed: false };

  // ---- 枪口 rig 池：交叉星芒面 + 三层火焰锥 + 侧火舌 + 光晕精灵
  const starGeo = track(new THREE.PlaneGeometry(0.52, 0.52));
  const coneGeo = track(new THREE.ConeGeometry(1, 1, 14, 1, true));
  const muzzleRigs = [];
  for (let r = 0; r < CAP.muzzleRigs; r++) {
    const group = new THREE.Group(); group.visible = false; group.renderOrder = 10;
    const mats = [], layers = [];
    const addMat = (params, baseOp, layer) => {
      const m = track(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false,
        side: THREE.DoubleSide, ...params }));
      m.userData.baseOp = baseOp; mats.push(m); layers.push(layer); return m;
    };
    for (const ry of [0, Math.PI / 2]) {                       // 交叉星芒（任意角度可读）
      const plane = new THREE.Mesh(starGeo, addMat({ map: texMuzzle }, 0.95, 2));
      plane.rotation.y = ry; plane.renderOrder = 10; group.add(plane);
    }
    const glow = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: texDot,
      transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })));
    glow.material.userData.baseOp = 0.55; glow.scale.setScalar(0.62);
    glow.renderOrder = 10; group.add(glow); mats.push(glow.material); layers.push(1);
    const cones = [];
    const coneSpec = [ // [半径, 长度, 层, 不透明度, z偏移倍率]
      [0.17, 0.78, 0, 0.5], [0.11, 0.62, 1, 0.72], [0.058, 0.46, 2, 0.95]];
    for (const [rad, len, layer, op] of coneSpec) {
      const cone = new THREE.Mesh(coneGeo, addMat({}, op, layer));
      cone.rotation.x = -Math.PI / 2;                          // 锥尖朝 -Z（射向）
      cone.scale.set(rad, len, rad); cone.position.z = -len * 0.42;
      cone.renderOrder = 10; cone.userData = { rad, len };
      group.add(cone); cones.push(cone);
    }
    const tongues = [];
    for (const a of [0.7, 2.4, 4.0, 5.6]) {                   // 侧向火舌（高画质才显）
      const t = new THREE.Mesh(coneGeo, addMat({}, 0.55, 0));
      t.rotation.x = -Math.PI / 2; t.scale.set(0.045, 0.36, 0.045);
      t.position.set(Math.cos(a) * 0.07, Math.sin(a) * 0.07, -0.15);
      t.rotation.z = Math.cos(a) * 0.45; t.rotation.y = -Math.sin(a) * 0.45;
      t.renderOrder = 10; group.add(t); tongues.push(t);
    }
    root.add(group);
    muzzleRigs.push({ group, mats, layers, cones, tongues, glow,
                      age: 0, life: 0, baseScale: 1, flicker: 1 });
  }
  let muzzleCursor = 0;

  // ---- 爆炸 rig 池：火球双层 + 冲击波环/壳 + 火柱
  const ballGeo = track(new THREE.SphereGeometry(1, 20, 14));
  const shellGeo = track(new THREE.SphereGeometry(1, 24, 16));
  const ringGeo = track(new THREE.RingGeometry(0.82, 1, 44));
  const pillarGeo = track(new THREE.CylinderGeometry(0.42, 0.85, 1, 18, 1, true));
  const explosionRigs = [];
  for (let r = 0; r < CAP.explosionRigs; r++) {
    const group = new THREE.Group(); group.visible = false;
    const mk = (geo, op, order) => {
      const m = track(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.userData.baseOp = op;
      const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = order;
      group.add(mesh); return mesh;
    };
    const ball = mk(ballGeo, 0.6, 8);  ball.material.map = texSmoke;   // 噪声塑形火球
    const core = mk(ballGeo, 0.95, 9); core.material.map = texSmoke;
    const shell = mk(shellGeo, 0.16, 8);
    const ring = mk(ringGeo, 0.55, 8); ring.rotation.x = -Math.PI / 2;
    const pillar = mk(pillarGeo, 0.2, 8);
    root.add(group);
    explosionRigs.push({ group, ball, core, shell, ring, pillar,
                         age: 0, life: 0, scale: 1, groundY: 0, kind: EXPLOSION_KINDS.fire });
  }
  let explosionCursor = 0;

  // ---- 状态与临时量（热路径零分配）
  let disposed = false, time = 0;
  let qualityName = 'high', qcfg = FX_QUALITY.high, particleScale = 1;
  const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
  const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
  const _m1 = new THREE.Matrix4(), _s1 = new THREE.Vector3();
  const _basis = new THREE.Vector3(), _refl = new THREE.Vector3(), _wdir = new THREE.Vector3();
  const _c1 = new THREE.Color(), _c2 = new THREE.Color();
  // 热路径 opts 复用: emit/emitDebris 同步消费不保留引用, 单 scratch 足够;
  // 每处调用经 eo()/do_() 全字段重写(含 undefined 复位), 无残留串扰。
  const EMPTY_OPTS = Object.freeze({});
  const _eo = { spread:0, life:0, size:0, alpha:0, gravity:0, drag:0,
    growth:0, upBias:0, jitter:0, fadePow:0 };
  const eo = (spread, life, size, alpha, gravity, drag, growth, upBias, jitter, fadePow) => {
    _eo.spread = spread; _eo.life = life; _eo.size = size; _eo.alpha = alpha;
    _eo.gravity = gravity; _eo.drag = drag; _eo.growth = growth;
    _eo.upBias = upBias; _eo.jitter = jitter; _eo.fadePow = fadePow; return _eo; };
  const _do = { spread:0, life:0, size:0, gravity:0, bounce:0, groundY:0, splinter:false };
  const do_ = (spread, life, size, gravity, bounce, groundY, splinter) => {
    _do.spread = spread; _do.life = life; _do.size = size; _do.gravity = gravity;
    _do.bounce = bounce; _do.groundY = groundY; _do.splinter = splinter; return _do; };
  const Z_AXIS = new THREE.Vector3(0, 0, 1), NEG_Z = new THREE.Vector3(0, 0, -1);

  const readVec = (p, out) => {
    if (!p) return out.set(0, 0, 0);
    if (Array.isArray(p)) return out.set(clampN(p[0], -500, 500, 0),
      clampN(p[1], -500, 500, 0), clampN(p[2], -500, 500, 0));
    return out.set(clampN(p.x, -500, 500, 0), clampN(p.y, -500, 500, 0),
      clampN(p.z, -500, 500, 0));
  };
  // count 先钳 [0,4096] 再乘系数: Infinity/极大 count 不挂死, NaN 发 0
  const scaled = (n, min = 0) => Math.min(2048,
    Math.max(min, Math.round(clampN(n, 0, 4096, 0) * particleScale)));
  const weaponIndex = w => {
    if (typeof w !== 'string') return fin(w, 0) | 0;
    for (let i = 0; i < FX_WEAPON_PROFILES.length; i++)
      if (FX_WEAPON_PROFILES[i].id === w) return i;
    return 0; };
  const weaponProfile = w => FX_WEAPON_PROFILES[weaponIndex(w)] || FX_WEAPON_PROFILES[0];

  function setQuality(q) {
    if (typeof q === 'number') {                       // 直接给 particles 系数
      particleScale = clampN(q, 0.1, 1.3, particleScale);
      qualityName = QNAMES.reduce((best, n) =>
        Math.abs(FX_QUALITY[n].particles - particleScale)
          < Math.abs(FX_QUALITY[best].particles - particleScale) ? n : best, 'high');
      qcfg = FX_QUALITY[qualityName];
    } else {
      qualityName = QNAMES.includes(q) ? q : 'high';
      qcfg = FX_QUALITY[qualityName]; particleScale = qcfg.particles;
    }
    lights.setBudget(qcfg.lights);
    for (const pool of [sparks, dust, ambientPts])
      (pool.material || pool).uniforms.uMaxPoint.value =
        pool === ambientPts ? Math.min(64, qcfg.maxPoint) : qcfg.maxPoint;
    ambGeo.setDrawRange(0, ambient.enabled ? qcfg.ambient : 0);
    if (decals.count > qcfg.decals) {                  // 降档时弹孔数同步钳制
      decals.count = qcfg.decals; decalTotal = Math.min(decalTotal, qcfg.decals);
      decalIdx %= Math.max(1, qcfg.decals);
    }
    return qualityName;
  }
  function setViewport(heightPx, pixelRatio = 1) {
    const fov = clampN(camera?.fov, 10, 170, 72);
    const scale = (clampN(heightPx, 1, 10000, 900) * clampN(pixelRatio, 0.1, 8, 1))
      / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
    sparks.material.uniforms.uScale.value = scale;
    dust.material.uniforms.uScale.value = scale;
    ambMat.uniforms.uScale.value = scale;
  }

  // 通用粒子喷射：dir 为主方向，spread 为锥半角弧度（>=PI 近似全向）
  function emit(pool, pos, dir, count, speed, color, o = EMPTY_OPTS) {
    count = Math.floor(clampN(count, 0, 2048, 0));
    if (count <= 0) return;
    speed = clampN(speed, 0, 120, 6);
    _c1.set(fin(color, 0xffffff));
    const spread = clampN(o.spread, 0, 4, Math.PI), life = clampN(o.life, 0.01, 10, 0.7);
    const size = clampN(o.size, 0, 6, 0.16), alpha = clampN(o.alpha, 0, 1, 0.9);
    const gravity = clampN(o.gravity, -40, 40, 9), drag = clampN(o.drag, 0, 12, 0.6);
    const growth = clampN(o.growth, -2, 12, 0);
    const upBias = clampN(o.upBias, -5, 5, 0), jitter = clampN(o.jitter, 0, 10, 0);
    const fadePow = clampN(o.fadePow, 0, 5, 1.4);
    for (let i = 0; i < count; i++) {
      // 锥内随机方向：dir 附近扰动后归一（spread>=PI 时退化为全向+上偏）
      let vx, vy, vz;
      if (spread >= Math.PI) {
        vx = Math.random() * 2 - 1; vy = Math.random() * 1.5 - 0.25 + upBias;
        vz = Math.random() * 2 - 1;
      } else {
        const t = Math.tan(spread) * Math.sqrt(Math.random());
        const a = Math.random() * Math.PI * 2;
        // 任意正交基：用 dir 与世界轴叉乘（dir 近竖直时换轴）
        _basis.set(Math.abs(dir.y) > 0.9 ? 1 : 0, Math.abs(dir.y) > 0.9 ? 0 : 1, 0).cross(dir).normalize();
        vx = dir.x + (_basis.x * Math.cos(a) + (dir.y * _basis.z - dir.z * _basis.y) * Math.sin(a)) * t;
        vy = dir.y + (_basis.y * Math.cos(a) + (dir.z * _basis.x - dir.x * _basis.z) * Math.sin(a)) * t + upBias;
        vz = dir.z + (_basis.z * Math.cos(a) + (dir.x * _basis.y - dir.y * _basis.x) * Math.sin(a)) * t;
      }
      const vl = Math.hypot(vx, vy, vz) || 1;
      const sp = speed * (0.35 + Math.random() * 0.95);
      const warm = 0.82 + Math.random() * 0.36;        // 明暗抖动，避免整批同色
      pool.spawn(
        pos.x + (Math.random() - 0.5) * jitter,
        pos.y + (Math.random() - 0.5) * jitter,
        pos.z + (Math.random() - 0.5) * jitter,
        vx / vl * sp, vy / vl * sp, vz / vl * sp,
        Math.min(1, _c1.r * warm), Math.min(1, _c1.g * warm), Math.min(1, _c1.b * warm),
        life * (0.55 + Math.random() * 0.8),
        size * (0.6 + Math.random() * 0.9), alpha,
        gravity, drag, growth, fadePow);
    }
  }
  function emitDebris(pos, dir, count, speed, color, o = EMPTY_OPTS) {
    count = Math.floor(clampN(count, 0, 2048, 0));
    if (count <= 0) return;
    speed = clampN(speed, 0, 120, 6); color = fin(color, 0x9a8d7c);
    const spread = clampN(o.spread, 0, 4, 1.1), base = clampN(o.size, 0, 2, 0.07);
    const dLife = clampN(o.life, 0.01, 10, 0.9), dGrav = clampN(o.gravity, -40, 40, 9.5);
    const dBounce = clampN(o.bounce, 0, 1, 0.25), dGround = clampN(o.groundY, -50, 100, 0);
    for (let i = 0; i < count; i++) {
      const t = Math.tan(Math.min(spread, 1.45)) * Math.sqrt(Math.random());
      const a = Math.random() * Math.PI * 2;
      _basis.set(Math.abs(dir.y) > 0.9 ? 1 : 0, Math.abs(dir.y) > 0.9 ? 0 : 1, 0).cross(dir).normalize();
      let vx = dir.x + (_basis.x * Math.cos(a) + (dir.y * _basis.z - dir.z * _basis.y) * Math.sin(a)) * t;
      let vy = dir.y + (_basis.y * Math.cos(a) + (dir.z * _basis.x - dir.x * _basis.z) * Math.sin(a)) * t;
      let vz = dir.z + (_basis.z * Math.cos(a) + (dir.x * _basis.y - dir.y * _basis.x) * Math.sin(a)) * t;
      const vl = Math.hypot(vx, vy, vz) || 1, sp = speed * (0.4 + Math.random() * 0.9);
      const s = base * (0.55 + Math.random() * 1.1);
      const elong = o.splinter ? 2.6 : 1;              // 木屑/玻璃碴拉长
      debris.spawn(pos.x, pos.y, pos.z, vx / vl * sp, vy / vl * sp, vz / vl * sp,
        color, dLife * (0.6 + Math.random() * 0.7),
        s, s * (o.splinter ? 0.35 : 0.8), s * elong,
        dGrav, dBounce, dGround);
    }
  }

  // ---- burst：与 game.js 同签名 (pos,color,n,speed)，opts 可选增强
  function burst(pos, color, n = 16, speed = 7, opts = EMPTY_OPTS) {
    if (disposed) return false;
    readVec(pos, _v1);
    const dir = opts.dir ? readVec(opts.dir, _v2).normalize() : _v2.set(0, 1, 0);
    if (!(n > 0)) return true;                          // n=0/负/NaN 不发 (此前恒发 2)
    const pool = opts.kind === 'dust' || opts.kind === 'smoke' ? dust : sparks;
    emit(pool, _v1, dir, scaled(n, n >= 2 ? 2 : 1), speed, color, eo(
      opts.spread ?? Math.PI, opts.life ?? 0.8,
      opts.size ?? (pool === dust ? 0.55 : 0.2),
      opts.alpha ?? (pool === dust ? 0.4 : 0.95),
      opts.gravity ?? (pool === dust ? -0.6 : 9),
      opts.drag ?? (pool === dust ? 1.6 : 0.5),
      opts.growth ?? (pool === dust ? 2.2 : 0),
      opts.upBias ?? 0.35, opts.jitter ?? 0.1));
    return true;
  }

  // ---- 枪口：多层火焰 + 烟 + 火花 + 预算光
  // opts: { position, direction, weapon(下标|id), parent(camera 时 position 为
  //         相机空间，与现有 muzzleFlash.position 一致), scale, ads, light=true }
  function muzzleFlash(opts = EMPTY_OPTS) {
    if (disposed) return false;
    const prof = weaponProfile(opts.weapon ?? 0);
    const rig = muzzleRigs[muzzleCursor++ % CAP.muzzleRigs];
    const parent = opts.parent || root;
    if (rig.group.parent !== parent) parent.add(rig.group);
    readVec(opts.position, _v1);
    rig.group.position.copy(_v1);
    const dir = opts.direction ? readVec(opts.direction, _v2).normalize() : _v2.copy(NEG_Z);
    if (dir.lengthSq() < 0.5) dir.copy(NEG_Z);
    rig.group.quaternion.setFromUnitVectors(NEG_Z, dir);
    rig.group.rotateZ(Math.random() * Math.PI * 2);   // 星芒随机滚转，每发不同
    const scale = prof.scale * clampN(opts.scale, 0.05, 4, 1) * (opts.ads ? 0.8 : 1)
                * (0.88 + Math.random() * 0.3);
    rig.baseScale = scale; rig.age = 0; rig.life = prof.life;
    rig.flicker = 0.85 + Math.random() * 0.3;
    rig.group.scale.setScalar(scale * 0.7);            // 起手小，update 中胀开
    rig.group.visible = true;
    for (let i = 0; i < rig.mats.length; i++) {
      rig.mats[i].color.set(prof.colors[rig.layers[i]]);
      rig.mats[i].opacity = rig.mats[i].userData.baseOp;
    }
    for (const cone of rig.cones)                      // 每枪焰长/焰宽不同
      cone.scale.set(cone.userData.rad * prof.width, cone.userData.len * prof.len,
                     cone.userData.rad * prof.width);
    for (const t of rig.tongues) t.visible = qcfg.detail >= 2;
    // 烟与火花走世界空间：parent 为 camera 时把枪口位姿换算到世界
    let worldPos = _v1, worldDir = dir;
    if (parent !== root) {
      parent.updateWorldMatrix(true, false);
      worldPos = _v3.copy(_v1).applyMatrix4(parent.matrixWorld);
      worldDir = _wdir.copy(dir).applyQuaternion(parent.getWorldQuaternion(_q1)).normalize();
    }
    const smokeN = scaled(prof.smoke, prof.smoke > 1 ? 1 : 0);
    if (smokeN) emit(dust, worldPos, worldDir, smokeN, 1.5, prof.smokeColor,
      eo(0.5, 0.85, 0.13, 0.3, -0.55, 2.4, 3.2, 0.12, undefined, 1.1));
    const sparkN = scaled(prof.sparks, 2);
    emit(sparks, worldPos, worldDir, sparkN, 5.5, prof.colors[1],
      eo(0.42, 0.16, 0.05, 0.95, 3.5, 1.2));
    if (opts.light !== false)
      lights.request(_v1, parent, prof.light, prof.lightI * (opts.ads ? 0.8 : 1),
                     18, prof.life * 1.6, 1, 0.12);
    return true;
  }

  // ---- 爆炸：火球/冲击波/碎屑/烟尘/动态光（同 game.js explosionFx 签名）
  // opts: { kind:'fire|ice|venom|honey|coffee|sun|eagle', color, groundY, light }
  function explosionFx(pos, scale = 1, opts = EMPTY_OPTS) {
    if (disposed) return false;
    readVec(pos, _v1);
    const kind = own(EXPLOSION_KINDS, opts.kind) || EXPLOSION_KINDS.fire;
    scale = clampN(scale, 0, 4, 1);
    const rig = explosionRigs[explosionCursor++ % CAP.explosionRigs];
    rig.age = 0; rig.life = 0.62; rig.scale = scale; rig.kind = kind;
    rig.groundY = clampN(opts.groundY, -50, 100, 0);
    rig.group.position.copy(_v1); rig.group.visible = true;
    rig.ball.material.color.set(fin(opts.color, kind.ball));
    rig.core.material.color.set(kind.core);
    rig.shell.material.color.set(kind.ring);
    rig.ring.material.color.set(kind.ring);
    rig.pillar.material.color.set(fin(opts.color, kind.ball));
    rig.ball.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    rig.core.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    rig.shell.visible = rig.pillar.visible = qcfg.detail >= 1;
    rig.ring.position.set(0, rig.groundY - _v1.y + 0.12, 0);
    rig.pillar.position.set(0, 1.6 * scale, 0);
    // 火花 + 实体碎屑 + 上升烟柱 + 地面尘环，四层分离（旧版只有一层 burst）
    _v2.set(0, 1, 0);
    emit(sparks, _v1, _v2, scaled(46 * scale, 8), 11 * Math.sqrt(scale), kind.spark,
      eo(Math.PI, 0.65, 0.17, 0.95, 7.5, 0.7, undefined, 0.5, 0.7 * scale));
    emitDebris(_v1, _v2, scaled(20 * scale, 4), 8.5 * Math.sqrt(scale), kind.debris,
      do_(1.25, 1.15, 0.11 * Math.cbrt(scale), 10.5, 0.32, rig.groundY));
    emit(dust, _v1, _v2, scaled(16 * scale, 4), 2.6, kind.smoke,
      eo(0.85, 1.7, 1.15 * scale, 0.42, -1.5, 1.5, 2.6, 0.9, 0.9 * scale, 1.15));
    _v3.set(_v1.x, rig.groundY + 0.35, _v1.z);
    emit(dust, _v3, _v2, scaled(14 * scale, 3), 6.5 * Math.sqrt(scale), kind.dust,
      eo(1.35, 1.05, 0.85 * scale, 0.34, 0.4, 2.1, 2.4, -0.55, 0.5 * scale, 1.2));
    if (opts.light !== false)
      lights.request(_v3.set(_v1.x, _v1.y + 1.2, _v1.z), root, kind.light,
                     175 * scale, 44, 0.5, 3, 0.18);
    return true;
  }

  // ---- 命中：按材质分火花/碎屑/粉尘；opts {weapon, dir(入射方向), power,
  //      decal:true 同时留弹孔, groundY, light:金属命中闪光}
  function impactFx(point, normal, mat = 'concrete', opts = EMPTY_OPTS) {
    if (disposed) return false;
    readVec(point, _v1);
    const n = normal ? readVec(normal, _v2).normalize() : _v2.set(0, 1, 0);
    if (n.lengthSq() < 0.5) n.set(0, 1, 0);
    const prof = own(FX_MATERIAL_PROFILES, mat) || DEFAULT_MAT;
    const power = clampN(opts.power, 0, 4, 1), wi = weaponIndex(opts.weapon ?? 0);
    // 反射方向（金属/玻璃火花沿镜面溅射更真实）；无入射方向时用法线
    const refl = _refl.copy(n);
    if (opts.dir) {
      refl.copy(readVec(opts.dir, refl)).normalize();
      refl.addScaledVector(n, -2 * refl.dot(n)).normalize();
      refl.lerp(n, 0.35).normalize();
    }
    const energy = wi === 3 || wi === 4;
    const sparkCol = wi === 3 ? 0x7ae0ff : wi === 4 ? 0xa8e6ff : prof.spark[0];
    if (prof.spark[1] > 0 || energy)
      emit(sparks, _v1, refl, scaled(Math.max(prof.spark[1], energy ? 7 : 0) * power, 2),
        (prof.spark[2] || 4) * power, sparkCol, eo(
          mat === 'metal' ? 0.55 : 0.95, mat === 'metal' ? 0.42 : 0.34,
          0.055, 0.95, prof.gravity * 0.85, 0.35));
    if (prof.debris[1] > 0)
      emitDebris(_v1, n, scaled(prof.debris[1] * power, 1), prof.debris[2] * power,
        prof.debris[0], do_(1.05, 0.85, 0.055, prof.gravity, prof.bounce,
          clampN(opts.groundY, -50, 100, 0), !!prof.splinter));
    if (prof.dust[1] > 0)
      emit(dust, _v1, n, scaled(prof.dust[1] * power, 1), prof.dust[2] * power,
        prof.dust[0], eo(1.15, 0.75, 0.3, 0.36,
          mat === 'snow' || mat === 'ice' ? 1.2 : -0.25,
          2.0, 2.0, undefined, undefined, 1.15));
    if (prof.ember)                                     // 焦土命中额外余烬上飘
      emit(sparks, _v1, n, scaled(4 * power, 1), 1.1, 0xff8a2a,
        eo(0.7, 0.9, 0.05, 0.9, -1.6, 1.4));
    if (opts.light && (mat === 'metal' || energy))
      lights.request(_v1, root, sparkCol, 14 * power, 9, 0.14, 2, 0);
    if (opts.decal) spawnBulletHole(_v1, n, mat, opts);
    return true;
  }

  // ---- 弹孔增强：图集变体/椭圆拉伸/材质染色/激光余烬（同 game.js 签名）
  function spawnBulletHole(point, normal, mat = 'concrete', opts = EMPTY_OPTS) {
    if (disposed) return false;
    readVec(point, _v1);
    const n = normal ? readVec(normal, _v2).normalize() : _v2.set(0, 1, 0);
    if (n.lengthSq() < 0.5) n.set(0, 1, 0);
    const prof = own(FX_MATERIAL_PROFILES, mat) || DEFAULT_MAT;
    const wi = weaponIndex(opts.weapon ?? 0);
    const cap = Math.min(qcfg.decals, CAP.decals);
    const idx = decalIdx % cap;
    const size = clampN(opts.size, 0.01, 2, WEAPON_HOLE_SIZE[wi] ?? 0.17) * prof.decal[1]
               * (0.85 + Math.random() * 0.4);
    _q1.setFromUnitVectors(Z_AXIS, n);
    _q1.multiply(_q2.setFromAxisAngle(Z_AXIS, Math.random() * Math.PI * 2));
    _v3.copy(_v1).addScaledVector(n, 0.035);
    _m1.compose(_v3, _q1, _s1.set(size, size * (0.82 + Math.random() * 0.36), 1));
    decals.setMatrixAt(idx, _m1);
    const do4 = idx * 4;
    decalData[do4] = time;
    decalData[do4 + 1] = wi === 3 ? 1 : wi === 4 ? 2
      : mat === 'metal' ? 3 : mat === 'wood' ? 4 : mat === 'glass' ? 5 : 0;
    decalData[do4 + 2] = (Math.random() * 4) | 0;
    decalData[do4 + 3] = Math.random();
    decalIdx++; decalTotal++;
    decals.count = Math.min(decalTotal, cap);
    decals.instanceMatrix.needsUpdate = true;
    decalGeo.attributes.aData.needsUpdate = true;
    return true;
  }
  function resetBulletHoles() {
    decalIdx = 0; decalTotal = 0; decals.count = 0;
  }

  // ---- 地面尘土/烟雾团（脚步、落地、Boss 踏步、技能落地）
  function dustPuff(pos, scale = 1, color = 0xa88a6c, opts = EMPTY_OPTS) {
    if (disposed) return false;
    scale = clampN(scale, 0, 4, 1); color = fin(color, 0xa88a6c);
    readVec(pos, _v1); _v2.set(0, 1, 0);
    emit(dust, _v1, _v2, scaled(9 * scale, 2), 2.4 * Math.sqrt(scale), color, eo(
      1.3, opts.life ?? 0.95, 0.62 * scale, opts.alpha ?? 0.32, 0.3, 2.2, 2.4,
      -0.4, 0.55 * scale, 1.2));
    return true;
  }
  function smokePuff(pos, scale = 1, color = 0x8a8078, opts = EMPTY_OPTS) {
    if (disposed) return false;
    scale = clampN(scale, 0, 4, 1); color = fin(color, 0x8a8078);
    readVec(pos, _v1); _v2.set(0, 1, 0);
    emit(dust, _v1, _v2, scaled(7 * scale, 2), 1.3, color, eo(
      0.8, opts.life ?? 1.8, 0.8 * scale, opts.alpha ?? 0.38, -1.1, 1.4, 2.8,
      0.8, 0.4 * scale, 1.1));
    return true;
  }

  // ---- 环境氛围：setAmbient({stage, weather, intensity, enabled})
  function setAmbient(opts = EMPTY_OPTS) {
    if (typeof opts === 'number') opts = { stage: opts };
    if (opts.stage !== undefined) {
      ambient.stage = own(FX_STAGE_AMBIENT, opts.stage) ? opts.stage : 1;
      ambient.profile = FX_STAGE_AMBIENT[ambient.stage];
      ambient.placed = false;                            // 换关重铺，避免旧关微粒残留
    }
    if (opts.weather !== undefined) ambient.weather = opts.weather;
    if (opts.intensity !== undefined) ambient.intensity = clampN(opts.intensity, 0, 3, 1);
    if (opts.enabled !== undefined) ambient.enabled = !!opts.enabled;
    ambGeo.setDrawRange(0, ambient.enabled ? qcfg.ambient : 0);
    // 颜色/尺寸按档案刷新（仅 setAmbient 时写，不进每帧）
    _c1.set(ambient.profile.color);
    for (let i = 0; i < CAP.ambient; i++) {
      ambCol[i * 3] = _c1.r; ambCol[i * 3 + 1] = _c1.g; ambCol[i * 3 + 2] = _c1.b;
      ambSize[i] = ambient.profile.size * ambSeed[i * 4 + 2];
    }
    ambGeo.attributes.aColor.needsUpdate = true;
    ambGeo.attributes.aSize.needsUpdate = true;
    return ambient.profile;
  }

  function updateAmbient(dt, focus) {
    if (!ambient.enabled || !qcfg.ambient) return;
    const fx = clampN(focus ? focus.x : camera?.position.x, -500, 500, 0);
    const fz = clampN(focus ? focus.z : camera?.position.z, -500, 500, 0);
    if (!ambient.placed || Math.hypot(fx - ambient.centerX, fz - ambient.centerZ) > 70) {
      for (let i = 0; i < CAP.ambient; i++) {           // 焦点跳变（换关/出生）整池重铺
        ambPos[i * 3] = fx + (Math.random() - 0.5) * 64;
        ambPos[i * 3 + 1] = Math.random() * 14;
        ambPos[i * 3 + 2] = fz + (Math.random() - 0.5) * 64;
      }
      ambient.centerX = fx; ambient.centerZ = fz; ambient.placed = true;
    }
    const prof = ambient.profile;
    const storm = ambient.weather === 'storm', dustW = ambient.weather === 'dust';
    const windX = prof.drift * (storm ? 5.5 : dustW ? 3.2 : 1);
    const windZ = prof.drift * 0.4 * (storm ? 3 : 1);
    const alphaBase = prof.alpha * ambient.intensity
      * (ambient.weather === 'fog' ? 0.55 : storm ? 0.75 : 1);
    const n = qcfg.ambient;
    for (let i = 0; i < n; i++) {
      const o3 = i * 3, o4 = i * 4, sp = ambSeed[o4 + 1];
      ambPos[o3] += (windX * sp + Math.sin(time * 0.7 + ambSeed[o4]) * 0.22) * dt;
      ambPos[o3 + 1] += (prof.rise * sp + Math.sin(time * 0.5 + ambSeed[o4] * 2) * 0.08) * dt;
      ambPos[o3 + 2] += (windZ * sp + Math.cos(time * 0.6 + ambSeed[o4]) * 0.22) * dt;
      if (ambPos[o3] - fx > 32) ambPos[o3] -= 64; else if (ambPos[o3] - fx < -32) ambPos[o3] += 64;
      if (ambPos[o3 + 2] - fz > 32) ambPos[o3 + 2] -= 64;
      else if (ambPos[o3 + 2] - fz < -32) ambPos[o3 + 2] += 64;
      if (ambPos[o3 + 1] > 15) ambPos[o3 + 1] = 0.2;
      else if (ambPos[o3 + 1] < 0.1) ambPos[o3 + 1] = 14;
      const dx = ambPos[o3] - fx, dz = ambPos[o3 + 2] - fz;
      const distFade = Math.max(0, 1 - Math.hypot(dx, dz) / 34);
      ambAlpha[i] = alphaBase * ambSeed[o4 + 3] * distFade
        * (0.72 + 0.28 * Math.sin(time * 1.7 + ambSeed[o4] * 3));
    }
    ambGeo.attributes.position.needsUpdate = true;
    ambGeo.attributes.aAlpha.needsUpdate = true;
  }

  // ---- 每帧驱动：update(dt, focusPos?) focus 供环境微粒环绕（传 G.pos）
  function update(dt, focus) {
    if (disposed) return;
    dt = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 0.05) : 0; // 卡顿帧不让特效跳变; 字符串等毒 dt 不使时钟 NaN 池永不回收
    time += dt;
    decalMat.uniforms.uTime.value = time;
    sparks.update(dt); dust.update(dt); debris.update(dt);
    lights.update(dt, time);
    for (const rig of muzzleRigs) {
      if (rig.life <= 0) continue;
      rig.age += dt;
      const k = rig.age / rig.life;
      if (k >= 1) { rig.life = 0; rig.group.visible = false; continue; }
      const pop = 0.7 + 0.45 * Math.min(1, k * 3);      // 快速胀开后收尾
      rig.group.scale.setScalar(rig.baseScale * pop * (1 - Math.max(0, k - 0.55) * 0.8));
      const fade = Math.pow(1 - k, 1.25) * rig.flicker;
      for (const m of rig.mats) m.opacity = m.userData.baseOp * fade;
    }
    for (const rig of explosionRigs) {
      if (rig.life <= 0) continue;
      rig.age += dt;
      const k = rig.age / rig.life;
      if (k >= 1) { rig.life = 0; rig.group.visible = false; continue; }
      const s = rig.scale, ease = 1 - Math.pow(1 - Math.min(1, k * 1.6), 3);
      const ballR = 1.55 * s * (0.35 + ease * 1.15);
      rig.ball.scale.setScalar(ballR);
      rig.ball.rotation.y += dt * 2.4; rig.ball.rotation.x += dt * 1.3;
      rig.ball.material.opacity = 0.6 * Math.pow(1 - k, 1.5);
      _c1.set(rig.kind.core).lerp(_c2.set(rig.kind.ball), Math.min(1, k * 2.2));
      rig.core.material.color.copy(_c1);                // 白热 -> 橙红冷却
      rig.core.scale.setScalar(0.9 * s * (0.3 + ease * 1.05));
      rig.core.rotation.y -= dt * 3.1;
      rig.core.material.opacity = 0.95 * Math.pow(1 - k, 1.9);
      const wave = 1 + ease * 7.2 * s;                  // 冲击波环+壳同步扩张
      rig.ring.scale.set(wave, wave, 1);
      rig.ring.material.opacity = 0.55 * Math.pow(1 - k, 1.6);
      rig.shell.scale.setScalar(0.8 * s + ease * 4.6 * s);
      rig.shell.material.opacity = 0.16 * Math.pow(1 - k, 2);
      rig.pillar.scale.set(s * (0.7 + ease * 0.7), 4.4 * s * (0.4 + ease * 0.75),
                           s * (0.7 + ease * 0.7));
      rig.pillar.material.opacity = 0.2 * Math.pow(1 - k, 1.4);
    }
    updateAmbient(dt, focus);
  }

  // 进关预热: 爆炸/枪口 rig 平时 visible=false, compileAsync 不编译不可见物体,
  // 首次爆炸/开枪才编译着色器+上传几何=首放卡顿。加载期地下点亮一帧后收起。
  function warmup(on) {
    for (const rig of explosionRigs) { rig.group.visible = !!on;
      if (on) { rig.group.position.set(0, -60, 0); rig.group.scale.setScalar(1);
        for (const m of [rig.ball, rig.core, rig.shell, rig.ring, rig.pillar]) {
          m.visible = true; m.material.opacity = 0.01; m.scale.setScalar(1);
          m.frustumCulled = false; }
        rig.ring.rotation.x = -Math.PI / 2; }
      else for (const m of [rig.ball, rig.core, rig.shell, rig.ring, rig.pillar])
        m.frustumCulled = true; }
    for (const rig of muzzleRigs) { rig.group.visible = !!on;
      if (on) { if (rig.group.parent !== root) root.add(rig.group);
        rig.group.position.set(0, -60, 0); rig.group.scale.setScalar(1);
        rig.group.traverse(o => { o.frustumCulled = false;
          if (o.material) o.material.opacity = 0.01; }); }
      else rig.group.traverse(o => { o.frustumCulled = true; }); }
  }

  function clear() {                                     // 清瞬态特效（保留弹孔/环境）
    sparks.clear(); dust.clear(); debris.clear(); lights.clear();
    for (const rig of muzzleRigs) { rig.life = 0; rig.group.visible = false; }
    for (const rig of explosionRigs) { rig.life = 0; rig.group.visible = false; }
  }
  function reset() { clear(); resetBulletHoles(); }

  function stats() {
    let muzzle = 0, explosion = 0;
    for (const r of muzzleRigs) if (r.life > 0) muzzle++;
    for (const r of explosionRigs) if (r.life > 0) explosion++;
    return { quality: qualityName, particleScale, time,
      sparks: sparks.active, dust: dust.active, debris: debris.active,
      decals: decals.count, decalTotal, ambient: ambient.enabled ? qcfg.ambient : 0,
      muzzleRigs: muzzle, explosionRigs: explosion,
      lightsUsed: lights.used, lightBudget: lights.budget,
      drawCalls: 5 + muzzle * (qcfg.detail >= 2 ? 10 : 6) + explosion * 5 };
  }

  function dispose() {
    if (disposed) return;
    disposed = true; clear();
    for (const rig of muzzleRigs) rig.group.parent?.remove(rig.group);
    lights.dispose();
    sparks.dispose(); dust.dispose(); debris.dispose();
    for (const o of disposables) o.dispose?.();
    disposables.clear();
    root.parent?.remove(root);
  }

  setQuality(options.quality ?? 'high');
  if (options.particleScale !== undefined) {
    particleScale = clampN(options.particleScale, 0.1, 1.3, particleScale);
  }
  setViewport(options.viewportHeight ?? 900, options.pixelRatio ?? 1);
  setAmbient({ stage: options.stage ?? 1, weather: options.weather ?? 'sunny',
               enabled: options.ambient !== false });

  return {
    root, update, clear, reset, dispose, stats, warmup,
    setQuality, setViewport, setAmbient,
    burst, muzzleFlash, explosionFx, impactFx,
    spawnBulletHole, resetBulletHoles, dustPuff, smokePuff,
    // 语义别名（集成方按喜好选名）
    muzzle: muzzleFlash, explosion: explosionFx, hitFx: impactFx,
    get quality() { return qualityName; },
    get particleScale() { return particleScale; },
    get decalCount() { return decals.count; },
    get disposed() { return disposed; },
  };
}
export default createFxDetail;
