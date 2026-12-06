/* D1-impl-2 探针(不入库): 冠净空修拒绝的候选树清单(包 advForestCrownClear 记账) + 修前修后 hash。
    用法: node probe-reject.js */
'use strict';
const path = require('node:path');
const {execSync} = require('node:child_process');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));
const ROOT = path.join(__dirname, '..', '..', '..');
const HEAD = execSync('git rev-parse HEAD', {cwd: ROOT}).toString().trim();
const mk = (withWrap) => {
  const w = mkSizedWorld({size: 480});
  if (withWrap) {
    w.run('(function(){ const f = advForestCrownClear; globalThis.__rej = []; globalThis.__call = 0;' +
      ' advForestCrownClear = function(x, y, z, sp) { globalThis.__call++; const r = f(x, y, z, sp);' +
      '  if (!r) globalThis.__rej.push([x, z, sp, y]); return r; }; })()');
  }
  w.build('home');
  return w;
};
/* 修前(HEAD 的 js, 不含未提交的冠修): 用 sources 覆盖 adventure-core + scene-kit */
const sources = {};
for (const f of ['js/adventure-core.js', 'js/scene-kit.js']) {
  sources[f] = execSync('git show ' + HEAD + ':' + f, {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8');
}
const ow = mkSizedWorld({size: 480, sources});
ow.build('home');
const nw = mk(true);
console.log('HEAD', HEAD.slice(0, 7), 'hash pre-fix', ow.hash());
console.log('hash post-fix', nw.hash(), 'same', ow.hash() === nw.hash());
const rej = JSON.parse(nw.run('JSON.stringify(globalThis.__rej)'));
console.log('advForestCrownClear calls', nw.run('globalThis.__call'), 'rejected', rej.length);
for (const r of rej) {
  console.log('  rejected tree at (' + r[0] + ',' + r[1] + ') baseY ' + r[3] + ' sp ' + r[2] +
      ' ring ' + nw.run('advForestRing(' + r[0] + ',' + r[1] + ').id') +
      ' trunkTop ' + nw.run('(function(){ const t = 24 + advHeightAt(' + r[0] + ',' + r[1] + ');' +
      ' for (let y = t + 1; y < t + 12; y++) if (worldCells[(y * WORLD_D + ' + r[1] + ') * WORLD_W + ' + r[0] + '] !== 0) return y + ":" + worldCells[(y * WORLD_D + ' + r[1] + ') * WORLD_W + ' + r[0] + ']; return "air"; })()'));
}
/* 修前修后差分格数 + 逐格 */
const a = ow.cells(); const b = nw.cells();
const diff = [];
for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff.push(i);
console.log('diff cells pre→post', diff.length);
const W = nw.W; const D = nw.D;
const byPair = {};
for (const i of diff) {
  const y = Math.floor(i / (W * D)); const z = Math.floor((i % (W * D)) / W); const x = i % W;
  const k = a[i] + '>' + b[i];
  (byPair[k] = byPair[k] || []).push(x + ',' + y + ',' + z);
}
for (const k of Object.keys(byPair).sort()) console.log(' ', k, byPair[k].length, byPair[k].slice(0, 6).join(' '));
