// 钢铁沙皇 (THE STEEL TSAR) — stage 7 boss.
// Tall oppressive humanoid (~6.0 local, game scales 2.05x ≈ 12.3m, same size
// class as stages 1-6): black-steel plate armour, deep-red cape, tiger-stripe
// pauldrons, fur collar, cold tsar face (grey beard, red eyes, steel crown
// over a red velvet cap), greatsword in the right hand, tower shield on the
// left forearm. Weak point: red-glowing double-headed-eagle emblem set into
// the chest cuirass (front), x4 exposed.
// Death: drops to his knees, bows onto the planted sword, crown slips,
// eagle core + eyes extinguish, cape spreads behind him.
// update(t,{speed,attacking,phase2,dead,weakExposed,jumping,jumpK,crouch})
// attacking = diagonal greatsword slash cycle; crouch = wind-up (squat,
// sword raised overhead, shield up, roaring); jumping/jumpK = overhead
// heavy cleave: raise (k<0.35) -> smash down (0.35-0.58) -> recover.
import * as THREE from 'three';
import { MAT, normalFromTex } from '../materials.js?v=20270101-1209';
import { mesh, sphere, capsule, cyl, torus, rbox, lathe, ell, group, mergeByMaterial, grimify, scarSlash, muscle, fold, vein, stitches, rivets, tufts, bakeVertexAO, remergeJoints } from './helpers.js?v=20270101-1209';

function canvasTex(draw) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const cx = c.getContext('2d'); cx.scale(2, 2); draw(cx); // 3A phase2: 512 canvas
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; return t;
}
function seeded(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
// scratched, soot-blackened steel plate
const steelTexture = () => canvasTex(x => {
  const rnd = seeded(712367);
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#3d4149'); g.addColorStop(0.55, '#2b2e35'); g.addColorStop(1, '#1d1f24');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 520; i++) { // hammered dents + soot
    x.fillStyle = rnd() < 0.55 ? `rgba(8,9,12,${0.1 + rnd() * 0.26})`
      : `rgba(150,160,175,${0.05 + rnd() * 0.13})`;
    x.beginPath(); x.arc(rnd() * 256, rnd() * 256, 2 + rnd() * 13, 0, 7); x.fill();
  }
  for (let i = 0; i < 130; i++) { // bright scratch scores
    x.strokeStyle = `rgba(190,200,215,${0.1 + rnd() * 0.25})`; x.lineWidth = 0.8 + rnd();
    const px = rnd() * 256, py = rnd() * 256, a = rnd() * Math.PI;
    x.beginPath(); x.moveTo(px, py);
    x.lineTo(px + Math.cos(a) * (8 + rnd() * 34), py + Math.sin(a) * (8 + rnd() * 34)); x.stroke();
  }
  for (let i = 0; i < 60; i++) { // frost bloom in the seams
    x.fillStyle = `rgba(170,200,225,${0.05 + rnd() * 0.12})`;
    x.beginPath(); x.arc(rnd() * 256, rnd() * 256, 2 + rnd() * 7, 0, 7); x.fill();
  }
});
// burnt-orange tiger hide for the pauldrons, black claw stripes
const tigerTexture = () => canvasTex(x => {
  const rnd = seeded(987123);
  const g = x.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, '#8a4d1c'); g.addColorStop(0.6, '#a35d20'); g.addColorStop(1, '#6e3c14');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 700; i++) { // fur grain
    x.strokeStyle = rnd() < 0.5 ? `rgba(50,26,8,${0.12 + rnd() * 0.2})`
      : `rgba(230,170,95,${0.08 + rnd() * 0.16})`;
    x.lineWidth = 1;
    const px = rnd() * 256, py = rnd() * 256;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + (rnd() - 0.5) * 6, py + 6 + rnd() * 12); x.stroke();
  }
  for (let i = 0; i < 26; i++) { // tapered black stripes
    const px = rnd() * 256, py = rnd() * 256, a = (rnd() - 0.5) * 1.1, len = 46 + rnd() * 80;
    x.fillStyle = `rgba(16,10,6,${0.72 + rnd() * 0.28})`;
    x.beginPath();
    x.moveTo(px, py);
    x.quadraticCurveTo(px + Math.sin(a) * len * 0.5 + 7, py + Math.cos(a) * len * 0.5,
      px + Math.sin(a) * len, py + Math.cos(a) * len);
    x.quadraticCurveTo(px + Math.sin(a) * len * 0.5 - 7, py + Math.cos(a) * len * 0.5, px, py);
    x.fill();
  }
});
// deep-red cape cloth, dusted with frost at the hem
const capeTexture = () => canvasTex(x => {
  const rnd = seeded(445566);
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#57100e'); g.addColorStop(0.65, '#6b1512'); g.addColorStop(1, '#3d0b0c');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1000; i++) {
    x.fillStyle = rnd() < 0.55 ? `rgba(18,3,3,${0.08 + rnd() * 0.18})`
      : `rgba(190,80,60,${0.04 + rnd() * 0.09})`;
    x.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 12, 1 + rnd() * 3);
  }
  for (let i = 0; i < 200; i++) { // frost dust
    x.fillStyle = `rgba(185,210,235,${0.05 + rnd() * 0.14})`;
    x.beginPath(); x.arc(rnd() * 256, 190 + rnd() * 66, 1 + rnd() * 4, 0, 7); x.fill();
  }
});
// frost-pale tsar skin, weather-beaten
const skinTexture = () => canvasTex(x => {
  const rnd = seeded(112233);
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#b99a86'); g.addColorStop(0.6, '#c4a48d'); g.addColorStop(1, '#a98872');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 380; i++) {
    x.fillStyle = rnd() < 0.5 ? `rgba(110,74,58,${0.08 + rnd() * 0.18})`
      : `rgba(232,205,180,${0.08 + rnd() * 0.15})`;
    x.beginPath(); x.arc(rnd() * 256, rnd() * 256, 3 + rnd() * 13, 0, 7); x.fill();
  }
  for (let i = 0; i < 46; i++) { // frost-crack lines
    x.strokeStyle = `rgba(96,60,48,${0.2 + rnd() * 0.25})`; x.lineWidth = 1.1;
    let px = rnd() * 256, py = rnd() * 256;
    x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 3; k++) { px += (rnd() - 0.5) * 26; py += rnd() * 18; x.lineTo(px, py); }
    x.stroke();
  }
});

export function buildBoss7() {
  const steelTex = steelTexture(), tigerTex = tigerTexture();
  const capeTex = capeTexture(), skinTex = skinTexture();
  const steel = new THREE.MeshStandardMaterial({ map: steelTex, metalness: 0.82,
    roughness: 0.46, normalMap: normalFromTex(steelTex), normalScale: new THREE.Vector2(0.34, 0.34), envMapIntensity: 0.85 });
  const steelDark = new THREE.MeshStandardMaterial({ map: steelTex, color: 0x8b9099,
    metalness: 0.8, roughness: 0.56, envMapIntensity: 0.6 });
  const steelEdge = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, metalness: 0.95,
    roughness: 0.28, envMapIntensity: 1.15 });
  const tiger = new THREE.MeshStandardMaterial({ map: tigerTex, roughness: 0.92,
    normalMap: normalFromTex(tigerTex), normalScale: new THREE.Vector2(0.46, 0.46), envMapIntensity: 0.18 });
  const capeMat = new THREE.MeshStandardMaterial({ map: capeTex, roughness: 0.94,
    normalMap: normalFromTex(capeTex), normalScale: new THREE.Vector2(0.29, 0.29), side: THREE.DoubleSide, envMapIntensity: 0.14 });
  const velvet = new THREE.MeshStandardMaterial({ color: 0x5c1114, roughness: 0.96,
    envMapIntensity: 0.12 });
  const fur = new THREE.MeshStandardMaterial({ color: 0x4c4640, roughness: 1,
    envMapIntensity: 0.1 });
  const furDark = new THREE.MeshStandardMaterial({ color: 0x332e2a, roughness: 1,
    envMapIntensity: 0.08 });
  const skin = new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.62,
    normalMap: normalFromTex(skinTex), normalScale: new THREE.Vector2(0.29, 0.29), envMapIntensity: 0.35 });
  const skinDark = new THREE.MeshStandardMaterial({ map: skinTex, color: 0xa88a76,
    roughness: 0.7, envMapIntensity: 0.28 });
  const beardMat = new THREE.MeshStandardMaterial({ color: 0x5a554e, roughness: 0.98,
    envMapIntensity: 0.1 });
  const beardDark = new THREE.MeshStandardMaterial({ color: 0x3c3833, roughness: 1,
    envMapIntensity: 0.08 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xb98a34, metalness: 0.9,
    roughness: 0.36, emissive: 0x4a2c04, emissiveIntensity: 0.35, envMapIntensity: 0.95 });
  const leather = new THREE.MeshStandardMaterial({ color: 0x2e2018, roughness: 0.88,
    envMapIntensity: 0.18 });
  const frost = new THREE.MeshStandardMaterial({ color: 0xa8c4dc, metalness: 0.1,
    roughness: 0.32, emissive: 0x2a4a66, emissiveIntensity: 0.5, envMapIntensity: 0.8 });
  // emissiveIntensity > 1.2 keeps these out of grimify's material cloning, so
  // update() can keep driving them after the de-cartoon pass.
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x330000,
    emissive: 0xff1a08, emissiveIntensity: 2.6, roughness: 0.2 });
  const crackMat = new THREE.MeshStandardMaterial({ color: 0x2a0505,
    emissive: 0xff2a10, emissiveIntensity: 1.45, roughness: 0.5 });
  const root = group(0, 0, 0);
  const body = group(0, 0, 0); root.add(body);
  const P = { root, body, eyeMaterial: eyeMat };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lump = (parent, x, y, z, r, sx = 1, sy = 0.85, sz = 1, mat = steelDark) =>
    parent.add(ell(sphere(r, mat, x, y, z, 16, 11), sx, sy, sz));
  const spike = (parent, x, y, z, r, len, mat = steelEdge, rx = 0, rz = 0) => {
    const m = mesh(new THREE.ConeGeometry(r, len, 9), mat, x, y, z);
    m.rotation.set(rx, 0, rz); parent.add(m); return m;
  };
  // Double-headed eagle relief facing +Z: spread layered wings, two crowned
  // heads looking outward, fanned tail, talons gripping orb + cross.
  // Optional glowing core in the breast = weak point.
  const eagle = (parent, x, y, z, s, mat = gold, coreMat = null) => {
    const g = group(x, y, z); g.scale.setScalar(s); parent.add(g);
    g.add(ell(sphere(0.34, mat, 0, 0, 0, 18, 13), 0.8, 1.18, 0.44));       // breast shield
    g.add(ell(sphere(0.24, steelDark, 0, 0.02, 0.1, 15, 11), 0.8, 1.15, 0.4));
    for (const sd of [-1, 1]) {
      for (let i = 0; i < 3; i++) { // layered wing coverts, sweeping up-out
        const w = ell(sphere(0.36, mat, sd * (0.42 + i * 0.17), 0.3 - i * 0.13, -0.02 - i * 0.015, 15, 10),
          1.45, 0.4, 0.26);
        w.rotation.z = sd * (0.62 - i * 0.3); g.add(w);
      }
      for (let i = 0; i < 4; i++) { // primary flight feathers fanning down-out
        const f = ell(sphere(0.3, mat, sd * (0.62 + i * 0.13), -0.12 - i * 0.13, -0.05, 13, 9),
          1.5, 0.3, 0.22);
        f.rotation.z = sd * (0.15 - i * 0.24); g.add(f);
      }
      const neckE = capsule(0.1, 0.26, mat, sd * 0.24, 0.42, 0.05);
      neckE.rotation.z = -sd * 0.55; g.add(neckE);
      g.add(ell(sphere(0.165, mat, sd * 0.36, 0.6, 0.07, 14, 10), 1.05, 0.92, 0.9)); // head
      const beak = mesh(new THREE.ConeGeometry(0.075, 0.3, 9), mat, sd * 0.54, 0.54, 0.08);
      beak.rotation.z = -sd * 1.95; g.add(beak);                            // hooked beak, outward-down
      const eyeE = sphere(0.032, crackMat, sd * 0.4, 0.64, 0.19, 9, 7);
      eyeE.castShadow = false; g.add(eyeE);
      for (let i = -1; i <= 1; i++) // little crown on each head
        spike(g, sd * 0.36 + i * 0.09, 0.82, 0.05, 0.035, 0.17, mat, 0, i * 0.3);
      const legE = capsule(0.07, 0.2, mat, sd * 0.24, -0.46, 0.04);
      legE.rotation.z = sd * 0.35; g.add(legE);
      for (let i = -1; i <= 1; i++) // talons
        spike(g, sd * 0.34 + i * 0.07, -0.66, 0.08, 0.028, 0.16, mat, 0.5, i * 0.45);
    }
    for (let i = -2; i <= 2; i++) { // fanned tail feathers
      const f = ell(sphere(0.26, mat, i * 0.13, -0.56 - Math.abs(i) * -0.03, -0.04, 12, 9),
        0.42, 1.25, 0.24);
      f.rotation.z = i * 0.24; g.add(f);
    }
    g.add(sphere(0.11, mat, -0.42, -0.72, 0.06, 12, 9));                    // orb in left talon
    g.add(rbox(0.05, 0.3, 0.05, 0.015, mat, 0.44, -0.68, 0.06));            // cross in right
    g.add(rbox(0.18, 0.05, 0.05, 0.015, mat, 0.44, -0.62, 0.06));
    if (coreMat) {
      const core = sphere(0.2, coreMat, 0, 0.04, 0.22, 20, 14);
      core.castShadow = false; core.userData.noMerge = true; g.add(core);
      g.userData.core = core;
    }
    return g;
  };

  // ---------- legs: cuisses, poleyns, greaves, pointed sabatons ----------
  for (const s of [-1, 1]) {
    const hip = group(0.48 * s, 2.0, 0); body.add(hip);
    const thigh = capsule(0.34, 0.6, steelDark, 0.06 * s, -0.42, 0);
    thigh.rotation.z = 0.08 * s; hip.add(thigh);
    lump(hip, 0.05 * s, -0.36, 0.14, 0.38, 0.95, 1.3, 0.85, steel);        // cuisse plate
    lump(hip, 0.12 * s, -0.3, -0.2, 0.3, 0.9, 1.25, 0.9, steelDark);       // hamstring
    for (const ly of [-0.16, -0.58]) {                                     // lame bands
      const band = torus(0.35, 0.045, gold, 0.06 * s, ly, 0.02);
      band.rotation.x = Math.PI / 2; band.scale.set(1, 0.88, 1); hip.add(band);
    }
    const knee = group(0.1 * s, -0.92, 0.03); knee.userData.noMerge = true; hip.add(knee);
    lump(knee, 0, -0.02, 0.1, 0.3, 1, 0.92, 0.85, steel);                  // poleyn
    spike(knee, 0, -0.04, 0.42, 0.09, 0.34, steelEdge, Math.PI / 2 - 0.25); // knee spike
    const furTrim = torus(0.3, 0.075, fur, 0, -0.2, 0);
    furTrim.rotation.x = Math.PI / 2; knee.add(furTrim);
    knee.add(capsule(0.26, 0.52, steelDark, 0, -0.46, -0.02));             // greave
    lump(knee, 0, -0.44, 0.14, 0.27, 0.88, 1.45, 0.7, steel);              // shin plate
    lump(knee, 0, -0.4, -0.22, 0.26, 0.9, 1.3, 0.85, steelDark);           // calf
    const shinRidge = capsule(0.035, 0.62, gold, 0, -0.46, 0.3);
    shinRidge.castShadow = false; knee.add(shinRidge);
    const ankle = group(0, -0.92, 0.02); ankle.userData.noMerge = true; knee.add(ankle);
    ankle.add(ell(sphere(0.3, steel, 0, -0.05, 0.16, 16, 11), 0.95, 0.42, 1.7)); // sabaton
    ankle.add(ell(sphere(0.26, steelDark, 0, -0.12, -0.1, 13, 10), 0.95, 0.5, 0.9)); // heel
    for (let i = 0; i < 3; i++) {                                          // sabaton lames
      const lame = torus(0.24 - i * 0.03, 0.032, steelEdge, 0, -0.03, 0.18 + i * 0.17);
      lame.rotation.x = Math.PI / 2 - 0.35; lame.scale.set(1, 1, 0.6); ankle.add(lame);
    }
    const toe = group(0, -0.07, 0.56); toe.userData.noMerge = true; ankle.add(toe);
    const toeSpike = spike(toe, 0, -0.02, 0.2, 0.13, 0.5, steel, Math.PI / 2 - 0.12);
    toeSpike.scale.set(1.15, 1, 0.55);                                      // long pointed toe
    P[s < 0 ? 'hipL' : 'hipR'] = hip;
    P[s < 0 ? 'kneeL' : 'kneeR'] = knee;
    P[s < 0 ? 'ankleL' : 'ankleR'] = ankle;
    P[s < 0 ? 'toeL' : 'toeR'] = toe;
  }

  // ---------- torso: black cuirass, faulds, sash, orders ----------
  const torso = group(0, 0, 0); body.add(torso); P.torso = torso;
  lump(torso, 0, 2.14, 0, 0.78, 1.06, 0.74, 0.84, steelDark);              // pelvis
  const cuirass = lathe([[0.02, 2.24], [0.7, 2.34], [0.86, 2.62], [0.97, 3.1],
    [1.02, 3.62], [0.9, 4.04], [0.58, 4.32], [0.2, 4.46], [0.02, 4.5]], steel, 0, 0, 0, 30);
  cuirass.scale.set(1.08, 1, 0.8); cuirass.userData.noMerge = true;
  torso.add(cuirass); P.cuirass = cuirass;
  for (const s of [-1, 1]) {
    lump(torso, 0.44 * s, 3.82, 0.56, 0.46, 1.05, 0.95, 0.72, steel);      // pectoral plates
    lump(torso, 0.72 * s, 3.2, 0.34, 0.42, 0.8, 1.35, 0.85, steelDark);    // oblique plates
    const tasset = ell(sphere(0.44, steel, 0.54 * s, 1.82, 0.34, 16, 11), 0.95, 1.25, 0.55);
    tasset.rotation.set(0.16, 0.25 * s, -0.14 * s); torso.add(tasset);     // hanging tassets
    const tasTrim = torus(0.4, 0.04, gold, 0.54 * s, 1.62, 0.42, Math.PI);
    tasTrim.rotation.set(0.3, 0.25 * s, Math.PI); torso.add(tasTrim);
    spike(torso, 0.98 * s, 4.18, -0.3, 0.07, 0.42, frost, -0.5, -0.35 * s); // frost shards, back
    spike(torso, 0.86 * s, 4.3, -0.42, 0.05, 0.3, frost, -0.7, -0.2 * s);
  }
  const ridge = capsule(0.05, 1.1, steelEdge, 0, 3.05, 0.76);               // centre ridge
  ridge.castShadow = false; torso.add(ridge);
  for (let i = 0; i < 3; i++) {                                            // abdominal lames
    const lame = capsule(0.055, 0.95 - i * 0.1, steelEdge, 0, 3.28 - i * 0.27, 0.74 - i * 0.05);
    lame.rotation.z = Math.PI / 2; lame.scale.set(1, 1, 0.55); torso.add(lame);
  }
  // glowing imperial cracks crawling over the cuirass (flare in phase 2)
  for (const [cx, cy, cz, rz, len] of [[-0.62, 3.5, 0.62, 0.7, 0.5], [0.66, 3.42, 0.6, -0.9, 0.44],
    [-0.4, 2.78, 0.72, 0.4, 0.4], [0.48, 2.7, 0.7, -0.5, 0.36], [0.05, 4.18, 0.52, 1.2, 0.34]]) {
    const crack = capsule(0.026, len, crackMat, cx, cy, cz);
    crack.rotation.z = rz; crack.castShadow = false; torso.add(crack);
  }
  const belt = torus(0.8, 0.1, leather, 0, 2.34, 0);
  belt.rotation.x = Math.PI / 2 - 0.04; belt.scale.set(1.08, 0.84, 1); torso.add(belt);
  eagle(torso, 0, 2.32, 0.72, 0.34, gold);                                  // belt buckle eagle
  for (let i = 0; i < 3; i++) {                                            // fauld lames
    const fauld = torus(0.82 + i * 0.07, 0.075, i % 2 ? steelDark : steel, 0, 2.12 - i * 0.17, 0);
    fauld.rotation.x = Math.PI / 2; fauld.scale.set(1.08, 0.84, 1); torso.add(fauld);
  }
  const sash = rbox(1.7, 0.34, 0.1, 0.04, velvet, 0, 3.06, 0.72);           // deep-red sash
  sash.rotation.set(-0.1, 0, 0.58); torso.add(sash);
  const sashEdge = rbox(1.7, 0.06, 0.11, 0.02, gold, 0.1, 3.2, 0.72);
  sashEdge.rotation.set(-0.1, 0, 0.58); torso.add(sashEdge);
  for (let i = 0; i < 3; i++) {                                            // orders on the chest
    const ox = 0.58 + (i % 2) * 0.24, oy = 4.02 - Math.floor(i / 2) * 0.3;
    const disc = cyl(0.1, 0.1, 0.04, gold, ox, oy, 0.68, 14);
    disc.rotation.x = Math.PI / 2 - 0.25; torso.add(disc);
    torso.add(sphere(0.045, crackMat, ox, oy, 0.72, 10, 8));
  }
  const chain = torus(0.62, 0.04, gold, 0, 4.14, 0.4, Math.PI);             // cape chain
  chain.rotation.set(0.7, 0, Math.PI); chain.scale.set(1.25, 0.7, 1); torso.add(chain);
  for (const s of [-1, 1]) torso.add(sphere(0.11, gold, 0.76 * s, 4.22, 0.52, 12, 9));
  const gorget = torus(0.47, 0.13, steel, 0, 4.4, 0.02);                    // gorget + fur collar
  gorget.rotation.x = Math.PI / 2 - 0.12; gorget.scale.set(1.05, 0.9, 1); torso.add(gorget);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    lump(torso, Math.sin(a) * 0.6, 4.46 + Math.cos(a * 3) * 0.03, Math.cos(a) * 0.5,
      0.19, 1.15, 0.8, 1.15, i % 2 ? fur : furDark);
  }

  // ---------- cape: layered deep-red panels, gold eagle on the back ----------
  const cape = group(0, 4.34, -0.56); cape.userData.noMerge = true; torso.add(cape);
  P.cape = cape;
  for (let i = 0; i < 5; i++) {
    const px = (i - 2) * 0.46;
    const panel = ell(sphere(0.64, capeMat, px, -1.5 + Math.abs(i - 2) * 0.14,
      -0.36 - Math.abs(i - 2) * 0.09, 15, 11), 0.55, 2.5, 0.3);
    panel.rotation.x = 0.13; panel.rotation.z = (i - 2) * 0.1; cape.add(panel);
  }
  lump(cape, 0, -0.08, -0.18, 0.62, 1.7, 0.55, 0.7, furDark);              // fur mantle
  const capeEagle = eagle(cape, 0, -0.72, -0.62, 0.62, gold);
  capeEagle.rotation.y = Math.PI;                                           // faces backward
  const capeTrim = torus(1.0, 0.055, gold, 0, -2.95, -0.72, Math.PI);
  capeTrim.rotation.set(0.22, 0, Math.PI); capeTrim.scale.set(1.3, 0.5, 1); cape.add(capeTrim);
  for (let i = 0; i < 7; i++) // frost icicles along the hem
    spike(cape, (i - 3) * 0.36, -3.05, -0.66, 0.04, 0.3 + (i % 3) * 0.1, frost, Math.PI, 0);

  // ---------- CHEST DOUBLE-EAGLE = WEAK POINT (front) ----------
  // emblemGroup torso-local (0,3.72,0.74) scale 1.15; core local
  // (0,0.04,0.22) -> torso (0,3.77,0.99); torso base pitch 0.04 moves the
  // rest-pose core to ~(0,3.73,1.14) = weakLocal.
  const emblemGroup = group(0, 3.72, 0.74); emblemGroup.userData.noMerge = true;
  torso.add(emblemGroup); P.emblemGroup = emblemGroup;
  const weakMat = MAT.weakCore.clone();
  weakMat.color.set(0xff3a1e); weakMat.emissive.set(0xff1806);
  const emblem = eagle(emblemGroup, 0, 0, 0, 1.15, gold, weakMat);
  emblem.rotation.x = -0.06;
  const weak = emblem.userData.core;
  weak.scale.setScalar(1.15);
  P.weakCore = weak;
  const weakHalo = torus(0.3, 0.035, crackMat, 0, 0.05, 0.3);
  weakHalo.castShadow = false; emblemGroup.add(weakHalo); P.weakHalo = weakHalo;

  // ---------- arms: tiger pauldrons, plate harness, gauntlets ----------
  for (const s of [-1, 1]) {
    const shoulder = group(1.08 * s, 4.05, 0); shoulder.userData.noMerge = true; torso.add(shoulder);
    lump(shoulder, 0.1 * s, 0.02, 0, 0.44, 1, 0.95, 1, steelDark);         // shoulder joint
    const pauldron = ell(sphere(0.58, tiger, 0.24 * s, 0.24, 0, 20, 14), 1.18, 0.88, 1.12);
    pauldron.rotation.z = -0.18 * s; shoulder.add(pauldron);                // tiger-stripe pauldron
    for (let i = 0; i < 3; i++) {                                          // layered lames below
      const lame = ell(sphere(0.5 - i * 0.05, i % 2 ? steel : tiger,
        (0.34 + i * 0.07) * s, -0.12 - i * 0.2, 0, 16, 11), 1.1, 0.5, 1.05);
      lame.rotation.z = -0.3 * s; shoulder.add(lame);
    }
    const pauldronRim = torus(0.56, 0.05, gold, 0.24 * s, 0.1, 0);
    pauldronRim.rotation.set(Math.PI / 2 - 0.15, 0, -0.18 * s);
    pauldronRim.scale.set(1.15, 1.05, 1); shoulder.add(pauldronRim);
    spike(shoulder, 0.62 * s, 0.62, 0, 0.09, 0.55, steelEdge, 0, -0.5 * s); // pauldron spikes
    spike(shoulder, 0.34 * s, 0.78, -0.3, 0.07, 0.44, steelEdge, -0.35, -0.25 * s);
    spike(shoulder, 0.34 * s, 0.78, 0.3, 0.07, 0.44, frost, 0.35, -0.25 * s);
    eagle(shoulder, 0.3 * s, 0.34, 0.52, 0.3, gold);                        // pauldron eagle stud
    const upper = capsule(0.3, 0.52, steelDark, 0.18 * s, -0.48, 0);
    upper.rotation.z = 0.16 * s; shoulder.add(upper);
    lump(shoulder, 0.26 * s, -0.44, 0.12, 0.28, 0.95, 1.2, 0.9, steel);    // rerebrace
    const elbow = group(0.38 * s, -0.96, 0.02); /* 肘枢轴外移(原0.3): 前臂绕开胸甲侧缘 */ elbow.userData.noMerge = true; shoulder.add(elbow);
    lump(elbow, 0, -0.02, 0.04, 0.28, 1, 0.95, 0.95, steel);               // couter
    spike(elbow, 0, -0.04, -0.34, 0.08, 0.4, steelEdge, -Math.PI / 2 + 0.2);
    elbow.add(capsule(0.26, 0.48, steelDark, 0.04 * s, -0.42, 0.01));      // forearm
    lump(elbow, 0.04 * s, -0.4, 0.16, 0.27, 0.9, 1.4, 0.7, steel);         // vambrace plate
    const crackA = capsule(0.024, 0.42, crackMat, 0.16 * s, -0.42, 0.3);
    crackA.rotation.z = 0.5 * s; crackA.castShadow = false; elbow.add(crackA);
    const cuff = torus(0.27, 0.08, fur, 0.06 * s, -0.72, 0.02);            // fur cuff
    cuff.rotation.x = Math.PI / 2 - 0.08; elbow.add(cuff);
    const hand = group(0.08 * s, -0.9, 0.04); hand.userData.noMerge = true; elbow.add(hand);
    hand.add(ell(sphere(0.28, steel, 0, -0.06, 0.03, 16, 12), 0.95, 1.1, 1.05)); // gauntlet
    for (let i = 0; i < 4; i++) {                                          // armoured fingers, curled
      const fx = (i - 1.5) * 0.13;
      const finger = capsule(0.062, 0.16, steelDark, fx, -0.32, 0.14);
      finger.rotation.x = 0.85; hand.add(finger);
      spike(hand, fx, -0.16, 0.3, 0.035, 0.16, steelEdge, Math.PI / 2 - 0.4); // knuckle spikes
    }
    const thumb = capsule(0.07, 0.18, steelDark, -0.26 * s, -0.24, 0.16);
    thumb.rotation.set(0.6, 0, 0.7 * s); hand.add(thumb);
    P[s < 0 ? 'shoulderL' : 'shoulderR'] = shoulder;
    P[s < 0 ? 'elbowL' : 'elbowR'] = elbow;
    P[s < 0 ? 'handL' : 'handR'] = hand;
  }

  // ---------- tower shield on the left forearm ----------
  const shield = group(-0.42, -0.44, 0.16); shield.userData.noMerge = true;
  shield.rotation.set(0.06, 0.35, 0.05); P.elbowL.add(shield); P.shield = shield;
  shield.add(rbox(0.98, 1.66, 0.1, 0.05, gold, 0, 0, -0.03));               // gilt border
  shield.add(rbox(0.88, 1.56, 0.14, 0.05, steel, 0, 0, 0.02));              // black steel face
  shield.add(rbox(0.7, 1.38, 0.06, 0.03, velvet, 0, 0, 0.1));               // deep-red field
  eagle(shield, 0, 0.08, 0.16, 0.52, gold);
  spike(shield, 0, -0.98, 0.02, 0.12, 0.42, steelEdge, Math.PI, 0);         // bottom spike
  for (const [rx, ry] of [[-0.38, 0.7], [0.38, 0.7], [-0.38, -0.7], [0.38, -0.7], [0, 0.76], [0, -0.76]])
    shield.add(sphere(0.05, gold, rx, ry, 0.12, 10, 8));                    // rivets

  // ---------- greatsword in the right hand ----------
  const sword = group(0, -0.14, 0.12); sword.userData.noMerge = true;
  sword.rotation.x = 0.32; P.handR.add(sword); P.sword = sword;
  sword.add(cyl(0.065, 0.075, 0.62, leather, 0, 0.02, 0, 12));              // grip
  for (let i = 0; i < 3; i++) {
    const wrap = torus(0.075, 0.02, gold, 0, -0.16 + i * 0.18, 0);
    wrap.rotation.x = Math.PI / 2; sword.add(wrap);
  }
  sword.add(sphere(0.14, gold, 0, -0.42, 0, 14, 10));                       // pommel
  const pommelGem = sphere(0.075, crackMat, 0, -0.42, 0.11, 12, 9);
  pommelGem.castShadow = false; sword.add(pommelGem);
  const guard = capsule(0.07, 0.8, gold, 0, 0.4, 0);                        // crossguard
  guard.rotation.z = Math.PI / 2; sword.add(guard);
  for (const s of [-1, 1]) {
    const wingTip = spike(sword, 0.56 * s, 0.5, 0, 0.07, 0.34, gold, 0, -1.15 * s);
    wingTip.scale.set(1, 1, 0.55);
  }
  eagle(sword, 0, 0.42, 0.1, 0.26, gold);                                   // guard eagle
  sword.add(rbox(0.32, 2.2, 0.075, 0.03, steelEdge, 0, 1.62, 0));           // broad blade
  sword.add(rbox(0.09, 2.05, 0.03, 0.012, steelDark, 0, 1.6, 0.045));       // fuller
  sword.add(rbox(0.09, 2.05, 0.03, 0.012, steelDark, 0, 1.6, -0.045));
  for (let i = 0; i < 5; i++) {                                             // glowing runes in the fuller
    const rune = capsule(0.022, 0.16, crackMat, 0, 0.85 + i * 0.38, 0.065);
    rune.rotation.z = (i % 2 ? 0.6 : -0.6); rune.castShadow = false; sword.add(rune);
  }
  const tip = spike(sword, 0, 2.95, 0, 0.17, 0.52, steelEdge);
  tip.scale.set(1, 1, 0.42);                                                // flattened point
  sword.traverse(o => { o.userData.grimDone = true; }); // keep the blade bright

  // ---------- head: cold tsar face, grey beard, steel crown ----------
  const neck = group(0, 4.36, 0.02); torso.add(neck); P.neck = neck;
  neck.add(capsule(0.3, 0.26, skinDark, 0, 0.08, 0));
  const head = group(0, 0.48, 0.05); head.userData.noMerge = true; neck.add(head);
  P.head = head; // skull centre ~ (0,4.96,0.07) torso-local
  head.add(ell(sphere(0.52, skin, 0, 0.12, 0, 24, 18), 0.92, 1.08, 0.98)); // skull
  lump(head, 0, 0.52, 0.18, 0.34, 1.1, 0.6, 0.9, skin);                     // high forehead
  for (const s of [-1, 1]) {
    lump(head, 0.32 * s, -0.04, 0.34, 0.2, 0.95, 1.05, 0.8, skin);         // cheekbones
    lump(head, 0.42 * s, 0.14, 0.02, 0.16, 0.45, 1.1, 0.8, skinDark);      // ears
    const brow = capsule(0.055, 0.24, beardDark, 0.2 * s, 0.36, 0.46);      // heavy brows, angled down
    brow.rotation.set(0.2, 0, Math.PI / 2 - 0.42 * s); head.add(brow);
    head.add(sphere(0.105, MAT.socketDark, 0.2 * s, 0.24, 0.44, 14, 10));   // deep sockets
    const eye = sphere(0.068, eyeMat, 0.2 * s, 0.24, 0.51, 13, 10);
    eye.castShadow = false; head.add(eye);
    const sideburn = capsule(0.09, 0.42, beardMat, 0.44 * s, -0.18, 0.18);
    sideburn.rotation.z = 0.12 * s; head.add(sideburn);
    const cheekBeard = ell(sphere(0.3, beardMat, 0.3 * s, -0.34, 0.26, 14, 10), 0.75, 1.3, 0.8);
    cheekBeard.rotation.z = -0.15 * s; head.add(cheekBeard);
  }
  const browRidge = ell(sphere(0.3, skinDark, 0, 0.4, 0.4, 16, 11), 1.35, 0.5, 0.65);
  head.add(browRidge);
  const noseBridge = capsule(0.075, 0.3, skin, 0, 0.12, 0.52);              // straight imperial nose
  noseBridge.rotation.x = 0.28; head.add(noseBridge);
  lump(head, 0, -0.08, 0.56, 0.11, 1.05, 0.8, 0.9, skinDark);
  for (const s of [-1, 1])
    head.add(ell(sphere(0.04, MAT.socketDark, 0.07 * s, -0.14, 0.58, 9, 7), 1, 0.7, 0.6));
  scarSlash(head, -0.34, 0.02, 0.44, 0.34, 0.5);                            // old sabre scar
  const jaw = group(0, -0.26, 0.08); jaw.userData.noMerge = true; head.add(jaw); P.jaw = jaw;
  jaw.add(ell(sphere(0.36, skinDark, 0, -0.08, 0.18, 18, 12), 0.95, 0.7, 1.05)); // jaw mass
  jaw.add(ell(sphere(0.2, MAT.mouthDark, 0, -0.04, 0.42, 14, 10), 1.05, 0.42, 0.7)); // mouth
  jaw.add(rbox(0.26, 0.07, 0.05, 0.02, MAT.bone, 0, 0.0, 0.46));            // gritted teeth
  for (const s of [-1, 1]) {                                                // sweeping moustache
    const mo = capsule(0.065, 0.3, beardMat, 0.2 * s, -0.1, 0.46);
    mo.rotation.set(0.15, 0.3 * s, Math.PI / 2 - 0.55 * s); jaw.add(mo);
  }
  const beardMain = mesh(new THREE.ConeGeometry(0.44, 1.25, 16), beardMat, 0, -0.78, 0.3);
  beardMain.rotation.x = Math.PI + 0.1; beardMain.scale.set(1, 1, 0.66); jaw.add(beardMain);
  for (let i = 0; i < 9; i++) {                                             // beard strands to the chest
    const bx = (i - 4) * 0.1, bl = 0.75 - Math.abs(i - 4) * 0.09;
    const strand = capsule(0.055, bl, i % 2 ? beardDark : beardMat,
      bx, -0.55 - bl * 0.4, 0.44 - Math.abs(i - 4) * 0.035);
    strand.rotation.set(0.12, 0, (i - 4) * 0.07); jaw.add(strand);
  }
  // steel crown over a red velvet cap, fur brim, orb + cross on top
  const crown = group(0, 0.56, -0.04); crown.userData.noMerge = true;
  crown.rotation.z = 0.04; head.add(crown); P.crown = crown;
  const capDome = ell(sphere(0.5, velvet, 0, 0.14, 0, 20, 14), 0.96, 0.66, 0.96);
  crown.add(capDome);
  const crownBand = cyl(0.52, 0.55, 0.26, steel, 0, -0.02, 0, 22);
  crownBand.scale.set(0.96, 1, 0.96); crown.add(crownBand);
  const furBrim = torus(0.52, 0.1, fur, 0, -0.16, 0);
  furBrim.rotation.x = Math.PI / 2; furBrim.scale.set(0.96, 0.96, 1); crown.add(furBrim);
  const crownTrim = torus(0.53, 0.04, gold, 0, 0.12, 0);
  crownTrim.rotation.x = Math.PI / 2; crownTrim.scale.set(0.96, 0.96, 1); crown.add(crownTrim);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    spike(crown, Math.sin(a) * 0.5, 0.34, Math.cos(a) * 0.48, 0.075, i % 2 ? 0.36 : 0.5,
      steelEdge, Math.cos(a) * 0.2, -Math.sin(a) * 0.2);
    const gem = sphere(0.055, crackMat, Math.sin(a + 0.39) * 0.53, -0.02, Math.cos(a + 0.39) * 0.51, 10, 8);
    gem.castShadow = false; crown.add(gem);
  }
  eagle(crown, 0, 0.06, 0.52, 0.3, gold);                                   // crown-front eagle
  crown.add(sphere(0.13, gold, 0, 0.52, 0, 14, 10));                       // orb
  crown.add(rbox(0.05, 0.34, 0.05, 0.015, gold, 0, 0.76, 0));               // cross
  crown.add(rbox(0.2, 0.05, 0.05, 0.015, gold, 0, 0.8, 0));


  // ---- phase 3 detail: armor rivets, sash stitching, beard tufts ----
  for (const [sh, el, hip, knee, s] of [[P.shoulderL, P.elbowL, P.hipL, P.kneeL, -1],
      [P.shoulderR, P.elbowR, P.hipR, P.kneeR, 1]]) {
    const up = muscle(0.26, 0.46, steelDark, 0.20 * s, -0.48, 0.10); up.rotation.z = 0.15 * s; sh.add(up);
    const fo = muscle(0.22, 0.42, steel, 0.06 * s, -0.42, 0.14); el.add(fo);
    const thigh = muscle(0.27, 0.5, steelDark, 0.08 * s, -0.46, 0.12); hip.add(thigh);
    const calf = muscle(0.20, 0.44, steelDark, 0.02 * s, -0.44, -0.04); knee.add(calf);
    rivets(sh, gold, { x: 0.24 * s, y: 0.10, z: 0.58, n: 5, r: 0.04, dx: 0.16 }); // pauldron rim rivets
    rivets(el, steelEdge, { x: 0.06 * s, y: -0.42, z: 0.36, n: 4, r: 0.035, dy: 0.16, dx: 0 });
    fold(el, 0.06 * s, -0.80, 0.26, 0.22, 0.05, fur, { rz: 2.8, arc: 2.1 }); // fur cuff fold
    rivets(torso, gold, { x: 0.54 * s, y: 1.86, z: 0.62, n: 4, r: 0.04, dy: 0.2, dx: 0 }); // tasset rivets
  }
  rivets(torso, steelEdge, { x: 0, y: 4.24, z: 0.62, n: 7, r: 0.04, dx: 0.18 }); // gorget rivets, eagle clear below
  rivets(torso, gold, { x: 0, y: 2.34, z: 0.82, n: 9, r: 0.038, dx: 0.18 }); // belt rivets
  stitches(torso, -0.08, 3.06, 0.80, 8, 0.19, gold, { rz: 0.58, len: 0.09 }); // sash stitching
  stitches(P.cape, 0, -2.78, -0.86, 9, 0.24, gold, { len: 0.1 }); // cape hem
  rivets(P.shield, gold, { x: 0, y: 0, z: 0.16, n: 10, r: 0.04, R: 0.62, a0: 0.31, a1: Math.PI * 2 + 0.31 });
  tufts(P.jaw, beardDark, { x: 0, y: -0.88, z: 0.34, n: 9, spread: 0.20, len: 0.44, r: 0.055, rnd: Math.random, tilt: 0.12 }); // beard strands, eagle core clear
  for (const s of [-1, 1]) {
    fold(head, 0.22 * s, 0.40, 0.48, 0.16, 0.035, skinDark, { rz: s > 0 ? 2.6 : 0.55, arc: 2.1 }); // eyelid
    vein(head, [[0.40 * s, 0.34, 0.28], [0.44 * s, 0.10, 0.34], [0.38 * s, -0.12, 0.38]], 0.014, skinDark); // temple vein
  }
  fold(head, 0, 0.52, 0.44, 0.30, 0.04, skinDark, { rz: 2.85, arc: 2.4 }); // forehead crease
  remergeJoints(P);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  weak.castShadow = false;
  // merge per animated joint (noMerge subtrees stay articulated)
  mergeByMaterial(P.toeL); mergeByMaterial(P.toeR);
  mergeByMaterial(P.ankleL); mergeByMaterial(P.ankleR);
  mergeByMaterial(P.kneeL); mergeByMaterial(P.kneeR);
  mergeByMaterial(P.hipL); mergeByMaterial(P.hipR);
  mergeByMaterial(sword); mergeByMaterial(shield);
  mergeByMaterial(P.handL); mergeByMaterial(P.handR);
  mergeByMaterial(P.elbowL); mergeByMaterial(P.elbowR);
  mergeByMaterial(P.shoulderL); mergeByMaterial(P.shoulderR);
  mergeByMaterial(emblemGroup); mergeByMaterial(cape);
  mergeByMaterial(jaw); mergeByMaterial(crown);
  mergeByMaterial(torso); mergeByMaterial(head); mergeByMaterial(neck);
  bakeVertexAO(root, { strength: 0.34, dirt: 0.5, seed: 9 }); // phase 3 AO/grime (before grimify clones)
  grimify(root, { dark: 0.78, desat: 0.32, noise: 0.75, seed: 71, maxL: 0.6 });

  const BASE = { hipL: 0.07, hipR: -0.07, shL: { x: -0.08, z: -0.22 }, shR: { x: -0.08, z: 0.22 }, // 肩z内收符号见 boss6 注; 旧内收使双手行走时交叉埋进胸甲(-0.29), 改外展
    elL: -0.5, elR: -0.34, jaw: 0.03 };
  let lastT = null, walkPhase = 0, breathPhase = 0, swingPhase = 0, wasAttacking = false;
  let attackAmt = 0, phase2Amt = 0, deadAmt = 0;
  const ease = x => x * x * (3 - 2 * x);
  const sstep = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));
  function update(t, state = {}) {
    const tt = Number.isFinite(t) ? t : (lastT ?? 0); t = tt;
    const dt = lastT === null || tt < lastT ? 0.016 : clamp(tt - lastT, 0, 0.05);
    lastT = tt;
    const speed = Number.isFinite(state.speed) ? Math.min(12, Math.max(0, state.speed)) : 0; // 毒 speed 此前 NaN 永久毒化步态相位
    const attacking = state.attacking === true;
    const jumping = state.jumping === true;              // overhead heavy cleave
    const jumpK = clamp(state.jumpK ?? 0, 0, 1);
    const crouch = clamp(state.crouch ?? 0, 0, 1);       // wind-up: sword raised
    if (attacking && !wasAttacking) swingPhase = 0;
    wasAttacking = attacking;
    if (attacking) swingPhase = (swingPhase + dt / 0.85) % 1;
    const lerpAmt = (cur, target, rate) => cur + (target - cur) * Math.min(1, dt * rate);
    attackAmt = lerpAmt(attackAmt, attacking ? 1 : 0, 9);
    phase2Amt = lerpAmt(phase2Amt, state.phase2 ? 1 : 0, 2.2);
    deadAmt = lerpAmt(deadAmt, state.dead ? 1 : 0, 1.1);
    const dead = ease(deadAmt), alive = 1 - dead;
    walkPhase += dt * speed * 1.05 * alive;              // slow armoured march
    breathPhase += dt * (1.7 + phase2Amt * 1.6) * alive;
    const br = Math.sin(breathPhase);
    const walkAmp = clamp(speed / 3.0, 0, 1) * alive * (jumping ? 0 : 1);
    const sw = Math.sin(walkPhase), sw2 = Math.sin(walkPhase + Math.PI);
    // diagonal slash: raise across the body (k<0.38) -> sweep down (0.38-1)
    const sp = swingPhase;
    const slashUp = (sp < 0.38 ? Math.sin(sp / 0.38 * Math.PI / 2)
      : Math.cos((sp - 0.38) / 0.62 * Math.PI / 2)) * attackAmt * alive;
    const slashDown = (sp < 0.38 ? 0 : Math.sin((sp - 0.38) / 0.62 * Math.PI)) * attackAmt * alive;
    // cleave choreography: raise overhead -> smash down -> hold/recover
    const raise = jumping ? sstep(0, 0.35, jumpK) : 0;
    const smash = jumping ? sstep(0.35, 0.58, jumpK) : 0;
    const recover = jumping ? sstep(0.78, 1, jumpK) : 0;
    const armUp = Math.max(crouch, raise * (1 - smash)) * alive;   // sword overhead
    const slam = smash * (1 - recover * 0.85) * alive;             // blade smashed down
    const squat = Math.max(crouch, slam) * alive;
    P.cuirass.scale.set(1.08 + br * 0.014 * alive, 1 + br * 0.006 * alive,
      0.8 + br * 0.016 * alive);                                    // breathing chest
    torso.position.y = br * 0.025 * alive + Math.abs(Math.cos(walkPhase)) * 0.07 * walkAmp
      - squat * 0.3 - dead * 0.55;
    torso.rotation.x = 0.04 + phase2Amt * 0.09 + slashDown * 0.22
      - slashUp * 0.1 - armUp * 0.26 + slam * 0.62 + dead * 0.5;
    torso.rotation.y = slashUp * -0.42 + slashDown * 0.5 + sw * 0.05 * walkAmp;
    torso.rotation.z = sw * 0.045 * walkAmp + br * 0.006 * alive + dead * 0.16;
    // death: kneel, bow onto the sword, slump sideways
    const twitch = dead > 0.35 && dead < 1 ? Math.sin(t * 13) * 0.04 * (1 - dead) : 0;
    body.rotation.x = dead * 0.34;
    body.rotation.z = dead * 0.14;
    body.position.y = -dead * 0.62 + 0.03 * Math.max(Math.abs(sw), Math.abs(sw2)) * walkAmp
      - squat * 0.2;
    body.position.z = dead * 0.18;
    const legFold = squat * 0.8;
    P.hipL.rotation.set(sw * 0.52 * walkAmp - legFold - dead * 1.15 + twitch,
      0, BASE.hipL + dead * 0.3 + squat * 0.14);
    P.hipR.rotation.set(sw2 * 0.52 * walkAmp - legFold - dead * 0.85 - twitch,
      0, BASE.hipR - dead * 0.34 - squat * 0.14);
    P.kneeL.rotation.x = Math.max(0, -sw) * 0.78 * walkAmp + squat * 1.05 + dead * 1.85;
    P.kneeR.rotation.x = Math.max(0, -sw2) * 0.78 * walkAmp + squat * 1.05 + dead * 1.6;
    for (const [ankle, toe, sww] of [[P.ankleL, P.toeL, sw], [P.ankleR, P.toeR, sw2]]) {
      ankle.rotation.x = (0.3 * sww - 0.03) * walkAmp - squat * 0.48 + dead * 0.9;
      toe.rotation.x = -0.4 * Math.max(sww, 0) * walkAmp - squat * 0.28 + dead * 0.5;
    }
    // cape billows with the march, flares on the cleave, spreads on death
    cape.rotation.x = 0.05 + walkAmp * 0.16 + Math.sin(t * 1.5) * 0.035 * alive
      - armUp * 0.2 + slam * 0.34 + dead * 0.5;
    cape.rotation.z = sw * 0.05 * walkAmp + dead * 0.2;
    cape.scale.set(1 + phase2Amt * 0.12 + dead * 0.5, 1, 1);
    // arms: march counter-swing / slash / overhead wind-up -> cleave.
    // Right arm carries the greatsword; left keeps the shield up front.
    P.shoulderL.rotation.set(
      BASE.shL.x + Math.sin(breathPhase + 0.6) * 0.05 * alive + sw2 * 0.34 * walkAmp
        - armUp * 1.15 - slam * 0.35 - slashDown * 0.4 - dead * 0.75,
      0, BASE.shL.z - phase2Amt * 0.08 - armUp * 0.2 - dead * 0.5);
    P.shoulderR.rotation.set(
      BASE.shR.x + Math.sin(breathPhase) * 0.045 * alive
        + sw * 0.3 * walkAmp * (1 - attackAmt)
        - slashUp * 2.15 + slashDown * 1.55
        - armUp * 2.85 - slam * 1.0 - dead * 1.05,
      slashUp * 0.55 - slashDown * 0.7,
      BASE.shR.z + phase2Amt * 0.08 - slashUp * 0.45 + slashDown * 0.3
        + armUp * 0.12 + dead * 0.45);
    P.elbowL.rotation.x = BASE.elL - armUp * 0.55 + slam * 0.25
      + sw2 * 0.1 * walkAmp + dead * 0.35;
    P.elbowR.rotation.x = BASE.elR - slashUp * 0.5 + slashDown * 0.45
      - armUp * 0.7 + slam * 0.4 + dead * 0.3;
    P.handL.rotation.x = -armUp * 0.3 + slam * 0.4;
    P.handR.rotation.x = -armUp * 0.5 + slam * 0.65 + slashDown * 0.35 - slashUp * 0.3;
    shield.rotation.x = 0.06 - armUp * 0.35 + slam * 0.3 + dead * 0.5;
    // sword stays planted upright on the march; on death it tips forward
    // and he bows onto the crossguard, crown slipping off sideways
    sword.rotation.x = 0.32 - armUp * 0.4 + slam * 0.5 + slashDown * 0.3 + dead * 1.15;
    sword.rotation.z = slashUp * 0.35 - slashDown * 0.4 + dead * 0.25;
    crown.rotation.z = 0.04 + dead * 0.85;
    crown.rotation.x = dead * 0.45;
    crown.position.set(dead * 0.34, 0.56 - dead * 0.3, -0.04 + dead * 0.2);
    P.head.rotation.y = Math.sin(t * 0.45) * 0.09 * alive * (1 - attackAmt) * (1 - armUp);
    P.head.rotation.x = -0.02 + Math.sin(t * 0.8) * 0.03 * alive + phase2Amt * 0.1
      + slashDown * 0.14 - armUp * 0.42 + slam * 0.3 + dead * 0.62;
    P.jaw.rotation.x = BASE.jaw + Math.max(br, 0) * 0.04 * alive
      + (attackAmt * 0.3 + phase2Amt * 0.14 + armUp * 0.55 + slam * 0.2) * alive
      + dead * 0.35;
    eyeMat.emissiveIntensity = alive * (2.5 + phase2Amt * 2.8 + attackAmt * 0.9
      + armUp * 1.2 + Math.sin(t * 7) * 0.5 * phase2Amt) + dead * 0.05;
    crackMat.emissiveIntensity = alive * (1.4 + phase2Amt * 1.5 + armUp * 0.8
      + Math.sin(t * 5.2) * 0.3 * phase2Amt) + dead * 0.06;
    emblemGroup.scale.setScalar(1 + br * 0.02 * alive - dead * 0.1);
    weakHalo.rotation.z = t * (0.6 + phase2Amt * 0.9) * alive;
    weakHalo.scale.setScalar(Math.max(0.2, 1 - dead * 0.8));
    // weak core pulse (game also toggles weakCore.visible with weakExposed)
    const exposed = state.weakExposed;
    const pulse = Math.sin(t * (4.8 + phase2Amt * 2.8));
    if (exposed === false) {
      weak.material.emissiveIntensity = 0.55 + pulse * 0.15;
      weak.scale.setScalar(1.05 * alive + dead * 0.35);
    } else {
      const boost = exposed === true ? 1.45 : 1;
      weak.material.emissiveIntensity = (2.5 + pulse * 1.0) * boost * alive + dead * 0.05;
      weak.scale.setScalar(((1.15 + pulse * 0.13) * (exposed === true ? 1.22 : 1)) * alive
        + dead * 0.35);
    }
  }
  update(0);
  return {
    group: root, parts: P, update, height: 6.0,
    weakLocal: new THREE.Vector3(0, 3.73, 1.14), // chest eagle core, rest pose
    hitSpheres: [
      { c: new THREE.Vector3(0, 4.96, 0.12), r: 0.62, part: 'head' },
      { c: new THREE.Vector3(0, 4.0, 0.1), r: 0.92, part: 'body' },
      { c: new THREE.Vector3(0, 3.0, 0.15), r: 0.95, part: 'body' },
      { c: new THREE.Vector3(-1.38, 4.1, 0.05), r: 0.62, part: 'body' },
      { c: new THREE.Vector3(1.38, 4.1, 0.05), r: 0.62, part: 'body' },
      { c: new THREE.Vector3(-0.56, 1.1, 0), r: 0.56, part: 'leg' },
      { c: new THREE.Vector3(0.56, 1.1, 0), r: 0.56, part: 'leg' },
    ],
  };
}
