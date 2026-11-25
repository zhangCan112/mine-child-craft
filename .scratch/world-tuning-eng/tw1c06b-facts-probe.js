'use strict';
/* W1c-06b 检查点事实核探针(经理令 (3)(4) 证据落库, 随卡入库 .scratch/world-tuning-eng/):
   (3) 回家落点: 双尺寸建 home, 四门 advPortalExit 落点格地表顶 vs 脚格(埋几格)
       + 西门沿边 ±24 扫描(达标=脚+头格空, 平=地表顶恰为 ADV_GROUND);
   (4) 主路缺口: 160² home 逐格扫 z74/75 两行圆石(id 4)缺格集合(票面 46 vs 设计线 40 口径对账)。
   判据口径: 玩家脚 y = ADV_GROUND+1 = 25; 地表顶 = 列内最高实心格 y。
   埋 = 顶 ≥ 25(脚格实心); 平 = 顶 = 24(脚正踩地面)。 */
const path = require('path');
const ROOT = path.join(__dirname, '..', '..'); /* 仓库根(.scratch/world-tuning-eng/ 上溯两级) */
const {mkSizedWorld} = require(path.join(ROOT, 'test/helpers/sized-world.js'));

function probe(size) {
  const w = mkSizedWorld({size});
  w.build('home');
  const o = (size - 160) / 2;
  const gates = w.run('ADV_EDGE_GEOM.homeGates');
  const g = 24; /* ADV_GROUND(160 基准; 全域恒定) */
  const cells = w.cells(); const W = size; const D = size;
  const top = (x, z) => { for (let y = 47; y >= 0; y--) if (cells[(y * D + z) * W + x]) return y; return 0; };
  const idAt = (x, y, z) => cells[(y * D + z) * W + x];
  /* advPortalExit(x,y,z,yaw) = {x − sin(yaw)·2.5, z − cos(yaw)·2.5}(js/modes/adventure.js
     进门记账消费; y 原样传递不贴地); 门面朝图内, 内推方向按 face 定轴 */
  const inner = {north: [0, 2.5], south: [0, -2.5], west: [2.5, 0], east: [-2.5, 0]};
  console.log('=== size', size, 'o=' + o, 'ADV_GROUND=' + g, '===');
  for (const face of ['north', 'south', 'west', 'east']) {
    const gt = gates[face];
    if (!gt) { console.log(face, ': 无门'); continue; }
    const [dx, dz] = inner[face];
    const ex = Math.round(gt.px + dx); const ez = Math.round(gt.pz + dz);
    const t = top(ex, ez);
    console.log(face, 'gate(px=' + gt.px + ',pz=' + gt.pz + ')',
        'exit(' + ex + ',' + ez + ') 顶y=' + t, '脚y=' + (g + 1),
        '埋=' + Math.max(0, t - g), '脚格id=' + idAt(ex, g + 1, ez), '头顶id=' + idAt(ex, g + 2, ez));
  }
  const wm = gates.west;
  let ok = 0; let flat = 0; const bad = [];
  for (let dz = -24; dz <= 24; dz++) {
    const ex = Math.round(wm.px + 2.5); const ez = wm.pz + dz;
    const t = top(ex, ez);
    if (idAt(ex, g + 1, ez) === 0 && idAt(ex, g + 2, ez) === 0) ok++;
    if (t === g) flat++;
    if (t > g) bad.push(dz + ':顶' + t);
  }
  console.log('west 沿边 ±24: 达标(脚+头格空)=' + ok + '/49', '平(顶=ground)=' + flat, '埋位=' + bad.join(','));
}

function gapScan() {
  const w = mkSizedWorld({size: 160});
  w.build('home');
  const cells = w.cells();
  const hasCobble = (x, z) => { for (let y = 0; y < 48; y++) if (cells[(y * 160 + z) * 160 + x] === 4) return true; return false; };
  for (const z of [74, 75]) {
    const miss = [];
    for (let x = 100; x <= 160; x++) if (!hasCobble(x, z)) miss.push(x);
    console.log('160² z=' + z + ' 行 x∈[100,160) 缺圆石 ' + miss.length + ' 格:',
        miss[0] + '..' + miss[miss.length - 1]);
  }
  const both = [];
  for (let x = 100; x <= 160; x++) if (!hasCobble(x, 74) && !hasCobble(x, 75)) both.push(x);
  console.log('两行全缺列: ' + both.length + ' 列', both[0] + '..' + both[both.length - 1]);
  /* 设计线 40 口径核对: z75 行 x∈[108,147] 全缺格数 */
  let n40 = 0;
  for (let x = 108; x <= 147; x++) if (!hasCobble(x, 75)) n40++;
  console.log('z75 行 x∈[108,147] 缺格数(设计线 40 口径):', n40);
}
probe(320);
probe(480);
gapScan();
console.log('probe done');
