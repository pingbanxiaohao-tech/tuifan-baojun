// 咖啡博士 (Dr. Coffee) — MONSTER version, stage 2.
// Tall/narrow oppressive silhouette (~5.8 local, game scales 2.05x ≈ 11.9m,
// same size class as stage 1). Roasted coffee-bean torso with center crease,
// tattered doctor coat, brass roaster-drum chest with a pressure gauge whose
// glowing core is the weak point (chest, front), steam chimney stacks on the
// shoulders, portafilter tamper weapon, claw hand, bean necklace, sack apron.
// Exclusive death: slumps forward face-down, gauge needle spins, steam vents.
// update(t,{speed,attacking,phase2,dead,weakExposed}) mirrors boss.js.
import * as THREE from 'three';
import { MAT, normalFromTex } from '../materials.js?v=20261227-1509';
import { mesh, sphere, capsule, cyl, torus, rbox, lathe, ell, group, mergeByMaterial, grimify, scarSlash, muscle, fold, vein, stitches, rivets, tufts, bakeVertexAO, remergeJoints } from './helpers.js?v=20261227-1509';

function beanTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'); x.scale(2, 2); // 3A phase2: 512 canvas
  x.fillStyle = '#2c180a'; x.fillRect(0, 0, 256, 256); // roast-brown base
  let seed = 987654;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // packed roasted coffee beans: oval body + dark center crease + oil sheen
  for (let i = 0; i < 150; i++) {
    const bx = rnd() * 256, by = rnd() * 256, r = 13 + rnd() * 15, a = rnd() * Math.PI;
    const tone = rnd();
    x.save(); x.translate(bx, by); x.rotate(a);
    x.fillStyle = tone < 0.4 ? '#3a2010' : tone < 0.75 ? '#472814' : '#543218';
    x.beginPath(); x.ellipse(0, 0, r * 0.72, r, 0, 0, 7); x.fill();
    x.strokeStyle = 'rgba(28,14,6,0.85)'; x.lineWidth = 2.6;   // center crease
    x.beginPath(); x.moveTo(0, -r * 0.92);
    x.quadraticCurveTo(r * 0.22, 0, 0, r * 0.92); x.stroke();
    x.fillStyle = 'rgba(255,214,150,0.20)';                    // oily highlight
    x.beginPath(); x.ellipse(-r * 0.3, -r * 0.35, r * 0.2, r * 0.42, 0.4, 0, 7); x.fill();
    x.restore();
  }
  for (let i = 0; i < 260; i++) { // roast speckle / chaff
    x.fillStyle = rnd() < 0.5 ? `rgba(150,96,50,${0.12 + rnd() * 0.25})`
                              : `rgba(30,16,8,${0.15 + rnd() * 0.3})`;
    x.beginPath(); x.arc(rnd() * 256, rnd() * 256, 1.5 + rnd() * 4, 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; return t;
}

export function buildBoss2() {
  const beanTex = beanTexture();
  const bean = new THREE.MeshStandardMaterial({ map: beanTex, roughness: 0.38,
    normalMap: normalFromTex(beanTex), normalScale: new THREE.Vector2(0.57, 0.57), envMapIntensity: 0.55 });
  const beanDark = new THREE.MeshStandardMaterial({ map: beanTex, color: 0x9a7a5e,
    roughness: 0.45, envMapIntensity: 0.45 });
  const coat = new THREE.MeshStandardMaterial({ color: 0x6a5f4c, roughness: 0.92, envMapIntensity: 0.15 });
  const coatDark = new THREE.MeshStandardMaterial({ color: 0x453b2e, roughness: 0.95, envMapIntensity: 0.12 });
  const brass = MAT.brass, copper = new THREE.MeshStandardMaterial({ color: 0x9a5c34,
    metalness: 0.85, roughness: 0.38, envMapIntensity: 0.7 });
  const iron = MAT.darkMetal, sack = new THREE.MeshStandardMaterial({ color: 0x55432c,
    roughness: 0.98, envMapIntensity: 0.1 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x2a1400,
    emissive: 0xff9a18, emissiveIntensity: 2.4, roughness: 0.25 });
  const root = group(0, 0, 0);
  const body = group(0, 0, 0); root.add(body);
  body.scale.set(0.99, 1.18, 0.96); // tall, bean-broad, oppressive
  const P = { root, body, eyeMaterial: eyeMat };
  let seed = 24680;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lump = (parent, x, y, z, r, sx = 1, sy = 0.85, sz = 1, mat = beanDark) =>
    parent.add(ell(sphere(r, mat, x, y, z, 16, 11), sx, sy, sz));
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
    const panel = ell(capsule(0.34, 1.5, coat, 0.94 * s, 2.75, 0.3), 0.48, 1, 1.1);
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
  const apron = ell(capsule(0.48, 0.72, sack, 0, 1.88, 0.8), 1.05, 1, 0.4);
  torso.add(apron);
  for (let i = 0; i < 9; i++) {
    const b = ell(sphere(0.11, bean, (rnd() - 0.5) * 0.8, 1.62 + rnd() * 0.25, 1.02, 10, 8), 0.8, 0.62, 1.2);
    b.rotation.set(rnd(), rnd() * 3, 0); torso.add(b);
  }
  // roaster drum chest plate (brass-rimmed cylinder) + pressure gauge weak point
  const drum = cyl(0.8, 0.8, 0.38, copper, 0, 3.42, 0.66, 28);
  drum.rotation.x = Math.PI / 2; torso.add(drum);
  const drumRim = torus(0.8, 0.085, brass, 0, 3.42, 0.86); torso.add(drumRim);
  for (let i = 0; i < 8; i++) { // drum bolts
    const a = i / 8 * Math.PI * 2;
    torso.add(sphere(0.06, iron, Math.cos(a) * 0.72, 3.42 + Math.sin(a) * 0.72, 0.88, 8, 6));
  }
  const gauge = group(0, 3.42, 0.92); torso.add(gauge); P.gauge = gauge;
  const dial = cyl(0.55, 0.55, 0.1, new THREE.MeshStandardMaterial({ color: 0x8f7f63,
    roughness: 0.35, envMapIntensity: 0.4 }), 0, 0, 0, 28);
  dial.rotation.x = Math.PI / 2; gauge.add(dial);
  gauge.add(torus(0.55, 0.07, brass, 0, 0, 0.05));
  for (let i = 0; i <= 6; i++) { // dial ticks, red zone at top right
    const a = Math.PI * 0.75 - i / 6 * Math.PI * 1.5;
    const tick = rbox(0.035, 0.11, 0.02, 0.008,
      new THREE.MeshStandardMaterial({ color: i >= 5 ? 0xb02318 : 0x2a2018, roughness: 0.6 }),
      Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.06);
    tick.rotation.z = a - Math.PI / 2; gauge.add(tick);
  }
  const needle = group(0, 0, 0.07); gauge.add(needle); P.needle = needle;
  const needleMesh = rbox(0.045, 0.42, 0.02, 0.008,
    new THREE.MeshStandardMaterial({ color: 0xb02318, roughness: 0.4 }), 0, 0.15, 0);
  needle.add(needleMesh);
  const weak = sphere(0.23, MAT.weakCore.clone(), 0, 0, 0.12, 20, 14);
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
  const cup = group(0.2, 1.0, -0.05); cup.rotation.z = -0.16; cup.scale.setScalar(1.45); head.add(cup); P.cup = cup;
  cup.add(lathe([[0.02, 0], [0.3, 0.02], [0.42, 0.16], [0.46, 0.42], [0.48, 0.5]],
    new THREE.MeshStandardMaterial({ color: 0x7d7060, roughness: 0.3, envMapIntensity: 0.5 }), 0, 0, 0, 24));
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

  // ---- 香烟：嘴角巨型香烟，烟头火光 + 灰烟（咖啡与香烟主题）----
  const cig = group(0.52, 4.4, 0.92); cig.rotation.set(0.35, -0.3, 1.95); cig.scale.setScalar(2.3); torso.add(cig);
  cig.add(cyl(0.075, 0.075, 0.85, new THREE.MeshStandardMaterial({ color: 0x8f8474, roughness: 0.6 }), 0, 0.1, 0, 12));
  cig.add(cyl(0.078, 0.078, 0.3, new THREE.MeshStandardMaterial({ color: 0xd88a3a, roughness: 0.55 }), 0, -0.42, 0, 12)); // 滤嘴
  cig.add(cyl(0.076, 0.07, 0.16, new THREE.MeshStandardMaterial({ color: 0x8a8a8a, roughness: 0.95 }), 0, 0.6, 0, 12)); // 烟灰
  const ember = sphere(0.085, new THREE.MeshStandardMaterial({ color: 0x3a1400,
    emissive: 0xff5a08, emissiveIntensity: 3.2, roughness: 0.4 }), 0, 0.7, 0, 12, 9);
  ember.castShadow = false; ember.userData.noMerge = true; cig.add(ember); P.ember = ember;
  // ---- coffee theme boost: steam, moka pot, bean clusters, crema ----
  const steamMat = new THREE.MeshStandardMaterial({ color: 0x8a8d90, roughness: 1,
    transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 0.1 });
  P.steam = [];
  const steamAt = (x0, y0, z0, n, spread) => {
    for (let i = 0; i < n; i++) {
      const puff = ell(sphere(0.16 + i * 0.05, steamMat, x0, y0 + i * 0.3, z0, 12, 9),
        1.25, 0.8, 1.25);
      puff.castShadow = false; puff.userData.noMerge = true;
      puff.userData.base = { x: x0, y: y0, z: z0, k: i / n, spread };
      torso.add(puff); P.steam.push(puff);
    }
  };
  steamAt(-0.98, 5.35, -0.28, 5, 0.16);   // left chimney steam
  steamAt(0.98, 5.35, -0.28, 5, 0.16);    // right chimney steam
  steamAt(0.2, 6.05, 0.0, 4, 0.1);        // cup-hat steam curl
  steamAt(1.55, 4.35, 1.15, 5, 0.2);      // 香烟灰烟缭绕
  // moka pot strapped on the left shoulder (silver octagon pot)
  const moka = group(-1.18, 4.28, -0.42); moka.rotation.z = 0.18; torso.add(moka);
  const steel = new THREE.MeshStandardMaterial({ color: 0x767c84, metalness: 0.9,
    roughness: 0.3, envMapIntensity: 0.85 });
  moka.add(cyl(0.3, 0.38, 0.5, steel, 0, -0.28, 0, 8));          // boiler base
  moka.add(cyl(0.4, 0.4, 0.1, MAT.darkMetal, 0, 0.0, 0, 8));     // gasket band
  moka.add(cyl(0.34, 0.42, 0.55, steel, 0, 0.32, 0, 8));         // top chamber
  moka.add(mesh(new THREE.ConeGeometry(0.36, 0.22, 8), steel, 0, 0.7, 0)); // lid
  moka.add(sphere(0.09, MAT.crackDark, 0, 0.86, 0, 10, 8));      // lid knob
  const spout = cyl(0.07, 0.11, 0.42, steel, -0.42, 0.42, 0, 8);
  spout.rotation.z = 0.9; moka.add(spout);
  tube(moka, [[0.38, 0.5, 0], [0.66, 0.3, 0], [0.62, -0.15, 0], [0.4, -0.35, 0]],
    0.055, MAT.crackDark, 16);                                    // handle
  // roasted bean clusters bursting from shoulders/arms
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const b = ell(sphere(0.13 + rnd() * 0.06, i % 2 ? bean : beanDark,
      (0.95 + rnd() * 0.35) * s, 3.95 + rnd() * 0.4, (rnd() - 0.5) * 0.7, 10, 8),
      0.8, 0.65, 1.25);
    b.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); torso.add(b);
  }
  // crema swirl disc on the drum face around the gauge
  const crema = cyl(0.72, 0.72, 0.03, new THREE.MeshStandardMaterial({ color: 0x8a5426,
    roughness: 0.18, envMapIntensity: 0.75 }), 0, 3.42, 0.84, 28);
  crema.rotation.x = Math.PI / 2; torso.add(crema);

  // 去卡通: scarred face, heavier angled brows, bone spikes, torn coat gouges
  scarSlash(head, -0.34, 0.18, 0.52, 0.36, -0.55);
  scarSlash(torso, 0.78, 2.35, 0.72, 0.45, 0.8);
  for (const s of [-1, 1]) {
    const brow2 = ell(sphere(0.24, beanDark, 0.25 * s, 0.56, 0.5, 13, 9), 1.3, 0.42, 0.6);
    brow2.rotation.z = -0.5 * s; head.add(brow2);
    for (let i = 0; i < 3; i++)
      tooth(torso, (1.05 + i * 0.14) * s, 4.05 - i * 0.16, -0.5 + i * 0.12,
        0.06, 0.5 - i * 0.08, false, -0.8 * s).rotation.x = -0.45;
  }

  // ---- phase 3 detail: roaster rivets, coat seams, bean-muscle arms ----
  for (const [sh, el, s] of [[P.shoulderL, P.elbowL, -1], [P.shoulderR, P.elbowR, 1]]) {
    const up = muscle(0.23, 0.5, coat, 0.15 * s, -0.44, 0.08); up.rotation.z = 0.13 * s; sh.add(up);
    const fo = muscle(0.19, 0.44, bean, 0.06 * s, -0.38, 0.10); el.add(fo);
    vein(el, [[0.02 * s, -0.12, 0.24], [0.12 * s, -0.40, 0.26], [0.06 * s, -0.66, 0.20]], 0.016, MAT.crackDark);
    fold(sh, 0.16 * s, -0.80, 0.22, 0.20, 0.04, coatDark, { rz: 2.8, arc: 2.1 }); // sleeve bunching
    stitches(torso, 0.94 * s, 2.78, 0.72, 7, 0.16, coatDark, { rz: Math.PI / 2, len: 0.09 });
    vein(torso, [[0.92 * s, 3.95, -0.10], [0.84 * s, 3.62, 0.34], [0.52 * s, 3.46, 0.72]], 0.045, copper); // steam pipe
    rivets(torso, brass, { x: 0.98 * s, y: 4.32, z: -0.02, n: 3, r: 0.04, dy: 0.22, dx: 0 });
  }
  rivets(P.gauge, iron, { x: 0, y: 0, z: 0.10, n: 10, r: 0.035, R: 0.50, a0: 0, a1: Math.PI * 2 }); // gauge bezel bolts (weak core untouched)
  rivets(torso, iron, { x: 0, y: 3.42, z: 0.92, n: 12, r: 0.045, R: 0.74, a0: 0.26, a1: Math.PI * 2 + 0.26 });
  fold(head, 0, 0.66, 0.42, 0.34, 0.045, beanDark, { rz: 2.85, arc: 2.6 }); // forehead crease
  for (const s of [-1, 1]) {
    fold(head, 0.34 * s, -0.02, 0.44, 0.18, 0.038, beanDark, { rz: s > 0 ? 2.5 : 0.6, arc: 2.0 }); // cheek fold
    head.add(ell(sphere(0.045, brass, 0.10 * s, 0.38, 0.60, 10, 8), 1, 0.7, 0.6)); // glasses nose pads
  }
  stitches(torso, 0, 2.18, 1.06, 6, 0.14, sack, { len: 0.09 }); // sack apron stitching
  remergeJoints(P);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  weak.castShadow = false;
  for (const puff of P.steam) puff.castShadow = false;
  mergeByMaterial(torso); mergeByMaterial(head); mergeByMaterial(neck);

  const BASE = { hipL: 0.05, hipR: -0.05, shL: { x: -0.08, z: -0.34 }, shR: { x: -0.08, z: 0.34 }, // 肩z内收符号见 boss6 注; 旧内收0.34使手擦围裙/肚体(-0.11), 改外展
    elL: -0.32, elR: -0.32, jaw: 0.06 };
  let lastT = null, walkPhase = 0, breathPhase = 0, swingPhase = 0, wasAttacking = false;
  let attackAmt = 0, phase2Amt = 0, deadAmt = 0;
  const ease = x => x * x * (3 - 2 * x);
  function update(t, state = {}) {
    const tt = Number.isFinite(t) ? t : (lastT ?? 0); t = tt;
    const dt = lastT === null || tt < lastT ? 0.016 : clamp(tt - lastT, 0, 0.05);
    lastT = tt;
    const speed = Number.isFinite(state.speed) ? Math.min(12, Math.max(0, state.speed)) : 0; // 毒 speed 此前 NaN 永久毒化步态相位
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
    body.position.y = 0.12 * dead + 0.30 * Math.max(Math.abs(sw), Math.abs(sw2)) * walkAmp // 步态极值抬身防脚入地(探针量测-0.7~-0.9m);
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
      0, BASE.shL.z - phase2Amt * 0.10 - dead * 0.8);
    P.shoulderR.rotation.set(
      BASE.shR.x + Math.sin(breathPhase) * 0.06 * alive + sw * 0.42 * walkAmp * (1 - attackAmt)
        + chopV * 1.9 - dead * 1.7,
      0, BASE.shR.z + phase2Amt * 0.10 + dead * 0.8);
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
    if (P.ember) P.ember.material.emissiveIntensity = alive * (2.6 + Math.sin(t * 3.1) * 1.1 + attackAmt * 1.6);
    // steam puffs rise, expand and fade in a loop (denser when pressured)
    for (const puff of P.steam) {
      const b = puff.userData.base;
      const k = (t * (0.22 + pressure * 0.16) + b.k) % 1;
      puff.position.set(b.x + Math.sin(t * 1.7 + b.k * 9) * b.spread * k,
        b.y + k * 1.5, b.z + Math.cos(t * 1.3 + b.k * 7) * b.spread * 0.6 * k);
      const sc = (0.7 + k * 1.7) * (0.75 + pressure * 0.45) * alive + dead * 0.4;
      puff.scale.set(1.25 * sc, 0.8 * sc, 1.25 * sc);
    }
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
  bakeVertexAO(root, { strength: 0.34, dirt: 0.5, seed: 9 }); // phase 3 AO/grime (before grimify clones)
  grimify(root, { dark: 0.55, desat: 0.5, noise: 1.2, seed: 23 });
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
