// 3A phase 4 — map environment detail layer (independent overlay).
//
// enhanceSceneDetail(stage, group, colliders?, opts?) adds, per stage theme:
//   * ruined facade fragments BEYOND the play bounds (|coord| >= 86, bounds
//     is 83.5): window/door frames, sills, lintels, shutters, broken
//     parapets/roofs, cornices/eaves, pilasters, theme extras (awnings,
//     hex windows, columns, icicles, snow caps, banners, chimneys...)
//   * ground micro-detail: instanced rubble / debris planks / shards,
//     crack decals, puddles (wet clearcoat in browser), craters
//   * instanced vegetation / wreckage tufts (reeds, frost grass, flowers,
//     dry shrubs, ash weeds) kept OUT of the centre lane and flank lanes
//   * far skyline ring (110-155 m) for depth layers in the fog
//   * dynamic dust + smoke Points pools, driven via group.userData.update
//
// Guarantees:
//   * never mutates `colliders` (read-only rejection test for placements)
//   * nothing upright taller than 0.18 m inside centre lane |x|<19 or
//     flank lanes 26<|x|<43; tall architecture only outside the bounds,
//     so centre/flank/alley routes can never be blocked or walked through
//   * deterministic (seeded per stage), pooled: ~14 draw calls total
//     (merged-by-material facade + InstancedMesh pools + 2 Points systems)
//   * no static import of materials.js (it touches `document` at module
//     scope and would crash Node tooling): PBR mats are loaded with a
//     guarded dynamic import in the browser, plain palette elsewhere.
//
// Integration (either place works; call BEFORE grimify if you want the
// detail darkened together with the rest of the stage):
//   import { enhanceSceneDetail } from './models/scene-detail.js?v=...';
//   const detail = enhanceSceneDetail(G.stage, stage.group, stage.colliders,
//                                     { quality });        // optional
//   // per frame: detail.userData.update(dt, elapsed);
//   // on stage teardown: detail.userData.dispose();
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Browser-only PBR materials (same ?v= as the scene modules so the module
// instance + texture cache are shared, not duplicated).
let PBR = null;
if (typeof document !== 'undefined') {
  try { PBR = await import('../materials.js?v=20261226-1509'); } catch { PBR = null; }
}

export const DETAIL_BOUNDS = 83.5;          // play-area half extent
export const DETAIL_FACADE_MIN = 86;        // tall detail stays beyond this
export const DETAIL_LANES = { centre: 19, flankIn: 26, flankOut: 43 };
export const SCENE_DETAIL_THEMES = {
  1: '腊味工厂', 2: '咖啡都市', 3: '危险沼泽', 4: '雪域森林基地',
  5: '蜂蜜城废墟', 6: '永恒太阳城', 7: '冰封帝国',
};

// Per-stage palette + behaviour. Colours are pre-grimified (dark, desat)
// so the layer also reads correctly when added after grimify().
const THEMES = {
  1: { wall: 0x6e4a38, wallTex: 'brick', trim: 0x4a382a, roof: 0x54402e, roofTex: 'rustmetal',
       glass: 0x232a2c, lit: 0xd89a4a, ground: 0x5c4c3a, rubble: 0x6b5a48, tuft: 0x5a5c38,
       puddle: 0x4a4238, dust: 0xc9a878, smoke: 0x8a7a68, wind: [0.7, 0.25], rise: 0.12,
       puddles: 30, craters: 10, tufts: 260, height: [13, 24], extra: 'chimney' },
  2: { wall: 0x5e5348, wallTex: 'concrete', trim: 0x3c362f, roof: 0x38322c, roofTex: 'concrete',
       glass: 0x27313a, lit: 0xe0aa5e, ground: 0x403c38, rubble: 0x5c554c, tuft: 0x4c5238,
       puddle: 0x46525c, dust: 0xb8a888, smoke: 0x7d7264, wind: [0.9, 0.2], rise: 0.1,
       puddles: 44, craters: 16, tufts: 200, height: [18, 34], extra: 'awning' },
  3: { wall: 0x5a4a34, wallTex: 'wood', trim: 0x3e3222, roof: 0x6b5a34, roofTex: 'cloth',
       glass: 0x1e2c22, lit: 0xc8b060, ground: 0x3e4a30, rubble: 0x4e4434, tuft: 0x4a6b34,
       puddle: 0x3d5c46, dust: 0xa8bc92, smoke: 0x93a487, wind: [0.45, 0.3], rise: 0.05,
       puddles: 52, craters: 4, tufts: 470, height: [8, 15], extra: 'thatch' },
  4: { wall: 0x5c6066, wallTex: 'concrete', trim: 0x3a4046, roof: 0x4a5058, roofTex: 'rustmetal',
       glass: 0x2c3e4a, lit: 0xd8c898, ground: 0xb9c9d4, rubble: 0x8fa2ae, tuft: 0x5e7263,
       puddle: 0x9fc6dc, dust: 0xe8f2f8, smoke: 0xb9c9d4, wind: [1.5, 0.4], rise: -0.25,
       puddles: 34, craters: 8, tufts: 380, height: [10, 20], extra: 'snowcap', snow: true },
  5: { wall: 0x7a5c34, wallTex: 'brick', trim: 0x54401f, roof: 0x6b4a26, roofTex: 'wood',
       glass: 0x3a2c16, lit: 0xf0b84a, ground: 0x6b5836, rubble: 0x7d6a44, tuft: 0x7a7a34,
       puddle: 0xc98a2a, dust: 0xf2dc9a, smoke: 0xcbb27e, wind: [0.6, 0.35], rise: 0.18,
       puddles: 30, craters: 12, tufts: 390, height: [14, 27], extra: 'hex' },
  6: { wall: 0x9a7c52, wallTex: 'concrete', trim: 0x74603e, roof: 0x8a6c42, roofTex: 'concrete',
       glass: 0x33281a, lit: 0xffc85e, ground: 0x8a6f4a, rubble: 0x967c54, tuft: 0x8a7434,
       puddle: 0x8a6f4a, dust: 0xe0aa6a, smoke: 0xd8b083, wind: [1.1, 0.3], rise: 0.55,
       puddles: 0, craters: 20, tufts: 300, height: [15, 26], extra: 'columns', dry: true },
  7: { wall: 0x4c525c, wallTex: 'concrete', trim: 0x2e343c, roof: 0x363e48, roofTex: 'rustmetal',
       glass: 0x22303e, lit: 0xe8d8a8, ground: 0xc2d2de, rubble: 0x93a7b5, tuft: 0x66766e,
       puddle: 0xa9cede, dust: 0xe8f2f8, smoke: 0xaebfcc, wind: [1.7, 0.5], rise: -0.3,
       puddles: 36, craters: 10, tufts: 240, height: [16, 28], extra: 'palace', snow: true },
};

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// ---- merged-geometry batch (facade fragments, one mesh per material) ----
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(),
      _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
class Batch {
  constructor() { this.byMat = new Map(); }
  add(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = null) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    _e.set(rx, ry, rz); _q.setFromEuler(_e); _v.set(x, y, z);
    _m4.compose(_v, _q, _s);
    if (parent) _m4.premultiply(parent);
    g.applyMatrix4(_m4);
    for (const k of Object.keys(g.attributes))
      if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) {
      const n = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    }
    const wp = new THREE.Vector3().setFromMatrixPosition(_m4);
    const key = mat.uuid + '|' + Math.floor(wp.x / 56) + ',' + Math.floor(wp.z / 56); // 分区: 整圈立面合并永不裁剪
    if (!this.byMat.has(key)) this.byMat.set(key, { mat, geos: [] });
    this.byMat.get(key).geos.push(g);
  }
  box(mat, w, h, d, x, y, z, rx, ry, rz, parent) {
    this.add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz, parent);
  }
  cyl(mat, rt, rb, h, seg, x, y, z, rx, ry, rz, parent) {
    this.add(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, rx, ry, rz, parent);
  }
  build(parentGroup) {
    let tris = 0;
    for (const { mat, geos } of this.byMat.values()) {
      const merged = mergeGeometries(geos, false);
      geos.forEach(g => g.dispose());
      if (!merged) continue;
      tris += merged.attributes.position.count / 3;
      const m = new THREE.Mesh(merged, mat);
      m.castShadow = false; m.receiveShadow = false; // beyond shadow camera
      m.matrixAutoUpdate = false;
      parentGroup.add(m);
    }
    this.byMat.clear();
    return tris;
  }
}

function instanced(geo, mat, list, { cast = false, recv = true, colors = null } = {}) {
  const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(),
        e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  list.forEach((p, i) => {
    e.set(p.rx || 0, p.ry || 0, p.rz || 0); q.setFromEuler(e);
    v.set(p.x, p.y, p.z); sc.set(p.sx ?? p.s ?? 1, p.sy ?? p.s ?? 1, p.sz ?? p.s ?? 1);
    m4.compose(v, q, sc); im.setMatrixAt(i, m4);
    if (colors) im.setColorAt(i, colors(p, i));
  });
  im.count = list.length;
  im.castShadow = cast; im.receiveShadow = recv;
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.frustumCulled = false; // spread over the whole map; culling saves nothing
  return im;
}

let _softDot = null;
function softDotTexture() {
  if (_softDot || typeof document === 'undefined') return _softDot;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.32)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  _softDot = new THREE.CanvasTexture(c);
  return _softDot;
}

export function enhanceSceneDetail(stage, group, colliders, opts = {}) {
  if (colliders && !Array.isArray(colliders)) { opts = colliders; colliders = null; }
  const st = Math.min(7, Math.max(1, stage | 0 || 1));
  const T = THEMES[st];
  const qScale = { low: 0.45, medium: 0.75, high: 1, ultra: 1.25 }[opts.quality] ?? 1;
  const density = Math.max(0.15, Math.min(1.6, (opts.density ?? 1) * qScale));
  const rnd = mulberry32(st * 7919 + 20261215);
  const rr = (a, b) => a + rnd() * (b - a);
  const pick = arr => arr[(rnd() * arr.length) | 0];

  // replace any previous detail layer for this stage (idempotent re-call)
  const name = `scene-detail-${st}`;
  const prev = group.getObjectByName(name);
  if (prev) { group.remove(prev); prev.userData.dispose?.(); }

  const root = new THREE.Group();
  root.name = name;
  const ownedMats = [], ownedGeos = [];
  const std = (color, rough = 0.9, extra = {}) => {
    const m = new THREE.MeshStandardMaterial(
      { color, roughness: rough, envMapIntensity: 0.28, ...extra });
    ownedMats.push(m); return m;
  };
  const pbrMat = (texName, color, rx = 3, ry = 2) => {
    if (PBR && !opts.plain) {
      const m = PBR.pbr(texName, { rx, ry, color, bump: 0.9 });
      ownedMats.push(m); return m;
    }
    return std(color);
  };

  const MATS = {
    wall: pbrMat(T.wallTex, T.wall, 4, 2.4),
    wall2: pbrMat(T.wallTex, new THREE.Color(T.wall).multiplyScalar(0.82).getHex(), 3, 2),
    trim: std(T.trim, 0.85),
    roof: pbrMat(T.roofTex, T.roof, 3, 1.6),
    glass: std(T.glass, 0.22, { metalness: 0.45, envMapIntensity: 0.9 }),
    lit: std(T.lit, 0.5, { emissive: T.lit, emissiveIntensity: 0.55 }),
    dark: std(0x191512, 0.96),
    wood: pbrMat('wood', 0x6b5136, 1.6, 1.6),
    rust: pbrMat('rustmetal', 0x7a4a30, 2, 2),
    banner: std(st === 7 ? 0x7a1e22 : 0xc9862a, 0.88, { side: THREE.DoubleSide }),
    snow: (PBR && !opts.plain && T.snow)
      ? (() => { const m = PBR.snowMat(0xdcebf4); ownedMats.push(m); return m; })()
      : std(0xdcebf4, 0.9),
    accent: std(st === 2 ? 0x7a3a2a : st === 5 ? 0xd89a2a : T.trim, 0.8),
  };
  if (T.snow) MATS.snow.userData.bright = true;

  const stats = { stage: st, theme: SCENE_DETAIL_THEMES[st], placements: [],
                  facadeMinDist: Infinity, instances: 0, triangles: 0, drawCalls: 0 };
  const smokeEmitters = [];

  // ---------- ruined facade ring (beyond bounds, merged) ----------
  const batch = new Batch();
  const sides = [ // [x, z, ry] local +Z faces the arena centre
    [0, -91, 0], [0, 93, Math.PI], [-91, 0, Math.PI / 2], [91, 0, -Math.PI / 2],
  ];
  for (const [sx, sz, sry] of sides) {
    const sideM = new THREE.Matrix4().compose(
      new THREE.Vector3(sx, 0, sz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, sry, 0)),
      new THREE.Vector3(1, 1, 1));
    let cursor = -86;
    while (cursor < 78) {
      const w = rr(15, 26), h = rr(T.height[0], T.height[1]),
            cx = cursor + w / 2, depth = rr(2.5, 5), broken = rnd();
      cursor += w + rr(1.5, 6);
      if (rnd() < (sz > 0 ? 0.36 : 0.16)) continue; // gap in skyline (sparser behind spawn)
      const wallMat = rnd() < 0.5 ? MATS.wall : MATS.wall2;
      // main slab + side returns (reads solid from oblique angles)
      batch.box(wallMat, w, h, 1.1, cx, h / 2, 0, 0, 0, 0, sideM);
      batch.box(wallMat, 1.0, h * 0.96, depth, cx - w / 2 + 0.5, h * 0.48, -depth / 2, 0, 0, 0, sideM);
      batch.box(wallMat, 1.0, h * 0.96, depth, cx + w / 2 - 0.5, h * 0.48, -depth / 2, 0, 0, 0, sideM);
      // plinth + string courses + pilasters
      batch.box(MATS.trim, w + 0.5, 1.1, 1.5, cx, 0.55, 0.1, 0, 0, 0, sideM);
      for (let fy = 4.6; fy < h - 1.6; fy += 4.6)
        batch.box(MATS.trim, w + 0.34, 0.34, 1.34, cx, fy, 0.05, 0, 0, 0, sideM);
      for (let px = -w / 2 + 1.2; px < w / 2; px += rr(5.4, 7))
        batch.box(MATS.trim, 0.72, h - 0.8, 0.5, cx + px, h / 2, 0.62, 0, 0, 0, sideM);
      // cornice / eave (proud strip + dentil row) and snow cap
      batch.box(MATS.trim, w + 1.1, 0.55, 2.1, cx, h + 0.1, 0.35, 0, 0, 0, sideM);
      for (let px = -w / 2 + 0.6; px < w / 2; px += density < 0.65 ? 4.6 : 2.25)
        batch.box(MATS.trim, 0.85, 0.42, 0.5, cx + px, h - 0.42, 0.78, 0, 0, 0, sideM);
      if (T.snow) batch.box(MATS.snow, w + 1.15, 0.34, 2.15, cx, h + 0.52, 0.35, 0, 0, 0, sideM);
      // broken parapet / roofline: stepped surviving chunks + tilted slab
      let px = -w / 2;
      while (px < w / 2 - 1) {
        const segW = rr(2.3, 5.4), segH = rr(0.3, 1.9) * (broken > 0.45 ? 1 : 0.45);
        if (rnd() > 0.32)
          batch.box(wallMat, segW, segH, 1.0, cx + px + segW / 2, h + 0.35 + segH / 2, -0.1,
                    0, 0, rr(-0.03, 0.03), sideM);
        px += segW + rr(0.2, 1.4);
      }
      if (rnd() < 0.62) { // collapsed roof slab leaning behind the parapet
        const slabW = w * rr(0.45, 0.8);
        batch.box(MATS.roof, slabW, 0.32, rr(4, 7), cx + rr(-w / 5, w / 5),
                  h + rr(0.8, 2.2), -2.4, rr(0.24, 0.5), rr(-0.08, 0.08), rr(-0.06, 0.06), sideM);
        if (T.snow) batch.box(MATS.snow, slabW, 0.2, 3.4, cx, h + 1.7, -2.2, 0.34, 0, 0, sideM);
      }
      if (T.extra === 'thatch') // sagging thatch cone remnant
        batch.add(new THREE.ConeGeometry(w * 0.42, rr(3, 5), 9), MATS.roof,
                  cx, h + 2.1, -1.6, rr(-0.07, 0.07), 0, rr(-0.1, 0.1), sideM);
      if (T.extra === 'chimney' || T.extra === 'awning') {
        const chx = cx + rr(-w / 3, w / 3), chh = rr(3.5, 7);
        batch.cyl(MATS.rust, 0.55, 0.8, chh, 10, chx, h + chh / 2, -1.4, 0, 0, rr(-0.03, 0.03), sideM);
        batch.add(new THREE.TorusGeometry(0.62, 0.14, 6, 14), MATS.trim,
                  chx, h + chh, -1.4, Math.PI / 2, 0, 0, sideM);
        if (rnd() < 0.75) {
          const p = new THREE.Vector3(chx, h + chh + 0.4, -1.4).applyMatrix4(sideM);
          smokeEmitters.push(p);
        }
      }
      // windows: dark inset + frame trim + sill + lintel, some lit/broken/boarded
      const cols = Math.max(2, Math.floor(w / 4.4));
      for (let fy = 3.6; fy < h - 1.7; fy += 4.1) {
        for (let ci = 0; ci < cols; ci++) {
          if (rnd() < (density < 0.65 ? 0.42 : 0.16)) continue; // blown-out bay (sparser on low)
          const wx = cx - w / 2 + (ci + 0.5) * (w / cols), ww = rr(1.15, 1.55), wh = rr(1.8, 2.4);
          const kind = rnd();
          if (T.extra === 'hex') { // honeycomb window ring
            batch.add(new THREE.TorusGeometry(ww * 0.62, 0.13, 5, 6), MATS.accent,
                      wx, fy, 0.62, 0, 0, Math.PI / 6, sideM);
            batch.cyl(kind < 0.3 ? MATS.lit : MATS.glass, ww * 0.55, ww * 0.55, 0.12, 6,
                      wx, fy, 0.56, Math.PI / 2, 0, 0, sideM);
            continue;
          }
          batch.box(kind < 0.18 ? MATS.lit : kind < 0.42 ? MATS.dark : MATS.glass,
                    ww, wh, 0.14, wx, fy, 0.58, 0, 0, 0, sideM);
          batch.box(MATS.trim, ww + 0.34, 0.2, 0.3, wx, fy + wh / 2 + 0.1, 0.62, 0, 0, 0, sideM); // lintel
          batch.box(MATS.trim, ww + 0.44, 0.18, 0.46, wx, fy - wh / 2 - 0.09, 0.66, 0, 0, 0, sideM); // sill
          batch.box(MATS.trim, 0.17, wh, 0.26, wx - ww / 2 - 0.08, fy, 0.6, 0, 0, 0, sideM);
          batch.box(MATS.trim, 0.17, wh, 0.26, wx + ww / 2 + 0.08, fy, 0.6, 0, 0, 0, sideM);
          batch.box(MATS.trim, 0.09, wh, 0.2, wx, fy, 0.62, 0, 0, 0, sideM); // mullion
          if (kind >= 0.42 && kind < 0.58) // boarded up, diagonal planks
            for (let b = -1; b <= 1; b++)
              batch.box(MATS.wood, ww + 0.5, 0.3, 0.1, wx, fy + b * 0.62, 0.72,
                        0, 0, (b % 2 ? 1 : -1) * rr(0.1, 0.3), sideM);
          if (kind >= 0.58 && kind < 0.72) // hanging shutter, one side
            batch.box(MATS.wood, ww * 0.52, wh, 0.09, wx + ww * 0.72, fy - 0.15, 0.68,
                      0, rr(-0.3, 0.3), rr(-0.14, 0.14), sideM);
          if (T.snow && rnd() < 0.5)
            batch.box(MATS.snow, ww + 0.4, 0.16, 0.5, wx, fy - wh / 2 + 0.02, 0.68, 0, 0, 0, sideM);
        }
      }
      // ground-floor door / shopfront with frame, step, broken lintel
      const dx = cx + rr(-w / 4, w / 4), dw = rr(1.9, 3.2), dh = rr(3.1, 4.1);
      batch.box(MATS.dark, dw, dh, 0.16, dx, dh / 2 + 0.4, 0.58, 0, 0, 0, sideM);
      batch.box(MATS.trim, dw + 0.7, 0.42, 0.55, dx, dh + 0.72, 0.66, 0, 0, rr(-0.04, 0.04), sideM);
      batch.box(MATS.trim, 0.4, dh + 0.5, 0.5, dx - dw / 2 - 0.2, (dh + 0.5) / 2 + 0.4, 0.62, 0, 0, 0, sideM);
      batch.box(MATS.trim, 0.4, dh + 0.5, 0.5, dx + dw / 2 + 0.2, (dh + 0.5) / 2 + 0.4, 0.62, 0, 0, 0, sideM);
      batch.box(MATS.trim, dw + 1.1, 0.34, 1.5, dx, 0.17, 1.05, 0, 0, 0, sideM); // step
      if (rnd() < 0.55) // door leaf hanging ajar
        batch.box(MATS.wood, dw * 0.48, dh - 0.2, 0.1, dx - dw * 0.24, dh / 2 + 0.4, 0.78,
                  0, rr(0.35, 0.8), rr(-0.05, 0.05), sideM);
      if (T.extra === 'awning') { // cafe awning + sign board
        batch.box(MATS.accent, dw + 3.4, 0.16, 2.3, dx, dh + 1.25, 1.55, 0.42, 0, rr(-0.05, 0.05), sideM);
        batch.box(MATS.lit, dw + 2.6, 0.85, 0.22, dx, dh + 2.15, 0.72, 0, 0, rr(-0.03, 0.03), sideM);
      }
      if (T.extra === 'columns' || T.extra === 'palace') {
        const nCol = Math.max(3, Math.floor(w / 5.4));
        for (let ci = 0; ci < nCol; ci++) {
          const colx = cx - w / 2 + (ci + 0.5) * (w / nCol), colH = Math.min(h - 1.2, rr(9, 13));
          if (rnd() < 0.18) { // fallen column drum in front of the facade
            batch.cyl(MATS.trim, 0.55, 0.55, rr(2, 3.6), 10, colx, 0.55, 3.4,
                      0, rr(0, 3), Math.PI / 2, sideM);
            continue;
          }
          batch.cyl(MATS.trim, 0.5, 0.62, colH, 10, colx, colH / 2 + 0.5, 2.1, 0, 0, 0, sideM);
          batch.box(MATS.trim, 1.5, 0.5, 1.5, colx, colH + 0.75, 2.1, 0, 0, 0, sideM); // capital
          batch.box(MATS.trim, 1.6, 0.55, 1.6, colx, 0.28, 2.1, 0, 0, 0, sideM);     // base
        }
        batch.box(MATS.trim, w * 0.94, 0.8, 1.7, cx, Math.min(h - 0.6, 13.6), 2.1, 0, 0, 0, sideM);
        if (T.extra === 'columns') // sun disc motif
          batch.cyl(MATS.accent, 1.7, 1.7, 0.3, 18, cx, h - 2.6, 0.75, Math.PI / 2, 0, 0, sideM);
        if (T.extra === 'palace') // tattered banners between columns
          for (let bi = 0; bi < 3; bi++)
            batch.box(MATS.banner, 1.25, rr(3.4, 5), 0.08, cx + (bi - 1) * w / 3.4,
                      h - rr(4.4, 5.6), 0.85, rr(-0.05, 0.05), 0, rr(-0.06, 0.06), sideM);
      }
      stats.facadeMinDist = Math.min(stats.facadeMinDist, Math.hypot(sx, sz) - 3.5);
    }
  }
  stats.triangles += batch.build(root);

  // ---------- placement helpers (lane + collider rejection, read-only) ----------
  const inLane = x => Math.abs(x) < DETAIL_LANES.centre ||
    (Math.abs(x) > DETAIL_LANES.flankIn && Math.abs(x) < DETAIL_LANES.flankOut);
  const hitsCollider = (x, z, margin) => {
    if (!colliders) return false;
    for (const c of colliders) {
      if (c.r !== undefined) {
        const dx = x - c.x, dz = z - c.z, rad = c.r + margin;
        if (dx * dx + dz * dz < rad * rad) return true;
      } else { const dx = x - c.x, dz = z - c.z, cs = Math.cos(c.ry || 0), sn = Math.sin(c.ry || 0);
        if (Math.abs(dx * cs - dz * sn) < (c.hw || 0) + margin &&
            Math.abs(dx * sn + dz * cs) < (c.hd || 0) + margin) return true; }
    }
    return false;
  };
  // sample a point in the rough bands (between/around lanes) or anywhere
  function sample({ tall = false, margin = 0.6 } = {}) {
    for (let tries = 0; tries < 24; tries++) {
      let x, z = rr(-80, 80);
      if (tall) { // rough bands only: median strips + outer ground
        const band = pick([[19.5, 25.5], [43.5, 62], [19.5, 25.5], [43.5, 58]]);
        x = rr(band[0], band[1]) * (rnd() < 0.5 ? -1 : 1);
        if (rnd() < 0.22) { x = rr(-62, 62); z = pick([rr(-80, -64), rr(62, 80)]); }
      } else x = rr(-80, 80);
      if (Math.hypot(x, z - 50) < 4.5 || Math.hypot(x, z + 38) < 7) continue; // spawn / boss
      if (tall && inLane(x)) continue;
      if (hitsCollider(x, z, margin)) continue;
      return { x, z };
    }
    return null;
  }
  const scatter = (n, fn) => {
    const out = [];
    for (let i = 0; i < Math.round(n * density); i++) { const p = fn(i); if (p) out.push(p); }
    return out;
  };
  const colVar = base => {
    const c = new THREE.Color(base);
    return () => c.clone().multiplyScalar(rr(0.72, 1.18));
  };
  const addPool = (geo, mat, list, o) => {
    ownedGeos.push(geo);
    const im = instanced(geo, mat, list, o);
    root.add(im);
    stats.instances += list.length;
    stats.triangles += (geo.index ? geo.index.count : geo.attributes.position.count) / 3 * list.length;
    return im;
  };

  // ---------- ground micro-detail (all flat or <=0.18 m in lanes) ----------
  const rubbleMat = std(0xffffff, 0.95);
  const rubble = scatter(300, () => {
    const p = sample({ margin: 0.25 }); if (!p) return null;
    const s = Math.min(rr(0.14, 0.5), inLane(p.x) ? 0.24 : 0.5); // lanes: step-over only
    stats.placements.push({ x: p.x, z: p.z, h: s * 0.72, kind: 'rubble' });
    return { ...p, y: s * 0.3, s, sy: s * 0.72, ry: rr(0, 6.3), rz: rr(-0.4, 0.4) };
  });
  addPool(new THREE.IcosahedronGeometry(0.5, 0), rubbleMat, rubble,
          { colors: colVar(T.rubble) });

  const shards = scatter(130, () => {
    const p = sample({ margin: 0.2 }); if (!p) return null;
    const s = rr(0.12, 0.34);
    stats.placements.push({ x: p.x, z: p.z, h: s * 0.5, kind: 'shard' });
    return { ...p, y: s * 0.22, s, sy: s * 0.5, ry: rr(0, 6.3) };
  });
  addPool(new THREE.TetrahedronGeometry(0.5), std(0xffffff, 0.6,
          { metalness: st === 2 || st === 7 ? 0.4 : 0.05 }),
          shards, { colors: colVar(st === 2 ? 0x5a6a72 : T.trim) });

  const planks = scatter(95, () => {
    const p = sample({ tall: true, margin: 0.7 }); if (!p) return null;
    stats.placements.push({ x: p.x, z: p.z, h: 0.16, kind: 'plank' });
    return { ...p, y: 0.1, sx: rr(0.8, 1.9), sy: 1, sz: 1, ry: rr(0, 6.3), rz: rr(-0.06, 0.06) };
  });
  addPool(new THREE.BoxGeometry(1.6, 0.09, 0.34), MATS.wood, planks);

  // crack decals: one jagged merged geometry, instanced flat
  const crackGeos = [];
  { let cx = 0, cz = 0, ang = 0;
    for (let i = 0; i < 6; i++) {
      const len = rr(0.7, 1.3);
      const g = new THREE.BoxGeometry(len, 0.02, 0.09 - i * 0.008).toNonIndexed();
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(cx + Math.cos(ang) * len / 2, 0, cz + Math.sin(ang) * len / 2),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -ang, 0)),
        new THREE.Vector3(1, 1, 1));
      g.applyMatrix4(m); crackGeos.push(g);
      cx += Math.cos(ang) * len; cz += Math.sin(ang) * len; ang += rr(-0.75, 0.75);
    } }
  const crackGeo = mergeGeometries(crackGeos, false);
  crackGeos.forEach(g => g.dispose());
  const crackMat = std(st === 6 ? 0x3a2a18 : 0x24211c, 1,
    { polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
  const cracks = scatter(st === 6 ? 190 : 115, () => {
    const p = sample({ margin: 0.1 }); if (!p) return null;
    return { ...p, y: 0.09, s: rr(0.8, 2.3), sy: 1, ry: rr(0, 6.3) };
  });
  const crackIM = addPool(crackGeo, crackMat, cracks, { recv: false });
  crackIM.renderOrder = 1;

  // puddles / honey pools / ice sheets (flat discs, wet sheen in browser)
  if (T.puddles > 0) {
    const pudMat = (PBR && !opts.plain)
      ? (() => { const m = (st === 4 || st === 7)
            ? PBR.wetIce({ color: T.puddle, opacity: 0.92, roughness: 0.3 })
            : PBR.wetSurface({ color: T.puddle, opacity: 0.88, roughness: st === 5 ? 0.24 : 0.4,
                               emissive: st === 5 ? 0x6b4206 : 0x000000,
                               emissiveIntensity: st === 5 ? 0.35 : 1 });
          ownedMats.push(m); return m; })()
      : std(T.puddle, 0.25, { transparent: true, opacity: 0.88, envMapIntensity: 0.8 });
    const puddles = scatter(T.puddles, () => {
      const p = sample({ margin: 1.2 }); if (!p) return null;
      return { ...p, y: 0.095, sx: rr(0.9, 2.6), sy: 1, sz: rr(0.7, 1.9), ry: rr(0, 6.3) };
    });
    const pudIM = addPool(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2),
                          pudMat, puddles, { recv: false });
    pudIM.renderOrder = 2;
  }

  // craters: scorched disc + raised rim ring, one merged instanced geo
  const craterGeo = mergeGeometries([
    new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2).toNonIndexed(),
    new THREE.TorusGeometry(0.98, 0.16, 6, 18).rotateX(Math.PI / 2)
      .scale(1, 0.45, 1).toNonIndexed(),
  ], false);
  const craters = scatter(T.craters, () => {
    const p = sample({ margin: 2 }); if (!p) return null;
    const s = Math.min(rr(1.1, 2.7), inLane(p.x) ? 1.5 : 2.7);
    stats.placements.push({ x: p.x, z: p.z, h: 0.072 * s, kind: 'crater' });
    return { ...p, y: 0.088, s, sy: 1, ry: rr(0, 6.3) };
  });
  const craterIM = addPool(craterGeo, std(st === 6 ? 0x4a3018 : 0x2e2a24, 1,
    { polygonOffset: true, polygonOffsetFactor: -1 }), craters);
  craterIM.renderOrder = 1;

  // ---------- vegetation / wreckage tufts (rough bands only) ----------
  const bladeGeos = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.ConeGeometry(0.1, 1, 4).toNonIndexed();
    const a = i / 4 * Math.PI * 2 + 0.4;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(Math.cos(a) * 0.16, 0.42, Math.sin(a) * 0.16),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(
        Math.sin(a) * 0.42, 0, -Math.cos(a) * 0.42)),
      new THREE.Vector3(1, rr(0.75, 1.25), 1));
    g.applyMatrix4(m); bladeGeos.push(g);
  }
  const tuftGeo = mergeGeometries(bladeGeos, false);
  bladeGeos.forEach(g => g.dispose());
  const tuftH = st === 3 ? [0.45, 0.85] : st === 6 ? [0.3, 0.55] : [0.4, 0.75]; // 无碰撞草簇/芦苇压低免穿身 (六关先例; 三关芦苇原1.7m齐脸)
  const tufts = scatter(T.tufts, () => {
    const p = sample({ tall: true, margin: 0.45 }); if (!p) return null;
    const h = rr(tuftH[0], tuftH[1]);
    stats.placements.push({ x: p.x, z: p.z, h, kind: 'tuft' });
    return { ...p, y: 0.02, sx: rr(0.8, 1.5), sy: h, sz: rr(0.8, 1.5), ry: rr(0, 6.3) };
  });
  addPool(tuftGeo, std(0xffffff, 0.95, { flatShading: true }), tufts,
          { colors: colVar(T.tuft) });
  if (st === 5 || st === 3) { // flower / lily heads on a subset of tufts
    const heads = tufts.filter((_, i) => i % 3 === 0).map(p => ({
      x: p.x, y: p.sy * 0.92, z: p.z, s: rr(0.1, 0.2), ry: rr(0, 6.3) }));
    addPool(new THREE.IcosahedronGeometry(0.5, 0),
            std(st === 5 ? 0xe8a83a : 0xc8d88a, 0.7,
                { emissive: st === 5 ? 0x7a4d08 : 0x2c3a16, emissiveIntensity: 0.4 }),
            heads, { recv: false });
  }
  if (T.snow) { // icicles under the facade cornices + snow lumps on rough ground
    const icicles = [];
    for (let i = 0; i < Math.round(240 * density); i++) {
      const side = pick(sides), along = rr(-82, 82), len = rr(0.5, 1.6);
      const local = new THREE.Vector3(along, rr(4, 15), 1.15);
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(side[0], 0, side[1]),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, side[2], 0)),
        new THREE.Vector3(1, 1, 1));
      local.applyMatrix4(m);
      icicles.push({ x: local.x, y: local.y, z: local.z, sx: rr(0.6, 1.2),
                     sy: len, sz: rr(0.6, 1.2), rx: Math.PI, ry: rr(0, 6.3) });
    }
    addPool(new THREE.ConeGeometry(0.11, 1, 5),
            std(0xcfe4f2, 0.18, { transparent: true, opacity: 0.85, envMapIntensity: 1 }),
            icicles, { recv: false });
    const lumps = scatter(110, () => {
      const p = sample({ tall: true, margin: 0.4 }); if (!p) return null;
      const s = rr(0.5, 1.4);
      stats.placements.push({ x: p.x, z: p.z, h: s * 0.34, kind: 'snowlump' });
      return { ...p, y: 0.02, sx: s, sy: s * 0.34, sz: s * rr(0.7, 1.1), ry: rr(0, 6.3) };
    });
    addPool(new THREE.SphereGeometry(0.5, 8, 5), MATS.snow, lumps);
  }

  // ---------- far skyline ring (depth layer inside the fog) ----------
  const skyline = [];
  const skyN = Math.round(92 * density);
  for (let i = 0; i < skyN; i++) {
    const a = i / skyN * Math.PI * 2 + rr(-0.03, 0.03), dist = rr(112, 152);
    const h = rr(14, st === 3 ? 22 : 46);
    skyline.push({ x: Math.cos(a) * dist, y: h / 2 - 1, z: Math.sin(a) * dist,
                   sx: rr(10, 24), sy: h, sz: rr(10, 20), ry: -a + rr(-0.2, 0.2) });
  }
  const skyMat = std(0xffffff, 1);
  addPool(new THREE.BoxGeometry(1, 1, 1), skyMat, skyline,
          { recv: false, colors: colVar(new THREE.Color(T.wall)
              .lerp(new THREE.Color(0x9db2c0), 0.45).getHex()) });
  if (st === 3 || st === 4 || st === 7) { // far pine forest silhouette
    const pineGeo = mergeGeometries([
      new THREE.CylinderGeometry(0.14, 0.3, 2.2, 5).translate(0, 1.1, 0).toNonIndexed(),
      new THREE.ConeGeometry(1.9, 5.2, 7).translate(0, 4.4, 0).toNonIndexed(),
      new THREE.ConeGeometry(1.3, 3.8, 7).translate(0, 7.2, 0).toNonIndexed(),
    ], false);
    const pines = [];
    for (let i = 0; i < Math.round(85 * density); i++) {
      const a = rr(0, Math.PI * 2), dist = rr(100, 138), s = rr(1.1, 2.3);
      pines.push({ x: Math.cos(a) * dist, y: -0.5, z: Math.sin(a) * dist,
                   sx: s, sy: s * rr(1, 1.5), sz: s, ry: rr(0, 6.3) });
    }
    addPool(pineGeo, std(st === 3 ? 0x33502e : 0x3d5248, 1, { flatShading: true }),
            pines, { recv: false, colors: colVar(st === 3 ? 0x3d5c36 : 0x4a6355) });
  }
  if (st === 1 || st === 2 || st === 6 || st === 7) { // far chimneys / spires / obelisks
    const spires = [];
    for (let i = 0; i < Math.round(26 * density); i++) {
      const a = rr(0, Math.PI * 2), dist = rr(104, 146), h = rr(20, 44);
      spires.push({ x: Math.cos(a) * dist, y: h / 2 - 1, z: Math.sin(a) * dist,
                    sx: rr(0.8, 1.6), sy: h, sz: rr(0.8, 1.6), ry: rr(0, 6.3) });
    }
    addPool(new THREE.CylinderGeometry(0.55, 1, 1, 7), std(T.trim, 0.95),
            spires, { recv: false });
    if (st === 1 || st === 2)
      for (let i = 0; i < 5; i++) {
        const s = spires[(rnd() * spires.length) | 0];
        if (s) smokeEmitters.push(new THREE.Vector3(s.x, s.sy + 1, s.z));
      }
  }

  // ---------- dynamic dust + smoke (pooled Points, allocation-free) ----------
  const tex = softDotTexture();
  function makePoints(count, { color, size, opacity }) {
    const pos = new Float32Array(count * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color, size, transparent: true, opacity,
      map: tex || null, depthWrite: false, sizeAttenuation: true,
      alphaTest: tex ? 0.01 : 0 });
    ownedGeos.push(geo); ownedMats.push(mat);
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false; pts.renderOrder = 6;
    root.add(pts);
    return { pts, pos, mat, count };
  }
  const dustN = Math.round(280 * density);
  const dust = makePoints(dustN, { color: T.dust, size: st === 3 ? 0.85 : 0.55,
                                   opacity: st === 6 ? 0.34 : 0.26 });
  const dustSeed = new Float32Array(dustN * 2);
  for (let i = 0; i < dustN; i++) {
    dust.pos[i * 3] = rr(-84, 84); dust.pos[i * 3 + 1] = rr(0.3, 15);
    dust.pos[i * 3 + 2] = rr(-84, 84);
    dustSeed[i * 2] = rr(0.5, 1.5); dustSeed[i * 2 + 1] = rr(0, 6.28);
  }
  const smokePer = 24;
  const smokeN = Math.max(1, smokeEmitters.length) * smokePer;
  const smoke = makePoints(smokeN, { color: T.smoke, size: 5.2, opacity: 0.15 });
  const smokeAge = new Float32Array(smokeN);
  for (let i = 0; i < smokeN; i++) smokeAge[i] = rnd();
  const emitters = smokeEmitters.length ? smokeEmitters : [new THREE.Vector3(0, 26, -95)];

  let elapsed = 0;
  root.userData.update = (dt = 0.016, t) => {
    const step = Math.min(0.05, Math.max(0, dt));
    elapsed = t !== undefined ? t : elapsed + step;
    const [wx, wz] = T.wind;
    for (let i = 0; i < dustN; i++) {
      const k = i * 3, sp = dustSeed[i * 2], ph = dustSeed[i * 2 + 1];
      dust.pos[k] += (wx * sp + Math.sin(elapsed * 0.7 + ph) * 0.35) * step;
      dust.pos[k + 1] += (T.rise * sp + Math.sin(elapsed * 0.9 + ph * 2) * 0.22) * step;
      dust.pos[k + 2] += (wz * sp + Math.cos(elapsed * 0.6 + ph) * 0.3) * step;
      if (dust.pos[k] > 86) dust.pos[k] = -86; else if (dust.pos[k] < -86) dust.pos[k] = 86;
      if (dust.pos[k + 2] > 86) dust.pos[k + 2] = -86; else if (dust.pos[k + 2] < -86) dust.pos[k + 2] = 86;
      if (dust.pos[k + 1] > 17) dust.pos[k + 1] = 0.3;
      else if (dust.pos[k + 1] < 0.15) dust.pos[k + 1] = 15;
    }
    dust.pts.geometry.attributes.position.needsUpdate = true;
    for (let i = 0; i < smokeN; i++) {
      smokeAge[i] += step * 0.055;
      if (smokeAge[i] > 1) smokeAge[i] -= 1;
      const a = smokeAge[i], em = emitters[(i / smokePer) | 0], k = i * 3;
      const wob = Math.sin(a * 9 + i * 1.7) * (0.6 + a * 2.4);
      smoke.pos[k] = em.x + wx * a * 13 + wob;
      smoke.pos[k + 1] = em.y + a * 17;
      smoke.pos[k + 2] = em.z + wz * a * 13 + Math.cos(a * 7 + i) * (0.5 + a * 2);
    }
    smoke.pts.geometry.attributes.position.needsUpdate = true;
    smoke.mat.opacity = 0.13 + Math.sin(elapsed * 0.4) * 0.025;
  };
  root.userData.dispose = () => {
    root.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    ownedGeos.forEach(g => g.dispose());
    ownedMats.forEach(m => m.dispose());
    if (root.parent) root.parent.remove(root);
  };
  root.userData.isSceneDetail = true;
  root.userData.stats = stats;
  stats.drawCalls = 0;
  root.traverse(o => { if (o.isMesh || o.isPoints) stats.drawCalls++; });
  stats.triangles = Math.round(stats.triangles);
  group.add(root);
  return root;
}
