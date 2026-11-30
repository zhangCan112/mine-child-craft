'use strict';
/* T-FOR-13 回执证据: 建场四件读数(160/480 差分格数与足迹外、四档哨兵、耗时、清扫器) */
const {execSync} = require('node:child_process');
const {mkSizedWorld} = require('../test/helpers/sized-world.js');
const t13 = require('../test/helpers/t13-spec-tables.js');
const CascadeLib = require('../js/cascade-core.js');
const BASE = '515b3f6f38edb42800fd3cb3a39aafcc6790084e';

function diffFor(size) {
  const opts = {size};
  const overrides = {
    'js/adventure-core.js': execSync('git show ' + BASE + ':js/adventure-core.js',
        {maxBuffer: 64 * 1024 * 1024}).toString('utf8'),
    'js/adventure-k-core.js': execSync('git show ' + BASE + ':js/adventure-k-core.js',
        {maxBuffer: 64 * 1024 * 1024}).toString('utf8'),
  };
  const ow = mkSizedWorld({size, sources: overrides});
  const t0o = Date.now();
  ow.build('home');
  const msOld = Date.now() - t0o;
  const nw = mkSizedWorld({size});
  const t0n = Date.now();
  nw.build('home');
  const msNew = Date.now() - t0n;
  const a = ow.cells();
  const b = nw.cells();
  let diff = 0;
  let outside = 0;
  const o = nw.run('ADV_O');
  const rects = t13.footprintRects(o);
  const W = nw.W;
  const D = nw.D;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      diff++;
      const x = i % W;
      const t = (i - x) / W;
      const z = t % D;
      const y = (t - z) / D;
      if (!t13.inRects(rects, x, y, z)) outside++;
    }
  }
  return {diff, outside, msOld, msNew, oob: nw.oob()};
}

for (const size of [160, 480]) {
  const r = diffFor(size);
  console.log(size + '²: 差分=' + r.diff + ' 格, 足迹外=' + r.outside +
      ', 耗时 old=' + r.msOld + 'ms new=' + r.msNew + 'ms, 哨兵命中=' + r.oob.length);
}
for (const size of [160, 240, 320, 480]) {
  const w = mkSizedWorld({size});
  w.build('home');
  console.log(size + '² 哨兵命中=' + w.oob().length);
}
/* ④ 清扫器 */
const w = mkSizedWorld({size: 160});
w.build('home');
const blocks = {};
for (const k of Object.keys(w.run('BLOCKS'))) {
  const b = w.run('BLOCKS[' + k + ']');
  const nb = {};
  if (b.fell) nb.fell = true;
  if (b.thin != null) nb.thin = b.thin;
  if (b.fall) nb.fall = true;
  if (b.solid === false) nb.solid = false;
  if (b.need) nb.need = {id: b.need.id, dist: b.need.dist};
  blocks[+k] = nb;
}
const policy = CascadeLib.mkPolicy(blocks);
const W = w.W;
const H = w.H;
const D = w.D;
const snap = Buffer.from(w.cells());
const read = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D) ?
  0 : snap[(y * D + z) * W + x];
const write = (x, y, z, id) => { snap[(y * D + z) * W + x] = id; };
const removed = CascadeLib.cascadeSweep(read, write, policy, W, H, D);
console.log('清扫器移除=' + removed.length);
