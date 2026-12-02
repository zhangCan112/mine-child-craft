'use strict';
/* 边缘几何专题测试(world-tuning · T-W1) — 对应模块 js/adventure-core.js(判据层)
   与 js/adventure-maps-core.js(门表派生)。命名偏差登记: 专题文件跨两模块,
   conventions §1.9 同名镜像不适用(先例 world-rings.test.js)。尺寸维度断言走
   test/helpers/sized-world.js 装具(独立 vm 源码装载——require 缓存一进程一
   尺寸; 产物跨 vm 域 JSON 往返)。判据行全部纯函数不建场, 单测轻快。
   BUG-1 断言行 B3–B11(架构 §2.8 表; B1/B2 地表行归 W1-03/W1-04 带卡):
   在 (320,320)/(480,480) 先 AssertionError 红, 转绿后即 BUG-1 修复的用例。
   160² 行是回归锚(绿→绿, 现值锁定)。 */

const test = require('node:test');
const assert = require('node:assert');
const {mkSizedWorld} = require('./helpers/sized-world.js');

/* 尺寸句柄: w.run(src) 表达式在对应尺寸 vm 域求值(JSON 往返回宿主域) */
function sized(size) {
  const w = mkSizedWorld({size});
  return {W: w.W, D: w.D, w};
}

/* ============ BUG-1 判据行 B3–B11(320² 实测对照=审计 §1.2 探针表的 320² 列;
   480² 同法取点) — 每行独立 test, 红必须是 AssertionError(判据滞留≠接口缺席) ============ */

for (const S of [320, 480]) {
  const o = (S - 160) / 2; /* 内容偏移(16 倍数边长恒 8 的倍数) */

  test('W1-02 B3 南门离南缘(' + S + '²): (D−1)−south.pz === 31(滞留红 ' + (S - 129) + ')', () => {
    const {w} = sized(S);
    assert.strictEqual(w.run('(WORLD_D - 1) - ADV_HOME_EDGE_GATES.south.pz'), 31,
        '南门离南缘 31 格(离边距离不变, 重锚规则)');
  });

  test('W1-02 B4 东门离东缘(' + S + '²): (W−1)−east.px === 2.5(滞留红 ' + (S - 157.5) + ')', () => {
    const {w} = sized(S);
    assert.strictEqual(w.run('(WORLD_W - 1) - ADV_HOME_EDGE_GATES.east.px'), 2.5,
        '东门离东缘 2.5 格(虚拟门面贴栅栏线)');
  });

  test('W1-02 B5 东触发线(' + S + '²): advEdgeTransitDirAt(W−3, 74+o) === "east"', () => {
    const {w} = sized(S);
    assert.strictEqual(w.run('advEdgeTransitDirAt(WORLD_W - 3, ' + (74 + o) + ')'), 'east',
        '新东缘主径带内触发(滞留时该点落在旧绝对带外=null)');
  });

  test('W1-02 B6 南回家落点(' + S + '²): advMapArriveAt(advHomeArriveGate("desert")) 随门重锚', () => {
    const {w, D} = sized(S);
    const got = w.run('advMapArriveAt(advHomeArriveGate("desert"))');
    assert.deepStrictEqual(got, {x: 56.5 + o, z: D - 34, y: 25, yaw: Math.PI},
        '南门内侧落点(56.5+o, D−34) 面朝北; 滞留时落旧 128 时代锚');
  });

  test('W1-02 B7 树禁区(' + S + '²): advTreeBlocked(W/2+40, D/2) === false(滞留红 true)', () => {
    const {w} = sized(S);
    assert.strictEqual(w.run('advTreeBlocked(WORLD_W / 2 + 40, WORLD_D / 2)'), false,
        '内容坐标 (120,80) 非带区(滞留时 z≥128 绝对值误拦新区)');
  });

  test('W1-02 B8 引导区负例(' + S + '²): advEdgeHintAt(W/2, 150) === null(滞留红 "south")', () => {
    const {w} = sized(S);
    assert.strictEqual(w.run('advEdgeHintAt(WORLD_W / 2, 150)'), null,
        '腹地格不进南引导区(滞留时 z≥140 绝对值误报)');
  });

  test('W1-02 B9 禁放(' + S + '²): advEdgeProtectedZone(W/2, D−14) === true(滞留红 false)', () => {
    const {w} = sized(S);
    assert.strictEqual(w.run('advEdgeProtectedZone(WORLD_W / 2, WORLD_D - 14)'), true,
        '新南缘沙丘脊列禁放(d∈[12,15] 跟随; 滞留时旧 z144..147 拦不到新区)');
  });

  test('W1-02 B10 不可挖(' + S + '²): advEdgeProtectedAt(栅栏线, y0, 80+o) === true(滞留红 false)', () => {
    const {w} = sized(S);
    assert.strictEqual(w.run('advEdgeProtectedAt(WORLD_W - 3, ADV_GROUND + advHeightAt(WORLD_W - 3, ' +
        (80 + o) + ') + 1, ' + (80 + o) + ')'), true,
    '东栅栏中段矮墙 y0 在保(滞留时 x===157 绝对值判不到新栅栏线)');
  });

  test('W1-02 B11 主题带负例(' + S + '²): advEdgeThemeAt(W/2, 150) === null(滞留红 "desert")', () => {
    const {w} = sized(S);
    assert.strictEqual(w.run('advEdgeThemeAt(WORLD_W / 2, 150)'), null,
        '腹地格无带主题(滞留时 z≥128 绝对值误判沙漠带)');
  });
}

/* ============ 160² 回归锚: 同一判据行在默认尺寸逐值=现网(绿→绿) ============ */

test('W1-02 160² 回归: B3–B11 现值锁定(门离缘/触发线/落点/判据抽样)', () => {
  const {w} = sized(160);
  assert.strictEqual(w.run('(WORLD_D - 1) - ADV_HOME_EDGE_GATES.south.pz'), 31, 'B3@160 南门离南缘 31');
  assert.strictEqual(w.run('(WORLD_W - 1) - ADV_HOME_EDGE_GATES.east.px'), 2.5, 'B4@160 东门离东缘 2.5');
  assert.strictEqual(w.run('advEdgeTransitDirAt(WORLD_W - 3, 74)'), 'east', 'B5@160 东触发线');
  assert.deepStrictEqual(w.run('advMapArriveAt(advHomeArriveGate("desert"))'),
      {x: 56.5, z: 126, y: 25, yaw: Math.PI}, 'B6@160 南回家落点 (56.5,126)');
  assert.strictEqual(w.run('advTreeBlocked(WORLD_W / 2 + 40, WORLD_D / 2)'), false, 'B7@160 (120,80) 不挡树');
  assert.strictEqual(w.run('advEdgeHintAt(WORLD_W / 2, 150)'), 'south', 'B8@160 (80,150) 在南引导区(该点 160² 在南带内)');
  assert.strictEqual(w.run('advEdgeProtectedZone(WORLD_W / 2, WORLD_D - 14)'), true, 'B9@160 z146 在脊列禁放');
  assert.strictEqual(w.run('advEdgeProtectedAt(WORLD_W - 3, ADV_GROUND + advHeightAt(WORLD_W - 3, 80) + 1, 80)'),
      true, 'B10@160 栅栏中段 y0 在保');
  assert.strictEqual(w.run('advEdgeThemeAt(WORLD_W / 2, 150)'), 'desert', 'B11@160 (80,150) 沙漠带');
});

/* ============ 同源别名: ADV_TOWN_GATE_OPEN_Z / ADV_TOWN_WALL_ZONE 改派生后
   必须是 ADV_EDGE_GEOM 的同一引用(五处同源消费零改动, 同源性靠引用不靠复制;
   引用恒等在 vm 域内求值——JSON 往返不保引用) ============ */

for (const S of [160, 320]) {
  test('W1-02 同源别名(' + S + '²): ADV_TOWN_GATE_OPEN_Z/ADV_TOWN_WALL_ZONE 引用恒等 ADV_EDGE_GEOM.east.openZ/wall', () => {
    const {w} = sized(S);
    assert.strictEqual(w.run('ADV_TOWN_GATE_OPEN_Z === ADV_EDGE_GEOM.east.openZ'), true,
        '开间数组同引用(派生别名, 不抄第二份)');
    assert.strictEqual(w.run('ADV_TOWN_WALL_ZONE === ADV_EDGE_GEOM.east.wall'), true,
        '矮墙区间同引用(派生别名, 不抄第二份)');
  });
}

/* ============ advEdgeProtectedDir(票面外发现随票, 经理裁定 W1-02):
   命中保护判据返回方向词, 未命中 null; advEdgeProtectedAt = (dir !== null) 同源 ============ */

test('W1-02 advEdgeProtectedDir(160²): 四向命中方向词 + 腹地 null + 与 advEdgeProtectedAt 同源等价', () => {
  const {w} = sized(160);
  /* 北: 扫一格山体足迹列(几何唯一权威 advEdgeNorthMountainH), 命中即问询方向 */
  assert.strictEqual(w.run('(() => { for (let x = 0; x < 40; x++) {' +
      ' for (let z = 1; z <= 23; z++) { if (advEdgeNorthMountainH(x, z) > 0) {' +
      ' return advEdgeProtectedDir(x, ADV_GROUND + advHeightAt(x, z), z); } } } return "none"; })()'),
  'north', '北山体列 → north(夹具自检内嵌: 返回 none 即夹具失真)');
  assert.strictEqual(w.run('advEdgeProtectedDir(80, ADV_GROUND + advHeightAt(80, 145), 145)'), 'south',
      '南脊列 → south');
  assert.strictEqual(w.run('advEdgeProtectedDir(15, ADV_GROUND + advHeightAt(15, 80), 80)'), 'west',
      '西深水列 → west');
  assert.strictEqual(w.run('advEdgeProtectedDir(157, ADV_GROUND + advHeightAt(157, 81) + 1, 81)'), 'east',
      '东栅栏中段 → east');
  assert.strictEqual(w.run('advEdgeProtectedDir(80, ADV_GROUND + advHeightAt(80, 100), 100)'), null,
      '腹地普通格 → null');
  /* 同源等价: 抽样点集上 advEdgeProtectedAt === (dir !== null), 无第二份判据。
     样本含四向命中各一 + 腹地/角区/带缘负例(阳性阴性双侧) */
  assert.strictEqual(w.run('[[0,25,10],[80,25,145],[15,25,80],[157,26,81],[80,25,100],' +
      '[3,25,3],[159,25,159],[31,25,31],[126,25,104],[61,25,128]].every(([x, y, z]) => ' +
      'advEdgeProtectedAt(x, y, z) === (advEdgeProtectedDir(x, y, z) !== null))'), true,
  '10 抽样点 At 与 Dir 同源等价(假一处即 false)');
});

test('W1-02 advEdgeProtectedDir(320²): 新边缘命中随重锚(滞留时全部错位)', () => {
  const {w} = sized(320);
  assert.strictEqual(w.run('advEdgeProtectedDir(WORLD_W - 3, ADV_GROUND + advHeightAt(WORLD_W - 3, 160) + 1, 160)'),
      'east', '新栅栏线中段 → east(滞留时该点判不到)');
  assert.strictEqual(w.run('advEdgeProtectedDir(WORLD_W / 2, ADV_GROUND, WORLD_D - 14)'), 'south',
      '新南脊列 → south(滞留时 null)');
  assert.strictEqual(w.run('advEdgeProtectedDir(15, ADV_GROUND, 80)'), 'west', '西深水列(原点侧不变) → west');
  assert.strictEqual(w.run('advEdgeProtectedDir(WORLD_W / 2, ADV_GROUND, 150)'), null,
      '新腹地 → null(滞留时 desert 桶误判由 At 承担)');
});

/* ============ W1-03 南带帧: B1 地表行 + 南带等价 ============
   带等价装具(架构 §2.8): 两尺寸各一独立 vm, 只跑 advBaseTerrain +
   advBuildEdgeBands(纯带建场, 不拿全图去套); 高度场桩平(隔离世界坐标高度场,
   T-W1c 内容高度场改造后去桩重跑全地形版); 四角 post-pass 桩空(角区归
   W1-06/W1-07 收口, 本段只证四带); 大图侧 POI 引用预演平移(ADV_MEADOW /
   ADV_NESTS[3] 各 +o, 模拟 T-W1c 内容表平移——POI 引用用世界坐标比较, 平移后
   带建场函数零改动自动跟随)。花田豁免圈(advEdgeKeep)是内容锚定的核 POI:
   平移后大图带区无豁免足迹, 与 160² 的带内豁免格本就「新带更干净」(架构 §4.5
   属预期)——比较时把豁免圈影响列整体排除(查询两侧 advEdgeKeep, 列级跳过)。
   比较对象=带局部坐标下的整列方块(逐 y): 南带 small(a, ·, 128+r) ↔
   big(a+o, ·, D−32+r)。 */

function bandPair(size, open, opts = {}) {
  const mk = (sz, shift) => {
    const w = mkSizedWorld({size: sz});
    const off = (sz - 160) / 2;
    w.run('advSetEdgeBarriersHidden(' + open + ')'); /* true=强制全开(调试缝唯一写入口) */
    w.run('advHeightAt = function() { return 0; };'); /* 高度场桩平 */
    if (!opts.corners) w.run('advEdgeCorners = function() {};'); /* 四角桩空: 带卡只证四带 */
    if (shift) {
      w.run('ADV_MEADOW.cx += ' + off + '; ADV_MEADOW.cz += ' + off + ';');
      w.run('ADV_NESTS[3].x += ' + off + '; ADV_NESTS[3].z += ' + off + ';');
    }
    w.run('world.clear(); advBaseTerrain(); advBuildEdgeBands();');
    return {w, cells: w.cells(), W: w.W, D: w.D, H: w.H};
  };
  return {small: mk(160, false), big: mk(size, true), o: (size - 160) / 2};
}

/* 带局部逐列比较(宿主域 Buffer 直比, conventions §7.1-1): mismatches 收前 3 处
   (坐标+两侧值)进断言消息; keepCol(list) 为豁免排除集(列键 'a,r')。
   映射回调(逐向给全): region.sx/bx = 带局部 (a,r) → 两侧世界 x;
   region.sz/bz = 带局部 (a,r) → 两侧世界 z。 */
function compareBand(pair, region, keepCol) {
  const {small, big} = pair;
  const idxOf = (world, x, y, z) => (y * world.D + z) * world.W + x;
  const mismatches = [];
  let compared = 0;
  for (let r = region.rLo; r <= region.rHi; r++) {
    for (let a = region.aLo; a <= region.aHi; a++) {
      if (keepCol && keepCol.has(a + ',' + r)) continue;
      const sx = region.sx(a, r);
      const sz = region.sz(a, r);
      const bx = region.bx(a, r);
      const bz = region.bz(a, r);
      for (let y = 0; y < small.H; y++) {
        compared++;
        const sv = small.cells[idxOf(small, sx, y, sz)];
        const bv = big.cells[idxOf(big, bx, y, bz)];
        if (sv !== bv) {
          if (mismatches.length < 3) {
            mismatches.push('a=' + a + ' r=' + r + ' y=' + y + ' small=' + sv + ' big=' + bv +
                ' (small@' + sx + ',' + sz + ' big@' + bx + ',' + bz + ')');
          }
          break; /* 一列一证即可, 断言消息不必穷举 */
        }
      }
    }
  }
  return {compared, mismatches};
}

for (const open of [false, true]) {
  const state = open ? '强制全开' : '全锁';
  test('W1-03 南带等价(320², ' + state + '): 带局部坐标逐列逐 y 与 160² 同构(纯带建场)', () => {
    const pair = bandPair(320, open);
    /* 排除集(裁决 2026-11-24 W1-03): ①花田豁免圈影响列(两侧任一命中, 查询
        advEdgeKeep); ②他带全幅足印列——西带改写全幅 x∈[0..west.x2](small 南带
        行 a∈[0,31]); ③东栅栏全幅列**两侧各查**: small 栅栏列 a=fenceX(157),
        大图栅栏在 W1-04 落地前仍写绝对 x=157 → 带局部 a=157−o(实测 77 渗漏
        比较域; W1-04 重锚后大图栅栏列 a=237 出域, 本式自动收缩不误排)——
        跨带交互不是南带建场逻辑, 其行为由 160² 快照锁与 W1-06/W1-07 角区检查
        兜底; 数值从两侧几何权威现查, 不抄字面量副本 */
    const small = pair.small.w;
    const westX2 = small.run('ADV_EDGE_GEOM.west.rect.x2');
    const keep = new Set();
    /* 栅栏列双候选: 大图栅栏「建场」在 W1-04 前仍写绝对 x=157(几何权威
       fenceX=317 已先行重锚——票面要求 9 的窗口期语义), 故 a=157−o=77 与
       a=fenceX−o=237 都是候选, 落在比较域内才排; W1-04 重锚后 77 不再渗漏,
       仍被排除(少比一列, W1-07 全矩阵回补), 测试跨卡稳定 */
    const fenceCols = [157 - pair.o, small.run('ADV_EDGE_GEOM.east.fenceX'),
      pair.big.w.run('ADV_EDGE_GEOM.east.fenceX') - pair.o];
    for (const fc of fenceCols) {
      if (fc >= 0 && fc <= 159) {
        for (let r = 0; r < 32; r++) keep.add(fc + ',' + r);
      }
    }
    for (let r = 0; r < 32; r++) {
      for (let a = 0; a < 160; a++) {
        if (a <= westX2) {
          keep.add(a + ',' + r); /* 西带全幅足印列入集(compareBand 只认集合) */
          continue;
        }
        if (keep.has(a + ',' + r)) continue;
        const kSmall = small.run('advEdgeKeep(' + a + ',' + (128 + r) + ')');
        const kBig = pair.big.w.run('advEdgeKeep(' + (a + pair.o) + ',' + (pair.big.D - 32 + r) + ')');
        if (kSmall || kBig) keep.add(a + ',' + r);
      }
    }
    const got = compareBand(pair, {
      aLo: 0, aHi: 159, rLo: 0, rHi: 31,
      sx: (a) => a,
      bx: (a) => a + pair.o,
      sz: (a, r) => 128 + r,
      bz: (a, r) => pair.big.D - 32 + r,
    }, keep);
    assert.strictEqual(got.mismatches.length, 0,
        '南带 ' + state + ' 320² 与 160² 带局部同构失配 ' + got.mismatches.length +
        ' 处(比较列 ' + got.compared + ', 排除列 ' + keep.size + '): ' + got.mismatches.join(' | '));
  });
}

for (const S of [320, 480]) {
  test('W1-03 B1 新南缘地表(' + S + '²): 全图建场后列顶块(S/2, S−3) === 8 沙(滞留红=草皮 1)', () => {
    const w = mkSizedWorld({size: S});
    w.build('home');
    assert.strictEqual(w.topBlock(S / 2, S - 3), 8,
        '新南缘列顶=南带沙(BUG-1 空草地传送的地表证据; 滞留时带留在旧 128 区)');
    assert.strictEqual(w.oob().length, 0, S + '² home 建场越界写哨兵零命中');
  });
}

test('W1-03 160² 回归: B1 现值锁定 — 列顶块(80, 157) === 8(绿→绿, 审计附录 A.5 同点)', () => {
  const w = mkSizedWorld({size: 160});
  w.build('home');
  assert.strictEqual(w.topBlock(80, 157), 8, '160² (80,157) 列顶=沙(南带沙行 b29)');
});

/* ============ W1-04 东带帧: B2 地表行 + 东带等价 ============
   东带带局部映射: small(128+r, ·, a) ↔ big(fenceX−29+r, ·, a+o)——r 为 160²
   深度列(x−128, 0..31: 主径带 x132..135=r4..7 / 栅栏线 157=r29 / 隔离带
   158~159=r30..31), a 为沿边内容坐标(z)。东带无 POI 引用、无解锁门控
   (advEdgeOpenDir('east') 恒 true)——两锁态同构照跑(与 W1-07 矩阵对齐)。 */

for (const open of [false, true]) {
  const state = open ? '强制全开' : '全锁';
  test('W1-04 东带等价(320², ' + state + '): 带局部坐标逐列逐 y 与 160² 同构(纯带建场)', () => {
    const pair = bandPair(320, open);
    /* 排除集: a∈[0,23] 北带全幅足印(北带地表按世界 x 散列, 其内容在 NE 象限
        两侧本就不同内容位, 跨带交互永久排除, 行为由 160² 快照锁兜底);
        a∈[128,159] 南带全幅足印(small 南带改写覆盖东带列, big 南带已重锚出域)。
        东带自身零排除(无 POI 引用, 栅栏/门楼/剪影是本带内容两侧同构)。 */
    const keep = new Set();
    for (let r = 0; r < 32; r++) {
      for (let a = 0; a < 160; a++) {
        if (a <= 23 || a >= 128) keep.add(a + ',' + r);
      }
    }
    const fenceBig = pair.big.w.run('ADV_EDGE_GEOM.east.fenceX');
    const got = compareBand(pair, {
      aLo: 0, aHi: 159, rLo: 0, rHi: 31,
      sx: (a, r) => 128 + r,
      bx: (a, r) => 128 + r + (fenceBig - 157), /* 帧口径 r=原字面量 x: big x = (128+r)+(fenceX−157) */
      sz: (a) => a,
      bz: (a) => a + pair.o, /* 沿边内容坐标 → 大图世界 z = a + o */
    }, keep);
    assert.strictEqual(got.mismatches.length, 0,
        '东带 ' + state + ' 320² 与 160² 带局部同构失配 ' + got.mismatches.length +
        ' 处(比较列 ' + got.compared + ', 排除列 ' + keep.size + '): ' + got.mismatches.join(' | '));
  });
}

for (const S of [320, 480]) {
  const o = (S - 160) / 2;
  test('W1-04 B2 新东缘地表(' + S + '²): 全图建场后列顶块(S−3, 80+o) === 13 石砖(滞留红=草皮 1)', () => {
    const w = mkSizedWorld({size: S});
    w.build('home');
    assert.strictEqual(w.topBlock(S - 3, 80 + o), 13,
        '新东缘列顶=东带石砖主径材质(BUG-1 东带滞留的地表证据)');
    assert.strictEqual(w.oob().length, 0, S + '² home 建场越界写哨兵零命中');
  });
}

test('W1-04 160² 回归: B2 现值锁定 — 列顶块(157, 80) === 13(绿→绿, 审计附录 A.5 同点)', () => {
  const w = mkSizedWorld({size: 160});
  w.build('home');
  assert.strictEqual(w.topBlock(157, 80), 13, '160² (157,80) 列顶=石砖(东栅栏线主径延长段)');
});

/* ============ W1-05 北带帧: 北带等价 + 山脊贴边件断言 ============
   北带带局部映射: small(a, ·, r) ↔ big(a+o, ·, r)——r 为深度行(恒等, 原点侧),
   a 为沿边内容坐标(x)。比较域 a∈[0,144)(山脊收势之前); 排除西带全幅足印列
   (a≤west.x2, 西带改写覆盖全部 z 行)与花田豁免圈(北行不相交, 免查)。
   山脊东端收势是贴边件(按离栅栏距离, 架构 §2.6 规则③): 160² 从 x=144 收、
   320² 从 fenceX−13=304 收——带局部 a∈[144,224) 在大图仍全高。 */

for (const open of [false, true]) {
  const state = open ? '强制全开' : '全锁';
  test('W1-05 北带等价(320², ' + state + '): 带局部坐标逐列逐 y 与 160² 同构(纯带建场, a∈[0,144))', () => {
    const pair = bandPair(320, open);
    const westX2 = pair.small.w.run('ADV_EDGE_GEOM.west.rect.x2');
    const keep = new Set();
    for (let a = 0; a < 144; a++) {
      if (a <= westX2) {
        for (let r = 0; r < 24; r++) keep.add(a + ',' + r);
      }
    }
    const got = compareBand(pair, {
      aLo: 0, aHi: 143, rLo: 0, rHi: 23,
      sx: (a) => a,
      bx: (a) => a + pair.o,
      sz: (a, r) => r,
      bz: (a, r) => r,
    }, keep);
    assert.strictEqual(got.mismatches.length, 0,
        '北带 ' + state + ' 320² 与 160² 带局部同构失配 ' + got.mismatches.length +
        ' 处(比较列 ' + got.compared + ', 排除列 ' + keep.size + '): ' + got.mismatches.join(' | '));
  });
}

test('W1-05 山脊贴边件(320²): 收势从世界 x=fenceX−13 起——收势前(a∈[144,224))全高、栅栏线处山体为零', () => {
  const pair = bandPair(320, false);
  /* 找山脊参照列: small 未收势区(x=140)取 H 最大的 z 行(夹具自检) */
  let zr = 0;
  let hMax = 0;
  for (let z = 1; z <= 23; z++) {
    const h = pair.small.w.run('advEdgeNorthMountainH(140, ' + z + ')');
    if (h > hMax) {
      hMax = h;
      zr = z;
    }
  }
  assert.ok(hMax >= 10, '参照列山体在册(H=' + hMax + ', 夹具自检)');
  /* 收势前全高: 大图 a∈[144,224) 各段抽样点山体 > 0(去夹紧后段索引延展到
     s>9, 旧 160 基准夹紧会把 x≥160 整段按 s=9 外推+提前收势归零) */
  for (const x of [230, 250, 270, 290, 303]) {
    const h = pair.big.w.run('advEdgeNorthMountainH(' + x + ', ' + zr + ')');
    assert.ok(h > 0, '大图 x=' + x + ' (内容 a=' + (x - 80) + ') 山体全高 H=' + h + ' > 0(收势前)');
  }
  /* 收势起点: 世界 x=304=fenceX−13(160² 同款离栅栏 13 格), 栅栏线 x=317 处为零 */
  assert.strictEqual(pair.big.w.run('ADV_EDGE_GEOM.north.taperX'), 304, '收势起点=栅栏线−13');
  const hTaper0 = pair.big.w.run('advEdgeNorthMountainH(304, ' + zr + ')');
  const hTaper6 = pair.big.w.run('advEdgeNorthMountainH(310, ' + zr + ')');
  assert.ok(hTaper0 > 0, '收势起点 x=304 仍有山体(H=' + hTaper0 + ')');
  assert.ok(hTaper6 > 0 && hTaper6 < hTaper0,
      '收势中段递减(x=310 H=' + hTaper6 + ' < x=304 H=' + hTaper0 + ')');
  assert.strictEqual(pair.big.w.run('advEdgeNorthMountainH(317, ' + zr + ')'), 0,
      '栅栏线 x=317 处山体归零(让位东带, 与 160² x=157 同款离距)');
});

/* ============ W1-06 西带帧 + 四角帧 ============
   西带带局部映射: small(r, ·, a) ↔ big(r, ·, a+o)——r = x(0..31, 深度恒等,
   原点侧), a = z。比较域 a∈[0,160) 排除: ①南带全幅足印行 a∈[128,159]
   (small 南带改写覆盖西带列, big 南带已重锚出域——SW 马赛克交互不是西带
   建场逻辑, 由 160² 快照锁与角区 delta 检查兜底); ②黑巢圈列 a∈[nest.z±9]
   (黑巢 POI 在 big 侧随内容平移出西带列, 其守卫(钉泥走廊/水洼/兰花 r9 圈)
   只在 small 侧作用; 数值从 small 域现查不抄副本)。北带足印不排: 北/西两向
   深度轴恒等, 交集格两侧同世界坐标且西带后写赢, 天然同构。

   四角 delta 等价: 角区写在带内容之上, 直接比格子会被带内容错位淹没——
   同世界各跑「带only」与「带+角」两次取差集(角区自己的写入贡献), 差集按
   带局部映射比(NE: x+offX, offX=fenceX−157 · SW: z+(D−160) · SE: 两者 ·
   NW: 恒等)。角区 rand 的内容相位错(如 NE 融雪楔 rand(绝对x,·) 不随栅栏
   重锚)会直接表现为 delta 失配。

   SE 精确同构撤销(裁决 2026-11-24 W1-06 复核; 措辞经架构复核③更正): 「南带地表 r 行表驱动、SE 可
   精确比」的前提只对**地表层**成立; 南带饰件层(草丛 rand(a,r,8215))相位不动——**内容锚定**,
   滑动的是角楔的读取窗口(**贴边锚定**, 相对内容每档平移 o 格)——探针实测 small 楔区
   y25 草丛 16 棵、rand(154,132,8215)=0.987 有草, 320² 楔窗对应内容 a=234/232 处
   rand=0.407/0.378 无草, SE delta「丢两格、得两格」(规则一致、取样窗不同)。与 NW/NE/SW
   同原理(R2 贴边读内容必不协变): 精确等价对**真实带内容下的角区差集**不可达——这是设计
   后果不是缺陷, 且与 T-W1c 无关(T-W1c 平移内容核, 不平移带与角); **角函数自身**的精确
   等价可达, 由 W1-P2 合成纯角夹具补层(见段尾)。四象限统一「阳性对照 + 象限并集零漏」;
   建场规则正确性由带等价 + 160² 快照锁兜底。240²/480² 矩阵曾全绿属散列
   巧合(SE 为「丢两格、得两格」的计数巧合, 非同格挡窗), 不构成健全性证据。 */

for (const open of [false, true]) {
  const state = open ? '强制全开' : '全锁';
  test('W1-06 西带等价(320², ' + state + '): 带局部坐标逐列逐 y 与 160² 同构(纯带建场)', () => {
    const pair = bandPair(320, open);
    /* 排除集(裁决 2026-11-24 W1-06): ①南带全幅足印行 a∈[128,159](small 南带改写
        覆盖西带列, big 南带已重锚出域——SW 马赛克交互不是西带建场逻辑);
        ②黑巢圈列 a∈[nest.z±9](黑巢 POI big 侧随内容平移出西带列, 其守卫只在
        small 侧作用; 数值从 small 域现查不抄副本); ③北带足印行 a∈[0,23]
        (W1-05 北带地表散列改内容相位后, 西带列 z<24 的北带内容两侧取不同
        内容切片: small 北带局部 a=0..31 vs big a=−80..−49——与南带足印完全
        对称; 「北/西深度恒等天然同构」的旧前提被 W1-05 推翻, 行为由 160²
        快照锁兜底)。 */
    const nestZ = pair.small.w.run('ADV_NESTS[3].z');
    const keep = new Set();
    for (let r = 0; r < 32; r++) {
      for (let a = 0; a < 160; a++) {
        if (a >= 128 || a <= 23 || (a >= nestZ - 9 && a <= nestZ + 9)) keep.add(a + ',' + r);
      }
    }
    const got = compareBand(pair, {
      aLo: 0, aHi: 159, rLo: 0, rHi: 31,
      sx: (a, r) => r,
      bx: (a, r) => r,
      sz: (a) => a,
      bz: (a) => a + pair.o,
    }, keep);
    assert.strictEqual(got.mismatches.length, 0,
        '西带 ' + state + ' 320² 与 160² 带局部同构失配 ' + got.mismatches.length +
        ' 处(比较列 ' + got.compared + ', 排除列 ' + keep.size + '): ' + got.mismatches.join(' | '));
  });
}

function cornerDeltaPair(size, open) {
  /* 带only / 带+角 四世界; 全图差集按象限分类: small 侧直判矩形, big 侧
     逆映射判矩形(big 写入在映射后位置 x+offX/z+offZ, 逐象限恰好一处可逆)。 */
  const mk = (sz, shift, withCorners) => {
    const w = mkSizedWorld({size: sz});
    const off = (sz - 160) / 2;
    w.run('advSetEdgeBarriersHidden(' + open + ')');
    w.run('advHeightAt = function() { return 0; };');
    if (!withCorners) w.run('advEdgeCorners = function() {};');
    if (shift) {
      w.run('ADV_MEADOW.cx += ' + off + '; ADV_MEADOW.cz += ' + off + ';');
      w.run('ADV_NESTS[3].x += ' + off + '; ADV_NESTS[3].z += ' + off + ';');
    }
    w.run('world.clear(); advBaseTerrain(); advBuildEdgeBands();');
    return {w, cells: w.cells(), W: w.W, D: w.D, H: w.H};
  };
  const sOn = mk(160, false, true);
  const sOff = mk(160, false, false);
  const bOn = mk(size, true, true);
  const bOff = mk(size, true, false);
  const dec = (world, i) => {
    const x = i % world.W;
    const z = Math.floor(i / world.W) % world.D;
    const y = Math.floor(i / (world.W * world.D));
    return [x, y, z];
  };
  const offX = bOn.w.run('ADV_EDGE_GEOM.east.fenceX') - 157;
  const offZ = bOn.w.run('ADV_EDGE_GEOM.south.rect.z1') - 128; /* 与 advEdgeCornerFrame 同源派生 */
  /* 象限矩形(small 坐标)与 big→small 逆映射 */
  const rects = {
    NW: {x1: 0, x2: 31, z1: 0, z2: 23, ix: (x) => x, iz: (z) => z},
    NE: {x1: 128, x2: 159, z1: 0, z2: 23, ix: (x) => x - offX, iz: (z) => z},
    SW: {x1: 0, x2: 31, z1: 128, z2: 159, ix: (x) => x, iz: (z) => z - offZ},
    SE: {x1: 128, x2: 159, z1: 128, z2: 159, ix: (x) => x - offX, iz: (z) => z - offZ},
  };
  const classify = (world, x, z) => {
    for (const q of Object.keys(rects)) {
      const r = rects[q];
      if (x >= r.x1 && x <= r.x2 && z >= r.z1 && z <= r.z2) return q;
    }
    return null;
  };
  const smallDelta = new Map();
  const bigDelta = new Map();
  let outsideSmall = 0;
  let outsideBig = 0;
  for (let i = 0; i < sOn.cells.length; i++) {
    if (sOn.cells[i] !== sOff.cells[i]) {
      const [x, y, z] = dec(sOn, i);
      if (!classify(sOn, x, z)) {
        outsideSmall++;
        continue;
      }
      smallDelta.set(x + ',' + y + ',' + z, [sOn.cells[i], sOff.cells[i]]);
    }
  }
  for (let i = 0; i < bOn.cells.length; i++) {
    if (bOn.cells[i] !== bOff.cells[i]) {
      const [x, y, z] = dec(bOn, i);
      /* big 侧坐标不做矩形直判——本世界矩形在 small 坐标系, big 写入全量收集,
         由下方桶循环按各象限逆映射判定归属(160² o=0 恒等时两坐标系重合) */
      bigDelta.set(x + ',' + y + ',' + z, [bOn.cells[i], bOff.cells[i]]);
    }
  }
  /* 按象限分桶: small 直取; big 经逆映射回 small 坐标分桶 */
  const perQuad = {};
  for (const q of Object.keys(rects)) {
    perQuad[q] = {small: new Map(), big: new Map(), count: 0};
  }
  for (const [k, ids] of smallDelta) {
    const [x, , z] = k.split(',').map(Number);
    perQuad[classify(sOn, x, z)].small.set(k, ids);
  }
  for (const [k, ids] of bigDelta) {
    const [x, y, z] = k.split(',').map(Number);
    let owner = null;
    for (const q of Object.keys(rects)) {
      const r = rects[q];
      const sx = r.ix(x);
      const sz2 = r.iz(z);
      if (sx >= r.x1 && sx <= r.x2 && sz2 >= r.z1 && sz2 <= r.z2) {
        owner = q;
        perQuad[q].big.set(sx + ',' + y + ',' + sz2, ids);
      }
    }
    if (!owner) outsideBig++;
  }
  return {perQuad, outsideSmall, outsideBig, offX, offZ};
}

for (const open of [false, true]) {
  const state = open ? '强制全开' : '全锁';
  test('W1-06 四角 delta 等价(320², ' + state + '): 四象限写入贡献在册 + 象限并集零漏', () => {
    const {perQuad, outsideSmall, outsideBig} = cornerDeltaPair(320, open);
    assert.strictEqual(outsideSmall, 0, '象限并集之外出现角区写入(small ' + outsideSmall + ')');
    assert.strictEqual(outsideBig, 0, '象限并集之外出现角区写入(big ' + outsideBig + ')');
    for (const q of Object.keys(perQuad)) {
      const {small, big} = perQuad[q];
      assert.ok(small.size > 0, q + ' small 侧角区写入非空(阳性对照)');
      assert.ok(big.size > 0, q + ' big 侧角区写入非空(阳性对照: 角函数在映射位真实落笔)');
      /* 精确 delta 等价四象限全部不设(裁决见段头): 角函数输入=跨带内容切片
         (北/南带 rand 相位与沿轴饰件随 o 平移, 角条带贴栅栏/内缘), 精确等价
         数学上不可达, 与帧换算正确性无关; 帧相位正确性由带等价兜底,
         160² 逐字节行为由快照锁兜底 */
    }
  });
}

/* ============ W1-07 全矩阵 + 同源变异 + 同源 grep(绿→绿行为锁) ============
   矩阵: S ∈ {160,240,320,480} × {全锁,强制全开}, 四角**在场**(W1-06 已帧化),
   四带等价 + 角区 delta + 越界写哨兵零命中一起跑; 320² 的逐带细节已由
   W1-03~06 各卡测试钉死, 本矩阵补 240²(o=40 非 16 对齐, 专打负窗口索引)与
   480²(外推档)全尺寸口径, 160² 作 o=0 恒等哨兵。
   同源变异(架构 §2.3「三者同动」可执行读法): 改权威表一个常量, 纯函数层
   验证带矩形/触发线/门同移——变异只在纯函数层(第三参注入克隆表), 不动装载期
   常量、不动建场。
   同源 grep: 票面验收「全仓 grep 不到带矩形、触发线、门坐标的字面量副本
   (权威表与回归锚夹具除外)」——扫 js/ 产线文本, 命中必须落在
   adventure-core.js 权威区(ADV_EDGE_BASE 声明至 ADV_EDGE_GEOM 求值)内。 */

function matrixBands(pair) {
  /* 四带等价一次跑(排除集与各卡同口径), 返回失配清单 */
  const westX2 = pair.small.w.run('ADV_EDGE_GEOM.west.rect.x2');
  const nestZ = pair.small.w.run('ADV_NESTS[3].z');
  const fenceBig = pair.big.w.run('ADV_EDGE_GEOM.east.fenceX');
  const regions = {
    north: {
      aLo: 0, aHi: 143, rLo: 0, rHi: 23,
      sx: (a) => a, bx: (a) => a + pair.o, sz: (a, r) => r, bz: (a, r) => r,
      drop: (a) => a <= westX2,
    },
    south: {
      aLo: 0, aHi: 159, rLo: 0, rHi: 31,
      sx: (a) => a, bx: (a) => a + pair.o, sz: (a, r) => 128 + r, bz: (a, r) => pair.big.D - 32 + r,
      drop: (a) => a <= westX2 || a === 157 - pair.o || a === 157 ||
          (a >= 144 && a <= 157), /* SE 融楔/草甸楔足印: 贴栅栏相对, 带局部位置随尺寸漂移
          (big 侧楔子在 a∈[224,237] 出域), 行为由角区 delta 检查兜底 */
      keepCircle: true, /* 花田豁免圈影响列(两侧任一命中, 查 advEdgeKeep)——与 W1-03 同款 */
    },
    west: {
      aLo: 0, aHi: 159, rLo: 0, rHi: 31,
      sx: (a, r) => r, bx: (a, r) => r, sz: (a) => a, bz: (a) => a + pair.o,
      drop: (a) => a >= 128 || a <= 23 || (a >= nestZ - 9 && a <= nestZ + 9),
      /* a≤23 北带足印: W1-05 北带地表内容相位化后与南带足印对称(裁决 W1-06) */
    },
    east: {
      aLo: 0, aHi: 159, rLo: 0, rHi: 31,
      sx: (a, r) => 128 + r, bx: (a, r) => 128 + r + (fenceBig - 157),
      sz: (a) => a, bz: (a) => a + pair.o,
      drop: (a) => a <= 23 || a >= 128,
    },
  };
  const out = [];
  for (const band of Object.keys(regions)) {
    const reg = regions[band];
    const keep = new Set();
    for (let r = reg.rLo; r <= reg.rHi; r++) {
      for (let a = reg.aLo; a <= reg.aHi; a++) {
        if (reg.drop(a)) {
          keep.add(a + ',' + r);
        } else if (reg.keepCircle) {
          const kSmall = pair.small.w.run('advEdgeKeep(' + reg.sx(a, r) + ',' + reg.sz(a, r) + ')');
          const kBig = pair.big.w.run('advEdgeKeep(' + reg.bx(a, r) + ',' + reg.bz(a, r) + ')');
          if (kSmall || kBig) keep.add(a + ',' + r);
        }
      }
    }
    const got = compareBand(pair, reg, keep);
    if (got.mismatches.length > 0) {
      out.push(band + ': ' + got.mismatches.join(' | '));
    }
  }
  return out;
}

for (const S of [160, 240, 480]) {
  for (const open of [false, true]) {
    const state = open ? '强制全开' : '全锁';
    test('W1-07 全矩阵(' + S + '², ' + state + '): 四带等价 + 角区 delta + 越界写哨兵零命中', () => {
      const pair = bandPair(S, open, {corners: true});
      const bandFails = matrixBands(pair);
      assert.strictEqual(bandFails.length, 0,
          S + '² ' + state + ' 四带等价失配: ' + bandFails.join(' || '));
      const {perQuad, outsideSmall, outsideBig} = cornerDeltaPair(S, open);
      const cornerProblems = [];
      if (outsideSmall !== 0 || outsideBig !== 0) {
        cornerProblems.push('象限外写入(' + outsideSmall + '/' + outsideBig + ')');
      }
      for (const q of Object.keys(perQuad)) {
        if (perQuad[q].small.size === 0 || perQuad[q].big.size === 0) {
          cornerProblems.push(q + ' delta 空桶(阳性对照失败)');
        }
        /* SE 不做跨尺寸计数等价(裁决见 W1-06 段头): 南带饰件层 rand(a,r) 相位
           随 o 平移, 角楔条带输入切片跨尺寸本质不同, 计数等价属散列巧合 */
      }
      assert.strictEqual(cornerProblems.length, 0,
          S + '² ' + state + ' 角区 delta 失配: ' + cornerProblems.join(' | '));
      for (const side of [pair.small, pair.big]) {
        assert.strictEqual(side.w.oob().length, 0, S + '² ' + state + ' 建场越界写哨兵零命中');
      }
    });
  }
}

test('W1-07 同源变异(东): base.east.fenceD 2→4 ⇒ 带矩形/触发线/门三者同移 2 格', () => {
  const w = mkSizedWorld({size: 160});
  const g0 = w.run('advEdgeGeom(320, 320)');
  const g1 = w.run('(function () { const b = JSON.parse(JSON.stringify(ADV_EDGE_BASE));' +
      ' b.east.fenceD = 4; return advEdgeGeom(320, 320, b); })()');
  assert.strictEqual(g1.east.rect.x1, g0.east.rect.x1 - 2, '带矩形内缘同移(=栅栏线−29)');
  assert.strictEqual(g1.east.transitX, g0.east.transitX - 2, '触发线同移(=栅栏线)');
  assert.strictEqual(g1.east.gate.px, g0.east.gate.px - 2, '门同移(离边 d 恒定)');
  assert.strictEqual(g1.east.padX, g0.east.padX - 2, '门墩同移(离栅栏线 3 格恒定)');
  assert.strictEqual(g1.east.signX, g0.east.signX - 2, '门楼同移(离栅栏线 1 格恒定)');
  assert.strictEqual(g1.east.fenceX, g0.east.fenceX - 2, '栅栏线本身 −2');
  assert.deepStrictEqual(g1.east.openZ, g0.east.openZ, '开间沿边不动(离边变异只在深度轴)');
  assert.deepStrictEqual(g1.east.wall, g0.east.wall, '矮墙区间沿边不动');
});

test('W1-07 同源变异(南): base.south.depth 32→40 ⇒ 带矩形内缘与门同移 8 格, d 锚量不动', () => {
  const w = mkSizedWorld({size: 160});
  const g0 = w.run('advEdgeGeom(320, 320)');
  const g1 = w.run('(function () { const b = JSON.parse(JSON.stringify(ADV_EDGE_BASE));' +
      ' b.south.depth = 40; return advEdgeGeom(320, 320, b); })()');
  assert.strictEqual(g1.south.rect.z1, g0.south.rect.z1 - 8, '带矩形内缘随 depth 同移');
  assert.strictEqual(g1.south.gate.pz, g0.south.gate.pz - 8, '门 pz 随 depth 同移(贴带内缘)');
  assert.strictEqual(g1.south.rect.z2, g0.south.rect.z2, '带外缘不动(贴世界南缘)');
  assert.deepStrictEqual(g1.south.ridge, g0.south.ridge, '沙丘脊列 d∈[12,15] 锚不动(离边距离恒定)');
  assert.strictEqual(g1.south.hintZ, g0.south.hintZ, '引导区 d=19 锚不动');
  /* 触发线仍落在矩形内(变异后矩形含触发线) */
  assert.ok(g1.south.rect.z1 <= g0.south.rect.z2 && g0.south.rect.z2 <= g1.south.rect.z2,
      '触发线 z≥D−1 仍在加深处矩形内');
});

test('W1-07 同源 grep: js/ 产线零带矩形/触发线/门坐标字面量副本(权威区除外)', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const patterns = ['x\\s*>=\\s*157', 'z\\s*>=\\s*128\\b', 'z\\s*<=\\s*23\\b', 'x\\s*>=\\s*128\\b',
    'z\\s*>=\\s*140\\b', 'x\\s*<=\\s*22\\b', '156\\.5', 'z\\s*>=\\s*144',
    'WORLD_W\\s*-\\s*160', 'WORLD_D\\s*-\\s*160'];
  const jsDir = path.join(__dirname, '..', 'js');
  const walk = (d) => fs.readdirSync(d, {withFileTypes: true}).flatMap((e) => e.isDirectory() ?
    walk(path.join(d, e.name)) : [path.join(d, e.name)]).filter((p) => p.endsWith('.js'));
  /* 权威区: ADV_EDGE_BASE 声明行 → ADV_EDGE_GEOM 求值行(动态定位, 不抄行号)。
     豁免面(蓝本 §2.7 允许面): ①权威表本体; ②advEdgeCorner 系四角 post-pass
     函数体——W1-06 裁决 NW 两轴皆深度恒等免改(内容深度字面量 23 与 31 是带建场
     局部字面量); 判据函数族(advEdgeProtectedAt、advEdgeHintAt、advEdgeTransitDirAt
     等)不在豁免面, 必须保持 g 派生(W1-02 锁定)。 */
  const acLines = fs.readFileSync(path.join(jsDir, 'adventure-core.js'), 'utf8').split('\n');
  const authStart = acLines.findIndex((l) => l.includes('ADV_EDGE_BASE = {'));
  const authEnd = acLines.findIndex((l) => l.includes('const ADV_EDGE_GEOM ='));
  assert.ok(authStart >= 0 && authEnd > authStart, '权威区定位成功(夹具自检)');
  const cornerRanges = [];
  acLines.forEach((l, i) => {
    if (/^function advEdgeCorner\w+\(/.test(l)) {
      let j = i + 1;
      while (j < acLines.length && !/^}/.test(acLines[j])) j++;
      cornerRanges.push([i, j]);
    }
  });
  assert.ok(cornerRanges.length >= 4, '四角函数体定位成功(夹具自检)');
  /* 豁免面分层(评审建议 W1-P2): 四角函数体豁免只覆盖**比较类 pattern**(带矩形/
     触发线/门坐标比较字面量); o 权威 pattern(WORLD_W/D - 160 形式)的允许面仅
     权威区本身——防角函数体内藏 o 公式第二份副本逃检 */
  const O_PATS = new Set(['WORLD_W\\s*-\\s*160', 'WORLD_D\\s*-\\s*160']);
  const offenders = [];
  for (const file of walk(jsDir)) {
    const rel = path.relative(jsDir, file).replace(/\\/g, '/');
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      for (const pat of patterns) {
        if (new RegExp(pat).test(line)) {
          const inAuthority = rel === 'adventure-core.js' &&
              ((i >= authStart && i <= authEnd) ||
                  (!O_PATS.has(pat) && cornerRanges.some(([a, b]) => i >= a && i <= b)));
          if (!inAuthority) offenders.push(rel + ':' + (i + 1) + ' /' + pat + '/ ' + line.trim().slice(0, 80));
        }
      }
    });
  }
  assert.strictEqual(offenders.length, 0,
      '字面量副本须清零(权威区 ' + (authStart + 1) + '..' + (authEnd + 1) + ' 行除外): ' +
      offenders.slice(0, 8).join(' | '));
});

/* ============ W1-P2 复核落实: 合成纯角夹具(架构方案 §2.8 / 附录 A.6 C·D 段) ============
   背景(架构复核③, 与 reviewer 结论互证): 真实带内容下四角的角自体写入差集跨尺寸
   **全不精确相等**——带饰件相位不动(内容锚定), 滑动的是角楔的读取窗口(贴边锚定,
   相对内容每档平移 o 格), R2「贴边读内容必不协变」是设计后果不是缺陷; 但**角函数
   自身(帧换算+散列相位)**的精确等价可达, 真实带内容只是没有跨尺寸 oracle。本节
   合成纯角夹具补这一层: 平地(高度场桩平)+角矩形内指定表面, 不建边缘带, 单跑
   各角函数, 写入差集按局部坐标跨尺寸逐格比, 断言四角逐格精确相等。
   与 W1-06 段的结构式口径(阳性对照+象限并集零漏, 真实带内容)并存: 本层抓
   「角帧算错/角散列吃世界坐标」, 结构层抓「写入丢失/出象限」——架构复核探针
   实证结构式口径对这两类假想 bug 全绿(160² 下 offX=0, 快照锁同样不红), 故
   本节附注入自证: 测试内包装 SceneKit.rand(产品代码零改动), 让角散列第一实参
   吃世界 x, 断言精确口径必红而结构式条件同态仍绿(盲区实证)。 */

function synthCornerRun(sz, spec, bug) {
  const w = mkSizedWorld({size: sz});
  const off = (sz - 160) / 2;
  const offX = 2 * off * spec.ux;
  const offZ = 2 * off * spec.uz;
  w.run('advSetEdgeBarriersHidden(false); advHeightAt = function() { return 0; };' +
      ' world.clear(); advBaseTerrain();');
  /* 角矩形内清出平地并铺指定表面(顶块/顶下块), 大图侧矩形按角帧平移 */
  w.run('(() => { for (let x = ' + spec.x1 + '; x <= ' + spec.x2 + '; x++)' +
      ' for (let z = ' + spec.z1 + '; z <= ' + spec.z2 + '; z++) {' +
      ' for (let y = ADV_GROUND + 1; y <= ADV_GROUND + 16; y++)' +
      ' setBlockRaw(x + ' + offX + ', y, z + ' + offZ + ', 0);' +
      ' setBlockRaw(x + ' + offX + ', ADV_GROUND, z + ' + offZ + ', ' + spec.top + ');' +
      ' setBlockRaw(x + ' + offX + ', ADV_GROUND - 1, z + ' + offZ + ', ' + spec.below + '); } })()');
  if (spec.poleRow) {/* SE 专供: 栅栏线三处水格+上方木桩, 触发角函数的栈桩分支 */
    w.run('[153, 154, 159].forEach(function (z) {' +
        ' setBlockRaw(157 + ' + offX + ', ADV_GROUND, z + ' + offZ + ', B_WATER);' +
        ' setBlockRaw(157 + ' + offX + ', ADV_GROUND - 1, z + ' + offZ + ', 8);' +
        ' setBlockRaw(157 + ' + offX + ', ADV_GROUND + 1, z + ' + offZ + ', 5); })');
  }
  if (bug) {/* 假想相位 bug(只活在测试包装层): 角散列第一实参吃世界 x */
    w.run('globalThis.__r0 = SceneKit.rand; SceneKit.rand = function (a, r, s) {' +
        ' return __r0(s === 8501 || s === 8506 ? a + ' + offX + ' : a, r, s); };');
  }
  const before = w.cells();
  w.run(spec.fn + '(advEdgeCornerFrame())');
  const after = w.cells();
  const m = new Map();
  for (let i = 0; i < after.length; i++) {
    if (after[i] === before[i]) continue;
    const x = i % w.W;
    const y = Math.floor(i / (w.W * w.D));
    const z = Math.floor(i / w.W) % w.D;
    m.set((x - offX) + ',' + y + ',' + (z - offZ), before[i] + '>' + after[i]);
  }
  return m;
}

const SYNTH_CORNERS = [
  /* 表面选择对齐各角真实读法: NW 读水/泥(冻沼渐变), NE 读雪(融雪楔), SW/SE 读沙 */
  {fn: 'advEdgeCornerNW', x1: 0, x2: 31, z1: 0, z2: 23, top: 'B_WATER', below: 2, ux: 0, uz: 0},
  {fn: 'advEdgeCornerNE', x1: 128, x2: 159, z1: 0, z2: 23, top: 'B_SNOW', below: 'B_SNOW', ux: 1, uz: 0},
  {fn: 'advEdgeCornerSW', x1: 0, x2: 31, z1: 128, z2: 159, top: 8, below: 8, ux: 0, uz: 1},
  {fn: 'advEdgeCornerSE', x1: 128, x2: 159, z1: 128, z2: 159, top: 8, below: 8, ux: 1, uz: 1, poleRow: true},
];

test('W1-P2 合成纯角夹具(帧换算+散列相位): 四角自身写入跨尺寸逐格精确相等', () => {
  const problems = [];
  for (const spec of SYNTH_CORNERS) {
    const base = synthCornerRun(160, spec, false);
    assert.ok(base.size > 0, spec.fn + ' 160² 基准写入非空(阳性对照)');
    for (const sz of [240, 320, 480]) {
      const m = synthCornerRun(sz, spec, false);
      let diff = Math.abs(m.size - base.size);
      for (const [k, v] of base) if (m.get(k) !== v) diff++;
      if (diff !== 0) {
        problems.push(spec.fn + ' ' + sz + '² 与 160² 差 ' + diff + ' 格(160²=' +
            base.size + ', ' + sz + '²=' + m.size + ')');
      }
    }
  }
  assert.strictEqual(problems.length, 0, '合成纯角精确口径失配: ' + problems.join(' | '));
});

test('W1-P2 相位注入自证(有牙): 角散列吃世界 x 时精确口径必红而结构式条件同态仍绿', () => {
  const problems = [];
  for (const spec of SYNTH_CORNERS.filter((s) => s.ux === 1)) {
    const base = synthCornerRun(160, spec, false);
    for (const sz of [240, 320, 480]) {
      const m = synthCornerRun(sz, spec, true);
      let diff = Math.abs(m.size - base.size);
      for (const [k, v] of base) if (m.get(k) !== v) diff++;
      if (diff === 0) problems.push(spec.fn + ' ' + sz + '² 注入后仍精确相等(合成口径无牙)');
      /* 结构式条件同态(写入非空且全在角矩形内)=实证结构式口径对相位 bug 盲 */
      const inRect = [...m.keys()].every((k) => {
        const [x, , z] = k.split(',').map(Number);
        return x >= spec.x1 && x <= spec.x2 && z >= spec.z1 && z <= spec.z2;
      });
      if (!(m.size > 0 && inRect)) {
        problems.push(spec.fn + ' ' + sz + '² 结构式条件未保持(预期绿以证盲区): ' + m.size);
      }
    }
  }
  assert.strictEqual(problems.length, 0, '相位注入自证失配: ' + problems.join(' | '));
});


