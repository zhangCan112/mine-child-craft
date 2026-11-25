// 设计探针(只读,非交付物): W1-2 走查看点选址用——home 图内容普查(按区块)、高度场、
// 地表材质、图集/纯色归属、树样本。装载真引擎件(与 U9 probe-home-anchors.mjs 同一装载序),
// 不写任何仓库文件,只向 stdout 打印。
// 用法: node .scratch/world-tuning/ui-design/probe-lod-census.mjs
// 文件名避开 *.test.js / test- 前缀/ test/ 目录(node --test 不收)。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const FILES = ['js/config.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/light-core.js', 'js/updraft-core.js',
  'js/voxel.js', 'js/cascade-core.js', 'js/fluid-core.js', 'js/mesh-core.js', 'js/texture-atlas.js', 'js/scene-kit.js',
  'js/prefab-kit.js', 'js/drops.js', 'js/items-core.js', 'js/inventory-core.js', 'js/craft-core.js',
  'js/adventure-spawn-core.js', 'js/adventure-core.js', 'js/adventure-maps-core.js'];

const ctx = vm.createContext({console: {log() {}, warn() {}, error(e) { throw e; }}, performance});
for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, {filename: f});
const run = (s) => vm.runInContext(s, ctx);

run('advBuildWorld()');

const R = run(`(()=>{
  const W = WORLD_W, D = WORLD_D, H = WORLD_H, NC = NCX;
  const tiles = TextureAtlas.layout.tiles;
  const meta = {};
  for (const k of Object.keys(BLOCKS)) {
    const b = BLOCKS[k]; const fl = [];
    for (const f of ['glass','thin','pane','fluid','light','solid','cross','fence','wall','bed','campfire','door','gateSign']) {
      if (b[f] !== undefined) fl.push(f + '=' + (typeof b[f] === 'object' ? 'obj' : b[f]));
    }
    meta[k] = {name: b.name, atlas: tiles[k] ? 1 : 0, fl: fl.join(',')};
  }
  const hist = {}; const topHist = {};
  const ids = [7, 74, 78, 5, 24, 56, 54, 55, 8, 58, 6, 79, 13, 18];
  const grid = {}; for (const id of ids) grid[id] = new Array(NC * NC).fill(0);
  const bld = new Array(NC * NC).fill(0); const bldSet = new Set([4, 6, 9, 12, 13, 14, 15, 16, 17, 18, 64, 65, 66, 67, 68, 78, 79, 80, 75]);
  const hmax = new Array(NC * NC).fill(0);
  const hs = {}; // surface height histogram per chunk (string)
  const surf = new Int16Array(W * D);
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
    let top = -1; let topId = 0;
    for (let y = H - 1; y >= 0; y--) {
      const id = getBlock(x, y, z);
      if (!id) continue;
      hist[id] = (hist[id] || 0) + 1;
      const ci = Math.floor(x / 16) * NC + Math.floor(z / 16);
      if (grid[id]) grid[id][ci]++;
      if (bldSet.has(id)) bld[ci]++;
      if (y > hmax[ci]) hmax[ci] = y;
      if (top < 0) { top = y; topId = id; }
    }
    surf[x * D + z] = top;
    if (topId) topHist[topId] = (topHist[topId] || 0) + 1;
  }
  return {W, D, H, NC, meta, hist, topHist, grid, bld, hmax, surf: Array.from(surf)};
})()`);

const {W, D, H, NC, meta, hist, topHist, grid, bld, hmax, surf} = R;
console.log(`== home 图 ${W}x${D}x${H}, ${NC}x${NC} chunk (HEAD 口径见笔记) ==`);
console.log('== 全图方块直方图(id:名×数 [图集/纯色] 旗标) ==');
console.log(Object.entries(hist).sort((a, b) => b[1] - a[1]).map(([id, n]) => {
  const m = meta[id]; return `${id}:${m.name}x${n}[${m.atlas ? 'A' : 'C'}${m.fl ? ' ' + m.fl : ''}]`;
}).join(' | '));
console.log('== 地表顶块直方图 ==');
console.log(Object.entries(topHist).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${id}:${meta[id].name}x${n}[${meta[id].atlas ? 'A' : 'C'}]`).join(' | '));

const show = (title, arr, pad = 4) => {
  console.log(`== ${title} (行=cz 0..9 北→南, 列=cx 0..9 西→东) ==`);
  for (let cz = 0; cz < NC; cz++) {
    let row = 'cz' + cz + ' ';
    for (let cx = 0; cx < NC; cx++) row += String(arr[cx * NC + cz]).padStart(pad);
    console.log(row);
  }
};
show('树冠 树叶7 /chunk', grid[7]);
show('覆雪树叶 74 /chunk', grid[74]);
show('粉羊毛 78 /chunk', grid[78]);
show('树干 木头5 /chunk', grid[5]);
show('建筑件合计 /chunk', bld);
show('水 24 /chunk', grid[24]);
show('雪 54 /chunk', grid[54]);
show('雪覆草 55 /chunk', grid[55]);
show('沙 8 /chunk', grid[8]);
show('屋瓦 79 /chunk', grid[79]);
show('区块最高实体 y', hmax);

// 高度场: 每 8 格取样地表高度(顶块 y)
console.log('== 地表高度(顶块 y) x 0..160 step 8, z 0..160 step 8; 列=x ==');
let head = '    z\\x';
for (let x = 0; x < W; x += 8) head += String(x).padStart(4);
console.log(head);
for (let z = 0; z < D; z += 8) {
  let row = 'z' + String(z).padStart(4) + ' ';
  for (let x = 0; x < W; x += 8) row += String(surf[x * D + z]).padStart(4);
  console.log(row);
}

// 树样本: 三种冠的最大外廓(最近一棵)
const trees = run(`advTreeSpots().map(t => ({x: t.x, z: t.z}))`);
console.log('== 树位总数 ==', trees.length);
for (const [name, leafId] of [['橡树(树叶7)', 7], ['覆雪树(74)', 74], ['樱花(粉羊毛78)', 78]]) {
  const s = run(`(()=>{
    const L = ${leafId}; let best = null;
    for (const t of advTreeSpots()) {
      // 以树位为心在 9x9 柱里找该叶的 y 范围与外廓
      let y0 = 99, y1 = -1, x0 = 99, x1 = -1, z0 = 99, z1 = -1, n = 0;
      for (let x = t.x - 4; x <= t.x + 4; x++) for (let z = t.z - 4; z <= t.z + 4; z++) for (let y = 20; y < 46; y++) {
        if (getBlock(x, y, z) === L) { n++; y0 = Math.min(y0, y); y1 = Math.max(y1, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      }
      if (n > 8 && (!best || n < best.n)) best = {t: [t.x, t.z], n, y0, y1, x0, x1, z0, z1, ground: advHeightAt(t.x, t.z) + ADV_GROUND, trunk: skTrunkH(t.x, t.z, undefined)};
    }
    return best; })()`);
  console.log(name, JSON.stringify(s));
}

// ---- 第二部分: 选址核对(水体制块 / 雪带树冠样本 / 路线净空 / 站位地表 / 视线剖面) ----
const P2 = run(`(()=>{
  const W = WORLD_W, D = WORLD_D, H = WORLD_H;
  const solid = (id) => { if (!id) return false; const b = BLOCKS[id]; return b.solid !== false && !b.fluid; };
  const colTop = (x, z) => { for (let y = H - 1; y >= 0; y--) { const id = getBlock(x, y, z); if (id && solid(id)) return y; } return -1; };
  const colTopAny = (x, z) => { for (let y = H - 1; y >= 0; y--) { const id = getBlock(x, y, z); if (id) return y; } return -1; };
  // (a) 水体制块: 顶块是水/冰的列, 4 连通
  const wet = new Uint8Array(W * D);
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) { const t = colTopAny(x, z); const id = t >= 0 ? getBlock(x, t, z) : 0; if (id === 24 || id === 56) wet[x * D + z] = 1; }
  const seen = new Uint8Array(W * D); const comps = [];
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
    const i = x * D + z; if (!wet[i] || seen[i]) continue;
    const st = [[x, z]]; seen[i] = 1; let n = 0, x0 = x, x1 = x, z0 = z, z1 = z;
    while (st.length) { const [cx, cz] = st.pop(); n++; x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); z0 = Math.min(z0, cz); z1 = Math.max(z1, cz);
      for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue; const j = nx * D + nz; if (wet[j] && !seen[j]) { seen[j] = 1; st.push([nx, nz]); } } }
    comps.push({n, x0, x1, z0, z1});
  }
  comps.sort((a, b) => b.n - a.n);
  // (b) 雪带树冠样本: 窗 x 80..96 z 0..16 内 74/5 的 y 范围与地面
  const win = {x0: 80, x1: 96, z0: 0, z1: 16, ly0: 99, ly1: -1, ln: 0, gy0: 99, gy1: -1, gn: 0, ground: []};
  for (let x = win.x0; x <= win.x1; x++) for (let z = win.z0; z <= win.z1; z++) for (let y = 0; y < H; y++) {
    const id = getBlock(x, y, z);
    if (id === 74) { win.ln++; win.ly0 = Math.min(win.ly0, y); win.ly1 = Math.max(win.ly1, y); }
    if (id === 5) { win.gn++; win.gy0 = Math.min(win.gy0, y); win.gy1 = Math.max(win.gy1, y); }
  }
  for (let x = win.x0; x <= win.x1; x += 4) for (let z = win.z0; z <= win.z1; z += 4) win.ground.push([x, z, colTop(x, z)]);
  // (c) 路线净空: 沿 x 向直线, 逐点: 地面顶(可走实心) / 头顶两格内有无实心 / 顶块是否水
  const route = (z, xa, xb) => { const out = []; for (let x = xa; x <= xb; x++) {
    const t = colTop(x, z); const topId = getBlock(x, t, z); const ta = colTopAny(x, z); const topAnyId = ta >= 0 ? getBlock(x, ta, z) : 0;
    let blocked = false; for (let y = t + 1; y <= t + 2; y++) if (solid(getBlock(x, y, z))) blocked = true;
    out.push({x, t, top: topId, topAny: topAnyId, blocked}); } return out; };
  // (d) 视线剖面: 从站位朝目标, 每 4 格取最高实体 y 与顶块 id
  const profile = (sx, sz, tx, tz) => { const d = Math.hypot(tx - sx, tz - sz); const out = []; const n = Math.floor(d / 4);
    for (let k = 0; k <= n; k++) { const x = Math.round(sx + (tx - sx) * k * 4 / d); const z = Math.round(sz + (tz - sz) * k * 4 / d); const ta = colTopAny(x, z);
      out.push([k * 4, ta, ta >= 0 ? getBlock(x, ta, z) : 0]); } return out; };
  return {comps: comps.slice(0, 10), win, route, profile, colTop, colTopAny};
})()`);
console.log('== 水体制块(顶块=水24/冰56 的列, 4 连通; 前 10) n / x0..x1 / z0..z1 ==');
for (const c of P2.comps) console.log(`n=${c.n} x ${c.x0}..${c.x1} z ${c.z0}..${c.z1}`);
console.log('== 雪带树冠样本 窗 x80..96 z0..16 ==', JSON.stringify(P2.win));
const route = P2.route, profile = P2.profile, colTop = P2.colTop;
for (const z of [44, 48, 52, 60, 66, 70, 100, 108]) {
  const r = route(z, 16, 144);
  // 最长净空段(无 blocked 且顶块非水)与所有受阻 x
  let best = 0, cur = 0, bs = 0, bstart = 0; const bad = []; const tops = {};
  for (const p of r) {
    const ok = !p.blocked && p.topAny !== 24 && p.t >= 23 && p.t <= 25;
    if (ok) { if (cur === 0) bstart = p.x; cur++; if (cur > best) { best = cur; bs = bstart; } } else { cur = 0; if (p.blocked || p.topAny === 24 || p.t < 23 || p.t > 25) bad.push(p.x + (p.blocked ? 'B' : '') + (p.topAny === 24 ? 'W' : '') + (p.t < 23 || p.t > 25 ? 'h' + p.t : '')); }
    tops[p.top] = (tops[p.top] || 0) + 1;
  }
  console.log(`== 路线 z=${z} x16..144: 最长净空 ${best} 格 自 x=${bs}; 受阻/异高点: ${bad.join(',') || '无'}; 地面顶块: ${JSON.stringify(tops)}`);
}
for (const [sx, sz] of [[62, 48], [122, 132], [60, 150], [62, 128], [104, 96], [80, 120], [40, 120], [130, 120]]) {
  console.log(`== 站位候选 (${sx},${sz}): 可走地面顶 y=${colTop(sx, sz)} 最高实体 y=${P2.colTopAny(sx, sz)}`);
}
console.log('== 视线剖面 (距站位格数: 最高实体 y:顶块id) ==');
for (const [sx, sz, tx, tz, name] of [[62, 48, 62, 4, '雪带站(62,48)→北 (62,4)'], [122, 132, 122, 28, '林缘站(122,132)→松林心 (122,28)'], [62, 70, 62, 4, '路线 z70 中点→北 (62,4)'], [60, 150, 114, 66, '屋群站(60,150)→望塔 (114,66)'], [60, 150, 61, 81, '屋群站(60,150)→小屋 (61,81)']]) {
  console.log(name + ': ' + profile(sx, sz, tx, tz).map(p => p.join(':')).join(' '));
}

// ---- 第三部分: 站位近场净空 / 松树与覆雪树的冠几何 ----
const P3 = run(`(()=>{
  const H = WORLD_H;
  const topAny = (x, z) => { for (let y = H - 1; y >= 0; y--) { const id = getBlock(x, y, z); if (id) return y; } return -1; };
  // 近场净空: 以站位为心, 朝北的 7 格宽 x 24 格长的廊道内最高实体
  const corridor = (sx, sz, len) => { let m = -1; let at = null; for (let x = sx - 3; x <= sx + 3; x++) for (let z = sz - len; z < sz; z++) { const t = topAny(x, z); if (t > m) { m = t; at = [x, z]; } } return {m, at}; };
  const lin = [];
  for (const sx of [106, 108, 110, 112, 114, 116, 118, 120, 126, 128, 130, 132, 134, 136]) lin.push([sx, 132, topAny(sx, 132), corridor(sx, 132, 24)]);
  const hut = [];
  for (const sx of [52, 54, 56, 58, 60, 62, 64, 66, 68]) hut.push([sx, 150, topAny(sx, 150), corridor(sx, 150, 24)]);
  const snow = [];
  for (const sx of [96, 100, 104, 108, 112, 116, 120]) snow.push([sx, 44, topAny(sx, 44), corridor(sx, 44, 24)]);
  // 冠几何: 窗口内逐 y 层的叶/干计数
  const layers = (x0, x1, z0, z1, leafIds, logIds) => { const out = {}; for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let y = 0; y < H; y++) { const id = getBlock(x, y, z);
    if (leafIds.includes(id)) { out['L' + y] = (out['L' + y] || 0) + 1; } else if (logIds.includes(id)) { out['K' + y] = (out['K' + y] || 0) + 1; } } return out; };
  return {lin, hut, snow, layers};
})()`);
console.log('== 林缘站位候选 (x,132): [x, 站位顶实体 y, 近场24格廊道最高 y @位置] ==');
console.log(P3.lin.map(r => JSON.stringify(r)).join(' '));
console.log('== 屋群站位候选 (x,150) ==');
console.log(P3.hut.map(r => JSON.stringify(r)).join(' '));
console.log('== 雪带/脚本站位候选 (x,44) ==');
console.log(P3.snow.map(r => JSON.stringify(r)).join(' '));
console.log('== 松林窗 x117..127 z23..33 逐层 (L=树叶 K=树干) ==', JSON.stringify(P3.layers(117, 127, 23, 33, [7], [5])));
console.log('== 雪带窗 x84..92 z4..12 逐层 (L=覆雪树叶 K=树干) ==', JSON.stringify(P3.layers(84, 92, 4, 12, [74], [5])));
console.log('== 橡树窗 x101..107 z103..109 逐层 (L=树叶 K=树干) ==', JSON.stringify(P3.layers(101, 107, 103, 109, [7], [5])));
