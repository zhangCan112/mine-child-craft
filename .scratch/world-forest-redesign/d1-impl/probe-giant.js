/* D1 施工探针(不入库): 指定簇巨树落位与周边地形(查台阶链断因) */
'use strict';
const path = require('node:path');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));
const ids = process.argv.slice(2);
const w = mkSizedWorld({size: 480});
w.build('home');
const o = w.run('ADV_O');
const groves = w.run('JSON.parse(JSON.stringify(ADV_GROVES))');
for (const g of groves) {
  if (ids.length && ids.indexOf(g.id) < 0) continue;
  const gx = g.cx + o.x; const gz = g.cz + o.z;
  /* 找巨树: 盘内干列高 >=10 的 2x2 */
  let gt = null;
  for (let x = gx - g.r; x <= gx + g.r && !gt; x++) for (let z = gz - g.r; z <= gz + g.r && !gt; z++) {
    for (let y = 18; y <= 40; y++) {
      const b = w.cell(x, y, z);
      if (b !== 5 && b !== 98) continue;
      const bl = w.cell(x, y - 1, z);
      if (bl === 5 || bl === 98) continue;
      let h = 0;
      while (w.cell(x, y + h, z) === b) h++;
      if (h >= 10 && w.cell(x + 1, y, z) === b && w.cell(x, y, z + 1) === b && w.cell(x + 1, y, z + 1) === b) {
        gt = {x, y, z, h, id: b};
      }
      break;
    }
  }
  if (!gt) {
    console.log(g.id, 'no giant');
    continue;
  }
  /* 周边地形高度矩阵 7x7(advHeightAt) 与 巨树基 y */
  const rows = [];
  for (let dz = -3; dz <= 4; dz++) {
    const row = [];
    for (let dx = -3; dx <= 4; dx++) {
      const hv = w.run('advHeightAt(' + (gt.x + dx) + ',' + (gt.z + dz) + ')');
      row.push((gt.x + dx === gt.x && gt.z + dz === gt.z ? '[' : ' ') + String(hv).padStart(2) + (gt.x + dx === gt.x + 1 && gt.z + dz === gt.z + 1 ? ']' : ' '));
    }
    rows.push(row.join(''));
  }
  console.log(g.id, 'giant at', gt.x, gt.z, 'base y', gt.y, 'id', gt.id, 'd from center', Math.hypot(gt.x - gx, gt.z - gz).toFixed(1), 'ring', w.run('advForestRing(' + gx + ',' + gz + ').id'));
  console.log(rows.map((r, i) => ('' + (gt.z - 3 + i)).padStart(3) + ' ' + r).join('\n'));
  /* 阶梯格: 干基+1 起每层 (2,1)/(1,2) 交替——逐层读格值 */
  const cyc = [[2, 1], [1, 2]];
  const chain = [];
  for (let i = 0; i < 9; i++) {
    const ly = gt.y + 1 + i;
    const [dx, dz] = cyc[i % 2];
    chain.push('y' + ly + '(' + dx + ',' + dz + ')=' + w.cell(gt.x + dx, ly, gt.z + dz));
  }
  console.log(chain.join(' '));
}
