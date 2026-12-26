// Stage 5 — REBUILT FROM SCRATCH (2026-12-15, user: other maps must not
// reuse the stage-1 skeleton). No north-south avenue, no symmetric shed
// rows, no north hall, no perimeter wall/gate, no layout-overlay call.
// This is a city the yellow giant bear has already destroyed: a winding
// cracked boulevard threads between leaning half-collapsed towers, a
// broken elevated highway crosses the east side with its deck fallen
// into the street, meteor craters crater the blocks, and beehives /
// honey have colonised the ruins — comb masses on facades, honey
// rivers, toppled bee statues, smashed apiary boxes. Player spawn z=50,
// boss z=-38 in the great crater. Centre route, both x=+-34 wing
// streets and the loops behind the wings (x=+-60, north behind the
// crater) all stay passable; rubble never seals a route. Static
// geometry merged by material; explosives/ammo stay separate.
// Deterministic (seeded scatter).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT, pbr, wetSurface } from '../materials.js?v=20261226-1509';
import { sphere, capsule, cyl, lathe, ell, group, mesh, mergeByMaterial } from './helpers.js?v=20261226-1509';
import { buildAmmoCrate } from './scene1.js?v=20261226-1509';

const rbox = (w, h, d, r, mat, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d,
  (Math.min(w, h, d) < 0.85 || Math.max(w, h, d) > 7) ? 1 : 2, r), mat, x, y, z);
const torus = (r, tube, mat, x, y, z, arc = Math.PI * 2) =>
  mesh(new THREE.TorusGeometry(r, tube, 7, r < 0.55 ? 12 : 18, arc), mat, x, y, z);
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// honey-pot bomb explosive (unchanged gameplay contract: hp 30, 400 centre)
let _bombMats = null;
export function buildHoneyBomb(x, z) {
  if (!_bombMats) _bombMats = {
    clay: pbr('brick', { rx: 1.6, ry: 1.2, bump: 0.7, color: 0xb0704e }),
    band: new THREE.MeshStandardMaterial({ color: 0xc03028, roughness: 0.45,
      emissive: 0x7a1408, emissiveIntensity: 0.6 }),
    honey: wetSurface({ color: 0xe09a22, roughness: 0.42, env: 0.45, emissive: 0x8a4d08, emissiveIntensity: 0.55 }),
    wood: pbr('wood', { rx: 1, ry: 1, bump: 0.6, color: 0xc9a06a }),
    ring: new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true,
      opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }),
    pillar: new THREE.MeshBasicMaterial({ color: 0xffb03a, transparent: true,
      opacity: 0.08, side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false }),
  };
  const g = group(x, 0, z);
  g.add(lathe([[0.02, 0.05], [0.42, 0.07], [0.58, 0.38], [0.62, 0.8],
    [0.5, 1.22], [0.36, 1.4], [0.4, 1.52], [0.34, 1.56]], _bombMats.clay, 0, 0, 0, 22));
  const rim = torus(0.38, 0.07, _bombMats.clay, 0, 1.54, 0);
  rim.rotation.x = Math.PI / 2; g.add(rim);
  g.add(cyl(0.63, 0.63, 0.24, _bombMats.band, 0, 0.74, 0, 22));
  for (const y of [0.3, 1.16]) {
    const rib = torus(0.6, 0.032, MAT.darkMetal, 0, y, 0);
    rib.rotation.x = Math.PI / 2; g.add(rib);
  }
  const surface = ell(sphere(0.36, _bombMats.honey, 0, 1.56, 0, 18, 12), 1, 0.34, 1);
  surface.castShadow = false; g.add(surface);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + 0.6;
    const len = 0.45 + (i % 3) * 0.22;
    const drip = capsule(0.055, len, _bombMats.honey,
      Math.cos(a) * 0.56, 1.42 - len / 2, Math.sin(a) * 0.56);
    drip.castShadow = false; g.add(drip);
    const bead = sphere(0.085, _bombMats.honey,
      Math.cos(a) * 0.58, 1.4 - len, Math.sin(a) * 0.58, 11, 8);
    bead.castShadow = false; g.add(bead);
  }
  const dipper = group(0.12, 1.5, 0); dipper.rotation.z = -0.55; g.add(dipper);
  dipper.add(cyl(0.035, 0.045, 1.15, _bombMats.wood, 0, 0.55, 0, 9));
  for (let i = 0; i < 4; i++) {
    const disc = cyl(0.16 - Math.abs(i - 1.5) * 0.03, 0.16 - Math.abs(i - 1.5) * 0.03,
      0.09, _bombMats.honey, 0, 0.02 + i * 0.13, 0, 14);
    disc.castShadow = false; dipper.add(disc);
  }
  for (const s of [-1, 1]) g.add(rbox(0.12, 0.22, 0.54, 0.03, MAT.darkMetal, 0.38 * s, 0.08, 0));
  const ring = mesh(new THREE.RingGeometry(0.98, 1.22, 40), _bombMats.ring.clone(), 0, 0.03, 0);
  ring.rotation.x = -Math.PI / 2; ring.castShadow = false; ring.receiveShadow = false; g.add(ring);
  const pillar = mesh(new THREE.CylinderGeometry(0.34, 0.58, 7, 18, 1, true),
    _bombMats.pillar, 0, 3.5, 0);
  pillar.castShadow = false; pillar.receiveShadow = false; g.add(pillar);
  ring.userData.noMerge = true; // ring 逐个呼吸动画不并
  mergeByMaterial(g); // 爆炸物组内按材质合并(组身份/显隐不变)
  g.userData = { explosive: true, marker: null, ring, radius: 10, damage: 400, hp: 30 };
  return g;
}

export function buildScene5() {
  const root = group();
  const st = group(); root.add(st);
  const colliders = [];
  const rnd = mulberry32(20261222);
  const M = {
    ground: pbr('ground', { rx: 22, ry: 22, bump: 0.8, env: 0.14, color: 0x8a7c6c }),
    apron: pbr('ground', { rx: 40, ry: 40, bump: 0.6, env: 0.1, color: 0x776c5e }),
    asphalt: pbr('concrete', { rx: 10, ry: 10, bump: 0.7, env: 0.16, color: 0x5c5c60 }),
    asphaltOld: pbr('concrete', { rx: 8, ry: 8, bump: 0.8, env: 0.14, color: 0x6e6a62 }),
    plaza: pbr('concrete', { rx: 14, ry: 14, bump: 0.6, env: 0.18, color: 0x9a8f7e }),
    brick: pbr('brick', { rx: 7, ry: 3.2, bump: 1.1, color: 0xa88a74 }),
    brickDark: pbr('brick', { rx: 7, ry: 3.2, bump: 1.1, color: 0x7e6a5c }),
    brickPale: pbr('brick', { rx: 7, ry: 3.2, bump: 1.0, color: 0xbfae9c }),
    conc: MAT.concrete,
    concDark: pbr('concrete', { rx: 3, ry: 2, bump: 1.0, color: 0x84807a }),
    rust: MAT.rustMetal,
    wood: MAT.wood,
    woodDark: pbr('wood', { rx: 2, ry: 2, bump: 0.8, color: 0x6e563e }),
    glass: MAT.glassDark,
    darkMetal: MAT.darkMetal,
    sandbag: MAT.sandbag,
    bulb: new THREE.MeshStandardMaterial({ color: 0xffe2b8, emissive: 0xffb45e, emissiveIntensity: 1.0 }),
    honey: wetSurface({ color: 0xd98a1e, roughness: 0.42, env: 0.42 }),
    honeyLight: new THREE.MeshStandardMaterial({ color: 0xe8a83a, roughness: 0.38, envMapIntensity: 0.36 }),
    honeyDark: new THREE.MeshStandardMaterial({ color: 0x9c5c12, roughness: 0.44, envMapIntensity: 0.32 }),
    comb: new THREE.MeshStandardMaterial({ color: 0xdda63c, roughness: 0.64, envMapIntensity: 0.26 }),
    wax: new THREE.MeshStandardMaterial({ color: 0xe2bc62, roughness: 0.74, envMapIntensity: 0.22 }),
    clay: pbr('brick', { rx: 1.6, ry: 1.2, bump: 0.7, color: 0xa86a4c }),
    clayDark: pbr('brick', { rx: 1.6, ry: 1.2, bump: 0.7, color: 0x85543a }),
    hiveWhite: new THREE.MeshStandardMaterial({ color: 0xd8cfba, roughness: 0.82, envMapIntensity: 0.2 }),
    hiveYellow: new THREE.MeshStandardMaterial({ color: 0xd8ac42, roughness: 0.8, envMapIntensity: 0.22 }),
    hiveBlue: new THREE.MeshStandardMaterial({ color: 0x6e8a9c, roughness: 0.8, envMapIntensity: 0.22 }),
    weed: new THREE.MeshStandardMaterial({ color: 0x5c6e3e, roughness: 0.96, envMapIntensity: 0.14 }),
    vine: new THREE.MeshStandardMaterial({ color: 0x465e34, roughness: 0.95, envMapIntensity: 0.14 }),
    bark: pbr('wood', { rx: 1.5, ry: 3, bump: 1.1, color: 0x5e4a38 }),
    rock: new THREE.MeshStandardMaterial({ color: 0x7a756c, roughness: 0.96, envMapIntensity: 0.18 }),
    rubble: new THREE.MeshStandardMaterial({ color: 0x8d8478, roughness: 0.97, envMapIntensity: 0.15 }),
    char: new THREE.MeshStandardMaterial({ color: 0x2c2622, roughness: 1, envMapIntensity: 0.08 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x17120e, roughness: 1 }),
    glow: new THREE.MeshBasicMaterial({ color: 0xffb03a, transparent: true,
      opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }),
    lineY: new THREE.MeshBasicMaterial({ color: 0xd8a83a, transparent: true,
      opacity: 0.35, depthWrite: false }),
    beeYellow: new THREE.MeshStandardMaterial({ color: 0xd8a42c, roughness: 0.78, envMapIntensity: 0.24 }),
    stripe: new THREE.MeshStandardMaterial({ color: 0x241a10, roughness: 0.88, envMapIntensity: 0.16 }),
    wing: new THREE.MeshStandardMaterial({ color: 0xeef2f2, roughness: 0.3,
      transparent: true, opacity: 0.42, envMapIntensity: 0.45, side: THREE.DoubleSide }),
    bearFur: new THREE.MeshStandardMaterial({ color: 0xc9982e, roughness: 0.92, envMapIntensity: 0.18 }),
    red: new THREE.MeshStandardMaterial({ color: 0xa82418, roughness: 0.7, envMapIntensity: 0.25 }),
    white: new THREE.MeshStandardMaterial({ color: 0xddd6c6, roughness: 0.85, envMapIntensity: 0.18 }),
    far: new THREE.MeshStandardMaterial({ color: 0x8d8272, roughness: 0.97, envMapIntensity: 0.12 }),
  };
  const flowerMats = [0xc94a5e, 0xe8dcc8, 0xe0b83a, 0x8a5ea8].map(col =>
    new THREE.MeshStandardMaterial({ color: col, roughness: 0.85, envMapIntensity: 0.18 }));
  const flat = m => { m.castShadow = false; return m; };
  const box = (x, z, hw, hd, h = 6, ry = 0, extra) => colliders.push({ x, z, hw, hd, h, ry, ...extra });
  const circ = (x, z, r, h = 4, extra) => colliders.push({ x, z, r, h, ...extra });
  // 旋转组内局部偏移 -> 世界坐标的 OBB/圆碰撞(与模型同朝向, 所见即所挡)
  const obbAt = (x, z, ry, lx, lz, hw, hd, h, extra) => box(
    x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry),
    hw, hd, h, ry, extra);
  const circAt = (x, z, ry, lx, lz, r, h, extra) => circ(
    x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry),
    r, h, extra);
  function segColliders(x, z, ry, len, r, h = 1.6) {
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
    c.fillStyle = red ? '#a81e12' : sign ? '#4c3d22' : '#ddd5c2'; c.fillRect(0, 0, 1024, 192);
    let seed = text.length * 7919 + Math.round(x * 13 + z * 7);
    const rnd2 = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 360; i++) { // soot / dust / scorch
      c.fillStyle = `rgba(${sign ? '240,220,170' : red ? '50,14,8' : '90,76,60'},${0.06 + rnd2() * 0.24})`;
      c.fillRect(rnd2() * 1024, rnd2() * 192, 8 + rnd2() * 110, 3 + rnd2() * 30);
    }
    for (let i = 0; i < 22; i++) { // honey drips from the top edge
      c.fillStyle = `rgba(216,138,30,${0.14 + rnd2() * 0.3})`;
      const sx = rnd2() * 1024, len = 36 + rnd2() * 120;
      c.fillRect(sx, 0, 3 + rnd2() * 6, len);
      c.beginPath(); c.arc(sx + 3, len, 5 + rnd2() * 5, 0, Math.PI * 2); c.fill();
    }
    // bear claw slashes torn across the board
    c.strokeStyle = 'rgba(26,18,12,.6)'; c.lineWidth = 8; c.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      c.beginPath(); c.moveTo(800 + i * 44, 14); c.lineTo(730 + i * 44, 180); c.stroke();
    }
    if (red || sign) { c.strokeStyle = sign ? 'rgba(246,226,180,.6)' : 'rgba(255,230,190,.75)';
      c.lineWidth = 5; c.strokeRect(12, 12, 1000, 168); }
    c.fillStyle = red ? '#f6ecd8' : sign ? '#f6e8c8' : '#b02318';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const chars = [...text.replace(/ /g, '')];
    const fs = Math.min(150, 940 / Math.max(chars.length, 1) * 1.45);
    c.font = `900 ${fs}px "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif`;
    const step = 940 / chars.length;
    chars.forEach((ch, i) => c.fillText(ch, 42 + step * (i + 0.5), 100 + (rnd2() - 0.5) * 5));
    const texS = new THREE.CanvasTexture(cv);
    texS.colorSpace = THREE.SRGBColorSpace; texS.anisotropy = 8;
    const m = mesh(new THREE.PlaneGeometry(w, w * 192 / 1024),
      new THREE.MeshStandardMaterial({ map: texS, roughness: 0.94 }), x, y, z);
    m.rotation.y = ry; m.rotation.z = tilt;
    m.castShadow = false; m.receiveShadow = true;
    st.add(m); return m;
  }

  // ---------- terrain: rubble ground, winding boulevard, wing streets,
  // cross streets, honey rivers, craters. No straight avenue. ----------
  const ground = flat(mesh(new THREE.PlaneGeometry(176, 176), M.ground, 0, 0, 0));
  ground.rotation.x = -Math.PI / 2; st.add(ground);
  const apron = flat(mesh(new THREE.CircleGeometry(185, 44), M.apron, 0, -0.05, 0));
  apron.rotation.x = -Math.PI / 2; st.add(apron);
  function patch(x, z, r, mat, sy = 0.74, y = 0.025) {
    const p = flat(mesh(new THREE.CircleGeometry(r, 26), mat, x, y, z));
    p.rotation.x = -Math.PI / 2; p.rotation.z = rnd() * 3; p.scale.y = sy;
    st.add(p); return p;
  }
  // scorched / dust patches where blocks burned
  for (const [x, z, r] of [[-26, 38, 14], [24, 42, 13], [-30, 2, 15], [30, -8, 14],
    [-26, -28, 13], [28, -30, 12], [-54, 26, 14], [56, 20, 13], [-56, -20, 14],
    [56, -36, 12], [0, 68, 13], [-46, 60, 11], [48, 62, 11]])
    patch(x, z, r, rnd() < 0.5 ? M.char : M.rubble);
  patch(0, 50, 11, M.plaza, 0.8, 0.03); // spawn plaza remnant
  // street = chain of overlapping asphalt slabs following a bent path,
  // with cracked centre dashes. Flat: always walkable.
  function street(pts, wdt, mat = M.asphalt) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
      const len = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(z2 - z1, x2 - x1);
      const seg = flat(rbox(len + wdt * 0.7, 0.07, wdt, 0.03, mat,
        (x1 + x2) / 2, 0.035, (z1 + z2) / 2));
      seg.rotation.y = -ang; st.add(seg);
      const dashes = Math.floor(len / 4.2);
      for (let dI = 0; dI < dashes; dI++) {
        const t = (dI + 0.5) / dashes;
        if (rnd() < 0.3) continue; // dashes worn away
        const dash = flat(rbox(1.9, 0.03, 0.32, 0.01, M.white,
          x1 + (x2 - x1) * t, 0.085, z1 + (z2 - z1) * t));
        dash.rotation.y = -ang; dash.receiveShadow = false; st.add(dash);
      }
      for (let cr = 0; cr < Math.floor(len / 5); cr++) { // cracks
        const t = rnd();
        const crack = flat(rbox(1.6 + rnd() * 2.4, 0.025, 0.16, 0.01, M.char,
          x1 + (x2 - x1) * t + (rnd() - 0.5) * wdt * 0.6, 0.08,
          z1 + (z2 - z1) * t + (rnd() - 0.5) * wdt * 0.6));
        crack.rotation.y = rnd() * 3; crack.receiveShadow = false; st.add(crack);
      }
    }
  }
  // winding boulevard spawn -> crater (bends west, east, west)
  street([[0, 64], [-2, 48], [-7, 33], [3, 18], [6, 3], [-3, -12], [-1, -26]], 11);
  // wing streets x=+-34 and behind-wing streets x=+-60 (also bent)
  street([[-34, 62], [-36, 42], [-33, 22], [-35, 2], [-33, -18], [-35, -38], [-32, -58]], 9, M.asphaltOld);
  street([[34, 62], [36, 44], [33, 24], [35, 4], [33, -16], [35, -36], [32, -58]], 9, M.asphaltOld);
  street([[-60, 56], [-62, 34], [-59, 12], [-61, -10], [-59, -32], [-56, -54]], 8, M.asphaltOld);
  street([[60, 58], [62, 36], [59, 14], [61, -8], [59, -30], [56, -52]], 8, M.asphaltOld);
  // broken cross streets (segments, gaps where craters ate them)
  street([[-58, 44], [-34, 46], [-12, 44]], 8, M.asphaltOld);
  street([[14, 40], [34, 42], [56, 44]], 8, M.asphaltOld);
  street([[-56, -2], [-34, 0], [-14, -4]], 8, M.asphaltOld);
  street([[16, -8], [34, -6], [54, -10]], 8, M.asphaltOld);
  street([[-34, -44], [-16, -52], [2, -56], [18, -52], [34, -44]], 8.5, M.asphaltOld);
  const sr = flat(mesh(new THREE.RingGeometry(1.7, 2.0, 36), M.lineY, 0, 0.1, 50));
  sr.rotation.x = -Math.PI / 2; sr.receiveShadow = false; st.add(sr);
  // honey rivers: amber flows from the hive towers toward the crater
  function honeyRiver(pts, wdt) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
      const steps = Math.max(2, Math.round(Math.hypot(x2 - x1, z2 - z1) / 3));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const p = flat(mesh(new THREE.CircleGeometry(wdt * (0.8 + rnd() * 0.45), 16),
          rnd() < 0.45 ? M.honey : M.honeyLight,
          x1 + (x2 - x1) * t, 0.075, z1 + (z2 - z1) * t));
        p.rotation.x = -Math.PI / 2; p.scale.y = 0.75; p.rotation.z = rnd() * 3;
        st.add(p);
      }
    }
  }
  honeyRiver([[-44, -34], [-32, -30], [-20, -33], [-10, -37]], 2.2);
  honeyRiver([[46, -38], [34, -34], [22, -36], [11, -38]], 2.2);
  honeyRiver([[-20, 24], [-14, 14], [-8, 4], [-4, -6]], 1.7);
  honeyRiver([[24, 28], [18, 18], [12, 8]], 1.6);
  // meteor craters: scorched bowl (flat disc), raised rim rocks with gaps,
  // glowing honey/ember heart. Boss crater is the arena itself.
  function crater(x, z, r, heartMat) {
    const bowl = flat(mesh(new THREE.CircleGeometry(r, 36), M.char, x, 0.05, z));
    bowl.rotation.x = -Math.PI / 2; st.add(bowl);
    const inner = flat(mesh(new THREE.CircleGeometry(r * 0.58, 30), heartMat, x, 0.07, z));
    inner.rotation.x = -Math.PI / 2; inner.scale.y = 0.86; st.add(inner);
    const n = Math.round(r * 1.5);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + rnd() * 0.14;
      if (Math.sin(a) > 0.86 || Math.abs(Math.cos(a)) > 0.94) continue; // entry gaps S/E/W
      const rx = x + Math.cos(a) * r * 0.98, rz = z + Math.sin(a) * r * 0.98;
      const s = 0.7 + rnd() * 1.1;
      const rock = ell(sphere(s, i % 3 ? M.rubble : M.char, rx, s * 0.4, rz, 10, 7),
        1.25, 0.72, 0.95);
      rock.rotation.y = rnd() * 3; st.add(rock);
      circ(rx, rz, s * 0.72, s * 0.95); // 坑缘石碰撞贴合石身, 石间缝可过人(r.8 时西北坑缘两石间 1.02m 缝+附楼成楔点)
    }
    for (let i = 0; i < 7; i++) { // ejecta streaks
      const a = rnd() * Math.PI * 2;
      const streak = flat(rbox(r * 0.85, 0.03, 0.5, 0.01, M.char,
        x + Math.cos(a) * r * 1.35, 0.045, z + Math.sin(a) * r * 1.35));
      streak.rotation.y = -a; streak.receiveShadow = false; st.add(streak);
    }
  }
  crater(0, -38, 16.5, M.honey);       // boss arena crater
  crater(-33, 27, 8.5, M.honeyLight);  // west block crater (wing street edge)
  crater(31, 47, 7.5, M.char);         // south-east crater near spawn
  crater(37, -29, 7, M.honeyLight);    // east crater under the overpass
  crater(-47, -47, 7.5, M.char);       // north-west rear crater
  // claw gouges torn across the boulevard south of the crater
  for (let i = 0; i < 5; i++) {
    const gouge = flat(rbox(0.36, 0.03, 5.2, 0.01, M.char, -2.6 + i * 1.3, 0.09, -20));
    gouge.rotation.y = 0.2; gouge.receiveShadow = false; st.add(gouge);
  }

  // ---------- ruin structures ----------
  // layered hive mass colonising a facade / rubble (lathe + wax bands)
  function hiveMass(parent, x, y, z, R, H, faceA = 0) {
    const g = group(x, y, z); g.rotation.y = faceA; parent.add(g);
    const profile = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const f = Math.sin(Math.PI * (0.14 + 0.72 * t)) * (1 + 0.06 * Math.sin(t * 30));
      profile.push([Math.max(R * f, 0.05), t * H]);
    }
    g.add(lathe(profile, M.comb, 0, 0, 0, 16));
    for (let i = 1; i <= 4; i++) {
      const t = i / 5;
      const band = torus(R * Math.sin(Math.PI * (0.14 + 0.72 * t)) * 1.01, R * 0.05,
        M.honeyDark, 0, t * H, 0);
      band.rotation.x = Math.PI / 2; g.add(band);
    }
    g.add(ell(sphere(R * 0.4, M.wax, 0, H * 0.98, 0, 12, 9), 1, 0.55, 1));
    const hole = flat(ell(sphere(R * 0.2, M.dark, 0, H * 0.32, R * 0.84, 11, 8), 1, 1.25, 0.4));
    g.add(hole);
    for (let i = 0; i < 3; i++) {
      const a = 0.8 + i * 1.7, len = H * (0.24 + (i % 2) * 0.12);
      const drip = cyl(R * 0.035, R * 0.065, len, M.honey,
        Math.sin(a) * R * 0.9, H * 0.6 - len / 2, Math.cos(a) * R * 0.9, 7);
      drip.castShadow = false; g.add(drip);
    }
    return g;
  }
  function honeyPot(parent, x, y, z, s, mat = M.clay) {
    const g = group(x, y, z); parent.add(g);
    g.add(lathe([[0.02, 0.04], [0.4, 0.06], [0.56, 0.36], [0.6, 0.78],
      [0.48, 1.18], [0.35, 1.34], [0.39, 1.46], [0.33, 1.5]]
      .map(([r, py]) => [r * s, py * s]), mat, 0, 0, 0, 12));
    const rim = torus(0.37 * s, 0.06 * s, mat, 0, 1.48 * s, 0);
    rim.rotation.x = Math.PI / 2; g.add(rim);
    const top = ell(sphere(0.34 * s, M.honey, 0, 1.48 * s, 0, 11, 8), 1, 0.32, 1);
    top.castShadow = false; g.add(top);
    return g;
  }
  // ruined tower: leaning, stepped collapse, blown-out windows, exposed
  // floor slabs, rebar, hive mass + honey streaks, rubble skirt.
  // opts: lean (rad), keep (fraction of height still standing on one side)
  function ruinTower(x, z, w, d, h, ry, mat, lean = 0, hiveSide = 0) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const body = group(0, 0, 0); body.rotation.z = lean; g.add(body);
    body.add(rbox(w, h, d, 0.08, mat, 0, h / 2, 0));
    // stepped collapsed shoulder: lower annex where the corner sheared off
    body.add(rbox(w * 0.52, h * 0.46, d * 0.9, 0.08, mat, w * 0.62, h * 0.23, 0));
    body.add(rbox(w * 0.4, h * 0.24, d * 0.8, 0.08, M.concDark, w * 0.95, h * 0.12, d * 0.1));
    // jagged broken top: uneven parapet chunks + tilted slab
    for (let i = 0; i < 5; i++) {
      const ch = rbox(w / 4.4, 0.8 + ((i * 53) % 4) * 0.55, d * 0.92, 0.06, M.concDark,
        -w / 2 + (i + 0.5) * w / 5, h + 0.4, 0);
      ch.rotation.z = ((i * 37) % 5 - 2) * 0.05; body.add(ch);
    }
    const slabTop = rbox(w * 0.55, 0.4, d * 0.8, 0.06, M.conc, -w * 0.12, h + 0.9, 0);
    slabTop.rotation.z = 0.16; body.add(slabTop);
    for (let i = 0; i < 6; i++) { // rebar whiskers from the break
      const rb = cyl(0.03, 0.03, 1.6 + (i % 3) * 0.5, M.rust,
        -w / 2 + (i + 0.5) * w / 6, h + 1.0, (i % 2) * d * 0.3 - d * 0.15, 6);
      rb.rotation.z = ((i * 41) % 7 - 3) * 0.14; rb.castShadow = false; body.add(rb);
    }
    // blown-out window grid on the street face (+z local), some honey-filled
    const cols = Math.max(2, Math.floor(w / 2.6)), rows = Math.max(2, Math.floor(h / 3.1));
    for (let rI = 0; rI < rows; rI++) for (let cI = 0; cI < cols; cI++) {
      if ((rI * 7 + cI * 3 + Math.round(x)) % 5 === 0) continue; // missing / bricked
      const wx = -w / 2 + (cI + 0.5) * (w / cols), wy = 2.2 + rI * 3.05;
      if (wy > h - 1) continue;
      const honeyWin = (rI + cI) % 6 === 2;
      body.add(flat(rbox(1.35, 1.9, 0.16, 0.1, honeyWin ? M.honeyLight : M.dark,
        wx, wy, d / 2 + 0.04)));
      body.add(rbox(1.55, 0.16, 0.3, 0.04, M.concDark, wx, wy - 1.02, d / 2 + 0.1));
      if ((rI * 3 + cI) % 4 === 1) { // scorch streak above the window
        const sc = rbox(1.1, 1.5, 0.08, 0.03, M.char, wx, wy + 1.6, d / 2 + 0.06);
        sc.castShadow = false; body.add(sc);
      }
    }
    // exposed floor slabs on the sheared side
    for (let i = 1; i <= 3; i++)
      body.add(rbox(w * 0.5, 0.32, d * 0.94, 0.05, M.conc, w * 0.6, h * 0.46 * i / 2.2, 0));
    // ground-floor arcade: dark shopfronts, one honey-flooded
    for (let i = 0; i < 3; i++) {
      const sx = -w / 3 + i * w / 3;
      body.add(flat(rbox(w / 3.6, 2.7, 0.18, 0.2, i === 1 ? M.honeyDark : M.dark,
        sx, 1.35, d / 2 + 0.05)));
    }
    if (hiveSide) { // giant hive colonising the facade
      hiveMass(body, hiveSide * w * 0.28, h * 0.42, d / 2 + 0.7, Math.min(2.6, w * 0.24),
        h * 0.42, 0);
      for (let i = 0; i < 4; i++) {
        const len = h * (0.2 + (i % 3) * 0.1);
        const streak = rbox(0.42, len, 0.1, 0.04, i % 2 ? M.honey : M.honeyLight,
          hiveSide * w * 0.28 + (i - 1.5) * 1.1, h * 0.42 - len / 2, d / 2 + 0.12);
        streak.castShadow = false; body.add(streak);
      }
      const puddle = flat(mesh(new THREE.CircleGeometry(w * 0.3, 22), M.honey,
        hiveSide * w * 0.28, 0.06, d / 2 + 1.6));
      puddle.rotation.x = -Math.PI / 2; puddle.scale.y = 0.45; g.add(puddle);
    }
    // rubble skirt + fallen chunk in front
    for (let i = 0; i < 7; i++) {
      const s = 0.5 + rnd() * 0.9;
      const rx = (rnd() - 0.5) * w * 1.15, rz = d / 2 + 0.7 + rnd() * 1.6;
      const rock = ell(sphere(s, i % 3 ? M.rubble : M.brickDark, rx, s * 0.3, rz, 10, 7),
        1.25, 0.48, 0.95); // 裙边石压低: 小块无碰撞不穿腰
      rock.rotation.y = rnd() * 3; g.add(rock);
    }
    const chunk = rbox(2.6, 1.5, 1.9, 0.1, M.concDark, w * 0.34, 0.7, d / 2 + 2.6);
    chunk.rotation.set(0.24, 0.5, 0.18); g.add(chunk);
    // 旋转盒与楼体同朝向(此前轴对齐盒: 拐角空气墙+对角穿模); 附楼/前倾块逐个对位
    box(x, z, w / 2, d / 2, h, ry);
    obbAt(x, z, ry, w * 0.62, 0, w * 0.26, d * 0.45, h * 0.46);
    obbAt(x, z, ry, w * 0.95, d * 0.1, w * 0.2, d * 0.4, h * 0.24);
    box(x + w * 0.34 * Math.cos(ry) + (d / 2 + 2.6) * Math.sin(ry),
      z - w * 0.34 * Math.sin(ry) + (d / 2 + 2.6) * Math.cos(ry),
      1.0, 0.78, 1.45, ry + 0.5); // 门前坠块碰撞同模型偏转角(倾斜落地的地面 footprint 小于整块)
    for (const rock of g.children) { // 大块裙边碎石挡人, 小块可跨
      if (rock.geometry?.type === 'SphereGeometry' && rock.position.z > d / 2) {
        const rs = rock.geometry.parameters.radius;
        if (rs > 0.95) { // 裙边大石贴身(r.72 时石链+坠块+附楼围出口袋/楔点);
          // 两石几乎同位时只留一个碰撞(西南塔东口双石叠加封死步行出口)
          const wx = x + rock.position.x * Math.cos(ry) + rock.position.z * Math.sin(ry);
          const wz = z - rock.position.x * Math.sin(ry) + rock.position.z * Math.cos(ry);
          if (!colliders.some(c => c.r && Math.hypot(c.x - wx, c.z - wz) < 0.9))
            circAt(x, z, ry, rock.position.x, rock.position.z, rs * 0.42, rs * 0.75);
        }
      } }
    return g;
  }
  // skeletal frame ruin: columns + floor slabs only, hive in the frame
  function frameRuin(x, z, w, d, floors, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const fh = 3.1;
    for (const [px, pz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2],
      [w / 2, d / 2], [0, -d / 2], [0, d / 2]])
      g.add(rbox(0.75, floors * fh, 0.75, 0.08, M.concDark, px, floors * fh / 2, pz));
    for (let f = 1; f <= floors; f++) {
      const slab = rbox(w + 0.7, 0.42, d + 0.7, 0.06, M.conc, 0, f * fh, 0);
      if (f === floors) { slab.rotation.z = 0.07; slab.position.y -= 0.5; }
      g.add(slab);
      if (f < floors) { // remnant wall panel on one bay
        g.add(rbox(w * 0.42, fh - 0.5, 0.3, 0.06, M.brickDark,
          -w * 0.26, f * fh - fh / 2, -d / 2));
        g.add(flat(rbox(1.3, 1.7, 0.14, 0.1, M.dark, -w * 0.26, f * fh - fh / 2 + 0.2, -d / 2 + 0.18)));
      }
    }
    hiveMass(g, w * 0.24, fh * 1.02, 0, 2.0, fh * 1.7, Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const s = 0.5 + rnd() * 0.8;
      const rock = ell(sphere(s, M.rubble, (rnd() - 0.5) * w, s * 0.3, d / 2 + 1 + rnd() * 1.4, 9, 7),
        1.25, 0.48, 0.95); // 同上压低
      rock.rotation.y = rnd() * 3; g.add(rock);
    }
    // 框架废墟内部是空的: 只挡柱子+残墙, 玩家可穿行(此前整块空气墙);
    // 楼板层 bossOnly 让 Boss 绕行不穿楼板
    for (const [px, pz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2],
      [w / 2, d / 2], [0, -d / 2], [0, d / 2]])
      circAt(x, z, ry, px, pz, 0.48, floors * fh, { boss: true });
    obbAt(x, z, ry, -w * 0.26, -d / 2, w * 0.21, 0.22, fh * 1.0);
    box(x, z, w / 2, d / 2, floors * fh, ry, { bossOnly: true });
    return g;
  }
  function rubblePile(x, z, r, hgt = 1.5) {
    const g = group(x, 0, z); st.add(g);
    g.add(ell(sphere(r, M.rubble, 0, 0, 0, 14, 10), 1.2, hgt / r, 1));
    for (let i = 0; i < 8; i++) {
      const s = 0.35 + rnd() * 0.65, a = rnd() * Math.PI * 2, dd = rnd() * r * 0.95;
      const rock = ell(sphere(s, i % 3 ? M.rubble : M.brick, Math.cos(a) * dd,
        hgt * (1 - dd / (r * 1.5)) + s * 0.2, Math.sin(a) * dd, 9, 7), 1.25, 0.7, 0.95);
      rock.rotation.y = rnd() * 3; g.add(rock);
    }
    for (let i = 0; i < 3; i++) { // snapped beams poking out
      const beam = rbox(0.2, 2.4, 0.2, 0.04, M.rust, (rnd() - 0.5) * r, hgt + 0.5, (rnd() - 0.5) * r);
      beam.rotation.set((rnd() - 0.5) * 0.9, 0, (rnd() - 0.5) * 0.9); g.add(beam);
    }
    if (rnd() < 0.7) honeyPot(g, r * 0.55, hgt * 0.55, r * 0.3, 0.8, M.clayDark);
    box(x, z, r * 1.05, r * 0.88, hgt + 0.1, 0); // 瓦砾堆椭圆 footprint 对位(此前外扩封缝)
  }
  function wreckCar(x, z, ry, colMat, flipped = false) {
    const g = group(x, 0, z); g.rotation.y = ry;
    if (flipped) { g.rotation.z = Math.PI - 0.16; g.position.y = 1.05; }
    st.add(g);
    g.add(rbox(1.95, 0.72, 4.5, 0.16, colMat, 0, 0.72, 0));
    g.add(rbox(1.75, 0.68, 2.2, 0.18, M.char, 0, 1.38, -0.25)); // burnt cabin
    g.add(ell(sphere(0.8, M.honey, 0.3, 1.15, 1.2, 11, 8), 1.05, 0.4, 1.4)); // honey spill
    for (const [wx, wz] of [[-0.92, 1.55], [0.92, 1.55], [-0.92, -1.55], [0.92, -1.55]]) {
      const wheel = cyl(0.42, 0.42, 0.3, M.dark, wx, 0.42, wz, 12);
      wheel.rotation.z = Math.PI / 2; g.add(wheel);
    }
    box(x, z, 0.98, 2.25, 1.75, ry); // 车身 OBB(此前圆链两端多出空气墙)
  }
  function wreckBus(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; g.rotation.z = 0.1; st.add(g);
    g.add(rbox(2.6, 2.5, 9.5, 0.22, M.hiveYellow, 0, 1.75, 0));
    g.add(rbox(2.66, 0.5, 9.56, 0.1, M.stripe, 0, 1.05, 0)); // bee-stripe livery remnant
    for (let i = 0; i < 5; i++)
      g.add(flat(rbox(0.14, 0.95, 1.35, 0.1, i === 2 ? M.honeyLight : M.dark,
        1.32, 2.35, -3.6 + i * 1.8)));
    g.add(flat(rbox(2.2, 1.1, 0.14, 0.1, M.dark, 0, 2.3, 4.78)));
    hiveMass(g, 0, 3.0, -2.6, 1.35, 2.4, 0); // hive on the bus roof
    for (const [wx, wz] of [[-1.15, 3.2], [1.15, 3.2], [-1.15, -3.2], [1.15, -3.2]]) {
      const wheel = cyl(0.55, 0.55, 0.38, M.dark, wx, 0.55, wz, 13);
      wheel.rotation.z = Math.PI / 2; g.add(wheel);
    }
    box(x, z, 1.32, 4.75, 3.1, ry); // 巴士 OBB
  }
  function deadTree(x, z, s, ry, hive = false) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const trunk = cyl(0.22 * s, 0.48 * s, 4.6 * s, M.bark, 0, 2.3 * s, 0, 10);
    trunk.rotation.z = 0.06; g.add(trunk);
    g.add(ell(sphere(0.9 * s, M.rubble, 0, 0.2, 0, 11, 8), 1.3, 0.42, 1.3));
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2 + 0.4;
      const br = cyl(0.04 * s, 0.13 * s, (2.6 - i * 0.3) * s, M.bark,
        Math.cos(a) * 0.95 * s, (4.2 + i * 0.55) * s, Math.sin(a) * 0.95 * s, 7);
      br.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
      g.add(br);
      if (i % 2 === 0) g.add(ell(sphere(0.55 * s, M.vine,
        Math.cos(a) * 1.5 * s, (4.9 + i * 0.55) * s, Math.sin(a) * 1.5 * s, 9, 7),
        1.15, 0.7, 1.05));
    }
    if (hive) hiveMass(g, 1.5 * s, 2.6 * s, 0, 1.05 * s, 2.1 * s, Math.PI / 2);
    circ(x, z, 0.55 * s, 6.5 * s); // 树干+根盘(此前 0.8 空气圈)
  }
  const lampLights = [];
  function bentLamp(x, z, ry, real) { // street lamp bent by the bear
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const pole = cyl(0.07, 0.12, 5.4, M.darkMetal, 0, 2.7, 0, 9);
    pole.rotation.z = 0.17; g.add(pole);
    const arm = cyl(0.045, 0.045, 1.7, M.darkMetal, 1.25, 5.15, 0, 7);
    arm.rotation.z = Math.PI / 2 - 0.42; g.add(arm);
    g.add(rbox(0.85, 0.22, 0.4, 0.06, M.darkMetal, 1.95, 4.82, 0));
    g.add(flat(sphere(0.16, M.bulb, 1.95, 4.66, 0, 11, 8)));
    circ(x, z, 0.16, 5.4); // 灯杆细柱
    if (real) {
      const pl = new THREE.PointLight(0xffc98a, 11, 26, 1.9);
      pl.position.set(x + Math.cos(ry) * 1.95, 4.5, z - Math.sin(ry) * 1.95);
      root.add(pl); lampLights.push(pl);
    }
  }
  function sandbagWall(x, z, ry, len = 4.4) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const n = Math.floor(len / 0.62);
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < n - (row === 2 ? 1 : 0); i++) {
        const bag = ell(sphere(0.36, M.sandbag,
          -len / 2 + 0.35 + i * 0.62 + row * 0.16, 0.26 + row * 0.42, (i % 2) * 0.1 - 0.05, 8, 6),
          1.05, 0.62, 0.82);
        bag.rotation.y = ((i * 37 + row * 11) % 10 - 5) * 0.05; g.add(bag);
      }
    box(x, z, len / 2, 0.4, 1.18, ry); // 沙袋墙薄盒(此前圆链直径1.44空气墙)
  }
  function crateStack(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(rbox(1.3, 1.3, 1.3, 0.05, M.wood, 0, 0.65, 0));
    g.add(rbox(1.05, 1.05, 1.05, 0.05, M.woodDark, 1.15, 0.53, 0.4));
    const top = rbox(0.95, 0.95, 0.95, 0.05, M.wood, -0.15, 1.78, -0.1);
    top.rotation.y = 0.45; g.add(top);
    honeyPot(g, 1.15, 1.06, 0.4, 0.62, M.clayDark);
    obbAt(x, z, ry, 0, 0, 0.66, 0.66, 2.3);
    obbAt(x, z, ry, 1.15, 0.4, 0.54, 0.54, 1.75);
  }
  function potStack(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    honeyPot(g, 0, 0, 0, 1.3);
    honeyPot(g, 1.3, 0, 0.5, 0.95, M.clayDark);
    honeyPot(g, -1.1, 0, 0.75, 0.8);
    const tipped = honeyPot(g, 0.8, 0.55, 1.7, 0.9);
    tipped.rotation.z = Math.PI / 2 - 0.2; tipped.rotation.y = 0.6;
    const spill = flat(mesh(new THREE.CircleGeometry(1.35, 20), M.honey, 2.0, 0.06, 2.0));
    spill.rotation.x = -Math.PI / 2; spill.scale.set(1.3, 0.7, 1); g.add(spill);
    circAt(x, z, ry, 0, 0, 0.8, 2.0); circAt(x, z, ry, 1.3, 0.5, 0.6, 1.5);
    circAt(x, z, ry, -1.1, 0.75, 0.52, 1.3); circAt(x, z, ry, 0.8, 1.7, 0.66, 1.05);
  }
  function smashedApiary(x, z, ry) { // toppled hive-box rows
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const paints = [M.hiveWhite, M.hiveYellow, M.hiveBlue];
    for (let i = 0; i < 4; i++) {
      const bx = (i - 1.5) * 1.7;
      if (i === 2) { // knocked over, boxes spilled south of the gap, spread
        // wide: at the old spots (1.65,1.1)/(0.35,1.7) their colliders sealed
        // the gap's south exit (0.62m/0.23m surface gaps < player diameter
        // 1.4m) -- entering the gap from the north wedged the player in a
        // pocket whose only exit was back north (真机: 蜂巢棚架旁会卡在这里).
        const fallen = rbox(1.2, 0.55, 1.2, 0.05, paints[i % 3], bx + 2.25, 0.3, 2.5);
        fallen.rotation.set(0.4, 0.7, 1.2); g.add(fallen);
        const fallen2 = rbox(1.2, 0.55, 1.2, 0.05, paints[(i + 1) % 3], bx - 1.65, 0.28, 2.9);
        fallen2.rotation.set(-0.3, 0.2, 1.45); g.add(fallen2);
        continue;
      }
      for (const [lx, lz] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]])
        g.add(rbox(0.12, 0.42, 0.12, 0.03, M.woodDark, bx + lx, 0.21, lz));
      const layers = 2 + (i % 3);
      for (let l = 0; l < layers; l++) {
        const layerBox = rbox(1.18, 0.54, 1.18, 0.05, paints[(i + l) % 3],
          bx + (l === layers - 1 ? 0.22 : 0), 0.72 + l * 0.56, 0);
        if (l === layers - 1) layerBox.rotation.z = 0.14;
        g.add(layerBox);
      }
      g.add(rbox(0.7, 0.13, 0.08, 0.03, M.dark, bx, 0.58, 0.62));
    }
    const spill = flat(mesh(new THREE.CircleGeometry(1.7, 20), M.honey, 1.1, 0.06, 2.6));
    spill.rotation.x = -Math.PI / 2; spill.scale.set(1.35, 0.65, 1); g.add(spill);
    obbAt(x, z, ry, -1.7, 0, 1.44, 0.64, 2.05); obbAt(x, z, ry, 2.55, 0, 0.59, 0.64, 2.05); // 蜂箱排两段, 倒翻的第三格缺口南北可穿行
    circAt(x, z, ry, 3.1, 2.5, 0.6, 0.9); circAt(x, z, ry, -0.8, 2.9, 0.6, 0.85); // 倒翻箱(与模型同位, 缺口南出口留>1.6m)
  }
  function toppledBee(x, z, ry) { // fallen bee statue, wings snapped
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const plinth = rbox(3.4, 1.0, 3.4, 0.1, M.concDark, -2.6, 0.5, 0);
    plinth.rotation.z = 0.06; g.add(plinth);
    const bee = group(0.6, 1.25, 0); bee.rotation.z = Math.PI / 2 - 0.22; g.add(bee);
    bee.add(ell(sphere(1.35, M.beeYellow, 0, 0, -0.3, 16, 12), 0.95, 1.0, 1.3));
    for (let i = 0; i < 3; i++) {
      const band = torus(1.2 - i * 0.2, 0.14, M.stripe, 0, 0, -0.65 - i * 0.55);
      band.scale.set(0.95, 1.0, 1); bee.add(band);
    }
    bee.add(sphere(0.75, M.stripe, 0, 0.55, 1.25, 14, 11));
    for (const e of [-1, 1]) {
      const eye = sphere(0.2, M.honey, 0.38 * e, 0.75, 1.8, 10, 8);
      eye.castShadow = false; bee.add(eye);
      const wing = ell(sphere(0.95, M.wing, 1.1 * e, 1.15, -0.4, 13, 9), 1.25, 0.14, 0.62);
      wing.rotation.z = e > 0 ? 0.5 : 1.15; wing.castShadow = false; bee.add(wing);
    }
    const sting = mesh(new THREE.ConeGeometry(0.22, 0.95, 9), M.stripe, 0, -0.1, -2.3);
    sting.rotation.x = -Math.PI / 2 - 0.2; bee.add(sting);
    obbAt(x, z, ry, -2.6, 0, 1.7, 1.7, 1.05); // 基座
    circAt(x, z, ry, 0.6, 0, 1.5, 2.65);      // 倒地蜂身
  }
  function billboard(x, z, ry, text, fallen = false) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    if (fallen) g.rotation.x = -1.15, g.position.y = 0.4;
    for (const s of [-1, 1]) g.add(cyl(0.14, 0.18, 7.5, M.rust, 3.4 * s, 3.75, 0, 9));
    g.add(rbox(9.6, 2.6, 0.3, 0.06, M.concDark, 0, 8.2, -0.1));
    if (fallen) { // 倒地广告牌: 模型绕x轴倒向-local-z约7.5m, 碰撞须跟模型走(此前留在原地=纯空气墙+牌身穿模)
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++)
        circAt(x, z, ry, 3.4 * s, -1.2 - k * 1.8, 0.26, 2.6); // 倒地双柱
      obbAt(x, z, ry, 0, -7.5, 4.8, 1.25, 4.3, { y0: 3.05 }); // 倾斜面板高空段: 玩家从牌下过, Boss/子弹挡
    }
    else { // 立牌只挡两根柱, 两柱之间可穿行(此前整排空气墙); 面板 bossOnly 防 Boss 穿牌
      for (const s of [-1, 1]) circAt(x, z, ry, 3.4 * s, 0, 0.3, 7.5, { boss: true });
      box(x, z, 4.8, 0.35, 9.6, ry, { bossOnly: true, y0: 6.8 });
    }
    return g;
  }

  // ---------- broken elevated highway (断高架) over the east side ----------
  function overpass(pts, brokenEnds) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
      const len = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(z2 - z1, x2 - x1);
      const g = group((x1 + x2) / 2, 0, (z1 + z2) / 2); g.rotation.y = -ang; st.add(g);
      g.add(rbox(len + 1.5, 0.85, 7.4, 0.1, M.concDark, 0, 13.2, 0));      // deck 抬到 Boss 头顶之上(净空>12m)不穿模
      g.add(rbox(len + 1.5, 0.3, 6.6, 0.06, M.asphalt, 0, 13.75, 0));      // road surface
      for (const s of [-1, 1]) {
        g.add(rbox(len + 1.5, 0.95, 0.4, 0.08, M.conc, 0, 14.35, 3.45 * s)); // barriers
        for (let dI = 0; dI < Math.floor(len / 4.5); dI++)
          g.add(flat(rbox(1.8, 0.04, 0.3, 0.01, M.white,
            -len / 2 + 2.5 + dI * 4.5, 13.92, 0)));
      }
      // 桥面高空碰撞: 挡子弹(envHit y0..h), 地面玩家/Boss 寻路从下过
      box((x1 + x2) / 2, (z1 + z2) / 2, len / 2 + 0.75, 3.7, 14.9, -ang, { y0: 12.7 });
      const pillars = Math.max(1, Math.round(len / 15));
      for (let pI = 0; pI <= pillars; pI++) {
        const t = pillars === 0 ? 0.5 : pI / pillars;
        const px = x1 + (x2 - x1) * t, pz = z1 + (z2 - z1) * t;
        for (const s of [-1, 1]) {
          const ox = Math.sin(ang) * 2.5 * s, oz = Math.cos(ang) * 2.5 * s;
          st.add(cyl(0.85, 1.05, 12.8, M.concDark, px + ox, 6.4, pz + oz, 13));
          circ(px + ox, pz + oz, 1.08, 13, { boss: true }); // 桥墩进 Boss 碰撞/寻路
        }
        const beam = rbox(0.9, 0.9, 6.8, 0.08, M.conc, px, 12.45, pz);
        beam.rotation.y = -ang; st.add(beam);
      }
      // hive masses + honey drips under the deck edge
      hiveMass(g, -len * 0.22, 9.6, 3.2, 1.5, 3.2, 0);
      for (let dI = 0; dI < 4; dI++) {
        const drip = cyl(0.045, 0.09, 1.6 + (dI % 3) * 0.7, M.honey,
          -len / 2 + (dI + 0.7) * len / 4.4, 12.2, 3.55, 7);
        drip.castShadow = false; g.add(drip);
      }
    }
    for (const [x, z, ry] of brokenEnds) { // jagged snapped deck end + rebar
      const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
      for (let i = 0; i < 4; i++) {
        const chunk = rbox(1.6 - i * 0.25, 0.8, 1.7, 0.08, M.concDark,
          0.6 + i * 0.35, 13.1 - i * 0.55, -2.6 + i * 1.75);
        chunk.rotation.z = -0.35 - i * 0.16; g.add(chunk);
        const rb = cyl(0.035, 0.035, 2.6, M.rust, 1.3, 12.4 - i * 0.5, -2.6 + i * 1.75, 6);
        rb.rotation.z = 1.15; rb.castShadow = false; g.add(rb);
      }
      const hanging = rbox(4.6, 0.7, 6.8, 0.08, M.concDark, 2.8, 10.4, 0);
      hanging.rotation.z = -0.62; g.add(hanging);
      // 悬空断板低端约 9m, Boss 头会撞: bossOnly 碰撞让 Boss 绕行, 玩家/小弟从下面过
      circ(x + Math.cos(ry) * 2.8, z - Math.sin(ry) * 2.8, 3.6, 13, { bossOnly: true, y0: 8.5 }); // y0: 子弹打断板, 地面从下过
    }
  }
  overpass([[64, 66], [50, 40], [43, 16]], [[43, 16, 1.85]]);
  overpass([[40, -16], [44, -42], [52, -64]], [[40, -16, -1.75]]);
  overpass([[-64, 60], [-52, 40]], [[-52, 40, 2.25]]);
  // fallen deck segment crashed across the east street edge (wing stays open)
  {
    const g = group(44, 0, -4); g.rotation.y = 0.5; st.add(g);
    const deck = rbox(15, 0.85, 7.2, 0.1, M.concDark, 0, 1.5, 0);
    deck.rotation.z = 0.13; deck.rotation.x = 0.05; g.add(deck);
    g.add(rbox(15, 0.3, 6.4, 0.06, M.asphalt, 0, 2.05, 0));
    for (const s of [-1, 1]) g.add(rbox(15, 0.9, 0.4, 0.08, M.conc, 0, 2.6, 3.4 * s));
    hiveMass(g, -4.5, 2.2, 1.8, 1.6, 3.4, 0.4);
    for (let i = 0; i < 6; i++) {
      const s = 0.5 + rnd() * 0.8;
      const rock = ell(sphere(s, M.rubble, (rnd() - 0.5) * 14, s * 0.35, 4.6 + rnd() * 1.6, 9, 7),
        1.25, 0.7, 0.95);
      rock.rotation.y = rnd() * 3; g.add(rock);
    }
    for (const [lx, lh] of [[-5, 0.95], [0, 1.75], [5, 2.55]])
      obbAt(44, -4, 0.5, lx, 0, 2.55, 3.6, lh); // 坠落桥面分段高度跟倾斜走, 低端可跳上(此前整块3.15高)
  }

  // ---------- layout: ruined blocks, asymmetric, routes threaded through ----------
  // Spawn plaza south: frame ruin west, small tower east, subway entrance
  frameRuin(-21, 63, 11, 9, 3, 0.3);
  ruinTower(19, 65, 10, 9, 9.5, -0.25, M.brickDark, -0.05, 1);
  {
    const g = group(-24, 0, 55); g.rotation.y = 0.35; st.add(g); // collapsed subway mouth
    g.add(rbox(6.5, 2.6, 1.2, 0.1, M.concDark, 0, 1.3, -2.2));
    g.add(rbox(6.9, 0.4, 1.5, 0.08, M.conc, 0, 2.8, -2.2));
    const stairs = rbox(4.6, 0.35, 5.5, 0.06, M.char, 0, 0.35, 0.6);
    stairs.rotation.x = 0.32; g.add(stairs);
    for (const s of [-1, 1]) g.add(rbox(0.35, 1.0, 5.5, 0.06, M.rust, 2.45 * s, 0.8, 0.6));
    hiveMass(g, 2.9, 0.2, -1.6, 1.15, 2.5, 0.6);
    obbAt(-24, 55, 0.35, 0, -2.2, 3.3, 0.65, 3.1); // 地铁口背墙
    obbAt(-24, 55, 0.35, 0, 0.6, 2.3, 2.75, 0.55); // 塌陷楼梯低段可迈步(此前整块3.1高空气墙)
    for (const s of [-1, 1]) obbAt(-24, 55, 0.35, 2.45 * s, 0.6, 0.22, 2.75, 1.3); // 两侧栏杆
  }
  billboard(-27, 50, 0.4, '蜂蜜归公');
  wreckCar(11, 45, -0.7, M.rust);
  crateStack(-12, 46, 0.5); crateStack(15, 49, -0.6);
  sandbagWall(-8, 57, 0.45); sandbagWall(9, 58, -0.4);
  bentLamp(-7, 46, 0.4, true); bentLamp(8, 53, Math.PI - 0.4, false);
  deadTree(-14, 52, 1.05, 0.6, true); deadTree(14, 57, 0.95, -0.5);

  // South blocks flanking the boulevard bend
  ruinTower(-50, 54, 14, 12, 20, 0.3, M.brick, 0.045, -1);
  frameRuin(44, 58, 13, 11, 4, -0.4);
  ruinTower(-69, 46, 12, 10, 16, 0.9, M.brickPale, 0.06, 1);
  ruinTower(70, 54, 12, 10, 15, -0.8, M.brickDark, -0.055, -1);
  wreckBus(-12, 36, 0.5);
  toppledBee(12, 23, 0.7);
  smashedApiary(-19, 42, 0.45);
  rubblePile(-9, 28, 2.6, 1.5); rubblePile(11, 34, 2.4, 1.4);
  potStack(14, 12, -0.5);
  bentLamp(-8, 30, 0.2, false);

  // Midfield ruins (narrowing the boulevard, never sealing it)
  ruinTower(-19, 22, 10, 9, 11.5, 0.5, M.brickPale, 0.055, 1);
  ruinTower(16, 32, 10, 9, 13, -0.45, M.brick, -0.05, -1);
  ruinTower(-21, -16, 10, 9, 12, 0.35, M.brickDark, 0.06, -1);
  ruinTower(20, -11, 10, 9, 10.5, -0.3, M.brickPale, -0.065, 1);
  wreckCar(-13, 8, 1.1, M.hiveBlue, true);
  wreckCar(13, -2, -0.4, M.rust);
  wreckCar(-11, -22, 0.8, M.hiveYellow);
  rubblePile(-12, -13, 2.8, 1.6); rubblePile(13, -20, 2.5, 1.45);
  potStack(-15, -5, 0.7);
  deadTree(10, 17, 1.1, 0.9, true); deadTree(-10, -18, 1.0, -0.7);
  bentLamp(8, 10, Math.PI, true); bentLamp(-8, -6, 0, false);

  // West wing + behind-wing rear
  ruinTower(-47, 8, 13, 12, 17, Math.PI / 2, M.brick, 0.05, 1);
  frameRuin(-68, -24, 12, 10, 4, Math.PI / 2);
  ruinTower(-46, -36, 14, 12, 22, Math.PI / 2 - 0.2, M.brickDark, 0.065, 1);
  smashedApiary(-42, 34, 1.2);
  wreckCar(-44, -8, -1.2, M.rust, true);
  rubblePile(-40, 18, 3.0, 1.7); rubblePile(-52, -38, 3.2, 1.8);
  potStack(-40, -27, 0.4);
  crateStack(-38, -34, 0.6); crateStack(-56, 8, -0.4); crateStack(-54, 52, 0.8);
  deadTree(-38, 44, 1.15, 0.4, true); deadTree(-56, -14, 1.05, -0.9);
  bentLamp(-37, 24, 0.8, false); bentLamp(-37, -18, 0.8, true);

  // East wing + behind-wing rear (under / beside the overpass)
  ruinTower(48, -44, 14, 12, 21, -Math.PI / 2 + 0.2, M.brick, -0.06, -1);
  frameRuin(68, 26, 12, 10, 4, -Math.PI / 2);
  smashedApiary(42, -21, -1.1);
  wreckCar(44, 34, 0.3, M.hiveBlue);
  rubblePile(42, 8, 2.8, 1.6); rubblePile(52, -54, 3.0, 1.7);
  potStack(38, 50, -0.7);
  crateStack(38, 22, -0.5); crateStack(56, -16, 0.7); crateStack(54, 62, -0.3);
  deadTree(38, 44, 1.1, -0.4); deadTree(56, -28, 1.0, 0.8, true);
  bentLamp(37, 26, Math.PI - 0.8, false); bentLamp(37, -14, Math.PI - 0.8, true);

  // North: leaning pair framing the crater, corner towers, fallen billboard
  ruinTower(-27, -66, 13, 11, 24, 0.15, M.brickDark, 0.075, -1);
  ruinTower(29, -67, 13, 11, 26, -0.12, M.brickPale, -0.085, 1);
  ruinTower(-64, -58, 13, 11, 19, 0.6, M.brick, 0.06, 1);
  ruinTower(64, -60, 13, 11, 17, -0.55, M.brickDark, -0.06, -1);
  billboard(27, -24, -0.45, '打倒黄色巨熊');
  billboard(-28, -41, 0.85, '', true);
  toppledBee(-16, -27, -0.55);
  rubblePile(24, -60, 2.8, 1.6); rubblePile(-24, -58, 2.6, 1.5);
  sandbagWall(-11, -25, 0.4, 5); sandbagWall(11.5, -26, -0.35, 5);
  sandbagWall(-13, -50, -0.4, 5); sandbagWall(13, -51, 0.35, 5);
  crateStack(-17, -38, 0.7); crateStack(17.5, -37, -0.6);
  bentLamp(-15, -56, 0.5, false);
  // giant hive crown on the NE north tower, honey waterfall down its face
  hiveMass(st, 29, 25.5, -67, 3.4, 6.5, 0);
  for (let i = 0; i < 5; i++) {
    const len = 9 + (i % 3) * 3.5;
    const streak = rbox(0.55, len, 0.12, 0.05, i % 2 ? M.honey : M.honeyLight,
      26.4 + i * 1.35, 25 - len / 2, -61.2);
    streak.castShadow = false; st.add(streak);
  }

  // ---------- gameplay pickups (new positions, on the routes) ----------
  const ammoCrates = [
    buildAmmoCrate(-12, 41, 0.6),     // boulevard west, south
    buildAmmoCrate(34, 26, -1.1),     // east wing street
    buildAmmoCrate(-34, -16, 1.2),    // west wing street
    buildAmmoCrate(-53, -51, 0.4),    // NW rear crater rim
    buildAmmoCrate(40, -54, -0.5),    // behind east wing, north
    buildAmmoCrate(14, -54, 0.2),     // behind the boss, north loop
  ];
  const explosives = [
    buildHoneyBomb(7, 36),            // boulevard bend east
    buildHoneyBomb(-29, 8),           // west block
    buildHoneyBomb(28, -19),          // east crater approach
    buildHoneyBomb(-9, -24),          // arena approach
  ];
  ammoCrates.forEach(c => root.add(c));
  explosives.forEach(e => root.add(e));

  // ---------- seeded rubble / weed scatter (routes stay clear) ----------
  const keepOut = [[0, 50, 8], [0, -38, 18.5],
    [-23, 36, 5], [23, 28, 5], [-24, 14, 5], [24, 4, 5],
    [-23, -8, 5], [23, -18, 5], [-25, -28, 5], [25, -32, 5],
    ...ammoCrates.map(c => [c.position.x, c.position.z, 3.6]),
    ...explosives.map(e => [e.position.x, e.position.z, 3.6])];
  const hitsCollider = (x, z, pad) => colliders.some(c => {
    if (c.bossOnly || c.y0 > 3) return false;
    if (c.r !== undefined) return Math.hypot(x - c.x, z - c.z) < c.r + pad;
    const dx = x - c.x, dz = z - c.z, cs = Math.cos(c.ry || 0), sn = Math.sin(c.ry || 0);
    return Math.abs(dx * cs - dz * sn) < c.hw + pad && Math.abs(dx * sn + dz * cs) < c.hd + pad;
  });
  const onRoute = (x, z) =>
    (Math.abs(x) < 8.5 && z > -58 && z < 64) ||
    (Math.abs(Math.abs(x) - 34) < 5 && z > -62 && z < 62) ||
    (Math.abs(Math.abs(x) - 60) < 4.5 && z > -60 && z < 60) ||
    (Math.abs(z + 50) < 4.5 && Math.abs(x) < 36 && z < -44);
  const clearSpot = (x, z, pad) =>
    !onRoute(x, z) &&
    !keepOut.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr) &&
    !hitsCollider(x, z, pad);
  for (let i = 0, placed = 0; i < 760 && placed < 190; i++) {
    const x = (rnd() * 2 - 1) * 80, z = (rnd() * 2 - 1) * 80;
    if (!clearSpot(x, z, 0.4)) continue;
    const r = rnd();
    if (r < 0.3) { // rubble chunk
      const s = 0.3 + rnd() * 0.75;
      const rock = ell(sphere(s, rnd() < 0.4 ? M.brickDark : M.rubble, x, s * 0.38, z, 9, 7),
        1.3, 0.68, 0.95);
      rock.rotation.y = rnd() * 3; st.add(rock);
      if (s > 0.55) circ(x, z, s * 0.85, s * 0.8); // 大碎石挡人/可跳上, 小块跨过; 贴身不封楼间缝
    } else if (r < 0.52) { // weed tuft in the cracks
      const tuft = mesh(new THREE.ConeGeometry(0.34 + rnd() * 0.26, 0.6 + rnd() * 0.45, 8),
        rnd() < 0.5 ? M.weed : M.vine, x, 0.3, z);
      tuft.castShadow = false; st.add(tuft);
      if (rnd() < 0.45) {
        const head = ell(sphere(0.13, flowerMats[Math.floor(rnd() * flowerMats.length)],
          x + 0.2, 0.55, z + 0.1, 8, 6), 1, 0.62, 1);
        head.castShadow = false; st.add(head);
      }
    } else if (r < 0.68) { // broken slab / beam
      const sw = 1.4 + rnd() * 1.6, sd = 1.0 + rnd();
      const slab = rbox(sw, 0.28, sd, 0.06,
        rnd() < 0.5 ? M.concDark : M.conc, x, 0.22, z);
      const sry = rnd() * 3;
      slab.rotation.set((rnd() - 0.5) * 0.35, sry, (rnd() - 0.5) * 0.35);
      st.add(slab);
      box(x, z, sw / 2, sd / 2, 0.48, sry); // 断板低障碍: 挡脚步/可跳上
    } else if (r < 0.82) { // honey puddle
      const puddle = flat(mesh(new THREE.CircleGeometry(0.7 + rnd() * 0.9, 18),
        rnd() < 0.5 ? M.honey : M.honeyLight, x, 0.06, z));
      puddle.rotation.x = -Math.PI / 2; puddle.scale.y = 0.68; st.add(puddle);
    } else if (r < 0.93) { // lone honey pot, some smashed
      if (rnd() < 0.4) {
        const tipped = honeyPot(st, x, 0.42, z, 0.75, M.clayDark);
        tipped.rotation.z = Math.PI / 2 - 0.15; tipped.rotation.y = rnd() * 3;
        circ(x, z, 0.5, 0.8);
      } else { const ps = 0.7 + rnd() * 0.4; honeyPot(st, x, 0, z, ps);
        circ(x, z, 0.55 * ps, 1.52 * ps); }
    } else deadTree(x, z, 0.8 + rnd() * 0.45, rnd() * 3, rnd() < 0.35);
    placed++;
  }
  // ruined skyline beyond the bounds: leaning silhouettes + hive domes
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * Math.PI * 2 + rnd() * 0.16;
    const d = 104 + rnd() * 34;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const w = 13 + rnd() * 10, h = 16 + rnd() * 26;
    const tower = rbox(w, h, w * 0.85, 0.1, M.far, x, h / 2 - 1, z);
    tower.rotation.y = rnd() * 3; tower.rotation.z = (rnd() - 0.5) * 0.09;
    tower.castShadow = false; st.add(tower);
    if (i % 3 === 0) hiveMass(st, x, h - 2, z, w * 0.3, h * 0.34, rnd() * 3);
    if (i % 4 === 1) { // snapped top chunk beside it
      const chunk = rbox(w * 0.5, h * 0.3, w * 0.45, 0.1, M.far,
        x + w * 0.75, h * 0.13, z + w * 0.4);
      chunk.rotation.set(0.3, rnd() * 3, 0.22); chunk.castShadow = false; st.add(chunk);
    }
  }
  // drifting ash / pollen motes (1 draw call)
  {
    const n = 150, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (rnd() - 0.5) * 155;
      pos[i * 3 + 1] = 0.5 + rnd() * 3.8;
      pos[i * 3 + 2] = (rnd() - 0.5) * 155;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xe8c88a,
      size: 0.13, transparent: true, opacity: 0.5, depthWrite: false }));
    pts.frustumCulled = false; pts.userData.noMerge = true; st.add(pts);
  }
  st.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  mergeByMaterial(st, { sector: 56 }); // 分区合并恢复视锥/阴影裁剪
  return { group: root, explosives, ammoCrates, lampLights, colliders, bounds: 83.5 };
}
