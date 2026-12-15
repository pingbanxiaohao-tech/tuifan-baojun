// 小雪虎崽 — summoned minion of 雪域猛虎 (HP = Boss/16 = 750 in gameplay).
// Biped snow-tiger cub monster: orange-white striped fur, round ears,
// saber milk fangs, red eyes, ice shard on back, striped tail, claw paws.
// Faces +Z, feet y=0, height ≈ 2.6 (game scales 1.45x like stages 1-3).
// Fast scurrying gait with arm/leg swing (real steps, no glide).
import * as THREE from 'three';
import { MAT } from '../materials.js?v=20261215-0830';
import { sphere, capsule, cyl, torus, lathe, ell, group, mesh, mergeByMaterial } from './helpers.js?v=20261215-0830';

export function buildMinion4() {
  const fur = new THREE.MeshStandardMaterial({ color: 0xd97e36, roughness: 0.75, envMapIntensity: 0.3 });
  const furDark = new THREE.MeshStandardMaterial({ color: 0xb35f24, roughness: 0.8, envMapIntensity: 0.26 });
  const whiteFur = new THREE.MeshStandardMaterial({ color: 0xf0e9dc, roughness: 0.82, envMapIntensity: 0.28 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x201612, roughness: 0.85, envMapIntensity: 0.18 });
  const iceMat = new THREE.MeshStandardMaterial({ color: 0x9fd8ee, roughness: 0.18,
    transparent: true, opacity: 0.88, emissive: 0x2a7aa8, emissiveIntensity: 0.8, envMapIntensity: 0.85 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x330000,
    emissive: 0xff2010, emissiveIntensity: 2.3, roughness: 0.2 });
  const fangMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.35, envMapIntensity: 0.6 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x2b0708, roughness: 0.5 });
  const root = group(0, 0, 0);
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

  for (const s of [-1, 1]) { // tiger hind legs, big paws
    const hip = group(0.32 * s, 0.88, -0.02); root.add(hip);
    const thigh = capsule(0.27, 0.36, fur, 0.09 * s, -0.27, 0.01);
    thigh.rotation.z = 0.22 * s; hip.add(thigh);
    stripeBand(hip, 0.13 * s, -0.26, 0.02, 0.28, 0.3 * s);
    const knee = group(0.13 * s, -0.56, 0.03); knee.userData.noMerge = true; hip.add(knee);
    knee.add(capsule(0.17, 0.26, furDark, 0, -0.21, -0.01));
    const foot = group(0, -0.42, 0.02); foot.userData.noMerge = true; knee.add(foot);
    foot.add(ell(sphere(0.21, whiteFur, 0, -0.03, 0.12), 1.2, 0.45, 1.6));
    for (let i = 0; i < 4; i++) {
      const tx = (i - 1.5) * 0.12;
      foot.add(ell(sphere(0.075, fur, tx, 0.0, 0.34, 10, 8), 1, 0.8, 1.4));
      claw(foot, tx, -0.02, 0.52, 0.2, Math.PI / 2 + 0.2, -i * 0.1);
    }
    P[s < 0 ? 'hipL' : 'hipR'] = hip;
    P[s < 0 ? 'kneeL' : 'kneeR'] = knee;
    P[s < 0 ? 'footL' : 'footR'] = foot;
  }

  const torso = group(0, 0, 0); root.add(torso); P.torso = torso;
  const belly = lathe([[0.02, 0.54], [0.42, 0.6], [0.64, 0.84], [0.72, 1.18],
    [0.66, 1.48], [0.5, 1.7], [0.29, 1.82], [0.02, 1.86]], fur, 0, 0, 0.04);
  belly.userData.noMerge = true; torso.add(belly); P.belly = belly;
  torso.add(ell(sphere(0.56, whiteFur, 0, 1.12, 0.3, 18, 13), 0.88, 1.15, 0.7)); // white belly
  for (let i = 0; i < 3; i++) // back stripes
    stripeBand(torso, 0, 1.62 - i * 0.34, -0.3 - i * 0.08, 0.52 - i * 0.05, 0.55);
  // ice shards on back (echo boss)
  for (const [sx, sy, sz, len] of [[-0.3, 1.8, -0.3, 0.5], [0.3, 1.8, -0.3, 0.5], [0, 1.55, -0.55, 0.42]]) {
    const sh = mesh(new THREE.ConeGeometry(0.1, len, 7), iceMat, sx, sy, sz);
    sh.rotation.x = -0.45; sh.castShadow = false; torso.add(sh);
  }
  // striped tail with ice tip
  const tail = group(0, 0.95, -0.55); tail.userData.noMerge = true; torso.add(tail); P.tail = tail;
  const tailTube = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.18, -0.3, -0.45),
    new THREE.Vector3(0.05, -0.62, -0.72), new THREE.Vector3(-0.22, -0.78, -0.85)]),
    16, 0.09, 8), fur);
  tail.add(tailTube);
  stripeBand(tail, 0.14, -0.34, -0.5, 0.1, 0.7);
  stripeBand(tail, -0.05, -0.66, -0.78, 0.09, 0.7);
  const tailIce = mesh(new THREE.ConeGeometry(0.09, 0.4, 7), iceMat, -0.28, -0.88, -0.92);
  tailIce.rotation.x = 2.2; tailIce.castShadow = false; tail.add(tailIce);
  // tiny gold collar bell (echo boss)
  const collar = torus(0.34, 0.05, MAT.gold, 0, 1.78, 0.08);
  collar.rotation.x = Math.PI / 2 - 0.15; torso.add(collar);
  torso.add(sphere(0.07, MAT.gold, 0, 1.68, 0.42, 11, 8));

  for (const s of [-1, 1]) { // arms with claw paws
    const shoulder = group(0.66 * s, 1.64, 0); shoulder.userData.noMerge = true; torso.add(shoulder);
    shoulder.add(ell(sphere(0.27, fur, 0.07 * s, 0.02, 0), 1, 0.92, 1));
    const upper = capsule(0.18, 0.36, fur, 0.11 * s, -0.28, 0);
    upper.rotation.z = 0.16 * s; shoulder.add(upper);
    stripeBand(shoulder, 0.13 * s, -0.28, 0, 0.19, 0.3 * s);
    const elbow = group(0.18 * s, -0.58, 0.01); elbow.userData.noMerge = true; shoulder.add(elbow);
    elbow.add(capsule(0.15, 0.32, furDark, 0.03 * s, -0.24, 0));
    const hand = group(0.05 * s, -0.54, 0.03); elbow.add(hand);
    hand.add(ell(sphere(0.18, whiteFur, 0, -0.03, 0.03), 0.95, 1.05, 1.1));
    for (let i = 0; i < 4; i++) {
      const fx = (i - 1.5) * 0.09;
      hand.add(ell(sphere(0.065, fur, fx, -0.18, 0.08, 9, 7), 1, 1.15, 1.25));
      claw(hand, fx, -0.34, 0.18, 0.24, Math.PI * 0.8, (i - 1.5) * 0.12);
    }
    P[s < 0 ? 'shoulderL' : 'shoulderR'] = shoulder;
    P[s < 0 ? 'elbowL' : 'elbowR'] = elbow;
  }

  const neck = group(0, 1.82, 0.03); torso.add(neck);
  const head = group(0, 0.3, 0.04); head.userData.noMerge = true; neck.add(head); P.head = head;
  head.add(ell(sphere(0.44, fur, 0, 0.18, 0, 20, 14), 1.02, 0.95, 1.02));
  head.add(ell(sphere(0.2, whiteFur, -0.32, 0.0, 0.18), 1, 0.9, 1));
  head.add(ell(sphere(0.2, whiteFur, 0.32, 0.0, 0.18), 1, 0.9, 1));
  for (const [fx, fy, rz] of [[0, 0.52, 0], [-0.16, 0.47, 0.5], [0.16, 0.47, -0.5]]) {
    const st = ell(sphere(0.1, stripeMat, fx, fy, 0.34, 9, 7), 0.32, 1.15, 0.3);
    st.rotation.z = rz; head.add(st);
  }
  for (const s of [-1, 1]) { // round ears + red eyes
    const ear = group(0.28 * s, 0.56, -0.04); head.add(ear);
    ear.add(ell(sphere(0.15, furDark, 0, 0, 0, 12, 9), 1, 1, 0.55));
    ear.add(ell(sphere(0.09, whiteFur, 0, 0.01, 0.06, 10, 8), 1, 1, 0.4));
    head.add(sphere(0.095, MAT.socketDark, 0.21 * s, 0.3, 0.36, 11, 8));
    const eye = sphere(0.08, eyeMat, 0.21 * s, 0.3, 0.42, 11, 8);
    eye.castShadow = false; head.add(eye);
    const pupil = ell(sphere(0.035, MAT.eyeDark, 0.21 * s, 0.3, 0.48, 8, 6), 0.4, 1.5, 0.4);
    pupil.castShadow = false; head.add(pupil);
    for (let i = 0; i < 3; i++) // whiskers
      head.add(cyl(0.006, 0.006, 0.42, whiteFur, 0.42 * s, 0.02 - i * 0.05, 0.42, 5))
        .children;
    for (let i = 0; i < 3; i++) {
      const w = head.children[head.children.length - 3 + i];
      w.rotation.z = Math.PI / 2 - 0.15 * s + i * 0.12 * s; w.rotation.y = -0.35 * s;
    }
  }
  head.add(ell(sphere(0.26, whiteFur, 0, 0.02, 0.34, 15, 11), 1.05, 0.78, 1)); // muzzle
  head.add(ell(sphere(0.09, MAT.tongue, 0, 0.18, 0.54, 11, 8), 1.25, 0.7, 0.7)); // nose
  const jaw = group(0, -0.06, 0.1); jaw.userData.noMerge = true; head.add(jaw); P.jaw = jaw;
  jaw.add(ell(sphere(0.29, furDark, 0, -0.1, 0.12), 1.05, 0.5, 1.05));
  jaw.add(ell(sphere(0.23, mouthMat, 0, 0.01, 0.22), 1.1, 0.42, 0.95));
  const tongue = ell(sphere(0.14, MAT.tongue, 0, -0.02, 0.32, 11, 8), 0.85, 0.32, 1.6);
  tongue.userData.noMerge = true; jaw.add(tongue); P.tongue = tongue;
  for (let i = 0; i < 4; i++) {
    const fx = (i - 1.5) * 0.11;
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.15, 8), fangMat);
    f.position.set(fx, -0.03, 0.44); f.rotation.x = Math.PI; f.castShadow = true; head.add(f);
  }
  for (const s of [-1, 1]) { // milk saber fangs
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.42, 9), fangMat);
    f.position.set(0.26 * s, -0.08, 0.4); f.rotation.set(Math.PI, 0, 0.12 * s);
    f.castShadow = true; head.add(f);
  }
  const headIce = mesh(new THREE.ConeGeometry(0.08, 0.4, 7), iceMat, 0.08, 0.72, -0.1);
  headIce.rotation.x = -0.3; headIce.castShadow = false; head.add(headIce);

  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  mergeByMaterial(P.footL); mergeByMaterial(P.footR);
  mergeByMaterial(P.kneeL); mergeByMaterial(P.kneeR);
  mergeByMaterial(P.hipL); mergeByMaterial(P.hipR);
  mergeByMaterial(P.elbowL); mergeByMaterial(P.elbowR);
  mergeByMaterial(P.shoulderL); mergeByMaterial(P.shoulderR);
  mergeByMaterial(tail); mergeByMaterial(jaw);
  mergeByMaterial(torso); mergeByMaterial(head); mergeByMaterial(neck);
  P.eyeMat = eyeMat;

  let lastT = null, phase = 0, deadAmt = 0;
  const clamp01 = v => Math.max(0, Math.min(1, v));
  function update(t, state = {}) {
    const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    const speed = Math.max(0, state.speed ?? 0);
    const run = clamp01(speed / 3);
    phase += dt * (4.2 + speed * 2.6); // quick cub scurry, matched to speed
    deadAmt = clamp01(deadAmt + (state.dead ? dt * 2.2 : -dt * 4));
    const d = deadAmt, alive = 1 - d;
    const sw = Math.sin(phase), sw2 = Math.sin(phase + Math.PI);
    const breathe = Math.sin(t * 2.8);
    root.position.y = Math.abs(Math.cos(phase)) * 0.09 * run * alive + d * 0.45;
    root.rotation.x = 0.06 * run * alive - d * Math.PI / 2 * 0.92;
    root.rotation.z = sw * 0.05 * run * alive + d * 0.35;
    P.hipL.rotation.x = sw * 0.75 * run * alive + d * 0.5;
    P.hipR.rotation.x = sw2 * 0.75 * run * alive + d * 0.4;
    P.hipL.rotation.z = 0.08 + d * 0.45;
    P.hipR.rotation.z = -0.08 - d * 0.45;
    P.kneeL.rotation.x = (Math.max(0, -sw) * 0.95 * run + 0.06) * alive + d * 0.4;
    P.kneeR.rotation.x = (Math.max(0, -sw2) * 0.95 * run + 0.06) * alive + d * 0.55;
    P.footL.rotation.x = (0.4 * sw - 0.03) * run * alive - d * 0.3;
    P.footR.rotation.x = (0.4 * sw2 - 0.03) * run * alive - d * 0.3;
    P.belly.scale.set(1.04 + breathe * 0.016, 1 + breathe * 0.009, 0.92 + breathe * 0.018);
    P.torso.position.y = breathe * 0.012 * alive;
    P.torso.rotation.x = (0.1 * run + (state.attacking ? 0.2 : 0)) * alive;
    P.torso.rotation.z = sw * 0.06 * run * alive;
    P.head.rotation.y = Math.sin(t * 0.9) * 0.13 * (1 - run) * alive;
    P.head.rotation.x = (state.attacking ? -0.1 : 0.04) * alive - d * 0.2;
    P.tail.rotation.y = Math.sin(t * 3.4) * 0.3 * alive;
    P.tail.rotation.x = -0.25 * run * alive + d * 0.4;
    if (state.attacking && alive > 0) {
      const a = t * 9, sL = Math.sin(a), sR = Math.sin(a + Math.PI);
      P.shoulderL.rotation.x = -1.9 + Math.max(0, sL) * 1.5;
      P.shoulderR.rotation.x = -1.9 + Math.max(0, sR) * 1.5;
      P.shoulderL.rotation.z = 0.55; P.shoulderR.rotation.z = -0.55;
      P.elbowL.rotation.x = -0.5 - Math.max(0, -sL) * 0.7;
      P.elbowR.rotation.x = -0.5 - Math.max(0, -sR) * 0.7;
      P.jaw.rotation.x = 0.3 + Math.abs(Math.sin(a * 0.5)) * 0.5;
      P.tongue.scale.set(0.85, 0.32, 2.2);
    } else {
      P.shoulderL.rotation.x = sw2 * 0.65 * run * alive;
      P.shoulderR.rotation.x = sw * 0.65 * run * alive;
      P.shoulderL.rotation.z = 0.32 + breathe * 0.02 + d * 0.9;
      P.shoulderR.rotation.z = -0.32 - breathe * 0.02 - d * 0.9;
      P.elbowL.rotation.x = -0.4 - Math.max(0, sw2) * 0.3 * run * alive;
      P.elbowR.rotation.x = -0.4 - Math.max(0, sw) * 0.3 * run * alive;
      P.jaw.rotation.x = 0.06 + Math.max(0, Math.sin(t * 1.7)) * 0.09 * alive + d * 0.55;
      P.tongue.scale.set(0.85, 0.32, 1.6);
    }
    eyeMat.emissiveIntensity = (2.0 + Math.sin(t * 5) * 0.5) * alive + 0.05;
  }
  update(0, {});
  return { group: root, parts: P, update, height: 2.65 };
}
