/* 变异自证工具: 在 demo-lod.js 升档条件中摘除/恢复 demoLodMeshes.has 排除项
   用法: node mutate-up.js remove|restore */
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', '..', 'js', 'demo-lod.js');
const src = fs.readFileSync(file, 'utf8');
const withOut = '!chunkMeshes.has(k) && !demoLodQueued.has(k) &&';
const withIn = '!chunkMeshes.has(k) && !demoLodMeshes.has(k) && !demoLodQueued.has(k) &&';
const mode = process.argv[2];
let out;
if (mode === 'remove') {
  if (!src.includes(withIn)) { console.log('MUTATION TARGET NOT PRESENT (already removed)'); process.exit(2); }
  out = src.replace(withIn, withOut);
} else if (mode === 'restore') {
  if (!src.includes(withOut)) { console.log('REMOVED FORM NOT FOUND (already restored?)'); process.exit(2); }
  out = src.replace(withOut, withIn);
} else { console.log('usage: node mutate-up.js remove|restore'); process.exit(1); }
fs.writeFileSync(file, out, 'utf8');
/* 读回校验 */
const back = fs.readFileSync(file, 'utf8');
if (mode === 'remove' && back.includes(withIn)) { console.log('WRITEBACK VERIFY FAILED'); process.exit(1); }
if (mode === 'restore' && !back.includes(withIn)) { console.log('WRITEBACK VERIFY FAILED'); process.exit(1); }
console.log('OK ' + mode + ': demoLodMeshes.has exclusion ' + (mode === 'remove' ? 'removed (mutated)' : 'restored'));
