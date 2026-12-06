'use strict';
/* probe-landing-height.cjs —— W1-3 定稿 §7.2「高态怎么算」的取证件(只读探针; v1.0.1 修订 ⑮, 2026-11-26)。
   用 tw1c 线的测试装具 test/helpers/sized-world.js 建三档 home 图, 三件事:
   (1) 用真实算式 advMapArriveAt(advHomeArriveGate(来向)) 取四向回家落点与人物盖住的格(碰撞盒半宽取 PLAYER.hx / hz), 逐格读
       地面顶 / 基底 / 屏障加高, 给出「现构建态」(脚 y = 25 写死; 分类逻辑逐字照搬 probe-map-expansion-grid.mjs 的 landCell)
       与「贴地后态」(T-W1c 补卡: 被地形埋的格贴到地面顶 + 1);
   (2) 北 / 南现锚四周二维读数——基底 / 屏障加高两列逐格出图(41 列 × 25 行), 与落点同基底的四连通片大小(全图逐格穷举后泛洪),
       最近的「基底 ≤ 0」格离落点的曼哈顿距离, 落点四周 17 × 17 的基底分布;
   (3) 物理复跑: 脚 y = 25 落进埋位后 physics(0.016) × 12 帧, 看兜底弹出段把人顶到哪(步进式同工程线 tw1c06b-physics-probe.js, 落点取真实算式)。
   用法: node probe-landing-height.cjs <tw1c 源目录(干净快照或工作区)> <尺寸 160|320|480> <出图 0|1> [提交标签]
   输出: 同目录 probe-landing-height.out-tw1c-<尺寸>.txt。装具约束: 一个 Node 进程只能实例化一个尺寸(adventure-core.js 装载期读 WORLD_W)。
   干净快照导出式(主仓执行): git archive --format=tar -o <tar> <提交> js test ; tar -xf <tar> -C <快照目录> */
const fs = require('fs');
const path = require('path');
const WT = process.argv[2] || 'C:/Users/user/.local/share/opencode/worktree/1631a8/world-tuning-tw1c';
const SIZE = Number(process.argv[3] || 480);
const MAPS = process.argv[4] !== '0';
const {mkSizedWorld} = require(path.join(WT, 'test/helpers/sized-world.js'));

/* vm 域内跑的分析(整图逐格; 跨域只回 JSON 安全值)。L = { 向: [[x, z], ...] 落点盖住的格 } */
function vmSide(L, withMaps) {
  var G = ADV_GROUND; var W = WORLD_W; var D = WORLD_D; var N = W * D;
  var TERR = {1: 1, 2: 1, 3: 1}; /* 地形块: 草地 / 泥土 / 石头(与 probe-map-expansion-grid 同口径) */
  /* 装具装载链里没有 fluid-core.js(vm 域无 isFluid), 液体判定照 probe-map-expansion-grid 的定义式 */
  var isFl = function (id) { var b = BLOCKS[id]; return !!(id && b && b.fluid !== undefined && b.fluid !== false); };
  var base = new Int8Array(N); var rim = new Int8Array(N);
  for (var z = 0; z < D; z++) for (var x = 0; x < W; x++) { var i0 = z * W + x; var r0 = advNewlandRim(x, z); rim[i0] = r0; base[i0] = advHeightAt(x, z) - r0; }
  var enc = function (h) { if (h === 0) return '.'; if (h > 0) return h < 10 ? String(h) : '#'; if (h === -1) return '-'; if (h === -2) return '='; return '*'; };
  var res = {cells: {}, comp: {}, near: {}, ring: {}, maps: {}};
  var dirs = Object.keys(L); var j;
  for (var k = 0; k < dirs.length; k++) {
    var d = dirs[k]; var cs = L[d]; var rows = []; var maxRel = -99;
    for (var c = 0; c < cs.length; c++) {
      var x = cs[c][0]; var z = cs[c][1];
      /* 分类逻辑逐字照搬 probe-map-expansion-grid.mjs 的 landCell(r7), 口径一致:
         fy = 自 y24 向下首个实心格(门墩石砖 y24 也算踩到地面); 地形向上连爬得 top; 物件 / 水单列 */
      var fy = null; var fid = 0;
      for (var y = G; y >= G - 3; y--) { var id0 = getBlock(x, y, z); if (isSolid(id0)) { fy = y; fid = id0; break; } }
      var rel = null; var sym = 'x'; var fluid = false; var thing = false;
      if (fy !== null) {
        var kk = fy - G; var air = true; var buriedTo = kk;
        for (var y1 = fy + 1; y1 <= G + 3; y1++) { var id = getBlock(x, y1, z); if (!isSolid(id)) { if (isFl(id)) fluid = true; continue; } air = false; if (TERR[id]) buriedTo = y1 - G; else thing = true; }
        var top = fy; while (top < G + 8 && TERR[getBlock(x, top + 1, z)] && isSolid(getBlock(x, top + 1, z))) top++;
        rel = top - G;
        if (thing && buriedTo <= 0) sym = 'x'; else if (buriedTo >= 2) sym = '#'; else if (buriedTo === 1) sym = '+'; else if (fluid) sym = '~'; else if (!air) sym = 'x';
        else if (kk === 0) sym = '='; else if (kk === -1) sym = '-'; else sym = '_';
      }
      rows.push({x: x, z: z, sym: sym, rel: rel, fy: fy, topId: fid, base: base[z * W + x], rim: rim[z * W + x], fluid: fluid, thing: thing,
        foot25: getBlock(x, G + 1, z), head26: getBlock(x, G + 2, z)});
    }
    res.cells[d] = rows;
    if (!withMaps) continue;
    var x0 = cs[0][0]; var z0 = cs[0][1]; var b0 = base[z0 * W + x0];
    /* 四连通片: 三种口径——与落点同基底 / 基底 ≥ +1 / 基底 ≥ +2 */
    var comps = {};
    var defs = [['eq', function (v) { return v === b0; }], ['ge1', function (v) { return v >= 1; }], ['ge2', function (v) { return v >= 2; }]];
    for (var t = 0; t < defs.length; t++) {
      var keep = defs[t][1]; var seen = new Uint8Array(N); var st = [z0 * W + x0]; seen[z0 * W + x0] = 1; var cnt = 0;
      var minx = x0; var maxx = x0; var minz = z0; var maxz = z0;
      if (!keep(b0)) { comps[defs[t][0]] = null; continue; }
      while (st.length) {
        var i = st.pop(); cnt++; var cx = i % W; var cz = (i - cx) / W;
        if (cx < minx) minx = cx; if (cx > maxx) maxx = cx; if (cz < minz) minz = cz; if (cz > maxz) maxz = cz;
        if (cx > 0) { j = i - 1; if (!seen[j] && keep(base[j])) { seen[j] = 1; st.push(j); } }
        if (cx < W - 1) { j = i + 1; if (!seen[j] && keep(base[j])) { seen[j] = 1; st.push(j); } }
        if (cz > 0) { j = i - W; if (!seen[j] && keep(base[j])) { seen[j] = 1; st.push(j); } }
        if (cz < D - 1) { j = i + W; if (!seen[j] && keep(base[j])) { seen[j] = 1; st.push(j); } }
      }
      comps[defs[t][0]] = {cells: cnt, x: [minx, maxx], z: [minz, maxz]};
    }
    res.comp[d] = comps;
    /* 最近的「基底 ≤ 0」格(曼哈顿距离, 纯几何不绕行) */
    var best = null;
    for (var rr = 1; rr <= 64 && !best; rr++) {
      for (var dx = -rr; dx <= rr && !best; dx++) {
        var dz1 = rr - Math.abs(dx);
        var cand = [[x0 + dx, z0 + dz1], [x0 + dx, z0 - dz1]];
        for (var ci = 0; ci < cand.length; ci++) {
          var qx = cand[ci][0]; var qz = cand[ci][1];
          if (qx < 0 || qx >= W || qz < 0 || qz >= D) continue;
          if (base[qz * W + qx] <= 0) { best = {r: rr, x: qx, z: qz, base: base[qz * W + qx]}; break; }
        }
      }
    }
    res.near[d] = best;
    /* 切比雪夫半径 8 的 17 × 17 方块里基底的分布 */
    var hist = {};
    for (var zz = z0 - 8; zz <= z0 + 8; zz++) for (var xx = x0 - 8; xx <= x0 + 8; xx++) { var v = base[zz * W + xx]; hist[v] = (hist[v] || 0) + 1; }
    res.ring[d] = hist;
    /* 三张图: 北带在图的上缘(z 小), 南带在下缘(z 大)——两图都按「带在上、图内在下」排 */
    var zStart = (d === 'north') ? z0 - 8 : z0 + 8; var zStep = (d === 'north') ? 1 : -1; var nRow = 25; var nCol = 41;
    var mB = []; var mR = []; mB.push('       x=' + (x0 - 20) + '..' + (x0 + 20) + ' (步长 1; 列首 x = ' + (x0 - 20) + '; . = 0, 1..9 = 高几格, - = -1, = = -2, * = ≤ -3)');
    for (var q2 = 0; q2 < nRow; q2++) {
      var zr = zStart + zStep * q2; var sb = ''; var sr = ''; var sm = '';
      for (var q3 = 0; q3 < nCol; q3++) {
        var xr = x0 - 20 + q3; var ii = zr * W + xr;
        sb += enc(base[ii]); sr += enc(rim[ii]);
        var isL = false; for (var q4 = 0; q4 < cs.length; q4++) if (cs[q4][0] === xr && cs[q4][1] === zr) isL = true;
        sm += isL ? 'L' : '.';
      }
      mB.push('z=' + zr + ' 基底 ' + sb + ' | 屏障 ' + sr + ' | 落点 ' + sm);
    }
    res.maps[d] = mB;
  }
  return res;
}

const w = mkSizedWorld({size: SIZE});
w.build('home');
const G = 24;
const out = [];
const P = (s) => out.push(s);
/* 源码指纹: 源目录 js/ 全部 + test/helpers/ 全部, 按相对路径排序, 逐文件(路径 + 字节)喂 sha256, 取前 16 位——
   用来把输出钉到一份源码上(干净快照与工作区各跑一次, 指纹相同即同一份源) */
const crypto = require('crypto');
const walk = (rel, acc) => { for (const e of fs.readdirSync(path.join(WT, rel), {withFileTypes: true})) { const r = rel + '/' + e.name; if (e.isDirectory()) walk(r, acc); else acc.push(r); } return acc; };
const fp = (() => { const h = crypto.createHash('sha256'); const files = walk('js', []).concat(walk('test/helpers', [])).sort();
  for (const f of files) { h.update(f); h.update('\0'); h.update(fs.readFileSync(path.join(WT, f))); h.update('\0'); } return {n: files.length, s: h.digest('hex').slice(0, 16)}; })();
const TAG = process.argv[5] || '(未给提交标签)';
P('## W1-3 落点高度取证(七态表补丁) · 基线 tw1c @ ' + TAG + ' · 源 ' + WT + ' · 源码指纹 ' + fp.s + '(' + fp.n + ' 文件) · 运行 ' + new Date().toISOString() +
  ' · 装具 test/helpers/sized-world.js · build home · 逐格读方块(开发机口径)');
const PL = w.run('PLAYER');
const hx = (typeof PL.hx === 'number') ? PL.hx : 0.3;
const hz = (typeof PL.hz === 'number') ? PL.hz : hx;
P('PLAYER ' + JSON.stringify(PL) + ' · 取 hx = ' + hx + ', hz = ' + hz);
const dirMap = w.run('ADV_EDGE_DIR_MAP');
P('ADV_EDGE_DIR_MAP ' + JSON.stringify(dirMap));
const EPS = 1e-4;
const L = {}; const lands = {};
const names = {north: '北', south: '南', west: '西', east: '东'};
for (const d of Object.keys(dirMap)) {
  const g = w.run('advHomeArriveGate(' + JSON.stringify(dirMap[d]) + ')');
  const p = w.run('advMapArriveAt(advHomeArriveGate(' + JSON.stringify(dirMap[d]) + '))');
  lands[d] = p;
  const cs = [];
  for (let x = Math.floor(p.x - hx + EPS); x <= Math.floor(p.x + hx - EPS); x++) {
    for (let z = Math.floor(p.z - hz + EPS); z <= Math.floor(p.z + hz - EPS); z++) cs.push([x, z]);
  }
  L[d] = cs;
  P('A ' + names[d] + ' [' + d + '] 门锚 px=' + g.px + ' pz=' + g.pz + ' face=' + g.face + ' → advMapArriveAt 落点 x=' + p.x + ' y=' + p.y + ' z=' + p.z + ' yaw=' + p.yaw + ' · 盖住 ' + cs.length + ' 格 ' + JSON.stringify(cs));
}
const withMaps = MAPS && SIZE !== 160;
const R = w.run('(' + vmSide.toString() + ')(' + JSON.stringify(L) + ',' + withMaps + ')');
const SYM = {'=': '平', '-': '低 1', '_': '低 2 及以下', '+': '埋 1', '#': '埋 2 及以上', 'x': '物件(脚 / 头格或头顶有非地形实心块)', '~': '水'};
const RANK = {'#': 7, '+': 6, 'x': 5, '~': 4, '_': 3, '-': 2, '=': 1}; /* 与探针 RANK 同序 */
const stNow = (c) => SYM[c.sym]; /* 现构建态(脚 y = 25), 探针 landCell 同口径 */
const stAfter = (c) => { /* 贴地后态: 被地形埋的格贴到地面顶 + 1 → 高 n; 其余不变 */
  if (c.sym === '+' || c.sym === '#') {
    if (c.thing) return '贴地后仍不达标(有非地形实心块, 要靠找空位)';
    return '高 ' + c.rel + '(脚底 y' + (G + c.rel + 1) + ', 屏障加高 ' + c.rim + (c.rim > 0 ? ' → 不在走廊内' : ' → 在走廊内') + ')';
  }
  return SYM[c.sym];
};
for (const d of Object.keys(R.cells)) {
  const syms = R.cells[d].map((c) => c.sym);
  const worstSym = syms.reduce((a, b) => (RANK[b] >= RANK[a] ? b : a));
  P('B ' + names[d] + ' 落点逐格(现构建 脚 y = 25; 位置态 = 盖住的格里较差的一格 = ' + SYM[worstSym] + '):');
  for (const c of R.cells[d]) {
    P('   格 (' + c.x + ',' + c.z + ') 符号 ' + c.sym + ' · 自 y24 向下首个实心格 y' + c.fy + ' id=' + c.topId + ' · 地形顶 y' + (c.rel === null ? '?' : G + c.rel) + '(相对 ' + (c.rel === null ? '?' : (c.rel >= 0 ? '+' : '') + c.rel) + ')' +
      ' 基底=' + c.base + ' 屏障加高=' + c.rim + ' 脚格 y25 id=' + c.foot25 + ' 头格 y26 id=' + c.head26 + (c.fluid ? ' 有液体' : '') + (c.thing ? ' 有非地形实心块' : '') +
      ' ⇒ 现构建态: ' + stNow(c) + ' · 贴地后态: ' + stAfter(c));
  }
  if (withMaps) {
    const cp = R.comp[d];
    P('C ' + names[d] + ' 四连通片(含落点格): ' + Object.keys(cp).map((k) => (k + '=' + (cp[k] ? cp[k].cells + ' 格, x ' + cp[k].x[0] + '..' + cp[k].x[1] + ', z ' + cp[k].z[0] + '..' + cp[k].z[1] : '不适用'))).join(' | '));
    P('D ' + names[d] + ' 最近的「基底 ≤ 0」格: ' + (R.near[d] ? ('曼哈顿距离 ' + R.near[d].r + ' 格, (' + R.near[d].x + ',' + R.near[d].z + '), 基底 ' + R.near[d].base) : '64 格内没有'));
    P('E ' + names[d] + ' 落点四周切比雪夫半径 8(17 × 17 = 289 格)基底分布: ' + JSON.stringify(R.ring[d]));
    for (const m of R.maps[d]) P('   ' + m);
  }
}
/* 物理复跑: 只对现构建态含「埋」的两向做(其余已合法, 弹出段不触发) */
for (const d of Object.keys(R.cells)) {
  if (!R.cells[d].some((c) => c.sym === '+' || c.sym === '#')) continue;
  const p = lands[d];
  P('F ' + names[d] + ' 物理复跑(脚 y = 25 落进埋位, physics(0.016) × 12 帧; 同工程线 tw1c06b-physics-probe 的步进式, 落点取真实算式):');
  w.run('(pos.x = ' + p.x + ', pos.y = 25, pos.z = ' + p.z + ', vel.x = 0, vel.y = 0, vel.z = 0, flyMode = false, onGround = false, yaw = ' + p.yaw + ', "set")');
  P('   t=0 ' + JSON.stringify(w.run('({x: pos.x, y: pos.y, z: pos.z, onGround: onGround, embedded: (function(){var EPS=1e-4;var minX=Math.floor(pos.x-PLAYER.hx+EPS),maxX=Math.floor(pos.x+PLAYER.hx-EPS),minY=Math.floor(pos.y+EPS),maxY=Math.floor(pos.y+PLAYER.height-EPS),minZ=Math.floor(pos.z-PLAYER.hz+EPS),maxZ=Math.floor(pos.z+PLAYER.hz-EPS);for(var x=minX;x<=maxX;x++)for(var y=minY;y<=maxY;y++)for(var z=minZ;z<=maxZ;z++)if(isSolid(getBlock(x,y,z)))return true;return false;})()})')));
  for (let f = 1; f <= 12; f++) {
    w.run('(typeof keys === "undefined" && (keys = {}), typeof touchMove === "undefined" && (touchMove = {x: 0, y: 0}), typeof touchSprint === "undefined" && (touchSprint = false), physics(0.016))');
    P('   t=' + f + ' ' + JSON.stringify(w.run('({x: pos.x, y: pos.y, z: pos.z, onGround: onGround})')));
  }
}
P('probe done');
const outFile = path.join(__dirname, 'probe-landing-height.out-tw1c-' + SIZE + '.txt');
fs.writeFileSync(outFile, out.join('\n') + '\n', 'utf8');
console.log('bytes', fs.statSync(outFile).size, 'lines', out.length, '->', outFile);
