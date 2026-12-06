/* 差分体量探针(不入库): 旧(adventure-core/paths-core @ T15_BASE) vs 新 480² 世界, 按 旧id→新id 对计数 + 按 y 层计数, 零数组驻留 */
'use strict';
const path = require('node:path');
const {execSync} = require('node:child_process');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));
const ROOT = path.join(__dirname, '..', '..', '..');
const BASE = process.argv[2] || '515b3f6f38edb42800fd3cb3a39aafcc6790084e';
const src = (f) => execSync('git show ' + BASE + ':' + f, {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8');
const mk = (old) => {
  const opts = {size: 480};
  if (old) opts.sources = {'js/adventure-core.js': src('js/adventure-core.js'), 'js/adventure-paths-core.js': src('js/adventure-paths-core.js')};
  const w = mkSizedWorld(opts);
  const t0 = Date.now(); w.build('home'); w.ms = Date.now() - t0;
  return w;
};
const oldW = mk(true); console.log('old built', oldW.ms, 'ms');
const newW = mk(false); console.log('new built', newW.ms, 'ms');
const a = oldW.cells(); const b = newW.cells();
console.log('cells', a.length, b.length);
const pairs = new Map(); const byY = new Map(); const byKind = {tree: 0, tuft: 0, terrain: 0, other: 0};
const TREE = new Set([5, 7, 98, 99, 74]); const TUFT = new Set(); /* 草/花 id 由 config 决定, 下面按名字补 */
const names = newW.run('Object.fromEntries(Object.entries(BLOCKS).filter(([k,v])=>v&&v.name).map(([k,v])=>[k,v.name]))');
for (const [k, n] of Object.entries(names)) { if (/草|花|蕨|枯灌木|蘑菇/.test(n || '')) TUFT.add(+k); }
const GROUND = new Set(); for (const [k, n] of Object.entries(names)) { if (/草方块|泥土|石头|沙|砂岩|雪|砂砾|圆石/.test(n || '')) GROUND.add(+k); }
let total = 0;
for (let i = 0; i < a.length; i++) {
  if (a[i] === b[i]) continue;
  total++;
  const key = a[i] + '->' + b[i];
  pairs.set(key, (pairs.get(key) || 0) + 1);
  const y = Math.floor(i / (newW.D * newW.W));
  byY.set(y, (byY.get(y) || 0) + 1);
  const o = a[i], n = b[i];
  if (TREE.has(o) || TREE.has(n)) byKind.tree++;
  else if (TUFT.has(o) || TUFT.has(n)) byKind.tuft++;
  else if (GROUND.has(o) || GROUND.has(n)) byKind.terrain++;
  else byKind.other++;
}
console.log('TOTAL DIFF', total, JSON.stringify(byKind));
const top = [...pairs.entries()].sort((x, y) => y[1] - x[1]).slice(0, 30).map(([k, v]) => k + ' ' + names[k.split('->')[0]] + '->' + names[k.split('->')[1]] + ' x' + v);
console.log(top.join('\n'));
console.log('byY', [...byY.entries()].sort((x, y) => x[0] - y[0]).map(([y, v]) => y + ':' + v).join(' '));
process.exit(0);
