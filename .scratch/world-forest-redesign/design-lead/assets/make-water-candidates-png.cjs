'use strict';
/* 水面贴图候选三款 8 倍放大拼图(世界森林重制 A1 续交付物; 瞬态工件, 不入库)。
   零依赖: Node 内建 zlib + 手写 PNG(crc32 / IHDR-IDAT-IEND), 不装包。
   用法: node make-water-candidates-png.cjs <仓库根> [输出 png 路径]
   版面(每格 2×2 贴图铺贴, 8 倍放大 = 256×256, 看得见铺贴缝):
     行 1 "W-x RAW" : 贴图 RGB 直出(alpha 忽略) = 现 atlasMat(alphaTest 0.5, 非 transparent)下的渲染色
     行 2 "W-x SAND": 逐像素 alpha 合成到真实 T_SAND(格 5)沙面 = 透视沙底的预期观感(需 transparent 材质)
     行 3 参照       : "SAND ONLY" 纯沙底(无水) / "NOW SAND" 现状(B_WATER 纯色 [0.25,0.45,0.85] 走 glass 通道
                      opacity 0.32 合成到沙面 = 审查 #10 的「灰色水泥」) */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');

const ROOT = process.argv[2] || process.cwd();
const OUT = process.argv[3] || path.join(__dirname, 'water-candidates.png');

/* ---- 载入图集(与 test/texture-atlas.test.js 同款 vm 装载) ---- */
const ctx = vm.createContext({console});
for (const f of ['config.js', 'shape-core.js', 'texture-atlas.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, {filename: f});
}
const Atlas = vm.runInContext('TextureAtlas', ctx);
const WATER = vm.runInContext('BLOCKS[B_WATER]', ctx);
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
const SAND = tile(5); /* T_SAND: 湖底沙 */
const CANDS = [['W-A', tile(81)], ['W-B', tile(82)], ['W-C', tile(83)]];
console.log('count=' + Atlas.count + ' B_WATER=' + JSON.stringify(WATER));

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
const SCALE = 8; /* 放大倍数 */
const REP = 2; /* 每格铺 2×2 贴图 */
const CELL = 16 * REP * SCALE; /* 256 */
const M = 12; /* 外边距/格间距 */
const FONT_S = 2; /* 标签字放大 */
const LABEL_H = 7 * FONT_S + 6; /* 标签带高(5×7 字模 + 间距) */
const BG = [30, 31, 34]; /* 画布底色(中性深灰) */
const FG = [200, 200, 204]; /* 标签色 */
const W = M + 3 * CELL + 2 * M + M;
const H = M + 3 * (LABEL_H + CELL) + 2 * M + M;
const img = new Uint8Array(W * H * 4);
for (let i = 0; i < W * H; i++) { img[i * 4] = BG[0]; img[i * 4 + 1] = BG[1]; img[i * 4 + 2] = BG[2]; img[i * 4 + 3] = 255; }
function put(x, y, rgb) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 4; img[o] = rgb[0]; img[o + 1] = rgb[1]; img[o + 2] = rgb[2]; img[o + 3] = 255;
}

/* 5×7 像素字模(标签用: W - A B C R S N D O L Y) */
const FONT = {
  'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  'B': ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  'C': ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  'D': ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  'L': ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  'N': ['#...#', '##..#', '##..#', '#.#.#', '#..##', '#..##', '#...#'],
  'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  'S': ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  'W': ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  'Y': ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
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

/* 贴图 2×2 铺贴放大落格; shade(px, sx, sy) → 输出 RGB */
function cell(cx, cy, t, shade) {
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const sx = Math.floor(x / SCALE) % 16; const sy = Math.floor(y / SCALE) % 16;
      const rgb = shade(t[sy][sx], sx, sy);
      put(cx + x, cy + y, rgb);
    }
  }
}
const over = (fg, a, bg) => [0, 1, 2].map((c) => Math.round(a * fg[c] + (1 - a) * bg[c]));
const sandAt = (sx, sy) => SAND[sy][sx].slice(0, 3);
/* 单元格: (列, 行, 标签, 贴图|nil, 着色) */
const cells = [];
CANDS.forEach(([name, t], i) => cells.push([i, 0, name + ' RAW', t, (p) => p.slice(0, 3)]));
CANDS.forEach(([name, t], i) => cells.push([i, 1, name + ' SAND', t, (p, sx, sy) => over(p, p[3] / 255, sandAt(sx, sy))]));
cells.push([0, 2, 'SAND ONLY', SAND, (p) => p.slice(0, 3)]);
cells.push([1, 2, 'NOW SAND', SAND, (p, sx, sy) => over(WATER.all.map((v) => v * 255), 0.32, sandAt(sx, sy))]);
for (const [col, row, text, t, shade] of cells) {
  const x0 = M + col * (CELL + M); const y0 = M + row * (LABEL_H + CELL + M);
  label(x0, y0, text);
  cell(x0, y0 + LABEL_H, t, shade);
}

fs.mkdirSync(path.dirname(OUT), {recursive: true});
fs.writeFileSync(OUT, pngRGBA(W, H, img));
console.log('wrote ' + OUT + ' (' + W + 'x' + H + ')');
