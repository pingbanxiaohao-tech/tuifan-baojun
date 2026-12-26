// Stage 1 full map (176x176): abandoned slaughterhouse yard in daytime (no night).
// Player spawn z=50, boss spawn z=-38, slaughterhouse hall on the north
// edge (facade z=-58). Static geometry is merged by material; ammo crates
// and explosive barrels stay as separate groups so gameplay can hide /
// respawn them. Layout is fully deterministic (seeded scatter).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT, tex, pbr } from '../materials.js?v=20261226-1509';
import { sphere, cyl, lathe, ell, group, mesh, mergeByMaterial } from './helpers.js?v=20261226-1509';
import { distinctLayout } from './layouts.js?v=20261226-1509';

// Low-segment rounded box / torus: helpers' versions (seg 4 / 10x28) cost
// ~970 / ~560 tris each, too much for a whole 176 m map on a phone.
// Thin or very long pieces get seg 1, chunky cover pieces seg 2.
const rbox = (w, h, d, r, mat, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d,
  (Math.min(w, h, d) < 0.4 || Math.max(w, h, d) > 20) ? 1 : 2, r), mat, x, y, z);
const torus = (r, tube, mat, x, y, z, arc = Math.PI * 2) =>
  mesh(new THREE.TorusGeometry(r, tube, 8, r < 0.2 ? 14 : 22, arc), mat, x, y, z);

// deterministic PRNG for scatter props (same layout every load)
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function ham(scale, meat, darkMetal, wood) {
  const g = group();
  g.add(lathe([[0.02, -0.62], [0.20, -0.55], [0.30, -0.28], [0.31, 0.02],
    [0.24, 0.30], [0.13, 0.48], [0.05, 0.58]], meat, 0, 0, 0, 18));
  g.add(cyl(0.035, 0.045, 0.22, wood, 0, 0.66, 0, 10));            // bone/shank
  const hook = torus(0.09, 0.018, darkMetal, 0, 0.86, 0, Math.PI * 1.4);
  hook.rotation.z = Math.PI * 0.8; g.add(hook);
  g.scale.setScalar(scale);
  return g;
}

function barrel(mat, x, z, ry = 0) {
  const g = group(x, 0, z); g.rotation.y = ry;
  g.add(lathe([[0.02, 0], [0.30, 0.01], [0.335, 0.18], [0.345, 0.45],
    [0.335, 0.72], [0.30, 0.88], [0.02, 0.90]], mat, 0, 0, 0, 20));
  for (const y of [0.20, 0.45, 0.70]) {
    const rib = torus(0.348, 0.018, mat, 0, y, 0); rib.rotation.x = Math.PI / 2; g.add(rib);
  }
  return g;
}

// ---- explosive barrel: red drum, yellow hazard band, glowing diamond,
// red ground ring + light pillar (visible from spawn). radius/damage/hp
// are gameplay values read by the combat code.
let _exMats = null;
export function buildExplosiveBarrel(x, z) {
  if (!_exMats) _exMats = {
    red: new THREE.MeshStandardMaterial({ color: 0xb02418, roughness: 0.38,
      metalness: 0.35, envMapIntensity: 0.9 }),
    band: new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.45,
      emissive: 0x8a5c00, emissiveIntensity: 0.55 }),
    marker: new THREE.MeshStandardMaterial({ color: 0xffcf3d, emissive: 0xff9d00,
      emissiveIntensity: 2.6, roughness: 0.3 }),
    ring: new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true,
      opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }),
    pillar: new THREE.MeshBasicMaterial({ color: 0xff6a2a, transparent: true,
      opacity: 0.07, side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false }),
  };
  const g = barrel(_exMats.red, x, z);
  g.add(cyl(0.352, 0.352, 0.20, _exMats.band, 0, 0.45, 0, 20));
  const ring = mesh(new THREE.RingGeometry(0.85, 1.05, 40), _exMats.ring.clone(), 0, 0.03, 0);
  ring.rotation.x = -Math.PI / 2; ring.castShadow = false; ring.receiveShadow = false; g.add(ring);
  const pillar = mesh(new THREE.CylinderGeometry(0.32, 0.55, 7, 18, 1, true),
    _exMats.pillar, 0, 3.5, 0);
  pillar.castShadow = false; pillar.receiveShadow = false; pillar.name = 'explosivePillar';
  g.add(pillar);
  ring.userData.noMerge = true; // ring 材质逐桶克隆做呼吸动画, 不并
  mergeByMaterial(g); // 桶身+三道箍同材质 4→1, 整桶 7→4 网格(组身份/显隐不变)
  g.userData = { explosive: true, marker: null, ring, radius: 10, damage: 400, hp: 30 };
  return g;
}

// ---- ammo crate: army-green box, ammo label both sides, yellow ring.
let _ammoMats = null;
export function buildAmmoCrate(x, z, ry) {
  if (!_ammoMats) _ammoMats = {
    body: new THREE.MeshStandardMaterial({ map: tex('cloth', 1, 1),
      color: 0x9aa582, roughness: 0.8 }),
    lid: new THREE.MeshStandardMaterial({ color: 0x5c6647, roughness: 0.65 }),
    label: new THREE.MeshStandardMaterial({ map: tex('ammo_label'), roughness: 0.6 }),
    darkMetal: MAT.darkMetal, brass: MAT.brass, // 缓存: MAT getter 每次新材质会 defeat 合并
    ring: new THREE.MeshBasicMaterial({ color: 0xffc84d, transparent: true,
      opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }),
  };
  const g = group(x, 0, z); g.rotation.y = ry;
  g.add(rbox(1.4, 0.66, 0.9, 0.06, _ammoMats.body, 0, 0.33, 0));
  g.add(rbox(1.48, 0.15, 0.97, 0.05, _ammoMats.lid, 0, 0.72, 0));
  for (const s of [1, -1]) {
    const label = mesh(new THREE.PlaneGeometry(1.15, 0.55), _ammoMats.label, 0, 0.34, 0.455 * s);
    label.castShadow = false; if (s < 0) label.rotation.y = Math.PI; g.add(label);
  }
  for (const s of [-1, 1]) {
    const handle = torus(0.12, 0.024, _ammoMats.darkMetal, 0.74 * s, 0.4, 0, Math.PI);
    handle.rotation.set(0, Math.PI / 2, Math.PI / 2); g.add(handle);
  }
  for (let i = 0; i < 3; i++)   // loose shells on the lid
    g.add(cyl(0.035, 0.045, 0.22, _ammoMats.brass, -0.35 + i * 0.32, 0.9, 0.12 - i * 0.1, 10));
  const ring = mesh(new THREE.RingGeometry(1.05, 1.28, 40), _ammoMats.ring, 0, 0.03, 0);
  ring.rotation.x = -Math.PI / 2; ring.castShadow = false; ring.receiveShadow = false; g.add(ring);
  mergeByMaterial(g); // 标签/把手/散弹同材质合并, 整箱 10→6 网格(冷却显隐按组不变)
  g.userData = { ammoCrate: true };
  return g;
}

export function buildScene1() {
  const root = group();
  const st = group(); root.add(st);              // static, merged below
  const colliders = [];
  const rnd = mulberry32(20261214);

  // cached materials (MAT getters mint a new material per access, which
  // would defeat mergeByMaterial, so resolve each once here)
  const M = {
    ground: pbr('ground', { rx: 22, ry: 22, bump: 0.9, env: 0.2, color: 0x9a7f6e }),
    apron: pbr('ground', { rx: 40, ry: 40, bump: 0.6, env: 0.2, color: 0x6f6257 }),
    brick: pbr('brick', { rx: 8, ry: 2.4, bump: 1.2, color: 0xc08a76 }),
    brickBig: pbr('brick', { rx: 16, ry: 3.2, bump: 1.0, color: 0xbfae9f }),
    brickWall: pbr('brick', { rx: 28, ry: 1.6, bump: 0.9, color: 0xa8988a }),
    conc: MAT.concrete,
    avenue: pbr('concrete', { rx: 3, ry: 26, bump: 0.7, color: 0xa89a8c }),
    cross: pbr('concrete', { rx: 22, ry: 3, bump: 0.7, color: 0xaaa294 }),
    rust: MAT.rustMetal,
    wood: MAT.wood,
    glass: MAT.glassDark,
    darkMetal: MAT.darkMetal,
    meat: pbr('curedmeat', { rx: 1, ry: 1, bump: 0.25, env: 0.7 }),
    sandbag: MAT.sandbag,
    bulb: MAT.lampBulb,
    puddle: MAT.puddle,
    gold: MAT.gold,
    stripe: new THREE.MeshStandardMaterial({ color: 0xb03a24, roughness: 0.7 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x140d09, roughness: 1 }),
    glow: new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true,
      opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }),
    lineY: new THREE.MeshBasicMaterial({ color: 0xd8a83a, transparent: true,
      opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }),
    arenaRing: new THREE.MeshBasicMaterial({ color: 0xc23a22, transparent: true,
      opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
    rock: new THREE.MeshStandardMaterial({ color: 0x7d7468, roughness: 0.95, envMapIntensity: 0.25 }),
  };
  const flat = m => { m.castShadow = false; return m; };


  // ---------- 文革时期大字标语（场景美术，中英模式均保留中文）----------
  // 红底白字横幅 / 白墙红字刷字，做旧：褪色、污渍、雨痕。贴建筑墙面，
  // 不进战斗区、不遮挡视线。
  function slogan(text, x, y, z, w, ry, style) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192;
    const c = cv.getContext('2d');
    const red = style === 'banner';
    c.fillStyle = red ? '#a81e12' : '#ddd3bd'; c.fillRect(0, 0, 1024, 192);
    // aged: stains, streaks, fading patches (deterministic)
    let seed = text.length * 7919 + Math.round(x * 13 + z * 7);
    const rnd2 = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 260; i++) {
      c.fillStyle = `rgba(${red ? '60,18,10' : '120,104,80'},${0.05 + rnd2() * 0.13})`;
      c.fillRect(rnd2() * 1024, rnd2() * 192, 8 + rnd2() * 90, 3 + rnd2() * 22);
    }
    for (let i = 0; i < 26; i++) { // rain streaks
      c.fillStyle = `rgba(40,30,22,${0.05 + rnd2() * 0.10})`;
      const sx = rnd2() * 1024; c.fillRect(sx, 0, 2 + rnd2() * 5, 60 + rnd2() * 132);
    }
    if (red) { c.strokeStyle = 'rgba(255,230,190,.75)'; c.lineWidth = 5;
      c.strokeRect(12, 12, 1000, 168); }
    c.fillStyle = red ? '#f6ecd8' : '#b02318';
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

  // ---------- ground: 176x176 yard + outer apron (no void beyond walls)
  const ground = flat(mesh(new THREE.PlaneGeometry(176, 176), M.ground, 0, 0, 0));
  ground.rotation.x = -Math.PI / 2; st.add(ground);
  const apron = flat(mesh(new THREE.CircleGeometry(175, 48), M.apron, 0, -0.04, 0));
  apron.rotation.x = -Math.PI / 2; st.add(apron);
  // concrete avenues: main north-south + two cross streets
  const ave = flat(rbox(15, 0.04, 144, 0.02, M.avenue, 0, 0.01, 14)); st.add(ave);
  for (const z of [10, -24]) st.add(flat(rbox(124, 0.03, 12, 0.02, M.cross, 0, 0.008, z)));
  for (const s of [-1, 1])   // worn yellow edge lines on the main avenue
    st.add(flat(rbox(0.22, 0.02, 140, 0.01, M.lineY, 6.9 * s, 0.1, 14))); // 高于布局地面层防闪
  // boss arena disc + ring, spawn ring
  const arena = flat(mesh(new THREE.CircleGeometry(16, 44), M.cross, 0, 0.028, -38));
  arena.rotation.x = -Math.PI / 2; st.add(arena);
  const ar = flat(mesh(new THREE.RingGeometry(15.4, 16, 56), M.arenaRing, 0, 0.1, -38));
  ar.rotation.x = -Math.PI / 2; ar.receiveShadow = false; st.add(ar);
  const sr = flat(mesh(new THREE.RingGeometry(1.7, 2.0, 40), M.lineY, 0, 0.1, 50));
  sr.rotation.x = -Math.PI / 2; sr.receiveShadow = false; st.add(sr);

  // rail tracks crossing the yard (flat, walkable)
  for (const tz of [14, -18]) {
    for (let x = -64; x <= 64; x += 1.6)
      st.add(rbox(0.3, 0.07, 2.3, 0.03, M.wood, x, 0.035, tz));
    for (const s of [-1, 1])
      st.add(rbox(130, 0.09, 0.13, 0.04, M.darkMetal, 0, 0.1, tz + 0.75 * s));
  }

  // ---------- generic warehouse (front = local +z, axis-aligned ry only)
  function building(x, z, w, d, h, ry, mat, roofKind) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    b.add(rbox(w, h, d, 0.1, mat, 0, h / 2, 0));
    b.add(rbox(w + 0.35, 0.9, d + 0.35, 0.08, M.conc, 0, 0.45, 0));       // plinth
    b.add(rbox(w + 0.45, 0.38, d + 0.45, 0.08, M.conc, 0, h - 0.05, 0));  // cornice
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
      if (Math.abs(wx - w * 0.3) < 1.6) continue;                          // door bay
      const win = flat(rbox(1.3, 2.0, 0.14, 0.45, M.glass, wx, h * 0.62, d / 2 + 0.05));
      b.add(win);
      b.add(torus(0.68, 0.1, M.conc, wx, h * 0.62 + 0.95, d / 2 + 0.07, Math.PI));
      b.add(rbox(1.55, 0.15, 0.28, 0.05, M.conc, wx, h * 0.62 - 1.05, d / 2 + 0.1));
    }
    const door = rbox(1.9, 3.1, 0.16, 0.6, M.wood, w * 0.3, 1.55, d / 2 + 0.06); b.add(door);
    b.add(torus(0.98, 0.12, M.conc, w * 0.3, 3.05, d / 2 + 0.08, Math.PI));
    colliders.push({ x, z, hw: w / 2 + 0.1, hd: d / 2 + 0.1, h: h + 1.2, ry }); // OBB 同朝向+高度(此前无h:跳跃空中被推/子弹高度靠猜)
    return b;
  }

  // ---------- slaughterhouse hall, north end (facade z=-58)
  const hall = group(0, 0, -64); st.add(hall);
  hall.add(rbox(52, 11, 12, 0.12, M.brickBig, 0, 5.5, 0));
  hall.add(rbox(52.5, 1.0, 12.5, 0.08, M.conc, 0, 0.5, 0));
  hall.add(rbox(52.6, 0.5, 12.6, 0.1, M.conc, 0, 10.9, 0));
  for (const s of [-1, 1]) {
    const slab = rbox(53.5, 0.2, 7.6, 0.09, M.rust, 0, 12.35, 3.1 * s);
    slab.rotation.x = 0.42 * s; hall.add(slab);
    // corner towers with conical caps
    hall.add(cyl(3.0, 3.3, 14, M.brick, 25.5 * s, 7, 5.2, 20));
    hall.add(mesh(new THREE.ConeGeometry(3.6, 2.6, 20), M.rust, 25.5 * s, 15.2, 5.2));
    const cap = torus(3.05, 0.16, M.conc, 25.5 * s, 13.9, 5.2);
    cap.rotation.x = Math.PI / 2; hall.add(cap);
    // chimneys behind the roofline
    hall.add(cyl(1.0, 1.35, 9, M.brick, 17 * s, 15.5, -3.5, 18));
    const ccap = torus(1.08, 0.17, M.conc, 17 * s, 20, -3.5);
    ccap.rotation.x = Math.PI / 2; hall.add(ccap);
    for (const wx of [6.5, 10, 13.5, 17, 20.5]) {
      hall.add(flat(rbox(1.6, 3.0, 0.15, 0.55, M.glass, wx * s, 6.8, 6.05)));
      hall.add(torus(0.85, 0.13, M.conc, wx * s, 8.25, 6.08, Math.PI));
      hall.add(rbox(1.9, 0.18, 0.32, 0.05, M.conc, wx * s, 5.22, 6.1));
      hall.add(rbox(0.08, 2.9, 0.06, 0.02, M.rust, wx * s, 6.8, 6.14));
    }
  }
  const hRidge = cyl(0.26, 0.26, 53.5, M.rust, 0, 13.85, 0, 12);
  hRidge.rotation.z = Math.PI / 2; hall.add(hRidge);
  // great arched doorway + warm interior glow
  hall.add(flat(mesh(new THREE.PlaneGeometry(7, 6.6), M.dark, 0, 3.3, 6.04)));
  hall.add(torus(3.55, 0.38, M.conc, 0, 6.55, 6.1, Math.PI));
  const hGlow = flat(mesh(new THREE.PlaneGeometry(6.4, 6.0), M.glow, 0, 3.1, 6.12));
  hGlow.receiveShadow = false; hall.add(hGlow);
  for (const s of [-1, 1]) hall.add(rbox(0.5, 6.6, 0.5, 0.12, M.conc, 3.75 * s, 3.3, 6.1));
  // emblem: gold ring + hanging ham, and a row of hams under the eaves
  hall.add(torus(1.7, 0.16, M.gold, 0, 9.3, 6.25));
  const emblem = ham(1.5, M.meat, M.darkMetal, M.wood);
  emblem.position.set(0, 9.15, 6.25); hall.add(emblem);
  const eaveBar = cyl(0.05, 0.05, 40, M.darkMetal, 0, 4.55, 7.0, 10);
  eaveBar.rotation.z = Math.PI / 2; hall.add(eaveBar);
  for (let i = 0; i < 13; i++) {
    const h = ham(1.15 + (i % 3) * 0.12, M.meat, M.darkMetal, M.wood);
    h.position.set(-18 + i * 3, 3.55, 7.0); h.rotation.y = i * 0.8; hall.add(h);
  }
  colliders.push({ x: 0, z: -64, hw: 26.4, hd: 6.4, h: 13.9 });
  for (const s of [-1, 1]) colliders.push({ x: 25.5 * s, z: -58.8, r: 3.25, h: 14 }); // 角塔探出大厅盒外补圆碰撞(原可穿塔侧)

  // ---------- side / corner buildings framing the yard
  building(-50, -54, 26, 16, 8.5, 0, M.brickBig, 'gable');              // NW
  building(50, -54, 26, 16, 8.5, 0, M.brickBig, 'vault');              // NE
  building(-64, -4, 38, 18, 9, Math.PI / 2, M.brickBig, 'vault');      // W
  building(64, 10, 34, 18, 8.5, -Math.PI / 2, M.brickBig, 'gable');    // E
  building(-58, 40, 26, 20, 7.5, Math.PI / 2, M.brick, 'vault');       // SW
  building(58, 40, 26, 20, 7.5, -Math.PI / 2, M.brick, 'gable');       // SE
  building(-45, 18, 14, 10, 5, Math.PI / 2, M.brick, 'gable');         // mid-W shed
  building(47, -2, 14, 10, 5, -Math.PI / 2, M.brick, 'vault');         // mid-E shed
  building(-47, -30, 14, 10, 5.5, Math.PI / 2, M.brick, 'vault');      // N-W shed
  building(47, -30, 14, 10, 5.5, -Math.PI / 2, M.brick, 'gable');      // N-E shed
  building(-42, 68, 16, 10, 5, Math.PI, M.brick, 'gable');             // S sheds
  building(42, 68, 16, 10, 5, Math.PI, M.brick, 'vault');
  // 大字标语：主 hall 双横幅 + 周围建筑墙面刷字（朝向院内）
  slogan('打倒暴君', -13.5, 9.85, -57.8, 17, 0, 'banner');
  slogan('人民万岁', 13.5, 9.85, -57.8, 17, 0, 'banner');
  slogan('革命无罪造反有理', -50, 6.6, -45.85, 20, 0, 'wall');
  slogan('打倒一切牛鬼蛇神', 50, 6.6, -45.85, 20, 0, 'banner');
  slogan('抓革命促生产', -54.85, 7.0, -4, 22, Math.PI / 2, 'wall');
  slogan('为人民服务', 54.85, 6.6, 10, 18, -Math.PI / 2, 'banner');
  slogan('自力更生艰苦奋斗', -47.85, 5.6, 40, 18, Math.PI / 2, 'wall');
  slogan('星星之火可以燎原', 47.85, 5.6, 40, 18, -Math.PI / 2, 'wall');
  slogan('打倒腊味将军', -39.85, 3.9, 18, 11, Math.PI / 2, 'banner');
  slogan('人民万岁', 41.85, 3.9, -2, 11, -Math.PI / 2, 'wall');
  slogan('革命到底', -41.85, 4.2, -30, 11, Math.PI / 2, 'wall');
  slogan('打倒暴君', 41.85, 4.2, -30, 11, -Math.PI / 2, 'banner');

  // silos, water towers, free-standing chimneys
  function silo(x, z, r, h) {
    st.add(cyl(r, r + 0.25, h, M.rust, x, h / 2, z, 20));
    st.add(ell(sphere(r + 0.05, M.rust, x, h, z, 20, 12), 1, 0.5, 1));
    for (const f of [0.33, 0.66]) {
      const rib = torus(r + 0.06, 0.07, M.darkMetal, x, h * f, z);
      rib.rotation.x = Math.PI / 2; st.add(rib);
    }
    colliders.push({ x, z, r: r + 0.3, h });
  }
  silo(-76, -66, 4.2, 19); silo(-67, -73, 3.6, 16);
  silo(76, -66, 4.2, 18); silo(67, -73, 3.6, 15);
  silo(-77, 73, 3.8, 16); silo(77, 73, 3.8, 17);
  function waterTower(x, z) {
    const t = group(x, 0, z); st.add(t);
    for (const [lx, lz] of [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]]) {
      const leg = cyl(0.14, 0.18, 10.5, M.rust, lx * 0.82, 5.25, lz * 0.82, 10);
      leg.rotation.z = -lx * 0.04; leg.rotation.x = lz * 0.04; t.add(leg);
    }
    const brace = torus(2.5, 0.06, M.darkMetal, 0, 4.2, 0);
    brace.rotation.x = Math.PI / 2; t.add(brace);
    t.add(cyl(2.9, 2.55, 3.8, M.wood, 0, 12.2, 0, 20));
    t.add(mesh(new THREE.ConeGeometry(3.35, 1.9, 20), M.rust, 0, 15.05, 0));
    // 只挡四条腿, 腿间可穿行(此前 r3.1 整圆空气墙); 水箱 bossOnly 防 Boss 穿箱
    for (const [lx, lz] of [[-1.56, -1.56], [1.56, -1.56], [-1.56, 1.56], [1.56, 1.56]])
      colliders.push({ x: x + lx, z: z + lz, r: 0.42, h: 10.5, boss: true });
    colliders.push({ x, z, r: 3.0, h: 16, y0: 10.2, bossOnly: true });
  }
  waterTower(71, -38); waterTower(-71, 18);
  for (const s of [-1, 1]) {
    st.add(cyl(1.5, 2.0, 23, M.brick, 44 * s, 11.5, -73, 18));
    const cap = torus(1.58, 0.2, M.conc, 44 * s, 23, -73);
    cap.rotation.x = Math.PI / 2; st.add(cap);
    colliders.push({ x: 44 * s, z: -73, r: 2.2, h: 23 });
  }

  // ---------- perimeter: brick wall + pillars + south gate (bounds 83.5)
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
  wallRun(0, -86, 173, 0);                       // north (behind hall)
  wallRun(-86, 0, 173, Math.PI / 2);             // west
  wallRun(86, 0, 173, Math.PI / 2);              // east
  wallRun(-45.5, 86, 81, 0); wallRun(45.5, 86, 81, 0);   // south, gate gap
  for (const s of [-1, 1]) {
    st.add(rbox(2.0, 6.8, 2.0, 0.12, M.brick, 5.6 * s, 3.4, 86));
    st.add(mesh(new THREE.ConeGeometry(1.7, 1.4, 4), M.rust, 5.6 * s, 7.5, 86));
    st.add(flat(sphere(0.22, M.bulb, 5.6 * s, 5.9, 84.9, 12, 9)));
    st.add(rbox(4.9, 4.4, 0.28, 0.08, M.wood, 2.55 * s, 2.2, 86));      // gate doors
    st.add(rbox(4.9, 0.3, 0.34, 0.06, M.darkMetal, 2.55 * s, 3.6, 86));
    st.add(rbox(4.9, 0.3, 0.34, 0.06, M.darkMetal, 2.55 * s, 1.1, 86));
  }
  st.add(torus(5.6, 0.34, M.conc, 0, 6.2, 86, Math.PI));                 // gate arch

  // ---------- distant factory silhouettes beyond the walls
  function backdrop(x, z, w, d, h, ry) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    b.add(rbox(w, h, d, 0.15, M.brickBig, 0, h / 2, 0));
    const roof = cyl(d / 2 + 0.4, d / 2 + 0.4, w + 0.8, M.rust, 0, h, 0, 16);
    roof.rotation.z = Math.PI / 2; roof.scale.set(0.3, 1, 1); b.add(roof);
    b.add(cyl(1.6, 2.1, h + 13, M.brick, w * 0.32, (h + 13) / 2, -d * 0.2, 14));
    for (let i = 0; i < Math.floor(w / 6); i++)
      b.add(flat(rbox(1.6, 2.4, 0.15, 0.5, M.glass,
        -w / 2 + 3.5 + i * 6, h * 0.6, d / 2 + 0.05)));
  }
  backdrop(-62, -112, 44, 20, 15, 0); backdrop(58, -114, 48, 20, 13, 0);
  backdrop(-112, -48, 42, 20, 14, Math.PI / 2); backdrop(-110, 42, 38, 18, 12, Math.PI / 2);
  backdrop(112, -30, 44, 20, 14, -Math.PI / 2); backdrop(110, 52, 38, 18, 12, -Math.PI / 2);
  backdrop(-58, 112, 44, 20, 13, Math.PI); backdrop(62, 112, 40, 18, 15, Math.PI);

  // ---------- hanging-ham racks (stage signature, spread over the yard)
  function hamRack(x, z, ry) {
    const r = group(x, 0, z); r.rotation.y = ry; st.add(r);
    for (const s of [-1, 1]) {
      r.add(cyl(0.07, 0.1, 3.5, M.rust, 2.7 * s, 1.75, 0, 10));
      const foot = cyl(0.05, 0.05, 1.3, M.rust, 2.7 * s, 0.35, 0, 8);
      foot.rotation.x = Math.PI / 2; r.add(foot);
    }
    const bar = cyl(0.05, 0.05, 5.9, M.darkMetal, 0, 3.45, 0, 10);
    bar.rotation.z = Math.PI / 2; r.add(bar);
    for (let i = 0; i < 5; i++) {
      const h = ham(1.0 + (i % 3) * 0.15, M.meat, M.darkMetal, M.wood);
      h.position.set(-2.15 + i * 1.08, 2.42, 0); h.rotation.y = i * 0.7 + x; r.add(h);
    }
    colliders.push({ x, z, hw: 2.85, hd: 0.38, h: 3.5, ry }); // 薄OBB(此前 r2.7 圆:架侧2.7m空气墙)
  }
  hamRack(-16, 36, 0.3); hamRack(17, 33, -0.4); hamRack(-21, -4, 0.9);
  hamRack(21, -18, -0.7); hamRack(-18, -30, 0.2); hamRack(20, -43, -0.25);
  hamRack(45, 20, 1.2); hamRack(-47, -16, -0.5); hamRack(-44, 58, 0.6);
  hamRack(44, -44, 0.45);

  // ---------- cover: concrete barriers, sandbag walls, crates, barrels
  function barrier(x, z, ry) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    b.add(rbox(2.7, 1.05, 0.55, 0.16, M.conc, 0, 0.55, 0));
    b.add(rbox(2.8, 0.16, 0.74, 0.06, M.conc, 0, 0.08, 0));
    b.add(rbox(2.72, 0.16, 0.57, 0.05, M.stripe, 0, 0.88, 0));
    colliders.push({ x, z, hw: 1.42, hd: 0.4, h: 1.08, ry }); // 薄OBB(此前双圆深度空气墙)
  }
  barrier(-6, 38, 0.15); barrier(6.5, 18, -0.2); barrier(-7, -12, 0.3);
  barrier(7, -20, -0.15); barrier(-11, -43, 0.1); barrier(11, -43, -0.1);
  barrier(-28, 38, 0.8); barrier(28, 44, -0.7); barrier(-30, -18, 1.1);
  barrier(30, 12, 0.9); barrier(-24, 52, -0.5); barrier(24, -38, 0.6);

  function sandbags(x, z, ry) {
    const b = group(x, 0, z); b.rotation.y = ry; st.add(b);
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 5 - (row === 2 ? 1 : 0); i++) {
        const bag = ell(sphere(0.34, M.sandbag,
          -1.15 + i * 0.58 + row * 0.14, 0.24 + row * 0.4, (i % 2) * 0.08 - 0.04, 12, 9),
          1.05, 0.62, 0.78);
        bag.rotation.y = ((i * 37 + row * 11) % 10 - 5) * 0.05; b.add(bag);
      }
    colliders.push({ x, z, hw: 1.5, hd: 0.45, h: 1.25, ry });
  }
  sandbags(8.5, 40, -0.3); sandbags(-9, 16, 0.25); sandbags(10, -8, -0.35);
  sandbags(-12, -20, 0.2); sandbags(24, 26, 0.7); sandbags(-24, -36, -0.6);
  sandbags(26, -34, 1.0); sandbags(-38, 8, -1.0); sandbags(14, 56, 0.1);
  sandbags(-14, -48, -0.2);

  function crateStack(x, z, ry) {
    const c = group(x, 0, z); c.rotation.y = ry; st.add(c);
    c.add(rbox(1.15, 1.15, 1.15, 0.05, M.wood, 0, 0.58, 0));
    c.add(rbox(1.22, 0.11, 1.22, 0.04, M.wood, 0, 1.2, 0));
    c.add(rbox(0.92, 0.92, 0.92, 0.05, M.wood, 0.95, 0.46, 0.35));
    const top = rbox(0.85, 0.85, 0.85, 0.05, M.wood, -0.1, 1.68, -0.05);
    top.rotation.y = 0.4; c.add(top);
    colliders.push({ x, z, hw: 0.6, hd: 0.6, h: 2.15, ry });
    colliders.push({ x: x + Math.cos(ry) * 0.95 + Math.sin(ry) * 0.35,
      z: z - Math.sin(ry) * 0.95 + Math.cos(ry) * 0.35, hw: 0.5, hd: 0.5, h: 0.95, ry });
  }
  crateStack(-12, 48, 0.4); crateStack(12, 36, -0.3); crateStack(-26, 28, 0.9);
  crateStack(27, 2, 0.2); crateStack(-27, -24, -0.6); crateStack(24, -28, 0.5);
  crateStack(-44, 30, 1.1); crateStack(46, -36, -0.8); crateStack(-46, -38, 0.3);
  crateStack(42, 54, -0.4); crateStack(-20, 60, 0.7); crateStack(20, 62, -0.9);

  function barrelCluster(x, z) {
    st.add(barrel(M.rust, x, z, x * 0.3));
    st.add(barrel(M.wood, x + 0.78, z + 0.42, z * 0.2));
    st.add(barrel(M.rust, x + 0.3, z - 0.75, 1.1));
    colliders.push({ x: x + 0.35, z: z - 0.1, r: 1.05, h: 0.95 });
  }
  barrelCluster(13, 48); barrelCluster(-13, 24); barrelCluster(18, 10);
  barrelCluster(-20, -14); barrelCluster(16, -36); barrelCluster(-30, 44);
  barrelCluster(32, 36); barrelCluster(-34, -42); barrelCluster(38, 58);
  barrelCluster(-38, -52);

  // ---------- lamp posts (emissive bulbs everywhere, 4 real point lights)
  const lampLights = [];
  function lamp(x, z, ry, real) {
    const l = group(x, 0, z); l.rotation.y = ry; st.add(l);
    l.add(cyl(0.06, 0.1, 4.6, M.rust, 0, 2.3, 0, 10));
    l.add(cyl(0.16, 0.22, 0.5, M.conc, 0, 0.25, 0, 12));
    const arm = cyl(0.04, 0.04, 1.2, M.rust, 0.5, 4.55, 0, 8);
    arm.rotation.z = Math.PI / 2 - 0.22; l.add(arm);
    l.add(mesh(new THREE.ConeGeometry(0.36, 0.32, 16), M.rust, 1.02, 4.62, 0));
    l.add(flat(sphere(0.12, M.bulb, 1.02, 4.46, 0, 12, 9)));
    colliders.push({ x, z, r: 0.32, h: 4.6 });
    if (real) {
      const pl = new THREE.PointLight(0xffd9a8, 14, 24, 1.9) // 白天路灯只作点缀，不刺眼;
      pl.position.set(x + Math.cos(ry) * 1.02, 4.4, z - Math.sin(ry) * 1.02);
      root.add(pl); lampLights.push(pl);
    }
  }
  lamp(-9, 46, 0, false); lamp(9, 46, Math.PI, true);
  lamp(-9, 22, 0, true); lamp(9, 22, Math.PI, false);
  lamp(-9, -2, 0, false); lamp(9, -2, Math.PI, true);
  lamp(-9, -26, 0, true); lamp(9, -26, Math.PI, false);
  lamp(-26, 34, 0, false); lamp(26, 34, Math.PI, false);
  lamp(-26, -14, 0, false); lamp(26, -14, Math.PI, false);

  // ---------- pickups (separate groups, never merged)
  const ammoCrates = [
    buildAmmoCrate(-9, 44, 0.5), buildAmmoCrate(9, 44, -0.5),      // spawn
    buildAmmoCrate(-15, 4, 0.9), buildAmmoCrate(15, -2, -0.9),     // midfield
    buildAmmoCrate(-13, -31, 0.4), buildAmmoCrate(13, -31, -0.4),  // boss area
  ];
  const explosives = [
    buildExplosiveBarrel(0, 27),          // 23 m straight ahead of spawn
    buildExplosiveBarrel(-25, 10),        // midfield west
    buildExplosiveBarrel(25, -8),         // midfield east
    buildExplosiveBarrel(-8, -25),        // boss-area approach
  ];
  ammoCrates.forEach(c => root.add(c));
  explosives.forEach(e => root.add(e));

  // ---------- deterministic scatter: puddles, rubble, lone props
  const keepOut = [[0, 50, 6], [0, -38, 10],
    ...ammoCrates.map(c => [c.position.x, c.position.z, 3.5]),
    ...explosives.map(e => [e.position.x, e.position.z, 3.5])];
  const hitsCollider = (x, z, pad) => colliders.some(c => c.r !== undefined
    ? Math.hypot(x - c.x, z - c.z) < c.r + pad
    : Math.abs(x - c.x) < c.hw + pad && Math.abs(z - c.z) < c.hd + pad);
  const clearSpot = (x, z, pad) =>
    !(Math.abs(x) < 8.5 && z > -50 && z < 58) &&                    // main avenue
    !keepOut.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr) &&
    !hitsCollider(x, z, pad);

  for (let i = 0, placed = 0; i < 90 && placed < 28; i++) {         // puddles
    const x = (rnd() * 2 - 1) * 78, z = (rnd() * 2 - 1) * 78;
    if (colliders.some(c => c.hw !== undefined &&
        Math.abs(x - c.x) < c.hw && Math.abs(z - c.z) < c.hd)) continue;
    const p = flat(mesh(new THREE.CircleGeometry(0.9 + rnd() * 1.9, 24), M.puddle,
      x, Math.abs(x) < 7.5 ? 0.045 : 0.02, z));
    p.rotation.x = -Math.PI / 2; p.scale.y = 0.65 + rnd() * 0.3; st.add(p);
    placed++;
  }
  for (let i = 0, placed = 0; i < 260 && placed < 90; i++) {        // rubble/debris
    const x = (rnd() * 2 - 1) * 80, z = (rnd() * 2 - 1) * 80;
    if (!clearSpot(x, z, 0.4)) continue;
    if (rnd() < 0.55) {
      const s = 0.14 + rnd() * 0.3;
      const rock = ell(sphere(s, M.rock, x, s * 0.45, z, 9, 7), 1, 0.6, 0.8);
      rock.rotation.y = rnd() * 3; st.add(rock);
    } else {
      const plank = rbox(1.1 + rnd() * 1.1, 0.07, 0.3, 0.03, M.wood, x, 0.05, z);
      plank.rotation.y = rnd() * Math.PI; plank.rotation.z = (rnd() - 0.5) * 0.14;
      st.add(plank);
    }
    placed++;
  }
  for (let i = 0, placed = 0; i < 160 && placed < 22; i++) {        // lone barrels/crates
    const x = (rnd() * 2 - 1) * 78, z = (rnd() * 2 - 1) * 78;
    if (Math.abs(x) < 13 || !clearSpot(x, z, 1.2)) continue;
    if (rnd() < 0.5) {
      const b = barrel(rnd() < 0.6 ? M.rust : M.wood, x, z, rnd() * 3);
      if (rnd() < 0.3) { b.rotation.z = Math.PI / 2; b.position.y = 0.36; }  // toppled
      st.add(b); colliders.push({ x, z, r: 0.5, h: b.rotation.z ? 0.72 : 0.95 });
    } else {
      const s = 0.85 + rnd() * 0.4;
      const crate = rbox(s, s, s, 0.05, M.wood, x, s / 2, z);
      crate.rotation.y = rnd() * Math.PI; st.add(crate);
      colliders.push({ x, z, hw: s * 0.55, hd: s * 0.55, h: s, ry: crate.rotation.y }); // 低箱可跳上站立(此前无h)
    }
    placed++;
  }

  st.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  distinctLayout(1, st, colliders); // distinct layout layer
  mergeByMaterial(st, { sector: 56 }); // 分区合并恢复视锥/阴影裁剪
  return { group: root, explosives, ammoCrates, lampLights, colliders, bounds: 83.5 };
}
