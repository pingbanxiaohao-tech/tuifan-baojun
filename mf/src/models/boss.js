// 腊味将军 (General Cured-Meat) — MONSTER version (sample 3: 恐怖夸张怪物化).
// Huge cracked cured-meat belly, lumpy fat/muscle masses, glowing red eyes
// under a heavy brow, open fanged jaw with tusks + tongue, tilted officer
// cap, sausage necklace, tattered open jacket, curved saber, claw hands.
// Same coordinate system / skeleton as before (total height ~4.85, game
// scales it ~2.05x); weak point stays on the belly navel, facing front.
// Joint groups (hip/shoulder/elbow/hand/neck/head/jaw) stay un-merged;
// static meshes merge by material inside each joint. weakCore + belly are
// noMerge (they pulse / breathe).
import * as THREE from 'three';
import { MAT } from '../materials.js?v=20261227-1509';
import { mesh, sphere, capsule, cyl, torus, rbox, lathe, ell, group, mergeByMaterial, grimify, scarSlash, muscle, fold, vein, stitches, rivets, tufts, bakeVertexAO, remergeJoints } from './helpers.js?v=20261227-1509';

export function buildBoss() {
  // cache getter materials once (each MAT getter access mints a new material,
  // which would defeat mergeByMaterial)
  const skin = MAT.meatMonster, skinS = MAT.meatMonsterSmall;
  const cloth = MAT.clothTattered, clothD = MAT.clothDark;
  const sausageMat = MAT.sausage;
  const stripMat = MAT.meatStrip, fatMat = MAT.fatCream, hempMat = MAT.hemp;
  const apronMat = MAT.apron, saltMat = MAT.saltMat, hookMat = MAT.darkMetal;
  const eyeMat = MAT.eyeGlow.clone(); // unique: phase2/dead animate intensity
  const root = group(0, 0, 0);
  const body = group(0, 0, 0); root.add(body); // dead-fall rotates this, not root
  body.scale.set(0.84, 1.20, 0.90); // taller + narrower (user: 太矮太宽)
  const P = { root, body, eyeMaterial: eyeMat };

  // deterministic jitter so lumps/cracks are identical every build
  let seed = 1234567;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // fat/muscle lump (low-poly sphere, merges into the joint's skin mesh)
  const lump = (parent, x, y, z, r, sx = 1, sy = 0.85, sz = 1, mat = skinS) =>
    parent.add(ell(sphere(r, mat, x, y, z, 16, 11), sx, sy, sz));
  // jagged tube along points (cracks / scars / wrinkles)
  const tube = (parent, pts, r, mat, seg = 20) => {
    const m = mesh(new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, 7), mat);
    parent.add(m); return m;
  };
  // tattered cloth strip: wide at top, tapering to a point, flattened
  const strip = (parent, x, y, z, len, w, mat, rz = 0, rx = 0) => {
    const m = ell(cyl(w, 0.012, len, mat, x, y - len / 2, z, 8), 1, 1, 0.35);
    m.rotation.set(rx, 0, rz); parent.add(m); return m;
  };
  // tooth / fang / claw cone (tip up by default, down=true flips it)
  const tooth = (parent, x, y, z, r, len, down = true, rz = 0, rx = 0, mat = MAT.bone) => {
    const m = mesh(new THREE.ConeGeometry(r, len, 10), mat, x, y, z);
    m.rotation.set(rx + (down ? Math.PI : 0), 0, rz); parent.add(m); return m;
  };

  // hanging 腊肉条: flattened cured strip + hemp tie + meat hook on top
  const meatStrip = (parent, x, y, z, len = 0.85, w = 0.17, rz = 0, rx = 0) => {
    const g = group(x, y, z); g.rotation.set(rx, 0, rz); parent.add(g);
    const strip = ell(capsule(w, len, stripMat, 0, -len / 2 - 0.08, 0), 1.25, 1, 0.52);
    g.add(strip);
    // fat edge along one side of the strip
    g.add(ell(capsule(w * 0.42, len * 0.92, fatMat, w * 0.95, -len / 2 - 0.08, 0.01), 0.8, 1, 0.5));
    const tie = torus(w * 0.95, 0.035, hempMat, 0, -0.10, 0);
    tie.rotation.x = Math.PI / 2; tie.scale.set(1.2, 0.55, 1); g.add(tie);
    const hook = torus(0.11, 0.028, hookMat, 0, 0.10, 0, Math.PI * 1.45);
    hook.rotation.z = Math.PI * 0.78; g.add(hook);
    return g;
  };
  // hemp rope ring (binding like a tied cured ham) + knot
  const ropeRing = (parent, x, y, z, r, tubeR = 0.045, sx = 1, sz = 1) => {
    const ring = torus(r, tubeR, hempMat, x, y, z);
    ring.rotation.x = Math.PI / 2; ring.scale.set(sx, sz, 1); parent.add(ring);
    parent.add(ell(sphere(tubeR * 1.9, hempMat, x + r * sx * 0.72, y, z + r * sz * 0.72), 1, 0.8, 1));
    return ring;
  };

  // ---------- legs: bare lumpy meat thighs/shins + worn boots ----------
  for (const s of [-1, 1]) {
    const hip = group(0.52 * s, 1.62, 0); body.add(hip);
    const thigh = capsule(0.39, 0.55, skinS, 0.07 * s, -0.40, 0);
    thigh.rotation.z = 0.10 * s; hip.add(thigh);
    lump(hip, 0.22 * s, -0.28, 0.16, 0.30, 1, 1.15, 1);          // quad mass
    lump(hip, -0.10 * s, -0.55, -0.18, 0.27, 1, 1.2, 1);         // hamstring
    lump(hip, 0.16 * s, -0.78, 0.30, 0.20, 1.05, 0.8, 0.8);      // knee knob
    const shin = capsule(0.29, 0.50, skinS, 0.14 * s, -1.08, 0.02); hip.add(shin);
    lump(hip, 0.20 * s, -1.02, -0.16, 0.24, 0.95, 1.25, 0.95);   // calf
    lump(hip, 0.02 * s, -1.22, 0.14, 0.17, 1, 1.1, 1);
    // short crack lines down the shin front
    tube(hip, [[0.10 * s, -0.88, 0.30], [0.16 * s, -1.05, 0.31], [0.09 * s, -1.24, 0.27]],
      0.016, MAT.crackDark, 10);
    // tattered trouser remnant around the thigh top
    const cuffTop = torus(0.40, 0.10, clothD, 0.05 * s, -0.16, 0);
    cuffTop.rotation.x = Math.PI / 2; cuffTop.scale.set(1, 0.92, 1); hip.add(cuffTop);
    for (let i = 0; i < 5; i++) {
      const a = -0.9 + i * 0.45;
      strip(hip, 0.05 * s + Math.sin(a) * 0.38, -0.22, Math.cos(a) * 0.34,
        0.28 + rnd() * 0.18, 0.10, clothD, -Math.sin(a) * 0.25, Math.cos(a) * 0.18);
    }
    // cured-fat band around the thigh + hemp rope at the ankle (ham hock)
    const fatBand = torus(0.40, 0.075, fatMat, 0.08 * s, -0.52, 0.02);
    fatBand.rotation.x = Math.PI / 2; fatBand.scale.set(1, 0.92, 1); hip.add(fatBand);
    ropeRing(hip, 0.14 * s, -1.16, 0.02, 0.31, 0.042);
    // ----- foot: ankle joint + heavy butcher boot with a toe segment -----
    // Ankle pivot sits 0.26 above the sole; sole bottom lands exactly on
    // hip-local y=-1.62 (= ground when the leg is planted). The toe group
    // flexes at toe-off; walk animation pitches the ankle (heel strike ->
    // flat -> toe-off) so the foot rolls instead of sliding flat.
    const ankle = group(0.15 * s, -1.36, 0.02); hip.add(ankle);
    // ankle bones (malleoli) + Achilles tendon bulge above the boot shaft
    lump(ankle, 0.24 * s, 0.10, 0, 0.11, 0.8, 1, 1);
    lump(ankle, -0.22 * s, 0.13, 0, 0.10, 0.8, 1, 1);
    const achilles = capsule(0.11, 0.22, skinS, 0, 0.16, -0.20);
    achilles.rotation.x = 0.25; ankle.add(achilles);
    // boot shaft: flared leather tube gripping the shin, folded top cuff
    const shaft = cyl(0.335, 0.30, 0.34, MAT.bootLeather, 0, 0.02, -0.01, 22);
    shaft.scale.set(0.94, 1, 1.02); ankle.add(shaft);
    const cuff = torus(0.325, 0.075, clothD, 0, 0.19, -0.01);
    cuff.rotation.x = Math.PI / 2; cuff.scale.set(0.94, 1.02, 1); ankle.add(cuff);
    const strap = torus(0.315, 0.038, MAT.leather, 0, 0.10, -0.01);
    strap.rotation.x = Math.PI / 2; strap.rotation.y = 0.18; ankle.add(strap);
    ankle.add(rbox(0.10, 0.09, 0.035, 0.015, MAT.brass, 0.30 * s, 0.10, 0.02)); // buckle
    // instep sloping from ankle down to the toes (foot arch volume)
    const instep = ell(sphere(0.27, MAT.bootLeather, 0, -0.10, 0.16), 0.92, 0.62, 1.55);
    instep.rotation.x = 0.28; ankle.add(instep);
    lump(ankle, 0.13 * s, -0.13, 0.30, 0.16, 0.9, 0.62, 1.3, MAT.bootLeather);
    lump(ankle, -0.13 * s, -0.14, 0.28, 0.15, 0.9, 0.6, 1.25, MAT.bootLeather);
    // heel counter cupping the back of the heel
    const heelCup = ell(sphere(0.24, MAT.bootLeather, 0, -0.12, -0.20), 0.95, 0.85, 0.8);
    ankle.add(heelCup);
    // laces: criss-cross cords up the instep + eyelet bumps
    for (let i = 0; i < 4; i++) {
      const ly = -0.015 - i * 0.045, lz = 0.10 + i * 0.085;
      for (const d of [-1, 1]) {
        const lace = capsule(0.020, 0.20, hempMat, 0, ly, lz);
        lace.rotation.set(0.5, 0, Math.PI / 2 + d * 0.38); ankle.add(lace);
      }
      for (const d of [-1, 1])
        ankle.add(sphere(0.026, MAT.brass, 0.17 * d, ly - 0.01, lz - 0.02, 10, 8));
    }
    // leather creases where the boot flexes at the toe joint
    for (let i = 0; i < 3; i++) {
      const crease = torus(0.235 - i * 0.012, 0.016, MAT.crackDark, 0, -0.155 - i * 0.012, 0.40 + i * 0.045);
      crease.rotation.x = Math.PI / 2 - 0.35; crease.scale.set(1, 0.55, 1); ankle.add(crease);
    }
    // sole: welt + tread lugs + stacked heel (bottom = -0.26 from ankle)
    ankle.add(rbox(0.50, 0.055, 1.02, 0.025, MAT.leather, 0, -0.205, 0.17));   // welt
    ankle.add(rbox(0.48, 0.060, 0.72, 0.025, MAT.bootSole, 0, -0.230, 0.32));  // forefoot sole
    ankle.add(rbox(0.46, 0.115, 0.30, 0.03, MAT.bootSole, 0, -0.202, -0.18));  // heel block
    for (let i = 0; i < 5; i++) // tread lugs under the forefoot
      ankle.add(rbox(0.44, 0.028, 0.055, 0.012, MAT.bootSole, 0, -0.252, 0.08 + i * 0.13));
    // toe segment (flexes): rounded toe box, steel cap seam, claw bursting
    // through the leather on the outer side (monster foot inside the boot)
    const toe = group(0, -0.17, 0.44); ankle.add(toe);
    const toeBox = ell(sphere(0.245, MAT.bootLeather, 0, 0.015, 0.13), 0.98, 0.60, 1.25);
    toe.add(toeBox);
    const capSeam = torus(0.225, 0.018, MAT.leather, 0, 0.03, 0.16);
    capSeam.rotation.x = Math.PI / 2 - 0.5; capSeam.scale.set(1, 0.62, 1); toe.add(capSeam);
    for (let i = 0; i < 3; i++) { // toe bumps pressing up inside the leather
      const tb = ell(sphere(0.085 - i * 0.012, MAT.bootLeather,
        (0.13 - i * 0.12) * s, 0.085, 0.30 - Math.abs(i - 1) * 0.03), 0.9, 0.62, 1.25);
      toe.add(tb);
    }
    // one cured-meat toe + claw torn out through the boot front
    const meatToe = capsule(0.075, 0.16, skinS, 0.10 * s, -0.01, 0.38);
    meatToe.rotation.x = Math.PI / 2 - 0.18; toe.add(meatToe);
    lump(toe, 0.10 * s, 0.045, 0.34, 0.075, 1, 0.8, 1.1);          // toe knuckle
    tooth(toe, 0.10 * s, -0.045, 0.55, 0.042, 0.22, true, 0, 1.15, MAT.crackDark);
    // salt dusting + dried cracks on the exposed toe / shaft front
    for (let i = 0; i < 4; i++)
      ankle.add(sphere(0.012 + rnd() * 0.010, saltMat,
        (rnd() - 0.5) * 0.4, -0.05 + rnd() * 0.2, 0.30 + rnd() * 0.12, 7, 5));
    tube(ankle, [[0.08 * s, 0.14, 0.30], [0.13 * s, 0.02, 0.33], [0.07 * s, -0.08, 0.36]],
      0.013, MAT.crackDark, 8);
    P[s < 0 ? 'hipL' : 'hipR'] = hip;
    P[s < 0 ? 'ankleL' : 'ankleR'] = ankle;
    P[s < 0 ? 'toeL' : 'toeR'] = toe;
  }

  // ---------- belly + torso (lathe, sagging hero silhouette) ----------
  const torso = group(0, 0, 0); body.add(torso); P.torso = torso;
  const belly = lathe([
    [0.02, 1.24], [0.66, 1.30], [1.02, 1.58], [1.20, 2.02], [1.23, 2.42],
    [1.15, 2.90], [0.96, 3.26], [0.68, 3.50], [0.36, 3.63], [0.02, 3.67],
  ], skin, 0, 0, 0.08);
  belly.scale.set(0.98, 1, 0.90); torso.add(belly); P.belly = belly;

  // belly front surface (ellipsoid approx of the lathe) for cracks/scars
  const bellyPt = (x, y, off = 0.012) => {
    const q = 1 - (x / 1.33) ** 2 - ((y - 2.42) / 1.24) ** 2;
    return [x, y, 0.08 + 1.16 * Math.sqrt(Math.max(q, 0.02)) + off];
  };
  // dried-meat crack network: jagged dark branching lines over the belly
  const crack = (x, y, ang, len, r) => {
    const pts = []; let cx = x, cy = y, a = ang;
    const steps = 5;
    for (let i = 0; i <= steps; i++) {
      pts.push(bellyPt(cx, cy, 0.006));
      a += (rnd() - 0.5) * 0.85;
      cx += Math.cos(a) * (len / steps); cy += Math.sin(a) * (len / steps);
      if (Math.hypot(cx, cy - 2.52) < 0.34) { cx += Math.sign(cx || 1) * 0.16; } // spare the navel
    }
    tube(torso, pts, r, MAT.crackDark, 24);
    if (r > 0.018) crack(pts[2][0], pts[2][1], ang + (rnd() > 0.5 ? 1.1 : -1.1), len * 0.45, 0.012);
  };
  crack(-0.55, 3.05, -1.2, 0.95, 0.026); crack(0.30, 3.18, -1.9, 1.05, 0.028);
  crack(0.85, 2.75, -2.4, 0.85, 0.024);  crack(-0.95, 2.45, -0.5, 0.80, 0.024);
  crack(-0.35, 1.95, 0.5, 0.85, 0.026);  crack(0.55, 1.80, 2.6, 0.80, 0.022);
  crack(0.05, 3.30, -1.45, 0.55, 0.020); crack(-0.75, 1.70, 0.9, 0.65, 0.020);
  // stitched scar slashing across the lower-left belly + one on the chest
  const scar = (x, y, ang, len) => {
    const pts = [];
    for (let i = 0; i <= 4; i++)
      pts.push(bellyPt(x + Math.cos(ang) * len * i / 4, y + Math.sin(ang) * len * i / 4, 0.02));
    tube(torso, pts, 0.032, MAT.scar, 16);
    for (let i = 1; i < 7; i++) {
      const px = x + Math.cos(ang) * len * i / 7, py = y + Math.sin(ang) * len * i / 7;
      const st = capsule(0.016, 0.11, MAT.crackDark, ...bellyPt(px, py, 0.045));
      st.rotation.z = ang; torso.add(st);
    }
  };
  scar(-0.85, 2.05, 0.62, 0.85); scar(0.42, 3.22, -0.5, 0.55);

  // sagging pecs, fat rolls, trapezius hump, side fat lobes
  for (const s of [-1, 1]) {
    lump(torso, 0.56 * s, 3.28, 0.58, 0.42, 1.05, 0.82, 0.85, skin);
    lump(torso, 1.12 * s, 2.30, 0.28, 0.34, 0.8, 1.15, 1, skin);   // love-handle lobe
    lump(torso, 0.95 * s, 3.52, -0.28, 0.40, 1.1, 0.8, 1, skin);   // shoulder-back mass
  }
  lump(torso, 0, 3.48, -0.52, 0.55, 1.5, 0.85, 0.9, skin);         // hump
  const roll = torus(1.06, 0.15, skin, 0, 1.72, 0.10);             // under-belly fat roll
  roll.rotation.x = Math.PI / 2; roll.scale.set(1.08, 0.94, 1); torso.add(roll);
  const roll2 = torus(0.92, 0.11, skin, 0, 3.06, 0.14);            // chest fold
  roll2.rotation.x = Math.PI / 2 + 0.18; roll2.scale.set(1.05, 0.9, 1); torso.add(roll2);

  // tattered open jacket: side/back panels, lapels, jagged hems, epaulettes
  for (const s of [-1, 1]) {
    const panel = ell(sphere(0.95, cloth, 0.98 * s, 2.78, -0.22), 0.58, 1.0, 0.86);
    panel.rotation.z = -0.15 * s; torso.add(panel);
    const lapel = ell(sphere(0.55, clothD, 0.70 * s, 3.34, 0.40), 0.48, 0.92, 0.4);
    lapel.rotation.set(0.25, 0.32 * s, -0.38 * s); torso.add(lapel);
    for (let i = 0; i < 6; i++) // torn hem strips along the panel bottom
      strip(torso, (1.18 - i * 0.09) * s, 2.02 - i * 0.05, -0.55 + i * 0.24,
        0.30 + rnd() * 0.28, 0.11, cloth, 0.12 * s);
    for (let i = 0; i < 3; i++) // tarnished buttons
      torso.add(sphere(0.055, MAT.brass, (0.88 - i * 0.07) * s, 3.08 - i * 0.42, 0.60 - i * 0.05, 12, 9));
    const ep = ell(sphere(0.36, MAT.brass, 1.32 * s, 3.66, 0), 1.45, 0.36, 1.05);
    ep.rotation.z = -0.30 * s; torso.add(ep);
    for (let i = 0; i < 5; i++)
      torso.add(capsule(0.026, 0.14, MAT.brass, (1.34 + 0.02 * i) * s, 3.45, -0.20 + i * 0.10));
    if (s > 0) for (let i = 0; i < 3; i++) { // medals, dulled
      const med = cyl(0.085, 0.085, 0.035, MAT.brass, 0.54 + i * 0.20, 3.34, 0.78 - i * 0.07, 16);
      med.rotation.x = Math.PI / 2 - 0.4; torso.add(med);
    }
  }
  const backPanel = ell(sphere(1.0, cloth, 0, 2.85, -0.78), 1.05, 0.95, 0.55);
  torso.add(backPanel);
  // tattered waist skirt under the belly
  for (let i = 0; i < 11; i++) {
    const a = -1.25 + i * 0.25;
    strip(torso, Math.sin(a) * 1.02, 1.58, 0.06 + Math.cos(a) * 0.92,
      0.34 + rnd() * 0.26, 0.13, clothD, -Math.sin(a) * 0.3, Math.cos(a) * 0.22);
  }

  // ----- 腊肉主题强化: rope bindings, fat cut-face, strips, apron, salt -----
  // hemp ropes binding the belly like a tied cured ham (navel stays clear)
  ropeRing(torso, 0, 2.02, 0.09, 1.22, 0.05, 1.08, 0.94);
  ropeRing(torso, 0, 3.02, 0.10, 1.10, 0.045, 1.06, 0.92);
  // vertical rope over the shoulder, front to back (hanging-ham rig)
  tube(torso, [[-0.78, 2.10, 0.98], [-0.92, 3.05, 0.72], [-0.85, 3.72, 0.05],
               [-0.80, 3.10, -0.75], [-0.72, 2.20, -0.95]], 0.042, hempMat, 28);
  // fat cut-face patches on belly/chest (cream layers in the lean)
  for (const [fx, fy, fr, rz] of [[-0.74, 2.82, 0.27, 0.5], [0.80, 2.24, 0.24, -0.6],
                                  [0.54, 3.20, 0.21, 0.8]]) {
    const fp = ell(sphere(fr * 0.8, fatMat, ...bellyPt(fx, fy, -0.13)), 1.35, 0.5, 0.30);
    fp.rotation.z = rz; torso.add(fp);
  }
  // salt bloom crystals scattered over the belly front
  for (let i = 0; i < 42; i++) {
    const sx2 = (rnd() - 0.5) * 1.9, sy2 = 1.75 + rnd() * 1.55;
    if (Math.hypot(sx2, sy2 - 2.52) < 0.36) continue;
    torso.add(sphere(0.016 + rnd() * 0.02, saltMat, ...bellyPt(sx2, sy2, 0.015), 7, 5));
  }
  // smoke-darkened patches on shoulders / hump
  for (const s2 of [-1, 1]) {
    const sm = ell(sphere(0.36, MAT.socketDark, 0.95 * s2, 3.62, -0.18), 1.1, 0.55, 0.9);
    sm.rotation.z = -0.3 * s2; torso.add(sm);
  }
  // 腊肉条披挂: cured strips draped over both shoulders, front and back
  for (const s2 of [-1, 1]) {
    meatStrip(torso, 1.02 * s2, 3.78, 0.42, 0.95, 0.18, 0.10 * s2, 0.12);
    meatStrip(torso, 0.72 * s2, 3.86, -0.52, 1.05, 0.17, -0.06 * s2, -0.10);
  }
  meatStrip(torso, -0.30, 3.90, -0.72, 0.9, 0.16, 0.05, -0.14); // back center
  // butcher apron below the navel: panel, waist strap, pocket, oil stains
  const apron = ell(sphere(0.68, apronMat, 0, 1.54, 0.96), 0.88, 0.85, 0.24);
  apron.rotation.x = 0.22; torso.add(apron);
  ropeRing(torso, 0, 2.06, 0.09, 1.20, 0.038, 1.08, 0.94); // apron waist tie
  torso.add(rbox(0.52, 0.34, 0.07, 0.03, apronMat, 0.18, 1.44, 1.16));
  for (const [ox, oy, orr] of [[-0.34, 1.78, 0.17], [0.30, 1.30, 0.13], [-0.08, 1.18, 0.11]]) {
    const stain = ell(sphere(orr, MAT.bloodStain, ox, oy, 1.10), 1.15, 0.8, 0.30);
    stain.rotation.x = 0.22; torso.add(stain);
  }
  // meat hook + chain links rising from the back (it hangs like cured meat)
  const bigHook = torus(0.30, 0.05, hookMat, 0.45, 4.02, -0.55, Math.PI * 1.4);
  bigHook.rotation.set(0.3, 0.4, Math.PI * 0.75); torso.add(bigHook);
  for (let i = 0; i < 3; i++) {
    const link = torus(0.09, 0.028, hookMat, 0.45, 3.78 - i * 0.15, -0.60);
    link.rotation.y = i * Math.PI / 2; torso.add(link);
  }

  // weak point: glowing navel core in a cracked meat ring (front of belly)
  const navelRing = torus(0.18, 0.085, skinS, 0, 2.52, 1.17); torso.add(navelRing);
  for (let i = 0; i < 5; i++) { // cracks radiating from the navel
    const a = i * 1.26 + 0.4;
    tube(torso, [bellyPt(Math.cos(a) * 0.24, 2.52 + Math.sin(a) * 0.24, 0.01),
                 bellyPt(Math.cos(a) * 0.48, 2.52 + Math.sin(a) * 0.48, 0.008)],
      0.015, MAT.crackDark, 6);
  }
  const weak = sphere(0.14, MAT.weakCore.clone(), 0, 2.52, 1.20, 24, 18);
  weak.castShadow = false; torso.add(weak); P.weakCore = weak;

  // chunky sausage-link necklace hanging over the chest
  const cord = torus(0.72, 0.022, MAT.leather, 0, 3.62, 0.42, Math.PI);
  cord.rotation.set(0.5, 0, Math.PI); cord.scale.set(1.15, 0.85, 1); torso.add(cord);
  for (let i = 0; i < 9; i++) { // outer strand: chunky 腊肠 links, worn proud
    const a = -1.12 + i * 0.28;
    const link = capsule(0.12, 0.26, sausageMat,
      Math.sin(a) * 1.0, 3.48 - Math.cos(a) * 0.70, 0.72 + Math.cos(a) * 0.44);
    link.rotation.set(0.45, 0, a * 0.85 + 1.15); torso.add(link);
    torso.add(sphere(0.055, hempMat, // hemp tied end
      Math.sin(a) * 1.0, 3.48 - Math.cos(a) * 0.70 + 0.22, 0.70 + Math.cos(a) * 0.44, 10, 8));
  }
  for (let i = 0; i < 9; i++) { // inner strand, shorter links
    const a = -1.0 + i * 0.25;
    const link = capsule(0.09, 0.18, sausageMat,
      Math.sin(a) * 0.84, 3.68 - Math.cos(a) * 0.50, 0.76 + Math.cos(a) * 0.40);
    link.rotation.set(0.5, 0, a * 0.85 + 1.15); torso.add(link);
  }

  // ---------- arms: bare, hugely lumpy, claw hands ----------
  for (const s of [-1, 1]) {
    const sh = group(1.52 * s, 3.48, 0.05); torso.add(sh);
    lump(sh, 0.16 * s, 0.02, 0, 0.47, 1, 1.05, 1);                 // deltoid
    lump(sh, 0.30 * s, 0.22, -0.12, 0.30, 1, 0.9, 1);
    lump(sh, 0.02 * s, 0.28, 0.18, 0.26, 1, 0.85, 1);
    const upper = capsule(0.37, 0.52, skinS, 0.26 * s, -0.42, 0);
    upper.rotation.z = 0.34 * s; sh.add(upper);
    lump(sh, 0.38 * s, -0.34, 0.20, 0.29, 0.95, 1.2, 0.95);        // biceps
    lump(sh, 0.30 * s, -0.52, -0.22, 0.27, 0.95, 1.25, 0.95);      // triceps
    tube(sh, [[0.42 * s, -0.18, 0.34], [0.48 * s, -0.42, 0.36], [0.42 * s, -0.64, 0.30]],
      0.016, MAT.crackDark, 10);
    // cured-fat band around the upper arm + a 腊肉条 hanging off the shoulder
    const armFat = torus(0.40, 0.08, fatMat, 0.30 * s, -0.30, 0.02);
    armFat.rotation.set(Math.PI / 2, 0, 0.30 * s); sh.add(armFat);
    meatStrip(sh, 0.52 * s, 0.28, -0.30, 0.72, 0.145, 0.14 * s, -0.08);
    const el = group(0.46 * s, -0.80, 0.04); sh.add(el);
    lump(el, 0, 0.02, -0.10, 0.24, 1, 0.9, 1);                     // elbow knob
    const fore = capsule(0.32, 0.46, skinS, 0.10 * s, -0.36, 0.05);
    fore.rotation.z = 0.16 * s; el.add(fore);
    lump(el, 0.16 * s, -0.26, 0.16, 0.26, 0.95, 1.2, 0.95);        // forearm mass
    lump(el, 0.04 * s, -0.52, -0.14, 0.22, 1, 1.15, 1);
    for (let i = 0; i < 2; i++) { // wrist wraps
      const w = torus(0.27 - i * 0.02, 0.05, i ? hempMat : MAT.leather,
        0.17 * s, -0.64 - i * 0.11, 0.08);
      w.rotation.x = Math.PI / 2; w.rotation.y = 0.25 * s; el.add(w);
    }
    const hand = group(0.20 * s, -0.86, 0.10); el.add(hand);
    hand.add(ell(sphere(0.26, skinS, 0, -0.06, 0), 1.0, 1.12, 1.0)); // palm mass
    lump(hand, 0.10 * s, 0.06, -0.08, 0.17, 1, 0.9, 1);            // knuckle/back lump
    const gripping = s > 0; // right hand grips the saber
    for (let i = 0; i < 4; i++) {
      const fx = -0.15 + i * 0.10;
      if (gripping) { // curled around the grip
        const f = capsule(0.058, 0.13, skinS, fx, -0.20, 0.10);
        f.rotation.x = 1.15; hand.add(f);
        tooth(hand, fx, -0.26, -0.02, 0.032, 0.13, true, 0, 0.7, MAT.crackDark);
      } else { // two-segment claw fingers, splayed
        const f1 = capsule(0.062, 0.15, skinS, fx, -0.28, 0.05);
        f1.rotation.set(0.35, 0, (i - 1.5) * 0.16); hand.add(f1);
        const f2 = capsule(0.052, 0.12, skinS, fx + (i - 1.5) * 0.035, -0.46, 0.13);
        f2.rotation.set(0.75, 0, (i - 1.5) * 0.20); hand.add(f2);
        tooth(hand, fx + (i - 1.5) * 0.05, -0.58, 0.20, 0.034, 0.17, true, (i - 1.5) * 0.18, 0.55, MAT.crackDark);
      }
    }
    const thumb = capsule(0.064, 0.15, skinS, -0.22 * s, -0.16, 0.12);
    thumb.rotation.set(0.5, 0, 0.75 * s); hand.add(thumb);
    tooth(hand, -0.30 * s, -0.30, 0.18, 0.034, 0.15, true, 0.5 * s, 0.5, MAT.crackDark);
    P[s < 0 ? 'shoulderL' : 'shoulderR'] = sh;
    P[s < 0 ? 'elbowL' : 'elbowR'] = el;
    P[s < 0 ? 'handL' : 'handR'] = hand;
  }

  // big curved saber in the right hand (breakable part in gameplay)
  const saber = group(0, -0.18, 0.08); P.handR.add(saber); P.saber = saber;
  saber.rotation.set(0.15, 0, -2.15); // blade hangs down-forward
  saber.add(cyl(0.052, 0.058, 0.40, MAT.leather, 0, 0.04, 0, 14));
  for (let i = 0; i < 3; i++) {
    const ring = torus(0.058, 0.016, MAT.brass, 0, -0.08 + i * 0.13, 0);
    ring.rotation.x = Math.PI / 2; saber.add(ring);
  }
  saber.add(sphere(0.085, MAT.brass, 0, -0.20, 0, 14, 10));        // pommel
  const guard = torus(0.16, 0.032, MAT.brass, 0, 0.27, 0, Math.PI);
  guard.rotation.z = Math.PI; saber.add(guard);
  // oversized butcher cleaver (切肉刀): wide flat blade, spine, edge, hole
  const cleaver = rbox(0.50, 1.32, 0.055, 0.05, hookMat, 0.14, 0.92, 0);
  cleaver.rotation.z = -0.06; saber.add(cleaver);
  const edge = rbox(0.09, 1.26, 0.065, 0.03, MAT.blade, 0.40, 0.90, 0);
  edge.rotation.z = -0.06; saber.add(edge);
  const hole = torus(0.07, 0.022, MAT.brass, 0.30, 1.48, 0); saber.add(hole);
  for (const [bx, by] of [[0.05, 0.75], [0.22, 1.15], [0.10, 1.45], [0.36, 0.60]])
    saber.add(ell(sphere(0.075, MAT.bloodStain, bx, by, 0.035, 10, 8), 1.1, 1.6, 0.30));
  // a chunk of cured meat still stuck to the blade
  saber.add(ell(capsule(0.09, 0.22, stripMat, 0.30, 0.52, 0.07), 1.2, 1, 0.6));

  // ---------- head: wrinkled monster skull, red eyes, fanged open jaw ----------
  const neck = group(0, 3.62, 0.05); torso.add(neck); P.neck = neck;
  neck.add(capsule(0.43, 0.20, skinS, 0, 0.02, -0.02));            // thick neck
  const neckRoll = torus(0.42, 0.13, skinS, 0, -0.10, 0.02);
  neckRoll.rotation.x = Math.PI / 2 + 0.15; neck.add(neckRoll);
  lump(neck, 0.38, -0.06, -0.10, 0.26, 1, 0.9, 1);
  lump(neck, -0.38, -0.06, -0.10, 0.26, 1, 0.9, 1);

  const head = group(0, 0.52, 0.04); head.scale.setScalar(1.10); neck.add(head); P.head = head;
  head.add(ell(sphere(0.52, skinS, 0, 0.05, 0), 0.98, 1.02, 1.0)); // skull
  lump(head, 0, 0.38, -0.16, 0.34, 1.15, 0.75, 1);                 // cranium lump
  lump(head, 0.30, 0.30, 0.10, 0.22, 1, 0.85, 1);
  lump(head, -0.32, 0.26, 0.06, 0.24, 1, 0.9, 1);
  // heavy brow ridge, angled down toward the middle (angry V)
  for (const s of [-1, 1]) {
    const brow = ell(sphere(0.24, skinS, 0.22 * s, 0.26, 0.40), 1.25, 0.48, 0.75);
    brow.rotation.z = -0.38 * s; head.add(brow);
    // deep dark socket + glowing red eye
    head.add(ell(sphere(0.135, MAT.socketDark, 0.21 * s, 0.12, 0.44), 1.05, 0.85, 0.55));
    head.add(sphere(0.058, eyeMat, 0.21 * s, 0.12, 0.515, 14, 10));
    // cheekbone + sunken cheek + jowl
    lump(head, 0.38 * s, -0.06, 0.32, 0.20, 0.9, 0.8, 0.9);
    head.add(ell(sphere(0.17, MAT.socketDark, 0.34 * s, -0.20, 0.34), 0.9, 1.0, 0.6));
    lump(head, 0.36 * s, -0.38, 0.18, 0.22, 0.85, 1.05, 0.95);
    // torn pointed ear
    const ear = ell(sphere(0.15, skinS, 0.52 * s, 0.04, -0.02), 0.42, 0.95, 0.7);
    ear.rotation.z = -0.35 * s; head.add(ear);
    tooth(head, 0.58 * s, 0.20, -0.02, 0.055, 0.20, false, -0.55 * s, 0, skinS);
  }
  // forehead wrinkles + a crack across the scalp
  for (let i = 0; i < 3; i++) {
    const y = 0.40 - i * 0.09;
    tube(head, [[-0.30, y, 0.40 - i * 0.015], [-0.10, y + 0.025, 0.48 - i * 0.015],
                [0.12, y, 0.475 - i * 0.015], [0.30, y + 0.02, 0.39 - i * 0.015]],
      0.020, MAT.crackDark, 16);
  }
  tube(head, [[-0.42, 0.34, 0.26], [-0.28, 0.20, 0.42], [-0.34, 0.02, 0.44]],
    0.016, MAT.crackDark, 10); // scar/crack down the left temple
  // pig-like upturned snout with flared nostrils
  head.add(ell(sphere(0.19, skinS, 0, -0.04, 0.50), 1.18, 0.82, 0.85));
  lump(head, 0, 0.10, 0.46, 0.13, 0.9, 1.0, 0.8);                  // nose bridge
  for (const s of [-1, 1])
    head.add(ell(sphere(0.042, MAT.socketDark, 0.075 * s, -0.06, 0.635), 1, 0.8, 0.5));

  // open mouth: dark cavity, lips, upper teeth + big fangs
  head.add(ell(sphere(0.26, MAT.mouthDark, 0, -0.36, 0.36), 1.22, 0.88, 0.75));
  const lip = torus(0.27, 0.055, skinS, 0, -0.34, 0.46);
  lip.scale.set(1.18, 0.82, 0.7); head.add(lip);
  for (let i = 0; i < 7; i++) { // upper tooth row
    const x = -0.18 + i * 0.06;
    tooth(head, x, -0.40 - Math.abs(i - 3) * 0.008, 0.52 - Math.abs(i - 3) * 0.012,
      0.026, 0.11 + (i % 2) * 0.03, true, (i - 3) * 0.05);
  }
  for (const s of [-1, 1]) { // upper fangs (two stacked cones = slight curve)
    tooth(head, 0.245 * s, -0.44, 0.48, 0.052, 0.30, true, 0.10 * s);
    tooth(head, 0.265 * s, -0.60, 0.47, 0.034, 0.18, true, 0.22 * s);
  }
  // jaw group (animated): jaw mass, chin, tongue, lower teeth + tusks
  const jaw = group(0, -0.30, 0.02); head.add(jaw); P.jaw = jaw;
  jaw.add(ell(sphere(0.34, skinS, 0, -0.20, 0.20), 1.12, 0.72, 0.95));
  lump(jaw, 0, -0.34, 0.34, 0.18, 1.1, 0.7, 0.9);                  // chin
  for (const s of [-1, 1]) lump(jaw, 0.34 * s, -0.10, 0.08, 0.17, 0.8, 1.0, 1);
  jaw.add(ell(sphere(0.19, MAT.tongue, 0, -0.13, 0.34), 0.95, 0.42, 1.25)); // tongue
  for (let i = 0; i < 6; i++) {
    const x = -0.15 + i * 0.06;
    tooth(jaw, x, -0.10, 0.50 - Math.abs(i - 2.5) * 0.014, 0.024, 0.10, false, (i - 2.5) * -0.05);
  }
  for (const s of [-1, 1]) { // lower tusks curving up past the lip
    tooth(jaw, 0.27 * s, -0.02, 0.42, 0.055, 0.34, false, -0.14 * s);
    tooth(jaw, 0.305 * s, 0.16, 0.42, 0.036, 0.20, false, -0.30 * s);
  }

  // cured-fat cheek patches + salt dusting on the brow
  for (const s2 of [-1, 1]) {
    const fc = ell(sphere(0.17, fatMat, 0.40 * s2, -0.24, 0.36), 0.75, 1.0, 0.55);
    fc.rotation.z = 0.3 * s2; head.add(fc);
  }
  for (let i = 0; i < 14; i++)
    head.add(sphere(0.014 + rnd() * 0.014, saltMat,
      (rnd() - 0.5) * 0.62, 0.34 + rnd() * 0.16, 0.40 + rnd() * 0.10, 7, 5));
  ropeRing(neck, 0, 0.16, 0.02, 0.46, 0.04); // hemp rope around the neck
  // officer cap, worn tilted: dented crown, band, glossy brim, brass badge
  const cap = group(0.07, 0.42, 0.0); cap.rotation.set(-0.10, 0.06, 0.17); head.add(cap); P.cap = cap;
  cap.add(lathe([[0.02, 0.18], [0.34, 0.165], [0.50, 0.09], [0.55, 0.0], [0.53, -0.09]], cloth, 0, 0, 0, 30));
  lump(cap, -0.18, 0.13, -0.10, 0.20, 1.1, 0.5, 1, clothD);       // dent / sag
  const band = cyl(0.54, 0.55, 0.13, MAT.leather, 0, -0.11, 0, 30); cap.add(band);
  const brim = ell(cyl(0.43, 0.47, 0.045, MAT.leather, 0, -0.16, 0.43, 26), 1.05, 1, 0.95);
  brim.rotation.x = 0.10; cap.add(brim);
  const badge = cyl(0.10, 0.10, 0.04, MAT.brass, 0, 0.06, 0.53, 18);
  badge.rotation.x = Math.PI / 2 - 0.15; cap.add(badge);
  cap.add(sphere(0.042, MAT.bloodStain, 0, 0.06, 0.565, 12, 9));   // dull red gem
  strip(cap, -0.48, -0.08, 0.18, 0.20, 0.07, cloth, 0.3);          // torn cap edge
  // a 腊肠 link dangling from the cap side like a trophy
  const capSausage = capsule(0.085, 0.30, sausageMat, 0.56, -0.34, 0.10);
  capSausage.rotation.z = 0.18; cap.add(capSausage);
  cap.add(sphere(0.04, hempMat, 0.53, -0.12, 0.10, 9, 7));

  // 去卡通复核: face/belly scars + bone spikes bursting from shoulders
  scarSlash(head, 0.3, 0.02, 0.47, 0.34, 0.5);
  scarSlash(torso, -0.55, 2.75, 0.82, 0.5, -0.7);
  scarSlash(torso, 0.62, 2.15, 0.78, 0.42, 0.9);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++)
    tooth(torso, (0.95 + i * 0.16) * s, 3.62 - i * 0.12, -0.28 + i * 0.1,
      0.07, 0.55 - i * 0.09, false, -0.75 * s, -0.4);
  // shadows on, except embedded detail / glow / cavity pieces

  // ---- phase 3 detail: muscle bellies, fat folds, veins, sewn apron ----
  for (const [sh, el, hip, s] of [[P.shoulderL, P.elbowL, P.hipL, -1], [P.shoulderR, P.elbowR, P.hipR, 1]]) {
    const bi = muscle(0.30, 0.42, skinS, 0.34 * s, -0.38, 0.16); bi.rotation.z = 0.30 * s; sh.add(bi);
    const fo = muscle(0.25, 0.38, skinS, 0.13 * s, -0.32, 0.12); fo.rotation.z = 0.14 * s; el.add(fo);
    const quad = muscle(0.32, 0.48, skinS, 0.16 * s, -0.42, 0.14); quad.rotation.z = 0.08 * s; hip.add(quad);
    const calf = muscle(0.23, 0.40, skinS, 0.16 * s, -1.06, -0.10); hip.add(calf);
    vein(sh, [[0.30 * s, -0.12, 0.38], [0.44 * s, -0.40, 0.40], [0.38 * s, -0.68, 0.32]], 0.022, MAT.bloodStain);
    vein(el, [[0.10 * s, -0.10, 0.30], [0.20 * s, -0.38, 0.32], [0.16 * s, -0.62, 0.26]], 0.018, MAT.bloodStain);
    fold(sh, 0.30 * s, -0.72, 0.30, 0.26, 0.045, skinS, { rz: 2.6, arc: 2.2 }); // armpit crease
    fold(hip, 0.14 * s, -0.86, 0.34, 0.24, 0.04, skinS, { rz: 2.9, arc: 2.0 });  // knee-back fold
  }
  for (const s of [-1, 1]) {
    fold(torso, 0.78 * s, 2.02, 0.86, 0.42, 0.07, skin, { rz: s > 0 ? 2.2 : 0.9, arc: 2.4 }); // belly side rolls
    fold(torso, 0.62 * s, 3.02, 0.82, 0.34, 0.055, skin, { rz: s > 0 ? 2.4 : 0.7, arc: 2.2 });
    vein(torso, [[0.55 * s, 3.30, 0.92], [0.72 * s, 2.95, 1.02], [0.60 * s, 2.62, 1.08]], 0.02, MAT.bloodStain);
    stitches(torso, 0.86 * s, 2.62, 0.62, 6, 0.13, hempMat, { rz: 1.25 * s, len: 0.1 }); // jacket seam
    fold(head, 0.30 * s, -0.30, 0.44, 0.17, 0.035, skinS, { rz: s > 0 ? 2.5 : 0.6, arc: 2.0 }); // jowl fold
    vein(head, [[0.44 * s, 0.30, 0.30], [0.48 * s, 0.05, 0.36], [0.42 * s, -0.18, 0.40]], 0.016, MAT.bloodStain);
  }
  fold(neck, 0, -0.22, 0.30, 0.40, 0.075, skinS, { rz: 2.75, arc: 2.8 }); // throat roll
  stitches(torso, 0.18, 1.58, 1.21, 5, 0.1, hempMat, { len: 0.08 });      // apron pocket stitching
  rivets(P.cap, MAT.brass, { x: 0, y: -0.11, z: 0.55, n: 7, r: 0.028, dx: 0.13 });
  remergeJoints(P);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  root.traverse(o => {
    if (o.isMesh && [MAT.crackDark, MAT.socketDark, MAT.mouthDark, eyeMat].includes(o.material))
      o.castShadow = false;
  });
  weak.castShadow = false;

  // Merge static meshes inside each joint. Child joints are flagged noMerge
  // first so a parent merge never bakes away a child's animation.
  weak.userData.noMerge = true; belly.userData.noMerge = true;
  const joints = [P.hipL, P.hipR, P.ankleL, P.ankleR, P.toeL, P.toeR, torso,
    P.shoulderL, P.shoulderR, P.elbowL,
    P.elbowR, P.handL, P.handR, saber, neck, head, jaw];
  for (const j of joints) j.userData.noMerge = true;
  for (const j of joints) mergeByMaterial(j);

  // ---------- animation ----------
  // base pose (idle stance)
  const BASE = {
    hipL: -0.05, hipR: 0.05,
    shL: { x: -0.14, z: -0.14 }, shR: { x: -0.20, z: 0.14 }, // 肩z: 左>0内收/右<0内收, 旧值使手行走时埋进肚侧(probe-bossarm -0.24), 改外展
    elL: -0.48, elR: -0.58, jaw: 0.22, saberZ: -2.15,
  };
  let lastT = null, walkPhase = 0, breathPhase = 0, swingPhase = 0;
  let attackAmt = 0, phase2Amt = 0, deadAmt = 0, wasAttacking = false;
  const ease = v => v * v * (3 - 2 * v);
  // saber chop curve: 0 rest -> 1 wound up -> -0.08 chopped through -> 0
  const chop = p => {
    const keys = [[0, 0], [0.34, 1], [0.50, -0.08], [0.72, 0.12], [1, 0]];
    for (let i = 1; i < keys.length; i++) {
      if (p <= keys[i][0]) {
        const [p0, v0] = keys[i - 1], [p1, v1] = keys[i];
        return v0 + (v1 - v0) * ease((p - p0) / (p1 - p0));
      }
    }
    return 0;
  };

  // state (all optional): { speed, attacking, phase2, dead, weakExposed }
  //   speed: move speed (game units/s, ~0 idle .. 3+ charging) -> walk cycle
  //   attacking: true = looping saber chop; 0..1 = chop progress
  //   phase2 / dead: boolean (smoothed internally); weakExposed: boolean
  // No state = original idle (breathing, arm sway, head look, weak pulse).
  function update(t, state = {}) {
    const tt = Number.isFinite(t) ? t : (lastT ?? 0); t = tt;
    const dt = lastT === null || tt < lastT ? 0.016 : clamp(tt - lastT, 0, 0.05);
    lastT = tt;
    const speed = Number.isFinite(state.speed) ? Math.min(12, Math.max(0, state.speed)) : 0; // 毒 speed 此前 NaN 永久毒化步态相位
    const attacking = state.attacking === true ||
      (typeof state.attacking === 'number' && state.attacking > 0);
    if (attacking && !wasAttacking) swingPhase = 0;
    wasAttacking = attacking;
    if (attacking && !(typeof state.attacking === 'number' && state.attacking <= 1))
      swingPhase = (swingPhase + dt / 0.85) % 1;
    const swingP = typeof state.attacking === 'number' && state.attacking <= 1
      ? clamp(state.attacking, 0, 1) : swingPhase;

    const lerpAmt = (cur, target, rate) => cur + (target - cur) * Math.min(1, dt * rate);
    attackAmt = lerpAmt(attackAmt, attacking ? 1 : 0, 9);
    phase2Amt = lerpAmt(phase2Amt, state.phase2 ? 1 : 0, 2.2);
    deadAmt = lerpAmt(deadAmt, state.dead ? 1 : 0, 1.7);
    const dead = ease(deadAmt), alive = 1 - dead;

    walkPhase += dt * speed * 0.92 * alive; // 步频匹配移速防滑步
    breathPhase += dt * (1.6 + phase2Amt * 1.0) * alive;
    const br = Math.sin(breathPhase);
    const walkAmp = clamp(speed / 2.6, 0, 1) * alive;
    const sw = Math.sin(walkPhase), sw2 = Math.sin(walkPhase + Math.PI);
    const chopV = chop(swingP) * attackAmt * alive;

    // breathing belly / torso bob & hunch (phase2 hunches lower, faster)
    P.belly.scale.set(0.98 + br * 0.013 * alive, 1 + br * 0.009 * alive, 0.90 + br * 0.015 * alive);
    torso.position.y = br * 0.03 * alive + Math.abs(Math.cos(walkPhase)) * 0.13 * walkAmp;
    torso.rotation.x = 0.05 + phase2Amt * 0.10 - chopV * 0.10 + Math.max(-chopV, 0) * 0.30;
    torso.rotation.z = sw * 0.085 * walkAmp + br * 0.008 * alive;
    body.position.y = -0.08 * dead;
    body.rotation.x = -1.32 * dead; // falls backward, belly up

    // legs: walk swing (idle = planted stance)
    P.hipL.rotation.set(sw * 0.52 * walkAmp, 0, BASE.hipL - dead * 0.22);
    P.hipR.rotation.set(sw2 * 0.52 * walkAmp, 0, BASE.hipR + dead * 0.26);
    // ankles roll heel-strike -> flat -> toe-off; toes flex as the heel
    // lifts. sw>0 = that leg trailing (toe-off, heel up), sw<0 = reaching
    // forward (heel strike, toes up). Idle/dead = flat planted foot.
    for (const [ankle, toe, sww, sgn] of [[P.ankleL, P.toeL, sw, -1], [P.ankleR, P.toeR, sw2, 1]]) {
      const pitch = (0.34 * sww - 0.04) * walkAmp + dead * 0.30;
      ankle.rotation.set(pitch, 0, sgn * 0.05 * walkAmp * Math.cos(walkPhase + (sgn > 0 ? Math.PI : 0)));
      toe.rotation.x = -0.42 * Math.max(sww, 0) * walkAmp + dead * 0.2;
    }
    // lift the body a touch at toe-off so the pitching toe never digs in
    body.position.y += 0.045 * Math.max(Math.abs(sw), Math.abs(sw2)) * walkAmp;

    // arms: idle sway + walk counter-swing; right arm chops, left claws up
    P.shoulderL.rotation.set(
      BASE.shL.x + Math.sin(breathPhase + 0.6) * 0.07 * alive + sw2 * 0.48 * walkAmp
        - 0.75 * attackAmt * alive,
      0, BASE.shL.z - phase2Amt * 0.08 - dead * 0.5);
    P.shoulderR.rotation.set(
      BASE.shR.x + Math.sin(breathPhase) * 0.06 * alive + sw * 0.40 * walkAmp * (1 - attackAmt)
        - 1.85 * chopV,
      0, BASE.shR.z + phase2Amt * 0.08 + dead * 0.55 - Math.max(chopV, 0) * 0.25);
    P.elbowL.rotation.x = BASE.elL - 0.45 * attackAmt * alive + sw2 * 0.12 * walkAmp;
    P.elbowR.rotation.x = BASE.elR - 0.95 * Math.max(chopV, 0) + 0.35 * Math.max(-chopV, 0);
    saber.rotation.z = BASE.saberZ + 0.55 * chopV;
    saber.rotation.x = 0.15 - 0.25 * Math.max(chopV, 0);

    // head: idle look-around; thrusts forward when attacking / phase2
    const lookAmp = alive * (1 - attackAmt) * (1 - walkAmp * 0.6);
    P.head.rotation.y = Math.sin(t * 0.45) * 0.16 * lookAmp;
    P.head.rotation.x = 0.06 + Math.sin(t * 0.8) * 0.04 * lookAmp
      + phase2Amt * 0.14 + attackAmt * 0.16 * alive - dead * 0.30;
    P.neck.rotation.x = 0.05 + phase2Amt * 0.08 + sw * 0.03 * walkAmp;
    // jaw: slack breathing, gapes on attack / phase2 / death
    P.jaw.rotation.x = BASE.jaw + Math.max(br, 0) * 0.05 * alive
      + (attackAmt * 0.38 + phase2Amt * 0.16) * alive + dead * 0.45;

    // eyes: red glow, much hotter in phase2, dies out on death
    eyeMat.emissiveIntensity = alive *
      (2.1 + phase2Amt * 2.7 + attackAmt * 0.9 + Math.sin(t * 6.5) * 0.55 * phase2Amt)
      + dead * 0.12;

    // weak core pulse; dim when explicitly not exposed, flares when exposed
    const exposed = state.weakExposed;
    const pulse = Math.sin(t * (4.2 + phase2Amt * 2.4));
    if (exposed === false) {
      weak.material.emissiveIntensity = 0.55 + pulse * 0.15;
      weak.scale.setScalar(0.92);
    } else {
      const boost = exposed === true ? 1.35 : 1;
      weak.material.emissiveIntensity = (2.1 + pulse * 0.9) * boost * alive + dead * 0.2;
      weak.scale.setScalar((1 + pulse * 0.10) * (exposed === true ? 1.18 : 1));
    }
  }
  bakeVertexAO(root, { strength: 0.34, dirt: 0.5, seed: 9 }); // phase 3 AO/grime (before grimify clones)
  grimify(root, { dark: 0.66, desat: 0.4, noise: 1.15, seed: 11 });
  update(0);

  return {
    group: root,
    parts: P,
    update,
    height: 5.82,
    // posed idle position (torso hunch applied); exact live pos = parts.weakCore
    weakLocal: new THREE.Vector3(0, 2.95, 1.19),
    hitSpheres: [
      { c: new THREE.Vector3(0, 4.96, 0.27), r: 0.62, part: 'head' },
      { c: new THREE.Vector3(0, 3.97, 0.24), r: 0.82, part: 'body' },  // chest
      { c: new THREE.Vector3(0, 2.93, 0.18), r: 1.18, part: 'body' },  // belly
      { c: new THREE.Vector3(-1.42, 3.65, 0.18), r: 0.52, part: 'body' }, // arm L
      { c: new THREE.Vector3(1.42, 3.65, 0.18), r: 0.52, part: 'body' },  // arm R
      { c: new THREE.Vector3(-0.56, 1.02, 0), r: 0.54, part: 'leg' },
      { c: new THREE.Vector3(0.56, 1.02, 0), r: 0.54, part: 'leg' },
    ],
  };
}
