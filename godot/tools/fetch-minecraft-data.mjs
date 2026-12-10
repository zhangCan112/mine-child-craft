import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = '3.117.0';
const MC = '1.21.4';
const BASE = 'https://unpkg.com/minecraft-data@' + VERSION + '/minecraft-data/data/pc/' + MC + '/';
const FILES = [
  'blocks', 'items', 'recipes', 'foods', 'entities', 'blockCollisionShapes',
  'enchantments', 'effects', 'materials', 'particles', 'tints', 'biomes',
];

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const CACHE_DIR = path.join(ROOT, '.cache', 'mcdata', VERSION);
const RAW_DIR = path.join(ROOT, 'packs', 'vanilla', 'raw', 'minecraft-data');
const MANIFEST = path.join(ROOT, 'packs', 'vanilla', 'raw-manifest.json');

const EXPECTED = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'mcdata-expected.json'), 'utf8'));
if (EXPECTED.version !== VERSION || EXPECTED.mc !== MC) {
  console.error('mcdata-expected.json 版本与脚本不符: ' + EXPECTED.version + ' != ' + VERSION);
  process.exit(1);
}

function sha1Of(buf) {
  return createHash('sha1').update(buf).digest('hex');
}

function cacheIsGood(name) {
  const p = path.join(CACHE_DIR, name + '.json');
  if (!fs.existsSync(p)) return false;
  try {
    JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return false;
  }
  return sha1Of(fs.readFileSync(p)) === EXPECTED.sha1[name];
}

function download(name) {
  const dst = path.join(CACHE_DIR, name + '.json');
  const url = BASE + name + '.json';
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const r = spawnSync('curl.exe', ['-k', '-L', '-C', '-', '--fail', '--retry', '3', '--retry-delay', '2', '-o', dst, url], { stdio: 'inherit' });
  if (r.status !== 0) {
    console.error('下载失败: ' + name + ' (curl exit ' + r.status + ')');
    process.exit(1);
  }
}

function loadManifest() {
  if (fs.existsSync(MANIFEST)) {
    return JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  }
  return {
    tool: 'godot/tools/fetch-minecraft-data.mjs',
    generated_at: new Date().toISOString(),
  };
}

const verifyOnly = process.argv.includes('--verify');

if (verifyOnly) {
  const manifest = loadManifest();
  const section = manifest['minecraft-data'];
  if (!section || !section.files) {
    console.error('清单缺少 minecraft-data 段');
    process.exit(1);
  }
  let bad = 0;
  for (const name of FILES) {
    const p = path.join(RAW_DIR, name + '.json');
    if (!fs.existsSync(p)) {
      console.error('MISSING ' + name);
      bad++;
      continue;
    }
    const buf = fs.readFileSync(p);
    const sha1 = sha1Of(buf);
    const rec = section.files[name];
    if (!rec) {
      console.error('MISSING in manifest: ' + name);
      bad++;
      continue;
    }
    const ok = sha1 === rec.sha1 && buf.length === rec.bytes;
    console.log((ok ? 'ok  ' : 'FAIL') + ' ' + name + ' bytes=' + buf.length + ' sha1=' + sha1.slice(0, 12));
    if (!ok) bad++;
  }
  if (bad > 0) {
    console.error('校验失败: ' + bad + ' 个文件不符');
    process.exit(1);
  }
  console.log(JSON.stringify({ ok: true, files: FILES.length, total_bytes: section.total_bytes }));
  process.exit(0);
}

fs.mkdirSync(RAW_DIR, { recursive: true });
const files = {};
for (const name of FILES) {
  if (!cacheIsGood(name)) download(name);
  const cachePath = path.join(CACHE_DIR, name + '.json');
  const buf = fs.readFileSync(cachePath);
  try {
    JSON.parse(buf.toString('utf8'));
  } catch (e) {
    console.error('JSON 校验失败: ' + name + ' (' + e.message + ')');
    process.exit(1);
  }
  const got = sha1Of(buf);
  if (got !== EXPECTED.sha1[name]) {
    console.error('sha1 不符（期望值钉定）: ' + name + ' got ' + got + ' expect ' + EXPECTED.sha1[name]);
    process.exit(1);
  }
  if (buf.length === 0) {
    console.error('字节数为 0: ' + name);
    process.exit(1);
  }
  fs.copyFileSync(cachePath, path.join(RAW_DIR, name + '.json'));
  files[name] = { sha1: sha1Of(buf), bytes: buf.length };
  console.log('已放置 ' + name + '.json (' + buf.length + ' B, sha1 ' + files[name].sha1.slice(0, 12) + ')');
}

const totalBytes = Object.values(files).reduce((s, f) => s + f.bytes, 0);
const manifest = loadManifest();
manifest['minecraft-data'] = {
  version: VERSION,
  mc: MC,
  base: BASE,
  files,
  total_bytes: totalBytes,
};
manifest.generated_at = new Date().toISOString();
fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ ok: true, files: FILES.length, total_bytes: totalBytes }));
