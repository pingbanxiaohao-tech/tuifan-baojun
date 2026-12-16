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

const FILES = ['rw-ak', 'rw-shotgun', 'rw-sniper', 'rw-laser'];
const ALIGN = [
  { len: 1.50, sightY: 0.105 },
  { len: 1.52, sightY: 0.115 },
  { len: 1.58, sightY: 0.115 },
  { len: 1.26, sightY: 0.10 },
  { len: 1.26, sightY: 0.10 },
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
        else mat.color.lerp(new THREE.Color(0x9fc8dd), 0.45);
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
    can.rotation.x = Math.PI / 2; can.position.set(0, -0.16, -0.02); root.add(can);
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
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const s = ALIGN[idx].len / Math.max(size.z, 0.01);
  const wrap = new THREE.Group();
  root.scale.setScalar(s);
  root.position.set(-(box.min.x + box.max.x) / 2 * s,
    ALIGN[idx].sightY - box.max.y * s, -0.98 - box.min.z * s);
  wrap.add(root);
  wrap.userData.muzzle = new THREE.Vector3(0, ALIGN[idx].sightY - 0.03, -0.98);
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

export async function installRealistic({ weaponModels, player, version, currentWeapon = 0 }) {
  const api = { ready: [false, false, false, false, false], soldierReady: false,
    parts: [null, null, null, null, null], clip: '', update() {}, weaponAnim() {} };
  window.__rw = api;
  const order = [currentWeapon, 0, 1, 2, 3, 4].filter((v, i, a) => a.indexOf(v) === i);
  const laserScene = { root: null };
  async function installWeapon(idx) {
    let root;
    if (idx === 4) {
      if (!laserScene.root) await installWeapon(3);
      root = laserScene.root.clone(true);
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
    api.ready[idx] = true;
  }
  // Current weapon first (visible now). Other weapons load one at a time
  // in idle gaps so fight start is not competing with ~4MB of GLBs;
  // procedural fallback covers a swap before its GLB lands. The soldier
  // body is never visible in first person, so it loads last on long idle.
  const idle = (ms) => new Promise(r => {
    if (window.requestIdleCallback) requestIdleCallback(r, { timeout: ms });
    else setTimeout(r, Math.min(ms, 2000)); });
  (async () => {
    try { await installWeapon(order[0]); } catch (e) { console.warn('realistic weapon fail', order[0], e); }
    for (const idx of order.slice(1)) {
      await idle(4000);
      try { await installWeapon(idx); } catch (e) { console.warn('realistic weapon fail', idx, e); }
    }
    await idle(20000);
    try { await installSoldier(); } catch (e) { console.warn('realistic soldier fail', e); }
  })();

  async function installSoldier() {
    const gltf = await loadGlb('rw-soldier', version);
    const root = gltf.scene;
    root.scale.setScalar(1.80 / 1.97);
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
    const mixer = new THREE.AnimationMixer(root);
    const actions = {};
    for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
    let cur = null;
    function play(name, { loop = true, speed = 1, fade = 0.18 } = {}) {
      const a = actions[name]; if (!a) return;
      a.timeScale = speed;
      if (cur === a) { a.paused = false; return; }
      a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
      a.clampWhenFinished = !loop; a.fadeIn(fade); a.play();
      if (cur) cur.fadeOut(fade);
      cur = a; api.clip = name;
    }
    if (player) {
      for (const child of [...player.group.children]) child.visible = false;
      player.group.add(root);
    }
    api.soldierReady = true; api.soldierRoot = root;
    api.update = (dt, st) => {
      if (!st) return;
      const sp = st.speed || 0;
      if (st.dead) play('Rifle death (fall forward)', { loop: false });
      else if (st.roll) play('Forward roll', { loop: false, speed: 1.6 });
      else if (st.reloading > 0) play('Rifle reload', { speed: 1 / Math.max(st.reloadDur || 1.6, 0.4) * 1.9 });
      else if (st.hurt > 0.55) play('Rifle hit from front', { loop: false, speed: 1.8 });
      else if (st.airborne) play('Jump', { loop: false, speed: 1.3 });
      else if (sp > 6) play('Rifle sprint', { speed: sp / 7.4 });
      else if (sp > 3.2) play(st.dirF < -0.4 ? 'Rifle walk back (aiming)' : 'Rifle run', { speed: sp / 5.5 });
      else if (sp > 0.4) {
        if (Math.abs(st.dirS) > 0.65) play(st.dirS > 0 ? 'Rifle strafe right (aiming)' : 'Rifle strafe left (aiming)', { speed: sp / 2.2 });
        else if (st.dirF < -0.4) play('Rifle walk back (aiming)', { speed: sp / 2.2 });
        else play('Rifle walk (aiming)', { speed: sp / 2.2 });
      }
      else if (st.recoil > 0.45) play('Rifle fire (full auto)', { speed: 2.2 });
      else play(st.ads ? 'Rifle aim idle' : 'Rifle idle (low ready)');
      mixer.update(dt);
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
      if (reloading && rl > 0.12 && rl < 0.78) m.node.visible = false;
      else { m.node.visible = true;
        const k = reloading ? Math.sin(Math.min(rl / 0.12, 1) * Math.PI / 2) : 0;
        m.node.position.y = m.base.y - k * 0.02; }
    }
  };
  return api;
}
