'use strict';
/* 贴图图集 (js/texture-atlas.js) 单测 — node --test (零依赖)
   运行: node --test test/texture-atlas.test.js
   加载器与 mesh-core.test.js 同惯例: config.js + texture-atlas.js
   (+ mesh-core.js, 接线段) 依序共享词法环境。
   被测 seam: TextureAtlas.layout(布局唯一权威, MeshCore opts.atlas 载荷) /
   paintAll(确定性像素纯函数) / tileUV(格→UV 矩形) /
   makeCanvas(doc 桩注入 — mode-kit.test.js 先例)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadAtlas() {
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'shape-core.js', 'texture-atlas.js', 'mesh-core.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext(
      'globalThis.__t = { TextureAtlas, MeshCore, BLOCKS,' +
      ' B_COAL_ORE, B_GRASS_TUFT, B_FURNACE, B_TORCH, B_SAPLING,' +
      ' B_BED, B_BED_FOOT, B_ICE, B_SNOWY_GRASS, B_DEAD_BUSH, B_ORCHID,' +
      ' B_OBSIDIAN, B_GLOWSTONE, B_PORTAL, B_PORTAL_DIM, B_LOOT_CHEST, B_LOOT_CHEST_SMALL,' +
      ' B_ANCIENT_DEBRIS, B_SNOWY_LEAVES, B_ROOF_TILE, B_GATE_SIGN,' +
      ' B_CAMPFIRE, B_CAMPFIRE_OUT, B_PINE_LEAVES, B_BEDROCK };', ctx);
  return ctx.__t;
}

/* 布局条目 → 该方块引用的全部格号(number 简写=全格同图; 分面条目=top/side/bottom;
   部件表条目(R-2 v1.10)=logEnd/logSide/top/side——bottom 可缺(篝火贴地跳底面,
   底面永不取格), 缺键滤掉防 usedTiles 覆盖面循环拿 undefined) */
function tileSet(t, id) {
  const e = t.TextureAtlas.layout.tiles[id];
  assert.ok(e, '方块 ' + id + '(' + (t.BLOCKS[id] ? t.BLOCKS[id].name : '?') + ') 应在图集布局中');
  if (typeof e === 'number') return [e];
  return [e.top, e.side, e.bottom, e.logEnd, e.logSide].filter((x) => x !== undefined);
}

/* 全部被引用的格号去重 */
function usedTiles(t) {
  const out = new Set();
  for (const id in t.TextureAtlas.layout.tiles) {
    if (!Object.prototype.hasOwnProperty.call(t.TextureAtlas.layout.tiles, id)) continue;
    for (const idx of tileSet(t, id)) out.add(idx);
  }
  return out;
}

/* 从整图像素里抠出某格的 16×16 像素(网格布局: idx 行优先) */
function tilePixels(t, all, idx) {
  const L = t.TextureAtlas.layout; const T = 16;
  const c = idx % L.cols; const r = Math.floor(idx / L.cols);
  const out = [];
  for (let y=0; y<T; y++) {
    for (let x=0; x<T; x++) {
      const o = (((r*T+y)*L.cols*T) + c*T + x) * 4;
      out.push([all.pixels[o], all.pixels[o+1], all.pixels[o+2], all.pixels[o+3]]);
    }
  }
  return out;
}

/* ============ 布局 · 覆盖面 ============ */

test('布局: 新方块 36~62 每个都有格子且格号合法(未入集方块走纯色兜底)', () => {
  const t = loadAtlas();
  const count = t.TextureAtlas.count;
  /* 51=B_CHEST(引导链 v2) · 52=B_WOOL(F4) · 53=B_BED(床观感票: 床顶/床侧两张) ·
   * 54~62=生态地图(冒险模式设计稿 §6) *
   * 56=B_ICE 原钉「不入集走纯色兜底」(票据 T1 零新贴图红线)——2026-11-07 G3
   * 走查拍板反转入集画冰裂纹(原 glass 纯色半透在雪原读作「脏渍」; 73/74 先例
   * 第二次用户授权突破), 随手摘 glass 旗标走标准通道 */
  for (let id=36; id<=62; id++) {
    assert.ok(t.BLOCKS[id], 'id ' + id + ' 应在 BLOCKS 注册');
    for (const idx of tileSet(t, id)) {
      assert.ok(Number.isInteger(idx) && idx >= 0 && idx < count,
          '方块 ' + id + '(' + t.BLOCKS[id].name + ') 格号 ' + idx + ' 应在 [0,' + count + ')');
    }
  }
  assert.strictEqual(t.TextureAtlas.count, 86,
      '已绘制格数 = 86(PAINTERS 0~85 连续; 84=A3 松叶, 85=建造底层基岩)');
  const snowy = t.TextureAtlas.layout.tiles[t.B_SNOWY_GRASS];
  assert.notStrictEqual(snowy.top, snowy.side, '雪覆草顶(雪白)与侧(雪泥带)应分格');
  /* 覆雪树叶 74(世界边界 T12): 独立格位整格同图 — 与树叶 7(T_LEAVES)分格,
     与雪块(T_SNOW)也分格(三个观感各司其职) */
  const snowyLeaves = t.TextureAtlas.layout.tiles[t.B_SNOWY_LEAVES];
  assert.strictEqual(typeof snowyLeaves, 'number', '覆雪树叶整格同图(数值简写)');
  assert.notStrictEqual(snowyLeaves, t.TextureAtlas.layout.tiles[7], '覆雪树叶与树叶分格(白观感独立)');
  assert.notStrictEqual(snowyLeaves, t.TextureAtlas.layout.tiles[t.B_SNOW], '覆雪树叶与雪块分格(针叶底独立)');
  /* 冰 56(世界边界·T8 G3 走查拍板 2026-11-07): 整格同图入集 — 与雪块分格
     (淡蓝裂纹冰面观感独立, 原纯色半透在雪原读作「脏渍」的根治钉) */
  const ice = t.TextureAtlas.layout.tiles[t.B_ICE];
  assert.strictEqual(typeof ice, 'number', '冰整格同图入集(数值简写)');
  assert.notStrictEqual(ice, t.TextureAtlas.layout.tiles[t.B_SNOW], '冰与雪块分格(裂纹冰面独立)');
  const bed = t.TextureAtlas.layout.tiles[t.B_BED];
  assert.notStrictEqual(bed.top, bed.side, '床头顶(枕+毯)与侧(毯沿+木框)应分格(床观感票)');
  const foot = t.TextureAtlas.layout.tiles[t.B_BED_FOOT];
  assert.notStrictEqual(foot.top, bed.top, '床尾顶(全毯)与床头顶(枕+毯)应分格(两格床改版)');
  assert.strictEqual(foot.side, bed.side, '床侧两半共用一张毯木框图');
});

test('布局+像素: 战利品宝箱(71)入集 — 顶/侧分格红金配色, 全不透明(den-nest §7.5 D16)', () => {
  const t = loadAtlas();
  const e = t.TextureAtlas.layout.tiles[t.B_LOOT_CHEST];
  assert.ok(e && typeof e === 'object' && e.top != null && e.side != null,
      '宝箱应分面(top/side)入图集');
  assert.notStrictEqual(e.top, e.side, '顶盖(金边框+扣横条)与侧(金箍带+锁扣)应分格');
  assert.strictEqual(e.bottom, e.side, '底面几乎不可见复用侧格(箱子 51 同款省格)');
  /* 低档奖励箱 72(D18): 单格低档款复用 71 红金同格——映射全同零新增格位 */
  const sm = t.TextureAtlas.layout.tiles[t.B_LOOT_CHEST_SMALL];
  assert.deepStrictEqual(sm, e, '72 与 71 同图集映射(top/side/bottom 全同, 零新增格位)');
  for (const idx of [e.top, e.side]) {
    assert.ok(Number.isInteger(idx) && idx >= 0 && idx < t.TextureAtlas.count,
        '格号 ' + idx + ' 应在 [0,' + t.TextureAtlas.count + ')');
  }
  /* 红金经典配色: 实心立方体全不透明(与 bed 薄块镂空不同族); 侧格中部=锁座金,
     上下箍带金, 箱体红(R 分量显著高于 G/B); 顶格边框金 */
  const all = t.TextureAtlas.paintAll();
  const px = (idx) => tilePixels(t, all, idx);
  for (const idx of [e.top, e.side]) {
    for (const p of px(idx)) assert.strictEqual(p[3], 255, '宝箱像素应全不透明');
  }
  const side = px(e.side);
  const at = (x, y) => side[y * 16 + x];
  assert.ok(at(3, 8)[0] > 120 && at(3, 8)[1] < 100, '箱体红(canvas 行 8 列 3=R 主导)');
  assert.ok(at(3, 1)[0] > 190 && at(3, 1)[1] > 140, '上箍带金(canvas 行 1)');
  assert.ok(at(3, 13)[0] > 190 && at(3, 13)[1] > 140, '下箍带金(canvas 行 13)');
  assert.ok(at(6, 7)[0] > 170 && at(6, 7)[2] < 100, '中央锁座金(canvas 行 7 列 6)');
  assert.ok(at(7, 8)[0] > 240 && at(7, 8)[2] > 120, '锁眼高光(canvas 行 8 列 7)');
  const top = px(e.top);
  assert.ok(top[4 * 16 + 8][0] > 120 && top[4 * 16 + 8][1] < 100, '盖面红(行 4, 金框之外)');
  assert.ok(top[8 * 16 + 3][0] > 170 && top[8 * 16 + 3][2] < 100, '中央扣横条金(行 8 列 3)');
  assert.ok(top[8 * 16 + 0][0] > 190 && top[8 * 16 + 0][1] > 140, '盖沿金边框(canvas 行 0)');
  /* mesh 接线: 标准图集立方体通道(零特殊几何), 两格相邻共面剔除 10 面 */
  const p = mkPack(1);
  p.set(8, 5, 8, t.B_LOOT_CHEST);
  p.set(9, 5, 8, t.B_LOOT_CHEST);
  const r = t.MeshCore.meshChunk(p, atlasOpt(t));
  assert.strictEqual(r.solid, null, '入集宝箱走图集通道');
  assert.strictEqual(quads(r.atlas), 10, '双格立方体邻面剔除(6+6-2)');
});

test('布局: 黑巢地上件入集(den-nest §2.1) — 苔石/黑曜石/发光岩各占一格; 门面/熄门回退玻璃通道不入集', () => {
  const t = loadAtlas();
  /* 苔石 14(存量装饰)与下界系 31/34 此前走 faceColor 纯色兜底——
     「黑巢读不出黑」的根因; 入集后黑巢丘体与门框贴图(巢穴观感票) */
  const ids = [14, t.B_OBSIDIAN, t.B_GLOWSTONE];
  const seen = new Set();
  for (const id of ids) {
    for (const idx of tileSet(t, id)) {
      assert.ok(Number.isInteger(idx) && idx >= 0 && idx < t.TextureAtlas.count,
          '方块 ' + id + '(' + t.BLOCKS[id].name + ') 格号合法');
      assert.ok(!seen.has(idx), '黑巢件格号不串格: ' + id);
      seen.add(idx);
    }
  }
  assert.strictEqual(seen.size, 3, '三件各占一格(不共图)');
  /* 门面/熄门不入集(贴图三试三否, 2026-10-30 拍板回退): glass 旗标走玻璃
     通道平紫半透明(贴图前观感, 2 格门/3 格门天然均匀)——回退守门断言 */
  assert.ok(!(t.B_PORTAL in t.TextureAtlas.layout.tiles), '门面不入图集');
  assert.ok(!(t.B_PORTAL_DIM in t.TextureAtlas.layout.tiles), '熄门不入图集');
  const p = mkPack(1);
  p.set(8, 5, 8, t.B_PORTAL);
  const r = t.MeshCore.meshChunk(p, atlasOpt(t));
  assert.strictEqual(r.atlas, null, '门面走玻璃纯色通道');
  assert.strictEqual(quads(r.glass), 6, '门面 6 面玻璃渲染(平紫半透明)');
});

test('像素: 黑巢件不透明口径 — 苔石/黑曜石/发光岩全不透明(门面已回退玻璃通道不入集)', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  const L = t.TextureAtlas.layout;
  for (const id of [14, t.B_OBSIDIAN, t.B_GLOWSTONE]) {
    const px = tilePixels(t, all, L.tiles[id]);
    for (let i=0; i<px.length; i++) {
      assert.strictEqual(px[i][3], 255,
          '方块 ' + id + '(' + t.BLOCKS[id].name + ') 像素 ' + i + ' 应全不透明');
    }
  }
  /* 门面/熄门不再有图集格(贴图回退): glass 通道纯色渲染, 无像素断言可写 */
  const obs = tilePixels(t, all, L.tiles[t.B_OBSIDIAN]);
  assert.ok(obs[8 * 16 + 8][2] > obs[8 * 16 + 8][0], '黑曜石蓝紫分量高于红(黑里透紫)');
});

test('布局: 存量升级款 1~8 入集; 草地与木头 top≠side(草顶/草侧 · 年轮/树皮分格)', () => {
  const t = loadAtlas();
  for (let id=1; id<=8; id++) tileSet(t, id); // 逐个断言在集
  const grass = t.TextureAtlas.layout.tiles[1];
  const log = t.TextureAtlas.layout.tiles[5];
  assert.notStrictEqual(grass.top, grass.side, '草地顶(绿斑)与侧(草沿泥壁)应分格');
  assert.notStrictEqual(log.top, log.side, '木头顶(年轮)与侧(树皮)应分格');
});

test('布局: 图集画布为正方形 2 的幂 — WebGL1 mipmap 约束(TNT 图集同款)', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  assert.strictEqual(all.w, all.h);
  assert.strictEqual(all.w & (all.w - 1), 0, all.w + ' 应为 2 的幂');
  assert.strictEqual(all.pixels.length, all.w * all.h * 4);
});

/* ============ UV · 不越界不重叠 ============ */

test('UV: 每个被引用的格 tileUV 落在 [0,1] 且两两不重叠', () => {
  const t = loadAtlas();
  const L = t.TextureAtlas.layout;
  const rects = new Map();
  for (const idx of usedTiles(t)) {
    const r = t.TextureAtlas.tileUV(idx);
    const [u0, v0, u1, v1] = r;
    assert.ok(u0 >= 0 && v0 >= 0 && u1 <= 1 && v1 <= 1 && u0 < u1 && v0 < v1,
        '格 ' + idx + ' 矩形应落在 [0,1]: ' + r);
    assert.ok(Math.abs((u1-u0) - 1/L.cols) < 1e-12 && Math.abs((v1-v0) - 1/L.rows) < 1e-12,
        '格 ' + idx + ' 应恰占一格(宽 1/cols 高 1/rows)');
    rects.set(idx, r);
  }
  for (const [a, ra] of rects) {
    for (const [b, rb] of rects) {
      if (a >= b) continue;
      const sep = ra[2] <= rb[0] || rb[2] <= ra[0] || ra[3] <= rb[1] || rb[3] <= ra[1];
      assert.ok(sep, '格 ' + a + ' 与 ' + b + ' 不应重叠');
    }
  }
});

/* ============ 确定性 · 逐像素一致 ============ */

test('确定性: 两次生成逐像素一致(噪点/斑点用种子化伪随机, 同 seed 同图)', () => {
  const t = loadAtlas();
  const a = t.TextureAtlas.paintAll();
  const b = t.TextureAtlas.paintAll();
  assert.strictEqual(a.pixels.length, b.pixels.length);
  for (let i=0; i<a.pixels.length; i++) {
    assert.strictEqual(a.pixels[i], b.pixels[i], '偏移 ' + i + ' 应逐像素一致');
  }
});

test('像素: 每个被引用格至少有一个非透明像素; 植物类有透明像素(alpha 裁切前提)', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  const alphaStats = (idx)=>{
    let opaque = 0; let hole = 0;
    for (const p of tilePixels(t, all, idx)) {
      if (p[3] === 255) opaque++; else if (p[3] === 0) hole++;
    }
    return {opaque, hole};
  };
  for (const idx of usedTiles(t)) {
    const s = alphaStats(idx);
    assert.ok(s.opaque > 0, '格 ' + idx + ' 不该全透明(手滑空格子)');
  }
  /* 十字面片方块(草丛/火把/树苗/枯灌木/三花)与树叶孔洞: 贴图带 alpha=0 区域,
     alphaTest 裁切后才呈"镂空植物"观感 — 全不透明即退化成实心纸片 */
  for (const id of [t.B_GRASS_TUFT, t.B_TORCH, t.B_SAPLING, 7,
    t.B_DEAD_BUSH, t.B_ORCHID]) {
    const idx = tileSet(t, id)[0];
    assert.ok(alphaStats(idx).hole > 0, '方块 ' + id + ' 的贴图应有透明像素');
  }
});

/* ============ meshChunk 接线 · 图集通道(第 4 通道, TNT 贴图通道同款思路) ============ */
/* pack 构造与 mesh-core.test.js 同构: 16×16 内部 + 边界圈, hashRand 固定 */
function mkPack(border) {
  const w = 16 + 2*border; const d = 16 + 2*border;
  return {
    cells: new Uint8Array(w*d*48), w, d, h: 48, border,
    bx: 100 - border, bz: 100 - border, yMax: 0,
    set(lx, y, lz, id) {
      this.cells[(y*this.d + lz)*this.w + lx] = id;
      if (id !== 0 && y > this.yMax) this.yMax = y;
    },
  };
}
const HR = ()=>0.5;
const atlasOpt = (t)=>({hashRand: HR, tntTiles: 4, atlas: t.TextureAtlas.layout});
const quads = (ch) => ch ? ch.indices.length/6 : 0;

test('meshChunk: 图集方块走 atlas 通道 — 煤矿立方体 6 面, UV 全落在煤矿格内', () => {
  const t = loadAtlas();
  const p = mkPack(1);
  p.set(8, 5, 8, t.B_COAL_ORE);
  const r = t.MeshCore.meshChunk(p, atlasOpt(t));
  assert.strictEqual(r.solid, null, '入集方块不再走纯色通道');
  assert.strictEqual(r.tnt, null);
  assert.strictEqual(quads(r.atlas), 6);
  const rect = t.TextureAtlas.tileUV(t.TextureAtlas.layout.tiles[t.B_COAL_ORE]);
  for (let i=0; i<r.atlas.uvs.length; i+=2) {
    const u = r.atlas.uvs[i]; const v = r.atlas.uvs[i+1];
    assert.ok(u >= rect[0]-1e-12 && u <= rect[2]+1e-12 && v >= rect[1]-1e-12 && v <= rect[3]+1e-12,
        'UV(' + u + ',' + v + ') 应落在煤矿格 ' + rect);
  }
});

test('meshChunk: 顶/侧/底分格 — 草地三面各归各格(草顶/草侧/泥土底)', () => {
  const t = loadAtlas();
  const p = mkPack(1);
  p.set(8, 5, 8, 1); // 草地
  const r = t.MeshCore.meshChunk(p, atlasOpt(t));
  assert.strictEqual(quads(r.atlas), 6);
  const e = t.TextureAtlas.layout.tiles[1];
  const inRect = (rect, uvs)=>uvs.every((q, i)=> i%2===0 ?
    q >= rect[0]-1e-12 && q <= rect[2]+1e-12 :
    q >= rect[1]-1e-12 && q <= rect[3]+1e-12);
  for (let q=0; q<r.atlas.indices.length; q+=6) {
    const ny = r.atlas.normals[r.atlas.indices[q]*3+1];
    const uvs = [];
    for (let c=0; c<4; c++) {
      const vi = r.atlas.indices[q+c];
      uvs.push(r.atlas.uvs[vi*2], r.atlas.uvs[vi*2+1]);
    }
    if (ny === 1) assert.ok(inRect(t.TextureAtlas.tileUV(e.top), uvs), '顶面应落草顶格');
    else if (ny === -1) assert.ok(inRect(t.TextureAtlas.tileUV(e.bottom), uvs), '底面应落泥土格');
    else assert.ok(inRect(t.TextureAtlas.tileUV(e.side), uvs), '侧面应落草侧格');
  }
});

test('meshChunk: opts 不带 atlas → 入集方块回落纯色通道(存量调用方零侵入)', () => {
  const t = loadAtlas();
  const p = mkPack(1);
  p.set(8, 5, 8, t.B_COAL_ORE);
  const r = t.MeshCore.meshChunk(p, {hashRand: HR, tntTiles: 4});
  assert.strictEqual(r.atlas, null);
  assert.strictEqual(quads(r.solid), 6, '无图集载荷时行为与存量一致');
});

test('meshChunk: 薄块图集走十字面片 — 草丛 2 面×正反共 4 面, 几何全高(UV 全落格)', () => {
  const t = loadAtlas();
  const p = mkPack(1);
  p.set(8, 5, 8, t.B_GRASS_TUFT); // thin 0.35 的草丛
  const r = t.MeshCore.meshChunk(p, atlasOpt(t));
  assert.strictEqual(r.solid, null, '图集薄块不再走实心通道的扁盒子');
  assert.strictEqual(quads(r.atlas), 4, '两个对角面各正反两绘(FrontSide 材质双面可见)');
  const ys = new Set();
  for (let i=1; i<r.atlas.positions.length; i+=3) ys.add(r.atlas.positions[i]);
  assert.ok(ys.has(5) && ys.has(6) && ys.size === 2, '面片占满格高, 视觉高度由贴图 alpha 裁切: ' + [...ys]);
  const rect = t.TextureAtlas.tileUV(t.TextureAtlas.layout.tiles[t.B_GRASS_TUFT]);
  for (let i=0; i<r.atlas.uvs.length; i+=2) {
    const u = r.atlas.uvs[i]; const v = r.atlas.uvs[i+1];
    assert.ok(u >= rect[0]-1e-12 && u <= rect[2]+1e-12 && v >= rect[1]-1e-12 && v <= rect[3]+1e-12,
        'UV(' + u + ',' + v + ') 应落在草丛格 ' + rect);
  }
});

test('meshChunk: 生态地图薄块(兰花)同走十字面片 — 4 面 UV 全落兰花格', () => {
  const t = loadAtlas();
  const p = mkPack(1);
  p.set(8, 5, 8, t.B_ORCHID); // thin 0.65 的兰花
  const r = t.MeshCore.meshChunk(p, atlasOpt(t));
  assert.strictEqual(r.solid, null, '新薄块与草丛同通道');
  assert.strictEqual(quads(r.atlas), 4);
  const rect = t.TextureAtlas.tileUV(t.TextureAtlas.layout.tiles[t.B_ORCHID]);
  for (let i=0; i<r.atlas.uvs.length; i+=2) {
    const u = r.atlas.uvs[i]; const v = r.atlas.uvs[i+1];
    assert.ok(u >= rect[0]-1e-12 && u <= rect[2]+1e-12 && v >= rect[1]-1e-12 && v <= rect[3]+1e-12,
        'UV(' + u + ',' + v + ') 应落在兰花格 ' + rect);
  }
});

test('meshChunk: 床(bed 旗标)走薄块扁盒图集通道 — 5 面盒(无底面), 高度 0.55, 顶/侧分格', () => {
  const t = loadAtlas();
  const p = mkPack(1);
  p.set(8, 5, 8, t.B_BED);
  const r = t.MeshCore.meshChunk(p, atlasOpt(t));
  assert.strictEqual(r.solid, null, '入集床不再走实心通道的纯色扁盒(床观感票)');
  assert.strictEqual(quads(r.atlas), 5, '扁盒跳底面(pushThin 同款): 顶 1 + 侧 4');
  const ys = new Set();
  for (let i=1; i<r.atlas.positions.length; i+=3) ys.add(r.atlas.positions[i]);
  assert.ok(ys.has(5) && ys.has(5.55) && ys.size === 2, '扁盒高度=thin 0.55, 实际 ' + [...ys]);
  const e = t.TextureAtlas.layout.tiles[t.B_BED];
  const topRect = t.TextureAtlas.tileUV(e.top);
  const sideRect = t.TextureAtlas.tileUV(e.side);
  for (let q=0; q<r.atlas.indices.length; q+=6) {
    const ny = r.atlas.normals[r.atlas.indices[q]*3+1];
    for (let c=0; c<4; c++) {
      const vi = r.atlas.indices[q+c];
      const u = r.atlas.uvs[vi*2]; const v = r.atlas.uvs[vi*2+1];
      if (ny === 1) {
        assert.ok(u >= topRect[0]-1e-12 && u <= topRect[2]+1e-12 &&
            v >= topRect[1]-1e-12 && v <= topRect[3]+1e-12, '顶面应落床顶格(枕+毯)');
      } else {
        assert.ok(u >= sideRect[0]-1e-12 && u <= sideRect[2]+1e-12, '侧面 u 应落床侧格');
        /* 比例窗: 侧面只采 tile 顶部 h=0.55 段(v ∈ [v0+0.45dv, v0+dv], MC 床侧
           [0,0,16,9] 比例窗同口径) — 断言既不越格也不采到 tile 下半木框段 */
        assert.ok(v >= sideRect[1] + 0.44/16 - 1e-12 && v <= sideRect[3] + 1e-12,
            '侧面 v 应采格顶 0.55 段, 实际 ' + v + ' 窗底 ' + (sideRect[1] + 0.45/16));
      }
    }
  }
});

test('meshChunk: 床头枕向按床尾方位旋转 — 床尾在东则枕贴西缘(取向不存档, 世界状态派生)', () => {
  const t = loadAtlas();
  const p = mkPack(1);
  p.set(8, 5, 8, t.B_BED); /* 床头 */
  p.set(9, 5, 8, t.B_BED_FOOT); /* 床尾在东 → 枕应朝西(rot3) */
  const r = t.MeshCore.meshChunk(p, atlasOpt(t));
  const e = t.TextureAtlas.layout.tiles[t.B_BED];
  const rect = t.TextureAtlas.tileUV(e.top);
  for (let q=0; q<r.atlas.indices.length; q+=6) {
    if (r.atlas.normals[r.atlas.indices[q]*3+1] !== 1) continue; /* 只看顶面 */
    const u0 = r.atlas.uvs[r.atlas.indices[q]*2];
    if (u0 < rect[0] - 1e-9 || u0 > rect[2] + 1e-9) continue; /* 床尾顶面(另一张格)跳过, 只量床头顶 */
    for (let c=0; c<4; c++) {
      const vi = r.atlas.indices[q+c];
      const vx = r.atlas.positions[vi*3] - p.bx; /* 局部 lx(世界坐标含 bx=99 偏移) */
      const tileV = (r.atlas.uvs[vi*2+1] - rect[1]) * 16; /* tile 内 v: 枕带=行0-3 → v∈[12/16,1] */
      if (vx < 8.5) { // 西缘角点(cor0=0): rot3 采样 emitted v = 1 − faceUVu = 1 → 枕带
        assert.ok(tileV >= 12/16 - 1e-9, '西缘应采枕带(枕背对东床尾), 实际 ' + tileV);
      } else { // 东缘角点(cor0=1): emitted v = 0 → 毯身
        assert.ok(tileV <= 4/16 + 1e-9, '东缘应采毯身(朝床尾), 实际 ' + tileV);
      }
    }
  }
});

test('meshChunk: 床无图集注入回落实心通道纯色扁盒(存量行为零变化)', () => {
  const t = loadAtlas();
  const p = mkPack(1);
  p.set(8, 5, 8, t.B_BED);
  const r = t.MeshCore.meshChunk(p, {hashRand: HR, tntTiles: 4});
  assert.strictEqual(r.atlas, null);
  assert.strictEqual(quads(r.solid), 5, 'pushThin 扁盒跳底面: 顶 1 + 侧 4(存量口径)');
});

test('床贴图像素(床观感票): 床顶白枕在 canvas 顶行(=世界 −Z 北端)+毯身红; 床侧上毯下木框', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  const L = t.TextureAtlas.layout;
  const at = (px, x, y) => px[y * 16 + x];
  const top = tilePixels(t, all, L.tiles[t.B_BED].top);
  assert.strictEqual(at(top, 8, 1)[3], 255, '枕身像素不透明');
  assert.ok(at(top, 8, 1)[0] > 240 && at(top, 8, 1)[1] > 240, '枕身近白(canvas 行 0-2=北端)');
  assert.ok(at(top, 8, 10)[0] > 190 && at(top, 8, 10)[1] < 120, '毯身红(canvas 行 6-14)');
  const side = tilePixels(t, all, L.tiles[t.B_BED].side);
  assert.ok(at(side, 8, 1)[0] > 190 && at(side, 8, 1)[1] < 120, '侧上段毯沿红(几何采窗可见段)');
  assert.ok(at(side, 8, 6)[0] > 140 && at(side, 8, 6)[2] < 110, '侧下段木框棕(几何采窗可见段)');
});

test('meshChunk: 图集立方体邻面剔除同实心规则 — 相邻两煤矿共界面剔成 10 面', () => {
  const t = loadAtlas();
  const p = mkPack(1);
  p.set(8, 5, 8, t.B_COAL_ORE); p.set(9, 5, 8, t.B_COAL_ORE);
  assert.strictEqual(quads(t.MeshCore.meshChunk(p, atlasOpt(t)).atlas), 10);
});

/* ============ 画布壳 · doc 桩注入 ============ */

test('makeCanvas: doc 桩注入 — 尺寸按图集, putImageData 像素与 paintAll 一致', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  let captured = null; let created = 0;
  const ctxStub = {
    createImageData: (w, h)=>({width: w, height: h, data: new Uint8ClampedArray(w*h*4)}),
    putImageData: (img, x, y)=>{
      captured = {img, x, y};
    },
  };
  const canvasStub = {width: 0, height: 0, getContext: ()=>ctxStub};
  const docStub = {createElement: ()=>{
    created++; return canvasStub;
  }};
  const c = t.TextureAtlas.makeCanvas(docStub);
  assert.strictEqual(created, 1, '只创建一次画布');
  assert.strictEqual(c, canvasStub);
  assert.strictEqual(canvasStub.width, all.w);
  assert.strictEqual(canvasStub.height, all.h);
  assert.ok(captured, '应 putImageData 一次');
  for (let i=0; i<all.pixels.length; i++) {
    assert.strictEqual(captured.img.data[i], all.pixels[i], '画布像素应与 paintAll 一致(偏移 ' + i + ')');
  }
});

/* ============ 远古残骸(73, 装备系统 T7): 正典上下螺旋纹 ============ */

test('布局+像素: 远古残骸(73)入集 — 整格同图同心方环螺旋纹, 全不透明(装备系统 T7)', () => {
  const t = loadAtlas();
  const idx = t.TextureAtlas.layout.tiles[t.B_ANCIENT_DEBRIS];
  assert.strictEqual(typeof idx, 'number', '残骸整格同图(上下同纹, 数值简写)');
  const all = t.TextureAtlas.paintAll();
  const px = tilePixels(t, all, idx);
  for (const p of px) assert.strictEqual(p[3], 255, '残骸像素全不透明(实心立方)');
  /* 螺旋纹判据: 主对角线上亮环带与暗底交替落点(对角线切比雪夫环序:
     i≤7 → 7−i, i≥8 → i−8; 亮环钉在半径 1/5 → 采样点 2/6/9/13;
     亮度以 R 通道 66 为界——环色带 rng 抖动但两带间有缝) */
  for (const i of [2, 6, 9, 13]) {
    assert.ok(px[i * 16 + i][0] > 66, '对角线 ' + i + ' 应落亮环带(螺旋纹), R=' + px[i * 16 + i][0]);
  }
  for (const i of [0, 4, 15]) {
    assert.ok(px[i * 16 + i][0] < 66, '对角线 ' + i + ' 应落暗底(螺旋间隙), R=' + px[i * 16 + i][0]);
  }
});

/* ============ 覆雪树叶(74, 世界边界 T12): 深绿针叶底+白雪覆盖大部 ============ */

test('布局+像素: 覆雪树叶(74)入集 — 整格同图雪盖针叶底, 全不透明, 雪层覆盖过半(世界边界 T12)', () => {
  const t = loadAtlas();
  const idx = t.TextureAtlas.layout.tiles[t.B_SNOWY_LEAVES];
  assert.strictEqual(typeof idx, 'number', '覆雪树叶整格同图(数值简写)');
  const all = t.TextureAtlas.paintAll();
  const px = tilePixels(t, all, idx);
  for (const p of px) assert.strictEqual(p[3], 255, '覆雪树叶像素全不透明(实心立方, 与树叶 7 的孔洞透隙不同)');
  /* 覆雪判据(画师: 逐列雪深 9~14, 确定性): y≤8 恒在雪层内(depth≥9)、y≥15
     恒露针叶底(depth≤14)——雪是冷白 R>200 且 B>R(微蓝), 露绿 G>R(绿主导) */
  const at = (x, y) => px[y * 16 + x];
  for (const [x, y] of [[0, 2], [8, 2], [15, 2], [8, 8]]) {
    assert.ok(at(x, y)[0] > 200 && at(x, y)[2] >= at(x, y)[0],
        '雪层 (' + x + ',' + y + ') 应冷雪白 R>200/B≥R, 实测 R=' + at(x, y)[0] + ' B=' + at(x, y)[2]);
  }
  for (const [x, y] of [[0, 15], [8, 15], [15, 15]]) {
    assert.ok(at(x, y)[1] > at(x, y)[0], '底层 (' + x + ',' + y + ') 应露针叶绿(G>R), 实测 G=' + at(x, y)[1]);
  }
  let snowN = 0;
  for (const p of px) if (p[0] > 200) snowN++; /* 针叶底 R≤58, R>200 只命中雪 */
  assert.ok(snowN > 128, '雪覆盖过半(实测 ' + snowN + '/256, MC 覆雪针叶语言)');
});

/* ============ 门额牌面(80, 东带 v2 野心版 S2): 镇徽钟塔图+纯木底第二格位 ============ */

test('布局+像素: 门额牌(80)入集 — 60 号格镇徽钟塔图(西面) + 61 号格纯木底(其余五面), 逐像素规格直译(v2 S2)', () => {
  const t = loadAtlas();
  const L = t.TextureAtlas.layout;
  const e = L.tiles[t.B_GATE_SIGN];
  assert.ok(e && typeof e === 'object', '门额牌分面入集(西面图案/其余木底)');
  assert.strictEqual(e.side, 60, '门额牌西面图案格=60(59 后第一顺位, pixel-spec §5)');
  assert.strictEqual(e.back, 61, '门额牌其余五面纯木底格=61(design-lead 预授权第二格位)');
  assert.strictEqual(e.top, 61, '顶面=木底格');
  assert.strictEqual(e.bottom, 61, '底面=木底格');
  /* 陶橙瓦 79(S1)纯色行不入集——零贴图成本(S1 优先纯色行) */
  assert.ok(!(t.B_ROOF_TILE in L.tiles), '陶橙瓦不入图集(纯色行 faceColor 兜底)');
  const all = t.TextureAtlas.paintAll();
  const px = tilePixels(t, all, 60);
  /* 色板(pixel-spec §1 锁): W 牌木底/D 深木缝线/B 塔身暖褐/R 瓦顶陶橙/G 顶钟暖金 */
  const W = [200, 152, 88]; const D = [146, 109, 60]; const B = [139, 90, 60];
  const R = [217, 122, 74]; const G = [227, 178, 60];
  const rgb = (p) => [p[0], p[1], p[2]];
  const at = (x, y) => px[y * 16 + x];
  /* 全不透明(实心漆牌)+色数恰 5(底 2+图形 3, ≤5 红线) */
  const seen = new Set();
  for (const p of px) {
    assert.strictEqual(p[3], 255, '门额牌像素全不透明(实心漆牌无透隙)');
    seen.add(p[0] + ',' + p[1] + ',' + p[2]);
  }
  assert.strictEqual(seen.size, 5, '色数恰 5(实测 ' + seen.size + ')');
  /* 图案锚点(§2 逐像素网格直译): 金点/瓦顶两笔/塔身/塔门透出 */
  assert.deepStrictEqual(rgb(at(7, 1)), G, '顶钟金点(7,1)');
  assert.deepStrictEqual(rgb(at(8, 1)), G, '顶钟金点(8,1, 2px 横对居 x=7.5)');
  assert.deepStrictEqual(rgb(at(5, 2)), R, '瓦顶上笔左端(5,2)');
  assert.deepStrictEqual(rgb(at(10, 3)), R, '瓦顶上笔右端(10,3)');
  assert.deepStrictEqual(rgb(at(7, 3)), R, '瓦顶上笔盖过横缝 y3(镇徽漆在木作线之上)');
  assert.deepStrictEqual(rgb(at(4, 4)), R, '瓦顶下笔左端(4,4, 8 宽阶梯收分)');
  assert.deepStrictEqual(rgb(at(11, 5)), R, '瓦顶下笔右端(11,5)');
  assert.deepStrictEqual(rgb(at(6, 6)), B, '塔身左上(6,6, 4 宽 8 行主剪影)');
  assert.deepStrictEqual(rgb(at(9, 10)), B, '塔身右中(9,10)');
  assert.deepStrictEqual(rgb(at(7, 12)), W, '塔门木底透出(7,12, 底色透出=零新增色)');
  assert.deepStrictEqual(rgb(at(8, 13)), W, '塔门木底透出(8,13)');
  /* 木作线(planksBase 族): 横缝 4 行一板 + 竖缝错位 + 钉点 */
  assert.deepStrictEqual(rgb(at(0, 3)), D, '横缝板末行(0,3)');
  assert.deepStrictEqual(rgb(at(0, 7)), D, '横缝(0,7)');
  assert.deepStrictEqual(rgb(at(15, 11)), D, '横缝(15,11)');
  assert.deepStrictEqual(rgb(at(0, 15)), D, '横缝(0,15)');
  assert.deepStrictEqual(rgb(at(2, 0)), D, '竖缝 x2 板带 1(2,0..2)');
  assert.deepStrictEqual(rgb(at(13, 4)), D, '竖缝 x13 板带 2(13,4..6)');
  assert.deepStrictEqual(rgb(at(14, 1)), D, '钉点(14,1)');
  assert.deepStrictEqual(rgb(at(1, 13)), D, '钉点(1,13)');
  assert.deepStrictEqual(rgb(at(0, 0)), W, '牌角木底(0,0)');
  /* 61 号格: 纯木底平涂(五面木底 #C89858, 零噪声确定性) */
  const wood = tilePixels(t, all, 61);
  for (const p of wood) {
    assert.deepStrictEqual(rgb(p), W, '木底格纯 #C89858 平涂');
    assert.strictEqual(p[3], 255, '木底格全不透明');
  }
});

test('meshChunk: 门额牌竖板路径 — 专用小盒贴西缘, 西面 UV 落图案格其余落木底格, 垫块上底面剔除(v2 S2 火把/床双先例)', () => {
  const t = loadAtlas();
  assert.strictEqual(t.B_GATE_SIGN, 80, '前置: 门额牌 id=80');
  const L = t.TextureAtlas.layout;
  const e = L.tiles[t.B_GATE_SIGN];
  const rect = (idx) => t.TextureAtlas.tileUV(idx);
  const inRect = (r, uvs) => uvs.every((q, i) => i % 2 === 0 ?
    q >= r[0] - 1e-12 && q <= r[2] + 1e-12 : q >= r[1] - 1e-12 && q <= r[3] + 1e-12);
  /* 悬空孤牌: 6 面全绘(西面图案+东/南北/顶/底木底), 薄板贴西缘 thin=0.15 */
  let p = mkPack(1);
  p.set(8, 5, 8, t.B_GATE_SIGN);
  let r = t.MeshCore.meshChunk(p, atlasOpt(t));
  assert.strictEqual(r.solid, null, '入集门额牌不走纯色通道');
  assert.strictEqual(quads(r.atlas), 6, '悬空门额牌 6 面');
  const xs = new Set();
  const x0 = Math.floor(r.atlas.positions[0]);
  for (let i = 0; i < r.atlas.positions.length; i += 3) {
    xs.add(Math.round((r.atlas.positions[i] - x0) * 10000) / 10000);
  }
  assert.deepStrictEqual([...xs].sort(), [0, 0.15], '薄板贴西缘 x∈[0,0.15](竖立满格高/宽)');
  /* 分面 UV: 法线 -x 面(西面图案)落 60 号格; 其余面(东/南北/顶/底)落 61 号木底格 */
  const faces = new Map();
  for (let q = 0; q < r.atlas.indices.length; q += 6) {
    const vi = r.atlas.indices[q];
    const nx = r.atlas.normals[vi * 3]; const ny = r.atlas.normals[vi * 3 + 1];
    const nz = r.atlas.normals[vi * 3 + 2];
    const uvs = [];
    for (let c = 0; c < 4; c++) {
      const v = r.atlas.indices[q + c];
      uvs.push(r.atlas.uvs[v * 2], r.atlas.uvs[v * 2 + 1]);
    }
    faces.set(nx + ',' + ny + ',' + nz, uvs);
  }
  assert.ok(inRect(rect(e.side), faces.get('-1,0,0')), '西面 UV 落镇徽图案格(图案面朝西迎玩家)');
  for (const key of ['1,0,0', '0,0,-1', '0,0,1', '0,1,0', '0,-1,0']) {
    assert.ok(inRect(rect(e.back), faces.get(key)), '面 ' + key + ' UV 落纯木底格');
  }
  /* 西面 UV 满幅采样(整格图案, 非火把式采样窗): 四角恰贴格矩形四角 */
  const wr = rect(e.side);
  const wu = faces.get('-1,0,0');
  assert.ok(wu.some((q, i) => i % 2 === 0 && Math.abs(q - wr[0]) < 1e-9), '西面 U 贴格左缘');
  assert.ok(wu.some((q, i) => i % 2 === 0 && Math.abs(q - wr[2]) < 1e-9), '西面 U 贴格右缘');
  /* 垫块上(横梁语境): 底面贴实心剔除=5 面(火把 cullDown 同款, 防与梁顶 z-fight);
     垫块用 13 石砖(不入集走实心通道)——横梁同料, 若用 3 石头(在集)会混入图集通道 */
  p = mkPack(1);
  p.set(8, 5, 8, 13); /* 垫块=门洞横梁同位语境(石砖) */
  p.set(8, 6, 8, t.B_GATE_SIGN);
  r = t.MeshCore.meshChunk(p, atlasOpt(t));
  assert.strictEqual(quads(r.atlas), 5, '垫块上门额牌 5 面(底面剔除)');
  assert.strictEqual(quads(r.solid), 6, '垫块本体照常实心通道(牌不遮梁)');
});

/* ============ 门额牌竖板顶点光(2026-11-23 贴柱缝黑面裁定翻新): 取自身格(H2 透光开窗) ============ */
/* 带光照载荷的 pack(D3): mesh-core.test.js mkPackL 同构先例 — sky/block 与
   cells 同形同布局, 光值由测试逐格显式写入(断言不经生产代码派生) */
function mkPackL(border) {
  const p = mkPack(border);
  p.sky = new Uint8Array(p.w * p.d * 48); /* 缺省 0: 被遮蔽(取样格全由测试显式给值) */
  p.block = new Uint8Array(p.w * p.d * 48);
  p.setL = (lx, y, lz, s, b) => {
    p.sky[(y*p.d + lz)*p.w + lx] = s;
    p.block[(y*p.d + lz)*p.w + lx] = b;
  };
  return p;
}
/* 按面法线收集四边形顶点序号(mesh-core.test.js 同构先例; sky/block 单标量属性) */
function quadsByNormal(ch) {
  const map = new Map();
  for (let q = 0; q < ch.indices.length; q += 6) {
    const v0 = ch.indices[q];
    const key = ch.normals[v0*3] + ',' + ch.normals[v0*3+1] + ',' + ch.normals[v0*3+2];
    if (!map.has(key)) map.set(key, []);
    map.get(key).push([0, 1, 2, 3].map((i) => ch.indices[q+i]));
  }
  return map;
}
const s15 = (lvl) => lvl / 15;
const faceSkyEq = (ch, qs, want) => qs.every((qd) => qd.every((v) => Math.abs(ch.sky[v] - want) < 1e-9));
const faceBlkEq = (ch, qs, want) => qs.every((qd) => qd.every((v) => Math.abs(ch.block[v] - want) < 1e-9));

test('meshChunk: 门额牌竖板顶点光取自身格 — 西面(图案面)透光亮起(牌格 H2 起透光有真实光值, 2026-11-23 贴柱缝黑面裁定翻新)', () => {
  const t = loadAtlas();
  /* 语义迁移如实登记(ADR 0012 T4 → 2026-11-23 翻新, 零弱化): T4 当年裁定「面邻格
     采样」防的是 H2 前「自身格恒 0 全黑」病根(solid∧opaque 挡光, sky/block 双通道
     不入光); R-7/ADR-0021 光挡光谓词加 thin 例外后牌格透光(gate-diag 实证 signCell
     sky=14=0.933 亮), 旧病根已由 light-core.test.js 谓词面断言(opaque(80)=false+
     全表 solid∧thin 恰此三 id)根除承接。旧口径反成新病根: 牌两面紧贴 opaque 木柱格
     → 邻格恒 0 → 东西主面黑(.scratch/campfire/tc13r-review/gate-diag.json +
     gatediag-gateClose.png, PO 2026-11-23 立票 T-C13-R8)。
     本测试 mkPackL 手注入光值不跑真引擎, 锁的是 mesh 采样口径: 六面取自身格。
     白天口径: 自身格 (8,5,8) 透光天光 13(T4 白天口径同款值); 西邻格 (7,5,8)=贴柱
     遮蔽 0(门洞语境=木柱格)。西面顶点若取面邻格=贴柱缝黑面复发 */
  const p = mkPackL(1);
  p.set(8, 5, 8, t.B_GATE_SIGN);
  p.setL(8, 5, 8, 13, 0); /* 自身格: H2 透光, 白天天光 13 */
  p.setL(7, 5, 8, 0, 0); /* 西邻格: 贴柱遮蔽 0(旧口径下西面取此格=黑面) */
  let r = t.MeshCore.meshChunk(p, atlasOpt(t));
  const west = quadsByNormal(r.atlas).get('-1,0,0');
  assert.ok(west && west.length === 1, '悬空牌西面单四边形在场');
  assert.ok(faceSkyEq(r.atlas, west, s15(13)), '西面顶点 sky 取自身格 13(透光亮起), 不取贴柱西邻格 0');
  /* 壁灯照牌语义(H2 后经由透光牌格): 自身格 block=14(壁灯 light15 经透光牌格入格)
     → 西面顶点跟随(夜间接壁灯入灯火链语义保持) */
  p.setL(8, 5, 8, 13, 14);
  r = t.MeshCore.meshChunk(p, atlasOpt(t));
  assert.ok(faceBlkEq(r.atlas, quadsByNormal(r.atlas).get('-1,0,0'), s15(14)),
      '西面顶点 block 取自身格 14(夜间壁灯光入透光牌格)');
});

/* gate-diag 探针口径红测: 贴柱缝语境(门洞)主面顶点光非全零。
   场景直译 .scratch/campfire/tc13r-review/gate-diag.json: signCell sky=14(H2 透光,
   BFS 侧源绕入), 东西邻格=木柱遮蔽 sky=0。旧口径(面邻格)下东西主面顶点全 0 →
   门洞左缘纯黑竖面(gatediag-gateClose.png 特写); 新口径(自身格)下六面全亮
   14/15=0.933(诊断读数 0.933 实证可行) */
test('meshChunk: 门额牌主面顶点光非全零 — 贴柱缝语境双贴柱邻格 0 自身格透光 14(gate-diag 探针口径, T-C13-R8)', () => {
  const t = loadAtlas();
  const p = mkPackL(1);
  p.set(8, 5, 8, t.B_GATE_SIGN);
  p.setL(8, 5, 8, 14, 0); /* 牌格: gate-diag signCell sky=14 直译(H2 透光) */
  p.setL(7, 5, 8, 0, 0); /* 西贴柱邻格: sky 0(gate-diag pillarW 系直译) */
  p.setL(9, 5, 8, 0, 0); /* 东贴柱邻格: sky 0(gate-diag lintelE 侧同构) */
  const r = t.MeshCore.meshChunk(p, atlasOpt(t));
  const qn = quadsByNormal(r.atlas);
  const west = qn.get('-1,0,0'); const east = qn.get('1,0,0');
  assert.ok(west && west.length === 1 && east && east.length === 1,
      '悬空牌东西主面各单四边形在场');
  assert.ok(r.atlas.sky.some((v) => v > 0), '门额牌顶点光非全零(贴柱缝黑面修复主判据)');
  assert.ok(faceSkyEq(r.atlas, west, s15(14)), '西主面顶点 sky=自身格 14(0.933 亮, 探针口径)');
  assert.ok(faceSkyEq(r.atlas, east, s15(14)), '东主面顶点 sky=自身格 14(0.933 亮, 探针口径)');
});

/* ============ 篝火两态贴图(篝火 T-C8 原落/视觉返工 T-C13, UI 定稿 docs/design/campfire-visual-spec.md §4 v1.9) ============ */
/* 观感唯一权威=UI 定稿 §4.2(燃烧态分面双 tile: 64 灶面/65 侧脸)/§4.3(熄灭态:
   66 灶面/67 侧脸) char art 逐字符照抄 + §4.4 可辨性 + §4.5 五项判据。
   色板=§3.1 九色 + §4.2 暗炭底 C(#231a12) + §4.3 灰烬灰 a(#b9b4a8), hex→RGB
   逐值换算; 画笔纪律内嵌: 灶面 C 底 noiseFill amp 0.06(±6% 值噪)、侧脸透明区
   alpha=0 真透明(world.js atlasMat alphaTest 0.5 管线已证, T-C13 申报拍板:
   不用 C 暗底回退)、65 原木木纹 d 短划 2~3 道(rng 撒, r12 起 1px 宽 2px 高)、
   66/67 a 散斑补撒 per-tile 4~8 粒(rng, 1px 粒)、焰团/火舌/灰烬斑/木框像素零 rng
   (「结构像素固定+纹理 rng」=雪块/羊毛画师先例不变)。 */
const CF_LIT_TOP_ART = [ /* UI 定稿 §4.2 燃灶面 64(木框 L 环+d 内缘+焰团+e 双弧+a 斑, C 地 noiseFill) */
  'LLLLLLLLLLLLLLLL',
  'LddddddddddddddL',
  'LdCCCCCCCCCCCCdL',
  'LdCCCaCCCCCaCCdL',
  'LdCCCeeCCCeeCCdL',
  'LdCffWWWWffCCCdL',
  'LdfFWwwwwWFfCCdL',
  'LdFWwwwwwwWFCCdL',
  'LdfFWwwwwWFfCCdL',
  'LdCffWWffCCCCCdL',
  'LdCCCCeeeeCCCCdL',
  'LdCCCaCCCCCaCCdL',
  'LdCCCCCCCCCCCCdL',
  'LdCCCCCCCCCCCCdL',
  'LddddddddddddddL',
  'LLLLLLLLLLLLLLLL',
];
const CF_LIT_SIDE_ART = [ /* UI 定稿 §4.2 燃侧脸 65(上半透明+中心火舌+原木横梁, '.'=不绘制) */
  '................',
  '................',
  '.......f........',
  '......fFf.......',
  '.....fFWFf......',
  '.....FWwWF......',
  '....fFWwwWFf....',
  '....FFWwwWFF....',
  '...fFFWwwWFFf...',
  '...FFFWwwWFFF...',
  '..dddddddddddd..',
  '..dLLLLLLLLLLd..',
  '..dLLdLLLLdLLd..',
  '..dLLLLLLLLLLd..',
  '..dddddddddddd..',
  '..dddddddddddd..',
];
const CF_OUT_TOP_ART = [ /* UI 定稿 §4.3 熄灶面 66(同构木框+灰烬坑 a+中央炭心 k, 全域零焰色) */
  'LLLLLLLLLLLLLLLL',
  'LddddddddddddddL',
  'LdCCCCCCCCCCCCdL',
  'LdCCCaCCCCCaCCdL',
  'LdCCCaaCCCCaaCdL',
  'LdCaaaaaaaaaaCdL',
  'LdCaaakkkaaaaCdL',
  'LdCaakkkkkkaaCdL',
  'LdCaakkkkkkaaCdL',
  'LdCaaakkkaaaaCdL',
  'LdCaaaaaaaaaaCdL',
  'LdCCCaCCCCCaCCdL',
  'LdCCCCCCCCCCCCdL',
  'LdCCCCCCCCCCCCdL',
  'LddddddddddddddL',
  'LLLLLLLLLLLLLLLL',
];
const CF_OUT_SIDE_ART = [ /* UI 定稿 §4.3 熄侧脸 67(r0~r6 全透明+中心暗炭缝+原木同 65, 同位形去焰) */
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '.......aa.......',
  '......akka......',
  '.....aakkaa.....',
  '..dddddddddddd..',
  '..dLLLLLLLLLLd..',
  '..dLLdLLLLdLLd..',
  '..dLLLLLLLLLLd..',
  '..dddddddddddd..',
  '..dddddddddddd..',
];
/* ---- T-C13-R1 v1.10 几何建模九格画稿(UI 定稿 §4.2/§4.3 定稿逐字转录; 全固定像素零 rng) ---- */
const CF_LOG_END68_ART = [ /* UI 定稿 §4.2 原木端面 68: 外皮 d 环+年轮 L/l 三重方环+中心 k 节疤 4×4 */
  'dddddddddddddddd',
  'dLLLLLLLLLLLLLLd',
  'dLllllllllllllLd',
  'dLlLLLLLLLLLLlLd',
  'dLlLllllllllLlLd',
  'dLlLlLLLLLLlLlLd',
  'dLlLlLkkkkLlLlLd',
  'dLlLlLkkkkLlLlLd',
  'dLlLlLkkkkLlLlLd',
  'dLlLlLkkkkLlLlLd',
  'dLlLlLLLLLLlLlLd',
  'dLlLllllllllLlLd',
  'dLlLLLLLLLLLLlLd',
  'dLllllllllllllLd',
  'dLLLLLLLLLLLLLLd',
  'dddddddddddddddd',
];
const CF_LOG_SIDE69_ART = [ /* UI 定稿 §4.2 原木皮侧 69: 上下皮缘 d+L 底横纹+l 受光长条+短划纹 */
  'dddddddddddddddd',
  'dLLLLLLLLLLLLLLd',
  'dLLdLLLLLLLLdLLd',
  'dLLLLLLLLLLLLLLd',
  'dLllllllllllllLd',
  'dLLLLLLLLLLLLLLd',
  'dLLLLLdddddLLLLd',
  'dLLLLLLLLLLLLLLd',
  'dLLdLLLLLLLLdLLd',
  'dLLLLLLLLLLLLLLd',
  'dLllllllllllllLd',
  'dLLLLLLLLLLLLLLd',
  'dLLLLLLLddLLLLLd',
  'dLLLLLLLLLLLLLLd',
  'dLLLLLLLLLLLLLLd',
  'dddddddddddddddd',
];
const CF_TOP_LIT70_ART = [ /* UI 定稿 §4.2 炭堆燃顶 70: a 灰烬地满铺+k 炭斑三群+f 橙芯嵌炭内+e 灼点 */
  'aaaaaaaaaaaaaaaa',
  'aaaaakkkaaaaaaaa',
  'aaaakkkkkkaaaaaa',
  'aaaakkfkkkkaaaaa',
  'aaaaakkkkkaaaaaa',
  'aaaaaaaaakkkkaaa',
  'aaaaaaaakfkkkaaa',
  'aaaaaaaafkkkkaaa',
  'aaaaaaaaakkekaaa',
  'aaaakkkkaaaaaaaa',
  'aaaakkfkkaaaaaaa',
  'aaaakkkkkaaaaaaa',
  'aaaaaakkaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
];
const CF_SIDE_LIT71_ART = [ /* UI 定稿 §4.2 炭堆燃侧 71: 顶底 a 灰缘+k 炭主体+中央竖向橙缝 f/F+e 灼点 */
  'aaaaaaaaaaaaaaaa',
  'akkkkkkkkkkkkkka',
  'akkkkkffkkkkkkka',
  'akkkkfFFfkkkkkka',
  'akkkkfFFfkkkkkka',
  'akkkkkffkkkkkkka',
  'akkekkkkkkkkekka',
  'akkkkkkkkkkkkkka',
  'akkkkffkkkkkkkka',
  'akkkfFFfkkkkkkka',
  'akkkkkffkkkkkkka',
  'akkkkkkkkkkkkkka',
  'akkekkkkkkkkkkka',
  'akkkkkkkkkkkkkka',
  'akkkkkkkkkkkkkka',
  'aaaaaaaaaaaaaaaa',
];
const CF_TOP_OUT72_ART = [ /* UI 定稿 §4.3 炭堆熄顶 72: a 灰烬主+k 露头斑(与 70 同构三群位), 零焰色零 e */
  'aaaaaaaaaaaaaaaa',
  'aaaaakkkkaaaaaaa',
  'aaaakkkkkkaaaaaa',
  'aaaakkkkkkkaaaaa',
  'aaaaakkkkkaaaaaa',
  'aaaaaaaaakkkaaaa',
  'aaaaaakkkkaaaaaa',
  'aaaaaaakkkaaaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaakkkaaaaaaaaaa',
  'aaakkkkkaaaaaaaa',
  'aaaakkkkkkaaaaaa',
  'aaaaaakkkaaaaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
];
const CF_SIDE_OUT73_ART = [ /* UI 定稿 §4.3 炭堆熄侧 73: a 灰主体+竖向 k 暗缝(橙缝冷灭残迹), 零焰色零 e */
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaakkkaaaakkaaa',
  'aaaakkkaaaakkaaa',
  'aaaakkkaaaakkaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaaaakkaaaaaaaa',
  'aaaaaakkaaaaaaaa',
  'aaaaaakkaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaakkkkaaaaaaaa',
  'aaaakkkkaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaaaaaaa',
];
const CF_FLAME74_ART = [ /* UI 定稿 §4.2 焰帧 F1 74: 中立位相火舌(外 f→F→W→w 白芯/焰根 e/alpha 真透) */
  '................',
  '.......f........',
  '.......F........',
  '......fFf.......',
  '......FWF.......',
  '.....fFWWf......',
  '.....FWwWF......',
  '....fFWwWFf.....',
  '....FWwwWF......',
  '...fFWwwWFf.....',
  '...FFWwwWFF.....',
  '...FFFWwWFFF....',
  '..fFFFWWWFFFf...',
  '..FFeFWWWeFF....',
  '..FFeFFFFFeFF...',
  '................',
];
const CF_FLAME75_ART = [ /* UI 定稿 §4.2 焰帧 F2 75: 左倾位相火舌(同一火舌摆动/翻页帧) */
  '................',
  '.....f..........',
  '.....F..........',
  '....fFf.........',
  '....FWF.........',
  '...fFWWf........',
  '...FWwWF........',
  '...FWwwWFf......',
  '..fFWwwWF.......',
  '..FFWwwWFF......',
  '..FFFWwWFFF.....',
  '.fFFFWWWFFFf....',
  '.FFeFWWWeFF.....',
  '.FFeFFFFFeFF....',
  '..FFFFFFFFF.....',
  '................',
];
const CF_FLAME76_ART = [ /* UI 定稿 §4.2 焰帧 F3 76: 右倾位相火舌(同一火舌摆动/翻页帧) */
  '................',
  '..........f.....',
  '..........F.....',
  '.........fFf....',
  '.........FWF....',
  '........fFWWf...',
  '........FWwWF...',
  '......fFWwwWF...',
  '.......FWwwWFf..',
  '......FFWwwWFF..',
  '.....FFFWwWFFF..',
  '....fFFFWWWFFFf.',
  '.....FFeFWWWeFF.',
  '....FFeFFFFFeFF.',
  '.....FFFFFFFFF..',
  '................',
];
const CAMPFIRE_LIT_ART = [ /* 【v1.9 作废存档基准】v1.0 全脸同图单 tile 62(T-C8 旧稿) — 仅 62 号存档测消费, 不得照抄进新画师 */
  'CCCCCCCCCCCCCCCC',
  'CCCCCCCfFCCCCCCC',
  'CCCCCCfFFfCCCCCC',
  'CCCCCfFWWFfCCCCC',
  'CCCCCFWwwWFCCCCC',
  'CCCCfFWwwWFfCCCC',
  'CCCCFWwwwwWFCCCC',
  'CCCfFFWwwWFFfCCC',
  'CCCFFFWWWWFFFCCC',
  'CCeFFFWWWWFFFeCC',
  'CCekeFFeeFFekeCC',
  'kllllllllllllllk',
  'dLLLLLLLLLLLLLLd',
  'dddddddddddddddd',
  'dLLLLLLLLLLLLLLd',
  'dddddddddddddddd',
];
const CAMPFIRE_OUT_ART = [ /* 【v1.9 作废存档基准】v1.0 全脸同图单 tile 63(T-C8 旧稿) — 仅 63 号存档测消费 */
  'CCCCCCCCCCCCCCCC',
  'CCCCCCCCCCCCCCCC',
  'CCCCCCCCCCCCCCCC',
  'CCCCCCCCCCCCCCCC',
  'CCCCCCCCCCCCCCCC',
  'CCCCCCCCCCCCCCCC',
  'CCCCCCCCCCCCCCCC',
  'CCCCCCCCCCCCCCCC',
  'CCCCCCCCCCCCCCCC',
  'CCaCCCaCCaCCaCCC',
  'CCCCaCCCCCaCCCCC',
  'kLLLLLLLLLLLLLLk',
  'dLLLLLLLLLLLLLLd',
  'dddddddddddddddd',
  'dLLLLLLLLLLLLLLd',
  'dddddddddddddddd',
];
const CF_PAL = {/* UI 定稿 §3.1 九色 + §4.2 C + §4.3 a(hex 逐值换算) */
  w: [255, 255, 255], /* 焰心白 #ffffff */
  W: [255, 255, 151], /* 焰芯亮黄 #ffff97 */
  f: [255, 216, 0], /* 焰亮黄 #ffd800 */
  F: [255, 143, 0], /* 焰橙 #ff8f00 */
  e: [224, 90, 26], /* 余烬红 #e05a1a */
  k: [47, 42, 38], /* 炭黑 #2f2a26 */
  L: [138, 90, 43], /* 原木主 #8a5a2b */
  l: [168, 116, 61], /* 原木受光 #a8743d */
  d: [107, 69, 31], /* 原木背光 #6b451f */
  C: [35, 26, 18], /* 暗炭底 #231a12(noiseFill amp 0.06 铺噪) */
  a: [185, 180, 168], /* 灰烬灰 #b9b4a8 */
};
const cfEq = (p, c) => p[3] === 255 && p[0] === c[0] && p[1] === c[1] && p[2] === c[2];
/* C 底噪声窗: noiseFill amp 0.06 → 每通道 ×[0.94,1.06](Uint8Clamped 取整, 窗口放宽到 floor/ceil) */
const cfCNoise = (p) => {
  const c = CF_PAL.C;
  return p[3] === 255 && [0, 1, 2].every((i) =>
    p[i] >= Math.floor(c[i] * 0.94) && p[i] <= Math.ceil(c[i] * 1.06));
};
/* v1.10 九格逐字符共用走查(T-C13-R1): '.'=alpha 0 真透(焰帧), 其余字符=CF_PAL 精确
   (画笔纪律 §4.2/§4.3: 九格全固定像素零 rng — 同 seed 同图天然成立) */
function cfArtExact(t, all, idx, art, label) {
  const px = tilePixels(t, all, idx);
  const at = (x, y) => px[y * 16 + x];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const ch = art[y][x]; const p = at(x, y);
      if (ch === '.') {
        assert.strictEqual(p[3], 0, label + ' 透明区 (' + x + ',' + y + ') alpha 应=0(真透)');
      } else {
        assert.ok(cfEq(p, CF_PAL[ch]), label + ' 固定像素 ' + ch + ' (' + x + ',' + y + ') 实测 ' + p);
      }
    }
  }
}

test('篝火施工期断言 v1.10: 九张 B 区 char art 行宽全=16(UI 定稿 §4.5-5 连续性: v1.3 两张→v1.9 四张→v1.10 九张; ' +
    '端面/皮侧/燃顶/燃侧/熄顶/熄侧/焰帧×3; §4.6 存档稿与 §3.2 图标稿口径不在本断言面)', () => {
  for (const [name, art] of [
    ['原木端面 §4.2', CF_LOG_END68_ART], ['原木皮侧 §4.2', CF_LOG_SIDE69_ART],
    ['炭堆燃顶 §4.2', CF_TOP_LIT70_ART], ['炭堆燃侧 §4.2', CF_SIDE_LIT71_ART],
    ['炭堆熄顶 §4.3', CF_TOP_OUT72_ART], ['炭堆熄侧 §4.3', CF_SIDE_OUT73_ART],
    ['焰帧 F1 §4.2', CF_FLAME74_ART], ['焰帧 F2 §4.2', CF_FLAME75_ART],
    ['焰帧 F3 §4.2', CF_FLAME76_ART],
  ]) {
    assert.strictEqual(art.length, 16, name + ' 应为 16 行');
    art.forEach((row, y) => assert.strictEqual(row.length, 16, name + ' 行 ' + y + ' 行宽应=16'));
  }
});

test('篝火布局 R-2: 两态切部件表形状 — 81={logEnd:68,logSide:69,top:70,side:71}·82={logEnd:68,logSide:69,top:72,side:73}' +
    '(UI 定稿 §4.1 v1.10 tile 接线表逐键, T-C13-R2), count=85', () => {
  const t = loadAtlas();
  assert.strictEqual(t.B_CAMPFIRE, 81, '前置: 燃烧态 id=81(T-C1 已落)');
  assert.strictEqual(t.B_CAMPFIRE_OUT, 82, '前置: 熄灭态 id=82(T-C1 已落)');
  const lit = t.TextureAtlas.layout.tiles[t.B_CAMPFIRE];
  const out = t.TextureAtlas.layout.tiles[t.B_CAMPFIRE_OUT];
  /* 部件表形状(v1.10 §4.1 tile 接线表): logEnd/logSide 燃熄共用(原木两态同构),
     top/side 分态; 无 bottom 键(贴地跳底面, 底面永不取格——tileSet 装具已兼容缺键)。
     deepStrictEqual 用 {...lit} 摊平(vm 门面 §7.1: 跨域原型比对必假红) */
  assert.ok(lit && typeof lit === 'object', '燃烧态应部件表条目(object, v1.10 几何建模)');
  assert.ok(out && typeof out === 'object', '熄灭态应部件表条目(object)');
  assert.deepStrictEqual({...lit}, {logEnd: 68, logSide: 69, top: 70, side: 71},
      '燃烧态部件表恰={logEnd:68,logSide:69,top:70,side:71}(§4.1 接线表逐键)');
  assert.deepStrictEqual({...out}, {logEnd: 68, logSide: 69, top: 72, side: 73},
      '熄灭态部件表恰={logEnd:68,logSide:69,top:72,side:73}(端面 68/皮侧 69 燃熄共用)');
  assert.strictEqual(t.TextureAtlas.count, 86,
      'count=86(PAINTERS 0~85 连续, 84=A3 松叶, 85=基岩; R-2 只切接线不动画师)');
  /* config 消费锚: 贴图格指向以 config 两态 id 为键(B_CAMPFIRE 行 T-C1 已落;
     玩法数据面零变更红线——本测试只看 layout 接线, 不动 config) */
  assert.strictEqual(t.BLOCKS[t.B_CAMPFIRE].campfire, 'lit', '燃烧态旗标 lit(T-C1 行)');
  assert.strictEqual(t.BLOCKS[t.B_CAMPFIRE_OUT].campfire, 'out', '熄灭态旗标 out(T-C1 行)');
});

test('篝火像素(作废存档): 62 号格逐字符=v1.0 旧稿(T-C8)固定像素精确, C 底噪±6%, 木纹 d 短划 4~5 道 — T-C13 起仅存档不接线, 画师不得删除', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  const idx = 62; /* 固定索引: layout.tiles[81] 已改分面 object(T-C13), 62 是作废存档格 */
  const px = tilePixels(t, all, idx);
  const art = CAMPFIRE_LIT_ART;
  const at = (x, y) => px[y * 16 + x];
  let dashPx = 0;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const ch = art[y][x]; const p = at(x, y);
      if (ch === 'C') {
        assert.ok(cfCNoise(p), 'C 底噪声像素 (' + x + ',' + y + ') 实测 ' + p);
      } else if (ch === 'L' && (y === 12 || y === 14)) {
        /* 原木床 L 行: 本色或被 rng 木纹 d 短划覆盖(§4.2 画笔纪律) */
        if (cfEq(p, CF_PAL.d)) {
          dashPx++; continue;
        }
        assert.ok(cfEq(p, CF_PAL.L), '原木主 L (' + x + ',' + y + ') 实测 ' + p);
      } else {
        assert.ok(cfEq(p, CF_PAL[ch]), '固定像素 ' + ch + ' (' + x + ',' + y + ') 实测 ' + p);
      }
    }
  }
  assert.ok(dashPx >= 4 && dashPx <= 10,
      '木纹 d 短划(4~5 道×1px 宽, 落 r12/r14)应盖中 ≥4 且 ≤10 个 L 行像素, 实测 ' + dashPx);
  /* 木纹不得越出原木床(r12/r14 锚定): r0~r11 出现 d 色像素即红 */
  for (let y = 0; y <= 11; y++) {
    for (let x = 0; x < 16; x++) {
      assert.ok(!cfEq(at(x, y), CF_PAL.d), 'd 色像素不得出现在原木床锚行之上 (' + x + ',' + y + ')');
    }
  }
  for (const p of px) assert.strictEqual(p[3], 255, '燃烧态像素全不透明(实心半格块)');
});

test('篝火像素(作废存档): 63 号格逐字符=v1.0 旧稿(T-C8)同位形去焰固定像素精确, C 底噪±6%, 灰烬散斑 6~10 粒(y∈[2,8]) — T-C13 起仅存档不接线', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  const idx = 63; /* 固定索引: layout.tiles[82] 已改分面 object(T-C13), 63 是作废存档格 */
  const px = tilePixels(t, all, idx);
  const art = CAMPFIRE_OUT_ART;
  const at = (x, y) => px[y * 16 + x];
  const specks = [];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const ch = art[y][x]; const p = at(x, y);
      if (ch === 'C') {
        /* r0~r8 C 区可被 rng 灰烬散斑覆盖; r9+ 固定像素零 rng(散斑域 y∈[2,8]) */
        if (y <= 8 && cfEq(p, CF_PAL.a)) {
          specks.push([x, y]); continue;
        }
        assert.ok(cfCNoise(p), 'C 底噪声像素 (' + x + ',' + y + ') 实测 ' + p);
      } else {
        assert.ok(cfEq(p, CF_PAL[ch]), '固定像素 ' + ch + ' (' + x + ',' + y + ') 实测 ' + p);
      }
    }
  }
  assert.ok(specks.length >= 6 && specks.length <= 10,
      '灰烬散斑 6~10 粒(§4.3 画笔纪律), 实测 ' + specks.length);
  for (const [x, y] of specks) {
    assert.ok(y >= 2 && y <= 8, '散斑域 y∈[2,8], 实测 (' + x + ',' + y + ')');
  }
  for (const p of px) assert.strictEqual(p[3], 255, '熄灭态存档像素全不透明(旧稿实心口径)');
});

/* ---- T-C13 v1.9 分面双 tile 四格逐像素(§4.2/§4.3 定稿画稿逐字符) ---- */

test('篝火像素 v1.9: 燃灶面 64 号格逐字符=UI 定稿 §4.2 — 木框 L 环/d 内缘/焰团/e 双弧/a 斑固定, C 地 noiseFill ±6%, 全格不透明(灶面俯视)', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  const px = tilePixels(t, all, 64); /* 固定索引=T_CAMPFIRE_TOP(§4.1 v1.9) */
  const art = CF_LIT_TOP_ART;
  const at = (x, y) => px[y * 16 + x];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const ch = art[y][x]; const p = at(x, y);
      if (ch === 'C') {
        assert.ok(cfCNoise(p), 'C 地噪声像素 (' + x + ',' + y + ') 实测 ' + p);
      } else {
        assert.ok(cfEq(p, CF_PAL[ch]), '固定像素 ' + ch + ' (' + x + ',' + y + ') 实测 ' + p);
      }
    }
  }
  for (const p of px) assert.strictEqual(p[3], 255, '燃灶面像素全不透明(俯视灶面无镂空)');
});

test('篝火像素 v1.9: 燃侧脸 65 号格逐字符=UI 定稿 §4.2 — 透明区 alpha=0 真透(钉 alphaTest 管线, 不用 C 暗底回退), ' +
    '火舌/原木固定, 木纹 d 短划 2~3 道 r12 起 1px 宽 2px 高', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  const px = tilePixels(t, all, 65); /* 固定索引=T_CAMPFIRE_SIDE(§4.1 v1.9) */
  const art = CF_LIT_SIDE_ART;
  const at = (x, y) => px[y * 16 + x];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const ch = art[y][x]; const p = at(x, y);
      if (ch === '.') {
        assert.strictEqual(p[3], 0, '透明区 (' + x + ',' + y + ') alpha 应=0(真透明, 见背后世界)');
      } else if (ch === 'L' && y >= 11 && y <= 13 && x >= 3 && x <= 12) {
        /* 原木 L 亮面区: 本色或被 rng 木纹 d 短划覆盖(§4.2 画笔纪律, 62 存档测同款放行先例) */
        if (!cfEq(p, CF_PAL.d)) {
          assert.ok(cfEq(p, CF_PAL.L), '原木主 L (' + x + ',' + y + ') 实测 ' + p);
        }
      } else {
        assert.ok(cfEq(p, CF_PAL[ch]), '固定像素 ' + ch + ' (' + x + ',' + y + ') 实测 ' + p);
      }
    }
  }
  /* 木纹 d 短划窗: r12 行内起 1px 宽 2px 高(r12-r13 同列双 d), 2~3 道(§4.2 画笔纪律);
     列域 col3..12(端头 col2/13 是结构 d 不算木纹) */
  let dashCols = 0;
  for (let x = 3; x <= 12; x++) {
    if (cfEq(at(x, 12), CF_PAL.d) && cfEq(at(x, 13), CF_PAL.d)) dashCols++;
  }
  assert.ok(dashCols >= 2 && dashCols <= 3,
      '木纹 d 短划 2~3 道(r12 起 1px 宽 2px 高: r12-r13 同列双 d), 实测 ' + dashCols + ' 道');
  /* 木纹不得越出原木区: 原木上缘(r10, 结构 d 行)之上的火舌区/透明区出现 d 色像素即红;
     r10 本行是结构上缘(art 固定 12 d), 不在禁区 */
  for (let y = 0; y < 10; y++) {
    for (let x = 0; x < 16; x++) {
      assert.ok(!cfEq(at(x, y), CF_PAL.d), 'd 色像素不得出现在原木上缘之上 (' + x + ',' + y + ')');
    }
  }
});

test('篝火像素 v1.9: 熄灶面 66 号格逐字符=UI 定稿 §4.3 — 木框/灰烬坑 a/炭心 k 固定, C 地 noiseFill ±6%, ' +
    'a 散斑补撒 per-tile 4~8 粒, 全格不透明, 零焰色', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  const px = tilePixels(t, all, 66); /* 固定索引=T_CAMPFIRE_OUT_TOP(§4.1 v1.9) */
  const art = CF_OUT_TOP_ART;
  const at = (x, y) => px[y * 16 + x];
  const specks = [];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const ch = art[y][x]; const p = at(x, y);
      if (ch === 'C') {
        /* C 内区允许被 rng a 散斑覆盖(per-tile 补撒 4~8 粒, 1px 粒) */
        if (cfEq(p, CF_PAL.a)) {
          specks.push([x, y]); continue;
        }
        assert.ok(cfCNoise(p), 'C 地噪声像素 (' + x + ',' + y + ') 实测 ' + p);
      } else {
        assert.ok(cfEq(p, CF_PAL[ch]), '固定像素 ' + ch + ' (' + x + ',' + y + ') 实测 ' + p);
      }
    }
  }
  assert.ok(specks.length >= 4 && specks.length <= 8,
      'a 散斑补撒 per-tile 4~8 粒(§4.3 画笔纪律, per-tile 口径), 实测 ' + specks.length);
  for (const p of px) assert.strictEqual(p[3], 255, '熄灶面像素全不透明(俯视灶面无镂空)');
});

test('篝火像素 v1.9: 熄侧脸 67 号格逐字符=UI 定稿 §4.3 — r0~r6 全透明(零火舌), 炭缝 a 缘 k 心固定, 原木同 65, a 散斑补撒 per-tile 4~8 粒(炭缝外围)', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  const px = tilePixels(t, all, 67); /* 固定索引=T_CAMPFIRE_OUT_SIDE(§4.1 v1.9) */
  const art = CF_OUT_SIDE_ART;
  const at = (x, y) => px[y * 16 + x];
  const specks = [];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const ch = art[y][x]; const p = at(x, y);
      if (ch === '.') {
        /* 透明区: 除 rng a 散斑粒(1px, 炭缝外围)外必须真透明 */
        if (cfEq(p, CF_PAL.a)) {
          specks.push([x, y]); continue;
        }
        assert.strictEqual(p[3], 0, '透明区 (' + x + ',' + y + ') alpha 应=0(真透明)');
      } else if (ch === 'L' && y >= 11 && y <= 13 && x >= 3 && x <= 12) {
        /* 原木 L 亮面区: 本色或被 rng 木纹 d 短划覆盖(与 65 同构) */
        if (!cfEq(p, CF_PAL.d)) {
          assert.ok(cfEq(p, CF_PAL.L), '原木主 L (' + x + ',' + y + ') 实测 ' + p);
        }
      } else {
        assert.ok(cfEq(p, CF_PAL[ch]), '固定像素 ' + ch + ' (' + x + ',' + y + ') 实测 ' + p);
      }
    }
  }
  assert.ok(specks.length >= 4 && specks.length <= 8,
      'a 散斑补撒 per-tile 4~8 粒(§4.3 画笔纪律, 炭缝外围 1px 粒, per-tile 口径), 实测 ' + specks.length);
  /* 木纹短划窗与 65 同构: r12-r13 同列双 d 2~3 道 */
  let dashCols = 0;
  for (let x = 3; x <= 12; x++) {
    if (cfEq(at(x, 12), CF_PAL.d) && cfEq(at(x, 13), CF_PAL.d)) dashCols++;
  }
  assert.ok(dashCols >= 2 && dashCols <= 3,
      '原木木纹 d 短划 2~3 道(与 65 同位形), 实测 ' + dashCols + ' 道');
});

/* ---- T-C13-R1 v1.10 几何建模九格逐像素(§4.2/§4.3 定稿画稿逐字符; 全固定像素零 rng) ---- */

test('篝火像素 v1.10: 原木端面 68 号格逐字符=UI 定稿 §4.2 — 外皮 d 环/年轮 L·l 三重方环/中心 k 节疤 4×4 固定, 全格不透明零 rng', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  cfArtExact(t, all, 68, CF_LOG_END68_ART, '原木端面 68');
});

test('篝火像素 v1.10: 原木皮侧 69 号格逐字符=UI 定稿 §4.2 — 上下皮缘 d/L 底横纹+l 受光长条+短划纹固定, 全格不透明零 rng', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  cfArtExact(t, all, 69, CF_LOG_SIDE69_ART, '原木皮侧 69');
});

test('篝火像素 v1.10: 炭堆燃顶 70 号格逐字符=UI 定稿 §4.2 — a 灰烬地满铺+k 炭斑三群+f 橙芯嵌炭内+e 灼点固定, 全格不透明零 rng', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  cfArtExact(t, all, 70, CF_TOP_LIT70_ART, '炭堆燃顶 70');
});

test('篝火像素 v1.10: 炭堆燃侧 71 号格逐字符=UI 定稿 §4.2 — 顶底 a 灰缘+k 炭主体+中央竖向橙缝 f/F+e 灼点固定, 全格不透明零 rng', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  cfArtExact(t, all, 71, CF_SIDE_LIT71_ART, '炭堆燃侧 71');
});

test('篝火像素 v1.10: 炭堆熄顶 72 号格逐字符=UI 定稿 §4.3 — a 灰烬主+k 露头斑(与 70 同构三群位), 全域零焰色零 e, 全格不透明零 rng', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  cfArtExact(t, all, 72, CF_TOP_OUT72_ART, '炭堆熄顶 72');
});

test('篝火像素 v1.10: 炭堆熄侧 73 号格逐字符=UI 定稿 §4.3 — a 灰主体+竖向 k 暗缝(橙缝冷灭残迹), 全域零焰色零 e, 全格不透明零 rng', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  cfArtExact(t, all, 73, CF_SIDE_OUT73_ART, '炭堆熄侧 73');
});

test('篝火像素 v1.10: 焰帧 F1 74 号格逐字符=UI 定稿 §4.2 — 中立位相火舌(外 f→F→W→w 白芯/焰根 e), alpha 真透零 rng', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  cfArtExact(t, all, 74, CF_FLAME74_ART, '焰帧 F1 74');
});

test('篝火像素 v1.10: 焰帧 F2 75 号格逐字符=UI 定稿 §4.2 — 左倾位相火舌(同一火舌摆动/翻页帧), alpha 真透零 rng', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  cfArtExact(t, all, 75, CF_FLAME75_ART, '焰帧 F2 75');
});

test('篝火像素 v1.10: 焰帧 F3 76 号格逐字符=UI 定稿 §4.2 — 右倾位相火舌(同一火舌摆动/翻页帧), alpha 真透零 rng', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  cfArtExact(t, all, 76, CF_FLAME76_ART, '焰帧 F3 76');
});

test('篝火可辨性 v1.10: 焰帧 74~76 单帧焰四档 ≥80px(静态 84~86)且白芯亮黄 ≥20px(静态 27~30)/三帧焰形互异/' +
    '燃顶 70 杂色判据(k 斑 ≥3 块+f 橙芯 ≥3 粒+e 灼点 ≥1)/熄顶 72 转灰(a 主导+k 露头斑 ≤4)/熄态 72/73 零焰色零 e/' +
    '燃熄侧 71 vs 73 成对可辨(亮部=f vs 亮部=a)(UI 定稿 §4.4 v1.10 判据面; v1.9 灶面 94px 口径随 64~67 废弃退役)', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  const key = (p) => p[0] + ',' + p[1] + ',' + p[2];
  const FLAME = new Set([CF_PAL.w, CF_PAL.W, CF_PAL.f, CF_PAL.F].map(key));
  /* 4 连通同色块计数(v1.10 判据口径: k 斑/露头斑按连通块数, f/e 按粒数) */
  const comps = (idx, pal) => {
    const px = tilePixels(t, all, idx);
    const match = (x, y) => cfEq(px[y * 16 + x], pal);
    const seen = Array.from({length: 16}, () => new Array(16).fill(false));
    let n = 0;
    const flood = (y, x) => {
      if (y < 0 || y > 15 || x < 0 || x > 15 || seen[y][x] || !match(x, y)) return;
      seen[y][x] = true;
      flood(y + 1, x); flood(y - 1, x); flood(y, x + 1); flood(y, x - 1);
    };
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        if (!seen[y][x] && match(x, y)) {
          flood(y, x); n++;
        }
      }
    }
    return n;
  };
  /* 焰帧判据挂 74~76(§4.4 单帧口径): 焰四档 ≥80 / 白芯亮黄(w+W) ≥20 */
  for (const [idx, stFlame, stCore] of [[74, 84, 30], [75, 86, 27], [76, 86, 27]]) {
    const px = tilePixels(t, all, idx);
    let flameN = 0; let coreN = 0;
    for (const p of px) {
      if (FLAME.has(key(p))) {
        flameN++;
        if (key(p) === key(CF_PAL.w) || key(p) === key(CF_PAL.W)) coreN++;
      }
    }
    assert.ok(flameN >= 80,
        '焰帧 ' + idx + ' 单帧焰四档 ≥80px(§4.4 v1.10, 设计稿静态 ' + stFlame + '), 实测 ' + flameN);
    assert.ok(coreN >= 20,
        '焰帧 ' + idx + ' 白芯/亮黄 ≥20px(§4.4 v1.10, 设计稿静态 ' + stCore + '), 实测 ' + coreN);
  }
  /* 三帧焰形互异(§4.4: 翻页动画读「火在动」; 设计稿静态 diff 73/105/124): 任两帧逐像素全等即假三帧 */
  const fp = (idx) => tilePixels(t, all, idx);
  for (const [ia, ib] of [[74, 75], [74, 76], [75, 76]]) {
    const pa = fp(ia); const pb = fp(ib);
    let diff = 0;
    for (let i = 0; i < pa.length; i++) {
      if (key(pa[i]) !== key(pb[i]) || pa[i][3] !== pb[i][3]) diff++;
    }
    assert.ok(diff > 0, '焰帧 ' + ia + ' 与 ' + ib + ' 逐像素互异(§4.4 三帧可辨), 差异 ' + diff);
  }
  /* 燃顶 70 杂色判据(§4.4 锚④ 反「黑木板」判词): k 斑 ≥3 块(静态 3)+f 橙芯斑 ≥3 粒(静态 4)+e 灼点 ≥1(静态 1) */
  assert.ok(comps(70, CF_PAL.k) >= 3,
      '燃顶 70 k 斑 ≥3 块(4 连通, §4.4 静态 3), 实测 ' + comps(70, CF_PAL.k));
  assert.ok(comps(70, CF_PAL.f) >= 3,
      '燃顶 70 f 橙芯斑 ≥3 粒(§4.4 静态 4), 实测 ' + comps(70, CF_PAL.f));
  assert.ok(comps(70, CF_PAL.e) >= 1,
      '燃顶 70 e 灼点 ≥1 粒(§4.4 静态 1), 实测 ' + comps(70, CF_PAL.e));
  /* 熄顶 72 转灰判据(§4.3/§4.4): a 主导+k 露头斑 ≤4 块(静态 2) */
  const px72 = tilePixels(t, all, 72);
  const aN = px72.filter((p) => cfEq(p, CF_PAL.a)).length;
  const kN = px72.filter((p) => cfEq(p, CF_PAL.k)).length;
  assert.ok(aN > kN, '熄顶 72 a 灰主导(§4.4 a 主导), a=' + aN + ' vs k=' + kN);
  assert.ok(comps(72, CF_PAL.k) <= 4,
      '熄顶 72 k 露头斑 ≤4 块(§4.3/§4.4, 静态 2), 实测 ' + comps(72, CF_PAL.k));
  /* 熄态 72/73 双零(§4.3/§4.4): 零焰色零余烬红 */
  for (const idx of [72, 73]) {
    for (const p of tilePixels(t, all, idx)) {
      assert.ok(!FLAME.has(key(p)) && !cfEq(p, CF_PAL.e),
          '熄态 ' + idx + ' 零焰色零余烬红(§4.3 双零), 实测 ' + key(p));
    }
  }
  /* 燃熄炭堆侧成对可辨(§4.4 最高亮度像素对比走查; 亮度=REC601 luma, 沿 C13 测「luma 180.2」口径):
     71 亮部=f 焰橙(luma 203.0) vs 73 亮部=a 灰烬灰(luma 180.2) */
  const brightest = (idx) => {
    let best = null; let bestLum = -1;
    for (const p of tilePixels(t, all, idx)) {
      const lum = 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2];
      if (lum > bestLum) {
        bestLum = lum; best = p;
      }
    }
    return best;
  };
  assert.ok(cfEq(brightest(71), CF_PAL.f),
      '71 燃侧最高亮像素(按 luma)=f 焰橙(§4.4 亮部=f), 实测 ' + key(brightest(71)));
  assert.ok(cfEq(brightest(73), CF_PAL.a),
      '73 熄侧最高亮像素(按 luma)=a 灰烬灰(§4.4 亮部=a 灰烬灰, luma 180.2), 实测 ' + key(brightest(73)));
});

test('篝火确定性 v1.10: 十五格(62~67 存档+68~76 v1.10 九格)同 seed 两次绘制逐像素一致(mulberry32 纪律, UI 定稿 §4.5-3 九 tile 全走)', () => {
  const t = loadAtlas();
  const a = t.TextureAtlas.paintAll();
  const b = t.TextureAtlas.paintAll();
  for (const idx of [62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76]) {
    const pa = tilePixels(t, a, idx); const pb = tilePixels(t, b, idx);
    for (let i = 0; i < pa.length; i++) {
      assert.deepStrictEqual(pb[i], pa[i], '格 ' + idx + ' 像素 ' + i + ' 两次绘制应一致');
    }
  }
});

test('篝火图集相邻 v1.10: 走查对象=68~76 vs 61~67 含存档区+fallback 燃熄成对(70↔72/71↔73) — LOD 串色程序面锚' +
    '(UI 定稿 §4.1/§4.5-4 v1.10; 人眼走查归 design-lead 管线)', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  const meanLum = (idx) => {
    const px = tilePixels(t, all, idx);
    return px.reduce((s, p) => s + p[0] + p[1] + p[2], 0) / px.length / 3;
  };
  /* 既有锚(存档红线在职): 62/63 暗炭底 vs 61 门额牌亮木底 */
  const outMean = meanLum(63);
  assert.ok(outMean < 70, '熄灭态暗炭底: 全格平均灰度 <70, 实测 ' + outMean.toFixed(1));
  const wood = meanLum(61);
  const gapLit = Math.abs(meanLum(62) - wood);
  const gapOut = Math.abs(outMean - wood);
  assert.ok(gapLit >= 30, '燃烧态与木底格平均灰度差 ≥30(§4.1 灰度差大), 实测 ' + gapLit.toFixed(1));
  assert.ok(gapOut >= 60, '熄灭态与木底格平均灰度差 ≥60(§4.1 灰度差大), 实测 ' + gapOut.toFixed(1));
  /* v1.10 相邻走查对象更新(§4.5: 68~76 与 61~67 含存档区相邻格): 高对比网格邻对锚 */
  const gapArchiveNew = Math.abs(meanLum(67) - meanLum(68));
  assert.ok(gapArchiveNew >= 30,
      '存档区 67 熄侧 ↔ 新段 68 端面网格邻对灰度差 ≥30(暗熄侧 vs 亮端面), 实测 ' + gapArchiveNew.toFixed(1));
  const gapFlameEnd = Math.abs(meanLum(73) - meanLum(74));
  assert.ok(gapFlameEnd >= 30,
      '熄侧 73 ↔ 焰帧 74 网格邻对灰度差 ≥30(亮灰 vs 透明底焰帧), 实测 ' + gapFlameEnd.toFixed(1));
  /* fallback 燃熄成对换位(§4.1: 70↔72、71↔73 — 同槽翻页程序面): 顶对 70↔72 同构灰烬盖顶
     (§4.3 同构三群炭斑位)翻页不刺眼=灰度差有界; 侧对 71↔73 成对可辨(k 主+橙缝 vs a 主+暗缝
     §4.4 最高亮度像素对比)=灰度差大 */
  const gapTopPair = Math.abs(meanLum(70) - meanLum(72));
  assert.ok(gapTopPair <= 30,
      'fallback 70↔72 同构灰烬盖顶翻页不刺眼: 平均灰度差 ≤30(§4.3 同构), 实测 ' + gapTopPair.toFixed(1));
  const gapSidePair = Math.abs(meanLum(71) - meanLum(73));
  assert.ok(gapSidePair >= 30,
      'fallback 71↔73 成对可辨(k 主+橙缝 vs a 主+暗缝 §4.4): 平均灰度差 ≥30, 实测 ' + gapSidePair.toFixed(1));
});

/* ============ 篝火 meshChunk R-2 多部件几何(v1.10 §4 几何建模, T-C13-R2) ============ */
/* 部件重建装具: 图集通道四边形 → 环边连通聚类 → 部件 AABB。部件=轴对齐盒;
   同部件各面共享环边(两端点同坐标), 部件间互穿但坐标互异(§4 值表)不共点不合并。
   四边形环序=c0→c1→c3→c2(三角化 0,1,2/2,1,3 的对角线是 c1-c2; 环边=(0,1)/(1,3)/
   (3,2)/(2,0)——用错环序会把对角线当环边, 面间连通断裂聚类翻车)。 */
function quadsOf(ch) {
  const out = [];
  for (let q = 0; q < ch.indices.length; q += 6) {
    /* 四角顶点号=[q, q+1, q+2, q+5]: push 序 (n,n+1,n+2, n+2,n+1,n+3)
       三形拼合, 第 4 角 n+3 落在缓冲 q+5(取 q+3 会拿到重复的 n+2, 聚类碎裂) */
    const vi = [0, 1, 2, 5].map((i) => ch.indices[q + i]);
    const v = vi.map((k) => [ch.positions[k * 3], ch.positions[k * 3 + 1], ch.positions[k * 3 + 2]]);
    out.push({vi, v, n: [ch.normals[vi[0] * 3], ch.normals[vi[0] * 3 + 1], ch.normals[vi[0] * 3 + 2]]});
  }
  return out;
}
const eqc = (a, b) => Math.abs(a - b) < 1e-9;
function partsOf(ch) {
  const qs = quadsOf(ch);
  const parent = qs.map((_, i) => i);
  const find = (i) => parent[i] === i ? i : (parent[i] = find(parent[i]));
  const key = (p) => p[0] + '|' + p[1] + '|' + p[2];
  const edgeOwner = new Map(); /* 环边(两端点坐标无向序偶) → 首见四边形 */
  for (let i = 0; i < qs.length; i++) {
    const ks = qs[i].v.map(key);
    for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]) {
      const ka = ks[a]; const kb = ks[b];
      const ek = ka < kb ? ka + '~' + kb : kb + '~' + ka;
      if (!edgeOwner.has(ek)) edgeOwner.set(ek, i);
      else {
        const ra = find(i); const rb = find(edgeOwner.get(ek));
        if (ra !== rb) parent[ra] = rb;
      }
    }
  }
  const groups = new Map();
  for (let i = 0; i < qs.length; i++) {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(qs[i]);
  }
  return [...groups.values()].map((faces) => {
    const bb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const f of faces) {
      for (const p of f.v) {
        for (let a = 0; a < 3; a++) {
          if (p[a] < bb[a]) bb[a] = p[a];
          if (p[a] > bb[a + 3]) bb[a + 3] = p[a];
        }
      }
    }
    return {faces, bb};
  });
}
/* AABB → 格内局部坐标(cx/cy/cz=格原点世界坐标) */
const localBB = (pt, cx, cy, cz) =>
  [pt.bb[0] - cx, pt.bb[1] - cy, pt.bb[2] - cz, pt.bb[3] - cx, pt.bb[4] - cy, pt.bb[5] - cz];
const uvInRect = (rect, uvs) => uvs.every((q, i) => i % 2 === 0 ?
    q >= rect[0] - 1e-12 && q <= rect[2] + 1e-12 :
    q >= rect[1] - 1e-12 && q <= rect[3] + 1e-12);
const quadUVs = (ch, vs) => vs.flatMap((vi) => [ch.uvs[vi * 2], ch.uvs[vi * 2 + 1]]);

test('篝火 meshChunk R-2: 多部件几何 — 静态件 6(织席 2×2 两轴交错+炭堆主盒+错位小盒×1)+部件 ≤7/' +
    '炭堆顶 ≤0.35/静态整体 ≤0.5/贴地跳底面(UI 定稿 §4.1/§4.4 v1.10, T-C13-R2)', () => {
  const t = loadAtlas();
  const p = mkPack(1);
  p.set(8, 5, 8, t.B_CAMPFIRE);
  const r = t.MeshCore.meshChunk(p, atlasOpt(t));
  assert.strictEqual(r.solid, null, '入集篝火不走纯色兜底通道(锚不变)');
  assert.ok(r.atlas && quads(r.atlas) > 0, '篝火走图集通道(第 4 通道)');
  const parts = partsOf(r.atlas);
  /* 部件计数口径(UI 定稿 §4.4)=静态件+焰片组(2 片计 1 组): 静态 6+焰片组 1(R-4)=7 ≤7;
     小盒数量 N=1 设计线已裁(方案 §9-1/§9-5) */
  assert.strictEqual(parts.length, 6,
      '静态部件=6(4 原木+主盒+小盒×1, N=1 已裁): 实际 ' + parts.length);
  assert.ok(parts.length <= 7,
      '部件 ≤7(§4.4 口径=静态件+焰片组): ' + parts.length + '+1=7 ≤7');
  const dims = (pt) => [pt.bb[3] - pt.bb[0], pt.bb[4] - pt.bb[1], pt.bb[5] - pt.bb[2]];
  const logsX = parts.filter((pt) => eqc(dims(pt)[0], 0.75) && eqc(dims(pt)[2], 0.15));
  const logsZ = parts.filter((pt) => eqc(dims(pt)[2], 0.75) && eqc(dims(pt)[0], 0.15));
  assert.strictEqual(logsX.length, 2, '织席沿 X 原木 ×2(长 0.75×截面 0.15, 下层)');
  assert.strictEqual(logsZ.length, 2, '织席沿 Z 原木 ×2(同尺寸, 上层——两轴交错)');
  for (const pt of logsX) {
    assert.ok(eqc(pt.bb[1], 5), 'X 原木贴地(y=格底): 实际 ' + pt.bb[1]);
  }
  for (const pt of logsZ) {
    assert.ok(pt.bb[1] > 5 && pt.bb[1] < 5.15,
        'Z 原木底悬浮于 X 层内(两轴交错半搭互穿 §4): 实际 ' + pt.bb[1]);
  }
  const coal = parts.filter((pt) => !logsX.includes(pt) && !logsZ.includes(pt));
  assert.strictEqual(coal.length, 2, '炭堆=主盒+错位小盒×1');
  const coalTop = Math.max(...coal.map((pt) => pt.bb[4]));
  assert.ok(coalTop <= 5.35, '炭堆顶 ≤0.35(§4.4 矮块锚①): 实际 ' + (coalTop - 5));
  const allTop = Math.max(...parts.map((pt) => pt.bb[4]));
  assert.ok(allTop <= 5.5,
      '静态整体顶 ≤0.5(§4.4; 焰片 0.71 归 R-4 不在本口径): 实际 ' + (allTop - 5));
  assert.ok(eqc(Math.min(...parts.map((pt) => pt.bb[1])), 5), '整体贴地(最低部件触格底)');
  /* 贴地跳底面: 贴地部件(X 原木)零底面; 悬空部件(Z 原木, 底 0.075 中缝可见)绘底面(§4 表) */
  const bottomFaces = (pt) => pt.faces.filter((f) => f.n[1] === -1);
  for (const pt of logsX) {
    assert.strictEqual(bottomFaces(pt).length, 0,
        '贴地原木跳底面(pushBedBox 同款, 底面贴地不可见)');
  }
  for (const pt of logsZ) {
    assert.strictEqual(bottomFaces(pt).length, 1,
        '悬空 Z 原木绘底面(底 0.075 在中缝可见, §4 表备注)');
  }
});

const CF_PARTS_WANT = [ /* 方案 §4 建议值表(几何尺寸权威; 格内局部 AABB, verify-parts.js 对撞此常量) */
  [0.125, 0.000, 0.215, 0.875, 0.150, 0.365], /* 原木·沿 X 1: x∈[0.125,0.875] y∈[0,0.15] z 心 0.29 截面 0.15 */
  [0.125, 0.000, 0.635, 0.875, 0.150, 0.785], /* 原木·沿 X 2: z 心 0.71 */
  [0.215, 0.075, 0.125, 0.365, 0.225, 0.875], /* 原木·沿 Z 1: 半搭互穿 y∈[0.075,0.225] x 心 0.29 */
  [0.635, 0.075, 0.125, 0.785, 0.225, 0.875], /* 原木·沿 Z 2: x 心 0.71 */
  [0.300, 0.150, 0.300, 0.700, 0.300, 0.700], /* 炭堆主盒: 0.4 见方 y∈[0.15,0.30] */
  [0.460, 0.240, 0.460, 0.660, 0.340, 0.660], /* 炭堆小盒: 0.2 见方 心(0.56,0.56) y∈[0.24,0.34] 沉入 0.06 */
];
test('篝火 meshChunk R-2: CF_PARTS 值表逐值=方案 §4(几何尺寸权威) — ' +
    '原木 0.75×0.15 两轴分层心 0.29/0.71/主盒 0.4 见方/小盒 0.2 见方心(0.56,0.56)沉入 0.06', () => {
  const t = loadAtlas();
  const p = mkPack(1);
  p.set(8, 5, 8, t.B_CAMPFIRE);
  const parts = partsOf(t.MeshCore.meshChunk(p, atlasOpt(t)).atlas);
  assert.strictEqual(parts.length, CF_PARTS_WANT.length, '部件数=值表条数');
  /* 格世界原点自 pack 派生(水平=bx+lx/bz+lz), 不硬编码 */
  const got = parts.map((pt) => localBB(pt, p.bx + 8, 5, p.bz + 8));
  for (const w of CF_PARTS_WANT) {
    assert.ok(got.some((g) => g.every((v, i) => eqc(v, w[i]))),
        'CF_PARTS 值表缺部件: 期望 [' + w.join(', ') + '] 实有 ' +
        got.map((g) => '[' + g.map((v) => +v.toFixed(4)).join(',') + ']').join(' '));
  }
});

test('篝火 meshChunk R-2: 两态 tile 分派 — 原木端面 68/皮侧 69(燃熄共用)+炭堆顶 70 侧 71(燃)/' +
    '顶 72 侧 73(熄) 逐面落格, 每一绘出面 UV 落本态部件表四格之一(UI 定稿 §4.1 接线表)', () => {
  const t = loadAtlas();
  const classify = (pt) => {
    const dx = pt.bb[3] - pt.bb[0]; const dz = pt.bb[5] - pt.bb[2];
    if (eqc(dz, 0.75) && eqc(dx, 0.15)) return {endAxis: 2}; /* Z 原木: 端面=±Z */
    if (eqc(dx, 0.75) && eqc(dz, 0.15)) return {endAxis: 0}; /* X 原木: 端面=±X */
    return null; /* 炭堆(顶/侧分态) */
  };
  const checkState = (id, topTile, sideTile) => {
    const p = mkPack(1);
    p.set(8, 5, 8, id);
    const r = t.MeshCore.meshChunk(p, atlasOpt(t));
    const parts = partsOf(r.atlas);
    assert.strictEqual(parts.length, 6, '前置: 六静态部件(两态同结构 §4.1)');
    let nEnd = 0; let nLogSide = 0; let nTop = 0; let nCoalSide = 0;
    for (const pt of parts) {
      const c = classify(pt);
      for (const f of pt.faces) {
        const uvs = quadUVs(r.atlas, f.vi);
        assert.ok([68, 69, topTile, sideTile].some((ti) => uvInRect(t.TextureAtlas.tileUV(ti), uvs)),
            '每一绘出面 UV 落本态部件表四格之一(防 undefined 格号 NaN 采样)');
        if (c) {
          if (f.n[c.endAxis] !== 0) {
            assert.ok(uvInRect(t.TextureAtlas.tileUV(68), uvs),
                '原木端面 UV 落 68(燃熄共用)');
            nEnd++;
          } else if (f.n[1] === 0) {
            assert.ok(uvInRect(t.TextureAtlas.tileUV(69), uvs),
                '原木皮侧 UV 落 69(燃熄共用)');
            nLogSide++;
          }
        } else if (f.n[1] === 1) {
          assert.ok(uvInRect(t.TextureAtlas.tileUV(topTile), uvs),
              '炭堆顶 UV 落 ' + topTile);
          nTop++;
        } else if (f.n[1] === 0) {
          assert.ok(uvInRect(t.TextureAtlas.tileUV(sideTile), uvs),
              '炭堆侧 UV 落 ' + sideTile);
          nCoalSide++;
        }
      }
    }
    assert.ok(nEnd >= 8, '四根原木端面在绘(每根 2 端): ' + nEnd);
    assert.ok(nLogSide >= 8, '原木皮侧面在绘: ' + nLogSide);
    assert.ok(nTop >= 2, '炭堆两盒顶面在绘: ' + nTop);
    assert.ok(nCoalSide >= 8, '炭堆侧面在绘: ' + nCoalSide);
  };
  checkState(t.B_CAMPFIRE, 70, 71);
  checkState(t.B_CAMPFIRE_OUT, 72, 73);
});

test('篝火几何不变量 R-2: 全部件包围盒 ⊆ 自有格 [0,1)³ — 零侵入邻格(ADR-0020 拾取配套: ' +
    '邻格拾取语义零污染, 方案 b 题)', () => {
  const t = loadAtlas();
  const p = mkPack(1);
  p.set(8, 5, 8, t.B_CAMPFIRE);
  /* 格世界原点自 pack 派生(水平=bx+lx/bz+lz, 垂直=y 直通), 不硬编码 */
  const ox = p.bx + 8; const oy = 5; const oz = p.bz + 8;
  const parts = partsOf(t.MeshCore.meshChunk(p, atlasOpt(t)).atlas);
  assert.ok(parts.length > 0, '前置: 图集通道有几何');
  for (const pt of parts) {
    assert.ok(pt.bb[0] >= ox && pt.bb[3] < ox + 1, '部件 x ∈ [' + ox + ',' + (ox + 1) + '): ' + pt.bb);
    assert.ok(pt.bb[1] >= oy && pt.bb[4] < oy + 1, '部件 y ∈ [' + oy + ',' + (oy + 1) + '): ' + pt.bb);
    assert.ok(pt.bb[2] >= oz && pt.bb[5] < oz + 1, '部件 z ∈ [' + oz + ',' + (oz + 1) + '): ' + pt.bb);
  }
});

test('篝火几何不变量 R-2: 任意两部件无共面重叠面 — z-fight 静态免疫(面片对面非共面判定, 方案 §4)', () => {
  const t = loadAtlas();
  const p = mkPack(1);
  p.set(8, 5, 8, t.B_CAMPFIRE);
  const parts = partsOf(t.MeshCore.meshChunk(p, atlasOpt(t)).atlas);
  assert.ok(parts.length >= 2, '前置: 多部件在场(单盒无部件对面可言)');
  /* z-fight 条件=同法线轴同平面坐标且面内矩形正面积重叠。只判不同部件:
     同部件盒面拓扑保证互不重叠; 共享环边已被部件聚类归并 */
  const rectOf = (f, ax) => {/* 法线轴 ax; 返回面内两轴 [min,max,min,max] */
    const o = [0, 1, 2].filter((a) => a !== ax);
    let a0 = Infinity; let a1 = -Infinity; let b0 = Infinity; let b1 = -Infinity;
    for (const p of f.v) {
      if (p[o[0]] < a0) a0 = p[o[0]];
      if (p[o[0]] > a1) a1 = p[o[0]];
      if (p[o[1]] < b0) b0 = p[o[1]];
      if (p[o[1]] > b1) b1 = p[o[1]];
    }
    return [a0, a1, b0, b1];
  };
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      for (const fa of parts[i].faces) {
        for (const fb of parts[j].faces) {
          const ax = fa.n.findIndex((c) => c !== 0);
          if (ax < 0 || fb.n[ax] === 0) continue; /* 法线轴不同 → 不共面 */
          const pa = fa.v[0][ax]; const pb = fb.v[0][ax];
          if (!eqc(pa, pb)) continue; /* 平面坐标不同 → 不共面 */
          const ra = rectOf(fa, ax); const rb = rectOf(fb, ax);
          const ox = Math.min(ra[1], rb[1]) - Math.max(ra[0], rb[0]);
          const oz = Math.min(ra[3], rb[3]) - Math.max(ra[2], rb[2]);
          assert.ok(!(ox > 1e-9 && oz > 1e-9),
              '部件 ' + i + ' 与 ' + j + ' 在轴 ' + ax + ' 平面 ' + pa +
              ' 共面重叠(重叠 ' + ox + 'x' + oz + ')——z-fight');
        }
      }
    }
  }
});

test('篝火几何不变量 R-2: 同输入同输出零随机 — 同 pack 两次网格化+两独立 vm 重载逐字节一致' +
    '(§4.5-3 无 rng 几何, 确定性重放红线)', () => {
  const t = loadAtlas();
  const p = mkPack(1);
  p.set(8, 5, 8, t.B_CAMPFIRE);
  const flat = (r) => JSON.stringify({
    positions: r.atlas.positions, uvs: r.atlas.uvs, normals: r.atlas.normals,
    indices: r.atlas.indices, sky: r.atlas.sky, block: r.atlas.block, n: r.atlas.n,
  });
  const s1 = flat(t.MeshCore.meshChunk(p, atlasOpt(t)));
  const s2 = flat(t.MeshCore.meshChunk(p, atlasOpt(t)));
  assert.strictEqual(s1, s2, '同 pack 两次网格化逐字节一致(零随机)');
  const t2 = loadAtlas();
  const p2 = mkPack(1);
  p2.set(8, 5, 8, t2.B_CAMPFIRE);
  assert.strictEqual(s1, flat(t2.MeshCore.meshChunk(p2, atlasOpt(t2))),
      '独立 vm 重载再网格化逐字节一致(零模块级 rng)');
  const q = mkPack(1);
  q.set(8, 5, 8, t.B_CAMPFIRE_OUT);
  const s4 = flat(t.MeshCore.meshChunk(q, atlasOpt(t)));
  assert.strictEqual(s4, flat(t.MeshCore.meshChunk(q, atlasOpt(t))),
      '熄灭态同 pack 两次逐字节一致(两态同结构同判据)');
});

test('篝火 meshChunk: 顶点光取自身格 — 燃烧态 light 15 夜面自亮/熄灭态暗块(UI 定稿 §4.5-2 程序面; 人眼夜辨归 T-C12)', () => {
  const t = loadAtlas();
  const p = mkPackL(1);
  p.set(8, 5, 8, t.B_CAMPFIRE);
  p.setL(8, 5, 8, 0, 15); /* 夜: sky 0; 光源格自身 block=15(light-core 光源格例外口径, T-C1 light 行) */
  const r = t.MeshCore.meshChunk(p, atlasOpt(t));
  assert.ok(r.atlas && quads(r.atlas) > 0,
      '燃烧态在图集通道(R-2 起多部件载体, 取光语义不变)');
  for (let i = 0; i < r.atlas.block.length; i++) {
    assert.strictEqual(r.atlas.block[i], 1, '燃烧态面顶点 block 光=15/15(夜间读作发光体)');
  }
  const q = mkPackL(1);
  q.set(8, 5, 8, t.B_CAMPFIRE_OUT);
  q.setL(8, 5, 8, 13, 0); /* 熄灭态零光(§4.5-2: 夜间读作暗块) */
  const r2 = t.MeshCore.meshChunk(q, atlasOpt(t));
  for (let i = 0; i < r2.atlas.block.length; i++) {
    assert.strictEqual(r2.atlas.block[i], 0, '熄灭态面顶点 block 光=0');
  }
});

/* ============ 篝火熄灭态顶点光(T-C8b 补丁): 面朝向邻格采样, ADR 0012 T4 同构 ============ */
/* SPEC-1 评审实证(H2 前口径): 熄灭态 solid+opaque → 旧 mkPolicy 判挡光格, 自身格
   sky/block 恒 0, pushCampfireBox 旧径取自身格=五面全 0, 白昼近黑(灰烬斑/原木床
   不可见, 读作黑团)——「认得出熄灭篝火→可重燃」可供性依赖白昼可见(design-lead
   裁定 2026-11-16, 裁「修」)。取自身格对透光格(pushThin/pushBedBox 消费者)正确、
   对挡光格是语义错配; 修法=T4 口径: 每面取面朝向邻格光(pushGateSign/ADR 0012
   同构; 门额牌 2026-11-23 起另裁定翻新取自身格=牌格 H2 后透光+贴柱缝黑面修复,
   见 texture-atlas 门额牌顶点光段, 本组篝火熄态口径不变)。燃烧态零改动: 光源格
   mkPolicy 例外自身格 block=15, 取自身格语义正确(既有断言不回退)。
   R-7/ADR-0021 注记: 光挡光谓词已加 thin 例外(实心且非玻璃且非薄块), 实场熄格
   自身格有 sky=15 直灌值 — 熄态黑框已由引擎面归位; 本组断言 mkPackL 手注入
   不跑真引擎, 锁 mesh 逐面朝向格采样口径 — 口径不变, 断言零弱化。 */
test('meshChunk: 篝火熄灭态顶点光取面朝向邻格 — 逐面各取朝向格(R-2 多部件换载体, 白昼上邻 sky 15 顶面高亮, T-C8b T4 同构)', () => {
  const t = loadAtlas();
  /* 白昼口径: 熄灭篝火 (8,5,8) 挡光格自身恒 0; 上邻露天天光 15(评审 SPEC-1 实测可用);
     四水平邻异值(13/6/0/5)——异值才能钉死「逐面各取朝向格」(同值分辨不出采样源) */
  const p = mkPackL(1);
  p.set(8, 5, 8, t.B_CAMPFIRE_OUT);
  p.setL(8, 5, 8, 0, 0); /* 自身格: 挡光格恒 0(旧径白昼近黑病灶) */
  p.setL(8, 6, 8, 15, 0); /* 上邻: 白昼露天天光 */
  p.setL(7, 5, 8, 13, 0); /* 西邻: 天光 13(T4 白天口径同款值) */
  p.setL(9, 5, 8, 6, 0); /* 东邻 */
  p.setL(8, 5, 7, 0, 0); /* 北邻: 无天光 */
  p.setL(8, 5, 9, 5, 0); /* 南邻 */
  const r = t.MeshCore.meshChunk(p, atlasOpt(t));
  const byN = quadsByNormal(r.atlas);
  assert.ok(faceSkyEq(r.atlas, byN.get('0,1,0'), s15(15)),
      '顶面 sky=上邻格 15(白昼灰烬斑/原木床三档可辨), 不取自身格 0');
  assert.ok(faceSkyEq(r.atlas, byN.get('-1,0,0'), s15(13)), '西面 sky=西邻格 13');
  assert.ok(faceSkyEq(r.atlas, byN.get('1,0,0'), s15(6)), '东面 sky=东邻格 6');
  assert.ok(faceSkyEq(r.atlas, byN.get('0,0,-1'), s15(0)), '北面 sky=北邻格 0');
  assert.ok(faceSkyEq(r.atlas, byN.get('0,0,1'), s15(5)), '南面 sky=南邻格 5');
  /* block 通道同口径(T4 壁灯照牌同构): 邻格光源照熄灭篝火 → 对应面顶点跟随 */
  p.setL(7, 5, 8, 13, 14);
  const r3 = t.MeshCore.meshChunk(p, atlasOpt(t));
  assert.ok(faceBlkEq(r3.atlas, quadsByNormal(r3.atlas).get('-1,0,0'), s15(14)),
      '熄灭态西面 block=西邻格 14(邻光照灰烬, T4 口径双通道)');
});

test('meshChunk: 篝火两态取光口径不回退 — 熄灭态夜间全邻无光仍读暗块(§4.5-2), 燃烧态自亮仍取自身格(T-C8b 零改动锚)', () => {
  const t = loadAtlas();
  /* 夜间熄灭态: 五邻全 0 → 全面 0(design-lead 判据「夜间仍读暗块」程序面) */
  const p = mkPackL(1);
  p.set(8, 5, 8, t.B_CAMPFIRE_OUT);
  p.setL(8, 5, 8, 0, 0);
  let r = t.MeshCore.meshChunk(p, atlasOpt(t));
  for (let i = 0; i < r.atlas.sky.length; i++) {
    assert.strictEqual(r.atlas.sky[i], 0, '夜间熄灭态面顶点 sky=0(暗块不回退)');
  }
  for (let i = 0; i < r.atlas.block.length; i++) {
    assert.strictEqual(r.atlas.block[i], 0, '夜间熄灭态面顶点 block=0(暗块不回退)');
  }
  /* 燃烧态零改动锚: 取光分支只属熄灭态——自身格仍取自身(夜 sky 0/block 15),
     上邻白昼天光 15 不得渗入燃烧态任一通道 */
  const q = mkPackL(1);
  q.set(8, 5, 8, t.B_CAMPFIRE);
  q.setL(8, 5, 8, 0, 15); /* 光源格例外: block=15 自亮(T-C1 light 行) */
  q.setL(8, 6, 8, 15, 0); /* 上邻白昼天光(误改燃烧态=邻格采样即渗入, 此锚红) */
  r = t.MeshCore.meshChunk(q, atlasOpt(t));
  for (let i = 0; i < r.atlas.block.length; i++) {
    assert.strictEqual(r.atlas.block[i], 1, '燃烧态面顶点 block=15/15 自亮(既有锚原样)');
  }
  for (let i = 0; i < r.atlas.sky.length; i++) {
    assert.strictEqual(r.atlas.sky[i], 0, '燃烧态面顶点 sky=自身格 0(零改动: 邻格天光不渗入)');
  }
});

/* ============ 格内细件图集映射(T-W6a C1 红相 7) ============ */

test('细件图集映射(T-W6a): layout.tiles[细件 id] === layout.tiles[母方块](零新图集格); count 85(含 A1 续水面三格+A3 松叶, 细件仍零新格)', () => {
  const t = loadAtlas();
  const L = t.TextureAtlas.layout;
  /* 零新图集格(U1 §4.2 像素窗通则): 细件全部映射到母方块既有格
     (木板 T_PLANKS=8 / 圆石 T_COBBLE=4), 像素窗由 mesh 侧按通则取 */
  for (const id of [83, 84, 85, 89, 90, 91, 92, 97]) {
    assert.strictEqual(L.tiles[id], L.tiles[6], '细件 ' + id + ' 应映射木板母格(T_PLANKS)');
  }
  for (const id of [86, 87, 88, 93, 94, 95, 96]) {
    assert.strictEqual(L.tiles[id], L.tiles[4], '细件 ' + id + ' 应映射圆石母格(T_COBBLE)');
  }
  assert.strictEqual(t.TextureAtlas.count, 86,
      '图集格数 86(最高格 85; 细件零新格——77~80 T-FOR-A1, 81~83 水面候选, 84 松叶, 85 基岩)');
});

/* ============ 白桦三格 + 锈蚀轨道(T-FOR-A1) ============
   像素规格权威: N稿(docs/design/world-forest-redesign-spec-north.md)F.2
   T-N01/T-N02/T-N03 + U稿(world-forest-redesign-spec-underground.md)F.4 T-U01。
   四格 77~80 号段顺延(count 77→81);本票只供格——B_BIRCH_LOG/B_BIRCH_LEAVES/
   B_RAIL_OLD 的 config 行与 layout 接线归消费票(T-FOR-16/T-FOR-12), 故四格不经
   layout、按 PAINTERS 下标直测(tilePixels)。
   T-U01 格底与钢灰落位经用户请示裁定(2026-11-30): 透明底(alpha 0, MC 轨道
   惯例, 图集材质 alphaTest 真透先例=火把/门板/树叶) + 钢灰=轨条上零星未锈残钢;
   外缘 1px 暗描边随透明底落为枕木两端深锈描边帽(裁定 C 派生裁量, 红方留痕);
   锈高光每轨 1~3px 与轨条枕木像素位为红方落库裁量(规格未钉计数与坐标)。 */

/* 十六进制色 → [r,g,b](规格色板照抄) */
function hexRGB(s) {
  return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
}
/* 三通道精确相等(不比 alpha) */
function eqRGB(p, c) {
  return p[0] === c[0] && p[1] === c[1] && p[2] === c[2];
}
/* 水平连续同色段提取(行内相邻同 RGB 且不透明记一段)——短划/横纹/轨条计数用 */
function colorRuns(px, c) {
  const runs = [];
  for (let y = 0; y < 16; y++) {
    let x = 0;
    while (x < 16) {
      const p = px[y * 16 + x];
      if (p[3] === 255 && eqRGB(p, c)) {
        let len = 1;
        while (x + len < 16) {
          const q = px[y * 16 + x + len];
          if (q[3] === 255 && eqRGB(q, c)) len++;
          else break;
        }
        runs.push({x: x, y: y, len: len});
        x += len;
      } else {
        x++;
      }
    }
  }
  return runs;
}
/* 噪界: 每 RGB 通道落在 [floor(base*lo)-1, ceil(base*hi)+1](Uint8Clamped 舍入 slack 1) */
function withinNoise(p, base, lo, hi) {
  for (let c = 0; c < 3; c++) {
    if (p[c] < Math.floor(base[c] * lo) - 1 || p[c] > Math.ceil(base[c] * hi) + 1) return false;
  }
  return true;
}

test('count 基线(T-FOR-A1 → A1 续 → A3): 77→81→84→85 — 白桦木侧/白桦木顶/桦叶/锈蚀轨道四格 77~80 + 水面候选三格 81~83 + 松叶 84 号段顺延', () => {
  const t = loadAtlas();
  assert.strictEqual(t.TextureAtlas.count, 86,
      'count=86(PAINTERS 0~85 连续; 77~80 T-FOR-A1, 81~83 水面候选, 84 松叶, 85 基岩)');
});

test('确定性(T-FOR-A1): 四新格 77~80 两次 paintAll 逐像素一致(同 seed 同图, mulberry32 每格派生种子)', () => {
  const t = loadAtlas();
  const a = t.TextureAtlas.paintAll();
  const b = t.TextureAtlas.paintAll();
  for (const idx of [77, 78, 79, 80]) {
    const pa = tilePixels(t, a, idx);
    const pb = tilePixels(t, b, idx);
    for (let i = 0; i < 256; i++) {
      assert.deepStrictEqual(pa[i], pb[i], '格 ' + idx + ' 像素 ' + i + ' 两次绘制应一致');
    }
  }
});

test('像素 T-N01 白桦木侧(77, N稿 F.2): 皮底 #D9D5C9 竖条纹(列基调 ±8% 行微噪 ±4%, ' +
    '组合端值锚 #C0BCB2/#F4EFE2=×0.8832/×1.1232 逐通道吻合), 黑短划 7 处(横划 2~3px, ' +
    '50% 概率正下补划) #2A2722, 灰影横纹 4 处(1~2px) #B9B5A8, 零描边全不透明', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  const px = tilePixels(t, all, 77);
  const at = (x, y) => px[y * 16 + x];
  for (const p of px) assert.strictEqual(p[3], 255, '白桦木侧全不透明(实心立方侧面)');
  const BARK = hexRGB('#D9D5C9');
  const DASH = hexRGB('#2A2722');
  const GRAY = hexRGB('#B9B5A8');
  /* 全格三分类: 黑短划/灰影横纹/皮底噪(组合界) — 零描边故无第四类 */
  let dashN = 0;
  let grayN = 0;
  for (const p of px) {
    if (eqRGB(p, DASH)) dashN++;
    else if (eqRGB(p, GRAY)) grayN++;
    else if (!withinNoise(p, BARK, 0.8832, 1.1232)) {
      assert.fail('离格像素 [' + [p[0], p[1], p[2]] + '](非黑短划/灰影横纹, 越皮底噪界)');
    }
  }
  /* 黑短划: 7 处主划各 2~3px + 至多 7 处补划 → 段数 7~14, 每段 2~3px, 像素全部成段 */
  const dashRuns = colorRuns(px, DASH);
  assert.ok(dashRuns.length >= 7 && dashRuns.length <= 14,
      '黑短划段数 7~14(实测 ' + dashRuns.length + ')');
  for (const r of dashRuns) {
    assert.ok(r.len >= 2 && r.len <= 3, '黑短划横划 2~3px(实测 ' + r.len + ')');
  }
  assert.strictEqual(dashN, dashRuns.reduce((s, r) => s + r.len, 0), '黑像素应全部成段');
  /* 灰影横纹: 恰 4 处, 每处 1~2px */
  const grayRuns = colorRuns(px, GRAY);
  assert.strictEqual(grayRuns.length, 4, '灰影横纹恰 4 处(实测 ' + grayRuns.length + ')');
  for (const r of grayRuns) {
    assert.ok(r.len >= 1 && r.len <= 2, '灰影横纹 1~2px(实测 ' + r.len + ')');
  }
  assert.strictEqual(grayN, grayRuns.reduce((s, r) => s + r.len, 0), '灰影像素应全部成段');
  /* 竖条纹两级幅度: 列基调 ±8%(列内非特征像素比值均值) + 行内微噪 ±4%(单像素对列均值) */
  for (let x = 0; x < 16; x++) {
    let sum = 0;
    const vals = [];
    for (let y = 0; y < 16; y++) {
      const p = at(x, y);
      if (eqRGB(p, DASH) || eqRGB(p, GRAY)) continue;
      let acc = 0;
      for (let c = 0; c < 3; c++) acc += p[c] / BARK[c];
      const ratio = acc / 3;
      sum += ratio;
      vals.push(ratio);
    }
    assert.ok(vals.length > 0, '列 ' + x + ' 应有皮底噪像素');
    const mean = sum / vals.length;
    assert.ok(mean >= 0.90 && mean <= 1.10,
        '列 ' + x + ' 基调应在 ±8%(均值 ' + mean.toFixed(3) + ')');
    for (const v of vals) {
      assert.ok(v / mean >= 0.94 && v / mean <= 1.06,
          '列 ' + x + ' 行内微噪应在 ±4%(比值/列均值 ' + (v / mean).toFixed(3) + ')');
    }
  }
});

test('像素 T-N02 白桦木顶(78, N稿 F.2): 2px 皮边 #D9D5C9(噪 0.06)带 2~3 处黑短划 #2A2722(横划 2~3px), ' +
    '内里 12×12 #E8DEBD(噪 0.04), 格心方环年轮两道边长 7/3 #BCAD8C(=内里×128/158·100/128·62/84), ' +
    '木心 1px #FAF3D4(=内里×170/158·140/128·94/84), 零描边全不透明, 顶/底同图', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  const px = tilePixels(t, all, 78);
  const at = (x, y) => px[y * 16 + x];
  for (const p of px) assert.strictEqual(p[3], 255, '白桦木顶全不透明(top/bottom 面)');
  const BARK = hexRGB('#D9D5C9');
  const DASH = hexRGB('#2A2722');
  const WOOD = hexRGB('#E8DEBD');
  const RING = hexRGB('#BCAD8C');
  const HEART = hexRGB('#FAF3D4');
  const inBand = (x, y) => x < 2 || x >= 14 || y < 2 || y >= 14;
  /* 分区成员: 外圈 2px 皮边带(皮底噪|黑短划) vs 内里 12×12(木色噪|年轮|木心) */
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const p = at(x, y);
      if (inBand(x, y)) {
        assert.ok(eqRGB(p, DASH) || withinNoise(p, BARK, 0.94, 1.06),
            '皮边带 (' + x + ',' + y + ') 应为皮底噪或黑短划, 实测 [' + [p[0], p[1], p[2]] + ']');
      } else {
        assert.ok(eqRGB(p, RING) || eqRGB(p, HEART) || withinNoise(p, WOOD, 0.96, 1.04),
            '内里 (' + x + ',' + y + ') 应为木色噪/年轮/木心, 实测 [' + [p[0], p[1], p[2]] + ']');
      }
    }
  }
  /* 黑短划: 2~3 处, 每处横划 2~3px, 全落在皮边带内(2px 皮边分界的皮斑) */
  const dashRuns = colorRuns(px, DASH);
  assert.ok(dashRuns.length >= 2 && dashRuns.length <= 3,
      '皮边黑短划 2~3 处(实测 ' + dashRuns.length + ')');
  let dashN = 0;
  for (const r of dashRuns) {
    assert.ok(r.len >= 2 && r.len <= 3, '黑短划横划 2~3px(实测 ' + r.len + ')');
    assert.ok(inBand(r.x, r.y) && inBand(r.x + r.len - 1, r.y),
        '黑短划应全在皮边带内(实测 (' + r.x + ',' + r.y + ') 长 ' + r.len + ')');
    dashN += r.len;
  }
  assert.strictEqual(dashN, px.filter((p) => eqRGB(p, DASH)).length, '黑像素应全部成段');
  /* 年轮: 格心两道方环(切比雪夫距 3 与 1, 边长 7/3)共 24+8=32 px 全 #BCAD8C 且不外溢 */
  let ringN = 0;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const d = Math.max(Math.abs(x - 8), Math.abs(y - 8));
      if (d === 3 || d === 1) {
        assert.deepStrictEqual([at(x, y)[0], at(x, y)[1], at(x, y)[2]], RING,
            '年轮 (' + x + ',' + y + ') 应 #BCAD8C');
        ringN++;
      }
    }
  }
  assert.strictEqual(ringN, 32, '两道方环恰 24+8=32 px(实测 ' + ringN + ')');
  assert.strictEqual(px.filter((p) => eqRGB(p, RING)).length, 32, '年轮色不外溢(恰 32 px)');
  /* 木心: 恰 1 px @ 格心 (8,8) */
  assert.deepStrictEqual([at(8, 8)[0], at(8, 8)[1], at(8, 8)[2]], HEART, '木心 (8,8) 应 #FAF3D4');
  assert.strictEqual(px.filter((p) => eqRGB(p, HEART)).length, 1, '木心恰 1 px');
  /* 环间余位露木色噪: 切比雪夫距 2 的四点采样 */
  for (const [x, y] of [[6, 8], [10, 8], [8, 6], [8, 10]]) {
    assert.ok(withinNoise(at(x, y), WOOD, 0.96, 1.04), '环间 (' + x + ',' + y + ') 应露木色');
  }
});

test('像素 T-N03 桦叶(79, N稿 F.2): 亮黄绿底 #6AA33A 强噪 0.12(端值锚 #77B741/#5D8F33=±12%), ' +
    '深叶斑恰 8 处每处 1px #477A29(=橡叶深斑对底色逐通道比值 34/51·96/128·40/56), ' +
    '透明孔洞恰 12 处(alpha 0 不占色) — 孔多斑少读「亮、透、碎」', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  const px = tilePixels(t, all, 79);
  const LEAF = hexRGB('#6AA33A');
  const SPOT = hexRGB('#477A29');
  let holes = 0;
  let spots = 0;
  let noise = 0;
  for (const p of px) {
    if (p[3] === 0) {
      holes++;
      continue;
    }
    assert.strictEqual(p[3], 255, '非孔洞像素应全不透明');
    if (eqRGB(p, SPOT)) spots++;
    else if (withinNoise(p, LEAF, 0.88, 1.12)) noise++;
    else assert.fail('离格像素 [' + [p[0], p[1], p[2]] + '](非深叶斑且越底噪界)');
  }
  assert.strictEqual(holes, 12, '透明孔洞恰 12 处(实测 ' + holes + ')');
  assert.strictEqual(spots, 8, '深叶斑恰 8 处 1px(实测 ' + spots + ')');
  assert.ok(noise >= 256 - 12 - 8, '底噪应为其余全部像素(实测 ' + noise + ')');
});

test('像素 T-U01 锈蚀轨道(80, U稿 F.4 + 请示裁定 C 2026-11-30): 透明底(alpha 0, MC 轨道惯例), ' +
    '3 根枕木 #6B4A2E 竖条各 2px 宽(x=2-3/7-8/12-13)全高 y0~15 且外缘 y0/y15 深锈 #5C3320 描边帽, ' +
    '2 条锈轨各 2px 高(y=4-5/12-13, 间隔 6px=行 6..11)全跨 x0~15: 锈橙 #8A4B2A 基底 + ' +
    '每 3~4px 一处 1px 深锈斑(每轨 4~5 处) + 锈高光 #B86A3C(每轨 1~3px) + 钢灰残钢 #7A7D82(每轨 2~3px)', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  const px = tilePixels(t, all, 80);
  const at = (x, y) => px[y * 16 + x];
  const RUST = hexRGB('#8A4B2A');
  const DEEP = hexRGB('#5C3320');
  const STEEL = hexRGB('#7A7D82');
  const TIE = hexRGB('#6B4A2E');
  const HL = hexRGB('#B86A3C');
  const railRow = (y) => (y >= 4 && y <= 5) || (y >= 12 && y <= 13);
  const tieCol = (x) => (x >= 2 && x <= 3) || (x >= 7 && x <= 8) || (x >= 12 && x <= 13);
  /* 全格三分类: 轨条行/枕木列 = 不透明, 其余 = 透明底(裁定 C) */
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const p = at(x, y);
      if (railRow(y) || tieCol(x)) {
        assert.strictEqual(p[3], 255, '(' + x + ',' + y + ') 轨条/枕木区应不透明');
      } else {
        assert.strictEqual(p[3], 0, '(' + x + ',' + y + ') 格底应透明(alpha 0)');
      }
    }
  }
  /* 轨条逐轨: 色板四分类 + 深锈斑节奏(每 3~4px 一处 1px)+ 钢灰/高光计数 */
  for (const y0 of [4, 12]) {
    const kinds = {rust: 0, deep: 0, steel: 0, hl: 0};
    const spotXs = [];
    for (let y = y0; y < y0 + 2; y++) {
      for (let x = 0; x < 16; x++) {
        const p = at(x, y);
        if (eqRGB(p, RUST)) kinds.rust++;
        else if (eqRGB(p, DEEP)) {
          kinds.deep++;
          spotXs.push(x);
        } else if (eqRGB(p, STEEL)) kinds.steel++;
        else if (eqRGB(p, HL)) kinds.hl++;
        else assert.fail('轨条像素离色板 [' + [p[0], p[1], p[2]] + '] @(' + x + ',' + y + ')');
      }
    }
    assert.ok(kinds.rust >= 21, '轨条 y' + y0 + ' 锈橙基底为主(实测 ' + kinds.rust + '/32)');
    assert.ok(spotXs.length >= 4 && spotXs.length <= 5,
        '轨条 y' + y0 + ' 深锈斑 4~5 处(每 3~4px 一处, 实测 ' + spotXs.length + ')');
    spotXs.sort((a, b) => a - b);
    for (let i = 1; i < spotXs.length; i++) {
      const gap = spotXs[i] - spotXs[i - 1];
      assert.ok(gap === 3 || gap === 4, '深锈斑应每 3~4px 一处(实测距 ' + gap + ')');
    }
    assert.ok(kinds.steel >= 2 && kinds.steel <= 3,
        '钢灰残钢每轨 2~3px(实测 ' + kinds.steel + ')');
    assert.ok(kinds.hl >= 1 && kinds.hl <= 3, '锈高光每轨 1~3px(实测 ' + kinds.hl + ')');
  }
  /* 枕木: 全高竖条 — y0/y15 深锈描边帽, y1..14 枕木褐(轨条交叠行除外) */
  for (let x = 0; x < 16; x++) {
    if (!tieCol(x)) continue;
    for (const y of [0, 15]) {
      assert.deepStrictEqual([at(x, y)[0], at(x, y)[1], at(x, y)[2]], DEEP,
          '枕木外缘描边帽 (' + x + ',' + y + ') 应深锈');
    }
    for (let y = 1; y <= 14; y++) {
      if (railRow(y)) continue;
      assert.deepStrictEqual([at(x, y)[0], at(x, y)[1], at(x, y)[2]], TIE,
          '枕木褐 (' + x + ',' + y + ') 应 #6B4A2E');
    }
  }
  /* 不透明计数对账: 枕木 3×2×16=96(含帽与轨交叠) + 轨条独占 2×2×16−交叠 24=40 → 136 */
  let opaque = 0;
  for (const p of px) if (p[3] === 255) opaque++;
  assert.strictEqual(opaque, 136, '不透明像素恰 136(实测 ' + opaque + ')');
});

/* ============ 水面贴图候选三格(81~83, 世界森林重制 A1 续——只供格不接线) ============
   根因=design-lead 审查 #10: B_WATER 纯色 [0.25,0.45,0.85] 走 glass 通道 opacity 0.32,
   黄沙底混 32% 蓝趋中性灰 → 湖/池俯视读「灰色水泥」。三款同一画笔换参:
   W-A 浅水·湖 / W-B 深水·河 / W-C 静水·暮; 像素带半透 alpha(0<a<255, 图集首例),
   入集口径照 B_ICE 整格同图 number 简写——B_WATER 的 config 行与 layout 接线归
   设计定稿 D2 消费票, 三格按 PAINTERS 下标直测(tilePixels)不经 layout。
   参数表照抄画师(规格=派令 A1 三款候选); alpha 口径须知(交 D2): atlasMat 现只配
   alphaTest 0.5 非 transparent——半透像素在现材质下渲为全实色, 透视沙底须接线票
   另配 transparent 材质(或沿 glass 通道贴图)。本票只锁像素。 */
const WATER_SPEC = [ /* [格号, 款名, 底色, 噪幅, 体alpha, 波纹行, 缺口lo, 缺口hi, 脊×, 谷×, 脊alpha, 闪点对数, 闪点色, 闪点alpha] */
  [81, 'W-A 浅水·湖', [88, 184, 220], 0.04, 0.70, [3, 8, 13], 1, 2, 1.14, 0.90, 0.76, 5, [222, 242, 250], 0.88],
  [82, 'W-B 深水·河', [48, 128, 222], 0.05, 0.85, [1, 5, 9, 13], 1, 3, 1.18, 0.84, 0.89, 7, [214, 236, 252], 0.93],
  [83, 'W-C 静水·暮', [72, 116, 204], 0.03, 0.80, [5, 13], 0, 1, 1.07, 0.95, 0.82, 3, [170, 196, 230], 0.86],
];
const WATER_NOMINAL_ALPHA = {81: 0.70, 82: 0.85, 83: 0.80}; /* 派令名义体 alpha(W-A/W-B/W-C) */
/* Uint8ClampedArray 同款舍入/钳位(与 setP 写入路径一致) */
const u8c = (v) => new Uint8ClampedArray([v])[0];
const scaleC = (c, k) => [u8c(c[0] * k), u8c(c[1] * k), u8c(c[2] * k)];
/* 单格走查(三格共用): alpha 区间/色类四分/可见占比/波脊形态/闪点横对, 返回色类计数 */
function checkWaterTile(t, all, sp) {
  const [idx, name, base, amp, alpha, waves, nLo, nHi, crestK, troughK, crestAlpha, glintN, glint, glintAlpha] = sp;
  const px = tilePixels(t, all, idx);
  const at = (x, y) => px[y * 16 + x];
  const CREST = scaleC(base, crestK); const TROUGH = scaleC(base, troughK);
  const bodyA = Math.round(alpha * 255); const crestA = Math.round(crestAlpha * 255);
  const glintA = Math.round(glintAlpha * 255);
  /* 色类四分(先按 alpha 分三档, 体 alpha 档内再分暗谷精确色/底噪) */
  const kind = (p) => p[3] === glintA ? 'glint' : p[3] === crestA ? 'crest' : (eqRGB(p, TROUGH) ? 'trough' : 'base');
  const n = {glint: 0, crest: 0, trough: 0, base: 0};
  const sum = [0, 0, 0];
  let visible = 0;
  for (const p of px) {
    assert.ok(p[3] === bodyA || p[3] === crestA || p[3] === glintA,
        name + ' alpha 应∈{体 ' + bodyA + ', 脊 ' + crestA + ', 闪点 ' + glintA + '}, 实测 ' + p[3]);
    assert.ok(p[3] > 0 && p[3] < 255, name + ' 像素应半透 0<alpha<255(无全透无全实), 实测 ' + p[3]);
    if (p[3] >= 128) visible++; /* alphaTest 0.5 线 */
    const k = kind(p);
    if (k === 'base') {
      assert.ok(withinNoise(p, base, 1 - amp, 1 + amp),
          name + ' 离格像素 [' + p[0] + ',' + p[1] + ',' + p[2] + '](非闪点/脊/谷且越底噪 ±' + amp + ' 界)');
      for (let c = 0; c < 3; c++) sum[c] += p[c];
    }
    n[k]++;
    /* 色类精确色钉死: 亮脊=底色×脊倍 / 闪点=规格色(画师不走噪, 精确相等) */
    if (k === 'crest') assert.ok(eqRGB(p, CREST), name + ' 亮脊应精确色 ' + CREST + ', 实测 ' + p.slice(0, 3));
    if (k === 'glint') assert.ok(eqRGB(p, glint), name + ' 闪点应精确色 ' + glint + ', 实测 ' + p.slice(0, 3));
  }
  /* ① alpha 区间: 体 alpha 落规格 ±0.03; 脊/闪点 ≥ 体(浪尖反光更实)且 ≤ 体+40; 全格过 alphaTest 可见 */
  assert.ok(Math.abs(alpha - WATER_NOMINAL_ALPHA[idx]) <= 0.03, name + ' 体 alpha 应≈派令名义 ' +
      WATER_NOMINAL_ALPHA[idx] + '(±0.03), 实测 ' + alpha);
  assert.strictEqual(bodyA, Math.round(alpha * 255), name + ' 体 alpha 整像素量化');
  assert.ok(crestA >= bodyA && glintA >= crestA && glintA <= bodyA + 50,
      name + ' 闪点≥脊≥体 alpha 且闪点≤体+50, 实测 ' + bodyA + '/' + crestA + '/' + glintA);
  assert.ok(visible >= 0.95 * 256, name + ' 过 alphaTest 0.5 的可见像素占比 ≥95%, 实测 ' + visible + '/256');
  assert.strictEqual(n.glint, glintN * 2, name + ' 高光像素数=闪点 ' + glintN + ' 对×2px, 实测 ' + n.glint);
  assert.strictEqual(n.trough, 16 * waves.length, name + ' 暗谷像素=16×道数 ' + waves.length + ', 实测 ' + n.trough);
  assert.strictEqual(n.crest + n.glint, 16 * waves.length,
      name + ' 亮脊(含闪点)=16×道数 ' + waves.length + ', 实测 ' + (n.crest + n.glint));
  assert.strictEqual(n.base, 256 - 32 * waves.length, name + ' 底噪像素=其余, 实测 ' + n.base);
  /* ② 基色区间: 底噪均值≈规格底色(±3%/通道) */
  for (let c = 0; c < 3; c++) {
    const mean = sum[c] / n.base;
    assert.ok(mean >= base[c] * 0.97 && mean <= base[c] * 1.03,
        name + ' 底噪均值通道 ' + c + ' 应≈' + base[c] + '(±3%), 实测 ' + mean.toFixed(1));
  }
  /* ③ 波脊形态: 每列恰一个脊(行 y0 或 y0+1), 暗谷紧贴脊下一行; 首尾列恒归脊行(左右向无缝);
        缺口段=极大连续 1 段, 长 2~5, 段间 ≥2 列, 每道 lo~hi 处 */
  const onCrest = (x, y) => {
    const k = (x >= 0 && x < 16 && y < 16) ? kind(at(x, y)) : 'base';
    return k === 'crest' || k === 'glint';
  };
  for (const y0 of waves) {
    const off = [];
    for (let x = 0; x < 16; x++) {
      if (onCrest(x, y0)) off.push(0);
      else if (onCrest(x, y0 + 1)) off.push(1);
      else assert.fail(name + ' 列 ' + x + ' 在波纹行 ' + y0 + ' 应有亮脊, 实测 ' + at(x, y0) + ' / ' + at(x, y0 + 1));
      assert.strictEqual(kind(at(x, y0 + off[x] + 1)), 'trough',
          name + ' 列 ' + x + ' 暗谷应紧贴脊下一行(波纹行 ' + y0 + '), 实测 ' + at(x, y0 + off[x] + 1));
    }
    assert.strictEqual(off[0], 0, name + ' 波纹行 ' + y0 + ' 首列 0 应归脊行(左右向无缝)');
    assert.strictEqual(off[15], 0, name + ' 波纹行 ' + y0 + ' 末列 15 应归脊行(左右向无缝)');
    const segs = [];
    for (let x = 0; x < 16;) {
      if (off[x] === 1) {
        let len = 1;
        while (x + len < 16 && off[x + len] === 1) len++;
        segs.push([x, len]);
        x += len;
      } else x++;
    }
    assert.ok(segs.length >= nLo && segs.length <= nHi,
        name + ' 波纹行 ' + y0 + ' 缺口段 ' + nLo + '~' + nHi + ' 处, 实测 ' + segs.length);
    for (let i = 0; i < segs.length; i++) {
      assert.ok(segs[i][1] >= 2 && segs[i][1] <= 5, name + ' 缺口段长 2~5, 实测 ' + segs[i][1]);
      if (i > 0) {
        assert.ok(segs[i][0] - (segs[i - 1][0] + segs[i - 1][1]) >= 2,
            name + ' 缺口段间 ≥2 列高脊, 实测 ' + (segs[i][0] - (segs[i - 1][0] + segs[i - 1][1])));
      }
    }
  }
  /* ④ 闪点: 恰 n 个 2px 横对, 不 3 连不粘连, 全落波脊行 */
  let pairs = 0;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (kind(at(x, y)) !== 'glint') continue;
      assert.ok(x === 0 || kind(at(x - 1, y)) !== 'glint', name + ' 闪点对不得左粘连 (' + x + ',' + y + ')');
      assert.ok(x + 1 < 16 && kind(at(x + 1, y)) === 'glint', name + ' 闪点应成 2px 横对 (' + x + ',' + y + ')');
      assert.ok(x + 2 >= 16 || kind(at(x + 2, y)) !== 'glint', name + ' 闪点不得 3 连 (' + x + ',' + y + ')');
      assert.ok(waves.some((y0) => y === y0 || y === y0 + 1), name + ' 闪点应落波脊行 (' + x + ',' + y + ')');
      pairs++;
      x++;
    }
  }
  assert.strictEqual(pairs, glintN, name + ' 闪点恰 ' + glintN + ' 对, 实测 ' + pairs);
  return {n, base: sum.map((s) => s / n.base), bodyA};
}

test('count 基线(A1 续): 81→84 — 水面贴图候选三格 81~83 号段顺延, 只供格不接线(B_WATER 不入 layout)', () => {
  const t = loadAtlas();
  assert.strictEqual(t.TextureAtlas.count, 86,
      'count=86(PAINTERS 0~85 连续, 84=A3 松叶, 85=基岩; 81=W-A 82=W-B 83=W-C)');
  assert.strictEqual(t.BLOCKS[24].name, '水', '前置: B_WATER=24(config 既有行, 本票不动)');
  assert.ok(!(24 in t.TextureAtlas.layout.tiles), 'B_WATER 不入图集布局(只供格不接线, 接线归 D2 消费票)');
  assert.ok(t.BLOCKS[24].glass === true, '前置: B_WATER 现仍走 glass 纯色通道(本票不改 config)');
});

for (const sp of WATER_SPEC) {
  test('像素 ' + sp[1] + '(' + sp[0] + '): 半透体 alpha ' + sp[4] + ' · 底噪±' + sp[3] + ' · ' + sp[5].length + ' 道波纹(行 ' +
      sp[5].join('/') + ')亮脊+暗谷成对, 首尾列归脊行 · 闪点 ' + sp[11] + ' 对 2px 横对落脊 · 色类四分零离格', () => {
    const t = loadAtlas();
    checkWaterTile(t, t.TextureAtlas.paintAll(), sp);
  });
}

test('确定性(A1 续): 水面候选三格 81~83 两次 paintAll 逐像素一致(mulberry32 每格派生种子, 零 Math.random)', () => {
  const t = loadAtlas();
  const a = t.TextureAtlas.paintAll();
  const b = t.TextureAtlas.paintAll();
  for (const idx of [81, 82, 83]) {
    const pa = tilePixels(t, a, idx);
    const pb = tilePixels(t, b, idx);
    for (let i = 0; i < 256; i++) {
      assert.deepStrictEqual(pb[i], pa[i], '格 ' + idx + ' 像素 ' + i + ' 两次绘制应一致');
    }
  }
});

test('水面候选三款可辨: W-A 最亮偏青(色相 ≤ 现纯色−15°) / W-B 最饱和·波纹最密(4 道) / W-C 色相=现纯色(保守款)·最淡; ' +
    '体 alpha W-A 0.70 < W-C 0.80 < W-B 0.85; 波纹道数 W-C 2 < W-A 3 < W-B 4; 对比度 W-B > W-A > W-C', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  const hsv = (rgb) => {
    const mx = Math.max(rgb[0], rgb[1], rgb[2]); const mn = Math.min(rgb[0], rgb[1], rgb[2]); const d = mx - mn;
    let h;
    if (d === 0) h = 0;
    else if (mx === rgb[2]) h = 60 * (4 + (rgb[0] - rgb[1]) / d);
    else if (mx === rgb[1]) h = 60 * (2 + (rgb[2] - rgb[0]) / d);
    else h = 60 * ((rgb[1] - rgb[2]) / d);
    return {h: (h + 360) % 360, s: d / mx, l: 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]};
  };
  const got = WATER_SPEC.map((sp) => ({sp, r: checkWaterTile(t, all, sp)}));
  const [a, b, c] = got.map((g) => hsv(g.r.base));
  const now = hsv(t.BLOCKS[24].all.map((v) => v * 255)); /* 现纯色(config BLOCKS[B_WATER].all) */
  /* W-A 清亮偏青: 最亮(luma 高 25+), 色相比现纯色偏青 15°+ */
  assert.ok(a.l > b.l + 25 && a.l > c.l + 25,
      'W-A 应最亮: luma ' + a.l.toFixed(1) + ' vs ' + b.l.toFixed(1) + '/' + c.l.toFixed(1));
  assert.ok(a.h <= now.h - 15, 'W-A 色相应比现纯色 ' + now.h.toFixed(0) + '° 偏青 15°+, 实测 ' + a.h.toFixed(1));
  /* W-B 更饱和蓝: 饱和度最高(高出另两款 0.08+), 色相在 W-A 与 W-C 之间 */
  assert.ok(b.s > a.s + 0.08 && b.s > c.s + 0.08,
      'W-B 应最饱和: s ' + b.s.toFixed(3) + ' vs ' + a.s.toFixed(3) + '/' + c.s.toFixed(3));
  assert.ok(a.h + 12 <= b.h && b.h < c.h,
      '色相序 W-A < W-B < W-C(偏青→蓝→灰蓝): ' + a.h.toFixed(1) + '/' + b.h.toFixed(1) + '/' + c.h.toFixed(1));
  /* W-C 保守款: 色相与现纯色一致(±6°), 对比度最低, 波纹最少 */
  assert.ok(Math.abs(c.h - now.h) <= 6, 'W-C 色相应=现纯色 ' + now.h.toFixed(0) + '°(±6°), 实测 ' + c.h.toFixed(1));
  const contrast = got.map((g) => g.sp[8] - g.sp[9]);
  assert.ok(contrast[1] > contrast[0] && contrast[0] > contrast[2],
      '对比度序 W-B > W-A > W-C: ' + contrast.map((v) => v.toFixed(2)));
  const waveN = got.map((g) => g.sp[5].length);
  assert.deepStrictEqual(waveN, [3, 4, 2], '波纹道数 W-A 3 / W-B 4 / W-C 2');
  assert.ok(got[0].r.bodyA < got[2].r.bodyA && got[2].r.bodyA < got[1].r.bodyA,
      '体 alpha 序 W-A < W-C < W-B: ' + got.map((g) => g.r.bodyA));
});

/* ============ 松叶(84, 世界森林重制 A3——C 类规格勘误 ⑪; D1-impl-2 接线 B_PINE_LEAVES=101) ============
   根因=design-lead 实拍 D1-R2-north-path: pine() 落通用树叶格 7 与橡树同皮, R2 混交林
   松橡一眼分不开; 本格给黑松锥冠一张皮(锥冠深绿, 与圆冠一眼分开)。
   像素规格=派令 A3: T_LEAVES 同构(强噪 0.14 叶团 + 10 粒深斑 + 9 粒透明孔洞, 孔洞数/噪幅/
   斑数三者相等)只换色; 色板=确定性推导(不目测调色): 以 T_LEAVES 底色 #338038 / 深斑 #226028
   为基, 同一 HSL 变换 L×0.75(−25%) · H+12°(绿→蓝绿) · S 不变, 四舍五入取整:
     底 HSL(123.9°, 43.0%, 35.1%) → (135.9°, 43.0%, 26.3%); 精确 38.25/96/53.55 → [38,96,54] #266036
     斑 HSL(125.8°, 47.7%, 25.5%) → (137.8°, 47.7%, 19.1%); 精确 25.5/72/39.3 → [26,72,39] #1A4827
     (斑 R 精确值 25.5 恰半: 四舍五入与 Uint8ClampedArray 对偶舍入均取 26; 备选 25=#194827)
   硬线: 零红(R ≤ 60 且 R < G) · 可辨性 vs 橡叶 9 / 桦叶 79 逐像素 RGB 曼哈顿距离均值 ≥30。
   接线已随 D1-impl-2 落地(规格 §6.1 #9: B_PINE_LEAVES=101 → layout 整格 84, pine() 第 6 参
   ids 注入; scene-kit / blocks-fields / cascade-core 同批钉); 像素断言仍按 PAINTERS 下标
   直测(tilePixels)。 */
const PINE_BASE = hexRGB('#266036'); /* 派生底色 [38,96,54] */
const PINE_SPOT = hexRGB('#1A4827'); /* 派生深斑 [26,72,39] */
/* RGB → HSL(h∈[0,360)°, s/l∈[0,1]): 色板推导备核 */
function rgb2hsl(c) {
  const r = c[0] / 255; const g = c[1] / 255; const b = c[2] / 255;
  const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); const l = (mx + mn) / 2;
  if (mx === mn) return {h: 0, s: 0, l};
  const d = mx - mn; const s = d / (1 - Math.abs(2 * l - 1));
  let h;
  if (mx === r) h = 60 * (((g - b) / d) % 6);
  else if (mx === g) h = 60 * ((b - r) / d + 2);
  else h = 60 * ((r - g) / d + 4);
  return {h: (h + 360) % 360, s, l};
}
/* 逐像素 RGB 曼哈顿距离均值(|ΔR|+|ΔG|+|ΔB| 逐位求和取均): all=全 256 位(透明像素 RGB=0 计入,
   字面口径) / co=双方不透明位(纯色差, 更严口径) */
function manhattanMean(pa, pb) {
  let all = 0; let co = 0; let n = 0;
  for (let i = 0; i < 256; i++) {
    const d = Math.abs(pa[i][0] - pb[i][0]) + Math.abs(pa[i][1] - pb[i][1]) + Math.abs(pa[i][2] - pb[i][2]);
    all += d;
    if (pa[i][3] === 255 && pb[i][3] === 255) {
      co += d; n++;
    }
  }
  return {all: all / 256, co: n ? co / n : 0};
}

test('count 基线(A3 → D1-impl-2 接线): 84→85 — 松叶 84 号段顺延; 接线恰一条 = B_PINE_LEAVES(101) 整格同图', () => {
  const t = loadAtlas();
  assert.strictEqual(t.TextureAtlas.count, 86, 'count=86(PAINTERS 0~85 连续; 84=A3 松叶, 85=基岩)');
  /* 〔D1-impl-2 接线, 规格 §6.1 #9〕A3「不接线」钉同批转: 松叶格 84 由「全表零引用」转
      「恰被 B_PINE_LEAVES 一条引用(整格同图, 树叶 7 同款立方体通道)」; 号段 101 */
  assert.strictEqual(t.B_PINE_LEAVES, 101, 'config 松叶在册 = 101(≥101 下一空号; 100 为锈蚀轨道)');
  assert.strictEqual(t.TextureAtlas.layout.tiles[t.B_PINE_LEAVES], 84, 'layout[101] 松叶整格同图 = 格 84');
  const refs = [];
  for (const [k, e] of Object.entries(t.TextureAtlas.layout.tiles)) {
    const vals = typeof e === 'number' ? [e] : Object.values(e);
    if (vals.includes(84)) refs.push(k);
  }
  assert.deepStrictEqual(refs, ['101'], '松叶格 84 恰被 B_PINE_LEAVES(101) 一条引用');
  assert.ok(usedTiles(t).has(84), '全部被引用格号集合含 84(已接线)');
});

test('像素 松叶(84, A3): 16×16 · T_LEAVES 同构强噪 0.14 叶团 底色 #266036(底噪均值 ±8) · ' +
    '深斑恰色 #1A4827(撒 10 粒, 撞位/被孔洞覆盖可减) · 透明孔洞恰 9(alpha 0, RGB 0 与 T_LEAVES 同口径) · ' +
    '非孔洞全不透明 · 零红(R ≤ 60 且 R < G)', () => {
  const t = loadAtlas();
  const px = tilePixels(t, t.TextureAtlas.paintAll(), 84);
  assert.strictEqual(px.length, 16 * 16, '松叶格 16×16');
  let holes = 0; let spots = 0; let noise = 0;
  const sum = [0, 0, 0];
  for (let i = 0; i < px.length; i++) {
    const p = px[i];
    if (p[3] === 0) { // 孔洞透隙(setP(...,[0,0,0],0): alpha 口径与 T_LEAVES 逐字相同)
      assert.deepStrictEqual(p, [0, 0, 0, 0], '孔洞像素 ' + i + ' 应 [0,0,0] alpha 0, 实测 ' + p);
      holes++;
      continue;
    }
    assert.strictEqual(p[3], 255, '非孔洞像素 ' + i + ' 应全不透明, 实测 alpha ' + p[3]);
    assert.ok(p[0] <= 60 && p[0] < p[1], '零红: 像素 ' + i + ' 应 R ≤ 60 且 R < G, 实测 ' + p.slice(0, 3));
    if (eqRGB(p, PINE_SPOT)) {
      spots++;
    } else {
      assert.ok(withinNoise(p, PINE_BASE, 0.86, 1.14),
          '离格像素 ' + i + ' ' + p.slice(0, 3) + '(非深斑且越底噪 ±14% 界)');
      noise++;
      for (let c = 0; c < 3; c++) sum[c] += p[c];
    }
  }
  assert.strictEqual(holes, 9, '透明孔洞恰 9 处(9 粒撒下无撞位; 实测 ' + holes + ')');
  assert.ok(spots >= 1 && spots <= 10, '深斑可见 1~10 粒(撒 10 粒, 撞位或被孔洞覆盖可减; 实测 ' + spots + ')');
  assert.strictEqual(noise, 256 - holes - spots, '底噪=其余全部像素(实测 ' + noise + ')');
  for (let c = 0; c < 3; c++) {
    const mean = sum[c] / noise;
    assert.ok(Math.abs(mean - PINE_BASE[c]) <= 8,
        '底噪均值通道 ' + c + ' 应≈' + PINE_BASE[c] + '(±8), 实测 ' + mean.toFixed(2));
  }
});

test('色板推导(A3): 松叶底/斑 = T_LEAVES 底 #338038 / 斑 #226028 同一 HSL 变换 L×0.75 · H+12° · S 不变(四舍五入取整), ' +
    '零红且 R < G', () => {
  const OAK_BASE = hexRGB('#338038'); const OAK_SPOT = hexRGB('#226028');
  for (const [name, oak, pine] of [['底', OAK_BASE, PINE_BASE], ['斑', OAK_SPOT, PINE_SPOT]]) {
    const a = rgb2hsl(oak); const tgt = {h: a.h + 12, s: a.s, l: a.l * 0.75}; const got = rgb2hsl(pine);
    assert.ok(Math.abs(got.h - tgt.h) <= 1, name + '色色相应≈' + tgt.h.toFixed(1) + '°(±1°), 实测 ' + got.h.toFixed(1));
    assert.ok(Math.abs(got.s - tgt.s) <= 0.01,
        name + '色饱和度应≈' + (tgt.s * 100).toFixed(1) + '%(±1%), 实测 ' + (got.s * 100).toFixed(1));
    assert.ok(Math.abs(got.l - tgt.l) <= 0.005,
        name + '色明度应≈' + (tgt.l * 100).toFixed(1) + '%(±0.5%), 实测 ' + (got.l * 100).toFixed(1));
    assert.ok(pine[0] <= 60 && pine[0] < pine[1], name + '色零红(R ≤ 60 且 R < G): ' + pine);
    assert.ok(pine[0] < oak[0] && pine[1] < oak[1], name + '色应比橡叶同位更暗(R/G 俱降): ' + oak + ' → ' + pine);
  }
  /* 变换前后 HSL 三元组备核(回执口径): 明度确降 25%、色相确移 12° */
  const ob = rgb2hsl(OAK_BASE); const pb = rgb2hsl(PINE_BASE);
  assert.ok(Math.abs((pb.l / ob.l) - 0.75) <= 0.01, '底色明度比应≈0.75, 实测 ' + (pb.l / ob.l).toFixed(3));
  assert.ok(Math.abs((pb.h - ob.h) - 12) <= 1, '底色色相移应≈12°, 实测 ' + (pb.h - ob.h).toFixed(1));
});

test('确定性(A3): 松叶 84 两次 paintAll 逐字节相等(mulberry32 每格派生种子, 零 Math.random)', () => {
  const t = loadAtlas();
  const a = t.TextureAtlas.paintAll();
  const b = t.TextureAtlas.paintAll();
  const pa = tilePixels(t, a, 84); const pb = tilePixels(t, b, 84);
  for (let i = 0; i < 256; i++) {
    assert.deepStrictEqual(pb[i], pa[i], '格 84 像素 ' + i + ' 两次绘制应一致(RGBA 四字节逐字节)');
  }
  /* 零 Math.random 守门: 剥注释后只禁调用形(模块头「零 Math.random」声明文字不算) */
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'texture-atlas.js'), 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.ok(!/Math\.random\s*\(/.test(code), 'texture-atlas.js 代码零 Math.random 调用(确定性红线)');
});

test('可辨性(A3): 松叶 84 vs 橡叶 9(T_LEAVES) / 桦叶 79 逐像素 RGB 曼哈顿距离均值 ≥30 — ' +
    '全 256 位与双方不透明位两口径均过线(黑松锥冠与圆冠一眼分开的像素面依据)', () => {
  const t = loadAtlas();
  const all = t.TextureAtlas.paintAll();
  const pine = tilePixels(t, all, 84);
  for (const [idx, name] of [[9, '橡叶'], [79, '桦叶']]) {
    const m = manhattanMean(pine, tilePixels(t, all, idx));
    assert.ok(m.all >= 30, '松叶 vs ' + name + ' ' + idx + ' 全 256 位曼哈顿均值 ≥30, 实测 ' + m.all.toFixed(2));
    assert.ok(m.co >= 30, '松叶 vs ' + name + ' ' + idx + ' 双方不透明位曼哈顿均值 ≥30, 实测 ' + m.co.toFixed(2));
  }
});

/* ============ 草侧草沿加厚(格 1 T_GRASS_SIDE, 世界森林重制 A4——D2 §6 B1) ============
   出处 D2 定稿 docs/design/world-forest-redesign-rework-spec-landmarks.md §6 B1: 顶 3 行草皮 → 5 行,
   第 6 行「牙齿」概率 0.45 → 0.7(审查 #11 台阶泥疤缓解); PO 问题 ③ 缺省「做」, 施工按缺省走
   (PO 若选「不做」由 design-lead 回滚本提交)。零新格(count 不变, A3 后 = 85)。
   画师口径: 泥土壁 noiseFill(0.09) → 每列顶 5 行草绿 [110,189,87]×v(v=1±0.08) → 第 6 行按
   rng<0.7 落牙齿精确色 [100,170,78]。草绿判据 R<G 且 G≥150(泥土 R>G 天然排除)。
   像素钉按实际盐落钉: 第 5 行(0 基)牙齿实测恰 10(16×0.7 期望 11.2, ±3 容差带 8~14 内)。
   消费面: 草方块 1 侧面 + 过场页卡 grass_side(transition-page 按 block id 1 取同格)。 */
const GRASS_TOP_BASE = [110, 189, 87]; /* 草侧顶草基色(带噪 ±8%) */
const GRASS_TOOTH = [100, 170, 78]; /* 草沿牙齿精确色(不带噪) */
const GRASS_DIRT_BASE = [140, 102, 69]; /* 泥土壁基色(带噪 ±9%) */
const isGrassGreen = (p) => p[0] < p[1] && p[1] >= 150;

test('草侧草沿加厚(A4, 格 1): 顶 0~4 行全草绿(R<G 且 G≥150, 顶草噪界 ±8%) · 第 5 行牙齿按盐落钉恰 10 ' +
    '(0.7 期望 11.2, 8~14 带内)且余位全泥土 · 第 6 行起零草绿 · 零新格 count 仍 85', () => {
  const t = loadAtlas();
  assert.strictEqual(t.TextureAtlas.layout.tiles[1].side, 1, '前置: 草方块 1 侧面=格 1(T_GRASS_SIDE)');
  const px = tilePixels(t, t.TextureAtlas.paintAll(), 1);
  assert.strictEqual(px.length, 16 * 16, '草侧格 16×16');
  const at = (x, y) => px[y * 16 + x];
  for (const p of px) assert.strictEqual(p[3], 255, '草侧像素应全不透明');
  /* 顶 5 行(第 0~4 行): 全草绿, 且逐像素落顶草噪界 */
  for (let y = 0; y < 5; y++) {
    let grass = 0;
    for (let x = 0; x < 16; x++) {
      const p = at(x, y);
      assert.ok(isGrassGreen(p), '第 ' + y + ' 行 (' + x + ') 应草绿(R<G 且 G≥150), 实测 ' + p.slice(0, 3));
      assert.ok(withinNoise(p, GRASS_TOP_BASE, 0.92, 1.08),
          '第 ' + y + ' 行 (' + x + ') 应落顶草噪界 ±8%, 实测 ' + p.slice(0, 3));
      grass++;
    }
    assert.strictEqual(grass, 16, '第 ' + y + ' 行应 16 列全草绿');
  }
  /* 第 5 行(第 6 行): 牙齿=精确色, 非牙齿=泥土; 计数按实际盐落钉恰 10 */
  let teeth = 0; let dirtInToothRow = 0;
  for (let x = 0; x < 16; x++) {
    const p = at(x, 5);
    if (eqRGB(p, GRASS_TOOTH)) {
      teeth++;
      continue;
    }
    assert.ok(!isGrassGreen(p) && withinNoise(p, GRASS_DIRT_BASE, 0.91, 1.09),
        '第 5 行非牙齿位 (' + x + ') 应为泥土(R>G, 噪界 ±9%), 实测 ' + p.slice(0, 3));
    dirtInToothRow++;
  }
  assert.strictEqual(teeth + dirtInToothRow, 16, '第 5 行=牙齿+泥土 两分类恰 16 列');
  assert.ok(teeth >= 8 && teeth <= 14, '第 5 行牙齿数在 8~14 容差带内(16×0.7=11.2 ±3), 实测 ' + teeth);
  assert.strictEqual(teeth, 10, '第 5 行牙齿恰 10 粒(按实际盐落钉, 改口径后 mulberry32 派生种子确定性)');
  let row5Grass = 0;
  for (let x = 0; x < 16; x++) if (isGrassGreen(at(x, 5))) row5Grass++;
  assert.strictEqual(row5Grass, teeth, '第 5 行草绿像素数=牙齿数(草绿判据与精确色同指), 实测 ' + row5Grass);
  /* 第 6 行起: 零草绿, 全泥土噪界 */
  for (let y = 6; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const p = at(x, y);
      assert.ok(!isGrassGreen(p), '第 ' + y + ' 行 (' + x + ') 起应零草绿, 实测 ' + p.slice(0, 3));
      assert.ok(withinNoise(p, GRASS_DIRT_BASE, 0.91, 1.09),
          '第 ' + y + ' 行 (' + x + ') 应落泥土噪界 ±9%, 实测 ' + p.slice(0, 3));
    }
  }
  assert.strictEqual(t.TextureAtlas.count, 86, 'count=86(84 松叶+85 基岩; A4 本身不加格)');
});

test('草侧草沿加厚确定性(A4, 格 1): 两次 paintAll 逐字节相等(mulberry32 每格派生种子, 零 Math.random)', () => {
  const t = loadAtlas();
  const a = t.TextureAtlas.paintAll();
  const b = t.TextureAtlas.paintAll();
  const pa = tilePixels(t, a, 1); const pb = tilePixels(t, b, 1);
  for (let i = 0; i < 256; i++) {
    assert.deepStrictEqual(pb[i], pa[i], '格 1 像素 ' + i + ' 两次绘制应一致(RGBA 四字节逐字节)');
  }
});

/* ============ 基岩(85, 建造模式底层绝对基岩票; B_BEDROCK=102) ============ */

test('基岩贴图(格 85 → B_BEDROCK=102): 整格同图接线 · 全不透明 · 暗灰高对比斑驳 · 确定性', () => {
  const t = loadAtlas();
  assert.strictEqual(t.B_BEDROCK, 102, 'B_BEDROCK=102 在册');
  assert.strictEqual(t.TextureAtlas.count, 86, 'count=86(PAINTERS 0~85 连续, 85=基岩)');
  assert.strictEqual(t.TextureAtlas.layout.tiles[t.B_BEDROCK], 85, 'layout[102] 整格同图=格 85');
  const a = t.TextureAtlas.paintAll();
  const b = t.TextureAtlas.paintAll();
  const px = tilePixels(t, a, 85);
  const pxB = tilePixels(t, b, 85);
  let dark = 0; let light = 0; let lumaSum = 0;
  for (let i = 0; i < 256; i++) {
    assert.deepStrictEqual(pxB[i], px[i], '基岩像素 ' + i + ' 两次绘制逐字节确定');
    assert.strictEqual(px[i][3], 255, '基岩像素全不透明');
    const luma = 0.299 * px[i][0] + 0.587 * px[i][1] + 0.114 * px[i][2];
    lumaSum += luma;
    if (luma <= 42) dark++;
    if (luma >= 98) light++;
  }
  const meanLuma = lumaSum / 256;
  assert.ok(meanLuma >= 45 && meanLuma <= 85, '基岩整体偏暗灰(远暗于石头 128), 实测 ' + meanLuma.toFixed(1));
  assert.ok(dark >= 20, '基岩应有暗炭裂斑层次(≥20 像素), 实测 ' + dark);
  assert.ok(light >= 12, '基岩应有浅灰岩脊高光斑(≥12 像素, 坑底可辨), 实测 ' + light);
  const stonePx = tilePixels(t, a, 3);
  const distStone = manhattanMean(px, stonePx).all;
  assert.ok(distStone >= 120, '基岩与石头观感显著区分(曼哈顿距 ≥120), 实测 ' + distStone.toFixed(1));
});
