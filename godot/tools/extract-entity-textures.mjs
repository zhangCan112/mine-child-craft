// ==== extract-entity-textures.mjs ====
// 名称: extract-entity-textures
// 职责: 从 godot/.cache/jar/assets/minecraft/textures/entity/** 复制 14 敌对 + steve
//       共 15 张贴图到 godot/packs/vanilla/textures/entity/<path>（保留子目录）
// 用法: node godot/tools/extract-entity-textures.mjs
// 边界: 零依赖(Node >= 20)；entity/ 下非 png 忽略；sha1 记入 BAKE_MANIFEST.json
// 退路: 本仓 jar 缓存未含 entity 目录（W4 只解了 block/gui/item）→ 缺的文件从
//       InventivetalentDev/minecraft-assets@1.21.4 raw 单文件下载（curl.exe -k -L），
//       先落 .cache/jar 同路径再复制，sha1 与字节记入清单（vendor.json 口径）
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url)); // 仓库根
const SRC = path.join(ROOT, 'godot', '.cache', 'jar', 'assets', 'minecraft', 'textures', 'entity');
const DST = path.join(ROOT, 'godot', 'packs', 'vanilla', 'textures', 'entity');
const MANIFEST = path.join(ROOT, 'godot', 'packs', 'vanilla', 'models', 'BAKE_MANIFEST.json');
const MC_TAG = '1.21.4';
const RAW_BASE = 'https://raw.githubusercontent.com/InventivetalentDev/minecraft-assets/' + MC_TAG + '/assets/minecraft/textures/entity/';
// 14 敌对 + steve；键 = entity/ 下相对路径（保留子目录）
const WANTED = [
  'zombie/zombie.png',
  'zombie_villager/zombie_villager.png',
  'zombie/husk.png',
  'zombie/drowned.png',
  'skeleton/skeleton.png',
  'skeleton/stray.png',
  'skeleton/bogged.png',
  'creeper/creeper.png',
  'spider/spider.png',
  'enderman/enderman.png',
  'witch.png',
  'slime/slime.png',
  'phantom.png',
  'creaking/creaking.png',
  'player/wide/steve.png',
  // 票 W9-01 契约 4：9 被动/中性（Java 贴图，与 bedrock resolveTexture 相对路径一致）
  'cow/cow.png',
  'cow/red_mooshroom.png', // Java 1.21.4 无 cow/mooshroom.png（404 实测），红色蘑菇牛 = red_mooshroom
  'pig/pig.png',
  'sheep/sheep.png',
  'chicken.png',
  'rabbit/brown.png',
  'bat.png',
  'wolf/wolf.png',
  'fox/fox.png',
  // 票 W9-02 契约 9：大型 5 + 丛林 2 + 马·驴 + 青蛙·蜜蜂（Java 路径逐个 200 实测 2026-12-07；
  // llama = creamy、horse = white 一档、donkey 与 horse 同目录、ocelot 在 cat/、北极熊在 bear/）
  'llama/creamy.png',
  'bear/polarbear.png',
  'goat/goat.png',
  'panda/panda.png',
  'armadillo.png',
  'cat/ocelot.png',
  'parrot/parrot_red_blue.png',
  'horse/horse_white.png',
  'horse/donkey.png',
  'frog/temperate_frog.png',
  'bee/bee.png',
  // 票 W9-03 契约 8：水生 9 种（Java 1.21.4 路径，GitHub 目录实测 2026-12-07：鱼族在 fish/、热带鱼 = tropical_a
  // 单图 + pattern 叠层、鱿鱼 / 海龟 / 美西螈在子目录）
  'fish/cod.png',
  'fish/salmon.png',
  'fish/pufferfish.png',
  'fish/tropical_a.png',
  'squid/squid.png',
  'dolphin.png',
  'turtle/big_sea_turtle.png',
  'axolotl/axolotl_lucy.png',
];

function sha1Of(buf) {
  return createHash('sha1').update(buf).digest('hex');
}

function downloadToCache(rel) {
  const dst = path.join(SRC, rel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  const url = RAW_BASE + rel;
  const r = spawnSync('curl.exe', ['-k', '-L', '-C', '-', '--fail', '--retry', '3', '--retry-delay', '2', '-o', dst, url], { stdio: 'inherit' });
  if (r.status !== 0) {
    console.error('下载失败: ' + rel + ' (curl exit ' + r.status + ')');
    process.exit(1);
  }
}

let manifest = {};
if (fs.existsSync(MANIFEST)) {
  try { manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')); } catch { manifest = {}; }
}
const textures = {};
let copied = 0;
fs.mkdirSync(DST, { recursive: true });
for (const rel of WANTED) {
  let src = path.join(SRC, rel);
  if (!fs.existsSync(src)) {
    console.log('jar 缺 ' + rel + ' → raw 单文件补拉');
    downloadToCache(rel);
  }
  const buf = fs.readFileSync(src);
  if (buf.length === 0) {
    console.error('字节数为 0: ' + rel);
    process.exit(1);
  }
  const dst = path.join(DST, rel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  textures[rel] = { sha1: sha1Of(buf), bytes: buf.length };
  copied++;
  console.log('已放置 textures/entity/' + rel + ' (' + buf.length + ' B)');
}

manifest.textures = {
  mc: MC_TAG,
  base: RAW_BASE,
  files: textures,
  total_bytes: Object.values(textures).reduce((s, t) => s + t.bytes, 0),
};
manifest.generated_at = new Date().toISOString();
fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ ok: true, copied, total_bytes: manifest.textures.total_bytes }));
