// Curved-geometry helpers: everything is spheres / capsules / lathes /
// rounded boxes / tubes — no raw sharp-edged BoxGeometry in hero models.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
    if ('envMapIntensity' in c) c.envMapIntensity *= bright ? 0.9 : 0.4;
    if (c.bumpMap) c.bumpScale = (c.bumpScale || 0.5) * 2.1;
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
export function mergeByMaterial(root) {
  root.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const byMat = new Map(); const remove = [];
  root.traverse(o => {
    if (o !== root && o.userData.noMerge) { o.traverse(c => c.userData._skip = true); }
  });
  root.traverse(o => {
    if (!o.isMesh || o.userData._skip || o.userData.noMerge) return;
    let geo = o.geometry.clone();
    if (geo.index) geo = geo.toNonIndexed(); // uniform non-indexed for merging
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    // keep only common attributes so geometries can merge
    for (const k of Object.keys(geo.attributes))
      if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    if (!geo.attributes.uv) {
      const n = geo.attributes.position.count;
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    }
    const key = o.material.uuid;
    if (!byMat.has(key)) byMat.set(key, { mat: o.material, geos: [], cast: false, recv: false });
    const e = byMat.get(key); e.geos.push(geo);
    e.cast = e.cast || o.castShadow; e.recv = e.recv || o.receiveShadow;
    remove.push(o);
  });
  remove.forEach(o => o.parent && o.parent.remove(o));
  for (const e of byMat.values()) {
    const merged = mergeGeometries(e.geos, false);
    if (!merged) continue;
    const m = new THREE.Mesh(merged, e.mat);
    m.castShadow = e.cast; m.receiveShadow = e.recv;
    root.add(m);
  }
  root.traverse(o => delete o.userData._skip);
  return root;
}
