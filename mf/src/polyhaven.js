// Poly Haven CC0 props: real scanned/modelled dressing for the 7 stages.
// Data modules are lazy-loaded per stage (menu first load untouched).
// Props sit on the flanks (|x|>=13) so the centre lane, spawn and Boss
// approach stay clear; solid props push AABB colliders matching their
// footprint so player/Boss/minions path around them (no clipping).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { pbr } from './materials.js?v=20261226-1509';
import { mergeByMaterial } from './models/helpers.js?v=20261226-1509';

// collider half-extents at scale 1 (from processed bbox), y = ground offset
const META = {
  Barrel_01:{hw:.34,hd:.34}, barrel_03:{hw:.38,hd:.38}, wooden_crate_01:{hw:.45,hd:.25},
  old_military_crate:{hw:.95,hd:.3}, cardboard_box_01:{hw:.28,hd:.34}, industrial_storage_cart:{hw:.85,hd:.6},
  metal_tool_chest:{hw:.38,hd:.25}, cement_bag:{hw:.3,hd:.4}, hanging_industrial_lamp:{hw:0,hd:0},
  covered_car:{hw:.88,hd:2.12}, concrete_road_barrier:{hw:.85,hd:.36}, // 车头尾收窄: 原bbox四角空气墙
  modular_chainlink_fence:{hw:4.1,hd:.18}, // 网面薄: 此前0.35半厚两侧空气墙
  dead_tree_trunk:{hw:1.55,hd:.22}, // 原被行注释吞掉: 三/四关倒木无碰撞可穿
  boulder_01:{hw:.7,hd:.95}, marble_bust_01:{hw:.45,hd:.45},
};
// [slug, x, z, rotY, scale, y]
const PLACE = {
  1:[['Barrel_01',-16,28,.4,1.35],['Barrel_01',-15.1,27.2,1.2,1.35],['barrel_03',17,14,0,1.3],
     ['wooden_crate_01',-18,4,.3,2.3],['wooden_crate_01',16,-16,-.4,2.3],['industrial_storage_cart',-15,-24,.7,1.15],
     ['metal_tool_chest',18,34,.5,1.5],['cardboard_box_01',-14,40,.8,2.2],['cardboard_box_01',-13.2,39.2,.2,1.8],
     ['cement_bag',15,-30,.4,1.8],['cement_bag',15.8,-29.3,1.1,1.8],
     ['hanging_industrial_lamp',-22,18,0,1.4,4.6],['hanging_industrial_lamp',22,-6,0,1.4,4.6]],
  2:[['covered_car',-17,20,.45,1.05],['covered_car',18,-14,-.35,1.05],
     ['concrete_road_barrier',-14,2,.15,1.7],['concrete_road_barrier',15,-28,-.1,1.7],
     ['Barrel_01',16,32,.6,1.35],['barrel_03',16.9,31.2,0,1.3],['cardboard_box_01',-19,-20,.5,2.2],
     ['cement_bag',19,8,.9,1.8],['wooden_crate_01',-16,-34,.2,2.3],
     ['hanging_industrial_lamp',-22,-2,0,1.4,4.8],['hanging_industrial_lamp',22,24,0,1.4,4.8]],
  3:[['dead_tree_trunk',-16,16,.7,1.5],['dead_tree_trunk',17,-18,-.5,1.5],
     ['boulder_01',-18,-6,.4,1.7],['boulder_01',16,30,1.2,1.4],['wooden_crate_01',-15,36,.6,2.3],
     ['barrel_03',18,-32,0,1.3],['barrel_03',-17,-28,.8,1.3],['cement_bag',15,6,.3,1.8]],
  4:[['modular_chainlink_fence',-21,10,Math.PI/2,1],['modular_chainlink_fence',21,-16,Math.PI/2,1],
     ['old_military_crate',-16,26,.2,1.15],['old_military_crate',-16,26,.2,1.15,.36],['old_military_crate',-16,26,.2,1.15,.72],
     ['boulder_01',17,4,.9,1.8],['dead_tree_trunk',-17,-22,.4,1.5],['Barrel_01',16,-30,.3,1.35],
     ['metal_tool_chest',-15,-8,.7,1.5]],
  5:[['covered_car',-17,8,-.5,1.05],['concrete_road_barrier',14,24,.2,1.7],['concrete_road_barrier',-25,-25,-.4,1.7], // 原(-15,-26)与倒地蜂雕/沙袋/坑缘石围成楔点, 移西侧空地
     ['cement_bag',17,-8,.6,1.8],['cement_bag',17.8,-7.3,1.4,1.8],['cardboard_box_01',-18,32,.4,2.2],
     ['boulder_01',18,-32,.7,1.9],['Barrel_01',-16,-14,.9,1.35],['wooden_crate_01',16,38,-.3,2.3]],
  6:[['marble_bust_01',-16,-20,0,3.2,1.15],['marble_bust_01',16,-20,0,3.2,1.15],
     ['concrete_road_barrier',-14,14,.1,1.7],['concrete_road_barrier',14,14,-.1,1.7],
     ['old_military_crate',-17,32,.3,1.15],['old_military_crate',17,-34,-.2,1.15],
     ['modular_chainlink_fence',-22,-2,Math.PI/2,1],['modular_chainlink_fence',22,-2,Math.PI/2,1],
     ['hanging_industrial_lamp',-20,24,0,1.4,5],['hanging_industrial_lamp',20,24,0,1.4,5]],
  7:[['modular_chainlink_fence',-21,16,Math.PI/2,1],['modular_chainlink_fence',21,-24,Math.PI/2,1],
     ['boulder_01',-17,-10,.5,2],['boulder_01',16,28,1.1,1.6],['covered_car',18,2,.3,1.05],
     ['old_military_crate',-16,34,.2,1.15],['old_military_crate',-16,34,.2,1.15,.36],
     ['marble_bust_01',-15,-32,0,3.2,1.15],['marble_bust_01',15,-32,0,3.2,1.15],
     ['concrete_road_barrier',-14,-20,.12,1.7],['Barrel_01',17,-36,.5,1.35]],
};
const cache = new Map(); // slug -> Promise<Object3D template>
let loader = null;
function b64ToBuffer(b64) {
  const bin = atob(b64); const buf = new ArrayBuffer(bin.length); const u8 = new Uint8Array(buf);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return buf;
}
const packCache = new Map();
function loadPack(stage, version) { // per-stage pack, shared promise
  if (!packCache.has(stage)) {
    const p = import(`./ph-props-s${stage}.js?v=${version}`).then(m => m.PH_PROPS);
    packCache.set(stage, p); p.catch(() => packCache.delete(stage)); }
  return packCache.get(stage);
}
export function preloadPolyhavenProps(stage, version) {
  return loadPack(stage, version).catch(() => null); }
async function loadTemplate(slug, stage, version) {
  if (cache.has(slug)) return cache.get(slug);
  const p = (async () => {
    const props = await loadPack(stage, version);
    loader ||= new GLTFLoader();
    const gltf = await loader.parseAsync(b64ToBuffer(props[slug]), '');
    const root = gltf.scene;
    root.traverse(o => { if (o.isMesh) { o.castShadow = !(slug.includes('fence')||slug.includes('lamp')); o.receiveShadow = true; // 镂空围栏不投实心黑影, 悬灯不投
      if (o.material) { o.material.envMapIntensity = 0.55; } } });
    return root;
  })();
  cache.set(slug, p); p.catch(()=>cache.delete(slug)); // 失败可重试不永久缓存
  return p;
}
// Returns count placed. Failures are non-fatal (dressing only).
export async function addPolyhavenProps(stage, group, colliders, version) {
  const list = PLACE[stage] || [];
  const slugs = [...new Set(list.map(p => p[0]))];
  const templates = {};
  await Promise.all(slugs.map(async s => { try { templates[s] = await loadTemplate(s, stage, version); } catch (e) { console.warn('ph prop fail', s, e); } }));
  const pedestalMat = new THREE.MeshStandardMaterial({ color: 0x8a8578, roughness: 0.85 });
  let placed = 0;
  for (const [slug, x, z, ry, sc, y = 0] of list) {
    // 分帧加入: 一次全加会在同一帧集中克隆+贴图上传造成长帧(进关后掉帧)
    if (placed && placed % 4 === 0) await new Promise(r => requestAnimationFrame(r));
    const tpl = templates[slug]; if (!tpl) continue;
    if (slug === 'marble_bust_01') { // pedestal so the bust reads as a statue
      const ped = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.15, 1.1), pedestalMat);
      ped.position.set(x, 0.57, z); ped.castShadow = ped.receiveShadow = true; group.add(ped);
    }
    const obj = tpl.clone(true);
    obj.position.set(x, y, z); obj.rotation.y = ry; obj.scale.setScalar(sc);
    mergeByMaterial(obj); // 逐道具分帧合并降 draw calls(整组一次合并会长帧; 碰撞独立于网格)
    group.add(obj); placed++;
    const m = META[slug];
    if (slug === 'marble_bust_01') colliders.push({ x, z, hw: 0.62, hd: 0.62, h: 1.15 }); // 底座碰撞防穿模
    else if (m && m.hw > 0 && y === 0) {
      // 实测模板包围盒高度: 低道具可跳上站立/空中不被推/子弹高度对位(此前无h)
      if (!tpl.userData._bh) tpl.userData._bh = new THREE.Box3().setFromObject(tpl).max.y;
      colliders.push({ x, z, hw: m.hw * sc, hd: m.hd * sc, h: tpl.userData._bh * sc, ry });
    } else if (m && m.hw > 0 && y > 0 && y < 2) {
      // 叠放道具(军箱叠层): 抬高同位置地面碰撞体总高, 不另加悬空盒
      if (!tpl.userData._bh) tpl.userData._bh = new THREE.Box3().setFromObject(tpl).max.y;
      const base = colliders.find(c => Math.abs(c.x - x) < 0.01 && Math.abs(c.z - z) < 0.01);
      if (base) base.h = Math.max(base.h || 0, y + tpl.userData._bh * sc);
    }
  }
  // Corrugated-iron lean-to sheets (Poly Haven texture) as flank cover, st.1/2
  if (stage === 1 || stage === 2) {
    const sheetMat = pbr('corrugated', { rx: 3, ry: 1.2, bump: 1.1, env: 0.5, color: 0xb8a898 });
    for (const [x, z, ry] of [[-20, -34, .5], [20, 40, -.4]]) {
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.1, 0.08), sheetMat);
      sheet.position.set(x, 1.0, z); sheet.rotation.y = ry; sheet.rotation.x = -0.12;
      sheet.castShadow = sheet.receiveShadow = true; group.add(sheet); placed++;
      colliders.push({ x, z, hw: 2.1, hd: 0.12, h: 2.1, ry });
    }
  }
  return placed;
}

// 切关释放: 非当前关的道具模板 dispose 几何/材质/贴图并出缓存, 包缓存同清。
export function releasePolyhavenProps(stage) {
  const keep = new Set((PLACE[stage] || []).map(p => p[0]));
  let freed = 0;
  for (const [slug, p] of [...cache]) {
    if (keep.has(slug)) continue;
    cache.delete(slug); freed++;
    Promise.resolve(p).then(root => { const seen = new Set();
      root?.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
        const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of ms) { if (seen.has(m)) continue; seen.add(m);
          for (const v of Object.values(m)) if (v && v.isTexture) v.dispose();
          m.dispose(); } }); }).catch(() => {}); }
  for (const st of [...packCache.keys()]) if (st !== stage) packCache.delete(st);
  return freed;
}
