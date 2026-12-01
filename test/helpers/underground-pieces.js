'use strict';
/* ============================================================
   T-FOR-10 地下批 A 申报几何表 (underground-pieces, 测试辅助件, 非 js/ 模块)
   ------------------------------------------------------------
   票: T-FOR-10(impl-plan §B.3 :269-271) advBuildUndergroundCarve 实体化
   (U 批 A 只掏不加件)+标准件 advBuildShaft。本表 = 红测对 U 稿 B.1~B.4
   空间清单的逐条抄录(现场重核行号见各条 src 注), 内容坐标书写 = U 稿
   480 世界系减 160(junction-registry/loot-registry 同口径), 160² 钉档
   o=(0,0) 恒等书写值, 480² 世界像 = 书写值 + ADV_O。
   (订正批 2026-12-01 · T-FOR-10 重派评审登记②: 本文件 U 稿行号引用全表
   −2, 对齐 spec-fix 9cf8867 后行位; 评审逐值核过 9cf8867 不动 B 节)
   件粒度 = E-8 小档裁剪的判据单元(impl-plan §C E-8: 整件足迹在该档
   世界内且不压带足迹才生成): 每件 fp = 申报足迹闭矩形 [x1,z1,x2,z2],
   E-8 门逐件过 advOnOpenLand(世界坐标)。160² 生成集/裁剪集按
   ADV_EDGE_GEOM 带足迹实测: 生成 = lampCoal/carTN_C/slopeE/ringN/
   E3/goldE/E4/J2, 裁剪 = lampIron/carTN_I/slopeW/faceW/E1/E2/toolRoom
   (西厅 TN-I 落西带深水足迹 = E-8 原例; 东工具房 x≥128 落东带足迹)。
   批 A 不掏的相邻件(11/12/P1 的票)进 KEEP 表作负面探针: 支架门口两个、
   TN-V 接口厅、西径开口(P1)、P2 北径预留口(落石封墙=加件, 归 12)。
   走通探针: advU10Walkable 以「列图 + 4 邻 + 站位差 ≤1 + 净空 ≥2 格
   空气」做 1 格级双向可走 BFS(U 稿 B.13 U2/读法约定 :23), 全部斜边的
   内部逐格体素化不钉(规格只钉端点/折点/路点/坡率), 由端点+路点+
   连通+坡率夹住实现自由度。
   interface: ADV_U_PIECES(15 件) · ADV_U_AIR(逐件 air 矩形簇) ·
     ADV_U_KEEP(批 A 必须保持实心的负面探针格) · ADV_U_DIAG(斜边
     端点/折点/路点) · advU10E4StandY(E4 站位表) · advU10AirCells() ·
     advU10ColumnMap(cells) · advU10Walkable(colMap, fromCols, toCols) ·
     advU10InFp(x, z, fp) · advU10RectsHit(x0, z0, x1, z1, pieces)
   依赖: 无(纯数据+纯函数, 零 require——同单测/建场专题两测件共享)。
   可测性: 本文件即被两测件 require, 自身零副作用。
   ============================================================ */

/* ---------- 15 件申报足迹(内容坐标; fp = [x1, z1, x2, z2] 闭矩形) ---------- */
const ADV_U_PIECES = [
  {id: 'lampCoal', fp: [121, 53, 124, 56], label: 'U-00 煤硐灯房(含开口行 z53)',
    src: 'U稿 B.1 :183 灯房 x[281,284]xz[214,216] + 开口(282..283,13~15,z213|214)'},
  {id: 'lampIron', fp: [8, 50, 10, 53], label: 'U-00 铁硐灯房(含开口行 z50)',
    src: 'U稿 B.1 :196 灯房 x[168,170]xz[211,213] + 开口(169..170,12~14,z210|211)'},
  {id: 'carTN_C', fp: [110, 44, 123, 51], label: 'U-01 车场 TN-C(含南门 z50|51)',
    src: 'U稿 B.2 :223 车场 x[270,283]xz[204,210] + :226 南门(270..271,13~15,z210|211)'},
  {id: 'slopeE', fp: [124, 44, 125, 50], label: 'U-01 东坡两条',
    src: 'U稿 B.2 :226 (284..285, z204~205)与(z209~210), 站位 x284=12 x285=11'},
  {id: 'toolRoom', fp: [126, 43, 131, 50], label: 'U-01 东工具房',
    src: 'U稿 B.2 :227 x[286,291]xz[203,210] 地板10 空气11~13'},
  {id: 'ringN', fp: [112, 37, 123, 44], label: 'U-01 北环巷(含北壁两口 z43|44)',
    src: 'U稿 B.2 :228-229 外沿 x[272,283]xz[197,203] 巷宽2 中央柱实心 + 两口'},
  {id: 'carTN_I', fp: [6, 41, 17, 47], label: 'U-02 车场 TN-I(含南门/东北门/东南门)',
    src: 'U稿 B.3 :253-256 车场 x[166,176]xz[201,206] + 三门行(支架门 z48 归 11 不掏)'},
  {id: 'slopeW', fp: [3, 41, 5, 46], label: 'U-02 北坡南坡(中柱实心)',
    src: 'U稿 B.3 :257 (x163..165, z201~202)与(z205~206), 石柱 x[163,165]xz[203,204]'},
  {id: 'faceW', fp: [0, 41, 2, 46], label: 'U-02 西掌子面',
    src: 'U稿 B.3 :258 x[160,162]xz[201,206] 地板8 空气9~11'},
  {id: 'E1', fp: [16, 35, 59, 43], label: '家下环 E1(TN-V西门到TN-I东北门)',
    src: 'U稿 B.4 :284 西门(218|219,3~5,z195~196)折(196,200)东北门(176|177,11~13,z202~203)'},
  {id: 'E2', fp: [16, 44, 77, 53], label: '家下环 E2(TN-I东南门到J2西门)',
    src: 'U稿 B.4 :285 东南门(176|177,11~13,z204~205)折(214,207)J2西门(236|237,13~15,z211~213)'},
  {id: 'E3', fp: [63, 35, 81, 49], label: '家下环 E3(TN-V东门到J2北门)',
    src: 'U稿 B.4 :285 东门(223|224,3~5,z195~196)折(236,201)J2北门(239..241,13~15,z208|209)'},
  {id: 'goldE', fp: [67, 33, 70, 37], label: '金腔-E 盲龛(含开口行 z37)',
    src: 'U稿 B.4 :286 x[227,230]xz[193,196] 开口(228..229,z196|197) 2宽2高 地板=E3路面'},
  {id: 'E4', fp: [83, 51, 111, 53], label: '家下环 E4(J2东门到TN-C南门 trench)',
    src: 'U稿 B.4 :289 沿 z[211,213] 向东 + 站位表 x244..271(南墙 z211 行归车场, 只南门/支架门开口)'},
  {id: 'J2', fp: [76, 48, 84, 55], label: '岔口厅 J2(含西门/北门/东门行)',
    src: 'U稿 B.4 :286 x[237,243]xz[209,215] 地板12 空气13~15 三门(236|237)(239..241,z208|209)(243|244)'},
];

/* ---------- 逐件 air 矩形簇 {x1,z1,x2,z2,y0,y1}(内容坐标, 端点含) ----------
   轴对齐件逐格钉死(红测 cell-exact 面); 斜边(E1/E2/E3)只钉门洞行——
   内部体素化由 ADV_U_DIAG 路点+走通探针夹住, 不在本表。 */
const ADV_U_AIR = {
  lampCoal: [
    {x1: 121, z1: 54, x2: 124, z2: 56, y0: 13, y1: 15}, /* 灯房腔 地板12 空气13~15 */
    {x1: 122, z1: 53, x2: 123, z2: 53, y0: 13, y1: 15}, /* 硐道侧开口 z=213|214 */
  ],
  lampIron: [
    {x1: 8, z1: 51, x2: 10, z2: 53, y0: 12, y1: 14}, /* 灯房腔 地板11 空气12~14 */
    {x1: 9, z1: 50, x2: 10, z2: 50, y0: 12, y1: 14}, /* 硐道侧开口 z=210|211 */
  ],
  carTN_C: [
    {x1: 110, z1: 44, x2: 123, z2: 50, y0: 13, y1: 15}, /* 车场 地板12 空气13~15 */
    {x1: 110, z1: 51, x2: 111, z2: 51, y0: 13, y1: 15}, /* 南门(E4)开口 2 宽 */
  ],
  slopeE: [
    {x1: 124, z1: 44, x2: 124, z2: 45, y0: 12, y1: 14}, /* x284 站位12 */
    {x1: 124, z1: 49, x2: 124, z2: 50, y0: 12, y1: 14},
    {x1: 125, z1: 44, x2: 125, z2: 45, y0: 11, y1: 13}, /* x285 站位11 */
    {x1: 125, z1: 49, x2: 125, z2: 50, y0: 11, y1: 13},
  ],
  toolRoom: [
    {x1: 126, z1: 43, x2: 131, z2: 50, y0: 11, y1: 13}, /* 工具房 地板10 空气11~13 */
  ],
  ringN: [
    /* 西腿 x112..113: z43→13 z42→13 z41→12 z40→12 z39→11 z38→11 z37→10 */
    {x1: 112, z1: 42, x2: 113, z2: 43, y0: 13, y1: 15},
    {x1: 112, z1: 40, x2: 113, z2: 41, y0: 12, y1: 14},
    {x1: 112, z1: 38, x2: 113, z2: 39, y0: 11, y1: 13},
    {x1: 112, z1: 37, x2: 113, z2: 37, y0: 10, y1: 12},
    /* 北腿 x114..121(腿外段; 角格归两腿表) z37..38 站位10 */
    {x1: 114, z1: 37, x2: 121, z2: 38, y0: 10, y1: 12},
    /* 东腿 x122..123 对称升回 z43 的 13 */
    {x1: 122, z1: 37, x2: 123, z2: 37, y0: 10, y1: 12},
    {x1: 122, z1: 38, x2: 123, z2: 39, y0: 11, y1: 13},
    {x1: 122, z1: 40, x2: 123, z2: 41, y0: 12, y1: 14},
    {x1: 122, z1: 42, x2: 123, z2: 43, y0: 13, y1: 15},
    /* 北壁两口 (272..273 与 282..283, 13~15, z=203|204) */
    {x1: 112, z1: 43, x2: 113, z2: 44, y0: 13, y1: 15},
    {x1: 122, z1: 43, x2: 123, z2: 44, y0: 13, y1: 15},
  ],
  carTN_I: [
    {x1: 6, z1: 41, x2: 16, z2: 46, y0: 11, y1: 13}, /* 车场 地板10 空气11~13 */
    {x1: 9, z1: 47, x2: 10, z2: 47, y0: 11, y1: 13}, /* 南门开口(z=206|207) */
    {x1: 17, z1: 42, x2: 17, z2: 43, y0: 11, y1: 13}, /* 东北门(E1) x=176|177 */
    {x1: 17, z1: 44, x2: 17, z2: 45, y0: 11, y1: 13}, /* 东南门(E2) */
  ],
  slopeW: [
    {x1: 3, z1: 41, x2: 3, z2: 42, y0: 9, y1: 11}, /* x163 站位9 */
    {x1: 3, z1: 45, x2: 3, z2: 46, y0: 9, y1: 11},
    {x1: 4, z1: 41, x2: 5, z2: 42, y0: 10, y1: 12}, /* x164..165 站位10 */
    {x1: 4, z1: 45, x2: 5, z2: 46, y0: 10, y1: 12},
  ],
  faceW: [
    {x1: 0, z1: 41, x2: 2, z2: 46, y0: 9, y1: 11}, /* 西掌子面 地板8 空气9~11 */
  ],
  E1: [
    {x1: 58, z1: 35, x2: 59, z2: 36, y0: 3, y1: 5}, /* 西门(TN-V 侧端) */
    {x1: 16, z1: 42, x2: 17, z2: 43, y0: 11, y1: 13}, /* 东北门(TN-I 侧端) */
  ],
  E2: [
    {x1: 16, z1: 44, x2: 17, z2: 45, y0: 11, y1: 13}, /* 东南门(TN-I 侧端) */
    {x1: 76, z1: 51, x2: 77, z2: 53, y0: 13, y1: 15}, /* J2 西门 */
  ],
  E3: [
    {x1: 63, z1: 35, x2: 64, z2: 36, y0: 3, y1: 5}, /* 东门(TN-V 侧端) */
    {x1: 79, z1: 48, x2: 81, z2: 49, y0: 13, y1: 15}, /* J2 北门(z=208|209) */
  ],
  /* 金腔-E: 地板与所在 x 的 E3 路面石头层共面(E3 站位 4/5/5/6 = B.4 :286
     「站位 4~6」, 空气 [站位,站位+1] 净空恰 2, 平接无落差; 坡率出处 B.4 :285
     每 2 格 +1) + 开口行 z37 [5,6] */
  goldE: [
    {x1: 67, z1: 33, x2: 67, z2: 36, y0: 4, y1: 5},
    {x1: 68, z1: 33, x2: 68, z2: 36, y0: 5, y1: 6},
    {x1: 69, z1: 33, x2: 69, z2: 36, y0: 5, y1: 6},
    {x1: 70, z1: 33, x2: 70, z2: 36, y0: 6, y1: 7},
    {x1: 68, z1: 37, x2: 69, z2: 37, y0: 5, y1: 6},
  ],
  E4: [], /* E4 air = advU10E4StandY 站位表逐列生成, 见 advU10E4Air() */
  J2: [
    {x1: 77, z1: 49, x2: 83, z2: 55, y0: 13, y1: 15}, /* 厅腔 地板12 空气13~15 */
    {x1: 76, z1: 51, x2: 76, z2: 53, y0: 13, y1: 15}, /* 西门墙行 x=236 */
    {x1: 79, z1: 48, x2: 81, z2: 48, y0: 13, y1: 15}, /* 北门墙行 z=208 */
    {x1: 84, z1: 51, x2: 84, z2: 53, y0: 13, y1: 15}, /* 东门墙行 x=244(E4 首列同格) */
  ],
};

/* E4 站位表(U稿 B.4 :289 逐字): 内容 x84→13 · 85~86→12 · 87~88→11 ·
   89~102→10 · 103~104→11 · 105~106→12 · 107~111→13 */
function advU10E4StandY(x) {
  if (x === 84) return 13;
  if (x <= 86) return 12;
  if (x <= 88) return 11;
  if (x <= 102) return 10;
  if (x <= 104) return 11;
  if (x <= 106) return 12;
  return 13;
}
function advU10E4Air() {
  const out = [];
  for (let x = 84; x <= 111; x++) {
    const y = advU10E4StandY(x);
    out.push({x1: x, z1: 51, x2: x, z2: 53, y0: y, y1: y + 2});
  }
  return out;
}

/* 批 A 必须保持实心的负面探针格 {x1,z1,x2,z2,y0,y1}(掏了即红):
   支架门口两个归 T-FOR-11(advBuildAdit); TN-V 接口厅归 11(批 B, 山洞后掏);
   西南角开口归 P1 西径; P2 北径预留口 = 落石封墙填实(加件归 12), 批 A 不掏;
   车场南墙行 z51 只许南门(110..111)/支架门(122, 归 11)两处开口。 */
const ADV_U_KEEP = [
  {id: '支架门煤 (282,13~14,211)', x1: 122, z1: 51, x2: 122, z2: 51, y0: 13, y1: 14,
    src: 'U稿 B.1 :184'},
  {id: '支架门铁 (169,12~13,208)', x1: 9, z1: 48, x2: 9, z2: 48, y0: 12, y1: 13,
    src: 'U稿 B.1 :198'},
  {id: 'TN-V 接口厅样点 (221,3,194)', x1: 61, z1: 34, x2: 61, z2: 34, y0: 3, y1: 5,
    src: 'U稿 B.4 :282 归 T-FOR-11 批 B'},
  {id: 'TN-V 北口行 (220..222,z=192|193)', x1: 60, z1: 32, x2: 62, z2: 33, y0: 2, y1: 4,
    src: 'U稿 B.4 :283 归 11(穴室壁归 advBuildCave)'},
  {id: '西南角西径开口 (166..167,z=207)', x1: 6, z1: 47, x2: 7, z2: 47, y0: 11, y1: 13,
    src: 'U稿 B.3 :259 归 P1 西径(B.13 批 A 的西径属后票)'},
  {id: 'P2 北径预留口 (276..279,z=195~196)', x1: 116, z1: 35, x2: 119, z2: 36, y0: 10, y1: 12,
    src: 'U稿 B.2 :230 落石封墙填实, 隧道不做'},
  {id: '车场南墙行 (272..281,z=211)', x1: 112, z1: 51, x2: 121, z2: 51, y0: 13, y1: 15,
    src: 'U稿 B.2 :223 南墙整行实心只开两处'},
];

/* 斜边路点(U稿 B.4 :295 路段家向石=已申报的路径格)与折点(:284/:285/:287):
   doors = 与 ADV_U_AIR 同格的端点列; bend = 折点; via = 路点列。
   走通探针从 doors.from 走到 doors.to, 路点/折点作必经空气样点。 */
const ADV_U_DIAG = {
  E1: {
    from: [[58, 35], [58, 36], [59, 35], [59, 36]],
    to: [[16, 42], [16, 43], [17, 42], [17, 43]],
    bend: [36, 40], via: [[50, 38], [40, 39], [31, 41], [21, 42]],
    yFrom: 3, yTo: 11, rate: '每5格+1(端点钉死, 内部坡率不逐格钉)',
  },
  E2: {
    from: [[16, 44], [16, 45], [17, 44], [17, 45]],
    to: [[76, 51], [76, 52], [76, 53], [77, 51], [77, 52], [77, 53]],
    bend: [54, 47],
    via: [[28, 45], [39, 46], [49, 47], [58, 48], [67, 50], [75, 52]],
    yFrom: 11, yTo: 13, rate: '11→13(端点钉死, 坡率稿未给)',
  },
  E3: {
    from: [[63, 35], [63, 36], [64, 35], [64, 36]],
    to: [[79, 48], [79, 49], [80, 48], [80, 49], [81, 48], [81, 49]],
    bend: [76, 41], via: [[76, 41]],
    yFrom: 3, yTo: 13, rate: '每2格+1(端点钉死: 东门3 折点9 北门13)',
  },
};

/* ---------- 枚举与探针(纯函数) ---------- */
function advU10InFp(x, z, fp) {
  return x >= fp[0] && x <= fp[2] && z >= fp[1] && z <= fp[3];
}
function advU10FpHit(x0, z0, x1, z1, fp) {
  return x0 <= fp[2] && x1 >= fp[0] && z0 <= fp[3] && z1 >= fp[1];
}
/* 查询矩形命中了哪些件(逐件 E-8 门的桩与申报足迹自检共用) */
function advU10RectsHit(x0, z0, x1, z1, pieces) {
  const out = [];
  for (const p of pieces) {
    if (advU10FpHit(x0, z0, x1, z1, p.fp)) out.push(p.id);
  }
  return out;
}
/* 全表 air 格枚举: [x, y, z, pieceId](E4 逐列展开; 金腔由消费方按 E3 坡面另断) */
function advU10AirCells() {
  const out = [];
  const push = (x, y, z, id) => out.push([x, y, z, id]);
  for (const id of Object.keys(ADV_U_AIR)) {
    for (const r of ADV_U_AIR[id]) {
      for (let x = r.x1; x <= r.x2; x++) {
        for (let z = r.z1; z <= r.z2; z++) {
          for (let y = r.y0; y <= r.y1; y++) push(x, y, z, id);
        }
      }
    }
  }
  for (const r of advU10E4Air()) {
    for (let z = r.z1; z <= r.z2; z++) {
      for (let y = r.y0; y <= r.y1; y++) push(r.x1, y, z, 'E4');
    }
  }
  return out;
}
/* keep 格枚举: [x, y, z, keepId] */
function advU10KeepCells() {
  const out = [];
  for (const r of ADV_U_KEEP) {
    for (let x = r.x1; x <= r.x2; x++) {
      for (let z = r.z1; z <= r.z2; z++) {
        for (let y = r.y0; y <= r.y1; y++) out.push([x, y, z, r.id]);
      }
    }
  }
  return out;
}
/* 列图: Map "x,z" → {yLo, yHi}(该列被掏空气的最低/最高层) */
function advU10ColumnMap(cells) {
  const m = new Map();
  for (const c of cells) {
    const k = c[0] + ',' + c[2];
    const cur = m.get(k);
    if (!cur) m.set(k, {yLo: c[1], yHi: c[1]});
    else {
      if (c[1] < cur.yLo) cur.yLo = c[1];
      if (c[1] > cur.yHi) cur.yHi = c[1];
    }
  }
  return m;
}
/* 1 格级双向可走 BFS(读法约定 :23 + B.13 U2): 节点=列, 4 邻, 站位差 ≤1,
   净空 ≥2 格空气(站位与站位+1 都是掏空层); 全部在给定的列集合内走。 */
function advU10Walkable(colMap, fromCols, toCols, nodeFilter) {
  const key = (x, z) => x + ',' + z;
  const goals = new Set(toCols.map((c) => key(c[0], c[1])));
  const start = [];
  for (const c of fromCols) {
    if (colMap.has(key(c[0], c[1])) && (!nodeFilter || nodeFilter(c[0], c[1]))) {
      start.push(c);
    }
  }
  if (start.length === 0) return {ok: false, why: '起点列未被掏'};
  const seen = new Set();
  const queue = start.map((c) => key(c[0], c[1]));
  for (const k of queue) seen.add(k);
  while (queue.length) {
    const k = queue.shift();
    if (goals.has(k)) return {ok: true};
    const [x, z] = k.split(',').map(Number);
    const cur = colMap.get(k);
    if (cur.yHi - cur.yLo < 1) continue; /* 净空不足(少于 2 格空气)不前进 */
    for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nk = key(x + d[0], z + d[1]);
      if (seen.has(nk) || !colMap.has(nk)) continue;
      if (nodeFilter && !nodeFilter(x + d[0], z + d[1])) continue;
      const nxt = colMap.get(nk);
      if (Math.abs(nxt.yLo - cur.yLo) > 1) continue; /* 1 格级 */
      seen.add(nk);
      queue.push(nk);
    }
  }
  return {ok: false, why: '走通链断(1 格级 BFS 到不了终点列)'};
}

module.exports = {
  ADV_U_PIECES, ADV_U_AIR, ADV_U_KEEP, ADV_U_DIAG,
  advU10E4StandY, advU10E4Air, advU10InFp, advU10FpHit, advU10RectsHit,
  advU10AirCells, advU10KeepCells, advU10ColumnMap, advU10Walkable,
};
