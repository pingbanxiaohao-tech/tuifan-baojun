// 小肥猪卫兵 — summoned minion of 太阳肥猪独裁者 (HP = Boss/16 in gameplay).
// Biped pig guard: pink pig head (snout, tusks, floppy ears, red eyes),
// red uniform with gold epaulettes + sun-badge belly, trousers + boots,
// claw hands, short sun baton in the right hand. Faces +Z, height ≈ 2.35
// (game scales 1.45x like stages 1-5; head center local y≈2.05 so the
// shared minion head sphere at world y 3.05 lands on the head).
// NOTE: game.js owns root position/rotation and rotates group.rotation.x
// itself on death, so ALL walk/death motion lives on inner joints/body.
import * as THREE from 'three';
import { MAT } from '../materials.js?v=20261227-1509';
import { sphere, capsule, cyl, torus, lathe, ell, group, mesh, mergeByMaterial, muscle, fold, vein, stitches, rivets, tufts, bakeVertexAO, remergeJoints } from './helpers.js?v=20261227-1509';

export function buildMinion6() {
  const skin = new THREE.MeshStandardMaterial({ color: 0xd98d80, roughness: 0.58,
    envMapIntensity: 0.4 });
  const skinDark = new THREE.MeshStandardMaterial({ color: 0xb46a5e, roughness: 0.66,
    envMapIntensity: 0.32 });
  const bellySkin = new THREE.MeshStandardMaterial({ color: 0xeab09c, roughness: 0.52,
    envMapIntensity: 0.44 });
  const snoutMat = new THREE.MeshStandardMaterial({ color: 0xc46a62, roughness: 0.45,
    envMapIntensity: 0.5 });
  const uniform = new THREE.MeshStandardMaterial({ color: 0x9c1e16, roughness: 0.82,
    envMapIntensity: 0.24 });
  const uniformDark = new THREE.MeshStandardMaterial({ color: 0x74140f, roughness: 0.88,
    envMapIntensity: 0.18 });
  const trouserMat = new THREE.MeshStandardMaterial({ color: 0x3a2a30, roughness: 0.85,
    envMapIntensity: 0.2 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1e1618, roughness: 0.42,
    envMapIntensity: 0.55 });
  const sunGold = new THREE.MeshStandardMaterial({ color: 0xd89a2a, metalness: 0.85,
    roughness: 0.3, emissive: 0x7a4204, emissiveIntensity: 0.5, envMapIntensity: 0.9 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x330000,
    emissive: 0xff2010, emissiveIntensity: 2.3, roughness: 0.2 });
  const root = group(0, 0, 0);
  const body = group(0, 0, 0); root.add(body);
  const P = { root, body, eyeMat };
  const lump = (parent, x, y, z, r, sx = 1, sy = 0.85, sz = 1, mat = skinDark) =>
    parent.add(ell(sphere(r, mat, x, y, z, 15, 11), sx, sy, sz));
  const tooth = (parent, x, y, z, r, len, down = true, rz = 0) => {
    const m = mesh(new THREE.ConeGeometry(r, len, 9), MAT.bone, x, y, z);
    m.rotation.set(down ? Math.PI : 0, 0, rz); parent.add(m); return m;
  };

  // ---------- legs: trousers + boots, true stepping ----------
  for (const s of [-1, 1]) {
    const hip = group(0.24 * s, 0.98, 0); body.add(hip);
    const thigh = capsule(0.2, 0.3, trouserMat, 0.05 * s, -0.24, 0);
    thigh.rotation.z = 0.12 * s; hip.add(thigh);
    const knee = group(0.1 * s, -0.5, 0.02); knee.userData.noMerge = true; hip.add(knee);
    knee.add(capsule(0.15, 0.24, bootMat, 0, -0.2, 0));
    const bootTop = torus(0.16, 0.03, sunGold, 0, -0.05, 0);
    bootTop.rotation.x = Math.PI / 2; knee.add(bootTop);
    const ankle = group(0, -0.44, 0.02); ankle.userData.noMerge = true; knee.add(ankle);
    ankle.add(ell(sphere(0.17, bootMat, 0, -0.03, 0.08, 13, 10), 1.05, 0.45, 1.75));
    const toe = group(0, -0.05, 0.32); toe.userData.noMerge = true; ankle.add(toe);
    toe.add(ell(sphere(0.12, bootMat, 0, 0, 0.06, 11, 8), 1.15, 0.55, 1.2));
    P[s < 0 ? 'hipL' : 'hipR'] = hip;
    P[s < 0 ? 'kneeL' : 'kneeR'] = knee;
    P[s < 0 ? 'ankleL' : 'ankleR'] = ankle;
    P[s < 0 ? 'toeL' : 'toeR'] = toe;
  }

  // ---------- torso: red uniform, bare belly with sun badge ----------
  const torso = group(0, 0, 0); body.add(torso); P.torso = torso;
  const belly = lathe([[0.02, 0.82], [0.4, 0.9], [0.54, 1.14], [0.56, 1.42],
    [0.46, 1.68], [0.3, 1.84], [0.02, 1.9]], uniform, 0, 0, 0.01, 24);
  belly.userData.noMerge = true; torso.add(belly); P.belly = belly;
  torso.add(ell(sphere(0.46, bellySkin, 0, 1.28, 0.28, 18, 13), 0.82, 1.05, 0.7));
  for (const s of [-1, 1]) { // jacket flaps + gold buttons
    const flap = ell(sphere(0.36, uniform, 0.4 * s, 1.42, 0.22, 14, 10), 0.6, 1.3, 0.7);
    flap.rotation.z = -0.16 * s; torso.add(flap);
    for (let i = 0; i < 2; i++)
      torso.add(sphere(0.04, sunGold, 0.27 * s, 1.66 - i * 0.24, 0.46 - i * 0.03, 9, 7));
  }
  // sun badge on the belly (mini emblem, emissive core)
  const badge = group(0, 1.34, 0.56); torso.add(badge);
  const badgeDisc = cyl(0.17, 0.17, 0.07, sunGold, 0, 0, 0, 18);
  badgeDisc.rotation.x = Math.PI / 2; badge.add(badgeDisc);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const ray = mesh(new THREE.ConeGeometry(0.04, 0.14, 6), sunGold,
      Math.sin(a) * 0.22, Math.cos(a) * 0.22, 0);
    ray.rotation.z = -a; badge.add(ray);
  }
  const badgeCore = sphere(0.085, new THREE.MeshStandardMaterial({ color: 0xffc23a,
    emissive: 0xff7a08, emissiveIntensity: 1.4, roughness: 0.3 }), 0, 0, 0.06, 12, 9);
  badgeCore.castShadow = false; badge.add(badgeCore); P.badgeCore = badgeCore;
  const belt = torus(0.52, 0.06, bootMat, 0, 0.94, 0.02);
  belt.rotation.x = Math.PI / 2 - 0.05; torso.add(belt);
  torso.add(sphere(0.09, sunGold, 0, 0.93, 0.55, 11, 8)); // buckle stud
  // short cape flap
  const cape = ell(sphere(0.44, uniformDark, 0, 1.28, -0.42, 14, 10), 1.05, 1.5, 0.32);
  cape.rotation.x = 0.16; torso.add(cape);

  // ---------- arms: sleeves, epaulettes, claw hands, sun baton ----------
  for (const s of [-1, 1]) {
    const shoulder = group(0.54 * s, 1.74, 0); shoulder.userData.noMerge = true; torso.add(shoulder);
    lump(shoulder, 0.07 * s, 0.03, 0, 0.27, 1, 0.95, 1, uniform);
    const ep = ell(sphere(0.24, sunGold, 0.15 * s, 0.22, 0, 13, 9), 1.05, 0.32, 0.95);
    ep.rotation.z = -0.22 * s; shoulder.add(ep);
    for (let i = 0; i < 4; i++) {
      const fr = capsule(0.02, 0.16, sunGold, 0.32 * s, 0.08, -0.15 + i * 0.1);
      fr.castShadow = false; shoulder.add(fr);
    }
    const upper = capsule(0.17, 0.3, uniform, 0.08 * s, -0.24, 0);
    upper.rotation.z = 0.15 * s; shoulder.add(upper);
    const elbow = group(0.14 * s, -0.48, 0.01); elbow.userData.noMerge = true; shoulder.add(elbow);
    elbow.add(capsule(0.13, 0.28, uniform, 0.02 * s, -0.22, 0));
    const cuff = torus(0.14, 0.04, sunGold, 0.04 * s, -0.38, 0.01);
    cuff.rotation.x = Math.PI / 2 - 0.1; elbow.add(cuff);
    const hand = group(0.04 * s, -0.46, 0.03); hand.userData.noMerge = true; elbow.add(hand);
    hand.add(ell(sphere(0.16, skin, 0, -0.03, 0.02, 13, 10), 1, 1.05, 1.15));
    for (let i = 0; i < 3; i++) {
      const fx = (i - 1) * 0.09;
      hand.add(ell(sphere(0.055, skinDark, fx, -0.16, 0.07, 10, 7), 1, 1.2, 1.25));
      const clawM = mesh(new THREE.ConeGeometry(0.026, 0.2, 8), bootMat, fx, -0.3, 0.16);
      clawM.rotation.x = Math.PI * 0.8; hand.add(clawM);
    }
    P[s < 0 ? 'shoulderL' : 'shoulderR'] = shoulder;
    P[s < 0 ? 'elbowL' : 'elbowR'] = elbow;
    P[s < 0 ? 'handL' : 'handR'] = hand;
  }
  // sun baton in right hand
  const baton = group(0, -0.1, 0.08); baton.rotation.x = 0.55; P.handR.add(baton);
  baton.add(cyl(0.03, 0.04, 0.95, sunGold, 0, 0.32, 0, 10));
  const batonDisc = cyl(0.15, 0.15, 0.06, sunGold, 0, 0.92, 0, 16);
  batonDisc.rotation.x = Math.PI / 2; baton.add(batonDisc);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const ray = mesh(new THREE.ConeGeometry(0.035, 0.13, 6), sunGold,
      Math.sin(a) * 0.19, 0.92 + Math.cos(a) * 0.19, 0);
    ray.rotation.z = -a; baton.add(ray);
  }

  // ---------- head: pig head with guard cap ----------
  const neck = group(0, 1.86, 0.02); torso.add(neck);
  neck.add(capsule(0.2, 0.14, skinDark, 0, 0.04, 0));
  lump(neck, 0, -0.1, 0.16, 0.22, 1.15, 0.6, 0.8, skin); // double chin
  const head = group(0, 0.2, 0.04); head.userData.noMerge = true; neck.add(head); P.head = head;
  head.add(ell(sphere(0.38, skin, 0, 0.14, 0, 20, 15), 1.0, 0.94, 0.98));
  lump(head, -0.27, -0.04, 0.14, 0.16, 1, 1, 1, skin);
  lump(head, 0.27, -0.04, 0.14, 0.16, 1, 1, 1, skin);
  for (const s of [-1, 1]) {
    const ear = group(0.27 * s, 0.42, -0.02); ear.rotation.z = -0.55 * s; head.add(ear);
    const earM = mesh(new THREE.ConeGeometry(0.16, 0.42, 11), skin, 0, 0.16, 0);
    earM.scale.set(1, 1, 0.45); ear.add(earM);
    const inner = mesh(new THREE.ConeGeometry(0.1, 0.3, 9), snoutMat, 0, 0.13, 0.05);
    inner.scale.set(1, 1, 0.4); ear.add(inner);
    const brow = ell(sphere(0.11, skinDark, 0.18 * s, 0.3, 0.27, 11, 8), 1.15, 0.55, 0.7);
    brow.rotation.z = -0.4 * s; head.add(brow);
    head.add(sphere(0.08, MAT.socketDark, 0.18 * s, 0.23, 0.29, 12, 9));
    const eye = sphere(0.066, eyeMat, 0.18 * s, 0.23, 0.34, 12, 9);
    eye.castShadow = false; head.add(eye);
  }
  head.add(ell(sphere(0.22, skin, 0, 0.0, 0.3, 15, 11), 0.95, 0.78, 1.05));
  const snout = cyl(0.16, 0.18, 0.16, snoutMat, 0, 0.03, 0.5, 18);
  snout.rotation.x = Math.PI / 2 - 0.12; snout.scale.set(1.15, 1, 1); head.add(snout);
  for (const s of [-1, 1]) {
    head.add(ell(sphere(0.045, MAT.socketDark, 0.075 * s, 0.04, 0.58, 10, 7), 0.75, 1.15, 0.5));
    const tusk = mesh(new THREE.ConeGeometry(0.04, 0.4, 9), MAT.bone, 0.23 * s, -0.06, 0.42);
    tusk.rotation.set(-0.35, 0, -0.3 * s); head.add(tusk);
  }
  const jaw = group(0, -0.1, 0.1); jaw.userData.noMerge = true; head.add(jaw); P.jaw = jaw;
  jaw.add(ell(sphere(0.25, skinDark, 0, -0.08, 0.16, 15, 11), 1.0, 0.52, 1.25));
  lump(jaw, 0, -0.2, 0.18, 0.19, 1.2, 0.55, 0.95, skin);
  jaw.add(ell(sphere(0.17, MAT.mouthDark, 0, -0.01, 0.26, 13, 9), 0.95, 0.4, 1.2));
  const tongue = ell(sphere(0.11, MAT.tongue, 0, -0.03, 0.34, 12, 9), 0.85, 0.3, 1.6);
  tongue.userData.noMerge = true; jaw.add(tongue); P.tongue = tongue;
  for (let i = 0; i < 4; i++) {
    const fx = (i - 1.5) * 0.07;
    tooth(head, fx, -0.12, 0.46, 0.02, 0.12, true, 0);
    tooth(jaw, fx * 0.9, 0.0, 0.4, 0.018, 0.08, false, 0);
  }
  // guard cap with sun badge, tilted
  const cap = group(0.03, 0.44, -0.02); cap.rotation.z = 0.12; head.add(cap);
  const capTop = cyl(0.3, 0.34, 0.2, uniform, 0, 0.06, 0, 18);
  capTop.scale.set(1, 1, 0.94); cap.add(capTop);
  const capBand = cyl(0.345, 0.345, 0.07, sunGold, 0, -0.04, 0, 18);
  capBand.scale.set(1, 1, 0.94); cap.add(capBand);
  const brim = ell(sphere(0.24, bootMat, 0, -0.06, 0.34, 14, 10), 1.1, 0.18, 0.85);
  cap.add(brim);
  cap.add(sphere(0.06, sunGold, 0, 0.08, 0.33, 11, 8));


  // ---- phase 3 detail: uniform seams + belly folds ----
  for (const s of [-1, 1]) {
    fold(P.head, 0.20 * s, 0.34, 0.32, 0.12, 0.028, skinDark, { rz: s > 0 ? 2.6 : 0.55, arc: 2.1 });
    fold(P.head, 0.14 * s, 0.16, 0.50, 0.11, 0.026, snoutMat, { rz: s > 0 ? 2.5 : 0.65, arc: 2.0 });
    fold(P.torso, 0.36 * s, 1.28, 0.52, 0.24, 0.04, bellySkin, { rz: s > 0 ? 2.3 : 0.85, arc: 2.2 });
    stitches(P.torso, 0.44 * s, 1.52, 0.48, 5, 0.12, sunGold, { rz: Math.PI / 2, len: 0.07 });
  }
  fold(P.head, 0, 0.42, 0.30, 0.22, 0.03, skinDark, { rz: 2.85, arc: 2.4 });
  rivets(P.torso, sunGold, { x: 0, y: 1.02, z: 0.60, n: 7, r: 0.03, dx: 0.13 });
  remergeJoints(P);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  mergeByMaterial(P.toeL); mergeByMaterial(P.toeR);
  mergeByMaterial(P.ankleL); mergeByMaterial(P.ankleR);
  mergeByMaterial(P.kneeL); mergeByMaterial(P.kneeR);
  mergeByMaterial(P.hipL); mergeByMaterial(P.hipR);
  mergeByMaterial(P.handL); mergeByMaterial(P.handR);
  mergeByMaterial(P.elbowL); mergeByMaterial(P.elbowR);
  mergeByMaterial(P.shoulderL); mergeByMaterial(P.shoulderR);
  mergeByMaterial(jaw);
  mergeByMaterial(torso); mergeByMaterial(head); mergeByMaterial(neck);

  let lastT = null, phase = 0, deadAmt = 0, attackAmt = 0;
  const clamp01 = v => Math.max(0, Math.min(1, v));
  function update(t, state = {}) {
    const tt = Number.isFinite(t) ? t : (lastT ?? 0); t = tt;
    const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, tt - lastT));
    lastT = tt;
    const speed = Number.isFinite(state.speed) ? Math.min(12, Math.max(0, state.speed)) : 0; // 毒 speed 此前 NaN 永久毒化步态相位
    const run = clamp01(speed / 3);
    const attacking = state.attacking === true;
    phase += dt * speed * 2.6; // stride matched to speed, no sliding
    deadAmt = clamp01(deadAmt + (state.dead ? dt * 2.0 : -dt * 4));
    attackAmt = clamp01(attackAmt + (attacking ? dt * 7 : -dt * 7));
    const d = deadAmt, alive = 1 - d, atk = attackAmt * alive;
    const sw = Math.sin(phase), sw2 = Math.sin(phase + Math.PI);
    const br = Math.sin(t * 3.0);
    body.position.y = Math.abs(Math.cos(phase)) * 0.07 * run * alive - d * 0.15;
    body.rotation.x = (0.08 * run + atk * 0.22) * alive + d * 1.1;
    body.rotation.z = sw * 0.09 * run * alive + d * 0.3; // waddle
    P.belly.scale.set(1 + br * 0.02 * alive, 1 + br * 0.012 * alive, 1 + br * 0.022 * alive);
    // legs: true stepping with knee lift + ankle/toe roll
    P.hipL.rotation.x = sw * 0.62 * run * alive + d * -0.4;
    P.hipR.rotation.x = sw2 * 0.62 * run * alive + d * -0.3;
    P.hipL.rotation.z = 0.08 + d * 0.4; P.hipR.rotation.z = -0.08 - d * 0.4;
    P.kneeL.rotation.x = (Math.max(0, -sw) * 0.85 * run + 0.06) * alive + d * 0.7;
    P.kneeR.rotation.x = (Math.max(0, -sw2) * 0.85 * run + 0.06) * alive + d * 0.85;
    for (const [ankle, toe, sww] of [[P.ankleL, P.toeL, sw], [P.ankleR, P.toeR, sw2]]) {
      ankle.rotation.x = (0.3 * sww - 0.03) * run * alive - d * 0.3;
      toe.rotation.x = -0.4 * Math.max(sww, 0) * run * alive + d * 0.3;
    }
    // arms counter-swing; right arm chops the baton when attacking
    const a = t * 10;
    P.shoulderL.rotation.x = (sw2 * 0.5 * run - atk * 0.7) * alive + d * 0.8;
    P.shoulderR.rotation.x = (sw * 0.5 * run * (1 - atk)
      + (-1.9 + Math.max(0, Math.sin(a)) * 1.6) * atk) * alive + d * 0.8;
    P.shoulderL.rotation.z = 0.34 + atk * 0.2 + d * 0.7;
    P.shoulderR.rotation.z = -0.34 - atk * 0.15 - d * 0.7;
    P.elbowL.rotation.x = (-0.4 - Math.max(0, sw) * 0.3 * run) * alive + d * 0.5;
    P.elbowR.rotation.x = ((-0.45 - Math.max(0, -Math.sin(a)) * 0.7) * atk
      - 0.45 * (1 - atk)) * alive + d * 0.5;
    P.head.rotation.y = Math.sin(t * 1.3) * 0.13 * (1 - run) * alive;
    P.head.rotation.x = (0.05 * run - atk * 0.14) * alive - d * 0.25;
    P.jaw.rotation.x = 0.05 + Math.max(0, Math.sin(t * 2.6)) * 0.09 * alive
      + atk * (0.35 + Math.abs(Math.sin(a * 0.5)) * 0.45) + d * 0.55;
    P.tongue.scale.set(0.85, 0.3, 1.6 + atk * 0.7);
    eyeMat.emissiveIntensity = (2.1 + Math.sin(t * 5.5) * 0.5 + atk * 1.2) * alive + 0.05;
    P.badgeCore.material.emissiveIntensity = (1.2 + Math.sin(t * 4) * 0.4 + atk * 0.8) * alive + 0.04;
  }
  bakeVertexAO(root, { strength: 0.30, dirt: 0.45, seed: 17 }); // phase 3 AO/grime
  update(0, {});
  return { group: root, parts: P, update, height: 2.35 };
}
