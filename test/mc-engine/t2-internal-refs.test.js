'use strict';
/* T2 — 内部引用禁令（票 W0-02 / API §6 T2）
   扫 t2-patterns.json 的 full_scan（packs/**、tests/gate/**、tests/integration/**，gd/tres/tscn）
   与 whitebox_scan（tests/unit 只禁 public_class + wall_clock）；gd 先剥注释与字符串；
   报错格式 `文件:行 命中规则 片段`；行尾 `# t2:allow <理由>` 豁免但理由须登记 tools/t2-allow.json；
   ns_prefix_fields：.tres 的 id 等字段必含 `命名空间:`；packs 下 manifest.json 的 id 为纯命名空间。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {walk, processGd, matchAny, readJson} = require('./helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const PATTERNS = readJson(path.join(GODOT, 'tools', 't2-patterns.json'));
const ALLOW = readJson(path.join(GODOT, 'tools', 't2-allow.json'));
const ALLOW_MARKER = /^\s*t2:allow\s+(.+?)\s*$/;

function scanFile(file, ruleNames, problems, gdStrip) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const raw = fs.readFileSync(file, 'utf8');
  const rows = gdStrip ? processGd(raw) : raw.split(/\r?\n/).map((l, i) => ({no: i + 1, code: l, comment: ''}));
  const isGd = file.endsWith('.gd');
  for (const r of rows) {
    const allow = r.comment.match(ALLOW_MARKER);
    if (allow && !(ALLOW[rel] && ALLOW[rel][allow[1]] === true)) {
      problems.push(`${rel}:${r.no} t2:allow 理由未登记 「${allow[1]}」`);
    }
    for (const rule of ruleNames) {
      let re = PATTERNS.full[rule];
      if (rule === 'node3d_tripwire') {
        if (PATTERNS.tripwire_gd_only && !isGd) continue;
        if (PATTERNS.tripwire_skip_path_contains && rel.includes(PATTERNS.tripwire_skip_path_contains)) continue;
      }
      const rx = new RegExp(re, 'g');
      let m;
      while ((m = rx.exec(r.code)) !== null) {
        if (allow) break;
        problems.push(`${rel}:${r.no} 命中规则 ${rule} 片段「${m[0]}」`);
      }
    }
  }
}

function scanNsPrefix(file, problems) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const raw = fs.readFileSync(file, 'utf8');
  const re = /^(id|result_id|input|place_block)\s*=\s*&"([^"]*)"/gm;
  let m;
  while ((m = re.exec(raw)) !== null) {
    if (!m[2].includes(':')) {
      problems.push(`${rel}:${
        raw.slice(0, m.index).split(/\r?\n/).length} 命中规则 ns_prefix 字段 ${m[1]}=&"${m[2]}" 缺命名空间前缀`);
    }
  }
}

function scanManifest(file, problems) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const id = JSON.parse(fs.readFileSync(file, 'utf8')).id;
  if (typeof id !== 'string' || !id || id.includes(':')) {
    problems.push(`${rel} manifest.id 应为纯命名空间（不含 :），实际「${id}」`);
  }
}

test('T2 内部引用禁令：full_scan 零命中', () => {
  const problems = [];
  const all = walk(GODOT, ['.gd', '.tres', '.tscn']);
  for (const f of all) {
    const rel = path.relative(ROOT, f).replace(/\\/g, '/');
    if (matchAny(rel, PATTERNS.full_scan)) {
      scanFile(f, Object.keys(PATTERNS.full), problems, f.endsWith('.gd'));
      if (f.endsWith('.tres')) scanNsPrefix(f, problems);
    }
    if (matchAny(rel, PATTERNS.whitebox_scan)) {
      scanFile(f, PATTERNS.whitebox, problems, true);
    }
  }
  for (const f of all) {
    if (f.endsWith('manifest.json') && path.relative(ROOT, f).replace(/\\/g, '/').startsWith('godot/packs/')) {
      scanManifest(f, problems);
    }
  }
  assert.deepStrictEqual(problems, [], `T2 命中 ${problems.length} 处:\n${problems.join('\n')}`);
});
