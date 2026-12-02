'use strict';
/* demo ① 几何纯核心单测 (js/demo-ratio-mesh-core.js) — node --test (零依赖)
   运行: node --test test/demo-ratio-mesh-core.test.js
   票 T-W2a W2a-04(arch-tw2a-demo-ratio.md §3.3 / §4.6 / §12.1「几何」行)。
   契约(本测试即规格): DemoRatioMesh{quads, boxes, crosses, pane} —
   quads(list, ctx) 基本原语: list = [{x, y, z, dir, rect:[ofX,ofY,ofZ,sx,sy,sz],
     tile, win:[u0,v0,u1,v1], cell}](锚点宿主格 + 面朝向 + 格内矩形 + 瓦片像素窗,
     rect 在面法线轴上跨度为 0; win 为瓦片内 0..1 窗口; cell = 取光格);
   boxes(list, ctx): [{x, y, z, tile, box:[x0,y0,z0,x1,y1,z1]}] 宿主格内 0..1 分数
     坐标, 六面, 贴边界面邻格不透明则剔、格内部面保留; 贴边界面取邻格光、
     格内部面取本格光(§3.3 表); 位置 = toWorld(格原点 + 分数坐标, k);
   crosses(list, ctx): [{x, y, z, tile}] 十字片四张面(两条对角线 × 正反面),
     照抄 pushCorner pushCross(js/mesh-core.js:213): 对角线端点 (0.1,0,0.1)→
     (0.9,1,0.9) 米、每面整张瓦片 UV、四张面同一个光(宿主格自身光);
   pane(x, y, z, links): 只产出面片清单(纯数据)喂 quads; 照抄 pushPane 玻璃分支:
     中柱厚 0.125 米居中(0.4375..0.5625), links.n/e/s/w 为真则该向臂伸到格缘,
     顶底边不画, 不剔。
   ctx = {k, light(x,y,z)→{sky,block}(0..15), opaque(x,y,z)→bool, cols, rows};
   返回 makeTexGeo 认的形状 {positions, normals, uvs, sky, block, indices}。
   对拍(k=1): crosses/pane 与 MeshCore.meshChunk 同格产出逐顶点相同 —
   「照抄」的证明(装具与 test/mesh-core.test.js 同款: config + mesh-core 共享
   词法环境, pack 手工构造, 假 atlas {cols:16, rows:16, tiles})。
   红相: 文件缺席 = MODULE_NOT_FOUND(装具炸); 转绿后逐条变异自证。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const TILE_PLANKS = 8;
const TILE_COBBLE = 4;
const TILE_FAKE_GRASS = 5;
const TILE_FAKE_PANE = 7;

function loadDemoMesh() {
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'demo-ratio-registry.js', 'demo-ratio-core.js',
    'demo-ratio-mesh-core.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext(`
    globalThis.__v = {
      mesh: DemoRatioMesh,
      toWorld: DemoRatioCore.toWorld,
      consts: JSON.parse(JSON.stringify(DEMO_RATIO_CONST)),
    };
  `, ctx);
  return ctx.__v;
}

function loadEngineMesh() {
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'shape-core.js', 'mesh-core.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext('globalThis.__m = {MeshCore, B_GLASS_PANE};', ctx);
  return ctx.__m;
}

/* 与 mesh-core.test.js 同款 pack 构造(border=1 → 18×18, y 全高) */
function mkPackL() {
  const w = 18;
  const d = 18;
  const p = {
    cells: new Uint8Array(w * d * 48), w, d, h: 48, border: 1,
    bx: 99, bz: 99, yMax: 0,
    sky: new Uint8Array(w * d * 48),
    block: new Uint8Array(w * d * 48),
    set(lx, y, lz, id) {
      this.cells[(y * this.d + lz) * this.w + lx] = id;
      if (id !== 0 && y > this.yMax) this.yMax = y;
    },
    setL(lx, y, lz, s, b) {
      this.sky[(y * this.d + lz) * this.w + lx] = s;
      this.block[(y * this.d + lz) * this.w + lx] = b;
    },
  };
  return p;
}
const HR_ZERO = () => 0;
const ENGINE_OPT = {hashRand: HR_ZERO, tntTiles: 4,
  /* atlas.tiles 契约: 键=方块 id → 值=瓦号(装具原稿 {[5]:5,[7]:7} 方向反了 —
     对拍喂的方块是 40 草丛/68 玻璃板, 瓦号取 TILE_FAKE_* 与 demo 侧 tile 值一致) */
  atlas: {cols: 16, rows: 16, tiles: {40: TILE_FAKE_GRASS, 68: TILE_FAKE_PANE}}};

/* 数值逐点比对(1e-9): vm 域数组 JSON 往返摊平后逐元素比(§7.1 铁律 #1) */
function arrClose(got, want, label) {
  assert.strictEqual(got.length, want.length, label + ' 长度(引擎 ' + want.length + ' vs demo ' + got.length + ')');
  const bad = [];
  for (let i = 0; i < want.length; i++) {
    if (Math.abs(got[i] - want[i]) > 1e-9) bad.push(i + ':' + got[i] + '!=' + want[i]);
  }
  assert.strictEqual(bad.slice(0, 8).length, 0, label + ' 逐元素相同(首 8 处不符)');
}

/* ---------- quads 基本原语 ---------- */

test('W2a-04 quads: 单面片 4 顶点 6 索引, 绕序与 mesh-core 同(n,n+1,n+2,n+2,n+1,n+3)', () => {
  const v = loadDemoMesh();
  const ctx = {k: 1, light: () => ({sky: 15, block: 0}), opaque: () => false, cols: 16, rows: 16};
  const g = JSON.parse(JSON.stringify(v.mesh.quads([
    {x: 64, y: 26, z: 81, dir: 'up', rect: [0, 1, 0, 1, 0, 1], tile: TILE_PLANKS,
      win: [0, 0, 1, 1], cell: [64, 26, 81]},
  ], ctx)));
  assert.strictEqual(g.positions.length, 12, '4 顶点');
  assert.strictEqual(g.indices.length, 6, '6 索引');
  assert.deepStrictEqual([...g.indices], [0, 1, 2, 2, 1, 3], '绕序 = pushCross/pushPane 同款');
  /* 位置 = 锚点格原点 + rect 端点(k=1 恒等): y = 27(面在格顶), x/z 走 0..1 */
  const xs = g.positions.filter((_, i) => i % 3 === 0);
  const ys = g.positions.filter((_, i) => i % 3 === 1);
  assert.deepStrictEqual([...new Set(ys.map((n) => n.toFixed(6)))], ['27.000000'], 'up 面贴格顶(y=27)');
  assert.ok(Math.min(...xs) === 64 && Math.max(...xs) === 65, 'x 跨宿主格全宽');
  /* normals 按朝向 */
  assert.deepStrictEqual([...g.normals], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 'up 面法线 +y');
});

test('W2a-04 quads: win 像素窗映射进瓦片 UV, 跨细格的面片一张瓦片可铺满(v1.1 订正面)', () => {
  const v = loadDemoMesh();
  const ctx = {k: 2, light: () => ({sky: 15, block: 0}), opaque: () => false, cols: 16, rows: 16};
  /* 一张 1 米见方的面片跨 2×2 细格(win 全幅), 位置走 toWorld */
  const g = JSON.parse(JSON.stringify(v.mesh.quads([
    {x: 64, y: 26, z: 81, dir: 'west', rect: [0.4375, 0, 0, 0, 1, 1], tile: TILE_FAKE_PANE,
      win: [0, 0, 1, 1], cell: [64, 26, 81]},
  ], ctx)));
  const uvPairs = [];
  for (let i = 0; i < g.uvs.length; i += 2) uvPairs.push([g.uvs[i], g.uvs[i + 1]]);
  /* 瓦片 7(x=7 列, r=0 行): atlas u = (c+tu)/16 ∈ [7/16, 8/16], atlas v = (15−0+tv)/16 */
  const us = uvPairs.map((p) => p[0]).sort((a, b) => a - b);
  assert.ok(Math.abs(us[0] - 7 / 16) < 1e-9 && Math.abs(us[3] - 8 / 16) < 1e-9,
      'win 全幅 → u 恰跨一整瓦(7/16..8/16)');
  /* 位置 = toWorld(64 + 0.4375, 26 + {0,1}, 81 + {0,1}, 2): x′=112.875 */
  const xs = g.positions.filter((_, i) => i % 3 === 0);
  for (const x of xs) assert.ok(Math.abs(x - 112.875) < 1e-9, 'west 大面 x′=112.875(toWorld(64.4375,2)), 实得 ' + x);
  const zs = g.positions.filter((_, i) => i % 3 === 2);
  assert.ok(Math.abs(Math.min(...zs) - 114) < 1e-9 && Math.abs(Math.max(...zs) - 116) < 1e-9,
      '1 米面跨两排细格 z′114..116(=2z−48, 一张瓦片跨细格边界 — boxes 做不到的形状)');
});

/* ---------- boxes: 下半砖顶点快照 + 取光 + 内部面 ---------- */

function slabGeo(v, ctxOverrides) {
  const calls = [];
  const ctx = Object.assign({
    k: 1,
    light: (x, y, z) => {
      calls.push(x + ',' + y + ',' + z);
      /* 本格光 12/3, 一切邻格光 8/1 — 可分辨取的是谁 */
      return (x === 62 && y === 25 && z === 80) ? {sky: 12, block: 3} : {sky: 8, block: 1};
    },
    opaque: (x, y, z) => (y === 24 && x === 62 && z === 80), /* 仅正下方不透明(地面) */
    cols: 16, rows: 16,
  }, ctxOverrides || {});
  const g = v.mesh.boxes([
    {x: 62, y: 25, z: 80, tile: TILE_PLANKS, box: [0, 0, 0, 1, 0.5, 1]},
  ], ctx);
  return {g: JSON.parse(JSON.stringify(g)), calls};
}

test('W2a-04 boxes 下半砖: 底面贴地被剔 → 5 面 20 顶点; 索引绕序同 mesh-core', () => {
  const v = loadDemoMesh();
  const {g} = slabGeo(v);
  assert.strictEqual(g.positions.length, 60, '5 面 × 4 顶点 = 60 分量(底面被剔; positions 是扁平分量数组, 每顶点 3)');
  assert.strictEqual(g.indices.length, 30, '5 面 × 6 索引');
  for (let i = 0; i < g.indices.length; i += 6) {
    assert.deepStrictEqual(g.indices.slice(i, i + 6), [g.indices[i], g.indices[i] + 1, g.indices[i] + 2,
      g.indices[i] + 2, g.indices[i] + 1, g.indices[i] + 3], '每面绕序 n,n+1,n+2,n+2,n+1,n+3');
  }
  /* 高度: 全部顶点 y ∈ [25, 25.5](下半砖) */
  for (let i = 1; i < g.positions.length; i += 3) {
    assert.ok(g.positions[i] >= 25 && g.positions[i] <= 25.5, '下半砖顶点 y 落 [25,25.5]');
  }
});

test('W2a-04 boxes 取光: 贴边界面取邻格, 格内部面(踏面)取本格; 四顶点同光(平光)', () => {
  const v = loadDemoMesh();
  const {g, calls} = slabGeo(v);
  /* sky/block 每顶点 = 等级/15; 侧邻格 8/1 → 8/15; 本格 12/3 → 12/15 */
  const bySky = {};
  for (let i = 0; i < g.sky.length; i++) {
    const kk = Math.round(g.sky[i] * 15) + '/' + Math.round(g.block[i] * 15);
    bySky[kk] = (bySky[kk] || 0) + 1;
  }
  assert.deepStrictEqual(bySky, {'8/1': 16, '12/3': 4},
      '贴边界面 4 侧 × 4 顶点吃邻格 8/1; 踏面(格内部面)吃本格 12/3 × 4');
  assert.ok(calls.some((c) => c === '62,25,80'), '取光桩被以本格坐标调用');
  assert.ok(calls.some((c) => c !== '62,25,80'), '取光桩被以邻格坐标调用(贴边界面)');
});

test('W2a-04 boxes 侧面 UV: v 落瓦片下半条(比例窗, 像素方正不拉伸)', () => {
  const v = loadDemoMesh();
  const {g} = slabGeo(v);
  /* 瓦片 8(行 0, 列 8): 侧面窗 = 下半幅 → 瓦片内 v(自底) ∈ [0,0.5]
     (MC 纹理 v 自底; 行 0 atlas v = (15+vt)/16, vt = atlas_v×16 − 15 无 wrap) */
  for (let i = 0; i < g.uvs.length; i += 2) {
    const vt = g.uvs[i + 1] * 16 - 15; /* 瓦片内 v 自底(行 0) */
    const tu = (g.uvs[i] * 16) % 1;
    if (Math.abs(g.normals[i / 2 * 3 + 1]) < 0.5) {/* 竖直面(侧面) */
      assert.ok(vt >= -1e-6 && vt <= 0.5 + 1e-6,
          '侧面瓦片内 v(自底)落下半幅(vt=' + vt.toFixed(4) + ', 窗占方块下半 → 瓦片下半)');
      assert.ok(tu >= 0 && tu <= 1, 'u 全幅');
    }
  }
});

test('W2a-04 boxes 楼梯两盒: 下盒 5 面 + 上盒 6 面(内嵌底面保留) = 11 面 44 顶点', () => {
  const v = loadDemoMesh();
  const ctx = {k: 1, light: () => ({sky: 15, block: 0}), opaque: (x, y, z) => (y === 24),
    cols: 16, rows: 16};
  /* 高台阶朝北(−z 为北): 上部件占北半边 [0,0.5,0,1,1,0.5] */
  const g = JSON.parse(JSON.stringify(v.mesh.boxes([
    {x: 61, y: 25, z: 66, tile: TILE_COBBLE, box: [0, 0, 0, 1, 0.5, 1]},
    {x: 61, y: 25, z: 66, tile: TILE_COBBLE, box: [0, 0.5, 0, 1, 1, 0.5]},
  ], ctx)));
  assert.strictEqual(g.positions.length / 3, 44, '11 面 × 4 顶点 = 132 分量(下盒 5 + 上盒 6; 每顶点 3 分量)');
});

/* ---------- crosses(k=2): 四张面 16 顶点, 端点 0.1/0.9 米, 高 1 米 ---------- */

test('W2a-04 crosses(k=2): 恰四张面 16 顶点; 端点 (0.1,0.1)-(0.9,0.9) 米高 1 米; 整瓦 UV; 同光', () => {
  const v = loadDemoMesh();
  const ctx = {k: 2, light: (x, y, z) => (x === 66 && y === 25 && z === 71 ?
    {sky: 13, block: 2} : {sky: 4, block: 9}), opaque: () => false, cols: 16, rows: 16};
  const g = JSON.parse(JSON.stringify(v.mesh.crosses([
    {x: 66, y: 25, z: 71, tile: TILE_FAKE_GRASS},
  ], ctx)));
  assert.strictEqual(g.positions.length, 48, '恰 16 顶点(4 面 × 4)');
  assert.strictEqual(g.indices.length, 24, '4 面 × 6 索引');
  /* 端点: 世界极值 = toWorld(66.1,25,71.1) 与 toWorld(66.9,26,71.9) */
  const lo = v.toWorld([66.1, 25, 71.1], 2);
  const hi = v.toWorld([66.9, 26, 71.9], 2);
  for (let a = 0; a < 3; a++) {
    const vals = g.positions.filter((_, i) => i % 3 === a);
    assert.ok(Math.abs(Math.min(...vals) - lo[a]) < 1e-9, '对角线端点低角 = toWorld(+0.1) 第' + a + '分量');
    assert.ok(Math.abs(Math.max(...vals) - hi[a]) < 1e-9, '对角线端点高角 = toWorld(+0.9, +1) 第' + a + '分量');
  }
  /* 高恰 1 米: y 跨度 = toWorld(26)−toWorld(25) = 2 细格(不是 0.5 米的 1 细格) */
  const ys = g.positions.filter((_, i) => i % 3 === 1);
  assert.ok(Math.abs((Math.max(...ys) - Math.min(...ys)) - 2) < 1e-9, '十字片高 1 米 = 2 细格');
  /* 每面整瓦 UV: 4 个 uv 角点恰 (u0/v0/u1/v1) 组合 */
  const us = [...new Set(g.uvs.filter((_, i) => i % 2 === 0).map((n) => n.toFixed(9)))];
  const vs = [...new Set(g.uvs.filter((_, i) => i % 2 === 1).map((n) => n.toFixed(9)))];
  assert.strictEqual(us.length, 2, 'u 恰两端(整瓦)');
  assert.strictEqual(vs.length, 2, 'v 恰两端(整瓦)');
  /* 四张面同一个光 = 宿主格自身光 13/2 */
  for (let i = 0; i < g.sky.length; i++) {
    assert.ok(Math.abs(g.sky[i] - 13 / 15) < 1e-9 && Math.abs(g.block[i] - 2 / 15) < 1e-9,
        '十字片光 = 宿主格自身(13/2), 不取邻格');
  }
});

/* ---------- pane(k=2): 恰四张面, 大面 win 全幅, 0.4375 米 / 厚 0.125 米 ---------- */

test('W2a-04 pane(k=2, links n+s): 恰四张面; 两大面距格面 0.4375 米, 厚 0.125 米, win 全幅', () => {
  const v = loadDemoMesh();
  const ctx = {k: 2, light: () => ({sky: 15, block: 0}), opaque: () => false, cols: 16, rows: 16};
  const quadsList = v.mesh.pane(64, 26, 81, {n: true, e: false, s: true, w: false});
  const list = JSON.parse(JSON.stringify(quadsList));
  assert.ok(Array.isArray(list), 'pane 产出面片清单(纯数据)');
  const g = JSON.parse(JSON.stringify(v.mesh.quads(list, ctx)));
  assert.strictEqual(g.positions.length, 48, '恰四张面(16 顶点)');
  /* 大面 ±x: x′ = 112.875 与 113.125(各距屋内/屋外面 0.4375 米); 厚 0.125 米 = 0.25 细格 */
  const xs = g.positions.filter((_, i) => i % 3 === 0);
  const xlo = Math.min(...xs);
  const xhi = Math.max(...xs);
  assert.ok(Math.abs(xlo - 112.875) < 1e-9, '大面内缘 x′=112.875(距屋内面 0.4375 米)');
  assert.ok(Math.abs(xhi - 113.125) < 1e-9, '大面外缘 x′=113.125(距屋外面 0.4375 米)');
  assert.ok(Math.abs((xhi - xlo) - 0.25) < 1e-9, '厚 0.125 米 = 0.25 细格');
  /* n+s 连接 → 大面横跨全格: z′ 114..116, y′ 28..30 */
  const zs = g.positions.filter((_, i) => i % 3 === 2);
  assert.ok(Math.abs(Math.min(...zs) - 114) < 1e-9 && Math.abs(Math.max(...zs) - 116) < 1e-9,
      '连接臂伸到格缘 → 大面 z′ 跨 114..116(1 米)');
  const ys = g.positions.filter((_, i) => i % 3 === 1);
  assert.ok(Math.abs(Math.min(...ys) - 28) < 1e-9 && Math.abs(Math.max(...ys) - 30) < 1e-9,
      '大面 y′ 28..30(1 米高)');
  /* 两个大面的像素窗全幅: ±x 面的 uv 恰两值且跨整瓦 */
  const faceWin = (sign) => {
    const set = new Set();
    for (let vtx = 0; vtx < g.normals.length / 3; vtx++) {
      const nx = g.normals[vtx * 3];
      if (Math.sign(nx) === sign) set.add(g.uvs[vtx * 2].toFixed(9));
    }
    return set;
  };
  assert.strictEqual(faceWin(-1).size, 2, '西大面 u 恰两端(win [0,0,1,1])');
  assert.strictEqual(faceWin(1).size, 2, '东大面 u 恰两端');
});

/* ---------- 对拍(k=1): crosses / pane 与 MeshCore.meshChunk 逐顶点相同 ---------- */

test('W2a-04 对拍 k=1: crosses 与引擎 pushCross 同格产出逐顶点相同(照抄的证明)', () => {
  const eng = loadEngineMesh();
  const v = loadDemoMesh();
  const p = mkPackL();
  p.set(3, 5, 3, 40); /* 草丛: 十字片(thin 0.35) */
  p.setL(3, 5, 3, 13, 2);
  const r = eng.MeshCore.meshChunk(p, ENGINE_OPT);
  assert.ok(r.atlas, '引擎图集通道在(草丛入集)');
  /* demo: 同格同假 atlas 瓦(tiles[40]=5), k=1 → toWorld 恒等 */
  const ctx = {k: 1, light: (x, y, z) => ({sky: 13, block: 2}), opaque: () => false,
    cols: 16, rows: 16};
  const g = JSON.parse(JSON.stringify(v.mesh.crosses([{x: 102, y: 5, z: 102, tile: TILE_FAKE_GRASS}], ctx)));
  arrClose(g.positions, [...r.atlas.positions], 'positions');
  arrClose(g.uvs, [...r.atlas.uvs], 'uvs');
  arrClose(g.normals, [...r.atlas.normals], 'normals');
  arrClose(g.sky, [...r.atlas.sky], 'sky');
  arrClose(g.block, [...r.atlas.block], 'block');
  assert.deepStrictEqual([...g.indices], [...r.atlas.indices], 'indices 逐字节');
});

test('W2a-04 对拍 k=1: pane 与引擎 pushPane 玻璃分支同格产出逐顶点相同(孤板与三连带)', () => {
  const eng = loadEngineMesh();
  const v = loadDemoMesh();
  const ctx = {k: 1, light: (x, y, z) => ({sky: 15, block: 0}), opaque: () => false,
    cols: 16, rows: 16};
  /* 态一: 孤板(四向不连) — 通道里只有这一块, 全通道精确比对 */
  const p0 = mkPackL();
  p0.set(3, 5, 3, eng.B_GLASS_PANE);
  p0.setL(3, 5, 3, 15, 0);
  const r0 = eng.MeshCore.meshChunk(p0, ENGINE_OPT);
  const g0 = JSON.parse(JSON.stringify(v.mesh.quads(
      v.mesh.pane(102, 5, 102, {n: false, e: false, s: false, w: false}), ctx)));
  arrClose(g0.positions, [...r0.atlas.positions], '孤板 positions');
  arrClose(g0.uvs, [...r0.atlas.uvs], '孤板 uvs');
  arrClose(g0.normals, [...r0.atlas.normals], '孤板 normals');
  assert.deepStrictEqual([...g0.indices], [...r0.atlas.indices], '孤板 indices 逐字节');
  /* 态二: 三连带(北-中-南, 窗在墙里的形态) — 引擎按 lz 升序逐格画
     (mesh-core L485: lx 外层, lz 中层), demo 同序拼接三块 pane 并重基索引 */
  const p1 = mkPackL();
  p1.set(3, 5, 2, eng.B_GLASS_PANE);
  p1.set(3, 5, 3, eng.B_GLASS_PANE);
  p1.set(3, 5, 4, eng.B_GLASS_PANE);
  p1.setL(3, 5, 2, 15, 0);
  p1.setL(3, 5, 3, 15, 0);
  p1.setL(3, 5, 4, 15, 0);
  const r1 = eng.MeshCore.meshChunk(p1, ENGINE_OPT);
  const pos = [];
  const uvs = [];
  const nrm = [];
  const idx = [];
  const cells = [
    {z: 101, links: {n: false, e: false, s: true, w: false}},
    {z: 102, links: {n: true, e: false, s: true, w: false}},
    {z: 103, links: {n: true, e: false, s: false, w: false}},
  ];
  for (let ci = 0; ci < cells.length; ci++) {
    const part = JSON.parse(JSON.stringify(v.mesh.quads(
        v.mesh.pane(102, 5, cells[ci].z, cells[ci].links), ctx)));
    const base = ci * 16;
    for (const n of part.indices) idx.push(n + base);
    pos.push(...part.positions);
    uvs.push(...part.uvs);
    nrm.push(...part.normals);
  }
  arrClose(pos, [...r1.atlas.positions], '三连 positions');
  arrClose(uvs, [...r1.atlas.uvs], '三连 uvs');
  arrClose(nrm, [...r1.atlas.normals], '三连 normals');
  assert.deepStrictEqual(idx, [...r1.atlas.indices], '三连 indices(重基后逐字节)');
});
