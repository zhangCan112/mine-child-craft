'use strict';
/* demo ① 清单单测 (js/demo-ratio-registry.js) — node --test (零依赖)
   运行: node --test test/demo-ratio-registry.test.js
   票 T-W2a W2a-02(arch-tw2a-demo-ratio.md §9.1 / §12.1「清单」行): 清单是
   -registry 唯一权威(纯数据, 零函数), 本测试锁三面:
   1. 档位 DEMO_RATIO_TIERS: 三段即 P14 原文(U9 §7.9【设计定稿】逐字, 不增删
      不另起别名), 当前档一句话三句逐字(档一句即限定语〔WA-2〕);
   2. 书签 DEMO_RATIO_BOOKMARKS: 八条(U9 §8.2 稳定锚名「书签 S0–S7」), id 唯一,
      S5 无站位; 有站位的六条(S0–S4 S6)都带 stand.yaw — S3 = 121° 的弧度
      (约 2.1115, U9 v1.0.4【设计定稿】), 其余面北 0(trap #28: 清单存弧度);
      机位 home 坐标逐条誊抄(机位是表 CV-2 的唯一来源, U9 §8.2);
   3. 常量 DEMO_RATIO_CONST: K = 2(WT-K-DEMO 已确认, U9 §6.1) · O = (48,24,64) ·
      平移 T = (32,0,16)(方案 §4.3, 设计线已裁六条件) · 裁片盒 = U9 §4.1 的
      x[48,80) z[64,96) · R = 32 与雾 18/28(槽 DEMO_APRON) · 时刻 tick 0(表 CV-3
      清晨) · 所需平面 240(WT_SIZES 白名单内, 方案 §4.4)。
   4. (W2a-03 扩)实景裁片快照 DEMO_RATIO_LAYOUT: 形状 + 「快照 = 实跑裁片」
      守门(sized-world 装具重跑 home 图, 方案 §10.1 §12.1) + 亚格件守门。
   加载器: vm 共享词法环境(§7.1); 数据经 JSON 往返摊平进宿主域再 deepStrictEqual。
   红相: 文件缺席 = MODULE_NOT_FOUND(装具炸, 方案 §12 预期的红形态); 转绿后
   每条字面断言用变异自证(改一处清单值必红)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const DEG = Math.PI / 180;

function loadRegistry() {
  const ctx = vm.createContext({console,
    location: {search: '?wtSize=160', protocol: 'file:'}}); /* W4-00 钉回归基线档 */
  vm.runInContext(
      fs.readFileSync(path.join(__dirname, '..', 'js', 'demo-ratio-registry.js'), 'utf8'),
      ctx, {filename: 'demo-ratio-registry.js'});
  /* 只挂原引用; JSON 往返在宿主域做(conventions §7.1 铁律 #1: vm 域内 parse
     的产物带 vm 域原型, 宿主 deepStrictEqual 逐原型必假红) */
  vm.runInContext(`
    globalThis.__v = {
      raw: {
        consts: DEMO_RATIO_CONST,
        tiers: DEMO_RATIO_TIERS,
        bookmarks: DEMO_RATIO_BOOKMARKS,
        layout: DEMO_RATIO_LAYOUT,
      },
    };
  `, ctx);
  return JSON.parse(JSON.stringify(ctx.__v.raw));
}

/* ---------- 档位: 三段 = P14 原文, 当前档一句话三句逐字 ---------- */

test('DEMO_RATIO_TIERS: 三段档名与当前档一句话逐字 = U9 §7.9 P14 原文', () => {
  const {tiers} = loadRegistry();
  assert.ok(Array.isArray(tiers), 'tiers 须为数组(宿主 provider.tiers 契约, demo-host-core validate)');
  assert.strictEqual(tiers.length, 3, '只此三档, 不增删(U9 §3.5: 无第四档)');
  assert.deepStrictEqual(tiers.map((t) => t.id), ['now', 'fine', 'small'],
      '档 id 序 = now/fine/small(槽内分段序, id 入口参数安全)');
  assert.deepStrictEqual(tiers.map((t) => t.label),
      ['现状', '按《我的世界》不缩 + 格内细件', '缩小方块'],
      '三段档名逐字 = P14 原文, 一字不改不另起别名(U9 §7.9)');
  assert.deepStrictEqual(tiers.map((t) => t.note), [
    '『现状』只指方块比例与物件建模；三档的人物大小与走动速度相同。',
    '方块不缩小，格子里加半砖 / 楼梯 / 栅栏。',
    '方块缩到一半（1 旧格 = 8 细格），内容按细格重做。',
  ], '当前档一句话三句逐字(U9 §7.9); 档一句即限定语〔WA-2〕');
});

/* ---------- 书签: 八条, id 唯一, 站位与朝向, 机位 home 坐标 ---------- */

/* 机位与站位的期望表(U9 §8.2 逐行誊抄; yaw/pitch 记角度, 断言时换弧度比对)。
   cam.y: 眼高除 S5 外都是 26.62(平地脚 y=25 + 眼高 1.62); S5 抬到 y=30 俯视。 */
const EXPECT_BOOKMARKS = [
  {id: 'S0', label: '全景', cam: {x: 75.5, y: 26.62, z: 74.5, yawDeg: 85, pitchDeg: 5},
    stand: {x: 67.5, z: 76.5, yawDeg: 0}},
  {id: 'S1', label: '门洞', cam: {x: 61.5, y: 26.62, z: 72.5, yawDeg: 180, pitchDeg: 4},
    stand: {x: 61.5, z: 78.5, yawDeg: 0}},
  {id: 'S2', label: '屋角', cam: {x: 69.5, y: 26.62, z: 74.5, yawDeg: 128, pitchDeg: 8},
    stand: {x: 65.5, z: 76.5, yawDeg: 0}},
  {id: 'S3', label: '树下', cam: {x: 61.5, y: 26.62, z: 74.5, yawDeg: 322, pitchDeg: 16},
    stand: {x: 66.5, z: 71.5, yawDeg: 121}},
  {id: 'S4', label: '坡前', cam: {x: 61.5, y: 26.62, z: 74.5, yawDeg: 0, pitchDeg: 4},
    stand: {x: 63.5, z: 70.5, yawDeg: 0}},
  {id: 'S5', label: '对照台', cam: {x: 72, y: 30, z: 92.25, yawDeg: 0, pitchDeg: -36},
    stand: null},
  {id: 'S6', label: '围栏', cam: {x: 57.5, y: 26.62, z: 85.5, yawDeg: 50, pitchDeg: -6},
    stand: {x: 55.5, z: 81.5, yawDeg: 0}},
  {id: 'S7', label: '踩踏', cam: null, stand: null},
];

test('DEMO_RATIO_BOOKMARKS: 八条 S0..S7, id 唯一, 机位站位逐条 = U9 §8.2', () => {
  const {bookmarks} = loadRegistry();
  assert.ok(Array.isArray(bookmarks), 'bookmarks 须为数组(宿主 item.bookmarks 契约)');
  assert.strictEqual(bookmarks.length, 8, '八枚书签(U9 §7.9: 全景/门洞/屋角/树下/坡前/对照台/围栏/踩踏)');
  const ids = bookmarks.map((b) => b.id);
  assert.deepStrictEqual(ids, EXPECT_BOOKMARKS.map((b) => b.id), '书签 id 与序 = S0..S7');
  assert.strictEqual(new Set(ids).size, 8, '书签 id 唯一');
  assert.deepStrictEqual(bookmarks.map((b) => b.label), EXPECT_BOOKMARKS.map((b) => b.label),
      '书签名逐字 = U9 §7.9 的八枚名');
  for (let i = 0; i < 8; i++) {
    const got = bookmarks[i];
    const want = EXPECT_BOOKMARKS[i];
    assert.ok(typeof got.look === 'string' && got.look.length > 0,
        want.id + ' 的 look(看什么判据)非空(G3)');
    if (want.cam === null) {
      assert.strictEqual(got.cam, null, want.id + ' 无固定机位(第三人称跟随)');
    } else {
      assert.ok(got.cam, want.id + ' 有机位');
      assert.strictEqual(got.cam.x, want.cam.x, want.id + ' cam.x');
      assert.strictEqual(got.cam.y, want.cam.y, want.id + ' cam.y(眼高)');
      assert.strictEqual(got.cam.z, want.cam.z, want.id + ' cam.z');
      assert.ok(Math.abs(got.cam.yaw - want.cam.yawDeg * DEG) < 1e-9,
          want.id + ' cam.yaw = ' + want.cam.yawDeg + '°的弧度(trap #28 清单存弧度)');
      assert.ok(Math.abs(got.cam.pitch - want.cam.pitchDeg * DEG) < 1e-9,
          want.id + ' cam.pitch = ' + want.cam.pitchDeg + '°的弧度(正值=仰)');
    }
    if (want.stand === null) {
      assert.strictEqual(got.stand, null, want.id + ' 无人物站位(U9 §8.2)');
    } else {
      assert.ok(got.stand, want.id + ' 有站位');
      assert.strictEqual(got.stand.x, want.stand.x, want.id + ' stand.x');
      assert.strictEqual(got.stand.z, want.stand.z, want.id + ' stand.z');
      if (want.stand.yawDeg === 121) {
        assert.ok(Math.abs(got.stand.yaw - 121 * DEG) < 1e-9,
            'S3 stand.yaw = 121°的弧度(约 2.1115, 正对机位, U9 v1.0.4 终值)');
      } else {
        assert.strictEqual(got.stand.yaw, 0, want.id + ' 面北 yaw 0');
      }
    }
  }
  /* 站位集合的独立复核: S5 无站位, 其余六条(S0..S4 S6)都有 stand.yaw(方案 §12.1) */
  const withStand = bookmarks.filter((b) => b.stand).map((b) => b.id);
  assert.deepStrictEqual(withStand, ['S0', 'S1', 'S2', 'S3', 'S4', 'S6'],
      '有站位的是 S0-S4 与 S6; S5 无人物、S7 自己走');
});

/* ---------- 常量: K / O / T / 裁片盒 / R / 雾 / 时刻 / 所需平面 ---------- */

test('DEMO_RATIO_CONST: K=2, O, 平移 T, 裁片盒, R=32, 雾 18/28, tick 0, 平面 240', () => {
  const {consts} = loadRegistry();
  assert.strictEqual(consts.k, 2, 'K = WT-K-DEMO = 2(PO 定稿确认转正, U9 §6.1)');
  assert.deepStrictEqual(consts.origin, [48, 24, 64], 'O = 裁片西南下角(U9 §6.1)');
  assert.deepStrictEqual(consts.shift, [32, 0, 16],
      'T = (32,0,16): 收掉 U9 式的负坐标, 方案 §4.3(设计线已裁, 六条件)');
  assert.deepStrictEqual(consts.clip, {x0: 48, x1: 80, z0: 64, z1: 96},
      '裁片盒 = U9 §4.1: x∈[48,80) z∈[64,96)(自由走动止步线三档同位)');
  assert.strictEqual(consts.apronR, 32, '延展带 R = 32(槽 DEMO_APRON, U9 §4.1)');
  assert.strictEqual(consts.fogNear, 18, '样例雾 near = 18(槽 DEMO_APRON)');
  assert.strictEqual(consts.fogFar, 28, '样例雾 far = 28(S6 视深核算, U9 §4.1)');
  assert.strictEqual(consts.dayTick, 0, '时刻 = 清晨 tick 0(表 CV-3, dayTime 冻结)');
  assert.strictEqual(consts.planeSize, 240, '所需平面 240(WT_SIZES 白名单内, 方案 §4.4 三重保证)');
});

/* ========== W2a-03 扩: DEMO_RATIO_LAYOUT 实景裁片快照(U9 §4.2) ==========
   形状: {clip, yMin: 12, yMax: 36, cells: {'x,y,z': id}} — cells 是裁片内
   非空气格的稀疏图(home 坐标), 是布局唯一来源(方案 §7.2: 实景坐标誊抄
   U9 §4.2 的替代形态: 探针导出快照进清单, 守门测试用 vm 装具重跑 home 图
   核对逐格一致 — 主线改了出生小屋一带就红)。 */

test('W2a-03 DEMO_RATIO_LAYOUT 形状: 裁片盒与 y 域, cells 稀疏图非空', () => {
  const {layout} = loadRegistry();
  assert.deepStrictEqual(layout.clip, {x0: 48, x1: 80, z0: 64, z1: 96},
      '快照裁片 = U9 §4.1 的 2×2 区块裁片');
  assert.strictEqual(layout.yMin, 12, 'y 域下界 12(档三细格 y′=0, trap #14 地形底)');
  assert.strictEqual(layout.yMax, 36, 'y 域上界 36(trap #14: 最高方块 ≤ home y35)');
  assert.ok(layout.cells && typeof layout.cells === 'object', 'cells 稀疏图在');
  const n = Object.keys(layout.cells).length;
  assert.ok(n > 10000, '快照非空格数(' + n + ')在量级上合理(实跑裁片 1.3 万+), 空图 = 守门失效');
});

test('W2a-03 快照守门: 快照 = vm 重跑 home 图裁片, 逐格一致(双向)', () => {
  const {layout} = loadRegistry();
  const {mkSizedWorld} = require('./helpers/sized-world.js'); /* 导出面解构(缺花括号会把模块对象当工厂) */
  const w = mkSizedWorld({size: 160});
  w.build('home');
  const buf = w.cells();
  const W = w.W;
  const D = w.D;
  const {x0, x1, z0, z1, yMin, yMax, cells} = layout;
  const problems = [];
  for (let x = x0; x < x1; x++) {
    for (let z = z0; z < z1; z++) {
      for (let y = yMin; y < yMax; y++) {
        const real = buf[(y * D + z) * W + x];
        const snap = cells[x + ',' + y + ',' + z];
        if (real === 0 && snap !== undefined) {
          problems.push('快照多记 (' + x + ',' + y + ',' + z + ')=' + snap + '(实跑=空气)');
        } else if (real !== 0 && snap === undefined) {
          problems.push('快照漏记 (' + x + ',' + y + ',' + z + ') 实跑=' + real);
        } else if (real !== 0 && snap !== real) {
          problems.push('快照不符 (' + x + ',' + y + ',' + z + ') 快照=' + snap + ' 实跑=' + real);
        }
      }
    }
  }
  assert.strictEqual(problems.length, 0,
      '快照与实跑裁片逐格一致(主线动了出生小屋一带就红; 清单末尾最多列 20 条)' +
      (problems.length ? ': ' + problems.slice(0, 20).join('; ') : ''));
});

test('W2a-03 快照亚格件守门: 十字片四族在册, 四类之外(门/玻璃板/火把/床/门额牌/篝火/引线)零出现', () => {
  const {layout} = loadRegistry();
  const byId = {};
  for (const k of Object.keys(layout.cells)) {
    const id = layout.cells[k];
    byId[id] = (byId[id] || 0) + 1;
  }
  /* 十字片族(thin 且非实心, 渲染为对角双面): 草丛 40 / 小麦 45 / 蒲公英 61 / 雏菊 62
     — 实跑探针(2026-11-25, .scratch/tw2a-w03-probe.js): 41/12/11/5, 合计 69;
     清件 18 后 = 51(U9 探针口径 39 花草 + 12 熟麦) */
  assert.strictEqual(byId[40], 41, '草丛 41 株');
  assert.strictEqual(byId[45], 12, '熟麦 12 株(农田 4×3)');
  assert.strictEqual(byId[61], 11, '蒲公英 11 株');
  assert.strictEqual(byId[62], 5, '雏菊 5 株');
  assert.strictEqual((byId[40] || 0) + (byId[45] || 0) + (byId[61] || 0) + (byId[62] || 0), 69,
      '十字片合计 69(清件 18 后 = 51, 与 U9 探针对账)');
  /* 四类之外的亚格件零出现(方案 §4.6: 出现即红、回架构补规则, trap #30):
     门 64..67 / 玻璃板 68(档二才由做精件嵌入) / 床 53,69 / 火把 48 / 引线 21 /
     门额牌 80 / 篝火 81,82(thin+solid) */
  const forbidden = [21, 48, 53, 64, 65, 66, 67, 68, 69, 80, 81, 82];
  const found = forbidden.filter((id) => byId[id]);
  assert.strictEqual(found.length, 0,
      '裁片快照零「四类之外」亚格件: ' + (found.length ? found.join(',') : ''));
  /* 南瓜 76(实心, 非亚格)与关键锚点在册 */
  assert.strictEqual(byId[76], 3, '南瓜 3 只(U9 §4.2 A)');
  assert.strictEqual(layout.cells['61,25,78'], undefined, '门洞下格 = 空气(U9 §4.2 A)');
  assert.strictEqual(layout.cells['61,26,78'], undefined, '门洞上格 = 空气');
  assert.strictEqual(layout.cells['60,25,78'], 6, '门洞旁墙 = 木板(小屋在册)');
  assert.strictEqual(layout.cells['58,25,78'], 5, '小屋角柱 = 木头');
});

