/* t1b-gate4-check.mjs — T1b 自测 A.1:视觉规格 §4.8 门槛 4 的逐字核对(可重跑)
   --------------------------------------------------------------------------------------------
   核对两件事(门槛 4 原文):
     ① 偏离四参数与 main 逐字相同 —— PLAYER.jump / PLAYER.gravity / PLAYER.flyVert / PLAYER.fallCap
        (PO 已裁维持现仓值的四项: 8.6 / 26.0 / 7.0 / -30; spec §5.5.2, 视觉规格表 SLOT 末行);
     ② CAM 块与 main 逐字相同 —— js/config.js 的 const CAM = {...} 整块(§3.8 验收行)。
   附带(非门槛, 只记录): 对齐四项现值 hx/hz=0.3 · modelScale=0.9375 · speed=4.317 · sprint=5.612
        (这四项**应当**与 main 不同——它们就是对齐改值本身)。
   用法: node t1b-gate4-check.mjs [baseRef=2b0c127] [headRef=HEAD]
   退出码: 0 = 门槛 4 全部逐字相同; 1 = 有不同; 2 = 装具问题(文件/提交不存在)。
   -------------------------------------------------------------------------------------------- */
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';

const base = process.argv[2] || '2b0c127';
const head = process.argv[3] || 'HEAD';
const FILE = 'js/config.js';

let baseText;
try {
  baseText = execFileSync('git', ['show', `${base}:${FILE}`], {encoding: 'utf8', maxBuffer: 32 * 1024 * 1024});
} catch (e) {
  console.error('装具问题: 读不到 ' + base + ':' + FILE + ' — ' + e.message);
  process.exit(2);
}
let headText;
try {
  headText = execFileSync('git', ['show', `${head}:${FILE}`], {encoding: 'utf8', maxBuffer: 32 * 1024 * 1024});
} catch (e) {
  console.error('装具问题: 读不到 ' + head + ':' + FILE + ' — ' + e.message);
  process.exit(2);
}
const baseLines = baseText.split(/\r?\n/);
const headLines = headText.split(/\r?\n/);

const matches = (lines, re) => lines.map((l, i) => ({n: i + 1, l})).filter((x) => re.test(x.l));

const PARAMS = [
  {key: 'jump', re: /(?<![\w.])jump\s*:\s*(-?[\d.]+)/},
  {key: 'gravity', re: /(?<![\w.])gravity\s*:\s*(-?[\d.]+)/},
  {key: 'flyVert', re: /(?<![\w.])flyVert\s*:\s*(-?[\d.]+)/},
  {key: 'fallCap', re: /(?<![\w.])fallCap\s*:\s*(-?[\d.]+)/},
];

function extractCam(lines) {
  const s = lines.findIndex((l) => /const CAM = \{/.test(l));
  if (s < 0) return null;
  let depth = 0;
  for (let i = s; i < lines.length; i++) {
    for (const ch of lines[i]) {
      if (ch === '{') depth++;
      else if (ch === '}') depth--;
    }
    if (depth <= 0) return {start: s + 1, end: i + 1, text: lines.slice(s, i + 1).join('\n')};
  }
  return null;
}

console.log('== T1b 门槛 4 逐字核对 == head=' + head + ' vs base=' + base + ' | file=' + FILE);
console.log('口径: 逐字 = 参数片段(键名+值)与 CAM 整块文本在两个提交的 js/config.js 里完全一致');
let fail = 0;

for (const p of PARAMS) {
  const hm = matches(headLines, p.re);
  const bm = matches(baseLines, p.re);
  /* 逐字 = 参数片段本身(键名+值写法), 不是整行——jump/gravity 与 speed/sprint 共行,
     speed/sprint 是对齐改值、本来就与 main 不同, 不在门槛内 */
  const hf = hm.map((x) => x.l.match(p.re)[0]);
  const bf = bm.map((x) => x.l.match(p.re)[0]);
  const same = hf.length === bf.length && hf.every((v, i) => v === bf[i]);
  if (!same) fail++;
  console.log('');
  console.log((same ? 'SAME' : 'DIFF') + '  PLAYER.' + p.key + '  (片段 head[' + hf.join(' | ') + '] vs base[' + bf.join(' | ') + '])');
  console.log('  head(' + head + '):');
  for (const x of hm) console.log('    行' + x.n + ': ' + x.l.trim());
  console.log('  base(' + base + '):');
  for (const x of bm) console.log('    行' + x.n + ': ' + x.l.trim());
  if (same && hm.length && hm[0].l.trim() !== bm[0].l.trim()) {
    console.log('  注: 片段逐字相同; 所在整行有别的键不同(speed/sprint=对齐改值, 非门槛项, 预期内)');
  }
}

const hc = extractCam(headLines);
const bc = extractCam(baseLines);
const camSame = !!hc && !!bc && hc.text === bc.text;
if (!camSame) fail++;
console.log('');
console.log((camSame ? 'SAME' : 'DIFF') + '  CAM 块 (const CAM = {...})');
console.log('  head(' + head + '): 行' + (hc ? hc.start + '-' + hc.end : '未找到'));
console.log('  base(' + base + '): 行' + (bc ? bc.start + '-' + bc.end : '未找到'));
if (!camSame) {
  console.log('  --- head 块 ---');
  console.log(hc ? hc.text : '(无)');
  console.log('  --- base 块 ---');
  console.log(bc ? bc.text : '(无)');
} else {
  console.log('  块文本逐字一致; head 块内容:');
  console.log(hc.text);
}

console.log('');
console.log('附带记录(非门槛): 对齐四项现值(head, 应为对齐值 0.3/0.9375/4.317/5.612)');
const CTX = /(?<![\w.])(hx|hz|modelScale|speed|sprint)\s*:\s*(-?[\d.]+)/g;
let m;
const seen = {};
while ((m = CTX.exec(headText)) !== null) {
  if (!seen[m[1]]) seen[m[1]] = [];
  seen[m[1]].push(m[2]);
}
console.log('  ' + JSON.stringify(seen));
console.log('  注: hx/hz/modelScale 全仓唯一; speed/sprint 多值 = GLIDE/TANK 等其它块同名键, 玩家项是各表首个(4.317/5.612)');

console.log('');
console.log('== 门槛 4 结论: ' + (fail === 0 ? 'PASS(全部逐字相同)' : 'FAIL(' + fail + ' 项不同)') + ' ==');
process.exit(fail === 0 ? 0 : 1);
