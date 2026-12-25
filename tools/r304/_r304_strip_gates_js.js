'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {walk} = require('../../test/mc-engine/helpers/scan-gd.js');
const {scanComments} = require('../../test/mc-engine/helpers/no-comments.js');
const {stripJs} = require('../../test/mc-engine/helpers/strip-js.js');

const ROOT = path.join(__dirname, '..', '..');
const DIR = path.join(ROOT, 'test', 'mc-engine');
const apply = process.argv.includes('--apply');
const rel = (f) => path.relative(ROOT, f).replace(/\\/g, '/');

const planned = [];
for (const f of walk(DIR, ['.js'])) {
  const src = fs.readFileSync(f, 'utf8');
  if (scanComments(src, '.js').length === 0) continue;
  const r = stripJs(src);
  planned.push({f, src, next: r.text.replace(/\n+$/, '\n'), tokens: r.tokens});
}
console.log(`${apply ? 'APPLY' : 'DRY-RUN'}: files=${planned.length}`);
if (!apply) process.exit(0);

let refused = 0;
for (const p of planned) {
  const la = p.src.split(/\r?\n/).length;
  const lb = p.next.split(/\r?\n/).length;
  if (p.next.trim().length === 0 || la !== lb) { console.error(`REFUSED (size/lines) ${rel(p.f)}: ${la}→${lb}`); refused++; continue; }
  const tb = stripJs(p.next).tokens;
  if (p.tokens.length !== tb.length) { console.error(`REFUSED (token count) ${rel(p.f)}`); refused++; continue; }
  for (let i = 0; i < p.tokens.length; i++) {
    if (p.tokens[i] !== tb[i]) { console.error(`REFUSED (token) ${rel(p.f)} #${i + 1}: 「${p.tokens[i]}」→「${tb[i]}」`); refused++; break; }
  }
  const tmp = p.f + '.__r304check.js';
  fs.writeFileSync(tmp, p.next, 'utf8');
  try { execFileSync(process.execPath, ['--check', tmp], {stdio: 'pipe'}); } catch (e) {
    console.error(`REFUSED (syntax) ${rel(p.f)}`); refused++;
  } finally { fs.rmSync(tmp, {force: true}); }
}
if (refused > 0) { console.error(`整批拒绝：${refused} 个文件未通过安全校验`); process.exit(2); }
for (const p of planned) fs.writeFileSync(p.f, p.next, 'utf8');
console.log(`APPLIED: ${planned.length} files written; lines preserved + token sequence identical + syntax OK on all`);
