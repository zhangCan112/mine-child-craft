'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {walk} = require('../../test/mc-engine/helpers/scan-gd.js');
const {stripJs} = require('../../test/mc-engine/helpers/strip-js.js');

const ROOT = path.join(__dirname, '..', '..');
const DIRS = [path.join(ROOT, 'godot', 'tools'), path.join(ROOT, 'test', 'mc-engine')];
const apply = process.argv.includes('--apply');
const rel = (f) => path.relative(ROOT, f).replace(/\\/g, '/');

function collapse(text) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const indentOf = (ln) => (ln.trim() === '' ? -1 : ln.search(/\S/));
  const around = (i, dir) => {
    for (let j = i + dir; j >= 0 && j < lines.length; j += dir) if (lines[j].trim() !== '') return {indent: indentOf(lines[j])};
    return null;
  };
  const out = [];
  let pendingBlank = false;
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (ln.trim() === '') {
      const prev = around(i, -1);
      const next = around(i, +1);
      if (!prev || !next) continue;
      if (prev.indent > 0 && next.indent > 0) continue;
      pendingBlank = true;
      continue;
    }
    if (pendingBlank && out.length > 0) out.push('');
    pendingBlank = false;
    out.push(ln);
  }
  return out.join(eol) + eol;
}

const planned = [];
for (const d of DIRS) for (const f of walk(d, ['.js', '.mjs'])) {
  const src = fs.readFileSync(f, 'utf8');
  const next = collapse(src);
  if (next !== src) planned.push({f, src, next});
}
console.log(`${apply ? 'APPLY' : 'DRY-RUN'}: files_to_tidy=${planned.length}`);
if (!apply) process.exit(0);
let refused = 0;
for (const p of planned) {
  if (stripJs(p.src).tokens.length !== stripJs(p.next).tokens.length) { console.error(`REFUSED (tokens) ${rel(p.f)}`); refused++; continue; }
  if (!stripJs(p.src).tokens.every((t, i) => t === stripJs(p.next).tokens[i])) { console.error(`REFUSED (token) ${rel(p.f)}`); refused++; continue; }
  const tmp = p.f + '.__tidy.js';
  fs.writeFileSync(tmp, p.next, 'utf8');
  try { execFileSync(process.execPath, ['--check', tmp], {stdio: 'pipe'}); } catch (e) { console.error(`REFUSED (syntax) ${rel(p.f)}`); refused++; } finally { fs.rmSync(tmp, {force: true}); }
}
if (refused > 0) { console.error(`整批拒绝：${refused}`); process.exit(2); }
for (const p of planned) fs.writeFileSync(p.f, p.next, 'utf8');
console.log(`APPLIED: ${planned.length} files tidied; tokens identical + syntax OK`);
