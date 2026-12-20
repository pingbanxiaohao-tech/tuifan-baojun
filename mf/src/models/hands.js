// First-person two-hand grip, shared by all five weapons.
// Right (firing) hand wraps the pistol grip with the index finger on the
// trigger; left (support) hand cups under the fore-end with segmented
// fingers curled around it and the thumb over the top. Both have wrists,
// forearms, glove cuffs and jacket sleeves running out of frame, so the
// grip reads from hip fire and ADS alike. Hands stay un-merged from the
// gun (userData.noMerge) so reload can move the support hand; each hand
// is merged by material internally (~4 draw calls per hand).
import * as THREE from 'three';
import { MAT } from '../materials.js?v=20261220-1510';
import { mesh, sphere, capsule, torus, rbox, ell, group, mergeByMaterial, muscle, fold, vein, stitches, rivets, tufts, bakeVertexAO, remergeJoints } from './helpers.js?v=20261220-1510';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// tapered segment between two points (finger phalanx / forearm)
function seg(parent, a, b, r, mat = MAT.glove, rEnd = null) {
  const dir = V(0, 0, 0).subVectors(b, a);
  const len = Math.max(dir.length() - r * 0.6, 0.004);
  const m = capsule(r, len, mat, 0, 0, 0);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
  if (rEnd !== null) m.scale.set(rEnd / r, 1, rEnd / r);
  parent.add(m);
  return m;
}
function joint(parent, p, r, mat = MAT.glove, sx = 1, sy = 1, sz = 1) {
  const m = ell(sphere(r, mat, p.x, p.y, p.z, 16, 12), sx, sy, sz);
  parent.add(m); return m;
}
// one finger through a list of joint points: phalanges + knuckle bumps +
// rounded fingertip pad. radii taper toward the tip.
function finger(parent, pts, r0 = 0.0165) {
  for (let i = 0; i < pts.length - 1; i++) {
    const r = r0 * (1 - i * 0.13);
    seg(parent, pts[i], pts[i + 1], r, MAT.glove, r * 0.88);
    joint(parent, pts[i], r * 1.08, MAT.glove, 1, 0.92, 1);
  }
  const tip = pts[pts.length - 1];
  joint(parent, tip, r0 * 0.72, MAT.glovePad, 1, 0.85, 1);
  // phase 3: knuckle crease rings at each joint (glove folds when curled)
  for (let i = 1; i < pts.length - 1; i++) {
    const dir = pts[i + 1].clone().sub(pts[i - 1]).normalize();
    const ring = mesh(new THREE.TorusGeometry(r0 * (1 - i * 0.13) * 1.02, r0 * 0.20, 6, 14), MAT.glovePad, 0, 0, 0);
    ring.position.copy(pts[i]);
    ring.quaternion.setFromUnitVectors(V(0, 0, 1), dir);
    ring.castShadow = false; parent.add(ring);
  }
}
// forearm from wrist out of frame: glove gauntlet, wrist strap, then a
// thicker jacket sleeve with a folded cuff. elbow = out-of-frame end.
function forearm(parent, wrist, elbow, armband = false) {
  const mid = wrist.clone().lerp(elbow, 0.20); // short skin wrist, navy Zhongshan sleeve takes over early
  const cuffP = wrist.clone().lerp(elbow, 0.16);
  seg(parent, wrist, mid, 0.040, MAT.glove, 0.047);            // gauntlet
  seg(parent, mid, elbow, 0.052, MAT.sleeve, 0.066);           // sleeve
  // folded sleeve cuff: two rings oriented along the arm
  const dir = elbow.clone().sub(wrist).normalize();
  for (const [t, r, tube, mat] of [[0.16, 0.054, 0.013, MAT.sleeve],
                                   [0.24, 0.058, 0.011, MAT.glovePad],
                                   [0.06, 0.044, 0.009, MAT.glovePad]]) { // wrist strap
    const ring = torus(r, tube, mat, 0, 0, 0);
    ring.position.copy(wrist).lerp(elbow, t);
    ring.quaternion.setFromUnitVectors(V(0, 0, 1), dir);
    parent.add(ring);
  }
  joint(parent, cuffP, 0.050, MAT.sleeve, 1, 0.9, 1);
  if (armband) { // 白袖标: 与全身模型左臂一致的身份标记
    const bandP = wrist.clone().lerp(elbow, 0.62);
    const band = torus(0.064, 0.020, MAT.paperWhite, 0, 0, 0);
    band.position.copy(bandP);
    band.quaternion.setFromUnitVectors(V(0, 0, 1), dir);
    parent.add(band);
  }
  // phase 3: sleeve bunching folds + cuff stitching dashes
  for (const t of [0.52, 0.66, 0.80]) {
    const ring = mesh(new THREE.TorusGeometry(0.056 + t * 0.012, 0.008, 6, 16), MAT.glovePad, 0, 0, 0);
    ring.position.copy(wrist).lerp(elbow, t);
    ring.quaternion.setFromUnitVectors(V(0, 0, 1), dir);
    ring.castShadow = false; parent.add(ring);
  }
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const dash = mesh(new THREE.CapsuleGeometry(0.0035, 0.014, 3, 8), MAT.glovePad, 0, 0, 0);
    const base = wrist.clone().lerp(elbow, 0.20);
    const side = V(Math.cos(a), Math.sin(a), 0).cross(dir).normalize();
    dash.position.copy(base).addScaledVector(side, 0.058);
    dash.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
    dash.castShadow = false; parent.add(dash);
  }
}

// Support (left) hand around the fore-end. supZ = grip point along the
// barrel, cy = barrel centre height, cr = fore-end radius there.
function supportHand(supZ, cy, cr) {
  const g = group(0, 0, supZ);
  const R = cr + 0.020;                       // finger centre-line radius
  // four fingers curled around the fore-end, index nearest the muzzle.
  // Arc runs from lower-left (palm side) under the barrel to upper-right
  // fingertips, so knuckles and fingertips both read on camera.
  const lens = [0.96, 1.05, 1.0, 0.84];       // index..pinky relative curl
  for (let i = 0; i < 4; i++) {
    const z = -0.052 + i * 0.034;
    const a0 = THREE.MathUtils.degToRad(198), a1 = a0 + THREE.MathUtils.degToRad(218 * lens[i]);
    const pts = [];
    for (let k = 0; k <= 3; k++) {
      const a = a0 + (a1 - a0) * k / 3;
      pts.push(V(Math.cos(a) * R, cy + Math.sin(a) * R, z));
    }
    finger(g, pts, 0.0168 - i * 0.0007);
    // knuckle pad on the first joint (back of the hand side)
    joint(g, pts[0].clone().add(V(-0.010, -0.006, 0)), 0.0175, MAT.glovePad, 1, 0.7, 1.15);
  }
  // thumb over the top of the fore-end, ahead of the index finger
  finger(g, [V(-R - 0.018, cy - 0.030, 0.055), V(-R - 0.006, cy + 0.018, 0.028),
             V(-0.020, cy + R + 0.008, 0.006), V(0.022, cy + R - 0.004, -0.012)], 0.0185);
  // palm cupped under-left + thenar (thumb mound) + back-of-hand pad
  const palm = ell(sphere(0.062, MAT.glove, -0.066, cy - cr - 0.020, 0.012), 0.95, 0.85, 1.42);
  palm.rotation.z = 0.35; g.add(palm);
  joint(g, V(-0.068, cy - 0.018, 0.052), 0.034, MAT.glove, 0.85, 1.05, 1.25);
  const backPad = rbox(0.055, 0.020, 0.105, 0.009, MAT.glovePad, -0.082, cy - cr - 0.012, 0.008);
  backPad.rotation.z = 0.5; g.add(backPad);
  // wrist + forearm running down-left out of frame
  forearm(g, V(-0.085, cy - cr - 0.040, 0.075), V(-0.34, -0.44, 0.62), true);
  mergeByMaterial(g);
  g.userData.noMerge = true;
  g.userData.basePos = g.position.clone();
  return g;
}

// Firing (right) hand on the pistol grip. Grip centre ≈ (0,-0.145,gripZ),
// raked ~0.42 rad; trigger sits forward at z = gripZ-0.085.
function firingHand(gripZ) {
  const g = group(0, 0, gripZ);
  const gy = -0.145;
  // palm wrapped on the right/back of the grip + heel of the hand
  const palm = ell(sphere(0.064, MAT.glove, 0.052, gy - 0.030, 0.042), 0.92, 1.22, 1.08);
  palm.rotation.x = 0.42; g.add(palm);
  joint(g, V(0.052, gy - 0.075, 0.062), 0.040, MAT.glove, 0.9, 1.0, 1.1);
  const backPad = rbox(0.020, 0.095, 0.075, 0.009, MAT.glovePad, 0.088, gy + 0.005, 0.030);
  backPad.rotation.x = 0.42; g.add(backPad);
  // middle/ring/pinky curled around the front of the grip, stacked down it
  for (let i = 0; i < 3; i++) {
    const y = gy + 0.028 - i * 0.037, zOff = (y - gy) * 0.42;
    finger(g, [V(0.058, y, 0.018 + zOff), V(0.038, y - 0.004, -0.038 + zOff),
               V(-0.012, y - 0.006, -0.058 + zOff), V(-0.052, y - 0.002, -0.028 + zOff)],
      0.0168 - i * 0.0008);
    joint(g, V(0.062, y + 0.004, 0.010 + zOff), 0.0175, MAT.glovePad, 0.7, 0.95, 1.1);
  }
  // index finger extended onto the trigger
  finger(g, [V(0.052, gy + 0.062, 0.006), V(0.034, gy + 0.056, -0.040),
             V(0.010, gy + 0.048, -0.072), V(-0.006, gy + 0.044, -0.088)], 0.0158);
  // thumb wrapping the left side of the grip, tip pointing forward
  finger(g, [V(0.030, gy + 0.045, 0.058), V(-0.028, gy + 0.058, 0.040),
             V(-0.056, gy + 0.052, 0.002), V(-0.058, gy + 0.040, -0.038)], 0.0185);
  // wrist + forearm running down-right out of frame
  forearm(g, V(0.068, gy - 0.105, 0.090), V(0.30, -0.44, 0.54));
  mergeByMaterial(g);
  g.userData.noMerge = true;
  g.userData.basePos = g.position.clone();
  return g;
}

// Attach both hands to a weapon group; returns { sup, fire } so the game
// can animate the support hand during reload. Hands are noMerge, so the
// weapon's own mergeByMaterial leaves them intact.
export function addHands(gun, { supZ, supCY = 0, supR = 0.05, gripZ = 0.155 }) {
  const sup = supportHand(supZ, supCY, supR);
  const fire = firingHand(gripZ);
  // Grip centres in each hand group's local space: the support fingers
  // wrap around (0, supCY, 0), the firing palm wraps (0, -0.145, 0).
  // Reload animation binds these points onto the magazine/shell so the
  // hand visibly holds the part instead of grabbing air in front of it.
  sup.userData.cy = supCY; sup.userData.cr = supR;
  sup.userData.gripLocal = V(0, supCY, 0);
  fire.userData.gripLocal = V(0, -0.145, 0);
  gun.add(sup, fire);
  gun.userData.hands = { sup, fire };
  return gun.userData.hands;
}
