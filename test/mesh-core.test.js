'use strict';
/* 网格化核心 (js/mesh-core.js) 单测 — node --test (零依赖)
   运行: node --test test/mesh-core.test.js
   加载器与 Worker 环境完全一致: config.js + mesh-core.js 依序共享词法环境
   (浏览器 <script defer> / Worker importScripts / Node vm 三者同构)。
   被测 seam: MeshCore.meshChunk(全细节四通道)。
   输入 pack 由测试手工构造(与 voxel.js packChunkData 的输出同构),
   hashRand 由调用方注入(纯核心零全局依赖, 与 combat-core 同惯例)。
   D3 顶点光: 四通道每顶点 sky/block 属性(等级/15) — 普通面取面朝向邻格,
   十字片/薄块取自身格, LOD 仅天空二值 0/15; 无光照载荷的 pack 回落全亮
   (docs/mc-daylight-torch-design.md §4.1)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadMeshCore() {
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'shape-core.js', 'mesh-core.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext('globalThis.__m = { MeshCore, BLOCKS, TNT_TILES, B_TNT, B_FUSE, B_TORCH, faceColor,\n' +
      '    B_DOOR, B_DOOR_TOP, B_DOOR_OPEN, B_DOOR_TOP_OPEN, B_GLASS_PANE, B_GATE_SIGN };', ctx);
  return ctx.__m;
}

/* pack 构造: 16×16 内部 + 可选边界圈 (border=1 → 18×18), y 全高 */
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

/* 带光照载荷的 pack(D3): sky/block 与 cells 同形同布局(voxel.js packChunkData
   的 D2 契约), 光值由测试逐格显式写入 — 断言不经生产代码派生 */
function mkPackL(border) {
  const p = mkPack(border);
  p.sky = new Uint8Array(p.w*p.d*48); // 缺省 0: 被遮蔽(取样格全由测试显式给值)
  p.block = new Uint8Array(p.w*p.d*48);
  p.setL = (lx, y, lz, s, b) => {
    p.sky[(y*p.d + lz)*p.w + lx] = s;
    p.block[(y*p.d + lz)*p.w + lx] = b;
  };
  return p;
}
/* 固定 hashRand → tint 恒定 0.92+hr*0.24, 断言可精确到常数
   (T-W12 重标定: 生产实域 [0,0.5) 铺满设计区间 [0.92,1.04), 系数 0.12→0.24) */
const HR_HALF = () => 0.5; const HR_ZERO = () => 0;
const OPT = {hashRand: HR_HALF, tntTiles: 4};
const quads = (ch) => ch ? ch.indices.length/6 : 0;

/* ============ meshChunk · 全细节三通道 ============ */

test('meshChunk: 单方块 → 6 面 24 顶点, 法线覆盖六向', () => {
  const m = loadMeshCore();
  const p = mkPack(1);
  p.set(1, 5, 1, 3); // 石头(内部左下角)
  const r = m.MeshCore.meshChunk(p, OPT);
  assert.strictEqual(r.glass, null);
  assert.strictEqual(r.tnt, null);
  assert.strictEqual(quads(r.solid), 6);
  assert.strictEqual(r.solid.positions.length/3, 24);
  const dirs = new Set();
  for (let i=0; i<r.solid.normals.length; i+=3) {
    dirs.add(r.solid.normals[i]+','+r.solid.normals[i+1]+','+r.solid.normals[i+2]);
  }
  assert.strictEqual(dirs.size, 6);
});

test('meshChunk: 相邻两方块 → 共界面剔除, 10 面', () => {
  const m = loadMeshCore();
  const p = mkPack(1);
  p.set(1, 5, 1, 3); p.set(2, 5, 1, 3);
  assert.strictEqual(quads(m.MeshCore.meshChunk(p, OPT).solid), 10);
});

test('meshChunk: 边界圈参与剔面 — 邻块在 border 格, 内部块该向被剔', () => {
  const m = loadMeshCore();
  const p = mkPack(1);
  p.set(0, 5, 1, 3); // border 格(不参与行走)
  p.set(1, 5, 1, 3); // 内部块的 -X 邻居即 border 块
  assert.strictEqual(quads(m.MeshCore.meshChunk(p, OPT).solid), 5);
});

test('meshChunk: 玻璃走独立通道; 玻璃面对实心邻居剔面', () => {
  const m = loadMeshCore();
  const p = mkPack(1);
  p.set(1, 5, 1, 18); // 玻璃
  let r = m.MeshCore.meshChunk(p, OPT);
  assert.strictEqual(r.solid, null);
  assert.strictEqual(quads(r.glass), 6);
  p.set(2, 5, 1, 3); // 玻璃 +X 邻居为石头
  r = m.MeshCore.meshChunk(p, OPT);
  assert.strictEqual(quads(r.glass), 5); // 面对实心的玻璃面被剔
  assert.strictEqual(quads(r.solid), 6); // 实心面对玻璃不剔(现状语义)
});

/* ============ 流体通道(docs/liquid-design.md D7: 部分高度水面) ============ */

test('meshChunk: 水源(无 levels 通道)走玻璃通道, 顶面 8/9 高 — 存量调用方缺省源', () => {
  const m = loadMeshCore();
  const p = mkPack(1);
  p.set(1, 5, 1, 24); // 水(B_WATER)
  const r = m.MeshCore.meshChunk(p, OPT);
  assert.strictEqual(r.solid, null, '水不进实心通道');
  assert.strictEqual(quads(r.glass), 6, '孤立方 6 面全画');
  let maxY = 0;
  for (let i = 1; i < r.glass.positions.length; i += 3) maxY = Math.max(maxY, r.glass.positions[i]);
  assert.ok(Math.abs(maxY - (5 + 8 / 9)) < 1e-9, '顶面高度 = 5 + 8/9, 实测 ' + maxY);
});

test('meshChunk: 流动水按水位缩放(lv7 → 1/9 高), levels 通道驱动', () => {
  const m = loadMeshCore();
  const p = mkPack(1);
  p.levels = new Uint8Array(p.w * p.d * p.h); // 手工水位通道(与 packChunkData 输出同构)
  p.set(1, 5, 1, 24);
  p.levels[(5 * p.d + 1) * p.w + 1] = 7;
  const r = m.MeshCore.meshChunk(p, OPT);
  let maxY = 0;
  for (let i = 1; i < r.glass.positions.length; i += 3) maxY = Math.max(maxY, r.glass.positions[i]);
  assert.ok(Math.abs(maxY - (5 + 1 / 9)) < 1e-9, '最弱流动水位 1/9, 实测 ' + maxY);
});

test('meshChunk: 上方同流体 → 本格整格高且顶面剔除(下落柱整格观感)', () => {
  const m = loadMeshCore();
  const p = mkPack(1);
  p.set(1, 5, 1, 24);
  p.set(1, 6, 1, 24);
  const r = m.MeshCore.meshChunk(p, OPT);
  assert.strictEqual(quads(r.glass), 10, '下格 4 侧+底(顶被剔), 上格 4 侧+顶(底被剔)');
  let maxY = 0;
  for (let i = 1; i < r.glass.positions.length; i += 3) maxY = Math.max(maxY, r.glass.positions[i]);
  assert.ok(Math.abs(maxY - (6 + 8 / 9)) < 1e-9, '上格顶面 8/9');
});

test('meshChunk: 岩浆走实心通道, 高度按水位(lv4 → 4/9)', () => {
  const m = loadMeshCore();
  const p = mkPack(1);
  p.levels = new Uint8Array(p.w * p.d * p.h);
  p.set(1, 5, 1, 25); // 岩浆(B_LAVA)
  p.levels[(5 * p.d + 1) * p.w + 1] = 4;
  const r = m.MeshCore.meshChunk(p, OPT);
  assert.strictEqual(r.glass, null, '岩浆不透明');
  assert.strictEqual(quads(r.solid), 6);
  let maxY = 0;
  for (let i = 1; i < r.solid.positions.length; i += 3) maxY = Math.max(maxY, r.solid.positions[i]);
  assert.ok(Math.abs(maxY - (5 + 4 / 9)) < 1e-9, '岩浆水位 4/9, 实测 ' + maxY);
});


test('meshChunk: TNT 走贴图通道, UV 行按 顶/底/侧 落格', () => {
  const m = loadMeshCore();
  const p = mkPack(1);
  p.set(8, 5, 8, m.B_TNT);
  const r = m.MeshCore.meshChunk(p, OPT);
  assert.strictEqual(r.solid, null);
  assert.strictEqual(quads(r.tnt), 6);
  /* 每个面的 4 顶点 v 必须整体落在对应图集格 [row, row+1)/tiles 区间内
     (0 号格是 mipmap 缓冲垫: 顶=3 底=2 侧=1) — 与角点遍历顺序无关 */
  const rowOf = {}; // 面法线 y → 收集的 v
  for (let q=0; q<r.tnt.indices.length; q+=6) {
    const ny = r.tnt.normals[r.tnt.indices[q]*3+1];
    const vs = [];
    for (let c=0; c<4; c++) vs.push(r.tnt.uvs[r.tnt.indices[q+c]*2+1]);
    rowOf[ny] = vs;
  }
  const inRow = (vs, row) => vs.every((v) => v >= row/4 - 1e-12 && v <= (row+1)/4 + 1e-12);
  assert.ok(inRow(rowOf[1], 3), '顶面 v ∈ [3/4, 4/4]: ' + rowOf[1]);
  assert.ok(inRow(rowOf[-1], 2), '底面 v ∈ [2/4, 3/4]: ' + rowOf[-1]);
  assert.ok(inRow(rowOf[0], 1), '侧面 v ∈ [1/4, 2/4]: ' + rowOf[0]);
});

test('meshChunk: 薄块(引线)进实心通道, 无底面, 高度按 thin 缩放', () => {
  const m = loadMeshCore();
  const p = mkPack(1);
  p.set(3, 5, 3, m.B_FUSE);
  const r = m.MeshCore.meshChunk(p, OPT);
  assert.strictEqual(quads(r.solid), 5); // pushThin 跳过底面
  const ys = new Set();
  for (let i=1; i<r.solid.positions.length; i+=3) ys.add(r.solid.positions[i]);
  assert.ok(ys.has(5) && ys.has(5 + 0.14), 'y ∈ {y, y+thin}: ' + [...ys]);
});

test('meshChunk: tint 来自注入的 hashRand — 0.5→1.04, 0→0.92(T-W12 重标定)', () => {
  const m = loadMeshCore();
  const base = m.BLOCKS[3].all; // [0.50,0.50,0.53]
  const p1 = mkPack(1); p1.set(1, 5, 1, 3);
  const r1 = m.MeshCore.meshChunk(p1, {hashRand: HR_HALF, tntTiles: 4});
  assert.ok(Math.abs(r1.solid.colors[0] - base[0] * 1.04) < 1e-9);
  const p2 = mkPack(1); p2.set(1, 5, 1, 3);
  const r2 = m.MeshCore.meshChunk(p2, {hashRand: HR_ZERO, tntTiles: 4});
  assert.ok(Math.abs(r2.solid.colors[0] - base[0] * 0.92) < 1e-9);
});

test('meshChunk: 空区块三通道全空(null)', () => {
  const m = loadMeshCore();
  const p = mkPack(1);
  const r = m.MeshCore.meshChunk(p, OPT);
  assert.strictEqual(r.solid, null);
  assert.strictEqual(r.glass, null);
  assert.strictEqual(r.tnt, null);
});

/* ============ 顶点光属性 (D3, 设计稿 §4.1) ============ */
/* 断言口径: 通道的 sky/block 数组与顶点等长, 值 = 等级/15;
   普通面取面朝向邻格光, 十字片/薄块取自身格 */

/* 按面法线收集四边形的 4 顶点序号(sky/block 是单标量属性, 下标=顶点序) */
function quadsByNormal(ch) {
  const map = new Map();
  for (let q=0; q<ch.indices.length; q+=6) {
    const v0 = ch.indices[q];
    const key = ch.normals[v0*3] + ',' + ch.normals[v0*3+1] + ',' + ch.normals[v0*3+2];
    if (!map.has(key)) map.set(key, []);
    map.get(key).push([0, 1, 2, 3].map((i) => ch.indices[q+i]));
  }
  return map;
}
/* 同法线的全部四边形 × 全部顶点都必须等于期望值 */
const faceSkyEq = (ch, quads, want) => quads.every((qs) => qs.every((v) => Math.abs(ch.sky[v] - want) < 1e-9));
const faceBlkEq = (ch, quads, want) => quads.every((qs) => qs.every((v) => Math.abs(ch.block[v] - want) < 1e-9));
const s15 = (lvl) => lvl/15;

test('顶点光: 实心通道普通面取面朝向邻格光 — 六面各自取邻格的 sky/block', () => {
  const m = loadMeshCore();
  const p = mkPackL(1);
  p.set(1, 5, 1, 3); // 石头(内部左下角)
  /* 六个采样邻格给互异的光值(与剔面邻格同坐标): +Y 上 / −Y 下 / ±X / ±Z */
  p.setL(1, 6, 1, 10, 7); // 顶面邻格
  p.setL(1, 4, 1, 1, 2); // 底面邻格
  p.setL(0, 5, 1, 3, 4); // −X 邻格(border 圈内, 可读)
  p.setL(2, 5, 1, 5, 0); // +X 邻格
  p.setL(1, 5, 0, 6, 1); // −Z 邻格
  p.setL(1, 5, 2, 0, 9); // +Z 邻格(sky=0 = 深洞)
  const r = m.MeshCore.meshChunk(p, OPT);
  assert.strictEqual(r.solid.sky.length, 24, '每顶点一份天空光');
  assert.strictEqual(r.solid.block.length, 24);
  const byN = quadsByNormal(r.solid);
  assert.ok(faceSkyEq(r.solid, byN.get('0,1,0'), s15(10)), '顶面取上邻格 sky=10');
  assert.ok(faceBlkEq(r.solid, byN.get('0,1,0'), s15(7)), '顶面取上邻格 block=7');
  assert.ok(faceSkyEq(r.solid, byN.get('0,-1,0'), s15(1)), '底面取下邻格 sky=1');
  assert.ok(faceBlkEq(r.solid, byN.get('0,-1,0'), s15(2)), '底面取下邻格 block=2');
  assert.ok(faceSkyEq(r.solid, byN.get('-1,0,0'), s15(3)), '−X 面取 border 圈邻格 sky=3');
  assert.ok(faceSkyEq(r.solid, byN.get('1,0,0'), s15(5)), '+X 面取邻格 sky=5');
  assert.ok(faceSkyEq(r.solid, byN.get('0,0,-1'), s15(6)), '−Z 面取邻格 sky=6');
  assert.ok(faceSkyEq(r.solid, byN.get('0,0,1'), s15(0)), '+Z 面取深洞邻格 sky=0');
  assert.ok(faceBlkEq(r.solid, byN.get('0,0,1'), s15(9)), '+Z 面取邻格 block=9');
});

test('顶点光: 玻璃/TNT/图集立方体面同样取邻格光(四通道同口径)', () => {
  const m = loadMeshCore();
  /* 玻璃 */
  let p = mkPackL(1);
  p.set(1, 5, 1, 18);
  p.setL(1, 6, 1, 12, 0); // 顶面邻格
  let r = m.MeshCore.meshChunk(p, OPT);
  assert.ok(faceSkyEq(r.glass, quadsByNormal(r.glass).get('0,1,0'), s15(12)), '玻璃顶面取邻格 sky=12');
  /* TNT */
  p = mkPackL(1);
  p.set(1, 5, 1, m.B_TNT);
  p.setL(1, 6, 1, 0, 13); // 顶面邻格: 火把级方块光
  r = m.MeshCore.meshChunk(p, OPT);
  assert.ok(faceBlkEq(r.tnt, quadsByNormal(r.tnt).get('0,1,0'), s15(13)), 'TNT 顶面取邻格 block=13');
  /* 图集立方体(石头入图集, 同 mesh-worker 口径) */
  p = mkPackL(1);
  p.set(1, 5, 1, 3);
  p.setL(1, 6, 1, 8, 6);
  r = m.MeshCore.meshChunk(p, {hashRand: HR_HALF, tntTiles: 4, atlas: {cols: 16, rows: 16, tiles: {3: 5}}});
  assert.ok(faceSkyEq(r.atlas, quadsByNormal(r.atlas).get('0,1,0'), s15(8)), '图集面取邻格 sky=8');
  assert.ok(faceBlkEq(r.atlas, quadsByNormal(r.atlas).get('0,1,0'), s15(6)), '图集面取邻格 block=6');
});

test('顶点光: 小盒与薄块取自身格 — 火把自身格 block=14 夜间自亮', () => {
  const m = loadMeshCore();
  /* 火把小盒: 火把(48, thin+wall)走图集专用小盒通道(悬空立式, 底面可见) */
  let p = mkPackL(1);
  p.set(1, 5, 1, m.B_TORCH);
  p.setL(1, 5, 1, 6, 14); // 自身格: 洞内 sky=6 · 火把自亮 block=14
  let r = m.MeshCore.meshChunk(p, {hashRand: HR_HALF, tntTiles: 4, atlas: {cols: 16, rows: 16, tiles: {48: 26}}});
  assert.ok(r.atlas && quads(r.atlas) === 6, '火把小盒 6 面(悬空底面可见)');
  assert.strictEqual(r.atlas.sky.length, 24);
  for (const v of r.atlas.sky) assert.ok(Math.abs(v - s15(6)) < 1e-9, '小盒全部顶点取自身格 sky=6');
  for (const v of r.atlas.block) assert.ok(Math.abs(v - s15(14)) < 1e-9, '小盒全部顶点取自身格 block=14');
  /* 薄块: 引线走实心通道 pushThin */
  p = mkPackL(1);
  p.set(3, 5, 3, m.B_FUSE);
  p.setL(3, 5, 3, 4, 11); // 自身格
  r = m.MeshCore.meshChunk(p, OPT);
  assert.strictEqual(r.solid.sky.length, 20); // 5 面 × 4 顶点
  for (const v of r.solid.sky) assert.ok(Math.abs(v - s15(4)) < 1e-9, '薄块全部顶点取自身格 sky=4');
  for (const v of r.solid.block) assert.ok(Math.abs(v - s15(11)) < 1e-9, '薄块全部顶点取自身格 block=11');
});

test('火把小盒几何: 插地立式居中贴地(2×10×2px) · 墙式整盒满贴墙面直立(用户拍板不外倾) · 双侧墙优先序', () => {
  const m = loadMeshCore();
  const ATLAS = {hashRand: HR_HALF, tntTiles: 4, atlas: {cols: 16, rows: 16, tiles: {48: 26}}};
  /* atlas 通道只含火把 → 全顶点统计(相对格原点取整) */
  const stat = (r)=>{
    const x0 = Math.floor(r.atlas.positions[0]); const z0 = Math.floor(r.atlas.positions[2]);
    let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
    let minZ = Infinity; let maxZ = -Infinity;
    for (let i = 0; i < r.atlas.positions.length; i += 3) {
      const vx = r.atlas.positions[i] - x0; const vy = r.atlas.positions[i + 1];
      const vz = r.atlas.positions[i + 2] - z0;
      minX = Math.min(minX, vx); maxX = Math.max(maxX, vx);
      minY = Math.min(minY, vy); maxY = Math.max(maxY, vy);
      minZ = Math.min(minZ, vz); maxZ = Math.max(maxZ, vz);
    }
    return {minX, maxX, minY, maxY, minZ, maxZ};
  };
  /* 立式(MC §1.1 from[7,0,7]→to[9,10,9]): x/z∈[0.4375,0.5625] 居中 · y∈[5,5.625] 贴地 */
  let p = mkPackL(1);
  p.set(1, 5, 1, m.B_TORCH);
  p.set(1, 4, 1, 2); // 底座
  let r = m.MeshCore.meshChunk(p, ATLAS);
  assert.ok(quads(r.atlas) === 5, '立式 5 面(底面贴垫块剔除, MC cullface:down)');
  let s = stat(r);
  assert.ok(Math.abs(s.minX - 0.4375) < 1e-9 && Math.abs(s.maxX - 0.5625) < 1e-9, '立式 x∈[7,9]px 居中');
  assert.ok(Math.abs(s.minZ - 0.4375) < 1e-9 && Math.abs(s.maxZ - 0.5625) < 1e-9, '立式 z∈[7,9]px 居中');
  assert.ok(Math.abs(s.minY - 5) < 1e-9 && Math.abs(s.maxY - 5.625) < 1e-9, '立式 y∈[0,10]px 贴地');
  /* 墙火把(+x 墙, 用户拍板: 不外倾直接贴墙): 整盒满贴墙面 x∈[0.875,1] · 底抬 3.5px · 直立 */
  p = mkPackL(1);
  p.set(1, 5, 1, m.B_TORCH);
  p.set(2, 5, 1, 3); // +x 实心墙
  r = m.MeshCore.meshChunk(p, ATLAS);
  assert.ok(quads(r.atlas) === 5, '墙式 5 面(贴墙侧面与墙面共面剔除防 z-fight; 悬空底面可见)');
  s = stat(r);
  assert.ok(Math.abs(s.maxX - 1) < 1e-9 && Math.abs(s.minX - 0.875) < 1e-9, '整盒满贴墙面(2px 宽 x∈[0.875,1])');
  assert.ok(Math.abs(s.minY - 5.21875) < 1e-9 && Math.abs(s.maxY - 5.84375) < 1e-9,
      '底抬 3.5px · 直立不外倾(y 恰 10px 高, 顶底同界)');
  assert.ok(Math.abs(s.minZ - 0.4375) < 1e-9 && Math.abs(s.maxZ - 0.5625) < 1e-9, '墙式 z 向居中不变');
  /* 双侧墙 → 固定优先级取 +x(确定性, 与 cascade 同序) */
  p = mkPackL(1);
  p.set(1, 5, 1, m.B_TORCH);
  p.set(2, 5, 1, 3); // +x 墙
  p.set(0, 5, 1, 3); // -x 墙
  r = m.MeshCore.meshChunk(p, ATLAS);
  assert.ok(Math.abs(stat(r).maxX - 1) < 1e-9, '双侧墙取 +x(优先序首位)');
});

test('顶点光: 无光照载荷的 pack 回落全亮(sky=15/block=0) — 既有调用缺省兼容', () => {
  const m = loadMeshCore();
  const p = mkPack(1); // 不带 sky/block 字段
  p.set(1, 5, 1, 3);
  p.set(2, 5, 2, 18);
  p.set(3, 5, 3, m.B_TNT);
  const r = m.MeshCore.meshChunk(p, {hashRand: HR_HALF, tntTiles: 4, atlas: {cols: 16, rows: 16, tiles: {3: 5}}});
  for (const ch of [r.solid, r.glass, r.tnt, r.atlas]) {
    if (!ch) continue;
    assert.strictEqual(ch.sky.length, ch.positions.length/3, '每顶点一份');
    assert.strictEqual(ch.block.length, ch.positions.length/3);
    for (const v of ch.sky) assert.ok(Math.abs(v - 1) < 1e-9, '回落 sky 全亮=1');
    for (const v of ch.block) assert.strictEqual(v, 0, '回落 block=0');
  }
});

/* ============ 薄块分色 (D3 兑现 D6 惰性 top 字段, 设计稿 §7.1) ============ */

test('faceColor: 顶面优先取显式 top(覆盖 all), 其余面仍取 all — 床红毯/床架分色的单一权威', () => {
  const m = loadMeshCore();
  /* 合成"床形"数据(D6 的 B_BED 同构: top=亮红毯 / all=深红床架), 测试自带
     不依赖集成分支的方块表; 既有方块(如引线)只有 all → 行为零变化 */
  m.BLOCKS[99] = {name: '试床', top: [0.90, 0.30, 0.30], all: [0.75, 0.22, 0.22], thin: 0.55, solid: false};
  assert.strictEqual(m.faceColor(99, [0, 1, 0]), m.BLOCKS[99].top, '顶面 → top(红毯)');
  assert.strictEqual(m.faceColor(99, [0, 0, 1]), m.BLOCKS[99].all, '侧面 → all(床架)');
  assert.strictEqual(m.faceColor(99, [0, -1, 0]), m.BLOCKS[99].all, '底面 → all(薄块无底面, 数据口径统一)');
  assert.strictEqual(m.faceColor(m.B_FUSE, [0, 1, 0]), m.BLOCKS[m.B_FUSE].all, '无 top 的方块顶面仍取 all(存量零变化)');
});

test('薄块分色: pushThin 顶面画 top(红毯) · 侧面画 all(床架), tint 照乘', () => {
  const m = loadMeshCore();
  m.BLOCKS[99] = {name: '试床', top: [0.90, 0.30, 0.30], all: [0.75, 0.22, 0.22], thin: 0.55, solid: false};
  const p = mkPack(1);
  p.set(1, 5, 1, 99);
  const r = m.MeshCore.meshChunk(p, OPT);
  assert.strictEqual(quads(r.solid), 5, '扁盒 5 面(跳底)');
  const tint = 1.04; // HR_HALF → 0.92 + 0.5*0.24(T-W12 重标定)
  const cEq = (v, c) => Math.abs(v - c*tint) < 1e-9;
  for (const [key, want] of [['0,1,0', m.BLOCKS[99].top], ['1,0,0', m.BLOCKS[99].all],
    ['-1,0,0', m.BLOCKS[99].all], ['0,0,1', m.BLOCKS[99].all], ['0,0,-1', m.BLOCKS[99].all]]) {
    const qs = quadsByNormal(r.solid).get(key);
    assert.ok(qs && qs.length === 1, '该向恰一面: ' + key);
    for (const q of qs) {
      for (const v of q) {
        const label = key + ' 面色 = ' + (want === m.BLOCKS[99].top ? 'top' : 'all') + '×tint';
        assert.ok(cEq(r.solid.colors[v*3], want[0]) && cEq(r.solid.colors[v*3+1], want[1]) &&
            cEq(r.solid.colors[v*3+2], want[2]), label);
      }
    }
  }
});

/* ============ 竖直薄板 pushPane(门/玻璃板, docs/door-window-design.md §5) ============ */

/* pane 测试用注入 atlas: tiles 63~66 → 门板两格图, 67 → 玻璃板图 */
const paneOpt = () => ({hashRand: HR_HALF, tntTiles: 4,
  atlas: {cols: 16, rows: 16, tiles: {
    [loadMeshCoreOnce().B_DOOR]: 40, [loadMeshCoreOnce().B_DOOR_TOP]: 41,
    [loadMeshCoreOnce().B_DOOR_OPEN]: 40, [loadMeshCoreOnce().B_DOOR_TOP_OPEN]: 41,
    [loadMeshCoreOnce().B_GLASS_PANE]: 42}}});
let M_ONCE = null;
function loadMeshCoreOnce() {
  if (!M_ONCE) M_ONCE = loadMeshCore();
  return M_ONCE;
}

test('门·降级路径: 无 atlas 注入时 pane 分支跳过, 门回落实心立方通道(存量行为)', () => {
  const m = loadMeshCoreOnce();
  const p = mkPack(1);
  p.set(3, 5, 3, m.B_DOOR);
  const r = m.MeshCore.meshChunk(p, OPT);
  assert.strictEqual(r.atlas, null, '无 atlas 注入 → 无图集通道(降级)');
  assert.strictEqual(quads(r.solid), 6, '门回落为实心立方 6 面(LOD 同口径)');
});

test('门·关/开: 图集通道几何 — 闭=板贴北缘(居中试验已撤) · 开=板贴缘(铰链现算)', () => {
  const m = loadMeshCoreOnce();
  const opt = paneOpt();
  const pC = mkPack(1);
  pC.set(3, 5, 3, m.B_DOOR);
  const rc = m.MeshCore.meshChunk(pC, opt);
  assert.strictEqual(quads(rc.atlas), 6, '关门 6 面(2 大面+4 边条)');
  assert.strictEqual(rc.solid, null, '门不进实心通道');
  const zs = new Set();
  for (let i=0; i<rc.atlas.positions.length; i+=3) zs.add(rc.atlas.positions[i+2].toFixed(4));
  /* bx=99(border=1), lx=3 → wx=102; z ∈ {102, 102+0.1875} */
  assert.deepStrictEqual([...zs].sort(), ['102.0000', '102.1875'], '关门板体贴在格子北缘');
  const pO = mkPack(1);
  pO.set(3, 5, 3, m.B_DOOR_OPEN);
  const ro = m.MeshCore.meshChunk(pO, opt);
  assert.strictEqual(quads(ro.atlas), 6, '开门 6 面');
  const xs = new Set();
  for (let i=0; i<ro.atlas.positions.length; i+=3) xs.add(ro.atlas.positions[i].toFixed(4));
  assert.deepStrictEqual([...xs].sort(), ['102.0000', '102.1875'], '开门板转到西缘(x 0..3/16)');
});

test('门·开铰链现算(2026-10-28): 东邻实心 → 板贴东缘(贴墙站) · 西邻实心 → 贴西缘', () => {
  const m = loadMeshCoreOnce();
  const opt = paneOpt();
  /* 东邻石头: 开门板贴东缘 x ∈ {102+13/16, 103} —— 贴墙站不悬在通道正中 */
  const pE = mkPack(1);
  pE.set(3, 5, 3, m.B_DOOR_OPEN);
  pE.set(4, 5, 3, 3);
  const re = m.MeshCore.meshChunk(pE, opt);
  const xe = new Set();
  for (let i = 0; i < re.atlas.positions.length; i += 3) xe.add(re.atlas.positions[i].toFixed(4));
  assert.deepStrictEqual([...xe].sort(),
      [(102 + 1 - 0.1875).toFixed(4), (102 + 1).toFixed(4)], '东邻实心 → 板贴东缘');
  /* 西邻石头: 维持贴西缘 x ∈ {102, 102.1875} */
  const pW = mkPack(1);
  pW.set(3, 5, 3, m.B_DOOR_OPEN);
  pW.set(2, 5, 3, 3);
  const rw = m.MeshCore.meshChunk(pW, opt);
  const xw = new Set();
  for (let i = 0; i < rw.atlas.positions.length; i += 3) xw.add(rw.atlas.positions[i].toFixed(4));
  assert.deepStrictEqual([...xw].sort(),
      ['102.0000', '102.1875'], '西邻实心 → 板贴西缘(默认铰链不变)');
});

test('门·南北墙朝向现算(2026-11-04): 墙沿 z → 闭=板贴西缘横跨 z · 开=铰链贴墙缘', () => {
  const m = loadMeshCoreOnce();
  const opt = paneOpt();
  /* 南北墙: 门(3,5,3) 的 z±1 邻是石头 → 门面东西(镜像转 90°), 此前固定几何
     在南北墙里关态横插通道、开态反堵门洞(用户实测「开门方向不对」根因) */
  const pC = mkPack(1);
  pC.set(3, 5, 3, m.B_DOOR);
  pC.set(3, 5, 2, 3);
  pC.set(3, 5, 4, 3);
  const rc = m.MeshCore.meshChunk(pC, opt);
  assert.strictEqual(quads(rc.atlas), 6, '南北墙关门 6 面(2 大面+4 边条)');
  const xs = new Set();
  for (let i = 0; i < rc.atlas.positions.length; i += 3) xs.add(rc.atlas.positions[i].toFixed(4));
  assert.deepStrictEqual([...xs].sort(), ['102.0000', '102.1875'], '南北墙关门板体贴西缘(薄 x)');
  const zsC = new Set();
  for (let i = 0; i < rc.atlas.positions.length; i += 3) zsC.add(rc.atlas.positions[i + 2].toFixed(4));
  assert.deepStrictEqual([...zsC].sort(), ['102.0000', '103.0000'], '关门横跨 z 全宽');
  /* 开门(南邻实心铰链): 板转到南缘 z ∈ {103-3/16, 103} 横跨 x */
  const pO = mkPack(1);
  pO.set(3, 5, 3, m.B_DOOR_OPEN);
  pO.set(3, 5, 4, 3);
  const ro = m.MeshCore.meshChunk(pO, opt);
  const zs = new Set();
  for (let i = 0; i < ro.atlas.positions.length; i += 3) zs.add(ro.atlas.positions[i + 2].toFixed(4));
  assert.deepStrictEqual([...zs].sort(),
      [(102 + 1 - 0.1875).toFixed(4), (102 + 1).toFixed(4)], '南墙开门板贴南缘(贴墙站)');
});

test('门·地上双门镜像铰链(2026-11-04): 铰链侧是邻门无墙 → 贴对侧外缘(两扇各贴外侧)', () => {
  const m = loadMeshCoreOnce();
  const opt = paneOpt();
  /* 西邻是另一扇门(开门态, 无任何墙): 开门板贴东缘外侧——双开门镜像, 不再
     双双贴西同侧相抵(用户实测地上摆双门观感不对) */
  const p = mkPack(1);
  p.set(3, 5, 3, m.B_DOOR_OPEN);
  p.set(2, 5, 3, m.B_DOOR_OPEN);
  const r = m.MeshCore.meshChunk(p, opt);
  const xs = new Set();
  for (let i = 0; i < r.atlas.positions.length; i += 3) {
    const px = r.atlas.positions[i];
    if (px >= 102) xs.add(px.toFixed(4)); /* 只看东扇(lx=3), 西扇贴西外缘不混入 */
  }
  assert.deepStrictEqual([...xs].sort(),
      [(102 + 1 - 0.1875).toFixed(4), (102 + 1).toFixed(4)], '西邻是门 → 板贴东缘外侧');
});

test('门·面光取面朝向邻格(2026-10-27 修): 关门自身格光恒 0 — 两大面各吃邻格光(整扇黑病根)', () => {
  const m = loadMeshCoreOnce();
  const p = mkPackL(1);
  p.set(3, 5, 3, m.B_DOOR);
  p.setL(3, 5, 3, 0, 0); /* 自身格: 关门 opaque 挡光 → 两通道恒 0(取自身格=整扇黑的病根) */
  p.setL(2, 5, 3, 15, 0); /* 西邻空气格: 天空满光 */
  p.setL(4, 5, 3, 7, 3); /* 东邻空气格: 天空 7 / 块光 3 */
  const r = m.MeshCore.meshChunk(p, {hashRand: HR_HALF, tntTiles: 4, atlas: paneOpt().atlas});
  const byFace = {};
  for (let v = 0; v < r.atlas.sky.length; v++) {
    const key = r.atlas.normals[v*3] + ',' + r.atlas.normals[v*3+1] + ',' + r.atlas.normals[v*3+2];
    byFace[key] = byFace[key] || new Set();
    byFace[key].add(Math.round(r.atlas.sky[v]*15) + '/' + Math.round(r.atlas.block[v]*15));
  }
  assert.deepStrictEqual([...byFace['-1,0,0']], ['15/0'], '西大面吃西邻格光(非自身格 0)');
  assert.deepStrictEqual([...byFace['1,0,0']], ['7/3'], '东大面吃东邻格光(每面独立取样)');
});

test('玻璃板: 孤板=2px 中柱 4 面 · 东西有邻=大面横跨全格 · 邻实心也连接', () => {
  const m = loadMeshCoreOnce();
  const opt = paneOpt();
  /* 孤板 */
  const p0 = mkPack(1);
  p0.set(3, 5, 3, m.B_GLASS_PANE);
  const r0 = m.MeshCore.meshChunk(p0, opt);
  assert.strictEqual(quads(r0.atlas), 4, '孤板 4 面(±z/±x 各一)');
  const rng = (ch) => {
    const lo = [Infinity, Infinity, Infinity]; const hi = [-Infinity, -Infinity, -Infinity];
    for (let i=0; i<ch.positions.length; i+=3) {
      for (let a=0; a<3; a++) {
        lo[a] = Math.min(lo[a], ch.positions[i+a]);
        hi[a] = Math.max(hi[a], ch.positions[i+a]);
      }
    }
    return {lo, hi};
  };
  const g0 = rng(r0.atlas);
  assert.ok(Math.abs(g0.lo[0] - 102.4375) < 1e-9 && Math.abs(g0.hi[0] - 102.5625) < 1e-9,
      '孤板 x 跨度 = 2px 中柱(7/16..9/16)');
  assert.ok(Math.abs(g0.lo[2] - 102.4375) < 1e-9 && Math.abs(g0.hi[2] - 102.5625) < 1e-9,
      '孤板 z 跨度 = 2px 中柱');
  /* 东邻玻璃板: 本板大面延伸到格缘(x=103), 邻板中柱东缘 103.5625 */
  const p1 = mkPack(1);
  p1.set(3, 5, 3, m.B_GLASS_PANE);
  p1.set(4, 5, 3, m.B_GLASS_PANE);
  const g1 = rng(m.MeshCore.meshChunk(p1, opt).atlas);
  assert.ok(Math.abs(g1.hi[0] - 103.5625) < 1e-9, '东连玻璃板 → 大面延伸到格缘(邻板中柱 103.5625)');
  assert.strictEqual(quads(m.MeshCore.meshChunk(p1, opt).atlas), 8, '两块板各 4 面');
  /* 邻实心(石头)同样连接 */
  const p2 = mkPack(1);
  p2.set(3, 5, 3, m.B_GLASS_PANE);
  p2.set(4, 5, 3, 3); // 石头
  const g2 = rng(m.MeshCore.meshChunk(p2, opt).atlas);
  assert.ok(Math.abs(g2.hi[0] - 103) < 1e-9, '东邻实心方块也连接(MC 口径)');
  /* 南北无邻: z 仍是中柱 */
  assert.ok(Math.abs(g2.lo[2] - 102.4375) < 1e-9, '未连方向保持中柱');
});

test('剔面规则: 实心方块贴门格的面不剔除(门是薄板, 面被剔会漏出墙洞)', () => {
  const m = loadMeshCoreOnce();
  const p = mkPack(1);
  p.set(1, 5, 1, 3); // 石头
  const alone = m.MeshCore.meshChunk(p, OPT);
  assert.strictEqual(quads(alone.solid), 6, '孤立石头 6 面');
  p.set(2, 5, 1, m.B_DOOR); // 东侧放门(关门态 solid)
  const withDoor = m.MeshCore.meshChunk(p, {hashRand: HR_HALF, tntTiles: 4,
    atlas: paneOpt().atlas});
  assert.strictEqual(quads(withDoor.solid), 6, '邻格是门 → 石头面保留(pane 不算遮挡体)');
  assert.strictEqual(quads(withDoor.atlas), 6, '门本体照常出图集通道');
});

/* ============ 门额牌小盒·轴向泛化(墙沿轴向→图案面朝开阔向) ============ */

/* 牌测试用注入 atlas: 形状仿 texture-atlas.js 的 T_GATE_SIGN 真条目
   {side:图案格, back/top/bottom:木底格}(格号合成: 图案 26 · 木底 27/底 28/顶 29) */
const signOpt = () => ({hashRand: HR_HALF, tntTiles: 4,
  atlas: {cols: 16, rows: 16, tiles: {
    [loadMeshCoreOnce().B_GATE_SIGN]: {side: 26, back: 27, bottom: 28, top: 29}}}});
/* UV 窗辨认: 图案格 26 → 图集列 10 行 1 → u∈[10/16,11/16] · v∈[14/16,15/16];
   木底格 27 → 列 11 → u∈[11/16,12/16] — 按 UV 窗辨认各面采的格 */

/* T1b 恒等分支金标(独立真值源): 改动前现码(0e253b5)对 fixture 的逐字节输出,
   由 .scratch/t1b-golden-capture.js 机械捕获生成 — 手改即废证 */
const GOLD_POSITIONS = [
  102, 6, 102, 102, 5, 102, 102, 6, 103, 102, 5, 103,
  102.15, 6, 103, 102.15, 5, 103, 102.15, 6, 102, 102.15, 5, 102,
  102, 6, 103, 102.15, 6, 103, 102, 6, 102, 102.15, 6, 102,
  102.15, 5, 102, 102, 5, 102, 102.15, 6, 102, 102, 6, 102,
  102, 5, 103, 102.15, 5, 103, 102, 6, 103, 102.15, 6, 103,
];
const GOLD_UVS = [
  0.625, 0.9375, 0.625, 0.875, 0.6875, 0.9375, 0.6875, 0.875,
  0.6875, 0.9375, 0.6875, 0.875, 0.75, 0.9375, 0.75, 0.875,
  0.8125, 0.875, 0.875, 0.875, 0.8125, 0.9375, 0.875, 0.9375,
  0.6875, 0.875, 0.75, 0.875, 0.6875, 0.9375, 0.75, 0.9375,
  0.6875, 0.875, 0.75, 0.875, 0.6875, 0.9375, 0.75, 0.9375,
];
const GOLD_NORMALS = [
  -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0,
  1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0,
  0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0,
  0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1,
  0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1,
];
const GOLD_INDICES = [
  0, 1, 2, 2, 1, 3,
  4, 5, 6, 6, 5, 7,
  8, 9, 10, 10, 9, 11,
  12, 13, 14, 14, 13, 15,
  16, 17, 18, 18, 17, 19,
];
const GOLD_SKY = [
  1, 1, 1, 1,
  1, 1, 1, 1,
  1, 1, 1, 1,
  1, 1, 1, 1,
  1, 1, 1, 1,
];
const GOLD_BLOCK = [
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
];

test('门额牌·东西邻空 → 恒等现状(贴西缘薄 x·图案西面·底面贴横梁剔除) — 基线金标逐字节对拍', () => {
  const m = loadMeshCoreOnce();
  const p = mkPack(1);
  p.set(3, 5, 3, m.B_GATE_SIGN);
  p.set(3, 4, 3, 3); // 横梁(脚下 solid → 底面剔除, 牌贴横梁形态)
  const r = m.MeshCore.meshChunk(p, signOpt());
  assert.strictEqual(quads(r.atlas), 5, '5 面(底面剔除)');
  assert.deepStrictEqual(Array.from(r.atlas.positions), GOLD_POSITIONS, 'positions 逐字节');
  assert.deepStrictEqual(Array.from(r.atlas.uvs), GOLD_UVS, 'uvs 逐字节');
  assert.deepStrictEqual(Array.from(r.atlas.normals), GOLD_NORMALS, 'normals 逐字节');
  assert.deepStrictEqual(Array.from(r.atlas.indices), GOLD_INDICES, 'indices 逐字节');
  assert.deepStrictEqual(Array.from(r.atlas.sky), GOLD_SKY, 'sky 逐字节');
  assert.deepStrictEqual(Array.from(r.atlas.block), GOLD_BLOCK, 'block 逐字节');
});

test('门额牌·东西邻实心 → 板贴北缘横跨 x(薄 z) · 图案位从西面挪北面(轴向泛化)', () => {
  const m = loadMeshCoreOnce();
  const p = mkPack(1);
  p.set(3, 5, 3, m.B_GATE_SIGN);
  p.set(2, 5, 3, 3); // 西邻实心
  p.set(4, 5, 3, 3); // 东邻实心
  const r = m.MeshCore.meshChunk(p, signOpt());
  assert.strictEqual(quads(r.atlas), 6, '悬空 6 面全绘');
  const zs = new Set();
  for (let i = 0; i < r.atlas.positions.length; i += 3) {
    zs.add(r.atlas.positions[i + 2].toFixed(4));
  }
  assert.deepStrictEqual([...zs].sort(), ['102.0000', '102.1500'], '板贴北缘(z ∈ [z, z+thin])');
  const xs = new Set();
  for (let i = 0; i < r.atlas.positions.length; i += 3) {
    xs.add(r.atlas.positions[i].toFixed(4));
  }
  assert.deepStrictEqual([...xs].sort(), ['102.0000', '103.0000'], '横跨 x 全宽');
  /* 图案位辨认: 北面(normal 0,0,-1)采图案格 26(u∈{10/16,11/16}); 西面(-1,0,0)
     改采木底格 27(u∈{11/16,12/16}) — 图案不再朝西 */
  const uOf = (key) => {
    const qs = quadsByNormal(r.atlas).get(key);
    assert.ok(qs && qs.length === 1, key + ' 向恰一面');
    const us = new Set();
    for (const v of qs[0]) us.add(r.atlas.uvs[v * 2]);
    return [...us].sort((a, b) => a - b);
  };
  assert.deepStrictEqual(uOf('0,0,-1'), [10 / 16, 11 / 16], '北面采图案格(图案位 f=4)');
  assert.deepStrictEqual(uOf('-1,0,0'), [11 / 16, 12 / 16], '西面改采木底格(图案位已挪走)');
});

test('门额牌·北面图案不镜像: 从北看读序与西面同序(贴图左缘在视左) · 塔尖朝上(贴图顶行在 y 顶)', () => {
  const m = loadMeshCoreOnce();
  const p = mkPack(1);
  p.set(3, 5, 3, m.B_GATE_SIGN);
  p.set(2, 5, 3, 3);
  p.set(4, 5, 3, 3);
  const r = m.MeshCore.meshChunk(p, signOpt());
  const qs = quadsByNormal(r.atlas).get('0,0,-1');
  assert.ok(qs && qs.length === 1, '北向分支: 北面恰一面');
  /* faceUV 北面 u=1-x: 站北朝南看, 视左=东端(x=wx+1) → 应采贴图左缘 tc/16;
     视右=西端(x=wx) → 贴图右缘 (tc+1)/16 — 镜像则两缘互换;
     v=y: y 顶 → 贴图顶行 15/16(图案顶格=塔尖), y 底 → 底行 14/16 */
  for (const v of qs[0]) {
    const px = r.atlas.positions[v * 3]; const py = r.atlas.positions[v * 3 + 1];
    const u = r.atlas.uvs[v * 2]; const vv = r.atlas.uvs[v * 2 + 1];
    if (px === 103) assert.ok(Math.abs(u - 10 / 16) < 1e-9, '东端(北看视左)=贴图左缘 10/16');
    if (px === 102) assert.ok(Math.abs(u - 11 / 16) < 1e-9, '西端(北看视右)=贴图右缘 11/16');
    if (py === 6) assert.ok(Math.abs(vv - 15 / 16) < 1e-9, '顶(y=6)=贴图顶行 15/16(塔尖朝上)');
    if (py === 5) assert.ok(Math.abs(vv - 14 / 16) < 1e-9, '底(y=5)=贴图底行 14/16');
  }
});

/* ============ T-W12: hashRand 值域截断受害 tint 修复(world-tuning 缺陷票) ============
   tint 公式 0.92 + hashRand(wx*3+wz, y)*0.12 按 [0,1) 随机域写(设计区间
   [0.92, 1.04)), 而 hashRand 输出域截断 [0, 0.5) — 生产实域 [0.92, 0.98),
   纹理抖动幅度减半(mesh-core 的 hashRand 由调用方注入, 生产源是 voxel.js
   截断域)。修后应然(按实域重标定): 实域 [0, 0.5) 线性铺满设计区间 —
   系数倍化, 实域中点 0.25 映设计中点 0.98、近实域上端 0.49 映近端 1.0376。
   注入假 hashRand 断言常数, 修前必红(红因=断言红)。 */
const HR_QUARTER = () => 0.25; // 生产实域 [0, 0.5) 的中点
const HR_NEAR_TOP = () => 0.49; // 生产实域近上端

test('T-W12 ⑧ 实心 tint: 实域重标定后覆盖设计区间 — 实域中点映设计中点', () => {
  const m = loadMeshCore();
  const base = m.BLOCKS[3].all; // [0.50,0.50,0.53]
  const p = mkPack(1); p.set(1, 5, 1, 3);
  const r = m.MeshCore.meshChunk(p, {hashRand: HR_QUARTER, tntTiles: 4});
  // 修后: 0.92 + 0.25*0.24 = 0.98(设计中点); 现状 0.92 + 0.25*0.12 = 0.95
  assert.ok(Math.abs(r.solid.colors[0] - base[0] * 0.98) < 1e-9,
      '实域中点 hashRand=0.25 应映设计区间中点 tint=0.98(现状 0.95, 抖动减半)');
});

test('T-W12 ⑧ 实心 tint: 近实域上端映近设计端点(设计至 1.04)', () => {
  const m = loadMeshCore();
  const base = m.BLOCKS[3].all;
  const p = mkPack(1); p.set(1, 5, 1, 3);
  const r = m.MeshCore.meshChunk(p, {hashRand: HR_NEAR_TOP, tntTiles: 4});
  // 修后: 0.92 + 0.49*0.24 = 1.0376(逼近设计端点 1.04); 现状 0.9788
  assert.ok(Math.abs(r.solid.colors[0] - base[0] * 1.0376) < 1e-9,
      '实域上端 hashRand=0.49 应映近设计端点 tint=1.0376(现状 0.9788)');
});

test('T-W12 ⑦ 薄块 tint: 同款重标定覆盖设计区间(pushThin 通道)', () => {
  const m = loadMeshCore();
  m.BLOCKS[99] = {name: '试毯', top: [0.90, 0.30, 0.30], all: [0.75, 0.22, 0.22],
    thin: 0.55, solid: false};
  const p = mkPack(1); p.set(1, 5, 1, 99);
  const r = m.MeshCore.meshChunk(p, {hashRand: HR_QUARTER, tntTiles: 4});
  // pushThin 顶面 top 色 × tint; 修后 tint=0.98, 现状 0.95
  const qs = quadsByNormal(r.solid).get('0,1,0');
  assert.ok(qs && qs.length === 1, '顶面恰一面');
  for (const q of qs) {
    for (const v of q) {
      assert.ok(Math.abs(r.solid.colors[v * 3] - m.BLOCKS[99].top[0] * 0.98) < 1e-9,
          '薄块顶面应乘重标定 tint=0.98(现状 0.95, T-W12 ⑦)');
    }
  }
});

test('T-W12 对照: 玻璃 tint 恒 1 不随重标定(误伤面守门)', () => {
  const m = loadMeshCore();
  const glassId = Number(Object.keys(m.BLOCKS).find((k) => m.BLOCKS[k].glass));
  const p = mkPack(1); p.set(1, 5, 1, glassId);
  const r = m.MeshCore.meshChunk(p, {hashRand: HR_NEAR_TOP, tntTiles: 4});
  assert.ok(r.glass && r.glass.colors.length > 0, '玻璃通道有面');
  const base = m.faceColor(glassId, [1, 0, 0]);
  assert.ok(Math.abs(r.glass.colors[0] - base[0]) < 1e-9,
      '玻璃 tint 恒 1(isGlass 分支), 重标定不得波及');
});

/* ============ T-W6a C3: 剔面与推送(§2.2/§2.3; 预言机=手抄 GEO-D, 禁读 ShapeCore) ============
   预言机三件: 形状字面量按表 GEO-D 手抄成盒表; 占用=每个像素中心(每面
   16×16)是否落在任一实体盒内; 面集=把 meshChunk 输出四边形按顶点与法线
   还原成「盒面矩形」。栅栏连接对象=栅栏或不透明整块(§4.1), 预言机手抄。 */

const c3Geo = {
  slabLow: [0, 0, 0, 16, 8, 16],
  slabTop: [0, 8, 0, 16, 16, 16],
  fencePost: [6, 0, 6, 10, 16, 10],
  rails: {
    n: [[7, 12, 0, 9, 15, 9], [7, 6, 0, 9, 9, 9]],
    e: [[7, 12, 7, 16, 15, 9], [7, 6, 7, 16, 9, 9]],
    s: [[7, 12, 7, 9, 15, 16], [7, 6, 7, 9, 9, 16]],
    w: [[0, 12, 7, 9, 15, 9], [0, 6, 7, 9, 9, 9]],
  },
  stairTop: [
    [0, 8, 0, 16, 16, 8], [8, 8, 0, 16, 16, 16],
    [0, 8, 8, 16, 16, 16], [0, 8, 0, 8, 16, 16],
  ], /* 北东南西 */
};
const c3Cell = (b) => [b[0] / 16, b[1] / 16, b[2] / 16, b[3] / 16, b[4] / 16, b[5] / 16];
const c3Full = [0, 0, 0, 1, 1, 1];
function c3Parts(id, links) {
  /* 手抄视觉部件(格 AABB 列) */
  if (id === 83) return [c3Cell(c3Geo.slabLow)];
  if (id === 84) return [c3Cell(c3Geo.slabTop)];
  if (id >= 89 && id <= 92) return [c3Cell(c3Geo.slabLow), c3Cell(c3Geo.stairTop[id - 89])];
  if (id === 97) {
    const parts = [c3Cell(c3Geo.fencePost)];
    for (const d of ['n', 'e', 's', 'w']) {
      if (links && links[d]) parts.push(c3Cell(c3Geo.rails[d][0]), c3Cell(c3Geo.rails[d][1]));
    }
    return parts;
  }
  return [c3Full];
}
function c3Links(p, lx, y, lz) {/* 栅栏连接现算镜像(§4.1): 栅栏或不透明整块 */
  const at = (x, yy, z) => p.cells[(yy * p.d + z) * p.w + x];
  const full = new Set([1, 2, 3, 4, 5, 6, 7, 85]);
  const conn = (id) => id === 97 || full.has(id);
  return {
    n: conn(at(lx, y, lz - 1)), e: conn(at(lx + 1, y, lz)),
    s: conn(at(lx, y, lz + 1)), w: conn(at(lx - 1, y, lz)),
  };
}
function c3Rects(ch, p) {
  const out = [];
  if (!ch) return out;
  const P = ch.positions; const N = ch.normals; const I = ch.indices;
  for (let q = 0; q < I.length; q += 6) {
    const i0 = I[q];
    const nx = N[i0 * 3]; const ny = N[i0 * 3 + 1]; const nz = N[i0 * 3 + 2];
    const xs = []; const ys = []; const zs = [];
    for (const i of [I[q], I[q + 1], I[q + 2], I[q + 5]]) {
      xs.push(P[i * 3] - p.bx); ys.push(P[i * 3 + 1]); zs.push(P[i * 3 + 2] - p.bz);
    }
    const q1 = (v) => Math.round(v * 10000) / 10000;
    let entry;
    if (ny !== 0) {
      entry = {ax: 'y', sg: ny, pl: q1(ys[0]),
        u0: q1(Math.min(...xs)), v0: q1(Math.min(...zs)),
        u1: q1(Math.max(...xs)), v1: q1(Math.max(...zs))};
    } else if (nx !== 0) {
      entry = {ax: 'x', sg: nx, pl: q1(xs[0]),
        u0: q1(Math.min(...ys)), v0: q1(Math.min(...zs)),
        u1: q1(Math.max(...ys)), v1: q1(Math.max(...zs))};
    } else {
      entry = {ax: 'z', sg: nz, pl: q1(zs[0]),
        u0: q1(Math.min(...xs)), v0: q1(Math.min(...ys)),
        u1: q1(Math.max(...xs)), v1: q1(Math.max(...ys))};
    }
    entry.i0 = i0;
    out.push(entry);
  }
  return out;
}
function c3AllRects(r, p) {
  return [].concat(c3Rects(r.solid, p), c3Rects(r.glass, p),
      c3Rects(r.tnt, p), c3Rects(r.atlas, p));
}
const c3RectKey = (rc) => rc.ax + rc.sg + '|' + rc.u0 + ',' + rc.v0 + ',' +
  rc.u1 + ',' + rc.v1 + '|' + rc.pl;
const c3Q = (v) => Math.round(v * 10000) / 10000;
/* 黑面/重面预言机: 需求面只迭代细件行部件盒(水=8/9 高、草=十字片不产整盒需求面,
   与其渲染形态互斥——绿方裁决④); 遮挡盒=细件部件+不透明整块(整块/叠整块),
   玻璃/水/草零遮挡(细件面挨它们照画, DB-V5/C3-7 同口径); 逐 16×16 像素中心,
   外侧空则需绘; 输出矩形查覆盖——零覆盖=漏面, ≥2 同侧覆盖=重面 */
function c3CellQuads(res, p, x0, x1, z0, z1, y0, y1) {
  return c3AllRects(res, p).filter((q) => {
    if (q.ax === 'y') {
      return q.u0 >= x0 && q.u1 <= x1 && q.v0 >= z0 && q.v1 <= z1 &&
          q.pl >= y0 && q.pl <= y1;
    }
    if (q.ax === 'x') {
      return q.u0 >= y0 && q.u1 <= y1 && q.v0 >= z0 && q.v1 <= z1 &&
          q.pl >= x0 && q.pl <= x1;
    }
    return q.u0 >= x0 && q.u1 <= x1 && q.v0 >= y0 && q.v1 <= y1 &&
        q.pl >= z0 && q.pl <= z1;
  });
}

/* 覆盖式面存在检查: 同面相邻矩形可跨格合并(砖底并墙底成 x11..13 等),
   存在=某矩形同轴同向同平面且 u/v 覆盖目标范围; 剔除检查取否。
   轴约定同 quadsIn: 'y' 面 u=x/v=z, 'x' 面 u=y/v=z, 'z' 面 u=x/v=y */
function c3HasFace(res, p, ax, sg, pl, u0, u1, v0, v1) {
  return c3AllRects(res, p).some((q) => q.ax === ax && q.sg === sg &&
      q.pl === pl && q.u0 <= u0 && q.u1 >= u1 && q.v0 <= v0 && q.v1 >= v1);
}
function c3Holes(res, p) {
  const needIds = new Set([83, 84, 89, 90, 91, 92, 97]);
  const occlFull = new Set([3, 85]);
  const nonOcc = new Set([18, 24, 40]);
  const boxes = [];
  const needBoxes = [];
  for (let lx = p.border; lx < p.border + 16; lx++) {
    for (let lz = p.border; lz < p.border + 16; lz++) {
      for (let y = 0; y <= p.yMax; y++) {
        const id = p.cells[(y * p.d + lz) * p.w + lx];
        if (id === 0) continue;
        const links = id === 97 ? c3Links(p, lx, y, lz) : null;
        if (needIds.has(id)) {
          for (const b of c3Parts(id, links)) {
            const bb = {x0: lx + b[0], y0: y + b[1], z0: lz + b[2],
              x1: lx + b[3], y1: y + b[4], z1: lz + b[5]};
            boxes.push(bb);
            needBoxes.push(bb);
          }
        } else if (occlFull.has(id)) {
          boxes.push({x0: lx, y0: y, z0: lz, x1: lx + 1, y1: y + 1, z1: lz + 1});
        } else if (!nonOcc.has(id)) {
          for (const b of c3Parts(id, links)) {
            boxes.push({x0: lx + b[0], y0: y + b[1], z0: lz + b[2],
              x1: lx + b[3], y1: y + b[4], z1: lz + b[5]});
          }
        }
      }
    }
  }
  const inBox = (x, y, z) => boxes.some((b) =>
    x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && z > b.z0 && z < b.z1);
  const quads = c3AllRects(res, p);
  const need = [];
  for (const b of needBoxes) {
    const faces = [
      {ax: 'y', sg: 1, pl: b.y1, u0: b.x0, v0: b.z0, u1: b.x1, v1: b.z1},
      {ax: 'y', sg: -1, pl: b.y0, u0: b.x0, v0: b.z0, u1: b.x1, v1: b.z1},
      {ax: 'x', sg: 1, pl: b.x1, u0: b.y0, v0: b.z0, u1: b.y1, v1: b.z1},
      {ax: 'x', sg: -1, pl: b.x0, u0: b.y0, v0: b.z0, u1: b.y1, v1: b.z1},
      {ax: 'z', sg: 1, pl: b.z1, u0: b.x0, v0: b.y0, u1: b.x1, v1: b.y1},
      {ax: 'z', sg: -1, pl: b.z0, u0: b.x0, v0: b.y0, u1: b.x1, v1: b.y1},
    ];
    for (const f of faces) {
      for (let i = 0; i < 16; i++) {
        for (let j = 0; j < 16; j++) {
          const cu = f.u0 + (i + 0.5) * (f.u1 - f.u0) / 16;
          const cv = f.v0 + (j + 0.5) * (f.v1 - f.v0) / 16;
          const w = f.ax === 'y' ?
            {x: cu, y: f.pl, z: cv} :
            (f.ax === 'x' ? {x: f.pl, y: cu, z: cv} : {x: cu, y: cv, z: f.pl});
          const d = {y: [0, f.sg, 0], x: [f.sg, 0, 0], z: [0, 0, f.sg]}[f.ax];
          const o = 1 / 32;
          if (inBox(w.x + d[0] * o, w.y + d[1] * o, w.z + d[2] * o)) continue;
          need.push({ax: f.ax, sg: f.sg, pl: f.pl, cu: c3Q(cu), cv: c3Q(cv)});
        }
      }
    }
  }
  const missing = [];
  const dup = [];
  const seen = new Map();
  for (const q of quads) {
    for (const pt of need) {
      if (pt.ax !== q.ax || pt.sg !== q.sg || pt.pl !== q.pl) continue;
      if (pt.cu < q.u0 || pt.cu > q.u1 || pt.cv < q.v0 || pt.cv > q.v1) continue;
      const k = c3RectKey(q) + '#' + pt.cu + ',' + pt.cv;
      seen.set(k, (seen.get(k) || 0) + 1);
    }
  }
  for (const pt of need) {
    let n = 0;
    for (const q of quads) {
      if (pt.ax !== q.ax || pt.sg !== q.sg || pt.pl !== q.pl) continue;
      if (pt.cu < q.u0 || pt.cu > q.u1 || pt.cv < q.v0 || pt.cv > q.v1) continue;
      n++;
    }
    if (n === 0) missing.push(pt.ax + pt.sg + '@' + pt.pl + ' ' + pt.cu + ',' + pt.cv);
  }
  for (const [k, n] of seen) {
    if (n >= 2) dup.push(k + ' x' + n);
  }
  return {missing, dup};
}

const c3HandGold = JSON.parse(
    '{"single":{"solid":["x-1|5,8,6,9|8","x1|5,8,6,9|9","y-1|8,8,9,9|5","y1|8,8,9,9|6","z-1|8,5,9,6|8' +
    '","z1|8,5,9,6|9"],"glass":[],"tnt":[]},"s222":{"solid":["x-1|5,5,6,6|5","x-1|5,6,6,7|5","x-1|6,5' +
    ',7,6|5","x-1|6,6,7,7|5","x1|5,5,6,6|7","x1|5,6,6,7|7","x1|6,5,7,6|7","x1|6,6,7,7|7","y-1|5,5,6,6' +
    '|5","y-1|5,6,6,7|5","y-1|6,5,7,6|5","y-1|6,6,7,7|5","y1|5,5,6,6|7","y1|5,6,6,7|7","y1|6,5,7,6|7"' +
    ',"y1|6,6,7,7|7","z-1|5,5,6,6|5","z-1|5,6,6,7|5","z-1|6,5,7,6|5","z-1|6,6,7,7|5","z1|5,5,6,6|7","' +
    'z1|5,6,6,7|7","z1|6,5,7,6|7","z1|6,6,7,7|7"],"glass":[],"tnt":[]},"hollow":{"solid":["x-1|5,5,6,' +
    '6|5","x-1|5,6,6,7|5","x-1|5,7,6,8|5","x-1|5,8,6,9|5","x-1|5,9,6,10|5","x-1|6,5,7,6|5","x-1|6,6,7' +
    ',7|5","x-1|6,6,7,7|9","x-1|6,7,7,8|5","x-1|6,7,7,8|9","x-1|6,8,7,9|5","x-1|6,8,7,9|9","x-1|6,9,7' +
    ',10|5","x-1|7,5,8,6|5","x-1|7,6,8,7|5","x-1|7,6,8,7|9","x-1|7,7,8,8|5","x-1|7,7,8,8|9","x-1|7,8,' +
    '8,9|5","x-1|7,8,8,9|9","x-1|7,9,8,10|5","x-1|8,5,9,6|5","x-1|8,6,9,7|5","x-1|8,7,9,8|5","x-1|8,8' +
    ',9,9|5","x-1|8,9,9,10|5","x1|5,5,6,6|10","x1|5,6,6,7|10","x1|5,7,6,8|10","x1|5,8,6,9|10","x1|5,9' +
    ',6,10|10","x1|6,5,7,6|10","x1|6,6,7,7|10","x1|6,6,7,7|6","x1|6,7,7,8|10","x1|6,7,7,8|6","x1|6,8,' +
    '7,9|10","x1|6,8,7,9|6","x1|6,9,7,10|10","x1|7,5,8,6|10","x1|7,6,8,7|10","x1|7,6,8,7|6","x1|7,7,8' +
    ',8|10","x1|7,7,8,8|6","x1|7,8,8,9|10","x1|7,8,8,9|6","x1|7,9,8,10|10","x1|8,5,9,6|10","x1|8,6,9,' +
    '7|10","x1|8,7,9,8|10","x1|8,8,9,9|10","x1|8,9,9,10|10","y-1|5,5,6,6|5","y-1|5,6,6,7|5","y-1|5,7,' +
    '6,8|5","y-1|5,8,6,9|5","y-1|5,9,6,10|5","y-1|6,5,7,6|5","y-1|6,6,7,7|5","y-1|6,6,7,7|8","y-1|6,7' +
    ',7,8|5","y-1|6,7,7,8|8","y-1|6,8,7,9|5","y-1|6,8,7,9|8","y-1|6,9,7,10|5","y-1|7,5,8,6|5","y-1|7,' +
    '6,8,7|5","y-1|7,6,8,7|8","y-1|7,7,8,8|5","y-1|7,7,8,8|8","y-1|7,8,8,9|5","y-1|7,8,8,9|8","y-1|7,' +
    '9,8,10|5","y-1|8,5,9,6|5","y-1|8,6,9,7|5","y-1|8,6,9,7|8","y-1|8,7,9,8|5","y-1|8,7,9,8|8","y-1|8' +
    ',8,9,9|5","y-1|8,8,9,9|8","y-1|8,9,9,10|5","y-1|9,5,10,6|5","y-1|9,6,10,7|5","y-1|9,7,10,8|5","y' +
    '-1|9,8,10,9|5","y-1|9,9,10,10|5","y1|5,5,6,6|9","y1|5,6,6,7|9","y1|5,7,6,8|9","y1|5,8,6,9|9","y1' +
    '|5,9,6,10|9","y1|6,5,7,6|9","y1|6,6,7,7|6","y1|6,6,7,7|9","y1|6,7,7,8|6","y1|6,7,7,8|9","y1|6,8,' +
    '7,9|6","y1|6,8,7,9|9","y1|6,9,7,10|9","y1|7,5,8,6|9","y1|7,6,8,7|6","y1|7,6,8,7|9","y1|7,7,8,8|6' +
    '","y1|7,7,8,8|9","y1|7,8,8,9|6","y1|7,8,8,9|9","y1|7,9,8,10|9","y1|8,5,9,6|9","y1|8,6,9,7|6","y1' +
    '|8,6,9,7|9","y1|8,7,9,8|6","y1|8,7,9,8|9","y1|8,8,9,9|6","y1|8,8,9,9|9","y1|8,9,9,10|9","y1|9,5,' +
    '10,6|9","y1|9,6,10,7|9","y1|9,7,10,8|9","y1|9,8,10,9|9","y1|9,9,10,10|9","z-1|5,5,6,6|5","z-1|5,' +
    '6,6,7|5","z-1|5,7,6,8|5","z-1|5,8,6,9|5","z-1|6,5,7,6|5","z-1|6,6,7,7|5","z-1|6,6,7,7|9","z-1|6,' +
    '7,7,8|5","z-1|6,7,7,8|9","z-1|6,8,7,9|5","z-1|7,5,8,6|5","z-1|7,6,8,7|5","z-1|7,6,8,7|9","z-1|7,' +
    '7,8,8|5","z-1|7,7,8,8|9","z-1|7,8,8,9|5","z-1|8,5,9,6|5","z-1|8,6,9,7|5","z-1|8,6,9,7|9","z-1|8,' +
    '7,9,8|5","z-1|8,7,9,8|9","z-1|8,8,9,9|5","z-1|9,5,10,6|5","z-1|9,6,10,7|5","z-1|9,7,10,8|5","z-1' +
    '|9,8,10,9|5","z1|5,5,6,6|10","z1|5,6,6,7|10","z1|5,7,6,8|10","z1|5,8,6,9|10","z1|6,5,7,6|10","z1' +
    '|6,6,7,7|10","z1|6,6,7,7|6","z1|6,7,7,8|10","z1|6,7,7,8|6","z1|6,8,7,9|10","z1|7,5,8,6|10","z1|7' +
    ',6,8,7|10","z1|7,6,8,7|6","z1|7,7,8,8|10","z1|7,7,8,8|6","z1|7,8,8,9|10","z1|8,5,9,6|10","z1|8,6' +
    ',9,7|10","z1|8,6,9,7|6","z1|8,7,9,8|10","z1|8,7,9,8|6","z1|8,8,9,9|10","z1|9,5,10,6|10","z1|9,6,' +
    '10,7|10","z1|9,7,10,8|10","z1|9,8,10,9|10"],"glass":[],"tnt":[]},"steps":{"solid":["x-1|5,5,6,6|' +
    '5","x-1|6,5,7,6|6","x-1|7,5,8,6|7","x1|5,5,6,6|8","x1|6,5,7,6|8","x1|7,5,8,6|8","y-1|5,5,6,6|5",' +
    '"y-1|6,5,7,6|5","y-1|7,5,8,6|5","y1|5,5,6,6|6","y1|6,5,7,6|7","y1|7,5,8,6|8","z-1|5,5,6,6|5","z-' +
    '1|6,5,7,6|5","z-1|6,6,7,7|5","z-1|7,5,8,6|5","z-1|7,6,8,7|5","z-1|7,7,8,8|5","z1|5,5,6,6|6","z1|' +
    '6,5,7,6|6","z1|6,6,7,7|6","z1|7,5,8,6|6","z1|7,6,8,7|6","z1|7,7,8,8|6"],"glass":[],"tnt":[]},"ch' +
    'ecker":{"solid":["x-1|5,10,6,11|10","x-1|5,10,6,11|4","x-1|5,10,6,11|6","x-1|5,10,6,11|8","x-1|5' +
    ',11,6,12|11","x-1|5,11,6,12|5","x-1|5,11,6,12|7","x-1|5,11,6,12|9","x-1|5,4,6,5|10","x-1|5,4,6,5' +
    '|4","x-1|5,4,6,5|6","x-1|5,4,6,5|8","x-1|5,5,6,6|11","x-1|5,5,6,6|5","x-1|5,5,6,6|7","x-1|5,5,6,' +
    '6|9","x-1|5,6,6,7|10","x-1|5,6,6,7|4","x-1|5,6,6,7|6","x-1|5,6,6,7|8","x-1|5,7,6,8|11","x-1|5,7,' +
    '6,8|5","x-1|5,7,6,8|7","x-1|5,7,6,8|9","x-1|5,8,6,9|10","x-1|5,8,6,9|4","x-1|5,8,6,9|6","x-1|5,8' +
    ',6,9|8","x-1|5,9,6,10|11","x-1|5,9,6,10|5","x-1|5,9,6,10|7","x-1|5,9,6,10|9","x1|5,10,6,11|11","' +
    'x1|5,10,6,11|5","x1|5,10,6,11|7","x1|5,10,6,11|9","x1|5,11,6,12|10","x1|5,11,6,12|12","x1|5,11,6' +
    ',12|6","x1|5,11,6,12|8","x1|5,4,6,5|11","x1|5,4,6,5|5","x1|5,4,6,5|7","x1|5,4,6,5|9","x1|5,5,6,6' +
    '|10","x1|5,5,6,6|12","x1|5,5,6,6|6","x1|5,5,6,6|8","x1|5,6,6,7|11","x1|5,6,6,7|5","x1|5,6,6,7|7"' +
    ',"x1|5,6,6,7|9","x1|5,7,6,8|10","x1|5,7,6,8|12","x1|5,7,6,8|6","x1|5,7,6,8|8","x1|5,8,6,9|11","x' +
    '1|5,8,6,9|5","x1|5,8,6,9|7","x1|5,8,6,9|9","x1|5,9,6,10|10","x1|5,9,6,10|12","x1|5,9,6,10|6","x1' +
    '|5,9,6,10|8","y-1|10,10,11,11|5","y-1|10,4,11,5|5","y-1|10,6,11,7|5","y-1|10,8,11,9|5","y-1|11,1' +
    '1,12,12|5","y-1|11,5,12,6|5","y-1|11,7,12,8|5","y-1|11,9,12,10|5","y-1|4,10,5,11|5","y-1|4,4,5,5' +
    '|5","y-1|4,6,5,7|5","y-1|4,8,5,9|5","y-1|5,11,6,12|5","y-1|5,5,6,6|5","y-1|5,7,6,8|5","y-1|5,9,6' +
    ',10|5","y-1|6,10,7,11|5","y-1|6,4,7,5|5","y-1|6,6,7,7|5","y-1|6,8,7,9|5","y-1|7,11,8,12|5","y-1|' +
    '7,5,8,6|5","y-1|7,7,8,8|5","y-1|7,9,8,10|5","y-1|8,10,9,11|5","y-1|8,4,9,5|5","y-1|8,6,9,7|5","y' +
    '-1|8,8,9,9|5","y-1|9,11,10,12|5","y-1|9,5,10,6|5","y-1|9,7,10,8|5","y-1|9,9,10,10|5","y1|10,10,1' +
    '1,11|6","y1|10,4,11,5|6","y1|10,6,11,7|6","y1|10,8,11,9|6","y1|11,11,12,12|6","y1|11,5,12,6|6","' +
    'y1|11,7,12,8|6","y1|11,9,12,10|6","y1|4,10,5,11|6","y1|4,4,5,5|6","y1|4,6,5,7|6","y1|4,8,5,9|6",' +
    '"y1|5,11,6,12|6","y1|5,5,6,6|6","y1|5,7,6,8|6","y1|5,9,6,10|6","y1|6,10,7,11|6","y1|6,4,7,5|6","' +
    'y1|6,6,7,7|6","y1|6,8,7,9|6","y1|7,11,8,12|6","y1|7,5,8,6|6","y1|7,7,8,8|6","y1|7,9,8,10|6","y1|' +
    '8,10,9,11|6","y1|8,4,9,5|6","y1|8,6,9,7|6","y1|8,8,9,9|6","y1|9,11,10,12|6","y1|9,5,10,6|6","y1|' +
    '9,7,10,8|6","y1|9,9,10,10|6","z-1|10,5,11,6|10","z-1|10,5,11,6|4","z-1|10,5,11,6|6","z-1|10,5,11' +
    ',6|8","z-1|11,5,12,6|11","z-1|11,5,12,6|5","z-1|11,5,12,6|7","z-1|11,5,12,6|9","z-1|4,5,5,6|10",' +
    '"z-1|4,5,5,6|4","z-1|4,5,5,6|6","z-1|4,5,5,6|8","z-1|5,5,6,6|11","z-1|5,5,6,6|5","z-1|5,5,6,6|7"' +
    ',"z-1|5,5,6,6|9","z-1|6,5,7,6|10","z-1|6,5,7,6|4","z-1|6,5,7,6|6","z-1|6,5,7,6|8","z-1|7,5,8,6|1' +
    '1","z-1|7,5,8,6|5","z-1|7,5,8,6|7","z-1|7,5,8,6|9","z-1|8,5,9,6|10","z-1|8,5,9,6|4","z-1|8,5,9,6' +
    '|6","z-1|8,5,9,6|8","z-1|9,5,10,6|11","z-1|9,5,10,6|5","z-1|9,5,10,6|7","z-1|9,5,10,6|9","z1|10,' +
    '5,11,6|11","z1|10,5,11,6|5","z1|10,5,11,6|7","z1|10,5,11,6|9","z1|11,5,12,6|10","z1|11,5,12,6|12' +
    '","z1|11,5,12,6|6","z1|11,5,12,6|8","z1|4,5,5,6|11","z1|4,5,5,6|5","z1|4,5,5,6|7","z1|4,5,5,6|9"' +
    ',"z1|5,5,6,6|10","z1|5,5,6,6|12","z1|5,5,6,6|6","z1|5,5,6,6|8","z1|6,5,7,6|11","z1|6,5,7,6|5","z' +
    '1|6,5,7,6|7","z1|6,5,7,6|9","z1|7,5,8,6|10","z1|7,5,8,6|12","z1|7,5,8,6|6","z1|7,5,8,6|8","z1|8,' +
    '5,9,6|11","z1|8,5,9,6|5","z1|8,5,9,6|7","z1|8,5,9,6|9","z1|9,5,10,6|10","z1|9,5,10,6|12","z1|9,5' +
    ',10,6|6","z1|9,5,10,6|8"],"glass":[],"tnt":[]},"glasspane":{"solid":["x-1|5,5,6,6|5","x1|5,5,6,6' +
    '|10","y-1|5,5,6,6|5","y-1|6,5,7,6|5","y-1|7,5,8,6|5","y-1|8,5,9,6|5","y-1|9,5,10,6|5","y1|5,5,6,' +
    '6|6","y1|6,5,7,6|6","y1|7,5,8,6|6","y1|8,5,9,6|6","y1|9,5,10,6|6","z-1|5,5,6,6|5","z-1|6,5,7,6|5' +
    '","z-1|7,5,8,6|5","z-1|8,5,9,6|5","z-1|9,5,10,6|5","z1|5,5,6,6|6","z1|6,5,7,6|6","z1|7,5,8,6|6",' +
    '"z1|8,5,9,6|6","z1|9,5,10,6|6"],"glass":["x-1|6,5,7,6|5","x1|6,5,7,6|10","y1|5,5,6,6|7","y1|6,5,' +
    '7,6|7","y1|7,5,8,6|7","y1|8,5,9,6|7","y1|9,5,10,6|7","z-1|5,6,6,7|5","z-1|6,6,7,7|5","z-1|7,6,8,' +
    '7|5","z-1|8,6,9,7|5","z-1|9,6,10,7|5","z1|5,6,6,7|6","z1|6,6,7,7|6","z1|7,6,8,7|6","z1|8,6,9,7|6' +
    '","z1|9,6,10,7|6"],"tnt":[]}}');
const c3RandGold = JSON.parse(
    '{"r0":{"solid":66,"glass":9},"r1":{"solid":48,"glass":21},"r2":{"solid":66,"glass":21},"r3":{"so' +
    'lid":58,"glass":12},"r4":{"solid":64,"glass":22},"r5":{"solid":66,"glass":20},"r6":{"solid":52,"' +
    'glass":23},"r7":{"solid":64,"glass":6},"r8":{"solid":54,"glass":23},"r9":{"solid":56,"glass":6},' +
    '"r10":{"solid":82,"glass":27},"r11":{"solid":80,"glass":12}}');

test('C3-1 现状等价锁(守, 动 mesh-core 之前落): 六手搭场景面集字面金样+十二固定种子随机场景面数金样', () => {
  const m = loadMeshCore();
  const bad = [];
  const scenes = {
    single: () => {
      const p = mkPack(1); p.set(8, 5, 8, 3); return p;
    },
    s222: () => {
      const p = mkPack(1);
      for (const dx of [0, 1]) {
        for (const dy of [0, 1]) {
          for (const dz of [0, 1]) {
            p.set(5 + dx, 5 + dy, 5 + dz, 3);
          }
        }
      }
      return p;
    },
    hollow: () => {
      const p = mkPack(1);
      for (let x = 5; x <= 9; x++) {
        for (let y = 5; y <= 8; y++) {
          for (let z = 5; z <= 9; z++) {
            if (x === 5 || x === 9 || y === 5 || y === 8 || z === 5 || z === 9) {
              p.set(x, y, z, 3);
            }
          }
        }
      }
      return p;
    },
    steps: () => {
      const p = mkPack(1);
      for (let x = 5; x <= 7; x++) p.set(x, 5, 5, 3);
      for (let x = 6; x <= 7; x++) p.set(x, 6, 5, 3);
      p.set(7, 7, 5, 3);
      return p;
    },
    checker: () => {
      const p = mkPack(1);
      for (let x = 4; x <= 11; x++) {
        for (let z = 4; z <= 11; z++) {
          if ((x + z) % 2 === 0) p.set(x, 5, z, 3);
        }
      }
      return p;
    },
    glasspane: () => {
      const p = mkPack(1);
      for (let x = 5; x <= 9; x++) p.set(x, 5, 5, 3);
      for (let x = 5; x <= 9; x++) p.set(x, 6, 5, 18);
      return p;
    },
  };
  for (const [name, fn] of Object.entries(scenes)) {
    const p = fn();
    const r = m.MeshCore.meshChunk(p, OPT);
    const got = {
      solid: c3Rects(r.solid, p).map(c3RectKey).sort(),
      glass: c3Rects(r.glass, p).map(c3RectKey).sort(),
      tnt: c3Rects(r.tnt, p).map(c3RectKey).sort(),
    };
    if (JSON.stringify(got) !== JSON.stringify(c3HandGold[name])) {
      bad.push(name + ' 面集漂移(got ' + JSON.stringify(got).length + 'B want ' +
          JSON.stringify(c3HandGold[name]).length + 'B)');
    }
  }
  for (let i = 0; i < 12; i++) {
    const rnd = (function(seed) {
      let s = seed >>> 0;
      return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };
    })(1000 + i * 7919);
    const p = mkPack(1);
    for (let x = 6; x <= 9; x++) {
      for (let y = 6; y <= 9; y++) {
        for (let z = 6; z <= 9; z++) {
          const v = rnd();
          if (v < 0.22) p.set(x, y, z, 3);
          else if (v < 0.30) p.set(x, y, z, 18);
        }
      }
    }
    const r = m.MeshCore.meshChunk(p, OPT);
    const want = c3RandGold['r' + i];
    if (c3Rects(r.solid, p).length !== want.solid ||
        c3Rects(r.glass, p).length !== want.glass) {
      bad.push('r' + i + ' 面数漂移 got ' + c3Rects(r.solid, p).length + '/' +
          c3Rects(r.glass, p).length + ' want ' + want.solid + '/' + want.glass);
    }
  }
  assert.strictEqual(bad.length, 0, '现状等价锁破(金样一经落定不得改): ' + bad.join('; ') + ' 实 ' + bad.length);
});

test('C3-2 黑面=0 重面=0(红, 432 邻居对: 8 形状×9 邻×6 向): 漏面像素零且同侧重面零——现码 308 场景漏面', () => {
  const m = loadMeshCore();
  const shapes = [83, 84, 89, 90, 91, 92, 97, 'line'];
  const neighbors = [3, 18, 24, 40, 83, 84, 90, 85, 97];
  const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const fail = [];
  for (const sh of shapes) {
    for (const nb of neighbors) {
      for (const [dx, dy, dz] of dirs) {
        const p = mkPack(1);
        p.set(8, 5, 8, sh === 'line' ? 97 : sh);
        if (sh === 'line') p.set(7, 5, 8, 97);
        const tx = 8 + dx; const ty = 5 + dy; const tz = 8 + dz;
        if (!(sh === 'line' && tx === 7 && ty === 5 && tz === 8)) {
          p.set(tx, ty, tz, nb);
        }
        const res = m.MeshCore.meshChunk(p, OPT);
        const h = c3Holes(res, p);
        if (h.missing.length > 0 || h.dup.length > 0) {
          fail.push(sh + '/' + nb + '/d' + dx + dy + dz + ' 漏' + h.missing.length +
              ' 重' + h.dup.length + (h.missing[0] ? ' 首漏=' + h.missing[0] : ''));
        }
      }
    }
  }
  assert.strictEqual(fail.length, 0, '黑面/重面违例(红因: 现码细件当整块剔面): ' +
      fail.length + ' 场景违例; ' + fail.slice(0, 6).join(' | '));
});

test('C3-3 逐件面集 R1 口径(红, 断言到矩形): 下半砖贴地 5/悬空 6; 上半砖 6; 楼梯四向悬空各 10' +
    '(上部件底面不绘, 下部件顶面整张); 叠整块贴地 5; 檐板直段 3 角格 4 窗台 5; 相邻半砖贴合侧面不在面集', () => {
  const m = loadMeshCore();
  const bad = [];
  const quadsIn = (res, p, cell) => c3AllRects(res, p).filter((q) => {
    const x0 = cell[0]; const x1 = cell[1]; const z0 = cell[2]; const z1 = cell[3];
    const y0 = cell[4]; const y1 = cell[5];
    if (q.ax === 'y') {
      return q.u0 >= x0 && q.u1 <= x1 && q.v0 >= z0 && q.v1 <= z1 &&
          q.pl >= y0 && q.pl <= y1;
    }
    if (q.ax === 'x') {
      return q.u0 >= y0 && q.u1 <= y1 && q.v0 >= z0 && q.v1 <= z1 &&
          q.pl >= x0 && q.pl <= x1;
    }
    return q.u0 >= x0 && q.u1 <= x1 && q.v0 >= y0 && q.v1 <= y1 &&
        q.pl >= z0 && q.pl <= z1;
  });
  /* 下半砖贴地: 底被地面剔 → 5 面(顶 y+0.5 全幅+四侧高 0.5); y5 平面恰 1(地面顶, 半砖底剔) */
  let p = mkPack(1);
  p.set(8, 4, 8, 3);
  p.set(8, 5, 8, 83);
  let res = m.MeshCore.meshChunk(p, OPT);
  let qs = quadsIn(res, p, [8, 9, 8, 9, 5, 6]);
  if (qs.length !== 6) bad.push('下半砖贴地(含地面顶) 得 ' + qs.length + ' 面(want 6=5+地面顶)');
  if (qs.filter((q) => q.ax === 'y' && q.pl === 5).length !== 1) {
    bad.push('贴地 y5 平面恰 1(地面顶; 半砖底应剔), 得 ' +
        qs.filter((q) => q.ax === 'y' && q.pl === 5).length);
  }
  if (!qs.some((q) => q.ax === 'y' && q.sg === 1 && q.pl === 5.5 && q.u0 === 8 && q.u1 === 9)) {
    bad.push('下半砖贴地缺顶面 y5.5 全幅');
  }
  /* 下半砖悬空: 6 面 */
  p = mkPack(1);
  p.set(8, 5, 8, 83);
  res = m.MeshCore.meshChunk(p, OPT);
  qs = quadsIn(res, p, [8, 9, 8, 9, 5, 6]);
  if (qs.length !== 6) bad.push('下半砖悬空 得 ' + qs.length + ' 面(want 6)');
  /* 上半砖悬空: 6 面 */
  p = mkPack(1);
  p.set(8, 5, 8, 84);
  res = m.MeshCore.meshChunk(p, OPT);
  qs = quadsIn(res, p, [8, 9, 8, 9, 5, 6]);
  if (qs.length !== 6) bad.push('上半砖悬空 得 ' + qs.length + ' 面(want 6)');
  /* 楼梯四向悬空各 10; 东向: 上部件底面不绘, 下部件顶面整张画 */
  for (const id of [89, 90, 91, 92]) {
    p = mkPack(1);
    p.set(8, 5, 8, id);
    res = m.MeshCore.meshChunk(p, OPT);
    qs = quadsIn(res, p, [8, 9, 8, 9, 5, 6]);
    if (qs.length !== 10) bad.push('楼梯 ' + id + ' 悬空 得 ' + qs.length + ' 面(want 10)');
    if (qs.some((q) => q.ax === 'y' && q.sg === -1 && q.pl === 5.5)) {
      bad.push('楼梯 ' + id + ' 上部件底面被绘(应不绘)');
    }
    if (id === 90) {
      if (!qs.some((q) => q.ax === 'y' && q.sg === 1 && q.pl === 5.5 &&
          q.u0 === 8 && q.u1 === 9 && q.v0 === 8 && q.v1 === 9)) {
        bad.push('楼梯 90 下部件顶面应整张(8..9×8..9@y5.5)');
      }
    }
  }
  /* 叠整块贴地: 立方体路径 5 面 */
  p = mkPack(1);
  p.set(8, 4, 8, 3);
  p.set(8, 5, 8, 85);
  res = m.MeshCore.meshChunk(p, OPT);
  qs = quadsIn(res, p, [8, 9, 8, 9, 5, 6]);
  if (qs.length !== 5) bad.push('叠整块贴地 得 ' + qs.length + ' 面(want 5)');
  /* 檐板直段: 中段砖顶/底/南在(覆盖式: 底可并墙底跨格), 东西/北被剔(砖脸范围无矩形) */
  p = mkPack(1);
  for (const x of [12, 13, 14]) {
    p.set(x, 11, 6, 83);
    p.set(x, 11, 5, 3);
  }
  res = m.MeshCore.meshChunk(p, OPT);
  if (!c3HasFace(res, p, 'y', 1, 11.5, 13, 14, 6, 7)) bad.push('檐板直段缺顶面');
  if (!c3HasFace(res, p, 'y', -1, 11, 13, 14, 6, 7)) bad.push('檐板直段缺底面');
  if (!c3HasFace(res, p, 'z', 1, 7, 13, 14, 11, 11.5)) bad.push('檐板直段缺南面');
  if (c3HasFace(res, p, 'x', -1, 13, 11, 11.5, 6, 7) ||
      c3HasFace(res, p, 'x', 1, 14, 11, 11.5, 6, 7)) {
    bad.push('檐板直段东西面应被邻砖剔');
  }
  if (c3HasFace(res, p, 'z', -1, 6, 13, 14, 11, 11.5)) {
    bad.push('檐板直段北面(砖脸矩形)应被墙剔');
  }
  /* 角格: 北+西被墙剔 → 顶/底/南/东在, 砖脸北/西不在 */
  p = mkPack(1);
  p.set(12, 11, 6, 83);
  p.set(12, 11, 5, 3);
  p.set(11, 11, 6, 3);
  res = m.MeshCore.meshChunk(p, OPT);
  if (!c3HasFace(res, p, 'y', 1, 11.5, 12, 13, 6, 7)) bad.push('角格缺顶面');
  if (!c3HasFace(res, p, 'y', -1, 11, 12, 13, 6, 7)) bad.push('角格缺底面');
  if (!c3HasFace(res, p, 'z', 1, 7, 12, 13, 11, 11.5)) bad.push('角格缺南面');
  if (!c3HasFace(res, p, 'x', 1, 13, 11, 11.5, 6, 7)) bad.push('角格缺东面');
  if (c3HasFace(res, p, 'z', -1, 6, 12, 13, 11, 11.5)) bad.push('角格北面应被墙剔');
  if (c3HasFace(res, p, 'x', -1, 12, 11, 11.5, 6, 7)) bad.push('角格西面应被墙剔');
  /* 窗台 5: 西面贴墙不绘 → 顶/底/北/南/东在 */
  p = mkPack(1);
  p.set(12, 11, 6, 83);
  p.set(11, 11, 6, 3);
  res = m.MeshCore.meshChunk(p, OPT);
  if (!c3HasFace(res, p, 'y', 1, 11.5, 12, 13, 6, 7)) bad.push('窗台缺顶面');
  if (!c3HasFace(res, p, 'y', -1, 11, 12, 13, 6, 7)) bad.push('窗台缺底面');
  if (!c3HasFace(res, p, 'z', -1, 6, 12, 13, 11, 11.5)) bad.push('窗台缺北面');
  if (!c3HasFace(res, p, 'z', 1, 7, 12, 13, 11, 11.5)) bad.push('窗台缺南面');
  if (!c3HasFace(res, p, 'x', 1, 13, 11, 11.5, 6, 7)) bad.push('窗台缺东面');
  if (c3HasFace(res, p, 'x', -1, 12, 11, 11.5, 6, 7)) {
    bad.push('窗台西面贴墙被绘(应不绘)');
  }
  /* 两块相邻下半砖悬空: 贴合侧面不在面集 */
  p = mkPack(1);
  p.set(12, 11, 8, 83);
  p.set(13, 11, 8, 83);
  res = m.MeshCore.meshChunk(p, OPT);
  if (c3AllRects(res, p).some((q) => q.ax === 'x' && q.pl === 13)) {
    bad.push('相邻半砖贴合侧面 x13 被绘(应不在面集)');
  }
  assert.strictEqual(bad.length, 0, '逐件面集违例(红因: 现码细件画成整块): ' +
      bad.join('; ') + ' 实 ' + bad.length);
});

test('C3-4 栅栏连接现算(红): 孤柱 5; 端头 13 直线 21 拐角 21 丁字 29 十字 37(每连接 8 面: 两道档各 4, ' +
    '内端在柱里外端贴邻件都不绘); 玻璃板/门/花草/半砖/楼梯邻不连(DB-V5)。计数=差分: 含柱场景减纯地场景(消地面顶/邻格脸污染)', () => {
  const m = loadMeshCore();
  const bad = [];
  /* build(p, withFence): 地面恒铺; 柱与邻格仅 withFence 时落 */
  const c3Diff = (build, x0, x1, z0, z1, y0, y1) => {
    const pa = mkPack(1);
    build(pa, true);
    const ra = m.MeshCore.meshChunk(pa, OPT);
    const pb = mkPack(1);
    build(pb, false);
    const rb = m.MeshCore.meshChunk(pb, OPT);
    return c3CellQuads(ra, pa, x0, x1, z0, z1, y0, y1).length -
        c3CellQuads(rb, pb, x0, x1, z0, z1, y0, y1).length;
  };
  const ground = (p, x, y, z) => {
    p.set(x, y, z, 3);
  };
  /* 孤柱 5 */
  let n = c3Diff((p, withFence) => {
    ground(p, 8, 4, 8);
    if (withFence) p.set(8, 5, 8, 97);
  }, 8, 9, 8, 9, 5, 6);
  if (n !== 5) bad.push('孤柱 得 ' + n + ' 面(want 5)');
  /* 端头: 两柱一线, 每柱 1 连接 → 13 */
  for (const x of [8, 9]) {
    n = c3Diff((p, withFence) => {
      ground(p, 8, 4, 8);
      ground(p, 9, 4, 8);
      if (withFence) {
        p.set(8, 5, 8, 97);
        p.set(9, 5, 8, 97);
      }
    }, x, x + 1, 8, 9, 5, 6);
    if (n !== 13) bad.push('端头 x' + x + ' 得 ' + n + ' 面(want 13)');
  }
  /* 直线: 三柱, 中柱 21 */
  n = c3Diff((p, withFence) => {
    for (const x of [8, 9, 10]) ground(p, x, 4, 8);
    if (withFence) for (const x of [8, 9, 10]) p.set(x, 5, 8, 97);
  }, 9, 10, 8, 9, 5, 6);
  if (n !== 21) bad.push('直线中柱 得 ' + n + ' 面(want 21)');
  /* 拐角: L 三柱, 角柱 21 */
  n = c3Diff((p, withFence) => {
    ground(p, 8, 4, 9);
    ground(p, 8, 4, 8);
    ground(p, 9, 4, 8);
    if (withFence) {
      p.set(8, 5, 9, 97);
      p.set(8, 5, 8, 97);
      p.set(9, 5, 8, 97);
    }
  }, 8, 9, 8, 9, 5, 6);
  if (n !== 21) bad.push('拐角柱 得 ' + n + ' 面(want 21)');
  /* 丁字: 29 */
  n = c3Diff((p, withFence) => {
    ground(p, 9, 4, 8);
    ground(p, 8, 4, 8);
    ground(p, 10, 4, 8);
    ground(p, 9, 4, 9);
    if (withFence) {
      p.set(9, 5, 8, 97);
      p.set(8, 5, 8, 97);
      p.set(10, 5, 8, 97);
      p.set(9, 5, 9, 97);
    }
  }, 9, 10, 8, 9, 5, 6);
  if (n !== 29) bad.push('丁字柱 得 ' + n + ' 面(want 29)');
  /* 十字: 37 */
  n = c3Diff((p, withFence) => {
    ground(p, 9, 4, 8);
    ground(p, 8, 4, 8);
    ground(p, 10, 4, 8);
    ground(p, 9, 4, 9);
    ground(p, 9, 4, 7);
    if (withFence) {
      p.set(9, 5, 8, 97);
      p.set(8, 5, 8, 97);
      p.set(10, 5, 8, 97);
      p.set(9, 5, 9, 97);
      p.set(9, 5, 7, 97);
    }
  }, 9, 10, 8, 9, 5, 6);
  if (n !== 37) bad.push('十字柱 得 ' + n + ' 面(want 37)');
  /* 不连: 水平邻=玻璃板/门/花草/半砖/楼梯 → 无横档, 仍 5 面(邻格两侧恒铺对消) */
  for (const nb of [18, 64, 40, 83, 90]) {
    n = c3Diff((p, withFence) => {
      ground(p, 8, 4, 8);
      ground(p, 9, 4, 8);
      p.set(9, 5, 8, nb);
      if (withFence) p.set(8, 5, 8, 97);
    }, 8, 9, 8, 9, 5, 6);
    if (n !== 5) bad.push('邻 ' + nb + ' 时柱面数 ' + n + '(want 5 不连)');
  }
  assert.strictEqual(bad.length, 0, '栅栏连接违例(红因: 现码无连接现算/画整块): ' +
      bad.join('; ') + ' 实 ' + bad.length);
});

/* C3-5/6/7/8 装具: atlas 注入(1×1 tile 0 → uv 即像素窗/16)与窗提取 */
const c3Atlas = {cols: 1, rows: 1, tiles: {83: 0, 84: 0, 89: 0, 90: 0, 91: 0, 92: 0, 97: 0, 3: 0}};
function c3AtlasFaces(r, p) {/* atlas 四边形 → 盒面矩形+像素窗(wx,wy,ww,wh; canvas y 自顶) */
  const out = [];
  if (!r.atlas) return out;
  const P = r.atlas.positions; const N = r.atlas.normals; const I = r.atlas.indices;
  const U = r.atlas.uvs;
  for (let q = 0; q < I.length; q += 6) {
    const i0 = I[q];
    const nx = N[i0 * 3]; const ny = N[i0 * 3 + 1]; const nz = N[i0 * 3 + 2];
    const xs = []; const ys = []; const zs = []; const us = []; const vs = [];
    for (const i of [I[q], I[q + 1], I[q + 2], I[q + 5]]) {
      xs.push(P[i * 3] - p.bx); ys.push(P[i * 3 + 1]); zs.push(P[i * 3 + 2] - p.bz);
      us.push(U[i * 2]); vs.push(U[i * 2 + 1]);
    }
    const q1 = (v) => Math.round(v * 10000) / 10000;
    const umin = Math.min(...us); const umax = Math.max(...us);
    const vmin = Math.min(...vs); const vmax = Math.max(...vs);
    const win = {wx: q1(umin * 16), wy: q1(16 - vmax * 16),
      ww: q1((umax - umin) * 16), wh: q1((vmax - vmin) * 16)};
    if (ny !== 0) {
      out.push({ax: 'y', sg: ny, pl: q1(ys[0]),
        u0: q1(Math.min(...xs)), v0: q1(Math.min(...zs)),
        u1: q1(Math.max(...xs)), v1: q1(Math.max(...zs)), win});
    } else if (nx !== 0) {
      out.push({ax: 'x', sg: nx, pl: q1(xs[0]),
        u0: q1(Math.min(...ys)), v0: q1(Math.min(...zs)),
        u1: q1(Math.max(...ys)), v1: q1(Math.max(...zs)), win});
    } else {
      out.push({ax: 'z', sg: nz, pl: q1(zs[0]),
        u0: q1(Math.min(...xs)), v0: q1(Math.min(...ys)),
        u1: q1(Math.max(...xs)), v1: q1(Math.max(...ys)), win});
    }
  }
  return out;
}
const c3WinEq = (w, arr) => w && w.wx === arr[0] && w.wy === arr[1] &&
    w.ww === arr[2] && w.wh === arr[3];
const c3Find = (list, pred) => {
  for (const q of list) if (pred(q)) return q;
  return null;
};

test('C3-5 像素窗=表 UV-D 逐行(红; atlas 注入 1×1): 下半砖四侧[0,8,16,8]顶底全幅; 上半砖四侧[0,0,16,8]; ' +
    '楼梯 90 下部件侧[0,8,16,8]下顶[0,0,16,16]上顶[8,0,8,16](通则勘误行)踏口立面与外侧面[0,0,16,8]' +
    '长侧北[0,0,8,8]南[8,0,8,8]上底不绘; 栅栏柱顶底[6,6,4,4]柱侧[6,0,4,16]', () => {
  const m = loadMeshCore();
  const bad = [];
  const opt = {hashRand: HR_HALF, tntTiles: 4, atlas: c3Atlas};
  /* 下半砖悬空: 四侧 [0,8,16,8], 顶/底 全幅 [0,0,16,16] */
  let p = mkPack(1);
  p.set(8, 5, 8, 83);
  let fs = c3AtlasFaces(m.MeshCore.meshChunk(p, opt), p);
  if (fs.length === 0) bad.push('下半砖未入图集通道(红: 现码走实心)');
  for (const [ax, sg, pl, win] of [
    ['x', -1, 8, [0, 8, 16, 8]], ['x', 1, 9, [0, 8, 16, 8]],
    ['z', -1, 8, [0, 8, 16, 8]], ['z', 1, 9, [0, 8, 16, 8]],
    ['y', 1, 5.5, [0, 0, 16, 16]], ['y', -1, 5, [0, 0, 16, 16]],
  ]) {
    if (!c3WinEq(c3Find(fs, (q) => q.ax === ax && q.sg === sg && q.pl === pl) ?
        c3Find(fs, (q) => q.ax === ax && q.sg === sg && q.pl === pl).win : null, win)) {
      const fq = c3Find(fs, (q) => q.ax === ax && q.sg === sg && q.pl === pl);
      bad.push('下半砖 ' + ax + sg + '@' + pl + ' 窗 ' +
          JSON.stringify(fq ? fq.win : null) + '(want ' + JSON.stringify(win) + ')');
    }
  }
  /* 上半砖悬空: 四侧 [0,0,16,8], 顶/底全幅 */
  p = mkPack(1);
  p.set(8, 5, 8, 84);
  fs = c3AtlasFaces(m.MeshCore.meshChunk(p, opt), p);
  for (const [ax, sg, pl, win] of [
    ['x', -1, 8, [0, 0, 16, 8]], ['x', 1, 9, [0, 0, 16, 8]], ['y', 1, 6, [0, 0, 16, 16]],
  ]) {
    const q = c3Find(fs, (qq) => qq.ax === ax && qq.sg === sg && qq.pl === pl);
    const qw = q ? q.win : null;
    if (!c3WinEq(qw, win)) {
      bad.push('上半砖 ' + ax + sg + '@' + pl + (q ? ' 窗 ' + JSON.stringify(qw) :
          ' 未找到') + '(want ' + JSON.stringify(win) + ')');
    }
  }
  /* 楼梯 90 悬空: 八窗一行 */
  p = mkPack(1);
  p.set(8, 5, 8, 90);
  fs = c3AtlasFaces(m.MeshCore.meshChunk(p, opt), p);
  for (const [tag, pred, win] of [
    ['下部件西面', (q) => q.ax === 'x' && q.sg === -1 && q.pl === 8, [0, 8, 16, 8]],
    ['下部件顶整张', (q) => q.ax === 'y' && q.sg === 1 && q.pl === 5.5, [0, 0, 16, 16]],
    ['上部件顶', (q) => q.ax === 'y' && q.sg === 1 && q.pl === 6, [8, 0, 8, 16]],
    ['踏口立面', (q) => q.ax === 'x' && q.sg === -1 && q.pl === 8.5, [0, 0, 16, 8]],
    ['外侧面', (q) => q.ax === 'x' && q.sg === 1 && q.pl === 9 &&
        q.u0 === 5.5, [0, 0, 16, 8]],
    ['长侧北', (q) => q.ax === 'z' && q.sg === -1 && q.pl === 8 &&
        q.u0 === 8.5, [0, 0, 8, 8]],
    ['长侧南', (q) => q.ax === 'z' && q.sg === 1 && q.pl === 9 &&
        q.u0 === 8.5, [8, 0, 8, 8]],
  ]) {
    if (!c3WinEq(c3Find(fs, pred) ? c3Find(fs, pred).win : null, win)) {
      bad.push('楼梯90 ' + tag + ' 窗错(want ' + JSON.stringify(win) + ')');
    }
  }
  if (c3Find(fs, (q) => q.ax === 'y' && q.sg === -1 && q.pl === 5.5)) {
    bad.push('楼梯90 上部件底面被绘(应不绘)');
  }
  /* 栅栏孤柱悬空: 柱顶/底 [6,6,4,4], 柱四侧 [6,0,4,16] */
  p = mkPack(1);
  p.set(8, 5, 8, 97);
  fs = c3AtlasFaces(m.MeshCore.meshChunk(p, opt), p);
  for (const [tag, pred, win] of [
    ['柱顶', (q) => q.ax === 'y' && q.sg === 1 && q.pl === 6, [6, 6, 4, 4]],
    ['柱底', (q) => q.ax === 'y' && q.sg === -1 && q.pl === 5, [6, 6, 4, 4]],
    ['柱西', (q) => q.ax === 'x' && q.sg === -1 && q.pl === 8.375, [6, 0, 4, 16]],
    ['柱东', (q) => q.ax === 'x' && q.sg === 1 && q.pl === 8.625, [6, 0, 4, 16]],
    ['柱北', (q) => q.ax === 'z' && q.sg === -1 && q.pl === 8.375, [6, 0, 4, 16]],
    ['柱南', (q) => q.ax === 'z' && q.sg === 1 && q.pl === 8.625, [6, 0, 4, 16]],
  ]) {
    if (!c3WinEq(c3Find(fs, pred) ? c3Find(fs, pred).win : null, win)) {
      bad.push('栅栏 ' + tag + ' 窗错(want ' + JSON.stringify(win) + ')');
    }
  }
  assert.strictEqual(bad.length, 0, 'UV-D 像素窗违例(红因: 现码细件走整块全幅 UV): ' +
      bad.join('; ') + ' 实 ' + bad.length);
});

test('C3-6 取光(红): 格内面取自身格——半砖顶面(y+0.5)顶点光=自身格 sky/block; 格边界面照旧取面朝向邻格(守)', () => {
  const m = loadMeshCore();
  const p = mkPackL(1);
  p.set(8, 5, 8, 83);
  p.set(10, 5, 8, 3);
  p.setL(8, 5, 8, 9, 2); /* 细件自身格 */
  p.setL(8, 6, 8, 5, 7); /* 细件上方格(现码误取) */
  p.setL(10, 5, 8, 11, 1); /* 整块自身格 */
  p.setL(10, 6, 8, 13, 4); /* 整块上方格(边界面正取) */
  const r = m.MeshCore.meshChunk(p, {hashRand: HR_HALF, tntTiles: 4});
  const bad = [];
  const findTop = (rects, plane, x0) => {
    for (const q of rects) {
      if (q.ax === 'y' && q.sg === 1 && q.pl === plane && q.u0 === x0) return q;
    }
    return null;
  };
  /* 半砖顶面(格内面 y5.5): 顶点光=自身格(9/15, 2/15); 现码取上方格(5/15, 7/15)=红 */
  const slabRects = c3Rects(r.solid, p);
  const st = findTop(slabRects, 5.5, 8);
  if (!st) {
    bad.push('半砖顶面矩形未找到');
  } else {
    const i0 = st.i0;
    for (const arr of [[r.solid.sky, 9], [r.solid.block, 2]]) {
      const [chArr, want] = arr;
      for (let k = 0; k < 4; k++) {
        if (Math.abs(chArr[i0 + k] - want / 15) > 1e-9) {
          bad.push('半砖顶面顶点光 ' + (want === 9 ? 'sky' : 'block') + ' 得 ' +
              chArr[i0 + k] + '(want ' + want / 15 + ' 自身格; 现码取上方格)');
          break;
        }
      }
    }
  }
  /* 整块顶面(格边界面 y6): 照旧取上方格(13/15, 4/15) 守 */
  const cubeRects = c3Rects(r.solid, p);
  const ct = findTop(cubeRects, 6, 10);
  if (!ct) {
    bad.push('整块顶面矩形未找到');
  } else {
    const i0 = ct.i0;
    if (Math.abs(r.solid.sky[i0] - 13 / 15) > 1e-9) {
      bad.push('整块顶面 sky 守破: ' + r.solid.sky[i0] + '(want ' + 13 / 15 + ')');
    }
  }
  assert.strictEqual(bad.length, 0, '取光违例(红因: 现码细件面取上方格): ' + bad.join('; ') + ' 实 ' + bad.length);
});

test('C3-7 玻璃与流体面挨着细件(红): 玻璃面挨下半砖不被剔; 水侧面挨细件格照画', () => {
  const m = loadMeshCore();
  const bad = [];
  let p = mkPack(1);
  p.set(8, 5, 8, 18);
  p.set(9, 5, 8, 83);
  let r = m.MeshCore.meshChunk(p, OPT);
  if (!c3Rects(r.glass, p).some((q) => q.ax === 'x' && q.sg === 1 && q.pl === 9)) {
    bad.push('玻璃 +x 面挨半砖被剔(应保留)');
  }
  p = mkPack(1);
  p.set(8, 5, 8, 24);
  p.set(9, 5, 8, 83);
  r = m.MeshCore.meshChunk(p, OPT);
  if (!c3Rects(r.glass, p).some((q) => q.ax === 'x' && q.sg === 1 && q.pl === 9)) {
    bad.push('水侧面挨细件格被剔(应照画)');
  }
  assert.strictEqual(bad.length, 0, '玻璃/流体细件邻接违例(红因: 现码细件当实心邻格): ' +
      bad.join('; ') + ' 实 ' + bad.length);
});

test('C3-8 合批(红): 细件进图集通道其余三通道零增量; 无 atlas 注入回落实心立方通道(门既有降级口径)', () => {
  const m = loadMeshCore();
  const bad = [];
  const p = mkPack(1);
  p.set(8, 5, 8, 3);
  p.set(12, 5, 8, 83);
  let r = m.MeshCore.meshChunk(p, {hashRand: HR_HALF, tntTiles: 4, atlas: c3Atlas});
  if (c3Rects(r.solid, p).length !== 6) {
    bad.push('S 通道应恰石头 6 面, 得 ' + c3Rects(r.solid, p).length);
  }
  if (c3Rects(r.atlas, p).length !== 6) {
    bad.push('A 通道应恰悬空半砖 6 面, 得 ' + c3Rects(r.atlas, p).length);
  }
  if (r.glass !== null || r.tnt !== null) bad.push('G/T 应空');
  r = m.MeshCore.meshChunk(p, {hashRand: HR_HALF, tntTiles: 4});
  if (c3Rects(r.solid, p).length !== 12) {
    bad.push('无 atlas 回落应整块 12 面, 得 ' + c3Rects(r.solid, p).length);
  }
  assert.strictEqual(bad.length, 0, '合批违例(红因: 现码细件无图集通道): ' + bad.join('; ') + ' 实 ' + bad.length);
});

/* ============ T-FOR-12 段: B_RAIL_OLD 锈蚀轨道(R-11 + R-U12) ============
   贴地薄块(thin 0.08, solid:false)不走图集薄块的十字面片通道——轨道是
   平躺在地的面片(顶面 quad + 短侧壁), 取向(沿 x / 沿 z)不存档, 网格化时
   从前后邻轨派生(火把「取向从邻块现况派生」同款口径, F.3/R-U12)。
   装具: pack 手工构造 + 注入最小 atlas({cols,rows,tiles}), B_RAIL_OLD=100
   接线 T-U01=80(config 行与 tiles 归本票, A1 只供格; 二轮合并撞号让位
   98→100, T-16 白桦两件占 98/99)。 */
const RAIL_ATLAS = {cols: 16, rows: 16, tiles: {100: 80}};
const OPT_RAIL = {hashRand: HR_HALF, tntTiles: 4, atlas: RAIL_ATLAS};

function railTopQuads(m, r) {
  /* 收全部 +y 法线 quad 的顶点 y 与 UV(取向断言消费) */
  const out = [];
  const P = r.solid.positions;
  const N = r.solid.normals;
  const U = r.solid.uvs;
  for (let i = 0; i < N.length; i += 3) {
    if (N[i] === 0 && N[i + 1] === 1 && N[i + 2] === 0) {
      /* 法线按顶点步进(3 浮点/顶点): quad 索引 = floor(顶点序/4) =
         floor(i/12)(红方修测 2026-12-01: 原 i/3 是顶点游标, 当 quad 索引
         读串行 quad; 单轨场景永红, 双轨场景数值巧合假绿) */
      const q = Math.floor(i / 12);
      const ys = [0, 1, 2, 3].map((v) => P[q * 12 + v * 3 + 1]);
      out.push({ys, uv: [U[q * 8], U[q * 8 + 1], U[q * 8 + 2], U[q * 8 + 3],
        U[q * 8 + 4], U[q * 8 + 5], U[q * 8 + 6], U[q * 8 + 7]]});
    }
  }
  return out;
}

test('T-FOR-12 rail 平铺: 贴地 0.08 顶面 quad 在场(非十字面片), 高度=thin 0.08', () => {
  const m = loadMeshCore();
  const railBlk = m.BLOCKS[100] || {};
  assert.ok(railBlk.rail === true, 'config 行 B_RAIL_OLD=100 rail 旗标在册(R-11/F.3; 二轮合并撞号让位 98→100)');
  assert.strictEqual(railBlk.thin, 0.08, 'thin 0.08(F.3 贴地薄块)');
  const p = mkPack(1);
  p.set(5, 4, 5, 3); /* 石头地板 */
  p.set(5, 5, 5, 100); /* 轨道坐在地板上 */
  const r = m.MeshCore.meshChunk(p, OPT_RAIL);
  assert.ok(r.solid && r.solid.indices.length > 0, 'solid 通道有载荷');
  const tops = railTopQuads(m, r);
  const railTop = tops.filter((t) => t.ys.every((y) => Math.abs(y - 5.08) < 1e-6));
  assert.ok(railTop.length >= 1,
      '轨道顶面 quad @y=5.08 在场(十字面片通道无 +y 面, 回归即红): tops=' +
      tops.length);
});

test('T-FOR-12 rail 取向从邻块派生: 沿 x 邻轨与沿 z 邻轨的顶面 UV 相差 90 度', () => {
  const m = loadMeshCore();
  assert.ok(m.BLOCKS[100] && m.BLOCKS[100].rail === true, 'config 行在册(前置)');
  const mk = (nx, nz) => {
    const p = mkPack(1);
    p.set(5, 4, 5, 3);
    p.set(5, 5, 5, 100);
    p.set(5 + nx, 5, 5 + nz, 100); /* 前后邻轨定取向 */
    return m.MeshCore.meshChunk(p, OPT_RAIL);
  };
  const q = (r) => {
    const tops = railTopQuads(m, r);
    const t = tops.find((t) => t.ys.every((y) => Math.abs(y - 5.08) < 1e-6));
    assert.ok(t, 'rail 顶面在场');
    return t.uv.map((v) => Math.round(v * 256) / 256);
  };
  const ux = q(mk(1, 0)); /* 沿 x */
  const uz = q(mk(0, 1)); /* 沿 z */
  assert.notDeepStrictEqual(ux, uz,
      '取向派生: 邻轨轴向不同则顶面 UV 旋转(同 UV = 取向未派生)');
});
