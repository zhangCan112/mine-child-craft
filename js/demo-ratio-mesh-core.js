'use strict';
/* ============================================================
   DemoRatioMesh — 应用层(demo ① 三档比例: 网格面片纯核心)
   一句话职责: 一个基本原语 quads 加三个薄壳 boxes/crosses/pane, 把
     demo 私有细件与档三亚格现状件变换成 makeTexGeo 认的顶点裸数组
     (positions/normals/uvs/sky/block/indices) — 剔面/取光/像素窗/索引
     绕序照抄引擎 js/mesh-core.js 手法, 世界坐标换算只经
     DemoRatioCore.toWorld(接缝唯一, 本文件无第二份换算式)。
   interface: DemoRatioMesh.quads(list, ctx) 基本原语(list 项 = 锚点宿主格
     + 面朝向 dir + 格内矩形 rect:[ofX,ofY,ofZ,sx,sy,sz] + 瓦片像素窗
     win:[u0,v0,u1,v1] 0..1 + 取光格 cell; rect 在面法线轴上跨度为 0) ·
     DemoRatioMesh.boxes(list, ctx) 盒六面(box 宿主格内 0..1 分数坐标,
     贴边界面邻格 opaque 则剔、贴边界面取邻格光、格内部面取本格光,
     侧面像素窗 = 盒 y 分数直映瓦片 v — 比例窗不拉伸) ·
     DemoRatioMesh.crosses(list, ctx) 十字片四张面(pushCross 照抄,
     对角线 0.1..0.9 米高 1 米, 整瓦 UV, 宿主格自身光) ·
     DemoRatioMesh.pane(x, y, z, links) → 面片清单纯数据(pushPane 玻璃
     分支照抄: 中柱厚 0.125 米居中, links.n/e/s/w 为真则该向臂伸到格缘,
     顶底边不画不剔; 喂 quads 出几何)
   依赖(均经全局名, 调用期解析): DemoRatioCore.toWorld(js/demo-ratio-core.js;
     装载序 core 先于本文件)。ctx = {k, light(x,y,z)→{sky,block}(0..15),
     opaque(x,y,z)→bool, cols, rows} 由装配层注入(方案 §3.3), k=1 恒等、
     k=2 细格 — 光格坐标一律由调用方按自家光场口径给(本核心不换算取光格)。
   可测性声明: 零 THREE·零 DOM·有单测(test/demo-ratio-mesh-core.test.js,
     对拍 k=1 与引擎 MeshCore.meshChunk 同格产出逐顶点相同)
   ============================================================ */

const DemoRatioMesh = (() => {
  /* 六朝向表: 与引擎 FACES 逐条同构(角点序即三角化序, 法线恒朝外);
     axis = 法线轴序号, 供 boxes 贴边界判定(面在该轴上触 0 缘或 1 缘)。 */
  const FACES = [
    {axis: 0, dir: [-1, 0, 0], corners: [[0, 1, 0], [0, 0, 0], [0, 1, 1], [0, 0, 1]]},
    {axis: 0, dir: [1, 0, 0], corners: [[1, 1, 1], [1, 0, 1], [1, 1, 0], [1, 0, 0]]},
    {axis: 1, dir: [0, -1, 0], corners: [[1, 0, 1], [0, 0, 1], [1, 0, 0], [0, 0, 0]]},
    {axis: 1, dir: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [0, 1, 0], [1, 1, 0]]},
    {axis: 2, dir: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [1, 1, 0], [0, 1, 0]]},
    {axis: 2, dir: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]},
  ];
  const DIRS = {
    west: FACES[0], east: FACES[1], down: FACES[2],
    up: FACES[3], north: FACES[4], south: FACES[5],
  };

  /* 面朝向 → UV(与引擎 faceUV 同构: 保证侧面文字不镜像) */
  function faceUV(dir, cor) {
    let u; let v;
    if (dir[1] === 1) { // 顶
      u = cor[0]; v = 1 - cor[2];
    } else if (dir[1] === -1) { // 底
      u = 1 - cor[0]; v = 1 - cor[2];
    } else if (dir[0] === 1) { // 东
      u = 1 - cor[2]; v = cor[1];
    } else if (dir[0] === -1) { // 西
      u = cor[2]; v = cor[1];
    } else if (dir[2] === 1) { // 南
      u = cor[0]; v = cor[1];
    } else { // 北
      u = 1 - cor[0]; v = cor[1];
    }
    return [u, v];
  }

  const mkGeo = () => ({positions: [], uvs: [], normals: [], indices: [], sky: [], block: [], n: 0});
  const closeFace = (g) => {
    g.indices.push(g.n, g.n + 1, g.n + 2, g.n + 2, g.n + 1, g.n + 3);
    g.n += 4;
  };
  /* 瓦片像素窗 → 图集 UV(pushPane quad 同式): win 是瓦片内 0..1 窗口 */
  const winUV = (uv, win, base, du, dv) => [
    base.u0 + (win[0] + uv[0] * (win[2] - win[0])) * du,
    base.v0 + (win[1] + uv[1] * (win[3] - win[1])) * dv,
  ];
  const tileBase = (tile, cols, rows) => ({
    u0: (tile % cols) / cols,
    v0: (rows - 1 - Math.floor(tile / cols)) / rows,
    du: 1 / cols,
    dv: 1 / rows,
  });

  /* 基本原语: 一张面片 = 锚点宿主格 + 面朝向 + 格内矩形 + 瓦片像素窗 +
     取光格(细格坐标, 薄壳或装配层算好写进来); 位置 = toWorld(锚点格原点 +
     of + cor⊙sc, k); 四顶点同光(平光); 绕序 n,n+1,n+2,n+2,n+1,n+3。 */
  function quads(list, ctx) {
    const g = mkGeo();
    for (const item of list) {
      const face = DIRS[item.dir];
      const base = tileBase(item.tile, ctx.cols, ctx.rows);
      const lv = ctx.light(item.cell[0], item.cell[1], item.cell[2]);
      for (let c = 0; c < 4; c++) {
        const cor = face.corners[c];
        const w = DemoRatioCore.toWorld([
          item.x + item.rect[0] + cor[0] * item.rect[3],
          item.y + item.rect[1] + cor[1] * item.rect[4],
          item.z + item.rect[2] + cor[2] * item.rect[5],
        ], ctx.k);
        g.positions.push(w[0], w[1], w[2]);
        g.normals.push(face.dir[0], face.dir[1], face.dir[2]);
        const uv = winUV(faceUV(face.dir, cor), item.win, base, base.du, base.dv);
        g.uvs.push(uv[0], uv[1]);
        g.sky.push(lv.sky / 15);
        g.block.push(lv.block / 15);
      }
      closeFace(g);
    }
    return g;
  }

  /* 薄壳一: 盒子(档二细件; 档三盒状亚格件也走它)。六面:
     剔面 — 贴格边界的面, 邻格 opaque 真则剔(半砖底面贴地/窗台背面贴墙);
     取光 — 贴边界面取邻格, 格内部面取本格(§3.3 表);
     UV — faceUV 标准映射, 侧面 v 窗 = 盒 y 分数直映瓦片(比例窗像素方正)。 */
  function boxes(list, ctx) {
    const g = mkGeo();
    for (const item of list) {
      const bb = item.box; /* [x0,y0,z0,x1,y1,z1] 宿主格内 0..1 分数坐标 */
      const base = tileBase(item.tile, ctx.cols, ctx.rows);
      for (let f = 0; f < 6; f++) {
        const face = FACES[f];
        const ax = face.axis;
        const onEdge = face.dir[ax] > 0 ? bb[ax + 3] === 1 : bb[ax] === 0;
        const nx = item.x + face.dir[0];
        const ny = item.y + face.dir[1];
        const nz = item.z + face.dir[2];
        if (onEdge && ctx.opaque(nx, ny, nz)) continue; // 剔面: 贴边界且邻格不透明
        const cell = onEdge ? [nx, ny, nz] : [item.x, item.y, item.z];
        const lv = ctx.light(cell[0], cell[1], cell[2]);
        /* 侧面(竖直面)比例窗: 盒 y 分数直映瓦片 v(win=[0,y0,1,y1]);
           水平面整瓦。u 全幅。 */
        const win = face.dir[1] === 0 ? [0, bb[1], 1, bb[4]] : [0, 0, 1, 1];
        for (let c = 0; c < 4; c++) {
          const cor = face.corners[c];
          const w = DemoRatioCore.toWorld([
            item.x + (cor[0] ? bb[3] : bb[0]),
            item.y + (cor[1] ? bb[4] : bb[1]),
            item.z + (cor[2] ? bb[5] : bb[2]),
          ], ctx.k);
          g.positions.push(w[0], w[1], w[2]);
          g.normals.push(face.dir[0], face.dir[1], face.dir[2]);
          const uv = winUV(faceUV(face.dir, cor), win, base, base.du, base.dv);
          g.uvs.push(uv[0], uv[1]);
          g.sky.push(lv.sky / 15);
          g.block.push(lv.block / 15);
        }
        closeFace(g);
      }
    }
    return g;
  }

  /* 薄壳二: 十字片(pushCross 照抄): 两条对角线 × 正反面 = 四张面,
     对角线端点宿主格 (0.1,0.1)-(0.9,0.9) 米、高 1 米; 每面整张瓦片 UV,
     反向面角点镜像(UV 随之镜像, 背面图案不反); 四张面同一光 = 宿主格
     自身光; 不剔(引擎十字片不剔)。 */
  const CROSS_PLANES = (() => {
    const s = 0.7071; // 对角面法线水平分量(1/√2)
    return [
      {p: [[0.1, 0, 0.1], [0.9, 0, 0.9], [0.1, 1, 0.1], [0.9, 1, 0.9]], n: [-s, 0, s], mirror: false},
      {p: [[0.9, 0, 0.9], [0.1, 0, 0.1], [0.9, 1, 0.9], [0.1, 1, 0.1]], n: [s, 0, -s], mirror: true},
      {p: [[0.9, 0, 0.1], [0.1, 0, 0.9], [0.9, 1, 0.1], [0.1, 1, 0.9]], n: [-s, 0, -s], mirror: false},
      {p: [[0.1, 0, 0.9], [0.9, 0, 0.1], [0.1, 1, 0.9], [0.9, 1, 0.1]], n: [s, 0, s], mirror: true},
    ];
  })();
  function crosses(list, ctx) {
    const g = mkGeo();
    for (const item of list) {
      const base = tileBase(item.tile, ctx.cols, ctx.rows);
      const u0 = base.u0;
      const u1 = (item.tile % ctx.cols + 1) / ctx.cols;
      const r = Math.floor(item.tile / ctx.cols);
      const v0 = (ctx.rows - 1 - r) / ctx.rows;
      const v1 = (ctx.rows - r) / ctx.rows;
      const lv = ctx.light(item.x, item.y, item.z); // 宿主格自身光
      for (const pl of CROSS_PLANES) {
        const us = pl.mirror ? [u1, u0, u1, u0] : [u0, u1, u0, u1];
        for (let i = 0; i < 4; i++) {
          const w = DemoRatioCore.toWorld([
            item.x + pl.p[i][0], item.y + pl.p[i][1], item.z + pl.p[i][2],
          ], ctx.k);
          g.positions.push(w[0], w[1], w[2]);
          g.normals.push(pl.n[0], pl.n[1], pl.n[2]);
          g.uvs.push(us[i], i < 2 ? v0 : v1);
          g.sky.push(lv.sky / 15);
          g.block.push(lv.block / 15);
        }
        closeFace(g);
      }
    }
    return g;
  }

  /* 薄壳三: 玻璃板(pushPane 玻璃分支照抄, 只产面片清单纯数据):
     中柱厚 0.125 米居中(0.4375..0.5625), links.n/e/s/w 为真则该向臂伸到
     格缘; 顶底边不画, 不剔; 面序 = 引擎 pushPane 北/南/西/东。
     窗玻璃瓦(真值锚: 引擎 B_GLASS_PANE=68 经图集映射 tiles[68]→瓦 7,
     对拍装具同值 — 装配层图集映射一致时 UV 与引擎逐顶点同)。 */
  const PANE_TILE = 7;
  function pane(x, y, z, links) {
    const T = 0.125; const a = 0.5 - T / 2; const c1 = 0.5 + T / 2; // 中柱厚 2px(MC 口径)
    const xL = links.w ? 0 : a; const xR = links.e ? 1 : c1;
    const zT = links.n ? 0 : a; const zB = links.s ? 1 : c1;
    const mk = (dir, rect, win, cell) => ({x, y, z, dir, rect, tile: PANE_TILE, win, cell});
    const ns = [xL, 0, a, xR - xL, 1, T]; // 南北向大面矩形(厚在 z)
    const ew = [a, 0, zT, T, 1, zB - zT]; // 东西向大面矩形(厚在 x)
    return [
      mk('north', ns, [xL, 0, xR, 1], [x, y, z - 1]), // 北向大面(z=a)
      mk('south', ns, [xL, 0, xR, 1], [x, y, z + 1]), // 南向大面
      mk('west', ew, [zT, 0, zB, 1], [x - 1, y, z]), // 西向大面(x=a)
      mk('east', ew, [zT, 0, zB, 1], [x + 1, y, z]), // 东向大面
    ];
  }

  return {quads, boxes, crosses, pane};
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {DemoRatioMesh};
}
