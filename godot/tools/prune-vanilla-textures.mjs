#!/usr/bin/env node
// prune-vanilla-textures.mjs — tools
// 职责: 清理 packs/vanilla/textures/**（不含 atlas/）里没有任何引用的 png（及其 .import / .mcmeta / .uid），
//       并把保留下来的 .png.import 的导入参数统一为无损、无 mipmap、关闭 Detect 3D（像素风）。
// interface: node godot/tools/prune-vanilla-textures.mjs [--dry-run | --apply]
//            --dry-run（默认）只打印统计与删除清单前 50 条；--apply 落盘。幂等：第二次运行 0 改动。
// 依赖: 仅 node:fs / node:path；引用集来自 mc_engine、packs（不含 raw/）、app、tools、tests、addons/wyvernbox*/ 的文本源。
// 可测性: 仓库根 npm run prune:textures（dry-run）/ npm run prune:textures:apply；两次 apply 第二次须报 0 删除 0 改写。
// 禁止事项: 不动 textures/atlas/、packs/vanilla/raw/、addons、引擎与测试代码；不 git 提交；不整目录排除 textures/block（运行时按 id 加载图标）。
//
// 引用判定（满足任一即保留）：
//   1. res:// 完整路径或裸文件名（如 dirt.png）出现在任一文本源里；
//   2. 目录级保留：文本源里有 `res://packs/<pack>/textures/<dir>/` 后跟格式化占位（%s / %d / ${）的路径模板，
//      该目录整体保留——**例外** textures/item 与 textures/block：它们的动态拼接结果已由 bake-vanilla-blocks.mjs
//      回填进 packs/vanilla/items/*.json 与 blocks/*.json，所以按 JSON 引用集逐文件判断（图集的源贴图在 raw/，不在此目录保留）。
//   3. 其余目录（entity/**、gui/**）只按第 1 条判断。
// 注意：目录级保留只决定「不删」，不替它们改写 import 参数之外的东西；import 参数改写作用于全部保留下来的 png。
import fs from 'node:fs';
import path from 'node:path';

const GODOT = path.resolve(import.meta.dirname, '..');
const TEX_ROOT = path.join(GODOT, 'packs', 'vanilla', 'textures');
const KEEP_TOP = 'atlas'; // 永不触碰
const SOURCE_DIRS = [
  {dir: 'mc_engine', skip: []},
  {dir: 'packs', skip: [path.join('vanilla', 'raw')]},
  {dir: 'app', skip: []},
  {dir: 'tools', skip: []},
  {dir: 'tests', skip: []},
  {dir: 'addons/wyvernbox', skip: []},
  {dir: 'addons/wyvernbox_prefabs', skip: []},
];
const SOURCE_EXT = new Set(['.gd', '.tscn', '.tres', '.json', '.gdshader', '.js', '.mjs', '.cfg']);
const PLACEHOLDER = /%[sdv]|%\([^)]*\)[sdv]|\$\{/;

const APPLY = process.argv.includes('--apply');

function walk(dir, out) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, {withFileTypes: true})) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === '.gdignore' || ent.name.startsWith('.')) continue;
      walk(p, out);
    } else out.push(p);
  }
  return out;
}

// ---- 1. 收集文本源 ----
const sourceFiles = [];
for (const s of SOURCE_DIRS) {
  const root = path.join(GODOT, s.dir);
  if (!fs.existsSync(root)) continue;
  if (fs.statSync(root).isFile()) { sourceFiles.push(root); continue; }
  for (const p of walk(root, [])) {
    const rel = path.relative(GODOT, p);
    if (s.skip.some((k) => rel.startsWith(k + path.sep))) continue;
    if (SOURCE_EXT.has(path.extname(p))) sourceFiles.push(p);
  }
}

const referencedFiles = new Set(); // 例如 "dirt.png"
const templateDirs = new Map();    // "textures/item" -> [出处...]
const RES_RE = /res:\/\/packs\/[a-z]+\/textures\/([A-Za-z0-9_./]+)/g;

for (const file of sourceFiles) {
  const text = fs.readFileSync(file, 'utf8');
  const rel = path.relative(GODOT, file).replace(/\\/g, '/');
  // 目录级模板：res://packs/<pack>/textures/<...>/ 后在同一个字符串字面量内出现占位
  for (const m of text.matchAll(RES_RE)) {
    const tail = text.slice(m.index + m[0].length);
    const lit = tail.split(/["'\n]/)[0];
    if (!PLACEHOLDER.test(lit)) continue;
    // 正则以「目录/」结尾捕获，组内即目录（可多级，如 gui/sprites/hud）
    const dir = 'textures/' + m[1].replace(/\/$/, '');
    if (!templateDirs.has(dir)) templateDirs.set(dir, new Set());
    templateDirs.get(dir).add(rel + ':' + (text.slice(0, m.index).split('\n').length));
  }
  // 完整路径引用：把 res://packs/<pack>/textures/<rel>.png 归一成 <rel>
  for (const m of text.matchAll(/packs\/[a-z]+\/textures\/([A-Za-z0-9_./-]+\.png)/g)) {
    referencedFiles.add(m[1]);
  }
}

// ---- 2. 扫描删除范围 ----
const allPng = walk(TEX_ROOT, []).filter((p) => p.endsWith('.png'));
const inScope = [];
for (const p of allPng) {
  const rel = path.relative(TEX_ROOT, p).replace(/\\/g, '/');
  if (rel.startsWith(KEEP_TOP + '/')) continue;
  inScope.push({abs: p, rel});
}

const keep = [];
const remove = [];
// item / block 的动态拼接结果已由 bake-vanilla-blocks.mjs 回填进 packs/vanilla/items/*.json 与 blocks/*.json，
// 这两个目录内部按 JSON 引用集逐文件判断；其它模板目录整体保留。
const JSON_BACKED_DIRS = new Set(['textures/item', 'textures/block']);
for (const f of inScope) {
  const dir = 'textures/' + path.posix.dirname(f.rel);
  let keepIt = referencedFiles.has(f.rel) || (templateDirs.has(dir) && !JSON_BACKED_DIRS.has(dir));
  if (!keepIt) {
    // 兜底：裸文件名出现在任一文本源
    const base = path.posix.basename(f.rel);
    if (referencedFiles.has(base)) keepIt = true;
  }
  (keepIt ? keep : remove).push(f);
}

// ---- 3. import 参数改写（保留下来的） ----
const importTargets = [
  {key: 'detect_3d/compress_to', value: '0'},
  {key: 'mipmaps/generate', value: 'false'},
  {key: 'compress/mode', value: '0'},
];
const importRewrites = [];
for (const f of keep) {
  const imp = f.abs + '.import';
  if (!fs.existsSync(imp)) continue;
  const src = fs.readFileSync(imp, 'utf8');
  let out = src;
  for (const t of importTargets) {
    const re = new RegExp(`^${t.key.replace(/\//g, '\\/')}=.*$`, 'm');
    if (re.test(out)) out = out.replace(re, `${t.key}=${t.value}`);
  }
  if (out !== src) importRewrites.push({file: imp, content: out});
}

// ---- 4. 落盘 / 报告 ----
const deleteTargets = [];
for (const f of remove) {
  for (const ext of ['', '.import', '.mcmeta', '.uid']) {
    const p = f.abs + ext;
    if (ext === '' || fs.existsSync(p)) deleteTargets.push(p);
  }
}
const countByExt = {};
for (const p of deleteTargets) {
  const e = p.endsWith('.png.import') ? '.png.import' : path.extname(p) || '(none)';
  countByExt[e] = (countByExt[e] || 0) + 1;
}

if (APPLY) {
  for (const p of deleteTargets) fs.rmSync(p);
  for (const r of importRewrites) fs.writeFileSync(r.file, r.content);
}

console.log(`[prune] 模式: ${APPLY ? '--apply' : '--dry-run（默认）'}`);
console.log(`[prune] 文本源: ${sourceFiles.length} 个；引用集: ${referencedFiles.size} 条；模板目录: ${templateDirs.size} 个`);
console.log('[prune] 模板目录清单（检出 %s/${ 占位的目录）:');
for (const [d, srcs] of [...templateDirs].sort()) {
  console.log(`  ${d}${JSON_BACKED_DIRS.has(d) ? '（按 JSON 引用集逐文件判断）' : '（整目录保留）'}  <- ${[...srcs].slice(0, 3).join(', ')}${srcs.size > 3 ? ` (+${srcs.size - 3})` : ''}`);
}
console.log(`[prune] 范围内 png: ${inScope.length}；保留 ${keep.length}；删除 png ${remove.length}`);
const byDir = {};
for (const f of keep) { const d = path.posix.dirname(f.rel); byDir[d] = (byDir[d] || 0) + 1; }
console.log(`[prune] 保留分布: ${Object.entries(byDir).sort().map(([k, v]) => `${k}=${v}`).join(', ')}`);
console.log(`[prune] 删除文件总数: ${deleteTargets.length}（${Object.entries(countByExt).map(([k, v]) => `${k}=${v}`).join(', ')}）`);
console.log(`[prune] import 参数改写: ${importRewrites.length} 个`);
if (!APPLY) {
  const list = deleteTargets.map((p) => path.relative(GODOT, p).replace(/\\/g, '/'));
  console.log(`[prune] 删除清单（前 50 条，共 ${list.length}）:`);
  list.slice(0, 50).forEach((p) => console.log('  ' + p));
} else {
  console.log('[prune] 已落盘。');
}
