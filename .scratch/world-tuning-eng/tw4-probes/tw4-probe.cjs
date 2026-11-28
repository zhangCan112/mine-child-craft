/* tw4-probe.cjs — T-W4 架构轮只读探针(附录 A 的 A 段与 B 段): 只读仓库源码, 补丁只打在内存里的源码串上,
   不落任何文件。
   A 段(切档方案的形状): 给 js/config.js / js/sync.js 的源码串打「产线默认档」补丁(WT_PROD_SIZE = 480,
     判定面引常量)后装载——A0 数字面、A1 四会话矩阵、A2 钉档等价(改后源码 + ?wtSize=160 的十场景 sha256
     与仓库装具今日无参数 160² 逐一比对)、A3 对字面(basement / house / tank 三件对 SNAP_160_EXT)。
   B 段(T7 协议): 预热 2 次、全量 / 禁带各 5 次取中位, 量 160² 与 ?wtSize=480 两档的建场, 外加光场全量成本。
   跑法: node .scratch/world-tuning-eng/tw4-probes/tw4-probe.cjs <仓库根>     (约 61 秒)
   前提: 源码仍是 W4-00 落地前的形状(WT_SIZE 立即执行函数三处回退是字面 160, 判定行是 WT_SIZE !== 160);
   形状变了会直接抛错(source shape changed)——那是 W4-00 已落地的信号。中位助手按 5 样本写(取第 3 序),
   B 段的光场是 3 样本, 其中位要手算。口径与读数见 arch-tw4-default-480.md §1.4、附录 A;
   2026-11-26 入库, 取数时在仓外运行, 逻辑未动。 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const ROOT = process.argv[2];
if (!ROOT) throw new Error('usage: node tw4-probe.cjs <repo-root>');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const emit = (k, v) => console.log(k + ' ' + JSON.stringify(v));
const median = (xs) => xs.slice().sort((a, b) => a - b)[2];

/* ---------------- A: proposed source shape ---------------- */
const cfgSrc = read('js/config.js');
const syncSrc = read('js/sync.js');
const reIife = /const WT_SIZE = \(\(\)=>\{[\s\S]*?\n\}\)\(\);/;
if (!reIife.test(cfgSrc)) throw new Error('WT_SIZE IIFE not found (source shape changed)');
const JUDGE = 'const WT_DEV_SYNC = WT_SIZE !== 160 || WT_DEMO;';
if (syncSrc.split(JUDGE).length !== 2) throw new Error('isolation judgment line count != 1');
emit('A0 literal occurrences of "WT_SIZE !== 160" in js/sync.js (comment + code)', (syncSrc.match(/WT_SIZE !== 160/g) || []).length);
emit('A0 literal "160" occurrences in js/config.js WT block comment + parser', (cfgSrc.slice(cfgSrc.indexOf('/* ---------- 尺寸档开发开关'), cfgSrc.indexOf('const WORLD_W')).match(/160/g) || []).length);
const patchedCfg = cfgSrc.replace(reIife, [
  'const WT_PROD_SIZE = 480;',
  'const WT_SIZE = (()=>{',
  '  try {',
  '    const q = (typeof location !== \'undefined\' && location.search) || \'\';',
  '    const m = /(?:^|[?&])wtSize=(\\d+)/.exec(q);',
  '    const v = m ? parseInt(m[1], 10) : WT_PROD_SIZE;',
  '    return WT_SIZES.indexOf(v) >= 0 ? v : WT_PROD_SIZE;',
  '  } catch (e) {',
  '    return WT_PROD_SIZE;',
  '  }',
  '})();',
].join('\n'));
const patchedSync = syncSrc.replace(JUDGE, 'const WT_DEV_SYNC = WT_SIZE !== WT_PROD_SIZE || WT_DEMO;');

const SW_FILES = ['js/config.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/voxel.js',
  'js/scene-kit.js', 'js/prefab-kit.js', 'js/items-core.js', 'js/inventory-core.js',
  'js/craft-core.js', 'js/drops.js', 'js/cascade-core.js', 'js/mode-kit.js',
  'js/save-slot.js', 'js/sync.js', 'js/world-journal-core.js',
  'js/modes/build.js', 'js/modes/tank-range.js',
  'js/adventure-spawn-core.js', 'js/adventure-core.js', 'js/adventure-maps-core.js',
  'js/town-map-core.js', 'js/adventure-dims-core.js', 'js/town-npc-anchor-core.js',
  'js/showroom-core.js', 'js/town-assembly-core.js'];
const BUILD_SRC = {
  home: 'advBuildWorld()', desert: 'advDesertBuild()', snow: 'advSnowBuild()', swamp: 'advSwampBuild()',
  nether: 'ADV_DIMS.find((r) => r.id === "nether").build()',
  den: 'ADV_DIMS.find((r) => r.id === "den").build()',
  town: 'ADV_DIMS.find((r) => r.id === "town").build()',
  basement: 'BUILD_SCENES.find((r) => r.id === "basement").build()',
  house: 'BUILD_SCENES.find((r) => r.id === "house").build()',
  tank: 'buildRange()',
};
const {mkEl} = require(path.join(ROOT, 'test', 'helpers', 'fake-dom.js'));

function loadPatched(search) {
  const elCache = {};
  const sandbox = {
    console: {log() {}, warn() {}, error() {}}, performance,
    document: {createElement: () => mkEl(), getElementById: (id) => (elCache[id] = elCache[id] || mkEl()), body: mkEl()},
    Tank: {onExplode() {}, protect() {}, obstacle() {}, targeter() {}},
    addEventListener() {},
  };
  if (search !== null) sandbox.location = {search, protocol: 'http:'};
  /* production-path sessions call SyncDB.init() at sync.js load -> stub fetch */
  sandbox.fetch = () => Promise.resolve({ok: true, json: async () => ({id: 'probe'})});
  sandbox.setTimeout = () => 0; sandbox.clearTimeout = () => {};
  const ctx = vm.createContext(sandbox);
  for (const f of SW_FILES) {
    const src = f === 'js/config.js' ? patchedCfg : (f === 'js/sync.js' ? patchedSync : read(f));
    vm.runInContext(src, ctx, {filename: f});
  }
  const raw = (s) => vm.runInContext(s, ctx);
  raw('ModeKit.spawn = function() {};');
  return {
    facts() {
      return JSON.parse(JSON.stringify(raw('({WT_SIZE, WORLD_W, NCX, WT_DEV_SYNC, PHASE1_CENTER, ADV_O})')));
    },
    hash(scene) {
      raw('world.clear();');
      raw(BUILD_SRC[scene]);
      return crypto.createHash('sha256').update(Buffer.from(raw('worldCells'))).digest('hex');
    },
  };
}

const sessions = [
  ['no-param', null], ['?wtSize=160', '?wtSize=160'], ['?wtSize=240', '?wtSize=240'], ['?wtSize=200(非白名单)', '?wtSize=200'],
];
for (const [name, search] of sessions) emit('A1 facts ' + name, loadPatched(search).facts());

/* A2: pinned-160 hashes under the patched sources vs the repo's own helper (today's no-param = 160) */
const {mkSizedWorld} = require(path.join(ROOT, 'test', 'helpers', 'sized-world.js'));
const pinned = loadPatched('?wtSize=160');
const scenes = ['home', 'desert', 'snow', 'swamp', 'nether', 'den', 'town', 'basement', 'house', 'tank'];
const a2 = {};
let allSame = true;
for (const s of scenes) {
  const ref = mkSizedWorld({size: 160});
  ref.build(s);
  const hRef = ref.hash();
  const hPin = pinned.hash(s);
  if (hRef !== hPin) allSame = false;
  a2[s] = {same: hRef === hPin, hash16: hPin.slice(0, 16)};
}
emit('A2 pinned(?wtSize=160)+patched === today no-param 160', {allSame, a2});
const SNAP = {
  basement: '893539e1e9d911b802b75553771f43c16cbb1ffec3a905b5a643baf13c00c6d1',
  house: '2212740a9648cd1cc6174912232ecba5bbda2849ad42da2921c80696201946f0',
  tank: 'ecf4c95dcd91b769af79a1418bffb24283c04fbcec578083054b6c92724a4abd',
};
emit('A3 pinned hashes vs SNAP_160_EXT literals', Object.keys(SNAP).map((s) => ({s, ok: pinned.hash(s) === SNAP[s]})));

/* ---------------- B: T7 protocol + light cost ---------------- */
const T7_FILES = ['js/config.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/voxel.js', 'js/scene-kit.js',
  'js/prefab-kit.js', 'js/items-core.js', 'js/inventory-core.js', 'js/craft-core.js', 'js/drops.js', 'js/cascade-core.js',
  'js/adventure-spawn-core.js', 'js/adventure-core.js', 'js/adventure-maps-core.js', 'js/light-core.js'];
function t7(search) {
  const sandbox = {console: {log() {}, warn() {}, error() {}}, groundTop: () => 24};
  if (search !== null) sandbox.location = {search};
  const ctx = vm.createContext(sandbox);
  for (const f of T7_FILES) vm.runInContext(read(f), ctx, {filename: f});
  const run = (s) => vm.runInContext(s, ctx);
  const timed = (s) => { const t0 = performance.now(); run(s); return performance.now() - t0; };
  const BUILD = 'advBuildWorld()';
  run('worldCells.fill(0)'); timed(BUILD); run('worldCells.fill(0)'); timed(BUILD); /* warmup 2 */
  const full = [];
  for (let i = 0; i < 5; i++) { run('worldCells.fill(0)'); full.push(timed(BUILD)); }
  /* light cost on the full world just built (world = last full iteration) */
  const light = [];
  const LIGHT = 'LightCore.computeAll(getBlock, WORLD_W, WORLD_D, WORLD_H, LightCore.mkPolicy(BLOCKS), lightSky, lightBlock)';
  light.push(timed(LIGHT)); light.push(timed(LIGHT)); light.push(timed(LIGHT));
  const clear = timed('worldCells.fill(0)');
  run('advBuildEdgeBands = function() {};');
  const bare = [];
  for (let i = 0; i < 5; i++) { run('worldCells.fill(0)'); bare.push(timed(BUILD)); }
  const medFull = median(full);
  const medBare = median(bare);
  const facts = JSON.parse(JSON.stringify(run('({WT_SIZE, WORLD_W, ADV_O, chunks: NCX * NCZ})')));
  return Object.assign(facts, {
    full: full.map((x) => +x.toFixed(1)), bare: bare.map((x) => +x.toFixed(1)),
    medFull: +medFull.toFixed(1), medBare: +medBare.toFixed(1),
    ratio: +((medFull - medBare) / medBare).toFixed(3),
    lightMs: light.map((x) => +x.toFixed(1)), lightMedian: +median(light).toFixed(1),
    clearMs: +clear.toFixed(1),
  });
}
emit('B T7@160 (today no-param)', t7(null));
emit('B T7@480 (?wtSize=480 = post-switch production tier)', t7('?wtSize=480'));
