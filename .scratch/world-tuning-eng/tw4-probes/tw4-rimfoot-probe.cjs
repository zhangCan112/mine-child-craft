'use strict';
/* tw4-rimfoot-probe.cjs —— T-W4 拆解 v1.3 · W4-03 屏障完整形态(垭口 / 端头收坡 / 坡脚补平)
   的工程取证(只读探针; architect, 2026-11-27)。问四件事:
   ① 红基线: 现网(e8de126 的 js/)按高度权威 advHeightAt 逐格数「相邻高差 > 1」的邻对,
      能否复现 U3+U4 稿 §2.5 的现状数(320² 438 / 480² 630)——红测试按 advHeightAt 取数是否成立;
   ② 参考做法(稿 §2.5【UI 建议】: 两处升坡的纯剖面 + 可升可降的坡脚补平)落成「每格最多动 1 格」
      硬约束后, 能否同时归零、动多少格、几轮收敛;
   ③ 代价: 补平表的计算耗时(只算屏障带 vs 整图预算)——WAF-3「最终代价由工程线评」的输入;
   ④ 约束: 垭口格(走廊 / 东向主路两行)零改动、四向落点朝图内 / 朝带两条线在补平后的读数。
   做法: 装具 test/helpers/sized-world.js 建场后, 在 vm 里取 基底 = advHeightAt − advNewlandRim,
   换上带两处升坡的新屏障, 再做补平; **只算高度场, 不写方块**——是可行性 / 代价取证, 不是实测建场读数。
   与设计线 probe-u3u4-rimsim 的区别: 那支的补平每格至多 4 次、没有硬约束; 本支把「每格最多动 1 格」
   做成硬约束(升过的格不再升、降过的格不再降), 看还能不能归零; 另计耗时与落点两条线。
   用法: node tw4-rimfoot-probe.cjs <源目录(干净检出)> <尺寸 160|320|480> <提交标签> <输出文件>
   四组槽值: 定稿 4 / 8 · 留余量对照 3 / 8 与 4 / 6(设计线 rimsim 同组) · 另试体量 rimW 32 / rimH 6 配 rimPass 6 / rimEnd 12
   (U3+U4 稿 §9.1 问一的 B 选项, PO 未选; 该组只看「升坡 + 补平」两行, 红基线与改动格数仍按现网 16 / 3 算, 无意义)。
   一个 Node 进程只实测一个尺寸(adventure-core.js 装载期读 WORLD_W)。只读, 不写仓库。 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const WT = process.argv[2];
const SIZE = Number(process.argv[3] || 480);
const TAG = process.argv[4] || '(未给标签)';
const OUT = process.argv[5];
if (!WT || !OUT) {
  console.error('用法: node tw4-rimfoot-probe.cjs <源目录> <尺寸> <提交标签> <输出文件>');
  process.exit(2);
}
const {mkSizedWorld} = require(path.join(WT, 'test/helpers/sized-world.js'));

/* ---------- vm 侧主函数(建场后调用): 标签 → 红基线 → 纯剖面 → 补平 → 落点两条线 → 计时 ---------- */
function vmMain(passN, endN, hx, hz, reps, wN, hN) {
  var W = WORLD_W; var D = WORLD_D; var N = W * D;
  var g = ADV_EDGE_GEOM; var NL = ADV_NEWLAND;
  var rw = wN || NL.rimW; var rh = hN || NL.rimH; /* 可选覆盖: 试别的体量(现网槽值不变, 只在本函数内生效) */
  var gap = NL.rimGap; var gates = g.homeGates;
  var now = function () { return performance.now(); };
  var inBand = function (x, z) {
    return z <= g.north.rect.z2 || z >= g.south.rect.z1 || x <= g.west.rect.x2 || x >= g.east.rect.x1;
  };
  var road = function (z) { return z === g.east.openZ[0] || z === g.east.openZ[1]; };
  var prof = function (e) { return Math.round(rh * (1 - Math.abs(2 * e - rw) / rw)); };
  var endRamp = function (d) { return d <= 0 ? 0 : (d >= endN ? 1 : d / endN); };
  var passF = function (a) { return a <= gap ? 0 : (a >= gap + passN ? 1 : (a - gap) / passN); };
  var xEnd = function (x) { return Math.min(x - (g.west.rect.x2 + 1), g.east.rect.x1 - x); };
  var zEnd = function (z) { return Math.min(z - (g.north.rect.z2 + 1), g.south.rect.z1 - z); };
  /* 某格命中的各向环带(与 advNewlandRim 的 eN/eS/eW/eE 同式): fn(e, 到门轴沿边距离, 到环带端头距离, 是否东向主路行) */
  var eachDir = function (x, z, fn) {
    var e;
    e = z - (g.north.rect.z2 + 1); if (e > 0 && e <= rw) fn(e, Math.abs(x - gates.north.px), xEnd(x), false);
    e = g.south.rect.z1 - z; if (e > 0 && e <= rw) fn(e, Math.abs(x - gates.south.px), xEnd(x), false);
    e = x - (g.west.rect.x2 + 1); if (e > 0 && e <= rw) fn(e, Math.abs(z - gates.west.pz), zEnd(z), false);
    e = g.east.rect.x1 - x; if (e > 0 && e <= rw) fn(e, Math.abs(z - gates.east.pz), zEnd(z), road(z));
  };
  var open = function (x, z) { return !advInCore(x, z) && !inBand(x, z); }; /* 新区格 */
  var inZone = function (x, z) { var f = false; if (open(x, z)) eachDir(x, z, function () { f = true; }); return f; };
  var isPass = function (x, z) { /* 垭口格: 屏障环带内、走廊或东向主路两行 */
    var f = false; if (open(x, z)) eachDir(x, z, function (e, a, dend, rd) { if (rd || a <= gap) f = true; }); return f;
  };
  var inMid = function (x, z) { /* 中段: 命中的每一向, 两处升坡系数都是 1(远离垭口与端头) */
    var n = 0; var all = true;
    if (open(x, z)) eachDir(x, z, function (e, a, dend, rd) { n++; if (rd || a < gap + passN || dend < endN) all = false; });
    return n > 0 && all;
  };
  var inRamp = function (x, z) { /* 升坡段里(任一向的沿边系数或端头系数落在 0 与 1 之间) */
    var f = false; if (open(x, z)) eachDir(x, z, function (e, a, dend, rd) { if ((!rd && a > gap && a < gap + passN) || (dend > 0 && dend < endN)) f = true; }); return f;
  };
  var shape = function (x, z) { /* 新屏障的纯剖面(逐格纯函数; 参考算法 = 纯剖面 × 端头系数 × 沿边系数, 各向取 max) */
    if (!open(x, z)) return 0;
    var r = 0;
    eachDir(x, z, function (e, a, dend, rd) {
      var v = Math.round(prof(e) * endRamp(dend) * (rd ? 0 : passF(a))); if (v > r) r = v;
    });
    return r;
  };

  /* 标签: 0 带或核 · 1 新区·屏障带外 · 2 新区·屏障带内·垭口或主路(补平不动) · 3 新区·屏障带内·可补平 */
  var lab = new Uint8Array(N); var base = new Int8Array(N); var r0 = new Int8Array(N); var r1 = new Int8Array(N);
  var cnt = [0, 0, 0, 0]; var rim0Pos = 0; var rim1Pos = 0; var shapeDiff = 0;
  for (var z = 0; z < D; z++) for (var x = 0; x < W; x++) {
    var i = z * W + x;
    var cur = advNewlandRim(x, z); r0[i] = cur; base[i] = advHeightAt(x, z) - cur; if (cur > 0) rim0Pos++;
    var L = open(x, z) ? (inZone(x, z) ? (isPass(x, z) ? 2 : 3) : 1) : 0; lab[i] = L; cnt[L]++;
    r1[i] = shape(x, z); if (r1[i] > 0) rim1Pos++; if (r1[i] !== cur) shapeDiff++;
  }
  var mk = function (rr) { var H = new Int8Array(N); for (var q = 0; q < N; q++) H[q] = base[q] + rr[q]; return H; };

  /* 邻对: 四邻每对数一次(取 +x / +z 两向); 分类按两侧标签。
     openOpen = 两个格都在新区(其中 corr = 至少一侧是垭口格, foot = 其余);
     zoneToBandCore = 屏障带内格 ↔ 带或核(端头贴带); openToBandCore = 屏障带外新区格 ↔ 带或核(与本卡无关, 应恒 0) */
  var count = function (H) {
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
    return c;
  };

  /* 补平(可升可降; cap = 每格改动的硬上限): 域 = 可补平格; 先看能不能升, 升不了再降; 固定扫描序 */
  var fill = function (H0, cap, maxIt) {
    var H = new Int8Array(H0); var delta = new Int8Array(N); var changed = 1; var it = 0; var raised = 0; var lowered = 0;
    for (it = 0; it < maxIt && changed > 0; it++) {
      changed = 0;
      for (var z3 = 0; z3 < D; z3++) for (var x3 = 0; x3 < W; x3++) {
        var i = z3 * W + x3; if (lab[i] !== 3) continue;
        var hi = -99; var lo = 99; var j;
        if (x3 + 1 < W) { j = i + 1; if (H[j] > hi) hi = H[j]; if (H[j] < lo) lo = H[j]; }
        if (x3 > 0) { j = i - 1; if (H[j] > hi) hi = H[j]; if (H[j] < lo) lo = H[j]; }
        if (z3 + 1 < D) { j = i + W; if (H[j] > hi) hi = H[j]; if (H[j] < lo) lo = H[j]; }
        if (z3 > 0) { j = i - W; if (H[j] > hi) hi = H[j]; if (H[j] < lo) lo = H[j]; }
        if (hi >= H[i] + 2 && delta[i] < cap) { H[i]++; delta[i]++; raised++; changed++; }
        else if (lo <= H[i] - 2 && delta[i] > -cap) { H[i]--; delta[i]--; lowered++; changed++; }
      }
    }
    var touched = 0; var up = 0; var down = 0; var sum = 0; var maxAbs = 0; var passTouched = 0;
    for (var q = 0; q < N; q++) {
      sum = (sum * 31 + delta[q]) % 1000000007;
      if (delta[q] !== 0) {
        touched++; if (delta[q] > 0) up++; else down++;
        if (delta[q] > maxAbs) maxAbs = delta[q]; if (-delta[q] > maxAbs) maxAbs = -delta[q];
        if (lab[q] !== 3) passTouched++;
      }
    }
    return {H: H, delta: delta, iterations: it, raised: raised, lowered: lowered, converged: changed === 0,
      touched: touched, up: up, down: down, maxAbs: maxAbs, offDomain: passTouched, checksum: sum};
  };

  /* 各态读数 */
  var H0 = mk(r0); var HA = mk(r1);
  var cur = count(H0); var stepA = count(HA);
  var FC = fill(HA, 1, 60); var FC2 = fill(HA, 1, 60); var F4 = fill(HA, 4, 40);
  var stepC = count(FC.H); var step4 = count(F4.H);

  /* 改动格的分布: 按到带内缘的最小距离 e(1..rimW) × 升 / 降 */
  var byE = {}; var midTouched = 0; var rampTouched = 0;
  for (var z4 = 0; z4 < D; z4++) for (var x4 = 0; x4 < W; x4++) {
    var i4 = z4 * W + x4; if (FC.delta[i4] === 0) continue;
    var eMin = 99; eachDir(x4, z4, function (e) { if (e < eMin) eMin = e; });
    var k = eMin + (FC.delta[i4] > 0 ? '+' : '-'); byE[k] = (byE[k] || 0) + 1;
    if (inMid(x4, z4)) midTouched++;
    if (inRamp(x4, z4)) rampTouched++;
  }
  var r1MidDiff = 0; /* 中段里纯加高被两处升坡改掉的格数(应恒 0: R1 纯剖面不变) */
  for (var z5 = 0; z5 < D; z5++) for (var x5 = 0; x5 < W; x5++) {
    var i5 = z5 * W + x5; if (r1[i5] !== r0[i5] && inMid(x5, z5)) r1MidDiff++;
  }

  /* 纯剖面读数(不带补平): R1 中段剖面 · R2 垭口沿边(脊顶行, 自门轴沿边 +9 → −9) · R3 端头(脊顶行, 自端头起 0..12) */
  var midX = W / 2;
  var pR1 = []; for (var e1 = 1; e1 <= rw; e1++) pR1.push(shape(midX, g.north.rect.z2 + 1 + e1));
  var zR = g.north.rect.z2 + 1 + rw / 2; var px = gates.north.px;
  var pR2 = []; for (var a = 9; a >= -9; a--) pR2.push(shape(px + a, zR));
  var pR2e = []; for (var a2 = -6; a2 <= 6; a2++) pR2e.push(shape(g.east.rect.x1 + 1 - rw / 2, gates.east.pz + a2 + 0.5));
  var pR3 = []; for (var d2 = 0; d2 <= 12; d2++) pR3.push(shape(g.west.rect.x2 + 1 + d2, zR));

  /* 落点两条线(真实算式取落点; 落点盒盖住的每一列, 自落点格朝带 2 格、朝图内 14 格): 补平后的高度与相邻差 */
  var dirMap = ADV_EDGE_DIR_MAP; var vec = {north: [0, 1], south: [0, -1], west: [1, 0], east: [-1, 0]};
  var names = {north: '北', south: '南', west: '西', east: '东'}; var land = {};
  for (var dd in vec) {
    var p = advMapArriveAt(advHomeArriveGate(dirMap[dd]));
    var sx = Math.floor(p.x - hx + 1e-4); var ex = Math.floor(p.x + hx - 1e-4);
    var sz = Math.floor(p.z - hz + 1e-4); var ez = Math.floor(p.z + hz - 1e-4);
    var maxStep = 0; var maxDelta = 0; var fillable = 0; var cols = 0; var first = [];
    for (var cx = sx; cx <= ex; cx++) for (var cz = sz; cz <= ez; cz++) {
      cols++; var line = [];
      for (var k = -2; k <= 14; k++) {
        var qx = cx + vec[dd][0] * k; var qz = cz + vec[dd][1] * k; var qi = qz * W + qx;
        line.push(FC.H[qi]);
        if (Math.abs(FC.delta[qi]) > maxDelta) maxDelta = Math.abs(FC.delta[qi]);
        if (lab[qi] === 3) fillable++;
      }
      for (var j2 = 1; j2 < line.length; j2++) { var st = Math.abs(line[j2] - line[j2 - 1]); if (st > maxStep) maxStep = st; }
      if (first.length === 0) first = line;
    }
    land[names[dd]] = {p: [Number(p.x.toFixed(2)), p.y, Number(p.z.toFixed(2))], cols: cols, maxStep: maxStep,
      maxDelta: maxDelta, fillableOnLine: fillable, line: first};
  }

  /* 计时(各取 reps 次中位; 开发机口径): 现网 advHeightAt 整图一轮 / 屏障带及外一圈的基底与纯剖面 / 补平 / 整图预算 */
  var need = new Uint8Array(N); var needN = 0;
  for (var z6 = 0; z6 < D; z6++) for (var x6 = 0; x6 < W; x6++) {
    var i6 = z6 * W + x6; if (lab[i6] !== 3) continue;
    var mark = function (ii) { if (!need[ii]) { need[ii] = 1; needN++; } };
    mark(i6); if (x6 + 1 < W) mark(i6 + 1); if (x6 > 0) mark(i6 - 1); if (z6 + 1 < D) mark(i6 + W); if (z6 > 0) mark(i6 - W);
  }
  var med = function (arr) { var s = arr.slice().sort(function (u, v) { return u - v; }); return s[Math.floor(s.length / 2)]; };
  var tPass = []; var tZone = []; var tFill = []; var tFull = []; var tMemo = [];
  /* 表兼做缓存时的整图一轮: 表内格(屏障带可补平格及其四邻)查表, 表外格照旧问噪声(屏障与补平在表外恒 0) */
  var memo = new Int8Array(N); for (var qm = 0; qm < N; qm++) if (need[qm]) memo[qm] = FC.H[qm];
  for (var r = 0; r < reps; r++) {
    var t0 = now(); var acc = 0;
    for (var q3 = 0; q3 < N; q3++) acc += advHeightAt(q3 % W, (q3 - q3 % W) / W);
    tPass.push(now() - t0);
    t0 = now(); acc = 0;
    for (var q4 = 0; q4 < N; q4++) if (need[q4]) acc += (advHeightAt(q4 % W, (q4 - q4 % W) / W) - advNewlandRim(q4 % W, (q4 - q4 % W) / W)) + shape(q4 % W, (q4 - q4 % W) / W);
    tZone.push(now() - t0);
    t0 = now(); fill(HA, 1, 60); tFill.push(now() - t0);
    t0 = now(); acc = 0;
    for (var q5 = 0; q5 < N; q5++) acc += (advHeightAt(q5 % W, (q5 - q5 % W) / W) - advNewlandRim(q5 % W, (q5 - q5 % W) / W)) + shape(q5 % W, (q5 - q5 % W) / W);
    tFull.push(now() - t0);
    t0 = now(); acc = 0;
    for (var q6 = 0; q6 < N; q6++) acc += need[q6] ? memo[q6] : (advHeightAt(q6 % W, (q6 - q6 % W) / W) - advNewlandRim(q6 % W, (q6 - q6 % W) / W));
    tMemo.push(now() - t0);
  }
  return {labels: cnt, rim0Pos: rim0Pos, rim1Pos: rim1Pos, shapeDiff: shapeDiff, r1MidDiff: r1MidDiff,
    cur: cur, stepA: stepA, stepC: stepC, step4: step4,
    fc: {iterations: FC.iterations, raised: FC.raised, lowered: FC.lowered, converged: FC.converged,
      touched: FC.touched, up: FC.up, down: FC.down, maxAbs: FC.maxAbs, offDomain: FC.offDomain},
    f4: {iterations: F4.iterations, raised: F4.raised, lowered: F4.lowered, converged: F4.converged,
      touched: F4.touched, maxAbs: F4.maxAbs, offDomain: F4.offDomain},
    deterministic: FC.checksum === FC2.checksum, byE: byE, midTouched: midTouched, rampTouched: rampTouched,
    profiles: {R1: pR1, R2: pR2, R2east: pR2e, R3: pR3}, land: land,
    time: {pass: med(tPass), zone: med(tZone), fill: med(tFill), full: med(tFull), memo: med(tMemo)},
    tableCells: needN, slots: {rimW: rw, rimH: rh, rimGap: gap, rimPass: passN, rimEnd: endN}};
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

const w = mkSizedWorld({size: SIZE});
const tBuild0 = performance.now();
w.build('home');
const tBuild = performance.now() - tBuild0;
const PL = w.run('PLAYER');
const hx = (typeof PL.hx === 'number') ? PL.hx : 0.3; const hz = (typeof PL.hz === 'number') ? PL.hz : hx;

const lines = [];
const P = (s) => lines.push(s);
const f = (c) => '判入邻对 ' + c.judged + '(新区内部 ' + c.openOpen + '〔垭口边 ' + c.corr + ' · 坡脚 ' + c.foot +
  '〕· 端头贴带 ' + c.zoneToBandCore + ' · 带外新区贴带或核 ' + c.openToBandCore + ')· 最大高差 ' + c.maxAbs;
P('## T-W4 拆解 v1.3 · W4-03 屏障完整形态工程取证 · 基线 ' + TAG + ' · 尺寸 ' + SIZE + '² · 源 ' + WT +
  ' · 源码指纹 ' + fp.s + '(' + fp.n + ' 文件) · 运行 ' + new Date().toISOString() +
  ' · 装具 test/helpers/sized-world.js · 只算高度场(基底 = advHeightAt − advNewlandRim; 不写方块) · 开发机口径, iPad 零实测');
P('home 建场(现网, 装具口径) ' + tBuild.toFixed(0) + ' ms · PLAYER.hx ' + hx + ' · 邻对 = 四邻每对数一次(取 +x / +z 两向)');
if (SIZE === 160) {
  const S0 = w.run('(() => { let n = 0; for (let z = 0; z < WORLD_D; z++) for (let x = 0; x < WORLD_W; x++)' +
    ' if (advNewlandRim(x, z) !== 0) n++; return {rimPos: n, W: WORLD_W, D: WORLD_D, o: ADV_O}; })()');
  P('- 160²: advNewlandRim 非零格 ' + S0.rimPos + ' / ' + (S0.W * S0.D) + '(全域 ⊆ core ∪ 带 → 屏障带为空, 补平域为空) · ADV_O ' + JSON.stringify(S0.o));
} else {
  for (const [passN, endN, wN, hN] of [[4, 8, 0, 0], [3, 8, 0, 0], [4, 6, 0, 0], [6, 12, 32, 6]]) {
    const S = w.run('(' + vmMain.toString() + ')(' + passN + ',' + endN + ',' + hx + ',' + hz + ',5,' + wN + ',' + hN + ')');
    P('');
    P('### rimPass ' + passN + ' · rimEnd ' + endN + (wN ? '(体量另试: rimW ' + wN + ' · rimH ' + hN + ')' : '') + '(rimFoot 开)');
    P('- 格数: 带或核 ' + S.labels[0] + ' · 新区屏障带外 ' + S.labels[1] + ' · 屏障带内垭口或主路 ' + S.labels[2] +
      ' · 屏障带内可补平 ' + S.labels[3] + ' · 屏障加高 > 0 的格: 现网 ' + S.rim0Pos + ' → 新形态 ' + S.rim1Pos +
      ' · 纯加高被两处升坡改掉的格 ' + S.shapeDiff + '(其中落在中段的 ' + S.r1MidDiff + ', 应为 0)');
    P('- ① 红基线 · 现网直切(advHeightAt): ' + f(S.cur));
    P('- 只加两处升坡、不补平: ' + f(S.stepA));
    P('- ② 升坡 + 补平〔每格最多动 1 格 = 硬约束〕: ' + f(S.stepC) + ' · 收敛 ' + S.fc.converged + ' · 轮 ' + S.fc.iterations +
      ' · 升 ' + S.fc.raised + ' 降 ' + S.fc.lowered + ' 格次 · 动到的格 ' + S.fc.touched + '(升 ' + S.fc.up + ' · 降 ' + S.fc.down +
      ', 占可补平格 ' + (S.fc.touched / S.labels[3] * 100).toFixed(2) + '%)· 单格最大改动 ' + S.fc.maxAbs + ' · 域外误动 ' + S.fc.offDomain +
      ' · 其中落在升坡段(垭口沿边 / 端头)的 ' + S.rampTouched + ' · 两次计算同值 ' + S.deterministic);
    P('-   对照(设计线 rimsim 口径: 每格至多 4 次): ' + f(S.step4) + ' · 轮 ' + S.f4.iterations + ' · 升 ' + S.f4.raised + ' 降 ' + S.f4.lowered +
      ' · 单格最大改动 ' + S.f4.maxAbs + ' · 域外误动 ' + S.f4.offDomain);
    P('-   改动格按到带内缘距离分布(键 = e + 升/降): ' + Object.keys(S.byE).sort().map((k) => k + ':' + S.byE[k]).join(' · '));
    P('- ③ 耗时(5 次中位, ms; 串行跑): 现网 advHeightAt 整图一轮 ' + S.time.pass.toFixed(1) + ' · 屏障带及外一圈基底 + 纯剖面(' + S.tableCells +
      ' 格) ' + S.time.zone.toFixed(2) + ' · 补平 ' + S.time.fill.toFixed(2) + ' · 整图预算(基底 + 纯剖面全图) ' + S.time.full.toFixed(1) +
      ' · 表兼做缓存的整图一轮(表内查表、表外问噪声) ' + S.time.memo.toFixed(1) +
      ' → 一次建场的净增 = 表 ' + S.time.zone.toFixed(1) + ' + 补平 ' + S.time.fill.toFixed(2) + ' + 缓存一轮 ' + S.time.memo.toFixed(1) +
      ' − 现网一轮 ' + S.time.pass.toFixed(1) + ' = ' + (S.time.zone + S.time.fill + S.time.memo - S.time.pass).toFixed(1) + ' ms;表不兼做缓存 = ' +
      (S.time.zone + S.time.fill).toFixed(1) + ' ms');
    P('- 纯剖面(不带补平): R1 中段北向 e=1..' + S.slots.rimW + ' = ' + S.profiles.R1.join(' ') +
      ' · R2 垭口沿边(北向脊顶行, 自门轴 +9 → −9) = ' + S.profiles.R2.join(' ') +
      ' · R2 东向(自门轴 −6 → +6, 半格) = ' + S.profiles.R2east.join(' ') +
      ' · R3 端头(北带西端, 自端头 0..12) = ' + S.profiles.R3.join(' '));
    P('- ④ 落点两条线(真实算式取落点; 盖住的每一列自落点格朝带 2 格、朝图内 14 格; 补平后): ');
    for (const k of ['北', '南', '西', '东']) {
      const L = S.land[k];
      P('    - ' + k + ': 落点 (' + L.p.join(', ') + ') · 盖 ' + L.cols + ' 列 · 沿线相邻高差最大 ' + L.maxStep + ' · 线上补平量最大 ' + L.maxDelta +
        ' · 线上可补平格 ' + L.fillableOnLine + ' · 首列线(朝带 2 → 朝图内 14, 相对高度场原值) ' + L.line.join(' '));
    }
  }
}
fs.writeFileSync(OUT, lines.join('\n') + '\n', 'utf8');
console.log('写出 ' + OUT + ' (' + lines.length + ' 行)');
