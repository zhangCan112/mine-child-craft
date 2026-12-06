'use strict';
/* ============================================================
   D5 原型 · 人物细节候选皮肤（设计工具，非交付物，不进产线）
   ------------------------------------------------------------
   用途: 给 D5 设计稿出示意图——用仓库真实的 three.min.js +
   js/mob-look-kit.js 渲染「现状 / 同密度重绘 / 加立体件 / 提密度」
   四个候选, 核对观感后再写规格。
   像素画法: 字符画 (1× 逻辑分辨率) + 调色板; 提密度档把同一张
   字符画每格放成 2×2, 再叠一层「半像素细节」字符画。
   依赖: js/mob-look-kit.js 先载 (declare / regions)。
   ============================================================ */
(function () {
  if (typeof MobLookKit === 'undefined') return;
  const MK = MobLookKit;

  /* 调色板: 身份锚 = js/mob-look/player.js:46-58 原值; 其余为派生明暗档 */
  const PAL = {
    S: [240, 194, 151], s: [212, 166, 126], L: [250, 218, 186],   // 肤 / 肤影 / 肤亮
    H: [90, 58, 34], h: [64, 40, 22], i: [124, 86, 54],          // 发 / 发影 / 发亮
    C: [232, 100, 44], c: [196, 79, 31], x: [248, 142, 84], v: [160, 62, 24], // 帽 / 帽影 / 帽亮 / 帽檐底
    T: [79, 143, 221], t: [58, 108, 176],                        // 衫 / 衫影
    P: [46, 74, 143], p: [32, 54, 106], q: [72, 104, 180],       // 裤 / 裤影 / 裤亮
    E: [47, 50, 56], e: [29, 31, 36], m: [112, 116, 126],        // 鞋 / 鞋影 / 鞋亮
    W: [224, 228, 234],                                         // 扣子 / 鞋舌
    B: [217, 79, 79], b: [176, 57, 57], k: [240, 126, 120],      // 背包 / 影 / 亮
    R: [138, 50, 50], r: [108, 36, 36],                         // 背带 / 背带影
    D: [42, 42, 51], X: [235, 235, 245], K: [245, 160, 140], M: [172, 82, 76], // 眼线 / 眼白 / 红晕 / 嘴
    N: [70, 118, 196],                                          // 瞳 / 帽徽
  };

  /* 字符画落笔: rows 为 1× 逻辑分辨率; d = 密度 (每逻辑格 d×d 纹素) */
  function st(g, r, rows, ox, oy, d) {
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const c = PAL[row[x]];
        if (!c) continue;
        for (let j = 0; j < d; j++) {
          for (let i = 0; i < d; i++) g.px(r[0] + (ox + x) * d + i, r[1] + (oy + y) * d + j, c);
        }
      }
    }
  }
  /* 半像素细节: rows 已是 2× 分辨率, 直接落 */
  function st2(g, r, rows, ox, oy) {
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const c = PAL[row[x]];
        if (c) g.px(r[0] + ox + x, r[1] + oy + y, c);
      }
    }
  }
  const mir = (rows) => rows.map((s) => s.split('').reverse().join(''));
  const check = (name, rows, w) => {
    rows.forEach((s, i) => {
      if (s.length !== w) throw new Error('D5 原型字符画宽度不对: ' + name + ' 第 ' + i + ' 行 ' + s.length + ' ≠ ' + w);
    });
  };
  const rep = (n, s) => new Array(n).fill(s);

  /* ================= 1× 逻辑分辨率设计图 ================= */
  /* 头正面 8×8: 帽 / 帽檐线 / 刘海 / 眉 / 眼(2 行) / 红晕 + 嘴 / 下巴 */
  const FACE = [
    'CCCCCCCC',
    'cccccccc',
    'HiHHHiHH',
    'sHSSSSHs',
    'sXDSSDXs',
    'sDDssDDs',
    'sKSMMSKs',
    'sSSSSSSs',
  ];
  /* 头左面 (列 0 = 脸侧; 右面取镜像) */
  const HEAD_SIDE = [
    'CCCCCCCC',
    'cccccccc',
    'HHHHHHHH',
    'iHHHHHHH',
    'SsHHHHHh',
    'SSSSSSSS',
    'SSSSSSSS',
    'sSSSSSSs',
  ];
  const HEAD_BACK = [
    'CCCCCCCC',
    'cccccccc',
    'HHHiHHHH',
    'HHHHHHHH',
    'hHHHHHHh',
    'SSSSSSSS',
    'SSSSSSSS',
    'sSSSSSSs',
  ];
  /* 身正面 8×12: 领口 / 背带 + 扣 / 下摆 */
  const BODY_FRONT = [
    'TTtSStTT',
    'RTTttTTR',
    'RTTTTTTR',
    'RTWTTWTR',
    'RTTTTTTR',
    'RTTTTTTR',
    'RTTTTTTR',
    'RTTTTTTR',
    'TTTTTTTT',
    'TTTTTTTT',
    'TTTTTTTT',
    'tttttttt',
  ];
  const BODY_BACK_FLAT = rep(1, 'TTTTTTTT').concat([ /* 背包平涂档 */
    'TRRRRRRT',
    'TRTTTTRT',
    'TkBBBBbT',
    'TBBBBbbT',
    'TbbbbbbT',
    'TBBBBbbT',
    'TBWBBWbT',
    'TBBBBbbT',
    'TBBBBbbT',
    'TbbbbbbT',
    'tttttttt',
  ]);
  const BODY_BACK_3D = ['TTTTTTTT', 'TRRRRRRT'].concat( /* 立体背包档: 背面只剩背带 */
      rep(6, 'TRTTTTTR'), rep(3, 'TTTTTTTT'), ['tttttttt']);
  const BODY_SIDE = rep(11, 'TTTT').concat(['tttt']);
  /* 臂 4×12: 袖 4 行 / 袖口 1 行 / 手 7 行 */
  const ARM = rep(4, 'TTTT').concat(['tttt', 'LSSs'], rep(6, 'SSSs'), ['ssss']);
  /* 腿 4×12 (逐面): 裤 8 行 / 裤脚 1 行 / 鞋 3 行 (末行 = 鞋底) */
  const LEG_F = ['PPPp', 'PPPp', 'PPPp', 'qqPp'].concat(rep(4, 'PPPp'),
      ['pppp', 'EEEe', 'mEEe', 'mmmm']);
  const LEG_B = rep(8, 'PPPp').concat(['pppp', 'EEEe', 'EEEe', 'mmmm']);
  const LEG_S = rep(8, 'PPPp').concat(['pppp', 'mEEe', 'EEEe', 'mmmm']);

  /* 立体件贴图 (1× 逻辑; 立体件自身的面) */
  const CROWN_FRONT = ['CCCCCCCCCC', 'CCCCNNCCCC', 'cccccccccc'];
  const CROWN_SIDE = ['xxxxxxxxxx', 'CCCCCCCCCC', 'cccccccccc'];
  const CROWN_TOP = ['xxxxxxxxxx', 'CCCCvvCCCC', 'CCCCvvCCCC'].concat(rep(6, 'CCCCccCCCC'), ['xxxxxxxxxx']);
  const BRIM_TOP = ['xxxxxxxxx', 'ccccccccc'];
  const PACK_BACK = [
    'kkBBBB',
    'BBBBbb',
    'bbbbbb',
    'BBBBbb',
    'BWBBWb',
    'BBBBbb',
    'BBBBbb',
    'bbbbbb',
  ];
  const PACK_SIDE = ['BBb', 'BBb', 'bbb', 'BBb', 'BWb', 'BBb', 'BBb', 'bbb'];
  const PACK_TOP = ['kkBBBB', 'kBBBBb', 'BBBBbb'];

  /* ================= 半像素细节 (仅密度 ×2 档; 坐标 = 2× 纹素) ================= */
  const FACE2 = [ /* 头正面 16×16 的下半 12 行 */
    'iiiiiiiiiiiiiiii',
    'HHHHHHHHHHHHHHHH',
    'ssssssssssssssss',
    'ssHHHsssssHHHsss',
    'ssXXNDSSSSDNXXss',
    'ssXNNDSSSSDNNXss',
    'ssDNNDsLLsDNNDss',
    'ssDDDssssssDDDss',
    'sSKKSSMMMMSSKKSS',
    'sSKKSSsMMsSSKKSS',
    'sSSSSSssssSSSSSs',
    'ssSSSSSSSSSSSSss',
  ];
  const HEAD_SIDE2 = [
    'iiHHHHHHHHHHHHHH',
    'iiHHHHHHHHHHHHHH',
    'iHHHHHHHHHHHHHhH',
    'HHHHHHHHHHHHHHhh',
    'SsHHHHHHHHHHHHhh',
    'SsHHHHHHhHHHHHhh',
    'sSSSSSSSSSSSSSSS',
    'SSSSSSSSSSSSSSSS',
  ];
  const HEAD_BACK2 = [
    'HHiiHHHHHHHiHHHH',
    'HHHHHHHHHHHHHHHH',
    'HHHHhHHHHhHHHHHH',
    'hHHhHHHHhHHHhHHh',
    'hHHhHHHHhHHHhHHh',
    'hhHHhhHHhhHHhhHh',
    'SSSSSSSSSSSSSSSS',
    'sSSSSSSSSSSSSSSs',
  ];
  const BODY_FRONT2 = [
    'TTTTTtSSSStTTTTT',
    'TTTTTtSSSStTTTTT',
    'TTRRttttttttRRTT',
    'TTRRTTTTTTTTRRTT',
    'TTRRTTTTTTTTRRTT',
    'TTRRTTTTTTTTRRTT',
    'TTRRWWTTTTWWRRTT',
    'TTRRWWTTTTWWRRTT',
    'TTRRTTTTTTTTRRTT',
    'TTRrTTTTTTTTrRTT',
    'TTRrTTTTTTTTrRTT',
    'TTRrTTTTTTTTrRTT',
    'TTRrTTTTTTTTrRTT',
    'TTrrTTTTTTTTrrTT',
  ].concat(rep(8, 'TTTTTTTTTTTTTTTT'), rep(2, 'tttttttttttttttt'));
  const BODY_BACK2 = [
    'TTTTTTTTTTTTTTTT',
    'TTRRRRRRRRRRRRTT',
    'TTRRRRRRRRRRRRTT',
  ].concat(rep(10, 'TTRrTTTTTTTTrRTT'), [
    'TTrrTTTTTTTTrrTT',
  ], rep(8, 'TTTTTTTTTTTTTTTT'), rep(2, 'tttttttttttttttt'));
  const ARM2 = rep(6, 'TTTTTTTT').concat(rep(2, 'tttttttt'), ['LLSSSSss'],
      rep(13, 'SSSSSSss'), rep(2, 'ssssssss'));
  const LEG_F2 = rep(6, 'PPPPPPpp').concat(['qqqPPPpp', 'qqPPPPpp'],
      rep(8, 'PPPPPPpp'), rep(2, 'pppppppp'),
      ['EEmmEEee', 'EEmmEEee', 'mEEEEEEE', 'mmEEEEee', 'mmmmmmmm', 'eeeeeeee']);
  const LEG_B2 = rep(16, 'PPPPPPpp').concat(rep(2, 'pppppppp'),
      ['EEEEEEee', 'EEEEEEee', 'EEEEEEee', 'EEEEEEee', 'mmmmmmmm', 'eeeeeeee']);

  check('FACE', FACE, 8); check('HEAD_SIDE', HEAD_SIDE, 8); check('HEAD_BACK', HEAD_BACK, 8);
  check('BODY_FRONT', BODY_FRONT, 8); check('BODY_BACK_FLAT', BODY_BACK_FLAT, 8);
  check('BODY_BACK_3D', BODY_BACK_3D, 8); check('BODY_SIDE', BODY_SIDE, 4); check('ARM', ARM, 4);
  check('LEG_F', LEG_F, 4); check('LEG_B', LEG_B, 4); check('LEG_S', LEG_S, 4);
  check('FACE2', FACE2, 16); check('HEAD_SIDE2', HEAD_SIDE2, 16); check('HEAD_BACK2', HEAD_BACK2, 16);
  check('BODY_FRONT2', BODY_FRONT2, 16); check('BODY_BACK2', BODY_BACK2, 16);
  check('ARM2', ARM2, 8); check('LEG_F2', LEG_F2, 8); check('LEG_B2', LEG_B2, 8);

  /* ================= 皮肤绘制 (d = 密度; threeD = 是否立体件档) ================= */
  function paintSkin(g, R, d, threeD) {
    const fine = d >= 2;
    const nz = (r, k, a) => g.noise(r, PAL[k], a);
    const fill = (r, k) => g.fill(r, PAL[k]);
    /* 头 */
    const F = R.head.front; nz(F, 'S', 0.03);
    /* 细节层叠在脸区「第 4 纹素行」起 (12 行铺满下半 16×16) —— oy 是纹素行数, 不乘密度。
       2026-11-27 订正: 初版写 4 * d (= 8), 整层下移 4 纹素行 ⇒ 眼睛贴到脸底、嘴被盖掉
       (第一轮 PO 图里方案乙的脸即此错样, 已重出) */
    st(g, F, FACE, 0, 0, d);
    if (fine) st2(g, F, FACE2, 0, 4);
    const L = R.head.left; const Rt = R.head.right;
    for (const side of [L, Rt]) {
      nz(side, 'S', 0.03);
      st(g, side, side === L ? HEAD_SIDE : mir(HEAD_SIDE), 0, 0, d);
      if (fine) st2(g, side, side === L ? HEAD_SIDE2 : mir(HEAD_SIDE2), 0, 2 * d);
    }
    const BK = R.head.back; nz(BK, 'S', 0.03);
    st(g, BK, HEAD_BACK, 0, 0, d);
    if (fine) st2(g, BK, HEAD_BACK2, 0, 2 * d);
    nz(R.head.top, 'C', 0.05);
    nz(R.head.bottom, 'S', 0.04); g.mul(R.head.bottom, 0.8);
    /* 身 */
    const B = R.root.front; nz(B, 'T', 0.04);
    st(g, B, BODY_FRONT, 0, 0, d);
    if (fine) st2(g, B, BODY_FRONT2, 0, 0);
    const K2 = R.root.back; nz(K2, 'T', 0.04);
    st(g, K2, threeD ? BODY_BACK_3D : BODY_BACK_FLAT, 0, 0, d);
    if (fine && threeD) st2(g, K2, BODY_BACK2, 0, 0);
    nz(R.root.top, 'T', 0.04);
    nz(R.root.bottom, 'P', 0.04); g.mul(R.root.bottom, 0.85);
    for (const side of [R.root.left, R.root.right]) {
      nz(side, 'T', 0.04);
      st(g, side, BODY_SIDE, 0, 0, d);
    }
    /* 臂 */
    for (const arm of [R.armR, R.armL]) {
      for (const f of ['front', 'back', 'left', 'right']) {
        nz(arm[f], 'T', 0.04);
        st(g, arm[f], ARM, 0, 0, d);
        if (fine) st2(g, arm[f], ARM2, 0, 0);
      }
      nz(arm.top, 'T', 0.04);
      nz(arm.bottom, 'S', 0.04); g.mul(arm.bottom, 0.85);
    }
    /* 腿 (逐面: 膝盖亮与鞋头亮只在正面) */
    for (const leg of [R.legR, R.legL]) {
      for (const f of ['front', 'back', 'left', 'right']) {
        nz(leg[f], 'P', 0.04);
        st(g, leg[f], f === 'front' ? LEG_F : (f === 'back' ? LEG_B : LEG_S), 0, 0, d);
        if (fine) st2(g, leg[f], f === 'front' ? LEG_F2 : LEG_B2, 0, 0);
      }
      nz(leg.top, 'P', 0.04);
      fill(leg.bottom, 'e');
    }
  }

  /* 立体件贴图: 帽冠 (R.hat) · 帽檐 (R.hat2) · 背包 (R.pack) */
  function paintExtras(g, R, d) {
    const nz = (r, k, a) => g.noise(r, PAL[k], a);
    nz(R.hat.front, 'C', 0.04); st(g, R.hat.front, CROWN_FRONT, 0, 0, d);
    for (const f of ['back', 'left', 'right']) {
      nz(R.hat[f], 'C', 0.04);
      st(g, R.hat[f], CROWN_SIDE, 0, 0, d);
    }
    nz(R.hat.top, 'C', 0.04); st(g, R.hat.top, CROWN_TOP, 0, 0, d);
    nz(R.hat.bottom, 'c', 0.03);
    nz(R.hat2.top, 'x', 0.03); st(g, R.hat2.top, BRIM_TOP, 0, 0, d);
    g.fill(R.hat2.bottom, PAL.v);
    for (const f of ['front', 'back', 'left', 'right']) nz(R.hat2[f], 'c', 0.03);
    nz(R.pack.back, 'B', 0.03); st(g, R.pack.back, PACK_BACK, 0, 0, d);
    for (const f of ['front', 'left', 'right']) {
      nz(R.pack[f], 'B', 0.03);
      st(g, R.pack[f], PACK_SIDE, 0, 0, d);
    }
    nz(R.pack.top, 'B', 0.03); st(g, R.pack.top, PACK_TOP, 0, 0, d);
    g.fill(R.pack.bottom, PAL.b);
  }

  /* ================= 档案声明 ================= */
  /* 立体件几何 (官方 px, 1× 坐标): 帽冠罩头 y 29.5..32.5 四面各外扩 0.5;
     帽檐 9×1×2 在前脸前凸 2; 背包 6×8×3 在后背外凸 3 (宽 ≤ 6 让开翼骨杆) */
  const CROWN = {origin: [-5, 29.5, -5], size: [10, 3, 10], uv: [64, 0]};
  const BRIM = {origin: [-4.5, 30, -6.5], size: [9, 1, 2], uv: [64, 16]};
  const PACK = {origin: [-3, 13, 2], size: [6, 8, 3], uv: [0, 64]};
  const EXTRAS = {
    hat: {pivot: [0, 24, 0], add: [CROWN, BRIM]},
    pack: {pivot: [0, 24, 0], add: [PACK]},
  };
  const x2 = (a) => a.map((v) => v * 2);
  const EXTRAS2 = {
    hat: {pivot: [0, 48, 0], add: [
      {origin: x2(CROWN.origin), size: x2(CROWN.size), uv: [128, 0]},
      {origin: x2(BRIM.origin), size: x2(BRIM.size), uv: [128, 40]},
    ]},
    pack: {pivot: [0, 48, 0], add: [
      {origin: x2(PACK.origin), size: x2(PACK.size), uv: [0, 128]},
    ]},
  };
  /* 2× 坐标的人形六骨 (官方布局 ×2; scale 0.5 ⇒ 世界尺寸不变) */
  const BONES2 = {
    head: {pivot: [0, 48, 0], add: [{origin: [-8, 48, -8], size: [16, 16, 16], uv: [0, 0]}]},
    root: {pivot: [0, 48, 0], add: [{origin: [-8, 24, -4], size: [16, 24, 8], uv: [32, 32]}]},
    armR: {pivot: [-10, 44, 0], add: [{origin: [-16, 24, -4], size: [8, 24, 8], uv: [80, 32]}]},
    armL: {pivot: [10, 44, 0], add: [{origin: [8, 24, -4], size: [8, 24, 8], uv: [64, 96]}]},
    legR: {pivot: [-4, 24, 0], add: [{origin: [-8, 0, -4], size: [8, 24, 8], uv: [0, 32]}]},
    legL: {pivot: [4, 24, 0], add: [{origin: [0, 0, -4], size: [8, 24, 8], uv: [32, 96]}]},
  };

  /* SK-1: 同密度重绘 */
  MK.declare('pd_sk1', {
    base: ['humanoid'],
    tex: {size: 128, paint: (g, R) => paintSkin(g, R, 1, false)},
  });
  /* SK-1 + MD-1: 重绘 + 立体件 */
  MK.declare('pd_sk1_md1', {
    base: ['humanoid'],
    bones: EXTRAS,
    tex: {size: 128, paint: (g, R) => {
      paintSkin(g, R, 1, true);
      paintExtras(g, R, 1);
    }},
  });
  /* SK-2 + MD-1: 密度 ×2 (档案 2× 坐标 + scale 0.5, kit 零改动) + 立体件 */
  MK.declare('pd_sk2_md1', {
    scale: 0.5,
    bones: Object.assign({}, BONES2, EXTRAS2),
    tex: {size: 256, paint: (g, R) => {
      paintSkin(g, R, 2, true);
      paintExtras(g, R, 2);
    }},
  });

  /* SK-1 + MD-1 的同款第二份 (材质缓存按类型隔离——动画原型里两只傀儡要各自换贴图 / 眨眼) */
  MK.declare('pd_sk1_md1b', {
    base: ['humanoid'],
    bones: EXTRAS,
    tex: {size: 128, paint: (g, R) => {
      paintSkin(g, R, 1, true);
      paintExtras(g, R, 1);
    }},
  });

  window.PD_PROTO = {PAL, paintSkin, paintExtras, maps: {
    FACE, HEAD_SIDE, HEAD_BACK, BODY_FRONT, BODY_BACK_FLAT, BODY_BACK_3D, BODY_SIDE,
    ARM, LEG_F, LEG_B, LEG_S, FACE2, HEAD_SIDE2, HEAD_BACK2, BODY_FRONT2, BODY_BACK2, ARM2, LEG_F2, LEG_B2,
  }};
})();
