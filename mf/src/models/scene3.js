// Stage 3 full map (176x176, same size as stages 1-2): swamp — water pools,
// reed beds, dead trees, mossy ruins, stilt huts, boardwalk avenue, poison
// mist kept restrained (fog in game.js). Player spawn z=50, boss z=-38 in a
// big swamp pool. Static geometry merged by material; ammo crates + poison
// tanks stay separate for gameplay. Midfield is themed and filled, center
// boardwalk stays readable from spawn.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT, pbr } from '../materials.js?v=20261215-1515';
import { sphere, capsule, cyl, lathe, ell, group, mesh, mergeByMaterial } from './helpers.js?v=20261215-1515';
import { buildAmmoCrate } from './scene1.js?v=20261215-1515';
import { distinctLayout } from './layouts.js?v=20261215-1515';

const rbox = (w, h, d, r, mat, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d,
  (Math.min(w, h, d) < 0.4 || Math.max(w, h, d) > 20) ? 1 : 2, r), mat, x, y, z);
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
  const st = group(); root.add(st);
  const colliders = [];
  const rnd = mulberry32(20261216);
  const M = {
    ground: pbr('ground', { rx: 22, ry: 22, bump: 1.0, env: 0.22, color: 0x5c7a48 }),
    apron: pbr('ground', { rx: 40, ry: 40, bump: 0.6, env: 0.16, color: 0x4c5540 }),
    mud: pbr('ground', { rx: 14, ry: 14, bump: 0.9, env: 0.25, color: 0x4a663c }),
    brick: pbr('brick', { rx: 8, ry: 2.4, bump: 1.2, color: 0x86966e }),
    brickBig: pbr('brick', { rx: 16, ry: 3.2, bump: 1.0, color: 0x8f9782 }),
    brickWall: pbr('brick', { rx: 28, ry: 1.6, bump: 0.9, color: 0x828a74 }),
    conc: MAT.concrete,
    rust: MAT.rustMetal,
    wood: MAT.wood,
    woodDark: pbr('wood', { rx: 2, ry: 2, bump: 0.8, color: 0x7a6a54 }),
    glass: MAT.glassDark,
    darkMetal: MAT.darkMetal,
    sandbag: MAT.sandbag,
    bulb: new THREE.MeshStandardMaterial({ color: 0xd8f0b8, emissive: 0x8ac83a, emissiveIntensity: 0.9 }),
    water: new THREE.MeshStandardMaterial({ color: 0x3d5a44, roughness: 0.32, metalness: 0.0,
      transparent: true, opacity: 0.88, envMapIntensity: 0.35 }), // 水洼反光克制
    waterDeep: new THREE.MeshStandardMaterial({ color: 0x2c4634, roughness: 0.28, metalness: 0.0,
      transparent: true, opacity: 0.92, envMapIntensity: 0.38 }),
    reed: new THREE.MeshStandardMaterial({ color: 0x5f7038, roughness: 0.92, envMapIntensity: 0.15 }),
    reedDry: new THREE.MeshStandardMaterial({ color: 0x9a945e, roughness: 0.95, envMapIntensity: 0.12 }),
    cattail: new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.9, envMapIntensity: 0.15 }),
    lily: new THREE.MeshStandardMaterial({ color: 0x4a7038, roughness: 0.6, envMapIntensity: 0.3 }),
    bark: pbr('wood', { rx: 1.5, ry: 3, bump: 1.1, color: 0x6a5c4c }),
    moss: new THREE.MeshStandardMaterial({ color: 0x4f6a36, roughness: 0.98, envMapIntensity: 0.12 }),
    rock: new THREE.MeshStandardMaterial({ color: 0x6a7264, roughness: 0.95, envMapIntensity: 0.2 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x10140c, roughness: 1 }),
    glow: new THREE.MeshBasicMaterial({ color: 0xa8e04a, transparent: true,
      opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }),
    lineY: new THREE.MeshBasicMaterial({ color: 0xd8a83a, transparent: true,
      opacity: 0.35, depthWrite: false }),
    arenaRing: new THREE.MeshBasicMaterial({ color: 0x6a9a3a, transparent: true,
      opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
    poison: new THREE.MeshStandardMaterial({ color: 0x7ab83a, roughness: 0.3,
      emissive: 0x3d6606, emissiveIntensity: 0.55, envMapIntensity: 0.4 }),
  };
  const flat = m => { m.castShadow = false; return m; };

  // 文革标语（场景美术，中英模式保留中文）
  function slogan(text, x, y, z, w, ry, style) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192;
    const c = cv.getContext('2d');
    const red = style === 'banner', rusty = style === 'sign';
    c.fillStyle = red ? '#a81e12' : rusty ? '#4c5a3c' : '#d8cdb4'; c.fillRect(0, 0, 1024, 192);
    let seed = text.length * 7919 + Math.round(x * 13 + z * 7);
    const rnd2 = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 340; i++) { // moss / water stains
      c.fillStyle = `rgba(${rusty ? '30,40,22' : red ? '60,18,10' : '90,110,66'},${0.05 + rnd2() * 0.18})`;
      c.fillRect(rnd2() * 1024, rnd2() * 192, 8 + rnd2() * 100, 3 + rnd2() * 26);
    }
    for (let i = 0; i < 34; i++) {
      c.fillStyle = `rgba(36,48,28,${0.06 + rnd2() * 0.14})`;
      const sx = rnd2() * 1024; c.fillRect(sx, 0, 2 + rnd2() * 6, 60 + rnd2() * 132);
    }
    if (red || rusty) { c.strokeStyle = rusty ? 'rgba(232,240,200,.55)' : 'rgba(255,230,190,.75)';
      c.lineWidth = 5; c.strokeRect(12, 12, 1000, 168); }
    c.fillStyle = red ? '#f6ecd8' : rusty ? '#e8f0c8' : '#b02318';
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
    m.rotation.y = ry; m.castShadow = false; m.receiveShadow = true;
    st.add(m); return m;
  }

  // ground 176x176 + apron + mud avenues + boardwalk + boss pool arena
  const ground = flat(mesh(new THREE.PlaneGeometry(176, 176), M.ground, 0, 0, 0));
  ground.rotation.x = -Math.PI / 2; st.add(ground);
  const apron = flat(mesh(new THREE.CircleGeometry(175, 48), M.apron, 0, -0.04, 0));
  apron.rotation.x = -Math.PI / 2; st.add(apron);
  st.add(flat(rbox(16, 0.04, 144, 0.02, M.mud, 0, 0.01, 14)));
  for (const z of [10, -24]) st.add(flat(rbox(124, 0.03, 13, 0.02, M.mud, 0, 0.008, z)));
  // wooden boardwalk down the center (spawn -> boss), planks across
  for (let z = 58; z > -30; z -= 1.55) {
    const plank = rbox(5.6, 0.14, 1.35, 0.04, M.wood, (rnd() - 0.5) * 0.14, 0.12, z);
    plank.rotation.y = (rnd() - 0.5) * 0.03; st.add(plank);
  }
  for (const s of [-1, 1]) st.add(rbox(0.32, 0.2, 90, 0.05, M.wood, 2.95 * s, 0.1, 14));
  // boss arena: mud disc + big swamp pool the Toad King leaps from
  const arena = flat(mesh(new THREE.CircleGeometry(17, 44), M.mud, 0, 0.028, -38));
  arena.rotation.x = -Math.PI / 2; st.add(arena);
  const ar = flat(mesh(new THREE.RingGeometry(16.4, 17, 56), M.arenaRing, 0, 0.04, -38));
  ar.rotation.x = -Math.PI / 2; ar.receiveShadow = false; st.add(ar);
  const pool = flat(mesh(new THREE.CircleGeometry(7.5, 40), M.waterDeep, 0, 0.055, -38));
  pool.rotation.x = -Math.PI / 2; pool.scale.y = 0.82; st.add(pool);
  const poolRim = torus(7.5, 0.32, M.moss, 0, 0.1, -38);
  poolRim.rotation.x = Math.PI / 2; poolRim.scale.set(1, 0.82, 0.5); st.add(poolRim);
  for (let i = 0; i < 12; i++) { // lily pads + poison bubbles in boss pool
    const a = rnd() * Math.PI * 2, d = 2.5 + rnd() * 4.4;
    const pad = flat(mesh(new THREE.CircleGeometry(0.5 + rnd() * 0.55, 14), M.lily,
      Math.cos(a) * d, 0.09, -38 + Math.sin(a) * d * 0.82));
    pad.rotation.x = -Math.PI / 2; st.add(pad);
    if (i % 3 === 0) st.add(sphere(0.14, M.poison, Math.cos(a) * d * 0.7, 0.12,
      -38 + Math.sin(a) * d * 0.6, 9, 7));
  }
  const sr = flat(mesh(new THREE.RingGeometry(1.7, 2.0, 40), M.lineY, 0, 0.22, 50));
  sr.rotation.x = -Math.PI / 2; sr.receiveShadow = false; st.add(sr);

  // water pools scattered (wetland), kept off boardwalk center
  function waterPool(x, z, r, deep) {
    const p = flat(mesh(new THREE.CircleGeometry(r, 30), deep ? M.waterDeep : M.water, x, 0.035, z));
    p.rotation.x = -Math.PI / 2; p.scale.y = 0.68 + rnd() * 0.25; p.rotation.z = rnd() * 3;
    st.add(p);
    const rim = torus(r, 0.22, M.moss, x, 0.06, z);
    rim.rotation.x = Math.PI / 2; rim.scale.set(1, p.scale.y, 0.45); st.add(rim);
    for (let i = 0; i < Math.floor(r); i++) {
      const a = rnd() * Math.PI * 2, d = rnd() * r * 0.75;
      const pad = flat(mesh(new THREE.CircleGeometry(0.35 + rnd() * 0.45, 12), M.lily,
        x + Math.cos(a) * d, 0.06, z + Math.sin(a) * d * 0.75));
      pad.rotation.x = -Math.PI / 2; st.add(pad);
    }
  }
  waterPool(-24, 34, 7, true); waterPool(26, 22, 6.5, false);
  waterPool(-30, -2, 8, true); waterPool(32, -14, 7, false);
  waterPool(-20, -30, 6, false); waterPool(22, -36, 6.5, true);
  waterPool(-46, 52, 8, false); waterPool(48, 48, 7.5, true);
  waterPool(-52, -38, 8.5, true); waterPool(54, -44, 8, false);
  waterPool(-14, 62, 5.5, false); waterPool(16, 64, 6, true);
  waterPool(-64, 8, 9, false); waterPool(66, 2, 9, true);

  // reed beds: clustered blades + cattails (merged, cheap)
  function reedBed(x, z, r, n) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r;
      const rx = x + Math.cos(a) * d, rz = z + Math.sin(a) * d;
      const h = 1.7 + rnd() * 1.7;
      const blade = mesh(new THREE.ConeGeometry(0.055, h, 5),
        rnd() < 0.6 ? M.reed : M.reedDry, rx, h / 2, rz);
      blade.rotation.set((rnd() - 0.5) * 0.24, 0, (rnd() - 0.5) * 0.24);
      blade.castShadow = false; st.add(blade);
      if (rnd() < 0.16) { // cattail head
        const ct = capsule(0.09, 0.34, M.cattail, rx, h + 0.12, rz);
        ct.castShadow = false; st.add(ct);
      }
    }
  }
  const reedSpots = [[-11, 42], [12, 36], [-15, 20], [16, 8], [-13, -6], [14, -18],
    [-12, -28], [13, -32], [-24, 34], [26, 22], [-30, -2], [32, -14], [-20, -30],
    [22, -36], [-38, 44], [40, 38], [-44, -20], [46, -28], [-8, 58], [9, 56],
    [-56, 24], [58, 18], [-60, -52], [62, -56], [-34, 62], [36, 60]];
  for (const [x, z] of reedSpots) reedBed(x, z, 3.4, 42);

  // dead trees: gnarled trunk + bare branches + moss, some with hanging moss
  function deadTree(x, z, s, ry) {
    const t = group(x, 0, z); t.rotation.y = ry; st.add(t);
    const trunk = cyl(0.34 * s, 0.62 * s, 6.4 * s, M.bark, 0, 3.2 * s, 0, 12);
    trunk.rotation.z = (rnd() - 0.5) * 0.14; t.add(trunk);
    t.add(ell(sphere(0.85 * s, M.moss, 0, 0.35, 0, 12, 9), 1.25, 0.5, 1.25));
    for (let i = 0; i < 5; i++) { // roots
      const a = i / 5 * Math.PI * 2 + rnd();
      const rootM = cyl(0.09 * s, 0.2 * s, 1.7 * s, M.bark,
        Math.cos(a) * 0.75 * s, 0.32, Math.sin(a) * 0.75 * s, 8);
      rootM.rotation.set(Math.sin(a) * 1.05, 0, -Math.cos(a) * 1.05); t.add(rootM);
    }
    const branch = (bx, by, bz, len, tilt, yaw) => {
      const b = cyl(0.05 * s, 0.16 * s, len, M.bark, bx, by, bz, 9);
      b.rotation.set(Math.sin(yaw) * tilt, 0, -Math.cos(yaw) * tilt);
      b.position.x += Math.cos(yaw) * Math.sin(tilt) * len * 0.42;
      b.position.z += Math.sin(yaw) * Math.sin(tilt) * len * 0.42;
      b.position.y += Math.cos(tilt) * len * 0.42;
      t.add(b);
      const tip = cyl(0.02 * s, 0.06 * s, len * 0.55, M.bark, 0, 0, 0, 7);
      tip.rotation.set(Math.sin(yaw + 0.7) * (tilt + 0.5), 0, -Math.cos(yaw + 0.7) * (tilt + 0.5));
      tip.position.set(b.position.x + Math.cos(yaw) * Math.sin(tilt) * len * 0.5,
        b.position.y + Math.cos(tilt) * len * 0.5,
        b.position.z + Math.sin(yaw) * Math.sin(tilt) * len * 0.5);
      t.add(tip);
      if (rnd() < 0.7) { // hanging moss strands
        const moss = ell(cyl(0.1 * s, 0.02, 1.3 * s, M.moss, b.position.x, b.position.y - 0.5, b.position.z, 7),
          1.4, 1, 0.5);
        moss.castShadow = false; t.add(moss);
      }
    };
    for (let i = 0; i < 6; i++)
      branch(0, (3.6 + rnd() * 2.2) * s, 0, (2.2 + rnd() * 1.8) * s,
        0.65 + rnd() * 0.55, rnd() * Math.PI * 2);
    colliders.push({ x, z, r: 0.85 * s, h: 7 * s });
  }
  deadTree(-18, 30, 1.15, 0.4); deadTree(19, 26, 1.0, 2.1);
  deadTree(-22, 2, 1.25, 1.2); deadTree(23, -8, 1.1, 0.7);
  deadTree(-17, -20, 1.05, 2.8); deadTree(18, -26, 1.2, 1.7);
  deadTree(-34, 48, 1.3, 0.2); deadTree(36, 44, 1.15, 2.4);
  deadTree(-40, -34, 1.25, 1.0); deadTree(42, -38, 1.1, 0.5);
  deadTree(-52, 16, 1.35, 1.9); deadTree(54, 12, 1.3, 2.6);
  deadTree(-28, -48, 1.2, 0.9); deadTree(30, -50, 1.25, 2.2);
  deadTree(-64, -24, 1.4, 1.4); deadTree(66, -20, 1.35, 0.3);
  deadTree(-46, 66, 1.3, 2.9); deadTree(48, 68, 1.25, 1.1);

  // mossy ruin buildings / stilt huts
  function building(x, z, w, d, h, ry, mat, roofKind, stilts) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    const baseY = stilts ? 1.6 : 0;
    if (stilts) for (const [px, pz] of [[-w/2+0.6, -d/2+0.6], [w/2-0.6, -d/2+0.6],
        [-w/2+0.6, d/2-0.6], [w/2-0.6, d/2-0.6], [0, -d/2+0.6], [0, d/2-0.6]])
      b.add(cyl(0.22, 0.28, 1.8, M.bark, px, 0.9, pz, 10));
    b.add(rbox(w, h, d, 0.1, mat, 0, baseY + h / 2, 0));
    b.add(rbox(w + 0.35, 0.9, d + 0.35, 0.08, M.conc, 0, baseY + 0.45, 0));
    b.add(rbox(w + 0.45, 0.38, d + 0.45, 0.08, M.conc, 0, baseY + h - 0.05, 0));
    // moss patches on walls/roof edge
    for (let i = 0; i < 5; i++)
      b.add(ell(sphere(0.7 + rnd() * 0.7, M.moss, (rnd() - 0.5) * w * 0.85,
        baseY + 0.5 + rnd() * h * 0.7, d / 2 + 0.06, 10, 8), 1.3, 0.8, 0.25));
    if (roofKind === 'vault') {
      const roof = cyl(d / 2 + 0.35, d / 2 + 0.35, w + 0.7, M.rust, 0, baseY + h, 0, 20);
      roof.rotation.z = Math.PI / 2; roof.scale.set(0.34, 1, 1); b.add(roof);
    } else if (roofKind === 'thatch') {
      const roof = mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2 + 0.8, h * 0.55, 4), M.reedDry,
        0, baseY + h + h * 0.27, 0);
      roof.rotation.y = Math.PI / 4; roof.scale.set(w / Math.hypot(w, d) * 1.42, 1,
        d / Math.hypot(w, d) * 1.42); b.add(roof);
    } else {
      for (const s of [-1, 1]) {
        const slab = rbox(w + 0.9, 0.18, d / 2 + 1.0, 0.08, M.rust, 0, baseY + h + d * 0.115, (d / 4) * s);
        slab.rotation.x = 0.42 * s; b.add(slab);
      }
      const ridge = cyl(0.2, 0.2, w + 0.9, M.rust, 0, baseY + h + d * 0.23 + 0.08, 0, 12);
      ridge.rotation.z = Math.PI / 2; b.add(ridge);
    }
    const nWin = Math.max(2, Math.floor(w / 4.2));
    for (let i = 0; i < nWin; i++) {
      const wx = -w / 2 + (i + 0.5) * (w / nWin);
      if (Math.abs(wx - w * 0.3) < 1.6) continue;
      b.add(flat(rbox(1.3, 2.0, 0.14, 0.45, M.glass, wx, baseY + h * 0.62, d / 2 + 0.05)));
      b.add(torus(0.68, 0.1, M.conc, wx, baseY + h * 0.62 + 0.95, d / 2 + 0.07, Math.PI));
      b.add(rbox(0.07, 1.9, 0.06, 0.02, M.rust, wx, baseY + h * 0.62, d / 2 + 0.13));
    }
    b.add(rbox(1.9, 3.1, 0.16, 0.6, M.wood, w * 0.3, baseY + 1.55, d / 2 + 0.06));
    const side = Math.abs(Math.sin(ry)) > 0.5;
    colliders.push({ x, z, hw: (side ? d : w) / 2 + 0.2, hd: (side ? w : d) / 2 + 0.2, h: baseY + h + 2 });
    return b;
  }

  // ruined pumping station, north end (facade z=-58) + broken water tower
  const hall = group(0, 0, -64); st.add(hall);
  hall.add(rbox(52, 11, 12, 0.12, M.brickBig, 0, 5.5, 0));
  hall.add(rbox(52.5, 1.0, 12.5, 0.08, M.conc, 0, 0.5, 0));
  hall.add(rbox(52.6, 0.5, 12.6, 0.1, M.conc, 0, 10.9, 0));
  for (let i = 0; i < 9; i++)
    hall.add(ell(sphere(1 + rnd() * 1.2, M.moss, (rnd() - 0.5) * 48, 1 + rnd() * 8, 6.1, 11, 8),
      1.4, 0.85, 0.25));
  for (const s of [-1, 1]) {
    const slab = rbox(53.5, 0.2, 7.6, 0.09, M.rust, 0, 12.35, 3.1 * s);
    slab.rotation.x = 0.42 * s; hall.add(slab);
    hall.add(cyl(3.0, 3.3, 14, M.brick, 25.5 * s, 7, 5.2, 20));
    hall.add(mesh(new THREE.ConeGeometry(3.6, 2.6, 20), M.rust, 25.5 * s, 15.2, 5.2));
    for (const wx of [6.5, 10, 13.5, 17, 20.5]) {
      hall.add(flat(rbox(1.6, 3.0, 0.15, 0.55, M.glass, wx * s, 6.8, 6.05)));
      hall.add(torus(0.85, 0.13, M.conc, wx * s, 8.25, 6.08, Math.PI));
    }
    // giant frog statue flanking the door (theme marker)
    const frog = group(9.5 * s, 0, 7.6); hall.add(frog);
    frog.add(rbox(3.2, 1.1, 3.2, 0.1, M.conc, 0, 0.55, 0));
    frog.add(ell(sphere(1.45, M.moss, 0, 2.1, 0, 18, 13), 1.1, 0.95, 1));
    frog.add(ell(sphere(0.95, M.moss, 0, 3.35, 0.35, 16, 12), 1.15, 0.8, 0.95));
    for (const e of [-1, 1]) {
      frog.add(sphere(0.34, M.moss, 0.5 * e, 4.05, 0.6, 12, 9));
      const eye = sphere(0.17, M.poison, 0.5 * e, 4.1, 0.88, 11, 8);
      eye.castShadow = false; frog.add(eye);
      frog.add(ell(sphere(0.62, M.moss, 1.35 * e, 1.55, 0.7, 13, 10), 0.8, 1.1, 1.3));
    }
    colliders.push({ x: 9.5 * s, z: -56.4, r: 2.0, h: 4.4 });
  }
  const hRidge = cyl(0.26, 0.26, 53.5, M.rust, 0, 13.85, 0, 12);
  hRidge.rotation.z = Math.PI / 2; hall.add(hRidge);
  hall.add(flat(mesh(new THREE.PlaneGeometry(7, 6.6), M.dark, 0, 3.3, 6.04)));
  hall.add(torus(3.55, 0.38, M.conc, 0, 6.55, 6.1, Math.PI));
  const hGlow = flat(mesh(new THREE.PlaneGeometry(6.4, 6.0), M.glow, 0, 3.1, 6.12));
  hGlow.receiveShadow = false; hall.add(hGlow);
  for (const s of [-1, 1]) hall.add(rbox(0.5, 6.6, 0.5, 0.12, M.conc, 3.75 * s, 3.3, 6.1));
  colliders.push({ x: 0, z: -64, hw: 26.4, hd: 6.4, h: 13 });
  slogan('沼泽排灌站', 0, 12.6, -57.75, 26, 0, 'sign');
  slogan('打倒蛤蟆王', -14, 9.85, -57.8, 17, 0, 'banner');
  slogan('人民万岁', 14, 9.85, -57.8, 17, 0, 'banner');

  building(-50, -54, 26, 16, 8.5, 0, M.brickBig, 'gable');
  building(50, -54, 26, 16, 8.5, 0, M.brickBig, 'vault');
  building(-64, -4, 38, 18, 9, Math.PI / 2, M.brickBig, 'vault');
  building(64, 10, 34, 18, 8.5, -Math.PI / 2, M.brickBig, 'gable');
  building(-58, 40, 24, 18, 6, Math.PI / 2, M.woodDark, 'thatch', true);
  building(58, 40, 24, 18, 6, -Math.PI / 2, M.woodDark, 'thatch', true);
  building(-45, 18, 13, 10, 4.6, Math.PI / 2, M.woodDark, 'thatch', true);
  building(47, -2, 13, 10, 4.6, -Math.PI / 2, M.woodDark, 'thatch', true);
  building(-47, -30, 14, 10, 5.5, Math.PI / 2, M.brick, 'vault');
  building(47, -30, 14, 10, 5.5, -Math.PI / 2, M.brick, 'gable');
  building(-42, 68, 16, 10, 5, Math.PI, M.brick, 'gable');
  building(42, 68, 16, 10, 5, Math.PI, M.brick, 'vault');
  slogan('抓革命促生产', -50, 6.6, -45.85, 20, 0, 'wall');
  slogan('打倒一切牛鬼蛇神', 50, 6.6, -45.85, 20, 0, 'banner');
  slogan('为人民服务', -54.85, 7.0, -4, 18, Math.PI / 2, 'banner');
  slogan('自力更生艰苦奋斗', 54.85, 6.6, 10, 20, -Math.PI / 2, 'wall');
  slogan('星星之火可以燎原', -48.85, 6.4, 40, 18, Math.PI / 2, 'wall');
  slogan('革命无罪造反有理', 48.85, 6.4, 40, 18, -Math.PI / 2, 'wall');
  slogan('沼泽渔场', -39.85, 5.2, 18, 11, Math.PI / 2, 'sign');
  slogan('排灌机房', 41.85, 5.2, -2, 11, -Math.PI / 2, 'sign');
  slogan('革命到底', -41.85, 4.2, -30, 11, Math.PI / 2, 'wall');
  slogan('打倒暴君', 41.85, 4.2, -30, 11, -Math.PI / 2, 'banner');

  // broken water towers + mossy silos at edges
  function waterTower(x, z, h) {
    const t = group(x, 0, z); st.add(t);
    for (const [px, pz] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) {
      const leg = cyl(0.18, 0.24, h, M.rust, px * 0.82, h / 2, pz * 0.82, 10);
      leg.rotation.set(pz * 0.028, 0, -px * 0.028); t.add(leg);
    }
    t.add(cyl(3.4, 3.7, 4.6, M.rust, 0, h + 2.3, 0, 20));
    t.add(mesh(new THREE.ConeGeometry(3.9, 2.0, 20), M.rust, 0, h + 5.6, 0));
    const rib = torus(3.55, 0.09, M.darkMetal, 0, h + 2.3, 0);
    rib.rotation.x = Math.PI / 2; t.add(rib);
    t.add(ell(sphere(1.6, M.moss, 1.8, h + 0.6, 2.4, 12, 9), 1.3, 0.7, 0.8));
    colliders.push({ x, z, r: 3.4, h: h + 6 });
  }
  waterTower(-76, -66, 13); waterTower(76, -66, 12);
  waterTower(-77, 73, 11); waterTower(77, 73, 12);
  function silo(x, z, r, h) {
    st.add(cyl(r, r + 0.25, h, M.rust, x, h / 2, z, 20));
    st.add(mesh(new THREE.ConeGeometry(r + 0.35, r * 0.85, 20), M.moss, x, h + r * 0.42, z));
    for (const f of [0.25, 0.5, 0.75]) {
      const rib = torus(r + 0.06, 0.08, M.darkMetal, x, h * f, z);
      rib.rotation.x = Math.PI / 2; st.add(rib);
    }
    st.add(ell(sphere(r * 0.7, M.moss, r * 0.5, h * 0.3, z + r * 0.6, 11, 8), 1, 1.4, 0.5));
    colliders.push({ x, z, r: r + 0.3, h: h + r });
  }
  silo(-67, -73, 3.6, 16); silo(67, -73, 3.6, 15);
  silo(-52, 62, 3.2, 14); silo(52, -62, 3.2, 14);

  // perimeter mossy wall + south gate
  function wallRun(x, z, len, ry) {
    const w = group(x, 0, z); w.rotation.y = ry; st.add(w);
    w.add(rbox(len, 4.6, 1.2, 0.08, M.brickWall, 0, 2.3, 0));
    w.add(rbox(len, 0.42, 1.55, 0.1, M.conc, 0, 4.8, 0));
    const n = Math.floor(len / 16);
    for (let i = 0; i <= n; i++) {
      const px = -len / 2 + i * (len / n);
      w.add(rbox(1.7, 5.5, 1.7, 0.1, M.brick, px, 2.75, 0));
      w.add(ell(sphere(0.95, M.moss, px, 5.6, 0, 14, 10), 1, 0.55, 1));
      if (i % 2 === 0) w.add(flat(sphere(0.17, M.bulb, px, 4.55, 0.95, 12, 9)));
    }
  }
  wallRun(0, -86, 173, 0); wallRun(-86, 0, 173, Math.PI / 2);
  wallRun(86, 0, 173, Math.PI / 2);
  wallRun(-45.5, 86, 81, 0); wallRun(45.5, 86, 81, 0);
  for (const s of [-1, 1]) {
    st.add(rbox(2.0, 6.8, 2.0, 0.12, M.brick, 5.6 * s, 3.4, 86));
    st.add(mesh(new THREE.ConeGeometry(1.7, 1.4, 4), M.reedDry, 5.6 * s, 7.5, 86));
    st.add(flat(sphere(0.22, M.bulb, 5.6 * s, 5.9, 84.9, 12, 9)));
    st.add(rbox(4.9, 4.4, 0.28, 0.08, M.wood, 2.55 * s, 2.2, 86));
    st.add(rbox(4.9, 0.3, 0.34, 0.06, M.darkMetal, 2.55 * s, 3.6, 86));
  }
  st.add(torus(5.6, 0.34, M.conc, 0, 6.2, 86, Math.PI));
  slogan('沼泽排灌站', 0, 7.6, 85.3, 13, Math.PI, 'sign');

  // distant swamp backdrop: dead forest + low hills beyond walls
  function backdrop(x, z, w, d, h, ry) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    b.add(rbox(w, h, d, 0.15, M.brickBig, 0, h / 2, 0));
    const roof = cyl(d / 2 + 0.4, d / 2 + 0.4, w + 0.8, M.rust, 0, h, 0, 16);
    roof.rotation.z = Math.PI / 2; roof.scale.set(0.3, 1, 1); b.add(roof);
    b.add(ell(sphere(w * 0.42, M.moss, -w * 0.2, h * 0.4, d * 0.4, 14, 10), 1.4, 0.7, 0.6));
    for (let i = 0; i < Math.floor(w / 6); i++)
      b.add(flat(rbox(1.6, 2.4, 0.15, 0.5, M.glass, -w / 2 + 3.5 + i * 6, h * 0.6, d / 2 + 0.05)));
  }
  backdrop(-62, -112, 44, 20, 15, 0); backdrop(58, -114, 48, 20, 13, 0);
  backdrop(-112, -48, 42, 20, 14, Math.PI / 2); backdrop(-110, 42, 38, 18, 12, Math.PI / 2);
  backdrop(112, -30, 44, 20, 14, -Math.PI / 2); backdrop(110, 52, 38, 18, 12, -Math.PI / 2);
  backdrop(-58, 112, 44, 20, 13, Math.PI); backdrop(62, 112, 40, 18, 15, Math.PI);
  for (let i = 0; i < 26; i++) { // dead tree silhouettes outside walls
    const a = i / 26 * Math.PI * 2 + rnd() * 0.2;
    const d = 102 + rnd() * 26;
    deadTree(Math.cos(a) * d, Math.sin(a) * d, 1.5 + rnd() * 0.7, rnd() * 3);
    colliders.pop(); // outside play area
  }

  // ---------- midfield themed cover: reed huts, stumps, poison barrels, rocks
  function reedHut(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    for (const [px, pz] of [[-1.5, -1.3], [1.5, -1.3], [-1.5, 1.3], [1.5, 1.3]])
      g.add(cyl(0.14, 0.18, 2.6, M.bark, px, 1.3, pz, 9));
    g.add(rbox(3.6, 0.18, 3.1, 0.05, M.woodDark, 0, 2.65, 0));
    const roof = mesh(new THREE.ConeGeometry(2.9, 1.7, 4), M.reedDry, 0, 3.6, 0);
    roof.rotation.y = Math.PI / 4; g.add(roof);
    g.add(rbox(3.2, 1.15, 0.24, 0.08, M.reedDry, 0, 0.6, 1.42));
    g.add(rbox(3.2, 1.15, 0.24, 0.08, M.reedDry, 0, 0.6, -1.42));
    g.add(rbox(0.24, 1.15, 2.7, 0.08, M.reedDry, -1.62, 0.6, 0));
    for (let i = 0; i < 6; i++)
      g.add(ell(sphere(0.3, M.poison, (rnd() - 0.5) * 2.4, 0.18, (rnd() - 0.5) * 2, 9, 7), 1, 0.6, 1));
    colliders.push({ x, z, hw: 1.95, hd: 1.65, h: 3.2 });
  }
  reedHut(-14, 34, 0.4); reedHut(15, 28, -0.5); reedHut(-18, 6, 0.9);
  reedHut(19, -12, -0.7); reedHut(-16, -22, 0.3); reedHut(17, -32, -0.3);
  reedHut(-30, 50, 1.1); reedHut(31, 46, -0.9);

  function stump(x, z, r, h) {
    const g = group(x, 0, z); st.add(g);
    g.add(cyl(r * 0.92, r * 1.15, h, M.bark, 0, h / 2, 0, 14));
    g.add(cyl(r * 0.94, r * 0.94, 0.1, M.wood, 0, h + 0.04, 0, 14));
    g.add(ell(sphere(r * 0.8, M.moss, r * 0.4, h * 0.55, r * 0.55, 11, 8), 1, 1.1, 0.5));
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2 + rnd();
      const rootM = cyl(0.07, 0.16, 1.3, M.bark, Math.cos(a) * r * 1.05, 0.24, Math.sin(a) * r * 1.05, 8);
      rootM.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1); g.add(rootM);
    }
    colliders.push({ x, z, r: r + 0.25, h: h + 0.2 });
  }
  stump(-10, 24, 1.15, 1.5); stump(11, 14, 1.3, 1.7); stump(-12, -12, 1.2, 1.6);
  stump(12, -22, 1.35, 1.8); stump(-26, 40, 1.4, 1.9); stump(27, 34, 1.2, 1.5);
  stump(-28, -36, 1.3, 1.7); stump(29, -42, 1.25, 1.6); stump(-42, 8, 1.45, 2.0);
  stump(44, 2, 1.3, 1.7);

  function rockCluster(x, z) {
    for (let i = 0; i < 5; i++) {
      const s = 0.55 + rnd() * 0.85;
      const rock = ell(sphere(s, M.rock, x + (rnd() - 0.5) * 2.4, s * 0.45,
        z + (rnd() - 0.5) * 2.4, 11, 8), 1.15, 0.72, 0.95);
      rock.rotation.y = rnd() * 3; st.add(rock);
      if (i < 2) st.add(ell(sphere(s * 0.7, M.moss, x + (rnd() - 0.5) * 2,
        s * 0.85, z + (rnd() - 0.5) * 2, 10, 7), 1.2, 0.5, 1));
    }
    colliders.push({ x, z, r: 1.7, h: 1.6 });
  }
  rockCluster(-20, 44); rockCluster(21, 40); rockCluster(-24, 14);
  rockCluster(25, -2); rockCluster(-21, -34); rockCluster(24, -30);
  rockCluster(-38, -16); rockCluster(40, -20); rockCluster(-36, 58); rockCluster(38, 56);

  function barrier(x, z, ry) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    b.add(rbox(2.7, 1.05, 0.55, 0.16, M.conc, 0, 0.55, 0));
    b.add(rbox(2.8, 0.16, 0.74, 0.06, M.conc, 0, 0.08, 0));
    b.add(ell(sphere(0.8, M.moss, 0.5, 1.05, 0, 11, 8), 1.5, 0.45, 0.7));
    for (const s of [-1, 1])
      colliders.push({ x: x + Math.cos(ry) * 0.95 * s, z: z - Math.sin(ry) * 0.95 * s, r: 0.78, h: 1.1 });
  }
  barrier(-6, 38, 0.15); barrier(6.5, 18, -0.2); barrier(-7, -12, 0.3);
  barrier(7, -20, -0.15); barrier(-11, -43, 0.1); barrier(11, -43, -0.1);
  barrier(-28, 38, 0.8); barrier(28, 44, -0.7); barrier(-30, -18, 1.1);
  barrier(30, 12, 0.9);
  function sandbags(x, z, ry) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 5 - (row === 2 ? 1 : 0); i++) {
        const bag = ell(sphere(0.34, M.sandbag,
          -1.15 + i * 0.58 + row * 0.14, 0.24 + row * 0.4, (i % 2) * 0.08 - 0.04, 12, 9),
          1.05, 0.62, 0.78);
        bag.rotation.y = ((i * 37 + row * 11) % 10 - 5) * 0.05; b.add(bag);
      }
    for (const s of [-1, 1])
      colliders.push({ x: x + Math.cos(ry) * 0.9 * s, z: z - Math.sin(ry) * 0.9 * s, r: 0.72, h: 1.2 });
  }
  sandbags(8.5, 40, -0.3); sandbags(-9, 16, 0.25); sandbags(10, -8, -0.35);
  sandbags(-12, -20, 0.2); sandbags(24, 26, 0.7); sandbags(-24, -36, -0.6);
  function crateStack(x, z, ry) {
    const c = group(x, 0, z); c.rotation.y = ry; st.add(c);
    c.add(rbox(1.15, 1.15, 1.15, 0.05, M.wood, 0, 0.58, 0));
    c.add(rbox(1.22, 0.11, 1.22, 0.04, M.wood, 0, 1.2, 0));
    c.add(rbox(0.92, 0.92, 0.92, 0.05, M.wood, 0.95, 0.46, 0.35));
    const top = rbox(0.85, 0.85, 0.85, 0.05, M.wood, -0.1, 1.68, -0.05);
    top.rotation.y = 0.4; c.add(top);
    c.add(ell(sphere(0.55, M.moss, 0.3, 1.3, 0.3, 10, 7), 1.2, 0.5, 1));
    colliders.push({ x, z, r: 1.35, h: 2.2 });
  }
  crateStack(-12, 48, 0.4); crateStack(12, 36, -0.3); crateStack(-27, -24, -0.6);
  crateStack(24, -28, 0.5); crateStack(-44, 30, 1.1); crateStack(46, -36, -0.8);
  crateStack(42, 54, -0.4); crateStack(-20, 60, 0.7);

  const lampLights = [];
  function lamp(x, z, ry, real) { // swamp lantern on wooden post
    const l = group(x, 0, z); l.rotation.y = ry; st.add(l);
    l.add(cyl(0.07, 0.11, 4.4, M.bark, 0, 2.2, 0, 10));
    const arm = cyl(0.045, 0.045, 1.2, M.bark, 0.5, 4.35, 0, 8);
    arm.rotation.z = Math.PI / 2 - 0.22; l.add(arm);
    l.add(mesh(new THREE.ConeGeometry(0.4, 0.36, 6), M.reedDry, 1.02, 4.42, 0));
    l.add(flat(sphere(0.14, M.bulb, 1.02, 4.22, 0, 12, 9)));
    l.add(cyl(0.16, 0.2, 0.34, M.darkMetal, 1.02, 4.22, 0, 10));
    colliders.push({ x, z, r: 0.35, h: 4.4 });
    if (real) {
      const pl = new THREE.PointLight(0xb8e88a, 10, 24, 1.9);
      pl.position.set(x + Math.cos(ry) * 1.02, 4.2, z - Math.sin(ry) * 1.02);
      root.add(pl); lampLights.push(pl);
    }
  }
  lamp(-9, 46, 0, false); lamp(9, 46, Math.PI, true);
  lamp(-9, 22, 0, true); lamp(9, 22, Math.PI, false);
  lamp(-9, -2, 0, false); lamp(9, -2, Math.PI, true);
  lamp(-9, -26, 0, true); lamp(9, -26, Math.PI, false);
  lamp(-26, 34, 0, false); lamp(26, 34, Math.PI, false);

  const ammoCrates = [
    buildAmmoCrate(-9, 44, 0.5), buildAmmoCrate(9, 44, -0.5),
    buildAmmoCrate(-15, 4, 0.9), buildAmmoCrate(15, -2, -0.9),
    buildAmmoCrate(-13, -31, 0.4), buildAmmoCrate(13, -31, -0.4),
  ];
  const explosives = [
    buildPoisonTank(0, 27),           // straight ahead of spawn
    buildPoisonTank(-25, 10),
    buildPoisonTank(25, -8),
    buildPoisonTank(-8, -25),
  ];
  ammoCrates.forEach(c => root.add(c));
  explosives.forEach(e => root.add(e));

  const keepOut = [[0, 50, 6], [0, -38, 11],
    ...ammoCrates.map(c => [c.position.x, c.position.z, 3.5]),
    ...explosives.map(e => [e.position.x, e.position.z, 3.5])];
  const hitsCollider = (x, z, pad) => colliders.some(c => c.r !== undefined
    ? Math.hypot(x - c.x, z - c.z) < c.r + pad
    : Math.abs(x - c.x) < c.hw + pad && Math.abs(z - c.z) < c.hd + pad);
  const clearSpot = (x, z, pad) =>
    !(Math.abs(x) < 8.5 && z > -50 && z < 58) &&
    !keepOut.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr) &&
    !hitsCollider(x, z, pad);
  for (let i = 0, placed = 0; i < 120 && placed < 34; i++) { // extra puddles
    const x = (rnd() * 2 - 1) * 78, z = (rnd() * 2 - 1) * 78;
    if (Math.abs(x) < 5 && z > -32 && z < 60) continue;
    const p = flat(mesh(new THREE.CircleGeometry(0.9 + rnd() * 2.0, 24), M.water,
      x, 0.03, z));
    p.rotation.x = -Math.PI / 2; p.scale.y = 0.65 + rnd() * 0.3; st.add(p);
    placed++;
  }
  for (let i = 0, placed = 0; i < 300 && placed < 95; i++) {
    const x = (rnd() * 2 - 1) * 80, z = (rnd() * 2 - 1) * 80;
    if (!clearSpot(x, z, 0.4)) continue;
    if (rnd() < 0.38) { // moss mounds
      st.add(ell(sphere(0.4 + rnd() * 0.55, M.moss, x, 0.16, z, 11, 8), 1.25, 0.5, 1));
    } else if (rnd() < 0.62) {
      const s = 0.14 + rnd() * 0.32;
      const rock = ell(sphere(s, M.rock, x, s * 0.45, z, 9, 7), 1, 0.6, 0.8);
      rock.rotation.y = rnd() * 3; st.add(rock);
    } else if (rnd() < 0.82) { // poison bubble cluster
      st.add(sphere(0.13 + rnd() * 0.12, M.poison, x, 0.1, z, 9, 7));
      st.add(sphere(0.09, M.poison, x + 0.28, 0.07, z + 0.15, 8, 6));
    } else {
      const plank = rbox(1.1 + rnd() * 1.1, 0.07, 0.3, 0.03, M.wood, x, 0.06, z);
      plank.rotation.y = rnd() * Math.PI; st.add(plank);
    }
    placed++;
  }
  // fireflies / poison mist motes (static points, 1 draw call, restrained)
  {
    const n = 140, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (rnd() - 0.5) * 150;
      pos[i * 3 + 1] = 0.5 + rnd() * 3.2;
      pos[i * 3 + 2] = (rnd() - 0.5) * 150;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xc8f09a,
      size: 0.14, transparent: true, opacity: 0.55, depthWrite: false }));
    pts.frustumCulled = false; pts.userData.noMerge = true; st.add(pts);
  }

  st.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  distinctLayout(3, st, colliders); // distinct layout layer
  mergeByMaterial(st);
  return { group: root, explosives, ammoCrates, lampLights, colliders, bounds: 83.5 };
}
