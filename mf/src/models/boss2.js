// 咖啡博士 (Dr. Coffee) — MONSTER version, stage 2.
// Tall/narrow oppressive silhouette (~5.8 local, game scales 2.05x ≈ 11.9m,
// same size class as stage 1). Roasted coffee-bean torso with center crease,
// tattered doctor coat, brass roaster-drum chest with a pressure gauge whose
// glowing core is the weak point (chest, front), steam chimney stacks on the
// shoulders, portafilter tamper weapon, claw hand, bean necklace, sack apron.
// Exclusive death: slumps forward face-down, gauge needle spins, steam vents.
// update(t,{speed,attacking,phase2,dead,weakExposed}) mirrors boss.js.
import * as THREE from 'three';
import { MAT } from '../materials.js?v=20261215-0830';
import { mesh, sphere, capsule, cyl, torus, rbox, lathe, ell, group, mergeByMaterial } from './helpers.js?v=20261215-0830';

function beanTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#3a2113'; x.fillRect(0, 0, 256, 256);
  let seed = 987654;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 900; i++) { // roasted speckle / oil sheen blotches
    const r = 2 + rnd() * 9;
    x.fillStyle = rnd() < 0.5 ? `rgba(92,54,28,${0.12 + rnd() * 0.25})`
                              : `rgba(24,12,6,${0.15 + rnd() * 0.3})`;
    x.beginPath(); x.arc(rnd() * 256, rnd() * 256, r, 0, 7); x.fill();
  }
  for (let i = 0; i < 40; i++) { // cracks
    x.strokeStyle = `rgba(16,8,4,${0.35 + rnd() * 0.3})`; x.lineWidth = 1 + rnd() * 1.6;
    const sx = rnd() * 256, sy = rnd() * 256;
    x.beginPath(); x.moveTo(sx, sy);
    x.lineTo(sx + (rnd() - 0.5) * 46, sy + (rnd() - 0.5) * 46); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; return t;
}

export function buildBoss2() {
  const beanTex = beanTexture();
  const bean = new THREE.MeshStandardMaterial({ map: beanTex, roughness: 0.38,
    bumpMap: beanTex, bumpScale: 0.5, envMapIntensity: 0.55 });
  const beanDark = new THREE.MeshStandardMaterial({ map: beanTex, color: 0x9a7a5e,
    roughness: 0.45, envMapIntensity: 0.45 });
  const coat = new THREE.MeshStandardMaterial({ color: 0xcfc4ae, roughness: 0.92, envMapIntensity: 0.15 });
  const coatDark = new THREE.MeshStandardMaterial({ color: 0x8a7c64, roughness: 0.95, envMapIntensity: 0.12 });
  const brass = MAT.brass, copper = new THREE.MeshStandardMaterial({ color: 0x9a5c34,
    metalness: 0.85, roughness: 0.38, envMapIntensity: 0.7 });
  const iron = MAT.darkMetal, sack = new THREE.MeshStandardMaterial({ color: 0x8a6f4a,
    roughness: 0.98, envMapIntensity: 0.1 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x2a1400,
    emissive: 0xff9a18, emissiveIntensity: 2.4, roughness: 0.25 });
  const root = group(0, 0, 0);
  const body = group(0, 0, 0); root.add(body);
  body.scale.set(0.86, 1.18, 0.92); // tall + narrow, oppressive
  const P = { root, body, eyeMaterial: eyeMat };
  let seed = 24680;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lump = (parent, x, y, z, r, sx = 1, sy = 0.85, sz = 1, mat = beanDark) =>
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

  // ---------- legs: long bean shins + heavy roaster boots ----------
  for (const s of [-1, 1]) {
    const hip = group(0.46 * s, 1.72, 0); body.add(hip);
    const thigh = capsule(0.34, 0.62, beanDark, 0.05 * s, -0.42, 0);
    thigh.rotation.z = 0.08 * s; hip.add(thigh);
    lump(hip, 0.16 * s, -0.3, 0.14, 0.27, 1, 1.2, 1);
    const knee = group(0.06 * s, -0.88, 0.02); hip.add(knee);
    knee.add(capsule(0.24, 0.5, bean, 0, -0.34, 0));
    lump(knee, 0, -0.3, -0.16, 0.22, 0.9, 1.25, 0.9); // calf
    const ankle = group(0, -0.78, 0.03); knee.add(ankle);
    // boot: shaft, toe box, sole, heel, bean toes bursting through
    ankle.add(cyl(0.27, 0.3, 0.42, MAT.bootLeather, 0, 0.08, -0.02, 16));
    const toeBox = ell(sphere(0.3, MAT.bootLeather, 0, -0.1, 0.22, 16, 12), 0.95, 0.62, 1.5);
    ankle.add(toeBox);
    ankle.add(rbox(0.56, 0.11, 1.05, 0.04, MAT.bootSole, 0, -0.24, 0.18));
    ankle.add(rbox(0.5, 0.2, 0.3, 0.04, MAT.bootSole, 0, -0.2, -0.28));
    const toe = group(0, -0.16, 0.55); ankle.add(toe);
    for (let i = -1; i <= 1; i++) {
      const bt = ell(sphere(0.13, bean, i * 0.17, 0.02, 0.1, 12, 9), 0.85, 0.7, 1.25);
      bt.rotation.y = i * 0.25; toe.add(bt);
      tooth(toe, i * 0.17, -0.02, 0.3, 0.045, 0.2, false, 0).rotation.x = Math.PI / 2.3;
    }
    P[s < 0 ? 'hipL' : 'hipR'] = hip;
    P[s < 0 ? 'kneeL' : 'kneeR'] = knee;
    P[s < 0 ? 'ankleL' : 'ankleR'] = ankle;
    P[s < 0 ? 'toeL' : 'toeR'] = toe;
  }

  // ---------- torso: coffee-bean body + roaster drum chest + gauge ----------
  const torso = group(0, 0, 0); body.add(torso); P.torso = torso;
  const belly = lathe([[0.02, 1.55], [0.62, 1.66], [0.92, 2.05], [1.0, 2.6],
    [0.94, 3.15], [0.72, 3.62], [0.4, 3.92], [0.02, 4.02]], bean, 0, 0, 0.02, 30);
  belly.userData.noMerge = true; torso.add(belly); P.belly = belly;
  // bean center crease down the front (dark groove tube)
  tube(torso, [[0, 3.85, 0.62], [0.06, 3.3, 0.95], [-0.05, 2.7, 1.02],
    [0.05, 2.1, 0.92], [0, 1.7, 0.6]], 0.075, MAT.crackDark, 32);
  for (let i = 0; i < 16; i++) { // roasted lumps / cracks
    const a = rnd() * Math.PI * 2, y = 1.9 + rnd() * 1.8;
    lump(torso, Math.sin(a) * 0.88, y, Math.cos(a) * 0.82, 0.13 + rnd() * 0.17);
  }
  // tattered doctor coat: two open panels + tails + collar
  for (const s of [-1, 1]) {
    const panel = ell(capsule(0.34, 1.5, coat, 0.78 * s, 2.75, 0.42), 0.55, 1, 1.15);
    panel.rotation.z = 0.16 * s; panel.rotation.x = 0.08; torso.add(panel);
    const tail = ell(cyl(0.3, 0.02, 1.35, coatDark, 0.62 * s, 1.55, -0.55, 10), 1.15, 1, 0.4);
    tail.rotation.x = -0.22; torso.add(tail);
    const lapel = ell(capsule(0.16, 0.55, coat, 0.42 * s, 3.72, 0.58), 0.6, 1, 1);
    lapel.rotation.z = 0.5 * s; torso.add(lapel);
    // coat buttons + pocket with beans
    for (let i = 0; i < 3; i++)
      torso.add(sphere(0.055, brass, 0.66 * s, 3.3 - i * 0.42, 0.78, 10, 8));
  }
  // sack apron front with stenciled beans spilling
  const apron = ell(capsule(0.55, 0.9, sack, 0, 2.05, 0.78), 1.15, 1, 0.42);
  torso.add(apron);
  for (let i = 0; i < 9; i++) {
    const b = ell(sphere(0.11, bean, (rnd() - 0.5) * 0.8, 1.62 + rnd() * 0.25, 1.02, 10, 8), 0.8, 0.62, 1.2);
    b.rotation.set(rnd(), rnd() * 3, 0); torso.add(b);
  }
  // roaster drum chest plate (brass-rimmed cylinder) + pressure gauge weak point
  const drum = cyl(0.62, 0.62, 0.34, copper, 0, 3.42, 0.72, 28);
  drum.rotation.x = Math.PI / 2; torso.add(drum);
  const drumRim = torus(0.62, 0.07, brass, 0, 3.42, 0.9); torso.add(drumRim);
  for (let i = 0; i < 8; i++) { // drum bolts
    const a = i / 8 * Math.PI * 2;
    torso.add(sphere(0.05, iron, Math.cos(a) * 0.55, 3.42 + Math.sin(a) * 0.55, 0.92, 8, 6));
  }
  const gauge = group(0, 3.42, 0.95); torso.add(gauge); P.gauge = gauge;
  const dial = cyl(0.4, 0.4, 0.09, new THREE.MeshStandardMaterial({ color: 0xf2e8d2,
    roughness: 0.35, envMapIntensity: 0.4 }), 0, 0, 0, 28);
  dial.rotation.x = Math.PI / 2; gauge.add(dial);
  gauge.add(torus(0.4, 0.055, brass, 0, 0, 0.05));
  for (let i = 0; i <= 6; i++) { // dial ticks, red zone at top right
    const a = Math.PI * 0.75 - i / 6 * Math.PI * 1.5;
    const tick = rbox(0.035, 0.11, 0.02, 0.008,
      new THREE.MeshStandardMaterial({ color: i >= 5 ? 0xb02318 : 0x2a2018, roughness: 0.6 }),
      Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.055);
    tick.rotation.z = a - Math.PI / 2; gauge.add(tick);
  }
  const needle = group(0, 0, 0.07); gauge.add(needle); P.needle = needle;
  const needleMesh = rbox(0.035, 0.3, 0.02, 0.008,
    new THREE.MeshStandardMaterial({ color: 0xb02318, roughness: 0.4 }), 0, 0.11, 0);
  needle.add(needleMesh);
  const weak = sphere(0.16, MAT.weakCore.clone(), 0, 0, 0.1, 20, 14);
  weak.castShadow = false; weak.userData.noMerge = true; gauge.add(weak);
  P.weakCore = weak;
  // stethoscope: tube around neck to chest disc
  tube(torso, [[-0.34, 4.06, 0.3], [-0.52, 3.7, 0.62], [-0.4, 3.25, 0.88],
    [-0.12, 3.05, 0.95]], 0.045, MAT.crackDark, 28);
  const chestPiece = cyl(0.13, 0.13, 0.06, brass, -0.1, 3.02, 0.98, 18);
  chestPiece.rotation.x = Math.PI / 2; torso.add(chestPiece);
  // bean necklace
  for (let i = 0; i < 11; i++) {
    const a = (i / 10 - 0.5) * 1.9;
    const b = ell(sphere(0.12, i % 2 ? bean : beanDark,
      Math.sin(a) * 0.72, 3.98 - Math.cos(a) * 0.34 + 0.34, 0.55 + Math.cos(a) * 0.28, 10, 8),
      0.8, 0.65, 1.2);
    b.rotation.y = a; torso.add(b);
  }
  // shoulder steam chimneys (exclusive silhouette) + pipes to drum
  P.vents = [];
  for (const s of [-1, 1]) {
    const stack = group(0.98 * s, 4.05, -0.28); torso.add(stack);
    stack.add(cyl(0.17, 0.24, 0.95, copper, 0, 0.45, 0, 16));
    const stackRing = torus(0.2, 0.05, brass, 0, 0.95, 0); stackRing.rotation.x = Math.PI/2; stack.add(stackRing);
    const cap = mesh(new THREE.ConeGeometry(0.3, 0.28, 16), iron, 0, 1.12, 0);
    stack.add(cap); P.vents.push(cap);
    tube(torso, [[0.95 * s, 3.85, -0.25], [0.8 * s, 3.55, 0.25], [0.45 * s, 3.42, 0.66]],
      0.07, copper, 20);
  }

  // ---------- arms: long, coat sleeves, claw + portafilter tamper ----------
  for (const s of [-1, 1]) {
    const shoulder = group(1.02 * s, 3.78, 0); torso.add(shoulder);
    lump(shoulder, 0.1 * s, 0.05, 0, 0.42, 1, 0.9, 1, beanDark);
    const upper = capsule(0.27, 0.62, coat, 0.14 * s, -0.42, 0);
    upper.rotation.z = 0.14 * s; shoulder.add(upper);
    const elbow = group(0.24 * s, -0.88, 0.02); shoulder.add(elbow);
    elbow.add(capsule(0.22, 0.58, bean, 0.04 * s, -0.4, 0));
    lump(elbow, 0.1 * s, -0.35, 0.1, 0.2);
    const hand = group(0.08 * s, -0.86, 0.05); elbow.add(hand);
    hand.add(ell(sphere(0.26, beanDark, 0, -0.05, 0.02, 14, 10), 0.9, 1.1, 0.95));
    for (let i = 0; i < 4; i++) { // claw fingers
      const fx = (i - 1.5) * 0.13;
      const fing = capsule(0.055, 0.24, beanDark, fx, -0.32, 0.06);
      fing.rotation.x = 0.5; hand.add(fing);
      tooth(hand, fx, -0.52, 0.18, 0.04, 0.24, true, 0).rotation.x = 0.7;
    }
    if (s > 0) { // portafilter tamper weapon in right hand
      const pf = group(0, -0.18, 0.12); pf.rotation.x = 0.9; hand.add(pf);
      pf.add(cyl(0.3, 0.24, 0.22, brass, 0, 0.1, 0, 20));       // basket head
      pf.add(cyl(0.34, 0.34, 0.07, iron, 0, 0.24, 0, 20));      // rim
      const handle = cyl(0.07, 0.09, 0.85, MAT.leather, 0, -0.42, 0, 12);
      pf.add(handle);
      pf.add(sphere(0.11, brass, 0, -0.88, 0, 12, 9));
      for (const dx of [-0.12, 0.12]) { // spouts
        const sp = cyl(0.035, 0.05, 0.22, brass, dx, -0.08, 0.1, 8);
        sp.rotation.x = 0.5; pf.add(sp);
      }
      P.weapon = pf;
    }
    P[s < 0 ? 'shoulderL' : 'shoulderR'] = shoulder;
    P[s < 0 ? 'elbowL' : 'elbowR'] = elbow;
    P[s < 0 ? 'handL' : 'handR'] = hand;
  }

  // ---------- head: bean skull, amber eyes, fangs, cup hat, glasses ----------
  const neck = group(0, 4.02, 0.05); torso.add(neck); P.neck = neck;
  neck.add(capsule(0.3, 0.3, beanDark, 0, 0.12, 0));
  const head = group(0, 0.42, 0.08); neck.add(head); P.head = head;
  const skull = ell(sphere(0.62, bean, 0, 0.28, 0, 24, 18), 0.88, 1.18, 0.95);
  head.add(skull);
  tube(head, [[0, 0.95, 0.3], [0.05, 0.62, 0.56], [-0.04, 0.3, 0.6], [0, 0.02, 0.52]],
    0.05, MAT.crackDark, 20); // head bean crease
  lump(head, -0.42, 0.1, 0.28, 0.24); lump(head, 0.42, 0.1, 0.28, 0.24); // cheeks
  const brow = ell(sphere(0.5, beanDark, 0, 0.58, 0.38, 18, 12), 1.05, 0.42, 0.6);
  head.add(brow);
  for (const s of [-1, 1]) {
    head.add(sphere(0.13, MAT.socketDark, 0.24 * s, 0.42, 0.5, 14, 10));
    const eye = sphere(0.085, eyeMat, 0.24 * s, 0.42, 0.58, 14, 10);
    eye.castShadow = false; head.add(eye);
    // round doctor glasses
    const lens = torus(0.19, 0.025, brass, 0.24 * s, 0.42, 0.62);
    head.add(lens);
    const temple = cyl(0.02, 0.02, 0.55, brass, 0.48 * s, 0.48, 0.35, 6);
    temple.rotation.x = Math.PI / 2.2; head.add(temple);
  }
  const bridge = cyl(0.02, 0.02, 0.2, brass, 0, 0.46, 0.62, 6);
  bridge.rotation.z = Math.PI / 2; head.add(bridge);
  // nose: bean sprout
  head.add(ell(sphere(0.13, beanDark, 0, 0.2, 0.6, 12, 9), 0.8, 1.15, 0.9));
  // jaw with fangs + tongue
  const jaw = group(0, -0.08, 0.12); head.add(jaw); P.jaw = jaw;
  jaw.add(ell(sphere(0.42, beanDark, 0, -0.14, 0.18, 18, 12), 0.95, 0.55, 1.05));
  jaw.add(ell(sphere(0.3, MAT.mouthDark, 0, 0.02, 0.3, 14, 10), 0.9, 0.4, 0.9));
  jaw.add(ell(sphere(0.2, MAT.tongue, 0, -0.04, 0.42, 12, 9), 0.85, 0.35, 1.3));
  for (let i = 0; i < 6; i++) {
    const fx = (i - 2.5) * 0.13;
    tooth(head, fx, 0.02, 0.52, 0.045, i % 2 ? 0.3 : 0.2, true, (i - 2.5) * 0.06);
    tooth(jaw, fx * 0.9, 0.1, 0.48, 0.04, 0.18, false, 0);
  }
  tooth(head, -0.42, 0.05, 0.42, 0.07, 0.48, true, 0.18);  // tusks
  tooth(head, 0.42, 0.05, 0.42, 0.07, 0.48, true, -0.18);
  // espresso cup hat, tilted, coffee surface + steam curl
  const cup = group(0.18, 1.02, -0.05); cup.rotation.z = -0.16; head.add(cup);
  cup.add(lathe([[0.02, 0], [0.3, 0.02], [0.42, 0.16], [0.46, 0.42], [0.48, 0.5]],
    new THREE.MeshStandardMaterial({ color: 0xe8e0ce, roughness: 0.3, envMapIntensity: 0.5 }), 0, 0, 0, 24));
  const coffeeTop = cyl(0.43, 0.43, 0.03, new THREE.MeshStandardMaterial({ color: 0x2a1608,
    roughness: 0.15, envMapIntensity: 0.7 }), 0, 0.47, 0, 24);
  cup.add(coffeeTop);
  const cupHandle = torus(0.2, 0.045, cup.children[0].material, 0.52, 0.26, 0, Math.PI);
  cupHandle.rotation.z = -Math.PI / 2; cup.add(cupHandle);
  // wild hair tufts (dark roast strands)
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 2.2;
    const tuft = mesh(new THREE.ConeGeometry(0.09, 0.55 + rnd() * 0.3, 8), MAT.crackDark,
      Math.sin(a) * 0.5, 0.92, -Math.cos(a) * 0.32);
    tuft.rotation.z = -Math.sin(a) * 0.7; tuft.rotation.x = -0.35; head.add(tuft);
  }

  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  weak.castShadow = false;
  mergeByMaterial(torso); mergeByMaterial(head); mergeByMaterial(neck);

  const BASE = { hipL: 0.05, hipR: -0.05, shL: { x: -0.08, z: 0.34 }, shR: { x: -0.08, z: -0.34 },
    elL: -0.32, elR: -0.32, jaw: 0.06 };
  let lastT = null, walkPhase = 0, breathPhase = 0, swingPhase = 0, wasAttacking = false;
  let attackAmt = 0, phase2Amt = 0, deadAmt = 0;
  const ease = x => x * x * (3 - 2 * x);
  function update(t, state = {}) {
    const dt = lastT === null || t < lastT ? 0.016 : clamp(t - lastT, 0, 0.05);
    lastT = t;
    const speed = typeof state.speed === 'number' ? Math.max(0, state.speed) : 0;
    const attacking = state.attacking === true;
    if (attacking && !wasAttacking) swingPhase = 0;
    wasAttacking = attacking;
    if (attacking) swingPhase = (swingPhase + dt / 0.9) % 1;
    const lerpAmt = (cur, target, rate) => cur + (target - cur) * Math.min(1, dt * rate);
    attackAmt = lerpAmt(attackAmt, attacking ? 1 : 0, 9);
    phase2Amt = lerpAmt(phase2Amt, state.phase2 ? 1 : 0, 2.2);
    deadAmt = lerpAmt(deadAmt, state.dead ? 1 : 0, 1.5);
    const dead = ease(deadAmt), alive = 1 - dead;
    walkPhase += dt * speed * 0.95 * alive; // stride matched to move speed
    breathPhase += dt * (1.9 + phase2Amt * 1.3) * alive;
    const br = Math.sin(breathPhase);
    const walkAmp = clamp(speed / 2.6, 0, 1) * alive;
    const sw = Math.sin(walkPhase), sw2 = Math.sin(walkPhase + Math.PI);
    // tamper chop: raise high then slam down
    const chopP = swingPhase;
    const chopV = (chopP < 0.4 ? -Math.sin(chopP / 0.4 * Math.PI / 2)
      : Math.sin((chopP - 0.4) / 0.6 * Math.PI)) * attackAmt * alive;
    P.belly.scale.set(0.99 + br * 0.012 * alive, 1 + br * 0.008 * alive, 0.92 + br * 0.014 * alive);
    torso.position.y = br * 0.03 * alive + Math.abs(Math.cos(walkPhase)) * 0.12 * walkAmp;
    torso.rotation.x = 0.07 + phase2Amt * 0.12 + Math.max(chopV, 0) * 0.28 - Math.max(-chopV, 0) * 0.08;
    torso.rotation.z = sw * 0.08 * walkAmp + br * 0.008 * alive;
    // exclusive death: slump FORWARD face-down, arms sprawl, gauge spins
    body.rotation.x = 1.28 * dead;
    body.position.y = 0.12 * dead + 0.04 * Math.max(Math.abs(sw), Math.abs(sw2)) * walkAmp;
    P.hipL.rotation.set(sw * 0.55 * walkAmp - dead * 0.35, 0, BASE.hipL + dead * 0.3);
    P.hipR.rotation.set(sw2 * 0.55 * walkAmp - dead * 0.2, 0, BASE.hipR - dead * 0.34);
    P.kneeL.rotation.x = Math.max(0, -sw) * 0.7 * walkAmp + dead * 0.25;
    P.kneeR.rotation.x = Math.max(0, -sw2) * 0.7 * walkAmp + dead * 0.4;
    for (const [ankle, toe, sww] of [[P.ankleL, P.toeL, sw], [P.ankleR, P.toeR, sw2]]) {
      ankle.rotation.x = (0.32 * sww - 0.03) * walkAmp - dead * 0.3;
      toe.rotation.x = -0.4 * Math.max(sww, 0) * walkAmp;
    }
    P.shoulderL.rotation.set(
      BASE.shL.x + Math.sin(breathPhase + 0.6) * 0.07 * alive + sw2 * 0.5 * walkAmp
        - 0.85 * attackAmt * alive - dead * 1.5,
      0, BASE.shL.z + phase2Amt * 0.12 + dead * 0.9);
    P.shoulderR.rotation.set(
      BASE.shR.x + Math.sin(breathPhase) * 0.06 * alive + sw * 0.42 * walkAmp * (1 - attackAmt)
        + chopV * 1.9 - dead * 1.7,
      0, BASE.shR.z - phase2Amt * 0.12 - dead * 0.9);
    P.elbowL.rotation.x = BASE.elL - 0.5 * attackAmt * alive + sw2 * 0.12 * walkAmp;
    P.elbowR.rotation.x = BASE.elR + Math.max(chopV, 0) * 0.5 - Math.max(-chopV, 0) * 0.7;
    P.head.rotation.y = Math.sin(t * 0.5) * 0.14 * alive * (1 - attackAmt);
    P.head.rotation.x = 0.05 + Math.sin(t * 0.9) * 0.04 * alive + phase2Amt * 0.16
      + attackAmt * 0.14 * alive + dead * 0.35;
    P.jaw.rotation.x = BASE.jaw + Math.max(br, 0) * 0.06 * alive
      + (attackAmt * 0.4 + phase2Amt * 0.18) * alive + dead * 0.55;
    eyeMat.emissiveIntensity = alive * (2.3 + phase2Amt * 2.6 + attackAmt * 0.9
      + Math.sin(t * 7) * 0.5 * phase2Amt) + dead * 0.1;
    // gauge needle: trembles with pressure, redlines in phase2, spins on death
    const pressure = state.weakExposed ? 1 : 0.35 + phase2Amt * 0.4 + attackAmt * 0.2;
    P.needle.rotation.z = dead > 0.05 ? t * 9 * dead
      : (0.75 - pressure * 1.5) * Math.PI * 0.75 + Math.sin(t * 13) * 0.05 * (0.4 + pressure);
    // steam vent caps bob with pressure
    P.vents.forEach((cap, i) => {
      cap.position.y = 1.12 + Math.max(0, Math.sin(t * (3.2 + i) + i * 2)) * 0.07 * (0.4 + pressure);
      cap.rotation.z = Math.sin(t * 5 + i * 3) * 0.12 * pressure;
    });
    const exposed = state.weakExposed;
    const pulse = Math.sin(t * (4.6 + phase2Amt * 2.6));
    if (exposed === false) {
      weak.material.emissiveIntensity = 0.5 + pulse * 0.15;
      weak.scale.setScalar(0.9);
    } else {
      const boost = exposed === true ? 1.4 : 1;
      weak.material.emissiveIntensity = (2.2 + pulse * 0.9) * boost * alive + dead * 0.2;
      weak.scale.setScalar((1 + pulse * 0.1) * (exposed === true ? 1.2 : 1));
    }
  }
  update(0);
  return {
    group: root, parts: P, update, height: 5.85,
    weakLocal: new THREE.Vector3(0, 4.04, 1.05), // chest gauge (body-scaled)
    hitSpheres: [
      { c: new THREE.Vector3(0, 5.15, 0.25), r: 0.62, part: 'head' },
      { c: new THREE.Vector3(0, 4.05, 0.3), r: 0.85, part: 'body' },
      { c: new THREE.Vector3(0, 3.05, 0.2), r: 1.1, part: 'body' },
      { c: new THREE.Vector3(-1.35, 3.7, 0.15), r: 0.5, part: 'body' },
      { c: new THREE.Vector3(1.35, 3.7, 0.15), r: 0.5, part: 'body' },
      { c: new THREE.Vector3(-0.55, 1.05, 0), r: 0.52, part: 'leg' },
      { c: new THREE.Vector3(0.55, 1.05, 0), r: 0.52, part: 'leg' },
    ],
  };
}
