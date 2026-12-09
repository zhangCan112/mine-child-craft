'use strict';
/* R3-04 存量注释统计（一次性诊断脚本；门禁是同目录 no-comments.test.js）
   用法：node test/mc-engine/no-comments-report.js            全范围汇总
         node test/mc-engine/no-comments-report.js --list=DIR  列某范围前 40 处
   范围（PO 口径：我们自写代码；addons/ 不覆盖）：
     gd       godot/{mc_engine,packs,app,tests,tools} 下全部 .gd 与 .gdshader
     tools-js godot/tools 下 .js / .mjs
     tests-js test/ 下 .js / .mjs
     web      根目录 js/ 与 server.js（旧网页版引擎） */
const fs = require('node:fs');
const path = require('node:path');
const {walk} = require('../../test/mc-engine/helpers/scan-gd.js');
const {scanComments} = require('../../test/mc-engine/helpers/no-comments.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const EXTS = ['.gd', '.gdshader', '.js', '.mjs'];

const scopes = {
  'godot/mc_engine': [path.join(GODOT, 'mc_engine')],
  'godot/packs': [path.join(GODOT, 'packs')],
  'godot/app': [path.join(GODOT, 'app')],
  'godot/tests': [path.join(GODOT, 'tests')],
  'godot/tools (gd)': [path.join(GODOT, 'tools')],
  'test/ (js)': [path.join(ROOT, 'test')],
  'web (root js)': [path.join(ROOT, 'js'), path.join(ROOT, 'server.js')],
};

function scanScope(dirs) {
  const files = [];
  for (const d of dirs) {
    if (!fs.existsSync(d)) continue;
    if (fs.statSync(d).isFile()) { files.push(d); continue; }
    for (const f of walk(d, EXTS)) files.push(f);
  }
  let withComments = 0;
  let lines = 0;
  const hits = [];
  for (const f of files) {
    const ext = path.extname(f);
    const c = scanComments(fs.readFileSync(f, 'utf8'), ext);
    if (c.length > 0) {
      withComments++;
      lines += c.length;
      for (const h of c) hits.push({file: path.relative(ROOT, f).replace(/\\/g, '/'), no: h.no, text: h.text});
    }
  }
  return {files: files.length, withComments, lines, hits};
}

const listArg = process.argv.find((a) => a.startsWith('--list='));
if (listArg) {
  const key = listArg.slice('--list='.length);
  const r = scanScope(scopes[key]);
  console.log(`${key}: files=${r.files} withComments=${r.withComments} lines=${r.lines}`);
  for (const h of r.hits.slice(0, Number(process.env.LIMIT || 40))) console.log(`${h.file}:${h.no}  ${h.text.slice(0, 90)}`);
} else {
  let tf = 0; let tc = 0; let tl = 0;
  for (const [k, dirs] of Object.entries(scopes)) {
    const r = scanScope(dirs);
    tf += r.files; tc += r.withComments; tl += r.lines;
    console.log(`${k.padEnd(20)} files=${String(r.files).padStart(4)} withComments=${String(r.withComments).padStart(4)} commentLines=${String(r.lines).padStart(5)}`);
  }
  console.log(`${'TOTAL'.padEnd(20)} files=${String(tf).padStart(4)} withComments=${String(tc).padStart(4)} commentLines=${String(tl).padStart(5)}`);
}
