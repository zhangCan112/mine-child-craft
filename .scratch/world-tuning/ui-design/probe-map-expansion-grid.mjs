// 取样步长核查探针(只读, 非交付物; design-lead 2026-11-25 纪律): W1-3 稿里的
// 门槛 / 边界 / 密度类数字逐项带「步长 / 网格 + 取样范围 + 边界两侧各一样」。
// 与 probe-map-expansion.mjs 同一装载序(真引擎件, vm 装载, 只读不写仓库文件);
// 报告写到 ui-design/ 下的 probe-map-expansion-grid.out-*.txt(UTF-8), stdout 只打 ASCII。
// 用法: node .scratch/world-tuning/ui-design/probe-map-expansion-grid.mjs [repoRoot] [size] [unlocked|locked] [treeNear]
//   treeNear = 新区近圈橡树概率覆盖值(密度候选扫用; 缺省不覆盖)。
// 文件名避开 *.test.js / test- 前缀 / test/ 目录(node --test 不收)。
// 修订: r1(2026-11-25) 首版。书写时自纠四处(未出数即改): 步行线逐格判定式、线3/线4 终点、
//   散花分箱键、步行线终点口径(统一取「到触发线」)。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(process.argv[2] || path.join(HERE, '../../..'));
const SIZE = parseInt(process.argv[3] || '160', 10);
const UNLOCKED = (process.argv[4] || 'unlocked') !== 'locked';
const TREE_NEAR = process.argv[5] ? parseFloat(process.argv[5]) : null;
// 可选入参 6 / 7 / 8: 近圈花 / 远圈花 / 远圈树 的每格概率覆盖(设计值取样用; 省略 = 用工程槽值)
const numArg = (i) => (process.argv[i] ? parseFloat(process.argv[i]) : null);
const FLOWER_NEAR = numArg(6), FLOWER_FAR = numArg(7), TREE_FAR = numArg(8);
const FILES = ['js/config.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/light-core.js', 'js/updraft-core.js',
  'js/voxel.js', 'js/cascade-core.js', 'js/fluid-core.js', 'js/mesh-core.js', 'js/texture-atlas.js', 'js/scene-kit.js',
  'js/prefab-kit.js', 'js/drops.js', 'js/items-core.js', 'js/inventory-core.js', 'js/craft-core.js',
  'js/adventure-spawn-core.js', 'js/adventure-core.js', 'js/adventure-maps-core.js'];

const ctx = vm.createContext({console: {log() {}, warn() {}, error(e) { throw e; }}, performance,
  location: {search: `?wtDemo=1&wtSize=${SIZE}`}});
for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, {filename: f});
const run = (s) => vm.runInContext(s, ctx);

if (UNLOCKED) run('advSetEdgeBarriersHidden(true)');
if (TREE_NEAR !== null && run('typeof ADV_NEWLAND !== "undefined"')) run('ADV_NEWLAND.tree.near = ' + TREE_NEAR);
if (run('typeof ADV_NEWLAND !== "undefined"')) {
  if (FLOWER_NEAR !== null) run('ADV_NEWLAND.flower.near = ' + FLOWER_NEAR);
  if (FLOWER_FAR !== null) run('ADV_NEWLAND.flower.far = ' + FLOWER_FAR);
  if (TREE_FAR !== null) run('ADV_NEWLAND.tree.far = ' + TREE_FAR);
}
run('advBuildWorld()');

// 外层是模板串: 内层一律字符串拼接, 不用模板字面量。
const R = run(`(()=>{
  const W = WORLD_W, D = WORLD_D, G = ADV_GROUND, N = W * D;
  const out = {};
  const hasGeom = typeof ADV_EDGE_GEOM !== 'undefined';
  const hasRim = typeof advNewlandRim === 'function';
  const hasBand = typeof advNewlandBand === 'function';
  const O = hasGeom ? ADV_O : {x: 0, z: 0};
  out.W = W; out.D = D; out.o = {x: O.x, z: O.z};
  const g = hasGeom ? ADV_EDGE_GEOM : null;
  const rect = g ? {north: g.north.rect, south: g.south.rect, west: g.west.rect, east: g.east.rect}
    : {north: {z1: 0, z2: 23}, south: {z1: D - 32, z2: D - 1}, west: {x1: 0, x2: 31}, east: {x1: W - 32, x2: W - 1}};
  out.rect = rect;
  const gates = g ? g.homeGates : ADV_HOME_EDGE_GATES;
  out.gates = gates;
  const openZ = g ? g.east.openZ : (typeof ADV_TOWN_GATE_OPEN_Z !== 'undefined' ? ADV_TOWN_GATE_OPEN_Z : [74 + O.z, 75 + O.z]);
  const fenceX = g ? g.east.fenceX : W - 3;
  const hut = (typeof ADV_HUT !== 'undefined') ? ADV_HUT : {x1: 58 + O.x, x2: 64 + O.x, z1: 78 + O.z, z2: 84 + O.z};
  const hutC = (typeof ADV_HUT_C !== 'undefined') ? ADV_HUT_C : {x: (hut.x1 + hut.x2) / 2, z: (hut.z1 + hut.z2) / 2};
  const ringCore = (typeof ADV_RING !== 'undefined') ? ADV_RING.CORE : 18;
  const meadow = (typeof ADV_MEADOW !== 'undefined') ? ADV_MEADOW : {cx: 72 + O.x, cz: 126 + O.z, r: 11};
  const solid = (id) => !!id && BLOCKS[id].solid !== false;
  const isFluid = (id) => { const b = BLOCKS[id]; return !!(id && b && b.fluid !== undefined && b.fluid !== false); };
  const TREE = {5: 1, 7: 1, 74: 1};
  const nm = (id) => id ? (id + ':' + (BLOCKS[id] ? BLOCKS[id].name : '?')) : '0';
  const hex = (c) => '#' + c.map((v) => ('0' + Math.round(v * 255).toString(16)).slice(-2)).join('');
  const range = (a, b) => { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; };
  const pct = (v) => (Math.round(v * 1000) / 10) + '%';
  const r1 = (v) => Math.round(v * 10) / 10;
  // 地表 = 自 y=44 向下, 跳过空气 / 水 / 地被(solid:false) / 树冠与树干, 第一个实心块(r3 同款); 另记树冠叶 id
  const ground = (x, z) => {
    let water = 0, trunk = 0, cover = 0, leafId = 0;
    for (let y = 44; y >= 20; y--) {
      const id = getBlock(x, y, z);
      if (!id) continue;
      if (isFluid(id)) { water++; continue; }
      if (TREE[id]) { if (!leafId && id !== 5) leafId = id; if (id === 5) trunk++; continue; }
      if (!solid(id)) { if (!cover) cover = id; continue; }
      return {y, id, water, trunk, cover, leafId};
    }
    return {y: -1, id: 0, water, trunk, cover, leafId};
  };
  // 站立面(r3 同款): 候选 = 实心且其上两格可通行; 取离地平 ±3 内最低者
  const floorUp = (x, z, yMax = 42) => {
    const cands = [];
    for (let y = 20; y <= yMax; y++) {
      if (!solid(getBlock(x, y, z))) continue;
      if (!solid(getBlock(x, y + 1, z)) && !solid(getBlock(x, y + 2, z))) cands.push(y);
    }
    if (!cands.length) return {y: null, id: 0, water: 0};
    const y = cands.find((c) => Math.abs(c - G) <= 3); const fy = (y === undefined) ? cands[0] : y;
    let water = 0; for (let k = fy + 1; k <= fy + 2; k++) if (isFluid(getBlock(x, k, z))) water++;
    return {y: fy, id: getBlock(x, fy, z), water};
  };
  const RN = ['core', 'coreRing', 'near', 'far', 'bandN', 'bandS', 'bandW', 'bandE'];
  const inCore = (x, z) => { const cx = x - O.x, cz = z - O.z; return cx >= 32 && cx < 128 && cz >= 24 && cz < 128; };
  const regionOf = (x, z) => {
    if (z <= rect.north.z2) return 4;
    if (z >= rect.south.z1) return 5;
    if (x <= rect.west.x2) return 6;
    if (x >= rect.east.x1) return 7;
    if (inCore(x, z)) return Math.hypot(x - hutC.x, z - hutC.z) <= ringCore ? 1 : 0;
    if (hasBand) return advNewlandBand(x, z) === 'near' ? 2 : 3;
    return -1;
  };
  // ---- 逐格穷举(步长 1 格, 范围 = 全图每一格) ----
  const sid = new Int16Array(N), sy = new Int16Array(N), sreg = new Int8Array(N);
  const trunks = []; const flowers = []; const tufts = [];
  const rim = hasRim ? new Int8Array(N) : null;
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
    const i = x * D + z; const gd = ground(x, z);
    sid[i] = gd.id; sy[i] = gd.y; sreg[i] = regionOf(x, z);
    if (hasRim) rim[i] = advNewlandRim(x, z);
    if (gd.trunk >= 2) trunks.push({x, z, leaf: gd.leafId, reg: sreg[i]});
    if (gd.cover === 61 || gd.cover === 62) flowers.push({x, z, reg: sreg[i], id: gd.cover});
    if (gd.cover === 40) tufts.push({x, z, reg: sreg[i]});
  }
  const cellsBy = {}; for (let i = 0; i < N; i++) cellsBy[RN[sreg[i]] || '?'] = (cellsBy[RN[sreg[i]] || '?'] || 0) + 1;
  out.cellsBy = cellsBy;
  const ov = Math.max(0, 48 - O.x);
  out.rings = '新区进深 o=' + O.x + ': 近圈进深(自带内缘起) = min(32, o) ; 远圈进深 = max(0, o−32) ; 屏障 rimW=16 格贴带内缘(北 / 西环带占带内缘外第 2..17 格, 南 / 东环带占第 1..16 格) → 压进近圈的格数: 南 / 东 ' + ov + ' 格、北 / 西 ' + Math.max(0, ov - 1) + ' 格(实测压进近圈的屏障格数见 C0 行「按圈」)';
  // ---- A. 带边界两侧(步长 1: 整行 / 整列逐格; 范围 = 带内缘两侧各 4 行 / 列; 只取中段避开四角) ----
  const histRow = (z, x0, x1) => { const h = {}; for (let x = x0; x <= x1; x++) { const id = sid[x * D + z]; h[id] = (h[id] || 0) + 1; }
    return Object.entries(h).sort((a, b) => b[1] - a[1]).slice(0, 4).map((e) => nm(+e[0]) + '×' + e[1]).join(' '); };
  const histCol = (x, z0, z1) => { const h = {}; for (let z = z0; z <= z1; z++) { const id = sid[x * D + z]; h[id] = (h[id] || 0) + 1; }
    return Object.entries(h).sort((a, b) => b[1] - a[1]).slice(0, 4).map((e) => nm(+e[0]) + '×' + e[1]).join(' '); };
  const xm0 = rect.west.x2 + 1, xm1 = rect.east.x1 - 1, zm0 = rect.north.z2 + 1, zm1 = rect.south.z1 - 1;
  out.bandEdge = {
    north: range(rect.north.z2 - 3, rect.north.z2 + 4).map((z) => 'z' + z + (z <= rect.north.z2 ? '[带]' : '[带外]') + ': ' + histRow(z, xm0, xm1)),
    south: range(rect.south.z1 - 4, rect.south.z1 + 3).map((z) => 'z' + z + (z >= rect.south.z1 ? '[带]' : '[带外]') + ': ' + histRow(z, xm0, xm1)),
    west: range(rect.west.x2 - 3, rect.west.x2 + 4).map((x) => 'x' + x + (x <= rect.west.x2 ? '[带]' : '[带外]') + ': ' + histCol(x, zm0, zm1)),
    east: range(rect.east.x1 - 4, rect.east.x1 + 12).map((x) => 'x' + x + (x >= rect.east.x1 ? '[带]' : '[带外]') + ': ' + histCol(x, zm0, zm1)),
  };
  // ---- B. 东带开间与门楼(步长 1: 开间 z ± 3 逐格; 三列: 门楼 / 栅栏线 / 门墩) ----
  const colAt = (x, z) => { const fu = floorUp(x, z); return (fu.y === null ? 'X' : '' + fu.y + (fu.water ? '~' : '')) + '/' + nm(sid[x * D + z]); };
  out.eastOpen = range(openZ[0] - 3, openZ[1] + 3).map((z) => 'z' + z + '[内容 ' + (z - O.z) + ']: 门楼 x' + (fenceX - 1) + '=' + colAt(fenceX - 1, z) + ' | 栅栏线 x' + fenceX + '=' + colAt(fenceX, z) + ' | 门墩 x' + (fenceX - 3) + '=' + colAt(fenceX - 3, z));
  // ---- C. 屏障 ----
  if (hasRim) {
    const RC = out.rim = [];
    const js = (o) => JSON.stringify(o);
    const h0 = ADV_NEWLAND.rimH, w0 = ADV_NEWLAND.rimW, g0 = ADV_NEWLAND.rimGap;
    const isNL = (i) => sreg[i] === 2 || sreg[i] === 3;
    const sg = (k) => (k > 0 ? '+' + k : '' + k);
    // 东向主路两行(z=openZ)的归零条件独立于 rimGap, 且离北 / 南环带远(不在角部): 取相邻行代替(同 e 同值)
    const pureAt = (x, z) => { if (z === openZ[0]) z -= 1; else if (z === openZ[1]) z += 1; return advNewlandRim(x, z); };
    // C0. 纯剖面(门洞走廊与主路两行都关): 引擎函数配 rimGap=-1, 全图逐格
    ADV_NEWLAND.rimGap = -1;
    const pure = new Int8Array(N);
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) pure[x * D + z] = pureAt(x, z);
    const inBand = (x, z) => z <= rect.north.z2 || z >= rect.south.z1 || x <= rect.west.x2 || x >= rect.east.x1;
    const fullAt = (h) => { ADV_NEWLAND.rimH = h; let mx = 0, bad = 0, endMax = 0, endBad = 0; for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) { const r = pureAt(x, z); for (let k = 0; k < 2; k++) { const nx = k === 0 ? x + 1 : x, nz = k === 0 ? z : z + 1; if (nx >= W || nz >= D) continue; const q = pureAt(nx, nz); const d = Math.abs(r - q); const bi = inBand(x, z), bj = inBand(nx, nz); if (bi && bj) continue;
      if (bi !== bj) { if (d > endMax) endMax = d; if (d > 1) endBad++; continue; }
      if (d > mx) mx = d; if (d > 1) bad++; } } ADV_NEWLAND.rimH = h0; return 'rimH=' + h + ': 新区 ↔ 新区邻对 最大相邻高差=' + mx + ' 超 1 的邻对=' + bad + ' | 新区 ↔ 带内邻对(环带端头横截面) 最大高差=' + endMax + ' 超 1 的邻对=' + endBad; };
    // C1. 纯剖面的 rimH 门槛: 解析枚举(一维剖面 e=1..rimW 逐格, 两端各补一格 0; 角部两环取 max 不放大邻差)
    const prof1 = (w, h) => { const f = [0]; for (let e = 1; e <= w; e++) f.push(Math.round(h * (1 - Math.abs(2 * e - w) / w))); f.push(0); return f; };
    const maxDiff1 = (f) => { let m = 0; for (let k = 1; k < f.length; k++) m = Math.max(m, Math.abs(f[k] - f[k - 1])); return m; };
    let ub16 = 0;
    RC.push('C1 纯剖面门槛(解析枚举: 一维剖面 e=1..rimW 逐格, 两端各补一格 0; 走廊与主路两行都关): ' + [8, 12, 16, 20, 24, 32].map((w) => {
      const ok = []; const no = []; for (let h = 1; h <= 16; h++) { if (maxDiff1(prof1(w, h)) <= 1) ok.push(h); else no.push(h); }
      const ub = ok.length ? ok[ok.length - 1] : 0; if (w === 16) ub16 = ub;
      let nxt = '无'; for (let h = ub + 1; h <= 16; h++) { if (no.indexOf(h) >= 0) { nxt = 'rimH=' + h + ' 最大差=' + maxDiff1(prof1(w, h)); break; } }
      return 'rimW=' + w + ' 满足的 rimH(枚举 1..16)=' + (ok.length ? ok.join(',') : '无') + ' · 上界=' + ub + '(最大差 ' + (ub ? maxDiff1(prof1(w, ub)) : '—') + ') · 上界外第一档 ' + nxt + (ok.length < ub ? ' · 上界以内不满足的=' + no.filter((h) => h < ub).join(',') : '');
    }).join(' | ') + ' ; 现值剖面 rimW=' + w0 + ' rimH=' + h0 + '=' + prof1(w0, h0).slice(1, -1).join(','));
    RC.push('C1b 纯剖面全图逐格验证(rimW=16, rimGap=-1, 主路两行取相邻行; 全图每一格 4 邻; 新区 ↔ 带内的邻对单列, 因为环带端头撞在带矩形上、与剖面无关): ' + [h0, ub16, ub16 + 1].filter((h, k2, a) => a.indexOf(h) === k2).map(fullAt).join(' | '));
    ADV_NEWLAND.rimGap = g0;
    // 被走廊 / 主路切零的屏障格(cut): 纯剖面 > 0 而现状 = 0
    const cut = new Uint8Array(N); const cutBy = {}; const rh = {}; const rhBy = {}; let rimCells = 0;
    for (let i = 0; i < N; i++) { if (rim[i] > 0) { rimCells++; rh[rim[i]] = (rh[rim[i]] || 0) + 1; const rg = RN[sreg[i]] || '?'; rhBy[rg] = (rhBy[rg] || 0) + 1; } if (pure[i] > 0 && rim[i] === 0) { cut[i] = 1; const rg = RN[sreg[i]] || '?'; cutBy[rg] = (cutBy[rg] || 0) + 1; } }
    const cutN = Object.values(cutBy).reduce((a, b) => a + b, 0);
    // C2 / C2b / C3 / C3b: 一次遍历, 全图逐格 4 邻
    const H = new Int16Array(N); for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) H[x * D + z] = advHeightAt(x, z);
    let rimMax = 0; const rimHist = {}; let surfMax = 0, surfBad = 0, surfPairs = 0; const surfKind = {};
    let flatMax = 0, flatPairs = 0, slopeMax = 0, slopePairs = 0, wallBad = 0, stackBad = 0, baseMax = 0; const stackHist = {}; const stackBy = {}; const wallHist = {}; const ex = [];
    let endBad = 0; const endHist = {};
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
      const i = x * D + z;
      for (let k = 0; k < 2; k++) {
        const j = k === 0 ? (x + 1 < W ? i + D : -1) : (z + 1 < D ? i + 1 : -1);
        if (j < 0) continue;
        const dr = Math.abs(rim[i] - rim[j]); if (dr > rimMax) rimMax = dr; if (dr > 0) rimHist[dr] = (rimHist[dr] || 0) + 1;
        if (inBand(x, z) !== inBand(k === 0 ? x + 1 : x, k === 0 ? z : z + 1)) { const hp = Math.max(rim[i], rim[j]); if (hp > 0) endHist[hp] = (endHist[hp] || 0) + 1; if (hp >= 2) endBad++; }
        const db = Math.abs((H[i] - rim[i]) - (H[j] - rim[j])); if (db > baseMax) baseMax = db;
        if (cut[i] !== cut[j]) { const hp = cut[i] ? pure[j] : pure[i]; wallHist[hp] = (wallHist[hp] || 0) + 1; if (hp >= 2) wallBad++; }
        if (!isNL(i) || !isNL(j)) continue;
        const ds = Math.abs(sy[i] - sy[j]); surfPairs++; if (ds > surfMax) surfMax = ds;
        if (ds > 1) { surfBad++; const kd = (cut[i] || cut[j]) ? '走廊/主路侧壁' : (rim[i] > 0 || rim[j] > 0) ? '屏障坡上' : '平地'; surfKind[kd] = (surfKind[kd] || 0) + 1; }
        const d = Math.abs(H[i] - H[j]);
        if (rim[i] > 0 || rim[j] > 0) { slopePairs++; if (d > slopeMax) slopeMax = d;
          if (d > 1 && cut[i] === cut[j]) { stackBad++; stackHist[d] = (stackHist[d] || 0) + 1; const rg = RN[sreg[i]]; stackBy[rg] = (stackBy[rg] || 0) + 1; if (ex.length < 8) ex.push(rg + ' c' + (x - O.x) + ',' + (z - O.z) + ' 基底' + sg(H[i] - rim[i]) + '/' + sg(H[j] - rim[j]) + ' 屏障' + rim[i] + '/' + rim[j] + ' ' + nm(sid[i]) + '|' + nm(sid[j])); } }
        else { flatPairs++; if (d > flatMax) flatMax = d; }
      }
    }
    const overN = Object.keys(rimHist).map(Number).filter((d) => d > 1).reduce((a, d) => a + rimHist[d], 0);
    const dN = rect.north.z2 + 1, dS = rect.south.z1;
    RC.push('C0 现状(rimW=' + w0 + ' rimH=' + h0 + ' rimGap=' + g0 + '; 全图逐格穷举, 4 邻): 屏障格(高 > 0)=' + rimCells + ' 按圈 ' + js(rhBy) + ' | 高度直方图(高:格数)=' + js(rh) + ' | 屏障加高 最大相邻高差=' + rimMax + ' 邻差分布(差:邻对)=' + js(rimHist) + ' | 被门洞走廊 / 东向主路切零的屏障格=' + cutN + ' ' + js(cutBy) + ' | 东向主路行离北 / 南环带 ' + (openZ[0] - dN + 1) + ' / ' + (dS - openZ[1]) + ' 格(须 > rimW=' + w0 + ' 才不落角部)');
    const nE = (v) => '世界 ' + v;
    const xE1 = rect.east.x1, zS1 = rect.south.z1;
    RC.push('C2 门洞走廊侧壁(现状; 全图逐格穷举, 4 邻): 走廊 = 本向门轴 ± rimGap(' + g0 + ')内屏障归零, 在脊线高度直接切齐; 走廊边(切零格 ↔ 未切格)按壁高(= 未切时的屏障高)计的邻对(壁高:邻对)=' + js(wallHist) + ' ⇒ 壁高 ≥ 2 的直立面邻对=' + wallBad);
    RC.push('C2b 环带端头(现状; 全图逐格穷举, 4 邻): 屏障环带沿边方向的两端直接撞在相邻带矩形上(沿边方向无收坡); 新区 ↔ 带内 邻对按屏障高(高:邻对)=' + js(endHist) + ' ⇒ 高 ≥ 2 的直立面邻对=' + endBad + ' | 端头 8 处(每处 16 格宽, 其中高 2 的 6 格、高 3 的 3 格): ' +
      '北环带 ' + nE('z=' + (rect.north.z2 + 2) + '..' + (rect.north.z2 + 1 + w0)) + ' 的西端 ' + nE('x=32(邻 x=31)') + ' / 东端 ' + nE('x=' + (xE1 - 1) + '(邻 x=' + xE1 + ')') + ' ; ' +
      '南环带 ' + nE('z=' + (zS1 - w0) + '..' + (zS1 - 1)) + ' 的西端 ' + nE('x=32(邻 x=31)') + ' / 东端 ' + nE('x=' + (xE1 - 1) + '(邻 x=' + xE1 + ')') + ' ; ' +
      '西环带 ' + nE('x=33..' + (32 + w0)) + ' 的北端 ' + nE('z=24(邻 z=23)') + ' / 南端 ' + nE('z=' + (zS1 - 1) + '(邻 z=' + zS1 + ')') + ' ; ' +
      '东环带 ' + nE('x=' + (xE1 - w0) + '..' + (xE1 - 1)) + ' 的北端 ' + nE('z=24(邻 z=23)') + ' / 南端 ' + nE('z=' + (zS1 - 1) + '(邻 z=' + zS1 + ')') +
      ' | 对账: 屏障自身「相邻高差 > 1」的邻对=' + overN + ' = 走廊边 ' + wallBad + ' + 环带端头 ' + endBad + ' ' + (overN === wallBad + endBad ? '(闭合)' : '(不闭合, 差 ' + (overN - wallBad - endBad) + ')'));
    RC.push('C3 新区纯地形(advHeightAt = 基底 + 屏障, 不含建筑; 近 + 远圈, 逐格穷举, 4 邻): 平地(两格屏障都 0) 邻对=' + flatPairs + ' 最大相邻高差=' + flatMax + ' | 屏障坡上(任一格屏障 > 0) 邻对=' + slopePairs + ' 最大相邻高差=' + slopeMax + ' 超 1 的邻对=' + stackBad + ' ' + js(stackHist) + ' 按圈 ' + js(stackBy) + '(成因: 丘体噪声坡向与屏障坡向同向, 基底差 1 + 屏障差 1)' + (ex.length ? ' 例: ' + ex.join(' ; ') : '') + ' | 基底(= advHeightAt − 屏障; 全图含核与带, 逐格穷举, 4 邻): 最大相邻高差=' + baseMax);
    RC.push('C3b 新区实际地表(方块顶面 y; 含建筑 / 树 / 雪被等; 近 + 远圈, 逐格穷举, 4 邻): 邻对=' + surfPairs + ' 最大相邻高差=' + surfMax + ' 超 1 的邻对=' + surfBad + ' 归类=' + js(surfKind));
    const axN = gates.north.px, axS = gates.south.px, azW = gates.west.pz, azE = Math.floor(gates.east.pz);
    const baseAt = (x, z) => advHeightAt(x, z) - advNewlandRim(x, z);
    const axisProf = (label, at) => { const b = [], p = [], n = []; for (let e = 0; e <= w0 + 1; e++) { const q = at(e); b.push(sg(baseAt(q[0], q[1]))); p.push(pure[q[0] * D + q[1]]); n.push(sid[q[0] * D + q[1]]); }
      return 'C4 ' + label + ' 门轴剖面 e=0..' + (w0 + 1) + '(步长 1; e = 离本向带内缘行的行数, e=0 即带内缘行本身; 引擎的环带距离 = e − 1, 屏障占 e=2..' + (w0 + 1) + '): 基底=' + b.join(',') + ' | 两侧壁高(未切时的屏障高)=' + p.join(',') + ' | 地表块 id=' + n.join(','); };
    RC.push(axisProf('北(世界 x=' + axN + ', z=' + rect.north.z2 + '+e)', (e) => [axN, rect.north.z2 + e]));
    RC.push(axisProf('南(世界 x=' + axS + ', z=' + rect.south.z1 + '−e)', (e) => [axS, rect.south.z1 - e]));
    RC.push(axisProf('西(世界 x=' + rect.west.x2 + '+e, z=' + azW + ')', (e) => [rect.west.x2 + e, azW]));
    RC.push(axisProf('东(世界 x=' + rect.east.x1 + '−e, z=' + azE + ')', (e) => [rect.east.x1 - e, azE]));
    const crest = (label, fn) => { const a = []; for (let s = -10; s <= 10; s++) a.push(fn(s)); return label + ' 沿边 s=-10..+10(步长 1): ' + a.join(''); };
    const zN = rect.north.z2 + 1 + 8, zS = rect.south.z1 - 8, xW = rect.west.x2 + 1 + 8, xE = rect.east.x1 - 8;
    RC.push(crest('C5 北 脊线 z=' + zN + '(门轴 x=' + gates.north.px + ')', (s) => rim[(gates.north.px + s) * D + zN]));
    RC.push(crest('C5 南 脊线 z=' + zS + '(门轴 x=' + gates.south.px + ')', (s) => rim[(gates.south.px + s) * D + zS]));
    RC.push(crest('C5 西 脊线 x=' + xW + '(门轴 z=' + gates.west.pz + ')', (s) => rim[xW * D + (gates.west.pz + s)]));
    RC.push(crest('C5 东 脊线 x=' + xE + '(门 pz=' + gates.east.pz + ' 落在半格, s=0 取 z=' + Math.round(gates.east.pz + 0.5) + ')', (s) => rim[xE * D + (Math.round(gates.east.pz + 0.5) + s)]));
    const prof = []; for (let e = 1; e <= w0; e++) prof.push(advNewlandRim(xW - 8 + e, O.z + 100));
    RC.push('C6 西向离门剖面 e=1..' + w0 + '(步长 1, 世界 z=' + (O.z + 100) + '): ' + prof.join(','));
  }
  // ---- D. 门落点沿边扫描(步长 1, 沿边 ±64 = 129 个位置; 每个位置取落点 AABB(0.6 宽)盖住的 2 或 4 格) ----
  const TERRAIN = {1: 1, 2: 1, 3: 1};
  // 落点格的落地状态。地面顶 = 自 y24 向下首个实心格起、向上连续的实心地形格的最高一格; rel = 地面顶 − y24
  // (0 = 平; 负 = 低; 正 = 埋)。r2 起只报 rel: 旧版的 k(自 y24 向下首个实心格 − y24)被埋时恒为 0, 不能当高度读。
  const landCell = (x, z) => {
    let fy = null, fid = 0; for (let y = G; y >= G - 3; y--) { const id = getBlock(x, y, z); if (solid(id)) { fy = y; fid = id; break; } }
    if (fy === null) return {k: null, sym: 'x', fid, rel: null, topId: 0};
    const k = fy - G; let air = true, fluid = false, thing = false, buriedTo = k;
    for (let y = fy + 1; y <= G + 3; y++) { const id = getBlock(x, y, z); if (!solid(id)) { if (isFluid(id)) fluid = true; continue; } air = false; if (TERRAIN[id]) buriedTo = y - G; else thing = true; }
    let top = fy; while (top < G + 8 && TERRAIN[getBlock(x, top + 1, z)] && solid(getBlock(x, top + 1, z))) top++;
    let sym;
    if (thing && buriedTo <= 0) sym = 'x'; else if (buriedTo >= 2) sym = '#'; else if (buriedTo === 1) sym = '+'; else if (fluid) sym = '~'; else if (!air) sym = 'x';
    else if (k === 0) sym = '='; else if (k === -1) sym = '-'; else sym = '_';
    return {k, sym, fid, rel: top - G, topId: getBlock(x, top, z)};
  };
  const RANK = {'#': 7, '+': 6, 'x': 5, '~': 4, '_': 3, '-': 2, '=': 1};
  const worst = (a, b) => (RANK[a] >= RANK[b] ? a : b);
  const off = (k) => ((k === null || k === undefined) ? '--' : (k > 0 ? '+' + k : '' + k));
  const SPAN = 64;
  const scanGate = (label, anchor, cellsAt) => { const syms = []; const tops = []; const ids = []; const runs = []; let st = -SPAN; let cur = null;
    for (let s = -SPAN; s <= SPAN; s++) { const cs = cellsAt(s); let sym = cs[0].sym; for (const c of cs.slice(1)) sym = worst(sym, c.sym); syms.push(sym); tops.push(cs.map((c) => off(c.rel)).join('/')); ids.push(cs.map((c) => c.sym + ':' + c.topId).join('/'));
      if (sym !== '=' && sym !== '-') { if (cur === '=') { runs.push('s' + st + '..' + (s - 1)); cur = null; } } else if (cur === null) { cur = '='; st = s; } }
    if (cur === '=') runs.push('s' + st + '..' + SPAN);
    const good = syms.filter((v) => v === '=' || v === '-').length;
    return [label + ' 沿边 s=-' + SPAN + '..+' + SPAN + '(步长 1, ' + (2 * SPAN + 1) + ' 个位置; s = 离门轴的沿边格数; 每位置 = 所取格里较差的一格; = 平y24 · - 低1 · _ 低2 · + 埋1 · # 埋≥2 · x 脚/头格有物件 · ~ 水; s 的正方向 = 世界 x 或 z 增大)',
      '   ' + syms.join('') + '  | 各态位置数: ' + ['=', '-', '_', '+', '#', 'x', '~'].map((c) => c + ':' + syms.filter((v) => v === c).length).join(' ') + ' | 达标(= 与 -)=' + good + '/' + (2 * SPAN + 1) + ' | 达标连续段: ' + (runs.length ? runs.join(' ') : '无') + ' | 现锚 = s' + anchor.join('') + '(身体宽 0.6, 只盖这一个沿边位置): 态 ' + anchor.map((s) => syms[s + SPAN]).join('') + ' · 各格地面顶相对 y24 = ' + anchor.map((s) => tops[s + SPAN]).join(' ') + ' · 各格 态:顶面块id = ' + anchor.map((s) => ids[s + SPAN]).join(' '),
      '   现锚附近 s=-6..+8 各位置的地面顶相对 y24 的高度(逐格, 顺序同所取格; 0 = 平, 负 = 低, 正 = 埋): ' + range(-6, 8).map((s) => 's' + s + '=' + tops[s + SPAN]).join(' ')]; };
  out.landingScan = [].concat(
    scanGate('北 [带外第 2..3 格 z=' + (rect.north.z2 + 2) + ',' + (rect.north.z2 + 3) + '; 门轴 x=' + gates.north.px + '; 沿边 = 世界 x]', [2], (s) => [landCell(gates.north.px + s, rect.north.z2 + 2), landCell(gates.north.px + s, rect.north.z2 + 3)]),
    scanGate('南 [带外第 2..3 格 z=' + (rect.south.z1 - 3) + ',' + (rect.south.z1 - 2) + '; 门轴 x=' + gates.south.px + '; 沿边 = 世界 x]', [2], (s) => [landCell(gates.south.px + s, rect.south.z1 - 3), landCell(gates.south.px + s, rect.south.z1 - 2)]),
    scanGate('西 [带外第 2..3 格 x=' + (rect.west.x2 + 2) + ',' + (rect.west.x2 + 3) + '; 门轴 z=' + gates.west.pz + '; 沿边 = 世界 z]', [2], (s) => [landCell(rect.west.x2 + 2, gates.west.pz + s), landCell(rect.west.x2 + 3, gates.west.pz + s)]),
    scanGate('东 [门墩 x=' + (fenceX - 3) + ' 与其内侧 x=' + (fenceX - 2) + '(内侧一列是保守加看, 不在身体盖住的格里), 开间两行 z=' + openZ.join(',') + '; 沿边 = 世界 z]', [0], (s) => [landCell(fenceX - 3, openZ[0] + s), landCell(fenceX - 3, openZ[1] + s), landCell(fenceX - 2, openZ[0] + s), landCell(fenceX - 2, openZ[1] + s)]));
  // ---- E. 新区基底高度直方图(逐格穷举; 基底 = advHeightAt − 屏障加高) ----
  if (hasRim && typeof advHeightAt === 'function') {
    const hs = {near: {}, farFlat: {}, rim: {}};
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) { const i = x * D + z; const r = sreg[i]; if (r !== 2 && r !== 3) continue; const b = advHeightAt(x, z) - rim[i]; const h = r === 2 ? hs.near : (rim[i] > 0 ? hs.rim : hs.farFlat); h[b] = (h[b] || 0) + 1; }
    const fmt = (h) => { const tot = Object.values(h).reduce((a, b) => a + b, 0); if (!tot) return '格数=0'; const up = Object.entries(h).filter((e) => +e[0] >= 1).reduce((a, e) => a + e[1], 0); const dn = Object.entries(h).filter((e) => +e[0] <= -1).reduce((a, e) => a + e[1], 0);
      return '格数=' + tot + ' ' + Object.keys(h).map(Number).sort((a, b) => a - b).map((k) => off(k) + ':' + h[k] + '(' + pct(h[k] / tot) + ')').join(' ') + ' | ≥+1(落点会被埋)=' + pct(up / tot) + ' =0=' + pct((tot - up - dn) / tot) + ' ≤-1(落点偏低)=' + pct(dn / tot); };
    out.heightHist = {near: fmt(hs.near), farFlat: fmt(hs.farFlat), rim: fmt(hs.rim)};
  }
  // ---- F. 天/雾轴测(步长 1, 离边 0..72 格; 沿边位置 = 步行线用的那条) ----
  if (typeof advEdgeSkyAt === 'function') {
    const eff = (m) => 'near' + Math.round(90 + (4 - 90) * m) + '/far' + Math.round(230 + (36 - 230) * m);
    const axis = (label, at) => { const marks = []; const runs = []; let last = null; let start = 0;
      for (let d = 0; d <= 72; d++) { const p = at(d); const m = advEdgeSkyAt(p[0], p[1]); const q = Math.round(m.fog * 100);
        if (d % 4 === 0) marks.push('d' + d + ':' + q + '%(' + eff(m.fog) + (m.dir ? ' 主导' + m.dir : '') + hex(m.sky) + ')');
        if (last === null) last = q; else if (q !== last) { runs.push('d' + start + '-' + (d - 1) + '=' + last); start = d; last = q; } }
      runs.push('d' + start + '-72=' + last);
      return [label + ' 离边 0..72 雾浓度(百分位, 步长 1)游程: ' + runs.join(' '), '   标记: ' + marks.join(' ')]; };
    out.skyAxis = [].concat(
      axis('北(x=内容68)', (d) => [O.x + 68, d]),
      axis('南(x=内容67)', (d) => [O.x + 67, D - 1 - d]),
      axis('西(z=内容86)', (d) => [d, O.z + 86]),
      axis('东(z=内容75)', (d) => [W - 1 - d, O.z + 75]),
      axis('角·西北(x=z=离边 d)', (d) => [d, d]));
  }
  // ---- G. 雾化表(解析: 引擎曲线 smoothstep(fogNear, fogFar, 视深), 视深 ≈ 正对边的水平距离) ----
  const smooth = (r, near, far) => { const t = Math.max(0, Math.min(1, (r - near) / (far - near))); return t * t * (3 - 2 * t); };
  const fogAt = (x, z) => { const m = (typeof advEdgeSkyAt === 'function') ? advEdgeSkyAt(x, z) : {dir: null, fog: 0}; return {dir: m.dir, fog: m.fog, near: Math.round(90 + (4 - 90) * m.fog), far: Math.round(230 + (36 - 230) * m.fog)}; };
  const z3x = (O.x > 48) ? ((49 + O.x - 1) / 2 + 0.5) : -1;
  const stations = [
    {n: 'Z0 出生', x: O.x + 61.5, z: O.z + 76.5, dirs: ['west', 'north', 'south', 'east'], hut: 0},
    {n: 'Z1 图心', x: W / 2, z: D / 2, dirs: ['west', 'north', 'south', 'east'], hut: 0},
    {n: 'Z2 核界·西', x: O.x + 32.5, z: O.z + 86.5, dirs: ['west'], hut: 1}, /* r5: Z2 = 核西界干净段 c80..c103 内、与 Z3 / 线1 同一条西向线(z=86.5) */
    {n: 'Z3 远圈·西', x: z3x, z: O.z + 86.5, dirs: ['west', 'east'], hut: 1, nest: 1},
    {n: 'Z4 北门(回家落点)', x: gates.north.px + 2.5, z: rect.north.z2 + 3, dirs: ['south'], hut: 1},
    {n: 'Z5 南门(回家落点)', x: gates.south.px + 2.5, z: rect.south.z1 - 2, dirs: ['north'], hut: 1},
    {n: 'Z6 西门(回家落点)', x: rect.west.x2 + 3, z: gates.west.pz + 2.5, dirs: ['east'], hut: 1},
    {n: 'Z7 东门(回家落点)', x: fenceX - 2.5, z: gates.east.pz + 2.5, dirs: ['west'], hut: 1},
  ];
  const targets = (s, dir) => {
    const a = []; const add = (label, r) => { if (r > 0) a.push([label, r]); };
    const nl = O.x > 0; const rm = hasRim; // 160²(o=0)无新区 / 无屏障: 这些目标不列
    if (dir === 'west') { if (nl) add('近/远圈界', s.x - (O.x - 0.5)); if (rm) add('屏障脊', s.x - (rect.west.x2 + 9)); add('带内缘', s.x - (rect.west.x2 + 1)); add('世界边', s.x); }
    if (dir === 'east') { if (nl) add('东核界', (O.x + 127.5) - s.x); if (nl) add('近/远圈界', (W - O.x - 0.5) - s.x); if (rm) add('屏障脊', (rect.east.x1 - 8) - s.x); add('带内缘', rect.east.x1 - s.x); add('门楼', (fenceX - 1) - s.x); add('栅栏线', fenceX - s.x); add('世界边', W - s.x); }
    if (dir === 'north') { if (nl) add('北核界', (O.z + 23.5) - s.z); if (nl) add('近/远圈界', (O.z - 0.5) - s.z); if (rm) add('屏障脊', s.z - (rect.north.z2 + 9)); add('带内缘', s.z - (rect.north.z2 + 1)); add('世界边', s.z); }
    if (dir === 'south') { if (nl) add('南核界', s.z - (O.z + 127.5)); if (nl) add('近/远圈界', s.z - (D - O.z - 0.5)); if (rm) add('屏障脊', (rect.south.z1 - 8) - s.z); add('带内缘', rect.south.z1 - s.z); add('世界边', D - s.z); }
    if (s.hut) { const dx = Math.max(hut.x1 - s.x, 0, s.x - (hut.x2 + 1)); const dz = Math.max(hut.z1 - s.z, 0, s.z - (hut.z2 + 1)); a.push(['小屋(最近墙)', Math.hypot(dx, dz)]); }
    if (s.nest) a.push(['黑巢丘心(内容26,72)', Math.hypot(s.x - (O.x + 26), s.z - (O.z + 72))]);
    return a.filter((t) => t[1] > 0);
  };
  out.sight = stations.filter((s) => s.x > 0).map((s) => {
    const f = fogAt(Math.floor(s.x), Math.floor(s.z));
    const where = (s.n.indexOf('Z4') === 0 || s.n.indexOf('Z5') === 0) ? '世界 x=' + s.x + ', 离边 ' + (s.n.indexOf('Z4') === 0 ? s.z : (D - s.z)) + ' 格, 沿边内容 ' + (s.x - O.x)
      : (s.n.indexOf('Z6') === 0 || s.n.indexOf('Z7') === 0) ? '世界 z=' + s.z + ', 离边 ' + (s.n.indexOf('Z6') === 0 ? s.x : (W - s.x)) + ' 格, 沿边内容 ' + (s.z - O.z)
      : '世界 ' + s.x + ',' + s.z;
    return s.n + ' [' + where + '] 玩家处雾 near/far=' + f.near + '/' + f.far + '(浓度 ' + pct(f.fog) + (f.dir ? ' 主导' + f.dir : '') + ')' + s.dirs.map((dir) => ' 朝' + dir + '{' + targets(s, dir).map((t) => t[0] + ' ' + r1(t[1]) + '格:' + pct(smooth(t[1], f.near, f.far))).join(' · ') + '}').join('');
  });
  // 让步档(说明槽): fogFar ∈ 现值 230 / 180 / 160(320² 图心临界) / 128 / 90, fogNear 按现值比例; 站位雾取 home 档(90/230 → 0 浓度)
  const rung = (s, far) => { const near = Math.round(90 * far / 230); return 'far' + far + '/near' + near + ': ' + s.dirs.map((dir) => dir + '[' + targets(s, dir).filter((t) => ['世界边', '栅栏线', '屏障脊', '带内缘'].indexOf(t[0]) >= 0).map((t) => t[0] + ' ' + pct(smooth(t[1], near, far))).join(' ') + ']').join(' '); };
  out.yield = [stations[0], stations[1]].map((s) => s.n + ' → ' + [230, 180, 160, 128, 90].map((far) => rung(s, far)).join('  ||  '));
  out.fogBound = 'fogFar 临界(解析): 图心到边 r=S/2 → ' + [320, 448, 460, 480].map((S) => 'S=' + S + ' r=' + (S / 2) + ' 雾化=' + pct(smooth(S / 2, 90, 230))).join(' | ') + ' ; 任意站位全图不越雾 S·√2≤230 → ' + [160, 162, 164].map((S) => 'S=' + S + ' S·√2=' + r1(S * Math.SQRT2) + (S * Math.SQRT2 <= 230 ? '≤' : '>') + '230').join(' | ') + ' ; 图心到角 S·√2/2 的雾化: ' + [160, 320, 480].map((S) => 'S=' + S + ' ' + pct(smooth(S * Math.SQRT2 / 2, 90, 230))).join(' | ') + ' ; 线性模型对照(出生点 480² 望西缘 221.5): 线性 ' + pct((221.5 - 90) / 140) + ' / smoothstep ' + pct(smooth(221.5, 90, 230)) + ' ; 步行 30 秒 = ' + (30 * 4.317).toFixed(1) + ' 格(4.317)、' + (30 * 5.0).toFixed(1) + ' 格(5.0)';
  // ---- N. 书签朝向轴线剖面(r6; 步长 1; 每格 = 站立面顶 − y24; T = 树, X = 不可站, w = 水上)。站位落在格线上时轴线骑在两行 / 两列之间, 并排各打一行 ----
  // (须放在 stations 声明之后: 本节读 stations 与 floorUp)
  const tr = (x, z) => { const f = floorUp(x, z); if (f.y === null) return 'X'; if (f.id === 5 || f.id === 7 || f.id === 74) return 'T'; return (f.water ? 'w' : '') + (f.y - G); };
  const N_SPAN = {'Z0': ['west', 44], 'Z2': ['west', 84], 'Z3': ['west', 84], 'Z4': ['south', 22], 'Z5': ['north', 22], 'Z6': ['east', 22], 'Z7': ['west', 50]};
  out.axis = stations.filter((s) => s.x > 0 && N_SPAN[s.n.slice(0, 2)]).map((s) => {
    const dir = N_SPAN[s.n.slice(0, 2)][0]; const n = N_SPAN[s.n.slice(0, 2)][1];
    const cx = Math.floor(s.x); const cz = Math.floor(s.z); const hx = (s.x - cx === 0.5); const hz = (s.z - cz === 0.5);
    const fx = (dir === 'west') ? -1 : (dir === 'east') ? 1 : 0; const fz = (dir === 'south') ? 1 : (dir === 'north') ? -1 : 0;
    const x0 = (fx < 0 && !hx) ? cx - 1 : cx; const z0 = (fz < 0 && !hz) ? cz - 1 : cz; /* k=0 取站位靠朝向一侧的格(身体宽 0.6: 半格站位只盖一格) */
    const cols = hx ? [cx] : [cx - 1, cx]; const rows = hz ? [cz] : [cz - 1, cz];
    const parts = (fx !== 0 ? rows : cols).map((c) => { const a = []; for (let k = 0; k < n; k++) a.push(tr(x0 + (fx !== 0 ? 0 : c - cx) + fx * k, z0 + (fz !== 0 ? 0 : c - cz) + fz * k)); return (fx !== 0 ? 'z=' : 'x=') + c + ': ' + a.join(' '); });
    return [s.n + ' 朝' + dir + ' 轴线地面顶(步长 1, k=0 是站位近侧格; 每格 = 站立面顶 − y24; T 树 · X 不可站 · w 水上; 站位世界 ' + s.x + ',' + s.z + ')'].concat(parts.map((p) => '     ' + p));
  });
  // ---- H. 密度(计数 = 逐格穷举; 局部密度 = 步长 4 的网格样点上「半径 16 / 8 格内橡树数」) ----
  // 橡树集合 = 核区清单(advTreeSpots, 逐棵) ∪ 新区橡树(按 tw1c advPlantNewlandTrees 的落位规则逐格重算, 步长 1);
  // 「树干基 + 叶 7」的方块识别只作交叉核对(它会混进松树与带上自带的树, 不能直接当橡树数)
  const spots = advTreeSpots();
  const oakLeaf = spots.length ? (function () { const s = spots[0]; for (let y = 44; y >= 20; y--) { const id = getBlock(s.x, y, s.z); if (TREE[id] && id !== 5) return id; } return 0; })() : 0;
  const oaksTrunk = trunks.filter((t) => t.leaf === oakLeaf);
  const oaks = spots.map((s) => ({x: s.x, z: s.z, reg: sreg[s.x * D + s.z]}));
  let ruleCands = 0;
  if (hasBand && typeof advContentRand === 'function' && typeof advHeightAt === 'function') {
    const gg = g ? g.homeGates : ADV_HOME_EDGE_GATES;
    for (let x = 2; x < W - 2; x++) for (let z = 2; z < D - 2; z++) {
      if (inCore(x, z) || advTreeBlocked(x, z)) continue;
      if (advContentRand(x, z, 7002) >= ADV_NEWLAND.tree[advNewlandBand(x, z)]) continue;
      let nearGate = false; for (const dir in gg) { if (Math.hypot(x - gg[dir].px, z - gg[dir].pz) < 3) nearGate = true; }
      if (nearGate) continue;
      const top = G + advHeightAt(x, z); const above = getBlock(x, top + 1, z); if (getBlock(x, top, z) !== 1 || (above !== 0 && above !== 5)) continue; /* 建场后该格顶上已是树干(5) */
      ruleCands++; oaks.push({x, z, reg: sreg[x * D + z]});
    }
  }
  const leafHist = {}; for (const t of trunks) { const k = (RN[t.reg] || '?') + '/叶' + nm(t.leaf); leafHist[k] = (leafHist[k] || 0) + 1; }
  const cntBy = (arr) => arr.reduce((h, t) => { const k = RN[t.reg] || '?'; h[k] = (h[k] || 0) + 1; return h; }, {});
  const gridPts = (regs, eligOnly) => { const a = []; for (let x = 2; x < W - 2; x += 4) for (let z = 2; z < D - 2; z += 4) { if (regs.indexOf(sreg[x * D + z]) < 0) continue;
    if (eligOnly) { if (!inCore(x, z) || advTreeBlocked(x, z)) continue; } else { const fu = floorUp(x, z); if (fu.y === null || fu.water) continue; }
    a.push([x, z]); } return a; };
  const within = (pts, rad) => { const v = []; for (const p of pts) { let n = 0; for (const t of oaks) { const dx = t.x - p[0], dz = t.z - p[1]; if (dx * dx + dz * dz <= rad * rad) n++; } v.push(n); } v.sort((a, b) => a - b);
    const mean = v.reduce((a, b) => a + b, 0) / (v.length || 1); return v.length ? ('样点' + v.length + ' 均值' + mean.toFixed(2) + ' 中位' + v[Math.floor(v.length / 2)] + ' 九成位' + v[Math.floor(v.length * 0.9)]) : '样点0'; };
  let elig = 0; for (let x = 2; x < W - 2; x++) for (let z = 2; z < D - 2; z++) { if (typeof advInCore === 'function' && !advInCore(x, z)) continue; if (advTreeBlocked(x, z)) continue; elig++; }
  out.density = {
    oakLeafId: nm(oakLeaf), trunkLeafHist: leafHist, coreOakList: spots.length, coreEligibleCells: elig, newlandOaksByRule: ruleCands,
    oakByRegion: cntBy(oaks), trunkOakByRegion: cntBy(oaksTrunk), tuftByRegion: cntBy(tufts), flowerByRegion: cntBy(flowers),
    local16: {coreAll: within(gridPts([0], false), 16), coreElig: within(gridPts([0], true), 16), near: within(gridPts([2], false), 16), far: within(gridPts([3], false), 16)},
    local8: {coreAll: within(gridPts([0], false), 8), coreElig: within(gridPts([0], true), 8), near: within(gridPts([2], false), 8), far: within(gridPts([3], false), 8)},
    treeNear: (typeof ADV_NEWLAND !== 'undefined') ? ADV_NEWLAND.tree.near : null, treeFar: (typeof ADV_NEWLAND !== 'undefined') ? ADV_NEWLAND.tree.far : null,
    flowerSlot: (typeof ADV_NEWLAND !== 'undefined') ? {near: ADV_NEWLAND.flower.near, far: ADV_NEWLAND.flower.far} : null,
  };
  // ---- O. 书签 Z2 / Z3 站位处的实际计数(r7)。口径: 圆心 = 站位; 「朝向侧半圆」= 站位朝向的半平面(含站位所在的那一列) × 格心到圆心 ≤ 半径;
  //      「全圆」= 不分朝向; 「正前方矩形」= 朝向侧 48 格深 × 左右各 24 格(48 × 48, 比书签的水平视场宽, 作上限)。橡树 = 核清单 ∪ 新区规则; 花 / 草丛 = 逐格穷举 ----
  const winCount = (list, sx, sz, ux, uz, kind, a, b) => { let n = 0; const at = []; for (const t of list) { const dx = t.x - sx, dz = t.z - sz; const f = dx * ux + dz * uz; const l = Math.abs(dx * uz - dz * ux); let inside = false;
    if (kind === 'half') inside = (dx * dx + dz * dz <= a * a) && (f >= 0); else if (kind === 'circle') inside = (dx * dx + dz * dz <= a * a); else inside = (f > 0 && f <= a && l <= b);
    if (!inside) continue; n++; if (at.length < 16) at.push((t.x - O.x) + ',' + (t.z - O.z)); } return n + (at.length ? ' [' + at.join(' ') + ']' : ''); };
  out.z2count = stations.filter((s) => O.x > 0 && /^Z[23] /.test(s.n)).map((s) => { /* O.x > 0 = 本档有新区(160² 上 Z2 的 x 也是正数, 不能拿它当判据; main 构建没有 ADV_NEWLAND) */
    const ux = -1, uz = 0; /* Z2 / Z3 的书签朝向都是西 */
    const rows = ['O ' + s.n + ' [世界 ' + s.x + ',' + s.z + ' · 内容 ' + (s.x - O.x) + ',' + (s.z - O.z) + '] 槽值 tree.near=' + ADV_NEWLAND.tree.near + ' · flower.near=' + ADV_NEWLAND.flower.near + ' (方括号里 = 内容坐标, 最多列 16 个)'];
    for (const w of [['橡树', oaks], ['花  ', flowers], ['草丛', tufts]]) {
      rows.push('     ' + w[0] + ' | 朝向侧半圆 r=16: ' + winCount(w[1], s.x, s.z, ux, uz, 'half', 16) + ' | 朝向侧半圆 r=8: ' + winCount(w[1], s.x, s.z, ux, uz, 'half', 8) + ' | 全圆 r=16: ' + winCount(w[1], s.x, s.z, ux, uz, 'circle', 16) + ' | 正前方 48×48: ' + winCount(w[1], s.x, s.z, ux, uz, 'rect', 48, 24));
    }
    return rows;
  }).reduce((a, b) => a.concat(b), []);
  // ---- I. 散花「离小屋 18 格」界(逐格穷举, 按距离分箱, 箱宽 1 格; 分花田内 / 外) ----
  const bins = {}; const strays = [];
  for (const f of flowers) { const rg = sreg[f.x * D + f.z]; if (rg !== 0 && rg !== 1) continue; const d = Math.hypot(f.x - hutC.x, f.z - hutC.z); if (d < ringCore - 4 || d >= ringCore + 6) continue; const b = Math.floor(d); const inM = Math.hypot(f.x - meadow.cx, f.z - meadow.cz) <= meadow.r; bins[b] = bins[b] || [0, 0]; bins[b][inM ? 0 : 1]++; if (d > ringCore && !inM && strays.length < 6) strays.push('#' + f.id + '@c' + (f.x - O.x) + ',' + (f.z - O.z) + ' d=' + r1(d) + ' 离花田心 ' + r1(Math.hypot(f.x - meadow.cx, f.z - meadow.cz))); }
  out.flowerBins = '核内花格数按「离小屋距离 d 的整数部分」分箱(' + (ringCore - 4) + '..' + (ringCore + 5) + '), 每箱 = 花田内 / 花田外: ' + Object.keys(bins).map(Number).sort((a, b) => a - b).map((b) => 'd∈[' + b + ',' + (b + 1) + (b + 1 <= ringCore ? ']≤界内 ' : ']>界外 ') + bins[b][0] + '/' + bins[b][1]).join(' | ') + ' | 界外且花田外的花(逐朵): ' + (strays.length ? strays.join(' ; ') : '无') + ' | 小屋中心=(' + hutC.x + ',' + hutC.z + ') 界 ADV_RING.CORE=' + ringCore + '; 判据: d > CORE 即不撒(tw1c:1006)';
  // ---- J. 书签站位核对(步长 1: 站位格 + 朝向前方 24 格 × 7 格宽逐格) ----
  const standCheck = (label, x, z, ux, uz) => {
    const cx = Math.floor(x), cz = Math.floor(z); const fu = floorUp(cx, cz); const px = -uz, pz = ux;
    let blocked = 0, water = 0, step = 0, tree = 0; const at = [];
    for (let k = 1; k <= 24; k++) for (let w = -3; w <= 3; w++) { const qx = cx + ux * k + px * w, qz = cz + uz * k + pz * w; if (qx < 0 || qz < 0 || qx >= W || qz >= D) continue; const q = floorUp(qx, qz);
      if (q.y === null) { blocked++; if (at.length < 4) at.push('X@' + (qx - O.x) + ',' + (qz - O.z)); } else if (q.id === 5 || q.id === 7 || q.id === 74) { tree++; } else { /* r5: 树格(树干顶 / 树冠顶)不计高差 */ if (q.water) { water++; if (at.length < 4) at.push('W@' + (qx - O.x) + ',' + (qz - O.z)); } if (fu.y !== null && Math.abs(q.y - fu.y) > 1) { step++; if (at.length < 4) at.push('J@' + (qx - O.x) + ',' + (qz - O.z) + ':' + q.y); } } }
    return label + ' [世界 ' + x + ',' + z + ' · 内容 ' + (x - O.x) + ',' + (z - O.z) + '] 站立格脚底 y=' + (fu.y === null ? 'X' : fu.y) + ' ' + nm(sid[cx * D + cz]) + (fu.water ? ' 水' : '') + ' | 前方 24×7(步长 1, 共 ' + (24 * 7) + ' 格): 不可站 ' + blocked + ' · 水面 ' + water + ' · 树 ' + tree + ' · 比站位高/低>1 ' + step + (at.length ? ' 例: ' + at.join(' ') : '');
  };
  out.stands = [standCheck('Z1 图心(朝北)', W / 2, D / 2, 0, -1), standCheck('Z1 图心(朝西)', W / 2, D / 2, -1, 0)]
    .concat((O.x > 0) ? [standCheck('Z2 核界·西(朝西)', O.x + 32.5, O.z + 86.5, -1, 0)] : ['Z2 核界: 本档无新区(o=0)'])
    .concat((z3x > 0) ? [standCheck('Z3 远圈·西(朝西)', z3x, O.z + 86.5, -1, 0), standCheck('Z3 远圈·西(朝东)', z3x, O.z + 86.5, 1, 0)] : ['Z3 远圈: 本档无平坦远圈(o=' + O.x + ')']);
  // ---- M. 书签 Z2 候选站位扫描(步长 1): 站在核界最外一圈的格上, 沿边每格一个站位, 朝新区看前方 24×7 逐格;
  //      近圈离小屋 50~77 格、丘体幅度本就有 ±3, 所以起伏 ≤ 2 与远处(13..24 格)高 3 都不算遮挡 ----
  const scanEdge = (label, at, ux, uz, a0, a1) => {
    const syms = []; const info = [];
    for (let a = a0; a <= a1; a++) { const q = at(a); const cx = q[0], cz = q[1]; const fu = floorUp(cx, cz);
      let blocked = 0, water = 0, tree = 0, nearUp = 0, farUp = 0, down = 0; const ex2 = [];
      for (let k = 1; k <= 24; k++) for (let w = -3; w <= 3; w++) { const qx = cx + ux * k - uz * w, qz = cz + uz * k + ux * w; if (qx < 0 || qz < 0 || qx >= W || qz >= D) continue; const f2 = floorUp(qx, qz);
        if (f2.y === null) { blocked++; if (ex2.length < 2) ex2.push('X@c' + (qx - O.x) + ',' + (qz - O.z)); continue; }
        if (f2.id === 5 || f2.id === 7 || f2.id === 74) { tree++; continue; } /* r5: 树格不计遮挡——树干顶(5)、树冠顶(树叶 7 / 覆雪树叶 74; 树冠是实心的, floorUp 对树下的格返回树冠顶) */
        if (fu.y === null) continue;
        const dd = f2.y - fu.y;
        if (dd >= 3) { if (k <= 12) nearUp++; else farUp++; if (ex2.length < 2) ex2.push('U' + dd + '@c' + (qx - O.x) + ',' + (qz - O.z) + '(前 ' + k + ' 格)'); }
        if (dd <= -3) down++;
        if (f2.water) { water++; if (ex2.length < 2) ex2.push('W@c' + (qx - O.x) + ',' + (qz - O.z)); } }
      let sym = '.'; if (fu.y === null) sym = 'S'; else if (blocked) sym = 'X'; else if (nearUp) sym = 'H'; else if (water) sym = '~'; else if (farUp) sym = 'U'; else if (down) sym = 'D';
      syms.push(sym); info.push({y: fu.y, ex: ex2.join(' '), tree}); }
    const runs = []; let st = a0;
    for (let i = 1; i <= syms.length; i++) { if (i === syms.length || syms[i] !== syms[st - a0]) { const e = a0 + i - 1; runs.push(syms[st - a0] + '×' + (e - st + 1) + '[c' + st + (e === st ? '' : '..c' + e) + ']' + (syms[st - a0] !== '.' && info[st - a0].ex ? '(' + info[st - a0].ex + ')' : '')); if (i < syms.length) st = a0 + i; } }
    let best = null; for (let i = 0; i < syms.length; i++) { if (syms[i] !== '.') continue; let j = i; while (j + 1 < syms.length && syms[j + 1] === '.') j++; const len2 = j - i + 1; if (!best || len2 > best.len) best = {i, j, len: len2}; i = j; }
    const mid = best ? Math.floor((best.i + best.j) / 2) : -1; const rec = (mid >= 0) ? at(a0 + mid) : null; /* r3: 段内下标要加回起点 a0(r2 及以前少加, 建议站位印错) */
    const cnt = {}; for (const s2 of syms) cnt[s2] = (cnt[s2] || 0) + 1;
    return [label + ' 沿边 c' + a0 + '..c' + a1 + '(步长 1, ' + syms.length + ' 个站位; 每字符一个站位: . 无近处遮挡 · H 前 12 格内有比站位高 ≥ 3 的格(近处遮挡) · U 仅 13..24 格内有高 ≥ 3 的格(远处山包) · D 有比站位低 ≥ 3 的格 · ~ 有水 · X 有不可站格 · S 站位自身不可站; 树不计入)',
      '   ' + syms.join('') + '  | 各态 ' + js2(cnt),
      '   游程: ' + runs.join(' '),
      '   最长干净段: ' + (best ? 'c' + (a0 + best.i) + '..c' + (a0 + best.j) + '(' + best.len + ' 格)' : '无') + ' | 建议站位(最长干净段中点): ' + (rec ? '世界 (' + (rec[0] + 0.5) + ',' + (rec[1] + 0.5) + ') · 内容 (' + (rec[0] - O.x + 0.5) + ',' + (rec[1] - O.z + 0.5) + ') · 脚底 y=' + info[mid].y + ' ' + nm(sid[rec[0] * D + rec[1]]) + ' · 视窗内树 ' + info[mid].tree + ' 格' : '无')];
  };
  const js2 = (o) => JSON.stringify(o);
  out.standScan = [].concat(
    scanEdge('核西界(世界 x=' + (O.x + 32) + ', 朝西)', (a) => [O.x + 32, O.z + a], -1, 0, 26, 125),
    scanEdge('核东界(世界 x=' + (O.x + 127) + ', 朝东)', (a) => [O.x + 127, O.z + a], 1, 0, 26, 125),
    scanEdge('核北界(世界 z=' + (O.z + 24) + ', 朝北)', (a) => [O.x + a, O.z + 24], 0, -1, 34, 125),
    scanEdge('核南界(世界 z=' + (O.z + 127) + ', 朝南)', (a) => [O.x + a, O.z + 127], 0, 1, 34, 125));
  // ---- K. 东向主路铺面(步长 1: 内容 z=75 / 74 两行, 自内容 x=60 到世界东缘逐格游程; 「A/B 相间」= 两块种短游程交替的点状路段) ----
  const runsRow = (cz) => { const rs = []; for (let x = O.x + 60; x < W; x++) { const id = sid[x * D + (O.z + cz)]; const lx = x - O.x; if (rs.length && rs[rs.length - 1].id === id) rs[rs.length - 1].x2 = lx; else rs.push({id, x1: lx, x2: lx}); }
    const o2 = []; let i = 0;
    while (i < rs.length) {
      const len = (r) => r.x2 - r.x1 + 1;
      if (i + 2 < rs.length && rs[i + 2].id === rs[i].id && rs[i].id !== rs[i + 1].id && len(rs[i]) <= 2 && len(rs[i + 1]) <= 2 && len(rs[i + 2]) <= 2) {
        const ids = [rs[i].id, rs[i + 1].id]; let j = i;
        while (j + 1 < rs.length && rs[j + 1].id === ids[(j + 1 - i) % 2] && len(rs[j + 1]) <= 2) j++;
        let a = 0, b = 0; for (let k2 = i; k2 <= j; k2++) { if (rs[k2].id === ids[0]) a += len(rs[k2]); else b += len(rs[k2]); }
        o2.push(nm(ids[0]) + '/' + nm(ids[1]) + ' 相间 c' + rs[i].x1 + '..' + rs[j].x2 + '(' + (j - i + 1) + ' 段 ' + a + '/' + b + ' 格)'); i = j + 1;
      } else { o2.push(nm(rs[i].id) + ' c' + rs[i].x1 + '..' + rs[i].x2); i++; }
    }
    return '内容 z=' + cz + ': ' + o2.join(' | '); };
  out.roadRuns = [runsRow(75), runsRow(74)];
  // ---- L. 步行线: 路长 = 半格坐标折线的欧氏长度(解析); 通行 = 沿折线每 0.25 格取一点, 所经格逐格查 ----
  const line = (label, wpIn) => {
    const wp = wpIn.map((p) => [O.x + p[0], O.z + p[1]]); let len = 0; const terms = [];
    for (let i = 0; i + 1 < wp.length; i++) { const d = Math.hypot(wp[i + 1][0] - wp[i][0], wp[i + 1][1] - wp[i][1]); len += d; terms.push(r1(d)); }
    const seen = {}; const issues = []; let prevY = null; let cells = 0; let rimCells = 0, rimTop = 0, ups = 0, downs = 0;
    for (let i = 0; i + 1 < wp.length; i++) { const a = wp[i], b = wp[i + 1]; const d = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.max(1, Math.ceil(d / 0.25)); prevY = null;
      for (let k = 0; k <= n; k++) { const t = k / n; const x = Math.floor(a[0] + (b[0] - a[0]) * t), z = Math.floor(a[1] + (b[1] - a[1]) * t); const key = x + ',' + z; if (seen[key]) continue; seen[key] = 1; cells++; const fu = floorUp(x, z);
        const rv = hasRim ? rim[x * D + z] : 0; if (rv > 0) { rimCells++; if (rv > rimTop) rimTop = rv; }
        if (fu.y === null) issues.push('X c' + (x - O.x) + ',' + (z - O.z)); else { if (fu.water) issues.push('W' + fu.water + ' c' + (x - O.x) + ',' + (z - O.z));
          if (prevY !== null) { const dd = fu.y - prevY; if (Math.abs(dd) > 1) issues.push('J' + dd + ' c' + (x - O.x) + ',' + (z - O.z)); else if (dd === 1) ups++; else if (dd === -1) downs++; }
          prevY = fu.y; } } }
    return label + ': 路长 ' + r1(len) + ' 格 = ' + terms.join(' + ') + ' → 步行 ' + (len / 4.317).toFixed(1) + ' 秒(4.317) / ' + (len / 5.0).toFixed(1) + ' 秒(5.0); 所经格 ' + cells + ' 格逐格查(沿线每 0.25 格取一点): ' + (issues.length ? issues.join(' ; ') : '无不可站 / 无水 / 无相邻高差>1') + ' | 翻屏障: 所经格里屏障高 > 0 的 ' + rimCells + ' 格(最高 ' + rimTop + ') · 逐格上台阶 ' + ups + ' 次 / 下台阶 ' + downs + ' 次';
  };
  const Ez = 160 + O.z; // 内容坐标下的图高(= 宽)
  out.walk = [
    line('线1 西 (61.5,76.5)→(57.5,72.5)→(38.5,72.5)→(36.5,76.5)→(36.5,86.5)→(西触发线 x=1,86.5)', [[61.5, 76.5], [57.5, 72.5], [38.5, 72.5], [36.5, 76.5], [36.5, 86.5], [1 - O.x, 86.5]]),
    line('线2 北 (61.5,76.5)→(68.5,70.5)→(68.5,北触发线 z=1)', [[61.5, 76.5], [68.5, 70.5], [68.5, 1 - O.z]]),
    line('线3 南 (61.5,76.5)→(67.5,76.5)→(67.5,E−1)', [[61.5, 76.5], [67.5, 76.5], [67.5, Ez - 1]]),
    line('线4 东 (61.5,76.5)→(77.5,76.5)→(78.5,75.5)→(E−3,75.5)', [[61.5, 76.5], [77.5, 76.5], [78.5, 75.5], [Ez - 3, 75.5]]),
  ];
  const sl = {西: O.x + 61.5, 北: O.z + 76.5, 南: (D - 1) - (O.z + 76.5), 东: (W - 3) - (O.x + 61.5)};
  out.walkStraight = '直线算术(spec §5.3 口径: 西 / 北到图边外沿, 南 z=S−1, 东 x=S−3): ' + Object.keys(sl).map((k) => k + ' ' + sl[k] + ' 格=' + (sl[k] / 4.317).toFixed(1) + ' 秒').join(' · ') + ' ; 西 / 北到触发线(x、z=1)各少 1 格';
  return out;
})()`);

const lines = [];
const P = (s = '') => lines.push(s);
const tag = /tw1c/.test(ROOT) ? 'tw1c' : 'main';
const OV = [['近圈橡树', TREE_NEAR], ['近圈花', FLOWER_NEAR], ['远圈花', FLOWER_FAR], ['远圈橡树', TREE_FAR]].filter((a) => a[1] !== null);
P(`# probe-map-expansion-grid 输出(取样步长核查 r7) · root=${ROOT} · wtSize=${SIZE} · 解锁态=${UNLOCKED ? 'unlocked(demo 走查态)' : 'locked'}${OV.length ? ' · 概率覆盖: ' + OV.map((a) => a[0] + '=' + a[1]).join(' ') : ''} · ${new Date().toISOString()}`);
P('## 取样口径(头注; 各节标题再标一次)');
P('- 逐格穷举(步长 1 格, 范围 = 全图 W×D 每一格): A 带边界两侧的整行 / 整列地表构成 · C 屏障 4 邻相邻高差与格数 · H 树干基 / 草丛 / 花的计数与核区合格格 · E 新区基底高度直方图 · I 核内散花按离小屋距离分箱(箱宽 1) · O 书签 Z2 / Z3 站位处的橡树 / 花 / 草丛计数(朝向侧半圆 r=16 / r=8、全圆 r=16、正前方 48 × 48)。');
P('- 沿线逐格(步长 1 格, 范围见各节): B 东带开间 z±3 · C 屏障门轴剖面 e=0..17(四向) 与脊线沿边 ±10 · D 门落点沿边 ±64 · F 天/雾轴测 离边 0..72 · J 书签站位前方 24×7 · K 东向主路两行 · L 步行线(沿线每 0.25 格取一点) · M 书签候选站位(四条核界各 100 个站位, 每个朝新区 24×7) · N 书签朝向轴线(每站沿朝向 22–84 格)。');
P('- 网格样点(步长 4 格, x≡2、z≡2 (mod 4); 范围 = 该区域内的样点): H 局部密度(半径 16 / 8 格内橡树数)。');
P('- 解析枚举(离散参数全枚举, 无取样误差): C1 纯剖面 rimH 门槛——一维剖面 e=1..rimW 逐格 × rimH 1..16 × rimW {8,12,16,20,24,32}; C1b 用引擎函数全图逐格验证上界两侧。');
P('- 解析(连续函数, 无取样): G 雾化百分比——引擎曲线 smoothstep(fogNear, fogFar, 视深)(lib/three.min.js REVISION 128), 视深按正对边的水平距离计(相机俯仰与机位后移未计); L 路长与时长。');
P(`W=${R.W} D=${R.D} o=(${R.o.x},${R.o.z}) 区域格数(逐格穷举): ${JSON.stringify(R.cellsBy)} | ${R.rings}`);
P('## A. 带边界两侧(步长 1: 整行 / 整列逐格; 内缘两侧各 4 行 / 列, 东带带外侧延到 +12 好看到第一个土斑; 只取中段避四角; 每行给前 4 多的地表块「id:名×格数」)');
for (const k of ['north', 'south', 'west', 'east']) { P(k + ':'); for (const s of R.bandEdge[k]) P('   ' + s); }
P('## B. 东带开间(步长 1, 开间 z±3): 每格 站立面脚底y[~水]/地表块');
for (const s of R.eastOpen) P('   ' + s);
if (R.rim) {
  P('## C. 屏障(逐格穷举 + 沿线步长 1 + 解析枚举)');
  for (const s of R.rim) P('   ' + s);
} else P('## C. 屏障: 本构建无 advNewlandRim');
P('## D. 门落点沿边扫描(步长 1, ±64 = 129 个位置)');
for (const s of R.landingScan) P('   ' + s);
if (R.heightHist) { P('## E. 新区基底高度直方图(逐格穷举; 基底 = advHeightAt − 屏障加高)'); for (const k of ['near', 'farFlat', 'rim']) P('   ' + k + ': ' + R.heightHist[k]); }
if (R.skyAxis) { P('## F. 天/雾轴测(步长 1, 离边 0..72)'); for (const s of R.skyAxis) P('   ' + s); } else P('## F. 天/雾轴测: 本构建无 advEdgeSkyAt');
P('## G. 雾化表(解析; 引擎 smoothstep; 玩家处雾 = 该站位实有的 near/far)');
for (const s of R.sight) P('   ' + s);
P('   让步档(说明槽; 站位按 home 雾):'); for (const s of R.yield) P('   ' + s);
P('   ' + R.fogBound);
P('## H. 密度(计数 = 逐格穷举; 局部密度 = 步长 4 网格样点)');
P(`   橡树叶 id=${R.density.oakLeafId} | 核区橡树清单=${R.density.coreOakList} 棵 | 核区合格格(范围 x 2..W−3 × z 2..D−3 逐格)=${R.density.coreEligibleCells} | 新区橡树按落位规则逐格重算=${R.density.newlandOaksByRule} | 树干基按区域/叶(交叉核对): ${JSON.stringify(R.density.trunkLeafHist)}`);
P(`   橡树(核清单 ∪ 新区规则)按区域: ${JSON.stringify(R.density.oakByRegion)} | 交叉核对·「树干基+叶」按区域: ${JSON.stringify(R.density.trunkOakByRegion)} | 草丛: ${JSON.stringify(R.density.tuftByRegion)} | 花(#61+#62): ${JSON.stringify(R.density.flowerByRegion)}`);
P(`   槽值 tree=${JSON.stringify({near: R.density.treeNear, far: R.density.treeFar})} flower=${JSON.stringify(R.density.flowerSlot)}`);
P('   半径 16 格内橡树数: ' + Object.entries(R.density.local16).map(([k, v]) => k + '(' + v + ')').join(' | '));
P('   半径 8 格内橡树数: ' + Object.entries(R.density.local8).map(([k, v]) => k + '(' + v + ')').join(' | '));
P('## I. 散花「离小屋」界(逐格穷举, 箱宽 1 格)');
P('   ' + R.flowerBins);
P('## J. 书签站位核对(步长 1)');
for (const s of R.stands) P('   ' + s);
P('## K. 东向主路铺面(步长 1, 逐格游程; 内容坐标)');
for (const s of R.roadRuns) P('   ' + s);
P('## L. 步行线(沿线每 0.25 格取一点所经格逐格查)与时长(解析; 终点 = 触发线)');
for (const s of R.walk) P('   ' + s);
P('   ' + R.walkStraight);
if (R.standScan) { P('## M. 书签 Z2 候选站位扫描(步长 1; 核界四边, 每个站位朝新区看 24×7 逐格)'); for (const s of R.standScan) P('   ' + s); }
if (R.axis) { P('## N. 书签朝向轴线剖面(步长 1; 每站沿书签朝向逐格取站立面顶)'); for (const s of R.axis) P('   ' + s); }
if (R.z2count) { P('## O. 书签 Z2 / Z3 站位处的实际计数(逐格穷举; 朝向侧半圆 r=16 / r=8 · 全圆 r=16 · 正前方 48×48)'); for (const s of R.z2count) P('   ' + s); }
const suffix = (k, v) => (v !== null ? '-' + k + v : '');
const outFile = path.join(HERE, `probe-map-expansion-grid.out-${tag}-${SIZE}${UNLOCKED ? '' : '-locked'}${suffix('tn', TREE_NEAR)}${suffix('fn', FLOWER_NEAR)}${suffix('ff', FLOWER_FAR)}${suffix('tf', TREE_FAR)}.txt`);
fs.writeFileSync(outFile, lines.join('\n') + '\n', 'utf8');
console.log(`wrote ${path.basename(outFile)} lines=${lines.length} W=${R.W} o=${R.o.x}`);
