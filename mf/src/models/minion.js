// 小风干肥肉怪 — summoned minion of 腊味将军 (HP = Boss/16 in gameplay).
// Small monster version of the boss: lathe belly, capsule limbs, ellipsoid
// head, tusks, glowing red eyes, little officer cap, clawed hands/feet.
// Faces +Z, feet at y=0, total height ≈ 2.6.
// Joint groups (hip/knee, shoulder/elbow/hand, neck/head/jaw) are merged
// per-joint by material, so the whole minion is ~30 draw calls and every
// joint stays animatable. Returns { group, parts, update, height }.
// update(t, state): t = seconds (monotonic), state optional
//   { speed, attacking, dead } — speed = move speed (m/s, 0 = idle;
//   walk amplitude/frequency scale with it), attacking = melee swipe +
//   jaw chomp, dead = fall over backwards and eyes go dark.
import * as THREE from 'three';
import { MAT } from '../materials.js?v=20270101-1209';
import { sphere, capsule, cyl, torus, rbox, lathe, ell, group, mergeByMaterial, grimify, scarSlash, muscle, fold, vein, stitches, rivets, tufts, bakeVertexAO, remergeJoints } from './helpers.js?v=20270101-1209';

export function buildMinion() {
  const meat = MAT.meatSmall, cloth = MAT.cloth, clothD = MAT.clothDark;
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xff2a18, emissive: 0xd91404, emissiveIntensity: 2.2, roughness: 0.2 });
  const fangMat = new THREE.MeshStandardMaterial({
    color: 0xe8dcc0, roughness: 0.35, envMapIntensity: 0.7 });
  const clawMat = new THREE.MeshStandardMaterial({
    color: 0xcfc4a8, roughness: 0.3, envMapIntensity: 0.8 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x4a140e, roughness: 0.6 });

  const root = group(0, 0, 0);
  const P = {};

  const claw = (parent, x, y, z, len, tiltX, rollZ) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.035, len, 12), clawMat);
    c.position.set(x, y, z); c.rotation.set(tiltX, 0, rollZ);
    c.castShadow = true; parent.add(c);
  };

  // ---------- legs: hip -> knee -> clawed foot ----------
  for (const s of [-1, 1]) {
    const hip = group(0.30 * s, 0.82, 0); root.add(hip);
    const thigh = capsule(0.20, 0.30, clothD, 0.03 * s, -0.24, 0);
    thigh.rotation.z = 0.08 * s; hip.add(thigh);
    const knee = group(0.05 * s, -0.46, 0.01); hip.add(knee);
    knee.add(capsule(0.155, 0.18, meat, 0.01 * s, -0.13, 0));            // bare shin
    const foot = group(0.02 * s, -0.26, 0.03); knee.add(foot);
    foot.add(ell(sphere(0.17, meat, 0, -0.005, 0.07), 0.95, 0.55, 1.5));
    for (let i = -1; i <= 1; i++)                                        // toe claws
      claw(foot, i * 0.095, 0.0, 0.32, 0.17, Math.PI / 2 + 0.25, -i * 0.18);
    mergeByMaterial(foot); foot.userData.noMerge = true;
    mergeByMaterial(knee); knee.userData.noMerge = true;
    mergeByMaterial(hip);
    foot.userData.noMerge = knee.userData.noMerge = false;
    P[s < 0 ? 'hipL' : 'hipR'] = hip;
    P[s < 0 ? 'kneeL' : 'kneeR'] = knee;
    P[s < 0 ? 'footL' : 'footR'] = foot;
  }

  // ---------- torso: big cured-meat belly in a torn jacket ----------
  const torso = group(0, 0, 0); root.add(torso); P.torso = torso;
  const belly = lathe([
    [0.02, 0.58], [0.40, 0.64], [0.62, 0.86], [0.71, 1.18],
    [0.68, 1.48], [0.52, 1.70], [0.30, 1.82], [0.02, 1.86],
  ], meat, 0, 0, 0.05);
  belly.scale.set(1.05, 1, 0.92); torso.add(belly); P.belly = belly;
  belly.userData.noMerge = true;                                         // breathes via scale
  for (const s of [-1, 1]) {                                             // jacket panels
    const panel = ell(sphere(0.58, cloth, 0.56 * s, 1.38, -0.10), 0.55, 1.0, 0.85);
    panel.rotation.z = -0.14 * s; torso.add(panel);
    torso.add(sphere(0.038, MAT.gold, 0.52 * s, 1.58, 0.38, 12, 10));   // button
    const ep = ell(sphere(0.20, MAT.gold, 0.66 * s, 1.80, 0), 1.2, 0.35, 1.0);
    ep.rotation.z = -0.3 * s; torso.add(ep);                             // epaulette
  }
  const belt = torus(0.68, 0.07, MAT.leather, 0, 1.02, 0.05);
  belt.rotation.x = Math.PI / 2; belt.scale.set(1.05, 0.92, 1); torso.add(belt);
  torso.add(rbox(0.22, 0.17, 0.07, 0.03, MAT.gold, 0, 1.02, 0.68));      // buckle
  torso.add(ell(sphere(0.09, meat, 0, 1.30, 0.66), 1, 1, 0.55));         // belly button nub
  mergeByMaterial(torso);                                                // before arms/head attach

  // ---------- arms: shoulder -> elbow -> clawed hand ----------
  for (const s of [-1, 1]) {
    const sh = group(0.74 * s, 1.72, 0.03); torso.add(sh);
    const upper = capsule(0.185, 0.34, cloth, 0.13 * s, -0.24, 0);
    upper.rotation.z = 0.32 * s; sh.add(upper);
    const el = group(0.27 * s, -0.50, 0.02); sh.add(el);
    const fore = capsule(0.15, 0.30, meat, 0.06 * s, -0.22, 0.03);
    fore.rotation.z = 0.16 * s; el.add(fore);
    const cuff = torus(0.155, 0.04, MAT.gold, 0.10 * s, -0.42, 0.05);
    cuff.rotation.x = Math.PI / 2; el.add(cuff);
    const hand = group(0.12 * s, -0.52, 0.07); el.add(hand);
    hand.add(ell(sphere(0.145, meat, 0, -0.04, 0), 0.95, 1.1, 0.95));
    for (let i = 0; i < 4; i++)                                          // finger claws
      claw(hand, -0.085 + i * 0.057, -0.20, 0.06, 0.19, Math.PI + 0.55, (i - 1.5) * 0.16);
    claw(hand, -0.14 * s, -0.10, 0.05, 0.15, Math.PI + 0.4, 0.7 * s);    // thumb claw
    mergeByMaterial(hand); hand.userData.noMerge = true;
    mergeByMaterial(el); el.userData.noMerge = true;
    mergeByMaterial(sh);
    hand.userData.noMerge = el.userData.noMerge = false;
    P[s < 0 ? 'shoulderL' : 'shoulderR'] = sh;
    P[s < 0 ? 'elbowL' : 'elbowR'] = el;
    P[s < 0 ? 'handL' : 'handR'] = hand;
  }

  // ---------- head: red eyes, tusks, little officer cap ----------
  const neck = group(0, 1.80, 0.04); torso.add(neck); P.neck = neck;
  neck.add(capsule(0.20, 0.14, meat, 0, 0.02, 0));
  mergeByMaterial(neck);                                                 // before head attaches
  const head = group(0, 0.26, 0.02); neck.add(head); P.head = head;
  head.add(ell(sphere(0.35, meat, 0, 0.04, 0), 0.98, 1.02, 0.96));       // skull
  for (const s of [-1, 1]) {
    head.add(ell(sphere(0.17, meat, 0.23 * s, -0.10, 0.22), 1, 0.9, 0.9)); // cheeks
    const ear = ell(sphere(0.11, meat, 0.36 * s, 0.06, -0.02), 0.4, 0.9, 0.65);
    ear.rotation.z = -0.5 * s; head.add(ear);                            // pointed ears
    const eye = sphere(0.052, eyeMat, 0.135 * s, 0.10, 0.305, 16, 12);
    eye.castShadow = false; head.add(eye);                               // glowing red eye
    const brow = capsule(0.032, 0.11, MAT.hair, 0.14 * s, 0.20, 0.30);
    brow.rotation.set(0.3, 0, Math.PI / 2 + 0.55 * s); head.add(brow);   // angry brow
    const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.040, 0.20, 12), fangMat);
    tusk.position.set(0.16 * s, -0.16, 0.30);
    tusk.rotation.set(-0.18, 0, -0.22 * s);                             // up-curved tusk
    tusk.castShadow = true; head.add(tusk);
  }
  head.add(ell(sphere(0.10, meat, 0, -0.02, 0.34), 0.9, 1.1, 0.9));      // nose
  head.add(ell(sphere(0.16, mouthMat, 0, -0.20, 0.27), 1.15, 0.55, 0.7)); // mouth cavity
  for (let i = 0; i < 3; i++) {                                          // upper fangs
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.11, 10), fangMat);
    f.position.set(-0.07 + i * 0.07, -0.22, 0.33);
    f.rotation.x = Math.PI - 0.15; f.castShadow = true; head.add(f);
  }
  // little officer cap, tilted
  const cap = group(0, 0.34, 0.0); cap.rotation.set(-0.10, 0, 0.10); head.add(cap);
  cap.add(lathe([[0.02, 0.20], [0.24, 0.18], [0.35, 0.09], [0.37, 0.0], [0.36, -0.06]],
    cloth, 0, 0, 0, 28));
  cap.add(cyl(0.365, 0.375, 0.09, MAT.leather, 0, -0.08, 0, 28));
  cap.add(ell(cyl(0.29, 0.32, 0.035, MAT.leather, 0, -0.12, 0.29, 24), 1.05, 1, 0.95));
  const badge = cyl(0.07, 0.07, 0.03, MAT.gold, 0, 0.06, 0.36, 18);
  badge.rotation.x = Math.PI / 2 - 0.15; cap.add(badge);
  cap.add(sphere(0.032, eyeMat, 0, 0.06, 0.385, 12, 10));
  mergeByMaterial(head);                                                 // before jaw attaches

  // jaw with lower teeth, chomps when attacking
  const jaw = group(0, -0.22, 0.10); head.add(jaw); P.jaw = jaw;
  jaw.add(ell(sphere(0.22, meat, 0, -0.07, 0.10), 1.05, 0.62, 0.95));
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.09, 10), fangMat);
    f.position.set(-0.09 + i * 0.06, 0.02, 0.26);
    f.rotation.x = 0.15; f.castShadow = true; jaw.add(f);
  }
  mergeByMaterial(jaw);


  // ---- phase 3 detail: meat folds, veins, sewn jacket ----
  for (const s of [-1, 1]) {
    const up = muscle(0.15, 0.3, cloth, 0.10 * s, 0, 0.06); up.rotation.z = 0.3 * s;
    (s < 0 ? P.shoulderL : P.shoulderR).add(up); up.position.set(0.13 * s, -0.24, 0.06);
    fold(P.head, 0.20 * s, -0.14, 0.30, 0.13, 0.03, meat, { rz: s > 0 ? 2.5 : 0.6, arc: 2.0 });
    vein(P.torso, [[0.34 * s, 1.58, 0.52], [0.46 * s, 1.30, 0.58], [0.36 * s, 1.05, 0.56]], 0.014, MAT.bloodStain);
    stitches(P.torso, 0.56 * s, 1.38, 0.42, 5, 0.11, MAT.leather, { rz: Math.PI / 2, len: 0.07 });
  }
  fold(P.head, 0, 0.26, 0.30, 0.22, 0.032, meat, { rz: 2.85, arc: 2.4 });
  fold(P.torso, 0, 1.06, 0.62, 0.44, 0.05, meat, { rz: 2.8, arc: 2.5 }); // belly roll over belt
  remergeJoints(P);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  P.eyeMat = eyeMat;

  // ---------- animation ----------
  let lastT = null, phase = 0, deadAmt = 0;
  const clamp01 = v => Math.max(0, Math.min(1, v));
  function update(t, state = {}) {
    const tt = Number.isFinite(t) ? t : (lastT ?? 0); t = tt;
    const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, tt - lastT));
    lastT = tt;
    const speed = Number.isFinite(state.speed) ? Math.min(12, Math.max(0, state.speed)) : 0; // 毒 speed 此前 NaN 永久毒化步态相位
    const walk = clamp01(speed / 3);                                     // 0 idle .. 1 full stride
    phase += dt * (2.4 + speed * 1.9);                                   // stride frequency
    deadAmt = clamp01(deadAmt + (state.dead ? dt * 2.2 : -dt * 4));
    const d = deadAmt, alive = 1 - d;

    const sw = Math.sin(phase), sw2 = Math.sin(phase + Math.PI);
    const amp = 0.62 * walk * alive;
    P.hipL.rotation.x = sw * amp;  P.hipR.rotation.x = sw2 * amp;
    P.kneeL.rotation.x = Math.max(0, -sw) * 0.85 * walk * alive + 0.06;
    P.kneeR.rotation.x = Math.max(0, -sw2) * 0.85 * walk * alive + 0.06;
    P.footL.rotation.x = -sw * 0.3 * walk * alive;
    P.footR.rotation.x = -sw2 * 0.3 * walk * alive;

    const breathe = Math.sin(t * 2.1);
    P.belly.scale.set(1.05 + breathe * 0.014, 1 + breathe * 0.008, 0.92 + breathe * 0.016);
    P.torso.position.y = Math.abs(Math.cos(phase)) * 0.07 * walk * alive + breathe * 0.012 * alive;
    P.torso.rotation.z = sw * 0.055 * walk * alive;
    P.torso.rotation.x = (0.10 * walk + (state.attacking ? 0.16 : 0)) * alive;
    P.head.rotation.y = Math.sin(t * 0.9) * 0.14 * (1 - walk) * alive;
    P.head.rotation.x = sw * 0.05 * walk * alive - (state.attacking ? 0.12 : 0) * alive;

    if (state.attacking && alive > 0) {
      // alternating overhead claw swipes + jaw chomp
      const a = t * 7.5, sL = Math.sin(a), sR = Math.sin(a + Math.PI);
      P.shoulderL.rotation.x = -1.9 + Math.max(0, sL) * 1.5;
      P.shoulderR.rotation.x = -1.9 + Math.max(0, sR) * 1.5;
      P.shoulderL.rotation.z = 0.55; P.shoulderR.rotation.z = -0.55;
      P.elbowL.rotation.x = -0.5 - Math.max(0, -sL) * 0.7;
      P.elbowR.rotation.x = -0.5 - Math.max(0, -sR) * 0.7;
      P.jaw.rotation.x = 0.25 + Math.abs(Math.sin(a * 0.5)) * 0.45;
    } else {
      // arms swing opposite the legs, slight outward monster hunch
      P.shoulderL.rotation.x = sw2 * amp * 0.9 - 0.12 * walk;
      P.shoulderR.rotation.x = sw * amp * 0.9 - 0.12 * walk;
      P.shoulderL.rotation.z = 0.30 + breathe * 0.02;
      P.shoulderR.rotation.z = -0.30 - breathe * 0.02;
      P.elbowL.rotation.x = -0.35 - Math.max(0, sw) * 0.4 * walk;
      P.elbowR.rotation.x = -0.35 - Math.max(0, sw2) * 0.4 * walk;
      P.jaw.rotation.x = 0.06 + Math.max(0, Math.sin(t * 1.3)) * 0.08 * alive;
    }

    // death: topple backwards, limbs slacken, eyes go out
    root.rotation.x = -d * Math.PI / 2 * 0.94;
    root.position.y = d * 0.55;
    if (d > 0) {
      P.shoulderL.rotation.x *= alive; P.shoulderR.rotation.x *= alive;
      P.shoulderL.rotation.z = 0.30 + d * 0.9;
      P.shoulderR.rotation.z = -0.30 - d * 0.9;
      P.jaw.rotation.x = 0.06 + d * 0.5;
    }
    eyeMat.emissiveIntensity = (1.9 + Math.sin(t * 5) * 0.5) * alive + 0.05;
  }
  update(0, {});
  bakeVertexAO(root, { strength: 0.34, dirt: 0.5, seed: 9 }); // phase 3 AO/grime (before grimify clones)
  grimify(root, { dark: 0.6, desat: 0.45, noise: 1.2, seed: 13 });
  return { group: root, parts: P, update, height: 2.6 };
}
