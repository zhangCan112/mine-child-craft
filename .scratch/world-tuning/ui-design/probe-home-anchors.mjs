// 设计探针(只读,非交付物): U9 样例场景选址用——home 图出生小屋周边的
// 树位/地形起伏/方块构成的地面真值。装载真引擎件(与审计探针附录 A 同一
// 装载序),不写任何仓库文件,只向 stdout 打印。
// 用法: node .scratch/world-tuning/ui-design/probe-home-anchors.mjs
// 文件名避开 *.test.js / test- 前缀 / test/ 目录(node --test 不收)。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const FILES = ['js/config.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/light-core.js', 'js/updraft-core.js',
  'js/voxel.js', 'js/cascade-core.js', 'js/fluid-core.js', 'js/mesh-core.js', 'js/texture-atlas.js', 'js/scene-kit.js',
  'js/prefab-kit.js', 'js/drops.js', 'js/items-core.js', 'js/inventory-core.js', 'js/craft-core.js',
  'js/adventure-spawn-core.js', 'js/adventure-core.js', 'js/adventure-maps-core.js'];

const ctx = vm.createContext({console: {log() {}, warn() {}, error(e) { throw e; }}, performance});
for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, {filename: f});
const run = (s) => vm.runInContext(s, ctx);

run('advBuildWorld()');

// 1) 树位: 距小屋中心最近的若干棵(含干高与扎根高度)
const trees = run(`(()=>{
  const c = ADV_HUT_C; const out = [];
  for (const t of advTreeSpots()) {
    const d = Math.hypot(t.x - c.x, t.z - c.z);
    if (d > 46) continue;
    out.push({x: t.x, z: t.z, d: +d.toFixed(1), trunk: skTrunkH(t.x, t.z, undefined), y: ADV_GROUND + advHeightAt(t.x, t.z) + 1});
  }
  out.sort((a, b) => a.d - b.d); return out; })()`);
console.log('== 树位(距小屋中心 <=46 格) ==');
for (const t of trees) console.log(JSON.stringify(t));

// 2) 高度场: 小屋周边逐格相对高度(找起伏起点)
console.log('== 高度场 advHeightAt(相对 ADV_GROUND=24), x 28..100 step 2, z 40..116 step 2 ==');
const X0 = 28; const X1 = 100; const Z0 = 40; const Z1 = 116; const SX = 2; const SZ = 2;
let head = '      ';
for (let x = X0; x <= X1; x += SX) head += String(x).padStart(3);
console.log(head);
for (let z = Z0; z <= Z1; z += SZ) {
  let row = 'z' + String(z).padStart(4) + ' ';
  for (let x = X0; x <= X1; x += SX) {
    const h = run(`advHeightAt(${x}, ${z})`);
    row += (h === 0 ? ' .' : String(h).padStart(2) + (h < 0 ? '' : ' ')).slice(0, 3).padStart(3);
  }
  console.log(row);
}

// 3) 小屋周边方块构成(x 54..70, z 70..92, y 24..34)
console.log('== 方块构成 x54..70 z70..92 y24..34 ==');
const comp = run(`(()=>{
  const m = new Map();
  for (let x = 54; x <= 70; x++) for (let z = 70; z <= 92; z++) for (let y = 24; y <= 34; y++) {
    const id = getBlock(x, y, z); if (!id) continue;
    m.set(id, (m.get(id) || 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([id, n]) => id + ':' + BLOCKS[id].name + 'x' + n); })()`);
console.log(comp.join(' | '));

// 4) 小屋立面切片(北墙 z=78, x 57..65, y 24..29)与东侧俯视占用
console.log('== 北墙 z=78 切片(x57..65, y24..29; 行=y 降序) ==');
for (let y = 29; y >= 24; y--) {
  let row = 'y' + y + ' ';
  for (let x = 57; x <= 65; x++) row += String(run(`getBlock(${x}, ${y}, 78)`)).padStart(3);
  console.log(row);
}
console.log('== 小屋东西剖面 z=81(x56..66, y24..29) ==');
for (let y = 29; y >= 24; y--) {
  let row = 'y' + y + ' ';
  for (let x = 56; x <= 66; x++) row += String(run(`getBlock(${x}, ${y}, 81)`)).padStart(3);
  console.log(row);
}

// 5) 最近一棵树的体素轮廓(用于细件重做对照)
if (trees.length) {
  const t = trees[0];
  console.log(`== 最近树 (${t.x},${t.z}) 剖面 z=${t.z}, x ${t.x - 3}..${t.x + 3}, y ${t.y - 1}..${t.y + t.trunk + 1} ==`);
  for (let y = t.y + t.trunk + 1; y >= t.y - 1; y--) {
    let row = 'y' + String(y).padStart(3) + ' ';
    for (let x = t.x - 3; x <= t.x + 3; x++) row += String(run(`getBlock(${x}, ${y}, ${t.z})`)).padStart(3);
    console.log(row);
  }
}
