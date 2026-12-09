// ==== bake-entity-models.mjs ====
// 名称: bake-entity-models
// 职责: 驱动 geo + anim 解析 → packs/vanilla/models/{geo,anim}/<id>.json，追加 BAKE_MANIFEST.baked
// 用法: node godot/tools/bake-entity-models.mjs [--ids a,b,c] [--geo-only] [--verify]
//       --ids 缺省 zombie,creeper；--verify 读清单+产物打印统计，任一件 bone 数 0 → 退出码 1
// 边界: 零依赖(Node >= 20)；纯 Node 离线，不跑 Godot（W7-03 才烘 ArrayMesh）
// 数据: geo 默认 resource_pack/models/entity/<id>.geo.json；
//       贴图名从 resource_pack/entity/<id>.entity.json 的 textures.default 解析，缺则目录同名约定
// 排除名单（票 G-03，lead 裁决）: player —— 玩家模型无运行期消费者（McPlayer 不走 ModelBuilder，vanilla
//       无实体 def 引用 models/player*；2026-12-09 核实）。不再产出它的 geo / anim；占位 tscn 已删。
//       第三人称 / 多人时把 'player' 从 EXCLUDE 移出并重烘（geo 源 = humanoid.custom.geo.json 的
//       geometry.humanoid.custom；动画取 humanoid 前缀），同时补回 models/player.tscn。
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseGeo } from './parse-geo.mjs';
import { parseAnimation } from './parse-animation.mjs';
import { loadInputs } from './molang/inputs.mjs';
import { stripJsonComments } from './molang/census.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url)); // 仓库根
const CACHE = path.join(ROOT, 'godot', '.cache', 'bedrock-samples');
const MODELS = path.join(ROOT, 'godot', 'packs', 'vanilla', 'models');
const MANIFEST = path.join(MODELS, 'BAKE_MANIFEST.json');
const GEO_SRC = path.join(CACHE, 'resource_pack', 'models', 'entity');
const ANIM_SRC = path.join(CACHE, 'resource_pack', 'animations');
const ENT_SRC = path.join(CACHE, 'resource_pack', 'entity');
const TEX_PACK = path.join(ROOT, 'godot', 'packs', 'vanilla', 'textures', 'entity');
// R11 14 敌对（M1 敌对面）+ 票 W9-01 契约 4 被动别名
// mooshroom 共用 cow.v2（贴图 mooshroom）；cow / rabbit 取 v2（identifier 实测 geometry.<id>.v2）
const GEO_ALIAS = {
  cow: { file: 'cow.v2.geo.json', identifier: 'cow.v2' },
  mooshroom: { file: 'cow.v2.geo.json', identifier: 'cow.v2', texture: 'cow/red_mooshroom.png' },
  rabbit: { file: 'rabbit.v2.geo.json', identifier: 'rabbit.v2', texture: 'rabbit/brown.png' },
  // 票 W9-02 契约 9：identifier 逐个实测 bedrock geo；贴图走 Java 抽取（W4-01 皮肤链）；
  // horse 只有 v1–v3、donkey 无独立 geo（共用 horse_v3 + 驴贴图，计划 §0 事实①）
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
  // 票 W9-03 契约 8：水生 8 种——计划 §0 事实①「鱼族共用 fish.geo.json」实测不成立：cod / salmon / pufferfish /
  // tropical_fish 各有独立 geo（旧版单键 geometry.<id>，pufferfish 三尺寸取首键 small = 未膨、tropical_fish 取
  // tropicalfish_a）；此处只登记 Java 贴图路径（fish/ 与子目录实测）
  cod: { file: 'cod.geo.json', identifier: 'geometry.cod', texture: 'fish/cod.png' },
  salmon: { file: 'salmon.geo.json', identifier: 'geometry.salmon', texture: 'fish/salmon.png' },
  pufferfish: { file: 'pufferfish.geo.json', identifier: 'geometry.pufferfish.small.v1.8', texture: 'fish/pufferfish.png' },
  tropical_fish: { file: 'tropical_fish.geo.json', identifier: 'geometry.tropicalfish_a', texture: 'fish/tropical_a.png' },
  squid: { file: 'squid.geo.json', identifier: 'squid', texture: 'squid/squid.png' },
  dolphin: { file: 'dolphin.geo.json', identifier: 'dolphin', texture: 'dolphin.png' },
  turtle: { file: 'turtle.geo.json', identifier: 'geometry.turtle', texture: 'turtle/big_sea_turtle.png' },
  axolotl: { file: 'axolotl.geo.json', identifier: 'axolotl', texture: 'axolotl/axolotl_lucy.png' },
};
const PLAYER_TEXTURE_FALLBACK = 'player/wide/steve.png'; // 仍作贴图回退候选（steve.png 保留）
// 排除名单（见文件头）：命中的 id 不烘、--verify 不查；显式 --ids 给出时报错退出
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
  out.id = id; // 产物文件名 id 为准（ident 可能是 humanoid.custom 这类别名）
  return out;
}

// textures.default → packs 内相对路径；别名 texture 覆盖（bedrock 多变体缺省键缺）；
// 解析失败回退目录同名约定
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
    } catch { /* 损坏则走约定 */ }
  }
  if (raw) {
    // 形如 textures/entity/zombie/zombie 或 textures/entity/steve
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
  // R1-02：Molang 轨道经 R1-01 求值器烘常量帧——输入表 molang/anim-inputs.json（缺文件 ⇒ 报错不静默）
  const table = loadInputs();
  const prefixIds = [id];
  // 扫全部 animation 文件，按 id 前缀过滤合并
  const files = fs.readdirSync(ANIM_SRC).filter((f) => f.endsWith('.json'));
  const animNames = [];
  out.skipped_files = [];
  out.unsupported = [];
  for (const pid of prefixIds) {
    for (const f of files) {
      let json;
      try {
        // 官方文件含 // 行注释（humanoid / player.animation.json 实测）→ 与 R1-01 census 同口径剥注释再解析
        json = JSON.parse(stripJsonComments(fs.readFileSync(path.join(ANIM_SRC, f), 'utf8')));
      } catch {
        // 仍解析失败（bee.animation.json 结构损坏实测）→ 跳过并记名，不猜内容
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
    geo_file: path.basename(geoSourcePath(id)), // 票 W9-01 验收 2：BAKE_MANIFEST.geo_file 记别名源文件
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
      // R1-02 验收 1：skipped / 全部含表达式轨道 ≤ 30%（基线 56/69 ≈ 81%）
      const ms = anim.molang || {};
      exprTracks += ms.expr_tracks || 0;
      molangSkipped += ms.skipped || 0;
      for (const u of ms.unsupported || []) if (!unsupported.includes(u)) unsupported.push(u);
    }
    rows.push({ id, bones, cubes, anims, tracks, skipped_molang: skipped });
    // 验收 5：任一件 bone 数 0 → 退出码 1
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
// 排除名单内的 id 从清单摘除（产物已删，清单不留陈旧记录）
for (const id of EXCLUDE) delete manifest.baked[id];
// R1-02：Molang 烘焙汇总（本次运行烘焙的 id 上聚合；unsupported 去重带原因）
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
