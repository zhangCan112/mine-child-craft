'use strict';

const GD_DIRECTIVE = /^\s*(?:gdlint\b|t[23]:allow\b)/;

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

const JS_DIRECTIVE = /^\s*(?:\/\/\s*(?:eslint-(?:disable|enable|next-line|line)\b|@ts-|jshint\b|globals\b|fallthrough\b|istanbul ignore)|\/\*\s*(?:eslint-(?:disable|enable)\b|globals\b|istanbul ignore|exported)|\*\s*(?:eslint-|@ts-))/;

function scanJs(src) {
  const {stripJs} = require('./strip-js.js');
  return stripJs(src).comments;
}

function scanComments(src, ext) {
  if (ext === '.gd') return scanGd(src);
  if (ext === '.gdshader') return scanShader(src);
  if (ext === '.js' || ext === '.mjs') return scanJs(src);
  return [];
}

module.exports = {scanComments, scanGd, scanShader, scanJs, GD_DIRECTIVE, JS_DIRECTIVE};
