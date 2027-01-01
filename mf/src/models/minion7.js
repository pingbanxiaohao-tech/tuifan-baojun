// 冰封帝国卫兵 — summoned minion of 钢铁沙皇 (HP = Boss/16 in gameplay).
// Human imperial guard: black-steel cuirass, deep-red cape, tiger-stripe
// pauldrons, small double-headed-eagle chest badge with a red core, fur
// collar/cuffs, peaked steel cap with eagle badge, short grey beard, red
// eyes, halberd with a red pennant in the right hand, small shield on the
// left forearm. Faces +Z, height ≈ 2.45 (game scales 1.45x like stages 1-6;
// head centre local y≈2.05 so the shared minion head sphere at world y 3.05
// lands on the head).
// NOTE: game.js owns root position/rotation and rotates group.rotation.x
// itself on death, so ALL walk/death motion lives on inner joints/body.
import * as THREE from 'three';
import { MAT } from '../materials.js?v=20270101-1209';
import { sphere, capsule, cyl, torus, rbox, lathe, ell, group, mesh, mergeByMaterial, grimify, muscle, fold, vein, stitches, rivets, tufts, bakeVertexAO, remergeJoints } from './helpers.js?v=20270101-1209';

export function buildMinion7() {
  const steel = new THREE.MeshStandardMaterial({ color: 0x33373f, metalness: 0.82,
    roughness: 0.48, envMapIntensity: 0.8 });
  const steelDark = new THREE.MeshStandardMaterial({ color: 0x23262c, metalness: 0.78,
    roughness: 0.58, envMapIntensity: 0.55 });
  const steelEdge = new THREE.MeshStandardMaterial({ color: 0x8e99a8, metalness: 0.95,
    roughness: 0.3, envMapIntensity: 1.1 });
  const tiger = new THREE.MeshStandardMaterial({ color: 0x7e4a1e, roughness: 0.92,
    envMapIntensity: 0.18 });
  const capeMat = new THREE.MeshStandardMaterial({ color: 0x5c1210, roughness: 0.94,
    side: THREE.DoubleSide, envMapIntensity: 0.14 });
  const fur = new THREE.MeshStandardMaterial({ color: 0x49433c, roughness: 1,
    envMapIntensity: 0.1 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xb99a86, roughness: 0.64,
    envMapIntensity: 0.34 });
  const skinDark = new THREE.MeshStandardMaterial({ color: 0x9c7f6a, roughness: 0.72,
    envMapIntensity: 0.28 });
  const beardMat = new THREE.MeshStandardMaterial({ color: 0x4c4741, roughness: 0.98,
    envMapIntensity: 0.1 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xb98a34, metalness: 0.9,
    roughness: 0.38, emissive: 0x4a2c04, emissiveIntensity: 0.3, envMapIntensity: 0.9 });
  // emissiveIntensity > 1.2 keeps these out of grimify's material cloning
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x330000,
    emissive: 0xff1a08, emissiveIntensity: 2.4, roughness: 0.2 });
  const badgeMat = new THREE.MeshStandardMaterial({ color: 0xff3a1e,
    emissive: 0xff1806, emissiveIntensity: 1.6, roughness: 0.35 });
  const root = group(0, 0, 0);
  const body = group(0, 0, 0); root.add(body);
  const P = { root, body, eyeMat };
  const lump = (parent, x, y, z, r, sx = 1, sy = 0.85, sz = 1, mat = steelDark) =>
    parent.add(ell(sphere(r, mat, x, y, z, 15, 11), sx, sy, sz));
  const spike = (parent, x, y, z, r, len, mat = steelEdge, rx = 0, rz = 0) => {
    const m = mesh(new THREE.ConeGeometry(r, len, 9), mat, x, y, z);
    m.rotation.set(rx, 0, rz); parent.add(m); return m;
  };
  // small double-headed eagle relief facing +Z (same motif as the Boss)
  const eagle = (parent, x, y, z, s, mat = gold, coreMat = null) => {
    const g = group(x, y, z); g.scale.setScalar(s); parent.add(g);
    g.add(ell(sphere(0.34, mat, 0, 0, 0, 15, 11), 0.8, 1.18, 0.44));
    for (const sd of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const w = ell(sphere(0.36, mat, sd * (0.42 + i * 0.17), 0.3 - i * 0.16, -0.02, 13, 9),
          1.45, 0.38, 0.26);
        w.rotation.z = sd * (0.6 - i * 0.34); g.add(w);
      }
      const neckE = capsule(0.1, 0.24, mat, sd * 0.24, 0.42, 0.05);
      neckE.rotation.z = -sd * 0.55; g.add(neckE);
      g.add(ell(sphere(0.165, mat, sd * 0.36, 0.6, 0.07, 12, 9), 1.05, 0.92, 0.9));
      const beak = mesh(new THREE.ConeGeometry(0.075, 0.3, 8), mat, sd * 0.54, 0.54, 0.08);
      beak.rotation.z = -sd * 1.95; g.add(beak);
      spike(g, sd * 0.36, 0.84, 0.05, 0.04, 0.18, mat);
      const legE = capsule(0.07, 0.18, mat, sd * 0.24, -0.46, 0.04);
      legE.rotation.z = sd * 0.35; g.add(legE);
    }
    for (let i = -2; i <= 2; i++) {
      const f = ell(sphere(0.26, mat, i * 0.13, -0.56, -0.04, 11, 8), 0.42, 1.25, 0.24);
      f.rotation.z = i * 0.24; g.add(f);
    }
    if (coreMat) {
      const core = sphere(0.2, coreMat, 0, 0.04, 0.22, 16, 12);
      core.castShadow = false; g.add(core); g.userData.core = core;
    }
    return g;
  };

  // ---------- legs: plate cuisses/greaves, pointed sabatons ----------
  for (const s of [-1, 1]) {
    const hip = group(0.24 * s, 0.98, 0); body.add(hip);
    const thigh = capsule(0.18, 0.28, steelDark, 0.03 * s, -0.22, 0);
    thigh.rotation.z = 0.1 * s; hip.add(thigh);
    lump(hip, 0.03 * s, -0.2, 0.08, 0.2, 0.95, 1.3, 0.85, steel);
    const knee = group(0.06 * s, -0.46, 0.02); knee.userData.noMerge = true; hip.add(knee);
    lump(knee, 0, -0.01, 0.06, 0.16, 1, 0.92, 0.85, steel);                // poleyn
    spike(knee, 0, -0.02, 0.24, 0.05, 0.2, steelEdge, Math.PI / 2 - 0.25);
    const furTrim = torus(0.16, 0.045, fur, 0, -0.11, 0);
    furTrim.rotation.x = Math.PI / 2; knee.add(furTrim);
    knee.add(capsule(0.14, 0.26, steelDark, 0, -0.24, -0.01));              // greave
    lump(knee, 0, -0.23, 0.08, 0.145, 0.88, 1.45, 0.7, steel);
    const ankle = group(0, -0.46, 0.01); ankle.userData.noMerge = true; knee.add(ankle);
    ankle.add(ell(sphere(0.16, steel, 0, -0.03, 0.09, 14, 10), 0.95, 0.42, 1.7));
    ankle.add(ell(sphere(0.14, steelDark, 0, -0.07, -0.05, 11, 8), 0.95, 0.5, 0.9));
    const toe = group(0, -0.04, 0.3); toe.userData.noMerge = true; ankle.add(toe);
    const toeSpike = spike(toe, 0, -0.01, 0.11, 0.07, 0.28, steel, Math.PI / 2 - 0.12);
    toeSpike.scale.set(1.15, 1, 0.55);
    P[s < 0 ? 'hipL' : 'hipR'] = hip;
    P[s < 0 ? 'kneeL' : 'kneeR'] = knee;
    P[s < 0 ? 'ankleL' : 'ankleR'] = ankle;
    P[s < 0 ? 'toeL' : 'toeR'] = toe;
  }

  // ---------- torso: black cuirass, eagle badge, sash, cape ----------
  const torso = group(0, 0, 0); body.add(torso); P.torso = torso;
  lump(torso, 0, 1.04, 0, 0.4, 1.06, 0.74, 0.84, steelDark);               // pelvis
  const cuirass = lathe([[0.02, 1.08], [0.38, 1.14], [0.47, 1.3], [0.52, 1.52],
    [0.48, 1.7], [0.32, 1.84], [0.12, 1.9], [0.02, 1.92]], steel, 0, 0, 0, 24);
  cuirass.scale.set(1.08, 1, 0.8); cuirass.userData.noMerge = true;
  torso.add(cuirass); P.cuirass = cuirass;
  for (const s of [-1, 1]) {
    lump(torso, 0.23 * s, 1.62, 0.3, 0.24, 1.05, 0.95, 0.72, steel);       // pectorals
    const tasset = ell(sphere(0.23, steel, 0.28 * s, 0.9, 0.18, 13, 9), 0.95, 1.25, 0.55);
    tasset.rotation.set(0.16, 0.25 * s, -0.14 * s); torso.add(tasset);
    spike(torso, 0.5 * s, 1.8, -0.16, 0.04, 0.24, steelEdge, -0.5, -0.35 * s); // frost shards
  }
  for (let i = 0; i < 2; i++) {                                             // abdominal lames
    const lame = capsule(0.032, 0.5 - i * 0.06, steelEdge, 0, 1.36 - i * 0.15, 0.4 - i * 0.03);
    lame.rotation.z = Math.PI / 2; lame.scale.set(1, 1, 0.55); torso.add(lame);
  }
  const belt = torus(0.42, 0.055, beardMat, 0, 1.14, 0);
  belt.rotation.x = Math.PI / 2 - 0.04; belt.scale.set(1.08, 0.84, 1); torso.add(belt);
  eagle(torso, 0, 1.13, 0.38, 0.18, gold);                                  // belt buckle
  for (let i = 0; i < 2; i++) {
    const fauld = torus(0.43 + i * 0.04, 0.045, i ? steelDark : steel, 0, 1.02 - i * 0.1, 0);
    fauld.rotation.x = Math.PI / 2; fauld.scale.set(1.08, 0.84, 1); torso.add(fauld);
  }
  const sash = rbox(0.9, 0.18, 0.06, 0.03, capeMat, 0, 1.34, 0.39);          // deep-red sash
  sash.rotation.set(-0.1, 0, 0.58); torso.add(sash);
  const chain = torus(0.33, 0.022, gold, 0, 1.78, 0.2, Math.PI);
  chain.rotation.set(0.7, 0, Math.PI); chain.scale.set(1.25, 0.7, 1); torso.add(chain);
  for (const s of [-1, 1]) torso.add(sphere(0.06, gold, 0.4 * s, 1.82, 0.27, 10, 8));
  const gorget = torus(0.25, 0.07, steel, 0, 1.88, 0.01);
  gorget.rotation.x = Math.PI / 2 - 0.12; gorget.scale.set(1.05, 0.9, 1); torso.add(gorget);
  for (let i = 0; i < 10; i++) {                                            // fur collar
    const a = i / 10 * Math.PI * 2;
    lump(torso, Math.sin(a) * 0.32, 1.92, Math.cos(a) * 0.27, 0.105, 1.15, 0.8, 1.15,
      i % 2 ? fur : beardMat);
  }
  // chest eagle badge with red core (mini version of the Boss weak point)
  const badge = eagle(torso, 0, 1.58, 0.4, 0.46, gold, badgeMat);
  badge.rotation.x = -0.06;
  P.badgeCore = badge.userData.core;
  // short deep-red cape
  const cape = group(0, 1.86, -0.3); cape.userData.noMerge = true; torso.add(cape);
  P.cape = cape;
  for (let i = 0; i < 3; i++) {
    const panel = ell(sphere(0.36, capeMat, (i - 1) * 0.3, -0.62 + Math.abs(i - 1) * 0.07,
      -0.2 - Math.abs(i - 1) * 0.05, 13, 9), 0.55, 1.9, 0.3);
    panel.rotation.x = 0.14; panel.rotation.z = (i - 1) * 0.1; cape.add(panel);
  }
  lump(cape, 0, -0.04, -0.1, 0.34, 1.7, 0.55, 0.7, fur);
  const capeTrim = torus(0.52, 0.03, gold, 0, -1.24, -0.4, Math.PI);
  capeTrim.rotation.set(0.22, 0, Math.PI); capeTrim.scale.set(1.3, 0.5, 1); cape.add(capeTrim);
  for (let i = 0; i < 5; i++)
    spike(cape, (i - 2) * 0.22, -1.3, -0.38, 0.024, 0.18 + (i % 3) * 0.06, steelEdge, Math.PI, 0);

  // ---------- arms: tiger pauldrons, plate harness, gauntlets ----------
  for (const s of [-1, 1]) {
    const shoulder = group(0.56 * s, 1.72, 0); shoulder.userData.noMerge = true; torso.add(shoulder);
    lump(shoulder, 0.05 * s, 0.01, 0, 0.24, 1, 0.95, 1, steelDark);
    const pauldron = ell(sphere(0.31, tiger, 0.13 * s, 0.13, 0, 16, 11), 1.18, 0.88, 1.12);
    pauldron.rotation.z = -0.18 * s; shoulder.add(pauldron);
    for (let i = 0; i < 3; i++) {                                          // tiger stripes on the pauldron
      const stripe = capsule(0.028, 0.3, beardMat, (0.02 + i * 0.13) * s, 0.24 - i * 0.05, 0.24);
      stripe.rotation.set(0.5, 0, (0.5 - i * 0.35) * s); stripe.castShadow = false; shoulder.add(stripe);
    }
    for (let i = 0; i < 2; i++) {
      const lame = ell(sphere(0.27 - i * 0.03, i ? steel : tiger,
        (0.18 + i * 0.04) * s, -0.07 - i * 0.11, 0, 13, 9), 1.1, 0.5, 1.05);
      lame.rotation.z = -0.3 * s; shoulder.add(lame);
    }
    const rim = torus(0.3, 0.028, gold, 0.13 * s, 0.05, 0);
    rim.rotation.set(Math.PI / 2 - 0.15, 0, -0.18 * s); rim.scale.set(1.15, 1.05, 1); shoulder.add(rim);
    spike(shoulder, 0.34 * s, 0.34, 0, 0.05, 0.3, steelEdge, 0, -0.5 * s);
    spike(shoulder, 0.18 * s, 0.42, 0.16, 0.04, 0.24, steelEdge, 0.35, -0.25 * s);
    const upper = capsule(0.16, 0.26, steelDark, 0.09 * s, -0.25, 0);
    upper.rotation.z = 0.16 * s; shoulder.add(upper);
    lump(shoulder, 0.14 * s, -0.23, 0.06, 0.15, 0.95, 1.2, 0.9, steel);
    const elbow = group(0.16 * s, -0.5, 0.01); elbow.userData.noMerge = true; shoulder.add(elbow);
    lump(elbow, 0, -0.01, 0.02, 0.15, 1, 0.95, 0.95, steel);               // couter
    spike(elbow, 0, -0.02, -0.18, 0.045, 0.22, steelEdge, -Math.PI / 2 + 0.2);
    elbow.add(capsule(0.14, 0.24, steelDark, 0.02 * s, -0.22, 0.01));
    lump(elbow, 0.02 * s, -0.21, 0.09, 0.145, 0.9, 1.4, 0.7, steel);       // vambrace
    const cuff = torus(0.145, 0.045, fur, 0.03 * s, -0.38, 0.01);
    cuff.rotation.x = Math.PI / 2 - 0.08; elbow.add(cuff);
    const hand = group(0.04 * s, -0.47, 0.02); hand.userData.noMerge = true; elbow.add(hand);
    hand.add(ell(sphere(0.15, steel, 0, -0.03, 0.02, 14, 10), 0.95, 1.1, 1.05)); // gauntlet
    for (let i = 0; i < 4; i++) {
      const fx = (i - 1.5) * 0.07;
      const finger = capsule(0.034, 0.09, steelDark, fx, -0.17, 0.08);
      finger.rotation.x = 0.85; hand.add(finger);
      spike(hand, fx, -0.09, 0.16, 0.02, 0.09, steelEdge, Math.PI / 2 - 0.4);
    }
    const thumb = capsule(0.038, 0.1, steelDark, -0.14 * s, -0.13, 0.09);
    thumb.rotation.set(0.6, 0, 0.7 * s); hand.add(thumb);
    P[s < 0 ? 'shoulderL' : 'shoulderR'] = shoulder;
    P[s < 0 ? 'elbowL' : 'elbowR'] = elbow;
    P[s < 0 ? 'handL' : 'handR'] = hand;
  }

  // ---------- small shield on the left forearm ----------
  const shield = group(-0.23, -0.23, 0.09); shield.userData.noMerge = true;
  shield.rotation.set(0.06, 0.35, 0.05); P.elbowL.add(shield); P.shield = shield;
  shield.add(rbox(0.54, 0.92, 0.06, 0.03, gold, 0, 0, -0.02));
  shield.add(rbox(0.48, 0.86, 0.08, 0.03, steel, 0, 0, 0.01));
  shield.add(rbox(0.38, 0.76, 0.04, 0.02, capeMat, 0, 0, 0.06));
  eagle(shield, 0, 0.04, 0.09, 0.28, gold);
  spike(shield, 0, -0.55, 0.01, 0.07, 0.24, steelEdge, Math.PI, 0);
  for (const [rx, ry] of [[-0.2, 0.38], [0.2, 0.38], [-0.2, -0.38], [0.2, -0.38]])
    shield.add(sphere(0.028, gold, rx, ry, 0.07, 9, 7));

  // ---------- halberd with red pennant in the right hand ----------
  const halberd = group(0, -0.08, 0.07); halberd.userData.noMerge = true;
  halberd.rotation.x = 0.3; P.handR.add(halberd); P.halberd = halberd;
  halberd.add(cyl(0.032, 0.038, 1.95, beardMat, 0, 0.42, 0, 10));           // shaft
  for (const ry of [-0.3, 0.55, 1.15]) {
    const ring = torus(0.045, 0.016, gold, 0, ry, 0);
    ring.rotation.x = Math.PI / 2; halberd.add(ring);
  }
  halberd.add(sphere(0.07, gold, 0, -0.58, 0, 11, 8));                     // butt cap
  const axeBlade = ell(sphere(0.3, steelEdge, 0.2, 1.18, 0, 15, 11), 1.05, 1.25, 0.16);
  axeBlade.rotation.z = -0.25; halberd.add(axeBlade);                      // axe head
  const axeEdge = ell(sphere(0.3, steel, 0.3, 1.18, 0, 13, 10), 0.55, 1.3, 0.2);
  axeEdge.rotation.z = -0.25; halberd.add(axeEdge);
  spike(halberd, -0.2, 1.24, 0, 0.045, 0.34, steelEdge, 0, 1.35);          // back hook
  const spearTip = spike(halberd, 0, 1.62, 0, 0.07, 0.5, steelEdge);
  spearTip.scale.set(1, 1, 0.45);
  eagle(halberd, 0, 1.3, 0.07, 0.2, gold);                                  // head eagle
  const pennant = group(0.03, 1.42, 0); pennant.userData.noMerge = true;
  halberd.add(pennant); P.pennant = pennant;
  const flag = mesh(new THREE.ConeGeometry(0.16, 0.62, 4), capeMat, 0.34, -0.05, 0);
  flag.rotation.z = Math.PI / 2 + 0.18; flag.scale.set(1, 1, 0.22); pennant.add(flag);
  const flagTrim = capsule(0.018, 0.5, gold, 0.32, 0.1, 0);
  flagTrim.rotation.z = Math.PI / 2 + 0.1; pennant.add(flagTrim);
  halberd.traverse(o => { if (o !== pennant) o.userData.grimDone = true; }); // keep blade bright

  // ---------- head: guard face, short beard, peaked steel cap ----------
  const neck = group(0, 1.84, 0.01); torso.add(neck);
  neck.add(capsule(0.16, 0.12, skinDark, 0, 0.04, 0));
  const head = group(0, 0.21, 0.03); head.userData.noMerge = true; neck.add(head);
  P.head = head; // head centre local y = 1.84 + 0.21 = 2.05
  head.add(ell(sphere(0.29, skin, 0, 0, 0, 20, 15), 0.92, 1.05, 0.98));    // skull
  lump(head, 0, 0.22, 0.1, 0.19, 1.1, 0.6, 0.9, skin);                     // forehead
  for (const s of [-1, 1]) {
    lump(head, 0.18 * s, -0.08, 0.19, 0.11, 0.95, 1.05, 0.8, skin);        // cheekbones
    lump(head, 0.24 * s, 0.02, 0.01, 0.09, 0.45, 1.1, 0.8, skinDark);      // ears
    const brow = capsule(0.032, 0.13, beardMat, 0.11 * s, 0.15, 0.26);
    brow.rotation.set(0.2, 0, Math.PI / 2 - 0.42 * s); head.add(brow);
    head.add(sphere(0.06, MAT.socketDark, 0.11 * s, 0.08, 0.25, 12, 9));
    const eye = sphere(0.04, eyeMat, 0.11 * s, 0.08, 0.29, 11, 8);
    eye.castShadow = false; head.add(eye);
    const flap = ell(sphere(0.13, fur, 0.27 * s, -0.12, 0.02, 12, 9), 0.5, 1.25, 0.95);
    head.add(flap);                                                         // fur ear flaps
    const cheekBeard = ell(sphere(0.17, beardMat, 0.17 * s, -0.2, 0.15, 12, 9), 0.75, 1.3, 0.8);
    cheekBeard.rotation.z = -0.15 * s; head.add(cheekBeard);
  }
  const browRidge = ell(sphere(0.17, skinDark, 0, 0.18, 0.23, 14, 10), 1.35, 0.5, 0.65);
  head.add(browRidge);
  const noseBridge = capsule(0.042, 0.16, skin, 0, 0.0, 0.29);
  noseBridge.rotation.x = 0.28; head.add(noseBridge);
  lump(head, 0, -0.11, 0.31, 0.062, 1.05, 0.8, 0.9, skinDark);
  const jaw = group(0, -0.16, 0.05); jaw.userData.noMerge = true; head.add(jaw); P.jaw = jaw;
  jaw.add(ell(sphere(0.2, skinDark, 0, -0.05, 0.1, 15, 11), 0.95, 0.7, 1.05));
  jaw.add(ell(sphere(0.11, MAT.mouthDark, 0, -0.03, 0.24, 12, 9), 1.05, 0.42, 0.7));
  jaw.add(rbox(0.15, 0.04, 0.03, 0.012, MAT.bone, 0, -0.005, 0.26));
  for (const s of [-1, 1]) {                                                // moustache
    const mo = capsule(0.037, 0.16, beardMat, 0.11 * s, -0.06, 0.26);
    mo.rotation.set(0.15, 0.3 * s, Math.PI / 2 - 0.55 * s); jaw.add(mo);
  }
  const beardMain = mesh(new THREE.ConeGeometry(0.25, 0.62, 14), beardMat, 0, -0.42, 0.17);
  beardMain.rotation.x = Math.PI + 0.1; beardMain.scale.set(1, 1, 0.66); jaw.add(beardMain);
  for (let i = 0; i < 5; i++) {
    const bx = (i - 2) * 0.07, bl = 0.34 - Math.abs(i - 2) * 0.05;
    const strand = capsule(0.032, bl, beardMat, bx, -0.3 - bl * 0.4, 0.25 - Math.abs(i - 2) * 0.02);
    strand.rotation.set(0.12, 0, (i - 2) * 0.07); jaw.add(strand);
  }
  // peaked steel cap: red band, gold trim, brim, eagle badge, top spike
  const cap = group(0, 0.3, -0.02); cap.rotation.z = 0.05; head.add(cap);
  const capTop = cyl(0.27, 0.31, 0.2, steel, 0, 0.08, 0, 18);
  capTop.scale.set(0.96, 1, 0.96); cap.add(capTop);
  const capDome = ell(sphere(0.28, capeMat, 0, 0.17, 0, 16, 11), 0.96, 0.55, 0.96);
  cap.add(capDome);
  const capBand = cyl(0.315, 0.315, 0.09, capeMat, 0, -0.03, 0, 18);
  capBand.scale.set(0.96, 1, 0.96); cap.add(capBand);
  const capTrim = torus(0.31, 0.022, gold, 0, 0.02, 0);
  capTrim.rotation.x = Math.PI / 2; capTrim.scale.set(0.96, 0.96, 1); cap.add(capTrim);
  const furBrim = torus(0.3, 0.055, fur, 0, -0.09, 0);
  furBrim.rotation.x = Math.PI / 2; furBrim.scale.set(0.96, 0.96, 1); cap.add(furBrim);
  const brim = ell(sphere(0.2, steelDark, 0, -0.08, 0.3, 14, 10), 1.15, 0.16, 0.95);
  cap.add(brim);
  eagle(cap, 0, 0.1, 0.3, 0.17, gold);                                      // cap eagle badge
  spike(cap, 0, 0.42, 0, 0.04, 0.26, steelEdge);                            // pickelhaube spike
  cap.add(sphere(0.05, gold, 0, 0.3, 0, 10, 8));


  // ---- phase 3 detail: armor rivets + beard tufts ----
  for (const s of [-1, 1]) {
    fold(P.head, 0.13 * s, 0.20, 0.27, 0.10, 0.024, skinDark, { rz: s > 0 ? 2.6 : 0.55, arc: 2.1 });
    rivets(s < 0 ? P.shoulderL : P.shoulderR, gold, { x: 0.14 * s, y: 0.02, z: 0.34, n: 4, r: 0.028, dx: 0.11 });
    stitches(P.torso, 0.40 * s, 1.42, 0.42, 5, 0.12, gold, { rz: Math.PI / 2, len: 0.07 });
  }
  rivets(P.torso, steelEdge, { x: 0, y: 1.92, z: 0.42, n: 6, r: 0.028, dx: 0.12 });
  tufts(P.jaw, beardMat, { x: 0, y: -0.34, z: 0.24, n: 7, spread: 0.2, len: 0.4, r: 0.045, rnd: Math.random, tilt: 0.15 });
  fold(P.head, 0, 0.28, 0.26, 0.18, 0.026, skinDark, { rz: 2.85, arc: 2.4 });
  remergeJoints(P);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // merge per animated joint (noMerge subtrees stay articulated)
  mergeByMaterial(P.toeL); mergeByMaterial(P.toeR);
  mergeByMaterial(P.ankleL); mergeByMaterial(P.ankleR);
  mergeByMaterial(P.kneeL); mergeByMaterial(P.kneeR);
  mergeByMaterial(P.hipL); mergeByMaterial(P.hipR);
  mergeByMaterial(halberd); mergeByMaterial(shield);
  mergeByMaterial(P.handL); mergeByMaterial(P.handR);
  mergeByMaterial(P.elbowL); mergeByMaterial(P.elbowR);
  mergeByMaterial(P.shoulderL); mergeByMaterial(P.shoulderR);
  mergeByMaterial(cape); mergeByMaterial(jaw);
  mergeByMaterial(torso); mergeByMaterial(head); mergeByMaterial(neck);
  bakeVertexAO(root, { strength: 0.34, dirt: 0.5, seed: 9 }); // phase 3 AO/grime (before grimify clones)
  grimify(root, { dark: 0.78, desat: 0.32, noise: 0.8, seed: 73, maxL: 0.6 });

  let lastT = null, phase = 0, deadAmt = 0, attackAmt = 0, swingPhase = 0, wasAttacking = false;
  const clamp01 = v => Math.max(0, Math.min(1, v));
  function update(t, state = {}) {
    const tt = Number.isFinite(t) ? t : (lastT ?? 0); t = tt;
    const dt = lastT === null || tt < lastT ? 0.016 : clamp01((tt - lastT) / 0.05) * 0.05;
    lastT = tt;
    const speed = Number.isFinite(state.speed) ? Math.min(12, Math.max(0, state.speed)) : 0; // 毒 speed 此前 NaN 永久毒化步态相位
    const attacking = state.attacking === true;
    if (attacking && !wasAttacking) swingPhase = 0;
    wasAttacking = attacking;
    if (attacking) swingPhase = (swingPhase + dt / 0.8) % 1;
    const run = clamp01(speed / 3);
    phase += dt * speed * 2.4; // stride matched to speed, no sliding
    deadAmt = clamp01(deadAmt + (state.dead ? dt * 1.8 : -dt * 4));
    attackAmt = clamp01(attackAmt + (attacking ? dt * 7 : -dt * 7));
    const d = deadAmt, alive = 1 - d, atk = attackAmt * alive;
    const sw = Math.sin(phase), sw2 = Math.sin(phase + Math.PI);
    const br = Math.sin(t * 2.6);
    // halberd chop: raise (k<0.38) -> chop down (0.38-1)
    const sp = swingPhase;
    const chopUp = (sp < 0.38 ? Math.sin(sp / 0.38 * Math.PI / 2)
      : Math.cos((sp - 0.38) / 0.62 * Math.PI / 2)) * atk;
    const chopDown = (sp < 0.38 ? 0 : Math.sin((sp - 0.38) / 0.62 * Math.PI)) * atk;
    body.position.y = Math.abs(Math.cos(phase)) * 0.06 * run * alive - d * 0.12;
    body.rotation.x = (0.07 * run + chopDown * 0.24 - chopUp * 0.08) * alive + d * 1.05;
    body.rotation.z = sw * 0.05 * run * alive + d * 0.28;
    P.cuirass.scale.set(1.08 + br * 0.02 * alive, 1 + br * 0.01 * alive,
      0.8 + br * 0.024 * alive); // breathing chest
    cape.rotation.x = 0.05 + run * 0.2 * alive + Math.sin(t * 1.8) * 0.04 * alive + d * 0.4;
    cape.rotation.z = sw * 0.06 * run * alive + d * 0.2;
    pennant.rotation.y = Math.sin(t * 3.4) * 0.35 * alive + run * 0.3;
    pennant.rotation.z = Math.sin(t * 4.6) * 0.14 * alive;
    // legs: true stepping with knee lift + ankle/toe roll
    P.hipL.rotation.x = sw * 0.58 * run * alive + d * -0.4;
    P.hipR.rotation.x = sw2 * 0.58 * run * alive + d * -0.3;
    P.hipL.rotation.z = 0.06 + d * 0.38; P.hipR.rotation.z = -0.06 - d * 0.38;
    P.kneeL.rotation.x = (Math.max(0, -sw) * 0.82 * run + 0.05) * alive + d * 0.7;
    P.kneeR.rotation.x = (Math.max(0, -sw2) * 0.82 * run + 0.05) * alive + d * 0.85;
    for (const [ankle, toe, sww] of [[P.ankleL, P.toeL, sw], [P.ankleR, P.toeR, sw2]]) {
      ankle.rotation.x = (0.3 * sww - 0.03) * run * alive - d * 0.3;
      toe.rotation.x = -0.4 * Math.max(sww, 0) * run * alive + d * 0.3;
    }
    // arms counter-swing; right arm chops the halberd, left keeps shield up
    P.shoulderL.rotation.x = (sw2 * 0.42 * run - atk * 0.55) * alive + d * 0.75;
    P.shoulderR.rotation.x = (sw * 0.42 * run * (1 - atk)
      - chopUp * 2.1 + chopDown * 1.5) * alive + d * 0.75;
    P.shoulderL.rotation.z = 0.3 + atk * 0.18 + d * 0.65;
    P.shoulderR.rotation.z = -0.3 - chopUp * 0.3 + chopDown * 0.2 - d * 0.65;
    P.elbowL.rotation.x = (-0.52 - atk * 0.3) * alive + d * 0.45;
    P.elbowR.rotation.x = (-0.36 - chopUp * 0.55 + chopDown * 0.4) * alive + d * 0.45;
    P.handR.rotation.x = (-chopUp * 0.35 + chopDown * 0.4) * alive;
    halberd.rotation.x = 0.3 - chopUp * 0.35 + chopDown * 0.45 + d * 0.7;
    P.head.rotation.y = Math.sin(t * 1.1) * 0.11 * (1 - run) * alive;
    P.head.rotation.x = (0.04 * run - chopUp * 0.16 + chopDown * 0.12) * alive - d * 0.22;
    P.jaw.rotation.x = 0.03 + Math.max(0, br) * 0.05 * alive
      + atk * (0.25 + chopDown * 0.4) + d * 0.5;
    eyeMat.emissiveIntensity = (2.2 + Math.sin(t * 5.5) * 0.45 + atk * 1.1) * alive + 0.05;
    badgeMat.emissiveIntensity = (1.5 + Math.sin(t * 4.2) * 0.4 + atk * 0.9) * alive + 0.05;
  }
  update(0, {});
  return { group: root, parts: P, update, height: 2.45 };
}
