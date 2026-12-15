// Stage 2 full map (176x176): abandoned coffee-and-cigarette city district,
// rebuilt from scratch (2026-12-15 user feedback: no stage-1 skeleton).
// NO shared stage-1 layout: no straight north-south avenue, no paired side
// sheds, no north hall, no distinctLayout overlay. Instead: a bent main
// street (three angled segments), offset T-junctions, asymmetric city towers
// of varied height/setback, cafe storefronts with awnings and terraces, an
// elevated expressway crossing the east flank, abandoned vehicles, tram
// rails, billboards and poster columns. Gloomy daytime, smoke-stained.
// Player spawn z=50, boss z=-38 (open plaza), bounds 83.5. Flank lanes at
// x=+-34 and the alleys behind the outer towers (x=+-70) stay reachable:
// towers sit inside |x|<28 or outside |x|>40 with >=10 m cross-gaps, so
// nothing seals the map. Static geometry merged by material; ammo crates +
// pressurized coffee tanks stay separate for gameplay. Deterministic layout.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT, pbr } from '../materials.js?v=20261215-1945';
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
  const st = group(); root.add(st);              // static, merged below
  const colliders = [];
  const rnd = mulberry32(202612152);
  // cached materials (MAT getters mint a new material per access, which
  // would defeat mergeByMaterial, so resolve each once here)
  const std = (color, roughness = 0.9, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, envMapIntensity: 0.25, ...extra });
  const M = {
    ground: pbr('ground', { rx: 26, ry: 26, bump: 0.9, env: 0.18, color: 0x77685a }),
    apron: pbr('ground', { rx: 44, ry: 44, bump: 0.5, env: 0.15, color: 0x5e554c }),
    asphalt: pbr('concrete', { rx: 5, ry: 18, bump: 0.55, env: 0.22, color: 0x59524c }),
    asphalt2: pbr('concrete', { rx: 14, ry: 4, bump: 0.55, env: 0.22, color: 0x605850 }),
    sidewalk: pbr('concrete', { rx: 10, ry: 10, bump: 0.6, env: 0.25, color: 0x9a8f80 }),
    plaza: pbr('concrete', { rx: 12, ry: 12, bump: 0.7, env: 0.25, color: 0x8a7a66 }),
    brickA: pbr('brick', { rx: 7, ry: 5, bump: 1.1, color: 0xb08a72 }),
    brickB: pbr('brick', { rx: 6, ry: 7, bump: 1.1, color: 0x9a7a68 }),
    plasterA: pbr('concrete', { rx: 6, ry: 6, bump: 0.7, color: 0xbfae96 }),
    plasterB: pbr('concrete', { rx: 5, ry: 8, bump: 0.7, color: 0xa89a8c }),
    plasterC: pbr('concrete', { rx: 7, ry: 5, bump: 0.7, color: 0x9aa0a2 }),
    conc: MAT.concrete,
    rust: MAT.rustMetal,
    wood: MAT.wood,
    woodDark: pbr('wood', { rx: 2, ry: 2, bump: 0.8, color: 0x7a6248 }),
    glass: MAT.glassDark,
    glassLit: std(0x8a6a3a, 0.4, { emissive: 0xd88a34, emissiveIntensity: 1.45, envMapIntensity: 0.6 }),
    glassBroken: std(0x14181c, 0.95, { envMapIntensity: 0.05 }),
    darkMetal: MAT.darkMetal,
    steel: std(0x767c82, 0.5, { metalness: 0.7, envMapIntensity: 0.6 }),
    copper: std(0x8a5230, 0.45, { metalness: 0.75, envMapIntensity: 0.55 }),
    brass: MAT.brass,
    bulb: MAT.lampBulb,
    neonPink: std(0x57182c, 0.5, { emissive: 0xe83a7a, emissiveIntensity: 1.7 }),
    neonTeal: std(0x123a3a, 0.5, { emissive: 0x2ec8b8, emissiveIntensity: 1.6 }),
    sack: std(0x8a6f4a, 0.98, { envMapIntensity: 0.1 }),
    sackDark: std(0x6f5838, 0.98, { envMapIntensity: 0.1 }),
    bean: std(0x3d2412, 0.42, { envMapIntensity: 0.45 }),
    coffeePuddle: std(0x2e1c10, 0.16, { envMapIntensity: 0.9 }),
    oil: std(0x16141a, 0.2, { envMapIntensity: 0.8 }),
    puddle: MAT.puddle,
    dark: std(0x171310, 1),
    stain: std(0x3a332c, 1, { envMapIntensity: 0.08 }),
    ash: std(0x8f8a82, 1, { envMapIntensity: 0.1 }),
    paper: std(0xcabfa4, 0.95, { side: THREE.DoubleSide }),
    stripeRed: std(0xa83a28, 0.75),
    stripeCream: std(0xd8c8a4, 0.85),
    awningA: std(0x7a3428, 0.9),
    awningB: std(0x2e5a54, 0.9),
    coneOrange: std(0xc85a24, 0.7),
    trash: std(0x2c2c30, 0.85),
    trashBag: std(0x1e2422, 0.55, { envMapIntensity: 0.5 }),
    rock: std(0x74685a, 0.95, { envMapIntensity: 0.2 }),
    weed: std(0x5a6a3c, 0.95, { envMapIntensity: 0.12 }),
    leafDead: std(0x7a5c34, 0.95, { envMapIntensity: 0.1 }),
    bark: pbr('wood', { rx: 1.5, ry: 3, bump: 1.1, color: 0x65584a }),
    lineWorn: new THREE.MeshBasicMaterial({ color: 0xcfc4a8, transparent: true,
      opacity: 0.42, depthWrite: false }),
    lineYellow: new THREE.MeshBasicMaterial({ color: 0xd8a83a, transparent: true,
      opacity: 0.45, depthWrite: false }),
    arenaRing: new THREE.MeshBasicMaterial({ color: 0xb05a28, transparent: true,
      opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    steam: new THREE.MeshBasicMaterial({ color: 0xd8d2c4, transparent: true,
      opacity: 0.15, depthWrite: false }),
    dumpsterGreen: std(0x3e5648, 0.6, { metalness: 0.5, envMapIntensity: 0.45 }),
    trafficRed: std(0x1a1a1a, 0.4, { emissive: 0xff2a18, emissiveIntensity: 1.9 }),
    trafficAmber: std(0x1a1a1a, 0.4, { emissive: 0xffb02a, emissiveIntensity: 0.35 }),
    trafficGreen: std(0x1a1a1a, 0.4, { emissive: 0x2aff5a, emissiveIntensity: 0.35 }),
    glowWarm: new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true,
      opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false }),
  };
  const flat = m => { m.castShadow = false; return m; };
  const colBox = (x, z, hw, hd, h) => colliders.push({ x, z, hw, hd, h });
  const colCirc = (x, z, r, h, extra) => colliders.push({ x, z, r, h, ...extra });
  // circle chain along a rotated object's length (local +z after ry)
  const colChain = (x, z, ry, len, r, h, n = 3) => {
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : -len / 2 + len * i / (n - 1);
      colCirc(x + Math.sin(ry) * t, z + Math.cos(ry) * t, r, h);
    }
  };
  // tube between two points (cables, rails, branches, rebar)
  const tube = (x1, y1, z1, x2, y2, z2, r, mat, seg = 6) => {
    const a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2);
    const len = a.distanceTo(b);
    const m = cyl(r, r, len, mat, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, seg);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
      b.sub(a).normalize());
    st.add(m); return m;
  };
  // plain box for flat architecture/strips (12 tris vs 108 rounded)
  const bbox = (w, h, d, mat, x, y, z) =>
    mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const plane = (w, h, mat, x, y, z, ry = 0) => {
    const m = flat(mesh(new THREE.PlaneGeometry(w, h), mat, x, y, z));
    m.rotation.y = ry; st.add(m); return m;
  };
  const disc = (r, mat, x, y, z, sy = 1) => {
    const m = flat(mesh(new THREE.CircleGeometry(r, 26), mat, x, y, z));
    m.rotation.x = -Math.PI / 2; m.scale.y = sy; st.add(m); return m;
  };

  // ---------- 文革大字标语 + 咖啡/香烟招牌（场景美术，中英模式保留中文）----------
  // styles: banner 红底白字 / wall 白墙红字 / sign 锈招牌 / board 黑板粉笔字
  function slogan(text, x, y, z, w, ry, style) {
    // texture resolution by sign width (small signs don't need 1024px)
    const W = w >= 10 ? 1024 : w >= 5 ? 512 : 256, H = W * 192 / 1024, k = W / 1024;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const bg = { banner: '#a81e12', wall: '#ddd3bd', sign: '#4c3420', board: '#26302a' }[style];
    const fg = { banner: '#f6ecd8', wall: '#b02318', sign: '#e8d3a2', board: '#e8ecd8' }[style];
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    let seed = text.length * 7919 + Math.round(x * 13 + z * 7 + y * 31);
    const rnd2 = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 320; i++) { // smoke stains, peeling, grime
      c.fillStyle = `rgba(${style === 'wall' ? '120,104,80' : '28,20,14'},${0.05 + rnd2() * 0.16})`;
      c.fillRect(rnd2() * W, rnd2() * H, (8 + rnd2() * 100) * k, (3 + rnd2() * 26) * k);
    }
    for (let i = 0; i < 30; i++) { // rain / nicotine streaks
      c.fillStyle = `rgba(36,26,16,${0.06 + rnd2() * 0.13})`;
      const sx = rnd2() * W; c.fillRect(sx, 0, (2 + rnd2() * 6) * k, (60 + rnd2() * 132) * k);
    }
    if (style !== 'wall') { c.strokeStyle = 'rgba(255,230,190,.6)'; c.lineWidth = Math.max(2, 5 * k);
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
  // face helpers: S=+z facade, N=-z, E=+x, W=-x (plane normal out of facade)
  const FACE_RY = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };
  function facePoint(bx, bz, w, d, face, along, out) {
    if (face === 'S') return [bx + along, bz + d / 2 + out];
    if (face === 'N') return [bx - along, bz - d / 2 - out];
    if (face === 'E') return [bx + w / 2 + out, bz - along];
    return [bx - w / 2 - out, bz + along];
  }
  function sloganOnFace(text, bx, bz, w, d, face, y, width, style, along = 0) {
    const [x, z] = facePoint(bx, bz, w, d, face, along, 0.09);
    return slogan(text, x, y, z, width, FACE_RY[face], style);
  }

  // ---------- ground: cracked city ground + outer apron (no void) ----------
  const ground = flat(mesh(new THREE.PlaneGeometry(176, 176), M.ground, 0, 0, 0));
  ground.rotation.x = -Math.PI / 2; st.add(ground);
  const apron = flat(mesh(new THREE.CircleGeometry(190, 48), M.apron, 0, -0.05, 0));
  apron.rotation.x = -Math.PI / 2; st.add(apron);
  // big worn concrete slabs / patched lots under the blocks (flat, walkable)
  for (const [x, z, w, d] of [[-52, 30, 52, 62], [54, 26, 50, 58], [-52, -34, 52, 52],
      [54, -32, 50, 50], [0, 66, 70, 34], [0, -64, 96, 36]])
    st.add(flat(bbox(w, 0.03, d, M.sidewalk, x, 0.012, z)));

  // ---------- bent main street: three angled segments, spawn -> plaza ----------
  function streetSeg(x1, z1, x2, z2, width, mat) {
    const len = Math.hypot(x2 - x1, z2 - z1), ry = Math.atan2(x2 - x1, z2 - z1);
    const seg = flat(bbox(width, 0.05, len + width * 0.6, mat,
      (x1 + x2) / 2, 0.03, (z1 + z2) / 2));
    seg.rotation.y = ry; st.add(seg);
    // sidewalks both edges
    for (const s of [-1, 1]) {
      const sw = flat(bbox(2.6, 0.09, len, M.sidewalk,
        (x1 + x2) / 2 + Math.cos(ry) * (width / 2 + 1.3) * s, 0.045,
        (z1 + z2) / 2 - Math.sin(ry) * (width / 2 + 1.3) * s));
      sw.rotation.y = ry; st.add(sw);
    }
    // worn center dashes
    const n = Math.floor(len / 4.2);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const dash = flat(bbox(0.28, 0.02, 2.1, M.lineYellow,
        x1 + (x2 - x1) * t, 0.065, z1 + (z2 - z1) * t));
      dash.rotation.y = ry; dash.receiveShadow = false; st.add(dash);
    }
    return ry;
  }
  streetSeg(5, 66, -3, 30, 14, M.asphalt);      // south leg, bends west
  streetSeg(-3, 30, 6, -4, 14, M.asphalt);      // middle leg, bends east
  streetSeg(6, -4, -1, -30, 15, M.asphalt);     // north leg into the plaza
  // offset cross streets (T-junctions, never a symmetric grid)
  streetSeg(-72, 34, -4, 31, 10, M.asphalt2);   // west cross, high
  streetSeg(8, 21, 84, 21, 11, M.asphalt2);     // east cross under expressway
  streetSeg(-72, -6, 5, -3, 10, M.asphalt2);    // west cross, low
  streetSeg(2, -21, 72, -19, 10, M.asphalt2);   // east cross, low
  streetSeg(-46, -54, 48, -54, 9, M.asphalt2);  // north service road behind boss
  streetSeg(-34, 58, -34, -46, 7, M.asphalt2);  // west flank lane (visual)
  streetSeg(34, 56, 34, -44, 7, M.asphalt2);    // east flank lane (visual)
  // zebra crossings at the bends
  function crosswalk(x, z, ry) {
    for (let i = -3; i <= 3; i++) {
      const s = flat(bbox(0.85, 0.02, 3.4, M.lineWorn,
        x + Math.cos(ry) * i * 1.75, 0.07, z - Math.sin(ry) * i * 1.75));
      s.rotation.y = ry; s.receiveShadow = false; st.add(s);
    }
  }
  crosswalk(-2, 27, 0.24); crosswalk(4, -1, -0.26); crosswalk(0, -27, 0.2);
  crosswalk(20, 21, Math.PI / 2);
  // boss plaza: cracked roundabout + steam hatch the Doctor rises from
  disc(16.5, M.plaza, 0, 0.045, -38);
  const ar = flat(mesh(new THREE.RingGeometry(15.6, 16.5, 56), M.arenaRing, 0, 0.07, -38));
  ar.rotation.x = -Math.PI / 2; ar.receiveShadow = false; st.add(ar);
  disc(4.8, M.dark, 0, 0.075, -38);
  const hatchRing = torus(4.8, 0.2, M.copper, 0, 0.12, -38);
  hatchRing.rotation.x = Math.PI / 2; st.add(hatchRing);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    st.add(flat(sphere(0.17, M.brass, Math.cos(a) * 4.8, 0.18, -38 + Math.sin(a) * 4.8, 10, 8)));
  }
  // painted coffee-cup roundabout marking (worn ring + handle arc)
  const cupRing = flat(mesh(new THREE.RingGeometry(7.6, 8.3, 48), M.lineWorn, 0, 0.065, -38));
  cupRing.rotation.x = -Math.PI / 2; cupRing.receiveShadow = false; st.add(cupRing);
  const sr = flat(mesh(new THREE.RingGeometry(1.7, 2.0, 40), M.lineYellow, 0, 0.08, 50));
  sr.rotation.x = -Math.PI / 2; sr.receiveShadow = false; st.add(sr);
  // manholes + steam grates along the street
  for (const [x, z] of [[2, 44], [-2, 18], [5, 6], [2, -14], [-20, 32], [26, 21],
      [-28, -5], [34, -20], [-34, 8], [34, 34]]) {
    disc(0.85, M.darkMetal, x, 0.075, z);
    const rim = torus(0.85, 0.06, M.steel, x, 0.08, z);
    rim.rotation.x = Math.PI / 2; rim.castShadow = false; st.add(rim);
  }
  // tram rails curving with the middle leg + sleepers
  for (const off of [-0.78, 0.78]) {
    const rail = flat(bbox(0.14, 0.07, 38, M.steel, 1.5 + off, 0.09, 13));
    rail.rotation.y = Math.atan2(9, -34); st.add(rail);
  }
  for (let i = 0; i < 20; i++) {
    const t = i / 19, x = -3 + 9 * t, z = 30 - 34 * t;
    const sl = flat(bbox(2.3, 0.05, 0.42, M.woodDark, x, 0.06, z));
    sl.rotation.y = Math.atan2(9, -34); st.add(sl);
  }

  // ---------- city towers: varied height/setback/facade, shopfronts ----------
  // Axis-aligned footprints only (collider contract is AABB/circle); the
  // asymmetry comes from placement, size, height, facade and roof clutter.
  let towerSeed = 0;
  function tower(x, z, w, d, h, face, mat, opts = {}) {
    const g = group(x, 0, z); st.add(g);
    const seed = ++towerSeed * 37;
    g.add(rbox(w, h, d, 0.09, mat, 0, h / 2, 0));
    g.add(bbox(w + 0.4, 1.1, d + 0.4, M.conc, 0, 0.55, 0));            // plinth
    g.add(bbox(w + 0.55, 0.5, d + 0.55, M.conc, 0, h + 0.1, 0));       // parapet cap
    g.add(bbox(w - 1.2, 0.35, d - 1.2, M.stain, 0, h + 0.42, 0));      // roof deck
    // floor bands + corner pilasters on the main facade
    const faceW = (face === 'S' || face === 'N') ? w : d;
    for (let fy = 4.4; fy < h - 1; fy += 3.6) {
      const [bx, bz] = facePoint(0, 0, w, d, face, 0, 0.05);
      const band = (face === 'S' || face === 'N')
        ? bbox(faceW + 0.12, 0.28, 0.14, M.conc, bx, fy, bz)
        : bbox(0.14, 0.28, faceW + 0.12, M.conc, bx, fy, bz);
      band.castShadow = false; g.add(band);
    }
    // window grid on main facade (+ one side), mixed lit / dark / broken /
    // boarded; cheap planes, merged by material
    const winFace = (f, fw) => {
      const cols = Math.max(2, Math.floor(fw / 3.1));
      for (let row = 0; 6.25 + row * 3.6 < h - 0.8; row++) {
        const wy = 6.25 + row * 3.6;
        for (let ci = 0; ci < cols; ci++) {
          const along = -fw / 2 + (ci + 0.5) * (fw / cols);
          const k = (seed + row * 13 + ci * 7) % 11;
          const [wx, wz] = facePoint(0, 0, w, d, f, along, 0.07);
          const wm = k < 2 ? M.glassLit : k < 4 ? M.glassBroken : M.glass;
          const win = flat(mesh(new THREE.PlaneGeometry(1.45, 2.05), wm, wx, wy, wz));
          win.rotation.y = FACE_RY[f]; g.add(win);
          const [fx, fz] = facePoint(0, 0, w, d, f, along, 0.045);
          const frame = flat(mesh(new THREE.PlaneGeometry(1.68, 2.28), M.conc, fx, wy, fz));
          frame.rotation.y = FACE_RY[f]; g.add(frame);
          if (k === 4) { // boarded window: two diagonal planks
            for (const s of [-1, 1]) {
              const [px, pz] = facePoint(0, 0, w, d, f, along, 0.13);
              const plank = (f === 'S' || f === 'N')
                ? rbox(1.9, 0.3, 0.06, 0.02, M.woodDark, px, wy + s * 0.42, pz)
                : rbox(0.06, 0.3, 1.9, 0.02, M.woodDark, px, wy + s * 0.42, pz);
              plank.rotation.y = FACE_RY[f]; plank.rotation.z = s * 0.32;
              if (f === 'E' || f === 'W') plank.rotation.set(0, 0, 0),
                plank.rotation.x = s * 0.32;
              g.add(plank);
            }
          }
          if (k === 5) { // AC unit under the window
            const [ax, az] = facePoint(0, 0, w, d, f, along, 0.42);
            g.add(bbox(0.95, 0.68, 0.62, M.steel, ax, wy - 1.55, az));
          }
        }
      }
    };
    winFace(face, faceW);
    const sideFace = { S: 'E', N: 'W', E: 'S', W: 'N' }[face];
    winFace(sideFace, (sideFace === 'S' || sideFace === 'N') ? w : d);
    // smoke / nicotine stain streaks down the facade
    for (let i = 0; i < 4; i++) {
      const along = ((seed * (i + 3)) % 100) / 100 * faceW - faceW / 2;
      const [sx, sz] = facePoint(0, 0, w, d, face, along, 0.04);
      const stain = flat(mesh(new THREE.PlaneGeometry(1.1 + (i % 2), h * 0.55),
        M.stain, sx, h * 0.62, sz));
      stain.rotation.y = FACE_RY[face]; g.add(stain);
    }
    // ground-floor shopfront: glass panes, door, awning, sign board
    if (opts.shop) {
      const shopW = Math.min(faceW - 2.5, opts.shopW || 13);
      const [gx, gz] = facePoint(0, 0, w, d, face, 0, 0.08);
      const glass = flat(mesh(new THREE.PlaneGeometry(shopW, 3.1),
        opts.shopLit ? M.glassLit : M.glass, gx, 1.85, gz));
      glass.rotation.y = FACE_RY[face]; g.add(glass);
      const nPane = Math.max(3, Math.floor(shopW / 2.2));
      for (let i = 0; i <= nPane; i++) {
        const along = -shopW / 2 + i * (shopW / nPane);
        const [mx, mz] = facePoint(0, 0, w, d, face, along, 0.14);
        g.add(bbox(0.14, 3.2, 0.14, M.darkMetal, mx, 1.85, mz));
      }
      // striped awning, sloped out over the sidewalk
      const awnMat = opts.awning || M.awningA;
      const nStripe = Math.max(4, Math.floor(shopW / 1.5));
      for (let i = 0; i < nStripe; i++) {
        const along = -shopW / 2 + (i + 0.5) * (shopW / nStripe);
        const [ax, az] = facePoint(0, 0, w, d, face, along, 1.05);
        const stripe = (face === 'S' || face === 'N')
          ? bbox(shopW / nStripe, 0.1, 2.3, i % 2 ? M.stripeCream : awnMat, ax, 3.85, az)
          : bbox(2.3, 0.1, shopW / nStripe, i % 2 ? M.stripeCream : awnMat, ax, 3.85, az);
        if (face === 'S') stripe.rotation.x = 0.42;
        if (face === 'N') stripe.rotation.x = -0.42;
        if (face === 'E') stripe.rotation.z = -0.42;
        if (face === 'W') stripe.rotation.z = 0.42;
        g.add(stripe);
      }
      if (opts.sign) sloganOnFace(opts.sign, x, z, w, d, face, 4.75,
        Math.min(shopW, 11), opts.signStyle || 'sign');
      if (opts.neon) { // neon tube sign beside the shopfront
        const [nx, nz] = facePoint(0, 0, w, d, face, shopW / 2 + 0.9, 0.35);
        const tubeM = cyl(0.07, 0.07, 3.4, opts.neon, nx, 3.4, nz, 8);
        tubeM.castShadow = false; g.add(tubeM);
        const glow = flat(mesh(new THREE.PlaneGeometry(1.1, 3.8), M.glowWarm, nx, 3.4, nz));
        glow.rotation.y = FACE_RY[face]; glow.receiveShadow = false; g.add(glow);
      }
    } else {
      // plain entrance: recessed dark door + steps + canopy slab
      const [dx, dz] = facePoint(0, 0, w, d, face, faceW * 0.22, 0.08);
      const door = flat(mesh(new THREE.PlaneGeometry(2.0, 3.2), M.dark, dx, 1.6, dz));
      door.rotation.y = FACE_RY[face]; g.add(door);
      const [cx, cz] = facePoint(0, 0, w, d, face, faceW * 0.22, 0.85);
      g.add((face === 'S' || face === 'N')
        ? bbox(3.0, 0.16, 1.9, M.conc, cx, 3.45, cz)
        : bbox(1.9, 0.16, 3.0, M.conc, cx, 3.45, cz));
    }
    // fire escape on some facades: grated landings + diagonal stairs
    if (opts.fireEscape) {
      for (let fy = 7.5; fy < h - 2; fy += 7.2) {
        const [lx, lz] = facePoint(0, 0, w, d, face, -faceW * 0.28, 0.85);
        g.add((face === 'S' || face === 'N')
          ? bbox(4.6, 0.12, 1.5, M.darkMetal, lx, fy, lz)
          : bbox(1.5, 0.12, 4.6, M.darkMetal, lx, fy, lz));
        const [rx2, rz2] = facePoint(0, 0, w, d, face, -faceW * 0.28, 1.55);
        g.add((face === 'S' || face === 'N')
          ? bbox(4.6, 0.07, 0.07, M.steel, rx2, fy + 0.95, rz2)
          : bbox(0.07, 0.07, 4.6, M.steel, rx2, fy + 0.95, rz2));
      }
    }
    // rooftop clutter: water tank / vent boxes / antenna / chimney
    const rx = ((seed * 7) % 60) / 100 - 0.3, rz = ((seed * 11) % 60) / 100 - 0.3;
    if (opts.roofTank) {
      g.add(cyl(1.7, 1.85, 3.0, M.woodDark, w * rx, h + 2.6, d * rz, 16));
      g.add(mesh(new THREE.ConeGeometry(2.0, 1.2, 16), M.rust, w * rx, h + 4.7, d * rz));
      for (const [lx, lz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]])
        g.add(cyl(0.09, 0.11, 1.4, M.darkMetal, w * rx + lx, h + 0.9, d * rz + lz, 8));
    } else {
      g.add(bbox(2.6, 1.5, 2.0, M.steel, w * rx, h + 1.1, d * rz));
      g.add(cyl(0.42, 0.52, 1.8, M.rust, -w * rx, h + 1.3, -d * rz, 12));
    }
    if (opts.antenna) {
      g.add(cyl(0.05, 0.09, 6.5, M.darkMetal, w * 0.32, h + 3.6, -d * 0.3, 8));
      g.add(rbox(2.2, 0.07, 0.07, 0.02, M.darkMetal, w * 0.32, h + 5.6, -d * 0.3));
      g.add(flat(sphere(0.14, M.neonPink, w * 0.32, h + 6.9, -d * 0.3, 10, 8)));
    }
    if (opts.chimney) {
      g.add(cyl(0.85, 1.15, 5.5, M.brickB, -w * 0.3, h + 2.9, d * 0.28, 14));
      const cap = torus(0.92, 0.14, M.conc, -w * 0.3, h + 5.65, d * 0.28);
      cap.rotation.x = Math.PI / 2; g.add(cap);
    }
    colBox(x, z, w / 2 + 0.15, d / 2 + 0.15, h);
    return g;
  }

  // outer towers: inside |x|<28 or outside |x|>40, cross-gaps >=10 m so the
  // flank lanes (x=+-34) and behind-wing alleys (x=+-70) never seal.
  tower(-54, 44, 22, 18, 24, 'E', M.brickA, { shop: true, sign: '夜上海咖啡', neon: M.neonPink, roofTank: true });
  tower(-56, 12, 20, 22, 31, 'E', M.plasterA, { shop: true, sign: '香烟专卖', signStyle: 'banner', awning: M.awningB, fireEscape: true, antenna: true });
  tower(-52, -18, 24, 18, 19, 'E', M.brickB, { shop: true, sign: '人民咖啡店', chimney: true });
  tower(-55, -48, 22, 16, 17, 'E', M.plasterB, { chimney: true, roofTank: true });
  tower(-38, -70, 26, 16, 34, 'S', M.plasterC, { fireEscape: true, antenna: true });
  tower(18, -68, 30, 18, 22, 'S', M.brickA, { shop: true, sign: '咖啡烘焙厂', shopW: 18, chimney: true });
  tower(41, -60, 12, 16, 14, 'S', M.plasterA, { shop: true, sign: '浓缩咖啡', neon: M.neonTeal });
  tower(64, -52, 18, 20, 29, 'W', M.brickB, { fireEscape: true, roofTank: true });
  tower(56, 38, 20, 24, 21, 'W', M.plasterB, { shop: true, sign: '咖啡馆', neon: M.neonTeal, awning: M.awningB });
  tower(58, 6, 22, 20, 33, 'W', M.brickA, { shop: true, sign: '大前门香烟', signStyle: 'banner', fireEscape: true, antenna: true });
  tower(52, -18, 18, 16, 17, 'W', M.plasterA, { shop: true, sign: '蓝山咖啡', chimney: true });
  tower(-30, 72, 24, 14, 18, 'N', M.plasterB, { shop: true, sign: '咖啡豆仓库' });
  tower(34, 72, 28, 16, 26, 'N', M.brickB, { shop: true, sign: '香烟批发部', signStyle: 'banner', roofTank: true });
  // inner low blocks: cafes / annexes framing the street, never sealing it
  tower(-20, 56, 14, 9, 6.5, 'E', M.plasterA, { shop: true, sign: '街角咖啡', neon: M.neonPink });
  tower(20, 54, 12, 9, 5.5, 'W', M.brickB, { shop: true, sign: '烟酒小卖部', awning: M.awningB });
  tower(-26, -46, 12, 12, 8, 'E', M.brickA, { shop: true, sign: '烘焙车间', chimney: true });
  tower(26, -44, 11, 14, 9, 'W', M.plasterC, { shop: true, sign: '咖啡实验室', neon: M.neonTeal });
  tower(-15, -52, 10, 8, 7, 'S', M.plasterB, {});
  tower(14, -55, 12, 8, 8, 'S', M.brickB, { chimney: true });
  // 文革标语 on tower facades (朝向街道/广场)
  sloganOnFace('打倒咖啡博士', 18, -68, 30, 18, 'S', 12.5, 24, 'banner');
  sloganOnFace('人民万岁', -38, -70, 26, 16, 'S', 16, 20, 'wall');
  sloganOnFace('抓革命促生产', -56, 12, 20, 22, 'E', 15, 18, 'wall');
  sloganOnFace('为人民服务', 58, 6, 22, 20, 'W', 16, 18, 'banner');
  sloganOnFace('星星之火可以燎原', -54, 44, 22, 18, 'E', 13, 16, 'wall');
  sloganOnFace('革命无罪造反有理', 56, 38, 20, 24, 'W', 12, 20, 'wall');
  sloganOnFace('自力更生艰苦奋斗', -52, -18, 24, 18, 'E', 11.5, 16, 'banner');
  sloganOnFace('打倒一切牛鬼蛇神', 52, -18, 18, 16, 'W', 11, 14, 'wall');
  sloganOnFace('革命到底', 64, -52, 18, 20, 'W', 15, 16, 'banner');
  sloganOnFace('打倒暴君', -55, -48, 22, 16, 'E', 10.5, 13, 'wall');

  // giant coffee cup sign on the roastery roof + steam curls (static)
  {
    const cup = group(10, 22.6, -66); st.add(cup);
    cup.add(lathe([[0.02, 0], [1.5, 0.1], [1.9, 0.7], [2.15, 2.6], [2.25, 3.4]],
      M.stripeCream, 0, 0, 0, 24));
    cup.add(cyl(2.05, 2.05, 0.22, M.bean, 0, 3.35, 0, 24));            // coffee surface
    const handle = torus(1.25, 0.3, M.stripeCream, 2.7, 1.9, 0, Math.PI);
    handle.rotation.z = -Math.PI / 2; cup.add(handle);
    cup.add(cyl(3.1, 2.2, 0.35, M.stripeCream, 0, -0.15, 0, 24));      // saucer
    const band = torus(2.18, 0.16, M.stripeRed, 0, 1.5, 0);
    band.rotation.x = Math.PI / 2; cup.add(band);
    for (let i = 0; i < 5; i++) { // steam puffs, translucent, no shadow
      const puff = ell(sphere(0.85 + i * 0.3, M.steam,
        Math.sin(i * 1.7) * 0.9, 4.3 + i * 1.15, Math.cos(i * 2.3) * 0.5, 12, 9), 1, 0.75, 1);
      puff.castShadow = false; puff.receiveShadow = false; cup.add(puff);
    }
  }
  // giant cigarette billboard on the east tower: white tube, tan filter,
  // glowing ember tip, mounted diagonally over the street
  {
    const cig = group(46.2, 13.5, 2); cig.rotation.set(0, 0.5, 1.12); st.add(cig);
    cig.add(cyl(0.85, 0.85, 7.5, M.paper, 0, 0, 0, 18));
    cig.add(cyl(0.87, 0.87, 2.4, std(0xc89858, 0.8), 0, -4.9, 0, 18)); // filter
    cig.add(cyl(0.86, 0.86, 0.5, M.ash, 0, 3.95, 0, 18));
    const ember = cyl(0.8, 0.84, 0.45,
      std(0x571c08, 0.6, { emissive: 0xff5a12, emissiveIntensity: 2.0 }), 0, 4.35, 0, 18);
    ember.castShadow = false; cig.add(ember);
    for (const s of [-1, 1]) // support struts back to the facade
      tube(46.2, 13.5 + s * 2.6, 2 + s * 1.4, 47.2, 12 + s * 3.4, 2 + s * 2.2, 0.09, M.darkMetal);
  }

  // ---------- elevated expressway across the east flank (deck y=13.2) ----------
  // 桥面抬到 Boss 头顶之上(净空>12m): Boss/玩家/小弟都能从桥下过不穿模;
  // 桥墩带 boss 标记进 Boss 碰撞/寻路(此前 r1.15 被 largeOnly 过滤, Boss 直接穿墩)。
  {
    const deckY = 13.2, zc = 21;
    const deck = rbox(62, 0.85, 10.5, 0.12, M.conc, 55, deckY, zc); st.add(deck);
    st.add(bbox(62, 0.14, 9.2, M.asphalt2, 55, deckY + 0.5, zc));      // road surface
    for (const s of [-1, 1]) { // guardrails + posts
      st.add(bbox(62, 0.55, 0.32, M.steel, 55, deckY + 1.05, zc + 4.95 * s));
      st.add(bbox(62, 0.18, 0.5, M.conc, 55, deckY + 0.62, zc + 4.95 * s));
    }
    for (let x = 28; x <= 84; x += 7) // lane dashes on deck
      st.add(flat(bbox(2.6, 0.05, 0.3, M.lineWorn, x, deckY + 0.6, zc)));
    for (const px of [32, 48, 64, 79]) { // pillar pairs + cross beam
      for (const s of [-1, 1]) {
        st.add(cyl(0.85, 1.05, deckY, M.conc, px, deckY / 2, zc + 3.4 * s, 14));
        st.add(rbox(2.4, 0.7, 2.4, 0.1, M.conc, px, 0.35, zc + 3.4 * s));
        colCirc(px, zc + 3.4 * s, 1.15, deckY, { boss: true });
      }
      st.add(bbox(1.7, 1.0, 9.6, M.conc, px, deckY - 0.95, zc));
      // nicotine/coffee stain streaks on pillars
      st.add(flat(rbox(0.5, deckY - 1.4, 0.08, 0.02, M.stain, px, deckY / 2, zc + 3.4 - 1.0)));
    }
    // broken west end: 断板落地成实体(用户:没有实体卡 Boss)。板体降到低端触地,
    // 板下填瓦砾堆, 碰撞=整块板 footprint(此前只有中线 r1.5 圆链: 两侧可穿、
    // 且 r<=1.6 被 Boss largeOnly 过滤, Boss 无视整块板)。Boss 寻路绕板南北两端。
    const slab = rbox(9, 0.8, 10.5, 0.12, M.conc, 20.5, 3.15, zc);
    slab.rotation.z = 0.52; st.add(slab);
    const slabTop = bbox(9, 0.14, 9.2, M.asphalt2, 20.5, 3.6, zc);
    slabTop.rotation.z = 0.52; st.add(slabTop);
    for (let i = 0; i < 16; i++) { // 板下/板边瓦砾, 实体感与碰撞范围一致
      const s = 0.7 + rnd() * 1.1;
      const rock = ell(sphere(s, M.rock, 16.8 + rnd() * 7.6, s * 0.32, zc - 4.6 + rnd() * 9.2, 9, 7),
        1.3, 0.62, 1.0);
      rock.rotation.y = rnd() * 3; st.add(rock); }
    for (let i = 0; i < 7; i++)
      tube(24.2, deckY - 0.3, zc - 4.4 + i * 1.45, 23.4 - rnd() * 0.8,
        5.6 - rnd() * 1.2, zc - 4.4 + i * 1.45, 0.045, M.rust, 6);
    colBox(20.5, zc, 4.6, 5.3, 5.2); // 断板整块 footprint: 玩家/小弟/Boss 都不能穿
    slogan('咖啡街', 40, deckY - 1.9, zc - 5.35, 12, Math.PI, 'sign');
    slogan('打倒咖啡博士', 66, deckY - 1.9, zc + 5.35, 16, 0, 'banner');
  }

  // ---------- perimeter: construction hoarding + poster boards ----------
  // (city edge, not the stage-1 brick wall; towers/backdrop rise behind it)
  function hoarding(x1, z1, x2, z2) {
    const len = Math.hypot(x2 - x1, z2 - z1), ry = Math.atan2(x2 - x1, z2 - z1);
    const n = Math.floor(len / 5.6);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
      const panel = bbox(5.5, 3.3, 0.16,
        i % 3 === 0 ? M.woodDark : i % 3 === 1 ? M.steel : M.plasterB, x, 1.65, z);
      panel.rotation.y = ry + Math.PI / 2; st.add(panel);
      const post = cyl(0.09, 0.11, 3.7, M.darkMetal,
        x1 + (x2 - x1) * (i / n), 1.85, z1 + (z2 - z1) * (i / n), 8);
      st.add(post);
    }
  }
  hoarding(-84.5, -84.5, 84.5, -84.5);
  hoarding(-84.5, 84.5, -84.5, -84.5);
  hoarding(84.5, -84.5, 84.5, 84.5);
  hoarding(-84.5, 84.5, -13, 84.5); hoarding(15, 84.5, 84.5, 84.5); // south entrance gap
  slogan('人民咖啡店', 1, 5.6, 84.2, 17, Math.PI, 'sign');
  slogan('打倒暴君', -34, 2.1, 84.25, 14, Math.PI, 'banner');
  slogan('为人民服务', 44, 2.1, 84.25, 14, Math.PI, 'wall');
  slogan('抓革命促生产', -84.25, 2.1, -6, 15, Math.PI / 2, 'wall');
  slogan('星星之火可以燎原', 84.25, 2.1, -34, 15, -Math.PI / 2, 'banner');

  // ---------- backdrop skyline beyond the hoarding (no colliders) ----------
  function backdropTower(x, z, w, d, h, mat, face) {
    const g = group(x, 0, z); st.add(g);
    g.add(rbox(w, h, d, 0.15, mat, 0, h / 2, 0));
    g.add(bbox(w + 0.5, 0.6, d + 0.5, M.conc, 0, h + 0.2, 0));
    const fw = (face === 'S' || face === 'N') ? w : d;
    const cols = Math.max(3, Math.floor(fw / 3.6));
    for (let row = 0; 6 + row * 4.2 < h - 1; row++)
      for (let ci = 0; ci < cols; ci++) {
        if ((row * 7 + ci * 3 + Math.round(x)) % 4 === 0) continue;
        const along = -fw / 2 + (ci + 0.5) * (fw / cols);
        const [wx, wz] = facePoint(0, 0, w, d, face, along, 0.08);
        const win = flat(mesh(new THREE.PlaneGeometry(1.6, 2.2),
          (row + ci) % 5 === 0 ? M.glassLit : M.glass, wx, 6 + row * 4.2, wz));
        win.rotation.y = FACE_RY[face]; g.add(win);
      }
    if (h > 30) g.add(cyl(0.06, 0.1, 7, M.darkMetal, w * 0.3, h + 3.8, 0, 8));
  }
  backdropTower(-70, -108, 34, 22, 42, M.plasterC, 'S');
  backdropTower(-18, -112, 30, 22, 30, M.brickB, 'S');
  backdropTower(34, -110, 36, 22, 46, M.plasterA, 'S');
  backdropTower(84, -104, 30, 22, 36, M.brickA, 'S');
  backdropTower(-110, -56, 22, 36, 38, M.brickA, 'E');
  backdropTower(-112, 6, 22, 34, 28, M.plasterB, 'E');
  backdropTower(-108, 64, 22, 32, 40, M.plasterC, 'E');
  backdropTower(110, -48, 22, 36, 44, M.plasterB, 'W');
  backdropTower(112, 18, 22, 34, 32, M.brickB, 'W');
  backdropTower(108, 76, 22, 30, 38, M.plasterA, 'W');
  backdropTower(-56, 110, 36, 22, 34, M.brickA, 'N');
  backdropTower(6, 114, 32, 22, 44, M.plasterC, 'N');
  backdropTower(66, 110, 34, 22, 30, M.plasterB, 'N');
  // distant factory chimneys with smoke-stained caps
  for (const [x, z, h] of [[-92, -88, 44], [96, -84, 50], [-96, 34, 40], [94, 52, 42]]) {
    st.add(cyl(2.2, 3.2, h, M.brickB, x, h / 2, z, 16));
    const cap = torus(2.35, 0.35, M.conc, x, h, z);
    cap.rotation.x = Math.PI / 2; st.add(cap);
  }

  // ---------- abandoned vehicles (own placements; game.js midfield cars
  // at (+-18, 20/10/-14/-24) and drums/sacks at x=+-23..25 are avoided) ----
  const carMats = [std(0x5e6a72, 0.45, { metalness: 0.55, envMapIntensity: 0.7 }),
    std(0x7a4636, 0.55, { metalness: 0.4, envMapIntensity: 0.55 }),
    std(0x46525e, 0.5, { metalness: 0.5, envMapIntensity: 0.6 }),
    std(0x8a7a4a, 0.6, { metalness: 0.35, envMapIntensity: 0.5 }),
    std(0x4a5a4a, 0.55, { metalness: 0.4, envMapIntensity: 0.5 })];
  function wheels(g, w, len, r) {
    for (const [wx, wz] of [[-w / 2, len * 0.34], [w / 2, len * 0.34],
        [-w / 2, -len * 0.34], [w / 2, -len * 0.34]]) {
      const wh = cyl(r, r, 0.3, M.trash, wx, r, wz, 14);
      wh.rotation.z = Math.PI / 2; g.add(wh);
      const hub = cyl(r * 0.45, r * 0.45, 0.34, M.steel, wx, r, wz, 10);
      hub.rotation.z = Math.PI / 2; g.add(hub);
    }
  }
  function car(x, z, ry, ci, opts = {}) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const body = carMats[ci % carMats.length];
    g.add(rbox(1.95, 0.72, 4.6, 0.16, body, 0, 0.72, 0));
    g.add(rbox(1.78, 0.68, 2.35, 0.2, M.glass, 0, 1.38, -0.18));
    g.add(rbox(1.86, 0.14, 2.5, 0.06, body, 0, 1.76, -0.18));
    g.add(rbox(2.0, 0.3, 0.35, 0.08, M.darkMetal, 0, 0.42, 2.32));
    g.add(rbox(2.0, 0.3, 0.35, 0.08, M.darkMetal, 0, 0.42, -2.32));
    for (const s of [-1, 1]) {
      const hl = flat(sphere(0.15, opts.lightsOn ? M.glassLit : M.glassBroken,
        0.68 * s, 0.82, 2.3, 10, 8));
      g.add(hl);
      g.add(flat(rbox(0.34, 0.16, 0.08, 0.03, M.stripeRed, 0.68 * s, 0.85, -2.34)));
    }
    wheels(g, 1.95, 4.6, 0.42);
    if (opts.taxi) {
      g.add(rbox(0.95, 0.34, 0.5, 0.06, M.glassLit, 0, 2.02, -0.18));
      for (const s of [-1, 1])
        g.add(flat(rbox(0.06, 0.34, 4.2, 0.02, M.stripeCream, 1.0 * s, 0.78, 0)));
    }
    if (opts.openDoor) {
      const door = rbox(0.08, 0.95, 1.15, 0.03, body, 1.45, 0.95, 0.55);
      door.rotation.y = -0.85; g.add(door);
    }
    if (opts.sacks) for (let i = 0; i < 3; i++)
      g.add(ell(sphere(0.5, i % 2 ? M.sack : M.sackDark,
        (i - 1) * 0.55, 2.05, -0.5 + (i % 2) * 0.7, 12, 9), 1.1, 0.65, 0.9));
    colChain(x, z, ry, 2.5, 1.18, 1.85, 3);
    return g;
  }
  function truck(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(rbox(2.5, 2.9, 4.6, 0.08, M.plasterB, 0, 2.15, -1.15));       // cargo box
    g.add(rbox(2.54, 0.5, 4.64, 0.05, M.stripeRed, 0, 3.15, -1.15));
    g.add(rbox(2.35, 1.75, 1.9, 0.14, carMats[2], 0, 1.35, 2.25));      // cab
    g.add(rbox(2.1, 0.85, 0.12, 0.05, M.glass, 0, 1.85, 3.22));
    g.add(rbox(2.45, 0.4, 0.3, 0.06, M.darkMetal, 0, 0.45, 3.25));
    for (const s of [-1, 1]) {
      const signP = flat(mesh(new THREE.PlaneGeometry(3.4, 1.15), M.paper,
        1.28 * s, 2.3, -1.15));
      signP.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2; g.add(signP);
      g.add(ell(sphere(0.55, M.sack, 0.6 * s, 0.55, -3.9, 12, 9), 1.1, 0.7, 0.9));
    }
    wheels(g, 2.4, 7.4, 0.55);
    colChain(x, z, ry, 4.6, 1.42, 3.7, 4);
    return g;
  }
  function bus(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(rbox(2.75, 2.5, 10.5, 0.22, std(0x6a7a72, 0.5,
      { metalness: 0.45, envMapIntensity: 0.6 }), 0, 1.85, 0));
    g.add(rbox(2.8, 0.55, 10.54, 0.08, M.stripeCream, 0, 0.95, 0));
    for (const s of [-1, 1]) {
      const band = flat(mesh(new THREE.PlaneGeometry(9.2, 1.05), M.glass,
        1.4 * s, 2.45, 0));
      band.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2; g.add(band);
      for (let i = 0; i < 6; i++)
        g.add(rbox(0.08, 1.1, 0.14, 0.03, M.darkMetal, 1.42 * s, 2.45, -3.9 + i * 1.56));
    }
    const shield = flat(mesh(new THREE.PlaneGeometry(2.3, 1.25), M.glassBroken, 0, 2.4, 5.28));
    g.add(shield);
    g.add(rbox(2.2, 0.5, 0.1, 0.04, M.paper, 0, 3.35, 5.28));           // route board
    wheels(g, 2.7, 10.5, 0.58);
    colChain(x, z, ry, 7.6, 1.5, 3.2, 5);
    return g;
  }
  car(9, 38, 0.2, 0, { openDoor: true });
  car(-11, 24, -0.15, 1, { sacks: true });
  car(12, -6, 0.35, 2, {});
  car(-12, -18, -0.3, 3, { openDoor: true });
  car(13, 42, -0.22, 4, { taxi: true, lightsOn: true });
  car(-34, 46, 0.06, 2, {});
  car(35, 47, -0.05, 1, { sacks: true });
  car(-70, -16, 0.12, 0, {});          // behind west wing alley
  car(72, 58, -0.08, 3, { taxi: true }); // behind east wing alley
  truck(-36, 8, 0.08);                 // west flank lane, passable both sides
  truck(70, -34, -0.06);               // behind east wing
  bus(38, -30, -0.1);                  // east flank lane, passable west side
  { // overturned car at the plaza edge, wheels up, door torn off
    const g = car(-8, -30, 0.7, 1, {});
    g.rotation.z = 1.32; g.position.y = 0.95;
    const door = rbox(0.08, 0.95, 1.15, 0.03, carMats[1], -5.6, 0.5, -27.6);
    door.rotation.set(0.4, 0.7, 1.1); st.add(door);
  }
  // scooters / bicycles leaning at curbs
  function scooter(x, z, ry, ci) {
    const g = group(x, 0, z); g.rotation.y = ry; g.rotation.z = 0.14; st.add(g);
    g.add(ell(sphere(0.42, carMats[ci % 5], 0, 0.62, 0.25, 12, 9), 0.62, 0.85, 1.5));
    g.add(rbox(0.42, 0.18, 0.95, 0.07, M.trash, 0, 0.92, -0.35));
    g.add(cyl(0.035, 0.045, 0.85, M.steel, 0, 1.05, 0.72, 8));
    const bar = cyl(0.03, 0.03, 0.62, M.darkMetal, 0, 1.48, 0.72, 8);
    bar.rotation.z = Math.PI / 2; g.add(bar);
    for (const wz of [0.78, -0.72]) {
      const wh = cyl(0.3, 0.3, 0.12, M.trash, 0, 0.3, wz, 12);
      wh.rotation.z = Math.PI / 2; g.add(wh);
    }
    colChain(x, z, ry, 0.9, 0.5, 1.5, 2);
  }
  scooter(-7.5, 36, 0.4, 1); scooter(11.5, 12, -0.3, 2);
  scooter(-15, -10, 0.9, 3); scooter(30, 40, 0.15, 0);
  scooter(-38, -28, -0.5, 4);

  // ---------- cafe terraces: tables, chairs, umbrellas, menu boards ------
  function terrace(cx, cz, n, ry) {
    for (let i = 0; i < n; i++) {
      const tx = cx + Math.cos(ry) * (i - (n - 1) / 2) * 3.1;
      const tz = cz - Math.sin(ry) * (i - (n - 1) / 2) * 3.1;
      st.add(cyl(0.72, 0.72, 0.07, M.paper, tx, 0.78, tz, 16));
      st.add(cyl(0.05, 0.07, 0.78, M.darkMetal, tx, 0.39, tz, 8));
      st.add(cyl(0.16, 0.11, 0.2, M.stripeCream, tx + 0.3, 0.92, tz + 0.15, 10)); // cup
      st.add(cyl(0.13, 0.13, 0.03, M.bean, tx + 0.3, 1.0, tz + 0.15, 10));
      for (const s of [-1, 1]) {
        const chx = tx + Math.cos(ry + Math.PI / 2) * 1.05 * s;
        const chz = tz - Math.sin(ry + Math.PI / 2) * 1.05 * s;
        const seat = bbox(0.52, 0.07, 0.52, M.woodDark, chx, 0.48, chz);
        seat.rotation.y = ry; st.add(seat);
        const back = bbox(0.52, 0.62, 0.06, M.woodDark,
          chx + Math.cos(ry + Math.PI / 2) * 0.26 * s, 0.82,
          chz - Math.sin(ry + Math.PI / 2) * 0.26 * s);
        back.rotation.y = ry; st.add(back);
        st.add(cyl(0.035, 0.035, 0.48, M.darkMetal, chx, 0.24, chz, 6));
      }
      if (i % 2 === 0) { // umbrella
        st.add(cyl(0.04, 0.05, 2.7, M.woodDark, tx, 1.35, tz, 8));
        const umb = mesh(new THREE.ConeGeometry(1.65, 0.62, 10),
          i % 4 === 0 ? M.awningA : M.awningB, tx, 2.72, tz);
        umb.rotation.z = 0.07; st.add(umb);
      }
      colCirc(tx, tz, 0.82, 1.0);
    }
    // A-frame menu board at the terrace edge
    const mx = cx + Math.cos(ry) * n * 1.7, mz = cz - Math.sin(ry) * n * 1.7;
    const board = bbox(0.95, 1.35, 0.07, M.woodDark, mx, 0.68, mz);
    board.rotation.set(0.22, ry, 0); st.add(board);
    slogan('今日浓缩', mx, 0.72, mz, 0.85, ry, 'board');
    colCirc(mx, mz, 0.55, 1.35);
  }
  terrace(-10.5, 54, 3, Math.PI / 2);
  terrace(11.5, 52, 2, Math.PI / 2);
  terrace(-40, 42, 3, Math.PI / 2);
  terrace(42.5, 36, 3, Math.PI / 2);
  terrace(-40, -16, 2, Math.PI / 2);
  terrace(42, -18, 2, Math.PI / 2);

  // ---------- street furniture & cover -----------------------------------
  function dumpster(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(rbox(2.5, 1.35, 1.45, 0.06, M.dumpsterGreen, 0, 0.78, 0));
    const lid = rbox(2.54, 0.12, 1.5, 0.04, M.darkMetal, 0, 1.62, -0.32);
    lid.rotation.x = -0.38; g.add(lid);
    for (let i = 0; i < 4; i++)
      g.add(ell(sphere(0.42, M.trashBag, -0.85 + i * 0.58, 1.5, 0.25, 11, 8), 1, 0.75, 1));
    for (const s of [-1, 1])
      g.add(ell(sphere(0.5, M.trashBag, 1.55 * s, 0.38, 0.75, 11, 8), 1, 0.78, 1));
    colChain(x, z, ry + Math.PI / 2, 1.3, 1.02, 1.7, 3);
  }
  dumpster(-30, 48, 0.3); dumpster(28, 36, -0.4); dumpster(-30, -2, 0.9);
  dumpster(18, -34, 0.2); dumpster(-38, -34, -0.7); dumpster(42, 12, 0.1);
  dumpster(-44, 28, 1.2); dumpster(72, 22, 0.5); dumpster(-72, 52, -0.3);

  function kiosk(x, z, ry, sign) { // newsstand / cigarette kiosk
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(bbox(3.4, 2.5, 2.6, M.woodDark, 0, 1.25, 0));
    g.add(bbox(3.9, 0.16, 3.1, M.rust, 0, 2.85, 0));
    const win = flat(mesh(new THREE.PlaneGeometry(2.9, 1.25), M.glassLit, 0, 1.75, 1.32));
    g.add(win);
    g.add(bbox(3.2, 0.12, 0.7, M.wood, 0, 1.02, 1.55));                // counter
    for (let i = 0; i < 5; i++) // cigarette packs / magazines on counter
      g.add(rbox(0.34, 0.5, 0.1, 0.02, i % 2 ? M.stripeRed : M.paper,
        -1.15 + i * 0.58, 1.34, 1.55));
    colBox(x, z, 1.95, 1.6, 3.0);
    slogan(sign, x + Math.sin(ry) * 1.38, 2.62, z + Math.cos(ry) * 1.38, 3.2, ry, 'sign');
  }
  kiosk(-13, 8, 0.35, '香烟报刊');
  kiosk(16, 26, -0.5, '咖啡外卖');
  kiosk(-30, -38, 0.9, '烟酒茶');

  function phoneBooth(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    for (const [px, pz] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]])
      g.add(rbox(0.13, 2.6, 0.13, 0.03, M.stripeRed, px, 1.3, pz));
    g.add(rbox(1.45, 0.22, 1.45, 0.06, M.stripeRed, 0, 2.72, 0));
    g.add(rbox(1.3, 0.35, 1.3, 0.05, M.paper, 0, 2.42, 0));
    for (const s of [-1, 1]) {
      const gl = flat(mesh(new THREE.PlaneGeometry(1.05, 1.9), M.glass, 0.58 * s, 1.35, 0));
      gl.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2; g.add(gl);
    }
    const glB = flat(mesh(new THREE.PlaneGeometry(1.05, 1.9), M.glass, 0, 1.35, -0.58));
    glB.rotation.y = Math.PI; g.add(glB);
    g.add(rbox(0.5, 0.75, 0.22, 0.04, M.darkMetal, 0, 1.5, -0.42));      // phone box
    colCirc(x, z, 0.92, 2.85);
  }
  phoneBooth(10, 26, -0.3); phoneBooth(-15, -23, 0.6); phoneBooth(38, 54, 0.1);

  function busStop(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    for (const s of [-1, 1]) {
      g.add(cyl(0.07, 0.09, 2.9, M.darkMetal, 2.3 * s, 1.45, -0.75, 9));
      colCirc(x + Math.cos(ry) * 2.3 * s + Math.sin(ry) * -0.75,
        z - Math.sin(ry) * 2.3 * s + Math.cos(ry) * -0.75, 0.3, 2.9);
    }
    g.add(bbox(5.4, 0.14, 2.1, M.rust, 0, 2.95, 0));
    const back = flat(mesh(new THREE.PlaneGeometry(5.2, 1.9), M.glass, 0, 1.55, -0.78));
    g.add(back);
    g.add(bbox(4.6, 0.12, 0.55, M.wood, 0, 0.62, -0.45));              // bench
    g.add(rbox(1.15, 1.7, 0.1, 0.03, M.paper, -1.9, 1.6, -0.72));       // poster
    colChain(x, z, ry + Math.PI / 2, 3.6, 0.62, 1.1, 3);
    slogan('咖啡街站', x + Math.sin(ry) * 0.2, 3.35, z + Math.cos(ry) * 0.2, 3.4, ry, 'sign');
  }
  busStop(-9, 32, 0.5); busStop(15, 15.5, Math.PI);
  busStop(-38, 18, Math.PI / 2);

  function posterColumn(x, z) { // cylindrical advertising column
    st.add(cyl(0.95, 1.05, 3.6, M.plasterB, x, 1.8, z, 18));
    st.add(mesh(new THREE.ConeGeometry(1.25, 0.85, 18), M.rust, x, 4.0, z));
    st.add(cyl(1.12, 1.2, 0.4, M.conc, x, 0.2, z, 18));
    slogan('香烟广告', x, 2.75, z + 1.02, 1.9, 0, 'banner');
    slogan('咖啡博士', x + 1.02, 1.7, z, 1.9, Math.PI / 2, 'sign');
    slogan('人民万岁', x, 2.75, z - 1.02, 1.9, Math.PI, 'wall');
    slogan('打倒暴君', x - 1.02, 1.7, z, 1.9, -Math.PI / 2, 'banner');
    colCirc(x, z, 1.22, 3.8);
  }
  posterColumn(-8, 40); posterColumn(14, 2);
  posterColumn(-19, -33); posterColumn(30, 48);

  function marketStall(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(bbox(3.6, 1.05, 1.7, M.wood, 0, 0.55, 0));
    for (const [px, pz] of [[-1.7, -0.8], [1.7, -0.8], [-1.7, 0.8], [1.7, 0.8]])
      g.add(cyl(0.055, 0.07, 2.9, M.darkMetal, px, 1.45, pz, 8));
    const canopy = bbox(4.1, 0.1, 2.5, M.awningB, 0, 2.95, 0);
    canopy.rotation.x = 0.16; g.add(canopy);
    for (let i = 0; i < 6; i++)
      g.add(ell(sphere(0.34, i % 2 ? M.sack : M.bean,
        -1.4 + (i % 3) * 1.35, 1.28, (i < 3 ? -0.4 : 0.45), 11, 8), 1.15, 0.62, 0.95));
    colChain(x, z, ry + Math.PI / 2, 2.4, 1.05, 1.6, 3);
  }
  marketStall(-38, 32, 0.4); marketStall(40, 52, -0.3);
  marketStall(-44, -30, 1.1); marketStall(44, -40, -0.8);

  function planter(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(bbox(3.1, 0.85, 1.25, M.conc, 0, 0.43, 0));
    g.add(bbox(2.9, 0.22, 1.05, M.bean, 0, 0.9, 0));                    // soil
    for (let i = 0; i < 7; i++) { // dead shrubs / weeds
      const sx = -1.25 + i * 0.42;
      const bush = ell(sphere(0.34, i % 2 ? M.weed : M.leafDead, sx, 1.22, 0, 10, 8),
        1.1, 0.85, 0.95);
      g.add(bush);
      tube(x + Math.cos(ry) * sx, 0.95, z - Math.sin(ry) * sx,
        x + Math.cos(ry) * (sx + 0.24), 1.75, z - Math.sin(ry) * (sx + 0.24),
        0.03, M.bark, 6);
    }
    colChain(x, z, ry + Math.PI / 2, 1.9, 0.85, 1.25, 3);
  }
  planter(-6, 46, 0.2); planter(8, 20, -0.4); planter(-10, -8, 0.3);
  planter(12, -26, -0.2); planter(-29, 24, 0.8); planter(30, -10, -0.7);
  planter(-16, 60, 0.1); planter(18, 62, -0.15);

  function barrier(x, z, ry) { // concrete road barrier, red stripe
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(rbox(2.8, 1.02, 0.55, 0.15, M.conc, 0, 0.53, 0));
    g.add(rbox(2.9, 0.16, 0.78, 0.06, M.conc, 0, 0.08, 0));
    g.add(rbox(2.82, 0.17, 0.57, 0.05, M.stripeRed, 0, 0.86, 0));
    colChain(x, z, ry + Math.PI / 2, 1.8, 0.72, 1.08, 3);
  }
  barrier(7, 30, -0.4); barrier(-8, 14, 0.3); barrier(9, -18, -0.2);
  barrier(-14, -36, 0.15); barrier(15, -40, -0.1); barrier(-32, 36, 0.7);
  barrier(32, 26, -0.6); barrier(-32, -24, 1.0); barrier(31, -36, 0.5);
  barrier(-44, 52, 0.2); barrier(46, 60, -0.3);

  function crateStack(x, z, ry) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(rbox(1.2, 1.2, 1.2, 0.05, M.wood, 0, 0.6, 0));
    g.add(rbox(0.95, 0.95, 0.95, 0.05, M.woodDark, 1.0, 0.48, 0.4));
    const top = rbox(0.88, 0.88, 0.88, 0.05, M.wood, -0.12, 1.66, -0.05);
    top.rotation.y = 0.4; g.add(top);
    g.add(ell(sphere(0.52, M.sack, 0.35, 1.35, 0.55, 12, 9), 1.15, 0.68, 0.9));
    colCirc(x, z, 1.38, 2.15);
  }
  crateStack(-17, 42, 0.4); crateStack(19, 34, -0.3); crateStack(-19, -2, 0.9);
  crateStack(21, -14, 0.2); crateStack(-40, 62, 1.1); crateStack(44, -8, -0.8);
  crateStack(-46, -40, 0.3); crateStack(62, 44, -0.5); crateStack(-66, 28, 0.7);

  function sackStack(x, z, ry) {
    const c = Math.cos(ry), s = Math.sin(ry);
    const at = (dx, dy, dz, mat) => st.add(ell(sphere(0.62, mat,
      x + dx * c + dz * s, dy, z - dx * s + dz * c, 11, 8), 1.15, 0.72, 0.88));
    at(-0.75, 0.42, 0, M.sack); at(0.75, 0.42, 0.1, M.sackDark); at(0, 0.42, -0.75, M.sack);
    at(-0.4, 1.16, -0.2, M.sackDark); at(0.45, 1.16, -0.15, M.sack);
    at(0, 1.88, -0.25, M.sackDark);
    for (let i = 0; i < 6; i++) // spilled beans
      st.add(flat(ell(sphere(0.14, M.bean, x + (rnd() - 0.5) * 2.4, 0.09,
        z + 1.2 + rnd() * 0.8, 9, 7), 0.85, 0.55, 1.2)));
    colCirc(x, z, 1.5, 2.25);
  }
  sackStack(-16, 44, 0.4); sackStack(17, 33, -0.5); sackStack(-17, -4, 0.9);
  sackStack(20, -40, -0.3); sackStack(-36, -44, 1.1); sackStack(46, 44, -0.9);
  sackStack(-66, -34, 0.6); sackStack(68, 8, -0.4);

  function roasterDrum(x, z, ry) { // small street roaster (midfield drums are bigger)
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    for (const s of [-1, 1]) g.add(rbox(0.26, 1.35, 1.55, 0.06, M.darkMetal, 1.4 * s, 0.68, 0));
    const drum = cyl(1.12, 1.12, 2.8, M.copper, 0, 1.68, 0, 22);
    drum.rotation.z = Math.PI / 2; g.add(drum);
    for (const dx of [-0.95, 0, 0.95]) {
      const rib = torus(1.14, 0.06, M.brass, dx, 1.68, 0);
      rib.rotation.y = Math.PI / 2; g.add(rib);
    }
    g.add(cyl(0.18, 0.26, 1.5, M.rust, -1.0, 3.2, 0, 11));
    g.add(cyl(0.9, 0.72, 0.3, M.darkMetal, 0, 0.5, 1.95, 18));          // cooling tray
    g.add(cyl(0.82, 0.82, 0.09, M.bean, 0, 0.66, 1.95, 18));
    colChain(x, z, ry + Math.PI / 2, 2.2, 1.35, 2.9, 3);
  }
  roasterDrum(-15, 12, 0.5); roasterDrum(15, -16, -0.6);
  roasterDrum(-42, -44, 1.0); roasterDrum(58, -40, -0.4);

  // scaffolding against two facades: poles, planks, diagonal braces
  function scaffolding(x, z, ry, len, levels) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    const n = Math.floor(len / 2.6);
    for (let i = 0; i <= n; i++) {
      const px = -len / 2 + i * (len / n);
      for (const pz of [-0.75, 0.75]) {
        g.add(cyl(0.06, 0.07, levels * 2.7, M.steel, px, levels * 1.35, pz, 8));
        colCirc(x + Math.cos(ry) * px + Math.sin(ry) * pz,
          z - Math.sin(ry) * px + Math.cos(ry) * pz, 0.3, levels * 2.7);
      }
    }
    for (let lv = 1; lv <= levels; lv++) {
      g.add(bbox(len, 0.09, 1.7, M.wood, 0, lv * 2.7, 0));
      g.add(bbox(len, 0.06, 0.06, M.steel, 0, lv * 2.7 + 0.95, 0.78));
      g.add(bbox(len, 0.06, 0.06, M.steel, 0, lv * 2.7 + 0.95, -0.78));
    }
    for (let i = 0; i < n; i += 2) { // braces
      const px = -len / 2 + i * (len / n);
      tube(x + Math.cos(ry) * px + Math.sin(ry) * 0.78, 0.2,
        z - Math.sin(ry) * px + Math.cos(ry) * 0.78,
        x + Math.cos(ry) * (px + len / n * 2) + Math.sin(ry) * 0.78, levels * 2.7,
        z - Math.sin(ry) * (px + len / n * 2) + Math.cos(ry) * 0.78, 0.04, M.steel, 6);
    }
  }
  scaffolding(-44.3, 12, Math.PI / 2, 15, 4);
  scaffolding(45.3, 4, Math.PI / 2, 13, 5);
  scaffolding(-30, -60.5, 0, 17, 3);

  // dead street trees in cracked planters
  function streetTree(x, z, s) {
    st.add(rbox(1.7, 0.55, 1.7, 0.06, M.conc, x, 0.28, z));
    const lean = (rnd() - 0.5) * 0.16;
    tube(x, 0.4, z, x + lean * 4, 3.6 * s, z + lean * 2, 0.21 * s, M.bark, 9);
    const topX = x + lean * 4, topY = 3.6 * s, topZ = z + lean * 2;
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + rnd() * 0.8, bl = (1.7 + rnd() * 1.3) * s;
      const ex = topX + Math.cos(a) * bl, ey = topY + (0.9 + rnd() * 0.9) * s,
        ez = topZ + Math.sin(a) * bl;
      tube(topX, topY - rnd() * 0.8, topZ, ex, ey, ez, 0.07 * s, M.bark, 7);
      tube(ex, ey, ez, ex + Math.cos(a + 0.6) * bl * 0.55, ey + 0.75 * s,
        ez + Math.sin(a + 0.6) * bl * 0.55, 0.035 * s, M.bark, 6);
      if (i % 2 === 0) st.add(ell(sphere(0.62 * s, M.leafDead, ex, ey + 0.25, ez, 10, 8),
        1.25, 0.62, 1.15));
    }
    colCirc(x, z, 0.95, 4.6 * s);
  }
  streetTree(-11, 44, 1.1); streetTree(11, 34, 1.0); streetTree(-12, 2, 1.2);
  streetTree(13, -14, 1.05); streetTree(-30, 40, 1.25); streetTree(30, 24, 1.15);
  streetTree(-38, -12, 1.1); streetTree(38, 2, 1.2); streetTree(-38, 58, 1.0);
  streetTree(40, 60, 1.15); streetTree(-70, 20, 1.3); streetTree(72, -8, 1.25);
  streetTree(-70, -38, 1.2); streetTree(72, 44, 1.1); streetTree(-16, -44, 1.0);
  streetTree(22, -48, 1.1);

  // ---------- lamps / traffic lights / power poles -----------------------
  const lampLights = [];
  function lamp(x, z, ry, real) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    g.add(cyl(0.07, 0.11, 5.4, M.darkMetal, 0, 2.7, 0, 10));
    g.add(cyl(0.2, 0.28, 0.55, M.conc, 0, 0.28, 0, 12));
    const arm = cyl(0.045, 0.045, 1.7, M.darkMetal, 0.75, 5.32, 0, 8);
    arm.rotation.z = Math.PI / 2 - 0.18; g.add(arm);
    g.add(rbox(0.85, 0.18, 0.42, 0.06, M.darkMetal, 1.55, 5.42, 0));
    g.add(flat(rbox(0.68, 0.08, 0.3, 0.03, M.bulb, 1.55, 5.32, 0)));
    colCirc(x, z, 0.36, 5.4);
    if (real) {
      const pl = new THREE.PointLight(0xffc890, 13, 26, 1.9); // 阴暗白天暖灯点缀
      pl.position.set(x + Math.cos(ry) * 1.55, 5.2, z - Math.sin(ry) * 1.55);
      root.add(pl); lampLights.push(pl);
    }
  }
  lamp(-9, 48, 0, false); lamp(10, 40, Math.PI, false);
  lamp(-10, 28, 0, true); lamp(11, 18, Math.PI, true);
  lamp(-9, 4, 0, false); lamp(10, -10, Math.PI, false);
  lamp(-8, -24, 0, false); lamp(12, -32, Math.PI, true);
  lamp(-38, 30, 0, false); lamp(38, 38, Math.PI, false);
  lamp(-38, -20, 0, true); lamp(38, -16, Math.PI, false);
  lamp(-72, 44, 0, false); lamp(72, 30, Math.PI, false);
  lamp(-72, -30, 0, false); lamp(72, -36, Math.PI, false);
  lamp(-20, 62, 0, false); lamp(24, 64, Math.PI, false);

  function trafficLight(x, z, ry, fallen) {
    const g = group(x, 0, z); g.rotation.y = ry; st.add(g);
    if (fallen) { g.rotation.z = 1.42; g.position.y = 0.35; }
    g.add(cyl(0.07, 0.1, 4.6, M.darkMetal, 0, 2.3, 0, 10));
    const arm = cyl(0.05, 0.05, 2.6, M.darkMetal, 1.2, 4.55, 0, 8);
    arm.rotation.z = Math.PI / 2; g.add(arm);
    g.add(rbox(0.52, 1.35, 0.42, 0.07, M.trash, 2.35, 3.85, 0));
    [M.trafficRed, M.trafficAmber, M.trafficGreen].forEach((tm, i) => {
      const dot = flat(sphere(0.15, tm, 2.35, 4.28 - i * 0.43, 0.23, 10, 8));
      g.add(dot);
    });
    colCirc(x, z, 0.36, fallen ? 0.8 : 4.6);
    if (fallen) colChain(x + Math.cos(ry) * 2.2, z - Math.sin(ry) * 2.2, ry, 2.6, 0.5, 0.8, 3);
  }
  trafficLight(-7, 32, 0.4, false); trafficLight(8, 16, -2.6, false);
  trafficLight(-6, -2, 0.9, false); trafficLight(16, -20, 0.3, true);

  // power poles with sagging cables along both flank lanes
  function powerLine(points) {
    for (const [x, z] of points) {
      st.add(cyl(0.13, 0.19, 8.6, M.woodDark, x, 4.3, z, 10));
      st.add(bbox(2.5, 0.14, 0.14, M.woodDark, x, 8.15, z));
      for (const s of [-1, 1])
        st.add(cyl(0.09, 0.11, 0.3, M.paper, x + 1.05 * s, 8.35, z, 8));
      colCirc(x, z, 0.4, 8.6);
    }
    for (let i = 0; i + 1 < points.length; i++) {
      const [x1, z1] = points[i], [x2, z2] = points[i + 1];
      for (const off of [-1.05, 1.05]) {
        const mx = (x1 + x2) / 2 + off, mz = (z1 + z2) / 2;
        tube(x1 + off, 8.42, z1, mx, 7.55, mz, 0.028, M.trash, 5);
        tube(mx, 7.55, mz, x2 + off, 8.42, z2, 0.028, M.trash, 5);
      }
    }
  }
  powerLine([[-40, 52], [-40, 28], [-40, 4], [-40, -20], [-40, -44]]);
  powerLine([[42, 54], [42, 30], [42, -2], [42, -26], [42, -48]]);

  // roadworks: cones, striped barriers, dug-up patch, steam vent
  function cone(x, z) {
    st.add(mesh(new THREE.ConeGeometry(0.34, 0.85, 12), M.coneOrange, x, 0.43, z));
    const band = torus(0.2, 0.055, M.paper, x, 0.48, z);
    band.rotation.x = Math.PI / 2; st.add(band);
    st.add(bbox(0.62, 0.07, 0.62, M.coneOrange, x, 0.04, z));
    colCirc(x, z, 0.38, 0.85);
  }
  for (const [x, z] of [[14, 14], [17.5, 17], [13, 20], [18, 24.5], [22, 15],
      [-6, -20], [-3, -17], [-9, -16.5], [4, 44], [7, 47.5]]) cone(x, z);
  disc(3.4, M.bean, -6, 0.06, -19, 0.8);       // dug-up coffee-dark earth
  disc(2.6, M.stain, 16, 0.06, 18, 0.85);
  for (let i = 0; i < 6; i++) { // steam puffs from a street grate
    const puff = ell(sphere(0.55 + i * 0.22, M.steam,
      -2 + Math.sin(i * 2.1) * 0.5, 0.7 + i * 0.85, 18 + Math.cos(i * 1.6) * 0.4, 11, 8),
      1, 0.8, 1);
    puff.castShadow = false; puff.receiveShadow = false; st.add(puff);
  }

  // ---------- pickups (separate groups, never merged) --------------------
  const ammoCrates = [
    buildAmmoCrate(-6, 44, 0.5), buildAmmoCrate(8, 47, -0.5),       // spawn
    buildAmmoCrate(-30, 30, 0.9), buildAmmoCrate(30, 12, -0.9),     // flanks
    buildAmmoCrate(-28, -16, 0.4), buildAmmoCrate(16, -30, -0.4),   // boss approach
  ];
  const explosives = [
    buildCoffeeTank(6, 34),           // ahead-right of spawn, visible
    buildCoffeeTank(-28, 18),         // west midfield
    buildCoffeeTank(28, -14),         // east midfield
    buildCoffeeTank(-13, -27),        // boss-area approach
  ];
  ammoCrates.forEach(c => root.add(c));
  explosives.forEach(e => root.add(e));

  // ---------- deterministic scatter: puddles, trash, rubble, weeds -------
  const keepOut = [[0, 50, 6.5], [0, -38, 11],
    ...ammoCrates.map(c => [c.position.x, c.position.z, 3.2]),
    ...explosives.map(e => [e.position.x, e.position.z, 3.2])];
  const hitsCollider = (x, z, pad) => colliders.some(c => c.r !== undefined
    ? Math.hypot(x - c.x, z - c.z) < c.r + pad
    : Math.abs(x - c.x) < c.hw + pad && Math.abs(z - c.z) < c.hd + pad);
  const clearSpot = (x, z, pad) =>
    !keepOut.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr) &&
    !hitsCollider(x, z, pad);
  // coffee-brown + rain puddles, oil slicks (flat, walkable)
  for (let i = 0, placed = 0; i < 160 && placed < 42; i++) {
    const x = (rnd() * 2 - 1) * 80, z = (rnd() * 2 - 1) * 80;
    if (colliders.some(c => c.hw !== undefined &&
        Math.abs(x - c.x) < c.hw && Math.abs(z - c.z) < c.hd)) continue;
    const mat = rnd() < 0.45 ? M.coffeePuddle : rnd() < 0.6 ? M.puddle : M.oil;
    disc(0.9 + rnd() * 2.1, mat, x, 0.055 + rnd() * 0.02, z, 0.6 + rnd() * 0.35);
    placed++;
  }
  for (let i = 0, placed = 0; i < 420 && placed < 130; i++) {
    const x = (rnd() * 2 - 1) * 81, z = (rnd() * 2 - 1) * 81;
    if (!clearSpot(x, z, 0.35)) continue;
    const k = rnd();
    if (k < 0.3) { // rubble chunk
      const s = 0.16 + rnd() * 0.34;
      const rock = ell(sphere(s, M.rock, x, s * 0.42, z, 9, 7), 1.1, 0.6, 0.85);
      rock.rotation.y = rnd() * 3; rock.castShadow = false; st.add(rock);
    } else if (k < 0.48) { // trash bag
      const bag = ell(sphere(0.34 + rnd() * 0.22, M.trashBag, x, 0.26, z, 10, 8), 1, 0.78, 1);
      bag.castShadow = false; st.add(bag);
    } else if (k < 0.64) { // weed tuft in the cracks
      for (let b = 0; b < 4; b++) {
        const blade = mesh(new THREE.ConeGeometry(0.05, 0.55 + rnd() * 0.5, 5),
          M.weed, x + (rnd() - 0.5) * 0.5, 0.32, z + (rnd() - 0.5) * 0.5);
        blade.rotation.set((rnd() - 0.5) * 0.5, 0, (rnd() - 0.5) * 0.5);
        blade.castShadow = false; st.add(blade);
      }
    } else if (k < 0.8) { // scattered papers / posters
      const p = plane(0.7 + rnd() * 0.6, 0.95 + rnd() * 0.5, M.paper, x, 0.075, z, rnd() * 3);
      p.rotation.x = -Math.PI / 2; p.receiveShadow = false;
    } else if (k < 0.92) { // cigarette butts + ash pile
      st.add(flat(ell(sphere(0.3 + rnd() * 0.25, M.ash, x, 0.07, z, 10, 7), 1.2, 0.32, 1)));
      for (let b = 0; b < 3; b++) {
        const butt = cyl(0.035, 0.035, 0.34, M.paper,
          x + (rnd() - 0.5) * 0.9, 0.06, z + (rnd() - 0.5) * 0.9, 7);
        butt.rotation.set(Math.PI / 2, 0, rnd() * 3); butt.castShadow = false; st.add(butt);
      }
    } else { // spilled coffee beans
      st.add(flat(ell(sphere(0.4 + rnd() * 0.4, M.bean, x, 0.1, z, 11, 8), 1.25, 0.42, 1)));
    }
    placed++;
  }
  // broken slabs leaning on facades / fallen sign boards
  for (const [x, z, ry] of [[-42, 36, 0.4], [44, 28, -0.5], [-42, -8, 1.1],
      [44, -24, 0.3], [-24, 62, 0.2], [28, 63, -0.4]]) {
    const slab = bbox(2.6, 3.4, 0.28, M.conc, x, 1.35, z);
    slab.rotation.set(0.42, ry, 0.08); st.add(slab);
    colCirc(x, z, 1.25, 2.4);
  }

  st.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  mergeByMaterial(st);
  return { group: root, explosives, ammoCrates, lampLights, colliders, bounds: 83.5 };
}
