// Stage 7 full map (176x176): frozen empire — endless snow plain, Winter-
// Palace style imperial palace (classical facade, colonnade, gilded dome)
// to the north, palace plaza with a giant tsar statue, a frozen river with
// cracked ice crossing midfield, steel city wall + gate, fortress bunkers,
// sandbags, watchtowers and searchlights, dark-red / ice-blue lamps in
// daytime blizzard (visible, never night), imperial + 文革 slogans, dead
// pines, snowdrifts and ice crystals. Player spawn z=50, boss z=-38.
// Buildings pushed out to |x|>=46 so the x=+/-34 flank corridors and the
// center avenue stay passable; every solid prop pushes a collider.
// Static geometry merged by material; ammo crates + frozen ammo piles
// stay separate for gameplay.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT, pbr } from '../materials.js?v=20261215-1400';
import { sphere, capsule, cyl, lathe, ell, group, mesh, mergeByMaterial } from './helpers.js?v=20261215-1400';
import { buildAmmoCrate } from './scene1.js?v=20261215-1400';
import { distinctLayout } from './layouts.js?v=20261215-1400';

const rbox = (w, h, d, r, mat, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d,
  (Math.min(w, h, d) < 0.5 || Math.max(w, h, d) > 5) ? 1 : 2, r), mat, x, y, z);
const torus = (r, tube, mat, x, y, z, arc = Math.PI * 2) =>
  mesh(new THREE.TorusGeometry(r, tube, 7, r < 0.55 ? 12 : 16, arc), mat, x, y, z);
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// frozen ammo pile explosive: crated shells encased in ice, red hazard
// band, imperial emblem, ground ring + ice-blue pillar (visible from
// spawn). Same gameplay contract as stage 1 barrels (hp 30, 400 center).
let _pileMats = null;
export function buildFrozenAmmoPile(x, z) {
  if (!_pileMats) _pileMats = {
    wood: pbr('wood', { rx: 1.6, ry: 1.2, bump: 0.8, color: 0x8a7050 }),
    band: new THREE.MeshStandardMaterial({ color: 0xc03028, roughness: 0.45,
      emissive: 0x7a1408, emissiveIntensity: 0.65 }),
    shell: new THREE.MeshStandardMaterial({ color: 0x4e5a52, metalness: 0.65,
      roughness: 0.38, envMapIntensity: 0.8 }),
    ice: new THREE.MeshStandardMaterial({ color: 0x9fd8ee, roughness: 0.16,
      transparent: true, opacity: 0.88, emissive: 0x2a7aa8, emissiveIntensity: 0.95,
      envMapIntensity: 0.85 }),
    snow: new THREE.MeshStandardMaterial({ color: 0xf2f6fa, roughness: 0.92, envMapIntensity: 0.25 }),
    ring: new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true,
      opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }),
    pillar: new THREE.MeshBasicMaterial({ color: 0x7ad4f2, transparent: true,
      opacity: 0.08, side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false }),
  };
  const g = group(x, 0, z);
  g.add(rbox(1.5, 0.85, 1.1, 0.06, _pileMats.wood, 0, 0.44, 0));
  g.add(rbox(1.56, 0.2, 1.16, 0.05, _pileMats.band, 0, 0.5, 0));
  const top = rbox(1.15, 0.7, 0.95, 0.06, _pileMats.wood, -0.14, 1.2, -0.05);
  top.rotation.y = 0.22; g.add(top);
  for (let i = 0; i < 4; i++) { // artillery shells leaning on the crates
    const sx = -0.55 + i * 0.37, sh = group(sx, 0, 0.72); sh.rotation.x = -0.32; g.add(sh);
    sh.add(cyl(0.13, 0.15, 0.95, _pileMats.shell, 0, 0.5, 0, 14));
    sh.add(mesh(new THREE.ConeGeometry(0.13, 0.34, 14), _pileMats.band, 0, 1.14, 0));
    sh.add(cyl(0.16, 0.16, 0.1, MAT.darkMetal, 0, 0.06, 0, 14));
  }
  // ice shell encasing the pile + crystal shards bursting through
  const shellIce = ell(sphere(0.95, _pileMats.ice, 0, 0.72, 0, 18, 13), 1.05, 0.95, 0.85);
  shellIce.castShadow = false; g.add(shellIce);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + 0.4;
    const sh = mesh(new THREE.ConeGeometry(0.1 - (i % 2) * 0.03, 0.8 - (i % 3) * 0.16, 7),
      _pileMats.ice, Math.cos(a) * 0.55, 1.72, Math.sin(a) * 0.42);
    sh.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45);
    sh.castShadow = false; g.add(sh);
  }
  const core = mesh(new THREE.OctahedronGeometry(0.22, 0), _pileMats.ice, 0, 1.95, 0);
  core.scale.set(0.85, 1.35, 0.85); core.castShadow = false; g.add(core);
  g.add(ell(sphere(0.62, _pileMats.snow, 0.3, 1.58, -0.25, 14, 10), 1.15, 0.4, 0.9));
  const ring = mesh(new THREE.RingGeometry(1.05, 1.32, 40), _pileMats.ring.clone(), 0, 0.03, 0);
  ring.rotation.x = -Math.PI / 2; ring.castShadow = false; ring.receiveShadow = false; g.add(ring);
  const pillar = mesh(new THREE.CylinderGeometry(0.34, 0.6, 7, 18, 1, true),
    _pileMats.pillar, 0, 3.5, 0);
  pillar.castShadow = false; pillar.receiveShadow = false; g.add(pillar);
  g.userData = { explosive: true, marker: null, ring, radius: 10, damage: 400, hp: 30 };
  return g;
}

export function buildScene7() {
  const root = group();
  const st = group(); root.add(st);
  const colliders = [];
  const rnd = mulberry32(20261220);
  // cracked river-ice texture (canvas, original): pale ice, white fracture
  // webs, dark fissures, trapped bubbles — readable from spawn in daylight
  const iceTex = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512;
    const c = cv.getContext('2d');
    c.fillStyle = '#9fc8de'; c.fillRect(0, 0, 512, 512);
    let seed = 987654321;
    const r2 = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 260; i++) {
      c.fillStyle = `rgba(${r2() < 0.5 ? '225,242,250' : '110,165,195'},${0.06 + r2() * 0.2})`;
      c.beginPath(); c.ellipse(r2() * 512, r2() * 512, 14 + r2() * 70, 7 + r2() * 30, r2() * 3, 0, 7); c.fill();
    }
    for (let i = 0; i < 46; i++) { // fracture polylines
      let x = r2() * 512, y = r2() * 512, a = r2() * Math.PI * 2;
      c.strokeStyle = i % 4 === 0 ? 'rgba(38,74,96,.75)' : 'rgba(240,250,255,.85)';
      c.lineWidth = i % 4 === 0 ? 2.6 : 1.5;
      c.beginPath(); c.moveTo(x, y);
      for (let k = 0; k < 7; k++) { a += (r2() - 0.5) * 1.1; x += Math.cos(a) * (22 + r2() * 46); y += Math.sin(a) * (22 + r2() * 46); c.lineTo(x, y); }
      c.stroke();
    }
    for (let i = 0; i < 420; i++) { // bubbles / frost specks
      c.fillStyle = `rgba(245,252,255,${0.15 + r2() * 0.4})`;
      c.beginPath(); c.arc(r2() * 512, r2() * 512, 0.8 + r2() * 2.4, 0, 7); c.fill();
    }
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 1.6);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  })();
  const M = {
    ground: pbr('ground', { rx: 22, ry: 22, bump: 0.7, env: 0.2, color: 0xe4eef6 }),
    apron: pbr('ground', { rx: 40, ry: 40, bump: 0.5, env: 0.14, color: 0xc7d8e6 }),
    packed: pbr('ground', { rx: 14, ry: 14, bump: 0.55, env: 0.22, color: 0xcbdcea }),
    plaza: pbr('concrete', { rx: 18, ry: 10, bump: 0.7, env: 0.2, color: 0xaebfcc }),
    mint: pbr('concrete', { rx: 8, ry: 2.4, bump: 0.55, env: 0.24, color: 0x8fb8a8 }),
    ochre: pbr('concrete', { rx: 8, ry: 2.4, bump: 0.55, env: 0.24, color: 0xc4a878 }),
    rose: pbr('concrete', { rx: 8, ry: 2.4, bump: 0.55, env: 0.24, color: 0xb99084 }),
    stoneBlue: pbr('concrete', { rx: 8, ry: 2.4, bump: 0.6, env: 0.22, color: 0x93a8b8 }),
    brick: pbr('brick', { rx: 8, ry: 2.4, bump: 1.0, color: 0xa8a4a0 }),
    conc: MAT.concrete,
    bunker: pbr('concrete', { rx: 3, ry: 1.4, bump: 0.9, env: 0.18, color: 0x8d9296 }),
    steel: pbr('gunmetal', { rx: 10, ry: 1.6, metalness: 0.7, bump: 0.35, env: 0.7, color: 0x8fa4b4 }),
    steelDark: pbr('gunmetal', { rx: 2, ry: 2, metalness: 0.75, bump: 0.3, env: 0.7, color: 0x5e6e7a }),
    rust: MAT.rustMetal,
    wood: MAT.wood,
    woodDark: pbr('wood', { rx: 2, ry: 2, bump: 0.8, color: 0x6e5a44 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x24384a, metalness: 0.35, roughness: 0.16,
      emissive: 0x1a3a52, emissiveIntensity: 0.35, envMapIntensity: 0.9 }),
    glassWarm: new THREE.MeshStandardMaterial({ color: 0x5a2a1a, roughness: 0.3,
      emissive: 0xa83a10, emissiveIntensity: 0.75, envMapIntensity: 0.5 }),
    darkMetal: MAT.darkMetal,
    sandbag: MAT.sandbag,
    white: new THREE.MeshStandardMaterial({ color: 0xe9efec, roughness: 0.72, envMapIntensity: 0.32 }),
    gold: MAT.gold,
    slate: new THREE.MeshStandardMaterial({ color: 0x36464f, roughness: 0.82, envMapIntensity: 0.3 }),
    tealRoof: new THREE.MeshStandardMaterial({ color: 0x2e6a62, roughness: 0.55, metalness: 0.25, envMapIntensity: 0.55 }),
    snow: new THREE.MeshStandardMaterial({ color: 0xf2f6fa, roughness: 0.92, envMapIntensity: 0.25 }),
    snowBlue: new THREE.MeshStandardMaterial({ color: 0xdceaf4, roughness: 0.9, envMapIntensity: 0.28 }),
    ice: new THREE.MeshStandardMaterial({ map: iceTex, roughness: 0.22, metalness: 0,
      envMapIntensity: 0.42 }), // 冰面反光克制不刺眼
    iceDeep: new THREE.MeshStandardMaterial({ color: 0x5e96bc, roughness: 0.2,
      transparent: true, opacity: 0.95, envMapIntensity: 0.45 }),
    crystal: new THREE.MeshStandardMaterial({ color: 0x9fd8ee, roughness: 0.16,
      transparent: true, opacity: 0.88, emissive: 0x2a7aa8, emissiveIntensity: 0.7, envMapIntensity: 0.85 }),
    redCloth: new THREE.MeshStandardMaterial({ color: 0x8e1a12, roughness: 0.9, envMapIntensity: 0.16 }),
    redGlow: new THREE.MeshStandardMaterial({ color: 0xd83828, roughness: 0.35,
      emissive: 0xa81608, emissiveIntensity: 1.35, envMapIntensity: 0.4 }),
    blueGlow: new THREE.MeshStandardMaterial({ color: 0x9fe0f8, roughness: 0.3,
      emissive: 0x2a8ac8, emissiveIntensity: 1.25, envMapIntensity: 0.5 }),
    beamBlue: new THREE.MeshBasicMaterial({ color: 0x9fe0f8, transparent: true, opacity: 0.09,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    beamRed: new THREE.MeshBasicMaterial({ color: 0xff6a4a, transparent: true, opacity: 0.07,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x55483a, metalness: 0.65, roughness: 0.5, envMapIntensity: 0.7 }),
    statueStone: new THREE.MeshStandardMaterial({ color: 0x9aa4ac, roughness: 0.85, envMapIntensity: 0.22 }),
    bark: pbr('wood', { rx: 1.5, ry: 3, bump: 1.1, color: 0x55463a }),
    needle: new THREE.MeshStandardMaterial({ color: 0x2c4234, roughness: 0.95, envMapIntensity: 0.14 }),
    rock: new THREE.MeshStandardMaterial({ color: 0x767e88, roughness: 0.95, envMapIntensity: 0.2 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x12181f, roughness: 1 }),
    glowRed: new THREE.MeshBasicMaterial({ color: 0xc03020, transparent: true, opacity: 0.12,
      blending: THREE.AdditiveBlending, depthWrite: false }),
    glowBlue: new THREE.MeshBasicMaterial({ color: 0x5ab8e8, transparent: true, opacity: 0.1,
      blending: THREE.AdditiveBlending, depthWrite: false }),
    lineY: new THREE.MeshBasicMaterial({ color: 0xd8a83a, transparent: true, opacity: 0.35, depthWrite: false }),
    arenaRing: new THREE.MeshBasicMaterial({ color: 0xb02318, transparent: true, opacity: 0.5,
      side: THREE.DoubleSide, depthWrite: false }),
    far: new THREE.MeshStandardMaterial({ color: 0xb9c9d8, roughness: 0.95, envMapIntensity: 0.14 }),
    farDark: new THREE.MeshStandardMaterial({ color: 0x7e93a8, roughness: 0.95, envMapIntensity: 0.12 }),
  };
  const flat = m => { m.castShadow = false; return m; };

  // 帝国/文革标语（场景美术，中英模式保留中文；反讽向）
  function slogan(text, x, y, z, w, ry, style) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192;
    const c = cv.getContext('2d');
    const red = style === 'banner', sign = style === 'sign';
    c.fillStyle = red ? '#8e1a12' : sign ? '#2e3e4a' : '#e6e2d4'; c.fillRect(0, 0, 1024, 192);
    let seed = text.length * 7919 + Math.round(x * 13 + z * 7);
    const rnd2 = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 320; i++) { // frost / snow stains
      c.fillStyle = `rgba(${sign ? '220,238,248' : red ? '50,14,8' : '140,170,195'},${0.05 + rnd2() * 0.2})`;
      c.fillRect(rnd2() * 1024, rnd2() * 192, 8 + rnd2() * 100, 3 + rnd2() * 26);
    }
    for (let i = 0; i < 26; i++) { // icicle streaks from the top
      c.fillStyle = `rgba(235,245,250,${0.1 + rnd2() * 0.25})`;
      c.fillRect(rnd2() * 1024, 0, 2 + rnd2() * 5, 40 + rnd2() * 110);
    }
    if (red || sign) { c.strokeStyle = sign ? 'rgba(216,168,58,.8)' : 'rgba(255,230,190,.75)';
      c.lineWidth = 5; c.strokeRect(12, 12, 1000, 168); }
    c.fillStyle = red ? '#f6ecd8' : sign ? '#f2d98a' : '#a81e12';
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
  // imperial double-headed eagle emblem (simplified, facing +Z of its group)
  function eagle(parent, x, y, z, R, ry = 0) {
    const g = group(x, y, z); g.rotation.y = ry; parent.add(g);
    const disc = cyl(R, R, R * 0.24, M.gold, 0, 0, 0, 16);
    disc.rotation.x = Math.PI / 2; g.add(disc);
    g.add(mesh(new THREE.TorusGeometry(R, R * 0.11, 6, 16), M.gold, 0, 0, R * 0.08));
    for (const s of [-1, 1]) { // wings + twin heads with beaks
      const wing = ell(sphere(R * 0.78, M.gold, R * 1.02 * s, R * 0.22, -R * 0.05, 10, 7), 1.25, 0.5, 0.28);
      wing.rotation.z = 0.5 * s; g.add(wing);
      g.add(sphere(R * 0.3, M.gold, R * 0.42 * s, R * 0.78, R * 0.1, 9, 7));
      const beak = mesh(new THREE.ConeGeometry(R * 0.13, R * 0.42, 8), M.gold,
        R * 0.72 * s, R * 0.74, R * 0.1);
      beak.rotation.z = -1.35 * s; g.add(beak);
      const tail = ell(sphere(R * 0.4, M.gold, R * 0.3 * s, -R * 0.85, 0, 8, 6), 0.55, 1.15, 0.3);
      tail.rotation.z = -0.35 * s; g.add(tail);
    }
    const crown = mesh(new THREE.ConeGeometry(R * 0.34, R * 0.55, 10), M.gold, 0, R * 1.08, R * 0.05);
    g.add(crown);
    const core = sphere(R * 0.4, M.redGlow, 0, 0, R * 0.18, 10, 8);
    core.castShadow = false; g.add(core);
    return g;
  }
  // searchlight beam: translucent cone from lens toward a ground point
  function beam(fx, fy, fz, tx, ty, tz, r, mat) {
    const from = new THREE.Vector3(fx, fy, fz), to = new THREE.Vector3(tx, ty, tz);
    const len = from.distanceTo(to);
    const m = mesh(new THREE.ConeGeometry(r, len, 18, 1, true), mat);
    m.position.copy(from).add(to).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0),
      to.clone().sub(from).normalize());
    m.castShadow = false; m.receiveShadow = false; st.add(m); return m;
  }
  function icicles(parent, x0, x1, y, z, n) { // ice teeth under an eave
    for (let i = 0; i < n; i++) {
      const h = 0.35 + ((i * 37) % 5) * 0.13;
      const ic = mesh(new THREE.ConeGeometry(0.055, h, 7), M.crystal,
        x0 + (x1 - x0) * (n === 1 ? 0.5 : i / (n - 1)), y - h / 2, z);
      ic.rotation.x = Math.PI; ic.castShadow = false; parent.add(ic);
    }
  }

  // ---------- ground: endless snow plain, plaza, avenue, flank lanes ----------
  const ground = flat(mesh(new THREE.PlaneGeometry(176, 176), M.ground, 0, 0, 0));
  ground.rotation.x = -Math.PI / 2; st.add(ground);
  const apron = flat(mesh(new THREE.CircleGeometry(210, 48), M.apron, 0, -0.05, 0));
  apron.rotation.x = -Math.PI / 2; st.add(apron);
  st.add(flat(rbox(84, 0.05, 40, 0.02, M.plaza, 0, 0.012, -42)));       // palace plaza
  st.add(flat(rbox(15, 0.045, 112, 0.02, M.packed, 0, 0.01, 8)));       // center avenue
  for (const s of [-1, 1]) { // flank bypass lanes x=+/-34 (kept clear of solids)
    st.add(flat(rbox(13, 0.04, 132, 0.02, M.packed, 34 * s, 0.008, 2)));
    st.add(flat(rbox(0.5, 0.05, 132, 0.02, M.redCloth, 27.2 * s, 0.02, 2)));
  }
  for (const z of [26, -18]) st.add(flat(rbox(96, 0.035, 11, 0.02, M.packed, 0, 0.007, z)));
  st.add(flat(rbox(5, 0.03, 92, 0.01, M.redCloth, 0, 0.035, 6)));       // imperial carpet
  for (const s of [-1, 1]) st.add(flat(rbox(0.4, 0.04, 92, 0.01, M.gold, 2.9 * s, 0.04, 6)));
  // boss arena: stone disc, red ring, gilded emblem inlay, ice cracks
  const arena = flat(mesh(new THREE.CircleGeometry(17, 44), M.plaza, 0, 0.045, -38));
  arena.rotation.x = -Math.PI / 2; st.add(arena);
  const ar = flat(mesh(new THREE.RingGeometry(16.3, 17, 56), M.arenaRing, 0, 0.06, -38));
  ar.rotation.x = -Math.PI / 2; ar.receiveShadow = false; st.add(ar);
  const inlay = flat(mesh(new THREE.RingGeometry(4.6, 5.4, 44), M.gold, 0, 0.055, -38));
  inlay.rotation.x = -Math.PI / 2; inlay.receiveShadow = false; st.add(inlay);
  const inlayCore = flat(mesh(new THREE.CircleGeometry(2.2, 32), M.redCloth, 0, 0.055, -38));
  inlayCore.rotation.x = -Math.PI / 2; st.add(inlayCore);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2 + 0.35;
    const crack = flat(rbox(6.5 + (i % 3) * 1.6, 0.025, 0.3, 0.01, M.snowBlue,
      Math.cos(a) * 10.5, 0.065, -38 + Math.sin(a) * 10.5));
    crack.rotation.y = -a; crack.receiveShadow = false; st.add(crack);
  }
  const sr = flat(mesh(new THREE.RingGeometry(1.7, 2.0, 40), M.lineY, 0, 0.06, 50));
  sr.rotation.x = -Math.PI / 2; sr.receiveShadow = false; st.add(sr);

  // ---------- frozen river crossing midfield (z=6, walkable ice) ----------
  {
    const river = flat(mesh(new THREE.PlaneGeometry(176, 15), M.ice, 0, 0.05, 6));
    river.rotation.x = -Math.PI / 2; st.add(river);
    const channel = flat(rbox(176, 0.03, 5.5, 0.01, M.iceDeep, 0, 0.065, 6));
    channel.receiveShadow = false; st.add(channel);
    for (let i = 0; i < 26; i++) { // snow patches + ice floes on the river
      const x = -82 + i * 6.6 + (rnd() - 0.5) * 3, z = 6 + (rnd() - 0.5) * 11;
      if (Math.abs(x) < 7 || Math.abs(Math.abs(x) - 34) < 6) continue; // bridge lanes
      if (i % 2) {
        const patch = flat(ell(sphere(1.6 + rnd() * 1.6, M.snow, x, 0.07, z, 13, 9), 1.4, 0.1, 0.9));
        patch.rotation.y = rnd() * 3; st.add(patch);
      } else {
        const floe = flat(cyl(1.1 + rnd(), 1.3 + rnd(), 0.22, M.snowBlue, x, 0.12, z, 8));
        floe.rotation.y = rnd() * 3; st.add(floe);
      }
    }
    for (let i = 0; i < 18; i++) { // extra dark fissure lines over the texture
      const x = -78 + i * 9 + (rnd() - 0.5) * 4;
      if (Math.abs(x) < 8 || Math.abs(Math.abs(x) - 34) < 7) continue;
      const fiss = flat(rbox(4.5 + rnd() * 3.5, 0.02, 0.22, 0.01, M.iceDeep, x, 0.085, 6 + (rnd() - 0.5) * 10));
      fiss.rotation.y = rnd() * 3; fiss.receiveShadow = false; st.add(fiss);
    }
    // snow banks along both shores, gaps at center + flank bridges
    for (const bz of [-2.6, 14.6])
      for (let x = -84; x <= 84; x += 7) {
        if (Math.abs(x) < 9 || Math.abs(Math.abs(x) - 34) < 8) continue;
        const drift = ell(sphere(2.6, M.snow, x + (rnd() - 0.5) * 2, 0.1, bz + (rnd() - 0.5), 10, 7), 1.5, 0.34, 0.62);
        drift.rotation.y = rnd() * 0.6; st.add(drift);
      }
    // stone bridges: center avenue + both flank lanes
    for (const bx of [0, -34, 34]) {
      const br = group(bx, 0, 6); st.add(br);
      br.add(rbox(9, 0.4, 19, 0.08, M.plaza, 0, 0.2, 0));
      br.add(flat(rbox(5, 0.06, 19, 0.02, M.redCloth, 0, 0.43, 0)));
      for (const s of [-1, 1]) {
        br.add(rbox(0.55, 0.85, 19, 0.1, M.white, 4.2 * s, 0.82, 0));
        br.add(rbox(0.75, 0.22, 19.2, 0.08, M.snow, 4.2 * s, 1.32, 0));
        for (const pz of [-8, 0, 8]) {
          br.add(cyl(0.34, 0.42, 1.7, M.white, 4.2 * s, 1.1, pz, 12));
          const globe = sphere(0.3, (pz === 0) ? M.redGlow : M.blueGlow, 4.2 * s, 2.2, pz, 13, 10);
          globe.castShadow = false; br.add(globe);
        }
        colliders.push({ x: bx + 4.2 * s, z: 6, hw: 0.55, hd: 9.6, h: 1.6 });
      }
      for (const s of [-1, 1]) { // bridge abutments (side blocks, lane stays open)
        for (const sd of [-1, 1]) {
          br.add(rbox(2.6, 1.1, 1.6, 0.1, M.bunker, 3.9 * sd, 0.4, 9.6 * s));
          colliders.push({ x: bx + 3.9 * sd, z: 6 + 9.6 * s, hw: 1.4, hd: 0.9, h: 1.1 });
        }
      }
    }
  }

  // ---------- imperial palace (Winter-Palace facade, colonnade, dome) ----------
  const palace = group(0, 0, -68); st.add(palace);
  palace.add(rbox(66, 15, 14, 0.12, M.mint, 0, 7.5, 0));
  palace.add(rbox(66.6, 1.1, 14.6, 0.08, M.white, 0, 0.55, 0));
  for (const y of [5.1, 10.1, 14.9]) palace.add(rbox(66.5, 0.55, 14.5, 0.09, M.white, 0, y, 0));
  palace.add(rbox(66.7, 0.4, 14.7, 0.08, M.gold, 0, 15.45, 0));
  for (const s of [-1, 1]) { // mansard roof slabs + snow cap
    const slab = rbox(67, 0.22, 8.6, 0.09, M.slate, 0, 16.6, 3.4 * s);
    slab.rotation.x = 0.44 * s; palace.add(slab);
    const cap = rbox(67, 0.16, 5.2, 0.07, M.snow, 0, 17.35, 1.7 * s);
    cap.rotation.x = 0.44 * s; palace.add(cap);
  }
  palace.add(rbox(67, 0.5, 2.2, 0.12, M.snow, 0, 18.05, 0));
  for (const cx of [-24, -12, 12, 24]) { // chimneys with static smoke puffs
    palace.add(rbox(1.1, 2.4, 1.1, 0.08, M.brick, cx, 18.6, -1.5));
    palace.add(rbox(1.4, 0.3, 1.4, 0.06, M.snow, cx, 19.9, -1.5));
    const puff = ell(sphere(1.15, M.snowBlue, cx + 1.6, 21.2, -1.8, 12, 9), 1.7, 0.62, 1);
    puff.castShadow = false; palace.add(puff);
  }
  // central portico + pediment + gilded onion dome behind
  palace.add(rbox(19, 16.4, 3.4, 0.1, M.mint, 0, 8.2, 7.6));
  palace.add(rbox(19.6, 0.6, 4.0, 0.09, M.white, 0, 16.2, 7.6));
  {
    const tri = new THREE.Shape();
    tri.moveTo(-10.4, 0); tri.lineTo(10.4, 0); tri.lineTo(0, 3.6); tri.closePath();
    const ped = mesh(new THREE.ExtrudeGeometry(tri, { depth: 1.4, bevelEnabled: false }),
      M.white, 0, 16.5, 8.4);
    palace.add(ped);
    eagle(palace, 0, 17.9, 10.0, 1.05);
  }
  palace.add(cyl(6.4, 7.0, 4.2, M.white, 0, 19.6, -1, 24)); // dome drum
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    palace.add(flat(rbox(0.9, 2.6, 0.14, 0.4, i % 3 ? M.glass : M.glassWarm,
      Math.sin(a) * 6.55, 19.6, -1 + Math.cos(a) * 6.55)));
    palace.children[palace.children.length - 1].rotation.y = a;
  }
  palace.add(lathe([[6.6, 0], [6.2, 1.2], [4.6, 3.4], [2.6, 5.6], [1.5, 7.6],
    [0.85, 9.4], [0.3, 11.2], [0.02, 12.2]], M.tealRoof, 0, 21.6, -1, 28));
  palace.add(torus(6.55, 0.28, M.gold, 0, 21.8, -1)).children;
  palace.children[palace.children.length - 1].rotation.x = Math.PI / 2;
  const spireBall = sphere(0.55, M.redGlow, 0, 34.3, -1, 14, 11);
  spireBall.castShadow = false; palace.add(spireBall);
  eagle(palace, 0, 35.6, -1, 0.8);
  // colonnade: white columns across the facade, taller at the portico
  for (let i = 0; i <= 12; i++) {
    const x = -30 + i * 5, central = Math.abs(x) <= 7.5;
    const h = central ? 14.6 : 13.4, z = central ? 9.9 : 7.7;
    palace.add(cyl(0.52, 0.6, h, M.white, x, h / 2 + 0.7, z, 12));
    palace.add(rbox(1.5, 0.7, 1.5, 0.1, M.white, x, 0.35, z));
    palace.add(rbox(1.45, 0.6, 1.45, 0.1, M.gold, x, h + 0.95, z));
    palace.add(ell(sphere(0.72, M.snow, x, h + 1.3, z, 12, 9), 1.15, 0.4, 1.15));
  }
  // arched windows, two floors, between columns; red banners + eagles
  for (let i = 0; i < 12; i++) {
    const x = -27.5 + i * 5;
    if (Math.abs(x) < 4) continue;
    for (const wy of [3.1, 8.2, 12.6]) {
      const lit = (i + Math.round(wy)) % 4 === 0;
      palace.add(flat(rbox(1.7, wy > 11 ? 2.2 : 3.0, 0.15, 0.6, lit ? M.glassWarm : M.glass,
        x, wy, Math.abs(x) <= 9.5 ? 9.35 : 7.08)));
      palace.add(torus(0.9, 0.14, M.white, x, wy + (wy > 11 ? 1.05 : 1.45),
        Math.abs(x) <= 9.5 ? 9.38 : 7.11, Math.PI));
    }
    if (i % 2 === 0 && Math.abs(x) > 9.5) {
      const banner = rbox(1.9, 9.2, 0.12, 0.05, M.redCloth, x, 8.6, 7.35);
      banner.castShadow = false; palace.add(banner);
      eagle(palace, x, 11.9, 7.55, 0.55);
      palace.add(rbox(2.0, 0.35, 0.16, 0.05, M.gold, x, 4.1, 7.38));
    }
  }
  icicles(palace, -32, 32, 14.6, 7.45, 25);
  // grand door: dark arch, red glow, gilded leaves ajar
  palace.add(flat(mesh(new THREE.PlaneGeometry(6.4, 7.6), M.dark, 0, 3.8, 9.36)));
  palace.add(torus(3.3, 0.42, M.white, 0, 7.55, 9.42, Math.PI));
  const doorGlow = flat(mesh(new THREE.PlaneGeometry(5.6, 7.0), M.glowRed, 0, 3.6, 9.44));
  doorGlow.receiveShadow = false; palace.add(doorGlow);
  for (const s of [-1, 1]) {
    const leaf = rbox(2.6, 6.8, 0.22, 0.06, M.gold, 3.1 * s, 3.4, 9.7);
    leaf.rotation.y = -0.55 * s; palace.add(leaf);
    palace.add(rbox(0.6, 7.6, 0.6, 0.12, M.white, 3.6 * s, 3.8, 9.45));
  }
  // corner turrets with onion roofs + red beacons
  for (const s of [-1, 1]) {
    palace.add(cyl(3.3, 3.7, 17.5, M.mint, 32.5 * s, 8.75, 5.6, 20));
    palace.add(cyl(3.75, 3.75, 0.55, M.white, 32.5 * s, 17.6, 5.6, 20));
    palace.add(lathe([[3.7, 0], [3.1, 1.1], [1.9, 2.9], [0.9, 4.6], [0.35, 6.0], [0.02, 6.9]],
      M.tealRoof, 32.5 * s, 17.85, 5.6, 22));
    const beacon = sphere(0.34, M.redGlow, 32.5 * s, 25.1, 5.6, 12, 9);
    beacon.castShadow = false; palace.add(beacon);
    for (const wy of [5, 10, 14.5])
      palace.add(flat(rbox(1.0, 2.4, 0.15, 0.45, M.glass, 32.5 * s, wy, 9.15)));
    eagle(palace, 32.5 * s, 12.6, 9.3, 0.7);
    colliders.push({ x: 32.5 * s, z: -62.4, r: 3.9, h: 25 });
  }
  // palace steps to the plaza + braziers (red / ice-blue flame)
  for (let i = 0; i < 5; i++)
    palace.add(rbox(26 - i * 1.2, 0.42, 1.6, 0.06, i % 2 ? M.white : M.plaza,
      0, 0.21 + i * 0.42, 13.4 - i * 1.45));
  colliders.push({ x: 0, z: -57.2, hw: 13, hd: 3.6, h: 2.2 });
  for (const s of [-1, 1]) for (const [bx, bz, mat] of [[14.5, 12.6, M.redGlow], [11, 10.2, M.blueGlow]]) {
    palace.add(cyl(0.36, 0.55, 1.45, M.darkMetal, bx * s, 0.72, bz, 12));
    const flame = ell(sphere(0.46, mat, bx * s, 1.85, bz, 13, 10), 1, 1.4, 1);
    flame.castShadow = false; palace.add(flame);
    colliders.push({ x: bx * s, z: -68 + bz, r: 0.85, h: 2.2 });
  }
  colliders.push({ x: 0, z: -68, hw: 33.6, hd: 7.6, h: 20 });
  colliders.push({ x: 0, z: -60.4, hw: 10, hd: 2.2, h: 17 });
  slogan('冰封帝国', 0, 14.1, -58.55, 16, 0, 'sign');
  slogan('沙皇万岁', -20, 14.1, -60.85, 16, 0, 'banner');
  slogan('帝国永不落', 20, 14.1, -60.85, 16, 0, 'banner');

  // ---------- giant tsar statue before the palace (backdrop to boss) ----------
  {
    const g = group(0, 0, -51); st.add(g);
    g.add(rbox(9.5, 1.1, 9.5, 0.1, M.plaza, 0, 0.55, 0));
    g.add(rbox(7.4, 1.1, 7.4, 0.1, M.statueStone, 0, 1.65, 0));
    g.add(rbox(5.2, 2.6, 5.2, 0.12, M.plaza, 0, 3.5, 0));
    g.add(rbox(5.7, 0.45, 5.7, 0.08, M.gold, 0, 4.95, 0));
    eagle(g, 0, 3.6, 2.75, 0.95);
    for (const s of [-1, 1]) { // lion-ish guardian beasts on the plinth corners
      const beast = group(3.6 * s, 1.1, 3.6); beast.rotation.y = -0.3 * s; g.add(beast);
      beast.add(ell(sphere(0.72, M.statueStone, 0, 0.85, -0.2, 15, 11), 0.9, 0.95, 1.35));
      beast.add(sphere(0.52, M.statueStone, 0, 1.55, 0.72, 14, 11));
      beast.add(ell(sphere(0.62, M.bronze, 0, 1.5, 0.45, 13, 10), 1.05, 1.05, 0.7)); // mane
      for (const sd of [-1, 1]) {
        beast.add(capsule(0.17, 0.6, M.statueStone, 0.34 * sd, 0.45, 0.55));
        beast.add(sphere(0.09, M.redGlow, 0.2 * sd, 1.66, 1.18, 9, 7));
      }
      beast.add(ell(sphere(0.5, M.snow, 0, 1.32, -0.25, 12, 9), 1, 0.42, 1.3));
    }
    const fig = group(0, 5.15, 0); g.add(fig); // the tsar, ~12 m of bronze
    fig.add(lathe([[2.15, 0], [1.95, 1.4], [1.45, 3.6], [1.25, 5.2], [1.35, 6.4]],
      M.bronze, 0, 0, 0, 22)); // fur-coat skirt
    fig.add(ell(sphere(1.42, M.bronze, 0, 6.9, 0, 20, 15), 1.02, 1.18, 0.86)); // torso
    const cape = rbox(3.1, 7.6, 0.5, 0.18, M.redCloth, 0, 4.4, -1.55);
    cape.rotation.x = 0.1; fig.add(cape);
    fig.add(torus(1.28, 0.2, M.gold, 0, 5.6, 0)).children;
    fig.children[fig.children.length - 1].rotation.x = Math.PI / 2;
    for (let i = 0; i < 5; i++) { // medal row + sash
      const medal = cyl(0.19, 0.19, 0.1, i % 2 ? M.gold : M.redGlow, -0.72 + i * 0.36, 7.55, 1.18, 12);
      medal.rotation.x = Math.PI / 2 - 0.25; medal.castShadow = false; fig.add(medal);
    }
    const sash = rbox(0.62, 3.4, 0.16, 0.06, M.redCloth, 0.15, 6.9, 1.24);
    sash.rotation.z = 0.62; sash.castShadow = false; fig.add(sash);
    eagle(fig, 0, 8.15, 1.32, 0.5);
    // right arm raised with sword, left arm holding orb + scepter
    const armR = capsule(0.42, 2.3, M.bronze, 2.15, 8.6, 0.15);
    armR.rotation.z = -0.85; fig.add(armR);
    fig.add(sphere(0.46, M.bronze, 3.35, 10.05, 0.15, 13, 10));
    const blade = rbox(0.16, 4.6, 0.05, 0.02, MAT.blade, 3.75, 12.6, 0.15);
    blade.rotation.z = -0.18; fig.add(blade);
    const tip = mesh(new THREE.ConeGeometry(0.13, 0.8, 8), MAT.blade, 4.17, 15.25, 0.15);
    tip.rotation.z = -0.18; tip.scale.z = 0.35; fig.add(tip);
    fig.add(rbox(1.15, 0.18, 0.18, 0.05, M.gold, 3.42, 10.5, 0.15));
    const armL = capsule(0.42, 2.1, M.bronze, -2.0, 7.3, 0.5);
    armL.rotation.set(-0.55, 0, 0.75); fig.add(armL);
    fig.add(sphere(0.52, M.gold, -2.95, 6.55, 1.35, 15, 12)); // orb
    fig.add(mesh(new THREE.ConeGeometry(0.2, 0.62, 10), M.gold, -2.95, 7.35, 1.35));
    fig.add(cyl(0.07, 0.07, 3.6, M.gold, -3.35, 6.2, 0.9, 10)); // scepter
    fig.add(sphere(0.24, M.redGlow, -3.35, 8.25, 0.9, 12, 9));
    fig.add(sphere(0.98, M.bronze, 0, 9.35, 0.08, 20, 15)); // head
    const beard = mesh(new THREE.ConeGeometry(0.72, 2.3, 14), M.statueStone, 0, 7.95, 0.62);
    beard.rotation.x = Math.PI - 0.22; beard.scale.z = 0.62; fig.add(beard);
    for (const s of [-1, 1]) {
      const eye = sphere(0.13, M.redGlow, 0.36 * s, 9.55, 0.94, 10, 8);
      eye.castShadow = false; fig.add(eye);
      const brow = rbox(0.52, 0.16, 0.16, 0.06, M.statueStone, 0.38 * s, 9.86, 0.92);
      brow.rotation.z = -0.3 * s; fig.add(brow);
    }
    fig.add(ell(sphere(0.34, M.bronze, 0, 9.22, 1.0, 12, 9), 0.8, 1.15, 0.8)); // nose
    fig.add(cyl(0.78, 0.88, 0.62, M.gold, 0, 10.42, 0, 18)); // crown
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      const spike = mesh(new THREE.ConeGeometry(0.15, i % 2 ? 0.6 : 0.92, 8), M.gold,
        Math.sin(a) * 0.78, 11.15, Math.cos(a) * 0.78);
      spike.rotation.set(Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2); fig.add(spike);
    }
    fig.add(sphere(0.3, M.redGlow, 0, 11.0, 0.82, 12, 9));
    fig.add(ell(sphere(1.0, M.snow, -0.9, 8.55, -0.2, 13, 9), 1.25, 0.4, 1)); // snow on shoulder
    colliders.push({ x: 0, z: -51, r: 4.4, h: 22 });
  }

  // ---------- classical city blocks, pushed out to |x|>=46 ----------
  function building(x, z, w, d, h, ry, mat) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    b.add(rbox(w, h, d, 0.1, mat, 0, h / 2, 0));
    b.add(rbox(w + 0.4, 1.0, d + 0.4, 0.08, M.white, 0, 0.5, 0));
    b.add(rbox(w + 0.5, 0.5, d + 0.5, 0.09, M.white, 0, h - 0.1, 0));
    b.add(rbox(w + 0.55, 0.32, d + 0.55, 0.07, M.gold, 0, h + 0.32, 0));
    for (const s of [-1, 1]) {
      const slab = rbox(w + 0.9, 0.2, d / 2 + 1.1, 0.08, M.slate, 0, h + d * 0.13, (d / 4) * s);
      slab.rotation.x = 0.44 * s; b.add(slab);
      const cap = rbox(w + 0.9, 0.15, d / 3.4, 0.06, M.snow, 0, h + d * 0.21, (d / 6.5) * s);
      cap.rotation.x = 0.44 * s; b.add(cap);
    }
    b.add(cyl(0.22, 0.22, w + 0.9, M.snow, 0, h + d * 0.27, 0, 12)).children;
    b.children[b.children.length - 1].rotation.z = Math.PI / 2;
    b.add(rbox(0.85, 1.9, 0.85, 0.06, M.brick, w * 0.3, h + d * 0.22 + 0.6, 0));
    b.add(rbox(1.05, 0.24, 1.05, 0.06, M.snow, w * 0.3, h + d * 0.22 + 1.6, 0));
    const nWin = Math.max(3, Math.floor(w / 4.4));
    for (let i = 0; i < nWin; i++) {
      const wx = -w / 2 + (i + 0.5) * (w / nWin);
      b.add(cyl(0.3, 0.34, h - 1.6, M.white, wx - w / nWin / 2, h / 2 + 0.3, d / 2 + 0.18, 9)); // pilaster
      for (const wy of [h * 0.34, h * 0.68]) {
        const lit = (i * 3 + Math.round(wy)) % 5 === 0;
        b.add(flat(rbox(1.35, 2.3, 0.14, 0.5, lit ? M.glassWarm : M.glass, wx, wy, d / 2 + 0.06)));
        b.add(torus(0.72, 0.11, M.white, wx, wy + 1.12, d / 2 + 0.09, Math.PI));
        b.add(rbox(1.6, 0.18, 0.34, 0.05, M.snow, wx, wy - 1.28, d / 2 + 0.14));
      }
    }
    b.add(rbox(2.0, 3.4, 0.18, 0.7, M.woodDark, w * 0.28, 1.7, d / 2 + 0.07));
    b.add(torus(1.05, 0.16, M.white, w * 0.28, 3.35, d / 2 + 0.1, Math.PI));
    const banner = rbox(1.7, h * 0.6, 0.11, 0.04, M.redCloth, -w * 0.36, h * 0.58, d / 2 + 0.16);
    banner.castShadow = false; b.add(banner);
    eagle(b, -w * 0.36, h * 0.8, d / 2 + 0.3, 0.46);
    icicles(b, -w / 2 + 1, w / 2 - 1, h - 0.35, d / 2 + 0.3, Math.floor(w / 2.2));
    // snowdrift banked against the facade
    const drift = ell(sphere(w * 0.34, M.snow, 0, 0.05, d / 2 + 1.1, 11, 7), 1.5, 0.3, 0.55);
    b.add(drift);
    const side = Math.abs(Math.sin(ry)) > 0.5;
    colliders.push({ x, z, hw: (side ? d : w) / 2 + 0.3, hd: (side ? w : d) / 2 + 0.3, h: h + 3 });
    return b;
  }
  building(-56, 38, 26, 16, 10, Math.PI / 2, M.ochre);
  building(-58, 4, 28, 16, 11.5, Math.PI / 2, M.rose);
  building(-60, -46, 24, 16, 9.5, Math.PI / 2, M.stoneBlue);
  building(56, 30, 28, 16, 10.5, -Math.PI / 2, M.mint);
  building(58, -6, 26, 16, 9, -Math.PI / 2, M.ochre);
  building(60, -46, 22, 16, 11, -Math.PI / 2, M.rose);
  building(-54, -64, 24, 14, 10, 0, M.stoneBlue);
  building(54, -64, 24, 14, 10, 0, M.ochre);
  building(-46, 70, 20, 12, 8, Math.PI, M.rose);
  building(46, 70, 20, 12, 8, Math.PI, M.mint);
  slogan('北境人民万岁', -47.85, 7.6, 38, 18, Math.PI / 2, 'banner');
  slogan('打倒沙皇', 47.85, 7.8, 30, 18, -Math.PI / 2, 'wall');
  slogan('革命风暴席卷北境', -49.85, 8.4, 4, 20, Math.PI / 2, 'wall');
  slogan('为帝国而战', 49.85, 6.8, -6, 18, -Math.PI / 2, 'banner');
  slogan('星星之火可以燎原', -51.85, 7.0, -46, 18, Math.PI / 2, 'wall');
  slogan('冬宫', 47.85, 8.2, -36, 13, -Math.PI / 2, 'sign');
  slogan('严防死守', -54, 7.4, -56.85, 16, 0, 'banner');
  slogan('帝国军火库', 54, 7.4, -56.85, 16, 0, 'sign');

  // ---------- fortress bunkers, watchtowers, searchlights ----------
  function bunker(x, z, ry) { // concrete pillbox, slit, snow roof, searchlight
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    b.add(rbox(7.5, 3.4, 6, 0.35, M.bunker, 0, 1.7, 0));
    b.add(rbox(8.1, 0.7, 6.6, 0.2, M.bunker, 0, 3.65, 0));
    b.add(ell(sphere(3.4, M.snow, 0, 3.95, 0, 15, 10), 1.25, 0.3, 1));
    b.add(flat(rbox(5.2, 0.75, 0.18, 0.3, M.dark, 0, 2.35, 3.04))); // firing slit
    const slitGlow = flat(rbox(4.6, 0.3, 0.1, 0.12, M.redGlow, 0, 2.35, 3.12));
    slitGlow.receiveShadow = false; b.add(slitGlow);
    b.add(rbox(1.5, 2.5, 0.18, 0.5, M.steelDark, -2.4, 1.25, 3.05));
    for (const s of [-1, 1]) {
      b.add(cyl(0.09, 0.09, 3.2, M.steelDark, 2.9 * s, 5.2, -1.6, 8)); // antenna / vent
      const drift = ell(sphere(2.2, M.snow, 3.4 * s, 0.05, 2.6, 13, 9), 1.2, 0.36, 0.8);
      b.add(drift);
    }
    const lampMesh = cyl(0.55, 0.68, 0.8, M.steelDark, 2.2, 4.6, 1.8, 14);
    lampMesh.rotation.x = Math.PI / 2 - 0.5; b.add(lampMesh);
    const lens = sphere(0.44, M.blueGlow, 2.2, 4.85, 2.25, 13, 10);
    lens.castShadow = false; b.add(lens);
    const dir = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
    const lx = x + dir.x * 2.25 + Math.cos(ry) * 2.2, lz = z + dir.z * 2.25 - Math.sin(ry) * 2.2;
    beam(lx, 4.85, lz, lx + dir.x * 26, 0.4, lz + dir.z * 26, 4.2, M.beamBlue);
    const banner = rbox(1.5, 3.4, 0.1, 0.04, M.redCloth, -3.1, 2.0, 3.12);
    banner.castShadow = false; b.add(banner);
    eagle(b, -3.1, 3.1, 3.28, 0.4);
    icicles(b, -3.4, 3.4, 3.35, 3.25, 9);
    const side = Math.abs(Math.sin(ry)) > 0.5;
    colliders.push({ x, z, hw: (side ? 6 : 7.5) / 2 + 0.3, hd: (side ? 7.5 : 6) / 2 + 0.3, h: 4.6 });
  }
  bunker(-46, 46, Math.PI / 2); bunker(46, 48, -Math.PI / 2);
  bunker(-46, -14, Math.PI / 2); bunker(46, -44, -Math.PI / 2);
  slogan('钢铁要塞', -42.2, 4.9, 46, 9, Math.PI / 2, 'sign');
  slogan('严防死守', 42.2, 4.9, -44, 9, -Math.PI / 2, 'banner');

  function watchTower(x, z, h, ry) { // steel tower, cabin, searchlight + beam
    const t = group(x, 0, z); t.rotation.y = ry; st.add(t);
    for (const [px, pz] of [[-2.1, -2.1], [2.1, -2.1], [-2.1, 2.1], [2.1, 2.1]]) {
      const leg = cyl(0.15, 0.2, h, M.steelDark, px * 0.8, h / 2, pz * 0.8, 9);
      leg.rotation.set(pz * 0.03, 0, -px * 0.03); t.add(leg);
    }
    for (const fy of [0.33, 0.66]) { // cross braces
      for (const s of [-1, 1]) {
        const brace = rbox(4.6, 0.16, 0.16, 0.05, M.steelDark, 0, h * fy, 1.85 * s);
        brace.rotation.z = 0.5 * s; t.add(brace);
      }
    }
    t.add(rbox(5.4, 0.4, 5.4, 0.08, M.steelDark, 0, h + 0.2, 0));
    t.add(rbox(4.6, 3.0, 4.6, 0.1, M.woodDark, 0, h + 1.9, 0));
    t.add(flat(rbox(3.6, 1.1, 0.14, 0.4, M.glass, 0, h + 2.5, 2.34)));
    const cap = mesh(new THREE.ConeGeometry(4.3, 2.2, 4), M.slate, 0, h + 4.5, 0);
    cap.rotation.y = Math.PI / 4; t.add(cap);
    const capSnow = mesh(new THREE.ConeGeometry(3.1, 1.5, 4), M.snow, 0, h + 4.95, 0);
    capSnow.rotation.y = Math.PI / 4; t.add(capSnow);
    const banner = rbox(1.3, 3.6, 0.1, 0.04, M.redCloth, 1.7, h + 0.6, 2.36);
    banner.castShadow = false; t.add(banner);
    eagle(t, 1.7, h + 1.8, 2.5, 0.36);
    const drum = cyl(0.62, 0.72, 0.9, M.steelDark, -1.5, h + 0.95, 2.5, 14);
    drum.rotation.x = Math.PI / 2 - 0.42; t.add(drum);
    const lens = sphere(0.5, M.blueGlow, -1.5, h + 1.25, 2.95, 13, 10);
    lens.castShadow = false; t.add(lens);
    const dir = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
    const lx = x + dir.x * 2.95 - Math.cos(ry) * 1.5, lz = z + dir.z * 2.95 + Math.sin(ry) * 1.5;
    beam(lx, h + 1.25, lz, lx + dir.x * 34, 0.3, lz + dir.z * 34, 5.5, M.beamBlue);
    colliders.push({ x, z, r: 3.0, h: h + 6 });
  }
  watchTower(-45, 60, 10, Math.PI / 2); watchTower(45, 60, 11, -Math.PI / 2);
  watchTower(-45, -48, 11, Math.PI / 2); watchTower(45, 10, 10, -Math.PI / 2);
  watchTower(-77, -74, 12, Math.PI / 4); watchTower(77, -74, 12, -Math.PI / 4);
  watchTower(-77, 74, 11, Math.PI * 0.75); watchTower(77, 74, 11, -Math.PI * 0.75);

  // ---------- steel city wall + south gate ----------
  function wallRun(x, z, len, ry) {
    const w = group(x, 0, z); w.rotation.y = ry; st.add(w);
    w.add(rbox(len, 5.6, 1.1, 0.08, M.steel, 0, 2.8, 0));
    w.add(rbox(len, 0.5, 1.7, 0.1, M.steelDark, 0, 5.85, 0));
    w.add(rbox(len, 0.34, 1.5, 0.08, M.snow, 0, 6.25, 0));
    w.add(rbox(len, 0.4, 1.3, 0.06, M.redCloth, 0, 4.7, 0));
    const n = Math.floor(len / 14);
    for (let i = 0; i <= n; i++) {
      const px = -len / 2 + i * (len / n);
      w.add(rbox(1.5, 6.6, 1.6, 0.1, M.steelDark, px, 3.3, 0));
      w.add(mesh(new THREE.ConeGeometry(1.35, 1.2, 4), M.slate, px, 7.2, 0));
      const bulb = sphere(0.2, i % 2 ? M.redGlow : M.blueGlow, px, 5.5, 0.95, 11, 8);
      bulb.castShadow = false; w.add(bulb);
      if (i < n) { // vertical panel ribs between pillars
        for (let k = 1; k <= 3; k++)
          w.add(rbox(0.34, 5.6, 0.3, 0.06, M.steelDark, px + (len / n) * k / 4, 2.8, 0.62));
      }
    }
    const side = Math.abs(Math.sin(ry)) > 0.5;
    colliders.push({ x, z, hw: side ? 0.9 : len / 2, hd: side ? len / 2 : 0.9, h: 6.6 });
  }
  wallRun(0, -86, 173, 0); wallRun(-86, 0, 173, Math.PI / 2);
  wallRun(86, 0, 173, Math.PI / 2);
  wallRun(-48, 86, 76, 0); wallRun(48, 86, 76, 0);
  for (const s of [-1, 1]) { // south gate towers + steel doors
    st.add(cyl(2.6, 3.0, 11, M.steel, 7.5 * s, 5.5, 86, 18));
    st.add(cyl(3.1, 3.1, 0.6, M.steelDark, 7.5 * s, 11.2, 86, 18));
    st.add(lathe([[3.0, 0], [2.4, 1.0], [1.4, 2.6], [0.6, 4.2], [0.02, 5.2]],
      M.tealRoof, 7.5 * s, 11.5, 86, 20));
    const beacon = sphere(0.3, s < 0 ? M.redGlow : M.blueGlow, 7.5 * s, 17.0, 86, 12, 9);
    beacon.castShadow = false; st.add(beacon);
    st.add(flat(rbox(1.1, 2.6, 0.15, 0.5, M.glass, 7.5 * s, 7.5, 83.15)));
    const door = rbox(4.9, 6.2, 0.4, 0.08, M.steelDark, 2.55 * s, 3.1, 86);
    st.add(door);
    st.add(rbox(4.9, 0.5, 0.46, 0.06, M.redCloth, 2.55 * s, 4.9, 86));
    eagle(st, 2.55 * s, 3.4, 85.7, 0.85, Math.PI);
    const banner = rbox(1.6, 6.4, 0.12, 0.05, M.redCloth, 7.5 * s, 6.2, 82.95);
    banner.castShadow = false; st.add(banner);
    colliders.push({ x: 7.5 * s, z: 86, r: 3.2, h: 17 });
    colliders.push({ x: 2.55 * s, z: 86, hw: 2.6, hd: 0.5, h: 6.4 });
  }
  st.add(torus(7.5, 0.45, M.steelDark, 0, 7.6, 86, Math.PI));
  eagle(st, 0, 11.4, 85.5, 1.25, Math.PI);
  slogan('钢铁城墙', 0, 9.6, 85.35, 15, Math.PI, 'sign');
  slogan('帝国永不落', -44, 3.4, -85.3, 26, 0, 'banner');
  slogan('打倒沙皇', 44, 3.4, -85.3, 26, 0, 'wall');
  slogan('北境人民万岁', -85.3, 3.4, -20, 26, Math.PI / 2, 'wall');
  slogan('沙皇万岁', 85.3, 3.4, 16, 26, -Math.PI / 2, 'banner');

  // ---------- distant backdrop: snow peaks, cathedrals, pine ring ----------
  function peak(x, z, r, h) {
    const m = mesh(new THREE.ConeGeometry(r, h, 9), M.far, x, h / 2 - 2, z);
    m.rotation.y = rnd() * 3; st.add(m);
    const top = mesh(new THREE.ConeGeometry(r * 0.45, h * 0.42, 9), M.snow, x, h * 0.79 - 2, z);
    top.rotation.y = m.rotation.y; st.add(top);
  }
  peak(-80, -140, 52, 52); peak(6, -155, 64, 62); peak(92, -132, 48, 46);
  peak(-140, -46, 50, 48); peak(-134, 58, 46, 40);
  peak(140, -34, 52, 50); peak(134, 66, 46, 42);
  peak(-72, 140, 50, 44); peak(78, 142, 54, 48);
  function farCathedral(x, z, s, ry) { // onion-domed silhouettes beyond the wall
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    b.add(rbox(16 * s, 13 * s, 13 * s, 0.1, M.far, 0, 6.5 * s, 0));
    for (const [dx, dz, hs] of [[0, 0, 1.5], [-6.5, -4, 1], [6.5, -4, 1], [-6.5, 4.5, 0.85], [6.5, 4.5, 0.85]]) {
      b.add(cyl(2.1 * s * hs, 2.4 * s * hs, 7 * s * hs, M.far, dx * s, (13 + 3.5 * hs) * s, dz * s, 14));
      b.add(lathe([[2.5, 0], [2.1, 1.2], [1.2, 3.2], [0.5, 5.0], [0.02, 6.2]]
        .map(([r, y]) => [r * s * hs, y * s * hs]), M.farDark, dx * s, (13 + 7 * hs) * s, dz * s, 16));
    }
  }
  farCathedral(-118, -84, 1.15, 0.4); farCathedral(114, -90, 1.3, -0.3);
  farCathedral(-122, 36, 1.0, 1.2); farCathedral(120, 52, 1.1, -1.1);
  farCathedral(-46, -128, 1.2, 0.1); farCathedral(58, 126, 1.05, 3.0);

  // dead pines: bare trunk, sparse dark needle fans, snow loads
  function deadPine(x, z, s, ry, collide = true) {
    const t = group(x, 0, z); t.rotation.y = ry; st.add(t);
    t.add(cyl(0.16 * s, 0.42 * s, 5.6 * s, M.bark, 0, 2.8 * s, 0, 10));
    t.add(ell(sphere(0.9 * s, M.snow, 0, 0.16, 0, 12, 9), 1.35, 0.38, 1.35));
    for (let i = 0; i < 7; i++) {
      const fy = (2.6 + i * 0.52) * s, a = i * 2.4 + 0.5;
      const len = (2.5 - i * 0.26) * s;
      const br = cyl(0.035 * s, 0.1 * s, len, M.bark,
        Math.cos(a) * len * 0.36, fy, Math.sin(a) * len * 0.36, 7);
      br.rotation.set(Math.sin(a) * 1.05, 0, -Math.cos(a) * 1.05);
      t.add(br);
      if (i % 2 === 0) { // surviving needle fan + snow on top
        const fan = ell(sphere(0.85 * s, M.needle,
          Math.cos(a) * len * 0.72, fy + 0.35 * s, Math.sin(a) * len * 0.72, 9, 6), 1.25, 0.42, 1.25);
        t.add(fan);
        t.add(ell(sphere(0.62 * s, M.snow,
          Math.cos(a) * len * 0.72, fy + 0.62 * s, Math.sin(a) * len * 0.72, 9, 6), 1.2, 0.3, 1.2));
      }
    }
    const top = mesh(new THREE.ConeGeometry(0.5 * s, 1.6 * s, 9), M.needle, 0, 6.2 * s, 0);
    t.add(top);
    t.add(ell(sphere(0.34 * s, M.snow, 0, 6.75 * s, 0, 10, 8), 1, 0.5, 1));
    if (collide) colliders.push({ x, z, r: 0.75 * s, h: 7 * s });
  }
  const pineSpots = [[-17, 42, 1.15], [18, 36, 1.0], [-21, 24, 1.25], [22, 20, 1.1],
    [-19, -10, 1.05], [20, -14, 1.2], [-24, -26, 1.15], [25, -30, 1.05],
    [-13, 58, 1.0], [14, 60, 1.1], [-26, 52, 1.3], [27, 48, 1.2],
    [-44, 24, 1.3], [44, -24, 1.25], [-44, -38, 1.2], [44, 36, 1.3],
    [-62, 62, 1.35], [63, 58, 1.3], [-66, -48, 1.35], [66, -52, 1.3],
    [-24, 68, 1.2], [25, 70, 1.15], [-70, 8, 1.4], [71, -14, 1.35]];
  pineSpots.forEach(([x, z, s]) => deadPine(x, z, s, rnd() * 3, true));
  for (let i = 0; i < 34; i++) { // forest ring beyond the wall
    const a = i / 34 * Math.PI * 2 + rnd() * 0.16;
    const d = 104 + rnd() * 30;
    deadPine(Math.cos(a) * d, Math.sin(a) * d, 1.6 + rnd() * 0.8, rnd() * 3, false);
  }

  // ---------- midfield themed cover (center + flank lanes stay open) ----------
  function sandbags(x, z, ry) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 5 - (row === 2 ? 1 : 0); i++) {
        const bag = ell(sphere(0.34, M.sandbag,
          -1.15 + i * 0.58 + row * 0.14, 0.24 + row * 0.4, (i % 2) * 0.08 - 0.04, 9, 7),
          1.05, 0.62, 0.78);
        bag.rotation.y = ((i * 37 + row * 11) % 10 - 5) * 0.05; b.add(bag);
      }
    b.add(ell(sphere(0.85, M.snow, 0, 1.28, 0, 12, 9), 1.6, 0.32, 0.8));
    for (const s of [-1, 1])
      colliders.push({ x: x + Math.cos(ry) * 0.9 * s, z: z - Math.sin(ry) * 0.9 * s, r: 0.72, h: 1.35 });
  }
  sandbags(9, 40, -0.3); sandbags(-9.5, 32, 0.25); sandbags(10, 18, -0.35);
  sandbags(-10.5, -14, 0.2); sandbags(11, -24, -0.25); sandbags(-12, -28, 0.3);
  sandbags(-24, 34, 0.8); sandbags(24, 28, -0.7); sandbags(-25, -18, 1.0);
  sandbags(25, -34, -0.9); sandbags(-18, 16.5, 0.1); sandbags(18, -3.5, -0.15);

  function barrier(x, z, ry) { // steel/concrete road block, red-white band
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    b.add(rbox(2.8, 1.05, 0.6, 0.14, M.bunker, 0, 0.55, 0));
    b.add(rbox(2.9, 0.16, 0.8, 0.06, M.bunker, 0, 0.08, 0));
    b.add(rbox(2.82, 0.24, 0.64, 0.05, M.redCloth, 0, 0.9, 0));
    b.add(rbox(2.82, 0.14, 0.64, 0.04, M.snow, 0, 1.14, 0));
    for (const s of [-1, 1])
      colliders.push({ x: x + Math.cos(ry) * 0.95 * s, z: z - Math.sin(ry) * 0.95 * s, r: 0.78, h: 1.2 });
  }
  barrier(-7, 36, 0.15); barrier(7.5, 24, -0.2); barrier(-8, -18, 0.3);
  barrier(8, -22, -0.15); barrier(-13, -42, 0.1); barrier(13, -42, -0.1);
  barrier(-22, 44, 0.8); barrier(22, 40, -0.7); barrier(-26, -8, 1.1); barrier(26, 16, 0.9);

  function hedgehog(x, z, ry) { // anti-tank steel cross
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    for (let i = 0; i < 3; i++) {
      const beamM = rbox(2.5, 0.24, 0.24, 0.05, M.steelDark, 0, 0.85, 0);
      beamM.rotation.set(i === 0 ? 0.8 : 0, i * Math.PI / 3, i === 1 ? 0.8 : -0.55);
      g.add(beamM);
    }
    g.add(ell(sphere(0.55, M.snow, 0, 1.35, 0, 11, 8), 1.2, 0.4, 1.2));
    colliders.push({ x, z, r: 1.15, h: 1.7 });
  }
  hedgehog(-11, 44, 0.4); hedgehog(12, 30, -0.5); hedgehog(-13, 20, 0.9);
  hedgehog(13.5, -12, -0.7); hedgehog(-15, -22, 0.3); hedgehog(16, -32, -0.4);
  hedgehog(-27, 24, 1.1); hedgehog(27, -20, -1.0);

  function cannon(x, z, ry) { // imperial field gun, snow on the shield
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const barrel = cyl(0.14, 0.22, 3.6, M.steelDark, 0, 1.35, 1.1, 14);
    barrel.rotation.x = Math.PI / 2 - 0.16; g.add(barrel);
    g.add(cyl(0.26, 0.3, 0.7, M.steelDark, 0, 1.18, -0.55, 14)).children;
    g.children[g.children.length - 1].rotation.x = Math.PI / 2 - 0.16;
    g.add(rbox(2.3, 1.5, 0.18, 0.08, M.steel, 0, 1.05, 0.25));
    g.add(rbox(2.35, 0.2, 0.3, 0.06, M.snow, 0, 1.88, 0.25));
    eagle(g, 0, 1.15, 0.42, 0.42);
    for (const s of [-1, 1]) {
      const wheel = torus(0.78, 0.13, M.woodDark, 1.25 * s, 0.8, -0.1);
      wheel.rotation.y = Math.PI / 2; g.add(wheel);
      g.add(cyl(0.16, 0.16, 0.3, M.gold, 1.25 * s, 0.8, -0.1, 10)).children;
      g.children[g.children.length - 1].rotation.z = Math.PI / 2;
      const trail = rbox(0.22, 0.3, 2.6, 0.06, M.steelDark, 0.55 * s, 0.42, -1.7);
      trail.rotation.x = 0.24; g.add(trail);
    }
    for (let i = 0; i < 3; i++) { // shell stack beside the gun
      g.add(cyl(0.13, 0.15, 0.8, M.steelDark, 1.7, 0.42, -0.9 + i * 0.42, 12));
      g.add(mesh(new THREE.ConeGeometry(0.13, 0.3, 12), M.redCloth, 1.7, 0.97, -0.9 + i * 0.42));
    }
    colliders.push({ x, z, r: 1.9, h: 2.1 });
  }
  cannon(-19, -16, 0.25); cannon(19, -16, -0.25);
  cannon(-21, 28, Math.PI - 0.3); cannon(21, 28, Math.PI + 0.3);

  function fountain(x, z) { // frozen imperial fountain
    const g = group(x, 0, z); st.add(g);
    g.add(cyl(2.9, 3.2, 0.95, M.plaza, 0, 0.48, 0, 22));
    g.add(torus(2.95, 0.22, M.white, 0, 0.98, 0)).children;
    g.children[g.children.length - 1].rotation.x = Math.PI / 2;
    const iceTop = flat(mesh(new THREE.CircleGeometry(2.75, 26), M.iceDeep, 0, 0.92, 0));
    iceTop.rotation.x = -Math.PI / 2; g.add(iceTop);
    g.add(cyl(0.34, 0.55, 2.6, M.white, 0, 2.0, 0, 14));
    g.add(cyl(1.25, 0.7, 0.5, M.plaza, 0, 3.35, 0, 18));
    eagle(g, 0, 4.35, 0, 0.62);
    for (let i = 0; i < 8; i++) { // icicle curtain from the upper bowl
      const a = i / 8 * Math.PI * 2;
      const ic = mesh(new THREE.ConeGeometry(0.07, 0.85, 7), M.crystal,
        Math.cos(a) * 1.15, 2.75, Math.sin(a) * 1.15);
      ic.rotation.x = Math.PI; ic.castShadow = false; g.add(ic);
    }
    colliders.push({ x, z, r: 3.3, h: 5.2 });
  }
  fountain(-22, 40); fountain(22, 40); fountain(-23, -34); fountain(23, -34);

  function obelisk(x, z) { // triumphal column with eagle + banner
    const g = group(x, 0, z); st.add(g);
    g.add(rbox(2.6, 1.2, 2.6, 0.1, M.plaza, 0, 0.6, 0));
    g.add(cyl(0.62, 0.85, 8.6, M.white, 0, 5.5, 0, 16));
    g.add(torus(0.78, 0.14, M.gold, 0, 9.6, 0)).children;
    g.children[g.children.length - 1].rotation.x = Math.PI / 2;
    eagle(g, 0, 10.7, 0, 0.72);
    const banner = rbox(1.15, 4.6, 0.1, 0.04, M.redCloth, 0, 6.4, 0.95);
    banner.castShadow = false; g.add(banner);
    g.add(ell(sphere(0.9, M.snow, 0, 1.28, 0, 12, 9), 1.4, 0.35, 1.4));
    colliders.push({ x, z, r: 1.55, h: 11.5 });
  }
  obelisk(-15, 46); obelisk(15, 46); obelisk(-15, -20); obelisk(15, -20);

  function iceCluster(x, z, big = 1) { // ice crystal cover
    const g = group(x, 0, z); st.add(g);
    g.add(ell(sphere(1.05 * big, M.snowBlue, 0, 0.16, 0, 13, 9), 1.3, 0.42, 1.15));
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + 0.4;
      const h = (1.5 - (i % 3) * 0.35) * big;
      const sh = mesh(new THREE.ConeGeometry(0.3 * big, h, 7), M.crystal,
        Math.cos(a) * 0.5 * big, h / 2 + 0.1, Math.sin(a) * 0.5 * big);
      sh.rotation.set(Math.sin(a) * 0.38, 0, -Math.cos(a) * 0.38);
      sh.castShadow = false; g.add(sh);
    }
    const core = mesh(new THREE.OctahedronGeometry(0.42 * big, 0), M.crystal, 0, 1.25 * big, 0);
    core.scale.set(0.85, 1.5, 0.85); core.castShadow = false; g.add(core);
    colliders.push({ x, z, r: 1.2 * big, h: 2.2 * big });
  }
  iceCluster(-14, 26, 1.1); iceCluster(14.5, 14, 1.0); iceCluster(-16, -6, 1.2);
  iceCluster(17, -26, 1.05); iceCluster(-26, 8, 1.25); iceCluster(26, -6, 1.15);
  iceCluster(-20, -42, 1.0); iceCluster(20, 52, 0.95); iceCluster(-27, -34, 1.1);

  function crateStack(x, z, ry) {
    const c = group(x, 0, z); c.rotation.y = ry; st.add(c);
    c.add(rbox(1.15, 1.15, 1.15, 0.05, M.wood, 0, 0.58, 0));
    c.add(rbox(1.22, 0.14, 1.22, 0.05, M.snow, 0, 1.22, 0));
    c.add(rbox(0.92, 0.92, 0.92, 0.05, M.wood, 0.95, 0.46, 0.35));
    const top = rbox(0.85, 0.85, 0.85, 0.05, M.wood, -0.1, 1.68, -0.05);
    top.rotation.y = 0.4; c.add(top);
    c.add(cyl(0.36, 0.4, 1.05, M.steel, -1.05, 0.53, 0.5, 16)); // steel drum, snow lid
    c.add(ell(sphere(0.38, M.snow, -1.05, 1.08, 0.5, 12, 9), 1, 0.4, 1));
    colliders.push({ x, z, r: 1.5, h: 2.2 });
  }
  crateStack(-12, 50, 0.4); crateStack(12, 38, -0.3); crateStack(-24, 18, -0.6);
  crateStack(24, -12, 0.5); crateStack(-26, -24, 1.1); crateStack(26, 24, -0.8);
  crateStack(-18, 62, 0.7); crateStack(19, -44, -0.4);

  function rockCluster(x, z) {
    for (let i = 0; i < 5; i++) {
      const s = 0.55 + rnd() * 0.85;
      const rock = ell(sphere(s, i % 2 ? M.rock : M.snowBlue,
        x + (rnd() - 0.5) * 2.4, s * 0.42, z + (rnd() - 0.5) * 2.4, 11, 8), 1.15, 0.7, 0.95);
      rock.rotation.y = rnd() * 3; st.add(rock);
    }
    st.add(ell(sphere(1.1, M.snow, x, 0.85, z, 12, 9), 1.5, 0.4, 1.2));
    colliders.push({ x, z, r: 1.7, h: 1.6 });
  }
  rockCluster(-20, 54); rockCluster(23, 48); rockCluster(-25, 30);
  rockCluster(26, 34); rockCluster(-22, -20); rockCluster(24, -40);
  rockCluster(-44, 14); rockCluster(44, -14); rockCluster(-43, 62); rockCluster(43, -52);

  // imperial lamps: dark-red / ice-blue globes, 4 real lights (daytime)
  const lampLights = [];
  function lamp(x, z, ry, real, red) {
    const l = group(x, 0, z); l.rotation.y = ry; st.add(l);
    l.add(cyl(0.3, 0.42, 0.7, M.darkMetal, 0, 0.35, 0, 12));
    l.add(cyl(0.07, 0.11, 4.6, M.darkMetal, 0, 2.6, 0, 10));
    l.add(torus(0.2, 0.06, M.gold, 0, 3.6, 0)).children;
    l.children[l.children.length - 1].rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) {
      const arm = cyl(0.04, 0.04, 1.05, M.darkMetal, 0.48 * s, 4.85, 0, 8);
      arm.rotation.z = Math.PI / 2 - 0.3 * s; l.add(arm);
      const globe = sphere(0.27, red ? M.redGlow : M.blueGlow, 0.92 * s, 4.72, 0, 13, 10);
      globe.castShadow = false; l.add(globe);
      l.add(mesh(new THREE.ConeGeometry(0.4, 0.34, 10), M.slate, 0.92 * s, 5.12, 0));
      l.add(ell(sphere(0.3, M.snow, 0.92 * s, 5.32, 0, 11, 8), 1.1, 0.42, 1.1));
    }
    const pool = flat(mesh(new THREE.CircleGeometry(2.6, 24), red ? M.glowRed : M.glowBlue, 0, 0.07, 0));
    pool.rotation.x = -Math.PI / 2; pool.receiveShadow = false; l.add(pool);
    colliders.push({ x, z, r: 0.42, h: 5.4 });
    if (real) {
      const pl = new THREE.PointLight(red ? 0xc83828 : 0x6ac0e8, 12, 26, 1.9);
      pl.position.set(x, 4.7, z);
      root.add(pl); lampLights.push(pl);
    }
  }
  lamp(-9, 46, 0, false, true); lamp(9, 46, 0, true, false);
  lamp(-9, 28, 0, true, true); lamp(9, 28, 0, false, false);
  lamp(-9, 17, 0, false, false); lamp(9, 17, 0, false, true);
  lamp(-9, -5, 0, false, true); lamp(9, -5, 0, true, false);
  lamp(-9, -26, 0, true, true); lamp(9, -26, 0, false, false);
  lamp(-20, -46, 0, false, false); lamp(20, -46, 0, false, true);
  lamp(-27, 38, 0, false, false); lamp(27, 38, 0, false, true);

  const ammoCrates = [
    buildAmmoCrate(-9, 44, 0.5), buildAmmoCrate(9, 44, -0.5),      // spawn
    buildAmmoCrate(-17, 22, 0.9), buildAmmoCrate(17, 19, -0.9),    // river north bank
    buildAmmoCrate(-14, -28, 0.4), buildAmmoCrate(14, -28, -0.4),  // boss approach
  ];
  const explosives = [
    buildFrozenAmmoPile(6.5, 34),      // ahead of spawn, off the carpet
    buildFrozenAmmoPile(-23, 20),      // west midfield, river bank
    buildFrozenAmmoPile(24, -14),      // east midfield
    buildFrozenAmmoPile(-9, -24),      // boss-area approach
  ];
  ammoCrates.forEach(c => root.add(c));
  explosives.forEach(e => root.add(e));

  // scatter: snow rocks / ice shards / frozen tufts / shell casings,
  // kept out of the center avenue, flank lanes, spawn and boss arena
  const hitsCollider = (x, z, pad) => colliders.some(c => c.r !== undefined
    ? Math.hypot(x - c.x, z - c.z) < c.r + pad
    : Math.abs(x - c.x) < c.hw + pad && Math.abs(z - c.z) < c.hd + pad);
  const keepOut = [[0, 50, 6], [0, -38, 11], [0, -51, 7],
    ...ammoCrates.map(c => [c.position.x, c.position.z, 3.5]),
    ...explosives.map(e => [e.position.x, e.position.z, 3.5])];
  const clearSpot = (x, z, pad) =>
    !(Math.abs(x) < 8.5 && z > -50 && z < 58) &&
    !(Math.abs(Math.abs(x) - 34) < 6.5 && z > -54 && z < 62) &&
    !keepOut.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr) &&
    !hitsCollider(x, z, pad);
  for (let i = 0, placed = 0; i < 420 && placed < 130; i++) {
    const x = (rnd() * 2 - 1) * 80, z = (rnd() * 2 - 1) * 80;
    if (!clearSpot(x, z, 0.4)) continue;
    const r = rnd();
    if (r < 0.34) { // snow mound
      const s = 0.5 + rnd() * 1.1;
      const mound = ell(sphere(s, rnd() < 0.5 ? M.snow : M.snowBlue, x, s * 0.18, z, 9, 6), 1.4, 0.42, 1.1);
      mound.rotation.y = rnd() * 3; mound.castShadow = false; st.add(mound);
    } else if (r < 0.56) { // ice shard
      const sh = mesh(new THREE.ConeGeometry(0.16 + rnd() * 0.2, 0.7 + rnd() * 0.9, 7),
        M.crystal, x, 0.4, z);
      sh.rotation.set((rnd() - 0.5) * 0.7, rnd() * 3, (rnd() - 0.5) * 0.7);
      sh.castShadow = false; st.add(sh);
    } else if (r < 0.76) { // frozen grass tuft
      const tuft = mesh(new THREE.ConeGeometry(0.3 + rnd() * 0.22, 0.55 + rnd() * 0.4, 8),
        M.needle, x, 0.28, z);
      tuft.castShadow = false; st.add(tuft);
    } else if (r < 0.9) { // grey rock with snow cap
      const s = 0.2 + rnd() * 0.42;
      const rock = ell(sphere(s, M.rock, x, s * 0.45, z, 9, 7), 1, 0.62, 0.85);
      rock.rotation.y = rnd() * 3; st.add(rock);
      st.add(ell(sphere(s * 0.8, M.snow, x, s * 0.78, z, 9, 7), 1, 0.4, 0.85));
    } else { // spent shell casing
      const casing = cyl(0.07, 0.08, 0.55, M.gold, x, 0.1, z, 9);
      casing.rotation.set(Math.PI / 2, 0, rnd() * 3); casing.castShadow = false; st.add(casing);
    }
    placed++;
  }
  // blizzard: dense static snowfall points + slanted wind streaks,
  // heavy atmosphere but the avenue / palace stay readable (daytime)
  {
    const n = 850, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (rnd() - 0.5) * 165;
      pos[i * 3 + 1] = 0.4 + rnd() * 9;
      pos[i * 3 + 2] = (rnd() - 0.5) * 165;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff,
      size: 0.17, transparent: true, opacity: 0.55, depthWrite: false }));
    pts.frustumCulled = false; pts.userData.noMerge = true; st.add(pts);
    const streakMat = new THREE.MeshBasicMaterial({ color: 0xeaf4fa, transparent: true,
      opacity: 0.16, depthWrite: false });
    for (let i = 0; i < 70; i++) {
      const streak = mesh(new THREE.BoxGeometry(2.6 + rnd() * 2.6, 0.035, 0.035), streakMat,
        (rnd() - 0.5) * 150, 0.6 + rnd() * 5.5, (rnd() - 0.5) * 150);
      streak.rotation.set(0, 0.5 + (rnd() - 0.5) * 0.3, -0.32);
      streak.castShadow = false; streak.receiveShadow = false; st.add(streak);
    }
  }

  st.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  distinctLayout(7, st, colliders); // distinct layout layer (stage 7 in layouts.js)
  mergeByMaterial(st);
  return { group: root, explosives, ammoCrates, lampLights, colliders, bounds: 83.5 };
}
