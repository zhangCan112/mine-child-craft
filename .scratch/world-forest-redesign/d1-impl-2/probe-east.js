/* D1-impl-2 探针(不入库): 东径零变化 3 格归因(309,24,234 / 372,25,235 / 385,25,234)。
   用法: node probe-east.js */
'use strict';
const path = require('node:path');
const {execSync} = require('node:child_process');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));
const ROOT = path.join(__dirname, '..', '..', '..');
const BASE = '515b3f6f38edb42800fd3cb3a39aafcc6790084e';
const sources = {};
for (const f of ['js/adventure-core.js', 'js/adventure-paths-core.js']) {
  sources[f] = execSync('git show ' + BASE + ':' + f, {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8');
}
const ow = mkSizedWorld({size: 480, sources});
ow.build('home');
const nw = mkSizedWorld({size: 480});
nw.build('home');
const cells = [[309, 24, 234], [372, 25, 235], [385, 25, 234]];
const out = [];
for (const [x, y, z] of cells) {
  const col = (w) => w.run('(function(){ const o = []; for (let yy = 20; yy <= 30; yy++) o.push(worldCells[(yy * WORLD_D + ' + z + ') * WORLD_W + ' + x + ']); return o; })()');
  const rec = {cell: [x, y, z], old: ow.cell(x, y, z), neu: nw.cell(x, y, z),
    hOld: ow.run('advHeightAt(' + x + ',' + z + ')'), hNew: nw.run('advHeightAt(' + x + ',' + z + ')'),
    colOld: col(ow).join(''), colNew: col(nw).join(''),
    corridor: nw.run('JSON.stringify(advPathCorridorAt(' + x + ',' + z + '))'),
    nearFlats: nw.run('(function(){ const o = []; for (const f of ADV_FLATS) { if (f.base === undefined) continue;' +
      ' const d = Math.hypot(' + x + ' - f.cx, ' + z + ' - f.cz); if (d < f.r + 16) o.push({cx: f.cx, cz: f.cz, r: f.r, base: f.base, d: +d.toFixed(1)}); } return o; })()'),
  };
  out.push(rec);
}
/* 全东径床行 z∈[234,235] x∈[253,479] y∈[20,26] 差分清单(含值), 以及这些差分格的 advHeightAt 新旧 */
const strideY = nw.W * nw.D;
const a = ow.cells(); const b = nw.cells();
const diff = [];
for (let x = 253; x <= 479; x++) for (const z of [234, 235]) for (let y = 20; y <= 26; y++) {
  const i = y * strideY + z * nw.W + x;
  if (a[i] !== b[i]) diff.push({x, y, z, o: a[i], n: b[i], hOld: ow.run('advHeightAt(' + x + ',' + z + ')'), hNew: nw.run('advHeightAt(' + x + ',' + z + ')')});
}
console.log(JSON.stringify({cells: out, bedDiff: diff}, null, 1));
