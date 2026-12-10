import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseGeo } from './parse-geo.mjs';
import { parseAnimation } from './parse-animation.mjs';
import { loadInputs } from './molang/inputs.mjs';
import { stripJsonComments } from './molang/census.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const CACHE = path.join(ROOT, 'godot', '.cache', 'bedrock-samples');
const MODELS = path.join(ROOT, 'godot', 'packs', 'vanilla', 'models');
const MANIFEST = path.join(MODELS, 'BAKE_MANIFEST.json');
const GEO_SRC = path.join(CACHE, 'resource_pack', 'models', 'entity');
const ANIM_SRC = path.join(CACHE, 'resource_pack', 'animations');
const ENT_SRC = path.join(CACHE, 'resource_pack', 'entity');
const TEX_PACK = path.join(ROOT, 'godot', 'packs', 'vanilla', 'textures', 'entity');

const GEO_ALIAS = {
  cow: { file: 'cow.v2.geo.json', identifier: 'cow.v2' },
  mooshroom: { file: 'cow.v2.geo.json', identifier: 'cow.v2', texture: 'cow/red_mooshroom.png' },
  rabbit: { file: 'rabbit.v2.geo.json', identifier: 'rabbit.v2', texture: 'rabbit/brown.png' },
  llama: { file: 'llama.geo.json', identifier: 'geometry.llama.v1.8', texture: 'llama/creamy.png' },
  polar_bear: { file: 'polar_bear.geo.json', identifier: 'geometry.polarbear', texture: 'bear/polarbear.png' },
  goat: { file: 'goat.geo.json', identifier: 'geometry.goat', texture: 'goat/goat.png' },
  panda: { file: 'panda.geo.json', identifier: 'geometry.panda', texture: 'panda/panda.png' },
  armadillo: { file: 'armadillo.geo.json', identifier: 'geometry.armadillo', texture: 'armadillo.png' },
  ocelot: { file: 'ocelot.geo.json', identifier: 'geometry.ocelot.v1.8', texture: 'cat/ocelot.png' },
  parrot: { file: 'parrot.geo.json', identifier: 'geometry.parrot', texture: 'parrot/parrot_red_blue.png' },
  horse: { file: 'horse_v3.geo.json', identifier: 'geometry.horse.v3', texture: 'horse/horse_white.png' },
  donkey: { file: 'horse_v3.geo.json', identifier: 'geometry.horse.v3', texture: 'horse/donkey.png' },
  frog: { file: 'frog.geo.json', identifier: 'geometry.frog', texture: 'frog/temperate_frog.png' },
  bee: { file: 'bee.geo.json', identifier: 'geometry.bee', texture: 'bee/bee.png' },
  cod: { file: 'cod.geo.json', identifier: 'geometry.cod', texture: 'fish/cod.png' },
  salmon: { file: 'salmon.geo.json', identifier: 'geometry.salmon', texture: 'fish/salmon.png' },
  pufferfish: { file: 'pufferfish.geo.json', identifier: 'geometry.pufferfish.small.v1.8', texture: 'fish/pufferfish.png' },
  tropical_fish: { file: 'tropical_fish.geo.json', identifier: 'geometry.tropicalfish_a', texture: 'fish/tropical_a.png' },
  squid: { file: 'squid.geo.json', identifier: 'squid', texture: 'squid/squid.png' },
  dolphin: { file: 'dolphin.geo.json', identifier: 'dolphin', texture: 'dolphin.png' },
  turtle: { file: 'turtle.geo.json', identifier: 'geometry.turtle', texture: 'turtle/big_sea_turtle.png' },
  axolotl: { file: 'axolotl.geo.json', identifier: 'axolotl', texture: 'axolotl/axolotl_lucy.png' },
};
const PLAYER_TEXTURE_FALLBACK = 'player/wide/steve.png';

const EXCLUDE = new Set(['player']);

function geoSourcePath(id) {
  if (GEO_ALIAS[id]) return path.join(GEO_SRC, GEO_ALIAS[id].file);
  return path.join(GEO_SRC, id + '.geo.json');
}

function parseGeoFor(id) {
  const p = geoSourcePath(id);
  if (!fs.existsSync(p)) return { error: '缺 geo 源: ' + path.basename(p) };
  const json = JSON.parse(fs.readFileSync(p, 'utf8'));
  const ident = GEO_ALIAS[id] ? GEO_ALIAS[id].identifier : id;
  const out = parseGeo(json, ident);
  out.id = id;
  return out;
}

function resolveTexture(id) {
  if (GEO_ALIAS[id] && GEO_ALIAS[id].texture) return GEO_ALIAS[id].texture;
  const entFile = path.join(ENT_SRC, id + '.entity.json');
  let raw = null;
  if (fs.existsSync(entFile)) {
    try {
      const ent = JSON.parse(fs.readFileSync(entFile, 'utf8'));
      const d = ent['minecraft:client_entity'] || {};
      const desc = d.description || d;
      const t = desc.textures && desc.textures.default;
      if (typeof t === 'string') raw = t;
    } catch {  }
  }
  if (raw) {
    const rel = raw.replace(/^textures\/entity\//, '') + '.png';
    for (const cand of [rel, 'player/wide/' + rel]) {
      if (fs.existsSync(path.join(TEX_PACK, cand))) return cand;
    }
  }
  for (const cand of [id + '/' + id + '.png', id + '.png', PLAYER_TEXTURE_FALLBACK]) {
    if (fs.existsSync(path.join(TEX_PACK, cand))) return cand;
  }
  return null;
}

function bakeAnim(id) {
  const out = parseAnimation({ animations: {} }, id);
  const table = loadInputs();
  const prefixIds = [id];
  const files = fs.readdirSync(ANIM_SRC).filter((f) => f.endsWith('.json'));
  const animNames = [];
  out.skipped_files = [];
  out.unsupported = [];
  for (const pid of prefixIds) {
    for (const f of files) {
      let json;
      try {
        json = JSON.parse(stripJsonComments(fs.readFileSync(path.join(ANIM_SRC, f), 'utf8')));
      } catch {
        out.skipped_files.push(f);
        continue;
      }
      const part = parseAnimation(json, pid, { table });
      Object.assign(out.animations, part.animations);
      for (const [k, v] of Object.entries(part.skipped_molang)) out.skipped_molang[k] = v;
      out.expr_tracks = (out.expr_tracks || 0) + part.molang.expr_tracks;
      out.skipped_molang_total = (out.skipped_molang_total || 0) + part.molang.skipped;
      out.unsupported.push(...part.molang.unsupported);
      for (const [a, used] of Object.entries(part.inputs_used)) {
        out.inputs_used = out.inputs_used || {};
        out.inputs_used[a] = { ...(out.inputs_used[a] || {}), ...used };
      }
    }
  }
  out.unsupported = [...new Set(out.unsupported)];
  return out;
}

function bakeOne(id, geoOnly) {
  const geo = parseGeoFor(id);
  if (geo.error) return { id, error: geo.error };
  const rec = {
    id,
    texture: resolveTexture(id),
    geo_file: path.basename(geoSourcePath(id)),
    bones: geo.bones.length,
    cubes: geo.bones.reduce((s, b) => s + b.cubes.length, 0),
  };
  fs.mkdirSync(path.join(MODELS, 'geo'), { recursive: true });
  fs.writeFileSync(path.join(MODELS, 'geo', id + '.json'), JSON.stringify(geo, null, 2) + '\n', 'utf8');
  if (!geoOnly) {
    const anim = bakeAnim(id);
    anim.texture = rec.texture;
    fs.mkdirSync(path.join(MODELS, 'anim'), { recursive: true });
    fs.writeFileSync(path.join(MODELS, 'anim', id + '.json'), JSON.stringify(anim, null, 2) + '\n', 'utf8');
    rec.anims = Object.keys(anim.animations).length;
    rec.tracks = Object.values(anim.animations).reduce((s, a) => s + Object.keys(a.tracks).length, 0);
    rec.skipped_molang = anim.skipped_molang;
    rec.molang = { expr_tracks: anim.expr_tracks || 0, skipped: anim.skipped_molang_total || 0, unsupported: anim.unsupported };
  }
  return rec;
}

function loadManifest() {
  if (fs.existsSync(MANIFEST)) {
    try { return JSON.parse(fs.readFileSync(MANIFEST, 'utf8')); } catch { return {}; }
  }
  return {};
}

const args = process.argv.slice(2);
const verifyOnly = args.includes('--verify');
const geoOnly = args.includes('--geo-only');
let ids = ['zombie', 'creeper'];
const idsIdx = args.indexOf('--ids');
if (idsIdx >= 0) ids = args[idsIdx + 1].split(',').map((s) => s.trim()).filter(Boolean);
{
  const hit = ids.filter((id) => EXCLUDE.has(id));
  if (hit.length) {
    console.error(`排除名单内的 id 不烘（见文件头）: ${hit.join(', ')}`);
    process.exit(2);
  }
}

if (verifyOnly) {
  const manifest = loadManifest();
  let bad = 0;
  const rows = [];
  let exprTracks = 0;
  let molangSkipped = 0;
  const unsupported = [];
  for (const id of ids) {
    const geoPath = path.join(MODELS, 'geo', id + '.json');
    const animPath = path.join(MODELS, 'anim', id + '.json');
    if (!fs.existsSync(geoPath)) {
      rows.push({ id, error: '缺 geo 产物' });
      bad++;
      continue;
    }
    const geo = JSON.parse(fs.readFileSync(geoPath, 'utf8'));
    const bones = geo.bones.length;
    const cubes = geo.bones.reduce((s, b) => s + b.cubes.length, 0);
    let anims = 0, tracks = 0, skipped = 0;
    if (!geoOnly) {
      if (!fs.existsSync(animPath)) {
        rows.push({ id, error: '缺 anim 产物' });
        bad++;
        continue;
      }
      const anim = JSON.parse(fs.readFileSync(animPath, 'utf8'));
      anims = Object.keys(anim.animations).length;
      tracks = Object.values(anim.animations).reduce((s, a) => s + Object.keys(a.tracks).length, 0);
      skipped = Object.values(anim.skipped_molang || {}).reduce((s, n) => s + n, 0);
      const ms = anim.molang || {};
      exprTracks += ms.expr_tracks || 0;
      molangSkipped += ms.skipped || 0;
      for (const u of ms.unsupported || []) if (!unsupported.includes(u)) unsupported.push(u);
    }
    rows.push({ id, bones, cubes, anims, tracks, skipped_molang: skipped });
    if (bones === 0) bad++;
    const bakedRec = manifest.baked && manifest.baked[id];
    if (!geoOnly && !bakedRec) { console.error('清单缺 baked.' + id); bad++; }
  }
  console.table ? console.table(rows) : console.log(JSON.stringify(rows, null, 2));
  if (exprTracks > 0 || unsupported.length > 0) {
    const pct = exprTracks ? (100 * molangSkipped) / exprTracks : 0;
    console.log(JSON.stringify({ molang: { expr_tracks: exprTracks, skipped: molangSkipped, pct: Math.round(pct * 10) / 10, unsupported } }));
    if (pct > 30) {
      console.error(`--verify 失败: skipped_molang 占比 ${pct.toFixed(1)}% > 30%`);
      bad++;
    }
  }
  if (bad > 0) {
    console.error('--verify 失败: ' + bad + ' 项不符');
    process.exit(1);
  }
  console.log(JSON.stringify({ ok: true, ids: ids.length }));
  process.exit(0);
}

const manifest = loadManifest();
manifest.baked = manifest.baked || {};

for (const id of EXCLUDE) delete manifest.baked[id];

const molangAgg = { expr_tracks: 0, skipped: 0, unsupported: [] };
let failed = 0;
for (const id of ids) {
  const rec = bakeOne(id, geoOnly);
  if (rec.error) {
    console.error(id + ': ' + rec.error);
    failed++;
    continue;
  }
  if (rec.bones === 0) {
    console.error(id + ': bone 数 0');
    failed++;
  }
  if (rec.molang) {
    molangAgg.expr_tracks += rec.molang.expr_tracks;
    molangAgg.skipped += rec.molang.skipped;
    for (const u of rec.molang.unsupported) if (!molangAgg.unsupported.includes(u)) molangAgg.unsupported.push(u);
  }
  manifest.baked[id] = rec;
  console.log(JSON.stringify(rec));
}
if (molangAgg.expr_tracks > 0 || molangAgg.unsupported.length > 0) {
  manifest.molang = molangAgg;
  console.log(JSON.stringify({ molang: molangAgg, skipped_pct: molangAgg.expr_tracks ? Math.round((100 * molangAgg.skipped) / molangAgg.expr_tracks * 10) / 10 : 0 }));
}
manifest.baked_at = new Date().toISOString();
fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
if (failed > 0) process.exit(1);
console.log(JSON.stringify({ ok: true, baked: ids.length - failed }));
