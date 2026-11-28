#!/usr/bin/env node
/* PROTOTYPE / 探针(丢弃式, 不入库) —— T-W6a「格内细件」剔面规则取证(architect 拆解件输入)
   ---------------------------------------------------------------------------------------
   问: U1 §4.3「看不见的面不绘」+ 连锁 5(「实心判据要把细件算作非实心; 细件自己的贴合面剔」)
       落到网格化核心, 什么样的剔面规则才不漏面、不共面重叠(闪面)?
   做法: 纯几何模型 —— 形状取 U1 表 GEO-D(1/16 格 = px, 全整数), 邻居对(形状 × 邻居 × 六向)
       穷举 432 种, 每个盒面按 16×16(并复核 32×32)像素光栅化, 逐像素判「面外侧有没有实体」。
       五条规则对比:
         R0a 现状规则不动(细件当实心邻格)                 —— mesh-core.js:595/:655 判词照抄
         R0b 只做连锁 5 前半句(细件算非实心 ⇒ 邻面不剔; 细件自面全画)
         R0c 连锁 5 全句(前半句 + 后半句「细件自己的贴合面剔」= 细件贴着实心整块的格边面剔)
         R1  统一覆盖判据·整面发射: 任何面整面被对侧实体盖住才剔, 露一点就整张画
         R2  统一覆盖判据·露出区拆矩形: 只画露出的像素区(拆成若干矩形)
       读数(逐像素):
         漏     = 恰一侧有实体而该侧无面(可见黑面)
         同侧重 = 恰一侧有实体而该侧面数 > 1(可见闪面)
         叠     = 两侧都有实体且两侧各出了面(贴合面互绘: 被两侧实体自身遮住, 外部不可见 —— 推论, 未渲染实测)
         埋     = 两侧都有实体而画了面(隐藏面, 无害, 只是浪费)
   自检: A 段把仓库真的 js/mesh-core.js 装进 vm, 在「整块 + 玻璃」场景上逐面比对
         R1 的发射面与真 meshChunk 的实心通道面集 —— 必须逐一相同, 后面的读数才算数。
   口径: 几何/拓扑读数, 不是渲染实测; 面数 = 四边形张数。
   用法: node tw6a-mesh-cull-probe.cjs [仓根] [输出文件]
   纪律: 对仓库零写入。 */
'use strict';
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');

const ROOT = process.argv[2] || 'C:/Users/user/.local/share/opencode/worktree/1631a8/world-tuning';
const OUT = process.argv[3] || '';
const L = [];
let crashed = 0;
const out = (s) => { L.push(s == null ? '' : s); };
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const quiet = {log() {}, warn() {}, error() {}};
let sha = '?';
try { sha = execFileSync('git', ['-C', ROOT, 'rev-parse', '--short', 'HEAD'], {encoding: 'utf8'}).trim(); } catch (e) { /* 留 ? */ }
function head(t) { out(''); out('## ' + t); }
function table(cols, rows) {
  out('| ' + cols.join(' | ') + ' |');
  out('|' + cols.map(() => '---').join('|') + '|');
  for (const r of rows) out('| ' + r.join(' | ') + ' |');
}

/* ================= 形状(U1 表 GEO-D, px) ================= */
const SHAPES = {
  full: [[0, 0, 0, 16, 16, 16]],
  slab: [[0, 0, 0, 16, 8, 16]],            /* 下半砖 */
  slabTop: [[0, 8, 0, 16, 16, 16]],        /* 上半砖 */
  stE: [[0, 0, 0, 16, 8, 16], [8, 8, 0, 16, 16, 16]],   /* 楼梯·高台阶朝东(基准形) */
  stS: [[0, 0, 0, 16, 8, 16], [0, 8, 8, 16, 16, 16]],   /* 朝南 */
  stW: [[0, 0, 0, 16, 8, 16], [0, 8, 0, 8, 16, 16]],    /* 朝西 */
  stN: [[0, 0, 0, 16, 8, 16], [0, 8, 0, 16, 16, 8]],    /* 朝北 */
  stack2: [[0, 0, 0, 16, 8, 16], [0, 8, 0, 16, 16, 16]], /* 叠成整块若画成「两个半砖盒」 */
};
const RAIL_UP = [7, 12, 0, 9, 15, 9];      /* 栅栏横档·基准朝北 */
const RAIL_DN = [7, 6, 0, 9, 9, 9];
function rail(b, d) {
  const x0 = b[0]; const y0 = b[1]; const z0 = b[2]; const x1 = b[3]; const y1 = b[4]; const z1 = b[5];
  if (d === 'N') return b.slice();
  if (d === 'S') return [16 - x1, y0, 16 - z1, 16 - x0, y1, 16 - z0];
  if (d === 'E') return [16 - z1, y0, x0, 16 - z0, y1, x1];
  return [z0, y0, x0, z1, y1, x1];        /* W */
}
const NAME = {full: '整块', slab: '下半砖', slabTop: '上半砖', stE: '楼梯·高台阶朝东', stS: '楼梯·朝南', stW: '楼梯·朝西',
  stN: '楼梯·朝北', fence: '栅栏', stack2: '叠成整块(两盒)', air: '空气', glass: '玻璃'};
const DIRS = [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]];
const DIRNAME = ['西', '东', '下', '上', '北', '南'];
const OTHER = [[1, 2], [0, 2], [0, 1]];            /* 按轴 a(0=x,1=y,2=z) 取另外两轴 */
const key = (x, y, z) => x + ',' + y + ',' + z;
function mkCells(list) { const m = new Map(); for (const c of list) m.set(key(c[0], c[1], c[2]), c[3]); return m; }
/* 格内盒表(px); 栅栏的横档按四水平邻现算(邻格是栅栏或不透明整块才连 —— U1 §4.1【设计定稿】) */
function boxesOfCell(cells, x, y, z) {
  const k = cells.get(key(x, y, z));
  if (!k || k === 'air' || k === 'glass') return null;
  if (k !== 'fence') return SHAPES[k];
  const ok = (nx, nz) => { const n = cells.get(key(nx, y, nz)); return n === 'fence' || n === 'full'; };
  const bs = [[6, 0, 6, 10, 16, 10]];      /* 柱 4×16×4 */
  if (ok(x, z - 1)) { bs.push(rail(RAIL_UP, 'N')); bs.push(rail(RAIL_DN, 'N')); }
  if (ok(x, z + 1)) { bs.push(rail(RAIL_UP, 'S')); bs.push(rail(RAIL_DN, 'S')); }
  if (ok(x - 1, z)) { bs.push(rail(RAIL_UP, 'W')); bs.push(rail(RAIL_DN, 'W')); }
  if (ok(x + 1, z)) { bs.push(rail(RAIL_UP, 'E')); bs.push(rail(RAIL_DN, 'E')); }
  return bs;
}
/* 点(世界 px)是否落在任一实体盒内。遮蔽体 = 全部形状(细件也遮); 玻璃不遮(现状规则同) */
function occ(cells, px, py, pz) {
  const cx = Math.floor(px / 16); const cy = Math.floor(py / 16); const cz = Math.floor(pz / 16);
  const bs = boxesOfCell(cells, cx, cy, cz);
  if (!bs) return false;
  const lx = px - cx * 16; const ly = py - cy * 16; const lz = pz - cz * 16;
  for (const b of bs) if (lx >= b[0] && lx < b[3] && ly >= b[1] && ly < b[4] && lz >= b[2] && lz < b[5]) return true;
  return false;
}

/* ================= 光栅化 + 逐像素占用图(与规则无关) ================= */
function analyze(cells, N) {
  const boxes = [];
  for (const [k, kind] of cells) {
    if (kind === 'air' || kind === 'glass') continue;
    const c = k.split(',').map(Number);
    for (const b of boxesOfCell(cells, c[0], c[1], c[2]))
      boxes.push({w: [c[0] * 16 + b[0], c[1] * 16 + b[1], c[2] * 16 + b[2], c[0] * 16 + b[3], c[1] * 16 + b[4], c[2] * 16 + b[5]],
        cx: c[0], cy: c[1], cz: c[2], kind});
  }
  const pix = new Map();          /* 面|平面坐标|像素 → {oP,oM: 两侧占用, fP,fM: 两侧出的面数} */
  const faces = [];
  const sub = N / 16;
  for (const box of boxes) for (let f = 0; f < 6; f++) {
    const a = f >> 1; const s = (f & 1) ? 1 : -1;
    const P = s > 0 ? box.w[a + 3] : box.w[a];
    const u = OTHER[a][0]; const v = OTHER[a][1];
    const keys = []; const mask = []; let nBoundary = 0;
    for (let i = box.w[u] * sub; i < box.w[u + 3] * sub; i++) {
      for (let j = box.w[v] * sub; j < box.w[v + 3] * sub; j++) {
        const c1 = (i + 0.5) / sub; const c2 = (j + 0.5) / sub;
        const p = [0, 0, 0]; p[a] = P + s * 0.01; p[u] = c1; p[v] = c2;
        const outside = occ(cells, p[0], p[1], p[2]);
        const kk = a + '|' + P + '|' + Math.round(c1 * 1000) + '|' + Math.round(c2 * 1000);
        let e = pix.get(kk); if (!e) { e = {oP: false, oM: false, fP: 0, fM: 0}; pix.set(kk, e); }
        if (s > 0) { e.oM = true; if (outside) e.oP = true; } else { e.oP = true; if (outside) e.oM = true; }
        keys.push(kk); mask.push(!outside);
        if (!outside) nBoundary++;
      }
    }
    const cols = Math.round((box.w[v + 3] - box.w[v]) * sub);   /* 每行像素数(行沿 u, 列沿 v) */
    const base = [box.cx * 16, box.cy * 16, box.cz * 16];
    const nb = cells.get(key(box.cx + DIRS[f][0], box.cy + DIRS[f][1], box.cz + DIRS[f][2])) || 'air';
    faces.push({a, s, keys, mask, cols, nBoundary, nb, kind: box.kind, cell: key(box.cx, box.cy, box.cz),
      interior: s > 0 ? (P !== base[a] + 16) : (P !== base[a])});
  }
  return {pix, faces, nBoxes: boxes.length};
}
/* 露出区拆矩形: 贪心合并逐行连续段(同起止的段向下一行延伸), 返回矩形张数 */
function rectCount(mask, cols) {
  let open = []; let n = 0;
  const rows = mask.length / cols;
  for (let j = 0; j < rows; j++) {
    const runs = [];
    for (let i = 0; i < cols;) {
      if (!mask[j * cols + i]) { i++; continue; }
      const st = i;
      while (i < cols && mask[j * cols + i]) i++;
      runs.push({s: st, e: i});
    }
    const next = [];
    for (const r of runs) {
      const m = open.find((o) => o.s === r.s && o.e === r.e);
      if (m) next.push(m); else { next.push(r); n++; }
    }
    open = next;
  }
  return n;
}
/* 规则: R1 整面发射 / R2 露出区拆矩形 / R0a 现状规则不动 / R0b 细件算非实心·自面全画 */
function applyRule(an, rule) {
  for (const e of an.pix.values()) { e.fP = 0; e.fM = 0; }
  let n = 0; const byKind = {}; const byCell = {};
  for (const fc of an.faces) {
    let quads;            /* 本面画几张(0 = 不画) */
    if (rule === 'R1') quads = fc.nBoundary > 0 ? 1 : 0;
    else if (rule === 'R2') quads = fc.nBoundary === 0 ? 0 : (fc.nBoundary === fc.keys.length ? 1 : rectCount(fc.mask, fc.cols));
    else if (rule === 'R0a') quads = (fc.interior || fc.nb === 'air' || fc.nb === 'glass') ? 1 : 0;
    else if (rule === 'R0b') quads = (fc.kind === 'full') ? (fc.nb !== 'full' ? 1 : 0) : 1;
    else if (rule === 'R0c') quads = fc.interior ? 1 : (fc.kind === 'full' ? (fc.nb !== 'full' ? 1 : 0) : (fc.nb === 'full' ? 0 : 1));
    else throw new Error('未知规则 ' + rule);
    if (!quads) continue;
    n += quads; byKind[fc.kind] = (byKind[fc.kind] || 0) + quads; byCell[fc.cell] = (byCell[fc.cell] || 0) + quads;
    for (let i = 0; i < fc.keys.length; i++) {
      if (rule === 'R2' && !fc.mask[i]) continue;                           /* R2 只盖露出的像素 */
      const e = an.pix.get(fc.keys[i]); if (fc.s > 0) e.fM++; else e.fP++;
    }
  }
  let holes = 0; let overlap = 0; let buried = 0; let dup = 0;
  for (const e of an.pix.values()) {
    if (e.oP !== e.oM) { const need = e.oP ? e.fP : e.fM; if (need === 0) holes++; else if (need > 1) dup++; }
    if (e.oP && e.oM) { if (e.fP > 0 && e.fM > 0) overlap++; if (e.fP > 0 || e.fM > 0) buried++; }
  }
  return {faces: n, holes, overlap, buried, dup, byKind, byCell};
}
const RULENAME = {R0a: 'R0a 现状规则不动', R0b: 'R0b 连锁5前半句·自面全画', R0c: 'R0c 连锁5全句', R1: 'R1 覆盖判据·整面发射', R2: 'R2 覆盖判据·拆矩形'};
const RULES = ['R0a', 'R0b', 'R0c', 'R1', 'R2'];
const mstr = (m) => m.faces + ' 面 / 漏 ' + m.holes + ' / 叠 ' + m.overlap + ' / 埋 ' + m.buried;
if (process.env.TW6A_DEBUG) {   /* 调试开关: 逐面转储一个场景(ASCII, 可直出控制台) */
  const cells = mkCells(JSON.parse(process.env.TW6A_DEBUG));
  const an = analyze(cells, 16);
  for (const fc of an.faces) console.log(JSON.stringify({a: fc.a, s: fc.s, kind: fc.kind, cell: fc.cell, nb: fc.nb, interior: fc.interior, nPix: fc.keys.length, nB: fc.nBoundary}));
  for (const r of RULES) console.log(r + ' ' + JSON.stringify(applyRule(an, r)));
  process.exit(0);
}

/* ================= 主流程 ================= */
out('# T-W6a 剔面规则 · 探针输出(丢弃式 · 纯几何光栅化 · 不是渲染实测)');
out('# 基线: ' + ROOT + ' @ ' + sha + ' · A 段只读装载 js/config.js + js/mesh-core.js · ' + new Date().toISOString());
out('# 像素口径: 每面 16×16 像素(1 px = 1/16 格)光栅化, 取像素中心; B 段另以 32×32 复核。');
out('# 五条规则: ' + RULES.map((r) => RULENAME[r]).join(' / '));
out('# 读数: 漏 = 恰一侧有实体而该侧无面(可见黑面) · 同侧重 = 恰一侧有实体而该侧面数 > 1(可见闪面) · 叠 = 两侧都有实体且两侧各出面(贴合面互绘, 被两侧实体自身遮住, 外部不可见 —— 推论, 未渲染实测) · 埋 = 两侧都有实体而画了面(隐藏面, 无害)');

/* ---------- A 段: R1 vs 真 MeshCore.meshChunk(整块 + 玻璃) ---------- */
head('A 自检 · R1 在「整块 + 玻璃」场景与真 meshChunk 面集逐一比对');
let ctx = null;
try {
  ctx = vm.createContext({console: quiet});
  for (const f of ['js/config.js', 'js/mesh-core.js']) vm.runInContext(read(f), ctx, {filename: f});
} catch (e) { crashed++; out('【装具炸】mesh-core.js 装载失败: ' + (e && e.message ? e.message : e)); }
function realFaces(cells) {
  /* pack: 16×16 内部 + 边界圈(18×18), bx=bz=-1 ⇒ 局部 (lx,lz) = (x+1, z+1); test/mesh-core.test.js 同构 */
  const w = 18; const d = 18; const h = 48; const arr = new Uint8Array(w * d * h); let yMax = 0;
  for (const [k, kind] of cells) {
    const c = k.split(',').map(Number);
    arr[(c[1] * d + (c[2] + 1)) * w + (c[0] + 1)] = kind === 'full' ? 3 : 18;
    if (c[1] > yMax) yMax = c[1];
  }
  ctx.__pack = {cells: arr, w, d, h, border: 1, bx: -1, bz: -1, yMax};
  const r = vm.runInContext('MeshCore.meshChunk(globalThis.__pack, {hashRand: () => 0.5, tntTiles: 4})', ctx);
  const set = new Set();
  if (r.solid) {
    const P = r.solid.positions; const Nn = r.solid.normals;
    for (let i = 0; i < P.length / 3; i += 4) {
      const cx = (P[i * 3] + P[(i + 1) * 3] + P[(i + 2) * 3] + P[(i + 3) * 3]) / 4;
      const cy = (P[i * 3 + 1] + P[(i + 1) * 3 + 1] + P[(i + 2) * 3 + 1] + P[(i + 3) * 3 + 1]) / 4;
      const cz = (P[i * 3 + 2] + P[(i + 1) * 3 + 2] + P[(i + 2) * 3 + 2] + P[(i + 3) * 3 + 2]) / 4;
      const nx = Nn[i * 3]; const ny = Nn[i * 3 + 1]; const nz = Nn[i * 3 + 2];
      const f = DIRS.findIndex((dd) => dd[0] === nx && dd[1] === ny && dd[2] === nz);
      set.add(key(Math.floor(cx - 0.5 * nx), Math.floor(cy - 0.5 * ny), Math.floor(cz - 0.5 * nz)) + '|' + f);
    }
  }
  return set;
}
function protoFaces(cells) {   /* R1(整面发射)对整块面发射的面集 */
  const an = analyze(cells, 16); const set = new Set();
  for (const fc of an.faces) if (fc.kind === 'full' && fc.nBoundary > 0) set.add(fc.cell + '|' + ((fc.a << 1) | (fc.s > 0 ? 1 : 0)));
  return set;
}
if (ctx) {
  let seed = 20261128;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const scenes = [];
  scenes.push(['单块', mkCells([[0, 0, 0, 'full']])]);
  const cube = []; for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) for (let z = 0; z < 2; z++) cube.push([x, y, z, 'full']);
  scenes.push(['2×2×2 实心', mkCells(cube)]);
  const hollow = []; for (let x = 0; x < 5; x++) for (let y = 0; y < 4; y++) for (let z = 0; z < 5; z++) if (x === 0 || x === 4 || y === 0 || y === 3 || z === 0 || z === 4) hollow.push([x, y, z, 'full']);
  scenes.push(['5×4×5 空心盒', mkCells(hollow)]);
  scenes.push(['整块台阶(三级)', mkCells([[0, 0, 0, 'full'], [1, 0, 0, 'full'], [1, 1, 0, 'full'], [2, 0, 0, 'full'], [2, 1, 0, 'full'], [2, 2, 0, 'full']])]);
  const chk = []; for (let x = 0; x < 6; x++) for (let y = 0; y < 6; y++) for (let z = 0; z < 3; z++) if ((x + y + z) % 2 === 0) chk.push([x, y, z, 'full']);
  scenes.push(['棋盘格', mkCells(chk)]);
  scenes.push(['整块 + 玻璃贴面', mkCells([[0, 0, 0, 'full'], [1, 0, 0, 'full'], [2, 0, 0, 'glass'], [2, 1, 0, 'glass'], [0, 1, 0, 'glass']])]);
  for (let s = 0; s < 12; s++) {
    const list = [];
    for (let x = 0; x < 8; x++) for (let y = 0; y < 6; y++) for (let z = 0; z < 8; z++) {
      const q = rnd();
      if (q < 0.35) list.push([x, y, z, 'full']); else if (q < 0.45) list.push([x, y, z, 'glass']);
    }
    scenes.push(['随机 ' + (s + 1) + '(' + list.length + ' 块)', mkCells(list)]);
  }
  const rows = []; let total = 0; let bad = 0; let cmp = 0; let aCrash = 0;
  for (const sc of scenes) {
    try {
      const a = realFaces(sc[1]); const b = protoFaces(sc[1]);
      let onlyReal = 0; let onlyProto = 0;
      for (const k of a) if (!b.has(k)) onlyReal++;
      for (const k of b) if (!a.has(k)) onlyProto++;
      total++; cmp += a.size;
      if (onlyReal || onlyProto) { bad++; rows.push([sc[0], a.size, b.size, '✗ 只真有 ' + onlyReal + ' / 只原型有 ' + onlyProto]); }
      else rows.push([sc[0], a.size, b.size, '逐一相同']);
    } catch (e) { crashed++; aCrash++; rows.push([sc[0], '【装具炸】' + (e && e.message ? e.message : e), '', '']); }
  }
  table(['场景', '真 meshChunk 实心通道面数', 'R1 面数', '比对'], rows);
  if (aCrash > 0 || total === 0) out('- ⚠ 自检**未完成**: 装具炸 ' + aCrash + ' 处 —— 不得据此下「逐一相同」结论。');
  else out('- 共 ' + total + ' 个场景 / ' + cmp + ' 张面; 不一致场景 ' + bad + ' 个' +
    (bad === 0 ? ' ⇒ R1 在整块世界上与真网格器面集逐一相同(是现状规则的严格推广)。' : ' ⚠ 自检不过。'));
}

/* ---------- B 段: 邻居对穷举 ---------- */
head('B 穷举 · 形状 × 邻居 × 六向(432 种): 五条规则逐规则读数');
const KINDS = ['full', 'slab', 'slabTop', 'stE', 'stS', 'stW', 'stN', 'fence'];
const NB = ['air'].concat(KINDS);
function sweep(N) {
  const agg = {}; const ex = {};
  for (const r of RULES) { agg[r] = {scenes: 0, faces: 0, holes: 0, holeScenes: 0, dup: 0, dupScenes: 0, overlap: 0, overlapScenes: 0, buried: 0}; ex[r] = []; }
  for (const A of KINDS) for (const B of NB) for (let f = 0; f < 6; f++) {
    const cells = mkCells([[0, 0, 0, A]].concat(B === 'air' ? [] : [[DIRS[f][0], DIRS[f][1], DIRS[f][2], B]]));
    const an = analyze(cells, N);
    const label = NAME[A] + ' ←' + DIRNAME[f] + '← ' + NAME[B];
    for (const r of RULES) {
      const m = applyRule(an, r); const g = agg[r];
      g.scenes++; g.faces += m.faces; g.holes += m.holes; g.dup += m.dup; g.overlap += m.overlap; g.buried += m.buried;
      if (m.holes) { g.holeScenes++; if (ex[r].length < 3) ex[r].push(label + '(漏 ' + m.holes + ')'); }
      if (m.dup) g.dupScenes++;
      if (m.overlap) g.overlapScenes++;
    }
  }
  return {agg, ex};
}
try {
  const s16 = sweep(16); const s32 = sweep(32);
  out(''); out('B-1 可见失败(漏面 = 黑面; 同侧重面 = 可见闪面):');
  const rows = [];
  for (const r of RULES) rows.push([RULENAME[r], s16.agg[r].holeScenes, s16.agg[r].holes, s16.agg[r].dupScenes, s16.agg[r].dup,
    s32.agg[r].holeScenes, s32.agg[r].holes, s32.agg[r].dupScenes, s32.agg[r].dup]);
  table(['规则', '16×16: 有漏面的场景', '16×16: 漏面像素', '16×16: 有同侧重的场景', '16×16: 同侧重面', '32×32: 有漏面的场景', '32×32: 漏面像素', '32×32: 有同侧重的场景', '32×32: 同侧重面'], rows);
  for (const r of RULES) out('- ' + RULENAME[r] + ' 漏面样例: ' + (s16.ex[r].join(' · ') || '无'));
  out(''); out('B-2 隐藏面(叠 = 两侧皆实体且两侧各出面; 埋 = 两侧皆实体而画了面; 都从外部不可见, 只是浪费)与 432 场景总面数:');
  const rows2 = [];
  for (const r of RULES) rows2.push([RULENAME[r], s16.agg[r].faces, s16.agg[r].overlapScenes, s16.agg[r].overlap, s16.agg[r].buried, s32.agg[r].faces, s32.agg[r].overlap]);
  table(['规则', '16×16: 432 场景总面数', '有叠的场景', '叠像素', '埋像素', '32×32: 总面数', '32×32: 叠像素'], rows2);
} catch (e) { crashed++; out('【装具炸】' + (e && e.stack ? e.stack : e)); }

/* ---------- B2: 逐件露出面数, 对表 PERF-D ---------- */
head('B2 逐件露出面数(方括号内 = U1 表 PERF-D 稿面数)');
try {
  const rows = [];
  const ground = (x, z) => [x, -1, z, 'full'];
  const one = (label, cells, cellKey, perf) => {
    const an = analyze(cells, 16); const mc = applyRule(an, 'R0c'); const m1 = applyRule(an, 'R1'); const m2 = applyRule(an, 'R2');
    rows.push([label, mc.byCell[cellKey] || 0, m1.byCell[cellKey] || 0, m2.byCell[cellKey] || 0, perf,
      (mc.holes + m1.holes + m2.holes) + ' / ' + (mc.dup + m1.dup + m2.dup), mc.overlap + ' / ' + m1.overlap + ' / ' + m2.overlap]);
  };
  one('下半砖·贴地孤件', mkCells([[0, 0, 0, 'slab'], ground(0, 0)]), key(0, 0, 0), '5');
  one('下半砖·悬空孤件', mkCells([[0, 0, 0, 'slab']]), key(0, 0, 0), '6');
  one('上半砖·孤件', mkCells([[0, 0, 0, 'slabTop']]), key(0, 0, 0), '6');
  for (const k of ['stE', 'stS', 'stW', 'stN']) one('楼梯·' + NAME[k].slice(3) + '·贴地孤件', mkCells([[0, 0, 0, k], ground(0, 0)]), key(0, 0, 0), '10');
  one('叠成整块·若画成两个半砖盒(贴地)', mkCells([[0, 0, 0, 'stack2'], ground(0, 0)]), key(0, 0, 0), '—(整块 5)');
  one('整块·贴地孤块(参照)', mkCells([[0, 0, 0, 'full'], ground(0, 0)]), key(0, 0, 0), '5');
  const pat = [['孤柱(无连接)', [], '5'], ['端头(1 个连接)', ['S'], '15'], ['直线(2 个连接)', ['N', 'S'], '25'], ['拐角(2 个连接)', ['S', 'E'], '25'],
    ['丁字(3 个连接)', ['N', 'S', 'E'], '35'], ['十字(4 个连接)', ['N', 'S', 'E', 'W'], '45']];
  const off = {N: [0, 0, -1], S: [0, 0, 1], E: [1, 0, 0], W: [-1, 0, 0]};
  for (const p of pat) {
    const list = [[0, 0, 0, 'fence'], ground(0, 0)];
    for (const d of p[1]) { list.push([off[d][0], off[d][1], off[d][2], 'fence']); list.push(ground(off[d][0], off[d][2])); }
    one('栅栏·' + p[0] + '(踏在整块地面上)', mkCells(list), key(0, 0, 0), p[2]);
  }
  const corner = [[0, 0, 0, 'fence'], ground(0, 0), [1, 0, 0, 'fence'], ground(1, 0), [0, 0, 1, 'full'], [0, 1, 1, 'full']];
  one('栅栏·连 1 栅栏 + 1 原木柱(畜栏角, 档端贴柱面)', mkCells(corner), key(0, 0, 0), '—');
  const onStair = [[0, 1, 0, 'fence'], [0, 0, 0, 'stE']];
  one('栅栏·骑在楼梯高低两级交界上(柱底半边悬空)', mkCells(onStair), key(0, 1, 0), '—');
  table(['件 / 形态', 'R0c 连锁5全句(面数)', 'R1 整面发射(面数)', 'R2 拆矩形(矩形数)', 'PERF-D', '漏 / 同侧重(三规则合计)', '叠像素(R0c / R1 / R2; 隐藏)'], rows);
  out('- 读法: 横档内端在柱里不绘。外端面: 按覆盖判据(R1 / R2)恒被邻件盖住(另一根横档或实心柱) ⇒ 不绘 ⇒ 每道档 4 面;');
  out('  按连锁 5 全句(R0c)只剔「贴着实心整块」的格边面 —— 外端面贴的是邻格细件横档时不算 ⇒ 不剔 ⇒ 每道档 5 面(= PERF-D 稿的数), 贴着实心柱的那道才剔。');
  out('- R2 下栅栏柱的侧面因横档插入留下缺口, 要拆成多张矩形(贪心按行合并: 被南北向横档挖缺拆 5 张、被东西向横档挖缺拆 7 张 —— 行向不利所致, 手算最优 5 张; 拆法与朝向相关, R2 栏只作量级)。');
} catch (e) { crashed++; out('【装具炸】' + (e && e.stack ? e.stack : e)); }

/* ---------- C 段: 规格场景(表 HUT-D / PEN-D 折算) ---------- */
head('C 规格场景: 五条规则的漏面 / 同侧重 / 叠 / 埋');
try {
  const gnd = (x0, x1, z0, z1, y) => { const l = []; for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) l.push([x, y, z, 'full']); return l; };
  const scenes = [
    ['檐板直段(东檐: 内贴屋顶块, 南北接相邻檐板, 外侧与下方是空)', [[0, 0, 0, 'full'], [1, 0, 0, 'slab'], [1, 0, -1, 'slab'], [1, 0, 1, 'slab']], key(1, 0, 0), '直段 3'],
    ['檐板角格(东南角: 西、北两面接檐板, 外侧两面与下方是空)', [[0, 0, 0, 'full'], [1, 0, 1, 'slab'], [0, 0, 1, 'slab'], [1, 0, 0, 'slab']], key(1, 0, 1), '角格 4'],
    ['窗台(上半砖: 西贴墙, 正下方隔半格是路径圆石)', [[0, 0, 0, 'full'], [1, 0, 0, 'slabTop'], [1, -1, 0, 'full']], key(1, 0, 0), '5'],
    ['畜栏角(原木柱 2 高 + 两侧各一段栅栏)', [[0, 0, 0, 'full'], [0, 1, 0, 'full'], [1, 0, 0, 'fence'], [2, 0, 0, 'fence'], [0, 0, 1, 'fence'], [0, 0, 2, 'fence']].concat(gnd(-1, 3, -1, 3, -1)), key(1, 0, 0), '2 连接 25'],
    ['三级楼梯(每级高台阶朝东, 下方整块垫实)', [[0, 0, 0, 'stE'], [1, 0, 0, 'full'], [1, 1, 0, 'stE'], [2, 0, 0, 'full'], [2, 1, 0, 'full'], [2, 2, 0, 'stE']].concat(gnd(-1, 3, -1, 1, -1)), null, ''],
    ['半砖挨着整块(地面)', [[0, 0, 0, 'slab'], [1, 0, 0, 'full']].concat(gnd(-1, 2, -1, 1, -1)), null, ''],
    ['半砖上方隔半格有整块', [[0, 0, 0, 'slab'], [0, 1, 0, 'full']], null, ''],
    ['上半砖顶上压着整块', [[0, 0, 0, 'slabTop'], [0, 1, 0, 'full']], null, ''],
    ['楼梯高台阶贴整块', [[0, 0, 0, 'stE'], [1, 0, 0, 'full']].concat(gnd(-1, 2, -1, 1, -1)), null, ''],
    ['两枚楼梯并排(高台阶朝下一枚的低级)', [[0, 0, 0, 'stE'], [1, 0, 0, 'stE']].concat(gnd(-1, 2, -1, 1, -1)), null, ''],
    ['下半砖 + 上半砖同格画成两盒(旁有整块)', [[0, 0, 0, 'stack2'], [1, 0, 0, 'full']].concat(gnd(-1, 1, -1, 1, -1)), key(0, 0, 0), '整块 5'],
    ['栅栏挨着半砖 / 楼梯(不连, 只有孤柱)', [[0, 0, 0, 'fence'], [1, 0, 0, 'slab'], [-1, 0, 0, 'stE']].concat(gnd(-1, 1, -1, 1, -1)), null, ''],
  ];
  const rows = []; const detail = [];
  for (const sc of scenes) {
    const cells = mkCells(sc[1]); const an = analyze(cells, 16);
    const m = {}; for (const r of RULES) m[r] = applyRule(an, r);
    rows.push([sc[0]].concat(RULES.map((r) => mstr(m[r]))));
    const focus = sc[2] ? ('· 关注格: R1 ' + (m.R1.byCell[sc[2]] || 0) + ' 面 / R2 ' + (m.R2.byCell[sc[2]] || 0) + ' 张' + (sc[3] ? '〔PERF-D ' + sc[3] + '〕' : '')) : '';
    detail.push([sc[0], m.R1.faces, m.R2.faces, Object.keys(m.R1.byKind).map((k) => NAME[k] + ' ' + m.R1.byKind[k]).join(' · ') + focus]);
  }
  table(['场景'].concat(RULES.map((r) => RULENAME[r])), rows);
  out('');
  table(['场景', 'R1 面数', 'R2 矩形数', 'R1 逐类面数 / 关注格对表 PERF-D'], detail);
} catch (e) { crashed++; out('【装具炸】' + (e && e.stack ? e.stack : e)); }

out('');
out('# 收尾: 装具炸 ' + crashed + ' 处。口径重申: 几何/拓扑读数(面数、漏面、共面重叠), 不含取光、贴图、顶点数与实测开销。');
const text = L.join('\n') + '\n';
if (OUT) { fs.mkdirSync(path.dirname(OUT), {recursive: true}); fs.writeFileSync(OUT, text, 'utf8'); }
process.stdout.write(text);
process.exitCode = crashed ? 1 : 0;
