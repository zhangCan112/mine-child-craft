'use strict';
/* ============================================================
   造型档案 · 玩家 (player) — 引擎层 (术语见 GLOSSARY「造型档案」)
   ------------------------------------------------------------
   D5 定稿身份件(world-tuning-player-detail-visual-spec v1.0 §4.0):
   蓝渔夫帽·圆框墨镜·蓝卫衣(大象印图/肩扣/罗纹)·深色短发·长裤
   深色鞋·红背包——逐面字符画照素材包
   .scratch/world-tuning/asset-artist/d5-skin/maps-1x.txt(1× 回退档),
   色值=palette.md 36 字母表; 噪底先铺再画元素, 顶/底面压暗沿现状。
   立体件三盒(spec §4.1, MD-1): 帽骨 hat 两盒(帽冠+帽檐环, 同骨整件
   显隐归穿戴层 armor-overlay) + 背包盒并进躯干骨(区名 root2);
   帽骨枢轴=头骨枢轴 [0,24,0], avatar.js 逐帧同步俯仰。
   滑翔翼(T-G03 形象层, UI spec v1.2 §6.2): wingL/wingR 语义翼槽
   (axis 'z', dragon 四怪同款), 每翼三盒=骨杆+膜平面盒+翼尖金粒;
   收拢烘焙=过渡姿态, 静止不可见(显隐调度归 Avatar 四态机);
   双翼共区贴图单份, 翼区 [68,68]/[76,68]/[68,86] 维持现状不重排。
   腿贴图骨名映射: 素材包标签是解剖学腿名——kit legR←素材 legL 段
   (镜像份, d 影列落外侧 col0), kit legL←素材 legR 段(原样份)。
   消费者: avatar.js 傀儡(−Z) + paper-doll.js 纸娃娃(puppet 共享,
   几何零双份)。基座: humanoid(玩家版 UV 布局) · 无 debris
   interface: declare('player', {...}) — 单一声明, 零其它语句
   依赖: js/mob-look-kit.js(先载)
   可测性声明: 纯声明数据, 由 test/mob-look.test.js 键集/覆盖断言 +
   test/player-detail.test.js D5-a 逐面字母图/立体件几何断言
   ============================================================ */
MobLookKit.declare('player', {
  base: ['humanoid'],
  bones: {
    /* 帽骨(spec §4.1 MD-1, 1× 口径): 枢轴=头骨枢轴(随头俯仰同点),
       两盒=帽冠(比头盒四面各宽 1px·顶高出 0.5)+帽檐环(y29..30 实心
       薄板, 四面出头盒 2px); 同骨整件显隐=戴头盔藏渔夫帽(armor-overlay) */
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
       翼尖粒缀骨杆末梢(展平=翼尖标记)。收拢烘焙仅作 0.25s 展/收过渡的
       起止姿态(v1.2 §6.2: 静止不可见——显隐调度归 Avatar 四态机);
       v1.1 预角 ry=±18° 已随 v1.2 撤销(静止不可见后无观感收益),
       rotation 0 即过渡首/末帧的收拢竖板(凸出 ≈12px 只在过渡帧存在) */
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
  tex: {size: 128, paint: (g, R) => {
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
      W: [246, 244, 240],
    };
    /* 逐面字母图画法(maps-1x.txt 逐面为准): 整面先铺基色噪底('.'
       格=基色)再逐格实涂字母色(现状画法); 噪点幅度沿用现状 0.04~0.05 */
    const paintArt = (rect, art, base, amp) => {
      g.noise(rect, PAL[base], amp || 0.04);
      for (let y = 0; y < art.length; y++) {
        for (let x = 0; x < art[y].length; x++) {
          const ch = art[y][x];
          if (ch !== '.') g.px(rect[0] + x, rect[1] + y, PAL[ch]);
        }
      }
    };
    /* —— 头: 帽带两行·墨镜/镜腿·发亮/发影·露肤带(spec §4.2 元素表) —— */
    paintArt(R.head.front, [
      'UUUUUUUU', 'uuuuuuuu', 'HHHHHHHH', 'HSSSSSSH', 'FDDFFDDF',
      'sDDssDDs', 'sKSMMSKs', 'sSSSSSSs',
    ], 'S');
    paintArt(R.head.left, [
      'UUUUUUUU', 'uuuuuuuu', 'HHHHHHHH', 'iHHHHHHH', 'FhHHHHHh',
      'SsHHHHHh', 'SSSSSSSS', 'sSSSSSSs',
    ], 'H');
    paintArt(R.head.right, [
      'UUUUUUUU', 'uuuuuuuu', 'HHHHHHHH', 'HHHHHHHi', 'hHHHHHhF',
      'hHHHHHsS', 'SSSSSSSS', 'sSSSSSSs',
    ], 'H');
    paintArt(R.head.back, [
      'UUUUUUUU', 'uuuuuuuu', 'HHHHHHHH', 'HHiHHHHH', 'hHHHHHHh',
      'hHHHHHHh', 'SsSSSSsS', 'sSSSSSSs',
    ], 'H');
    g.noise(R.head.top, PAL.H, 0.04); /* 顶=发色噪底, 被帽冠罩住仍涂满(F18②) */
    g.noise(R.head.bottom, PAL.S, 0.04); g.mul(R.head.bottom, 0.8); /* 底=肤影 */
    /* —— 身: 领口/肩襟肩扣(画面左=高列号)/大象印图 7×5(垂鼻照素材包
       col0 侧, 左右锚挂 design-sync)/背带/下摆罗纹(§4.0·§4.2) —— */
    paintArt(R.root.front, [
      'TtSSSStT', 'TTTTTtQT', 'TTTTTttT', 'TTTTTTTT', '.QQQQQ.T',
      'QOGGOOQT', 'QOGGOQQT', 'QOOOOQ.T', '.Q.Q.Q.T', 'TTTTTTTT',
      'TTTTTTTT', 'yyyyyyyy',
    ], 'T', 0.05);
    paintArt(R.root.back, [
      'RRRRRRRR', 'RTTTTTTR', 'RTTTTTTR', 'TTTTTTTT', 'TTTTTTTT',
      'TTTTTTTT', 'TTTTTTTT', 'TTTTTTTT', 'TTTTTTTT', 'TTTTTTTT',
      'TTTTTTTT', 'yyyyyyyy',
    ], 'T', 0.05);
    const ROOT_SIDE = [
      'TTTT', 'TTTT', 'TTTT', 'TTTT', 'TTTT', 'TTTT',
      'TTTT', 'TTTT', 'TTTT', 'TTTT', 'TTTT', 'yyyy',
    ];
    paintArt(R.root.left, ROOT_SIDE, 'T', 0.05);
    paintArt(R.root.right, ROOT_SIDE, 'T', 0.05);
    g.noise(R.root.top, PAL.T, 0.05);
    g.noise(R.root.bottom, PAL.P, 0.05); g.mul(R.root.bottom, 0.85); /* 底=裤影 */
    /* —— 臂: 四向同份、左右臂不镜像(素材包口径)——袖 8 行+罗纹
       1 行+露肤 3 行(外暗内亮列) —— */
    const ARM = [
      'TTTT', 'TTTT', 'TTTT', 'TTTT', 'TTTT', 'TTTT', 'TTTT', 'TTTT',
      'tttt', 'LSSs', 'SSSs', 'ssss',
    ];
    for (const arm of [R.armR, R.armL]) {
      for (const f of ['front', 'back', 'left', 'right']) paintArt(arm[f], ARM, 'T', 0.05);
      g.noise(arm.top, PAL.T, 0.05);
      g.noise(arm.bottom, PAL.S, 0.04); g.mul(arm.bottom, 0.85); /* 底=肤影 */
    }
    /* —— 腿(骨名映射: kit legR←素材 legL 镜像份 d 影列落外侧 col0;
       kit legL←素材 legR 原样份 d 列 col3; 左右侧面同份)——
       缝线 1 粒/裤脚收口/鞋分段(PD-S3; 1× 简化口径=观察项 O-1 照录) —— */
    const LEGR = {
      front: ['dPPP', 'dPPP', 'dPqP', 'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP',
        'dddd', 'eEEE', 'eEEm', 'mmmm'],
      back: ['dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP',
        'dPPP', 'eEEE', 'eEEE', 'mmmm'],
      side: ['dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP',
        'dPPP', 'eEEm', 'eEEE', 'mmmm'],
    };
    const LEGL = {
      front: ['PPPd', 'PPPd', 'PqPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd',
        'dddd', 'EEEe', 'mEEe', 'mmmm'],
      back: ['PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd',
        'PPPd', 'EEEe', 'EEEe', 'mmmm'],
      side: ['PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd',
        'PPPd', 'mEEe', 'EEEe', 'mmmm'],
    };
    for (const [leg, art] of [[R.legR, LEGR], [R.legL, LEGL]]) {
      for (const f of ['front', 'back', 'left', 'right']) {
        paintArt(leg[f], art[f] || art.side, 'P', 0.05);
      }
      g.noise(leg.top, PAL.P, 0.05);
      g.fill(leg.bottom, PAL.e); /* 底=鞋影实涂 */
    }
    /* —— 立体件·帽冠/帽檐环(§4.1): 帽面白点纹 1× 档稀疏公式
       (x+y) mod 5 = 0(maps A3b), 侧面下 1/3 帽影带, 檐底/冠底=帽影色 —— */
    const hatWeb = (rect, shadow) => {
      g.noise(rect, PAL.U, 0.04);
      const rows = rect[3] - (shadow || 0);
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < rect[2]; x++) {
          if ((x + y) % 5 === 0) g.px(rect[0] + x, rect[1] + y, PAL.p);
        }
      }
      if (shadow) g.fill([rect[0], rect[1] + rows, rect[2], shadow], PAL.u);
    };
    for (const f of ['front', 'back', 'left', 'right']) hatWeb(R.hat[f], 1);
    hatWeb(R.hat.top);
    g.fill(R.hat.bottom, PAL.u);
    for (const f of ['front', 'back', 'left', 'right']) hatWeb(R.hat2[f]);
    hatWeb(R.hat2.top);
    g.fill(R.hat2.bottom, PAL.u);
    /* —— 立体件·背包(§4.1): 背面盖线+双扣(W)+右侧压暗 b 列, 顶面
       提亮 c 首列; 背/顶第 6 列缺列补噪底 B(CHECKS 冲突 2 已裁);
       front=侧面纹样+噪底补满(被躯干遮挡), 底=背包影实涂 —— */
    const PACK_BACK = [
      'cBBBBB', 'BBBBbb', 'bbbbbb', 'BBBBbb',
      'BWBBWb', 'BBBBbb', 'BBBBbb', 'bbbbbb',
    ];
    const PACK_FRONT = [
      'BBbBBB', 'BBbBBB', 'bbbBBB', 'BBbBBB',
      'BWbBBB', 'BBbBBB', 'BBbBBB', 'bbbBBB',
    ];
    const PACK_SIDE = ['BBb', 'BBb', 'bbb', 'BBb', 'BWb', 'BBb', 'BBb', 'bbb'];
    paintArt(R.root2.back, PACK_BACK, 'B', 0.04);
    paintArt(R.root2.front, PACK_FRONT, 'B', 0.04);
    paintArt(R.root2.left, PACK_SIDE, 'B', 0.04);
    paintArt(R.root2.right, PACK_SIDE, 'B', 0.04);
    paintArt(R.root2.top, ['cBBBBB', 'cBBBBb', 'BBBBbb'], 'B', 0.04);
    g.fill(R.root2.bottom, PAL.b);
    /* —— 滑翔翼贴图(T-G03 形象层, UI spec §6.3/§5.1): 双翼共区只画
        wingL 系区; 色板五色自持常量与 icons.js ITEM_PIX.glider.map 同值
        同源(测试持独立真值钉两处防漂移)——不能引用其顶层常量: icons.js
        装载序(index.html:381)晚于 avatar.js(:326), avatar 载入即建傀儡
        触发 paint, 引用必 ReferenceError(boot 炸) —— */
    const WG_GOLD = [233, 177, 21]; /* 金骨主 #e9b115: 骨杆/辐条/前缘描边 */
    const WG_GOLD_L = [253, 255, 118]; /* 金高光 #fdff76: 翼尖粒 */
    const WG_MEMB_L = [208, 138, 90]; /* 膜亮缘 #d08a5a: 邻骨受光边 */
    const WG_MEMB = [176, 85, 58]; /* 膜主 #b0553a: 暖红棕膜身 */
    const WG_FOLD = [138, 64, 40]; /* 暗折线 #8a4028: 近后缘褶皱暗示 */
    g.noiseAll(R.wingL, WG_GOLD, 0.04); /* 骨杆: 金骨主轻噪底(展平=前缘金脊) */
    g.noiseAll(R.wingL3, WG_GOLD_L, 0.04); /* 翼尖粒: 金高光点缀(§6.2) */
    g.noiseAll(R.wingL2, WG_MEMB, 0.05); /* 膜身六面噪底打底 */
    /* 膜左右大面(弦向×展向, 平面盒可见主面): 前缘金骨描边 + 邻骨亮缘 +
       翼根扇开金辐条 + 近后缘暗折线; right 面 u 镜像(flip)左右对称画。
       面内定向(kit asSeen, 傀儡不镜像): 画布顶行=翼根(枢轴端),
       left 面首列=前缘骨侧, right 面镜像取 xAt() 折算 */
    for (const side of [['left', false], ['right', true]]) {
      const m = R.wingL2[side[0]]; const flip = side[1];
      const xAt = (x) => m[0] + (flip ? m[2] - 1 - x : x);
      g.fill([xAt(0), m[1], 1, m[3]], WG_GOLD); /* 前缘金骨描边 */
      g.fill([xAt(1), m[1], 1, m[3]], WG_MEMB_L); /* 前缘邻骨受光亮缘 */
      g.fill([xAt(m[2] - 2), m[1], 1, m[3]], WG_FOLD); /* 近后缘暗折线 */
      /* 金辐条 3 根: 自翼根(顶行)向翼缘扇开(§6.3, dragon 辐条同源) */
      for (const rib of [[5, 11], [7, 7], [8, 3]]) {
        const steps = Math.max(rib[0] - 2, rib[1] - 1);
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          g.px(xAt(Math.round(2 + (rib[0] - 2) * t)),
              m[1] + Math.round(1 + (rib[1] - 1) * t), WG_GOLD);
        }
      }
    }
    /* 膜顶/底窄边(弦向 1×10, 展平=翼前后缘): 首行金脊 + 次行亮缘 +
       末行暗折线(两面前后缘语言一致) */
    for (const f of ['top', 'bottom']) {
      const s = R.wingL2[f];
      g.fill([s[0], s[1], s[2], 1], WG_GOLD);
      g.fill([s[0], s[1] + 1, s[2], 1], WG_MEMB_L);
      g.fill([s[0], s[1] + s[3] - 1, s[2], 1], WG_FOLD);
    }
  }},
});
