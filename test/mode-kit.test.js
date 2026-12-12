'use strict';
/* ModeKit 单测 — node --test (零依赖)
   运行: node --test test/mode-kit.test.js
   mkHotbar 经 doc/mount 注入假 DOM; 引擎全局(pos/vel/yaw…)以属性占位注入 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ModeKit = require('../js/mode-kit.js');
const {mkMode, mkHotbar, mkCraftPanel, mkFurnacePanel, mkChestPanel, sortInv, confirmBtn, spawn} = ModeKit;

/* ---------- 假 DOM(mode-kit 惰性渲染用) — 工厂唯一来源 test/helpers/fake-dom.js
   (conventions §7.2 单一来源; 监听记录面 _ev last-wins 已收编进工厂) ---------- */
const {mkEl} = require('./helpers/fake-dom.js');

const fakeDoc = {createElement: () => mkEl()};

/* 面板用 doc: body 也是假元素(挂载/卸载可观测) */
function mkDoc() {
  return {createElement: () => mkEl(), body: mkEl()};
}

/* 按 class 递归收集子树元素(工厂有 querySelector 但逐选择器缓存语义不同, 测试自遍历) */
function collect(el, cls, out) {
  out = out || [];
  if (el.classList && el.classList.contains(cls)) out.push(el);
  (el.children || []).forEach((c) => collect(c, cls, out));
  return out;
}

/* —— 合成/背包/物品核心真件(vm 装载挂全局): 面板测试走真匹配/真扣料/真摆入,
      桩只留 icons/button-icons/hint 等 UI 侧自持件 —— */
{
  const ctx = vm.createContext({console});
  for (const f of ['items-core.js', 'inventory-core.js', 'craft-core.js', 'equipment-core.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext(`globalThis.__g = {ITEMS, toolOf, stackMax, durOf, costEntry, shapeCost, canCraft,
    matchGrid, gridCraft, fillGrid, remove, add, count, take, mkInventory, mkStack, RECIPES,
    EQUIP_SLOTS, mkWorn, isArmor};`, ctx);
  const g = ctx.__g;
  for (const k of Object.keys(g)) globalThis[k] = g[k];
}
globalThis.HOTBAR_SLOTS = 9; // 常量直挂(真件经 vm realm 取不到 const)

/* 面板测试配方桩(crafting-grid §3 shape 形状; recipes 注入面板) */
const R_PLANKS = {id: 'planks', out: {item: 'planks', n: 4}, station: 'hand', shape: {rows: [['log']]}};
const R_PICK = {id: 'pick_wood', out: {item: 'pick_wood', n: 1}, station: 'table',
  shape: {rows: [['planks', 'planks', 'planks'], [null, 'stick', null], [null, 'stick', null]]}};
const R_TORCH = {id: 'torch', out: {item: 'torch', n: 4}, station: 'hand',
  shape: {rows: [[['coal', 'charcoal']], ['stick']]}};
const R_SWORD = {id: 'sword_wood', out: {item: 'sword_wood', n: 1}, station: 'hand',
  shape: {rows: [['planks'], ['planks'], ['stick']]}}; // 木剑(2板1棍): T9 页签化后工具页同类双桩

/* mode-kit 引用的自由变量 → 测试注入全局属性 (浏览器里来自 world.js/input.js) */
globalThis.pos = {set(x, y, z) {
  this.v = [x, y, z];
}};
globalThis.vel = {set(x, y, z) {
  this.v = [x, y, z];
}};
globalThis.yaw = 0; globalThis.pitch = 0; globalThis.onGround = true;

/* T10 item 槽/面板引用的自由变量 → UI 侧全局桩(浏览器里来自 icons.js;
   ITEMS/toolOf/stackMax/durOf 等数据件已由上方真核心装载提供) */
globalThis.iconOf = (id) => (id === 'planks' ? 'data:image/png;base64,AA' : '🥓');
/* 按钮像素图标(button-icons.js)引用的自由变量 → 全局桩(面板标题/页签/徽标) */
globalThis.btnImg = (n) => '<img class="bi" data-btn="' + n + '" alt="" src="data:image/png;base64,BB">';

/* 物品提示(item-hint-registry.js)引用的自由变量 → 全局桩: 缺省 null = 静默
   (镜像 mode-kit 的 typeof 守卫缺装口径), 提示行为断言用例内临时覆写后还原 */
globalThis.hintForSlot = () => null;
globalThis.hintForItem = () => null;
let pausedN = 0;
globalThis.uiPause = ()=>{
  pausedN++;
};
let touchList = 'unset';
globalThis.setTouchActions = (l)=>{
  touchList = l;
}; /* 过渡别名回落路径桩(Input 桩缺装时 mkMode 才走到) */
/* input.js 的 Input 命名空间桩: mkMode 触屏声明与 mkHeldSync 图标刷新的
   正式路径(引擎缝收口); refreshMain 记录主动作键图标切换供断言 */
const mainIconLog = [];
globalThis.Input = {
  setActions(l) {
    touchList = l;
  },
  refreshMain(icon, label) {
    mainIconLog.push([icon, label]);
  },
};

/* 怪物库桩(mkMobPicker 经全局名调用期解析; 口径同 test/tank-mode.test.js
   的 fake 怪物库: types/face/families 三件, families 镜像真库主族归组) */
globalThis.Mobs = {
  types: {zombie: {name: '僵尸', family: ['zombie_line']}, husk: {name: '尸壳', family: ['zombie_line']},
    skeleton: {name: '骷髅', family: ['skeleton_line']}, creeper: {name: '苦力怕'}},
  face: (k) => 'data:face:' + k,
  families() {
    const buckets = {};
    for (const k of Object.keys(this.types)) {
      const fam = (this.types[k].family || [])[0] || 'lone';
      (buckets[fam] = buckets[fam] || []).push(k);
    }
    return Object.keys(buckets).map((key) => ({key, name: key, members: buckets[key]}));
  },
};

/* ============ hotbar 选块状态机 ============ */

test('hotbar: 数字键选块(1-based), 越界忽略', () => {
  const mount = mkEl();
  const hb = mkHotbar({doc: fakeDoc, mount, items: [{icon: 'a'}, {icon: 'b'}, {icon: 'c'}]});
  hb.show();
  assert.strictEqual(mount.children.length, 3);
  const mode = mkMode({id: 'x', hotbar: hb});
  mode.onDigit(2);
  assert.strictEqual(hb.sel, 1);
  mode.onDigit(9); // 越界 → 忽略
  assert.strictEqual(hb.sel, 1);
});

test('hotbar: 滚轮双向环绕', () => {
  const mount = mkEl();
  const hb = mkHotbar({doc: fakeDoc, mount, items: [{icon: 'a'}, {icon: 'b'}, {icon: 'c'}]});
  const mode = mkMode({id: 'x', hotbar: hb});
  mode.onWheel(1); mode.onWheel(1);
  assert.strictEqual(hb.sel, 2);
  mode.onWheel(1); // 2→0 环绕
  assert.strictEqual(hb.sel, 0);
  mode.onWheel(-1); // 0→2 反向环绕
  assert.strictEqual(hb.sel, 2);
});

test('hotbar: cnt 实时重读与 empty 态', () => {
  const mount = mkEl();
  let n = 0;
  const hb = mkHotbar({doc: fakeDoc, mount, items: [{icon: '🧵', lbl: '引线', cnt: ()=>n}]});
  hb.show();
  const slot = mount.children[0];
  assert.ok(slot.classList.contains('empty')); // 0 库存 → empty
  n = 5;
  hb.refresh();
  assert.strictEqual(slot.querySelector('.cnt').textContent, 5);
  assert.ok(!slot.classList.contains('empty'));
});

/* ============ T10 item 槽型: 像素图标+数量+耐久条 ============ */

test('item 槽: dataURL 喂 img.src / emoji 文本喂 icon / 名称走 ITEMS', () => {
  const mount = mkEl();
  const hb = mkHotbar({doc: fakeDoc, mount,
    items: [{item: 'planks'}, {item: 'rotten_flesh'}]});
  hb.show();
  const pixHtml = mount.children[0].innerHTML;
  assert.ok(pixHtml.includes('<img class="pic"')); // data: 前缀 → <img>
  assert.ok(pixHtml.includes('src="data:image/png;base64,AA"'));
  assert.ok(pixHtml.includes('木板')); // lbl 取 ITEMS[id].name
  const emoHtml = mount.children[1].innerHTML;
  assert.ok(emoHtml.includes('<span class="icon">🥓')); // 文本 → icon span, 不造 img
  assert.ok(!emoHtml.includes('<img'));
});

test('item 槽: refresh 重读数量(>1 才显)与耐久条宽/档位, 归零 empty', () => {
  const mount = mkEl();
  let n = 1; let r = 0.75;
  const hb = mkHotbar({doc: fakeDoc, mount,
    items: [{item: 'pick_wood', cnt: () => n, dur: () => r}]});
  hb.show();
  const slot = mount.children[0];
  const fill = slot.querySelector('.dur i');
  assert.strictEqual(slot.querySelector('.cnt').textContent, ''); // 单件工具不显数量
  assert.strictEqual(fill.style.width, '75%');
  assert.ok(fill.classList.contains('bar-hi')); // ≥50% 绿档
  n = 5; r = 0.3;
  hb.refresh();
  assert.strictEqual(slot.querySelector('.cnt').textContent, '5');
  assert.strictEqual(fill.style.width, '30%');
  assert.ok(fill.classList.contains('bar-mid')); // 25%~50% 黄档
  n = 0; r = 0.1;
  hb.refresh();
  assert.ok(slot.classList.contains('empty')); // 数量归零 → empty 态
  assert.strictEqual(fill.style.width, '10%');
  assert.ok(fill.classList.contains('bar-lo')); // <25% 红档
});

/* ============ T10 sortInv: 一键整理(同项合并·首现序) ============ */

test('sortInv: 主格内同项合并·首现序稳定·工具耐久保留·快捷栏不动', () => {
  const realStackMax = globalThis.stackMax;
  globalThis.stackMax = (id) => ({planks: 64, cobble: 64, pick_wood: 1}[id] || 0);
  try {
    const inv = {slots: [
      ...Array(8).fill(null),
      {id: 'cobble', n: 5}, // 槽 8(快捷栏尾) — 快捷栏不参与整理
      {id: 'planks', n: 30}, {id: 'planks', n: 30}, // 槽 9/10 跨槽同项
      {id: 'pick_wood', n: 1, dur: 77}, // 槽 11 工具带耐久
      ...Array(15).fill(null),
    ]};
    sortInv(inv);
    assert.deepStrictEqual(inv.slots[8], {id: 'cobble', n: 5}); // 快捷栏原位不动
    assert.deepStrictEqual(inv.slots[9], {id: 'planks', n: 60}); // 主格首格合并一整堆
    assert.deepStrictEqual(inv.slots[10], {id: 'pick_wood', n: 1, dur: 77}); // 耐久随堆保留
    assert.strictEqual(inv.slots.filter((x) => x).length, 3); // 主格空槽压到尾部
  } finally {
    globalThis.stackMax = realStackMax; /* 还真件: 桩不外溢(摆放台上限用例走真 stackMax) */
  }
});

/* ============ T10 mkCraftPanel: 挂载/网格 ============ */

test('craft 面板: 挂载/卸载幂等 + 背包网格 18 主格+9 快捷镜像+摆放台 9 格', () => {
  const doc = mkDoc();
  const inv = {slots: [
    ...Array(9).fill(null), {id: 'planks', n: 12}, ...Array(17).fill(null),
  ]};
  const panel = mkCraftPanel({doc, inv, recipes: [R_PLANKS], onCraft() {}});
  panel.show();
  panel.show(); // 再挂 → 不重复
  assert.strictEqual(doc.body.children.length, 1);
  const cells = collect(panel.root, 'mkp-cell');
  assert.strictEqual(cells.length, 36); // 18 主格 + 9 快捷镜像 + 摆放台 3×3(台格恒在 DOM, 造物页才可见)
  assert.ok(cells[0].innerHTML.includes('data:image/png;base64,AA')); // 主格首格 = 槽 9 的木板
  assert.ok(collect(panel.root, 'mkp-quest').length === 1); // 任务卡占位容器(T15 填)
  assert.strictEqual(collect(panel.root, 'mkp-oslot').length, 1); // 产出槽(crafting-grid §5)
  panel.remove();
  panel.remove(); // 再卸 → 幂等
  assert.strictEqual(doc.body.children.length, 0);
});

test('craft 面板: 🧹 整理按钮 → sortInv 就地合并 + onSort 通知 + 网格重画', () => {
  const doc = mkDoc();
  const inv = {slots: [
    ...Array(9).fill(null), {id: 'planks', n: 30}, {id: 'planks', n: 30}, ...Array(16).fill(null),
  ]};
  let sorted = 0;
  const panel = mkCraftPanel({doc, inv, recipes: [R_PLANKS], onSort() {
    sorted++;
  }});
  panel.show();
  collect(panel.root, 'mkp-sort')[0].onclick();
  assert.deepStrictEqual(inv.slots[9], {id: 'planks', n: 60}); // 主格首格合并
  assert.strictEqual(sorted, 1);
  const cells = collect(panel.root, 'mkp-cell');
  assert.ok(cells[0].innerHTML.includes('60')); // 主格首格已重画(网格顺序=槽 9 起, 二轮: 背包页 DOM 序在前)
  panel.remove();
});

/* ============ 背包格点选搬运: 起手高亮 → 点目标格 onMove(无拖拽) ============ */

test('craft 面板: 点非空格起手高亮(pick 类), 点目标格 → onMove(from,to) + 收高亮', () => {
  const doc = mkDoc();
  const inv = {slots: [
    {id: 'planks', n: 12}, ...Array(26).fill(null), // 快捷栏槽 0 占位, 其余空
  ]};
  const moves = [];
  const panel = mkCraftPanel({doc, inv, recipes: [R_PLANKS], onMove(from, to) {
    moves.push([from, to]);
  }});
  panel.show();
  collect(panel.root, 'mkp-cell')[18].onclick(); // 快捷镜像首格 = 槽 0: 起手(二轮镜像格 DOM 序 18~26)
  let cells = collect(panel.root, 'mkp-cell'); // refresh 重建, 重取
  assert.ok(cells[18].classList.contains('pick'), '起手格高亮');
  cells[0].onclick(); // 主格首格 = 槽 9(空位): 搬去那里
  assert.deepStrictEqual(moves, [[0, 9]], 'onMove 报模式层执行(空位/并堆/对调政策不在面板)');
  cells = collect(panel.root, 'mkp-cell');
  assert.ok(!cells[18].classList.contains('pick'), '搬运后收高亮');
  panel.remove();
});

test('craft 面板: 搬运边界 — 再点原格=放下, 无起手点空格=无效, 均不触发 onMove', () => {
  const doc = mkDoc();
  const inv = {slots: [
    {id: 'planks', n: 12}, ...Array(26).fill(null),
  ]};
  const moves = [];
  const panel = mkCraftPanel({doc, inv, recipes: [R_PLANKS], onMove(from, to) {
    moves.push([from, to]);
  }});
  panel.show();
  collect(panel.root, 'mkp-cell')[18].onclick(); // 槽 0 起手(二轮: 镜像格 DOM 序 18~26)
  collect(panel.root, 'mkp-cell')[18].onclick(); // 再点原格 → 放下
  assert.strictEqual(moves.length, 0);
  assert.ok(!collect(panel.root, 'mkp-cell')[18].classList.contains('pick'), '放下后无高亮');
  collect(panel.root, 'mkp-cell')[3].onclick(); // 无起手 + 空格 → 无事
  collect(panel.root, 'mkp-cell')[19].onclick(); // 无起手 + 空格(快捷镜像) → 无事
  assert.strictEqual(moves.length, 0);
  panel.remove();
});

test('craft 面板: onMove 后整幅重画反映搬移结果(面板只重读 inv, 搬移在模式层)', () => {
  const doc = mkDoc();
  const inv = {slots: [
    ...Array(9).fill(null), {id: 'planks', n: 12}, ...Array(17).fill(null), // 槽 9 有货
  ]};
  /* 模式层口径的最小搬移(镜像 moveSlot 空位语义): 整摞搬去空位 */
  const move = (from, to) => {
    inv.slots[to] = inv.slots[from];
    inv.slots[from] = null;
  };
  const panel = mkCraftPanel({doc, inv, recipes: [R_PLANKS], onMove: move});
  panel.show();
  collect(panel.root, 'mkp-cell')[0].onclick(); // 槽 9 起手(二轮: 背包页 DOM 序在前)
  collect(panel.root, 'mkp-cell')[5].onclick(); // 搬去槽 14
  const cells = collect(panel.root, 'mkp-cell'); // DOM 序(二轮): 主格 18 → 镜像 9 → 摆放台 9
  assert.ok(!cells[0].innerHTML.includes('data:image'), '槽 9 已腾空');
  assert.ok(cells[5].innerHTML.includes('data:image/png;base64,AA'), '槽 14 收到木板');
  panel.remove();
});

test('craft 面板: 🧹 整理收起搬运起手(主格重排后起手槽号失义) + 关面板收手', () => {
  const doc = mkDoc();
  const inv = {slots: [ /* 槽 0/1 快捷栏 · 槽 18 主格(整理对象) */
    {id: 'planks', n: 12}, {id: 'planks', n: 30}, ...Array(16).fill(null),
    {id: 'planks', n: 30}, ...Array(8).fill(null),
  ]};
  const moves = [];
  const panel = mkCraftPanel({doc, inv, recipes: [R_PLANKS], onMove(from, to) {
    moves.push([from, to]);
  }});
  panel.show();
  collect(panel.root, 'mkp-cell')[18].onclick(); // 槽 0 起手(二轮: 镜像格 DOM 序 18~26)
  collect(panel.root, 'mkp-sort')[0].onclick(); // 整理 → 收起手
  assert.ok(!collect(panel.root, 'mkp-cell')[18].classList.contains('pick'), '整理后无高亮');
  assert.strictEqual(moves.length, 0, '整理不是搬运' + ' 实 ' + moves.length);
  collect(panel.root, 'mkp-cell')[18].onclick(); // 重新起手
  panel.close(); // 关面板 → 下次打开不带旧高亮
  panel.show();
  assert.ok(!collect(panel.root, 'mkp-cell')[18].classList.contains('pick'), '重开无残留高亮');
  panel.remove();
});

/* ============ T10 配方卡: 形状 + 过滤 ============ */

test('craft 面板: 卡片=产物大图+×数量+材料chip×数+站点徽标, 任选材料逐候选', () => {
  const doc = mkDoc();
  /* 备齐三卡材料(齐料亮卡, chip 无 lack 类可精确计数); T9 页签化: 卡按类分页看 */
  const inv = {slots: [
    ...Array(9).fill(null), {id: 'log', n: 2}, {id: 'planks', n: 5}, {id: 'stick', n: 3},
    {id: 'coal', n: 1}, ...Array(13).fill(null),
  ]};
  const panel = mkCraftPanel({doc, inv, recipes: [R_PLANKS, R_PICK, R_TORCH], onCraft() {}});
  panel.show();
  pickL1(panel, 'craft'); // 二轮三页签: 默认背包页, 配方卡在造物页
  pickTab(panel, 'tool');
  const pickCard = collect(panel.root, 'mkp-card')[0]; // 工具页: 木镐
  assert.ok(pickCard.innerHTML.includes('data-btn="table"')); // table 级徽标(像素图标桩标记)
  assert.strictEqual((pickCard.innerHTML.match(/class="mkp-chip"/g) || []).length, 2); // planks + stick
  assert.ok(pickCard.innerHTML.includes('×3'));
  pickTab(panel, 'block');
  const cards = collect(panel.root, 'mkp-card'); // 方块页: 木板+火把(双亮原序)
  assert.strictEqual(cards.length, 2);
  const planksCard = cards[0];
  assert.ok(planksCard.innerHTML.includes('src="data:image/png;base64,AA"')); // 产物像素大图
  assert.ok(planksCard.innerHTML.includes('×4')); // 产物数量
  assert.ok(!planksCard.innerHTML.includes('data-btn="table"')); // hand 级无徽标
  assert.strictEqual((planksCard.innerHTML.match(/class="mkp-chip"/g) || []).length, 1); // log×1
  const torchCard = cards[1];
  assert.strictEqual((torchCard.innerHTML.match(/class="mkp-chip"/g) || []).length, 3); // 任选 coal/charcoal + stick
  panel.remove();
});

test('craft 面板: bread/bone_meal/bow_item 默认过滤, opts.allow 放开', () => {
  const doc = mkDoc();
  const inv = {slots: new Array(27).fill(null)};
  const hidden = ['bread', 'bone_meal', 'bow_item'].map((id) => (
    {id, out: {item: id, n: 1}, station: 'table', shape: {rows: [['wheat'], ['wheat'], ['wheat']]}}));
  const p1 = mkCraftPanel({doc, inv, recipes: [...hidden, R_PLANKS], onCraft() {}});
  p1.show();
  pickL1(p1, 'craft'); // 二轮: 配方卡在造物页
  pickTab(p1, 'mat');
  assert.strictEqual(collect(p1.root, 'mkp-card').length, 0); // 材料页: bone_meal/bow_item 全滤
  pickTab(p1, 'block');
  assert.strictEqual(collect(p1.root, 'mkp-card').length, 1); // 只剩 planks(方块页常驻)
  p1.remove();
  const p2 = mkCraftPanel({doc, inv, recipes: [...hidden, R_PLANKS], allow: ['bread'], onCraft() {}});
  p2.show();
  pickL1(p2, 'craft'); // 二轮: 配方卡在造物页
  pickTab(p2, 'food');
  assert.strictEqual(collect(p2.root, 'mkp-card').length, 1); // bread 放开(食物页可见)
  assert.strictEqual(collect(p2.root, 'mkp-card')[0].dataset.recipe, 'bread');
  p2.remove();
});

/* ============ T10 卡片亮灰: canCraft(真件)驱动 ============ */

test('craft 面板: 缺料→卡片 dim+chip lack(have/need), 补料刷新恢复亮', () => {
  const doc = mkDoc();
  const inv = {slots: new Array(27).fill(null)};
  const panel = mkCraftPanel({doc, inv, recipes: [R_PLANKS], onCraft() {}});
  panel.show();
  pickL1(panel, 'craft'); // 二轮: 配方卡在造物页
  pickTab(panel, 'block'); // planks 归方块页(T9 页签化)
  let card = collect(panel.root, 'mkp-card')[0];
  assert.ok(card.classList.contains('dim')); // 空背包缺原木 → 整卡灰(真 canCraft 驱动)
  assert.ok(card.innerHTML.includes('class="mkp-chip lack"')); // 缺的材料灰显
  assert.ok(card.innerHTML.includes('>0/1<')); // have/need 计数
  inv.slots[9] = {id: 'log', n: 1}; // 模式层入包路径的等价直改(背包引用共享)
  panel.refresh();
  card = collect(panel.root, 'mkp-card')[0];
  assert.ok(!card.classList.contains('dim'));
  assert.ok(!card.innerHTML.includes('lack'));
  panel.remove();
});

/* ============ 滑翔翼 T-G01 评审 R1: 配方卡常显守门 — 不进 KIT_HIDDEN_RECIPES ============ */

test('滑翔翼配方卡常显(T-G01 R1 守门): KIT_HIDDEN_RECIPES 不含 glider(glider-spec §3.2 拍板公开)', () => {
  /* 清单是 mode-kit 顶层 const(浏览器共享词法名, vm/模块作用域取不到) → 从源码
     文本正则提取真值(showroom-mode.test.js:356 同法); 严禁改 js/mode-kit.js 本体(T-G03 票面) */
  const mkSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'mode-kit.js'), 'utf8');
  const m = mkSrc.match(/const KIT_HIDDEN_RECIPES = (\[[^\]]*\]);/);
  assert.ok(m, 'KIT_HIDDEN_RECIPES 字面量可解析(源码扫描前提)');
  const list = JSON.parse(m[1].replace(/'/g, '"'));
  assert.ok(Array.isArray(list) && list.length > 0, '隐藏清单非空(基线 4 条彩蛋在册)');
  assert.ok(!list.includes('glider'),
      'glider 不进隐藏清单: 隐藏配方不参与摆放匹配(mode-kit visibleRecipes 过滤), ' +
      '藏了孩子摆对材料也合不出; 公开=任务 q27 卡与合成卡天然对齐(glider-spec §3.2 裁定)');
});

/* ============ 2026-11 卡序排序(刚做过→可制造→缺料) + 卡片 DOM 复用 ============ */

test('craft 面板: 卡序=可制造在前缺料在后(同档稳定=原配方序)', () => {
  const doc = mkDoc();
  /* T9 页签化: 跨类卡序断言改工具页同类双桩(木剑 hand 级/木镐 table 级);
     planks5+stick2 恰够镐(3+2)与剑(2+1) → 双亮, 按原配方序 */
  const inv = {slots: [
    ...Array(9).fill(null), {id: 'planks', n: 5}, {id: 'stick', n: 2},
    ...Array(16).fill(null),
  ]};
  const panel = mkCraftPanel({doc, inv, recipes: [R_PICK, R_SWORD], onCraft() {}});
  panel.show();
  pickL1(panel, 'craft'); // 二轮: 进造物页, 默认工具页(首造工具是主动作)
  assert.deepStrictEqual(collect(panel.root, 'mkp-card').map((c) => c.dataset.recipe),
      ['pick_wood', 'sword_wood'], '双亮卡在前(同档稳定=原配方序)');
  panel.remove();
});

test('craft 面板: 合成后该配方卡置顶(仍可制造时从次位跳第一)', () => {
  const doc = mkDoc();
  const inv = {slots: [
    ...Array(9).fill(null), {id: 'log', n: 2}, {id: 'planks', n: 5}, {id: 'stick', n: 2},
    {id: 'coal', n: 2}, ...Array(13).fill(null),
  ]};
  const panel = mkCraftPanel({doc, inv, recipes: [R_PLANKS, R_TORCH], onCraft() {}});
  panel.show();
  pickL1(panel, 'craft'); // 二轮: 配方卡在造物页
  pickTab(panel, 'block'); // 双配方同归方块页(T9 页签化)
  collect(panel.root, 'mkp-card')[1].onclick(); // 点火把卡 = 一键摆入(coal1+stick1)
  const out = collect(panel.root, 'mkp-oslot')[0];
  out._ev.pointerdown({preventDefault() {}});
  out._ev.pointerup(); // 短按一发 → 4 火把入包
  /* 合成后 coal1+stick1 仍够再造 → 火把从次位跳第一(刚做过置顶), planks 让位 */
  assert.deepStrictEqual(collect(panel.root, 'mkp-card').map((c) => c.dataset.recipe),
      ['torch', 'planks'], '刚做过且仍可造 → 置顶第一');
  panel.remove();
});

test('craft 面板: 合成后材料尽(灰卡)不置顶, 沉回缺料档垫底', () => {
  const doc = mkDoc();
  /* T9 页签化: 跨类三配方 → 双 block 桩(木板常亮/火把刚做转灰) */
  const inv = {slots: [
    ...Array(9).fill(null), {id: 'log', n: 2}, {id: 'planks', n: 5}, {id: 'stick', n: 2},
    {id: 'coal', n: 1}, ...Array(13).fill(null),
  ]};
  const panel = mkCraftPanel({doc, inv, recipes: [R_PLANKS, R_TORCH], onCraft() {}});
  panel.show();
  pickL1(panel, 'craft'); // 二轮: 配方卡在造物页
  pickTab(panel, 'block'); // 双配方同归方块页
  collect(panel.root, 'mkp-card')[1].onclick(); // 点火把卡 = 一键摆入(coal1+stick1)
  const out = collect(panel.root, 'mkp-oslot')[0];
  out._ev.pointerdown({preventDefault() {}});
  out._ev.pointerup(); // 短按一发 → 4 火把入包, 煤尽 → 火把灰
  /* 刚做灰卡不置顶: 可造木板在前, 灰卡垫底(2026-11-04 口径: 灰卡排第一反而挡住下一个能做的) */
  assert.deepStrictEqual(collect(panel.root, 'mkp-card').map((c) => c.dataset.recipe),
      ['planks', 'torch'], '灰卡不置顶: 沉回缺料档垫底');
  panel.remove();
});

test('craft 面板: 卡片 DOM 复用 — 观感签名未变回挂旧节点, 变了才重建', () => {
  const doc = mkDoc();
  /* T9 页签化: 工具页三桩——剑亮/镐灰(stick 1/2)/同产物异配方灰卡(cobblestone
     恒缺 0/1 签名恒定); 清棍驱动两卡签名变化, 恒定灰卡对照复用行为 */
  const R_SWORD_B = {id: 'sword_wood_b', out: {item: 'sword_wood', n: 1}, station: 'hand',
    shape: {rows: [['cobblestone']]}}; // 同产物异配方: cobblestone 恒缺 → 灰卡签名恒定
  const inv = {slots: [...Array(9).fill(null), {id: 'planks', n: 5}, {id: 'stick', n: 1},
    ...Array(16).fill(null)]};
  const panel = mkCraftPanel({doc, inv, recipes: [R_SWORD, R_PICK, R_SWORD_B], onCraft() {}});
  panel.show();
  pickL1(panel, 'craft'); // 二轮: 配方卡在造物页(默认工具页=三桩同页)
  const before = collect(panel.root, 'mkp-card');
  assert.deepStrictEqual(before.map((c) => c.dataset.recipe),
      ['sword_wood', 'pick_wood', 'sword_wood_b'], '亮卡在前(剑), 灰卡按配方序垫底');
  inv.slots[10] = null; // 棍清空 → 剑亮转灰/镐灰加深(两卡签名变), 恒灰卡不变
  panel.refresh();
  const after = collect(panel.root, 'mkp-card');
  const byRecipe = (arr, id) => arr.find((c) => c.dataset.recipe === id);
  assert.strictEqual(byRecipe(after, 'sword_wood_b'), byRecipe(before, 'sword_wood_b'),
      '签名未变 → 复用同一 DOM 节点(重建会丢已解码位图)');
  assert.notStrictEqual(byRecipe(after, 'sword_wood'), byRecipe(before, 'sword_wood'),
      '亮→灰签名变 → 重建新节点');
  assert.ok(byRecipe(after, 'sword_wood').classList.contains('dim'), '重建节点带上 dim 类');
  panel.remove();
});

test('craft 面板: 灰卡产物与缺料 chip 走 iconOfGray 灰版, 亮卡零灰版', () => {
  const doc = mkDoc();
  /* T9 页签化: 工具页同类双桩 — 镐双缺(planks0/3+stick1/2)灰, 剑恰料亮 */
  const inv = {slots: [...Array(9).fill(null), {id: 'planks', n: 2}, {id: 'stick', n: 1},
    ...Array(16).fill(null)]};
  const grayLog = [];
  globalThis.iconOfGray = (id) => {
    grayLog.push(id);
    return 'data:image/png;base64,GRAY';
  };
  try {
    const panel = mkCraftPanel({doc, inv, recipes: [R_PICK, R_SWORD], onCraft() {}});
    panel.show();
    pickL1(panel, 'craft'); // 二轮: 配方卡在造物页(默认工具页)
    const cards = collect(panel.root, 'mkp-card');
    assert.deepStrictEqual(cards.map((c) => c.dataset.recipe), ['sword_wood', 'pick_wood']);
    assert.ok(cards[0].innerHTML.includes('data:image/png;base64,AA'), '亮卡产物走 iconOf 彩版');
    assert.ok(!cards[0].innerHTML.includes('GRAY'), '亮卡零灰版');
    assert.ok(cards[1].innerHTML.includes('GRAY'), '灰卡产物+缺料 chip 走灰版');
    assert.ok(grayLog.includes('pick_wood') && grayLog.includes('planks') &&
        grayLog.includes('stick'), '灰卡产物与两个缺料 chip 均取灰版');
    assert.ok(!grayLog.includes('sword_wood'), '亮卡产物与剑 chip 不取灰版');
    panel.remove();
  } finally {
    delete globalThis.iconOfGray; /* 还原全局(镜像 hintForItem 桩口径) */
  }
});

test('craft 面板: 站点外只列 hand 级卡(正典配方书口径), 近台全列 + 外圈锁格', () => {
  const doc = mkDoc();
  const inv = {slots: new Array(27).fill(null)};
  const panel = mkCraftPanel({doc, inv, recipes: [R_SWORD, R_PICK],
    station: () => false, onCraft() {}});
  panel.show();
  pickL1(panel, 'craft'); // 二轮: 配方卡/摆放台在造物页
  assert.strictEqual(collect(panel.root, 'mkp-card').length, 1, '站点外: table 卡不列, hand 卡在列');
  assert.ok(collect(panel.root, 'mkp-card')[0].dataset.recipe === 'sword_wood');
  const bench = collect(panel.root, 'mkp-cell').slice(27, 36); // 摆放台 9 格(二轮: 台格 DOM 序 27~35)
  assert.strictEqual(bench.filter((c) => c.classList.contains('lock')).length, 5, '外圈 5 格锁定(左上 2×2 激活)');
  assert.ok(bench[2].classList.contains('lock') && !bench[4].classList.contains('lock'), '下标 2 锁/4 激活');
  assert.ok(!bench[2].onclick, '锁定格不接点击(无搬入; 真 DOM 未接 handler=null/undefined, 断 falsy)');
  panel.close();
  const panel2 = mkCraftPanel({doc, inv, recipes: [R_SWORD, R_PICK], onCraft() {}});
  panel2.show(); // 缺省 station 恒 true
  pickL1(panel2, 'craft'); // 二轮: 配方卡/摆放台在造物页
  assert.strictEqual(collect(panel2.root, 'mkp-card').length, 2, '近台: 全列');
  assert.strictEqual(
      collect(panel2.root, 'mkp-cell').slice(27, 36).filter((c) => c.classList.contains('lock')).length, 0);
  panel2.remove();
  panel.remove();
});

/* ============ 摆放台交互(crafting-grid §5): 点选搬运入格 · BE 一键摆入 · 产出槽 ============ */

test('craft 面板: 点背包格→摆放格整摞入格(真 remove 扣槽)+onGridMove; 异种拒绝收手不散', () => {
  const doc = mkDoc();
  const inv = {slots: [
    ...Array(9).fill(null), {id: 'planks', n: 12}, {id: 'log', n: 3}, ...Array(16).fill(null),
  ]};
  let gridMoves = 0;
  const panel = mkCraftPanel({doc, inv, recipes: [R_PLANKS], onCraft() {},
    onGridMove() {
      gridMoves++;
    }});
  panel.show();
  collect(panel.root, 'mkp-cell')[0].onclick(); // 背包页: 主格首格(槽 9)起手
  pickL1(panel, 'craft'); // 切造物页(起手跨页保留, 二轮搬运主路径)
  collect(panel.root, 'mkp-cell')[27].onclick(); // 摆放台格 0: 整摞入格
  assert.strictEqual(inv.slots[9], null, 'remove 真扣整摞');
  let all = collect(panel.root, 'mkp-cell');
  assert.ok(all[27].innerHTML.includes('12'), '摆放格显示 12 件');
  assert.strictEqual(gridMoves, 1);
  // 异种拒绝: 起 log 点已有 planks 的格 0
  pickL1(panel, 'bag'); // 回背包页起手(造物页无背包格, 二轮口径)
  collect(panel.root, 'mkp-cell')[1].onclick(); // 槽 10(log)起手
  pickL1(panel, 'craft');
  collect(panel.root, 'mkp-cell')[27].onclick(); // 格 0 异种 → 拒绝
  assert.ok(inv.slots[10] && inv.slots[10].id === 'log', '异种拒绝: 原槽不动');
  assert.strictEqual(gridMoves, 1, '拒绝不算搬');
  pickL1(panel, 'bag'); // 回背包页验起手保留(收手不散)
  all = collect(panel.root, 'mkp-cell');
  assert.ok(all[1].classList.contains('pick'), '起手保留(收手不散)');
  panel.remove();
});

test('craft 面板: 工具/可耗损物不入格(durOf>0 拒绝, 避开耐久重铸)', () => {
  const doc = mkDoc();
  const inv = {slots: [
    ...Array(9).fill(null), {id: 'pick_wood', n: 1, dur: 120}, ...Array(17).fill(null),
  ]};
  const panel = mkCraftPanel({doc, inv, recipes: [R_PLANKS], onCraft() {}});
  panel.show();
  collect(panel.root, 'mkp-cell')[0].onclick(); // 工具(槽 9)起手
  pickL1(panel, 'craft'); // 切造物页
  collect(panel.root, 'mkp-cell')[27].onclick(); // 摆放格 → 拒绝
  assert.deepStrictEqual({...inv.slots[9]}, {id: 'pick_wood', n: 1, dur: 120}, '工具原槽不动');
  const bench = collect(panel.root, 'mkp-cell')[27];
  assert.strictEqual(bench.innerHTML, '', '摆放格保持空');
  panel.remove();
});

test('craft 面板: 摆放格→背包格整摞退回(真 add 收包); 格→格并堆', () => {
  const doc = mkDoc();
  const inv = {slots: [
    ...Array(9).fill(null), {id: 'planks', n: 12}, ...Array(17).fill(null),
  ]};
  const panel = mkCraftPanel({doc, inv, recipes: [R_PLANKS], onCraft() {}});
  panel.show();
  collect(panel.root, 'mkp-cell')[0].onclick(); // 槽 9 起手(背包页)
  pickL1(panel, 'craft'); // 切造物页
  collect(panel.root, 'mkp-cell')[27].onclick(); // 入格 0(12 件)
  collect(panel.root, 'mkp-cell')[27].onclick(); // 格 0 起手
  pickL1(panel, 'bag'); // 回背包页(台格起手跨页保留)
  collect(panel.root, 'mkp-cell')[5].onclick(); // 点背包格(槽 14) → 整摞退回
  assert.deepStrictEqual({...inv.slots[0]}, {id: 'planks', n: 12}, 'add 收包落首个空位(快捷栏槽 0)');
  assert.strictEqual(collect(panel.root, 'mkp-cell')[27].innerHTML, '', '格 0 已腾空');
  // 同种并堆: 先入一摞, 再从背包入第二摞(堆叠上限经 stackMax(items-core), 12+12=24)
  inv.slots[9] = {id: 'planks', n: 12}; /* 模式层等价直改回填 */
  collect(panel.root, 'mkp-cell')[0].onclick(); // 槽 9 起手
  pickL1(panel, 'craft');
  collect(panel.root, 'mkp-cell')[27].onclick(); // 入格 0(12 件)
  pickL1(panel, 'bag');
  inv.slots[10] = {id: 'planks', n: 12};
  collect(panel.root, 'mkp-cell')[1].onclick(); // 槽 10 起手
  pickL1(panel, 'craft');
  collect(panel.root, 'mkp-cell')[27].onclick(); // 再入格 0 → 并堆
  assert.ok(collect(panel.root, 'mkp-cell')[27].innerHTML.includes('24'),
      '同种并堆到 24(入格容量走 stackMax, 64 魔数已清零)');
  assert.strictEqual(panel.cellAt(9), null, '查询面 cellAt: 槽 9 已整摞入格');
  panel.remove();
});

test('craft 面板: 点卡=BE 一键摆入(真 fillGrid) → 产出槽亮 → 点击一发 onCraft', () => {
  const doc = mkDoc();
  const inv = {slots: [...Array(9).fill(null), {id: 'log', n: 2}, ...Array(17).fill(null)]};
  const outs = [];
  const panel = mkCraftPanel({doc, inv, recipes: [R_PLANKS], onCraft(out) {
    outs.push(out);
  }});
  panel.show();
  pickL1(panel, 'craft'); // 二轮: 配方卡/摆放台在造物页
  pickTab(panel, 'block'); // planks 归方块页(T9 页签化)
  collect(panel.root, 'mkp-card')[0].onclick(); // 点卡 = 一键摆入(拍板③)
  assert.deepStrictEqual({...inv.slots[9]}, {id: 'log', n: 1}, 'fillGrid 真扣背包 1 件');
  const bench = collect(panel.root, 'mkp-cell')[27];
  assert.ok(bench.innerHTML.includes('🥓'), '原木 1 件入格 0(单件不显数量, emoji 图标)');
  let out = collect(panel.root, 'mkp-oslot')[0];
  assert.ok(out.classList.contains('on'), '摆对图案 → 产出槽亮(预览 planks ×4)');
  out._ev.pointerdown({preventDefault() {}});
  out._ev.pointerup(); // 短按 → 合成一发
  assert.deepStrictEqual(outs, [{item: 'planks', n: 4, leftover: 0}]);
  out = collect(panel.root, 'mkp-oslot')[0];
  assert.ok(out.classList.contains('off'), '格扣空 → 产出槽复灰');
  // 摆空点产出槽: 不合成, 不炸
  out._ev.pointerdown({preventDefault() {}});
  out._ev.pointerup();
  assert.strictEqual(outs.length, 1);
  panel.remove();
});

test('craft 面板: 重复点卡=再备一套, 产出槽长按连做 0.3s/发至材料尽(拍板④)', (t) => {
  t.mock.timers.enable({apis: ['setTimeout', 'setInterval']});
  const doc = mkDoc();
  const inv = {slots: [...Array(9).fill(null), {id: 'log', n: 2}, ...Array(17).fill(null)]};
  const outs = [];
  const panel = mkCraftPanel({doc, inv, recipes: [R_PLANKS], onCraft(out) {
    outs.push(out);
  }});
  panel.show();
  pickL1(panel, 'craft'); // 二轮: 配方卡在造物页
  pickTab(panel, 'block'); // planks 归方块页(T9 页签化)
  collect(panel.root, 'mkp-card')[0].onclick(); // 备第一套
  collect(panel.root, 'mkp-card')[0].onclick(); // 再点 = 备第二套(格 0 n=2)
  const bench = collect(panel.root, 'mkp-cell')[27];
  assert.ok(bench.innerHTML.includes('2'), '两套备料');
  const out = collect(panel.root, 'mkp-oslot')[0]; /* 产出槽不随 refresh 重建 */
  out._ev.pointerdown({preventDefault() {}});
  t.mock.timers.tick(399); // 不足 0.4s: 不合成
  assert.strictEqual(outs.length, 0);
  out._ev.pointerup(); // 短按松开 → 一发
  assert.strictEqual(outs.length, 1);

  out._ev.pointerdown({preventDefault() {}});
  t.mock.timers.tick(400); // 0.4s → 连做启动: 立即一发
  assert.strictEqual(outs.length, 2);
  t.mock.timers.tick(300); // 第三发: 格已空 → nomatch 自动停
  assert.strictEqual(outs.length, 2);
  t.mock.timers.tick(900);
  assert.strictEqual(outs.length, 2, '停后不再连发');
  out._ev.pointerup();
  panel.remove();
});

test('craft 面板: 关面板格内材料退回背包; 满包装不下经 onReturnLeft 报掉落(零惩罚)', () => {
  const doc = mkDoc();
  const inv = {slots: Array.from({length: 27}, (v, i) => (
    i === 26 ? {id: 'log', n: 1} : {id: 'stone', n: 64}))}; // 全满只留 1 原木
  const lefts = [];
  let closed = false;
  const panel = mkCraftPanel({doc, inv, recipes: [R_PLANKS], onCraft() {},
    onReturnLeft(l) {
      lefts.push(l);
    }, onClose() {
      closed = true;
    }});
  panel.show();
  collect(panel.root, 'mkp-cell')[17].onclick(); // 主格末格(槽 26 log)起手
  pickL1(panel, 'craft'); // 切造物页(起手跨页保留)
  collect(panel.root, 'mkp-cell')[27].onclick(); // 入摆放格
  assert.strictEqual(inv.slots[26], null);
  inv.slots[26] = {id: 'stone', n: 64}; // 模拟期间模式层填满该槽(熔炉产物入包等)
  panel.close(); // 关面板 → 退料: 满包 add 拒收 → onReturnLeft
  assert.deepStrictEqual(lefts, [[{id: 'log', n: 1}]]);
  assert.strictEqual(closed, true, '退料不打断 onClose 链');
  panel.remove();
  // 非满包: 退回背包, 不触发 onReturnLeft
  const inv2 = {slots: [...Array(27).fill(null)]};
  inv2.slots[9] = {id: 'log', n: 1};
  const lefts2 = [];
  const p2 = mkCraftPanel({doc, inv: inv2, recipes: [R_PLANKS], onCraft() {},
    onReturnLeft(l) {
      lefts2.push(l);
    }});
  p2.show();
  collect(p2.root, 'mkp-cell')[0].onclick(); // 槽 9 起手
  pickL1(p2, 'craft'); // 切造物页
  collect(p2.root, 'mkp-cell')[27].onclick(); // 入格
  p2.close();
  assert.strictEqual(lefts2.length, 0, '装得下: 静默退包' + ' 实 ' + lefts2.length);
  assert.deepStrictEqual({...inv2.slots[0]}, {id: 'log', n: 1}, '原木回包(add 落首个空位)');
  p2.remove();
});

/* ============ T9 一级分栏(合成|装备) + 分类页签改版(去「全部」增「材料」) ============ */

/* 页签点击 helper: 按键名点页签(生产端 dataset.tab 可测锚点) */
function pickTab(panel, key) {
  const t = collect(panel.root, 'mkp-tab').find((b) => b.dataset.tab === key);
  assert.ok(t, '页签 ' + key + ' 应在(写测试别点错名)');
  t.onclick();
}

/* L1 一级页签点击 helper: 按页名点页签(生产端 dataset.page 可测锚点) */
function pickL1(panel, page) {
  const b = collect(panel.root, 'mkp-l1tab').find((x) => x.dataset.page === page);
  assert.ok(b, 'L1 页签 ' + page + ' 应在(写测试别点错名)');
  b.onclick();
}

/* equip 缝桩: 装备页全部数据/意图经此注入(生产=adventure 装配), log 记调用 */
function mkEquipStub(worn) {
  const log = {slots: [], wears: [], paints: 0, built: 0, disposed: 0};
  return {log, equip: {
    worn: () => worn,
    pts: () => 5,
    onSlot: (s) => log.slots.push(s),
    onWearAt: (i) => log.wears.push(i),
    mkPreview() {/* 桩工厂(生产=PaperDoll, mode-kit 零 THREE) */
      log.built++;
      return {el: mkEl(), paint: () => log.paints++, dispose: () => log.disposed++};
    },
  }};
}

test('craft 面板: 页签改版 — 工具/食物/方块/材料四页, 默认工具页, 材料归材料页(全部页退役)', () => {
  const doc = mkDoc();
  const inv = {slots: new Array(27).fill(null)};
  const recipes = [
    R_PLANKS, // planks(block) → 方块页
    R_PICK, // 工具
    {id: 'apple_hand', out: {item: 'apple', n: 1}, station: 'hand', shape: {rows: [['planks']]}}, // 食物
    {id: 'stick', out: {item: 'stick', n: 4}, station: 'hand', shape: {rows: [['planks'], ['planks']]}}, // 材料: 材料页
  ];
  const panel = mkCraftPanel({doc, inv, recipes, onCraft() {}});
  panel.show();
  pickL1(panel, 'craft'); // 二轮三页签: 分类页签是造物页内的第二层
  const tabs = collect(panel.root, 'mkp-tab');
  assert.strictEqual(tabs.length, 4); // pick/apple/brick/stick 图标式零文字(grid 全部页退役)
  assert.strictEqual(collect(panel.root, 'mkp-card').length, 1); // 进造物页默认工具页(首造工具是主动作)
  assert.strictEqual(collect(panel.root, 'mkp-card')[0].dataset.recipe, 'pick_wood');
  pickTab(panel, 'food');
  assert.strictEqual(collect(panel.root, 'mkp-card').length, 1);
  pickTab(panel, 'block');
  assert.strictEqual(collect(panel.root, 'mkp-card').length, 1);
  assert.strictEqual(collect(panel.root, 'mkp-card')[0].dataset.recipe, 'planks');
  pickTab(panel, 'mat');
  assert.strictEqual(collect(panel.root, 'mkp-card').length, 1); // 材料页承接原「全部」的未归类
  assert.strictEqual(collect(panel.root, 'mkp-card')[0].dataset.recipe, 'stick');
  assert.ok(collect(panel.root, 'mkp-tab').find((b) => b.dataset.tab === 'mat').classList.contains('on'),
      '当前页签高亮(重建后重取)');
  assert.deepStrictEqual(collect(panel.root, 'mkp-l1tab').map((b) => b.dataset.page),
      ['bag', 'craft'], '缺省无 equip 缝 → 背包|造物两页签(装备页签才需 equip 缝)');
  panel.remove();
});

test('craft 面板: L1 三页签 — 背包|装备|造物(equip 缝), 默认背包页, 页切翻转+惰性建预览', () => {
  const doc = mkDoc();
  const inv = {slots: new Array(27).fill(null)};
  const stub = mkEquipStub(null);
  const panel = mkCraftPanel({doc, inv, recipes: [R_PICK], onCraft() {}, equip: stub.equip});
  panel.show();
  const l1 = collect(panel.root, 'mkp-l1tab');
  assert.strictEqual(l1.length, 3);
  assert.deepStrictEqual(l1.map((b) => b.dataset.page), ['bag', 'equip', 'craft'],
      '页签序=背包|装备|造物(用户拍板 2026-11-05)');
  assert.ok(l1[0].innerHTML.includes('data-btn="bagup"'), '背包页签=大背包图标(手持栏同页)');
  assert.ok(l1[1].innerHTML.includes('data-btn="wear"'), '装备页签=胸甲 glyph(T5 已有)');
  assert.ok(l1[2].innerHTML.includes('data-btn="table"'), '造物页签=工作台图标(零新画)');
  const pageBag = collect(panel.root, 'mkp-pagebag')[0];
  const pageCraft = collect(panel.root, 'mkp-pagecraft')[0];
  const pageEquip = collect(panel.root, 'mkp-pageequip')[0];
  assert.ok(!pageBag.classList.contains('off'), '默认背包页亮(面板即背包本义)');
  assert.ok(pageCraft.classList.contains('off') && pageEquip.classList.contains('off'), '造物/装备页藏');
  assert.strictEqual(collect(panel.root, 'mkp-card').length, 0, '背包页无配方卡');
  assert.strictEqual(stub.log.built, 0, '背包页不建预览(惰性)');
  l1[1].onclick(); // 切装备页
  assert.ok(pageBag.classList.contains('off') && pageCraft.classList.contains('off') &&
      !pageEquip.classList.contains('off'), '页切翻转');
  assert.strictEqual(stub.log.built, 1, '首次进装备页惰性建预览(恰一次)');
  assert.strictEqual(stub.log.paints, 1, '进页 paint 一帧(零 rAF 按需重画)');
  l1[2].onclick(); // 切造物页
  assert.ok(!pageCraft.classList.contains('off') && pageEquip.classList.contains('off'), '造物页亮');
  assert.strictEqual(collect(panel.root, 'mkp-card').length, 1, '造物页默认工具页(首造工具是主动作)');
  l1[0].onclick(); // 切回背包页
  assert.ok(!pageBag.classList.contains('off') && pageCraft.classList.contains('off'), '切回背包页');
  assert.strictEqual(stub.log.built, 1, '非装备页不重建预览');
  panel.remove();
  assert.strictEqual(stub.log.disposed, 1, 'unmount → 预览 dispose(渲染器退役)');
});

test('craft 面板: 装备页 — 五槽 EQUIP_SLOTS 序 + 空槽虚位 + 有件图标/耐久条 + 点槽报 onSlot + 盔甲点', () => {
  const doc = mkDoc();
  const inv = {slots: new Array(27).fill(null)};
  const worn = {helmet: {id: 'helmet_iron', dur: 300}, chestplate: null,
    leggings: null, boots: null, glider: null};
  const stub = mkEquipStub(worn);
  const panel = mkCraftPanel({doc, inv, recipes: [R_PICK], onCraft() {}, equip: stub.equip});
  panel.show();
  collect(panel.root, 'mkp-l1tab')[1].onclick(); // 进装备页
  const slots = collect(panel.root, 'mkp-eslot');
  assert.strictEqual(slots.length, 5, '五槽(T-G01/ADR 0013: glider 尾部追加)');
  assert.deepStrictEqual(slots.map((s) => s.dataset.slot),
      ['helmet', 'chestplate', 'leggings', 'boots', 'glider'], '槽序=equipment-core 五槽表(展示序唯一权威)');
  assert.ok(!slots[0].classList.contains('off'), '有件槽实位');
  assert.ok(slots[0].innerHTML.includes('🥓'), '槽内图标(iconOf 桩 emoji 回落)');
  assert.ok(slots[0].innerHTML.includes('91%'), '槽内耐久条比例 300/330(四舍五入)');
  assert.ok(slots[1].classList.contains('off') && slots[1].innerHTML === '', '空槽虚位(.off 空内容)');
  slots[1].onclick();
  assert.deepStrictEqual(stub.log.slots, ['chestplate'], '点槽报 onSlot 意图(空槽也报, 政策归模式层)');
  slots[3].onclick();
  assert.deepStrictEqual(stub.log.slots, ['chestplate', 'boots']);
  assert.ok(collect(panel.root, 'mkp-pts')[0].innerHTML.includes('5'), '盔甲点经 pts() 注入');
  panel.remove();
});

test('craft 面板: 背包页一键穿上 — 点背包盔甲件报 onWearAt(槽号); 非盔甲照旧点选搬运', () => {
  const doc = mkDoc();
  const inv = {slots: [{id: 'boots_leather', n: 1, dur: 10}, ...Array(8).fill(null),
    {id: 'helmet_iron', n: 1, dur: 300}, {id: 'planks', n: 5}, ...Array(16).fill(null)]};
  const stub = mkEquipStub(null);
  const panel = mkCraftPanel({doc, inv, recipes: [R_PICK], onCraft() {}, equip: stub.equip});
  panel.show(); // 默认背包页(二轮三页签: 穿上入口随背包格搬家, 不再限装备页)
  let cells = collect(panel.root, 'mkp-cell');
  cells[0].onclick(); // 主格首格(槽 9)盔甲件
  assert.deepStrictEqual(stub.log.wears, [9], '一键穿上: 报 onWearAt(槽号)');
  assert.ok(!collect(panel.root, 'mkp-cell')[0].classList.contains('pick'), '不进搬运状态机(上身即清手)');
  cells = collect(panel.root, 'mkp-cell');
  cells[1].onclick(); // 非盔甲件(木板)
  assert.deepStrictEqual(stub.log.wears, [9], '非盔甲不报穿上');
  assert.ok(collect(panel.root, 'mkp-cell')[1].classList.contains('pick'), '非盔甲照旧起手搬运');
  cells = collect(panel.root, 'mkp-cell');
  cells[18].onclick(); // 快捷镜像首格(槽 0 皮靴)
  assert.deepStrictEqual(stub.log.wears, [9, 0], '快捷镜像格同缝一键穿上');
  panel.remove();
});

test('craft 面板: 装备页预览 — worn 变化 refresh 重画一帧, hide 重开复用不重建', () => {
  const doc = mkDoc();
  const inv = {slots: new Array(27).fill(null)};
  const worn = {helmet: null, chestplate: null, leggings: null, boots: null};
  const stub = mkEquipStub(worn);
  const panel = mkCraftPanel({doc, inv, recipes: [R_PICK], onCraft() {}, equip: stub.equip});
  panel.show();
  collect(panel.root, 'mkp-l1tab')[1].onclick(); // 进装备页
  assert.strictEqual(stub.log.paints, 1);
  worn.helmet = {id: 'helmet_iron', dur: 330}; // 模拟穿戴变化(模式层已动账)
  panel.refresh();
  assert.strictEqual(stub.log.paints, 2, 'worn 变化 → refresh 重画一帧(零 rAF 按需)');
  panel.hide();
  panel.show();
  assert.strictEqual(stub.log.built, 1, 'hide 重开复用预览(不重建 renderer)');
  panel.remove();
});

/* ============ T10 熔炉面板: 三槽 + 进度条 + 自动放料意图 ============ */

test('furnace 面板: 三槽渲染 + setProgress 进度条 + 挂载/卸载幂等', () => {
  const doc = mkDoc();
  const inv = {slots: new Array(27).fill(null)};
  const panel = mkFurnacePanel({doc, inv, onAutoFill() {}});
  panel.show();
  panel.show(); // 幂等
  assert.strictEqual(doc.body.children.length, 1);
  panel.setSlots({input: {id: 'iron_ore', n: 3}, fuel: {id: 'coal', n: 2},
    output: {id: 'iron_ingot', n: 1}});
  const slots = collect(panel.root, 'mkp-fslot');
  assert.strictEqual(slots.length, 3); // 料 / 燃料 / 产物
  const cells = collect(panel.root, 'mkp-cell'); // 三槽的格子(DOM 序: 料/燃料/产物)
  assert.ok(cells[0].innerHTML.includes('3'));
  assert.ok(cells[0].innerHTML.includes('🥓')); // iron_ore 图标(emoji 桩)
  assert.ok(cells[1].innerHTML.includes('2')); // 燃料 2 件
  assert.ok(!cells[2].innerHTML.includes('cnt')); // 产物 1 件: 不显数量
  panel.setProgress(0.5);
  assert.strictEqual(collect(panel.root, 'mkp-pfill')[0].style.width, '50%');
  panel.setProgress(2); // 越界钳制
  assert.strictEqual(collect(panel.root, 'mkp-pfill')[0].style.width, '100%');
  panel.remove();
  panel.remove(); // 幂等
  assert.strictEqual(doc.body.children.length, 0);
});

test('furnace 面板: 自动放料 plan — 矿石全放 + FUEL 序最省凑料, 只报意图不动包', () => {
  const doc = mkDoc();
  globalThis.smeltOf = (id) => ({iron_ore: 'iron_ingot', clay_ball: 'brick'}[id] || null);
  globalThis.FUEL = ['coal', 'log', 'planks', 'stick']; // 热值降序桩
  globalThis.fuelUnits = (id) => ({coal: 8, log: 1.5, planks: 1.5, stick: 0.5}[id] || 0);
  let plan = null;
  const inv = {slots: [
    ...Array(9).fill(null),
    {id: 'iron_ore', n: 3}, {id: 'clay_ball', n: 2}, // 可烧物 5 件
    {id: 'coal', n: 2}, {id: 'log', n: 5},
    ...Array(13).fill(null),
  ]};
  const panel = mkFurnacePanel({doc, inv, onAutoFill(p) {
    plan = p;
  }});
  panel.show();
  collect(panel.root, 'mkp-autofill')[0].onclick();
  assert.deepStrictEqual(plan.load, [ // 首现序, 烧炼产物随附
    {id: 'iron_ore', n: 3, out: 'iron_ingot'},
    {id: 'clay_ball', n: 2, out: 'brick'},
  ]);
  assert.deepStrictEqual(plan.fuel, [{id: 'coal', n: 1}]); // 煤 1 个(烧 8 件)已覆盖 5 件
  assert.strictEqual(plan.units, 8);
  assert.deepStrictEqual(inv.slots[9], {id: 'iron_ore', n: 3}); // 背包未动(意图口径)
  panel.remove();

  /* 无煤场景: 沿 FUEL 序用原木凑 — 5 件 ÷ 1.5/根 → 4 根 */
  const inv2 = {slots: [
    ...Array(9).fill(null), {id: 'iron_ore', n: 3}, {id: 'clay_ball', n: 2},
    {id: 'log', n: 5}, ...Array(14).fill(null),
  ]};
  let plan2 = null;
  const p2 = mkFurnacePanel({doc, inv: inv2, onAutoFill(p) {
    plan2 = p;
  }});
  p2.show();
  collect(p2.root, 'mkp-autofill')[0].onclick();
  assert.deepStrictEqual(plan2.fuel, [{id: 'log', n: 4}]);
  assert.strictEqual(plan2.units, 6); // 4×1.5
  p2.remove();
});

/* ============ F2 熔炉面板: 燃料余量条(设计稿 §2.2) ============ */

test('furnace 面板: setFuel 燃料余量条 — 宽度百分比 + 越界钳制 + 熄灭灰显切换', () => {
  const doc = mkDoc();
  const inv = {slots: new Array(27).fill(null)};
  const panel = mkFurnacePanel({doc, inv, onAutoFill() {}});
  panel.show();
  const fire = collect(panel.root, 'mkp-fire')[0];
  const ffill = collect(panel.root, 'mkp-ffill')[0];
  assert.ok(fire && ffill, '火焰复合件在位(火焰图 + 余量条)');
  panel.setFuel(0.5);
  assert.strictEqual(ffill.style.width, '50%');
  assert.strictEqual(fire.classList.contains('mkp-fire-out'), false, '燃烧中不灰显');
  panel.setFuel(2); // 越界钳制(热值可超单件: 换料残留)
  assert.strictEqual(ffill.style.width, '100%');
  panel.setFuel(0);
  assert.strictEqual(ffill.style.width, '0%');
  assert.strictEqual(fire.classList.contains('mkp-fire-out'), true, 'r≤0 熄灭灰显(无热且无燃料)');
  panel.setFuel(-1);
  assert.strictEqual(ffill.style.width, '0%'); // 负值同熄灭(钳制)
  assert.strictEqual(fire.classList.contains('mkp-fire-out'), true, '负值维持灰显');
  panel.setFuel(0.03); // 复燃
  assert.strictEqual(fire.classList.contains('mkp-fire-out'), false, '复燃去灰显');
  panel.remove();
});

/* ============ 熔炉面板: 背包区手动放入(2026-10-25 交互优化) ============ */

test('furnace 面板: 背包区常驻 — 27 格(18 主格+9 快捷镜像), 点击格报 onPut 意图不动包', () => {
  const doc = mkDoc();
  globalThis.smeltOf = (id) => (id === 'iron_ore' ? 'iron_ingot' : null);
  globalThis.fuelUnits = (id) => (id === 'coal' ? 8 : 0);
  const inv = {slots: [...Array(9).fill(null), {id: 'iron_ore', n: 3},
    ...Array(17).fill(null)]};
  const puts = [];
  const panel = mkFurnacePanel({doc, inv, onAutoFill() {}, onPut: (i) => puts.push(i)});
  panel.show();
  const cells = collect(panel.root, 'mkp-cell');
  assert.strictEqual(cells.length, 3 + 27, '炉三槽(DOM 序前 3) + 背包 27 格');
  cells[3].onclick(); /* 主格首格 = 背包槽 9 */
  cells[21].onclick(); /* 快捷镜像首格 = 背包槽 0(空格点击也报意图, 路由归模式层) */
  assert.deepStrictEqual(puts, [9, 0], '点击格报 onPut(槽号) 意图');
  assert.deepStrictEqual(inv.slots[9], {id: 'iron_ore', n: 3}, '面板不动包(意图口径)');
  panel.remove();
});

test('furnace 面板: 不可入炉物 dim 灰显 — 可烧/燃料亮显, 其余灰显(路由前视觉预告)', () => {
  const doc = mkDoc();
  globalThis.smeltOf = (id) => (id === 'iron_ore' ? 'iron_ingot' : null);
  globalThis.fuelUnits = (id) => (id === 'coal' ? 8 : 0);
  const inv = {slots: [...Array(9).fill(null), {id: 'iron_ore', n: 3},
    {id: 'coal', n: 2}, {id: 'apple', n: 1}, ...Array(14).fill(null)]};
  const panel = mkFurnacePanel({doc, inv, onAutoFill() {}, onPut() {}});
  panel.show();
  const cells = collect(panel.root, 'mkp-cell');
  assert.ok(!cells[3].classList.contains('dim'), '可烧物亮显');
  assert.ok(!cells[4].classList.contains('dim'), '燃料亮显');
  assert.ok(cells[5].classList.contains('dim'), '不可烧也非燃料 → dim 灰显');
  panel.remove();
});

test('furnace 面板: 点击炉三槽报 onSlot 意图 — 料/燃料取回·产物收取的政策归模式层', () => {
  const doc = mkDoc();
  const slots = [];
  const panel = mkFurnacePanel({doc, inv: {slots: new Array(27).fill(null)},
    onAutoFill() {}, onSlot: (n) => slots.push(n)});
  panel.show();
  const cells = collect(panel.root, 'mkp-cell');
  cells[0].onclick(); cells[1].onclick(); cells[2].onclick();
  assert.deepStrictEqual(slots, ['input', 'fuel', 'out'], 'DOM 序三槽各报自己的意图键');
  panel.remove();
});

test('furnace 面板: 放料后背包格跟随重画 — onPut/onAutoFill 动包, 面板重读当前包', () => {
  const doc = mkDoc();
  globalThis.smeltOf = (id) => (id === 'iron_ore' ? 'iron_ingot' : null);
  globalThis.FUEL = ['coal'];
  globalThis.fuelUnits = (id) => (id === 'coal' ? 8 : 0);
  const inv = {slots: [...Array(9).fill(null), {id: 'iron_ore', n: 5},
    {id: 'coal', n: 1}, ...Array(16).fill(null)]};
  const panel = mkFurnacePanel({doc, inv,
    /* 模式层桩: onAutoFill 扣包(furnace-kit autoFill) / onPut 整摞入炉(manualPut) */
    onAutoFill() {
      inv.slots[9] = null;
    },
    onPut(i) {
      inv.slots[i] = null;
    }});
  panel.show();
  let cells = collect(panel.root, 'mkp-cell');
  cells[4].onclick(); /* 背包槽 10(煤): 意图后模式层清格 */
  cells = collect(panel.root, 'mkp-cell'); /* 格子已重画: 重取 */
  assert.ok(!String(cells[4].innerHTML).includes('cnt'), '手动放料后背包格重画(煤格已空)');
  collect(panel.root, 'mkp-autofill')[0].onclick(); /* 自动放入: 模式层扣包 */
  cells = collect(panel.root, 'mkp-cell');
  assert.ok(!String(cells[3].innerHTML).includes('cnt'), '自动放料后背包格重画(铁矿格随扣包清空)');
  panel.remove();
});

/* ============ 面板族底座(mkPanelShell, 评审候选 2): 公共骨架契约 ============ */

/* 带事件记录的 doc: 捕获底座挂的 keydown 监听(fakeDoc 无 addEventListener,
   Esc 用例在此手动派发) */
function mkDocEv() {
  const downs = [];
  const doc = {createElement: () => mkEl(), body: mkEl(),
    addEventListener(type, fn) {
      /* 同真 DOM 口径: 同回调重复注册去重(面板幂等 show 依赖此语义) */
      if (type === 'keydown' && !downs.includes(fn)) downs.push(fn);
    },
    removeEventListener(type, fn) {
      const i = downs.indexOf(fn);
      if (i >= 0) downs.splice(i, 1);
    }};
  doc.esc = ()=>downs.forEach((fn)=>fn({code: 'Escape', preventDefault() {}}));
  doc.keydownCount = ()=>downs.length;
  return doc;
}

/* 三面板同形的生命周期契约(收编前各面板誊写一遍, 收敛为一组断言跑三家):
   挂卸幂等 · Esc 监听随开合挂摘 · 重开复明 · refresh 不碰开合态 */
function panelLifecycle(name, make) {
  test(`面板生命周期契约(${name}): 挂卸幂等 · Esc=close · 重开复明 · refresh 不碰开合态`, () => {
    const doc = mkDocEv();
    let closed = 0;
    const p = make(doc, ()=>closed++);
    p.show();
    p.show(); // 再挂 → 不重复
    assert.strictEqual(doc.body.children.length, 1, '挂载幂等');
    assert.strictEqual(p.root.style.display, 'flex', 'show 复明');
    assert.strictEqual(doc.keydownCount(), 1, 'Esc 监听恰一条');
    p.hide();
    assert.strictEqual(p.root.style.display, 'none', 'hide 收起');
    assert.strictEqual(doc.keydownCount(), 0, 'hide 摘 Esc 监听');
    p.refresh(); /* refresh 语义统一: 重画内容, 不改变开合状态 */
    assert.strictEqual(p.root.style.display, 'none', '关着时 refresh 不弹面板');
    p.show(); /* hide 后重开复明 */
    assert.strictEqual(p.root.style.display, 'flex', '重开复明');
    doc.esc(); /* Esc → close: 隐藏 + onClose 恰一次 */
    assert.strictEqual(p.root.style.display, 'none', 'Esc 关面板');
    assert.strictEqual(closed, 1, 'onClose 恰一次');
    p.remove();
    p.remove(); // 再卸 → 幂等
    assert.strictEqual(doc.body.children.length, 0, '卸载幂等');
    assert.strictEqual(doc.keydownCount(), 0, '卸载摘 Esc 监听');
  });
}
panelLifecycle('craft', (doc, onClose)=> mkCraftPanel({doc,
  inv: {slots: new Array(27).fill(null)}, recipes: [R_PLANKS], onCraft() {}, onClose}));
panelLifecycle('furnace', (doc, onClose)=> mkFurnacePanel({doc,
  inv: {slots: new Array(27).fill(null)}, onAutoFill() {}, onClose}));
panelLifecycle('chest', (doc, onClose)=> mkChestPanel({doc,
  inv: {slots: new Array(27).fill(null)},
  chest: () => ({size: 9, slots: new Array(9).fill(null)}),
  next: () => null, have: () => 0, onPut() {}, onTake() {}, onExpand() {}, onClose}));

/* ============ mkChestPanel 契约(引导链 v2, 收编前零测试) ============ */

test('chest 面板: 箱格点击报 onTake(箱槽号)/背包格点击报 onPut(背包槽号)意图, 面板不动数据', () => {
  const doc = mkDoc();
  const inv = {slots: [...Array(9).fill(null), {id: 'planks', n: 12}, ...Array(17).fill(null)]};
  const chest = {size: 9, slots: [{id: 'log', n: 3}, ...Array(8).fill(null)]};
  const puts = []; const takes = [];
  const p = mkChestPanel({doc, inv, chest: ()=>chest, next: ()=>null, have: ()=>0,
    onPut: (i)=>puts.push(i), onTake: (i)=>takes.push(i), onExpand() {}, onClose() {}});
  p.show();
  p.refresh(); /* 消费方口径: adventure.js 开面板后自调 refresh(show 不重画内容) */
  const cells = collect(p.root, 'mkp-cell');
  assert.strictEqual(cells.length, 9 + 27, '箱格 9 + 背包 27(18 主格+9 快捷镜像)');
  cells[0].onclick(); /* 箱格 0(log) */
  cells[9].onclick(); /* 背包主格首格 = 槽 9 */
  cells[27].onclick(); /* 快捷镜像首格 = 槽 0(空格点击也报意图, 路由归模式层) */
  assert.deepStrictEqual(takes, [0], '箱格点击报 onTake(箱槽号)意图');
  assert.deepStrictEqual(puts, [9, 0], '背包格点击报 onPut(背包槽号)意图');
  assert.deepStrictEqual(chest.slots[0], {id: 'log', n: 3}, '面板不动箱(政策归模式层)');
  assert.deepStrictEqual(p.cellAt(9), {id: 'planks', n: 12}, '查询面 cellAt: 槽 9 内容');
  assert.strictEqual(p.cellAt(0), null, '查询面 cellAt: 空槽 null');
  p.remove();
});

test('chest 面板: 扩容行 — 材料账单 chip have/need + 缺料 lack + 扩容钮报 onExpand; 顶格档隐藏', () => {
  const doc = mkDoc();
  const inv = {slots: new Array(27).fill(null)};
  let nx = {size: 18, cost: {cobble: 8}};
  let expanded = 0;
  const p = mkChestPanel({doc, inv,
    chest: ()=>({size: 9, slots: new Array(9).fill(null)}),
    next: ()=>nx, have: (id)=> (id === 'cobble' ? 3 : 0),
    onPut() {}, onTake() {}, onExpand: ()=>expanded++, onClose() {}});
  p.show(); p.refresh();
  /* chip 的 mkp-chip 类名在 innerHTML 字符串里(fakeEl 不解析), 经扩容行
     子元素断言: children[0]=账单 chip, [1]=扩容钮 */
  const row = collect(p.root, 'mkp-chestrow')[0];
  assert.strictEqual(row.children.length, 2, '一档: 账单 chip + 扩容钮');
  const chipHtml = String(row.children[0].innerHTML);
  assert.ok(chipHtml.includes('3/8'), '账单恒显 have/need');
  assert.ok(chipHtml.includes('mkp-chip lack'), '缺料 lack 灰显');
  row.children[1].onclick();
  assert.strictEqual(expanded, 1, '扩容钮报 onExpand 意图(扣料归模式层)');
  nx = null; /* 顶格档: next()=null */
  p.refresh();
  assert.strictEqual(collect(p.root, 'mkp-chestrow')[0].children.length, 0, '顶格后扩容行清空');
  p.remove();
});

test('chest 面板: 容量提示行(ADR 0007) — 一句话报现存箱子数与总容量(两轨口径)', () => {
  const doc = mkDoc();
  const inv = {slots: new Array(27).fill(null)};
  const chest = {size: 27, chests: 2, slots: new Array(27).fill(null)};
  const p = mkChestPanel({doc, inv, chest: ()=>chest, next: ()=>null, have: ()=>0,
    onPut() {}, onTake() {}, onExpand() {}, onClose() {}});
  p.show(); p.refresh();
  const lbl = collect(p.root, 'mkp-chestlbl')
      .map((e) => String(e.textContent)).join('|');
  assert.ok(lbl.includes('2 个'), '提示行报现存箱子数(chests)');
  assert.ok(lbl.includes('27 格'), '提示行报总容量(size)');
  chest.chests = 3; chest.size = 36; /* 模式层重算后面板重画跟随 */
  p.refresh();
  const lbl2 = collect(p.root, 'mkp-chestlbl')
      .map((e) => String(e.textContent)).join('|');
  assert.ok(lbl2.includes('3 个') && lbl2.includes('36 格'), '重画跟随账户现状');
  p.remove();
});

test('chest 面板: 存取意图后面板重读现状 — onPut 动包后背包格跟随重画', () => {
  const doc = mkDoc();
  const inv = {slots: [...Array(9).fill(null), {id: 'log', n: 3}, ...Array(17).fill(null)]};
  const p = mkChestPanel({doc, inv,
    chest: ()=>({size: 9, slots: new Array(9).fill(null)}), next: ()=>null, have: ()=>0,
    onPut: (i)=> {
      inv.slots[i] = null; /* 模式层桩: 存入即扣槽 */
    }, onTake() {}, onExpand() {}, onClose() {}});
  p.show(); p.refresh();
  let cells = collect(p.root, 'mkp-cell');
  assert.ok(String(cells[9].innerHTML).includes('🥓'), '槽 9 原木(emoji 图标桩)');
  cells[9].onclick(); /* 存入 → 模式层清槽 → 面板重画 */
  cells = collect(p.root, 'mkp-cell');
  assert.strictEqual(String(cells[9].innerHTML), '', '背包格跟随重画(格已空)');
  p.remove();
});

/* ============ mkMode 默认行为 ============ */

test('KeyB 默认暂停(不转发), 其余键转发给模式', () => {
  const got = [];
  const mode = mkMode({id: 'x', onKey(code) {
    got.push(code);
  }});
  mode.onKey('KeyB');
  assert.strictEqual(pausedN, 1);
  assert.strictEqual(got.length, 0);
  mode.onKey('KeyR');
  assert.deepStrictEqual(got, ['KeyR']);
});

test('init: chrome 施加 + hotbar 现身 + touch 声明', () => {
  const mount = mkEl();
  const hb = mkHotbar({doc: fakeDoc, mount, items: [{icon: 'a'}]});
  const mode = mkMode({id: 'x', hotbar: hb, chrome: {hotbar: 'flex'}, touch: [{label: '⬆️'}], init() {}});
  mode.init();
  assert.strictEqual(mount.style.display, 'flex');
  assert.deepStrictEqual(touchList, [{label: '⬆️'}]);
});

test('init: 无声明的模式安全通过(Node 无 DOM, MK.* 为 null)', () => {
  const mode = mkMode({id: 'x', init() {}});
  mode.init();
  assert.strictEqual(touchList, null); // touch 缺省 → null 隐藏
});

/* ============ mkMainAct 智能主动作分派(手持感知, 2026-10-24) ============ */

test('mkMainAct: 手持可放置物 → aimClick(2) 且返 false(一次性放置, 不进连发)', () => {
  const clicks = [];
  globalThis.aimClick = (b) => clicks.push(b);
  const act = ModeKit.mkMainAct(() => true);
  assert.strictEqual(act(), false); // input.js 据此跳过 onHold 连发(一按一放)
  assert.deepStrictEqual(clicks, [2]);
  delete globalThis.aimClick;
});

test('mkMainAct: 空手/工具/食物 → aimClick(0) 挖打起步, 返回值非 false 进连发', () => {
  const clicks = [];
  globalThis.aimClick = (b) => clicks.push(b);
  const act = ModeKit.mkMainAct(() => false);
  assert.notStrictEqual(act(), false);
  assert.deepStrictEqual(clicks, [0]);
  delete globalThis.aimClick;
});

/* ============ mkHeldSync: 手持感知同步件(评审候选 6, 五件套收编) ============ */

test('mkHeldSync: 哨兵槽/数字方块判定 — isBlock() 与 itemId()(铁锹映射不外泄)', () => {
  const mount = mkEl();
  const hb = mkHotbar({doc: fakeDoc, mount, items: [{icon: 'a'}, {icon: 'b'}, {icon: 'c'}]});
  const held = ModeKit.mkHeldSync(['shovel', 6, 5], hb);
  hb.select(0); // 'shovel' 哨兵槽
  assert.strictEqual(held.isBlock(), false, '哨兵槽不是方块');
  assert.strictEqual(held.itemId(), null, '非方块槽 itemId=null(铁锹物品映射藏在实现)');
  hb.select(1); // 数字方块槽
  assert.strictEqual(held.isBlock(), true, '数字槽是方块');
  assert.strictEqual(held.itemId(), 6, '方块槽数字 id 直读');
  hb.select(2);
  assert.strictEqual(held.itemId(), 5);
});

test('mkHeldSync: sync 调 Avatar.setItem 与主动作键图标切换(铲↔砖块)', () => {
  const mount = mkEl();
  const hb = mkHotbar({doc: fakeDoc, mount, items: [{icon: 'a'}, {icon: 'b'}]});
  const held = ModeKit.mkHeldSync(['shovel', 6], hb);
  const setItems = [];
  globalThis.Avatar = {setItem(id) {
    setItems.push(id);
  }}; /* Avatar 桩: mode-kit 经 typeof 守卫, 缺装静默(下一用例断言) */
  mainIconLog.length = 0;
  try {
    hb.select(0);
    held.sync(); // 铁锹槽
    hb.select(1);
    held.sync(); // 方块槽
    assert.deepStrictEqual(setItems, ['shovel_iron', 6],
        'Avatar.setItem: 哨兵槽→铁锹物品, 方块槽→方块数字 id');
    assert.deepStrictEqual(mainIconLog, [['shovel', '挖掘'], ['brick', '放置']],
        '主动作键图标随手持切换(铲=连挖 / 砖=放置, 经 Input.refreshMain)');
  } finally {
    delete globalThis.Avatar; /* 还原缺装态, 不外溢 */
  }
});

test('mkHeldSync: Avatar/Input 缺装时 sync 静默不炸(精简装载守卫)', () => {
  const mount = mkEl();
  const hb = mkHotbar({doc: fakeDoc, mount, items: [{icon: 'a'}, {icon: 'b'}]});
  const savedInput = globalThis.Input;
  delete globalThis.Input;
  try {
    const held = ModeKit.mkHeldSync(['shovel', 3], hb);
    hb.select(1);
    held.sync(); /* Avatar 与 Input 都不在 → 静默跳过 */
    assert.strictEqual(held.isBlock(), true, '判定面不依赖外部件');
    assert.strictEqual(held.itemId(), 3);
  } finally {
    globalThis.Input = savedInput;
  }
});

/* ============ 出生点与 onVoidFall ============ */

test('spawn 记住出生点, 默认 onVoidFall 回到出生点', () => {
  spawn(11, 22, 33, {pitch: -0.22});
  assert.deepStrictEqual(pos.v, [11, 22, 33]);
  assert.deepStrictEqual(vel.v, [0, 0, 0]);
  assert.strictEqual(yaw, 0);
  assert.strictEqual(pitch, -0.22);
  assert.strictEqual(onGround, false);
  pos.v = [0, -99, 0]; // 模拟坠出世界
  mkMode({id: 'x'}).onVoidFall();
  assert.deepStrictEqual(pos.v, [11, 22, 33]);
});

test('自定义 onVoidFall 优先 (模式自定义坠落语义)', () => {
  let fell = false;
  mkMode({id: 'x', onVoidFall() {
    fell = true;
  }}).onVoidFall();
  assert.ok(fell);
});

/* T-W13 接线: 出生/传送是 pos 的唯一写面(I12), 队列量距中心随 pos 走 —
   kitSpawn 末尾须触发铺满队列重排恰一次(world.js 的 reorderFillQueue,
   经 typeof 守卫: 精简装载可缺 world.js, 静默跳过 — hintForSlot 同款先例) */
test('spawn 接线 T-W13: 出生收尾触发铺满队列重排恰一次; 重排缺席不抛(精简装载守卫)', () => {
  let calls = 0;
  globalThis.reorderFillQueue = () => {
    calls++;
  };
  try {
    spawn(11, 22, 33, {pitch: -0.22});
    assert.strictEqual(calls, 1, 'kitSpawn 末尾恰调一次重排(出生即传送, 调用方不可能忘)');
  } finally {
    delete globalThis.reorderFillQueue;
  }
  spawn(1, 2, 3); // 重排缺席(装具无 world.js): typeof 守卫静默不抛
  assert.deepStrictEqual(pos.v, [1, 2, 3], '守卫不碍出生本务');
});

/* ============ 二次确认按钮 ============ */

test('confirmBtn: 首点武装, 再点执行, 超时还原', (t) => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const btn = mkEl();
  let done = 0;
  confirmBtn(btn, {label: '重置 ↺', confirm: '⚠ 确认', onConfirm() {
    done++;
  }});
  btn.onclick(); // 武装
  assert.strictEqual(btn.textContent, '⚠ 确认');
  assert.strictEqual(done, 0);
  btn.onclick(); // 执行
  assert.strictEqual(done, 1);
  assert.strictEqual(btn.textContent, '重置 ↺');
  btn.onclick(); // 再武装…
  t.mock.timers.tick(3000); // …超时还原
  assert.strictEqual(btn.textContent, '重置 ↺');
  btn.onclick(); btn.onclick(); // 超时后需重新武装两步
  assert.strictEqual(done, 2);
});

/* ============ 物品提示(ItemHint): 点到什么读什么(docs/item-hint-design.md) ============ */

test('物品提示: hotbar 点选 → 气泡显名字+说明; 空槽静默不改写气泡', (t) => {
  t.mock.timers.enable({apis: ['setTimeout']}); /* 气泡 3.2s 淡出走 mock */
  const doc = mkDoc();
  const mount = mkEl();
  globalThis.hintForSlot = (it) => (!it || it.item !== 'planks' ? null :
      {name: '木板', desc: '原木锯成的板子', tts: '木板，原木锯成的板子'});
  try {
    const hb = mkHotbar({doc, mount,
      items: [{item: 'planks', cnt: () => 3}, {item: 'planks', cnt: () => 0}]});
    hb.show();
    hb.select(0); /* 有货槽: 读提示 */
    const bubble = collect(doc.body, 'hint-bubble')[0];
    assert.ok(bubble, '气泡已建(挂 body)');
    assert.ok(String(bubble.innerHTML).includes('木板'), '名字');
    assert.ok(String(bubble.innerHTML).includes('原木锯成的板子'), '说明');
    assert.strictEqual(bubble.style.opacity, 1);
    hb.select(1); /* 空槽(cnt≤0): kitHint(null) 早退, 气泡内容不动 */
    assert.strictEqual(collect(doc.body, 'hint-bubble')[0], bubble, '气泡单例不重建');
    assert.ok(String(bubble.innerHTML).includes('原木锯成的板子'), '空槽不改写气泡');
  } finally {
    globalThis.hintForSlot = () => null;
  }
});

test('物品提示: 背包格点击读被点物品; 点灰卡=一键摆入+读产物提示(缺料尾句)', (t) => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const doc = mkDoc();
  const inv = {slots: [...Array(9).fill(null), {id: 'planks', n: 12}, ...Array(17).fill(null)]};
  globalThis.hintForItem = (id) => (id === 'planks' ?
      {name: '木板', desc: '原木锯成的板子', tts: '木板，原木锯成的板子'} :
      (id === 'pick_wood' ? {name: '木镐', desc: '能挖石头的木头镐', tts: '木镐，能挖石头的木头镐'} : null));
  try {
    const panel = mkCraftPanel({doc, inv, recipes: [
      R_PLANKS,
      {id: 'pick_wood', out: {item: 'pick_wood', n: 1}, station: 'hand',
        shape: {rows: [['planks', 'planks', 'planks'], [null, 'stick', null], [null, 'stick', null]]}},
    ], onCraft() {}});
    panel.show();
    collect(panel.root, 'mkp-cell')[0].onclick(); /* 背包页主格首格=槽 9 起手: 读木板 */
    let bubble = collect(doc.body, 'hint-bubble')[0];
    assert.ok(String(bubble.innerHTML).includes('原木锯成的板子'), '背包格点击出提示');
    pickL1(panel, 'craft'); /* 二轮: 配方卡/摆放台在造物页 */
    const card = collect(panel.root, 'mkp-card')[0]; /* 木镐卡(tool 页, 缺棍 → 灰) */
    card.onclick(); /* 点灰卡 = 一键摆入(缺料格留空) + 读产物提示 */
    const bench = collect(panel.root, 'mkp-cell').slice(27, 36); /* 摆放台 9 格(台格 DOM 序 27~35) */
    assert.ok(bench[0].innerHTML.includes('data:image/png;base64,AA'), '三块板已部分摆入(拍板③)');
    assert.strictEqual(collect(panel.root, 'mkp-oslot')[0].classList.contains('on'), false, '棍缺摆不中 → 产出槽不亮');
    bubble = collect(doc.body, 'hint-bubble')[0];
    assert.ok(String(bubble.innerHTML).includes('木镐'), '点灰卡读产物提示(名字)');
    assert.ok(String(bubble.innerHTML).includes('能挖石头的木头镐'), '读产物提示(说明)');
    /* 摆空点产出槽: 读指路提示, 不合成 */
    const out = collect(panel.root, 'mkp-oslot')[0];
    out._ev.pointerdown({preventDefault() {}});
    out._ev.pointerup();
    bubble = collect(doc.body, 'hint-bubble')[0];
    assert.ok(String(bubble.innerHTML).includes('摆'), '未命中点击读指路提示(不静默)');
    panel.remove();
  } finally {
    globalThis.hintForItem = () => null;
  }
});

/* mkHpBar 断言已随件迁 test/combat-kit.test.js(C6-T3) */

/* ============ mkMobPicker: 选怪按钮组(评审候选 6, 三处誊写收编) ============ */

test('mkMobPicker: 谱系分组渲染 — 组头+组员簇, 头像与名字, data-type', () => {
  const doc = mkDoc();
  const mount = mkEl();
  ModeKit.mkMobPicker({doc, mount, onPick() {}}).render();
  const grps = mount.children.filter((c) => c.classList.contains('fam-group'));
  assert.strictEqual(grps.length, 3, '三族簇: zombie_line / skeleton_line / lone');
  assert.deepStrictEqual(collect(mount, 'fam-head').map((h) => h.textContent),
      ['zombie_line', 'skeleton_line', 'lone'], '组头文本=族名');
  const btns = [];
  (function walk(el) {
    (el.children || []).forEach((c) => {
      if (c.dataset && c.dataset.type) btns.push(c);
      walk(c);
    });
  })(mount);
  assert.deepStrictEqual(btns.map((b) => b.dataset.type),
      ['zombie', 'husk', 'skeleton', 'creeper'], '组员按钮按族序展开');
  assert.ok(String(btns[0].innerHTML).includes('src="data:face:zombie"'), 'Mobs.face 头像');
  assert.ok(String(btns[0].innerHTML).includes('僵尸'), '名字取 Mobs.types');
});

test('mkMobPicker: headKeys 前置功能位(不归族) + 点击 onPick + 选中态自动重读', () => {
  const doc = mkDoc();
  const mount = mkEl();
  let cur = 'zombie'; const picks = [];
  ModeKit.mkMobPicker({
    doc, mount, headKeys: ['mix'], activeOf: () => cur,
    onPick(k) {
      picks.push(k);
    },
  }).render();
  assert.strictEqual(mount.children[0].dataset.type, 'mix', 'mix 按钮平铺在最前(不进族簇)');
  assert.ok(String(mount.children[0].innerHTML).includes('data:face:mix'), '功能位同款头像渲染');
  assert.ok(!mount.children[0].classList.contains('active'), '初始选中僵尸, mix 未高亮');
  cur = 'mix'; // 消费方口径: onPick 里写配置, 此处以同效直改模拟
  mount.children[0].onclick();
  assert.deepStrictEqual(picks, ['mix'], '点击报 onPick(键)');
  assert.ok(mount.children[0].classList.contains('active'), '点击后经 activeOf 重读 → mix 高亮');
});

test('mkMobPicker: 未注册键兜底显键名(不静默丢, 面板分组「不丢桶」同款口径)', () => {
  const doc = mkDoc();
  const mount = mkEl();
  ModeKit.mkMobPicker({doc, mount, headKeys: ['ghost'], onPick() {}}).render();
  const b = mount.children[0];
  assert.strictEqual(b.dataset.type, 'ghost');
  assert.ok(String(b.innerHTML).includes('ghost'), 'types 无此键 → 名字回落键名');
  b.onclick(); // 未注册键点击也不炸
});

test('mkMobPicker: groupOf 恒 null 平铺(出发配置页卡片流) + itemTag/itemCls/itemHtml 观感差异', () => {
  const doc = mkDoc();
  const mount = mkEl();
  ModeKit.mkMobPicker({
    doc, mount,
    groupOf: () => null,
    itemTag: 'div',
    itemCls: 'scene-card',
    itemHtml: (k) => '<div class="big"><img alt="" src="' + Mobs.face(k) + '"></div>' +
      '<h2>' + Mobs.types[k].name + '</h2>',
    activeOf: () => 'skeleton',
    onPick() {},
  }).render();
  assert.strictEqual(collect(mount, 'fam-group').length, 0, '平铺口径: 不建谱系组头');
  assert.strictEqual(mount.children.length, 4, '四怪四卡直接挂容器');
  assert.ok(mount.children.every((c) => c.classList.contains('scene-card')), 'itemCls 附加类');
  assert.ok(String(mount.children[0].innerHTML).includes('<h2>僵尸</h2>'), 'itemHtml 卡片结构(.big + h2)');
  const sk = mount.children.find((c) => c.dataset.type === 'skeleton');
  assert.ok(sk.classList.contains('active'), 'activeOf 供给的键高亮');
});

/* ============ editHit 覆盖放置(2026-10-28 花草火把票, 建造/竞技场路径) ============ */

test('editHit 放置覆盖薄块: 命中 replaceable → 落点=被点格本身盖掉; 实心命中走法线侧旧口径', () => {
  /* 引擎全局以属性占位注入(Node 无 world.js), 用完逐键还原防泄漏到同文件其他测试 */
  const saved = {
    BLOCKS: globalThis.BLOCKS, getBlock: globalThis.getBlock,
    editBlock: globalThis.editBlock, collidesAtPlayer: globalThis.collidesAtPlayer,
  };
  globalThis.BLOCKS = [null,
    {name: '泥土', solid: true}, /* 1 实心参照 */
    {name: '草丛', thin: 0.35, solid: false, replaceable: true}, /* 2 覆盖族 */
    {name: '床', thin: 0.55, solid: false}, /* 3 thin 无旗标(家具) */
  ];
  globalThis.getBlock = (x, y, z) =>
    (x === 3 && y === 4 && z === 5) ? 2 : (x === 6 && y === 7 && z === 8) ? 3 : 0;
  const edits = [];
  globalThis.editBlock = (x, y, z, id) => {
    edits.push([x, y, z, id]); return [];
  };
  globalThis.collidesAtPlayer = () => false;
  try {
    const r1 = ModeKit.editHit(2, {x: 3, y: 4, z: 5, nx: 0, ny: 1, nz: 0}, () => 1);
    assert.deepStrictEqual([r1.x, r1.y, r1.z, r1.id], [3, 4, 5, 1],
        '命中草丛: 木板落被点格本身(覆盖, 不架半空)');
    assert.deepStrictEqual(edits, [[3, 4, 5, 1]], '编辑恰一记=覆盖格');
    edits.length = 0;
    const r2 = ModeKit.editHit(2, {x: 6, y: 7, z: 8, nx: 0, ny: 1, nz: 0}, () => 1);
    assert.deepStrictEqual([r2.x, r2.y, r2.z, r2.id], [6, 8, 8, 1],
        '命中床(无旗标): 走原路径落法线侧');
    edits.length = 0;
    globalThis.collidesAtPlayer = (x, y, z) => (x === 3 && y === 4 && z === 5);
    assert.strictEqual(ModeKit.editHit(2, {x: 3, y: 4, z: 5, nx: 0, ny: 1, nz: 0}, () => 1), null,
        '覆盖格撞玩家身体 → 拒(不把自己埋进去, 覆盖路径同守卫)');
    globalThis.collidesAtPlayer = () => false;
    globalThis.getBlock = () => 1; /* 命中实心且法线侧也实心 */
    assert.strictEqual(ModeKit.editHit(2, {x: 6, y: 7, z: 8, nx: 0, ny: 1, nz: 0}, () => 1), null,
        '实心命中+法线侧非空 → 拒(旧行为不回归)');
    assert.strictEqual(edits.length, 0, '拒绝路径零编辑' + ' 实 ' + edits.length);
  } finally {
    for (const k of Object.keys(saved)) {
      if (saved[k] === undefined) delete globalThis[k]; else globalThis[k] = saved[k];
    }
  }
});

/* ============ 丢弃态 + 可变容量背包区(2026-10, docs/bag-and-drop-design.md) ============ */

test('丢弃: 未传 onDrop 无头钮(体验馆零变化); 传了才现身且 paintChrome 注入图标不炸', () => {
  const doc = mkDoc();
  const inv = {slots: [...Array(9).fill(null), {id: 'planks', n: 5}, ...Array(17).fill(null)]};
  const p0 = mkCraftPanel({doc, inv, recipes: [R_PLANKS], onCraft() {}});
  p0.show();
  assert.strictEqual(collect(p0.root, 'mkp-drop').length, 0, '无 onDrop=无丢弃钮');
  p0.remove();
  const p1 = mkCraftPanel({doc, inv, recipes: [R_PLANKS], onCraft() {}, onDrop() {}});
  p1.show();
  assert.strictEqual(collect(p1.root, 'mkp-drop').length, 1, '有 onDrop=头钮现身');
  p1.remove();
});

test('丢弃: craft armed → 点背包格报 onDrop(槽号); 空格不动; 关面板收态后恢复搬运', () => {
  const doc = mkDoc();
  const inv = {slots: [...Array(9).fill(null), {id: 'planks', n: 5}, null, ...Array(16).fill(null)]};
  const dropped = []; const moves = [];
  const panel = mkCraftPanel({doc, inv, recipes: [R_PLANKS], onCraft() {},
    onDrop: (i) => {
      dropped.push(i); inv.slots[i] = null;
    }, /* 模式层扣包(advDropSlot 同构) */
    onMove: (from, to) => moves.push([from, to])});
  panel.show();
  const btn = collect(panel.root, 'mkp-drop')[0];
  btn.onclick();
  assert.ok(btn.classList.contains('on'), 'armed 头钮点亮');
  assert.ok(collect(panel.root, 'mkp-grid')[0].classList.contains('dropmode'), '背包格红边警示类');
  collect(panel.root, 'mkp-cell')[0].onclick(); /* 主格首格=槽 9(木板) */
  assert.deepStrictEqual(dropped, [9], '整摞丢弃报槽号');
  assert.strictEqual(inv.slots[9], null, '模式层已扣包');
  collect(panel.root, 'mkp-cell')[0].onclick(); /* 现在是空格 */
  assert.deepStrictEqual(dropped, [9], '空格不报丢弃');
  panel.close(); /* ✕ 统一出口 → 收丢弃态 */
  assert.ok(!btn.classList.contains('on'), '关面板收态');
  /* 恢复搬运: 起手(槽 9 放回一摞) → 点目标格 = onMove 而非 onDrop */
  inv.slots[9] = {id: 'planks', n: 3};
  const cells = collect(panel.root, 'mkp-cell');
  cells[0].onclick(); /* 起手槽 9 */
  cells[1].onclick(); /* 目标槽 10(空) */
  assert.deepStrictEqual(moves, [[9, 10]], '收态后点选搬运恢复');
  assert.deepStrictEqual(dropped, [9], '收态后不再报丢弃');
  panel.remove();
});

test('丢弃: chest 面板 wirePut 同口径 — armed 点背包格报 onDrop 不报 onPut', () => {
  const doc = mkDoc();
  const inv = {slots: [...Array(9).fill(null), {id: 'planks', n: 12}, ...Array(17).fill(null)]};
  const chest = {size: 9, slots: new Array(9).fill(null)};
  const puts = []; const dropped = [];
  const p = mkChestPanel({doc, inv, chest: ()=>chest, next: ()=>null, have: ()=>0,
    onPut: (i)=>puts.push(i), onTake() {}, onExpand() {}, onClose() {},
    onDrop: (i) => {
      dropped.push(i); inv.slots[i] = null;
    }});
  p.show();
  p.refresh(); /* 消费方口径: 开面板后自调 refresh */
  collect(p.root, 'mkp-drop')[0].onclick(); /* armed */
  const cells = collect(p.root, 'mkp-cell'); /* 箱格 9 + 背包主格 18 + 快捷镜像 9 */
  cells[9].onclick(); /* 背包主格首格 = 槽 9(木板) */
  assert.deepStrictEqual(dropped, [9], 'armed 报丢弃');
  assert.strictEqual(puts.length, 0, '不再报入箱意图' + ' 实 ' + puts.length);
  p.remove();
});

test('可变容量: 33 槽背包区按现长度重画(24 主格 + 9 快捷镜像 + 摆放台 9 = 42 格)', () => {
  const doc = mkDoc();
  const inv = {slots: [...Array(9).fill(null), ...Array(23).fill(null), {id: 'planks', n: 6}]};
  const panel = mkCraftPanel({doc, inv, recipes: [R_PLANKS], onCraft() {}});
  panel.show();
  const cells = collect(panel.root, 'mkp-cell');
  assert.strictEqual(cells.length, 42, '24 主格 + 9 镜像 + 摆放台 9(背包页 DOM 序在前, 台格恒在 DOM)');
  assert.ok(cells[23].innerHTML.includes('data:image/png'), '主格末格=槽 32(扩容区)有内容');
  panel.remove();
});

/* ============ 装备 T5: mkArmorBar 装备条(五槽像素图标 · 空槽虚位 · 点槽脱下意图) ============ */

test('装备条形状: 五槽按钮按头/胸/腿/靴/翼序 · data-slot 标记 · 空槽虚位(.off)', () => {
  const doc = mkDoc();
  const bar = ModeKit.mkArmorBar({doc, mount: doc.body, onUnequip() {}});
  const slots = collect(bar.root, 'armorbar-slot');
  assert.deepStrictEqual(slots.map((s) => s.dataset.slot),
      ['helmet', 'chestplate', 'leggings', 'boots', 'glider'],
      '五槽序=EQUIP_SLOTS 展示序(第五槽翼居末, T-G01/glider-spec §3.3)');
  assert.ok(slots.every((s) => s.classList.contains('off')), '初值全空: 空槽虚位');
  bar.dispose();
  assert.strictEqual(bar.root.parentNode, null, 'dispose 摘除(探险退场清理)');
});

test('装备条 update: 有件槽显像素图标 · 空槽虚位; 签名节流 — 同 id 签名不重画(炉三槽推进同惯例)', () => {
  const doc = mkDoc();
  let iconCalls = 0;
  const saveIcon = globalThis.iconOf;
  globalThis.iconOf = (id) => {
    iconCalls++;
    return 'data:image/png;base64,' + id;
  };
  try {
    const bar = ModeKit.mkArmorBar({doc, mount: doc.body, onUnequip() {}});
    const worn = {helmet: {id: 'helmet_iron', dur: 330}, chestplate: null,
      leggings: null, boots: {id: 'boots_gold', dur: 100}};
    bar.update(worn);
    const slots = collect(bar.root, 'armorbar-slot');
    assert.ok(!slots[0].classList.contains('off'), '头盔有件: 虚位撤');
    assert.ok(slots[0].innerHTML.includes('helmet_iron'), '头盔槽显像素图标(iconOf 出口)');
    assert.ok(slots[1].classList.contains('off'), '胸甲空槽: 虚位');
    assert.ok(!slots[3].classList.contains('off'), '靴子有件');
    const afterFirst = iconCalls;
    bar.update({helmet: {id: 'helmet_iron', dur: 3}, chestplate: null,
      leggings: null, boots: {id: 'boots_gold', dur: 99}});
    assert.strictEqual(iconCalls, afterFirst, '磨损(dur 变 id 不变)不改签名: 不重画(常驻条无闪烁)');
    bar.update({helmet: null, chestplate: null, leggings: null, boots: null});
    assert.ok(collect(bar.root, 'armorbar-slot').every((s) => s.classList.contains('off')), '全卸: 回虚位');
    bar.update(worn); /* 重新穿上: 签名变, 重画 */
    assert.ok(iconCalls > afterFirst, '签名变化: 重画(脱下再穿上路径)');
  } finally {
    globalThis.iconOf = saveIcon;
  }
});

test('装备条点槽: click 派发 onUnequip(slot) — 脱下意图归模式层(满包拒绝政策在消费方)', () => {
  const doc = mkDoc();
  const got = [];
  const bar = ModeKit.mkArmorBar({doc, mount: doc.body,
    onUnequip: (slot) => got.push(slot)});
  bar.update({helmet: {id: 'helmet_iron', dur: 1}, chestplate: null,
    leggings: null, boots: null});
  const slots = collect(bar.root, 'armorbar-slot');
  slots[0]._ev.click();
  assert.deepStrictEqual(got, ['helmet'], '点头盔槽 → onUnequip(helmet)');
  slots[2]._ev.click();
  assert.deepStrictEqual(got, ['helmet', 'leggings'], '空槽也报意图(模式层判空礼貌回应)');
  bar.dispose();
});

/* ============ T-G03 形象层: 第五槽数据边界 + 样式照稿(UI spec §4.1/§4.4/§3.4) ============ */

test('craft 面板: 装备页第五槽数据边界 — 有件显图标但永不渲染耐久条·四甲耐久条不误伤·点槽报 onSlot(§4.4)', () => {
  const doc = mkDoc();
  const inv = {slots: new Array(27).fill(null)};
  const worn = {helmet: {id: 'helmet_iron', dur: 300}, chestplate: null,
    leggings: null, boots: null, glider: {id: 'glider', dur: 1}};
  const stub = mkEquipStub(worn);
  const panel = mkCraftPanel({doc, inv, recipes: [R_PICK], onCraft() {}, equip: stub.equip});
  panel.show();
  collect(panel.root, 'mkp-l1tab')[1].onclick(); /* 进装备页 */
  let slots = collect(panel.root, 'mkp-eslot');
  assert.strictEqual(slots.length, 5, '五槽');
  assert.ok(!slots[4].classList.contains('off'), '穿翼: 实位');
  assert.ok(slots[4].innerHTML.includes('🥓'), '第五槽显像素图标(iconOf 桩 emoji 回落)');
  assert.ok(!slots[4].innerHTML.includes('class="dur"'),
      '第五槽永不渲染耐久条(glider dur=1 满值会画满条, §4.4 显式豁免——滑翔翼无耐久)');
  assert.ok(slots[0].innerHTML.includes('class="dur"'),
      '四甲耐久条照旧(豁免只及第五槽, §4.4 盔甲点行数据边界)');
  slots[4].onclick();
  assert.deepStrictEqual(stub.log.slots, ['glider'],
      '点第五槽报 onSlot 意图(空槽有件一律报, 政策归模式层)');
  /* 空第五槽: 虚位虚线 */
  worn.glider = null;
  panel.refresh();
  slots = collect(panel.root, 'mkp-eslot');
  assert.ok(slots[4].classList.contains('off') && slots[4].innerHTML === '',
      '卸下后第五槽空槽虚位(.off 空内容)');
  panel.remove();
});

test('HUD 装备条与装备页第五槽样式照稿 — css/style.css(UI spec §3.4 最小样式 + §4.1 第三行居中)', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'style.css'), 'utf8');
  /* 规则块提取: 全部匹配选择器的声明拼接(逗号选择器任一段命中即算) */
  const ruleOf = (sel) => {
    let out = '';
    const re = /([^{}]+)\{([^{}]*)\}/g;
    let m;
    while ((m = re.exec(css)) !== null) {
      if (m[1].split(',').some((s) => s.trim() === sel)) out += m[2];
    }
    return out;
  };
  /* §3.4 条容器: 定位让开 #hud 文字区(top 44 > #hud 行高)与触控热区 */
  const bar = ruleOf('.armorbar');
  for (const decl of ['position: fixed', 'top: 44px', 'left: 12px', 'display: flex',
    'gap: 6px', 'padding: 6px', 'border-radius: 8px', 'z-index: 10']) {
    assert.ok(bar.includes(decl), '.armorbar 应含 ' + decl + '(UI spec §3.4 最小样式)');
  }
  assert.ok(bar.includes('rgb(0 0 0 / 35%)'), '.armorbar 黑底 35%(#hotbar 同族)');
  /* §3.4 槽格: 54×54 + 圆角 6 + 空槽虚线 + 图标 40×40 pixelated */
  const slot = ruleOf('.armorbar-slot');
  assert.ok(/width:\s*54px/.test(slot) && /height:\s*54px/.test(slot), '槽格 54×54(hotbar .slot 同尺寸家族)');
  assert.ok(/border-radius:\s*6px/.test(slot), '槽格圆角 6');
  assert.ok(/border-style:\s*dashed/.test(ruleOf('.armorbar-slot.off')),
      '空槽虚线边框(装备页 .off 语言)');
  const img = ruleOf('.armorbar-slot img');
  assert.ok(/width:\s*40px/.test(img) && /height:\s*40px/.test(img) &&
      /image-rendering:\s*pixelated/.test(img), '图标 img 40×40 居中 pixelated');
  /* §4.1 第五槽落位: 第三行 span 2 居中独立行(58×58 槽格尺寸不变) */
  const eslotRule = [...css.matchAll(/([^{}]*\.mkp-eslot[^{}]*)\{([^{}]*)\}/g)];
  assert.ok(eslotRule.some((m) => /grid-column:\s*span 2/.test(m[2]) &&
      /justify-self:\s*center/.test(m[2])),
  '第五槽 grid-column: span 2 + justify-self: center(四槽正下方居中独立行)');
});

/* ============ 篝火 T-C7: 配方卡观感走查(UI 定稿 §3.4/§3.6-5; mkCraftPanel 既有卡式零样式改动) ============ */

/* 真配方(真核心已 vm 装载): 走查对象=craft-core RECIPES 的 campfire 行(T-C1 落) */
const R_CAMPFIRE = RECIPES.find((x) => x.id === 'campfire');

test('篝火配方卡(T-C7 走查): 方块页签在列+工作台徽标+产物槽 ×2 角标+料齐亮卡', () => {
  const doc = mkDoc();
  const inv = {slots: [...Array(9).fill(null), {id: 'stick', n: 3}, {id: 'coal', n: 1},
    {id: 'log', n: 3}, ...Array(15).fill(null)]};
  const panel = mkCraftPanel({doc, inv, recipes: [R_CAMPFIRE], onCraft() {}});
  panel.show();
  pickL1(panel, 'craft');
  pickTab(panel, 'block'); /* 页签归属: 产物是放置型(ITEMS.campfire.block)→方块页(§3.4) */
  const cards = collect(panel.root, 'mkp-card');
  assert.deepStrictEqual(cards.map((c) => c.dataset.recipe), ['campfire'], '篝火卡在方块页在列');
  const card = cards[0];
  assert.ok(!card.classList.contains('dim'), '材料齐(棍3+煤1+原木3)→亮卡');
  assert.ok(card.innerHTML.includes('data-btn="table"'), '工作台徽标(KIT_STATION_BADGE.table 现行件, §3.4)');
  assert.ok(card.innerHTML.includes('<b class="mkp-n">×2</b>'), '产物槽 ×2 角标(r.out.n=2, mkp-n 现行渲染)');
  panel.remove();
});

test('篝火配方卡(T-C7 走查): chips 恰四枚=棍×3/原木×3/煤×1/木炭×1, 渲染序=图案遍历序 stick→煤炭组→log(S-1)', () => {
  const doc = mkDoc();
  const inv = {slots: [...Array(9).fill(null), {id: 'stick', n: 3}, {id: 'coal', n: 1},
    {id: 'log', n: 3}, ...Array(15).fill(null)]};
  const panel = mkCraftPanel({doc, inv, recipes: [R_CAMPFIRE], onCraft() {}});
  panel.show();
  pickL1(panel, 'craft');
  pickTab(panel, 'block');
  const html = collect(panel.root, 'mkp-card')[0].innerHTML;
  const pos = (id) => html.indexOf('data-id="' + id + '"');
  for (const id of ['stick', 'coal', 'charcoal', 'log']) {
    assert.ok(pos(id) >= 0, 'chip ' + id + ' 应在卡上(恰四枚: 任选=逐候选一枚, §3.4)');
  }
  assert.ok(pos('stick') < pos('coal') && pos('coal') < pos('charcoal') &&
      pos('charcoal') < pos('log'), '渲染序=shapeCost 键序展开=图案遍历序 stick→煤/炭组→log(S-1 追认合同)');
  const seg = (id) => html.slice(pos(id), pos(id) + 160);
  assert.ok(seg('stick').includes('<b>×3</b>'), '木棍 ×3');
  assert.ok(seg('log').includes('<b>×3</b>'), '原木 ×3');
  assert.ok(seg('coal').includes('<b>×1</b>'), '煤 ×1(任选组数量同一份)');
  assert.ok(seg('charcoal').includes('<b>×1</b>'), '木炭 ×1(任选组数量同一份)');
  assert.ok(!html.includes('mkp-chip lack'), '料齐→零缺料灰显');
  panel.remove();
});

test('篝火配方卡(T-C7 走查): 缺任选组→煤/炭两 chip 灰显(灰版图标)+整卡 dim, 棍/原木 chip 常色', () => {
  const doc = mkDoc();
  const inv = {slots: [...Array(9).fill(null), {id: 'stick', n: 3}, {id: 'log', n: 3},
    ...Array(16).fill(null)]}; /* 唯缺煤/炭 */
  const grayLog = [];
  globalThis.iconOfGray = (id) => {
    grayLog.push(id);
    return 'data:image/png;base64,GRAY';
  };
  try {
    const panel = mkCraftPanel({doc, inv, recipes: [R_CAMPFIRE], onCraft() {}});
    panel.show();
    pickL1(panel, 'craft');
    pickTab(panel, 'block');
    const card = collect(panel.root, 'mkp-card')[0];
    const html = card.innerHTML;
    assert.ok(card.classList.contains('dim'), '缺料→整卡 dim(§3.6-5)');
    /* 段基准=chip 的 span 开标签(class 在 data-id 之前, 从 data-id 切会丢 lack 类) */
    const spanAt = (id) => html.lastIndexOf('<span class="mkp-chip', html.indexOf('data-id="' + id + '"'));
    const ids = ['stick', 'coal', 'charcoal', 'log'];
    const seg = (id) => html.slice(spanAt(id),
        ids.indexOf(id) + 1 < ids.length ? spanAt(ids[ids.indexOf(id) + 1]) : html.length);
    const stickSeg = seg('stick');
    const coalSeg = seg('coal');
    const charSeg = seg('charcoal');
    const logSeg = seg('log');
    assert.ok(coalSeg.includes('mkp-chip lack') && charSeg.includes('mkp-chip lack'),
        '缺任选组→煤/炭两 chip 灰显(lack 类)');
    assert.ok(coalSeg.includes('src="data:image/png;base64,GRAY"') &&
        charSeg.includes('src="data:image/png;base64,GRAY"'), '缺料 chip 走 iconOfGray 灰版');
    assert.ok(!stickSeg.includes('lack') && !logSeg.includes('lack'), '棍/原木 chip 常色(缺哪枚灰哪枚)');
    assert.ok(grayLog.includes('campfire') && grayLog.includes('coal') &&
        grayLog.includes('charcoal'), '灰版取用=产物+煤+炭(灰卡产物同灰版)');
    assert.ok(!grayLog.includes('stick') && !grayLog.includes('log'), '棍/原木不取灰版');
    panel.remove();
  } finally {
    delete globalThis.iconOfGray; /* 还原全局(镜像本文件 iconOfGray 桩口径) */
  }
});

/* ============================================================
   ============ T-H05 · HUD 饥饿条(mkHungerBar 契约段, 红阶段) ============
   票面: .scratch/hunger/tickets.md T-H05 · 行为权威: .scratch/hunger/spec.md §3.7
   视觉权威: .scratch/hunger/ui-hud-spec.md(§3 布局 · §4 图标 · §5 动效 · §6 多端 · §7.3 契约清单)
   形态: mkArmorBar 契约段先例(:1621)——假 doc 注入 helpers/fake-dom mkEl, 断言红先行。
   排空方向: 左端先空·满格靠右·半格居满格左侧(research §8.1 追票核验 + 派令票文钉定;
   UI 稿 §5.1 旧写法「从左起填充/右→左」系 §8.1 落盘前口径, 以 research 为准——红方裁决登记
   t-h05-red-report.md)。事件缝: 进食完成 → pop() 直调(UI 稿 §7.2/U3, 调用点归 T-H04 完成分支;
   其红方报告若另定事件名再对齐, kit 面不受影响)。 */
const mkTagDoc = () => ({createElement: (t) => mkEl(t), body: mkEl()}); /* 透传 tag: 钉 img 单元格契约 */
const hungerSrcOf = (c) => String(c.getAttribute('src') || c.src || '');
function hungerCellState(c) {/* 满/半/熄三态互斥判读: 熄=off 类 · 半=hunger_half 图 · 其余=满 */
  if (c.classList.contains('off')) return 'x';
  return hungerSrcOf(c).indexOf('hunger_half') >= 0 ? 'h' : 'f';
}
const hungerMatrix = (bar) => collect(bar.root, 'hunger-cell').map(hungerCellState).join('');
const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));

test('T-H05 饥饿条形状: 根 .hungerbar + img.hunger-cell ×10(alt="") · mount 注入 · interface 四件套(UI 稿 §3.1/§7.1)', () => {
  assert.strictEqual(typeof ModeKit.mkHungerBar, 'function',
      'mkHungerBar 入 mode-kit 家族(UI 稿 §7.1; 红期缺席=干净断言红)');
  const doc = mkTagDoc();
  const bar = ModeKit.mkHungerBar({doc, mount: doc.body});
  assert.ok(bar.root.classList.contains('hungerbar'), '根类 hungerbar(A/B 两案同根类, UI 稿 §9.3)');
  assert.strictEqual(bar.root.parentNode, doc.body, 'mount 注入: root 挂指定容器(mkArmorBar 先例)');
  const cells = collect(bar.root, 'hunger-cell');
  assert.strictEqual(cells.length, 10, '十格条(spec §3.7 半格粒度 10 格, 每 1 点=半格)');
  for (const c of cells) {
    assert.strictEqual(c.tag, 'img', '单元格是 img 元素(UI 稿 §3.1: img + 空 alt + pixelated)');
    assert.strictEqual(c.getAttribute('alt'), '', 'alt=""(零文字红线: 装饰性图标, 无读数文本)');
    assert.ok(c.classList.contains('hunger-cell'), '单元格类 hunger-cell');
  }
  assert.strictEqual(typeof bar.update, 'function', '句柄: update(hunger, sat) 双参喂入');
  assert.strictEqual(typeof bar.pop, 'function', '句柄: pop(ms) — 进食完成弹跳(UI 稿 §5.4)');
  assert.strictEqual(typeof bar.dispose, 'function', '句柄: dispose 收口');
  assert.ok(bar.root === bar.root, '句柄: root 断言出口(mkArmorBar 同惯例)');
});

test('T-H05 值映射: hunger 0-20 → 图标态矩阵 — 左端先空 · 满格靠右 · 半格居满格左侧(research §8.1)', () => {
  assert.strictEqual(typeof ModeKit.mkHungerBar, 'function',
      'mkHungerBar 入 mode-kit 家族(红期缺席=干净断言红)');
  const saveI = globalThis.iconOf;
  const saveB = globalThis.btnIcon;
  globalThis.iconOf = (id) => 'icon:' + id;
  globalThis.btnIcon = (n) => 'btn:' + n;
  try {
    const doc = mkTagDoc();
    const bar = ModeKit.mkHungerBar({doc, mount: doc.body});
    bar.update(20, 5);
    assert.strictEqual(hungerMatrix(bar), 'ffffffffff', 'hunger 20 → 10 满');
    const cases = [
      [19, 'hfffffffff', 'hunger 19 → 半格居最左(半格居满格左侧), 右侧 9 满(research §8.1 镜像排空)'],
      [18, 'xfffffffff', 'hunger 18 → 空位在左, 9 满靠右堆积(左端先空)'],
      [7, 'xxxxxxhfff', 'hunger 7 → 6 空 · 1 半 · 3 满(半格仍居满格左侧)'],
      [6, 'xxxxxxxfff', 'hunger 6 → 3 满(疾跑门槛下界, spec §3.5 ≤6 失疾跑)'],
      [1, 'xxxxxxxxxh', 'hunger 1 → 仅剩半格抱右端'],
      [0, 'xxxxxxxxxx', 'hunger 0 → 10 全熄(.off 熄灭非消失, 余量刻度可读)'],
    ];
    for (const [h, want, why] of cases) {
      bar.update(h, 5);
      assert.strictEqual(hungerMatrix(bar), want, why);
    }
    /* 半格图源接线(UI 稿 §4.1): 满=iconOf('cooked_chicken') 委托不二画 · 半=btnIcon('hunger_half') */
    bar.update(19, 1);
    const cells = collect(bar.root, 'hunger-cell');
    assert.ok(hungerSrcOf(cells[0]).indexOf('btn:hunger_half') >= 0,
        '半格 src=hunger_half(按钮像素图标工坊键, chrome 图标不入 ITEM_PIX)');
    assert.ok(hungerSrcOf(cells[1]).indexOf('icon:cooked_chicken') >= 0,
        '满格 src=cooked_chicken(与快捷栏熟鸡肉同一张图——吃鸡肉条子涨认知闭环)');
  } finally {
    globalThis.iconOf = saveI;
    globalThis.btnIcon = saveB;
  }
});

test('T-H05 状态类: sat≤0→sat-empty / hunger<7→hunger-low · 回正即摘 · 两类可并存(§5.6) · 满值恒显不藏条(D17)', () => {
  assert.strictEqual(typeof ModeKit.mkHungerBar, 'function',
      'mkHungerBar 入 mode-kit 家族(红期缺席=干净断言红)');
  const doc = mkTagDoc();
  const bar = ModeKit.mkHungerBar({doc, mount: doc.body, lowAt: 7});
  const root = bar.root;
  bar.update(20, 5);
  assert.ok(!root.classList.contains('sat-empty') && !root.classList.contains('hunger-low'),
      '满条初值: 两状态类零挂');
  assert.notStrictEqual(root.style.display, 'none',
      'D17 恒显: 满值不隐藏(与气泡条「气满藏条」有意不同, spec §3.7)');
  bar.update(19, 0);
  assert.ok(root.classList.contains('sat-empty'),
      'sat≤0 → sat-empty 挂上(饱和度唯一可见信号, MC 正典抖动 research §8)');
  bar.update(19, 0.5);
  assert.ok(!root.classList.contains('sat-empty'), 'sat 回正 → sat-empty 摘除(喂点每帧重判, 无自有计时器)');
  bar.update(6, 3);
  assert.ok(root.classList.contains('hunger-low'), 'hunger 6(<lowAt 7) → hunger-low 挂上(要没力气跑步了)');
  assert.ok(!root.classList.contains('sat-empty'), 'sat>0 → 无抖动类');
  bar.update(7, 3);
  assert.ok(!root.classList.contains('hunger-low'),
      'hunger 7 → hunger-low 摘除(h<7 边界=正典 ≤6 才失疾跑, §5.3 规范正文; §7.3 清单第 3 行笔误不取)');
  bar.update(5, 0);
  assert.ok(root.classList.contains('sat-empty') && root.classList.contains('hunger-low'),
      '两类并存(§5.6 合并声明: 抖动 xor 脉冲预算内同挂, 位移与亮度两属性不混淆)');
  bar.update(6, 4);
  assert.ok(root.classList.contains('hunger-low') && !root.classList.contains('sat-empty'),
      'sat 回正摘抖动, 低饥饿脉冲独立保持(两信号各自随值挂摘)');
});

test('T-H05 签名节流: 同签名(hunger|sat>0|low)连喂零 DOM 写 · 跨档才重画(mkArmorBar 先例, UI 稿 §5.1)', () => {
  assert.strictEqual(typeof ModeKit.mkHungerBar, 'function',
      'mkHungerBar 入 mode-kit 家族(红期缺席=干净断言红)');
  const saveI = globalThis.iconOf;
  const saveB = globalThis.btnIcon;
  globalThis.iconOf = (id) => 'icon:' + id;
  globalThis.btnIcon = (n) => 'btn:' + n;
  try {
    const doc = mkTagDoc();
    const bar = ModeKit.mkHungerBar({doc, mount: doc.body});
    bar.update(19, 1);
    const snapOps = () => collect(bar.root, 'hunger-cell')
        .map((c) => c.__classOps.add + ':' + c.__classOps.remove)
        .concat([bar.root.__classOps.add + ':' + bar.root.__classOps.remove]).join(',');
    const m1 = hungerMatrix(bar);
    const s1 = snapOps();
    bar.update(19, 1); /* 同值连喂两帧 */
    bar.update(19, 9); /* 仍同签名: hunger 同档 · sat>0 同布尔 · low 同态 */
    assert.strictEqual(hungerMatrix(bar), m1, '同签名渲染面不变');
    assert.strictEqual(snapOps(), s1, '同签名零 DOM 写(每帧喂点零成本, 只有跨档才重画)');
    bar.update(18, 9);
    assert.strictEqual(hungerMatrix(bar), 'xfffffffff', '跨档(19→18)重画: 半格退场空位出现(半格步进天然逐格)');
  } finally {
    globalThis.iconOf = saveI;
    globalThis.btnIcon = saveB;
  }
});

test('T-H05 pop: 进食完成弹跳 — pop() 挂类 · 缺省 240ms 摘类 · 时长可注入(UI 稿 §5.4/§7.1)', async () => {
  assert.strictEqual(typeof ModeKit.mkHungerBar, 'function',
      'mkHungerBar 入 mode-kit 家族(红期缺席=干净断言红)');
  const doc = mkTagDoc();
  const bar = ModeKit.mkHungerBar({doc, mount: doc.body});
  bar.update(20, 5);
  assert.ok(!bar.root.classList.contains('pop'),
      '未 pop: 掉格(自然耗竭)零动画——半格步进本身是可读反馈(UI 稿 §5.4)');
  bar.pop();
  assert.ok(bar.root.classList.contains('pop'), 'pop() 即挂 pop 类');
  await sleepMs(60);
  assert.ok(bar.root.classList.contains('pop'), '60ms < 240ms: 类仍在(缺省时长)');
  await sleepMs(300);
  assert.ok(!bar.root.classList.contains('pop'), '240ms 期满: setTimeout 摘类(≤300ms 红线内播完即摘)');
  bar.pop(25);
  assert.ok(bar.root.classList.contains('pop'), '时长可注入: 同路径再挂(ms 缝供契约测试)');
  await sleepMs(150);
  assert.ok(!bar.root.classList.contains('pop'), '注入 25ms: 期满摘除(低核降档 180ms 同缝可调)');
});

test('T-H05 低核档: lowcore 注入 → 根类挂 lowcore(降频不降形, 周期 ×2 形不变) · 缺省不挂(UI 稿 §6)', () => {
  assert.strictEqual(typeof ModeKit.mkHungerBar, 'function',
      'mkHungerBar 入 mode-kit 家族(红期缺席=干净断言红)');
  const doc = mkTagDoc();
  const low = ModeKit.mkHungerBar({doc, mount: doc.body, lowcore: true});
  assert.ok(low.root.classList.contains('lowcore'), 'lowcore:true → 根类 lowcore(CSS 覆盖段挂点)');
  low.update(19, 1);
  assert.strictEqual(hungerMatrix(low), 'hfffffffff', '降档不改形: 值映射与全量档逐字一致');
  const std = ModeKit.mkHungerBar({doc, mount: doc.body});
  std.update(19, 1);
  assert.ok(!std.root.classList.contains('lowcore'), '缺省零 lowcore 类(桌面/常规触屏全量动效)');
});

test('T-H05 lowAt 注入: 模式层喂 HUNGER.sprintMin — lowAt=9 时 h=8 已亮 · 缺省 7 不亮(kit 不直读 config, UI 稿 §7.1)', () => {
  assert.strictEqual(typeof ModeKit.mkHungerBar, 'function',
      'mkHungerBar 入 mode-kit 家族(红期缺席=干净断言红)');
  const doc = mkTagDoc();
  const b9 = ModeKit.mkHungerBar({doc, mount: doc.body, lowAt: 9});
  b9.update(8, 5);
  assert.ok(b9.root.classList.contains('hunger-low'), 'lowAt=9: hunger 8 <9 → 已亮(注入生效)');
  const b7 = ModeKit.mkHungerBar({doc, mount: doc.body});
  b7.update(8, 5);
  assert.ok(!b7.root.classList.contains('hunger-low'), '缺省 lowAt=7: hunger 8 ≥7 不亮(仍可疾跑)');
});

test('T-H05 dispose 收口: root 离树 · 重复 dispose 容错(adventure cleanup 同款生命周期)', () => {
  assert.strictEqual(typeof ModeKit.mkHungerBar, 'function',
      'mkHungerBar 入 mode-kit 家族(红期缺席=干净断言红)');
  const doc = mkTagDoc();
  const bar = ModeKit.mkHungerBar({doc, mount: doc.body});
  assert.strictEqual(bar.root.parentNode, doc.body, '前置: 已挂载');
  bar.dispose();
  assert.strictEqual(bar.root.parentNode, null, 'dispose 摘除离树(advBubbles/mkArmorBar 同款)');
  assert.doesNotThrow(() => bar.dispose(), '重复 dispose 容错(守卫式收口, 重进重建路径)');
});

test('T-H05 防御式解析: 图标工坊缺位 — 构造与 update 零炸(F8 加载序, mkBubbleBar/mkArmorBar 同款契约)', () => {
  assert.strictEqual(typeof ModeKit.mkHungerBar, 'function',
      'mkHungerBar 入 mode-kit 家族(红期缺席=干净断言红)');
  const saveI = globalThis.iconOf;
  const saveB = globalThis.btnIcon;
  delete globalThis.iconOf;
  delete globalThis.btnIcon;
  try {
    const doc = mkTagDoc();
    const bar = ModeKit.mkHungerBar({doc}); /* 缺 mount: 缺省挂 doc.body */
    assert.strictEqual(bar.root.parentNode, doc.body, '缺省 mount=doc.body(advBubbles 同款挂法)');
    assert.doesNotThrow(() => bar.update(20, 5), '工坊缺位 update 零炸(调用期 typeof 防御式解析)');
    assert.doesNotThrow(() => bar.update(0, 0), '熄灭态路径同防(工坊后置加载的 Node 装具口径)');
    assert.strictEqual(collect(bar.root, 'hunger-cell').length, 10, '工坊缺位: 十格骨架照常成立');
  } finally {
    globalThis.iconOf = saveI;
    globalThis.btnIcon = saveB;
  }
});

test('T-H05 css 类面: .hungerbar 族选择器与三关键帧在位(类名硬契约, 不量像素值 — UI 稿 §3.2/§5/§6)', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'style.css'), 'utf8');
  /* 规则块提取: 全部匹配选择器的声明拼接(逗号选择器任一段命中即算, T-G03 同款) */
  const ruleOf = (sel) => {
    let out = '';
    const re = /([^{}]+)\{([^{}]*)\}/g;
    let m;
    while ((m = re.exec(css)) !== null) {
      if (m[1].split(',').some((s) => s.trim() === sel)) out += m[2];
    }
    return out;
  };
  const sels = ['.hungerbar', '.hungerbar img.off', '.hungerbar.sat-empty', '.hungerbar.hunger-low',
    '.hungerbar.pop', '.hungerbar.sat-empty.hunger-low', '.hungerbar.lowcore.sat-empty',
    '.hungerbar.lowcore.hunger-low', '.hungerbar.lowcore.pop'];
  for (const sel of sels) {
    assert.ok(ruleOf(sel).length > 0, 'style.css 缺 ' + sel + ' 规则块(UI 稿硬契约: 类名/选择器照稿)');
  }
  for (const kf of ['hunger-jitter', 'hunger-low-pulse', 'hunger-pop']) {
    assert.ok(css.indexOf('@keyframes ' + kf) >= 0, 'keyframes ' + kf + ' 在位(抖动/脉冲/弹跳三动效)');
  }
});

/* ============================================================
   ============ T-H05b · HUD 心形生命条(mkHeartsBar 契约段, 红阶段) ============
   票面: scrum-master 派单 T-H05b(PO 裁定加票=ui-hud-spec §2 A 案成对改造:
   ❤️ 文本行升级像素心条, 与 T-H05 饥饿条成 MC 正典镜像构图) · 行为正典:
   docs/mc-hunger-research.md §8.1(扣血右端先空/满心靠左堆积/半心居满心右侧/
   生命按 1HP 向上取整/≤4HP 剧烈抖动「begins to shake violently」) ·
   视觉权威: ui-hud-spec §3.1(pairbar 镜像行)/§4.5(heart_half art)/
   §7.1(mkHeartsBar interface)。
   maxHp=30 源码探明(js/modes/adventure.js:108 player{hp:30,maxHp:30};
   hunger-spec §数值表 #17 同值无出入) → 15 心 × 2HP(整除无余数)。
   心条与饥饿条排空互为镜像(research §8.1): 满心靠左堆积·半心居满心右侧
   (处排空端·朝屏幕中线)——恰为 mkHungerBar「左端先空」的读法反转。
   抖动类名 hp-low + keyframes heart-shake 系派单增补(钉 research §8.1 正典);
   ui-hud-spec §5.3 末「心条零动效」系派单前旧口径, 以派单+research 为准
   (红报告 §3 登记)。类名照家族语言钉 hp-low(sat-empty/hunger-low 同构),
   绿方照用勿另立名。形态: mkHungerBar 契约段先例(:1851)——假 doc 注入
   mkTagDoc, 每测首行 typeof 守卫=干净断言红(装具零炸, conventions §7.4)。 */
const heartSrcOf = (c) => String(c.getAttribute('src') || c.src || '');
function heartCellState(c) {/* 满/半/熄三态互斥判读: 熄=off 类·半=heart_half 图·余=满
   (判读序先 off 后 heart_half——'heart' 是 'heart_half' 的前缀, 顺序不可倒) */
  if (c.classList.contains('off')) return 'x';
  return heartSrcOf(c).indexOf('heart_half') >= 0 ? 'h' : 'f';
}
const heartMatrix = (bar) => collect(bar.root, 'heart-cell').map(heartCellState).join('');

test('T-H05b 心条形状: 根 .healthbar + img.heart-cell ×15(alt="") · mount 注入 · interface 三件套(UI 稿 §3.1/§4.5/§7.1)', () => {
  assert.strictEqual(typeof ModeKit.mkHeartsBar, 'function',
      'mkHeartsBar 入 mode-kit 家族(UI 稿 §7.1 A 案伴生; 红期缺席=干净断言红)');
  const doc = mkTagDoc();
  const bar = ModeKit.mkHeartsBar({doc, mount: doc.body});
  assert.ok(bar.root.classList.contains('healthbar'), '根类 healthbar(心条组居左, UI 稿 §3.1 pairbar 第一子件)');
  assert.strictEqual(bar.root.parentNode, doc.body, 'mount 注入: root 挂指定容器(mkHungerBar/mkArmorBar 先例)');
  const cells = collect(bar.root, 'heart-cell');
  assert.strictEqual(cells.length, 15, '十五心条(maxHp=30 源码探明 adventure.js:108, 每心 2HP, UI 稿 §9.1-1)');
  for (const c of cells) {
    assert.strictEqual(c.tag, 'img', '单元格是 img 元素(UI 稿 §3.1: img + 空 alt + pixelated)');
    assert.strictEqual(c.getAttribute('alt'), '', 'alt=""(零文字红线: 装饰性图标, 无读数文本)');
    assert.ok(c.classList.contains('heart-cell'), '单元格类 heart-cell');
  }
  assert.strictEqual(typeof bar.update, 'function', '句柄: update(hp, maxHp) 双参喂入(UI 稿 §7.1)');
  assert.strictEqual(typeof bar.dispose, 'function', '句柄: dispose 收口');
  assert.ok(bar.root === bar.root, '句柄: root 断言出口(mkHungerBar 同惯例)');
});

test('T-H05b 值映射: hp 0-30 → 心态矩阵 — 满心靠左堆积 · 半心居满心右侧 · 扣血右端先空 · 1HP 向上取整(research §8.1)', () => {
  assert.strictEqual(typeof ModeKit.mkHeartsBar, 'function',
      'mkHeartsBar 入 mode-kit 家族(UI 稿 §7.1 A 案伴生; 红期缺席=干净断言红)');
  const saveB = globalThis.btnIcon;
  globalThis.btnIcon = (n) => 'btn:' + n;
  try {
    const doc = mkTagDoc();
    const bar = ModeKit.mkHeartsBar({doc, mount: doc.body});
    bar.update(30, 30);
    assert.strictEqual(heartMatrix(bar), 'fffffffffffffff', 'hp 30 → 15 满(满血满心)');
    const cases = [
      [29, 'ffffffffffffffh', 'hp 29 → 14 满 + 1 半: 半心居满心右侧(处排空端·朝屏幕中线, research §8.1)'],
      [20, 'ffffffffffxxxxx', 'hp 20 → 10 满靠左堆积 + 右端 5 空(扣血右端先空——与饥饿条左端先空互为镜像)'],
      [15, 'fffffffhxxxxxxx', 'hp 15(半数 HP) → 7 满 + 1 半(第 8 格) + 7 空: 半心贴满心右端, 空位全在右'],
      [2, 'fxxxxxxxxxxxxxx', 'hp 2 → 1 满心靠左, 余右端先空(每心 2HP 整数无半格)'],
      [1, 'hxxxxxxxxxxxxxx', 'hp 1 → 单半心居最左(满心零堆积, 半心随满心侧——MC 残血读法)'],
      [0.5, 'hxxxxxxxxxxxxxx', 'hp 0.5 → 按 1HP 向上取整渲染半心(不足整心以半心表达, research §8.1)'],
      [0, 'xxxxxxxxxxxxxxx', 'hp 0 → 15 全熄(.off 熄灭非消失, 余量刻度可读)'],
    ];
    for (const [hp, want, why] of cases) {
      bar.update(hp, 30);
      assert.strictEqual(heartMatrix(bar), want, why);
    }
    /* 半心图源接线(UI 稿 §4.5): 满心=btnIcon('heart') 委托 HEART_ART 零二画 · 半=btnIcon('heart_half') 新键 */
    bar.update(29, 30);
    const cells = collect(bar.root, 'heart-cell');
    assert.ok(heartSrcOf(cells[14]).indexOf('btn:heart_half') >= 0,
        '半心 src=heart_half(按钮像素图标工坊新键, chrome 图标不入 ITEM_PIX)');
    assert.ok(heartSrcOf(cells[0]).indexOf('btn:heart') >= 0 && heartCellState(cells[0]) === 'f',
        '满心 src=heart(HEART_ART 源画现位 button-icons.js:503, 满格零新画)');
  } finally {
    globalThis.btnIcon = saveB;
  }
});

test('T-H05b 熄灭态: 熄=满图+.off 零第三张画 — off 类挂上且不换图(UI 稿 §4.5 熄灭态零新画)', () => {
  assert.strictEqual(typeof ModeKit.mkHeartsBar, 'function',
      'mkHeartsBar 入 mode-kit 家族(UI 稿 §7.1 A 案伴生; 红期缺席=干净断言红)');
  const saveB = globalThis.btnIcon;
  globalThis.btnIcon = (n) => 'btn:' + n;
  try {
    const doc = mkTagDoc();
    const bar = ModeKit.mkHeartsBar({doc, mount: doc.body});
    bar.update(28, 30); /* 14 满 + 1 熄: 尾格退场 */
    const cells = collect(bar.root, 'heart-cell');
    assert.ok(cells[14].classList.contains('off'), 'hp 28 → 第 15 格挂 off 类(扣血右端先空)');
    assert.ok(heartSrcOf(cells[14]).indexOf('btn:heart') >= 0 && heartSrcOf(cells[14]).indexOf('heart_half') < 0,
        '熄灭格 src=满心图零换图(三态只两张画: 熄影走 CSS opacity, .off 同气泡条语言)');
  } finally {
    globalThis.btnIcon = saveB;
  }
});

test('T-H05b 签名节流: 签名=hpCeil — 同 hpCeil 连喂零 DOM 写 · 跨档才重画(UI 稿 §7.1; mkHungerBar/mkArmorBar 先例)', () => {
  assert.strictEqual(typeof ModeKit.mkHeartsBar, 'function',
      'mkHeartsBar 入 mode-kit 家族(UI 稿 §7.1 A 案伴生; 红期缺席=干净断言红)');
  const saveB = globalThis.btnIcon;
  globalThis.btnIcon = (n) => 'btn:' + n;
  try {
    const doc = mkTagDoc();
    const bar = ModeKit.mkHeartsBar({doc, mount: doc.body});
    bar.update(29, 30);
    const snapOps = () => collect(bar.root, 'heart-cell')
        .map((c) => c.__classOps.add + ':' + c.__classOps.remove)
        .concat([bar.root.__classOps.add + ':' + bar.root.__classOps.remove]).join(',');
    const m1 = heartMatrix(bar);
    const s1 = snapOps();
    bar.update(28.6, 30); /* ceil 28.6 = 29 → 同 hpCeil 同签名(受伤小数帧零成本) */
    assert.strictEqual(heartMatrix(bar), m1, '同 hpCeil 渲染面不变(1HP 向上取整的同档抖动帧零重画)');
    assert.strictEqual(snapOps(), s1, '同签名零 DOM 写(每帧喂点零成本, 跨整半档才重画)');
    bar.update(28, 30);
    assert.strictEqual(heartMatrix(bar), 'ffffffffffffffx', '跨档(29→28)重画: 半心退场空位出现(右端先空)');
  } finally {
    globalThis.btnIcon = saveB;
  }
});

test('T-H05b 低血抖动: hp≤4 → 根类 hp-low 挂上(剧烈抖动) · >4 摘除 · 与饥饿条状态类互不串(research §8.1 ≤4HP violently)', () => {
  assert.strictEqual(typeof ModeKit.mkHeartsBar, 'function',
      'mkHeartsBar 入 mode-kit 家族(UI 稿 §7.1 A 案伴生; 红期缺席=干净断言红)');
  const doc = mkTagDoc();
  const bar = ModeKit.mkHeartsBar({doc, mount: doc.body});
  bar.update(30, 30);
  assert.ok(!bar.root.classList.contains('hp-low'), '满血: 零抖动类');
  bar.update(4, 30);
  assert.ok(bar.root.classList.contains('hp-low'), 'hp 4(=2 心) → hp-low 挂上(边界含: ≤4 剧烈抖动, Health 页原文)');
  bar.update(3.5, 30);
  assert.ok(bar.root.classList.contains('hp-low'), 'hp 3.5 → hp-low 保持(向上取整 4 仍 ≤4)');
  bar.update(5, 30);
  assert.ok(!bar.root.classList.contains('hp-low'), 'hp 5 → hp-low 摘除(>4, 喂点每帧重判无自有计时器)');
  /* 互不串: 心条抖动类与饥饿条两类全离(同屏双条, 类面各归其主) */
  const hbar = ModeKit.mkHungerBar({doc, mount: doc.body});
  bar.update(2, 30);
  hbar.update(20, 5);
  assert.ok(bar.root.classList.contains('hp-low') && !hbar.root.classList.contains('hp-low'),
      'hp-low 只挂心条(饥饿条满喂不得沾抖动类)');
  hbar.update(10, 0);
  const hungerShake = hbar.root.classList.contains('sat-empty');
  const heartsClean = !bar.root.classList.contains('sat-empty') && !bar.root.classList.contains('hunger-low');
  assert.ok(hungerShake && heartsClean,
      'sat-empty/hunger-low 只挂饥饿条(心条零沾)——两根条类面互不串');
});

test('T-H05b 低核档: lowcore 注入 → 根类 lowcore(抖动降频不降形) · 缺省不挂(照 T-H05 口径, UI 稿 §6 + 派单低核档)', () => {
  assert.strictEqual(typeof ModeKit.mkHeartsBar, 'function',
      'mkHeartsBar 入 mode-kit 家族(UI 稿 §7.1 A 案伴生; 红期缺席=干净断言红)');
  const doc = mkTagDoc();
  const low = ModeKit.mkHeartsBar({doc, mount: doc.body, lowcore: true});
  assert.ok(low.root.classList.contains('lowcore'), 'lowcore:true → 根类 lowcore(CSS 覆盖段挂点)');
  low.update(2, 30);
  assert.ok(low.root.classList.contains('hp-low'), '降档不降形: ≤4HP 抖动类照挂');
  assert.strictEqual(heartMatrix(low), 'fxxxxxxxxxxxxxx', '降档不改形: 值映射与全量档逐字一致');
  const std = ModeKit.mkHeartsBar({doc, mount: doc.body});
  std.update(2, 30);
  assert.ok(!std.root.classList.contains('lowcore'), '缺省零 lowcore 类(桌面/常规触屏全量动效)');
});

test('T-H05b dispose 收口: root 离树 · 重复 dispose 容错(advHungerBar 同款生命周期)', () => {
  assert.strictEqual(typeof ModeKit.mkHeartsBar, 'function',
      'mkHeartsBar 入 mode-kit 家族(UI 稿 §7.1 A 案伴生; 红期缺席=干净断言红)');
  const doc = mkTagDoc();
  const bar = ModeKit.mkHeartsBar({doc, mount: doc.body});
  assert.strictEqual(bar.root.parentNode, doc.body, '前置: 已挂载');
  bar.dispose();
  assert.strictEqual(bar.root.parentNode, null, 'dispose 摘除离树(advBubbles/advHungerBar 同款)');
  assert.doesNotThrow(() => bar.dispose(), '重复 dispose 容错(守卫式收口, 重进重建路径)');
});

test('T-H05b 防御式解析: btnIcon 工坊缺位 — 构造与 update 零炸(F8 加载序, mkHungerBar 同款契约)', () => {
  assert.strictEqual(typeof ModeKit.mkHeartsBar, 'function',
      'mkHeartsBar 入 mode-kit 家族(UI 稿 §7.1 A 案伴生; 红期缺席=干净断言红)');
  const saveB = globalThis.btnIcon;
  delete globalThis.btnIcon; /* button-icons.js 加载序在 mode-kit 之后(F8): Node 装具口径同款 */
  try {
    const doc = mkTagDoc();
    const bar = ModeKit.mkHeartsBar({doc}); /* 缺 mount: 缺省挂 doc.body */
    assert.strictEqual(bar.root.parentNode, doc.body, '缺省 mount=doc.body(advBubbles 同款挂法)');
    assert.doesNotThrow(() => bar.update(30, 30), '工坊缺位 update 零炸(调用期 typeof 防御式解析)');
    assert.doesNotThrow(() => bar.update(0, 30), '熄灭态路径同防(工坊后置加载的 Node 装具口径)');
    assert.strictEqual(collect(bar.root, 'heart-cell').length, 15, '工坊缺位: 十五格骨架照常成立');
  } finally {
    globalThis.btnIcon = saveB;
  }
});

test('T-H05b css 类面: .pairbar/.healthbar 族选择器与 heart-shake 关键帧在位 + 抖动类互不串选择器门(类名硬契约, UI 稿 §3.2/§3.5/§6)', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'style.css'), 'utf8');
  /* 规则块提取: 全部匹配选择器的声明拼接(逗号选择器任一段命中即算, T-H05 同款) */
  const ruleOf = (sel) => {
    let out = '';
    const re = /([^{}]+)\{([^{}]*)\}/g;
    let m;
    while ((m = re.exec(css)) !== null) {
      if (m[1].split(',').some((s) => s.trim() === sel)) out += m[2];
    }
    return out;
  };
  const sels = ['.pairbar', '.healthbar', '.healthbar img', '.healthbar img.off',
    '.healthbar.hp-low', '.healthbar.lowcore.hp-low',
    'body.adv-dim-town .pairbar', 'body.adv-dim-town.town-dialog-open .pairbar'];
  for (const sel of sels) {
    assert.ok(ruleOf(sel).length > 0, 'style.css 缺 ' + sel + ' 规则块(UI 稿硬契约: 类名/选择器照稿)');
  }
  assert.ok(css.indexOf('@keyframes heart-shake') >= 0,
      'keyframes heart-shake 在位(≤4HP 剧烈抖动, research §8.1 + 派单增补; 类名红报告 §3 钉名)');
  /* 互不串选择器门: 心条抖动类不得挂饥饿条根, 饱和/脉冲类不得挂心条根 */
  const cross = [];
  {
    const re = /([^{}]+)\{[^{}]*\}/g;
    let m;
    while ((m = re.exec(css)) !== null) {
      for (const piece of m[1].split(',')) {
        const s = piece.trim();
        if (/\.hungerbar/.test(s) && /hp-low/.test(s)) cross.push(s);
        if (/\.healthbar/.test(s) && /(sat-empty|hunger-low)/.test(s)) cross.push(s);
      }
    }
  }
  assert.strictEqual(cross.length, 0,
      '抖动类只归心条·饱和/脉冲类只归饥饿条(选择器互不串门——双条同屏类面各归其主)' + ' 实 ' + cross.length);
});

/* ============ T-W6a C9: editHit 细件放置解析(§8.2 adapter 一) ============
   手持细件时先 resolvePlace(hit, id, yaw, getBlock, {blocks: BLOCKS, …opts})
   再过不埋玩家、写最终 id; 签名加第四参 opts {yaw, playerPos?, touch?}(可选,
   既有三参调用零改动)。红相: 同材质下半砖顶面本格叠整块、楼梯 id 随 yaw、
   整块顶面上格下半砖、目标非空拒、不埋玩家过 resolved 格。 */

test('C9-2 editHit 细件解析(红): 同材质下半砖顶面本格叠整块 id 85(现码落上格写 83); ' +
    '楼梯 id 随 yaw(0 北 89, −π/2 东 90); 整块顶面上格下半砖; 目标非空拒; 不埋玩家守', () => {
  const saved = {
    BLOCKS: globalThis.BLOCKS, getBlock: globalThis.getBlock,
    editBlock: globalThis.editBlock, collidesAtPlayer: globalThis.collidesAtPlayer,
  };
  const FB = [];
  FB[1] = {name: '石头', solid: true}; /* 整块参照 */
  FB[83] = {name: '木板半砖', shape: 'slab', parent: 6};
  FB[84] = {name: '木板半砖上', shape: 'slabTop', parent: 6};
  FB[85] = {name: '木板半砖双层', parent: 6};
  FB[89] = {name: '木楼梯北', shape: 'stairs', facing: 0, parent: 6};
  FB[90] = {name: '木楼梯东', shape: 'stairs', facing: 1, parent: 6};
  FB[97] = {name: '木栅栏', shape: 'fence', parent: 6};
  globalThis.BLOCKS = FB;
  globalThis.getBlock = (x, y, z) =>
      (x === 6 && y === 7 && z === 8) ? hitCellId : (x === 6 && y === 8 && z === 8) ? upCellId : 0;
  const edits = [];
  globalThis.editBlock = (x, y, z, id) => {
    edits.push([x, y, z, id]);
    return [];
  };
  globalThis.collidesAtPlayer = () => false;
  let hitCellId = 1; /* 命中格内容(逐案改) */
  let upCellId = 0; /* 上格内容(目标非空案用) */
  const hitTop = {x: 6, y: 7, z: 8, nx: 0, ny: 1, nz: 0, px: 6.5, py: 8, pz: 8.5};
  try {
    const bad = [];
    /* ① 整块顶面 → 上一格下半砖(现码同口径, 随 C9 钉死) */
    let r = ModeKit.editHit(2, hitTop, () => 83, {yaw: 0});
    if (!r || r.x !== 6 || r.y !== 8 || r.z !== 8 || r.id !== 83) {
      bad.push('顶面上格下半砖 得 ' + JSON.stringify(r));
    }
    /* ② 同材质下半砖顶面 → 本格叠整块 85(红: 现码落上格写基准 83) */
    hitCellId = 83;
    edits.length = 0;
    r = ModeKit.editHit(2, {x: 6, y: 7, z: 8, nx: 0, ny: 1, nz: 0, px: 6.5, py: 7.5, pz: 8.5},
        () => 83, {yaw: 0});
    if (!r || r.x !== 6 || r.y !== 7 || r.z !== 8 || r.id !== 85) {
      bad.push('同材质叠整块 得 ' + JSON.stringify(r) + '(want {6,7,8,85})');
    }
    if (JSON.stringify(edits) !== JSON.stringify([[6, 7, 8, 85]])) {
      bad.push('叠整块写格 ' + JSON.stringify(edits) + '(want 恰一记 85)');
    }
    /* ③ 楼梯 id 随 yaw: 0 → 89(现码同), −π/2 → 90(红: 现码恒 89) */
    hitCellId = 1;
    r = ModeKit.editHit(2, hitTop, () => 89, {yaw: 0});
    if (!r || r.id !== 89) bad.push('楼梯 yaw0 得 ' + JSON.stringify(r));
    r = ModeKit.editHit(2, hitTop, () => 89, {yaw: -Math.PI / 2});
    if (!r || r.id !== 90) bad.push('楼梯 yaw 东 得 ' + JSON.stringify(r) + '(want id 90)');
    /* ④ 目标非空 → null(守) */
    upCellId = 1;
    r = ModeKit.editHit(2, hitTop, () => 83, {yaw: 0});
    if (r !== null) bad.push('目标非空 得 ' + JSON.stringify(r) + '(want null)');
    upCellId = 0;
    /* ⑤ 不埋玩家: resolved 格撞人物 → null(守, 过 final id 与 resolved 格) */
    globalThis.collidesAtPlayer = (x, y, z) => (x === 6 && y === 8 && z === 8);
    r = ModeKit.editHit(2, hitTop, () => 83, {yaw: 0});
    if (r !== null) bad.push('不埋玩家 得 ' + JSON.stringify(r) + '(want null)');
    assert.strictEqual(bad.length, 0, 'editHit 细件解析违例(红因: 现码无 resolvePlace 接线, ' +
        'px/py/pz 与 opts 被忽略): ' + bad.join('; ') + ' 实 ' + bad.length);
  } finally {
    for (const k of Object.keys(saved)) {
      if (saved[k] === undefined) delete globalThis[k]; else globalThis[k] = saved[k];
    }
  }
});

test('editHit / mkHoldMine 绝对基岩保护: y===0 或目标块为 B_BEDROCK 均不可挖(单击提示+长按静默跳过)', () => {
  const saved = {
    B_BEDROCK: globalThis.B_BEDROCK, getBlock: globalThis.getBlock,
    editBlock: globalThis.editBlock, showToast: globalThis.showToast,
    CameraRig: globalThis.CameraRig, raycastVoxel: globalThis.raycastVoxel,
    camera: globalThis.camera, PLAYER: globalThis.PLAYER,
  };
  globalThis.B_BEDROCK = 102;
  const edits = [];
  const toasts = [];
  globalThis.editBlock = (x, y, z, id) => {
    edits.push([x, y, z, id]); return [];
  };
  globalThis.showToast = (msg) => toasts.push(msg);
  globalThis.getBlock = (x, y, z) => (y === 0 || (x === 5 && y === 3 && z === 5)) ? 102 : 3;
  try {
    assert.strictEqual(ModeKit.editHit(0, {x: 1, y: 0, z: 1, nx: 0, ny: 1, nz: 0}), null, 'y=0 不可挖');
    assert.strictEqual(ModeKit.editHit(0, {x: 5, y: 3, z: 5, nx: 0, ny: 1, nz: 0}), null, 'B_BEDROCK 身份不可挖');
    assert.strictEqual(edits.length, 0, '基岩/底层拒挖零编辑');
    assert.deepStrictEqual(toasts, ['🪨 底层基岩挖不动哦', '🪨 底层基岩挖不动哦'], '两次拒挖均给儿童提示');
    const ok = ModeKit.editHit(0, {x: 5, y: 4, z: 5, nx: 0, ny: 1, nz: 0});
    assert.ok(ok && ok.y === 4 && ok.id === 0, '普通石块照常可挖');
    /* mkHoldMine: 长按连挖对 y=0 与 B_BEDROCK 均静默跳过, 普通块照常触发 */
    const fired = [];
    let aimHit = {x: 5, y: 3, z: 5, nx: 0, ny: 1, nz: 0};
    globalThis.CameraRig = {aim: () => ({origin: [0, 0, 0], dir: [0, -1, 0]})};
    globalThis.camera = {};
    globalThis.PLAYER = {reach: 6};
    globalThis.raycastVoxel = () => aimHit;
    const hm = ModeKit.mkHoldMine((h) => fired.push(h));
    hm.hold(true);
    hm.step(0.3); /* 命中 y=3 基岩 */
    aimHit = {x: 1, y: 0, z: 1, nx: 0, ny: 1, nz: 0};
    hm.step(0.3); /* 命中 y=0 底层 */
    assert.strictEqual(fired.length, 0, '长按连挖跳过 y=0 与 B_BEDROCK');
    aimHit = {x: 5, y: 4, z: 5, nx: 0, ny: 1, nz: 0};
    hm.step(0.3); /* 命中普通块 */
    assert.strictEqual(fired.length, 1, '长按连挖普通块照常触发');
  } finally {
    for (const k of Object.keys(saved)) {
      if (saved[k] === undefined) delete globalThis[k]; else globalThis[k] = saved[k];
    }
  }
});
