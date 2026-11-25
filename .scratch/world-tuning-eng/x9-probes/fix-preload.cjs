'use strict';
/* node --test 预载钩: 把修复实验补丁套在「内存里的 js/voxel.js 源码串」上,
   让既有单测原样跑在实验变体上(不改磁盘文件)。
   用法: $env:X9_FIX='A'; node --require ./.scratch/world-tuning-eng/x9-probes/fix-preload.cjs --test test/voxel.test.js */
const fs = require('node:fs');
const {applyFix} = require('./fix-patch.cjs');

const name = process.env.X9_FIX || '';
if (!name) throw new Error('X9_FIX 未设(A/B/C)');
const orig = fs.readFileSync;
let hits = 0;
fs.readFileSync = function (p, ...rest) {
  const r = orig.call(fs, p, ...rest);
  if (typeof p === 'string' && /[\\/]js[\\/]voxel\.js$/.test(p) && typeof r === 'string') {
    hits++;
    return applyFix(r, name);
  }
  return r;
};
process.on('exit', () => {
  process.stderr.write('[fix-preload] X9_FIX=' + name + ' voxel.js 源码内存补丁命中 ' + hits + ' 次\n');
});
