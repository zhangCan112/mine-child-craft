/* D1-impl-2 探针(不入库): W1c-10 西门沿边 ±24 窗五态账归因——逐位比较新旧 top 值, 变化位列出顶块 id、
   地形件距离、以及"地形 only"(跳过树方块 5/7/98/99)的 top 新旧。
   用法: node probe-w1c10.js */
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
const size = 480;
const ow = mkSizedWorld({size, sources});
ow.build('home');
const nw = mkSizedWorld({size});
nw.build('home');
const oa = ow.cells(); const na = nw.cells();
const g = nw.run('ADV_EDGE_GEOM.homeGates.west');
const TREE = new Set([5, 7, 98, 99]);
const topOf = (buf, x, z, skipTree) => {
  for (let y = 47; y >= 0; y--) { const b = buf[(y * size + z) * size + x]; if (!b) continue; if (skipTree && TREE.has(b)) continue; return {y, b}; }
  return {y: 0, b: 0};
};
const seq = (buf, skipTree) => {
  const out = [];
  for (let dz = -24; dz <= 24; dz++) {
    const z = g.pz + 2.5 + dz;
    let bad = 0;
    for (let gx = 33; gx <= 34; gx++) for (let gz = Math.floor(z - 0.3); gz <= Math.floor(z + 0.3); gz++) {
      const t = topOf(buf, gx, gz, skipTree).y;
      bad = Math.max(bad, t >= 25 ? 99 : 24 - t);
    }
    out.push(bad === 99 ? 99 : 24 - bad);
  }
  return out;
};
const acc = (s) => { const a = {ping: 0, di1: 0, di2: 0, mai: 0}; for (const v of s) a[v === 99 ? 'mai' : v === 0 ? 'ping' : 'di' + Math.min(v, 2)]++; return a; };
const sOld = seq(oa, false); const sNew = seq(na, false);
const sOldT = seq(oa, true); const sNewT = seq(na, true);
console.log('coarse  old', JSON.stringify(acc(sOld)), 'new', JSON.stringify(acc(sNew)));
console.log('terrain old', JSON.stringify(acc(sOldT)), 'new', JSON.stringify(acc(sNewT)), 'terrain seq equal:', JSON.stringify(sOldT) === JSON.stringify(sNewT));
const changed = [];
for (let i = 0; i < sOld.length; i++) {
  if (sOld[i] === sNew[i]) continue;
  const dz = i - 24; const z = g.pz + 2.5 + dz;
  const cells = [];
  for (let gx = 33; gx <= 34; gx++) for (let gz = Math.floor(z - 0.3); gz <= Math.floor(z + 0.3); gz++) {
    const tn = topOf(na, gx, gz, false); const tt = topOf(na, gx, gz, true); const to = topOf(oa, gx, gz, false);
    const nearFlats = nw.run('(function(){ const o = []; for (const f of ADV_FLATS) { if (f.base === undefined) continue; const d = Math.hypot(' + gx + ' - f.cx, ' + gz + ' - f.cz); if (d < f.r + 16) o.push(f.cx + "," + f.cz + ",r" + f.r + ",b" + f.base + ",d" + d.toFixed(1)); } return o; })()');
    cells.push({x: gx, z: gz, old: to.y + ':' + to.b, neu: tn.y + ':' + tn.b, terrainTop: tt.y + ':' + tt.b, h: nw.run('advHeightAt(' + gx + ',' + gz + ')'), nearFlats});
  }
  changed.push({dz, z, old: sOld[i], neu: sNew[i], oldT: sOldT[i], newT: sNewT[i], cells});
}
console.log(JSON.stringify(changed, null, 1));
console.log('west gate', JSON.stringify(g));
