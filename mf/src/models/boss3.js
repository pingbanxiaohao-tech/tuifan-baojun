// 蛤蟆王 (Toad King) — QUADRUPED monster, stage 3 swamp.
// 四肢趴地蛙姿 (user: 三四关怪物不用站着): huge low wide toad body on
// four limbs, front webbed hands planted, massive folded hind legs at the
// sides, head low at the front with stalk eyes + reed/bone crown.
// Local length ~5.4 (game scales 2.05x ≈ 11m long, ~6m tall at crown),
// same size class / oppression as before, just animal posture.
// Weak point: glowing core inside translucent THROAT poison sac under jaw.
// Movement: crouch -> hop (hind legs extend) -> land; attack = tongue lash
// + front-hand swipe. Exclusive death: rolls onto its back, belly up,
// four limbs sprawling/twitching, throat sac deflates.
// update(t,{speed,attacking,phase2,dead,weakExposed,jumping,jumpK,crouch})
import * as THREE from 'three';
import { MAT, normalFromTex } from '../materials.js?v=20261227-1509';
import { mesh, sphere, capsule, cyl, torus, ell, group, mergeByMaterial, grimify, scarSlash, muscle, fold, vein, stitches, rivets, tufts, bakeVertexAO, remergeJoints } from './helpers.js?v=20261227-1509';

function skinTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'); x.scale(2, 2); // 3A phase2: 512 canvas
  x.fillStyle = '#2b361c'; x.fillRect(0, 0, 256, 256);
  let seed = 1357911;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 700; i++) {
    const r = 3 + rnd() * 16;
    x.fillStyle = rnd() < 0.45 ? `rgba(38,52,22,${0.15 + rnd() * 0.3})`
      : rnd() < 0.6 ? `rgba(96,110,52,${0.12 + rnd() * 0.25})`
      : `rgba(70,62,34,${0.12 + rnd() * 0.25})`;
    x.beginPath(); x.arc(rnd() * 256, rnd() * 256, r, 0, 7); x.fill();
  }
  for (let i = 0; i < 260; i++) {
    const wx = rnd() * 256, wy = rnd() * 256, r = 1.6 + rnd() * 4.2;
    x.fillStyle = `rgba(150,158,96,${0.35 + rnd() * 0.4})`;
    x.beginPath(); x.arc(wx, wy, r, 0, 7); x.fill();
    x.fillStyle = `rgba(24,32,14,${0.4 + rnd() * 0.35})`;
    x.beginPath(); x.arc(wx + r * 0.25, wy + r * 0.2, r * 0.42, 0, 7); x.fill();
  }
  for (let i = 0; i < 36; i++) {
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
    normalMap: normalFromTex(skinTex), normalScale: new THREE.Vector2(0.8, 0.8), envMapIntensity: 0.5 });
  const skinDark = new THREE.MeshStandardMaterial({ map: skinTex, color: 0x8a9678,
    roughness: 0.5, envMapIntensity: 0.42 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0x5f6242, roughness: 0.55,
    envMapIntensity: 0.35 });
  const sacMat = new THREE.MeshStandardMaterial({ color: 0x3e501c, roughness: 0.35,
    transparent: true, opacity: 0.86, emissive: 0x243d06, emissiveIntensity: 0.38,
    envMapIntensity: 0.6 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x2a1c00,
    emissive: 0xffc81e, emissiveIntensity: 2.4, roughness: 0.25 });
  const reed = new THREE.MeshStandardMaterial({ color: 0x3c4624, roughness: 0.9, envMapIntensity: 0.15 });
  const root = group(0, 0, 0);
  const body = group(0, 0, 0); root.add(body);       // death roll pivot
  const rig = group(0, 0, 0); body.add(rig);         // crouch/hop pitch
  const P = { root, body, eyeMaterial: eyeMat };
  let seed = 97531;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lump = (parent, x, y, z, r, sx = 1, sy = 0.85, sz = 1, mat = skinDark) =>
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
  const wart = (parent, x, y, z, r) => {
    parent.add(ell(sphere(r, skinDark, x, y, z, 10, 8), 1, 0.8, 1));
    const tip = sphere(r * 0.42, sacMat, x, y + r * 0.55, z, 8, 6);
    tip.castShadow = false; parent.add(tip);
  };
  // webbed foot/hand planted flat on the ground, toes forward (+Z)
  const webbedFoot = (parent, scale = 1) => {
    const foot = group(0, 0, 0); foot.userData.noMerge = true; parent.add(foot);
    foot.add(ell(sphere(0.34 * scale, skinDark, 0, 0.02, 0.08 * scale, 16, 12), 1.2, 0.4, 1.55));
    for (let i = 0; i < 4; i++) {
      const tx = (i - 1.5) * 0.21 * scale;
      const seg = capsule(0.07 * scale, 0.36 * scale, skin, tx, 0.03, 0.48 * scale);
      seg.rotation.x = Math.PI / 2.1; seg.rotation.y = (i - 1.5) * 0.24; foot.add(seg);
      const claw = tooth(foot, tx * 1.3, 0.02, 0.82 * scale, 0.05 * scale, 0.28 * scale, false, 0);
      claw.rotation.x = Math.PI / 2.2;
      if (i < 3) {
        const web = ell(sphere(0.16 * scale, sacMat, tx + 0.1 * scale, 0.0, 0.55 * scale, 10, 8), 0.75, 0.2, 1.5);
        web.castShadow = false; foot.add(web);
      }
    }
    return foot;
  };

  // ---------- torso: huge low toad body, horizontal ----------
  const torso = group(0, 0, 0); rig.add(torso); P.torso = torso;
  const belly = ell(sphere(1.28, skin, 0, 1.5, -0.25, 28, 20), 1.02, 0.76, 1.5);
  belly.userData.noMerge = true; torso.add(belly); P.belly = belly;
  // pale throat/belly plate low at the front underside
  torso.add(ell(sphere(0.92, bellyMat, 0, 1.05, 0.75, 22, 16), 0.95, 0.72, 1.15));
  // shoulder + hip muscle masses
  lump(torso, -0.85, 1.85, 0.95, 0.62, 1, 0.9, 1.2, skin);
  lump(torso, 0.85, 1.85, 0.95, 0.62, 1, 0.9, 1.2, skin);
  lump(torso, -0.9, 1.8, -1.5, 0.68, 1, 0.95, 1.25, skin);
  lump(torso, 0.9, 1.8, -1.5, 0.68, 1, 0.95, 1.25, skin);
  // warts over the back
  for (let i = 0; i < 30; i++) {
    const a = (rnd() - 0.5) * 2.1, z = -1.95 + rnd() * 3.3;
    const x = Math.sin(a) * 1.18, y = 1.5 + Math.cos(a) * 0.92;
    wart(torso, x, y, z, 0.09 + rnd() * 0.14);
  }
  // dorsal ridge spikes along the spine
  for (let i = 0; i < 7; i++) {
    const sp = mesh(new THREE.ConeGeometry(0.14 - i * 0.008, 0.55 - i * 0.03, 10), skinDark,
      0, 2.42 - Math.abs(i - 3) * 0.07, 1.15 - i * 0.52);
    sp.rotation.x = -0.5; torso.add(sp);
  }
  // big poison sacs on the back (pulse in update)
  P.sacs = [];
  for (const [sx, sy, sz, sr] of [[-0.72, 2.28, 0.55, 0.36], [0.72, 2.28, 0.55, 0.36],
      [-0.62, 2.32, -0.55, 0.33], [0.62, 2.32, -0.55, 0.33], [0, 2.38, -1.45, 0.38]]) {
    const sac = ell(sphere(sr, sacMat, sx, sy, sz, 16, 12), 1, 0.88, 1);
    sac.castShadow = false; sac.userData.noMerge = true; torso.add(sac); P.sacs.push(sac);
    wart(torso, sx, sy + sr * 0.8, sz, 0.09);
  }
  // tattered reed/moss cloak strips draped over the back
  for (let i = 0; i < 10; i++) {
    const a = (i / 9 - 0.5) * 2.2, z = 0.7 - (i % 3) * 0.85;
    const strip = ell(cyl(0.14, 0.02, 1.15 + rnd() * 0.5, reed,
      Math.sin(a) * 1.15, 1.95, z, 8), 1.3, 1, 0.45);
    strip.rotation.z = Math.sin(a) * 0.5; strip.rotation.x = -0.25; torso.add(strip);
  }
  // giant bone club strapped across the back (quadruped: not held)
  const club = group(0.45, 2.55, -0.5); club.rotation.set(1.25, 0, 0.5);
  club.userData.noMerge = true; torso.add(club); P.weapon = club;
  club.add(cyl(0.09, 0.13, 1.6, MAT.bone, 0, 0.45, 0, 12));
  club.add(ell(sphere(0.32, MAT.bone, 0, 1.35, 0, 14, 10), 1, 1.25, 1));
  club.add(ell(sphere(0.2, MAT.bone, 0.2, 1.1, 0.1, 12, 9), 1, 1.2, 1));
  club.add(ell(sphere(0.18, MAT.bone, -0.17, 1.5, -0.06, 12, 9), 1, 1.2, 1));
  for (let i = 0; i < 5; i++) {
    const wrap = torus(0.14, 0.035, reed, 0, -0.15 + i * 0.15, 0);
    wrap.rotation.x = Math.PI / 2; club.add(wrap);
  }
  // bone necklace hanging at the front of the neck
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 1.9;
    const rib = torus(0.14, 0.034, MAT.bone, Math.sin(a) * 0.82,
      1.62 - Math.cos(a) * 0.28, 1.62 + Math.cos(a) * 0.28, Math.PI * 1.2);
    rib.rotation.set(0.5, a, 1.2); torso.add(rib);
  }
  tube(torso, [[-0.8, 1.95, 1.45], [-0.45, 1.45, 1.95], [0, 1.36, 2.05],
    [0.45, 1.45, 1.95], [0.8, 1.95, 1.45]], 0.038, MAT.crackDark, 28);

  // ---------- front legs: planted arms, webbed hands on ground ----------
  for (const s of [-1, 1]) {
    const shoulder = group(0.92 * s, 1.62, 1.02); shoulder.userData.noMerge = true; rig.add(shoulder);
    lump(shoulder, 0.1 * s, 0.12, 0, 0.5, 1, 0.95, 1.1, skin);
    wart(shoulder, 0.3 * s, 0.4, 0.15, 0.13);
    const upper = capsule(0.3, 0.5, skin, 0.12 * s, -0.42, 0.02);
    upper.rotation.z = 0.18 * s; shoulder.add(upper);
    const elbow = group(0.24 * s, -0.82, 0.06); elbow.userData.noMerge = true; shoulder.add(elbow);
    elbow.add(capsule(0.21, 0.42, skinDark, 0.02 * s, -0.34, 0.04));
    lump(elbow, 0.08 * s, -0.3, 0.1, 0.2, 1, 1, 1, skin);
    const hand = group(0.04 * s, -0.72, 0.14); hand.userData.noMerge = true; elbow.add(hand);
    webbedFoot(hand, 0.92);
    P[s < 0 ? 'shoulderL' : 'shoulderR'] = shoulder;
    P[s < 0 ? 'elbowL' : 'elbowR'] = elbow;
    P[s < 0 ? 'handL' : 'handR'] = hand;
  }

  // ---------- hind legs: massive folded frog thighs at the sides ----------
  for (const s of [-1, 1]) {
    const hip = group(1.02 * s, 1.42, -1.42); hip.userData.noMerge = true; rig.add(hip);
    // thigh: huge horizontal muscle pointing forward along the flank
    const thigh = ell(sphere(0.62, skin, 0.28 * s, -0.18, 0.42, 18, 13), 0.82, 0.92, 1.65);
    hip.add(thigh);
    lump(hip, 0.42 * s, -0.05, 0.15, 0.42, 0.9, 1.1, 1.3, skin);
    wart(hip, 0.55 * s, 0.28, 0.55, 0.15); wart(hip, 0.5 * s, 0.12, 1.05, 0.11);
    const knee = group(0.34 * s, -0.42, 1.32); knee.userData.noMerge = true; hip.add(knee);
    // shin folds back down to the ankle beside the body
    const shin = capsule(0.24, 0.62, skinDark, 0.02 * s, -0.3, -0.34);
    shin.rotation.x = 0.72; knee.add(shin);
    lump(knee, 0, -0.12, -0.1, 0.26, 0.95, 1, 1.2, skin);
    const ankle = group(0.06 * s, -0.92, -0.78); ankle.userData.noMerge = true; knee.add(ankle);
    webbedFoot(ankle, 1.18); // long hind foot flat, toes forward
    P[s < 0 ? 'hipL' : 'hipR'] = hip;
    P[s < 0 ? 'kneeL' : 'kneeR'] = knee;
    P[s < 0 ? 'ankleL' : 'ankleR'] = ankle;
  }

  // ---------- head: low wide toad skull at the front, THROAT SAC weak ----------
  const neck = group(0, 1.78, 1.55); rig.add(neck); P.neck = neck;
  neck.add(ell(sphere(0.62, skinDark, 0, -0.08, -0.25, 18, 13), 1.15, 0.9, 1));
  // throat poison sac (front, below jaw): translucent sac + glowing core = WEAK
  const throat = group(0, -0.52, 0.62); throat.userData.noMerge = true; neck.add(throat); P.throat = throat;
  const sacOuter = ell(sphere(0.48, sacMat, 0, -0.14, 0.24, 22, 16), 1.08, 1.12, 0.9);
  sacOuter.castShadow = false; sacOuter.userData.noMerge = true; throat.add(sacOuter);
  P.throatSac = sacOuter;
  for (let i = 0; i < 7; i++) {
    const b = sphere(0.05 + rnd() * 0.06, sacMat,
      (rnd() - 0.5) * 0.58, -0.4 + rnd() * 0.55, 0.46 + rnd() * 0.12, 9, 7);
    b.castShadow = false; throat.add(b);
  }
  const weak = sphere(0.2, MAT.weakCore.clone(), 0, -0.14, 0.58, 20, 14);
  weak.material.color.set(0x7ab83a); weak.material.emissive.set(0x3d6e08);
  weak.castShadow = false; weak.userData.noMerge = true; throat.add(weak);
  P.weakCore = weak;
  const head = group(0, 0.18, 0.42); head.userData.noMerge = true; neck.add(head); P.head = head;
  const skull = ell(sphere(0.78, skin, 0, 0.22, 0, 24, 18), 1.14, 0.88, 1.02);
  head.add(skull);
  lump(head, -0.58, -0.02, 0.3, 0.29, 1, 0.9, 1, skin);
  lump(head, 0.58, -0.02, 0.3, 0.29, 1, 0.9, 1, skin);
  wart(head, -0.42, 0.58, 0.1, 0.12); wart(head, 0.44, 0.54, 0.04, 0.1);
  wart(head, 0, 0.72, -0.3, 0.13);
  for (const s of [-1, 1]) { // bulging stalk eyes on top
    const stalk = group(0.4 * s, 0.68, 0.2); head.add(stalk);
    stalk.add(ell(sphere(0.3, skinDark, 0, 0, 0, 16, 12), 1, 0.95, 1));
    stalk.add(ell(sphere(0.22, skin, 0, 0.1, 0.03, 16, 12), 1, 0.55, 1));
    head.add(sphere(0.16, MAT.socketDark, 0.38 * s, 0.68, 0.4, 14, 10));
    const eye = sphere(0.108, eyeMat, 0.4 * s, 0.7, 0.5, 14, 10);
    eye.castShadow = false; head.add(eye);
    const pupil = ell(sphere(0.075, MAT.eyeDark, 0.38 * s, 0.68, 0.58, 10, 8), 1.5, 0.45, 0.5);
    pupil.castShadow = false; head.add(pupil);
    head.add(sphere(0.055, MAT.socketDark, 0.18 * s, 0.26, 0.7, 9, 7)); // nostril
    wart(head, 0.4 * s, 0.44, 0.52, 0.09);
  }
  const jaw = group(0, -0.14, 0.16); jaw.userData.noMerge = true; head.add(jaw); P.jaw = jaw;
  jaw.add(ell(sphere(0.56, skinDark, 0, -0.16, 0.18, 18, 12), 1.16, 0.5, 1.08));
  jaw.add(ell(sphere(0.44, MAT.mouthDark, 0, 0.02, 0.34, 16, 11), 1.18, 0.42, 0.98));
  const tongue = ell(sphere(0.25, MAT.tongue, 0, -0.05, 0.56, 14, 10), 0.82, 0.32, 1.7);
  tongue.userData.noMerge = true; jaw.add(tongue); P.tongue = tongue;
  for (let i = 0; i < 8; i++) {
    const fx = (i - 3.5) * 0.15;
    tooth(head, fx, -0.08, 0.64 - Math.abs(i - 3.5) * 0.03, 0.046, i % 2 ? 0.32 : 0.2, true, (i - 3.5) * 0.05);
    tooth(jaw, fx * 0.92, 0.08, 0.58, 0.04, 0.19, false, 0);
  }
  tooth(head, -0.62, -0.04, 0.48, 0.078, 0.54, true, 0.2);
  tooth(head, 0.62, -0.04, 0.48, 0.078, 0.54, true, -0.2);
  // reed + bone crown, tilted
  const crown = group(0.1, 0.88, -0.18); crown.rotation.z = -0.14; head.add(crown);
  const band = torus(0.48, 0.07, reed, 0, 0, 0); band.rotation.x = Math.PI / 2; crown.add(band);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2;
    const spike = mesh(new THREE.ConeGeometry(0.055, 0.5 + (i % 3) * 0.16, 8),
      i % 3 === 0 ? MAT.bone : reed, Math.cos(a) * 0.48, 0.3, Math.sin(a) * 0.48);
    spike.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); crown.add(spike);
    if (i % 3 === 1) crown.add(sphere(0.07, sacMat, Math.cos(a) * 0.52, 0.12, Math.sin(a) * 0.52, 9, 7));
  }

  // 去卡通: eye-scar, jaw gouges, bigger back bone spikes, angry brow ridges
  scarSlash(head, 0.52, 0.42, 0.62, 0.34, 0.65);
  scarSlash(torso, -0.95, 1.95, 0.95, 0.5, -0.8);
  for (const s of [-1, 1]) {
    const brow2 = ell(sphere(0.3, skinDark, 0.4 * s, 0.86, 0.42, 13, 9), 1.25, 0.4, 0.65);
    brow2.rotation.z = -0.45 * s; head.add(brow2);
    for (let i = 0; i < 3; i++) {
      const sp = mesh(new THREE.ConeGeometry(0.11, 0.85 - i * 0.14, 9), MAT.bone,
        (0.85 + i * 0.18) * s, 2.35 - i * 0.22, 0.55 - i * 0.75);
      sp.rotation.set(-0.55, 0, -0.65 * s); torso.add(sp);
    }
  }

  // ---- phase 3 detail: toad muscle, skin folds, throat veins ----
  for (const [sh, el, hip, knee, s] of [[P.shoulderL, P.elbowL, P.hipL, P.kneeL, -1],
      [P.shoulderR, P.elbowR, P.hipR, P.kneeR, 1]]) {
    const up = muscle(0.26, 0.42, skin, 0.13 * s, -0.40, 0.10); up.rotation.z = 0.16 * s; sh.add(up);
    const fo = muscle(0.18, 0.36, skinDark, 0.04 * s, -0.32, 0.12); el.add(fo);
    const thigh = muscle(0.34, 0.7, skin, 0.34 * s, -0.10, 0.55); thigh.rotation.x = Math.PI / 2 - 0.15; hip.add(thigh);
    const calf = muscle(0.20, 0.5, skinDark, 0.02 * s, -0.34, -0.26); calf.rotation.x = 0.72; knee.add(calf);
    vein(sh, [[0.18 * s, -0.14, 0.34], [0.28 * s, -0.44, 0.36], [0.22 * s, -0.70, 0.28]], 0.02, sacMat);
    fold(el, 0.04 * s, -0.62, 0.24, 0.18, 0.04, skinDark, { rz: 2.8, arc: 2.1 });
  }
  for (let i = 0; i < 4; i++) // dorsal skin folds between the sacs
    fold(torso, 0, 2.30 - Math.abs(i - 1.5) * 0.10, 0.95 - i * 0.85, 0.95, 0.07, skinDark,
      { rz: 2.75, arc: 2.5, rx: -0.5 });
  for (const s of [-1, 1]) {
    vein(P.throat, [[0.34 * s, 0.18, 0.42], [0.46 * s, -0.16, 0.52], [0.34 * s, -0.48, 0.44]], 0.028, sacMat); // sac side veins, core clear
    fold(head, 0.42 * s, 0.52, 0.52, 0.24, 0.05, skinDark, { rz: s > 0 ? 2.6 : 0.55, arc: 2.2 }); // eyelid fold
    fold(head, 0.58 * s, -0.10, 0.46, 0.26, 0.05, skinDark, { rz: s > 0 ? 2.4 : 0.75, arc: 2.1 }); // jaw fold
    vein(torso, [[0.95 * s, 1.95, 0.85], [1.12 * s, 1.62, 0.35], [1.02 * s, 1.30, -0.25]], 0.026, sacMat);
  }
  fold(head, 0, 0.58, 0.55, 0.42, 0.05, skinDark, { rz: 2.85, arc: 2.4 }); // brow crease
  remergeJoints(P);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  weak.castShadow = false; sacOuter.castShadow = false;
  for (const j of [P.handL, P.handR, P.elbowL, P.elbowR, P.shoulderL, P.shoulderR,
      P.ankleL, P.ankleR, P.kneeL, P.kneeR, P.hipL, P.hipR, P.weapon, jaw, throat,
      torso, head, neck]) mergeByMaterial(j);

  let lastT = null, breathPhase = 0, swingPhase = 0, wasAttacking = false;
  let attackAmt = 0, phase2Amt = 0, deadAmt = 0;
  const ease = x => x * x * (3 - 2 * x);
  function update(t, state = {}) {
    const tt = Number.isFinite(t) ? t : (lastT ?? 0); t = tt;
    const dt = lastT === null || tt < lastT ? 0.016 : clamp(tt - lastT, 0, 0.05);
    lastT = tt;
    // Skill-pose layer adds torX/torZ/torY2 offsets after update();
    // quadruped torso base must reset every frame or the offsets
    // accumulate and the torso (frog bone club on its back) slowly
    // flips to the front -- the jump "mirror image" on device.
    torso.rotation.set(0, 0, 0); torso.position.y = 0;
    const speed = Number.isFinite(state.speed) ? Math.min(12, Math.max(0, state.speed)) : 0; // 毒 speed 此前 NaN 永久毒化步态相位
    const attacking = state.attacking === true;
    const jumping = state.jumping === true;
    const jumpK = clamp(state.jumpK ?? 0, 0, 1);
    const crouch = clamp(state.crouch ?? 0, 0, 1);
    if (attacking && !wasAttacking) swingPhase = 0;
    wasAttacking = attacking;
    if (attacking) swingPhase = (swingPhase + dt / 0.9) % 1;
    const lerpAmt = (cur, target, rate) => cur + (target - cur) * Math.min(1, dt * rate);
    attackAmt = lerpAmt(attackAmt, attacking ? 1 : 0, 9);
    phase2Amt = lerpAmt(phase2Amt, state.phase2 ? 1 : 0, 2.2);
    deadAmt = lerpAmt(deadAmt, state.dead ? 1 : 0, 1.4);
    const dead = ease(deadAmt), alive = 1 - dead;
    breathPhase += dt * (2.1 + phase2Amt * 1.5) * alive;
    const br = Math.sin(breathPhase);
    const hopAmp = clamp(speed / 2.6, 0, 1) * alive * (jumping ? 0 : 1);
    const hopBounce = Math.abs(Math.sin(t * 5.2)) * 0.09 * hopAmp;
    const chopP = swingPhase;
    const chopV = (chopP < 0.4 ? -Math.sin(chopP / 0.4 * Math.PI / 2)
      : Math.sin((chopP - 0.4) / 0.6 * Math.PI)) * attackAmt * alive;
    const air = jumping ? Math.sin(jumpK * Math.PI) : 0;
    const extend = jumping ? clamp(1 - Math.abs(jumpK - 0.35) * 2.4, 0, 1) : 0;
    // body: crouch sinks + pitches nose-down; hop pitches up then down
    rig.position.y = hopBounce - crouch * 0.42 * alive + air * 0.1 * alive;
    rig.rotation.x = crouch * 0.16 * alive - air * (jumpK < 0.5 ? 0.34 : -0.2) * alive
      + Math.max(chopV, 0) * 0.12 + br * 0.012 * alive;
    rig.rotation.z = Math.sin(t * 5.2) * 0.03 * hopAmp;
    P.belly.scale.set(1.02 + br * 0.016 * alive, 0.76 + br * 0.012 * alive,
      1.5 + br * 0.02 * alive);
    // exclusive death: roll onto BACK, belly up, limbs sprawl/twitch
    const twitch = dead > 0.4 && dead < 1 ? Math.sin(t * 22) * 0.09 * (1 - dead) : 0;
    body.rotation.z = 2.72 * dead;
    body.rotation.x = -0.14 * dead;
    body.position.y = 1.5 * dead;
    body.position.x = -0.5 * dead;
    // hind legs: folded at rest/crouch, extend straight back in the hop
    for (const [hip, knee, ankle, s] of [[P.hipL, P.kneeL, P.ankleL, -1],
        [P.hipR, P.kneeR, P.ankleR, 1]]) {
      hip.rotation.x = (-crouch * 0.28 + extend * 0.95 + air * 0.2) * alive + dead * 0.5 + twitch * s;
      hip.rotation.z = (0.06 + crouch * 0.16) * s * alive + dead * 0.75 * s;
      knee.rotation.x = (-crouch * 0.35 - extend * 0.85 + (jumping ? (1 - extend) * 0.4 : 0)) * alive
        - dead * 0.35;
      ankle.rotation.x = (crouch * 0.3 + extend * 0.75) * alive - dead * 0.4;
    }
    // front legs: planted; crouch bends elbows, hop reaches forward,
    // attack swipes the right hand + tongue lash
    const swipe = Math.max(chopV, 0);
    P.shoulderL.rotation.x = (crouch * 0.34 - air * 0.75 - 0.25 * attackAmt) * alive - dead * 0.9;
    P.shoulderL.rotation.z = (0.1 + phase2Amt * 0.08) * alive + dead * 0.9;
    P.shoulderR.rotation.x = (crouch * 0.34 - air * 0.75 + chopV * 1.55) * alive - dead * 1.05;
    P.shoulderR.rotation.z = (-0.1 - phase2Amt * 0.08 - swipe * 0.3) * alive - dead * 0.9;
    P.elbowL.rotation.x = (-0.14 - crouch * 0.55 + air * 0.3 - 0.3 * attackAmt) * alive + dead * 0.4;
    P.elbowR.rotation.x = (-0.14 - crouch * 0.55 + air * 0.3 + swipe * 0.55
      + Math.max(-chopV, 0) * 0.6) * alive + dead * 0.5;
    P.handL.rotation.x = (crouch * 0.3 - air * 0.25) * alive;
    P.handR.rotation.x = (crouch * 0.3 - air * 0.25 - swipe * 0.5) * alive;
    P.head.rotation.y = Math.sin(t * 0.45) * 0.12 * alive * (1 - attackAmt);
    P.head.rotation.x = (0.05 + Math.sin(t * 0.85) * 0.04 + phase2Amt * 0.1
      + attackAmt * 0.14 - air * 0.18 + crouch * 0.14) * alive - dead * 0.25;
    P.jaw.rotation.x = (0.08 + Math.max(br, 0) * 0.1 + attackAmt * 0.55
      + phase2Amt * 0.2) * alive + dead * 0.65;
    P.tongue.scale.set(0.82, 0.32, 1.7 + attackAmt * 1.9 * alive);
    eyeMat.emissiveIntensity = alive * (2.3 + phase2Amt * 2.6 + attackAmt * 0.9
      + Math.sin(t * 7) * 0.5 * phase2Amt) + dead * 0.08;
    const exposed = state.weakExposed;
    const pressure = exposed ? 1 : 0.35 + phase2Amt * 0.4 + attackAmt * 0.25;
    const sacScale = (1 + Math.max(br, 0) * 0.17 + pressure * 0.24) * alive + dead * 0.3;
    P.throatSac.scale.set(1.08 * sacScale, 1.12 * sacScale, 0.9 * sacScale);
    P.throatSac.material.emissiveIntensity = (0.16 + pressure * 0.34) * alive + dead * 0.03;
    P.sacs.forEach((sac, i) => {
      const k = 1 + Math.sin(t * (2.6 + i * 0.5) + i * 1.7) * 0.07 * (0.4 + pressure);
      sac.scale.set(k, 0.88 * k, k);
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
  bakeVertexAO(root, { strength: 0.34, dirt: 0.5, seed: 9 }); // phase 3 AO/grime (before grimify clones)
  grimify(root, { dark: 0.58, desat: 0.45, noise: 1.35, seed: 37 });
  update(0);
  return {
    group: root, parts: P, update, height: 3.1,
    weakLocal: new THREE.Vector3(0, 1.12, 2.75), // throat sac, front-low
    hitSpheres: [
      { c: new THREE.Vector3(0, 2.05, 2.05), r: 0.85, part: 'head' },
      { c: new THREE.Vector3(0, 1.6, 0.7), r: 1.35, part: 'body' },
      { c: new THREE.Vector3(0, 1.55, -1.15), r: 1.4, part: 'body' },
      { c: new THREE.Vector3(-1.15, 0.85, 1.15), r: 0.55, part: 'leg' },
      { c: new THREE.Vector3(1.15, 0.85, 1.15), r: 0.55, part: 'leg' },
      { c: new THREE.Vector3(-1.45, 0.95, -1.15), r: 0.72, part: 'leg' },
      { c: new THREE.Vector3(1.45, 0.95, -1.15), r: 0.72, part: 'leg' },
    ],
  };
}
