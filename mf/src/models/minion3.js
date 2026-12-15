// 小蛤蟆怪 — summoned minion of 蛤蟆王 (HP = Boss/16 = 810 in gameplay).
// Squat warty toad: bulging eyes, wide fanged mouth, small throat sac,
// poison warts, webbed claw hands/feet, reed sprout. Faces +Z, feet y=0,
// height ≈ 2.6 (game scales 1.45x like stages 1-2). Hopping gait: both
// hind legs fold/extend together with a body bounce (real hop, no glide).
import * as THREE from 'three';
import { MAT } from '../materials.js?v=20261215-0830';
import { sphere, capsule, cyl, torus, lathe, ell, group, mesh, mergeByMaterial } from './helpers.js?v=20261215-0830';

export function buildMinion3() {
  const skin = new THREE.MeshStandardMaterial({ color: 0x55663a, roughness: 0.45, envMapIntensity: 0.5 });
  const skinDark = new THREE.MeshStandardMaterial({ color: 0x3d4c2a, roughness: 0.52, envMapIntensity: 0.42 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xb9bd8a, roughness: 0.58, envMapIntensity: 0.32 });
  const sacMat = new THREE.MeshStandardMaterial({ color: 0x9ac83a, roughness: 0.28,
    transparent: true, opacity: 0.75, emissive: 0x4a7a08, emissiveIntensity: 0.6 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffc81e,
    emissive: 0xd99a04, emissiveIntensity: 2.2, roughness: 0.2 });
  const fangMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.35, envMapIntensity: 0.6 });
  const clawMat = new THREE.MeshStandardMaterial({ color: 0xcfc4a8, roughness: 0.3, envMapIntensity: 0.7 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x241a08, roughness: 0.6 });
  const root = group(0, 0, 0);
  const P = {};
  const claw = (parent, x, y, z, len, tiltX, rollZ) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.035, len, 10), clawMat);
    c.position.set(x, y, z); c.rotation.set(tiltX, 0, rollZ);
    c.castShadow = true; parent.add(c);
  };
  const wart = (parent, x, y, z, r) => {
    parent.add(ell(sphere(r, skinDark, x, y, z, 9, 7), 1, 0.8, 1));
    const tip = sphere(r * 0.42, sacMat, x, y + r * 0.55, z, 8, 6);
    tip.castShadow = false; parent.add(tip);
  };

  for (const s of [-1, 1]) { // frog hind legs
    const hip = group(0.32 * s, 0.86, -0.02); root.add(hip);
    const thigh = capsule(0.26, 0.34, skin, 0.09 * s, -0.26, 0.01);
    thigh.rotation.z = 0.24 * s; hip.add(thigh);
    wart(hip, 0.24 * s, -0.14, 0.16, 0.09);
    const knee = group(0.13 * s, -0.54, 0.03); knee.userData.noMerge = true; hip.add(knee);
    knee.add(capsule(0.16, 0.24, skinDark, 0, -0.2, -0.01));
    const foot = group(0, -0.4, 0.02); foot.userData.noMerge = true; knee.add(foot);
    foot.add(ell(sphere(0.2, skinDark, 0, -0.03, 0.1), 1.15, 0.45, 1.6));
    for (let i = 0; i < 4; i++) {
      const tx = (i - 1.5) * 0.11;
      const seg = capsule(0.04, 0.18, skin, tx, 0.0, 0.34);
      seg.rotation.x = Math.PI / 2.15; seg.rotation.y = (i - 1.5) * 0.22; foot.add(seg);
      claw(foot, tx * 1.3, -0.01, 0.52, 0.16, Math.PI / 2 + 0.25, -i * 0.12);
    }
    P[s < 0 ? 'hipL' : 'hipR'] = hip;
    P[s < 0 ? 'kneeL' : 'kneeR'] = knee;
    P[s < 0 ? 'footL' : 'footR'] = foot;
  }

  const torso = group(0, 0, 0); root.add(torso); P.torso = torso;
  const belly = lathe([[0.02, 0.54], [0.42, 0.6], [0.64, 0.84], [0.72, 1.18],
    [0.66, 1.48], [0.5, 1.7], [0.29, 1.82], [0.02, 1.86]], skin, 0, 0, 0.04);
  belly.userData.noMerge = true; torso.add(belly); P.belly = belly;
  torso.add(ell(sphere(0.56, bellyMat, 0, 1.14, 0.3, 18, 13), 0.88, 1.15, 0.7)); // pale belly
  wart(torso, -0.52, 1.62, -0.3, 0.12); wart(torso, 0.52, 1.62, -0.3, 0.12);
  wart(torso, -0.62, 1.2, -0.22, 0.1); wart(torso, 0.62, 1.2, -0.22, 0.1);
  wart(torso, 0, 1.72, -0.42, 0.13);
  for (const s of [-1, 1]) { // back poison sacs
    const sac = ell(sphere(0.17, sacMat, 0.34 * s, 1.78, -0.3, 12, 9), 1, 0.9, 1);
    sac.castShadow = false; torso.add(sac);
  }

  for (const s of [-1, 1]) { // long arms, webbed claws
    const shoulder = group(0.66 * s, 1.64, 0); shoulder.userData.noMerge = true; torso.add(shoulder);
    shoulder.add(ell(sphere(0.26, skin, 0.07 * s, 0.02, 0), 1, 0.92, 1));
    const upper = capsule(0.17, 0.36, skin, 0.11 * s, -0.28, 0);
    upper.rotation.z = 0.16 * s; shoulder.add(upper);
    const elbow = group(0.18 * s, -0.58, 0.01); elbow.userData.noMerge = true; shoulder.add(elbow);
    elbow.add(capsule(0.14, 0.32, skinDark, 0.03 * s, -0.24, 0));
    const hand = group(0.05 * s, -0.54, 0.03); elbow.add(hand);
    hand.add(ell(sphere(0.17, skinDark, 0, -0.03, 0.01), 0.95, 1.1, 0.95));
    for (let i = 0; i < 4; i++) {
      const fx = (i - 1.5) * 0.085;
      const fing = capsule(0.035, 0.17, skin, fx, -0.22, 0.05);
      fing.rotation.x = 0.45; hand.add(fing);
      claw(hand, fx, -0.38, 0.13, 0.18, Math.PI * 0.82, (i - 1.5) * 0.14);
    }
    P[s < 0 ? 'shoulderL' : 'shoulderR'] = shoulder;
    P[s < 0 ? 'elbowL' : 'elbowR'] = elbow;
  }

  const neck = group(0, 1.82, 0.03); torso.add(neck);
  // small throat sac (echoes boss weak point, decorative)
  const throatSac = ell(sphere(0.26, sacMat, 0, -0.06, 0.42, 16, 12), 1.05, 1.1, 0.85);
  throatSac.castShadow = false; throatSac.userData.noMerge = true; neck.add(throatSac);
  P.throatSac = throatSac;
  const head = group(0, 0.3, 0.04); head.userData.noMerge = true; neck.add(head); P.head = head;
  head.add(ell(sphere(0.44, skin, 0, 0.18, 0, 20, 14), 1.05, 0.92, 0.98));
  head.add(ell(sphere(0.2, skinDark, -0.34, 0.02, 0.2), 1, 0.9, 1));
  head.add(ell(sphere(0.2, skinDark, 0.34, 0.02, 0.2), 1, 0.9, 1));
  wart(head, 0, 0.52, -0.14, 0.09);
  for (const s of [-1, 1]) { // bulging eyes
    head.add(ell(sphere(0.16, skinDark, 0.22 * s, 0.48, 0.14, 13, 10), 1, 0.95, 1));
    head.add(sphere(0.1, MAT.socketDark, 0.22 * s, 0.5, 0.26, 11, 8));
    const eye = sphere(0.075, eyeMat, 0.22 * s, 0.5, 0.32, 11, 8);
    eye.castShadow = false; head.add(eye);
    const pupil = ell(sphere(0.045, MAT.eyeDark, 0.22 * s, 0.5, 0.38, 9, 7), 1.5, 0.45, 0.5);
    pupil.castShadow = false; head.add(pupil);
    head.add(sphere(0.032, MAT.socketDark, 0.1 * s, 0.24, 0.44, 8, 6)); // nostril
  }
  const jaw = group(0, -0.04, 0.08); jaw.userData.noMerge = true; head.add(jaw); P.jaw = jaw;
  jaw.add(ell(sphere(0.34, skinDark, 0, -0.1, 0.1), 1.12, 0.52, 1.05));
  jaw.add(ell(sphere(0.26, mouthMat, 0, 0.02, 0.2), 1.15, 0.42, 0.95));
  const tongue = ell(sphere(0.15, MAT.tongue, 0, -0.03, 0.34, 11, 8), 0.8, 0.32, 1.6);
  tongue.userData.noMerge = true; jaw.add(tongue); P.tongue = tongue;
  for (let i = 0; i < 6; i++) {
    const fx = (i - 2.5) * 0.1;
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.032, i % 2 ? 0.2 : 0.14, 8), fangMat);
    f.position.set(fx, 0.0, 0.4); f.rotation.x = Math.PI; f.castShadow = true; head.add(f);
    const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.13, 8), fangMat);
    f2.position.set(fx * 0.92, 0.07, 0.36); f2.castShadow = true; jaw.add(f2);
  }
  // reed sprout on head
  const sprout = group(0.12, 0.6, -0.1); sprout.rotation.z = -0.25; head.add(sprout);
  sprout.add(cyl(0.025, 0.04, 0.5, new THREE.MeshStandardMaterial({ color: 0x6a7a3a, roughness: 0.9 }), 0, 0.22, 0, 8));
  sprout.add(capsule(0.06, 0.18, new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.9 }), 0, 0.56, 0));

  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  throatSac.castShadow = false;
  // merge per animated joint (noMerge subtrees stay articulated)
  mergeByMaterial(P.footL); mergeByMaterial(P.footR);
  mergeByMaterial(P.kneeL); mergeByMaterial(P.kneeR);
  mergeByMaterial(P.hipL); mergeByMaterial(P.hipR);
  mergeByMaterial(P.elbowL); mergeByMaterial(P.elbowR);
  mergeByMaterial(P.shoulderL); mergeByMaterial(P.shoulderR);
  mergeByMaterial(jaw);
  mergeByMaterial(torso); mergeByMaterial(head); mergeByMaterial(neck);
  P.eyeMat = eyeMat;

  let lastT = null, phase = 0, deadAmt = 0;
  const clamp01 = v => Math.max(0, Math.min(1, v));
  function update(t, state = {}) {
    const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    const speed = Math.max(0, state.speed ?? 0);
    const hop = clamp01(speed / 3);
    phase += dt * (3.2 + speed * 2.2); // hop cycle matched to move speed
    deadAmt = clamp01(deadAmt + (state.dead ? dt * 2.2 : -dt * 4));
    const d = deadAmt, alive = 1 - d;
    const cyc = phase % (Math.PI * 2);
    const air = Math.max(0, Math.sin(cyc)) * hop;          // airborne part
    const crouch = Math.max(0, -Math.sin(cyc)) * hop;      // ground crouch part
    const breathe = Math.sin(t * 2.6);
    // real hop bounce: whole body leaves ground, legs fold then extend
    root.position.y = air * 0.34 * alive + d * 0.5;
    root.rotation.x = -air * 0.16 * alive + crouch * 0.1 * alive - d * Math.PI / 2 * 0.94;
    const legFold = (crouch * 0.9 + air * 0.35) * alive;
    P.hipL.rotation.x = -legFold + air * 0.55 * alive;
    P.hipR.rotation.x = -legFold + air * 0.55 * alive;
    P.hipL.rotation.z = 0.08 + crouch * 0.14 + d * 0.5;
    P.hipR.rotation.z = -0.08 - crouch * 0.14 - d * 0.5;
    P.kneeL.rotation.x = (crouch * 1.2 + air * 0.5) * alive + 0.06 + d * 0.4;
    P.kneeR.rotation.x = (crouch * 1.2 + air * 0.5) * alive + 0.06 + d * 0.55;
    P.footL.rotation.x = -crouch * 0.45 * alive + air * 0.5 * alive;
    P.footR.rotation.x = -crouch * 0.45 * alive + air * 0.5 * alive;
    P.belly.scale.set(1.04 + breathe * 0.016, 1 + breathe * 0.009, 0.92 + breathe * 0.018);
    P.torso.position.y = breathe * 0.012 * alive - crouch * 0.09 * alive;
    P.torso.rotation.x = (0.08 * hop + (state.attacking ? 0.18 : 0) + crouch * 0.16 - air * 0.12) * alive;
    P.head.rotation.y = Math.sin(t * 0.9) * 0.14 * (1 - hop) * alive;
    P.head.rotation.x = crouch * 0.12 * alive - air * 0.1 * alive - (state.attacking ? 0.12 : 0) * alive;
    const sacK = (1 + Math.max(breathe, 0) * 0.22 + (state.attacking ? 0.3 : 0)) * alive + d * 0.4;
    P.throatSac.scale.set(1.05 * sacK, 1.1 * sacK, 0.85 * sacK);
    if (state.attacking && alive > 0) {
      const a = t * 8, sL = Math.sin(a), sR = Math.sin(a + Math.PI);
      P.shoulderL.rotation.x = -1.9 + Math.max(0, sL) * 1.5;
      P.shoulderR.rotation.x = -1.9 + Math.max(0, sR) * 1.5;
      P.shoulderL.rotation.z = 0.55; P.shoulderR.rotation.z = -0.55;
      P.elbowL.rotation.x = -0.5 - Math.max(0, -sL) * 0.7;
      P.elbowR.rotation.x = -0.5 - Math.max(0, -sR) * 0.7;
      P.jaw.rotation.x = 0.28 + Math.abs(Math.sin(a * 0.5)) * 0.5;
      P.tongue.scale.set(0.8, 0.32, 2.6);
    } else {
      P.shoulderL.rotation.x = (-0.15 * hop + air * 0.7 + crouch * 0.35) * alive;
      P.shoulderR.rotation.x = (-0.15 * hop + air * 0.7 + crouch * 0.35) * alive;
      P.shoulderL.rotation.z = 0.32 + breathe * 0.02 + d * 0.9;
      P.shoulderR.rotation.z = -0.32 - breathe * 0.02 - d * 0.9;
      P.elbowL.rotation.x = -0.38 - air * 0.3 * alive;
      P.elbowR.rotation.x = -0.38 - air * 0.3 * alive;
      P.jaw.rotation.x = 0.07 + Math.max(0, Math.sin(t * 1.6)) * 0.1 * alive + d * 0.55;
      P.tongue.scale.set(0.8, 0.32, 1.6);
    }
    eyeMat.emissiveIntensity = (1.9 + Math.sin(t * 5) * 0.5) * alive + 0.05;
  }
  update(0, {});
  return { group: root, parts: P, update, height: 2.65 };
}
