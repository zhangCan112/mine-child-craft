'use strict';
/* ============================================================
   网格化核心 (MeshCore) — 引擎层纯核心 (术语见 GLOSSARY.md)
   ------------------------------------------------------------
   区块数据 → 顶点裸数组 的纯变换: 全细节四通道(实心/玻璃/TNT贴图/
   方块图集 texture-atlas; 图集内薄块走十字面片、床走薄块扁盒 pushBedBox、
   火把走专用小盒 pushTorch
   (MC 同款, mc-torch-model-research §1/§2)、pane 旗标走竖直薄板
   pushPane — 门/玻璃板, docs/door-window-design.md §5)、篝火走多部件
   pushCampfireParts+CF_PARTS 部件表(campfire 旗标两态 81/82, UI 定稿 §4.1
   v1.10 起部件表接线; ADR 0020 静态驻 chunk 批)、锈蚀轨道走平铺面片
   pushRail(rail 旗标 B_RAIL_OLD=100, T-FOR-12 R-U12——顶面 quad+短侧壁入实心通道,
   实心通道挂 uvs 平行槽按 quad 对齐, 取向从前后邻轨现况派生零存档)。
   格内细件(T-W6a C3, 拆解件 §2.2/§2.3/§6.3): isDetail 行走 SHAPE_POLICY
   partsOf 视觉部件逐盒推面(细件分支自面 R1 整面覆盖剔除+取光分流+像素
   窗, 见 pushDetailBox 段注), 其余行路径逐位不动。
   零 THREE · 零 DOM ·
   加载零副作用 →
   Node 可直接加载单测; 同一份代码在主线程(world.js 兜底路径)与
   Worker(js/mesh-worker.js, http 服务下的主路径)里运行。
   依赖(均经全局名, 调用期解析): config.js 的 BLOCKS/CHUNK/faceColor;
   shape-core.js 的 ShapeCore(装载期 mkPolicy(BLOCKS) 装配一次为
   SHAPE_POLICY, 与 world.js CASCADE_POLICY/LIGHT_POLICY 同款缝制;
   加载序 config → shape-core → mesh-core, 浏览器/vm/Worker 三域同构)。
   交叠注记(DB-R6, 拆解件 §15.4): tw5 的 meshChunkLod 两处同式剔面判词
   合入后须一并换 SHAPE_POLICY.occludesUnitFace(本卡红测未锁 LOD)。
   图集布局经 opts.atlas 注入(texture-atlas.js 的 layout, 与 tntTiles
   同惯例): 未注入时入集方块回落纯色通道, 存量调用方零侵入。
   hashRand 由调用方注入(与 combat-core 同惯例: 纯核心零全局可变依赖,
   且 Worker 不加载体素模型 — 世界数据随消息传递, 不共享)。
   输入 pack = voxel.js packChunkData 的输出:
   { cells:Uint8Array(w*d*h), sky, block, w, d, h, border, bx, bz, yMax }
   (bx/bz 为 pack 原点的世界坐标; border=1 时含邻块边界圈供跨区块剔面;
   网格顶点坐标一律用世界坐标 — 与渲染/物理同一坐标系)。
   顶点光(D3, docs/mc-daylight-torch-design.md §4.1): 四通道每顶点产出
   sky/block 两个标量(值=等级/15) — 普通面与 pane 竖直薄板取面朝向邻格光
   (关门是 opaque 挡光格、自身格恒 0, 取自身格会整扇黑——2026-10-27 修),
   十字片/薄块取自身格(火把自亮);
   无光照载荷的旧 pack 回落全亮(sky 15 · block 0), 存量调用方零侵入。
   ============================================================ */

const MeshCore = (() => {
  /* 形状策略装配一次(装载期): 细件身份/视觉部件/整面遮挡/栅栏连接的
     唯一权威在 js/shape-core.js(ADR 0028 D2), 此处只装配不复制 */
  const SHAPE_POLICY = ShapeCore.mkPolicy(BLOCKS);

  /* 六面朝向表: dir 法线 · corners 四角(0/1 单位立方, 三角化序 0,1,2, 2,1,3 法线恒朝外) */
  const FACES = [
    {dir: [-1, 0, 0], corners: [[0, 1, 0], [0, 0, 0], [0, 1, 1], [0, 0, 1]]},
    {dir: [1, 0, 0], corners: [[1, 1, 1], [1, 0, 1], [1, 1, 0], [1, 0, 0]]},
    {dir: [0, -1, 0], corners: [[1, 0, 1], [0, 0, 1], [1, 0, 0], [0, 0, 0]]},
    {dir: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [0, 1, 0], [1, 1, 0]]},
    {dir: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [1, 1, 0], [0, 1, 0]]},
    {dir: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]},
  ];

  /* 面朝向 → UV (保证侧面文字不镜像; 从 world.js 原样迁入) */
  function faceUV(dir, cor) {
    let u; let v;
    if (dir[1] === 1) { // 顶
      u = cor[0]; v = 1-cor[2];
    } else if (dir[1] === -1) { // 底
      u = 1-cor[0]; v = 1-cor[2];
    } else if (dir[0] === 1) { // 东
      u = 1-cor[2]; v = cor[1];
    } else if (dir[0] === -1) { // 西
      u = cor[2]; v = cor[1];
    } else if (dir[2] === 1) { // 南
      u = cor[0]; v = cor[1];
    } else { // 北
      u = 1-cor[0]; v = cor[1];
    }
    return [u, v];
  }

  const mkCh = () => ({positions: [], colors: [], normals: [], indices: [], sky: [], block: [], n: 0});
  const mkTexCh = () => ({positions: [], uvs: [], normals: [], indices: [], sky: [], block: [], n: 0});
  /* 实心通道 uvs 平行槽(轨道 UV 在册的对齐代价, T-FOR-12): uvs 是 quad 对齐
     契约——每 quad 8 槽按 push 序占位, 未用面补零。只有实心通道 S 挂 uvs
     (轨道顶面随顶点在册, R-U12), 玻璃 G 不挂; 补零经 uvPad 守卫, 无 uvs
     通道(G)零开销 */
  const uvPad = (t) => {
    if (!t.uvs) return;
    t.uvs.push(0, 0, 0, 0, 0, 0, 0, 0);
  };

  /* 贴地薄块(引线/压力板/床): 不参与面剔除, 始终绘制一个扁盒子(跳过底面)。
     顶点光取自身格(设计稿 §4.1: 薄块无"面朝向邻格"概念, 光值=所在格)。
     逐面取 faceColor(昼夜 D3 兑现 D6 惰性 top 字段, §7.1): 床顶面=红毯 /
     侧=床架; 存量薄块(引线等)只有 all → 颜色零变化 */
  function pushThin(t, x, y, z, id, h, tint, lvSky, lvBlk) {
    for (let f=0; f<6; f++) {
      if (f===2) continue;
      const face = FACES[f];
      const col = faceColor(id, face.dir);
      for (let c=0; c<4; c++) {
        const cor = face.corners[c];
        t.positions.push(x+cor[0], y+cor[1]*h, z+cor[2]);
        t.normals.push(face.dir[0], face.dir[1], face.dir[2]);
        t.colors.push(col[0]*tint, col[1]*tint, col[2]*tint);
        t.sky.push(lvSky);
        t.block.push(lvBlk);
      }
      t.indices.push(t.n, t.n+1, t.n+2, t.n+2, t.n+1, t.n+3);
      t.n += 4;
      uvPad(t); // uvs quad 对齐(实心通道轨道 UV 契约, 其余通道 no-op)
    }
  }

  /* 锈蚀轨道平铺面片(T-FOR-12 R-U12, U 稿 F.3): thin 贴地薄块的轨道专属
     路径——轨道平躺在地, 不走十字面片(pushCross 竖立交叉片, 无 +y 顶面);
     几何 = 顶面 quad @y+0.08 + 四向短侧壁, 跳底面(贴地不可见, pushThin/
     pushBedBox 同款)。取向(沿 x / 沿 z)不存档: 由调用点从前后邻轨现况
     派生(火把 lean 现算同构), 顶面 UV 按取向转四分之一圈——同格同邻必同
     UV(确定性重放红线), 取向经 UV 可观测。走实心通道: 锈轨不透明(顶点色
     供现有 blockMat), atlas 只供顶面/侧壁取格算 UV(uvs 槽 quad 对齐)。
     顶点光取自身格(薄块口径 §4.1, pushThin 一致)。 */
  function pushRail(t, x, y, z, id, h, tint, ae, atlas, lvSky, lvBlk, alongX) {
    const tile = atlasTileOf(ae, FACES[3].dir);
    const u0 = (tile % atlas.cols) / atlas.cols;
    const v0 = (atlas.rows - 1 - Math.floor(tile / atlas.cols)) / atlas.rows;
    const du = 1 / atlas.cols; const dv = 1 / atlas.rows;
    const rot = alongX ? (u, v) => [u, v] : (u, v) => [1 - v, u];
    for (let f=0; f<6; f++) {
      if (f===2) continue;
      const face = FACES[f];
      const isTop = f === 3;
      const col = faceColor(id, face.dir);
      for (let c=0; c<4; c++) {
        const cor = face.corners[c];
        t.positions.push(x+cor[0], y+cor[1]*h, z+cor[2]);
        t.normals.push(face.dir[0], face.dir[1], face.dir[2]);
        t.colors.push(col[0]*tint, col[1]*tint, col[2]*tint);
        const fuv = faceUV(face.dir, cor);
        if (isTop) {
          const r = rot(fuv[0], fuv[1]);
          t.uvs.push(u0 + r[0]*du, v0 + r[1]*dv);
        } else {
          /* 侧壁高 h: u 全幅 · v 取格底 h 段(顶面整格换算同口径) */
          t.uvs.push(u0 + fuv[0]*du, v0 + fuv[1]*h*dv);
        }
        t.sky.push(lvSky);
        t.block.push(lvBlk);
      }
      t.indices.push(t.n, t.n+1, t.n+2, t.n+2, t.n+1, t.n+3);
      t.n += 4;
    }
  }

  /* 床(薄块扁盒 + 图集, 2026-10-28 床观感票; 两格床改版 2026-10-29): 几何同
     pushThin(扁盒跳底面), 贴图走图集通道——顶面整张床顶格 / 侧面采床侧格
     顶部 h 段(毯沿+木框, MC 床侧面 [0,0,16,9] 比例窗同口径; v = v0+(1−(1−f)·h)·dv,
     f=面内高度分数: 面顶沿取 tile 行 0, 底沿取行 h·16)。顶点光取自身格
     (§4.1 薄块口径, 与 pushThin 一致); 不乘 tint(图集通道无 colors, 噪点自带)。
     rot=顶面四分之一圈数(仅床头消费): 枕画在 canvas 顶行(北端), 床头四邻扫
     到床尾后由调用方传「枕背对床尾」的圈数——取向不存档(确定性重放红线),
     世界状态派生; 0=北(缺省, 老档 lone 床头)/1=东/2=南/3=西。 */
  function pushBedBox(t, x, y, z, h, ae, atlas, lvSky, lvBlk, rot) {
    const topTile = atlasTileOf(ae, FACES[3].dir);
    const tu0 = (topTile % atlas.cols) / atlas.cols;
    const tv0 = (atlas.rows - 1 - Math.floor(topTile / atlas.cols)) / atlas.rows;
    const sideTile = atlasTileOf(ae, FACES[0].dir);
    const su0 = (sideTile % atlas.cols) / atlas.cols;
    const sv0 = (atlas.rows - 1 - Math.floor(sideTile / atlas.cols)) / atlas.rows;
    const du = 1 / atlas.cols; const dv = 1 / atlas.rows;
    const rotTop = (u, v) => rot === 1 ? [1 - v, u] : rot === 2 ? [1 - u, 1 - v] :
      rot === 3 ? [v, 1 - u] : [u, v];
    for (let f=0; f<6; f++) {
      if (f===2) continue; // 底面贴地不可见, 不绘(pushThin 同款)
      const face = FACES[f];
      const isTop = f === 3;
      for (let c=0; c<4; c++) {
        const cor = face.corners[c];
        t.positions.push(x+cor[0], y+cor[1]*h, z+cor[2]);
        t.normals.push(face.dir[0], face.dir[1], face.dir[2]);
        const fuv = faceUV(face.dir, cor);
        if (isTop) {
          const r = rotTop(fuv[0], fuv[1]);
          t.uvs.push(tu0 + r[0]*du, tv0 + r[1]*dv);
        } else {
          t.uvs.push(su0 + fuv[0]*du, sv0 + (1 - (1 - fuv[1])*h)*dv);
        }
        t.sky.push(lvSky);
        t.block.push(lvBlk);
      }
      t.indices.push(t.n, t.n+1, t.n+2, t.n+2, t.n+1, t.n+3);
      t.n += 4;
    }
  }

  /* 篝火多部件几何(篝火 T-C13-R2; UI 定稿 §4.1 v1.10 部件表接线, ADR 0020
     静态驻 chunk 批): 织席原木 2×2 两轴交错 + 炭堆主盒 + 错位小盒 ×1 = 静态件
     6(部件 ≤7 口径=静态件+焰片组 1, R-4 挂)。CF_PARTS=方案 §4 建议值表逐值
     (格内局部 AABB, 全确定性零随机; 测试 CF_PARTS_WANT 同源对撞 verify-parts.js),
     部件间半搭互穿、坐标互异零共点——任意两部件无共面重叠面(z-fight 静态免疫,
     共面即红), 全部件 ⊆ 自有格 [0,1)³(拾取/邻格语义零污染, ADR 0020 拾取配套)。
     逐部件逐面取 tile(部件表键直读, 不走 atlasTileOf——条目无 bottom 键, 面
     朝下查询会拿 undefined→NaN UV): 原木沿轴端面=logEnd 68/其余面=logSide 69
     (燃熄共用), 炭堆顶=top 70|72/侧=side 71|73 两态分格。UV 采样窗=方案 §4
     「tile/UV 窗」列(pushTorch WINS 同款像素窗换算): 端面窗 [4,12]×[4,12]
     (年轮居中)/皮侧窗 u 全幅×v∈[5,11]/炭堆侧窗 u 全幅×v∈[0,6](0.4w:6px 与
     0.15h 等比=方形像素密度)/小盒侧窗等比缩 [0,8]×[0,4]/顶全幅。
     跳底面三例+绘一例: X 原木贴地(y=0)跳底面(pushBedBox 惯例); 炭堆主盒底面
     与 X 原木顶共面(y=0.15, 不跳即触发无共面不变量红); 小盒底面沉入主盒
     不可见, 同跳; Z 原木底面 0.075 在中缝可见, 绘。取光两态分口径原样继承
     (旧 pushCampfireBox 口径): 熄灭态逐面取面朝向邻格(挡光格自身格恒 0,
     ADR 0012 T4 同构), 燃烧态取自身格(light 15 夜面自亮读作发光体)——全部件
     逐面同一口径; 越界兜底走 lsky/lblk 既有口径。不乘 tint(图集通道无 colors,
     噪点自带)。Worker 路径零改自证(importScripts 同一份代码, mesh-worker.js)。 */
  /* 部件布局表(方案 §4 建议值逐值): bb=格内局部 AABB [x0,y0,z0,x1,y1,z1];
     axis=原木端面轴(X 原木 0/Z 原木 2, 炭堆 -1); sideWin=炭堆侧面像素窗
     [x,y,w,h](canvas 坐标, x 自格左起/y 自格顶起); skipBottom=底面不绘。 */
  const CF_PARTS = [
    /* 原木·沿 X ×2: x∈[0.125,0.875] 长 0.75 · y∈[0,0.15] 截面 0.15 · z 心 0.29/0.71; 下层贴地 */
    {bb: [0.125, 0.000, 0.215, 0.875, 0.150, 0.365], axis: 0, skipBottom: true},
    {bb: [0.125, 0.000, 0.635, 0.875, 0.150, 0.785], axis: 0, skipBottom: true},
    /* 原木·沿 Z ×2: x 心 0.29/0.71 · y∈[0.075,0.225] 半搭互穿; 上层, 底面 0.075 中缝可见故绘 */
    {bb: [0.215, 0.075, 0.125, 0.365, 0.225, 0.875], axis: 2},
    {bb: [0.635, 0.075, 0.125, 0.785, 0.225, 0.875], axis: 2},
    /* 炭堆主盒: x/z∈[0.3,0.7] 0.4 见方 · y∈[0.15,0.30], 坐原木层上与 Z 原木角部互穿非共面 */
    {bb: [0.300, 0.150, 0.300, 0.700, 0.300, 0.700], axis: -1, skipBottom: true, sideWin: [0, 0, 16, 6]},
    /* 炭堆小盒 ×1: 0.2 见方 心(0.56,0.56) · y∈[0.24,0.34] 沉入主盒 0.06(炭堆顶 0.34 ≤0.35) */
    {bb: [0.460, 0.240, 0.460, 0.660, 0.340, 0.660], axis: -1, skipBottom: true, sideWin: [0, 0, 8, 4]},
  ];
  function pushCampfireParts(t, x, y, z, lx, lz, ae, atlas, lsky, lblk, out) {
    for (const part of CF_PARTS) {
      const bb = part.bb;
      for (let f=0; f<6; f++) {
        if (f===2 && part.skipBottom) continue; // 贴地/共面/沉入: 底面不绘(见上)
        const face = FACES[f];
        /* 逐部件逐面取 tile: 原木沿轴法线=端面 logEnd, 其余面(含 Z 原木底面)
           =皮侧 logSide; 炭堆顶面=top/侧面=side 两态分格(键直读防 undefined) */
        const isEnd = part.axis >= 0 && face.dir[part.axis] !== 0;
        const tile = isEnd ? ae.logEnd : (part.axis < 0 ?
            (face.dir[1] === 1 ? ae.top : ae.side) : ae.logSide);
        /* 采样窗(canvas 像素 [x,y,w,h]): 端面年轮窗/皮侧横纹窗/炭堆侧窗
           part.sideWin/炭堆顶全幅 */
        const win = isEnd ? [4, 4, 8, 8] : (part.axis < 0 ?
            (face.dir[1] === 1 ? [0, 0, 16, 16] : part.sideWin) : [0, 5, 16, 6]);
        const tc = tile % atlas.cols; const tr = Math.floor(tile / atlas.cols);
        const u0 = tc / atlas.cols; const v0 = (atlas.rows - 1 - tr) / atlas.rows;
        /* 两态取光分口径(每面四顶点共用 fSky/fBlk, pushGateSign 同构):
           out=熄灭态取面朝向邻格; 燃烧态取自身格(零改动锚) */
        let fSky; let fBlk;
        if (out) {
          fSky = lsky(lx + face.dir[0], y + face.dir[1], lz + face.dir[2]) / 15;
          fBlk = lblk(lx + face.dir[0], y + face.dir[1], lz + face.dir[2]) / 15;
        } else {
          fSky = lsky(lx, y, lz) / 15; fBlk = lblk(lx, y, lz) / 15;
        }
        for (let c=0; c<4; c++) {
          const cor = face.corners[c];
          /* 角点 0/1 → 部件 AABB min/max(部件坐标系内, 世界坐标=格原点+局部值) */
          t.positions.push(x + (cor[0] ? bb[3] : bb[0]),
              y + (cor[1] ? bb[4] : bb[1]), z + (cor[2] ? bb[5] : bb[2]));
          t.normals.push(face.dir[0], face.dir[1], face.dir[2]);
          const uv = faceUV(face.dir, cor);
          /* 像素窗换算(pushTorch WINS 同款): u 左起 · v 底起, 面上沿取窗顶行 */
          t.uvs.push(u0 + (win[0] + uv[0]*win[2]) / 16 / atlas.cols,
              v0 + (16 - win[1] - (1 - uv[1])*win[3]) / 16 / atlas.rows);
          t.sky.push(fSky);
          t.block.push(fBlk);
        }
        t.indices.push(t.n, t.n+1, t.n+2, t.n+2, t.n+1, t.n+3);
        t.n += 4;
      }
    }
  }

  /* 十字面片(草丛/麦/树苗等入集薄块): 两个对角面各正反两绘 —
     FrontSide 材质下双面可见; 几何占满格高, 视觉高度由贴图 alpha 裁切
     (world.js atlasMat 的 alphaTest), 麦四阶段的"渐高"画在像素里而非
     压扁几何(压扁会让植株比例失真)。顶点光取自身格(设计稿 §4.1)。
     火把曾是十字片一员, 2026-10-28 起改走下方专用小盒 pushTorch
     (MC 火把不是 cross 模型, 资产级差异见 mc-torch-model-research §1.2) */
  function pushCross(t, x, y, z, tile, cols, rows, lvSky, lvBlk) {
    const c = tile % cols; const r = Math.floor(tile / cols);
    const u0 = c/cols; const u1 = (c+1)/cols;
    const v0 = (rows-1-r)/rows; const v1 = (rows-r)/rows;
    const s = 0.7071; // 对角面法线水平分量(1/√2)
    /* corners 序 [bl, br, tl, tr]; 反向面角点镜像(UV 随之镜像, 背面图案不反) */
    const planes = [
      {p: [[0.1, 0, 0.1], [0.9, 0, 0.9], [0.1, 1, 0.1], [0.9, 1, 0.9]], n: [-s, 0, s], mirror: false},
      {p: [[0.9, 0, 0.9], [0.1, 0, 0.1], [0.9, 1, 0.9], [0.1, 1, 0.1]], n: [s, 0, -s], mirror: true},
      {p: [[0.9, 0, 0.1], [0.1, 0, 0.9], [0.9, 1, 0.1], [0.1, 1, 0.9]], n: [-s, 0, -s], mirror: false},
      {p: [[0.1, 0, 0.9], [0.9, 0, 0.1], [0.1, 1, 0.9], [0.9, 1, 0.1]], n: [s, 0, s], mirror: true},
    ];
    for (const pl of planes) {
      const us = pl.mirror ? [u1, u0, u1, u0] : [u0, u1, u0, u1];
      for (let i=0; i<4; i++) {
        t.positions.push(x+pl.p[i][0], y+pl.p[i][1], z+pl.p[i][2]);
        t.normals.push(pl.n[0], pl.n[1], pl.n[2]);
        t.uvs.push(us[i], i < 2 ? v0 : v1);
        t.sky.push(lvSky);
        t.block.push(lvBlk);
      }
      t.indices.push(t.n, t.n+1, t.n+2, t.n+2, t.n+1, t.n+3);
      t.n += 4;
    }
  }

  /* 火把专用小盒(mc-torch-model-research §1/§2, MC 资产 @1.21.11 同款):
     2×10×2 像素(0.125×0.625×0.125 格)实心小盒——MC 火把是专用盒模型, 与植物
     cross 面片无 parent 关系; 「明显方块」感的根治 = 它真的不再是方块。
     立式(lean=null): 水平居中贴地(from[7,0,7]→to[9,10,9])。
     墙式 lean{ax,d}(ax 0=x/1=z, d=墙在 ± 向): 用户拍板「不外倾, 直接贴墙」
     (2026-10-28)——整盒平移满贴支承墙面, 底边距格底 3.5px(读作「挂」在
     墙上而非立在地上); 贴墙侧面与墙面共面(会 z-fight)且不可见 → 剔除不绘。
     MC 原版此姿态是旋转 −22.5° 顶端外倾, 本项目弃旋转——登记偏差见
     block-lifecycle-design.md 附录 B。
     贴图采样窗(research §1.1 UV 原文, 像素自格左/顶起): 侧面棍条[7,6,9,16]
     ·顶面[7,6,9,8] 火色·底面[7,13,9,15] 深木。cullDown=立式垫块贴合 → 底面
     剔除(MC cullface:down); 墙式悬空底面可见(MC 墙模板无 cullface)。
     顶点光取自身格(block=14 夜间自亮); 无旋转, 法线=轴对齐面法线。 */
  const TORCH_HALF = 1/16; /* 盒半宽: 2px */
  const TORCH_LEN = 10/16; /* 盒轴长: 10px */
  const TORCH_LIFT = 3.5/16; /* 墙式底边距格底: 3.5px(MC 墙式基线) */
  function pushTorch(t, x, y, z, tile, cols, rows, lvSky, lvBlk, lean, cullDown) {
    const c = tile % cols; const r = Math.floor(tile / cols);
    const uT = c/cols; const vT = (rows-1-r)/rows; /* 格左下角 UV */
    const WINS = [[7, 6, 2, 10], [7, 6, 2, 2], [7, 13, 2, 2]]; /* 侧面/顶/底采样窗 */
    /* 盒中心: 立式水平居中; 墙式整盒贴支承墙面(贴墙侧盒面恰在墙面上) */
    const ax = lean ? lean.ax : 0; const d = lean ? lean.d : 0;
    const cx = lean && ax === 0 ? x + (d > 0 ? 1 - TORCH_HALF : TORCH_HALF) : x + 0.5;
    const cz = lean && ax === 1 ? z + (d > 0 ? 1 - TORCH_HALF : TORCH_HALF) : z + 0.5;
    const cy = y + (lean ? TORCH_LIFT : 0); /* 立式贴地 · 墙式底抬 3.5px */
    /* 贴墙面剔除: 墙式朝墙那面与支承墙面共面(z-fight)且不可见(lean 派生自
       实心墙, 剔除安全) → FACES 序 0:-x/1:+x/4:-z/5:+z */
    const wallFace = !lean ? -1 : (ax === 0 ? (d > 0 ? 1 : 0) : (d > 0 ? 5 : 4));
    for (let f=0; f<6; f++) {
      if ((f === 2 && cullDown) || f === wallFace) continue;
      const face = FACES[f];
      const w = WINS[f === 2 ? 2 : (f === 3 ? 1 : 0)];
      for (let i=0; i<4; i++) {
        const cor = face.corners[i];
        const lx = (cor[0]*2-1)*TORCH_HALF; /* 角点 0/1 → ±半宽 */
        const ly = cor[1]*TORCH_LEN; /* 0/1 → 0/轴长 */
        const lz = (cor[2]*2-1)*TORCH_HALF;
        t.positions.push(cx+lx, cy+ly, cz+lz);
        t.normals.push(face.dir[0], face.dir[1], face.dir[2]);
        /* 面内 [0,1]² → 像素窗: u 左起 · v 底起(fv=0 采样窗底行) */
        const fuv = faceUV(face.dir, cor);
        t.uvs.push(uT + (w[0] + fuv[0]*w[2])/16/cols,
            vT + (16 - w[1] - (1 - fuv[1])*w[3])/16/rows);
        t.sky.push(lvSky);
        t.block.push(lvBlk);
      }
      t.indices.push(t.n, t.n+1, t.n+2, t.n+2, t.n+1, t.n+3);
      t.n += 4;
    }
  }

  /* 门额牌专用小盒(东带 v2 野心版 S2, 火把 pushTorch/床 pushBedBox 双先例拼合):
     薄板轴向二选一(wallAlongX 由调用点现算传入, 零存储):
     缺省(东西邻空, 恒等既有几何): 薄 x——x∈[x, x+thin](贴格西缘, thin=0.15)
     ·y/z 满格[0,1], 图案面朝西; 墙沿 x(东西邻实心): 薄 z——z∈[z, z+thin](贴格
     北缘)·x/y 满格, 图案面朝北(faceUV 北面 u=1-x 保从北看不镜像)。
     图案位=faceTile 里 ae.side 所在朝向位(缺省 f0 西面, 墙沿 x 仅挪到 f4 北面,
     back/bottom/top 各归其位), UV 满幅采样(标准盒面映射: 面顶点 v 高端对
     贴图 y=0 行, 塔尖朝上, 与立方体通道同换算); 其余五面木底(f1/f5=ae.back
     ·f3=ae.top·f2=ae.bottom, layout 的 back 分面字段仅供本路径读)。
     顶点光取自身格(2026-11-23 贴柱缝黑面翻新, T-C13-R8): ADR-0021 H2 光挡光
     谓词加 ¬thin 例外后牌格透光(gate-diag 实证 signCell sky=14); 旧 T4 面邻格
     口径防的『自身格恒 0 全黑』病根已被 H2 根除, 而牌两面贴 opaque 柱格时邻格
     恒 0 → 主面黑(贴柱缝黑面); 语义迁移登记见 texture-atlas 门额牌顶点光段
     +ADR-0012。无邻接面剔除(薄板悬空六面全绘)。
     底面剔除: 脚下格 solid 邻(BLOCKS[nid].solid !== false, torch cullDown
     同判据)时 f=2 不绘——牌贴横梁顶面形态, 不剔会 z-fight。 */
  function pushGateSign(t, x, y, z, lx, lz, thin, ae, atlas, lget, lsky, lblk, cullDown,
      wallAlongX) {
    /* 图案位随轴向: 墙沿 x → 仅 side 从 f0(西)挪 f4(北), 其余面各归其位 */
    const faceTile = wallAlongX ?
      [ae.back, ae.back, ae.bottom, ae.top, ae.side, ae.back] :
      [ae.side, ae.back, ae.bottom, ae.top, ae.back, ae.back]; /* FACES 序 0:-x..5:+z */
    /* 薄轴换算: 缺省薄 x; 墙沿 x → 薄 z(满轴乘 1 与既有恒等分支逐字节同值) */
    const sx = wallAlongX ? 1 : thin;
    const sz = wallAlongX ? thin : 1;
    for (let f=0; f<6; f++) {
      if (f === 2 && cullDown) continue;
      const face = FACES[f];
      /* 面光取自身格(2026-11-23 贴柱缝黑面翻新, T-C13-R8, pushCampfireParts
         燃烧态同构, 语义迁移登记见函数头+ADR-0012): 每面四顶点共用 fSky/fBlk;
         lget 按 pushPane 惯例随采样器注入; 越界兜底走 lsky/lblk 既有口径 */
      const fSky = lsky(lx, y, lz) / 15; const fBlk = lblk(lx, y, lz) / 15;
      const tile = faceTile[f];
      const tc = tile % atlas.cols; const tr = Math.floor(tile / atlas.cols);
      for (let c=0; c<4; c++) {
        const cor = face.corners[c];
        t.positions.push(x + cor[0]*sx, y + cor[1], z + cor[2]*sz);
        t.normals.push(face.dir[0], face.dir[1], face.dir[2]);
        const uv = faceUV(face.dir, cor);
        t.uvs.push((tc + uv[0]) / atlas.cols, (atlas.rows - 1 - tr + uv[1]) / atlas.rows);
        t.sky.push(fSky);
        t.block.push(fBlk);
      }
      t.indices.push(t.n, t.n+1, t.n+2, t.n+2, t.n+1, t.n+3);
      t.n += 4;
    }
  }

  /* 竖直薄板(门/玻璃板, docs/door-window-design.md §5): 图集通道 alphaTest 真透明。
     朝向(2026-11-04 现算, 零存储): 门闭贴缘横跨墙洞——墙沿 x(x±1 实心) →
     板贴北缘(z 0..3/16)横跨 x(缺省几何); 墙沿 z(z±1 实心) → 板贴西缘横跨 z
     (镜像转 90°, 南北墙里的门此前横插通道+开态反堵门洞)。无墙(地上摆)缺省
     南北向; 两侧皆墙(L 角)不判轴向。居中一版经用户复看撤销(板悬门洞不像门)。
     门开=板贴**缘**横跨原通道向, 铰链侧现算
     (零存储): 对侧实心(非薄板)且铰链侧不实心 → 贴对缘; 对侧无墙而铰链侧是
     邻门(BLOCKS.door 旗标) → 贴对缘(双开门各贴外侧镜像, 地上双门不再同侧
     相抵); 其余贴铰链侧缺省——开门板贴墙站不横在通道正中(第二轮反馈
     「这门怎么回事」), 双开门两扇自动各贴外侧中间净空 = MC 双开口径。
     开态由 solid:false 派生(64↔66 状态即 id), 零存储;
     上/下半贴图由 layout 的 side 格号区分。玻璃板 = 中柱 + 按邻接出臂(邻格玻璃板
     或实心即连, 网格化现算 = MC 东南西北四布尔的免存档版); UV 按世界分数取窗,
     贴图边框恰好落在格缘。复用 FACES 角点绕序(法线恒朝外)×缩放偏移。 */
  /* pane 竖直薄板(门/玻璃板): 面光取面朝向邻格(lsky/lblk 注入, 与实心面同口径
     ——关门自身格恒 0, 取自身格整扇黑); 几何/贴图与历史逐字一致 */
  function pushPane(t, x, y, z, lx, lz, b, ae, atlas, lget, lsky, lblk) {
    const tile = atlasTileOf(ae, [0, 0, 1]);
    const u0 = (tile % atlas.cols) / atlas.cols;
    const v0 = (atlas.rows - 1 - Math.floor(tile / atlas.cols)) / atlas.rows;
    const du = 1 / atlas.cols; const dv = 1 / atlas.rows;
    function quad(f, sc, of, win) {
      const face = FACES[f];
      const nx = lx + face.dir[0]; const ny = y + face.dir[1]; const nz = lz + face.dir[2];
      const fSky = lsky(nx, ny, nz) / 15; const fBlk = lblk(nx, ny, nz) / 15;
      for (let c=0; c<4; c++) {
        const cor = face.corners[c];
        const uv = faceUV(face.dir, cor);
        t.positions.push(x + cor[0]*sc[0] + of[0], y + cor[1]*sc[1] + of[1], z + cor[2]*sc[2] + of[2]);
        t.normals.push(face.dir[0], face.dir[1], face.dir[2]);
        t.uvs.push(u0 + (win[0] + uv[0]*(win[2]-win[0]))*du, v0 + (win[1] + uv[1]*(win[3]-win[1]))*dv);
        t.sky.push(fSky);
        t.block.push(fBlk);
      }
      t.indices.push(t.n, t.n+1, t.n+2, t.n+2, t.n+1, t.n+3);
      t.n += 4;
    }
    if (b.glass) { // 玻璃板: 中柱 + 四向连接臂(顶底薄边/臂端帽省略, 附录 B)
      const T = 0.125; const a = 0.5 - T / 2; const c1 = 0.5 + T / 2; // 中柱厚 2px(MC 口径)
      const link = (dx, dz) => {
        const nid = lget(lx + dx, y, lz + dz);
        const nb = nid !== 0 ? BLOCKS[nid] : null;
        return !!(nb && ((nb.pane && nb.glass) || (nb.solid !== false && !nb.pane)));
      };
      const xL = link(-1, 0) ? 0 : a; const xR = link(1, 0) ? 1 : c1;
      const zT = link(0, -1) ? 0 : a; const zB = link(0, 1) ? 1 : c1;
      quad(4, [xR - xL, 1, T], [xL, 0, a], [xL, 0, xR, 1]); // 北向大面(z=a)
      quad(5, [xR - xL, 1, T], [xL, 0, a], [xL, 0, xR, 1]); // 南向大面
      quad(0, [T, 1, zB - zT], [a, 0, zT], [zT, 0, zB, 1]); // 西向大面(x=a)
      quad(1, [T, 1, zB - zT], [a, 0, zT], [zT, 0, zB, 1]); // 东向大面
      return;
    }
    const T = 0.1875; // 门厚 3/16(MC 口径)
    /* 朝向现算(零存储, 2026-11-04): 墙沿 x(x±1 实心) → 门面南北(薄 z, 缺省几何);
       墙沿 z(z±1 实心) → 门面东西(薄 x, 镜像转 90°——南北墙里的门此前横插通道
       +开态反堵门洞)。实心判据同铰链(solid!==false 且非 pane, 邻门/玻璃板不算
       墙, 双开门靠外格墙定轴); 无墙(地上摆的门)缺省南北向; 两侧皆墙(L 角)不判轴 */
    const solidAt = (dx, dz) => {
      const nid = lget(lx + dx, y, lz + dz);
      const nb = nid !== 0 ? BLOCKS[nid] : null;
      return !!(nb && nb.solid !== false && !nb.pane);
    };
    const doorAt = (dx, dz) => {
      const nid = lget(lx + dx, y, lz + dz);
      return nid !== 0 && !!(BLOCKS[nid] && BLOCKS[nid].door);
    };
    const nsDoor = (solidAt(0, -1) || solidAt(0, 1)) && !(solidAt(-1, 0) || solidAt(1, 0));
    if (b.solid === false) { // 开: 板贴缘横跨原通道向, 铰链侧现算
      /* 铰链规则(对侧=远离贴墙那缘): 对侧实心且铰链侧不实心 → 贴对缘(贴墙站);
         对侧无墙而铰链侧是邻门(BLOCKS.door) → 贴对缘(双开门各贴外侧镜像);
         其余(含无依/两侧皆墙)贴铰链侧缺省 */
      if (nsDoor) { // 南北墙门: 开板横跨 x 全宽, 铰链南北
        const nS = solidAt(0, -1); const sS = solidAt(0, 1);
        const zo = (sS && !nS) || (!nS && doorAt(0, -1)) ? 1 - T : 0;
        quad(4, [1, 1, T], [0, 0, zo], [0, 0, 1, 1]); // 北向大面
        quad(5, [1, 1, T], [0, 0, zo], [0, 0, 1, 1]); // 南向大面
        quad(3, [1, 1, T], [0, 0, zo], [0, 0, 1, T]); // 顶边条
        quad(2, [1, 1, T], [0, 0, zo], [0, 0, 1, T]); // 底边条
        quad(1, [1, 1, T], [0, 0, zo], [0, 0, 1, T]); // 东端帽
        quad(0, [1, 1, T], [0, 0, zo], [0, 0, 1, T]); // 西端帽(铰链缺省)
      } else { // 东西向门: 开板横跨 z 全宽, 铰链东西(既有几何)
        const wS = solidAt(-1, 0); const eS = solidAt(1, 0);
        const xo = (eS && !wS) || (!wS && doorAt(-1, 0)) ? 1 - T : 0;
        quad(1, [T, 1, 1], [xo, 0, 0], [0, 0, 1, 1]); // 东向大面
        quad(0, [T, 1, 1], [xo, 0, 0], [0, 0, 1, 1]); // 西向大面
        quad(3, [T, 1, 1], [xo, 0, 0], [0, 0, T, 1]); // 顶边条
        quad(2, [T, 1, 1], [xo, 0, 0], [0, 0, T, 1]); // 底边条
        quad(4, [T, 1, 1], [xo, 0, 0], [0, 0, T, 1]); // 北端帽
        quad(5, [T, 1, 1], [xo, 0, 0], [0, 0, T, 1]); // 南端帽
      }
      return;
    }
    // 闭: 板贴缘横跨墙洞(东西墙=北缘既有几何, 南北墙=西缘镜像), 大面朝门面
    if (nsDoor) {
      quad(1, [T, 1, 1], [0, 0, 0], [0, 0, 1, 1]); // 东向大面(门正面)
      quad(0, [T, 1, 1], [0, 0, 0], [0, 0, 1, 1]); // 西向大面
      quad(3, [T, 1, 1], [0, 0, 0], [0, 0, 1, T]); // 顶边条
      quad(2, [T, 1, 1], [0, 0, 0], [0, 0, 1, T]); // 底边条
      quad(5, [T, 1, 1], [0, 0, 0], [0, 0, 1, T]); // 南端帽
      quad(4, [T, 1, 1], [0, 0, 0], [0, 0, 1, T]); // 北端帽
    } else {
      quad(5, [1, 1, T], [0, 0, 0], [0, 0, 1, 1]); // 南向大面(门正面)
      quad(4, [1, 1, T], [0, 0, 0], [0, 0, 1, 1]); // 北向大面
      quad(3, [1, 1, T], [0, 0, 0], [0, 0, 1, T]); // 顶边条
      quad(2, [1, 1, T], [0, 0, 0], [0, 0, 1, T]); // 底边条
      quad(1, [1, 1, T], [0, 0, 0], [0, 0, 1, T]); // 东端帽
      quad(0, [1, 1, T], [0, 0, 0], [0, 0, 1, T]); // 西端帽(铰链缺省)
    }
  }

  /* 图集条目 → 面朝向格号(number 简写=六面同格; 分面条目按朝向取) */
  function atlasTileOf(entry, dir) {
    if (typeof entry === 'number') return entry;
    return dir[1] === 1 ? entry.top : (dir[1] === -1 ? entry.bottom : entry.side);
  }

  /* ---------- 格内细件视觉部件 (T-W6a C3, 拆解件 §2.2/§2.3/§6.3/§6.4) ----------
     partsOf 视觉部件(px 盒)逐盒推面。像素窗按世界对齐通则(§2.3)机械推导,
     不另登表: 贴图 1px 恒是世界的 1/16 格, 面占盒哪块就取母格同位像素窗
     (canvas y 自顶翻转: 行=16−y1; faceUV 对北/东/底面的 u 镜像, 取窗随
     之镜像 wx=16−x1)。R1 整面发射(§6.4 定稿): 部件盒面整面被对侧实体
     盖住才剔, 露一点就整张画——对侧实体=本格其他部件盒 / 格界邻格的
     不透明整块(SHAPE_POLICY.occludesUnitFace)或细件部件盒, 玻璃/薄块/
     薄板/流体永不算法(§6.3)。覆盖判定按像素占用: 16×16 像素中心逐点、
     外侧 1/32 格(px 0.5)须全落某覆盖盒内——与红测预言机取点同口径。
     取光分流(§6.3): 面平面齐格界取面朝向邻格(与整块同口径); 格内面
     (半砖顶 y+0.5、踏口立面 x+0.5 等)取自身格(细件不挡光, 自身格有
     真实光值)。通道: 有 atlas 注入细件入图集 A 通道(合批 §6.5, 每区块
     绘制调用数不增); 无注入回落实心通道(faceColor+tint, 门既有降级
     口径, 几何同一份)。 */
  /* 世界对齐像素窗 [wx,wy,ww,wh](canvas 坐标 x 右 y 下): bx/by/bz=盒三轴
     [min,max] px。顶 u=x·v=1−z / 底 u=1−x·v=1−z / 东 u=1−z / 西 u=z /
     南 u=x / 北 u=1−x(与 faceUV 逐面对照), 侧面 v=y 取行 16−y1 */
  function detailWin(dir, bx, by, bz) {
    if (dir[1] === 1) return [bx[0], 16 - bz[1], bx[1] - bx[0], bz[1] - bz[0]];
    if (dir[1] === -1) return [16 - bx[1], 16 - bz[1], bx[1] - bx[0], bz[1] - bz[0]];
    const wy = 16 - by[1]; const wh = by[1] - by[0];
    if (dir[0] === 1) return [16 - bz[1], wy, bz[1] - bz[0], wh];
    if (dir[0] === -1) return [bz[0], wy, bz[1] - bz[0], wh];
    if (dir[2] === 1) return [bx[0], wy, bx[1] - bx[0], wh];
    return [16 - bx[1], wy, bx[1] - bx[0], wh];
  }
  /* 单部件盒六面推送: pb=部件盒 px [x0,y0,z0,x1,y1,z1]; self=本格全部件
     盒(同格部件互盖); coverOf(格坐标)=邻格覆盖情报 {occ:不透明整块,
     boxes:细件部件盒}; useAtlas=false 走纯色(tint, faceColor)降级。
     lx/ly/lz=本格格坐标(取光采样用); lone=本格悬空(六向邻全空气,
     悬空堆叠吞并的触发前提, 见下方 skip 块)。 */
  function pushDetailBox(t, x, y, z, id, pb, self, useAtlas, ae, atlas, tint,
      coverOf, lsky, lblk, lx, ly, lz, lone) {
    for (let f = 0; f < 6; f++) {
      const face = FACES[f];
      const dir = face.dir;
      const a = dir[0] !== 0 ? 0 : (dir[1] !== 0 ? 1 : 2); // 面轴 0=x 1=y 2=z
      const sgn = dir[a]; // ±1
      const plane = sgn > 0 ? pb[a + 3] : pb[a]; // 面平面(px, 格局部)
      const boundary = sgn > 0 ? plane === 16 : plane === 0; // 面平面齐格界?
      const qa = a === 0 ? 1 : 0; // 面内第一轴
      const ra = a === 2 ? 1 : 2; // 面内第二轴
      /* 悬空堆叠吞并(T-W6a C3 卡面口径: 楼梯悬空 10 面11减1): 格六向
         全空气时, 下部件与上部件的同平面堆叠共面侧脸由上部件面兼任
         (窗=上部件, C3-5 采认值), 下部件该面不再单独推送——判定=另一
         部件盒面同轴同向同平面、面内第二轴范围完全相同(共享整条边)、
         第一轴正侧紧邻相接(另一盒为高位)。带邻格判定不触发(lone 只
         在孤格真值), 逐矩形采认的带邻输出零漂移; 仅同格内部件矩形
         合并, 无跨格合并。 */
      if (lone && self.length > 1) {
        let stacked = false;
        for (let k = 0; k < self.length && !stacked; k++) {
          const ob = self[k];
          if (ob === pb) continue;
          if ((sgn > 0 ? ob[a + 3] : ob[a]) !== plane) continue;
          /* 一轴紧邻相接(另一盒为高位, 本面是被吞并方)+另一轴范围
             完全相同(共享整条边); 紧邻落在哪一面内轴不限 */
          const adjQa = ob[qa] === pb[qa + 3];
          const sameQa = ob[qa] === pb[qa] && ob[qa + 3] === pb[qa + 3];
          const adjRa = ob[ra] === pb[ra + 3];
          const sameRa = ob[ra] === pb[ra] && ob[ra + 3] === pb[ra + 3];
          if ((adjQa && sameRa) || (adjRa && sameQa)) stacked = true;
        }
        if (stacked) continue;
      }
      /* 对侧覆盖盒集(px, 本格系): 本格部件 + 格界邻格(细件部件盒平移
         跨格; 不透明整块=整面盖住即剔) */
      let cover = self;
      if (boundary) {
        const nb = coverOf(lx + dir[0], ly + dir[1], lz + dir[2]);
        if (nb.occ) continue; // 不透明整块整面盖住 → 剔
        if (nb.boxes) {
          cover = self.concat(nb.boxes.map((q) => {
            const r = q.slice();
            r[a] += dir[a] * 16;
            r[a + 3] += dir[a] * 16;
            return r;
          }));
        }
      }
      /* R1 整面覆盖判定: 16×16 采样点逐点查覆盖(点沿面自身extent均布,
         与红测预言机取点同式), 一点露头即整张画 */
      const nu = pb[qa + 3] - pb[qa]; // 面自身extent(px)
      const nv = pb[ra + 3] - pb[ra];
      let exposed = false;
      for (let i = 0; i < 16 && !exposed; i++) {
        for (let j = 0; j < 16; j++) {
          const cu = pb[qa] + (i + 0.5) * nu / 16;
          const cv = pb[ra] + (j + 0.5) * nv / 16;
          const w = plane + sgn * 0.5; // 外侧 1/32 格(px 0.5, 预言机同口径)
          let hit = false;
          for (let k = 0; k < cover.length; k++) {
            const cb = cover[k];
            if (w <= cb[a] || w >= cb[a + 3]) continue;
            if (cu <= cb[qa] || cu >= cb[qa + 3]) continue;
            if (cv <= cb[ra] || cv >= cb[ra + 3]) continue;
            hit = true;
            break;
          }
          if (!hit) {
            exposed = true;
            break;
          }
        }
      }
      if (!exposed) continue; // 整面被盖 → 剔
      /* 取光分流: 格边界面取面朝向邻格; 格内面取自身格(细件不挡光) */
      const sx = boundary ? lx + dir[0] : lx;
      const sy = boundary ? ly + dir[1] : ly;
      const sz = boundary ? lz + dir[2] : lz;
      const fSky = lsky(sx, sy, sz) / 15;
      const fBlk = lblk(sx, sy, sz) / 15;
      const col = useAtlas ? null : faceColor(id, dir);
      const win = useAtlas ?
          detailWin(dir, [pb[0], pb[3]], [pb[1], pb[4]], [pb[2], pb[5]]) : null;
      const tile = useAtlas ? atlasTileOf(ae, dir) : 0;
      const uT = useAtlas ? (tile % atlas.cols) / atlas.cols : 0;
      const vT = useAtlas ?
          (atlas.rows - 1 - Math.floor(tile / atlas.cols)) / atlas.rows : 0;
      for (let c = 0; c < 4; c++) {
        const cor = face.corners[c];
        t.positions.push(x + (cor[0] ? pb[3] : pb[0]) / 16,
            y + (cor[1] ? pb[4] : pb[1]) / 16,
            z + (cor[2] ? pb[5] : pb[2]) / 16);
        t.normals.push(dir[0], dir[1], dir[2]);
        if (useAtlas) {
          /* 面内 [0,1]² → 像素窗: u 左起 · v 底起(fv=0 采样窗底行,
             pushTorch/pushCampfireParts 同款换算) */
          const fuv = faceUV(dir, cor);
          t.uvs.push(uT + (win[0] + fuv[0] * win[2]) / 16 / atlas.cols,
              vT + (16 - win[1] - (1 - fuv[1]) * win[3]) / 16 / atlas.rows);
        } else {
          t.colors.push(col[0] * tint, col[1] * tint, col[2] * tint);
        }
        t.sky.push(fSky);
        t.block.push(fBlk);
      }
      t.indices.push(t.n, t.n + 1, t.n + 2, t.n + 2, t.n + 1, t.n + 3);
      t.n += 4;
      if (!useAtlas) uvPad(t); // 实心回落面补 uvs 槽(A 通道 uv 真值, 对齐守恒)
    }
  }

  /* ---------- 全细节: 区块 → 实心/玻璃/TNT/图集 四通道顶点裸数组 ----------
     与原 world.js buildChunkGeometries 的几何逐字节同构(仅把 getBlock
     换成 pack 内读取 — 含边界圈, 跨区块剔面数据随消息自带) */
  function meshChunk(pack, opts) {
    const hashRand = opts.hashRand; const tiles = opts.tntTiles;
    const atlas = opts.atlas || null; // 图集布局可选: 缺省全走纯色通道(存量行为)
    const S = mkCh(); S.uvs = []; /* 实心通道挂 uvs 平行槽(轨道 UV 在册, R-U12; uvPad 按槽对齐) */
    const G = mkCh(); const T = mkTexCh(); const A = mkTexCh();
    const cells = pack.cells; const w = pack.w; const d = pack.d; const h = pack.h;
    const levels = pack.levels || null; // 水位通道(liquid D7): 缺省视为源(lv0)——存量调用方零侵入
    const border = pack.border; const bx = pack.bx; const bz = pack.bz; const yMax = pack.yMax;
    const lget = (lx, y, lz)=>{
      if (y<0 || y>=h || lx<0 || lz<0 || lx>=w || lz>=d) return 0;
      return cells[(y*d+lz)*w+lx];
    };
    const lgetLv = (lx, y, lz)=>{
      if (!levels || y<0 || y>=h || lx<0 || lz<0 || lx>=w || lz>=d) return 0;
      return levels[(y*d+lz)*w+lx];
    };
    /* 光照取样(设计稿 §4.1): pack 的 sky/block 圈与 cells 同形(D2 契约),
       越界口径与 lightSkyAt/lightBlockAt 一致(sky 15 · block 0);
       无光照载荷的旧 pack 回落全亮(sky 15 · block 0) */
    const skyArr = pack.sky || null;
    const blkArr = pack.block || null;
    const lsky = (lx, y, lz)=>{
      if (!skyArr || y<0 || y>=h || lx<0 || lz<0 || lx>=w || lz>=d) return 15;
      return skyArr[(y*d+lz)*w+lx];
    };
    const lblk = (lx, y, lz)=>{
      if (!blkArr || y<0 || y>=h || lx<0 || lz<0 || lx>=w || lz>=d) return 0;
      return blkArr[(y*d+lz)*w+lx];
    };
    for (let lx=border; lx<border+CHUNK; lx++) {
      for (let lz=border; lz<border+CHUNK; lz++) {
        const wx = bx+lx; const wz = bz+lz; // 世界坐标: tint 哈希与现状连续
        for (let y=0; y<=yMax; y++) {
          const id = lget(lx, y, lz);
          if (id===0) continue;
          const b = BLOCKS[id];
          if (b.fluid) { // 流体通道(设计稿 liquid D7): 顶面高度=水量/9(上方同流体=整格),
            // 水入玻璃通道(透渲), 岩浆入实心通道(不透明); 同流体邻接/不透明实心邻接剔面,
            // 玻璃相邻保留面(水族箱观感)。侧面按本格高度画满, 邻格 1/9 高差呈台阶(MC 同款近似);
            // 光照与标准面同口径——面邻格采样 sky/block(岩浆 light:15 自发光由此点亮夜面)
            const lv = lgetLv(lx, y, lz);
            const sameAbove = lget(lx, y+1, lz) === id;
            const hh = sameAbove ? 1 : (lv===8 ? 8 : 8-lv) / FLUID.renderDiv;
            const target = b.fluid === 'water' ? G : S;
            const fcol = faceColor(id, [0, 1, 0]);
            for (let f=0; f<6; f++) {
              const face = FACES[f];
              const nx = lx+face.dir[0]; const ny = y+face.dir[1]; const nz = lz+face.dir[2];
              const nid = lget(nx, ny, nz);
              if (nid === id) continue; // 同流体邻接: 剔面
              const nb = nid!==0 ? BLOCKS[nid] : null;
              /* 细件永不遮挡流体面(C3 §6.2: 原 !glass&&!thin&&!pane 剔式
                 保持, 只加细件例外——水面挨细件格照画) */
              if (nb && !nb.glass && !nb.thin && !nb.pane &&
                  !SHAPE_POLICY.isDetail(nid)) continue;
              const fSky = lsky(nx, ny, nz)/15; const fBlk = lblk(nx, ny, nz)/15;
              for (let c=0; c<4; c++) {
                const cor = face.corners[c];
                target.positions.push(wx+cor[0], y+cor[1]*hh, wz+cor[2]);
                target.normals.push(face.dir[0], face.dir[1], face.dir[2]);
                target.colors.push(fcol[0], fcol[1], fcol[2]);
                target.sky.push(fSky);
                target.block.push(fBlk);
              }
              target.indices.push(target.n, target.n+1, target.n+2, target.n+2, target.n+1, target.n+3);
              target.n += 4;
              uvPad(target); // 流体面 uvs 槽对齐(岩浆入实心通道)
            }
            continue;
          }
          const ae = atlas ? atlas.tiles[id] : undefined;
          if (SHAPE_POLICY.isDetail(id)) { // 格内细件(T-W6a C3): 部件盒逐面推送
            /* 栅栏连接现算(零存储, 拆解件 §4.1): 每水平邻 connectTo
               (栅栏或不透明整块); 玻璃板/门/花草/半砖/楼梯不连(DB-V5) */
            const links = b.shape === 'fence' ? {
              n: SHAPE_POLICY.connectTo(lget(lx, y, lz - 1)),
              e: SHAPE_POLICY.connectTo(lget(lx + 1, y, lz)),
              s: SHAPE_POLICY.connectTo(lget(lx, y, lz + 1)),
              w: SHAPE_POLICY.connectTo(lget(lx - 1, y, lz)),
            } : null;
            const parts = SHAPE_POLICY.partsOf(id, links);
            /* 悬空格判据(六向邻全空气): 堆叠吞并的触发前提——任何带邻
               场景(C3-2 邻居对/栅栏连接/贴合细件)判据即假, 输出与既有
               逐矩形采认零漂移; 仅真孤格(楼梯悬空)走吞并, 卡面 11→10 */
            const lone = lget(lx - 1, y, lz) === 0 &&
                lget(lx + 1, y, lz) === 0 &&
                lget(lx, y, lz - 1) === 0 && lget(lx, y, lz + 1) === 0 &&
                lget(lx, y - 1, lz) === 0 && lget(lx, y + 1, lz) === 0;
            const useA = !!(atlas && atlas.tiles[id] !== undefined);
            const aeD = useA ? atlas.tiles[id] : undefined;
            /* T-W12⑦ 同款 tint(仅无 atlas 回落纯色时消费) */
            const tintD = 0.92 + hashRand(wx * 3 + wz, y) * 0.24;
            /* 邻格覆盖情报(R1 对侧实体 §6.3): 不透明整块=occ; 细件=部件盒
               (栅栏邻同样连接现算); 玻璃/薄块/薄板/流体永不算法 */
            const coverOf = (cx, cy, cz) => {
              const nid = lget(cx, cy, cz);
              if (nid !== 0 && SHAPE_POLICY.occludesUnitFace(nid)) {
                return {occ: true, boxes: null};
              }
              const nrow = nid !== 0 ? BLOCKS[nid] : null;
              if (nrow && nrow.shape) {
                const nl = nrow.shape === 'fence' ? {
                  n: SHAPE_POLICY.connectTo(lget(cx, cy, cz - 1)),
                  e: SHAPE_POLICY.connectTo(lget(cx + 1, cy, cz)),
                  s: SHAPE_POLICY.connectTo(lget(cx, cy, cz + 1)),
                  w: SHAPE_POLICY.connectTo(lget(cx - 1, cy, cz)),
                } : null;
                return {occ: false, boxes: SHAPE_POLICY.partsOf(nid, nl)};
              }
              return {occ: false, boxes: null};
            };
            for (let pi = 0; pi < parts.length; pi++) {
              pushDetailBox(useA ? A : S, wx, y, wz, id, parts[pi], parts,
                  useA, aeD, atlas, tintD, coverOf, lsky, lblk, lx, y, lz,
                  lone);
            }
            continue;
          }
          if (b.pane && ae) { // 竖直薄板(门/玻璃板): 图集通道 alphaTest 真透明(设计稿 §5)
            pushPane(A, wx, y, wz, lx, lz, b, ae, atlas, lget, lsky, lblk);
            continue;
          }
          if (ae) { // 图集方块: 第 4 通道(薄块走十字面片/床走扁盒/火把走专用小盒, 立方体按面取格)
            if (b.thin) {
              if (b.bed) { // 床(bed 旗标: 床头 53/床尾 69): 薄块扁盒+床贴图(两格床改版)
                /* 床头旋转: 四邻扫床尾定枕向(枕背对床尾; 取向不存档, 世界派生);
                   邻接床尾方位 → 圈数: 北0/东1/南2/西3(枕画在北端, 背对床尾);
                   无床尾邻(老档 lone 床头)缺省 0=枕朝北。床尾不转(全毯面对称) */
                let bedRot = 0;
                if (b.bedHead) {
                  if (lget(lx + 1, y, lz) === B_BED_FOOT) bedRot = 3; /* 床尾在东 → 枕朝西 */
                  else if (lget(lx - 1, y, lz) === B_BED_FOOT) bedRot = 1; /* 床尾在西 → 枕朝东 */
                  else if (lget(lx, y, lz + 1) === B_BED_FOOT) bedRot = 0; /* 床尾在南 → 枕朝北 */
                  else if (lget(lx, y, lz - 1) === B_BED_FOOT) bedRot = 2; /* 床尾在北 → 枕朝南 */
                }
                pushBedBox(A, wx, y, wz, b.thin, ae, atlas,
                    lsky(lx, y, lz)/15, lblk(lx, y, lz)/15, bedRot);
                continue;
              }
              if (b.wall) { // 火把(wall 全表唯一): 专用小盒 pushTorch(MC 同款)
                /* 贴墙取向: 底下无实心支承 → 按固定优先级(+x/-x/+z/-z, 与
                   cascade NEIGH_HOR 同序)取首个实心水平邻, 小盒底面贴该墙
                   +外倾旋转; 支承判据镜像 CascadeCore mkPolicy.isSupport
                   (单一权威在彼处, 此处只读同一 BLOCKS 派生)。
                   取向不存档——同世界状态必同取向(确定性重放红线) */
                const sup = (nid) => !!(nid !== 0 && BLOCKS[nid] && BLOCKS[nid].solid !== false);
                const onBase = sup(lget(lx, y - 1, lz));
                let lean = null;
                if (!onBase) {
                  if (sup(lget(lx + 1, y, lz))) lean = {ax: 0, d: 1};
                  else if (sup(lget(lx - 1, y, lz))) lean = {ax: 0, d: -1};
                  else if (sup(lget(lx, y, lz + 1))) lean = {ax: 1, d: 1};
                  else if (sup(lget(lx, y, lz - 1))) lean = {ax: 1, d: -1};
                }
                pushTorch(A, wx, y, wz, atlasTileOf(ae, [0, 0, 1]), atlas.cols, atlas.rows,
                    lsky(lx, y, lz)/15, lblk(lx, y, lz)/15, lean, onBase);
                continue;
              }
              if (b.gateSign) { // 门额牌(gateSign 旗标): 薄板小盒(轴向泛化, 火把 lean 现算同构)
                /* 底面剔除判据=torch cullDown 同款: 脚下 solid 邻(牌贴横梁形态,
                   贴实剔除防 z-fight); 悬空则底面照绘 */
                const nid = lget(lx, y - 1, lz);
                const onBase = !!(nid !== 0 && BLOCKS[nid] && BLOCKS[nid].solid !== false);
                /* 薄轴现算(零存储, 门朝向/火把 lean 现算同构): 东西邻(x±1)任一
                   实心(solid!==false 判据同 onBase) → 墙沿 x, 板贴北缘薄 z、图案
                   面朝北; 东西邻全空 → 恒等既有几何(贴西缘薄 x、图案面朝西) */
                const isSolid = (n) => !!(n !== 0 && BLOCKS[n] && BLOCKS[n].solid !== false);
                const wallAlongX = isSolid(lget(lx - 1, y, lz)) || isSolid(lget(lx + 1, y, lz));
                pushGateSign(A, wx, y, wz, lx, lz, b.thin, ae, atlas, lget, lsky, lblk, onBase,
                    wallAlongX);
                continue;
              }
              if (b.campfire) { // 篝火(campfire 旗标两态 81/82): 多部件图集通道(UI 定稿 §4.1 v1.10)
                /* 部件表接线(CF_PARTS=方案 §4, ADR 0020 静态驻 chunk 批):
                   织席 2×2+炭堆两盒=静态件 6; 取光两态分口径: 熄灭态取面
                   朝向邻格(挡光格自身格恒 0, ADR 0012 T4 同构), 燃烧态取
                   自身格(light 15 自亮)——全部件逐面同一口径 */
                pushCampfireParts(A, wx, y, wz, lx, lz, ae, atlas,
                    lsky, lblk, b.campfire === 'out');
                continue;
              }
              if (b.rail) { // 锈蚀轨道(rail 旗标, T-FOR-12): 平铺路径不入十字面片
                /* 取向现算(零存档, 火把 lean 同构固定优先序): ±x 邻轨在 →
                   沿 x; 否则 ±z 邻轨在 → 沿 z; 孤轨缺省沿 x。走实心通道
                   (锈轨不透明, 顶点色供 blockMat), atlas 只供 UV 取格 */
                const railX = lget(lx + 1, y, lz) === id || lget(lx - 1, y, lz) === id;
                const railZ = lget(lx, y, lz + 1) === id || lget(lx, y, lz - 1) === id;
                pushRail(S, wx, y, wz, id, b.thin,
                    0.92 + hashRand(wx * 3 + wz, y) * 0.24, ae, atlas,
                    lsky(lx, y, lz) / 15, lblk(lx, y, lz) / 15,
                    railX || !railZ);
                continue;
              }
              pushCross(A, wx, y, wz, atlasTileOf(ae, [0, 0, 1]), atlas.cols, atlas.rows,
                  lsky(lx, y, lz)/15, lblk(lx, y, lz)/15);
              continue;
            }
            for (let f=0; f<6; f++) {
              const face = FACES[f];
              const nx = lx+face.dir[0]; const ny = y+face.dir[1]; const nz = lz+face.dir[2];
              const nid = lget(nx, ny, nz);
              const nb = nid!==0 ? BLOCKS[nid] : null;
              if (nb && SHAPE_POLICY.occludesUnitFace(nid)) continue; // 不透明整块才剔(细件算非实心, C3 §6.2)
              const tile = atlasTileOf(ae, face.dir);
              const tc = tile % atlas.cols; const tr = Math.floor(tile / atlas.cols);
              const fSky = lsky(nx, ny, nz)/15; const fBlk = lblk(nx, ny, nz)/15;
              for (let c=0; c<4; c++) {
                const cor = face.corners[c];
                A.positions.push(wx+cor[0], y+cor[1], wz+cor[2]);
                A.normals.push(face.dir[0], face.dir[1], face.dir[2]);
                const uv = faceUV(face.dir, cor);
                // 画布 y 向下、纹理 v 向上: 第 0 行格占 v 最高段(与 tileUV 同换算)
                A.uvs.push((tc+uv[0])/atlas.cols, (atlas.rows-1-tr+uv[1])/atlas.rows);
                A.sky.push(fSky);
                A.block.push(fBlk);
              }
              A.indices.push(A.n, A.n+1, A.n+2, A.n+2, A.n+1, A.n+3);
              A.n += 4;
            }
            continue;
          }
          if (b.thin) { // 引线 / 压力板 / 床(顶点光取自身格, §4.1)
            /* T-W12⑦: hashRand 实域 [0,0.5) 铺回设计区间, tint 实域 [0.92,1.04) */
            pushThin(S, wx, y, wz, id, b.thin, 0.92 + hashRand(wx*3+wz, y)*0.24,
                lsky(lx, y, lz)/15, lblk(lx, y, lz)/15);
            continue;
          }
          if (b.tnt) { // TNT: 走贴图通道
            for (let f=0; f<6; f++) {
              const face = FACES[f];
              const nx = lx+face.dir[0]; const ny = y+face.dir[1]; const nz = lz+face.dir[2];
              const nid = lget(nx, ny, nz);
              const nb = nid!==0 ? BLOCKS[nid] : null;
              if (nb && SHAPE_POLICY.occludesUnitFace(nid)) continue; // 不透明整块才剔(细件算非实心, C3 §6.2)
              // 顶/底/侧 (0 号格是 mipmap 缓冲垫)
              const tileV = face.dir[1]===1 ? tiles-1 : (face.dir[1]===-1 ? tiles-2 : tiles-3);
              const fSky = lsky(nx, ny, nz)/15; const fBlk = lblk(nx, ny, nz)/15;
              for (let c=0; c<4; c++) {
                const cor = face.corners[c];
                T.positions.push(wx+cor[0], y+cor[1], wz+cor[2]);
                T.normals.push(face.dir[0], face.dir[1], face.dir[2]);
                const uv = faceUV(face.dir, cor);
                T.uvs.push(uv[0], (tileV+uv[1])/tiles);
                T.sky.push(fSky);
                T.block.push(fBlk);
              }
              T.indices.push(T.n, T.n+1, T.n+2, T.n+2, T.n+1, T.n+3);
              T.n += 4;
            }
            continue;
          }
          const isGlass = !!b.glass;
          for (let f=0; f<6; f++) {
            const face = FACES[f];
            const nx = lx+face.dir[0]; const ny = y+face.dir[1]; const nz = lz+face.dir[2];
            const nid = lget(nx, ny, nz);
            const nb = nid!==0 ? BLOCKS[nid] : null;
            let target;
            if (isGlass) {
              /* 玻璃对着细件照显面(C3 §6.2: 原 !thin&&!pane 剔式保持,
                 只加细件例外——玻璃挨着半砖, 上半张脸露着) */
              if (nb && !nb.thin && !nb.pane && !SHAPE_POLICY.isDetail(nid)) continue;
              target = G;
            } else {
              if (nb && SHAPE_POLICY.occludesUnitFace(nid)) continue; // 不透明整块才剔(细件算非实心, C3 §6.2)
              target = S;
            }
            const col = faceColor(id, face.dir);
            // T-W12⑧: 系数随实域重标定 ×0.24(设计至 1.04), 玻璃恒 1 不动
            const tint = isGlass ? 1 : (0.92 + hashRand(wx*3+wz, y)*0.24);
            const fSky = lsky(nx, ny, nz)/15; const fBlk = lblk(nx, ny, nz)/15;
            for (let c=0; c<4; c++) {
              const cor = face.corners[c];
              target.positions.push(wx+cor[0], y+cor[1], wz+cor[2]);
              target.normals.push(face.dir[0], face.dir[1], face.dir[2]);
              target.colors.push(col[0]*tint, col[1]*tint, col[2]*tint);
              target.sky.push(fSky);
              target.block.push(fBlk);
            }
            target.indices.push(target.n, target.n+1, target.n+2, target.n+2, target.n+1, target.n+3);
            target.n += 4;
            uvPad(target); // 实心面 uvs 槽对齐(玻璃 G 无 uvs 零开销)
          }
        }
      }
    }
    return {solid: S.n>0 ? S : null, glass: G.n>0 ? G : null, tnt: T.n>0 ? T : null, atlas: A.n>0 ? A : null};
  }

  return {meshChunk};
})();
