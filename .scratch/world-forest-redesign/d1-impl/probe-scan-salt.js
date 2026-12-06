/* D1 施工探针(不入库): 扫盐——找与密度掷点 7002 低尾条件分布最接近均匀的树种盐 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ctx = vm.createContext({WORLD_W: 160, WORLD_D: 160, WORLD_H: 48, console});
for (const f of ['config.js', 'shape-core.js', 'voxel.js', 'scene-kit.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'js', f), 'utf8'), ctx, {filename: f});
}
const r = vm.runInContext(`(function(){
  const W = 480, D = 480;
  const dens = new Float32Array(W * D);
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) dens[x * D + z] = SceneKit.rand(x, z, 7002);
  const P = 0.012;
  const out = [];
  for (let salt = 7003; salt < 7400; salt++) {
    /* 四象限 × 三种子桶 */
    const cnt = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
      if (dens[x * D + z] >= P) continue;
      const b = SceneKit.rand(x, z, salt);
      const q = (x >= 240 ? 1 : 0) + (z >= 240 ? 2 : 0);
      cnt[q][b < 0.4 ? 0 : (b < 0.7 ? 1 : 2)]++;
    }
    let dev = 0; const tot = [0, 0, 0]; let n = 0;
    for (let q = 0; q < 4; q++) {
      const s = cnt[q][0] + cnt[q][1] + cnt[q][2]; n += s;
      for (let k = 0; k < 3; k++) { tot[k] += cnt[q][k]; }
      dev += Math.pow(cnt[q][0] / s - 0.4, 2) + Math.pow(cnt[q][1] / s - 0.3, 2) + Math.pow(cnt[q][2] / s - 0.3, 2);
    }
    out.push({salt, dev: +dev.toFixed(5), frac: tot.map((v) => +(v / n).toFixed(3))});
  }
  out.sort((a, b) => a.dev - b.dev);
  return {best: out.slice(0, 12), worst: out.slice(-3), s7003: out.find((o) => o.salt === 7003)};
})()`, ctx);
console.log(JSON.stringify(r, null, 1));
