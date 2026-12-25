// First-person weapons 0..4: rifle / shotgun / sniper / laser / freeze.
// All point down -Z, sized like rifle.js (muzzle z ≈ -0.9..-1.05,
// stock butt z ≈ +0.63), curved geometry only (capsules / cylinders /
// torus coils / tubes / rounded boxes / crystals), merged by material
// so each gun is a handful of draw calls.
// group.userData.muzzle = THREE.Vector3 muzzle position (local space).
// Laser/freeze also expose userData.glowMat (clone) for pulsing.
import * as THREE from 'three';
import { MAT } from '../materials.js?v=20261225-2109';
import { mesh, sphere, capsule, cyl, torus, rbox, ell, group, mergeByMaterial, muscle, fold, vein, stitches, rivets, tufts, bakeVertexAO, remergeJoints } from './helpers.js?v=20261225-2109';
import { buildRifle } from './rifle.js?v=20261225-2109';
import { addHands } from './hands.js?v=20261225-2109';

// cylinder lying along Z (barrels, tubes, bells)
function zcyl(rt, rb, len, mat, x, y, z, seg = 20) {
  const m = cyl(rt, rb, len, mat, x, y, z, seg);
  m.rotation.x = Math.PI / 2;
  return m;
}
// capsule lying along Z (energy cores, tanks)
function zcap(r, len, mat, x, y, z) {
  const m = capsule(r, len, mat, x, y, z);
  m.rotation.x = Math.PI / 2;
  return m;
}
// top picatinny-style rail: spine + cross ribs
function rail(g, mat, y, z0, n, step = 0.062) {
  g.add(rbox(0.055, 0.03, n * step + 0.06, 0.01, mat, 0, y, z0 - (n - 1) * step / 2));
  for (let i = 0; i < n; i++)
    g.add(rbox(0.062, 0.016, 0.028, 0.006, mat, 0, y + 0.02, z0 - i * step));
}
// trigger + guard + pistol grip
function gripTrigger(g, gripMat, dm, gripZ = 0.155) {
  const grip = rbox(0.055, 0.17, 0.075, 0.024, gripMat, 0, -0.145, gripZ);
  grip.rotation.x = 0.42; g.add(grip);
  const guard = torus(0.045, 0.008, dm, 0, -0.095, gripZ - 0.11, Math.PI);
  guard.rotation.set(0, Math.PI / 2, Math.PI); g.add(guard);
  const trig = capsule(0.007, 0.035, dm, 0, -0.095, gripZ - 0.085);
  trig.rotation.x = 0.35; g.add(trig);
  for (let i = 0; i < 3; i++) { // grip finger grooves
    const gr = mesh(new THREE.TorusGeometry(0.042, 0.006, 6, 16), dm, 0, -0.115 - i * 0.042, gripZ - 0.018 + i * 0.018);
    gr.rotation.x = Math.PI / 2 - 0.42; gr.scale.set(0.72, 1, 1); g.add(gr);
  }
}
// buttstock: tapered rounded body + cheek rest + rubber pad
function stock(g, mat, cheekMat = MAT.glove) {
  const s = rbox(0.07, 0.13, 0.34, 0.032, mat, 0, -0.015, 0.44);
  s.rotation.x = 0.06; g.add(s);
  g.add(ell(sphere(0.075, cheekMat, 0, 0.035, 0.40), 0.55, 0.62, 2.1));
  const pad = rbox(0.075, 0.17, 0.045, 0.02, MAT.glove, 0, -0.03, 0.625);
  pad.rotation.x = 0.06; g.add(pad);
  for (let i = 0; i < 4; i++) // butt-pad tread grooves
    g.add(mesh(new THREE.BoxGeometry(0.058, 0.011, 0.010), MAT.eyeDark, 0, -0.085 + i * 0.038, 0.646));
  const swivel = torus(0.022, 0.006, MAT.darkMetal, 0, -0.105, 0.48, Math.PI); // sling swivel
  swivel.rotation.z = Math.PI; g.add(swivel);
}
// phase 3 mechanical detail: receiver screws, panel seams, wear strips,
// barrel cooling slots, magazine ribs — all merged, zero extra draw calls.
function screws(g, mat, x, y, z, n = 4, dz = 0.09) {
  for (let i = 0; i < n; i++) {
    const sc = cyl(0.009, 0.009, 0.008, mat, x, y, z + (i - (n - 1) / 2) * dz, 10);
    sc.rotation.z = Math.PI / 2; g.add(sc);
    const slot = mesh(new THREE.BoxGeometry(0.004, 0.003, 0.013), MAT.eyeDark, x + Math.sign(x) * 0.005, y, z + (i - (n - 1) / 2) * dz);
    slot.rotation.x = i * 0.7; g.add(slot);
  }
}
function panelSeam(g, mat, x, y, z, len, vertical = false) {
  const seam = mesh(new THREE.BoxGeometry(0.004, vertical ? len : 0.006, vertical ? 0.006 : len), mat, x, y, z);
  g.add(seam);
}
function wearStrip(g, mat, x, y, z, len) { // bright worn edge along receiver top/side
  const w = capsule(0.006, len, mat, x, y, z); w.rotation.x = Math.PI / 2; g.add(w);
}
function barrelSlots(g, mat, y, z0, n, r = 0.036) { // cooling slots around barrel
  for (let i = 0; i < n; i++) for (const a of [0.7, 2.44, 3.84, 5.58]) {
    const slot = ell(sphere(0.011, mat, Math.cos(a) * r, y + Math.sin(a) * r, z0 - i * 0.07, 8, 6), 0.7, 0.7, 2.2);
    g.add(slot);
  }
}
function finish(g, muzzle, extra = {}) {
  mergeByMaterial(g);
  bakeVertexAO(g, { strength: 0.26, dirt: 0.7, groundY: 0.01, seed: 5 }); // phase 3 wear/grime
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  g.userData.muzzle = muzzle;
  Object.assign(g.userData, extra);
  return g;
}

// ---------- 1: pump shotgun — fat barrel, wooden pump + stock ----------
function buildShotgun() {
  const gm = MAT.gunmetal, dm = MAT.darkMetal, wood = MAT.wood;
  const shellRed = new THREE.MeshStandardMaterial({ color: 0xa8231c, roughness: 0.45, envMapIntensity: 0.6 });
  const g = group(0, 0, 0);

  g.add(rbox(0.095, 0.145, 0.46, 0.034, gm, 0, 0, 0.03));                 // chunky receiver
  g.add(rbox(0.014, 0.055, 0.16, 0.006, dm, 0.052, 0.025, 0.05));        // ejection port
  g.add(rbox(0.07, 0.02, 0.14, 0.008, dm, 0, -0.082, -0.02));            // loading port
  rail(g, dm, 0.088, 0.16, 5);
  // iron sights (机瞄): rear ghost ring + front bead post, sight line y=0.132
  g.add(rbox(0.009, 0.05, 0.012, 0.003, dm, -0.024, 0.112, 0.14));   // rear notch L
  g.add(rbox(0.009, 0.05, 0.012, 0.003, dm, 0.024, 0.112, 0.14));    // rear notch R
  g.add(rbox(0.008, 0.055, 0.010, 0.003, dm, 0, 0.102, -0.80));          // front post
  g.add(sphere(0.011, MAT.brass, 0, 0.132, -0.80, 12, 10));              // front bead

  g.add(zcyl(0.034, 0.034, 0.62, dm, 0, 0.045, -0.52, 24));              // fat barrel
  g.add(zcyl(0.041, 0.041, 0.09, gm, 0, 0.045, -0.845, 24));             // muzzle ring
  g.add(zcyl(0.030, 0.030, 0.012, MAT.eyeDark, 0, 0.045, -0.892, 24));   // bore
  g.add(zcyl(0.026, 0.026, 0.56, gm, 0, -0.035, -0.48, 20));             // magazine tube
  g.add(ell(sphere(0.030, dm, 0, -0.035, -0.77), 1, 1, 1.3));            // tube cap

  // wooden pump fore-end with grip grooves, sliding on the mag tube
  const pump = zcap(0.056, 0.24, wood, 0, -0.032, -0.44);
  pump.scale.set(0.92, 1, 1); g.add(pump);
  for (let i = 0; i < 6; i++)
    g.add(torus(0.054, 0.007, MAT.leather, 0, -0.032, -0.545 + i * 0.042));
  for (const s of [-1, 1]) {                                              // action bars
    const bar = rbox(0.012, 0.02, 0.24, 0.005, dm, 0.045 * s, -0.005, -0.20);
    g.add(bar);
  }
  // side shell carrier: 3 red shells in a leather saddle
  g.add(rbox(0.016, 0.075, 0.20, 0.008, MAT.leather, -0.056, -0.01, 0.10));
  for (let i = 0; i < 3; i++) {
    const z = 0.035 + i * 0.065;
    g.add(capsule(0.016, 0.045, shellRed, -0.068, -0.005, z));
    g.add(cyl(0.017, 0.017, 0.02, MAT.brass, -0.068, -0.048, z, 14));
  }

  screws(g, MAT.brass, 0.052, -0.02, 0.02, 4, 0.11); screws(g, MAT.brass, -0.052, -0.02, 0.02, 4, 0.11);
  panelSeam(g, dm, 0.049, 0.055, 0.03, 0.40); panelSeam(g, dm, -0.049, 0.055, 0.03, 0.40);
  barrelSlots(g, MAT.eyeDark, 0.045, -0.34, 5, 0.035);
  wearStrip(g, MAT.blade, 0.048, 0.072, 0.02, 0.34); wearStrip(g, MAT.blade, -0.048, 0.072, 0.02, 0.34);
  for (let i = 0; i < 5; i++) { const gr = torus(0.037, 0.005, dm, 0, 0.045, -0.30 - i * 0.11); g.add(gr); } // barrel rings
  gripTrigger(g, wood, dm);
  stock(g, wood, wood);
  addHands(g, { supZ:-0.44, supCY:-0.032, supR:0.056 });
  return finish(g, new THREE.Vector3(0, 0.045, -0.90), { index: 1, name: 'shotgun' });
}

// ---------- 2: sniper rifle — long thin barrel, big scope, bolt ----------
function buildSniper() {
  const gm = MAT.gunmetal, dm = MAT.darkMetal;
  const g = group(0, 0, 0);

  g.add(rbox(0.078, 0.115, 0.48, 0.028, gm, 0, 0, 0.04));                // slim receiver
  const boltTube = zcyl(0.030, 0.030, 0.20, dm, 0, 0.035, 0.16, 18); g.add(boltTube);
  const boltArm = cyl(0.009, 0.009, 0.085, dm, 0.055, 0.015, 0.235, 12);
  boltArm.rotation.z = 1.15; g.add(boltArm);                              // bolt handle
  g.add(sphere(0.021, gm, 0.092, -0.012, 0.235, 16, 12));                // bolt knob
  rail(g, dm, 0.072, 0.22, 7);

  g.add(zcyl(0.021, 0.017, 0.72, dm, 0, 0.02, -0.58, 20));               // long barrel
  g.add(zcyl(0.027, 0.027, 0.30, gm, 0, 0.005, -0.36, 22));              // handguard sleeve
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const vent = sphere(0.011, MAT.eyeDark, 0.026 * s, 0.005, -0.27 - i * 0.06, 10, 8);
    vent.scale.x = 0.4; g.add(vent);
  }
  g.add(zcyl(0.026, 0.026, 0.10, gm, 0, 0.02, -0.965, 20));              // muzzle brake
  for (let i = 0; i < 3; i++)
    g.add(torus(0.027, 0.005, MAT.eyeDark, 0, 0.02, -0.935 - i * 0.032));

  // folded bipod under the handguard
  g.add(ell(sphere(0.032, dm, 0, -0.045, -0.44), 1, 0.8, 1.2));
  for (const s of [-1, 1]) {
    const leg = capsule(0.010, 0.30, dm, 0.035 * s, -0.055, -0.27);
    leg.rotation.x = Math.PI / 2 - 0.06; leg.rotation.z = 0.10 * s; g.add(leg);
    g.add(ell(sphere(0.018, MAT.glove, 0.052 * s, -0.062, -0.105), 1, 0.7, 1.6));
  }
  // straight box magazine, slight forward rake
  const mag = rbox(0.055, 0.20, 0.10, 0.018, gm, 0, -0.145, -0.06);
  mag.rotation.x = -0.10; g.add(mag);
  for (let i = 0; i < 3; i++) {
    const rib = rbox(0.060, 0.014, 0.105, 0.005, dm, 0, -0.10 - i * 0.05, -0.055 - i * 0.005);
    rib.rotation.x = -0.10; g.add(rib);
  }

  // big scope: fat objective bell, turrets, sunshade
  const scope = group(0, 0.175, 0.0); g.add(scope);
  scope.add(zcyl(0.042, 0.042, 0.34, gm, 0, 0, 0, 26));
  scope.add(zcyl(0.044, 0.060, 0.10, gm, 0, 0, -0.205, 26));             // objective bell
  scope.add(zcyl(0.062, 0.062, 0.045, dm, 0, 0, -0.27, 26));             // sunshade
  scope.add(zcyl(0.054, 0.054, 0.008, MAT.lens, 0, 0, -0.288, 26));      // front lens
  scope.add(zcyl(0.046, 0.052, 0.07, gm, 0, 0, 0.20, 26));               // ocular bell
  scope.add(zcyl(0.048, 0.048, 0.035, MAT.glove, 0, 0, 0.245, 26));      // rubber eye cup
  scope.add(cyl(0.030, 0.030, 0.055, dm, 0, 0.065, 0.02, 20));           // elevation turret
  scope.add(cyl(0.036, 0.036, 0.018, gm, 0, 0.098, 0.02, 20));
  const wind = cyl(0.030, 0.030, 0.055, dm, 0.065, 0, 0.02, 20);
  wind.rotation.z = Math.PI / 2; scope.add(wind);
  for (const z of [-0.11, 0.12]) {
    scope.add(torus(0.046, 0.010, dm, 0, 0, z));
    scope.add(rbox(0.042, 0.065, 0.038, 0.01, dm, 0, -0.065, z));
  }

  screws(g, MAT.brass, 0.042, -0.03, 0.02, 4, 0.11); screws(g, MAT.brass, -0.042, -0.03, 0.02, 4, 0.11);
  panelSeam(g, dm, 0.040, 0.04, 0.04, 0.42); panelSeam(g, dm, -0.040, 0.04, 0.04, 0.42);
  barrelSlots(g, MAT.eyeDark, 0.02, -0.62, 4, 0.020);
  wearStrip(g, MAT.blade, 0.040, 0.056, 0.02, 0.36);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; // scope turret knurling ticks
    scope.add(mesh(new THREE.BoxGeometry(0.006, 0.02, 0.006), MAT.eyeDark, Math.cos(a) * 0.037, 0.098, 0.02 + Math.sin(a) * 0.037)); }
  for (let i = 0; i < 4; i++) g.add(torus(0.023, 0.004, gm, 0, 0.02, -0.66 - i * 0.09)); // barrel step rings
  gripTrigger(g, MAT.glove, dm);
  stock(g, gm);
  addHands(g, { supZ:-0.36, supCY:0.005, supR:0.030 });
  return finish(g, new THREE.Vector3(0, 0.02, -1.02), { index: 2, name: 'sniper' });
}

// ---------- 3: laser gun — glowing cyan core + emitter coils ----------
function buildLaser() {
  const gm = MAT.gunmetal, dm = MAT.darkMetal;
  const glow = new THREE.MeshStandardMaterial({
    color: 0x9ff3ff, emissive: 0x18c8ee, emissiveIntensity: 2.6, roughness: 0.25 });
  const glowDim = new THREE.MeshStandardMaterial({
    color: 0x1d6d80, emissive: 0x0e7d99, emissiveIntensity: 1.1, roughness: 0.4 });
  const g = group(0, 0, 0);

  // open-frame receiver: two side cheeks + top spine, core visible between
  for (const s of [-1, 1]) {
    const cheek = ell(sphere(0.10, gm, 0.052 * s, 0, 0.02), 0.42, 0.78, 2.6);
    g.add(cheek);
    for (let i = 0; i < 3; i++) {                                         // glow slits
      const slit = capsule(0.007, 0.07, glow, 0.096 * s, 0.01, 0.13 - i * 0.11);
      slit.rotation.x = Math.PI / 2; g.add(slit);
    }
  }
  g.add(rbox(0.06, 0.035, 0.52, 0.014, dm, 0, 0.085, 0.0));              // top spine
  g.add(rbox(0.075, 0.045, 0.46, 0.018, dm, 0, -0.082, 0.02));           // lower frame
  g.add(zcap(0.046, 0.30, glow, 0, 0, -0.02));                           // energy core
  for (const z of [-0.20, 0.16]) g.add(torus(0.052, 0.012, dm, 0, 0, z)); // core collars
  rail(g, dm, 0.112, 0.18, 6);

  // holographic sight: rounded frame + cyan glass
  const holo = group(0, 0.175, 0.06); g.add(holo);
  holo.add(rbox(0.07, 0.025, 0.11, 0.01, dm, 0, -0.045, 0));
  for (const s of [-1, 1]) holo.add(rbox(0.014, 0.085, 0.10, 0.006, gm, 0.038 * s, 0, 0));
  holo.add(rbox(0.09, 0.016, 0.10, 0.006, gm, 0, 0.048, 0));
  const holoGlass = new THREE.MeshStandardMaterial({ color: 0x9fe8f5, emissive: 0x18c8ee,
    emissiveIntensity: 0.35, roughness: 0.1, transparent: true, opacity: 0.16, depthWrite: false });
  const hg = rbox(0.062, 0.075, 0.006, 0.003, holoGlass, 0, 0, -0.02);
  hg.userData.noMerge = true; holo.add(hg); // sight glass transparent, never blocks view
  // 全息准星: 发光环+中心点(此前只有透明玻璃, ADS 无准心); 不合并防被玻璃盖住
  const retMat = new THREE.MeshBasicMaterial({ color: 0x7df3ff, transparent: true,
    opacity: 0.95, depthWrite: false });
  const retRing = mesh(new THREE.TorusGeometry(0.016, 0.0022, 8, 24), retMat, 0, 0, -0.024);
  retRing.userData.noMerge = true; retRing.castShadow = false; holo.add(retRing);
  const retDot = sphere(0.0035, retMat, 0, 0, -0.024, 10, 8);
  retDot.userData.noMerge = true; retDot.castShadow = false; holo.add(retDot);

  // emitter barrel: slim spine wrapped in glowing coils
  g.add(zcyl(0.020, 0.020, 0.52, dm, 0, 0.01, -0.52, 18));
  for (let i = 0; i < 5; i++) {
    const r = 0.052 - i * 0.004;
    g.add(torus(r, 0.013, i % 2 ? dm : glow, 0, 0.01, -0.34 - i * 0.105));
  }
  for (const s of [-1, 1]) {                                              // side conduit rods
    g.add(zcyl(0.008, 0.008, 0.46, glowDim, 0.045 * s, 0.01, -0.50, 10));
    const fin = ell(sphere(0.07, gm, 0.055 * s, -0.01, -0.30), 0.30, 0.85, 1.5);
    fin.rotation.z = 0.25 * s; g.add(fin);                                // cooling fins
  }
  g.add(zcyl(0.016, 0.040, 0.10, gm, 0, 0.01, -0.82, 22));               // emitter cone
  g.add(sphere(0.020, glow, 0, 0.01, -0.875, 18, 14));                   // emitter tip

  // energy cell under the receiver instead of a magazine
  const cell = zcap(0.038, 0.16, glowDim, 0, -0.145, -0.04); g.add(cell);
  for (const z of [-0.13, 0.05]) g.add(torus(0.041, 0.009, dm, 0, -0.145, z));
  g.add(rbox(0.06, 0.05, 0.08, 0.015, dm, 0, -0.10, -0.04));

  screws(g, MAT.brass, 0.098, -0.04, 0.02, 4, 0.11); screws(g, MAT.brass, -0.098, -0.04, 0.02, 4, 0.11);
  panelSeam(g, dm, 0.094, 0.045, 0.02, 0.40); panelSeam(g, dm, -0.094, 0.045, 0.02, 0.40);
  wearStrip(g, MAT.blade, 0.032, 0.104, 0.0, 0.42); wearStrip(g, MAT.blade, -0.032, 0.104, 0.0, 0.42);
  for (let i = 0; i < 6; i++) for (const sd of [-1, 1]) // cooling fins slots on cheeks
    g.add(ell(sphere(0.010, MAT.eyeDark, 0.095 * sd, -0.045, 0.18 - i * 0.07, 8, 6), 0.5, 1.6, 0.8));
  gripTrigger(g, MAT.glove, dm);
  stock(g, gm);
  addHands(g, { supZ:-0.30, supCY:0.010, supR:0.048 });
  return finish(g, new THREE.Vector3(0, 0.01, -0.90),
    { index: 3, name: 'laser', glowMat: glow });
}

// ---------- 4: freeze gun — ice crystals + frost-blue pipework ----------
function buildFreeze() {
  const gm = MAT.gunmetal, dm = MAT.darkMetal;
  const frostPipe = new THREE.MeshStandardMaterial({
    color: 0x7fb6c9, metalness: 0.75, roughness: 0.32, envMapIntensity: 1.2 });
  const paleShell = new THREE.MeshStandardMaterial({
    color: 0xb9cdd4, metalness: 0.55, roughness: 0.42, envMapIntensity: 1.0 });
  const ice = new THREE.MeshStandardMaterial({
    color: 0xcfeef7, emissive: 0x5fb6d9, emissiveIntensity: 0.55,
    roughness: 0.14, metalness: 0, flatShading: true,
    transparent: true, opacity: 0.88, envMapIntensity: 1.5 });
  const g = group(0, 0, 0);

  g.add(rbox(0.09, 0.135, 0.48, 0.034, paleShell, 0, 0, 0.03));           // frosted receiver
  for (const s of [-1, 1]) {
    const panel = ell(sphere(0.09, gm, 0.050 * s, -0.01, 0.06), 0.35, 0.72, 2.2);
    g.add(panel);
    // frost-blue pipe looping along each side, receiver -> nozzle
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.055 * s, -0.06, 0.20),
      new THREE.Vector3(0.075 * s, -0.02, 0.02),
      new THREE.Vector3(0.072 * s, 0.035, -0.22),
      new THREE.Vector3(0.055 * s, 0.02, -0.46),
      new THREE.Vector3(0.038 * s, 0.015, -0.68)]);
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.0135, 10), frostPipe);
    pipe.castShadow = true; g.add(pipe);
    for (const z of [0.02, -0.30])                                        // pipe clamps
      g.add(sphere(0.020, dm, 0.073 * s, z === 0.02 ? -0.02 : 0.03, z, 14, 10));
  }
  rail(g, dm, 0.082, 0.18, 6);

  // coolant tank on top with valve wheel + pressure gauge
  g.add(zcap(0.045, 0.24, frostPipe, 0, 0.09, -0.02)); // tank low: ADS sight line over it
  for (const z of [-0.12, 0.08]) g.add(torus(0.048, 0.008, dm, 0, 0.09, z));
  g.add(cyl(0.012, 0.012, 0.05, MAT.brass, 0.075, 0.145, 0.10, 12)); // valve offset: ADS sight line clear
  const wheel = torus(0.032, 0.008, shellValveMat(), 0.075, 0.18, 0.10);
  wheel.rotation.x = Math.PI / 2; g.add(wheel);
  for (let i = 0; i < 3; i++) {
    const spoke = capsule(0.005, 0.05, MAT.brass, 0.075, 0.18, 0.10);
    spoke.rotation.set(Math.PI / 2, 0, i * Math.PI / 3); g.add(spoke);
  }
  const gauge = cyl(0.026, 0.026, 0.018, MAT.brass, 0.055, 0.10, 0.16, 18);
  gauge.rotation.z = Math.PI / 2; g.add(gauge);
  const dial = cyl(0.020, 0.020, 0.006, MAT.eyeWhite, 0.066, 0.10, 0.16, 18);
  dial.rotation.z = Math.PI / 2; g.add(dial);

  // barrel + flared nozzle ringed with ice crystals
  g.add(zcyl(0.030, 0.030, 0.44, frostPipe, 0, 0.015, -0.46, 22));
  for (let i = 0; i < 4; i++)
    g.add(torus(0.034, 0.008, i % 2 ? ice : dm, 0, 0.015, -0.32 - i * 0.10));
  g.add(zcyl(0.034, 0.058, 0.13, paleShell, 0, 0.015, -0.735, 24));      // nozzle bell
  g.add(zcyl(0.046, 0.046, 0.010, ice, 0, 0.015, -0.802, 24));           // frozen mouth
  const crystal = (x, y, z, len, tilt, roll) => {
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), ice);
    c.scale.set(0.55, len, 0.55);
    c.position.set(x, y, z); c.rotation.set(tilt, 0, roll);
    c.castShadow = true; g.add(c);
  };
  for (let i = 0; i < 6; i++) {                                           // crown of shards
    const a = i / 6 * Math.PI * 2;
    crystal(Math.cos(a) * 0.055, 0.015 + Math.sin(a) * 0.055, -0.79,
      1.5 + (i % 3) * 0.35, Math.PI / 2 + Math.sin(a) * 0.5, -Math.cos(a) * 0.5);
  }
  crystal(0, 0.115, -0.30, 2.3, -0.35, 0.1);                              // big top shard
  crystal(0.045, 0.09, -0.44, 1.6, -0.2, -0.5);
  crystal(-0.045, 0.09, -0.44, 1.4, -0.2, 0.5);
  for (let i = 0; i < 5; i++)                                             // icicles underneath
    crystal(0, -0.045, -0.30 - i * 0.09, 1.1 + (i % 2) * 0.4, Math.PI, 0);

  // frost canister magazine
  const can = capsule(0.040, 0.13, frostPipe, 0, -0.16, -0.05);
  can.rotation.x = 0.12; g.add(can);
  const canRing = torus(0.043, 0.009, ice, 0, -0.13, -0.04);
  canRing.rotation.x = Math.PI / 2; g.add(canRing);
  g.add(rbox(0.065, 0.06, 0.09, 0.016, dm, 0, -0.085, -0.05));

  screws(g, MAT.brass, 0.048, -0.03, 0.02, 4, 0.11); screws(g, MAT.brass, -0.048, -0.03, 0.02, 4, 0.11);
  panelSeam(g, dm, 0.046, 0.045, 0.03, 0.42); panelSeam(g, dm, -0.046, 0.045, 0.03, 0.42);
  wearStrip(g, MAT.blade, 0.046, 0.066, 0.02, 0.36); wearStrip(g, MAT.blade, -0.046, 0.066, 0.02, 0.36);
  barrelSlots(g, MAT.eyeDark, 0.015, -0.34, 4, 0.031);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; // gauge tick marks
    const tick = mesh(new THREE.BoxGeometry(0.004, 0.012, 0.004), MAT.eyeDark, 0.070, 0.10 + Math.sin(a) * 0.015, 0.16 + Math.cos(a) * 0.015);
    g.add(tick); }
  gripTrigger(g, MAT.glove, dm);
  stock(g, paleShell);
  addHands(g, { supZ:-0.40, supCY:0.015, supR:0.032 });
  return finish(g, new THREE.Vector3(0, 0.015, -0.86),
    { index: 4, name: 'freeze', glowMat: ice });
}
function shellValveMat() {
  return new THREE.MeshStandardMaterial({ color: 0x9c2b23, roughness: 0.5, envMapIntensity: 0.6 });
}

// i: 0 rifle, 1 shotgun, 2 sniper, 3 laser, 4 freeze
export function buildWeapon(i) {
  switch (i) {
    case 0: {
      const g = buildRifle();
      g.userData.muzzle = new THREE.Vector3(0, 0.012, -0.98);
      g.userData.index = 0; g.userData.name = 'rifle';
      return g;
    }
    case 1: return buildShotgun();
    case 2: return buildSniper();
    case 3: return buildLaser();
    case 4: return buildFreeze();
    default: throw new RangeError(`buildWeapon: index ${i} out of range 0..4`);
  }
}
export const WEAPON_NAMES = ['rifle', 'shotgun', 'sniper', 'laser', 'freeze'];
