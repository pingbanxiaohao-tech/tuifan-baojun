// Curved-geometry helpers: everything is spheres / capsules / lathes /
// rounded boxes / tubes — no raw sharp-edged BoxGeometry in hero models.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
export const sphere = (r, mat, x, y, z, w = 20, h = 14) =>
  mesh(new THREE.SphereGeometry(r, w, h), mat, x, y, z);
export const capsule = (r, len, mat, x, y, z) =>
  mesh(new THREE.CapsuleGeometry(r, len, 6, 14), mat, x, y, z);
export const cyl = (rt, rb, h, mat, x, y, z, seg = 24) =>
  mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z);
export const torus = (r, tube, mat, x, y, z, arc = Math.PI * 2) =>
  mesh(new THREE.TorusGeometry(r, tube, 10, 28, arc), mat, x, y, z);
export const rbox = (w, h, d, r, mat, x, y, z) =>
  mesh(new RoundedBoxGeometry(w, h, d, 4, r), mat, x, y, z);

// Lathe from [radius, y] profile points (bottom -> top), smooth shading.
export function lathe(profile, mat, x = 0, y = 0, z = 0, seg = 28) {
  const pts = profile.map(([r, py]) => new THREE.Vector2(Math.max(r, 0.001), py));
  return mesh(new THREE.LatheGeometry(pts, seg), mat, x, y, z);
}
// Scale a mesh non-uniformly (ellipsoids for bellies, cheeks, muscles).
export function ell(m, sx, sy, sz) { m.scale.set(sx, sy, sz); return m; }
export function group(x = 0, y = 0, z = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); return g;
}


// ---- 3A phase 3: pure-code model detail kit (boss/minion/player/weapons) ----
// All pieces reuse caller materials so mergeByMaterial folds them into the
// joint's existing draw calls; nothing here adds a light or a new texture.

// High-segment sphere for hero masses (skull/belly/shoulder) that fill the
// screen; small parts keep the cheap sphere() above.
export const hsphere = (r, mat, x, y, z) =>
  mesh(new THREE.SphereGeometry(r, 30, 22), mat, x, y, z);

// Muscle belly: capsule deformed along its length — fat bulge offset toward
// one end, tapered tendons, slight two-lobe split (biceps/quad/calf read).
// Axis is local +Y like capsule(); rotate the mesh to aim it.
export function muscle(r, len, mat, x, y, z, { bulge = 0.22, at = 0.18, lobe = 0.10 } = {}) {
  const geo = new THREE.CapsuleGeometry(r, len, 6, 16);
  const pos = geo.attributes.position, half = len / 2 + r;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    const t = THREE.MathUtils.clamp(py / half, -1, 1);          // -1..1 along limb
    const belly = 1 + bulge * Math.exp(-((t - at) ** 2) / 0.16)
      - 0.16 * Math.pow(Math.abs(t), 3);                        // tendon taper
    const split = 1 - lobe * Math.exp(-(px * px) / (r * r * 0.18))
      * Math.exp(-((t - at) ** 2) / 0.3);                       // groove between lobes
    pos.setXYZ(i, px * belly, py, pz * belly * split);
  }
  geo.computeVertexNormals();
  return mesh(geo, mat, x, y, z);
}

// Skin/fat fold: flattened partial torus hugging a surface (neck rolls,
// belly creases, knuckle/elbow folds, uniform bunching). Lies in XY plane
// facing +Z; caller rotates/scales to wrap the body part.
export function fold(parent, x, y, z, R, tube, mat, { arc = Math.PI * 1.25, rz = 0, rx = 0, flat = 0.55 } = {}) {
  const m = mesh(new THREE.TorusGeometry(R, tube, 7, 20, arc), mat, x, y, z); // low-seg: folds are accent, not hero
  m.rotation.set(rx, 0, rz); m.scale.set(1, 1, flat);
  m.castShadow = false; parent.add(m); return m;
}

// Vein / tendon / cable: tapered tube through points (radius shrinks by
// building 2-3 chained tubes is overkill — constant r, low seg, merged).
export function vein(parent, pts, r, mat, seg = 16) {
  const m = mesh(new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, 6), mat);
  m.castShadow = false; parent.add(m); return m;
}

// Stitch row: short dashes along a line (sewn wounds, uniform seams,
// leather edging). dir is the row direction, dashes cross it.
export function stitches(parent, x, y, z, n, step, mat, { rz = 0, len = 0.09, r = 0.014 } = {}) {
  const g = group(x, y, z); g.rotation.z = rz; parent.add(g);
  for (let i = 0; i < n; i++) {
    const d = mesh(new THREE.CapsuleGeometry(r, len, 3, 8), mat, (i - (n - 1) / 2) * step, 0, 0); // low-seg dash
    d.rotation.z = Math.PI / 2 + (i % 2 ? 0.35 : -0.35);
    d.castShadow = false; g.add(d);
  }
  return g;
}

// Rivet / bolt / stud row along a line or arc (armor, weapon receivers,
// boots, belts). Arc mode: centre (x,y), radius R, angles a0..a1 in XY.
export function rivets(parent, mat, { x = 0, y = 0, z = 0, n = 5, r = 0.03,
    dx = 0.12, dy = 0, R = 0, a0 = 0, a1 = Math.PI } = {}) {
  for (let i = 0; i < n; i++) {
    let px, py;
    if (R > 0) { const a = a0 + (a1 - a0) * (n === 1 ? 0.5 : i / (n - 1));
      px = x + Math.cos(a) * R; py = y + Math.sin(a) * R; }
    else { px = x + dx * (i - (n - 1) / 2); py = y + dy * (i - (n - 1) / 2); }
    const m = ell(sphere(r, mat, px, py, z, 8, 6), 1, 1, 0.62);
    m.castShadow = false; parent.add(m);
  }
}

// Fur/hair tuft cluster: downward cones with jitter (manes, shaggy limbs,
// beard edges). Deterministic via caller-seeded rnd if supplied.
export function tufts(parent, mat, { x = 0, y = 0, z = 0, n = 8, spread = 0.5,
    len = 0.5, r = 0.09, rnd = Math.random, tilt = 0.5 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = (i / Math.max(n - 1, 1) - 0.5) * 2;
    const m = mesh(new THREE.ConeGeometry(r * (0.8 + rnd() * 0.5), len * (0.75 + rnd() * 0.6), 7),
      mat, x + a * spread, y - Math.abs(a) * spread * 0.35, z + (rnd() - 0.5) * spread * 0.5);
    m.rotation.set(tilt, 0, Math.PI + a * 0.55);
    m.castShadow = false; parent.add(m);
  }
}

// Baked vertex AO + grime mottle (phase 3): multiplies material colour per
// vertex — down-facing and ground-contact vertices darken, a low-frequency
// noise breaks flat colour into dirty skin/cloth/metal wear. Zero runtime
// cost (vertex colours), no extra draw calls. Call AFTER merging, BEFORE
// grimify (grimify clones materials and keeps vertexColors). Emissive
// eyes/weak cores, transparent sacs/steam and userData.noAO are skipped so
// animated glow materials are never cloned away from their update closure.
export function bakeVertexAO(root, { strength = 0.34, dirt = 0.5, groundY = 0.55, seed = 3 } = {}) {
  root.updateWorldMatrix(true, true);
  const v = new THREE.Vector3(), nv = new THREE.Vector3();
  const nm = new THREE.Matrix3();
  const matCache = new Map(); // one AO clone per source material (draw-state sharing)
  root.traverse(o => {
    if (!o.isMesh || o.userData.aoDone || o.userData.noAO) return;
    const m = o.material;
    if (!m || m.transparent || (m.emissive && m.emissive.getHex() !== 0 && (m.emissiveIntensity || 0) > 0.04)) return; // animated glow mats stay un-cloned
    const geo = o.geometry;
    if (!geo.attributes.position || !geo.attributes.normal) return;
    o.userData.aoDone = true;
    if (!m.vertexColors) {
      if (!matCache.has(m.uuid)) { const c = m.clone(); c.vertexColors = true; matCache.set(m.uuid, c); }
      o.material = matCache.get(m.uuid);
    }
    nm.getNormalMatrix(o.matrixWorld);
    const pos = geo.attributes.position, nor = geo.attributes.normal;
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      nv.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
      const down = THREE.MathUtils.clamp(0.5 - nv.y * 0.5, 0, 1);      // underside shade
      const ground = THREE.MathUtils.clamp(1 - v.y / Math.max(groundY, 0.01), 0, 1);
      const mottle = 0.5 + 0.5 * Math.sin(v.x * 5.1 + seed) * Math.sin(v.y * 4.3 + seed * 1.7)
        * Math.sin(v.z * 5.7 + seed * 0.6);
      let ao = 1 - strength * (down * down * 0.75 + ground * ground * 0.55)
        - dirt * 0.13 * mottle;
      ao = THREE.MathUtils.clamp(ao, 0.42, 1.04);
      // grime tints slightly warm-brown in the darkest spots, wear stays neutral
      col[i * 3] = ao; col[i * 3 + 1] = ao * (1 - dirt * 0.05 * down);
      col[i * 3 + 2] = ao * (1 - dirt * 0.11 * down);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  });
  return root;
}

// 去卡通化 (user 2026-12-15: 太卡通没有压迫感): darken + desaturate every
// material, raise roughness, kill env sheen, and gnarl silhouettes with
// deterministic position-noise displacement so smooth spheres read as rough
// hide/fur/muscle instead of plush toys. Emissive eyes/weak cores and
// transparent steam/sacs are left alone so they still glow against the dark.
// Materials are cloned (shared MAT entries must not be mutated).
export function grimify(root, { dark = 0.6, desat = 0.45, noise = 1, seed = 7, maxL = 0.68 } = {}) {
  const matCache = new Map();
  const grimMat = (m) => {
    if (matCache.has(m.uuid)) return matCache.get(m.uuid);
    const c = m.clone();
    // Phase 2: snow / wet-ice (userData.bright or clearcoat) must stay
    // bright daytime and keep its wet film — grimify only kisses it.
    const bright = !!(c.userData && c.userData.bright) || (c.clearcoat || 0) > 0;
    const dk = bright ? Math.max(dark, 0.92) : dark;
    const ds = bright ? desat * 0.4 : desat;
    const ml = bright ? Math.max(maxL, 0.82) : maxL;
    if (c.color) {
      const hsl = {}; c.color.getHSL(hsl);
      // textured mats start white: tint them dirty grey-brown; coloured
      // mats get desaturated + darkened toward grime.
      if (!bright && hsl.l > 0.92 && hsl.s < 0.08) c.color.setHex(0xa89880).multiplyScalar(dark + 0.35);
      else c.color.setHSL(hsl.h, hsl.s * (1 - ds), Math.min(ml, hsl.l * dk));
    }
    if ('roughness' in c) c.roughness = Math.min(1, c.roughness + (bright ? 0.05 : 0.28));
    if ('envMapIntensity' in c) c.envMapIntensity *= bright ? 0.9 : 0.75; // HDRI反射不被三重衰减吃掉
    if (c.bumpMap) c.bumpScale = (c.bumpScale || 0.5) * 2.1;
    if (c.normalMap && c.normalScale) { // phase 3: relief reads at boss distance
      c.normalScale.set(Math.min(c.normalScale.x * 1.3, 1.25), Math.min(c.normalScale.y * 1.3, 1.25)); }
    if (c.emissive && c.emissiveIntensity < 1) c.emissiveIntensity *= 0.55;
    matCache.set(m.uuid, c);
    return c;
  };
  root.traverse(o => {
    if (!o.isMesh || o.userData.grimDone) return;
    o.userData.grimDone = true;
    const m = o.material;
    if (!m || (m.transparent && m.opacity < 0.55) || (m.emissiveIntensity > 1.2)) return; // eyes/weak/steam keep glow; honey/sac/ice still darken
    o.material = grimMat(m);
    // gnarl: displace along normals by position-hash noise (coincident
    // vertices share displacement, so merged seams stay closed)
    const geo = o.geometry;
    if (!geo.attributes.position || !geo.attributes.normal) return;
    geo.computeBoundingBox();
    const size = new THREE.Vector3(); geo.boundingBox.getSize(size);
    const span = Math.max(size.x, size.y, size.z);
    if (span < 0.12 || Math.min(size.x, size.y, size.z) < 0.015) return; // skip teeth tips/flags
    const amp = Math.min(0.05, span * 0.022) * noise;
    const pos = geo.attributes.position, nor = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const n = Math.sin(x * 9.1 + seed) * Math.sin(y * 7.3 + seed * 1.7)
        + 0.6 * Math.sin(z * 11.7 + x * 5.2 + seed * 0.6)
        + 0.4 * Math.sin((x + y + z) * 17.3 + seed * 2.9);
      const d = n * amp * 0.55;
      pos.setXYZ(i, x + nor.getX(i) * d, y + nor.getY(i) * d, z + nor.getZ(i) * d);
    }
    pos.needsUpdate = true;
    geo.computeBoundingSphere();
  });
  return root;
}

// Scar slash: 3 parallel dark-red gouges lying on a surface facing +Z.
export function scarSlash(parent, x, y, z, len = 0.7, rz = 0.6, mat = null) {
  const g = group(x, y, z); g.rotation.z = rz; parent.add(g);
  const scarMat = mat || new THREE.MeshStandardMaterial({
    color: 0x4d0d10, roughness: 0.38, envMapIntensity: 0.5 });
  const fleshMat = new THREE.MeshStandardMaterial({
    color: 0x8a5a4a, roughness: 0.55, envMapIntensity: 0.35 });
  for (let i = -1; i <= 1; i++) {
    const cut = ell(sphere(0.09, scarMat, i * 0.17, 0, 0, 10, 8), 0.55, len * 2.4, 0.35);
    cut.castShadow = false; g.add(cut);
    const lip = ell(sphere(0.07, fleshMat, i * 0.17 + 0.07, 0, -0.01, 10, 8), 0.4, len * 2.1, 0.3);
    lip.castShadow = false; g.add(lip);
  }
  return g;
}

// Merge all descendant meshes by material (baking transforms relative to root).
// Skips subtrees flagged userData.noMerge (animated markers etc.).
// This is the main draw-call control: static stage geometry -> ~1 call/material.
export function mergeByMaterial(root, opts = {}) { // opts.sector: 按世界坐标分区合并, 恢复视锥/阴影裁剪(整图合并永不裁剪)
  root.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const byMat = new Map(); const remove = []; const pending = [];
  root.traverse(o => {
    if (o !== root && o.userData.noMerge) { o.traverse(c => c.userData._skip = true); }
  });
  root.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh || o.userData._skip || o.userData.noMerge) return;
    if (Array.isArray(o.material)) return; // multi-material GLTF parts keep groups
    let geo = o.geometry.clone();
    // 内存(20270101-1209): 不再 toNonIndexed 展开——非索引把共享顶点复制
    // 约3份, 七关几何属性 155-187MB。保索引合并(mergeGeometries 支持全
    // 索引), 渲染结果逐顶点一致; 组内混有非索引几何时只把那几个
    // mergeVertices 焊回索引(容差1e-6m, 同源顶点浮点一致)。
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    // keep only common attributes so geometries can merge
    for (const k of Object.keys(geo.attributes))
      if (!['position', 'normal', 'uv', 'color'].includes(k)) geo.deleteAttribute(k);
    // 材质无任何贴图槽时 uv 永不进着色器(无 onBeforeCompile 自定义),
    // 删掉省 8B/顶点; 有贴图槽才补齐缺失 uv 保证可合并。
    const MAP_SLOTS = ['map','normalMap','roughnessMap','metalnessMap','aoMap',
      'emissiveMap','bumpMap','alphaMap','lightMap','displacementMap',
      'specularMap','clearcoatMap','clearcoatNormalMap','clearcoatRoughnessMap',
      'sheenColorMap','sheenRoughnessMap','transmissionMap','thicknessMap',
      'iridescenceMap','specularIntensityMap','specularColorMap',
      'anisotropyMap','gradientMap','matcap'];
    const usesUv = o.material.isShaderMaterial || o.material.isRawShaderMaterial ||
      MAP_SLOTS.some(s => o.material[s]);
    if (!usesUv) geo.deleteAttribute('uv');
    else if (!geo.attributes.uv) {
      const n = geo.attributes.position.count;
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    }
    if (!geo.attributes.normal) { // 法线缺失的自定义几何补齐, 否则组内属性不一致合并失败
      const n = geo.attributes.position.count;
      const up = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) up[i * 3 + 1] = 1;
      geo.setAttribute('normal', new THREE.BufferAttribute(up, 3));
    }
    const baseKey = o.material.uuid + '|' + (o.castShadow?1:0) + (o.receiveShadow?1:0); // 阴影标志不同不合并, 免镂空围栏被 OR 成实心影
    let center = null;
    if (opts.sector) { geo.computeBoundingBox(); center = geo.boundingBox.getCenter(new THREE.Vector3()); }
    pending.push({ baseKey, geo, center, mat: o.material, cast: o.castShadow,
      recv: o.receiveShadow, grim: !!o.userData.grimDone });
    remove.push(o);
  });
  // 只对大材质组分区(小组合并整图 draw call 更省; 大组整图永不裁剪才是热点)
  const totals = new Map();
  for (const p of pending) totals.set(p.baseKey,
    (totals.get(p.baseKey) || 0) +
    (p.geo.index ? p.geo.index.count : p.geo.attributes.position.count) / 3);
  for (const p of pending) {
    const sector = (opts.sector && totals.get(p.baseKey) > 8000 && p.center)
      ? '|' + Math.floor(p.center.x / opts.sector) + ',' + Math.floor(p.center.z / opts.sector) : '';
    const key = p.baseKey + sector;
    if (!byMat.has(key)) byMat.set(key, { mat: p.mat, geos: [], cast: false, recv: false, grim: false });
    const e = byMat.get(key); e.geos.push(p.geo);
    e.cast = e.cast || p.cast; e.recv = e.recv || p.recv; e.grim = e.grim || p.grim;
  }
  remove.forEach(o => o.parent && o.parent.remove(o));
  for (const e of byMat.values()) {
    // vertex-colour AO: geometries without colour get white so one merged
    // material can carry vertexColors for the whole group (材质已开
    // vertexColors 而全组无 color 时同样补白, 否则缺失属性读黑)
    if (e.mat.vertexColors || e.geos.some(g => g.attributes.color))
      for (const g of e.geos) if (!g.attributes.color) {
        const n = g.attributes.position.count;
        const white = new Float32Array(n * 3).fill(1);
        g.setAttribute('color', new THREE.BufferAttribute(white, 3));
      }
    // 组内索引一致性: 全索引直接合并; 混有非索引的先焊回索引;
    // 带 morph 的几何维持旧展开路径(合并语义不变)。
    let geos = e.geos;
    if (geos.some(g => !g.index)) {
      if (geos.some(g => g.morphAttributes && Object.keys(g.morphAttributes).length))
        geos = geos.map(g => g.index ? g.toNonIndexed() : g);
      else geos = geos.map(g => g.index ? g : mergeVertices(g, 1e-6));
    }
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    let mat = e.mat;
    if (merged.attributes.color && !mat.vertexColors) {
      mat = mat.clone(); mat.vertexColors = true;
    }
    const m = new THREE.Mesh(merged, mat);
    m.castShadow = e.cast; m.receiveShadow = e.recv; if (e.grim) m.userData.grimDone = true;
    root.add(m);
  }
  root.traverse(o => delete o.userData._skip);
  return root;
}

// Re-merge every joint group in a parts table after adding detail pieces:
// child joints are flagged noMerge first so a parent merge can never bake
// away a child's animation. Root/body/rig stay unmerged (game owns them);
// mesh parts (belly/weakCore/eyes) are skipped — their identity matters.
export function remergeJoints(P) {
  const joints = Object.values(P).filter(o => o && o.isGroup
    && o !== P.root && o !== P.body);
  for (const j of joints) j.userData.noMerge = true;
  // Protect every other named part from parent merges: animated meshes
  // (belly/weakCore/tongue/scarfTail/pack/vent caps) and array parts
  // (flags/ice clusters/steam/bees/player guns) keep their identity.
  for (const v of Object.values(P)) {
    const items = Array.isArray(v) ? v : [v];
    for (const it of items) {
      if (!it) continue;
      if (it.isMesh) it.userData.noMerge = true;
      if (it.isGroup && it !== P.root && it !== P.body) it.userData.noMerge = true;
      if (it.g && it.g.isGroup) it.g.userData.noMerge = true;
      if (it.wingL) it.wingL.userData.noMerge = true;
      if (it.wingR) it.wingR.userData.noMerge = true;
    }
  }
  for (const j of joints) mergeByMaterial(j);
  return P;
}
