'use strict';
/* 手持物注册表 (js/held-item.js) 单测 — node --test (零依赖)
   运行: node --test test/held-item.test.js
   加载器: 同一 vm context 依次执行 config.js + items-core.js + held-item.js —
   精确镜像浏览器 <script defer> 的共享词法环境(held-item.js 顶层零 THREE;
   defFor 调用期才读 BLOCKS/ITEMS, 故两件表模块同境先载, 见其文件头) */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadHeld() {
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'items-core.js', 'held-item.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext('globalThis.__h = { HeldItems, PLAYER, BLOCKS, ITEMS };', ctx);
  return ctx.__h;
}

/* ============ def 防错网: 以后加武器漏字段当场红 ============ */

test('默认手持物: PLAYER.heldItem 指向 defs 里的合法条目', () => {
  const {HeldItems, PLAYER} = loadHeld();
  assert.strictEqual(typeof PLAYER.heldItem, 'string');
  assert.ok(HeldItems.defs[PLAYER.heldItem], 'defs 里应有 ' + PLAYER.heldItem);
});

/* ============ 两层共享动画参数: equip 半程秒数收口一份 (design D6) ============ */

test('EQUIP_HALF 值锚: HeldItems.equipHalf === 0.14(Avatar/HandView 装备动画两层同拍, 防漂移)', () => {
  const {HeldItems} = loadHeld();
  assert.strictEqual(HeldItems.equipHalf, 0.14);
});

test('剑在注册表: 手工模板 = 铁剑像素薄片(下界换剑口径已退役, 条目留存为工具剑族模板)', () => {
  const {HeldItems} = loadHeld();
  const sword = HeldItems.defs['sword'];
  assert.ok(sword, 'defs 里应有 sword');
  assert.strictEqual(sword.label, '剑');
  /* MC 正典: 剑 = 16×16 贴图挤出薄片(item/handheld→builtin/generated,
     原版资产无 3D 盒几何 — docs/mc-sword-model-research.md §1), bow 同管线 */
  assert.strictEqual(sword.parts.length, 1, '单 art 薄片部件');
  assert.strictEqual(sword.parts[0].art, 'sword_iron', '模板观感=铁剑(art 键=ITEM_PIX 工具键)');
  assert.ok(sword.parts[0].d < sword.parts[0].w * 0.2, '薄片(厚远小于宽)');
});

test('弓在注册表: 键名与物品 id 逐字一致(bow_item)——Avatar.setItem 直用, 战斗政策在模式层', () => {
  const {HeldItems} = loadHeld();
  const bow = HeldItems.defs['bow_item'];
  assert.ok(bow, 'defs 里应有 bow_item(与 items-core 物品 id 一致)');
  assert.strictEqual(bow.label, '弓');
  /* 回归防线: 旧键 'bow' 与物品 id 不匹配——defFor('bow_item') 曾因此落到
     mkPlateDef 灰色薄片兜底, 手里拿的不是弓 */
  assert.strictEqual(HeldItems.defFor('bow_item'), bow,
      'defFor(bow_item) 应命中 defs 条目而非薄片兜底');
  assert.ok(bow.parts[0].art === 'bow_item',
      '弓部件带 art 字段(MC item/generated 像素挤出薄片正典)');
});

test('def 形状: 每个手持物具备 部件表/握持/挥击/待机 四组数据', () => {
  const {HeldItems} = loadHeld();
  const v3 = (a) => Array.isArray(a) && a.length === 3 && a.every((n) => typeof n === 'number');
  for (const [id, def] of Object.entries(HeldItems.defs)) {
    assert.strictEqual(typeof def.label, 'string', id + ' label');
    assert.ok(Array.isArray(def.parts) && def.parts.length > 0, id + ' parts 非空');
    for (const p of def.parts) {
      ['w', 'h', 'd'].forEach((k) => assert.strictEqual(typeof p[k], 'number', id + ' part.' + k));
      assert.ok(p.w > 0 && p.h > 0 && p.d > 0, id + ' part 尺寸为正');
      assert.ok(v3(p.pos), id + ' part.pos 三元数');
      assert.strictEqual(typeof p.color, 'number', id + ' part.color');
    }
    assert.ok(v3(def.grip.pos), id + ' grip.pos 三元数');
    assert.ok(v3(def.grip.rot), id + ' grip.rot 三元数');
    assert.ok(def.swing.dur > 0, id + ' swing.dur 为正');
    assert.ok(def.swing.amp > 0, id + ' swing.amp 为正');
    assert.strictEqual(typeof def.swing.curlZ, 'number', id + ' swing.curlZ');
    assert.ok(def.sway.idle >= 0, id + ' sway.idle 非负');
  }
});

/* ============ 工具参数化 (mkToolDef): 镐/斧/剑/锹 × 四阶 ============ */
/* 期望值独立于实现: 命名与色板照工单 T4 / 设计稿 §3.1 抄录 */
const KIND_NAMES = {pick: '镐', axe: '斧', sword: '剑', shovel: '锹'};
const TIER_NAMES = {wood: '木', stone: '石', iron: '铁', diamond: '钻石'};
const TIER_HEAD_COLORS = {
  wood: 0x8a5a2b, stone: 0x8a8f98, iron: 0xd8dde4, diamond: 0x4ee1d2,
};

test('工具 def 注册: 4 种 × 4 阶共 16 键(kind_tier 命名, 键名与物品 id 一致)', () => {
  const {HeldItems} = loadHeld();
  for (const kind of Object.keys(KIND_NAMES)) {
    for (const tier of Object.keys(TIER_NAMES)) {
      const id = kind + '_' + tier;
      const def = HeldItems.defs[id];
      assert.ok(def, 'defs 里应有 ' + id);
      assert.strictEqual(def.label, TIER_NAMES[tier] + KIND_NAMES[kind], id + ' label');
    }
  }
});
test('四阶色板: 每个工具 def 至少一个部件色等于该阶材质色', () => {
  const {HeldItems} = loadHeld();
  for (const tier of Object.keys(TIER_HEAD_COLORS)) {
    for (const kind of Object.keys(KIND_NAMES)) {
      const def = HeldItems.defs[kind + '_' + tier];
      assert.ok(
          def.parts.some((p) => p.color === TIER_HEAD_COLORS[tier]),
          kind + '_' + tier + ' 应含 ' + tier + ' 阶色板部件');
    }
  }
});

test('四阶剑 = 同形换色板像素薄片: 单 art 部件, art 键=物品 id, 阶色留作挤出侧面(MC 正典: 换板不换形)', () => {
  const {HeldItems} = loadHeld();
  for (const tier of Object.keys(TIER_NAMES)) {
    const def = HeldItems.defs['sword_' + tier];
    assert.strictEqual(def.parts.length, 1, 'sword_' + tier + ' 单薄片部件');
    assert.strictEqual(def.parts[0].art, 'sword_' + tier, 'art 键与物品 id 逐字一致(ITEM_PIX 工具键)');
    assert.strictEqual(def.parts[0].color, TIER_HEAD_COLORS[tier], '阶色留作挤出侧面单色');
    assert.ok(def.parts[0].d < def.parts[0].w * 0.2, '薄片(厚远小于宽)');
  }
});

test('mkToolDef 工厂: 越界 kind/tier 显式抛错, 不静默产出残缺 def', () => {
  const {HeldItems} = loadHeld();
  assert.throws(() => HeldItems.mkToolDef('hammer', 'wood'), /kind/);
  assert.throws(() => HeldItems.mkToolDef('pick', 'leather'), /tier/,
      '皮革无工具行(PIX_TIER 仅扩有工具物品的金银两阶)');
});

/* ============ swingPose: 挥击关节角的纯数学 ============ */

test('swingPose 端点归零: 加法叠加无跳变的前提', () => {
  const {HeldItems} = loadHeld();
  const def = HeldItems.defs['hoe'];
  for (const p of [0, 1]) {
    const s = HeldItems.swingPose(p, def);
    assert.ok(Math.abs(s.x) < 1e-9, 'p=' + p + ' x 应为 0');
    assert.ok(Math.abs(s.z) < 1e-9, 'p=' + p + ' z 应为 0');
  }
});

test('swingPose 中段达峰: p=0.5 时 x=amp, z=curlZ(规格的工作示例)', () => {
  const {HeldItems} = loadHeld();
  const def = HeldItems.defs['hoe'];
  const s = HeldItems.swingPose(0.5, def);
  assert.ok(Math.abs(s.x - def.swing.amp) < 1e-9);
  assert.ok(Math.abs(s.z - def.swing.curlZ) < 1e-9);
});

test('swingPose 上升段向前加深(0.1 → 0.25 更大)', () => {
  const {HeldItems} = loadHeld();
  const def = HeldItems.defs['hoe'];
  assert.ok(HeldItems.swingPose(0.25, def).x > HeldItems.swingPose(0.1, def).x);
});

/* ============ 惰性 def (defFor): 方块本体 / 薄片 / 棒 / 空手 ============
   MC 口径见 docs/mc-held-item-render-research.md: 方块=缩小的方块本体
   (block model 单 16³ element, 顶/侧可异色), 非方块物品=挤出薄片,
   木棍用工具握法(handheld, 按用途不按类目), 空槽=空手 */

test('defFor: 工具/武器直通 defs(同一引用, 不另建)', () => {
  const {HeldItems} = loadHeld();
  assert.strictEqual(HeldItems.defFor('hoe'), HeldItems.defs['hoe']);
  assert.strictEqual(HeldItems.defFor('sword_iron'), HeldItems.defs['sword_iron']);
});

test('defFor 方块: 木板 → 单 box 方块本体, 正方体且色取 BLOCKS.all', () => {
  const {HeldItems, BLOCKS} = loadHeld();
  const def = HeldItems.defFor('planks');
  assert.ok(def, 'planks 应有 def');
  assert.strictEqual(def.label, BLOCKS[6].name);
  assert.strictEqual(def.parts.length, 1);
  assert.strictEqual(def.parts[0].w, def.parts[0].h);
  assert.strictEqual(def.parts[0].h, def.parts[0].d); /* 正方体 */
  const c = BLOCKS[6].all;
  assert.strictEqual(def.parts[0].color,
      (Math.round(c[0]*255) << 16) | (Math.round(c[1]*255) << 8) | Math.round(c[2]*255));
});

test('defFor 方块双色: 原木(top≠side) → 侧面主体 + 顶/底端面盖三件', () => {
  const {HeldItems, BLOCKS} = loadHeld();
  const hex = (c) => (Math.round(c[0]*255) << 16) | (Math.round(c[1]*255) << 8) | Math.round(c[2]*255);
  const def = HeldItems.defFor('log');
  assert.strictEqual(def.parts.length, 3, '主体 + 顶盖 + 底盖');
  assert.strictEqual(def.parts[0].color, hex(BLOCKS[5].side)); /* 主体=侧面色 */
  assert.strictEqual(def.parts[1].color, hex(BLOCKS[5].top)); /* 顶盖=端面色 */
  assert.strictEqual(def.parts[2].color, hex(BLOCKS[5].bottom)); /* 底盖=端面色 */
});

test('defFor 数字方块 id 直认: 建造调色板的创造专属方块(无物品条目)也能拿', () => {
  const {HeldItems} = loadHeld();
  const def = HeldItems.defFor(17); /* 石英(BUILD_PALETTE 在册, 无 ITEMS 条目) */
  assert.ok(def, '数字方块 id 应有 def');
  assert.strictEqual(def.label, '石英');
});

test('defFor 薄片: 苹果/煤/铁锭 → 单色薄板(厚远小于宽), label 取 ITEMS.name', () => {
  const {HeldItems} = loadHeld();
  for (const id of ['apple', 'coal', 'iron_ingot']) {
    const def = HeldItems.defFor(id);
    assert.ok(def, id + ' 应有 def');
    assert.strictEqual(def.parts.length, 1);
    assert.ok(def.parts[0].d < def.parts[0].w * 0.5, id + ' 应是薄片');
  }
  assert.strictEqual(HeldItems.defFor('apple').label, '苹果');
});

test('defFor 棒状: 木棍 → 细长棒(工具握法; vanilla 木棍用 handheld, 按用途不按类目)', () => {
  const {HeldItems} = loadHeld();
  const def = HeldItems.defFor('stick');
  assert.ok(def, 'stick 应有 def');
  assert.ok(def.parts[0].h > def.parts[0].w * 4, '细长棒');
});

/* ============ 火把: 贴墙薄块(wall 全表唯一) → 细棒+炭头, 不落方块本体 ============
   MC 口径: 手持火把与世界内 pushTorch 共用同一 2×10×2px 专用小盒模型
   (mc-torch-model-research §1.2), 既不是方块本体小立方也不是十字片 */

test('defFor 火把: 物品 id 与数字方块 id 均为细棒+炭头两件(断面 2px, 总长 10px), 不再是 0.38 小立方', () => {
  const {HeldItems} = loadHeld();
  for (const id of ['torch', 48]) {
    const def = HeldItems.defFor(id);
    assert.ok(def, id + ' 应有 def');
    assert.strictEqual(def.label, '火把');
    assert.strictEqual(def.parts.length, 2, id + ' 棍身+炭头两件');
    const total = def.parts.reduce((s, p) => s + p.h, 0);
    assert.ok(Math.abs(total - 0.625) < 1e-9, id + ' 总长 0.625 格(MC 专用小盒 10px 正典)');
    for (const p of def.parts) {
      assert.strictEqual(p.w, 0.125, id + ' 断面宽 2px');
      assert.strictEqual(p.d, 0.125, id + ' 断面厚 2px');
    }
    assert.ok(total > def.parts[0].w * 4, id + ' 细长观感(整体长细比 5:1, 与木棍同族)');
  }
});

test('defFor 火把炭头取块色: 顶部部件色 = BLOCKS[48].all(亮端火色; 单一数据源, 改块色手持跟随)', () => {
  const {HeldItems, BLOCKS} = loadHeld();
  const c = BLOCKS[48].all;
  const def = HeldItems.defFor('torch');
  assert.strictEqual(def.parts[def.parts.length - 1].color,
      (Math.round(c[0]*255) << 16) | (Math.round(c[1]*255) << 8) | Math.round(c[2]*255));
});

test('mkTorchDef 工厂: 非 wall 方块与越界 id → null(defFor 落回方块本体路径, 不误伤实心块)', () => {
  const {HeldItems} = loadHeld();
  assert.strictEqual(HeldItems.mkTorchDef(6), null, '木板是实心方块, 不归火把工厂');
  assert.strictEqual(HeldItems.mkTorchDef(999), null);
});

test('defFor 空手: null/未注册 → null(MC 口径: 空槽=裸手)', () => {
  const {HeldItems} = loadHeld();
  assert.strictEqual(HeldItems.defFor(null), null);
  assert.strictEqual(HeldItems.defFor('nope'), null);
});

test('惰性 def 形状: 工厂产物同样 parts/grip/swing/sway 四组齐全', () => {
  const {HeldItems} = loadHeld();
  const v3 = (a) => Array.isArray(a) && a.length === 3 && a.every((n) => typeof n === 'number');
  for (const id of ['planks', 'log', 17, 'apple', 'stick', 'coal', 'torch']) {
    const def = HeldItems.defFor(id);
    assert.ok(Array.isArray(def.parts) && def.parts.length > 0, id + ' parts 非空');
    for (const p of def.parts) {
      ['w', 'h', 'd'].forEach((k) => assert.ok(typeof p[k] === 'number' && p[k] > 0, id + ' part.' + k));
      assert.ok(v3(p.pos), id + ' part.pos 三元数');
      assert.strictEqual(typeof p.color, 'number', id + ' part.color');
    }
    assert.ok(v3(def.grip.pos) && v3(def.grip.rot), id + ' grip 三元数');
    assert.ok(def.swing.dur > 0 && def.swing.amp > 0, id + ' swing 为正');
    assert.ok(def.sway.idle >= 0, id + ' sway 非负');
  }
});

/* ============ T1: 第一人称 fp 姿态两族 + swingView + swap ============
   正典数值(docs/mc-first-person-hand-research.md Q4/Q3)与折算口径
   (design D3/D6)见 js/held-item.js 的 fp 常量块注释; 期望值独立于实现抄录 */

test('fp 形状: defFor 全路径产物含 fp 且 pos/rot/scale 三键齐(工具/锄/剑/弓/方块两形/薄片/棒)', () => {
  const {HeldItems} = loadHeld();
  const v3 = (a) => Array.isArray(a) && a.length === 3 && a.every((n) => typeof n === 'number');
  const ids = [
    ...Object.keys(HeldItems.defs), /* 16 工具 + hoe/sword/bow_item 手工条目 */
    'planks', 'log', 17, /* 方块两形: 单色盒(木板/石英) + top/side 三件盒(原木) */
    'apple', 'stick', 'torch', /* 薄片/棒/火把(惰性工厂路径) */
  ];
  for (const id of ids) {
    const def = HeldItems.defFor(id);
    assert.ok(def, id + ' 应有 def');
    assert.ok(def.fp, id + ' 缺 fp');
    assert.ok(v3(def.fp.pos), id + ' fp.pos 三元数');
    assert.ok(v3(def.fp.rot), id + ' fp.rot 三元数');
    assert.ok(typeof def.fp.scale === 'number' && def.fp.scale > 0, id + ' fp.scale 为正');
  }
});

test('fp 族正确: 方块两形=方块族(rotY 45°/scale1), 工具/锄/弓/薄片/棒=手持物族(rot[-90,25]°), 剑=对角补偿档(RZ70°)', () => {
  const {HeldItems} = loadHeld();
  /* 期望值独立于实现: 正典折算(mc-first-person-hand-research Q4)照常量注释抄录
     —— 方块 [0,45,0]/scale0.40(本体 0.38 已内建 → 1.0);
        手持物 [0,-90,25]+[1.13,3.2,1.13]/16+0.68(工具全长 ~0.85 → 0.68/0.85≈0.8) */
  const BLOCK = {pos: [0, 0, 0], rot: [0, 0.785, 0], scale: 1.0};
  const HAND = {pos: [1.13 / 16, 3.2 / 16, 1.13 / 16], rot: [0, -1.5708, 0.4363], scale: 0.8};
  /* 剑例外档期望值独立于实现抄录: sprite 对角 45° 补偿(held-item.js FP_SWORD) */
  const SWORD = {pos: [1.13 / 16, 3.2 / 16, 1.13 / 16], rot: [0, -1.5708, 1.2217], scale: 0.8};
  const eq3 = (actual, want, tag) => {
    assert.ok(Array.isArray(actual) && actual.length === 3, tag + ' 三元数');
    actual.forEach((n, i) => assert.ok(Math.abs(n - want[i]) < 1e-9, tag + ' 第' + i + '分量'));
  };
  const same = (def, F, tag) => {
    eq3(def.fp.pos, F.pos, tag + ' fp.pos');
    eq3(def.fp.rot, F.rot, tag + ' fp.rot');
    assert.strictEqual(def.fp.scale, F.scale, tag + ' fp.scale');
  };
  /* 方块族: 单色盒(木板) + top/side 三件盒(原木) + 数字方块 id(石英) + 工厂直调 */
  for (const id of ['planks', 'log', 17]) same(HeldItems.defFor(id), BLOCK, '方块 ' + id);
  /* 手持物族: defs 全部 20 条(弓/剪刀正典 display 与 handheld 同值=继承)逐一 + 薄片 + 棒 */
  for (const [id, def] of Object.entries(HeldItems.defs)) {
    if (id === 'sword' || id.startsWith('sword_')) continue; /* 剑族(模板+五阶)=对角补偿档, 断言见下 */
    same(def, HAND, '手持物 ' + id);
  }
  same(HeldItems.defs.sword, SWORD, '剑模板(对角补偿档 RZ70°)');
  same(HeldItems.mkToolDef('sword', 'iron'), SWORD, '工具剑工厂(对角补偿档)');
  same(HeldItems.defFor('apple'), HAND, '薄片 apple');
  same(HeldItems.defFor('stick'), HAND, '棒 stick');
  same(HeldItems.defFor('torch'), HAND, '火把 torch(手持态正典 handheld 族)');
  same(HeldItems.mkToolDef('pick', 'iron'), HAND, '工具工厂直调');
});

test('defFor 兜底: 手滑产物缺 fp → 回落手持物族(不炸、观感可用), 正常路径引用恒等不受影响', () => {
  const {HeldItems} = loadHeld();
  HeldItems.defs['__future'] = {label: '未来手滑', parts: [], swing: {dur: 0.24, amp: 1.3, curlZ: 0}, sway: {idle: 0.03}};
  const def = HeldItems.defFor('__future');
  assert.ok(def.fp, '兜底应有 fp');
  assert.strictEqual(def.fp.scale, 0.8, '回落手持物族 scale');
  assert.strictEqual(HeldItems.defFor('hoe'), HeldItems.defs['hoe'], '有 fp 条目仍原引用');
});

test('swingView 端点归零 + 越界钳制: p=0/1 与越界值全零(与 swingPose 同纪律)', () => {
  const {HeldItems} = loadHeld();
  const def = HeldItems.defs['hoe'];
  for (const p of [0, 1, -0.3, 1.7]) {
    const s = HeldItems.swingView(p, def);
    for (const k of ['px', 'py', 'pz', 'rx', 'ry']) {
      assert.ok(Math.abs(s[k]) < 1e-9, 'p=' + p + ' ' + k + ' 应为 0');
    }
  }
});

test('swingView 中段: px<0(横扫前送) pz<0(前伸) rx/ry<0(劈砍), 幅度随 swing.amp 归一(基线 1.3)', () => {
  const {HeldItems} = loadHeld();
  for (const id of ['hoe', 'sword', 'bow_item', 'pick_diamond']) {
    const def = HeldItems.defs[id];
    for (const p of [0.15, 0.35, 0.5, 0.7, 0.9]) {
      const s = HeldItems.swingView(p, def);
      assert.ok(s.px < 0, id + ' p=' + p + ' px 应为负(前送)');
      assert.ok(s.pz < 0, id + ' p=' + p + ' pz 应为负(前伸)');
      assert.ok(s.rx < 0 && s.ry < 0, id + ' p=' + p + ' rx/ry 应为负(劈砍/摆头)');
    }
  }
  /* 归一: 偏移 ∝ swing.amp/1.3(锄 1.3=正典全额, 剑 1.6 更阔) */
  const hoe = HeldItems.defs['hoe'];
  const sword = HeldItems.defs['sword'];
  const ratio = HeldItems.swingView(0.5, sword).px / HeldItems.swingView(0.5, hoe).px;
  assert.ok(Math.abs(ratio - sword.swing.amp / hoe.swing.amp) < 1e-9, '幅度按 amp/1.3 归一');
});

/* swap 直测需最小 THREE 桩: 只盖 mount 用到的 Group/Mesh/BoxGeometry/
   MeshLambertMaterial(traverse 递归, geometry/material 记 dispose 次数)。
   独立加载器而非改 loadHeld——不给「顶层零 THREE」回归留活口 */
function loadHeldWithThreeStub() {
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'items-core.js', 'held-item.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext(`
    class Node3 {
      constructor() { this.children = []; this.position = {set() {}}; }
      add(c) { this.children.push(c); }
      traverse(fn) { fn(this); for (const c of this.children) c.traverse(fn); }
    }
    class Disposable {
      constructor() { this.disposeCalls = 0; }
      dispose() { this.disposeCalls++; }
    }
    globalThis.THREE = {
      Group: class extends Node3 {},
      Mesh: class extends Node3 {
        constructor(g, m) { super(); this.isMesh = true; this.geometry = g; this.material = m; }
      },
      BoxGeometry: class extends Disposable {},
      MeshLambertMaterial: class extends Disposable {},
    };
    globalThis.__h = {HeldItems, THREE};
  `, ctx);
  return ctx.__h;
}

test('swap: 旧组逐 Mesh dispose(geometry+材质, spy 计数恰一次) + 新组部件数=def.parts', () => {
  const {HeldItems} = loadHeldWithThreeStub();
  const def = HeldItems.defFor('hoe');
  const old = HeldItems.mount(def);
  assert.strictEqual(old.children.length, def.parts.length);
  const next = HeldItems.swap(old, def);
  for (const m of old.children) {
    assert.strictEqual(m.geometry.disposeCalls, 1, '旧 geometry dispose 恰一次');
    assert.strictEqual(m.material.disposeCalls, 1, '旧 material dispose 恰一次');
  }
  assert.strictEqual(next.children.length, def.parts.length, '新组部件数=def.parts');
  assert.notStrictEqual(next, old, '返回的是新组');
  for (const m of next.children) assert.strictEqual(m.geometry.disposeCalls, 0, '新组几何未释放');
});

test('swap 空手: def=null → 旧组照常释放, 返回 null', () => {
  const {HeldItems} = loadHeldWithThreeStub();
  const old = HeldItems.mount(HeldItems.defFor('sword_iron'));
  assert.strictEqual(HeldItems.swap(old, null), null);
  for (const m of old.children) {
    assert.strictEqual(m.geometry.disposeCalls, 1);
    assert.strictEqual(m.material.disposeCalls, 1);
  }
});

test('swap 材质数组: mkArtMats 式多材质(弓 art 部件浏览器态)逐枚 dispose', () => {
  const {HeldItems, THREE} = loadHeldWithThreeStub();
  const old = HeldItems.mount(HeldItems.defFor('bow_item'));
  /* Node 下 mkArtMats 回落单材质; 数组分支用手工多材质 Mesh 桩直测 traverse 收口 */
  old.add(new THREE.Mesh(new THREE.BoxGeometry(),
      [new THREE.MeshLambertMaterial(), new THREE.MeshLambertMaterial()]));
  HeldItems.swap(old, null);
  const multi = old.children[old.children.length - 1];
  assert.strictEqual(multi.geometry.disposeCalls, 1);
  assert.strictEqual(multi.material[0].disposeCalls, 1, '数组材质[0] dispose');
  assert.strictEqual(multi.material[1].disposeCalls, 1, '数组材质[1] dispose');
});

/* ============ mkArtMats 浏览器路径: art 桩注入直测 ============
   2026-10-29 剑/剪刀「镜像幽灵」回归锁: face 材质必须 FrontSide——
   DoubleSide 从正面透孔渲染背面内侧, 用户看到「第二把镜像武器」;
   背面在其自身半球照常可见(从背后看=镜像图, MC 挤出薄片同款)。 */
function loadHeldWithArtStub() {
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'items-core.js', 'held-item.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext(`
    globalThis.document = {
      createElement: () => ({width: 16, height: 16, getContext: () => ({})}),
    };
    globalThis.drawArt = function () {};
    globalThis.ITEM_PIX = {x: {art: ['##'], map: {'#': '#123456'}}};
    globalThis.THREE = {
      FrontSide: 0, DoubleSide: 1, NearestFilter: 'nearest',
      CanvasTexture: class { constructor(img) { this.image = img; } },
      MeshLambertMaterial: class { constructor(opts) { this.opts = opts || {}; } },
    };
    globalThis.__h = {HeldItems, THREE};
  `, ctx);
  return ctx.__h;
}

test('mkArtMats 材质数组: face=FrontSide(镜像幽灵回归锁) + 侧壁不可见(相框回归锁) + alphaTest 裁角 + 未登记 art 回落 null', () => {
  const {HeldItems, THREE} = loadHeldWithArtStub();
  const mats = HeldItems.mkArtMats({art: 'x', color: 0x123456});
  assert.ok(Array.isArray(mats) && mats.length === 6, 'BoxGeometry 六面材质数组');
  assert.strictEqual(mats[0].opts.color, 0x123456, '侧壁留 color(回落字段兼容)');
  assert.strictEqual(mats[0].visible, false,
      '挤出侧壁必须不可见(单色侧壁围矩形=sprite 透明区悬空「相框」, 2026-11-06 用户报告)');
  for (const i of [4, 5]) {
    assert.strictEqual(mats[i].opts.side, THREE.FrontSide,
        '±Z 面必须 FrontSide(DoubleSide 透孔渲染镜像背面=2026-10-29 破相)');
    assert.strictEqual(mats[i].opts.alphaTest, 0.5, '透明角裁切');
  }
  assert.strictEqual(HeldItems.mkArtMats({art: 'nope', color: 0}), null,
      '工坊键缺失回落 null(纯色薄板, Node 既有口径)');
});

/* ============ 装备 T3: 金银阶工具 + 盔甲手持薄片(设计稿 §4.2) ============ */

test('金银阶工具 def: TOOL_HEAD_COLORS 扩两阶 → 生成循环 24 条(金=亮黄/下界=暗紫灰头)', () => {
  const {HeldItems} = loadHeld();
  const heads = {gold: 0xe9b115, netherite: 0x5d565d};
  const labels = {gold: '金', netherite: '下界合金'};
  for (const [tier, color] of Object.entries(heads)) {
    for (const kind of Object.keys(KIND_NAMES)) {
      const id = kind + '_' + tier;
      const def = HeldItems.defs[id];
      assert.ok(def, 'defs 里应有 ' + id + '(豁免清空: drops 交叉守门恢复全额)');
      assert.strictEqual(def.label, labels[tier] + KIND_NAMES[kind], id + ' label');
      assert.ok(def.parts.some((p) => p.color === color), id + ' 工具头=' + tier + ' 阶色');
    }
  }
  assert.throws(() => HeldItems.mkToolDef('pick', 'chain'), /tier/,
      '锁链同样无工具行(工具只有 wood/stone/iron/diamond/gold/netherite 六阶)');
});

test('mkArmorDef 24 条: 图标挤出薄片(art=物品 id) · 侧面阶色 · 手持物族档, defFor 惰性首做驻 defs', () => {
  const {HeldItems, ITEMS} = loadHeld();
  const tiers = ['leather', 'chain', 'iron', 'gold', 'diamond', 'netherite'];
  const slots = ['helmet', 'chestplate', 'leggings', 'boots'];
  const side = {leather: 0xa06540, chain: 0x969696, iron: 0xd8dde4,
    gold: 0xe9b115, diamond: 0x4ee1d2, netherite: 0x5d565d};
  for (const slot of slots) {
    for (const tier of tiers) {
      const id = slot + '_' + tier;
      const def = HeldItems.defFor(id);
      assert.ok(def, 'defFor 应产出 ' + id + '(顶层零表依赖 → 惰性首做驻 defs)');
      assert.ok(HeldItems.defs[id], id + ' 首做后驻 defs(等同注册, 后续恒等)');
      assert.strictEqual(HeldItems.defFor(id), HeldItems.defs[id],
          id + ' defFor 返回恒等引用(驻 defs 后直取)');
      assert.strictEqual(def.label, ITEMS[id].name, id + ' label=物品中文名');
      assert.strictEqual(def.parts.length, 1, id + ' 单薄片部件(item/generated 正典)');
      const p = def.parts[0];
      assert.strictEqual(p.art, id, id + ' art 键=ITEM_PIX 盔甲键(图标贴图挤出)');
      assert.strictEqual(p.color, side[tier], id + ' 挤出侧面=阶色');
      assert.ok(p.d < p.w * 0.2, id + ' 薄片(厚远小于宽)');
      assert.deepStrictEqual([...def.fp.rot], [0, -1.5708, 0.4363],
          id + ' 第一人称=手持物族(正典 handheld/generated 同值)');
    }
  }
});

test('mkArmorDef 出口纪律: defFor 命中 defs 条目(非薄片兜底); 越界 id 抛错不静默', () => {
  const {HeldItems} = loadHeld();
  assert.strictEqual(HeldItems.defFor('helmet_iron'), HeldItems.defs['helmet_iron'],
      'defFor(盔甲 id) 直取 defs(Avatar.setItem 同一通道)');
  assert.throws(() => HeldItems.mkArmorDef('pick_wood'), /盔甲/,
      '非盔甲 id 工厂抛错(mkToolDef 同款纪律)');
  assert.throws(() => HeldItems.mkArmorDef('no_such'), /盔甲/);
});

test('ARMOR_TIER_COLORS 穿戴层色板: 调研 §7.3 层贴图色板值锚——与图标色板两套独立调色(双色板纪律钉)', () => {
  const {HeldItems} = loadHeld();
  const C = HeldItems.ARMOR_TIER_COLORS;
  assert.strictEqual(C.leather, 0xa06540, '皮革=wiki 默认染色(§3 S1)');
  assert.strictEqual(C.chain, 0xa4a5a4, '锁链层板灰');
  assert.strictEqual(C.iron, 0xd1d1d1, '铁层板');
  assert.strictEqual(C.gold, 0xe0b230, '金层板 #e0b230(§7.3 主色)');
  assert.strictEqual(C.diamond, 0x30d0be, '钻层板');
  assert.strictEqual(C.netherite, 0x49393f, '下界层板暗紫灰');
  /* 双色板纪律: 层板≠图标板——两阶逐对钉死防混用回潮(§7.3 要点:
     金 层 #e0b230 vs 图标 #e9b115; 下界 层 #49393f vs 图标 #5d565d) */
  assert.notStrictEqual(C.gold, 0xe9b115);
  assert.notStrictEqual(C.netherite, 0x5d565d);
});

/* ============ 细件手持装配(T-W6b · U1 定稿 §7.3): 缩小的细件本体 ============ */

/* 尺寸合同(§7.3 表, 格单位 = GEO-D 盒 ÷16 × 0.38 等比): 半砖一只扁盒
   0.38×0.19×0.38 / 楼梯两只盒(下盒全幅 + 上盒半宽偏一侧 0.095) / 栅栏
   一柱 0.095 见方全高 + 左右各两档(截面 0.05×0.05 各伸 0.19, 对称形像
   一段栅栏)。颜色 = 母方块纯色(BLOCKS 色表, F12 同口径不贴图); 握法与
   摆动沿方块族(mkBlockDef 同档)。DB-I8: 三种一眼分得岀, 且都不是整方块。 */
const dimsOf = (p) => (p ? [p.w, p.h, p.d] : null);
/* BLOCKS 的 rgb 三元组(0..1) → 24 位颜色数(与 held-item.js heldHex 同式,
   独立复算做期望值——期望源 = config 数据, 不读实现常量) */
const hexOf = (rgb) =>
  (Math.round(rgb[0] * 255) << 16) | (Math.round(rgb[1] * 255) << 8) | Math.round(rgb[2] * 255);

test('细件手持(T-W6b DB-I8): 半砖=一只扁盒 0.38×0.19×0.38, 母方块纯色(非整方块)', () => {
  const {HeldItems, BLOCKS} = loadHeld();
  const def = HeldItems.defFor('slab_planks');
  assert.ok(def, 'defFor(slab_planks) 应出细件装配');
  assert.strictEqual(def.parts.length, 1, '半砖=单盒(§7.3)');
  assert.deepStrictEqual(dimsOf(def.parts[0]), [0.38, 0.19, 0.38],
      '扁盒半高(§7.3 表); 整方块 0.38³ 即红');
  assert.strictEqual(def.parts[0].color, hexOf(BLOCKS[6].all), '色=母方块木板(BLOCKS 色表)');
  const cob = HeldItems.defFor('slab_cobble');
  assert.ok(cob && cob.parts.length === 1, '圆石半砖同构单盒');
  assert.deepStrictEqual(dimsOf(cob.parts[0]), [0.38, 0.19, 0.38], '圆石半砖扁盒同尺寸');
  assert.strictEqual(cob.parts[0].color, hexOf(BLOCKS[4].all), '色=母方块圆石');
});

test('细件手持(T-W6b DB-I8): 楼梯=两只盒(下盒全幅+上盒半宽偏一侧 0.095), 一眼看出台阶', () => {
  const {HeldItems, BLOCKS} = loadHeld();
  for (const id of ['stairs_planks', 'stairs_cobble']) {
    const def = HeldItems.defFor(id);
    assert.ok(def, 'defFor(' + id + ') 应出细件装配');
    assert.strictEqual(def.parts.length, 2, id + ' 楼梯=两盒(§7.3)');
    const low = def.parts.find((p) => dimsOf(p)[0] === 0.38);
    const top = def.parts.find((p) => dimsOf(p)[0] === 0.19);
    assert.ok(low && top, '下盒全幅 0.38 + 上盒半宽 0.19(§7.3 表)');
    assert.deepStrictEqual(dimsOf(low), [0.38, 0.19, 0.38], id + ' 下盒尺寸');
    assert.deepStrictEqual(dimsOf(top), [0.19, 0.19, 0.38], id + ' 上盒尺寸');
    const off = Math.abs(top.pos[0]) + Math.abs(top.pos[2]);
    assert.ok(Math.abs(off - 0.095) < 1e-9,
        id + ' 上盒偏一侧半盒位 0.095(§7.3「偏在一侧」), 实测 ' + off);
    assert.strictEqual(def.parts[0].color, hexOf(BLOCKS[id === 'stairs_planks' ? 6 : 4].all),
        id + ' 母方块纯色');
  }
});

test('细件手持(T-W6b DB-I8): 栅栏=一柱 0.095 见方 + 左右各两档(截面 0.05 伸 0.19), 像一段栅栏', () => {
  const {HeldItems, BLOCKS} = loadHeld();
  const def = HeldItems.defFor('fence_planks');
  assert.ok(def, 'defFor(fence_planks) 应出细件装配');
  assert.strictEqual(def.parts.length, 5, '1 柱 + 4 档(§7.3 左右各两道横档)');
  const post = def.parts.find((p) => dimsOf(p)[1] === 0.38);
  assert.ok(post, '全高柱(h=0.38)');
  assert.deepStrictEqual(dimsOf(post), [0.095, 0.38, 0.095], '柱 0.095 见方全高(§7.3 表)');
  const rails = def.parts.filter((p) => p !== post);
  assert.strictEqual(rails.length, 4, '左右各两档共 4 道');
  for (const r of rails) {
    const dims = dimsOf(r).slice().sort((a, b) => a - b);
    assert.deepStrictEqual(dims, [0.05, 0.05, 0.19], '档截面 0.05×0.05、长 0.19(§7.3)');
  }
  /* 对称形(UI 建议): 沿档长轴方向两侧都有档——看着像一段栅栏不像一根木棍 */
  const axis = dimsOf(rails[0]).indexOf(0.19) === 0 ? 0 : 2; /* 长轴=x(0) 或 z(2) */
  const sides = [...new Set(rails.map((r) => (r.pos[axis] < 0 ? '-' : '+')))].sort();
  assert.deepStrictEqual(sides, ['+', '-'], '柱两侧都伸档(对称形)');
  assert.strictEqual(post.color, hexOf(BLOCKS[6].all), '母方块木板纯色');
});

test('细件手持家族口径(T-W6b §7.3): 握法与摆动沿方块族(与方块本体同档), fp 已备', () => {
  const {HeldItems} = loadHeld();
  const family = HeldItems.defFor(6); /* 数字方块 id = 方块族基准路径(mkBlockDef) */
  for (const id of ['slab_planks', 'stairs_planks', 'fence_planks']) {
    const def = HeldItems.defFor(id);
    assert.ok(def, id + ' 在表');
    assert.deepStrictEqual([...def.grip.pos], [...family.grip.pos], id + ' grip 同方块族');
    assert.deepStrictEqual([...def.grip.rot], [...family.grip.rot], id + ' grip.rot 同方块族');
    assert.strictEqual(def.swing.dur, family.swing.dur, id + ' swing.dur 沿方块族');
    assert.strictEqual(def.swing.amp, family.swing.amp, id + ' swing.amp 沿方块族');
    assert.strictEqual(def.sway.idle, family.sway.idle, id + ' 待机呼吸沿方块族');
    assert.ok(def.fp, id + ' fp 出口合同(defFor 兜底已备)');
  }
});
