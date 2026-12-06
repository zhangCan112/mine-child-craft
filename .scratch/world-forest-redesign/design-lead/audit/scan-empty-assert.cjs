// scan-empty-assert.cjs — 精确统计 test/ 里「期望值为空数组字面量」的 deepStrictEqual 调用（单行 + 跨行）, 只读
// 用法: node scan-empty-assert.cjs <repoRoot> [excludeRegex]
const fs = require('fs');
const path = require('path');
const root = process.argv[2] || process.cwd();
const excl = process.argv[3] ? new RegExp(process.argv[3]) : null;
const dir = path.join(root, 'test');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.test.js')).sort();
const report = [];
let total = 0;
for (const f of files) {
  if (excl && excl.test(f)) continue;
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  const lines = src.split(/\r?\n/);
  const hits = [];
  // 逐字符找 deepStrictEqual( 并做括号配平, 取出参数列表, 再看第 2 个顶层参数是否恰为 []
  let idx = 0;
  while ((idx = src.indexOf('deepStrictEqual(', idx)) !== -1) {
    let depth = 0; let i = idx + 'deepStrictEqual'.length; const args = []; let cur = ''; let inStr = null;
    for (; i < src.length; i++) {
      const c = src[i];
      if (inStr) { cur += c; if (c === '\\') { cur += src[++i]; continue; } if (c === inStr) inStr = null; continue; }
      if (c === '\'' || c === '"' || c === '`') { inStr = c; cur += c; continue; }
      if (c === '(' || c === '[' || c === '{') { depth++; if (depth === 1 && c === '(') { continue; } }
      if (c === ')' || c === ']' || c === '}') { depth--; if (depth === 0 && c === ')') { args.push(cur); break; } }
      if (c === ',' && depth === 1) { args.push(cur); cur = ''; continue; }
      cur += c;
    }
    const a2 = (args[1] || '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
    const isEmpty = a2 === '[]';
    const line = src.slice(0, idx).split('\n').length;
    hits.push({line, isEmpty, a1: (args[0] || '').trim().slice(0, 40), a2: a2.slice(0, 30)});
    idx += 'deepStrictEqual'.length;
  }
  const empty = hits.filter((h) => h.isEmpty);
  if (empty.length) { total += empty.length; report.push({file: f, count: empty.length, lines: empty.map((h) => h.line + ':' + h.a1)}); }
}
console.log('files with expected=[] :', report.length, ' total sites :', total);
for (const r of report) console.log(r.file.padEnd(44), String(r.count).padStart(3), ' ', r.lines.join(' | '));
