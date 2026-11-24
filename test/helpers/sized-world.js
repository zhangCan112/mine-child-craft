'use strict';
/* ============================================================
   sized-world 装具（world-tuning T-W1 · 测试辅助件，非 js/ 模块）
   ------------------------------------------------------------
   尺寸参数化的冒险世界 vm 装具：mkSizedWorld({size}) 每次调用新建
   独立 vm context，按 index.html 顺序装载引擎件与冒险系源码。
   T-W1 阶段尺寸注入 = 源串替换 config.js 的
   「const NCX = 10; const NCZ = 10;」（断言恰好替换 1 处，手法同
   docs/world-tuning-deepening-audit.md 附录 A 探针）；T-W1c 的 W1c-01
   起换给上下文 location.search 走真解析器后，删除本替换。
   require 缓存决定 adventure-core.js 一个 Node 进程只能实例化一个
   尺寸（装载期读 WORLD_W 等常量）——多尺寸断言一律走本装具源码装载。
   跨 vm 域产物一律 JSON 往返或 Buffer 拷贝（conventions §7.1-1）。
   越界写哨兵：装载后用检查版覆盖上下文 setBlockRaw，x/z/y 越界只记账
   不拦截（保留现网回卷语义——审计 §1.3，行为零变化）；oob() 取清单。
   T-W1 纪律：160² 七场景哨兵必须零命中，命中即现网潜伏越界写，
   上报派令方，不在票内静默修。
   ModeKit.spawn 在装具内换空转：townBuild 出生收口只落玩家出生意图，
   不写 worldCells，建场哈希零影响（装具关注点，非行为改动）。
   ============================================================ */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..', '..');

/* index.html 冒险系装载序的必要子集（引擎件 → spawn → core → maps →
   town → dims → assembly；mode-kit 在冒险系之前）。townBuild 调用期
   解析 townAssemblyOps，town-assembly-core 在 index.html 于 dims 之后。 */
const FILES = ['js/config.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/voxel.js',
  'js/scene-kit.js', 'js/prefab-kit.js', 'js/items-core.js', 'js/inventory-core.js',
  'js/craft-core.js', 'js/drops.js', 'js/cascade-core.js', 'js/mode-kit.js',
  'js/adventure-spawn-core.js', 'js/adventure-core.js', 'js/adventure-maps-core.js',
  'js/town-map-core.js', 'js/adventure-dims-core.js', 'js/town-assembly-core.js'];

/* 七场景建场入口（建场调用与产线 loadScene(buildFn) 同形：ADV_MAPS 行
   build 与 ADV_DIMS 行 build 闭包） */
const BUILD_SRC = {
  home: 'advBuildWorld()',
  desert: 'advDesertBuild()',
  snow: 'advSnowBuild()',
  swamp: 'advSwampBuild()',
  nether: 'ADV_DIMS.find((r) => r.id === "nether").build()',
  den: 'ADV_DIMS.find((r) => r.id === "den").build()',
  town: 'ADV_DIMS.find((r) => r.id === "town").build()',
};

function mkSizedWorld({size = 160} = {}) {
  const ctx = vm.createContext({console: {log() {}, warn() {}, error() {}}, performance});
  for (const f of FILES) {
    let src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    if (f === 'js/config.js' && size !== 160) {
      const needle = 'const NCX = 10; const NCZ = 10;';
      const hits = src.split(needle).length - 1;
      if (hits !== 1) throw new Error('NCX 注入点计数 ' + hits + ' != 1（config.js 源串已漂移，装具失真）');
      src = src.replace(needle, 'const NCX = ' + (size / 16) + '; const NCZ = ' + (size / 16) + ';');
    }
    vm.runInContext(src, ctx, {filename: f});
  }
  const raw = (s) => vm.runInContext(s, ctx);
  /* 越界写哨兵（记账不拦截，行为零变化）+ townBuild 出生收口空转 */
  raw('(() => { const orig = setBlockRaw; globalThis.__oob = [];' +
      ' setBlockRaw = function(x, y, z, id) {' +
      ' if (x < 0 || x >= WORLD_W || z < 0 || z >= WORLD_D || y < 0 || y >= WORLD_H) {' +
      ' __oob.push(x + "," + y + "," + z + "=" + id); } return orig(x, y, z, id); }; })()');
  raw('ModeKit.spawn = function() {};');
  const run = (s) => {/* 跨域只回 JSON 安全值（conventions §7.1-1）; 函数/符号等
      不可序列化产物归 undefined（赋值类语句的表达式值常见, 不属断言产物） */
    const v = raw(s);
    const j = JSON.stringify(v);
    return j === undefined ? undefined : JSON.parse(j);
  };
  const W = run('WORLD_W');
  const D = run('WORLD_D');
  const H = run('WORLD_H');
  const idx = (x, y, z) => (y * D + z) * W + x;
  return {
    W, D, H,
    run,
    build(sceneId) {
      if (!BUILD_SRC[sceneId]) throw new Error('未知场景 ' + sceneId);
      raw('world.clear();');
      raw(BUILD_SRC[sceneId]);
    },
    cells() {
      return Buffer.from(raw('worldCells')); /* 拷回宿主域 */
    },
    hash() {
      return crypto.createHash('sha256').update(this.cells()).digest('hex');
    },
    cell(x, y, z) {
      return run('worldCells[' + idx(x, y, z) + ']');
    },
    topBlock(x, z) {/* 列顶非空块 id（自顶向下首个非 0；全空返 0）——y 循环在
        vm 域跑, 宿主只预铺列基址 col 与层距 stride（域间不共变量） */
      const stride = D * W;
      const col = z * W + x;
      return run('(() => { for (let y = WORLD_H - 1; y >= 0; y--) {' +
        ' const b = worldCells[y * ' + stride + ' + ' + col + '];' +
        ' if (b) return b; } return 0; })()');
    },
    oob() {
      return run('[...__oob]');
    },
    flip(x, y, z) {
      raw('worldCells[' + idx(x, y, z) + '] ^= 15;');
    },
  };
}

module.exports = {mkSizedWorld, BUILD_SRC};
