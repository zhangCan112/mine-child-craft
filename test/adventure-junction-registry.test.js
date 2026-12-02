'use strict';
/* 交界接口表 (AdventureJunctionRegistry, 术语见 GLOSSARY.md) 同名单测 — node --test (零依赖)
   运行: node --test test/adventure-junction-registry.test.js
   T-FOR-09(impl-plan §B.3 / §A.4-5): U 稿 I.1 接口表与 I.2 避让表两张表独立成
   -registry(§1.10 升格判据: 被四分区建场函数与测试消费, 手滑炸在运行时)。
   断言口径: 锚点表坐标对 U 稿 I.1 现场行号逐行钉值(ref 列=U 稿行号);
   禁入足迹对 U 稿 I.2 现场行号逐行钉值; 消费端断言 = 三巢/两坑/山洞/黑巢丘心
   行对现场源码锚(ADV_NESTS/ADV_PITS/ADV_CAVE 的 160² 内容锚, o=0 平移恒等)逐值
   相等——两张表的坐标书写口径与 loot-registry 同款: 内容坐标书写(= U 稿 480²
   世界系 − 160), advShiftAll 装载期平移派生世界坐标; 160² 钉档 o=(0,0) 值恒等
   书写值。三巢锚 K-09 (204,220)→(44,60)=ADV_NESTS[0] 等是口径自证。
   装载: 160² vm 真引擎件 + adventure-core(require 链, junction-registry 顶层
   advShiftAll 消费 o 权威——装载位在 adventure-core 之后)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const FILE = 'js/adventure-junction-registry.js';

/* 模块在册(红基线首断言: 缺席即红, 消息指向缺席文件——T-FOR-08 门 armed 盲区
   教训: 后续全部断言在「模块在册」状态下跑, 不让红变成装具缺席的影子态) */
let Reg = null;
let loadErr = null;
try {
  Reg = require('../' + FILE);
} catch (e) {
  loadErr = e;
}

/* 160² vm 真引擎件(消费端锚的装载链, 同 test/adventure-core.test.js 惯例) */
const eng = vm.createContext({console: {log() {}, warn() {}, error() {}}, groundTop: () => 24,
  location: {search: '?wtSize=160', protocol: 'file:'}}); /* W4-00 钉回归基线档 */
for (const f of ['js/config.js', 'js/shape-core.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/voxel.js',
  'js/scene-kit.js', 'js/prefab-kit.js', 'js/items-core.js', 'js/inventory-core.js',
  'js/craft-core.js', 'js/drops.js', 'js/cascade-core.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), eng, {filename: f});
}
/* 真件铺 Node 域全局(require 链消费, 同 test/adventure-core.test.js 惯例) */
const api = vm.runInContext(`({
  getBlock, setBlockRaw, blockKey, isOpaque, SceneKit, PrefabKit, Daylight,
  groundTop, BLOCKS, PLAYER, WORLD_W, WORLD_D, WORLD_H,
  B_COAL_ORE, B_IRON_ORE, B_GOLD_ORE, B_DIAMOND_ORE, B_CLAY, B_WATER, B_CRAFT, B_FURNACE,
  B_SAPLING, B_TORCH, B_TNT, B_GRASS_TUFT, B_BED, B_BED_FOOT, DAYLIGHT,
  B_FARMLAND, B_WHEAT_3, B_FLOWER_Y, B_FLOWER_W, B_CACTUS,
  B_WHEAT_0, B_WHEAT_1, B_WHEAT_2, B_SNOW, B_ICE, B_SANDSTONE, B_GLOWSTONE, B_CHEST,
  B_LOOT_CHEST, B_LOOT_CHEST_SMALL, B_SNOWY_GRASS, B_DEAD_BUSH, B_ORCHID,
  B_SNOWY_LEAVES, B_IRON_BLOCK, B_PUMPKIN, B_CARVED_PUMPKIN, B_SPAWNER, B_OBSIDIAN,
  B_PORTAL, B_NETHER_BRICK, B_DOOR, B_DOOR_TOP, B_DOOR_OPEN, B_DOOR_TOP_OPEN,
  B_GLASS_PANE, B_SLAB_PLANKS, B_SLAB_PLANKS_TOP, B_FENCE_PLANKS,
  ITEMS, mkInventory, add, count, remove,
})`, eng);
Object.assign(globalThis, api);
Object.assign(globalThis, require('../js/adventure-spawn-core.js'));
const Core = require('../js/adventure-core.js');
Object.assign(globalThis, Core);
const {mkSizedWorld} = require('./helpers/sized-world.js'); /* 480² 档表值直证(09 评审登记级项) */

/* ---------- 期望表: U 稿 I.1(:1096-1111)逐行抄录, 内容坐标书写(世界值 − 160) ----------
   ref = U 稿 I.1 现场行号(抄录时逐条对过, 漂移即红)。y 缺省 = 地表语义(行可省)。 */
const JUNCTION_ROWS = [
  {id: 'A-COAL-ADIT', x: 105, y: 21, z: 52, z2: 53, ref: ':1096'}, /* 煤硐口两格站位, 硐口 2 宽×3 高 y21~23 */
  {id: 'A-IRON-ADIT', x: 24, y: 20, z: 49, x2: 25, ref: ':1097'}, /* 铁硐口两格站位, 硐口 2 宽×3 高 y20~22 */
  {id: 'A-CAVE-MOUTH', x: 61, z: 10, x2: 62, ref: ':1098'}, /* 山洞口 2 宽(世界 221~222,170) */
  {id: 'A-CAVE-END', x: 61, y: 2, z: 33, x2: 63, ref: ':1099'},
  /* 山洞深端接口站位(世界 221,2,193); x2 = 穴室东界(世界 223 = 源码 c.x2+1,
     I.1 原注「以源码为准」) */
  {id: 'A-N-MINE', x: 78, y: 25, z: -28, ref: ':1100'}, /* 北岭井口 3×3 心(世界 238,25,132) */
  {id: 'A-S-MINE', x: 84, y: 25, z: 188, ref: ':1101'}, /* 南坡井口 3×3 心(世界 244,25,348) */
  {id: 'A-LORD-U', x: 76, y: 3, z: 112, ref: ':1102'}, /* 深暗之主心 TN-D(世界 236,3,272) */
  {id: 'C-U09', x: 76, y: 3, z: 112, ref: ':1103'}, /* U-09 连通点 = TN-D */
  {id: 'C-N07', x: -64, y: 5, z: -80, ref: ':1104'}, /* N-07 连通点(世界 96,5,80) */
  {id: 'C-S07', x: 208, y: 5, z: 224, ref: ':1105'}, /* S-07 连通点(世界 368,5,384) */
  {id: 'C-N09', x: 192, y: 10, z: -60, ref: ':1106'}, /* N-09 连通点(世界 352,10,100) */
  {id: 'C-S08', x: 192, y: 8, z: 158, ref: ':1107'}, /* S-08 连通点(世界 352,8,318) */
  {id: 'SK-1', x: 102, y: 24, z: -68, ref: ':1108'}, /* 落水洞 SK-1 地表口(世界 262,24,92) */
  {id: 'SK-2', x: -62, y: 24, z: 73, ref: ':1109'}, /* 落水洞 SK-2 地表口(世界 98,24,233) */
  {id: 'SK-3', x: 66, y: 24, z: 232, ref: ':1110'}, /* 落水洞 SK-3 地表口(世界 226,24,392) */
  {id: 'A-U09-ESCAPE', x: 87, y: 25, z: 115, ref: ':1111'}, /* U-09 逃生井地表井口心(世界 247,25,275) */
];

/* ---------- 期望表: U 稿 I.2(:1117-1124)显式坐标行抄录 ----------
   N-07/08/09/12/13 与 S-07/08/13/14/15 各按主稿 §3.9.2/§2.8 半径+2, 是引用型行
   (I.2 :1125-1126 无显式坐标), 随 P2 径接线票补行——头注须注记此边界。
   坑两行 y 全深(I.2 :1121-1122 只留「坑下留守」规则), yLo/yHi 缺省 = 全深。 */
const KEEPOUT_ROWS = [
  {id: 'K-09', shape: 'disc', cx: 44, cz: 60, r: 10, yLo: 14, yHi: 23, ref: ':1117'},
  {id: 'K-10', shape: 'disc', cx: 96, cz: 36, r: 16, yLo: 7, yHi: 23, ref: ':1118'},
  {id: 'K-11', shape: 'disc', cx: 20, cz: 16, r: 16, yLo: 7, yHi: 23, ref: ':1119'},
  {id: 'A-DEN', shape: 'rect', x1: 20, x2: 32, z1: 75, z2: 96, yLo: 5, yHi: 25, ref: ':1120'},
  {id: 'COAL-PIT', shape: 'disc', cx: 100, cz: 52, r: 8, ref: ':1121'},
  {id: 'IRON-PIT', shape: 'disc', cx: 24, cz: 44, r: 9, ref: ':1122'},
  {id: 'CAVE', shape: 'rect', x1: 59, x2: 64, z1: 8, z2: 32, yLo: 1, yHi: 27, ref: ':1123'},
  {id: 'K-19', shape: 'disc', cx: 151, cz: 124, r: 10, yLo: 14, yHi: 23, ref: ':1124'},
];

test('模块在册: js/adventure-junction-registry.js 可装载(T-FOR-09 红基线)', () => {
  assert.ok(Reg, FILE + ' 缺席(T-FOR-09 红基线): ' + (loadErr && loadErr.message));
});

test('锚点表 ADV_JUNCTIONS: 16 行 id 唯一, 逐行坐标对 U 稿 I.1 现场行号钉值', () => {
  assert.ok(Reg, '模块缺席, 本测依赖它在册');
  const rows = Reg.ADV_JUNCTIONS;
  assert.ok(Array.isArray(rows), 'ADV_JUNCTIONS 是数组');
  assert.strictEqual(rows.length, JUNCTION_ROWS.length,
      '锚点行数 ' + rows.length + ' = I.1 期望 ' + JUNCTION_ROWS.length);
  const ids = rows.map((r) => r.id);
  assert.strictEqual(new Set(ids).size, ids.length, '锚点 id 唯一: ' + ids.join(','));
  for (const exp of JUNCTION_ROWS) {
    const row = rows.find((r) => r.id === exp.id);
    assert.ok(row, '锚点行在册: ' + exp.id + '(I.1 ' + exp.ref + ')');
    assert.strictEqual(row.x, exp.x, exp.id + '.x(I.1 ' + exp.ref + ' 世界值 − 160)');
    assert.strictEqual(row.z, exp.z, exp.id + '.z(I.1 ' + exp.ref + ' 世界值 − 160)');
    if (exp.y !== undefined) {
      assert.strictEqual(row.y, exp.y, exp.id + '.y(I.1 ' + exp.ref + ')');
    }
    if (exp.z2 !== undefined) {
      assert.strictEqual(row.z2, exp.z2, exp.id + '.z2 双格站位第二格(I.1 ' + exp.ref + ')');
    }
    if (exp.x2 !== undefined) {
      assert.strictEqual(row.x2, exp.x2, exp.id + '.x2 双格站位第二格(I.1 ' + exp.ref + ')');
    }
  }
});

test('禁入足迹 ADV_U_KEEPOUT: 8 显式行 id 唯一, 逐行对 U 稿 I.2 现场行号钉值', () => {
  assert.ok(Reg, '模块缺席, 本测依赖它在册');
  const rows = Reg.ADV_U_KEEPOUT;
  assert.ok(Array.isArray(rows), 'ADV_U_KEEPOUT 是数组');
  assert.strictEqual(rows.length, KEEPOUT_ROWS.length,
      '足迹行数 ' + rows.length + ' = I.2 显式期望 ' + KEEPOUT_ROWS.length +
      '(N/S 引用型五巢行随 P2 径接线票补, 头注注记边界)');
  const ids = rows.map((r) => r.id);
  assert.strictEqual(new Set(ids).size, ids.length, '足迹 id 唯一: ' + ids.join(','));
  for (const exp of KEEPOUT_ROWS) {
    const row = rows.find((r) => r.id === exp.id);
    assert.ok(row, '足迹行在册: ' + exp.id + '(I.2 ' + exp.ref + ')');
    assert.strictEqual(row.shape, exp.shape, exp.id + '.shape(I.2 ' + exp.ref + ')');
    if (exp.shape === 'disc') {
      assert.strictEqual(row.cx, exp.cx, exp.id + '.cx(I.2 ' + exp.ref + ' 世界值 − 160)');
      assert.strictEqual(row.cz, exp.cz, exp.id + '.cz(I.2 ' + exp.ref + ')');
      assert.strictEqual(row.r, exp.r, exp.id + '.r(I.2 ' + exp.ref + ')');
    } else {
      assert.strictEqual(row.x1, exp.x1, exp.id + '.x1(I.2 ' + exp.ref + ')');
      assert.strictEqual(row.x2, exp.x2, exp.id + '.x2(I.2 ' + exp.ref + ')');
      assert.strictEqual(row.z1, exp.z1, exp.id + '.z1(I.2 ' + exp.ref + ')');
      assert.strictEqual(row.z2, exp.z2, exp.id + '.z2(I.2 ' + exp.ref + ')');
    }
    if (exp.yLo !== undefined) {
      assert.strictEqual(row.yLo, exp.yLo, exp.id + '.yLo(I.2 ' + exp.ref + ')');
      assert.strictEqual(row.yHi, exp.yHi, exp.id + '.yHi(I.2 ' + exp.ref + ')');
    } else {
      assert.strictEqual(row.yLo, undefined, exp.id + ' y 全深缺省(I.2 ' + exp.ref + ' 只留坑下留守规则)');
    }
  }
});

test('消费端断言: 三巢/两坑/山洞行对现场源码锚逐值相等(160² o=0 平移恒等)', () => {
  assert.ok(Reg, '模块缺席, 本测依赖它在册');
  const keep = Reg.ADV_U_KEEPOUT;
  const mouth = Reg.ADV_JUNCTIONS.find((r) => r.id === 'A-CAVE-MOUTH');
  /* 三巢: K-09/10/11 = ADV_NESTS[0..2](内容源锚; 160² 下 o=0 表值即现场值) */
  assert.strictEqual(keep.find((r) => r.id === 'K-09').cx, Core.ADV_NESTS[0].x, 'K-09 cx = 近巢 ADV_NESTS[0].x');
  assert.strictEqual(keep.find((r) => r.id === 'K-09').cz, Core.ADV_NESTS[0].z, 'K-09 cz = 近巢 ADV_NESTS[0].z');
  assert.strictEqual(keep.find((r) => r.id === 'K-10').cx, Core.ADV_NESTS[1].x, 'K-10 cx = 中巢 ADV_NESTS[1].x');
  assert.strictEqual(keep.find((r) => r.id === 'K-10').cz, Core.ADV_NESTS[1].z, 'K-10 cz = 中巢 ADV_NESTS[1].z');
  assert.strictEqual(keep.find((r) => r.id === 'K-11').cx, Core.ADV_NESTS[2].x, 'K-11 cx = 远巢 ADV_NESTS[2].x');
  assert.strictEqual(keep.find((r) => r.id === 'K-11').cz, Core.ADV_NESTS[2].z, 'K-11 cz = 远巢 ADV_NESTS[2].z');
  /* 两坑: COAL-PIT/IRON-PIT = ADV_PITS(心与 r 逐值, I.2 与现场同源) */
  assert.strictEqual(keep.find((r) => r.id === 'COAL-PIT').cx, Core.ADV_PITS[0].cx, '煤坑 cx = ADV_PITS[0].cx');
  assert.strictEqual(keep.find((r) => r.id === 'COAL-PIT').cz, Core.ADV_PITS[0].cz, '煤坑 cz = ADV_PITS[0].cz');
  assert.strictEqual(keep.find((r) => r.id === 'COAL-PIT').r, Core.ADV_PITS[0].r, '煤坑 r = ADV_PITS[0].r');
  assert.strictEqual(keep.find((r) => r.id === 'IRON-PIT').cx, Core.ADV_PITS[1].cx, '铁坑 cx = ADV_PITS[1].cx');
  assert.strictEqual(keep.find((r) => r.id === 'IRON-PIT').cz, Core.ADV_PITS[1].cz, '铁坑 cz = ADV_PITS[1].cz');
  assert.strictEqual(keep.find((r) => r.id === 'IRON-PIT').r, Core.ADV_PITS[1].r, '铁坑 r = ADV_PITS[1].r');
  /* 山洞口: A-CAVE-MOUTH = ADV_CAVE 口锚(x1~x2 两宽, zStart) */
  assert.strictEqual(mouth.x, Core.ADV_CAVE.x1, 'A-CAVE-MOUTH.x = ADV_CAVE.x1');
  assert.strictEqual(mouth.x2, Core.ADV_CAVE.x2, 'A-CAVE-MOUTH.x2 = ADV_CAVE.x2');
  assert.strictEqual(mouth.z, Core.ADV_CAVE.zStart, 'A-CAVE-MOUTH.z = ADV_CAVE.zStart');
  /* 山洞足迹包住既有隧道域(I.2 缓冲矩形 ⊇ ADV_CAVE 隧道范围) */
  const cave = keep.find((r) => r.id === 'CAVE');
  const caveCovers = cave.x1 <= Core.ADV_CAVE.x1 && cave.x2 >= Core.ADV_CAVE.x2 &&
      cave.z1 <= Core.ADV_CAVE.zStart && cave.z2 >= Core.ADV_CAVE.zEnd;
  assert.ok(caveCovers, 'CAVE 足迹 ⊇ ADV_CAVE 隧道范围(缓冲语义)');
  /* 黑巢丘心(主稿 §3.9.2 A-DEN 丘心世界 (186,232) → 内容 (26,72)) = ADV_NESTS[3] */
  const den = keep.find((r) => r.id === 'A-DEN');
  assert.ok(Core.ADV_NESTS[3].x >= den.x1 && Core.ADV_NESTS[3].x <= den.x2,
      '黑巢丘心 x ∈ A-DEN 足迹 x 域(主稿 §3.9.2 与 I.2 同源)');
});

test('A-CAVE-END 穴室东界以源码为准: 表内穴室语义锚 = ADV_CAVE.x2 + 1(I.1 :1099 原注)', () => {
  assert.ok(Reg, '模块缺席, 本测依赖它在册');
  /* I.1 原文: 「总纲把穴室东界与第二颗钻写成 224, 源码是 223(c.x2 + 1)——以源码为准」。
     表行主锚是接口站位; 穴室东界语义经 x2 键承载(世界 223 → 内容 63 = ADV_CAVE.x2+1)。 */
  const end = Reg.ADV_JUNCTIONS.find((r) => r.id === 'A-CAVE-END');
  assert.strictEqual(end.x2, Core.ADV_CAVE.x2 + 1, 'A-CAVE-END.x2(穴室东界) = ADV_CAVE.x2 + 1(以源码为准)');
});

test('装载平移: 160² 钉档 o=0 表值恒等内容书写值(装载期 advShiftAll 缺 o 漂移即红)', () => {
  assert.ok(Reg, '模块缺席, 本测依赖它在册');
  const w = Reg.ADV_JUNCTIONS.find((r) => r.id === 'A-COAL-ADIT');
  assert.strictEqual(w.x, 105, '160² 下 A-COAL-ADIT.x = 书写值 105(o=0 恒等)');
  const k = Reg.ADV_U_KEEPOUT.find((r) => r.id === 'K-19');
  assert.strictEqual(k.cx, 151, '160² 下 K-19.cx = 书写值 151(o=0 恒等)');
});

test('装载平移 480² 档表值直证: 三组平移锚 + 禁入 disc 在 o=160 下逐值(评审实证: 160² o=0 分不清恒等回落与真平移)', () => {
  /* 09 评审带回登记级项(T-FOR-11 随票收口): 上述「装载平移」测在 160² o=0
     下恒等回落与真平移不可分辨, 480² 档无直接表值断言——此处以 sized-world
     真装载钉三组平移组各一锚。 */
  const w480 = mkSizedWorld({size: 480});
  const rows = w480.run('ADV_JUNCTIONS');
  const n = rows.find((r) => r.id === 'A-N-MINE');
  assert.deepStrictEqual([n.x, n.y, n.z], [238, 25, 132],
      '480² A-N-MINE = 内容 (78,25,-28) + o(160,160)(单格组真平移)');
  const end = rows.find((r) => r.id === 'A-CAVE-END');
  assert.deepStrictEqual([end.x, end.x2, end.z], [221, 223, 193],
      '480² A-CAVE-END = (61,33) + o(160), x2 = 63+160 = 223(x2 组真平移; 源码东界)');
  const coal = rows.find((r) => r.id === 'A-COAL-ADIT');
  assert.deepStrictEqual([coal.x, coal.z, coal.z2], [265, 212, 213],
      '480² A-COAL-ADIT = (105,52/53) + o(160)(z2 组真平移)');
  const k19 = w480.run('ADV_U_KEEPOUT').find((r) => r.id === 'K-19');
  assert.deepStrictEqual([k19.cx, k19.cz], [311, 284],
      '480² K-19 = 内容 (151,124) + o(160)(禁入 disc 组真平移)');
  /* 〔改造 D3 §10.1 #2 三表同量〕K-09 圆随巢迁位: 生产档 480 = ADV_NESTS[0](内容 (44,60) + o +
     advNestReloc(0)); 增量 (+57,-48) → (261,172), K-09 迁位暂缓开关 false 时恒等 (204,220)——
     交叉登记与巢位行同读一张增量表, 两态都逐值相等 */
  const k09 = w480.run('ADV_U_KEEPOUT').find((r) => r.id === 'K-09');
  assert.deepStrictEqual([k09.cx, k09.cz], w480.run('[ADV_NESTS[0].x, ADV_NESTS[0].z]'),
      '480² K-09 圆心 = ADV_NESTS[0](消费端逐值相等, 档位与暂缓开关无关)');
  const k09On = w480.run('ADV_NEST_RELOC480_K09_ON');
  assert.deepStrictEqual([k09.cx, k09.cz], k09On ? [261, 172] : [204, 220],
      '480² K-09 圆心 = ' + (k09On ? '(261,172) 新址' : '(204,220) 旧址(迁位暂缓: 内环W环8 路床压新址)'));
});

test('表职责边界: 两表独立成表(各自导出, 无嵌套引用), N/S 引用型足迹边界在头注注记', () => {
  assert.ok(Reg, '模块缺席, 本测依赖它在册');
  assert.notStrictEqual(Reg.ADV_JUNCTIONS, Reg.ADV_U_KEEPOUT, '两表是两个独立导出');
  const src = fs.readFileSync(path.join(ROOT, FILE), 'utf8');
  assert.ok(/N-07|N\/S 稿|§3\.9\.2/.test(src) || src.indexOf('引用型') >= 0,
      '头注注记 N/S 引用型足迹行的补行边界(T-FOR-10 P2 径接线时补)');
  /* 头注坐标口径自证: 书写口径注记(= 480² 世界系 − 160)与 T-FOR-06 登记的
     N/S/U 坐标系校准提示(T-FOR-10/11 接线时对表) */
  assert.ok(src.indexOf('480') >= 0, '头注写明坐标口径(480² 世界系 − 160 内容书写)');
});
