'use strict';
/* probe-u3u4-corridor.cjs —— U3+U4 稿 §3.5 第 5 / 6 条（落点朝图内可走、朝带可达）的现状取证（只读探针；ui-designer，2026-11-27）。
   用集成分支的干净源目录（test/helpers/sized-world.js 装具）建场后，对四向取真实落点 advMapArriveAt(advHomeArriveGate(来向))，从落点盒（PLAYER.hx / hz）
   盖住的每一列起，沿两条线逐格看：
     朝图内 15 格（k = 0..14）：每格的地面顶（相对落点地面顶）、相邻高差、脚 / 头两格有没有实心方块或水、头顶 3..9 格内有没有树冠；
     朝带 2 格（k = 1..2）：地面顶方块与脚 / 头两格。
   「地面顶」= 自落点地面顶 +1 向下找到的第一块实心方块（树冠不算地面，单独记成 canopy）。
   用法: node probe-u3u4-corridor.cjs <源目录(干净检出)> <尺寸 160|320|480> <输出文件>
   一个 Node 进程只实测一个尺寸（adventure-core.js 装载期读 WORLD_W）。只读，不写仓库。 */
const fs = require('fs');
const path = require('path');
const WT = process.argv[2];
const SIZE = Number(process.argv[3] || 480);
const OUT = process.argv[4];
if (!WT || !OUT) { console.error('用法: node probe-u3u4-corridor.cjs <源目录> <尺寸> <输出文件>'); process.exit(2); }
const {mkSizedWorld} = require(path.join(WT, 'test/helpers/sized-world.js'));

const w = mkSizedWorld({size: SIZE});
w.build('home');

/* ---------- vm 侧: 落点两条沿线逐格（建场后调用; 传 hx / hz = 落点盒半宽） ---------- */
function vmCorridor(hx, hz) {
  var dirMap = ADV_EDGE_DIR_MAP; var out = {}; var EPS = 1e-4;
  var solid = function (id) { return !!id && BLOCKS[id].solid !== false; };
  var fluid = function (id) { var b = BLOCKS[id]; return !!id && !!b && b.fluid !== undefined && b.fluid !== false; };
  var nm = function (id) { return id ? ((BLOCKS[id] && BLOCKS[id].name) || ('#' + id)) : 'air'; };
  var cell = function (x, z, g0) {
    var gt = g0 + 1; while (gt > g0 - 6 && !solid(getBlock(x, gt, z))) gt--;
    var f1 = getBlock(x, gt + 1, z); var f2 = getBlock(x, gt + 2, z);
    var canopy = 0; for (var yy = gt + 3; yy <= gt + 9; yy++) { if (solid(getBlock(x, yy, z))) { canopy = yy - gt; break; } }
    return {dy: gt - g0, top: nm(getBlock(x, gt, z)), f1: f1, f2: f2, water: fluid(getBlock(x, gt, z)) || fluid(f1), canopy: canopy};
  };
  for (var d in dirMap) {
    var p = advMapArriveAt(advHomeArriveGate(dirMap[d]));
    var inx = d === 'east' ? -1 : (d === 'west' ? 1 : 0); var inz = d === 'north' ? 1 : (d === 'south' ? -1 : 0);
    var g0 = p.y - 1; var cols = []; /* 落点盒盖住的每一列 */
    for (var cx = Math.floor(p.x - hx + EPS); cx <= Math.floor(p.x + hx - EPS); cx++) for (var cz = Math.floor(p.z - hz + EPS); cz <= Math.floor(p.z + hz - EPS); cz++) cols.push([cx, cz]);
    var lines = [];
    for (var ci = 0; ci < cols.length; ci++) {
      var sx = cols[ci][0]; var sz = cols[ci][1];
      var inland = []; var maxStep = 0; var prev = null; var bad = []; var canopies = [];
      for (var k = 0; k <= 14; k++) {
        var c = cell(sx + inx * k, sz + inz * k, g0);
        if (prev !== null && Math.abs(c.dy - prev) > maxStep) maxStep = Math.abs(c.dy - prev);
        prev = c.dy; inland.push(c.dy);
        if (solid(c.f1) || solid(c.f2) || c.water) bad.push(k + ':' + (c.water ? 'WATER' : nm(solid(c.f1) ? c.f1 : c.f2)));
        if (c.canopy) canopies.push(k + ':+' + c.canopy);
      }
      var band = []; var bandBad = []; var bandStep = 0;
      for (var k2 = 1; k2 <= 2; k2++) {
        var c2 = cell(sx - inx * k2, sz - inz * k2, g0);
        band.push(c2.dy + ':' + c2.top + (solid(c2.f1) ? '+' + nm(c2.f1) : ''));
        if (Math.abs(c2.dy) > bandStep) bandStep = Math.abs(c2.dy);
        if (solid(c2.f1) || solid(c2.f2) || c2.water) bandBad.push(k2);
      }
      lines.push({col: [sx, sz], maxStep: maxStep, inland: inland, bad: bad, canopies: canopies, band: band, bandBad: bandBad, bandStep: bandStep});
    }
    out[d] = {land: [p.x, p.y, p.z], lines: lines};
  }
  return out;
}

/* ---------- 宿主侧流程 ---------- */
const crypto = require('crypto');
const walk = (rel, acc) => { for (const e of fs.readdirSync(path.join(WT, rel), {withFileTypes: true})) { const r = rel + '/' + e.name; if (e.isDirectory()) walk(r, acc); else acc.push(r); } return acc; };
const fp = (() => { const h = crypto.createHash('sha256'); const files = walk('js', []).concat(walk('test/helpers', [])).sort();
  for (const f of files) { h.update(f); h.update('\0'); h.update(fs.readFileSync(path.join(WT, f))); h.update('\0'); } return {n: files.length, s: h.digest('hex').slice(0, 16)}; })();
const lines = [];
const P = (s) => lines.push(s);
P('## U3+U4 稿 §3.5 第 5 / 6 条取证 · 尺寸 ' + SIZE + '² · 源 ' + WT + ' · 源码指纹 ' + fp.s + '(' + fp.n + ' 文件) · 运行 ' + new Date().toISOString() +
  ' · 装具 test/helpers/sized-world.js（开发机口径, iPad 零实测）');
P('真实落点 advMapArriveAt(advHomeArriveGate(来向))；dy = 该格地面顶相对落点地面顶；blocked = 脚 / 头两格有实心方块或水；canopy = 头顶第几格起有树冠；band = 朝带第 1 / 2 格');
const PL = w.run('PLAYER');
const hx = (typeof PL.hx === 'number') ? PL.hx : 0.3; const hz = (typeof PL.hz === 'number') ? PL.hz : hx;
const R = w.run('(' + vmCorridor.toString() + ')(' + hx + ',' + hz + ')');
const nm = {north: '北', south: '南', west: '西', east: '东'};
let allOk = true;
for (const d of Object.keys(R)) {
  const o = R[d];
  for (const l of o.lines) {
    const ok = l.maxStep <= 1 && l.bad.length === 0 && l.bandBad.length === 0 && l.bandStep <= 1;
    if (!ok) allOk = false;
    P('- ' + nm[d] + ': 落点 (' + o.land.join(', ') + ') 自盖住的格 (' + l.col.join(', ') + ') 起 · 朝图内 15 格 dy = ' + l.inland.join(' ') + ' · 相邻高差最大 ' + l.maxStep +
      ' · blocked = ' + (l.bad.join(' ') || '无') + ' · canopy = ' + (l.canopies.join(' ') || '无') +
      ' · 朝带 2 格 = ' + l.band.join(' , ') + '（朝带相邻高差最大 ' + l.bandStep + '，blocked = ' + (l.bandBad.join(' ') || '无') + '）');
  }
}
P('- 结论：' + (allOk ? '四向、落点盒盖住的每一列都满足第 5 条（相邻高差 ≤ 1、无实心方块、无水）与第 6 条（朝带 2 格相邻高差 ≤ 1、无阻挡）。' : '有不满足项，见上。'));
fs.writeFileSync(OUT, lines.join('\n') + '\n', 'utf8');
console.log('写出 ' + OUT + ' (' + lines.length + ' 行)');
