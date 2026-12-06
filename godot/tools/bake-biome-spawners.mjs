'use strict';
/* bake-biome-spawners.mjs — 票 W7-05 契约 1：从 1.21.4 client jar 解 worldgen/biome/plains.json
   → packs/vanilla/spawn/biome_plains.json（monster / creature 每条 {weight, group:[min,max]}）。
   用法: node tools/bake-biome-spawners.mjs [--verify]
   --verify: 断言四个 4–4（zombie 95 / skeleton 100 / creeper 100 / spider 100）与末影人 1–4
   （mc-canonical-verification V#38）；不符 → 打印差异并 exit 1。
   来源优先级：jar 数据文件 > wiki 转述（V#38 已核值，此处只做机器复核）。 */
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '..');
const JAR = 'E:/mc-assets/1.21.4/client-1.21.4.jar';
const CACHE = path.join(ROOT, 'godot', '.cache', 'jar');
const ENTRY = 'data/minecraft/worldgen/biome/plains.json';
const OUT = path.join(ROOT, 'godot', 'packs', 'vanilla', 'spawn', 'biome_plains.json');
const INNER = path.join(CACHE, ENTRY);

function extract() {
  fs.mkdirSync(path.dirname(INNER), {recursive: true});
  // tar -xf 支持 zip 与 jar（Windows bsdtar）；票面指定口径
  execFileSync('tar', ['-xf', JAR, '-C', CACHE, ENTRY], {stdio: 'pipe'});
}

function convert(raw) {
  const biome = JSON.parse(raw);
  const out = {_source: 'client-1.21.4.jar data/minecraft/worldgen/biome/plains.json（票 W7-05 契约 1；V#38 复核）'};
  for (const cat of ['monster', 'creature']) {
    out[cat] = {};
    for (const e of biome.spawners?.[cat] ?? []) {
      out[cat][e.type] = {weight: e.weight, group: [e.minCount, e.maxCount]};
    }
  }
  out.creature_spawn_probability = biome.creature_spawn_probability ?? 0.1;
  return out;
}

function verify(t) {
  const bad = [];
  const m = t.monster ?? {};
  for (const [id, w] of [['minecraft:zombie', 95], ['minecraft:skeleton', 100],
    ['minecraft:creeper', 100], ['minecraft:spider', 100]]) {
    const e = m[id];
    if (!e || e.weight !== w || e.group[0] !== 4 || e.group[1] !== 4) {
      bad.push(`${id} 期望 {weight:${w}, group:[4,4]} 实测 ${JSON.stringify(e)}`);
    }
  }
  const em = m['minecraft:enderman'];
  if (!em || em.group[0] !== 1 || em.group[1] !== 4) {
    bad.push(`enderman 期望 group:[1,4] 实测 ${JSON.stringify(em)}`);
  }
  if (bad.length) {
    console.error('VERIFY FAIL (V#38):\n' + bad.map((s) => '  ' + s).join('\n'));
    process.exit(1);
  }
  console.log('VERIFY OK: zombie 95 / skeleton 100 / creeper 100 / spider 100 均 4–4，enderman 1–4');
}

let raw;
try {
  extract();
  raw = fs.readFileSync(INNER, 'utf8');
} catch (e) {
  console.error('jar 解出失败（检查 ' + JAR + '）: ' + e.message);
  process.exit(1);
}
const table = convert(raw);
fs.mkdirSync(path.dirname(OUT), {recursive: true});
fs.writeFileSync(OUT, JSON.stringify(table, null, 2) + '\n', 'utf8');
const sha = crypto.createHash('sha1').update(raw).digest('hex');
console.log(`baked: ${OUT}（plains monster ${Object.keys(table.monster).length} 条 / creature ${Object.keys(table.creature).length} 条；源 sha1 ${sha.slice(0, 12)}）`);
verify(table);
