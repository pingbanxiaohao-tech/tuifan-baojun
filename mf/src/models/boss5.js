// 蜂蜜暴君 (THE HONEY TYRANT) — MONSTER version, stage 5.
// Tall/narrow oppressive silhouette (~5.9 local, game scales 2.05x ≈ 12m,
// same size class as stages 1-4). Giant golden bear: dark-mottled gold fur,
// round ears, long snout, saber fangs, red eyes, honeycomb (hex-cell) armor
// on shoulders/back/forearms, clay HONEY POT embedded in the belly with
// glossy amber honey overflowing, a small bee swarm orbiting the body.
// Weak point: glowing amber core in the belly honey pot (front), x4 exposed.
// Exclusive death: falls BACKWARD onto its back, pot tips over and spills,
// bee swarm scatters upward and away.
// update(t,{speed,attacking,phase2,dead,weakExposed,jumping,jumpK,crouch})
// crouch = slam wind-up (squat, both paws raised overhead, roaring);
// jumping/jumpK = paw-slam: raise (k<0.35) -> smash down (0.35-0.58) -> recover.
import * as THREE from 'three';
import { MAT, normalFromTex } from '../materials.js?v=20270101-1209';
import { mesh, sphere, capsule, cyl, torus, lathe, ell, group, mergeByMaterial, grimify, scarSlash, muscle, fold, vein, stitches, rivets, tufts, bakeVertexAO, remergeJoints } from './helpers.js?v=20270101-1209';

function furTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'); x.scale(2, 2); // 3A phase2: 512 canvas
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#5e4212'); g.addColorStop(0.55, '#6e4f16'); g.addColorStop(1, '#7a5a1e');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  let seed = 97531864;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 460; i++) { // gold / dark-brown mottling (no stripes: bear, not tiger)
    x.fillStyle = rnd() < 0.48 ? `rgba(92,54,18,${0.1 + rnd() * 0.24})`
      : `rgba(246,205,120,${0.1 + rnd() * 0.2})`;
    x.beginPath(); x.arc(rnd() * 256, rnd() * 256, 3 + rnd() * 14, 0, 7); x.fill();
  }
  for (let i = 0; i < 900; i++) { // guard-hair streaks
    const hx = rnd() * 256, hy = rnd() * 256, hl = 6 + rnd() * 14;
    x.strokeStyle = rnd() < 0.55 ? `rgba(80,46,14,${0.16 + rnd() * 0.22})`
      : `rgba(252,222,150,${0.14 + rnd() * 0.18})`;
    x.lineWidth = 1 + rnd() * 1.4;
    x.beginPath(); x.moveTo(hx, hy); x.lineTo(hx + (rnd() - 0.5) * 4, hy + hl); x.stroke();
  }
  for (let i = 0; i < 26; i++) { // sticky honey sheen patches
    x.fillStyle = `rgba(232,150,32,${0.1 + rnd() * 0.16})`;
    x.beginPath(); x.ellipse(rnd() * 256, rnd() * 256, 4 + rnd() * 9, 10 + rnd() * 22, 0, 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; return t;
}

export function buildBoss5() {
  const furTex = furTexture();
  const fur = new THREE.MeshStandardMaterial({ map: furTex, roughness: 0.7,
    normalMap: normalFromTex(furTex), normalScale: new THREE.Vector2(0.52, 0.52), envMapIntensity: 0.34 });
  const furDark = new THREE.MeshStandardMaterial({ map: furTex, color: 0xa87c50,
    roughness: 0.78, envMapIntensity: 0.28 });
  const creamFur = new THREE.MeshStandardMaterial({ color: 0x8a6f46, roughness: 0.82,
    envMapIntensity: 0.3 });
  const pawMat = new THREE.MeshStandardMaterial({ color: 0x4a2c12, roughness: 0.62,
    envMapIntensity: 0.4 }); // dark brown paws: hands read against gold fur
  const snoutMat = new THREE.MeshStandardMaterial({ color: 0x6e5230, roughness: 0.66,
    envMapIntensity: 0.36 });
  const waxMat = new THREE.MeshStandardMaterial({ color: 0x7d5a1e, roughness: 0.52,
    emissive: 0x6a3d08, emissiveIntensity: 0.22, envMapIntensity: 0.55 });
  const waxDark = new THREE.MeshStandardMaterial({ color: 0x5e4216, roughness: 0.62,
    envMapIntensity: 0.42 });
  const honeyMat = new THREE.MeshStandardMaterial({ color: 0xe8940f, roughness: 0.08,
    transparent: true, opacity: 0.86, emissive: 0x8a4d04, emissiveIntensity: 0.5,
    envMapIntensity: 1.1 });
  const clayMat = new THREE.MeshStandardMaterial({ color: 0x5e3420, roughness: 0.78,
    envMapIntensity: 0.36 });
  const clayDark = new THREE.MeshStandardMaterial({ color: 0x6e3a24, roughness: 0.84,
    envMapIntensity: 0.28 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x330000,
    emissive: 0xd88a10, emissiveIntensity: 2.6, roughness: 0.2 }); // 暗黄凶眼 (参考图)
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.25,
    transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false,
    envMapIntensity: 0.8 });
  const beeYellow = new THREE.MeshStandardMaterial({ color: 0x8a6410, roughness: 0.55,
    envMapIntensity: 0.45 });
  const beeBlack = new THREE.MeshStandardMaterial({ color: 0x241a10, roughness: 0.7,
    envMapIntensity: 0.25 });
  const root = group(0, 0, 0);
  const body = group(0, 0, 0); root.add(body);
  body.scale.set(0.99, 1.18, 0.96); // tall + narrow, oppressive (same as boss4)
  const P = { root, body, eyeMaterial: eyeMat };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lump = (parent, x, y, z, r, sx = 1, sy = 0.85, sz = 1, mat = furDark) =>
    parent.add(ell(sphere(r, mat, x, y, z, 16, 11), sx, sy, sz));
  const tooth = (parent, x, y, z, r, len, down = true, rz = 0) => {
    const m = mesh(new THREE.ConeGeometry(r, len, 10), MAT.bone, x, y, z);
    m.rotation.set(down ? Math.PI : 0, 0, rz); parent.add(m); return m;
  };
  const tube = (parent, pts, r, mat, seg = 20) => {
    const m = mesh(new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, 8), mat);
    parent.add(m); return m;
  };
  // one hexagonal honeycomb cell (axis +Z), optionally filled with glossy honey
  const hexCell = (parent, x, y, z, r, depth, filled = true) => {
    const cell = mesh(new THREE.CylinderGeometry(r, r * 0.94, depth, 6), waxMat, x, y, z);
    cell.rotation.x = Math.PI / 2; parent.add(cell);
    if (filled) {
      const fill = mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.72, depth * 0.5, 6),
        honeyMat, x, y, z + depth * 0.32);
      fill.rotation.x = Math.PI / 2; fill.castShadow = false; parent.add(fill);
    }
    return cell;
  };
  // honeycomb armor slab: hex cells in offset rows, facing +Z of its group
  const combSlab = (parent, x, y, z, r, rows, cols, rx = 0, ry = 0, rz = 0) => {
    const slab = group(x, y, z); slab.rotation.set(rx, ry, rz); parent.add(slab);
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const cx = (col - (cols - 1) / 2) * r * 1.72 + (row % 2 ? r * 0.86 : 0);
      const cy = (row - (rows - 1) / 2) * r * 1.5;
      hexCell(slab, cx, cy, 0, r, r * 0.9, (row + col) % 3 !== 2);
    }
    return slab;
  };
  // glossy honey drip: stretched blob + droplet tip, hangs down -Y from (x,y,z)
  const honeyDrip = (parent, x, y, z, len, r = 0.055) => {
    const d = capsule(r, len, honeyMat, x, y - len / 2, z);
    d.castShadow = false; parent.add(d);
    const tip = ell(sphere(r * 1.35, honeyMat, x, y - len - r, z, 10, 8), 1, 1.3, 1);
    tip.castShadow = false; parent.add(tip);
    return d;
  };

  // ---------- hind legs: plantigrade bear legs, flat feet, long claws ----------
  for (const s of [-1, 1]) {
    const hip = group(0.5 * s, 1.78, -0.05); body.add(hip);
    const thigh = capsule(0.5, 0.66, fur, 0.14 * s, -0.46, 0.02);
    thigh.rotation.z = 0.2 * s; hip.add(thigh);
    lump(hip, 0.3 * s, -0.32, 0.2, 0.38, 1, 1.25, 1, fur);
    lump(hip, 0.34 * s, -0.62, -0.16, 0.3, 0.9, 1.1, 0.9, furDark);
    combSlab(hip, 0.52 * s, -0.3, 0.1, 0.15, 2, 2, 0, 0.9 * s, 0.2 * s); // hip comb guard
    const knee = group(0.2 * s, -0.96, 0.06); knee.userData.noMerge = true; hip.add(knee);
    knee.add(capsule(0.29, 0.56, furDark, 0, -0.38, -0.02));
    lump(knee, 0, -0.34, -0.2, 0.26, 0.9, 1.3, 0.9, fur); // calf
    const ankle = group(0, -0.84, 0.02); ankle.userData.noMerge = true; knee.add(ankle);
    // flat plantigrade foot: long sole pad + heel, toes with digging claws
    ankle.add(ell(sphere(0.36, furDark, 0, -0.04, 0.16, 16, 12), 1.15, 0.42, 1.75));
    ankle.add(ell(sphere(0.26, creamFur, 0, -0.1, 0.1, 14, 10), 1.05, 0.36, 1.7)); // sole
    const toe = group(0, -0.08, 0.66); toe.userData.noMerge = true; ankle.add(toe);
    for (let i = 0; i < 5; i++) {
      const tx = (i - 2) * 0.17;
      toe.add(ell(sphere(0.115, fur, tx, 0.0, 0.08, 12, 9), 1, 0.8, 1.45));
      const clawM = mesh(new THREE.ConeGeometry(0.05, 0.4, 9), MAT.bone, tx, -0.05, 0.4);
      clawM.rotation.x = Math.PI / 2.1; toe.add(clawM);
    }
    P[s < 0 ? 'hipL' : 'hipR'] = hip;
    P[s < 0 ? 'kneeL' : 'kneeR'] = knee;
    P[s < 0 ? 'ankleL' : 'ankleR'] = ankle;
    P[s < 0 ? 'toeL' : 'toeR'] = toe;
  }

  // ---------- torso: golden bear body, cream belly, comb back armor ----------
  const torso = group(0, 0, 0); body.add(torso); P.torso = torso;
  const belly = lathe([[0.02, 1.45], [0.7, 1.58], [1.02, 2.0], [1.08, 2.55],
    [0.98, 3.15], [0.78, 3.62], [0.46, 3.94], [0.02, 4.04]], fur, 0, 0, 0.02, 30);
  belly.userData.noMerge = true; torso.add(belly); P.belly = belly;
  // cream chest/belly plate (front, pot sits in its lower half)
  torso.add(ell(sphere(0.86, creamFur, 0, 2.62, 0.42, 22, 16), 0.76, 1.22, 0.66));
  for (let i = 0; i < 3; i++) { // chest fur grooves above the pot
    const gr = torus(0.6 - i * 0.07, 0.03, furDark, 0, 3.62 - i * 0.2, 0.66 - i * 0.05);
    gr.scale.set(1, 0.55, 0.6); torso.add(gr);
  }
  // honeycomb back armor: big slab + spine ridge of wax cells (faces -Z)
  combSlab(torso, 0, 3.25, -0.82, 0.24, 3, 3, -0.22, Math.PI, 0);
  combSlab(torso, 0, 2.45, -0.92, 0.2, 2, 3, -0.1, Math.PI, 0);
  for (let i = 0; i < 5; i++)
    hexCell(torso, 0, 3.95 - i * 0.34, -0.62 - Math.sin(i * 0.7) * 0.16, 0.14, 0.16, i % 2 === 0)
      .rotation.x = Math.PI / 2 - 0.5;
  // shoulder hump (bear silhouette) + stub tail
  lump(torso, 0, 3.86, -0.34, 0.72, 1.15, 0.62, 0.9, fur);
  const tail = group(0, 1.85, -0.88); tail.userData.noMerge = true; torso.add(tail); P.tail = tail;
  tail.add(ell(sphere(0.3, furDark, 0, -0.05, -0.14, 14, 10), 1, 0.95, 1));
  honeyDrip(torso, 0.55, 3.3, 0.72, 0.5);       // honey running down the chest
  honeyDrip(torso, -0.68, 2.9, 0.6, 0.38, 0.045);
  // rope belt with wax medallions (tyrant regalia)
  const belt = torus(0.94, 0.07, MAT.hemp, 0, 1.92, 0.04);
  belt.rotation.x = Math.PI / 2 - 0.06; belt.scale.set(1, 1, 1); torso.add(belt);
  for (let i = 0; i < 5; i++) {
    const a = (i / 4 - 0.5) * 1.7;
    hexCell(torso, Math.sin(a) * 0.98, 1.88, 0.04 + Math.cos(a) * 0.92, 0.13, 0.1, true)
      .rotation.y = a;
  }

  // ---------- BELLY HONEY POT = WEAK POINT (front) ----------
  // potGroup torso-local (0,3.15,0.70); weak sphere at +(0,0.05,0.52).
  // body-scaled nominal (0, 3.20*1.18, 1.22*0.92) = (0,3.78,1.12); torso base
  // pitch 0.07 moves the actual rest-pose core to (0,3.67,1.33) = weakLocal.
  const potGroup = group(0, 3.15, 0.7); potGroup.userData.noMerge = true; torso.add(potGroup);
  P.potGroup = potGroup;
  const potTilt = group(0, 0, 0); potTilt.rotation.x = 0.3; potGroup.add(potTilt); // mouth tips toward viewer
  const pot = lathe([[0.02, -0.52], [0.34, -0.5], [0.52, -0.3], [0.58, 0.02],
    [0.5, 0.3], [0.38, 0.44], [0.42, 0.52]], clayMat, 0, 0, 0, 26);
  potTilt.add(pot);
  const rim = torus(0.42, 0.085, clayDark, 0, 0.52, 0); rim.rotation.x = Math.PI / 2; potTilt.add(rim);
  const honeyTop = cyl(0.38, 0.38, 0.07, honeyMat, 0, 0.5, 0, 22);
  honeyTop.castShadow = false; potTilt.add(honeyTop); P.honeyTop = honeyTop;
  const potBand = torus(0.565, 0.045, clayDark, 0, 0.02, 0);
  potBand.rotation.x = Math.PI / 2; potTilt.add(potBand);
  for (let i = 0; i < 8; i++) { // painted gold dots around the pot
    const a = i / 8 * Math.PI * 2;
    potTilt.add(sphere(0.05, MAT.gold, Math.sin(a) * 0.57, 0.16, Math.cos(a) * 0.57, 10, 8));
  }
  for (const s of [-1, 1]) { // rope handles
    const h = torus(0.2, 0.045, MAT.hemp, 0.56 * s, 0.28, 0, Math.PI);
    h.rotation.set(0, Math.PI / 2, -0.5 * s); potTilt.add(h);
  }
  // honey overflowing: drips down the pot front + spill pool on the belly
  honeyDrip(potGroup, 0.18, 0.52, 0.5, 0.62, 0.065);
  honeyDrip(potGroup, -0.3, 0.44, 0.46, 0.44, 0.05);
  honeyDrip(potGroup, 0.02, 0.4, 0.58, 0.8, 0.05);
  const spill = ell(sphere(0.42, honeyMat, 0, -0.62, 0.34, 16, 11), 1.25, 0.32, 0.8);
  spill.castShadow = false; spill.userData.noMerge = true; potGroup.add(spill); P.honeySpill = spill;
  // glowing amber core set into the pot front, gold ring frame
  const coreRing = torus(0.28, 0.05, MAT.gold, 0, 0.05, 0.5); potGroup.add(coreRing);
  const weak = sphere(0.21, MAT.weakCore.clone(), 0, 0.05, 0.52, 20, 14);
  weak.material.color.set(0xffc23a); weak.material.emissive.set(0xff9508);
  weak.castShadow = false; weak.userData.noMerge = true; potGroup.add(weak);
  P.weakCore = weak;

  // ---------- arms: BIG bear arms held OUT from the body, dark claw paws ----------
  // (user: 蜂蜜暴君手呢 — arms/hands must read clearly: shoulders wider,
  //  upper arms thicker, paws dark brown + cream palm + long pale claws)
  for (const s of [-1, 1]) {
    const shoulder = group(1.16 * s, 3.82, 0.14); shoulder.userData.noMerge = true; torso.add(shoulder);
    lump(shoulder, 0.16 * s, 0.08, 0, 0.6, 1, 0.95, 1.05, fur);
    combSlab(shoulder, 0.4 * s, 0.4, -0.05, 0.2, 2, 3, -0.3, 0.55 * s, -0.35 * s); // pauldron
    const upper = capsule(0.4, 0.62, fur, 0.2 * s, -0.46, 0.04);
    upper.rotation.z = 0.24 * s; shoulder.add(upper);
    lump(shoulder, 0.34 * s, -0.52, 0.16, 0.3, 1, 1.15, 1, furDark);
    const elbow = group(0.4 * s, -0.94, 0.08); elbow.userData.noMerge = true; shoulder.add(elbow);
    elbow.add(capsule(0.3, 0.56, furDark, 0.06 * s, -0.42, 0.03));
    lump(elbow, 0.14 * s, -0.34, 0.16, 0.26, 1, 1, 1, fur);
    combSlab(elbow, 0.36 * s, -0.36, -0.08, 0.15, 2, 2, 0, 1.0 * s, 0.15 * s); // forearm comb guard
    const hand = group(0.12 * s, -0.92, 0.12); hand.userData.noMerge = true; elbow.add(hand);
    // dark brown paw, much bigger, palm facing forward-down
    hand.add(ell(sphere(0.42, pawMat, 0, -0.08, 0.06, 16, 12), 1.05, 1.1, 1.2));
    hand.add(ell(sphere(0.3, creamFur, 0, -0.16, 0.3, 13, 10), 1.05, 0.85, 0.85)); // cream palm pad
    for (let i = 0; i < 4; i++) { // toe pads on the palm
      hand.add(ell(sphere(0.09, pawMat, (i - 1.5) * 0.17, -0.34, 0.42, 10, 8), 1, 0.8, 0.7));
    }
    for (let i = 0; i < 5; i++) { // spread claw fingers, long pale claws
      const fx = (i - 2) * 0.19;
      const fing = ell(sphere(0.13, pawMat, fx, -0.42, 0.2, 11, 8), 1, 1.2, 1.35);
      fing.rotation.z = (i - 2) * 0.14; hand.add(fing);
      const clawM = mesh(new THREE.ConeGeometry(0.06, 0.66, 9), MAT.bone, fx * 1.12, -0.72, 0.44);
      clawM.rotation.x = Math.PI * 0.8; clawM.rotation.z = (i - 2) * 0.1; hand.add(clawM);
    }
    honeyDrip(hand, 0.16 * s, -0.36, 0.42, 0.42, 0.05); // glossy honey on the claws
    honeyDrip(hand, -0.14 * s, -0.3, 0.38, 0.3, 0.04);
    P[s < 0 ? 'shoulderL' : 'shoulderR'] = shoulder;
    P[s < 0 ? 'elbowL' : 'elbowR'] = elbow;
    P[s < 0 ? 'handL' : 'handR'] = hand;
  }

  // ---------- head: bear skull, round ears, long snout, fangs, comb crown ----------
  const neck = group(0, 4.0, 0.05); torso.add(neck); P.neck = neck;
  neck.add(capsule(0.38, 0.3, furDark, 0, 0.1, 0));
  for (let i = 0; i < 9; i++) { // shaggy mane ruff
    const a = (i / 8 - 0.5) * 2.6;
    const ruff = ell(capsule(0.14, 0.44, furDark, Math.sin(a) * 0.54, -0.2,
      Math.cos(a) * 0.36 - 0.06), 1, 1, 0.6);
    ruff.rotation.z = Math.sin(a) * 0.5; neck.add(ruff);
  }
  const head = group(0, 0.48, 0.08); head.userData.noMerge = true; head.scale.setScalar(1.15); neck.add(head); P.head = head;
  head.add(ell(sphere(0.7, fur, 0, 0.3, 0, 24, 18), 0.98, 0.92, 1.0));
  lump(head, -0.48, 0.02, 0.24, 0.27, 1, 0.95, 1, furDark); // cheeks
  lump(head, 0.48, 0.02, 0.24, 0.27, 1, 0.95, 1, furDark);
  lump(head, 0, 0.72, 0.3, 0.3, 1.1, 0.55, 0.8, fur);       // forehead dome
  for (const s of [-1, 1]) {
    // round bear ears, cream inner, honey drip off one ear
    const ear = group(0.46 * s, 0.84, -0.05); head.add(ear);
    ear.add(ell(sphere(0.26, furDark, 0, 0, 0, 14, 10), 1, 1, 0.55));
    ear.add(ell(sphere(0.16, creamFur, 0, 0.02, 0.1, 12, 9), 1, 1, 0.4));
    if (s > 0) honeyDrip(ear, 0.14, -0.12, 0.1, 0.3, 0.04);
    // angry brow ridge + red eye
    const brow = ell(sphere(0.2, furDark, 0.33 * s, 0.56, 0.5, 13, 10), 1.15, 0.55, 0.7);
    brow.rotation.z = -0.38 * s; head.add(brow);
    head.add(sphere(0.145, MAT.socketDark, 0.32 * s, 0.43, 0.54, 14, 10));
    const eye = sphere(0.082, eyeMat, 0.32 * s, 0.43, 0.62, 14, 10);
    eye.castShadow = false; head.add(eye);
    const pupil = ell(sphere(0.052, MAT.eyeDark, 0.32 * s, 0.43, 0.71, 9, 7), 0.45, 1.4, 0.4);
    pupil.castShadow = false; head.add(pupil);
  }
  // long bear snout + big dark nose
  head.add(ell(sphere(0.38, snoutMat, 0, 0.04, 0.62, 18, 13), 0.82, 0.72, 1.45));
  head.add(ell(sphere(0.3, creamFur, 0, -0.08, 0.78, 15, 11), 0.85, 0.6, 1.2));
  const nose = ell(sphere(0.16, MAT.eyeDark, 0, 0.24, 1.06, 13, 10), 1.2, 0.68, 0.62);
  head.add(nose);
  head.add(sphere(0.045, MAT.socketDark, -0.09, 0.2, 1.16, 9, 7));
  head.add(sphere(0.045, MAT.socketDark, 0.09, 0.2, 1.16, 9, 7));
  honeyDrip(head, 0.2, -0.06, 0.95, 0.34, 0.045); // honey off the snout
  // jaw + fangs
  const jaw = group(0, -0.12, 0.2); jaw.userData.noMerge = true; head.add(jaw); P.jaw = jaw;
  jaw.add(ell(sphere(0.42, furDark, 0, -0.14, 0.34, 18, 12), 0.92, 0.48, 1.35));
  jaw.add(ell(sphere(0.32, MAT.mouthDark, 0, 0.0, 0.5, 16, 11), 0.95, 0.4, 1.25));
  const tongue = ell(sphere(0.2, MAT.tongue, 0, -0.04, 0.66, 14, 10), 0.8, 0.3, 1.7);
  tongue.userData.noMerge = true; jaw.add(tongue); P.tongue = tongue;
  honeyDrip(jaw, -0.14, -0.24, 0.72, 0.36, 0.045); // honey drooling from chin
  for (let i = 0; i < 6; i++) {
    const fx = (i - 2.5) * 0.11;
    tooth(head, fx, -0.16, 0.98 - Math.abs(i - 2.5) * 0.05, 0.038, i % 2 ? 0.24 : 0.16, true, (i - 2.5) * 0.05);
    tooth(jaw, fx * 0.9, 0.04, 0.82, 0.034, 0.15, false, 0);
  }
  tooth(head, -0.3, -0.12, 0.88, 0.08, 0.62, true, 0.12);  // saber fangs
  tooth(head, 0.3, -0.12, 0.88, 0.08, 0.62, true, -0.12);
  tooth(jaw, -0.26, 0.06, 0.74, 0.052, 0.32, false, -0.1);
  tooth(jaw, 0.26, 0.06, 0.74, 0.052, 0.32, false, 0.1);
  // honeycomb crown, tilted like a stolen tyrant's crown
  combSlab(head, 0.1, 1.02, -0.12, 0.15, 2, 3, -0.35, 0.15, 0.22);
  honeyDrip(head, -0.34, 0.92, 0.28, 0.4, 0.045);

  // ---------- bee swarm: 5 small bees orbiting the body (root space) ----------
  P.bees = [];
  const beeParams = [
    { r: 2.1, h: 4.6, sp: 1.5, ph: 0.0 }, { r: 2.45, h: 3.7, sp: 1.15, ph: 2.2 },
    { r: 1.85, h: 5.25, sp: 1.85, ph: 4.1 }, { r: 2.6, h: 4.15, sp: 0.95, ph: 1.2 },
    { r: 2.25, h: 3.25, sp: 1.35, ph: 5.3 },
  ];
  for (const bp of beeParams) {
    const bee = group(0, bp.h, 0); bee.userData.noMerge = true; root.add(bee);
    bee.add(ell(sphere(0.17, beeYellow, 0, 0, -0.05, 13, 10), 0.95, 0.95, 1.35)); // abdomen
    for (let i = 0; i < 3; i++) { // black stripes
      const band = torus(0.155 - i * 0.018, 0.038, beeBlack, 0, 0, -0.16 + i * 0.13);
      band.scale.set(1, 1, 0.7); bee.add(band);
    }
    bee.add(sphere(0.115, beeBlack, 0, 0.03, 0.22, 12, 9)); // head
    for (const s of [-1, 1]) {
      const eye = sphere(0.04, eyeMat, 0.07 * s, 0.07, 0.3, 9, 7);
      eye.castShadow = false; bee.add(eye);
    }
    const sting = mesh(new THREE.ConeGeometry(0.045, 0.2, 8), beeBlack, 0, -0.02, -0.36);
    sting.rotation.x = -Math.PI / 2; bee.add(sting);
    const wings = [];
    for (const s of [-1, 1]) {
      const wing = group(0.08 * s, 0.14, 0.02); wing.userData.noMerge = true; bee.add(wing);
      const wm = ell(sphere(0.17, wingMat, 0.2 * s, 0.05, -0.05, 11, 8), 1.5, 0.14, 0.75);
      wm.castShadow = false; wing.add(wm);
      wings.push(wing);
    }
    P.bees.push({ g: bee, wingL: wings[0], wingR: wings[1], ...bp });
  }

  // 末日巨熊 (参考图): 胸口伤痕/脱毛裸皮/破损脏毛簇/发光蜜罐腹蜂巢
  scarSlash(torso, 0.38, 3.62, 0.92, 0.58, 0.72);
  scarSlash(torso, -0.52, 3.05, 0.94, 0.46, -0.85);
  scarSlash(head, 0.4, 0.3, 0.62, 0.34, 0.6);
  const baldMat = new THREE.MeshStandardMaterial({ color: 0x4a3428, roughness: 0.6, envMapIntensity: 0.3 });
  for (const [bx, by, bz, br] of [[-0.85, 3.7, 0.45, 0.34], [0.9, 3.35, 0.5, 0.3],
      [-0.7, 2.45, 0.72, 0.28], [0.78, 2.2, 0.68, 0.32], [0, 4.05, -0.55, 0.4]])
    torso.add(ell(sphere(br, baldMat, bx, by, bz, 14, 10), 1, 1.15, 0.45)); // 局部脱毛裸皮
  const shagMat = new THREE.MeshStandardMaterial({ color: 0x2e2010, roughness: 0.98, envMapIntensity: 0.08 });
  for (let i = 0; i < 26; i++) { // 破损脏毛簇: 肩背/颈周向下垂的黑棕毛刺
    const a = (i / 25 - 0.5) * 2.6, top = i % 2 === 0;
    const tuft = mesh(new THREE.ConeGeometry(0.1, 0.75, 7), shagMat,
      Math.sin(a) * (top ? 0.95 : 1.12), top ? 4.05 : 3.55, Math.cos(a) * 0.55 - 0.35);
    tuft.rotation.set(0.5, 0, Math.PI + Math.sin(a) * 0.55); torso.add(tuft);
  }
  for (let i = 0; i < 7; i++) { // 发光蜜罐腹: 蜂巢格环绕弱点发暗金光
    const a = i / 7 * Math.PI * 2;
    const cellGlow = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 6),
      new THREE.MeshStandardMaterial({ color: 0x6e4208, emissive: 0xd88a10, emissiveIntensity: 1.5, roughness: 0.4 }),
      Math.cos(a) * 0.44, 0.05 + Math.sin(a) * 0.44, 0.5);
    cellGlow.rotation.x = Math.PI / 2; cellGlow.castShadow = false;
    cellGlow.userData.noMerge = true; potGroup.add(cellGlow);
  }

  // ---- phase 3 detail: bear muscle, shag tufts, pot rivets ----
  for (const [sh, el, hip, knee, s] of [[P.shoulderL, P.elbowL, P.hipL, P.kneeL, -1],
      [P.shoulderR, P.elbowR, P.hipR, P.kneeR, 1]]) {
    const up = muscle(0.34, 0.56, fur, 0.24 * s, -0.48, 0.14); up.rotation.z = 0.22 * s; sh.add(up);
    const fo = muscle(0.26, 0.5, furDark, 0.09 * s, -0.42, 0.12); el.add(fo);
    const thigh = muscle(0.30, 0.55, fur, 0.10 * s, -0.48, 0.14); hip.add(thigh);
    const calf = muscle(0.22, 0.46, furDark, 0.02 * s, -0.44, -0.06); knee.add(calf);
    tufts(sh, furDark, { x: 0.30 * s, y: 0.34, z: -0.18, n: 6, spread: 0.36, len: 0.55, r: 0.10, rnd: Math.random, tilt: 0.7 });
    fold(el, 0.08 * s, -0.78, 0.26, 0.24, 0.05, furDark, { rz: 2.8, arc: 2.1 });
    vein(el, [[0.06 * s, -0.16, 0.30], [0.16 * s, -0.46, 0.32], [0.10 * s, -0.72, 0.26]], 0.02, pawMat);
  }
  tufts(P.neck, furDark, { x: 0, y: -0.30, z: 0.30, n: 9, spread: 0.55, len: 0.6, r: 0.11, rnd: Math.random, tilt: 0.35 });
  rivets(P.potGroup, MAT.gold, { x: 0, y: 0.05, z: 0.56, n: 10, r: 0.038, R: 0.40, a0: 0.31, a1: Math.PI * 2 + 0.31 }); // pot rim studs, core clear
  stitches(torso, 0, 2.02, 1.02, 7, 0.16, MAT.hemp, { len: 0.1 }); // belt stitching below pot
  for (const s of [-1, 1]) {
    fold(head, 0.34 * s, 0.58, 0.56, 0.20, 0.042, furDark, { rz: s > 0 ? 2.6 : 0.55, arc: 2.1 });
    fold(head, 0.20 * s, 0.02, 1.02, 0.16, 0.035, snoutMat, { rz: s > 0 ? 2.5 : 0.65, arc: 2.0 }); // snout wrinkle
    tufts(head, furDark, { x: 0.46 * s, y: 0.78, z: -0.16, n: 4, spread: 0.18, len: 0.4, r: 0.08, rnd: Math.random, tilt: 0.9 });
  }
  fold(head, 0, 0.70, 0.55, 0.36, 0.045, furDark, { rz: 2.85, arc: 2.4 });
  remergeJoints(P);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  weak.castShadow = false;
  // merge per animated joint (noMerge subtrees stay articulated)
  mergeByMaterial(P.toeL); mergeByMaterial(P.toeR);
  mergeByMaterial(P.ankleL); mergeByMaterial(P.ankleR);
  mergeByMaterial(P.kneeL); mergeByMaterial(P.kneeR);
  mergeByMaterial(P.hipL); mergeByMaterial(P.hipR);
  mergeByMaterial(P.handL); mergeByMaterial(P.handR);
  mergeByMaterial(P.elbowL); mergeByMaterial(P.elbowR);
  mergeByMaterial(P.shoulderL); mergeByMaterial(P.shoulderR);
  mergeByMaterial(potGroup);
  mergeByMaterial(tail); mergeByMaterial(jaw);
  mergeByMaterial(torso); mergeByMaterial(head); mergeByMaterial(neck);
  for (const b of P.bees) mergeByMaterial(b.g);

  const BASE = { hipL: 0.1, hipR: -0.1, shL: { x: -0.16, z: 0.44 }, shR: { x: -0.16, z: -0.44 }, // 内收0.64过深: 行走右掌埋进肚侧(-0.10), 减至0.44(kaiju曲线本身外展)
    elL: -0.2, elR: -0.2, jaw: 0.06 };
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
    const jumping = state.jumping === true;              // paw-slam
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
    walkPhase += dt * speed * 0.92 * alive;              // heavy lumbering stride
    breathPhase += dt * (2.1 + phase2Amt * 1.5) * alive;
    const br = Math.sin(breathPhase);
    const walkAmp = clamp(speed / 3.0, 0, 1) * alive * (jumping ? 0 : 1);
    const sw = Math.sin(walkPhase), sw2 = Math.sin(walkPhase + Math.PI);
    const chopP = swingPhase;
    const chopV = (chopP < 0.4 ? -Math.sin(chopP / 0.4 * Math.PI / 2)
      : Math.sin((chopP - 0.4) / 0.6 * Math.PI)) * attackAmt * alive;
    // slam choreography: raise -> smash -> hold/recover; crouch = held wind-up
    const raise = jumping ? sstep(0, 0.35, jumpK) : 0;
    const smash = jumping ? sstep(0.35, 0.58, jumpK) : 0;
    const recover = jumping ? sstep(0.78, 1, jumpK) : 0;
    const armUp = Math.max(crouch, raise * (1 - smash)) * alive;   // paws overhead
    const slam = smash * (1 - recover * 0.85) * alive;             // paws smashed down
    const squat = Math.max(crouch, slam) * alive;
    P.belly.scale.set(0.99 + br * 0.014 * alive, 1 + br * 0.009 * alive, 0.92 + br * 0.016 * alive);
    torso.position.y = br * 0.03 * alive + Math.abs(Math.cos(walkPhase)) * 0.09 * walkAmp
      - squat * 0.34;
    torso.rotation.x = 0.07 + phase2Amt * 0.1 + Math.max(chopV, 0) * 0.28
      - Math.max(-chopV, 0) * 0.08 - armUp * 0.22 + slam * 0.62;
    torso.rotation.z = sw * 0.1 * walkAmp + br * 0.008 * alive; // lumbering roll
    // exclusive death: falls BACKWARD onto its back, pot tips and spills
    const twitch = dead > 0.4 && dead < 1 ? Math.sin(t * 18) * 0.06 * (1 - dead) : 0;
    body.rotation.x = -1.32 * dead;
    body.rotation.z = 0.14 * dead;
    body.position.y = 0.52 * dead + 0.42 * Math.max(Math.abs(sw), Math.abs(sw2)) * walkAmp // 步态极值抬身防脚入地(探针量测-0.7~-0.9m)
      - squat * 0.22;
    body.position.z = -0.25 * dead;
    body.position.x = 0.12 * dead;
    const legFold = squat * 0.85;
    P.hipL.rotation.set(sw * 0.55 * walkAmp - legFold + dead * -0.4 + twitch,
      0, BASE.hipL + dead * 0.4 + squat * 0.16);
    P.hipR.rotation.set(sw2 * 0.55 * walkAmp - legFold + dead * -0.3 - twitch,
      0, BASE.hipR - dead * 0.38 - squat * 0.16);
    P.kneeL.rotation.x = Math.max(0, -sw) * 0.8 * walkAmp + squat * 1.1 + dead * 0.7;
    P.kneeR.rotation.x = Math.max(0, -sw2) * 0.8 * walkAmp + squat * 1.1 + dead * 0.85;
    for (const [ankle, toe, sww] of [[P.ankleL, P.toeL, sw], [P.ankleR, P.toeR, sw2]]) {
      ankle.rotation.x = (0.32 * sww - 0.03) * walkAmp - squat * 0.5 - dead * 0.35;
      toe.rotation.x = -0.42 * Math.max(sww, 0) * walkAmp - squat * 0.3 + dead * 0.3;
    }
    P.tail.rotation.y = Math.sin(t * 2.2) * 0.25 * alive;
    P.tail.rotation.x = dead * 0.5;
    // arms: walk counter-swing / claw swipe / overhead wind-up -> ground slam
    const armPose = (base, walkSwing, swipe) => base.x + walkSwing
      - armUp * 2.55 - slam * 0.85 + swipe;
    P.shoulderL.rotation.set(
      armPose(BASE.shL, Math.sin(breathPhase + 0.6) * 0.07 * alive + sw2 * 0.42 * walkAmp,
        -1.05 * attackAmt * alive) - dead * 0.5,
      0, BASE.shL.z - phase2Amt * 0.10 - armUp * 0.35 - dead * 0.95);
    P.shoulderR.rotation.set(
      armPose(BASE.shR, Math.sin(breathPhase) * 0.06 * alive
        + sw * 0.38 * walkAmp * (1 - attackAmt), chopV * 1.95) - dead * 0.65,
      0, BASE.shR.z + phase2Amt * 0.10 + armUp * 0.35 + dead * 0.9);
    P.elbowL.rotation.x = BASE.elL - 0.5 * attackAmt * alive + sw2 * 0.12 * walkAmp
      - armUp * 0.55 + slam * 0.3 + dead * 0.4;
    P.elbowR.rotation.x = BASE.elR + Math.max(chopV, 0) * 0.45 - Math.max(-chopV, 0) * 0.65
      - armUp * 0.55 + slam * 0.3 + dead * 0.55;
    P.handL.rotation.x = -armUp * 0.4 + slam * 0.55;
    P.handR.rotation.x = -armUp * 0.4 + slam * 0.55 + Math.max(chopV, 0) * 0.3;
    P.head.rotation.y = Math.sin(t * 0.5) * 0.11 * alive * (1 - attackAmt) * (1 - armUp);
    P.head.rotation.x = 0.03 + Math.sin(t * 0.9) * 0.04 * alive + phase2Amt * 0.13
      + attackAmt * 0.16 * alive - armUp * 0.42 + slam * 0.3 - dead * 0.3;
    P.jaw.rotation.x = BASE.jaw + Math.max(br, 0) * 0.07 * alive
      + (attackAmt * 0.5 + phase2Amt * 0.18 + armUp * 0.62 + slam * 0.25) * alive
      + dead * 0.6;
    P.tongue.scale.set(0.8, 0.3, 1.7 + attackAmt * 0.6 * alive + armUp * 0.4);
    eyeMat.emissiveIntensity = alive * (2.5 + phase2Amt * 2.8 + attackAmt * 1.0
      + armUp * 1.2 + Math.sin(t * 7) * 0.5 * phase2Amt) + dead * 0.06;
    // pot: sways with the belly, tips over and spills on death
    potGroup.rotation.z = Math.sin(breathPhase * 0.5) * 0.03 * alive + dead * 0.85;
    potGroup.rotation.x = slam * 0.18 - armUp * 0.1 + dead * 0.45;
    potGroup.position.set(dead * 0.28, 3.15 - dead * 0.12, 0.7 + dead * 0.12);
    P.honeySpill.scale.set(1.25 + dead * 1.7, 0.32, 0.8 + dead * 1.1);
    honeyMat.emissiveIntensity = (0.45 + phase2Amt * 0.35
      + (state.weakExposed ? 0.55 + Math.sin(t * 5) * 0.2 : 0)) * alive + dead * 0.1;
    waxMat.emissiveIntensity = (0.2 + phase2Amt * 0.3) * alive + dead * 0.05;
    // bee swarm: orbit + fast wing flap; scatters up/away on death
    const beeSpeed = (1 + phase2Amt * 0.7 + attackAmt * 0.5 + armUp * 0.6) * alive;
    for (const b of P.bees) {
      const a = b.ph + t * b.sp * (0.35 + beeSpeed);
      const r = b.r + dead * 5.5 + Math.sin(t * 1.3 + b.ph) * 0.14 * alive;
      b.g.position.set(Math.cos(a) * r,
        b.h + Math.sin(t * 2.6 + b.ph * 2) * 0.22 * alive + dead * 3.6,
        Math.sin(a) * r);
      b.g.rotation.y = -a;
      b.g.rotation.z = 0.32 * alive + dead * 0.6;
      b.g.scale.setScalar(Math.max(0.02, 1 - dead * 0.9));
      const flap = Math.sin(t * 52 + b.ph * 7) * 0.75 * alive;
      b.wingL.rotation.z = 0.45 + flap;
      b.wingR.rotation.z = -0.45 - flap;
    }
    // weak core pulse (game also toggles weakCore.visible with weakExposed)
    const exposed = state.weakExposed;
    const pulse = Math.sin(t * (4.6 + phase2Amt * 2.6));
    if (exposed === false) {
      weak.material.emissiveIntensity = 0.55 + pulse * 0.15;
      weak.scale.setScalar(0.9 * alive + dead * 0.3);
    } else {
      const boost = exposed === true ? 1.45 : 1;
      weak.material.emissiveIntensity = (2.4 + pulse * 1.0) * boost * alive + dead * 0.1;
      weak.scale.setScalar(((1 + pulse * 0.11) * (exposed === true ? 1.25 : 1)) * alive
        + dead * 0.3);
    }
  }
  bakeVertexAO(root, { strength: 0.34, dirt: 0.5, seed: 9 }); // phase 3 AO/grime (before grimify clones)
  grimify(root, { dark: 0.6, desat: 0.42, noise: 1.3, seed: 53 });
  update(0);
  return {
    group: root, parts: P, update, height: 5.9,
    weakLocal: new THREE.Vector3(0, 3.67, 1.33), // belly honey-pot core, rest pose (body-scaled, incl. torso pitch)
    hitSpheres: [
      { c: new THREE.Vector3(0, 5.3, 0.35), r: 0.66, part: 'head' },
      { c: new THREE.Vector3(0, 4.35, 0.3), r: 0.85, part: 'body' },
      { c: new THREE.Vector3(0, 3.35, 0.35), r: 1.15, part: 'body' },
      { c: new THREE.Vector3(-1.35, 3.85, 0.1), r: 0.55, part: 'body' },
      { c: new THREE.Vector3(1.35, 3.85, 0.1), r: 0.55, part: 'body' },
      { c: new THREE.Vector3(-0.62, 1.05, 0), r: 0.58, part: 'leg' },
      { c: new THREE.Vector3(0.62, 1.05, 0), r: 0.58, part: 'leg' },
    ],
  };
}
