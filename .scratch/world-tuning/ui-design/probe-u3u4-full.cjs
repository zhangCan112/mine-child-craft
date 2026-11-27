'use strict';
/* probe-u3u4-full.cjs —— U3+U4「外扩完整观感稿」取证(只读探针; ui-designer, 2026-11-27)。
   用集成分支的干净源目录(test/helpers/sized-world.js 装具)建场后取数, 四节:
   L 落点: 真实算式 advMapArriveAt(advHomeArriveGate(来向)) 取四向落点, 按七态表逐格判态(落点判态口径 = 补卡贴地后的真实 y),
     另读落点到走廊两壁的沿边距离、朝图内方向的走廊长度;
   W 沿边窗口: 假想门锚沿边挪 s ∈ [−64, 64](步长 1, 129 位), 落点水平位置仍由真实算式 advMapArriveAt(假想门) 给出,
     脚下按「基底」判(= advHeightAt − advNewlandRim; 前提 = 门洞走廊与树禁区随门轴同挪), 七态表逐位判、分段统计;
   B 分带普查(home): 各带格数、橡树 / 草丛 / 花、基底分布、相邻高差分类(走廊边 / 环带端头 / 坡脚);
   C 其余场景普查: 九场景逐个建场, 按分带口径(core / near / far / band)数列顶方块(地表材质、有没有高物、空列)。
   用法: node probe-u3u4-full.cjs <源目录(干净检出)> <尺寸 160|320|480> <提交标签> <输出文件>
   一个 Node 进程只实测一个尺寸(adventure-core.js 装载期读 WORLD_W)。只读, 不写仓库。 */
const fs = require('fs');
const path = require('path');
const WT = process.argv[2];
const SIZE = Number(process.argv[3] || 480);
const TAG = process.argv[4] || '(未给标签)';
const OUT = process.argv[5];
if (!WT || !OUT) { console.error('用法: node probe-u3u4-full.cjs <源目录> <尺寸> <提交标签> <输出文件>'); process.exit(2); }
const {mkSizedWorld} = require(path.join(WT, 'test/helpers/sized-world.js'));

const w = mkSizedWorld({size: SIZE});
const lines = [];
const P = (s) => lines.push(s);
const crypto = require('crypto');
const walk = (rel, acc) => { for (const e of fs.readdirSync(path.join(WT, rel), {withFileTypes: true})) { const r = rel + '/' + e.name; if (e.isDirectory()) walk(r, acc); else acc.push(r); } return acc; };
const fp = (() => { const h = crypto.createHash('sha256'); const files = walk('js', []).concat(walk('test/helpers', [])).sort();
  for (const f of files) { h.update(f); h.update('\0'); h.update(fs.readFileSync(path.join(WT, f))); h.update('\0'); } return {n: files.length, s: h.digest('hex').slice(0, 16)}; })();

/* ---------- vm 侧: 分带普查 + 相邻高差分类(建场后调用) ---------- */
function vmBands() {
  var G = ADV_GROUND; var W = WORLD_W; var D = WORLD_D; var N = W * D; var g = ADV_EDGE_GEOM;
  var inBand = function (x, z) { return z <= g.north.rect.z2 || z >= g.south.rect.z1 || x <= g.west.rect.x2 || x >= g.east.rect.x1; };
  var bandOf = function (x, z) { if (inBand(x, z)) return 'band'; if (advInCore(x, z)) return 'core'; return advNewlandRim(x, z) > 0 ? 'rim' : advNewlandBand(x, z); };
  var base = new Int8Array(N); var rim = new Int8Array(N); var h = new Int8Array(N); var bnd = new Uint8Array(N);
  var NAMES = ['core', 'near', 'far', 'rim', 'band']; var IX = {core: 0, near: 1, far: 2, rim: 3, band: 4};
  var cells = [0, 0, 0, 0, 0]; var trees = [0, 0, 0, 0, 0]; var tufts = [0, 0, 0, 0, 0]; var flowers = [0, 0, 0, 0, 0];
  var baseHist = {near: {}, farFlat: {}, rim: {}};
  for (var z = 0; z < D; z++) for (var x = 0; x < W; x++) {
    var i = z * W + x; var r = advNewlandRim(x, z); var hh = advHeightAt(x, z); rim[i] = r; base[i] = hh - r; h[i] = hh;
    var b = bandOf(x, z); var bi = IX[b]; bnd[i] = bi; cells[bi]++;
    var y1 = G + hh + 1; var a1 = getBlock(x, y1, z);
    if (a1 === 5) trees[bi]++; else if (a1 === 40) tufts[bi]++; else if (a1 === 61 || a1 === 62) flowers[bi]++;
    var key = b === 'rim' ? 'rim' : b; if (key === 'near' || key === 'far' || key === 'rim') { var hk = String(base[i]); var bk = key === 'far' ? 'farFlat' : key; baseHist[bk][hk] = (baseHist[bk][hk] || 0) + 1; }
  }
  /* 相邻高差分类: 四邻里只取 +x / +z 两个方向(每对数一次) */
  var cat = {corr: 0, end: 0, foot: 0, foot2: 0, footMax: 0, newlandOther: 0, bandOrCore: 0, totalGt1: 0, maxAbs: 0};
  var inRimZone = function (x, z) { /* 在某向屏障环带内(沿边不限, 不含带矩形与核) */
    if (inBand(x, z) || advInCore(x, z)) return false;
    var eN = z - (g.north.rect.z2 + 1), eS = g.south.rect.z1 - z, eW = x - (g.west.rect.x2 + 1), eE = g.east.rect.x1 - x; var wd = ADV_NEWLAND.rimW;
    return (eN > 0 && eN <= wd) || (eS > 0 && eS <= wd) || (eW > 0 && eW <= wd) || (eE > 0 && eE <= wd);
  };
  var inCorridorRow = function (x, z) { /* 屏障环带内、离带内缘 e ∈ [2, rimW−2] 的格: 纯剖面在此域恒 ≥ 1, 所以 r=0 只可能是门洞走廊 */
    if (inBand(x, z) || advInCore(x, z)) return false;
    var eN = z - (g.north.rect.z2 + 1), eS = g.south.rect.z1 - z, eW = x - (g.west.rect.x2 + 1), eE = g.east.rect.x1 - x; var wd = ADV_NEWLAND.rimW;
    var f = function (e) { return e >= 2 && e <= wd - 2; };
    return f(eN) || f(eS) || f(eW) || f(eE);
  };
  for (var z2 = 0; z2 < D; z2++) for (var x2 = 0; x2 < W; x2++) {
    var i0 = z2 * W + x2;
    var nbrs = []; if (x2 + 1 < W) nbrs.push(i0 + 1); if (z2 + 1 < D) nbrs.push(i0 + W);
    for (var k = 0; k < nbrs.length; k++) {
      var i1 = nbrs[k]; var d0 = Math.abs(h[i0] - h[i1]); if (d0 > cat.maxAbs) cat.maxAbs = d0;
      if (d0 <= 1) continue; cat.totalGt1++;
      var bA = bnd[i0]; var bB = bnd[i1];
      if (bA === IX.band || bB === IX.band || bA === IX.core || bB === IX.core) { cat.bandOrCore++; continue; }
      var r0 = rim[i0]; var r1 = rim[i1];
      if ((r0 === 0) !== (r1 === 0)) { var iz = r0 === 0 ? i0 : i1; var xz = iz % W; var zz = (iz - xz) / W;
        if (inCorridorRow(xz, zz)) cat.corr++; else cat.foot++; }
      else { cat.foot++; }
    }
  }
  return {cells: cells, trees: trees, tufts: tufts, flowers: flowers, baseHist: baseHist, cat: cat, NAMES: NAMES,
    newland: ADV_NEWLAND, geom: {o: ADV_O, north: g.north, south: g.south, west: g.west, east: g.east}};
}

/* ---------- vm 侧: 落点 + 沿边窗口(建场后调用; 传 hx / hz) ---------- */
function vmLand(hx, hz) {
  var G = ADV_GROUND; var W = WORLD_W; var D = WORLD_D; var g = ADV_EDGE_GEOM; var EPS = 1e-4; var wd = ADV_NEWLAND.rimW;
  var solid = function (id) { return !!id && BLOCKS[id].solid !== false; };
  var isFl = function (id) { var b = BLOCKS[id]; return !!(id && b && b.fluid !== undefined && b.fluid !== false); };
  var relOf = function (x, z) { return advHeightAt(x, z) - advNewlandRim(x, z); }; /* 基底 */
  var stName = function (rel) { return rel === 0 ? '平' : rel === -1 ? '低 1' : rel <= -2 ? '低 2 及以下' : rel === 1 ? '高 1' : '高 2 及以上'; };
  var ok = function (rel) { return rel >= -1; }; /* 高 2 及以上按「走廊随门轴」前提记达标 */
  var cover = function (x, z) { var cs = []; for (var cx = Math.floor(x - hx + EPS); cx <= Math.floor(x + hx - EPS); cx++) for (var cz = Math.floor(z - hz + EPS); cz <= Math.floor(z + hz - EPS); cz++) cs.push([cx, cz]); return cs; };
  var res = {land: {}, win: {}};
  var dirMap = ADV_EDGE_DIR_MAP; var names = {north: '北', south: '南', west: '西', east: '东'};
  /* L 节: 真实落点 */
  for (var d in dirMap) {
    var gate = advHomeArriveGate(dirMap[d]); var p = advMapArriveAt(gate); var cs = cover(p.x, p.z); var rows = [];
    for (var c = 0; c < cs.length; c++) {
      var x = cs[c][0]; var z = cs[c][1]; var top = p.y - 1; while (top > 0 && !solid(getBlock(x, top, z))) top--;
      var a1 = getBlock(x, p.y, z); var a2 = getBlock(x, p.y + 1, z);
      rows.push({x: x, z: z, top: top, rel: top - G, topId: getBlock(x, top, z), foot: a1, head: a2, rim: advNewlandRim(x, z), base: relOf(x, z)});
    }
    /* 走廊几何: 沿边两侧到壁的距离; 落点离带内缘 e0; 走廊自落点起朝图内还剩 (rimW − e0) 格;
       并排一行(贴着走廊壁)自落点格起朝图内逐格的壁顶相对落点地面顶的高差 */
    var alongX = (d === 'north' || d === 'south'); var sx = Math.floor(p.x); var sz = Math.floor(p.z);
    var wall = [0, 0]; var sgn = [-1, 1];
    for (var s = 0; s < 2; s++) { var k2 = 1; for (; k2 <= 40; k2++) { var qx = alongX ? sx + sgn[s] * k2 : sx; var qz = alongX ? sz : sz + sgn[s] * k2; if (advNewlandRim(qx, qz) > 0) break; } wall[s] = k2; }
    var inw = (d === 'south') ? -1 : (d === 'west' ? 1 : 0); var inx = (d === 'east') ? -1 : (d === 'west' ? 1 : 0); var inz = (d === 'north') ? 1 : (d === 'south') ? -1 : 0;
    var e0 = d === 'north' ? (sz - (g.north.rect.z2 + 1)) : d === 'south' ? (g.south.rect.z1 - sz) : d === 'west' ? (sx - (g.west.rect.x2 + 1)) : (g.east.rect.x1 - sx);
    var landTop = p.y - 1 - G;
    /* 两壁的壁顶相对落点地面顶的高差: 取离落点最近的一列壁(沿边 wall[1] / wall[0] 格处), 沿朝图内方向逐格 */
    var sideRel = []; for (var k5 = 0; k5 <= wd + 4; k5++) { var bx = sx + inx * k5 + (inx === 0 ? wall[1] : 0); var bz = sz + inz * k5 + (inz === 0 ? wall[1] : 0); sideRel.push(advNewlandRim(bx, bz) > 0 ? (advHeightAt(bx, bz) - landTop) : 0); }
    var sideRel2 = []; for (var k6 = 0; k6 <= wd + 4; k6++) { var cx2 = sx + inx * k6 - (inx === 0 ? wall[0] : 0); var cz2 = sz + inz * k6 - (inz === 0 ? wall[0] : 0); sideRel2.push(advNewlandRim(cx2, cz2) > 0 ? (advHeightAt(cx2, cz2) - landTop) : 0); }
    /* 朝图内轴线剖面(相对 y24 的地面顶, 从落点格起向图内 40 格) */
    var axis = []; for (var k4 = 0; k4 <= 40; k4++) { var ax = sx + inx * k4; var az = sz + inz * k4; axis.push(advHeightAt(ax, az)); }
    res.land[d] = {gate: gate, p: p, cells: rows, wall: wall, e0: e0, corridorLeft: wd - e0, sideRel: sideRel, sideRel2: sideRel2, axis: axis};
  }
  /* W 节: 沿边窗口(假想门锚; 北 / 南 / 西) */
  var winDirs = ['north', 'south', 'west'];
  for (var wdi = 0; wdi < winDirs.length; wdi++) {
    var dd = winDirs[wdi]; var gg = g.homeGates[dd]; var st = []; var cnt = {}; var runs = []; var runStart = null; var runKind = null;
    for (var s2 = -64; s2 <= 64; s2++) {
      var hyp = {px: gg.px + (dd === 'west' ? 0 : s2), pz: gg.pz + (dd === 'west' ? s2 : 0), face: gg.face};
      var pp = advMapArriveAt(hyp); var cc = cover(pp.x, pp.z); var worst = null; var bad = null; var maxRel = -99; var minRel = 99;
      for (var c2 = 0; c2 < cc.length; c2++) { var rl = relOf(cc[c2][0], cc[c2][1]); if (rl < minRel) minRel = rl; if (rl > maxRel) maxRel = rl; }
      var rel = (minRel <= -2) ? minRel : maxRel; /* 不达标先记低; 都达标记离基准最远(高)的一格 */
      var state = stName(rel); var pass = ok(rel);
      var kind = !pass ? 'bad' : (minRel < 0 || maxRel > 1 ? (maxRel > 1 ? 'high2' : 'low1') : (maxRel === 1 ? 'high1' : 'flat'));
      if (minRel < 0 && maxRel > 1) kind = 'mixed';
      cnt[state] = (cnt[state] || 0) + 1; cnt['k:' + kind] = (cnt['k:' + kind] || 0) + 1; if (pass) cnt.pass = (cnt.pass || 0) + 1;
      st.push(pass ? (kind === 'flat' ? '=' : kind === 'low1' ? '-' : kind === 'high1' ? '+' : kind === 'high2' ? '#' : 'm') : (minRel <= -3 ? '*' : '_'));
      if (pass !== runStart) { if (runStart !== null) runs.push([runStart, s2 - 1, runKind]); runStart = pass; runKind = pass ? 'pass' : 'fail'; }
    }
    runs.push([runStart, 64, runKind]);
    /* 连续「平」段与「平 / 低 1 / 高 1」段 */
    var flatRuns = []; var cur = null; for (var q = 0; q < st.length; q++) { var isF = st[q] === '=' || st[q] === '-' || st[q] === '+'; var isP = st[q] === '=';
      if (isP) { if (!cur || !cur[2]) { cur = [q - 64, q - 64, true]; flatRuns.push(cur); } else cur[1] = q - 64; } else if (cur && cur[2] && !isF) cur = null; else if (cur && cur[2] && isF) cur[1] = q - 64; }
    var pureFlat = []; var c3 = null; for (var q2 = 0; q2 < st.length; q2++) { if (st[q2] === '=') { if (!c3) { c3 = [q2 - 64, q2 - 64]; pureFlat.push(c3); } else c3[1] = q2 - 64; } else c3 = null; }
    res.win[dd] = {s0: st[64], str: st.join(''), cnt: cnt, runs: runs.filter(function (r) { return r[2] === 'pass' && r[1] - r[0] + 1 >= 3; }), near24: st.slice(40, 89).join(''), flatRuns: flatRuns.filter(function (r) { return r[1] - r[0] + 1 >= 4; }), pureFlat: pureFlat.filter(function (r) { return r[1] - r[0] + 1 >= 3; })};
  }
  return res;
}

/* ---------- vm 侧: 任意场景的列顶普查(建场后调用) ---------- */
function vmCensus() {
  var G = ADV_GROUND; var W = WORLD_W; var D = WORLD_D; var g = ADV_EDGE_GEOM; var H = WORLD_H;
  var inBand = function (x, z) { return z <= g.north.rect.z2 || z >= g.south.rect.z1 || x <= g.west.rect.x2 || x >= g.east.rect.x1; };
  var bandOf = function (x, z) { if (inBand(x, z)) return 'band'; return advNewlandBand(x, z); };
  var out = {}; var NM = {};
  for (var z = 0; z < D; z++) for (var x = 0; x < W; x++) {
    var top = 0; var y; for (y = H - 1; y >= 0; y--) { var b = worldCells[(y * D + z) * W + x]; if (b) { top = b; break; } }
    var yy = y; var bnd = bandOf(x, z); var o = out[bnd]; if (!o) o = out[bnd] = {cols: 0, empty: 0, tall: 0, surf: {}};
    o.cols++; if (!top) o.empty++; else { var k = String(top); o.surf[k] = (o.surf[k] || 0) + 1; if (yy >= G + 3) o.tall++; }
  }
  for (var id = 1; id < 80; id++) { var bl = BLOCKS[id]; if (bl && bl.name) NM[id] = bl.name; }
  return {out: out, names: NM, maps: (typeof ADV_MAPS !== 'undefined') ? ADV_MAPS.map(function (m) { return m.id; }) : null};
}

/* ================= 宿主侧流程 ================= */
P('## U3+U4 外扩完整观感稿取证 · 基线 ' + TAG + ' · 尺寸 ' + SIZE + '² · 源 ' + WT + ' · 源码指纹 ' + fp.s + '(' + fp.n + ' 文件) · 运行 ' + new Date().toISOString() +
  ' · 装具 test/helpers/sized-world.js · 逐格读方块(开发机口径, iPad 零实测)');
w.build('home');
const PL = w.run('PLAYER');
const hx = (typeof PL.hx === 'number') ? PL.hx : 0.3; const hz = (typeof PL.hz === 'number') ? PL.hz : hx;
P('PLAYER.speed=' + PL.speed + ' hx=' + hx + ' hz=' + hz + ' height=' + PL.height + ' · VIEW=' + JSON.stringify(w.run('VIEW')));
const B = w.run('(' + vmBands.toString() + ')()');
P('');
P('### B 分带普查(home) · ADV_NEWLAND=' + JSON.stringify(B.newland) + ' · o=' + JSON.stringify(B.geom.o));
const tbl = ['带', '格数', '橡树(树干底格)', '草丛', '花', '每格橡树', '每格草丛', '每格花'];
P('| ' + tbl.join(' | ') + ' |'); P('|---|---|---|---|---|---|---|---|');
for (let i = 0; i < 5; i++) { const c = B.cells[i]; P('| ' + B.NAMES[i] + ' | ' + c + ' | ' + B.trees[i] + ' | ' + B.tufts[i] + ' | ' + B.flowers[i] + ' | ' + (c ? (B.trees[i] / c).toFixed(5) : '—') + ' | ' + (c ? (B.tufts[i] / c).toFixed(4) : '—') + ' | ' + (c ? (B.flowers[i] / c).toFixed(5) : '—') + ' |'); }
const sum = (a) => Object.keys(a).reduce((s, k) => s + a[k], 0);
const hp = (a, pred) => { const t = sum(a); let s = 0; for (const k in a) if (pred(Number(k))) s += a[k]; return (s / t * 100).toFixed(1) + '%'; };
for (const k of ['rim']) { const a = B.baseHist[k]; P('- 基底分布 ' + k + '(' + sum(a) + ' 格):' + (Object.keys(a).length ? ' ' + Object.keys(a).map((q) => (q + ':' + a[q])).join(' · ') : ' （无）')); }
for (const k of ['near', 'farFlat']) { const a = B.baseHist[k]; P('- 基底分布 ' + k + ': ≥+1 ' + hp(a, (v) => v >= 1) + ' · =0 ' + hp(a, (v) => v === 0) + ' · ≤−1 ' + hp(a, (v) => v <= -1) + ' · max ' + Math.max(...Object.keys(a).map(Number)) + ' min ' + Math.min(...Object.keys(a).map(Number))); }
P('- 相邻高差(四邻取 +x / +z 两向, 每对一次): ' + JSON.stringify(B.cat));
P('');
const L = w.run('(' + vmLand.toString() + ')(' + hx + ',' + hz + ')');
P('### L 落点(真实算式 advMapArriveAt(advHomeArriveGate(来向)); 落点判态口径)');
const nm = {north: '北', south: '南', west: '西', east: '东'};
for (const d of Object.keys(L.land)) {
  const r = L.land[d]; const st = r.cells.map((c) => (c.foot === 0 && c.head === 0) ? ('地面顶 y' + c.top + '(' + (c.rel >= 0 ? '+' : '') + c.rel + ')') : ('脚/头格非空 foot=' + c.foot + ' head=' + c.head));
  P('- ' + nm[d] + ': 门锚 (' + r.gate.px + ',' + r.gate.pz + ') → 落点 (' + r.p.x + ', y' + r.p.y + ', ' + r.p.z + ') yaw=' + Number(r.p.yaw.toFixed(4)) + ' · 盖格 ' + r.cells.length + ' [' + st.join('; ') + '] 屏障加高 ' + r.cells.map((c) => c.rim).join('/') +
    ' · 落点离带内缘 e0=' + r.e0 + ' 格 · 沿边到壁(−/+) ' + r.wall.join('/') + ' 格 · 走廊自落点朝图内还剩 ' + r.corridorLeft + ' 格');
  P('    两壁壁顶相对落点地面顶的高差(自落点格起朝图内逐格; +侧壁 / −侧壁; 0 = 已出屏障): +侧 ' + r.sideRel.join(' ') + ' ; −侧 ' + r.sideRel2.join(' '));
  P('    朝图内轴线地面顶(相对 y24, 自落点格起 41 格): ' + r.axis.join(' '));
}
P('');
P('### W 沿边窗口(假想门锚沿边 ±64, 步长 1; 基底判态, 走廊随门轴; 符号 = 平 - 低1 + 高1 # 高2及以上 m 盖格既有低又有高 _ 低2 * 低3及以下)');
/* 游程压缩: 符号串 → [[起 s, 止 s, 符号], ...] */
const rle = (str, s0) => { const out2 = []; let cur = null; for (let i = 0; i < str.length; i++) { const s = s0 + i; const c = str[i]; if (cur && cur[2] === c && cur[1] === s - 1) cur[1] = s; else { cur = [s, s, c]; out2.push(cur); } } return out2; };
const fm = (runs) => runs.map((r) => (r[0] === r[1] ? String(r[0]) : r[0] + '..' + r[1]) + r[2]).join(' ');
const SYMNAME = {'=': '平', '-': '低 1', '+': '高 1', '#': '高 2 及以上', 'm': '盖格有低有高', '_': '低 2', '*': '低 3 及以下'};
for (const d of Object.keys(L.win)) {
  const r = L.win[d];
  P('- ' + nm[d] + ': 现锚(s=0)=「' + (SYMNAME[r.s0] || r.s0) + '」 · 达标 ' + (r.cnt.pass || 0) + ' / 129 · 七态 ' + JSON.stringify(Object.keys(r.cnt).filter((k) => k[0] !== 'k' && k !== 'pass').reduce((o, k) => (o[k] = r.cnt[k], o), {})));
  P('    现锚 ±24 游程(左 = 沿边 −24): ' + fm(rle(r.near24, -24)));
  P('    纯「平」段(≥3 位, [起, 止]): ' + JSON.stringify(r.pureFlat) + ' · 全窗游程: ' + fm(rle(r.str, -64)));
}
P('符号: = 平 · - 低 1 · + 高 1 · # 高 2 及以上 · _ 低 2 · * 低 3 及以下 · m 盖格既有低又有高(都达标)');
P('');
P('### C 其余场景列顶普查(按分带口径 core / near / far / band; tall = 列顶 y ≥ 27; empty = 空列)');
const scenes = ['desert', 'snow', 'swamp', 'nether', 'den', 'town', 'basement', 'house'];
for (const sc of scenes) {
  let C;
  try { w.build(sc); C = w.run('(' + vmCensus.toString() + ')()'); } catch (e) { P('- ' + sc + ': 建场失败 ' + String(e && e.message)); continue; }
  P('- **' + sc + '**' + (SIZE === 480 && sc === 'home' ? '' : '') + ': ' + Object.keys(C.out).map((b) => {
    const o = C.out[b]; const top = Object.keys(o.surf).sort((a, b2) => o.surf[b2] - o.surf[a]).slice(0, 5).map((id) => (id + ':' + (C.names[id] || '?') + '×' + o.surf[id])).join(' ');
    return b + ' 列 ' + o.cols + (o.empty ? '(空 ' + o.empty + ')' : '') + (o.tall ? '(高物列 ' + o.tall + ' = ' + (o.tall / (o.cols - o.empty) * 100).toFixed(2) + '%)' : '') + ' [' + top + ']';
  }).join(' | '));
}
P('· ADV_MAPS: ' + JSON.stringify((w.run('(' + vmCensus.toString() + ')()')).maps));
P('· 越界写哨兵命中: ' + w.oob().length);
fs.writeFileSync(OUT, lines.join('\n') + '\n', 'utf8');
console.log('写出 ' + OUT + ' (' + lines.length + ' 行)');
