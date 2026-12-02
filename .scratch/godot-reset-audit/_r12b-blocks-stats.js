// 临时统计脚本（审计用，可删）：vm 装载 config.js 统计 BLOCKS 与旗标
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.resolve(__dirname, '..', '..');
const src = fs.readFileSync(path.join(root, 'js', 'config.js'), 'utf8') +
  '\n;this.__out = { BLOCKS: typeof BLOCKS !== "undefined" ? BLOCKS : null };';
const ctx = { IS_TOUCH: false, DEV: false, location: { search: '' }, console, Math, parseInt, parseFloat };
vm.createContext(ctx);
try { vm.runInContext(src, ctx); } catch (e) { console.log('ERR', e.message); }
const B = ctx.__out && ctx.__out.BLOCKS;
if (!B) { console.log('no BLOCKS'); process.exit(0); }
const ids = Object.keys(B).map(Number).filter((n) => !isNaN(n)).sort((a, b) => a - b);
console.log('BLOCKS count=', ids.length, 'min=', ids[0], 'max=', ids[ids.length - 1]);
console.log('ids=', ids.join(','));
const gaps = [];
for (let i = 1; i <= ids[ids.length - 1]; i++) if (!B[i]) gaps.push(i);
console.log('gaps(1..max)=', gaps.join(','));
const flags = new Set();
for (const k of ids) for (const f of Object.keys(B[k])) flags.add(f);
console.log('flag count=', flags.size);
console.log([...flags].sort().join(','));
