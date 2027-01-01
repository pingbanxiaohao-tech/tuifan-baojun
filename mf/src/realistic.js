// Realistic character + weapons (all free, no-login, CC0, multi-source):
// - Character: ordinary man (Ara 3D Gen "The Gentleman", MakeHuman CC0
//   data, CMU mocap, rifle clips) restyled as a Zhongshan suit: dark
//   navy cloth, stand collar, four flap pockets, button column; red
//   scarf + backpack paper roll as pure decoration (no white-paper
//   gameplay). No helmet/vest/camo.
// - Rifle: AK-47, OpenGameArt "High-poly AK-47" CC0 (OBJ split into
//   metal/wood/magazine/charge nodes at build time). BlendSwap CC0 AK
//   requires sign-in; 3DAssets/Cinevva/3D Valley have no realistic AK.
// - Shotgun: 3DAssets.dev "Pump Shotgun (Arctic Station FPS Kit)" CC0
//   63k tris, recolored walnut pump/stock + blued steel (870 flavour;
//   BlendSwap Remington 870 CC0 requires sign-in, so not used).
// - Sniper: 3DAssets.dev "Chassis Sniper, Scoped" CC0 (modern, scoped;
//   Poly Haven bolt rifle is older-looking, kept as alternate).
// - Laser: Stuffin3D energy rifle CC0 (AI-generated); freeze = ice-blue
//   recolor + ice canister.
// Models are base64 data modules, lazy-loaded after fight starts; the
// procedural weapons/player remain as instant fallback until each GLB
// arrives, and forever if a load fails. Existing ADS/switch/reload
// logic, timings and stats are untouched; GLB magazine/pump/bolt/charge
// nodes are driven by the same pumpK/boltK/reload progress.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const FILES = ['rw-ak', 'rw-shotgun', 'rw-sniper', 'rw-laser'];
// len/muzzleZ: the old alignment stretched every gun to ~1.5 units
// with the muzzle at z=-0.98, so the receiver/magazine sat far ahead
// of the hands and the stock poked back through the camera (sniper
// read as "held backwards", shotgun ADS was a wall of receiver).
// Shorter guns, muzzle closer, stock clear of the near plane.
const ALIGN = [
  { len: 1.12, sightY: 0.100, muzzleZ: -0.80 },
  { len: 1.12, sightY: 0.098, muzzleZ: -0.80 },
  { len: 1.18, sightY: 0.110, muzzleZ: -0.82 },
  { len: 1.05, sightY: 0.095, muzzleZ: -0.75 },
  { len: 1.05, sightY: 0.095, muzzleZ: -0.75 },
];
let wearTex = null, woodTex = null;
function makeTex(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  if (kind === 'wood') {
    x.fillStyle = '#8a5a34'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) {
      x.strokeStyle = `rgba(${40 + Math.random() * 60 | 0},${22 + Math.random() * 34 | 0},10,${0.25 + Math.random() * 0.4})`;
      x.lineWidth = 1 + Math.random() * 3; x.beginPath();
      const y = Math.random() * 256; x.moveTo(0, y);
      for (let px = 0; px <= 256; px += 32) x.lineTo(px, y + Math.sin(px * 0.05 + i) * 4);
      x.stroke();
    }
  } else {
    x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) {
      const v = 150 + Math.random() * 105 | 0;
      x.fillStyle = `rgb(${v},${v},${v})`;
      x.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 2);
    }
    for (let i = 0; i < 130; i++) {
      x.strokeStyle = `rgba(240,240,240,${0.15 + Math.random() * 0.35})`;
      x.lineWidth = 1; x.beginPath();
      const px = Math.random() * 256, py = Math.random() * 256;
      x.moveTo(px, py); x.lineTo(px + (Math.random() - 0.5) * 46, py + (Math.random() - 0.5) * 10); x.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function b64ToBuffer(b64) {
  const bin = atob(b64), buf = new ArrayBuffer(bin.length), u8 = new Uint8Array(buf);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return buf;
}
const loader = new GLTFLoader();
async function loadGlb(file, version) {
  const mod = await import(`./${file}.js?v=${version}`);
  return loader.parseAsync(b64ToBuffer(mod.GLB_B64), '');
}
function processWeapon(root, idx) {
  wearTex ||= makeTex('wear'); woodTex ||= makeTex('wood');
  let glowMat = null;
  root.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    o.material = mats.map(m => {
      if (!m) return m;
      const mat = m.clone();
      const name = (mat.name || '').toLowerCase();
      const inPump = (() => { let p = o; while (p) { if (p.name === 'pump') return true; p = p.parent; } return false; })();
      if (idx === 1 && (inPump || name === 'black')) {
        mat.color.set(0x6e4525); mat.map = woodTex; mat.metalness = 0; mat.roughness = 0.62;
      } else if (idx === 1 && name !== 'red') {
        mat.color.set(0x262a30); mat.metalness = 0.85; mat.roughness = 0.38; mat.map = wearTex;
      } else if (name.includes('wood') || name.includes('walnut')) {
        mat.color.set(0x7a4a28); mat.map = woodTex; mat.metalness = 0; mat.roughness = 0.58;
      } else if (!mat.map && idx !== 3 && idx !== 4) {
        mat.map = wearTex;
        if (idx === 2) mat.color.multiplyScalar(0.5);
      }
      if (idx === 4) {
        if (mat.emissive && mat.emissiveIntensity > 0.05) { mat.emissive.set(0x7fd4f2); glowMat = mat; }
        else mat.color.lerp(new THREE.Color(0x9fc8dd), 0.16);
      } else if (idx === 3 && mat.emissive && mat.emissiveIntensity > 0.05) glowMat = mat;
      mat.envMapIntensity = 0.7;
      return mat;
    });
    if (o.material.length === 1) o.material = o.material[0];
  });
  if (idx === 4) {
    const ice = new THREE.MeshStandardMaterial({ color: 0xaadcf2, roughness: 0.18, metalness: 0.1,
      emissive: 0x5fb8dd, emissiveIntensity: 0.85, transparent: true, opacity: 0.92 });
    const can = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.16, 6, 14), ice);
    can.rotation.x = Math.PI / 2; can.position.set(0, -0.12, -0.21); root.add(can);
    for (let i = 0; i < 5; i++) {
      const cry = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.07 + (i % 3) * 0.025, 6), ice);
      cry.position.set((i - 2) * 0.02, -0.10, -0.30 + i * 0.035);
      cry.rotation.x = Math.PI; root.add(cry);
    }
    glowMat = ice;
  }
  return glowMat;
}
function alignWeapon(root, idx) {
  // Sniper GLB muzzle is at +Z (stock at -Z): without the flip the
  // perforated barrel points at the camera and the scope sits at the
  // far end -- held backwards on device. Other guns are muzzle -Z.
  if (idx === 2) root.rotation.y = Math.PI;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const s = ALIGN[idx].len / Math.max(size.z, 0.01);
  const wrap = new THREE.Group();
  root.scale.setScalar(s);
  root.position.set(-(box.min.x + box.max.x) / 2 * s,
    ALIGN[idx].sightY - box.max.y * s, ALIGN[idx].muzzleZ - box.min.z * s);
  wrap.add(root);
  wrap.userData.muzzle = new THREE.Vector3(0, ALIGN[idx].sightY - 0.03, ALIGN[idx].muzzleZ);
  return wrap;
}
function findParts(root) {
  const parts = {};
  root.traverse(o => {
    if (['magazine', 'pump', 'bolt', 'charge'].includes(o.name) && !parts[o.name]) {
      parts[o.name] = { node: o, base: o.position.clone() };
    }
  });
  return parts;
}
// Hand/magazine anchors in weapon-local coords, measured from the GLB
// part bounding boxes (probe-reload-grip). The procedural hands/props
// were built for the procedural guns; without these the support hand
// grabbed air in front of the realistic magazine (AK mag centre
// z=-0.273 vs prop z=-0.08, sniper z=-0.512 vs prop z=-0.06).
// sup/fire = hand group positions; magHome = reload prop centre+tilt.
// Support hand sits UNDER the fore-end/pump (palm cupping from below,
// fingers curling up the far side) -- higher anchors put the baked
// fingers across the top/side of the receiver ("hand grown onto gun").
const ANCHORS = [
  { sup:[-0.015, -0.060, -0.36], fire:[0.015, -0.030, 0.10], magHome:null, magScale:null },
  { sup:[-0.015, -0.075, -0.08], fire:[0.015, -0.030, 0.12], magHome:[0, -0.115, 0.16, 0], magScale:null },
  { sup:[-0.015, -0.095, -0.46], fire:[0.015, -0.020, 0.10], magHome:null, magScale:null },
  { sup:[-0.020, -0.075, -0.40], fire:[0.015, -0.055, 0.04], magHome:[0, -0.255, -0.48, 1.35], magScale:[1.05, 1.05, 1.05] },
  { sup:[-0.020, -0.075, -0.40], fire:[0.015, -0.055, 0.04], magHome:[0, -0.255, -0.48, 1.35], magScale:[1.05, 1.05, 1.05] },
];
function localBox(wm, obj) {
  wm.updateWorldMatrix(true, true); obj.updateWorldMatrix(true, true);
  const inv = wm.matrixWorld.clone().invert();
  let mn = null, mx = null;
  obj.traverse(o => { if (!o.isMesh || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox;
    for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y])
      for (const z of [bb.min.z, bb.max.z]) {
        const p = new THREE.Vector3(x, y, z).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
        if (!mn) { mn = p.clone(); mx = p.clone(); } else { mn.min(p); mx.max(p); } } });
  return mn ? { min: mn, max: mx, center: mn.clone().add(mx).multiplyScalar(0.5),
                size: mx.clone().sub(mn) } : null;
}

// 中山装装扮(藏青布料/立领/四口袋/纽扣列/红围巾/白袖标/腰带/背包纸卷):
// 游戏内全身与菜单「查看角色」预览共用同一套, 保证所见即所用。
function decorateSoldier(root) {
const cloth = (() => { const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'); x.fillStyle = '#2e3440'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) { const v = 38 + Math.random() * 26 | 0;
    x.fillStyle = `rgb(${v},${v + 5},${v + 14})`; x.fillRect(Math.random() * 256, Math.random() * 256, 2, 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace; return t; })();
root.traverse(o => { if (!o.isMesh) return;
  o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  o.material = mats.map(m => { if (!m) return m; const mat = m.clone();
    if (mat.name === 'Outfit') { mat.map = cloth; mat.color.set(0xffffff); mat.roughness = 0.88; }
    if (mat.name === 'Hair') { mat.color.set(0x14100c); mat.roughness = 0.55; } // 黑发更分明
    if (mat.name === 'Skin') { mat.roughness = 0.62; } // 脸/手皮肤不塑料
    if (mat.name === 'Oxford leather') { mat.roughness = 0.38; } // 皮鞋抛光
    if (mat.name === 'Backpack') { mat.color.set(0x5a4a34); mat.roughness = 0.95; }
    if (mat.name === 'Gold watch' || mat.name === 'Watch face') mat.color.set(0x222222);
    return mat; });
  if (o.material.length === 1) o.material = o.material[0]; });
const scarfMat = new THREE.MeshStandardMaterial({ color: 0xb02318, roughness: 0.85 });
const neck = root.getObjectByName('Neck'), spine = root.getObjectByName('Spine2');
if (neck) {
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.032, 10, 22), scarfMat);
  scarf.rotation.x = Math.PI / 2 - 0.25; scarf.position.y = 0.03; neck.add(scarf);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.20, 0.015), scarfMat);
  tail.position.set(0.05, -0.10, 0.10); tail.rotation.x = 0.18; neck.add(tail);
}
const suitMat = new THREE.MeshStandardMaterial({ color: 0x1d232e, roughness: 0.92 });
const btnMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.4, metalness: 0.3 });
if (neck) {
  const collarMat = suitMat.clone(); collarMat.side = THREE.DoubleSide;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.088, 0.075, 20, 1, true), collarMat);
  collar.position.y = -0.015; neck.add(collar);
}
if (spine) {
  for (const [px, py] of [[-0.105, 0.10], [0.105, 0.10], [-0.115, -0.16], [0.115, -0.16]]) {
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.045, 0.018), suitMat);
    pocket.position.set(px, py, 0.155); pocket.rotation.x = -0.06; spine.add(pocket);
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), btnMat);
    btn.position.set(px, py + 0.005, 0.168); spine.add(btn);
  }
  for (let i = 0; i < 5; i++) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), btnMat);
    btn.position.set(0, 0.16 - i * 0.085, 0.165 - Math.abs(i - 2) * 0.006); spine.add(btn);
  }
  const paper = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 14),
    new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.9 }));
  paper.rotation.z = 0.5; paper.position.set(0.10, 0.02, -0.20); spine.add(paper);
}
// 可见身份细节: 白袖标(左臂)+腰带, 队友/全身一眼可辨, 普通人非军人
const leftArm = root.getObjectByName('LeftArm');
if (leftArm) {
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.09, 18, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.9, side: THREE.DoubleSide }));
  band.position.y = 0.10; leftArm.add(band);
}
const hips = root.getObjectByName('Hips');
if (hips) {
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.175, 0.055, 22, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x2a1c10, roughness: 0.55, side: THREE.DoubleSide }));
  belt.scale.z = 0.78; belt.position.y = 0.10; belt.name = 'fpBelt'; hips.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, 0.012),
    new THREE.MeshStandardMaterial({ color: 0xc9973f, roughness: 0.35, metalness: 0.7 }));
  buckle.position.set(0, 0.10, 0.135); buckle.name = 'fpBuckle'; hips.add(buckle);
}
}

export async function installRealistic({ weaponModels, player, fpBody, version, currentWeapon = 0 }) {
  const api = { ready: [false, false, false, false, false], soldierReady: false,
    parts: [null, null, null, null, null], clip: '', update() {}, weaponAnim() {} };
  window.__rw = api;
  const order = [currentWeapon, 0, 1, 2, 3, 4].filter((v, i, a) => a.indexOf(v) === i);
  const laserScene = { root: null };
  const installPromises = {};
  function installWeapon(idx) {
    // parallel preload: freeze (4) depends on laser (3); dedupe so the
    // laser is never installed twice concurrently.
    return installPromises[idx] ||= installWeaponOnce(idx);
  }
  async function installWeaponOnce(idx) {
    let root;
    if (idx === 4) {
      if (!laserScene.root) await installWeapon(3);
      root = laserScene.root.clone(true);
      // The laser root already carries alignWeapon's scale/position;
      // reset before re-aligning or the freeze gun gets double-transformed.
      root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.setScalar(1);
    } else {
      const gltf = await loadGlb(FILES[idx], version);
      root = gltf.scene;
      if (idx === 3) laserScene.root = root;
    }
    const glowMat = processWeapon(root, idx);
    const wrap = alignWeapon(root, idx);
    const wm = weaponModels[idx];
    if (!wm) return;
    for (const child of [...wm.children]) {
      if (child === wm.userData.hands?.sup || child === wm.userData.hands?.fire) continue;
      if (child.userData && child.userData.mag) continue;
      child.visible = false;
    }
    wm.add(wrap);
    wm.userData.muzzle = wrap.userData.muzzle;
    if (glowMat) wm.userData.glowMat = glowMat;
    api.parts[idx] = findParts(root);
    // Calibrate hands + reload prop onto the actual GLB parts.
    const A = ANCHORS[idx], hands = wm.userData.hands;
    if (hands?.sup) hands.sup.userData.basePos.set(...A.sup);
    if (hands?.fire) hands.fire.userData.basePos.set(...A.fire);
    wm.userData.rwReady = true;
    // ADS: sight line on screen centre (weapon scale is 1.34), gun far
    // enough that the receiver does not wall off the view.
    wm.userData.rwAdsY = -ALIGN[idx].sightY * 1.34 + 0.008;
    wm.userData.rwAdsZ = idx === 1 ? -0.35 : idx === 2 ? -0.38 : -0.32; // ADS枪放大+后收贴眼
    wm.userData.rwSightY = ALIGN[idx].sightY;
    wm.userData.rwMagHome = A.magHome;
    wm.userData.rwMagScale = A.magScale;
    const partBox = name => api.parts[idx][name] ? localBox(wm, api.parts[idx][name].node) : null;
    const magBox = partBox('magazine');
    if (magBox) {
      wm.userData.rwMagHome = [magBox.center.x, magBox.center.y, magBox.center.z,
                               idx === 0 ? 0.28 : -0.10];
      const prop = wm.userData.animProps?.mag;
      const propBox = prop ? localBox(wm, prop) : null;
      // Prop must match the GLB magazine size exactly: the old 1.3x
      // fudge still left it visibly smaller than the real magazine, so
      // the swap read as the hand holding a toy while the real mag
      // stayed on the gun. propBox is measured at prop scale 1.3.
      if (propBox) wm.userData.rwMagScale = [0, 1, 2].map(k => {
        const axis = 'xyz'[k];
        return THREE.MathUtils.clamp(1.3 * magBox.size[axis] / Math.max(propBox.size[axis], 0.01), 0.3, 2.6);
      });
    }
    const boltBox = partBox('bolt') || partBox('charge');
    if (boltBox) wm.userData.rwBoltAnchor = boltBox.center;
    const pumpBox = partBox('pump');
    if (pumpBox) wm.userData.rwPumpAnchor = pumpBox.center;
    (api.anchors ||= [])[idx] = { magHome: wm.userData.rwMagHome,
      magScale: wm.userData.rwMagScale,
      bolt: wm.userData.rwBoltAnchor?.toArray() || null,
      pump: wm.userData.rwPumpAnchor?.toArray() || null };
    api.ready[idx] = true;
  }
  // Preload ALL five weapons + character limbs in parallel during the
  // loading screen (game.js awaits api.allReady before fight starts).
  // The old idle-serial loading meant switching to a not-yet-loaded gun
  // flashed the procedural gun + old hands, then swapped mid-fight.
  // User decision 2026-12-16: all five guns back to the procedural
  // code-built models. Realistic GLB guns are NOT installed or
  // downloaded any more (cuts ~5MB from first stage entry); only the
  // Zhongshan-suit character (FP arms/legs, co-op teammate) loads.
  api.ready = [true, true, true, true, true]; // procedural guns always ready
  api.allReady = installSoldier()
    .catch(e => { api.soldierError = String(e && e.message || e); console.warn('realistic soldier fail', e); return false; });


  // ---- FP limbs from the character GLB (not procedural re-skin) ----
  // The character is one skinned mesh; triangles are split by their
  // dominant bone weight. Arms/hands are baked in the rifle-aim pose
  // and mounted in each weapon's hand groups (grip/reload animation
  // in game.js moves the groups, so contact alignment is preserved).
  // Legs are a skeleton clone filtered to hip/leg bones, animated by
  // the same mocap clips, replacing the procedural fpBody.
  function dominantBones(mesh) {
    const si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight;
    const bones = mesh.skeleton.bones, out = new Array(si.count);
    for (let i = 0; i < si.count; i++) {
      let best = 0, bw = -1;
      for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k);
        if (w > bw) { bw = w; best = si.getComponent(i, k); } }
      out[i] = bones[best]?.name || '';
    }
    return out;
  }
  function bakeLimb(mesh, boneSet, origin) {
    const geo = mesh.geometry, pos = geo.attributes.position,
      nor = geo.attributes.normal, uv = geo.attributes.uv,
      si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
    const dom = dominantBones(mesh);
    mesh.skeleton.update();
    const bm = mesh.skeleton.boneMatrices, m4 = new THREE.Matrix4(), v = new THREE.Vector3();
    const skinned = new Float32Array(pos.count * 3), skinnedN = new Float32Array(pos.count * 3);
    const bindM = mesh.bindMatrix, bindInv = mesh.bindMatrixInverse;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(bindM);
      let x = 0, y = 0, z = 0, nx = 0, ny = 0, nz = 0;
      const nv = new THREE.Vector3().fromBufferAttribute(nor, i);
      for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (!w) continue;
        m4.fromArray(bm, si.getComponent(i, k) * 16);
        const p2 = v.clone().applyMatrix4(m4), n2 = nv.clone().transformDirection(m4);
        x += p2.x * w; y += p2.y * w; z += p2.z * w;
        nx += n2.x * w; ny += n2.y * w; nz += n2.z * w; }
      const bp = new THREE.Vector3(x, y, z).applyMatrix4(bindInv);
      skinned.set([bp.x - origin.x, bp.y - origin.y, bp.z - origin.z], i * 3);
      const nl = Math.hypot(nx, ny, nz) || 1;
      skinnedN.set([nx / nl, ny / nl, nz / nl], i * 3);
    }
    const idx = geo.index.array, groups = geo.groups.length ? geo.groups
      : [{ start: 0, count: idx.length, materialIndex: 0 }];
    const remap = new Map(), P = [], N = [], U = [], I = [], G = [];
    const pushVert = vi => { let r = remap.get(vi);
      if (r === undefined) { r = P.length / 3; remap.set(vi, r);
        P.push(skinned[vi*3], skinned[vi*3+1], skinned[vi*3+2]);
        N.push(skinnedN[vi*3], skinnedN[vi*3+1], skinnedN[vi*3+2]);
        if (uv) U.push(uv.getX(vi), uv.getY(vi)); }
      return r; };
    for (const g of groups) {
      const start = I.length;
      for (let t = g.start; t + 2 < g.start + g.count; t += 3) {
        const a = idx[t], b = idx[t+1], c = idx[t+2];
        const hits = [dom[a], dom[b], dom[c]].filter(n => boneSet.has(n)).length;
        if (hits === 3) I.push(pushVert(a), pushVert(b), pushVert(c)); // all-vertex: edge tris stretch to excluded bones
      }
      if (I.length > start) G.push({ start, count: I.length - start, materialIndex: g.materialIndex || 0 });
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    if (uv) out.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    out.setIndex(I); out.groups = G;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const m = new THREE.Mesh(out, mats.map(mt => mt.clone()));
    m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false;
    return m;
  }
  const ARM_L = new Set(['LeftForeArm','LeftHand', // forearm+hand only: upper arm reaches the eye and fills the screen
    ...['Thumb','Index','Middle','Ring','Pinky'].flatMap(f => [1,2,3,4].map(i => `LeftHand${f}${i}`))]);
  const ARM_R = new Set([...ARM_L].map(n => n.replace('Left', 'Right')));
  const LEGS = new Set(['Hips','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','LeftToe_End',
    'RightUpLeg','RightLeg','RightFoot','RightToeBase','RightToe_End']);
  function filterToBones(mesh, boneSet) {
    mesh.geometry = mesh.geometry.clone();
    const geo = mesh.geometry, dom = dominantBones(mesh), idx = geo.index.array;
    const groups = geo.groups.length ? geo.groups : [{ start:0, count: idx.length, materialIndex:0 }];
    const I = [], G = [];
    for (const g of groups) { const start = I.length;
      for (let t = g.start; t + 2 < g.start + g.count; t += 3) {
        const a = idx[t], b = idx[t+1], c = idx[t+2];
        if ([dom[a], dom[b], dom[c]].filter(n => boneSet.has(n)).length === 3) I.push(a, b, c);
      }
      if (I.length > start) G.push({ start, count: I.length - start, materialIndex: g.materialIndex || 0 });
    }
    geo.setIndex(I); geo.groups = G;
  }

  async function installSoldier() {
    const gltf = await loadGlb('rw-soldier', version);
    const root = gltf.scene;
    root.scale.setScalar(1.80 / 1.97);
    decorateSoldier(root);
    const mixer = new THREE.AnimationMixer(root);
    const actions = {};
    for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
    // Mixamo 持枪动作(2026-12-17 下载, 已离线重定向为精简数据懒加载):
    // 覆盖待机/走/跑/瞄准/开火/换弹/蹲/跳/受击/死亡, 旧 GLB 动作保留作
    // strafe/back/roll 等 Mixamo 未覆盖项的兜底。
    const decodeClips = DATA => {
      const clips = {};
      for (const [name, c] of Object.entries(DATA.clips)) {
        const bin = atob(c.data), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const vals = new Int16Array(bytes.buffer);
        const stride = DATA.bones.length * 4 + 3, tracks = [];
        const times = new Float32Array(c.frames);
        for (let f = 0; f < c.frames; f++) times[f] = Math.min(f / c.fps, c.dur);
        DATA.bones.forEach((bone, bi) => {
          const q = new Float32Array(c.frames * 4);
          for (let f = 0; f < c.frames; f++)
            for (let k = 0; k < 4; k++) q[f * 4 + k] = vals[f * stride + bi * 4 + k] / 32767;
          tracks.push(new THREE.QuaternionKeyframeTrack(bone + '.quaternion', times, q));
        });
        const hp = new Float32Array(c.frames * 3);
        for (let f = 0; f < c.frames; f++)
          for (let k = 0; k < 3; k++)
            hp[f * 3 + k] = vals[f * stride + DATA.bones.length * 4 + k] / 32767 * 2;
        tracks.push(new THREE.VectorKeyframeTrack('Hips.position', times, hp));
        clips[name] = new THREE.AnimationClip(name, c.dur, tracks);
      }
      return clips;
    };
    // Kevin Iglesias 八方向移动(横移/后退/斜向), Mixamo 主力动作之外补齐
    const moveClip = (st, run) => {
      const f = st.dirF || 0, sd = st.dirS || 0, pre = run ? 'Kevin run-' : 'Kevin walk-';
      if (f < -0.4 && sd < -0.65) return pre + 'backwardleft';
      if (f < -0.4 && sd > 0.65) return pre + 'backwardright';
      if (f > 0.4 && sd < -0.65) return pre + 'forwardleft';
      if (f > 0.4 && sd > 0.65) return pre + 'forwardright';
      if (f < -0.4) return pre + 'backward';
      if (sd < -0.65) return pre + 'left';
      if (sd > 0.65) return pre + 'right';
      return null;
    };
    let mixamoClips = null, kevinClips = null;
    try {
      const { MIXAMO } = await import(`./mixamo-clips.js?v=${version}`);
      mixamoClips = decodeClips(MIXAMO);
      const map = { idle: 'Rifle idle (low ready)', aim: 'Rifle aim idle',
        walk: 'Rifle walk (aiming)', run: 'Rifle run', fire: 'Rifle fire (full auto)',
        reload: 'Rifle reload', jump: 'Jump', hit: 'Rifle hit from front',
        death: 'Rifle death (fall forward)', crouch: 'Crouch aim idle' };
      for (const [mx, slot] of Object.entries(map))
        if (mixamoClips[mx]) actions[slot] = mixer.clipAction(mixamoClips[mx]);
      actions['Rifle sprint'] = mixer.clipAction(mixamoClips.run);
      api.mixamo = Object.keys(mixamoClips);
    } catch (e) { console.warn('mixamo clips fail, GLB clips fallback', e); }
    try {
      const { KEVIN } = await import(`./kevin-clips.js?v=${version}`);
      kevinClips = decodeClips(KEVIN);
      for (const [name, clip] of Object.entries(kevinClips))
        actions['Kevin ' + name] = mixer.clipAction(clip);
      api.kevin = Object.keys(kevinClips);
    } catch (e) { console.warn('kevin clips fail', e); }
    // ---- shared full-body actor (own body + co-op mate) ----
    // Kevin per-weapon reload (2026-12-19): rifle=AssaultRifle_Reload,
    // sniper=Rifle_Reload (long bolt gun), shotgun=Gun_Reload02 (generic
    // two-hand gun, distinct from rifle), laser/freeze=Gun_Reload01
    // (same chassis, energy-cell swap). Reload clip is time-scaled to
    // the game's actual reload duration (stats/combo/shells already in
    // st.reloadDur); no gameplay numbers change. Death rotates Kevin
    // Death01/02/03; hurt rotates Kevin Damage01/02 + Mixamo hit with a
    // 1.1s cooldown so continuous fire cannot twitch-restart it.
    // Downed (co-op revive) semantics are untouched in game.js (hp=1,
    // revive timer, both-down ends stage); only the fall pose rotates.
    const RELOAD_CLIPS = ['Kevin reload-rifle', 'Kevin reload-gun2',
      'Kevin reload-sniper', 'Kevin reload-gun1', 'Kevin reload-gun1'];
    const RELOAD_FALLBACK_DUR = [1.4, 1.8, 2.0, 1.6, 1.5]; // base rl, only if sender omits reloadDur
    const DEATH_CLIPS = ['Kevin death1', 'Kevin death2', 'Kevin death3'];
    const HURT_CLIPS = ['Kevin damage1', 'Kevin damage2', 'Rifle hit from front'];
    function makeActor(mixer, acts, onClip) {
      let cur = null, curName = null, wasDown = false, deathPick = null, deathIdx = 0;
      let hurtIdx = 0, hurtT = 0, hurtCD = 0, prevReload = 0, hurtPick = null;
      // 叠加层: 移动/跳跃中换弹或受击时, 基础层继续迈步/腾空, 换弹/受击
      // 剪辑以部分权重叠加 (此前整段换弹剪辑独占, 队友滑步横移/空中僵直)。
      let overlay = null, overlayName = null, overlayW = 0;
      const fin = (v, d) => Number.isFinite(v) ? v : d;
      const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
      const play = (name, loop = true, speed = 1, fade = 0.18, force = false) => {
        const a = acts[name]; if (!a) return null;
        a.timeScale = clamp(fin(speed, 1), 0.05, 4);
        if (cur === a && !force) { a.paused = false; return a; }
        a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
        a.clampWhenFinished = !loop; a.fadeIn(fade); a.play();
        if (cur && cur !== a) cur.fadeOut(fade);
        cur = a; curName = name;
        if (!overlay) onClip(name, a, name);
        return a;
      };
      const setOverlay = (name, speed, targetW, force = false) => {
        if (!name || !acts[name]) {
          if (overlay) { overlay.fadeOut(0.12); overlay = null; overlayName = null;
            if (cur) { cur.setEffectiveWeight(1); onClip(curName, cur, curName); } }
          overlayW = 0; return null;
        }
        const a = acts[name];
        a.timeScale = clamp(fin(speed, 1), 0.05, 4);
        if (overlay !== a || force) {
          if (overlay && overlay !== a) overlay.fadeOut(0.12);
          a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true;
          a.enabled = true; a.setEffectiveWeight(0); a.play();
          overlay = a; overlayName = name;
        }
        overlayW = targetW;
        onClip(name, a, curName);
        return a;
      };
      const update = (dtRaw, st) => {
        if (!st) return;
        // 毒状态钳制: 极大 speed 曾让 timeScale=1.35e8, NaN dt 毒化 mixer
        const dt = clamp(fin(dtRaw, 0), 0, 0.1);
        const sp = clamp(fin(st.speed, 0), 0, 9);
        const prog = clamp(fin(typeof st.reloading === 'number' ? st.reloading : 0, 0), 0, 1);
        const hurt = clamp(fin(st.hurt, 0), 0, 1);
        const recoil = clamp(fin(st.recoil, 0), 0, 1);
        const dirSt = { dirF: clamp(fin(st.dirF, 1), -1, 1),
          dirS: clamp(fin(st.dirS, 0), -1, 1) };
        const prevProg = prevReload; prevReload = prog;
        hurtCD -= dt; if (hurtT > 0) hurtT -= dt;
        const down = !!(st.dead || st.down);
        if (down || st.roll) setOverlay(null);
        if (down && !wasDown) {
          const cands = DEATH_CLIPS.filter(n => acts[n]);
          deathPick = cands.length ? cands[deathIdx++ % cands.length]
            : 'Rifle death (fall forward)';
          play(deathPick, false, 1, 0.12, true);
        } else if (down) play(deathPick || 'Rifle death (fall forward)', false);
        else if (st.roll) play('Forward roll', false, 1.6);
        else {
          // 基础层: 腾空/蹲/移动/开火/待机 (换弹受击不再独占基础层)
          const base = () => {
            if (st.airborne) play('Jump', false, 1.3);
            else if (st.crouch && sp <= 0.4) play('Crouch aim idle');
            else if (sp > 6) play(moveClip(dirSt, true) || 'Rifle sprint', true, sp / 5.5);
            else if (sp > 3.2) play(moveClip(dirSt, true) || 'Rifle run', true, sp / 5.5);
            else if (sp > 0.4) play(moveClip(dirSt, false) || 'Rifle walk (aiming)', true, sp / 2.2);
            else if (recoil > 0.45) play('Rifle fire (full auto)', true, 2.2);
            else play(st.ads ? 'Rifle aim idle' : 'Rifle idle (low ready)');
          };
          const moving = sp > 0.4 || st.airborne;
          if (prog > 0) {
            const w = clamp(Math.round(fin(st.weapon, 0)), 0, 4);
            const name = acts[RELOAD_CLIPS[w]] ? RELOAD_CLIPS[w] : 'Rifle reload';
            const a = acts[name];
            if (a) {
              const dur = a.getClip().duration;
              const rd = clamp(fin(st.reloadDur, 0) > 0 ? st.reloadDur
                : RELOAD_FALLBACK_DUR[w], 0.2, 4);
              // 进度跳变(丢包/新一轮换弹)同样 resync 剪辑时间: 此前只认
              // 大幅倒退, 前跳 0.6 时队友换弹动作落后发送方近一秒
              const fresh = (moving ? overlay !== a : cur !== a) ||
                prevProg <= 0 || prog < prevProg - 0.15 ||
                prog > prevProg + 0.25;
              if (moving) {
                base();
                const ov = setOverlay(name, dur / rd, 0.72, fresh);
                if (fresh && ov) ov.time = Math.min(prog, 0.98) * dur;
              } else {
                setOverlay(null);
                play(name, false, dur / rd, 0.12, fresh);
                if (fresh) a.time = Math.min(prog, 0.98) * dur; // sync to sender progress
              }
            } else base();
          } else if (hurt > 0.55 && hurtCD <= 0 && hurtT <= 0) {
            const cands = HURT_CLIPS.filter(n => acts[n]);
            hurtPick = cands.length ? cands[hurtIdx++ % cands.length] : null;
            if (hurtPick) {
              const dur = acts[hurtPick].getClip().duration;
              const speed = Math.min(2.4, dur / 0.7); // ~0.7s stagger, latched
              hurtT = dur / speed; hurtCD = 1.1;
              if (moving) { base(); setOverlay(hurtPick, speed, 0.65, true); }
              else { setOverlay(null); play(hurtPick, false, speed, 0.10, true); }
            } else { setOverlay(null); base(); }
          } else if (hurtT > 0 && hurtPick) {
            // 受击闩锁: 移动中叠加层续播, 静止时基础层续播
            if (moving) { base();
              if (overlayName !== hurtPick) {
                const dur = acts[hurtPick].getClip().duration;
                setOverlay(hurtPick, Math.min(2.4, dur / 0.7), 0.65, true); } }
            else if (overlay) { setOverlay(null);
              const dur = acts[hurtPick].getClip().duration;
              play(hurtPick, false, Math.min(2.4, dur / 0.7), 0.10, true); }
          } else { setOverlay(null); base(); }
        }
        wasDown = down;
        if (overlay) { // 叠加权重平滑; 基础层让出部分权重防双倍姿态
          const w = overlay.getEffectiveWeight();
          const nw = w + (overlayW - w) * (1 - Math.exp(-dt * 14));
          overlay.setEffectiveWeight(nw);
          if (cur && cur !== overlay) cur.setEffectiveWeight(1 - nw * 0.35);
        }
        mixer.update(dt);
      };
      return { play, update };
    }
    const actor = makeActor(mixer, actions, (n, a, b) => { api.clip = n; api.clipAction = a; api.baseClip = b; });
    const play = actor.play;
    if (player) {
      for (const child of [...player.group.children]) child.visible = false;
      player.group.add(root);
    }
    // FP arms/hands: bake in rifle-aim pose, mount into hand groups.
    let legMixer = null, legPlay = null;
    try {
      play('Rifle aim idle'); mixer.update(0.05);
      root.updateMatrixWorld(true);
      const skinnedMeshes = [];
      root.traverse(o => { if (o.isSkinnedMesh) skinnedMeshes.push(o); });
      const handPos = name => { const b = root.getObjectByName(name);
        const v = new THREE.Vector3(); b.getWorldPosition(v);
        return root.worldToLocal(v.clone()); };
      if (skinnedMeshes.length) {
        // FP hands: keep the per-weapon procedural hands (skin + navy
        // Zhongshan sleeves, fingers wrapped on each gun's fore-end /
        // grip, reload animation binds them to the magazine). The
        // baked GLB forearm/hands mounted here before were misaligned
        // with the procedural guns: mostly hidden inside/behind the
        // gun (no visible hand holding it) with stray pale hand chunks
        // floating on the sniper. Remove any such holder and make
        // sure the procedural hand children are visible on all five.
        for (const wm of weaponModels) {
          const hands = wm.userData.hands; if (!hands) continue;
          for (const grp of [hands.sup, hands.fire]) {
            if (!grp) continue;
            for (const c of [...grp.children]) {
              if (c.userData && c.userData.fpArm) grp.remove(c);
              else c.visible = true;
            }
          }
        }
        api.fpArms = { procedural: true };
        api.fpArmsReady = true;
      }
      // FP legs: skeleton clone filtered to hips/legs, mocap gait.
      if (fpBody) {
        const legsRoot = SkeletonUtils.clone(root);
        legsRoot.traverse(o => { if (o.isSkinnedMesh) { filterToBones(o, LEGS);
            // 低头视角腿部提亮: 藏青布料在地面阴影里几乎全黑看不见
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            o.material = mats.map(m => { if (!m) return m; const c = m.clone();
              if (c.name === 'Outfit') { c.map = null; c.color.set(0x3d4756); }
              if (c.name.startsWith('Oxford')) c.color.set(0x8a6844); return c; });
            if (o.material.length === 1) o.material = o.material[0];
          } else if (o.isMesh && o.name !== 'fpBelt' && o.name !== 'fpBuckle') o.visible = false; });
        // 腰部实心收口(2026-12-22 真机低头截图): 按骨骼过滤后 Hips 以上
        // 三角被截断, 低头看到敞口空心圆筒内壁。加中山装下摆+腰盖封口:
        // 扁椭球盖住截面, 下摆裙筒遮住截断边缘到大腿的过渡。
        const legHips = legsRoot.getObjectByName('Hips');
        if (legHips) {
          const hemMat = new THREE.MeshStandardMaterial({ color: 0x333d4c, roughness: 0.92, side: THREE.DoubleSide });
          const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), hemMat);
          cap.scale.set(0.184, 0.055, 0.146); cap.position.y = 0.040; cap.name = 'fpWaistCap';
          // 腰带下移贴住腰盖, 免得冲刺低头时腰带环悬空(只改 FP 腿克隆, 队友全身不变)
          legsRoot.traverse(o => { if (o.name === 'fpBelt' || o.name === 'fpBuckle') o.position.y -= 0.025; });
          legHips.add(cap);
          const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.192, 0.15, 24, 1, true), hemMat);
          hem.scale.z = 0.80; hem.position.y = -0.045; hem.name = 'fpWaistHem';
          legHips.add(hem);
        }
        legMixer = new THREE.AnimationMixer(legsRoot);
        const legActions = {};
        for (const clip of gltf.animations) legActions[clip.name] = legMixer.clipAction(clip);
        if (mixamoClips) { // 第一人称腿步态同步 Mixamo 走/跑/待机
          legActions['Rifle walk (aiming)'] = legMixer.clipAction(mixamoClips.walk);
          legActions['Rifle run'] = legMixer.clipAction(mixamoClips.run);
          legActions['Rifle sprint'] = legMixer.clipAction(mixamoClips.run);
          legActions['Rifle idle (low ready)'] = legMixer.clipAction(mixamoClips.idle);
        }
        if (kevinClips) for (const [name, clip] of Object.entries(kevinClips))
          legActions['Kevin ' + name] = legMixer.clipAction(clip);
        let legCur = null;
        legPlay = (name, speed = 1, loop = true) => { const a = legActions[name]; if (!a) return;
          a.timeScale = Math.min(4, Math.max(0.05, Number.isFinite(speed) ? speed : 1));
          api.legClip = name;
          if (legCur === a) { a.paused = false; return; }
          a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
          a.clampWhenFinished = !loop; a.fadeIn(0.18); a.play();
          if (legCur) legCur.fadeOut(0.18);
          legCur = a; };
        for (const c of [...fpBody.group.children]) c.visible = false;
        legsRoot.rotation.y = Math.PI; legsRoot.position.z = -0.40; legsRoot.scale.multiplyScalar(1.10); fpBody.group.add(legsRoot); // 前移: 低头可见腰腿靴(原-0.10几乎全在相机正下方出画; -0.34 时靴子仍在画面下缘外, 2026-12-22 真机截图再前移)
        api.fpLegsReady = true;
      }
    } catch (e) { console.warn('fp limbs fail', e); }
    api.soldierReady = true; api.soldierRoot = root;
    api.update = (dtRaw, st) => {
      if (!st) return;
      const dt = Math.min(0.1, Math.max(0, Number.isFinite(dtRaw) ? dtRaw : 0));
      const sp = Math.min(9, Math.max(0, Number.isFinite(st.speed) ? st.speed : 0));
      const dirSt = { dirF: Math.min(1, Math.max(-1, Number.isFinite(st.dirF) ? st.dirF : 1)),
        dirS: Math.min(1, Math.max(-1, Number.isFinite(st.dirS) ? st.dirS : 0)) };
      actor.update(dt, st);
      if (legMixer && legPlay) {
        // 低头腿: 翻滚/跳跃用对应剪辑 (此前只按速度选走跑待机,
        // 翻滚低头看到站立腿、跳跃看到走路腿)
        if (st.roll) legPlay('Forward roll', 1.6, false);
        else if (st.airborne) legPlay('Jump', 1.3, false);
        else if (sp > 6) legPlay(moveClip(dirSt, true) || 'Rifle sprint', sp / 5.5);
        else if (sp > 3.2) legPlay(moveClip(dirSt, true) || 'Rifle run', sp / 5.5);
        else if (sp > 0.4) legPlay(moveClip(dirSt, false) || 'Rifle walk (aiming)', sp / 2.2);
        else legPlay('Rifle idle (low ready)');
        legMixer.update(dt);
      }
    };
    // 联机队友: 克隆中山装全身 + Mixamo 持枪动作 + 程序化步枪挂右手
    api.attachMate = async mate => {
      if (!mate) return false; mate.userData ||= {}; if (mate.userData.mxAttached) return false;
      mate.userData.mxAttached = true;
      try {
        const mateRoot = SkeletonUtils.clone(root);
        mateRoot.scale.copy(root.scale);
        mateRoot.rotation.y = Math.PI; // GLB 面朝 +Z, 游戏 yaw 0 朝 -Z(北), 翻转对齐队友朝向
        for (const c of [...mate.group.children]) c.visible = false;
        mate.group.add(mateRoot);
        const mMixer = new THREE.AnimationMixer(mateRoot);
        const mActions = {};
        for (const clip of gltf.animations) mActions[clip.name] = mMixer.clipAction(clip);
        if (mixamoClips) {
          const map = { idle: 'Rifle idle (low ready)', aim: 'Rifle aim idle',
            walk: 'Rifle walk (aiming)', run: 'Rifle run', fire: 'Rifle fire (full auto)',
            reload: 'Rifle reload', jump: 'Jump', hit: 'Rifle hit from front',
            death: 'Rifle death (fall forward)', crouch: 'Crouch aim idle' };
          for (const [mx, slot] of Object.entries(map))
            if (mixamoClips[mx]) mActions[slot] = mMixer.clipAction(mixamoClips[mx]);
          mActions['Rifle sprint'] = mMixer.clipAction(mixamoClips.run);
        }
        if (kevinClips) for (const [name, clip] of Object.entries(kevinClips))
          mActions['Kevin ' + name] = mMixer.clipAction(clip);
        const mateActor = makeActor(mMixer, mActions, (n, a, b) => { api.mateClip = n; api.mateAction = a; api.mateBaseClip = b; });
        const mateGuns = []; let mateWeapon = -1, mateSwitchSm = 0;
        api.updateMate = (dtRaw, st) => {
          const dt = Math.min(0.1, Math.max(0, Number.isFinite(dtRaw) ? dtRaw : 0));
          mateActor.update(dt, st || {});
          const w = Math.min(4, Math.max(0,
            Math.round(Number.isFinite(st?.weapon) ? st.weapon : 0)));
          if (mateGuns.length && w !== mateWeapon) { // 队友枪随当前武器切换
            mateWeapon = w;
            mateGuns.forEach((g, i) => { g.visible = i === w; });
            api.mateGun = mateGuns[w];
          }
          // 切枪姿态: 持枪下沉+枪口下压 (此前 switching 字段被忽略,
          // 队友枪瞬间换形无收枪动作); 开火后坐枪身后移
          mateSwitchSm += ((st?.switching ? 1 : 0) - mateSwitchSm) *
            (1 - Math.exp(-dt * 10));
          const recoil = Math.min(1, Math.max(0,
            Number.isFinite(st?.recoil) ? st.recoil : 0));
          for (const gun of mateGuns) {
            gun.position.set(0.02, 0.05 - mateSwitchSm * 0.09,
              0.10 + recoil * 0.03);
            gun.rotation.set(1.35 + mateSwitchSm * 0.55, 0, 0.15);
          }
        };
        // 程序化五枪挂右手骨骼(藏双手模型, 只留枪身), 按队友当前武器显隐
        try {
          const wep = await import(`./models/weapons.js?v=${version}`);
          const hand = mateRoot.getObjectByName('RightHand');
          for (let i = 0; i < 5; i++) {
            const gun = wep.buildWeapon(i);
            if (gun.userData.hands) { gun.userData.hands.sup.visible = false;
              gun.userData.hands.fire.visible = false; }
            gun.scale.setScalar(i === 2 ? 0.54 : 0.62); // 狙击更长, 略缩防穿身
            gun.position.set(0.02, 0.05, 0.10);
            gun.rotation.set(1.35, 0, 0.15);
            gun.visible = i === 0;
            if (hand) hand.add(gun);
            mateGuns.push(gun);
          }
          api.mateGun = mateGuns[0];
        } catch (e) { console.warn('mate gun fail', e); }
        api.mateRoot = mateRoot;
        return true;
      } catch (e) { console.warn('attachMate fail', e); mate.userData.mxAttached = false; return false; }
    };
  }
  api.weaponAnim = (idx, { pumpK = 0, boltK = 0, rl = 0, reloading = false } = {}) => {
    const parts = api.parts[idx]; if (!parts) return;
    if (parts.pump) parts.pump.node.position.z = parts.pump.base.z + pumpK * 0.055;
    if (parts.bolt) { parts.bolt.node.position.z = parts.bolt.base.z + boltK * 0.045;
      parts.bolt.node.rotation.x = -boltK * 0.5; }
    if (parts.charge) parts.charge.node.position.z = parts.charge.base.z + boltK * 0.04;
    if (parts.magazine) {
      const m = parts.magazine;
      // Hand grabs at rl=0.16 and seats the new mag by rl=0.86; the
      // reload prop (same centre/size) covers the gap so the swap is
      // invisible and the hand is on the magazine the whole time.
      m.node.visible = !(reloading && rl >= 0.16 && rl < 0.88);
      m.node.position.y = m.base.y;
    }
  };
  return api;
}

// ---- 菜单「查看角色」预览: 与战斗内同一 GLB + 同一套中山装装扮 ----
// 只在用户点开时懒加载(不阻塞菜单首载); renderer/scene 全程复用一个
// 上下文(商店预览泄漏教训), 关闭只停 RAF。拖动旋转, 松手缓转。
let _pv = null;
export async function mountCharacterPreview(canvas, version) {
  if (!_pv) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(Number.isFinite(Number(devicePixelRatio)) && Number(devicePixelRatio) > 0 ? Number(devicePixelRatio) : 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xfff2dd, 0x40342a, 1.5));
    const key = new THREE.DirectionalLight(0xffe2b0, 2.8); key.position.set(2, 3, 3); scene.add(key);
    const rim = new THREE.DirectionalLight(0x9fc4e8, 1.6); rim.position.set(-3, 1.5, -2); scene.add(rim);
    const fill = new THREE.DirectionalLight(0xffffff, 0.7); fill.position.set(0, 1, 4); scene.add(fill);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(0.85, 40),
      new THREE.MeshStandardMaterial({ color: 0x2a2118, roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = 0.001; scene.add(ground);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.80, 0.85, 48),
      new THREE.MeshBasicMaterial({ color: 0xc9973f, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.004; scene.add(ring);
    _pv = { renderer, scene, root: null, mixer: null, raf: 0, rotY: 0.35, drag: null, ready: false };
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', e => { _pv.drag = { id: e.pointerId, x: e.clientX };
      try { canvas.setPointerCapture(e.pointerId); } catch {} });
    canvas.addEventListener('pointermove', e => { if (!_pv.drag || e.pointerId !== _pv.drag.id) return;
      _pv.rotY += (e.clientX - _pv.drag.x) * 0.012; _pv.drag.x = e.clientX; });
    const end = e => { if (_pv.drag && e.pointerId === _pv.drag.id) _pv.drag = null; };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  }
  const pv = _pv;
  if (!pv.root) {
    const gltf = await loadGlb('rw-soldier', version);
    const root = gltf.scene;
    root.scale.setScalar(1.80 / 1.97);
    decorateSoldier(root);
    root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
    pv.scene.add(root); pv.root = root;
    pv.mixer = new THREE.AnimationMixer(root);
    const idle = gltf.animations.find(c => /idle/i.test(c.name)) || gltf.animations[0];
    if (idle) pv.mixer.clipAction(idle).play();
    let mesh = 0, skinned = 0;
    root.traverse(o => { if (o.isMesh) { mesh++; if (o.isSkinnedMesh) skinned++; } });
    pv.info = { mesh, skinned, clip: idle?.name || null };
    pv.ready = true;
  }
  const cam = new THREE.PerspectiveCamera(36, 1, 0.05, 30);
  cam.position.set(0, 1.15, 2.85); cam.lookAt(0, 0.92, 0);
  cancelAnimationFrame(pv.raf);
  let last = performance.now();
  const tick = now => {
    if (!canvas.isConnected || canvas.offsetParent === null) return;
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    const w = canvas.clientWidth || 300, h = canvas.clientHeight || 300;
    const dpr = Number(devicePixelRatio);
    const pr = Math.min(Number.isFinite(dpr) && dpr > 0 ? dpr : 1, 1.5);
    if (pv.renderer.getPixelRatio() !== pr) pv.renderer.setPixelRatio(pr);
    // 宽或高任一变化都重设背板: 此前只查宽度, 仅高度变化(地址栏/分屏)
    // 背板与 aspect 残留旧值画面拉伸
    if (canvas.width !== Math.round(w * pr) || canvas.height !== Math.round(h * pr)) {
      pv.renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    if (!pv.drag) pv.rotY += dt * 0.45;
    if (pv.root) pv.root.rotation.y = pv.rotY;
    pv.mixer?.update(dt);
    pv.renderer.render(pv.scene, cam);
    pv.raf = requestAnimationFrame(tick);
  };
  pv.raf = requestAnimationFrame(tick);
  return { ready: true, info: pv.info, stop: () => cancelAnimationFrame(pv.raf) };
}
export function characterPreviewState() {
  return _pv ? { ready: _pv.ready, info: _pv.info || null } : { ready: false, info: null };
}
