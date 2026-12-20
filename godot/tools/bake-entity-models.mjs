import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseGeo } from './parse-geo.mjs';
import { parseAnimation } from './parse-animation.mjs';
import { loadInputs } from './molang/inputs.mjs';
import { stripJsonComments } from './molang/census.mjs';
import { cartBones, cargoBone, CART_VARIANTS, CARGO_TEXTURE } from './minecart-geo.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const CACHE = path.join(ROOT, 'godot', '.cache', 'bedrock-samples');
const MODELS = path.join(ROOT, 'godot', 'packs', 'vanilla', 'models');
const MANIFEST = path.join(MODELS, 'BAKE_MANIFEST.json');
const GEO_SRC = path.join(CACHE, 'resource_pack', 'models', 'entity');
const ANIM_SRC = path.join(CACHE, 'resource_pack', 'animations');
const ENT_SRC = path.join(CACHE, 'resource_pack', 'entity');
const TEX_PACK = path.join(ROOT, 'godot', 'packs', 'vanilla', 'textures', 'entity');

const GEO_ALIAS = {
  cow: { file: 'cow.geo.json', identifier: 'geometry.cow.v1.8' },
  mooshroom: { file: 'cow.geo.json', identifier: 'geometry.cow.v1.8', texture: 'cow/red_mooshroom.png' },
  rabbit: { file: 'rabbit.geo.json', identifier: 'geometry.rabbit.v1.8', texture: 'rabbit/brown.png' },
  bat: { file: 'bat_v2.geo.json', identifier: 'geometry.bat_v2', texture: 'bat.png' },
  zombie_villager: { file: 'zombie_villager_v2.geo.json', identifier: 'geometry.zombie.villager_v2', texture: 'zombie_villager/zombie_villager.png' },
  sheep: { file: 'sheep.geo.json', identifier: 'geometry.sheep.v1.8:geometry.sheep.sheared.v1.8', texture: 'sheep/sheep.png' },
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
  villager: { file: 'villager_v2.geo.json', identifier: 'geometry.villager_v2', texture: 'villager/villager.png' },
  wandering_trader: { file: 'villager_v2.geo.json', identifier: 'geometry.villager_v2', texture: 'wandering_trader.png' },
  iron_golem: { file: 'iron_golem.geo.json', identifier: 'geometry.irongolem', texture: 'iron_golem/iron_golem.png' },
  cat: { file: 'cat.geo.json', identifier: 'geometry.cat', texture: 'cat/tabby.png' },
  pillager: { file: 'pillager.geo.json', identifier: 'geometry.pillager', texture: 'illager/pillager.png' },
  minecart: { file: 'minecart.geo.json', identifier: 'geometry.minecart.v1.8', texture: 'minecart.png' },
  ...Object.fromEntries(Object.keys(CART_VARIANTS).map((id) => [id,
    { file: 'minecart.geo.json', identifier: 'geometry.minecart.v1.8', texture: `${id}.png` }])),
  ender_dragon: { file: 'ender_dragon.geo.json', identifier: 'geometry.dragon', texture: 'enderdragon/dragon.png' },
  ender_crystal: { file: 'ender_crystal.geo.json', identifier: 'geometry.ender_crystal', texture: 'end_crystal/end_crystal.png' },
  wither: { file: 'wither_boss.geo.json', identifier: 'geometry.witherBoss', texture: 'wither/wither.png' },
  wither_skull: { file: 'wither_skull.geo.json', identifier: 'geometry.wither_skull', texture: 'wither/wither.png' },
};

const ANIM_ALIAS = {
  polar_bear: ['polar_bear', 'polarbear'],
  tropical_fish: ['tropical_fish', 'tropicalfish'],
  zombie_villager: ['zombie_villager', 'zombie'],
  husk: ['husk', 'zombie'],
  stray: ['stray', 'skeleton'],
  bogged: ['bogged', 'skeleton'],
  donkey: ['donkey', 'horse'],
  wandering_trader: ['villager'],
  wither: ['wither_boss'],
  ...Object.fromEntries(Object.keys(CART_VARIANTS).map((id) => [id, ['minecart']])),
};

const REST_POSE_ANIM = {
  axolotl: 'idle_floor',
};

const ALL_IDS = [
  'zombie', 'zombie_villager', 'husk', 'drowned', 'skeleton', 'stray', 'bogged',
  'creeper', 'spider', 'enderman', 'witch', 'slime', 'phantom', 'creaking',
  'cow', 'mooshroom', 'pig', 'sheep', 'chicken', 'rabbit', 'bat',
  'wolf', 'fox', 'llama', 'polar_bear', 'goat', 'panda', 'armadillo',
  'ocelot', 'parrot', 'horse', 'donkey', 'frog', 'bee', 'cod',
  'salmon', 'pufferfish', 'tropical_fish', 'squid', 'dolphin', 'turtle', 'axolotl',
  'villager', 'iron_golem', 'cat', 'wandering_trader', 'pillager',
  'minecart', 'ender_dragon', 'ender_crystal', 'wither', 'wither_skull',
  ...Object.keys(CART_VARIANTS),
];

const PLAYER_TEXTURE_FALLBACK = 'player/wide/steve.png';

const EXCLUDE = new Set(['player']);

const SPIDER_LEG_POSE = {
  leg0: [0, 45, -45],
  leg1: [0, -45, 45],
  leg2: [0, 22.5, -33.3],
  leg3: [0, -22.5, 33.3],
  leg4: [0, -22.5, -33.3],
  leg5: [0, 22.5, 33.3],
  leg6: [0, -45, -45],
  leg7: [0, 45, 45],
};

const HIDDEN_HORSE = ['MuleEarL', 'MuleEarR', 'BagL', 'BagR', 'Saddle', 'Bridle', 'BitL', 'BitR', 'ReinsL', 'ReinsR'];
const HIDDEN_DONKEY = ['EarL', 'EarR', 'Mane', 'BagL', 'BagR', 'Saddle', 'Bridle', 'BitL', 'BitR', 'ReinsL', 'ReinsR'];

function geoSourcePath(id) {
  if (GEO_ALIAS[id]) return path.join(GEO_SRC, GEO_ALIAS[id].file);
  return path.join(GEO_SRC, id + '.geo.json');
}

function loadGeoJson(file) {
  return JSON.parse(stripJsonComments(fs.readFileSync(path.join(GEO_SRC, file), 'utf8')));
}

let parentIndex = null;
function getParentResolver() {
  if (!parentIndex) {
    parentIndex = new Map();
    for (const f of fs.readdirSync(GEO_SRC).sort()) {
      if (!/\.geo\.json$/.test(f)) continue;
      let json;
      try {
        json = JSON.parse(stripJsonComments(fs.readFileSync(path.join(GEO_SRC, f), 'utf8')));
      } catch {
        continue;
      }
      const arr = json['minecraft:geometry'];
      const idents = Array.isArray(arr)
        ? arr.map((g) => (g.description ? g.description.identifier : null)).filter(Boolean)
        : Object.keys(json).filter((k) => k.startsWith('geometry.'));
      for (const ident of idents) {
        if (!parentIndex.has(ident)) parentIndex.set(ident, json);
        const base = 'geometry.' + ident.split(':')[0].replace(/^geometry\./, '').replace(/\.v\d+(\.\d+)*$/, '');
        if (!parentIndex.has(base)) parentIndex.set(base, json);
      }
    }
  }
  return (name) => parentIndex.get(name) || null;
}

function parseIdent(json, ident, extra = {}) {
  return parseGeo(json, ident, { resolveParent: getParentResolver(), ...extra });
}

function boneByName(geo, name) {
  const b = geo.bones.find((x) => x.name === name);
  if (!b) throw new Error((geo.id || '') + ' 缺骨 ' + name);
  return b;
}

function shiftPivotOriginY(geo, dy) {
  for (const b of geo.bones) {
    b.pivot[1] += dy;
    for (const c of b.cubes) c.origin[1] += dy;
  }
}

function markHidden(geo, names) {
  for (const b of geo.bones) {
    if (names.includes(b.name)) b.hidden = true;
  }
}

function mergeArmorCubes(geo, armorGeo, dy) {
  for (const ab of armorGeo.bones) {
    if (!ab.cubes.length) continue;
    const hit = geo.bones.find((x) => x.name === ab.name);
    if (!hit) continue;
    for (const c of ab.cubes) {
      const nc = { ...c, uv: { box: c.uv.box.slice() } };
      nc.uv.box[1] += dy;
      hit.cubes.push(nc);
    }
  }
}

function mushroomCubes(x, y, z) {
  const faces = { north: [0, 32, 16, 16], south: [0, 32, 16, 16] };
  return [
    { origin: [x - 5, y, z], size: [10, 10, 0], pivot: [x, y, z], rotation: [0, 45, 0], uv: { faces } },
    { origin: [x - 5, y, z], size: [10, 10, 0], pivot: [x, y, z], rotation: [0, -45, 0], uv: { faces } },
  ];
}

function prefixVariantBones(bones, prefix) {
  const origNames = new Set(bones.map((b) => b.name));
  for (const b of bones) {
    if (b.parent !== undefined && origNames.has(b.parent)) b.parent = prefix + b.parent;
    b.name = prefix + b.name;
    b.hidden = true;
  }
}

function postProcessGeo(id, geo, srcJson) {
  if (id === 'zombie' || id === 'zombie_villager' || id === 'husk' || id === 'drowned') {
    geo.arm_pose = 'raise';
    for (const name of ['leftArm', 'rightArm']) {
      const arm = geo.bones.find((b) => b.name === name);
      if (arm) arm.rotation = [-90, 0, 0];
    }
  }
  if (id === 'mooshroom') {
    geo.texture = [64, 64];
    boneByName(geo, 'head').cubes.push(...mushroomCubes(0, 24, -11));
    geo.bones.push({
      name: 'mushrooms_body',
      parent: 'body',
      pivot: [0, 22, 2],
      rotation: [0, 0, 0],
      cubes: [...mushroomCubes(-1, 22, -1), ...mushroomCubes(1, 22, 5)],
    });
  }
  if (id === 'sheep') {
    geo.texture = [64, 64];
    for (const b of geo.bones) {
      if (b.name.startsWith('wool_')) b.tint_part = 'wool';
    }
  }
  if (id === 'creeper') {
    const aura = {
      name: 'charge_aura',
      pivot: [0, 0, 0],
      rotation: [0, 0, 0],
      hidden: true,
      translucent: true,
      bone_texture: 'res://packs/vanilla/textures/entity/creeper/creeper_armor.png',
      cubes: [],
    };
    for (const b of geo.bones) {
      for (const c of b.cubes) {
        aura.cubes.push({ ...c, inflate: (c.inflate || 0) + 1.5 });
      }
    }
    geo.bones.push(aura);
  }
  if (id === 'stray') {
    mergeArmorCubes(geo, parseIdent(loadGeoJson('stray_armor.geo.json'), 'geometry.stray.armor.v1.8'), 32);
    geo.texture = [64, 64];
  }
  if (id === 'bogged') {
    geo.bones = geo.bones.filter((b) => b.name !== 'hat');
    mergeArmorCubes(geo, parseIdent(loadGeoJson('bogged_armor.geo.json'), 'geometry.bogged.armor'), 32);
    geo.texture = [64, 64];
  }
  if (id === 'drowned') {
    const dropped = new Set(['jacket', 'hat', 'rightSleeve', 'leftSleeve', 'rightPants', 'leftPants']);
    geo.bones = geo.bones.filter((b) => !dropped.has(b.name));
    const uvFix = { head: [0, 0], body: [16, 16], rightArm: [40, 16], leftArm: [32, 48], rightLeg: [0, 16], leftLeg: [16, 48] };
    for (const b of geo.bones) {
      const fix = uvFix[b.name];
      if (!fix || !b.cubes.length) continue;
      const base = b.cubes[0];
      const outer = { ...base, uv: { box: base.uv.box.slice() }, inflate: 0.25 };
      base.uv.box = [fix[0], fix[1], base.uv.box[2], base.uv.box[3], base.uv.box[4]];
      outer.uv.box = [fix[0], fix[1] + 64, base.uv.box[2], base.uv.box[3], base.uv.box[4]];
      b.cubes.push(outer);
    }
    geo.texture = [64, 128];
  }
  if (id === 'dolphin') {
    const uvFix = { body: [22, 0], tail: [0, 19], tail_fin: [19, 20], back_fin: [51, 0], left_fin: [48, 20], right_fin: [48, 20] };
    for (const b of geo.bones) {
      const fix = uvFix[b.name];
      if (!fix) continue;
      for (const c of b.cubes) {
        c.uv.box[0] = fix[0];
        c.uv.box[1] = fix[1];
        if (b.name === 'right_fin') c.mirror_uv = true;
      }
    }
  }
  if (id === 'slime') {
    const armor = parseIdent(loadGeoJson('slime_armor.geo.json'), 'geometry.slime.armor');
    const cubeBone = armor.bones.find((b) => b.name === 'cube');
    geo.bones.push({
      name: 'outer_gel',
      parent: 'cube',
      pivot: [0, 24, 0],
      rotation: [0, 0, 0],
      translucent: true,
      cubes: cubeBone ? cubeBone.cubes : [],
    });
  }
  if (id === 'pufferfish') {
    const mid = parseIdent(srcJson, 'pufferfish.mid');
    const large = parseIdent(srcJson, 'pufferfish.large');
    prefixVariantBones(mid.bones, 'mid_');
    prefixVariantBones(large.bones, 'large_');
    geo.bones.push(...mid.bones, ...large.bones);
  }
  if (id === 'tropical_fish') {
    geo.default_tint = [0.95, 0.45, 0.12];
  }
  if (id === 'spider') {
    for (const b of geo.bones) {
      if (SPIDER_LEG_POSE[b.name]) b.rotation = SPIDER_LEG_POSE[b.name].slice();
    }
    geo.emissive_texture = 'res://packs/vanilla/textures/entity/spider/spider_eyes.png';
  }
  if (id === 'enderman') {
    shiftPivotOriginY(geo, 4);
    const head = boneByName(geo, 'head');
    head.pivot[1] = 42;
    head.parent = 'body';
    for (const c of head.cubes) c.origin[1] = 42;
    boneByName(geo, 'hat').parent = 'head';
    geo.emissive_texture = 'res://packs/vanilla/textures/entity/enderman/enderman_eyes.png';
  }
  if (id === 'phantom') {
    shiftPivotOriginY(geo, -20);
    geo.emissive_texture = 'res://packs/vanilla/textures/entity/phantom_eyes.png';
  }
  if (id === 'creaking') {
    geo.emissive_texture = 'res://packs/vanilla/textures/entity/creaking/creaking_eyes.png';
  }
  if (id === 'squid') {
    shiftPivotOriginY(geo, 25);
  }
  if (id === 'salmon') {
    shiftPivotOriginY(geo, -3.5);
  }
  if (id === 'wolf') {
    boneByName(geo, 'body').bind_pose_rotation = [90, 0, 0];
    const upper = boneByName(geo, 'upperBody');
    upper.bind_pose_rotation = [90, 0, 0];
    upper.pivot[2] -= 5;
    for (const c of upper.cubes) c.origin[2] -= 5;
    boneByName(geo, 'tail').rotation = [55, 0, 0];
  }
  if (id === 'fox') {
    geo.texture = [48, 32];
    const body = boneByName(geo, 'body');
    body.bind_pose_rotation = [90, 0, 0];
    body.cubes[0].uv.box[0] = 24;
    body.cubes[0].uv.box[1] = 15;
    const headUv = [[1, 5], [8, 1], [15, 1], [6, 18]];
    for (const hname of ['head', 'head_sleeping']) {
      const h = boneByName(geo, hname);
      h.cubes.forEach((c, i) => {
        if (headUv[i]) { c.uv.box[0] = headUv[i][0]; c.uv.box[1] = headUv[i][1]; }
      });
    }
    boneByName(geo, 'head_sleeping').hidden = true;
    const legUv = { leg0: [4, 24], leg1: [13, 24], leg2: [4, 24], leg3: [13, 24] };
    for (const [ln, uv] of Object.entries(legUv)) {
      const l = boneByName(geo, ln);
      l.cubes[0].uv.box[0] = uv[0];
      l.cubes[0].uv.box[1] = uv[1];
    }
    const tail = boneByName(geo, 'tail');
    tail.bind_pose_rotation = [90, 0, 0];
    tail.cubes[0].uv.box[0] = 30;
    tail.cubes[0].uv.box[1] = 0;
  }
  if (id === 'llama') {
    boneByName(geo, 'body').bind_pose_rotation = [90, 0, 0];
    markHidden(geo, ['chest1', 'chest2']);
  }
  if (id === 'polar_bear') {
    boneByName(geo, 'body').bind_pose_rotation = [90, 0, 0];
    geo.model_scale = 1.2;
  }
  if (id === 'ocelot') {
    const body = boneByName(geo, 'body');
    body.bind_pose_rotation = [90, 0, 0];
    body.pivot[2] = 0;
    boneByName(geo, 'tail1').rotation = [55, 0, 0];
    const tail2 = boneByName(geo, 'tail2');
    tail2.pivot = [0, 1, 8];
    tail2.cubes[0].origin = [-0.5, -7, 8];
    tail2.rotation = [35, 0, 0];
  }
  if (id === 'parrot') {
    const tail = boneByName(geo, 'tail');
    tail.pivot[2] -= 1.8;
    tail.rotation = [30, 0, 0];
    for (const c of tail.cubes) c.origin[2] -= 1.8;
    for (const name of ['leg0', 'leg1']) {
      for (const c of boneByName(geo, name).cubes) c.origin[1] += 0.5;
    }
  }
  if (id === 'armadillo') {
    markHidden(geo, ['body_rolled_up']);
  }
  if (id === 'horse') {
    markHidden(geo, HIDDEN_HORSE);
  }
  if (id === 'donkey') {
    markHidden(geo, HIDDEN_DONKEY);
    geo.model_scale = 0.87;
  }
  if (id === 'turtle') {
    markHidden(geo, ['eggbelly']);
  }
  if (id === 'husk') {
    geo.model_scale = 1.0625;
  }
  if (id === 'villager' || id === 'wandering_trader') {
    geo.texture = [64, 64];
    geo.model_scale = 0.9375;
    boneByName(geo, 'brim').bind_pose_rotation = [-90, 0, 0];
    boneByName(geo, 'arms').rotation = [-43, 0, 0];
  }
  if (id === 'wandering_trader') {
    markHidden(geo, ['brim']);
  }
  if (id === 'cat') {
    const body = boneByName(geo, 'body');
    body.bind_pose_rotation = [90, 0, 0];
    body.pivot[2] = 0;
    boneByName(geo, 'tail1').rotation = [55, 0, 0];
    const tail2 = boneByName(geo, 'tail2');
    tail2.pivot = [0, 1, 8];
    tail2.cubes[0].origin = [-0.5, -7, 8];
    tail2.rotation = [35, 0, 0];
  }
  if (id === 'ender_dragon') {
    shiftPivotOriginY(geo, 38);
    geo.emissive_texture = 'res://packs/vanilla/textures/entity/enderdragon/dragon_eyes.png';
  }
  if (id === 'ender_crystal') {
    markHidden(geo, ['base']);
  }
  if (id === 'wither') {
    geo.model_scale = 2.0;
  }
  if (id === 'minecart' || CART_VARIANTS[id] !== undefined) {
    geo.bones = cartBones();
    if (CART_VARIANTS[id] !== undefined) {
      geo.bones.push(cargoBone(id));
      geo.texture = CARGO_TEXTURE.slice();
    }
  }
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
  const prefixIds = ANIM_ALIAS[id] || [id];
  const files = fs.readdirSync(ANIM_SRC).filter((f) => f.endsWith('.json'));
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

function parseGeoFor(id) {
  const p = geoSourcePath(id);
  if (!fs.existsSync(p)) return { error: '缺 geo 源: ' + path.basename(p) };
  const json = loadGeoJson(GEO_ALIAS[id] ? GEO_ALIAS[id].file : id + '.geo.json');
  const ident = GEO_ALIAS[id] ? GEO_ALIAS[id].identifier : id;
  const opts = id === 'sheep' ? { childBonePrefix: 'wool_' } : {};
  const out = parseIdent(json, ident, opts);
  out.id = id;
  postProcessGeo(id, out, json);
  return out;
}

function applyRestPose(id, geo, anim) {
  const name = REST_POSE_ANIM[id];
  const an = name ? anim.animations[name] : null;
  if (!an) return;
  for (const [bone, tr] of Object.entries(an.tracks)) {
    if (!Array.isArray(tr.rot) || !tr.rot.length) continue;
    const b = geo.bones.find((x) => x.name.toLowerCase() === bone);
    if (b) b.rotation = tr.rot[0].slice();
  }
}

function writePlaceholder(id, texture) {
  const name = id.split('_').map((s) => s[0].toUpperCase() + s.slice(1)).join('');
  const tex = `res://packs/vanilla/textures/entity/${texture}`;
  const text = '[gd_scene load_steps=2 format=3]\n\n'
    + `[ext_resource type="Texture2D" path="${tex}" id="2_tex"]\n\n`
    + `[node name="${name}" type="Node3D"]\n`
    + `metadata/geo_json = "res://packs/vanilla/models/geo/${id}.json"\n`
    + `metadata/anim_json = "res://packs/vanilla/models/anim/${id}.json"\n`
    + `metadata/texture = "${tex}"\n`;
  fs.writeFileSync(path.join(MODELS, id + '.tscn'), text, 'utf8');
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
  let anim = null;
  if (!geoOnly) {
    anim = bakeAnim(id);
    anim.texture = rec.texture;
    applyRestPose(id, geo, anim);
    rec.bones = geo.bones.length;
  }
  fs.mkdirSync(path.join(MODELS, 'geo'), { recursive: true });
  fs.writeFileSync(path.join(MODELS, 'geo', id + '.json'), JSON.stringify(geo, null, 2) + '\n', 'utf8');
  if (anim) {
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
if (args.includes('--all')) ids = ALL_IDS;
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
  if (args.includes('--placeholder')) writePlaceholder(id, rec.texture);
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
