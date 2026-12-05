// ==== fetch-bedrock-samples.mjs ====
// 名称: fetch-bedrock-samples
// 职责: sparse clone Mojang/bedrock-samples 到 godot/.cache/bedrock-samples（不入库），
//       断言 14 敌对 geo 齐全，记 commit 到 packs/vanilla/models/BAKE_MANIFEST.json
// 用法: node godot/tools/fetch-bedrock-samples.mjs
// 边界: 零依赖(Node >= 20)；git >= 2.25（sparse-checkout）；已存在则跳过 clone 只补 sparse
// 退路: 任一 14 geo 缺 → 切 preview 分支重试一次；仍缺 → 退出码 2 并列出缺名（R11）
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const URL_REPO = 'https://github.com/Mojang/bedrock-samples';
// S1: fileURLToPath 解码转义，仓库路径含空格也不写错目录
const ROOT = fileURLToPath(new URL('../..', import.meta.url)); // 仓库根
const DEST = path.join(ROOT, 'godot', '.cache', 'bedrock-samples');
const MANIFEST = path.join(ROOT, 'godot', 'packs', 'vanilla', 'models', 'BAKE_MANIFEST.json');
const SPARSE_PATHS = [
  'resource_pack/models/entity',
  'resource_pack/animations',
  'resource_pack/animation_controllers',
  'resource_pack/entity',
  'behavior_pack/entities',
];
// R11: creaking / bogged 为 1.21.4 新增，main 缺则 preview 兜底
const HOSTILES = [
  'zombie', 'zombie_villager', 'husk', 'drowned', 'skeleton', 'stray', 'bogged',
  'creeper', 'spider', 'enderman', 'witch', 'slime', 'phantom', 'creaking',
];

function git(args, ok = [0]) {
  const r = spawnSync('git', args, { stdio: 'inherit' });
  if (!ok.includes(r.status)) {
    console.error('git 失败: ' + args.join(' ') + ' (exit ' + r.status + ')');
    process.exit(1);
  }
  return r;
}

function countFiles(rel) {
  const dir = path.join(DEST, rel);
  if (!fs.existsSync(dir)) return 0;
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).length;
}

function missingHostiles() {
  const geoDir = path.join(DEST, 'resource_pack', 'models', 'entity');
  return HOSTILES.filter((id) => !fs.existsSync(path.join(geoDir, id + '.geo.json')));
}

// S2: 已存在则跳过 clone（幂等），首次用 partial clone + sparse 只拉 5 目录
if (!fs.existsSync(path.join(DEST, '.git'))) {
  fs.mkdirSync(path.dirname(DEST), { recursive: true });
  git(['clone', '--filter=blob:none', '--depth', '1', '--sparse', URL_REPO, DEST]);
} else {
  console.log('已存在，跳过 clone: ' + DEST);
}

let onPreview = false;
git(['-C', DEST, 'sparse-checkout', 'set', ...SPARSE_PATHS]);

let missing = missingHostiles();
if (missing.length > 0 && !onPreview) {
  // R11: main 缺 → preview 重试一次
  console.log('main 缺 ' + missing.length + ' 个 geo，切 preview 重试: ' + missing.join(','));
  git(['-C', DEST, 'fetch', '--depth', '1', 'origin', 'preview']);
  git(['-C', DEST, 'checkout', 'preview']);
  git(['-C', DEST, 'sparse-checkout', 'set', ...SPARSE_PATHS]);
  onPreview = true;
  missing = missingHostiles();
}
if (missing.length > 0) {
  console.error('仍缺 geo（lead 裁决）: ' + missing.join(', '));
  process.exit(2);
}

const commit = spawnSync('git', ['-C', DEST, 'rev-parse', 'HEAD'], { encoding: 'utf8' });
if (commit.status !== 0) {
  console.error('rev-parse 失败');
  process.exit(1);
}
const head = commit.stdout.trim();

// S3: 清单先读旧内容再追加，保留此前 baked 段
let manifest = {};
if (fs.existsSync(MANIFEST)) {
  try { manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')); } catch { manifest = {}; }
}
manifest.commit = head;
manifest.branch = onPreview ? 'preview' : 'main';
manifest.url = URL_REPO;
manifest.fetched_at = new Date().toISOString();
manifest.files = {
  geo: countFiles('resource_pack/models/entity'),
  anim: countFiles('resource_pack/animations'),
  controllers: countFiles('resource_pack/animation_controllers'),
  entities: countFiles('resource_pack/entity'),
  behaviors: countFiles('behavior_pack/entities'),
};
fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ ok: true, commit: head, branch: manifest.branch, files: manifest.files }));
