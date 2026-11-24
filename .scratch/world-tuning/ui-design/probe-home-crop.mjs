// 设计探针(只读,非交付物): U9 样例裁片 [48,80)x[64,96) 的俯视占用图与
// 出生点前向剖面——选址、走查机位、逐物件对比矩阵的地面真值。
// 装载真引擎件(与审计探针附录 A 同一装载序),不写任何仓库文件。
// 用法: node .scratch/world-tuning/ui-design/probe-home-crop.mjs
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
const get = (x, y, z) => run(`getBlock(${x}, ${y}, ${z})`);

run('advBuildWorld()');

const MAP = {1: '.', 2: 'd', 3: 'S', 4: 'c', 5: 'L', 6: '#', 7: 'T', 8: 's', 24: '~', 40: ',', 41: 'F', 45: 'W', 61: 'y', 62: 'w', 76: 'P'};
const ch = (id) => (id ? (MAP[id] || String(id % 10)) : ' ');

let head = '     ';
for (let x = 48; x < 80; x++) head += String(x % 10);
console.log('== 裁片 x48..79 z64..95: 每列画地上最高的首件(y25..34 自下而上首个非空); 全空画地面 y24 ==');
console.log('   图例: .=草 d=泥 c=圆石 L=原木 #=木板 T=树叶 F=耕地 W=熟麦 ,=草丛 y=蒲公英 w=雏菊 P=南瓜');
console.log(head);
for (let z = 64; z < 96; z++) {
  let row = 'z' + String(z).padStart(3) + ' ';
  for (let x = 48; x < 80; x++) {
    let c = null;
    for (let y = 25; y <= 34; y++) { const id = get(x, y, z); if (id) { c = ch(id); break; } }
    row += c || ch(get(x, 24, z));
  }
  console.log(row);
}

console.log('== 小屋北侧 x=61..62 列向北剖面 z77..64 (y32..24; 每格 2 字符) ==');
for (const x of [61, 62]) {
  console.log('-- x=' + x);
  let h = '     ';
  for (let z = 77; z >= 64; z--) h += String(z % 100).padStart(2);
  console.log(h);
  for (let y = 32; y >= 24; y--) {
    let row = 'y' + String(y).padStart(3) + ' ';
    for (let z = 77; z >= 64; z--) row += ch(get(x, y, z)).padStart(2);
    console.log(row);
  }
}

console.log('hut', JSON.stringify(run('ADV_HUT')), 'center', JSON.stringify(run('ADV_HUT_C')),
  'spawn', JSON.stringify(run('ADV_SPAWN')), 'farm', JSON.stringify(run('ADV_FARM')),
  'pen', JSON.stringify(run('ADV_PEN')), 'plaza', JSON.stringify(run('ADV_GATE_PLAZA')));

// 样例裁片内逐树实测(干高/冠层半径), 供矩阵引用
const spots = run('advTreeSpots().filter((t) => t.x >= 48 && t.x < 80 && t.z >= 64 && t.z < 96)');
console.log('== 裁片内树位 ==');
for (const t of spots) {
  const trunk = run(`skTrunkH(${t.x}, ${t.z}, undefined)`);
  let leaf = 0;
  for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) for (let y = 25; y <= 32; y++) if (get(t.x + dx, y, t.z + dz) === 7) leaf++;
  console.log(JSON.stringify({x: t.x, z: t.z, trunk, leafCells: leaf}));
}
// 裁片内方块计数(全部 y)
const comp = new Map();
for (let x = 48; x < 80; x++) for (let z = 64; z < 96; z++) for (let y = 0; y <= 40; y++) {
  const id = get(x, y, z); if (id) comp.set(id, (comp.get(id) || 0) + 1);
}
console.log('== 裁片方块计数(全高) ==');
console.log([...comp.entries()].sort((a, b) => b[1] - a[1]).map(([id, n]) => id + ':' + run(`BLOCKS[${id}].name`) + 'x' + n).join(' | '));
