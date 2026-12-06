// 设计探针(只读, 非交付物): W1-3 地图扩容样例级规格取证用——home 图在三档尺寸下的
// 边缘几何 / 新区分带普查 / 门落点平草净空 / 步行线通行性 / 地表高度剖面 / 160² 基线密度。
// 装载真引擎件(与 probe-lod-census.mjs 同一装载序), 只读不写任何仓库文件;
// 报告写到 ui-design/ 下的 probe-map-expansion.out-*.txt(UTF-8), stdout 只打 ASCII 摘要。
// 用法: node .scratch/world-tuning/ui-design/probe-map-expansion.mjs [repoRoot] [size] [unlocked|locked]
//   repoRoot 缺省 = 主 checkout; size 缺省 = 160(需 T-W1c 的 ?wtSize= 开关才认 320/480);
//   argv[4] 缺省 unlocked = demo 走查态(三向全解锁, 强制缝 advSetEdgeBarriersHidden); locked = 新开局缺省态。
// 文件名避开 *.test.js / test- 前缀 / test/ 目录(node --test 不收)。
// 修订(2026-11-25 续派后): ① 地面判定初版自 y=19 向上扫、撞地下石头即返回 → 改自 y=44 向下扫;
//   ② 方块名是中文、地被是 solid:false 不是 cross → 识别改用 id 与 solid 旗标;
//   ③ 步行线与门落点改用「自 y=20 向上找两级净空的站立面」(过门坊 / 屋檐不被屋顶误判)。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(process.argv[2] || path.join(HERE, '../../..'));
const SIZE = parseInt(process.argv[3] || '160', 10);
const UNLOCKED = (process.argv[4] || 'unlocked') !== 'locked';
const FILES = ['js/config.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/light-core.js', 'js/updraft-core.js',
  'js/voxel.js', 'js/cascade-core.js', 'js/fluid-core.js', 'js/mesh-core.js', 'js/texture-atlas.js', 'js/scene-kit.js',
  'js/prefab-kit.js', 'js/drops.js', 'js/items-core.js', 'js/inventory-core.js', 'js/craft-core.js',
  'js/adventure-spawn-core.js', 'js/adventure-core.js', 'js/adventure-maps-core.js'];

const ctx = vm.createContext({console: {log() {}, warn() {}, error(e) { throw e; }}, performance,
  location: {search: `?wtDemo=1&wtSize=${SIZE}`}});
for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, {filename: f});
const run = (s) => vm.runInContext(s, ctx);

if (UNLOCKED) run('advSetEdgeBarriersHidden(true)');
run('advBuildWorld()');

const R = run(`(()=>{
  const W = WORLD_W, D = WORLD_D, H = WORLD_H;
  const out = {W, D, H};
  out.hasGeom = typeof ADV_EDGE_GEOM !== 'undefined';
  out.hasNewland = typeof ADV_NEWLAND !== 'undefined';
  const O = out.hasGeom ? ADV_O : {x: 0, z: 0};
  out.o = O;
  let rect;
  if (out.hasGeom) { const g = ADV_EDGE_GEOM; rect = {north: g.north.rect, south: g.south.rect, west: g.west.rect, east: g.east.rect}; out.gates = g.homeGates; out.east = {fenceX: g.east.fenceX, openZ: g.east.openZ, padX: g.east.padX}; }
  else { rect = {north: {z1: 0, z2: 23}, south: {z1: D - 32, z2: D - 1}, west: {x1: 0, x2: 31}, east: {x1: W - 32, x2: W - 1}}; out.gates = ADV_HOME_EDGE_GATES; }
  out.rect = rect;
  const flag = (id, f) => { const b = BLOCKS[id]; return !!(b && b[f] !== undefined && b[f] !== false); };
  const isFluid = (id) => flag(id, 'fluid');
  // 可通行 = 空气或 solid:false(水、草丛、花、枯灌木、麦苗等; 物理判据同 isSolid 的 solid !== false)
  const solid = (id) => !!id && BLOCKS[id].solid !== false;
  const passable = (id) => !solid(id);
  const TREE = {5: 1, 7: 1, 74: 1};
  // 地表(普查 / 剖面用): 自 y=44 向下, 跳过空气/水/地被(solid:false)/树冠与树干(5 木头, 7 树叶, 74 覆雪树叶),
  // 第一个实心块。地被 = 地表之上最高的 solid:false 非水块(草丛 40 / 花 61·62 / 枯灌木 59 …)
  const ground = (x, z) => {
    let water = 0; let leafTop = -1; let trunk = 0; let cover = 0;
    for (let y = 44; y >= 20; y--) {
      const id = getBlock(x, y, z);
      if (!id) continue;
      if (isFluid(id)) { water++; continue; }
      if (TREE[id]) { if (leafTop < 0) leafTop = y; if (id === 5) trunk++; continue; }
      if (!solid(id)) { if (!cover) cover = id; continue; }
      return {y, id, water, leafTop, trunk, cover};
    }
    return {y: -1, id: 0, water, leafTop, trunk, cover};
  };
  // 站立面(步行线 / 门落点用): 候选 = y 20..42 里「实心且其上两格可通行」的 y(两级净空 = 玩家身高 1.875);
  // 取离地平(ADV_GROUND=24)±3 内最低的候选, 没有才取最低候选 —— 冰壳下的水兜不挡(人站在冰壳上),
  // 门坊 / 屋顶不抢地面(离地平太远), 树干 / 栅栏之上取顶(靠相邻高差判为阻碍)。无候选 = 不可站。
  const floorUp = (x, z, yMax = 42) => {
    const cands = [];
    for (let y = 20; y <= yMax; y++) {
      if (!solid(getBlock(x, y, z))) continue;
      if (passable(getBlock(x, y + 1, z)) && passable(getBlock(x, y + 2, z))) cands.push(y);
    }
    if (!cands.length) return {y: null, id: 0, water: 0, blockedAt: -1};
    const y = cands.find((c) => Math.abs(c - ADV_GROUND) <= 3); const fy = (y === undefined) ? cands[0] : y;
    let water = 0; for (let k = fy + 1; k <= fy + 2; k++) if (isFluid(getBlock(x, k, z))) water++;
    return {y: fy, id: getBlock(x, fy, z), water, blockedAt: -1};
  };
  const regionOf = (x, z) => {
    if (z <= rect.north.z2) return 'bandN';
    if (z >= rect.south.z1) return 'bandS';
    if (x <= rect.west.x2) return 'bandW';
    if (x >= rect.east.x1) return 'bandE';
    const cx = x - O.x, cz = z - O.z;
    const core = cx >= 32 && cx < 128 && cz >= 24 && cz < 128;
    if (core) {
      const d = Math.hypot(x + 0.5 - (61 + O.x), z + 0.5 - (81 + O.z));
      if (d <= 18) return 'coreRing';
      return 'core';
    }
    if (out.hasNewland) return advNewlandBand(x, z) === 'near' ? 'near' : 'far';
    return 'other';
  };
  const census = {}; const bump = (k, n) => { census[k] = (census[k] || 0) + (n || 1); };
  const rimCells = {}; let rimMax = 0; const hmin = {}; const hmax = {};
  const surf = new Int16Array(W * D).fill(-1);
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
    const reg = regionOf(x, z); const g = ground(x, z);
    surf[x * D + z] = g.y;
    bump('cells:' + reg);
    if (g.water) { bump('waterCells:' + reg); }
    if (g.cover) bump('cover#' + g.cover + ':' + reg);
    if (g.trunk >= 2) bump('trunkBase:' + reg);
    bump('surf#' + g.id + ':' + reg);
    if (hmin[reg] === undefined || g.y < hmin[reg]) hmin[reg] = g.y;
    if (hmax[reg] === undefined || g.y > hmax[reg]) hmax[reg] = g.y;
    if (out.hasNewland) {
      const r = advNewlandRim(x, z);
      if (r > 0) { bump('rimCells:' + reg); rimCells[r] = (rimCells[r] || 0) + 1; if (r > rimMax) rimMax = r; }
    }
  }
  out.census = census; out.rimCells = rimCells; out.rimMax = rimMax; out.hmin = hmin; out.hmax = hmax;
  out.newland = out.hasNewland ? ADV_NEWLAND : null;
  out.trees = typeof ADV_TREES !== 'undefined' ? ADV_TREES : null;
  out.path = typeof ADV_PATH !== 'undefined' ? ADV_PATH : null;
  out.hut = typeof ADV_HUT !== 'undefined' ? ADV_HUT : null;
  out.plaza = typeof ADV_GATE_PLAZA !== 'undefined' ? ADV_GATE_PLAZA : null;
  // 核区橡树清单与合格格
  const spots = advTreeSpots(); out.spots = spots.length;
  out.spotList = spots.map((s) => [s.x - O.x, s.z - O.z]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let eligible = 0; let cands = 0;
  for (let x = 2; x < W - 2; x++) for (let z = 2; z < D - 2; z++) {
    if (typeof advInCore === 'function' && !advInCore(x, z)) continue;
    if (advTreeBlocked(x, z)) continue;
    eligible++;
    const r = (typeof advContentRand === 'function') ? advContentRand(x, z, 7001) : SceneKit.rand(x, z, 7001);
    if (r > 0.995) cands++;
  }
  out.eligible = eligible; out.cands = cands;
  // 门落点: 落点 AABB(半宽 0.3)盖住的格; 地板 = y<=24 里最高的实心块; 头顶 = 25 / 26 格
  const hx = 0.3;
  const nm = (id) => id + (BLOCKS[id] ? '(' + BLOCKS[id].name + ')' : '');
  const G = ADV_GROUND;
  const landCell = (x, z) => {
    let fy = null; let fid = 0; for (let y = G; y >= 18; y--) { const id = getBlock(x, y, z); if (solid(id)) { fy = y; fid = id; break; } }
    const f = getBlock(x, G + 1, z), h = getBlock(x, G + 2, z);
    const fu = floorUp(x, z);
    return {x, z, fy, f: nm(fid), coverLow: getBlock(x, fy + 1, z) && !solid(getBlock(x, fy + 1, z)) ? nm(getBlock(x, fy + 1, z)) : '',
      at25: nm(f), at26: nm(h), floorUp: fu.y === null ? 'none' : fu.y + nm(fu.id), water: fu.water};
  };
  const landing = {};
  for (const dir of ['north', 'south', 'west', 'east']) {
    const g = out.gates[dir]; const p = advMapArriveAt(g);
    const cells = [];
    for (let cx = Math.floor(p.x - hx); cx <= Math.floor(p.x + hx - 1e-9); cx++)
      for (let cz = Math.floor(p.z - hx); cz <= Math.floor(p.z + hx - 1e-9); cz++) cells.push(landCell(cx, cz));
    const inx = Math.round(-Math.sin(p.yaw)), inz = Math.round(-Math.cos(p.yaw));
    const ahead = [];
    for (let k = 1; k <= 4; k++) { const x = Math.floor(p.x) + inx * k, z = Math.floor(p.z) + inz * k; ahead.push(landCell(x, z)); }
    // 侧翼: 左右各 3 格(沿边方向)的站立面
    const flank = [];
    for (const s of [-1, 1]) for (let k = 1; k <= 3; k++) { const x = Math.floor(p.x) + inz * s * k, z = Math.floor(p.z) + inx * s * k; const fu = floorUp(x, z); flank.push((x - O.x) + ',' + (z - O.z) + ':' + (fu.y === null ? 'X' : fu.y)); }
    landing[dir] = {gate: {px: g.px, pz: g.pz}, arrive: {x: p.x, z: p.z, yaw: p.yaw}, cells, ahead, flank, region: regionOf(Math.floor(p.x), Math.floor(p.z))};
  }
  out.landing = landing;
  // 折线通行性: pts = 世界坐标折点列表; 逐格看 站立面 / 水 / 相邻高差
  const line = (name, pts) => {
    const segs = []; let prevY = null; let len = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
      const dx = Math.sign(x1 - x0), dz = Math.sign(z1 - z0); const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)) + 1;
      let cur = null;
      const flush = () => { if (cur) segs.push(cur); cur = null; };
      for (let k = 0; k < n; k++) {
        if (i > 0 && k === 0) { continue; }
        len++;
        const x = x0 + dx * k, z = z0 + dz * k; const fu = floorUp(x, z);
        let issue = '';
        if (fu.y === null) issue += 'X' + fu.blockedAt; else if (fu.water) issue += 'W' + fu.water;
        if (fu.y !== null && prevY !== null && Math.abs(fu.y - prevY) > 1) issue = 'J' + issue;
        const key = issue || 'ok'; const cc = [x - O.x, z - O.z];
        if (!cur || cur.key !== key || cur.y !== fu.y) { flush(); cur = {key, y: fu.y, from: cc, to: cc, n: 1}; } else { cur.to = cc; cur.n++; }
        prevY = fu.y;
      }
      flush(); prevY = null;
    }
    return {name, len, issues: segs.filter((s) => s.key !== 'ok').map((s) => s.key + '@y' + s.y + ' c' + s.from.join(',') + '..' + s.to.join(',') + ' n' + s.n),
      heights: segs.map((s) => s.key + ':' + s.y + 'x' + s.n).join(' ')};
  };
  const C = (cx, cz) => [O.x + cx, O.z + cz];
  const E = W - O.x; // 内容坐标下的图宽
  const N0 = (cx) => [O.x + cx, 0]; // 北缘触发线的前一格之上(终点 = 触发线 z=0)
  const W0 = (cz) => [0, O.z + cz]; // 西缘触发线 x=0
  out.lines = [
    line('W-a c57,72 > c46,72 > c46,66 > c20,66 > c20,72 > wx0', [C(61, 76), C(57, 72), C(46, 72), C(46, 66), C(20, 66), C(20, 72), W0(72)]),
    line('W-d c57,72 > c38,72 > c36,76 > c36,83 > wx0', [C(61, 76), C(57, 72), C(38, 72), C(36, 76), C(36, 83), W0(83)]),
    line('W-e c57,72 > c38,72 > c36,76 > c36,86 > wx0', [C(61, 76), C(57, 72), C(38, 72), C(36, 76), C(36, 86), W0(86)]),
    line('W-f c57,72 > c46,72 > c52,66 > c52,48 > c44,40 > c36,34 > c36,28 > wx0', [C(61, 76), C(57, 72), C(46, 72), C(52, 66), C(52, 48), C(44, 40), C(36, 34), C(36, 28), W0(28)]),
    line('W-g c57,72 > c38,72 > c36,76 > c36,83 > c20,83 > c20,72 > wx0', [C(61, 76), C(57, 72), C(38, 72), C(36, 76), C(36, 83), C(20, 83), C(20, 72), W0(72)]),
    line('W-h c57,72 > c38,72 > c36,76 > c36,83 > wx33 > wz(c72) > wx0', [C(61, 76), C(57, 72), C(38, 72), C(36, 76), C(36, 83), [33, O.z + 83], [33, O.z + 72], W0(72)]),
    line('N-a c61,76 > wz0', [C(61, 76), N0(61)]),
    line('N-b c61,76 > c55,70 > wz0', [C(61, 76), C(55, 70), N0(55)]),
    line('N-c c61,76 > c68,70 > wz0', [C(61, 76), C(68, 70), N0(68)]),
    line('N-d c61,76 > c50,70 > wz0', [C(61, 76), C(50, 70), N0(50)]),
    line('N-e c61,76 > c74,70 > wz0', [C(61, 76), C(74, 70), N0(74)]),
    line('S-a c61,76 > c67,76 > c67,158', [C(61, 76), C(67, 76), C(67, E - 2)]),
    line('S-b c61,76 > c67,76 > c67,92 > c70,96 > c70,158', [C(61, 76), C(67, 76), C(67, 92), C(70, 96), C(70, E - 2)]),
    line('S-c c61,76 > c56,76 > c56,92 > c56,158', [C(61, 76), C(56, 76), C(56, 92), C(56, E - 2)]),
    line('E-a c61,76 > c77,76 > c78,75 > cE-3,75', [C(61, 76), C(77, 76), C(78, 75), C(E - 3, 75)]),
    line('E-b c61,76 > c85,76 > c85,75 > cE-3,75', [C(61, 76), C(85, 76), C(85, 75), C(E - 3, 75)]),
  ];
  const profX = (cz) => { const runs = []; for (let x = 0; x < W; x++) { const v = surf[x * D + (O.z + cz)];
    if (runs.length && runs[runs.length - 1].v === v) runs[runs.length - 1].n++; else runs.push({v, i0: x, n: 1}); }
    return runs.map((r) => r.v + 'x' + r.n + '@c' + (r.i0 - O.x)).join(' '); };
  const profZ = (cx) => { const runs = []; for (let z = 0; z < D; z++) { const v = surf[(O.x + cx) * D + z];
    if (runs.length && runs[runs.length - 1].v === v) runs[runs.length - 1].n++; else runs.push({v, i0: z, n: 1}); }
    return runs.map((r) => r.v + 'x' + r.n + '@c' + (r.i0 - O.z)).join(' '); };
  out.profEW = {z72: profX(72), z40: profX(40), z100: profX(100)};
  out.profNS = {x55: profZ(55), x68: profZ(68), x100: profZ(100)};
  out.GROUND = ADV_GROUND;
  // 指定格的竖直方块列(看边缘行为什么不可站): y 18..32
  const col = (x, z) => { const a = []; for (let y = 18; y <= 32; y++) { const id = getBlock(x, y, z); a.push(y + ':' + (id || '-')); } return '[c ' + (x - O.x) + ',' + (z - O.z) + '] ' + a.join(' '); };
  out.cols = {
    north: [[55, 0], [55, 1], [55, 2], [55, 3], [68, 0], [68, 1], [68, 2], [68, 3], [90, 0], [90, 1], [120, 0], [120, 1], [-20, 0], [-20, 1], [-40, 0], [-40, 1]].map(([cx, cz]) => col(O.x + cx, cz)),
    south: [[67, E - 1], [67, E - 2], [67, E - 3], [67, E - 4], [90, E - 1], [90, E - 2]].map(([cx, cz]) => col(O.x + cx, O.z + cz)),
    west: [[0, 86], [1, 86], [2, 86], [0, 72], [1, 72], [2, 72]].map(([cx, cz]) => col(cx, O.z + cz)),
    east: [[E - 1, 75], [E - 2, 75], [E - 3, 75], [E - 4, 75]].map(([cx, cz]) => col(O.x + cx, O.z + cz)),
  };
  // 北带外缘 3 行(z 0..2)逐格可站性: 每行可站格数 / 全宽
  out.northEdgeStand = [0, 1, 2, 3, 4, 5].map((z) => { let n = 0; for (let x = 0; x < W; x++) if (floorUp(x, z).y !== null) n++; return 'z' + z + ':' + n + '/' + W; }).join(' ');
  out.southEdgeStand = [1, 2, 3, 4, 5].map((k) => { const z = D - k; let n = 0; for (let x = 0; x < W; x++) if (floorUp(x, z).y !== null) n++; return 'z' + z + ':' + n + '/' + W; }).join(' ');
  out.westEdgeStand = [0, 1, 2, 3, 4, 5].map((x) => { let n = 0; for (let z = 0; z < D; z++) if (floorUp(x, z).y !== null) n++; return 'x' + x + ':' + n + '/' + D; }).join(' ');
  return out;
})()`);

const lines = [];
const P = (s = '') => lines.push(s);
P(`# probe-map-expansion 输出(修订版 r3) · root=${ROOT} · wtSize=${SIZE} · 解锁态=${UNLOCKED ? 'unlocked(demo 走查态: 三向全解锁)' : 'locked(新开局缺省态)'} · ${new Date().toISOString()}`);
P(`W=${R.W} D=${R.D} H=${R.H} o=(${R.o.x},${R.o.z}) hasGeom=${R.hasGeom} hasNewland=${R.hasNewland} ADV_TREES=${R.trees} ADV_GROUND=${R.GROUND}`);
P(`hut=${JSON.stringify(R.hut)} plaza=${JSON.stringify(R.plaza)}`);
P(`rects: N z${R.rect.north.z1}..${R.rect.north.z2} | S z${R.rect.south.z1}..${R.rect.south.z2} | W x${R.rect.west.x1}..${R.rect.west.x2} | E x${R.rect.east.x1}..${R.rect.east.x2}${R.east ? ` ; fenceX=${R.east.fenceX} openZ=${R.east.openZ} padX=${R.east.padX}` : ''}`);
P(`gates(世界坐标): ${Object.entries(R.gates).map(([d, g]) => `${d}(${g.px},${g.pz})`).join(' ')}`);
if (R.newland) P(`ADV_NEWLAND: ${JSON.stringify(R.newland)}`);
if (R.path) P(`ADV_PATH(内容坐标): ${R.path.map((r) => `[${r.x1 - R.o.x},${r.x2 - R.o.x}]x[${r.z1 - R.o.z},${r.z2 - R.o.z}]`).join(' ')}`);
P(`## 核区橡树清单(内容坐标): spots=${R.spots} / 合格格 eligible=${R.eligible} / 散列候选(r>0.995) cands=${R.cands}`);
P(R.spotList.map((s) => s.join(',')).join(' '));
P('## 区域普查(格数 / 水面格 / 地被#id / 树干基 / 树冠格 / 地表#id)');
for (const [k, v] of Object.entries(R.census).sort()) P(`${k} = ${v}`);
P(`## 地表高度 min..max(按区域): ${Object.entries(R.hmin).map(([k, v]) => `${k} ${v}..${R.hmax[k]}`).join(' | ')}`);
P(`## 屏障: rimMax=${R.rimMax} rimCells(高度:格数)=${JSON.stringify(R.rimCells)}`);
P('## 门落点(yaw 弧度; fy = y<=24 里最高的实心块 / f 地板块 / at25·at26 脚·头格 / floorUp 自下而上的站立面)');
for (const [d, L] of Object.entries(R.landing)) {
  P(`${d}: gate(${L.gate.px},${L.gate.pz}) [内容 ${L.gate.px - R.o.x},${L.gate.pz - R.o.z}] arrive(${L.arrive.x},${L.arrive.z}) [内容 ${L.arrive.x - R.o.x},${L.arrive.z - R.o.z}] yaw=${L.arrive.yaw.toFixed(3)} region=${L.region}`);
  for (const c of L.cells) P(`   cell(${c.x},${c.z}) [内容 ${c.x - R.o.x},${c.z - R.o.z}] fy=${c.fy} ${c.f} ${c.coverLow ? 'above=' + c.coverLow + ' ' : ''}y25=${c.at25} y26=${c.at26} floorUp=${c.floorUp} water=${c.water}`);
  P(`   ahead(面朝图内 1..4 格): ${L.ahead.map((c) => `(${c.x - R.o.x},${c.z - R.o.z})fy${c.fy}${c.f}${c.coverLow ? '+' + c.coverLow : ''}${c.water ? '+W' + c.water : ''} u${c.floorUp}`).join(' | ')}`);
  P(`   flank(沿边左右 3 格的站立面, 内容坐标): ${L.flank.join(' ')}`);
}
P('## 步行线(内容坐标;X 不可站(后缀=首个不通行格 y) / W 水面+深度 / J 相邻高差>1)');
for (const L of R.lines) { P(`${L.name} | 格数=${L.len}`); P(`   阻碍: ${L.issues.length ? L.issues.join(' ; ') : '(无阻碍)'}`); P(`   高度游程: ${L.heights}`); }
P(`## 边缘行可站性(可站格数 / 全宽;判定 = 自下而上两级净空的站立面)`);
P(`北 z0..5: ${R.northEdgeStand}`);
P(`南 zD-5..D-1: ${R.southEdgeStand}`);
P(`西 x0..5: ${R.westEdgeStand}`);
for (const [k, v] of Object.entries(R.cols)) { P(`## 竖直方块列 ${k}(内容坐标; y:id, - = 空气)`); for (const c of v) P(`   ${c}`); }
P('## 地表高度剖面(游程: 值x段长@c起点内容坐标)');
P(`东西向 内容 z=72: ${R.profEW.z72}`);
P(`东西向 内容 z=40: ${R.profEW.z40}`);
P(`东西向 内容 z=100: ${R.profEW.z100}`);
P(`南北向 内容 x=55: ${R.profNS.x55}`);
P(`南北向 内容 x=68: ${R.profNS.x68}`);
P(`南北向 内容 x=100: ${R.profNS.x100}`);
const tag = /tw1c/.test(ROOT) ? 'tw1c' : 'main';
const outFile = path.join(HERE, `probe-map-expansion.out-${tag}-${SIZE}${UNLOCKED ? '' : '-locked'}.txt`);
fs.writeFileSync(outFile, lines.join('\n') + '\n', 'utf8');
console.log(`wrote ${path.basename(outFile)} lines=${lines.length} W=${R.W} o=${R.o.x} spots=${R.spots} eligible=${R.eligible} cands=${R.cands}`);
