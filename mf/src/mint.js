// Mint.gg CC0 theme props for the 7 stages (AI-generated, CC0 1.0, no attribution).
// Data modules are lazy-loaded per stage (menu first load untouched).
// Props sit on the flanks (|x|>=15) so centre lane/flanks/spawn/Boss approach
// stay clear; solid ground props push AABB colliders matching footprint.
// Integration: copy mint.js + modules/mint-s*.js into mf/src/, ensure
// vendor/addons/loaders/GLTFLoader.js (+utils deps) exists, then in buildStage:
//   const { addMintProps } = await import(`./mint.js?v=${VER}`);
//   await addMintProps(stage, stageGroup, colliders, VER);
// (same call pattern as addPolyhavenProps; failures are non-fatal dressing.)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeByMaterial } from './models/helpers.js?v=20261226-1509';

// collider half-extents at scale 1 (processed bbox/2), origin centre-XZ ground-Y0
const META = {
  'glazed-ham':{hw:.95,hd:.69}, 'grilled-sausage':{hw:.96,hd:.23}, 'bacon-strips':{hw:.94,hd:.78},
  'paper-takeaway-coffee-cup':{hw:.68,hd:.68}, 'drip-coffee-maker':{hw:.8,hd:.86},
  'blank-coffee-bag':{hw:.46,hd:.33}, 'electric-coffee-grinder':{hw:.45,hd:.52},
  'common-toad':{hw:.96,hd:.95}, 'sandbag-wall-barricade':{hw:.95,hd:.24},
  'jar-of-honey':{hw:.7,hd:.76}, 'bee-honeycomb':{hw:.96,hd:.08}, 'wooden-beehive-box':{hw:.47,hd:.66},
  'greek-marble-column':{hw:.27,hd:.26}, 'classical-marble-statue':{hw:.28,hd:.29},
  'old-iron-cannon':{hw:.58,hd:.95}, '40-foot-shipping-container':{hw:.95,hd:.4},
  'portable-generator':{hw:.8,hd:.94},
};
// [slug, x, z, rotY, scale, y]  y>0 = hanging/raised, no collider
const PLACE = {
  1:[['glazed-ham',-20,10,.4,1.6,3.3],['grilled-sausage',20,-2,-.3,1.8,3.45],
     ['bacon-strips',-19,-18,.8,1.6,3.15],['glazed-ham',21,-26,1.2,1.3,3.55],
     ['40-foot-shipping-container',-24,26,.3,3.2],['portable-generator',19,30,.5,1.1]],
  2:[['paper-takeaway-coffee-cup',-20,6,.3,2.6],['drip-coffee-maker',18,24,-.4,1.2],
     ['blank-coffee-bag',19.5,22.2,.6,1.1],['electric-coffee-grinder',-18,-24,.2,1.2],
     ['40-foot-shipping-container',24,-30,-.2,3.2],['portable-generator',-20,34,-.5,1.1]],
  3:[['common-toad',-19,-10,.7,1.8],['common-toad',20,18,2.6,1.3]],
  4:[['sandbag-wall-barricade',-15,12,.2,2.2],['sandbag-wall-barricade',15,-6,-.15,2.2],
     ['sandbag-wall-barricade',-16,-28,.1,2.2]],
  5:[['jar-of-honey',-19,14,.4,2.2],['bee-honeycomb',19,-16,.4,2.4],
     ['wooden-beehive-box',17,28,-.5,1.6],['jar-of-honey',20,2,1.1,1.4]],
  6:[['greek-marble-column',-18,-8,0,2.6],['greek-marble-column',18,-8,0,2.6],
     ['classical-marble-statue',-18,16,.3,2.2],['classical-marble-statue',18,16,-.3,2.2]],
  7:[['old-iron-cannon',-18,10,.6,1.8],['old-iron-cannon',18,-18,-2.4,1.8],
     ['sandbag-wall-barricade',15,26,-.2,2.2]],
};
const cache = new Map();
let loader = null;
function b64ToBuffer(b64) {
  const bin = atob(b64); const buf = new ArrayBuffer(bin.length); const u8 = new Uint8Array(buf);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return buf;
}
async function loadStagePack(stage, version) {
  if (cache.has(stage)) return cache.get(stage);
  const p = (async () => {
    const mod = await import(`./mint-s${stage}.js?v=${version}`);
    loader ||= new GLTFLoader();
    const templates = {};
    await Promise.all(Object.entries(mod.MINT_PROPS).map(async ([slug, b64]) => {
      try {
        const gltf = await loader.parseAsync(b64ToBuffer(b64), '');
        gltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true;
          if (o.material) o.material.envMapIntensity = 0.55; } });
        templates[slug] = gltf.scene;
      } catch (e) { console.warn('mint prop fail', slug, e); }
    }));
    return templates;
  })();
  cache.set(stage, p);
  return p;
}
export function preloadMintProps(stage, version) {
  return loadStagePack(stage, version).catch(() => null); }
// Returns count placed. Failures are non-fatal (dressing only).
export async function addMintProps(stage, group, colliders, version) {
  const list = PLACE[stage] || [];
  if (!list.length) return 0;
  let templates;
  try { templates = await loadStagePack(stage, version); }
  catch (e) { console.warn('mint pack fail', stage, e); return 0; }
  let placed = 0;
  for (const [slug, x, z, ry, sc, y = 0] of list) {
    if (placed && placed % 3 === 0) await new Promise(r => requestAnimationFrame(r)); // 分帧加入防长帧
    const tpl = templates[slug]; if (!tpl) continue;
    const obj = tpl.clone(true);
    obj.position.set(x, y, z); obj.rotation.y = ry; obj.scale.setScalar(sc);
    mergeByMaterial(obj); // 逐道具分帧合并降 draw calls
    group.add(obj); placed++;
    const m = META[slug];
    if (m && m.hw > 0 && y === 0) {
      if (!tpl.userData._bh) tpl.userData._bh = new THREE.Box3().setFromObject(tpl).max.y;
      const hh = tpl.userData._bh * sc;
      // 近方形道具(柱/像/杯)用圆碰撞贴轮廓, 方盒四角是空气墙
      if (Math.max(m.hw, m.hd) / Math.min(m.hw, m.hd) < 1.4)
        colliders.push({ x, z, r: Math.max(m.hw, m.hd) * sc * 0.92, h: hh });
      else colliders.push({ x, z, hw: m.hw * sc, hd: m.hd * sc, h: hh, ry }); // 实测高度:低道具可跳上
    }
  }
  return placed;
}

// 切关释放: 非当前关 Mint 模板 dispose 并出缓存。
export function releaseMintProps(stage) {
  let freed = 0;
  for (const [st, p] of [...cache]) {
    if (st === stage) continue;
    cache.delete(st); freed++;
    Promise.resolve(p).then(tpls => { const seen = new Set();
      for (const root of Object.values(tpls || {})) root?.traverse(o => {
        if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
        const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of ms) { if (seen.has(m)) continue; seen.add(m);
          for (const v of Object.values(m)) if (v && v.isTexture) v.dispose();
          m.dispose(); } }); }).catch(() => {}); }
  return freed;
}
