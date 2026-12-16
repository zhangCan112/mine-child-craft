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
const {mkEl} = require('./helpers/fake-dom.js'); /* 假 DOM 工厂唯一来源(conventions §7.2) */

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

test('建造 TNT 行为链②: 聚叠爆(威力叠加) — 圈内 TNT 并入同一次爆炸, 半径随簇增长', () => {
  const ctx = bootBuild();
  bootHouse(ctx);
  /* 双簇几何: 源(30,30,30) + 同伴(33,30,30)(d=3, 首轮扫描圈 3.5 内并入,
     n=2 → 半径 4.75)。石块 A(30,30,34) d=4: 单簇 3.5 够不着、双簇够得着
     (证明叠加); 石块 B(30,30,39) d=9: 双簇外无伤(证明叠加有界)。 */
  vm.runInContext(
      'setBlockRaw(30, 30, 30, B_TNT); setBlockRaw(33, 30, 30, B_TNT);' +
      'setBlockRaw(30, 30, 34, 4); setBlockRaw(30, 30, 39, 4);', ctx);
  vm.runInContext('BuildMode.onMouse(0, {x: 30, y: 30, z: 30, nx: 0, ny: 1, nz: 0})', ctx);
  for (let i = 0; i < 16; i++) vm.runInContext('BuildMode.update(0.1)', ctx); /* 1.6s: 引信到点 */
  const mid = vm.runInContext(
      '({a: getBlock(30, 30, 30), b: getBlock(33, 30, 30),' +
      ' inner: getBlock(30, 30, 34), outer: getBlock(30, 30, 39),' +
      ' fuses: buildFuses.length})', ctx);
  assert.strictEqual(mid.a, 0, '被点源块已爆');
  assert.strictEqual(mid.b, 0, '圈内 TNT 并入同一次爆炸(不再各自接力起第二波)');
  assert.strictEqual(mid.inner, 0, '半径随簇叠加: d=4 在双簇半径 4.75 内被毁(单簇 3.5 够不着)');
  assert.strictEqual(mid.outer, 4, '叠加有界: d=9 在双簇半径外无伤');
  assert.strictEqual(mid.fuses, 0, '无第二波引信(一次结算)');
});

test('建造 TNT 行为链⑤: 长条依次引爆 — 核心簇只吞基础半径内同伴, 圈内其余链式接力, 不会一口吞全条', () => {
  const ctx = bootBuild();
  bootHouse(ctx);
  /* 触碰长条 x=30..39(10 块): 首爆核心簇只吞 x30..33(基础半径 3.5 内 4 块,
     n=4 → R 7.25), 圈内 x34..37 链式点燃(还在, 各带引信), x38..39 圈外不动;
     第二波 x34 起爆吞 34..37 并接力 38..39, 第三波清尾——一节节炸过去。 */
  for (let i = 0; i < 10; i++) {
    vm.runInContext('setBlockRaw(' + (30 + i) + ', 30, 30, B_TNT)', ctx);
  }
  vm.runInContext('setBlockRaw(48, 30, 30, 4); setBlockRaw(49, 30, 30, 4);', ctx);
  vm.runInContext('BuildMode.onMouse(0, {x: 30, y: 30, z: 30, nx: 0, ny: 1, nz: 0})', ctx);
  for (let i = 0; i < 16; i++) vm.runInContext('BuildMode.update(0.1)', ctx); /* 1.6s: 第一波 */
  const mid = vm.runInContext(
      '({gone: [30,31,32,33].map((x) => getBlock(x, 30, 30)),' +
      ' fused: [34,35,36,37].map((x) => getBlock(x, 30, 30)),' +
      ' rest: [38,39].map((x) => getBlock(x, 30, 30)),' +
      ' far: [48,49].map((x) => getBlock(x, 30, 30)),' +
      ' fuses: buildFuses.length})', ctx);
  assert.ok(mid.gone.every((v) => v === 0), '首爆吞基础半径内 4 块(30..33)');
  assert.ok(mid.fused.every((v) => v === 20), '圈内其余 TNT 链式点燃(还在, 未随首爆吞掉)');
  assert.ok(mid.rest.every((v) => v === 20), '圈外段未被首爆波及(威力不等于全条)');
  assert.ok(mid.far.every((v) => v === 4), '远端石块无伤');
  assert.strictEqual(mid.fuses, 4, '链式引信 4 条在烧(依次引爆的接力棒)');
  for (let i = 0; i < 40; i++) vm.runInContext('BuildMode.update(0.1)', ctx); /* 再 4s: 接力波次清尾 */
  const end = vm.runInContext(
      '({tnt: [30,31,32,33,34,35,36,37,38,39].map((x) => getBlock(x, 30, 30)),' +
      ' far: [48,49].map((x) => getBlock(x, 30, 30)), fuses: buildFuses.length})', ctx);
  assert.ok(end.tnt.every((v) => v === 0), '整条最终全部引爆完毕(依次接力)');
  assert.ok(end.far.every((v) => v === 4), '远端石块始终无伤');
  assert.strictEqual(end.fuses, 0, '引信清零');
});

test('建造 TNT 行为链⑦: 致密堆叠封顶 — 基础半径内 27 块最多并 8 块(威力护栏)', () => {
  const ctx = bootBuild();
  bootHouse(ctx);
  /* 3×3×3 TNT 立方(29..31³, 27 块, 全在源 3.5 半径内): 核心簇封顶 8 块
     → R = 3.5+7×1.25 = 12.25。石块 d=12 被 d=13 幸存——恰好区分 n=8
     (若封顶 7 则 R=11, 石块 42 会幸存)。 */
  for (let x = 29; x <= 31; x++) {
    for (let y = 29; y <= 31; y++) {
      for (let z = 29; z <= 31; z++) {
        vm.runInContext('setBlockRaw(' + x + ',' + y + ',' + z + ', B_TNT)', ctx);
      }
    }
  }
  vm.runInContext('setBlockRaw(42, 30, 30, 4); setBlockRaw(43, 30, 30, 4);', ctx);
  vm.runInContext('BuildMode.onMouse(0, {x: 30, y: 30, z: 30, nx: 0, ny: 1, nz: 0})', ctx);
  for (let i = 0; i < 16; i++) vm.runInContext('BuildMode.update(0.1)', ctx); /* 1.6s: 首爆 */
  const mid = vm.runInContext(
      '({rim: getBlock(42, 30, 30), out: getBlock(43, 30, 30),' +
      ' remain: [29,30,31].reduce((s, x) => s + [29,30,31].reduce((s2, y) => s2 +' +
      ' [29,30,31].filter((z) => getBlock(x, y, z) === 20).length, 0), 0),' +
      ' fuses: buildFuses.length})', ctx);
  assert.strictEqual(mid.rim, 0, 'd=12 石块被毁 → 半径 12.25 → 核心簇恰为封顶 8 块');
  assert.strictEqual(mid.out, 4, 'd=13 石块幸存(威力护栏封顶)');
  assert.ok(mid.remain > 0, '链式接力在烧: 实余 ' + mid.remain + ' 块');
  assert.strictEqual(mid.fuses, 19, '圈内其余 19 块全部链式点燃');
  for (let i = 0; i < 60; i++) vm.runInContext('BuildMode.update(0.1)', ctx); /* 再 6s: 接力清完 */
  const end = vm.runInContext(
      '({remain: [29,30,31].reduce((s, x) => s + [29,30,31].reduce((s2, y) => s2 +' +
      ' [29,30,31].filter((z) => getBlock(x, y, z) === 20).length, 0), 0),' +
      ' fuses: buildFuses.length})', ctx);
  assert.strictEqual(end.remain, 0, '整堆最终全部引爆完毕');
  assert.strictEqual(end.fuses, 0, '引信清零');
});

test('建造 TNT 行为链⑥: 已点燃同伴被聚叠爆吞并 — 残留引信熄灭不二次起爆', () => {
  const ctx = bootBuild();
  bootHouse(ctx);
  /* A(30,30,30) 与 B(32,30,30) 相距 2、两引信都点着: 先点 A 推进 0.3s 再点 B
     (引信 tick 从队尾往前处理, 同帧到点=后点的先爆——错开保证 A 先到点),
     A 聚叠并 B(n=2, 半径 4.75)。石块 S(35,30,30): d(A)=5 在 A 爆之外,
     d(B)=3 在 B 残留引信的假爆(单簇 3.5)之内——S 存活即证残引信熄灭。 */
  vm.runInContext(
      'setBlockRaw(30, 30, 30, B_TNT); setBlockRaw(32, 30, 30, B_TNT);' +
      'setBlockRaw(35, 30, 30, 4);', ctx);
  vm.runInContext('BuildMode.onMouse(0, {x: 30, y: 30, z: 30, nx: 0, ny: 1, nz: 0})', ctx);
  for (let i = 0; i < 3; i++) vm.runInContext('BuildMode.update(0.1)', ctx); /* A 引信烧掉 0.3s */
  vm.runInContext('BuildMode.onMouse(0, {x: 32, y: 30, z: 30, nx: 0, ny: 1, nz: 0})', ctx);
  assert.strictEqual(vm.runInContext('buildFuses.length', ctx), 2, '前置: 两引信都在烧');
  for (let i = 0; i < 20; i++) vm.runInContext('BuildMode.update(0.1)', ctx); /* 2s: A 爆后 B 残引信也到点 */
  const end = vm.runInContext(
      '({a: getBlock(30, 30, 30), b: getBlock(32, 30, 30), s: getBlock(35, 30, 30),' +
      ' fuses: buildFuses.length})', ctx);
  assert.strictEqual(end.a, 0, 'A 爆');
  assert.strictEqual(end.b, 0, 'B 被 A 爆聚叠吞并(同一次结算消耗)');
  assert.strictEqual(end.s, 4, 'S 存活: B 残留引信熄灭(若假爆会以单簇半径 3.5 毁掉 d=3 的 S)');
  assert.strictEqual(end.fuses, 0, '引信清空');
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
  /* 右键(触屏轻点同路) = 摆放键, 不触发 TNT: 选中 TNT 槽贴 TNT 面放置。
     落点(31,30,30)脚下先垫石块——TNT=fall 旗标(重力 2026-12 用户票), 放置
     半空即落(P9), 悬空落点会被级联Place 挪走, 断言就无从钉起了 */
  vm.runInContext('setBlockRaw(31, 29, 30, 4)', ctx);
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

/* ============ TNT 重力(2026-12 用户票): fall 旗标 + 引信随迁 ============ */

/* 几何共用在 (120+,120+) 角落, 远离 ①..⑦ 的 x30..49 装具区——本文件共享
   vm context 且 bootHouse 只重建场景不清世界, 前序测试的遗留块(如④的
   (31,30,30) TNT)会参与后续爆炸半径, 同区叠装具即互相污染(⑧初版实测红)。
   基准几何(三测同款): TNT A(120,30,120) 踩柱脚(120,29,120), 底板(120,20,120),
   落柱(120,21..29,120)先清空(防野树垫出意外落点); 爆源 B(123,28,119):
   d(B→柱脚)=√11≈3.32 入 3.5 被毁, d(B→A)=√14≈3.74 出半径——既不并入簇
   (吸收半径 3.5)也不链式点燃, 纯纯只塌支撑。 */
function bootGravity(ctx) {
  vm.runInContext(
      'for (let y = 21; y <= 29; y++) setBlockRaw(120, y, 120, 0);' +
      'setBlockRaw(120, 20, 120, 4); setBlockRaw(120, 29, 120, 4);' +
      'setBlockRaw(120, 30, 120, B_TNT); setBlockRaw(123, 28, 119, B_TNT)', ctx);
}

test('建造 TNT 行为链⑧: 重力下沉 — 支撑被炸掉, 上方未点燃 TNT 落到地面(级联移动+记账两格)', () => {
  const ctx = bootBuild();
  bootHouse(ctx);
  bootGravity(ctx);
  vm.runInContext('BuildMode.onMouse(0, {x: 123, y: 28, z: 119, nx: 0, ny: 1, nz: 0})', ctx);
  for (let i = 0; i < 16; i++) vm.runInContext('BuildMode.update(0.1)', ctx); /* 1.6s: B 起爆 */
  const end = vm.runInContext(
      '({old: getBlock(120, 30, 120), pillar: getBlock(120, 29, 120),' +
      ' landed: getBlock(120, 21, 120), floor: getBlock(120, 20, 120),' +
      ' markOld: buildEdits[\'house\'].get(\'120,30,120\'),' +
      ' markNew: buildEdits[\'house\'].get(\'120,21,120\'),' +
      ' fuses: buildFuses.length})', ctx);
  assert.strictEqual(end.pillar, 0, '柱脚石被 B 爆毁(d≈3.32 < 3.5)');
  assert.strictEqual(end.old, 0, 'A 原格腾空(级联移动语义: 原格 0)');
  assert.strictEqual(end.landed, 20, 'A 落到底板上(重力下沉, 未点燃也不悬空)');
  assert.strictEqual(end.floor, 4, '底板仍在(A 停在它上面)');
  assert.strictEqual(end.markOld, 0, '原格记账 0(移动两格账: 原格 0+落格 id)');
  assert.strictEqual(end.markNew, 20, '落格记账 20(重进保留 TNT 新位置)');
  assert.strictEqual(end.fuses, 0, 'A 未点燃(引信清单空)');
});

test('建造 TNT 行为链⑨: 引信随迁 — 点燃的 TNT 支撑被炸塌, 引信跟到落点并在落点起爆', () => {
  const ctx = bootBuild();
  bootHouse(ctx);
  bootGravity(ctx);
  /* 判别石: M1(120,33,120) d(旧位 A)=3 入假想旧位爆圈、d(B)≈5.92/d(落点)=12
     出圈——完好即证「没有在旧坐标起爆」; M2(123,21,120) d(落点)=3 入落点
     爆圈、d(B)≈7.07/d(旧位)≈9.5 出圈——被毁即证「确实在落点起爆」。 */
  vm.runInContext('setBlockRaw(120, 33, 120, 4); setBlockRaw(123, 21, 120, 4)', ctx);
  vm.runInContext('BuildMode.onMouse(0, {x: 123, y: 28, z: 119, nx: 0, ny: 1, nz: 0})', ctx); /* 点燃 B */
  for (let i = 0; i < 5; i++) vm.runInContext('BuildMode.update(0.1)', ctx); /* 0.5s */
  vm.runInContext('BuildMode.onMouse(0, {x: 120, y: 30, z: 120, nx: 0, ny: 1, nz: 0})', ctx); /* 点燃 A */
  for (let i = 0; i < 11; i++) vm.runInContext('BuildMode.update(0.1)', ctx); /* B 到点(1.5s)起爆: 柱脚塌, A 下坠 */
  const mid = vm.runInContext(
      '({landed: getBlock(120, 21, 120), old: getBlock(120, 30, 120),' +
      ' fuses: buildFuses.length, fx: buildFuses[0] ? buildFuses[0].x : -1,' +
      ' fy: buildFuses[0] ? buildFuses[0].y : -1, ft: buildFuses[0] ? buildFuses[0].t : -1})', ctx);
  assert.strictEqual(mid.landed, 20, '点燃的 A 同样下坠(引信不冻住重力)');
  assert.strictEqual(mid.old, 0, '旧格腾空');
  assert.strictEqual(mid.fuses, 1, 'A 的引信仍在烧(没有因移动丢失)');
  assert.strictEqual(mid.fx, 120, '引信 x 已随迁');
  assert.strictEqual(mid.fy, 21, '引信 y 跟到落点(漏迁=停在旧 y30 空烧, 到点熄灭永不爆)');
  assert.ok(mid.ft > 0 && mid.ft < 1.5, '是同一根引信在续烧(t≈0.4, 未被重新点燃): 实测 ' + mid.ft);
  for (let i = 0; i < 6; i++) vm.runInContext('BuildMode.update(0.1)', ctx); /* A 到点(2.0s) */
  const fin = vm.runInContext(
      '({gone: getBlock(120, 21, 120), m1: getBlock(120, 33, 120),' +
      ' m2: getBlock(123, 21, 120), fuses: buildFuses.length})', ctx);
  assert.strictEqual(fin.gone, 0, 'A 在落点起爆(源块清除)');
  assert.strictEqual(fin.m1, 4, '旧位判别石完好(没有在旧坐标空爆)');
  assert.strictEqual(fin.m2, 0, '落点判别石被毁(起爆中心=落点)');
  assert.strictEqual(fin.fuses, 0, '引信清零');
});

test('建造 TNT 行为链⑩: 挖塌支撑引信随迁 — 点燃后挖掉脚下石块(onMouse 编辑路径同迁)', () => {
  const ctx = bootBuild();
  bootHouse(ctx);
  bootGravity(ctx);
  /* 玩家真实操作: 点燃 TNT 后挖它脚下的石头 → 级联下沉, 引信跟着走
     (buildFusesFollow 的 onMouse 调用点; 爆炸调用点已由⑨钉住)。 */
  vm.runInContext('BuildMode.onMouse(0, {x: 120, y: 30, z: 120, nx: 0, ny: 1, nz: 0})', ctx); /* 点燃 */
  vm.runInContext('BuildMode.onMouse(0, {x: 120, y: 29, z: 120, nx: 0, ny: 1, nz: 0})', ctx); /* 挖柱脚 */
  const mid = vm.runInContext(
      '({landed: getBlock(120, 21, 120), fuses: buildFuses.length,' +
      ' fx: buildFuses[0] ? buildFuses[0].x : -1, fy: buildFuses[0] ? buildFuses[0].y : -1})', ctx);
  assert.strictEqual(mid.landed, 20, '点燃 TNT 随挖塌下坠');
  assert.strictEqual(mid.fuses, 1, '引信还在');
  assert.strictEqual(mid.fx, 120, '引信 x 随迁(onMouse 编辑路径)');
  assert.strictEqual(mid.fy, 21, '引信 y 跟到落点');
  for (let i = 0; i < 17; i++) vm.runInContext('BuildMode.update(0.1)', ctx); /* 1.7s: 到点 */
  assert.strictEqual(vm.runInContext('getBlock(120, 21, 120)', ctx), 0, '落点照常起爆');
});

/* ============ 重置钮(2026-12 用户票: pad 下创造模式要有重置按钮) ============
   现状: 重置只有 R 键且无确认——触屏端没有键盘, pad 上根本没有重置入口。
   修后应然: 菜单页 #buildResetBtn 经 ModeKit.confirmBtn 二次点击确认后重置
   **当前场景**并立即落盘(另一场景的改动不动); 确认后的反馈写在钮面(菜单
   遮罩 #overlay z20 盖住 #toast z12, 钮面是菜单页看得见的反馈位)。
   装具: 全链 vm 的 document 是全放行桩(设进去的 onclick 取不回), 本段把它
   临时换成 Proxy 门面——换的是 document 这个沙盒全局属性本身(可写), 用完
   finally 还原, 不渗进后续用例。门面只截两面, 其余原样转发原桩:
     · getElementById: 命中 els 表返真件(fake-dom mkEl; 值为 null = 该元素缺席);
     · createElement: 仅在给了 buildScenes 真件的用例、且标签为 div 时返新
       mkEl(场景卡片因此可检视高亮); 其余一律透传——button-icons 建图标要
       真 canvas 语义(getContext), 换成假元素即 TypeError。
   门面必须是 Proxy 转发, 不能拿原桩当原型 + Object.assign: 原桩的 set 陷阱
   吞掉一切赋值, 而空门面上的赋值经 OrdinarySet 委托原型 [[Set]]——自有属性
   根本建不出来(实踩: 门面 ownKeys 为空, 按钮接线落空)。 */
function withResetBtn(ctx, els, fn) {
  ctx.__rb = {doc: vm.runInContext('document', ctx), mkEl, els};
  vm.runInContext(
      'document = new Proxy(__rb.doc, {get: (t, k) => k === "getElementById"' +
      '  ? (id) => (__rb.els[id] !== undefined ? __rb.els[id] : t.getElementById(id))' +
      '  : (k === "createElement" ? (tag) => (__rb.els.buildScenes && tag === "div"' +
      '    ? __rb.mkEl(tag) : t.createElement(tag)) : Reflect.get(t, k))});', ctx);
  try {
    return fn();
  } finally {
    vm.runInContext('document = __rb.doc', ctx);
    delete ctx.__rb;
  }
}

test('建造重置钮①: 首点只武装(不清场), 再点才重置当前场景并立即落盘; 另一场景的改动不动', () => {
  const ctx = bootBuild();
  /* 当前场景 house 摆了一块圆石(世界+账本各一笔); 另一场景 basement 也有一笔改动 */
  vm.runInContext(
      'buildSceneId = \'house\';' +
      'buildEdits[\'house\'] = new Map();' +
      'buildEdits[\'basement\'] = new Map([[\'63,19,74\', 0]]);' +
      'buildJournal.edits = buildEdits[\'house\'];' +
      'BUILD_SCENES.find((s) => s.id === \'house\').build();' +
      'setBlockRaw(30, 30, 30, 4); buildJournal.mark(\'30,30,30\', 4);', ctx);
  const btn = mkEl();
  withResetBtn(ctx, {buildResetBtn: btn}, () => {
    vm.runInContext('buildSceneMenu()', ctx);
    assert.strictEqual(btn.textContent, '↺ 重置「二层小楼房」', '空闲文案点名当前场景');
    btn.onclick(); /* 首点: 武装 */
    assert.strictEqual(btn.textContent, '⚠ 再点一次：清空「二层小楼房」', '武装文案提醒确认');
    assert.strictEqual(vm.runInContext('getBlock(30, 30, 30)', ctx), 4, '首点不清场: 方块还在');
    btn.onclick(); /* 再点: 确认 */
    assert.strictEqual(btn.textContent, '✓ 已重置「二层小楼房」', '确认后钮面给反馈(菜单页 toast 被遮罩盖住)');
    assert.strictEqual(vm.runInContext('getBlock(30, 30, 30)', ctx), 0, '当前场景回初始: 摆的方块没了');
    const sizes = JSON.parse(vm.runInContext(
        'JSON.stringify({house: buildEdits[\'house\'].size, base: buildEdits[\'basement\'].size})', ctx));
    assert.strictEqual(sizes.house, 0, '当前场景账本清空');
    assert.strictEqual(sizes.base, 1, '另一场景 basement 的改动不动');
    const saved = JSON.parse(vm.runInContext('SyncDB.get(\'build_world_save\')', ctx));
    assert.strictEqual(saved.edits.house.length, 0, '重置立即落盘(不等 5s 节流窗)');
    assert.deepStrictEqual(saved.edits.basement, [['63,19,74', 0]], '落盘档里 basement 桶原样');
  });
});

test('建造重置钮②: 重开菜单即解除武装; 钮缺席(index.html 新旧混跑)不拖垮菜单', () => {
  const ctx = bootBuild();
  vm.runInContext(
      'buildSceneId = \'house\';' +
      'buildEdits[\'house\'] = new Map();' +
      'buildJournal.edits = buildEdits[\'house\'];' +
      'BUILD_SCENES.find((s) => s.id === \'house\').build();' +
      'setBlockRaw(30, 30, 30, 4); buildJournal.mark(\'30,30,30\', 4);', ctx);
  const btn = mkEl();
  withResetBtn(ctx, {buildResetBtn: btn}, () => {
    vm.runInContext('buildSceneMenu()', ctx);
    assert.strictEqual(typeof btn.onclick, 'function', '前置: 钮已接线');
    btn.onclick(); /* 武装 */
    assert.strictEqual(btn.textContent, '⚠ 再点一次：清空「二层小楼房」', '前置: 已武装');
    vm.runInContext('buildSceneMenu()', ctx); /* 重开菜单 = 重接线 */
    assert.strictEqual(btn.textContent, '↺ 重置「二层小楼房」', '重开菜单: 武装态解除, 文案复位');
    btn.onclick(); /* 这一下只是重新武装, 不是确认 */
    assert.strictEqual(vm.runInContext('getBlock(30, 30, 30)', ctx), 4, '重开后的首点不清场');
  });
  /* 钮缺席: 旧 index.html 没有这颗钮时, 菜单照常建得起来 */
  withResetBtn(ctx, {buildResetBtn: null}, () => {
    assert.doesNotThrow(() => vm.runInContext('buildSceneMenu()', ctx), '钮缺席不抛');
  });
  assert.strictEqual(vm.runInContext('getBlock(30, 30, 30)', ctx), 4, '钮缺席: 世界原样');
});

test('建造重置钮③: 暂停回菜单(onMenu 钩子)也刷新场景页——卡片高亮与钮面文案跟上当前场景; 过期接线的确认文案仍点名实际目标', () => {
  const ctx = bootBuild();
  vm.runInContext(
      'buildSceneId = \'house\';' +
      'buildEdits[\'house\'] = new Map();' +
      'buildEdits[\'basement\'] = new Map();' +
      'buildJournal.edits = buildEdits[\'house\'];', ctx);
  const btn = mkEl();
  const grid = mkEl();
  /* 高亮读数: 场景卡片是 buildSceneMenu 现建的 div(标题行即场景名), 取带 active 的那张 */
  const activeName = () => {
    const act = grid.children.filter((c) => c.classList.contains('active'));
    return act.length === 1 ? /<h2>(.*?)<\/h2>/.exec(act[0].innerHTML)[1] : '(active=' + act.length + ')';
  };
  withResetBtn(ctx, {buildResetBtn: btn, buildScenes: grid}, () => {
    vm.runInContext('buildSceneMenu()', ctx); /* 进模式时的接线: 当前 = house */
    assert.strictEqual(btn.textContent, '↺ 重置「二层小楼房」', '前置: 钮面点名 house');
    assert.strictEqual(activeName(), '二层小楼房', '前置: 高亮在 house');
    /* 换场景并进场(点卡片路径: 换场 + 进场, 菜单页不重建 → 手里这份接线已过期) */
    vm.runInContext('buildSceneId = \'basement\'; buildJournal.edits = buildEdits[\'basement\'];', ctx);
    btn.onclick(); /* 过期接线上点一下: 武装文案仍须点名**实际**将清的场景 */
    assert.strictEqual(btn.textContent, '⚠ 再点一次：清空「巨大地下室」', '过期接线: 确认文案不与实际目标脱节');
    vm.runInContext('BuildMode.onMenu()', ctx); /* 暂停回菜单(触屏 ⏸ / 桌面 Esc·B) */
    assert.strictEqual(btn.textContent, '↺ 重置「巨大地下室」', '暂停回菜单: 钮面文案刷新 + 解除武装');
    assert.strictEqual(activeName(), '巨大地下室', '暂停回菜单: 卡片高亮刷新');
    assert.strictEqual(grid.children.length, 2, '场景页重建后仍是两张卡(不累加)');
  });
});

test('index.html: 建造菜单页有 #buildResetBtn(挂载点契约——js/modes/build.js 按此 id 接线)', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const page = html.slice(html.indexOf('id="menuBuild"'), html.indexOf('id="menuTank"'));
  assert.ok(page.length > 0, '前置: 建造菜单页切片非空');
  assert.ok(/<button[^>]*id="buildResetBtn"/.test(page), '建造菜单页(#menuBuild)须有 <button id="buildResetBtn">');
});

/* ============ 底层绝对基岩(2026-12 用户票: 防 TNT 炸穿与玩家挖穿) ============ */

test('建造底层绝对基岩①: 两场景(house/basement) y=0 全图满铺 B_BEDROCK, y=1 仍石头, 基岩不入调色板', () => {
  const ctx = bootBuild();
  const pal = JSON.parse(vm.runInContext('JSON.stringify({pal: BUILD_PALETTE, bedrock: B_BEDROCK})', ctx));
  assert.strictEqual(pal.bedrock, 102, 'B_BEDROCK=102');
  assert.ok(!pal.pal.includes(pal.bedrock), '基岩不进入建造调色板(防误摆拆不掉)');
  for (const sceneId of ['house', 'basement']) {
    vm.runInContext('BUILD_SCENES.find((s) => s.id === \'' + sceneId + '\').build()', ctx);
    const {snap, at} = loadWorld(ctx);
    let nonBedrock = 0; let nonStoneY1 = 0;
    for (let x = 0; x < snap.w; x++) {
      for (let z = 0; z < snap.d; z++) {
        if (at(x, 0, z) !== 102) nonBedrock++;
        if (at(x, 1, z) !== 3) nonStoneY1++;
      }
    }
    assert.strictEqual(nonBedrock, 0, sceneId + ' y=0 全图应 100% 为绝对基岩');
    assert.strictEqual(nonStoneY1, 0, sceneId + ' y=1 保持普通石头(地表高度与结构不变)');
  }
});

test('建造底层绝对基岩②: 贴底单发 TNT 与满簇 27 块聚叠/连环/重力 TNT 爆炸均炸不穿 y=0 基岩', () => {
  const ctx = bootBuild();
  bootHouse(ctx);
  /* 场景 A: 单发 TNT 直接放在 y=1(紧贴 y=0 基岩)引爆 */
  vm.runInContext(
      'setBlockRaw(30, 1, 30, B_TNT); setBlockRaw(30, 2, 30, 0);' +
      'BuildMode.onMouse(0, {x: 30, y: 1, z: 30, nx: 0, ny: 1, nz: 0});', ctx);
  for (let i = 0; i < 20; i++) vm.runInContext('BuildMode.update(0.1)', ctx);
  const single = JSON.parse(vm.runInContext(
      'JSON.stringify((() => {' +
      '  let holes = 0; let y0Marks = 0;' +
      '  for (let x = 24; x <= 36; x++) for (let z = 24; z <= 36; z++) {' +
      '    if (getBlock(x, 0, z) !== B_BEDROCK) holes++;' +
      '  }' +
      '  for (const k of buildEdits[\'house\'].keys()) if (+k.split(\',\')[1] === 0) y0Marks++;' +
      '  return {src: getBlock(30, 1, 30), nearY1: getBlock(31, 1, 30), holes, y0Marks};' +
      '})())', ctx));
  assert.strictEqual(single.src, 0, '贴底单发 TNT 正常起爆');
  assert.strictEqual(single.nearY1, 0, 'y=1 周围石头正常炸开');
  assert.strictEqual(single.holes, 0, '单发贴底爆炸后 y=0 绝对基岩零破洞');
  assert.strictEqual(single.y0Marks, 0, 'y=0 不写入破坏账本');

  /* 场景 B: 3×3×3 共 27 块 TNT 贴底堆叠(y=1..3, 满簇 8 块 R=12.25 + 19 块链式接力 + 重力落底再炸) */
  vm.runInContext(
      'for (let x = 89; x <= 91; x++) for (let y = 1; y <= 3; y++) for (let z = 89; z <= 91; z++)' +
      '  setBlockRaw(x, y, z, B_TNT);' +
      'BuildMode.onMouse(0, {x: 90, y: 2, z: 90, nx: 0, ny: 1, nz: 0});', ctx);
  for (let i = 0; i < 80; i++) vm.runInContext('BuildMode.update(0.1)', ctx); /* 8s: 全部接力波次炸完 */
  const mega = JSON.parse(vm.runInContext(
      'JSON.stringify((() => {' +
      '  let holes = 0; let y0Marks = 0; let tntLeft = 0;' +
      '  for (let x = 75; x <= 105; x++) for (let z = 75; z <= 105; z++) {' +
      '    if (getBlock(x, 0, z) !== B_BEDROCK) holes++;' +
      '    for (let y = 1; y <= 3; y++) if (getBlock(x, y, z) === B_TNT) tntLeft++;' +
      '  }' +
      '  for (const k of buildEdits[\'house\'].keys()) if (+k.split(\',\')[1] === 0) y0Marks++;' +
      '  return {holes, y0Marks, tntLeft, craterY1: getBlock(95, 1, 90), fuses: buildFuses.length};' +
      '})())', ctx));
  assert.strictEqual(mega.tntLeft, 0, '27 块 TNT 全部引爆完毕');
  assert.strictEqual(mega.fuses, 0, '引信全部清零');
  assert.strictEqual(mega.craterY1, 0, 'y=1 弹坑照常炸开(d=5 < 12.25)');
  assert.strictEqual(mega.holes, 0, '满簇聚叠+链式+重力贴底爆炸后 y=0 绝对基岩零破洞');
  assert.strictEqual(mega.y0Marks, 0, '满簇大爆也不向账本写入任何 y=0 破坏记录');
});

test('建造底层绝对基岩③: 重力 TNT 落到基岩上停在 y=1 且玩家左键挖不掉基岩、但可在基岩顶面正常摆放', () => {
  const ctx = bootBuild();
  bootHouse(ctx);
  /* 挖空 (40,1..5,40) 竖井, 在 (40,5,40) 放 TNT → 重力落到 (40,1,40), 基岩 (40,0,40) 承重完好 */
  vm.runInContext(
      'for (let y = 1; y <= 6; y++) setBlockRaw(40, y, 40, 0);' +
      'buildHb.select(2);' + /* TNT 槽 */
      'BuildMode.onMouse(2, {x: 41, y: 5, z: 40, nx: -1, ny: 0, nz: 0});', ctx);
  const grav = JSON.parse(vm.runInContext(
      'JSON.stringify({y0: getBlock(40, 0, 40), y1: getBlock(40, 1, 40), y5: getBlock(40, 5, 40)})', ctx));
  assert.strictEqual(grav.y0, 102, 'y=0 仍为基岩(重力块不穿透)');
  assert.strictEqual(grav.y1, 20, '半空 TNT 经重力稳落在 y=1 基岩顶面上');
  assert.strictEqual(grav.y5, 0, '原放置格腾空');

  /* 玩家左键挖 y=0 基岩 & 挖异常位置的基岩块均被拦截; 右键在基岩顶面摆放方块照常可用 */
  vm.runInContext(
      'setBlockRaw(40, 1, 40, 0);' +
      'setBlockRaw(42, 10, 42, B_BEDROCK);' +
      'BuildMode.onMouse(0, {x: 40, y: 0, z: 40, nx: 0, ny: 1, nz: 0});' +
      'BuildMode.onMouse(0, {x: 42, y: 10, z: 42, nx: 0, ny: 1, nz: 0});' +
      'buildHb.select(1);' + /* 木板槽(id 6) */
      'BuildMode.onMouse(2, {x: 40, y: 0, z: 40, nx: 0, ny: 1, nz: 0});', ctx);
  const dig = JSON.parse(vm.runInContext(
      'JSON.stringify({y0: getBlock(40, 0, 40), bHigh: getBlock(42, 10, 42),' +
      ' placedOnBedrock: getBlock(40, 1, 40),' +
      ' markY0: buildEdits[\'house\'].has(\'40,0,40\')})', ctx));
  assert.strictEqual(dig.y0, 102, '左键挖 y=0 基岩纹丝不动');
  assert.strictEqual(dig.bHigh, 102, '左键挖基岩方块身份同样纹丝不动');
  assert.strictEqual(dig.markY0, false, '拒挖 y=0 不记账');
  assert.strictEqual(dig.placedOnBedrock, 6, '在基岩顶面右键摆放方块照常生效(落 y=1)');
});

test('建造底层绝对基岩④: 旧档自愈 — 历史存档含 y=0 炸坑/落水时, buildLoadScene 自动封回基岩并保留 y>=1 改动', () => {
  const ctx = bootBuild();
  vm.runInContext(
      'buildEdits[\'house\'] = new Map([' +
      '  [\'50,0,50\', 0],' +
      '  [\'51,0,50\', {id: B_WATER, lv: 0}],' +
      '  [\'50,5,50\', 6],' +
      ']);' +
      'buildLoadScene(\'house\');', ctx);
  const res = JSON.parse(vm.runInContext(
      'JSON.stringify({' +
      '  c0: getBlock(50, 0, 50), c1: getBlock(51, 0, 50),' +
      '  lv1: getFluidLv(51, 0, 50), keepY5: getBlock(50, 5, 50),' +
      '  has0: buildEdits[\'house\'].has(\'50,0,50\'),' +
      '  has1: buildEdits[\'house\'].has(\'51,0,50\'),' +
      '  has5: buildEdits[\'house\'].has(\'50,5,50\')})', ctx));
  assert.strictEqual(res.c0, 102, '旧档 y=0 空气坑重进自动封回基岩');
  assert.strictEqual(res.c1, 102, '旧档 y=0 流体格重进自动封回基岩');
  assert.strictEqual(res.lv1, 0, '旧档 y=0 流体水位清零');
  assert.strictEqual(res.keepY5, 6, 'y>=1 的正常建造改动完整保留');
  assert.strictEqual(res.has0, false, '失效的 y=0 空气账本条目已清理');
  assert.strictEqual(res.has1, false, '失效的 y=0 流体账本条目已清理');
  assert.strictEqual(res.has5, true, '有效账本条目保留');
});

/* ============ 怪物栏(建造模式专属, 2026-12 用户确认方案) ============
   全怪物库 49 种(45 战斗怪 + 4 农场动物)/12 族; 页签切换; 摆怪=放方块同款
   右键(不改方块); 只跑 Mobs 本能(无战斗 AI); 收回/全部收回(两点确认)/超时
   复位; 持久化 mobs 桶 round-trip 与旧档兼容; 切场景/重置重建。 */
function resetMobState(ctx) {
  vm.runInContext(
      'buildMobUi.tab = "blocks"; buildMobUi.familyKey = BUILD_MOB_GROUPS[0].key;' +
      'buildMobUi.held = {kind: "mob", type: "zombie"}; buildMobUi.clearArmed = false;' +
      'buildMobs["house"] = []; Mobs.clear(); pos.set(0, 0, 0);', ctx);
}

test('怪物栏①: 12 族/49 种入栏(含农场动物); M 切页, 怪物页数字键/滚轮选怪且不动方块快捷栏', () => {
  const ctx = bootBuild();
  resetMobState(ctx);
  const reg = JSON.parse(vm.runInContext(`JSON.stringify({
    n: BUILD_MOB_GROUPS.length,
    total: BUILD_MOB_GROUPS.reduce((n, g) => n + g.members.length, 0),
    first: BUILD_MOB_GROUPS[0].key,
    last: BUILD_MOB_GROUPS[BUILD_MOB_GROUPS.length - 1].key,
    farm: BUILD_MOB_GROUPS.find((g) => g.key === 'farm_line').members.slice().sort(),
    max: Math.max(...BUILD_MOB_GROUPS.map((g) => g.members.length)),
    name: buildMobName('zombie'),
    cowGroup: buildMobGroupOf('cow').key,
    mixGroup: buildMobGroupOf('mix'),
    mixName: buildMobGroupOf('mix'),
  })`, ctx));
  assert.strictEqual(reg.n, 12, '12 族');
  assert.strictEqual(reg.total, 49, '45 战斗怪 + 4 农场动物 = 49');
  assert.strictEqual(reg.first, 'zombie_line');
  assert.strictEqual(reg.last, 'farm_line');
  assert.deepStrictEqual(reg.farm, ['chicken', 'cow', 'pig', 'sheep']);
  assert.strictEqual(reg.max, 7, '最大族 7 只(一排放得下)');
  assert.strictEqual(reg.name, '僵尸');
  assert.strictEqual(reg.cowGroup, 'farm_line', '农场动物也归族可摆');
  assert.strictEqual(reg.mixGroup, null, 'mix 伪类型不入栏');

  vm.runInContext('buildHb.select(1); BuildMode.onKey("KeyM");', ctx);
  assert.strictEqual(vm.runInContext('buildMobUi.tab', ctx), 'mobs', 'M 切到怪物页');
  vm.runInContext('BuildMode.onDigit(3);', ctx);
  const d1 = JSON.parse(vm.runInContext('JSON.stringify({held: buildMobUi.held, sel: buildHb.sel})', ctx));
  assert.strictEqual(d1.held.type, 'drowned', '数字键 3 选僵尸一家第 3 只(溺尸)');
  assert.strictEqual(d1.sel, 1, '怪物页数字键不动方块快捷栏选中');
  vm.runInContext('BuildMode.onWheel(1);', ctx);
  assert.strictEqual(vm.runInContext('buildMobUi.held.type', ctx), 'sleepy_zombie', '滚轮切到本族下一只');
  vm.runInContext('BuildMode.onWheel(-1);', ctx);
  assert.strictEqual(vm.runInContext('buildMobUi.held.type', ctx), 'drowned', '滚轮反向切回');
  vm.runInContext('BuildMode.onWheel(-1);', ctx);
  assert.strictEqual(vm.runInContext('buildMobUi.held.type', ctx), 'husk', '首只向前回卷到下一只');
  /* 桌面指针锁键盘路径: [ ] 换族 · Q 收回/切回 · X 全部收回(两点确认) */
  vm.runInContext('BuildMode.onKey("BracketRight");', ctx);
  const famNext = JSON.parse(vm.runInContext(
      'JSON.stringify({f: buildMobUi.familyKey, t: buildMobUi.held.type})', ctx));
  assert.strictEqual(famNext.f, 'skeleton_line', '] 换到下一族(骷髅一家)');
  assert.strictEqual(famNext.t, 'skeleton', '默认拿本族第一只');
  vm.runInContext('BuildMode.onKey("BracketLeft");', ctx);
  assert.strictEqual(vm.runInContext('buildMobUi.held.type', ctx), 'husk', '[ 换回上一族并恢复上次选的那只');
  vm.runInContext('BuildMode.onKey("KeyQ");', ctx);
  assert.strictEqual(vm.runInContext('buildMobUi.held.kind', ctx), 'remove', 'Q 选收回工具');
  vm.runInContext('BuildMode.onKey("KeyQ");', ctx);
  assert.strictEqual(vm.runInContext('buildMobUi.held.kind+"|"+buildMobUi.held.type', ctx), 'mob|husk',
      '再按 Q 切回上次选的怪');
  vm.runInContext('BuildMode.onKey("KeyX");', ctx);
  assert.strictEqual(vm.runInContext('buildMobUi.clearArmed', ctx), true, 'X 第一下武装全部收回');
  vm.runInContext('BuildMode.onKey("KeyX");', ctx);
  assert.strictEqual(vm.runInContext('buildMobUi.clearArmed', ctx), false, 'X 第二下解除(空场无怪不抛)');
  vm.runInContext('BuildMode.onKey("KeyM");', ctx);
  assert.strictEqual(vm.runInContext('buildMobUi.tab', ctx), 'blocks', 'M 切回方块页');
  vm.runInContext('BuildMode.onKey("KeyQ");', ctx);
  assert.strictEqual(vm.runInContext('buildMobUi.tab+"|"+buildMobUi.held.kind', ctx), 'blocks|mob', '方块页 Q 不误触发');
  vm.runInContext('BuildMode.onDigit(2);', ctx);
  assert.strictEqual(vm.runInContext('buildHb.sel', ctx), 1, '方块页数字键恢复快捷栏选中');
});

test('怪物栏②: 怪物页右键摆怪(不改方块/可连摆/不压主角), 只游荡无血条名牌无战斗 AI', () => {
  const ctx = bootBuild();
  bootHouse(ctx);
  resetMobState(ctx);
  vm.runInContext(
      'setBlockRaw(30, 30, 30, 4); setBlockRaw(30, 31, 30, 0); setBlockRaw(30, 32, 30, 0);' +
      'buildMobUi.tab = "mobs"; buildMobUi.held = {kind: "mob", type: "creeper"};', ctx);
  vm.runInContext('BuildMode.onMouse(2, {x: 30, y: 30, z: 30, nx: 0, ny: 1, nz: 0})', ctx);
  const put = JSON.parse(vm.runInContext(`JSON.stringify({
    rows: buildMobs['house'], n: Mobs.list().length, above: getBlock(30, 31, 30),
    mob: (() => { const m = Mobs.list()[0]; return m ? {type: m.type, wander: m.wander,
      hasLabel: m.label !== undefined, hasLabelCanvas: m.labelCanvas !== undefined} : null; })(),
    dirty: buildJournal.dirty(),
  })`, ctx));
  assert.strictEqual(put.rows.length, 1, '存档行 +1');
  assert.strictEqual(put.rows[0].type, 'creeper');
  assert.strictEqual(put.rows[0].x, 30.5, '落点 = 目标格心');
  assert.strictEqual(put.rows[0].y, 31, '脚底 y = 草方块顶一格');
  assert.strictEqual(put.rows[0].z, 30.5);
  assert.ok(Math.abs(put.rows[0].yaw - Math.atan2(0 - 30.5, 0 - 30.5)) < 1e-9, '放下时面向主角');
  assert.strictEqual(put.above, 0, '摆怪不往目标格放方块');
  assert.strictEqual(put.n, 1, 'Mobs 引擎实体 +1');
  assert.deepStrictEqual(put.mob.wander, {x0: 25.5, x1: 35.5, z0: 25.5, z1: 35.5}, '落点 ±5 小范围游荡框');
  assert.strictEqual(put.mob.type, 'creeper');
  assert.strictEqual(put.mob.hasLabel, false, 'label:false 不建名牌/血条');
  assert.strictEqual(put.mob.hasLabelCanvas, false);
  assert.strictEqual(put.dirty, true, '摆怪置脏(随世界档节流落盘)');

  /* 再点别处可连摆; 左键不挖方块 */
  vm.runInContext(
      'setBlockRaw(32, 30, 32, 4); setBlockRaw(32, 31, 32, 0);' +
      'BuildMode.onMouse(2, {x: 32, y: 30, z: 32, nx: 0, ny: 1, nz: 0});', ctx);
  assert.strictEqual(vm.runInContext('buildMobs["house"].length', ctx), 2, '连续摆放不限数量');
  vm.runInContext('BuildMode.onMouse(0, {x: 30, y: 30, z: 30, nx: 0, ny: 1, nz: 0})', ctx);
  const noDig = JSON.parse(vm.runInContext(
      'JSON.stringify({b: getBlock(30, 30, 30), rows: buildMobs["house"].length})', ctx));
  assert.strictEqual(noDig.b, 4, '怪物页左键不挖方块');
  assert.strictEqual(noDig.rows, 2);

  /* 飞行怪: 巡航高度 = 落点上方 FLY_LIFT(3.5) */
  vm.runInContext(
      'buildMobUi.held = {kind: "mob", type: "dragon"};' +
      'setBlockRaw(34, 30, 34, 4); setBlockRaw(34, 31, 34, 0);' +
      'BuildMode.onMouse(2, {x: 34, y: 30, z: 34, nx: 0, ny: 1, nz: 0});', ctx);
  const fly = JSON.parse(vm.runInContext(
      'JSON.stringify({row: buildMobs["house"][2], flyHome: Mobs.list()[2].flyHome})', ctx));
  assert.strictEqual(fly.row.type, 'dragon');
  assert.strictEqual(fly.row.y, 31, '存档行记落点脚高');
  assert.strictEqual(fly.flyHome, 34.5, '飞行巡航 = 落点 + 3.5(低空盘旋)');

  /* 目标格被实心块占住 → 拒绝 */
  vm.runInContext(
      'buildMobUi.held = {kind: "mob", type: "zombie"}; setBlockRaw(40, 31, 40, 4);' +
      'BuildMode.onMouse(2, {x: 39, y: 31, z: 40, nx: 1, ny: 0, nz: 0});', ctx);
  assert.strictEqual(vm.runInContext('buildMobs["house"].length', ctx), 3, '实心目标格拒绝');
  /* 目标格压在主角身上 → 拒绝 */
  vm.runInContext(
      'setBlockRaw(36, 30, 36, 4); setBlockRaw(36, 31, 36, 0); pos.set(36.5, 31, 36.5);' +
      'BuildMode.onMouse(2, {x: 36, y: 30, z: 36, nx: 0, ny: 1, nz: 0});' +
      'pos.set(0, 0, 0);', ctx);
  assert.strictEqual(vm.runInContext('buildMobs["house"].length', ctx), 3, '不把怪压在主角身上');

  /* 引擎本能 update/render: 不攻击不爆炸 — 摆一只苦力怕贴近主角, 跑 10 帧仍和平 */
  const peace = JSON.parse(vm.runInContext(`(() => {
    const before = Mobs.list().filter((m) => !m.dead && !m.gone).length;
    try { for (let i = 0; i < 10; i++) BuildMode.update(0.05); } catch (e) { return JSON.stringify({err: e.message}); }
    const alive = Mobs.list().filter((m) => !m.dead && !m.gone);
    return JSON.stringify({before, after: alive.length, hpAll: alive.every((m) => m.hp === m.maxHp),
      noAttack: alive.every((m) => m.attackCd === 0 && m.attackT === 0 && m.target === null),
      fuses: buildFuses.length});
  })()`, ctx));
  assert.ok(!peace.err, 'BuildMode.update 跑 mobs 本能不抛: ' + peace.err);
  assert.strictEqual(peace.after, peace.before, '怪物存活不消失');
  assert.strictEqual(peace.hpAll, true, '不受伤');
  assert.strictEqual(peace.noAttack, true, '永不进攻击节拍(target/attackT 恒空)');
  assert.strictEqual(peace.fuses, 0, '不触发 TNT');
});

test('怪物栏③: 收回单只(反查存档行) · 全部收回两点确认 · 3s 超时自动复位', () => {
  const ctx = bootBuild();
  bootHouse(ctx);
  resetMobState(ctx);
  vm.runInContext(
      'buildMobUi.tab = "mobs";' +
      'buildMobs["house"] = [' +
      '  {type: "cow", x: 30.5, y: 31, z: 30.5, yaw: 0},' +
      '  {type: "pig", x: 32.5, y: 31, z: 32.5, yaw: 0.5}];' +
      'buildMobRebuild();', ctx);
  assert.strictEqual(vm.runInContext('Mobs.list().length', ctx), 2, '重建设 2 只');
  assert.strictEqual(vm.runInContext('!!Mobs.list()[0].__buildRow', ctx), true, '实体挂存档行引用');
  vm.runInContext('buildMobUi.held = {kind: "remove"}; buildMobRemoveRef(Mobs.list()[0]);', ctx);
  const rem = JSON.parse(vm.runInContext(
      'JSON.stringify({rows: buildMobs["house"], gone: Mobs.list()[0].gone, dirty: buildJournal.dirty()})', ctx));
  assert.strictEqual(rem.rows.length, 1, '存档行 -1');
  assert.strictEqual(rem.rows[0].type, 'pig', '剩下的仍是另一只');
  assert.strictEqual(rem.gone, true, '实体走 Mobs.remove(gone) 回收管线');
  assert.strictEqual(rem.dirty, true);

  /* 全部收回: 第一下只武装, 3s 超时自动复位且不误删 */
  vm.runInContext('buildMobClearClick();', ctx);
  assert.strictEqual(vm.runInContext('buildMobUi.clearArmed', ctx), true, '第一下=武装');
  vm.runInContext('buildMobUiTick(1.5);', ctx);
  assert.strictEqual(vm.runInContext('buildMobUi.clearArmed', ctx), true, '1.5s 内仍武装');
  vm.runInContext('buildMobUiTick(1.6);', ctx);
  assert.strictEqual(vm.runInContext('buildMobUi.clearArmed', ctx), false, '3s 到自动复位');
  assert.strictEqual(vm.runInContext('buildMobs["house"].length', ctx), 1, '自动复位不清怪');
  /* 两点确认: 3s 内第二下才清空 */
  vm.runInContext('buildMobClearClick(); buildMobUiTick(0.5); buildMobClearClick();', ctx);
  const clr = JSON.parse(vm.runInContext(
      'JSON.stringify({rows: buildMobs["house"].length, armed: buildMobUi.clearArmed,' +
      ' n: Mobs.list().length, dirty: buildJournal.dirty()})', ctx));
  assert.strictEqual(clr.rows, 0, '第二下清空存档行');
  assert.strictEqual(clr.n, 0, 'Mobs.clear 清空实体');
  assert.strictEqual(clr.armed, false);
  assert.strictEqual(clr.dirty, true);
  /* 空场再点: 第一下仍武装(提示空), 第二下不抛 */
  vm.runInContext('buildMobClearClick(); buildMobClearClick();', ctx);
  assert.strictEqual(vm.runInContext('buildMobs["house"].length', ctx), 0);
});

test('怪物栏④: 存档 mobs 桶 round-trip · 旧档无 mobs 兼容 · 切场景/重置场景重建清怪', () => {
  const ctx = bootBuild();
  bootHouse(ctx);
  resetMobState(ctx);
  vm.runInContext(
      'buildMobs["house"] = [{type: "cow", x: 30.5, y: 31, z: 30.5, yaw: 0}];' +
      'buildMobs["basement"] = [{type: "dragon", x: 20.5, y: 30, z: 20.5, yaw: 1}];' +
      'buildJournal.edits = buildEdits["house"] = new Map();' +
      'buildJournal.touch(); buildJournal.flush();', ctx);
  const raw = JSON.parse(vm.runInContext('SyncDB.get("build_world_save")', ctx));
  assert.strictEqual(raw._v, 2);
  assert.strictEqual(raw.scene, 'house');
  assert.strictEqual(raw.mobs.house[0].type, 'cow');
  assert.strictEqual(raw.mobs.basement[0].type, 'dragon');
  assert.ok(raw.layout && raw.layout.w > 0, '布局记录照旧带出');

  /* 清内存再按档恢复(经 slot.load → decode → rowsByScene) */
  vm.runInContext(
      'for (const k of Object.keys(buildMobs)) delete buildMobs[k];' +
      'Mobs.clear(); buildLoadSave();', ctx);
  const loaded = JSON.parse(vm.runInContext(
      'JSON.stringify({h: buildMobs.house, b: buildMobs.basement})', ctx));
  assert.strictEqual(loaded.h[0].type, 'cow');
  assert.strictEqual(loaded.h[0].x, 30.5);
  assert.strictEqual(loaded.b[0].type, 'dragon');

  /* 旧档(无 mobs 字段) → 读作空, 不抛 */
  vm.runInContext(
      'SyncDB.set("build_world_save", JSON.stringify({scene: "house", edits: {}, _v: 2}));' +
      'for (const k of Object.keys(buildMobs)) delete buildMobs[k];' +
      'Mobs.clear(); buildLoadSave();', ctx);
  assert.strictEqual(vm.runInContext('Object.keys(buildMobs).length', ctx), 0, '旧档无 mobs → 空清单零报错');

  /* 切场景重建: house 1 只 → 切 basement 1 只(旧场景怪清场不串场) */
  vm.runInContext(
      'buildMobs["house"] = [{type: "cow", x: 30.5, y: 31, z: 30.5, yaw: 0}];' +
      'buildMobs["basement"] = [{type: "dragon", x: 20.5, y: 30, z: 20.5, yaw: 1}];' +
      'buildLoadScene("house");', ctx);
  const sw1 = JSON.parse(vm.runInContext(
      'JSON.stringify({n: Mobs.list().length, t: Mobs.list().map((m) => m.type)})', ctx));
  assert.deepStrictEqual(sw1.t, ['cow'], 'house 场景按档重建 1 只牛');
  vm.runInContext('buildLoadScene("basement");', ctx);
  const sw2 = JSON.parse(vm.runInContext(
      'JSON.stringify({t: Mobs.list().map((m) => m.type), scene: buildSceneId})', ctx));
  assert.strictEqual(sw2.scene, 'basement');
  assert.deepStrictEqual(sw2.t, ['dragon'], '切场景清旧怪并重建新场景怪物');

  /* 重置场景: 连怪一起清(其它场景的怪不受伤) */
  vm.runInContext('buildResetScene();', ctx);
  const rst = JSON.parse(vm.runInContext(
      'JSON.stringify({n: Mobs.list().length, cur: (buildMobs.basement || []).length,' +
      ' house: (buildMobs.house || []).length})', ctx));
  assert.strictEqual(rst.n, 0, '重置场景清空当前场景怪');
  assert.strictEqual(rst.cur, 0, '当前场景存档桶清零');
  vm.runInContext('buildLoadScene("house");', ctx);
  assert.strictEqual(vm.runInContext('Mobs.list().length', ctx), 1, '其它场景(house)的怪仍在');
});
