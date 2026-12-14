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
