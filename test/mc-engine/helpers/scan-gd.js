'use strict';
/* scan-gd.js — T1/T2/T3 静态门禁共用装具（零依赖）
   walk: 按扩展名递归收集文件；processGd: 每行产出 code（剥字符串+注释）/ text（剥注释留字符串）/
   comment（注释正文）（三引号跨行、引号内 # 不当注释、注释内引号不当字符串）；readJson/readJsonRel: 读 JSON；
   globToRegExp: 支持 ** / * / {a,b} 的极简 glob。 */
const fs = require('node:fs');
const path = require('node:path');

const SKIP_DIRS = new Set(['.godot', '.cache', 'test-results', 'addons', 'node_modules']);

function walk(root, exts, out = []) {
  for (const e of fs.readdirSync(root, {withFileTypes: true})) {
    const p = path.join(root, e.name);
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue;
      walk(p, exts, out);
    } else if (exts.includes(path.extname(e.name))) {
      out.push(p);
    }
  }
  return out;
}

// 返回 [{no, code, text, comment}]：
//   code    = 该行去掉字符串与注释后的代码（标识符规则扫这个）
//   text    = 该行去掉注释、保留字符串字面量（含引号）的文本（字符串型规则扫这个）
//   comment = 注释正文
function processGd(src) {
  const lines = src.split(/\r?\n/);
  const out = [];
  let inTriple = false;
  for (let ln = 0; ln < lines.length; ln++) {
    const raw = lines[ln];
    let code = '';
    let text = '';
    let comment = '';
    let j = 0;
    while (j < raw.length) {
      if (inTriple) {
        const end = raw.indexOf('"""', j);
        if (end === -1) { text += raw.slice(j); j = raw.length; }
        else { text += raw.slice(j, end + 3); j = end + 3; inTriple = false; }
        continue;
      }
      if (raw.startsWith('"""', j)) {
        const end = raw.indexOf('"""', j + 3);
        if (end === -1) { text += raw.slice(j); inTriple = true; j = raw.length; }
        else { text += raw.slice(j, end + 3); j = end + 3; }
        continue;
      }
      const c = raw[j];
      if (c === '#') { comment += raw.slice(j + 1); break; }
      if (c === '"' || c === "'") {
        const start = j;
        j++;
        while (j < raw.length) {
          if (raw[j] === '\\') { j += 2; continue; }
          if (raw[j] === c) { j++; break; }
          j++;
        }
        text += raw.slice(start, j); // 字面量整段（含引号）保留进 text
        continue;
      }
      code += c;
      text += c;
      j++;
    }
    out.push({no: ln + 1, code, text, comment});
  }
  return out;
}

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function globToRegExp(glob) {
  // 保留 * 与 { }，先转义其余元字符，再展开 brace 与 ** / *
  let s = glob.replace(/[.+^$()[\]\\]/g, '\\$&');
  s = s.replace(/\{([^}]+)\}/g, (_, g) => `(${g.split(',').join('|')})`);
  s = s.replace(/\*\*\//g, '\u0000').replace(/\*\*/g, '(?:.*/)?')
    .replace(/\u0000/g, '(?:.*/)?').replace(/\*/g, '[^/\\\\]*');
  return new RegExp(`^${s}$`);
}

function matchAny(file, globs) {
  const norm = file.replace(/\\/g, '/');
  return globs.some((g) => globToRegExp(g).test(norm));
}

module.exports = {walk, processGd, readJson, globToRegExp, matchAny};
