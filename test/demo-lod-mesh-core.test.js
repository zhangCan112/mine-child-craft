'use strict';
/* demo ③ 远处简化 降档网格单测 (js/demo-lod-mesh-core.js) — node --test (零依赖)
   运行: node --test test/demo-lod-mesh-core.test.js
   票 T-W2c(docs/world-tuning-tickets.md「T-W2c demo ③ 远处简化原型(丢弃式)」);
   视觉权威 = W1-2 定稿 §3(简化形态: 同源粗块)、§3.3(同源采样四规则)、
   §3.4(表 TABOO 闸3)、表 FORM(§3.2 结果规则); spec §2.3.3 同源采样判据。
   本文件锁 demo ③ 的降档网格纯函数面(装配 js/demo-lod.js 消费):
   - demoLodMeshChunk(pack, opts): 同源粗块出网格 — 水平 N×N 归并、竖向不归并
     (WA-3); 代表方块同源出面(图集源 → 图集通道整格铺满/纯色源 → faceColor ×
     世界锚定 tint/水 → 玻璃通道); 与 js/mesh-core.js 的 meshChunk 同一量化口径。
   - demoLodWallScan(channels, opts): 闸3 几何自检 — 「关态带贴图、开态成单色」
     的竖直连通面 高≥4 格 且 面积≥32 格² 的命中清单(槽 DEMO_LOD_WALL;
     T13 实证墙 = 冠顶到地面拉成的纯绿/纯白大墙)。
   - demoLodFormCheck(pack, lodGeo, opts): 表 FORM 结果规则自检(F-1 地表高度
     真实值 / F-3 树冠悬空 / F-5 雪盖顶面雪源 / F-7 水体透渲 / 竖向不归并),
     供门槛自测记录留痕(W1-2 §3.5)。
   同源口径锚(探针 .scratch/world-tuning-eng/probe-lod-values.cjs):
   图集 16×16; 树叶7→格9 / 覆雪树叶74→格53 / 雪块54→格32 / 雪覆草55→{top:32,
   side:33, bottom:2} / 草地1→{top:0, side:1, bottom:2} / 木头5→{top:6, side:7,
   bottom:6}; faceColor(1,top)=[0.43,0.74,0.34]; hashRand = voxel.js:13 世界坐标
   哈希; tint = 0.92 + hashRand(wx*3+wz, y)*0.12(mesh-core.js:658 同式)。
   装载序: config.js → voxel.js(取 hashRand 真身) → texture-atlas.js(取
   TextureAtlas.layout 真身) → demo-lod-registry.js → demo-lod-mesh-core.js。
   疫苗纪律(T-W2a 教训): 一律调真实算式取期望值(faceColor/hashRand/layout
   不手抄); 每个判据配一个「旧 T13 形态必被抓」的负样本, 证明断言不是空转。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const H = 48; /* WORLD_H 探针真值 */

function loadCore() {
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'shape-core.js', 'voxel.js', 'texture-atlas.js',
    'demo-lod-registry.js', 'demo-lod-mesh-core.js']) {
    const p = path.join(__dirname, '..', 'js', f);
    if (!fs.existsSync(p)) continue; /* 红相纪律: 缺实现不炸装具, 断言自身红 */
    vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, {filename: f});
  }
  vm.runInContext(`
    globalThis.__v = {
      consts: (typeof DEMO_LOD_CONST !== 'undefined') ?
        JSON.parse(JSON.stringify(DEMO_LOD_CONST)) : null,
      meshChunk: (typeof demoLodMeshChunk === 'function') ? demoLodMeshChunk : null,
      wallScan: (typeof demoLodWallScan === 'function') ? demoLodWallScan : null,
      formCheck: (typeof demoLodFormCheck === 'function') ? demoLodFormCheck : null,
      hashRand: (typeof hashRand === 'function') ? hashRand : null,
      atlas: (typeof TextureAtlas !== 'undefined') ?
        JSON.parse(JSON.stringify(TextureAtlas.layout)) : null,
      faceColor: (typeof faceColor === 'function') ? faceColor : null,
      /* 纯色源现选(不手抄 id): 实心、非玻璃、非薄、非流体、无图集格。
         BLOCKS 是普通对象(数字键, config.js:298)非数组 — 按 0..255 键扫 */
      plainId: (function () {
        for (let i = 1; i < 256; i++) {
          const b = BLOCKS[i];
          if (b && b.solid !== false && !b.glass && !b.thin && !b.pane && !b.fluid &&
              !(typeof TextureAtlas !== 'undefined' &&
                TextureAtlas.layout.tiles[i] != null)) return i;
        }
        return -1;
      })(),
      blocksFace: (function () {
        const out = [];
        for (let i = 0; i < 256; i++) {
          const b = BLOCKS[i];
          out.push(b ? {all: b.all || null, top: b.top || null,
            side: b.side || null, bottom: b.bottom || null, glass: !!b.glass,
            thin: b.thin || null, fluid: b.fluid || null} : null);
        }
        return out;
      })(),
      renderDiv: (typeof FLUID !== 'undefined') ? FLUID.renderDiv : null,
    };
  `, ctx);
  return ctx.__v;
}

const flat = (o) => JSON.parse(JSON.stringify(o));
/* 实现缺失守卫: 断言红而非 TypeError 炸(T-W2a 红相纪律) */
const need = (fn, name) => {
  if (typeof fn !== 'function') assert.fail('demo ③ 实现未落: v.' + name);
  return fn;
};
const v = loadCore();
const C = v.consts || {};
const N = C.downsample; /* 粗格边长(格; 探针锚 2) */

/* ---------- pack 小工厂(契约同 voxel.js packChunkData: border=1 圈) ---------- */

function mkPack(fill) {
  const border = 1;
  const w = 16 + 2 * border; const d = 16 + 2 * border;
  const cells = new Uint8Array(w * d * H);
  const sky = new Uint8Array(w * d * H); sky.fill(15);
  const block = new Uint8Array(w * d * H);
  const levels = new Uint8Array(w * d * H);
  const idx = (lx, y, lz) => (y * d + lz) * w + lx;
  const set = (x, y, z, id) => {
    cells[idx(x + border, y, z + border)] = id;
  };
  const setLv = (x, y, z, lv) => {
    levels[idx(x + border, y, z + border)] = lv;
  };
  fill(set, setLv);
  let yMax = 0;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i]) {
      const y = Math.floor(i / (d * w));
      if (y > yMax) yMax = y;
    }
  }
  return {cells, sky, block, levels, w, d, h: H, border, bx: 0, bz: 0, yMax};
}


/* 场景: 平地 + 一棵树(树干 y25..28 x=z=7; 冠 y27..29 的 3×3, 角缺 = MC 经典) */
const mkTree = () => mkPack((set) => {
  for (let x = 0; x < 16; x++) {
    for (let z = 0; z < 16; z++) set(x, 24, z, 1);
  }
  for (let y = 25; y <= 28; y++) set(7, y, 7, 5);
  for (let x = 6; x <= 8; x++) {
    for (let z = 6; z <= 8; z++) {
      if (x === 7 && z === 7) continue; /* 树干占位(顶层 29 全冠) */
      set(x, 27, z, 7); set(x, 28, z, 7);
      if (!(Math.abs(x - 7) === 1 && Math.abs(z - 7) === 1)) set(x, 29, z, 7);
    }
  }
  set(7, 29, 7, 7);
});

/* 场景: 雪原(雪块 54 地表 + 一格雪覆草 55 — W1-2 §1.2 北带构成) */
const mkSnow = () => mkPack((set) => {
  for (let x = 0; x < 16; x++) {
    for (let z = 0; z < 16; z++) set(x, 24, z, x < 8 ? 54 : 55);
  }
});

/* 场景: 平地 + 水池(地表 y24 泥土, 水面 y25 源 lv0 — glass 透渲) */
const mkPond = () => mkPack((set, setLv) => {
  for (let x = 0; x < 16; x++) {
    for (let z = 0; z < 16; z++) set(x, 24, z, 2);
  }
  for (let x = 5; x <= 9; x++) {
    for (let z = 5; z <= 9; z++) {
      set(x, 25, z, 24); setLv(x, 25, z, 0);
    }
  }
});

const opts = () => ({hashRand: v.hashRand, atlas: v.atlas, n: N});

/* ---------- 通道读数辅助(输出裸数组 → quad 清单) ---------- */

function quads(ch) {
  if (!ch) return [];
  const out = [];
  for (let i = 0; i < ch.n; i += 4) {
    out.push({
      normal: [ch.normals[i * 3], ch.normals[i * 3 + 1], ch.normals[i * 3 + 2]],
      pos: [[ch.positions[i * 3], ch.positions[i * 3 + 1], ch.positions[i * 3 + 2]],
        [ch.positions[(i + 1) * 3], ch.positions[(i + 1) * 3 + 1], ch.positions[(i + 1) * 3 + 2]],
        [ch.positions[(i + 2) * 3], ch.positions[(i + 2) * 3 + 1], ch.positions[(i + 2) * 3 + 2]],
        [ch.positions[(i + 3) * 3], ch.positions[(i + 3) * 3 + 1], ch.positions[(i + 3) * 3 + 2]]],
      color: ch.colors ? [ch.colors[i * 3], ch.colors[i * 3 + 1], ch.colors[i * 3 + 2]] : null,
      uv: ch.uvs ? [[ch.uvs[i * 2], ch.uvs[i * 2 + 1]], [ch.uvs[(i + 1) * 2], ch.uvs[(i + 1) * 2 + 1]],
        [ch.uvs[(i + 2) * 2], ch.uvs[(i + 2) * 2 + 1]], [ch.uvs[(i + 3) * 2], ch.uvs[(i + 3) * 2 + 1]]] : null,
    });
  }
  return out;
}

/* uv 落格号(面四角版 — 精确格归属): u 取四角最小值(格左界, 精确);
   v 取四角最大值(格顶界, v_max = (rows−tr)/rows → tr = rows − round(v_max×rows))。
   单点区间 floor 在格边界(v=15/16)上归属漂移(既属上格底又属本格顶),
   面级换算用「格界」无歧义。 */
function uvTileFace(uvs, atlas) {
  const umin = Math.min(...uvs.map((t) => t[0]));
  const vmax = Math.max(...uvs.map((t) => t[1]));
  const tc = Math.round(umin * atlas.cols);
  const tr = atlas.rows - Math.round(vmax * atlas.rows);
  return tr * atlas.cols + tc;
}

/* ---------- 同源采样规则 1+2: 图集源 → 图集通道整格铺满(不跨格/不进纯色通道) ---------- */

test('树冠图集源: 冠面走图集通道, uv 整格铺满格 9(叶), 不跨格不取半格', () => {
  if (!v.meshChunk) {
    assert.fail('demo ③ 实现未落: ' + 'v.meshChunk'); return;
  }
  const geo = flat(need(v.meshChunk, 'meshChunk')(mkTree(), opts()));
  assert.ok(geo.atlas && geo.atlas.n > 0, '图集通道有输出(红: 实现前缺失)');
  const aq = quads(geo.atlas);
  const leafFaces = aq.filter((q) => uvTileFace(q.uv, v.atlas) === 9);
  assert.ok(leafFaces.length > 0, '存在整格落在叶格 9 的面(探针锚 tiles[7]=9)');
  /* 整格铺满: 每面四角 u 差 = 1/cols(不跨格、不取半格、无子格偏移 — §3.3 规则 2) */
  for (const q of aq) {
    const us = q.uv.map((t) => t[0]);
    const vs = q.uv.map((t) => t[1]);
    assert.ok(Math.abs((Math.max(...us) - Math.min(...us)) - 1 / v.atlas.cols) < 1e-6,
        'uv u 跨度恰 1/16(整格; 实 ' + (Math.max(...us) - Math.min(...us)).toFixed(4) + ')');
    assert.ok(Math.abs((Math.max(...vs) - Math.min(...vs)) - 1 / v.atlas.rows) < 1e-6,
        'uv v 跨度恰 1/16(整格)');
  }
  /* 与全细节同格号: 全细节叶面也落格 9 — 用 mesh-core 真身对照
     (同源 = 同一格只是铺在 N×N 格大的面上 — §3.3 规则 2) */
  const fullCtx = vm.createContext({console}); /* runInContext 须 contextified */
  for (const f of ['config.js', 'shape-core.js', 'voxel.js', 'texture-atlas.js', 'mesh-core.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'),
        fullCtx, {filename: f});
  }
  const pack = mkTree();
  const fullGeo = flat(vm.runInContext(
      'MeshCore.meshChunk(__pack, {hashRand: hashRand, tntTiles: TNT_TILES, atlas: TextureAtlas.layout})',
      Object.assign(fullCtx, {__pack: pack})));
  const faq = quads(fullGeo.atlas).filter((q) =>
    uvTileFace(q.uv, v.atlas) === 9);
  assert.ok(faq.length > 0, '全细节对照: 叶面落格 9(真身 meshChunk)');
  /* 降档冠面格号集合 ⊆ 全细节冠面格号集合(叶=9; 无新增格; 树干格 6/7 =
     tiles[5] {top:6, side:7, bottom:6} WA-5 原分辨率保留面) */
  const lodTiles = new Set(aq.map((q) => uvTileFace(q.uv, v.atlas)));
  for (const t of lodTiles) {
    assert.ok(faq.some((q) => uvTileFace(q.uv, v.atlas) === t) ||
        [6, 7, 0, 1].indexOf(t) >= 0 || t === 9,
    '降档冠面格 ' + t + ' 与全细节同源(格 9 或树干 6/7 或草地格)');
  }
  /* F-4/WA-5: 树干原分辨率保留 — 木头格(顶 6/侧 7, 探针锚 tiles[5])的面在
     降档输出中存在。1×1 树干在 2×2 粗格占比恒 1/4 < 1/2, 若进代表块票选
     必被占比判空吞噬 → 树干整体消失 = F-4「保持 1 格粗, 把冠托住」违规
     (走查判据「树冠还是冠: 悬在树干上」正面暴露)。 */
  const trunkFaces = aq.filter((q) => [6, 7].indexOf(uvTileFace(q.uv, v.atlas)) >= 0);
  assert.ok(trunkFaces.length > 0,
      '树干格 6/7 降档输出面数 ' + trunkFaces.length + ' > 0(WA-5 原分辨率保留; ' +
      '占比判空吞噬必红)');
  /* 树干 1 格粗(F-4「不归并成 N 格粗的柱子」): 树干侧面在水平面的跨度恰 1 格 */
  const trunkSides = trunkFaces.filter((q) => q.normal[1] === 0);
  for (const q of trunkSides) {
    const xs = q.pos.map((p) => p[0]);
    const zs = q.pos.map((p) => p[2]);
    const spanH = Math.max(...xs) - Math.min(...xs) + (Math.max(...zs) - Math.min(...zs));
    assert.ok(spanH <= 1 + 1e-9,
        '树干侧柱水平跨度 ' + spanH + ' ≤ 1 格(原分辨率, 不归并成 N 格粗柱)');
  }
});

test('同源规则 1(结构): 图集源的面进纯色通道 = 0(T-W2c 验收项; 闸3 结构层)', () => {
  /* pack 含 图集源(草1/木5/叶7) + 纯色源(现选 plainId) + 水24, 全输出过闸 */
  const plain = v.plainId;
  assert.ok(plain > 0, '找到纯色源 id(探针现选, 实得 ' + plain + ')');
  const pack = mkPack((set, setLv) => {
    for (let x = 0; x < 16; x++) {
      for (let z = 0; z < 16; z++) {
        set(x, 24, z, x < 8 ? 1 : plain); /* 左草(图集) 右纯色源 */
      }
    }
    for (let x = 5; x <= 9; x++) {
      for (let z = 5; z <= 9; z++) {
        set(x, 25, z, 24); setLv(x, 25, z, 0);
      }
    }
  });
  const geo = flat(need(v.meshChunk, 'meshChunk')(pack, opts()));
  /* solid 通道颜色集合中, 不含任何「pack 内图集源 id」的 faceColor 值。
     判据 = 三通道比值全落 tint 窗(单通道比值窗会误伤纯色源: 红砖 id9 的
     R 通道与草 side 比值可落窗, G/B 远出 — 三通道全窗才锁定「同源色」) */
  const atlasIds = [1]; /* 本 pack 的图集源: 草 1(水走 glass 通道, 不算纯色化) */
  const sq = quads(geo.solid);
  for (const q of sq) {
    for (const id of atlasIds) {
      const fc = need(v.faceColor, 'faceColor')(id, [0, 0, 1]);
      /* 还原 tint 后三通道全比对(允许 tint ∈ [0.92, 1.04] 倍差内全中 → 违规) */
      const ratio = [0, 1, 2].map((k) => q.color[k] / fc[k]);
      const isGrass = ratio.every((r) => r > 0.9 && r < 1.06);
      assert.ok(!isGrass,
          'solid 通道混入图集源(草)色值 → 违规(实 ' + q.color + ', 三通道比值 ' +
          ratio.map((r) => r.toFixed(3)).join('/') + ')');
    }
  }
});

test('同源规则 3(纯色源): 色值 = faceColor × 世界锚定 tint(与全细节同一哈希)', () => {
  const plain = v.plainId;
  const pack = mkPack((set) => {
    for (let x = 0; x < 16; x++) {
      for (let z = 0; z < 16; z++) set(x, 24, z, plain);
    }
  });
  const geo = flat(need(v.meshChunk, 'meshChunk')(pack, opts()));
  const tops = quads(geo.solid).filter((q) => q.normal[1] === 1);
  assert.ok(tops.length >= 8 / N * 8 / N,
      '纯色平地顶面粗块数 ≥ (8/N)²(' + tops.length + ')');
  const fc = need(v.faceColor, 'faceColor')(plain, [0, 1, 0]);
  for (const q of tops) {
    /* 世界锚定: 取该面任一顶点世界坐标验 tint(mesh-core.js:658 同式) */
    const wx = Math.floor(q.pos[0][0]); const wz = Math.floor(q.pos[0][2]);
    const y = Math.floor(q.pos[0][1]) - 1; /* 面顶点 y = 层顶 = 块 y+1 */
    const tint = 0.92 + need(v.hashRand, 'hashRand')(wx * 3 + wz, y) * 0.12;
    assert.ok(Math.abs(q.color[0] - fc[0] * tint) < 1e-6 &&
        Math.abs(q.color[1] - fc[1] * tint) < 1e-6 &&
        Math.abs(q.color[2] - fc[2] * tint) < 1e-6,
    '顶面色 = faceColor×hashRand(世界锚) (实 ' + q.color + ' 期望 ' +
        [fc[0] * tint, fc[1] * tint, fc[2] * tint] + ')');
    break; /* 逐面同式, 抽首面即证同式(其余面同构) */
  }
  /* 静止世界锚定: 同一面两次构建颜色逐字节一致(无随时间/视角噪声 — §3.3 规则 3) */
  const geo2 = flat(need(v.meshChunk, 'meshChunk')(pack, opts()));
  assert.deepStrictEqual(geo.solid.colors, geo2.solid.colors,
      '同 pack 两次出网格颜色逐字节一致(世界锚定, 无时变噪声)');
});

/* ---------- 竖向不归并(WA-3) + F-3 冠悬空 + T13 高塔疫苗 ---------- */

test('竖向不归并: 冠悬空不落地; 无跨 ≥3 格的竖直高面(T13「高塔抬升」疫苗)', () => {
  const geo = flat(need(v.meshChunk, 'meshChunk')(mkTree(), opts()));
  const all = quads(geo.atlas).concat(quads(geo.solid));
  /* 冠面(叶格 9)的最低顶点 y: 输入冠底 y27 → 冠面 y ≥ 27(容差 1 格 = §3.4 T-2 判据) */
  const leafYs = [];
  for (const q of quads(geo.atlas)) {
    if (uvTileFace(q.uv, v.atlas) === 9) {
      for (const p of q.pos) leafYs.push(p[1]);
    }
  }
  const minY = Math.min(...leafYs);
  assert.ok(minY >= 26.5,
      '冠底最低点 ' + minY + ' ≥ 26.5(输入冠底 y27, 容差 1 格 — F-3 冠悬空; ' +
      'T13 拉地=高塔形态必红)');
  /* 高塔疫苗: 无任何竖直 quad 跨高 ≥ 3 格(输入最高内容 6 格/层; 旧降档的
     「地面拉到冠顶」会产生跨 5 格的单一竖面) */
  for (const q of all) {
    if (q.normal[1] !== 0) continue;
    const ys = q.pos.map((p) => p[1]);
    const span = Math.max(...ys) - Math.min(...ys);
    assert.ok(span < 3, '竖直面跨高 ' + span + ' < 3 格(竖向不归并; T13 裙边高塔必红)');
  }
});

/* ---------- F-1 地表高度取粗格内真实高度(不插值不抬升) ---------- */

test('F-1: 平地顶面恒 y=25; 含台阶粗格顶面 ∈ 真实高度集合(无插值值)', () => {
  const pack = mkPack((set) => {
    for (let x = 0; x < 16; x++) {
      for (let z = 0; z < 16; z++) set(x, 24, z, 1);
    }
    set(8, 25, 8, 1); /* 一格台阶(格 (8,8) 地表抬到 y25) */
  });
  const geo = flat(need(v.meshChunk, 'meshChunk')(pack, opts()));
  const tops = quads(geo.atlas).filter((q) => q.normal[1] === 1);
  assert.ok(tops.length > 0, '有顶面输出');
  const ys = tops.map((q) => q.pos[0][1]);
  const distinct = [...new Set(ys)].sort();
  for (const y of distinct) {
    /* 真实存在过的高度: 格 y24 顶 = 25; 格 y25 顶 = 26(W1-2 F-1「粗格内真实
       存在过的高度之一 — 不插值、不整体抬高」) */
    assert.ok(y === 25 || y === 26,
        '顶面高度 ' + y + ' ∈ {25, 26}(真实层顶; 插值/抬升必红)');
  }
  assert.strictEqual(distinct[0], 25, '平地部分顶面恰 25(不抬高)');
});

/* ---------- F-5 雪盖: 顶面色源 = 雪(雪块/雪覆草格 32), 不露土斑 ---------- */

test('F-5: 雪原降档顶面全落雪格 32(雪块 54 与雪覆草 55 同源) — 无土格顶面', () => {
  const geo = flat(need(v.meshChunk, 'meshChunk')(mkSnow(), opts()));
  const tops = quads(geo.atlas).filter((q) => q.normal[1] === 1);
  assert.ok(tops.length > 0, '雪原有顶面输出(红)');
  for (const q of tops) {
    const tile = uvTileFace(q.uv, v.atlas);
    assert.strictEqual(tile, 32,
        '雪盖顶面格 ' + tile + ' = 32(雪块/雪覆草 top 同格, 探针锚; 泥土格 2 必红)');
  }
  /* 雪面不进纯色通道(雪块 54 是图集源 — T13 纯白大墙疫苗) */
  assert.ok(!geo.solid || quads(geo.solid).every((q) => {
    const fc = need(v.faceColor, 'faceColor')(54, [0, 1, 0]);
    const ratio = q.color[0] / fc[0];
    return !(ratio > 0.9 && ratio < 1.06);
  }), 'solid 通道无雪色面(「雪盖丢贴图成纯白墙」必红)');
});

/* ---------- F-7 水体: 玻璃通道透渲, 面高度 1 格精度, 岸线不漫 ---------- */

test('F-7: 水在玻璃通道(透渲), 无 solid 水面; 水面高度与全细节同式', () => {
  const geo = flat(need(v.meshChunk, 'meshChunk')(mkPond(), opts()));
  assert.ok(geo.glass && geo.glass.n > 0, '玻璃通道有输出(红)');
  const fc = need(v.faceColor, 'faceColor')(24, [0, 1, 0]);
  const gq = quads(geo.glass).filter((q) =>
    Math.abs(q.color[0] - fc[0]) < 1e-6 && Math.abs(q.color[1] - fc[1]) < 1e-6 &&
    Math.abs(q.color[2] - fc[2]) < 1e-6);
  assert.ok(gq.length > 0, '玻璃通道含水色面(tint=1 同 mesh-core.js:658)');
  /* 水顶面高度: 源 lv0 → (8-0)/renderDiv ≈ 8/9 格(renderDiv 探针真值) —
     与全细节 meshChunk 同式(mesh-core.js:498), 不漫到整格 */
  const hh = 8 / v.renderDiv;
  const topYs = gq.filter((q) => q.normal[1] === 1).map((q) => q.pos[0][1]);
  assert.ok(topYs.length > 0, '有水顶面');
  for (const y of topYs) {
    assert.ok(Math.abs(y - (25 + hh)) < 1e-6,
        '水顶面 y ' + y + ' = 25 + ' + hh.toFixed(4) + '(全细节同式, 1 格精度内)');
  }
  /* 无 solid 水面(水变成不透明色块 = F-7 ②违规必红) */
  if (geo.solid) {
    for (const q of quads(geo.solid)) {
      assert.ok(!(Math.abs(q.color[0] - fc[0]) < 1e-6 &&
          Math.abs(q.color[2] - fc[2]) < 1e-6),
      'solid 通道无水色面(F-7「不变成不透明色块」)');
    }
  }
});

/* ---------- demoLodWallScan: 闸3 几何自检(正样本 0 + 三重疫苗) ---------- */

/* 手工通道构造: 一面竖直 quad 网格(列 x0.., 层 y0..), 单色 */
function mkWallChannel(color, x0, y0, cols, rows) {
  const positions = []; const normals = []; const colors = [];
  const indices = []; let n = 0;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const x = x0 + i; const yb = y0 + j;
      /* 朝 +x 的 1×1 竖面 */
      positions.push(x + 1, yb, 0, x + 1, yb, 1, x + 1, yb + 1, 1, x + 1, yb + 1, 0);
      for (let k = 0; k < 4; k++) normals.push(1, 0, 0);
      for (let k = 0; k < 4; k++) colors.push(color[0], color[1], color[2]);
      indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
      n += 4;
    }
  }
  return {positions, normals, colors, indices, n};
}

test('闸3 几何自检: 树冠+雪盖降档输出 0 处纯色大墙(正样本)', () => {
  if (!v.wallScan) {
    assert.fail('demo ③ 实现未落: ' + 'v.wallScan'); return;
  }
  const geo = flat(need(v.meshChunk, 'meshChunk')(mkTree(), opts()));
  const hits = flat(need(v.wallScan, 'wallScan')(
      {solid: geo.solid, glass: geo.glass},
      {blocks: v.blocksFace, atlas: v.atlas, minH: C.wallMinHeight, minArea: C.wallMinArea}));
  assert.strictEqual(hits.length, 0,
      '同源粗块输出零命中(图集源不降纯色 + 冠不落地 ⇒ 结构性无墙; ' +
      'T13 三层判据之②几何层)' + ' 实 ' + hits.length);
});

test('闸3 疫苗(树冠高塔): 纯叶色竖面 高4×宽8 → 命中 ≥1(旧 T13 形态必被抓)', () => {
  const leafColor = need(v.faceColor, 'faceColor')(7, [0, 0, 1]);
  const ch = mkWallChannel(leafColor, 0, 25, 8, 5); /* 高 5 ≥ 4, 面积 40 ≥ 32 */
  const hits = flat(need(v.wallScan, 'wallScan')(
      {solid: ch, glass: null},
      {blocks: v.blocksFace, atlas: v.atlas, minH: C.wallMinHeight, minArea: C.wallMinArea}));
  assert.ok(hits.length >= 1,
      '叶色 5×8 竖墙命中 ' + hits.length + ' 处(「纯绿无纹理方块墙」= T13 一手形态)');
});

test('闸3 疫苗(阈值): 高 3×宽 8(面积 24 < 32)与纯色源墙 → 均不命中(阈值有牙)', () => {
  const leafColor = need(v.faceColor, 'faceColor')(7, [0, 0, 1]);
  const small = mkWallChannel(leafColor, 0, 25, 8, 3); /* 高 3 < 4 */
  const h1 = flat(need(v.wallScan, 'wallScan')({solid: small, glass: null},
      {blocks: v.blocksFace, atlas: v.atlas, minH: 4, minArea: 32}));
  assert.strictEqual(h1.length, 0, '高 3 < minH 4 → 不命中(阈值下界有牙)' + ' 实 ' + h1.length);
  /* 纯色源大墙(石砖类)不命中 — 「新增」判据: 关态本就纯色的不算(W1-2 §3.4) */
  const plain = v.plainId;
  const plainColor = need(v.faceColor, 'faceColor')(plain, [0, 0, 1]);
  const big = mkWallChannel(plainColor, 0, 25, 8, 5);
  const h2 = flat(need(v.wallScan, 'wallScan')({solid: big, glass: null},
      {blocks: v.blocksFace, atlas: v.atlas, minH: 4, minArea: 32}));
  assert.strictEqual(h2.length, 0,
      '纯色源(无图集格 id ' + plain + ')的竖墙不命中(排除本就纯色的建筑件)' + ' 实 ' + h2.length);
});

/* ---------- demoLodFormCheck: 表 FORM 结果自检(正样本零违规 + 疫苗) ---------- */

test('demoLodFormCheck: 树+雪+水混合场景降档输出零违规(门槛自测留痕面)', () => {
  if (!v.formCheck) {
    assert.fail('demo ③ 实现未落: ' + 'v.formCheck'); return;
  }
  /* 混合 pack: 雪原 + 树 + 池(五类内容的地形/树冠/雪盖/水四类齐 — §7.1 home 图原则) */
  const pack = mkPack((set, setLv) => {
    for (let x = 0; x < 16; x++) {
      for (let z = 0; z < 16; z++) set(x, 24, z, z < 8 ? 54 : 1);
    }
    for (let y = 25; y <= 27; y++) set(4, y, 4, 5); /* 树干(雪原侧) */
    for (let x = 3; x <= 5; x++) {
      for (let z = 3; z <= 5; z++) {
        if (!(x === 4 && z === 4)) set(x, 26, z, 74);
      }
    }
    for (let x = 10; x <= 13; x++) {
      for (let z = 10; z <= 13; z++) {
        set(x, 25, z, 24); setLv(x, 25, z, 0);
      }
    }
  });
  const geo = flat(need(v.meshChunk, 'meshChunk')(pack, opts()));
  const r = flat(need(v.formCheck, 'formCheck')(pack, geo, {blocks: v.blocksFace, atlas: v.atlas, n: N}));
  assert.strictEqual(r.ok, true,
      '混合场景零违规(实 ' + JSON.stringify(r.violations) + ')');
  assert.strictEqual(r.violations.length, 0, '违规清单空' + ' 实 ' + r.violations.length);
});

test('demoLodFormCheck 疫苗: 冠层塌地(高塔形态)与地表抬升都被抓到(有牙自证)', () => {
  const pack = mkTree();
  /* 变异输出: 把冠面全部压到 y25(塌地) — 复用真实输出改 y */
  const good = flat(need(v.meshChunk, 'meshChunk')(pack, opts()));
  const bad = JSON.parse(JSON.stringify(good));
  for (const chKey of ['atlas', 'solid']) {
    const ch = bad[chKey];
    if (!ch) continue;
    for (let i = 0; i < ch.positions.length; i += 3) {
      if (ch.positions[i + 1] >= 27) ch.positions[i + 1] = 25; /* 冠压到 25 */
    }
  }
  const r = flat(need(v.formCheck, 'formCheck')(pack, bad, {blocks: v.blocksFace, atlas: v.atlas, n: N}));
  assert.strictEqual(r.ok, false, '冠塌地被抓(ok=false)');
  assert.ok(r.violations.length >= 1, '违规 ≥ 1(实 ' + r.violations.length + ')');
  assert.ok(r.violations.some((x) => x.rule === 'F-3' || x.rule === 'canopy'),
      '冠悬空规则命中(实 ' + r.violations.map((x) => x.rule).join(',') + ')');
  /* 变异输出 2: 地表顶面整体抬 2 格(「整体抬高」= F-1 违规) */
  const bad2 = JSON.parse(JSON.stringify(good));
  if (bad2.atlas) {
    for (let i = 0; i < bad2.atlas.positions.length; i += 3) {
      if (bad2.atlas.positions[i + 1] === 25) bad2.atlas.positions[i + 1] = 27;
    }
  }
  const r2 = flat(need(v.formCheck, 'formCheck')(pack, bad2, {blocks: v.blocksFace, atlas: v.atlas, n: N}));
  assert.strictEqual(r2.ok, false, '地表抬升被抓(ok=false)');
});

/* ---------- R2'(补充评审): formCheck 补三规则 — F-0 拼缝 / F-6 建筑轮廓 /
   F-3 冠幅(spec §3.5「写成世界坐标量的几条由降档网格输出自检核」) ---------- */

/* 场景: 草地 y24 + 树(干 y25..27 @(7,7), 冠 y26..28 3×3 角缺) + 建筑
   (木板 y25 @(10,10)(11,10)(10,11)(11,11) → 粗格 (5,5); 圆石 y25 @(13,13)
   → 粗格 (6,6))。叶粗格集 L_in = {(3,3) 3/4, (4,3) 2/4, (3,4) 2/4}。 */
const mkMixed = () => mkPack((set) => {
  for (let x = 0; x < 16; x++) {
    for (let z = 0; z < 16; z++) set(x, 24, z, 1);
  }
  for (let y = 25; y <= 27; y++) set(7, y, 7, 5);
  for (let y = 26; y <= 28; y++) {
    for (let x = 6; x <= 8; x++) {
      for (let z = 6; z <= 8; z++) {
        if (!(x === 7 && z === 7)) set(x, y, z, 7);
      }
    }
  }
  for (const [x, z] of [[10, 10], [11, 10], [10, 11], [11, 11]]) set(x, 25, z, 6);
  set(13, 25, 13, 4);
});

test('F-6/F-3width/F-0: 建筑+树混合场景 formCheck 零违规(三规则正样本)', () => {
  if (!v.formCheck) {
    assert.fail('demo ③ 实现未落: ' + 'v.formCheck'); return;
  }
  const pack = mkMixed();
  const geo = flat(need(v.meshChunk, 'meshChunk')(pack, opts()));
  const bTiles = {};
  bTiles[v.atlas.tiles[6]] = true; /* 木板格号(数据驱动, 不写死) */
  bTiles[v.atlas.tiles[4]] = true; /* 圆石格号 */
  const r = flat(need(v.formCheck, 'formCheck')(pack, geo,
      {blocks: v.blocksFace, atlas: v.atlas, n: N, buildingTiles: bTiles}));
  assert.strictEqual(r.ok, true,
      '混合场景三规则零违规(实 ' + JSON.stringify(r.violations) + ')');
});

test('F-6 疫苗: 建筑面挪 2 粗格 → 抓到(轮廓保形 ≤1 粗格)', () => {
  const pack = mkMixed();
  const good = flat(need(v.meshChunk, 'meshChunk')(pack, opts()));
  const bTiles = {};
  bTiles[v.atlas.tiles[6]] = true;
  bTiles[v.atlas.tiles[4]] = true;
  /* 变异: 木板格号面平移 +4 格(2 粗格) — 输出粗格 ∉ 输入建筑粗格集 */
  const bad = JSON.parse(JSON.stringify(good));
  let moved = 0;
  for (let i = 0; i < bad.atlas.n; i += 4) {
    const uv = [[bad.atlas.uvs[i * 2], bad.atlas.uvs[i * 2 + 1]],
      [bad.atlas.uvs[(i + 1) * 2], bad.atlas.uvs[(i + 1) * 2 + 1]],
      [bad.atlas.uvs[(i + 2) * 2], bad.atlas.uvs[(i + 2) * 2 + 1]],
      [bad.atlas.uvs[(i + 3) * 2], bad.atlas.uvs[(i + 3) * 2 + 1]]];
    if (uvTileFace(uv, v.atlas) === v.atlas.tiles[6]) {
      for (let k = 0; k < 4; k++) bad.atlas.positions[(i + k) * 3] += 4;
      moved++;
    }
  }
  assert.ok(moved > 0, '变异面存在(木板格号面 ' + moved + ' 个)');
  const r = flat(need(v.formCheck, 'formCheck')(pack, bad,
      {blocks: v.blocksFace, atlas: v.atlas, n: N, buildingTiles: bTiles}));
  assert.strictEqual(r.ok, false, '建筑挪位被抓(ok=false)');
  assert.ok(r.violations.some((x) => x.rule === 'F-6'),
      'F-6 命中(实 ' + r.violations.map((x) => x.rule).join(',') + ')');
});

test('F-3width 疫苗: 叶面挪到非叶粗格 → 抓到(冠幅变化 ≤1 粗格, 不外扩)', () => {
  const pack = mkMixed();
  const good = flat(need(v.meshChunk, 'meshChunk')(pack, opts()));
  /* 变异: 叶格 9 面平移 +4 z — 输出叶粗格 ∉ 输入叶占比 ≥1/2 粗格集 */
  const bad = JSON.parse(JSON.stringify(good));
  let moved = 0;
  for (let i = 0; i < bad.atlas.n; i += 4) {
    const uv = [[bad.atlas.uvs[i * 2], bad.atlas.uvs[i * 2 + 1]],
      [bad.atlas.uvs[(i + 1) * 2], bad.atlas.uvs[(i + 1) * 2 + 1]],
      [bad.atlas.uvs[(i + 2) * 2], bad.atlas.uvs[(i + 2) * 2 + 1]],
      [bad.atlas.uvs[(i + 3) * 2], bad.atlas.uvs[(i + 3) * 2 + 1]]];
    if (uvTileFace(uv, v.atlas) === 9) {
      for (let k = 0; k < 4; k++) bad.atlas.positions[(i + k) * 3 + 2] += 4;
      moved++;
    }
  }
  assert.ok(moved > 0, '变异面存在(叶面 ' + moved + ' 个)');
  const r = flat(need(v.formCheck, 'formCheck')(pack, bad,
      {blocks: v.blocksFace, atlas: v.atlas, n: N}));
  assert.strictEqual(r.ok, false, '冠幅外扩被抓(ok=false)');
  assert.ok(r.violations.some((x) => x.rule === 'F-3-width'),
      'F-3 冠幅规则命中(实 ' + r.violations.map((x) => x.rule).join(',') + ')');
});

test('F-0 疫苗: 边界粗格顶面抬 2 格 → 抓到(拼缝台阶 ≤1 格)', () => {
  const pack = mkMixed();
  const good = flat(need(v.meshChunk, 'meshChunk')(pack, opts()));
  /* 变异: 粗格 (0,0)(边界粗格 CX=0 且 CZ=0)的顶面 y25 → 27(台阶 2 格) */
  const bad = JSON.parse(JSON.stringify(good));
  let moved = 0;
  for (let i = 0; i < bad.atlas.n; i += 4) {
    const ys = [0, 1, 2, 3].map((c) => bad.atlas.positions[(i + c) * 3 + 1]);
    const px = Math.min(...[0, 1, 2, 3].map((c) => bad.atlas.positions[(i + c) * 3]));
    const pz = Math.min(...[0, 1, 2, 3].map((c) => bad.atlas.positions[(i + c) * 3 + 2]));
    if (bad.atlas.normals[i * 3 + 1] === 1 && px < 3 && pz < 3 &&
        ys.every((y) => y === 25)) {
      for (let k = 0; k < 4; k++) bad.atlas.positions[(i + k) * 3 + 1] = 27;
      moved++;
    }
  }
  assert.ok(moved > 0, '变异面存在(粗格 (0,0) 顶面 ' + moved + ' 个)');
  const r = flat(need(v.formCheck, 'formCheck')(pack, bad,
      {blocks: v.blocksFace, atlas: v.atlas, n: N}));
  assert.strictEqual(r.ok, false, '拼缝台阶被抓(ok=false)');
  assert.ok(r.violations.some((x) => x.rule === 'F-0'),
      'F-0 拼缝规则命中(实 ' + r.violations.map((x) => x.rule).join(',') + ')');
});
