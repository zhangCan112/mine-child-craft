#!/usr/bin/env node
 'use strict';
/* bake-biome-colors.mjs — 票 R2-08 契约 ②：群系着色色表烘焙器（Node >= 20，零依赖；PNG 解码复用 bake-block-atlas.mjs）
    输入 client-1.21.4.jar：data/minecraft/worldgen/biome/*.json（temperature / downfall / effects.grass_color /
      foliage_color / water_color）+ assets/minecraft/textures/colormap/{grass,foliage}.png（256×256，解到 godot/.cache/jar）
    输出 packs/vanilla/biome/biome_colors.json：
      { "_meta": {...}, "default_water_color": "#3F76E4", "biomes": { "<id>": {temperature, downfall, grass_color,
        foliage_color, water_color, grass_modifier} } }
    取色口径（Java 1.21.4 Biome.SpecialEffects / ColorizerGrass / ColorizerFoliage；索引轴由烘焙自检实测定）：
      · 无 override 时 grass = colormap.grass[y<<8 | x]、foliage = colormap.foliage[y<<8 | x]，
        x = (1−T)·255、y = (1−T·H)·255（T 钳 [0,1]；有效湿度 = 降雪/降雨 × 温度，两图同轴）；索引取整 floor；
      · 有 grass_color / foliage_color override 则直接用（badlands 系 / 樱花林 / 红树林沼泽 / 苍白花园 / 沼泽）；
      · water_color 缺省 4159204 = 0x3F76E4（rendertype_translucent ColorModulator = (1,1,1,1)，无额外固定系数）；
      · swamp 的草色是 GrassColorModifier 按噪声在 0x6A7039 基色上调制的结果——非单值，记 grass_modifier 并照记 override 基色。
    自检：plains（T=0.8 H=0.4）实算草色须 = 0x91BD59、叶色须 = 0x77AB2F（与现有 VanillaPack 常数一致），另核 desert /
      forest / taiga / snowy_plains / jungle 五群系草色 + 叶色（mc-canonical-verification 已核值）；任一不符 exit 1。
    实测记录：首版按 (1−H)<<8 | (1−T) 索引得 plains #8ABF57 / #599854 ≠ 期望；在 colormap 内反查 0x91BD59 / 0x77AB2F
      坐标得 x=51、y≈173 → 有效湿度 = T·H。
    用法: node godot/tools/bake-biome-colors.mjs [--verify]（--verify = 内存重烘与落盘逐字节比对） */
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {decodePng} from './bake-block-atlas.mjs';

const GODOT_DIR = path.resolve(import.meta.dirname, '..');
const JAR = 'E:/mc-assets/1.21.4/client-1.21.4.jar';
const CACHE = path.join(GODOT_DIR, '.cache', 'jar');
const BIOME_DIR = path.join(CACHE, 'data', 'minecraft', 'worldgen', 'biome');
const COLORMAP_DIR = path.join(CACHE, 'assets', 'minecraft', 'textures', 'colormap');
const OUT = path.join(GODOT_DIR, 'packs', 'vanilla', 'biome', 'biome_colors.json');
const DEFAULT_WATER = 0x3F76E4; // Biome 水色缺省（plains.json water_color 4159204 同值）
const sha1 = (b) => createHash('sha1').update(b).digest('hex');

function extract() {
  // tar -xf 支持 zip 与 jar（Windows bsdtar）；目录条目递归解出
  for (const d of ['data/minecraft/worldgen/biome', 'assets/minecraft/textures/colormap']) {
    fs.mkdirSync(path.join(CACHE, d), {recursive: true});
    execFileSync('tar', ['-xf', JAR, '-C', CACHE, d], {stdio: 'pipe'});
  }
}

// colormap 取色：T 钳 [0,1] → x = (1−T)·255、y = (1−T·H)·255（floor）→ 像素（高字节 = 行 y）
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const idx = (t, h) => (Math.floor((1 - clamp01(t) * clamp01(h)) * 255) << 8) | Math.floor((1 - clamp01(t)) * 255);
const pixel = (img, i) => (img.rgba[i * 4] << 16) | (img.rgba[i * 4 + 1] << 8) | img.rgba[i * 4 + 2];
const hex = (v) => '#' + v.toString(16).toUpperCase().padStart(6, '0');

function convert(grassImg, foliageImg) {
  const biomes = {};
  for (const f of fs.readdirSync(BIOME_DIR).filter((n) => n.endsWith('.json')).sort()) {
    const b = JSON.parse(fs.readFileSync(path.join(BIOME_DIR, f), 'utf8'));
    const t = b.temperature ?? 0.8;
    const h = b.downfall ?? 0.4;
    const fx = b.effects ?? {};
    biomes['minecraft:' + f.replace(/\.json$/, '')] = {
      temperature: t,
      downfall: h,
      grass_color: hex(fx.grass_color ?? pixel(grassImg, idx(t, h))),
      foliage_color: hex(fx.foliage_color ?? pixel(foliageImg, idx(t, h))),
      water_color: hex(fx.water_color ?? DEFAULT_WATER),
      grass_modifier: b.effects?.grass_color_modifier ?? 'none',
    };
  }
  return {
    _meta: {
      source: 'client-1.21.4.jar data/minecraft/worldgen/biome/*.json + assets/minecraft/textures/colormap/{grass,foliage}.png（票 R2-08）',
      colormap_grass_sha1: sha1(fs.readFileSync(path.join(COLORMAP_DIR, 'grass.png'))).slice(0, 12),
      colormap_foliage_sha1: sha1(fs.readFileSync(path.join(COLORMAP_DIR, 'foliage.png'))).slice(0, 12),
      index_formula: 'x=(1-T)*255, y=(1-T*H)*255（T 钳 [0,1]）→ pixels[y<<8|x]，grass / foliage 同轴',
      biomes: Object.keys(biomes).length,
    },
    default_water_color: hex(DEFAULT_WATER),
    biomes,
  };
}

// 自检表：群系 → [草色, 叶色]（mc-canonical-verification 已核值；null = 该项不核）
const SELF_CHECK = {
  plains: ['#91BD59', '#77AB2F'],
  desert: ['#BFB755', '#AEA42A'],
  forest: ['#79C05A', '#59AE30'],
  taiga: ['#86B783', '#68A464'],
  snowy_plains: ['#80B497', '#60A17B'],
  jungle: ['#59C93C', '#30BB0B'],
};

// 自检：六群系实算草色 / 叶色 + plains 水色 + badlands override（任一不符 → exit 1）
function selfCheck(table) {
  const bad = [];
  for (const [name, [grass, foliage]] of Object.entries(SELF_CHECK)) {
    const b = table.biomes['minecraft:' + name];
    if (b === undefined) {
      bad.push(name + '.json 缺失');
      continue;
    }
    if (b.grass_color !== grass) bad.push(`${name} 草色 ${b.grass_color} ≠ ${grass}`);
    if (b.foliage_color !== foliage) bad.push(`${name} 叶色 ${b.foliage_color} ≠ ${foliage}`);
  }
  const p = table.biomes['minecraft:plains'];
  if (p !== undefined && p.water_color !== '#3F76E4') bad.push(`plains 水色 ${p.water_color} ≠ 0x3F76E4`);
  const s = table.biomes['minecraft:badlands'];
  if (s !== undefined && s.grass_color !== '#90814D') bad.push(`badlands 草色 override ${s.grass_color} ≠ 0x90814D`);
  return bad;
}

function build() {
  extract();
  const grassImg = decodePng(fs.readFileSync(path.join(COLORMAP_DIR, 'grass.png')));
  const foliageImg = decodePng(fs.readFileSync(path.join(COLORMAP_DIR, 'foliage.png')));
  if (grassImg.w !== 256 || grassImg.h !== 256 || foliageImg.w !== 256 || foliageImg.h !== 256) {
    throw new Error('colormap 非 256×256');
  }
  const table = convert(grassImg, foliageImg);
  const bad = selfCheck(table);
  if (bad.length > 0) {
    console.error('SELF-CHECK FAIL:\n' + bad.map((s) => '  ' + s).join('\n'));
    process.exit(1);
  }
  return JSON.stringify(table, null, 2) + '\n';
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const json = build();
  if (process.argv.includes('--verify')) {
    if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== json) {
      console.error('verify FAIL: biome_colors.json 与内存重烘不一致');
      process.exit(1);
    }
    console.log('verify OK: biome_colors.json 与内存重烘逐字节一致');
  } else {
    fs.mkdirSync(path.dirname(OUT), {recursive: true});
    fs.writeFileSync(OUT, json);
    console.log(`baked: ${OUT}（${JSON.parse(json)._meta.biomes} 群系；plains 草 0x91BD59 / 叶 0x77AB2F / 水 0x3F76E4 自检通过）`);
  }
}
