// 蛤蟆王 (Toad King) — MONSTER version, stage 3 swamp.
// Tall/narrow oppressive silhouette (~5.85 local, game scales 2.05x ≈ 12m,
// same size class as stages 1-2). Warty mottled toad skin, huge pale belly,
// bulging stalk eyes, wide fanged mouth, reed/bone crown, poison sacs on
// shoulders/back, long clawed arms, massive frog hind legs with webbed feet.
// Weak point: glowing core inside the translucent THROAT poison sac (front).
// Exclusive death: flips onto its back, belly up, legs twitching, sac deflates.
// update(t,{speed,attacking,phase2,dead,weakExposed,jumping,jumpK,crouch})
import * as THREE from 'three';
import { MAT } from '../materials.js?v=20261215-0830';
import { mesh, sphere, capsule, cyl, torus, rbox, lathe, ell, group, mergeByMaterial } from './helpers.js?v=20261215-0830';

function skinTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#4a5a2e'; x.fillRect(0, 0, 256, 256);
  let seed = 1357911;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 700; i++) { // mottled swamp blotches
    const r = 3 + rnd() * 16;
    x.fillStyle = rnd() < 0.45 ? `rgba(38,52,22,${0.15 + rnd() * 0.3})`
      : rnd() < 0.6 ? `rgba(96,110,52,${0.12 + rnd() * 0.25})`
      : `rgba(70,62,34,${0.12 + rnd() * 0.25})`;
    x.beginPath(); x.arc(rnd() * 256, rnd() * 256, r, 0, 7); x.fill();
  }
  for (let i = 0; i < 260; i++) { // warts: pale bump + dark pit
    const wx = rnd() * 256, wy = rnd() * 256, r = 1.6 + rnd() * 4.2;
    x.fillStyle = `rgba(150,158,96,${0.35 + rnd() * 0.4})`;
    x.beginPath(); x.arc(wx, wy, r, 0, 7); x.fill();
    x.fillStyle = `rgba(24,32,14,${0.4 + rnd() * 0.35})`;
    x.beginPath(); x.arc(wx + r * 0.25, wy + r * 0.2, r * 0.42, 0, 7); x.fill();
  }
  for (let i = 0; i < 36; i++) { // scars / cracks
    x.strokeStyle = `rgba(26,36,16,${0.3 + rnd() * 0.3})`; x.lineWidth = 1 + rnd() * 1.8;
    const sx = rnd() * 256, sy = rnd() * 256;
    x.beginPath(); x.moveTo(sx, sy);
    x.lineTo(sx + (rnd() - 0.5) * 52, sy + (rnd() - 0.5) * 52); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; return t;
}

export function buildBoss3() {
  const skinTex = skinTexture();
  const skin = new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.42,
    bumpMap: skinTex, bumpScale: 0.7, envMapIntensity: 0.5 }); // wet sheen, restrained
  const skinDark = new THREE.MeshStandardMaterial({ map: skinTex, color: 0x8a9678,
    roughness: 0.5, envMapIntensity: 0.42 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xa3a878, roughness: 0.55,
    envMapIntensity: 0.35 });
  const sacMat = new THREE.MeshStandardMaterial({ color: 0x9ac83a, roughness: 0.25,
    transparent: true, opacity: 0.72, emissive: 0x4a7a08, emissiveIntensity: 0.55,
    envMapIntensity: 0.6 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x2a1c00,
    emissive: 0xffc81e, emissiveIntensity: 2.4, roughness: 0.25 });
  const reed = new THREE.MeshStandardMaterial({ color: 0x6a7a3a, roughness: 0.9, envMapIntensity: 0.15 });
  const root = group(0, 0, 0);
  const body = group(0, 0, 0); root.add(body);
  body.scale.set(0.86, 1.18, 0.92); // tall + narrow, oppressive
  const P = { root, body, eyeMaterial: eyeMat };
  let seed = 97531;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lump = (parent, x, y, z, r, sx = 1, sy = 0.85, sz = 1, mat = skinDark) =>
    parent.add(ell(sphere(r, mat, x, y, z, 14, 10), sx, sy, sz));
  const tooth = (parent, x, y, z, r, len, down = true, rz = 0) => {
    const m = mesh(new THREE.ConeGeometry(r, len, 10), MAT.bone, x, y, z);
    m.rotation.set(down ? Math.PI : 0, 0, rz); parent.add(m); return m;
  };
  const tube = (parent, pts, r, mat, seg = 24) => {
    const m = mesh(new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, 8), mat);
    parent.add(m); return m;
  };
  const wart = (parent, x, y, z, r) => { // poison wart with glowing tip
    parent.add(ell(sphere(r, skinDark, x, y, z, 10, 8), 1, 0.8, 1));
    const tip = sphere(r * 0.42, sacMat, x, y + r * 0.55, z, 8, 6);
    tip.castShadow = false; parent.add(tip);
  };

  // ---------- hind legs: massive frog thighs, long shins, webbed feet ----------
  for (const s of [-1, 1]) {
    const hip = group(0.5 * s, 1.78, -0.05); body.add(hip);
    const thigh = capsule(0.46, 0.66, skin, 0.14 * s, -0.46, 0.02);
    thigh.rotation.z = 0.22 * s; hip.add(thigh);
    lump(hip, 0.3 * s, -0.34, 0.22, 0.36, 1, 1.25, 1, skin);
    wart(hip, 0.42 * s, -0.2, 0.3, 0.14); wart(hip, 0.36 * s, -0.62, 0.28, 0.11);
    const knee = group(0.2 * s, -0.96, 0.06); knee.userData.noMerge = true; hip.add(knee);
    knee.add(capsule(0.27, 0.56, skinDark, 0, -0.38, -0.02));
    lump(knee, 0, -0.34, -0.2, 0.24, 0.9, 1.3, 0.9, skin); // calf
    const ankle = group(0, -0.84, 0.02); ankle.userData.noMerge = true; knee.add(ankle);
    // webbed foot: flat pad + 4 long toes with webbing + claws (no boot: toad)
    const pad = ell(sphere(0.34, skinDark, 0, -0.1, 0.2, 16, 12), 1.15, 0.42, 1.6);
    ankle.add(pad);
    const toe = group(0, -0.14, 0.62); toe.userData.noMerge = true; ankle.add(toe);
    for (let i = 0; i < 4; i++) {
      const tx = (i - 1.5) * 0.2;
      const seg = capsule(0.07, 0.34, skin, tx, 0.01, 0.2);
      seg.rotation.x = Math.PI / 2.15; seg.rotation.y = (i - 1.5) * 0.22; toe.add(seg);
      tooth(toe, tx * 1.25, 0.0, 0.52, 0.05, 0.26, false, 0).rotation.x = Math.PI / 2.2;
      if (i < 3) { // webbing membrane between toes
        const web = ell(sphere(0.16, sacMat, tx + 0.1, -0.02, 0.3, 10, 8), 0.75, 0.22, 1.5);
        web.castShadow = false; toe.add(web);
      }
    }
    P[s < 0 ? 'hipL' : 'hipR'] = hip;
    P[s < 0 ? 'kneeL' : 'kneeR'] = knee;
    P[s < 0 ? 'ankleL' : 'ankleR'] = ankle;
    P[s < 0 ? 'toeL' : 'toeR'] = toe;
  }

  // ---------- torso: warty toad body, pale belly, back poison sacs ----------
  const torso = group(0, 0, 0); body.add(torso); P.torso = torso;
  const belly = lathe([[0.02, 1.5], [0.66, 1.62], [0.98, 2.05], [1.04, 2.62],
    [0.96, 3.18], [0.74, 3.64], [0.42, 3.94], [0.02, 4.04]], skin, 0, 0, 0.02, 30);
  belly.userData.noMerge = true; torso.add(belly); P.belly = belly;
  // pale belly plate (front)
  const plate = ell(sphere(0.86, bellyMat, 0, 2.55, 0.42, 22, 16), 0.88, 1.18, 0.72);
  torso.add(plate);
  for (let i = 0; i < 4; i++) { // belly segment grooves
    const gr = torus(0.72 - i * 0.07, 0.035, skinDark, 0, 1.95 + i * 0.42, 0.78 - i * 0.06);
    gr.scale.set(1, 0.55, 0.6); torso.add(gr);
  }
  for (let i = 0; i < 22; i++) { // warts over back/shoulders/sides
    const a = rnd() * Math.PI * 2, y = 1.9 + rnd() * 1.95;
    if (Math.cos(a) > 0.55 && y < 3.3) continue; // keep belly plate clear
    wart(torso, Math.sin(a) * 0.92, y, Math.cos(a) * 0.86, 0.09 + rnd() * 0.13);
  }
  // dorsal ridge spikes
  for (let i = 0; i < 6; i++) {
    const sp = mesh(new THREE.ConeGeometry(0.13 - i * 0.008, 0.5 - i * 0.03, 10), skinDark,
      0, 3.95 - i * 0.42, -0.62 - Math.sin(i * 0.6) * 0.22);
    sp.rotation.x = -0.55; torso.add(sp);
  }
  // big poison sacs on back + shoulders (pulse in update)
  P.sacs = [];
  for (const [sx, sy, sz, sr] of [[-0.78, 3.85, -0.42, 0.34], [0.78, 3.85, -0.42, 0.34],
      [-0.5, 3.3, -0.78, 0.3], [0.5, 3.3, -0.78, 0.3], [0, 2.7, -0.92, 0.36]]) {
    const sac = ell(sphere(sr, sacMat, sx, sy, sz, 16, 12), 1, 0.9, 1);
    sac.castShadow = false; sac.userData.noMerge = true; torso.add(sac); P.sacs.push(sac);
    wart(torso, sx, sy + sr * 0.8, sz, 0.09);
  }
  // tattered swamp cloak of reeds/moss over shoulders
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 2.4;
    const strip = ell(cyl(0.13, 0.02, 1.25 + rnd() * 0.5, reed,
      Math.sin(a) * 0.92, 3.35, -Math.cos(a) * 0.55 - 0.18, 8), 1.3, 1, 0.45);
    strip.rotation.z = Math.sin(a) * 0.35; strip.rotation.x = -0.18; torso.add(strip);
  }
  // bone necklace (victims' ribs)
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 1.9;
    const rib = torus(0.13, 0.032, MAT.bone, Math.sin(a) * 0.74,
      3.92 - Math.cos(a) * 0.3 + 0.3, 0.52 + Math.cos(a) * 0.3, Math.PI * 1.2);
    rib.rotation.set(0.4, a, 1.2); torso.add(rib);
  }
  tube(torso, [[-0.72, 4.02, 0.42], [-0.4, 3.68, 0.8], [0, 3.6, 0.92],
    [0.4, 3.68, 0.8], [0.72, 4.02, 0.42]], 0.035, MAT.crackDark, 28);

  // ---------- arms: long, warty, webbed claw hands, bone club ----------
  for (const s of [-1, 1]) {
    const shoulder = group(1.04 * s, 3.8, 0); shoulder.userData.noMerge = true; torso.add(shoulder);
    lump(shoulder, 0.14 * s, 0.06, 0, 0.52, 1, 0.95, 1, skin);
    wart(shoulder, 0.3 * s, 0.32, 0.18, 0.13);
    const upper = capsule(0.33, 0.64, skin, 0.15 * s, -0.44, 0);
    upper.rotation.z = 0.15 * s; shoulder.add(upper);
    const elbow = group(0.26 * s, -0.92, 0.02); elbow.userData.noMerge = true; shoulder.add(elbow);
    elbow.add(capsule(0.23, 0.6, skinDark, 0.04 * s, -0.42, 0));
    lump(elbow, 0.1 * s, -0.36, 0.12, 0.21, 1, 1, 1, skin);
    const hand = group(0.08 * s, -0.9, 0.05); hand.userData.noMerge = true; elbow.add(hand);
    hand.add(ell(sphere(0.27, skinDark, 0, -0.05, 0.02, 14, 10), 0.95, 1.1, 0.95));
    for (let i = 0; i < 4; i++) { // long webbed claw fingers
      const fx = (i - 1.5) * 0.14;
      const fing = capsule(0.055, 0.3, skin, fx, -0.36, 0.07);
      fing.rotation.x = 0.45; hand.add(fing);
      tooth(hand, fx, -0.6, 0.2, 0.042, 0.28, true, 0).rotation.x = 0.65;
      if (i < 3) {
        const web = ell(sphere(0.11, sacMat, fx + 0.07, -0.34, 0.05, 9, 7), 0.7, 1.2, 0.35);
        web.castShadow = false; hand.add(web);
      }
    }
    if (s > 0) { // giant bone club in right hand
      const club = group(0, -0.22, 0.14); club.rotation.x = 0.85; club.userData.noMerge = true; hand.add(club);
      club.add(cyl(0.09, 0.13, 1.5, MAT.bone, 0, 0.45, 0, 12));
      club.add(ell(sphere(0.3, MAT.bone, 0, 1.28, 0, 14, 10), 1, 1.25, 1));
      club.add(ell(sphere(0.2, MAT.bone, 0.18, 1.05, 0.1, 12, 9), 1, 1.2, 1));
      club.add(ell(sphere(0.18, MAT.bone, -0.16, 1.42, -0.06, 12, 9), 1, 1.2, 1));
      for (let i = 0; i < 5; i++) { // reed wrapping
        const wrap = torus(0.13, 0.035, reed, 0, -0.12 + i * 0.14, 0);
        wrap.rotation.x = Math.PI / 2; club.add(wrap);
      }
      P.weapon = club;
    }
    P[s < 0 ? 'shoulderL' : 'shoulderR'] = shoulder;
    P[s < 0 ? 'elbowL' : 'elbowR'] = elbow;
    P[s < 0 ? 'handL' : 'handR'] = hand;
  }

  // ---------- head: toad skull, stalk eyes, wide mouth, THROAT SAC weak ----------
  const neck = group(0, 4.0, 0.05); torso.add(neck); P.neck = neck;
  neck.add(capsule(0.34, 0.3, skinDark, 0, 0.1, 0));
  // throat poison sac (front, below jaw): translucent sac + glowing core = WEAK
  const throat = group(0, 0.02, 0.52); throat.userData.noMerge = true; neck.add(throat); P.throat = throat;
  const sacOuter = ell(sphere(0.46, sacMat, 0, -0.18, 0.22, 22, 16), 1.05, 1.15, 0.85);
  sacOuter.castShadow = false; sacOuter.userData.noMerge = true; throat.add(sacOuter);
  P.throatSac = sacOuter;
  for (let i = 0; i < 7; i++) { // bubbles inside sac
    const b = sphere(0.05 + rnd() * 0.06, sacMat,
      (rnd() - 0.5) * 0.55, -0.42 + rnd() * 0.55, 0.42 + rnd() * 0.12, 9, 7);
    b.castShadow = false; throat.add(b);
  }
  const weak = sphere(0.19, MAT.weakCore.clone(), 0, -0.18, 0.52, 20, 14);
  weak.material.color.set(0xc8ff5a); weak.material.emissive.set(0x7ac80a);
  weak.castShadow = false; weak.userData.noMerge = true; throat.add(weak);
  P.weakCore = weak;
  const head = group(0, 0.44, 0.08); head.userData.noMerge = true; neck.add(head); P.head = head;
  const skull = ell(sphere(0.74, skin, 0, 0.3, 0, 24, 18), 1.08, 0.95, 1.0);
  head.add(skull);
  lump(head, -0.52, 0.08, 0.3, 0.27, 1, 0.9, 1, skin); // cheeks
  lump(head, 0.52, 0.08, 0.3, 0.27, 1, 0.9, 1, skin);
  wart(head, -0.4, 0.62, 0.2, 0.12); wart(head, 0.42, 0.58, 0.14, 0.1);
  wart(head, 0, 0.78, -0.2, 0.13);
  // bulging stalk eyes on top of head
  for (const s of [-1, 1]) {
    const stalk = group(0.36 * s, 0.74, 0.22); head.add(stalk);
    stalk.add(ell(sphere(0.29, skinDark, 0, 0, 0, 16, 12), 1, 0.95, 1));
    const lid = ell(sphere(0.21, skin, 0, 0.1, 0.03, 16, 12), 1, 0.55, 1);
    stalk.add(lid);
    head.add(sphere(0.15, MAT.socketDark, 0.34 * s, 0.74, 0.4, 14, 10));
    const eye = sphere(0.145, eyeMat, 0.36 * s, 0.76, 0.5, 14, 10);
    eye.castShadow = false; head.add(eye);
    // horizontal toad pupil
    const pupil = ell(sphere(0.07, MAT.eyeDark, 0.34 * s, 0.74, 0.57, 10, 8), 1.5, 0.45, 0.5);
    pupil.castShadow = false; head.add(pupil);
    // nostril + brow wart ridge
    head.add(sphere(0.05, MAT.socketDark, 0.16 * s, 0.34, 0.66, 9, 7));
    wart(head, 0.36 * s, 0.5, 0.5, 0.09);
  }
  // wide mouth: dark maw + long tongue + fangs
  const jaw = group(0, -0.06, 0.14); jaw.userData.noMerge = true; head.add(jaw); P.jaw = jaw;
  jaw.add(ell(sphere(0.52, skinDark, 0, -0.16, 0.16, 18, 12), 1.12, 0.52, 1.05));
  jaw.add(ell(sphere(0.4, MAT.mouthDark, 0, 0.03, 0.3, 16, 11), 1.15, 0.42, 0.95));
  const tongue = ell(sphere(0.24, MAT.tongue, 0, -0.05, 0.52, 14, 10), 0.8, 0.32, 1.7);
  tongue.userData.noMerge = true; jaw.add(tongue); P.tongue = tongue;
  for (let i = 0; i < 8; i++) {
    const fx = (i - 3.5) * 0.14;
    tooth(head, fx, 0.0, 0.58 - Math.abs(i - 3.5) * 0.03, 0.045, i % 2 ? 0.32 : 0.2, true, (i - 3.5) * 0.05);
    tooth(jaw, fx * 0.92, 0.1, 0.52, 0.04, 0.19, false, 0);
  }
  tooth(head, -0.56, 0.04, 0.44, 0.075, 0.52, true, 0.2);  // tusks
  tooth(head, 0.56, 0.04, 0.44, 0.075, 0.52, true, -0.2);
  // reed + bone crown of the swamp king, tilted
  const crown = group(0.1, 0.92, -0.12); crown.rotation.z = -0.14; head.add(crown);
  const band = torus(0.46, 0.07, reed, 0, 0, 0); band.rotation.x = Math.PI / 2; crown.add(band);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2;
    const spike = mesh(new THREE.ConeGeometry(0.055, 0.5 + (i % 3) * 0.16, 8),
      i % 3 === 0 ? MAT.bone : reed, Math.cos(a) * 0.46, 0.3, Math.sin(a) * 0.46);
    spike.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); crown.add(spike);
    if (i % 3 === 1) crown.add(sphere(0.07, sacMat, Math.cos(a) * 0.5, 0.12, Math.sin(a) * 0.5, 9, 7));
  }

  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  weak.castShadow = false; sacOuter.castShadow = false;
  // merge per animated joint (noMerge subtrees stay articulated)
  mergeByMaterial(P.toeL); mergeByMaterial(P.toeR);
  mergeByMaterial(P.ankleL); mergeByMaterial(P.ankleR);
  mergeByMaterial(P.kneeL); mergeByMaterial(P.kneeR);
  mergeByMaterial(P.hipL); mergeByMaterial(P.hipR);
  mergeByMaterial(P.weapon);
  mergeByMaterial(P.handL); mergeByMaterial(P.handR);
  mergeByMaterial(P.elbowL); mergeByMaterial(P.elbowR);
  mergeByMaterial(P.shoulderL); mergeByMaterial(P.shoulderR);
  mergeByMaterial(jaw); mergeByMaterial(throat);
  mergeByMaterial(torso); mergeByMaterial(head); mergeByMaterial(neck);

  const BASE = { hipL: 0.1, hipR: -0.1, shL: { x: -0.1, z: 0.38 }, shR: { x: -0.1, z: -0.38 },
    elL: -0.36, elR: -0.36, jaw: 0.08 };
  let lastT = null, walkPhase = 0, breathPhase = 0, swingPhase = 0, wasAttacking = false;
  let attackAmt = 0, phase2Amt = 0, deadAmt = 0;
  const ease = x => x * x * (3 - 2 * x);
  function update(t, state = {}) {
    const dt = lastT === null || t < lastT ? 0.016 : clamp(t - lastT, 0, 0.05);
    lastT = t;
    const speed = typeof state.speed === 'number' ? Math.max(0, state.speed) : 0;
    const attacking = state.attacking === true;
    const jumping = state.jumping === true;
    const jumpK = clamp(state.jumpK ?? 0, 0, 1);       // 0 takeoff .. 1 landing
    const crouch = clamp(state.crouch ?? 0, 0, 1);     // pre-hop crouch
    if (attacking && !wasAttacking) swingPhase = 0;
    wasAttacking = attacking;
    if (attacking) swingPhase = (swingPhase + dt / 0.9) % 1;
    const lerpAmt = (cur, target, rate) => cur + (target - cur) * Math.min(1, dt * rate);
    attackAmt = lerpAmt(attackAmt, attacking ? 1 : 0, 9);
    phase2Amt = lerpAmt(phase2Amt, state.phase2 ? 1 : 0, 2.2);
    deadAmt = lerpAmt(deadAmt, state.dead ? 1 : 0, 1.4);
    const dead = ease(deadAmt), alive = 1 - dead;
    walkPhase += dt * speed * 0.9 * alive;
    breathPhase += dt * (2.1 + phase2Amt * 1.5) * alive;
    const br = Math.sin(breathPhase);
    const walkAmp = clamp(speed / 2.6, 0, 1) * alive * (jumping ? 0 : 1);
    const sw = Math.sin(walkPhase), sw2 = Math.sin(walkPhase + Math.PI);
    const chopP = swingPhase;
    const chopV = (chopP < 0.4 ? -Math.sin(chopP / 0.4 * Math.PI / 2)
      : Math.sin((chopP - 0.4) / 0.6 * Math.PI)) * attackAmt * alive;
    // hop pose: crouch deep -> legs extend back in air -> tuck for landing
    const air = jumping ? Math.sin(jumpK * Math.PI) : 0;
    const extend = jumping ? clamp(1 - Math.abs(jumpK - 0.35) * 2.4, 0, 1) : 0;
    P.belly.scale.set(0.99 + br * 0.014 * alive, 1 + br * 0.009 * alive, 0.92 + br * 0.016 * alive);
    torso.position.y = br * 0.03 * alive + Math.abs(Math.cos(walkPhase)) * 0.1 * walkAmp
      - crouch * 0.34 * alive;
    torso.rotation.x = 0.1 + phase2Amt * 0.12 + Math.max(chopV, 0) * 0.3
      - Math.max(-chopV, 0) * 0.08 + crouch * 0.34 * alive - air * 0.3 * alive;
    torso.rotation.z = sw * 0.07 * walkAmp + br * 0.008 * alive;
    // exclusive death: flip onto BACK, belly up, limbs sprawl/twitch, sac deflates
    const twitch = dead > 0.4 && dead < 1 ? Math.sin(t * 22) * 0.08 * (1 - dead) : 0;
    body.rotation.x = -1.32 * dead + air * 0.16 * alive;
    body.position.y = 0.55 * dead + 0.04 * Math.max(Math.abs(sw), Math.abs(sw2)) * walkAmp
      - crouch * 0.22 * alive;
    const legFold = crouch * 0.95 + (jumping ? (1 - extend) * 0.7 : 0);
    P.hipL.rotation.set(sw * 0.5 * walkAmp - legFold * alive + extend * 0.85 * alive
      + dead * 0.55 + twitch, 0, BASE.hipL + dead * 0.42 + crouch * 0.18);
    P.hipR.rotation.set(sw2 * 0.5 * walkAmp - legFold * alive + extend * 0.85 * alive
      + dead * 0.42 - twitch, 0, BASE.hipR - dead * 0.46 - crouch * 0.18);
    P.kneeL.rotation.x = Math.max(0, -sw) * 0.7 * walkAmp + crouch * 1.25 * alive
      + (jumping ? (1 - extend) * 0.9 : 0) * alive + dead * 0.5;
    P.kneeR.rotation.x = Math.max(0, -sw2) * 0.7 * walkAmp + crouch * 1.25 * alive
      + (jumping ? (1 - extend) * 0.9 : 0) * alive + dead * 0.65;
    for (const [ankle, toe, sww] of [[P.ankleL, P.toeL, sw], [P.ankleR, P.toeR, sw2]]) {
      ankle.rotation.x = (0.3 * sww - 0.03) * walkAmp - crouch * 0.5 * alive
        + extend * 0.7 * alive - dead * 0.35;
      toe.rotation.x = -0.4 * Math.max(sww, 0) * walkAmp - crouch * 0.3 * alive + extend * 0.4 * alive;
    }
    P.shoulderL.rotation.set(
      BASE.shL.x + Math.sin(breathPhase + 0.6) * 0.07 * alive + sw2 * 0.45 * walkAmp
        - 0.9 * attackAmt * alive + air * 0.85 * alive + crouch * 0.5 * alive - dead * 1.4,
      0, BASE.shL.z + phase2Amt * 0.14 + air * 0.35 + dead * 1.0);
    P.shoulderR.rotation.set(
      BASE.shR.x + Math.sin(breathPhase) * 0.06 * alive + sw * 0.4 * walkAmp * (1 - attackAmt)
        + chopV * 1.9 + air * 0.7 * alive * (1 - attackAmt) + crouch * 0.45 * alive - dead * 1.55,
      0, BASE.shR.z - phase2Amt * 0.14 - air * 0.3 - dead * 1.0);
    P.elbowL.rotation.x = BASE.elL - 0.5 * attackAmt * alive + sw2 * 0.12 * walkAmp - air * 0.4;
    P.elbowR.rotation.x = BASE.elR + Math.max(chopV, 0) * 0.5 - Math.max(-chopV, 0) * 0.7 - air * 0.3;
    P.head.rotation.y = Math.sin(t * 0.45) * 0.13 * alive * (1 - attackAmt);
    P.head.rotation.x = 0.04 + Math.sin(t * 0.85) * 0.04 * alive + phase2Amt * 0.15
      + attackAmt * 0.16 * alive - air * 0.22 + crouch * 0.2 - dead * 0.3;
    // croak jaw + tongue flick on attack
    P.jaw.rotation.x = BASE.jaw + Math.max(br, 0) * 0.09 * alive
      + (attackAmt * 0.5 + phase2Amt * 0.2) * alive + dead * 0.6;
    P.tongue.scale.set(0.8, 0.32, 1.7 + attackAmt * 1.5 * alive);
    eyeMat.emissiveIntensity = alive * (2.3 + phase2Amt * 2.6 + attackAmt * 0.9
      + Math.sin(t * 7) * 0.5 * phase2Amt) + dead * 0.08;
    // throat sac inflates with breath/croak, swells huge when weak exposed,
    // deflates on death. Back sacs pulse with pressure.
    const exposed = state.weakExposed;
    const pressure = exposed ? 1 : 0.35 + phase2Amt * 0.4 + attackAmt * 0.25;
    const sacScale = (1 + Math.max(br, 0) * 0.16 + pressure * 0.22) * alive + dead * 0.32;
    P.throatSac.scale.set(1.05 * sacScale, 1.15 * sacScale, 0.85 * sacScale);
    P.throatSac.material.emissiveIntensity = (0.45 + pressure * 0.9) * alive + dead * 0.05;
    P.sacs.forEach((sac, i) => {
      const k = 1 + Math.sin(t * (2.6 + i * 0.5) + i * 1.7) * 0.07 * (0.4 + pressure);
      sac.scale.set(k, 0.9 * k, k);
    });
    const pulse = Math.sin(t * (4.6 + phase2Amt * 2.6));
    if (exposed === false) {
      weak.material.emissiveIntensity = 0.55 + pulse * 0.15;
      weak.scale.setScalar(0.9);
    } else {
      const boost = exposed === true ? 1.45 : 1;
      weak.material.emissiveIntensity = (2.3 + pulse * 0.95) * boost * alive + dead * 0.15;
      weak.scale.setScalar((1 + pulse * 0.11) * (exposed === true ? 1.25 : 1));
    }
  }
  update(0);
  return {
    group: root, parts: P, update, height: 5.9,
    weakLocal: new THREE.Vector3(0, 3.82, 1.1), // throat sac (body-scaled)
    hitSpheres: [
      { c: new THREE.Vector3(0, 5.2, 0.3), r: 0.66, part: 'head' },
      { c: new THREE.Vector3(0, 4.1, 0.3), r: 0.88, part: 'body' },
      { c: new THREE.Vector3(0, 3.05, 0.2), r: 1.12, part: 'body' },
      { c: new THREE.Vector3(-1.38, 3.75, 0.15), r: 0.52, part: 'body' },
      { c: new THREE.Vector3(1.38, 3.75, 0.15), r: 0.52, part: 'body' },
      { c: new THREE.Vector3(-0.62, 1.05, 0), r: 0.56, part: 'leg' },
      { c: new THREE.Vector3(0.62, 1.05, 0), r: 0.56, part: 'leg' },
    ],
  };
}
