// Split monolithic base64 data modules into per-stage packs so entering a
// stage only downloads/parses that stage's textures and props.
// Run once after regenerating ph-tex/ph-props/textures-data monoliths.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = (name, header, exportName, obj) => {
  const body = `// ${header}\nexport const ${exportName} = ${JSON.stringify(obj)};\n`;
  fs.writeFileSync(path.join(root, 'src', name), body);
  console.log(name, body.length);
};
const { TEX_DATA } = await import('../src/textures-data.js');
const { PH_TEX } = await import('../src/ph-tex.js');
const { PH_HDRI } = await import('../src/ph-env.js');
const { PH_PROPS: PA } = await import('../src/ph-props-a.js');
const { PH_PROPS: PB } = await import('../src/ph-props-b.js');
const PH_PROPS = { ...PA, ...PB };

// Procedural textures: core = always used (meat/cloth/gunmetal/sky/ammo);
// fallback = surfaces Poly Haven replaces, only loaded if PH pack fails.
const coreKeys = Object.keys(TEX_DATA).filter(k =>
  /^(curedmeat|cloth|gunmetal)/.test(k) || k === 'sky' || k === 'ammo_label');
const core = {}, fallback = {};
for (const [k, v] of Object.entries(TEX_DATA))
  (coreKeys.includes(k) ? core : fallback)[k] = v;
out('textures-core.js', 'Procedural textures (core set, WebP data URLs).', 'TEX_DATA', core);
out('textures-fallback.js', 'Procedural fallback textures (only if Poly Haven pack fails).', 'TEX_FALLBACK', fallback);

// Poly Haven textures per stage: ground + concrete + shared surfaces.
const GROUND = { 1: 'concrete_wall_008', 2: 'asphalt_03', 3: 'mud_cracked_dry_03',
  4: 'snow_02', 5: 'asphalt_03', 6: 'patterned_slate_tiles', 7: 'snow_02' };
for (let s = 1; s <= 7; s++) {
  const slugs = [...new Set([GROUND[s],
    s === 5 ? 'concrete_block_wall_03' : 'concrete_wall_008',
    'red_brick_03', 'brown_planks_03', 'rusty_metal_02', 'corrugated_iron'])];
  const pack = {};
  for (const slug of slugs) for (const suf of ['_diff', '_nor', '_arm'])
    if (PH_TEX[slug + suf]) pack[slug + suf] = PH_TEX[slug + suf];
  out(`ph-tex-s${s}.js`, `Poly Haven CC0 textures, stage ${s} pack (lazy).`, 'PH_TEX', pack);
}
// HDRI per weather key (only one is ever used per stage entry).
for (const [k, v] of Object.entries(PH_HDRI))
  out(`ph-env-${k}.js`, `Poly Haven CC0 HDRI (${k}, lazy).`, 'PH_HDRI_ONE', v);
// Props per stage: slugs parsed from polyhaven.js PLACE table.
const phSrc = fs.readFileSync(path.join(root, 'src/polyhaven.js'), 'utf8');
const placeBlock = phSrc.slice(phSrc.indexOf('const PLACE'), phSrc.indexOf('const cache'));
for (let s = 1; s <= 7; s++) {
  const m = placeBlock.match(new RegExp(`\\n  ${s}:\\[([\\s\\S]*?)\\],\\n  ${s + 1}:|\\n  ${s}:\\[([\\s\\S]*?)\\],\\n\\};`));
  const slugs = [...new Set([...(m[1] || m[2]).matchAll(/\['([A-Za-z0-9_]+)'/g)].map(x => x[1]))];
  const pack = {};
  for (const slug of slugs) pack[slug] = PH_PROPS[slug];
  out(`ph-props-s${s}.js`, `Poly Haven CC0 props, stage ${s} pack (lazy).`, 'PH_PROPS', pack);
}
