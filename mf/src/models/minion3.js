// 小蛤蟆怪 — summoned minion of 蛤蟆王 (HP = Boss/16 = 810).
// QUADRUPED squat toad: low wide body on four limbs, front webbed hands
// planted, folded hind legs at sides, bulging eyes, wide fanged mouth,
// small throat sac, poison warts, reed sprout. Faces +Z, feet y=0,
// length ≈ 2.7 (game scales 1.45x). Hopping gait: crouch -> airborne
// (hind legs extend) -> land, body bounce, no glide.
import * as THREE from 'three';
import { MAT } from '../materials.js?v=20261227-1509';
import { sphere, capsule, cyl, ell, group, mergeByMaterial, grimify, scarSlash, muscle, fold, vein, stitches, rivets, tufts, bakeVertexAO, remergeJoints } from './helpers.js?v=20261227-1509';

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
  const rig = group(0, 0, 0); root.add(rig);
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
  const webbedFoot = (parent, scale = 1) => {
    const foot = group(0, 0, 0); foot.userData.noMerge = true; parent.add(foot);
    foot.add(ell(sphere(0.2 * scale, skinDark, 0, 0.01, 0.05 * scale), 1.2, 0.42, 1.55));
    for (let i = 0; i < 4; i++) {
      const tx = (i - 1.5) * 0.12 * scale;
      const seg = capsule(0.04 * scale, 0.2 * scale, skin, tx, 0.02, 0.3 * scale);
      seg.rotation.x = Math.PI / 2.1; seg.rotation.y = (i - 1.5) * 0.24; foot.add(seg);
      claw(foot, tx * 1.3, 0.01, 0.5 * scale, 0.17 * scale, Math.PI / 2 + 0.25, -i * 0.1);
    }
    return foot;
  };

  // torso: low wide horizontal body
  const torso = group(0, 0, 0); rig.add(torso); P.torso = torso;
  const belly = ell(sphere(0.72, skin, 0, 0.82, -0.15, 22, 16), 1.05, 0.78, 1.5);
  belly.userData.noMerge = true; torso.add(belly); P.belly = belly;
  torso.add(ell(sphere(0.52, bellyMat, 0, 0.58, 0.42, 18, 13), 0.95, 0.7, 1.15));
  wart(torso, -0.42, 1.28, 0.3, 0.12); wart(torso, 0.42, 1.28, 0.3, 0.12);
  wart(torso, -0.55, 1.15, -0.45, 0.1); wart(torso, 0.55, 1.15, -0.45, 0.1);
  wart(torso, 0, 1.34, -0.8, 0.13);
  for (const s of [-1, 1]) {
    const sac = ell(sphere(0.18, sacMat, 0.38 * s, 1.3, -0.35, 12, 9), 1, 0.9, 1);
    sac.castShadow = false; torso.add(sac);
  }

  // front legs: planted webbed hands
  for (const s of [-1, 1]) {
    const shoulder = group(0.52 * s, 0.9, 0.58); shoulder.userData.noMerge = true; rig.add(shoulder);
    shoulder.add(ell(sphere(0.27, skin, 0.06 * s, 0.06, 0), 1, 0.95, 1.1));
    const upper = capsule(0.16, 0.28, skin, 0.07 * s, -0.24, 0.01);
    upper.rotation.z = 0.16 * s; shoulder.add(upper);
    const elbow = group(0.13 * s, -0.46, 0.03); elbow.userData.noMerge = true; shoulder.add(elbow);
    elbow.add(capsule(0.12, 0.24, skinDark, 0.01 * s, -0.2, 0.02));
    const hand = group(0.02 * s, -0.4, 0.08); hand.userData.noMerge = true; elbow.add(hand);
    webbedFoot(hand, 0.9);
    P[s < 0 ? 'shoulderL' : 'shoulderR'] = shoulder;
    P[s < 0 ? 'elbowL' : 'elbowR'] = elbow;
  }
  // hind legs: folded thighs at the sides, long webbed feet
  for (const s of [-1, 1]) {
    const hip = group(0.58 * s, 0.8, -0.8); hip.userData.noMerge = true; rig.add(hip);
    hip.add(ell(sphere(0.36, skin, 0.16 * s, -0.1, 0.24, 15, 11), 0.82, 0.92, 1.65));
    wart(hip, 0.32 * s, 0.16, 0.35, 0.09);
    const knee = group(0.2 * s, -0.24, 0.74); knee.userData.noMerge = true; hip.add(knee);
    const shin = capsule(0.14, 0.34, skinDark, 0.01 * s, -0.17, -0.19);
    shin.rotation.x = 0.72; knee.add(shin);
    const foot = group(0.03 * s, -0.52, -0.44); foot.userData.noMerge = true; knee.add(foot);
    webbedFoot(foot, 1.15);
    P[s < 0 ? 'hipL' : 'hipR'] = hip;
    P[s < 0 ? 'kneeL' : 'kneeR'] = knee;
    P[s < 0 ? 'footL' : 'footR'] = foot;
  }

  // head low at front + small throat sac
  const neck = group(0, 0.98, 0.88); rig.add(neck);
  const throatSac = ell(sphere(0.27, sacMat, 0, -0.34, 0.38, 16, 12), 1.08, 1.1, 0.88);
  throatSac.castShadow = false; throatSac.userData.noMerge = true; neck.add(throatSac);
  P.throatSac = throatSac;
  const head = group(0, 0.12, 0.28); head.userData.noMerge = true; neck.add(head); P.head = head;
  head.add(ell(sphere(0.46, skin, 0, 0.14, 0, 20, 14), 1.14, 0.88, 1.0));
  head.add(ell(sphere(0.2, skinDark, -0.36, -0.02, 0.18), 1, 0.9, 1));
  head.add(ell(sphere(0.2, skinDark, 0.36, -0.02, 0.18), 1, 0.9, 1));
  wart(head, 0, 0.48, -0.16, 0.09);
  for (const s of [-1, 1]) {
    head.add(ell(sphere(0.17, skinDark, 0.24 * s, 0.42, 0.12, 13, 10), 1, 0.95, 1));
    head.add(sphere(0.1, MAT.socketDark, 0.24 * s, 0.44, 0.24, 11, 8));
    const eye = sphere(0.08, eyeMat, 0.24 * s, 0.45, 0.31, 11, 8);
    eye.castShadow = false; head.add(eye);
    const pupil = ell(sphere(0.045, MAT.eyeDark, 0.24 * s, 0.44, 0.37, 9, 7), 1.5, 0.45, 0.5);
    pupil.castShadow = false; head.add(pupil);
    head.add(sphere(0.032, MAT.socketDark, 0.11 * s, 0.16, 0.44, 8, 6));
  }
  const jaw = group(0, -0.1, 0.1); jaw.userData.noMerge = true; head.add(jaw); P.jaw = jaw;
  jaw.add(ell(sphere(0.35, skinDark, 0, -0.1, 0.1), 1.14, 0.5, 1.06));
  jaw.add(ell(sphere(0.27, mouthMat, 0, 0.01, 0.21), 1.16, 0.42, 0.96));
  const tongue = ell(sphere(0.15, MAT.tongue, 0, -0.03, 0.35, 11, 8), 0.82, 0.32, 1.6);
  tongue.userData.noMerge = true; jaw.add(tongue); P.tongue = tongue;
  for (let i = 0; i < 6; i++) {
    const fx = (i - 2.5) * 0.105;
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.032, i % 2 ? 0.2 : 0.14, 8), fangMat);
    f.position.set(fx, -0.04, 0.42); f.rotation.x = Math.PI; f.castShadow = true; head.add(f);
    const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.13, 8), fangMat);
    f2.position.set(fx * 0.92, 0.04, 0.38); f2.castShadow = true; jaw.add(f2);
  }
  const sprout = group(0.12, 0.52, -0.12); sprout.rotation.z = -0.25; head.add(sprout);
  sprout.add(cyl(0.025, 0.04, 0.5, new THREE.MeshStandardMaterial({ color: 0x6a7a3a, roughness: 0.9 }), 0, 0.22, 0, 8));
  sprout.add(capsule(0.06, 0.18, new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.9 }), 0, 0.56, 0));


  // ---- phase 3 detail: toad folds + sac veins ----
  for (const s of [-1, 1]) {
    fold(P.head, 0.26 * s, 0.34, 0.36, 0.15, 0.034, skinDark, { rz: s > 0 ? 2.6 : 0.55, arc: 2.1 });
    fold(P.head, 0.38 * s, -0.06, 0.32, 0.16, 0.034, skinDark, { rz: s > 0 ? 2.4 : 0.75, arc: 2.0 });
    vein(P.torso, [[0.55 * s, 1.05, 0.45], [0.68 * s, 0.82, 0.05], [0.60 * s, 0.60, -0.40]], 0.018, sacMat);
  }
  for (let i = 0; i < 3; i++)
    fold(P.torso, 0, 1.28 - Math.abs(i - 1) * 0.06, 0.45 - i * 0.55, 0.58, 0.05, skinDark, { rz: 2.75, arc: 2.4, rx: -0.5 });
  fold(P.head, 0, 0.40, 0.38, 0.28, 0.036, skinDark, { rz: 2.85, arc: 2.4 });
  remergeJoints(P);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  throatSac.castShadow = false;
  for (const j of [P.footL, P.footR, P.kneeL, P.kneeR, P.hipL, P.hipR,
      P.elbowL, P.elbowR, P.shoulderL, P.shoulderR, jaw, torso, head, neck])
    mergeByMaterial(j);
  P.eyeMat = eyeMat;

  let lastT = null, phase = 0, deadAmt = 0;
  const clamp01 = v => Math.max(0, Math.min(1, v));
  function update(t, state = {}) {
    const tt = Number.isFinite(t) ? t : (lastT ?? 0); t = tt;
    const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, tt - lastT));
    lastT = tt;
    const speed = Number.isFinite(state.speed) ? Math.min(12, Math.max(0, state.speed)) : 0; // 毒 speed 此前 NaN 永久毒化步态相位
    const hop = clamp01(speed / 3);
    phase += dt * (3.4 + speed * 2.3);
    deadAmt = clamp01(deadAmt + (state.dead ? dt * 2.2 : -dt * 4));
    const d = deadAmt, alive = 1 - d;
    const cyc = phase % (Math.PI * 2);
    const air = Math.max(0, Math.sin(cyc)) * hop;
    const crouch = Math.max(0, -Math.sin(cyc)) * hop;
    const breathe = Math.sin(t * 2.6);
    rig.position.y = air * 0.36 * alive - crouch * 0.1 * alive + d * 0.85;
    rig.rotation.x = -air * 0.2 * alive + crouch * 0.12 * alive;
    rig.rotation.z = d * 2.7;                       // death: belly up
    rig.position.x = -d * 0.3;
    for (const [hip, knee, foot, s] of [[P.hipL, P.kneeL, P.footL, -1],
        [P.hipR, P.kneeR, P.footR, 1]]) {
      hip.rotation.x = (-crouch * 0.3 + air * 0.85) * alive + d * 0.5;
      hip.rotation.z = (0.05 + crouch * 0.14) * s * alive + d * 0.7 * s;
      knee.rotation.x = (-crouch * 0.35 - air * 0.75) * alive - d * 0.3;
      foot.rotation.x = (crouch * 0.3 + air * 0.6) * alive - d * 0.35;
    }
    P.belly.scale.set(1.05 + breathe * 0.018, 0.78 + breathe * 0.012, 1.5 + breathe * 0.02);
    P.head.rotation.y = Math.sin(t * 0.9) * 0.14 * (1 - hop) * alive;
    P.head.rotation.x = (crouch * 0.14 - air * 0.12 - (state.attacking ? 0.1 : 0)) * alive;
    const sacK = (1 + Math.max(breathe, 0) * 0.24 + (state.attacking ? 0.32 : 0)) * alive + d * 0.4;
    P.throatSac.scale.set(1.08 * sacK, 1.1 * sacK, 0.88 * sacK);
    if (state.attacking && alive > 0) {
      const a = t * 8, sL = Math.sin(a), sR = Math.sin(a + Math.PI);
      P.shoulderL.rotation.x = -1.5 + Math.max(0, sL) * 1.3;
      P.shoulderR.rotation.x = -1.5 + Math.max(0, sR) * 1.3;
      P.shoulderL.rotation.z = 0.4; P.shoulderR.rotation.z = -0.4;
      P.elbowL.rotation.x = -0.4 - Math.max(0, -sL) * 0.6;
      P.elbowR.rotation.x = -0.4 - Math.max(0, -sR) * 0.6;
      P.jaw.rotation.x = 0.3 + Math.abs(Math.sin(a * 0.5)) * 0.5;
      P.tongue.scale.set(0.82, 0.32, 2.7);
    } else {
      P.shoulderL.rotation.x = (crouch * 0.32 - air * 0.7) * alive - d * 0.8;
      P.shoulderR.rotation.x = (crouch * 0.32 - air * 0.7) * alive - d * 0.9;
      P.shoulderL.rotation.z = 0.08 + breathe * 0.02 + d * 0.8;
      P.shoulderR.rotation.z = -0.08 - breathe * 0.02 - d * 0.8;
      P.elbowL.rotation.x = (-0.12 - crouch * 0.5 + air * 0.3) * alive + d * 0.35;
      P.elbowR.rotation.x = (-0.12 - crouch * 0.5 + air * 0.3) * alive + d * 0.45;
      P.jaw.rotation.x = 0.07 + Math.max(0, Math.sin(t * 1.6)) * 0.1 * alive + d * 0.55;
      P.tongue.scale.set(0.82, 0.32, 1.6);
    }
    eyeMat.emissiveIntensity = (1.9 + Math.sin(t * 5) * 0.5) * alive + 0.05;
  }
  update(0, {});
  bakeVertexAO(root, { strength: 0.34, dirt: 0.5, seed: 9 }); // phase 3 AO/grime (before grimify clones)
  grimify(root, { dark: 0.6, desat: 0.45, noise: 1.2, seed: 43 });
  return { group: root, parts: P, update, height: 1.75 };
}
