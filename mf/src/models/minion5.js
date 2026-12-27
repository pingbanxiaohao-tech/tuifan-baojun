// 小蜜蜂怪 — summoned minion of 蜂蜜暴君 (HP = Boss/16 in gameplay).
// Hovering bee monster: yellow/black striped round abdomen, translucent
// double wings (fast flap), stinger, red compound eyes, mandibles + fangs,
// six thin limbs (claw arm pair + two dangling leg pairs), antennae.
// Faces +Z, height ≈ 2.6 incl. hover (game scales 1.45x like stages 1-4).
// NOTE: game.js sets group.position/rotation.y every frame and rotates
// group.rotation.x itself on death (it never calls update with dead), so
// ALL hover/death motion lives on the inner `body` subgroup, never root.
import * as THREE from 'three';
import { MAT } from '../materials.js?v=20261227-1509';
import { sphere, capsule, cyl, torus, lathe, ell, group, mesh, mergeByMaterial, grimify, scarSlash, muscle, fold, vein, stitches, rivets, tufts, bakeVertexAO, remergeJoints } from './helpers.js?v=20261227-1509';

export function buildMinion5() {
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf0b41c, roughness: 0.52,
    envMapIntensity: 0.45 });
  const yellowDark = new THREE.MeshStandardMaterial({ color: 0xc98d14, roughness: 0.6,
    envMapIntensity: 0.38 });
  const black = new THREE.MeshStandardMaterial({ color: 0x2a1e10, roughness: 0.68,
    envMapIntensity: 0.28 });
  const fuzz = new THREE.MeshStandardMaterial({ color: 0xe8d3a8, roughness: 0.88,
    envMapIntensity: 0.28 });
  const honeyMat = new THREE.MeshStandardMaterial({ color: 0xe8940f, roughness: 0.1,
    transparent: true, opacity: 0.88, emissive: 0x8a4d04, emissiveIntensity: 0.45,
    envMapIntensity: 1.05 });
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.22,
    transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false,
    envMapIntensity: 0.85 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x330000,
    emissive: 0xff2010, emissiveIntensity: 2.3, roughness: 0.2 });
  const fangMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.35,
    envMapIntensity: 0.6 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x2b0708, roughness: 0.5 });
  const root = group(0, 0, 0);
  const body = group(0, 0.16, 0); root.add(body); // hover subgroup (see header)
  const P = { root, body, eyeMat };
  const lump = (parent, x, y, z, r, sx = 1, sy = 0.85, sz = 1, mat = yellowDark) =>
    parent.add(ell(sphere(r, mat, x, y, z, 15, 11), sx, sy, sz));
  const honeyDrip = (parent, x, y, z, len, r = 0.04) => {
    const d = capsule(r, len, honeyMat, x, y - len / 2, z);
    d.castShadow = false; parent.add(d);
    const tip = ell(sphere(r * 1.35, honeyMat, x, y - len - r, z, 9, 7), 1, 1.3, 1);
    tip.castShadow = false; parent.add(tip);
  };

  // ---------- two dangling leg pairs (thin, bent, paddle while hovering) ----------
  P.legs = [];
  for (const [pair, hy, hz] of [[0, 1.18, 0.02], [1, 0.94, -0.24]]) {
    for (const s of [-1, 1]) {
      const hip = group(0.4 * s, hy, hz); body.add(hip);
      const thigh = capsule(0.085, 0.34, black, 0.16 * s, -0.2, 0);
      thigh.rotation.z = 0.55 * s; hip.add(thigh);
      lump(hip, 0.3 * s, -0.38, 0, 0.1, 1, 1, 1, black); // knee knob
      const knee = group(0.32 * s, -0.4, 0); knee.userData.noMerge = true; hip.add(knee);
      const shin = capsule(0.06, 0.32, black, -0.05 * s, -0.2, 0.02);
      shin.rotation.z = -0.22 * s; knee.add(shin);
      const foot = group(-0.12 * s, -0.42, 0.04); foot.userData.noMerge = true; knee.add(foot);
      foot.add(ell(sphere(0.09, yellowDark, 0, -0.02, 0.05, 10, 8), 1, 0.6, 1.5));
      for (let i = 0; i < 3; i++) {
        const tx = (i - 1) * 0.07;
        const clawM = mesh(new THREE.ConeGeometry(0.028, 0.16, 8), yellowDark, tx, -0.05, 0.18);
        clawM.rotation.x = Math.PI / 2.2; foot.add(clawM);
      }
      P.legs.push({ hip, knee, foot, s, pair });
    }
  }

  // ---------- thorax + fuzzy collar ----------
  const torso = group(0, 0, 0); body.add(torso); P.torso = torso;
  torso.add(lathe([[0.02, 0.92], [0.36, 1.0], [0.47, 1.28], [0.45, 1.56],
    [0.34, 1.78], [0.02, 1.88]], yellow, 0, 0, 0.02, 24));
  torso.add(ell(sphere(0.4, fuzz, 0, 1.42, 0.2, 16, 12), 0.85, 1.05, 0.65)); // fuzzy chest
  for (let i = 0; i < 8; i++) { // fuzz collar tufts
    const a = i / 8 * Math.PI * 2;
    lump(torso, Math.sin(a) * 0.4, 1.76, Math.cos(a) * 0.34, 0.13, 1, 1.25, 1, fuzz);
  }
  const backStripe = torus(0.44, 0.07, black, 0, 1.5, -0.02);
  backStripe.rotation.x = Math.PI / 2 - 0.25; torso.add(backStripe);

  // ---------- round striped abdomen + stinger (curls forward to sting) ----------
  const abdomen = group(0, 1.24, -0.06); abdomen.userData.noMerge = true; torso.add(abdomen);
  P.abdomen = abdomen;
  abdomen.add(ell(sphere(0.54, yellow, 0, -0.28, 0.02, 20, 15), 0.94, 1.08, 1.05));
  for (const [by, br] of [[-0.08, 0.5], [-0.34, 0.52], [-0.6, 0.44]]) { // black bands
    const band = torus(br, 0.085, black, 0, by, 0.02);
    band.rotation.x = Math.PI / 2; band.scale.set(0.94, 1.05, 1); abdomen.add(band);
  }
  abdomen.add(ell(sphere(0.36, fuzz, 0, -0.3, 0.42, 15, 11), 0.85, 1.05, 0.55)); // pale belly
  const sting = mesh(new THREE.ConeGeometry(0.1, 0.52, 10), black, 0, -0.92, -0.14);
  sting.rotation.x = Math.PI + 0.45; abdomen.add(sting); P.stinger = sting;
  const stingTip = mesh(new THREE.ConeGeometry(0.045, 0.24, 8), honeyMat, 0, -1.12, -0.26);
  stingTip.rotation.x = Math.PI + 0.45; stingTip.castShadow = false; abdomen.add(stingTip);
  honeyDrip(abdomen, 0.3, -0.55, 0.44, 0.26, 0.04);

  // ---------- double wings (translucent, fast flap) ----------
  P.wings = [];
  for (const s of [-1, 1]) {
    const wing = group(0.2 * s, 1.8, -0.26); wing.userData.noMerge = true; torso.add(wing);
    const fore = ell(sphere(0.34, wingMat, 0.42 * s, 0.1, -0.22, 13, 9), 1.65, 0.12, 0.8);
    fore.rotation.y = 0.5 * s; fore.castShadow = false; wing.add(fore);
    const hind = ell(sphere(0.24, wingMat, 0.32 * s, 0.02, -0.34, 12, 8), 1.5, 0.12, 0.75);
    hind.rotation.y = 0.85 * s; hind.castShadow = false; wing.add(hind);
    lump(wing, 0.05 * s, 0.02, 0, 0.09, 1, 0.8, 1, black); // wing root
    P.wings.push({ wing, s });
    P[s < 0 ? 'wingL' : 'wingR'] = wing;
  }

  // ---------- claw arm pair ----------
  for (const s of [-1, 1]) {
    const shoulder = group(0.48 * s, 1.62, 0.06); shoulder.userData.noMerge = true; torso.add(shoulder);
    lump(shoulder, 0.05 * s, 0.02, 0, 0.17, 1, 0.95, 1, black);
    const upper = capsule(0.095, 0.3, black, 0.13 * s, -0.2, 0);
    upper.rotation.z = 0.4 * s; shoulder.add(upper);
    const elbow = group(0.26 * s, -0.42, 0.02); elbow.userData.noMerge = true; shoulder.add(elbow);
    elbow.add(capsule(0.075, 0.28, yellowDark, 0.02 * s, -0.18, 0));
    const hand = group(0.04 * s, -0.4, 0.04); hand.userData.noMerge = true; elbow.add(hand);
    hand.add(ell(sphere(0.13, black, 0, -0.03, 0.02, 12, 9), 1, 1, 1.15));
    for (let i = 0; i < 3; i++) {
      const fx = (i - 1) * 0.09;
      hand.add(ell(sphere(0.055, yellowDark, fx, -0.14, 0.07, 9, 7), 1, 1.15, 1.25));
      const clawM = mesh(new THREE.ConeGeometry(0.032, 0.24, 8), fangMat, fx, -0.28, 0.15);
      clawM.rotation.x = Math.PI * 0.8; hand.add(clawM);
    }
    P[s < 0 ? 'shoulderL' : 'shoulderR'] = shoulder;
    P[s < 0 ? 'elbowL' : 'elbowR'] = elbow;
    P[s < 0 ? 'handL' : 'handR'] = hand;
  }

  // ---------- head: red compound eyes, antennae, mandibles, fangs ----------
  const neck = group(0, 1.8, 0.03); torso.add(neck);
  neck.add(capsule(0.2, 0.16, black, 0, 0.04, 0));
  const head = group(0, 0.22, 0.05); head.userData.noMerge = true; neck.add(head); P.head = head;
  head.add(ell(sphere(0.42, black, 0, 0.16, 0, 20, 15), 1.0, 0.92, 0.95));
  head.add(ell(sphere(0.3, yellow, 0, 0.02, 0.26, 16, 12), 0.9, 0.85, 0.8)); // face plate
  lump(head, 0, 0.48, 0.08, 0.2, 1.15, 0.55, 0.85, yellowDark);               // crown
  for (const s of [-1, 1]) {
    // big red compound eye wrapping the side of the head
    const eye = ell(sphere(0.21, eyeMat, 0.3 * s, 0.3, 0.2, 15, 11), 0.75, 1.15, 1.0);
    eye.castShadow = false; head.add(eye);
    const pupil = ell(sphere(0.07, MAT.eyeDark, 0.36 * s, 0.32, 0.36, 9, 7), 0.6, 1.3, 0.5);
    pupil.castShadow = false; head.add(pupil);
    const brow = ell(sphere(0.15, black, 0.28 * s, 0.52, 0.3, 11, 8), 1.15, 0.5, 0.7);
    brow.rotation.z = -0.4 * s; head.add(brow);
    // antenna: bent stalk + amber bulb (animated sway)
    const ant = group(0.16 * s, 0.48, 0.14); ant.userData.noMerge = true; head.add(ant);
    const stalk = cyl(0.022, 0.03, 0.42, black, 0.1 * s, 0.18, 0.04, 7);
    stalk.rotation.z = -0.5 * s; stalk.rotation.x = -0.2; ant.add(stalk);
    const bulb = sphere(0.075, honeyMat, 0.22 * s, 0.32, 0.1, 11, 8);
    bulb.castShadow = false; ant.add(bulb);
    P[s < 0 ? 'antennaL' : 'antennaR'] = ant;
    // curved mandible beside the jaw
    const mand = mesh(new THREE.ConeGeometry(0.06, 0.42, 9), black, 0.3 * s, -0.16, 0.38);
    mand.rotation.set(1.9, 0, 0.55 * s); head.add(mand);
  }
  head.add(ell(sphere(0.16, yellowDark, 0, 0.08, 0.46, 13, 10), 1.0, 0.7, 0.9)); // snout
  const jaw = group(0, -0.1, 0.12); jaw.userData.noMerge = true; head.add(jaw); P.jaw = jaw;
  jaw.add(ell(sphere(0.27, black, 0, -0.1, 0.16, 15, 11), 1.0, 0.5, 1.1));
  jaw.add(ell(sphere(0.2, mouthMat, 0, 0.0, 0.26, 13, 9), 1.05, 0.42, 1.0));
  const tongue = ell(sphere(0.12, MAT.tongue, 0, -0.03, 0.36, 11, 8), 0.8, 0.3, 1.6);
  tongue.userData.noMerge = true; jaw.add(tongue); P.tongue = tongue;
  honeyDrip(jaw, 0.1, -0.2, 0.4, 0.2, 0.035);
  for (let i = 0; i < 4; i++) {
    const fx = (i - 1.5) * 0.1;
    const f = mesh(new THREE.ConeGeometry(0.03, 0.16, 8), fangMat, fx, -0.1, 0.48);
    f.rotation.x = Math.PI; head.add(f);
  }
  for (const s of [-1, 1]) { // big fangs
    const f = mesh(new THREE.ConeGeometry(0.05, 0.4, 9), fangMat, 0.2 * s, -0.18, 0.44);
    f.rotation.set(Math.PI, 0, 0.14 * s); head.add(f);
    const lf = mesh(new THREE.ConeGeometry(0.04, 0.24, 8), fangMat, 0.16 * s, 0.02, 0.4);
    jaw.add(lf);
  }


  // ---- phase 3 detail: bee fuzz tufts + abdomen folds ----
  for (const s of [-1, 1]) {
    fold(P.head, 0.30 * s, 0.54, 0.34, 0.14, 0.032, black, { rz: s > 0 ? 2.6 : 0.55, arc: 2.1 });
    tufts(P.shoulderL && s < 0 ? P.shoulderL : P.shoulderR, fuzz,
      { x: 0.10 * s, y: 0.14, z: -0.08, n: 5, spread: 0.2, len: 0.3, r: 0.06, rnd: Math.random, tilt: 0.7 });
    vein(P.torso, [[0.30 * s, 1.62, 0.34], [0.42 * s, 1.38, 0.30], [0.34 * s, 1.12, 0.22]], 0.014, black);
  }
  tufts(P.torso, fuzz, { x: 0, y: 1.78, z: -0.12, n: 8, spread: 0.4, len: 0.36, r: 0.07, rnd: Math.random, tilt: 0.6 });
  fold(P.head, 0, 0.56, 0.32, 0.24, 0.032, yellowDark, { rz: 2.85, arc: 2.4 });
  remergeJoints(P);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // merge per animated joint (noMerge subtrees stay articulated)
  for (const l of P.legs) { mergeByMaterial(l.foot); mergeByMaterial(l.knee); mergeByMaterial(l.hip); }
  mergeByMaterial(P.handL); mergeByMaterial(P.handR);
  mergeByMaterial(P.elbowL); mergeByMaterial(P.elbowR);
  mergeByMaterial(P.shoulderL); mergeByMaterial(P.shoulderR);
  mergeByMaterial(P.wingL); mergeByMaterial(P.wingR);
  mergeByMaterial(P.antennaL); mergeByMaterial(P.antennaR);
  mergeByMaterial(abdomen); mergeByMaterial(jaw);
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
    phase += dt * (5 + speed * 2.2); // hover/paddle cycle matched to speed
    deadAmt = clamp01(deadAmt + (state.dead ? dt * 2.0 : -dt * 4));
    attackAmt = clamp01(attackAmt + (attacking ? dt * 7 : -dt * 7));
    const d = deadAmt, alive = 1 - d, atk = attackAmt * alive;
    const bob = Math.sin(phase * 1.6);
    const lunge = atk * (0.5 + 0.5 * Math.sin(t * 9)); // sting-lunge pulse
    // hover on inner body only: game owns root position/rotation (see header)
    body.position.y = 0.16 + bob * 0.085 * alive + run * 0.05 * alive - d * 0.2;
    body.rotation.x = (0.1 + run * 0.3 + lunge * 0.34) * alive + d * 1.15;
    body.rotation.z = Math.sin(phase) * 0.07 * alive + d * 0.3;
    body.rotation.y = Math.sin(t * 1.7) * 0.06 * (1 - run) * alive;
    // wings: very fast flap, faster when attacking, stops on death
    const flap = Math.sin(t * (46 + run * 10 + atk * 16)) * (0.8 * alive);
    for (const { wing, s } of P.wings) {
      wing.rotation.z = s * (0.5 + flap) * alive + d * s * 0.9;
      wing.rotation.y = -s * 0.18 * alive;
    }
    // dangling legs paddle / trail behind with speed
    for (const l of P.legs) {
      const ph = phase + l.pair * 1.9 + (l.s > 0 ? Math.PI : 0);
      l.hip.rotation.x = (Math.sin(ph) * 0.38 * (0.35 + run) + run * 0.42
        + lunge * 0.3) * alive + d * 0.5;
      l.hip.rotation.z = l.s * (0.12 + d * 0.5);
      l.knee.rotation.x = (-0.35 - Math.max(0, Math.cos(ph)) * 0.45 * (0.3 + run)) * alive
        + d * 0.8;
      l.foot.rotation.x = Math.sin(ph + 0.8) * 0.3 * alive - d * 0.4;
    }
    // abdomen breathing + sting curl forward when attacking
    const br = Math.sin(t * 3.1);
    abdomen.scale.set(1 + br * 0.02 * alive, 1 + br * 0.014 * alive, 1 + br * 0.02 * alive);
    abdomen.rotation.x = (-0.06 - run * 0.14 - lunge * 0.62) * alive + d * 0.4;
    // claw arms: swipe alternately when attacking, trail/swing otherwise
    const a = t * 10, sL = Math.sin(a), sR = Math.sin(a + Math.PI);
    const sw = Math.sin(phase), sw2 = Math.sin(phase + Math.PI);
    P.shoulderL.rotation.x = (-1.7 + Math.max(0, sL) * 1.4) * atk
      + (sw2 * 0.4 * run + run * 0.35) * (alive - atk) + d * 0.8;
    P.shoulderR.rotation.x = (-1.7 + Math.max(0, sR) * 1.4) * atk
      + (sw * 0.4 * run + run * 0.35) * (alive - atk) + d * 0.8;
    P.shoulderL.rotation.z = 0.5 + atk * 0.25 + d * 0.7;
    P.shoulderR.rotation.z = -0.5 - atk * 0.25 - d * 0.7;
    P.elbowL.rotation.x = (-0.45 - Math.max(0, -sL) * 0.7) * atk - 0.4 * (alive - atk) + d * 0.5;
    P.elbowR.rotation.x = (-0.45 - Math.max(0, -sR) * 0.7) * atk - 0.4 * (alive - atk) + d * 0.5;
    P.head.rotation.y = Math.sin(t * 1.1) * 0.14 * (1 - run) * alive;
    P.head.rotation.x = (-0.12 * atk + 0.05 * run) * alive - d * 0.25;
    P.antennaL.rotation.z = Math.sin(t * 6.3) * 0.16 * alive + d * 0.5;
    P.antennaR.rotation.z = -Math.sin(t * 6.3 + 1.2) * 0.16 * alive - d * 0.5;
    P.antennaL.rotation.x = -run * 0.35 * alive;
    P.antennaR.rotation.x = -run * 0.35 * alive;
    P.jaw.rotation.x = 0.06 + Math.max(0, Math.sin(t * 2.3)) * 0.08 * alive
      + atk * (0.35 + Math.abs(Math.sin(a * 0.5)) * 0.45) + d * 0.55;
    P.tongue.scale.set(0.8, 0.3, 1.6 + atk * 0.7);
    eyeMat.emissiveIntensity = (2.1 + Math.sin(t * 5.5) * 0.5 + atk * 1.2) * alive + 0.05;
  }
  update(0, {});
  bakeVertexAO(root, { strength: 0.34, dirt: 0.5, seed: 9 }); // phase 3 AO/grime (before grimify clones)
  grimify(root, { dark: 0.6, desat: 0.45, noise: 1.2, seed: 59 });
  return { group: root, parts: P, update, height: 2.6 };
}
