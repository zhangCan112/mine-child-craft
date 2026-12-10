#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';

const GODOT = path.resolve(import.meta.dirname, '..');
const TEX_ROOT = path.join(GODOT, 'packs', 'vanilla', 'textures');
const KEEP_TOP = 'atlas';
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

const referencedFiles = new Set();
const templateDirs = new Map();
const RES_RE = /res:\/\/packs\/[a-z]+\/textures\/([A-Za-z0-9_./]+)/g;

for (const file of sourceFiles) {
  const text = fs.readFileSync(file, 'utf8');
  const rel = path.relative(GODOT, file).replace(/\\/g, '/');
  for (const m of text.matchAll(RES_RE)) {
    const tail = text.slice(m.index + m[0].length);
    const lit = tail.split(/["'\n]/)[0];
    if (!PLACEHOLDER.test(lit)) continue;
    const dir = 'textures/' + m[1].replace(/\/$/, '');
    if (!templateDirs.has(dir)) templateDirs.set(dir, new Set());
    templateDirs.get(dir).add(rel + ':' + (text.slice(0, m.index).split('\n').length));
  }
  for (const m of text.matchAll(/packs\/[a-z]+\/textures\/([A-Za-z0-9_./-]+\.png)/g)) {
    referencedFiles.add(m[1]);
  }
}

const allPng = walk(TEX_ROOT, []).filter((p) => p.endsWith('.png'));
const inScope = [];
for (const p of allPng) {
  const rel = path.relative(TEX_ROOT, p).replace(/\\/g, '/');
  if (rel.startsWith(KEEP_TOP + '/')) continue;
  inScope.push({abs: p, rel});
}

const keep = [];
const remove = [];

const JSON_BACKED_DIRS = new Set(['textures/item', 'textures/block']);
for (const f of inScope) {
  const dir = 'textures/' + path.posix.dirname(f.rel);
  let keepIt = referencedFiles.has(f.rel) || (templateDirs.has(dir) && !JSON_BACKED_DIRS.has(dir));
  if (!keepIt) {
    const base = path.posix.basename(f.rel);
    if (referencedFiles.has(base)) keepIt = true;
  }
  (keepIt ? keep : remove).push(f);
}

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
