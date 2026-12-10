'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {walk} = require('../../test/mc-engine/helpers/scan-gd.js');
const {scanComments} = require('../../test/mc-engine/helpers/no-comments.js');
const {stripJs} = require('../../test/mc-engine/helpers/strip-js.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const DIR = path.join(GODOT, 'tools');
const apply = process.argv.includes('--apply');
const rel = (f) => path.relative(ROOT, f).replace(/\\/g, '/');
const eolOf = (s) => (s.includes('\r\n') ? '\r\n' : '\n');

const planned = [];
for (const f of walk(DIR, ['.js', '.mjs'])) {
  const src = fs.readFileSync(f, 'utf8');
  if (scanComments(src, path.extname(f)).length === 0) continue;
  const {text, tokens} = stripJs(src);
  const next = text.replace(/\n+$/, '\n');
  planned.push({f, src, next, tokensA: stripJs(src).tokens, tokensB: tokens});
}
console.log(`${apply ? 'APPLY' : 'DRY-RUN'}: files=${planned.length}`);
if (!apply) process.exit(0);

let refused = 0;
for (const p of planned) {
  const ext = path.extname(p.f);
  const la = p.src.split(/\r?\n/).length;
  const lb = p.next.split(/\r?\n/).length;
  if (p.next.trim().length === 0 || la !== lb) { console.error(`REFUSED (size/lines) ${rel(p.f)}: ${la}→${lb}`); refused++; continue; }
  if (p.tokensA.length !== p.tokensB.length) { console.error(`REFUSED (token count) ${rel(p.f)}`); refused++; continue; }
  for (let i = 0; i < p.tokensA.length; i++) {
    if (p.tokensA[i] !== p.tokensB[i]) { console.error(`REFUSED (token) ${rel(p.f)} #${i + 1}`); refused++; break; }
  }
  const tmp = p.f + '.__r304check' + ext;
  fs.writeFileSync(tmp, p.next, 'utf8');
  try {
    execFileSync(process.execPath, ['--check', tmp], {stdio: 'pipe'});
  } catch (e) {
    console.error(`REFUSED (syntax) ${rel(p.f)}: ${String(e.stderr || e.message).split('\n').slice(0, 3).join(' | ')}`); refused++;
  } finally {
    fs.rmSync(tmp, {force: true});
  }
}
if (refused > 0) { console.error(`整批拒绝：${refused} 个文件未通过安全校验`); process.exit(2); }
for (const p of planned) fs.writeFileSync(p.f, p.next, 'utf8');
console.log(`APPLIED: ${planned.length} files written; lines preserved + token sequence identical + syntax OK on all`);
