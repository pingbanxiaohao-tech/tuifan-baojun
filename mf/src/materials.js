// Shared PBR materials. All textures are original procedural work
// (tools/make_textures.py, inlined by tools/embed_textures.py).
// 3A phase 2: 1024 key color maps + real normal maps (height-derived) +
// roughness maps + metalness maps for metals. Normal replaces the old
// bump-from-roughness trick (one less texture fetch, correct lighting).
import * as THREE from 'three';
import { TEX_DATA } from './textures-data.js?v=20261215-1645'; // 内联贴图：线上 mf/ 无 assets 目录，必须走 data URL，否则贴图404全黑

const loader = new THREE.TextureLoader();
const cache = new Map();

export function tex(name, rx = 1, ry = 1, srgb = true, aniso = 8) { // aniso cap 8: Android bandwidth
  const key = `${name}|${rx}|${ry}|${srgb}|${aniso}`;
  if (cache.has(key)) return cache.get(key);
  const t = loader.load(TEX_DATA[name] || `./assets/textures/${name}.jpg`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, t);
  return t;
}

// Per-surface PBR defaults: normal strength (restrained, no plastic look),
// metalness, env reflection. Stone/wood/cloth/skin stay dielectric; only
// gunmetal/rustmetal are metallic (rust patches drop out via metalnessMap).
const SURFACE = {
  ground:    { normal: 0.55, metalness: 0,    env: 0.30 },
  brick:     { normal: 0.85, metalness: 0,    env: 0.35 },
  concrete:  { normal: 0.50, metalness: 0,    env: 0.35 },
  curedmeat: { normal: 0.50, metalness: 0,    env: 0.55 },
  wood:      { normal: 0.65, metalness: 0,    env: 0.32 },
  cloth:     { normal: 0.35, metalness: 0,    env: 0.18 },
  rustmetal: { normal: 0.60, metalness: 0.85, env: 0.75 },
  gunmetal:  { normal: 0.30, metalness: 0.95, env: 1.15 },
};

// name = texture base name; expects <name> + <name>_rough + <name>_normal
// (+ <name>_metal for metals) in TEX_DATA. `bump` is kept as the call-site
// relief dial (existing scenes pass 0.25-1.4) and scales normalScale.
export function pbr(name, { rx = 1, ry = 1, color = 0xffffff, roughness = 1,
  metalness, bump = 0.6, env } = {}) {
  const s = SURFACE[name] || { normal: 0.5, metalness: 0, env: 0.4 };
  const ns = Math.min(1.15, Math.max(0.08, s.normal * (0.45 + bump * 0.62)));
  const mat = new THREE.MeshStandardMaterial({
    map: tex(name, rx, ry),
    roughnessMap: tex(name + '_rough', rx, ry, false, 4),
    normalMap: TEX_DATA[name + '_normal'] ? tex(name + '_normal', rx, ry, false, 4) : null,
    normalScale: new THREE.Vector2(ns, ns),
    color, roughness,
    metalness: metalness !== undefined ? metalness : s.metalness,
    envMapIntensity: (env !== undefined ? env : s.env) * 0.8,
  });
  if (TEX_DATA[name + '_metal'])
    mat.metalnessMap = tex(name + '_metal', rx, ry, false, 4);
  return mat;
}

// Faint fabric/skin relief for plain-color materials (shared cloth normal).
function fabricNormal(scale, rx = 3, ry = 3) {
  return { normalMap: tex('cloth_normal', rx, ry, false, 4),
           normalScale: new THREE.Vector2(scale, scale) };
}


// ---- Phase-2 theme surfaces: snow / wet ice / standing liquid ----
// Runtime canvas textures (512, seeded, zero download bytes): snow gets
// drift blotches + sparkle grain, ice gets fracture webs + trapped
// bubbles; both derive a real normal map via normalFromTex below.
// Wet ice / water / honey use MeshPhysicalMaterial clearcoat: a glossy
// wet film over a rougher base, env reflection kept restrained so
// daytime snow/ice never blows out on a phone screen.
const _surfTex = {};
function surfaceTex(kind) {
  if (_surfTex[kind]) return _surfTex[kind];
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d');
  let seed = kind === 'snow' ? 20261215 : 987123;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  x.fillStyle = kind === 'snow' ? '#eef4f9' : '#a9cede'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 300; i++) { // soft drift / depth blotches (wrap-drawn)
    const px = rnd() * S, py = rnd() * S, r = 16 + rnd() * 74;
    x.fillStyle = kind === 'snow'
      ? (rnd() < 0.5 ? `rgba(205,222,238,${0.05 + rnd() * 0.13})` : `rgba(255,255,255,${0.06 + rnd() * 0.14})`)
      : (rnd() < 0.5 ? `rgba(225,243,250,${0.05 + rnd() * 0.16})` : `rgba(96,150,185,${0.05 + rnd() * 0.15})`);
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      x.beginPath(); x.ellipse(px + ox, py + oy, r, r * (0.35 + rnd() * 0.3), rnd() * 3, 0, 7); x.fill(); }
  }
  if (kind === 'ice') for (let i = 0; i < 52; i++) { // fracture webs
    let px = rnd() * S, py = rnd() * S, a = rnd() * Math.PI * 2;
    x.strokeStyle = i % 4 === 0 ? 'rgba(40,78,100,.55)' : 'rgba(242,250,255,.7)';
    x.lineWidth = i % 4 === 0 ? 2.2 : 1.3; x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 7; k++) { a += (rnd() - 0.5) * 1.1;
      px += Math.cos(a) * (18 + rnd() * 40); py += Math.sin(a) * (18 + rnd() * 40); x.lineTo(px, py); }
    x.stroke();
  }
  for (let i = 0; i < (kind === 'snow' ? 2600 : 700); i++) { // sparkle / bubbles
    x.fillStyle = `rgba(255,255,255,${0.12 + rnd() * 0.4})`;
    x.beginPath(); x.arc(rnd() * S, rnd() * S, 0.6 + rnd() * (kind === 'snow' ? 1.4 : 2.2), 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(kind === 'snow' ? 6 : 4, kind === 'snow' ? 6 : 4);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  _surfTex[kind] = t; return t;
}
function surfaceNormal(kind, strength) {
  const n = normalFromTex(surfaceTex(kind), strength);
  if (n) n.repeat.copy(surfaceTex(kind).repeat);
  return n;
}
// Snow: textured + normal relief, stays bright in daytime (grimify
// honours userData.bright). Colour is blue-white, not pure white, so
// the map product reads as shaded snow instead of blown-out paper.
export function snowMat(color = 0xcfe0ec) {
  const m = new THREE.MeshStandardMaterial({ map: surfaceTex('snow'), color,
    roughness: 0.88, metalness: 0, envMapIntensity: 0.3,
    normalMap: surfaceNormal('snow', 1.1), normalScale: new THREE.Vector2(0.32, 0.32) });
  m.userData.bright = true; return m;
}
// Wet ice: clearcoat film (wet sheen) over cracked-ice base.
export function wetIce({ color = 0xa8d4e8, opacity = 1, emissive = 0x000000,
  emissiveIntensity = 1, map = null, roughness = 0.36, env = 0.55 } = {}) {
  const base = map || surfaceTex('ice');
  const n = map ? normalFromTex(map, 1.4) : surfaceNormal('ice', 1.4);
  if (n && map) n.repeat.copy(map.repeat);
  const m = new THREE.MeshPhysicalMaterial({ map: base, color, roughness,
    metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.16,
    normalMap: n, normalScale: new THREE.Vector2(0.38, 0.38),
    envMapIntensity: env, emissive, emissiveIntensity,
    transparent: opacity < 1, opacity });
  m.userData.bright = true; return m;
}
// Standing liquid (puddle / swamp water / honey): clearcoat wet film.
export function wetSurface({ color, opacity = 1, emissive = 0x000000,
  emissiveIntensity = 1, roughness = 0.42, env = 0.45 } = {}) {
  return new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: env,
    emissive, emissiveIntensity, transparent: opacity < 1, opacity });
}

export const MAT = {
  get ground()    { return pbr('ground',    { rx: 22, ry: 22, bump: 1.0, env: 0.3, color: 0x9a8d80 }); },
  get brick()     { return pbr('brick',     { rx: 3, ry: 1.6, bump: 1.4 }); },
  get brickFar()  { return pbr('brick',     { rx: 6, ry: 2.4, bump: 1.0, color: 0xbfae9f }); },
  get concrete()  { return pbr('concrete',  { rx: 2, ry: 1, bump: 0.9 }); },
  get rustMetal() { return pbr('rustmetal', { rx: 2, ry: 2, metalness: 0.55, bump: 0.8, env: 0.8 }); },
  get meat()      { return pbr('curedmeat', { rx: 2, ry: 2, bump: 0.35, env: 0.45 }); },
  get meatSmall() { return pbr('curedmeat', { rx: 1, ry: 1, bump: 0.25, env: 0.7 }); },
  // monster Boss skin: smoked 腊肉 — fat/lean strata texture at large scale
  // (low repeat so the layers read), oily sheen, strong bump for dried cracks.
  get meatMonster()      { return pbr('curedmeat', { rx: 2, ry: 1.4, bump: 0.9, env: 0.8, roughness: 0.5 }); },
  get meatMonsterSmall() { return pbr('curedmeat', { rx: 0.8, ry: 0.8, bump: 0.65, env: 0.9, roughness: 0.45 }); },
  // hanging 腊肉条 strips: same texture, darker smoke tint
  get meatStrip() { return pbr('curedmeat', { rx: 0.7, ry: 1.6, bump: 0.7, env: 0.85, roughness: 0.42, color: 0xb98a72 }); },
  get sausage()   { return pbr('curedmeat', { rx: 1, ry: 1, bump: 0.3, env: 1.0, roughness: 0.26, color: 0x8a4632 }); },
  // cured-fat cream (cut-face layers / fat bands), hemp rope, butcher apron
  fatCream: new THREE.MeshStandardMaterial({ color: 0xd6ab7c, roughness: 0.34, envMapIntensity: 0.95 }),
  hemp:     new THREE.MeshStandardMaterial({ color: 0xa8895c, roughness: 0.95, envMapIntensity: 0.25, ...fabricNormal(0.3, 2, 2) }),
  apron:    new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.82, envMapIntensity: 0.35, ...fabricNormal(0.22) }),
  saltMat:  new THREE.MeshStandardMaterial({ color: 0xf0e9d8, roughness: 0.55, envMapIntensity: 0.6 }),
  get clothTattered() { return pbr('cloth', { rx: 3, ry: 3, bump: 0.4, env: 0.2, roughness: 0.95, color: 0x6f7460 }); },
  get cloth()     { return pbr('cloth',     { rx: 3, ry: 3, bump: 0.25, env: 0.3 }); },
  get clothDark() { return pbr('cloth',     { rx: 3, ry: 3, bump: 0.25, env: 0.3, color: 0x8a8f7a }); },
  get wood()      { return pbr('wood',      { rx: 1.5, ry: 1.5, bump: 0.7 }); },
  get gunmetal()  { return pbr('gunmetal',  { rx: 2, ry: 2, metalness: 0.8, bump: 0.15, env: 1.25, color: 0xc9ced2 }); },
  get darkMetal() { return pbr('gunmetal',  { rx: 1, ry: 1, metalness: 0.8, color: 0x9aa0a4, bump: 0.1, env: 1.0 }); },
  gold:   new THREE.MeshStandardMaterial({ color: 0xc9973f, metalness: 1, roughness: 0.32, envMapIntensity: 1.3 }),
  brass:  new THREE.MeshStandardMaterial({ color: 0xa87f3d, metalness: 1, roughness: 0.42, envMapIntensity: 1.1 }),
  leather:new THREE.MeshStandardMaterial({ color: 0x4a3220, roughness: 0.68, metalness: 0, envMapIntensity: 0.5, ...fabricNormal(0.14, 2, 2) }),
  glove:  new THREE.MeshStandardMaterial({ color: 0x3d3a33, roughness: 0.9, envMapIntensity: 0.25, ...fabricNormal(0.2, 2, 2) }),
  glovePad:new THREE.MeshStandardMaterial({ color: 0x6b5a43, roughness: 0.85, envMapIntensity: 0.3 }),
  sleeve: new THREE.MeshStandardMaterial({ color: 0x4c4f3d, roughness: 0.95, envMapIntensity: 0.2, ...fabricNormal(0.28) }),
  bootLeather:new THREE.MeshStandardMaterial({ color: 0x3a2617, roughness: 0.55, envMapIntensity: 0.65, ...fabricNormal(0.16, 2, 2) }),
  bootSole:new THREE.MeshStandardMaterial({ color: 0x211a14, roughness: 0.92, envMapIntensity: 0.18 }),
  skin:   new THREE.MeshStandardMaterial({ color: 0xc98e6b, roughness: 0.58, envMapIntensity: 0.45, ...fabricNormal(0.07, 2, 2) }),
  shirtWhite:new THREE.MeshStandardMaterial({ color: 0xcabfa8, roughness: 0.95, envMapIntensity: 0.12, ...fabricNormal(0.24) }),
  paperWhite:new THREE.MeshStandardMaterial({ color: 0xa99c82, roughness: 1, envMapIntensity: 0, side:THREE.DoubleSide }),
  pants:  new THREE.MeshStandardMaterial({ color: 0x3e4148, roughness: 0.92, envMapIntensity: 0.22, ...fabricNormal(0.26) }),
  scarfRed:new THREE.MeshStandardMaterial({ color: 0xa8231c, roughness: 0.85, envMapIntensity: 0.3, ...fabricNormal(0.24) }),
  eyeWhite:new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.18, envMapIntensity: 0.9 }),
  eyeDark: new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.08, envMapIntensity: 1.4 }),
  hair:   new THREE.MeshStandardMaterial({ color: 0x2e2119, roughness: 0.85, envMapIntensity: 0.3 }),
  blade:  new THREE.MeshStandardMaterial({ color: 0xd8dee2, metalness: 1, roughness: 0.16, envMapIntensity: 1.5 }),
  glassDark: new THREE.MeshStandardMaterial({ color: 0x1c242c, metalness: 0.4, roughness: 0.12, envMapIntensity: 1.4 }),
  lens:   new THREE.MeshStandardMaterial({ color: 0x9fd4e8, metalness: 0.1, roughness: 0.05,
            transparent: true, opacity: 0.12, depthWrite: false,
            emissive: 0x2a7a9a, emissiveIntensity: 0.12, envMapIntensity: 1.6 }),
  redDot: new THREE.MeshStandardMaterial({ color: 0xff2010, emissive: 0xff1806,
            emissiveIntensity: 2.0, roughness: 0.3 }),
  weakCore: new THREE.MeshStandardMaterial({ color: 0xffb03a, emissive: 0xff7a12,
            emissiveIntensity: 3.2, roughness: 0.3 }),
  lampBulb: new THREE.MeshStandardMaterial({ color: 0xffe2b8, emissive: 0xffb45e, emissiveIntensity: 1.6 }), // 白天灯泡不刺眼
  get puddle() { return wetSurface({ color: 0x5e6e7a, roughness: 0.45, env: 0.4 }); }, // 水洼 clearcoat 湿膜,反光收敛
  sandbag:new THREE.MeshStandardMaterial({ color: 0x77694e, roughness: 0.96, envMapIntensity: 0.22, ...fabricNormal(0.4, 2, 2) }),
  // monster Boss detail materials (cracks / scars / fangs / glowing eyes)
  crackDark: new THREE.MeshStandardMaterial({ color: 0x2a140e, roughness: 0.92, envMapIntensity: 0.15 }),
  scar:      new THREE.MeshStandardMaterial({ color: 0x9a6a58, roughness: 0.6, envMapIntensity: 0.5 }),
  bone:      new THREE.MeshStandardMaterial({ color: 0xd9c9a3, roughness: 0.42, envMapIntensity: 0.7 }),
  mouthDark: new THREE.MeshStandardMaterial({ color: 0x2b0708, roughness: 0.35, envMapIntensity: 0.6 }),
  tongue:    new THREE.MeshStandardMaterial({ color: 0x7e2430, roughness: 0.22, envMapIntensity: 0.95 }),
  socketDark:new THREE.MeshStandardMaterial({ color: 0x180b08, roughness: 0.9, envMapIntensity: 0.1 }),
  bloodStain:new THREE.MeshStandardMaterial({ color: 0x4d0d10, roughness: 0.32, envMapIntensity: 0.75 }),
  eyeGlow:   new THREE.MeshStandardMaterial({ color: 0x330000, emissive: 0xff1806,
               emissiveIntensity: 2.2, roughness: 0.25 }),
};

// Derive a tangent-space normal map from a canvas texture's luminance
// (boss skins 2-7 are canvas-painted). Cached per source image; 256px is
// plenty for relief and keeps stage-load cost negligible.
const normalCache = new WeakMap();
export function normalFromTex(srcTex, strength = 1.6) {
  const img = srcTex && srcTex.image;
  if (!img) return null;
  if (normalCache.has(img)) return normalCache.get(img);
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0, S, S);
  const d = x.getImageData(0, 0, S, S).data;
  const h = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++)
    h[i] = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) / 255;
  const out = x.createImageData(S, S), o = out.data;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const gx = (h[j * S + (i + 1) % S] - h[j * S + (i + S - 1) % S]) * strength;
    const gy = (h[((j + S - 1) % S) * S + i] - h[((j + 1) % S) * S + i]) * strength;
    const inv = 1 / Math.sqrt(gx * gx + gy * gy + 1), k = (j * S + i) * 4;
    o[k] = (-gx * inv * 0.5 + 0.5) * 255; o[k + 1] = (gy * inv * 0.5 + 0.5) * 255;
    o[k + 2] = (inv * 0.5 + 0.5) * 255; o[k + 3] = 255;
  }
  x.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  normalCache.set(img, t);
  return t;
}
