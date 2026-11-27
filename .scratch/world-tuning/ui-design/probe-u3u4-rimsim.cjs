'use strict';
/* probe-u3u4-rimsim.cjs —— 定稿 §2.5「参考算法」的可行性核对（只读探针; ui-designer, 2026-11-27）。
   问的是一件事: 表 RIM-F 的 R2（垭口沿边升坡）/ R3（端头收坡）/ R4（坡脚平顺）三条判据, 用稿里写的参考算法能不能同时做到
   「新区相邻高差 > 1 的邻对 = 0」、要动多少格。做法: 取现网的高度场拆成 基底 = advHeightAt − advNewlandRim, 换上带两处升坡的新屏障,
   再做坡脚补平, 逐格数邻对。只算高度场, 不建方块; 是设计线的可行性取证, 不是施工代码。
   四个变体: A 只加两处升坡; B 升坡 + 只升不降的补平; C 升坡 + 可升可降的补平; D 同 C 但补平域外扩一圈。
   补平域 = 屏障带内（某个方向 e ∈ [1, rimW]）且不是垭口 / 东向主路两行的格（落点区与走廊形状由 R5 / R6 钉死, 不动）。
   用法: node probe-u3u4-rimsim.cjs <源目录(干净检出)> <尺寸 320|480> <输出文件>
   一个 Node 进程只实测一个尺寸。只读, 不写仓库。 */
const fs = require('fs');
const path = require('path');
const WT = process.argv[2];
const SIZE = Number(process.argv[3] || 480);
const OUT = process.argv[4];
if (!WT || !OUT) { console.error('用法: node probe-u3u4-rimsim.cjs <源目录> <尺寸> <输出文件>'); process.exit(2); }
const {mkSizedWorld} = require(path.join(WT, 'test/helpers/sized-world.js'));

const w = mkSizedWorld({size: SIZE});
w.build('home');

/* ---------- vm 侧: 高度场推演（建场后调用; 传 rimPass / rimEnd） ---------- */
function vmSim(passN, endN) {
  var W = WORLD_W; var D = WORLD_D; var N = W * D; var g = ADV_EDGE_GEOM; var NL = ADV_NEWLAND;
  var rw = NL.rimW; var rh = NL.rimH; var gap = NL.rimGap; var gates = g.homeGates;
  var inBand = function (x, z) { return z <= g.north.rect.z2 || z >= g.south.rect.z1 || x <= g.west.rect.x2 || x >= g.east.rect.x1; };
  var prof = function (e) { return Math.round(rh * (1 - Math.abs(2 * e - rw) / rw)); };
  var ramp = function (d) { return d <= 0 ? 0 : (d >= endN ? 1 : d / endN); };
  var passF = function (a) { return a <= gap ? 0 : (a >= gap + passN ? 1 : (a - gap) / passN); };
  var road = function (z) { return z === g.east.openZ[0] || z === g.east.openZ[1]; };
  var xEnd = function (x) { return Math.min(x - (g.west.rect.x2 + 1), g.east.rect.x1 - x); };
  var zEnd = function (z) { return Math.min(z - (g.north.rect.z2 + 1), g.south.rect.z1 - z); };
  /* 四向环带归属: fn(离带内缘 e, 到门轴的沿边距离, 到环带端头的距离, 是不是东向主路行) */
  var eachDir = function (x, z, fn) {
    var e;
    e = z - (g.north.rect.z2 + 1); if (e > 0 && e <= rw) fn(e, Math.abs(x - gates.north.px), xEnd(x), false);
    e = g.south.rect.z1 - z; if (e > 0 && e <= rw) fn(e, Math.abs(x - gates.south.px), xEnd(x), false);
    e = x - (g.west.rect.x2 + 1); if (e > 0 && e <= rw) fn(e, Math.abs(z - gates.west.pz), zEnd(z), false);
    e = g.east.rect.x1 - x; if (e > 0 && e <= rw) fn(e, Math.abs(z - gates.east.pz), zEnd(z), road(z));
  };
  var open = function (x, z) { return !advInCore(x, z) && !inBand(x, z); }; /* 新区格 */
  var newRim = function (x, z) {
    if (!open(x, z)) return 0;
    var r = 0;
    eachDir(x, z, function (e, a, dend, rd) { var v = Math.round(prof(e) * ramp(dend) * (rd ? 0 : passF(a))); if (v > r) r = v; });
    return r;
  };
  var isZone = function (x, z) { var f = false; if (open(x, z)) eachDir(x, z, function () { f = true; }); return f; };
  var isPass = function (x, z) { var f = false; if (open(x, z)) eachDir(x, z, function (e, a, dend, rd) { if (rd || a <= gap) f = true; }); return f; };
  /* 标签: 0 带 / 核, 1 新区·屏障带外, 2 新区·屏障带内·垭口 / 主路, 3 新区·屏障带内·可补平 */
  var lab = new Uint8Array(N); var base = new Int8Array(N); var r0 = new Int8Array(N); var r1 = new Int8Array(N);
  var cnt = [0, 0, 0, 0]; var rim0Pos = 0; var rim1Pos = 0;
  for (var z = 0; z < D; z++) for (var x = 0; x < W; x++) {
    var i = z * W + x; var cur = advNewlandRim(x, z); r0[i] = cur; base[i] = advHeightAt(x, z) - cur; if (cur > 0) rim0Pos++;
    var L = open(x, z) ? (isZone(x, z) ? (isPass(x, z) ? 2 : 3) : 1) : 0; lab[i] = L; cnt[L]++;
    r1[i] = newRim(x, z); if (r1[i] > 0) rim1Pos++;
  }
  /* 邻对分类（四邻取 +x / +z 两向, 每对一次; 带或核参与的不计进合计） */
  var count = function (H) {
    var c = {corr: 0, end: 0, foot: 0, total: 0, maxAbs: 0};
    for (var z2 = 0; z2 < D; z2++) for (var x2 = 0; x2 < W; x2++) {
      var i0 = z2 * W + x2; var nb = []; if (x2 + 1 < W) nb.push(i0 + 1); if (z2 + 1 < D) nb.push(i0 + W);
      for (var k = 0; k < nb.length; k++) {
        var i1 = nb[k]; var l0 = lab[i0]; var l1 = lab[i1]; if (l0 === 0 || l1 === 0) continue;
        var d0 = Math.abs(H[i0] - H[i1]); if (d0 <= 1) continue; c.total++; if (d0 > c.maxAbs) c.maxAbs = d0;
        if (l0 === 2 || l1 === 2) c.corr++; else c.foot++;
      }
    }
    /* 端头: 屏障带内可补平格 与 相邻带格 的邻对, 高差 > 1 */
    for (var z3 = 0; z3 < D; z3++) for (var x3 = 0; x3 < W; x3++) {
      var j0 = z3 * W + x3; if (lab[j0] !== 3) continue; var nb2 = [];
      if (x3 + 1 < W) nb2.push(j0 + 1); if (z3 + 1 < D) nb2.push(j0 + W); if (x3 > 0) nb2.push(j0 - 1); if (z3 > 0) nb2.push(j0 - W);
      for (var k2 = 0; k2 < nb2.length; k2++) if (lab[nb2[k2]] === 0 && Math.abs(H[j0] - H[nb2[k2]]) > 1) c.end++;
    }
    return c;
  };
  var mk = function (rr) { var H = new Int8Array(N); for (var q = 0; q < N; q++) H[q] = base[q] + rr[q]; return H; };
  var smooth = function (H, mode, ring) {
    var dom = new Uint8Array(N); var raised = 0; var lowered = 0; var maxAbs = 0; var changes = new Uint8Array(N); var changed = 1; var it = 0; var domN = 0;
    for (var z4 = 0; z4 < D; z4++) for (var x4 = 0; x4 < W; x4++) {
      var i4 = z4 * W + x4;
      if (lab[i4] === 3) dom[i4] = 1;
      else if (ring > 0 && lab[i4] === 1) { /* 外扩一圈: 邻着可补平格的屏障带外新区格 */
        if ((x4 + 1 < W && lab[i4 + 1] === 3) || (z4 + 1 < D && lab[i4 + W] === 3) || (x4 > 0 && lab[i4 - 1] === 3) || (z4 > 0 && lab[i4 - W] === 3)) dom[i4] = 1; }
      if (dom[i4]) domN++;
    }
    for (it = 0; it < 40 && changed > 0; it++) {
      changed = 0;
      for (var z5 = 0; z5 < D; z5++) for (var x5 = 0; x5 < W; x5++) {
        var i5 = z5 * W + x5; if (!dom[i5] || changes[i5] >= 4) continue;
        var hi = -99; var lo = 99; var nb3 = [];
        if (x5 + 1 < W) nb3.push(i5 + 1); if (z5 + 1 < D) nb3.push(i5 + W); if (x5 > 0) nb3.push(i5 - 1); if (z5 > 0) nb3.push(i5 - W);
        for (var k3 = 0; k3 < nb3.length; k3++) { var v = H[nb3[k3]]; if (v > hi) hi = v; if (v < lo) lo = v; }
        if (hi >= H[i5] + 2) { H[i5]++; raised++; changed++; changes[i5]++; }
        else if (mode === 'both' && lo <= H[i5] - 2) { H[i5]--; lowered++; changed++; changes[i5]++; }
        var dlt = Math.abs(H[i5] - base[i5] - r1[i5]); if (dlt > maxAbs) maxAbs = dlt;
      }
    }
    return {raised: raised, lowered: lowered, iterations: it, maxAbs: maxAbs, domN: domN, capped: changed !== 0};
  };
  /* 两条剖面: 垭口两侧沿边升坡（北向脊顶列, 自门轴沿边 +9 → −9 的屏障加高）; 端头收坡（北带西端, 脊顶行自端头起 0..12 格） */
  var along = []; var cz = g.north.rect.z2 + 1 + rw / 2; var px = gates.north.px;
  for (var a = 9; a >= -9; a--) along.push(newRim(px + a, cz));
  var endp = []; for (var d = 0; d <= 12; d++) endp.push(newRim(g.west.rect.x2 + 1 + d, cz));
  var HB = mk(r1); var sb = smooth(HB, 'raise', 0); var CB = count(HB);
  var HC = mk(r1); var sc = smooth(HC, 'both', 0); var CC = count(HC);
  var HD = mk(r1); var sd = smooth(HD, 'both', 1); var CD = count(HD);
  return {labels: cnt, cur: count(mk(r0)), A: count(mk(r1)), B: CB, C: CC, D: CD, sb: sb, sc: sc, sd: sd,
    passProfile: along, endProfile: endp, rim0Pos: rim0Pos, rim1Pos: rim1Pos};
}

/* ---------- 宿主侧流程 ---------- */
const crypto = require('crypto');
const walk = (rel, acc) => { for (const e of fs.readdirSync(path.join(WT, rel), {withFileTypes: true})) { const r = rel + '/' + e.name; if (e.isDirectory()) walk(r, acc); else acc.push(r); } return acc; };
const fp = (() => { const h = crypto.createHash('sha256'); const files = walk('js', []).concat(walk('test/helpers', [])).sort();
  for (const f of files) { h.update(f); h.update('\0'); h.update(fs.readFileSync(path.join(WT, f))); h.update('\0'); } return {n: files.length, s: h.digest('hex').slice(0, 16)}; })();
const lines = [];
const P = (s) => lines.push(s);
P('## U3+U4 稿 §2.5 参考算法可行性核对 · 尺寸 ' + SIZE + '² · 源 ' + WT + ' · 源码指纹 ' + fp.s + '(' + fp.n + ' 文件) · 运行 ' + new Date().toISOString() +
  ' · 只算高度场（基底 = advHeightAt − advNewlandRim; 开发机口径, iPad 零实测）');
P('邻对 = 四邻取 +x / +z 两向、每对一次; 带或核参与的邻对单列成「端头贴带」, 不进合计。');
const f = (c) => '合计 ' + c.total + '（垭口边 ' + c.corr + ' · 其余 ' + c.foot + '）· 端头贴带 ' + c.end + ' · 最大高差 ' + c.maxAbs;
for (const [passN, endN] of [[4, 8], [3, 8], [4, 6]]) {
  const S = w.run('(' + vmSim.toString() + ')(' + passN + ',' + endN + ')');
  P('');
  P('### rimPass ' + passN + ' · rimEnd ' + endN);
  P('- 格数: 带或核 ' + S.labels[0] + ' · 新区屏障带外 ' + S.labels[1] + ' · 屏障带内垭口或主路 ' + S.labels[2] + ' · 屏障带内可补平 ' + S.labels[3] +
    ' · 屏障加高 > 0 的格: 现网 ' + S.rim0Pos + ' → 新形态 ' + S.rim1Pos);
  P('- 现网（直切）: ' + f(S.cur));
  P('- A 只加两处升坡: ' + f(S.A));
  P('- B 升坡 + 只升不降: ' + f(S.B) + ' · 抬 ' + S.sb.raised + ' 格次 · 迭代 ' + S.sb.iterations + ' · 最大改动 ' + S.sb.maxAbs + ' 格' + (S.sb.capped ? ' · 未收敛' : ''));
  P('- C 升坡 + 可升可降: ' + f(S.C) + ' · 抬 ' + S.sc.raised + ' 降 ' + S.sc.lowered + ' 格次 · 迭代 ' + S.sc.iterations + ' · 最大改动 ' + S.sc.maxAbs + ' 格' + (S.sc.capped ? ' · 未收敛' : ''));
  P('- D 同 C、补平域外扩一圈: ' + f(S.D) + ' · 抬 ' + S.sd.raised + ' 降 ' + S.sd.lowered + ' 格次 · 迭代 ' + S.sd.iterations + ' · 最大改动 ' + S.sd.maxAbs + ' 格 · 域内格 ' + S.sd.domN + (S.sd.capped ? ' · 未收敛' : ''));
  P('- 垭口沿边剖面（北向脊顶列, 自门轴沿边 +9 → −9 的屏障加高）: ' + S.passProfile.join(' '));
  P('- 端头收坡剖面（北带西端, 脊顶行自端头起 0..12 格的屏障加高）: ' + S.endProfile.join(' '));
}
fs.writeFileSync(OUT, lines.join('\n') + '\n', 'utf8');
console.log('写出 ' + OUT + ' (' + lines.length + ' 行)');
