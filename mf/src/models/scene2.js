// Stage 2 full map (176x176, same size as stage 1): old-industrial coffee
// roastery — brick factories, smoking chimneys, bean silos, rusty signs,
// dim windows. Restrained, not flashy. Player spawn z=50, boss z=-38,
// roastery hall facade z=-58. Static geometry merged by material; ammo
// crates + pressurized coffee tanks stay separate for gameplay.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT, pbr } from '../materials.js?v=20261215-1050';
import { sphere, cyl, lathe, ell, group, mesh, mergeByMaterial } from './helpers.js?v=20261215-1050';
import { buildAmmoCrate } from './scene1.js?v=20261215-1050';
import { distinctLayout } from './layouts.js?v=20261215-1050';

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

// pressurized coffee tank explosive: copper boiler, gauge, hazard band,
// ground ring + light pillar (visible from spawn). Same gameplay contract
// as stage 1 barrels (hp 30, 400 center damage, chain).
let _tankMats = null;
export function buildCoffeeTank(x, z) {
  if (!_tankMats) _tankMats = {
    copper: new THREE.MeshStandardMaterial({ color: 0x9a5c34, metalness: 0.8,
      roughness: 0.36, envMapIntensity: 0.7 }),
    band: new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.45,
      emissive: 0x8a5c00, emissiveIntensity: 0.55 }),
    dial: new THREE.MeshStandardMaterial({ color: 0xf2e8d2, roughness: 0.35 }),
    ring: new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true,
      opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }),
    pillar: new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true,
      opacity: 0.07, side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false }),
  };
  const g = group(x, 0, z);
  g.add(lathe([[0.02, 0.06], [0.42, 0.08], [0.52, 0.35], [0.54, 0.85],
    [0.46, 1.25], [0.28, 1.48], [0.02, 1.54]], _tankMats.copper, 0, 0, 0, 22));
  g.add(cyl(0.55, 0.55, 0.2, _tankMats.band, 0, 0.72, 0, 22));
  for (const y of [0.3, 1.12]) {
    const rib = torus(0.545, 0.03, MAT.darkMetal, 0, y, 0);
    rib.rotation.x = Math.PI / 2; g.add(rib);
  }
  g.add(cyl(0.09, 0.11, 0.34, MAT.brass, 0, 1.66, 0, 12)); // valve stack
  const wheel = torus(0.17, 0.035, new THREE.MeshStandardMaterial({ color: 0xb02318, roughness: 0.5 }),
    0, 1.86, 0);
  wheel.rotation.x = Math.PI / 2; g.add(wheel);
  const dial = cyl(0.17, 0.17, 0.06, _tankMats.dial, 0, 1.05, 0.52, 18);
  dial.rotation.x = Math.PI / 2; g.add(dial);
  g.add(torus(0.17, 0.03, MAT.brass, 0, 1.05, 0.55));
  for (const s of [-1, 1]) g.add(rbox(0.12, 0.22, 0.5, 0.03, MAT.darkMetal, 0.34 * s, 0.08, 0));
  const ring = mesh(new THREE.RingGeometry(0.95, 1.18, 40), _tankMats.ring.clone(), 0, 0.03, 0);
  ring.rotation.x = -Math.PI / 2; ring.castShadow = false; ring.receiveShadow = false; g.add(ring);
  const pillar = mesh(new THREE.CylinderGeometry(0.34, 0.58, 7, 18, 1, true),
    _tankMats.pillar, 0, 3.5, 0);
  pillar.castShadow = false; pillar.receiveShadow = false; g.add(pillar);
  g.userData = { explosive: true, marker: null, ring, radius: 10, damage: 400, hp: 30 };
  return g;
}

export function buildScene2() {
  const root = group();
  const st = group(); root.add(st);
  const colliders = [];
  const rnd = mulberry32(20261215);
  const M = {
    ground: pbr('ground', { rx: 22, ry: 22, bump: 1.0, env: 0.25, color: 0x7a5a3e }),
    apron: pbr('ground', { rx: 40, ry: 40, bump: 0.6, env: 0.18, color: 0x66584c }),
    brick: pbr('brick', { rx: 8, ry: 2.4, bump: 1.2, color: 0xa87a5c }),
    brickBig: pbr('brick', { rx: 16, ry: 3.2, bump: 1.0, color: 0xa89080 }),
    brickWall: pbr('brick', { rx: 28, ry: 1.6, bump: 0.9, color: 0x9a8878 }),
    conc: MAT.concrete,
    avenue: pbr('concrete', { rx: 3, ry: 26, bump: 0.7, color: 0x8a6f56 }),
    cross: pbr('concrete', { rx: 22, ry: 3, bump: 0.7, color: 0x7d6450 }),
    rust: MAT.rustMetal,
    wood: MAT.wood,
    glass: MAT.glassDark,
    darkMetal: MAT.darkMetal,
    sandbag: MAT.sandbag,
    bulb: MAT.lampBulb,
    puddle: MAT.puddle,
    copper: new THREE.MeshStandardMaterial({ color: 0x8a5230, metalness: 0.75, roughness: 0.45, envMapIntensity: 0.55 }),
    sack: new THREE.MeshStandardMaterial({ color: 0x8a6f4a, roughness: 0.98, envMapIntensity: 0.1 }),
    sackDark: new THREE.MeshStandardMaterial({ color: 0x6f5838, roughness: 0.98, envMapIntensity: 0.1 }),
    bean: new THREE.MeshStandardMaterial({ color: 0x3d2412, roughness: 0.42, envMapIntensity: 0.45 }),
    stripe: new THREE.MeshStandardMaterial({ color: 0x8a4a24, roughness: 0.7 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x140d09, roughness: 1 }),
    glow: new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true,
      opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false }),
    lineY: new THREE.MeshBasicMaterial({ color: 0xd8a83a, transparent: true,
      opacity: 0.4, depthWrite: false }),
    arenaRing: new THREE.MeshBasicMaterial({ color: 0x8a4a1e, transparent: true,
      opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    rock: new THREE.MeshStandardMaterial({ color: 0x74685a, roughness: 0.95, envMapIntensity: 0.2 }),
  };
  const flat = m => { m.castShadow = false; return m; };

  // 文革标语 + 锈招牌（场景美术，中英模式保留中文）
  function slogan(text, x, y, z, w, ry, style) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192;
    const c = cv.getContext('2d');
    const red = style === 'banner', rusty = style === 'sign';
    c.fillStyle = red ? '#a81e12' : rusty ? '#5e4632' : '#d8cdb4'; c.fillRect(0, 0, 1024, 192);
    let seed = text.length * 7919 + Math.round(x * 13 + z * 7);
    const rnd2 = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 320; i++) {
      c.fillStyle = `rgba(${rusty ? '40,26,16' : red ? '60,18,10' : '120,104,80'},${0.05 + rnd2() * 0.16})`;
      c.fillRect(rnd2() * 1024, rnd2() * 192, 8 + rnd2() * 100, 3 + rnd2() * 26);
    }
    for (let i = 0; i < 30; i++) {
      c.fillStyle = `rgba(36,26,18,${0.06 + rnd2() * 0.12})`;
      const sx = rnd2() * 1024; c.fillRect(sx, 0, 2 + rnd2() * 6, 60 + rnd2() * 132);
    }
    if (red || rusty) { c.strokeStyle = rusty ? 'rgba(232,211,162,.55)' : 'rgba(255,230,190,.75)';
      c.lineWidth = 5; c.strokeRect(12, 12, 1000, 168); }
    c.fillStyle = red ? '#f6ecd8' : rusty ? '#e8d3a2' : '#b02318';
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

  // ground 176x176 + apron + avenues + arena (steam hatch at boss spawn)
  const ground = flat(mesh(new THREE.PlaneGeometry(176, 176), M.ground, 0, 0, 0));
  ground.rotation.x = -Math.PI / 2; st.add(ground);
  const apron = flat(mesh(new THREE.CircleGeometry(175, 48), M.apron, 0, -0.04, 0));
  apron.rotation.x = -Math.PI / 2; st.add(apron);
  st.add(flat(rbox(15, 0.04, 144, 0.02, M.avenue, 0, 0.01, 14)));
  for (const z of [10, -24]) st.add(flat(rbox(124, 0.03, 12, 0.02, M.cross, 0, 0.008, z)));
  for (const s of [-1, 1]) st.add(flat(rbox(0.22, 0.02, 140, 0.01, M.lineY, 6.9 * s, 0.035, 14)));
  const arena = flat(mesh(new THREE.CircleGeometry(16, 44), M.cross, 0, 0.028, -38));
  arena.rotation.x = -Math.PI / 2; st.add(arena);
  const ar = flat(mesh(new THREE.RingGeometry(15.4, 16, 56), M.arenaRing, 0, 0.04, -38));
  ar.rotation.x = -Math.PI / 2; ar.receiveShadow = false; st.add(ar);
  // steam hatch where Dr. Coffee rises
  const hatch = flat(mesh(new THREE.CircleGeometry(4.6, 36), M.dark, 0, 0.05, -38));
  hatch.rotation.x = -Math.PI / 2; st.add(hatch);
  const hatchRing = torus(4.6, 0.18, M.copper, 0, 0.1, -38);
  hatchRing.rotation.x = Math.PI / 2; st.add(hatchRing);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    st.add(sphere(0.16, MAT.brass, Math.cos(a) * 4.6, 0.16, -38 + Math.sin(a) * 4.6, 10, 8));
  }
  const sr = flat(mesh(new THREE.RingGeometry(1.7, 2.0, 40), M.lineY, 0, 0.04, 50));
  sr.rotation.x = -Math.PI / 2; sr.receiveShadow = false; st.add(sr);
  // factory siding rails
  for (const tz of [14, -18]) {
    for (let x = -64; x <= 64; x += 1.6)
      st.add(rbox(0.3, 0.07, 2.3, 0.03, M.wood, x, 0.035, tz));
    for (const s of [-1, 1])
      st.add(rbox(130, 0.09, 0.13, 0.04, M.darkMetal, 0, 0.1, tz + 0.75 * s));
  }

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
        const slab = rbox(w + 0.9, 0.18, d / 2 + 1.0, 0.08, M.rust, 0, h + d * 0.115, (d / 4) * s);
        slab.rotation.x = 0.42 * s; b.add(slab);
      }
      const ridge = cyl(0.2, 0.2, w + 0.9, M.rust, 0, h + d * 0.23 + 0.08, 0, 12);
      ridge.rotation.z = Math.PI / 2; b.add(ridge);
    }
    const nWin = Math.max(2, Math.floor(w / 4.2));
    for (let i = 0; i < nWin; i++) {
      const wx = -w / 2 + (i + 0.5) * (w / nWin);
      if (Math.abs(wx - w * 0.3) < 1.6) continue;
      b.add(flat(rbox(1.3, 2.0, 0.14, 0.45, M.glass, wx, h * 0.62, d / 2 + 0.05)));
      b.add(torus(0.68, 0.1, M.conc, wx, h * 0.62 + 0.95, d / 2 + 0.07, Math.PI));
      b.add(rbox(1.55, 0.15, 0.28, 0.05, M.conc, wx, h * 0.62 - 1.05, d / 2 + 0.1));
      b.add(rbox(0.07, 1.9, 0.06, 0.02, M.rust, wx, h * 0.62, d / 2 + 0.13)); // mullion
    }
    b.add(rbox(1.9, 3.1, 0.16, 0.6, M.wood, w * 0.3, 1.55, d / 2 + 0.06));
    b.add(torus(0.98, 0.12, M.conc, w * 0.3, 3.05, d / 2 + 0.08, Math.PI));
    const side = Math.abs(Math.sin(ry)) > 0.5;
    colliders.push({ x, z, hw: (side ? d : w) / 2 + 0.2, hd: (side ? w : d) / 2 + 0.2, h: h + 2 });
    return b;
  }

  // roastery hall, north end (facade z=-58) + rusty sign + chimneys
  const hall = group(0, 0, -64); st.add(hall);
  hall.add(rbox(52, 11, 12, 0.12, M.brickBig, 0, 5.5, 0));
  hall.add(rbox(52.5, 1.0, 12.5, 0.08, M.conc, 0, 0.5, 0));
  hall.add(rbox(52.6, 0.5, 12.6, 0.1, M.conc, 0, 10.9, 0));
  for (const s of [-1, 1]) {
    const slab = rbox(53.5, 0.2, 7.6, 0.09, M.rust, 0, 12.35, 3.1 * s);
    slab.rotation.x = 0.42 * s; hall.add(slab);
    hall.add(cyl(3.0, 3.3, 14, M.brick, 25.5 * s, 7, 5.2, 20));
    hall.add(mesh(new THREE.ConeGeometry(3.6, 2.6, 20), M.rust, 25.5 * s, 15.2, 5.2));
    // tall smoking chimneys behind roofline
    hall.add(cyl(1.15, 1.6, 13, M.brick, 16 * s, 16, -3.5, 18));
    const ccap = torus(1.22, 0.2, M.conc, 16 * s, 22.5, -3.5);
    ccap.rotation.x = Math.PI / 2; hall.add(ccap);
    for (const wx of [6.5, 10, 13.5, 17, 20.5]) {
      hall.add(flat(rbox(1.6, 3.0, 0.15, 0.55, M.glass, wx * s, 6.8, 6.05)));
      hall.add(torus(0.85, 0.13, M.conc, wx * s, 8.25, 6.08, Math.PI));
      hall.add(rbox(1.9, 0.18, 0.32, 0.05, M.conc, wx * s, 5.22, 6.1));
    }
  }
  const hRidge = cyl(0.26, 0.26, 53.5, M.rust, 0, 13.85, 0, 12);
  hRidge.rotation.z = Math.PI / 2; hall.add(hRidge);
  hall.add(flat(mesh(new THREE.PlaneGeometry(7, 6.6), M.dark, 0, 3.3, 6.04)));
  hall.add(torus(3.55, 0.38, M.conc, 0, 6.55, 6.1, Math.PI));
  const hGlow = flat(mesh(new THREE.PlaneGeometry(6.4, 6.0), M.glow, 0, 3.1, 6.12));
  hGlow.receiveShadow = false; hall.add(hGlow);
  for (const s of [-1, 1]) hall.add(rbox(0.5, 6.6, 0.5, 0.12, M.conc, 3.75 * s, 3.3, 6.1));
  // giant roaster drum emblem over the door + bean sacks under eaves
  const emblem = cyl(1.9, 1.9, 0.8, M.copper, 0, 9.2, 6.3, 28);
  emblem.rotation.x = Math.PI / 2; hall.add(emblem);
  hall.add(torus(1.9, 0.14, MAT.brass, 0, 9.2, 6.72));
  hall.add(sphere(0.42, M.bean, 0, 9.2, 6.75, 16, 12));
  colliders.push({ x: 0, z: -64, hw: 26.4, hd: 6.4, h: 13 });
  slogan('咖啡烘焙厂', 0, 12.6, -57.75, 26, 0, 'sign');
  slogan('打倒咖啡博士', -14, 9.85, -57.8, 17, 0, 'banner');
  slogan('人民万岁', 14, 9.85, -57.8, 17, 0, 'banner');

  building(-50, -54, 26, 16, 8.5, 0, M.brickBig, 'gable');
  building(50, -54, 26, 16, 8.5, 0, M.brickBig, 'vault');
  building(-64, -4, 38, 18, 9, Math.PI / 2, M.brickBig, 'vault');
  building(64, 10, 34, 18, 8.5, -Math.PI / 2, M.brickBig, 'gable');
  building(-58, 40, 26, 20, 7.5, Math.PI / 2, M.brick, 'vault');
  building(58, 40, 26, 20, 7.5, -Math.PI / 2, M.brick, 'gable');
  building(-34, 24, 14, 10, 5, Math.PI / 2, M.brick, 'gable');
  building(36, -2, 14, 10, 5, -Math.PI / 2, M.brick, 'vault');
  building(-36, -30, 14, 10, 5.5, Math.PI / 2, M.brick, 'vault');
  building(36, -30, 14, 10, 5.5, -Math.PI / 2, M.brick, 'gable');
  building(-30, 68, 16, 10, 5, Math.PI, M.brick, 'gable');
  building(30, 68, 16, 10, 5, Math.PI, M.brick, 'vault');
  slogan('抓革命促生产', -50, 6.6, -45.85, 20, 0, 'wall');
  slogan('打倒一切牛鬼蛇神', 50, 6.6, -45.85, 20, 0, 'banner');
  slogan('为人民服务', -54.85, 7.0, -4, 18, Math.PI / 2, 'banner');
  slogan('自力更生艰苦奋斗', 54.85, 6.6, 10, 20, -Math.PI / 2, 'wall');
  slogan('星星之火可以燎原', -47.85, 5.6, 40, 18, Math.PI / 2, 'wall');
  slogan('革命无罪造反有理', 47.85, 5.6, 40, 18, -Math.PI / 2, 'wall');
  slogan('咖啡豆仓库', -28.85, 3.9, 24, 11, Math.PI / 2, 'sign');
  slogan('烘焙车间', 30.85, 3.9, -2, 11, -Math.PI / 2, 'sign');
  slogan('革命到底', -28.85, 4.2, -30, 11, Math.PI / 2, 'wall');
  slogan('打倒暴君', 30.85, 4.2, -30, 11, -Math.PI / 2, 'banner');

  // bean silos (tall, ribbed, cone tops) + chimneys + water tower
  function silo(x, z, r, h) {
    st.add(cyl(r, r + 0.25, h, M.rust, x, h / 2, z, 20));
    st.add(mesh(new THREE.ConeGeometry(r + 0.35, r * 0.85, 20), M.copper, x, h + r * 0.42, z));
    for (const f of [0.25, 0.5, 0.75]) {
      const rib = torus(r + 0.06, 0.08, M.darkMetal, x, h * f, z);
      rib.rotation.x = Math.PI / 2; st.add(rib);
    }
    st.add(cyl(0.32, 0.42, 2.6, M.copper, x, 1.3, z + r + 0.5, 12)); // discharge chute
    colliders.push({ x, z, r: r + 0.3, h: h + r });
  }
  silo(-76, -66, 4.2, 20); silo(-67, -73, 3.6, 17);
  silo(76, -66, 4.2, 19); silo(67, -73, 3.6, 16);
  silo(-77, 73, 3.8, 17); silo(77, 73, 3.8, 18);
  silo(-52, 62, 3.2, 15); silo(52, -62, 3.2, 15);
  for (const s of [-1, 1]) {
    st.add(cyl(1.5, 2.1, 26, M.brick, 44 * s, 13, -73, 18));
    const cap = torus(1.58, 0.2, M.conc, 44 * s, 26, -73);
    cap.rotation.x = Math.PI / 2; st.add(cap);
    colliders.push({ x: 44 * s, z: -73, r: 2.3, h: 26 });
  }
  // overhead steam pipes between buildings (high, no collision)
  function pipeRun(x1, z1, x2, z2, y) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const p = cyl(0.32, 0.32, len, M.copper, (x1 + x2) / 2, y, (z1 + z2) / 2, 14);
    p.rotation.z = Math.PI / 2; p.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    st.add(p);
    for (let i = 1; i < 4; i++) {
      const px = x1 + (x2 - x1) * i / 4, pz = z1 + (z2 - z1) * i / 4;
      st.add(cyl(0.14, 0.18, y, M.rust, px, y / 2, pz, 10));
      colliders.push({ x: px, z: pz, r: 0.4, h: y });
    }
  }
  pipeRun(-50, -44, -14, -44, 8.5); pipeRun(14, -44, 50, -44, 8.5);
  pipeRun(-54, 28, -54, -16, 9); pipeRun(54, 34, 54, -14, 9);

  // perimeter wall + south gate
  function wallRun(x, z, len, ry) {
    const w = group(x, 0, z); w.rotation.y = ry; st.add(w);
    w.add(rbox(len, 4.6, 1.2, 0.08, M.brickWall, 0, 2.3, 0));
    w.add(rbox(len, 0.42, 1.55, 0.1, M.conc, 0, 4.8, 0));
    const n = Math.floor(len / 16);
    for (let i = 0; i <= n; i++) {
      const px = -len / 2 + i * (len / n);
      w.add(rbox(1.7, 5.5, 1.7, 0.1, M.brick, px, 2.75, 0));
      w.add(ell(sphere(0.95, M.conc, px, 5.6, 0, 14, 10), 1, 0.55, 1));
      if (i % 2 === 0) w.add(flat(sphere(0.17, M.bulb, px, 4.55, 0.95, 12, 9)));
    }
  }
  wallRun(0, -86, 173, 0); wallRun(-86, 0, 173, Math.PI / 2);
  wallRun(86, 0, 173, Math.PI / 2);
  wallRun(-45.5, 86, 81, 0); wallRun(45.5, 86, 81, 0);
  for (const s of [-1, 1]) {
    st.add(rbox(2.0, 6.8, 2.0, 0.12, M.brick, 5.6 * s, 3.4, 86));
    st.add(mesh(new THREE.ConeGeometry(1.7, 1.4, 4), M.rust, 5.6 * s, 7.5, 86));
    st.add(flat(sphere(0.22, M.bulb, 5.6 * s, 5.9, 84.9, 12, 9)));
    st.add(rbox(4.9, 4.4, 0.28, 0.08, M.wood, 2.55 * s, 2.2, 86));
    st.add(rbox(4.9, 0.3, 0.34, 0.06, M.darkMetal, 2.55 * s, 3.6, 86));
    st.add(rbox(4.9, 0.3, 0.34, 0.06, M.darkMetal, 2.55 * s, 1.1, 86));
  }
  st.add(torus(5.6, 0.34, M.conc, 0, 6.2, 86, Math.PI));
  slogan('咖啡烘焙厂', 0, 7.6, 85.3, 13, Math.PI, 'sign');

  // distant factory backdrop beyond walls
  function backdrop(x, z, w, d, h, ry) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    b.add(rbox(w, h, d, 0.15, M.brickBig, 0, h / 2, 0));
    const roof = cyl(d / 2 + 0.4, d / 2 + 0.4, w + 0.8, M.rust, 0, h, 0, 16);
    roof.rotation.z = Math.PI / 2; roof.scale.set(0.3, 1, 1); b.add(roof);
    b.add(cyl(1.7, 2.3, h + 16, M.brick, w * 0.32, (h + 16) / 2, -d * 0.2, 14));
    b.add(cyl(3.4, 3.7, h + 6, M.rust, -w * 0.36, (h + 6) / 2, -d * 0.15, 16));
    for (let i = 0; i < Math.floor(w / 6); i++)
      b.add(flat(rbox(1.6, 2.4, 0.15, 0.5, M.glass, -w / 2 + 3.5 + i * 6, h * 0.6, d / 2 + 0.05)));
  }
  backdrop(-62, -112, 44, 20, 15, 0); backdrop(58, -114, 48, 20, 13, 0);
  backdrop(-112, -48, 42, 20, 14, Math.PI / 2); backdrop(-110, 42, 38, 18, 12, Math.PI / 2);
  backdrop(112, -30, 44, 20, 14, -Math.PI / 2); backdrop(110, 52, 38, 18, 12, -Math.PI / 2);
  backdrop(-58, 112, 44, 20, 13, Math.PI); backdrop(62, 112, 40, 18, 15, Math.PI);

  // ---------- midfield themed cover: bean sacks, roaster drums, conveyors
  function beanSack(x, y, z, ry, mat) {
    const s = ell(sphere(0.62, mat || M.sack, x, y, z, 14, 10), 1.15, 0.72, 0.85);
    s.rotation.y = ry; st.add(s); return s;
  }
  function sackStack(x, z, ry) {
    const c = Math.cos(ry), sn = Math.sin(ry);
    const at = (dx, dy, dz, mat) => beanSack(x + dx * c - dz * sn, dy, z + dx * sn + dz * c, ry + dx, mat);
    at(-0.75, 0.42, 0); at(0.75, 0.42, 0.1, M.sackDark); at(0, 0.42, -0.75);
    at(-0.4, 1.18, -0.2, M.sackDark); at(0.45, 1.18, -0.15);
    at(0, 1.92, -0.25);
    // spilled beans in front
    for (let i = 0; i < 7; i++)
      st.add(ell(sphere(0.13, M.bean, x + (rnd() - 0.5) * 2.2, 0.09, z + 1.1 + rnd() * 0.7, 9, 7), 0.85, 0.6, 1.2));
    colliders.push({ x, z, r: 1.55, h: 2.3 });
  }
  sackStack(-13, 38, 0.4); sackStack(14, 30, -0.5); sackStack(-17, 8, 0.9);
  sackStack(18, -4, -0.7); sackStack(-15, -16, 0.3); sackStack(16, -26, -0.3);
  sackStack(-26, 48, 1.1); sackStack(27, 44, -0.9); sackStack(-28, -34, 0.6);
  sackStack(29, -40, -0.4); sackStack(-40, 18, 0.2); sackStack(41, 22, -1.2);

  function roasterDrum(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    for (const s of [-1, 1]) {
      g.add(rbox(0.28, 1.5, 1.7, 0.06, M.darkMetal, 1.55 * s, 0.75, 0));
      g.add(rbox(0.7, 0.18, 2.0, 0.05, M.darkMetal, 1.55 * s, 0.09, 0));
    }
    const drum = cyl(1.25, 1.25, 3.1, M.copper, 0, 1.85, 0, 24);
    drum.rotation.z = Math.PI / 2; g.add(drum);
    for (const dx of [-1.05, 0, 1.05]) {
      const rib = torus(1.27, 0.07, MAT.brass, dx, 1.85, 0);
      rib.rotation.y = Math.PI / 2; g.add(rib);
    }
    const door = cyl(0.62, 0.62, 0.14, M.darkMetal, 1.62, 1.85, 0, 20);
    door.rotation.z = Math.PI / 2; g.add(door);
    g.add(sphere(0.14, MAT.brass, 1.74, 1.85, 0, 10, 8));
    const chimney = cyl(0.2, 0.28, 1.5, M.rust, -1.1, 3.5, 0, 12); g.add(chimney);
    const hopper = mesh(new THREE.ConeGeometry(0.85, 0.95, 18), M.rust, 0.9, 3.55, 0);
    hopper.rotation.x = Math.PI; g.add(hopper);
    // cooling tray with beans in front
    g.add(cyl(1.0, 0.8, 0.32, M.darkMetal, 0, 0.55, 2.1, 20));
    g.add(cyl(0.92, 0.92, 0.1, M.bean, 0, 0.72, 2.1, 20));
    colliders.push({ x, z, hw: 2.0, hd: 1.6, h: 3.2 });
  }
  roasterDrum(-20, 26, 0.5); roasterDrum(21, 14, -0.6);
  roasterDrum(-22, -26, -0.4); roasterDrum(23, -34, 0.7);
  roasterDrum(-38, -8, 1.2); roasterDrum(39, 34, -1.1);

  function conveyor(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const belt = rbox(7.5, 0.18, 1.25, 0.05, M.darkMetal, 0, 1.45, 0);
    belt.rotation.z = 0.16; g.add(belt);
    for (let i = 0; i < 6; i++)
      g.add(ell(sphere(0.3, i % 2 ? M.sack : M.bean, -3 + i * 1.2, 1.72 + i * 0.19, 0, 11, 8), 1.15, 0.7, 0.9));
    for (const dx of [-3.2, 0, 3.2]) {
      g.add(cyl(0.09, 0.12, 1.5 + dx * 0.16, M.rust, dx, (1.5 + dx * 0.16) / 2, 0.5, 8));
      g.add(cyl(0.09, 0.12, 1.5 + dx * 0.16, M.rust, dx, (1.5 + dx * 0.16) / 2, -0.5, 8));
    }
    colliders.push({ x, z, hw: 3.6, hd: 0.9, h: 2.2 });
  }
  conveyor(-30, 4, 0.35); conveyor(31, -16, -0.3); conveyor(-24, 58, -0.2);

  function barrier(x, z, ry) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    b.add(rbox(2.7, 1.05, 0.55, 0.16, M.conc, 0, 0.55, 0));
    b.add(rbox(2.8, 0.16, 0.74, 0.06, M.conc, 0, 0.08, 0));
    b.add(rbox(2.72, 0.16, 0.57, 0.05, M.stripe, 0, 0.88, 0));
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
    beanSack(x + 1.6, 0.42, z - 0.6, ry);
    colliders.push({ x, z, r: 1.35, h: 2.2 });
  }
  crateStack(-12, 48, 0.4); crateStack(12, 36, -0.3); crateStack(-27, -24, -0.6);
  crateStack(24, -28, 0.5); crateStack(-44, 30, 1.1); crateStack(46, -36, -0.8);
  crateStack(42, 54, -0.4); crateStack(-20, 60, 0.7);

  const lampLights = [];
  function lamp(x, z, ry, real) {
    const l = group(x, 0, z); l.rotation.y = ry; st.add(l);
    l.add(cyl(0.06, 0.1, 4.6, M.rust, 0, 2.3, 0, 10));
    l.add(cyl(0.16, 0.22, 0.5, M.conc, 0, 0.25, 0, 12));
    const arm = cyl(0.04, 0.04, 1.2, M.rust, 0.5, 4.55, 0, 8);
    arm.rotation.z = Math.PI / 2 - 0.22; l.add(arm);
    l.add(mesh(new THREE.ConeGeometry(0.36, 0.32, 16), M.rust, 1.02, 4.62, 0));
    l.add(flat(sphere(0.12, M.bulb, 1.02, 4.46, 0, 12, 9)));
    colliders.push({ x, z, r: 0.35, h: 4.6 });
    if (real) {
      const pl = new THREE.PointLight(0xffd9a8, 12, 24, 1.9);
      pl.position.set(x + Math.cos(ry) * 1.02, 4.4, z - Math.sin(ry) * 1.02);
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
    buildCoffeeTank(0, 27),           // straight ahead of spawn
    buildCoffeeTank(-25, 10),
    buildCoffeeTank(25, -8),
    buildCoffeeTank(-8, -25),
  ];
  ammoCrates.forEach(c => root.add(c));
  explosives.forEach(e => root.add(e));

  const keepOut = [[0, 50, 6], [0, -38, 10],
    ...ammoCrates.map(c => [c.position.x, c.position.z, 3.5]),
    ...explosives.map(e => [e.position.x, e.position.z, 3.5])];
  const hitsCollider = (x, z, pad) => colliders.some(c => c.r !== undefined
    ? Math.hypot(x - c.x, z - c.z) < c.r + pad
    : Math.abs(x - c.x) < c.hw + pad && Math.abs(z - c.z) < c.hd + pad);
  const clearSpot = (x, z, pad) =>
    !(Math.abs(x) < 8.5 && z > -50 && z < 58) &&
    !keepOut.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr) &&
    !hitsCollider(x, z, pad);
  for (let i = 0, placed = 0; i < 90 && placed < 26; i++) {
    const x = (rnd() * 2 - 1) * 78, z = (rnd() * 2 - 1) * 78;
    if (colliders.some(c => c.hw !== undefined &&
        Math.abs(x - c.x) < c.hw && Math.abs(z - c.z) < c.hd)) continue;
    const p = flat(mesh(new THREE.CircleGeometry(0.9 + rnd() * 1.9, 24), M.puddle,
      x, Math.abs(x) < 7.5 ? 0.045 : 0.02, z));
    p.rotation.x = -Math.PI / 2; p.scale.y = 0.65 + rnd() * 0.3; st.add(p);
    placed++;
  }
  for (let i = 0, placed = 0; i < 260 && placed < 85; i++) {
    const x = (rnd() * 2 - 1) * 80, z = (rnd() * 2 - 1) * 80;
    if (!clearSpot(x, z, 0.4)) continue;
    if (rnd() < 0.4) { // spilled bean piles
      st.add(ell(sphere(0.35 + rnd() * 0.4, M.bean, x, 0.14, z, 12, 8), 1.2, 0.45, 1));
    } else if (rnd() < 0.65) {
      const s = 0.14 + rnd() * 0.3;
      const rock = ell(sphere(s, M.rock, x, s * 0.45, z, 9, 7), 1, 0.6, 0.8);
      rock.rotation.y = rnd() * 3; st.add(rock);
    } else {
      const plank = rbox(1.1 + rnd() * 1.1, 0.07, 0.3, 0.03, M.wood, x, 0.05, z);
      plank.rotation.y = rnd() * Math.PI; st.add(plank);
    }
    placed++;
  }

  st.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  distinctLayout(2, st, colliders); // distinct layout layer
  mergeByMaterial(st);
  return { group: root, explosives, ammoCrates, lampLights, colliders, bounds: 83.5 };
}
