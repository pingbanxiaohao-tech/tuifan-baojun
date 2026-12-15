// Self-check for src/models/scene-detail.js (Node, no browser).
// Run: node tools/check-scene-detail.mjs
// Maps the browser import-map specifiers ('three', 'three/addons/...',
// '?v=' cache-busters) onto ./vendor so the module loads unmodified.
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert';

const root = new URL('../', import.meta.url).pathname;
const loader = `
import { pathToFileURL } from 'node:url';
const root = ${JSON.stringify(root)};
export async function resolve(spec, ctx, next) {
  const clean = spec.split('?')[0];
  if (clean === 'three')
    return { url: pathToFileURL(root + 'vendor/three.module.js').href, shortCircuit: true };
  if (clean.startsWith('three/addons/'))
    return { url: pathToFileURL(root + 'vendor/addons/' + clean.slice(13)).href, shortCircuit: true };
  return next(clean, ctx);
}`;
register('data:text/javascript,' + encodeURIComponent(loader), pathToFileURL('./'));

const THREE = await import('three');
const { enhanceSceneDetail, DETAIL_LANES, DETAIL_FACADE_MIN, SCENE_DETAIL_THEMES } =
  await import('../src/models/scene-detail.js');

const inLane = x => Math.abs(x) < DETAIL_LANES.centre ||
  (Math.abs(x) > DETAIL_LANES.flankIn && Math.abs(x) < DETAIL_LANES.flankOut);

for (let stage = 1; stage <= 7; stage++) {
  const group = new THREE.Group();
  // sample colliders in both shapes used by the scenes ({x,z,hw,hd} / {x,z,r})
  const colliders = [
    { x: -34, z: 0, hw: 6, hd: 10 }, { x: 34, z: -20, hw: 6, hd: 10 },
    { x: 22, z: 18, r: 3 }, { x: -50, z: -40, r: 5 }, { x: 0, z: -64, hw: 26, hd: 6 },
  ];
  const before = JSON.stringify(colliders);
  const detail = enhanceSceneDetail(stage, group, colliders);
  const s = detail.userData.stats;

  assert.equal(JSON.stringify(colliders), before, `stage ${stage}: colliders mutated`);
  assert.equal(group.children.length, 1);
  assert.ok(s.facadeMinDist >= DETAIL_FACADE_MIN - 3.6,
    `stage ${stage}: facade inside bounds (${s.facadeMinDist})`);
  assert.ok(s.drawCalls <= 24, `stage ${stage}: too many draw calls (${s.drawCalls})`);
  assert.ok(s.triangles < 95000, `stage ${stage}: too many tris (${s.triangles})`);
  assert.ok(s.instances > 900, `stage ${stage}: too sparse (${s.instances})`);
  for (const p of s.placements) {
    assert.ok(Math.abs(p.x) <= 82 && Math.abs(p.z) <= 82,
      `stage ${stage}: placement out of bounds ${JSON.stringify(p)}`);
    assert.ok(!(p.h > 0.18 && inLane(p.x)),
      `stage ${stage}: tall prop in lane ${JSON.stringify(p)}`);
    for (const c of colliders) {
      const inside = c.r !== undefined
        ? Math.hypot(p.x - c.x, p.z - c.z) < c.r
        : Math.abs(p.x - c.x) < c.hw && Math.abs(p.z - c.z) < c.hd;
      assert.ok(!inside, `stage ${stage}: prop inside collider ${JSON.stringify(p)}`);
    }
  }
  // dynamic interface: update runs and actually moves the dust pool
  let dust = null;
  detail.traverse(o => { if (o.isPoints && !dust) dust = o; });
  assert.ok(dust, `stage ${stage}: no dust points`);
  const x0 = dust.geometry.attributes.position.getX(0);
  detail.userData.update(0.05, 1.0);
  detail.userData.update(0.05, 1.05);
  assert.notEqual(dust.geometry.attributes.position.getX(0), x0,
    `stage ${stage}: dust did not move`);

  // idempotent re-call replaces instead of stacking
  const again = enhanceSceneDetail(stage, group, colliders);
  assert.equal(group.children.length, 1, `stage ${stage}: re-call stacked layers`);
  assert.equal(again.userData.stats.instances, s.instances, `stage ${stage}: not deterministic`);

  // quality scaling + dispose
  const low = enhanceSceneDetail(stage, new THREE.Group(), null, { quality: 'low' });
  assert.ok(low.userData.stats.instances < s.instances, `stage ${stage}: low quality not lighter`);
  low.userData.dispose();
  again.userData.dispose();
  assert.equal(group.children.length, 0, `stage ${stage}: dispose left layer behind`);

  console.log(`stage ${stage} ${SCENE_DETAIL_THEMES[stage]}: drawCalls=${s.drawCalls} ` +
    `instances=${s.instances} tris=${s.triangles} placements=${s.placements.length} ` +
    `facadeMinDist=${s.facadeMinDist.toFixed(1)} OK`);
}
console.log('scene-detail self-check: all 7 stages passed');
