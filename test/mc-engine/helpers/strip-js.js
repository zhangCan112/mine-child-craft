'use strict';

function stripJs(src) {
  const out = [];
  const tokens = [];
  const comments = [];
  let lineNo = 1;
  let prev = null;
  let i = 0;
  let lineKept = '';
  let lineHasCode = false;
  const flushLine = () => {
    out.push(lineHasCode ? lineKept.trimEnd() : lineKept.trim());
    lineKept = '';
    lineHasCode = false;
  };
  while (i < src.length) {
    const c = src[i];
    const two = src.substr(i, 2);
    if (c === '\n') { flushLine(); i++; prev = null; lineNo++; continue; }
    if (c === '\r') { i++; continue; }
    if (c === ' ' || c === '\t') { lineKept += c; i++; continue; }
    if (two === '//') {
      const end = src.indexOf('\n', i);
      const rest = src.slice(i, end === -1 ? src.length : end);
      if (/^\s*\/\/\s*(?:eslint-(?:disable|enable|next-line|line)\b|@ts-|jshint\b|globals\b|fallthrough\b|istanbul ignore|exported\b)/.test(rest)) {
        lineKept += rest;
      } else {
        comments.push({no: lineNo, text: rest.trim()});
      }
      i = end === -1 ? src.length : end;
      continue;
    }
    if (two === '/*') {
      const end = src.indexOf('*/', i + 2);
      const block = src.slice(i, end === -1 ? src.length : end + 2);
      const isDirective = /^\s*\/\*\s*(?:eslint-(?:disable|enable)\b|globals\b|istanbul ignore|exported\b)/.test(block);
      if (isDirective) {
        lineKept += block;
        lineHasCode = true;
      } else {
        comments.push({no: lineNo, text: block.split(/\r?\n/)[0].trim()});
        const nlCount = (block.match(/\n/g) || []).length;
        if (nlCount > 0) {
          flushLine();
          for (let n = 1; n < nlCount; n++) out.push('');
          lineNo += nlCount;
          prev = null;
        }
      }
      i = end === -1 ? src.length : end + 2;
      continue;
    }
    const isRegexPos = prev === null || /[([{,;:=!&|?+\-*%<>~^]$/.test(prev) || /^(?:return|typeof|instanceof|in|of|new|delete|void|do|else|case|yield|await|throw)$/.test(prev);
    if (c === '/' && isRegexPos) {
      let j = i + 1;
      let inClass = false;
      while (j < src.length) {
        const r = src[j];
        if (r === '\\') { j += 2; continue; }
        if (r === '\n') break;
        if (r === '[') inClass = true;
        else if (r === ']') inClass = false;
        else if (r === '/' && !inClass) break;
        j++;
      }
      let k = j + 1;
      while (k < src.length && /[a-z]/i.test(src[k])) k++;
      const lit = src.slice(i, k);
      lineKept += lit;
      tokens.push('/re/');
      prev = 'lit';
      lineHasCode = true;
      i = k;
      continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < src.length) {
        if (src[j] === '\\') { j += 2; continue; }
        if (src[j] === c) { j++; break; }
        j++;
      }
      const lit = src.slice(i, j);
      lineKept += lit;
      tokens.push('"s"');
      prev = 'lit';
      lineHasCode = true;
      i = j;
      continue;
    }
    if (c === '`') {
      let j = i + 1;
      const stack = [{t: 'tpl', brace: 0}];
      while (j < src.length && stack.length > 0) {
        const t = src[j];
        if (t === '\\') { j += 2; continue; }
        const top = stack[stack.length - 1];
        if (top.t === 'tpl') {
          if (t === '`') { stack.pop(); j++; continue; }
          if (t === '$' && src[j + 1] === '{') { stack.push({t: 'expr', brace: 0}); j += 2; continue; }
          j++;
          continue;
        }
        if (t === '`') { stack.push({t: 'tpl', brace: 0}); j++; continue; }
        if (t === '{') { top.brace++; j++; continue; }
        if (t === '}') {
          if (top.brace > 0) { top.brace--; j++; continue; }
          stack.pop(); j++; continue;
        }
        if (t === '"' || t === "'") {
          const q = t; j++;
          while (j < src.length && src[j] !== q) { if (src[j] === '\\') j++; j++; }
          j++; continue;
        }
        j++;
      }
      const lit = src.slice(i, j);
      const parts = lit.split('\n');
      lineKept += parts[0];
      for (let p = 1; p < parts.length; p++) {
        flushLine();
        lineNo++;
        lineKept = parts[p];
        lineHasCode = true;
      }
      tokens.push('`s`');
      prev = 'lit';
      lineHasCode = true;
      i = j;
      continue;
    }
    lineKept += c;
    tokens.push(c);
    prev = c;
    lineHasCode = true;
    i++;
  }
  flushLine();
  return {text: out.join(src.includes('\r\n') ? '\r\n' : '\n'), tokens, comments};
}

module.exports = {stripJs};
