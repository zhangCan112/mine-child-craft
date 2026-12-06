/* D1 施工探针(不入库): 盐 7002(密度掷点) 与 7003(树种掷点) 的联合分布——查相关性 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ctx = vm.createContext({WORLD_W: 160, WORLD_D: 160, WORLD_H: 48, console});
for (const f of ['config.js', 'shape-core.js', 'voxel.js', 'scene-kit.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'js', f), 'utf8'), ctx, {filename: f});
}
const r = vm.runInContext(`(function(){
  const out = {};
  for (let s3 = 7001; s3 <= 7006; s3++) {
    if (s3 === 7002) continue;
    let n = 0; const hist = new Array(10).fill(0); let planted = 0; const sp = {oak: 0, birch: 0, pine: 0};
    for (let x = 0; x < 480; x++) for (let z = 0; z < 480; z++) {
      const a = SceneKit.rand(x, z, 7002); const b = SceneKit.rand(x, z, s3);
      hist[Math.floor(b * 10)]++;
      if (a < 0.012) { planted++; const s = b; if (s < 0.4) sp.oak++; else if (s < 0.7) sp.birch++; else sp.pine++; }
    }
    /* 相关系数 */
    let ma = 0, mb = 0, cnt = 0; const N = 480 * 480;
    for (let x = 0; x < 480; x += 3) for (let z = 0; z < 480; z += 3) { ma += SceneKit.rand(x, z, 7002); mb += SceneKit.rand(x, z, s3); cnt++; }
    ma /= cnt; mb /= cnt; let sab = 0, saa = 0, sbb = 0;
    for (let x = 0; x < 480; x += 3) for (let z = 0; z < 480; z += 3) { const a = SceneKit.rand(x, z, 7002) - ma; const b = SceneKit.rand(x, z, s3) - mb; sab += a * b; saa += a * a; sbb += b * b; }
    out[s3] = {corr: (sab / Math.sqrt(saa * sbb)).toFixed(4), hist, planted, speciesIfPlanted: sp};
  }
  return out; })()`, ctx);
console.log(JSON.stringify(r, null, 1));
