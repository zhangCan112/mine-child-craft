import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { deflateSync, inflateSync } from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargoLayout, CART_VARIANTS, CARGO_TEXTURE } from './minecart-geo.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const TEX_JAR = path.join(ROOT, 'godot', '.cache', 'jar', 'assets', 'minecraft', 'textures');
const SRC = path.join(TEX_JAR, 'entity');
const DST = path.join(ROOT, 'godot', 'packs', 'vanilla', 'textures', 'entity');
const MANIFEST = path.join(ROOT, 'godot', 'packs', 'vanilla', 'models', 'BAKE_MANIFEST.json');
const MC_TAG = '1.21.4';
const RAW_BASE = 'https://raw.githubusercontent.com/InventivetalentDev/minecraft-assets/' + MC_TAG + '/assets/minecraft/textures/';

const WANTED = [
  'zombie/zombie.png',
  'zombie_villager/zombie_villager.png',
  'zombie/husk.png',
  'zombie/drowned.png',
  'skeleton/skeleton.png',
  'skeleton/stray.png',
  'skeleton/bogged.png',
  'creeper/creeper.png',
  'spider/spider.png',
  'enderman/enderman.png',
  'witch.png',
  'slime/slime.png',
  'phantom.png',
  'creaking/creaking.png',
  'player/wide/steve.png',
  'cow/cow.png',
  'cow/red_mooshroom.png',
  'pig/pig.png',
  'sheep/sheep.png',
  'chicken.png',
  'rabbit/brown.png',
  'bat.png',
  'wolf/wolf.png',
  'fox/fox.png',
  'llama/creamy.png',
  'bear/polarbear.png',
  'goat/goat.png',
  'panda/panda.png',
  'armadillo.png',
  'cat/ocelot.png',
  'parrot/parrot_red_blue.png',
  'horse/horse_white.png',
  'horse/donkey.png',
  'frog/temperate_frog.png',
  'bee/bee.png',
  'fish/cod.png',
  'fish/salmon.png',
  'fish/pufferfish.png',
  'fish/tropical_a.png',
  'squid/squid.png',
  'dolphin.png',
  'turtle/big_sea_turtle.png',
  'axolotl/axolotl_lucy.png',
  'villager/villager.png',
  'iron_golem/iron_golem.png',
  'cat/tabby.png',
  'cat/tabby_tame_red.png',
  'wandering_trader.png',
  'illager/pillager.png',
  'wolf/wolf_angry.png',
  'wolf/wolf_tame_red.png',
  'bee/bee_angry.png',
  'bee/bee_nectar.png',
  'bee/bee_angry_nectar.png',
  'fox/snow_fox.png',
  'creeper/creeper_armor.png',
  'axolotl/axolotl_wild.png',
  'axolotl/axolotl_gold.png',
  'axolotl/axolotl_cyan.png',
  'axolotl/axolotl_blue.png',
  'parrot/parrot_blue.png',
  'parrot/parrot_green.png',
  'parrot/parrot_yellow_blue.png',
  'parrot/parrot_grey.png',
  'frog/cold_frog.png',
  'frog/warm_frog.png',
  'panda/aggressive_panda.png',
  'panda/lazy_panda.png',
  'panda/playful_panda.png',
  'panda/worried_panda.png',
  'panda/weak_panda.png',
  'panda/brown_panda.png',
  'cow/brown_mooshroom.png',
  'minecart.png',
  'enderdragon/dragon.png',
  'enderdragon/dragon_eyes.png',
  'end_crystal/end_crystal.png',
  'wither/wither.png',
  'wither/wither_invulnerable.png',
  ...Object.keys(CART_VARIANTS).map((id) => `${id}.png`),
];

const EYES = [
  { rel: 'spider/spider_eyes.png', src: 'entity/spider_eyes.png' },
  { rel: 'enderman/enderman_eyes.png', src: 'entity/enderman/enderman_eyes.png' },
  { rel: 'phantom_eyes.png', src: 'entity/phantom_eyes.png' },
  { rel: 'creaking/creaking_eyes.png', src: 'entity/creaking/creaking_eyes.png' },
];

const COMPOSITES = {
  'sheep/sheep.png': {
    size: [64, 64],
    layers: [['entity/sheep/sheep.png', 0, 0], ['entity/sheep/sheep_fur.png', 0, 32]],
  },
  'skeleton/stray.png': {
    size: [64, 64],
    layers: [['entity/skeleton/stray.png', 0, 0], ['entity/skeleton/stray_overlay.png', 0, 32]],
  },
  'skeleton/bogged.png': {
    size: [64, 64],
    layers: [['entity/skeleton/bogged.png', 0, 0], ['entity/skeleton/bogged_overlay.png', 0, 32]],
  },
  'zombie/drowned.png': {
    size: [64, 128],
    layers: [['entity/zombie/drowned.png', 0, 0], ['entity/zombie/drowned_outer_layer.png', 0, 64]],
  },
  'cow/red_mooshroom.png': {
    size: [64, 64],
    layers: [['entity/cow/red_mooshroom.png', 0, 0], ['block/red_mushroom.png', 0, 32]],
  },
  'cow/brown_mooshroom.png': {
    size: [64, 64],
    layers: [['entity/cow/brown_mooshroom.png', 0, 0], ['block/brown_mushroom.png', 0, 32]],
  },
  'wolf/wolf_tame_red.png': {
    size: [64, 32],
    layers: [['entity/wolf/wolf_tame.png', 0, 0]],
    tint_layer: ['entity/wolf/wolf_collar.png', 0, 0, [0.76, 0.22, 0.19]],
  },
  'villager/villager.png': {
    size: [64, 64],
    layers: [
      ['entity/villager/villager.png', 0, 0],
      ['entity/villager/type/plains.png', 0, 0],
      ['entity/villager/profession/farmer.png', 0, 0],
    ],
  },
  'cat/tabby_tame_red.png': {
    size: [64, 32],
    layers: [['entity/cat/tabby.png', 0, 0]],
    tint_layer: ['entity/cat/cat_collar.png', 0, 0, [0.76, 0.22, 0.19]],
  },
  ...Object.fromEntries(Object.keys(CART_VARIANTS).map((id) => [`${id}.png`, { size: CARGO_TEXTURE, cart: id }])),
};

const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = (c & 1) !== 0 ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const head = Buffer.alloc(4);
  head.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([head, body, crc]);
}

export function readPngRgba(buf) {
  if (!buf.subarray(0, 8).equals(PNG_SIG)) throw new Error('非 PNG 文件');
  let pos = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  let palette = null;
  let trns = null;
  const idat = [];
  while (pos + 8 <= buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'PLTE') {
      palette = Buffer.from(data);
    } else if (type === 'tRNS') {
      trns = Buffer.from(data);
    } else if (type === 'IDAT') {
      idat.push(Buffer.from(data));
    } else if (type === 'IEND') {
      break;
    }
    pos += 12 + len;
  }
  if (interlace !== 0) throw new Error('不支持隔行 PNG');
  if (colorType === 3 && !palette) throw new Error('调色板 PNG 缺 PLTE');
  const depthOk = bitDepth === 1 || bitDepth === 2 || bitDepth === 4 || bitDepth === 8 || bitDepth === 16;
  if (!depthOk) throw new Error('不支持的 PNG 位深: ' + bitDepth);
  const pxSamples = colorType === 0 ? 1 : colorType === 2 ? 3 : colorType === 4 ? 2 : colorType === 6 ? 4 : 1;
  if ((bitDepth < 8) && colorType !== 0 && colorType !== 3) throw new Error('该颜色类型不支持位深 ' + bitDepth);
  const bpp = Math.max(1, Math.ceil((pxSamples * bitDepth) / 8));
  const raw = inflateSync(Buffer.concat(idat));
  const stride = Math.ceil((width * pxSamples * bitDepth) / 8);
  if (raw.length < (stride + 1) * height) throw new Error('PNG 像素数据不足');
  const scale = (v) => (bitDepth === 1 ? (v ? 255 : 0) : bitDepth === 2 ? v * 85 : bitDepth === 4 ? v * 17 : v);
  const byteAt = (row, i) => (bitDepth === 16 ? row[i * 2] : row[i]);
  const sampleAt = (row, x) => {
    if (bitDepth === 8) return row[x];
    if (bitDepth === 16) return row[x * 2];
    const bitPos = x * bitDepth;
    return (row[bitPos >> 3] >> (8 - bitDepth - (bitPos & 7))) & ((1 << bitDepth) - 1);
  };
  const out = Buffer.alloc(width * height * 4);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < height; y += 1) {
    const rowBase = y * (stride + 1);
    const filter = raw[rowBase];
    const cur = Buffer.from(raw.subarray(rowBase + 1, rowBase + 1 + stride));
    for (let x = 0; x < stride; x += 1) {
      const a = x >= bpp ? cur[x - bpp] : 0;
      const b = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      if (filter === 1) {
        cur[x] = (cur[x] + a) & 0xff;
      } else if (filter === 2) {
        cur[x] = (cur[x] + b) & 0xff;
      } else if (filter === 3) {
        cur[x] = (cur[x] + ((a + b) >> 1)) & 0xff;
      } else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        const pick = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        cur[x] = (cur[x] + pick) & 0xff;
      }
    }
    for (let x = 0; x < width; x += 1) {
      const o = (y * width + x) * 4;
      if (colorType === 2) {
        out[o] = byteAt(cur, x * 3);
        out[o + 1] = byteAt(cur, x * 3 + 1);
        out[o + 2] = byteAt(cur, x * 3 + 2);
        out[o + 3] = 255;
      } else if (colorType === 6) {
        out[o] = byteAt(cur, x * 4);
        out[o + 1] = byteAt(cur, x * 4 + 1);
        out[o + 2] = byteAt(cur, x * 4 + 2);
        out[o + 3] = byteAt(cur, x * 4 + 3);
      } else if (colorType === 0) {
        const v = sampleAt(cur, x);
        out[o] = scale(v);
        out[o + 1] = scale(v);
        out[o + 2] = scale(v);
        out[o + 3] = trns && trns.length >= 2 && trns.readUInt16BE(0) === v ? 0 : 255;
      } else if (colorType === 4) {
        const v = byteAt(cur, x * 2);
        out[o] = v;
        out[o + 1] = v;
        out[o + 2] = v;
        out[o + 3] = byteAt(cur, x * 2 + 1);
      } else {
        const idx = sampleAt(cur, x);
        out[o] = palette[idx * 3];
        out[o + 1] = palette[idx * 3 + 1];
        out[o + 2] = palette[idx * 3 + 2];
        out[o + 3] = trns && idx < trns.length ? trns[idx] : 255;
      }
    }
    prev = cur;
  }
  return { width, height, data: out };
}

function writePngRgba(width, height, data) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    data.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([PNG_SIG, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

function alphaOver(width, height, layers) {
  const canvas = Buffer.alloc(width * height * 4);
  for (const layer of layers) {
    const { img, dx, dy } = layer;
    for (let y = 0; y < img.height; y += 1) {
      const ty = dy + y;
      if (ty < 0 || ty >= height) continue;
      for (let x = 0; x < img.width; x += 1) {
        const tx = dx + x;
        if (tx < 0 || tx >= width) continue;
        const so = (y * img.width + x) * 4;
        const sa = img.data[so + 3];
        if (sa === 0) continue;
        const to = (ty * width + tx) * 4;
        if (sa === 255) {
          canvas[to] = img.data[so];
          canvas[to + 1] = img.data[so + 1];
          canvas[to + 2] = img.data[so + 2];
          canvas[to + 3] = 255;
          continue;
        }
        const da = canvas[to + 3];
        const outA = sa + (da * (255 - sa)) / 255;
        const blend = (i) => Math.round((img.data[so + i] * sa + canvas[to + i] * da * (255 - sa) / 255) / outA);
        canvas[to] = blend(0);
        canvas[to + 1] = blend(1);
        canvas[to + 2] = blend(2);
        canvas[to + 3] = Math.round(outA);
      }
    }
  }
  return canvas;
}

function tintPng(img, tint) {
  const data = Buffer.from(img.data);
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    data[i] = Math.min(255, Math.round(data[i] * tint[0]));
    data[i + 1] = Math.min(255, Math.round(data[i + 1] * tint[1]));
    data[i + 2] = Math.min(255, Math.round(data[i + 2] * tint[2]));
  }
  return { width: img.width, height: img.height, data };
}

function compositePng(spec) {
  if (spec.cart !== undefined) return cartCompositePng(spec);
  const layers = spec.layers.map(([rel, dx, dy]) => ({ img: readPngRgba(ensureCached(rel)), dx, dy }));
  if (spec.tint_layer) {
    const [rel, dx, dy, tint] = spec.tint_layer;
    layers.push({ img: tintPng(readPngRgba(ensureCached(rel)), tint), dx, dy });
  }
  const [w, h] = spec.size;
  return writePngRgba(w, h, alphaOver(w, h, layers));
}

function sha1Of(buf) {
  return createHash('sha1').update(buf).digest('hex');
}

const BLOCK_RAW = path.join(ROOT, 'godot', 'packs', 'vanilla', 'raw', 'textures', 'block');
const CHEST_RAW = path.join(ROOT, 'godot', 'packs', 'vanilla', 'raw', 'textures', 'entity', 'chest', 'normal.png');
const CHEST_PARTS = {
  top: [[14, 0, 1, 1, 14, 14]],
  bottom: [[14, 19, 1, 1, 14, 14]],
  side: [[0, 14, 1, 1, 14, 4], [0, 33, 1, 5, 14, 10]],
  front: [[42, 14, 1, 1, 14, 4], [42, 33, 1, 5, 14, 10]],
};
const cargoCache = new Map();

function cargoSource(src) {
  const key = src.block !== undefined ? `block:${src.block}` : `chest:${src.chest}`;
  if (cargoCache.has(key)) return cargoCache.get(key);
  const out = Buffer.alloc(256 * 4);
  const put = (img, sx, sy, dx, dy, w, h) => {
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const so = ((sy + y) * img.width + (sx + x)) * 4;
        const to = ((dy + y) * 16 + (dx + x)) * 4;
        out[to] = img.data[so];
        out[to + 1] = img.data[so + 1];
        out[to + 2] = img.data[so + 2];
        out[to + 3] = img.data[so + 3];
      }
    }
  };
  if (src.block !== undefined) {
    put(readPngRgba(fs.readFileSync(path.join(BLOCK_RAW, `${src.block}.png`))), 0, 0, 0, 0, 16, 16);
  } else {
    const img = readPngRgba(fs.readFileSync(CHEST_RAW));
    for (const [sx, sy, dx, dy, w, h] of CHEST_PARTS[src.chest]) put(img, sx, sy, dx, dy, w, h);
  }
  cargoCache.set(key, out);
  return out;
}

function cartCompositePng(spec) {
  const [w, h] = spec.size;
  const canvas = Buffer.alloc(w * h * 4);
  const base = readPngRgba(ensureCached('entity/minecart.png'));
  for (let y = 0; y < base.height; y += 1) {
    canvas.set(base.data.subarray(y * base.width * 4, (y + 1) * base.width * 4), y * w * 4);
  }
  const layout = cargoLayout(spec.cart);
  const bySlot = new Map(layout.slots.map((s) => [`${s.x},${s.y}`, s.src]));
  for (const cube of layout.cubes) {
    for (const face of Object.values(cube.uv.faces)) {
      const [x, y, fw, fh] = face;
      const src = cargoSource(bySlot.get(`${x},${y}`));
      for (let py = 0; py < fh; py += 1) {
        for (let px = 0; px < fw; px += 1) {
          const so = (Math.floor((py * 16) / fh) * 16 + Math.floor((px * 16) / fw)) * 4;
          const to = ((y + py) * w + (x + px)) * 4;
          canvas[to] = src[so];
          canvas[to + 1] = src[so + 1];
          canvas[to + 2] = src[so + 2];
          canvas[to + 3] = src[so + 3];
        }
      }
    }
  }
  return writePngRgba(w, h, canvas);
}

function downloadToCache(rel) {
  const dst = path.join(TEX_JAR, rel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  const url = RAW_BASE + rel;
  const r = spawnSync('curl.exe', ['-k', '-L', '-C', '-', '--fail', '--retry', '3', '--retry-delay', '2', '-o', dst, url], { stdio: 'inherit' });
  if (r.status !== 0) {
    console.error('下载失败: ' + rel + ' (curl exit ' + r.status + ')');
    process.exit(1);
  }
}

function ensureCached(rel) {
  const p = path.join(TEX_JAR, rel);
  if (!fs.existsSync(p)) {
    console.log('jar 缺 ' + rel + ' → raw 单文件补拉');
    downloadToCache(rel);
  }
  return fs.readFileSync(p);
}

function runCli() {
  let manifest = {};
  if (fs.existsSync(MANIFEST)) {
    try { manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')); } catch { manifest = {}; }
  }
  const textures = {};
  let copied = 0;
  fs.mkdirSync(DST, { recursive: true });

  for (const rel of WANTED) {
    const dst = path.join(DST, rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    let outBuf;
    if (COMPOSITES[rel]) {
      outBuf = compositePng(COMPOSITES[rel]);
      console.log('已合成 textures/entity/' + rel + ' (' + COMPOSITES[rel].size[0] + 'x' + COMPOSITES[rel].size[1] + ')');
    } else {
      outBuf = ensureCached('entity/' + rel);
      if (outBuf.length === 0) {
        console.error('字节数为 0: ' + rel);
        process.exit(1);
      }
      console.log('已放置 textures/entity/' + rel + ' (' + outBuf.length + ' B)');
    }
    fs.writeFileSync(dst, outBuf);
    textures[rel] = { sha1: sha1Of(outBuf), bytes: outBuf.length };
    copied += 1;
  }

  for (const eye of EYES) {
    const outBuf = ensureCached(eye.src);
    if (outBuf.length === 0) {
      console.error('字节数为 0: ' + eye.src);
      process.exit(1);
    }
    const dst = path.join(DST, eye.rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.writeFileSync(dst, outBuf);
    textures[eye.rel] = { sha1: sha1Of(outBuf), bytes: outBuf.length };
    copied += 1;
    console.log('已放置 textures/entity/' + eye.rel + ' (' + outBuf.length + ' B)');
  }

  verifyNewOutputs();

  manifest.textures = {
    mc: MC_TAG,
    base: RAW_BASE,
    files: textures,
    total_bytes: Object.values(textures).reduce((s, t) => s + t.bytes, 0),
  };
  manifest.generated_at = new Date().toISOString();
  fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify({ ok: true, copied, total_bytes: manifest.textures.total_bytes }));
}

const NEW_OUTPUTS = [
  { res: 'res://packs/vanilla/textures/entity/wolf/wolf_angry.png', base: 'res://packs/vanilla/textures/entity/wolf/wolf.png' },
  { res: 'res://packs/vanilla/textures/entity/bee/bee_angry.png', base: 'res://packs/vanilla/textures/entity/bee/bee.png' },
  { res: 'res://packs/vanilla/textures/entity/bee/bee_nectar.png', base: 'res://packs/vanilla/textures/entity/bee/bee.png' },
  { res: 'res://packs/vanilla/textures/entity/bee/bee_angry_nectar.png', base: 'res://packs/vanilla/textures/entity/bee/bee.png' },
  { res: 'res://packs/vanilla/textures/entity/fox/snow_fox.png', base: 'res://packs/vanilla/textures/entity/fox/fox.png' },
  { res: 'res://packs/vanilla/textures/entity/creeper/creeper_armor.png', base: 'res://packs/vanilla/textures/entity/creeper/creeper.png' },
  { res: 'res://packs/vanilla/textures/entity/axolotl/axolotl_wild.png', base: 'res://packs/vanilla/textures/entity/axolotl/axolotl_lucy.png' },
  { res: 'res://packs/vanilla/textures/entity/axolotl/axolotl_gold.png', base: 'res://packs/vanilla/textures/entity/axolotl/axolotl_lucy.png' },
  { res: 'res://packs/vanilla/textures/entity/axolotl/axolotl_cyan.png', base: 'res://packs/vanilla/textures/entity/axolotl/axolotl_lucy.png' },
  { res: 'res://packs/vanilla/textures/entity/axolotl/axolotl_blue.png', base: 'res://packs/vanilla/textures/entity/axolotl/axolotl_lucy.png' },
  { res: 'res://packs/vanilla/textures/entity/parrot/parrot_blue.png', base: 'res://packs/vanilla/textures/entity/parrot/parrot_red_blue.png' },
  { res: 'res://packs/vanilla/textures/entity/parrot/parrot_green.png', base: 'res://packs/vanilla/textures/entity/parrot/parrot_red_blue.png' },
  { res: 'res://packs/vanilla/textures/entity/parrot/parrot_yellow_blue.png', base: 'res://packs/vanilla/textures/entity/parrot/parrot_red_blue.png' },
  { res: 'res://packs/vanilla/textures/entity/parrot/parrot_grey.png', base: 'res://packs/vanilla/textures/entity/parrot/parrot_red_blue.png' },
  { res: 'res://packs/vanilla/textures/entity/frog/cold_frog.png', base: 'res://packs/vanilla/textures/entity/frog/temperate_frog.png' },
  { res: 'res://packs/vanilla/textures/entity/frog/warm_frog.png', base: 'res://packs/vanilla/textures/entity/frog/temperate_frog.png' },
  { res: 'res://packs/vanilla/textures/entity/panda/aggressive_panda.png', base: 'res://packs/vanilla/textures/entity/panda/panda.png' },
  { res: 'res://packs/vanilla/textures/entity/panda/lazy_panda.png', base: 'res://packs/vanilla/textures/entity/panda/panda.png' },
  { res: 'res://packs/vanilla/textures/entity/panda/playful_panda.png', base: 'res://packs/vanilla/textures/entity/panda/panda.png' },
  { res: 'res://packs/vanilla/textures/entity/panda/worried_panda.png', base: 'res://packs/vanilla/textures/entity/panda/panda.png' },
  { res: 'res://packs/vanilla/textures/entity/panda/weak_panda.png', base: 'res://packs/vanilla/textures/entity/panda/panda.png' },
  { res: 'res://packs/vanilla/textures/entity/panda/brown_panda.png', base: 'res://packs/vanilla/textures/entity/panda/panda.png' },
  { res: 'res://packs/vanilla/textures/entity/wolf/wolf_tame_red.png', size: [64, 32] },
  { res: 'res://packs/vanilla/textures/entity/cow/brown_mooshroom.png', size: [64, 64] },
  { res: 'res://packs/vanilla/textures/entity/villager/villager.png', size: [64, 64] },
  { res: 'res://packs/vanilla/textures/entity/iron_golem/iron_golem.png', size: [128, 128] },
  { res: 'res://packs/vanilla/textures/entity/cat/tabby.png', size: [64, 32] },
  { res: 'res://packs/vanilla/textures/entity/cat/tabby_tame_red.png', size: [64, 32] },
  { res: 'res://packs/vanilla/textures/entity/wandering_trader.png', size: [64, 64] },
  { res: 'res://packs/vanilla/textures/entity/illager/pillager.png', size: [64, 64] },
  { res: 'res://packs/vanilla/textures/entity/minecart.png', size: [64, 32] },
  { res: 'res://packs/vanilla/textures/entity/enderdragon/dragon.png', size: [256, 256] },
  { res: 'res://packs/vanilla/textures/entity/enderdragon/dragon_eyes.png', size: [256, 256] },
  { res: 'res://packs/vanilla/textures/entity/end_crystal/end_crystal.png', size: [128, 64] },
  { res: 'res://packs/vanilla/textures/entity/wither/wither.png', size: [64, 64] },
  { res: 'res://packs/vanilla/textures/entity/wither/wither_invulnerable.png', size: [64, 64] },
  ...Object.keys(CART_VARIANTS).map((id) => ({
    res: `res://packs/vanilla/textures/entity/${id}.png`, size: CARGO_TEXTURE })),
];

function resToDisk(res) {
  return path.join(ROOT, 'godot', res.slice('res://'.length).replaceAll('/', path.sep));
}

function verifyNewOutputs() {
  let bad = 0;
  for (const o of NEW_OUTPUTS) {
    const p = resToDisk(o.res);
    if (!fs.existsSync(p)) {
      console.error('缺新贴图: ' + o.res);
      bad += 1;
      continue;
    }
    const buf = fs.readFileSync(p);
    if (buf.length === 0) {
      console.error('字节数为 0: ' + o.res);
      bad += 1;
      continue;
    }
    let img;
    try {
      img = readPngRgba(buf);
    } catch (e) {
      console.error('PNG 无效: ' + o.res + ' (' + e.message + ')');
      bad += 1;
      continue;
    }
    let want = o.size || null;
    if (!want && o.base) {
      const b = readPngRgba(fs.readFileSync(resToDisk(o.base)));
      want = [b.width, b.height];
    }
    if (want && (img.width !== want[0] || img.height !== want[1])) {
      console.error('尺寸不符: ' + o.res + ' 实际 ' + img.width + 'x' + img.height + ' 期望 ' + want[0] + 'x' + want[1]);
      bad += 1;
      continue;
    }
    console.log('已核验 ' + o.res + ' (' + img.width + 'x' + img.height + ', ' + buf.length + ' B)');
  }
  if (bad > 0) {
    process.exit(1);
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli();
}

export { WANTED, EYES, COMPOSITES, NEW_OUTPUTS, verifyNewOutputs, runCli };
