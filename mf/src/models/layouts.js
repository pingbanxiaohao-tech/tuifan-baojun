// Distinct stage layouts (user 2026-12-15: 建筑物地形地图跟第一关都一样).
// Root cause: scenes 1-6 shared one skeleton (same avenue, same building
// coords, same north hall). This layer breaks the skeleton per stage with
// landmark architecture, ground cover that replaces the shared avenue,
// terrain relief and vegetation, called from each scene before merging.
// Center lane plus wide left/right flank corridors stay passable: landmark
// blocks sit at |x|>=38 with 10m+ gaps between them, every solid prop pushes
// a collider. All daytime, harsh environments.
import * as THREE from 'three';
import { mesh, group, sphere, cyl, ell } from './helpers.js?v=20261224-0909';

const M = (c, r = 0.85, extra = {}) => new THREE.MeshStandardMaterial(
  { color: c, roughness: r, envMapIntensity: 0.25, ...extra });
const E = (c, i = 0.9) => new THREE.MeshStandardMaterial(
  { color: c, emissive: c, emissiveIntensity: i, roughness: 0.4 });

function groundTex(draw, rx = 8, ry = 8) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, envMapIntensity: 0.18 });
}
const noise = (x, base, cols, n = 900) => { x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < n; i++) { x.fillStyle = cols[i % cols.length];
    x.globalAlpha = 0.12 + (i % 7) * 0.05;
    x.fillRect((i * 73) % 256, (i * 149) % 256, 3 + (i % 5) * 3, 2 + (i % 3) * 3); }
  x.globalAlpha = 1; };

export function distinctLayout(stage, st, colliders) {
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = mesh(geo, mat, x, y, z); m.rotation.set(rx, ry, rz); st.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, ry = 0, rz = 0, rx = 0) =>
    add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  const col = (x, z, hw, hd = hw, extra) => colliders.push({ x, z, hw, hd, ...extra });
  const flat = (w, d, mat, x, z, y = 0.055, ry = 0) => {
    const m = add(new THREE.PlaneGeometry(w, d), mat, x, y, z, -Math.PI / 2, 0, 0);
    m.rotation.z = ry; m.castShadow = false; return m; };
  const disc = (r, mat, x, z, y = 0.06) => {
    const m = add(new THREE.CircleGeometry(r, 36), mat, x, y, z, -Math.PI / 2, 0, 0);
    m.castShadow = false; return m; };
  // window grid on a facade facing center (side=-1 left block faces +x)
  const windows = (x, z, w, h, side, mat, lit) => {
    for (let fy = 3; fy < h - 1.5; fy += 3.1)
      for (let fz = -w / 2 + 2; fz < w / 2 - 1; fz += 3.4) {
        if ((fy * 7 + fz * 3) % 5 < 1.4) continue; // broken/dark units
        const m = box(0.14, 1.7, 1.5, (fy + fz) % 4 < 1 ? lit : mat,
          x - side * 0.06, fy, z + fz); m.castShadow = false; } };
  const deadTree = (x, z, s, mat) => {
    add(new THREE.CylinderGeometry(0.16 * s, 0.42 * s, 5.4 * s, 7), mat, x, 2.7 * s, z, 0, 0, 0.07);
    for (let k = 0; k < 5; k++)
      add(new THREE.CylinderGeometry(0.04 * s, 0.13 * s, 3 * s, 5), mat,
        x + (k % 2 ? 1 : -1) * (0.7 + k * 0.22) * s, (4.4 + k * 0.5) * s, z + (k % 3 - 1) * 0.5,
        (k % 3 - 1) * 0.3, 0, (k % 2 ? -1 : 1) * (0.65 + k * 0.13));
    col(x, z, 0.55 * s); };
  // wide left/right flank lanes (visual route cue, walkable ground strips)
  { const laneCols = {1:'#7d6a54',2:'#4c4844',3:'#54683e',4:'#d8e4ec',5:'#84766a',6:'#b0a088',7:'#c8d8e2'};
    const laneMat = groundTex(x => noise(x, laneCols[stage], ['#00000022','#ffffff22'], 500), 2, 16);
    for (const s of [-1, 1]) { flat(17, 136, laneMat, 34 * s, 2, 0.065);
      flat(0.55, 136, M(stage === 6 ? 0xd89a2a : 0xc8b060, 0.7), 25.8 * s, 2, 0.11); } } // 层高拉开防共面闪
  const pine = (x, z, s, green, snow) => {
    add(new THREE.CylinderGeometry(0.22 * s, 0.4 * s, 2.6 * s, 7), M(0x4a3826), x, 1.3 * s, z);
    for (let k = 0; k < 4; k++) {
      add(new THREE.ConeGeometry((2.7 - k * 0.55) * s, 3 * s, 9), green, x, (3 + k * 1.7) * s, z);
      add(new THREE.ConeGeometry((2.0 - k * 0.5) * s, 1.7 * s, 9), snow, x, (3.8 + k * 1.7) * s, z); }
    col(x, z, 0.8 * s); };

  if (stage === 1) { // 腊味工厂: rail yard + gantry crane + elevated conveyor
    const steel = M(0x5c4a3a, 0.6, { metalness: 0.55 }), rust = M(0x7a4630, 0.75),
      dark = M(0x3a3128), meat = M(0x6e2a20, 0.45), fat = M(0xd8c4a0, 0.55);
    flat(120, 130, groundTex(x => { noise(x, '#6b5a48', ['#57473a', '#7d6a54', '#4c3e30']);
      x.strokeStyle = '#3e332a'; x.lineWidth = 3;
      for (let i = 0; i <= 256; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); } }, 10, 10), 0, 2, 0.03);
    // diagonal rail sidings crossing the yard (flat, walkable)
    for (const [x0, z0, ry] of [[-30, 34, 0.5], [26, -6, -0.42], [-24, -34, 0.34]]) {
      for (let i = -14; i <= 14; i++)
        box(0.32, 0.09, 2.4, dark, x0 + Math.cos(ry) * i * 1.7, 0.1, z0 - Math.sin(ry) * i * 1.7, ry);
      for (const s of [-0.8, 0.8])
        box(50, 0.12, 0.14, steel, x0 + Math.sin(ry) * s, 0.16, z0 + Math.cos(ry) * s, ry); }
    // gantry crane spanning the yard at z=16 (overhead, legs at sides)
    for (const s of [-1, 1]) { box(1.1, 15, 1.1, rust, 36 * s, 7.5, 16); col(36 * s, 16, 0.65, 0.65, { h: 15, boss: true });
      box(0.5, 13, 0.5, steel, 36 * s, 6.5, 13.4, 0, s * 0.18); }
    box(76, 1.6, 2.2, rust, 0, 15.2, 16); box(76, 0.5, 0.5, steel, 0, 13.9, 16);
    col(0, 16, 38, 1.15, { h: 16.1, y0: 13.6 }); // 高空横梁挡子弹,地面从下过
    box(3.2, 2.2, 3, dark, -7, 13.6, 16); // trolley
    add(new THREE.CylinderGeometry(0.05, 0.05, 7, 6), steel, -7, 9.5, 16);
    for (let i = 0; i < 4; i++) { const h = ell(sphere(0.55, i % 2 ? meat : fat, -8.4 + i * 0.95, 5.6, 16, 12, 9), 0.8, 1.7, 0.8); }
    // elevated meat conveyor from west hall toward center-north
    const conv = box(38, 0.7, 2.4, steel, -37, 12.9, -22, 0.5, 0, 0.1); // 传送带抬到 Boss 头顶之上不穿模
    for (const [x, z] of [[-51, -14], [-37, -22], [-24, -29]]) {
      box(0.6, 12.7, 0.6, rust, x, 6.35, z); col(x, z, 0.45, 0.45, { h: 12.7, boss: true }); }
    col(-37, -22, 19, 1.25, { h: 13.4, y0: 12.4, ry: 0.5 }); // 传送带高空挡子弹
    for (let i = 0; i < 7; i++) ell(sphere(0.5, i % 2 ? fat : meat,
      -52 + i * 4.6, 11.7 - i * 0.12, -14.5 - i * 2.1, 10, 8), 0.75, 1.6, 0.75);
    // extra chimneys close-in, asymmetric
    for (const [x, z, h] of [[-59, -38, 26], [62, -18, 21], [-64, 14, 18]]) {
      add(new THREE.CylinderGeometry(1.7, 2.5, h, 14), M(0x6e4a3a), x, h / 2, z);
      add(new THREE.TorusGeometry(1.8, 0.28, 8, 18), dark, x, h, z, Math.PI / 2, 0, 0); colliders.push({ x, z, r: 2.55, h }); }
  }

  if (stage === 2) { // 咖啡香烟废弃都市: street canyon, tall blocks, overpass
    const asphalt = groundTex(x => { noise(x, '#3d3a38', ['#2e2c2a', '#4c4844', '#5a5048']);
      x.fillStyle = '#c8b060'; x.fillRect(124, 0, 7, 256); }, 3, 14);
    flat(52, 150, asphalt, 0, 4, 0.06);                       // main street
    flat(150, 24, groundTex(x => noise(x, '#38352f', ['#2a2824', '#47423a']), 12, 2), 0, 12, 0.058); // cross street
    for (let i = 0; i < 9; i++) flat(3.4, 1.1, M(0xd8d2c2, 0.9), -16 + i * 4, 0.4, 0.075); // crosswalk
    const cols = [0x5c5148, 0x6b5a4a, 0x4e4a44, 0x74604e, 0x584a3e, 0x65584c];
    const glass = M(0x2c3438, 0.3, { metalness: 0.4 }), lit = E(0xffc873, 0.55);
    // tall residential/office blocks lining the street, asymmetric heights
    const blocks = [[-44, 42, 17, 26], [-45, 14, 15, 34], [-44, -16, 18, 22], [-46, -44, 16, 30],
                    [44, 34, 16, 31], [45, 4, 18, 24], [44, -28, 15, 37], [46, -52, 17, 20]];
    blocks.forEach(([x, z, w, h], i) => {
      const side = Math.sign(x);
      box(13, h, w, M(cols[i % cols.length]), x, h / 2, z, (i % 3 - 1) * 0.03);
      box(13.6, 0.8, w + 0.6, M(0x3c3833), x, h + 0.3, z);
      windows(x - side * 6.5, z, w, h, side, glass, lit);
      // storefront + awning + sign board at street level
      box(0.5, 3.4, w * 0.7, M(0x2e2a26), x - side * 6.7, 1.7, z);
      box(2.6, 0.22, w * 0.72, M(i % 2 ? 0x7a3a2a : 0x3e5a4a), x - side * 7.6, 3.8, z, 0, side * 0.32);
      box(0.35, 1.5, w * 0.6, E(i % 2 ? 0xd86a3a : 0x8ac8b8, 0.5), x - side * 6.8, 5.1, z);
      col(x, z, 7.2, w / 2 + 0.4); });
    // elevated overpass crossing at z=-2 with broken span
    for (const s of [-1, 1]) { box(2.4, 8.6, 2.4, M(0x6a655c), 32 * s, 4.3, -2); col(32 * s, -2, 1.6);
      box(36, 1.1, 7.5, M(0x55504a), 40 * s, 9.2, -2, 0, s * 0.02); }
    box(30, 1.0, 7.5, M(0x4c4741), -4, 8.2, -2, 0, 0.16); // sagging broken deck over lane (overhead)
    for (let i = 0; i < 11; i++) box(0.28, 1.1, 0.28, M(0x3a3630), -48 + i * 5, 10.3, -5.4);
    // traffic lights + street lamps with warm glow
    for (const [x, z] of [[-21, 22], [21, 22], [-21, -12], [21, -34]]) {
      add(new THREE.CylinderGeometry(0.11, 0.14, 6.4, 8), M(0x33302c), x, 3.2, z);
      box(0.55, 1.5, 0.55, M(0x22201e), x, 6.6, z);
      add(new THREE.SphereGeometry(0.17, 10, 8), E(0xff3a2a, 1.4), x, 7.05, z + 0.3);
      add(new THREE.SphereGeometry(0.17, 10, 8), E(0x3aff7a, 0.25), x, 6.2, z + 0.3); col(x, z, 0.4); }
    // giant cigarette billboard + coffee cup sign (theme landmarks)
    box(1.2, 13, 1.2, M(0x44403a), -36, 6.5, -34); col(-36, -34, 0.9);
    box(15, 6.5, 0.5, M(0x2c2620), -36, 15.5, -34, 0.18);
    const cig = add(new THREE.CylinderGeometry(0.85, 0.85, 11, 14), M(0xe8e2d2, 0.6), -36, 15.5, -33.4, 0, 0, 1.25);
    add(new THREE.CylinderGeometry(0.87, 0.87, 2.2, 14), M(0xc89858, 0.6), -40.6, 13.2, -33.4, 0, 0, 1.25);
    add(new THREE.SphereGeometry(0.9, 12, 9), E(0xff6a22, 1.8), -31.6, 17.7, -33.4);
    box(1.1, 11, 1.1, M(0x44403a), 37, 5.5, 44); col(37, 44, 0.9);
    add(new THREE.CylinderGeometry(2.6, 1.9, 4.4, 16), M(0xe4dcc8, 0.5), 37, 13.2, 44);
    disc(2.45, M(0x3a2010, 0.25), 37, 44, 15.45);
    add(new THREE.TorusGeometry(1.7, 0.34, 8, 18, Math.PI), M(0xe4dcc8, 0.5), 39.8, 13.2, 44, 0, 0, -Math.PI / 2);
  }

  if (stage === 3) { // 危险沼泽: water/mud cover, S boardwalk, mangrove, huts
    flat(150, 150, groundTex(x => { noise(x, '#3f5232', ['#2e4026', '#54683e', '#26331f'], 1200);
      x.fillStyle = '#2c4a3e'; for (let i = 0; i < 9; i++) {
        x.beginPath(); x.ellipse((i * 83) % 256, (i * 127) % 256, 34, 18, i, 0, 7); x.fill(); } }, 9, 9), 0, 0, 0.05);
    const water = M(0x2e5a4a, 0.14, { envMapIntensity: 0.75 }),
      poison = M(0x5da832, 0.2, { emissive: 0x2e6a0e, emissiveIntensity: 0.55 }),
      mud = M(0x4a3e2a, 0.95), wood = M(0x5e4a32, 0.9), darkWood = M(0x3e3222, 0.95);
    for (const [x, z, r, p] of [[-31, 38, 11, 0], [32, 26, 9, 1], [-34, 8, 12, 0], [33, -6, 10, 0],
      [-31, -22, 11, 1], [31, -34, 9, 0], [0, -38, 15, 0], [-47, -40, 12, 0], [48, 42, 10, 1]])
      disc(r, p ? poison : water, x, z, 0.075);
    for (const [x, z, r] of [[-17, 18, 6], [18, -16, 7], [-19, -32, 5.5]]) disc(r, mud, x, z, 0.065);
    // winding S boardwalk spawn->boss (planks, low, walkable)
    for (let i = 0; i < 44; i++) { const z = 52 - i * 2.15, x = Math.sin(i * 0.42) * 5.2;
      box(4.6, 0.22, 1.9, i % 3 ? wood : darkWood, x, 0.24, z, Math.cos(i * 0.42) * 0.36);
      if (i % 4 === 0) for (const s of [-1, 1])
        add(new THREE.CylinderGeometry(0.11, 0.13, 1.5, 6), darkWood, x + s * 2.1, 0.75, z); }
    // mangrove/dead-tree forest closing in, asymmetric clusters
    const bark = M(0x3a3428, 0.95);
    for (const [x, z, s] of [[-28, 44, 1.2], [29, 40, 1.5], [-33, 24, 1.7], [27, 14, 1.1],
      [-27, 2, 1.45], [34, -14, 1.6], [-32, -16, 1.25], [28, -28, 1.4], [-38, -34, 1.8],
      [40, 30, 1.3], [-42, 34, 1.5], [42, -24, 1.2], [-44, -6, 1.35], [46, 8, 1.55]]) {
      deadTree(x, z, s, bark);
      for (let k = 0; k < 4; k++) // root arches into water
        add(new THREE.CylinderGeometry(0.09, 0.16, 2.6, 5), bark,
          x + Math.cos(k * 1.7) * 1.1, 0.8, z + Math.sin(k * 1.7) * 1.1,
          Math.sin(k * 1.7) * 0.7, 0, -Math.cos(k * 1.7) * 0.7); }
    // stilt hut cluster west + ruined pump tower east (no symmetric sheds)
    for (const [x, z, h, ry] of [[-45, 30, 5, 0.4], [-49, 12, 6.5, -0.3], [-44, -12, 5.5, 0.2], [46, -30, 7, -0.5]]) {
      for (const [dx, dz] of [[-3, -2.4], [3, -2.4], [-3, 2.4], [3, 2.4]])
        add(new THREE.CylinderGeometry(0.18, 0.22, 3.4, 6), darkWood, x + dx, 1.7, z + dz);
      box(7.6, h, 6.2, M(0x5c5240), x, 3.4 + h / 2, z, ry);
      add(new THREE.ConeGeometry(6.2, 3.2, 4), M(0x6e6238, 0.95), x, 3.4 + h + 1.6, z, 0, ry + Math.PI / 4, 0);
      box(0.3, 1.8, 1.6, E(0xffc873, 0.8), x + (x < 0 ? 3.9 : -3.9), 4.6, z);
      col(x, z, 4.1, 3.4); }
    // reed walls narrowing the route (visual, soft edges)
    const reed = M(0x46683a, 0.9);
    for (let i = 0; i < 90; i++) { const z = 46 - i * 1.05, side = i % 2 ? 1 : -1;
      const x = side * (23 + (i * 37 % 6)) + Math.sin(i) * 1.5;
      add(new THREE.CylinderGeometry(0.045, 0.075, 3.4 + (i % 4) * 0.6, 5), reed, x, 1.9, z,
        (i % 3 - 1) * 0.09, 0, side * 0.08); }
  }

  if (stage === 4) { // 原始森林军事基地: pine forest, snow hills, bunker, checkpoint
    flat(150, 150, groundTex(x => { noise(x, '#c3d2dc', ['#aebfc9', '#d8e4ec', '#93a8b4'], 700);
      x.fillStyle = '#5c6e5a'; for (let i = 0; i < 26; i++)
        x.fillRect((i * 97) % 256, (i * 61) % 256, 16, 7); }, 9, 9), 0, 0, 0.05);
    const green = M(0x2c4e36, 0.92), snow = M(0xe8f0f4, 0.9), ice = M(0x8fc4dc, 0.16,
      { envMapIntensity: 0.8, emissive: 0x1e5a7a, emissiveIntensity: 0.35 });
    // diagonal frozen river crossing the map
    flat(150, 13, ice, 0, -4, 0.07, 0.38);
    for (let i = 0; i < 12; i++) flat(7 + (i % 3) * 3, 0.5, M(0xeaf6fc, 0.5),
      -52 + i * 9.5, -4 + (i * 9.5 - 52) * -0.4 + (i % 3), 0.085, 0.38);
    // dense pine forest walls, asymmetric clearings
    for (let i = 0; i < 46; i++) { const side = i % 2 ? 1 : -1;
      const x = side * (35 + (i * 29 % 30)), z = 58 - Math.floor(i / 2) * 5.1 + (i % 3) * 1.7;
      if (Math.abs(z + 4) < 7 && Math.abs(x) < 42) continue; // river gap
      pine(x, z, 1.05 + (i % 4) * 0.28, green, snow); }
    for (const [x, z, s] of [[-27, 48, 1.3], [28, 44, 1.15], [-28, -30, 1.4], [27, -36, 1.25]])
      pine(x, z, s, green, snow);
    // snow hill mounds (terrain relief, colliders)
    for (const [x, z, r, h] of [[-42, 34, 9, 2.6], [43, 18, 11, 3.2], [-44, -18, 10, 2.9],
      [42, -32, 8.5, 2.4], [-56, -44, 13, 4], [58, 44, 12, 3.6]]) {
      const m = ell(sphere(r, snow, x, -r + h, z, 18, 12), 1, 1, 0.82); col(x, z, r * 0.45, r * 0.38); } // core only: slope edge walkable
    // military checkpoint arch + barrier at z=30 (overhead sign)
    for (const s of [-1, 1]) { box(1.4, 7.5, 1.4, M(0x4a5c3e), 20 * s, 3.75, 30); col(20 * s, 30, 1);
      box(5.5, 3.2, 4.5, M(0x55684a), 32 * s, 1.6, 30); col(32 * s, 30, 3, 2.5); } // 房子外移: 与拱门柱间留8m通道,Boss(直径5.2)能绕过不卡口袋
    box(42, 1.7, 0.6, M(0x36462e), 0, 7.9, 30);
    box(18, 1.1, 0.3, E(0xffd24a, 0.65), 0, 7.9, 30.45);
    box(13, 0.42, 0.42, M(0xd8d4c8), -8.5, 1.15, 30, 0, 0.5); // raised barrier arm
    box(13, 0.2, 0.44, M(0xb02318), -8.5, 1.15, 30, 0, 0.5);
    // concrete bunker east + trench lines west
    box(13, 4.6, 9, M(0x7c7a70), 47, 2.3, -14, -0.14); col(47, -14, 6.8, 4.8);
    box(14, 0.8, 10, M(0x5e5c54), 47, 5, -14, -0.14);
    box(0.4, 1.1, 6.5, M(0x1c1e1a), 40.4, 3.1, -14);
    add(new THREE.CylinderGeometry(0.16, 0.16, 9, 6), M(0x3a3e36), 51, 9, -17);
    add(new THREE.SphereGeometry(0.42, 10, 8), E(0xff4a3a, 1.5), 51, 13.6, -17);
    for (const z of [8, -20]) { flat(24, 3.4, M(0x6e7c84, 0.95), -41, z, 0.08);
      for (let i = 0; i < 8; i++) { const b = ell(sphere(0.62, M(0x8a7c5c), -51 + i * 2.9, 0.5, z + 2.2, 9, 7), 1.3, 0.65, 0.85); }
      col(-41, z + 2.2, 12, 0.8); }
    // watchtower + searchlight cones (emissive, no extra lights)
    for (const [x, z] of [[-49, -2], [51, 36]]) {
      for (const [dx, dz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]])
        add(new THREE.CylinderGeometry(0.16, 0.2, 10, 6), M(0x5a4632), x + dx, 5, z + dz, dz * 0.05, 0, -dx * 0.05);
      box(4.6, 2.6, 4.6, M(0x4a5c3e), x, 11.2, z);
      add(new THREE.ConeGeometry(3.9, 2, 4), M(0x36462e), x, 13.5, z, 0, Math.PI / 4, 0);
      add(new THREE.SphereGeometry(0.55, 12, 9), E(0xfff2c0, 1.6), x + (x < 0 ? 2.4 : -2.4), 11.4, z);
      col(x, z, 2.2); }
  }

  if (stage === 5) { // 城市废墟: leaning towers, crater, broken overpass, rubble
    flat(150, 150, groundTex(x => { noise(x, '#6e6258', ['#584e44', '#84766a', '#463e36'], 1100);
      x.strokeStyle = '#3a342e'; x.lineWidth = 2.5;
      for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo((i * 67) % 256, 0);
        x.lineTo((i * 67 + 90) % 256, 256); x.stroke(); } }, 9, 9), 0, 0, 0.05);
    const conc = M(0x8d867c, 0.95), concD = M(0x655e54, 0.95), rebar = M(0x4c3a30, 0.6, { metalness: 0.5 }),
      glass = M(0x2c3438, 0.3), lit = E(0xffb84a, 0.5);
    // crater center-west + rubble ring
    disc(13, M(0x4e463e, 0.98), -36, 6, 0.07); disc(8.5, M(0x3a342e, 0.98), -36, 6, 0.085);
    disc(4.5, E(0xff7a22, 0.55), -36, 6, 0.1);
    // leaning / half-collapsed towers (asymmetric skyline)
    const towers = [[-45, 40, 15, 30, 0.1], [-47, 10, 17, 19, -0.16], [-44, -24, 14, 36, 0.06],
      [45, 30, 16, 24, -0.12], [47, -2, 15, 33, 0.14], [44, -36, 17, 17, -0.2], [-48, -50, 15, 26, 0.08]];
    towers.forEach(([x, z, w, h, tilt], i) => {
      const side = Math.sign(x);
      box(13, h, w, i % 2 ? concD : conc, x, h / 2 - 1, z, (i % 3 - 1) * 0.12, tilt);
      box(13.6, 1, w + 0.6, concD, x + tilt * h * 0.5, h - 0.6, z, 0, tilt);
      windows(x - side * 6.5, z, w, h - 2, side, glass, lit);
      for (let k = 0; k < 5; k++) // exposed rebar at broken top
        add(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 5), rebar,
          x + (k - 2) * 2.2, h + 1.2, z + (k % 3 - 1) * 3, 0.3, 0, (k - 2) * 0.22);
      col(x, z, 7.4, w / 2 + 0.5); });
    // fallen tower slab across east side + broken overpass diagonal overhead
    box(9, 26, 12, concD, 51, 4.2, 8, 0.5, 1.32); col(51, 8, 8, 6.5);
    for (const [x, z] of [[-37, 26], [35, -18]]) { box(2.6, 10, 2.6, conc, x, 5, z); col(x, z, 1.7); }
    box(72, 1.2, 8, concD, -2, 10.6, 4, 0.62, 0.045);
    box(20, 1.1, 8, conc, 33, 7.6, -12, 0.62, -0.3); // collapsed span hanging
    for (let i = 0; i < 10; i++) add(new THREE.CylinderGeometry(0.07, 0.07, 3.6, 5), rebar,
      25 + i * 1.7, 5.6, -9 - i * 0.9, 0.2, 0, 0.15);
    // rubble mountains + dust-colored dead trees
    for (const [x, z, r, h] of [[-33, 30, 8, 3], [41, 22, 9, 3.6], [-34, -14, 8.5, 3.2],
      [33, -28, 7.5, 2.7], [0, 58, 10, 2.2], [-53, -38, 11, 4]]) {
      ell(sphere(r, concD, x, -r + h, z, 14, 10), 1, 1, 0.85); col(x, z, r * 0.45, r * 0.38); // core only
      for (let k = 0; k < 6; k++) box(1.4 + (k % 3), 0.7, 1.1, k % 2 ? conc : concD,
        x + ((k * 53) % 9 - 4), h * 0.55 + (k % 2), z + ((k * 29) % 7 - 3), k * 0.7, k * 0.2); }
    for (const [x, z, s] of [[-28, 46, 1.1], [29, 38, 1.3], [-29, -34, 1.2], [34, -44, 1.4]])
      deadTree(x, z, s, M(0x4a4038, 0.95));
    // burnt bus + car wrecks in lane edges
    for (const [x, z, ry] of [[-25, 18, 0.35], [25, -8, -0.5], [-25, -26, 0.15]]) {
      box(2.6, 2.2, 8.5, M(0x3c3833, 0.7, { metalness: 0.4 }), x, 1.5, z, ry, 0.05);
      box(2.4, 1, 7.6, M(0x24221f), x, 3, z, ry, 0.05); col(x, z, 1.8, 4.4); }
  }

  if (stage === 6) { // 永恒太阳城: grand plaza, colonnades, sun monument, screens
    const plaza = groundTex(x => { noise(x, '#9a8a76', ['#86765f', '#b0a088', '#746550'], 500);
      x.strokeStyle = '#5e5244'; x.lineWidth = 4;
      for (let i = 0; i <= 256; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke();
        x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); } }, 14, 14);
    flat(140, 140, plaza, 0, 0, 0.06);                          // stone plaza
    flat(150, 150, groundTex(x => noise(x, '#7d6a58', ['#685747', '#8f7c66']), 9, 9), 0, 0, 0.045);
    const stone = M(0xa89880, 0.8), stoneD = M(0x77685a, 0.85),
      gold = M(0xd89a2a, 0.35, { metalness: 0.8, emissive: 0x7a4204, emissiveIntensity: 0.55 }),
      red = M(0x8e1c12, 0.8), dark = M(0x3c3630, 0.85);
    // giant sun emblem inlaid in plaza center
    disc(11, gold, 0, 8, 0.085); disc(8.6, M(0x6e5c48, 0.85), 0, 8, 0.095);
    disc(5.2, E(0xffa02a, 0.8), 0, 8, 0.105);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2;
      flat(1.7, 5.5, gold, Math.sin(a) * 13.6, 8 + Math.cos(a) * 13.6, 0.085, -a); }
    // symmetric colonnades lining the plaza (palace wings)
    for (const s of [-1, 1]) {
      // wing segments leave two 10m archway gaps (z=-22,18) so flank routes
      // pass through the colonnade instead of hitting a continuous wall
      for (const [zc, len] of [[-40.5, 27], [-2, 30], [32.5, 19]]) {
        box(10, 17, len, stoneD, 51 * s, 8.5, zc); col(51 * s, zc, 5.4, len / 2); }
      box(11, 1.4, 98, gold, 51 * s, 17.6, -6);   // lintel over archways
      box(11, 2.2, 98, red, 51 * s, 15.4, -6);
      for (let i = 0; i < 11; i++) { const z = -50 + i * 9;
        if (Math.abs(z + 22) < 6 || Math.abs(z - 18) < 6) continue; // archway openings
        add(new THREE.CylinderGeometry(0.95, 1.1, 14.5, 12), stone, 44.5 * s, 7.25, z);
        box(2.5, 1, 2.5, gold, 44.5 * s, 14.9, z);
        box(2.5, 1.2, 2.5, stoneD, 44.5 * s, 0.6, z);
        if (i % 2 === 0) { // sun emblem + red banner between columns
          const d = add(new THREE.CylinderGeometry(1.5, 1.5, 0.3, 20), gold, 45.6 * s, 11.5, z + 4.5, 0, 0, Math.PI / 2);
          box(0.25, 6.5, 2.2, red, 45.6 * s, 6.4, z + 4.5); } }
      // propaganda screens on wing facades
      for (const z of [-34, 2, 34]) {
        box(0.5, 8.5, 13, dark, 45.7 * s, 10.5, z);
        box(0.3, 7.6, 12.1, E(0xd84a2a, 0.75), 45.35 * s, 10.5, z);
        const d = add(new THREE.CylinderGeometry(2.5, 2.5, 0.3, 22), E(0xffc84a, 1.1),
          45.1 * s, 10.5, z, 0, 0, Math.PI / 2); } }
    // leader statue + giant sun monument before the palace (north)
    box(16, 2.2, 10, stoneD, 0, 1.1, -53); col(0, -53, 8.4, 5.4);
    box(11, 2, 7.5, stone, 0, 3.1, -53);
    add(new THREE.CylinderGeometry(1.5, 2.1, 7.5, 12), stoneD, 0, 7.8, -53);       // robe body
    ell(sphere(2.5, stoneD, 0, 10.6, -52.6, 16, 12), 1, 1.12, 0.92);               // belly
    sphere(1.45, stone, 0, 13.6, -53, 16, 12);                                     // head
    add(new THREE.ConeGeometry(0.42, 0.9, 10), stone, 0, 13.5, -51.7, Math.PI / 2.4, 0, 0); // snout
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.55, 0.7, 6.4, 10), stoneD, 2.9 * s, 10.4, -53, 0, 0, s * 0.85); // raised arms
      sphere(0.85, stone, 5.4 * s, 13.2, -53, 12, 9); }
    const sunDisc = add(new THREE.CylinderGeometry(5.6, 5.6, 0.7, 28), gold, 0, 19.5, -55, Math.PI / 2, 0, 0);
    add(new THREE.CylinderGeometry(3.4, 3.4, 0.5, 24), E(0xffa02a, 1.2), 0, 19.5, -54.4, Math.PI / 2, 0, 0);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2;
      add(new THREE.ConeGeometry(0.75, 3.4, 7), gold,
        Math.sin(a) * 7.6, 19.5 + Math.cos(a) * 7.6, -55, 0, 0, -a); }
    // obelisks with gold tips flanking the avenue
    for (const [x, z] of [[-31, 36], [31, 36], [-31, -18], [31, -18]]) {
      box(3.4, 1.6, 3.4, stoneD, x, 0.8, z);
      add(new THREE.CylinderGeometry(0.75, 1.35, 12.5, 4), stone, x, 7.8, z, 0, Math.PI / 4, 0);
      add(new THREE.ConeGeometry(1.15, 2.2, 4), gold, x, 15.1, z, 0, Math.PI / 4, 0);
      box(0.3, 5.5, 1.9, red, x + (x < 0 ? 1.5 : -1.5), 5.2, z); col(x, z, 1.9); }
    // surveillance camera poles + searchlight towers (monitoring state)
    for (const [x, z] of [[-27, 48], [27, 20], [-27, -6], [27, -32]]) {
      add(new THREE.CylinderGeometry(0.14, 0.18, 8.5, 7), dark, x, 4.25, z);
      box(0.9, 0.55, 1.5, dark, x, 8.7, z, x < 0 ? 0.5 : -0.5);
      add(new THREE.SphereGeometry(0.2, 10, 8), E(0xff3a2a, 1.6), x, 8.7, z + 0.8); col(x, z, 0.45); }
    // grand steps south entrance + red carpet strip
    for (let i = 0; i < 4; i++) box(44 - i * 3, 0.5, 2.4, stoneD, 0, 0.25 + i * 0.0, 62 - i * 2.2);
    flat(9, 96, red, 0, 12, 0.075);
    flat(0.7, 96, gold, -5, 12, 0.08); flat(0.7, 96, gold, 5, 12, 0.08);
  }
  if (stage === 7) { // 冰封帝国: palace plaza, frozen river, steel wall, tsar statue
    const plaza = groundTex(x => { noise(x, '#aebfcc', ['#9db2c0', '#c2d2dc', '#8ea4b2'], 500);
      x.strokeStyle = '#6e828e'; x.lineWidth = 4;
      for (let i = 0; i <= 256; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke();
        x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); } }, 14, 14);
    flat(140, 140, plaza, 0, 0, 0.05);
    // frozen river band across midfield (walkable ice, cracks)
    const iceMat = M(0x9fd0e4, 0.18, { metalness: 0.05, envMapIntensity: 0.85, emissive: 0x1e4a62, emissiveIntensity: 0.35 });
    flat(150, 15, iceMat, 0, -6, 0.075);
    for (let i = 0; i < 14; i++) flat(6 + (i % 4) * 3, 0.28, M(0xe8f6fc, 0.3), -66 + i * 10, -11 + (i % 5) * 2.6, 0.085, i * 0.7);
    const stone = M(0x9aa8ae, 0.8), stoneD = M(0x5e6a72, 0.85),
      steel = M(0x2c3138, 0.38, { metalness: 0.8 }), crimson = M(0x6e1420, 0.85),
      gold = M(0xc9973f, 0.32, { metalness: 0.85, emissive: 0x5a3404, emissiveIntensity: 0.5 }),
      iceBlue = E(0x7ac4ee, 1.1), redLamp = E(0xff3a2a, 1.4);
    // tsar statue before palace (north): armored figure, cape, sword, eagle
    box(16, 2.2, 10, stoneD, 0, 1.1, -53); col(0, -53, 8.4, 5.4);
    box(11, 2, 7.5, stone, 0, 3.1, -53);
    add(new THREE.CylinderGeometry(1.7, 2.4, 8.5, 12), steel, 0, 8.3, -53);
    box(5.6, 7.5, 0.5, crimson, 0, 8.6, -54.6);
    sphere(1.5, stone, 0, 13.8, -53, 16, 12);
    add(new THREE.CylinderGeometry(1.55, 1.7, 1.1, 14), gold, 0, 15.2, -53);
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.6, 0.78, 6.8, 10), steel, 3.1 * s, 10.6, -53, 0, 0, s * 0.7);
      sphere(0.9, gold, 5.6 * s, 13.4, -53, 12, 9); }
    box(0.5, 9.5, 0.16, M(0xd8dee2, 0.2, { metalness: 0.95 }), 5.6, 8.2, -52.4);
    const eagle = add(new THREE.CylinderGeometry(2.6, 2.6, 0.5, 22), gold, 0, 19.8, -54.5, Math.PI / 2, 0, 0);
    add(new THREE.SphereGeometry(1.15, 16, 12), redLamp, 0, 19.8, -54.1);
    for (const sg of [-1, 1]) sphere(0.62, gold, 1.5 * sg, 20.9, -54.3, 12, 9);
    // obelisks + searchlights flanking avenue
    for (const [x, z] of [[-31, 36], [31, 36], [-31, -18], [31, -18]]) {
      box(3.4, 1.6, 3.4, stoneD, x, 0.8, z);
      add(new THREE.CylinderGeometry(0.75, 1.35, 12.5, 4), stone, x, 7.8, z, 0, Math.PI / 4, 0);
      add(new THREE.ConeGeometry(1.15, 2.2, 4), iceBlue, x, 15.1, z, 0, Math.PI / 4, 0);
      box(0.3, 5.5, 1.9, crimson, x + (x < 0 ? 1.5 : -1.5), 5.2, z); col(x, z, 1.9); }
    flat(9, 96, crimson, 0, 12, 0.065);
    flat(0.7, 96, gold, -5, 12, 0.07); flat(0.7, 96, gold, 5, 12, 0.07);
  }
}
