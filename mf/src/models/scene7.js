// Stage 7 — 冰封帝国 · 北境沙皇都城 (rebuilt from scratch, 2026-12-15).
// User feedback: other maps were built on the stage-1 skeleton (north-south
// avenue, side sheds at the same coords, north hall) with a themed overlay.
// This file shares NOTHING with stage 1's layout: no avenue, no shed rows,
// no north hall, no distinctLayout overlay. Independent topology, and
// deliberately unlike stage 6's circular sun plaza:
//   * a frozen river running DIAGONALLY (NW->SE) across the whole map,
//     crossed by three arched stone bridges (centre + both flanks);
//   * a U-shaped Winter-Palace: central block with colonnade, pediment and
//     three onion domes, two wings projecting south to form a courtyard,
//     giant tsar statue on the courtyard axis behind the boss;
//   * a riveted steel city wall with bastion towers and a south gate;
//   * military fortress districts: bunkers, cannon batteries, hedgehogs,
//     watchtowers with searchlight beams; pastel classical city blocks in
//     asymmetric crescents split by the river; dead-pine forest clusters.
// Palette: dark red / ice blue lamps, snow plain, daytime blizzard.
// Movement: centre lane spawn z=50 -> boss z=-38 clear (bridge deck);
// flank corridors x=+/-34 clear (flank bridges); alleys lead behind the
// city/fortress wings to x=+/-74 lanes. Static geometry merged by
// material; ammo crates + frozen ammo piles stay separate for gameplay.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT, pbr, snowMat, wetIce } from '../materials.js?v=20261215-1930';
import { sphere, capsule, cyl, lathe, ell, group, mesh, mergeByMaterial } from './helpers.js?v=20261215-1930';
import { buildAmmoCrate } from './scene1.js?v=20261215-1930';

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

// Frozen ammo pile explosive (stage-7 themed): crated shells encased in
// ice, red hazard band, ring + ice-blue pillar. hp 30, 400 centre damage.
let _pileMats = null;
export function buildFrozenAmmoPile(x, z) {
  if (!_pileMats) _pileMats = {
    wood: pbr('wood', { rx: 1.6, ry: 1.2, bump: 0.8, color: 0x8a7050 }),
    band: new THREE.MeshStandardMaterial({ color: 0xc03028, roughness: 0.45,
      emissive: 0x7a1408, emissiveIntensity: 0.65 }),
    shell: new THREE.MeshStandardMaterial({ color: 0x4e5a52, metalness: 0.65,
      roughness: 0.38, envMapIntensity: 0.8 }),
    ice: wetIce({ opacity: 0.88, emissive: 0x2a7aa8, emissiveIntensity: 0.95, env: 0.85 }),
    snow: snowMat(),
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
  for (let i = 0; i < 4; i++) {
    const sx = -0.55 + i * 0.37, sh = group(sx, 0, 0.72); sh.rotation.x = -0.32; g.add(sh);
    sh.add(cyl(0.13, 0.15, 0.95, _pileMats.shell, 0, 0.5, 0, 14));
    sh.add(mesh(new THREE.ConeGeometry(0.13, 0.34, 14), _pileMats.band, 0, 1.14, 0));
    sh.add(cyl(0.16, 0.16, 0.1, MAT.darkMetal, 0, 0.06, 0, 14));
  }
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
  const lampLights = [];
  const rnd = mulberry32(20261222);
  // cracked river-ice texture (canvas, original)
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
    for (let i = 0; i < 46; i++) {
      let x = r2() * 512, y = r2() * 512, a = r2() * Math.PI * 2;
      c.strokeStyle = i % 4 === 0 ? 'rgba(38,74,96,.75)' : 'rgba(240,250,255,.85)';
      c.lineWidth = i % 4 === 0 ? 2.6 : 1.5;
      c.beginPath(); c.moveTo(x, y);
      for (let k = 0; k < 7; k++) { a += (r2() - 0.5) * 1.1; x += Math.cos(a) * (22 + r2() * 46); y += Math.sin(a) * (22 + r2() * 46); c.lineTo(x, y); }
      c.stroke();
    }
    for (let i = 0; i < 420; i++) {
      c.fillStyle = `rgba(245,252,255,${0.15 + r2() * 0.4})`;
      c.beginPath(); c.arc(r2() * 512, r2() * 512, 0.8 + r2() * 2.4, 0, 7); c.fill();
    }
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(18, 1.7);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  })();
  const M = {
    snowGround: snowMat(0xd6e4f0),
    apron: snowMat(0xbccfe2),
    packed: pbr('ground', { rx: 16, ry: 16, bump: 0.5, env: 0.2, color: 0xc3d4e4 }),
    plaza: pbr('concrete', { rx: 16, ry: 12, bump: 0.7, env: 0.2, color: 0xa9bccb }),
    mint: pbr('concrete', { rx: 9, ry: 2.6, bump: 0.55, env: 0.24, color: 0x87b3a2 }),
    ochre: pbr('concrete', { rx: 7, ry: 2.4, bump: 0.55, env: 0.24, color: 0xbea075 }),
    rose: pbr('concrete', { rx: 7, ry: 2.4, bump: 0.55, env: 0.24, color: 0xb38b7e }),
    stoneBlue: pbr('concrete', { rx: 7, ry: 2.4, bump: 0.6, env: 0.22, color: 0x8ea5b6 }),
    brick: pbr('brick', { rx: 6, ry: 2.2, bump: 1.0, color: 0xa39d98 }),
    conc: MAT.concrete,
    bunker: pbr('concrete', { rx: 3, ry: 1.4, bump: 0.9, env: 0.18, color: 0x878e94 }),
    steel: pbr('gunmetal', { rx: 12, ry: 1.6, metalness: 0.7, bump: 0.35, env: 0.7, color: 0x8ba2b2 }),
    steelDark: pbr('gunmetal', { rx: 2, ry: 2, metalness: 0.75, bump: 0.3, env: 0.7, color: 0x5a6a76 }),
    rust: MAT.rustMetal,
    wood: MAT.wood,
    woodDark: pbr('wood', { rx: 2, ry: 2, bump: 0.8, color: 0x695741 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x22384c, metalness: 0.35, roughness: 0.16,
      emissive: 0x183850, emissiveIntensity: 0.35, envMapIntensity: 0.9 }),
    glassWarm: new THREE.MeshStandardMaterial({ color: 0x5a2a1a, roughness: 0.3,
      emissive: 0xa83a10, emissiveIntensity: 0.75, envMapIntensity: 0.5 }),
    darkMetal: MAT.darkMetal,
    sandbag: MAT.sandbag,
    white: new THREE.MeshStandardMaterial({ color: 0xe6edeb, roughness: 0.72, envMapIntensity: 0.32 }),
    gold: MAT.gold,
    slate: new THREE.MeshStandardMaterial({ color: 0x34454f, roughness: 0.82, envMapIntensity: 0.3 }),
    tealRoof: new THREE.MeshStandardMaterial({ color: 0x2c675e, roughness: 0.55, metalness: 0.25, envMapIntensity: 0.55 }),
    snow: snowMat(),
    snowBlue: snowMat(0xb9d2e6),
    ice: wetIce({ map: iceTex, color: 0xd4e6f2, env: 0.42 }),
    iceDeep: wetIce({ color: 0x5c94ba, opacity: 0.95, roughness: 0.3, env: 0.45 }),
    crystal: wetIce({ opacity: 0.88, emissive: 0x2a7aa8, emissiveIntensity: 0.7, env: 0.85 }),
    redCloth: new THREE.MeshStandardMaterial({ color: 0x8a1810, roughness: 0.9, envMapIntensity: 0.16 }),
    redGlow: new THREE.MeshStandardMaterial({ color: 0xd83828, roughness: 0.35,
      emissive: 0xa81608, emissiveIntensity: 1.35, envMapIntensity: 0.4 }),
    blueGlow: new THREE.MeshStandardMaterial({ color: 0x9fe0f8, roughness: 0.3,
      emissive: 0x2a8ac8, emissiveIntensity: 1.25, envMapIntensity: 0.5 }),
    beamBlue: new THREE.MeshBasicMaterial({ color: 0x9fe0f8, transparent: true, opacity: 0.085,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x52463a, metalness: 0.65, roughness: 0.5, envMapIntensity: 0.7 }),
    statueStone: new THREE.MeshStandardMaterial({ color: 0x97a1a9, roughness: 0.85, envMapIntensity: 0.22 }),
    bark: pbr('wood', { rx: 1.5, ry: 3, bump: 1.1, color: 0x52453a }),
    needle: new THREE.MeshStandardMaterial({ color: 0x2a4034, roughness: 0.95, envMapIntensity: 0.14 }),
    rock: new THREE.MeshStandardMaterial({ color: 0x727c86, roughness: 0.95, envMapIntensity: 0.2 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x11181f, roughness: 1 }),
    glowRed: new THREE.MeshBasicMaterial({ color: 0xc03020, transparent: true, opacity: 0.12,
      blending: THREE.AdditiveBlending, depthWrite: false }),
    lineY: new THREE.MeshBasicMaterial({ color: 0xd8a83a, transparent: true, opacity: 0.4, depthWrite: false }),
    arenaRing: new THREE.MeshBasicMaterial({ color: 0xb02318, transparent: true, opacity: 0.5,
      side: THREE.DoubleSide, depthWrite: false }),
    far: new THREE.MeshStandardMaterial({ color: 0xb6c7d7, roughness: 0.95, envMapIntensity: 0.14 }),
    farDark: new THREE.MeshStandardMaterial({ color: 0x7c92a7, roughness: 0.95, envMapIntensity: 0.12 }),
  };
  const flat = m => { m.castShadow = false; return m; };
  const box = (parent, w, h, d, mat, x, y, z) => { const m = rbox(w, h, d, 0.05, mat, x, y, z); parent.add(m); return m; };

  function slogan(text, x, y, z, w, ry, style = 'banner') {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192;
    const c = cv.getContext('2d');
    const red = style === 'banner', sign = style === 'sign';
    c.fillStyle = red ? '#8a1810' : sign ? '#2c3c48' : '#e2ded0'; c.fillRect(0, 0, 1024, 192);
    let seed = text.length * 7919 + Math.round(x * 13 + z * 7);
    const r2 = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 320; i++) {
      c.fillStyle = `rgba(${sign ? '220,238,248' : red ? '48,13,8' : '140,170,195'},${0.05 + r2() * 0.2})`;
      c.fillRect(r2() * 1024, r2() * 192, 8 + r2() * 100, 3 + r2() * 26);
    }
    for (let i = 0; i < 26; i++) {
      c.fillStyle = `rgba(235,245,250,${0.1 + r2() * 0.25})`;
      c.fillRect(r2() * 1024, 0, 2 + r2() * 5, 40 + r2() * 110);
    }
    if (red || sign) { c.strokeStyle = sign ? 'rgba(216,168,58,.8)' : 'rgba(255,230,190,.75)';
      c.lineWidth = 5; c.strokeRect(12, 12, 1000, 168); }
    c.fillStyle = red ? '#f2e6cc' : sign ? '#f0d98a' : '#a01c12';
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
  // imperial double-headed eagle emblem (simplified, facing local +Z)
  function eagle(parent, x, y, z, R, ry = 0) {
    const g = group(x, y, z); g.rotation.y = ry; parent.add(g);
    const disc = cyl(R, R, R * 0.24, M.gold, 0, 0, 0, 16);
    disc.rotation.x = Math.PI / 2; g.add(disc);
    g.add(torus(R, R * 0.11, M.gold, 0, 0, R * 0.08));
    for (const s of [-1, 1]) {
      const wing = ell(sphere(R * 0.78, M.gold, R * 1.02 * s, R * 0.22, -R * 0.05, 10, 7), 1.25, 0.5, 0.28);
      wing.rotation.z = 0.5 * s; g.add(wing);
      g.add(sphere(R * 0.3, M.gold, R * 0.42 * s, R * 0.78, R * 0.1, 9, 7));
      const beak = mesh(new THREE.ConeGeometry(R * 0.13, R * 0.42, 8), M.gold,
        R * 0.72 * s, R * 0.74, R * 0.1);
      beak.rotation.z = -1.35 * s; g.add(beak);
      const tail = ell(sphere(R * 0.4, M.gold, R * 0.3 * s, -R * 0.85, 0, 8, 6), 0.55, 1.15, 0.3);
      tail.rotation.z = -0.35 * s; g.add(tail);
    }
    g.add(mesh(new THREE.ConeGeometry(R * 0.34, R * 0.55, 10), M.gold, 0, R * 1.08, R * 0.05));
    const core = sphere(R * 0.4, M.redGlow, 0, 0, R * 0.18, 10, 8);
    core.castShadow = false; g.add(core);
    return g;
  }
  function beam(fx, fy, fz, tx, ty, tz, r, mat) {
    const from = new THREE.Vector3(fx, fy, fz), to = new THREE.Vector3(tx, ty, tz);
    const len = from.distanceTo(to);
    const m = mesh(new THREE.ConeGeometry(r, len, 18, 1, true), mat);
    m.position.copy(from).add(to).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().sub(from).normalize());
    m.castShadow = false; m.receiveShadow = false; st.add(m); return m;
  }
  function icicles(parent, x0, x1, y, z, n) {
    for (let i = 0; i < n; i++) {
      const h = 0.35 + ((i * 37) % 5) * 0.13;
      const ic = mesh(new THREE.ConeGeometry(0.055, h, 7), M.crystal,
        x0 + (x1 - x0) * (n === 1 ? 0.5 : i / (n - 1)), y - h / 2, z);
      ic.rotation.x = Math.PI; ic.castShadow = false; parent.add(ic);
    }
  }

  // ================= snow plain + diagonal frozen river =================
  const ground = flat(mesh(new THREE.PlaneGeometry(176, 176), M.snowGround, 0, 0, 0));
  ground.rotation.x = -Math.PI / 2; st.add(ground);
  const apron = flat(mesh(new THREE.CircleGeometry(215, 48), M.apron, 0, -0.05, 0));
  apron.rotation.x = -Math.PI / 2; st.add(apron);
  // packed-snow aprons where fighting concentrates (no avenue strips)
  const court = flat(rbox(92, 0.05, 46, 0.02, M.plaza, 0, 0.012, -44)); st.add(court);   // palace courtyard
  const southYard = flat(mesh(new THREE.CircleGeometry(30, 44), M.packed, 0, 0.02, 46));
  southYard.rotation.x = -Math.PI / 2; st.add(southYard);
  const carpet = flat(rbox(5, 0.03, 44, 0.01, M.redCloth, 0, 0.04, -41)); st.add(carpet);
  for (const s of [-1, 1]) st.add(flat(rbox(0.4, 0.04, 44, 0.01, M.gold, 2.9 * s, 0.045, -41)));
  // boss arena disc in the courtyard
  const arena = flat(mesh(new THREE.CircleGeometry(16.5, 48), M.plaza, 0, 0.05, -38));
  arena.rotation.x = -Math.PI / 2; st.add(arena);
  const ar = flat(mesh(new THREE.RingGeometry(15.9, 16.5, 56), M.arenaRing, 0, 0.065, -38));
  ar.rotation.x = -Math.PI / 2; ar.receiveShadow = false; st.add(ar);
  const inlay = flat(mesh(new THREE.RingGeometry(4.6, 5.4, 44), M.gold, 0, 0.06, -38));
  inlay.rotation.x = -Math.PI / 2; inlay.receiveShadow = false; st.add(inlay);
  const sr = flat(mesh(new THREE.RingGeometry(1.7, 2.0, 40), M.lineY, 0, 0.05, 50));
  sr.rotation.x = -Math.PI / 2; sr.receiveShadow = false; st.add(sr);

  // frozen river: centre line z = 6 - 0.35x, width 15, walkable ice
  const RIVER_RY = Math.atan(0.35);
  const riverZ = x => 6 - 0.35 * x;
  {
    const river = flat(rbox(196, 0.09, 15, 0.02, M.ice, 0, 0.045, 6));
    river.rotation.y = RIVER_RY; st.add(river);
    const channel = flat(rbox(196, 0.04, 5.5, 0.01, M.iceDeep, 0, 0.075, 6));
    channel.rotation.y = RIVER_RY; channel.receiveShadow = false; st.add(channel);
    for (let i = 0; i < 30; i++) { // floes + snow patches on the ice
      const x = -84 + i * 5.8 + (rnd() - 0.5) * 3;
      if (Math.abs(x) < 8 || Math.abs(Math.abs(x) - 34) < 7) continue;
      const z = riverZ(x) + (rnd() - 0.5) * 10;
      if (i % 2) {
        const patch = flat(ell(sphere(1.5 + rnd() * 1.6, M.snow, x, 0.08, z, 13, 9), 1.4, 0.1, 0.9));
        patch.rotation.y = rnd() * 3; st.add(patch);
      } else {
        const floe = flat(cyl(1.0 + rnd(), 1.25 + rnd(), 0.24, M.snowBlue, x, 0.13, z, 8));
        floe.rotation.y = rnd() * 3; st.add(floe);
      }
    }
    // snow banks on both shores, gaps at the three bridges
    for (const sideSign of [-1, 1])
      for (let x = -86; x <= 86; x += 6.5) {
        if (Math.abs(x) < 10 || Math.abs(Math.abs(x) - 34) < 9) continue;
        const nx = Math.sin(RIVER_RY) * 8.6 * sideSign, nz = Math.cos(RIVER_RY) * 8.6 * sideSign;
        const drift = ell(sphere(2.5, M.snow, x + nx + (rnd() - 0.5) * 2, 0.1,
          riverZ(x) + nz + (rnd() - 0.5), 10, 7), 1.5, 0.34, 0.62);
        drift.rotation.y = RIVER_RY + (rnd() - 0.5) * 0.5; st.add(drift);
      }
    // arched stone bridges: centre + both flank corridors
    for (const bx of [0, -34, 34]) {
      const br = group(bx, 0, riverZ(bx)); br.rotation.y = RIVER_RY; st.add(br);
      box(br, 9.4, 0.45, 21, M.plaza, 0, 0.22, 0);
      const deckCarpet = flat(rbox(4.6, 0.06, 21, 0.02, M.redCloth, 0, 0.48, 0));
      br.add(deckCarpet);
      for (const s of [-1, 1]) {
        box(br, 0.55, 0.9, 21, M.white, 4.35 * s, 0.9, 0);
        box(br, 0.8, 0.24, 21.2, M.snow, 4.35 * s, 1.45, 0);
        for (const pz of [-9, 0, 9]) {
          br.add(cyl(0.36, 0.44, 1.9, M.white, 4.35 * s, 1.25, pz, 12));
          const globe = sphere(0.32, pz === 0 ? M.redGlow : M.blueGlow, 4.35 * s, 2.5, pz, 13, 10);
          globe.castShadow = false; br.add(globe);
          br.add(mesh(new THREE.ConeGeometry(0.5, 0.45, 12), M.slate, 4.35 * s, 2.95, pz));
        }
        // world-space rail collider (rotated offset, lane stays ~5 m wide)
        colliders.push({ x: bx + Math.cos(RIVER_RY) * 4.35 * s,
          z: riverZ(bx) - Math.sin(RIVER_RY) * 4.35 * s, hw: 1.5, hd: 10, h: 1.7 });
      }
      for (const s of [-1, 1]) for (const sd of [-1, 1]) { // abutments, clear of the deck lane
        box(br, 2.6, 1.2, 1.8, M.bunker, 5.9 * sd, 0.45, 10.6 * s);
        colliders.push({ x: bx + Math.cos(RIVER_RY) * 5.9 * sd + Math.sin(RIVER_RY) * 10.6 * s,
          z: riverZ(bx) - Math.sin(RIVER_RY) * 5.9 * sd + Math.cos(RIVER_RY) * 10.6 * s,
          hw: 1.1, hd: 1.1, h: 1.2 });
      }
      for (const sd of [-1, 1]) {
        eagle(br, 4.35 * sd, 1.15, 10.65, 0.5);
        eagle(br, 4.35 * sd, 1.15, -10.65, 0.5, Math.PI);
      }
    }
  }

  // ================= U-shaped Winter Palace =================
  const palace = group(0, 0, -72); st.add(palace);
  box(palace, 60, 15, 13, M.mint, 0, 7.5, 0);
  box(palace, 60.6, 1.1, 13.6, M.white, 0, 0.55, 0);
  for (const y of [5.1, 10.1, 14.9]) box(palace, 60.5, 0.55, 13.5, M.white, 0, y, 0);
  box(palace, 60.7, 0.4, 13.7, M.gold, 0, 15.45, 0);
  for (const s of [-1, 1]) {
    const slab = rbox(61, 0.22, 8.2, 0.09, M.slate, 0, 16.6, 3.2 * s);
    slab.rotation.x = 0.44 * s; palace.add(slab);
    const cap = rbox(61, 0.16, 4.8, 0.07, M.snow, 0, 17.3, 1.6 * s);
    cap.rotation.x = 0.44 * s; palace.add(cap);
  }
  box(palace, 61, 0.5, 2.0, M.snow, 0, 18.0, 0);
  for (const cx of [-22, -11, 11, 22]) {
    box(palace, 1.1, 2.4, 1.1, M.brick, cx, 18.5, -1.5);
    box(palace, 1.4, 0.3, 1.4, M.snow, cx, 19.8, -1.5);
    const puff = ell(sphere(1.1, M.snowBlue, cx + 1.7, 21.0, -1.9, 12, 9), 1.7, 0.62, 1);
    puff.castShadow = false; palace.add(puff);
  }
  // central portico + pediment
  box(palace, 18, 16.4, 3.2, M.mint, 0, 8.2, 7.4);
  box(palace, 18.6, 0.6, 3.8, M.white, 0, 16.2, 7.4);
  {
    const tri = new THREE.Shape();
    tri.moveTo(-9.8, 0); tri.lineTo(9.8, 0); tri.lineTo(0, 3.4); tri.closePath();
    palace.add(mesh(new THREE.ExtrudeGeometry(tri, { depth: 1.4, bevelEnabled: false }),
      M.white, 0, 16.5, 8.1));
    eagle(palace, 0, 17.7, 9.7, 1.0);
  }
  // three onion domes (centre tall, sides smaller)
  function onionDome(parent, x, y, z, s) {
    parent.add(cyl(4.6 * s, 5.0 * s, 3.4 * s, M.white, x, y + 1.7 * s, z, 20));
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2;
      const win = flat(rbox(0.8 * s, 2.1 * s, 0.14, 0.35, i % 3 ? M.glass : M.glassWarm,
        x + Math.sin(a) * 4.72 * s, y + 1.7 * s, z + Math.cos(a) * 4.72 * s));
      win.rotation.y = a; parent.add(win);
    }
    parent.add(lathe([[4.8, 0], [4.5, 1.0], [3.3, 2.9], [1.9, 4.8], [1.05, 6.6],
      [0.6, 8.2], [0.2, 9.8], [0.02, 10.6]].map(([r, yy]) => [r * s, yy * s]),
      M.tealRoof, x, y + 3.4 * s, z, 24));
    const ring = torus(4.72 * s, 0.22 * s, M.gold, x, y + 3.55 * s, z);
    ring.rotation.x = Math.PI / 2; parent.add(ring);
    const ball = sphere(0.42 * s, M.redGlow, x, y + 14.4 * s, z, 13, 10);
    ball.castShadow = false; parent.add(ball);
    eagle(parent, x, y + 15.6 * s, z, 0.62 * s);
  }
  onionDome(palace, 0, 17.6, -1, 1.18);
  onionDome(palace, -21, 16.4, -1, 0.72);
  onionDome(palace, 21, 16.4, -1, 0.72);
  // facade colonnade + windows + banners
  for (let i = 0; i <= 12; i++) {
    const x = -28.8 + i * 4.8, central = Math.abs(x) <= 7.2;
    const h = central ? 14.6 : 13.4, z = central ? 9.6 : 7.3;
    palace.add(cyl(0.5, 0.58, h, M.white, x, h / 2 + 0.7, z, 12));
    box(palace, 1.45, 0.7, 1.45, M.white, x, 0.35, z);
    box(palace, 1.4, 0.6, 1.4, M.gold, x, h + 0.95, z);
    palace.add(ell(sphere(0.7, M.snow, x, h + 1.3, z, 12, 9), 1.15, 0.4, 1.15));
  }
  for (let i = 0; i < 12; i++) {
    const x = -26.4 + i * 4.8;
    if (Math.abs(x) < 4) continue;
    for (const wy of [3.1, 8.2, 12.6]) {
      const lit = (i + Math.round(wy)) % 4 === 0;
      palace.add(flat(rbox(1.65, wy > 11 ? 2.2 : 3.0, 0.15, 0.6,
        lit ? M.glassWarm : M.glass, x, wy, Math.abs(x) <= 9 ? 9.05 : 6.56)));
      palace.add(torus(0.88, 0.14, M.white, x, wy + (wy > 11 ? 1.05 : 1.45),
        Math.abs(x) <= 9 ? 9.08 : 6.59, Math.PI));
    }
    if (i % 2 === 0 && Math.abs(x) > 9) {
      const banner = box(palace, 1.85, 9.0, 0.12, M.redCloth, x, 8.6, 6.85);
      banner.castShadow = false;
      eagle(palace, x, 11.9, 7.05, 0.52);
      box(palace, 1.95, 0.35, 0.16, M.gold, x, 4.1, 6.88);
    }
  }
  icicles(palace, -29, 29, 14.6, 6.9, 25);
  // grand door + steps + braziers
  palace.add(flat(mesh(new THREE.PlaneGeometry(6.2, 7.6), M.dark, 0, 3.8, 9.06)));
  palace.add(torus(3.2, 0.42, M.white, 0, 7.55, 9.12, Math.PI));
  const doorGlow = flat(mesh(new THREE.PlaneGeometry(5.4, 7.0), M.glowRed, 0, 3.6, 9.14));
  doorGlow.receiveShadow = false; palace.add(doorGlow);
  for (const s of [-1, 1]) {
    const leaf = box(palace, 2.5, 6.8, 0.22, M.gold, 3.0 * s, 3.4, 9.4);
    leaf.rotation.y = -0.55 * s;
    box(palace, 0.6, 7.6, 0.6, M.white, 3.5 * s, 3.8, 9.15);
  }
  for (let i = 0; i < 5; i++)
    box(palace, 24 - i * 1.2, 0.42, 1.6, i % 2 ? M.white : M.plaza, 0, 0.21 + i * 0.42, 12.6 - i * 1.45);
  colliders.push({ x: 0, z: -60.6, hw: 12, hd: 3.4, h: 2.2 });
  for (const s of [-1, 1]) for (const [bx, bz, mat] of [[13.5, 11.8, M.redGlow], [10.5, 9.6, M.blueGlow]]) {
    palace.add(cyl(0.36, 0.55, 1.45, M.darkMetal, bx * s, 0.72, bz, 12));
    const flame = ell(sphere(0.46, mat, bx * s, 1.85, bz, 13, 10), 1, 1.4, 1);
    flame.castShadow = false; palace.add(flame);
    colliders.push({ x: bx * s, z: -72 + bz, r: 0.85, h: 2.2 });
  }
  colliders.push({ x: 0, z: -72, hw: 30.6, hd: 7.2, h: 20 });
  colliders.push({ x: 0, z: -64.4, hw: 9.6, hd: 2.2, h: 17 });
  slogan('冰封帝国', 0, 14.0, -62.4, 15, 0, 'sign');
  slogan('沙皇万岁', -19, 14.0, -65.3, 15, 0, 'banner');
  slogan('帝国永不落', 19, 14.0, -65.3, 15, 0, 'banner');
  // projecting side wings forming the courtyard (U plan)
  function palaceWing(s) {
    const w = group(50 * s, 0, -52); st.add(w);
    box(w, 13, 11, 30, M.mint, 0, 5.5, 0);
    box(w, 13.6, 1.0, 30.6, M.white, 0, 0.5, 0);
    box(w, 13.6, 0.55, 30.6, M.white, 0, 10.9, 0);
    box(w, 13.7, 0.38, 30.7, M.gold, 0, 11.5, 0);
    for (const sd of [-1, 1]) {
      const slab = rbox(8.4, 0.22, 31, 0.09, M.slate, 3.1 * sd, 12.7, 0);
      slab.rotation.z = -0.44 * sd; w.add(slab);
      const cap = rbox(4.9, 0.16, 31, 0.07, M.snow, 1.5 * sd, 13.4, 0);
      cap.rotation.z = -0.44 * sd; w.add(cap);
    }
    box(w, 2.0, 0.5, 31, M.snow, 0, 14.05, 0);
    // courtyard facade (inner face): pilasters, windows, banners
    for (let i = 0; i < 6; i++) {
      const z = -12.5 + i * 5;
      w.add(cyl(0.4, 0.48, 9.2, M.white, -6.85 * s, 5.3, z, 11));
      box(w, 1.1, 0.55, 1.1, M.gold, -6.85 * s, 10.2, z);
      for (const wy of [3.6, 7.6]) {
        const lit = (i + Math.round(wy)) % 4 === 0;
        const win = flat(rbox(0.15, 2.7, 1.55, 0.55, lit ? M.glassWarm : M.glass, -6.56 * s, wy, z + 2.5));
        w.add(win);
      }
      if (i % 2 === 0) {
        const banner = box(w, 0.12, 7.2, 1.8, M.redCloth, -6.75 * s, 6.2, z + 2.5);
        banner.castShadow = false;
        eagle(w, -6.95 * s, 8.9, z + 2.5, 0.5, -Math.PI / 2 * s);
      }
    }
    icicles(w, -6.9 * s, -6.9 * s, 10.6, 0, 1);
    // south turret with onion roof + beacon (courtyard corner)
    w.add(cyl(3.2, 3.6, 14, M.mint, 0, 7, 16.2, 18));
    w.add(cyl(3.65, 3.65, 0.55, M.white, 0, 14.2, 16.2, 18));
    w.add(lathe([[3.6, 0], [3.0, 1.1], [1.85, 2.9], [0.9, 4.6], [0.35, 6.0], [0.02, 6.9]],
      M.tealRoof, 0, 14.45, 16.2, 20));
    const beacon = sphere(0.34, M.redGlow, 0, 21.7, 16.2, 12, 9);
    beacon.castShadow = false; w.add(beacon);
    for (const wy of [4.5, 9, 12.5])
      w.add(flat(rbox(1.0, 2.4, 0.15, 0.45, M.glass, 0, wy, 19.65)));
    eagle(w, 0, 11.2, 19.8, 0.68);
    colliders.push({ x: 50 * s, z: -52, hw: 7.0, hd: 15.6, h: 14 });
    colliders.push({ x: 50 * s, z: -35.8, r: 3.9, h: 22 });
    slogan(s < 0 ? '冬宫西翼' : '冬宫东翼', 42.9 * s, 8.6, -52, 13, -Math.PI / 2 * s, 'sign');
  }
  palaceWing(-1); palaceWing(1);

  // ---- giant tsar statue on the courtyard axis (behind boss) ----
  {
    const g = group(0, 0, -51.5); st.add(g);
    box(g, 9.5, 1.1, 9.5, M.plaza, 0, 0.55, 0);
    box(g, 7.4, 1.1, 7.4, M.statueStone, 0, 1.65, 0);
    box(g, 5.2, 2.6, 5.2, M.plaza, 0, 3.5, 0);
    box(g, 5.7, 0.45, 5.7, M.gold, 0, 4.95, 0);
    eagle(g, 0, 3.6, 2.75, 0.95);
    for (const s of [-1, 1]) { // guardian beasts
      const beast = group(3.6 * s, 1.1, 3.6); beast.rotation.y = -0.3 * s; g.add(beast);
      beast.add(ell(sphere(0.72, M.statueStone, 0, 0.85, -0.2, 15, 11), 0.9, 0.95, 1.35));
      beast.add(sphere(0.52, M.statueStone, 0, 1.55, 0.72, 14, 11));
      beast.add(ell(sphere(0.62, M.bronze, 0, 1.5, 0.45, 13, 10), 1.05, 1.05, 0.7));
      for (const sd of [-1, 1]) {
        beast.add(capsule(0.17, 0.6, M.statueStone, 0.34 * sd, 0.45, 0.55));
        beast.add(sphere(0.09, M.redGlow, 0.2 * sd, 1.66, 1.18, 9, 7));
      }
      beast.add(ell(sphere(0.5, M.snow, 0, 1.32, -0.25, 12, 9), 1, 0.42, 1.3));
    }
    const fig = group(0, 5.15, 0); g.add(fig);
    fig.add(lathe([[2.15, 0], [1.95, 1.4], [1.45, 3.6], [1.25, 5.2], [1.35, 6.4]], M.bronze, 0, 0, 0, 22));
    fig.add(ell(sphere(1.42, M.bronze, 0, 6.9, 0, 20, 15), 1.02, 1.18, 0.86));
    const cape = rbox(3.1, 7.6, 0.5, 0.18, M.redCloth, 0, 4.4, -1.55);
    cape.rotation.x = 0.1; fig.add(cape);
    const belt = torus(1.28, 0.2, M.gold, 0, 5.6, 0);
    belt.rotation.x = Math.PI / 2; fig.add(belt);
    for (let i = 0; i < 5; i++) {
      const medal = cyl(0.19, 0.19, 0.1, i % 2 ? M.gold : M.redGlow, -0.72 + i * 0.36, 7.55, 1.18, 12);
      medal.rotation.x = Math.PI / 2 - 0.25; medal.castShadow = false; fig.add(medal);
    }
    const sash = rbox(0.62, 3.4, 0.16, 0.06, M.redCloth, 0.15, 6.9, 1.24);
    sash.rotation.z = 0.62; sash.castShadow = false; fig.add(sash);
    eagle(fig, 0, 8.15, 1.32, 0.5);
    const armR = capsule(0.42, 2.3, M.bronze, 2.15, 8.6, 0.15);
    armR.rotation.z = -0.85; fig.add(armR);
    fig.add(sphere(0.46, M.bronze, 3.35, 10.05, 0.15, 13, 10));
    const blade = rbox(0.16, 4.6, 0.05, 0.02, MAT.blade, 3.75, 12.6, 0.15);
    blade.rotation.z = -0.18; fig.add(blade);
    const tip = mesh(new THREE.ConeGeometry(0.13, 0.8, 8), MAT.blade, 4.17, 15.25, 0.15);
    tip.rotation.z = -0.18; tip.scale.z = 0.35; fig.add(tip);
    box(fig, 1.15, 0.18, 0.18, M.gold, 3.42, 10.5, 0.15);
    const armL = capsule(0.42, 2.1, M.bronze, -2.0, 7.3, 0.5);
    armL.rotation.set(-0.55, 0, 0.75); fig.add(armL);
    fig.add(sphere(0.52, M.gold, -2.95, 6.55, 1.35, 15, 12));
    fig.add(mesh(new THREE.ConeGeometry(0.2, 0.62, 10), M.gold, -2.95, 7.35, 1.35));
    fig.add(cyl(0.07, 0.07, 3.6, M.gold, -3.35, 6.2, 0.9, 10));
    fig.add(sphere(0.24, M.redGlow, -3.35, 8.25, 0.9, 12, 9));
    fig.add(sphere(0.98, M.bronze, 0, 9.35, 0.08, 20, 15));
    const beard = mesh(new THREE.ConeGeometry(0.72, 2.3, 14), M.statueStone, 0, 7.95, 0.62);
    beard.rotation.x = Math.PI - 0.22; beard.scale.z = 0.62; fig.add(beard);
    for (const s of [-1, 1]) {
      const eye = sphere(0.13, M.redGlow, 0.36 * s, 9.55, 0.94, 10, 8);
      eye.castShadow = false; fig.add(eye);
      const brow = rbox(0.52, 0.16, 0.16, 0.06, M.statueStone, 0.38 * s, 9.86, 0.92);
      brow.rotation.z = -0.3 * s; fig.add(brow);
    }
    fig.add(ell(sphere(0.34, M.bronze, 0, 9.22, 1.0, 12, 9), 0.8, 1.15, 0.8));
    fig.add(cyl(0.78, 0.88, 0.62, M.gold, 0, 10.42, 0, 18));
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      const spike = mesh(new THREE.ConeGeometry(0.15, i % 2 ? 0.6 : 0.92, 8), M.gold,
        Math.sin(a) * 0.78, 11.15, Math.cos(a) * 0.78);
      spike.rotation.set(Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2); fig.add(spike);
    }
    fig.add(sphere(0.3, M.redGlow, 0, 11.0, 0.82, 12, 9));
    fig.add(ell(sphere(1.0, M.snow, -0.9, 8.55, -0.2, 13, 9), 1.25, 0.4, 1));
    colliders.push({ x: 0, z: -51.5, r: 4.4, h: 22 });
  }

  // ================= classical city blocks (asymmetric crescents) =================
  function cityBlock(x, z, w, d, h, ry, mat) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    box(b, w, h, d, mat, 0, h / 2, 0);
    box(b, w + 0.4, 1.0, d + 0.4, M.white, 0, 0.5, 0);
    box(b, w + 0.5, 0.5, d + 0.5, M.white, 0, h - 0.1, 0);
    box(b, w + 0.55, 0.32, d + 0.55, M.gold, 0, h + 0.32, 0);
    for (const s of [-1, 1]) {
      const slab = rbox(w + 0.9, 0.2, d / 2 + 1.1, 0.08, M.slate, 0, h + d * 0.13, (d / 4) * s);
      slab.rotation.x = 0.44 * s; b.add(slab);
      const cap = rbox(w + 0.9, 0.15, d / 3.4, 0.06, M.snow, 0, h + d * 0.21, (d / 6.5) * s);
      cap.rotation.x = 0.44 * s; b.add(cap);
    }
    const ridge = cyl(0.22, 0.22, w + 0.9, M.snow, 0, h + d * 0.27, 0, 12);
    ridge.rotation.z = Math.PI / 2; b.add(ridge);
    box(b, 0.85, 1.9, 0.85, M.brick, w * 0.3, h + d * 0.22 + 0.6, 0);
    box(b, 1.05, 0.24, 1.05, M.snow, w * 0.3, h + d * 0.22 + 1.6, 0);
    const nWin = Math.max(3, Math.floor(w / 4.4));
    for (let i = 0; i < nWin; i++) {
      const wx = -w / 2 + (i + 0.5) * (w / nWin);
      b.add(cyl(0.3, 0.34, h - 1.6, M.white, wx - w / nWin / 2, h / 2 + 0.3, d / 2 + 0.18, 9));
      for (const wy of [h * 0.34, h * 0.68]) {
        const lit = (i * 3 + Math.round(wy)) % 5 === 0;
        b.add(flat(rbox(1.35, 2.3, 0.14, 0.5, lit ? M.glassWarm : M.glass, wx, wy, d / 2 + 0.06)));
        b.add(torus(0.72, 0.11, M.white, wx, wy + 1.12, d / 2 + 0.09, Math.PI));
        box(b, 1.6, 0.18, 0.34, M.snow, wx, wy - 1.28, d / 2 + 0.14);
      }
    }
    box(b, 2.0, 3.4, 0.18, M.woodDark, w * 0.28, 1.7, d / 2 + 0.07);
    b.add(torus(1.05, 0.16, M.white, w * 0.28, 3.35, d / 2 + 0.1, Math.PI));
    const banner = box(b, 1.7, h * 0.6, 0.11, M.redCloth, -w * 0.36, h * 0.58, d / 2 + 0.16);
    banner.castShadow = false;
    eagle(b, -w * 0.36, h * 0.8, d / 2 + 0.3, 0.46);
    icicles(b, -w / 2 + 1, w / 2 - 1, h - 0.35, d / 2 + 0.3, Math.floor(w / 2.2));
    b.add(ell(sphere(w * 0.34, M.snow, 0, 0.05, d / 2 + 1.1, 11, 7), 1.5, 0.3, 0.55));
    const side = Math.abs(Math.sin(ry)) > 0.5;
    const grow = Math.abs(Math.sin(ry % (Math.PI / 2))) * 2.0;
    colliders.push({ x, z, hw: (side ? d : w) / 2 + 0.3 + grow, hd: (side ? w : d) / 2 + 0.3 + grow, h: h + 3 });
    return b;
  }
  // west: one block south of the river, one on the north bank, one far NW
  cityBlock(-56, 54, 24, 15, 10, Math.PI / 2 + 0.1, M.ochre);
  cityBlock(-60, 2, 26, 15, 11, Math.PI / 2 - 0.08, M.rose);
  cityBlock(-68, -30, 20, 12, 9, Math.PI / 2 + 0.14, M.stoneBlue);
  // east: crescent south of the river (river runs further south here)
  cityBlock(56, 46, 25, 15, 10.5, -Math.PI / 2 - 0.09, M.mint);
  cityBlock(60, 18, 23, 14, 9, -Math.PI / 2 + 0.12, M.ochre);
  cityBlock(63, -14, 21, 14, 10, -Math.PI / 2 - 0.06, M.rose);
  // south street behind spawn
  cityBlock(-40, 74, 20, 12, 8.5, Math.PI + 0.07, M.rose);
  cityBlock(40, 75, 19, 12, 9, Math.PI - 0.08, M.mint);
  slogan('北境人民万岁', -48.2, 7.4, 54, 17, Math.PI / 2, 'banner');
  slogan('打倒沙皇', 48.2, 7.6, 46, 17, -Math.PI / 2, 'wall');
  slogan('革命风暴席卷北境', -52.2, 8.2, 2, 19, Math.PI / 2, 'wall');
  slogan('为帝国而战', 52.7, 6.6, 18, 16, -Math.PI / 2, 'banner');
  slogan('星星之火可以燎原', -40, 6.2, 67.7, 16, Math.PI, 'wall');
  slogan('严防死守', 40, 6.4, 68.7, 14, Math.PI, 'banner');

  // ================= fortress districts =================
  function bunker(x, z, ry) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    box(b, 7.5, 3.4, 6, M.bunker, 0, 1.7, 0);
    box(b, 8.1, 0.7, 6.6, M.bunker, 0, 3.65, 0);
    b.add(ell(sphere(3.4, M.snow, 0, 3.95, 0, 15, 10), 1.25, 0.3, 1));
    b.add(flat(rbox(5.2, 0.75, 0.18, 0.3, M.dark, 0, 2.35, 3.04)));
    const slitGlow = flat(rbox(4.6, 0.3, 0.1, 0.12, M.redGlow, 0, 2.35, 3.12));
    slitGlow.receiveShadow = false; b.add(slitGlow);
    box(b, 1.5, 2.5, 0.18, M.steelDark, -2.4, 1.25, 3.05);
    for (const s of [-1, 1]) {
      b.add(cyl(0.09, 0.09, 3.2, M.steelDark, 2.9 * s, 5.2, -1.6, 8));
      b.add(ell(sphere(2.2, M.snow, 3.4 * s, 0.05, 2.6, 13, 9), 1.2, 0.36, 0.8));
    }
    const lampMesh = cyl(0.55, 0.68, 0.8, M.steelDark, 2.2, 4.6, 1.8, 14);
    lampMesh.rotation.x = Math.PI / 2 - 0.5; b.add(lampMesh);
    const lens = sphere(0.44, M.blueGlow, 2.2, 4.85, 2.25, 13, 10);
    lens.castShadow = false; b.add(lens);
    const dir = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
    const lx = x + dir.x * 2.25 + Math.cos(ry) * 2.2, lz = z + dir.z * 2.25 - Math.sin(ry) * 2.2;
    beam(lx, 4.85, lz, lx + dir.x * 24, 0.4, lz + dir.z * 24, 4.0, M.beamBlue);
    const banner = box(b, 1.5, 3.4, 0.1, M.redCloth, -3.1, 2.0, 3.12);
    banner.castShadow = false;
    eagle(b, -3.1, 3.1, 3.28, 0.4);
    icicles(b, -3.4, 3.4, 3.35, 3.25, 9);
    const side = Math.abs(Math.sin(ry)) > 0.5;
    colliders.push({ x, z, hw: (side ? 6 : 7.5) / 2 + 0.3, hd: (side ? 7.5 : 6) / 2 + 0.3, h: 4.6 });
  }
  bunker(-46, 30, Math.PI / 2); bunker(46, 62, -Math.PI / 2);
  bunker(-46, -16, Math.PI / 2); bunker(45, -24, -Math.PI / 2);
  slogan('钢铁要塞', -42.2, 4.9, 30, 9, Math.PI / 2, 'sign');
  slogan('严防死守', 41.2, 4.9, -24, 9, -Math.PI / 2, 'banner');

  function watchTower(x, z, h, ry) {
    const t = group(x, 0, z); t.rotation.y = ry; st.add(t);
    for (const [px, pz] of [[-2.1, -2.1], [2.1, -2.1], [-2.1, 2.1], [2.1, 2.1]]) {
      const leg = cyl(0.15, 0.2, h, M.steelDark, px * 0.8, h / 2, pz * 0.8, 9);
      leg.rotation.set(pz * 0.03, 0, -px * 0.03); t.add(leg);
    }
    for (const fy of [0.33, 0.66]) for (const s of [-1, 1]) {
      const brace = rbox(4.6, 0.16, 0.16, 0.05, M.steelDark, 0, h * fy, 1.85 * s);
      brace.rotation.z = 0.5 * s; t.add(brace);
    }
    box(t, 5.4, 0.4, 5.4, M.steelDark, 0, h + 0.2, 0);
    box(t, 4.6, 3.0, 4.6, M.woodDark, 0, h + 1.9, 0);
    t.add(flat(rbox(3.6, 1.1, 0.14, 0.4, M.glass, 0, h + 2.5, 2.34)));
    const cap = mesh(new THREE.ConeGeometry(4.3, 2.2, 4), M.slate, 0, h + 4.5, 0);
    cap.rotation.y = Math.PI / 4; t.add(cap);
    const capSnow = mesh(new THREE.ConeGeometry(3.1, 1.5, 4), M.snow, 0, h + 4.95, 0);
    capSnow.rotation.y = Math.PI / 4; t.add(capSnow);
    const banner = box(t, 1.3, 3.6, 0.1, M.redCloth, 1.7, h + 0.6, 2.36);
    banner.castShadow = false;
    eagle(t, 1.7, h + 1.8, 2.5, 0.36);
    const drum = cyl(0.62, 0.72, 0.9, M.steelDark, -1.5, h + 0.95, 2.5, 14);
    drum.rotation.x = Math.PI / 2 - 0.42; t.add(drum);
    const lens = sphere(0.5, M.blueGlow, -1.5, h + 1.25, 2.95, 13, 10);
    lens.castShadow = false; t.add(lens);
    const dir = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
    const lx = x + dir.x * 2.95 - Math.cos(ry) * 1.5, lz = z + dir.z * 2.95 + Math.sin(ry) * 1.5;
    beam(lx, h + 1.25, lz, lx + dir.x * 32, 0.3, lz + dir.z * 32, 5.2, M.beamBlue);
    colliders.push({ x, z, r: 3.0, h: h + 6 });
  }
  watchTower(-44, 66, 10, Math.PI / 2); watchTower(44, 30, 11, -Math.PI / 2);
  watchTower(-70, -44, 11, Math.PI / 2); watchTower(70, -52, 10, -Math.PI / 2);
  watchTower(-76, -72, 12, Math.PI / 4); watchTower(76, -72, 12, -Math.PI / 4);
  watchTower(-76, 72, 11, Math.PI * 0.75); watchTower(76, 72, 11, -Math.PI * 0.75);

  // ================= riveted steel city wall + bastions + south gate =================
  function steelWall(x, z, len, ry) {
    const w = group(x, 0, z); w.rotation.y = ry; st.add(w);
    box(w, len, 5.8, 1.1, M.steel, 0, 2.9, 0);
    box(w, len, 0.5, 1.8, M.steelDark, 0, 6.05, 0);
    box(w, len, 0.34, 1.6, M.snow, 0, 6.45, 0);
    box(w, len, 0.42, 1.32, M.redCloth, 0, 4.85, 0);
    const n = Math.floor(len / 14);
    for (let i = 0; i <= n; i++) {
      const px = -len / 2 + i * (len / n);
      if (Math.abs(px) < 9 && z > 80) continue;              // south gate gap
      box(w, 1.6, 6.9, 1.7, M.steelDark, px, 3.45, 0);
      const cap = mesh(new THREE.ConeGeometry(1.45, 1.3, 4), M.slate, px, 7.55, 0);
      cap.rotation.y = Math.PI / 4; w.add(cap);
      const bulb = sphere(0.2, i % 2 ? M.redGlow : M.blueGlow, px, 5.7, 1.0, 11, 8);
      bulb.castShadow = false; w.add(bulb);
      if (i < n) for (let k = 1; k <= 3; k++)               // panel ribs + rivet rows
        box(w, 0.34, 5.8, 0.3, M.steelDark, px + (len / n) * k / 4, 2.9, 0.66);
      if (i % 3 === 1) {                                     // bastion turret
        w.add(cyl(2.3, 2.7, 8.6, M.steel, px, 4.3, 0.6, 16));
        w.add(cyl(2.75, 2.75, 0.55, M.steelDark, px, 8.85, 0.6, 16));
        w.add(lathe([[2.6, 0], [2.0, 0.9], [1.15, 2.2], [0.5, 3.6], [0.02, 4.4]],
          M.tealRoof, px, 9.1, 0.6, 18));
        const beacon = sphere(0.27, i % 2 ? M.blueGlow : M.redGlow, px, 13.8, 0.6, 11, 8);
        beacon.castShadow = false; w.add(beacon);
        w.add(flat(rbox(0.95, 2.3, 0.15, 0.45, M.glass, px, 6.2, 3.05)));
        eagle(w, px, 4.2, 3.35, 0.6);
      }
    }
    const side = Math.abs(Math.sin(ry)) > 0.5;
    colliders.push({ x, z, hw: side ? 1.7 : len / 2, hd: side ? len / 2 : 1.7, h: 9 });
  }
  steelWall(0, -85.5, 174, 0);
  steelWall(-85.5, 0, 174, Math.PI / 2);
  steelWall(85.5, 0, 174, Math.PI / 2);
  steelWall(0, 85.5, 174, Math.PI);
  for (const s of [-1, 1]) { // south gate towers + steel doors
    st.add(cyl(2.7, 3.1, 11.5, M.steel, 8.5 * s, 5.75, 85.5, 18));
    st.add(cyl(3.2, 3.2, 0.6, M.steelDark, 8.5 * s, 11.8, 85.5, 18));
    st.add(lathe([[3.1, 0], [2.5, 1.0], [1.45, 2.7], [0.6, 4.4], [0.02, 5.4]],
      M.tealRoof, 8.5 * s, 12.1, 85.5, 20));
    const beacon = sphere(0.32, s < 0 ? M.redGlow : M.blueGlow, 8.5 * s, 17.9, 85.5, 12, 9);
    beacon.castShadow = false; st.add(beacon);
    st.add(flat(rbox(1.1, 2.6, 0.15, 0.5, M.glass, 8.5 * s, 7.8, 82.55)));
    box(st, 5.6, 6.6, 0.42, M.steelDark, 2.9 * s, 3.3, 85.5);
    box(st, 5.6, 0.55, 0.5, M.redCloth, 2.9 * s, 5.3, 85.5);
    eagle(st, 2.9 * s, 3.6, 85.15, 0.85, Math.PI);
    const banner = box(st, 1.6, 6.6, 0.12, M.redCloth, 8.5 * s, 6.4, 82.3);
    banner.castShadow = false;
    colliders.push({ x: 8.5 * s, z: 85.5, r: 3.4, h: 18 });
    colliders.push({ x: 2.9 * s, z: 85.5, hw: 3.0, hd: 0.6, h: 6.8 });
  }
  st.add(torus(8.5, 0.48, M.steelDark, 0, 8.2, 85.5, Math.PI));
  eagle(st, 0, 12.0, 85.0, 1.25, Math.PI);
  slogan('钢铁城墙', 0, 10.2, 84.9, 15, Math.PI, 'sign');
  slogan('帝国永不落', -44, 3.5, -84.4, 26, 0, 'banner');
  slogan('打倒沙皇', 44, 3.5, -84.4, 26, 0, 'wall');
  slogan('北境人民万岁', -84.4, 3.5, -24, 26, Math.PI / 2, 'wall');
  slogan('沙皇万岁', 84.4, 3.5, 20, 26, -Math.PI / 2, 'banner');

  // distant backdrop: snow peaks + onion-domed cathedrals
  function peak(x, z, r, h) {
    const m = mesh(new THREE.ConeGeometry(r, h, 9), M.far, x, h / 2 - 2, z);
    m.rotation.y = rnd() * 3; st.add(m);
    const top = mesh(new THREE.ConeGeometry(r * 0.45, h * 0.42, 9), M.snow, x, h * 0.79 - 2, z);
    top.rotation.y = m.rotation.y; st.add(top);
  }
  peak(-84, -142, 54, 54); peak(8, -158, 66, 64); peak(96, -134, 50, 48);
  peak(-144, -48, 52, 50); peak(-138, 60, 48, 42);
  peak(144, -36, 54, 52); peak(138, 68, 48, 44);
  peak(-76, 144, 52, 46); peak(82, 146, 56, 50);
  function farCathedral(x, z, s, ry) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    box(b, 16 * s, 13 * s, 13 * s, M.far, 0, 6.5 * s, 0);
    for (const [dx, dz, hs] of [[0, 0, 1.5], [-6.5, -4, 1], [6.5, -4, 1], [-6.5, 4.5, 0.85], [6.5, 4.5, 0.85]]) {
      b.add(cyl(2.1 * s * hs, 2.4 * s * hs, 7 * s * hs, M.far, dx * s, (13 + 3.5 * hs) * s, dz * s, 14));
      b.add(lathe([[2.5, 0], [2.1, 1.2], [1.2, 3.2], [0.5, 5.0], [0.02, 6.2]]
        .map(([r, y]) => [r * s * hs, y * s * hs]), M.farDark, dx * s, (13 + 7 * hs) * s, dz * s, 16));
    }
  }
  farCathedral(-120, -86, 1.15, 0.4); farCathedral(116, -92, 1.3, -0.3);
  farCathedral(-124, 38, 1.0, 1.2); farCathedral(122, 54, 1.1, -1.1);
  farCathedral(-48, -130, 1.2, 0.1); farCathedral(60, 128, 1.05, 3.0);

  // dead pines in forest clusters (NW / SE / behind wings)
  function deadPine(x, z, s, ry, collide = true) {
    const t = group(x, 0, z); t.rotation.y = ry; st.add(t);
    t.add(cyl(0.16 * s, 0.42 * s, 5.6 * s, M.bark, 0, 2.8 * s, 0, 10));
    t.add(ell(sphere(0.9 * s, M.snow, 0, 0.16, 0, 12, 9), 1.35, 0.38, 1.35));
    for (let i = 0; i < 7; i++) {
      const fy = (2.6 + i * 0.52) * s, a = i * 2.4 + 0.5, len = (2.5 - i * 0.26) * s;
      const br = cyl(0.035 * s, 0.1 * s, len, M.bark,
        Math.cos(a) * len * 0.36, fy, Math.sin(a) * len * 0.36, 7);
      br.rotation.set(Math.sin(a) * 1.05, 0, -Math.cos(a) * 1.05); t.add(br);
      if (i % 2 === 0) {
        t.add(ell(sphere(0.85 * s, M.needle,
          Math.cos(a) * len * 0.72, fy + 0.35 * s, Math.sin(a) * len * 0.72, 9, 6), 1.25, 0.42, 1.25));
        t.add(ell(sphere(0.62 * s, M.snow,
          Math.cos(a) * len * 0.72, fy + 0.62 * s, Math.sin(a) * len * 0.72, 9, 6), 1.2, 0.3, 1.2));
      }
    }
    t.add(mesh(new THREE.ConeGeometry(0.5 * s, 1.6 * s, 9), M.needle, 0, 6.2 * s, 0));
    t.add(ell(sphere(0.34 * s, M.snow, 0, 6.75 * s, 0, 10, 8), 1, 0.5, 1));
    if (collide) colliders.push({ x, z, r: 0.75 * s, h: 7 * s });
  }
  [[-16, 40, 1.1], [17, 34, 1.0], [-20, 24, 1.2], [21, 22, 1.05],
   [-18, -12, 1.0], [19, -16, 1.15], [-13, 60, 1.0], [14, 62, 1.05],
   [-70, -52, 1.35], [-73, -40, 1.25], [-68, 34, 1.3], [-72, 46, 1.2],
   [70, 58, 1.3], [73, 34, 1.25], [69, -38, 1.3], [72, -58, 1.2],
   [-26, 66, 1.15], [27, 68, 1.1], [-24, -34, 1.1], [25, -36, 1.05],
   [-44, 48, 1.25], [44, 8, 1.2],
  ].forEach(([x, z, s]) => deadPine(x, z, s, rnd() * 3));
  for (let i = 0; i < 34; i++) { // forest ring beyond the wall
    const a = i / 34 * Math.PI * 2 + rnd() * 0.16, d = 106 + rnd() * 30;
    deadPine(Math.cos(a) * d, Math.sin(a) * d, 1.6 + rnd() * 0.8, rnd() * 3, false);
  }

  // ================= midfield cover =================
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
  sandbags(9, 38, -0.3); sandbags(-9.5, 30, 0.25); sandbags(10, 16, -0.35);
  sandbags(-10.5, -16, 0.2); sandbags(11, -26, -0.25); sandbags(-12, -30, 0.3);
  sandbags(-23, 36, 0.8); sandbags(23, 30, -0.7); sandbags(-24, -20, 1.0);
  sandbags(24, -34, -0.9); sandbags(-18, 18, 0.1); sandbags(18, -6, -0.15);

  function barrier(x, z, ry) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    box(b, 2.8, 1.05, 0.6, M.bunker, 0, 0.55, 0);
    box(b, 2.9, 0.16, 0.8, M.bunker, 0, 0.08, 0);
    box(b, 2.82, 0.24, 0.64, M.redCloth, 0, 0.9, 0);
    box(b, 2.82, 0.14, 0.64, M.snow, 0, 1.14, 0);
    for (const s of [-1, 1])
      colliders.push({ x: x + Math.cos(ry) * 0.95 * s, z: z - Math.sin(ry) * 0.95 * s, r: 0.78, h: 1.2 });
  }
  barrier(-7, 34, 0.15); barrier(7.5, 22, -0.2); barrier(-8, -20, 0.3);
  barrier(8, -24, -0.15); barrier(-13, -44, 0.1); barrier(13, -44, -0.1);
  barrier(-21, 46, 0.8); barrier(21, 42, -0.7); barrier(-25, -8, 1.1); barrier(25, 14, 0.9);

  function hedgehog(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    for (let i = 0; i < 3; i++) {
      const beamM = rbox(2.5, 0.24, 0.24, 0.05, M.steelDark, 0, 0.85, 0);
      beamM.rotation.set(i === 0 ? 0.8 : 0, i * Math.PI / 3, i === 1 ? 0.8 : -0.55);
      g.add(beamM);
    }
    g.add(ell(sphere(0.55, M.snow, 0, 1.35, 0, 11, 8), 1.2, 0.4, 1.2));
    colliders.push({ x, z, r: 1.15, h: 1.7 });
  }
  hedgehog(-11, 42, 0.4); hedgehog(12, 28, -0.5); hedgehog(-13, 18, 0.9);
  hedgehog(13.5, -14, -0.7); hedgehog(-15, -24, 0.3); hedgehog(16, -34, -0.4);
  hedgehog(-26, 26, 1.1); hedgehog(26, -18, -1.0);

  function cannon(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const barrel = cyl(0.14, 0.22, 3.6, M.steelDark, 0, 1.35, 1.1, 14);
    barrel.rotation.x = Math.PI / 2 - 0.16; g.add(barrel);
    const breech = cyl(0.26, 0.3, 0.7, M.steelDark, 0, 1.18, -0.55, 14);
    breech.rotation.x = Math.PI / 2 - 0.16; g.add(breech);
    box(g, 2.3, 1.5, 0.18, M.steel, 0, 1.05, 0.25);
    box(g, 2.35, 0.2, 0.3, M.snow, 0, 1.88, 0.25);
    eagle(g, 0, 1.15, 0.42, 0.42);
    for (const s of [-1, 1]) {
      const wheel = torus(0.78, 0.13, M.woodDark, 1.25 * s, 0.8, -0.1);
      wheel.rotation.y = Math.PI / 2; g.add(wheel);
      const hub = cyl(0.16, 0.16, 0.3, M.gold, 1.25 * s, 0.8, -0.1, 10);
      hub.rotation.z = Math.PI / 2; g.add(hub);
      const trail = rbox(0.22, 0.3, 2.6, 0.06, M.steelDark, 0.55 * s, 0.42, -1.7);
      trail.rotation.x = 0.24; g.add(trail);
    }
    for (let i = 0; i < 3; i++) {
      g.add(cyl(0.13, 0.15, 0.8, M.steelDark, 1.7, 0.42, -0.9 + i * 0.42, 12));
      g.add(mesh(new THREE.ConeGeometry(0.13, 0.3, 12), M.redCloth, 1.7, 0.97, -0.9 + i * 0.42));
    }
    colliders.push({ x, z, r: 1.9, h: 2.1 });
  }
  cannon(-19, -18, 0.25); cannon(19, -18, -0.25);
  cannon(-21, 30, Math.PI - 0.3); cannon(21, 30, Math.PI + 0.3);

  function fountain(x, z) { // frozen imperial fountain
    const g = group(x, 0, z); st.add(g);
    g.add(cyl(2.9, 3.2, 0.95, M.plaza, 0, 0.48, 0, 22));
    const rim = torus(2.95, 0.22, M.white, 0, 0.98, 0);
    rim.rotation.x = Math.PI / 2; g.add(rim);
    const iceTop = flat(mesh(new THREE.CircleGeometry(2.75, 26), M.iceDeep, 0, 0.92, 0));
    iceTop.rotation.x = -Math.PI / 2; g.add(iceTop);
    g.add(cyl(0.34, 0.55, 2.6, M.white, 0, 2.0, 0, 14));
    g.add(cyl(1.25, 0.7, 0.5, M.plaza, 0, 3.35, 0, 18));
    eagle(g, 0, 4.35, 0, 0.62);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      const ic = mesh(new THREE.ConeGeometry(0.07, 0.85, 7), M.crystal,
        Math.cos(a) * 1.15, 2.75, Math.sin(a) * 1.15);
      ic.rotation.x = Math.PI; ic.castShadow = false; g.add(ic);
    }
    colliders.push({ x, z, r: 3.3, h: 5.2 });
  }
  fountain(-22, 42); fountain(22, 42); fountain(-23, -36); fountain(23, -36);

  function obelisk(x, z) {
    const g = group(x, 0, z); st.add(g);
    box(g, 2.6, 1.2, 2.6, M.plaza, 0, 0.6, 0);
    g.add(cyl(0.62, 0.85, 8.6, M.white, 0, 5.5, 0, 16));
    const ring = torus(0.78, 0.14, M.gold, 0, 9.6, 0);
    ring.rotation.x = Math.PI / 2; g.add(ring);
    eagle(g, 0, 10.7, 0, 0.72);
    const banner = box(g, 1.15, 4.6, 0.1, M.redCloth, 0, 6.4, 0.95);
    banner.castShadow = false;
    g.add(ell(sphere(0.9, M.snow, 0, 1.28, 0, 12, 9), 1.4, 0.35, 1.4));
    colliders.push({ x, z, r: 1.55, h: 11.5 });
  }
  obelisk(-15, 46); obelisk(15, 46); obelisk(-15, -22); obelisk(15, -22);

  function iceCluster(x, z, big = 1) {
    const g = group(x, 0, z); st.add(g);
    g.add(ell(sphere(1.05 * big, M.snowBlue, 0, 0.16, 0, 13, 9), 1.3, 0.42, 1.15));
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + 0.4, h = (1.5 - (i % 3) * 0.35) * big;
      const sh = mesh(new THREE.ConeGeometry(0.3 * big, h, 7), M.crystal,
        Math.cos(a) * 0.5 * big, h / 2 + 0.1, Math.sin(a) * 0.5 * big);
      sh.rotation.set(Math.sin(a) * 0.38, 0, -Math.cos(a) * 0.38);
      sh.castShadow = false; g.add(sh);
    }
    const core = mesh(new THREE.OctahedronGeometry(0.42 * big, 0), M.crystal, 0, 1.25 * big, 0);
    core.scale.set(0.85, 1.5, 0.85); core.castShadow = false; g.add(core);
    colliders.push({ x, z, r: 1.2 * big, h: 2.2 * big });
  }
  iceCluster(-14, 24, 1.1); iceCluster(14.5, 12, 1.0); iceCluster(-16, -8, 1.2);
  iceCluster(17, -28, 1.05); iceCluster(-26, 10, 1.25); iceCluster(26, -4, 1.15);
  iceCluster(-20, -44, 1.0); iceCluster(20, 54, 0.95); iceCluster(-27, -36, 1.1);

  function crateStack(x, z, ry) {
    const c = group(x, 0, z); c.rotation.y = ry; st.add(c);
    box(c, 1.15, 1.15, 1.15, M.wood, 0, 0.58, 0);
    box(c, 1.22, 0.14, 1.22, M.snow, 0, 1.22, 0);
    box(c, 0.92, 0.92, 0.92, M.wood, 0.95, 0.46, 0.35);
    const top = box(c, 0.85, 0.85, 0.85, M.wood, -0.1, 1.68, -0.05);
    top.rotation.y = 0.4;
    colliders.push({ x, z, r: 1.35, h: 2.2 });
  }
  crateStack(-12, 52, 0.4); crateStack(12, 38, -0.3); crateStack(-24, 20, 0.9);
  crateStack(24, -12, 0.2); crateStack(-26, -26, 1.1); crateStack(26, 24, -0.8);
  crateStack(-18, 64, 0.7); crateStack(19, -46, -0.4);

  // red / ice-blue lamps (4 real lights)
  function lamp(x, z, ry, real, red) {
    const l = group(x, 0, z); l.rotation.y = ry; st.add(l);
    l.add(cyl(0.3, 0.45, 0.7, M.plaza, 0, 0.35, 0, 12));
    l.add(cyl(0.07, 0.11, 4.8, M.steelDark, 0, 2.7, 0, 10));
    const arm = cyl(0.045, 0.045, 1.3, M.steelDark, 0.55, 5.0, 0, 8);
    arm.rotation.z = Math.PI / 2 - 0.2; l.add(arm);
    l.add(mesh(new THREE.ConeGeometry(0.48, 0.42, 14), M.slate, 1.12, 5.28, 0));
    const globe = sphere(0.27, red ? M.redGlow : M.blueGlow, 1.12, 4.92, 0, 14, 11);
    globe.castShadow = false; l.add(globe);
    l.add(ell(sphere(0.4, M.snow, 0, 0.78, 0, 11, 8), 1.3, 0.4, 1.3));
    colliders.push({ x, z, r: 0.42, h: 5.4 });
    if (real) {
      const pl = new THREE.PointLight(red ? 0xff8a6a : 0x9ad4f2, 11, 26, 1.9);
      pl.position.set(x + Math.cos(ry) * 1.12, 4.9, z - Math.sin(ry) * 1.12);
      root.add(pl); lampLights.push(pl);
    }
  }
  lamp(-11, 44, 0.3, true, true); lamp(11, 44, Math.PI - 0.3, false, false);
  lamp(-11, 20, 0.3, false, false); lamp(11, 20, Math.PI - 0.3, true, true);
  lamp(-11, -14, 0.3, true, false); lamp(11, -14, Math.PI - 0.3, false, true);
  lamp(-20, -44, 0.2, false, true); lamp(20, -44, Math.PI - 0.2, true, false);
  lamp(-28, 40, 0.4, false, false); lamp(28, 34, Math.PI - 0.4, false, true);
  lamp(-28, -28, 0.4, false, true); lamp(28, -30, Math.PI - 0.4, false, false);

  // ================= pickups =================
  const ammoCrates = [
    buildAmmoCrate(-10, 44, 0.5), buildAmmoCrate(10, 44, -0.5),    // spawn
    buildAmmoCrate(-20, 32, 0.9), buildAmmoCrate(20, 14, -0.9),    // river south bank
    buildAmmoCrate(-16, -27, 0.4), buildAmmoCrate(16, -27, -0.4),  // courtyard approach
  ];
  const explosives = [
    buildFrozenAmmoPile(13, 36),       // ahead-right of spawn
    buildFrozenAmmoPile(-24, 28),      // west, south bank
    buildFrozenAmmoPile(24, -24),      // east, north bank
    buildFrozenAmmoPile(-13, -32),     // courtyard approach
  ];
  ammoCrates.forEach(c => root.add(c));
  explosives.forEach(e => root.add(e));

  // deterministic scatter, kept out of centre + flank corridors
  const keepOut = [[0, 50, 6], [0, -38, 11],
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
    if (r < 0.34) { // snowdrift
      const drift = ell(sphere(0.8 + rnd() * 1.3, M.snow, x, 0.06, z, 11, 8), 1.45, 0.34, 0.95);
      drift.rotation.y = rnd() * 3; st.add(drift);
    } else if (r < 0.56) { // grey rock with snow cap
      const s = 0.2 + rnd() * 0.42;
      const rock = ell(sphere(s, M.rock, x, s * 0.45, z, 9, 7), 1, 0.62, 0.85);
      rock.rotation.y = rnd() * 3; st.add(rock);
      st.add(ell(sphere(s * 0.8, M.snow, x, s * 0.78, z, 9, 7), 1, 0.4, 0.85));
    } else if (r < 0.74) { // ice shard
      const h = 0.5 + rnd() * 0.8;
      const sh = mesh(new THREE.ConeGeometry(0.16 + rnd() * 0.14, h, 7), M.crystal, x, h / 2, z);
      sh.rotation.set((rnd() - 0.5) * 0.5, 0, (rnd() - 0.5) * 0.5);
      sh.castShadow = false; st.add(sh);
    } else if (r < 0.88) { // frozen puddle / ice sheet
      const sheet = flat(mesh(new THREE.CircleGeometry(0.9 + rnd() * 1.7, 22), M.iceDeep, x, 0.035, z));
      sheet.rotation.x = -Math.PI / 2; sheet.scale.y = 0.65 + rnd() * 0.3;
      sheet.receiveShadow = false; st.add(sheet);
    } else { // spent shell casing
      const casing = cyl(0.07, 0.08, 0.55, M.gold, x, 0.1, z, 9);
      casing.rotation.set(Math.PI / 2, 0, rnd() * 3); casing.castShadow = false; st.add(casing);
    }
    placed++;
  }
  // daytime blizzard: dense static snowfall + slanted wind streaks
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
      opacity: 0.15, depthWrite: false });
    const streaks = group(); streaks.userData.noMerge = true; st.add(streaks);
    for (let i = 0; i < 70; i++) {
      const streak = mesh(new THREE.BoxGeometry(2.6 + rnd() * 2.6, 0.035, 0.035), streakMat,
        (rnd() - 0.5) * 150, 0.6 + rnd() * 5.5, (rnd() - 0.5) * 150);
      streak.rotation.set(0, 0.5 + (rnd() - 0.5) * 0.3, -0.32);
      streak.castShadow = false; streak.receiveShadow = false; streaks.add(streak);
    }
  }

  st.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  mergeByMaterial(st);
  return { group: root, explosives, ammoCrates, lampLights, colliders, bounds: 83.5 };
}
