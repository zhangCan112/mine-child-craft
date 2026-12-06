/* D1-impl-2 探针(不入库): mine-build 480² 对 T12_BASE(ae02bef 五件覆盖)的实差格数(重定前读数, 申报表用)。
    用法: node probe-mine-diff.js */
'use strict';
const path = require('node:path');
const {execSync} = require('node:child_process');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));
const ROOT = path.join(__dirname, '..', '..', '..');
const T12_BASE = 'ae02befc7a138c89debd5da1859715f59119ca12';
const CHANGED = ['js/adventure-underground-core.js', 'js/adventure-core.js',
  'js/config.js', 'js/texture-atlas.js', 'js/mesh-core.js'];
const src = {};
for (const f of CHANGED) src[f] = execSync('git show ' + T12_BASE + ':' + f, {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8');
const ow = mkSizedWorld({size: 480, sources: src});
ow.build('home');
const nw = mkSizedWorld({size: 480});
nw.build('home');
const a = ow.cells(); const b = nw.cells();
let diff = 0;
for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
console.log('mine-build 480 diff cells (pre-rebase, vs T12_BASE)', diff, '| old hash', ow.hash().slice(0, 16), 'new hash', nw.hash().slice(0, 16));
