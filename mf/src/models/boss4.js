// 雪域猛虎 (THE FROST TIGER) — MONSTER version, stage 4 snowfield.
// Tall/narrow oppressive silhouette (~5.9 local, game scales 2.05x ≈ 12m,
// same size class as stages 1-3). Giant snow tiger: orange-white striped
// fur, saber fangs, red eyes, ice-crystal clusters on shoulders/back,
// gold collar + prayer-flag strips, long striped tail with ice tip.
// Weak point: glowing ICE CRYSTAL core in the chest (front), x4 exposed.
// Exclusive death: collapses onto its side, chest crystal shatters.
// update(t,{speed,attacking,phase2,dead,weakExposed,jumping,jumpK,crouch})
// jumping = pounce (扑击) pose.
import * as THREE from 'three';
import { MAT } from '../materials.js?v=20261215-0830';
import { mesh, sphere, capsule, cyl, torus, lathe, ell, group, mergeByMaterial } from './helpers.js?v=20261215-0830';

function furTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#c96a28'); g.addColorStop(0.55, '#d97e36'); g.addColorStop(1, '#e8a558');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  let seed = 24681357;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 420; i++) { // fur mottling
    x.fillStyle = rnd() < 0.5 ? `rgba(150,72,24,${0.1 + rnd() * 0.22})`
      : `rgba(244,190,120,${0.1 + rnd() * 0.2})`;
    x.beginPath(); x.arc(rnd() * 256, rnd() * 256, 3 + rnd() * 13, 0, 7); x.fill();
  }
  // bold black tiger stripes: tapered diagonal bands
  for (let i = 0; i < 15; i++) {
    const sx = i * 18 + rnd() * 8, w = 5 + rnd() * 6, lean = (rnd() - 0.5) * 46;
    x.fillStyle = `rgba(26,18,14,${0.82 + rnd() * 0.15})`;
    x.beginPath();
    x.moveTo(sx, -6); x.lineTo(sx + w, -6);
    x.lineTo(sx + lean + w * 0.35, 262); x.lineTo(sx + lean - w * 0.35, 262);
    x.closePath(); x.fill();
    // forked stripe tip
    x.beginPath(); x.moveTo(sx + lean * 0.55, 120 + rnd() * 60);
    x.lineTo(sx + lean * 0.55 + 26, 190 + rnd() * 50);
    x.lineTo(sx + lean * 0.55 + 6, 196 + rnd() * 40); x.closePath(); x.fill();
  }
  for (let i = 0; i < 180; i++) { // snow dusting on fur
    x.fillStyle = `rgba(240,248,252,${0.12 + rnd() * 0.3})`;
    x.beginPath(); x.arc(rnd() * 256, rnd() * 256, 1 + rnd() * 3.4, 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; return t;
}

export function buildBoss4() {
  const furTex = furTexture();
  const fur = new THREE.MeshStandardMaterial({ map: furTex, roughness: 0.72,
    bumpMap: furTex, bumpScale: 0.45, envMapIntensity: 0.32 });
  const furDark = new THREE.MeshStandardMaterial({ map: furTex, color: 0xb98a68,
    roughness: 0.78, envMapIntensity: 0.28 });
  const whiteFur = new THREE.MeshStandardMaterial({ color: 0xf0e9dc, roughness: 0.8,
    envMapIntensity: 0.3 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x201612, roughness: 0.85, envMapIntensity: 0.18 });
  const iceMat = new THREE.MeshStandardMaterial({ color: 0x9fd8ee, roughness: 0.16,
    transparent: true, opacity: 0.86, emissive: 0x2a7aa8, emissiveIntensity: 0.85,
    envMapIntensity: 0.9 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x330000,
    emissive: 0xff2010, emissiveIntensity: 2.6, roughness: 0.2 });
  const flagMats = [0x2a5aa8, 0xf0ead8, 0xc03028, 0x3a8a4a, 0xe8b83a].map(col =>
    new THREE.MeshStandardMaterial({ color: col, roughness: 0.9, envMapIntensity: 0.2, side: THREE.DoubleSide }));
  const root = group(0, 0, 0);
  const body = group(0, 0, 0); root.add(body);
  body.scale.set(0.86, 1.18, 0.92); // tall + narrow, oppressive
  const P = { root, body, eyeMaterial: eyeMat };
  let seed = 13579;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lump = (parent, x, y, z, r, sx = 1, sy = 0.85, sz = 1, mat = furDark) =>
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
  const iceShard = (parent, x, y, z, r, len, rx, rz) => {
    const m = mesh(new THREE.ConeGeometry(r, len, 7), iceMat, x, y, z);
    m.rotation.set(rx, 0, rz); m.castShadow = false; parent.add(m); return m;
  };
  const stripeBand = (parent, x, y, z, r, tilt = 0.25) => {
    const b = torus(r, 0.045, stripeMat, x, y, z);
    b.rotation.set(Math.PI / 2 + tilt, 0, tilt * 0.6); parent.add(b); return b;
  };

  // ---------- hind legs: digitigrade tiger legs, huge paws + claws ----------
  for (const s of [-1, 1]) {
    const hip = group(0.5 * s, 1.78, -0.05); body.add(hip);
    const thigh = capsule(0.48, 0.68, fur, 0.14 * s, -0.46, 0.02);
    thigh.rotation.z = 0.2 * s; hip.add(thigh);
    lump(hip, 0.3 * s, -0.34, 0.2, 0.37, 1, 1.25, 1, fur);
    stripeBand(hip, 0.2 * s, -0.34, 0.03, 0.47, 0.3 * s);
    stripeBand(hip, 0.26 * s, -0.68, 0.04, 0.42, -0.2 * s);
    iceShard(hip, 0.44 * s, -0.18, -0.14, 0.1, 0.5, -0.5, -0.5 * s);
    const knee = group(0.2 * s, -0.96, 0.06); knee.userData.noMerge = true; hip.add(knee);
    knee.add(capsule(0.28, 0.58, furDark, 0, -0.38, -0.02));
    lump(knee, 0, -0.34, -0.2, 0.25, 0.9, 1.3, 0.9, fur); // calf
    stripeBand(knee, 0, -0.3, -0.02, 0.29, 0.22);
    const ankle = group(0, -0.84, 0.02); ankle.userData.noMerge = true; knee.add(ankle);
    // huge paw: pad + 4 toes with ice claws, snow packed between
    const pad = ell(sphere(0.36, whiteFur, 0, -0.1, 0.2, 16, 12), 1.2, 0.44, 1.6);
    ankle.add(pad);
    const toe = group(0, -0.14, 0.64); toe.userData.noMerge = true; ankle.add(toe);
    for (let i = 0; i < 4; i++) {
      const tx = (i - 1.5) * 0.21;
      toe.add(ell(sphere(0.13, fur, tx, 0.02, 0.1, 12, 9), 1, 0.8, 1.5));
      const clawM = mesh(new THREE.ConeGeometry(0.055, 0.34, 9), iceMat, tx, -0.02, 0.42);
      clawM.rotation.x = Math.PI / 2.15; clawM.castShadow = false; toe.add(clawM);
    }
    P[s < 0 ? 'hipL' : 'hipR'] = hip;
    P[s < 0 ? 'kneeL' : 'kneeR'] = knee;
    P[s < 0 ? 'ankleL' : 'ankleR'] = ankle;
    P[s < 0 ? 'toeL' : 'toeR'] = toe;
  }

  // ---------- torso: striped tiger body, white chest, ice back, tail ----------
  const torso = group(0, 0, 0); body.add(torso); P.torso = torso;
  const belly = lathe([[0.02, 1.5], [0.66, 1.62], [0.98, 2.05], [1.04, 2.62],
    [0.96, 3.18], [0.76, 3.64], [0.44, 3.94], [0.02, 4.04]], fur, 0, 0, 0.02, 30);
  belly.userData.noMerge = true; torso.add(belly); P.belly = belly;
  // white chest/belly plate (front)
  const plate = ell(sphere(0.86, whiteFur, 0, 2.5, 0.44, 22, 16), 0.76, 1.18, 0.68);
  torso.add(plate);
  for (let i = 0; i < 4; i++) { // chest fur grooves
    const gr = torus(0.68 - i * 0.06, 0.03, furDark, 0, 1.9 + i * 0.42, 0.82 - i * 0.07);
    gr.scale.set(1, 0.55, 0.6); torso.add(gr);
  }
  // ice crystal clusters: shoulders + spine ridge (pulse glow in update)
  P.iceClusters = [];
  for (const [sx, sy, sz, big] of [[-0.82, 3.92, -0.3, 1], [0.82, 3.92, -0.3, 1],
      [-0.55, 3.35, -0.72, 0.8], [0.55, 3.35, -0.72, 0.8], [0, 2.75, -0.9, 0.9]]) {
    const cl = group(sx, sy, sz); cl.userData.noMerge = true; torso.add(cl);
    iceShard(cl, 0, 0.3 * big, 0, 0.17 * big, 0.95 * big, -0.35, sx * 0.35);
    iceShard(cl, 0.22 * Math.sign(sx || 1), 0.18 * big, 0.1, 0.12 * big, 0.66 * big, -0.2, -0.55 * Math.sign(sx || 1));
    iceShard(cl, -0.2 * Math.sign(sx || 1), 0.14 * big, -0.08, 0.1 * big, 0.55 * big, -0.55, 0.5 * Math.sign(sx || 1));
    P.iceClusters.push(cl);
  }
  for (let i = 0; i < 6; i++) // spine ice spikes
    iceShard(torso, 0, 3.95 - i * 0.42, -0.66 - Math.sin(i * 0.6) * 0.2,
      0.11 - i * 0.008, 0.52 - i * 0.03, -0.6, 0);
  // snow mantle over shoulders
  const mantle = ell(sphere(0.95, whiteFur, 0, 3.78, -0.18, 20, 14), 1.05, 0.5, 0.85);
  torso.add(mantle);
  // long striped tail with ice tip (animated sway)
  const tail = group(0, 1.95, -0.85); tail.userData.noMerge = true; torso.add(tail); P.tail = tail;
  tube(tail, [[0, 0, 0], [0.25, -0.5, -0.75], [0.15, -1.15, -1.25], [-0.3, -1.5, -1.5]],
    0.16, fur, 20);
  for (let i = 0; i < 4; i++)
    stripeBand(tail, 0.22 - i * 0.13, -0.45 - i * 0.33, -0.68 - i * 0.27, 0.17 - i * 0.015, 0.7);
  iceShard(tail, -0.38, -1.62, -1.58, 0.16, 0.72, 2.2, 0.4);
  // gold collar with bells + prayer-flag strips over chest sides
  const collar = torus(0.62, 0.09, MAT.gold, 0, 3.98, 0.1);
  collar.rotation.x = Math.PI / 2 - 0.18; torso.add(collar);
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 1.9;
    torso.add(sphere(0.09, MAT.gold, Math.sin(a) * 0.64, 3.9 - Math.cos(a) * 0.14,
      0.1 + Math.cos(a) * 0.6, 12, 9));
  }
  P.flags = [];
  for (const s of [-1, 1]) {
    const fg = group(0.78 * s, 3.95, 0.35); fg.userData.noMerge = true; torso.add(fg);
    for (let i = 0; i < 5; i++) {
      const flag = mesh(new THREE.PlaneGeometry(0.3, 0.42), flagMats[i],
        0.1 * s * i * 0.4, -0.28 - i * 0.4, 0.06 * i);
      flag.rotation.set(0.12, 0.5 * s, 0.14 * s); flag.castShadow = false; fg.add(flag);
    }
    P.flags.push(fg);
  }
  // ---------- CHEST ICE CRYSTAL = WEAK POINT (front) ----------
  const chest = group(0, 3.52, 0.72); chest.userData.noMerge = true; torso.add(chest);
  P.chest = chest;
  const cage = torus(0.42, 0.07, MAT.gold, 0, 0, 0.14); chest.add(cage);
  for (let i = 0; i < 6; i++) { // gold prongs holding the crystal
    const a = i / 6 * Math.PI * 2;
    const prong = cyl(0.035, 0.05, 0.5, MAT.gold, Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.2, 8);
    prong.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7 + Math.PI / 2 * 0);
    prong.rotation.x = Math.PI / 2.6; chest.add(prong);
  }
  const crystal = mesh(new THREE.OctahedronGeometry(0.4, 0), iceMat, 0, 0, 0.3);
  crystal.scale.set(0.85, 1.25, 0.85); crystal.castShadow = false;
  crystal.userData.noMerge = true; chest.add(crystal); P.crystal = crystal;
  for (let i = 0; i < 5; i++) { // small shards around crystal
    const a = i / 5 * Math.PI * 2 + 0.5;
    iceShard(chest, Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0.22, 0.09, 0.42,
      Math.PI / 2.4, -Math.cos(a) * 0.7);
  }
  const weak = sphere(0.2, MAT.weakCore.clone(), 0, 0, 0.44, 20, 14);
  weak.material.color.set(0xbfeaff); weak.material.emissive.set(0x35b6e8);
  weak.castShadow = false; weak.userData.noMerge = true; chest.add(weak);
  P.weakCore = weak;

  // ---------- arms: long tiger arms, huge claw paws ----------
  for (const s of [-1, 1]) {
    const shoulder = group(1.04 * s, 3.8, 0); shoulder.userData.noMerge = true; torso.add(shoulder);
    lump(shoulder, 0.14 * s, 0.06, 0, 0.53, 1, 0.95, 1, fur);
    iceShard(shoulder, 0.3 * s, 0.42, -0.16, 0.12, 0.62, -0.4, -0.45 * s);
    const upper = capsule(0.34, 0.64, fur, 0.15 * s, -0.44, 0);
    upper.rotation.z = 0.15 * s; shoulder.add(upper);
    stripeBand(shoulder, 0.2 * s, -0.4, 0, 0.36, 0.3 * s);
    const elbow = group(0.26 * s, -0.92, 0.02); elbow.userData.noMerge = true; shoulder.add(elbow);
    elbow.add(capsule(0.24, 0.6, furDark, 0.04 * s, -0.42, 0));
    lump(elbow, 0.1 * s, -0.36, 0.12, 0.22, 1, 1, 1, fur);
    stripeBand(elbow, 0.05 * s, -0.34, 0, 0.26, -0.2);
    const hand = group(0.08 * s, -0.9, 0.05); hand.userData.noMerge = true; elbow.add(hand);
    hand.add(ell(sphere(0.3, whiteFur, 0, -0.06, 0.04, 15, 11), 1, 1.05, 1.15));
    for (let i = 0; i < 4; i++) { // claw fingers
      const fx = (i - 1.5) * 0.15;
      hand.add(ell(sphere(0.11, fur, fx, -0.3, 0.14, 11, 8), 1, 1.15, 1.3));
      const clawM = mesh(new THREE.ConeGeometry(0.05, 0.42, 9), iceMat, fx, -0.52, 0.3);
      clawM.rotation.x = Math.PI * 0.78; clawM.castShadow = false; hand.add(clawM);
    }
    P[s < 0 ? 'shoulderL' : 'shoulderR'] = shoulder;
    P[s < 0 ? 'elbowL' : 'elbowR'] = elbow;
    P[s < 0 ? 'handL' : 'handR'] = hand;
  }

  // ---------- head: tiger skull, ears, saber fangs, red eyes ----------
  const neck = group(0, 4.0, 0.05); torso.add(neck); P.neck = neck;
  neck.add(capsule(0.36, 0.3, furDark, 0, 0.1, 0));
  // white ruff mane around neck
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 2.6;
    const ruff = ell(capsule(0.13, 0.42, whiteFur, Math.sin(a) * 0.52, -0.18,
      Math.cos(a) * 0.34 - 0.05), 1, 1, 0.6);
    ruff.rotation.z = Math.sin(a) * 0.5; neck.add(ruff);
  }
  const head = group(0, 0.48, 0.08); head.userData.noMerge = true; head.scale.setScalar(1.15); neck.add(head); P.head = head;
  const skull = ell(sphere(0.72, fur, 0, 0.3, 0, 24, 18), 1.02, 0.95, 1.05);
  head.add(skull);
  lump(head, -0.5, 0.06, 0.28, 0.28, 1, 0.95, 1, whiteFur); // cheeks
  lump(head, 0.5, 0.06, 0.28, 0.28, 1, 0.95, 1, whiteFur);
  // forehead stripes (王 mark feel)
  for (const [fx, fy, rz] of [[0, 0.82, 0], [-0.24, 0.74, 0.5], [0.24, 0.74, -0.5],
      [-0.44, 0.6, 0.9], [0.44, 0.6, -0.9]]) {
    const st = ell(sphere(0.16, stripeMat, fx, fy, 0.52, 10, 8), 0.32, 1.15, 0.3);
    st.rotation.z = rz; head.add(st);
  }
  for (const s of [-1, 1]) {
    // round tiger ears with white inner + ice tip
    const ear = group(0.44 * s, 0.86, -0.06); head.add(ear);
    ear.add(ell(sphere(0.24, furDark, 0, 0, 0, 14, 10), 1, 1, 0.55));
    ear.add(ell(sphere(0.15, whiteFur, 0, 0.02, 0.1, 12, 9), 1, 1, 0.4));
    iceShard(ear, 0.08 * s, 0.3, -0.04, 0.06, 0.34, -0.2, -0.3 * s);
    // brow ridge + red eye + slit pupil
    const brow = ell(sphere(0.2, furDark, 0.34 * s, 0.56, 0.52, 13, 10), 1.15, 0.55, 0.7);
    brow.rotation.z = -0.35 * s; head.add(brow);
    head.add(sphere(0.15, MAT.socketDark, 0.33 * s, 0.44, 0.56, 14, 10));
    const eye = sphere(0.125, eyeMat, 0.33 * s, 0.44, 0.64, 14, 10);
    eye.castShadow = false; head.add(eye);
    const pupil = ell(sphere(0.055, MAT.eyeDark, 0.33 * s, 0.44, 0.73, 9, 7), 0.4, 1.5, 0.4);
    pupil.castShadow = false; head.add(pupil);
    // whisker pads + whiskers
    head.add(ell(sphere(0.17, whiteFur, 0.3 * s, 0.02, 0.62, 12, 9), 1.15, 0.75, 0.8));
    for (let i = 0; i < 4; i++)
      tube(head, [[0.34 * s, 0.06 - i * 0.05, 0.72],
        [0.85 * s, 0.1 - i * 0.09, 0.86], [1.25 * s, 0.04 - i * 0.12, 0.8]],
        0.012, whiteFur, 10);
  }
  // muzzle + nose
  head.add(ell(sphere(0.4, whiteFur, 0, 0.08, 0.52, 18, 13), 1.05, 0.78, 1));
  const nose = ell(sphere(0.14, MAT.tongue, 0, 0.3, 0.82, 13, 10), 1.25, 0.7, 0.7);
  head.add(nose);
  // jaw + saber fangs
  const jaw = group(0, -0.1, 0.16); jaw.userData.noMerge = true; head.add(jaw); P.jaw = jaw;
  jaw.add(ell(sphere(0.46, furDark, 0, -0.16, 0.18, 18, 12), 1.05, 0.5, 1.05));
  jaw.add(ell(sphere(0.36, MAT.mouthDark, 0, 0.02, 0.34, 16, 11), 1.1, 0.42, 0.95));
  const tongue = ell(sphere(0.22, MAT.tongue, 0, -0.04, 0.5, 14, 10), 0.85, 0.32, 1.6);
  tongue.userData.noMerge = true; jaw.add(tongue); P.tongue = tongue;
  for (let i = 0; i < 6; i++) {
    const fx = (i - 2.5) * 0.13;
    tooth(head, fx, -0.06, 0.68 - Math.abs(i - 2.5) * 0.03, 0.04, i % 2 ? 0.26 : 0.17, true, (i - 2.5) * 0.05);
    tooth(jaw, fx * 0.9, 0.08, 0.58, 0.036, 0.16, false, 0);
  }
  tooth(head, -0.42, -0.02, 0.6, 0.085, 0.78, true, 0.14);  // saber fangs
  tooth(head, 0.42, -0.02, 0.6, 0.085, 0.78, true, -0.14);
  tooth(jaw, -0.34, 0.1, 0.52, 0.055, 0.34, false, -0.1);
  tooth(jaw, 0.34, 0.1, 0.52, 0.055, 0.34, false, 0.1);
  // broken ice crown shard on head
  iceShard(head, 0.12, 1.06, -0.14, 0.13, 0.62, -0.3, -0.18);
  iceShard(head, -0.22, 0.98, -0.2, 0.09, 0.44, -0.45, 0.3);

  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  weak.castShadow = false; crystal.castShadow = false;
  // merge per animated joint (noMerge subtrees stay articulated)
  mergeByMaterial(P.toeL); mergeByMaterial(P.toeR);
  mergeByMaterial(P.ankleL); mergeByMaterial(P.ankleR);
  mergeByMaterial(P.kneeL); mergeByMaterial(P.kneeR);
  mergeByMaterial(P.hipL); mergeByMaterial(P.hipR);
  mergeByMaterial(P.handL); mergeByMaterial(P.handR);
  mergeByMaterial(P.elbowL); mergeByMaterial(P.elbowR);
  mergeByMaterial(P.shoulderL); mergeByMaterial(P.shoulderR);
  mergeByMaterial(tail); mergeByMaterial(jaw);
  mergeByMaterial(torso); mergeByMaterial(head); mergeByMaterial(neck);

  const BASE = { hipL: 0.1, hipR: -0.1, shL: { x: -0.1, z: 0.38 }, shR: { x: -0.1, z: -0.38 },
    elL: -0.36, elR: -0.36, jaw: 0.06 };
  let lastT = null, walkPhase = 0, breathPhase = 0, swingPhase = 0, wasAttacking = false;
  let attackAmt = 0, phase2Amt = 0, deadAmt = 0;
  const ease = x => x * x * (3 - 2 * x);
  function update(t, state = {}) {
    const dt = lastT === null || t < lastT ? 0.016 : clamp(t - lastT, 0, 0.05);
    lastT = t;
    const speed = typeof state.speed === 'number' ? Math.max(0, state.speed) : 0;
    const attacking = state.attacking === true;
    const jumping = state.jumping === true;              // pounce
    const jumpK = clamp(state.jumpK ?? 0, 0, 1);
    const crouch = clamp(state.crouch ?? 0, 0, 1);
    if (attacking && !wasAttacking) swingPhase = 0;
    wasAttacking = attacking;
    if (attacking) swingPhase = (swingPhase + dt / 0.9) % 1;
    const lerpAmt = (cur, target, rate) => cur + (target - cur) * Math.min(1, dt * rate);
    attackAmt = lerpAmt(attackAmt, attacking ? 1 : 0, 9);
    phase2Amt = lerpAmt(phase2Amt, state.phase2 ? 1 : 0, 2.2);
    deadAmt = lerpAmt(deadAmt, state.dead ? 1 : 0, 1.3);
    const dead = ease(deadAmt), alive = 1 - dead;
    walkPhase += dt * speed * 1.05 * alive;              // fast tiger stride
    breathPhase += dt * (2.3 + phase2Amt * 1.6) * alive;
    const br = Math.sin(breathPhase);
    const walkAmp = clamp(speed / 3.0, 0, 1) * alive * (jumping ? 0 : 1);
    const sw = Math.sin(walkPhase), sw2 = Math.sin(walkPhase + Math.PI);
    const chopP = swingPhase;
    const chopV = (chopP < 0.4 ? -Math.sin(chopP / 0.4 * Math.PI / 2)
      : Math.sin((chopP - 0.4) / 0.6 * Math.PI)) * attackAmt * alive;
    const air = jumping ? Math.sin(jumpK * Math.PI) : 0;
    const extend = jumping ? clamp(1 - Math.abs(jumpK - 0.4) * 2.2, 0, 1) : 0;
    P.belly.scale.set(0.99 + br * 0.014 * alive, 1 + br * 0.009 * alive, 0.92 + br * 0.016 * alive);
    torso.position.y = br * 0.03 * alive + Math.abs(Math.cos(walkPhase)) * 0.11 * walkAmp
      - crouch * 0.3 * alive;
    torso.rotation.x = 0.08 + phase2Amt * 0.12 + Math.max(chopV, 0) * 0.3
      - Math.max(-chopV, 0) * 0.08 + crouch * 0.3 * alive - air * 0.42 * alive;
    torso.rotation.z = sw * 0.07 * walkAmp + br * 0.008 * alive;
    // exclusive death: collapse onto SIDE, legs sprawl, crystal shatters
    const twitch = dead > 0.4 && dead < 1 ? Math.sin(t * 20) * 0.07 * (1 - dead) : 0;
    body.rotation.z = 1.28 * dead;
    body.rotation.x = air * 0.14 * alive - dead * 0.12;
    body.position.y = 0.62 * dead + 0.04 * Math.max(Math.abs(sw), Math.abs(sw2)) * walkAmp
      - crouch * 0.2 * alive;
    body.position.x = -0.35 * dead;
    const legFold = crouch * 0.9 + (jumping ? (1 - extend) * 0.55 : 0);
    P.hipL.rotation.set(sw * 0.62 * walkAmp - legFold * alive + extend * 0.95 * alive
      + dead * 0.5 + twitch, 0, BASE.hipL + dead * 0.35 + crouch * 0.15);
    P.hipR.rotation.set(sw2 * 0.62 * walkAmp - legFold * alive + extend * 0.95 * alive
      + dead * 0.38 - twitch, 0, BASE.hipR - dead * 0.3 - crouch * 0.15);
    P.kneeL.rotation.x = Math.max(0, -sw) * 0.85 * walkAmp + crouch * 1.15 * alive
      + (jumping ? (1 - extend) * 0.8 : 0) * alive + dead * 0.45;
    P.kneeR.rotation.x = Math.max(0, -sw2) * 0.85 * walkAmp + crouch * 1.15 * alive
      + (jumping ? (1 - extend) * 0.8 : 0) * alive + dead * 0.6;
    for (const [ankle, toe, sww] of [[P.ankleL, P.toeL, sw], [P.ankleR, P.toeR, sw2]]) {
      ankle.rotation.x = (0.34 * sww - 0.03) * walkAmp - crouch * 0.45 * alive
        + extend * 0.65 * alive - dead * 0.3;
      toe.rotation.x = -0.45 * Math.max(sww, 0) * walkAmp - crouch * 0.25 * alive + extend * 0.35 * alive;
    }
    // pounce: both claw arms reach forward; attack: alternating claw swipes
    P.shoulderL.rotation.set(
      BASE.shL.x + Math.sin(breathPhase + 0.6) * 0.07 * alive + sw2 * 0.5 * walkAmp
        - 1.15 * attackAmt * alive - air * 1.5 * alive + crouch * 0.45 * alive - dead * 0.7,
      0, BASE.shL.z + phase2Amt * 0.14 + air * 0.3 + dead * 0.8);
    P.shoulderR.rotation.set(
      BASE.shR.x + Math.sin(breathPhase) * 0.06 * alive + sw * 0.45 * walkAmp * (1 - attackAmt)
        + chopV * 2.0 - air * 1.5 * alive * (1 - attackAmt) + crouch * 0.4 * alive - dead * 0.9,
      0, BASE.shR.z - phase2Amt * 0.14 - air * 0.3 - dead * 0.7);
    P.elbowL.rotation.x = BASE.elL - 0.55 * attackAmt * alive + sw2 * 0.12 * walkAmp + air * 0.25;
    P.elbowR.rotation.x = BASE.elR + Math.max(chopV, 0) * 0.5 - Math.max(-chopV, 0) * 0.7 + air * 0.25;
    P.head.rotation.y = Math.sin(t * 0.5) * 0.12 * alive * (1 - attackAmt);
    P.head.rotation.x = 0.03 + Math.sin(t * 0.9) * 0.04 * alive + phase2Amt * 0.14
      + attackAmt * 0.18 * alive - air * 0.3 + crouch * 0.18 - dead * 0.25;
    P.jaw.rotation.x = BASE.jaw + Math.max(br, 0) * 0.07 * alive
      + (attackAmt * 0.55 + phase2Amt * 0.2 + air * 0.4) * alive + dead * 0.55;
    P.tongue.scale.set(0.85, 0.32, 1.6 + attackAmt * 0.7 * alive);
    // tail lashes faster when enraged / pouncing
    P.tail.rotation.y = Math.sin(t * (1.6 + phase2Amt * 2.2)) * (0.22 + phase2Amt * 0.2) * alive;
    P.tail.rotation.x = -air * 0.5 + crouch * 0.3 + dead * 0.4;
    P.flags.forEach((fg, i) => { fg.rotation.x = Math.sin(t * 3.1 + i * 1.7) * 0.14 * alive
      + air * 0.5; });
    eyeMat.emissiveIntensity = alive * (2.5 + phase2Amt * 2.8 + attackAmt * 1.0
      + Math.sin(t * 7) * 0.5 * phase2Amt) + dead * 0.06;
    // chest crystal: grows/glows when weak exposed, shatters (shrinks) on death
    const exposed = state.weakExposed;
    const pressure = exposed ? 1 : 0.35 + phase2Amt * 0.4 + attackAmt * 0.25;
    const cryK = (1 + pressure * 0.3 + Math.sin(t * 4.2) * 0.05) * alive + dead * 0.18;
    P.crystal.scale.set(0.85 * cryK, 1.25 * cryK, 0.85 * cryK);
    P.crystal.rotation.y = t * (0.7 + pressure * 1.6) * alive;
    iceMat.emissiveIntensity = (0.65 + pressure * 1.1) * alive + dead * 0.08;
    P.iceClusters.forEach((cl, i) => {
      const k = 1 + Math.sin(t * (2.4 + i * 0.5) + i * 1.7) * 0.05 * (0.4 + pressure);
      cl.scale.setScalar(k);
    });
    const pulse = Math.sin(t * (4.6 + phase2Amt * 2.6));
    if (exposed === false) {
      weak.material.emissiveIntensity = 0.55 + pulse * 0.15;
      weak.scale.setScalar(0.9);
    } else {
      const boost = exposed === true ? 1.45 : 1;
      weak.material.emissiveIntensity = (2.4 + pulse * 1.0) * boost * alive + dead * 0.12;
      weak.scale.setScalar((1 + pulse * 0.11) * (exposed === true ? 1.25 : 1));
    }
  }
  update(0);
  return {
    group: root, parts: P, update, height: 5.9,
    weakLocal: new THREE.Vector3(0, 4.15, 1.05), // chest ice crystal (body-scaled)
    hitSpheres: [
      { c: new THREE.Vector3(0, 5.25, 0.3), r: 0.66, part: 'head' },
      { c: new THREE.Vector3(0, 4.15, 0.35), r: 0.85, part: 'body' },
      { c: new THREE.Vector3(0, 3.05, 0.2), r: 1.12, part: 'body' },
      { c: new THREE.Vector3(-1.38, 3.75, 0.15), r: 0.52, part: 'body' },
      { c: new THREE.Vector3(1.38, 3.75, 0.15), r: 0.52, part: 'body' },
      { c: new THREE.Vector3(-0.62, 1.05, 0), r: 0.56, part: 'leg' },
      { c: new THREE.Vector3(0.62, 1.05, 0), r: 0.56, part: 'leg' },
    ],
  };
}
