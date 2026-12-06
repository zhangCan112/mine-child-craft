'use strict';
/* 草侧贴图(格 1 T_GRASS_SIDE) 草沿加厚 改前/改后 8 倍放大并排拼图(世界森林重制 A4 交付物;
   瞬态工件, 不入库)。零依赖: Node 内建 zlib + 手写 PNG, 由 make-pine-leaf-png.cjs 改出。
   用法: node make-grass-side-png.cjs <仓库根> [改前 ref, 缺省 HEAD] [输出 png 路径]
     改前 = 从 git 对象直接取该 ref 的 js/texture-atlas.js 画(不手绘); 改后 = 工作区现文件。
     A4 提交后改前 ref 请显式传 A4 的父提交(72f724b), 否则 HEAD 已是改后。
   版面: 行 1 "8X" 每格 2×2 贴图铺贴 8 倍 = 256×256; 行 2 "1X" 每格 4×4 贴图原生 1 倍 = 64×64
         (游戏内实际像素尺度, 判台阶泥疤缓解用)。控制台同吐逐行草绿/牙齿计数。 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const {execFileSync} = require('node:child_process');

const ROOT = process.argv[2] || process.cwd();
const BEFORE_REF = process.argv[3] || 'HEAD';
const OUT = process.argv[4] || path.join(__dirname, 'grass-side-before-after.png');

function build(ref) { /* ref=null 取工作区; 否则 git show ref:js/<f> */
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'shape-core.js', 'texture-atlas.js']) {
    const src = ref ? execFileSync('git', ['show', ref + ':js/' + f], {cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024})
      : fs.readFileSync(path.join(ROOT, 'js', f), 'utf8');
    vm.runInContext(src, ctx, {filename: f});
  }
  return vm.runInContext('TextureAtlas', ctx);
}
function tile(Atlas, idx) {
  const all = Atlas.paintAll();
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
const isGrass = (p) => p[0] < p[1] && p[1] >= 150;
const isTooth = (p) => p[0] === 100 && p[1] === 170 && p[2] === 78;
function report(name, t) {
  const grassRows = []; const toothRows = [];
  for (let y = 0; y < 16; y++) {
    let g = 0; let th = 0;
    for (let x = 0; x < 16; x++) { const p = t[y][x]; if (isGrass(p)) g++; if (isTooth(p)) th++; }
    grassRows.push(g); toothRows.push(th);
  }
  const toothRow = toothRows.findIndex((n) => n > 0);
  console.log(name + ': 草绿逐行=' + grassRows.join(',') + ' | 牙齿行=' + toothRow + ' 牙齿数=' + toothRows[toothRow]);
}
const beforeRefResolved = execFileSync('git', ['rev-parse', '--short', BEFORE_REF], {cwd: ROOT, encoding: 'utf8'}).trim();
const BEFORE = tile(build(BEFORE_REF), 1);
const AFTER = tile(build(null), 1);
console.log('改前 ref=' + BEFORE_REF + '(' + beforeRefResolved + ') 改后=工作区');
report('BEFORE', BEFORE);
report('AFTER ', AFTER);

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
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, {level: 9})), chunk('IEND', Buffer.alloc(0))]);
}

/* ---- 版面 ---- */
const M = 12; const FONT_S = 2; const LABEL_H = 7 * FONT_S + 6;
const BG = [30, 31, 34]; const FG = [200, 200, 204];
const CELLS = [['BEFORE ' + beforeRefResolved.toUpperCase(), BEFORE], ['AFTER', AFTER]];
const N = CELLS.length; const ROW2 = 64;
const W = M + N * (256 + M);
const H = M + (LABEL_H + 256) + M + (LABEL_H + ROW2) + M;
const img = new Uint8Array(W * H * 4);
for (let i = 0; i < W * H; i++) { img[i * 4] = BG[0]; img[i * 4 + 1] = BG[1]; img[i * 4 + 2] = BG[2]; img[i * 4 + 3] = 255; }
function put(x, y, rgb) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 4; img[o] = rgb[0]; img[o + 1] = rgb[1]; img[o + 2] = rgb[2]; img[o + 3] = 255;
}
const FONT = {
  'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  'B': ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  'C': ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  'D': ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  'E': ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  'F': ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  'H': ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  'I': ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  'S': ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  'W': ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  'X': ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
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
  '.': ['.....', '.....', '.....', '.....', '.....', '..#..', '..#..'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
};
function label(x0, y0, text) {
  let x = x0;
  for (const ch of text) {
    const g = FONT[ch];
    if (!g) throw new Error('字模缺字: ' + ch);
    for (let gy = 0; gy < 7; gy++) for (let gx = 0; gx < 5; gx++) {
      if (g[gy][gx] !== '#') continue;
      for (let sy = 0; sy < FONT_S; sy++) for (let sx = 0; sx < FONT_S; sx++) put(x + gx * FONT_S + sx, y0 + gy * FONT_S + sy, FG);
    }
    x += 6 * FONT_S;
  }
}
function cell(cx, cy, t, rep, scale) {
  const size = 16 * rep * scale;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const p = t[Math.floor(y / scale) % 16][Math.floor(x / scale) % 16];
    if (p[3] === 0) continue;
    put(cx + x, cy + y, [p[0], p[1], p[2]]);
  }
}
CELLS.forEach(([name, t], i) => {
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
