'use strict';
/* D3 新怪造型离线渲染(世界森林重制 A2 交付物; 瞬态工件, 不入库)。
   零依赖: Node 内建 zlib + 手写 PNG; 几何/UV 走 MobLookKit.slotGeoOf 本尊
   (只给一份忠实 THREE.BoxGeometry 桩: 位置+法向同步旋转), 与引擎同一套
   盒几何/UV 铺展/+Z 镜像代码路径 → 渲的是引擎会画的东西(正交软光栅 + 最近邻纹素,
   Lambert 打光; 步态姿态按 mobs.js gait 静止相位: 僵尸一家双臂前伸 −1.45)。
   用法: node render-mobs-d3.cjs <仓库根> [输出 png 路径]
   版面: 列 = zombie 正/侧 · sleepy_zombie 正/侧 · creaking 正/侧 · thornling 正/侧
         (基座怪并列看族相与体格); 行 = 3 格外(14 px/模型像素, 1024p·70° 实算 ≈15) ·
         8 格外(≈5.3) · 16 格外(≈2.6); 橙线 = MOB_TYPES.h 命中柱高, 灰线 = 0.5 格刻度。
   同时 stdout 打印部件表(槽/盒尺寸/原点/旋转/UV 区/面心色)。 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');

const ROOT = process.argv[2] || process.cwd();
const OUT = process.argv[3] || path.join(__dirname, 'mobs-d3.png');
const ZOOM = process.argv[4] === 'zoom'; /* 只画两只新怪, 28 px/模型像素近观; argv[5] 可按怪名过滤 */
const ONLY = process.argv[5] || null;

/* ---- 载入 kit + 全部造型声明(test/mob-look.test.js 同款 vm 共享词法环境) ---- */
const MobLookKit = require(path.join(ROOT, 'js', 'mob-look-kit.js'));
const {MOB_TYPES} = require(path.join(ROOT, 'js', 'mob-registry.js'));
{
  const ctx = vm.createContext({MobLookKit});
  const dir = path.join(ROOT, 'js', 'mob-look');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js')).sort()) {
    vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, {filename: f});
  }
}

/* ---- 忠实 THREE 桩: 只到 slotGeo 需要的形状(BoxGeometry 位置+法向同步旋转) ---- */
const rotX = (x, y, z, a) => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
const rotY = (x, y, z, a) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];
const rotZ = (x, y, z, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];
class BoxGeometry {
  constructor(w, h, d) {
    const pos = []; const nor = []; const idx = [];
    const faces = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    const hw = w / 2; const hh = h / 2; const hd = d / 2;
    const half = (t) => Math.abs(t[0]) * hw + Math.abs(t[1]) * hh + Math.abs(t[2]) * hd;
    let n = 0;
    for (const [nx, ny, nz] of faces) {
      const u = nx !== 0 ? [0, -1, 0] : [1, 0, 0];
      const v = nx !== 0 ? [0, 0, 1] : (ny !== 0 ? [0, 0, 1] : [0, -1, 0]);
      const hu = half(u); const hv = half(v);
      const c = [nx * hw, ny * hh, nz * hd];
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        pos.push(c[0] + a * u[0] * hu + b * v[0] * hv, c[1] + a * u[1] * hu + b * v[1] * hv,
            c[2] + a * u[2] * hu + b * v[2] * hv);
        nor.push(nx, ny, nz);
      }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
    }
    this._pos = pos; this._nor = nor;
    this.index = {count: idx.length, getX: (i) => idx[i]};
    this._bind();
  }
  _bind() {
    const pos = this._pos; const nor = this._nor;
    this.attributes = {
      position: {count: pos.length / 3, getX: (i) => pos[i * 3], getY: (i) => pos[i * 3 + 1], getZ: (i) => pos[i * 3 + 2]},
      normal: {count: nor.length / 3, getX: (i) => nor[i * 3], getY: (i) => nor[i * 3 + 1], getZ: (i) => nor[i * 3 + 2]},
    };
  }
  _map(fn) {
    const p = []; const q = [];
    for (let i = 0; i < this._pos.length / 3; i++) {
      const a = fn(this._pos[i * 3], this._pos[i * 3 + 1], this._pos[i * 3 + 2]);
      const b = fn(this._nor[i * 3], this._nor[i * 3 + 1], this._nor[i * 3 + 2]);
      p.push(a[0], a[1], a[2]); q.push(b[0], b[1], b[2]);
    }
    this._pos = p; this._nor = q; this._bind();
  }
  rotateX(a) { this._map((x, y, z) => rotX(x, y, z, a)); return this; }
  rotateY(a) { this._map((x, y, z) => rotY(x, y, z, a)); return this; }
  rotateZ(a) { this._map((x, y, z) => rotZ(x, y, z, a)); return this; }
  translate(tx, ty, tz) { this._map((x, y, z) => [x + tx, y + ty, z + tz]); return this; }
  dispose() {}
}
class BufferGeometry {
  setAttribute(k, v) { this[k] = v; }
  setIndex(i) { this.index = i; }
}
global.THREE = {BoxGeometry, BufferGeometry, Float32BufferAttribute: Float32Array};

/* ---- 部件表 + 世界空间三角形收集(槽几何 → 姿态旋转 → 平移到枢轴) ---- */
const TYPES = ['zombie', 'sleepy_zombie', 'creaking', 'thornling'];
const POSE = {zombie: {armL: -1.45, armR: -1.45}, sleepy_zombie: {armL: -1.45, armR: -1.45},
  creaking: {}, thornling: {}};
function worldTris(type) {
  const rig = MobLookKit.rig(type);
  const tex = MobLookKit.textureBuffer(type);
  const R = MobLookKit.regions(type);
  const out = {verts: [], faces: [], tex, rows: []};
  for (const name of Object.keys(rig.slots)) {
    const slot = rig.slots[name];
    const geo = MobLookKit.slotGeoOf(type, slot);
    const ang = POSE[type][slot.poseKey || name] || 0;
    const ax = slot.axis === 'z' ? 'z' : 'x';
    const rot = ax === 'x' ? rotX : rotZ;
    const P = geo.position; const N = geo.normal; const UV = geo.uv; const I = geo.index;
    const base = out.verts.length;
    for (let i = 0; i < P.length / 3; i++) {
      const p = rot(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], ang);
      const n = rot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2], ang);
      out.verts.push({p: [p[0] + slot.joint[0], p[1] + slot.joint[1], p[2] + slot.joint[2]], n, u: UV[i * 2], v: UV[i * 2 + 1]});
    }
    for (let i = 0; i < I.length; i += 3) out.faces.push([base + I[i], base + I[i + 1], base + I[i + 2]]);
    /* 部件表行: 每盒六面面心色 */
    slot.cubes.forEach((c, ci) => {
      const key = name + (ci ? ci + 1 : '');
      const colors = {};
      for (const f of ['front', 'back', 'left', 'right', 'top', 'bottom']) {
        const r = R[key][f];
        const x = r[0] + Math.floor(r[2] / 2); const y = r[1] + Math.floor(r[3] / 2);
        const o = (y * tex.w + x) * 4;
        colors[f] = '#' + [tex.buf[o], tex.buf[o + 1], tex.buf[o + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
      }
      const rotDesc = [c.rx ? 'rx' : '', c.ry ? 'ry' : '', c.rz ? 'rz' : ''].filter(Boolean)
          .map((k) => k + '=' + c[k].toFixed(2)).join(' ');
      out.rows.push({slot: name, cube: ci, size: c.size.join('×'), origin: c.origin.join(','), rot: rotDesc || '-',
        uv: c.uv.join(','), colors, inflate: c.inflate || 0});
    });
  }
  return out;
}
const WORLD = {};
for (const t of TYPES) WORLD[t] = worldTris(t);

/* ---- 画布 + 软光栅 ---- */
const MARGIN = 300; const CW = 336; const CH = 582; /* 近观行: 1.5 格宽 × 2.6 格高(S=224 px/格) */
const ROWS = ZOOM ? [{s: 448, h: 1165, label: 'ZOOM 28 PX/MODEL-PX (2 BLOCKS AWAY)'}] :
  [{s: 224, h: CH, label: '3 BLOCKS AWAY  14 PX/MODEL-PX  (REAL ≈15 @1024P/70°)'},
    {s: 84, h: 218, label: '8 BLOCKS AWAY  ≈5.3 PX/MODEL-PX'},
    {s: 42, h: 109, label: '16 BLOCKS AWAY  ≈2.6 PX/MODEL-PX'}];
const GAP = 10;
const COLS = ZOOM ? 4 : 8;
const W = MARGIN + COLS * CW; const H = ROWS.reduce((a, r) => a + r.h + GAP, GAP);
const img = new Uint8Array(W * H * 4);
const put = (x, y, c) => {
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 4; img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2]; img[o + 3] = 255;
};
for (let i = 0; i < W * H; i++) { img[i * 4] = 232; img[i * 4 + 1] = 236; img[i * 4 + 2] = 242; img[i * 4 + 3] = 255; }
const SKY = [232, 236, 242]; const GROUND = [108, 162, 86]; const GROUND2 = [92, 142, 74];
const GRID = [196, 204, 212]; const HLINE = [236, 150, 58]; const INK = [40, 44, 52];

const VIEWS = {
  front: {d: [0, 0, -1], r: [1, 0, 0], up: [0, 1, 0]},
  side: {d: [1, 0, 0], r: [0, 0, 1], up: [0, 1, 0]},
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };

function renderCell(type, view, s, cellH, x0, y0, cellW) {
  const V = VIEWS[view];
  const L = norm([-V.d[0] * 0.8 + V.up[0] * 0.55 + V.r[0] * 0.3, -V.d[1] * 0.8 + V.up[1] * 0.55 + V.r[1] * 0.3,
    -V.d[2] * 0.8 + V.up[2] * 0.55 + V.r[2] * 0.3]);
  const cx = x0 + cellW / 2; /* 地面线 y=0 落在格底上方 0.3 格 */
  const gy = y0 + cellH - 0.3 * s;
  const sx = (p) => cx + dot(p, V.r) * s; const sy = (p) => gy - dot(p, V.up) * s; const sz = (p) => dot(p, V.d);
  /* 背景: 天空 + 地面(上沿一道亮草) + 0.5 格刻度 + h 命中柱线 */
  for (let y = Math.max(0, y0 | 0); y < Math.min(H, y0 + cellH); y++) {
    const wy = (gy - y) / s;
    const c = wy < 0 ? (wy > -0.12 ? GROUND : GROUND2) : SKY;
    for (let x = x0; x < x0 + cellW; x++) put(x, y, c);
  }
  for (const hgt of [0.5, 1.0, 1.5, 2.0, 2.5]) {
    const y = Math.round(gy - hgt * s);
    if (y < y0 || y >= y0 + cellH) continue;
    for (let x = x0; x < x0 + cellW; x++) if (((x - x0) % 6) < 3) put(x, y, GRID);
  }
  const hy = Math.round(gy - MOB_TYPES[type].h * s);
  if (hy >= y0 && hy < y0 + cellH) for (let x = x0; x < x0 + cellW; x++) put(x, hy, HLINE);
  /* 光栅 */
  const w = WORLD[type]; const tex = w.tex;
  const zb = new Float32Array(cellW * cellH).fill(Infinity);
  const zAt = (x, y) => zb[(y - y0) * cellW + (x - x0)];
  const verts = w.verts;
  for (const f of w.faces) {
    const [a, b, c] = f.map((i) => verts[i]);
    const ax = sx(a.p); const ay = sy(a.p); const bx = sx(b.p); const by = sy(b.p); const cx2 = sx(c.p); const cy2 = sy(c.p);
    const minX = Math.max(x0, Math.floor(Math.min(ax, bx, cx2))); const maxX = Math.min(x0 + cellW - 1, Math.ceil(Math.max(ax, bx, cx2)));
    const minY = Math.max(y0, Math.floor(Math.min(ay, by, cy2))); const maxY = Math.min(y0 + cellH - 1, Math.ceil(Math.max(ay, by, cy2)));
    const area = (bx - ax) * (cy2 - ay) - (cx2 - ax) * (by - ay);
    if (Math.abs(area) < 1e-9) continue;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5; const py = y + 0.5;
        const w0 = ((bx - px) * (cy2 - py) - (cx2 - px) * (by - py)) / area;
        const w1 = ((cx2 - px) * (ay - py) - (ax - px) * (cy2 - py)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
        const z = w0 * sz(a.p) + w1 * sz(b.p) + w2 * sz(c.p);
        if (z >= zAt(x, y)) continue;
        const u = w0 * a.u + w1 * b.u + w2 * c.u; const v = w0 * a.v + w1 * b.v + w2 * c.v;
        const tx = Math.min(tex.w - 1, Math.max(0, Math.floor(u * tex.w)));
        const ty = Math.min(tex.h - 1, Math.max(0, Math.floor((1 - v) * tex.h)));
        const o = (ty * tex.w + tx) * 4;
        if (tex.buf[o + 3] !== 255) continue;
        const n = [w0 * a.n[0] + w1 * b.n[0] + w2 * c.n[0], w0 * a.n[1] + w1 * b.n[1] + w2 * c.n[1], w0 * a.n[2] + w1 * b.n[2] + w2 * c.n[2]];
        const lam = Math.max(0, dot(norm(n), L));
        const k = 0.6 + 0.4 * lam;
        zb[(y - y0) * cellW + (x - x0)] = z;
        put(x, y, [tex.buf[o] * k, tex.buf[o + 1] * k, tex.buf[o + 2] * k]);
      }
    }
  }
  return gy;
}

/* ---- 3×5 像素字(标签用) ---- */
const FONT = {
  A: [2, 5, 7, 5, 5], B: [6, 5, 6, 5, 6], C: [3, 4, 4, 4, 3], D: [6, 5, 5, 5, 6], E: [7, 4, 6, 4, 7],
  F: [7, 4, 6, 4, 4], G: [3, 4, 5, 5, 3], H: [5, 5, 7, 5, 5], I: [7, 2, 2, 2, 7], J: [1, 1, 1, 5, 2],
  K: [5, 5, 6, 5, 5], L: [4, 4, 4, 4, 7], M: [5, 7, 7, 5, 5], N: [7, 5, 5, 5, 5], O: [2, 5, 5, 5, 2],
  P: [6, 5, 6, 4, 4], Q: [2, 5, 5, 2, 1], R: [6, 5, 6, 6, 5], S: [3, 4, 2, 1, 6], T: [7, 2, 2, 2, 2],
  U: [5, 5, 5, 5, 7], V: [5, 5, 5, 5, 2], W: [5, 5, 7, 7, 5], X: [5, 5, 2, 5, 5], Y: [5, 5, 2, 2, 2],
  Z: [7, 1, 2, 4, 7], '0': [7, 5, 5, 5, 7], '1': [2, 6, 2, 2, 7], '2': [7, 1, 7, 4, 7], '3': [7, 1, 3, 1, 7],
  '4': [5, 5, 7, 1, 1], '5': [7, 4, 7, 1, 7], '6': [7, 4, 7, 5, 7], '7': [7, 1, 1, 2, 2], '8': [7, 5, 7, 5, 7],
  '9': [7, 5, 7, 1, 7], '_': [0, 0, 0, 0, 7], '.': [0, 0, 0, 0, 2], '=': [0, 7, 0, 7, 0], '-': [0, 0, 7, 0, 0],
  ':': [0, 2, 0, 2, 0], '/': [1, 1, 2, 4, 4], '+': [0, 2, 7, 2, 0], ' ': [0, 0, 0, 0, 0], '(': [1, 2, 2, 2, 1],
  ')': [4, 2, 2, 2, 4], '°': [2, 5, 0, 0, 0], '×': [0, 5, 2, 5, 0], ',': [0, 0, 0, 2, 4],
};
function text(str, x, y, sc, c) {
  let cx = x;
  for (const raw of str.toUpperCase()) {
    const g = FONT[raw] || FONT['?'] || [0, 5, 0, 5, 0];
    for (let r = 0; r < 5; r++) {
      for (let col = 0; col < 3; col++) {
        if ((g[r] >> (2 - col)) & 1) {
          for (let dy = 0; dy < sc; dy++) for (let dx = 0; dx < sc; dx++) put(cx + col * sc + dx, y + r * sc + dy, c);
        }
      }
    }
    cx += 4 * sc;
  }
  return cx;
}
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/* ---- 排版 ---- */
const CELLS_ALL = [['zombie', 'front'], ['zombie', 'side'], ['sleepy_zombie', 'front'], ['sleepy_zombie', 'side'],
  ['creaking', 'front'], ['creaking', 'side'], ['thornling', 'front'], ['thornling', 'side']];
const CELLS = (ZOOM ? [['sleepy_zombie', 'front'], ['sleepy_zombie', 'side'], ['thornling', 'front'], ['thornling', 'side']] : CELLS_ALL)
    .filter(([t]) => !ONLY || t === ONLY);
const stats = {};
let y = GAP;
for (const row of ROWS) {
  const cw = Math.round(1.5 * row.s); const ch = row.h;
  const x0all = MARGIN + Math.round((COLS * CW - CELLS.length * cw) / 2);
  text(row.label, 14, y + 8, 2, INK);
  text('ORANGE = MOB_TYPES.H  GREY DASHES = 0.5 BLOCK', 14, y + 30, 1, [90, 96, 108]);
  text('SIDE VIEW: MOB FACES RIGHT (+Z)', 14, y + 42, 1, [90, 96, 108]);
  CELLS.forEach(([type, view], i) => {
    const x0 = x0all + i * cw;
    for (let yy = y; yy < y + ch; yy++) { put(x0 - 1, yy, GRID); }
    renderCell(type, view, row.s, ch, x0, y, cw);
    if (row.s >= 84) {
      const name = type.toUpperCase() + ' ' + view.toUpperCase();
      text(name, x0 + 6, y + ch - 0.3 * row.s + 6, row.s >= 224 ? 3 : 1, [248, 250, 252]);
    }
  });
  y += ch + GAP;
}
text('MOBS-D3  SLEEPY_ZOMBIE / THORNLING  -  OFFLINE RENDER VIA MOBLOOKKIT.SLOTGEOOF  (NEAREST TEXEL, LAMBERT)', 14, H - 18, 1, [90, 96, 108]);

/* ---- 部件表(stdout + md) + 视觉高统计 ---- */
let md = '# D3 新怪造型部件表(render-mobs-d3.cjs 自动生成)\n\n';
for (const t of TYPES) {
  const w = WORLD[t];
  let minY = Infinity; let maxY = -Infinity; let minX = Infinity; let maxX = -Infinity; let minZ = Infinity; let maxZ = -Infinity;
  for (const v of w.verts) {
    minY = Math.min(minY, v.p[1]); maxY = Math.max(maxY, v.p[1]);
    minX = Math.min(minX, v.p[0]); maxX = Math.max(maxX, v.p[0]);
    minZ = Math.min(minZ, v.p[2]); maxZ = Math.max(maxZ, v.p[2]);
  }
  stats[t] = {h: (maxY - minY).toFixed(3), w: (maxX - minX).toFixed(3), d: (maxZ - minZ).toFixed(3)};
  md += '## ' + t + ' — 视觉高 ' + (maxY - minY).toFixed(3) + ' 格 · 宽 ' + (maxX - minX).toFixed(3) +
      ' · 厚 ' + (maxZ - minZ).toFixed(3) + '(MOB_TYPES h ' + MOB_TYPES[t].h + ' / hitR ' + MOB_TYPES[t].hitR + ')\n\n';
  md += '| 槽 | 盒 | 尺寸(px) | 原点 | 旋转 | UV | front | back | left | right | top | bottom |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n';
  for (const r of w.rows) {
    md += '| ' + r.slot + ' | #' + r.cube + ' | ' + r.size + (r.inflate ? ' (inf ' + r.inflate + ')' : '') + ' | ' + r.origin +
        ' | ' + r.rot + ' | ' + r.uv + ' | ' + ['front', 'back', 'left', 'right', 'top', 'bottom'].map((f) => r.colors[f]).join(' | ') + ' |\n';
  }
  md += '\n';
}
fs.writeFileSync(OUT.replace(/\.png$/, '') + '-parts.md', md);
console.log(md);

/* ---- PNG 编码(RGBA8, filter 0) ---- */
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
const raw = Buffer.alloc((W * 4 + 1) * H);
for (let yy = 0; yy < H; yy++) {
  raw[yy * (W * 4 + 1)] = 0;
  Buffer.from(img.buffer, yy * W * 4, W * 4).copy(raw, yy * (W * 4 + 1) + 1);
}
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
  chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, {level: 9})), chunk('IEND', Buffer.alloc(0))]);
fs.mkdirSync(path.dirname(OUT), {recursive: true});
fs.writeFileSync(OUT, png);
console.log('PNG ' + OUT + ' ' + W + 'x' + H + ' bytes=' + png.length);
console.log('STATS ' + JSON.stringify(stats));
