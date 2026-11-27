'use strict';
/* ============================================================
   D5 原型 · 「按 PO 参考照换装」候选皮肤 v2（设计工具，非交付物，不进产线）
   ------------------------------------------------------------
   出处: PO 2026-11-27 第 7 答「参考 <照片> 这个图片里的形象」——只取服饰元素:
     蓝色渔夫帽(白色细线几何纹) · 圆框墨镜(青蓝框 / 深棕镜片) ·
     米白卫衣(灰色大象线稿印图 / 左肩扣 / 袖子推到小臂) · 蓝色牛仔裤(侧袋) · 深色短发。
   鞋未入镜(沿用现状); 背包未入镜(默认保留, 待 PO 第二轮确认)。
   参考照是未成年人肖像: 不入库、不随稿分发——本文件只有像素字符画。
   候选: pd2_sk1_md1 = 1× 换装 + 渔夫帽 / 背包立体件
         pd2_sk2_md1 = 2× 同款 (档案 2× 坐标 + scale 0.5)
         pd2_sk1_md1b = pd2_sk1_md1 的同款第二份 (动画页左右隔开材质缓存)
          pd2g_sk1_md1 / pd2g_sk2_md1 = 备选造型: 墨镜不戴、架在帽檐前缘 (贴图里另加一只 8×1×1 薄条
            = 框色包两片镜片), 脸露出眼睛 —— 第二轮给 PO 看的另一个选项
   依赖: js/mob-look-kit.js 先载 (declare / regions)。
   ============================================================ */
(function () {
  if (typeof MobLookKit === 'undefined') return;
  const MK = MobLookKit;

  /* 调色板: 全部按参考照取色(设计线取值, 非吸管实测) */
  const PAL = {
    S: [240, 194, 151], s: [214, 168, 128], L: [250, 220, 188],   // 肤 / 肤影 / 肤亮
    H: [40, 34, 32], h: [26, 22, 22], i: [74, 64, 60],            // 发(深) / 发影 / 发亮
    U: [98, 130, 216], u: [70, 100, 184], w: [142, 170, 240], p: [236, 238, 246], // 帽 / 影 / 亮 / 白纹
    F: [86, 198, 236], f: [56, 158, 200], D: [40, 34, 36], G: [104, 100, 108], // 镜框 / 框影 / 镜片 / 镜片微光
    O: [236, 232, 224], o: [208, 204, 196], k: [180, 176, 168],   // 卫衣 / 影 / 褶
    Q: [78, 76, 74], A: [152, 150, 146], W: [246, 244, 240],      // 大象线稿 / 耳填充 / 眼白·扣
    J: [82, 128, 192], j: [60, 98, 160], z: [118, 160, 216], Y: [218, 168, 96], // 牛仔 / 影 / 磨白 / 明线
    E: [47, 50, 56], e: [30, 32, 36], m: [112, 116, 126],         // 鞋 / 影 / 鞋底灰 (沿用现状)
    B: [217, 79, 79], b: [176, 57, 57], c: [240, 126, 120],       // 背包 / 影 / 亮 (沿用现状)
    R: [138, 50, 50], r: [108, 36, 36],                           // 背带 / 影 (沿用现状)
    M: [176, 86, 80], K: [245, 160, 140],                         // 嘴 / 红晕
    X: [235, 235, 245], N: [70, 118, 196],                        // 眼白 / 瞳 (仅备选造型「墨镜架在帽檐上」露出眼时用; = v1 重绘稿同值)
    V: [246, 244, 240],                                            // 大象眼白 (与 W 同值; 单列一个字母是为了换装时能单独改深色)
    /* 「衣服改蓝」对照 (PO 第二轮第 7 答): 衫 / 衫影 / 衫亮 = 原人物色板锚 (js/mob-look/player.js:46-50), 裤 / 裤影 / 裤亮 = 原人物裤色 */
    T: [79, 143, 221], t: [58, 108, 176], y: [116, 170, 238], P: [46, 74, 143], d: [32, 54, 106], q: [72, 104, 180],
    /* 注: 裤影用 d 不用 p —— p 已是帽面白纹的键。2026-11-27 初版误用 p, 对象字面量后者覆盖前者 ⇒ 追加问的 A / B 对照图里
       帽子花纹被画成深色 (PO 已看过那两张图, 订正后另行确认) */
  };

  /* 对照页换色开关 (设计自用, 给 PO 看选项用): shoes = 'white' 鞋换白色运动鞋; pack = false 不背背包
     (背带两列同时换成卫衣色 = 只留两道缝线) */
  const OPT = {shoes: 'dark', pack: true, clothes: 'photo'};
  /* clothes: 'photo' = 照片的米白卫衣 + 浅蓝牛仔裤 · 'blue' = 上衣改原人物的蓝 (大象改米白身 + 深灰耳, 眼改深色)
     · 'bluefull' = 上衣 + 裤子都用原人物的蓝 (深蓝裤) —— PO 第二轮第 7 答的两种读法, 出图对照用 */
  function rc(ch) {
    if (OPT.shoes === 'white') { if (ch === 'E') return 'W'; if (ch === 'e') return 'A'; if (ch === 'm') return 'k'; }
    if (!OPT.pack && (ch === 'R' || ch === 'r')) return 'o';
    if (OPT.clothes !== 'photo') {
      if (ch === 'O') return 'T'; if (ch === 'o') return 't'; if (ch === 'k') return 'y';
      if (ch === 'A') return 'O'; if (ch === 'V') return 'Q';
      if (OPT.clothes === 'bluefull') { if (ch === 'J') return 'P'; if (ch === 'j') return 'd'; if (ch === 'z') return 'q'; }
    }
    return ch;
  }
  function st(g, r, rows, ox, oy, d) {
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const c = PAL[rc(row[x])];
        if (!c) continue;
        for (let j = 0; j < d; j++) {
          for (let i = 0; i < d; i++) g.px(r[0] + (ox + x) * d + i, r[1] + (oy + y) * d + j, c);
        }
      }
    }
  }
  function st2(g, r, rows, ox, oy) {
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const c = PAL[rc(row[x])];
        if (c) g.px(r[0] + ox + x, r[1] + oy + y, c);
      }
    }
  }
  const mir = (rows) => rows.map((s) => s.split('').reverse().join(''));
  const check = (name, rows, w) => {
    rows.forEach((s, i) => {
      if (s.length !== w) throw new Error('D5 v2 字符画宽度不对: ' + name + ' 第 ' + i + ' 行 ' + s.length + ' ≠ ' + w);
    });
  };
  const rep = (n, s) => new Array(n).fill(s);

  /* ================= 1× ================= */
  const FACE = [
    'UUUUUUUU', // 帽冠盖住
    'uuuuuuuu', // 帽冠盖住
    'HHHHHHHH', // 帽檐环盖住
    'HSSSSSSH', // 额: 两侧发际
    'FDDFFDDF', // 墨镜: 框 + 镜片
    'sDDssDDs',
    'sKSMMSKs', // 红晕 + 嘴
    'sSSSSSSs',
  ];
  const HEAD_SIDE = [
    'UUUUUUUU', 'uuuuuuuu', 'HHHHHHHH', 'iHHHHHHH',
    'FhHHHHHh', // 镜腿在耳侧
    'SsHHHHHh', 'SSSSSSSS', 'sSSSSSSs',
  ];
  /* 备选造型 (墨镜架在帽檐上): 脸露出眼睛 —— 眼 = v1 重绘稿同款 (眼白 + 瞳 + 眼线), 头侧无镜腿 */
  const FACE_NG = [
    'UUUUUUUU', 'uuuuuuuu', 'HHHHHHHH', 'HSSSSSSH',
    'sXDSSDXs', // 眼 (镜像)
    'sDDssDDs',
    'sKSMMSKs', 'sSSSSSSs',
  ];
  const HEAD_SIDE_NG = HEAD_SIDE.map((s) => s.replace('FhHH', 'hHHH'));
  const HEAD_BACK = [
    'UUUUUUUU', 'uuuuuuuu', 'HHHHHHHH', 'HHiHHHHH',
    'hHHHHHHh', 'hHHHHHHh', 'SsSSSSsS', 'sSSSSSSs',
  ];
  /* 朝向注: 前脸贴图第 0 列 = 人物 −X 侧 = 看正面时的画面右侧 (相机在 −Z 看向 +Z, 画面右 = −X)。
     参考照的肩扣与大象鼻都在画面左侧 ⇒ 落在高列号。
     2026-11-27 订正 (规格 v1.0.1): 下表大象垂鼻初版误落在第 0 列 (画面右, 与本注相反)——2× 的 ELE 落图时
     做了镜像, 1× 手写时漏了。现垂鼻 = 第 6 列 3 粒竖笔, 象眼 (第 5 列) 紧邻其后, 耳在眼后,
     第 0 列 2 粒竖笔 = 尾。改印图先对这条: 列号大 = 画面左。 */
  const BODY_FRONT = [
    'OoSSSSoO', // 领口罗纹 + 露肤
    'OOOOOoQO', // 肩扣 (画面左)
    'OOOOOooO',
    'OOOOOOOO',
    '.QQQQQ.O', // 大象印图 (侧身, 鼻朝画面左: 鼻 / 眼 / 实心耳 / 腿)
    'QAGGAAQO',
    'QAGGAVQO', // 大象眼 (V = 眼白; 换蓝衣时单独改深色) —— 紧邻垂鼻
    '.AAAAQQO', // 垂鼻下端落在第 6 列 (画面左); 第 0 列只剩 2 粒 = 尾
    '.Q.Q.Q.O',
    'OOOOOOOO',
    'OOOOOOOO',
    'kkkkkkkk', // 下摆罗纹
  ];
  const BODY_BACK = ['RRRRRRRR', 'ROOOOOOR', 'ROOOOOOR'].concat(rep(8, 'OOOOOOOO'), ['kkkkkkkk']);
  const BODY_SIDE = rep(11, 'OOOO').concat(['kkkk']);
  const ARM = rep(8, 'OOOO').concat(['oooo', 'LSSs', 'SSSs', 'ssss']); // 长袖推到小臂
  const LEG_F = ['JJJj', 'JJJj', 'JzJj', 'JJJj'].concat(rep(4, 'JJJj'),
      ['jjjj', 'EEEe', 'mEEe', 'mmmm']);
  const LEG_B = rep(9, 'JJJj').concat(['EEEe', 'EEEe', 'mmmm']);
  const LEG_S = rep(9, 'JJJj').concat(['mEEe', 'EEEe', 'mmmm']);
  const PACK_BACK = ['cBBBB', 'BBBBbb', 'bbbbbb', 'BBBBbb', 'BWBBWb', 'BBBBbb', 'BBBBbb', 'bbbbbb'];
  const PACK_SIDE = ['BBb', 'BBb', 'bbb', 'BBb', 'BWb', 'BBb', 'BBb', 'bbb'];
  const PACK_TOP = ['cBBBB', 'cBBBBb', 'BBBBbb'];

  /* ================= 2× 细节层 ================= */
  const FACE2 = [
    'HHHHHHHHHHHHHHHH',
    'HHHHHHHHHHHHHHHH',
    'SFFFFFFFFFFFFFFS', // 墨镜 6 行: 圆角框 + 两片 5×4 镜片 + 鼻梁 + 镜腿 (帽檐下紧贴, 同参考照)
    'FFDDDDDSSDDDDDFF',
    'FFDGDDDFFDGDDDFF',
    'FFDDDDDFFDDDDDFF',
    'SFDDDDDSSDDDDDFS',
    'SFFFFFFFFFFFFFFS',
    'sSSSSLLLsssSSSSs', // 鼻
    'sSKKSSMMMMSSKKSS', // 红晕 + 嘴
    'sSKKSSsMMsSSKKSS',
    'ssSSSSSSSSSSSSss',
  ];
  /* 备选造型的脸 (2×): 墨镜 6 行换成 额 / 眉 / 眼 ×3 / 下睑, 其余同上 */
  const FACE2_NG = [
    'HHHHHHHHHHHHHHHH', 'HHHHHHHHHHHHHHHH',
    'sSSSSSSSSSSSSSSs', // 额 (帽檐正下方)
    'ssHHHsssssHHHsss', // 眉
    'ssXXNDSSSSDNXXss', // 眼: 眼白 + 瞳 + 眼线 (v1 重绘稿同款)
    'ssXNNDSSSSDNNXss',
    'ssDNNDsLLsDNNDss', // 下睑 + 鼻
    'ssDDDssssssDDDss',
    'sSKKSSMMMMSSKKSS', // 红晕 + 嘴
    'sSKKSSsMMsSSKKSS',
    'sSSSSSssssSSSSSs',
    'ssSSSSSSSSSSSSss',
  ];
  const HEAD_SIDE2 = [
    'HHHHHHHHHHHHHHHH', 'HHHHHHHHHHHHHHHH', 'iHHHHHHHHHHHHHhH',
    'FFhHHHHHHhHHHHhh', // 镜腿
    'FFhHHHHHHhHHHHhh',
    'SshHHHHHHHHHHHhh', 'HHHHHHHHhHHHHHhh', 'hHHHHHHHHHHHHHhh',
    'sSSSSSSSSSSSSSSS', 'SSSSSSSSSSSSSSSS', 'SSSSSSSSSSSSSSSS', 'sSSSSSSSSSSSSSSs',
  ];
  const HEAD_SIDE2_NG = HEAD_SIDE2.map((s) => s.replace(/F/g, 'h')); /* 镜腿两行 → 发影 */
  const HEAD_BACK2 = [
    'HHHHHHHHHHHHHHHH', 'HHHiHHHHHHHiHHHH', 'HHHHhHHHHhHHHHHH', 'hHHhHHHHhHHHhHHh',
    'hHHhHHHHhHHHhHHh', 'hhHHhhHHhhHHhhHh', 'hhHHhhHHhhHHhhHh', 'hHHHHHHHHHHHHHHh',
    'SsSSSSSSSSSSSSsS', 'SSSSSSSSSSSSSSSS', 'SSSSSSSSSSSSSSSS', 'sSSSSSSSSSSSSSSs',
  ];
  /* 大象印图 14×9 (侧身: 实心浅灰身 + 深灰大耳 + 白眼 + 垂下的鼻 + 三条腿 + 尾; 本表鼻在左,
     落图时取镜像 = 鼻朝画面左, 同参考照) */
  const ELE = [
    '...QQQQQQQQQ..',
    '..QAAAAAAAAAQ.',
    'QAAAAAQGGGQAQ.',
    'QAAVAAQGGGQAQQ',
    'QAAAAAQGGGQAQ.',
    '.QQQQQAAAAAAQ.',
    '.Q.QQ..QQ..QQ.',
    '.Q.QQ..QQ..QQ.',
    '.QQ.QQ..QQ.QQ.',
  ];
  const BODY_FRONT2 = [
    'OooSSSSSSSSSSooO', // 领口
    'OOOOOOOOOOOoOOOO', // 肩襟 + 肩扣 ×2 (画面左)
    'OOOOOOOOOOOoQQOO',
    'OOOOOOOOOOOoOOOO',
    'OOOOOOOOOOOoQQOO',
    'OOOOOOOOOOOoOOOO',
  ].concat(ELE.map((s) => 'O' + mir([s])[0] + 'O'), rep(8, 'oOOOOOOOOOOOOOOo'), ['okokokokokokokok']);
  const BODY_BACK2 = ['RRRRRRRRRRRRRRRR'].concat(rep(5, 'RrOOOOOOOOOOOOrR'),
      rep(17, 'OOOOOOOOOOOOOOOO'), ['okokokokokokokok']);
  const ARM2 = rep(16, 'OOOOOOOo').concat(['okokokok', 'kokokoko', 'LSSSSSss'],
      rep(4, 'SSSSSSss'), ['ssssssss']);
  const LEG_F2 = ['JJJJJJjj', 'JJJJJJjj', 'JzJJJJjj', 'JJzJJJjj', 'JJJzJJjj'].concat(rep(5, 'JJJJJJjj'),
      ['JzzJJJjj', 'JJzzJJjj'], rep(6, 'JJJJJJjj'), rep(2, 'jjjjjjjj'),
      ['EEmmEEee', 'mEEEEEEe', 'mEEEEEEe', 'eeeeeeee']); // 口袋明线 z 斜向 3 粒 · 膝部磨白
  const LEG_B2 = rep(18, 'JJJJJJjj').concat(rep(2, 'jjjjjjjj'),
      ['EEEEEEee', 'EEEEEEee', 'mEEEEEEe', 'eeeeeeee']);
  const LEG_S2 = rep(9, 'JJJJJJjj').concat(['JjjjjjJj', 'JjzzzzJj', 'JjJJJJJj', 'JjjjjjJj'], /* 侧袋 */
      rep(5, 'JJJJJJjj'), rep(2, 'jjjjjjjj'),
      ['EEmmEEee', 'EEEEEEee', 'mEEEEEEe', 'eeeeeeee']);

  check('FACE', FACE, 8); check('HEAD_SIDE', HEAD_SIDE, 8); check('HEAD_BACK', HEAD_BACK, 8);
  check('BODY_FRONT', BODY_FRONT, 8); check('BODY_BACK', BODY_BACK, 8); check('BODY_SIDE', BODY_SIDE, 4);
  check('ARM', ARM, 4); check('LEG_F', LEG_F, 4); check('LEG_B', LEG_B, 4); check('LEG_S', LEG_S, 4);
  check('FACE2', FACE2, 16); check('HEAD_SIDE2', HEAD_SIDE2, 16); check('HEAD_BACK2', HEAD_BACK2, 16);
  check('ELE', ELE, 14); check('BODY_FRONT2', BODY_FRONT2, 16); check('BODY_BACK2', BODY_BACK2, 16);
  check('ARM2', ARM2, 8); check('LEG_F2', LEG_F2, 8); check('LEG_B2', LEG_B2, 8); check('LEG_S2', LEG_S2, 8);
  check('FACE_NG', FACE_NG, 8); check('FACE2_NG', FACE2_NG, 16);
  if (FACE2_NG.length !== 12) throw new Error('D5 v2 备选脸行数不对');
  if (FACE.length !== 8 || BODY_FRONT.length !== 12 || ARM.length !== 12 || LEG_F.length !== 12) throw new Error('D5 v2 1× 行数不对');
  if (FACE2.length !== 12 || BODY_FRONT2.length !== 24 || BODY_BACK2.length !== 24 || ARM2.length !== 24 ||
      LEG_F2.length !== 24 || LEG_B2.length !== 24 || LEG_S2.length !== 24) throw new Error('D5 v2 2× 行数不对');

  /* 帽面白纹 (对照页 ?hat=lines|dots 切换, 须在第一只傀儡建材质前设):
     1× = 稀疏白点 (帽墙只剩 2 行, 画不出线);
     2× dots  = 菱形点阵 (1× 的同款加密);  lines = 菱形细线格 (k = x/2: 线沿 x 每进 2 纹素抬 / 降 1 行, 格 8×4 纹素) */
  let HAT = 'dots';
  function web(w, h, d, base) {
    const rows = [];
    for (let y = 0; y < h; y++) {
      let s = '';
      for (let x = 0; x < w; x++) {
        let c = base || 'U';
        if (d >= 2) {
          const k = x >> 1;
          const lit = HAT === 'lines' ? (((k + y) % 4 === 0 || (k - y + 400) % 4 === 0)) :
              (HAT === 'zig' ? ((y - [0, 1, 2, 3, 2, 1][x % 6] + 600) % 6 === 0) :
              ((x + 2 * y) % 12 === 0 || (x - 2 * y + 400) % 12 === 0));
          if (lit) c = OPT.hatdark ? 'd' : 'p';
        } else if ((x + y) % 5 === 0) c = OPT.hatdark ? 'd' : 'p';
        s += c;
      }
      rows.push(s);
    }
    return rows;
  }

  /* ================= 皮肤绘制 (d = 密度; glasses = 墨镜戴在脸上, 否则 = 备选造型「架在帽檐上」露出眼) ================= */
  function paintSkin(g, R, d, glasses) {
    const fine = d >= 2;
    /* 2026-11-27 订正 (规格 v1.0.1): 噪底取色走换色表 rc() —— 底色必须跟该件主色走, 否则衣服改蓝后
       字符画里的 '.' 露出的仍是照片配色的米白 (初版直查 PAL[k], 印图四角 + 腿间漏成奶白点) */
    const nz = (r, k, a) => g.noise(r, PAL[rc(k)], a);
    const fill = (r, k) => g.fill(r, PAL[k]);
    /* 头 */
    /* 细节层 oy = 纹素行数 (脸区第 4 行起, 12 行铺满下半); 不乘密度——v1 初版乘了 d, 整层下移, 已订正。
       2026-11-27 二次订正: 本文件头侧 / 头后两面也误留了 4 * d (= 8) ⇒ 2× 档后脑全被头发盖到领口、没有露肤带 */
    const F = R.head.front; nz(F, 'S', 0.03);
    st(g, F, glasses ? FACE : FACE_NG, 0, 0, d);
    if (fine) st2(g, F, glasses ? FACE2 : FACE2_NG, 0, 4);
    const L = R.head.left; const Rt = R.head.right;
    const HS = glasses ? HEAD_SIDE : HEAD_SIDE_NG; const HS2 = glasses ? HEAD_SIDE2 : HEAD_SIDE2_NG;
    for (const side of [L, Rt]) {
      nz(side, 'S', 0.03);
      st(g, side, side === L ? HS : mir(HS), 0, 0, d);
      if (fine) st2(g, side, side === L ? HS2 : mir(HS2), 0, 4);
    }
    const BK = R.head.back; nz(BK, 'S', 0.03);
    st(g, BK, HEAD_BACK, 0, 0, d);
    if (fine) st2(g, BK, HEAD_BACK2, 0, 4);
    nz(R.head.top, 'H', 0.04);
    nz(R.head.bottom, 'S', 0.04); g.mul(R.head.bottom, 0.8);
    /* 身 (卫衣) */
    const B = R.root.front; nz(B, 'O', 0.025);
    st(g, B, BODY_FRONT, 0, 0, d);
    if (fine) st2(g, B, BODY_FRONT2, 0, 0);
    const K2 = R.root.back; nz(K2, 'O', 0.025);
    st(g, K2, BODY_BACK, 0, 0, d);
    if (fine) st2(g, K2, BODY_BACK2, 0, 0);
    nz(R.root.top, 'O', 0.025);
    nz(R.root.bottom, 'J', 0.04); g.mul(R.root.bottom, 0.85);
    for (const side of [R.root.left, R.root.right]) {
      nz(side, 'O', 0.025);
      st(g, side, BODY_SIDE, 0, 0, d);
    }
    /* 臂 (长袖推到小臂) */
    for (const arm of [R.armR, R.armL]) {
      for (const f of ['front', 'back', 'left', 'right']) {
        nz(arm[f], 'O', 0.025);
        st(g, arm[f], ARM, 0, 0, d);
        if (fine) st2(g, arm[f], ARM2, 0, 0);
      }
      nz(arm.top, 'O', 0.025);
      nz(arm.bottom, 'S', 0.04); g.mul(arm.bottom, 0.85);
    }
    /* 腿 (牛仔裤): legR 在 −X (看正面时画面右), 口袋 / 磨白按「外侧」画 ⇒ legL 取镜像 */
    for (const leg of [R.legR, R.legL]) {
      const flip = leg === R.legL;
      for (const f of ['front', 'back', 'left', 'right']) {
        const one = f === 'front' ? LEG_F : (f === 'back' ? LEG_B : LEG_S);
        const two = f === 'front' ? LEG_F2 : (f === 'back' ? LEG_B2 : LEG_S2);
        nz(leg[f], 'J', 0.04);
        st(g, leg[f], flip ? mir(one) : one, 0, 0, d);
        if (fine) st2(g, leg[f], flip ? mir(two) : two, 0, 0);
      }
      nz(leg.top, 'J', 0.04);
      fill(leg.bottom, 'e');
    }
  }

  /* ================= 立体件贴图: 渔夫帽(帽冠 hat · 帽檐环 hat2) · 背包(pack) ================= */
  function paintExtras(g, R, d) {
    /* 2026-11-27 订正 (规格 v1.0.1): 噪底取色走换色表 rc() —— 底色必须跟该件主色走, 否则衣服改蓝后
       字符画里的 '.' 露出的仍是照片配色的米白 (初版直查 PAL[k], 印图四角 + 腿间漏成奶白点) */
    const nz = (r, k, a) => g.noise(r, PAL[rc(k)], a);
    const fill = (r, k) => g.fill(r, PAL[k]);
    /* 备选造型: 墨镜架在帽檐前缘 (帽骨的第 3 只盒 = R.hat3, 一只 8×1×1 薄条: 框色包两片深色镜片)。
       regions() 按骨内序号命名 (hat / hat2 / hat3), 不认盒的名字 —— 初版写成 R.gls 取不到 ⇒ 整条没上色 (黑条) */
    const GL = R.hat3;
    if (GL) {
      const GLS = new Array(8 * d).fill('F');
      for (let i = 1 * d; i < 3 * d; i++) GLS[i] = 'D';
      for (let i = 5 * d; i < 7 * d; i++) GLS[i] = 'D';
      const line = GLS.join('');
      const rows = d >= 2 ? [line, line] : [line]; /* 2× 档薄条高 2 纹素: 两行都画 (镜片 4×2) */
      for (const f of ['front', 'back', 'top']) { nz(GL[f], 'F', 0.03); st2(g, GL[f], rows, 0, 0); }
      for (const f of ['left', 'right', 'bottom']) nz(GL[f], 'f', 0.03);
    }
    /* 帽冠: 四侧上 2/3 蓝底白纹, 下 1/3 帽影带; 顶面蓝底白纹 */
    const crown = R.hat;
    const CH = 3 * d; const side = web(10 * d, CH - d, d).concat(rep(d, new Array(10 * d).fill('u').join('')));
    for (const f of ['front', 'back', 'left', 'right']) {
      nz(crown[f], 'U', 0.03);
      st2(g, crown[f], side, 0, 0);
    }
    nz(crown.top, 'U', 0.03); st2(g, crown.top, web(10 * d, 10 * d, d), 0, 0);
    nz(crown.bottom, 'u', 0.03);
    /* 帽檐环: 顶面蓝底白纹(只露外圈), 侧面白纹 + 下缘影, 底面帽影 */
    const brim = R.hat2;
    nz(brim.top, 'U', 0.03); st2(g, brim.top, web(12 * d, 12 * d, d), 0, 0);
    for (const f of ['front', 'back', 'left', 'right']) {
      nz(brim[f], 'U', 0.03);
      st2(g, brim[f], web(12 * d, d, d).concat(rep(d - 1, new Array(12 * d).fill('u').join(''))), 0, 0);
    }
    fill(brim.bottom, 'u');
    /* 背包 (沿用 v1 出样) */
    nz(R.pack.back, 'B', 0.03); st(g, R.pack.back, PACK_BACK, 0, 0, d);
    for (const f of ['front', 'left', 'right']) {
      nz(R.pack[f], 'B', 0.03);
      st(g, R.pack[f], PACK_SIDE, 0, 0, d);
    }
    nz(R.pack.top, 'B', 0.03); st(g, R.pack.top, PACK_TOP, 0, 0, d);
    fill(R.pack.bottom, 'b');
  }

  /* ================= 档案声明 ================= */
  /* 渔夫帽 = 帽冠 10×3×10 (罩头 y 29.5..32.5, 四面各出头 1) + 帽檐环 12×1×12 (实心薄板 y 29..30,
     中段藏在头里、只露外圈 1 格——kit 没有环, 用实心板代替); 背包 6×8×3 */
  const CROWN = {origin: [-5, 29.5, -5], size: [10, 3, 10], uv: [64, 0]};
  const BRIM = {origin: [-6, 29, -6], size: [12, 1, 12], uv: [64, 16]};
  const PACK = {origin: [-3, 13, 2], size: [6, 8, 3], uv: [0, 64]};
  const EXTRAS = {
    hat: {pivot: [0, 24, 0], add: [CROWN, BRIM]},
    pack: {pivot: [0, 24, 0], add: [PACK]},
  };
  const x2 = (a) => a.map((v) => v * 2);
  const EXTRAS2 = {
    hat: {pivot: [0, 48, 0], add: [
      {origin: x2(CROWN.origin), size: x2(CROWN.size), uv: [128, 0]},
      {origin: x2(BRIM.origin), size: x2(BRIM.size), uv: [128, 32]},
    ]},
    pack: {pivot: [0, 48, 0], add: [
      {origin: x2(PACK.origin), size: x2(PACK.size), uv: [0, 128]},
    ]},
  };
  const BONES2 = {
    head: {pivot: [0, 48, 0], add: [{origin: [-8, 48, -8], size: [16, 16, 16], uv: [0, 0]}]},
    root: {pivot: [0, 48, 0], add: [{origin: [-8, 24, -4], size: [16, 24, 8], uv: [32, 32]}]},
    armR: {pivot: [-10, 44, 0], add: [{origin: [-16, 24, -4], size: [8, 24, 8], uv: [80, 32]}]},
    armL: {pivot: [10, 44, 0], add: [{origin: [8, 24, -4], size: [8, 24, 8], uv: [64, 96]}]},
    legR: {pivot: [-4, 24, 0], add: [{origin: [-8, 0, -4], size: [8, 24, 8], uv: [0, 32]}]},
    legL: {pivot: [4, 24, 0], add: [{origin: [0, 0, -4], size: [8, 24, 8], uv: [32, 96]}]},
  };
  const paint1 = (g, R) => { paintSkin(g, R, 1, true); paintExtras(g, R, 1); };
  const paint2 = (g, R) => { paintSkin(g, R, 2, true); paintExtras(g, R, 2); };
  const GLS = {origin: [-4, 30, -6.5], size: [8, 1, 1], uv: [64, 32]};
  const EXTRAS_G = {hat: {pivot: [0, 24, 0], add: [CROWN, BRIM, GLS]}, pack: EXTRAS.pack};
  const EXTRAS_G2 = {hat: {pivot: [0, 48, 0], add: EXTRAS2.hat.add.concat([
    {origin: x2(GLS.origin), size: x2(GLS.size), uv: [128, 64]}])}, pack: EXTRAS2.pack};
  const paint1g = (g, R) => { paintSkin(g, R, 1, false); paintExtras(g, R, 1); };
  const paint2g = (g, R) => { paintSkin(g, R, 2, false); paintExtras(g, R, 2); };

  MK.declare('pd2_sk1_md1', {base: ['humanoid'], bones: EXTRAS, tex: {size: 128, paint: paint1}});
  MK.declare('pd2_sk1_md1b', {base: ['humanoid'], bones: EXTRAS, tex: {size: 128, paint: paint1}});
  MK.declare('pd2_sk2_md1', {
    scale: 0.5,
    bones: Object.assign({}, BONES2, EXTRAS2),
    tex: {size: 256, paint: paint2},
  });
  /* 备选: 墨镜架在帽檐上、露出眼睛 (第二轮给 PO 看的另一个选项) */
  MK.declare('pd2g_sk1_md1', {base: ['humanoid'], bones: EXTRAS_G, tex: {size: 128, paint: paint1g}});
  MK.declare('pd2g_sk2_md1', {
    scale: 0.5,
    bones: Object.assign({}, BONES2, EXTRAS_G2),
    tex: {size: 256, paint: paint2g},
  });

  window.PD_PROTO2 = {PAL, paintSkin, paintExtras, web, remap: rc, setHat: (k) => { HAT = k; }, setOpt: (o) => { Object.assign(OPT, o); }, maps: {
    FACE, HEAD_SIDE, HEAD_BACK, BODY_FRONT, BODY_BACK, BODY_SIDE, ARM, LEG_F, LEG_B, LEG_S,
    FACE2, HEAD_SIDE2, HEAD_BACK2, ELE, BODY_FRONT2, BODY_BACK2, ARM2, LEG_F2, LEG_B2, LEG_S2,
    FACE_NG, HEAD_SIDE_NG, FACE2_NG, HEAD_SIDE2_NG,
  }};
})();
