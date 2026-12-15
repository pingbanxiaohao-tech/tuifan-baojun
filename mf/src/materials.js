// Shared PBR materials. All textures are original procedural work
// (tools/make_textures.py) shipped as separate files under assets/textures/.
import * as THREE from 'three';
import { TEX_DATA } from './textures-data.js?v=20261215-1400'; // 内联贴图：线上 mf/ 无 assets 目录，必须走 data URL，否则贴图404全黑

const loader = new THREE.TextureLoader();
const cache = new Map();

export function tex(name, rx = 1, ry = 1, srgb = true) {
  const key = `${name}|${rx}|${ry}|${srgb}`;
  if (cache.has(key)) return cache.get(key);
  const t = loader.load(TEX_DATA[name] || `./assets/textures/${name}.jpg`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 16; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; // 贴图清晰：各向异性+mipmap
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, t);
  return t;
}

// name = texture base name; expects <name>.jpg + <name>_rough.jpg
export function pbr(name, { rx = 1, ry = 1, color = 0xffffff, roughness = 1,
  metalness = 0, bump = 0.6, env = 0.55 } = {}) {
  const map = tex(name, rx, ry);
  const rough = tex(name + '_rough', rx, ry, false);
  return new THREE.MeshStandardMaterial({
    map, roughnessMap: rough, bumpMap: rough, bumpScale: bump,
    color, roughness, metalness, envMapIntensity: env * 0.8, // 画质加强：PBR反射提升
  });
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
  hemp:     new THREE.MeshStandardMaterial({ color: 0xa8895c, roughness: 0.95, envMapIntensity: 0.25 }),
  apron:    new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.82, envMapIntensity: 0.35 }),
  saltMat:  new THREE.MeshStandardMaterial({ color: 0xf0e9d8, roughness: 0.55, envMapIntensity: 0.6 }),
  get clothTattered() { return pbr('cloth', { rx: 3, ry: 3, bump: 0.4, env: 0.2, roughness: 0.95, color: 0x6f7460 }); },
  get cloth()     { return pbr('cloth',     { rx: 3, ry: 3, bump: 0.25, env: 0.3 }); },
  get clothDark() { return pbr('cloth',     { rx: 3, ry: 3, bump: 0.25, env: 0.3, color: 0x8a8f7a }); },
  get wood()      { return pbr('wood',      { rx: 1.5, ry: 1.5, bump: 0.7 }); },
  get gunmetal()  { return pbr('gunmetal',  { rx: 2, ry: 2, metalness: 0.8, bump: 0.15, env: 1.25, color: 0xc9ced2 }); },
  get darkMetal() { return pbr('gunmetal',  { rx: 1, ry: 1, metalness: 0.8, color: 0x9aa0a4, bump: 0.1, env: 1.0 }); },
  gold:   new THREE.MeshStandardMaterial({ color: 0xc9973f, metalness: 1, roughness: 0.32, envMapIntensity: 1.3 }),
  brass:  new THREE.MeshStandardMaterial({ color: 0xa87f3d, metalness: 1, roughness: 0.42, envMapIntensity: 1.1 }),
  leather:new THREE.MeshStandardMaterial({ color: 0x4a3220, roughness: 0.72, metalness: 0, envMapIntensity: 0.45 }),
  glove:  new THREE.MeshStandardMaterial({ color: 0x3d3a33, roughness: 0.9, envMapIntensity: 0.25 }),
  glovePad:new THREE.MeshStandardMaterial({ color: 0x6b5a43, roughness: 0.85, envMapIntensity: 0.3 }),
  sleeve: new THREE.MeshStandardMaterial({ color: 0x4c4f3d, roughness: 0.95, envMapIntensity: 0.2 }),
  bootLeather:new THREE.MeshStandardMaterial({ color: 0x3a2617, roughness: 0.58, envMapIntensity: 0.65 }),
  bootSole:new THREE.MeshStandardMaterial({ color: 0x211a14, roughness: 0.92, envMapIntensity: 0.18 }),
  skin:   new THREE.MeshStandardMaterial({ color: 0xc98e6b, roughness: 0.62, envMapIntensity: 0.45 }),
  shirtWhite:new THREE.MeshStandardMaterial({ color: 0xcabfa8, roughness: 0.95, envMapIntensity: 0 }),
  paperWhite:new THREE.MeshStandardMaterial({ color: 0xa99c82, roughness: 1, envMapIntensity: 0, side:THREE.DoubleSide }),
  pants:  new THREE.MeshStandardMaterial({ color: 0x3e4148, roughness: 0.92, envMapIntensity: 0.22 }),
  scarfRed:new THREE.MeshStandardMaterial({ color: 0xa8231c, roughness: 0.85, envMapIntensity: 0.3 }),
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
  puddle: new THREE.MeshStandardMaterial({ color: 0x6a7a86, metalness: 0.0, roughness: 0.35, envMapIntensity: 0.35 }), // 水洼反光收敛
  sandbag:new THREE.MeshStandardMaterial({ color: 0x77694e, roughness: 0.96, envMapIntensity: 0.22 }),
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
