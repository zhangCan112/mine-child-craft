/* D1-impl-2 探针(不入库): underground-dress-build 480²「四矿严格递减」对原锚(2ba9b01)是否仍成立 + 480² 实差格数。
    用法: node probe-ore.js */
'use strict';
const path = require('node:path');
const {execSync} = require('node:child_process');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));
const ROOT = path.join(__dirname, '..', '..', '..');
const BASE = '2ba9b0112014d864ae15bacbdcc91a9edab1f339';
const CHANGED = ['js/adventure-core.js', 'js/adventure-underground-core.js'];
const sources = {};
for (const f of CHANGED) {
  sources[f] = execSync('git show ' + BASE + ':' + f, {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8');
}
const ow = mkSizedWorld({size: 480, sources});
ow.build('home');
const nw = mkSizedWorld({size: 480});
nw.build('home');
const a = ow.cells(); const b = nw.cells();
const ore = (buf) => {
  const c = {36: 0, 37: 0, 38: 0, 39: 0};
  for (let i = 0; i < buf.length; i++) if (c[buf[i]] !== undefined) c[buf[i]]++;
  return c;
};
const ca = ore(a); const cb = ore(b);
console.log('old', JSON.stringify(ca), 'new', JSON.stringify(cb));
for (const id of [36, 37, 38, 39]) console.log('ore', id, ca[id], '->', cb[id], cb[id] < ca[id] ? 'DECREASE' : 'NOT-DECREASE');
let diff = 0;
for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
console.log('480 diff cells', diff, 'old hash', ow.hash().slice(0, 16), 'new hash', nw.hash().slice(0, 16));
