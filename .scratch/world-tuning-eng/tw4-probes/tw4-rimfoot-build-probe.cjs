'use strict';
/* tw4-rimfoot-build-probe.cjs —— T-W4 拆解 v1.3 · W4-03 屏障完整形态的「原型实跑建场」取证
   (只读探针; architect, 2026-11-27)。与 tw4-rimfoot-probe.cjs 的区别: 那支只算高度场; 本支把参考做法
   (两处升坡的纯剖面 + 可升可降、每格最多动 1 格的坡脚补平 + 表兼做缓存) 装进探针自己的 vm 上下文
   ——改写上下文里的 advNewlandRim / advHeightAt 两个绑定(与测试桩 advHeightAt = … 同一手法), **不动仓库文件**——
   然后真建场, 在建成的世界上重取读数, 看本卡落地后哪些既有测试会动:
     ① test/size-tiers.test.js 段 L 两条地形统计基线(西门沿边较差序列 / 五态绝对账)——垭口沿边升坡改了走廊边外的地形;
        变化位邻近列(x32..35)自 y20 到 30 的非空块两态并列, 看基线为什么变;
     ② U3+U4 稿 §3.5 第 5 / 6 条(落点朝图内可走 / 朝带可达; 设计线 probe-u3u4-corridor 同款逐步判法);
     ③ I7 近圈 / 远圈普查与三条比值判准(test/size-tiers.test.js newlandZones / assertBandRatio 同口径, 统计区按档泛化);
     ④ 四向真实落点(R5)· 补平读数 · 地形改动量 · 建场时长(表兼做缓存)· 草皮自洽 · 高度权威逐格判(R4)。
   用法: node tw4-rimfoot-build-probe.cjs <源目录(干净检出)> <尺寸 320|480> <提交标签> <输出文件>
   一个 Node 进程只实测一个尺寸(adventure-core.js 装载期读 WORLD_W)。只读, 不写仓库。 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const WT = process.argv[2];
const SIZE = Number(process.argv[3] || 480);
const TAG = process.argv[4] || '(未给标签)';
const OUT = process.argv[5];
if (!WT || !OUT) {
  console.error('用法: node tw4-rimfoot-build-probe.cjs <源目录> <尺寸 320|480> <提交标签> <输出文件>');
  process.exit(2);
}
const {mkSizedWorld} = require(path.join(WT, 'test/helpers/sized-world.js'));

/* ---------- vm 侧 ①: 装原型(建场前调用): 纯剖面 shape + 补平项 + 表兼做缓存的 advHeightAt ---------- */
function vmInstall(passN, endN) {
  var W = WORLD_W; var D = WORLD_D; var N = W * D;
  var g = ADV_EDGE_GEOM; var NL = ADV_NEWLAND;
  var rw = NL.rimW; var rh = NL.rimH; var gap = NL.rimGap; var gates = g.homeGates;
  var origH = advHeightAt; var origR = advNewlandRim; /* 原函数对象。origH 体内按名调用 advNewlandRim——
    所以基底一律现算差: noise = origH − advNewlandRim(调用期的那个), 不依赖全局此刻是谁; 旧最终高度 = noise + origR */
  var noise = function (x, z) { return origH(x, z) - advNewlandRim(x, z); };
  var inBand = function (x, z) {
    return z <= g.north.rect.z2 || z >= g.south.rect.z1 || x <= g.west.rect.x2 || x >= g.east.rect.x1;
  };
  var road = function (z) { return z === g.east.openZ[0] || z === g.east.openZ[1]; };
  var prof = function (e) { return Math.round(rh * (1 - Math.abs(2 * e - rw) / rw)); };
  var endRamp = function (d) { return d <= 0 ? 0 : (d >= endN ? 1 : d / endN); };
  var passF = function (a) { return a <= gap ? 0 : (a >= gap + passN ? 1 : (a - gap) / passN); };
  var xEnd = function (x) { return Math.min(x - (g.west.rect.x2 + 1), g.east.rect.x1 - x); };
  var zEnd = function (z) { return Math.min(z - (g.north.rect.z2 + 1), g.south.rect.z1 - z); };
  var eachDir = function (x, z, fn) {
    var e;
    e = z - (g.north.rect.z2 + 1); if (e > 0 && e <= rw) fn(e, Math.abs(x - gates.north.px), xEnd(x), false);
    e = g.south.rect.z1 - z; if (e > 0 && e <= rw) fn(e, Math.abs(x - gates.south.px), xEnd(x), false);
    e = x - (g.west.rect.x2 + 1); if (e > 0 && e <= rw) fn(e, Math.abs(z - gates.west.pz), zEnd(z), false);
    e = g.east.rect.x1 - x; if (e > 0 && e <= rw) fn(e, Math.abs(z - gates.east.pz), zEnd(z), road(z));
  };
  var open = function (x, z) { return !advInCore(x, z) && !inBand(x, z); };
  var shape = function (x, z) {
    if (!open(x, z)) return 0;
    var r = 0;
    eachDir(x, z, function (e, a, dend, rd) {
      var v = Math.round(prof(e) * endRamp(dend) * (rd ? 0 : passF(a))); if (v > r) r = v;
    });
    return r;
  };
  var st = {H: null, dom: null, lab: null, delta: null, raised: 0, lowered: 0, iterations: 0, converged: false, domN: 0};
  var ensure = function () { /* 表: 可补平格及其四邻的最终高度; 固定扫描序一次算好 */
    if (st.H) return;
    var lab = new Uint8Array(N); var x; var z; var i;
    for (z = 0; z < D; z++) for (x = 0; x < W; x++) {
      i = z * W + x; var f = false; var p = false;
      if (open(x, z)) eachDir(x, z, function (e, a, dend, rd) { f = true; if (rd || a <= gap) p = true; });
      lab[i] = f ? (p ? 2 : 3) : 0;
    }
    var dom = new Uint8Array(N); var domN = 0;
    for (z = 0; z < D; z++) for (x = 0; x < W; x++) {
      i = z * W + x; if (lab[i] !== 3) continue;
      var mark = function (ii) { if (!dom[ii]) { dom[ii] = 1; domN++; } };
      mark(i); if (x + 1 < W) mark(i + 1); if (x > 0) mark(i - 1); if (z + 1 < D) mark(i + W); if (z > 0) mark(i - W);
    }
    var H = new Int8Array(N); var delta = new Int8Array(N);
    for (i = 0; i < N; i++) if (dom[i]) H[i] = noise(i % W, (i - i % W) / W) + shape(i % W, (i - i % W) / W);
    var changed = 1; var it = 0;
    for (it = 0; it < 60 && changed > 0; it++) {
      changed = 0;
      for (z = 0; z < D; z++) for (x = 0; x < W; x++) {
        i = z * W + x; if (lab[i] !== 3) continue;
        var hi = -99; var lo = 99; var j;
        if (x + 1 < W) { j = i + 1; if (H[j] > hi) hi = H[j]; if (H[j] < lo) lo = H[j]; }
        if (x > 0) { j = i - 1; if (H[j] > hi) hi = H[j]; if (H[j] < lo) lo = H[j]; }
        if (z + 1 < D) { j = i + W; if (H[j] > hi) hi = H[j]; if (H[j] < lo) lo = H[j]; }
        if (z > 0) { j = i - W; if (H[j] > hi) hi = H[j]; if (H[j] < lo) lo = H[j]; }
        if (hi >= H[i] + 2 && delta[i] < 1) { H[i]++; delta[i]++; st.raised++; changed++; }
        else if (lo <= H[i] - 2 && delta[i] > -1) { H[i]--; delta[i]--; st.lowered++; changed++; }
      }
    }
    st.H = H; st.dom = dom; st.lab = lab; st.delta = delta; st.iterations = it; st.converged = changed === 0; st.domN = domN;
  };
  advNewlandRim = shape;
  advNewlandFoot = function (x, z) { ensure(); var i = z * W + x; return st.lab[i] === 3 ? st.delta[i] : 0; };
  advHeightAt = function (x, z) { ensure(); var i = z * W + x; return st.dom[i] ? st.H[i] : noise(x, z); };
  globalThis.__rimfoot = st;
  globalThis.__rimorig = {H: function (x, z) { return noise(x, z) + origR(x, z); }}; /* 现网的最终高度 */
  return {ok: true};
}

/* ---------- vm 侧 ②: test/size-tiers.test.js 段 L 两条基线的逐步复刻(读建成世界) ---------- */
function vmSegL() {
  var g = ADV_EDGE_GEOM.homeGates.west; var H = WORLD_H;
  var top = function (x, z) { for (var y = H - 1; y >= 0; y--) { if (worldCells[(y * WORLD_D + z) * WORLD_W + x]) return y; } return 0; };
  var seq = []; var acc = {ping: 0, di1: 0, di2: 0, mai: 0};
  for (var dz = -24; dz <= 24; dz++) {
    var z = g.pz + 2.5 + dz; var bad = 0;
    for (var gx = 33; gx <= 34; gx++) {
      for (var gz = Math.floor(z - 0.3); gz <= Math.floor(z + 0.3); gz++) {
        var t = top(gx, gz); bad = Math.max(bad, t >= 25 ? 99 : 24 - t);
      }
    }
    seq.push(bad === 99 ? 99 : 24 - bad);
    acc[bad === 99 ? 'mai' : bad === 0 ? 'ping' : 'di' + Math.min(bad, 2)]++;
  }
  return {seq: seq, acc: acc};
}

/* ---------- vm 侧 ③: 落点两条线(设计线 probe-u3u4-corridor 同款判法; 只回摘要) ---------- */
function vmCorridor(hx, hz) {
  var dirMap = ADV_EDGE_DIR_MAP; var out = {}; var EPS = 1e-4;
  var solid = function (id) { return !!id && BLOCKS[id].solid !== false; };
  var fluid = function (id) { var b = BLOCKS[id]; return !!id && !!b && b.fluid !== undefined && b.fluid !== false; };
  var nm = function (id) { return id ? ((BLOCKS[id] && BLOCKS[id].name) || ('#' + id)) : 'air'; };
  var cell = function (x, z, g0) {
    var gt = g0 + 1; while (gt > g0 - 6 && !solid(getBlock(x, gt, z))) gt--;
    var f1 = getBlock(x, gt + 1, z); var f2 = getBlock(x, gt + 2, z);
    var canopy = 0; for (var yy = gt + 3; yy <= gt + 9; yy++) { if (solid(getBlock(x, yy, z))) { canopy = yy - gt; break; } }
    return {dy: gt - g0, top: nm(getBlock(x, gt, z)), f1: f1, f2: f2,
      water: fluid(getBlock(x, gt, z)) || fluid(f1), canopy: canopy};
  };
  for (var d in dirMap) {
    var p = advMapArriveAt(advHomeArriveGate(dirMap[d]));
    var inx = d === 'east' ? -1 : (d === 'west' ? 1 : 0); var inz = d === 'north' ? 1 : (d === 'south' ? -1 : 0);
    var g0 = p.y - 1; var cols = [];
    for (var cx = Math.floor(p.x - hx + EPS); cx <= Math.floor(p.x + hx - EPS); cx++) {
      for (var cz = Math.floor(p.z - hz + EPS); cz <= Math.floor(p.z + hz - EPS); cz++) cols.push([cx, cz]);
    }
    var lines = [];
    for (var ci = 0; ci < cols.length; ci++) {
      var sx = cols[ci][0]; var sz = cols[ci][1];
      var maxStep = 0; var prev = null; var bad = 0; var canopies = 0; var inland = [];
      for (var k = 0; k <= 14; k++) {
        var c = cell(sx + inx * k, sz + inz * k, g0);
        if (prev !== null && Math.abs(c.dy - prev) > maxStep) maxStep = Math.abs(c.dy - prev);
        prev = c.dy; inland.push(c.dy);
        if (solid(c.f1) || solid(c.f2) || c.water) bad++;
        if (c.canopy) canopies++;
      }
      var bandStep = 0; var bandBad = 0; var band = [];
      for (var k2 = 1; k2 <= 2; k2++) {
        var c2 = cell(sx - inx * k2, sz - inz * k2, g0);
        band.push(c2.dy + ':' + c2.top + (solid(c2.f1) ? '+' + nm(c2.f1) : ''));
        if (Math.abs(c2.dy) > bandStep) bandStep = Math.abs(c2.dy);
        if (solid(c2.f1) || solid(c2.f2) || c2.water) bandBad++;
      }
      lines.push({col: [sx, sz], maxStep: maxStep, inland: inland, bad: bad, canopies: canopies,
        band: band, bandBad: bandBad, bandStep: bandStep});
    }
    out[d] = {land: [p.x, p.y, p.z], lines: lines};
  }
  return out;
}

/* ---------- vm 侧 ④: 近圈 / 远圈普查(newlandZones 同口径; 统计区按档泛化 = 全部新区格) ---------- */
function vmZones() {
  var g = ADV_EDGE_GEOM; var W = WORLD_W; var D = WORLD_D;
  var TUFT = B_GRASS_TUFT; var FY = B_FLOWER_Y; var FW = B_FLOWER_W;
  var inBand = function (x, z) {
    return z <= g.north.rect.z2 || z >= g.south.rect.z1 || x <= g.west.rect.x2 || x >= g.east.rect.x1;
  };
  var zones = {near: {area: 0, tree: 0, tuft: 0, flower: 0}, far: {area: 0, tree: 0, tuft: 0, flower: 0}};
  for (var x = 0; x < W; x++) for (var z = 0; z < D; z++) {
    if (inBand(x, z)) continue;
    var b = advNewlandBand(x, z); if (b === 'core') continue;
    var band = zones[b]; band.area++;
    var hasLog = false; var topId = 0;
    for (var y = 47; y >= 0; y--) {
      var bl = worldCells[(y * D + z) * W + x];
      if (!bl) continue;
      if (topId === 0) topId = bl;
      if (bl === 5) hasLog = true;
    }
    if (hasLog) band.tree++;
    if (topId === TUFT) band.tuft++;
    if (topId === FY || topId === FW) band.flower++;
  }
  return zones;
}

/* ---------- vm 侧 ⑤: 新区里「高度权威所指的格不是草皮」的格数(结构与路面之外的净值; 两态相减看自洽) ---------- */
function vmGrass() {
  var g = ADV_EDGE_GEOM; var W = WORLD_W; var D = WORLD_D; var G = ADV_GROUND; var bad = 0;
  var inBand = function (x, z) {
    return z <= g.north.rect.z2 || z >= g.south.rect.z1 || x <= g.west.rect.x2 || x >= g.east.rect.x1;
  };
  for (var x = 0; x < W; x++) for (var z = 0; z < D; z++) {
    if (inBand(x, z) || advInCore(x, z)) continue;
    var h = advHeightAt(x, z);
    if (getBlock(x, G + h, z) !== 1) bad++;
  }
  return bad;
}

/* ---------- vm 侧 ⑤b: 段 L 窗口若干位上落点盒邻近列的方块清单(自 y=20 到 30 的非空块; 看基线为什么变) ---------- */
function vmCols(dzs) {
  var g = ADV_EDGE_GEOM.homeGates.west; var nm = function (id) { return id ? ((BLOCKS[id] && BLOCKS[id].name) || ('#' + id)) : ''; };
  var out = {};
  for (var k = 0; k < dzs.length; k++) {
    var z = g.pz + 2.5 + dzs[k]; var rows = [];
    for (var gx = 32; gx <= 35; gx++) {
      var gz = Math.floor(z + 0.3); var bl = [];
      for (var y = 20; y <= 30; y++) { var id = worldCells[(y * WORLD_D + gz) * WORLD_W + gx]; if (id) bl.push(y + ':' + nm(id)); }
      rows.push('x' + gx + '[' + bl.join(' ') + ']');
    }
    out[dzs[k]] = rows.join(' ');
  }
  return out;
}

/* ---------- vm 侧 ⑥: 原型世界读数: 补平统计 + 地形改动量 + 高度权威逐格判(R2–R4 合计) ---------- */
function vmProtoStats() {
  var W = WORLD_W; var D = WORLD_D; var N = W * D;
  var st = globalThis.__rimfoot; var orig = globalThis.__rimorig;
  var touched = 0; var up = 0; var down = 0; var offDomain = 0;
  var changed = 0; var chgHist = {};
  var lab = new Uint8Array(N); var H = new Int8Array(N);
  var g = ADV_EDGE_GEOM;
  var inBand = function (x, z) {
    return z <= g.north.rect.z2 || z >= g.south.rect.z1 || x <= g.west.rect.x2 || x >= g.east.rect.x1;
  };
  for (var z = 0; z < D; z++) for (var x = 0; x < W; x++) {
    var i = z * W + x; var isBand = inBand(x, z) || advInCore(x, z);
    lab[i] = isBand ? 0 : (st.lab[i] === 0 ? 1 : st.lab[i]);
    if (st.delta[i] !== 0) {
      touched++; if (st.delta[i] > 0) up++; else down++;
      if (st.lab[i] !== 3) offDomain++;
    }
    H[i] = advHeightAt(x, z);
    if (!isBand) {
      var dlt = H[i] - orig.H(x, z);
      if (dlt !== 0) { changed++; chgHist[dlt] = (chgHist[dlt] || 0) + 1; }
    }
  }
  var c = {openOpen: 0, corr: 0, foot: 0, zoneToBandCore: 0, openToBandCore: 0, maxAbs: 0};
  var pair = function (i0, i1) {
    var d = Math.abs(H[i0] - H[i1]); if (d <= 1) return;
    var l0 = lab[i0]; var l1 = lab[i1];
    if (l0 === 0 && l1 === 0) return;
    if (d > c.maxAbs) c.maxAbs = d;
    if (l0 === 0 || l1 === 0) { if ((l0 === 0 ? l1 : l0) === 1) c.openToBandCore++; else c.zoneToBandCore++; return; }
    c.openOpen++; if (l0 === 2 || l1 === 2) c.corr++; else c.foot++;
  };
  for (var z2 = 0; z2 < D; z2++) for (var x2 = 0; x2 < W; x2++) {
    var i0 = z2 * W + x2; if (x2 + 1 < W) pair(i0, i0 + 1); if (z2 + 1 < D) pair(i0, i0 + W);
  }
  c.judged = c.openOpen + c.zoneToBandCore + c.openToBandCore;
  return {raised: st.raised, lowered: st.lowered, iterations: st.iterations, converged: st.converged, domN: st.domN,
    touched: touched, up: up, down: down, offDomain: offDomain, changed: changed, chgHist: chgHist, pairs: c};
}

/* ---------- 宿主侧流程 ---------- */
const walk = (rel, acc) => {
  for (const e of fs.readdirSync(path.join(WT, rel), {withFileTypes: true})) {
    const r = rel + '/' + e.name;
    if (e.isDirectory()) walk(r, acc); else acc.push(r);
  }
  return acc;
};
const fp = (() => {
  const h = crypto.createHash('sha256'); const files = walk('js', []).concat(walk('test/helpers', [])).sort();
  for (const f of files) {
    h.update(f); h.update('\0'); h.update(fs.readFileSync(path.join(WT, f))); h.update('\0');
  }
  return {n: files.length, s: h.digest('hex').slice(0, 16)};
})();

/* test/size-tiers.test.js 段 L「西门沿边五态绝对账」现值(照抄测试体; 现网侧对上 = 本探针对该测试的复刻可信;
  原型侧对不上 = 本卡落地后该条转红, 要重取基线) */
const SEG_L_ACC = {320: {ping: 0, di1: 5, di2: 22, mai: 22}, 480: {ping: 1, di1: 7, di2: 18, mai: 23}};

const w = mkSizedWorld({size: SIZE});
const PL = w.run('PLAYER');
const hx = (typeof PL.hx === 'number') ? PL.hx : 0.3; const hz = (typeof PL.hz === 'number') ? PL.hz : hx;
const REPS = 5;
const med = (a) => a.slice().sort((u, v) => u - v)[Math.floor(a.length / 2)];
const COL_DZ = [-8, -7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8];
const collect = () => ({
  segl: w.run('(' + vmSegL.toString() + ')()'),
  corridor: w.run('(' + vmCorridor.toString() + ')(' + hx + ',' + hz + ')'),
  zones: w.run('(' + vmZones.toString() + ')()'),
  grass: w.run('(' + vmGrass.toString() + ')()'),
  cols: w.run('(' + vmCols.toString() + ')(' + JSON.stringify(COL_DZ) + ')'),
  oob: w.oob(),
  hash: w.hash(),
});

const tBase = [];
let base;
for (let r = 0; r < REPS; r++) {
  const t0 = performance.now(); w.build('home'); tBase.push(performance.now() - t0);
}
base = collect();

w.run('(' + vmInstall.toString() + ')(4,8)');
const tFirst0 = performance.now(); w.build('home'); const tFirst = performance.now() - tFirst0;
const proto = collect();
const stats = w.run('(' + vmProtoStats.toString() + ')()');
const tProto = [];
for (let r = 0; r < REPS; r++) {
  const t0 = performance.now(); w.build('home'); tProto.push(performance.now() - t0);
}

const lines = [];
const P = (s) => lines.push(s);
const sameArr = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const diffIdx = (a, b) => a.map((v, i) => (v === b[i] ? null : (i - 24) + ':' + b[i] + '→' + v)).filter((v) => v !== null);
const corridorOk = (c) => Object.keys(c).every((d) => c[d].lines.every((l) => l.maxStep <= 1 && l.bad === 0 && l.bandBad === 0 && l.bandStep <= 1));
const ratioOk = (zones, key, near, far) => {
  const nd = zones.near[key] / zones.near.area; const fd = zones.far[key] / zones.far.area; const want = near / far;
  return {ok: nd > 0 && fd > 0 && nd / fd >= want * 0.6 && nd / fd <= want * 1.7, got: Number((nd / fd).toFixed(3)), want: Number(want.toFixed(3))};
};
const i7 = (zones) => {
  const S = {tree: {near: 0.0044, far: 0.0008}, tuft: {near: 0.045, far: 0.012}, flower: {near: 0.005, far: 0.001}};
  const farWant = S.flower.far * zones.far.area; const nearWant = S.flower.near * zones.near.area + 70;
  return {
    tree: ratioOk(zones, 'tree', S.tree.near, S.tree.far), tuft: ratioOk(zones, 'tuft', S.tuft.near, S.tuft.far),
    flowerFar: {ok: Math.abs(zones.far.flower - farWant) <= farWant * 0.4, got: zones.far.flower, want: Number(farWant.toFixed(1))},
    flowerNear: {ok: Math.abs(zones.near.flower - nearWant) <= nearWant * 0.25, got: zones.near.flower, want: Number(nearWant.toFixed(1))},
  };
};
const zstr = (z) => '近圈 ' + z.near.area + ' 格: 树 ' + z.near.tree + ' 草丛 ' + z.near.tuft + ' 花 ' + z.near.flower +
  ' · 远圈 ' + z.far.area + ' 格: 树 ' + z.far.tree + ' 草丛 ' + z.far.tuft + ' 花 ' + z.far.flower;
const j = (o) => JSON.stringify(o);

P('## T-W4 拆解 v1.3 · W4-03 屏障完整形态「原型实跑建场」取证 · 基线 ' + TAG + ' · 尺寸 ' + SIZE + '² · 源 ' + WT +
  ' · 源码指纹 ' + fp.s + '(' + fp.n + ' 文件) · 运行 ' + new Date().toISOString() +
  ' · 装具 test/helpers/sized-world.js · 原型 = 探针 vm 上下文内改写 advNewlandRim / advHeightAt 绑定(rimPass 4 · rimEnd 8 · 补平开 · 表兼做缓存), 不动仓库文件 · 开发机口径, iPad 零实测');
P('- 建场时长(ms; 现网 ' + REPS + ' 次中位 / 原型首次建场〔含建表〕/ 原型后续 ' + REPS + ' 次中位): ' + med(tBase).toFixed(0) + ' / ' + tFirst.toFixed(0) +
  ' / ' + med(tProto).toFixed(0) + ' · 首次建场的差 = 表的净代价(表内格的噪声本就要各算一遍, 缓存把它们抵掉)');
P('- 越界写哨兵: 现网 ' + base.oob.length + ' · 原型 ' + proto.oob.length + ' · 建场哈希: 现网 ' + base.hash.slice(0, 12) + ' · 原型 ' + proto.hash.slice(0, 12));
P('');
P('① test/size-tiers.test.js 段 L 两条地形统计基线(西门沿边 ±24, x=33..34 列顶; 现网侧 = 测试体现值)');
P('-   较差序列(49 位, 自沿边 −24 起): 现网 ' + j(base.segl.seq));
P('-   原型 ' + j(proto.segl.seq) + (sameArr(proto.segl.seq, base.segl.seq) ? ' · 与现网逐位相同' :
  ' · 与现网不同的位(沿边偏移: 现网 → 原型): ' + diffIdx(proto.segl.seq, base.segl.seq).join(' · ')));
P('-   五态绝对账: 现网 ' + j(base.segl.acc) + '(= 测试夹具 ' + j(SEG_L_ACC[SIZE]) + ' → ' +
  sameArr(Object.values(base.segl.acc), Object.values(SEG_L_ACC[SIZE])) + ')' + ' · 原型 ' + j(proto.segl.acc) + '(= 测试夹具 → ' +
  sameArr(Object.values(proto.segl.acc), Object.values(SEG_L_ACC[SIZE])) + ')');
for (const dz of COL_DZ) {
  if (base.cols[dz] === proto.cols[dz]) continue;
  P('-   西向走廊两侧沿边偏移 ' + dz + '(z = 门轴 + 2.5 + 偏移)处 x32..35 四列, 自 y20 到 30 的非空块:');
  P('     现网 ' + base.cols[dz]);
  P('     原型 ' + proto.cols[dz]);
}
P('');
P('② U3+U4 稿 §3.5 第 5 / 6 条(真实落点; 盖住的每一列; 朝图内 15 格相邻高差 ≤ 1、脚 / 头无实心无水; 朝带 2 格)');
P('-   现网全部成立 ' + corridorOk(base.corridor) + ' · 原型全部成立 ' + corridorOk(proto.corridor));
for (const d of Object.keys(proto.corridor)) {
  const o = proto.corridor[d]; const b = base.corridor[d];
  P('    - ' + d + ': 落点 现网 (' + b.land.join(', ') + ') → 原型 (' + o.land.join(', ') + ') ' + (sameArr(b.land, o.land) ? '相同' : '**不同**'));
  o.lines.forEach((l, k) => {
    const bl = b.lines[k];
    P('      · 自盖住的格 (' + l.col.join(', ') + ') 朝图内 dy ' + l.inland.join(' ') + ' · 相邻高差最大 ' + l.maxStep + ' · 脚 / 头阻挡格 ' + l.bad +
      ' · 头顶树冠 ' + l.canopies + ' · 朝带 2 格 ' + l.band.join(' , ') + '(相邻高差最大 ' + l.bandStep + ', 阻挡 ' + l.bandBad + ')' +
      (sameArr(l.inland, bl.inland) ? '' : ' ·〔现网 dy ' + bl.inland.join(' ') + '〕'));
  });
}
P('');
P('③ I7 近圈 / 远圈普查与比值判准(统计区按档泛化 = 全部新区格; 测试体只在 320² 跑且统计区是 [40,280)² 内, 读数同量级)');
P('-   现网: ' + zstr(base.zones));
P('-   原型: ' + zstr(proto.zones));
P('-   判准 现网: 树 ' + j(i7(base.zones).tree) + ' · 草丛 ' + j(i7(base.zones).tuft) + ' · 远圈花 ' + j(i7(base.zones).flowerFar) + ' · 近圈花 ' + j(i7(base.zones).flowerNear));
P('-   判准 原型: 树 ' + j(i7(proto.zones).tree) + ' · 草丛 ' + j(i7(proto.zones).tuft) + ' · 远圈花 ' + j(i7(proto.zones).flowerFar) + ' · 近圈花 ' + j(i7(proto.zones).flowerNear));
P('');
P('④ 原型读数');
P('-   补平: 收敛 ' + stats.converged + ' · 轮 ' + stats.iterations + ' · 升 ' + stats.raised + ' 降 ' + stats.lowered + ' 格次 · 动到的格 ' + stats.touched +
  '(升 ' + stats.up + ' · 降 ' + stats.down + ')· 单格最大改动 1(硬约束)· 域外误动 ' + stats.offDomain + ' · 表内格 ' + stats.domN);
P('-   地形改动量(新区里最终高度 ≠ 现网的格): ' + stats.changed + ' · 按差值分布(新 − 旧: 格数) ' +
  Object.keys(stats.chgHist).sort((a, b) => a - b).map((k) => k + ':' + stats.chgHist[k]).join(' · '));
P('-   高度权威逐格判(四邻每对一次, 读 advHeightAt): 判入邻对 ' + stats.pairs.judged + '(新区内部 ' + stats.pairs.openOpen + '〔垭口边 ' + stats.pairs.corr +
  ' · 坡脚 ' + stats.pairs.foot + '〕· 端头贴带 ' + stats.pairs.zoneToBandCore + ' · 带外新区贴带或核 ' + stats.pairs.openToBandCore + ')· 最大高差 ' + stats.pairs.maxAbs);
P('-   草皮自洽(新区里「高度权威所指的格不是草皮」的格数; 现网 ' + base.grass + ' → 原型 ' + proto.grass + '; 差值来自路面 / 点状续路等既有件的落位随高度微移, 不是地层错位)');
fs.writeFileSync(OUT, lines.join('\n') + '\n', 'utf8');
console.log('写出 ' + OUT + ' (' + lines.length + ' 行)');
