'use strict';
/* ============================================================
   T-FOR-13 家区建场(K-01 家 + K-02 复活保障三件 + K-03 家标风车)
   · 建场集成面 — node --test (零依赖)
   ------------------------------------------------------------
   票面: impl-plan §B.3 T-FOR-13(小屋周边/农田扩容/畜栏两道门/广场枢纽件;
   复活保障三件 16 根已点灯柱+门灯+应急食盒 K-02-C1; 家标风车
   PrefabKit.place('windmill-tower') 缺省静态叶片+顶灯+压平区一行;
   灯柱等引导物件纯消费 paths-core T-FOR-15 实体件, 不内联不收编)。
   规格权威: K 稿 B.1/B.2/B.3/F.1(N-K12)/F.4 + 主稿 §4.2(R-G3 按块计)/
   D.5(光距核算); 规格单源 test/helpers/t13-spec-tables.js(内容坐标 =
   480 世界 − 160, 160² o={0,0} 恒等书写值)。
   建场四件(§B.3 共同验收): ① 160² 快照重定基线(SNAP_160.home 随绿方
   重登记) + 差分 ⊆ 申报足迹(t13 家区包络); ② 越界哨兵零命中(四档);
   ③ 480² 耗时 ≤1.5x; ④ 真清扫器零移除。
   票面专项验收: 常亮光源计数 ≤24(R-G3 按块计口径, 差分法执法);
   出生点→农田/畜栏门每格方块光 ≥1(K 稿 B.2 H2, 真 light-core 探针);
   R-G8——本票落位蓝图行不含 stilt-hut 且家区足迹零储物箱 51。
   红因: 本文件全部「红」标用例对未实体化的家区建场为红(建场后世界
   读数缺席, ERR_ASSERTION; 零 ReferenceError——消费缝 paths-core 五件
   与 PrefabKit 三行在册性单列「钉」段自证)。
   口径裁决(红方, 2026-12-01):
   · 已点灯柱 = paths-core advLampPost(2 高圆石柱)后补顶格火把 48——
     消费不收编(N-K01 灯柱=柱体+顶格火把或空, 灭形即 15 件原样)。
   · H2 「路」= 建场铺装面(屋西小径/门口段/南下段+门格+目的畦),
     不走草地抄线(路径格集在 t13 helper 单源, 锚点切比雪夫采样)。
   · 巢心光距断言吃 D.5 规划位(K-10/K-11/K-19 巢心 P1 未实体化,
     规划位坐标是规格权威) + K-09 实体巢心加真光场六邻 <8 复测
     (灯柱圈落地不得破近巢平息门基线)。
   · 门 armed 义务: 本票纯建场面, 零壳层接线、零消费行旗标激活点
     (压平区行不带 only480, 两档都生效)——无 armed/休眠影子面,
     判据全走建场后世界读数; 维度门红线(advDim==='overworld' 门)
     无触及点(零 modes/adventure.js 改动)。
   · 快照族连坐适配随本票红方修测批: forecourt/k-core 差分足迹补
     T-FOR-15 南瓜搬迁两点登记缺漏 + 并入 t13 家区足迹; loot-build/
     paths-build 差分基线前滚 515b3f6(本票施工基线)并扩足迹——
     沿革链见各文件头注。
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {execSync} = require('node:child_process');
const {mkSizedWorld} = require('./helpers/sized-world.js');
const t13 = require('./helpers/t13-spec-tables.js');
const t14 = require('./helpers/t14-spec-tables.js'); /* 〔T-FOR-14 修测批二〕差分足迹并集扩 T14 支 */

const t16 = require('./helpers/t16-spec-tables.js'); /* T-FOR-16 簇足迹单源(480 差分
   面支与远圈回撤豁免, 返工适配 2026-12-01) */
const CascadeLib = require('../js/cascade-core.js');

const ROOT = path.join(__dirname, '..');
const BASE = '515b3f6f38edb42800fd3cb3a39aafcc6790084e'; /* 集成 tip(本票施工基线;
   经理合并点验证修正(underground-build 交叉锁重定+T09 孤儿 require 清退)
   已随 merge 并入) */

/* 方块 id(config.js 在册数值; 字面引用——宿主域无 config 具名常量,
   k-core/loot-build 同款口径) */
const ID = {
  lamp: 19, torch: 48, glowstone: 34, /* 常亮光源(R-G3 按块计三类) */
  cobble: 4, log: 5, planks: 6, leaves: 7, water: 24, farmland: 41,
  wheat3: 45, stoneBrick: 13, woolWhite: 52, door: 64, doorTop: 65,
  pumpkin: 76, roofTile: 79, chestSmall: 72, campfireOut: 82,
  hay: 58, shirt: 15, comb: 16, quartz: 17, brickRed: 9,
};

/* ============ 差分装具(同文件顺序执行, 惰性建一次) ============ */
const WORLDS = {};
function worldFor(size, old) {
  const key = size + (old ? 'o' : 'n');
  if (!WORLDS[key]) {
    const opts = {size};
    if (old) {
      opts.sources = {
        'js/adventure-core.js': execSync('git show ' + BASE + ':js/adventure-core.js',
            {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8'),
        'js/adventure-k-core.js': execSync('git show ' + BASE + ':js/adventure-k-core.js',
            {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8'),
      };
    }
    const w = mkSizedWorld(opts);
    const t0 = Date.now();
    w.build('home');
    w.ms = Date.now() - t0;
    WORLDS[key] = w;
  }
  return WORLDS[key];
}
function diffCells(w, a, b) {
  const out = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      const x = i % w.W;
      const t = (i - x) / w.W;
      const z = t % w.D;
      const y = (t - z) / w.D;
      out.push([x, y, z]);
    }
  }
  return out;
}

/* T-FOR-16 远圈密度回撤豁免(判据思路同 adventure-grove-build 的
   makeRetractJudge, 红方修测 2026-12-01 根干柱带归属): 差异格旧值 ∈ {5,7}
   且新值出 {5,7}, 且 ±2 邻域存在旧世界原木干柱、该柱列 advNewlandBand ===
   far——远圈散布树整棵回撤(ADV_NEWLAND.tree.far 0.0008→0.0004 密度槽)的
   合法效应; 柱列判据带缓存(每列一次 vm 往返) */
function makeFarRetractJudge(oldW) {
  const a = oldW.cells();
  const W = oldW.W;
  const D = oldW.D;
  const at = (x, y, z) => a[(y * D + z) * W + x];
  const colCache = {};
  return function isFarRetract(x, y, z, oc, nc) {
    if (!((oc === 5 || oc === 7) && nc !== 5 && nc !== 7)) return false;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const cx = x + dx;
        const cz = z + dz;
        const key = cx + ',' + cz;
        if (!(key in colCache)) {
          let band = null;
          for (let yy = 20; yy <= 45; yy++) {
            if (at(cx, yy, cz) === 5) {
              band = oldW.run('advNewlandBand(' + cx + ',' + cz + ')');
              break;
            }
          }
          colCache[key] = band;
        }
        if (colCache[key] === 'far') return true;
      }
    }
    return false;
  };
}

/* ============ 段 0 消费缝在册(T-FOR-15 实体件与蓝图行, 钉) ============ */

test('T-FOR-13 钉: paths-core 五件与 PrefabKit 三行在册(纯消费缝自证, 零收编)', () => {
  const w = worldFor(160, false);
  for (const fn of ['advLampPost', 'advColdFire', 'advSignStone', 'advHomeWayStone',
    'advTakeoffPad']) {
    assert.strictEqual(w.run('typeof ' + fn), 'function',
        'paths-core 消费缝 ' + fn + ' 在册(T-FOR-15 实体件, 本票纯消费)');
  }
  for (const row of ['windmill-tower', 'scarecrow', 'hencoop']) {
    assert.strictEqual(w.run('PrefabKit.footOf("' + row + '", 0, 24, 0) !== null'), true,
        '蓝图行 ' + row + ' 在册(PrefabKit, K 稿 F.2 复用件)');
  }
});

/* ============ 段 1 K-01 小屋周边(K 稿 B.1, 红) ============ */

test('T-FOR-13 红 K01-a: 门灯与檐下应急食盒(160² 世界 (221,27,238)/(220,25,237))', () => {
  const w = worldFor(160, false);
  assert.strictEqual(w.cell(61, 27, 78), ID.lamp,
      '门灯: 门楣 (61,27,78) 木板墙须换灯块 19(K 稿 B.1 门灯行; 光 15 夜态家标)');
  assert.strictEqual(w.cell(60, 25, 77), ID.chestSmall,
      '应急食盒 K-02-C1: (60,25,77)=72(K 稿 B.1 ②/B.2 H3; 登记表 T1 食物专表)');
});

test('T-FOR-13 红 K01-b: 屋西小径在册(门口到农田西南角锚链圆石间断铺, 顶上可走)', () => {
  const w = worldFor(160, false);
  const top = (x, z) => 24 + w.run('advHeightAt(' + x + ',' + z + ')');
  let hits = 0;
  for (const [x, z] of t13.WEST_PATH_ANCHORS) {
    assert.strictEqual(w.cell(x, top(x, z), z), ID.cobble,
        '屋西小径锚点 (' + x + ',' + z + ') y' + top(x, z) + ' 圆石(K 稿 B.1 小径链)');
    assert.strictEqual(w.cell(x, top(x, z) + 1, z), 0,
        '小径锚点顶上无物(可走): (' + x + ',' + z + ')');
    hits++;
  }
  assert.ok(hits >= 6, '小径锚点六点全核(有牙): ' + hits);
  /* 间断铺语言(advBuildPath 同式): 链上中段抽点 (x+z) 偶格在册 */
  assert.strictEqual(w.cell(57, top(57, 80), 80), ID.cobble,
      '小径南直线段中点 (57,80) 偶格圆石(间断铺)');
});

test('T-FOR-13 红 K01-c: 农田扩容——东畦保底畦熟麦+空耕地+畦东水路+西畦全空', () => {
  const w = worldFor(160, false);
  const p = t13.EAST_PLOT;
  for (let x = p.x1; x <= p.x2; x++) {
    for (let z = p.z1; z <= p.z2; z++) {
      assert.strictEqual(w.cell(x, 24, z), ID.farmland,
          '东畦耕地 (' + x + ',24,' + z + ')=41(K 稿 B.1 东畦 x[228,231]z[245,248])');
      if (z <= p.wheatZ2) {
        assert.strictEqual(w.cell(x, 25, z), ID.wheat3,
            '保底畦熟麦 (' + x + ',25,' + z + ')=45(z∈[85,87] 4×3)');
      } else {
        assert.strictEqual(w.cell(x, 25, z), 0,
            '空耕地顶上无物 (' + x + ',25,' + z + ')(z=88 「等着你来种」)');
      }
    }
  }
  for (let z = p.z1; z <= p.z2; z++) {
    assert.strictEqual(w.cell(t13.EAST_WATER_X, 24, z), ID.water,
        '畦东水路 (72,24,' + z + ')=24(与初始农田西缘水路同语言)');
  }
  const q = t13.WEST_PLOT;
  for (let x = q.x1; x <= q.x2; x++) {
    for (let z = q.z1; z <= q.z2; z++) {
      assert.strictEqual(w.cell(x, 24, z), ID.farmland,
          '西畦空耕地 (' + x + ',24,' + z + ')=41(6 格)');
      assert.strictEqual(w.cell(x, 25, z), 0,
          '西畦全空 (' + x + ',25,' + z + ')=空气(不给熟麦)');
    }
  }
});

test('T-FOR-13 红 K01-d: 稻草人五格(scarecrow 锚 (68,24,89) 镇维度同款锚法)', () => {
  const w = worldFor(160, false);
  const s = t13.SCARECROW;
  assert.strictEqual(w.cell(s.x, s.y, s.z), ID.log, '桩 (68,24,89)=5(dy0 原木桩嵌平地面)');
  assert.strictEqual(w.cell(s.x, s.y + 1, s.z), ID.shirt, '衣 (68,25,89)=15(蓝羊毛贴身)');
  assert.strictEqual(w.cell(s.x - 1, s.y + 1, s.z), ID.planks, '横臂左 (67,25,89)=6');
  assert.strictEqual(w.cell(s.x + 1, s.y + 1, s.z), ID.planks, '横臂右 (69,25,89)=6');
  assert.strictEqual(w.cell(s.x, s.y + 2, s.z), ID.pumpkin, '南瓜头 (68,26,89)=76');
});

test('T-FOR-13 红 K01-e: 畜栏两道门(64/65 换原位栅栏)+饮水槽+鸡窝+料堆+踏石保留', () => {
  const w = worldFor(160, false);
  for (const g of t13.PEN_GATES) {
    assert.strictEqual(w.cell(g.x, 25, g.z), ID.door,
        '畜栏' + g.name + ' (' + g.x + ',25,' + g.z + ')=64(K 稿 B.1 门行)');
    assert.strictEqual(w.cell(g.x, 26, g.z), ID.doorTop,
        '畜栏' + g.name + '门上叶 (' + g.x + ',26,' + g.z + ')=65');
  }
  for (const [x, z] of t13.PEN_TROUGH) {
    assert.strictEqual(w.cell(x, 24, z), ID.water,
        '饮水槽 (' + x + ',24,' + z + ')=24(嵌平)');
  }
  const h = t13.HENCOOP;
  for (let dx = 0; dx <= 1; dx++) {
    for (let dz = 0; dz <= 1; dz++) {
      assert.strictEqual(w.cell(h.x + dx, 24, h.z + dz), ID.hay,
          '鸡窝干草台 (' + (h.x + dx) + ',24,' + (h.z + dz) + ')=58(2×2 嵌平)');
    }
  }
  for (const hx of [h.x, h.x + 1]) {
    assert.strictEqual(w.cell(hx, 25, h.z), ID.woolWhite, '鸡身 (' + hx + ',25,' + h.z + ')=52');
    assert.strictEqual(w.cell(hx, 26, h.z), ID.comb, '鸡冠 (' + hx + ',26,' + h.z + ')=16');
  }
  for (const [x, y, z] of t13.FODDER) {
    assert.strictEqual(w.cell(x, y, z), ID.leaves, '料堆树叶 (' + x + ',' + y + ',' + z + ')=7');
  }
  assert.strictEqual(w.cell(t13.STEPPING.x, t13.STEPPING.y, t13.STEPPING.z), ID.cobble,
      '踏石 (55,25,82)=4 保留(翻越彩蛋不动, K 稿 B.1 ⑥)');
});

/* ============ 段 2 K-01 广场枢纽(K 稿 B.1 ⑥, 红) ============ */

test('T-FOR-13 红 K01-f: 广场枢纽——已点灯柱 P1/P2+冷篝火+家向石+两路标石+起飞坪', () => {
  const w = worldFor(160, false);
  for (const l of t13.LAMPS_PLAZA) {
    assert.strictEqual(w.cell(l.x, 25, l.z), ID.cobble,
        '广场灯柱 ' + l.name + ' 柱基 (' + l.x + ',25,' + l.z + ')=4');
    assert.strictEqual(w.cell(l.x, 26, l.z), ID.cobble,
        '广场灯柱 ' + l.name + ' 柱身 (' + l.x + ',26,' + l.z + ')=4');
    assert.strictEqual(w.cell(l.x, 27, l.z), ID.torch,
        '广场灯柱 ' + l.name + ' 已点 (' + l.x + ',27,' + l.z + ')=48');
  }
  const f = t13.PLAZA_FIRE;
  assert.strictEqual(w.cell(f.x, f.y, f.z), ID.campfireOut,
      '广场冷篝火 (87,25,77)=82(熄灭态, 无光)');
  const way = t13.PLAZA_WAY;
  assert.strictEqual(w.cell(way.x, 25, way.z), ID.cobble,
      '家向石尖格 (85,25,77)=4(尖指西)');
  /* 尖指西 = 臂向反方向(东)张开(ADV_WAY_ARMS.W: [1,-1],[2,-2],[1,1],[2,2]) */
  for (const [ax, az] of [[1, -1], [2, -2], [1, 1], [2, 2]]) {
    assert.strictEqual(w.cell(way.x + ax, 25, way.z + az), ID.cobble,
        '家向石臂格 (' + (way.x + ax) + ',25,' + (way.z + az) + ')=4');
  }
  const se = t13.SIGN_EAST;
  assert.strictEqual(w.cell(se.x, se.y, se.z), ID.cobble, '东路标石垛 (91,25,77)=4');
  assert.strictEqual(w.cell(se.x, se.y + 1, se.z), se.top,
      '东路标石顶 (91,26,77)=' + se.top + '(陶橙瓦, 东/镇)');
  const sw = t13.SIGN_SW;
  assert.strictEqual(w.cell(sw.x, sw.y, sw.z), ID.cobble, '西南路标石垛 (76,25,89)=4');
  assert.strictEqual(w.cell(sw.x, sw.y + 1, sw.z), sw.top,
      '西南路标石顶 (76,26,89)=' + sw.top + '(灯块 19, 点灯人设施, 常亮)');
  /* 家门起飞坪(N-K05): 圈 8 格圆石换石砖 13 嵌平 y24, 中心留圆石 4 */
  const tk = t13.TAKEOFF;
  for (const [dx, dz] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
    assert.strictEqual(w.cell(tk.x + dx, 24, tk.z + dz), ID.stoneBrick,
        '起飞坪圈 (' + (tk.x + dx) + ',24,' + (tk.z + dz) + ')=13(石砖换圆石, 嵌平不动高度)');
    assert.strictEqual(w.cell(tk.x + dx, 25, tk.z + dz), 0,
        '起飞坪圈顶上无物 (' + (tk.x + dx) + ',25,' + (tk.z + dz) + ')');
  }
  assert.strictEqual(w.cell(tk.x, 24, tk.z), ID.cobble,
      '起飞坪中心 (84,24,85)=4 留圆石(放篝火的格)');
});

test('T-FOR-13 钉 K01-g: 家门起飞坪滑翔落区零新件(15×15 内容 [77,91]x[78,92] y25+ 差分零变化; 家区件落地后才有牙)', () => {
  const oldW = worldFor(160, true);
  const newW = worldFor(160, false);
  const a = oldW.cells();
  const b = newW.cells();
  const r = t13.LANDING_RECT;
  const bad = [];
  for (let x = r.x1; x <= r.x2; x++) {
    for (let z = r.z1; z <= r.z2; z++) {
      for (let y = 25; y < newW.H; y++) {
        const i = (y * newW.D + z) * newW.W + x;
        if (a[i] !== b[i]) bad.push(x + ',' + y + ',' + z + ':' + a[i] + '->' + b[i]);
      }
    }
  }
  /* 〔D1-impl-2 防爆〕本文件各「清单 ⊆ 空」断言只断长度: Node 24 的 deepStrictEqual(大数组, [])
      失败路径按元素拼消息会吃光整机内存(13.9 万元素实测 90GB), 样本与总数已在消息里 */
  assert.strictEqual(bad.length, 0,
      '滑翔落区 y25+ 差分零变化(R-G11 落区无高于 1 格新件; 两棵核心橡树不动): ' +
      bad.slice(0, 6).join(' ') + (bad.length > 6 ? ' 等 ' + bad.length : ''));
});

/* ============ 段 3 K-02 复活保障三件(K 稿 B.2, 红) ============ */

test('T-FOR-13 红 K02-a: 灯柱圈 16 根逐根在册(圆石 y25·y26+顶火把 y27, 外沿 r≈25)', () => {
  const w = worldFor(160, false);
  for (const l of t13.LAMPS_LIT) {
    assert.strictEqual(w.cell(l.x, 25, l.z), ID.cobble,
        '灯柱 ' + l.name + ' 柱基 (' + l.x + ',25,' + l.z + ')=4(K 稿 B.2 灯位表)');
    assert.strictEqual(w.cell(l.x, 26, l.z), ID.cobble,
        '灯柱 ' + l.name + ' 柱身 (' + l.x + ',26,' + l.z + ')=4');
    assert.strictEqual(w.cell(l.x, 27, l.z), ID.torch,
        '灯柱 ' + l.name + ' 已点 (' + l.x + ',27,' + l.z + ')=48');
  }
  /* 外沿对齐 r≈25(K 稿: 「L1~L11 这 11 根的外沿对齐在 r≈25 上」) */
  const cx = 61;
  const cz = 81; /* 小屋中心 C 内容 (61,81) = 480 (221,241) */
  for (const l of t13.LAMPS_LIT.slice(0, 11)) {
    const d = Math.hypot(l.x - cx, l.z - cz);
    assert.ok(d >= 21 && d <= 27,
        '外沿灯柱 ' + l.name + ' 离 C=' + d.toFixed(1) + ' 在 r≈25 圈带 [21,27](设计值 ' + l.r + ')');
  }
});

/* 光照探针(k-core 同范式): 从建场世界抽家区盒, 真 config BLOCKS +
   真 light-core computeAll; sky 全零——断言面是方块光(H2 原文)。 */
const eng = vm.createContext({console: {log() {}, warn() {}, error() {}},
  location: {search: '?wtSize=160', protocol: 'file:'}});
for (const f of ['js/config.js', 'js/light-core.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), eng, {filename: f});
}
const probeCompute = vm.runInContext(
    '(function (read, W, D, H, sky, block) {\n' +
    '  LightCore.computeAll(read, W, D, H, LightCore.mkPolicy(BLOCKS), sky, block);\n' +
    '})', eng);
/* 盒: 家区全域 x∈[35,95] y∈[16,32] z∈[48,112]。路径格集距盒缘 ≥19,
   光衰减半径 13 内传播不出凸包——盒外恒实心不产生假暗。 */
const BOX = {x0: 35, y0: 16, z0: 48, w: 61, h: 17, d: 65};
function boxLit(world, places) {
  const buf = world.cells();
  const vox = new Uint8Array(BOX.w * BOX.h * BOX.d);
  const idx = (x, y, z) =>
    ((y - BOX.y0) * BOX.d + (z - BOX.z0)) * BOX.w + (x - BOX.x0);
  for (let x = 0; x < BOX.w; x++) {
    for (let y = 0; y < BOX.h; y++) {
      for (let z = 0; z < BOX.d; z++) {
        const wx = BOX.x0 + x;
        const wy = BOX.y0 + y;
        const wz = BOX.z0 + z;
        vox[idx(wx, wy, wz)] = buf[(wy * world.D + wz) * world.W + wx];
      }
    }
  }
  for (const p of places) vox[idx(p[0], p[1], p[2])] = p[3];
  const read = (x, y, z) => {
    if (x < 0 || y < 0 || z < 0 || x >= BOX.w || y >= BOX.h || z >= BOX.d) {
      return 3;
    }
    return vox[idx(BOX.x0 + x, BOX.y0 + y, BOX.z0 + z)];
  };
  const sky = new Uint8Array(vox.length);
  const block = new Uint8Array(vox.length);
  probeCompute(read, BOX.w, BOX.d, BOX.h, sky, block);
  return (x, y, z) => {
    const lx = x - BOX.x0;
    const ly = y - BOX.y0;
    const lz = z - BOX.z0;
    if (lx < 0 || ly < 0 || lz < 0 || lx >= BOX.w || ly >= BOX.h || lz >= BOX.d) {
      return 0;
    }
    return block[idx(x, y, z)];
  };
}

test('T-FOR-13 红 K02-b(H2): 出生点格方块光 ≥8(门灯曼哈顿 4, K 稿核算 11)', () => {
  const w = worldFor(160, false);
  const lit = boxLit(w, []);
  const at = lit(61, 25, 76);
  assert.ok(at >= 8, '出生点格 (61,25,76) 方块光须 ≥8(K 稿 B.2 H2: 到门灯距 4): got ' + at);
});

test('T-FOR-13 红 K02-c(H2): 出生→农田/东畦/畜栏东门三路每格方块光 ≥1(真光场)', () => {
  const w = worldFor(160, false);
  const lit = boxLit(w, []);
  for (const p of t13.LIGHT_PATHS) {
    const dark = [];
    for (const [x, z] of p.cells) {
      const v = lit(x, 25, z);
      if (v < 1) dark.push(x + ',' + z + '=' + v);
    }
    assert.strictEqual(dark.length, 0,
        p.name + ' 路径每格方块光 ≥1(K 稿 B.2 H2): 暗格=' + dark.slice(0, 8).join(' ') +
        (dark.length > 8 ? ' 等 ' + dark.length : ''));
  }
});

test('T-FOR-13 钉 K02-d: K-09 巢心六邻方块光 <8 复测(灯柱圈落地不破平息门基线; 绿期真验)', () => {
  const w = worldFor(160, false);
  const lit = boxLit(w, []);
  /* 巢心 (49,19,60) 本体 glow 5(A.7-2 挡光), 六邻取最大 */
  let mx = 0;
  for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const v = lit(49 + dx, 19 + dy, 60 + dz);
    if (v > mx) mx = v;
  }
  assert.ok(mx < 8, 'K-09 巢心六邻最大方块光须 <8(未平息基线, R-G7/灯柱圈 ≥17 不犯): got ' + mx);
});

test('T-FOR-13 红 K02-e(D.5): 21 盏申报光源到四处巢心规划位菱形格距 ≥17(表核算)', () => {
  for (const n of t13.NEST_HEARTS) {
    let best = Infinity;
    let who = '';
    for (const s of t13.LIGHT_SOURCES) {
      const d = Math.abs(s.x - n.x) + Math.abs(s.y - n.y) + Math.abs(s.z - n.z);
      if (d < best) {
        best = d;
        who = s.name;
      }
    }
    assert.ok(best >= 17,
        n.name + ' 巢心 (' + n.x + ',' + n.y + ',' + n.z + ') 到最近光源 ' + who +
        ' 菱形距 ' + best + ' ≥17(K 稿 D.5 光距核算)');
  }
});

test('T-FOR-13 红 K02-f(R-G3): 常亮光源按块计——新增光源集=申报 21 格, ≤24', () => {
  const LIGHT_IDS = [ID.lamp, ID.torch, ID.glowstone];
  const scan = (w) => {
    const buf = w.cells();
    const set = new Set();
    for (let i = 0; i < buf.length; i++) {
      if (LIGHT_IDS.includes(buf[i])) {
        const x = i % w.W;
        const t = (i - x) / w.W;
        const z = t % w.D;
        const y = (t - z) / w.D;
        set.add(x + ',' + y + ',' + z);
      }
    }
    return set;
  };
  const before = scan(worldFor(160, true));
  const after = scan(worldFor(160, false));
  const added = [...after].filter((k) => !before.has(k));
  const declared = new Set(t13.LIGHT_SOURCES.map((s) => s.x + ',' + s.y + ',' + s.z));
  const extra = added.filter((k) => !declared.has(k));
  assert.strictEqual(extra.length, 0,
      '新增常亮光源格 ⊆ 申报 21 格(R-G3 按块计, 灯柱火把 18+灯块 3): 多余=' +
      extra.slice(0, 8).join(' ') + (extra.length > 8 ? ' 等 ' + extra.length : ''));
  assert.strictEqual(added.length, t13.LIGHT_SOURCES.length,
      '新增常亮光源恰 ' + t13.LIGHT_SOURCES.length + ' 盏(申报集逐格在册, 无漏装): 实 ' + added.length);
  assert.ok(added.length <= 24,
      '常亮光源计数 ' + added.length + ' ≤24(票面 R-G3 口径; K 稿 F.4 本票 21 盏)');
});

/* ============ 段 4 K-03 家标风车(K 稿 B.3, 红) ============ */

test('T-FOR-13 红 K03-a: 风车塔基 6×6 石砖+南门洞+顶灯(锚 (72,24,95) 缺省 sailStatic)', () => {
  const w = worldFor(160, false);
  const m = t13.WINDMILL;
  for (let x = m.base.x1; x <= m.base.x2; x++) {
    for (let z = m.base.z1; z <= m.base.z2; z++) {
      assert.strictEqual(w.cell(x, 24, z), ID.stoneBrick,
          '塔基 (' + x + ',24,' + z + ')=13(石砖 6×6, dy0 基座)');
    }
  }
  assert.strictEqual(w.cell(m.door.x, m.door.y1, m.door.z), 0, '门洞下 (72,25,97)=0(朝南)');
  assert.strictEqual(w.cell(m.door.x, m.door.y2, m.door.z), 0, '门洞上 (72,26,97)=0');
  assert.strictEqual(w.cell(m.topLamp.x, m.topLamp.y, m.topLamp.z), ID.lamp,
      '风车顶灯 (72,35,95)=19(锥尖上方 1 格, 夜态家标; place 后直写)');
});

test('T-FOR-13 红 K03-b: 叶轮缺省静态在册(轴心南瓜+四臂肋与帆面抽点, z=98 平面)', () => {
  const w = worldFor(160, false);
  const m = t13.WINDMILL;
  assert.strictEqual(w.cell(m.hub.x, m.hub.y, m.hub.z), ID.pumpkin,
      '叶轮轴心 (72,32,98)=76(南瓜亮橙, dy8 轮面 z=258)');
  /* 缺省 bladeSpan 4: 四臂肋(dz=3 平面)与错位帆抽点(上臂帆 (-1,10,3)=木板) */
  assert.strictEqual(w.cell(m.hub.x, m.hub.y + 2, m.hub.z), ID.quartz,
      '上臂肋 (72,34,98)=17(石英 accent dy10)');
  assert.strictEqual(w.cell(m.hub.x - 1, m.hub.y + 2, m.hub.z), ID.planks,
      '上臂帆 (71,34,98)=6(木板 blade, 肋西错位)');
  assert.strictEqual(w.cell(m.hub.x + 4, m.hub.y, m.hub.z), ID.quartz,
      '东臂肋 (76,32,98)=17(dx=4 臂顶)');
  assert.strictEqual(w.cell(m.hub.x + 3, m.hub.y + 1, m.hub.z), ID.planks,
      '东臂帆 (75,33,98)=6(肋上错位 dx=3,dy=9)');
  assert.strictEqual(w.cell(m.hub.x - 4, m.hub.y - 1, m.hub.z), ID.planks,
      '西臂帆 (68,31,98)=6(肋下错位 dx=-4,dy=7)');
});

test('T-FOR-13 红 K03-c: K-03-C1 风车箱+压平区行在册+南瓜三位不动', () => {
  const w = worldFor(160, false);
  const m = t13.WINDMILL;
  assert.strictEqual(w.cell(m.chest.x, m.chest.y, m.chest.z), ID.chestSmall,
      'K-03-C1 (71,25,98)=72(门前东侧檐下; 登记表 T1)');
  /* 掷骰命中(rnd 任意值: T1 食物/照明/50% 小材料, 这里只证登记取表链通) */
  const roll = w.run('advLootTableAt(231, 25, 258, true) !== null');
  assert.strictEqual(roll, true, '480 世界系 (231,25,258) 登记命中 K-03-C1(查表非空)');
  /* 压平区行(K 稿 B.3: ADV_FLATS 加 {cx:232,cz:255,r:10}) */
  const flats = w.run('ADV_FLATS');
  const row = flats.find((f) => f.cx === 72 && f.cz === 95);
  assert.ok(row, 'ADV_FLATS 在册风车压平行 {cx:72,cz:95}(480 (232,255))');
  assert.strictEqual(row.r, 10, '压平半径 r=10(K 稿: 不碰南段小径铺装高度)');
  assert.strictEqual(w.run('advHeightAt(72,95)'), 0, '风车心高度场归 0(压平生效, 160²)');
  assert.strictEqual(w.run('advHeightAt(232,255)'), 0, '480 档世界系 (232,255) 高度场归 0(两档生效)');
  /* 南瓜三位不动(K 稿 B.3: 全在塔基外 ≥1 格; G9 搬迁后现网值) */
  for (const [px, pz] of t13.PUMPKINS) {
    assert.ok(px < m.base.x1 || px > m.base.x2 || pz < m.base.z1 || pz > m.base.z2,
        '南瓜位 (' + px + ',' + pz + ') 在塔基足迹外(≥1 格)');
    assert.strictEqual(w.cell(px, 25, pz), ID.pumpkin,
        '南瓜位 (' + px + ',25,' + pz + ')=76(建场后仍为南瓜, 不被风车压占)');
  }
});

/* ============ 段 5 R-G8(红) ============ */

test('T-FOR-13 红 RG8: 本票落位蓝图行不含 stilt-hut, 家区足迹零储物箱 51', () => {
  const w = worldFor(160, false);
  const src = fs.readFileSync(path.join(ROOT, 'js/prefab-kit.js'), 'utf8');
  /* 本票消费的三行在册且 stilt-hut 不在本票消费清单(K 稿 F.2: K 不复用该行) */
  for (const row of ['scarecrow', 'hencoop', 'windmill-tower']) {
    assert.ok(src.indexOf('\'' + row + '\':') >= 0, '蓝图行 ' + row + ' 在册(本票消费)');
  }
  const buf = w.cells();
  let hits = 0;
  const where = [];
  for (let x = 39; x <= 92; x++) {
    for (let z = 56; z <= 106; z++) {
      for (let y = 20; y <= 42; y++) {
        if (buf[(y * w.D + z) * w.W + x] === 51) {
          hits++;
          if (where.length < 6) where.push(x + ',' + y + ',' + z);
        }
      }
    }
  }
  assert.strictEqual(hits, 0,
      '家区足迹(申报包络)零 B_CHEST(51)(R-G8: stilt-hut 缺省 chest:true 不得落下; ' +
      '全场景零 51 由 loot-build 钉): ' + where.join(' '));
});

/* ============ 段 6 建场四件(§B.3, 红) ============ */

test('T-FOR-13 建场① 红: 160² 差分——基线 515b3f6 旧源码 vm vs 本票, 差异格 ⊆ 申报足迹 ∪ T-FOR-11 批 B 六域 ∪ p 回填矿石域且非空', () => {
  const oldW = worldFor(160, true);
  const newW = worldFor(160, false);
  const a = oldW.cells();
  const b = newW.cells();
  assert.strictEqual(a.length, b.length, '同档世界字节数一致(160²)');
  const diff = diffCells(newW, a, b);
  /* T-FOR-11 并入融合(经理二轮口径: 支并支纯加法): t13 足迹单源 + T11 批 B
     六域(硐道×2/TN-V/金腔/富脉×2, 与 dress-build T11_FP 同表语义)+ p 回填
     矿石域(ADV_ORES[].p 差异面 = 全图散布减簇, 新旧值 ∈ {石头3, 四矿 36..39}
     封闭转移即随票合法; 基线 515b3f6 不含 11 面) */
  const ORE_DOMAIN_11 = [3, 36, 37, 38, 39];
  const rects = t13.footprintRects({x: 0, z: 0});
  const t14o = {x: 0, z: 0};
  const outside = diff.filter(([x, y, z]) => {
    if (t13.inRects(rects, x, y, z)) return false;
    /* 〔T-FOR-14 修测批二〕T14 支(t14 自带 y 门 [16,36]) */
    if (t14.inRects(t14.footprintRects(t14o), x, y, z)) return false;
    const in11 = x >= 105 && x <= 123 && z >= 51 && z <= 54 ? true :
        x >= 8 && x <= 25 && z >= 48 && z <= 51 ? true :
        x >= 59 && x <= 63 && z >= 33 && z <= 38 ? true :
        x >= 66 && x <= 71 && z >= 32 && z <= 37 ? true :
        x >= 109 && x <= 126 && z >= 36 && z <= 51 ? true :
        x >= 0 && x <= 17 && z >= 40 && z <= 47;
    if (in11) return false;
    const i = (y * newW.D + z) * newW.W + x;
    return ORE_DOMAIN_11.indexOf(a[i]) < 0 || ORE_DOMAIN_11.indexOf(b[i]) < 0;
  });
  assert.strictEqual(outside.length, 0,
      '160² 差异格 ⊆ 申报足迹(家区包络 x[39,92]z[56,106] y[20,42]) ∪ T-FOR-11 批 B 六域 ∪ p 回填矿石域: 足迹外=' +
      outside.slice(0, 8).map((c) => c.join(',')).join(' ') +
      (outside.length > 8 ? ' 等 ' + outside.length : '') + '(实差 ' + diff.length + ' 格)');
  assert.ok(diff.length >= 1, '差异非空(家区实体化落地, 重定基线有据, 快照锁有牙)');
});

test('T-FOR-13 建场①③ 红: 480² 差分 ⊆ 申报足迹(平移派生) ∪ T-FOR-11 批 B 六域 ∪ p 回填矿石域 + 耗时 ≤1.5x(读数进回执)', () => {
  const oldW = worldFor(480, true);
  const newW = worldFor(480, false);
  assert.strictEqual(newW.oob().length, 0, '480 越界写哨兵零命中(建场②复钉)');
  const rects = t13.footprintRects(newW.run('ADV_O'));
  const t14o = newW.run('ADV_O');
  /* T-FOR-11 面(160² 同判, 六域世界坐标 = 内容 + 160): 见 160² 测内注 */
  const ORE_DOMAIN_11 = [3, 36, 37, 38, 39];
  /* T-FOR-16 面支(返工适配 2026-12-01, fbadc47「六支并存」同先例): 簇足迹
     (t16 单源, 世界坐标随 o 派生) ∪ 远圈密度回撤域(簇建场与 tree.far
     0.0004 只在 480 生产档武装; 面溢入=判据加豁免支, 非基线前滚) */
  const o16 = newW.run('ADV_O');
  const rects16 = t16.footprintRects(o16);
  const isFarRetract = makeFarRetractJudge(oldW);
  const bufO = oldW.cells();
  const bufN = newW.cells();
  const diff = diffCells(newW, bufO, bufN);
  const outside = diff.filter(([x, y, z]) => {
    if (t13.inRects(rects, x, y, z)) return false;
    /* 〔T-FOR-14 修测批二〕T14 支(t14 自带 y 门 [16,36]) */
    if (t14.inRects(t14.footprintRects(t14o), x, y, z)) return false;

    if (t16.inRects(rects16, x, y, z)) return false;
    const in11 = x >= 265 && x <= 283 && z >= 211 && z <= 214 ? true :
        x >= 168 && x <= 185 && z >= 208 && z <= 211 ? true :
        x >= 219 && x <= 223 && z >= 193 && z <= 198 ? true :
        x >= 226 && x <= 231 && z >= 192 && z <= 197 ? true :
        x >= 269 && x <= 286 && z >= 196 && z <= 211 ? true :
        x >= 160 && x <= 177 && z >= 200 && z <= 207;
    if (in11) return false;
    const i = (y * newW.D + z) * newW.W + x;
    if (ORE_DOMAIN_11.indexOf(bufO[i]) >= 0 && ORE_DOMAIN_11.indexOf(bufN[i]) >= 0) return false;
    return !isFarRetract(x, y, z, bufO[i], bufN[i]);
  });
  assert.strictEqual(outside.length, 0,
      '480² 差异格 ⊆ 申报足迹(o={160,160} 派生) ∪ T-FOR-11 批 B 六域(世界系) ∪ p 回填矿石域 ∪ T16 簇足迹 ∪ 远圈回撤域: 足迹外=' +
      outside.slice(0, 8).map((c) => c.join(',')).join(' ') +
      (outside.length > 8 ? ' 等 ' + outside.length : '') + '(实差 ' + diff.length + ' 格)');
  assert.ok(diff.length >= 1, '480² 差异非空(家区件全档生成)');
  assert.ok(newW.ms <= oldW.ms * 1.5 + 100,
      'advBuildWorld 480² 耗时超基线 1.5x 即停(建场③): old=' + oldW.ms + 'ms new=' + newW.ms + 'ms');
});

test('T-FOR-13 建场② 钉: 160/240/320/480 四档建场越界写哨兵零命中(家区件边界, 绿期真验)', () => {
  for (const size of [160, 240, 320, 480]) {
    const w = worldFor(size, false);
    assert.strictEqual(w.oob().length, 0, size + '² 越界写哨兵零命中');
  }
});

test('T-FOR-13 建场④ 钉: 家区建场世界过真清扫器 CascadeCore.cascadeSweep 零移除(料堆叶落地后真验)', () => {
  const w = worldFor(160, false);
  const blocks = {};
  for (const k of Object.keys(w.run('BLOCKS'))) {
    const b = w.run('BLOCKS[' + k + ']');
    const nb = {};
    if (b.fell) nb.fell = true;
    if (b.thin != null) nb.thin = b.thin;
    if (b.fall) nb.fall = true;
    if (b.solid === false) nb.solid = false;
    if (b.need) nb.need = {id: b.need.id, dist: b.need.dist};
    blocks[+k] = nb;
  }
  const policy = CascadeLib.mkPolicy(blocks);
  const W = w.W;
  const H = w.H;
  const D = w.D;
  const snap = Buffer.from(w.cells());
  const read = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D) ?
    0 : snap[(y * D + z) * W + x];
  const write = (x, y, z, id) => {
    snap[(y * D + z) * W + x] = id;
  };
  /* 树叶件自查(料堆 3 片菱形 4 格内有原木——畜栏角柱 (40,90) y25/26) */
  for (const [x, y, z] of t13.FODDER) {
    const d = Math.min(Math.abs(x - 40) + Math.abs(y - 25) + Math.abs(z - 90),
        Math.abs(x - 40) + Math.abs(y - 26) + Math.abs(z - 90));
    assert.ok(d <= 4, '料堆叶 (' + x + ',' + y + ',' + z + ') 距角柱原木菱形 ' + d + ' ≤4');
  }
  const removed = CascadeLib.cascadeSweep(read, write, policy, W, H, D);
  assert.strictEqual(removed.length, 0,
      '真清扫器零移除(料堆叶有依, 家区全部树叶件过扫; 建场④)');
});

test('T-FOR-13 钉: 家区建场确定性(两次建场哈希逐字一致, 建场零 Math.random)', () => {
  const a = mkSizedWorld({size: 160});
  a.build('home');
  const b = mkSizedWorld({size: 160});
  b.build('home');
  assert.strictEqual(a.hash(), b.hash(), '两次 160² 建场 sha256 一致(零随机红线)');
});
