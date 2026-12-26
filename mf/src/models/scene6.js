// Stage 6 — 永恒太阳城 (rebuilt from scratch, 2026-12-15).
// User feedback: other maps were built on the stage-1 skeleton (north-south
// avenue, side sheds at the same coords, north hall) with a themed overlay.
// This file shares NOTHING with stage 1's layout: no avenue, no shed rows,
// no north hall, no distinctLayout overlay. Independent topology:
//   * a vast circular grand plaza (centre z=4) with a flat gold sun
//     medallion, concentric rings and diagonal radial spokes;
//   * a curved (arc) palace colonnade wrapping the boss arena, tiered sun
//     temple + giant gold sun disc behind it, diagonal palace wings;
//   * twin leader (pig dictator) statues flanking the arena approach;
//   * propaganda screen towers with sun emblems around the plaza;
//   * gloomy abandoned-residence street districts west/east: irregular,
//     leaning, boarded-up houses with alleys between them;
//   * jagged scorched-rock ridge perimeter + south sun gate (no brick wall).
// Palette: dark gold / ash grey / dark red, yellow smoke haze, daytime.
// Movement: centre lane spawn z=50 -> boss z=-38 clear; flank corridors
// x=+/-34 clear; alleys lead behind the housing wings to x=+/-74 lanes.
// Static geometry merged by material; ammo crates + sun oil tanks separate.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT, pbr } from '../materials.js?v=20261226-1509';
import { sphere, capsule, cyl, lathe, ell, group, mesh, mergeByMaterial } from './helpers.js?v=20261226-1509';
import { buildAmmoCrate } from './scene1.js?v=20261226-1509';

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

// Sun oil tank explosive (stage-6 themed): scorched tank, red hazard band,
// glowing sun emblem, ring + light pillar. Contract: hp 30, 400 centre dmg.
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
  const emblem = group(0, 0.82, 0.64); g.add(emblem);
  const disc = cyl(0.24, 0.24, 0.07, _tankMats.sun, 0, 0, 0, 20);
  disc.rotation.x = Math.PI / 2; disc.castShadow = false; emblem.add(disc);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const ray = mesh(new THREE.ConeGeometry(0.055, 0.2, 6), _tankMats.sun,
      Math.sin(a) * 0.33, Math.cos(a) * 0.33, 0);
    ray.rotation.z = -a; ray.castShadow = false; emblem.add(ray);
  }
  g.add(cyl(0.09, 0.11, 0.3, MAT.darkMetal, 0.3, 1.72, 0.15, 10));
  const valve = torus(0.14, 0.035, _tankMats.band, -0.34, 1.62, 0.2);
  valve.rotation.x = Math.PI / 2; g.add(valve);
  for (const s of [-1, 1]) g.add(rbox(0.14, 0.24, 0.7, 0.03, MAT.darkMetal, 0.42 * s, 0.09, 0));
  const ring = mesh(new THREE.RingGeometry(1.0, 1.26, 40), _tankMats.ring.clone(), 0, 0.03, 0);
  ring.rotation.x = -Math.PI / 2; ring.castShadow = false; ring.receiveShadow = false; g.add(ring);
  const pillar = mesh(new THREE.CylinderGeometry(0.34, 0.6, 7, 18, 1, true),
    _tankMats.pillar, 0, 3.5, 0);
  pillar.castShadow = false; pillar.receiveShadow = false; g.add(pillar);
  ring.userData.noMerge = true; // ring 逐个呼吸动画不并
  mergeByMaterial(g); // 爆炸物组内按材质合并(组身份/显隐不变)
  g.userData = { explosive: true, marker: null, ring, radius: 10, damage: 400, hp: 30 };
  return g;
}

export function buildScene6() {
  const root = group();
  const st = group(); root.add(st);              // static, merged below
  const colliders = [];
  const lampLights = [];
  const rnd = mulberry32(20261221);
  const M = {
    ash: pbr('ground', { rx: 24, ry: 24, bump: 0.9, env: 0.14, color: 0x77675c }),
    apron: pbr('ground', { rx: 42, ry: 42, bump: 0.6, env: 0.1, color: 0x66584e }),
    plaza: pbr('concrete', { rx: 20, ry: 20, bump: 0.7, env: 0.2, color: 0x8d8074 }),
    plazaDark: pbr('concrete', { rx: 12, ry: 12, bump: 0.8, env: 0.16, color: 0x5e554c }),
    stone: pbr('concrete', { rx: 4, ry: 2, bump: 0.8, env: 0.2, color: 0x9a8d7c }),
    stoneDark: pbr('concrete', { rx: 4, ry: 2, bump: 0.9, env: 0.14, color: 0x62584e }),
    houseA: pbr('brick', { rx: 5, ry: 2.2, bump: 1.1, color: 0x8a6f60 }),
    houseB: pbr('concrete', { rx: 5, ry: 2.2, bump: 0.8, color: 0x7d7468 }),
    houseC: pbr('brick', { rx: 5, ry: 2.2, bump: 1.1, color: 0x74604f }),
    wood: MAT.wood,
    woodDark: pbr('wood', { rx: 2, ry: 2, bump: 0.9, color: 0x59422e }),
    rust: MAT.rustMetal,
    darkMetal: MAT.darkMetal,
    glass: new THREE.MeshStandardMaterial({ color: 0x1e1a16, roughness: 0.25,
      metalness: 0.3, envMapIntensity: 0.7 }),
    glassLit: new THREE.MeshStandardMaterial({ color: 0x6a3410, roughness: 0.4,
      emissive: 0xc85a10, emissiveIntensity: 0.8, envMapIntensity: 0.4 }),
    gold: MAT.gold,
    goldDark: new THREE.MeshStandardMaterial({ color: 0x9a742f, metalness: 0.9,
      roughness: 0.45, envMapIntensity: 1.0 }),
    redCloth: new THREE.MeshStandardMaterial({ color: 0x8e1a10, roughness: 0.92, envMapIntensity: 0.14 }),
    redDark: new THREE.MeshStandardMaterial({ color: 0x5e140e, roughness: 0.95, envMapIntensity: 0.1 }),
    statue: new THREE.MeshStandardMaterial({ color: 0x8f7f6e, roughness: 0.85, envMapIntensity: 0.2 }),
    statueDark: new THREE.MeshStandardMaterial({ color: 0x6b5d4f, roughness: 0.9, envMapIntensity: 0.15 }),
    charred: new THREE.MeshStandardMaterial({ color: 0x2b211b, roughness: 1, envMapIntensity: 0.07 }),
    scorched: new THREE.MeshStandardMaterial({ color: 0x40332b, roughness: 0.97, envMapIntensity: 0.1 }),
    rock: new THREE.MeshStandardMaterial({ color: 0x65564b, roughness: 0.96, envMapIntensity: 0.14 }),
    bone: MAT.bone,
    dark: new THREE.MeshStandardMaterial({ color: 0x17110d, roughness: 1 }),
    lava: new THREE.MeshStandardMaterial({ color: 0xd84e10, roughness: 0.4,
      emissive: 0xa83a06, emissiveIntensity: 1.1, envMapIntensity: 0.3 }),
    lavaHot: new THREE.MeshStandardMaterial({ color: 0xffa02a, roughness: 0.35,
      emissive: 0xd86a08, emissiveIntensity: 1.45, envMapIntensity: 0.3 }),
    bulb: new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xff9d2e, emissiveIntensity: 1.5 }),
    dryGrass: new THREE.MeshStandardMaterial({ color: 0xa89058, roughness: 0.96, envMapIntensity: 0.12 }),
    smoke: new THREE.MeshBasicMaterial({ color: 0xc9a24d, transparent: true, opacity: 0.13,
      depthWrite: false }),
    glow: new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.13,
      blending: THREE.AdditiveBlending, depthWrite: false }),
    lineGold: new THREE.MeshBasicMaterial({ color: 0xd8a83a, transparent: true, opacity: 0.5,
      depthWrite: false }),
    arenaRing: new THREE.MeshBasicMaterial({ color: 0xc84e18, transparent: true, opacity: 0.55,
      side: THREE.DoubleSide, depthWrite: false }),
    far: new THREE.MeshStandardMaterial({ color: 0x8a7460, roughness: 0.96, envMapIntensity: 0.1 }),
    roofTile: new THREE.MeshStandardMaterial({ color: 0x6e3424, roughness: 0.9, envMapIntensity: 0.14 }),
  };
  const flat = m => { m.castShadow = false; return m; };
  const box = (parent, w, h, d, mat, x, y, z) => { const m = rbox(w, h, d, 0.05, mat, x, y, z); parent.add(m); return m; };

  // ---- aged slogan boards (中文保留, 反讽向) ----
  function slogan(text, x, y, z, w, ry, style = 'banner') {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192;
    const c = cv.getContext('2d');
    const red = style === 'banner', sign = style === 'sign';
    c.fillStyle = red ? '#8e1a10' : sign ? '#4a3418' : '#d8cbb2'; c.fillRect(0, 0, 1024, 192);
    let seed = text.length * 7919 + Math.round(x * 13 + z * 7);
    const r2 = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 320; i++) {
      c.fillStyle = `rgba(${sign ? '240,210,150' : red ? '45,12,7' : '140,110,80'},${0.05 + r2() * 0.2})`;
      c.fillRect(r2() * 1024, r2() * 192, 8 + r2() * 100, 3 + r2() * 26);
    }
    for (let i = 0; i < 16; i++) { // charred streaks
      c.fillStyle = `rgba(28,17,11,${0.16 + r2() * 0.3})`;
      c.fillRect(r2() * 1024, 0, 3 + r2() * 7, 30 + r2() * 110);
    }
    if (red || sign) { c.strokeStyle = sign ? 'rgba(232,196,110,.75)' : 'rgba(255,228,180,.7)';
      c.lineWidth = 5; c.strokeRect(12, 12, 1000, 168); }
    c.fillStyle = red ? '#f2e4c8' : sign ? '#f0d896' : '#9c1e12';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const chars = [...text.replace(/ /g, '')];
    const fs = Math.min(150, 940 / Math.max(chars.length, 1) * 1.45);
    c.font = `900 ${fs}px "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif`;
    const step = 940 / chars.length;
    chars.forEach((ch, i) => c.fillText(ch, 42 + step * (i + 0.5), 100 + (r2() - 0.5) * 5));
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = mesh(new THREE.PlaneGeometry(w, w * 192 / 1024),
      new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 }), x, y, z);
    m.rotation.y = ry; m.castShadow = false; m.receiveShadow = true;
    st.add(m); return m;
  }

  // ---- propaganda screen face: dark screen, gold sun emblem, slogan ----
  const screenCache = new Map();
  function screenMat(text) {
    if (screenCache.has(text)) return screenCache.get(text);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 384;
    const c = cv.getContext('2d');
    c.fillStyle = '#241a12'; c.fillRect(0, 0, 512, 384);
    let seed = text.length * 104729 + 17;
    const r2 = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let y = 0; y < 384; y += 4) { c.fillStyle = 'rgba(255,190,90,.045)'; c.fillRect(0, y, 512, 2); }
    for (let i = 0; i < 130; i++) { c.fillStyle = `rgba(0,0,0,${0.08 + r2() * 0.25})`;
      c.fillRect(r2() * 512, r2() * 384, 6 + r2() * 60, 2 + r2() * 12); }
    // gold sun emblem
    const cx = 256, cy = 138;
    c.strokeStyle = '#e8b84d'; c.lineWidth = 13;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, r1 = 62, r2r = i % 2 ? 92 : 112;
      c.beginPath();
      c.moveTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1);
      c.lineTo(cx + Math.sin(a) * r2r, cy - Math.cos(a) * r2r); c.stroke();
    }
    const grad = c.createRadialGradient(cx, cy, 6, cx, cy, 58);
    grad.addColorStop(0, '#ffd98a'); grad.addColorStop(0.65, '#e89a2e'); grad.addColorStop(1, '#b45e14');
    c.fillStyle = grad; c.beginPath(); c.arc(cx, cy, 56, 0, 7); c.fill();
    c.strokeStyle = '#8e1a10'; c.lineWidth = 6;
    c.beginPath(); c.arc(cx, cy, 56, 0, 7); c.stroke();
    c.fillStyle = '#f2e4c8'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const chars = [...text];
    c.font = `900 ${Math.min(88, 460 / chars.length * 1.35)}px "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif`;
    c.strokeStyle = 'rgba(232,184,77,.8)'; c.lineWidth = 5; c.strokeRect(10, 10, 492, 364);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55,
      emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.38, envMapIntensity: 0.4 });
    screenCache.set(text, m); return m;
  }

  // ---- gold sun emblem prop, facing local +Z ----
  function sunEmblem(parent, x, y, z, R, mat = M.goldDark, coreMat = M.lavaHot) {
    const g = group(x, y, z); parent.add(g);
    const disc = cyl(R, R, R * 0.28, mat, 0, 0, 0, 24);
    disc.rotation.x = Math.PI / 2; g.add(disc);
    g.add(torus(R, R * 0.13, mat, 0, 0, R * 0.1));
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, len = R * (i % 2 ? 0.58 : 0.9);
      const ray = mesh(new THREE.ConeGeometry(R * 0.16, len, 7), mat,
        Math.sin(a) * (R + len * 0.32), Math.cos(a) * (R + len * 0.32), 0);
      ray.rotation.z = -a; g.add(ray);
    }
    const core = sphere(R * 0.48, coreMat, 0, 0, R * 0.18, 16, 12);
    core.castShadow = false; g.add(core);
    return g;
  }

  // ================= ground: ash plain + circular grand plaza =================
  const ground = flat(mesh(new THREE.PlaneGeometry(176, 176), M.ash, 0, 0, 0));
  ground.rotation.x = -Math.PI / 2; st.add(ground);
  const apron = flat(mesh(new THREE.CircleGeometry(190, 48), M.apron, 0, -0.05, 0));
  apron.rotation.x = -Math.PI / 2; st.add(apron);
  // grand plaza disc + concentric rings + diagonal radial spokes (no avenue)
  const plaza = flat(mesh(new THREE.CircleGeometry(31, 56), M.plaza, 0, 0.03, 4));
  plaza.rotation.x = -Math.PI / 2; st.add(plaza);
  const plazaInner = flat(mesh(new THREE.CircleGeometry(21, 48), M.plazaDark, 0, 0.045, 4));
  plazaInner.rotation.x = -Math.PI / 2; st.add(plazaInner);
  for (const [rIn, rOut, mat] of [[30.2, 31, M.goldDark], [20.4, 21, M.redDark],
      [13.6, 14.2, M.goldDark], [7.6, 8.2, M.redDark]]) {
    const ring = flat(mesh(new THREE.RingGeometry(rIn, rOut, 56), mat, 0, 0.06, 4));
    ring.rotation.x = -Math.PI / 2; st.add(ring);
  }
  for (let i = 0; i < 12; i++) { // radial spokes, flat inlay
    const a = i / 12 * Math.PI * 2 + Math.PI / 12;
    const spoke = flat(rbox(17, 0.03, i % 3 === 0 ? 1.5 : 0.8, 0.01,
      i % 3 === 0 ? M.redDark : M.plazaDark,
      Math.cos(a) * 19.5, 0.055, 4 + Math.sin(a) * 19.5));
    spoke.rotation.y = -a; st.add(spoke);
  }
  // flat gold sun medallion at plaza centre (walkable, centre reachable)
  {
    const med = flat(mesh(new THREE.CircleGeometry(6.4, 40), M.goldDark, 0, 0.07, 4));
    med.rotation.x = -Math.PI / 2; st.add(med);
    const core = flat(mesh(new THREE.CircleGeometry(3.4, 32), M.lavaHot, 0, 0.085, 4));
    core.rotation.x = -Math.PI / 2; core.receiveShadow = false; st.add(core);
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      const ray = flat(rbox(i % 2 ? 2.6 : 4.2, 0.03, 0.85, 0.01, M.goldDark,
        Math.cos(a) * 8.6, 0.065, 4 + Math.sin(a) * 8.6));
      ray.rotation.y = -a; st.add(ray);
    }
  }
  // boss arena inside the colonnade arc: scorched disc + lava fissures
  const arena = flat(mesh(new THREE.CircleGeometry(16.5, 48), M.scorched, 0, 0.04, -38));
  arena.rotation.x = -Math.PI / 2; st.add(arena);
  const ar = flat(mesh(new THREE.RingGeometry(15.9, 16.5, 56), M.arenaRing, 0, 0.06, -38));
  ar.rotation.x = -Math.PI / 2; ar.receiveShadow = false; st.add(ar);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + 0.35;
    const fiss = flat(rbox(10 + (i % 3) * 2.4, 0.03, 0.5, 0.01, i % 2 ? M.lava : M.lavaHot,
      Math.cos(a) * 7.2, 0.07, -38 + Math.sin(a) * 6.4));
    fiss.rotation.y = -a; fiss.receiveShadow = false; st.add(fiss);
  }
  const sr = flat(mesh(new THREE.RingGeometry(1.7, 2.0, 40), M.lineGold, 0, 0.06, 50));
  sr.rotation.x = -Math.PI / 2; sr.receiveShadow = false; st.add(sr);
  // ash drifts / scorched patches breaking up the plain (flat, walkable)
  for (let i = 0; i < 26; i++) {
    const x = (rnd() * 2 - 1) * 80, z = (rnd() * 2 - 1) * 80;
    if (Math.hypot(x, z - 4) < 33 || Math.hypot(x, z + 38) < 19) continue;
    const patch = flat(ell(sphere(2 + rnd() * 3.4, i % 2 ? M.scorched : M.rock, x, 0.02, z, 13, 9),
      1.4, 0.07, 1));
    patch.rotation.y = rnd() * 3; st.add(patch);
  }
  // giant red sun low over the temple (daytime, restrained glare)
  {
    const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(25, 40),
      new THREE.MeshBasicMaterial({ color: 0xd84e1a, fog: false, transparent: true, opacity: 0.9 }));
    sunDisc.position.set(14, 58, -240); sunDisc.userData.noMerge = true; st.add(sunDisc);
    const sunCore = new THREE.Mesh(new THREE.CircleGeometry(18, 40),
      new THREE.MeshBasicMaterial({ color: 0xf08a2a, fog: false, transparent: true, opacity: 0.94 }));
    sunCore.position.set(14, 58, -239); sunCore.userData.noMerge = true; st.add(sunCore);
    const halo = new THREE.Mesh(new THREE.RingGeometry(26, 33, 48),
      new THREE.MeshBasicMaterial({ color: 0xe89a3a, fog: false, transparent: true,
        opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }));
    halo.position.set(14, 58, -241); halo.userData.noMerge = true; st.add(halo);
  }

  // ================= palace: arc colonnade + tiered sun temple =================
  // Curved colonnade wrapping the arena (radius 29 about boss point),
  // open to the south so spawn->boss stays clear.
  {
    const R = 29, n = 15;
    const tops = [];
    for (let i = 0; i < n; i++) {
      const th = (-66 + i * (132 / (n - 1))) * Math.PI / 180;
      const x = Math.sin(th) * R, z = -38 - Math.cos(th) * R;
      const h = 11.5 - Math.abs(th) * 2.2;
      const col = group(x, 0, z); col.rotation.y = -th; st.add(col);
      box(col, 2.3, 1.0, 2.3, M.stoneDark, 0, 0.5, 0);
      col.add(cyl(0.72, 0.88, h, M.stone, 0, h / 2 + 1.0, 0, 14));
      const collar = torus(0.86, 0.13, M.goldDark, 0, h * 0.55 + 1.0, 0);
      collar.rotation.x = Math.PI / 2; col.add(collar);
      box(col, 2.1, 0.75, 2.1, M.goldDark, 0, h + 1.35, 0);
      const banner = box(col, 1.35, h * 0.58, 0.1, M.redCloth, 0, h * 0.52, 1.02);
      banner.castShadow = false;
      sunEmblem(col, 0, h * 0.74, 1.14, 0.4);
      tops.push([x, h + 1.75, z, th]);
      colliders.push({ x, z, r: 1.2, h: h + 2, boss: true }); // 柱廊柱进 Boss 碰撞/寻路; r贴基座半宽1.15(此前1.35柱周一圈空气)
    }
    for (let i = 0; i < n - 1; i++) { // entablature segments along the arc
      const [x1, y1, z1] = tops[i], [x2, y2, z2] = tops[i + 1];
      const len = Math.hypot(x2 - x1, z2 - z1) + 0.7;
      const seg = rbox(len, 1.15, 2.0, 0.08, M.stone, (x1 + x2) / 2, (y1 + y2) / 2 + 0.4, (z1 + z2) / 2);
      seg.rotation.y = -Math.atan2(z2 - z1, x2 - x1); st.add(seg);
      const trim = rbox(len, 0.34, 2.2, 0.06, M.redDark, (x1 + x2) / 2, (y1 + y2) / 2 + 1.12, (z1 + z2) / 2);
      trim.rotation.y = seg.rotation.y; st.add(trim);
      colliders.push({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, hw: len / 2, hd: 1.1,
        h: (y1 + y2) / 2 + 1.7, y0: (y1 + y2) / 2 - 0.3, ry: seg.rotation.y }); // 柱廊顶梁挡子弹
    }
  }
  // tiered sun temple behind the colonnade (stepped pyramid, not a hall)
  {
    const t = group(0, 0, -72); st.add(t);
    const tiers = [[46, 3.2, 17], [37, 3.2, 14], [28, 3.4, 11.5], [19, 3.6, 9]];
    tiers.forEach(([w, h, d], i) => {
      box(t, w, h, d, i % 2 ? M.stone : M.stoneDark, 0, h / 2 + i * 3.25, -i * 0.9);
      box(t, w + 0.5, 0.42, d + 0.5, M.goldDark, 0, h + i * 3.25 + 0.1, -i * 0.9);
    });
    // central stair up the tiers
    for (let i = 0; i < 12; i++)
      box(t, 7.5 - i * 0.22, 0.55, 1.15, i % 2 ? M.stone : M.redDark, 0, 0.3 + i * 1.08, 9.6 - i * 0.92);
    // shrine + giant gold sun disc on a pylon
    box(t, 11, 6.5, 7, M.stoneDark, 0, 16.2, -3.4);
    box(t, 12, 0.7, 8, M.goldDark, 0, 19.8, -3.4);
    const door = flat(mesh(new THREE.PlaneGeometry(4.6, 5.4), M.dark, 0, 15.6, 0.16));
    t.add(door);
    const doorGlow = flat(mesh(new THREE.PlaneGeometry(4.0, 4.9), M.glow, 0, 15.4, 0.24));
    doorGlow.receiveShadow = false; t.add(doorGlow);
    t.add(cyl(0.55, 0.85, 7.5, M.darkMetal, 0, 23.6, -3.4, 12));
    sunEmblem(t, 0, 30.5, -3.2, 4.6);
    for (const s of [-1, 1]) { // corner braziers + banners on the tiers
      t.add(cyl(0.5, 0.8, 2.0, M.darkMetal, 15.5 * s, 7.6, 3.4, 12));
      const flame = ell(sphere(0.72, M.lavaHot, 15.5 * s, 9.3, 3.4, 14, 11), 1, 1.4, 1);
      flame.castShadow = false; t.add(flame);
      const banner = box(t, 2.4, 8.5, 0.14, M.redCloth, 8.6 * s, 9.6, 4.35);
      banner.castShadow = false;
      sunEmblem(t, 8.6 * s, 12.6, 4.55, 0.72);
      // obelisks flanking the temple
      const ob = group(25.5 * s, 0, 2); t.add(ob);
      box(ob, 3.2, 1.4, 3.2, M.stoneDark, 0, 0.7, 0);
      ob.add(cyl(0.55, 1.15, 13, M.stone, 0, 7.9, 0, 4));
      ob.children[ob.children.length - 1].rotation.y = Math.PI / 4;
      sunEmblem(ob, 0, 15.2, 0, 1.05);
      colliders.push({ x: 25.5 * s, z: -70, r: 1.7, h: 16 }); // 贴方尖碑基座半宽1.6
    }
    colliders.push({ x: 0, z: -72, hw: 23.2, hd: 8.6, h: 20 }); // 神庙正面贴底层台面(此前探出0.7m)
    colliders.push({ x: 0, z: -62.6, hw: 3.8, hd: 1.0, h: 6 }); // 中央楼梯单独挡
  }
  // diagonal palace wings (angled, symmetric) — not side sheds
  function palaceWing(s) {
    const w = group(53 * s, 0, -59); w.rotation.y = -0.52 * s; st.add(w);
    box(w, 30, 10.5, 11, M.stone, 0, 5.25, 0);
    box(w, 30.6, 1.0, 11.6, M.stoneDark, 0, 0.5, 0);
    box(w, 30.6, 0.6, 11.6, M.goldDark, 0, 10.7, 0);
    for (const sd of [-1, 1]) {
      const slab = rbox(31, 0.22, 6.8, 0.09, M.roofTile, 0, 12.1, 2.7 * sd);
      slab.rotation.x = 0.44 * sd; w.add(slab);
    }
    for (let i = 0; i < 7; i++) { // facade columns + tall windows
      const x = -12.6 + i * 4.2;
      w.add(cyl(0.42, 0.5, 8.6, M.stone, x, 5.3, 5.85, 12));
      box(w, 1.15, 0.6, 1.15, M.goldDark, x, 9.9, 5.85);
      if (i < 6) {
        const lit = i % 3 === 1;
        const win = flat(rbox(1.7, 4.6, 0.16, 0.6, lit ? M.glassLit : M.glass, x + 2.1, 5.6, 5.56));
        w.add(win);
        w.add(torus(0.9, 0.14, M.stoneDark, x + 2.1, 7.85, 5.6, Math.PI));
      }
    }
    for (const bx of [-8.4, 8.4]) {
      const banner = box(w, 2.0, 7.6, 0.12, M.redCloth, bx, 5.8, 6.05);
      banner.castShadow = false;
      sunEmblem(w, bx, 8.6, 6.22, 0.58);
    }
    // end tower with sun finial
    w.add(cyl(3.0, 3.4, 14.5, M.stoneDark, 15.5 * s, 7.25, 2.5, 16));
    w.add(mesh(new THREE.ConeGeometry(3.6, 3.2, 16), M.roofTile, 15.5 * s, 16.1, 2.5));
    sunEmblem(w, 15.5 * s, 18.6, 2.5, 0.9);
    colliders.push({ x: 53 * s, z: -59, hw: 15.3, hd: 5.9, h: 14, ry: -0.52 * s }); // OBB同朝向(此前AABB:斜翼拐角大片空气墙+对角穿模)
    colliders.push({ x: 53 * s + Math.cos(-0.52 * s) * 15.5 * s + Math.sin(-0.52 * s) * 2.5,
      z: -59 - Math.sin(-0.52 * s) * 15.5 * s + Math.cos(-0.52 * s) * 2.5, r: 3.5, h: 18 }); // 端塔
    return w;
  }
  palaceWing(-1); palaceWing(1);

  // ---- twin leader statues (pig dictator, stone + gold crown) ----
  function leaderStatue(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    box(g, 5.6, 1.1, 5.6, M.stoneDark, 0, 0.55, 0);
    box(g, 4.4, 1.0, 4.4, M.statueDark, 0, 1.6, 0);
    box(g, 4.8, 0.4, 4.8, M.goldDark, 0, 2.3, 0);
    sunEmblem(g, 0, 1.6, 2.28, 0.62);
    const f = group(0, 2.5, 0); g.add(f);
    f.add(ell(sphere(1.55, M.statue, 0, 2.2, -0.1, 20, 15), 0.95, 1.15, 0.92)); // body
    f.add(ell(sphere(1.05, M.statue, 0, 1.85, 0.72, 16, 12), 0.88, 1.0, 0.72));  // belly
    sunEmblem(f, 0, 1.95, 1.52, 0.5);
    const cape = rbox(3.4, 5.6, 0.45, 0.18, M.redDark, 0, 2.6, -1.45);
    cape.rotation.x = 0.08; f.add(cape);
    for (const s of [-1, 1]) {
      const leg = capsule(0.44, 0.9, M.statueDark, 0.68 * s, 0.55, 0.1); f.add(leg);
      const ear = mesh(new THREE.ConeGeometry(0.36, 0.85, 10), M.statue, 0.64 * s, 5.15, -0.05);
      ear.scale.set(1, 1, 0.45); ear.rotation.z = -0.5 * s; f.add(ear);
    }
    const armR = capsule(0.38, 1.5, M.statue, 1.85, 4.1, 0.25);   // raised salute arm
    armR.rotation.z = -0.95; f.add(armR);
    f.add(sphere(0.42, M.statue, 2.85, 5.05, 0.25, 13, 10));
    const armL = capsule(0.38, 1.3, M.statue, -1.8, 2.9, 0.55);   // arm on banner pole
    armL.rotation.set(-0.5, 0, 0.7); f.add(armL);
    f.add(cyl(0.06, 0.06, 6.4, M.darkMetal, -2.7, 3.2, 1.15, 8));
    const flag = box(f, 1.7, 2.6, 0.1, M.redCloth, -1.8, 5.2, 1.15);
    flag.castShadow = false;
    sunEmblem(f, -1.8, 5.7, 1.28, 0.42);
    f.add(ell(sphere(0.92, M.statue, 0, 4.55, 0.14, 20, 15), 1, 0.95, 0.98)); // head
    const snout = cyl(0.38, 0.44, 0.38, M.statueDark, 0, 4.4, 1.05, 18);
    snout.rotation.x = Math.PI / 2 - 0.12; snout.scale.set(1.15, 1, 1); f.add(snout);
    for (const s of [-1, 1]) {
      f.add(sphere(0.11, M.dark, 0.17 * s, 4.45, 1.26, 10, 8));
      const eye = sphere(0.13, M.lavaHot, 0.37 * s, 4.82, 0.9, 11, 8);
      eye.castShadow = false; f.add(eye);
      const tusk = mesh(new THREE.ConeGeometry(0.09, 0.72, 9), M.bone, 0.52 * s, 4.05, 0.88);
      tusk.rotation.set(-0.35, 0, -0.3 * s); f.add(tusk);
    }
    f.add(cyl(0.58, 0.64, 0.38, M.gold, 0, 5.5, 0.02, 18));       // crown
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      const spike = mesh(new THREE.ConeGeometry(0.11, i % 2 ? 0.42 : 0.64, 8), M.gold,
        Math.sin(a) * 0.58, 5.95, 0.02 + Math.cos(a) * 0.54);
      spike.rotation.set(Math.cos(a) * 0.22, 0, -Math.sin(a) * 0.22); f.add(spike);
    }
    colliders.push({ x, z, hw: 2.8, hd: 2.8, h: 2.5, ry }); // 基座方盒贴可见5.6宽
    colliders.push({ x, z, r: 1.95, h: 9.5 });
  }
  leaderStatue(-19, -23, 0.18);
  leaderStatue(19, -23, -0.18);

  // ---- propaganda screen towers around the plaza ----
  function screenTower(x, z, ry, text, tall = 1) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    box(g, 3.4, 1.2, 3.4, M.stoneDark, 0, 0.6, 0);
    g.add(cyl(0.34, 0.5, 6.4 * tall, M.darkMetal, 0, 3.2 * tall + 0.8, 0, 12));
    for (const s of [-1, 1]) {
      const brace = cyl(0.09, 0.09, 4.6 * tall, M.darkMetal, 1.15 * s, 2.6 * tall, -0.7, 8);
      brace.rotation.z = 0.42 * s; g.add(brace);
    }
    const scrY = 6.4 * tall + 2.6;
    box(g, 7.4, 5.6, 0.5, M.darkMetal, 0, scrY, 0);
    const face = flat(mesh(new THREE.PlaneGeometry(6.9, 5.1), screenMat(text), 0, scrY, 0.28));
    face.receiveShadow = false; g.add(face);
    box(g, 7.7, 0.42, 0.8, M.goldDark, 0, scrY + 3.0, 0);
    sunEmblem(g, 0, scrY + 3.9, 0.2, 0.72);
    const banner = box(g, 1.5, 4.4, 0.1, M.redCloth, -2.6, scrY - 4.6, 0.35);
    banner.castShadow = false;
    colliders.push({ x, z, hw: 1.7, hd: 1.7, h: 1.2, ry }); // 底座贴可见3.4宽
    colliders.push({ x, z, r: 0.55, h: scrY, boss: true }); // 立柱
    colliders.push({ x, z, hw: 3.85, hd: 0.45, h: scrY + 3.2, ry, bossOnly: true, y0: scrY - 2.8 }); // 屏面防Boss穿屏,玩家从下过
  }
  screenTower(-25, 40, 0.5, '太阳永不落');
  screenTower(25, 40, -0.5, '领袖万岁');
  screenTower(-27, -4, Math.PI / 2 - 0.35, '忠于太阳', 0.9);
  screenTower(27, -4, -Math.PI / 2 + 0.35, '忠于领袖', 0.9);
  screenTower(-24, 66, 0.25, '永恒太阳城', 1.1);
  screenTower(24, 66, -0.25, '肥猪万岁', 1.1); // 第六关主题宣传屏, 不用第一关标语

  // ================= abandoned-residence street districts =================
  // Irregular leaning houses, boarded windows, collapsed roofs. Alleys
  // between clusters lead from flank corridors to the lanes behind the
  // wings (x=+/-74). Facades face the plaza (local +Z after rotation).
  function house(x, z, w, d, h, ry, mat, ruin = 0) {
    const b = group(x, 0, z); b.rotation.y = ry;
    b.rotation.z = ruin * 0.018;                       // slight lean
    st.add(b);
    box(b, w, h, d, mat, 0, h / 2, 0);
    box(b, w + 0.4, 0.8, d + 0.4, M.stoneDark, 0, 0.4, 0);
    box(b, w + 0.45, 0.36, d + 0.45, M.stoneDark, 0, h - 0.05, 0);
    // broken pitched roof: one slab sagging / missing chunk
    for (const s of [-1, 1]) {
      if (ruin > 1 && s > 0) continue;                 // collapsed half
      const slab = rbox(w + 0.9, 0.18, d / 2 + 1.0, 0.08, M.roofTile, 0,
        h + d * 0.115 - (ruin > 0 && s < 0 ? 0.35 : 0), (d / 4) * s);
      slab.rotation.x = 0.42 * s + (ruin > 0 && s < 0 ? 0.13 : 0); b.add(slab);
    }
    const ridge = cyl(0.18, 0.18, w * (ruin > 1 ? 0.55 : 1) + 0.6, M.roofTile,
      ruin > 1 ? -w * 0.2 : 0, h + d * 0.23 + 0.05, 0, 10);
    ridge.rotation.z = Math.PI / 2; b.add(ridge);
    box(b, 0.75, 1.7, 0.75, M.houseC, w * 0.3, h + d * 0.2 + 0.5, 0);   // chimney
    const floors = h > 8 ? [0.32, 0.62, 0.86] : [0.42, 0.74];
    const nWin = Math.max(2, Math.floor(w / 3.6));
    floors.forEach((fy, fi) => {
      for (let i = 0; i < nWin; i++) {
        const wx = -w / 2 + (i + 0.5) * (w / nWin);
        const lit = (i + fi * 2 + Math.round(x)) % 6 === 0;
        const win = flat(rbox(1.15, 1.7, 0.14, 0.35, lit ? M.glassLit : M.glass, wx, h * fy, d / 2 + 0.05));
        b.add(win);
        box(b, 1.35, 0.14, 0.26, M.stoneDark, wx, h * fy - 0.95, d / 2 + 0.1);
        if ((i + fi) % 2 === 0) {                      // boarded-up planks
          for (let k = 0; k < 3; k++) {
            const plank = box(b, 1.45, 0.24, 0.07, M.woodDark, wx, h * fy - 0.55 + k * 0.55, d / 2 + 0.16);
            plank.rotation.z = (k - 1) * 0.16;
          }
        }
        // scorch streak under window
        const streak = box(b, 0.6, h * 0.2, 0.06, M.charred, wx, h * fy - 1.5, d / 2 + 0.07);
        streak.castShadow = false;
      }
    });
    const door = box(b, 1.7, 3.0, 0.16, M.woodDark, w * 0.28, 1.5, d / 2 + 0.06);
    door.rotation.z = ruin * 0.03;
    box(b, 2.3, 0.3, 1.1, M.stoneDark, w * 0.28, 3.25, d / 2 + 0.45);   // porch slab
    if (ruin === 0) {                                  // faded banner remnant
      const banner = box(b, 1.4, h * 0.5, 0.09, M.redDark, -w * 0.38, h * 0.55, d / 2 + 0.13);
      banner.castShadow = false;
      sunEmblem(b, -w * 0.38, h * 0.74, d / 2 + 0.22, 0.36);
    }
    // rubble heap against the facade
    const heap = ell(sphere(w * 0.22, M.rock, -w * 0.25, 0.15, d / 2 + 1.0, 11, 8), 1.5, 0.42, 0.8);
    b.add(heap);
    colliders.push({ x, z, hw: w / 2 + 0.05, hd: d / 2 + 0.05, h: h + 2.5, ry }); // OBB贴墙面
    // 门前瓦砾堆独立低碰撞(此前无碰撞可穿堆, 堆体探出墙面约1m)
    colliders.push({ x: x + Math.cos(ry) * (-w * 0.25) + Math.sin(ry) * (d / 2 + 1.0),
      z: z - Math.sin(ry) * (-w * 0.25) + Math.cos(ry) * (d / 2 + 1.0),
      hw: w * 0.3, hd: 0.75, h: 0.95, ry });
    return b;
  }
  // west district (facades east toward plaza), alleys at z~28, 2, -26
  house(-55, 48, 15, 12, 9, Math.PI / 2 + 0.1, M.houseA, 1);
  house(-58, 25, 14, 11, 7, Math.PI / 2 - 0.14, M.houseB, 2);
  house(-53, 1, 14, 12, 10.5, Math.PI / 2 + 0.06, M.houseC, 0);
  house(-59, -20, 13, 11, 8, Math.PI / 2 - 0.1, M.houseA, 1);
  house(-54, -46, 15, 12, 9.5, Math.PI / 2 + 0.12, M.houseB, 0);
  house(-66, 58, 14, 10, 6.5, Math.PI / 2 - 0.2, M.houseC, 2);
  house(-68, -58, 15, 11, 7.5, 0.15, M.houseA, 1);
  // east district (asymmetric mirror), alleys at z~32, 6, -18
  house(56, 44, 15, 12, 8.5, -Math.PI / 2 - 0.08, M.houseB, 0);
  house(54, 20, 15, 11, 10, -Math.PI / 2 + 0.13, M.houseA, 1);
  house(59, -4, 14, 12, 7.5, -Math.PI / 2 - 0.05, M.houseC, 2);
  house(55, -41, 16, 11, 9, -Math.PI / 2 + 0.1, M.houseB, 1);
  house(66, 56, 14, 10, 7, -Math.PI / 2 + 0.18, M.houseA, 0);
  house(67, -62, 15, 11, 8, -0.12, M.houseC, 1);
  // south street behind spawn (facades north)
  house(-38, 72, 18, 11, 8, Math.PI + 0.08, M.houseC, 1);
  house(38, 73, 17, 11, 9, Math.PI - 0.1, M.houseA, 2);
  house(-62, 74, 15, 10, 6.5, Math.PI - 0.06, M.houseB, 0);
  house(62, 75, 15, 10, 7, Math.PI + 0.07, M.houseB, 1);

  // ================= perimeter: scorched rock ridge + sun gate =================
  function ridgeRun(x, z, len, ry, gapAt = null) {
    const w = group(x, 0, z); w.rotation.y = ry; st.add(w);
    box(w, len, 2.6, 2.2, M.scorched, 0, 1.3, 0);
    const n = Math.floor(len / 6);
    for (let i = 0; i <= n; i++) {
      const px = -len / 2 + i * (len / n);
      if (gapAt !== null && Math.abs(px - gapAt) < 7) continue;   // gate gap
      const hgt = 4.6 + ((i * 37) % 5) * 0.9;
      const spike = mesh(new THREE.ConeGeometry(2.5, hgt, 7), i % 2 ? M.rock : M.scorched, px, hgt / 2 + 1.2, 0);
      spike.rotation.y = i * 0.7; spike.scale.z = 0.62; w.add(spike);
      if (i % 4 === 0) {                                          // banner pole
        w.add(cyl(0.07, 0.09, 6.8, M.darkMetal, px, 5.4, 1.5, 8));
        const flag = box(w, 2.2, 1.5, 0.09, M.redCloth, px + 1.1, 8.0, 1.5);
        flag.castShadow = false;
        sunEmblem(w, px + 1.1, 8.0, 1.62, 0.42);
      }
    }
    colliders.push({ x, z, hw: len / 2, hd: 1.6, h: 8, ry });
  }
  ridgeRun(0, -85.5, 174, 0);
  ridgeRun(-85.5, 0, 174, Math.PI / 2);
  ridgeRun(85.5, 0, 174, Math.PI / 2);
  ridgeRun(0, 85.5, 174, 0, 0);
  // south sun gate (behind spawn)
  for (const s of [-1, 1]) {
    st.add(cyl(2.2, 2.7, 11, M.stoneDark, 8.5 * s, 5.5, 85, 14));
    st.add(mesh(new THREE.ConeGeometry(3.0, 2.8, 14), M.roofTile, 8.5 * s, 12.4, 85));
    sunEmblem(st, 8.5 * s, 14.6, 85, 0.95);
    const door = box(st, 5.6, 6.4, 0.4, M.woodDark, 2.9 * s, 3.2, 85.5);
    box(st, 5.6, 0.55, 0.48, M.redDark, 2.9 * s, 5.2, 85.5);
    colliders.push({ x: 8.5 * s, z: 85, r: 2.8, h: 15 });
    colliders.push({ x: 2.9 * s, z: 85.5, hw: 2.85, hd: 0.6, h: 6.6 });
  }
  st.add(torus(8.5, 0.5, M.stoneDark, 0, 8.6, 85, Math.PI));
  sunEmblem(st, 0, 13.2, 84.6, 1.7).rotation.y = Math.PI;

  // distant backdrop: scorched hills + ruined sun towers
  function hill(x, z, r, h) {
    const m = mesh(new THREE.ConeGeometry(r, h, 9), M.far, x, h / 2 - 1, z);
    m.castShadow = false; m.receiveShadow = false; // 远景不进阴影图
    m.rotation.y = rnd() * 3; st.add(m);
    const top = mesh(new THREE.ConeGeometry(r * 0.42, h * 0.4, 9), M.scorched, x, h * 0.8 - 1, z);
    top.castShadow = false; top.receiveShadow = false;
    top.rotation.y = m.rotation.y; st.add(top);
  }
  hill(-78, -132, 50, 44); hill(24, -148, 60, 52); hill(96, -124, 44, 38);
  hill(-136, -44, 48, 42); hill(-130, 56, 44, 36);
  hill(136, -30, 50, 44); hill(130, 64, 44, 38);
  hill(-70, 134, 48, 40); hill(76, 136, 52, 42);
  function farTower(x, z, h, ry) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    b.add(cyl(5.5, 7, h, M.far, 0, h / 2, 0, 12));
    b.add(mesh(new THREE.ConeGeometry(6.4, h * 0.34, 12), M.roofTile, 0, h + h * 0.16, 0));
    b.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } }); // 远景塔不进阴影图
    sunEmblem(b, 0, h * 0.72, 6.2, 2.0);
  }
  farTower(-112, -80, 24, 0.5); farTower(110, -86, 27, -0.4);
  farTower(-118, 34, 20, 1.2); farTower(118, 48, 22, -1.1);
  farTower(-48, -122, 26, 0.1); farTower(60, 120, 21, 3.0);

  // ================= midfield cover (plaza ring + street mouths) =================
  function deadTree(x, z, s, ry, collide = true) {
    const t = group(x, 0, z); t.rotation.y = ry; st.add(t);
    t.add(cyl(0.2 * s, 0.46 * s, 3.4 * s, M.charred, 0, 1.7 * s, 0, 10));
    t.add(ell(sphere(0.85 * s, M.scorched, 0, 0.18, 0, 11, 8), 1.3, 0.4, 1.3));
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + 0.4;
      const br = cyl(0.04 * s, 0.13 * s, (2.1 + (i % 3) * 0.5) * s, M.charred,
        Math.cos(a) * 0.95 * s, 4.0 * s, Math.sin(a) * 0.95 * s, 7);
      br.rotation.set(Math.sin(a) * 0.85, 0, -Math.cos(a) * 0.85); t.add(br);
      const tw = cyl(0.02 * s, 0.05 * s, 1.25 * s, M.charred,
        Math.cos(a) * 1.8 * s, 5.0 * s, Math.sin(a) * 1.8 * s, 6);
      tw.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1); t.add(tw);
    }
    if (collide) colliders.push({ x, z, r: 0.55 * s, h: 6.2 * s }); // 贴树干/根盘(此前0.8s树周空气圈)
  }
  [[-15, 30, 1.1], [16, 26, 1.0], [-20, 12, 1.2], [21, 14, 1.05],
   [-16, -12, 1.0], [17, -14, 1.15], [-40, 34, 1.25], [41, 30, 1.2],
   [-42, -14, 1.3], [43, -20, 1.25], [-40, -34, 1.15], [40, 52, 1.2],
   [-24, 56, 1.1], [26, -36, 1.1], [-72, 22, 1.35], [72, 8, 1.3],
   [-72, -36, 1.3], [72, -44, 1.35], [-14, 62, 0.95], [15, 60, 1.0],
  ].forEach(([x, z, s]) => deadTree(x, z, s, rnd() * 3));
  { const before = st.children.length;
    for (let i = 0; i < 26; i++) { // dead forest beyond the ridge
      const a = i / 26 * Math.PI * 2 + rnd() * 0.18, d = 102 + rnd() * 26;
      deadTree(Math.cos(a) * d, Math.sin(a) * d, 1.5 + rnd() * 0.7, rnd() * 3, false);
    }
    for (let i = before; i < st.children.length; i++)
      st.children[i].traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  } // 围墙外枯林不进阴影图

  function altar(x, z, s, ry) { // sun altar cover
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    box(g, 4.6 * s, 0.5, 4.6 * s, M.statueDark, 0, 0.25, 0);
    box(g, 3.6 * s, 0.5, 3.6 * s, M.statue, 0, 0.75, 0);
    box(g, 2.4 * s, 1.1, 2.4 * s, M.statueDark, 0, 1.55, 0);
    g.add(cyl(0.14 * s, 0.2 * s, 1.1, M.darkMetal, 0, 2.45, 0, 10));
    sunEmblem(g, 0, 3.3 * s, 0, 0.85 * s);
    for (const sd of [-1, 1]) {
      g.add(cyl(0.26, 0.42, 1.0, M.darkMetal, 1.9 * sd * s, 0.5, 1.6 * s, 11));
      const flame = ell(sphere(0.34, M.lavaHot, 1.9 * sd * s, 1.25, 1.6 * s, 12, 9), 1, 1.35, 1);
      flame.castShadow = false; g.add(flame);
    }
    colliders.push({ x, z, hw: 2.3 * s, hd: 2.3 * s, h: 2.2, ry }); // 贴祭坛底座4.6s宽
    colliders.push({ x, z, r: 0.95 * s, h: 4.4 * s });
  }
  altar(-23, 22, 1.05, 0.6); altar(23, 24, 1.0, -0.6);
  altar(-23, -14, 0.95, 0.9); altar(23, -14, 1.0, -0.9);
  altar(-41, 8, 1.1, 1.2); altar(42, -2, 1.05, -1.1);

  function rubbleBarricade(x, z, ry) { // collapsed masonry + beams + banner scrap
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    for (let i = 0; i < 7; i++) {
      const s = 0.5 + rnd() * 0.55;
      const rock = ell(sphere(s, i % 2 ? M.rock : M.houseC,
        -1.9 + i * 0.62 + (rnd() - 0.5) * 0.3, s * 0.5, (rnd() - 0.5) * 0.7, 10, 8), 1.15, 0.75, 0.95);
      rock.rotation.y = rnd() * 3; g.add(rock);
    }
    box(g, 4.4, 0.75, 1.1, M.stoneDark, 0, 0.38, 0);
    const beam = box(g, 4.8, 0.24, 0.3, M.woodDark, 0.2, 1.25, 0.1);
    beam.rotation.z = 0.1;
    const scrap = box(g, 1.3, 1.1, 0.08, M.redDark, -1.5, 0.95, 0.62);
    scrap.castShadow = false;
colliders.push({ x, z, hw: 2.3, hd: 0.65, h: 1.5, ry }); // 瓦砾路障薄盒
  }
  rubbleBarricade(-9, 36, 0.25); rubbleBarricade(10, 18, -0.3);
  rubbleBarricade(-10, -6, 0.4); rubbleBarricade(11, -16, -0.25);
  rubbleBarricade(-40, 44, 0.9); rubbleBarricade(41, 46, -0.8);
  rubbleBarricade(-41, -26, 1.1); rubbleBarricade(42, -38, -1.0);
  rubbleBarricade(-18, 50, -0.4); rubbleBarricade(19, -30, 0.5);

  function bonePile(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(ell(sphere(1.15, M.scorched, 0, 0.18, 0, 13, 9), 1.25, 0.4, 1.1));
    for (let i = 0; i < 4; i++) {
      const sx = (rnd() - 0.5) * 1.9, sz = (rnd() - 0.5) * 1.6;
      g.add(ell(sphere(0.3, M.bone, sx, 0.42, sz, 13, 10), 0.9, 1, 1.05));
      for (const sd of [-1, 1]) g.add(sphere(0.07, M.dark, sx + 0.11 * sd, 0.46, sz + 0.26, 9, 7));
    }
    for (let i = 0; i < 5; i++) {
      const rib = torus(0.75 - i * 0.07, 0.05, M.bone, -0.7 + i * 0.34, 0.12, -0.3, Math.PI);
      rib.rotation.y = Math.PI / 2; g.add(rib);
    }
    for (let i = 0; i < 5; i++) {
      const bone = capsule(0.06, 0.85, M.bone, (rnd() - 0.5) * 2.2, 0.16, (rnd() - 0.5) * 1.8);
      bone.rotation.set(Math.PI / 2, 0, rnd() * 3); g.add(bone);
    }
    colliders.push({ x, z, r: 1.35, h: 1.1 }); // 贴骨堆土丘半径1.44的实高部分
  }
  bonePile(-13, 22, 0.4); bonePile(14, 34, -0.5); bonePile(-15, -18, 0.9);
  bonePile(16, 2, -0.7); bonePile(-41, 20, 1.1); bonePile(42, 12, -0.9);
  bonePile(-24, -34, 0.3); bonePile(25, 52, -0.4);

  function lavaTrench(x, z, ry, len = 9) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(flat(rbox(len, 0.1, 1.7, 0.04, M.charred, 0, 0.05, 0)));
    const flow = flat(rbox(len - 0.6, 0.06, 1.05, 0.03, M.lava, 0, 0.11, 0));
    flow.receiveShadow = false; g.add(flow);
    for (let i = 0; i < 6; i++) {
      const bx = -len / 2 + (i + 0.5) * len / 6;
      const hot = flat(mesh(new THREE.CircleGeometry(0.42, 16), M.lavaHot, bx, 0.15, i % 2 ? 0.22 : -0.22));
      hot.rotation.x = -Math.PI / 2; hot.receiveShadow = false; g.add(hot);
      for (const sd of [-1, 1]) {
        const slab = ell(sphere(0.55, M.rock, bx + (rnd() - 0.5) * 0.5, 0.3, 1.25 * sd, 10, 8), 1.2, 0.62, 0.9);
        slab.rotation.y = rnd() * 3; g.add(slab);
      }
    }
// 只挡两侧石板, 熔岩沟可跳过/跨过; 逐块圆碰撞(此前整条连续墙: 石板间隙空气墙)
    for (const sd of [-1, 1]) for (let i = 0; i < 6; i++) {
      const bx = -len / 2 + (i + 0.5) * len / 6;
      colliders.push({ x: x + Math.cos(ry) * bx + Math.sin(ry) * 1.25 * sd,
        z: z - Math.sin(ry) * bx + Math.cos(ry) * 1.25 * sd, r: 0.62, h: 0.65 }); }
  }
  lavaTrench(-19, 42, 0.4); lavaTrench(20, 8, -0.55); lavaTrench(-21, -24, 0.85);
  lavaTrench(-42, -4, 1.25); lavaTrench(43, 26, -1.0); lavaTrench(24, -38, -0.4);

  function brokenCart(x, z, ry) { // overturned street cart, spilled crates
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const bed = box(g, 3.2, 0.35, 1.9, M.woodDark, 0, 0.95, 0);
    bed.rotation.z = 0.14;
    for (const s of [-1, 1]) {
      const wheel = torus(0.72, 0.1, M.woodDark, 1.1 * s, 0.72, 1.0);
      g.add(wheel);
      const shaft = cyl(0.06, 0.06, 2.6, M.woodDark, 2.6, 0.7, 0.55 * s, 8);
      shaft.rotation.z = Math.PI / 2 - 0.25; g.add(shaft);
    }
    box(g, 1.0, 1.0, 1.0, M.wood, -0.7, 1.6, 0.1);
    const spilled = box(g, 0.9, 0.9, 0.9, M.wood, 1.9, 0.45, 1.5);
    spilled.rotation.set(0.4, 0.7, 0.2);
    const cloth = box(g, 2.2, 0.12, 1.5, M.redDark, -0.4, 1.25, -0.2);
    cloth.rotation.z = -0.18; cloth.castShadow = false;
    colliders.push({ x: x + Math.cos(ry) * 0.6, z: z - Math.sin(ry) * 0.6,
      hw: 2.1, hd: 1.0, h: 2.1, ry }); // 板车OBB贴车身/车把
  }
  brokenCart(-12, 44, 0.7); brokenCart(13, -24, -0.9);
  brokenCart(-40, -40, 1.3); brokenCart(41, -12, -1.2);
  brokenCart(-25, 34, -0.4); brokenCart(26, 44, 0.5);

  function crateStack(x, z, ry) {
    const c = group(x, 0, z); c.rotation.y = ry; st.add(c);
    box(c, 1.15, 1.15, 1.15, M.wood, 0, 0.58, 0);
    box(c, 1.22, 0.14, 1.22, M.woodDark, 0, 1.22, 0);
    box(c, 0.92, 0.92, 0.92, M.wood, 0.95, 0.46, 0.35);
    const top = box(c, 0.85, 0.85, 0.85, M.wood, -0.1, 1.68, -0.05);
    top.rotation.y = 0.4;
    colliders.push({ x, z, hw: 0.6, hd: 0.6, h: 2.2, ry });
    colliders.push({ x: x + Math.cos(ry) * 0.95 + Math.sin(ry) * 0.35,
      z: z - Math.sin(ry) * 0.95 + Math.cos(ry) * 0.35, hw: 0.5, hd: 0.5, h: 0.95, ry });
  }
  crateStack(-14, 52, 0.4); crateStack(15, 48, -0.3); crateStack(-26, 8, 0.9);
  crateStack(26, -22, 0.2); crateStack(-41, 54, 1.1); crateStack(42, 38, -0.8);
  crateStack(-42, -48, 0.3); crateStack(43, -50, -0.5);

  // sun lanterns on curved posts around the plaza (4 real lights)
  function lantern(x, z, ry, real) {
    const l = group(x, 0, z); l.rotation.y = ry; st.add(l);
    l.add(cyl(0.3, 0.45, 0.7, M.stoneDark, 0, 0.35, 0, 12));
    l.add(cyl(0.07, 0.11, 4.6, M.darkMetal, 0, 2.6, 0, 10));
    const arm = torus(0.85, 0.06, M.darkMetal, 0.8, 4.9, 0, Math.PI * 0.62);
    arm.rotation.z = Math.PI * 0.95; l.add(arm);
    l.add(cyl(0.05, 0.05, 0.5, M.darkMetal, 1.55, 4.55, 0, 8));
    const cage = mesh(new THREE.OctahedronGeometry(0.42, 0), M.goldDark, 1.55, 3.95, 0);
    cage.scale.set(1, 1.35, 1); l.add(cage);
    const bulb = sphere(0.24, M.bulb, 1.55, 3.95, 0, 13, 10);
    bulb.castShadow = false; l.add(bulb);
    colliders.push({ x, z, r: 0.42, h: 5.2 });
    if (real) {
      const pl = new THREE.PointLight(0xffc98a, 11, 26, 1.9);
      pl.position.set(x + Math.cos(ry) * 1.55, 3.95, z - Math.sin(ry) * 1.55);
      root.add(pl); lampLights.push(pl);
    }
  }
  lantern(-18, 28, 0.7, true); lantern(18, 28, Math.PI - 0.7, false);
  lantern(-27, 4, 0, false); lantern(27, 4, Math.PI, true);
  lantern(-18, -18, 0.5, true); lantern(18, -18, Math.PI - 0.5, false);
  lantern(-11, 46, 0.4, false); lantern(11, 46, Math.PI - 0.4, true);
  lantern(-41, 28, 0.3, false); lantern(41, 20, Math.PI - 0.3, false);
  lantern(-41, -20, 0.3, false); lantern(41, -28, Math.PI - 0.3, false);

  // yellow smoke columns rising from ruins (static, unmerged transparency)
  for (const [x, z, s] of [[-54, 24, 1], [58, -8, 1.2], [-38, 72, 0.9], [53, -59, 0.8], [-66, 58, 1.1]]) {
    const col = group(x, 0, z); col.userData.noMerge = true; st.add(col);
    for (let i = 0; i < 6; i++) {
      const puff = ell(sphere((1.6 + i * 0.55) * s, M.smoke,
        i * 0.9 * s, 9 + i * 2.6 * s, -i * 0.4 * s, 12, 9), 1.35, 0.62, 1.1);
      puff.castShadow = false; puff.receiveShadow = false; col.add(puff);
    }
  }

  // ================= pickups =================
  const ammoCrates = [
    buildAmmoCrate(-8, 44.5, 0.5), buildAmmoCrate(10, 44, -0.5),    // spawn(西箱避开基座,此前嵌入)
    buildAmmoCrate(-22, 16, 0.9), buildAmmoCrate(22, 18, -0.9),    // plaza rim
    buildAmmoCrate(-15, -29, 0.4), buildAmmoCrate(15, -29, -0.4),  // arena approach
  ];
  const explosives = [
    buildSunOilTank(12.5, 31),           // ahead-right of spawn
    buildSunOilTank(-24, -2),          // plaza west rim
    buildSunOilTank(26, -10.5), // 避开基座(此前嵌入)          // plaza east rim
    buildSunOilTank(-12, -31),         // arena approach
  ];
  ammoCrates.forEach(c => root.add(c));
  explosives.forEach(e => root.add(e));

  // deterministic scatter, kept out of centre + flank corridors
  const keepOut = [[0, 50, 6], [0, -38, 11], [0, 4, 9],
    ...ammoCrates.map(c => [c.position.x, c.position.z, 3.5]),
    ...explosives.map(e => [e.position.x, e.position.z, 3.5])];
  const hitsCollider = (x, z, pad) => colliders.some(c => c.r !== undefined
    ? Math.hypot(x - c.x, z - c.z) < c.r + pad
    : Math.abs(x - c.x) < c.hw + pad && Math.abs(z - c.z) < c.hd + pad);
  const clearSpot = (x, z, pad) =>
    !(Math.abs(x) < 7 && z > -52 && z < 58) &&
    !(Math.abs(Math.abs(x) - 34) < 4.6 && z > -64 && z < 72) &&
    !keepOut.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr) &&
    !hitsCollider(x, z, pad);
  for (let i = 0, placed = 0; i < 420 && placed < 130; i++) {
    const x = (rnd() * 2 - 1) * 80, z = (rnd() * 2 - 1) * 80;
    if (!clearSpot(x, z, 0.4)) continue;
    const r = rnd();
    if (r < 0.36) {
      const tuft = mesh(new THREE.ConeGeometry(0.3 + rnd() * 0.24, 0.55 + rnd() * 0.4, 8),
        M.dryGrass, x, 0.28, z);
      tuft.castShadow = false; st.add(tuft);
    } else if (r < 0.58) {
      const s = 0.16 + rnd() * 0.36;
      const rock = ell(sphere(s, rnd() < 0.5 ? M.rock : M.scorched, x, s * 0.45, z, 9, 7), 1, 0.6, 0.8);
      rock.rotation.y = rnd() * 3; st.add(rock);
    } else if (r < 0.76) {
      const fiss = flat(rbox(1.4 + rnd() * 1.6, 0.03, 0.24, 0.01,
        rnd() < 0.5 ? M.lava : M.lavaHot, x, 0.05, z));
      fiss.rotation.y = rnd() * 3; fiss.receiveShadow = false; st.add(fiss);
    } else if (r < 0.89) {
      if (rnd() < 0.5) {
        st.add(ell(sphere(0.26, M.bone, x, 0.3, z, 12, 9), 0.9, 1, 1.05));
        st.add(sphere(0.06, M.dark, x + 0.1, 0.34, z + 0.22, 8, 6));
        st.add(sphere(0.06, M.dark, x - 0.1, 0.34, z + 0.22, 8, 6));
      } else {
        const bone = capsule(0.055, 0.8, M.bone, x, 0.14, z);
        bone.rotation.set(Math.PI / 2, 0, rnd() * 3); st.add(bone);
      }
    } else {
      const log = cyl(0.16, 0.2, 1.4 + rnd(), M.charred, x, 0.18, z, 9);
      log.rotation.set(0, rnd() * Math.PI, Math.PI / 2); st.add(log);
    }
    placed++;
  }
  // drifting yellow dust / ash motes in daylight (1 draw call)
  {
    const n = 220, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (rnd() - 0.5) * 160;
      pos[i * 3 + 1] = 0.5 + rnd() * 5;
      pos[i * 3 + 2] = (rnd() - 0.5) * 160;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xd8a84d,
      size: 0.15, transparent: true, opacity: 0.5, depthWrite: false }));
    pts.frustumCulled = false; pts.userData.noMerge = true; st.add(pts);
  }

  st.traverse(o => { if (o.isMesh && o.castShadow) o.receiveShadow = true; }); // 远景不接收也不投射阴影
  mergeByMaterial(st, { sector: 56 }); // 分区合并: 整图合并的65k面网格永不被视锥/阴影裁剪
  return { group: root, explosives, ammoCrates, lampLights, colliders, bounds: 83.5 };
}
