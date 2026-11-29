#!/usr/bin/env node
'use strict';
/* ============================================================
 * guard-merge.mjs — 工具层(冲突解护栏)
 * 一句话职责: 给三方合并冲突的「解」把语法关——先结构判型(行同构/结构异构),
 *   自动语义合并(同语义声明合一、数组清单并集、两侧语义全保), 再以
 *   node --check 独立复核; 坏解(机械逐行双留=重复声明)拦下退非零。
 * interface: CLI --base/--ours/--theirs + --out <file>(自动合并写出)
 *   或 --check <file>(只对候选解跑护栏); 退出码 0=过/1=护栏拦/2=参数缺;
 *   本工具零导出、仅供 CLI 调用; parseStatements/mergeThreeWay/syntaxGuard
 *   为内部函数(不导出, 复用请走 CLI)
 * 依赖: 零依赖(Node 内建 node:fs/os/path/child_process)
 * 可测性: 零 THREE·零 DOM, Node 黑盒验收 test/guard-merge.test.js
 * ============================================================ */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const USAGE =
    '用法: node tools/guard-merge.mjs --base <file> --ours <file> --theirs <file> ' +
    '(--out <file> | --check <file>)';

/* 顶层语句切分: 字符级扫描(引号/模板串/块·行注释/括号深度), 于深度 0 的 ';' 切句;
   片段保留各侧原始排版(语句原样带出, 不重排)。口径说明: 正则字面量内的 // 与引号
   不识别(fixture 模式工具, 面向清单/声明风格代码), 注释里的分号不切句。 */
const parseStatements = (text) => {
  const stmts = [];
  let depth = 0;
  let q = null;
  let start = 0;
  let i = 0;
  const n = text.length;
  while (i < n) {
    const ch = text[i];
    const next = i + 1 < n ? text[i + 1] : '';
    if (q) {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === q) q = null;
      i += 1;
      continue;
    }
    if (ch === '/' && next === '/') {
      const eol = text.indexOf('\n', i);
      i = eol === -1 ? n : eol;
      continue;
    }
    if (ch === '/' && next === '*') {
      const end = text.indexOf('*/', i + 2);
      i = end === -1 ? n : end + 2;
      continue;
    }
    if (ch === '\'' || ch === '"' || ch === '`') {
      q = ch;
      i += 1;
      continue;
    }
    if ('([{'.includes(ch)) depth += 1;
    if (')]}'.includes(ch)) depth -= 1;
    if (ch === ';' && depth <= 0) {
      stmts.push(text.slice(start, i + 1));
      start = i + 1;
    }
    i += 1;
  }
  const tail = text.slice(start);
  if (tail.trim()) stmts.push(tail);
  return stmts.map((s) => s.trim()).filter(Boolean);
};

/* 语句语义键: 声明取变量名(decl:NAME), 表达式取规范化原文(expr:…) —
   同键即「同语义声明」, 是三方合并的对齐单位。数组声明另抽清单元素(单引号字面量)。 */
const classify = (raw) => {
  const decl = raw.match(/^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/);
  if (decl) {
    const isArr = /=\s*\[/.test(raw) && raw.endsWith('];');
    const items = isArr ? (raw.match(/'[^']*'/g) || []) : [];
    return {key: 'decl:' + decl[1], name: decl[1], isArr: isArr, items: items, text: raw};
  }
  return {key: 'expr:' + raw.replace(/\s+/g, ' '), text: raw};
};

/* 清单并集: base 序打底, ours/theirs 独有按各自序追加(去重按去引号内容),
   两侧清单语义全保。 */
const unionItems = (baseItems, oursItems, theirsItems) => {
  const out = [];
  const seen = new Set();
  const push = (lit) => {
    const k = lit.slice(1, -1);
    if (seen.has(k)) return;
    seen.add(k);
    out.push(lit);
  };
  for (const x of baseItems) push(x);
  for (const x of oursItems) push(x);
  for (const x of theirsItems) push(x);
  return out;
};

const renderArrayDecl = (name, items) =>
  'const ' + name + ' = [\n' + items.map((x) => '  ' + x + ',').join('\n') + '\n];';

/* 三方语义合并: 以 base 语句序列为骨架逐键归并 — 单侧改取改侧, 两侧同改取一份;
   两侧各改不同形 → 判「结构异构」, 进语义合并(数组清单并集; 非清单取 ours 并注记
   待复核)。base 外新增语句按 ours 先 theirs 后追加(同键去重, 同键异形取 ours)。 */
const mergeThreeWay = (baseText, oursText, theirsText) => {
  const byKey = (raws) => {
    const m = new Map();
    for (const s of raws.map(classify)) if (!m.has(s.key)) m.set(s.key, s);
    return m;
  };
  const b = parseStatements(baseText).map(classify);
  const mo = byKey(parseStatements(oursText));
  const mt = byKey(parseStatements(theirsText));
  const bKeys = new Set(b.map((s) => s.key));
  const out = [];
  const notes = [];
  let structural = false;
  for (const bs of b) {
    const os = mo.get(bs.key);
    const ts = mt.get(bs.key);
    if (!os && !ts) {
      notes.push('两侧同删, 不输出: ' + bs.key);
      continue;
    }
    if (os && !ts) {
      out.push(os.text === bs.text ? bs : os);
      continue;
    }
    if (!os && ts) {
      out.push(ts.text === bs.text ? bs : ts);
      continue;
    }
    if (os.text === ts.text || ts.text === bs.text) {
      out.push(os);
      continue;
    }
    if (os.text === bs.text) {
      out.push(ts);
      continue;
    }
    structural = true;
    if (bs.isArr && os.isArr && ts.isArr) {
      const items = unionItems(bs.items, os.items, ts.items);
      out.push({key: bs.key, text: renderArrayDecl(bs.name, items)});
      notes.push('清单并集: ' + bs.name + ' 共 ' + items.length + ' 项(两侧语义全保)');
    } else {
      out.push(os);
      notes.push('两侧各改且非清单, 取 ours 侧待复核: ' + bs.key);
    }
  }
  const addedKeys = new Set();
  for (const s of mo.values()) {
    if (!bKeys.has(s.key) && !addedKeys.has(s.key)) {
      out.push(s);
      addedKeys.add(s.key);
      notes.push('ours 新增: ' + s.key);
    }
  }
  for (const s of mt.values()) {
    if (!bKeys.has(s.key) && !addedKeys.has(s.key)) {
      out.push(s);
      addedKeys.add(s.key);
      notes.push('theirs 新增: ' + s.key);
    }
  }
  return {
    kind: structural ? '结构异构' : '行同构',
    text: out.map((s) => s.text).join('\n') + '\n',
    notes: notes,
  };
};

/* 语法护栏: 对文件跑 node --check 子进程(与合并逻辑零共享状态, 独立复核不假绿)。 */
const syntaxGuard = (file) =>
  spawnSync(process.execPath, ['--check', file], {encoding: 'utf8'});

const main = () => {
  const argv = process.argv.slice(2);
  const opt = (name) => {
    const i = argv.indexOf('--' + name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const base = opt('base');
  const ours = opt('ours');
  const theirs = opt('theirs');
  const out = opt('out');
  const check = opt('check');
  /* --check 模式: 只做护栏, 候选过 node --check 放行(退 0), 拦下(退 1) */
  if (typeof check !== 'undefined') {
    if (typeof out !== 'undefined') {
      console.error(USAGE);
      console.error('--out 与 --check 二选一, 不得同时给');
      return 2;
    }
    const r = syntaxGuard(check);
    if (r.status === 0) {
      console.log('冲突解护栏: node --check 放行(候选解语法完好): ' + check);
      return 0;
    }
    console.error('冲突解护栏拦下: 语法护栏(node --check)未过, 候选解无效: ' + check);
    console.error((r.stderr || '').trim());
    return 1;
  }
  if (typeof out === 'undefined') {
    console.error(USAGE);
    console.error('缺输出模式: --out <file>(自动合并) 或 --check <file>(只验候选)');
    return 2;
  }
  if (!base || !ours || !theirs) {
    console.error(USAGE);
    console.error('缺参数: --base/--ours/--theirs 三方文件必给');
    return 2;
  }
  let merged = null;
  try {
    merged = mergeThreeWay(
        fs.readFileSync(base, 'utf8'),
        fs.readFileSync(ours, 'utf8'),
        fs.readFileSync(theirs, 'utf8'));
  } catch (e) {
    console.error('读三方文件失败: ' + (e && e.message));
    return 2;
  }
  let kindNote = ' → 逐行归并';
  if (merged.kind === '结构异构') {
    kindNote = ' → 语义合并(同语义声明合一, 数组清单并集, 两侧语义全保)';
  }
  console.log('判型: ' + merged.kind + kindNote);
  for (const note of merged.notes) console.log('  合并注记: ' + note);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-merge-'));
  const tmp = path.join(dir, 'merged.js');
  fs.writeFileSync(tmp, merged.text);
  const r = syntaxGuard(tmp);
  fs.rmSync(dir, {recursive: true, force: true});
  if (r.status !== 0) {
    console.error('冲突解护栏拦下: 语法护栏(node --check)未过, 合并结果无效, 不写 --out');
    console.error((r.stderr || '').trim());
    return 1;
  }
  fs.mkdirSync(path.dirname(out), {recursive: true});
  fs.writeFileSync(out, merged.text);
  console.log('语法护栏通过, 合并结果已写出: ' + out);
  return 0;
};

process.exitCode = main();
