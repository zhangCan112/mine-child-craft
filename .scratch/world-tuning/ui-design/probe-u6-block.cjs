#!/usr/bin/env node
'use strict';
/* ============================================================
   U6 探针 · 各进图入口的同步块时长（设计工具 · 只读 · 非交付物）
   ------------------------------------------------------------
   问什么：孩子点一下到画面能动，中间那段「主线程被同步建场占住」的时间有多长——
   按四类入口逐个量（启动 / 模式进入 / 探险切图·切界 / 同图重建），外加全图网格化的
   CPU 总量（铺满尾段的量级）。设计本身不锁时长（稿内挂槽），这里只取量级与相对轻重。
   怎么量：与 test/boot.test.js 同款——按 index.html 真实顺序把全部脚本装进一个共享 vm
   context（THREE / DOM 用全放行桩），再用宿主域 performance.now() 包住每次调用。
   口径（必须随读数一起抄）：开发机 Node vm 实跑；THREE / DOM 是桩，**不含网格挂载、
   不含 GPU、不含布局绘制**；单轮；iPad 五代零实测。
   用法：node probe-u6-block.cjs <源目录> <档位 160|320|480> <提交标签> <输出文件>
   一个进程一个档位（config.js 装载期读 location.search 定档）。
   ============================================================ */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const os = require('node:os');
const crypto = require('node:crypto');

const [srcDir, sizeArg, label, outFile] = process.argv.slice(2);
if (!srcDir || !sizeArg || !outFile) {
  console.error('用法: node probe-u6-block.cjs <源目录> <档位> <提交标签> <输出文件>');
  process.exit(2);
}
const size = parseInt(sizeArg, 10);

/* 全放行桩：与 test/boot.test.js 的 mkAny 同形（任意属性 / 调用 / 构造都返回自身） */
function mkAny() {
  const f = function() { return any; };
  const any = new Proxy(f, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => '{}';
      if (k === Symbol.iterator) return function() { return {next: () => ({done: true, value: any})}; };
      return any;
    },
    set() { return true; },
    apply() { return any; },
    construct() { return any; },
    has() { return true; },
  });
  return any;
}

const html = fs.readFileSync(path.join(srcDir, 'index.html'), 'utf8');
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
  location: {protocol: 'file:', search: '?wtSize=' + size},
  innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
  addEventListener() {},
};
sandbox.window = sandbox;
const ctx = vm.createContext(sandbox);

const lines = [];
const say = (s) => { lines.push(s); };
const fp = crypto.createHash('sha1');
let fileCount = 0;
let loadMs = 0;      /* 除 main.js 外全部脚本的顶层执行合计 */
let mainMs = 0;      /* main.js 顶层执行（= init()，含 switchMode('arena')） */
for (const src of srcs) {
  const code = fs.readFileSync(path.join(srcDir, src), 'utf8');
  fp.update(src + '\0' + code + '\0');
  fileCount++;
  const t0 = performance.now();
  vm.runInContext(code, ctx, {filename: src});
  const dt = performance.now() - t0;
  if (src === 'js/main.js') mainMs = dt; else loadMs += dt;
}
const T = (name, code) => {
  const t0 = performance.now();
  vm.runInContext(code, ctx);
  const ms = performance.now() - t0;
  return {name, code, ms: Math.round(ms * 10) / 10};
};
const env = JSON.parse(vm.runInContext(
    'JSON.stringify({WT_SIZE, W: WORLD_W, D: WORLD_D, chunks: NCX * NCZ, dispatch: VIEW.dispatch,' +
    ' fogNear: VIEW.fogNear, fogFar: VIEW.fogFar, far: VIEW.far, devSync: WT_DEV_SYNC})', ctx));

say('U6 探针 · 同步块时长（四类入口）');
say('源目录 ' + srcDir + ' · 提交标签 ' + label + ' · 档位 ?wtSize=' + size);
say('源码指纹 sha1/' + fileCount + ' 文件（路径+NUL+全文+NUL 串接，不含 lib/）= ' + fp.digest('hex').slice(0, 16));
say('运行时刻 ' + new Date().toISOString() + ' · ' + os.cpus()[0].model.trim() + ' · ' + os.cpus().length + ' 逻辑核 · Node ' + process.version);
say('口径：开发机 Node vm 实跑；THREE / DOM 全放行桩——不含网格挂载、不含 GPU、不含布局绘制；单轮；iPad 五代零实测');
say('环境 ' + JSON.stringify(env));
say('');

say('一、启动');
say('  除 main.js 外 ' + (fileCount - 1) + ' 个脚本顶层执行合计  ' + Math.round(loadMs) + ' ms');
say('  main.js 顶层（= init()，含 switchMode(\'arena\')）      ' + Math.round(mainMs) + ' ms');
say('  → 启动同步段合计（脚本 + init）                        ' + Math.round(loadMs + mainMs) + ' ms');
say('  switchMode(\'arena\') 单测（竞技场 → 竞技场重进）        ' + T('arena-re', 'switchMode("arena")').ms + ' ms');
say('');

say('二、模式进入（从主菜单态 = 竞技场背景出发；每个进完回竞技场，不计回程）');
const modeRows = [];
for (const id of ['build', 'tank', 'adventure', 'showroom', 'focus', 'math', 'robot']) {
  const r = T('mode-' + id, 'switchMode(' + JSON.stringify(id) + ')');
  modeRows.push(r);
  say('  主菜单 → ' + id.padEnd(10) + ' ' + String(r.ms).padStart(9) + ' ms');
  vm.runInContext('switchMode("arena")', ctx);
}
say('');

say('三、探险切图 / 切界 / 同图重建（先 switchMode(\'adventure\') 站在家园图）');
vm.runInContext('switchMode("adventure")', ctx);
const dimBefore = vm.runInContext('AdventureMode.adv.advNetherState().map', ctx);
say('  起点 ' + JSON.stringify(vm.runInContext('AdventureMode.adv.advNetherState()', ctx)));
const advRows = [];
const advSeq = [
  ['切图 home → desert', 'advSetMap("desert")'],
  ['切图 desert → home', 'advSetMap("home")'],
  ['切图 home → snow', 'advSetMap("snow")'],
  ['切图 snow → swamp', 'advSetMap("swamp")'],
  ['切图 swamp → home', 'advSetMap("home")'],
  ['切界 home → nether（下界门进）', 'advSetDim("nether")'],
  ['切界 nether → overworld（下界门出 = 家园整图重建）', 'advSetDim("overworld")'],
  ['切界 home → town（东门进镇）', 'advSetDim("town")'],
  ['切界 town → overworld（回程）', 'advSetDim("overworld")'],
  ['切界 home → den（巢穴副本）', 'advSetDim("den")'],
  ['切界 den → overworld', 'advSetDim("overworld")'],
  ['同图重建 advOverworldReload（解锁让开 rite / 死亡回家走的那份）', 'advOverworldReload()'],
];
for (const [name, code] of advSeq) {
  const r = T(name, code);
  advRows.push(r);
  const st = JSON.parse(vm.runInContext('JSON.stringify(AdventureMode.adv.advNetherState())', ctx));
  say('  ' + name.padEnd(56) + ' ' + String(r.ms).padStart(9) + ' ms   → ' + JSON.stringify(st));
}
say('');

say('四、全图网格化 CPU 总量（MeshCore.meshChunk 逐区块串行 = Worker 单线程要做完全图的量；file:// 同步兜底时这段落在主线程、每帧 2 块）');
const meshRows = [];
for (const [scene, code] of [['home', 'advSetMap("home")'], ['desert', 'advSetMap("desert")'], ['nether', 'advSetDim("nether")']]) {
  vm.runInContext(code, ctx);
  const r = T('mesh-' + scene, `(() => {
    let n = 0;
    for (let cx = 0; cx < NCX; cx++) for (let cz = 0; cz < NCZ; cz++) {
      const res = MeshCore.meshChunk(packChunkData(cx, cz, 1), MESH_OPTS);
      if (res) n++;
    }
    globalThis.__mesh = {n};
  })()`);
  const m = JSON.parse(vm.runInContext('JSON.stringify(globalThis.__mesh)', ctx));
  meshRows.push(Object.assign({scene}, r, m));
  say('  ' + scene.padEnd(7) + env.chunks + ' 块  ' + String(r.ms).padStart(9) + ' ms  有产出 ' + m.n + ' 块  平均 ' +
      (m.n ? (r.ms / m.n).toFixed(2) : '-') + ' ms/块');
  if (scene !== 'nether') vm.runInContext('advSetMap("home")', ctx); else vm.runInContext('advSetDim("overworld")', ctx);
}
say('');

say('五、光场全量（loadScene 内的一步；对照用）');
const light = T('light', 'LightCore.computeAll(getBlock, WORLD_W, WORLD_D, WORLD_H, LIGHT_POLICY, lightSky, lightBlock)');
say('  LightCore.computeAll  ' + light.ms + ' ms');
say('');

say('JSON ' + JSON.stringify({env, loadMs, mainMs, modeRows: modeRows.map((r) => [r.name, r.ms]),
  advRows: advRows.map((r) => [r.name, r.ms]), meshRows: meshRows.map((r) => [r.scene, r.ms, r.n]),
  lightMs: light.ms, dimBefore}));

fs.writeFileSync(outFile, lines.join('\n') + '\n', 'utf8');
console.log(lines.join('\n'));
process.exit(0);
