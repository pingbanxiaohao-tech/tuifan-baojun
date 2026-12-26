// 白纸革命者 (White-Paper Revolutionary) — protagonist full-body model.
// Used for third-person view and, later, the co-op teammate view.
// Faces -Z (camera forward), feet at y=0, height ~1.80. White shirt,
// olive jacket, red scarf, white armband, backpack with a roll of blank
// white paper — the character's signature. Arms hold the current weapon
// two-handed (same grip points as the first-person hands); update()
// drives run / jump / roll-tuck / reload / raise-paper poses.
// Also exports buildFirstPersonBody(): torso+legs seen looking down.
import * as THREE from 'three';
import { MAT } from '../materials.js?v=20261226-1509';
import { sphere, capsule, cyl, torus, rbox, ell, group, mergeByMaterial, muscle, fold, vein, stitches, rivets, tufts, bakeVertexAO, remergeJoints } from './helpers.js?v=20261226-1509';
import { buildWeapon } from './weapons.js?v=20261226-1509';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
function seg(parent, a, b, r, mat, rEnd = null) {
  const dir = V(0, 0, 0).subVectors(b, a);
  const m = capsule(r, Math.max(dir.length() - r * 0.5, 0.004), mat, 0, 0, 0);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
  if (rEnd !== null) m.scale.set(rEnd / r, 1, rEnd / r);
  parent.add(m); return m;
}
const joint = (parent, p, r, mat, sx = 1, sy = 1, sz = 1) =>
  parent.add(ell(sphere(r, mat, p.x, p.y, p.z, 18, 14), sx, sy, sz));

// boot with toe box, sole, heel, laces; toe points -Z, sole bottom at y=0
// relative to the ankle group origin (ankle height 0.11).
function boot(ankle) {
  const instep = ell(sphere(0.075, MAT.bootLeather, 0, -0.045, -0.055), 0.92, 0.62, 1.7);
  instep.rotation.x = -0.22; ankle.add(instep);
  ankle.add(ell(sphere(0.068, MAT.bootLeather, 0, -0.062, -0.175), 0.98, 0.58, 1.25)); // toe box
  ankle.add(ell(sphere(0.062, MAT.bootLeather, 0, -0.035, 0.045), 0.95, 0.9, 0.85));   // heel cup
  const shaft = cyl(0.068, 0.062, 0.13, MAT.bootLeather, 0, 0.035, 0.01, 18);
  shaft.scale.set(0.92, 1, 1.05); ankle.add(shaft);
  ankle.add(rbox(0.125, 0.030, 0.30, 0.012, MAT.bootSole, 0, -0.095, -0.055));         // sole
  ankle.add(rbox(0.115, 0.045, 0.085, 0.014, MAT.bootSole, 0, -0.088, 0.045));         // heel
  for (let i = 0; i < 3; i++) {                                                        // laces
    const lace = capsule(0.007, 0.075, MAT.hemp, 0, -0.005 - i * 0.020, -0.045 - i * 0.038);
    lace.rotation.set(-0.45, 0, Math.PI / 2 + (i % 2 ? 0.35 : -0.35)); ankle.add(lace);
  }
}

// one leg: hip -> knee -> ankle(boot). Returns joints for animation.
function leg(s, pantsMat = MAT.pants) {
  const hip = group(0.105 * s, 0.94, 0);
  seg(hip, V(0, 0.02, 0), V(0.01 * s, -0.42, -0.01), 0.082, pantsMat, 0.068);   // thigh
  joint(hip, V(0.01 * s, -0.44, -0.015), 0.066, pantsMat, 0.95, 0.9, 1);       // knee
  hip.add(ell(sphere(0.055, MAT.glovePad, 0.01 * s, -0.44, -0.075), 0.95, 1.05, 0.55)); // knee pad
  hip.add(rbox(0.09, 0.11, 0.03, 0.012, pantsMat, 0.085 * s, -0.20, -0.055));   // thigh pocket
  const knee = group(0.01 * s, -0.44, -0.01); hip.add(knee);
  seg(knee, V(0, 0, 0), V(0, -0.36, 0.015), 0.058, pantsMat, 0.045);           // shin
  joint(knee, V(0, -0.10, 0.045), 0.055, pantsMat, 0.9, 1.25, 0.9);            // calf
  const cuff = torus(0.052, 0.016, MAT.sleeve, 0, -0.335, 0.013);
  cuff.rotation.x = Math.PI / 2; knee.add(cuff);                                // trouser cuff
  const ankle = group(0, -0.39, 0.015); knee.add(ankle); boot(ankle);
  return { hip, knee, ankle };
}

// gloved hand gripping at point p, fingers curled around an axis along Z
// (fore-end) or stacked on a grip; simple segmented fingers, third-person
// scale. wrapR = radius of what is being gripped.
function gripHand(parent, p, wrapR, aroundZ = true) {
  const g = group(p.x, p.y, p.z); parent.add(g);
  joint(g, V(0, -wrapR - 0.012, 0.01), 0.042, MAT.glove, 0.95, 0.8, 1.25);     // palm
  for (let i = 0; i < 4; i++) {
    const off = -0.036 + i * 0.024, pts = [];
    for (let k = 0; k <= 3; k++) {
      const a = THREE.MathUtils.degToRad(215 + k * 58);
      const c = Math.cos(a) * (wrapR + 0.014), s2 = Math.sin(a) * (wrapR + 0.014);
      pts.push(aroundZ ? V(c, s2, off) : V(off, c, s2));
    }
    for (let k = 0; k < 3; k++) seg(g, pts[k], pts[k + 1], 0.0125 - k * 0.0015, MAT.glove);
    joint(g, pts[3], 0.009, MAT.glovePad);
  }
  seg(g, V(-wrapR - 0.02, -0.01, 0.045), V(-0.01, wrapR + 0.016, 0.01), 0.0135, MAT.glove); // thumb
  return g;
}

export function buildPlayer() {
  const root = group(0, 0, 0);
  const body = group(0, 0, 0); root.add(body);
  const P = { root, body };

  // legs
  const legL = leg(-1), legR = leg(1);
  body.add(legL.hip, legR.hip);
  Object.assign(P, { hipL: legL.hip, kneeL: legL.knee, ankleL: legL.ankle,
                     hipR: legR.hip, kneeR: legR.knee, ankleR: legR.ankle });

  // pelvis + belt + pouches
  const torso = group(0, 0, 0); body.add(torso); P.torso = torso;
  torso.add(ell(sphere(0.165, MAT.pants, 0, 0.99, 0), 1.12, 0.78, 0.88));
  const belt = torus(0.168, 0.030, MAT.leather, 0, 1.06, 0);
  belt.rotation.x = Math.PI / 2; belt.scale.set(1.08, 0.88, 1); torso.add(belt);
  torso.add(rbox(0.07, 0.05, 0.02, 0.008, MAT.brass, 0, 1.06, -0.155));
  for (const s of [-1, 1])
    torso.add(rbox(0.085, 0.11, 0.055, 0.018, MAT.sleeve, 0.17 * s, 1.0, 0.05));

  // chest: white shirt under an open olive jacket
  const chest = ell(sphere(0.21, MAT.shirtWhite, 0, 1.27, 0), 1.02, 1.18, 0.80);
  torso.add(chest);
  for (const s of [-1, 1]) {
    const panel = ell(sphere(0.20, MAT.sleeve, 0.135 * s, 1.26, 0.045), 0.72, 1.22, 0.82);
    panel.rotation.z = -0.10 * s; torso.add(panel);
    const lapel = ell(sphere(0.11, MAT.sleeve, 0.105 * s, 1.42, -0.115), 0.55, 1.05, 0.42);
    lapel.rotation.set(-0.2, -0.3 * s, 0.35 * s); torso.add(lapel);
    torso.add(sphere(0.016, MAT.brass, 0.155 * s, 1.18, -0.135, 10, 8));
  }
  torso.add(ell(sphere(0.20, MAT.sleeve, 0, 1.28, 0.115), 1.05, 1.18, 0.55));   // jacket back
  for (let i = 0; i < 4; i++) torso.add(sphere(0.011, MAT.glove, 0, 1.40 - i * 0.085, -0.168, 8, 6)); // shirt buttons
  for (const s of [-1, 1]) {
    torso.add(rbox(0.085, 0.09, 0.025, 0.01, MAT.sleeve, 0.145 * s, 1.16, -0.145)); // jacket pocket
    const zip = capsule(0.006, 0.30, MAT.darkMetal, 0.085 * s, 1.28, -0.155);
    zip.rotation.z = 0.10 * s; torso.add(zip);                                      // zipper
  }
  // red scarf: neck wrap + tail down the chest
  const scarf = torus(0.095, 0.038, MAT.scarfRed, 0, 1.505, -0.01);
  scarf.rotation.x = Math.PI / 2 - 0.18; torso.add(scarf);
  const tail = ell(capsule(0.045, 0.20, MAT.scarfRed, 0.055, 1.33, -0.155), 1, 1, 0.42);
  tail.rotation.z = 0.10; torso.add(tail); P.scarfTail = tail;
  for (let i = 0; i < 4; i++) { const fr = capsule(0.005, 0.05, MAT.scarfRed, 0.03 + i * 0.018, 1.17, -0.155);
    fr.rotation.z = 0.15 - i * 0.08; torso.add(fr); } // scarf fringe
  joint(torso, V(0.02, 1.47, -0.13), 0.042, MAT.scarfRed, 1.1, 0.85, 0.8);      // knot

  // backpack + blank white-paper roll (signature) + paper sheets
  const pack = rbox(0.30, 0.42, 0.17, 0.055, MAT.sleeve, 0, 1.27, 0.225); torso.add(pack); P.pack = pack;
  const bedroll = cyl(0.055, 0.055, 0.34, MAT.glovePad, 0, 1.53, 0.24, 14);
  bedroll.rotation.z = Math.PI / 2; torso.add(bedroll);
  for (const s of [-1, 1]) torso.add(rbox(0.045, 0.035, 0.02, 0.006, MAT.brass, 0.13 * s, 1.30, -0.145)); // strap buckles
  torso.add(rbox(0.24, 0.16, 0.045, 0.02, MAT.glovePad, 0, 1.40, 0.325));       // flap
  torso.add(rbox(0.20, 0.18, 0.05, 0.02, MAT.glovePad, 0, 1.14, 0.32));         // pocket
  for (const s of [-1, 1]) {                                                    // shoulder straps
    const strap = torus(0.16, 0.024, MAT.glovePad, 0.13 * s, 1.38, 0.02);
    strap.rotation.y = Math.PI / 2; strap.scale.set(1, 1.25, 1); torso.add(strap);
  }
  const roll = cyl(0.042, 0.042, 0.58, MAT.paperWhite, 0.10, 1.38, 0.36, 18);
  roll.rotation.z = 0.5; roll.rotation.x = 0.12; torso.add(roll);
  const rollBand = torus(0.044, 0.012, MAT.scarfRed, 0.10, 1.38, 0.36);
  rollBand.rotation.set(0.12, 0, 0.5 + Math.PI / 2); torso.add(rollBand);
  const sheet = rbox(0.20, 0.28, 0.006, 0.003, MAT.paperWhite, -0.09, 1.52, 0.30);
  sheet.rotation.set(-0.25, 0.15, 0.18); torso.add(sheet);

  // head: face, hair, ears — young revolutionary, determined look
  const neck = group(0, 1.50, 0); torso.add(neck); P.neck = neck;
  neck.add(capsule(0.048, 0.07, MAT.skin, 0, 0.03, 0));
  const head = group(0, 0.155, -0.005); neck.add(head); P.head = head;
  head.add(ell(sphere(0.105, MAT.skin, 0, 0, 0), 0.92, 1.08, 0.98));            // skull/face
  head.add(ell(sphere(0.075, MAT.skin, 0, -0.075, -0.028), 0.88, 0.78, 0.9));   // jaw/chin
  for (const s of [-1, 1]) {
    joint(head, V(0.062 * s, -0.028, -0.072), 0.034, MAT.skin, 0.9, 0.85, 0.8); // cheek
    head.add(ell(sphere(0.032, MAT.skin, 0.098 * s, -0.01, 0.005), 0.38, 0.75, 0.55)); // ear
    head.add(ell(sphere(0.016, MAT.eyeWhite, 0.037 * s, 0.012, -0.092), 1, 0.82, 0.55)); // eye white
    head.add(sphere(0.0085, MAT.eyeDark, 0.037 * s, 0.012, -0.104, 10, 8));    // iris
    const brow = capsule(0.0075, 0.032, MAT.hair, 0.038 * s, 0.040, -0.098);
    brow.rotation.z = Math.PI / 2 + 0.28 * s; head.add(brow);                   // determined brow
  }
  const nose = ell(sphere(0.020, MAT.skin, 0, -0.022, -0.105), 0.8, 1.15, 0.9);
  head.add(nose);
  const mouth = capsule(0.006, 0.030, MAT.bloodStain, 0, -0.072, -0.092);
  mouth.rotation.z = Math.PI / 2; head.add(mouth);
  // swept black hair: cap + fringe + sideburns
  const hairCap = ell(sphere(0.112, MAT.hair, 0, 0.038, 0.018), 0.96, 0.92, 1.0);
  head.add(hairCap);
  const fringe = ell(sphere(0.095, MAT.hair, 0.012, 0.082, -0.055), 1.02, 0.52, 0.72);
  fringe.rotation.x = -0.35; head.add(fringe);
  for (const s of [-1, 1])
    head.add(ell(sphere(0.045, MAT.hair, 0.092 * s, 0.015, -0.03), 0.4, 1.15, 0.7));
  for (let i = 0; i < 5; i++) { const strand = capsule(0.009, 0.075, MAT.hair,
      -0.05 + i * 0.026, 0.105 - (i % 2) * 0.012, -0.055);
    strand.rotation.set(-0.55, 0, 0.5 - i * 0.22); head.add(strand); } // hair strands

  // arms: shoulder -> elbow -> hand, posed two-handed on the weapon.
  // Gun sits at (0.10,1.38,-0.30) scaled 0.58; grip points derived from
  // the first-person weapon layout so both views agree.
  const gunPos = V(0.10, 1.375, -0.30), gunScale = 0.58;
  const guns = [];
  for (let i = 0; i < 5; i++) {
    const w = buildWeapon(i);
    if (w.userData.hands) { w.userData.hands.sup.visible = false; w.userData.hands.fire.visible = false; }
    w.scale.setScalar(gunScale); w.position.copy(gunPos); w.rotation.y = 0.04;
    w.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    torso.add(w); guns.push(w);
  }
  P.guns = guns;
  const arm = (s, elbowP, handP, wrapR, aroundZ) => {
    const sh = group(0.235 * s, 1.445, -0.01); torso.add(sh);
    joint(sh, V(0.02 * s, 0.01, 0), 0.078, MAT.sleeve, 1, 0.95, 1);             // shoulder pad
    const elLocal = elbowP.clone().sub(sh.position);
    seg(sh, V(0, 0, 0), elLocal, 0.058, MAT.sleeve, 0.048);                     // upper arm
    if (s < 0) {                                                                // white armband (left)
      const band = torus(0.062, 0.020, MAT.paperWhite, 0, 0, 0);
      band.position.copy(elLocal).multiplyScalar(0.38);
      band.quaternion.setFromUnitVectors(V(0, 0, 1), elLocal.clone().normalize());
      sh.add(band);
    }
    const el = group(elLocal.x, elLocal.y, elLocal.z); sh.add(el);
    el.add(ell(sphere(0.048, MAT.glovePad, 0, 0, 0.035), 0.95, 1, 0.6)); // elbow pad
    const handLocal = handP.clone().sub(elbowP);
    seg(el, V(0, 0, 0), handLocal.clone().multiplyScalar(0.55), 0.046, MAT.sleeve, 0.040);
    seg(el, handLocal.clone().multiplyScalar(0.5), handLocal, 0.040, MAT.glove, 0.034); // gauntlet
    gripHand(el, handLocal, wrapR, aroundZ);
    return { sh, el };
  };
  // right hand on pistol grip, left hand under fore-end
  const armR = arm(1, V(0.36, 1.13, -0.04), V(0.115, 1.285, -0.205), 0.030, false);
  const armL = arm(-1, V(-0.28, 1.15, -0.30), V(0.065, 1.335, -0.545), 0.034, true);
  P.shoulderR = armR.sh; P.elbowR = armR.el; P.shoulderL = armL.sh; P.elbowL = armL.el;

  // blank white paper held up with both hands (raise-paper pose)
  const paper = group(0, 1.52, -0.60); torso.add(paper); P.paper = paper;
  paper.add(rbox(0.58, 0.76, 0.008, 0.004, MAT.paperWhite, 0, 0.10, 0));
  for (const s of [-1, 1]) gripHand(paper, V(0.27 * s, -0.24, 0.015), 0.012, false);
  paper.visible = false;


  // ---- phase 3 detail: face, clothing folds/stitching, muscle under cloth ----
  for (const sd of [-1, 1]) {
    head.add(ell(sphere(0.017, MAT.skin, 0.037 * sd, 0.026, -0.098), 1.05, 0.45, 0.5)); // eyelid
    head.add(ell(sphere(0.011, MAT.skin, 0.016 * sd, -0.034, -0.108), 0.8, 0.7, 0.7));  // nose wing
    head.add(sphere(0.0045, MAT.socketDark, 0.009 * sd, -0.038, -0.112, 8, 6));        // nostril
    head.add(ell(sphere(0.016, MAT.skin, 0.100 * sd, -0.008, -0.002), 0.30, 0.55, 0.42)); // inner ear
    fold(head, 0.052 * sd, -0.052, -0.088, 0.026, 0.006, MAT.skin, { rz: sd > 0 ? 2.5 : 0.65, arc: 2.0 }); // smile fold
    const thighM = muscle(0.072, 0.34, MAT.pants, 0.01 * sd, -0.22, -0.035);
    (sd < 0 ? legL.hip : legR.hip).add(thighM);
    const calfM = muscle(0.050, 0.28, MAT.pants, 0, -0.16, 0.035);
    (sd < 0 ? legL.knee : legR.knee).add(calfM);
    stitches(torso, 0.145 * sd, 1.16, -0.160, 4, 0.022, MAT.glovePad, { len: 0.016, r: 0.004 }); // pocket stitching
    fold(torso, 0.17 * sd, 1.38, -0.10, 0.075, 0.014, MAT.sleeve, { rz: sd > 0 ? 2.6 : 0.55, arc: 2.1 }); // armpit fold
    rivets(torso, MAT.brass, { x: 0.13 * sd, y: 1.30, z: -0.158, n: 3, r: 0.008, dy: 0.03, dx: 0 });
  }
  head.add(ell(sphere(0.016, MAT.bloodStain, 0, -0.066, -0.096), 1.5, 0.42, 0.5)); // lower lip
  fold(head, 0, 0.052, -0.096, 0.045, 0.006, MAT.skin, { rz: 2.85, arc: 2.4 });     // forehead crease
  tufts(head, MAT.hair, { x: 0, y: 0.10, z: 0.02, n: 7, spread: 0.06, len: 0.075, r: 0.012, rnd: Math.random, tilt: 0.9 });
  fold(torso, 0, 1.13, -0.155, 0.13, 0.016, MAT.shirtWhite, { rz: 2.8, arc: 2.5 }); // shirt waist fold
  stitches(torso, 0, 1.42, 0.352, 6, 0.036, MAT.glovePad, { len: 0.02, r: 0.004 }); // backpack flap stitching
  stitches(torso, 0, 1.06, -0.168, 7, 0.04, MAT.glovePad, { len: 0.018, r: 0.004 }); // belt stitching
  fold(torso, 0.055, 1.42, -0.165, 0.045, 0.012, MAT.scarfRed, { rz: 2.7, arc: 2.4 }); // scarf fold
  remergeJoints(P);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // merge static torso/head parts; joints + guns + paper stay animatable
  const joints = [legL.hip, legR.hip, legL.knee, legR.knee, legL.ankle, legR.ankle,
    armL.sh, armR.sh, armL.el, armR.el, neck, head, paper, ...guns];
  for (const j of joints) j.userData.noMerge = true;
  mergeByMaterial(torso);
  for (const j of [legL.hip, legR.hip, legL.knee, legR.knee, armL.sh, armR.sh, neck, head])
    mergeByMaterial(j);
  paper.traverse(o => { o.userData.noAO = true; }); // blank paper stays pure white
  bakeVertexAO(root, { strength: 0.30, dirt: 0.42, seed: 7 }); // phase 3 AO/grime

  // ---------- animation: gait + gun-holding, frame-rate independent ----------
  // 步态相位按实际移动距离推进(步频=移速/步长,不滑步);所有姿态量用
  // 指数平滑 alpha=1-exp(-dt*k) 混合,动作切换交叉淡入不跳变。
  let lastT = null, walkPhase = 0, paperAmt = 0, reloadAmt = 0, deadAmt = 0, hurtAmt = 0;
  let ampSm = 0, airSm = 0, rollSm = 0, sprintSm = 0, adsSm = 0, landAmt = 0, wasAir = false;
  let dirFSm = 1, dirSSm = 0, recoilSm = 0, switchSm = 0, downSm = 0;
  const clamp = THREE.MathUtils.clamp;
  // 毒状态钳制: NaN 经 clamp 仍是 NaN, 会永久毒化平滑量/步态/持枪
  // (队友 pos 字段曾可带 NaN/极大值)。非有限一律回退默认值, 平滑量
  // 若已被毒化则直接吸附目标自愈。
  const fin = (v, d) => Number.isFinite(v) ? v : d;
  const sm = (cur, tgt, k, dt) => Number.isFinite(cur)
    ? cur + (tgt - cur) * (1 - Math.exp(-dt * k)) : tgt;
  // state: { speed, dirF, dirS, sprint, ads, reloading, roll, airborne, vy,
  //          hurt, dead, down, weapon, recoil, switching }
  function update(t, state = {}) {
    const tt = fin(t, lastT ?? 0);
    const dt = lastT === null || tt < lastT ? 0.016 : clamp(tt - lastT, 0, 0.05);
    lastT = tt; t = tt;
    const speed = clamp(fin(state.speed, 0), 0, 12);
    const dirF = clamp(fin(state.dirF, 1), -1, 1), dirS = clamp(fin(state.dirS, 0), -1, 1);
    dirFSm = sm(dirFSm, dirF, 8, dt); dirSSm = sm(dirSSm, dirS, 8, dt);
    const sprintTgt = state.sprint && speed > 5.8 ? 1 : 0;
    sprintSm = sm(sprintSm, sprintTgt, 6, dt);
    adsSm = sm(adsSm, state.ads ? 1 : 0, 10, dt);
    airSm = sm(airSm, state.airborne ? 1 : 0, 12, dt);
    rollSm = sm(rollSm, state.roll ? 1 : 0, 14, dt);
    downSm = sm(downSm, state.down ? 1 : 0, 5, dt);
    switchSm = sm(switchSm, state.switching ? 1 : 0, 10, dt);
    recoilSm = sm(recoilSm, clamp(fin(state.recoil, 0), 0, 1), 18, dt);
    if (wasAir && !state.airborne) landAmt = 1;          // 落地缓冲下蹲
    wasAir = !!state.airborne;
    landAmt *= Math.exp(-dt * 7);
    // 步频与移速严格匹配: 每步步长随速度增长,相位按距离推进
    const stride = clamp(0.7 + speed * 0.23, 0.85, 2.45);
    const cadence = speed / stride;                       // 步/秒
    if (!Number.isFinite(walkPhase)) walkPhase = 0;
    walkPhase += dt * cadence * Math.PI * (dirFSm < -0.25 ? -1 : 1);
    const ampTgt = clamp(speed / 5.5, 0, 1.3) * (1 - airSm) * (1 - rollSm) * (1 - downSm);
    ampSm = sm(ampSm, ampTgt, 7, dt);                    // 起步/停步平滑过渡
    const walkAmp = ampSm;
    const sw = Math.sin(walkPhase), sw2 = Math.sin(walkPhase + Math.PI);
    paperAmt = sm(paperAmt, state.paper ? 1 : 0, 7, dt);
    deadAmt = sm(deadAmt, state.dead ? 1 : 0, 3.2, dt);
    hurtAmt = sm(hurtAmt, clamp(fin(state.hurt, 0), 0, 1), 14, dt);
    const rl = typeof state.reloading === 'number'
      ? Math.sin(clamp(fin(state.reloading, 0), 0, 1) * Math.PI)
      : (state.reloading ? 0.7 : 0);
    reloadAmt = sm(reloadAmt, rl, 10, dt);
    const pa = paperAmt * paperAmt * (3 - 2 * paperAmt);
    const breathe = Math.sin(t * 1.9) * 0.008 * (1 - Math.min(walkAmp, 1));
    const crouch = landAmt * 0.16 + rollSm * 0.30 + downSm * 0.42;
    // legs: hip swing / knee bend in swing-through / ankle heel-toe roll;
    // strafe adds hip abduction; backward gait reverses phase (above).
    const legPose = (hip, knee, ankle, sww, ph, side) => {
      const swingBend = Math.pow(Math.max(Math.cos(ph), 0), 1.5);
      hip.rotation.x = sww * 0.72 * walkAmp * Math.max(dirFSm, -0.6)
        - airSm * (side < 0 ? 0.78 : 0.30) - rollSm * 1.05 - crouch * 0.7
        + deadAmt * 0.12 + downSm * (side < 0 ? -0.5 : 0.25);
      hip.rotation.z = side * (0.03 + Math.abs(dirSSm) * 0.16 * walkAmp)
        + dirSSm * 0.10 * walkAmp;
      knee.rotation.x = -((swingBend * 1.08 + Math.max(-sww, 0) * 0.28 + 0.06) * walkAmp
        + airSm * 1.02 + rollSm * 1.45 + crouch * 1.15) * (1 - deadAmt * 0.7);
      ankle.rotation.x = (0.40 * Math.cos(ph) - 0.12) * walkAmp
        - airSm * 0.42 - rollSm * 0.5 + crouch * 0.55;
    };
    legPose(P.hipL, P.kneeL, P.ankleL, sw, walkPhase, -1);
    legPose(P.hipR, P.kneeR, P.ankleR, sw2, walkPhase + Math.PI, 1);
    // body: double-frequency bob, lateral sway, sprint lean, hurt stagger,
    // landing crouch, downed sit, death fall
    body.position.y = Math.abs(Math.cos(walkPhase)) * 0.06 * walkAmp + breathe
      - rollSm * 0.38 - deadAmt * 0.55 - crouch * 0.55;
    body.position.x = sw * 0.022 * walkAmp;
    body.rotation.x = -deadAmt * 1.42 - downSm * 0.35;
    body.rotation.z = deadAmt * 0.18 + hurtAmt * 0.10 + sw * 0.035 * walkAmp;
    torso.rotation.x = -0.08 * walkAmp - sprintSm * 0.20 - adsSm * 0.07
      + pa * 0.08 + hurtAmt * 0.22 - airSm * 0.10 + crouch * 0.35
      + recoilSm * 0.05 + switchSm * 0.06;
    torso.rotation.z = sw * 0.055 * walkAmp + hurtAmt * 0.16 - dirSSm * 0.06 * walkAmp;
    torso.rotation.y = sw * 0.085 * walkAmp * (1 - pa) + hurtAmt * 0.28
      + dirSSm * 0.18 * walkAmp;
    head.rotation.x = 0.04 + pa * 0.22 + sprintSm * 0.10 + hurtAmt * 0.30
      + Math.sin(walkPhase * 2) * 0.02 * walkAmp - recoilSm * 0.04;
    head.rotation.y = -sw * 0.05 * walkAmp;
    if (P.scarfTail) P.scarfTail.rotation.x = -0.15 - speed * 0.055
      + Math.sin(t * 7 + walkPhase) * 0.08 * walkAmp;
    if (P.pack) P.pack.position.y = 1.27 + Math.abs(Math.cos(walkPhase - 0.6)) * 0.02 * walkAmp;
    // arms hold gun two-handed: counter-sway, sprint pump, ADS square-up,
    // reload support-hand dip, switch lower, recoil shoulder kick, hurt/death drop
    const armSwing = sw * 0.15 * walkAmp * (1 - adsSm * 0.75);
    P.shoulderR.rotation.set(pa * 0.82 - armSwing - sprintSm * 0.18 + hurtAmt * 0.35
      + deadAmt * 0.9 + switchSm * 0.45 + downSm * 0.3 - recoilSm * 0.10,
      0, pa * 0.30 + deadAmt * 0.5);
    P.shoulderL.rotation.set(pa * 0.82 + armSwing - sprintSm * 0.18 - reloadAmt * 0.30
      + hurtAmt * 0.25 + deadAmt * 0.9 + switchSm * 0.45 + downSm * 0.3 - recoilSm * 0.07,
      0, -pa * 0.30 + reloadAmt * 0.2 - deadAmt * 0.5);
    P.elbowR.rotation.x = -pa * 0.25 - sprintSm * 0.25 + deadAmt * 0.4 + recoilSm * 0.12;
    P.elbowL.rotation.x = -pa * 0.25 + reloadAmt * 0.55 - sprintSm * 0.2 + deadAmt * 0.4;
    paper.visible = pa > 0.04;
    paper.position.y = 1.52 + pa * 0.10;
    paper.rotation.x = 0.12 * pa;
    const wi = clamp(Math.round(fin(state.weapon, 0)), 0, 4);
    guns.forEach((g, i) => g.visible = i === wi && pa < 0.5);
    for (const g of guns) {
      g.position.copy(gunPos);
      g.position.x += -0.055 * adsSm + Math.sin(walkPhase) * 0.012 * walkAmp;
      g.position.y += 0.045 * adsSm - reloadAmt * 0.05 - deadAmt * 0.25
        - switchSm * 0.16 + Math.abs(Math.cos(walkPhase)) * 0.018 * walkAmp + breathe
        - crouch * 0.05;
      g.position.z += recoilSm * 0.035;
      g.rotation.x = reloadAmt * 0.35 - sprintSm * 0.22 + hurtAmt * 0.3
        + switchSm * 0.5 + recoilSm * 0.10;
      g.rotation.z = sw * 0.03 * walkAmp - dirSSm * 0.05 * walkAmp;
    }
    P.gait = { phase: walkPhase, cadence, stride, amp: walkAmp };
  }
  update(0);
  return { group: root, parts: P, update, height: 1.80 };
}

// First-person body: waist, belt pouches, legs and boots seen when
// looking down. Scene-attached at the player position (yaw only), so it
// stays planted while the camera pitches. Torso is cut at the waist so
// it never blocks the view or the weapon.
export function buildFirstPersonBody() {
  const root = group(0, 0, 0);
  // Bob/sway must offset an inner group: writing root.position here
  // overwrote the player position the game sets each frame, pinning
  // the legs at x=0 so they mirror-moved against the player.
  const inner = group(0, 0, -0.20); root.add(inner); // 前移: 低头靴子进画(与 GLB 腿口径一致)
  const waist = group(0, 0, 0); inner.add(waist);
  // flat belt + hip block only (no round torso ball blocking look-down view)
  waist.add(rbox(0.30, 0.13, 0.19, 0.045, MAT.pants, 0, 0.94, 0.06));
  waist.add(rbox(0.32, 0.055, 0.21, 0.02, MAT.glove, 0, 1.015, 0.06)); // belt
  waist.add(rbox(0.07, 0.045, 0.02, 0.008, MAT.brass, 0, 1.015, -0.05)); // buckle
  for (const s of [-1, 1])
    waist.add(rbox(0.075, 0.10, 0.05, 0.016, MAT.sleeve, 0.165 * s, 0.97, 0.07));
  const legL = leg(-1), legR = leg(1);
  inner.add(legL.hip, legR.hip);
  root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  const joints = [legL.hip, legR.hip, legL.knee, legR.knee, legL.ankle, legR.ankle];
  for (const j of joints) j.userData.noMerge = true;
  mergeByMaterial(waist);
  for (const j of [legL.hip, legR.hip, legL.knee, legR.knee]) mergeByMaterial(j);
  bakeVertexAO(root, { strength: 0.30, dirt: 0.42, seed: 7 }); // phase 3 AO/grime
  let lastT = null, walkPhase = 0, ampSm = 0, airSm = 0, rollSm = 0, landAmt = 0, wasAir = false;
  function update(t, state = {}) {
    const fin = (v, d) => Number.isFinite(v) ? v : d;
    const tt = fin(t, lastT ?? 0);
    const dt = lastT === null || tt < lastT ? 0.016 : Math.min(Math.max(tt - lastT, 0), 0.05);
    lastT = tt;
    const speed = Math.min(Math.max(fin(state.speed, 0), 0), 12);
    const sm = (c, tg, k) => Number.isFinite(c) ? c + (tg - c) * (1 - Math.exp(-dt * k)) : tg;
    airSm = sm(airSm, state.airborne ? 1 : 0, 12);
    rollSm = sm(rollSm, state.roll ? 1 : 0, 14);
    if (wasAir && !state.airborne) landAmt = 1;
    wasAir = !!state.airborne;
    landAmt *= Math.exp(-dt * 7);
    const stride = Math.min(Math.max(0.7 + speed * 0.23, 0.85), 2.45);
    if (!Number.isFinite(walkPhase)) walkPhase = 0;
    walkPhase += dt * (speed / stride) * Math.PI * (fin(state.dirF, 1) < -0.25 ? -1 : 1);
    ampSm = sm(ampSm, Math.min(speed / 5.5, 1.25) * (1 - airSm) * (1 - rollSm), 7);
    const walkAmp = ampSm, crouch = landAmt * 0.16 + rollSm * 0.3;
    const sw = Math.sin(walkPhase), sw2 = Math.sin(walkPhase + Math.PI);
    const legPose = (lg, sww, ph, side) => {
      const swingBend = Math.pow(Math.max(Math.cos(ph), 0), 1.5);
      lg.hip.rotation.x = sww * 0.68 * walkAmp - airSm * (side < 0 ? 0.72 : 0.32)
        - rollSm * 0.95 - crouch * 0.7;
      lg.hip.rotation.z = side * 0.03 + Math.min(Math.max(fin(state.dirS, 0), -1), 1) * (0.10 + 0.22 * sww) * walkAmp;
      lg.knee.rotation.x = -((swingBend * 1.0 + Math.max(-sww, 0) * 0.26 + 0.06) * walkAmp
        + airSm * 0.98 + rollSm * 1.3 + crouch * 1.1);
      lg.ankle.rotation.x = (0.38 * Math.cos(ph) - 0.12) * walkAmp - airSm * 0.4 + crouch * 0.5;
    };
    legPose(legL, sw, walkPhase, -1);
    legPose(legR, sw2, walkPhase + Math.PI, 1);
    inner.position.y = Math.abs(Math.cos(walkPhase)) * 0.05 * walkAmp - rollSm * 0.35 - crouch * 0.5;
    inner.position.x = sw * 0.02 * walkAmp;
    root.userData.gait = { phase: walkPhase, cadence: speed / stride, stride, amp: walkAmp };
  }
  update(0);
  return { group: root, update };
}

// First-person raised blank paper: sheet + both gloved hands on its lower
// corners, attached to the camera. Pure blank white, no text (user rule).
export function buildFirstPersonPaper() {
  const g = group(0, -0.28, -0.62);
  const sheet = rbox(0.52, 0.68, 0.006, 0.004, MAT.paperWhite, 0, 0.16, 0);
  sheet.rotation.x = 0.10; g.add(sheet);
  for (const s of [-1, 1]) {
    gripHand(g, V(0.24 * s, -0.16, 0.02), 0.012, false);
    seg(g, V(0.26 * s, -0.20, 0.06), V(0.44 * s, -0.55, 0.42), 0.042, MAT.glove, 0.052);
    seg(g, V(0.36 * s, -0.40, 0.28), V(0.52 * s, -0.68, 0.60), 0.054, MAT.sleeve, 0.068);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  mergeByMaterial(g);
  g.visible = false;
  return g;
}
