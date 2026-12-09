'use strict';
/* R3-04 注释禁令检查器（PO 第 4 步；docs/mc-base/tickets/R3-04-no-comments.md）
   scanComments(src, ext) → [{no, text}]：返回**违规**注释（给人看的）；工具指令行不算。
   例外（唯一）：给工具看的指令注释——`# gdlint`（gdtoolkit）/ `# t2:allow …` / `# t3:allow …`
   （T2 / T3 门禁的登记载体，机器解析，见 t2-internal-refs / t3-zero-pack-numbers）。
   纯函数、零依赖：供 test/mc-engine/no-comments.test.js 与清存量脚本共用。 */

const GD_DIRECTIVE = /^\s*(?:gdlint\b|t[23]:allow\b)/;
// JS：行首 // 或 /* 或块内每行 * ；指令例外 eslint-disable / eslint-enable / @ts- / jshint / globals
const JS_DIRECTIVE = /^\s*(?:\/\/\s*(?:eslint-(?:disable|enable|next-line)\b|@ts-|jshint\b|globals\b|fallthrough\b|istanbul ignore)|\/\*\s*(?:eslint-(?:disable|enable)\b|globals\b|istanbul ignore|exported)|\*\s*(?:eslint-|@ts-))/;

function scanGd(src) {
  const out = [];
  const lines = src.split(/\r?\n/);
  let inTriple = false;
  for (let ln = 0; ln < lines.length; ln++) {
    const raw = lines[ln];
    let j = 0;
    while (j < raw.length) {
      if (inTriple) {
        const end = raw.indexOf('"""', j);
        if (end === -1) { j = raw.length; } else { j = end + 3; inTriple = false; }
        continue;
      }
      if (raw.startsWith('"""', j)) {
        const end = raw.indexOf('"""', j + 3);
        if (end === -1) { inTriple = true; j = raw.length; } else { j = end + 3; }
        continue;
      }
      const c = raw[j];
      if (c === '#') {
        const text = raw.slice(j);
        if (!GD_DIRECTIVE.test(text.slice(1))) out.push({no: ln + 1, text});
        break;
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
  }
  return out;
}

function scanShader(src) {
  const out = [];
  const lines = src.split(/\r?\n/);
  let inBlock = false;
  for (let ln = 0; ln < lines.length; ln++) {
    const raw = lines[ln];
    let j = 0;
    let lineHit = false;
    while (j < raw.length) {
      if (inBlock) {
        const end = raw.indexOf('*/', j);
        if (end === -1) { j = raw.length; } else { inBlock = false; j = end + 2; }
        if (!lineHit) { out.push({no: ln + 1, text: raw.trim()}); lineHit = true; }
        continue;
      }
      if (raw.startsWith('//', j)) {
        out.push({no: ln + 1, text: raw.slice(j).trim()});
        break;
      }
      if (raw.startsWith('/*', j)) {
        inBlock = true;
        out.push({no: ln + 1, text: raw.slice(j).trim()});
        j += 2;
        lineHit = true;
        continue;
      }
      j++;
    }
  }
  return out;
}

function scanJs(src) {
  const out = [];
  const lines = src.split(/\r?\n/);
  let inBlock = false;
  let inTemplate = false; // 反引号可跨行：块内行的 // 与 /* 都不是注释
  for (let ln = 0; ln < lines.length; ln++) {
    const raw = lines[ln];
    let j = 0;
    let reported = false;
    while (j < raw.length) {
      if (inTemplate) {
        const end = raw.indexOf('`', j);
        if (end === -1) { j = raw.length; } else { inTemplate = false; j = end + 1; }
        continue;
      }
      if (inBlock) {
        if (!reported) { out.push({no: ln + 1, text: raw.trim()}); reported = true; }
        const end = raw.indexOf('*/', j);
        if (end === -1) { j = raw.length; } else { inBlock = false; j = end + 2; }
        continue;
      }
      const two = raw.slice(j, j + 2);
      if (two === '//') {
        const text = raw.slice(j).trim();
        if (!JS_DIRECTIVE.test(text)) out.push({no: ln + 1, text});
        break;
      }
      if (two === '/*') {
        inBlock = true;
        const text = raw.slice(j).trim();
        if (!JS_DIRECTIVE.test(text)) { out.push({no: ln + 1, text}); reported = true; }
        j += 2;
        continue;
      }
      const c = raw[j];
      if (c === '`') {
        inTemplate = true;
        j++;
        continue;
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
  }
  return out;
}

function scanComments(src, ext) {
  if (ext === '.gd') return scanGd(src);
  if (ext === '.gdshader') return scanShader(src);
  if (ext === '.js' || ext === '.mjs') return scanJs(src);
  return [];
}

module.exports = {scanComments, scanGd, scanShader, scanJs, GD_DIRECTIVE, JS_DIRECTIVE};
