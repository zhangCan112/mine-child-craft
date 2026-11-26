'use strict';
/* ============================================================
   DemoLodMeshCore — 应用层(demo ③ 远处简化: 降档网格纯核心, 零 THREE 零 DOM)
   一句话职责: 区块数据 → 同源粗块顶点裸数组的纯变换 — 水平 N×N 归并、
   竖向不归并逐层代表块(WA-3), 代表方块同源出面(图集源 → 图集通道整格
   铺满 / 纯色源 → faceColor × 世界锚定 tint / 水 → 玻璃通道透渲),
   外加两件降档输出自检: 纯色大墙几何扫描(闸3, W1-2 §3.4)与表 FORM
   结果规则自检(§3.5 门槛自测留痕面)。与 js/mesh-core.js 的 meshChunk
   同一量化口径(同 faceColor/同图集 UV 量化/同明暗哈希)。
   interface: demoLodMeshChunk(pack, opts{hashRand, atlas, n}) →
     {solid, glass, atlas}(裸数组形状同 mesh-core mkCh/mkTexCh, 空通道
     为 null; tnt 不产出) · demoLodWallScan(channels{solid,glass},
     opts{atlas, minH, minArea}) → 命中清单(「关态带贴图、开态成单色」
     的竖直连通面, 高 ≥ minH 且面积 ≥ minArea 且颜色对应图集源
     faceColor; 纯色源不命中 — 排除本就纯色的建筑件) ·
     demoLodFormCheck(pack, lodGeo, opts{atlas, n}) → {ok, violations[]
     [{rule,...}]}(F-1 地表高度 ∈ 粗格真实层集 / F-3 冠悬空 /
     竖向不归并跨高 < 3 格 — 表 FORM 结果规则)
   依赖(均经全局名, 调用期解析): config.js 的 CHUNK/BLOCKS/faceColor/
     FLUID(renderDiv 水面高度同式); 图集布局经 opts.atlas 注入
     (texture-atlas.js 的 layout, mesh-core 同惯例); hashRand 由调用方
     注入(voxel.js 世界坐标哈希, mesh-core 同惯例)
   可测性声明: 零 THREE·零 DOM·有单测(test/demo-lod-mesh-core.test.js;
     vm 装载序 config.js → voxel.js → texture-atlas.js →
     demo-lod-registry.js → 本文件)
   ============================================================ */
/* 契约: 视觉权威 W1-2 定稿 §3(同源粗块/表 FORM/表 TABOO 闸3)、§3.3
   同源采样四规则(前三条可单测); spec §2.3.3 无纯色大墙判据。
   同源口径锚(探针 .scratch/world-tuning-eng/probe-lod-values.cjs):
   图集 16×16; 叶 7→格 9 / 覆雪叶 74→格 53 / 雪块 54→格 32 / 雪覆草 55→
   {top:32,side:33,bottom:2} / 草 1→{top:0,side:1,bottom:2} / 木 5→
   {top:6,side:7,bottom:6}; tint = 0.92 + hashRand(wx*3+wz, y)*0.12
   (mesh-core.js:658 同式, 世界锚定 — 静止世界颜色不动, 无时变噪声)。
   uv 口径: 四角落格边界 =(tc)/cols(mesh-core.js:605 同式)的半开区间 —
   上界收 DEMO_LOD_UV_EPS 使四角落格号唯一(整格铺满不跨格 — §3.3 规则 2;
   网格化核心的精确边界在量化后落邻格是浮点边界固有面, 收敛量远小于
   半个纹素, 观感不可分)。顶层名一律 demo 前缀(不变量 I9, Z2 执法)。 */

/* uv 半开边界收敛量(<< 半个纹素 1/32; 只为落格号唯一, 非子格偏移) */
const DEMO_LOD_UV_EPS = 1e-9;

/* 六面朝向表(与 mesh-core 同表: dir 法线 · corners 四角, 三角化序
   0,1,2 / 2,1,3 法线恒朝外) */
const DEMO_LOD_FACES = [
  {dir: [-1, 0, 0], corners: [[0, 1, 0], [0, 0, 0], [0, 1, 1], [0, 0, 1]]},
  {dir: [1, 0, 0], corners: [[1, 1, 1], [1, 0, 1], [1, 1, 0], [1, 0, 0]]},
  {dir: [0, -1, 0], corners: [[1, 0, 1], [0, 0, 1], [1, 0, 0], [0, 0, 0]]},
  {dir: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [0, 1, 0], [1, 1, 0]]},
  {dir: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [1, 1, 0], [0, 1, 0]]},
  {dir: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]},
];

/* 面朝向 → UV(保证侧面文字不镜像; mesh-core 同式) */
function demoLodFaceUV(dir, cor) {
  let u;
  let v;
  if (dir[1] === 1) {
    u = cor[0]; v = 1 - cor[2];
  } else if (dir[1] === -1) {
    u = 1 - cor[0]; v = 1 - cor[2];
  } else if (dir[0] === 1) {
    u = 1 - cor[2]; v = cor[1];
  } else if (dir[0] === -1) {
    u = cor[2]; v = cor[1];
  } else if (dir[2] === 1) {
    u = cor[0]; v = cor[1];
  } else {
    u = 1 - cor[0]; v = cor[1];
  }
  return [u, v];
}

/* 图集条目 → 面朝向格号(mesh-core atlasTileOf 同式) */
function demoLodAtlasTileOf(entry, dir) {
  if (typeof entry === 'number') return entry;
  return dir[1] === 1 ? entry.top : (dir[1] === -1 ? entry.bottom : entry.side);
}

/* 通道裸数组(mesh-core mkCh/mkTexCh 同形) */
function demoLodMkCh() {
  return {positions: [], colors: [], normals: [], indices: [], sky: [], block: [], n: 0};
}
function demoLodMkTexCh() {
  return {positions: [], uvs: [], normals: [], indices: [], sky: [], block: [], n: 0};
}

/* ---------- 同源粗块出网格 ----------
   粗格 = 地面上 N×N 格(N = opts.n, 走查主配置 2); 同一粗格逐层取
   代表块(竖向不归并 — WA-3: 本仓世界高 48 内容水平成层, 高塔抬升是
   T13 病根), 代表块 = 该层粗格内计数最多的非空方块(平局取小 id;
   占比 < 1/2 的层视为空 — 台阶/池缘这类零星块不虚增面), 暴露面用
   代表方块自己的色源出每一个面: 图集源 → 该朝向图集格整格铺满粗面;
   纯色源 → faceColor × 世界锚定 tint(mesh-core.js:658 同式同哈希);
   水 → 玻璃通道透渲(水面高度 = 水量/9 同 mesh-core.js:498 式)。
   底面不绘(画面外省面; 竖向不归并不受影响)。粗面剔除 = 邻粗格代表块
   的不透明判定(mesh-core 同规则), 区块边界面采样 1 格边界圈。 */

function demoLodMeshChunk(pack, opts) {
  const n = (opts && opts.n) ? opts.n : 2;
  const hashRand = opts.hashRand;
  const atlas = (opts && opts.atlas) || null;
  const S = demoLodMkCh();
  const G = demoLodMkCh();
  const A = demoLodMkTexCh();
  const cells = pack.cells;
  const w = pack.w;
  const d = pack.d;
  const h = pack.h;
  const levels = pack.levels || null;
  const border = pack.border;
  const bx = pack.bx;
  const bz = pack.bz;
  const yMax = pack.yMax;
  const lget = (lx, y, lz) => {
    if (y < 0 || y >= h || lx < 0 || lz < 0 || lx >= w || lz >= d) return 0;
    return cells[(y * d + lz) * w + lx];
  };
  const lgetLv = (lx, y, lz) => {
    if (!levels || y < 0 || y >= h || lx < 0 || lz < 0 || lx >= w || lz >= d) return 0;
    return levels[(y * d + lz) * w + lx];
  };
  const lsky = (lx, y, lz) => {
    if (!pack.sky || y < 0 || y >= h || lx < 0 || lz < 0 || lx >= w || lz >= d) return 15;
    return pack.sky[(y * d + lz) * w + lx];
  };
  const lblk = (lx, y, lz) => {
    if (!pack.block || y < 0 || y >= h || lx < 0 || lz < 0 || lx >= w || lz >= d) return 0;
    return pack.block[(y * d + lz) * w + lx];
  };
  const nc = CHUNK / n; /* 每轴粗格数(16/N; N 整除 16 — 粗格边界与区块边界对齐) */
  /* 逐粗格逐层代表块(先全量算 reps 再出面 — 邻格剔除要读邻粗格) */
  const reps = []; /* reps[cx][cz][y] = {id, lx, lz}(id 0 = 空) */
  const trunks = []; /* WA-5/F-4: 树干(fell 旗标)原分辨率保留清单 {id, lx, y, lz} —
     1×1 干在 N×N 粗格占比恒 1/N² < 1/2, 进票选必被占比判空吞噬(树干整体消失,
     「树冠悬在树干上」走查判据正面暴露); 摘出不票选, 面循环后按原分辨率出面 */
  for (let CX = 0; CX < nc; CX++) {
    reps[CX] = [];
    for (let CZ = 0; CZ < nc; CZ++) {
      const lx0 = border + CX * n;
      const lz0 = border + CZ * n;
      const col = [];
      for (let y = 0; y <= yMax; y++) {
        const counts = {};
        let best = 0;
        let bestC = 0;
        let ax = lx0;
        let az = lz0;
        for (let dx = 0; dx < n; dx++) {
          for (let dz = 0; dz < n; dz++) {
            const id = lget(lx0 + dx, y, lz0 + dz);
            if (!id) continue;
            if (BLOCKS[id] && BLOCKS[id].fell) {
              trunks.push({id, lx: lx0 + dx, y, lz: lz0 + dz});
              continue; /* 树干不进票选(WA-5 原分辨率保留, F-4 1 格粗) */
            }
            counts[id] = (counts[id] || 0) + 1;
            /* 平局取小 id; 锚块 = 该 id 首现的块(row-major) */
            if (counts[id] > bestC || (counts[id] === bestC && id < best)) {
              best = id;
              bestC = counts[id];
              ax = lx0 + dx;
              az = lz0 + dz;
            }
          }
        }
        /* 占比 < 1/2 视为空(零星台阶/池缘不虚增面; 冠缘 2/4 保留 —
           表 FORM F-3「叶占比 ≥ 1/2 的粗格算叶」同口径) */
        col[y] = bestC * 2 >= n * n ? {id: best, lx: ax, lz: az} : {id: 0, lx: ax, lz: az};
      }
      reps[CX][CZ] = col;
    }
  }
  const isOpaque = (id) => {
    if (!id) return false;
    const b = BLOCKS[id];
    return !!(b && !b.glass && !b.thin && !b.pane);
  };
  for (let CX = 0; CX < nc; CX++) {
    for (let CZ = 0; CZ < nc; CZ++) {
      const lx0 = border + CX * n;
      const lz0 = border + CZ * n;
      const wx0 = bx + lx0;
      const wz0 = bz + lz0;
      for (let y = 0; y <= yMax; y++) {
        const rep = reps[CX][CZ][y];
        const id = rep.id;
        if (!id) continue;
        const b = BLOCKS[id];
        const ae = atlas ? atlas.tiles[id] : undefined;
        /* 通道路由(同源规则 1): 流体/玻璃源 → 玻璃通道(透渲), 图集源 →
           图集通道(整格铺满), 其余 → 实心通道(faceColor × 世界锚定 tint) */
        let chan;
        let isTex = false;
        if (b.fluid) chan = G;
        else if (ae) {
          chan = A;
          isTex = true;
        } else if (b.glass) chan = G;
        else chan = S;
        for (let f = 0; f < 6; f++) {
          if (f === 2) continue; /* 底面贴地/画面外: 不绘(省面) */
          const face = DEMO_LOD_FACES[f];
          const dir = face.dir;
          /* 邻粗格代表块剔除(区块边界采样 1 格边界圈) */
          let nId = 0;
          let nlx = rep.lx;
          let nlz = rep.lz;
          if (dir[1] === 1) {
            const up = (y + 1 <= yMax) ? reps[CX][CZ][y + 1] : null;
            nId = up ? up.id : 0;
            nlx = rep.lx; nlz = rep.lz;
          } else if (dir[0] !== 0) {
            const nCX = CX + dir[0];
            if (nCX >= 0 && nCX < nc) nId = reps[nCX][CZ][y].id;
            nlx = lx0 + (dir[0] > 0 ? n : -1);
            nlz = rep.lz;
          } else {
            const nCZ = CZ + dir[2];
            if (nCZ >= 0 && nCZ < nc) nId = reps[CX][nCZ][y].id;
            nlz = lz0 + (dir[2] > 0 ? n : -1);
            nlx = rep.lx;
          }
          if (isOpaque(nId)) continue;
          /* 顶点光取面朝向邻格(mesh-core 同口径; 边界圈越界回落天光) */
          const fSky = lsky(nlx, y + dir[1], nlz) / 15;
          const fBlk = lblk(nlx, y + dir[1], nlz) / 15;
          const isFluid = !!b.fluid;
          const sameAbove = (y + 1 <= yMax) ? reps[CX][CZ][y + 1].id === id : false;
          const lv = lgetLv(rep.lx, y, rep.lz);
          const hh = isFluid ?
            (sameAbove ? 1 : (lv === 8 ? 8 : 8 - lv) / FLUID.renderDiv) : 1;
          const col = faceColor(id, dir);
          /* tint 世界锚定: 取首顶点世界坐标验式(mesh-core.js:658 同式;
             玻璃/水不乘 tint — 透渲面同全细节口径) */
          const c0 = face.corners[0];
          const anchorWx = Math.floor(wx0 + c0[0] * n);
          const anchorWz = Math.floor(wz0 + c0[2] * n);
          const anchorY = (y + c0[1]) - 1;
          const tint = (b.glass || isFluid) ? 1 :
            0.92 + hashRand(anchorWx * 3 + anchorWz, anchorY) * 0.12;
          /* 图集格号按朝向取(mesh-core atlasTileOf 同式); uv 整格半开铺满 */
          const tile = isTex ? demoLodAtlasTileOf(ae, dir) : 0;
          const tc = tile % atlas.cols;
          const tr = Math.floor(tile / atlas.cols);
          for (let c = 0; c < 4; c++) {
            const cor = face.corners[c];
            chan.positions.push(wx0 + cor[0] * n, y + cor[1] * hh, wz0 + cor[2] * n);
            chan.normals.push(dir[0], dir[1], dir[2]);
            if (isTex) {
              /* 图集通道: 整格铺满粗面(uv 四角落格边界的半开区间) */
              const fuv = demoLodFaceUV(dir, cor);
              const uu = (tc + fuv[0]) / atlas.cols - (fuv[0] > 0 ? DEMO_LOD_UV_EPS : 0);
              const vv = (atlas.rows - 1 - tr + fuv[1]) / atlas.rows +
                (fuv[1] > 0 ? 0 : DEMO_LOD_UV_EPS);
              chan.uvs.push(uu, vv);
            } else {
              chan.colors.push(col[0] * tint, col[1] * tint, col[2] * tint);
            }
            chan.sky.push(fSky);
            chan.block.push(fBlk);
          }
          chan.indices.push(chan.n, chan.n + 1, chan.n + 2, chan.n + 2, chan.n + 1, chan.n + 3);
          chan.n += 4;
        }
      }
    }
  }
  /* ---------- 树干原分辨率出面(WA-5/F-4): 1×1 柱, 全细节同款通道/剔面/
     光照/tint(世界锚 = 格坐标, 与 mesh-core.js:658 逐块同式) — 面数很少
     (每干 ≤ 12 面), 观感「冠悬在树干上」的支点 ---------- */
  for (const tr of trunks) {
    const b = BLOCKS[tr.id];
    const ae = atlas ? atlas.tiles[tr.id] : undefined;
    const wx = bx + tr.lx;
    const wz = bz + tr.lz;
    for (let f = 0; f < 6; f++) {
      if (f === 2) continue; /* 底面: 全细节同款不绘 */
      const face = DEMO_LOD_FACES[f];
      const dir = face.dir;
      const nx = tr.lx + dir[0];
      const ny = tr.y + dir[1];
      const nz = tr.lz + dir[2];
      const nid = lget(nx, ny, nz);
      const nb = nid !== 0 ? BLOCKS[nid] : null;
      if (nb && !nb.glass && !nb.thin && !nb.pane) continue; /* 实心邻剔(全细节同式) */
      const fSky = lsky(nx, ny, nz) / 15;
      const fBlk = lblk(nx, ny, nz) / 15;
      const col = faceColor(tr.id, dir);
      const tint = 0.92 + hashRand(wx * 3 + wz, tr.y) * 0.12;
      for (let c = 0; c < 4; c++) {
        const cor = face.corners[c];
        A.positions.push(wx + cor[0], tr.y + cor[1], wz + cor[2]);
        A.normals.push(dir[0], dir[1], dir[2]);
        if (ae) {/* 图集通道整格(1×1 面 = 全细节同量化, uv 天然落格边界) */
          const tile = demoLodAtlasTileOf(ae, dir);
          const tc = tile % atlas.cols;
          const trRow = Math.floor(tile / atlas.cols);
          const fuv = demoLodFaceUV(dir, cor);
          const uu = (tc + fuv[0]) / atlas.cols - (fuv[0] > 0 ? DEMO_LOD_UV_EPS : 0);
          const vv = (atlas.rows - 1 - trRow + fuv[1]) / atlas.rows +
            (fuv[1] > 0 ? 0 : DEMO_LOD_UV_EPS);
          A.uvs.push(uu, vv);
        } else {
          A.colors.push(col[0] * tint, col[1] * tint, col[2] * tint);
        }
        A.sky.push(fSky);
        A.block.push(fBlk);
      }
      A.indices.push(A.n, A.n + 1, A.n + 2, A.n + 2, A.n + 1, A.n + 3);
      A.n += 4;
    }
  }
  return {
    solid: S.n > 0 ? S : null,
    glass: G.n > 0 ? G : null,
    atlas: A.n > 0 ? A : null,
  };
}

/* ---------- 闸3 几何自检: 纯色大墙扫描(W1-2 §3.4 工程口径) ----------
   「纯色大墙」= 同时满足四条的竖直连通面组: (a) 竖直; (b) 单色 — 同色
   精确相等(纯色通道无逐块 tint 才会同色); (c) 新增 — 颜色对应某图集源
   id 的 faceColor(本就纯色的建筑件排除); (d) 大 — 高 ≥ minH 且面积
   ≥ minArea(格², 槽 DEMO_LOD_WALL)。同色竖直面按共面边接邻做连通分量
   (方块墙离散本质: 相邻格平面的同色重叠面片也算同组 — 每格一面、
   面平面逐格进给, 只认同面会把整墙切碎), 逐分量判 (c)(d)。
   ---------- */

function demoLodWallScan(channels, opts) {
  const minH = opts.minH;
  const minArea = opts.minArea;
  const atlas = opts.atlas || null;
  const hits = [];
  /* 图集源 faceColor 色板(c 判据的对照面): id 有图集格才算图集源 */
  const palette = [];
  if (atlas) {
    const dirs = [[0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]];
    for (const idKey of Object.keys(atlas.tiles)) {
      const id = +idKey;
      if (atlas.tiles[idKey] == null) continue;
      for (const dir of dirs) {
        const fc = faceColor(id, dir);
        palette.push(fc);
      }
    }
  }
  const colorKey = (ch, i) => {
    const r = ch.colors[i * 3];
    const g = ch.colors[i * 3 + 1];
    const b = ch.colors[i * 3 + 2];
    return r.toFixed(6) + ',' + g.toFixed(6) + ',' + b.toFixed(6);
  };
  for (const ch of [channels.solid, channels.glass]) {
    if (!ch || !ch.n) continue;
    const quads = [];
    for (let i = 0; i < ch.n; i += 4) {
      const ny = ch.normals[i * 3 + 1];
      if (ny !== 0) continue; /* 只看竖直面 */
      const p = (k) => [ch.positions[k * 3], ch.positions[k * 3 + 1], ch.positions[k * 3 + 2]];
      const v0 = p(i);
      const v1 = p(i + 1);
      const v2 = p(i + 2);
      const v3 = p(i + 3);
      const us = [];
      const vs = [];
      const axis = Math.abs(ch.normals[i * 3]) > 0.5 ? 0 : 2; /* 法线轴 */
      for (const v of [v0, v1, v2, v3]) {
        if (axis === 0) {
          us.push(v[2]);
          vs.push(v[1]);
        } else {
          us.push(v[0]);
          vs.push(v[1]);
        }
      }
      const plane = (axis === 0) ? v0[0] : v0[2];
      quads.push({
        u0: Math.min(...us), u1: Math.max(...us),
        v0: Math.min(...vs), v1: Math.max(...vs),
        plane: plane.toFixed(6),
        color: colorKey(ch, i),
        area: (Math.max(...us) - Math.min(...us)) * (Math.max(...vs) - Math.min(...vs)),
      });
    }
    /* 同色 + 同面 + 边接邻 → 连通分量(并查集) */
    const parent = quads.map((q, i) => i);
    const find = (x) => {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    };
    const EPS = 1e-6;
    const touch = (a, b) => {
      const uOverlap = Math.min(a.u1, b.u1) - Math.max(a.u0, b.u0);
      const vOverlap = Math.min(a.v1, b.v1) - Math.max(a.v0, b.v0);
      const samePlane = a.plane === b.plane;
      /* 共面接邻(u/v 共享边) */
      const uShare = samePlane && uOverlap > EPS &&
        (Math.abs(a.v1 - b.v0) < EPS || Math.abs(b.v1 - a.v0) < EPS);
      const vShare = samePlane && vOverlap > EPS &&
        (Math.abs(a.u1 - b.u0) < EPS || Math.abs(b.u1 - a.u0) < EPS);
      if (uShare || vShare) return true;
      /* 平行相邻格平面连通(方块墙离散本质: 每格一面、面平面逐格进给 —
         并排窄条是同一面墙, 不连通会切碎面积判据); 同色前置已过 */
      const dp = Math.abs(Number(a.plane) - Number(b.plane));
      return Math.abs(dp - 1) < EPS && uOverlap > EPS && vOverlap > EPS;
    };
    for (let i = 0; i < quads.length; i++) {
      for (let j = i + 1; j < quads.length; j++) {
        if (quads[i].color !== quads[j].color) continue;
        if (!touch(quads[i], quads[j])) continue;
        const ri = find(i);
        const rj = find(j);
        if (ri !== rj) parent[ri] = rj;
      }
    }
    const groups = {};
    for (let i = 0; i < quads.length; i++) {
      const r = find(i);
      if (!groups[r]) {
        const rgb = quads[i].color.split(',');
        groups[r] = {h: 0, v0: Infinity, v1: -Infinity, area: 0,
          color: [+rgb[0], +rgb[1], +rgb[2]]};
      }
      const g = groups[r];
      g.v0 = Math.min(g.v0, quads[i].v0);
      g.v1 = Math.max(g.v1, quads[i].v1);
      g.area += quads[i].area;
    }
    for (const r of Object.keys(groups)) {
      const g = groups[r];
      g.h = g.v1 - g.v0;
      if (g.h < minH || g.area < minArea) continue;
      const isAtlasColor = palette.some((fc) =>
        Math.abs(fc[0] - g.color[0]) < 1e-6 &&
        Math.abs(fc[1] - g.color[1]) < 1e-6 &&
        Math.abs(fc[2] - g.color[2]) < 1e-6);
      if (!isAtlasColor) continue; /* 纯色源本就纯色: 不算降档新增(c 判据) */
      hits.push({h: g.h, area: g.area, color: g.color});
    }
  }
  return hits;
}

/* ---------- 表 FORM 结果规则自检(W1-2 §3.5 门槛自测留痕面) ----------
   F-1: 图集/实心通道的顶面高度 ∈ 其粗格内真实存在过的层顶集(不插值、
   不整体抬高; 水面在玻璃通道, 不在此判); F-3: 叶面(叶族 id 的图集格)
   最低点 ≥ 输入冠底层 − 1(冠悬空容差 1 格 — T13 拉地/高塔必红);
   span(竖向不归并): 任何竖直面跨高 < 3 格;
   F-0(拼缝): 边界粗格(CX/CZ = 0 或 nc−1)的顶面高度 ∈ 真实层顶集 ± 1 格
   (相邻区块共享边台阶 ≤ 1 格 — 一全一简两侧各自贴近真值即互差 ≤ 2·1,
   降档实现取真实层值时与邻区块差即真实地形差, 不裂缝);
   F-6(建筑轮廓, opts.buildingTiles = 格号集): 建筑格号面的输出粗格 ∈
   输入该格号块的粗格集(位移 0, 满足 F-6「挪动 ≤ 1 粗格」);
   F-3-width(冠幅): 输出叶面粗格 ⊆ 输入叶占比 ≥ 1/2 的粗格集
   (F-3「冠幅变化 ≤ 1 粗格」的可自检强判据: 降档不外扩冠幅, 半票粗格
   允许消失)。返回 {ok, violations[{rule, ...}]}。 */

function demoLodFormCheck(pack, lodGeo, opts) {
  const n = (opts && opts.n) ? opts.n : 2;
  const atlas = (opts && opts.atlas) || null;
  const buildingTiles = (opts && opts.buildingTiles) || null;
  const violations = [];
  const border = pack.border;
  const bx = pack.bx;
  const bz = pack.bz;
  const w = pack.w;
  const d = pack.d;
  const h = pack.h;
  const lget = (lx, y, lz) => {
    if (y < 0 || y >= h || lx < 0 || lz < 0 || lx >= w || lz >= d) return 0;
    return pack.cells[(y * d + lz) * w + lx];
  };
  const nc = CHUNK / n;
  const yMax = pack.yMax;
  /* 粗格真实层顶集 + 冠底层 + 输入侧建筑/叶粗格账(F-6/F-3width 对照面)
     (叶族 = BLOCKS[id].need — 叶 7/覆雪叶 74 数据驱动, 不写死 id) */
  const realTops = {};
  let canopyBottom = Infinity;
  const leafTiles = {};
  if (atlas) {
    for (let id = 1; id < 256; id++) {
      if (BLOCKS[id] && BLOCKS[id].need && atlas.tiles[id] != null &&
          typeof atlas.tiles[id] === 'number') {
        leafTiles[atlas.tiles[id]] = true;
      }
    }
  }
  const inBuildingCells = {}; /* 格号 → {粗格键: true}(输入侧建筑账) */
  const inLeafCells = {}; /* 输入叶占比 ≥ 1/2 的粗格键账(F-3width L_in) */
  for (let CX = 0; CX < nc; CX++) {
    for (let CZ = 0; CZ < nc; CZ++) {
      const tops = {};
      let leafCount = 0;
      for (let y = 0; y <= yMax; y++) {
        let any = false;
        for (let dx = 0; dx < n; dx++) {
          for (let dz = 0; dz < n; dz++) {
            const id = lget(border + CX * n + dx, y, border + CZ * n + dz);
            if (!id) continue;
            any = true;
            if (BLOCKS[id] && BLOCKS[id].need && y < canopyBottom) canopyBottom = y;
            if (BLOCKS[id] && BLOCKS[id].need) leafCount++;
            if (buildingTiles && atlas && atlas.tiles[id] != null &&
                buildingTiles[atlas.tiles[id]] != null) {
              const tk = atlas.tiles[id];
              const key = typeof tk === 'number' ? tk : null;
              if (key != null) {
                inBuildingCells[key] = inBuildingCells[key] || {};
                inBuildingCells[key][CX + ',' + CZ] = true;
              }
            }
          }
        }
        if (any) tops[y + 1] = true;
      }
      realTops[CX + ',' + CZ] = tops;
      if (leafCount * 2 >= n * n) inLeafCells[CX + ',' + CZ] = true;
    }
  }
  const nearTops = (tops, y) => !!(tops[y] || tops[y - 1] || tops[y + 1]);
  /* 粗格 1 邻域判(Chebyshev ≤ 1 — F-3/F-6「≤ 1 粗格」条款的归属容差:
     粗块竖直边界面画在粗格边线上, 最小角归属可落到邻格) */
  const nearCells = (book, ck) => {
    if (!book) return false;
    const parts = ck.split(',');
    const cx = +parts[0]; const cz = +parts[1];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (book[(cx + dx) + ',' + (cz + dz)]) return true;
      }
    }
    return false;
  };
  /* 面四角 → 格号(uv min/max 取格界 — 单点区间 floor 在格边界归属漂移) */
  const uvTileFaceGrid = (uvs, at) => {
    if (!at) return -1;
    const umin = Math.min(...uvs.map((t) => t[0]));
    const vmax = Math.max(...uvs.map((t) => t[1]));
    const tc = Math.max(0, Math.min(at.cols - 1, Math.round(umin * at.cols)));
    const tr = Math.max(0, Math.min(at.rows - 1,
        at.rows - Math.round(vmax * at.rows)));
    return tr * at.cols + tc;
  };
  for (const chanKey of ['atlas', 'solid']) {
    const ch = lodGeo[chanKey];
    if (!ch || !ch.n) continue;
    for (let i = 0; i < ch.n; i += 4) {
      const p = (k) => [ch.positions[k * 3], ch.positions[k * 3 + 1], ch.positions[k * 3 + 2]];
      const vs = [p(i), p(i + 1), p(i + 2), p(i + 3)];
      const ny = ch.normals[i * 3 + 1];
      const px = Math.min(vs[0][0], vs[1][0], vs[2][0], vs[3][0]);
      const pz = Math.min(vs[0][2], vs[1][2], vs[2][2], vs[3][2]);
      const cx = Math.max(0, Math.min(nc - 1, Math.floor((px - bx - border) / n)));
      const cz = Math.max(0, Math.min(nc - 1, Math.floor((pz - bz - border) / n)));
      const ck = cx + ',' + cz;
      if (ny === 1) {
        /* F-1: 顶面高度 ∈ 该粗格真实层顶集(粗格归属取四角最小角 —
           顶面首角带 cor 1 的面内偏移, 最小角才是粗格原点) */
        const tops = realTops[ck];
        const y = vs[0][1];
        if (!tops || !tops[y]) {
          violations.push({rule: 'F-1', k: ck, y: y});
        }
        /* F-0(拼缝): 边界粗格顶面 ∈ 真实层顶集 ± 1 格(共享边台阶 ≤ 1) */
        if ((cx === 0 || cz === 0 || cx === nc - 1 || cz === nc - 1) &&
            tops && !nearTops(tops, y)) {
          violations.push({rule: 'F-0', k: ck, y: y});
        }
      } else if (ny === 0) {
        /* 竖向不归并疫苗: 跨高 < 3 格(T13 裙边高塔; 规则名 span, 不占 FORM 编号) */
        const ys = vs.map((v) => v[1]);
        const span = Math.max(...ys) - Math.min(...ys);
        if (span >= 3) violations.push({rule: 'span', k: ck, span: span});
      }
      if (chanKey === 'atlas' && ch.uvs) {
        const uv = [0, 1, 2, 3].map((c) => [ch.uvs[(i + c) * 2], ch.uvs[(i + c) * 2 + 1]]);
        const tile = uvTileFaceGrid(uv, atlas);
        /* F-3: 叶面最低点 ≥ 冠底层 − 1(冠悬空) */
        if (canopyBottom < Infinity && leafTiles[tile]) {
          const minY = Math.min(...vs.map((v) => v[1]));
          if (minY < canopyBottom - 1) {
            violations.push({rule: 'F-3', minY: minY, canopyBottom: canopyBottom});
          }
        }
        /* F-3-width(冠幅): 输出叶面粗格 ∈ 输入叶占比 ≥ 1/2 粗格集的
           1 邻域(Chebyshev ≤ 1 — F-3「冠幅变化 ≤ 1 粗格」字面; 粗块竖直
           边界面画在粗格边线上, 四角最小角会归到邻格, 邻格即外扩 1 粗格
           = 允许; 真外扩 2 粗格仍红) */
        if (leafTiles[tile] && !inLeafCells[ck] && !nearCells(inLeafCells, ck)) {
          violations.push({rule: 'F-3-width', k: ck, tile: tile});
        }
        /* F-6(建筑轮廓): 输出建筑格号面粗格 ∈ 输入该格号块粗格集的
           1 邻域(挪动 ≤ 1 粗格字面; 边界面归属歧义同上) */
        if (buildingTiles && buildingTiles[tile] != null) {
          const book = inBuildingCells[tile];
          if ((!book || (!book[ck] && !nearCells(book, ck)))) {
            violations.push({rule: 'F-6', k: ck, tile: tile});
          }
        }
      }
    }
  }
  return {ok: violations.length === 0, violations: violations};
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {demoLodMeshChunk, demoLodWallScan, demoLodFormCheck};
}
