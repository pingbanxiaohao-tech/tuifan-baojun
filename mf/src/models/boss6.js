// 太阳肥猪独裁者 (THE SUN PIG DICTATOR) — MONSTER version, stage 6.
// Tall oppressive silhouette (~6.0 local, game scales 2.05x ≈ 12.3m, same
// size class as stages 1-5; belly is huge but the figure stays tall, not
// short/wide). Giant pig head (snout, tusks, double chin, red eyes), red
// dictator uniform with gold epaulettes/medals, crown + glowing sun halo,
// cape, breakable sun scepter in the right hand. Weak point: glowing sun
// emblem core set into the giant exposed belly (front), x4 exposed.
// Exclusive death: falls BACKWARD, sun emblem + halo extinguish, scepter
// top breaks off, heat shimmer bursts handled by game.js.
// update(t,{speed,attacking,phase2,dead,weakExposed,jumping,jumpK,crouch})
// crouch = scepter-slam wind-up (squat, scepter raised overhead, roaring);
// jumping/jumpK = scepter slam: raise (k<0.35) -> smash down (0.35-0.58).
import * as THREE from 'three';
import { MAT, normalFromTex } from '../materials.js?v=20270101-1209';
import { mesh, sphere, capsule, cyl, torus, lathe, ell, group, mergeByMaterial, muscle, fold, vein, stitches, rivets, tufts, bakeVertexAO, remergeJoints } from './helpers.js?v=20270101-1209';

function skinTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'); x.scale(2, 2); // 3A phase2: 512 canvas
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#c97a72'); g.addColorStop(0.55, '#d98d80'); g.addColorStop(1, '#e8a894');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  let seed = 13579246;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 420; i++) { // mottled pig skin, sun-scorched patches
    x.fillStyle = rnd() < 0.45 ? `rgba(122,52,44,${0.1 + rnd() * 0.24})`
      : `rgba(246,190,168,${0.1 + rnd() * 0.2})`;
    x.beginPath(); x.arc(rnd() * 256, rnd() * 256, 3 + rnd() * 15, 0, 7); x.fill();
  }
  for (let i = 0; i < 700; i++) { // bristle streaks
    const hx = rnd() * 256, hy = rnd() * 256;
    x.strokeStyle = `rgba(90,40,34,${0.14 + rnd() * 0.22})`;
    x.lineWidth = 1 + rnd();
    x.beginPath(); x.moveTo(hx, hy); x.lineTo(hx + (rnd() - 0.5) * 5, hy + 5 + rnd() * 10); x.stroke();
  }
  for (let i = 0; i < 22; i++) { // cracked scorch lines
    x.strokeStyle = `rgba(70,26,20,${0.25 + rnd() * 0.3})`; x.lineWidth = 1.4;
    let px = rnd() * 256, py = rnd() * 256;
    x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 4; k++) { px += (rnd() - 0.5) * 34; py += rnd() * 22; x.lineTo(px, py); }
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; return t;
}
function clothTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'); x.scale(2, 2); // 3A phase2: 512 canvas
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#8e1a14'); g.addColorStop(0.6, '#a82218'); g.addColorStop(1, '#7c140f');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  let seed = 24681357;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 900; i++) { // woven cloth + dust/scorch wear
    x.fillStyle = rnd() < 0.5 ? `rgba(40,6,4,${0.08 + rnd() * 0.16})`
      : `rgba(255,150,110,${0.05 + rnd() * 0.1})`;
    x.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 14, 1 + rnd() * 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; return t;
}

export function buildBoss6() {
  const skinTex = skinTexture(), clothTex = clothTexture();
  const skin = new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.58,
    normalMap: normalFromTex(skinTex), normalScale: new THREE.Vector2(0.4, 0.4), envMapIntensity: 0.4 });
  const skinDark = new THREE.MeshStandardMaterial({ map: skinTex, color: 0xb98a80,
    roughness: 0.66, envMapIntensity: 0.32 });
  const bellySkin = new THREE.MeshStandardMaterial({ map: skinTex, color: 0xf2c4ae,
    roughness: 0.5, envMapIntensity: 0.45 });
  const snoutMat = new THREE.MeshStandardMaterial({ color: 0xc46a62, roughness: 0.45,
    envMapIntensity: 0.5 });
  const uniform = new THREE.MeshStandardMaterial({ map: clothTex, roughness: 0.82,
    normalMap: normalFromTex(clothTex), normalScale: new THREE.Vector2(0.29, 0.29), envMapIntensity: 0.24 });
  const uniformDark = new THREE.MeshStandardMaterial({ map: clothTex, color: 0x9a7a72,
    roughness: 0.88, envMapIntensity: 0.18 });
  const capeMat = new THREE.MeshStandardMaterial({ color: 0x6e100c, roughness: 0.9,
    side: THREE.DoubleSide, envMapIntensity: 0.16 });
  const trouserMat = new THREE.MeshStandardMaterial({ color: 0x3a2a30, roughness: 0.85,
    envMapIntensity: 0.2 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1e1618, roughness: 0.42,
    envMapIntensity: 0.55 });
  const sunGold = new THREE.MeshStandardMaterial({ color: 0xd89a2a, metalness: 0.85,
    roughness: 0.3, emissive: 0x7a4204, emissiveIntensity: 0.55, envMapIntensity: 0.9 });
  const haloMat = new THREE.MeshStandardMaterial({ color: 0xffc23a, metalness: 0.4,
    roughness: 0.3, emissive: 0xff8a08, emissiveIntensity: 1.5, envMapIntensity: 0.7 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x330000,
    emissive: 0xff2010, emissiveIntensity: 2.6, roughness: 0.2 });
  const root = group(0, 0, 0);
  const body = group(0, 0, 0); root.add(body);
  body.scale.set(0.88, 1.18, 0.94); // tall + narrow despite the giant belly
  const P = { root, body, eyeMaterial: eyeMat };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lump = (parent, x, y, z, r, sx = 1, sy = 0.85, sz = 1, mat = skinDark) =>
    parent.add(ell(sphere(r, mat, x, y, z, 16, 11), sx, sy, sz));
  const tooth = (parent, x, y, z, r, len, down = true, rz = 0) => {
    const m = mesh(new THREE.ConeGeometry(r, len, 10), MAT.bone, x, y, z);
    m.rotation.set(down ? Math.PI : 0, 0, rz); parent.add(m); return m;
  };
  // sun disc with rays (emblem / scepter head / halo motif), facing +Z
  const sunDisc = (parent, x, y, z, R, mat = sunGold, coreMat = null) => {
    const g = group(x, y, z); parent.add(g);
    const disc = cyl(R, R, R * 0.32, mat, 0, 0, 0, 26);
    disc.rotation.x = Math.PI / 2; g.add(disc);
    const rim = torus(R, R * 0.14, mat, 0, 0, R * 0.1); g.add(rim);
    for (let i = 0; i < 12; i++) { // triangular rays, alternating length
      const a = i / 12 * Math.PI * 2, len = R * (i % 2 ? 0.62 : 0.95);
      const ray = mesh(new THREE.ConeGeometry(R * 0.17, len, 7), mat,
        Math.sin(a) * (R + len * 0.32), Math.cos(a) * (R + len * 0.32), 0);
      ray.rotation.z = -a; g.add(ray);
    }
    if (coreMat) {
      const core = sphere(R * 0.52, coreMat, 0, 0, R * 0.22, 18, 13);
      core.castShadow = false; core.userData.noMerge = true; g.add(core);
      g.userData.core = core;
    }
    return g;
  };

  // ---------- legs: trousers + tall dictator boots, gold trim ----------
  for (const s of [-1, 1]) {
    const hip = group(0.5 * s, 1.78, -0.05); body.add(hip);
    const thigh = capsule(0.48, 0.62, trouserMat, 0.14 * s, -0.44, 0.02);
    thigh.rotation.z = 0.18 * s; hip.add(thigh);
    lump(hip, 0.3 * s, -0.3, 0.18, 0.36, 1, 1.2, 1, trouserMat);
    const stripe = capsule(0.05, 0.7, sunGold, 0.52 * s, -0.45, 0.02); // gold trouser stripe
    stripe.castShadow = false; hip.add(stripe);
    const knee = group(0.2 * s, -0.94, 0.06); knee.userData.noMerge = true; hip.add(knee);
    knee.add(capsule(0.3, 0.42, bootMat, 0, -0.3, -0.02)); // boot shaft
    const bootTop = torus(0.32, 0.055, sunGold, 0, -0.08, -0.02);
    bootTop.rotation.x = Math.PI / 2; knee.add(bootTop);
    lump(knee, 0, -0.34, -0.2, 0.25, 0.9, 1.25, 0.9, bootMat); // calf
    const ankle = group(0, -0.82, 0.02); ankle.userData.noMerge = true; knee.add(ankle);
    ankle.add(ell(sphere(0.34, bootMat, 0, -0.05, 0.15, 16, 12), 1.05, 0.44, 1.8)); // boot foot
    ankle.add(ell(sphere(0.3, bootMat, 0, -0.16, -0.08, 13, 10), 1, 0.5, 0.9));     // heel
    const toe = group(0, -0.09, 0.62); toe.userData.noMerge = true; ankle.add(toe);
    toe.add(ell(sphere(0.24, bootMat, 0, 0, 0.12, 14, 10), 1.15, 0.55, 1.25)); // toe cap
    const toeTrim = torus(0.24, 0.035, sunGold, 0, 0.02, 0.3);
    toeTrim.rotation.x = 0.5; toeTrim.scale.set(1.15, 0.7, 1); toe.add(toeTrim);
    P[s < 0 ? 'hipL' : 'hipR'] = hip;
    P[s < 0 ? 'kneeL' : 'kneeR'] = knee;
    P[s < 0 ? 'ankleL' : 'ankleR'] = ankle;
    P[s < 0 ? 'toeL' : 'toeR'] = toe;
  }

  // ---------- torso: red uniform over a giant exposed belly ----------
  const torso = group(0, 0, 0); body.add(torso); P.torso = torso;
  const belly = lathe([[0.02, 1.42], [0.72, 1.56], [1.04, 1.98], [1.1, 2.52],
    [1.0, 3.12], [0.8, 3.6], [0.48, 3.92], [0.02, 4.02]], uniform, 0, 0, 0.02, 30);
  belly.userData.noMerge = true; torso.add(belly); P.belly = belly;
  // giant bare belly bulging out of the open uniform (front, lower half)
  torso.add(ell(sphere(0.94, bellySkin, 0, 2.72, 0.5, 24, 17), 0.82, 1.12, 0.72));
  lump(torso, 0, 1.92, 0.62, 0.52, 1.25, 0.62, 0.8, bellySkin); // belly fold over belt
  for (const s of [-1, 1]) { // uniform jacket flaps framing the belly
    const flap = ell(sphere(0.72, uniform, 0.78 * s, 3.05, 0.42, 18, 13), 0.62, 1.3, 0.72);
    flap.rotation.z = -0.18 * s; torso.add(flap);
    for (let i = 0; i < 3; i++) // gold buttons down each flap
      torso.add(sphere(0.075, sunGold, 0.52 * s, 3.62 - i * 0.42, 0.86 - i * 0.05, 11, 8));
  }
  // chest: medals + ribbons + gold braid
  const ribbonCols = [0xc03028, 0x2a5a9a, 0xe8e2d0, 0x3a7a34];
  for (let i = 0; i < 4; i++) {
    const mx = -0.45 + i * 0.3;
    const ribbon = mesh(new THREE.BoxGeometry(0.17, 0.3, 0.05),
      new THREE.MeshStandardMaterial({ color: ribbonCols[i], roughness: 0.8 }), mx, 3.78, 0.78);
    ribbon.rotation.x = -0.18; torso.add(ribbon);
    const medal = cyl(0.11, 0.11, 0.045, sunGold, mx, 3.56, 0.84, 16);
    medal.rotation.x = Math.PI / 2 - 0.18; torso.add(medal);
  }
  const bigMedal = sunDisc(torso, 0.58, 3.42, 0.8, 0.17); // order of the sun
  bigMedal.rotation.x = -0.15;
  for (const s of [-1, 1]) { // gold collar braid
    const braid = torus(0.42, 0.045, sunGold, 0.3 * s, 3.98, 0.42, Math.PI * 0.9);
    braid.rotation.set(0.5, 0.4 * s, 2.4 * s); torso.add(braid);
  }
  // wide belt with sun buckle under the belly
  const belt = torus(0.98, 0.11, bootMat, 0, 1.86, 0.04);
  belt.rotation.x = Math.PI / 2 - 0.05; torso.add(belt);
  const buckle = sunDisc(torso, 0, 1.84, 1.02, 0.2);
  buckle.rotation.x = 0.1;
  // cape: layered panels down the back (animated sway, spreads on death)
  const cape = group(0, 3.95, -0.62); cape.userData.noMerge = true; torso.add(cape);
  P.cape = cape;
  for (let i = 0; i < 5; i++) {
    const px = (i - 2) * 0.44;
    const panel = ell(sphere(0.62, capeMat, px, -1.35 - Math.abs(i - 2) * -0.12,
      -0.34 - Math.abs(i - 2) * 0.1, 14, 10), 0.52, 2.35, 0.3);
    panel.rotation.x = 0.14; panel.rotation.z = (i - 2) * 0.1; cape.add(panel);
  }
  const capeTrim = torus(0.95, 0.06, sunGold, 0, -2.72, -0.62, Math.PI);
  capeTrim.rotation.set(0.2, 0, Math.PI); capeTrim.scale.set(1.25, 0.5, 1); cape.add(capeTrim);
  const capeClasp = torus(0.62, 0.055, sunGold, 0, 0.02, 0.34, Math.PI);
  capeClasp.rotation.set(0.9, 0, Math.PI); cape.add(capeClasp);

  // ---------- BELLY SUN EMBLEM = WEAK POINT (front) ----------
  // emblemGroup torso-local (0,3.02,0.98); weak sphere at +(0,0,0.3).
  // body-scaled nominal (0, 3.02*1.18, 1.28*0.94) = (0,3.56,1.20); torso base
  // pitch 0.06 moves rest-pose core to ~(0,3.50,1.38) = weakLocal.
  const emblemGroup = group(0, 3.02, 0.98); emblemGroup.userData.noMerge = true;
  torso.add(emblemGroup); P.emblemGroup = emblemGroup;
  const emblemDisc = sunDisc(emblemGroup, 0, 0, 0, 0.46, sunGold, MAT.weakCore.clone());
  emblemDisc.rotation.x = -0.08;
  const weak = emblemDisc.userData.core;
  weak.material.color.set(0xffd23a); weak.material.emissive.set(0xff7a08);
  weak.position.z = 0.3; weak.scale.setScalar(1.32);
  P.weakCore = weak;
  // scorch cracks radiating from the emblem across the belly skin
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2 + 0.4;
    const crack = capsule(0.028, 0.42, skinDark,
      Math.sin(a) * 0.72, Math.cos(a) * 0.72, 0.02);
    crack.rotation.z = -a; crack.castShadow = false; emblemGroup.add(crack);
  }

  // ---------- arms: uniform sleeves, gold epaulettes, pig-claw hands ----------
  for (const s of [-1, 1]) {
    const shoulder = group(1.04 * s, 3.8, 0); shoulder.userData.noMerge = true; torso.add(shoulder);
    lump(shoulder, 0.14 * s, 0.06, 0, 0.54, 1, 0.95, 1, uniform);
    // gold epaulette: slab + fringe tassels + sun stud
    const ep = ell(sphere(0.46, sunGold, 0.3 * s, 0.42, 0, 16, 11), 1.05, 0.32, 0.95);
    ep.rotation.z = -0.22 * s; shoulder.add(ep);
    for (let i = 0; i < 6; i++) {
      const fr = capsule(0.035, 0.3, sunGold, (0.62) * s, 0.18, -0.34 + i * 0.14);
      fr.castShadow = false; shoulder.add(fr);
    }
    sunDisc(shoulder, 0.3 * s, 0.56, 0, 0.13).rotation.x = -Math.PI / 2 + 0.2;
    const upper = capsule(0.35, 0.6, uniform, 0.15 * s, -0.44, 0);
    upper.rotation.z = 0.15 * s; shoulder.add(upper);
    lump(shoulder, 0.26 * s, -0.5, 0.14, 0.26, 1, 1.15, 1, uniformDark);
    const elbow = group(0.36 * s, -0.92, 0.02); // 肘枢轴外移(原0.26): 前臂绕开衣襟侧缘
    elbow.userData.noMerge = true; shoulder.add(elbow);
    elbow.add(capsule(0.26, 0.56, uniform, 0.04 * s, -0.42, 0));
    const cuff = torus(0.27, 0.07, sunGold, 0.07 * s, -0.72, 0.02);
    cuff.rotation.x = Math.PI / 2 - 0.1; elbow.add(cuff);
    const hand = group(0.08 * s, -0.9, 0.05); hand.userData.noMerge = true; elbow.add(hand);
    hand.add(ell(sphere(0.31, skin, 0, -0.06, 0.04, 15, 11), 1, 1.05, 1.15));
    for (let i = 0; i < 4; i++) { // thick fingers with hoof claws
      const fx = (i - 1.5) * 0.15;
      hand.add(ell(sphere(0.1, skinDark, fx, -0.3, 0.14, 11, 8), 1, 1.2, 1.25));
      const clawM = mesh(new THREE.ConeGeometry(0.045, 0.34, 9), bootMat, fx, -0.52, 0.3);
      clawM.rotation.x = Math.PI * 0.8; hand.add(clawM);
    }
    const thumb = ell(sphere(0.11, skin, -0.3 * s, -0.22, 0.16, 11, 8), 0.9, 1.25, 1);
    thumb.rotation.z = 0.6 * s; hand.add(thumb);
    P[s < 0 ? 'shoulderL' : 'shoulderR'] = shoulder;
    P[s < 0 ? 'elbowL' : 'elbowR'] = elbow;
    P[s < 0 ? 'handL' : 'handR'] = hand;
  }

  // ---------- sun scepter in the right hand (breakable top) ----------
  const scepter = group(0, -0.18, 0.14); scepter.userData.noMerge = true;
  scepter.rotation.x = 0.5; P.handR.add(scepter); P.scepter = scepter;
  scepter.add(cyl(0.055, 0.07, 2.5, sunGold, 0, 0.85, 0, 12));       // shaft
  scepter.add(cyl(0.09, 0.09, 0.5, bootMat, 0, 0.05, 0, 12));        // grip
  for (const y of [0.42, 1.15, 1.85]) {
    const ring = torus(0.085, 0.03, MAT.gold, 0, y, 0);
    ring.rotation.x = Math.PI / 2; scepter.add(ring);
  }
  const pommel = sphere(0.13, sunGold, 0, -0.42, 0, 13, 10); scepter.add(pommel);
  const scepterTop = group(0, 2.1, 0); scepterTop.userData.noMerge = true;
  scepter.add(scepterTop); P.scepterTop = scepterTop;
  scepterTop.add(cyl(0.04, 0.06, 0.34, sunGold, 0, 0.1, 0, 10));     // neck (snaps on death)
  const scepterSun = sunDisc(scepterTop, 0, 0.62, 0, 0.34, sunGold, haloMat);
  P.scepterCore = scepterSun.userData.core;

  // ---------- head: giant pig head, crown + sun halo ----------
  const neck = group(0, 4.0, 0.05); torso.add(neck); P.neck = neck;
  neck.add(capsule(0.42, 0.3, skinDark, 0, 0.1, 0));
  lump(neck, 0, -0.22, 0.34, 0.44, 1.15, 0.62, 0.8, skin); // first double chin
  const head = group(0, 0.5, 0.1); head.userData.noMerge = true;
  head.scale.setScalar(1.16); neck.add(head); P.head = head;
  head.add(ell(sphere(0.7, skin, 0, 0.3, 0, 24, 18), 1.0, 0.94, 0.98));
  lump(head, -0.5, 0.0, 0.26, 0.3, 1, 1.0, 1, skin);   // fat cheeks
  lump(head, 0.5, 0.0, 0.26, 0.3, 1, 1.0, 1, skin);
  lump(head, 0, 0.74, 0.28, 0.3, 1.15, 0.55, 0.8, skinDark); // forehead dome
  for (const s of [-1, 1]) {
    // pointed floppy pig ears
    const ear = group(0.5 * s, 0.82, -0.04); ear.rotation.z = -0.55 * s; head.add(ear);
    const earM = mesh(new THREE.ConeGeometry(0.3, 0.78, 12), skin, 0, 0.3, 0);
    earM.scale.set(1, 1, 0.45); ear.add(earM);
    const inner = mesh(new THREE.ConeGeometry(0.19, 0.55, 10), snoutMat, 0, 0.26, 0.09);
    inner.scale.set(1, 1, 0.4); ear.add(inner);
    // angry brow ridge + red eye
    const brow = ell(sphere(0.2, skinDark, 0.34 * s, 0.58, 0.5, 13, 10), 1.15, 0.55, 0.7);
    brow.rotation.z = -0.4 * s; head.add(brow);
    head.add(sphere(0.145, MAT.socketDark, 0.33 * s, 0.45, 0.54, 14, 10));
    const eye = sphere(0.12, eyeMat, 0.33 * s, 0.45, 0.62, 14, 10);
    eye.castShadow = false; head.add(eye);
    const pupil = ell(sphere(0.052, MAT.eyeDark, 0.33 * s, 0.45, 0.71, 9, 7), 0.45, 1.4, 0.4);
    pupil.castShadow = false; head.add(pupil);
  }
  // pig snout: flat disc nose with nostrils, on a short muzzle
  head.add(ell(sphere(0.4, skin, 0, 0.08, 0.56, 18, 13), 0.95, 0.78, 1.05));
  const snout = cyl(0.3, 0.34, 0.3, snoutMat, 0, 0.14, 0.92, 20);
  snout.rotation.x = Math.PI / 2 - 0.12; snout.scale.set(1.15, 1, 1); head.add(snout);
  const snoutRim = torus(0.31, 0.05, skinDark, 0, 0.16, 1.05);
  snoutRim.scale.set(1.15, 0.92, 1); head.add(snoutRim);
  for (const s of [-1, 1]) {
    const nostril = ell(sphere(0.085, MAT.socketDark, 0.14 * s, 0.16, 1.08, 11, 8), 0.75, 1.15, 0.5);
    head.add(nostril);
    // curved upward tusks beside the snout
    const tusk = mesh(new THREE.ConeGeometry(0.075, 0.72, 10), MAT.bone, 0.42 * s, -0.02, 0.78);
    tusk.rotation.set(-0.35, 0, -0.3 * s); head.add(tusk);
    const tusk2 = mesh(new THREE.ConeGeometry(0.05, 0.42, 9), MAT.bone, 0.52 * s, -0.14, 0.62);
    tusk2.rotation.set(-0.2, 0, -0.45 * s); head.add(tusk2);
  }
  // jaw + double chin + teeth
  const jaw = group(0, -0.14, 0.2); jaw.userData.noMerge = true; head.add(jaw); P.jaw = jaw;
  jaw.add(ell(sphere(0.46, skinDark, 0, -0.16, 0.3, 18, 12), 1.0, 0.52, 1.25));
  lump(jaw, 0, -0.38, 0.34, 0.36, 1.2, 0.55, 0.95, skin); // second double chin
  jaw.add(ell(sphere(0.32, MAT.mouthDark, 0, -0.02, 0.48, 16, 11), 0.95, 0.4, 1.2));
  const tongue = ell(sphere(0.2, MAT.tongue, 0, -0.06, 0.62, 14, 10), 0.85, 0.3, 1.6);
  tongue.userData.noMerge = true; jaw.add(tongue); P.tongue = tongue;
  for (let i = 0; i < 6; i++) {
    const fx = (i - 2.5) * 0.11;
    tooth(head, fx, -0.18, 0.86 - Math.abs(i - 2.5) * 0.05, 0.036, i % 2 ? 0.22 : 0.15, true, (i - 2.5) * 0.05);
    tooth(jaw, fx * 0.9, 0.02, 0.74, 0.032, 0.14, false, 0);
  }
  // gold crown with sun spikes, tilted like a stolen tyrant's crown
  const crown = group(0.06, 0.94, -0.08); crown.rotation.z = 0.14; head.add(crown);
  const crownBand = cyl(0.44, 0.48, 0.3, sunGold, 0, 0, 0, 20);
  crownBand.scale.set(1, 1, 0.92); crown.add(crownBand);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const spike = mesh(new THREE.ConeGeometry(0.09, i % 2 ? 0.34 : 0.52, 8), sunGold,
      Math.sin(a) * 0.44, 0.32, Math.cos(a) * 0.4);
    spike.rotation.set(Math.cos(a) * 0.22, 0, -Math.sin(a) * 0.22); crown.add(spike);
    const gem = sphere(0.055, haloMat, Math.sin(a + 0.39) * 0.47, 0, Math.cos(a + 0.39) * 0.43, 10, 8);
    gem.castShadow = false; crown.add(gem);
  }
  // glowing sun halo behind the head (rotates slowly, dies with him)
  const halo = group(0, 0.62, -0.55); halo.userData.noMerge = true; head.add(halo);
  P.halo = halo;
  const haloRing = torus(0.78, 0.055, haloMat, 0, 0, 0);
  haloRing.castShadow = false; halo.add(haloRing);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, len = i % 2 ? 0.3 : 0.46;
    const ray = mesh(new THREE.ConeGeometry(0.07, len, 7), haloMat,
      Math.sin(a) * (0.78 + len * 0.34), Math.cos(a) * (0.78 + len * 0.34), 0);
    ray.rotation.z = -a; ray.castShadow = false; halo.add(ray);
  }


  // ---- phase 3 detail: uniform seams, belly folds, regalia rivets ----
  for (const [sh, el, hip, knee, s] of [[P.shoulderL, P.elbowL, P.hipL, P.kneeL, -1],
      [P.shoulderR, P.elbowR, P.hipR, P.kneeR, 1]]) {
    const up = muscle(0.30, 0.52, uniform, 0.18 * s, -0.46, 0.12); up.rotation.z = 0.14 * s; sh.add(up);
    const fo = muscle(0.22, 0.48, uniformDark, 0.06 * s, -0.42, 0.10); el.add(fo);
    const thigh = muscle(0.27, 0.5, trouserMat, 0.08 * s, -0.46, 0.12); hip.add(thigh);
    const calf = muscle(0.20, 0.44, trouserMat, 0.02 * s, -0.42, -0.04); knee.add(calf);
    stitches(sh, 0.30 * s, 0.30, 0.42, 5, 0.13, sunGold, { len: 0.08 }); // epaulette braid stitching
    fold(el, 0.06 * s, -0.80, 0.24, 0.22, 0.045, uniformDark, { rz: 2.8, arc: 2.1 });
    stitches(torso, 0.80 * s, 3.05, 0.98, 7, 0.17, sunGold, { rz: Math.PI / 2, len: 0.09 }); // flap seam
  }
  for (const s of [-1, 1]) {
    fold(torso, 0.66 * s, 2.30, 1.02, 0.40, 0.065, bellySkin, { rz: s > 0 ? 2.3 : 0.85, arc: 2.3 }); // belly rolls, emblem clear
    fold(torso, 0.58 * s, 3.38, 0.94, 0.32, 0.05, bellySkin, { rz: s > 0 ? 2.5 : 0.65, arc: 2.1 });
    vein(torso, [[0.48 * s, 3.55, 1.00], [0.64 * s, 3.15, 1.12], [0.52 * s, 2.72, 1.16]], 0.018, skinDark);
    fold(head, 0.36 * s, 0.60, 0.56, 0.20, 0.042, skinDark, { rz: s > 0 ? 2.6 : 0.55, arc: 2.1 });
    fold(head, 0.24 * s, 0.34, 0.92, 0.18, 0.04, snoutMat, { rz: s > 0 ? 2.5 : 0.65, arc: 2.0 }); // snout wrinkle
  }
  fold(P.neck, 0, -0.34, 0.52, 0.46, 0.08, skin, { rz: 2.75, arc: 2.7 }); // double-chin roll
  rivets(torso, sunGold, { x: 0, y: 1.86, z: 1.10, n: 9, r: 0.04, dx: 0.19 }); // belt studs
  stitches(P.cape, 0, -2.55, -0.80, 9, 0.22, sunGold, { len: 0.1 }); // cape hem stitching
  remergeJoints(P);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  weak.castShadow = false;
  // merge per animated joint (noMerge subtrees stay articulated)
  mergeByMaterial(P.toeL); mergeByMaterial(P.toeR);
  mergeByMaterial(P.ankleL); mergeByMaterial(P.ankleR);
  mergeByMaterial(P.kneeL); mergeByMaterial(P.kneeR);
  mergeByMaterial(P.hipL); mergeByMaterial(P.hipR);
  mergeByMaterial(scepterTop); mergeByMaterial(scepter);
  mergeByMaterial(P.handL); mergeByMaterial(P.handR);
  mergeByMaterial(P.elbowL); mergeByMaterial(P.elbowR);
  mergeByMaterial(P.shoulderL); mergeByMaterial(P.shoulderR);
  mergeByMaterial(emblemGroup); mergeByMaterial(cape);
  mergeByMaterial(jaw); mergeByMaterial(halo);
  mergeByMaterial(torso); mergeByMaterial(head); mergeByMaterial(neck);

  // 肩 z 符号: 左臂 z>0=内收(手向躯干), 外展须 z<0; 右臂相反。旧 BASE 内收 0.4 使手埋进巨肚
  // (真机报告行走穿模, 探针 probe-bossarm 量得手深 -0.35), 改外展 0.38 绕开肚体。
  const BASE = { hipL: 0.1, hipR: -0.1, shL: { x: -0.1, z: -0.38 }, shR: { x: -0.1, z: 0.38 },
    elL: -0.36, elR: -0.42, jaw: 0.06 };
  let lastT = null, walkPhase = 0, breathPhase = 0, swingPhase = 0, wasAttacking = false;
  let attackAmt = 0, phase2Amt = 0, deadAmt = 0;
  const ease = x => x * x * (3 - 2 * x);
  const sstep = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));
  function update(t, state = {}) {
    const tt = Number.isFinite(t) ? t : (lastT ?? 0); t = tt;
    const dt = lastT === null || tt < lastT ? 0.016 : clamp(tt - lastT, 0, 0.05);
    lastT = tt;
    const speed = Number.isFinite(state.speed) ? Math.min(12, Math.max(0, state.speed)) : 0; // 毒 speed 此前 NaN 永久毒化步态相位
    const attacking = state.attacking === true;
    const jumping = state.jumping === true;              // scepter slam
    const jumpK = clamp(state.jumpK ?? 0, 0, 1);
    const crouch = clamp(state.crouch ?? 0, 0, 1);       // slam wind-up / roar
    if (attacking && !wasAttacking) swingPhase = 0;
    wasAttacking = attacking;
    if (attacking) swingPhase = (swingPhase + dt / 0.95) % 1;
    const lerpAmt = (cur, target, rate) => cur + (target - cur) * Math.min(1, dt * rate);
    attackAmt = lerpAmt(attackAmt, attacking ? 1 : 0, 9);
    phase2Amt = lerpAmt(phase2Amt, state.phase2 ? 1 : 0, 2.2);
    deadAmt = lerpAmt(deadAmt, state.dead ? 1 : 0, 1.25);
    const dead = ease(deadAmt), alive = 1 - dead;
    walkPhase += dt * speed * 0.95 * alive;              // heavy waddling stride
    breathPhase += dt * (2.0 + phase2Amt * 1.5) * alive;
    const br = Math.sin(breathPhase);
    const walkAmp = clamp(speed / 3.0, 0, 1) * alive * (jumping ? 0 : 1);
    const sw = Math.sin(walkPhase), sw2 = Math.sin(walkPhase + Math.PI);
    const chopP = swingPhase;
    const chopV = (chopP < 0.4 ? -Math.sin(chopP / 0.4 * Math.PI / 2)
      : Math.sin((chopP - 0.4) / 0.6 * Math.PI)) * attackAmt * alive;
    // slam choreography: raise scepter -> smash down -> hold/recover
    const raise = jumping ? sstep(0, 0.35, jumpK) : 0;
    const smash = jumping ? sstep(0.35, 0.58, jumpK) : 0;
    const recover = jumping ? sstep(0.78, 1, jumpK) : 0;
    const armUp = Math.max(crouch, raise * (1 - smash)) * alive;   // scepter overhead
    const slam = smash * (1 - recover * 0.85) * alive;             // scepter smashed down
    const squat = Math.max(crouch, slam) * alive;
    P.belly.scale.set(0.99 + br * 0.015 * alive, 1 + br * 0.009 * alive, 0.92 + br * 0.017 * alive);
    torso.position.y = br * 0.03 * alive + Math.abs(Math.cos(walkPhase)) * 0.1 * walkAmp
      - squat * 0.34;
    torso.rotation.x = 0.06 + phase2Amt * 0.1 + Math.max(chopV, 0) * 0.26
      - Math.max(-chopV, 0) * 0.08 - armUp * 0.24 + slam * 0.6;
    torso.rotation.z = sw * 0.11 * walkAmp + br * 0.008 * alive; // waddling roll
    // exclusive death: falls BACKWARD, emblem/halo extinguish, scepter breaks
    const twitch = dead > 0.4 && dead < 1 ? Math.sin(t * 16) * 0.06 * (1 - dead) : 0;
    body.rotation.x = -1.3 * dead;
    body.rotation.z = 0.13 * dead;
    body.position.y = 0.54 * dead + 0.30 * Math.max(Math.abs(sw), Math.abs(sw2)) * walkAmp // 步态极值抬身防脚入地(探针量测-0.7~-0.9m)
      - squat * 0.22;
    body.position.z = -0.25 * dead;
    body.position.x = 0.12 * dead;
    const legFold = squat * 0.85;
    P.hipL.rotation.set(sw * 0.55 * walkAmp - legFold + dead * -0.4 + twitch,
      0, BASE.hipL + dead * 0.42 + squat * 0.16);
    P.hipR.rotation.set(sw2 * 0.55 * walkAmp - legFold + dead * -0.3 - twitch,
      0, BASE.hipR - dead * 0.4 - squat * 0.16);
    P.kneeL.rotation.x = Math.max(0, -sw) * 0.8 * walkAmp + squat * 1.1 + dead * 0.7;
    P.kneeR.rotation.x = Math.max(0, -sw2) * 0.8 * walkAmp + squat * 1.1 + dead * 0.85;
    for (const [ankle, toe, sww] of [[P.ankleL, P.toeL, sw], [P.ankleR, P.toeR, sw2]]) {
      ankle.rotation.x = (0.32 * sww - 0.03) * walkAmp - squat * 0.5 - dead * 0.35;
      toe.rotation.x = -0.42 * Math.max(sww, 0) * walkAmp - squat * 0.3 + dead * 0.3;
    }
    // cape sways with the waddle, spreads flat on death
    cape.rotation.x = 0.06 + walkAmp * 0.14 + Math.sin(t * 1.7) * 0.04 * alive
      - armUp * 0.18 + slam * 0.3 + dead * 0.55;
    cape.rotation.z = sw * 0.07 * walkAmp + dead * 0.25;
    cape.scale.set(1 + dead * 0.45, 1, 1);
    // arms: walk counter-swing / scepter chop / overhead wind-up -> slam.
    // Right arm carries the scepter and leads every slam; left arm balances.
    P.shoulderL.rotation.set(
      BASE.shL.x + Math.sin(breathPhase + 0.6) * 0.07 * alive + sw2 * 0.42 * walkAmp
        - armUp * 1.7 - slam * 0.5 - 0.8 * attackAmt * alive - dead * 0.5,
      0, BASE.shL.z - phase2Amt * 0.10 - armUp * 0.25 - dead * 0.85);
    P.shoulderR.rotation.set(
      BASE.shR.x + Math.sin(breathPhase) * 0.06 * alive
        + sw * 0.36 * walkAmp * (1 - attackAmt)
        - armUp * 2.7 - slam * 0.95 + chopV * 1.9 - dead * 0.65,
      0, BASE.shR.z + phase2Amt * 0.10 + armUp * 0.15 + dead * 0.8);
    P.elbowL.rotation.x = BASE.elL - 0.5 * attackAmt * alive + sw2 * 0.12 * walkAmp
      - armUp * 0.4 + slam * 0.3 + dead * 0.4;
    P.elbowR.rotation.x = BASE.elR + Math.max(chopV, 0) * 0.4 - Math.max(-chopV, 0) * 0.6
      - armUp * 0.65 + slam * 0.35 + dead * 0.55;
    P.handL.rotation.x = -armUp * 0.4 + slam * 0.55;
    P.handR.rotation.x = -armUp * 0.55 + slam * 0.7 + Math.max(chopV, 0) * 0.3;
    // scepter: planted upright while marching, breaks off on death
    scepter.rotation.x = 0.5 - armUp * 0.45 + slam * 0.55 + dead * 0.9;
    scepterTop.rotation.z = dead * 1.15;
    scepterTop.rotation.x = dead * 0.7;
    scepterTop.position.set(dead * 0.55, 2.1 - dead * 0.85, dead * 0.3);
    P.head.rotation.y = Math.sin(t * 0.5) * 0.11 * alive * (1 - attackAmt) * (1 - armUp);
    P.head.rotation.x = 0.03 + Math.sin(t * 0.9) * 0.04 * alive + phase2Amt * 0.13
      + attackAmt * 0.16 * alive - armUp * 0.45 + slam * 0.3 - dead * 0.3;
    P.jaw.rotation.x = BASE.jaw + Math.max(br, 0) * 0.07 * alive
      + (attackAmt * 0.5 + phase2Amt * 0.18 + armUp * 0.65 + slam * 0.25) * alive
      + dead * 0.6;
    P.tongue.scale.set(0.85, 0.3, 1.6 + attackAmt * 0.6 * alive + armUp * 0.4);
    eyeMat.emissiveIntensity = alive * (2.5 + phase2Amt * 2.8 + attackAmt * 1.0
      + armUp * 1.2 + Math.sin(t * 7) * 0.5 * phase2Amt) + dead * 0.06;
    // halo slowly rotates; emblem + halo + scepter sun extinguish on death
    halo.rotation.z = t * (0.35 + phase2Amt * 0.5) * alive;
    halo.scale.setScalar(Math.max(0.25, 1 - dead * 0.75));
    haloMat.emissiveIntensity = (1.35 + phase2Amt * 0.8 + armUp * 0.9
      + Math.sin(t * 3.2) * 0.25) * alive + dead * 0.04;
    sunGold.emissiveIntensity = (0.5 + phase2Amt * 0.35 + armUp * 0.4) * alive + dead * 0.08;
    emblemGroup.rotation.z = Math.sin(breathPhase * 0.5) * 0.02 * alive;
    emblemGroup.scale.setScalar(1 + br * 0.03 * alive - dead * 0.12);
    // weak core pulse (game also toggles weakCore.visible with weakExposed)
    const exposed = state.weakExposed;
    const pulse = Math.sin(t * (4.6 + phase2Amt * 2.6));
    if (exposed === false) {
      weak.material.emissiveIntensity = 0.55 + pulse * 0.15;
      weak.scale.setScalar(1.2 * alive + dead * 0.4);
    } else {
      const boost = exposed === true ? 1.45 : 1;
      weak.material.emissiveIntensity = (2.4 + pulse * 1.0) * boost * alive + dead * 0.05;
      weak.scale.setScalar(((1.32 + pulse * 0.15) * (exposed === true ? 1.22 : 1)) * alive
        + dead * 0.4);
    }
  }
  bakeVertexAO(root, { strength: 0.30, dirt: 0.45, seed: 17 }); // phase 3 AO/grime
  update(0);
  return {
    group: root, parts: P, update, height: 6.0,
    weakLocal: new THREE.Vector3(0, 3.5, 1.38), // belly sun-emblem core, rest pose
    hitSpheres: [
      { c: new THREE.Vector3(0, 5.35, 0.4), r: 0.7, part: 'head' },
      { c: new THREE.Vector3(0, 4.35, 0.3), r: 0.88, part: 'body' },
      { c: new THREE.Vector3(0, 3.3, 0.4), r: 1.2, part: 'body' },
      { c: new THREE.Vector3(-1.35, 3.85, 0.1), r: 0.55, part: 'body' },
      { c: new THREE.Vector3(1.35, 3.85, 0.1), r: 0.55, part: 'body' },
      { c: new THREE.Vector3(-0.62, 1.05, 0), r: 0.58, part: 'leg' },
      { c: new THREE.Vector3(0.62, 1.05, 0), r: 0.58, part: 'leg' },
    ],
  };
}
