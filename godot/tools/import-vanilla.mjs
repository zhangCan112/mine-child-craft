'use strict';
/* ==== vanilla jar 解包导入器 — tool ====
   职责: 把本机 client-1.21.4.jar 中 W0 需要的目录原样解到 godot/packs/vanilla/raw/
        并写出可复算的 raw-manifest.json；--verify 不解压复算清单比对。
   interface: node godot/tools/import-vanilla.mjs [--check] [--verify] [--jar <path>]
              --check 只校验 jar 与 zh_cn；--verify 只复算清单比对；默认 = 完整导入
   依赖: node:fs / node:path / node:crypto / node:child_process（tar.exe、curl.exe、pwsh 回退）
   可测性: node --test test/mc-engine/vanilla-raw.test.js（产物就位时校验清单与金丝雀）
   备注: 不解析任何 JSON 含义、不改文件名；raw/ 不进仓库（.gitignore + .gdignore）；
          整包拷入后运行 npm run prune:textures:apply（清掉 res:// 里无引用的贴图，只留运行时用到的产物） */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';

const ROOT = path.join(import.meta.dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const CACHE_JAR = path.join(GODOT, '.cache', 'jar');
const RAW = path.join(GODOT, 'packs', 'vanilla', 'raw');
const MANIFEST = path.join(GODOT, 'packs', 'vanilla', 'raw-manifest.json');

const JAR_SHA1 = 'a7e5a6024bfd3cd614625aa05629adf760020304';
const JAR_BYTES = 28335587;
const ZH_SHA1 = 'a89aca01fd0955d28441b062821040acb7233902';
const ZH_URL = `https://resources.download.minecraft.net/${ZH_SHA1.slice(0, 2)}/${ZH_SHA1}`;
const JAR_DEFAULT = 'E:\\mc-assets\\1.21.4\\client-1.21.4.jar';

// 左 = jar 内条目（相对 jar 根）；中 = jar 内完整路径；右 = raw/ 下路径
const MAP = [
  {jar: 'assets/minecraft/blockstates', rel: 'blockstates', want: 1097},
  {jar: 'assets/minecraft/models', rel: 'models', want: 3289},
  {jar: 'assets/minecraft/items', rel: 'items', want: 1385},
  {jar: 'assets/minecraft/textures/block', rel: 'textures/block', want: 1088},
  {jar: 'assets/minecraft/textures/item', rel: 'textures/item', want: 644},
  {jar: 'data/minecraft/recipe', rel: 'recipe', want: 1370},
  {jar: 'data/minecraft/loot_table', rel: 'loot_table', want: 1237},
  {jar: 'data/minecraft/tags', rel: 'tags', want: 562},
  {jar: 'assets/minecraft/textures/gui', rel: 'textures/gui', want: 545}, // W3-04 实测
  {jar: 'assets/minecraft/font', rel: 'font', want: 7}, // W3-04 实测
];
// W3-04：raw 之外再拷到 packs（去 assets/minecraft/textures|font/ 前缀）
const PACK_COPIES = [
  {cache: 'assets/minecraft/textures/item', raw: 'textures/item', pack: path.join(GODOT, 'packs', 'vanilla', 'textures', 'item')}, // W3-04 icon
  {cache: 'assets/minecraft/textures/block', raw: 'textures/block', pack: path.join(GODOT, 'packs', 'vanilla', 'textures', 'block')}, // W3-04 icon（方块物品）
  {cache: 'assets/minecraft/textures/gui', raw: 'textures/gui', pack: path.join(GODOT, 'packs', 'vanilla', 'textures', 'gui')},
  {cache: 'assets/minecraft/font', raw: 'font', pack: path.join(GODOT, 'packs', 'vanilla', 'font')},
];
const LANG_FILES = ['raw/lang/en_us.json', 'raw/lang/zh_cn.json'];

function die(code, msg) { console.error(`[import-vanilla] 失败: ${msg}`); process.exit(code); }
function sha1File(p) {
  // 流式读取，避免大文件一次性进内存
  const h = crypto.createHash('sha1');
  const fd = fs.openSync(p, 'r');
  try {
    const buf = Buffer.allocUnsafe(1 << 20);
    let n;
    while ((n = fs.readSync(fd, buf)) > 0) h.update(buf.subarray(0, n));
  } finally { fs.closeSync(fd); }
  return h.digest('hex');
}
// 目录聚合 sha1：按相对路径(正斜杠)排序拼 "<相对路径>\n<文件 sha1>\n" 再 sha1
function aggregateDir(dir, base = dir) {
  const h = crypto.createHash('sha1');
  let count = 0, bytes = 0;
  const lines = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, {withFileTypes: true})) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      const st = fs.statSync(p);
      count++; bytes += st.size;
      lines.push({rel: path.relative(base, p).replaceAll('\\', '/'), sha1: sha1File(p), bytes: st.size});
    }
  };
  if (fs.existsSync(dir)) walk(dir);
  lines.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
  for (const l of lines) h.update(`${l.rel}\n${l.sha1}\n`);
  return {count, bytes, sha1: h.digest('hex'), lines};
}
function findJar(argv) {
  const i = argv.indexOf('--jar');
  if (i >= 0 && argv[i + 1]) return argv[i + 1];
  if (process.env.MC_JAR) return process.env.MC_JAR;
  return JAR_DEFAULT;
}
function checkJar(jarPath) {
  if (!fs.existsSync(jarPath)) {
    console.error(`找不到 client jar：${jarPath}`);
    console.error('请用 --jar <path> 或设置环境变量 MC_JAR 指向 client-1.21.4.jar');
    process.exit(2);
  }
  const st = fs.statSync(jarPath);
  if (st.size !== JAR_BYTES) die(3, `jar 字节数 ${st.size} != 期望 ${JAR_BYTES}`);
  const t0 = Date.now();
  const sha = sha1File(jarPath);
  if (sha !== JAR_SHA1) die(3, `jar sha1 ${sha} != 期望 ${JAR_SHA1}`);
  console.log(`jar 校验 ok: sha1=${sha} bytes=${st.size} (${Date.now() - t0} ms)`);
  return st.size;
}
// 解压到 .cache/jar：tar.exe 按条目解；失败回退 pwsh ZipFile 全量解压
function extractJar(jarPath) {
  const marker = path.join(CACHE_JAR, 'version.json');
  // W3-04：缓存早于 gui/font 条目时不跳过（缺任一新目录 → 解压补齐）
  const needNew = PACK_COPIES.some((c) => !fs.existsSync(path.join(CACHE_JAR, ...c.cache.split('/'))));
  if (fs.existsSync(marker) && !needNew) { console.log('.cache/jar 已存在，跳过解压'); return; }
  fs.mkdirSync(CACHE_JAR, {recursive: true});
  const entries = MAP.map((m) => m.jar).concat('assets/minecraft/lang/en_us.json');
  let used = 'tar';
  let r = spawnSync('tar.exe', ['-xf', jarPath, '-C', CACHE_JAR, ...entries], {stdio: 'inherit'});
  if (r.error || r.status !== 0) {
    console.warn(`tar.exe 失败(${r.error?.message ?? `exit ${r.status}`})，回退 pwsh ZipFile 全量解压`);
    used = 'pwsh';
    const ps = `Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::ExtractToDirectory('${jarPath.replaceAll("'", "''")}', '${CACHE_JAR.replaceAll("'", "''")}')`;
    r = spawnSync('pwsh', ['-NoProfile', '-Command', ps], {stdio: 'inherit'});
  }
  if (r.error || r.status !== 0) die(1, `解压失败（${used}）`);
  fs.writeFileSync(marker, JSON.stringify({version: '1.21.4', sha1: JAR_SHA1}) + '\n', 'utf8');
  console.log(`解压完成（${used}）→ ${CACHE_JAR}`);
}
function ensureZh() {
  const dst = path.join(RAW, 'lang', 'zh_cn.json');
  if (fs.existsSync(dst) && sha1File(dst) === ZH_SHA1) { console.log('zh_cn.json 已就位，sha1 ok'); return; }
  const cache = path.join(GODOT, '.cache', 'zh_cn.json');
  const t0 = Date.now();
  const r = spawnSync('curl.exe', ['-k', '-L', '-C', '-', '--fail', '--retry', '3', '-o', cache, ZH_URL], {stdio: 'inherit'});
  if (r.error || r.status !== 0) die(1, `zh_cn 下载失败 curl exit ${r.status ?? r.error?.message}`);
  // S4: 缓存 sha1 不符 = 损坏缓存，删掉重下一次（自愈），两次仍坏才 die
  if (sha1File(cache) !== ZH_SHA1) {
    fs.rmSync(cache, {force: true});
    const r2 = spawnSync('curl.exe', ['-k', '-L', '-C', '-', '--fail', '--retry', '3', '-o', cache, ZH_URL], {stdio: 'inherit'});
    if (r2.error || r2.status !== 0) die(1, `zh_cn 重下载失败 curl exit ${r2.status ?? r2.error?.message}`);
    if (sha1File(cache) !== ZH_SHA1) die(1, `zh_cn sha1 仍不符: ${sha1File(cache)}`);
  }
  fs.mkdirSync(path.dirname(dst), {recursive: true});
  fs.cpSync(cache, dst);
  console.log(`zh_cn.json 下载 + 校验 ok（${Date.now() - t0} ms, ${fs.statSync(dst).size} B）`);
}
// 计算 raw/ 全部数据 → dirs / files 段
function measureRaw() {
  const dirs = {}, files = {};
  let total = 0;
  for (const m of MAP) {
    const p = path.join(RAW, ...m.rel.split('/'));
    if (!fs.existsSync(p)) die(1, `目录缺失: raw/${m.rel}`);
    const agg = aggregateDir(p);
    dirs[`raw/${m.rel}`] = {count: agg.count, bytes: agg.bytes, sha1: agg.sha1};
    total += agg.bytes;
  }
  for (const rel of LANG_FILES) {
    const p = path.join(GODOT, 'packs', 'vanilla', rel);
    if (!fs.existsSync(p)) die(1, `文件缺失: ${rel}`);
    files[rel] = {sha1: sha1File(p), bytes: fs.statSync(p).size};
    total += files[rel].bytes;
  }
  return {dirs, files, total};
}
function verify() {
  if (!fs.existsSync(MANIFEST)) die(1, 'raw-manifest.json 不存在：先跑默认导入');
  const mf = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  const {dirs, files} = measureRaw();
  let ok = true;
  for (const [k, v] of Object.entries(dirs)) {
    const old = mf.dirs[k];
    const cOk = old && old.count === v.count, sOk = old && old.sha1 === v.sha1;
    console.log(`${k}: count ${cOk ? 'ok' : `漂移(${old?.count}→${v.count})`} / sha1 ${sOk ? 'ok' : '漂移'}`);
    if (!cOk || !sOk) ok = false;
  }
  for (const [k, v] of Object.entries(files)) {
    const old = mf.files?.[k];
    const okF = old && old.sha1 === v.sha1 && old.bytes === v.bytes;
    console.log(`${k}: ${okF ? 'sha1 ok' : '漂移'}`);
    if (!okF) ok = false;
  }
  if (!ok) die(1, '清单比对失败：产物已漂移，重跑默认导入修复');
  console.log(JSON.stringify({ok: true, verify: true, dirs: Object.fromEntries(Object.entries(dirs).map(([k, v]) => [k, v.count]))}));
}
function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('--verify')) return verify();
  const jarPath = findJar(argv);
  const jarBytes = checkJar(jarPath);
  if (argv.includes('--check')) {
    // --check 顺带校验 zh_cn（缺失不下载，只报告）
    const z = path.join(RAW, 'lang', 'zh_cn.json');
    const zOk = fs.existsSync(z) && sha1File(z) === ZH_SHA1;
    console.log(`zh_cn.json: ${zOk ? `sha1 ok (${ZH_SHA1})` : '缺失或 sha1 不符（默认导入时会下载）'}`);
    console.log(JSON.stringify({ok: true, check: true, jar: {sha1: JAR_SHA1, bytes: jarBytes}, zh_cn: zOk}));
    return;
  }
  const t0 = Date.now();
  extractJar(jarPath);
  console.log(`解压步骤耗时 ${Date.now() - t0} ms`);
  // 原样拷贝（缓存目录 → raw/），不改名不过滤
  for (const m of MAP) {
    const src = path.join(CACHE_JAR, ...m.jar.split('/'));
    const dst = path.join(RAW, ...m.rel.split('/'));
    fs.cpSync(src, dst, {recursive: true});
  }
  // W3-04：再拷 gui / font 到 packs（去 assets/minecraft/textures|font/ 前缀）
  for (const c of PACK_COPIES) {
    const src = path.join(CACHE_JAR, ...c.cache.split('/'));
    fs.mkdirSync(path.dirname(c.pack), {recursive: true});
    fs.cpSync(src, c.pack, {recursive: true});
  }
  fs.mkdirSync(path.join(RAW, 'lang'), {recursive: true});
  fs.cpSync(path.join(CACHE_JAR, 'assets', 'minecraft', 'lang', 'en_us.json'), path.join(RAW, 'lang', 'en_us.json'));
  ensureZh();
  fs.writeFileSync(path.join(RAW, '.gdignore'), '', 'utf8');
  const {dirs, files, total} = measureRaw();
  const counts = Object.fromEntries(Object.entries(dirs).map(([k, v]) => [k, v.count]));
  for (const [k, c] of Object.entries(counts)) {
    const want = MAP.find((m) => `raw/${m.rel}` === k).want;
    if (c !== want) die(1, `${k} 文件数 ${c} != 期望 ${want}`);
  }
  // 保留清单中本工具不管的既有段（如 W0-04 的 minecraft-data），避免重跑时互相覆盖
  const prev = fs.existsSync(MANIFEST)
    ? (() => { try { return JSON.parse(fs.readFileSync(MANIFEST, 'utf8')); } catch { return {}; } })()
    : {};
  const MINE = new Set(['tool', 'generated_at', 'source', 'dirs', 'files']);
  const extra = Object.fromEntries(Object.entries(prev).filter(([k]) => !MINE.has(k)));
  // S4: 原子写——先 .tmp 再 rename，避免半截清单与 W0-04 写方互踩
  const tmp = `${MANIFEST}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({
    tool: 'tools/import-vanilla.mjs',
    generated_at: new Date().toISOString(),
    source: {
      jar: {file: 'client-1.21.4.jar', version: '1.21.4', sha1: JAR_SHA1, bytes: jarBytes},
      zh_cn: {url: ZH_URL, sha1: ZH_SHA1, bytes: files['raw/lang/zh_cn.json'].bytes},
    },
    dirs, files, ...extra,
  }, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, MANIFEST);
  console.log(`raw-manifest.json 已写出（总耗时 ${Date.now() - t0} ms）`);
  console.log(JSON.stringify({ok: true, dirs: counts, total_bytes: total}));
}
main();
