'use strict';
/* ============================================================
   造型档案 · 玩家 (player) — 引擎层 (术语见 GLOSSARY「造型档案」)
   ------------------------------------------------------------
   D5 定稿身份件(world-tuning-player-detail-visual-spec v1.0.1 表 PD-ID,
   §4.0; 元素清单以表为准)——SK-2 密度 ×2 交付档(T-W10): tex 画布 256²
   (WA-11 方形档) + tex.dens=2 密度乘子(kit 路 A, spec §3.2——UV 区随
   乘子放大、几何/枢轴不动, 档案声明与 1× uv 钉零变化)。
   逐面字符画照素材包 .scratch/world-tuning/asset-artist/d5-skin/
   maps-2x.txt(人形+立体件 54 面, 半像素层口径 §4.2)与
   maps-glider-2x.txt(翼 18 面 A4 同密度重排), 色值=palette.md 36 字母;
   1× 底稿(maps-1x.txt)每格放成 2×2 作层底(§4.2 画法: 头四面层自
   oy=4 纹素行覆盖); 噪底先铺再画元素, 顶/底面压暗沿现状。
   立体件三盒(spec §4.1, MD-1): 帽骨 hat 两盒(帽冠+帽檐环, 同骨整件
   显隐归穿戴层 armor-overlay) + 背包盒并进躯干骨(区名 root2);
   帽骨枢轴=头骨枢轴 [0,24,0], avatar.js 逐帧同步俯仰。
   滑翔翼(T-G03 形象层, UI spec v1.2 §6.2): wingL/wingR 语义翼槽
   (axis 'z', dragon 四怪同款), 每翼三盒=骨杆+膜平面盒+翼尖金粒;
   收拢烘焙=过渡姿态, 静止不可见(显隐调度归 Avatar 四态机);
   双翼共区贴图单份, 翼区 A4 等比 ×2(uv [136,136]/[152,136]/[136,172])。
   腿贴图骨名映射: 素材包标签是解剖学腿名——kit legR←素材 legL 段
   (镜像份, d 影列落外侧 col0), kit legL←素材 legR 段(原样份)。
   消费者: avatar.js 傀儡(−Z) + paper-doll.js 纸娃娃(puppet 共享,
   几何零双份)。基座: humanoid(玩家版 UV 布局) · 无 debris
   interface: declare('player', {...}) — 单一声明, 零其它语句
   依赖: js/mob-look-kit.js(先载)
   可测性声明: 纯声明数据, 由 test/mob-look.test.js 键集/覆盖断言 +
   test/player-density.test.js(T-W10 机械比对/帽纹公式/A5 钉) +
   test/player-detail.test.js D5 逐面字母图/立体件几何断言
   ============================================================ */
MobLookKit.declare('player', {
  base: ['humanoid'],
  bones: {
    /* 帽骨(spec §4.1 MD-1, 1× 口径): 枢轴=头骨枢轴(随头俯仰同点),
       两盒=帽冠(比头盒四面各宽 1px·顶高出 0.5)+帽檐环(y29..30 实心
       薄板, 四面出头盒 2px); 同骨整件显隐=戴头盔藏渔夫帽(armor-overlay);
       uv 1× 钉不动(密度乘子在 kit 侧放大 UV 区, player-detail 几何段锚) */
    hat: {pivot: [0, 24, 0], add: [
      {origin: [-5, 29.5, -5], size: [10, 3, 10], uv: [64, 0]}, /* 帽冠 */
      {origin: [-6, 29, -6], size: [12, 1, 12], uv: [64, 16]}, /* 帽檐环 */
    ]},
    /* 背包盒并进躯干骨(合体 Mesh 不加绘制调用): 后背外凸 3px,
       与翼骨杆面贴面零体积相交(PD-M5) */
    root: {add: [
      {origin: [-3, 13, 2], size: [6, 8, 3], uv: [0, 64]},
    ]},
    /* 滑翔翼翼骨(UI spec v1.2 §6.2 几何表): 枢轴=肩胛上后方(体宽 8px 的 ±3,
       背平面 z=2 外留 1px 转轴隙); 三盒轴向排布=收拢摆位: 骨杆自枢轴
       竖直向下(翼鞘主轴), 膜贴骨杆后侧自枢轴向下、展平后随弦向后铺,
       翼尖粒缀骨杆末梢(展平=翼尖标记); uv 1× 钉不动(A4 ×2 落位由乘子出) */
    wingL: {pivot: [3, 26, 3], axis: 'z', add: [
      {origin: [3, 14, 3], size: [1, 12, 1], uv: [68, 68]}, /* 骨杆(展向主骨) */
      {origin: [3, 14, 4], size: [1, 12, 10], uv: [76, 68]}, /* 膜平面盒(弦向贴骨后) */
      {origin: [3, 13, 3], size: [1, 1, 1], uv: [68, 86]}, /* 翼尖金粒 */
    ]},
    wingR: {pivot: [-3, 26, 3], axis: 'z', add: [
      {origin: [-4, 14, 3], size: [1, 12, 1], uv: [68, 68]}, /* 与左翼共区 */
      {origin: [-4, 14, 4], size: [1, 12, 10], uv: [76, 68]}, /* 共区 */
      {origin: [-4, 13, 3], size: [1, 1, 1], uv: [68, 86]}, /* 共区 */
    ]},
  },
  /* SK-2 交付密度: 画布 256²(WA-11 方形档) + dens=2(UV 区 ×2, 几何不动) */
  tex: {size: 256, dens: 2, paint: (g, R) => {
    /* D5 调色板(palette.md §1 定稿消费集 36 字母↔RGB, 表 PD-PAL 同值;
        翼五色不在此表——翼段自有常量照旧) */
    const PAL = {
      S: [240, 194, 151], s: [214, 168, 128], L: [250, 220, 188],
      H: [40, 34, 32], h: [26, 22, 22], i: [74, 64, 60],
      U: [98, 130, 216], u: [70, 100, 184], p: [236, 238, 246],
      F: [86, 198, 236], D: [40, 34, 36], G: [104, 100, 108],
      T: [79, 143, 221], t: [58, 108, 176], y: [116, 170, 238],
      O: [236, 232, 224], Q: [78, 76, 74],
      P: [46, 74, 143], d: [32, 54, 106], q: [72, 104, 180],
      E: [47, 50, 56], e: [30, 32, 36], m: [112, 116, 126],
      K: [245, 160, 140], M: [176, 86, 80],
      R: [138, 50, 50], B: [217, 79, 79], b: [176, 57, 57], c: [240, 126, 120],
      W: [246, 244, 240], r: [108, 36, 36],
    };
    /* 逐面字母图画法(maps-2x.txt 逐面为准, 整面段): 先铺基色噪底
        ('.'格=基色)再逐格实涂字母色; 循环以矩形为界(段 art 越出矩形的
        行不消费, hat2 侧第 3 行帽影属历史口径); 噪幅沿用现状 0.04~0.05 */
    const paintArt = (rect, art, base, amp) => {
      g.noise(rect, PAL[base], amp || 0.04);
      for (let y = 0; y < rect[3] && y < art.length; y++) {
        for (let x = 0; x < rect[2] && x < art[y].length; x++) {
          const ch = art[y][x];
          if (ch !== '.') g.px(rect[0] + x, rect[1] + y, PAL[ch]);
        }
      }
    };
    /* §4.2 半像素层画法(头四面层段, 叠放 oy=4 纹素行): 1× 底稿每格
        放成 2×2 作底, 层 art 自第 4 纹素行整行覆盖(与装具 face2xArt
        组合同构——底稿 art=maps-1x 段, 层 art=maps-2x 段) */
    const paintLayer = (rect, art1x, layer, base, amp) => {
      g.noise(rect, PAL[base], amp || 0.04);
      for (let y = 0; y < rect[3]; y++) {
        const row = art1x[y >> 1];
        for (let x = 0; x < rect[2]; x++) {
          const ch = row[x >> 1];
          if (ch !== '.') g.px(rect[0] + x, rect[1] + y, PAL[ch]);
        }
      }
      layer.forEach((row, i) => {
        for (let x = 0; x < row.length; x++) {
          g.px(rect[0] + x, rect[1] + 4 + i, PAL[row[x]]);
        }
      });
    };
    /* —— 头 1× 底稿(maps-1x head.*, 兼层底; SK-1 回退档口径原样保留) —— */
    const HEAD_FRONT_1X = [
      'UUUUUUUU', 'uuuuuuuu', 'HHHHHHHH', 'HSSSSSSH',
      'FDDFFDDF', 'sDDssDDs', 'sKSMMSKs', 'sSSSSSSs',
    ];
    const HEAD_LEFT_1X = [
      'UUUUUUUU', 'uuuuuuuu', 'HHHHHHHH', 'iHHHHHHH',
      'FhHHHHHh', 'SsHHHHHh', 'SSSSSSSS', 'sSSSSSSs',
    ];
    const HEAD_RIGHT_1X = [
      'UUUUUUUU', 'uuuuuuuu', 'HHHHHHHH', 'HHHHHHHi',
      'hHHHHHhF', 'hHHHHHsS', 'SSSSSSSS', 'sSSSSSSs',
    ];
    const HEAD_BACK_1X = [
      'UUUUUUUU', 'uuuuuuuu', 'HHHHHHHH', 'HHiHHHHH',
      'hHHHHHHh', 'hHHHHHHh', 'SsSSSSsS', 'sSSSSSSs',
    ];
    /* —— 头半像素层(maps-2x head.* 层段 12 行, 自 oy=4 覆盖) —— */
    const HEAD_FRONT_LAYER = [
      'HHHHHHHHHHHHHHHH',
      'HHHHHHHHHHHHHHHH',
      'SFFFFFFFFFFFFFFS',
      'FFDDDDDSSDDDDDFF',
      'FFDGDDDFFDGDDDFF',
      'FFDDDDDFFDDDDDFF',
      'SFDDDDDSSDDDDDFS',
      'SFFFFFFFFFFFFFFS',
      'sSSSSLLLsssSSSSs',
      'sSKKSSMMMMSSKKSS',
      'sSKKSSsMMsSSKKSS',
      'ssSSSSSSSSSSSSss',
    ];
    const HEAD_LEFT_LAYER = [
      'HHHHHHHHHHHHHHHH',
      'HHHHHHHHHHHHHHHH',
      'iHHHHHHHHHHHHHhH',
      'FFhHHHHHHhHHHHhh',
      'FFhHHHHHHhHHHHhh',
      'SshHHHHHHHHHHHhh',
      'HHHHHHHHhHHHHHhh',
      'hHHHHHHHHHHHHHhh',
      'sSSSSSSSSSSSSSSS',
      'SSSSSSSSSSSSSSSS',
      'SSSSSSSSSSSSSSSS',
      'sSSSSSSSSSSSSSSs',
    ];
    const HEAD_RIGHT_LAYER = [
      'HHHHHHHHHHHHHHHH',
      'HHHHHHHHHHHHHHHH',
      'HhHHHHHHHHHHHHHi',
      'hhHHHHhHHHHHHhFF',
      'hhHHHHhHHHHHHhFF',
      'hhHHHHHHHHHHHhsS',
      'hhHHHHHhHHHHHHHH',
      'hhHHHHHHHHHHHHHh',
      'SSSSSSSSSSSSSSSs',
      'SSSSSSSSSSSSSSSS',
      'SSSSSSSSSSSSSSSS',
      'sSSSSSSSSSSSSSSs',
    ];
    const HEAD_BACK_LAYER = [
      'HHHHHHHHHHHHHHHH',
      'HHHiHHHHHHHiHHHH',
      'HHHHhHHHHhHHHHHH',
      'hHHhHHHHhHHHhHHh',
      'hHHhHHHHhHHHhHHh',
      'hhHHhhHHhhHHhhHh',
      'hhHHhhHHhhHHhhHh',
      'hHHHHHHHHHHHHHHh',
      'SsSSSSSSSSSSSSsS',
      'SSSSSSSSSSSSSSSS',
      'SSSSSSSSSSSSSSSS',
      'sSSSSSSSSSSSSSSs',
    ];
    /* —— 身(maps-2x root.*, 整面): 领口/肩襟肩扣/大象印图 14×9(垂鼻
        高列号端)/背带/下摆罗纹(§4.0·§4.2); '.'=衫底(基色 T) —— */
    const BODY_FRONT = [
      'TttSSSSSSSSSSttT',
      'TTTTTTTTTTTtTTTT',
      'TTTTTTTTTTTtQQTT',
      'TTTTTTTTTTTtTTTT',
      'TTTTTTTTTTTtQQTT',
      'TTTTTTTTTTTtTTTT',
      'T..QQQQQQQQQ...T',
      'T.QOOOOOOOOOQ..T',
      'T.QOQGGGQOOOOOQT',
      'TQQOQGGGQOOQOOQT',
      'T.QOQGGGQOOOOOQT',
      'T.QOOOOOOQQQQQ.T',
      'T.QQ..QQ..QQ.Q.T',
      'T.QQ..QQ..QQ.Q.T',
      'T.QQ.QQ..QQ.QQ.T',
      'tTTTTTTTTTTTTTTt',
      'tTTTTTTTTTTTTTTt',
      'tTTTTTTTTTTTTTTt',
      'tTTTTTTTTTTTTTTt',
      'tTTTTTTTTTTTTTTt',
      'tTTTTTTTTTTTTTTt',
      'tTTTTTTTTTTTTTTt',
      'tTTTTTTTTTTTTTTt',
      'tytytytytytytyty',
    ];
    const BODY_BACK = [
      'RRRRRRRRRRRRRRRR',
      'RrTTTTTTTTTTTTrR',
      'RrTTTTTTTTTTTTrR',
      'RrTTTTTTTTTTTTrR',
      'RrTTTTTTTTTTTTrR',
      'RrTTTTTTTTTTTTrR',
      'TTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTT',
      'tytytytytytytyty',
    ];
    const BODY_SIDE = [
      'TTTTTTTT', 'TTTTTTTT', 'TTTTTTTT', 'TTTTTTTT',
      'TTTTTTTT', 'TTTTTTTT', 'TTTTTTTT', 'TTTTTTTT',
      'TTTTTTTT', 'TTTTTTTT', 'TTTTTTTT', 'TTTTTTTT',
      'TTTTTTTT', 'TTTTTTTT', 'TTTTTTTT', 'TTTTTTTT',
      'TTTTTTTT', 'TTTTTTTT', 'TTTTTTTT', 'TTTTTTTT',
      'TTTTTTTT', 'TTTTTTTT', 'yyyyyyyy', 'yyyyyyyy',
    ];
    /* —— 臂(maps-2x armR.*, 四向同份·2× 不镜像): 袖 16 行+罗纹 2 行+
        露肤 6 行(外暗 t 列/内亮 y·L 列) —— */
    const ARM = [
      'TTTTTTTt', 'TTTTTTTt', 'TTTTTTTt', 'TTTTTTTt',
      'TTTTTTTt', 'TTTTTTTt', 'TTTTTTTt', 'TTTTTTTt',
      'TTTTTTTt', 'TTTTTTTt', 'TTTTTTTt', 'TTTTTTTt',
      'TTTTTTTt', 'TTTTTTTt', 'TTTTTTTt', 'TTTTTTTt',
      'tytytyty', 'ytytytyt',
      'LSSSSSss', 'SSSSSSss', 'SSSSSSss', 'SSSSSSss',
      'SSSSSSss', 'ssssssss',
    ];
    /* —— 腿(maps-2x legR 与 legL 段, 解剖学名持原样份): 外侧裤影列 dd/
        缝线斜 3 粒/磨白只腿前/侧袋/裤脚收口/鞋分段(PD-S3·PD-S4) —— */
    const LEG_R = {
      front: [
        'PPPPPPdd', 'PPPPPPdd', 'PqPPPPdd', 'PPqPPPdd',
        'PPPqPPdd', 'PPPPPPdd', 'PPPPPPdd', 'PPPPPPdd',
        'PPPPPPdd', 'PPPPPPdd', 'PqqPPPdd', 'PPqqPPdd',
        'PPPPPPdd', 'PPPPPPdd', 'PPPPPPdd', 'PPPPPPdd',
        'PPPPPPdd', 'PPPPPPdd', 'dddddddd', 'dddddddd',
        'EEmmEEee', 'mEEEEEEe', 'mEEEEEEe', 'eeeeeeee',
      ],
      back: [
        'PPPPPPdd', 'PPPPPPdd', 'PPPPPPdd', 'PPPPPPdd',
        'PPPPPPdd', 'PPPPPPdd', 'PPPPPPdd', 'PPPPPPdd',
        'PPPPPPdd', 'PPPPPPdd', 'PPPPPPdd', 'PPPPPPdd',
        'PPPPPPdd', 'PPPPPPdd', 'PPPPPPdd', 'PPPPPPdd',
        'PPPPPPdd', 'PPPPPPdd', 'dddddddd', 'dddddddd',
        'EEEEEEee', 'EEEEEEee', 'mEEEEEEe', 'eeeeeeee',
      ],
      side: [
        'PPPPPPdd', 'PPPPPPdd', 'PPPPPPdd', 'PPPPPPdd',
        'PPPPPPdd', 'PPPPPPdd', 'PPPPPPdd', 'PPPPPPdd',
        'PPPPPPdd', 'PdddddPd', 'PdqqqqPd', 'PdPPPPPd',
        'PdddddPd', 'PPPPPPdd', 'PPPPPPdd', 'PPPPPPdd',
        'PPPPPPdd', 'PPPPPPdd', 'dddddddd', 'dddddddd',
        'EEmmEEee', 'EEEEEEee', 'mEEEEEEe', 'eeeeeeee',
      ],
    };
    const LEG_L = {
      front: [
        'ddPPPPPP', 'ddPPPPPP', 'ddPPPPqP', 'ddPPPqPP',
        'ddPPqPPP', 'ddPPPPPP', 'ddPPPPPP', 'ddPPPPPP',
        'ddPPPPPP', 'ddPPPPPP', 'ddPPPqqP', 'ddPPqqPP',
        'ddPPPPPP', 'ddPPPPPP', 'ddPPPPPP', 'ddPPPPPP',
        'ddPPPPPP', 'ddPPPPPP', 'dddddddd', 'dddddddd',
        'eeEEmmEE', 'eEEEEEEm', 'eEEEEEEm', 'eeeeeeee',
      ],
      back: [
        'ddPPPPPP', 'ddPPPPPP', 'ddPPPPPP', 'ddPPPPPP',
        'ddPPPPPP', 'ddPPPPPP', 'ddPPPPPP', 'ddPPPPPP',
        'ddPPPPPP', 'ddPPPPPP', 'ddPPPPPP', 'ddPPPPPP',
        'ddPPPPPP', 'ddPPPPPP', 'ddPPPPPP', 'ddPPPPPP',
        'ddPPPPPP', 'ddPPPPPP', 'dddddddd', 'dddddddd',
        'eeEEEEEE', 'eeEEEEEE', 'eEEEEEEm', 'eeeeeeee',
      ],
      side: [
        'ddPPPPPP', 'ddPPPPPP', 'ddPPPPPP', 'ddPPPPPP',
        'ddPPPPPP', 'ddPPPPPP', 'ddPPPPPP', 'ddPPPPPP',
        'ddPPPPPP', 'dPdddddP', 'dPqqqqdP', 'dPPPPPdP',
        'dPdddddP', 'ddPPPPPP', 'ddPPPPPP', 'ddPPPPPP',
        'ddPPPPPP', 'ddPPPPPP', 'dddddddd', 'dddddddd',
        'eeEEmmEE', 'eeEEEEEE', 'eEEEEEEm', 'eeeeeeee',
      ],
    };
    /* —— 立体件·帽冠/帽檐环(maps-2x hat 与 hat2 段): 白色细线纹波浪
        (§4.1/A3b 公式 y−tri(x mod 6)≡0 (mod 6) 逐行落定)+侧面下 1/3
        帽影带; 檐侧可见 2 行全白纹(v1.0.1 微正口径, art 第 3 行帽影
        越出矩形不消费); 帽冠顶 20×20 波浪菱形细格·檐顶 24×24 —— */
    const HAT_WEB = [
      'pUUUUUpUUUUUpUUUUUpU',
      'UpUUUpUpUUUpUpUUUpUp',
      'UUpUpUUUpUpUUUpUpUUU',
      'UUUpUUUUUpUUUUUpUUUU',
      'uuuuuuuuuuuuuuuuuuuu',
      'uuuuuuuuuuuuuuuuuuuu',
    ];
    const HAT_WEB_TOP = [
      'pUUUUUpUUUUUpUUUUUpU',
      'UpUUUpUpUUUpUpUUUpUp',
      'UUpUpUUUpUpUUUpUpUUU',
      'UUUpUUUUUpUUUUUpUUUU',
      'UUUUUUUUUUUUUUUUUUUU',
      'UUUUUUUUUUUUUUUUUUUU',
      'pUUUUUpUUUUUpUUUUUpU',
      'UpUUUpUpUUUpUpUUUpUp',
      'UUpUpUUUpUpUUUpUpUUU',
      'UUUpUUUUUpUUUUUpUUUU',
      'UUUUUUUUUUUUUUUUUUUU',
      'UUUUUUUUUUUUUUUUUUUU',
      'pUUUUUpUUUUUpUUUUUpU',
      'UpUUUpUpUUUpUpUUUpUp',
      'UUpUpUUUpUpUUUpUpUUU',
      'UUUpUUUUUpUUUUUpUUUU',
      'UUUUUUUUUUUUUUUUUUUU',
      'UUUUUUUUUUUUUUUUUUUU',
      'pUUUUUpUUUUUpUUUUUpU',
      'UpUUUpUpUUUpUpUUUpUp',
    ];
    const HAT2_WEB = [
      'pUUUUUpUUUUUpUUUUUpUUUUU',
      'UpUUUpUpUUUpUpUUUpUpUUUp',
      'uuuuuuuuuuuuuuuuuuuuuuuu',
    ];
    const HAT2_WEB_TOP = [
      'pUUUUUpUUUUUpUUUUUpUUUUU',
      'UpUUUpUpUUUpUpUUUpUpUUUp',
      'UUpUpUUUpUpUUUpUpUUUpUpU',
      'UUUpUUUUUpUUUUUpUUUUUpUU',
      'UUUUUUUUUUUUUUUUUUUUUUUU',
      'UUUUUUUUUUUUUUUUUUUUUUUU',
      'pUUUUUpUUUUUpUUUUUpUUUUU',
      'UpUUUpUpUUUpUpUUUpUpUUUp',
      'UUpUpUUUpUpUUUpUpUUUpUpU',
      'UUUpUUUUUpUUUUUpUUUUUpUU',
      'UUUUUUUUUUUUUUUUUUUUUUUU',
      'UUUUUUUUUUUUUUUUUUUUUUUU',
      'pUUUUUpUUUUUpUUUUUpUUUUU',
      'UpUUUpUpUUUpUpUUUpUpUUUp',
      'UUpUpUUUpUpUUUpUpUUUpUpU',
      'UUUpUUUUUpUUUUUpUUUUUpUU',
      'UUUUUUUUUUUUUUUUUUUUUUUU',
      'UUUUUUUUUUUUUUUUUUUUUUUU',
      'pUUUUUpUUUUUpUUUUUpUUUUU',
      'UpUUUpUpUUUpUpUUUpUpUUUp',
      'UUpUpUUUpUpUUUpUpUUUpUpU',
      'UUUpUUUUUpUUUUUpUUUUUpUU',
      'UUUUUUUUUUUUUUUUUUUUUUUU',
      'UUUUUUUUUUUUUUUUUUUUUUUU',
    ];
    /* —— 立体件·背包(maps-2x pack.*): 背面盖线+双扣 W+右侧压暗 b 列,
        顶面 c 首列提亮; 缺列补噪底 B(CHECKS 冲突 2 已裁); 底=背包影 —— */
    const PACK_BACK = [
      'ccBBBBBBBBBB',
      'ccBBBBBBBBBB',
      'BBBBBBBBbbbb',
      'BBBBBBBBbbbb',
      'bbbbbbbbbbbb',
      'bbbbbbbbbbbb',
      'BBBBBBBBbbbb',
      'BBBBBBBBbbbb',
      'BBWWBBBBWWbb',
      'BBWWBBBBWWbb',
      'BBBBBBBBbbbb',
      'BBBBBBBBbbbb',
      'BBBBBBBBbbbb',
      'BBBBBBBBbbbb',
      'bbbbbbbbbbbb',
      'bbbbbbbbbbbb',
    ];
    const PACK_FRONT = [
      'BBBBbbBBBBBB',
      'BBBBbbBBBBBB',
      'BBBBbbBBBBBB',
      'BBBBbbBBBBBB',
      'bbbbbbBBBBBB',
      'bbbbbbBBBBBB',
      'BBBBbbBBBBBB',
      'BBBBbbBBBBBB',
      'BBWWbbBBBBBB',
      'BBWWbbBBBBBB',
      'BBBBbbBBBBBB',
      'BBBBbbBBBBBB',
      'BBBBbbBBBBBB',
      'BBBBbbBBBBBB',
      'bbbbbbBBBBBB',
      'bbbbbbBBBBBB',
    ];
    const PACK_SIDE = [
      'BBBBbb', 'BBBBbb', 'BBBBbb', 'BBBBbb',
      'bbbbbb', 'bbbbbb', 'BBBBbb', 'BBBBbb',
      'BBWWbb', 'BBWWbb', 'BBBBbb', 'BBBBbb',
      'BBBBbb', 'BBBBbb', 'bbbbbb', 'bbbbbb',
    ];
    const PACK_TOP = [
      'ccBBBBBBBBBB',
      'ccBBBBBBBBBB',
      'ccBBBBBBBBbb',
      'ccBBBBBBBBbb',
      'BBBBBBBBbbbb',
      'BBBBBBBBbbbb',
    ];
    /* —— 滑翔翼(maps-glider-2x.txt, A4 同密度重排): 双翼共区只画
        wingL 系区; 色板五色自持常量与 icons.js ITEM_PIX.glider.map
        同值同源(测试持独立真值钉两处防漂移)——不能引用其顶层常量:
        icons.js 装载序(index.html:381)晚于 avatar.js(:326), avatar
        载入即建傀儡触发 paint, 引用必 ReferenceError(boot 炸) —— */
    const WG_GOLD = [233, 177, 21]; /* 金骨主 #e9b115: 骨杆/辐条/前缘描边 */
    const WG_GOLD_L = [253, 255, 118]; /* 金高光 #fdff76: 翼尖粒 */
    const WG_MEMB_L = [208, 138, 90]; /* 膜亮缘 #d08a5a: 邻骨受光边 */
    const WG_MEMB = [176, 85, 58]; /* 膜主 #b0553a: 暖红棕膜身 */
    const WG_FOLD = [138, 64, 40]; /* 暗折线 #8a4028: 近后缘褶皱暗示 */
    const WING_PAL = {g: WG_GOLD, l: WG_GOLD_L, n: WG_MEMB_L, v: WG_MEMB, z: WG_FOLD};
    const WING_MEMB_L2 = [ /* 膜 left 主面 20×24: 前缘金骨+亮缘+辐条 3 根+暗折线 */
      'ggnnvvvvvvvvvvvvzzvv',
      'ggnnvvvvvvvvvvvvzzvv',
      'ggnnggggvvvvvvvvzzvv',
      'ggnnggggvvvvvvvvzzvv',
      'ggnnggggggggggvvzzvv',
      'ggnnggggggggggvvzzvv',
      'ggnnvvggggvvvvggggvv',
      'ggnnvvggggvvvvggggvv',
      'ggnnvvggvvggvvvvzzvv',
      'ggnnvvggvvggvvvvzzvv',
      'ggnnvvggvvggvvvvzzvv',
      'ggnnvvggvvggvvvvzzvv',
      'ggnnvvvvggvvggvvzzvv',
      'ggnnvvvvggvvggvvzzvv',
      'ggnnvvvvggvvvvggzzvv',
      'ggnnvvvvggvvvvggzzvv',
      'ggnnvvvvggvvvvvvzzvv',
      'ggnnvvvvggvvvvvvzzvv',
      'ggnnvvvvggvvvvvvzzvv',
      'ggnnvvvvggvvvvvvzzvv',
      'ggnnvvvvvvggvvvvzzvv',
      'ggnnvvvvvvggvvvvzzvv',
      'ggnnvvvvvvggvvvvzzvv',
      'ggnnvvvvvvggvvvvzzvv',
    ];
    const WING_MEMB_R2 = [ /* 膜 right 主面(right 面 u 镜像, 左右对称画) */
      'vvzzvvvvvvvvvvvvnngg',
      'vvzzvvvvvvvvvvvvnngg',
      'vvzzvvvvvvvvggggnngg',
      'vvzzvvvvvvvvggggnngg',
      'vvzzvvggggggggggnngg',
      'vvzzvvggggggggggnngg',
      'vvggggvvvvggggvvnngg',
      'vvggggvvvvggggvvnngg',
      'vvzzvvvvggvvggvvnngg',
      'vvzzvvvvggvvggvvnngg',
      'vvzzvvvvggvvggvvnngg',
      'vvzzvvvvggvvggvvnngg',
      'vvzzvvggvvggvvvvnngg',
      'vvzzvvggvvggvvvvnngg',
      'vvzzggvvvvggvvvvnngg',
      'vvzzggvvvvggvvvvnngg',
      'vvzzvvvvvvggvvvvnngg',
      'vvzzvvvvvvggvvvvnngg',
      'vvzzvvvvvvggvvvvnngg',
      'vvzzvvvvvvggvvvvnngg',
      'vvzzvvvvggvvvvvvnngg',
      'vvzzvvvvggvvvvvvnngg',
      'vvzzvvvvggvvvvvvnngg',
      'vvzzvvvvggvvvvvvnngg',
    ];
    const WING_EDGE2 = [ /* 膜 top/bottom 窄边 2×20: 金脊/亮缘/暗折线三段各 2 行 */
      'gg', 'gg', 'nn', 'nn', 'vv', 'vv', 'vv', 'vv',
      'vv', 'vv', 'vv', 'vv', 'vv', 'vv', 'vv', 'vv',
      'vv', 'vv', 'zz', 'zz',
    ];
    const paintWingArt = (rect, art) => {
      for (let y = 0; y < rect[3] && y < art.length; y++) {
        for (let x = 0; x < rect[2] && x < art[y].length; x++) {
          g.px(rect[0] + x, rect[1] + y, WING_PAL[art[y][x]]);
        }
      }
    };
    /* —— 头: 四面=层段(1× 底稿 2×2 放大 + 半像素层 oy=4 覆盖);
        顶=发色噪底(被帽冠罩住仍涂满 F18②); 底=肤影 ×0.8 —— */
    paintLayer(R.head.front, HEAD_FRONT_1X, HEAD_FRONT_LAYER, 'S');
    paintLayer(R.head.left, HEAD_LEFT_1X, HEAD_LEFT_LAYER, 'H');
    paintLayer(R.head.right, HEAD_RIGHT_1X, HEAD_RIGHT_LAYER, 'H');
    paintLayer(R.head.back, HEAD_BACK_1X, HEAD_BACK_LAYER, 'H');
    g.noise(R.head.top, PAL.H, 0.04);
    g.noise(R.head.bottom, PAL.S, 0.04); g.mul(R.head.bottom, 0.8);
    /* —— 身: 领口/肩襟肩扣/大象印图/背带/罗纹; 侧两向同份不镜像 —— */
    paintArt(R.root.front, BODY_FRONT, 'T', 0.05);
    paintArt(R.root.back, BODY_BACK, 'T', 0.05);
    paintArt(R.root.left, BODY_SIDE, 'T', 0.05);
    paintArt(R.root.right, BODY_SIDE, 'T', 0.05);
    g.noise(R.root.top, PAL.T, 0.05);
    g.noise(R.root.bottom, PAL.P, 0.05); g.mul(R.root.bottom, 0.85);
    /* —— 臂: 四向同份、左右臂不镜像(素材包口径) —— */
    for (const arm of [R.armR, R.armL]) {
      for (const f of ['front', 'back', 'left', 'right']) paintArt(arm[f], ARM, 'T', 0.05);
      g.noise(arm.top, PAL.T, 0.05);
      g.noise(arm.bottom, PAL.S, 0.04); g.mul(arm.bottom, 0.85);
    }
    /* —— 腿(骨名映射: kit legR←素材 legL 镜像份 d 影列落外侧 col0;
        kit legL←素材 legR 原样份 d 列 col7; 左右侧面同份) —— */
    for (const [leg, art] of [[R.legR, LEG_L], [R.legL, LEG_R]]) {
      for (const f of ['front', 'back', 'left', 'right']) {
        paintArt(leg[f], art[f] || art.side, 'P', 0.05);
      }
      g.noise(leg.top, PAL.P, 0.05);
      g.fill(leg.bottom, PAL.e);
    }
    /* —— 立体件·帽冠/帽檐环: 白纹波浪逐行 + 檐底/冠底帽影实涂 —— */
    for (const f of ['front', 'back', 'left', 'right']) paintArt(R.hat[f], HAT_WEB, 'U', 0.04);
    paintArt(R.hat.top, HAT_WEB_TOP, 'U', 0.04);
    g.fill(R.hat.bottom, PAL.u);
    for (const f of ['front', 'back', 'left', 'right']) paintArt(R.hat2[f], HAT2_WEB, 'U', 0.04);
    paintArt(R.hat2.top, HAT2_WEB_TOP, 'U', 0.04);
    g.fill(R.hat2.bottom, PAL.u);
    /* —— 立体件·背包: 六面逐份 + 底=背包影实涂 —— */
    paintArt(R.root2.back, PACK_BACK, 'B', 0.04);
    paintArt(R.root2.front, PACK_FRONT, 'B', 0.04);
    paintArt(R.root2.left, PACK_SIDE, 'B', 0.04);
    paintArt(R.root2.right, PACK_SIDE, 'B', 0.04);
    paintArt(R.root2.top, PACK_TOP, 'B', 0.04);
    g.fill(R.root2.bottom, PAL.b);
    /* —— 翼(A4): 骨杆金噪底/翼尖高光/膜身噪底打底, 膜左右主面+顶底
        窄边逐格画 2× 字符画(等比 ×2, 前缘金描边/亮缘各占 2 纹素列) —— */
    g.noiseAll(R.wingL, WG_GOLD, 0.04);
    g.noiseAll(R.wingL3, WG_GOLD_L, 0.04);
    g.noiseAll(R.wingL2, WG_MEMB, 0.05);
    paintWingArt(R.wingL2.left, WING_MEMB_L2);
    paintWingArt(R.wingL2.right, WING_MEMB_R2);
    paintWingArt(R.wingL2.top, WING_EDGE2);
    paintWingArt(R.wingL2.bottom, WING_EDGE2);
  }},
});
