// 雪域猛虎 (THE FROST TIGER) — QUADRUPED monster, stage 4 snowfield.
// 四肢着地虎姿 (user: 三四关怪物不用站着): giant tiger on four legs,
// striped fur, saber fangs, red eyes, ice-crystal clusters on shoulders/
// back, gold collar + prayer-flag strips, long striped tail with ice tip.
// Local length ~5.6 + tail (game scales 2.05x), shoulder height ~2.9.
// Weak point: glowing ICE CRYSTAL in the chest between the front legs.
// Movement: diagonal-pair trot/run gait, crouch stalk, pounce (扑咬冲锋:
// front paws reach, hind legs extend, jaw open). Attack = front-paw swipe.
// Exclusive death: collapses onto its side, chest crystal shatters.
// update(t,{speed,attacking,phase2,dead,weakExposed,jumping,jumpK,crouch})
import * as THREE from 'three';
import { MAT, normalFromTex, wetIce } from '../materials.js?v=20261227-1509';
import { mesh, sphere, capsule, cyl, torus, ell, group, mergeByMaterial, grimify, scarSlash, muscle, fold, vein, stitches, rivets, tufts, bakeVertexAO, remergeJoints } from './helpers.js?v=20261227-1509';

function furTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'); x.scale(2, 2); // 3A phase2: 512 canvas
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#6e3a14'); g.addColorStop(0.55, '#7d471a'); g.addColorStop(1, '#8a5624');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  let seed = 24681357;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 420; i++) {
    x.fillStyle = rnd() < 0.5 ? `rgba(150,72,24,${0.1 + rnd() * 0.22})`
      : `rgba(244,190,120,${0.1 + rnd() * 0.2})`;
    x.beginPath(); x.arc(rnd() * 256, rnd() * 256, 3 + rnd() * 13, 0, 7); x.fill();
  }
  for (let i = 0; i < 15; i++) {
    const sx = i * 18 + rnd() * 8, w = 5 + rnd() * 6, lean = (rnd() - 0.5) * 46;
    x.fillStyle = `rgba(26,18,14,${0.82 + rnd() * 0.15})`;
    x.beginPath();
    x.moveTo(sx, -6); x.lineTo(sx + w, -6);
    x.lineTo(sx + lean + w * 0.35, 262); x.lineTo(sx + lean - w * 0.35, 262);
    x.closePath(); x.fill();
    x.beginPath(); x.moveTo(sx + lean * 0.55, 120 + rnd() * 60);
    x.lineTo(sx + lean * 0.55 + 26, 190 + rnd() * 50);
    x.lineTo(sx + lean * 0.55 + 6, 196 + rnd() * 40); x.closePath(); x.fill();
  }
  for (let i = 0; i < 180; i++) {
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
    normalMap: normalFromTex(furTex), normalScale: new THREE.Vector2(0.52, 0.52), envMapIntensity: 0.32 });
  const furDark = new THREE.MeshStandardMaterial({ map: furTex, color: 0xb98a68,
    roughness: 0.78, envMapIntensity: 0.28 });
  const whiteFur = new THREE.MeshStandardMaterial({ color: 0x77684e, roughness: 0.8,
    envMapIntensity: 0.3 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x201612, roughness: 0.85, envMapIntensity: 0.18 });
  const iceMat = wetIce({ opacity: 0.86, emissive: 0x2a7aa8, emissiveIntensity: 0.85, env: 0.9 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x330000,
    emissive: 0xff2010, emissiveIntensity: 2.6, roughness: 0.2 });
  const flagMats = [0x1e3a5e, 0x8a8272, 0x6e1e18, 0x274a30, 0x8a6c22].map(col =>
    new THREE.MeshStandardMaterial({ color: col, roughness: 0.9, envMapIntensity: 0.2, side: THREE.DoubleSide }));
  const root = group(0, 0, 0);
  const body = group(0, 0, 0); root.add(body);       // death collapse pivot
  const rig = group(0, 0, 0); body.add(rig);         // gait bob/pitch
  const P = { root, body, eyeMaterial: eyeMat };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lump = (parent, x, y, z, r, sx = 1, sy = 0.85, sz = 1, mat = furDark) =>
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
  const iceShard = (parent, x, y, z, r, len, rx, rz) => {
    const m = mesh(new THREE.ConeGeometry(r, len, 7), iceMat, x, y, z);
    m.rotation.set(rx, 0, rz); m.castShadow = false; parent.add(m); return m;
  };
  const stripeBand = (parent, x, y, z, r, tilt = 0.25) => {
    const b = torus(r, 0.045, stripeMat, x, y, z);
    b.rotation.set(Math.PI / 2 + tilt, 0, tilt * 0.6); parent.add(b); return b;
  };
  // huge paw flat on ground: pad + 4 toes + ice claws forward
  const paw = (parent, scale = 1) => {
    const foot = group(0, 0, 0); foot.userData.noMerge = true; parent.add(foot);
    foot.add(ell(sphere(0.36 * scale, whiteFur, 0, 0.04, 0.12 * scale, 16, 12), 1.2, 0.44, 1.55));
    for (let i = 0; i < 4; i++) {
      const tx = (i - 1.5) * 0.21 * scale;
      foot.add(ell(sphere(0.13 * scale, fur, tx, 0.06, 0.52 * scale, 12, 9), 1, 0.8, 1.5));
      const clawM = mesh(new THREE.ConeGeometry(0.055 * scale, 0.36 * scale, 9), iceMat,
        tx, 0.02, 0.85 * scale);
      clawM.rotation.x = Math.PI / 2.15; clawM.castShadow = false; foot.add(clawM);
    }
    return foot;
  };

  // ---------- torso: horizontal tiger body ----------
  const torso = group(0, 0, 0); rig.add(torso); P.torso = torso;
  const belly = ell(sphere(1.22, fur, 0, 1.95, -0.2, 28, 20), 0.92, 0.86, 1.62);
  belly.userData.noMerge = true; torso.add(belly); P.belly = belly;
  // white chest + belly underside
  torso.add(ell(sphere(0.88, whiteFur, 0, 1.72, 0.95, 22, 16), 0.82, 0.95, 1.05));
  torso.add(ell(sphere(0.95, whiteFur, 0, 1.38, -0.45, 20, 14), 0.85, 0.62, 1.5));
  // shoulder hump + hip masses
  lump(torso, 0, 2.55, 0.95, 0.72, 1.05, 0.8, 1.15, fur);
  lump(torso, -0.72, 2.15, -1.55, 0.6, 1, 1, 1.25, fur);
  lump(torso, 0.72, 2.15, -1.55, 0.6, 1, 1, 1.25, fur);
  // snow mantle over the back
  torso.add(ell(sphere(1.0, whiteFur, 0, 2.72, -0.35, 20, 14), 0.95, 0.42, 1.75));
  // ice crystal clusters: shoulders + spine (pulse in update)
  P.iceClusters = [];
  for (const [sx, sy, sz, big] of [[-0.78, 2.72, 0.85, 1], [0.78, 2.72, 0.85, 1],
      [-0.55, 2.8, -0.35, 0.85], [0.55, 2.8, -0.35, 0.85], [0, 2.82, -1.35, 0.95]]) {
    const cl = group(sx, sy, sz); cl.userData.noMerge = true; torso.add(cl);
    iceShard(cl, 0, 0.32 * big, 0, 0.17 * big, 0.95 * big, -0.35, sx * 0.35);
    iceShard(cl, 0.22 * Math.sign(sx || 1), 0.18 * big, 0.1, 0.12 * big, 0.66 * big, -0.2, -0.55 * Math.sign(sx || 1));
    iceShard(cl, -0.2 * Math.sign(sx || 1), 0.14 * big, -0.08, 0.1 * big, 0.55 * big, -0.55, 0.5 * Math.sign(sx || 1));
    P.iceClusters.push(cl);
  }
  for (let i = 0; i < 6; i++)
    iceShard(torso, 0, 2.95 - Math.abs(i - 2.5) * 0.06, 1.35 - i * 0.58,
      0.11 - i * 0.008, 0.52 - i * 0.03, -0.6, 0);
  // long striped tail curving up behind, ice tip (animated lash)
  const tail = group(0, 2.25, -2.05); tail.userData.noMerge = true; torso.add(tail); P.tail = tail;
  tube(tail, [[0, 0, 0], [0.3, 0.28, -0.85], [0.2, 0.95, -1.45], [-0.35, 1.45, -1.7]],
    0.16, fur, 20);
  for (let i = 0; i < 4; i++)
    stripeBand(tail, 0.28 - i * 0.17, 0.3 + i * 0.34, -0.82 - i * 0.28, 0.17 - i * 0.015, 0.7);
  iceShard(tail, -0.45, 1.62, -1.78, 0.16, 0.72, -0.7, 0.4);
  // gold collar around the neck + bells + prayer-flag strips
  const collar = torus(0.72, 0.1, MAT.gold, 0, 2.28, 1.62);
  collar.rotation.x = 0.42; torso.add(collar);
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 1.9;
    torso.add(sphere(0.09, MAT.gold, Math.sin(a) * 0.74, 2.28 - Math.cos(a) * 0.62,
      1.62 + Math.cos(a) * 0.3, 12, 9));
  }
  P.flags = [];
  for (const s of [-1, 1]) {
    const fg = group(0.82 * s, 2.55, 1.35); fg.userData.noMerge = true; torso.add(fg);
    for (let i = 0; i < 5; i++) {
      const flag = mesh(new THREE.PlaneGeometry(0.3, 0.42), flagMats[i],
        0.04 * s * i, -0.3 - i * 0.38, -0.08 * i);
      flag.rotation.set(0.12, 0.5 * s, 0.14 * s); flag.castShadow = false; fg.add(flag);
    }
    P.flags.push(fg);
  }
  // ---------- CHEST ICE CRYSTAL = WEAK POINT (front, between forelegs) ----------
  const chest = group(0, 1.62, 1.78); chest.userData.noMerge = true; torso.add(chest);
  P.chest = chest;
  const cage = torus(0.44, 0.07, MAT.gold, 0, 0, 0.12); chest.add(cage);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    const prong = cyl(0.035, 0.05, 0.5, MAT.gold, Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.18, 8);
    prong.rotation.x = Math.PI / 2.6; chest.add(prong);
  }
  const crystal = mesh(new THREE.OctahedronGeometry(0.42, 0), iceMat, 0, 0, 0.3);
  crystal.scale.set(0.85, 1.25, 0.85); crystal.castShadow = false;
  crystal.userData.noMerge = true; chest.add(crystal); P.crystal = crystal;
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + 0.5;
    iceShard(chest, Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0.2, 0.09, 0.42,
      Math.PI / 2.4, -Math.cos(a) * 0.7);
  }
  const weak = sphere(0.21, MAT.weakCore.clone(), 0, 0, 0.46, 20, 14);
  weak.material.color.set(0xbfeaff); weak.material.emissive.set(0x35b6e8);
  weak.castShadow = false; weak.userData.noMerge = true; chest.add(weak);
  P.weakCore = weak;

  // ---------- front legs: straight tiger forelegs, huge paws ----------
  for (const s of [-1, 1]) {
    const shoulder = group(0.74 * s, 1.95, 1.18); shoulder.userData.noMerge = true; rig.add(shoulder);
    lump(shoulder, 0.08 * s, 0.18, 0, 0.52, 1, 1, 1.1, fur);
    iceShard(shoulder, 0.3 * s, 0.55, -0.16, 0.12, 0.62, -0.4, -0.45 * s);
    const upper = capsule(0.32, 0.55, fur, 0.05 * s, -0.48, 0);
    upper.rotation.z = 0.07 * s; shoulder.add(upper);
    stripeBand(shoulder, 0.08 * s, -0.42, 0, 0.34, 0.3 * s);
    const elbow = group(0.1 * s, -0.98, 0.02); elbow.userData.noMerge = true; shoulder.add(elbow);
    elbow.add(capsule(0.23, 0.5, furDark, 0.01 * s, -0.4, 0.01));
    lump(elbow, 0.06 * s, -0.32, 0.1, 0.21, 1, 1, 1, fur);
    stripeBand(elbow, 0.02 * s, -0.36, 0, 0.25, -0.2);
    const hand = group(0.02 * s, -0.88, 0.06); hand.userData.noMerge = true; elbow.add(hand);
    paw(hand, 1.05);
    P[s < 0 ? 'shoulderL' : 'shoulderR'] = shoulder;
    P[s < 0 ? 'elbowL' : 'elbowR'] = elbow;
    P[s < 0 ? 'handL' : 'handR'] = hand;
  }

  // ---------- hind legs: digitigrade tiger legs ----------
  for (const s of [-1, 1]) {
    const hip = group(0.8 * s, 2.0, -1.5); hip.userData.noMerge = true; rig.add(hip);
    const thigh = ell(sphere(0.58, fur, 0.14 * s, -0.42, 0.18, 18, 13), 0.85, 1.15, 1.25);
    hip.add(thigh);
    lump(hip, 0.3 * s, -0.2, -0.05, 0.4, 0.9, 1.1, 1.2, fur);
    stripeBand(hip, 0.18 * s, -0.4, 0.12, 0.46, 0.3 * s);
    iceShard(hip, 0.42 * s, -0.05, -0.3, 0.1, 0.5, -0.5, -0.5 * s);
    const knee = group(0.18 * s, -0.95, 0.42); knee.userData.noMerge = true; hip.add(knee);
    const shin = capsule(0.25, 0.55, furDark, 0, -0.42, -0.2);
    shin.rotation.x = 0.42; knee.add(shin);
    lump(knee, 0, -0.35, -0.28, 0.24, 0.9, 1.25, 0.95, fur); // calf
    stripeBand(knee, 0, -0.4, -0.18, 0.27, 0.22);
    const ankle = group(0, -0.92, -0.42); ankle.userData.noMerge = true; knee.add(ankle);
    paw(ankle, 1.12);
    P[s < 0 ? 'hipL' : 'hipR'] = hip;
    P[s < 0 ? 'kneeL' : 'kneeR'] = knee;
    P[s < 0 ? 'ankleL' : 'ankleR'] = ankle;
  }

  // ---------- head: tiger skull low at front, ears, saber fangs ----------
  const neck = group(0, 2.32, 1.72); rig.add(neck); P.neck = neck;
  neck.add(ell(sphere(0.58, furDark, 0, -0.05, -0.3, 18, 13), 1.05, 0.95, 1));
  for (let i = 0; i < 9; i++) { // white ruff mane
    const a = (i / 8 - 0.5) * 2.6;
    const ruff = ell(capsule(0.13, 0.42, whiteFur, Math.sin(a) * 0.56, -0.22,
      Math.cos(a) * 0.36 - 0.08), 1, 1, 0.6);
    ruff.rotation.z = Math.sin(a) * 0.5; neck.add(ruff);
  }
  const head = group(0, 0.22, 0.5); head.userData.noMerge = true;
  head.scale.setScalar(1.18); neck.add(head); P.head = head;
  head.add(ell(sphere(0.72, fur, 0, 0.28, 0, 24, 18), 1.02, 0.95, 1.05));
  lump(head, -0.5, 0.04, 0.28, 0.28, 1, 0.95, 1, whiteFur);
  lump(head, 0.5, 0.04, 0.28, 0.28, 1, 0.95, 1, whiteFur);
  for (const [fx, fy, rz] of [[0, 0.8, 0], [-0.24, 0.72, 0.5], [0.24, 0.72, -0.5],
      [-0.44, 0.58, 0.9], [0.44, 0.58, -0.9]]) {
    const st = ell(sphere(0.16, stripeMat, fx, fy, 0.5, 10, 8), 0.32, 1.15, 0.3);
    st.rotation.z = rz; head.add(st);
  }
  for (const s of [-1, 1]) {
    const ear = group(0.44 * s, 0.84, -0.06); head.add(ear);
    ear.add(ell(sphere(0.24, furDark, 0, 0, 0, 14, 10), 1, 1, 0.55));
    ear.add(ell(sphere(0.15, whiteFur, 0, 0.02, 0.1, 12, 9), 1, 1, 0.4));
    iceShard(ear, 0.08 * s, 0.3, -0.04, 0.06, 0.34, -0.2, -0.3 * s);
    const brow = ell(sphere(0.2, furDark, 0.34 * s, 0.54, 0.5, 13, 10), 1.15, 0.55, 0.7);
    brow.rotation.z = -0.35 * s; head.add(brow);
    head.add(sphere(0.15, MAT.socketDark, 0.33 * s, 0.42, 0.54, 14, 10));
    const eye = sphere(0.088, eyeMat, 0.33 * s, 0.42, 0.62, 14, 10);
    eye.castShadow = false; head.add(eye);
    const pupil = ell(sphere(0.055, MAT.eyeDark, 0.33 * s, 0.42, 0.71, 9, 7), 0.4, 1.5, 0.4);
    pupil.castShadow = false; head.add(pupil);
    head.add(ell(sphere(0.17, whiteFur, 0.3 * s, 0.0, 0.6, 12, 9), 1.15, 0.75, 0.8));
    for (let i = 0; i < 4; i++)
      tube(head, [[0.34 * s, 0.04 - i * 0.05, 0.7],
        [0.85 * s, 0.08 - i * 0.09, 0.84], [1.25 * s, 0.02 - i * 0.12, 0.78]],
        0.012, whiteFur, 10);
  }
  head.add(ell(sphere(0.4, whiteFur, 0, 0.06, 0.5, 18, 13), 1.05, 0.78, 1)); // muzzle
  head.add(ell(sphere(0.14, MAT.tongue, 0, 0.28, 0.8, 13, 10), 1.25, 0.7, 0.7)); // nose
  const jaw = group(0, -0.12, 0.16); jaw.userData.noMerge = true; head.add(jaw); P.jaw = jaw;
  jaw.add(ell(sphere(0.46, furDark, 0, -0.16, 0.18, 18, 12), 1.05, 0.5, 1.05));
  jaw.add(ell(sphere(0.36, MAT.mouthDark, 0, 0.02, 0.34, 16, 11), 1.1, 0.42, 0.95));
  const tongue = ell(sphere(0.22, MAT.tongue, 0, -0.04, 0.5, 14, 10), 0.85, 0.32, 1.6);
  tongue.userData.noMerge = true; jaw.add(tongue); P.tongue = tongue;
  for (let i = 0; i < 6; i++) {
    const fx = (i - 2.5) * 0.13;
    tooth(head, fx, -0.08, 0.66 - Math.abs(i - 2.5) * 0.03, 0.04, i % 2 ? 0.26 : 0.17, true, (i - 2.5) * 0.05);
    tooth(jaw, fx * 0.9, 0.06, 0.56, 0.036, 0.16, false, 0);
  }
  tooth(head, -0.42, -0.04, 0.58, 0.085, 0.8, true, 0.14);  // saber fangs
  tooth(head, 0.42, -0.04, 0.58, 0.085, 0.8, true, -0.14);
  tooth(jaw, -0.34, 0.08, 0.5, 0.055, 0.34, false, -0.1);
  tooth(jaw, 0.34, 0.08, 0.5, 0.055, 0.34, false, 0.1);
  iceShard(head, 0.12, 1.04, -0.14, 0.13, 0.62, -0.3, -0.18);
  iceShard(head, -0.22, 0.96, -0.2, 0.09, 0.44, -0.45, 0.3);

  // 去卡通: eye scar, chest gouges, dark mane spikes, torn ear
  scarSlash(head, -0.36, 0.44, 0.68, 0.38, -0.6);
  scarSlash(torso, 0.72, 2.2, 1.45, 0.5, 0.75);
  scarSlash(torso, -0.95, 2.05, -0.4, 0.55, -0.9);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 2.4;
    const spike = mesh(new THREE.ConeGeometry(0.09, 0.62, 8), stripeMat,
      Math.sin(a) * 0.62, 0.62 - Math.abs(Math.sin(a)) * 0.35, -0.28);
    spike.rotation.set(-0.5, 0, -Math.sin(a) * 0.8); head.add(spike);
  }

  // ---- phase 3 detail: tiger muscle, mane tufts, collar rivets ----
  for (const [sh, el, hip, knee, s] of [[P.shoulderL, P.elbowL, P.hipL, P.kneeL, -1],
      [P.shoulderR, P.elbowR, P.hipR, P.kneeR, 1]]) {
    const up = muscle(0.28, 0.5, fur, 0.07 * s, -0.48, 0.12); up.rotation.z = 0.06 * s; sh.add(up);
    const fo = muscle(0.20, 0.44, furDark, 0.03 * s, -0.40, 0.10); el.add(fo);
    const thigh = muscle(0.34, 0.62, fur, 0.20 * s, -0.44, 0.22); thigh.rotation.x = 0.25; hip.add(thigh);
    const calf = muscle(0.21, 0.48, furDark, 0, -0.42, -0.20); calf.rotation.x = 0.42; knee.add(calf);
    tufts(sh, furDark, { x: 0.16 * s, y: 0.28, z: -0.22, n: 5, spread: 0.3, len: 0.42, r: 0.08, rnd: Math.random, tilt: 0.7 });
    fold(el, 0.02 * s, -0.74, 0.20, 0.19, 0.04, furDark, { rz: 2.8, arc: 2.1 }); // wrist fold
  }
  tufts(P.neck, whiteFur, { x: 0, y: -0.34, z: 0.28, n: 9, spread: 0.55, len: 0.55, r: 0.10, rnd: Math.random, tilt: 0.35 }); // chest mane
  tufts(torso, furDark, { x: 0, y: 2.78, z: 0.55, n: 7, spread: 0.5, len: 0.5, r: 0.09, rnd: Math.random, tilt: 0.8 }); // shoulder hackles
  rivets(torso, MAT.gold, { x: 0, y: 2.02, z: 1.86, n: 7, r: 0.045, dx: 0.17 }); // collar studs, crystal clear below
  for (const s of [-1, 1]) {
    fold(head, 0.36 * s, 0.56, 0.56, 0.20, 0.04, furDark, { rz: s > 0 ? 2.6 : 0.55, arc: 2.1 }); // eyelid
    fold(head, 0.44 * s, -0.08, 0.52, 0.22, 0.045, whiteFur, { rz: s > 0 ? 2.4 : 0.75, arc: 2.0 }); // cheek ruff fold
    vein(torso, [[0.80 * s, 2.30, 0.95], [0.95 * s, 1.95, 0.45], [0.88 * s, 1.62, -0.15]], 0.022, stripeMat);
  }
  fold(head, 0, 0.66, 0.52, 0.36, 0.045, furDark, { rz: 2.85, arc: 2.4 });
  remergeJoints(P);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  weak.castShadow = false; crystal.castShadow = false;
  for (const j of [P.handL, P.handR, P.elbowL, P.elbowR, P.shoulderL, P.shoulderR,
      P.ankleL, P.ankleR, P.kneeL, P.kneeR, P.hipL, P.hipR, tail, jaw,
      torso, head, neck]) mergeByMaterial(j);

  let lastT = null, walkPhase = 0, breathPhase = 0, swingPhase = 0, wasAttacking = false;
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
    const jumping = state.jumping === true;              // pounce
    const jumpK = clamp(state.jumpK ?? 0, 0, 1);
    const crouch = clamp(state.crouch ?? 0, 0, 1);       // stalk crouch
    if (attacking && !wasAttacking) swingPhase = 0;
    wasAttacking = attacking;
    if (attacking) swingPhase = (swingPhase + dt / 0.9) % 1;
    const lerpAmt = (cur, target, rate) => cur + (target - cur) * Math.min(1, dt * rate);
    attackAmt = lerpAmt(attackAmt, attacking ? 1 : 0, 9);
    phase2Amt = lerpAmt(phase2Amt, state.phase2 ? 1 : 0, 2.2);
    deadAmt = lerpAmt(deadAmt, state.dead ? 1 : 0, 1.3);
    const dead = ease(deadAmt), alive = 1 - dead;
    walkPhase += dt * speed * 1.25 * alive;              // fast tiger stride
    breathPhase += dt * (2.3 + phase2Amt * 1.6) * alive;
    const br = Math.sin(breathPhase);
    const walkAmp = clamp(speed / 3.0, 0, 1) * alive * (jumping ? 0 : 1);
    const sw = Math.sin(walkPhase), sw2 = Math.sin(walkPhase + Math.PI);
    const chopP = swingPhase;
    const chopV = (chopP < 0.4 ? -Math.sin(chopP / 0.4 * Math.PI / 2)
      : Math.sin((chopP - 0.4) / 0.6 * Math.PI)) * attackAmt * alive;
    const air = jumping ? Math.sin(jumpK * Math.PI) : 0;
    const extend = jumping ? clamp(1 - Math.abs(jumpK - 0.4) * 2.2, 0, 1) : 0;
    P.belly.scale.set(0.92 + br * 0.014 * alive, 0.86 + br * 0.012 * alive,
      1.62 + br * 0.02 * alive);
    // gait bob + spine flex; crouch sinks; pounce arcs nose-up then down
    rig.position.y = Math.abs(Math.cos(walkPhase)) * 0.1 * walkAmp
      - crouch * 0.48 * alive + air * 0.08 * alive;
    rig.rotation.x = Math.sin(walkPhase * 2) * 0.025 * walkAmp + crouch * 0.1 * alive
      - air * (jumpK < 0.5 ? 0.3 : -0.18) * alive + Math.max(chopV, 0) * 0.08;
    rig.rotation.z = sw * 0.035 * walkAmp;
    // exclusive death: collapse onto SIDE, legs sprawl, crystal shatters
    const twitch = dead > 0.4 && dead < 1 ? Math.sin(t * 20) * 0.07 * (1 - dead) : 0;
    body.rotation.z = 1.32 * dead;
    body.rotation.x = -0.1 * dead;
    body.position.y = 1.05 * dead;
    body.position.x = -0.55 * dead;
    // diagonal-pair gait: FL+HR together, FR+HL together
    const legPose = (phase, isFront) => {
      const s = Math.sin(phase);
      return {
        swing: s * (isFront ? 0.62 : 0.68) * walkAmp,
        lift: Math.max(0, -s) * (isFront ? 0.75 : 0.85) * walkAmp,
      };
    };
    const fl = legPose(walkPhase, true), fr = legPose(walkPhase + Math.PI, true);
    const hl = legPose(walkPhase + Math.PI, false), hr = legPose(walkPhase, false);
    const swipe = Math.max(chopV, 0);
    // front legs (right paw swipes on attack; both reach in pounce)
    P.shoulderL.rotation.x = (fl.swing - crouch * 0.42 - air * 1.05
      - 0.3 * attackAmt) * alive - dead * 0.55 + twitch;
    P.shoulderL.rotation.z = (-0.25 - phase2Amt * 0.05) * alive - dead * 0.6; // 左肩z>0内收: 前爪擦胸(间隙~0.01), 改外展
    P.shoulderR.rotation.x = (fr.swing * (1 - attackAmt) - crouch * 0.42
      - air * 1.05 * (1 - attackAmt) + chopV * 1.7) * alive - dead * 0.7 - twitch;
    P.shoulderR.rotation.z = (0.25 + phase2Amt * 0.05 - swipe * 0.35) * alive + dead * 0.55;
    P.elbowL.rotation.x = (fl.lift - crouch * 0.5 + air * 0.35 - 0.35 * attackAmt) * alive + dead * 0.4;
    P.elbowR.rotation.x = (fr.lift * (1 - attackAmt) - crouch * 0.5 + air * 0.35
      + swipe * 0.6 + Math.max(-chopV, 0) * 0.65) * alive + dead * 0.5;
    P.handL.rotation.x = (-fl.swing * 0.5 - air * 0.3 + crouch * 0.3) * alive;
    P.handR.rotation.x = (-fr.swing * 0.5 - air * 0.3 + crouch * 0.3 - swipe * 0.55) * alive;
    // hind legs (extend back in pounce)
    for (const [hip, knee, ankle, pose, s] of [[P.hipL, P.kneeL, P.ankleL, hl, -1],
        [P.hipR, P.kneeR, P.ankleR, hr, 1]]) {
      hip.rotation.x = (pose.swing - crouch * 0.5 + extend * 0.95 + air * 0.15) * alive
        + dead * 0.45 + twitch * s;
      hip.rotation.z = 0.05 * s * alive + dead * 0.65 * s;
      knee.rotation.x = (-pose.lift * 0.8 - crouch * 0.45 - extend * 0.8
        + (jumping ? (1 - extend) * 0.35 : 0)) * alive - dead * 0.3;
      ankle.rotation.x = (pose.swing * 0.45 + crouch * 0.35 + extend * 0.7) * alive - dead * 0.35;
    }
    P.head.rotation.y = Math.sin(t * 0.5) * 0.11 * alive * (1 - attackAmt);
    P.head.rotation.x = (0.04 + Math.sin(t * 0.9) * 0.04 + phase2Amt * 0.12
      + attackAmt * 0.16 - air * 0.22 + crouch * 0.2) * alive - dead * 0.2;
    P.jaw.rotation.x = (0.06 + Math.max(br, 0) * 0.07 + attackAmt * 0.55
      + phase2Amt * 0.2 + air * 0.5) * alive + dead * 0.55;
    P.tongue.scale.set(0.85, 0.32, 1.6 + attackAmt * 0.8 * alive);
    P.tail.rotation.y = Math.sin(t * (1.6 + phase2Amt * 2.2)) * (0.24 + phase2Amt * 0.2) * alive;
    P.tail.rotation.x = (crouch * 0.35 - air * 0.45 - walkAmp * 0.15) * alive + dead * 0.4;
    P.flags.forEach((fg, i) => { fg.rotation.x = Math.sin(t * 3.1 + i * 1.7) * 0.14 * alive
      + air * 0.5 - walkAmp * 0.3; });
    eyeMat.emissiveIntensity = alive * (2.5 + phase2Amt * 2.8 + attackAmt * 1.0
      + Math.sin(t * 7) * 0.5 * phase2Amt) + dead * 0.06;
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
  bakeVertexAO(root, { strength: 0.34, dirt: 0.5, seed: 9 }); // phase 3 AO/grime (before grimify clones)
  grimify(root, { dark: 0.64, desat: 0.38, noise: 1.2, seed: 41 });
  update(0);
  return {
    group: root, parts: P, update, height: 3.4,
    weakLocal: new THREE.Vector3(0, 1.62, 2.25), // chest ice crystal
    hitSpheres: [
      { c: new THREE.Vector3(0, 2.6, 2.35), r: 0.8, part: 'head' },
      { c: new THREE.Vector3(0, 2.05, 0.85), r: 1.3, part: 'body' },
      { c: new THREE.Vector3(0, 2.0, -1.2), r: 1.35, part: 'body' },
      { c: new THREE.Vector3(-0.85, 0.95, 1.25), r: 0.55, part: 'leg' },
      { c: new THREE.Vector3(0.85, 0.95, 1.25), r: 0.55, part: 'leg' },
      { c: new THREE.Vector3(-0.95, 1.0, -1.5), r: 0.65, part: 'leg' },
      { c: new THREE.Vector3(0.95, 1.0, -1.5), r: 0.65, part: 'leg' },
    ],
  };
}
