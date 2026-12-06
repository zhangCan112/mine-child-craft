/* D1-impl-2 探针(不入库): 修后 band 0 头高残格 (201,·,248) 的来历——T13/T14 包络? 邻域长什么样?
    用法: node probe-residue.js */
'use strict';
const path = require('node:path');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));
const ROOT = path.join(__dirname, '..', '..', '..');
const t13 = require(path.join(ROOT, 'test', 'helpers', 't13-spec-tables.js'));
const t14 = require(path.join(ROOT, 'test', 'helpers', 't14-spec-tables.js'));
const w = mkSizedWorld({size: 480});
w.build('home');
const X = 201; const Z = 248;
const top = 24 + w.run('advHeightAt(' + X + ',' + Z + ')');
console.log('top', top, 'corridor', JSON.stringify(w.run('advPathCorridorAt(' + X + ',' + Z + ')')),
    'ring', w.run('advForestRing(' + X + ',' + Z + ').id'), 'inCore', w.run('advInCore(' + X + ',' + Z + ')'));
for (let y = top - 1; y <= top + 8; y++) {
  const b = w.cell(X, y, Z);
  const in13 = t13.inRects(t13.footprintRects({x: 160, z: 160}), X, y, Z);
  const in14 = t14.inRects(t14.footprintRects({x: 160, z: 160}), X, y, Z);
  console.log(' y', y, 'id', b, 'up', y - top, 'in13', in13, 'in14', in14);
}
/* 邻域: 7×7 内 y=top+1..top+4 的非零块(找干与冠形) */
const cells = w.cells();
for (let dy = 1; dy <= 4; dy++) {
  const rows = [];
  for (let dz = -3; dz <= 3; dz++) {
    let s = '';
    for (let dx = -3; dx <= 3; dx++) {
      const b = cells[((top + dy) * w.D + (Z + dz)) * w.W + (X + dx)];
      s += b === 0 ? '.' : (b < 10 ? String(b) : '#');
    }
    rows.push(s);
  }
  console.log('up', dy, JSON.stringify(rows));
}
/* 哪些 t13 矩形盖住它 */
const rects = t13.footprintRects({x: 160, z: 160}).filter((r) => t13.inRects([r], X, top + 2, Z));
console.log('t13 rects covering:', JSON.stringify(rects));
/* 最近的 SceneKit.tree/pine 干: 重建一个世界记账 */
const w2 = mkSizedWorld({size: 480});
w2.run('(globalThis.__treeLog = []);' +
  ' (function(){ for (const n of ["tree", "pine"]) { const f = SceneKit[n].bind(SceneKit);' +
  '  SceneKit[n] = function(x, y, z) { globalThis.__treeLog.push([x, y, z, n]); return f(x, y, z); }; } })()');
w2.build('home');
const log = JSON.parse(w2.run('JSON.stringify(globalThis.__treeLog)'));
const near = log.map((p) => ({p, d: Math.hypot(p[0] - X, p[2] - Z)})).filter((o) => o.d <= 4).sort((a, b) => a.d - b.d);
console.log('trunks within 4:', JSON.stringify(near.map((o) => [o.p, +o.d.toFixed(2)])));
