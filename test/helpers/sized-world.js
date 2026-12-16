'use strict';
/* ============================================================
   sized-world 装具（world-tuning T-W1 · 测试辅助件，非 js/ 模块）
   ------------------------------------------------------------
   尺寸参数化的冒险世界 vm 装具：mkSizedWorld({size}) / mkSizedWorld({prod: true})
   每次调用新建独立 vm context，按 index.html 顺序装载引擎件与冒险系源码。
   W1c-01 起尺寸注入 = 给上下文 location.search 走 config.js 真解析器；
   W4-00 钉档约定：{size} 一律显式钉档（160 也走 ?wtSize=160 + file: 协议，
   SyncDB 与旧「无 location」同路降级）；{prod: true} = 产线路径（无 location，
   同 boot 冒烟环境）；无参调用即抛（docs/conventions.md §7）。
   开发档(size !== 160)注入的记账桩（宿主域持数组, w.lsLog()/w.fetchLog()
   取读, 断言零调用/零写入用）: localStorage = 记账假存档(setItem 记账
   不落盘——SyncDB.set 本身就直写 localStorage, 隔离验收要能抓到这条
   直写面); fetch = 记账桩(/id 与 /progress 走真 promise 链, 让 init 的
   镜像回填路径真实走通, 隔离后才零调用); setTimeout/clearTimeout = 空转
   (schedule 节流在 vm 域无时钟面, 推送断言归 fetchLog)。
   产线上下文({prod: true})与钉档上下文({size})一律不注入 localStorage /
   fetch 桩——前者环境全缺同旧, 后者 SyncDB 在 file: 下 enabled=false 早退
   (W4-00 拆解附录 A·C4: init 在发 /id 之前返回, 装载成功、槽照常注册)。
   require 缓存决定 adventure-core.js 一个 Node 进程只能实例化一个
   尺寸（装载期读 WORLD_W 等常量）——多尺寸断言一律走本装具源码装载。
   跨 vm 域产物一律 JSON 往返或 Buffer 拷贝（conventions §7.1-1）。
   越界写哨兵：装载后用检查版覆盖上下文 setBlockRaw，x/z/y 越界只记账
   不拦截（保留现网回卷语义——审计 §1.3，行为零变化）；oob() 取清单。
   T-W1 纪律：160² 七场景哨兵必须零命中，命中即现网潜伏越界写，
   上报派令方，不在票内静默修。
   ModeKit.spawn 在装具内换空转：townBuild 出生收口只落玩家出生意图，
   不写 worldCells，建场哈希零影响（装具关注点，非行为改动）。
   T-W1c W1c-00 扩面：装载链镜像 index.html 相对序补 7 件——save-slot /
   sync / world-journal-core（build.js 装载期 SyncDB.slot + mkWorldJournal）、
   modes/build.js 与 modes/tank-range.js（建造两场景与坦克场建场入口）、
   showroom-core.js（展馆账本派生，装载期零消费）。vm 域缺浏览器全局，
   注入两桩（均装载前挂）：document = fake-dom mkEl 记忆化桩（mode-kit
   顶层捕获 + build/tank 装载期 mkHotbar/mkHoldMine 构造，全部惰性不渲染）；
   Tank = 钩子注册空转桩（tank-range.js 顶层 onExplode/protect/obstacle/
   targeter 四注册，建场快照只走 SceneKit 面）。SyncDB 隔离降级（W4-00 订正：
   js/sync.js 文件尾装载期即调 SyncDB.init()——钉档上下文 file: 与产线上下文
   无 location 都是 enabled=false 让 init 早退, 不是「装具不触发 init」;
   隔离语义见拆解附录 A·C4 四形态表）。建场哈希零影响：新装七件装载期不写 worldCells。
   ============================================================ */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const {mkEl} = require('./fake-dom.js'); /* 假 DOM 唯一来源(conventions §7.2) */

const ROOT = path.join(__dirname, '..', '..');

/* index.html 冒险系装载序的必要子集（引擎件 → spawn → core → maps →
   town → dims → assembly；mode-kit 在冒险系之前）。townBuild 调用期
   解析 townAssemblyOps，town-assembly-core 在 index.html 于 dims 之后。
   W1c-00 扩：mode-kit 之后镜像 index.html 相对序补 save-slot → sync →
   world-journal-core → modes/build → modes/tank-range（build.js 装载期
   消费 SyncDB.slot/mkWorldJournal/mkHotbar 系）；dims 之后、assembly 之前
   补 showroom-core（index.html 相对位；装载期零消费）。〔W1c-06b〕dims 之后
   showroom 之前补 town-npc-anchor-core（index.html 相对位同序；NPC 锚平移
   断言需双域读表；装载期零消费零建场影响，160² 域符号面纯增）。 */
const FILES = ['js/config.js', 'js/shape-core.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/voxel.js',
  'js/scene-kit.js', 'js/prefab-kit.js', 'js/items-core.js', 'js/inventory-core.js',
  'js/craft-core.js', 'js/drops.js', 'js/cascade-core.js', 'js/mode-kit.js',
  'js/save-slot.js', 'js/sync.js', 'js/world-journal-core.js', 'js/save-migration-core.js',
  'js/build-mob-core.js', 'js/modes/build.js', 'js/modes/tank-range.js',
  /* T-FOR-06 起镜像 index.html 相对序补两件: loot-core 在 spawn-core 之后
     adventure-core 之前(建场期 advLootRegister 调用期解析前须在册),
     loot-registry 在 adventure-core 之后(顶层 advShiftAll 平移) */
  'js/adventure-spawn-core.js', 'js/adventure-loot-core.js', 'js/adventure-core.js',
  'js/adventure-loot-registry.js', 'js/adventure-junction-registry.js',
  'js/adventure-paths-core.js',
  'js/adventure-maps-core.js',
  'js/town-map-core.js', 'js/adventure-dims-core.js',
  /* T-FOR-09 建场骨架六新件全纳管, 与 index.html 六行完全同序镜像
     (T-FOR-06 b741b1b「镜像 index.html 相对序」口径): junction-registry
     紧随 loot-registry, paths-core 再随其后; 分区四件紧随 dims-core
     (advBuildWorld 新序调用期解析, 缺装即 ReferenceError)。红测试差分
     硬清单(test/adventure-core.test.js t09SkeletonFiles)strip-then-insert
     先滤除六新件再按票定序直插, 缺省清单已含亦不重装载(滤除在前, 无
     顶层 const 重复声明面)。 */
  'js/adventure-underground-core.js', 'js/adventure-north-core.js',
  'js/adventure-south-core.js',
  /* 改造 D3 §10.1 #6 地盘标记纯核心: index.html 相对位在 south-core 之后、k-core 之前
     (k-core 经 typeof 守卫消费 advTerrRing/advTerrHit; 装载期零消费零建场影响) */
  'js/adventure-territory-core.js',
  'js/adventure-k-core.js',
  'js/town-npc-anchor-core.js',
  'js/showroom-core.js', 'js/town-assembly-core.js'];

/* 七场景建场入口（建场调用与产线 loadScene(buildFn) 同形：ADV_MAPS 行
   build 与 ADV_DIMS 行 build 闭包）。W1c-00 扩面：建造两场景走
   BUILD_SCENES 行 build 闭包（同形；绕开 buildLoadScene 的 journal/spawn
   侧——快照只锁建场输出）、坦克走 buildRange。 */
const BUILD_SRC = {
  home: 'advBuildWorld()',
  desert: 'advDesertBuild()',
  snow: 'advSnowBuild()',
  swamp: 'advSwampBuild()',
  nether: 'ADV_DIMS.find((r) => r.id === "nether").build()',
  den: 'ADV_DIMS.find((r) => r.id === "den").build()',
  town: 'ADV_DIMS.find((r) => r.id === "town").build()',
  basement: 'BUILD_SCENES.find((r) => r.id === "basement").build()',
  house: 'BUILD_SCENES.find((r) => r.id === "house").build()',
  tank: 'buildRange()',
};

/* vm 域缺浏览器全局的装载桩（W1c-00）。全部「装载前挂、只服务装载与
   建场快照」：document = fake-dom mkEl 记忆化桩（mode-kit 顶层捕获 MK +
   build/tank 装载期 mkHotbar/mkHoldMine 构造，构造期零渲染）；Tank =
   钩子注册空转桩（tank-range.js 顶层四注册调用，建场只走 SceneKit 面）。 */
function mkLoadStubs() {
  const elCache = {};
  return {
    document: {
      createElement: () => mkEl(),
      getElementById: (id) => (elCache[id] = elCache[id] || mkEl()),
      body: mkEl(),
    },
    Tank: {onExplode() {}, protect() {}, obstacle() {}, targeter() {}},
    /* sync.js 顶层 pagehide 兜底注册: vm 域空转(浏览器全局, 装具无事件面) */
    addEventListener() {},
  };
}

/* W4-00 尺寸档钉档装具(拆解 §2.4 P1 URL 钉档): {size} 一律走 ?wtSize= 真解析器
   (160 也是——回归基线档, protocol 用 file: 让 SyncDB.enabled=false 走与旧
   「无 location」同路的降级, 不用补 fetch 桩); 新增 {prod: true} = 产线路径
   (无 location, 同 boot 冒烟/孩子路径——js/sync.js 的 enabled 判定 typeof
   守卫下为假, init 在发 /id 之前早退, 拆解附录 A·C4 实证); 无参调用即抛
   (钉档约定: 依赖缺省档的测试必须显式表态, docs/conventions.md §7)。
   开发档(size !== 160)注入的记账桩（宿主域持数组, w.lsLog()/w.fetchLog()
   取读, 断言零调用/零写入用）: localStorage = 记账假存档(setItem 记账
   不落盘——SyncDB.set 本身就直写 localStorage, 隔离验收要能抓到这条
   直写面); fetch = 记账桩(/id 与 /progress 走真 promise 链, 让 init 的
   镜像回填路径真实走通, 隔离后才零调用); setTimeout/clearTimeout = 空转
   (schedule 节流在 vm 域无时钟面, 推送断言归 fetchLog)。 */
function mkDevHarness(opts) {
  if (opts.prod) {
    /* 产线路径({prod: true}): 无 location 无桩——同 boot 冒烟/孩子路径环境 */
    return {ctxExtra: {}, lsLog: () => [], fetchLog: () => []};
  }
  const size = opts.size;
  /* 钉档(W4-00): 一律显式 ?wtSize= 走真解析器; 160 = 回归基线档, 走 file:
     降级(SyncDB.enabled=false, 与旧「无 location」同路); 非 160 开发档保持
     http: + 记账桩(隔离开发档, I10 验收面原样) */
  if (size === 160) {
    return {ctxExtra: {location: {search: '?wtSize=160', protocol: 'file:'}},
      lsLog: () => [], fetchLog: () => []};
  }
  const ls = [];
  const fetches = [];
  const ctxExtra = {
    location: {search: '?wtSize=' + size, protocol: 'http:'},
    localStorage: {
      setItem: (k, v) => ls.push(['set', k, String(v).length]),
      getItem: (k) => ls.push(['get', k]) && null,
      removeItem: (k) => ls.push(['remove', k]),
    },
    fetch: (url) => {
      fetches.push(String(url));
      if (String(url) === '/id') {
        return Promise.resolve({json: async () => ({id: 'wt-dev'})});
      }
      /* 镜像 blob 两键(非空即可, 形状不进断言——断言的是「零写入」) */
      return Promise.resolve({ok: true,
        json: async () => ({backpack_save: '{"v":1}', adventure_world_save: '{"_v":2}'})});
    },
    setTimeout: () => 0, /* schedule 节流空转(vm 域无时钟面; 推送归 fetchLog 断言) */
    clearTimeout: () => {},
  };
  return {ctxExtra, lsLog: () => ls.map((e) => e.slice()), fetchLog: () => fetches.slice()};
}

function mkSizedWorld(opts = {}) {
  if (!opts || (!opts.size && !opts.prod)) {
    throw new Error('mkSizedWorld 须显式定尺寸档: {size} 开发/回归档 或 {prod: true} 产线路径(W4-00 钉档约定)');
  }
  /* T-FOR-06 建场①差分缝(缺省行为零变化): {files} 显式装载清单(差分用旧
     清单排除新件), {sources} 路径→源码覆盖(git show 基线旧源码装第二个 vm
     ——impl-plan §B.3 ①「旧版源码装进第二个 vm 建场」的装具落点) */
  const files = opts.files || FILES;
  const sources = opts.sources || null;
  const ctx = vm.createContext({console: {log() {}, warn() {}, error() {}}, performance});
  Object.assign(ctx, mkLoadStubs()); /* 装载桩在全部源码装载前挂上(W1c-00) */
  const dev = mkDevHarness(opts); /* 钉档 location + 记账桩(W1c-01/W4-00; 装载前挂) */
  Object.assign(ctx, dev.ctxExtra);
  for (const f of files) {
    const src = (sources && sources[f] !== undefined) ? sources[f] :
      fs.readFileSync(path.join(ROOT, f), 'utf8');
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
    lsLog: dev.lsLog, /* 开发档记账读取器(W1c-01 I10; 产线/钉档恒空) */
    fetchLog: dev.fetchLog,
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

module.exports = {mkSizedWorld, BUILD_SRC, FILES};
