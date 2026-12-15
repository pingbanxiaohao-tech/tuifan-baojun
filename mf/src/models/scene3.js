// Stage 3 full map (176x176): dangerous swamp, rebuilt from scratch
// (2026-12-15 user feedback: no stage-1 skeleton). NO shared stage-1
// layout: no straight avenue/boardwalk, no paired sheds, no north hall, no
// brick perimeter wall, no distinctLayout overlay. Instead: an S-curved
// boardwalk with four branch walkways to the flanks, irregular poison
// pools and dark water channels between mud islands, stilt huts of varied
// size/roof scattered asymmetrically, dead mangrove trees, reed beds,
// broken boats, a ruined pump house offset to the north-east and a frog
// shrine behind the boss pool. Wet, misty daytime. Player spawn z=50,
// boss z=-38 in its poison pool, bounds 83.5. Flank lanes x=+-34 and the
// ground behind the outer huts (x=+-70) stay reachable: huts sit inside
// |x|<32 or outside |x|>39 with wide water/mud gaps between them.
// Static geometry merged by material; ammo crates + poison tanks stay
// separate for gameplay. Deterministic layout.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT, pbr, wetSurface } from '../materials.js?v=20261215-1945';
import { sphere, cyl, lathe, ell, group, mesh, mergeByMaterial } from './helpers.js?v=20261215-1945';
import { buildAmmoCrate } from './scene1.js?v=20261215-1945';

const rbox = (w, h, d, r, mat, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d,
  (Math.min(w, h, d) < 0.4 || Math.max(w, h, d) > 20) ? 1 : 2, r), mat, x, y, z);
const torus = (r, tube, mat, x, y, z, arc = Math.PI * 2) =>
  mesh(new THREE.TorusGeometry(r, tube, 8, r < 0.2 ? 14 : 22, arc), mat, x, y, z);
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// poison tank explosive: green rusted tank, hazard band, bubbling poison
// cap, ground ring + light pillar (visible from spawn). Same gameplay
// contract as stage 1 barrels (hp 30, 400 center damage, chain).
let _tankMats = null;
export function buildPoisonTank(x, z) {
  if (!_tankMats) _tankMats = {
    body: new THREE.MeshStandardMaterial({ color: 0x4a6a34, metalness: 0.55,
      roughness: 0.5, envMapIntensity: 0.5 }),
    band: new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.45,
      emissive: 0x8a5c00, emissiveIntensity: 0.55 }),
    poison: new THREE.MeshStandardMaterial({ color: 0x8ac83a, roughness: 0.2,
      emissive: 0x4a7a08, emissiveIntensity: 0.9, envMapIntensity: 0.6 }),
    ring: new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true,
      opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }),
    pillar: new THREE.MeshBasicMaterial({ color: 0xa8e04a, transparent: true,
      opacity: 0.07, side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false }),
  };
  const g = group(x, 0, z);
  g.add(lathe([[0.02, 0.06], [0.44, 0.08], [0.55, 0.35], [0.57, 0.9],
    [0.48, 1.3], [0.3, 1.5], [0.02, 1.56]], _tankMats.body, 0, 0, 0, 22));
  g.add(cyl(0.58, 0.58, 0.22, _tankMats.band, 0, 0.74, 0, 22));
  for (const y of [0.3, 1.16]) {
    const rib = torus(0.575, 0.032, MAT.darkMetal, 0, y, 0);
    rib.rotation.x = Math.PI / 2; g.add(rib);
  }
  // bubbling poison surface on top + drips down the side
  g.add(cyl(0.3, 0.36, 0.1, _tankMats.poison, 0, 1.52, 0, 18));
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + 0.6;
    const bub = sphere(0.07 + (i % 3) * 0.03, _tankMats.poison,
      Math.cos(a) * 0.18, 1.6, Math.sin(a) * 0.18, 10, 8);
    bub.castShadow = false; g.add(bub);
    const drip = ell(sphere(0.06, _tankMats.poison, Math.cos(a) * 0.56, 1.05 - (i % 3) * 0.22,
      Math.sin(a) * 0.56, 8, 6), 0.7, 1.8, 0.7);
    drip.castShadow = false; g.add(drip);
  }
  g.add(cyl(0.08, 0.1, 0.3, MAT.rustMetal, 0.34, 1.62, 0, 10)); // vent pipe
  for (const s of [-1, 1]) g.add(rbox(0.12, 0.22, 0.52, 0.03, MAT.darkMetal, 0.36 * s, 0.08, 0));
  const ring = mesh(new THREE.RingGeometry(0.98, 1.22, 40), _tankMats.ring.clone(), 0, 0.03, 0);
  ring.rotation.x = -Math.PI / 2; ring.castShadow = false; ring.receiveShadow = false; g.add(ring);
  const pillar = mesh(new THREE.CylinderGeometry(0.34, 0.58, 7, 18, 1, true),
    _tankMats.pillar, 0, 3.5, 0);
  pillar.castShadow = false; pillar.receiveShadow = false; g.add(pillar);
  g.userData = { explosive: true, marker: null, ring, radius: 10, damage: 400, hp: 30 };
  return g;
}

export function buildScene3() {
  const root = group();
  const st = group(); root.add(st);              // static, merged below
  const colliders = [];
  const rnd = mulberry32(202612163);
  const std = (color, roughness = 0.92, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, envMapIntensity: 0.2, ...extra });
  const M = {
    ground: pbr('ground', { rx: 24, ry: 24, bump: 1.0, env: 0.2, color: 0x5e7248 }),
    apron: pbr('ground', { rx: 44, ry: 44, bump: 0.6, env: 0.14, color: 0x47523e }),
    mud: pbr('ground', { rx: 13, ry: 13, bump: 0.95, env: 0.28, color: 0x4e6238 }),
    mudDark: pbr('ground', { rx: 10, ry: 10, bump: 0.9, env: 0.3, color: 0x3e4e30 }),
    brick: pbr('brick', { rx: 7, ry: 3, bump: 1.15, color: 0x8a9678 }),
    brickRuins: pbr('brick', { rx: 12, ry: 4, bump: 1.1, color: 0x939a84 }),
    conc: MAT.concrete,
    rust: MAT.rustMetal,
    wood: MAT.wood,
    woodDark: pbr('wood', { rx: 2, ry: 2, bump: 0.85, color: 0x74644c }),
    woodWet: pbr('wood', { rx: 2.5, ry: 1.2, bump: 0.9, color: 0x5e5644 }),
    glass: MAT.glassDark,
    glassLit: std(0x7a8a3a, 0.4, { emissive: 0xb8d84a, emissiveIntensity: 1.4, envMapIntensity: 0.5 }),
    darkMetal: MAT.darkMetal,
    bulb: std(0xd8f0b8, 0.5, { emissive: 0x8ac83a, emissiveIntensity: 1.5 }),
    water: wetSurface({ color: 0x3d5a44, opacity: 0.9, env: 0.38 }),
    waterDeep: wetSurface({ color: 0x2a4432, opacity: 0.94, roughness: 0.34, env: 0.42 }),
    poisonPool: wetSurface({ color: 0x5a9a2e, opacity: 0.92, roughness: 0.3, env: 0.5,
      emissive: 0x2e5c08, emissiveIntensity: 0.85 }),
    poison: std(0x7ab83a, 0.28, { emissive: 0x3d6606, emissiveIntensity: 0.8, envMapIntensity: 0.45 }),
    reed: std(0x5f7038, 0.92, { envMapIntensity: 0.14 }),
    reedDry: std(0x9a945e, 0.95, { envMapIntensity: 0.12 }),
    cattail: std(0x5a4632, 0.9, { envMapIntensity: 0.14 }),
    lily: std(0x4a7038, 0.58, { envMapIntensity: 0.32 }),
    lilyDark: std(0x3a5c2e, 0.62, { envMapIntensity: 0.28 }),
    bark: pbr('wood', { rx: 1.5, ry: 3, bump: 1.15, color: 0x65584a }),
    barkWet: pbr('wood', { rx: 1.5, ry: 3, bump: 1.15, color: 0x4e4a3c }),
    moss: std(0x4f6a36, 0.98, { envMapIntensity: 0.12 }),
    mossBright: std(0x648244, 0.95, { envMapIntensity: 0.16 }),
    rock: std(0x6a7264, 0.95, { envMapIntensity: 0.2 }),
    bone: std(0xd9c9a3, 0.5, { envMapIntensity: 0.55 }),
    flower: std(0xd8a8b8, 0.55),
    dark: std(0x10140c, 1),
    sandbag: MAT.sandbag,
    egg: std(0xa8c86a, 0.25, { transparent: true, opacity: 0.72,
      emissive: 0x4a6a14, emissiveIntensity: 0.5, envMapIntensity: 0.7 }),
    mist: new THREE.MeshBasicMaterial({ color: 0xcfe0c2, transparent: true,
      opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }),
    lineY: new THREE.MeshBasicMaterial({ color: 0xd8a83a, transparent: true,
      opacity: 0.4, depthWrite: false }),
    arenaRing: new THREE.MeshBasicMaterial({ color: 0x7ab83a, transparent: true,
      opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
    glowGreen: new THREE.MeshBasicMaterial({ color: 0xa8e04a, transparent: true,
      opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }),
  };
  const flat = m => { m.castShadow = false; return m; };
  const colBox = (x, z, hw, hd, h) => colliders.push({ x, z, hw, hd, h });
  const colCirc = (x, z, r, h) => colliders.push({ x, z, r, h });
  const colChain = (x, z, ry, len, r, h, n = 3) => {
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : -len / 2 + len * i / (n - 1);
      colCirc(x + Math.sin(ry) * t, z + Math.cos(ry) * t, r, h);
    }
  };
  const tube = (x1, y1, z1, x2, y2, z2, r, mat, seg = 6) => {
    const a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2);
    const len = a.distanceTo(b);
    const m = cyl(r, r, len, mat, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, seg);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    st.add(m); return m;
  };
  // plain box for flat architecture/planks (12 tris vs 108 rounded):
  // keeps the merged triangle count phone-friendly
  const bbox = (w, h, d, mat, x, y, z) =>
    mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const disc = (r, mat, x, y, z, sy = 1, seg = 28) => {
    const m = flat(mesh(new THREE.CircleGeometry(r, seg), mat, x, y, z));
    m.rotation.x = -Math.PI / 2; m.scale.y = sy; st.add(m); return m;
  };

  // ---------- 文革大字标语 + 沼泽警示牌（场景美术，中英模式保留中文）----------
  function slogan(text, x, y, z, w, ry, style) {
    // texture resolution by sign width (small signs don't need 1024px)
    const W = w >= 10 ? 1024 : w >= 5 ? 512 : 256, H = W * 192 / 1024, k = W / 1024;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const bg = { banner: '#a81e12', wall: '#d8cdb4', sign: '#43543a', warn: '#c23a22' }[style];
    const fg = { banner: '#f6ecd8', wall: '#b02318', sign: '#e8f0c8', warn: '#f6ecd8' }[style];
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    let seed = text.length * 7919 + Math.round(x * 13 + z * 7 + y * 31);
    const rnd2 = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 360; i++) { // moss, water stains, algae creep
      c.fillStyle = `rgba(${style === 'wall' ? '90,110,66' : '26,38,20'},${0.05 + rnd2() * 0.19})`;
      c.fillRect(rnd2() * W, rnd2() * H, (8 + rnd2() * 110) * k, (3 + rnd2() * 28) * k);
    }
    for (let i = 0; i < 36; i++) {
      c.fillStyle = `rgba(36,52,28,${0.07 + rnd2() * 0.15})`;
      const sx = rnd2() * W; c.fillRect(sx, 0, (2 + rnd2() * 7) * k, (60 + rnd2() * 132) * k);
    }
    if (style !== 'wall') { c.strokeStyle = 'rgba(240,246,220,.6)'; c.lineWidth = Math.max(2, 5 * k);
      c.strokeRect(12 * k, 12 * k, 1000 * k, 168 * k); }
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    const chars = [...text.replace(/ /g, '')];
    const fs = Math.min(150, 940 / Math.max(chars.length, 1) * 1.45) * k;
    c.font = `900 ${fs}px "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif`;
    const step = 940 * k / chars.length;
    chars.forEach((ch, i) => c.fillText(ch, 42 * k + step * (i + 0.5), 100 * k + (rnd2() - 0.5) * 5 * k));
    const texS = new THREE.CanvasTexture(cv);
    texS.colorSpace = THREE.SRGBColorSpace; texS.anisotropy = 8;
    const m = mesh(new THREE.PlaneGeometry(w, w * 192 / 1024),
      new THREE.MeshStandardMaterial({ map: texS, roughness: 0.92 }), x, y, z);
    m.rotation.y = ry; m.castShadow = false; m.receiveShadow = true;
    st.add(m); return m;
  }
  const FACE_RY = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };
  function facePoint(bx, bz, w, d, face, along, out) {
    if (face === 'S') return [bx + along, bz + d / 2 + out];
    if (face === 'N') return [bx - along, bz - d / 2 - out];
    if (face === 'E') return [bx + w / 2 + out, bz - along];
    return [bx - w / 2 - out, bz + along];
  }
  function sloganOnFace(text, bx, bz, w, d, face, y, width, style, along = 0) {
    const [x, z] = facePoint(bx, bz, w, d, face, along, 0.1);
    return slogan(text, x, y, z, width, FACE_RY[face], style);
  }
  function signPost(text, x, z, ry, style = 'warn', w = 2.6) {
    st.add(cyl(0.07, 0.1, 2.7, M.barkWet, x, 1.35, z, 9));
    const board = rbox(w, w * 0.24, 0.09, 0.02, M.woodDark,
      x + Math.sin(ry) * 0.06, 2.35, z + Math.cos(ry) * 0.06);
    board.rotation.y = ry; board.rotation.z = (rnd() - 0.5) * 0.09; st.add(board);
    slogan(text, x + Math.sin(ry) * 0.13, 2.35, z + Math.cos(ry) * 0.13, w * 0.94, ry, style);
    colCirc(x, z, 0.3, 2.7);
  }

  // ---------- ground: wet mud base + outer swamp apron --------------------
  const ground = flat(mesh(new THREE.PlaneGeometry(176, 176), M.ground, 0, 0, 0));
  ground.rotation.x = -Math.PI / 2; st.add(ground);
  const apron = flat(mesh(new THREE.CircleGeometry(195, 48), M.apron, 0, -0.05, 0));
  apron.rotation.x = -Math.PI / 2; st.add(apron);
  // mud islands / hummocks: low flattened domes the walkways link together
  function mudIsland(x, z, r, mat) {
    const isl = ell(sphere(r, mat || M.mud, x, -r * 0.82, z, 22, 12), 1, 0.24, 0.82);
    isl.castShadow = false; st.add(isl);
    const rim = mesh(new THREE.TorusGeometry(r * 0.98, 0.3, 6, 20), M.moss, x, 0.08, z);
    rim.rotation.x = Math.PI / 2; rim.scale.set(1, 0.82, 0.45);
    rim.castShadow = false; st.add(rim);
  }
  mudIsland(0, 52, 11);                 // spawn island
  mudIsland(0, -38, 17.5);              // boss island
  mudIsland(-34, 24, 12); mudIsland(34, 14, 12);      // flank islands
  mudIsland(-34, -36, 12); mudIsland(34, -30, 12);
  mudIsland(-58, 44, 14); mudIsland(58, 46, 14);
  mudIsland(-58, -8, 14); mudIsland(58, 2, 14);
  mudIsland(-14, 16, 10, M.mudDark); mudIsland(15, -8, 10, M.mudDark);
  mudIsland(-16, -24, 9); mudIsland(17, 34, 10);
  const ar = flat(mesh(new THREE.RingGeometry(16.2, 17.1, 56), M.arenaRing, 0, 0.16, -38));
  ar.rotation.x = -Math.PI / 2; ar.receiveShadow = false; st.add(ar);
  const sr = flat(mesh(new THREE.RingGeometry(1.7, 2.0, 40), M.lineY, 0, 0.3, 50));
  sr.rotation.x = -Math.PI / 2; sr.receiveShadow = false; st.add(sr);

  // ---------- water: poison pools, dark pools, winding channels ----------
  function pool(x, z, r, kind) {
    const mat = kind === 'poison' ? M.poisonPool : kind === 'deep' ? M.waterDeep : M.water;
    const sy = 0.66 + rnd() * 0.3;
    const p = disc(r, mat, x, 0.07 + rnd() * 0.03, z, sy, 32);
    p.rotation.z = rnd() * 3;
    const rim = mesh(new THREE.TorusGeometry(r, 0.26, 6, 20), M.moss, x, 0.09, z);
    rim.rotation.x = Math.PI / 2; rim.scale.set(1, sy, 0.42);
    rim.castShadow = false; st.add(rim);
    const nPad = Math.floor(r * 0.9);
    for (let i = 0; i < nPad; i++) { // lily pads, some with flowers
      const a = rnd() * Math.PI * 2, dd = Math.sqrt(rnd()) * r * 0.78;
      const px = x + Math.cos(a) * dd, pz = z + Math.sin(a) * dd * sy;
      disc(0.38 + rnd() * 0.55, rnd() < 0.5 ? M.lily : M.lilyDark, px, 0.13, pz, 0.9, 13);
      if (rnd() < 0.22)
        st.add(flat(sphere(0.15, M.flower, px, 0.24, pz, 8, 6)));
    }
    if (kind === 'poison') for (let i = 0; i < Math.floor(r * 1.1); i++) {
      const a = rnd() * Math.PI * 2, dd = Math.sqrt(rnd()) * r * 0.8;
      const bub = sphere(0.13 + rnd() * 0.2, M.poison,
        x + Math.cos(a) * dd, 0.14, z + Math.sin(a) * dd * sy, 8, 6);
      bub.castShadow = false; st.add(bub);
    }
    return p;
  }
  // boss poison pool (the Toad King leaps from here)
  pool(0, -38, 8.2, 'poison');
  // scattered pools: kept off the boardwalk spine, filling the low ground
  pool(-22, 42, 6.5, 'deep'); pool(24, 44, 7, 'poison');
  pool(-26, 16, 7.5, 'poison'); pool(27, 24, 6, 'deep');
  pool(-24, -14, 8, 'deep'); pool(25, -6, 6.5, 'poison');
  pool(-20, -34, 5.5, 'poison'); pool(21, -36, 6, 'deep');
  pool(-48, 58, 8, 'deep'); pool(50, 60, 7.5, 'poison');
  pool(-54, 24, 8.5, 'poison'); pool(56, 30, 8, 'deep');
  pool(-52, -20, 9, 'deep'); pool(54, -34, 8, 'poison');
  pool(-66, 6, 9.5, 'deep'); pool(68, -14, 9, 'deep');
  pool(-14, 64, 5.5, 'poison'); pool(16, 66, 6, 'deep');
  pool(-44, -52, 7.5, 'poison'); pool(46, -56, 7, 'deep');
  pool(-72, 62, 8, 'deep'); pool(74, 66, 8, 'poison');
  pool(-74, -44, 8.5, 'poison'); pool(76, -52, 8, 'deep');
  // winding channels: elongated dark water strips linking the pools
  function channel(x1, z1, x2, z2, width) {
    const len = Math.hypot(x2 - x1, z2 - z1), ry = Math.atan2(x2 - x1, z2 - z1);
    const seg = flat(bbox(width, 0.05, len, M.waterDeep,
      (x1 + x2) / 2, 0.045, (z1 + z2) / 2));
    seg.rotation.y = ry; st.add(seg);
    for (const s of [-1, 1]) { // mossy banks
      const bank = flat(bbox(1.1, 0.16, len, M.moss,
        (x1 + x2) / 2 + Math.cos(ry) * (width / 2 + 0.4) * s, 0.07,
        (z1 + z2) / 2 - Math.sin(ry) * (width / 2 + 0.4) * s));
      bank.rotation.y = ry; st.add(bank);
    }
  }
  channel(-22, 42, -26, 16, 6); channel(-26, 16, -24, -14, 7);
  channel(-24, -14, -20, -34, 6); channel(24, 44, 27, 24, 6);
  channel(27, 24, 25, -6, 7); channel(25, -6, 21, -36, 6);
  channel(-48, 58, -22, 42, 6); channel(50, 60, 24, 44, 6);
  channel(-54, 24, -66, 6, 7); channel(56, 30, 68, -14, 7);
  channel(-52, -20, -74, -44, 7); channel(54, -34, 76, -52, 7);

  // ---------- S-curved boardwalk + four branch walkways ------------------
  // Planks follow polylines; posts + rope rails on alternating stretches.
  // The walkway is a visual guide only: mud/water around it stays walkable,
  // so no route depends on staying on the planks.
  function boardwalk(points, width, rails) {
    let dist = 0, postSide = 1;
    for (let s = 0; s + 1 < points.length; s++) {
      const [x1, z1] = points[s], [x2, z2] = points[s + 1];
      const len = Math.hypot(x2 - x1, z2 - z1), ry = Math.atan2(x2 - x1, z2 - z1);
      const n = Math.floor(len / 1.45);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const px = x1 + (x2 - x1) * t, pz = z1 + (z2 - z1) * t;
        const plank = bbox(width, 0.15, 1.28,
          (i + s) % 5 === 3 ? M.woodWet : M.wood,
          px + (rnd() - 0.5) * 0.12, 0.24 + Math.sin(dist * 0.7) * 0.035, pz);
        plank.rotation.y = ry + (rnd() - 0.5) * 0.035;
        plank.rotation.z = (rnd() - 0.5) * 0.03;
        plank.castShadow = false; st.add(plank);
        dist += len / n;
        if (rails && i % 5 === 2) { // rail post, alternating sides
          postSide = -postSide;
          const ox = Math.cos(ry) * (width / 2 + 0.25) * postSide;
          const oz = -Math.sin(ry) * (width / 2 + 0.25) * postSide;
          st.add(cyl(0.07, 0.1, 1.5, M.barkWet, px + ox, 0.75, pz + oz, 8));
          st.add(flat(sphere(0.11, M.bulb, px + ox, 1.58, pz + oz, 10, 8)));
          colCirc(px + ox, pz + oz, 0.26, 1.5);
        }
      }
      // support piles under the walkway edges
      for (let i = 0; i <= 3; i++) {
        const t = i / 3, px = x1 + (x2 - x1) * t, pz = z1 + (z2 - z1) * t;
        for (const sd of [-1, 1])
          st.add(cyl(0.11, 0.14, 0.85, M.barkWet,
            px + Math.cos(ry) * (width / 2 - 0.3) * sd, 0.1,
            pz - Math.sin(ry) * (width / 2 - 0.3) * sd, 8));
      }
    }
  }
  // main S-curve: spawn island -> boss pool, bending around the pools
  boardwalk([[0, 56], [-4, 44], [5, 32], [-6, 19], [6, 7], [-5, -5],
    [4, -17], [-2, -27], [0, -31]], 4.8, true);
  // branches to both flanks and behind the outer huts
  boardwalk([[-6, 19], [-18, 27], [-34, 25], [-50, 15]], 3.7, true);
  boardwalk([[6, 7], [19, 15], [34, 13], [52, 5]], 3.7, true);
  boardwalk([[-2, -27], [-18, -36], [-34, -38], [-52, -47]], 3.7, true);
  boardwalk([[4, -17], [19, -24], [34, -28], [52, -39]], 3.7, true);
  boardwalk([[0, 56], [-16, 62], [-34, 60]], 3.4, false);
  boardwalk([[0, 56], [17, 63], [36, 61]], 3.4, false);
  // warning signs where the walkway meets poison water
  signPost('毒池危险', -8.5, 36, 0.5);
  signPost('禁止下水', 9.5, 13, -0.6);
  signPost('毒池危险', -9, -11, 0.4);
  signPost('蛤蟆王领地', 8, -23, -0.5);
  signPost('沼泽渔场', -13, 51, 0.7, 'sign', 3.2);

  // ---------- stilt huts: varied size, roof, wall, porch -----------------
  // Axis-aligned footprints (collider contract); asymmetry from placement,
  // size, height, roof kind and clutter. Stilts stand in water/mud.
  let hutSeed = 0;
  function stiltHut(x, z, w, d, h, face, opts = {}) {
    const g = group(x, 0, z); st.add(g);
    const seed = ++hutSeed * 29;
    const floorY = opts.floorY ?? 1.7;
    const wallMat = opts.wall || M.woodDark;
    // stilts + cross braces
    for (const [px, pz] of [[-w / 2 + 0.7, -d / 2 + 0.7], [w / 2 - 0.7, -d / 2 + 0.7],
        [-w / 2 + 0.7, d / 2 - 0.7], [w / 2 - 0.7, d / 2 - 0.7],
        [0, -d / 2 + 0.7], [0, d / 2 - 0.7], [-w / 2 + 0.7, 0], [w / 2 - 0.7, 0]])
      g.add(cyl(0.17, 0.24, floorY + 0.5, M.barkWet, px, (floorY + 0.5) / 2 - 0.2, pz, 9));
    g.add(bbox(w + 1.6, 0.28, d + 1.6, M.woodWet, 0, floorY, 0));       // deck
    g.add(rbox(w, h, d, 0.09, wallMat, 0, floorY + h / 2 + 0.14, 0));
    // horizontal wall battens + moss patches
    for (let i = 0; i < 3; i++)
      g.add(bbox(w + 0.14, 0.2, d + 0.14, M.woodWet, 0,
        floorY + 0.9 + i * (h / 3), 0));
    for (let i = 0; i < 5; i++) {
      const [mx, mz] = facePoint(0, 0, w, d, face,
        ((seed * (i + 2)) % 80) / 100 * w - w * 0.4, 0.08);
      const patch = ell(sphere(0.65 + (i % 3) * 0.3, M.moss, mx,
        floorY + 0.8 + (i % 4) * h * 0.22, mz, 10, 8), 1.35, 0.85, 0.3);
      patch.rotation.y = FACE_RY[face]; patch.castShadow = false; g.add(patch);
    }
    // roof kinds: thatch pyramid / reed gable / rust slab / broken half
    const roofY = floorY + h + 0.14;
    if (opts.roof === 'gable') {
      for (const s of [-1, 1]) {
        const slab = bbox(w + 1.7, 0.16, d / 2 + 1.15, M.reedDry,
          0, roofY + d * 0.13, (d / 4 + 0.2) * s);
        slab.rotation.x = 0.46 * s; g.add(slab);
      }
      const ridge = cyl(0.17, 0.17, w + 1.7, M.bark, 0, roofY + d * 0.27, 0, 10);
      ridge.rotation.z = Math.PI / 2; g.add(ridge);
    } else if (opts.roof === 'rust') {
      const slab = bbox(w + 1.6, 0.14, d + 1.8, M.rust, 0, roofY + 0.55, 0);
      slab.rotation.z = 0.09; g.add(slab);
      g.add(cyl(0.3, 0.42, 1.7, M.rust, w * 0.3, roofY + 1.2, -d * 0.25, 11));
    } else if (opts.roof === 'broken') {
      const slab = bbox(w * 0.62, 0.15, d + 1.6, M.reedDry, -w * 0.18, roofY + 0.7, 0);
      slab.rotation.z = 0.34; g.add(slab);
      for (let i = 0; i < 5; i++) // exposed rafters
        tube(x + w * 0.12, roofY + 0.1, z - d / 2 + i * d / 4,
          x + w * 0.52, roofY + 1.15, z - d / 2 + i * d / 4, 0.055, M.bark, 6);
    } else { // thatch pyramid (default)
      const roof = mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2 + 1.0, h * 0.62 + 1.2, 4),
        M.reedDry, 0, roofY + (h * 0.62 + 1.2) / 2 - 0.15, 0);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(w / Math.hypot(w, d) * 1.45, 1, d / Math.hypot(w, d) * 1.45);
      g.add(roof);
      g.add(cyl(0.09, 0.12, 1.1, M.bark, 0, roofY + h * 0.62 + 1.35, 0, 8));
    }
    // door + windows on the face, porch with posts and hanging lantern
    const faceW = (face === 'S' || face === 'N') ? w : d;
    const [dx, dz] = facePoint(0, 0, w, d, face, faceW * 0.24, 0.09);
    const door = flat(mesh(new THREE.PlaneGeometry(1.7, 2.9), M.dark, dx, floorY + 1.6, dz));
    door.rotation.y = FACE_RY[face]; g.add(door);
    for (const along of [-faceW * 0.28, faceW * 0.02]) {
      const [wx, wz] = facePoint(0, 0, w, d, face, along, 0.09);
      const win = flat(mesh(new THREE.PlaneGeometry(1.25, 1.45),
        (seed + Math.round(along)) % 3 === 0 ? M.glassLit : M.glass,
        wx, floorY + h * 0.58, wz));
      win.rotation.y = FACE_RY[face]; g.add(win);
      const [fx, fz] = facePoint(0, 0, w, d, face, along, 0.05);
      const frame = flat(mesh(new THREE.PlaneGeometry(1.48, 1.68), M.woodWet,
        fx, floorY + h * 0.58, fz));
      frame.rotation.y = FACE_RY[face]; g.add(frame);
    }
    const [px, pz] = facePoint(0, 0, w, d, face, 0, 1.55);
    g.add((face === 'S' || face === 'N')
      ? bbox(faceW * 0.8, 0.18, 2.6, M.woodWet, px, floorY - 0.05, pz)
      : bbox(2.6, 0.18, faceW * 0.8, M.woodWet, px, floorY - 0.05, pz));
    for (const s of [-1, 1]) {
      const [qx, qz] = facePoint(0, 0, w, d, face, faceW * 0.36 * s, 2.6);
      g.add(cyl(0.09, 0.12, floorY + 1.9, M.barkWet, qx, (floorY + 1.9) / 2, qz, 8));
    }
    const [lx, lz] = facePoint(0, 0, w, d, face, -faceW * 0.36, 2.6);
    g.add(flat(sphere(0.19, M.bulb, lx, floorY + 1.55, lz, 11, 8)));
    g.add(mesh(new THREE.ConeGeometry(0.42, 0.34, 8), M.reedDry, lx, floorY + 1.85, lz));
    // ladder down from the porch
    const [ax, az] = facePoint(0, 0, w, d, face, faceW * 0.24, 2.75);
    for (const s of [-1, 1])
      tube(x + ax + (face === 'S' || face === 'N' ? 0.32 * s : 0), 0.15,
        z + az + (face === 'E' || face === 'W' ? 0.32 * s : 0),
        x + ax + (face === 'S' || face === 'N' ? 0.32 * s : 0)
          - Math.sin(FACE_RY[face]) * 0.9, floorY,
        z + az + (face === 'E' || face === 'W' ? 0.32 * s : 0)
          - Math.cos(FACE_RY[face]) * 0.9, 0.045, M.bark, 6);
    // fishing net draped on a side wall: crossed thin tubes
    if (opts.net) {
      const side = { S: 'E', N: 'W', E: 'S', W: 'N' }[face];
      for (let i = 0; i < 5; i++) {
        const [nx1, nz1] = facePoint(x, z, w, d, side, -1.6 + i * 0.8, 0.22);
        tube(nx1, floorY + h * 0.85, nz1, nx1, floorY + 0.5, nz1, 0.022, M.reedDry, 5);
      }
      for (let i = 0; i < 4; i++) {
        const yy = floorY + 0.7 + i * h * 0.2;
        const [nx1, nz1] = facePoint(x, z, w, d, side, -1.7, 0.22);
        const [nx2, nz2] = facePoint(x, z, w, d, side, 1.7, 0.22);
        tube(nx1, yy, nz1, nx2, yy - 0.25, nz2, 0.022, M.reedDry, 5);
      }
    }
    if (face === 'E') colBox(x + 1.0, z, w / 2 + 1.85, d / 2 + 0.85, roofY + 1.5);
    else if (face === 'W') colBox(x - 1.0, z, w / 2 + 1.85, d / 2 + 0.85, roofY + 1.5);
    else if (face === 'S') colBox(x, z + 1.0, w / 2 + 0.85, d / 2 + 1.85, roofY + 1.5);
    else colBox(x, z - 1.0, w / 2 + 0.85, d / 2 + 1.85, roofY + 1.5);
    return g;
  }
  // outer huts: inside |x|<32 or outside |x|>39, wide gaps, no sealing ring
  stiltHut(-46, 38, 13, 10, 4.6, 'E', { net: true });
  stiltHut(-50, 2, 15, 12, 5.4, 'E', { roof: 'gable', wall: M.brick });
  stiltHut(-48, -34, 14, 11, 5.0, 'E', { roof: 'rust', net: true });
  stiltHut(47, 44, 14, 11, 5.4, 'W', { roof: 'gable' });
  stiltHut(52, 16, 16, 12, 6.2, 'W', { wall: M.brick, net: true });
  stiltHut(50, -18, 13, 12, 4.6, 'W', { roof: 'broken' });
  stiltHut(-58, -58, 16, 13, 6.0, 'S', { roof: 'gable', wall: M.brick });
  stiltHut(62, -52, 18, 13, 5.8, 'S', { net: true });          // longhouse NE
  stiltHut(-26, 68, 16, 12, 5.4, 'N', { roof: 'rust' });       // behind spawn W
  stiltHut(30, 70, 18, 12, 6.2, 'N', { wall: M.brick });       // behind spawn E
  stiltHut(-68, 44, 12, 10, 4.8, 'E', { roof: 'broken' });     // far west edge
  stiltHut(70, 24, 12, 11, 5.2, 'W', { roof: 'gable' });       // far east edge
  // inner shelters framing the boardwalk bends
  stiltHut(-14, 48, 7, 6, 3.4, 'E', { floorY: 1.3 });
  stiltHut(15, 40, 7, 6, 3.4, 'W', { floorY: 1.3, roof: 'gable' });
  stiltHut(-15, -40, 8, 7, 3.9, 'E', { floorY: 1.45, roof: 'rust' });
  stiltHut(16, -46, 9, 7, 4.1, 'W', { floorY: 1.45, net: true });
  // 文革标语 on hut / longhouse walls
  sloganOnFace('打倒蛤蟆王', 62, -52, 18, 13, 'S', 5.6, 15, 'banner');
  sloganOnFace('人民万岁', -58, -58, 16, 13, 'S', 5.8, 13, 'wall');
  sloganOnFace('抓革命促生产', -50, 2, 15, 12, 'E', 5.2, 11, 'wall');
  sloganOnFace('为人民服务', 52, 16, 16, 12, 'W', 5.8, 12, 'banner');
  sloganOnFace('星星之火可以燎原', -46, 38, 13, 10, 'E', 4.9, 10, 'wall');
  sloganOnFace('自力更生艰苦奋斗', 47, 44, 14, 11, 'W', 5.2, 11, 'wall');
  sloganOnFace('革命到底', 50, -18, 13, 12, 'W', 4.7, 10, 'banner');
  sloganOnFace('打倒一切牛鬼蛇神', -48, -34, 14, 11, 'E', 5.0, 11, 'wall');
  sloganOnFace('沼泽渔场', -26, 68, 16, 12, 'N', 5.4, 12, 'sign');
  sloganOnFace('排灌站', 30, 70, 18, 12, 'N', 6.0, 12, 'sign');

  // ---------- ruined pump house NE + broken tower NW (offset, no hall) ---
  {
    const g = group(28, 0, -62); st.add(g);
    g.add(rbox(24, 9.5, 16, 0.12, M.brickRuins, 0, 4.75, 0));
    g.add(rbox(24.5, 1.0, 16.5, 0.08, M.conc, 0, 0.5, 0));
    // collapsed roof: one slab standing, one fallen into the ruin
    const slabA = rbox(25, 0.22, 9.5, 0.08, M.rust, 0, 11.2, -3.4);
    slabA.rotation.x = -0.4; g.add(slabA);
    const slabB = rbox(15, 0.22, 8.5, 0.08, M.rust, -3.5, 8.2, 3.8);
    slabB.rotation.set(0.55, 0.18, 0.22); g.add(slabB);
    for (const wx of [-8.5, -4.5, 0, 4.5, 8.5]) { // tall broken windows, south face
      const win = flat(mesh(new THREE.PlaneGeometry(2.1, 4.6),
        wx === 0 ? M.dark : M.glass, wx, 5.6, 8.08));
      g.add(win);
      const arch = torus(1.12, 0.15, M.conc, wx, 7.85, 8.1, Math.PI);
      g.add(arch);
      g.add(rbox(0.09, 4.5, 0.07, 0.02, M.rust, wx, 5.6, 8.14));
    }
    const door = flat(mesh(new THREE.PlaneGeometry(4.6, 5.4), M.dark, 0, 2.7, 8.06));
    g.add(door);
    const glow = flat(mesh(new THREE.PlaneGeometry(4.0, 4.8), M.glowGreen, 0, 2.5, 8.16));
    glow.receiveShadow = false; g.add(glow);
    for (let i = 0; i < 8; i++) // moss sheets on the facade
      g.add(ell(sphere(1 + rnd() * 1.3, M.moss, (rnd() - 0.5) * 21,
        1 + rnd() * 7.5, 8.12, 11, 8), 1.45, 0.9, 0.24));
    // pump pipes bursting out of the side, dripping poison
    for (const [py, pz] of [[3.2, -3], [4.6, 1.5]]) {
      const pipe = cyl(0.55, 0.65, 5.5, M.rust, 13.5, py, pz, 14);
      pipe.rotation.z = Math.PI / 2 - 0.24; g.add(pipe);
      const lip = torus(0.62, 0.11, M.darkMetal, 16.1, py - 0.65, pz);
      lip.rotation.y = Math.PI / 2; g.add(lip);
      g.add(ell(sphere(0.3, M.poison, 16.2, py - 1.7, pz, 10, 8), 0.7, 1.7, 0.7));
    }
    colBox(28, -62, 12.3, 8.3, 11);
    sloganOnFace('沼泽排灌站', 28, -62, 24, 16, 'S', 10.6, 19, 'sign');
    sloganOnFace('打倒蛤蟆王', 28, -62, 24, 16, 'W', 6.5, 13, 'banner');
  }
  {
    // broken round tower NW: cracked cylinder, missing cone, vine curtains
    const g = group(-30, 0, -64); st.add(g);
    g.add(cyl(6.4, 7.4, 15, M.brickRuins, 0, 7.5, 0, 22));
    g.add(cyl(6.9, 7.1, 0.8, M.conc, 0, 14.6, 0, 22));
    const cap = mesh(new THREE.ConeGeometry(5.2, 3.4, 18, 1, true), M.rust, 1.6, 16.6, -1);
    cap.rotation.z = 0.38; g.add(cap);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + 0.4;
      const win = flat(mesh(new THREE.PlaneGeometry(1.5, 2.6),
        i % 3 === 0 ? M.glassLit : M.dark,
        Math.cos(a) * 6.85, 9.5 + (i % 2) * 2.6, Math.sin(a) * 6.85));
      win.rotation.y = Math.atan2(Math.cos(a), Math.sin(a)); g.add(win);
    }
    for (let i = 0; i < 9; i++) { // hanging vines
      const a = rnd() * Math.PI * 2;
      const vx = Math.cos(a) * 6.9, vz = Math.sin(a) * 6.9;
      tube(-30 + vx, 13.5, -64 + vz, -30 + vx * 1.04, 13.5 - 3.5 - rnd() * 4,
        -64 + vz * 1.04, 0.07, M.moss, 6);
      st.add(ell(sphere(0.55, M.mossBright, -30 + vx, 10.5 - rnd() * 3, -64 + vz, 10, 8),
        0.8, 1.5, 0.8));
    }
    colCirc(-30, -64, 7.6, 15);
    slogan('革命到底', -30, 6.2, -56.75, 7, 0, 'wall');
  }
  // frog shrine behind the boss pool: root arch + moss frog statue + banner
  {
    for (const s of [-1, 1]) {
      tube(-4 + 4.6 * s, 0, -58, -4 + 3.4 * s, 5.2, -58, 0.42, M.barkWet, 10);
      tube(-4 + 3.4 * s, 5.2, -58, -4 + 0.4 * s, 7.4, -58, 0.3, M.barkWet, 9);
      colCirc(-4 + 4.6 * s, -58, 0.85, 5.2);
    }
    slogan('打倒蛤蟆王', -4, 6.1, -57.6, 9.5, 0, 'banner');
    const frog = group(-4, 0, -60.5); st.add(frog);
    frog.add(rbox(5.2, 1.3, 5.2, 0.12, M.conc, 0, 0.65, 0));
    frog.add(ell(sphere(2.2, M.moss, 0, 3.0, 0, 20, 14), 1.12, 0.95, 1));
    frog.add(ell(sphere(1.45, M.moss, 0, 4.9, 0.55, 18, 13), 1.18, 0.82, 0.95));
    for (const e of [-1, 1]) {
      frog.add(sphere(0.52, M.moss, 0.78 * e, 5.95, 0.95, 13, 10));
      const eye = sphere(0.27, M.poison, 0.78 * e, 6.05, 1.38, 12, 9);
      eye.castShadow = false; frog.add(eye);
      frog.add(ell(sphere(0.95, M.moss, 2.1 * e, 2.2, 1.05, 14, 11), 0.8, 1.1, 1.35));
      frog.add(ell(sphere(0.6, M.mossBright, 1.15 * e, 1.7, 1.9, 12, 9), 0.75, 0.9, 1.3));
    }
    colCirc(-4, -60.5, 3.1, 6.4);
  }
  // two smaller frog statues flanking the boss island approach
  function frogStatue(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(rbox(3.0, 0.9, 3.0, 0.1, M.conc, 0, 0.45, 0));
    g.add(ell(sphere(1.3, M.moss, 0, 1.85, 0, 17, 12), 1.1, 0.95, 1));
    g.add(ell(sphere(0.85, M.moss, 0, 2.95, 0.32, 15, 11), 1.15, 0.8, 0.95));
    for (const e of [-1, 1]) {
      g.add(sphere(0.3, M.moss, 0.45 * e, 3.6, 0.55, 11, 8));
      const eye = sphere(0.15, M.poison, 0.45 * e, 3.66, 0.8, 10, 8);
      eye.castShadow = false; g.add(eye);
      g.add(ell(sphere(0.55, M.moss, 1.2 * e, 1.35, 0.65, 12, 9), 0.8, 1.05, 1.3));
    }
    colCirc(x, z, 1.85, 3.9);
  }
  frogStatue(-13, -31, 0.5); frogStatue(13, -31, -0.5);
  frogStatue(-38, 30, 1.1); frogStatue(38, 20, -1.1);

  // ---------- dead mangrove trees + reed beds ----------------------------
  // (game.js midfield mushrooms/reeds at x=+-23..25 and dead trees at
  // x=+-20 are avoided; these fill the ground between and beyond them)
  function deadTree(x, z, s, collide = true) {
    const lean = (rnd() - 0.5) * 0.22;
    const topX = x + lean * 6 * s, topY = 6.2 * s, topZ = z + (rnd() - 0.5) * 1.6;
    tube(x, -0.3, z, topX, topY, topZ, 0.42 * s, M.barkWet, 10);
    st.add(ell(sphere(0.95 * s, M.moss, x, 0.32, z, 12, 9), 1.3, 0.5, 1.3));
    for (let i = 0; i < 6; i++) { // mangrove prop roots arching into water
      const a = i / 6 * Math.PI * 2 + rnd() * 0.7;
      const rx = x + Math.cos(a) * 1.65 * s, rz = z + Math.sin(a) * 1.65 * s;
      tube(x, 1.5 * s, z, (x + rx) / 2, 0.85 * s, (z + rz) / 2, 0.11 * s, M.barkWet, 7);
      tube((x + rx) / 2, 0.85 * s, (z + rz) / 2, rx, -0.25, rz, 0.085 * s, M.barkWet, 7);
    }
    const branch = (bx, by, bz, len, tilt, yaw, r, depth) => {
      const ex = bx + Math.cos(yaw) * Math.sin(tilt) * len;
      const ey = by + Math.cos(tilt) * len;
      const ez = bz + Math.sin(yaw) * Math.sin(tilt) * len;
      tube(bx, by, bz, ex, ey, ez, r, M.bark, 6);
      if (depth < 2) {
        branch(ex, ey, ez, len * 0.62, tilt + 0.35 + rnd() * 0.3, yaw + 0.7, r * 0.62, depth + 1);
        branch(ex, ey, ez, len * 0.55, tilt + 0.15 + rnd() * 0.3, yaw - 0.9, r * 0.58, depth + 1);
      }
      if (depth < 2 && rnd() < 0.5) { // hanging moss curtain
        const moss = ell(cyl(0.13 * s, 0.02, 1.5 * s, M.moss,
          ex, ey - 0.75 * s, ez, 6), 1.5, 1, 0.55);
        moss.castShadow = false; st.add(moss);
      }
    };
    for (let i = 0; i < 5; i++)
      branch(topX, topY - rnd() * 1.6 * s, topZ, (2.3 + rnd() * 1.6) * s,
        0.6 + rnd() * 0.55, rnd() * Math.PI * 2, 0.15 * s, 0);
    if (collide) colCirc(x, z, 0.88 * s, 7 * s);
  }
  deadTree(-16, 36, 1.1); deadTree(18, 48, 1.0);
  deadTree(-18, 8, 1.25); deadTree(17, -2, 1.1);
  deadTree(-17, -18, 1.05); deadTree(18, -32, 1.15);
  deadTree(-38, 44, 1.25); deadTree(40, 32, 1.1);
  deadTree(-40, -6, 1.3); deadTree(42, -30, 1.15);
  deadTree(-38, -46, 1.2); deadTree(44, 58, 1.1);
  deadTree(-44, 64, 1.25); deadTree(-11, 58, 0.95);
  deadTree(12, 58, 1.0); deadTree(-12, -48, 1.1);
  deadTree(24, -52, 1.05); deadTree(-72, 28, 1.35);
  deadTree(74, 40, 1.25); deadTree(-72, -24, 1.3);
  deadTree(74, -30, 1.2); deadTree(-64, -68, 1.3);
  deadTree(78, -62, 1.25); deadTree(-76, 66, 1.2);
  deadTree(76, 70, 1.15);

  function reedBed(x, z, r, n) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, dd = Math.sqrt(rnd()) * r;
      const rx = x + Math.cos(a) * dd, rz = z + Math.sin(a) * dd;
      const h = 1.8 + rnd() * 1.8;
      const blade = mesh(new THREE.ConeGeometry(0.055, h, 5),
        rnd() < 0.62 ? M.reed : M.reedDry, rx, h / 2, rz);
      blade.rotation.set((rnd() - 0.5) * 0.26, 0, (rnd() - 0.5) * 0.26);
      blade.castShadow = false; st.add(blade);
      if (rnd() < 0.15) {
        const ct = cyl(0.085, 0.1, 0.52, M.cattail, rx, h + 0.16, rz, 7);
        ct.castShadow = false; st.add(ct);
      }
    }
  }
  for (const [x, z] of [[-11, 42], [12, 37], [-14, 24], [15, 10], [-13, -2],
      [14, -14], [-11, -26], [12, -34], [-22, 42], [24, 44], [-26, 16],
      [27, 24], [-24, -14], [25, -6], [-38, 50], [40, 48], [-44, -24],
      [46, -28], [-34, 34], [36, 26], [-36, -28], [38, -36], [-58, 56],
      [60, 58], [-62, -40], [64, -44], [-8, 60], [10, 62], [-52, 36], [54, 38]])
    reedBed(x, z, 3.3, 30);

  // ---------- midfield cover: stumps, logs, rocks, boats, shelters -------
  function stump(x, z, r, h) {
    st.add(cyl(r * 0.92, r * 1.18, h, M.barkWet, x, h / 2, z, 14));
    st.add(cyl(r * 0.94, r * 0.94, 0.11, M.wood, x, h + 0.05, z, 14));
    st.add(ell(sphere(r * 0.82, M.moss, x + r * 0.42, h * 0.55, z + r * 0.55, 11, 8),
      1, 1.15, 0.5));
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2 + rnd();
      tube(x, 0.55, z, x + Math.cos(a) * r * 1.9, -0.15, z + Math.sin(a) * r * 1.9,
        0.11, M.barkWet, 7);
    }
    colCirc(x, z, r + 0.28, h + 0.2);
  }
  stump(-11, 28, 1.15, 1.5); stump(11, 16, 1.3, 1.7);
  stump(-12, -16, 1.2, 1.6); stump(12, -24, 1.35, 1.8);
  stump(-30, 44, 1.4, 1.9); stump(31, 34, 1.2, 1.5);
  stump(-31, -20, 1.3, 1.7); stump(36, -42, 1.25, 1.6);
  stump(-42, 22, 1.45, 2.0); stump(44, 10, 1.3, 1.7);

  function fallenLog(x, z, ry, len) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const trunk = cyl(0.52, 0.68, len, M.barkWet, 0, 0.58, 0, 13);
    trunk.rotation.x = Math.PI / 2; g.add(trunk);
    const capEnd = cyl(0.54, 0.54, 0.12, M.wood, 0, 0.58, len / 2, 13);
    capEnd.rotation.x = Math.PI / 2; g.add(capEnd);
    for (let i = 0; i < 4; i++) {
      const bz = -len / 2 + (i + 0.7) * len / 4.4;
      tube(x + Math.sin(ry) * bz, 0.85, z + Math.cos(ry) * bz,
        x + Math.sin(ry) * bz + Math.cos(ry) * (i % 2 ? 1.5 : -1.5),
        2.1, z + Math.cos(ry) * bz - Math.sin(ry) * (i % 2 ? 1.5 : -1.5),
        0.09, M.bark, 7);
      g.add(ell(sphere(0.55, M.moss, (i % 2 ? 0.3 : -0.3), 1.05, bz, 10, 8), 1.1, 0.5, 1.3));
    }
    colChain(x, z, ry, len - 1.6, 0.85, 1.25, 4);
  }
  fallenLog(-14, 2, 0.7, 7.5); fallenLog(14, 26, -0.5, 8);
  fallenLog(-28, -36, 1.1, 7); fallenLog(28, 52, 0.3, 8.5);
  fallenLog(-36, 12, -0.8, 7.5); fallenLog(38, -8, 0.9, 8);
  fallenLog(-62, 52, 0.5, 9); fallenLog(64, -20, -0.6, 8.5);

  function rockCluster(x, z) {
    for (let i = 0; i < 5; i++) {
      const s = 0.55 + rnd() * 0.9;
      const rock = ell(sphere(s, M.rock, x + (rnd() - 0.5) * 2.6, s * 0.42,
        z + (rnd() - 0.5) * 2.6, 11, 8), 1.15, 0.7, 0.95);
      rock.rotation.y = rnd() * 3; st.add(rock);
      if (i < 2) st.add(ell(sphere(s * 0.72, M.moss, x + (rnd() - 0.5) * 2.2,
        s * 0.82, z + (rnd() - 0.5) * 2.2, 10, 7), 1.25, 0.48, 1));
    }
    colCirc(x, z, 1.75, 1.6);
  }
  rockCluster(-19, 48); rockCluster(20, 58); rockCluster(-33, 34);
  rockCluster(34, 44); rockCluster(-33, -44); rockCluster(42, -46);
  rockCluster(-46, 16); rockCluster(48, 26); rockCluster(-58, -44);
  rockCluster(66, 56);

  function brokenBoat(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; g.rotation.z = 0.13; st.add(g);
    const hull = ell(sphere(1.55, M.woodWet, 0, 0.62, 0, 18, 12), 0.92, 0.52, 2.15);
    g.add(hull);
    const inner = ell(sphere(1.38, M.dark, 0, 0.92, 0, 16, 10), 0.85, 0.42, 2.0);
    inner.castShadow = false; g.add(inner);
    const rim = torus(1.5, 0.11, M.wood, 0, 1.08, 0);
    rim.rotation.x = Math.PI / 2; rim.scale.set(0.92, 2.1, 1); g.add(rim);
    for (const sz of [-1.7, 0, 1.7]) g.add(rbox(2.15, 0.12, 0.55, 0.04, M.wood, 0, 0.98, sz));
    const mast = cyl(0.06, 0.09, 3.6, M.bark, 0.3, 2.4, 0.6, 8);
    mast.rotation.z = 0.24; g.add(mast);
    g.add(ell(sphere(0.5, M.moss, -0.7, 1.0, -2.2, 10, 8), 1.1, 0.55, 1.4));
    colChain(x, z, ry, 4.6, 1.35, 1.35, 4);
  }
  brokenBoat(-24, 52, 0.6); brokenBoat(27, 19, -0.7);
  brokenBoat(-29, -21, 1.0); brokenBoat(30, -48, -0.4);
  brokenBoat(-58, 18, 0.2); brokenBoat(60, 42, -0.9);

  function reedShelter(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    for (const [px, pz] of [[-1.6, -1.4], [1.6, -1.4], [-1.6, 1.4], [1.6, 1.4]])
      g.add(cyl(0.13, 0.18, 2.7, M.barkWet, px, 1.35, pz, 9));
    g.add(bbox(3.9, 0.18, 3.4, M.woodWet, 0, 2.78, 0));
    const roof = mesh(new THREE.ConeGeometry(3.1, 1.8, 4), M.reedDry, 0, 3.75, 0);
    roof.rotation.y = Math.PI / 4; g.add(roof);
    g.add(bbox(3.5, 1.2, 0.24, M.reedDry, 0, 0.62, 1.52));
    g.add(bbox(3.5, 1.2, 0.24, M.reedDry, 0, 0.62, -1.52));
    g.add(bbox(0.24, 1.2, 2.9, M.reedDry, -1.74, 0.62, 0));
    for (let i = 0; i < 5; i++)
      g.add(ell(sphere(0.3, M.poison, (rnd() - 0.5) * 2.6, 0.2, (rnd() - 0.5) * 2.2, 9, 7),
        1, 0.6, 1));
    colBox(x, z, 2.05, 1.8, 3.3);
  }
  reedShelter(-36, 52, 0.4); reedShelter(38, 54, -0.5);
  reedShelter(-40, -14, 0.9); reedShelter(40, 6, -0.7);

  function barrelCluster(x, z) { // poison drums, non-explosive
    const drumMat = std(0x4a6a34, 0.55, { metalness: 0.5, envMapIntensity: 0.45 });
    for (const [dx, dz, tip] of [[0, 0, 0], [0.85, 0.45, 0], [0.3, -0.8, 1]]) {
      const g = group(x + dx, 0, z + dz); st.add(g);
      g.add(lathe([[0.02, 0], [0.32, 0.02], [0.36, 0.25], [0.37, 0.55],
        [0.36, 0.82], [0.32, 0.95], [0.02, 0.97]], drumMat, 0, 0, 0, 16));
      g.add(cyl(0.375, 0.375, 0.14, M.poison, 0, 0.55, 0, 16));
      if (tip) { g.rotation.z = Math.PI / 2 - 0.12; g.position.y = 0.38; }
    }
    colCirc(x + 0.35, z - 0.1, 1.1, 1.05);
  }
  barrelCluster(-9, 42); barrelCluster(10, 36); barrelCluster(-10, 10);
  barrelCluster(11, -12); barrelCluster(-24, -42); barrelCluster(24, -40);
  barrelCluster(-54, 44); barrelCluster(56, -44);

  function crateStack(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(rbox(1.2, 1.2, 1.2, 0.05, M.wood, 0, 0.6, 0));
    g.add(rbox(0.95, 0.95, 0.95, 0.05, M.woodDark, 1.0, 0.48, 0.4));
    const top = rbox(0.88, 0.88, 0.88, 0.05, M.wood, -0.12, 1.66, -0.05);
    top.rotation.y = 0.4; g.add(top);
    g.add(ell(sphere(0.58, M.moss, 0.32, 1.32, 0.32, 10, 7), 1.25, 0.5, 1));
    colCirc(x, z, 1.38, 2.15);
  }
  crateStack(-18, 56, 0.4); crateStack(19, 50, -0.3);
  crateStack(-37, 20, 0.9); crateStack(37, 8, 0.2);
  crateStack(-40, -38, 1.1); crateStack(46, -42, -0.8);
  crateStack(-66, -14, 0.3); crateStack(68, 52, -0.5);

  function mudbags(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 5 - (row === 2 ? 1 : 0); i++) {
        const bag = ell(sphere(0.34, M.sandbag,
          -1.15 + i * 0.58 + row * 0.14, 0.24 + row * 0.4, (i % 2) * 0.08 - 0.04, 9, 7),
          1.05, 0.62, 0.78);
        bag.rotation.y = ((i * 37 + row * 11) % 10 - 5) * 0.05; g.add(bag);
      }
    g.add(ell(sphere(0.7, M.moss, 0.4, 1.22, 0, 10, 7), 1.5, 0.42, 0.8));
    colChain(x, z, ry + Math.PI / 2, 1.8, 0.72, 1.25, 3);
  }
  mudbags(7, 44, -0.4); mudbags(-9, 20, 0.3); mudbags(9, -2, -0.3);
  mudbags(-7, -20, 0.2); mudbags(14, -36, -0.15); mudbags(-16, -34, 0.5);
  mudbags(-34, 44, 0.8); mudbags(34, 36, -0.7);

  function eggCluster(x, z) { // translucent frog-egg masses at pool edges
    for (let i = 0; i < 7; i++) {
      const egg = sphere(0.24 + rnd() * 0.2, M.egg,
        x + (rnd() - 0.5) * 1.7, 0.24, z + (rnd() - 0.5) * 1.7, 9, 7);
      egg.castShadow = false; st.add(egg);
    }
    st.add(ell(sphere(0.55, M.moss, x, 0.16, z, 10, 7), 1.5, 0.4, 1.3));
    colCirc(x, z, 0.95, 0.65);
  }
  eggCluster(-18, 38); eggCluster(20, 40); eggCluster(-20, -10);
  eggCluster(22, -14); eggCluster(-36, -30); eggCluster(36, -24);
  eggCluster(-52, 50); eggCluster(54, 54);

  function boneRibs(x, z, ry) { // giant ribcage arcs half-sunk in the mud
    for (let i = 0; i < 5; i++) {
      const t = -2.4 + i * 1.2;
      const rib = torus(2.3 - Math.abs(i - 2) * 0.32, 0.13, M.bone,
        x + Math.sin(ry) * t, 0.25, z + Math.cos(ry) * t, Math.PI * 0.92);
      rib.rotation.y = ry + Math.PI / 2; rib.rotation.z = 0.12;
      st.add(rib);
    }
    const skull = ell(sphere(0.85, M.bone, x + Math.sin(ry) * 3.6, 0.55,
      z + Math.cos(ry) * 3.6, 13, 10), 0.9, 0.8, 1.25);
    skull.rotation.y = ry; st.add(skull);
    colChain(x, z, ry, 4.4, 1.15, 2.2, 4);
  }
  boneRibs(-30, 58, 0.5); boneRibs(32, 58, -0.4);
  boneRibs(-44, -48, 1.0); boneRibs(48, -48, -0.9);

  // ---------- swamp lanterns on crooked posts ----------------------------
  const lampLights = [];
  function lantern(x, z, ry, real) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const post = cyl(0.07, 0.12, 4.3, M.barkWet, 0, 2.15, 0, 9);
    post.rotation.z = 0.05; g.add(post);
    const arm = cyl(0.045, 0.045, 1.35, M.barkWet, 0.55, 4.22, 0, 8);
    arm.rotation.z = Math.PI / 2 - 0.2; g.add(arm);
    g.add(mesh(new THREE.ConeGeometry(0.46, 0.4, 8), M.reedDry, 1.18, 4.28, 0));
    g.add(flat(sphere(0.17, M.bulb, 1.18, 4.02, 0, 12, 9)));
    g.add(cyl(0.19, 0.23, 0.4, M.darkMetal, 1.18, 4.02, 0, 10));
    const glow = flat(mesh(new THREE.PlaneGeometry(1.5, 1.5), M.glowGreen, 1.18, 4.02, 0));
    glow.rotation.y = ry; glow.receiveShadow = false; g.add(glow);
    colCirc(x, z, 0.34, 4.3);
    if (real) {
      const pl = new THREE.PointLight(0xb8e88a, 11, 25, 1.9); // 沼泽绿灯,白天点缀
      pl.position.set(x + Math.cos(ry) * 1.18, 3.95, z - Math.sin(ry) * 1.18);
      root.add(pl); lampLights.push(pl);
    }
  }
  lantern(-7, 46, 0, false); lantern(8, 34, Math.PI, true);
  lantern(-9, 16, 0, false); lantern(9, 2, Math.PI, true);
  lantern(-8, -8, 0, true); lantern(7, -20, Math.PI, false);
  lantern(-34, 30, 0, false); lantern(34, 18, Math.PI, false);
  lantern(-34, -32, 0, false); lantern(34, -34, Math.PI, true);
  lantern(-70, 48, 0, false); lantern(72, 34, Math.PI, false);
  lantern(-70, -36, 0, false); lantern(72, -44, Math.PI, false);

  // ---------- perimeter: root fence + reed wall (no brick wall) ----------
  // Irregular fallen-log / root segments mark the bounds; dense dead
  // forest and mist close the view beyond them.
  function rootFence(x1, z1, x2, z2) {
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.floor(len / 7);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
      const ry = Math.atan2(x2 - x1, z2 - z1) + (rnd() - 0.5) * 0.24;
      const ly = 0.85 + rnd() * 0.5;
      tube(x - Math.sin(ry) * 3.3, ly, z - Math.cos(ry) * 3.3,
        x + Math.sin(ry) * 3.3, ly + (rnd() - 0.5) * 0.4, z + Math.cos(ry) * 3.3,
        0.4, M.barkWet, 10);
      st.add(ell(sphere(0.85, M.moss, x, 1.5, z, 9, 7), 1.5, 0.55, 1));
      if (i % 2 === 0) reedBed(x + (rnd() - 0.5) * 3, z + (rnd() - 0.5) * 3, 2.6, 12);
    }
  }
  rootFence(-84.5, -84.5, 84.5, -84.5);
  rootFence(-84.5, 84.5, -84.5, -84.5);
  rootFence(84.5, -84.5, 84.5, 84.5);
  rootFence(-84.5, 84.5, -14, 84.5); rootFence(16, 84.5, 84.5, 84.5);
  // south entrance: two leaning dead trees + hanging banner over the walkway
  deadTree(-7, 78, 1.35); deadTree(8, 79, 1.3);
  tube(-6.2, 7.6, 78, 7.2, 7.9, 79, 0.09, M.bark, 7);
  slogan('沼泽渔场', 0.5, 6.5, 78.4, 11, Math.PI, 'sign');
  slogan('打倒蛤蟆王', -38, 2.6, 84.1, 13, Math.PI, 'banner');
  slogan('人民万岁', 46, 2.6, 84.1, 13, Math.PI, 'wall');

  // ---------- backdrop: dead forest ring, moss hills, far ruins ----------
  for (let i = 0; i < 30; i++) {
    const a = i / 30 * Math.PI * 2 + rnd() * 0.16;
    const dd = 104 + rnd() * 30;
    deadTree(Math.cos(a) * dd, Math.sin(a) * dd, 1.6 + rnd() * 0.8, false);
  }
  for (const [x, z, r] of [[-95, -70, 34], [40, -118, 42], [102, -66, 32],
      [-112, 18, 38], [114, 30, 36], [-70, 112, 40], [62, 114, 38], [-20, -122, 36]]) {
    const hill = ell(sphere(r, M.moss, x, -r * 0.78, z, 16, 10), 1.25, 0.3, 1);
    hill.castShadow = false; st.add(hill);
  }
  for (const [x, z, h, r] of [[-92, -84, 30, 8], [94, -88, 36, 9],
      [-104, 44, 26, 7.5], [106, 62, 30, 8.5]]) {
    st.add(cyl(r * 0.88, r, h, M.brickRuins, x, h / 2, z, 18));
    const cap = mesh(new THREE.ConeGeometry(r * 0.92, h * 0.22, 18, 1, true), M.rust,
      x + r * 0.24, h + h * 0.08, z);
    cap.rotation.z = 0.3; st.add(cap);
    for (let i = 0; i < 5; i++) {
      const a = rnd() * Math.PI * 2;
      const win = flat(mesh(new THREE.PlaneGeometry(1.7, 2.8), M.dark,
        x + Math.cos(a) * (r * 0.94), h * (0.35 + rnd() * 0.5), z + Math.sin(a) * (r * 0.94)));
      win.rotation.y = Math.atan2(Math.cos(a), Math.sin(a)); st.add(win);
    }
  }

  // ---------- low mist sheets + fireflies (潮湿迷雾感) --------------------
  for (const [x, z, r] of [[-22, 42, 9], [24, 44, 9], [-26, 16, 10], [27, 24, 9],
      [-24, -14, 10], [25, -6, 9], [0, -38, 13], [-48, 58, 10], [50, 60, 10],
      [-54, 24, 10], [56, 30, 10], [-52, -20, 11], [54, -34, 10],
      [-66, 6, 11], [68, -14, 11], [0, 20, 10], [-34, -36, 10], [34, -30, 10],
      [-58, -44, 10], [60, -50, 10], [0, 62, 10], [-40, 66, 10]]) {
    const sheet = disc(r, M.mist, x, 0.75 + rnd() * 0.7, z, 0.62 + rnd() * 0.25, 26);
    sheet.receiveShadow = false;
  }
  {
    const n = 160, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (rnd() - 0.5) * 156;
      pos[i * 3 + 1] = 0.5 + rnd() * 3.4;
      pos[i * 3 + 2] = (rnd() - 0.5) * 156;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xc8f09a,
      size: 0.15, transparent: true, opacity: 0.55, depthWrite: false }));
    pts.frustumCulled = false; pts.userData.noMerge = true; st.add(pts);
  }

  // ---------- pickups (separate groups, never merged) --------------------
  const ammoCrates = [
    buildAmmoCrate(8, 47, -0.5), buildAmmoCrate(-12, 30, 0.7),      // spawn / west bend
    buildAmmoCrate(14, 18, -0.8), buildAmmoCrate(-30, -24, 0.5),    // midfield
    buildAmmoCrate(30, -38, -0.4), buildAmmoCrate(-33, 36, 0.9),    // boss flank / west flank
  ];
  const explosives = [
    buildPoisonTank(-6, 38),          // ahead-left of spawn, by the walkway
    buildPoisonTank(24, 18),          // east midfield
    buildPoisonTank(-27, -12),        // west midfield
    buildPoisonTank(9, -27),          // boss-area approach
  ];
  ammoCrates.forEach(c => root.add(c));
  explosives.forEach(e => root.add(e));

  // ---------- deterministic scatter: moss, rocks, bubbles, planks --------
  const keepOut = [[0, 50, 6.5], [0, -38, 11.5],
    ...ammoCrates.map(c => [c.position.x, c.position.z, 3.2]),
    ...explosives.map(e => [e.position.x, e.position.z, 3.2])];
  const hitsCollider = (x, z, pad) => colliders.some(c => c.r !== undefined
    ? Math.hypot(x - c.x, z - c.z) < c.r + pad
    : Math.abs(x - c.x) < c.hw + pad && Math.abs(z - c.z) < c.hd + pad);
  const clearSpot = (x, z, pad) =>
    !keepOut.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr) &&
    !hitsCollider(x, z, pad);
  for (let i = 0, placed = 0; i < 140 && placed < 36; i++) { // extra puddles
    const x = (rnd() * 2 - 1) * 80, z = (rnd() * 2 - 1) * 80;
    if (colliders.some(c => c.hw !== undefined &&
        Math.abs(x - c.x) < c.hw && Math.abs(z - c.z) < c.hd)) continue;
    disc(0.9 + rnd() * 2.0, rnd() < 0.3 ? M.poisonPool : M.water,
      x, 0.05 + rnd() * 0.03, z, 0.62 + rnd() * 0.32, 22);
    placed++;
  }
  for (let i = 0, placed = 0; i < 460 && placed < 140; i++) {
    const x = (rnd() * 2 - 1) * 81, z = (rnd() * 2 - 1) * 81;
    if (!clearSpot(x, z, 0.35)) continue;
    const k = rnd();
    if (k < 0.34) { // moss mound
      const mound = ell(sphere(0.42 + rnd() * 0.6, rnd() < 0.5 ? M.moss : M.mossBright,
        x, 0.17, z, 9, 7), 1.3, 0.48, 1.05);
      mound.castShadow = false; st.add(mound);
    } else if (k < 0.56) { // rock
      const s = 0.15 + rnd() * 0.34;
      const rock = ell(sphere(s, M.rock, x, s * 0.42, z, 9, 7), 1.1, 0.62, 0.88);
      rock.rotation.y = rnd() * 3; rock.castShadow = false; st.add(rock);
    } else if (k < 0.74) { // poison bubble cluster
      const bub = sphere(0.14 + rnd() * 0.13, M.poison, x, 0.11, z, 8, 6);
      bub.castShadow = false; st.add(bub);
      const bub2 = sphere(0.09, M.poison, x + 0.3, 0.08, z + 0.16, 8, 6);
      bub2.castShadow = false; st.add(bub2);
    } else if (k < 0.88) { // reed tuft
      for (let b = 0; b < 5; b++) {
        const blade = mesh(new THREE.ConeGeometry(0.05, 0.8 + rnd() * 0.9, 5),
          rnd() < 0.6 ? M.reed : M.reedDry,
          x + (rnd() - 0.5) * 0.7, 0.55, z + (rnd() - 0.5) * 0.7);
        blade.rotation.set((rnd() - 0.5) * 0.4, 0, (rnd() - 0.5) * 0.4);
        blade.castShadow = false; st.add(blade);
      }
    } else { // sunken plank / driftwood
      const plank = rbox(1.2 + rnd() * 1.3, 0.08, 0.34, 0.03, M.woodWet, x, 0.08, z);
      plank.rotation.y = rnd() * Math.PI; plank.rotation.z = (rnd() - 0.5) * 0.16;
      plank.castShadow = false; st.add(plank);
    }
    placed++;
  }

  st.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  mergeByMaterial(st);
  return { group: root, explosives, ammoCrates, lampLights, colliders, bounds: 83.5 };
}
