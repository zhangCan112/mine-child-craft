'use strict';
/* R3-04 一次性迁移脚本（T2）：把 8 个测试文件里 34 行行尾 `# t2:allow <理由>` 剥掉，
   同时把「文件 → {行 code 文本: 理由}」写进 godot/tools/t2-allow.json 的 lines 段（无信息丢失）。
   行级登记按 code 文本（trim）匹配，不按行号——改别的行不错位。
   用法：node test/mc-engine/_r304_strip_t2.js [--apply]；缺省干跑。 */
const fs = require('node:fs');
const path = require('node:path');
const {walk} = require('../../test/mc-engine/helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const ALLOW_PATH = path.join(GODOT, 'tools', 't2-allow.json');
const apply = process.argv.includes('--apply');
const RE = /\s*#\s*t2:allow\s+(.+?)\s*$/;
const HAS = /#\s*t2:allow\b/;

const allow = JSON.parse(fs.readFileSync(ALLOW_PATH, 'utf8'));
const planned = [];
const newLinesByFile = {};
for (const f of walk(GODOT, ['.gd'])) {
  if (/[\\/](addons|\.cache|\.godot|test-results|node_modules)[\\/]/.test(f)) continue;
  const src = fs.readFileSync(f, 'utf8');
  if (!HAS.test(src)) continue;
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const rel = path.relative(ROOT, f).replace(/\\/g, '/');
  const out = [];
  let changed = false;
  for (const line of src.split(/\r?\n/)) {
    const m = line.match(RE);
    if (m) {
      changed = true;
      const code = line.slice(0, m.index).trim();
      (newLinesByFile[rel] ||= {})[code] = m[1];
      out.push(line.slice(0, m.index).trimEnd());
    } else {
      out.push(line);
    }
  }
  if (changed) planned.push({f, rel, src, next: out.join(eol)});
}

console.log(`files=${planned.length} markerLines=${Object.values(newLinesByFile).reduce((a, b) => a + Object.keys(b).length, 0)}`);
for (const [rel, lines] of Object.entries(newLinesByFile)) {
  console.log(`  ${rel}: ${Object.keys(lines).length} line(s)`);
}
if (!apply) { console.log('DRY-RUN（加 --apply 执行）'); process.exit(0); }

const {processGd} = require('../../test/mc-engine/helpers/scan-gd.js');
for (const p of planned) {
  const a = processGd(p.src);
  const b = processGd(p.next);
  if (p.next.trim().length === 0 || a.length !== b.length) { console.error(`REFUSED (size/lines): ${p.f}`); process.exit(2); }
  for (let i = 0; i < a.length; i++) {
    if (a[i].code.trimEnd() !== b[i].code.trimEnd()) {
      console.error(`REFUSED (code changed) ${p.f}:${i + 1}\n  was: ${a[i].code}\n  now: ${b[i].code}`);
      process.exit(2);
    }
  }
}
for (const p of planned) fs.writeFileSync(p.f, p.next, 'utf8');
for (const [rel, lines] of Object.entries(newLinesByFile)) {
  allow[rel] = allow[rel] || {};
  allow[rel].lines = Object.assign({}, allow[rel].lines, lines);
}
fs.writeFileSync(ALLOW_PATH, JSON.stringify(allow, null, 2) + '\n', 'utf8');
console.log(`APPLIED: ${planned.length} files; t2-allow.json lines 段已写`);
