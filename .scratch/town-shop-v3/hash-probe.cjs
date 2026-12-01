// 探针: 重算 160² town 场景建场 sha256(店面 v3 电影保真改版后的新锁值)
'use strict';
const path = require('node:path');
const ROOT = 'E:/my-craft-demo';
const {mkSizedWorld} = require(path.join(ROOT, 'test/helpers/sized-world.js'));
const w = mkSizedWorld({size: 160});
w.build('town');
console.log('town 160² =', w.hash());
console.log('oob =', JSON.stringify(w.oob()));
/* 店面 v3 实拼抽查(face=west, k1 (dx,dz)→(-dz,dx), 锚 content (110,24,79)):
   砖檐/梁带/巨鸡/眼/冠/柜台各一枚, 供建筑件测试钉值 */
const probes = [
  ['砖檐 dy5', 106, 29, 74], ['红白梁带红格', 106, 28, 76],
  ['西粗柱', 106, 26, 74], ['旧中柱位(让空)', 106, 26, 77],
  ['橱窗玻璃 dy3', 107, 27, 75], ['橱窗玻璃 dy2', 107, 26, 75],
  ['柜台 dy1', 107, 25, 75],
  ['巨鸡西腿', 110, 32, 78], ['巨鸡东腿', 110, 32, 80],
  ['巨鸡身', 110, 33, 79], ['巨鸡头', 109, 35, 79],
  ['巨鸡喙', 108, 35, 79], ['巨鸡西眼', 109, 36, 78], ['巨鸡东眼', 109, 36, 80],
  ['巨鸡冠西', 109, 37, 78], ['巨鸡冠中', 109, 37, 79], ['巨鸡冠东', 109, 37, 80],
];
for (const [name, x, y, z] of probes) {
  console.log(name + ' @(' + x + ',' + y + ',' + z + ') =', w.cell(x, y, z));
}
