/* 环带分段(宿主域算, 与 advForestRing 同式: 到小屋心欧氏距 ≤ R1.dMax 为 R0~R1 疏林段, 其余
   R2~R3 密林段——D1 §2.2 规则 2 / §8 ① 缺省 A 密林) */
function forestDenseFn(w) {
  const hutC = w.run('[ADV_HUT_C.x, ADV_HUT_C.z]');
  const r1Max = w.run('ADV_FOREST.rings.filter(function(r) { return r.id === "R1"; })[0].dMax');
  return (x, z) => Math.hypot(x - hutC[0], z - hutC[1]) > r1Max;
}
/* 树方块 id 集(干 5/98 + 叶 7/99 + 松叶): B_PINE_LEAVES 接线前缺席即不入集(typeof 探针) */
function treeIdSet(w) {
  return new Set([5, 7, 98, 99].concat(w.run('(typeof B_PINE_LEAVES === "number") ? [B_PINE_LEAVES] : []')));
}

test('T-FOR-15 通廊: 四径/外环 band0 地表 +1/+2 零新增树方块; R0~R1 段 band0 高于地表 1 格只许家具、band1 带内零新树干 + 高于 4 格零新增(林缘格豁免); R2~R3 段 band1 密林不钉', () => {
  const oldW = worldFor(480, true);
  const w = worldFor(480, false);
  const a = oldW.cells();
  const b = w.cells();
  /* 〔T-FOR-13 红方裁决修测 2026-12-01〕白名单扩: 48 火把(N-K01 已点灯柱顶格——
     T15 灭灯柱时代柱顶空, K 稿 B.2 家环灯位表 16+2 根已点, 规格权威)与
     65 门上叶(K 稿 G.1 西径终点=畜栏西门, K-01 门件)。t13 申报包络格另行
     豁免(下方循环内), 覆盖风车叶盘 band1 格等地标建筑 */
  const FURN = new Set([4, 14, 82, 8, 9, 17, 19, 36, 37, 54, 60, 79, 48, 65]); /* 圆石/苔石/冷篝火/主题顶+火把+门叶 */
  const PLANT = new Set(w.run('[B_GRASS_TUFT, B_FLOWER_Y, B_FLOWER_W]')); /* 草丛/花: D1 规则 1 照常 */
  const TREE = treeIdSet(w);
  const surf = (x, z) => ADV_GROUND + w.run('advHeightAt(' + x + ',' + z + ')');
  const denseAt = forestDenseFn(w);
  /* 〔D1-impl-2 诊断②〕D1 后 band 0 原判据红榜(北径 215,26,78=7 等)归因: 215 离北径轴 3 格 =
     band 0 边行, 叶来自 band 1(d=4)新树冠(rad 2)的 up 3/4 两层——「band 1 树冠探进 band 0」, 按
     design-lead 口径改断言「中心 ±2 净空两格必须空」。实扫另抓到 (401,25,237)/(402,25,237) up=2
     头高两格(干 (401,239) 在坡下, 排除函数只看干不看冠)——修排除(advForestCrownClear: 冠足印内
     band 0 格净空两格), 本测按整 band 0 钉 +1/+2 零新增树方块(比中心 ±2 严一列, 与修法同宽)。
     草丛/花按规则 1 照常: +1 允许; +2(头高)只许家具或空气; R2~R3 段 up ≥ 3 允许冠叶(林间道);
     R0~R1 段维持原口径(规则 2 通视: band 0 高于地表 1 格起只许家具/清空); R0~R1 段 band 1 改钉
     「带内零新树干(design-lead E-6 口径 ±8 零树干)+ 高于 4 格零新增, 林缘格豁免」——林缘格 = 5×5
     邻域含通廊外格的最外两行/段端末两行, 带外(d ≥ 9 或段端外)新树的冠(rad 2)探入(R1 密度 0.0044 →
     0.010 后贴着走廊外沿), 规则 2 禁的是带内立树; R2~R3 段 band 1 允许树(密林优先), 不钉 */
  /* 四径 band0/band1 矩形(世界 480; 逐段轴) */
  const bands = [
    {name: '北径', kind: 'x', axis: [218, 219], z1: 26, z2: 236},
    {name: '南径r1', kind: 'x', axis: [220, 221], z1: 249, z2: 282},
    {name: '南径r2', kind: 'x', axis: [221, 222], z1: 282, z2: 300},
    {name: '南径r3', kind: 'x', axis: [216, 217], z1: 310, z2: 320},
    {name: '西径r1', kind: 'z', axis: [232, 233], x1: 160, x2: 172},
    {name: '西径r2', kind: 'x', axis: [172, 173], z1: 233, z2: 253},
    {name: '西径r3', kind: 'z', axis: [254, 255], x1: 172, x2: 197},
    {name: '西径r4', kind: 'x', axis: [197, 198], z1: 242, z2: 253},
    {name: '西径r5', kind: 'z', axis: [242, 243], x1: 197, x2: 199},
    {name: '东径', kind: 'z', axis: [234, 235], x1: 253, x2: 470},
    {name: '外环K', kind: 'line', x1: 306, z1: 152, x2: 320, z2: 184, ring: true},
  ];
  const bad0 = []; const bad1 = [];
  let denseCells = 0; let openCells = 0;
  /* 通廊分类走轴表判据本体 advPathCorridorAt(paths-core 单一权威): 原矩形模型把段端外 ±8 的格
     也算进通廊(轴表对超出 lo..hi 的格不算通廊), D1 密度上来后段端外的树被误判——轴表口径不一致, 修 */
  const bandAt = (x, z) => w.run('(function(){ const c = advPathCorridorAt(' + x + ',' + z + ');' +
      ' if (!c) return 99; if (c.kind === "landing") return 98; return c.band; })()');
  /* 林缘格: 5×5 邻域内存在通廊外格(advPathCorridorAt 为 null)——带外/段端外新树的冠(rad 2)
     可达的最外两行, 冠叶探入是森林边缘的固有形态, R0~R1 band1 的「高于 4 格」判据在此豁免 */
  const nearOutside = (x, z) => {
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        if (bandAt(x + dx, z + dz) === 99) return true;
      }
    }
    return false;
  };
  for (const bnd of bands) {
    const xLo = Math.min(bnd.x1 !== undefined ? bnd.x1 : bnd.axis[0], bnd.x2 !== undefined ? bnd.x2 : bnd.axis[1]);
    const xHi = Math.max(bnd.x1 !== undefined ? bnd.x1 : bnd.axis[0], bnd.x2 !== undefined ? bnd.x2 : bnd.axis[1]);
    const zLo = Math.min(bnd.z1 !== undefined ? bnd.z1 : bnd.axis[0], bnd.z2 !== undefined ? bnd.z2 : bnd.axis[1]);
    const zHi = Math.max(bnd.z1 !== undefined ? bnd.z1 : bnd.axis[0], bnd.z2 !== undefined ? bnd.z2 : bnd.axis[1]);
    for (let x = xLo - 8; x <= xHi + 8; x++) {
      for (let z = zLo - 8; z <= zHi + 8; z++) {
        if (x < 0 || z < 0 || x >= w.W || z >= w.D) continue;
        const band = bandAt(x, z);
        if (band > 1) continue;
        const dense = denseAt(x, z);
        if (band === 1 && dense) continue; /* 密林段 band 1: 允许树, 不钉 */
        if (dense) denseCells++; else openCells++;
        const top = surf(x, z);
        /* R0~R1 band1: 带内零新树干(全高) + d≤6 行自 +5 起到 +12 只许家具/清空(d 7/8 行是带外树冠
           探入的林缘行, 不钉); R0~R1 band0 自 +1 起到 +12; R2~R3 只扫 band0 的 +1/+2 两格 */
        const yLo = band === 1 ? top + 1 : top + 1;
        const yEnd = (band === 0 && dense) ? top + 3 : top + 12;
        for (let y = yLo; y < yEnd && y < w.H; y++) {
          const i = y * w.W * w.D + z * w.W + x;
          const FURN13 = t13.inRects(
              t13.footprintRects({x: 160, z: 160}), x, y, z);
          if (FURN13) continue; /* 〔T-FOR-13 红方裁决修测〕申报包络内格豁免: 已点
              灯柱火把/风车叶盘/门上叶等本票申报件(K 稿规格权威落位), 新增有主 */
          /* 〔T-FOR-14 修测批二〕望塔护沿/起飞坪豁免(#31 R-G12 塔顶结构面:
              塔体既有件本在东径 band1 窗内, 护沿/起飞坪是其塔顶延续, 非路径
              家具; T14 申报足迹内规格件, 差分口径见建场① T14 支) */
          if (t14.inRects(t14.footprintRects({x: 160, z: 160}), x, y, z)) continue;
          if (a[i] === b[i]) continue;
          const nb = b[i];
          const up = y - top;
          const isFurn = nb === 0 || FURN.has(nb);
          if (band === 0) {
            const ok = isFurn || (up === 1 && PLANT.has(nb));
            if (!ok) bad0.push(bnd.name + ' ' + x + ',' + y + ',' + z + '=' + nb + '(up' + up + (dense ? ',密林段' : ',疏林段') + ')');
          } else if (nb === 5 || nb === 98) {
            bad1.push(bnd.name + ' 新树干 ' + x + ',' + y + ',' + z + '=' + nb);
          } else if (!isFurn && up >= 5 && !nearOutside(x, z)) {
            bad1.push(bnd.name + ' ' + x + ',' + y + ',' + z + '=' + nb + '(up' + up + ')');
          }
        }
      }
    }
  }
  assert.ok(denseCells > 0 && openCells > 0,
      '两段都有牙(密林段 ' + denseCells + ' 格 / 疏林段 ' + openCells + ' 格)');
  assert.strictEqual(bad0.length, 0,
      '四径/外环 band0 通廊: 地表 +1/+2 零新增树方块(草丛/花照常), R0~R1 段高于地表 1 格起只许家具或让树清空: ' +
      bad0.slice(0, 8).join(' | '));
  assert.strictEqual(bad1.length, 0,
      'R0~R1 段 band1(4~8 格): 带内零新树干, 内三行(4~6)高于 4 格只许让树清空(规则 2 通视): ' + bad1.slice(0, 8).join(' | '));
});
