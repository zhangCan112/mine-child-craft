'use strict';
/* T-FOR-13 冲突实测: 风车塔基 vs 风车支径 diag 落位序两态模拟(只读结论) */
const {mkSizedWorld} = require('../test/helpers/sized-world.js');

function simulate(size, windmillFirst) {
  const w = mkSizedWorld({size});
  /* 建场序模拟: 压平行 + 风车 + advBuildPaths 按两种序 */
  w.run('ADV_FLATS.push({cx: 72 + ADV_O.x, cz: 95 + ADV_O.z, r: 10})');
  if (windmillFirst) {
    w.run('PrefabKit.place("windmill-tower", 72 + ADV_O.x, 24, 95 + ADV_O.z)');
    w.run('advBuildPaths()');
  } else {
    w.run('advBuildPaths()');
    w.run('PrefabKit.place("windmill-tower", 72 + ADV_O.x, 24, 95 + ADV_O.z)');
  }
  return w;
}

for (const size of [160, 480]) {
  for (const first of [true, false]) {
    const w = simulate(size, first);
    const o = w.run('ADV_O');
    /* 复算 diag 理想线(test 同式) */
    const ax = 77 + o.x; const az = 88 + o.z; const bx = 72 + o.x; const bz = 98 + o.z;
    const steps = Math.max(Math.abs(bx - ax), Math.abs(bz - az));
    const cell = (x, y, z) => w.cell(x, y, z);
    const s = (x, z) => 24 + w.run('advHeightAt(' + x + ',' + z + ')');
    const hasBedNear = (x, z) => {
      for (let ix = x - 1; ix <= x + 1; ix++) {
        for (let iz = z - 1; iz <= z + 1; iz++) {
          if (ix < 0 || iz < 0 || ix >= w.W || iz >= w.D) continue;
          if (cell(ix, s(ix, iz), iz) === 4) return true;
        }
      }
      return false;
    };
    let miss = [];
    let baseBad = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = Math.round(ax + (bx - ax) * t);
      const pz = Math.round(az + (bz - az) * t);
      if (!hasBedNear(px, pz)) miss.push(px + ',' + pz);
    }
    /* K03-a 塔基 6x6=13 断言面 */
    for (let x = 69 + o.x; x <= 74 + o.x; x++) {
      for (let z = 92 + o.z; z <= 97 + o.z; z++) {
        if (cell(x, 24, z) !== 13) baseBad.push(x + ',' + z + '=' + cell(x, 24, z));
      }
    }
    console.log(size + '² windmillFirst=' + first +
      ' | K03a 塔基不符格=' + (baseBad.length ? baseBad.join(' ') : '0(全13)') +
      ' | 支径断档样本=' + (miss.length ? miss.join(' ') : '0'));
  }
}
