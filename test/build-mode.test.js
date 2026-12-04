'use strict';
/* 建造模式 (js/modes/build.js) 单测 — node --test (零依赖)
   运行: node --test test/build-mode.test.js
   装载器走 boot.test.js 的全链先例: index.html 真实脚本序在共享 vm
   context 依序装载(THREE/document 全放行桩, voxel/scene-kit 是真件),
   build.js 顶层 mkHotbar/mkHeldSync 等经 mode-kit 真件消费 mkAny 桩 DOM。
   本文件起于 world-tuning T-W12(缺陷修复票): 野树散布判据
   hashRand > 0.988 因 hashRand 输出域截断 [0, 0.5) 恒假 — 建造模式
   全图零野树(docs/world-tuning-tickets.md T-W12, 值域普查 ①)。
   修后应然: house 场景草原(保护区外)有树 — 树干 id 5 且干高 ≥4
   (SceneKit.tree 缺省干高口径恒 {4,5}, 4 连续干格列=树干特征,
   区分 2~3 格高的家具柱)。树数是坐标哈希的确定值, 断言取保守下限。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

/* 全放行桩(boot.test.js 同款): 任意属性/调用/构造返回自身 */
function mkAny() {
  const f = function() {
    return any;
  };
  const any = new Proxy(f, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => '{}';
      if (k === Symbol.iterator) {
        return function() {
          return {next: () => ({done: true, value: any})};
        };
      }
      return any;
    },
    set() {
      return true;
    },
    apply() {
      return any;
    },
    construct() {
      return any;
    },
    has() {
      return true;
    },
  });
  return any;
}

/* 引导一次(boot.test.js 同款装具): index.html 脚本序共享 vm context */
let CACHED = null;
function bootBuild() {
  if (CACHED) return CACHED;
  const ROOT = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const srcs = [...html.matchAll(/<script src="([^"]+)"[^>]*><\/script>/g)]
      .map((m) => m[1]).filter((s) => !s.startsWith('lib/'));
  const mem = new Map();
  const sandbox = {
    console: {log() {}, warn() {}, error() {}},
    performance: {now: () => 0},
    requestAnimationFrame() {},
    fetch: () => Promise.resolve({ok: true, json: () => Promise.resolve({})}),
    setTimeout, clearTimeout, setInterval, clearInterval,
    localStorage: {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, String(v)),
      removeItem: (k) => mem.delete(k),
    },
    THREE: mkAny(), document: mkAny(), navigator: {maxTouchPoints: 0},
    location: {search: '?wtSize=160', protocol: 'file:'}, /* W4-00 钉回归基线档 */ innerWidth: 1280, innerHeight: 720,
    devicePixelRatio: 1, addEventListener() {},
  };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);
  for (const src of srcs) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, src), 'utf8'), ctx,
        {filename: src});
  }
  CACHED = ctx;
  return ctx;
}

/* worldCells 尺寸与格子读数摊平进宿主域(conventions §7.1 铁律 1) */
function loadWorld(ctx) {
  const snap = vm.runInContext(
      '({cells: Array.from(worldCells), w: WORLD_W, d: WORLD_D, h: WORLD_H})',
      ctx);
  const at = (x, y, z) => snap.cells[((y * snap.d) + z) * snap.w + x];
  return {snap, at};
}

test('建造模式野树(T-W12 ①): house 场景草原有树 — 保护区外树干列成片', () => {
  const ctx = bootBuild();
  vm.runInContext(
      'BUILD_SCENES.find((s) => s.id === \'house\').build()', ctx);
  const {at} = loadWorld(ctx);
  /* 野树判据区: buildGrassField(20, 52, 54, 74, 72) 保护区矩形外。
     树干特征: 同列 (x,z) 上 y=21 起连续 ≥4 格 id 5(SceneKit.tree
     缺省干高 4~5; 家具柱/床头柜柱高 ≤3, 不会误入)。 */
  const PROT = {x1: 52, z1: 54, x2: 74, z2: 72};
  const isProtected = (x, z) =>
    x >= PROT.x1 && x <= PROT.x2 && z >= PROT.z1 && z <= PROT.z2;
  const isTrunk = (x, z) => {
    for (let i = 0; i < 4; i++) {
      if (at(x, 21 + i, z) !== 5) return false;
    }
    return true;
  };
  let trunks = 0;
  for (let x = 0; x < 160; x++) {
    for (let z = 0; z < 160; z++) {
      if (isProtected(x, z)) continue;
      if (isTrunk(x, z)) trunks++;
    }
  }
  assert.ok(trunks >= 5,
      'house 场景草原应有野树(树干列 ≥5): 实测 ' + trunks +
      ' — T-W12 ① 修后应然, 现状恒假零野树');
});

/* ============ 建造调色板加细件五物品(T-W6b · U1 定稿 §7.6) ============ */

/* §7.6: 建造模式调色板加五种细件物品, 排在与母方块相邻的位置——现状 22 项
   (build.js:13 BUILD_PALETTE)→ 27 项; 2026-12 用户票再入 TNT 于第 3 格 →
   28 项(木板族五键被 TNT 推后一格, 邻位断言相应 +1)。字符串槽=物品槽: 细件
   五键映射为 {item: id}(既有铁锹哨兵 'shovel'→{item:'shovel_iron'} 的特判
   不得再并掉新物品槽); 数据面经 vm 域 JSON.stringify 出原语字符串, 宿主侧
   parse 摊平 (conventions §7.1 铁律 1/4)。 */
const DB_FIVE_ITEMS = ['slab_planks', 'slab_cobble', 'stairs_planks', 'stairs_cobble', 'fence_planks'];

test('建造调色板(T-W6b §7.6): 细件五物品入列; TNT 第 3 格后为 28 项; 字符串槽映射为物品槽', () => {
  const ctx = bootBuild();
  const snap = JSON.parse(vm.runInContext(
      'JSON.stringify({pal: BUILD_PALETTE,' +
      ' slots: buildHb.items.map((s) => (s.block !== undefined ? {block: s.block} : {item: s.item}))})',
      ctx));
  for (const id of DB_FIVE_ITEMS) {
    assert.ok(snap.pal.includes(id), '调色板应含细件物品 ' + id);
  }
  assert.strictEqual(snap.pal.length, 28, '27 项 + 第 3 格 TNT(2026-12 用户票) = 28 项');
  for (const id of DB_FIVE_ITEMS) {
    const i = snap.pal.indexOf(id);
    assert.ok(i >= 0, '前置: ' + id + ' 在列');
    assert.deepStrictEqual(snap.slots[i], {item: id},
        id + ' 槽映射为物品槽(字符串槽不得再并入铁锹哨兵 {item:shovel_iron})');
  }
});

test('建造调色板(T-W6b §7.6+TNT 票): 五件紧随母方块(圆石族随 4; 木板族随 6 但被第 3 格 TNT 推后一格)', () => {
  const ctx = bootBuild();
  const pal = JSON.parse(vm.runInContext('JSON.stringify(BUILD_PALETTE)', ctx));
  const idx = (v) => pal.indexOf(v);
  assert.ok(idx(6) >= 0 && idx(4) >= 0, '前置: 母方块木板(6)/圆石(4)在列');
  assert.strictEqual(idx('slab_planks'), idx(6) + 2, '木板半砖紧随木板(TNT 占第 3 格推后一格)');
  assert.strictEqual(idx('stairs_planks'), idx(6) + 3, '木板楼梯紧随其后');
  assert.strictEqual(idx('fence_planks'), idx(6) + 4, '木板栅栏紧随其后');
  assert.strictEqual(idx('slab_cobble'), idx(4) + 1, '圆石半砖紧随圆石');
  assert.strictEqual(idx('stairs_cobble'), idx(4) + 2, '圆石楼梯紧随其后');
});

test('建造调色板 TNT(2026-12 用户票): 第 3 格 = TNT 方块槽(数字槽直放)', () => {
  const ctx = bootBuild();
  const snap = JSON.parse(vm.runInContext(
      'JSON.stringify({pal: BUILD_PALETTE, tnt: B_TNT,' +
      ' slot: (() => { const s = buildHb.items[2];' +
      '   return s.block !== undefined ? {block: s.block} : {item: s.item}; })()})',
      ctx));
  assert.strictEqual(snap.pal.length, 28, '前置: 28 项');
  assert.strictEqual(snap.pal[2], snap.tnt, '第 3 格 = TNT(用户票: 放在第三个栏位)');
  assert.deepStrictEqual(snap.slot, {block: snap.tnt}, 'TNT 槽映射为方块槽');
});

test('建造调色板手持同步(T-W6b §7.6+DB-I8): 选细件槽 isBlock/ itemId 解析放置 id, 哨兵槽语义不动', () => {
  const ctx = bootBuild();
  /* 端到端(tracer): 调色板选中细件物品槽 → 手持感知五件套按放置型物品解析
     (itemId=放置块 id 83; isBlock=true → 主动作键=放置、editHit 出细件落点),
     铁锹哨兵槽语义零变化(哨兵判定藏 kit, 消费方只见三纯问题)。 */
  const sel = JSON.parse(vm.runInContext(
      'JSON.stringify((() => {' +
      '  const at = (v) => BUILD_PALETTE.indexOf(v);' +
      '  const probe = (i) => { buildHb.select(i);' +
      '    return {id: BUILD_PALETTE[i], block: buildHeld.isBlock(),' +
      '      place: buildHeld.itemId()}; };' +
      '  return {slab: probe(at(\'slab_planks\')),' +
      '    fence: probe(at(\'fence_planks\')),' +
      '    shovel: probe(0)};' +
      '})())', ctx));
  assert.strictEqual(sel.slab.block, true, '细件物品槽=可放置(放置型物品)');
  assert.strictEqual(sel.slab.place, 83, '木板半砖槽 itemId=放置块 B_SLAB_PLANKS(83)');
  assert.strictEqual(sel.fence.block, true, '栅栏槽可放置');
  assert.strictEqual(sel.fence.place, 97, '栅栏槽 itemId=B_FENCE_PLANKS(97)');
  assert.strictEqual(sel.shovel.block, false, '铁锹哨兵槽=不可放置(哨兵语义零变化)');
  assert.strictEqual(sel.shovel.place, null, '哨兵槽 itemId=null(铁锹物品映射不外泄)');
});

/* ============ TNT 链(2026-12 用户票): 第 3 格放置 → 点击点燃 → 爆炸 ============ */

/* 装场近似 buildLoadScene 的纯数据段(场景 build + 当前桶换装 journal): 不走
   spawn/铺满管线(THREE 桩域不可达部分), 爆炸行为链只需要世界格子与账本桶。 */
function bootHouse(ctx) {
  vm.runInContext(
      'buildSceneId = \'house\';' +
      'buildEdits[\'house\'] = new Map();' +
      'buildJournal.edits = buildEdits[\'house\'];' +
      'BUILD_SCENES.find((s) => s.id === \'house\').build()', ctx);
}

test('建造 TNT 行为链①: 点击点燃(不挖不爆) → 引信到点爆炸(弹坑+级联记账)', () => {
  const ctx = bootBuild();
  bootHouse(ctx);
  /* 空中场 y30: 场景家具/野树(冠顶 ≈y26)不可达; (30,*,30) 在 house 保护区
     (x52..74/z54..72) 外但远离房体(x55..71), 邻块手工摆装可控。 */
  vm.runInContext(
      'setBlockRaw(30, 30, 30, B_TNT); setBlockRaw(31, 30, 30, 4);' +
      'setBlockRaw(40, 30, 40, 4);', ctx);
  vm.runInContext('BuildMode.onMouse(0, {x: 30, y: 30, z: 30, nx: 0, ny: 1, nz: 0})', ctx);
  const mid = vm.runInContext(
      '({cell: getBlock(30, 30, 30), fuses: buildFuses.length,' +
      ' far: getBlock(40, 30, 40)})', ctx);
  assert.strictEqual(mid.cell, 20, '点击点燃: TNT 还在(不落挖掘链)');
  assert.strictEqual(mid.fuses, 1, '引信已登记');
  assert.strictEqual(mid.far, 4, '前置: 半径外参照块在');
  for (let i = 0; i < 20; i++) vm.runInContext('BuildMode.update(0.1)', ctx); /* 2s > 引信 1.5s */
  const end = vm.runInContext(
      '({src: getBlock(30, 30, 30), near: getBlock(31, 30, 30),' +
      ' far: getBlock(40, 30, 40),' +
      ' markSrc: buildEdits[\'house\'].get(\'30,30,30\'),' +
      ' markNear: buildEdits[\'house\'].get(\'31,30,30\')})', ctx);
  assert.strictEqual(end.src, 0, '引信到点: 源块清除');
  assert.strictEqual(end.near, 0, '半径内邻块破坏(d=1 < 3.5)');
  assert.strictEqual(end.far, 4, '半径外参照块无伤(d≈14 > 3.5)');
  assert.strictEqual(end.markSrc, 0, '源块入账本(爆炸也是玩家改动, 重进保留弹坑)');
  assert.strictEqual(end.markNear, 0, '邻块入账本');
});

test('建造 TNT 行为链②: 圈内 TNT 链式点燃 — 第一波不破坏圈内 TNT, 第二波引信后清', () => {
  const ctx = bootBuild();
  bootHouse(ctx);
  vm.runInContext(
      'setBlockRaw(30, 30, 30, B_TNT); setBlockRaw(33, 30, 30, B_TNT);', ctx);
  vm.runInContext('BuildMode.onMouse(0, {x: 30, y: 30, z: 30, nx: 0, ny: 1, nz: 0})', ctx);
  for (let i = 0; i < 16; i++) vm.runInContext('BuildMode.update(0.1)', ctx); /* 1.6s: 第一波到点 */
  const mid = vm.runInContext(
      '({a: getBlock(30, 30, 30), b: getBlock(33, 30, 30), fuses: buildFuses.length})', ctx);
  assert.strictEqual(mid.a, 0, '被点源块已爆');
  assert.strictEqual(mid.b, 20, '圈内 TNT 链式点燃(不随第一波破坏)');
  assert.strictEqual(mid.fuses, 1, '第二波引信在烧');
  for (let i = 0; i < 16; i++) vm.runInContext('BuildMode.update(0.1)', ctx); /* 再 1.6s */
  assert.strictEqual(vm.runInContext('getBlock(33, 30, 30)', ctx), 0, '链式 TNT 第二波到点起爆');
});

test('建造 TNT 行为链③: 空气/水免疫(hard 缺失判据) + 非命中点击照常挖掘(回归)', () => {
  const ctx = bootBuild();
  bootHouse(ctx);
  vm.runInContext(
      'setBlockRaw(30, 30, 30, B_TNT); setBlockRaw(30, 30, 29, B_WATER);' +
      'setBlockRaw(32, 30, 30, 4);', ctx);
  vm.runInContext('BuildMode.onMouse(0, {x: 30, y: 30, z: 30, nx: 0, ny: 1, nz: 0})', ctx);
  for (let i = 0; i < 20; i++) vm.runInContext('BuildMode.update(0.1)', ctx);
  const end = vm.runInContext(
      '({water: getBlock(30, 30, 29), fuses: buildFuses.length,' +
      ' stone: getBlock(32, 30, 30)})', ctx);
  assert.strictEqual(end.water, 24, '水在爆炸圈内不破坏(hard 缺失=免疫)');
  assert.strictEqual(end.fuses, 0, '引信清空');
  /* 回归: 非命中 TNT 的点击走既有 editHit 挖掘路径, 引信不误登记 */
  vm.runInContext('BuildMode.onMouse(0, {x: 32, y: 30, z: 30, nx: 0, ny: 1, nz: 0})', ctx);
  const dig = vm.runInContext(
      '({stone: getBlock(32, 30, 30), fuses: buildFuses.length})', ctx);
  assert.strictEqual(dig.stone, 0, '普通块点击照常挖(立即移除)');
  assert.strictEqual(dig.fuses, 0, '普通挖掘不登记引信');
});

test('建造 TNT 行为链④: 左键点燃(同格重复不叠加); 右键=照常摆放不点燃(用户票改口); 引信复位清场', () => {
  const ctx = bootBuild();
  bootHouse(ctx);
  vm.runInContext('setBlockRaw(30, 30, 30, B_TNT)', ctx);
  vm.runInContext('BuildMode.onMouse(0, {x: 30, y: 30, z: 30, nx: 0, ny: 1, nz: 0})', ctx);
  assert.strictEqual(vm.runInContext('buildFuses.length', ctx), 1, '左键点燃登记引信');
  vm.runInContext('BuildMode.onMouse(0, {x: 30, y: 30, z: 30, nx: 0, ny: 1, nz: 0})', ctx);
  assert.strictEqual(vm.runInContext('buildFuses.length', ctx), 1,
      '同格重复点击不叠加引信');
  /* 右键(触屏轻点同路) = 摆放键, 不触发 TNT: 选中 TNT 槽贴 TNT 面放置 */
  vm.runInContext('buildHb.select(2)', ctx);
  vm.runInContext('BuildMode.onMouse(2, {x: 30, y: 30, z: 30, nx: 1, ny: 0, nz: 0})', ctx);
  const right = vm.runInContext(
      '({placed: getBlock(31, 30, 30), fuses: buildFuses.length,' +
      ' src: getBlock(30, 30, 30)})', ctx);
  assert.strictEqual(right.placed, 20, '右键照常摆放(贴 TNT 面放置成功)');
  assert.strictEqual(right.fuses, 1, '右键不点燃(2026-12 用户票: 左键点燃/右键摆放)');
  assert.strictEqual(right.src, 20, '被点击的 TNT 原块无恙');
  vm.runInContext('buildTntReset()', ctx);
  assert.strictEqual(vm.runInContext('buildFuses.length', ctx), 0,
      '引信复位清场(换场景 buildLoadScene/重置/模式 cleanup 三处接线同一入口)');
});
