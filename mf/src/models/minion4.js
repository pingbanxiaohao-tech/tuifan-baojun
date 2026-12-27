// 小雪虎崽 — summoned minion of 雪域猛虎 (HP = Boss/16 = 750).
// QUADRUPED snow-tiger cub: four legs, striped fur, round ears, saber
// milk fangs, red eyes, ice shard on back, striped tail, claw paws.
// Faces +Z, feet y=0, length ≈ 2.8 (game scales 1.45x).
// Diagonal-pair scurry gait matched to speed, no glide.
import * as THREE from 'three';
import { MAT, wetIce } from '../materials.js?v=20261227-1509';
import { sphere, capsule, cyl, torus, ell, group, mesh, mergeByMaterial, grimify, scarSlash, muscle, fold, vein, stitches, rivets, tufts, bakeVertexAO, remergeJoints } from './helpers.js?v=20261227-1509';

export function buildMinion4() {
  const fur = new THREE.MeshStandardMaterial({ color: 0xd97e36, roughness: 0.75, envMapIntensity: 0.3 });
  const furDark = new THREE.MeshStandardMaterial({ color: 0xb35f24, roughness: 0.8, envMapIntensity: 0.26 });
  const whiteFur = new THREE.MeshStandardMaterial({ color: 0xf0e9dc, roughness: 0.82, envMapIntensity: 0.28 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x201612, roughness: 0.85, envMapIntensity: 0.18 });
  const iceMat = wetIce({ opacity: 0.88, emissive: 0x2a7aa8, emissiveIntensity: 0.8, env: 0.85 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x330000,
    emissive: 0xff2010, emissiveIntensity: 2.3, roughness: 0.2 });
  const fangMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.35, envMapIntensity: 0.6 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x2b0708, roughness: 0.5 });
  const root = group(0, 0, 0);
  const rig = group(0, 0, 0); root.add(rig);
  const P = {};
  const claw = (parent, x, y, z, len, tiltX, rollZ) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.04, len, 9), iceMat);
    c.position.set(x, y, z); c.rotation.set(tiltX, 0, rollZ);
    c.castShadow = false; parent.add(c);
  };
  const stripeBand = (parent, x, y, z, r, tilt = 0.25) => {
    const b = torus(r, 0.032, stripeMat, x, y, z);
    b.rotation.set(Math.PI / 2 + tilt, 0, tilt * 0.6); parent.add(b); return b;
  };
  const paw = (parent, scale = 1) => {
    const foot = group(0, 0, 0); foot.userData.noMerge = true; parent.add(foot);
    foot.add(ell(sphere(0.21 * scale, whiteFur, 0, 0.02, 0.07 * scale), 1.2, 0.45, 1.55));
    for (let i = 0; i < 4; i++) {
      const tx = (i - 1.5) * 0.12 * scale;
      foot.add(ell(sphere(0.075 * scale, fur, tx, 0.03, 0.32 * scale, 10, 8), 1, 0.8, 1.4));
      claw(foot, tx, 0.01, 0.52 * scale, 0.22 * scale, Math.PI / 2 + 0.2, -i * 0.08);
    }
    return foot;
  };

  // torso: horizontal cub body
  const torso = group(0, 0, 0); rig.add(torso); P.torso = torso;
  const belly = ell(sphere(0.7, fur, 0, 1.02, -0.12, 22, 16), 0.92, 0.86, 1.6);
  belly.userData.noMerge = true; torso.add(belly); P.belly = belly;
  torso.add(ell(sphere(0.5, whiteFur, 0, 0.9, 0.52, 18, 13), 0.82, 0.95, 1.05)); // white chest
  torso.add(ell(sphere(0.55, whiteFur, 0, 0.72, -0.3, 16, 12), 0.85, 0.6, 1.5));
  for (let i = 0; i < 4; i++) { // back stripes across the spine
    const st = ell(sphere(0.3, stripeMat, 0, 1.52 - Math.abs(i - 1.5) * 0.05, 0.55 - i * 0.42, 12, 9),
      1.5, 0.35, 0.42);
    torso.add(st);
  }
  for (const [sx, sy, sz, len] of [[-0.28, 1.52, 0.35, 0.5], [0.28, 1.52, 0.35, 0.5],
      [0, 1.58, -0.45, 0.44]]) {
    const sh = mesh(new THREE.ConeGeometry(0.1, len, 7), iceMat, sx, sy, sz);
    sh.rotation.x = -0.4; sh.castShadow = false; torso.add(sh);
  }
  // striped tail curving up behind
  const tail = group(0, 1.18, -1.12); tail.userData.noMerge = true; torso.add(tail); P.tail = tail;
  tail.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.16, 0.22, -0.45),
    new THREE.Vector3(0.05, 0.55, -0.72), new THREE.Vector3(-0.2, 0.82, -0.85)]),
    16, 0.09, 8), fur));
  stripeBand(tail, 0.14, 0.26, -0.48, 0.1, 0.7);
  stripeBand(tail, -0.05, 0.62, -0.76, 0.09, 0.7);
  const tailIce = mesh(new THREE.ConeGeometry(0.09, 0.4, 7), iceMat, -0.26, 0.95, -0.9);
  tailIce.rotation.x = -0.6; tailIce.castShadow = false; tail.add(tailIce);
  const collar = torus(0.4, 0.05, MAT.gold, 0, 1.2, 0.88);
  collar.rotation.x = 0.42; torso.add(collar);
  torso.add(sphere(0.07, MAT.gold, 0, 0.86, 1.12, 11, 8));

  // front legs
  for (const s of [-1, 1]) {
    const shoulder = group(0.42 * s, 1.05, 0.62); shoulder.userData.noMerge = true; rig.add(shoulder);
    shoulder.add(ell(sphere(0.28, fur, 0.05 * s, 0.1, 0), 1, 0.98, 1.1));
    const upper = capsule(0.17, 0.3, fur, 0.03 * s, -0.27, 0);
    upper.rotation.z = 0.07 * s; shoulder.add(upper);
    stripeBand(shoulder, 0.05 * s, -0.24, 0, 0.19, 0.3 * s);
    const elbow = group(0.06 * s, -0.54, 0.01); elbow.userData.noMerge = true; shoulder.add(elbow);
    elbow.add(capsule(0.13, 0.26, furDark, 0.01 * s, -0.22, 0.01));
    const hand = group(0.01 * s, -0.48, 0.04); hand.userData.noMerge = true; elbow.add(hand);
    paw(hand, 1.0);
    P[s < 0 ? 'shoulderL' : 'shoulderR'] = shoulder;
    P[s < 0 ? 'elbowL' : 'elbowR'] = elbow;
  }
  // hind legs: digitigrade
  for (const s of [-1, 1]) {
    const hip = group(0.46 * s, 1.08, -0.82); hip.userData.noMerge = true; rig.add(hip);
    hip.add(ell(sphere(0.33, fur, 0.08 * s, -0.24, 0.1, 15, 11), 0.85, 1.12, 1.25));
    stripeBand(hip, 0.1 * s, -0.22, 0.06, 0.27, 0.3 * s);
    const knee = group(0.1 * s, -0.52, 0.24); knee.userData.noMerge = true; hip.add(knee);
    const shin = capsule(0.14, 0.3, furDark, 0, -0.23, -0.11);
    shin.rotation.x = 0.42; knee.add(shin);
    const foot = group(0, -0.5, -0.24); foot.userData.noMerge = true; knee.add(foot);
    paw(foot, 1.08);
    P[s < 0 ? 'hipL' : 'hipR'] = hip;
    P[s < 0 ? 'kneeL' : 'kneeR'] = knee;
    P[s < 0 ? 'footL' : 'footR'] = foot;
  }

  // head low at front
  const neck = group(0, 1.24, 0.95); rig.add(neck);
  const head = group(0, 0.14, 0.3); head.userData.noMerge = true; neck.add(head); P.head = head;
  head.add(ell(sphere(0.45, fur, 0, 0.16, 0, 20, 14), 1.02, 0.95, 1.02));
  head.add(ell(sphere(0.2, whiteFur, -0.32, -0.02, 0.18), 1, 0.9, 1));
  head.add(ell(sphere(0.2, whiteFur, 0.32, -0.02, 0.18), 1, 0.9, 1));
  for (const [fx, fy, rz] of [[0, 0.5, 0], [-0.16, 0.45, 0.5], [0.16, 0.45, -0.5]]) {
    const st = ell(sphere(0.1, stripeMat, fx, fy, 0.32, 9, 7), 0.32, 1.15, 0.3);
    st.rotation.z = rz; head.add(st);
  }
  for (const s of [-1, 1]) {
    const ear = group(0.28 * s, 0.54, -0.04); head.add(ear);
    ear.add(ell(sphere(0.15, furDark, 0, 0, 0, 12, 9), 1, 1, 0.55));
    ear.add(ell(sphere(0.09, whiteFur, 0, 0.01, 0.06, 10, 8), 1, 1, 0.4));
    head.add(sphere(0.095, MAT.socketDark, 0.21 * s, 0.28, 0.34, 11, 8));
    const eye = sphere(0.08, eyeMat, 0.21 * s, 0.28, 0.4, 11, 8);
    eye.castShadow = false; head.add(eye);
    const pupil = ell(sphere(0.035, MAT.eyeDark, 0.21 * s, 0.28, 0.46, 8, 6), 0.4, 1.5, 0.4);
    pupil.castShadow = false; head.add(pupil);
    for (let i = 0; i < 3; i++) {
      const w = cyl(0.006, 0.006, 0.42, whiteFur, 0.42 * s, 0.0 - i * 0.05, 0.4, 5);
      w.rotation.z = Math.PI / 2 - 0.15 * s + i * 0.12 * s; w.rotation.y = -0.35 * s;
      head.add(w);
    }
  }
  head.add(ell(sphere(0.26, whiteFur, 0, 0.0, 0.32, 15, 11), 1.05, 0.78, 1));
  head.add(ell(sphere(0.09, MAT.tongue, 0, 0.16, 0.52, 11, 8), 1.25, 0.7, 0.7));
  const jaw = group(0, -0.08, 0.1); jaw.userData.noMerge = true; head.add(jaw); P.jaw = jaw;
  jaw.add(ell(sphere(0.29, furDark, 0, -0.1, 0.12), 1.05, 0.5, 1.05));
  jaw.add(ell(sphere(0.23, mouthMat, 0, 0.01, 0.22), 1.1, 0.42, 0.95));
  const tongue = ell(sphere(0.14, MAT.tongue, 0, -0.02, 0.32, 11, 8), 0.85, 0.32, 1.6);
  tongue.userData.noMerge = true; jaw.add(tongue); P.tongue = tongue;
  for (let i = 0; i < 4; i++) {
    const fx = (i - 1.5) * 0.11;
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.15, 8), fangMat);
    f.position.set(fx, -0.05, 0.42); f.rotation.x = Math.PI; f.castShadow = true; head.add(f);
  }
  for (const s of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.44, 9), fangMat);
    f.position.set(0.26 * s, -0.1, 0.38); f.rotation.set(Math.PI, 0, 0.12 * s);
    f.castShadow = true; head.add(f);
  }
  const headIce = mesh(new THREE.ConeGeometry(0.08, 0.4, 7), iceMat, 0.08, 0.7, -0.1);
  headIce.rotation.x = -0.3; headIce.castShadow = false; head.add(headIce);


  // ---- phase 3 detail: cub mane tufts + folds ----
  for (const s of [-1, 1]) {
    fold(P.head, 0.23 * s, 0.38, 0.38, 0.13, 0.03, furDark, { rz: s > 0 ? 2.6 : 0.55, arc: 2.1 });
    fold(P.head, 0.30 * s, -0.04, 0.36, 0.14, 0.032, whiteFur, { rz: s > 0 ? 2.4 : 0.75, arc: 2.0 });
    tufts(P.shoulderL && s < 0 ? P.shoulderL : P.shoulderR, furDark,
      { x: 0.08 * s, y: 0.18, z: -0.14, n: 4, spread: 0.2, len: 0.3, r: 0.06, rnd: Math.random, tilt: 0.7 });
  }
  tufts(P.neck || P.torso, whiteFur, { x: 0, y: P.neck ? -0.2 : 1.05, z: P.neck ? 0.2 : 0.75,
    n: 7, spread: 0.36, len: 0.38, r: 0.07, rnd: Math.random, tilt: 0.35 });
  fold(P.head, 0, 0.46, 0.36, 0.24, 0.032, furDark, { rz: 2.85, arc: 2.4 });
  remergeJoints(P);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  for (const j of [P.footL, P.footR, P.kneeL, P.kneeR, P.hipL, P.hipR,
      P.elbowL, P.elbowR, P.shoulderL, P.shoulderR, tail, jaw, torso, head, neck])
    mergeByMaterial(j);
  P.eyeMat = eyeMat;

  let lastT = null, phase = 0, deadAmt = 0;
  const clamp01 = v => Math.max(0, Math.min(1, v));
  function update(t, state = {}) {
    const tt = Number.isFinite(t) ? t : (lastT ?? 0); t = tt;
    const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, tt - lastT));
    lastT = tt;
    const speed = Number.isFinite(state.speed) ? Math.min(12, Math.max(0, state.speed)) : 0; // 毒 speed 此前 NaN 永久毒化步态相位
    const run = clamp01(speed / 3);
    phase += dt * (4.4 + speed * 2.7);
    deadAmt = clamp01(deadAmt + (state.dead ? dt * 2.2 : -dt * 4));
    const d = deadAmt, alive = 1 - d;
    const breathe = Math.sin(t * 2.8);
    rig.position.y = Math.abs(Math.cos(phase)) * 0.08 * run * alive + d * 0.62;
    rig.rotation.x = Math.sin(phase * 2) * 0.03 * run * alive;
    rig.rotation.z = Math.sin(phase) * 0.04 * run * alive + d * 1.3; // death: side
    rig.position.x = -d * 0.3;
    const leg = (ph, front) => {
      const s = Math.sin(ph);
      return { swing: s * (front ? 0.65 : 0.72) * run * alive,
        lift: Math.max(0, -s) * (front ? 0.8 : 0.9) * run * alive };
    };
    const fl = leg(phase, true), fr = leg(phase + Math.PI, true);
    const hl = leg(phase + Math.PI, false), hr = leg(phase, false);
    P.belly.scale.set(0.92 + breathe * 0.016, 0.86 + breathe * 0.012, 1.6 + breathe * 0.02);
    P.head.rotation.y = Math.sin(t * 0.9) * 0.13 * (1 - run) * alive;
    P.head.rotation.x = (state.attacking ? 0.12 : 0.03) * alive - d * 0.2;
    P.tail.rotation.y = Math.sin(t * 3.4) * 0.3 * alive;
    P.tail.rotation.x = -0.2 * run * alive + d * 0.4;
    if (state.attacking && alive > 0) {
      const a = t * 9, sL = Math.sin(a), sR = Math.sin(a + Math.PI);
      P.shoulderL.rotation.x = -1.6 + Math.max(0, sL) * 1.4;
      P.shoulderR.rotation.x = -1.6 + Math.max(0, sR) * 1.4;
      P.shoulderL.rotation.z = 0.35; P.shoulderR.rotation.z = -0.35;
      P.elbowL.rotation.x = -0.4 - Math.max(0, -sL) * 0.6;
      P.elbowR.rotation.x = -0.4 - Math.max(0, -sR) * 0.6;
      P.jaw.rotation.x = 0.32 + Math.abs(Math.sin(a * 0.5)) * 0.5;
      P.tongue.scale.set(0.85, 0.32, 2.2);
    } else {
      P.shoulderL.rotation.x = fl.swing - d * 0.5;
      P.shoulderR.rotation.x = fr.swing - d * 0.65;
      P.shoulderL.rotation.z = 0.06 + breathe * 0.02 + d * 0.7;
      P.shoulderR.rotation.z = -0.06 - breathe * 0.02 - d * 0.6;
      P.elbowL.rotation.x = fl.lift + d * 0.35;
      P.elbowR.rotation.x = fr.lift + d * 0.45;
      P.jaw.rotation.x = 0.06 + Math.max(0, Math.sin(t * 1.7)) * 0.09 * alive + d * 0.55;
      P.tongue.scale.set(0.85, 0.32, 1.6);
    }
    for (const [hip, knee, pose, s] of [[P.hipL, P.kneeL, hl, -1], [P.hipR, P.kneeR, hr, 1]]) {
      hip.rotation.x = pose.swing + d * 0.45;
      hip.rotation.z = 0.05 * s * alive + d * 0.6 * s;
      knee.rotation.x = -pose.lift * 0.85 - d * 0.3;
    }
    P.footL.rotation.x = -hl.swing * 0.45 - d * 0.3;
    P.footR.rotation.x = -hr.swing * 0.45 - d * 0.3;
    eyeMat.emissiveIntensity = (2.0 + Math.sin(t * 5) * 0.5) * alive + 0.05;
  }
  update(0, {});
  bakeVertexAO(root, { strength: 0.34, dirt: 0.5, seed: 9 }); // phase 3 AO/grime (before grimify clones)
  grimify(root, { dark: 0.6, desat: 0.45, noise: 1.2, seed: 47 });
  return { group: root, parts: P, update, height: 1.85 };
}
