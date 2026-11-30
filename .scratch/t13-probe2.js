'use strict';
/* T-FOR-13 施工探针 2: 家区周边现状树位清单与冠幅覆盖(只读) */
const {mkSizedWorld} = require('../test/helpers/sized-world.js');
const t13 = require('../test/helpers/t13-spec-tables.js');

const w = mkSizedWorld({size: 160});
w.build('home');
const spots = w.run('advTreeSpots()');
console.log('全图树数=' + spots.length);
/* SceneKit.tree 冠幅: 树干 (x,y,z) 起立 4~5 高, 冠 5x5(y+3..y+5 层)。
   列出家区足迹包络 x[35,96] z[52,110] ±2 冠内所有树 */
for (const s of spots) {
  if (s.x >= 33 && s.x <= 98 && s.z >= 50 && s.z <= 112) {
    console.log('树 (' + s.x + ',' + s.z + ') r=' + s.r.toFixed(4));
  }
}
console.log('== 逐一核对: 树冠 5x5 (x±2,z±2) 是否触新件格 ==');
/* 新件格集(内容): 灯柱 18 + 小径链 PATH_A + 东畦水路 + 西畦 + 风车叶盘投影 +
   路标石 SW(76,89) + 稻草人(68,89) + 鸡窝(51..52,88..89) */
const pieces = [];
for (const l of t13.LAMPS_LIT.concat(t13.LAMPS_PLAZA)) pieces.push([l.x, l.z]);
for (const p of t13.LIGHT_PATHS) for (const c of p.cells) pieces.push(c);
const ep = t13.EAST_PLOT;
for (let x = ep.x1; x <= ep.x2 + 1; x++) for (let z = ep.z1; z <= ep.z2; z++) pieces.push([x, z]);
const wp = t13.WEST_PLOT;
for (let x = wp.x1; x <= wp.x2; x++) for (let z = wp.z1; z <= wp.z2; z++) pieces.push([x, z]);
for (let x = t13.WINDMILL.base.x1; x <= 76; x++) for (let z = t13.WINDMILL.base.z1; z <= t13.WINDMILL.base.z2; z++) pieces.push([x, z]);
pieces.push([t13.SIGN_SW.x, t13.SIGN_SW.z], [t13.SCARECROW.x, t13.SCARECROW.z],
    [t13.HENCOOP.x, t13.HENCOOP.z], [t13.HENCOOP.x + 1, t13.HENCOOP.z],
    [t13.HENCOOP.x, t13.HENCOOP.z + 1], [t13.HENCOOP.x + 1, t13.HENCOOP.z + 1]);
const pset = new Set(pieces.map((p) => p[0] + ',' + p[1]));
for (const s of spots) {
  const hit = [];
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      if (pset.has((s.x + dx) + ',' + (s.z + dz))) hit.push((s.x + dx) + ',' + (s.z + dz));
    }
  }
  if (hit.length) console.log('冲突树 (' + s.x + ',' + s.z + ') 冠触: ' + hit.join(' '));
}
console.log('== 树冠 vs 两棵核心橡树保护确认 ==');
for (const s of spots) {
  if ((s.x === 77 && s.z === 91) || (s.x === 82 && s.z === 89)) console.log('核心橡树在册 (' + s.x + ',' + s.z + ')');
}
