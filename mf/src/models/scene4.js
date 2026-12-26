// Stage 4 — REBUILT FROM SCRATCH (2026-12-15, user: other maps must not
// reuse the stage-1 skeleton). No north-south avenue, no symmetric shed
// rows, no north hall, no perimeter wall/gate, no layout-overlay call.
// This is a primeval snow-forest military base the Frost Tiger has taken
// over: a frozen river cuts diagonally across the map, dense pine groves
// alternate with open snowfields and a trench killing-ground, and the
// base is scattered asymmetrically — checkpoint, pillboxes, watchtowers,
// tents, a truck park, fuel depot, radio mast and the tiger's cliff den
// in the north. Player spawn z=50 (staging clearing), boss z=-38 on the
// frozen-lake arena. Centre route, both x=+-34 wing trails and the loops
// behind the wings (x=+-60, north behind the arena) all stay passable;
// nothing seals a route. Static geometry merged by material; explosives
// and ammo crates stay separate. Deterministic (seeded scatter).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT, pbr, snowMat, wetIce } from '../materials.js?v=20261226-1509';
import { sphere, capsule, cyl, lathe, ell, group, mesh, mergeByMaterial } from './helpers.js?v=20261226-1509';
import { buildAmmoCrate } from './scene1.js?v=20261226-1509';

const rbox = (w, h, d, r, mat, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d,
  (Math.min(w, h, d) < 0.85 || Math.max(w, h, d) > 7) ? 1 : 2, r), mat, x, y, z);
const torus = (r, tube, mat, x, y, z, arc = Math.PI * 2) =>
  mesh(new THREE.TorusGeometry(r, tube, 8, r < 0.2 ? 14 : 22, arc), mat, x, y, z);
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// ice powder keg explosive (unchanged gameplay contract: hp 30, 400 centre)
let _kegMats = null;
export function buildIceKeg(x, z) {
  if (!_kegMats) _kegMats = {
    wood: pbr('wood', { rx: 2, ry: 1.4, bump: 0.8, color: 0x9a7a5c }),
    band: new THREE.MeshStandardMaterial({ color: 0xc03028, roughness: 0.45,
      emissive: 0x7a1408, emissiveIntensity: 0.6 }),
    ice: wetIce({ opacity: 0.9, emissive: 0x2a7aa8, emissiveIntensity: 1.1, env: 0.85 }),
    snow: snowMat(),
    ring: new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true,
      opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }),
    pillar: new THREE.MeshBasicMaterial({ color: 0x7ad4f2, transparent: true,
      opacity: 0.08, side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false }),
  };
  const g = group(x, 0, z);
  g.add(lathe([[0.02, 0.06], [0.46, 0.08], [0.58, 0.4], [0.6, 0.85],
    [0.52, 1.28], [0.34, 1.48], [0.02, 1.54]], _kegMats.wood, 0, 0, 0, 22));
  g.add(cyl(0.61, 0.61, 0.24, _kegMats.band, 0, 0.78, 0, 22));
  for (const y of [0.32, 1.2]) {
    const rib = torus(0.6, 0.035, MAT.darkMetal, 0, y, 0);
    rib.rotation.x = Math.PI / 2; g.add(rib);
  }
  g.add(ell(sphere(0.42, _kegMats.snow, 0, 1.52, 0, 16, 11), 1, 0.42, 1));
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + 0.5;
    const sh = mesh(new THREE.ConeGeometry(0.11 - (i % 2) * 0.03, 0.72 - (i % 3) * 0.14, 7),
      _kegMats.ice, Math.cos(a) * 0.2, 1.82, Math.sin(a) * 0.2);
    sh.rotation.set(Math.sin(a) * 0.42, 0, -Math.cos(a) * 0.42);
    sh.castShadow = false; g.add(sh);
  }
  const core = mesh(new THREE.OctahedronGeometry(0.2, 0), _kegMats.ice, 0, 1.86, 0);
  core.scale.set(0.85, 1.3, 0.85); core.castShadow = false; g.add(core);
  for (const s of [-1, 1]) g.add(rbox(0.12, 0.22, 0.54, 0.03, MAT.darkMetal, 0.38 * s, 0.08, 0));
  const ring = mesh(new THREE.RingGeometry(0.98, 1.22, 40), _kegMats.ring.clone(), 0, 0.03, 0);
  ring.rotation.x = -Math.PI / 2; ring.castShadow = false; ring.receiveShadow = false; g.add(ring);
  const pillar = mesh(new THREE.CylinderGeometry(0.34, 0.58, 7, 18, 1, true),
    _kegMats.pillar, 0, 3.5, 0);
  pillar.castShadow = false; pillar.receiveShadow = false; g.add(pillar);
  ring.userData.noMerge = true; // ring 逐个呼吸动画不并
  mergeByMaterial(g); // 爆炸物组内按材质合并(组身份/显隐不变)
  g.userData = { explosive: true, marker: null, ring, radius: 10, damage: 400, hp: 30 };
  return g;
}

export function buildScene4() {
  const root = group();
  const st = group(); root.add(st);
  const colliders = [];
  const rnd = mulberry32(20261221);
  const M = {
    ground: pbr('ground', { rx: 22, ry: 22, bump: 0.7, env: 0.18, color: 0xdfe9f0 }),
    apron: pbr('ground', { rx: 40, ry: 40, bump: 0.5, env: 0.12, color: 0xb9c9d4 }),
    needle: pbr('ground', { rx: 8, ry: 8, bump: 0.8, env: 0.12, color: 0x5a5c48 }),
    trail: pbr('ground', { rx: 6, ry: 6, bump: 0.6, env: 0.2, color: 0xb7c9d6 }),
    conc: MAT.concrete,
    concDark: pbr('concrete', { rx: 3, ry: 1.6, bump: 1.0, color: 0x8d9296 }),
    rust: MAT.rustMetal,
    wood: MAT.wood,
    woodDark: pbr('wood', { rx: 2, ry: 2, bump: 0.8, color: 0x7a6248 }),
    glass: MAT.glassDark,
    darkMetal: MAT.darkMetal,
    sandbag: MAT.sandbag,
    tent: new THREE.MeshStandardMaterial({ color: 0x5c6148, roughness: 0.95, envMapIntensity: 0.14 }),
    tentDark: new THREE.MeshStandardMaterial({ color: 0x454a38, roughness: 0.97, envMapIntensity: 0.12 }),
    armyGreen: new THREE.MeshStandardMaterial({ color: 0x4a563e, roughness: 0.72, metalness: 0.25, envMapIntensity: 0.35 }),
    bulb: new THREE.MeshStandardMaterial({ color: 0xd8ecff, emissive: 0x9ac8f2, emissiveIntensity: 1.1 }),
    search: new THREE.MeshStandardMaterial({ color: 0xfff2d8, emissive: 0xffd9a0, emissiveIntensity: 1.8 }),
    snow: snowMat(),
    snowBlue: snowMat(0xaec6da),
    ice: wetIce({ opacity: 0.94, env: 0.4 }),
    iceDeep: wetIce({ color: 0x6fa8c8, opacity: 0.96, roughness: 0.32, env: 0.42 }),
    crystal: wetIce({ opacity: 0.88, emissive: 0x2a7aa8, emissiveIntensity: 0.65, env: 0.8 }),
    pine: new THREE.MeshStandardMaterial({ color: 0x274434, roughness: 0.94, envMapIntensity: 0.14 }),
    pineDark: new THREE.MeshStandardMaterial({ color: 0x1d3529, roughness: 0.96, envMapIntensity: 0.12 }),
    shrub: new THREE.MeshStandardMaterial({ color: 0x3a5240, roughness: 0.95, envMapIntensity: 0.14 }),
    bark: pbr('wood', { rx: 1.5, ry: 3, bump: 1.1, color: 0x5e4c3a }),
    rock: new THREE.MeshStandardMaterial({ color: 0x6a7078, roughness: 0.96, envMapIntensity: 0.18 }),
    rockDark: new THREE.MeshStandardMaterial({ color: 0x4c5258, roughness: 0.97, envMapIntensity: 0.15 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x0e1418, roughness: 1 }),
    dug: new THREE.MeshStandardMaterial({ color: 0x3e3a30, roughness: 1, envMapIntensity: 0.08 }),
    red: new THREE.MeshStandardMaterial({ color: 0xa82418, roughness: 0.7, envMapIntensity: 0.25 }),
    white: new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.8, envMapIntensity: 0.2 }),
    tiger: new THREE.MeshStandardMaterial({ color: 0xc9742e, roughness: 0.85, envMapIntensity: 0.22 }),
    stripe: new THREE.MeshStandardMaterial({ color: 0x1c1410, roughness: 0.88, envMapIntensity: 0.15 }),
    glow: new THREE.MeshBasicMaterial({ color: 0x7ad4f2, transparent: true,
      opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false }),
    lineY: new THREE.MeshBasicMaterial({ color: 0xd8a83a, transparent: true,
      opacity: 0.35, depthWrite: false }),
  };
  const flat = m => { m.castShadow = false; return m; };
  const box = (x, z, hw, hd, h = 4, ry = 0, extra) => colliders.push({ x, z, hw, hd, h, ry, ...extra });
  const obbAt = (x, z, ry, lx, lz, hw, hd, h, extra) => box(
    x + Math.cos(ry) * lx + Math.sin(ry) * lz, z - Math.sin(ry) * lx + Math.cos(ry) * lz, hw, hd, h, ry, extra);
  const circ = (x, z, r, h = 4) => colliders.push({ x, z, r, h });
  // circle colliders along a rotated segment (trenches, wire, fallen logs)
  function segColliders(x, z, ry, len, r, h = 1.4) {
    const n = Math.max(2, Math.round(len / (r * 1.7)));
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : (i / (n - 1) - 0.5) * len;
      circ(x + Math.cos(ry) * t, z - Math.sin(ry) * t, r, h);
    }
  }

  // 文革标语（场景美术，中英模式保留中文）
  function slogan(text, x, y, z, w, ry, style, tilt = 0) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192;
    const c = cv.getContext('2d');
    const red = style === 'banner', sign = style === 'sign';
    c.fillStyle = red ? '#a81e12' : sign ? '#33424c' : '#e0dccb'; c.fillRect(0, 0, 1024, 192);
    let seed = text.length * 7919 + Math.round(x * 13 + z * 7);
    const rnd2 = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 320; i++) {
      c.fillStyle = `rgba(${sign ? '220,235,245' : red ? '60,18,10' : '140,165,185'},${0.05 + rnd2() * 0.2})`;
      c.fillRect(rnd2() * 1024, rnd2() * 192, 8 + rnd2() * 100, 3 + rnd2() * 26);
    }
    for (let i = 0; i < 30; i++) { // icicle streaks
      c.fillStyle = `rgba(235,245,250,${0.1 + rnd2() * 0.25})`;
      c.fillRect(rnd2() * 1024, 0, 2 + rnd2() * 5, 40 + rnd2() * 110);
    }
    // tiger claw slashes torn across the board
    c.strokeStyle = 'rgba(24,16,12,.55)'; c.lineWidth = 7; c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      c.beginPath(); c.moveTo(760 + i * 46, 18); c.lineTo(700 + i * 46, 176); c.stroke();
    }
    if (red || sign) { c.strokeStyle = sign ? 'rgba(220,238,248,.55)' : 'rgba(255,230,190,.75)';
      c.lineWidth = 5; c.strokeRect(12, 12, 1000, 168); }
    c.fillStyle = red ? '#f6ecd8' : sign ? '#e8f2f8' : '#b02318';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const chars = [...text.replace(/ /g, '')];
    const fs = Math.min(150, 940 / Math.max(chars.length, 1) * 1.45);
    c.font = `900 ${fs}px "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif`;
    const step = 940 / chars.length;
    chars.forEach((ch, i) => c.fillText(ch, 42 + step * (i + 0.5), 100 + (rnd2() - 0.5) * 5));
    const texS = new THREE.CanvasTexture(cv);
    texS.colorSpace = THREE.SRGBColorSpace; texS.anisotropy = 8;
    const m = mesh(new THREE.PlaneGeometry(w, w * 192 / 1024),
      new THREE.MeshStandardMaterial({ map: texS, roughness: 0.92 }), x, y, z);
    m.rotation.y = ry; m.rotation.z = tilt;
    m.castShadow = false; m.receiveShadow = true;
    st.add(m); return m;
  }

  // ---------- terrain: snowfield, needle-floor clearings, winding trails,
  // diagonal frozen river, boss frozen lake. No avenue anywhere. ----------
  const ground = flat(mesh(new THREE.PlaneGeometry(176, 176), M.ground, 0, 0, 0));
  ground.rotation.x = -Math.PI / 2; st.add(ground);
  const apron = flat(mesh(new THREE.CircleGeometry(185, 44), M.apron, 0, -0.05, 0));
  apron.rotation.x = -Math.PI / 2; st.add(apron);
  function patch(x, z, r, mat, sy = 0.72) {
    const p = flat(mesh(new THREE.CircleGeometry(r, 26), mat, x, 0.025, z));
    p.rotation.x = -Math.PI / 2; p.rotation.z = rnd() * 3; p.scale.y = sy;
    st.add(p); return p;
  }
  // pine-needle forest floor patches (dark, under groves) + snow clearings
  for (const [x, z, r] of [[-24, 34, 15], [22, 40, 13], [-30, 6, 16], [30, -4, 14],
    [-26, -24, 13], [28, -28, 12], [-52, 30, 15], [54, 22, 14], [-56, -18, 15],
    [56, -34, 13], [0, 66, 14], [-44, 58, 12], [46, 60, 12], [-58, -52, 13], [58, -54, 12]])
    patch(x, z, r, M.needle);
  patch(0, 50, 11, M.trail, 0.8);            // spawn staging clearing
  patch(0, -14, 17, M.trail, 0.62);          // open killing-ground snowfield
  // winding packed-snow trails: centre route + both wings + behind wings.
  // Overlapping ellipses, centre line wanders — a forest path, not a road.
  function trail(pts, wdt) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
      const steps = Math.max(2, Math.round(Math.hypot(x2 - x1, z2 - z1) / 3.2));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const p = flat(mesh(new THREE.CircleGeometry(wdt * (0.85 + rnd() * 0.3), 18),
          M.trail, x1 + (x2 - x1) * t, 0.03, z1 + (z2 - z1) * t));
        p.rotation.x = -Math.PI / 2; p.scale.y = 0.78; p.rotation.z = rnd() * 3;
        st.add(p);
      }
    }
  }
  trail([[0, 62], [1.5, 44], [-2, 30], [2, 16], [-1, 2], [1.5, -12], [0, -26]], 3.4);
  trail([[-34, 58], [-36, 38], [-33, 18], [-35, -2], [-33, -22], [-35, -42], [-32, -58]], 2.9);
  trail([[34, 58], [36, 40], [33, 20], [35, 0], [33, -20], [35, -40], [32, -58]], 2.9);
  trail([[-60, 52], [-62, 30], [-59, 8], [-61, -14], [-59, -36], [-56, -54]], 2.7);
  trail([[60, 54], [62, 32], [59, 10], [61, -12], [59, -34], [56, -52]], 2.7);
  trail([[-34, 44], [-18, 48], [0, 50], [18, 46], [34, 44]], 2.6);   // south cross-link
  trail([[-35, -42], [-18, -52], [0, -56], [18, -52], [35, -42]], 2.6); // behind boss
  const sr = flat(mesh(new THREE.RingGeometry(1.7, 2.0, 36), M.lineY, 0, 0.06, 50));
  sr.rotation.x = -Math.PI / 2; sr.receiveShadow = false; st.add(sr);

  // frozen river: diagonal band SW->NE crossing the centre route at z~8.
  // Walkable ice; plank bridge + checkpoint where the centre trail crosses.
  const riverPts = [[-84, 38], [-62, 31], [-42, 25], [-24, 19], [-8, 13],
    [6, 6], [22, -1], [40, -9], [60, -17], [84, -26]];
  for (let i = 0; i < riverPts.length - 1; i++) {
    const [x1, z1] = riverPts[i], [x2, z2] = riverPts[i + 1];
    const steps = Math.round(Math.hypot(x2 - x1, z2 - z1) / 3.4);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
      const p = flat(mesh(new THREE.CircleGeometry(5.6 + rnd() * 1.6, 20),
        rnd() < 0.4 ? M.iceDeep : M.ice, x, 0.045, z));
      p.rotation.x = -Math.PI / 2; p.scale.y = 0.8; p.rotation.z = rnd() * 3;
      st.add(p);
      if (rnd() < 0.5) { // crack line on the ice
        const cr = flat(rbox(2.6 + rnd() * 2.4, 0.02, 0.12, 0.01, M.snow,
          x + (rnd() - 0.5) * 4, 0.065, z + (rnd() - 0.5) * 4));
        cr.rotation.y = rnd() * 3; cr.receiveShadow = false; st.add(cr);
      }
    }
  }
  // tilted broken ice slabs along the banks (cover, off the centre route)
  for (const [x, z, ry] of [[-30, 15.5, 0.5], [-16, 21, -0.4], [14, 0.5, 0.7],
    [32, -10, -0.6], [-48, 30, 0.3], [48, -5, -0.3], [-38, 28.5, 0.9], [24, -6.5, 0.2]]) {
    const slab = rbox(3.2, 0.35, 2.4, 0.08, M.ice, x, 0.55, z);
    slab.rotation.set(0.32, ry, 0.18); st.add(slab);
    st.add(ell(sphere(1.1, M.snow, x, 0.22, z + 1.2, 11, 8), 1.5, 0.45, 0.9));
    box(x, z, 1.65, 1.25, 1.0, ry); // 冰板OBB可跳上(此前 r1.7 圆空气墙)
  }
  // plank bridge over the river on the centre route (flat, no collider)
  {
    const b = group(0, 0, 9.5); b.rotation.y = 0.42; st.add(b);
    for (let i = 0; i < 9; i++)
      b.add(rbox(4.6, 0.16, 1.05, 0.04, i % 2 ? M.woodDark : M.wood, 0, 0.22, -5 + i * 1.25));
    for (const s of [-1, 1]) {
      b.add(rbox(0.22, 0.5, 11.5, 0.05, M.woodDark, 2.35 * s, 0.35, 0));
      for (let i = 0; i < 4; i++) b.add(cyl(0.09, 0.11, 1.1, M.bark, 2.35 * s, 0.75, -4.5 + i * 3, 8));
      const rail = cyl(0.05, 0.05, 10.5, M.bark, 2.35 * s, 1.28, 0, 7);
      rail.rotation.x = Math.PI / 2; b.add(rail);
      obbAt(0, 9.5, 0.42, 2.35 * s, 0, 0.2, 5.75, 1.35); // 桥栏实体(此前可穿栏)
    }
  }
  // boss arena: frozen lake the tiger guards, claw-scored ice
  const arena = flat(mesh(new THREE.CircleGeometry(16.5, 40), M.ice, 0, 0.04, -38));
  arena.rotation.x = -Math.PI / 2; st.add(arena);
  const lake = flat(mesh(new THREE.CircleGeometry(9, 34), M.iceDeep, 0, 0.055, -38));
  lake.rotation.x = -Math.PI / 2; lake.scale.y = 0.85; st.add(lake);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2 + 0.35;
    const cr = flat(rbox(6, 0.02, 0.15, 0.01, M.snow, Math.cos(a) * 5, 0.07, -38 + Math.sin(a) * 4.2));
    cr.rotation.y = -a; cr.receiveShadow = false; st.add(cr);
  }
  for (let i = 0; i < 5; i++) { // claw gouges in the snow south of the lake
    const gouge = flat(rbox(0.32, 0.03, 4.6, 0.01, M.snowBlue, -2.4 + i * 1.2, 0.05, -20.5));
    gouge.rotation.y = 0.16; gouge.receiveShadow = false; st.add(gouge);
  }
  // secondary frozen ponds in the wings / rear (flat, walkable)
  for (const [x, z, r] of [[-52, 44, 7], [52, -24, 6.5], [-48, -40, 6], [48, 38, 6]])
    patch(x, z, r, M.iceDeep, 0.75);

  // ---------- vegetation: three pine kinds, shrubs, fallen logs ----------
  function pine(x, z, s, ry, kind = 0, collide = true) {
    const t = group(x, 0, z); t.rotation.y = ry;
    if (kind === 2) t.rotation.z = 0.09; // leaning survivor
    st.add(t);
    t.add(cyl(0.24 * s, 0.46 * s, 3.0 * s, M.bark, 0, 1.5 * s, 0, 10));
    t.add(ell(sphere(0.95 * s, M.snow, 0, 0.26, 0, 11, 8), 1.35, 0.42, 1.35));
    if (kind === 1) { // dead snag: bare claw branches, no needles
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2 + rnd();
        const br = cyl(0.035 * s, 0.11 * s, (2.2 - i * 0.22) * s, M.bark,
          Math.cos(a) * 0.8 * s, (3.4 + i * 0.75) * s, Math.sin(a) * 0.8 * s, 7);
        br.rotation.set(Math.sin(a) * 0.95, 0, -Math.cos(a) * 0.95);
        t.add(br);
      }
      const top = mesh(new THREE.ConeGeometry(0.16 * s, 1.6 * s, 8), M.bark, 0, 7.6 * s, 0);
      t.add(top);
    } else {
      const layers = kind === 2
        ? [[2.1, 2.5, 3.1], [1.8, 2.6, 4.3], [1.25, 2.2, 5.9], [0.75, 1.7, 7.3]]
        : [[2.35, 2.9, 3.05], [2.05, 3.1, 4.3], [1.45, 2.6, 6.0], [0.85, 2.0, 7.5]]; // 最低层裙边抬高收窄: 原垂到腰高2-4m外穿身
      layers.forEach(([r, h, y], i) => {
        t.add(mesh(new THREE.ConeGeometry(r * s, h * s, 10),
          i % 2 ? M.pineDark : M.pine, 0, y * s, 0));
        const cap = mesh(new THREE.ConeGeometry(r * 0.6 * s, h * 0.4 * s, 10), M.snow,
          0, (y + h * 0.32) * s, 0);
        cap.castShadow = false; t.add(cap);
      });
    }
    if (collide) circ(x, z, 0.8 * s, 8.5 * s);
  }
  function shrub(x, z, s) {
    const g = group(x, 0, z); st.add(g);
    for (let i = 0; i < 3; i++)
      g.add(ell(sphere((0.55 - i * 0.1) * s, i % 2 ? M.shrub : M.pine,
        (i - 1) * 0.45 * s, 0.42 * s, (i % 2) * 0.3 * s, 10, 7), 1.15, 0.75, 1.05));
    g.add(ell(sphere(0.55 * s, M.snow, 0, 0.78 * s, 0.1, 10, 7), 1.25, 0.4, 1.1));
    circ(x, z, 0.82 * s, 1.1); // 灌木可见宽~1.08s, 原r0.75s两侧穿枝
  }
  function fallenLog(x, z, ry, len = 5) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const log = cyl(0.34, 0.42, len, M.bark, 0, 0.38, 0, 11);
    log.rotation.z = Math.PI / 2; g.add(log);
    const snowTop = cyl(0.36, 0.36, len * 0.92, M.snow, 0, 0.62, 0, 11);
    snowTop.rotation.z = Math.PI / 2; snowTop.scale.set(1, 1, 0.5); g.add(snowTop);
    for (let i = 0; i < 3; i++) { // broken branch stubs
      const stub = cyl(0.04, 0.09, 0.9, M.bark, -len / 3 + i * len / 3, 0.75, 0.2, 7);
      stub.rotation.set(0.7, 0, 0.5 - i * 0.4); g.add(stub);
    }
    box(x, z, len / 2, 0.48, 0.85, ry); // 倒木OBB低障碍可跳上
  }
  function rockCluster(x, z, big = 1) {
    for (let i = 0; i < 5; i++) {
      const s = (0.6 + rnd() * 1.0) * big;
      const rx = x + (rnd() - 0.5) * 3.2 * big, rz = z + (rnd() - 0.5) * 3.2 * big;
      const rock = ell(sphere(s, i % 2 ? M.rockDark : M.rock, rx, s * 0.42, rz, 10, 7),
        1.2, 0.75, 0.95);
      rock.rotation.y = rnd() * 3; st.add(rock);
      st.add(ell(sphere(s * 0.72, M.snow, rx, s * 0.8, rz, 9, 6), 1.2, 0.4, 0.95));
    }
    circ(x, z, 1.9 * big, 1.8 * big);
  }
  function iceCluster(x, z, big = 1) {
    const g = group(x, 0, z); st.add(g);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + rnd();
      const sh = mesh(new THREE.ConeGeometry((0.26 - i * 0.02) * big, (2.1 - i * 0.2) * big, 7),
        M.crystal, Math.cos(a) * 0.6 * big, 0.85 * big, Math.sin(a) * 0.6 * big);
      sh.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
      sh.castShadow = false; g.add(sh);
    }
    g.add(ell(sphere(0.95 * big, M.snow, 0, 0.24, 0, 11, 8), 1.35, 0.5, 1.35));
    circ(x, z, 1.25 * big, 2.2 * big);
  }
  function snowHill(x, z, r, h) { // 雪丘 cover mound, snow + ice shards on top
    st.add(ell(sphere(r, M.snow, x, 0, z, 16, 11), 1.25, h / r, 1));
    st.add(ell(sphere(r * 0.55, M.snowBlue, x + r * 0.4, h * 0.55, z - r * 0.2, 12, 8),
      1.2, 0.5, 1));
    circ(x, z, r * 0.92, h);
  }

  // ---------- military structures ----------
  function sandbagWall(x, z, ry, len = 4.4) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const n = Math.floor(len / 0.62);
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < n - (row === 2 ? 1 : 0); i++) {
        const bag = ell(sphere(0.36, row === 2 && i % 2 ? M.snow : M.sandbag,
          -len / 2 + 0.35 + i * 0.62 + row * 0.16, 0.26 + row * 0.42, (i % 2) * 0.1 - 0.05, 8, 6),
          1.05, 0.62, 0.82);
        bag.rotation.y = ((i * 37 + row * 11) % 10 - 5) * 0.05; g.add(bag);
      }
    box(x, z, len / 2, 0.45, 1.3, ry); // 沙袋薄盒
  }
  function trench(x, z, ry, len) { // dug strip + parapet + duckboards
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const dug = flat(rbox(len, 0.1, 1.9, 0.04, M.dug, 0, 0.04, 0)); g.add(dug);
    for (let i = 0; i < Math.floor(len / 1.1); i++)
      g.add(rbox(0.85, 0.09, 1.5, 0.03, M.woodDark, -len / 2 + 0.7 + i * 1.1, 0.12, 0));
    // parapet: snow/earth bank on the north lip, sandbags on top
    const bank = ell(sphere(1, M.snowBlue, 0, 0.1, -1.45, 14, 9), len / 2, 0.62, 0.85);
    g.add(bank);
    const n = Math.floor(len / 0.85);
    for (let i = 0; i < n; i++)
      g.add(ell(sphere(0.34, M.sandbag, -len / 2 + 0.5 + i * 0.85, 0.78, -1.5, 8, 6),
        1.1, 0.6, 0.8));
    for (const s of [-1, 1]) // ammo niches / crates in the trench ends
      g.add(rbox(0.8, 0.8, 0.8, 0.05, M.wood, (len / 2 - 0.7) * s, 0.4, 0.3));
    obbAt(x, z, ry, 0, -1.5, len / 2, 0.85, 1.1); // 护墙薄盒
    for (const s of [-1, 1]) obbAt(x, z, ry, (len / 2 - 0.7) * s, 0.3, 0.42, 0.42, 0.8); // 战壕端木箱
  }
  function pillbox(x, z, ry) { // concrete bunker 碉堡 with firing slit
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(cyl(2.6, 3.0, 2.5, M.concDark, 0, 1.25, 0, 14));
    const dome = ell(sphere(2.7, M.conc, 0, 2.5, 0, 16, 10), 1, 0.42, 1); g.add(dome);
    g.add(ell(sphere(2.2, M.snow, 0, 3.15, 0, 14, 9), 1.1, 0.32, 1.1));
    g.add(rbox(2.4, 0.5, 0.3, 0.06, M.dark, 0, 1.85, 2.72));       // firing slit
    g.add(rbox(2.7, 0.22, 0.4, 0.05, M.conc, 0, 2.22, 2.66));
    g.add(rbox(1.1, 1.9, 0.25, 0.08, M.rust, 0, 0.95, -2.85));     // rear door
    for (let i = 0; i < 4; i++) { // icicles + claw scars on the concrete
      const ic = mesh(new THREE.ConeGeometry(0.07, 0.7, 7), M.crystal,
        -1.8 + i * 1.2, 2.35, 2.5);
      ic.rotation.x = Math.PI; ic.castShadow = false; g.add(ic);
    }
    for (let i = 0; i < 3; i++) {
      const scar = rbox(0.14, 1.5, 0.08, 0.03, M.dark, 1.5 + i * 0.42, 1.3, 2.62 - i * 0.14);
      scar.rotation.z = 0.35; scar.castShadow = false; g.add(scar);
    }
    sandbagWall(x + Math.sin(ry) * 4.2, z + Math.cos(ry) * 4.2, ry, 5);
    circ(x, z, 3.15, 3.6);
  }
  function watchTower(x, z, h, ry) { // 瞭望塔 with searchlight
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    for (const [px, pz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
      const leg = cyl(0.16, 0.24, h, M.bark, px * 0.8, h / 2, pz * 0.8, 9);
      leg.rotation.set(pz * 0.03, 0, -px * 0.03); g.add(leg);
    }
    for (const yy of [h * 0.35, h * 0.7]) // cross braces
      for (const s of [-1, 1]) {
        const brace = rbox(4.4, 0.14, 0.14, 0.04, M.woodDark, 0, yy, 1.85 * s);
        brace.rotation.z = 0.5 * s; g.add(brace);
      }
    g.add(rbox(5.2, 0.3, 5.2, 0.06, M.woodDark, 0, h, 0));
    g.add(rbox(4.4, 2.6, 4.4, 0.08, M.woodDark, 0, h + 1.45, 0));
    g.add(flat(rbox(3.4, 1.0, 0.14, 0.3, M.glass, 0, h + 1.9, 2.24)));
    const roof = mesh(new THREE.ConeGeometry(4.3, 2.2, 4), M.snow, 0, h + 3.85, 0);
    roof.rotation.y = Math.PI / 4; g.add(roof);
    const drum = cyl(0.42, 0.42, 0.55, M.darkMetal, 1.6, h + 0.75, 2.3, 14);
    drum.rotation.x = Math.PI / 2 - 0.35; g.add(drum);
    const lens = flat(sphere(0.36, M.search, 1.6, h + 0.86, 2.56, 12, 9));
    lens.scale.z = 0.4; g.add(lens);
    // 只挡四条腿, 塔下可穿行(此前 r2.9 整圆空气墙); 塔屋 bossOnly 防 Boss 穿屋
    for (const [px, pz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]])
      colliders.push({ x: x + Math.cos(ry) * px + Math.sin(ry) * pz,
        z: z - Math.sin(ry) * px + Math.cos(ry) * pz, r: 0.42, h, boss: true });
    box(x, z, 2.7, 2.7, h + 5, ry, { bossOnly: true, y0: h - 0.2 });
  }
  function tent(x, z, ry, big = 1) { // canvas army tent, snow-loaded
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(rbox(5.4 * big, 1.5, 7 * big, 0.08, M.tent, 0, 0.75, 0));
    for (const s of [-1, 1]) {
      const roof = rbox(3.6 * big, 0.16, 7.4 * big, 0.06, M.tentDark, 1.45 * big * s, 2.35, 0);
      roof.rotation.z = -0.62 * s; g.add(roof);
      const snowRoof = rbox(3.5 * big, 0.14, 7.45 * big, 0.06, M.snow, 1.5 * big * s, 2.52, 0);
      snowRoof.rotation.z = -0.62 * s; g.add(snowRoof);
    }
    g.add(rbox(1.3, 2.0, 0.14, 0.3, M.dark, 0, 1.0, 3.55 * big)); // door flap
    g.add(cyl(0.09, 0.09, 1.6, M.darkMetal, 1.6 * big, 3.4, -2 * big, 8)); // stove pipe
    g.add(ell(sphere(0.8, M.snow, -2.2 * big, 0.25, 3.4 * big, 10, 7), 1.4, 0.45, 1));
    box(x, z, 5.4 * big / 2 + 0.1, 7 * big / 2 + 0.1, 3.4, ry); // 帐篷 OBB
  }
  function truck(x, z, ry, tipped = false) { // army truck, one claw-flipped
    const g = group(x, 0, z); g.rotation.y = ry;
    if (tipped) { g.rotation.z = 1.25; g.position.y = 1.15; }
    st.add(g);
    g.add(rbox(2.4, 1.5, 2.2, 0.12, M.armyGreen, 0, 1.45, 2.9));       // cab
    g.add(flat(rbox(2.1, 0.85, 0.14, 0.3, M.glass, 0, 1.85, 4.02)));
    g.add(rbox(2.5, 0.5, 7.6, 0.08, M.darkMetal, 0, 0.85, 0));         // bed
    for (const s of [-1, 1]) g.add(rbox(0.16, 1.15, 5.2, 0.05, M.woodDark, 1.22 * s, 1.65, -1.1));
    const tarp = ell(sphere(1.35, M.tent, 0, 2.0, -1.1, 14, 10), 0.95, 0.62, 2.0); g.add(tarp);
    g.add(ell(sphere(1.2, M.snow, 0, 2.55, -1.1, 12, 8), 0.9, 0.3, 1.9));
    for (const [wx, wz] of [[-1.15, 2.9], [1.15, 2.9], [-1.15, -2.2], [1.15, -2.2]]) {
      const wheel = cyl(0.55, 0.55, 0.4, M.dark, wx, 0.55, wz, 14);
      wheel.rotation.z = Math.PI / 2; g.add(wheel);
      const hub = cyl(0.22, 0.22, 0.44, M.rust, wx, 0.55, wz, 10);
      hub.rotation.z = Math.PI / 2; g.add(hub);
    }
    // 翻倒后车身 footprint 向 local -x 移约1.35m: 碰撞体跟随偏移(此前东侧空气墙/西侧穿模)
    if (tipped) obbAt(x, z, ry, -1.35, 0, 1.85, 4.1, 1.7);
    else box(x, z, 1.35, 4.1, 2.9, ry); // 卡车OBB
  }
  function crateStack(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(rbox(1.3, 1.3, 1.3, 0.05, M.wood, 0, 0.65, 0));
    g.add(rbox(1.05, 1.05, 1.05, 0.05, M.woodDark, 1.15, 0.53, 0.4));
    const top = rbox(0.95, 0.95, 0.95, 0.05, M.wood, -0.15, 1.78, -0.1);
    top.rotation.y = 0.45; g.add(top);
    g.add(rbox(1.0, 0.13, 1.0, 0.05, M.snow, -0.15, 2.32, -0.1));
    g.add(cyl(0.34, 0.34, 0.95, M.armyGreen, -1.15, 0.48, 0.55, 14)); // fuel drum
    box(x, z, 0.68, 0.68, 2.4, ry);
    obbAt(x, z, ry, 1.15, 0.4, 0.55, 0.55, 1.05);
    obbAt(x, z, ry, -1.15, 0.55, 0.38, 0.38, 0.95);
  }
  function hedgehog(x, z, ry) { // anti-tank obstacle
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    for (const [rx, rz] of [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7], [0.5, 0.5], [-0.5, -0.5]]) {
      const beam = rbox(0.22, 2.6, 0.22, 0.04, M.rust, 0, 0.85, 0);
      beam.rotation.set(rx, 0, rz); g.add(beam);
    }
    g.add(ell(sphere(0.7, M.snow, 0, 0.2, 0, 10, 7), 1.3, 0.45, 1.3));
    circ(x, z, 1.15, 1.7);
  }
  function wireCoil(x, z, ry, len = 6) { // barbed-wire entanglement on stakes
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const n = Math.floor(len / 1.5);
    for (let i = 0; i <= n; i++) {
      const px = -len / 2 + i * (len / n);
      const stake = cyl(0.05, 0.07, 1.5, M.darkMetal, px, 0.7, (i % 2) * 0.5 - 0.25, 7);
      stake.rotation.z = (i % 2 ? 0.18 : -0.18); g.add(stake);
    }
    for (let i = 0; i < n; i++) {
      const coil = torus(0.52, 0.045, M.darkMetal, -len / 2 + (i + 0.5) * (len / n), 0.62, 0);
      coil.rotation.y = Math.PI / 2; coil.castShadow = false; g.add(coil);
      const coil2 = torus(0.4, 0.04, M.rust, -len / 2 + (i + 0.5) * (len / n), 1.0, 0.15);
      coil2.rotation.y = Math.PI / 2; coil2.castShadow = false; g.add(coil2);
    }
    box(x, z, len / 2, 0.52, 1.3, ry); // 铁丝圈直径~1.04贴合
  }
  function checkpoint(x, z, ry) { // 检查站 booth + striped barrier arm
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(rbox(2.6, 2.9, 2.6, 0.08, M.conc, 0, 1.45, 0));
    g.add(rbox(3.1, 0.25, 3.1, 0.06, M.snow, 0, 3.05, 0));
    g.add(flat(rbox(1.9, 0.95, 0.14, 0.25, M.glass, 0, 2.05, 1.32)));
    g.add(flat(rbox(0.14, 0.95, 1.9, 0.25, M.glass, 1.32, 2.05, 0)));
    g.add(rbox(0.95, 2.0, 0.14, 0.3, M.rust, -0.6, 1.0, 1.32));
    const pivot = cyl(0.3, 0.36, 1.1, M.red, 2.1, 0.55, 0.9, 12); g.add(pivot);
    const arm = group(2.1, 1.05, 0.9); arm.rotation.z = 0.5; g.add(arm); // raised, snapped
    for (let i = 0; i < 4; i++)
      arm.add(rbox(1.05, 0.16, 0.16, 0.04, i % 2 ? M.white : M.red, 0.6 + i * 1.05, 0, 0));
    box(x, z, 1.45, 1.45, 3.2, ry); // 检查站OBB(此前 r2.0 圆)
    obbAt(x, z, ry, 2.1, 0.9, 0.42, 0.42, 1.1); // 栏杆枢轴
  }
  function fuelDepot(x, z) { // horizontal tanks on saddles + drums
    const g = group(x, 0, z); st.add(g);
    for (let i = 0; i < 2; i++) {
      const tank = cyl(1.7, 1.7, 8.5, i ? M.rust : M.armyGreen, 0, 2.1, -2.6 + i * 5.2, 18);
      tank.rotation.z = Math.PI / 2; g.add(tank);
      g.add(ell(sphere(1.55, M.snow, 0, 3.55, -2.6 + i * 5.2, 12, 8), 2.4, 0.32, 0.95));
      for (const s of [-1, 1]) g.add(rbox(0.8, 1.1, 2.6, 0.08, M.concDark, 2.8 * s, 0.55, -2.6 + i * 5.2));
    }
    for (let i = 0; i < 5; i++)
      g.add(cyl(0.36, 0.36, 1.0, i % 2 ? M.rust : M.armyGreen, -5.4 + (i % 3) * 0.85, 0.5, 3.6 + Math.floor(i / 3) * 0.85, 12));
    // 双油罐各一块 OBB, 罐间通道可穿行(此前整块盒封死罐间+南侧探出约1m空气墙)
    box(x, z - 2.6, 4.3, 1.72, 3.8); box(x, z + 2.6, 4.3, 1.72, 3.8);
    circ(x - 4.55, z + 4.0, 1.15, 1.0); // 油桶堆在盒外此前可穿模
  }
  function radioMast(x, z) {
    const g = group(x, 0, z); st.add(g);
    g.add(rbox(4.6, 2.8, 3.6, 0.08, M.concDark, 0, 1.4, 0)); // equipment hut
    g.add(rbox(5.0, 0.3, 4.0, 0.06, M.snow, 0, 2.95, 0));
    g.add(flat(rbox(1.2, 0.9, 0.14, 0.25, M.glass, -1.1, 1.8, 1.82)));
    const mast = cyl(0.07, 0.16, 17, M.darkMetal, 3.4, 8.5, 0, 8); g.add(mast);
    for (let i = 0; i < 4; i++) {
      const cross = rbox(2.6 - i * 0.45, 0.09, 0.09, 0.03, M.darkMetal, 3.4, 11 + i * 1.9, 0);
      cross.rotation.y = i * 0.7; g.add(cross);
    }
    const dish = ell(sphere(1.5, M.white, 3.4, 7.2, 0.9, 14, 9), 1, 1, 0.35);
    dish.rotation.x = -0.6; g.add(dish);
    const beacon = flat(sphere(0.17, M.red, 3.4, 17.2, 0, 10, 8)); g.add(beacon);
    for (let i = 0; i < 3; i++) { // guy wires
      const a = i / 3 * Math.PI * 2 + 0.5;
      const wire = cyl(0.02, 0.02, 15.5, M.darkMetal, 3.4 + Math.cos(a) * 3.4, 7.4, Math.sin(a) * 3.4, 5);
      wire.rotation.set(Math.sin(a) * 0.44, 0, -Math.cos(a) * 0.44);
      wire.castShadow = false; g.add(wire);
    }
    box(x, z, 2.6, 2.1, 3.2); circ(x + 3.4, z, 0.45, 17);
  }
  const lampLights = [];
  function lampPost(x, z, ry, real) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(cyl(0.07, 0.12, 4.6, M.darkMetal, 0, 2.3, 0, 9));
    const arm = cyl(0.045, 0.045, 1.4, M.darkMetal, 0.6, 4.55, 0, 7);
    arm.rotation.z = Math.PI / 2 - 0.2; g.add(arm);
    g.add(mesh(new THREE.ConeGeometry(0.44, 0.4, 8), M.snow, 1.22, 4.72, 0));
    g.add(flat(sphere(0.15, M.bulb, 1.22, 4.48, 0, 11, 8)));
    circ(x, z, 0.35, 4.6);
    if (real) {
      const pl = new THREE.PointLight(0xbddcf5, 11, 26, 1.9);
      pl.position.set(x + Math.cos(ry) * 1.22, 4.4, z - Math.sin(ry) * 1.22);
      root.add(pl); lampLights.push(pl);
    }
  }

  // ---------- layout: asymmetric base zones, open/narrow alternating ----------
  // South staging clearing (spawn): tents west, truck east, sign arch behind
  tent(-16, 57, 0.25); tent(-25, 47, Math.PI / 2, 0.9); tent(24, 58, -0.35, 0.9);
  truck(17, 44, -0.55);
  crateStack(-11, 43, 0.4); crateStack(12, 54, -0.5); crateStack(-20, 64, 0.9);
  sandbagWall(-8, 60, 0.5); sandbagWall(9, 61, -0.45);
  fallenLog(-13, 36, 0.7, 6); fallenLog(14, 34, -0.5, 5.5);
  for (const s of [-1, 1]) {
    st.add(cyl(0.14, 0.18, 6.4, M.bark, 7.2 * s, 3.2, 63, 9));
    circ(7.2 * s, 63, 0.4, 6.4);
  }
  st.add(rbox(15.4, 0.28, 0.28, 0.06, M.woodDark, 0, 6.1, 63));
  lampPost(-7, 47, 0.4, true); lampPost(8, 52, Math.PI - 0.4, false);

  // Dense grove chokepoint (z 26..40): pillbox west, tower east, trench
  pillbox(-17, 29, 0.15);
  watchTower(27, 33, 10.5, -0.4);
  trench(16, 23, 0.45, 13);
  wireCoil(-13, 38, 0.55, 7); wireCoil(12, 29, -0.5, 6);
  hedgehog(-7.5, 33, 0.4); hedgehog(8, 38, -0.3);
  snowHill(-26, 40, 3.4, 1.8); rockCluster(21, 41, 1.1);
  shrub(-9, 27, 1.3); shrub(10, 24, 1.2);
  lampPost(-8, 31, 0.2, false);

  // River crossing checkpoint (centre trail crosses ice at z~9)
  checkpoint(-10.5, 17, 0.45);
  checkpoint(11.5, 0.5, Math.PI - 0.5);
  watchTower(-27, 3, 11.5, 0.7);
  pillbox(25, 11, Math.PI + 0.3);
  sandbagWall(-7, 20, 0.35, 5); sandbagWall(8, -3, -0.3, 5);
  crateStack(-15, 12, 0.8); crateStack(17, 5, -0.7);
  iceCluster(-13, 6, 1.15); iceCluster(14, 15, 1.05);
  lampPost(7.5, 12, Math.PI, true); lampPost(-8, 4, 0, false);

  // Open killing-ground snowfield (z -24..-2): zigzag trenches, wire, traps
  trench(-15, -9, 0.32, 17);
  trench(16, -15, -0.28, 17);
  trench(-14, -21, -0.2, 13);
  hedgehog(-7, -5, 0.2); hedgehog(7.5, -11, -0.4);
  hedgehog(-8, -17, 0.5); hedgehog(21, -7, 0.1);
  wireCoil(-20, -3, 0.45, 8); wireCoil(20, -22, -0.4, 8);
  wireCoil(9, -20, 0.15, 6);
  snowHill(-25, -26, 3.2, 1.7); snowHill(27, -25, 3.0, 1.6);
  rockCluster(-11, -14, 0.95); rockCluster(12, -5, 0.9);
  fallenLog(18, -19, 1.1, 6); fallenLog(-19, -18, -0.8, 5.5);
  iceCluster(-10, -25, 1.1); iceCluster(11, -26, 1.0);
  shrub(-6.5, -13, 1.25); shrub(6.5, -16, 1.2);
  for (const [px, pz] of [[-19.8, -9.0], [-11.2, -11.8]])
    st.add(cyl(0.07, 0.09, 2.6, M.bark, px, 1.3, pz, 8));
  lampPost(-7, -8, 0.3, false); lampPost(7, -19, Math.PI - 0.3, true);

  // West wing + behind-wing rear (x -34 trail, x -60 loop)
  pillbox(-43, 11, Math.PI / 2);
  tent(-52, 22, 0.5); tent(-56, 34, Math.PI / 2, 0.9);
  truck(-52, -27, 0.85, true); // claw-flipped wreck
  crateStack(-44, -16, 0.6); crateStack(-58, -6, -0.4); crateStack(-46, 52, 0.3);
  trench(-44, -38, 1.25, 12);
  watchTower(-62, 48, 10, 0.5);
  sandbagWall(-41, 30, 1.1, 5); wireCoil(-45, -2, 1.3, 7);
  snowHill(-50, -44, 3.6, 1.9); rockCluster(-40, 42, 1.15);
  iceCluster(-47, 6, 1.2); fallenLog(-55, 12, 1.4, 6.5);
  lampPost(-37, 24, 0.8, false); lampPost(-37, -18, 0.8, false);

  // East wing + behind-wing rear (x +34 trail, x +60 loop)
  pillbox(43, -18, -Math.PI / 2);
  fuelDepot(52, 3);
  tent(52, 30, -0.6); tent(58, 44, Math.PI / 2, 0.9);
  truck(50, 52, 2.6);
  crateStack(44, 20, -0.5); crateStack(58, -18, 0.7); crateStack(46, -44, -0.3);
  trench(45, 40, -1.2, 12);
  watchTower(63, -34, 11, -0.6);
  sandbagWall(41, -6, -1.05, 5); wireCoil(46, 12, -1.35, 7);
  snowHill(51, -48, 3.4, 1.8); rockCluster(41, 54, 1.1);
  iceCluster(48, -30, 1.15); fallenLog(56, 16, -1.2, 6);
  lampPost(37, 26, Math.PI - 0.8, false); lampPost(37, -14, Math.PI - 0.8, true);

  // North corners: radio mast NW, depot tents NE — loops stay open round them
  radioMast(-50, -56);
  tent(50, -58, 0.4); crateStack(60, -56, 0.5); crateStack(42, -62, -0.6);
  watchTower(-68, -62, 10.5, 0.9); watchTower(69, -60, 10, -0.9);

  // Boss arena ring: ice shards + pines at r~20-23, gaps south / wings / north
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2 + 0.2;
    const x = Math.cos(a) * 21.5, z = -38 + Math.sin(a) * 21.5;
    if (z > -30 && Math.abs(x) < 9) continue;          // south entrance
    if (Math.abs(z + 38) < 6.5 && Math.abs(x) > 16) continue; // wing entries
    if (z < -56 && Math.abs(x) < 10) continue;         // north loop gap
    if (i % 2) iceCluster(x, z, 1.25); else pine(x, z, 1.25, rnd() * 3, i % 4 === 0 ? 1 : 0);
  }
  sandbagWall(-12, -27, 0.4, 5); sandbagWall(12.5, -28, -0.35, 5);
  sandbagWall(-13, -49, -0.4, 5); sandbagWall(13, -50, 0.35, 5);
  crateStack(-17, -38, 0.7); crateStack(17.5, -37, -0.6);

  // Tiger cliff den across the north (not a hall): jagged rock face,
  // cave mouth, carved tiger, icefall. Wings pass round both ends.
  {
    for (let i = 0; i < 11; i++) {
      const x = -33 + i * 6.6, h = 10 + ((i * 37) % 5) * 1.7;
      const crag = ell(sphere(4.6, i % 2 ? M.rockDark : M.rock, x, h * 0.32, -71 - (i % 3), 12, 9),
        1.05, h / 7.2, 0.85);
      crag.rotation.y = i * 0.7; st.add(crag);
      st.add(ell(sphere(3.4, M.snow, x, h * 0.78, -70.5 - (i % 3), 11, 8), 1.15, 0.4, 0.8));
      box(x, -71, 3.6, 3.4, h);
    }
    // cave mouth west of centre + glow deep inside
    const cave = flat(mesh(new THREE.CircleGeometry(3.6, 22), M.dark, -9, 3.1, -66.8));
    cave.scale.y = 1.15; st.add(cave);
    const caveGlow = flat(mesh(new THREE.CircleGeometry(2.5, 20), M.glow, -9, 2.7, -66.6));
    caveGlow.scale.y = 1.1; caveGlow.receiveShadow = false; st.add(caveGlow);
    for (let i = 0; i < 7; i++) { // fangs of ice over the cave mouth
      const fang = mesh(new THREE.ConeGeometry(0.32, 2.2 - (i % 3) * 0.5, 8), M.crystal,
        -12.4 + i * 1.15, 6.6 - Math.abs(i - 3) * 0.35, -66.4);
      fang.rotation.x = Math.PI; fang.castShadow = false; st.add(fang);
    }
    // frozen waterfall east of the cave
    const fall = rbox(3.4, 11, 0.7, 0.2, M.ice, 17, 5.5, -67.5);
    fall.rotation.x = 0.1; st.add(fall);
    for (let i = 0; i < 5; i++)
      st.add(ell(sphere(0.8, M.snow, 15.6 + i * 0.75, 0.35, -65.9, 10, 7), 1.1, 0.55, 1));
    // carved tiger guardian on a rock plinth, east of the den
    const tg = group(8, 0, -63.5); tg.rotation.y = 0.25; st.add(tg);
    tg.add(ell(sphere(2.1, M.rock, 0, 0.7, 0, 13, 9), 1.25, 0.55, 1.1));
    tg.add(ell(sphere(1.45, M.tiger, 0, 2.6, -0.3, 16, 12), 0.95, 1.0, 1.3));
    tg.add(ell(sphere(0.92, M.tiger, 0, 4.0, 0.65, 15, 11), 1.05, 0.95, 1));
    for (const e of [-1, 1]) {
      tg.add(ell(sphere(0.32, M.tiger, 0.6 * e, 4.8, 0.4, 10, 8), 1, 1, 0.55));
      const eye = sphere(0.16, M.crystal, 0.4 * e, 4.15, 1.45, 10, 8);
      eye.castShadow = false; tg.add(eye);
      tg.add(ell(sphere(0.45, M.tiger, 1.0 * e, 2.0, 0.85, 11, 8), 0.75, 1.3, 0.9));
      const fang = mesh(new THREE.ConeGeometry(0.1, 0.7, 8), M.snow, 0.45 * e, 3.35, 1.4);
      fang.rotation.x = Math.PI; tg.add(fang);
    }
    for (let i = 0; i < 3; i++) {
      const band = torus(1.28 - i * 0.13, 0.1, M.stripe, 0, 3.2 - i * 0.6, -0.45 - i * 0.32);
      band.rotation.x = Math.PI / 2 - 0.5; tg.add(band);
    }
    tg.add(ell(sphere(1.2, M.snow, 0, 3.85, -0.65, 12, 9), 1.15, 0.42, 1.1));
    circ(8, -63.5, 2.5, 5.2);
    lampPost(-16, -58, 0.5, false);
  }

  // ---------- gameplay pickups (new positions, on the routes) ----------
  const ammoCrates = [
    buildAmmoCrate(-13, 47, 0.6),     // spawn clearing west
    buildAmmoCrate(-34, 15, 1.2),     // west wing trail
    buildAmmoCrate(34, 7, -1.1),      // east wing trail
    buildAmmoCrate(-57, -34, 0.4),    // behind west wing
    buildAmmoCrate(57, -42, -0.5),    // behind east wing
    buildAmmoCrate(15, -55, 0.2),     // behind the boss, north loop
  ];
  const explosives = [
    buildIceKeg(6.5, 35),             // grove chokepoint edge
    buildIceKeg(-29, 1),              // west of river checkpoint
    buildIceKeg(29, -21),             // east killing-ground
    buildIceKeg(-7, -27.5), // 避开冰岩(此前贴入)             // arena approach
  ];
  ammoCrates.forEach(c => root.add(c));
  explosives.forEach(e => root.add(e));

  // ---------- seeded forest scatter (keeps every route clear) ----------
  const keepOut = [[0, 50, 8], [0, -38, 18.5],
    [-23, 36, 5], [23, 28, 5], [-24, 14, 5], [24, 4, 5],
    [-23, -8, 5], [23, -18, 5], [-25, -28, 5], [25, -32, 5],
    ...ammoCrates.map(c => [c.position.x, c.position.z, 3.6]),
    ...explosives.map(e => [e.position.x, e.position.z, 3.6])];
  const hitsCollider = (x, z, pad) => colliders.some(c => c.r !== undefined
    ? Math.hypot(x - c.x, z - c.z) < c.r + pad
    : Math.abs(x - c.x) < c.hw + pad && Math.abs(z - c.z) < c.hd + pad);
  const onRoute = (x, z) =>
    (Math.abs(x) < 6.2 && z > -58 && z < 64) ||                       // centre
    (Math.abs(Math.abs(x) - 34) < 4.4 && z > -62 && z < 62) ||        // wings
    (Math.abs(Math.abs(x) - 60) < 3.8 && z > -60 && z < 60) ||        // behind wings
    Math.abs(z - (8 - 0.38 * x)) < 6.8 ||                             // river
    (Math.abs(z + 50) < 4.5 && Math.abs(x) < 36 && z < -44) ||        // north loop
    (Math.abs(z - 47) < 4 && Math.abs(x) < 36);                       // south link
  const clearSpot = (x, z, pad) =>
    !onRoute(x, z) &&
    !keepOut.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr) &&
    !hitsCollider(x, z, pad);
  // dense primeval forest; thinner on the killing-ground and clearings
  for (let i = 0, placed = 0; i < 900 && placed < 165; i++) {
    const x = (rnd() * 2 - 1) * 81, z = (rnd() * 2 - 1) * 81;
    if (!clearSpot(x, z, 1.5)) continue;
    const openField = (x / 21) ** 2 + ((z + 14) / 12) ** 2 < 1;
    const clearing = Math.hypot(x, z - 50) < 14 || Math.hypot(x, z + 38) < 24;
    if (openField && rnd() < 0.88) continue;
    if (clearing && rnd() < 0.75) continue;
    const kind = rnd() < 0.14 ? 1 : rnd() < 0.3 ? 2 : 0;
    pine(x, z, 0.85 + rnd() * 0.65, rnd() * 3, kind);
    placed++;
  }
  for (let i = 0, placed = 0; i < 520 && placed < 150; i++) {
    const x = (rnd() * 2 - 1) * 80, z = (rnd() * 2 - 1) * 80;
    if (!clearSpot(x, z, 0.35)) continue;
    const r = rnd();
    if (r < 0.3) shrub(x, z, 0.8 + rnd() * 0.7);
    else if (r < 0.55) st.add(ell(sphere(0.55 + rnd() * 0.9, rnd() < 0.5 ? M.snow : M.snowBlue,
      x, 0.1, z, 10, 7), 1.4, 0.3, 1.05)); // 雪包压到膝高下免穿身
    else if (r < 0.72) {
      const s = 0.16 + rnd() * 0.4;
      const rock = ell(sphere(s, M.rock, x, s * 0.45, z, 9, 7), 1.1, 0.65, 0.85);
      rock.rotation.y = rnd() * 3; st.add(rock);
      st.add(ell(sphere(s * 0.8, M.snow, x, s * 0.8, z, 8, 6), 1.1, 0.4, 0.85));
    } else if (r < 0.86) {
      const sh = mesh(new THREE.ConeGeometry(0.13, 0.6 + rnd() * 0.6, 7), M.crystal, x, 0.32, z);
      sh.rotation.set((rnd() - 0.5) * 0.5, 0, (rnd() - 0.5) * 0.5);
      sh.castShadow = false; st.add(sh);
    } else fallenLog(x, z, rnd() * Math.PI, 3.6 + rnd() * 2.2);
    placed++;
  }
  // edge forest + mountains beyond the bounds (no wall: the forest is the wall)
  for (let i = 0; i < 44; i++) {
    const a = i / 44 * Math.PI * 2 + rnd() * 0.12;
    const d = 94 + rnd() * 26;
    pine(Math.cos(a) * d, Math.sin(a) * d, 1.6 + rnd() * 0.8, rnd() * 3, i % 5 === 4 ? 1 : 0, false);
  }
  function mountain(x, z, r, h) {
    const m = mesh(new THREE.ConeGeometry(r, h, 9), M.rockDark, x, h / 2 - 1, z);
    m.rotation.y = rnd() * 3; st.add(m);
    const cap = mesh(new THREE.ConeGeometry(r * 0.44, h * 0.42, 9), M.snow, x, h * 0.79 - 1, z);
    cap.rotation.y = m.rotation.y; st.add(cap);
  }
  mountain(-72, -132, 48, 46); mountain(14, -144, 58, 56); mountain(86, -126, 44, 42);
  mountain(-132, -42, 46, 44); mountain(-126, 54, 42, 38);
  mountain(132, -30, 48, 46); mountain(126, 62, 42, 40);
  mountain(-66, 132, 46, 42); mountain(74, 134, 50, 44);
  // drifting snow motes (1 draw call)
  {
    const n = 150, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (rnd() - 0.5) * 155;
      pos[i * 3 + 1] = 0.5 + rnd() * 3.6;
      pos[i * 3 + 2] = (rnd() - 0.5) * 155;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff,
      size: 0.13, transparent: true, opacity: 0.55, depthWrite: false }));
    pts.frustumCulled = false; pts.userData.noMerge = true; st.add(pts);
  }
  st.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  mergeByMaterial(st, { sector: 56 }); // 分区合并恢复视锥/阴影裁剪
  return { group: root, explosives, ammoCrates, lampLights, colliders, bounds: 83.5 };
}
