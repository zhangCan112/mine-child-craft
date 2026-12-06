'use strict';
/* 松叶贴图格(84) 四叶并排 8 倍放大拼图(世界森林重制 A3 交付物; 瞬态工件, 不入库)。
   零依赖: Node 内建 zlib + 手写 PNG(crc32 / IHDR-IDAT-IEND), 不装包。
   由 make-water-candidates-png.cjs 改出(同 PNG 编码/字模/版面骨架)。
   用法: node make-pine-leaf-png.cjs <仓库根(须含 A3 改动)> [输出 png 路径]
   版面:
     行 1 "xxx 8X": 每格 2×2 贴图铺贴, 8 倍放大 = 256×256; 透明孔洞露画布底色(中性深灰)
     行 2 "xxx 1X": 每格 4×4 贴图铺贴, 原生 1 倍 = 64×64(游戏内实际像素尺度, 判「一眼分开」用)
     四格: T_LEAVES(9 橡叶) · T_PINE_LEAVES(84 松叶, 本票) · 桦叶 79 · T_SNOWY_LEAVES(53 覆雪松)
   控制台同吐: 各格孔洞/深斑/底噪均值 + 84 vs 9/79/53 逐像素 RGB 曼哈顿距离均值
   (全 256 位 | 双方不透明位) + 色板 HSL 推导读数(回执口径, 可复现)。 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');

const ROOT = process.argv[2] || process.cwd();
const OUT = process.argv[3] || path.join(__dirname, 'pine-leaf-candidates.png');

/* ---- 载入图集(与 test/texture-atlas.test.js 同款 vm 装载) ---- */
const ctx = vm.createContext({console});
for (const f of ['config.js', 'shape-core.js', 'texture-atlas.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, {filename: f});
}
const Atlas = vm.runInContext('TextureAtlas', ctx);
const all = Atlas.paintAll();
function tile(idx) { /* 整图抠 16×16 格 → [[r,g,b,a]×16]×16 */
  const c = idx % 16; const r = Math.floor(idx / 16);
  const out = [];
  for (let y = 0; y < 16; y++) {
    const row = [];
    for (let x = 0; x < 16; x++) {
      const o = (((r * 16 + y) * 256) + c * 16 + x) * 4;
      row.push([all.pixels[o], all.pixels[o + 1], all.pixels[o + 2], all.pixels[o + 3]]);
    }
    out.push(row);
  }
  return out;
}
const LEAVES = [
  ['OAK LEAVES 9', 9],
  ['PINE LEAVES 84', 84],
  ['BIRCH LEAF 79', 79],
  ['SNOWY LEAVES 53', 53],
];

/* ---- 读数(回执口径) ---- */
const hex = (a) => '#' + a.map((v) => v.toString(16).toUpperCase().padStart(2, '0')).join('');
function flat(t) { const o = []; for (const row of t) for (const p of row) o.push(p); return o; }
function stats(name, t, base, spot) {
  const px = flat(t);
  let holes = 0; let spots = 0; let noise = 0; const sum = [0, 0, 0]; let maxR = 0;
  for (const p of px) {
    if (p[3] === 0) { holes++; continue; }
    if (p[0] === spot[0] && p[1] === spot[1] && p[2] === spot[2]) spots++;
    else { noise++; for (let c = 0; c < 3; c++) sum[c] += p[c]; }
    if (p[0] > maxR) maxR = p[0];
  }
  return name + ' holes=' + holes + ' spots=' + spots + ' noise=' + noise +
    ' meanRGB=' + sum.map((s) => (s / noise).toFixed(2)) + ' maxR=' + maxR;
}
function manhattan(a, b) {
  let all = 0; let co = 0; let n = 0;
  for (let i = 0; i < 256; i++) {
    const d = Math.abs(a[i][0] - b[i][0]) + Math.abs(a[i][1] - b[i][1]) + Math.abs(a[i][2] - b[i][2]);
    all += d;
    if (a[i][3] === 255 && b[i][3] === 255) { co += d; n++; }
  }
  return {all: (all / 256).toFixed(2), co: (co / n).toFixed(2), nCo: n};
}
function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); const l = (mx + mn) / 2;
  if (mx === mn) return {h: 0, s: 0, l};
  const d = mx - mn; const s = d / (1 - Math.abs(2 * l - 1)); let h;
  if (mx === r) h = 60 * (((g - b) / d) % 6); else if (mx === g) h = 60 * ((b - r) / d + 2); else h = 60 * ((r - g) / d + 4);
  if (h < 0) h += 360;
  return {h, s, l};
}
const hslStr = (x) => 'HSL(' + x.h.toFixed(2) + '\u00B0, ' + (x.s * 100).toFixed(2) + '%, ' + (x.l * 100).toFixed(2) + '%)';
const f3 = (x) => '(' + x.map((v) => v.toFixed(4)).join(', ') + ')';
function hsl2rgb(h, s, l) { /* 推导用精确式(浮点), 只为打印读数 */
  const C = (1 - Math.abs(2 * l - 1)) * s; const hp = h / 60; const X = C * (1 - Math.abs(hp % 2 - 1));
  let r1; let g1; let b1;
  if (hp < 1) { r1 = C; g1 = X; b1 = 0; } else if (hp < 2) { r1 = X; g1 = C; b1 = 0; }
  else if (hp < 3) { r1 = 0; g1 = C; b1 = X; } else if (hp < 4) { r1 = 0; g1 = X; b1 = C; }
  else if (hp < 5) { r1 = X; g1 = 0; b1 = C; } else { r1 = C; g1 = 0; b1 = X; }
  const m = l - C / 2;
  return [(r1 + m) * 255, (g1 + m) * 255, (b1 + m) * 255];
}
console.log('count=' + Atlas.count + ' (A3 期望 85)');
for (const [name, idx, base, spot] of [
  ['oak  9 ', 9, [51, 128, 56], [34, 96, 40]],
  ['pine 84', 84, [38, 96, 54], [26, 72, 39]],
  ['birch79', 79, [106, 163, 58], [71, 122, 41]],
]) console.log(stats(name, tile(idx), base, spot));
const P = flat(tile(84));
for (const [name, idx] of [['oak 9', 9], ['birch 79', 79], ['snowy 53', 53]]) {
  console.log('manhattan 84 vs ' + name + ': all256=' + manhattan(P, flat(tile(idx))).all +
    ' coOpaque=' + manhattan(P, flat(tile(idx))).co);
}
for (const [name, c] of [['base', [51, 128, 56]], ['spot', [34, 96, 40]]]) {
  const a = rgb2hsl(c[0], c[1], c[2]); const t = {h: a.h + 12, s: a.s, l: a.l * 0.75};
  const raw = hsl2rgb(t.h, t.s, t.l);
  const pinned = name === 'base' ? [38, 96, 54] : [26, 72, 39];
  const back = rgb2hsl(pinned[0], pinned[1], pinned[2]);
  console.log(name + ': in ' + hex(c) + ' ' + hslStr(a) + ' -> target ' + hslStr(t) +
    ' raw' + f3(raw) + ' | pinned ' + hex(pinned) + ' ' + hslStr(back));
}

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
function pngRGBA(w, h, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const stride = w * 4;
  const raw = Buffer.alloc((stride + 1) * h, 0);
  for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, y * stride, stride).copy(raw, y * (stride + 1) + 1);
  const idat = zlib.deflateSync(raw, {level: 9});
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

/* ---- 版面 ---- */
const M = 12; /* 外边距/格间距 */
const FONT_S = 2; /* 标签字放大 */
const LABEL_H = 7 * FONT_S + 6; /* 标签带高(5×7 字模 + 间距) */
const BG = [30, 31, 34]; /* 画布底色(中性深灰; 透明孔洞露此色) */
const FG = [200, 200, 204]; /* 标签色 */
const N = LEAVES.length;
const W = M + N * (256 + M);
const ROW2 = 64; /* 行 2 原生 1 倍: 4×4 贴图 = 64px */
const H = M + (LABEL_H + 256) + M + (LABEL_H + ROW2) + M;
const img = new Uint8Array(W * H * 4);
for (let i = 0; i < W * H; i++) { img[i * 4] = BG[0]; img[i * 4 + 1] = BG[1]; img[i * 4 + 2] = BG[2]; img[i * 4 + 3] = 255; }
function put(x, y, rgb) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 4; img[o] = rgb[0]; img[o + 1] = rgb[1]; img[o + 2] = rgb[2]; img[o + 3] = 255;
}

/* 5×7 像素字模(标签用) */
const FONT = {
  'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  'B': ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  'C': ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  'D': ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  'E': ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  'F': ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  'H': ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  'I': ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  'K': ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  'L': ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  'N': ['#...#', '##..#', '##..#', '#.#.#', '#..##', '#..##', '#...#'],
  'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  'P': ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  'S': ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  'V': ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  'W': ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  'X': ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  'Y': ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.##..', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.##..'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
};
function label(x0, y0, text) {
  let x = x0;
  for (const ch of text) {
    const g = FONT[ch];
    if (!g) throw new Error('字模缺字: ' + ch);
    for (let gy = 0; gy < 7; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        if (g[gy][gx] !== '#') continue;
        for (let sy = 0; sy < FONT_S; sy++) {
          for (let sx = 0; sx < FONT_S; sx++) put(x + gx * FONT_S + sx, y0 + gy * FONT_S + sy, FG);
        }
      }
    }
    x += 6 * FONT_S;
  }
}
/* 贴图 rep×rep 铺贴 scale 倍放大落格; 透明像素(alpha 0)不落=露画布底色 */
function cell(cx, cy, t, rep, scale) {
  const size = 16 * rep * scale;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sx = Math.floor(x / scale) % 16; const sy = Math.floor(y / scale) % 16;
      const p = t[sy][sx];
      if (p[3] === 0) continue;
      put(cx + x, cy + y, [p[0], p[1], p[2]]);
    }
  }
}
LEAVES.forEach(([name, idx], i) => {
  const t = tile(idx);
  const x0 = M + i * (256 + M);
  const y1 = M;
  label(x0, y1, name + ' 8X');
  cell(x0, y1 + LABEL_H, t, 2, 8);
  const y2 = M + (LABEL_H + 256) + M;
  label(x0, y2, name + ' 1X');
  cell(x0, y2 + LABEL_H, t, 4, 1);
});

fs.mkdirSync(path.dirname(OUT), {recursive: true});
fs.writeFileSync(OUT, pngRGBA(W, H, img));
console.log('wrote ' + OUT + ' (' + W + 'x' + H + ')');
