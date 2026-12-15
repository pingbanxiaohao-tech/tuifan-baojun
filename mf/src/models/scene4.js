// Stage 4 full map (176x176, same size as stages 1-3): snowfield tiger
// territory — snow pine forest, frozen lake, hunter cabins, prayer-flag
// poles, snowdrifts, wooden fences, ice crystal clusters, north cliff with
// tiger statues. Player spawn z=50, boss z=-38 on a frozen arena disc.
// Static geometry merged by material; ammo crates + ice powder kegs stay
// separate for gameplay. Midfield is themed and filled, center packed-snow
// avenue stays readable from spawn. All daytime, reflection restrained.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT, pbr } from '../materials.js?v=20261215-1050';
import { sphere, capsule, cyl, lathe, ell, group, mesh, mergeByMaterial } from './helpers.js?v=20261215-1050';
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

// ice powder keg explosive: wooden keg, red hazard band, glowing ice
// crystal cluster on top, ground ring + light pillar (visible from spawn).
// Same gameplay contract as stage 1 barrels (hp 30, 400 center, chain).
let _kegMats = null;
export function buildIceKeg(x, z) {
  if (!_kegMats) _kegMats = {
    wood: pbr('wood', { rx: 2, ry: 1.4, bump: 0.8, color: 0x9a7a5c }),
    band: new THREE.MeshStandardMaterial({ color: 0xc03028, roughness: 0.45,
      emissive: 0x7a1408, emissiveIntensity: 0.6 }),
    ice: new THREE.MeshStandardMaterial({ color: 0x9fd8ee, roughness: 0.16,
      transparent: true, opacity: 0.9, emissive: 0x2a7aa8, emissiveIntensity: 1.1,
      envMapIntensity: 0.85 }),
    snow: new THREE.MeshStandardMaterial({ color: 0xf2f6fa, roughness: 0.92, envMapIntensity: 0.25 }),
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
  g.add(ell(sphere(0.42, _kegMats.snow, 0, 1.52, 0, 16, 11), 1, 0.42, 1)); // snow cap
  for (let i = 0; i < 5; i++) { // ice crystal cluster bursting from top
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
  g.userData = { explosive: true, marker: null, ring, radius: 10, damage: 400, hp: 30 };
  return g;
}

export function buildScene4() {
  const root = group();
  const st = group(); root.add(st);
  const colliders = [];
  const rnd = mulberry32(20261217);
  const M = {
    ground: pbr('ground', { rx: 22, ry: 22, bump: 0.7, env: 0.2, color: 0xeaf3f9 }),
    apron: pbr('ground', { rx: 40, ry: 40, bump: 0.5, env: 0.14, color: 0xcddce6 }),
    packed: pbr('ground', { rx: 14, ry: 14, bump: 0.6, env: 0.22, color: 0xc9dde9 }),
    brick: pbr('brick', { rx: 8, ry: 2.4, bump: 1.1, color: 0xb4bcc2 }),
    brickBig: pbr('brick', { rx: 16, ry: 3.2, bump: 0.9, color: 0x9d9a92 }),
    brickWall: pbr('brick', { rx: 28, ry: 1.6, bump: 0.8, color: 0x93908a }),
    conc: MAT.concrete,
    rust: MAT.rustMetal,
    wood: MAT.wood,
    woodDark: pbr('wood', { rx: 2, ry: 2, bump: 0.8, color: 0x8a7458 }),
    glass: MAT.glassDark,
    darkMetal: MAT.darkMetal,
    sandbag: MAT.sandbag,
    bulb: new THREE.MeshStandardMaterial({ color: 0xffe2b8, emissive: 0xffb45e, emissiveIntensity: 0.9 }),
    snow: new THREE.MeshStandardMaterial({ color: 0xf2f6fa, roughness: 0.92, envMapIntensity: 0.25 }),
    snowBlue: new THREE.MeshStandardMaterial({ color: 0xdceaf4, roughness: 0.9, envMapIntensity: 0.28 }),
    ice: new THREE.MeshStandardMaterial({ color: 0xa8d4e8, roughness: 0.24, metalness: 0.0,
      transparent: true, opacity: 0.92, envMapIntensity: 0.42 }), // 冰面反光克制不刺眼
    iceDeep: new THREE.MeshStandardMaterial({ color: 0x7ab4d4, roughness: 0.2, metalness: 0.0,
      transparent: true, opacity: 0.95, envMapIntensity: 0.45 }),
    crystal: new THREE.MeshStandardMaterial({ color: 0x9fd8ee, roughness: 0.16,
      transparent: true, opacity: 0.88, emissive: 0x2a7aa8, emissiveIntensity: 0.7, envMapIntensity: 0.85 }),
    pine: new THREE.MeshStandardMaterial({ color: 0x2e4a38, roughness: 0.92, envMapIntensity: 0.16 }),
    pineDark: new THREE.MeshStandardMaterial({ color: 0x243c2e, roughness: 0.95, envMapIntensity: 0.14 }),
    bark: pbr('wood', { rx: 1.5, ry: 3, bump: 1.1, color: 0x6a5644 }),
    rock: new THREE.MeshStandardMaterial({ color: 0x767c84, roughness: 0.95, envMapIntensity: 0.2 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x141a20, roughness: 1 }),
    glow: new THREE.MeshBasicMaterial({ color: 0x7ad4f2, transparent: true,
      opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }),
    lineY: new THREE.MeshBasicMaterial({ color: 0xd8a83a, transparent: true,
      opacity: 0.35, depthWrite: false }),
    arenaRing: new THREE.MeshBasicMaterial({ color: 0x5aa8cc, transparent: true,
      opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
    tiger: new THREE.MeshStandardMaterial({ color: 0xd97e36, roughness: 0.8, envMapIntensity: 0.25 }),
    stripe: new THREE.MeshStandardMaterial({ color: 0x201612, roughness: 0.85, envMapIntensity: 0.18 }),
  };
  const flagMats = [0x2a5aa8, 0xf0ead8, 0xc03028, 0x3a8a4a, 0xe8b83a].map(col =>
    new THREE.MeshStandardMaterial({ color: col, roughness: 0.9, envMapIntensity: 0.2, side: THREE.DoubleSide }));
  const flat = m => { m.castShadow = false; return m; };

  // 文革标语（场景美术，中英模式保留中文）
  function slogan(text, x, y, z, w, ry, style) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192;
    const c = cv.getContext('2d');
    const red = style === 'banner', rusty = style === 'sign';
    c.fillStyle = red ? '#a81e12' : rusty ? '#3c4a54' : '#e4e0d2'; c.fillRect(0, 0, 1024, 192);
    let seed = text.length * 7919 + Math.round(x * 13 + z * 7);
    const rnd2 = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 320; i++) { // frost / snow stains
      c.fillStyle = `rgba(${rusty ? '220,235,245' : red ? '60,18,10' : '150,175,195'},${0.05 + rnd2() * 0.2})`;
      c.fillRect(rnd2() * 1024, rnd2() * 192, 8 + rnd2() * 100, 3 + rnd2() * 26);
    }
    for (let i = 0; i < 30; i++) { // icicle streaks from top
      c.fillStyle = `rgba(235,245,250,${0.1 + rnd2() * 0.25})`;
      const sx = rnd2() * 1024; c.fillRect(sx, 0, 2 + rnd2() * 5, 40 + rnd2() * 110);
    }
    if (red || rusty) { c.strokeStyle = rusty ? 'rgba(220,238,248,.55)' : 'rgba(255,230,190,.75)';
      c.lineWidth = 5; c.strokeRect(12, 12, 1000, 168); }
    c.fillStyle = red ? '#f6ecd8' : rusty ? '#e8f2f8' : '#b02318';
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

  // ground 176x176 snowfield + apron + packed-snow avenues + frozen arena
  const ground = flat(mesh(new THREE.PlaneGeometry(176, 176), M.ground, 0, 0, 0));
  ground.rotation.x = -Math.PI / 2; st.add(ground);
  const apron = flat(mesh(new THREE.CircleGeometry(175, 48), M.apron, 0, -0.04, 0));
  apron.rotation.x = -Math.PI / 2; st.add(apron);
  st.add(flat(rbox(16, 0.04, 144, 0.02, M.packed, 0, 0.01, 14)));
  for (const z of [10, -24]) st.add(flat(rbox(124, 0.03, 13, 0.02, M.packed, 0, 0.008, z)));
  // sled-track grooves down the center avenue
  for (const s of [-1, 1]) st.add(flat(rbox(0.5, 0.05, 96, 0.02, M.snowBlue, 1.6 * s, 0.03, 12)));
  // boss arena: frozen lake disc the Frost Tiger guards
  const arena = flat(mesh(new THREE.CircleGeometry(17, 44), M.ice, 0, 0.028, -38));
  arena.rotation.x = -Math.PI / 2; st.add(arena);
  const ar = flat(mesh(new THREE.RingGeometry(16.4, 17, 56), M.arenaRing, 0, 0.04, -38));
  ar.rotation.x = -Math.PI / 2; ar.receiveShadow = false; st.add(ar);
  const lake = flat(mesh(new THREE.CircleGeometry(8.5, 40), M.iceDeep, 0, 0.05, -38));
  lake.rotation.x = -Math.PI / 2; lake.scale.y = 0.82; st.add(lake);
  for (let i = 0; i < 9; i++) { // ice cracks radiating on the lake
    const a = i / 9 * Math.PI * 2 + 0.4;
    const crack = flat(rbox(5.5, 0.02, 0.14, 0.01, M.snow, Math.cos(a) * 4.6, 0.065,
      -38 + Math.sin(a) * 3.8));
    crack.rotation.y = -a; crack.receiveShadow = false; st.add(crack);
  }
  const lakeRim = torus(8.5, 0.34, M.snow, 0, 0.1, -38);
  lakeRim.rotation.x = Math.PI / 2; lakeRim.scale.set(1, 0.82, 0.5); st.add(lakeRim);
  const sr = flat(mesh(new THREE.RingGeometry(1.7, 2.0, 40), M.lineY, 0, 0.06, 50));
  sr.rotation.x = -Math.PI / 2; sr.receiveShadow = false; st.add(sr);

  // frozen ponds scattered, kept off the center avenue
  function frozenPond(x, z, r, deep) {
    const p = flat(mesh(new THREE.CircleGeometry(r, 30), deep ? M.iceDeep : M.ice, x, 0.035, z));
    p.rotation.x = -Math.PI / 2; p.scale.y = 0.68 + rnd() * 0.25; p.rotation.z = rnd() * 3;
    st.add(p);
    const rim = torus(r, 0.24, M.snow, x, 0.06, z);
    rim.rotation.x = Math.PI / 2; rim.scale.set(1, p.scale.y, 0.45); st.add(rim);
    for (let i = 0; i < 3; i++) { // crack lines
      const a = rnd() * Math.PI;
      const crack = flat(rbox(r * 1.1, 0.02, 0.1, 0.01, M.snow,
        x + (rnd() - 0.5) * r, 0.055, z + (rnd() - 0.5) * r * 0.6));
      crack.rotation.y = a; crack.receiveShadow = false; st.add(crack);
    }
  }
  frozenPond(-24, 34, 7, true); frozenPond(26, 22, 6.5, false);
  frozenPond(-30, -2, 8, true); frozenPond(32, -14, 7, false);
  frozenPond(-20, -30, 6, false); frozenPond(22, -36, 6.5, true);
  frozenPond(-46, 52, 8, false); frozenPond(48, 48, 7.5, true);
  frozenPond(-52, -38, 8.5, true); frozenPond(54, -44, 8, false);
  frozenPond(-14, 62, 5.5, false); frozenPond(16, 64, 6, true);
  frozenPond(-64, 8, 9, false); frozenPond(66, 2, 9, true);

  // snow pine trees: trunk + layered cones + snow caps
  function pine(x, z, s, ry, collide = true) {
    const t = group(x, 0, z); t.rotation.y = ry; st.add(t);
    t.add(cyl(0.26 * s, 0.44 * s, 2.6 * s, M.bark, 0, 1.3 * s, 0, 11));
    t.add(ell(sphere(0.95 * s, M.snow, 0, 0.3, 0, 12, 9), 1.3, 0.45, 1.3));
    const layers = [[2.5, 3.4, 2.4], [2.0, 2.9, 4.1], [1.45, 2.4, 5.7], [0.9, 1.9, 7.1]];
    layers.forEach(([r, h, y], i) => {
      const cone = mesh(new THREE.ConeGeometry(r * s, h * s, 13),
        i % 2 ? M.pineDark : M.pine, 0, y * s, 0);
      t.add(cone);
      const cap = mesh(new THREE.ConeGeometry(r * 0.62 * s, h * 0.42 * s, 13), M.snow,
        0, (y + h * 0.3) * s, 0);
      cap.castShadow = false; t.add(cap);
    });
    if (collide) colliders.push({ x, z, r: 0.8 * s, h: 8.5 * s });
  }
  const pineSpots = [[-17, 36, 1.15], [18, 30, 1.0], [-21, 8, 1.25], [22, -4, 1.1],
    [-18, -18, 1.05], [19, -24, 1.2], [-33, 50, 1.3], [35, 46, 1.15],
    [-39, -32, 1.25], [41, -36, 1.1], [-50, 18, 1.35], [52, 14, 1.3],
    [-27, -48, 1.2], [29, -50, 1.25], [-62, -22, 1.4], [64, -18, 1.35],
    [-45, 64, 1.3], [47, 66, 1.25], [-13, 54, 0.95], [14, 56, 1.0],
    [-44, -52, 1.3], [46, -54, 1.25], [-70, 44, 1.4], [71, 40, 1.35]];
  for (const [x, z, s] of pineSpots) pine(x, z, s, rnd() * 3);

  // hunter cabins / brick buildings with snow roofs
  function building(x, z, w, d, h, ry, mat, roofKind) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    b.add(rbox(w, h, d, 0.1, mat, 0, h / 2, 0));
    b.add(rbox(w + 0.35, 0.9, d + 0.35, 0.08, M.conc, 0, 0.45, 0));
    b.add(rbox(w + 0.45, 0.38, d + 0.45, 0.08, M.conc, 0, h - 0.05, 0));
    for (let i = 0; i < 4; i++) // snow drifts against walls
      b.add(ell(sphere(0.9 + rnd() * 0.8, M.snow, (rnd() - 0.5) * w * 0.85,
        0.35, d / 2 + 0.5, 11, 8), 1.4, 0.55, 0.8));
    if (roofKind === 'vault') {
      const roof = cyl(d / 2 + 0.35, d / 2 + 0.35, w + 0.7, M.rust, 0, h, 0, 20);
      roof.rotation.z = Math.PI / 2; roof.scale.set(0.34, 1, 1); b.add(roof);
      const snowTop = cyl(d / 2 + 0.4, d / 2 + 0.4, w + 0.75, M.snow, 0, h + 0.32, 0, 20);
      snowTop.rotation.z = Math.PI / 2; snowTop.scale.set(0.2, 1, 1); b.add(snowTop);
    } else {
      for (const s of [-1, 1]) {
        const slab = rbox(w + 0.9, 0.18, d / 2 + 1.0, 0.08, M.woodDark, 0, h + d * 0.115, (d / 4) * s);
        slab.rotation.x = 0.42 * s; b.add(slab);
        const snowSlab = rbox(w + 0.95, 0.16, d / 2 + 1.05, 0.08, M.snow, 0,
          h + d * 0.115 + 0.16, (d / 4) * s - 0.06 * s);
        snowSlab.rotation.x = 0.42 * s; b.add(snowSlab);
        for (let i = 0; i < 5; i++) // icicles under eaves
          b.add(mesh(new THREE.ConeGeometry(0.06, 0.55 + rnd() * 0.4, 7), M.crystal,
            -w / 2 + (i + 0.5) * w / 5, h - 0.25, (d / 2 + 0.55) * s));
      }
      const ridge = cyl(0.24, 0.24, w + 0.9, M.snow, 0, h + d * 0.23 + 0.14, 0, 12);
      ridge.rotation.z = Math.PI / 2; b.add(ridge);
      // chimney with snow cap
      b.add(rbox(0.8, 1.8, 0.8, 0.06, M.brick, w * 0.3, h + d * 0.2 + 0.6, 0));
      b.add(rbox(1.0, 0.22, 1.0, 0.06, M.snow, w * 0.3, h + d * 0.2 + 1.55, 0));
    }
    const nWin = Math.max(2, Math.floor(w / 4.2));
    for (let i = 0; i < nWin; i++) {
      const wx = -w / 2 + (i + 0.5) * (w / nWin);
      if (Math.abs(wx - w * 0.3) < 1.6) continue;
      b.add(flat(rbox(1.3, 2.0, 0.14, 0.45, M.glass, wx, h * 0.62, d / 2 + 0.05)));
      b.add(torus(0.68, 0.1, M.conc, wx, h * 0.62 + 0.95, d / 2 + 0.07, Math.PI));
      b.add(rbox(1.5, 0.16, 0.3, 0.05, M.snow, wx, h * 0.62 - 1.05, d / 2 + 0.12));
    }
    b.add(rbox(1.9, 3.1, 0.16, 0.6, M.wood, w * 0.3, 1.55, d / 2 + 0.06));
    const side = Math.abs(Math.sin(ry)) > 0.5;
    colliders.push({ x, z, hw: (side ? d : w) / 2 + 0.2, hd: (side ? w : d) / 2 + 0.2, h: h + 2 });
    return b;
  }

  // north cliff hall: stone facade + tiger statues (boss leaps from here)
  const hall = group(0, 0, -64); st.add(hall);
  hall.add(rbox(52, 11, 12, 0.12, M.brickBig, 0, 5.5, 0));
  hall.add(rbox(52.5, 1.0, 12.5, 0.08, M.conc, 0, 0.5, 0));
  hall.add(rbox(52.6, 0.55, 12.6, 0.1, M.snow, 0, 11.05, 0));
  for (const s of [-1, 1]) {
    const slab = rbox(53.5, 0.2, 7.6, 0.09, M.woodDark, 0, 12.35, 3.1 * s);
    slab.rotation.x = 0.42 * s; hall.add(slab);
    const snowSlab = rbox(53.6, 0.18, 7.7, 0.09, M.snow, 0, 12.55, 3.05 * s);
    snowSlab.rotation.x = 0.42 * s; hall.add(snowSlab);
    hall.add(cyl(3.0, 3.3, 14, M.brick, 25.5 * s, 7, 5.2, 20));
    hall.add(mesh(new THREE.ConeGeometry(3.6, 2.6, 20), M.snow, 25.5 * s, 15.2, 5.2));
    for (const wx of [6.5, 10, 13.5, 17, 20.5]) {
      hall.add(flat(rbox(1.6, 3.0, 0.15, 0.55, M.glass, wx * s, 6.8, 6.05)));
      hall.add(torus(0.85, 0.13, M.conc, wx * s, 8.25, 6.08, Math.PI));
    }
    // giant tiger statue flanking the door (theme marker)
    const tg = group(9.5 * s, 0, 7.6); hall.add(tg);
    tg.add(rbox(3.2, 1.1, 3.2, 0.1, M.conc, 0, 0.55, 0));
    tg.add(ell(sphere(1.35, M.tiger, 0, 2.0, -0.2, 18, 13), 0.95, 1.0, 1.25)); // body
    tg.add(ell(sphere(0.85, M.tiger, 0, 3.3, 0.55, 16, 12), 1.05, 0.95, 1));   // head
    for (const e of [-1, 1]) {
      tg.add(ell(sphere(0.3, M.tiger, 0.55 * e, 4.05, 0.35, 11, 8), 1, 1, 0.55)); // ears
      const eye = sphere(0.15, M.crystal, 0.38 * e, 3.45, 1.32, 11, 8);
      eye.castShadow = false; tg.add(eye);
      tg.add(ell(sphere(0.42, M.tiger, 0.95 * e, 1.5, 0.75, 12, 9), 0.75, 1.25, 0.9)); // front legs
      const fang = mesh(new THREE.ConeGeometry(0.09, 0.62, 8), M.snow, 0.42 * e, 2.72, 1.25);
      fang.rotation.x = Math.PI; tg.add(fang);
    }
    for (let i = 0; i < 3; i++) { // statue stripes
      const band = torus(1.18 - i * 0.12, 0.09, M.stripe, 0, 2.5 - i * 0.55, -0.35 - i * 0.3);
      band.rotation.x = Math.PI / 2 - 0.5; tg.add(band);
    }
    tg.add(ell(sphere(1.1, M.snow, 0, 3.15, -0.55, 14, 10), 1.15, 0.42, 1.1)); // snow on back
    colliders.push({ x: 9.5 * s, z: -56.4, r: 2.0, h: 4.4 });
  }
  const hRidge = cyl(0.3, 0.3, 53.5, M.snow, 0, 13.95, 0, 12);
  hRidge.rotation.z = Math.PI / 2; hall.add(hRidge);
  hall.add(flat(mesh(new THREE.PlaneGeometry(7, 6.6), M.dark, 0, 3.3, 6.04)));
  hall.add(torus(3.55, 0.38, M.conc, 0, 6.55, 6.1, Math.PI));
  const hGlow = flat(mesh(new THREE.PlaneGeometry(6.4, 6.0), M.glow, 0, 3.1, 6.12));
  hGlow.receiveShadow = false; hall.add(hGlow);
  for (const s of [-1, 1]) hall.add(rbox(0.5, 6.6, 0.5, 0.12, M.conc, 3.75 * s, 3.3, 6.1));
  colliders.push({ x: 0, z: -64, hw: 26.4, hd: 6.4, h: 13 });
  slogan('雪域猎场', 0, 12.6, -57.75, 26, 0, 'sign');
  slogan('打倒雪域猛虎', -14, 9.85, -57.8, 17, 0, 'banner');
  slogan('人民万岁', 14, 9.85, -57.8, 17, 0, 'banner');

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
  slogan('抓革命促生产', -50, 6.6, -45.85, 20, 0, 'wall');
  slogan('打倒一切牛鬼蛇神', 50, 6.6, -45.85, 20, 0, 'banner');
  slogan('为人民服务', -54.85, 7.0, -4, 18, Math.PI / 2, 'banner');
  slogan('自力更生艰苦奋斗', 54.85, 6.6, 10, 20, -Math.PI / 2, 'wall');
  slogan('星星之火可以燎原', -48.85, 6.4, 40, 18, Math.PI / 2, 'wall');
  slogan('革命无罪造反有理', 48.85, 6.4, 40, 18, -Math.PI / 2, 'wall');
  slogan('猎人小屋', -28.85, 5.2, 24, 11, Math.PI / 2, 'sign');
  slogan('林场工棚', 30.85, 5.2, -2, 11, -Math.PI / 2, 'sign');
  slogan('革命到底', -28.85, 4.2, -30, 11, Math.PI / 2, 'wall');
  slogan('打倒暴君', 30.85, 4.2, -30, 11, -Math.PI / 2, 'banner');

  // watchtowers + silos with snow caps at edges
  function watchTower(x, z, h) {
    const t = group(x, 0, z); st.add(t);
    for (const [px, pz] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) {
      const leg = cyl(0.18, 0.24, h, M.bark, px * 0.82, h / 2, pz * 0.82, 10);
      leg.rotation.set(pz * 0.028, 0, -px * 0.028); t.add(leg);
    }
    t.add(rbox(5.6, 3.4, 5.6, 0.1, M.woodDark, 0, h + 1.7, 0));
    t.add(mesh(new THREE.ConeGeometry(4.6, 2.4, 4), M.snow, 0, h + 4.6, 0)).children;
    t.children[t.children.length - 1].rotation.y = Math.PI / 4;
    t.add(flat(rbox(1.4, 1.6, 0.14, 0.4, M.glass, 0, h + 1.9, 2.85)));
    colliders.push({ x, z, r: 3.2, h: h + 6 });
  }
  watchTower(-76, -66, 11); watchTower(76, -66, 10);
  watchTower(-77, 73, 10); watchTower(77, 73, 11);
  function silo(x, z, r, h) {
    st.add(cyl(r, r + 0.25, h, M.rust, x, h / 2, z, 20));
    st.add(mesh(new THREE.ConeGeometry(r + 0.35, r * 0.85, 20), M.snow, x, h + r * 0.42, z));
    for (const f of [0.25, 0.5, 0.75]) {
      const rib = torus(r + 0.06, 0.08, M.darkMetal, x, h * f, z);
      rib.rotation.x = Math.PI / 2; st.add(rib);
    }
    colliders.push({ x, z, r: r + 0.3, h: h + r });
  }
  silo(-67, -73, 3.6, 16); silo(67, -73, 3.6, 15);
  silo(-52, 62, 3.2, 14); silo(52, -62, 3.2, 14);

  // perimeter stone wall + snow cap + south gate
  function wallRun(x, z, len, ry) {
    const w = group(x, 0, z); w.rotation.y = ry; st.add(w);
    w.add(rbox(len, 4.6, 1.2, 0.08, M.brickWall, 0, 2.3, 0));
    w.add(rbox(len, 0.45, 1.6, 0.1, M.snow, 0, 4.85, 0));
    const n = Math.floor(len / 16);
    for (let i = 0; i <= n; i++) {
      const px = -len / 2 + i * (len / n);
      w.add(rbox(1.7, 5.5, 1.7, 0.1, M.brick, px, 2.75, 0));
      w.add(mesh(new THREE.ConeGeometry(1.45, 1.1, 4), M.snow, px, 6.05, 0));
      if (i % 2 === 0) w.add(flat(sphere(0.17, M.bulb, px, 4.55, 0.95, 12, 9)));
    }
  }
  wallRun(0, -86, 173, 0); wallRun(-86, 0, 173, Math.PI / 2);
  wallRun(86, 0, 173, Math.PI / 2);
  wallRun(-45.5, 86, 81, 0); wallRun(45.5, 86, 81, 0);
  for (const s of [-1, 1]) {
    st.add(rbox(2.0, 6.8, 2.0, 0.12, M.brick, 5.6 * s, 3.4, 86));
    st.add(mesh(new THREE.ConeGeometry(1.7, 1.4, 4), M.snow, 5.6 * s, 7.5, 86));
    st.add(flat(sphere(0.22, M.bulb, 5.6 * s, 5.9, 84.9, 12, 9)));
    st.add(rbox(4.9, 4.4, 0.28, 0.08, M.wood, 2.55 * s, 2.2, 86));
    st.add(rbox(4.9, 0.3, 0.34, 0.06, M.darkMetal, 2.55 * s, 3.6, 86));
  }
  st.add(torus(5.6, 0.34, M.conc, 0, 6.2, 86, Math.PI));
  slogan('雪域猎场', 0, 7.6, 85.3, 13, Math.PI, 'sign');

  // distant backdrop: snow mountains + pine forest beyond walls
  function mountain(x, z, r, h) {
    const m = mesh(new THREE.ConeGeometry(r, h, 9), M.rock, x, h / 2 - 1, z);
    m.rotation.y = rnd() * 3; st.add(m);
    const cap = mesh(new THREE.ConeGeometry(r * 0.45, h * 0.42, 9), M.snow, x, h * 0.79 - 1, z);
    cap.rotation.y = m.rotation.y; st.add(cap);
  }
  mountain(-70, -128, 46, 44); mountain(10, -140, 56, 54); mountain(82, -124, 42, 40);
  mountain(-128, -40, 44, 42); mountain(-124, 52, 40, 36);
  mountain(128, -28, 46, 44); mountain(124, 60, 40, 38);
  mountain(-64, 128, 44, 40); mountain(70, 130, 48, 42);
  for (let i = 0; i < 30; i++) { // pine silhouettes outside walls
    const a = i / 30 * Math.PI * 2 + rnd() * 0.18;
    const d = 100 + rnd() * 24;
    pine(Math.cos(a) * d, Math.sin(a) * d, 1.5 + rnd() * 0.7, rnd() * 3, false);
  }

  // ---------- midfield themed cover ----------
  function prayerFlags(x, z, ry) { // 经幡杆: pole + radiating colored flag strings
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(cyl(0.09, 0.14, 6.4, M.bark, 0, 3.2, 0, 10));
    g.add(mesh(new THREE.ConeGeometry(0.22, 0.7, 8), M.crystal, 0, 6.7, 0));
    g.add(ell(sphere(0.85, M.snow, 0, 0.28, 0, 12, 9), 1.3, 0.5, 1.3));
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * Math.PI * 2;
      const ex = Math.cos(a) * 3.4, ez = Math.sin(a) * 3.4;
      const rope = cyl(0.018, 0.018, 4.6, M.stripe, ex / 2, 4.6, ez / 2, 5);
      rope.rotation.set(Math.sin(a) * 0.98, 0, -Math.cos(a) * 0.98);
      rope.castShadow = false; g.add(rope);
      for (let i = 0; i < 6; i++) {
        const f = i / 6;
        const flag = mesh(new THREE.PlaneGeometry(0.42, 0.55), flagMats[(i + k) % 5],
          ex * f, 6.05 - f * 2.9, ez * f);
        flag.rotation.y = -a + Math.PI / 2; flag.rotation.z = 0.12;
        flag.castShadow = false; g.add(flag);
      }
      g.add(cyl(0.05, 0.07, 1.6, M.bark, ex, 0.8, ez, 8));
    }
    colliders.push({ x, z, r: 0.5, h: 6.4 });
  }
  prayerFlags(-14, 34, 0.4); prayerFlags(15, 28, -0.5); prayerFlags(-18, 6, 0.9);
  prayerFlags(19, -12, -0.7); prayerFlags(-16, -22, 0.3); prayerFlags(17, -32, -0.3);
  prayerFlags(-30, 50, 1.1); prayerFlags(31, 46, -0.9);

  function fence(x, z, ry, len = 5) { // wooden fence with snow rail
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const n = Math.floor(len / 1.25);
    for (let i = 0; i <= n; i++) {
      const px = -len / 2 + i * (len / n);
      g.add(rbox(0.16, 1.35, 0.16, 0.04, M.bark, px, 0.67, 0));
      g.add(rbox(0.24, 0.12, 0.24, 0.04, M.snow, px, 1.4, 0));
    }
    for (const y of [0.55, 1.05]) g.add(rbox(len, 0.13, 0.09, 0.03, M.woodDark, 0, y, 0.1));
    g.add(rbox(len, 0.09, 0.16, 0.03, M.snow, 0, 1.16, 0.1));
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
      st.add(ell(sphere(s * 0.75, M.snow, rock.position.x, s * 0.82, rock.position.z, 10, 7),
        1.15, 0.42, 0.95));
    }
    colliders.push({ x, z, r: 1.7, h: 1.6 });
  }
  rockCluster(-20, 44); rockCluster(21, 40); rockCluster(-24, 14);
  rockCluster(25, -2); rockCluster(-21, -34); rockCluster(24, -30);
  rockCluster(-38, -16); rockCluster(40, -20); rockCluster(-36, 58); rockCluster(38, 56);

  function iceCluster(x, z, big = 1) { // ice crystal cover
    const g = group(x, 0, z); st.add(g);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + rnd();
      const sh = mesh(new THREE.ConeGeometry((0.24 - i * 0.02) * big, (1.9 - i * 0.18) * big, 7),
        M.crystal, Math.cos(a) * 0.55 * big, 0.8 * big, Math.sin(a) * 0.55 * big);
      sh.rotation.set(Math.sin(a) * 0.38, 0, -Math.cos(a) * 0.38);
      sh.castShadow = false; g.add(sh);
    }
    g.add(ell(sphere(0.9 * big, M.snow, 0, 0.24, 0, 12, 9), 1.3, 0.5, 1.3));
    colliders.push({ x, z, r: 1.15 * big, h: 2.0 * big });
  }
  iceCluster(-10, 24); iceCluster(11, 14); iceCluster(-12, -12); iceCluster(12, -22);
  iceCluster(-26, 40, 1.2); iceCluster(27, 34, 1.1); iceCluster(-28, -36, 1.15);
  iceCluster(29, -42, 1.1); iceCluster(-42, 8, 1.3); iceCluster(44, 2, 1.2);

  function barrier(x, z, ry) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    b.add(rbox(2.7, 1.05, 0.55, 0.16, M.conc, 0, 0.55, 0));
    b.add(rbox(2.8, 0.16, 0.74, 0.06, M.conc, 0, 0.08, 0));
    b.add(rbox(2.75, 0.14, 0.6, 0.06, M.snow, 0, 1.14, 0));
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
        const bag = ell(sphere(0.34, row === 2 ? M.snow : M.sandbag,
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
    c.add(rbox(1.22, 0.14, 1.22, 0.05, M.snow, 0, 1.22, 0));
    c.add(rbox(0.92, 0.92, 0.92, 0.05, M.wood, 0.95, 0.46, 0.35));
    const top = rbox(0.85, 0.85, 0.85, 0.05, M.wood, -0.1, 1.68, -0.05);
    top.rotation.y = 0.4; c.add(top);
    c.add(rbox(0.9, 0.12, 0.9, 0.05, M.snow, -0.1, 2.16, -0.05));
    colliders.push({ x, z, r: 1.35, h: 2.2 });
  }
  crateStack(-12, 48, 0.4); crateStack(12, 36, -0.3); crateStack(-27, -24, -0.6);
  crateStack(24, -28, 0.5); crateStack(-44, 30, 1.1); crateStack(46, -36, -0.8);
  crateStack(42, 54, -0.4); crateStack(-20, 60, 0.7);
  function snowman(x, z, ry) { // hunter's snowman with red scarf (theme charm)
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(ell(sphere(0.75, M.snow, 0, 0.55, 0, 16, 12), 1, 0.85, 1));
    g.add(sphere(0.52, M.snow, 0, 1.45, 0, 16, 12));
    g.add(sphere(0.36, M.snow, 0, 2.2, 0, 15, 11));
    const scarf = torus(0.34, 0.1, flagMats[2], 0, 1.88, 0);
    scarf.rotation.x = Math.PI / 2; g.add(scarf);
    g.add(rbox(0.24, 0.7, 0.07, 0.03, flagMats[2], 0.3, 1.5, 0.34));
    const nose = mesh(new THREE.ConeGeometry(0.07, 0.45, 8),
      new THREE.MeshStandardMaterial({ color: 0xe07828, roughness: 0.7 }), 0, 2.2, 0.48);
    nose.rotation.x = Math.PI / 2; g.add(nose);
    for (const s of [-1, 1]) {
      g.add(sphere(0.055, M.stripe, 0.13 * s, 2.34, 0.32, 9, 7));
      const arm = cyl(0.035, 0.05, 1.1, M.bark, 0.72 * s, 1.75, 0, 7);
      arm.rotation.z = 1.0 * s; g.add(arm);
    }
    colliders.push({ x, z, r: 0.85, h: 2.5 });
  }
  snowman(-8, 30, 0.3); snowman(9, 8, -0.4); snowman(-10, -18, 0.2); snowman(26, 52, -0.6);

  const lampLights = [];
  function lamp(x, z, ry, real) {
    const l = group(x, 0, z); l.rotation.y = ry; st.add(l);
    l.add(cyl(0.07, 0.11, 4.4, M.bark, 0, 2.2, 0, 10));
    const arm = cyl(0.045, 0.045, 1.2, M.bark, 0.5, 4.35, 0, 8);
    arm.rotation.z = Math.PI / 2 - 0.22; l.add(arm);
    l.add(mesh(new THREE.ConeGeometry(0.42, 0.38, 6), M.snow, 1.02, 4.46, 0));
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
    buildIceKeg(0, 27),               // straight ahead of spawn
    buildIceKeg(-25, 10),
    buildIceKeg(25, -8),
    buildIceKeg(-8, -25),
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
  for (let i = 0, placed = 0; i < 340 && placed < 110; i++) { // snowdrifts / rocks / shards
    const x = (rnd() * 2 - 1) * 80, z = (rnd() * 2 - 1) * 80;
    if (!clearSpot(x, z, 0.4)) continue;
    const r = rnd();
    if (r < 0.45) { // snowdrift
      st.add(ell(sphere(0.5 + rnd() * 0.8, rnd() < 0.5 ? M.snow : M.snowBlue, x, 0.14, z, 11, 8),
        1.35, 0.45, 1));
    } else if (r < 0.68) {
      const s = 0.14 + rnd() * 0.34;
      const rock = ell(sphere(s, M.rock, x, s * 0.45, z, 9, 7), 1, 0.6, 0.8);
      rock.rotation.y = rnd() * 3; st.add(rock);
      st.add(ell(sphere(s * 0.8, M.snow, x, s * 0.78, z, 9, 7), 1, 0.4, 0.8));
    } else if (r < 0.86) { // small ice shards
      const sh = mesh(new THREE.ConeGeometry(0.12, 0.55 + rnd() * 0.5, 7), M.crystal, x, 0.3, z);
      sh.rotation.set((rnd() - 0.5) * 0.5, 0, (rnd() - 0.5) * 0.5);
      sh.castShadow = false; st.add(sh);
    } else { // fallen log with snow
      const log = cyl(0.16, 0.2, 1.4 + rnd(), M.bark, x, 0.18, z, 9);
      log.rotation.set(0, rnd() * Math.PI, Math.PI / 2); st.add(log);
      const snowTop = cyl(0.17, 0.17, 1.2, M.snow, x, 0.34, z, 9);
      snowTop.rotation.copy(log.rotation); snowTop.scale.set(1, 1, 0.45); st.add(snowTop);
    }
    placed++;
  }
  // drifting snow motes (static points, 1 draw call, restrained)
  {
    const n = 140, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (rnd() - 0.5) * 150;
      pos[i * 3 + 1] = 0.5 + rnd() * 3.4;
      pos[i * 3 + 2] = (rnd() - 0.5) * 150;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff,
      size: 0.13, transparent: true, opacity: 0.6, depthWrite: false }));
    pts.frustumCulled = false; pts.userData.noMerge = true; st.add(pts);
  }

  st.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  distinctLayout(4, st, colliders); // distinct layout layer
  mergeByMaterial(st);
  return { group: root, explosives, ammoCrates, lampLights, colliders, bounds: 83.5 };
}
