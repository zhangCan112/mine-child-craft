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
