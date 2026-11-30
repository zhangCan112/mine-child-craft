'use strict';
/* 探针: 展馆账本 +6 漂移格构成(新旧账本差集) */
const {mkSizedWorld} = require('../test/helpers/sized-world.js');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(process.cwd());
/* 用两个世界: 当前源码 home vs 基线源码 home(经由 git show 覆盖 core/k-core) */
const {execSync} = require('node:child_process');
const BASE = '515b3f6f38edb42800fd3cb3a39aafcc6790084e';

function ledgerWith(overrides) {
  const {mkSizedWorld: mk} = require(path.join(ROOT, 'test/helpers/sized-world.js'));
  const w = mk({size: 160});
  if (overrides) {
    /* 重开一个带覆盖的装具: 直接改 sized-world 不可行——这里用 opts.sources */
  }
  return w;
}
/* 直接用 mkSizedWorld 的 sources 参数重算旧账本 */
const oldW = mkSizedWorld({size: 160, sources: {
  'js/adventure-core.js': execSync('git show ' + BASE + ':js/adventure-core.js',
      {maxBuffer: 64 * 1024 * 1024}).toString('utf8'),
  'js/adventure-k-core.js': execSync('git show ' + BASE + ':js/adventure-k-core.js',
      {maxBuffer: 64 * 1024 * 1024}).toString('utf8'),
}});
const newW = mkSizedWorld({size: 160});
const oldLedger = oldW.run('showroomWorldEditsCompute()');
const newLedger = newW.run('showroomWorldEditsCompute()');
const om = new Map(oldLedger.map((e) => [e[0], e[1]]));
const nm = new Map(newLedger.map((e) => [e[0], e[1]]));
const added = [];
const removed = [];
const changed = [];
for (const [k, v] of nm) {
  if (!om.has(k)) added.push(k + '=' + v);
  else if (om.get(k) !== v) changed.push(k + ':' + om.get(k) + '->' + v);
}
for (const k of om.keys()) if (!nm.has(k)) removed.push(k);
console.log('added(' + added.length + '):', added.join(' '));
console.log('removed(' + removed.length + '):', removed.join(' '));
console.log('changed(' + changed.length + '):', changed.join(' '));
