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
