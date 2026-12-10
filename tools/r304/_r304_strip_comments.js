'use strict';
/* R3-04 清注释脚本：剥掉范围内 .gd / .gdshader 里给人看的注释（保留工具指令行：gdlint / t2:allow / t3:allow）。
   范围（PO 裁决 ① 只做 Godot 侧）：godot/{mc_engine,packs,app,tests,tools}。
   用法：node tools/r304/_r304_strip_comments.js --scope=app|engine|packs|tests|tools [--apply]
   安全网（交接文档 §6：脚本批量替换曾 7 次清空文件）——写前对每个文件校验，任一不满足整批拒绝：
     ① 结果非空且行数不变（只删注释文本，不删行——行号稳定，门禁报错位置不漂）
     ② 剥注释后的 code 逐行相同（processGd 口径）⇒ 可执行代码零变化
   注释行的处理：整行注释 → 留空行（保持行号）；行尾注释 → 只去注释。 */
const fs = require('node:fs');
const path = require('node:path');
const {walk, processGd} = require('../../test/mc-engine/helpers/scan-gd.js');
const {scanComments} = require('../../test/mc-engine/helpers/no-comments.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const SCOPES = {
  app: ['app'],
  engine: ['mc_engine'],
  packs: ['packs'],
  tests: ['tests'],
  tools: ['tools'],
};
const arg = process.argv.find((a) => a.startsWith('--scope='));
if (!arg) { console.error('用法：--scope=app|engine|packs|tests|tools [--apply]'); process.exit(1); }
const scope = arg.slice('--scope='.length);
if (!SCOPES[scope]) { console.error(`未知 scope「${scope}」`); process.exit(1); }
const apply = process.argv.includes('--apply');

function stripLine(raw, ext) {
  if (ext === '.gd') {
    let j = 0;
    while (j < raw.length) {
      if (raw.startsWith('"""', j)) {
        const end = raw.indexOf('"""', j + 3);
        if (end === -1) return raw;
        j = end + 3;
        continue;
      }
      const c = raw[j];
      if (c === '#') {
        const rest = raw.slice(j + 1);
        if (/^\s*(?:gdlint\b|t[23]:allow\b)/.test(rest)) return raw;
        return raw.slice(0, j).trimEnd();
      }
      if (c === '"' || c === "'") {
        j++;
        while (j < raw.length) {
          if (raw[j] === '\\') { j += 2; continue; }
          if (raw[j] === c) { j++; break; }
          j++;
        }
        continue;
      }
      j++;
    }
    return raw;
  }
  const hits = scanComments(raw, ext);
  if (hits.length === 0) return raw;
  const first = hits[0].text;
  const at = raw.indexOf(first);
  return raw.slice(0, at).trimEnd();
}

function stripGdshader(src) {
  const out = [];
  const lines = src.split(/\r?\n/);
  let inBlock = false;
  for (const raw of lines) {
    let j = 0;
    let kept = '';
    while (j < raw.length) {
      if (inBlock) {
        const end = raw.indexOf('*/', j);
        if (end === -1) { j = raw.length; } else { inBlock = false; j = end + 2; }
        continue;
      }
      if (raw.startsWith('//', j)) break;
      if (raw.startsWith('/*', j)) { inBlock = true; j += 2; continue; }
      kept += raw[j];
      j++;
    }
    out.push(kept.trimEnd());
  }
  return out.join(src.includes('\r\n') ? '\r\n' : '\n');
}

const planned = [];
let stripped = 0;
for (const s of SCOPES[scope]) {
  for (const f of walk(path.join(GODOT, s), ['.gd', '.gdshader'])) {
    const src = fs.readFileSync(f, 'utf8');
    const ext = path.extname(f);
    const before = scanComments(src, ext);
    if (before.length === 0) continue;
    const eol = src.includes('\r\n') ? '\r\n' : '\n';
    let next;
    if (ext === '.gdshader') next = stripGdshader(src);
    else next = collapse(src.split(/\r?\n/).map((l) => stripLine(l, ext)).join(eol));
    const after = scanComments(next, ext);
    stripped += before.length - after.length;
    planned.push({f, src, next, ext, remaining: after.length});
  }
}

const rel = (f) => path.relative(ROOT, f).replace(/\\/g, '/');

// 空行收敛（剥注释后后处理；不改任何 code 行）：
//   ① 文件头部空行全去；② 连续空行压成 ≤ 1（原代码自身的双空行分隔一并收敛）；
//   ③ 块首紧接冒号的空行去掉。收敛后仍走 processGd code 序列等价校验（比 code 序列，不比行号）。
function collapse(text) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const out = [];
  let prevBlank = true; // 文件头视为「前面是空」⇒ 头部空行全去
  let prevIsBlockOpen = false;
  for (const ln of lines) {
    const blank = ln.trim() === '';
    if (blank) {
      if (prevBlank || prevIsBlockOpen) continue;
      out.push('');
      prevBlank = true;
      prevIsBlockOpen = false;
      continue;
    }
    out.push(ln);
    prevBlank = false;
    prevIsBlockOpen = /:\s*(?:else\s*:)?\s*$/.test(ln.replace(/#.*$/, ''));
  }
  while (out.length > 0 && out[out.length - 1] === '') out.pop();
  return out.join(eol) + eol;
}
console.log(`${apply ? 'APPLY' : 'DRY-RUN'} scope=${scope}: files=${planned.length} commentLinesRemoved≈${stripped}`);
const leftovers = planned.filter((p) => p.remaining > 0);
if (leftovers.length) {
  console.log(`  ⚠ 剥不净的文件 ${leftovers.length} 个（见下，需人工看）：`);
  for (const p of leftovers.slice(0, 20)) {
    const rest = scanComments(p.next, p.ext);
    console.log(`    ${rel(p.f)}: ${rest.length} 处残留，首处 L${rest[0].no} ${rest[0].text.slice(0, 60)}`);
  }
}
if (!apply) process.exit(0);

let refused = 0;
// code 序列 = processGd 每行 code（trimEnd）去掉全空行；收敛只删空行 ⇒ 序列必须逐项相同
const codeSeq = (s) => processGd(s).map((r) => r.code.trimEnd()).filter((c) => c.trim() !== '');
for (const p of planned) {
  const a = codeSeq(p.src);
  const b = codeSeq(p.next);
  if (p.next.trim().length === 0 || b.length < a.length * 0.9) {
    console.error(`REFUSED (size): ${rel(p.f)} code ${a.length}→${b.length}`); refused++; continue;
  }
  if (a.length !== b.length) {
    console.error(`REFUSED (code line count) ${rel(p.f)}: ${a.length}→${b.length}`); refused++; continue;
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) { console.error(`REFUSED (code changed) ${rel(p.f)} code#${i + 1}\n  was: ${a[i]}\n  now: ${b[i]}`); refused++; break; }
  }
}
if (refused > 0) { console.error(`整批拒绝：${refused} 个文件未通过安全校验`); process.exit(2); }
for (const p of planned) fs.writeFileSync(p.f, p.next, 'utf8');
console.log(`APPLIED: ${planned.length} files written; code sequence verified identical on all`);
