// 小咖啡怪 — summoned minion of 咖啡博士 (HP = Boss/16 in gameplay).
// Coffee-bean body with center crease, tattered white coat, amber eyes,
// fangs, claw hands/feet, little steam pipe + cup cap. Faces +Z, feet y=0,
// height ≈ 2.6 (game scales 1.45x like stage 1). update mirrors minion.js.
import * as THREE from 'three';
import { MAT } from '../materials.js?v=20270101-1209';
import { sphere, capsule, cyl, torus, lathe, ell, group, mesh, mergeByMaterial, grimify, scarSlash, muscle, fold, vein, stitches, rivets, tufts, bakeVertexAO, remergeJoints } from './helpers.js?v=20270101-1209';

export function buildMinion2() {
  const bean = new THREE.MeshStandardMaterial({ color: 0x4a2c17, roughness: 0.42, envMapIntensity: 0.5 });
  const beanDark = new THREE.MeshStandardMaterial({ color: 0x33200f, roughness: 0.5, envMapIntensity: 0.4 });
  const coat = new THREE.MeshStandardMaterial({ color: 0xcabfa6, roughness: 0.94, envMapIntensity: 0.12 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xff9a18,
    emissive: 0xd96a04, emissiveIntensity: 2.2, roughness: 0.2 });
  const fangMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.35, envMapIntensity: 0.6 });
  const clawMat = new THREE.MeshStandardMaterial({ color: 0xcfc4a8, roughness: 0.3, envMapIntensity: 0.7 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x2a1408, roughness: 0.6 });
  const root = group(0, 0, 0);
  const P = {};
  const claw = (parent, x, y, z, len, tiltX, rollZ) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.035, len, 10), clawMat);
    c.position.set(x, y, z); c.rotation.set(tiltX, 0, rollZ);
    c.castShadow = true; parent.add(c);
  };
  const tube = (parent, pts, r, mat) => parent.add(mesh(new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 18, r, 7), mat));

  for (const s of [-1, 1]) {
    const hip = group(0.28 * s, 0.84, 0); root.add(hip);
    const thigh = capsule(0.19, 0.3, coat, 0.03 * s, -0.24, 0);
    thigh.rotation.z = 0.08 * s; hip.add(thigh);
    const knee = group(0.05 * s, -0.46, 0.01); hip.add(knee);
    knee.add(capsule(0.15, 0.18, bean, 0.01 * s, -0.13, 0));
    const foot = group(0.02 * s, -0.27, 0.03); knee.add(foot);
    foot.add(ell(sphere(0.17, beanDark, 0, -0.005, 0.07), 0.95, 0.55, 1.5));
    for (let i = -1; i <= 1; i++) claw(foot, i * 0.095, 0.0, 0.32, 0.17, Math.PI / 2 + 0.25, -i * 0.18);
    P[s < 0 ? 'hipL' : 'hipR'] = hip;
    P[s < 0 ? 'kneeL' : 'kneeR'] = knee;
    P[s < 0 ? 'footL' : 'footR'] = foot;
  }

  const torso = group(0, 0, 0); root.add(torso); P.torso = torso;
  const belly = lathe([[0.02, 0.56], [0.38, 0.62], [0.58, 0.84], [0.66, 1.16],
    [0.62, 1.46], [0.47, 1.68], [0.27, 1.8], [0.02, 1.84]], bean, 0, 0, 0.04);
  torso.add(belly); P.belly = belly;
  tube(torso, [[0, 1.72, 0.34], [0.04, 1.35, 0.6], [-0.03, 1.0, 0.64], [0, 0.68, 0.48]],
    0.045, MAT.crackDark); // bean crease
  for (const s of [-1, 1]) { // coat panels
    const panel = ell(capsule(0.2, 0.8, coat, 0.5 * s, 1.25, 0.24), 0.55, 1, 1.1);
    panel.rotation.z = 0.18 * s; torso.add(panel);
  }
  // little chest gauge (decorative, echoes the boss)
  const dial = cyl(0.16, 0.16, 0.05, new THREE.MeshStandardMaterial({ color: 0xf2e8d2, roughness: 0.4 }),
    0, 1.42, 0.6, 18);
  dial.rotation.x = Math.PI / 2; torso.add(dial);
  torso.add(torus(0.16, 0.025, MAT.brass, 0, 1.42, 0.63));
  // steam pipe on back
  const pipe = cyl(0.07, 0.09, 0.55, MAT.brass, 0.3, 1.85, -0.3, 12);
  pipe.rotation.z = -0.25; torso.add(pipe);

  for (const s of [-1, 1]) {
    const shoulder = group(0.62 * s, 1.62, 0); torso.add(shoulder);
    shoulder.add(ell(sphere(0.24, beanDark, 0.06 * s, 0.02, 0), 1, 0.9, 1));
    const upper = capsule(0.16, 0.34, coat, 0.1 * s, -0.26, 0);
    upper.rotation.z = 0.15 * s; shoulder.add(upper);
    const elbow = group(0.16 * s, -0.54, 0.01); shoulder.add(elbow);
    elbow.add(capsule(0.13, 0.3, bean, 0.03 * s, -0.22, 0));
    const hand = group(0.05 * s, -0.5, 0.03); elbow.add(hand);
    hand.add(ell(sphere(0.16, beanDark, 0, -0.03, 0.01), 0.9, 1.1, 0.95));
    for (let i = 0; i < 3; i++)
      claw(hand, (i - 1) * 0.09, -0.24, 0.08, 0.2, Math.PI * 0.82, (i - 1) * 0.2);
    P[s < 0 ? 'shoulderL' : 'shoulderR'] = shoulder;
    P[s < 0 ? 'elbowL' : 'elbowR'] = elbow;
  }

  const neck = group(0, 1.8, 0.03); torso.add(neck);
  const head = group(0, 0.3, 0.04); neck.add(head); P.head = head;
  head.add(ell(sphere(0.4, bean, 0, 0.18, 0, 20, 14), 0.88, 1.15, 0.95));
  tube(head, [[0, 0.62, 0.18], [0.03, 0.4, 0.36], [0, 0.14, 0.38]], 0.032, MAT.crackDark);
  head.add(ell(sphere(0.32, beanDark, 0, 0.38, 0.24), 1.05, 0.42, 0.6)); // brow
  for (const s of [-1, 1]) {
    head.add(sphere(0.085, MAT.socketDark, 0.15 * s, 0.28, 0.32, 12, 9));
    const eye = sphere(0.055, eyeMat, 0.15 * s, 0.28, 0.38, 12, 9);
    eye.castShadow = false; head.add(eye);
  }
  const jaw = group(0, -0.02, 0.08); head.add(jaw); P.jaw = jaw;
  jaw.add(ell(sphere(0.27, beanDark, 0, -0.09, 0.12), 0.95, 0.55, 1.05));
  jaw.add(ell(sphere(0.19, mouthMat, 0, 0.01, 0.2), 0.9, 0.4, 0.9));
  for (let i = 0; i < 4; i++) {
    const fx = (i - 1.5) * 0.1;
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.032, i % 2 ? 0.2 : 0.14, 8), fangMat);
    f.position.set(fx, 0.0, 0.34); f.rotation.x = Math.PI; f.castShadow = true; head.add(f);
    const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.12, 8), fangMat);
    f2.position.set(fx * 0.9, 0.06, 0.32); f2.castShadow = true; jaw.add(f2);
  }
  // cup cap
  const cup = group(0.1, 0.68, -0.03); cup.rotation.z = -0.18; head.add(cup);
  cup.add(lathe([[0.02, 0], [0.18, 0.01], [0.26, 0.1], [0.29, 0.26]],
    new THREE.MeshStandardMaterial({ color: 0xe8e0ce, roughness: 0.35 }), 0, 0, 0, 18));
  cup.add(cyl(0.26, 0.26, 0.02, new THREE.MeshStandardMaterial({ color: 0x2a1608, roughness: 0.2 }), 0, 0.25, 0, 18));


  // ---- phase 3 detail: coat seams, bean folds ----
  for (const s of [-1, 1]) {
    fold(P.head, 0.22 * s, 0.02, 0.32, 0.13, 0.03, beanDark, { rz: s > 0 ? 2.5 : 0.6, arc: 2.0 });
    stitches(P.torso, 0.58 * s, 1.30, 0.46, 5, 0.12, coat, { rz: Math.PI / 2, len: 0.07 });
    vein(P.torso, [[0.30 * s, 1.52, 0.50], [0.42 * s, 1.24, 0.56], [0.32 * s, 0.98, 0.52]], 0.014, MAT.crackDark);
  }
  fold(P.head, 0, 0.48, 0.30, 0.24, 0.032, beanDark, { rz: 2.85, arc: 2.4 });
  fold(P.torso, 0, 0.98, 0.58, 0.42, 0.048, beanDark, { rz: 2.8, arc: 2.5 });
  remergeJoints(P);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  mergeByMaterial(torso); mergeByMaterial(head);
  P.eyeMat = eyeMat;

  let lastT = null, phase = 0, deadAmt = 0;
  const clamp01 = v => Math.max(0, Math.min(1, v));
  function update(t, state = {}) {
    const tt = Number.isFinite(t) ? t : (lastT ?? 0); t = tt;
    const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, tt - lastT));
    lastT = tt;
    const speed = Number.isFinite(state.speed) ? Math.min(12, Math.max(0, state.speed)) : 0; // 毒 speed 此前 NaN 永久毒化步态相位
    const walk = clamp01(speed / 3);
    phase += dt * (2.4 + speed * 1.9);
    deadAmt = clamp01(deadAmt + (state.dead ? dt * 2.2 : -dt * 4));
    const d = deadAmt, alive = 1 - d;
    const sw = Math.sin(phase), sw2 = Math.sin(phase + Math.PI);
    const amp = 0.62 * walk * alive;
    P.hipL.rotation.x = sw * amp; P.hipR.rotation.x = sw2 * amp;
    P.kneeL.rotation.x = Math.max(0, -sw) * 0.85 * walk * alive + 0.06;
    P.kneeR.rotation.x = Math.max(0, -sw2) * 0.85 * walk * alive + 0.06;
    P.footL.rotation.x = -sw * 0.3 * walk * alive;
    P.footR.rotation.x = -sw2 * 0.3 * walk * alive;
    const breathe = Math.sin(t * 2.3);
    P.belly.scale.set(1.04 + breathe * 0.014, 1 + breathe * 0.008, 0.92 + breathe * 0.016);
    P.torso.position.y = Math.abs(Math.cos(phase)) * 0.07 * walk * alive + breathe * 0.012 * alive;
    P.torso.rotation.z = sw * 0.055 * walk * alive;
    P.torso.rotation.x = (0.1 * walk + (state.attacking ? 0.16 : 0)) * alive;
    P.head.rotation.y = Math.sin(t * 0.9) * 0.14 * (1 - walk) * alive;
    P.head.rotation.x = sw * 0.05 * walk * alive - (state.attacking ? 0.12 : 0) * alive;
    if (state.attacking && alive > 0) {
      const a = t * 7.5, sL = Math.sin(a), sR = Math.sin(a + Math.PI);
      P.shoulderL.rotation.x = -1.9 + Math.max(0, sL) * 1.5;
      P.shoulderR.rotation.x = -1.9 + Math.max(0, sR) * 1.5;
      P.shoulderL.rotation.z = 0.55; P.shoulderR.rotation.z = -0.55;
      P.elbowL.rotation.x = -0.5 - Math.max(0, -sL) * 0.7;
      P.elbowR.rotation.x = -0.5 - Math.max(0, -sR) * 0.7;
      P.jaw.rotation.x = 0.25 + Math.abs(Math.sin(a * 0.5)) * 0.45;
    } else {
      P.shoulderL.rotation.x = sw2 * amp * 0.9 - 0.12 * walk;
      P.shoulderR.rotation.x = sw * amp * 0.9 - 0.12 * walk;
      P.shoulderL.rotation.z = 0.3 + breathe * 0.02;
      P.shoulderR.rotation.z = -0.3 - breathe * 0.02;
      P.elbowL.rotation.x = -0.35 - Math.max(0, sw) * 0.4 * walk;
      P.elbowR.rotation.x = -0.35 - Math.max(0, sw2) * 0.4 * walk;
      P.jaw.rotation.x = 0.06 + Math.max(0, Math.sin(t * 1.4)) * 0.08 * alive;
    }
    root.rotation.x = -d * Math.PI / 2 * 0.94;
    root.position.y = d * 0.55;
    if (d > 0) {
      P.shoulderL.rotation.z = 0.3 + d * 0.9;
      P.shoulderR.rotation.z = -0.3 - d * 0.9;
      P.jaw.rotation.x = 0.06 + d * 0.5;
    }
    eyeMat.emissiveIntensity = (1.9 + Math.sin(t * 5) * 0.5) * alive + 0.05;
  }
  update(0, {});
  bakeVertexAO(root, { strength: 0.34, dirt: 0.5, seed: 9 }); // phase 3 AO/grime (before grimify clones)
  grimify(root, { dark: 0.6, desat: 0.45, noise: 1.2, seed: 29 });
  return { group: root, parts: P, update, height: 2.6 };
}
