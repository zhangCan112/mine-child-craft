'use strict';
/* R3-04 一次性迁移脚本（T3）：剥掉 godot/mc_engine 全部 .gd 行尾的 `# t3:allow …` 注释。
   幂等；只动行内标记（理由已在 t3_numbers.json file_allow 登记，无信息丢失）。
   用法：node test/mc-engine/_r304_strip_t3.js [--apply]；缺省干跑。 */
const fs = require('node:fs');
const path = require('node:path');
const {walk} = require('../../test/mc-engine/helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const apply = process.argv.includes('--apply');
const RE = /\s*#\s*t3:allow\s*.*$/;

let files = 0;
let lines = 0;
const planned = [];
for (const f of walk(path.join(GODOT, 'mc_engine'), ['.gd'])) {
  const src = fs.readFileSync(f, 'utf8');
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const out = [];
  let changed = false;
  for (const line of src.split(/\r?\n/)) {
    const stripped = line.replace(RE, '');
    if (stripped !== line) { changed = true; lines++; }
    out.push(stripped);
  }
  if (changed) {
    files++;
    planned.push({f, src, next: out.join(eol)});
  }
}
if (!apply) {
  console.log(`DRY-RUN: files=${files} markerLines=${lines}`);
} else {
  // 防空事故（交接文档 §6：脚本批量替换曾 7 次清空文件）：
  // ① 结果非空且行数不变；② 剥掉注释后的 code 逐行完全相同（processGd 口径）——任一不满足即整批拒绝
  const {processGd} = require('../../test/mc-engine/helpers/scan-gd.js');
  for (const p of planned) {
    const a = processGd(p.src);
    const b = processGd(p.next);
    if (p.next.trim().length === 0 || a.length !== b.length) {
      console.error(`REFUSED (size/lines): ${p.f}`); process.exit(2);
    }
    for (let i = 0; i < a.length; i++) {
      if (a[i].code.trimEnd() !== b[i].code.trimEnd()) {
        console.error(`REFUSED (code changed) ${p.f}:${i + 1}\n  was: ${a[i].code}\n  now: ${b[i].code}`);
        process.exit(2);
      }
    }
  }
  for (const p of planned) fs.writeFileSync(p.f, p.next, 'utf8');
  console.log(`APPLIED: files=${files} markerLines=${lines} (code verified identical on all ${planned.length} files)`);
}
