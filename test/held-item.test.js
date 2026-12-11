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
  vm.runInContext('globalThis.__h = { HeldItems, PLAYER, BLOCKS, ITEMS, PLATE_COLORS };', ctx);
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
  assert.deepStrictEqual(JSON.parse(JSON.stringify(sword.grip)),
      JSON.parse(JSON.stringify(HeldItems.defs['sword_iron'].grip)),
      '模板 sword.grip 与工具剑 TOOL_GRIPS.sword 单源同步防漂移');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(HeldItems.defs['hoe'].grip)),
      JSON.parse(JSON.stringify(HeldItems.defs['pick_wood'].grip)),
      '模板 hoe.grip 与工具组 TOOL_GRIPS.pick 单源同步防漂移');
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

/* 口径注记(spec §5 唯一必改): 浏览器=art 薄片(item/generated 正典),
   Node 回落单色薄片——断言本体不变(单部件/薄片比/label) */
test('defFor 薄片: 苹果/煤/铁锭 → 单薄片(厚远小于宽), label 取 ITEMS.name(IMT-01 薄片化: 浏览器 art 薄片/Node 回落单色)', () => {
  const {HeldItems} = loadHeld();
  for (const id of ['apple', 'coal', 'iron_ingot']) {
    const def = HeldItems.defFor(id);
    assert.ok(def, id + ' 应有 def');
    assert.strictEqual(def.parts.length, 1);
    assert.ok(def.parts[0].d < def.parts[0].w * 0.5, id + ' 应是薄片');
  }
  assert.strictEqual(HeldItems.defFor('apple').label, '苹果');
});

/* ============ IMT-01 薄片化: mkPlateDef art 薄片(= 盔甲薄片同构) ============
   MC 口径: 非方块物品 = 16×16 图标挤出薄片(item/generated); 部件尺寸
   0.62×0.62×0.05 与 mkArmorDef 逐字同构, art 键=物品 id(ITEM_PIX 全覆盖,
   icons-item.test 守门)。 */

test('IMT-01 薄片 art 化: golden_apple 部件 art=物品 id、尺寸 0.62 与盔甲薄片同构、grip 前倾档', () => {
  const {HeldItems} = loadHeld();
  const def = HeldItems.defFor('golden_apple');
  assert.ok(def, 'golden_apple 应有 def');
  const p = def.parts[0];
  assert.strictEqual(p.art, 'golden_apple', 'art 键=物品 id(图标贴图挤出薄片)');
  assert.strictEqual(p.w, 0.62, '薄片宽 0.62(盔甲薄片同构)');
  assert.strictEqual(p.h, 0.62, '薄片高 0.62');
  assert.strictEqual(p.d, 0.05, '薄片厚 0.05');
  assert.strictEqual(p.pos[1], 0.14, '片心抬高 0.14(握点落片下部, 盔甲同款)');
  assert.deepStrictEqual([...def.grip.pos], [0, -0.50, -0.10], 'grip pos=盔甲薄片档');
  assert.deepStrictEqual([...def.grip.rot], [-0.71, 0, 0], 'grip rot=前倾展示档(旧前伸 -1.13 退役)');
  assert.deepStrictEqual([...def.fp.rot], [0, -1.5708, 0.4363], 'fp 族不变(第一人称观感不动)');
});

test('IMT-01 PLATE_COLORS 覆盖: 薄片兜底 49 件逐键登记(未登记回落中性灰=灰板回潮防线)', () => {
  const {PLATE_COLORS} = loadHeld();
  const IDS = ['coal', 'charcoal', 'iron_ore', 'iron_ingot', 'iron_nugget', 'gold_ore',
    'gold_ingot', 'diamond', 'ancient_debris', 'netherite_scrap', 'netherite_ingot',
    'rotten_flesh', 'bone', 'gunpowder', 'string', 'slimeball', 'ender_pearl',
    'nether_star', 'phantom_membrane', 'spider_eye', 'magma_cream', 'gold_nugget',
    'shulker_shell', 'prismarine_shard', 'prismarine_crystals', 'copper_ingot',
    'ghast_tear', 'wheat', 'wheat_seeds', 'bone_meal', 'clay_ball', 'brick', 'apple',
    'bread', 'golden_apple', 'raw_beef', 'cooked_beef', 'raw_porkchop', 'cooked_porkchop',
    'raw_chicken', 'cooked_chicken', 'raw_mutton', 'cooked_mutton', 'leather', 'feather',
    'door', 'nether_portal', 'bag_upgrade', 'snowball'];
  for (const id of IDS) {
    assert.ok(PLATE_COLORS[id] !== undefined, id + ' 应登记 PLATE_COLORS(主色折 24bit)');
    assert.strictEqual(typeof PLATE_COLORS[id], 'number', id + ' 色值为 24bit 数');
  }
  assert.strictEqual(PLATE_COLORS.golden_apple, 0xf0c53a, '金苹果=ITEM_PIX 主色 #f0c53a(spec 例锚)');
});

test('defFor 棒状: 木棍 → 细长棒(工具握法; vanilla 木棍用 handheld, 按用途不按类目)', () => {
  const {HeldItems} = loadHeld();
  const def = HeldItems.defFor('stick');
  assert.ok(def, 'stick 应有 def');
  assert.ok(def.parts[0].h > def.parts[0].w * 4, '细长棒');
  assert.strictEqual(def.parts[0].color, 0x8a5a2b, '木棍=仓库木色系');
});

/* ============ IMT-03 烈焰棒入棒档: 形状沿用木柄件只换烈焰橙 ============ */

test('defFor 烈焰棒: 细长棒档(不落薄片灰板), 色锚烈焰橙 0xf5b32a(ITEM_PIX.blaze_rod 主色)', () => {
  const {HeldItems} = loadHeld();
  const def = HeldItems.defFor('blaze_rod');
  assert.ok(def, 'blaze_rod 应有 def');
  assert.strictEqual(def.parts.length, 1, '单棒身部件(木棍同构)');
  assert.ok(def.parts[0].h > def.parts[0].w * 4, '细长棒(烈焰棒 handheld 同口径)');
  assert.strictEqual(def.parts[0].color, 0xf5b32a, '烈焰橙=ITEM_PIX.blaze_rod map 主色');
  assert.deepStrictEqual([...def.grip.rot], [-0.71, 0, 0], '握持沿用木棍棒档');
});

/* ============ IMT-02 thin/pane 路由: 植物/薄板不再拿立方 ============
   设计定稿 §0 裁决: thin(十字面片/贴地薄块)与 pane(竖直薄板)方块物品
   手持按正典落 item/generated 薄片(非交叉双平面); wall(火把)先命中
   mkTorchDef, bed 走床形装配。 */

test('IMT-02 thin/pane 路由: 植物4+campfire+glass_pane → art 薄片(非立方), torch/bed 回归不动', () => {
  const {HeldItems} = loadHeld();
  /* 受益 6 件: 薄片档(art=物品 id, 厚远小于宽, 非 0.38 立方) */
  for (const id of ['sapling', 'orchid', 'flower_y', 'flower_w', 'campfire', 'glass_pane']) {
    const def = HeldItems.defFor(id);
    assert.ok(def, id + ' 应有 def');
    assert.strictEqual(def.parts[0].art, id, id + ' 薄片化(art=物品 id, item/generated 正典)');
    assert.ok(def.parts[0].d < 0.2, id + ' 是薄片不是立方');
    assert.notStrictEqual(def.parts.length >= 2 && def.parts[0].w === 0.38, true,
        id + ' 不再落方块本体装配');
  }
  /* 回归保护: torch 现状细棒断言照旧(已有专项测试), bed 仍床形装配
     (IMT-06 床垫贴图化撤白枕盒: 4→3 件, 枕已画进 T_BED_TOP 顶图防双枕) */
  const bed = HeldItems.defFor('bed');
  assert.strictEqual(bed.parts.length, 3, 'bed 床形装配(床头板/床脚板/床垫)——撤白枕盒(IMT-06)');
  const planks = HeldItems.defFor('planks');
  assert.strictEqual(planks.parts.length, 1, '实心方块(planks)仍方块本体, 路由不误伤');
});
/* ============ IMT-04 灯笼专形: 金属框+暖芯小装配(手持光源件值得立体) ============ */

test('defFor 灯笼: 专形小装配(≥4 件、含 0xffd24a 暖芯、总高>0.4), 不落薄片兜底', () => {
  const {HeldItems} = loadHeld();
  const def = HeldItems.defFor('lantern');
  assert.ok(def, 'lantern 应有 def');
  assert.strictEqual(def.label, '灯笼');
  assert.ok(def.parts.length >= 4, '专形装配件数 ≥4(吊环/顶盖/暖芯/底座/底脚)');
  assert.ok(def.parts.some((p) => p.color === 0xffd24a), '含暖芯件(发光体观感)');
  /* 总高 = 部件顶缘最大值 − 底缘最小值(spec 口径: 总高 ~0.45 格 > 0.4) */
  const top = Math.max(...def.parts.map((p) => p.pos[1] + p.h / 2));
  const bot = Math.min(...def.parts.map((p) => p.pos[1] - p.h / 2));
  assert.ok(top - bot > 0.4, '总高 > 0.4(比 0.38 方块略高显瘦)');
  /* 暖芯必须在金属框之间可见: 芯件 y 范围与顶盖/底座不重叠 */
  const core = def.parts.find((p) => p.color === 0xffd24a);
  const cap = def.parts.find((p) => p.pos[1] === 0.35);
  const base = def.parts.find((p) => p.pos[1] === 0.10);
  assert.ok(core.pos[1] + core.h / 2 <= cap.pos[1] - cap.h / 2 + 1e-9,
      '暖芯顶缘不高于顶盖底缘(芯在框之间)');
  assert.ok(core.pos[1] - core.h / 2 >= base.pos[1] + base.h / 2 - 1e-9,
      '暖芯底缘不低于底座顶缘(芯在框之间)');
  assert.ok(core.w < cap.w, '暖芯比金属框窄(不被顶盖罩没)');
  /* 金属灰与 ITEM_PIX.lantern map 同源(K #3d434c / h #4a5058) */
  assert.ok(def.parts.some((p) => p.color === 0x3d434c) && def.parts.some((p) => p.color === 0x4a5058),
      '金属件色=ITEM_PIX.lantern K/h 色源');
  assert.deepStrictEqual([...def.grip.rot], [-0.71, 0, 0], '提灯笼=棒档握');
  /* 出口直调面与 defFor 同构(mkBlockDef/mkRodDef 同惯例) */
  assert.deepStrictEqual(HeldItems.mkLanternDef('lantern').parts, def.parts,
      'mkLanternDef 工厂直调与 defFor 产物同构');
  assert.strictEqual(HeldItems.mkLanternDef('nope'), null, '越界 id 返回 null 不抛');
});

/* ============ IMT-05 TextureAtlas 同境装载器 + remapBoxUV 直测 ============
   管线三件: heldAtlasTex 惰性共享纹理(浏览器态, Node 守卫回落)、part.atlas
   字段(折算归 IMT-06 mkBlockDef)、remapBoxUV 纯函数。装载器镜像浏览器
   index.html 加载序(config → texture-atlas → items-core → held-item)——
   TextureAtlas 零 DOM 零 THREE 可同境直载(design-lead 已实锤, 本装载器固化)。 */

function loadHeldWithAtlas() {
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'texture-atlas.js', 'items-core.js', 'held-item.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext('globalThis.__h = {HeldItems, TextureAtlas, BLOCKS, ITEMS};', ctx);
  return ctx.__h;
}

test('TextureAtlas 同境装载: 四件模块 vm 共境零冲突, TextureAtlas.layout/tileUV 可直读', () => {
  const {HeldItems, TextureAtlas} = loadHeldWithAtlas();
  assert.ok(TextureAtlas && typeof TextureAtlas.tileUV === 'function', 'TextureAtlas 可直读');
  assert.strictEqual(typeof HeldItems.remapBoxUV, 'function', 'remapBoxUV 出口可直调');
  assert.ok(Array.isArray(TextureAtlas.tileUV(6)) && TextureAtlas.tileUV(6).length === 4,
      'tileUV(6) 返回 [u0,v0,u1,v1]');
});

/* uv attribute 记账桩: 数组真存值 + setXY 记账, 镜像 r128 BufferAttribute 接口 */
function mkUVAttr(count) {
  const arr = new Float32Array(count * 2);
  for (let f = 0; (f + 1) * 4 <= count; f++) {
    /* r128 BoxGeometry 每面四角 (0,1)(1,1)(0,0)(1,0) */
    arr.set([0, 1, 1, 1, 0, 0, 1, 0], f * 8);
  }
  return {
    count,
    _arr: arr,
    _calls: [],
    getX(i) {
      return this._arr[i * 2];
    },
    getY(i) {
      return this._arr[i * 2 + 1];
    },
    setXY(i, x, y) {
      this._calls.push(i);
      this._arr[i * 2] = x;
      this._arr[i * 2 + 1] = y;
    },
  };
}

test('remapBoxUV 直测: 24 顶点逐面映射进 tileUV 矩形(+y=top/-y=bottom/余=side), 四角相对位置保持', () => {
  const {HeldItems} = loadHeld();
  /* 手挑互异矩形便于验证: top/side/bottom 各占一角 */
  const rects = {top: [0.5, 0.5, 1, 1], side: [0, 0.5, 0.5, 1], bottom: [0, 0, 0.5, 0.5]};
  const uv = mkUVAttr(24);
  HeldItems.remapBoxUV(uv, rects);
  assert.strictEqual(uv._calls.length, 24, '全部 24 顶点被映射');
  /* 面向折算: 面 2(+y)=top、面 3(−y)=bottom、其余=side——逐面首顶点精确锚 */
  const faceOf = (f) => f === 2 ? rects.top : (f === 3 ? rects.bottom : rects.side);
  const map = (p, r) => [r[0] + p[0] * (r[2] - r[0]), r[1] + p[1] * (r[3] - r[1])];
  for (let f = 0; f < 6; f++) {
    const r = faceOf(f);
    const want0 = map([0, 1], r); /* 面内首顶点 (0,1) → (u0, v1) */
    const got0 = [uv._arr[f * 8], uv._arr[f * 8 + 1]];
    assert.ok(Math.abs(got0[0] - want0[0]) < 1e-9 && Math.abs(got0[1] - want0[1]) < 1e-9,
        '面 ' + f + ' 首顶点映射 (u0,v1) 实测 ' + got0);
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      const src = [[0, 1], [1, 1], [0, 0], [1, 0]][v];
      const want = map(src, r);
      const got = [uv._arr[i * 2], uv._arr[i * 2 + 1]];
      const inRect = got[0] >= r[0] - 1e-9 && got[0] <= r[2] + 1e-9 &&
          got[1] >= r[1] - 1e-9 && got[1] <= r[3] + 1e-9;
      assert.ok(inRect, '面 ' + f + ' 顶点 ' + v + ' 落在矩形内: ' + got);
      const linear = Math.abs(got[0] - want[0]) < 1e-9 && Math.abs(got[1] - want[1]) < 1e-9;
      assert.ok(linear, '面 ' + f + ' 顶点 ' + v + ' 线性映射保持');
    }
  }
});

test('remapBoxUV 守卫: count!==24 原样不动(桩环境天然跳过)、rects 缺键整批不动(防半映射)', () => {
  const {HeldItems} = loadHeld();
  const short = mkUVAttr(20);
  const before = [...short._arr];
  HeldItems.remapBoxUV(short, {top: [0, 0, 1, 1], side: [0, 0, 1, 1], bottom: [0, 0, 1, 1]});
  assert.strictEqual(short._calls.length, 0, 'count=20 不映射');
  assert.deepStrictEqual([...short._arr], before, 'count=20 数组原样');
  const missing = mkUVAttr(24);
  HeldItems.remapBoxUV(missing, {top: [0, 0, 1, 1], side: [0, 0, 1, 1]}); /* 缺 bottom */
  assert.strictEqual(missing._calls.length, 0, 'rects 缺键整批不动');
});

/* ============ IMT-06 mkBlockDef 贴图接线(TextureAtlas 同境) ============
   世界有贴图的手里也要有: ae 存在 → 单部件 atlas 三键(atlasFacesOf 折算,
   镜像 mesh-core atlasTileOf 分面语义); glass 旗标 → translucent 无贴图;
   tnt 旗标 → art6='tnt' art 立方; bed 床垫贴图化撤白枕盒。格号为 layout
   契约硬值(texture-atlas.js T_* 常量), 断言独立于实现抄录。 */

test('IMT-06 atlas 接线: 木板=六面同格 8 折算、原木=分面 {top:6,side:7,bottom:6} 单部件', () => {
  const {HeldItems, TextureAtlas} = loadHeldWithAtlas();
  /* 木板: tiles[6]=8 数字简写 → 三面同格(值与 layout.tiles[6] 一致;
     vm realm 对象先展开再比——跨 realm 原型不同, boot.test 同款纪律) */
  const planks = HeldItems.defFor('planks');
  assert.strictEqual(planks.parts.length, 1, '木板单部件(贴图立方)');
  assert.deepStrictEqual({...planks.parts[0].atlas}, {top: 8, side: 8, bottom: 8},
      '木板 atlas=layout.tiles[6] 全格同图折算');
  assert.ok(planks.parts[0].atlas.top === TextureAtlas.layout.tiles[6],
      'atlas 值与 layout.tiles[6] 一致');
  /* 原木: tiles[5]={top:T_LOG_TOP(6), side:T_LOG_SIDE(7), bottom:T_LOG_TOP(6)} 分面 */
  const log = HeldItems.defFor('log');
  assert.strictEqual(log.parts.length, 1, '原木单部件(同境走 atlas, 不再三件端面盖)');
  assert.deepStrictEqual({...log.parts[0].atlas},
      {top: 6, side: 7, bottom: 6}, '原木 atlas={T_LOG_TOP,T_LOG_SIDE,T_LOG_TOP}');
  assert.ok(log.parts[0].color > 0, 'color 留作回落观感(b.side||b.all)');
});

test('IMT-06 atlas 接线: 箱子分面三键 = layout.tiles[51] (top:30/side:29/bottom:8 木板底)', () => {
  const {HeldItems, TextureAtlas} = loadHeldWithAtlas();
  const chest = HeldItems.defFor('chest');
  assert.strictEqual(chest.parts.length, 1, '箱子单部件');
  assert.deepStrictEqual({...chest.parts[0].atlas}, {top: 30, side: 29, bottom: 8},
      '箱子 atlas=layout.tiles[51] 分面(金扣顶/锁扣侧/木板底)');
  const ae = TextureAtlas.layout.tiles[51];
  assert.strictEqual(chest.parts[0].atlas.top, ae.top, '顶格与 layout 分面一致');
});

test('IMT-06 玻璃半透明: defFor(18) 单部件 translucent 且无 atlas(世界透渲同观感)', () => {
  const {HeldItems} = loadHeldWithAtlas();
  const def = HeldItems.defFor(18); /* 数字方块 id: 建造调色板玻璃 */
  assert.strictEqual(def.label, '玻璃');
  assert.strictEqual(def.parts.length, 1);
  assert.strictEqual(def.parts[0].translucent, true, 'translucent 半透件');
  assert.strictEqual(def.parts[0].atlas, undefined, '玻璃无贴图(不入集, 纯色透渲一致)');
  const glassItem = HeldItems.defFor('glass'); /* 物品 id 同走 glass 分支 */
  assert.strictEqual(glassItem.parts[0].translucent, true, '物品 id 玻璃同观感');
});

test('IMT-06 TNT art 立方: defFor tnt 部件带 art6=tnt(六面同贴侧图, 顶面无引信为已知取舍)', () => {
  const {HeldItems} = loadHeldWithAtlas();
  const def = HeldItems.defFor('tnt');
  assert.strictEqual(def.parts.length, 1, 'TNT 单部件');
  assert.strictEqual(def.parts[0].art6, 'tnt', 'art6=工坊 TNT 键(六面同图立方)');
  assert.strictEqual(def.parts[0].atlas, undefined, 'TNT 不走图集(art 立方专形)');
});

test('IMT-06 床垫贴图化: 床形装配撤白枕盒(4→3 件), 床垫 atlas=tiles[53] 折算(T_BED_TOP 顶图含枕)', () => {
  const {HeldItems} = loadHeldWithAtlas();
  const bed = HeldItems.defFor('bed');
  assert.strictEqual(bed.parts.length, 3, '床头板/床脚板/床垫(白枕盒已撤防双枕)');
  const mattress = bed.parts[2];
  assert.deepStrictEqual({...mattress.atlas}, {top: 43, side: 44, bottom: 44},
      '床垫 atlas={T_BED_TOP,T_BED_SIDE,T_BED_SIDE}(tiles[53] 折算, 不硬编码格号来源)');
  assert.strictEqual(bed.parts[0].color, 0x8a5a2b, '床头板木色件保留');
  assert.strictEqual(bed.parts[1].color, 0x8a5a2b, '床脚板木色件保留');
});

test('IMT-06 回落: 图集未收录(石英 17)与 Node 无 TextureAtlas 均原路纯色(存量行为)', () => {
  const {HeldItems} = loadHeldWithAtlas();
  const quartz = HeldItems.defFor(17); /* 石英不在 layout.tiles, 存量纯色盒 */
  assert.strictEqual(quartz.parts.length, 1, '石英单盒');
  assert.strictEqual(quartz.parts[0].atlas, undefined, '未收录方块零改动');
  /* Node 无 TextureAtlas(loadHeld)→ 全回落存量: 方块两形/原木三件/床形
     在 Node 下同样成立(上方存量断言组已逐条守), 此处补无 atlas 直证 */
  const {HeldItems: plainHeld} = loadHeld();
  const plain = plainHeld.defFor('planks');
  assert.strictEqual(plain.parts.length, 1);
  assert.strictEqual(plain.parts[0].atlas, undefined, 'Node 回落无 atlas 字段');
  const plainLog = plainHeld.defFor('log');
  assert.strictEqual(plainLog.parts.length, 3, 'Node 回落原木仍三件端面盖(存量行为)');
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

/* ============ IMT-07 走查 Node 档: 全量兜底网 + 实 THREE mount UV 数值探针 ============
   spec §3 走查表的 Node 可执行档(浏览器截图档降级为用户事后验收清单, 见
   notes §5 批次三): 无浏览器也能钉住「defFor 全路径不炸+形状不变量+归类
   正确」与「真 BoxGeometry 逐面 UV 落格」两道硬防线。 */

/* BUILD_PALETTE 数字方块 id(建造调色板): 从 build.js 源码字面量正则提取——
   该文件顶层依赖 mkHotbar/mkHeldSync 不能 vm 直载, 锚定 const 声明行读
   真实单一数据源(build.js 改调色板本测试自动跟随) */
function buildPaletteIds() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'modes', 'build.js'), 'utf8');
  const m = src.match(/const BUILD_PALETTE = \[([^\]]*)\]/);
  assert.ok(m, 'build.js 应有 BUILD_PALETTE 数组字面量');
  return m[1].split(',').map((s) => s.trim().replace(/^'|'$/g, ''))
      .filter((s) => /^\d+$/.test(s)).map(Number);
}

test('IMT-07 兜底网: 全 ITEMS + BUILD_PALETTE 数字 id + 特殊键 defFor 逐一不炸且 label/parts/grip/swing/fp 不变量齐全', () => {
  const {HeldItems, ITEMS} = loadHeldWithAtlas();
  const v3 = (a) => Array.isArray(a) && a.length === 3 && a.every((n) => typeof n === 'number');
  const ids = [...Object.keys(ITEMS), ...buildPaletteIds(), 'hoe', 'sword'];
  assert.ok(ids.length >= 150, '扫描面应全量(ITEMS≈134+调色板 21+特殊 2), 实际 ' + ids.length);
  for (const id of ids) {
    const def = HeldItems.defFor(id); /* 不炸即过(含数字方块 id 直认) */
    assert.ok(def, id + ' 应有 def(兜底网不漏空)');
    assert.strictEqual(typeof def.label, 'string', id + ' label');
    assert.ok(Array.isArray(def.parts) && def.parts.length > 0, id + ' parts 非空');
    for (const p of def.parts) {
      assert.ok(typeof p.w === 'number' && p.w > 0 && typeof p.h === 'number' && p.h > 0 &&
               typeof p.d === 'number' && p.d > 0, id + ' part 尺寸正');
      assert.ok(v3(p.pos), id + ' part.pos 三元数');
      assert.strictEqual(typeof p.color, 'number', id + ' part.color');
      /* atlas 件三键齐且格号为 number(atlasFacesOf 折算契约) */
      if (p.atlas) {
        assert.strictEqual(typeof p.atlas.top, 'number', id + ' atlas.top number');
        assert.strictEqual(typeof p.atlas.side, 'number', id + ' atlas.side number');
        assert.strictEqual(typeof p.atlas.bottom, 'number', id + ' atlas.bottom number');
      }
    }
    assert.ok(v3(def.grip.pos) && v3(def.grip.rot), id + ' grip 三元数');
    assert.ok(def.swing.dur > 0 && def.swing.amp > 0, id + ' swing 正');
    assert.strictEqual(typeof def.swing.curlZ, 'number', id + ' swing.curlZ');
    assert.ok(def.sway.idle >= 0, id + ' sway 非负');
    assert.ok(def.fp && v3(def.fp.pos) && v3(def.fp.rot) &&
              typeof def.fp.scale === 'number' && def.fp.scale > 0, id + ' fp 存在');
  }
});

/* 口径注记: 归类判定链与 defFor 顺序一致(wall→bed→细件→thin/pane→glass→
   tnt→图集→未收录); glass_pane 有 pane+glass 双旗标, 链序错会误判——本测试
   即防该回归。细件=两线并装裁决: mkDetailDef 纯色缩小本体(T-W6b §7.3 主线
   PO 验收定稿), 在 defFor 链先于 mkBlockDef(图集)命中, 故不吃 IMT-06 贴图 */
test('IMT-07 归类抽核: 全量逐件对号——薄片 art=自身 id · thin/pane 薄片 · 细件纯色 · glass 半透 · tnt art6 · 图集三键齐 · 未收录纯色回落', () => {
  const {HeldItems, ITEMS, BLOCKS, TextureAtlas} = loadHeldWithAtlas();
  const ROD = ['stick', 'blaze_rod'];
  for (const [id, it] of Object.entries(ITEMS)) {
    const def = HeldItems.defFor(id);
    assert.ok(def, id + ' 应有 def');
    const p = def.parts[0];
    if (it.block != null) {
      const b = BLOCKS[it.block];
      /* 归类判定链与 defFor 顺序一致: wall(火把) → bed(床形) → 细件
         (mkDetailDef 纯色, 两线并装裁决) → thin/pane(薄片化, glass_pane
         有 pane+glass 双旗标必须先判!) → glass → tnt → 图集 → 未收录
         纯色回落 */
      if (b.wall) {
        assert.strictEqual(def.parts.length, 2, id + ' 火把细棒+炭头两件');
      } else if (b.bed) {
        assert.strictEqual(def.parts.length, 3, id + ' 床形装配三件(撤白枕盒)');
      } else if ({slab: 1, slabTop: 1, stairs: 1, fence: 1}[b.shape]) {
        assert.strictEqual(p.atlas, undefined,
            id + ' 细件纯色本体(T-W6b §7.3 定稿: 母方块色不贴图)');
        assert.strictEqual(p.art, undefined, id + ' 细件非薄片档');
      } else if (b.thin || b.pane) {
        assert.strictEqual(p.art, id, id + ' thin/pane 薄片化(art=自身 id)');
      } else if (b.glass) {
        assert.strictEqual(p.translucent, true, id + ' glass 件半透');
        assert.strictEqual(p.atlas, undefined, id + ' glass 件无贴图');
      } else if (b.tnt) {
        assert.strictEqual(p.art6, 'tnt', id + ' tnt 件 art 立方');
      } else if (TextureAtlas.layout.tiles[it.block] != null) {
        const threeKeys = p.atlas && typeof p.atlas.top === 'number' &&
            typeof p.atlas.side === 'number' && typeof p.atlas.bottom === 'number';
        assert.ok(threeKeys, id + ' 图集件 atlas 三键齐');
      } else {
        assert.strictEqual(p.atlas, undefined, id + ' 未收录件(无 atlas)');
        assert.strictEqual(p.art6, undefined, id + ' 未收录件(无 art6)——纯色回落=世界 faceColor 同观感');
      }
    } else if (HeldItems.defs[id]) {
      /* 工具/手工武器条目(hoe/sword/bow_item/shears/工具 24): defs 直取,
         形状与 fp 已有专项断言组守着, 此处只锚薄片件 art=键 */
      if (def.parts[0].art) assert.strictEqual(def.parts[0].art, id, id + ' defs 条目 art=键');
    } else if (ROD.indexOf(id) >= 0) {
      assert.ok(def.parts[0].h > def.parts[0].w * 4, id + ' 棒档细长');
    } else if (id === 'lantern') {
      assert.ok(def.parts.length >= 4 && def.parts.some((q) => q.color === 0xffd24a),
          id + ' 灯笼专形(≥4 件含暖芯)');
    } else {
      /* 盔甲 24 与薄片兜底全量: 同一薄片契约——art=自身 id */
      assert.strictEqual(p.art, id, id + ' 薄片件 art=自身 id(item/generated 正典)');
    }
  }
  /* BUILD_PALETTE 数字 id 抽核(无 ITEMS 条目的建造专属件): 水 24 半透/石英 17 纯色回落 */
  const water = HeldItems.defFor(24);
  assert.strictEqual(water.parts[0].translucent, true, '调色板水 24 半透');
  const quartz = HeldItems.defFor(17);
  assert.strictEqual(quartz.parts[0].atlas, undefined, '调色板石英 17 未收录纯色回落');
});

/* 实 THREE 装载器(UV 数值探针): three.min.js r128 UMD 在 vm 里走
   globalThis 分支挂 THREE(Node 可直载, 零 DOM 依赖) + config+texture-atlas+
   items-core+held-item 同境; document 最小桩(makeCanvas 够用:
   createElement/getContext/createImageData/putImageData——CanvasTexture 只存
   image 引用, UV 数值验证不需要真像素) */
function loadHeldWithRealThree() {
  const ctx = vm.createContext({console, document: {
    createElement: () => ({width: 0, height: 0, getContext: () => ({
      createImageData: (w, h) => ({data: new Uint8ClampedArray(w * h * 4)}),
      putImageData: () => {},
    })}),
  }});
  const files = ['lib/three.min.js', 'js/config.js', 'js/texture-atlas.js', 'js/items-core.js', 'js/held-item.js'];
  for (const f of files) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext('globalThis.__h = {HeldItems, TextureAtlas};', ctx);
  return ctx.__h;
}

/* 口径注记: 真 BoxGeometry(24 顶点)+真实 tileUV 矩形——remapBoxUV 直测桩
   之外的最终防线, 防「桩与真几何有出入」; 格号硬值独立于实现抄录(T_* 契约) */
test('IMT-07 实 THREE mount UV 探针: 真 BoxGeometry 逐面落格——±x/±z∈side 格、+y∈top、−y∈bottom', () => {
  const {HeldItems, TextureAtlas} = loadHeldWithRealThree();
  /* 格号硬值独立于实现抄录(texture-atlas.js T_* 常量 = layout 契约) */
  const CASES = [
    {id: 'planks', top: 8, side: 8, bottom: 8},
    {id: 'log', top: 6, side: 7, bottom: 6},
    {id: 'chest', top: 30, side: 29, bottom: 8},
    {id: 'carved_pumpkin', top: 55, side: 57, bottom: 55},
  ];
  const eps = 1e-6;
  const inRect = (u, v, r) => u >= r[0] - eps && u <= r[2] + eps && v >= r[1] - eps && v <= r[3] + eps;
  for (const c of CASES) {
    const def = HeldItems.defFor(c.id);
    assert.ok(def.parts[0].atlas, c.id + ' 同境应带 atlas');
    const g = HeldItems.mount(def); /* 真 THREE: 真几何/真材质/真 UV 重映射 */
    assert.strictEqual(g.children.length, def.parts.length, c.id + ' mount 部件数');
    def.parts.forEach((p, i) => {
      assert.ok(p.atlas, c.id + ' part ' + i + ' 应带 atlas');
      const uv = g.children[i].geometry.attributes.uv;
      assert.ok(uv && uv.count === 24, c.id + ' part ' + i + ' 真 BoxGeometry uv.count=24');
      const rects = {
        top: TextureAtlas.tileUV(c.top),
        side: TextureAtlas.tileUV(c.side),
        bottom: TextureAtlas.tileUV(c.bottom),
      };
      for (let f = 0; f < 6; f++) {
        const face = f === 2 ? 'top' : (f === 3 ? 'bottom' : 'side');
        const r = rects[face];
        for (let v = 0; v < 4; v++) {
          const idx = f * 4 + v;
          assert.ok(inRect(uv.getX(idx), uv.getY(idx), r),
              c.id + ' part ' + i + ' 面 ' + f + '(' + face + ') 顶点 ' + v +
              ' (' + uv.getX(idx) + ',' + uv.getY(idx) + ') 应落在 ' + face + ' 格矩形 ' + r);
        }
      }
    });
  }
});
