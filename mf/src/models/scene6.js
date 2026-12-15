// Stage 6 full map (176x176, same size as stages 1-5): scorched earth under
// a giant red sun — dictator palace with steps to the north, giant pig
// statues, red banners, watchtowers, barbed-wire fences, dead trees, bone
// piles, lava trenches, cracked arena with glowing fissures, sandbags and
// altar midfield. Player spawn z=50, boss z=-38. Static geometry merged by
// material; ammo crates + sun oil tanks stay separate for gameplay.
// All daytime (blazing sun, never night), reflection restrained.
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

// sun oil tank explosive: scorched steel tank, red hazard band, glowing sun
// emblem, heat shimmer pillar + ground ring (visible from spawn). Same
// gameplay contract as stage 1 barrels (hp 30, 400 center damage).
let _tankMats = null;
export function buildSunOilTank(x, z) {
  if (!_tankMats) _tankMats = {
    steel: pbr('rustmetal', { rx: 1.6, ry: 1.2, bump: 0.7, color: 0x8a5a48 }),
    band: new THREE.MeshStandardMaterial({ color: 0xc03028, roughness: 0.45,
      emissive: 0x7a1408, emissiveIntensity: 0.65 }),
    sun: new THREE.MeshStandardMaterial({ color: 0xffa02a, roughness: 0.35,
      emissive: 0xc85a06, emissiveIntensity: 1.1, envMapIntensity: 0.5 }),
    ring: new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true,
      opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }),
    pillar: new THREE.MeshBasicMaterial({ color: 0xffb03a, transparent: true,
      opacity: 0.08, side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false }),
  };
  const g = group(x, 0, z);
  g.add(cyl(0.62, 0.68, 1.5, _tankMats.steel, 0, 0.78, 0, 22));
  g.add(ell(sphere(0.62, _tankMats.steel, 0, 1.52, 0, 20, 12), 1, 0.42, 1));
  g.add(cyl(0.64, 0.64, 0.26, _tankMats.band, 0, 0.82, 0, 22));
  for (const y of [0.32, 1.3]) {
    const rib = torus(0.65, 0.035, MAT.darkMetal, 0, y, 0);
    rib.rotation.x = Math.PI / 2; g.add(rib);
  }
  // glowing sun emblem on the tank front
  const emblem = group(0, 0.82, 0.64); g.add(emblem);
  const disc = cyl(0.24, 0.24, 0.07, _tankMats.sun, 0, 0, 0, 20);
  disc.rotation.x = Math.PI / 2; disc.castShadow = false; emblem.add(disc);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const ray = mesh(new THREE.ConeGeometry(0.055, 0.2, 6), _tankMats.sun,
      Math.sin(a) * 0.33, Math.cos(a) * 0.33, 0);
    ray.rotation.z = -a; ray.castShadow = false; emblem.add(ray);
  }
  g.add(cyl(0.09, 0.11, 0.3, MAT.darkMetal, 0.3, 1.72, 0.15, 10)); // filler cap
  const valve = torus(0.14, 0.035, _tankMats.band, -0.34, 1.62, 0.2);
  valve.rotation.x = Math.PI / 2; g.add(valve);
  for (const s of [-1, 1]) g.add(rbox(0.14, 0.24, 0.7, 0.03, MAT.darkMetal, 0.42 * s, 0.09, 0));
  const ring = mesh(new THREE.RingGeometry(1.0, 1.26, 40), _tankMats.ring.clone(), 0, 0.03, 0);
  ring.rotation.x = -Math.PI / 2; ring.castShadow = false; ring.receiveShadow = false; g.add(ring);
  const pillar = mesh(new THREE.CylinderGeometry(0.34, 0.6, 7, 18, 1, true),
    _tankMats.pillar, 0, 3.5, 0);
  pillar.castShadow = false; pillar.receiveShadow = false; g.add(pillar);
  g.userData = { explosive: true, marker: null, ring, radius: 10, damage: 400, hp: 30 };
  return g;
}

export function buildScene6() {
  const root = group();
  const st = group(); root.add(st);
  const colliders = [];
  const rnd = mulberry32(20261219);
  const M = {
    ground: pbr('ground', { rx: 22, ry: 22, bump: 0.8, env: 0.16, color: 0x8a6a58 }),
    apron: pbr('ground', { rx: 40, ry: 40, bump: 0.6, env: 0.12, color: 0x7d5f4e }),
    packed: pbr('ground', { rx: 14, ry: 14, bump: 0.6, env: 0.18, color: 0xa07a5c }),
    brick: pbr('brick', { rx: 8, ry: 2.4, bump: 1.1, color: 0xb08a76 }),
    brickBig: pbr('brick', { rx: 16, ry: 3.2, bump: 0.9, color: 0xae9684 }),
    brickWall: pbr('brick', { rx: 28, ry: 1.6, bump: 0.8, color: 0xa0846e }),
    conc: MAT.concrete,
    rust: MAT.rustMetal,
    wood: MAT.wood,
    woodDark: pbr('wood', { rx: 2, ry: 2, bump: 0.8, color: 0x6e5138 }),
    glass: MAT.glassDark,
    darkMetal: MAT.darkMetal,
    sandbag: MAT.sandbag,
    bulb: new THREE.MeshStandardMaterial({ color: 0xffe2b8, emissive: 0xffb45e, emissiveIntensity: 0.9 }),
    lava: new THREE.MeshStandardMaterial({ color: 0xd84e10, roughness: 0.4,
      emissive: 0xa83a06, emissiveIntensity: 1.15, envMapIntensity: 0.3 }),
    lavaHot: new THREE.MeshStandardMaterial({ color: 0xffa02a, roughness: 0.35,
      emissive: 0xd86a08, emissiveIntensity: 1.5, envMapIntensity: 0.3 }),
    scorched: new THREE.MeshStandardMaterial({ color: 0x3d2c26, roughness: 0.96, envMapIntensity: 0.12 }),
    charred: new THREE.MeshStandardMaterial({ color: 0x2a201c, roughness: 1, envMapIntensity: 0.08 }),
    bark: pbr('wood', { rx: 1.5, ry: 3, bump: 1.1, color: 0x5c4632 }),
    rock: new THREE.MeshStandardMaterial({ color: 0x6e5a4e, roughness: 0.95, envMapIntensity: 0.16 }),
    bone: MAT.bone,
    dark: new THREE.MeshStandardMaterial({ color: 0x201812, roughness: 1 }),
    redCloth: new THREE.MeshStandardMaterial({ color: 0xa81e12, roughness: 0.9, envMapIntensity: 0.16 }),
    gold: MAT.gold,
    statue: new THREE.MeshStandardMaterial({ color: 0x9a8a7a, roughness: 0.85, envMapIntensity: 0.2 }),
    statueDark: new THREE.MeshStandardMaterial({ color: 0x77685a, roughness: 0.9, envMapIntensity: 0.16 }),
    glow: new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true,
      opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }),
    lineY: new THREE.MeshBasicMaterial({ color: 0xd8a83a, transparent: true,
      opacity: 0.35, depthWrite: false }),
    arenaRing: new THREE.MeshBasicMaterial({ color: 0xc84e18, transparent: true,
      opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    roof: new THREE.MeshStandardMaterial({ color: 0x7a3a28, roughness: 0.88, envMapIntensity: 0.18 }),
    far: new THREE.MeshStandardMaterial({ color: 0x9a7c66, roughness: 0.95, envMapIntensity: 0.12 }),
    dryGrass: new THREE.MeshStandardMaterial({ color: 0xb09a5c, roughness: 0.95, envMapIntensity: 0.14 }),
  };
  const flat = m => { m.castShadow = false; return m; };

  // 文革标语（场景美术，中英模式保留中文；反讽向）
  function slogan(text, x, y, z, w, ry, style) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192;
    const c = cv.getContext('2d');
    const red = style === 'banner', sign = style === 'sign';
    c.fillStyle = red ? '#a81e12' : sign ? '#5c3a1e' : '#e8ddc8'; c.fillRect(0, 0, 1024, 192);
    let seed = text.length * 7919 + Math.round(x * 13 + z * 7);
    const rnd2 = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 340; i++) { // dust / scorch stains
      c.fillStyle = `rgba(${sign ? '240,210,160' : red ? '50,14,8' : '150,110,80'},${0.05 + rnd2() * 0.22})`;
      c.fillRect(rnd2() * 1024, rnd2() * 192, 8 + rnd2() * 110, 3 + rnd2() * 28);
    }
    for (let i = 0; i < 18; i++) { // charred streaks from the top
      c.fillStyle = `rgba(30,18,12,${0.15 + rnd2() * 0.3})`;
      const sx = rnd2() * 1024, len = 30 + rnd2() * 110;
      c.fillRect(sx, 0, 3 + rnd2() * 7, len);
    }
    if (red || sign) { c.strokeStyle = sign ? 'rgba(246,220,170,.6)' : 'rgba(255,230,190,.75)';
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
  // sun emblem disc prop (palace / altar / statues), facing +Z of its group
  function sunEmblem(parent, x, y, z, R, mat = M.gold, coreMat = M.lavaHot) {
    const g = group(x, y, z); parent.add(g);
    const disc = cyl(R, R, R * 0.3, mat, 0, 0, 0, 24);
    disc.rotation.x = Math.PI / 2; g.add(disc);
    const rim = torus(R, R * 0.13, mat, 0, 0, R * 0.1); g.add(rim);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, len = R * (i % 2 ? 0.6 : 0.92);
      const ray = mesh(new THREE.ConeGeometry(R * 0.16, len, 7), mat,
        Math.sin(a) * (R + len * 0.32), Math.cos(a) * (R + len * 0.32), 0);
      ray.rotation.z = -a; g.add(ray);
    }
    const core = sphere(R * 0.5, coreMat, 0, 0, R * 0.2, 16, 12);
    core.castShadow = false; g.add(core);
    return g;
  }

  // ground 176x176 scorched earth + apron + avenues + cracked arena
  const ground = flat(mesh(new THREE.PlaneGeometry(176, 176), M.ground, 0, 0, 0));
  ground.rotation.x = -Math.PI / 2; st.add(ground);
  const apron = flat(mesh(new THREE.CircleGeometry(175, 48), M.apron, 0, -0.04, 0));
  apron.rotation.x = -Math.PI / 2; st.add(apron);
  st.add(flat(rbox(16, 0.04, 144, 0.02, M.packed, 0, 0.01, 14)));
  for (const z of [10, -24]) st.add(flat(rbox(124, 0.03, 13, 0.02, M.packed, 0, 0.008, z)));
  for (const s of [-1, 1]) st.add(flat(rbox(0.45, 0.05, 96, 0.02, M.scorched, 7.4 * s, 0.03, 12)));
  // boss arena: scorched disc, glowing lava fissures radiating out
  const arena = flat(mesh(new THREE.CircleGeometry(17, 44), M.scorched, 0, 0.028, -38));
  arena.rotation.x = -Math.PI / 2; st.add(arena);
  const ar = flat(mesh(new THREE.RingGeometry(16.4, 17, 56), M.arenaRing, 0, 0.04, -38));
  ar.rotation.x = -Math.PI / 2; ar.receiveShadow = false; st.add(ar);
  const pool = flat(mesh(new THREE.CircleGeometry(8.5, 40), M.charred, 0, 0.05, -38));
  pool.rotation.x = -Math.PI / 2; pool.scale.y = 0.82; st.add(pool);
  for (let i = 0; i < 9; i++) { // lava fissures
    const a = i / 9 * Math.PI * 2 + 0.4;
    const fiss = flat(rbox(11 + (i % 3) * 2.5, 0.03, 0.5, 0.01,
      i % 2 ? M.lava : M.lavaHot, Math.cos(a) * 7.5, 0.065, -38 + Math.sin(a) * 6.2));
    fiss.rotation.y = -a; fiss.receiveShadow = false; st.add(fiss);
    const branch = flat(rbox(4.5, 0.03, 0.32, 0.01, M.lava,
      Math.cos(a + 0.5) * 11, 0.06, -38 + Math.sin(a + 0.5) * 9.5));
    branch.rotation.y = -a - 0.7; branch.receiveShadow = false; st.add(branch);
  }
  for (let i = 0; i < 12; i++) { // cracked slabs ringing the arena
    const a = i / 12 * Math.PI * 2 + 0.26;
    const slab = flat(cyl(1.7, 1.9, 0.14, i % 2 ? M.rock : M.scorched,
      Math.cos(a) * 14.2, 0.07, -38 + Math.sin(a) * 14.2, 7));
    slab.rotation.y = a; st.add(slab);
  }
  const sr = flat(mesh(new THREE.RingGeometry(1.7, 2.0, 40), M.lineY, 0, 0.06, 50));
  sr.rotation.x = -Math.PI / 2; sr.receiveShadow = false; st.add(sr);

  // giant red sun low in the northern sky (daytime glare kept restrained)
  {
    const sunDiscMesh = new THREE.Mesh(new THREE.CircleGeometry(26, 40),
      new THREE.MeshBasicMaterial({ color: 0xe8541e, fog: false, transparent: true, opacity: 0.92 }));
    sunDiscMesh.position.set(-18, 62, -235); sunDiscMesh.userData.noMerge = true; st.add(sunDiscMesh);
    const sunCore = new THREE.Mesh(new THREE.CircleGeometry(19, 40),
      new THREE.MeshBasicMaterial({ color: 0xf58a2a, fog: false, transparent: true, opacity: 0.95 }));
    sunCore.position.set(-18, 62, -234); sunCore.userData.noMerge = true; st.add(sunCore);
    const halo = new THREE.Mesh(new THREE.RingGeometry(27, 34, 48),
      new THREE.MeshBasicMaterial({ color: 0xf2a03a, fog: false, transparent: true,
        opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    halo.position.set(-18, 62, -236); halo.userData.noMerge = true; st.add(halo);
  }

  // dead trees (bare branches, charred)
  function deadTree(x, z, s, ry, collide = true) {
    const t = group(x, 0, z); t.rotation.y = ry; st.add(t);
    t.add(cyl(0.22 * s, 0.48 * s, 3.4 * s, M.charred, 0, 1.7 * s, 0, 10));
    t.add(ell(sphere(0.85 * s, M.scorched, 0, 0.2, 0, 11, 8), 1.3, 0.4, 1.3));
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + 0.4;
      const br = cyl(0.04 * s, 0.13 * s, (2.2 + (i % 3) * 0.5) * s, M.charred,
        Math.cos(a) * 0.95 * s, 4.0 * s, Math.sin(a) * 0.95 * s, 7);
      br.rotation.set(Math.sin(a) * 0.85, 0, -Math.cos(a) * 0.85);
      t.add(br);
      const tw = cyl(0.02 * s, 0.05 * s, 1.3 * s, M.charred,
        Math.cos(a) * 1.85 * s, 5.0 * s, Math.sin(a) * 1.85 * s, 6);
      tw.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1);
      t.add(tw);
    }
    if (collide) colliders.push({ x, z, r: 0.8 * s, h: 6.2 * s });
  }
  const treeSpots = [[-17, 36, 1.15], [18, 30, 1.0], [-21, 8, 1.25], [22, -4, 1.1],
    [-18, -18, 1.05], [19, -24, 1.2], [-33, 50, 1.3], [35, 46, 1.15],
    [-39, -32, 1.25], [41, -36, 1.1], [-50, 18, 1.35], [52, 14, 1.3],
    [-27, -48, 1.2], [29, -50, 1.25], [-62, -22, 1.4], [64, -18, 1.35],
    [-45, 64, 1.3], [47, 66, 1.25], [-13, 54, 0.95], [14, 56, 1.0],
    [-44, -52, 1.3], [46, -54, 1.25], [-70, 44, 1.4], [71, 40, 1.35]];
  treeSpots.forEach(([x, z, s]) => deadTree(x, z, s, rnd() * 3, true));

  // scorched buildings / barracks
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
      }
      const ridge = cyl(0.2, 0.2, w + 0.9, M.roof, 0, h + d * 0.23 + 0.1, 0, 12);
      ridge.rotation.z = Math.PI / 2; b.add(ridge);
      b.add(rbox(0.8, 1.8, 0.8, 0.06, M.brick, w * 0.3, h + d * 0.2 + 0.6, 0));
      b.add(rbox(1.0, 0.22, 1.0, 0.06, M.conc, w * 0.3, h + d * 0.2 + 1.55, 0));
    }
    const nWin = Math.max(2, Math.floor(w / 4.2));
    for (let i = 0; i < nWin; i++) {
      const wx = -w / 2 + (i + 0.5) * (w / nWin);
      if (Math.abs(wx - w * 0.3) < 1.6) continue;
      b.add(flat(rbox(1.3, 2.0, 0.14, 0.45, M.glass, wx, h * 0.62, d / 2 + 0.05)));
      b.add(torus(0.68, 0.1, M.conc, wx, h * 0.62 + 0.95, d / 2 + 0.07, Math.PI));
      b.add(rbox(1.5, 0.16, 0.3, 0.05, M.conc, wx, h * 0.62 - 1.05, d / 2 + 0.12));
      // scorch streak under each window
      const streak = rbox(0.7, h * 0.34, 0.08, 0.04, M.charred, wx, h * 0.4, d / 2 + 0.08);
      streak.castShadow = false; b.add(streak);
    }
    b.add(rbox(1.9, 3.1, 0.16, 0.6, M.wood, w * 0.3, 1.55, d / 2 + 0.06));
    // red banner hanging on the facade
    const banner = rbox(1.6, h * 0.62, 0.1, 0.04, M.redCloth, -w * 0.36, h * 0.6, d / 2 + 0.14);
    banner.castShadow = false; b.add(banner);
    sunEmblem(b, -w * 0.36, h * 0.82, d / 2 + 0.22, 0.42);
    const side = Math.abs(Math.sin(ry)) > 0.5;
    colliders.push({ x, z, hw: (side ? d : w) / 2 + 0.2, hd: (side ? w : d) / 2 + 0.2, h: h + 2 });
    return b;
  }

  // giant pig statue (stone, sun emblem on belly, crown)
  function pigStatue(parent, x, z, s, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; parent.add(g);
    g.add(rbox(3.4 * s, 1.1 * s, 3.4 * s, 0.1, M.conc, 0, 0.55 * s, 0));
    g.add(rbox(2.8 * s, 0.5 * s, 2.8 * s, 0.08, M.statueDark, 0, 1.3 * s, 0));
    const bodyM = ell(sphere(1.25 * s, M.statue, 0, 2.9 * s, -0.1 * s, 20, 15), 0.92, 1.12, 0.95);
    g.add(bodyM);
    g.add(ell(sphere(0.85 * s, M.statue, 0, 2.55 * s, 0.62 * s, 16, 12), 0.85, 1.0, 0.7)); // belly
    sunEmblem(g, 0, 2.6 * s, 1.28 * s, 0.42 * s);
    for (const sd of [-1, 1]) { // arms raised in salute / holding banner pole
      const arm = capsule(0.3 * s, 0.9 * s, M.statue, 1.25 * sd * s, 3.6 * s, 0.1 * s);
      arm.rotation.z = -0.7 * sd; g.add(arm);
      const leg = capsule(0.36 * s, 0.7 * s, M.statueDark, 0.55 * sd * s, 1.75 * s, 0.05 * s);
      g.add(leg);
      const ear = mesh(new THREE.ConeGeometry(0.3 * s, 0.7 * s, 10), M.statue,
        0.52 * sd * s, 5.15 * s, -0.05 * s);
      ear.scale.set(1, 1, 0.45); ear.rotation.z = -0.5 * sd; g.add(ear);
    }
    g.add(ell(sphere(0.72 * s, M.statue, 0, 4.55 * s, 0.12 * s, 20, 15), 1, 0.94, 0.98)); // head
    const snout = cyl(0.3 * s, 0.34 * s, 0.3 * s, M.statueDark, 0, 4.42 * s, 0.85 * s, 18);
    snout.rotation.x = Math.PI / 2 - 0.12; snout.scale.set(1.15, 1, 1); g.add(snout);
    for (const sd of [-1, 1]) {
      g.add(sphere(0.09 * s, M.dark, 0.14 * sd * s, 4.46 * s, 1.0 * s, 10, 8));
      g.add(sphere(0.11 * s, M.lavaHot, 0.3 * sd * s, 4.78 * s, 0.72 * s, 11, 8)); // glowing eyes
      const tusk = mesh(new THREE.ConeGeometry(0.07 * s, 0.6 * s, 9), M.bone,
        0.42 * sd * s, 4.15 * s, 0.7 * s);
      tusk.rotation.set(-0.35, 0, -0.3 * sd); g.add(tusk);
    }
    const crownBand = cyl(0.46 * s, 0.5 * s, 0.3 * s, M.gold, 0, 5.28 * s, 0.02 * s, 18);
    crownBand.scale.set(1, 1, 0.92); g.add(crownBand);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      const spike = mesh(new THREE.ConeGeometry(0.09 * s, (i % 2 ? 0.34 : 0.52) * s, 8), M.gold,
        Math.sin(a) * 0.46 * s, 5.62 * s, 0.02 * s + Math.cos(a) * 0.42 * s);
      spike.rotation.set(Math.cos(a) * 0.22, 0, -Math.sin(a) * 0.22); g.add(spike);
    }
    return g;
  }

  // north dictator palace: facade + steps + sun emblem + pig statues
  const palace = group(0, 0, -66); st.add(palace);
  palace.add(rbox(54, 12, 12, 0.12, M.brickBig, 0, 6, 0));
  palace.add(rbox(54.5, 1.0, 12.5, 0.08, M.conc, 0, 0.5, 0));
  palace.add(rbox(54.6, 0.55, 12.6, 0.1, M.gold, 0, 12.05, 0));
  for (const s of [-1, 1]) {
    const slab = rbox(55.5, 0.2, 7.8, 0.09, M.roof, 0, 13.4, 3.2 * s);
    slab.rotation.x = 0.42 * s; palace.add(slab);
    palace.add(cyl(3.1, 3.4, 15, M.brick, 26.5 * s, 7.5, 5.2, 20));
    palace.add(mesh(new THREE.ConeGeometry(3.7, 2.8, 20), M.roof, 26.5 * s, 16.3, 5.2));
    sunEmblem(palace, 26.5 * s, 17.9, 5.2, 0.85);
    for (const wx of [7, 10.8, 14.6, 18.4, 22.2]) {
      palace.add(flat(rbox(1.6, 3.2, 0.15, 0.55, M.glass, wx * s, 7.4, 6.05)));
      palace.add(torus(0.85, 0.13, M.conc, wx * s, 8.95, 6.08, Math.PI));
    }
    // tall red banners flanking the door
    const banner = rbox(2.2, 8.6, 0.12, 0.05, M.redCloth, 5.2 * s, 6.4, 6.18);
    banner.castShadow = false; palace.add(banner);
    sunEmblem(palace, 5.2 * s, 9.6, 6.3, 0.62);
    pigStatue(palace, 11 * s, 9.5, 1.15, -0.14 * s);
    colliders.push({ x: 11 * s, z: -56.5, r: 2.4, h: 7.2 });
  }
  sunEmblem(palace, 0, 14.6, 2.5, 2.3); // giant sun over the palace
  palace.add(flat(mesh(new THREE.PlaneGeometry(7.6, 7.2), M.dark, 0, 3.6, 6.04)));
  palace.add(torus(3.85, 0.4, M.conc, 0, 7.15, 6.1, Math.PI));
  const pGlow = flat(mesh(new THREE.PlaneGeometry(6.9, 6.6), M.glow, 0, 3.4, 6.12));
  pGlow.receiveShadow = false; palace.add(pGlow);
  for (const s of [-1, 1]) palace.add(rbox(0.55, 7.2, 0.55, 0.12, M.conc, 4.05 * s, 3.6, 6.1));
  // palace steps down to the arena (boss entrance leaps from here)
  for (let i = 0; i < 5; i++)
    palace.add(rbox(15 - i * 0.7, 0.42, 1.5, 0.06, i % 2 ? M.conc : M.statueDark,
      0, 0.21 + i * 0.42, 11.6 - i * 1.35));
  for (const s of [-1, 1]) { // braziers on the steps
    palace.add(cyl(0.32, 0.5, 1.3, M.darkMetal, 8.6 * s, 0.65, 10.6, 12));
    const flame = ell(sphere(0.42, M.lavaHot, 8.6 * s, 1.55, 10.6, 13, 10), 1, 1.35, 1);
    flame.castShadow = false; palace.add(flame);
    colliders.push({ x: 8.6 * s, z: -55.4, r: 0.8, h: 2.0 });
  }
  colliders.push({ x: 0, z: -66, hw: 27.4, hd: 6.4, h: 19 });
  colliders.push({ x: 0, z: -57.5, hw: 7.6, hd: 3.4, h: 2.2 });
  slogan('太阳行宫', 0, 10.7, -59.8, 17, 0, 'sign');
  slogan('太阳永不落', -15.5, 10.7, -59.8, 15, 0, 'banner');
  slogan('肥猪万岁', 15.5, 10.7, -59.8, 15, 0, 'banner');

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
  slogan('太阳永不落', -50, 6.6, -45.85, 20, 0, 'banner');
  slogan('肥猪万岁', 50, 6.6, -45.85, 20, 0, 'wall');
  slogan('忠于太阳忠于肥猪', -54.85, 7.0, -4, 20, Math.PI / 2, 'banner');
  slogan('自力更生艰苦奋斗', 54.85, 6.6, 10, 20, -Math.PI / 2, 'wall');
  slogan('星星之火可以燎原', -48.85, 6.4, 40, 18, Math.PI / 2, 'wall');
  slogan('革命无罪造反有理', 48.85, 6.4, 40, 18, -Math.PI / 2, 'wall');
  slogan('卫兵营房', -28.85, 5.2, 24, 11, Math.PI / 2, 'sign');
  slogan('烈日油库', 30.85, 5.2, -2, 11, -Math.PI / 2, 'sign');
  slogan('太阳归公', -28.85, 4.2, -30, 11, Math.PI / 2, 'wall');
  slogan('打倒肥猪', 30.85, 4.2, -30, 11, -Math.PI / 2, 'banner');

  // watchtowers + oil storage tanks at edges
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
    const banner = rbox(1.3, 3.2, 0.1, 0.04, M.redCloth, 1.9, h + 0.4, 2.85);
    banner.castShadow = false; t.add(banner);
    sunEmblem(t, 1.9, h + 1.5, 2.95, 0.34);
    colliders.push({ x, z, r: 3.2, h: h + 6 });
  }
  watchTower(-76, -66, 11); watchTower(76, -66, 10);
  watchTower(-77, 73, 10); watchTower(77, 73, 11);
  function oilTank(x, z, r, h) {
    st.add(cyl(r, r + 0.25, h, M.rust, x, h / 2, z, 20));
    st.add(mesh(new THREE.ConeGeometry(r + 0.35, r * 0.85, 20), M.roof, x, h + r * 0.42, z));
    for (const f of [0.25, 0.5, 0.75]) {
      const rib = torus(r + 0.06, 0.08, M.darkMetal, x, h * f, z);
      rib.rotation.x = Math.PI / 2; st.add(rib);
    }
    sunEmblem(st, x, h * 0.62, z + r + 0.14, r * 0.34);
    const streak = rbox(0.55, h * 0.5, 0.1, 0.05, M.charred, x + r * 0.5, h * 0.6, z + r * 0.88);
    streak.castShadow = false; st.add(streak);
    colliders.push({ x, z, r: r + 0.3, h: h + r });
  }
  oilTank(-67, -73, 3.6, 16); oilTank(67, -73, 3.6, 15);
  oilTank(-52, 62, 3.2, 14); oilTank(52, -62, 3.2, 14);

  // perimeter wall + south gate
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
    pigStatue(st, 9.5 * s, 82.5, 0.8, Math.PI - 0.15 * s);
    colliders.push({ x: 9.5 * s, z: 82.5, r: 1.8, h: 5.2 });
  }
  st.add(torus(5.6, 0.34, M.conc, 0, 6.2, 86, Math.PI));
  sunEmblem(st, 0, 8.6, 85.6, 1.15).rotation.y = Math.PI;
  slogan('太阳行宫', 0, 7.6, 85.3, 13, Math.PI, 'sign');
  slogan('太阳永不落', -42, 3.1, -85.3, 24, 0, 'wall');
  slogan('肥猪万岁', 42, 3.1, -85.3, 24, 0, 'banner');

  // distant backdrop: scorched hills, far silhouettes, dead-tree ring
  function hill(x, z, r, h) {
    const m = mesh(new THREE.ConeGeometry(r, h, 9), M.far, x, h / 2 - 1, z);
    m.rotation.y = rnd() * 3; st.add(m);
    const top = mesh(new THREE.ConeGeometry(r * 0.42, h * 0.4, 9), M.scorched, x, h * 0.8 - 1, z);
    top.rotation.y = m.rotation.y; st.add(top);
  }
  hill(-70, -128, 46, 40); hill(10, -142, 56, 48); hill(82, -124, 42, 36);
  hill(-128, -40, 44, 38); hill(-124, 52, 40, 32);
  hill(128, -28, 46, 40); hill(124, 60, 40, 34);
  hill(-64, 128, 44, 36); hill(70, 130, 48, 38);
  function farBuilding(x, z, w, h, ry) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    b.add(rbox(w, h, w * 0.8, 0.1, M.far, 0, h / 2, 0));
    const roof = mesh(new THREE.ConeGeometry(w * 0.72, h * 0.42, 4), M.roof, 0, h + h * 0.2, 0);
    roof.rotation.y = Math.PI / 4; b.add(roof);
    sunEmblem(b, 0, h * 0.62, w * 0.42, w * 0.14);
  }
  farBuilding(-108, -78, 20, 15, 0.4); farBuilding(104, -84, 24, 17, -0.3);
  farBuilding(-112, 30, 18, 13, 1.2); farBuilding(112, 44, 20, 14, -1.1);
  farBuilding(-40, -116, 22, 16, 0.1); farBuilding(52, 116, 20, 14, 3.0);
  farBuilding(-58, 112, 18, 12, 2.8);
  for (let i = 0; i < 30; i++) {
    const a = i / 30 * Math.PI * 2 + rnd() * 0.18;
    const d = 100 + rnd() * 24;
    deadTree(Math.cos(a) * d, Math.sin(a) * d, 1.5 + rnd() * 0.7, rnd() * 3, false);
  }

  // ---------- midfield themed cover ----------
  function altar(x, z, s, ry) { // sun altar: stepped stone + emblem + braziers
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(rbox(4.6 * s, 0.5, 4.6 * s, 0.08, M.statueDark, 0, 0.25, 0));
    g.add(rbox(3.6 * s, 0.5, 3.6 * s, 0.08, M.statue, 0, 0.75, 0));
    g.add(rbox(2.4 * s, 1.1, 2.4 * s, 0.08, M.statueDark, 0, 1.55, 0));
    sunEmblem(g, 0, 3.1 * s, 0, 0.85 * s);
    g.add(cyl(0.14 * s, 0.2 * s, 1.1, M.darkMetal, 0, 2.45, 0, 10));
    for (const sd of [-1, 1]) {
      g.add(cyl(0.26, 0.42, 1.0, M.darkMetal, 1.9 * sd * s, 0.5, 1.6 * s, 11));
      const flame = ell(sphere(0.34, M.lavaHot, 1.9 * sd * s, 1.25, 1.6 * s, 12, 9), 1, 1.35, 1);
      flame.castShadow = false; g.add(flame);
    }
    colliders.push({ x, z, r: 2.5 * s, h: 4.2 * s });
  }
  altar(-26, 14, 1.1, 0.5); altar(26, 38, 1.0, -0.6);
  altar(-26, -24, 0.95, 0.9); altar(27, -20, 1.0, -0.8);

  function bonePile(x, z, ry) { // skulls, ribs, long bones
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(ell(sphere(1.15, M.scorched, 0, 0.18, 0, 13, 9), 1.25, 0.4, 1.1));
    for (let i = 0; i < 4; i++) { // skulls
      const sx = (rnd() - 0.5) * 1.9, sz = (rnd() - 0.5) * 1.6;
      g.add(ell(sphere(0.3, M.bone, sx, 0.42, sz, 13, 10), 0.9, 1, 1.05));
      g.add(ell(sphere(0.2, M.bone, sx, 0.24, sz + 0.2, 11, 8), 0.85, 0.6, 0.9));
      for (const sd of [-1, 1])
        g.add(sphere(0.07, M.dark, sx + 0.11 * sd, 0.46, sz + 0.26, 9, 7));
    }
    for (let i = 0; i < 5; i++) { // rib arcs
      const rib = torus(0.75 - i * 0.07, 0.05, M.bone, -0.7 + i * 0.34, 0.12, -0.3, Math.PI);
      rib.rotation.y = Math.PI / 2; g.add(rib);
    }
    for (let i = 0; i < 6; i++) { // long bones
      const bone = capsule(0.06, 0.85, M.bone, (rnd() - 0.5) * 2.2, 0.16, (rnd() - 0.5) * 1.8);
      bone.rotation.set(Math.PI / 2, 0, rnd() * 3); g.add(bone);
      g.add(sphere(0.1, M.bone, bone.position.x + 0.4, 0.16, bone.position.z, 9, 7));
    }
    colliders.push({ x, z, r: 1.6, h: 1.1 });
  }
  bonePile(-14, 34, 0.4); bonePile(15, 28, -0.5); bonePile(-18, 6, 0.9);
  bonePile(19, -12, -0.7); bonePile(-16, -22, 0.3); bonePile(17, -32, -0.3);
  bonePile(-30, 50, 1.1); bonePile(31, 46, -0.9);

  function lavaTrench(x, z, ry, len = 9) { // cracked channel with lava flow
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const channel = flat(rbox(len, 0.1, 1.7, 0.04, M.charred, 0, 0.05, 0));
    g.add(channel);
    const flow = flat(rbox(len - 0.6, 0.06, 1.05, 0.03, M.lava, 0, 0.11, 0));
    flow.receiveShadow = false; g.add(flow);
    for (let i = 0; i < 6; i++) { // hot spots + cracked slabs along the banks
      const bx = -len / 2 + (i + 0.5) * len / 6;
      const hot = flat(mesh(new THREE.CircleGeometry(0.42, 16), M.lavaHot, bx, 0.15, (i % 2 ? 0.22 : -0.22)));
      hot.rotation.x = -Math.PI / 2; hot.receiveShadow = false; g.add(hot);
      for (const sd of [-1, 1]) {
        const slab = ell(sphere(0.55, M.rock, bx + (rnd() - 0.5) * 0.5, 0.3, 1.25 * sd, 10, 8),
          1.2, 0.62, 0.9);
        slab.rotation.y = rnd() * 3; g.add(slab);
      }
    }
    for (const s of [-1, 0, 1])
      colliders.push({ x: x + Math.cos(ry) * len / 3.2 * s, z: z - Math.sin(ry) * len / 3.2 * s,
        r: 1.35, h: 0.8 });
  }
  lavaTrench(-20, 44, 0.35); lavaTrench(21, 16, -0.5); lavaTrench(-23, -14, 0.8);
  lavaTrench(24, -34, -0.35); lavaTrench(-38, 30, 1.2); lavaTrench(40, 52, -0.9);

  function barbedWire(x, z, ry, len = 6) { // posts + coiled wire
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const n = Math.floor(len / 1.5);
    for (let i = 0; i <= n; i++) {
      const px = -len / 2 + i * (len / n);
      const post = cyl(0.06, 0.08, 1.5, M.darkMetal, px, 0.75, 0, 8);
      post.rotation.z = (i % 2 ? 0.08 : -0.08); g.add(post);
    }
    for (let i = 0; i < n * 3; i++) { // wire coils
      const px = -len / 2 + (i + 0.5) * len / (n * 3);
      const coil = torus(0.42, 0.022, M.darkMetal, px, 0.72, 0);
      coil.rotation.y = Math.PI / 2; coil.castShadow = false; g.add(coil);
      const coil2 = torus(0.34, 0.02, M.darkMetal, px, 1.12, 0);
      coil2.rotation.y = Math.PI / 2; coil2.castShadow = false; g.add(coil2);
    }
    for (const y of [0.45, 1.35]) {
      const wire = cyl(0.018, 0.018, len, M.darkMetal, 0, y, 0, 6);
      wire.rotation.z = Math.PI / 2; wire.castShadow = false; g.add(wire);
    }
    for (const s of [-1, 1])
      colliders.push({ x: x + Math.cos(ry) * len / 3 * s, z: z - Math.sin(ry) * len / 3 * s, r: 0.9, h: 1.5 });
  }
  barbedWire(-11, 42, 0.3); barbedWire(12, 36, -0.4); barbedWire(-13, 16, 0.8);
  barbedWire(14, 2, -0.7); barbedWire(-12, -14, 0.2); barbedWire(13, -26, -0.3);
  barbedWire(-26, 44, 1.0); barbedWire(27, 40, -0.9); barbedWire(-28, -20, 1.2);
  barbedWire(29, -34, -1.1);

  function rockCluster(x, z) {
    for (let i = 0; i < 5; i++) {
      const s = 0.55 + rnd() * 0.85;
      const rock = ell(sphere(s, i % 2 ? M.rock : M.scorched,
        x + (rnd() - 0.5) * 2.4, s * 0.45, z + (rnd() - 0.5) * 2.4, 11, 8), 1.15, 0.72, 0.95);
      rock.rotation.y = rnd() * 3; st.add(rock);
    }
    const fiss = flat(rbox(2.2, 0.03, 0.3, 0.01, M.lava, x, 0.06, z + 1.3));
    fiss.rotation.y = rnd() * 3; fiss.receiveShadow = false; st.add(fiss);
    colliders.push({ x, z, r: 1.7, h: 1.6 });
  }
  rockCluster(-20, 52); rockCluster(22, 44); rockCluster(-24, 22);
  rockCluster(25, -2); rockCluster(-21, -34); rockCluster(24, -28);
  rockCluster(-38, -16); rockCluster(40, -20); rockCluster(-36, 58); rockCluster(38, 56);

  function barrier(x, z, ry) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    b.add(rbox(2.7, 1.05, 0.55, 0.16, M.conc, 0, 0.55, 0));
    b.add(rbox(2.8, 0.16, 0.74, 0.06, M.conc, 0, 0.08, 0));
    b.add(rbox(2.72, 0.22, 0.58, 0.05, M.redCloth, 0, 0.92, 0));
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
    c.add(rbox(1.22, 0.14, 1.22, 0.05, M.woodDark, 0, 1.22, 0));
    c.add(rbox(0.92, 0.92, 0.92, 0.05, M.wood, 0.95, 0.46, 0.35));
    const top = rbox(0.85, 0.85, 0.85, 0.05, M.wood, -0.1, 1.68, -0.05);
    top.rotation.y = 0.4; c.add(top);
    colliders.push({ x, z, r: 1.35, h: 2.2 });
  }
  crateStack(-12, 48, 0.4); crateStack(12, 36, -0.3); crateStack(-27, -24, -0.6);
  crateStack(24, -28, 0.5); crateStack(-44, 30, 1.1); crateStack(46, -36, -0.8);
  crateStack(42, 54, -0.4); crateStack(-20, 60, 0.7);
  // extra pig statues watching the midfield
  pigStatue(st, -34, 2, 0.95, 0.7); colliders.push({ x: -34, z: 2, r: 2.0, h: 6.0 });
  pigStatue(st, 34, -44, 0.95, -0.7); colliders.push({ x: 34, z: -44, r: 2.0, h: 6.0 });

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
    buildSunOilTank(5, 30),            // ~20 m ahead of spawn, off to the side
    buildSunOilTank(-24, 8),           // midfield west, by the altar
    buildSunOilTank(25, -8),           // midfield east
    buildSunOilTank(-8, -25),          // boss-area approach
  ];
  ammoCrates.forEach(c => root.add(c));
  explosives.forEach(e => root.add(e));

  const hitsCollider = (x, z, pad) => colliders.some(c => c.r !== undefined
    ? Math.hypot(x - c.x, z - c.z) < c.r + pad
    : Math.abs(x - c.x) < c.hw + pad && Math.abs(z - c.z) < c.hd + pad);
  const keepOut = [[0, 50, 6], [0, -38, 11],
    ...ammoCrates.map(c => [c.position.x, c.position.z, 3.5]),
    ...explosives.map(e => [e.position.x, e.position.z, 3.5])];
  const clearSpot = (x, z, pad) =>
    !(Math.abs(x) < 8.5 && z > -50 && z < 58) &&
    !keepOut.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr) &&
    !hitsCollider(x, z, pad);
  for (let i = 0, placed = 0; i < 360 && placed < 115; i++) { // dry grass / stones / cracks / bones
    const x = (rnd() * 2 - 1) * 80, z = (rnd() * 2 - 1) * 80;
    if (!clearSpot(x, z, 0.4)) continue;
    const r = rnd();
    if (r < 0.38) { // dry grass tuft
      const tuft = mesh(new THREE.ConeGeometry(0.3 + rnd() * 0.24, 0.55 + rnd() * 0.4, 8),
        M.dryGrass, x, 0.28, z);
      tuft.castShadow = false; st.add(tuft);
    } else if (r < 0.6) { // scorched stone
      const s = 0.16 + rnd() * 0.36;
      const rock = ell(sphere(s, rnd() < 0.5 ? M.rock : M.scorched, x, s * 0.45, z, 9, 7), 1, 0.6, 0.8);
      rock.rotation.y = rnd() * 3; st.add(rock);
    } else if (r < 0.78) { // glowing crack
      const fiss = flat(rbox(1.4 + rnd() * 1.6, 0.03, 0.24, 0.01,
        rnd() < 0.5 ? M.lava : M.lavaHot, x, 0.05, z));
      fiss.rotation.y = rnd() * 3; fiss.receiveShadow = false; st.add(fiss);
    } else if (r < 0.9) { // lone bone / skull
      if (rnd() < 0.5) {
        st.add(ell(sphere(0.26, M.bone, x, 0.3, z, 12, 9), 0.9, 1, 1.05));
        st.add(sphere(0.06, M.dark, x + 0.1, 0.34, z + 0.22, 8, 6));
        st.add(sphere(0.06, M.dark, x - 0.1, 0.34, z + 0.22, 8, 6));
      } else {
        const bone = capsule(0.055, 0.8, M.bone, x, 0.14, z);
        bone.rotation.set(Math.PI / 2, 0, rnd() * 3); st.add(bone);
      }
    } else { // charred log
      const log = cyl(0.16, 0.2, 1.4 + rnd(), M.charred, x, 0.18, z, 9);
      log.rotation.set(0, rnd() * Math.PI, Math.PI / 2); st.add(log);
    }
    placed++;
  }
  // drifting heat motes / ash in daylight (static points, 1 draw call)
  {
    const n = 140, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (rnd() - 0.5) * 150;
      pos[i * 3 + 1] = 0.5 + rnd() * 3.6;
      pos[i * 3 + 2] = (rnd() - 0.5) * 150;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xe8b07a,
      size: 0.13, transparent: true, opacity: 0.5, depthWrite: false }));
    pts.frustumCulled = false; pts.userData.noMerge = true; st.add(pts);
  }

  st.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  distinctLayout(6, st, colliders); // distinct layout layer
  mergeByMaterial(st);
  return { group: root, explosives, ammoCrates, lampLights, colliders, bounds: 83.5 };
}
