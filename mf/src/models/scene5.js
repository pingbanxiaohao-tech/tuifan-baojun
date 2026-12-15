// Stage 5 full map (176x176, same size as stages 1-4): honey city /
// beehive territory — giant layered hives on scaffolds and hanging from
// trees, apiary hive-box rows, honey-pot stacks, flower fields, drying
// racks with honeycomb frames, beekeeper sheds with amber honey dripping
// down their walls, fruit trees and dead trees, wooden fences, north
// honey hall with a giant hive dome and bee statues. Player spawn z=50,
// boss z=-38 on a honey-pool arena disc. Static geometry merged by
// material; ammo crates + honey-pot bombs stay separate for gameplay.
// Midfield is themed and filled, center dirt avenue stays readable from
// spawn. All daytime, reflection restrained.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT, pbr } from '../materials.js?v=20261215-1050';
import { sphere, capsule, cyl, lathe, ell, group, mesh, mergeByMaterial } from './helpers.js?v=20261215-1050';
import { buildAmmoCrate } from './scene1.js?v=20261215-1050';
import { distinctLayout } from './layouts.js?v=20261215-1050';

const rbox = (w, h, d, r, mat, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d,
  (Math.min(w, h, d) < 0.4 || Math.max(w, h, d) > 20) ? 1 : 2, r), mat, x, y, z);
const torus = (r, tube, mat, x, y, z, arc = Math.PI * 2) =>
  mesh(new THREE.TorusGeometry(r, tube, 8, r < 0.55 ? 14 : 22, arc), mat, x, y, z);
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// honey-pot bomb explosive: terracotta pot, red hazard band, honey
// overflowing the rim and dripping down the side, wooden honey dipper,
// ground ring + light pillar (visible from spawn). Same gameplay
// contract as stage 1 barrels / stage 4 ice kegs (hp 30, 400 center).
let _bombMats = null;
export function buildHoneyBomb(x, z) {
  if (!_bombMats) _bombMats = {
    clay: pbr('brick', { rx: 1.6, ry: 1.2, bump: 0.7, color: 0xb0704e }),
    band: new THREE.MeshStandardMaterial({ color: 0xc03028, roughness: 0.45,
      emissive: 0x7a1408, emissiveIntensity: 0.6 }),
    honey: new THREE.MeshStandardMaterial({ color: 0xe09a22, roughness: 0.3,
      emissive: 0x8a4d08, emissiveIntensity: 0.55, envMapIntensity: 0.45 }),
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
  // honey surface + overflow drips running down the pot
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
  // wooden honey dipper leaning out of the pot, honey-coated head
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
  g.userData = { explosive: true, marker: null, ring, radius: 10, damage: 400, hp: 30 };
  return g;
}

export function buildScene5() {
  const root = group();
  const st = group(); root.add(st);
  const colliders = [];
  const rnd = mulberry32(20261218);
  const M = {
    ground: pbr('ground', { rx: 22, ry: 22, bump: 0.7, env: 0.2, color: 0x8ca65a }),
    apron: pbr('ground', { rx: 40, ry: 40, bump: 0.5, env: 0.14, color: 0x93955f }),
    packed: pbr('ground', { rx: 14, ry: 14, bump: 0.6, env: 0.22, color: 0xd8b878 }),
    brick: pbr('brick', { rx: 8, ry: 2.4, bump: 1.1, color: 0xd2aa7c }),
    brickBig: pbr('brick', { rx: 16, ry: 3.2, bump: 0.9, color: 0xbfae9f }),
    brickWall: pbr('brick', { rx: 28, ry: 1.6, bump: 0.8, color: 0xb39a82 }),
    conc: MAT.concrete,
    rust: MAT.rustMetal,
    wood: MAT.wood,
    woodDark: pbr('wood', { rx: 2, ry: 2, bump: 0.8, color: 0x8a6c4e }),
    glass: MAT.glassDark,
    darkMetal: MAT.darkMetal,
    sandbag: MAT.sandbag,
    bulb: new THREE.MeshStandardMaterial({ color: 0xffe2b8, emissive: 0xffb45e, emissiveIntensity: 0.9 }),
    honey: new THREE.MeshStandardMaterial({ color: 0xd98a1e, roughness: 0.32,
      envMapIntensity: 0.4 }), // 蜂蜜反光克制不刺眼
    honeyLight: new THREE.MeshStandardMaterial({ color: 0xe8a83a, roughness: 0.36,
      envMapIntensity: 0.38 }),
    honeyDark: new THREE.MeshStandardMaterial({ color: 0xa86414, roughness: 0.4,
      envMapIntensity: 0.34 }),
    comb: new THREE.MeshStandardMaterial({ color: 0xdda63c, roughness: 0.62, envMapIntensity: 0.28 }),
    wax: new THREE.MeshStandardMaterial({ color: 0xe6c46a, roughness: 0.72, envMapIntensity: 0.24 }),
    clay: pbr('brick', { rx: 1.6, ry: 1.2, bump: 0.7, color: 0xb0704e }),
    clayDark: pbr('brick', { rx: 1.6, ry: 1.2, bump: 0.7, color: 0x8f5a3e }),
    hiveWhite: new THREE.MeshStandardMaterial({ color: 0xe8e0cc, roughness: 0.8, envMapIntensity: 0.22 }),
    hiveYellow: new THREE.MeshStandardMaterial({ color: 0xdfb44a, roughness: 0.78, envMapIntensity: 0.24 }),
    hiveBlue: new THREE.MeshStandardMaterial({ color: 0x7a9ab0, roughness: 0.78, envMapIntensity: 0.24 }),
    grass: new THREE.MeshStandardMaterial({ color: 0x5c7f3e, roughness: 0.95, envMapIntensity: 0.16 }),
    grassLight: new THREE.MeshStandardMaterial({ color: 0x74984c, roughness: 0.95, envMapIntensity: 0.16 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x4a7038, roughness: 0.92, envMapIntensity: 0.16 }),
    leafLight: new THREE.MeshStandardMaterial({ color: 0x608a44, roughness: 0.92, envMapIntensity: 0.16 }),
    bark: pbr('wood', { rx: 1.5, ry: 3, bump: 1.1, color: 0x6f5740 }),
    rock: new THREE.MeshStandardMaterial({ color: 0x7d7a72, roughness: 0.95, envMapIntensity: 0.2 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x201812, roughness: 1 }),
    glow: new THREE.MeshBasicMaterial({ color: 0xffb03a, transparent: true,
      opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }),
    lineY: new THREE.MeshBasicMaterial({ color: 0xd8a83a, transparent: true,
      opacity: 0.35, depthWrite: false }),
    arenaRing: new THREE.MeshBasicMaterial({ color: 0xc97e18, transparent: true,
      opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
    beeYellow: new THREE.MeshStandardMaterial({ color: 0xe0aa2e, roughness: 0.75, envMapIntensity: 0.26 }),
    stripe: new THREE.MeshStandardMaterial({ color: 0x241a10, roughness: 0.85, envMapIntensity: 0.18 }),
    wing: new THREE.MeshStandardMaterial({ color: 0xf4f8fa, roughness: 0.25,
      transparent: true, opacity: 0.45, envMapIntensity: 0.5, side: THREE.DoubleSide }),
    roof: new THREE.MeshStandardMaterial({ color: 0x9a5638, roughness: 0.88, envMapIntensity: 0.2 }),
    far: new THREE.MeshStandardMaterial({ color: 0xa89a84, roughness: 0.95, envMapIntensity: 0.14 }),
    fruit: new THREE.MeshStandardMaterial({ color: 0xd97028, roughness: 0.55, envMapIntensity: 0.3 }),
    fruitRed: new THREE.MeshStandardMaterial({ color: 0xb83a2a, roughness: 0.55, envMapIntensity: 0.3 }),
  };
  const flowerMats = [0xe84a6a, 0xf2e6f0, 0xf2c83a, 0x9a6ad8, 0xe87a2a].map(col =>
    new THREE.MeshStandardMaterial({ color: col, roughness: 0.8, envMapIntensity: 0.2 }));
  const flat = m => { m.castShadow = false; return m; };

  // 文革标语（场景美术，中英模式保留中文）
  function slogan(text, x, y, z, w, ry, style) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192;
    const c = cv.getContext('2d');
    const red = style === 'banner', sign = style === 'sign';
    c.fillStyle = red ? '#a81e12' : sign ? '#5c4a26' : '#e8e2d0'; c.fillRect(0, 0, 1024, 192);
    let seed = text.length * 7919 + Math.round(x * 13 + z * 7);
    const rnd2 = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 320; i++) { // dust / age stains
      c.fillStyle = `rgba(${sign ? '240,220,170' : red ? '60,18,10' : '170,140,100'},${0.05 + rnd2() * 0.2})`;
      c.fillRect(rnd2() * 1024, rnd2() * 192, 8 + rnd2() * 100, 3 + rnd2() * 26);
    }
    for (let i = 0; i < 26; i++) { // honey drips running down from the top
      c.fillStyle = `rgba(216,138,30,${0.12 + rnd2() * 0.28})`;
      const sx = rnd2() * 1024, len = 40 + rnd2() * 120;
      c.fillRect(sx, 0, 3 + rnd2() * 6, len);
      c.beginPath(); c.arc(sx + 3, len, 5 + rnd2() * 5, 0, Math.PI * 2); c.fill();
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
      new THREE.MeshStandardMaterial({ map: texS, roughness: 0.92 }), x, y, z);
    m.rotation.y = ry; m.castShadow = false; m.receiveShadow = true;
    st.add(m); return m;
  }

  // ground 176x176 meadow + apron + dirt avenues + honey arena
  const ground = flat(mesh(new THREE.PlaneGeometry(176, 176), M.ground, 0, 0, 0));
  ground.rotation.x = -Math.PI / 2; st.add(ground);
  const apron = flat(mesh(new THREE.CircleGeometry(175, 48), M.apron, 0, -0.04, 0));
  apron.rotation.x = -Math.PI / 2; st.add(apron);
  st.add(flat(rbox(16, 0.04, 144, 0.02, M.packed, 0, 0.01, 14)));
  for (const z of [10, -24]) st.add(flat(rbox(124, 0.03, 13, 0.02, M.packed, 0, 0.008, z)));
  // amber edge strips guiding the eye down the center avenue
  for (const s of [-1, 1]) st.add(flat(rbox(0.45, 0.05, 96, 0.02, M.honeyDark, 7.4 * s, 0.03, 12)));
  // boss arena: honey-pool disc the Honey Tyrant guards, hex comb tiles
  const arena = flat(mesh(new THREE.CircleGeometry(17, 44), M.honeyLight, 0, 0.028, -38));
  arena.rotation.x = -Math.PI / 2; st.add(arena);
  const ar = flat(mesh(new THREE.RingGeometry(16.4, 17, 56), M.arenaRing, 0, 0.04, -38));
  ar.rotation.x = -Math.PI / 2; ar.receiveShadow = false; st.add(ar);
  const pool = flat(mesh(new THREE.CircleGeometry(8.5, 40), M.honey, 0, 0.05, -38));
  pool.rotation.x = -Math.PI / 2; pool.scale.y = 0.82; st.add(pool);
  for (let i = 0; i < 14; i++) { // hex comb tiles ringing the pool
    const a = i / 14 * Math.PI * 2 + 0.22;
    const tile = flat(cyl(1.55, 1.55, 0.09, i % 2 ? M.comb : M.wax,
      Math.cos(a) * 13.2, 0.045, -38 + Math.sin(a) * 13.2, 6));
    tile.rotation.y = a; st.add(tile);
  }
  for (let i = 0; i < 7; i++) { // honey drip streaks radiating on the pool
    const a = i / 7 * Math.PI * 2 + 0.5;
    const streak = flat(rbox(4.6, 0.02, 0.42, 0.01, M.honeyLight,
      Math.cos(a) * 4.4, 0.065, -38 + Math.sin(a) * 3.6));
    streak.rotation.y = -a; streak.receiveShadow = false; st.add(streak);
  }
  const poolRim = torus(8.5, 0.3, M.comb, 0, 0.1, -38);
  poolRim.rotation.x = Math.PI / 2; poolRim.scale.set(1, 0.82, 0.5); st.add(poolRim);
  const sr = flat(mesh(new THREE.RingGeometry(1.7, 2.0, 40), M.lineY, 0, 0.06, 50));
  sr.rotation.x = -Math.PI / 2; sr.receiveShadow = false; st.add(sr);

  // layered beehive body (lathe with wavy profile + ring bands + drips),
  // shared by scaffold hives, hanging hives and the hall dome
  function hiveBody(parent, x, y, z, R, H, faceA = 0) {
    const g = group(x, y, z); g.rotation.y = faceA; parent.add(g);
    const profile = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const f = Math.sin(Math.PI * (0.12 + 0.76 * t)) * (1 + 0.055 * Math.sin(t * 34));
      profile.push([Math.max(R * f, 0.05), t * H]);
    }
    g.add(lathe(profile, M.comb, 0, 0, 0, 24));
    for (let i = 1; i <= 5; i++) { // darker wax bands between layers
      const t = i / 6;
      const r = R * Math.sin(Math.PI * (0.12 + 0.76 * t)) * 1.01;
      const band = torus(r, R * 0.045, M.honeyDark, 0, t * H, 0);
      band.rotation.x = Math.PI / 2; g.add(band);
    }
    g.add(ell(sphere(R * 0.42, M.wax, 0, H * 0.99, 0, 14, 10), 1, 0.55, 1)); // top cap
    g.add(ell(sphere(R * 0.4, M.honeyDark, 0, H * 0.03, 0, 14, 10), 1, 0.5, 1)); // base
    const hole = flat(ell(sphere(R * 0.2, M.dark, 0, H * 0.3, R * 0.86, 12, 9), 1, 1.25, 0.4));
    g.add(hole); // entrance hole
    const lip = torus(R * 0.21, R * 0.035, M.honey, 0, H * 0.3, R * 0.9);
    lip.castShadow = false; g.add(lip);
    for (let i = 0; i < 4; i++) { // honey drips down the hive wall
      const a = 0.7 + i * 1.55;
      const len = H * (0.22 + (i % 3) * 0.09);
      const drip = capsule(R * 0.045, len, M.honey,
        Math.sin(a) * R * 0.92, H * 0.62 - len / 2, Math.cos(a) * R * 0.92);
      drip.castShadow = false; g.add(drip);
    }
    return g;
  }
  // terracotta honey pot (lathe + rim + honey surface), reusable prop
  function honeyPot(parent, x, y, z, s, mat = M.clay) {
    const g = group(x, y, z); parent.add(g);
    g.add(lathe([[0.02, 0.04], [0.4, 0.06], [0.56, 0.36], [0.6, 0.78],
      [0.48, 1.18], [0.35, 1.34], [0.39, 1.46], [0.33, 1.5]]
      .map(([r, py]) => [r * s, py * s]), mat, 0, 0, 0, 16));
    const rim = torus(0.37 * s, 0.06 * s, mat, 0, 1.48 * s, 0);
    rim.rotation.x = Math.PI / 2; g.add(rim);
    const top = ell(sphere(0.34 * s, M.honey, 0, 1.48 * s, 0, 12, 8), 1, 0.32, 1);
    top.castShadow = false; g.add(top);
    return g;
  }

  // fruit trees / dead trees
  function tree(x, z, s, ry, collide = true, dead = false) {
    const t = group(x, 0, z); t.rotation.y = ry; st.add(t);
    t.add(cyl(0.24 * s, 0.46 * s, 3.0 * s, M.bark, 0, 1.5 * s, 0, 11));
    t.add(ell(sphere(0.9 * s, M.grass, 0, 0.22, 0, 12, 9), 1.3, 0.42, 1.3));
    for (let i = 0; i < 4; i++) { // branches
      const a = i / 4 * Math.PI * 2 + 0.5;
      const br = cyl(0.07 * s, 0.15 * s, 2.3 * s, M.bark,
        Math.cos(a) * 0.85 * s, 3.6 * s, Math.sin(a) * 0.85 * s, 8);
      br.rotation.set(Math.sin(a) * 0.75, 0, -Math.cos(a) * 0.75);
      t.add(br);
    }
    if (!dead) {
      const blobs = [[0, 5.4, 0, 2.1], [1.5, 4.6, 0.5, 1.45], [-1.5, 4.7, -0.4, 1.4],
        [0.4, 4.5, 1.5, 1.35], [-0.5, 4.6, -1.5, 1.3], [0, 6.5, 0, 1.4]];
      (collide ? blobs : blobs.slice(0, 4)).forEach(([bx, by, bz, br], i) =>
        t.add(ell(sphere(br * s, i % 2 ? M.leafLight : M.leaf,
          bx * s, by * s, bz * s, collide ? 12 : 9, collide ? 9 : 7), 1.1, 0.85, 1.1)));
      if (collide) for (let i = 0; i < 9; i++) { // fruit dots in the canopy
        const a = rnd() * Math.PI * 2, yy = (4.4 + rnd() * 1.9) * s;
        const rr = (1.5 + rnd() * 0.9) * s;
        const f = sphere(0.13 * s, i % 2 ? M.fruitRed : M.fruit,
          Math.cos(a) * rr, yy, Math.sin(a) * rr, 9, 7);
        f.castShadow = false; t.add(f);
      }
    } else { // dead tree: extra bare twigs, a crow-nest of sticks
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * Math.PI * 2 + 0.3;
        const tw = cyl(0.03 * s, 0.07 * s, 1.7 * s, M.bark,
          Math.cos(a) * 1.7 * s, 4.6 * s, Math.sin(a) * 1.7 * s, 7);
        tw.rotation.set(Math.sin(a) * 0.95, 0, -Math.cos(a) * 0.95);
        t.add(tw);
      }
      t.add(ell(sphere(0.5 * s, M.woodDark, 0.5 * s, 4.35 * s, 0.3 * s, 11, 8), 1.15, 0.5, 1.15));
    }
    if (collide) colliders.push({ x, z, r: 0.8 * s, h: (dead ? 5.6 : 7.6) * s });
  }
  const treeSpots = [[-17, 36, 1.15], [18, 30, 1.0], [-21, 8, 1.25], [22, -4, 1.1],
    [-18, -18, 1.05], [19, -24, 1.2], [-33, 50, 1.3], [35, 46, 1.15],
    [-39, -32, 1.25], [41, -36, 1.1], [-50, 18, 1.35], [52, 14, 1.3],
    [-27, -48, 1.2], [29, -50, 1.25], [-62, -22, 1.4], [64, -18, 1.35],
    [-45, 64, 1.3], [47, 66, 1.25], [-13, 54, 0.95], [14, 56, 1.0],
    [-44, -52, 1.3], [46, -54, 1.25], [-70, 44, 1.4], [71, 40, 1.35]];
  treeSpots.forEach(([x, z, s], i) => tree(x, z, s, rnd() * 3, true, i % 3 === 2));

  // beekeeper sheds / honey factory buildings, honey dripping down walls
  function building(x, z, w, d, h, ry, mat, roofKind) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    b.add(rbox(w, h, d, 0.1, mat, 0, h / 2, 0));
    b.add(rbox(w + 0.35, 0.9, d + 0.35, 0.08, M.conc, 0, 0.45, 0));
    b.add(rbox(w + 0.45, 0.38, d + 0.45, 0.08, M.conc, 0, h - 0.05, 0));
    if (roofKind === 'vault') {
      const roof = cyl(d / 2 + 0.35, d / 2 + 0.35, w + 0.7, M.rust, 0, h, 0, 20);
      roof.rotation.z = Math.PI / 2; roof.scale.set(0.34, 1, 1); b.add(roof);
    } else {
      for (const s of [-1, 1]) {
        const slab = rbox(w + 0.9, 0.18, d / 2 + 1.0, 0.08, M.roof, 0, h + d * 0.115, (d / 4) * s);
        slab.rotation.x = 0.42 * s; b.add(slab);
        for (let i = 0; i < 6; i++) { // honey drips hanging off the eaves
          const len = 0.5 + rnd() * 0.7;
          const drip = capsule(0.05, len, M.honey,
            -w / 2 + (i + 0.5) * w / 6, h - 0.1 - len / 2, (d / 2 + 0.55) * s);
          drip.castShadow = false; b.add(drip);
        }
      }
      const ridge = cyl(0.2, 0.2, w + 0.9, M.roof, 0, h + d * 0.23 + 0.1, 0, 12);
      ridge.rotation.z = Math.PI / 2; b.add(ridge);
      b.add(rbox(0.8, 1.8, 0.8, 0.06, M.brick, w * 0.3, h + d * 0.2 + 0.6, 0));
      b.add(rbox(1.0, 0.22, 1.0, 0.06, M.conc, w * 0.3, h + d * 0.2 + 1.55, 0));
      honeyPot(b, -w * 0.32, h + d * 0.16, 0, 0.85, M.clayDark); // pot stored on roof
    }
    const nWin = Math.max(2, Math.floor(w / 4.2));
    for (let i = 0; i < nWin; i++) {
      const wx = -w / 2 + (i + 0.5) * (w / nWin);
      if (Math.abs(wx - w * 0.3) < 1.6) continue;
      b.add(flat(rbox(1.3, 2.0, 0.14, 0.45, M.glass, wx, h * 0.62, d / 2 + 0.05)));
      b.add(torus(0.68, 0.1, M.conc, wx, h * 0.62 + 0.95, d / 2 + 0.07, Math.PI));
      b.add(rbox(1.5, 0.16, 0.3, 0.05, M.conc, wx, h * 0.62 - 1.05, d / 2 + 0.12));
    }
    b.add(rbox(1.9, 3.1, 0.16, 0.6, M.wood, w * 0.3, 1.55, d / 2 + 0.06));
    // amber honey streaks flowing down the front wall into a puddle
    for (let i = 0; i < 5; i++) {
      const sx = -w / 2 + (i + 0.5 + (rnd() - 0.5) * 0.5) * w / 5;
      const len = h * (0.45 + rnd() * 0.45);
      const streak = rbox(0.34 + rnd() * 0.25, len, 0.1, 0.05,
        i % 2 ? M.honey : M.honeyLight, sx, h - len / 2, d / 2 + 0.09);
      streak.castShadow = false; b.add(streak);
      const bead = ell(sphere(0.24, M.honey, sx, h - len, d / 2 + 0.12, 11, 8), 1, 1.3, 0.6);
      bead.castShadow = false; b.add(bead);
    }
    const puddle = flat(mesh(new THREE.CircleGeometry(w * 0.34, 26), M.honey, 0, 0.04, d / 2 + 1.3));
    puddle.rotation.x = -Math.PI / 2; puddle.scale.y = 0.42; b.add(puddle);
    honeyPot(b, -w / 2 + 1.1, 0, d / 2 + 1.0, 0.95);
    honeyPot(b, w / 2 - 1.0, 0, d / 2 + 0.9, 0.8, M.clayDark);
    const side = Math.abs(Math.sin(ry)) > 0.5;
    colliders.push({ x, z, hw: (side ? d : w) / 2 + 0.2, hd: (side ? w : d) / 2 + 0.2, h: h + 2 });
    return b;
  }

  // north honey hall: facade + giant hive dome + bee statues
  const hall = group(0, 0, -64); st.add(hall);
  hall.add(rbox(52, 11, 12, 0.12, M.brickBig, 0, 5.5, 0));
  hall.add(rbox(52.5, 1.0, 12.5, 0.08, M.conc, 0, 0.5, 0));
  hall.add(rbox(52.6, 0.55, 12.6, 0.1, M.wax, 0, 11.05, 0));
  for (const s of [-1, 1]) {
    const slab = rbox(53.5, 0.2, 7.6, 0.09, M.roof, 0, 12.35, 3.1 * s);
    slab.rotation.x = 0.42 * s; hall.add(slab);
    hall.add(cyl(3.0, 3.3, 14, M.brick, 25.5 * s, 7, 5.2, 20));
    hall.add(mesh(new THREE.ConeGeometry(3.6, 2.6, 20), M.roof, 25.5 * s, 15.2, 5.2));
    honeyPot(hall, 25.5 * s, 16.2, 5.2, 0.8, M.clayDark); // pot finial on each tower
    for (const wx of [6.5, 10, 13.5, 17, 20.5]) {
      hall.add(flat(rbox(1.6, 3.0, 0.15, 0.55, M.glass, wx * s, 6.8, 6.05)));
      hall.add(torus(0.85, 0.13, M.conc, wx * s, 8.25, 6.08, Math.PI));
    }
    // honey streaks down the hall facade
    for (const wx of [8.2, 15.2, 22.2]) {
      const len = 4.5 + (wx % 3);
      const streak = rbox(0.5, len, 0.1, 0.05, M.honey, wx * s, 11 - len / 2, 6.09);
      streak.castShadow = false; hall.add(streak);
    }
    // giant bee statue flanking the door (theme marker)
    const bee = group(9.5 * s, 0, 7.6); bee.rotation.y = -0.18 * s; hall.add(bee);
    bee.add(rbox(3.2, 1.1, 3.2, 0.1, M.conc, 0, 0.55, 0));
    bee.add(ell(sphere(1.3, M.beeYellow, 0, 2.15, -0.25, 18, 13), 0.95, 1.0, 1.3)); // abdomen
    for (let i = 0; i < 3; i++) { // black stripes
      const band = torus(1.16 - i * 0.2, 0.13, M.stripe, 0, 2.15, -0.55 - i * 0.55);
      band.scale.set(0.95, 1.0, 1); bee.add(band);
    }
    const sting = mesh(new THREE.ConeGeometry(0.22, 0.9, 10), M.stripe, 0, 2.05, -2.15);
    sting.rotation.x = -Math.PI / 2 - 0.25; bee.add(sting);
    bee.add(sphere(0.72, M.stripe, 0, 2.75, 1.15, 16, 12)); // head
    for (const e of [-1, 1]) {
      const eye = sphere(0.2, M.honey, 0.36 * e, 2.95, 1.68, 11, 8);
      eye.castShadow = false; bee.add(eye);
      const antenna = cyl(0.035, 0.05, 0.95, M.stripe, 0.34 * e, 3.65, 1.35, 7);
      antenna.rotation.set(0.55, 0, -0.5 * e); bee.add(antenna);
      bee.add(sphere(0.1, M.beeYellow, 0.58 * e, 4.02, 1.62, 9, 7));
      const wing = ell(sphere(0.95, M.wing, 1.05 * e, 3.35, -0.35, 14, 10), 1.25, 0.14, 0.62);
      wing.rotation.z = 0.5 * e; wing.castShadow = false; bee.add(wing);
      for (let l = 0; l < 3; l++) { // legs gripping the plinth
        const leg = cyl(0.07, 0.1, 1.5, M.stripe, 0.95 * e, 1.35, 0.75 - l * 0.65, 8);
        leg.rotation.z = 0.65 * e; bee.add(leg);
      }
    }
    colliders.push({ x: 9.5 * s, z: -56.4, r: 2.0, h: 4.4 });
  }
  hiveBody(hall, 0, 11.6, 0, 5.6, 7.4, 0); // giant hive dome crowning the hall
  hall.add(flat(mesh(new THREE.PlaneGeometry(7, 6.6), M.dark, 0, 3.3, 6.04)));
  hall.add(torus(3.55, 0.38, M.conc, 0, 6.55, 6.1, Math.PI));
  const hGlow = flat(mesh(new THREE.PlaneGeometry(6.4, 6.0), M.glow, 0, 3.1, 6.12));
  hGlow.receiveShadow = false; hall.add(hGlow);
  for (const s of [-1, 1]) hall.add(rbox(0.5, 6.6, 0.5, 0.12, M.conc, 3.75 * s, 3.3, 6.1));
  const hallPuddle = flat(mesh(new THREE.CircleGeometry(9, 30), M.honey, 0, 0.04, 8.6));
  hallPuddle.rotation.x = -Math.PI / 2; hallPuddle.scale.y = 0.4; hall.add(hallPuddle);
  colliders.push({ x: 0, z: -64, hw: 26.4, hd: 6.4, h: 18 });
  slogan('蜂蜜城', 0, 9.9, -57.8, 17, 0, 'sign');
  slogan('打倒蜂蜜暴君', -14.5, 9.9, -57.8, 15, 0, 'banner');
  slogan('一勺蜜也不多给', 14.5, 9.9, -57.8, 15, 0, 'banner');

  building(-50, -54, 26, 16, 8.5, 0, M.brickBig, 'gable');
  building(50, -54, 26, 16, 8.5, 0, M.brickBig, 'vault');
  building(-64, -4, 38, 18, 9, Math.PI / 2, M.brickBig, 'vault');
  building(64, 10, 34, 18, 8.5, -Math.PI / 2, M.brickBig, 'gable');
  building(-58, 40, 24, 18, 6, Math.PI / 2, M.woodDark, 'gable');
  building(58, 40, 24, 18, 6, -Math.PI / 2, M.woodDark, 'gable');
  building(-34, 24, 13, 10, 4.6, Math.PI / 2, M.woodDark, 'gable');
  building(36, -2, 13, 10, 4.6, -Math.PI / 2, M.woodDark, 'gable');
  building(-36, -30, 14, 10, 5.5, Math.PI / 2, M.brick, 'vault');
  building(36, -30, 14, 10, 5.5, -Math.PI / 2, M.brick, 'gable');
  building(-30, 68, 16, 10, 5, Math.PI, M.brick, 'gable');
  building(30, 68, 16, 10, 5, Math.PI, M.brick, 'vault');
  slogan('蜂蜜归公', -50, 6.6, -45.85, 20, 0, 'banner');
  slogan('甜蜜属于人民', 50, 6.6, -45.85, 20, 0, 'wall');
  slogan('养蜂为人民', -54.85, 7.0, -4, 18, Math.PI / 2, 'banner');
  slogan('自力更生艰苦奋斗', 54.85, 6.6, 10, 20, -Math.PI / 2, 'wall');
  slogan('星星之火可以燎原', -48.85, 6.4, 40, 18, Math.PI / 2, 'wall');
  slogan('革命无罪造反有理', 48.85, 6.4, 40, 18, -Math.PI / 2, 'wall');
  slogan('养蜂棚', -28.85, 5.2, 24, 11, Math.PI / 2, 'sign');
  slogan('摇蜜房', 30.85, 5.2, -2, 11, -Math.PI / 2, 'sign');
  slogan('蜂蜜归公', -28.85, 4.2, -30, 11, Math.PI / 2, 'wall');
  slogan('打倒暴君', 30.85, 4.2, -30, 11, -Math.PI / 2, 'banner');

  // watchtowers + honey storage tanks at edges
  function watchTower(x, z, h) {
    const t = group(x, 0, z); st.add(t);
    for (const [px, pz] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) {
      const leg = cyl(0.18, 0.24, h, M.bark, px * 0.82, h / 2, pz * 0.82, 10);
      leg.rotation.set(pz * 0.028, 0, -px * 0.028); t.add(leg);
    }
    t.add(rbox(5.6, 3.4, 5.6, 0.1, M.woodDark, 0, h + 1.7, 0));
    const cap = mesh(new THREE.ConeGeometry(4.6, 2.4, 4), M.roof, 0, h + 4.6, 0);
    cap.rotation.y = Math.PI / 4; t.add(cap);
    t.add(flat(rbox(1.4, 1.6, 0.14, 0.4, M.glass, 0, h + 1.9, 2.85)));
    honeyPot(t, 1.9, h + 3.4, 1.9, 0.6, M.clayDark);
    colliders.push({ x, z, r: 3.2, h: h + 6 });
  }
  watchTower(-76, -66, 11); watchTower(76, -66, 10);
  watchTower(-77, 73, 10); watchTower(77, 73, 11);
  function honeyTank(x, z, r, h) {
    st.add(cyl(r, r + 0.25, h, M.rust, x, h / 2, z, 20));
    st.add(mesh(new THREE.ConeGeometry(r + 0.35, r * 0.85, 20), M.roof, x, h + r * 0.42, z));
    for (const f of [0.25, 0.5, 0.75]) {
      const rib = torus(r + 0.06, 0.08, M.darkMetal, x, h * f, z);
      rib.rotation.x = Math.PI / 2; st.add(rib);
    }
    const streak = rbox(0.55, h * 0.55, 0.1, 0.05, M.honey, x, h * 0.68, z + r + 0.12);
    streak.castShadow = false; st.add(streak); // honey leaking down the tank
    const puddle = flat(mesh(new THREE.CircleGeometry(r * 0.85, 24), M.honey, x, 0.04, z + r + 1.1));
    puddle.rotation.x = -Math.PI / 2; puddle.scale.y = 0.55; st.add(puddle);
    colliders.push({ x, z, r: r + 0.3, h: h + r });
  }
  honeyTank(-67, -73, 3.6, 16); honeyTank(67, -73, 3.6, 15);
  honeyTank(-52, 62, 3.2, 14); honeyTank(52, -62, 3.2, 14);

  // perimeter brick wall + concrete cap + south gate
  function wallRun(x, z, len, ry) {
    const w = group(x, 0, z); w.rotation.y = ry; st.add(w);
    w.add(rbox(len, 4.6, 1.2, 0.08, M.brickWall, 0, 2.3, 0));
    w.add(rbox(len, 0.45, 1.6, 0.1, M.conc, 0, 4.85, 0));
    const n = Math.floor(len / 16);
    for (let i = 0; i <= n; i++) {
      const px = -len / 2 + i * (len / n);
      w.add(rbox(1.7, 5.5, 1.7, 0.1, M.brick, px, 2.75, 0));
      w.add(mesh(new THREE.ConeGeometry(1.45, 1.1, 4), M.roof, px, 6.05, 0));
      if (i % 2 === 0) w.add(flat(sphere(0.17, M.bulb, px, 4.55, 0.95, 12, 9)));
    }
  }
  wallRun(0, -86, 173, 0); wallRun(-86, 0, 173, Math.PI / 2);
  wallRun(86, 0, 173, Math.PI / 2);
  wallRun(-45.5, 86, 81, 0); wallRun(45.5, 86, 81, 0);
  for (const s of [-1, 1]) {
    st.add(rbox(2.0, 6.8, 2.0, 0.12, M.brick, 5.6 * s, 3.4, 86));
    st.add(mesh(new THREE.ConeGeometry(1.7, 1.4, 4), M.roof, 5.6 * s, 7.5, 86));
    st.add(flat(sphere(0.22, M.bulb, 5.6 * s, 5.9, 84.9, 12, 9)));
    st.add(rbox(4.9, 4.4, 0.28, 0.08, M.wood, 2.55 * s, 2.2, 86));
    st.add(rbox(4.9, 0.3, 0.34, 0.06, M.darkMetal, 2.55 * s, 3.6, 86));
    honeyPot(st, 8.6 * s, 0, 83.6, 1.15); // gate honey pots
  }
  st.add(torus(5.6, 0.34, M.conc, 0, 6.2, 86, Math.PI));
  slogan('蜂蜜城', 0, 7.6, 85.3, 13, Math.PI, 'sign');
  slogan('蜂蜜归公', -42, 3.1, -85.3, 24, 0, 'wall');
  slogan('一勺蜜也不多给', 42, 3.1, -85.3, 24, 0, 'banner');

  // distant backdrop: green hills, far building silhouettes, tree ring
  function hill(x, z, r, h) {
    const m = mesh(new THREE.ConeGeometry(r, h, 9), M.grass, x, h / 2 - 1, z);
    m.rotation.y = rnd() * 3; st.add(m);
    const top = mesh(new THREE.ConeGeometry(r * 0.42, h * 0.4, 9), M.grassLight, x, h * 0.8 - 1, z);
    top.rotation.y = m.rotation.y; st.add(top);
  }
  hill(-70, -128, 46, 40); hill(10, -142, 56, 48); hill(82, -124, 42, 36);
  hill(-128, -40, 44, 38); hill(-124, 52, 40, 32);
  hill(128, -28, 46, 40); hill(124, 60, 40, 34);
  hill(-64, 128, 44, 36); hill(70, 130, 48, 38);
  function farBuilding(x, z, w, h, ry) { // silhouette beyond the wall
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    b.add(rbox(w, h, w * 0.8, 0.1, M.far, 0, h / 2, 0));
    const roof = mesh(new THREE.ConeGeometry(w * 0.72, h * 0.42, 4), M.roof, 0, h + h * 0.2, 0);
    roof.rotation.y = Math.PI / 4; b.add(roof);
    hiveBody(b, w * 0.28, h * 0.55, w * 0.42, w * 0.16, h * 0.4, 0); // hive on the wall
  }
  farBuilding(-108, -78, 20, 15, 0.4); farBuilding(104, -84, 24, 17, -0.3);
  farBuilding(-112, 30, 18, 13, 1.2); farBuilding(112, 44, 20, 14, -1.1);
  farBuilding(-40, -116, 22, 16, 0.1); farBuilding(52, 116, 20, 14, 3.0);
  farBuilding(-58, 112, 18, 12, 2.8);
  for (let i = 0; i < 30; i++) { // tree silhouettes outside walls
    const a = i / 30 * Math.PI * 2 + rnd() * 0.18;
    const d = 100 + rnd() * 24;
    tree(Math.cos(a) * d, Math.sin(a) * d, 1.5 + rnd() * 0.7, rnd() * 3, false, i % 4 === 3);
  }

  // ---------- midfield themed cover ----------
  function giantHive(x, z, s, ry) { // layered hive on a wooden scaffold
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    for (const [px, pz] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) {
      const leg = cyl(0.14, 0.2, 3.4 * s, M.bark, px * s, 1.7 * s, pz * s, 10);
      leg.rotation.set(pz * 0.05, 0, -px * 0.05); g.add(leg);
    }
    g.add(rbox(4.4 * s, 0.28, 4.4 * s, 0.06, M.woodDark, 0, 3.45 * s, 0));
    for (const sgn of [-1, 1]) { // cross braces
      const brace = rbox(4.6 * s, 0.14, 0.14, 0.04, M.wood, 0, 1.7 * s, 1.78 * s * sgn);
      brace.rotation.z = 0.62 * sgn; g.add(brace);
    }
    hiveBody(g, 0, 3.55 * s, 0, 2.15 * s, 4.6 * s, 0);
    honeyPot(g, 2.5 * s, 0, 1.6 * s, 0.95);
    honeyPot(g, -2.4 * s, 0, 2.0 * s, 0.75, M.clayDark);
    const puddle = flat(mesh(new THREE.CircleGeometry(2.2 * s, 24), M.honey, 0, 0.04, 2.9 * s));
    puddle.rotation.x = -Math.PI / 2; puddle.scale.y = 0.6; g.add(puddle);
    colliders.push({ x, z, r: 2.5 * s, h: 8.4 * s });
  }
  giantHive(-26, 14, 1.15, 0.5); giantHive(26, 38, 1.05, -0.6);
  giantHive(-26, -24, 0.95, 0.9); giantHive(27, -20, 1.0, -0.8);

  function hangingHive(x, z, ry) { // hive hanging by rope from a dead tree
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(cyl(0.26, 0.48, 5.6, M.bark, 0, 2.8, 0, 11));
    const branch = cyl(0.09, 0.18, 4.4, M.bark, 1.7, 5.5, 0, 9);
    branch.rotation.z = Math.PI / 2 - 0.28; g.add(branch);
    for (let i = 0; i < 3; i++) {
      const tw = cyl(0.03, 0.07, 1.8, M.bark, -0.9 + i * 0.5, 5.9, (i - 1) * 0.7, 7);
      tw.rotation.set((i - 1) * 0.6, 0, 0.8 - i * 0.35); g.add(tw);
    }
    g.add(cyl(0.035, 0.035, 1.5, M.woodDark, 3.3, 5.35, 0, 7)); // rope
    hiveBody(g, 3.3, 2.15, 0, 1.25, 2.5, Math.PI / 2);
    const puddle = flat(mesh(new THREE.CircleGeometry(1.5, 22), M.honey, 3.3, 0.04, 0));
    puddle.rotation.x = -Math.PI / 2; g.add(puddle);
    colliders.push({ x, z, r: 0.85, h: 6.4 });
    colliders.push({ x: x + Math.cos(ry) * 3.3, z: z - Math.sin(ry) * 3.3, r: 1.35, h: 4.8 });
  }
  hangingHive(-15, -6, 0.4); hangingHive(16, 42, Math.PI - 0.5);

  function hiveBoxRow(x, z, ry, n = 4) { // apiary row of painted hive boxes
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const paints = [M.hiveWhite, M.hiveYellow, M.hiveBlue];
    for (let i = 0; i < n; i++) {
      const bx = (i - (n - 1) / 2) * 1.65;
      for (const [lx, lz] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]])
        g.add(rbox(0.12, 0.42, 0.12, 0.03, M.woodDark, bx + lx, 0.21, lz));
      g.add(rbox(1.25, 0.14, 1.25, 0.04, M.woodDark, bx, 0.48, 0));
      const layers = 2 + (i % 3);
      for (let l = 0; l < layers; l++)
        g.add(rbox(1.15, 0.52, 1.15, 0.05, paints[(i + l) % 3], bx, 0.82 + l * 0.54, 0));
      const topY = 0.82 + layers * 0.54;
      const lid = rbox(1.35, 0.16, 1.35, 0.05, M.woodDark, bx, topY, 0);
      lid.rotation.z = (i % 2 ? 0.05 : -0.04); g.add(lid);
      g.add(rbox(0.7, 0.13, 0.08, 0.03, M.dark, bx, 0.68, 0.6)); // entrance slot
      const drip = capsule(0.04, 0.4, M.honey, bx + 0.35, topY - 0.45, 0.6);
      drip.castShadow = false; g.add(drip);
    }
    // one comb frame leaning against the row, dripping
    const frame = group((n / 2) * 1.65 + 0.4, 0, 0.7); frame.rotation.x = -0.32; g.add(frame);
    frame.add(rbox(0.95, 1.25, 0.09, 0.03, M.comb, 0, 0.72, 0));
    frame.add(rbox(1.1, 0.13, 0.13, 0.03, M.wood, 0, 1.4, 0));
    frame.add(rbox(1.1, 0.13, 0.13, 0.03, M.wood, 0, 0.06, 0));
    for (const s of [-1, 1])
      colliders.push({ x: x + Math.cos(ry) * n * 0.42 * s, z: z - Math.sin(ry) * n * 0.42 * s,
        r: 1.25, h: 2.4 });
  }
  hiveBoxRow(-20, 52, 0.15); hiveBoxRow(21, 54, -0.2);
  hiveBoxRow(-38, 38, 1.25); hiveBoxRow(40, 20, -1.1);
  hiveBoxRow(-42, -12, 1.4); hiveBoxRow(46, -34, -0.25);
  hiveBoxRow(-44, -42, 0.3, 3); hiveBoxRow(44, 58, -0.35, 3);

  function dryingRack(x, z, ry) { // 晾蜜架: A-frames + hanging comb frames
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    for (const s of [-1, 1]) {
      for (const f of [-1, 1]) {
        const leg = cyl(0.07, 0.1, 3.4, M.bark, 1.9 * s, 1.6, 0.75 * f, 9);
        leg.rotation.x = 0.46 * f; g.add(leg);
      }
      g.add(rbox(0.12, 0.12, 1.7, 0.03, M.wood, 1.9 * s, 1.15, 0));
    }
    const bar = cyl(0.06, 0.06, 4.4, M.woodDark, 0, 3.18, 0, 9);
    bar.rotation.z = Math.PI / 2; g.add(bar);
    for (let i = 0; i < 3; i++) {
      const fx = (i - 1) * 1.35;
      g.add(cyl(0.025, 0.025, 0.4, M.woodDark, fx, 2.98, 0, 6));
      g.add(rbox(1.05, 1.35, 0.1, 0.03, i % 2 ? M.wax : M.comb, fx, 2.05, 0));
      g.add(rbox(1.2, 0.14, 0.14, 0.03, M.wood, fx, 2.78, 0));
      g.add(rbox(1.2, 0.14, 0.14, 0.03, M.wood, fx, 1.32, 0));
      const drip = capsule(0.045, 0.55, M.honey, fx + 0.3, 0.95, 0.08);
      drip.castShadow = false; g.add(drip);
    }
    const puddle = flat(mesh(new THREE.CircleGeometry(2.0, 24), M.honey, 0, 0.04, 0.3));
    puddle.rotation.x = -Math.PI / 2; puddle.scale.set(1.25, 0.55, 1); g.add(puddle);
    honeyPot(g, 2.6, 0, 0.9, 0.8);
    for (const s of [-1, 1])
      colliders.push({ x: x + Math.cos(ry) * 1.6 * s, z: z - Math.sin(ry) * 1.6 * s, r: 0.95, h: 3.3 });
  }
  dryingRack(-14, 34, 0.4); dryingRack(15, 28, -0.5); dryingRack(-18, 6, 0.9);
  dryingRack(19, -12, -0.7); dryingRack(-16, -22, 0.3); dryingRack(17, -32, -0.3);
  dryingRack(-30, 50, 1.1); dryingRack(31, 46, -0.9);

  function potStack(x, z, ry) { // cluster of honey pots, one tipped over
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    honeyPot(g, 0, 0, 0, 1.25);
    honeyPot(g, 1.25, 0, 0.45, 0.95, M.clayDark);
    honeyPot(g, -1.05, 0, 0.7, 0.8);
    honeyPot(g, 0.25, 1.82, -0.15, 0.7, M.clayDark); // stacked on the big pot
    const tipped = honeyPot(g, 0.9, 0.52, 1.55, 0.85);
    tipped.rotation.z = Math.PI / 2 - 0.18; tipped.rotation.y = 0.6;
    const spill = flat(mesh(new THREE.CircleGeometry(1.25, 24), M.honey, 1.9, 0.04, 1.9));
    spill.rotation.x = -Math.PI / 2; spill.scale.set(1.3, 0.7, 1); g.add(spill);
    colliders.push({ x, z, r: 1.55, h: 2.9 });
  }
  potStack(-11, 20, 0.4); potStack(12, -16, -0.5); potStack(-28, 28, 0.9);
  potStack(29, 6, -0.8); potStack(-40, -38, 0.3); potStack(42, 44, -0.6);

  function fence(x, z, ry, len = 5) { // wooden fence with vine blobs
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const n = Math.floor(len / 1.25);
    for (let i = 0; i <= n; i++) {
      const px = -len / 2 + i * (len / n);
      g.add(rbox(0.16, 1.35, 0.16, 0.04, M.bark, px, 0.67, 0));
      if (i % 2 === 0) g.add(ell(sphere(0.3, M.leafLight, px, 1.32, 0.08, 10, 8), 1.2, 0.7, 0.8));
    }
    for (const y of [0.55, 1.05]) g.add(rbox(len, 0.13, 0.09, 0.03, M.woodDark, 0, y, 0.1));
    for (const s of [-1, 1])
      colliders.push({ x: x + Math.cos(ry) * len / 3 * s, z: z - Math.sin(ry) * len / 3 * s, r: 0.85, h: 1.4 });
  }
  fence(-11, 42, 0.3); fence(12, 36, -0.4); fence(-13, 16, 0.8); fence(14, 2, -0.7);
  fence(-12, -14, 0.2); fence(13, -26, -0.3); fence(-26, 44, 1.0); fence(27, 40, -0.9);
  fence(-28, -20, 1.2); fence(29, -34, -1.1);

  function rockCluster(x, z) {
    for (let i = 0; i < 5; i++) {
      const s = 0.55 + rnd() * 0.85;
      const rock = ell(sphere(s, M.rock, x + (rnd() - 0.5) * 2.4, s * 0.45,
        z + (rnd() - 0.5) * 2.4, 11, 8), 1.15, 0.72, 0.95);
      rock.rotation.y = rnd() * 3; st.add(rock);
      st.add(ell(sphere(s * 0.75, M.grass, rock.position.x, s * 0.82, rock.position.z, 10, 7),
        1.15, 0.42, 0.95)); // moss cap
    }
    colliders.push({ x, z, r: 1.7, h: 1.6 });
  }
  rockCluster(-20, 44); rockCluster(21, 40); rockCluster(-24, 14);
  rockCluster(25, -2); rockCluster(-21, -34); rockCluster(24, -30);
  rockCluster(-38, -16); rockCluster(40, -20); rockCluster(-36, 58); rockCluster(38, 56);

  function hexStack(x, z, big = 1) { // stacked honeycomb hex blocks (cover)
    const g = group(x, 0, z); st.add(g);
    const tiers = [[0, 0, 0.95, 0], [1.15, 0.35, 0.8, 0.5], [-1.05, 0.5, 0.72, 1.0],
      [0.1, -0.1, 0.78, 0.3], [0.05, 0.05, 0.58, 0.8]];
    tiers.forEach(([hx, hz, hr, hry], i) => {
      const y = i < 3 ? 0.42 * big : (i === 3 ? 1.18 : 1.82) * big;
      const block = cyl(hr * big, hr * big, 0.78 * big,
        i % 2 ? M.wax : M.comb, hx * big, y, hz * big, 6);
      block.rotation.y = hry; g.add(block);
      const capTop = cyl(hr * 0.82 * big, hr * 0.82 * big, 0.1,
        M.honeyLight, hx * big, y + 0.43 * big, hz * big, 6);
      capTop.rotation.y = hry; capTop.castShadow = false; g.add(capTop);
    });
    const drip = capsule(0.05, 0.7 * big, M.honey, 0.75 * big, 1.35 * big, 0.55 * big);
    drip.castShadow = false; g.add(drip);
    colliders.push({ x, z, r: 1.5 * big, h: 2.3 * big });
  }
  hexStack(-10, 24); hexStack(11, 14); hexStack(-12, -12); hexStack(12, -22);
  hexStack(-26, 40, 1.2); hexStack(27, 34, 1.1); hexStack(-28, -36, 1.15);
  hexStack(29, -42, 1.1); hexStack(-42, 8, 1.3); hexStack(44, 2, 1.2);

  function barrier(x, z, ry) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    b.add(rbox(2.7, 1.05, 0.55, 0.16, M.conc, 0, 0.55, 0));
    b.add(rbox(2.8, 0.16, 0.74, 0.06, M.conc, 0, 0.08, 0));
    b.add(rbox(2.72, 0.22, 0.58, 0.05, M.honeyDark, 0, 0.92, 0)); // amber stripe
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
    honeyPot(b, 1.85, 0, 0.3, 0.7); // pot beside the sandbags
    for (const s of [-1, 1])
      colliders.push({ x: x + Math.cos(ry) * 0.9 * s, z: z - Math.sin(ry) * 0.9 * s, r: 0.72, h: 1.2 });
  }
  sandbags(8.5, 40, -0.3); sandbags(-9, 16, 0.25); sandbags(10, -8, -0.35);
  sandbags(-12, -20, 0.2); sandbags(24, 26, 0.7); sandbags(-24, -36, -0.6);
  function crateStack(x, z, ry) {
    const c = group(x, 0, z); c.rotation.y = ry; st.add(c);
    c.add(rbox(1.15, 1.15, 1.15, 0.05, M.wood, 0, 0.58, 0));
    c.add(rbox(1.22, 0.14, 1.22, 0.05, M.woodDark, 0, 1.22, 0));
    c.add(rbox(0.92, 0.92, 0.92, 0.05, M.wood, 0.95, 0.46, 0.35));
    const top = rbox(0.85, 0.85, 0.85, 0.05, M.wood, -0.1, 1.68, -0.05);
    top.rotation.y = 0.4; c.add(top);
    honeyPot(c, 0.95, 0.92, 0.35, 0.55, M.clayDark); // pot on the side crate
    colliders.push({ x, z, r: 1.35, h: 2.2 });
  }
  crateStack(-12, 48, 0.4); crateStack(12, 36, -0.3); crateStack(-27, -24, -0.6);
  crateStack(24, -28, 0.5); crateStack(-44, 30, 1.1); crateStack(46, -36, -0.8);
  crateStack(42, 54, -0.4); crateStack(-20, 60, 0.7);

  // flower fields: green patches + colored flower dots (kept off avenue,
  // arena, spawn and out of building colliders)
  const hitsCollider = (x, z, pad) => colliders.some(c => c.r !== undefined
    ? Math.hypot(x - c.x, z - c.z) < c.r + pad
    : Math.abs(x - c.x) < c.hw + pad && Math.abs(z - c.z) < c.hd + pad);
  function flowerField(x, z, r) {
    const patch = flat(mesh(new THREE.CircleGeometry(r, 30),
      rnd() < 0.5 ? M.grass : M.grassLight, x, 0.035, z));
    patch.rotation.x = -Math.PI / 2; patch.scale.y = 0.68 + rnd() * 0.25;
    patch.rotation.z = rnd() * 3; st.add(patch);
    for (let i = 0, placed = 0; i < 70 && placed < 24; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r * 0.92;
      const fx = x + Math.cos(a) * d, fz = z + Math.sin(a) * d * 0.75;
      if (Math.abs(fx) < 9 && fz > -52 && fz < 58) continue;
      if (Math.hypot(fx, fz + 38) < 18.5 || Math.hypot(fx, fz - 50) < 6) continue;
      if (hitsCollider(fx, fz, 0.3)) continue;
      const head = ell(sphere(0.15 + rnd() * 0.08,
        flowerMats[Math.floor(rnd() * flowerMats.length)], fx, 0.3, fz, 8, 6), 1, 0.62, 1);
      head.castShadow = false; st.add(head);
      placed++;
    }
  }
  flowerField(-24, 34, 7); flowerField(25, 20, 6.5);
  flowerField(-27, -6, 7.5); flowerField(28, -16, 6.5);
  flowerField(-22, -34, 6); flowerField(23, -38, 6);
  flowerField(-46, 52, 8); flowerField(48, 48, 7.5);
  flowerField(-52, -38, 8); flowerField(54, -44, 7.5);
  flowerField(-14, 62, 5.5); flowerField(16, 64, 6);
  flowerField(-44, 6, 8); flowerField(44, 28, 7);

  const lampLights = [];
  function lamp(x, z, ry, real) {
    const l = group(x, 0, z); l.rotation.y = ry; st.add(l);
    l.add(cyl(0.07, 0.11, 4.4, M.bark, 0, 2.2, 0, 10));
    const arm = cyl(0.045, 0.045, 1.2, M.bark, 0.5, 4.35, 0, 8);
    arm.rotation.z = Math.PI / 2 - 0.22; l.add(arm);
    l.add(mesh(new THREE.ConeGeometry(0.42, 0.38, 6), M.roof, 1.02, 4.46, 0));
    l.add(flat(sphere(0.14, M.bulb, 1.02, 4.22, 0, 12, 9)));
    l.add(cyl(0.16, 0.2, 0.34, M.darkMetal, 1.02, 4.22, 0, 10));
    colliders.push({ x, z, r: 0.35, h: 4.4 });
    if (real) {
      const pl = new THREE.PointLight(0xffc98a, 10, 24, 1.9);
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
    buildHoneyBomb(5, 30),            // ~20 m ahead of spawn, off to the side
    buildHoneyBomb(-24, 8),           // midfield west, by the giant hive
    buildHoneyBomb(25, -8),           // midfield east
    buildHoneyBomb(-8, -25),          // boss-area approach
  ];
  ammoCrates.forEach(c => root.add(c));
  explosives.forEach(e => root.add(e));

  const keepOut = [[0, 50, 6], [0, -38, 11],
    ...ammoCrates.map(c => [c.position.x, c.position.z, 3.5]),
    ...explosives.map(e => [e.position.x, e.position.z, 3.5])];
  const clearSpot = (x, z, pad) =>
    !(Math.abs(x) < 8.5 && z > -50 && z < 58) &&
    !keepOut.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr) &&
    !hitsCollider(x, z, pad);
  for (let i = 0, placed = 0; i < 340 && placed < 110; i++) { // grass / flowers / stones / honey
    const x = (rnd() * 2 - 1) * 80, z = (rnd() * 2 - 1) * 80;
    if (!clearSpot(x, z, 0.4)) continue;
    const r = rnd();
    if (r < 0.4) { // grass tuft
      const tuft = mesh(new THREE.ConeGeometry(0.32 + rnd() * 0.25, 0.55 + rnd() * 0.4, 8),
        rnd() < 0.5 ? M.grass : M.grassLight, x, 0.28, z);
      tuft.castShadow = false; st.add(tuft);
    } else if (r < 0.62) { // lone flower cluster
      for (let k = 0; k < 3; k++) {
        const head = ell(sphere(0.12, flowerMats[Math.floor(rnd() * flowerMats.length)],
          x + (rnd() - 0.5) * 0.7, 0.42, z + (rnd() - 0.5) * 0.7, 9, 7), 1, 0.62, 1);
        head.castShadow = false; st.add(head);
      }
      st.add(ell(sphere(0.4, M.grass, x, 0.14, z, 10, 7), 1.3, 0.45, 1.3));
    } else if (r < 0.8) { // stone with moss
      const s = 0.16 + rnd() * 0.36;
      const rock = ell(sphere(s, M.rock, x, s * 0.45, z, 9, 7), 1, 0.6, 0.8);
      rock.rotation.y = rnd() * 3; st.add(rock);
      st.add(ell(sphere(s * 0.8, M.grass, x, s * 0.78, z, 9, 7), 1, 0.4, 0.8));
    } else if (r < 0.92) { // small honey puddle
      const puddle = flat(mesh(new THREE.CircleGeometry(0.7 + rnd() * 0.8, 20),
        rnd() < 0.5 ? M.honey : M.honeyLight, x, 0.04, z));
      puddle.rotation.x = -Math.PI / 2; puddle.scale.y = 0.65; st.add(puddle);
    } else { // fallen log with moss
      const log = cyl(0.16, 0.2, 1.4 + rnd(), M.bark, x, 0.18, z, 9);
      log.rotation.set(0, rnd() * Math.PI, Math.PI / 2); st.add(log);
      const moss = cyl(0.17, 0.17, 1.2, M.grass, x, 0.34, z, 9);
      moss.rotation.copy(log.rotation); moss.scale.set(1, 1, 0.45); st.add(moss);
    }
    placed++;
  }
  // drifting pollen motes in daylight (static points, 1 draw call)
  {
    const n = 140, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (rnd() - 0.5) * 150;
      pos[i * 3 + 1] = 0.5 + rnd() * 3.4;
      pos[i * 3 + 2] = (rnd() - 0.5) * 150;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xf2d88a,
      size: 0.13, transparent: true, opacity: 0.55, depthWrite: false }));
    pts.frustumCulled = false; pts.userData.noMerge = true; st.add(pts);
  }

  st.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  distinctLayout(5, st, colliders); // distinct layout layer
  mergeByMaterial(st);
  return { group: root, explosives, ammoCrates, lampLights, colliders, bounds: 83.5 };
}
