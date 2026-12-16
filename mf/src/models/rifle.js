// First-person rifle: rounded receiver/handguard, cylindrical barrel,
// extruded curved magazine, tube optic, gloved hands. Points down -Z.
import * as THREE from 'three';
import { MAT } from '../materials.js?v=20261216-1115';
import { mesh, sphere, capsule, cyl, torus, rbox, ell, group, mergeByMaterial, muscle, fold, vein, stitches, rivets, tufts, bakeVertexAO, remergeJoints } from './helpers.js?v=20261216-1115';
import { addHands } from './hands.js?v=20261216-1115';

export function buildRifle() {
  const gm = MAT.gunmetal, dm = MAT.darkMetal;
  const g = group(0, 0, 0);

  // receiver + top rail
  g.add(rbox(0.085, 0.13, 0.52, 0.028, gm, 0, 0, 0.02));
  g.add(rbox(0.055, 0.035, 0.62, 0.012, dm, 0, 0.082, -0.04));
  for (let i = 0; i < 9; i++)
    g.add(rbox(0.062, 0.018, 0.028, 0.006, gm, 0, 0.104, 0.20 - i * 0.062));
  // ejection port + charging handle + selector
  g.add(rbox(0.012, 0.045, 0.13, 0.005, dm, 0.047, 0.02, 0.06));
  const ch = cyl(0.016, 0.016, 0.07, dm, 0, 0.045, 0.315, 14); ch.rotation.x = Math.PI / 2; g.add(ch);
  const sel = cyl(0.02, 0.02, 0.03, dm, 0.055, -0.03, 0.16, 14); sel.rotation.z = Math.PI / 2; g.add(sel);

  // handguard: rounded tube with vent holes (dark insets) + side rails
  const hg = cyl(0.052, 0.052, 0.40, gm, 0, 0.005, -0.42, 24); hg.rotation.x = Math.PI / 2; g.add(hg);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const vent = sphere(0.013, MAT.eyeDark, 0.050 * s, 0.005, -0.28 - i * 0.055, 10, 8);
    vent.scale.x = 0.4; g.add(vent);
  }
  // barrel + gas block + muzzle brake
  const barrel = cyl(0.020, 0.020, 0.30, dm, 0, 0.012, -0.74, 18); barrel.rotation.x = Math.PI / 2; g.add(barrel);
  g.add(rbox(0.05, 0.075, 0.06, 0.012, gm, 0, 0.035, -0.60));
  const muzzle = cyl(0.030, 0.030, 0.11, gm, 0, 0.012, -0.92, 18); muzzle.rotation.x = Math.PI / 2; g.add(muzzle);
  for (let i = 0; i < 3; i++) {
    const ring = torus(0.031, 0.006, MAT.eyeDark, 0, 0.012, -0.885 - i * 0.035);
    g.add(ring);
  }

  // curved magazine: extruded banana profile with bevel
  const magShape = new THREE.Shape();
  magShape.moveTo(-0.035, 0); magShape.quadraticCurveTo(-0.045, -0.16, -0.10, -0.27);
  magShape.lineTo(-0.035, -0.30); magShape.quadraticCurveTo(0.015, -0.17, 0.035, -0.02);
  magShape.closePath();
  const magGeo = new THREE.ExtrudeGeometry(magShape,
    { depth: 0.045, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3, curveSegments: 16 });
  const mag = new THREE.Mesh(magGeo, gm);
  mag.rotation.y = Math.PI / 2; mag.position.set(0.030, -0.055, -0.10);
  mag.castShadow = true; g.add(mag);
  g.add(rbox(0.075, 0.09, 0.11, 0.02, gm, 0, -0.085, -0.10)); // mag well

  // pistol grip + trigger guard
  const grip = rbox(0.055, 0.17, 0.075, 0.024, MAT.glove, 0, -0.145, 0.155);
  grip.rotation.x = 0.42; g.add(grip);
  const guard = torus(0.045, 0.008, dm, 0, -0.095, 0.045, Math.PI);
  guard.rotation.set(0, Math.PI / 2, Math.PI); g.add(guard);

  // stock: tapered rounded body + rubber butt pad + cheek rest
  const stock = rbox(0.07, 0.13, 0.34, 0.032, gm, 0, -0.015, 0.44);
  stock.rotation.x = 0.06; g.add(stock);
  g.add(ell(sphere(0.075, MAT.glove, 0, 0.035, 0.40), 0.55, 0.62, 2.1));
  const pad = rbox(0.075, 0.17, 0.045, 0.02, MAT.glove, 0, -0.03, 0.625);
  pad.rotation.x = 0.06; g.add(pad);

  // small red-dot sight (no scope tube): open frame + clear glass + red dot
  const optic = group(0, 0.155, -0.02); g.add(optic);
  optic.add(rbox(0.052, 0.022, 0.085, 0.008, dm, 0, -0.042, 0));        // mount base
  optic.add(rbox(0.034, 0.028, 0.04, 0.008, dm, 0, -0.022, 0));         // riser
  for (const sx of [-1, 1])
    optic.add(rbox(0.007, 0.062, 0.055, 0.003, gm, 0.030 * sx, 0.012, 0)); // side posts
  optic.add(rbox(0.069, 0.009, 0.055, 0.004, gm, 0, 0.046, 0));         // top bar
  optic.add(rbox(0.069, 0.009, 0.055, 0.004, gm, 0, -0.006, 0));        // bottom bar
  const glass = cyl(0.024, 0.024, 0.003, MAT.lens, 0, 0.020, -0.012, 28); glass.rotation.x = Math.PI/2;
  optic.add(glass);                                                      // clear lens
  optic.add(sphere(0.0024, MAT.redDot, 0, 0.020, -0.010, 12, 10));       // red dot center
  const dial = cyl(0.013, 0.013, 0.016, dm, 0.040, 0.020, 0.01, 14);
  dial.rotation.z = Math.PI / 2; optic.add(dial);                       // brightness dial

  // phase 3 mechanical detail: receiver screws/seams/wear, barrel slots,
  // magazine ribs + witness holes, optic adjustment ticks, sling swivel
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const sc = cyl(0.009, 0.009, 0.008, MAT.brass, 0.045 * sd, -0.025, -0.12 + i * 0.11, 10);
      sc.rotation.z = Math.PI / 2; g.add(sc);
    }
    g.add(mesh(new THREE.BoxGeometry(0.004, 0.006, 0.44), dm, 0.044 * sd, 0.048, 0.02)); // panel seam
    const wear = capsule(0.006, 0.38, MAT.blade, 0.043 * sd, 0.064, 0.02);
    wear.rotation.x = Math.PI / 2; g.add(wear); // worn receiver edge
    for (let i = 0; i < 6; i++) // handguard top vent slots
      g.add(ell(sphere(0.010, MAT.eyeDark, 0.030 * sd, 0.048, -0.27 - i * 0.055, 8, 6), 0.8, 0.5, 2.0));
  }
  for (let i = 0; i < 4; i++) for (const a of [0.7, 2.44, 3.84, 5.58]) // barrel cooling slots
    g.add(ell(sphere(0.008, MAT.eyeDark, Math.cos(a) * 0.021, 0.012 + Math.sin(a) * 0.021,
      -0.66 - i * 0.06, 8, 6), 0.7, 0.7, 2.2));
  for (let i = 0; i < 4; i++) { // magazine ribs following the curve + witness holes
    const rib = mesh(new THREE.BoxGeometry(0.062, 0.016, 0.075), dm, 0, -0.14 - i * 0.055, -0.115 - i * 0.022);
    rib.rotation.x = -0.18 - i * 0.10; g.add(rib);
    g.add(sphere(0.007, MAT.brass, 0.034, -0.16 - i * 0.055, -0.12 - i * 0.022, 8, 6));
  }
  const magBase = rbox(0.068, 0.028, 0.095, 0.008, dm, 0, -0.365, -0.195);
  magBase.rotation.x = -0.52; g.add(magBase); // magazine floorplate
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; // red-dot dial ticks
    optic.add(mesh(new THREE.BoxGeometry(0.004, 0.010, 0.004), MAT.eyeDark,
      0.049, 0.020 + Math.sin(a) * 0.014, 0.01 + Math.cos(a) * 0.014)); }
  const swivel2 = torus(0.020, 0.005, dm, 0, -0.075, -0.58, Math.PI);
  swivel2.rotation.z = Math.PI; g.add(swivel2); // front sling swivel
  for (let i = 0; i < 3; i++) { // grip finger grooves
    const gr = mesh(new THREE.TorusGeometry(0.042, 0.006, 6, 16), dm, 0, -0.115 - i * 0.042, 0.137 + i * 0.018);
    gr.rotation.x = Math.PI / 2 - 0.42; gr.scale.set(0.72, 1, 1); g.add(gr);
  }
  addHands(g, { supZ:-0.44, supCY:0.005, supR:0.052 });

  mergeByMaterial(g);
  bakeVertexAO(g, { strength: 0.26, dirt: 0.7, groundY: 0.01, seed: 5 }); // phase 3 wear/grime
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return g;
}
