'use strict';
/* ============================================================
   像素图标工坊 — 手绘像素图标(16×16 字符画 → 64×64 dataURL)
   tankIcon: 主菜单坦克演习场卡的入口图标 — emoji 🚙 各平台渲染不可控
   (有的机器上像救护车), 换成与游戏内军绿/履带同配色的像素坦克。
   itemIcon/iconOf (T8): ITEMS 全量键物品图标(T8 期 75 键起步: F4 农场链 67 +
   生态地编 8; 2026-11 world-tuning 期 ITEMS 139 键 / ITEM_PIX 89 图, 细件五张
   定稿 A1–A5 入册), 一期替换全部 emojii
   占位(设计稿 D13) — 掉落物 Sprite/快捷栏槽/配方书卡片共用 iconOf
   统一出口(有像素图返 dataURL, 未画返 emoji 文本, 未注册返空串)。
   怪物头像在怪物库(Mobs.face), 坦克型号图标在载具(Tank.icon),
   专注图标在 focus-icons.js。
   ============================================================ */
let tankIconCache = null; // 模块级 memo: 同图只画一次(实调 2 处——入口卡 IIFE + button-icons 委托, 曾是全清单唯一真重复绘制)
function tankIcon() {
  if (tankIconCache) return tankIconCache;
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d');
  const px = (x, y, w, h, col)=>{
    g.fillStyle = col; g.fillRect(x, y, w, h);
  };
  const GREEN='#5a6b4a'; const GREEN2='#6d7f58'; const DARK='#333a2e';
  const TRACK='#22261e'; const WHEEL='#454d3e'; const METAL='#8a9184';
  px(0, 4, 7, 2, DARK); // 炮管(朝左)
  px(0, 3, 2, 4, METAL); // 炮口制退器
  px(6, 2, 5, 1, GREEN2); // 炮塔顶
  px(5, 3, 7, 4, GREEN); // 炮塔
  px(3, 7, 12, 3, GREEN); // 车体
  px(3, 7, 2, 1, GREEN2); // 斜甲高光
  px(2, 10, 13, 4, TRACK); // 履带
  for (const x of [3, 5, 7, 9, 11, 13]) px(x, 11, 1, 2, WHEEL); // 负重轮
  // 放大尾收敛自家管线 pixToURL64(函数声明提升, 文件内先调后定义安全——C9 裁决微修)
  tankIconCache = pixToURL64(c);
  return tankIconCache;
}
(function() { // 入口卡换标(main.js 组合根之前的独立装配)
  const big = document.querySelector('#cardTank .big');
  if (big) big.innerHTML = '<img alt="坦克演习场" src="' + tankIcon() + '">';
})();

/* ============================================================
   物品像素图标 (itemIcon/iconOf, 术语见 GLOSSARY.md「像素图标工坊」)
   — 应用层·T8 扩展(设计稿 D13: 一期全量替换 emoji 占位)
   ------------------------------------------------------------
   画法: 每物品一张 16 行×16 列「字符画」, 字符查表上色('.'=透明),
   走 tankIcon 同款管线(16×16 画布 → 关平滑放大 64×64 → dataURL)。
   工具 16 条共用 4 张字符画, '#'主/'+'亮/'-'暗/'o'描边 四字符按四阶色板
   替换 — 色板与 held-item.js mkToolDef 同源(木/石/铁/钻), 视觉
   口径单一。风格参考 MC 观感语言, 全部程序自绘(版权口径 D13)。
   interface: itemIcon(itemId)·iconOf(itemId)·iconOfGray(itemId)(灰版)·ITEM_PIX(字符画数据表)
   依赖: ITEMS(items-core.js, 加载序先于本文件(见 index.html))
   可测性: 绘制走 document.createElement, Node 单测注入 canvas 桩
   (test/icons-item.test.js); 字符画数据段零依赖可直接断言。
   ============================================================ */

/* 四阶色板 — 键名与 ITEMS 工具 id 后缀一致, 基色照抄 held-item.js;
   outline = 剑薄片描边槽(2026-10-29 剑建模票新增, 镐斧锹画未用此字符):
   正典每阶一条通长暗描边(mc-sword-model-research.md §2.3/§2.4), 色值参照
   正典 per-tier 描边档(版权口径 D13: 只取观感语言, 像素自绘) */
const PIX_TIER = {
  wood: {main: '#8a5a2b', light: '#a8743d', dark: '#6b451f', outline: '#20180a'},
  stone: {main: '#8a8f98', light: '#a3a8b0', dark: '#6e737c', outline: '#212121'},
  iron: {main: '#d8dde4', light: '#eef1f5', dark: '#b0b7c0', outline: '#181818'},
  diamond: {main: '#4ee1d2', light: '#7feee2', dark: '#2fb8aa', outline: '#082520'},
  /* 金银阶(装备 T3): 图标色板(调研 mc-equipment-research §7.2, 资产解码实测
     观感语言——层贴图色板是另一套, T4 穿戴观感用不得混) */
  gold: {main: '#e9b115', light: '#fdff76', dark: '#825d16', outline: '#3f2e0e'},
  netherite: {main: '#5d565d', light: '#766a76', dark: '#312828', outline: '#171111'},
};
const PIX_HANDLE = {light: '#a0703c', dark: '#7a5228'}; // 木柄(比 wood 阶提亮一档区分)

/* ---------- 工具字符画: 柄统一斜 45° 左下→右上, 头在右上(MC 惯例) ---------- */
const PICK_ART = [ // 镐: 「⌒」弧头扣柄顶, 两翼尖下垂
  '................',
  '................',
  '.....++++++.....',
  '....########....',
  '...-########-...',
  '..--..WW....--..',
  '..-...Ww.....-..',
  '....Ww..........',
  '...Ww...........',
  '..Ww............',
  '.Ww.............',
  'Ww..............',
  '................',
  '................',
  '................',
  '................',
];
const AXE_ART = [ // 斧: 块状刃挂柄顶左侧, 刃口朝下
  '................',
  '................',
  '...++++.........',
  '..+#####........',
  '..+###Ww........',
  '...##Ww.........',
  '....Ww..........',
  '...Ww...........',
  '..Ww............',
  '.Ww.............',
  'Ww..............',
  '................',
  '................',
  '................',
  '................',
  '................',
];
const SWORD_ART = [ // 剑: MC 正典结构(柄左下/尖右上占满对角) — 3px 刃带+通长亮线
  // (+) + 垂刃斜杆护手跨刃两侧 + 木柄 + 柄尾圆头(o); 逐像素转写 vanilla 铁剑
  // 解码网格并换本仓色板槽(mc-sword-model-research.md §2.2→§2.6 — 旧画
  // 1-2px 细刃/横条护手/无柄尾是「不帅」的资产级根源); 同形换四阶色板,
  // 贴图同源兼作手持薄片(held-item 剑 def 的 art 部件)
  '.............ooo',
  '............-++o',
  '...........-#++o',
  '..........-#++o.',
  '.........-+##o..',
  '........-+##o...',
  '..--...-###o....',
  '..---.-###o.....',
  '...-#o###o......',
  '...-##-#o.......',
  '....---o........',
  '...wwo--o.......',
  '..wWw.oo-o......',
  '--ww....oo......',
  '--o.............',
  'ooo.............',
];
const SHOVEL_ART = [ // 锹: 圆角铲斗 + 斜柄
  '................',
  '................',
  '.....++++.......',
  '....+####-......',
  '....+####-......',
  '....+#Ww........',
  '.....Ww.........',
  '....Ww..........',
  '...Ww...........',
  '..Ww............',
  '.Ww.............',
  'Ww..............',
  '................',
  '................',
  '................',
  '................',
];

/* ---------- 盔甲字符画(装备 T3): 正典图标观感自绘 4 张 × 六阶色板换板
   生成 24 键(正典「同形换色板」机制, 调研 §7.2/§10 建议③); 密度锚=正典
   不透明像素数 头 78/胸 138/腿 104/靴 88(±8 容差断言, 自绘逼近不逐像素追)。
   字符槽: #主/+亮/-暗/g 金粒点缀(仅下界可见=金亮色, 他阶融本阶亮色——
   设计稿 §4.1「下界合金点缀正典金粒高光」) —— */
const HELMET_ART = [ // 头盔(2026-11-05 重画: 旧画左偏不对称): 光沿圆顶 + 面甲缝(g 隅点) + 下颌条 + 双护颈
  '................',
  '....++++++++....',
  '..############..',
  '..############..',
  '..###g----g###..',
  '..###------###..',
  '..############..',
  '...##########...',
  '...###....###...',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
];
const CHESTPLATE_ART = [ // 胸甲(重画): 双肩+领口豁 + 胸徽(g 粒) + 侧影线 + 腰带暗缝 — 全表最密件
  '................',
  '..###......###..',
  '..###......###..',
  '..####....####..',
  '..############..',
  '..############..',
  '..#-##gggg##-#..',
  '..############..',
  '..############..',
  '..############..',
  '..###------###..',
  '..############..',
  '...##########...',
  '....########....',
  '................',
  '................',
];
const LEGGINGS_ART = [ // 护腿(重画): 腰带(g 粒扣) + 暗缝 + 双直筒裤腿(裆下对称分叉)
  '................',
  '..############..',
  '..#####gg#####..',
  '..##-######-##..',
  '..####....####..',
  '..####....####..',
  '..####....####..',
  '..####....####..',
  '..####....####..',
  '..####....####..',
  '..###......###..',
  '..###......###..',
  '..##........##..',
  '...+........+...',
  '................',
  '................',
];
const BOOTS_ART = [ // 靴子(重画): 双靴筒(g 扣) + 外撇鞋头 + 暗缘鞋底
  '................',
  '..####....####..',
  '..g###....###g..',
  '..####....####..',
  '..####....####..',
  '..#####..#####..',
  '.######..######.',
  '.######..######.',
  '.-####-..-####-.',
  '.------..------.',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
];
const GLIDER_ART = [ // 滑翔翼(滑翔翼 T-G01, UI spec §5.2 字符画逐字符照抄——已程序验证 16×16 左右镜像对称): 展开双翼——金骨弧缘+暖红棕膜+中央金脊+底部金鞍座+双伞绳点
  '................',
  '..g..........g..',
  '..gg........gg..',
  '..g+g......g+g..',
  '..g++g....g++g..',
  '.g++-+g..g+-++g.',
  '.g++---gg---++g.',
  '.g++---gg---++g.',
  '..g+---gg---+g..',
  '..g----gg----g..',
  '...g---gg---g...',
  '....g--gg--g....',
  '....wGggggGw....',
  '................',
  '................',
  '................',
];

/* ---------- 材料与物品字符画(正交视角, MC 观感语言) ---------- */
const DEBRIS_ART = [ // 远古残骸(装备 T3): 深紫灰硬块 + 棕色化石纹斑(b 槽)
  '................',
  '..############..',
  '.-############-.',
  '.-##b#####b##b-.',
  '.-#bbb##bbb##b-.',
  '.-##bb###bb###-.',
  '.-###b#b#b####-.',
  '.-#bb##bb#bbb#-.',
  '.-##b###b###b#-.',
  '.-#bbb#b##bb##-.',
  '.-##b#bbb##b#b-.',
  '.-############-.',
  '..############..',
  '................',
  '................',
  '................',
];
const LOG_ART = [ // 原木: 竖圆柱, 顶面浅色年轮带
  '................',
  '................',
  '....tttttttt....',
  '...bttttttttb...',
  '...bmlmmmlmmb...',
  '...bmmmmlmmmb...',
  '...bmlmmmlmmb...',
  '...bmmmlmmmmb...',
  '...bmlmmmlmmb...',
  '...bmmmmlmmmb...',
  '...bmlmmmlmmb...',
  '...bmmmlmmmmb...',
  '...bmlmmmlmmb...',
  '...bmmmmmmmmb...',
  '................',
  '................',
];
const PLANKS_ART = [ // 木板: 横板条 + 错位竖缝
  '................',
  '................',
  '..llllllllllll..',
  '..mmmmmmmmdmmm..',
  '..mmmmmmmmdmmm..',
  '..dddddddddddd..',
  '..llllllllllll..',
  '..mmmdmmmmmmmm..',
  '..mmmdmmmmmmmm..',
  '..dddddddddddd..',
  '..llllllllllll..',
  '..mmmmmmmmmmdm..',
  '..mmmmmmmmmmdm..',
  '..dddddddddddd..',
  '................',
  '................',
];
const STICK_ART = [ // 木棍: 斜 45° 双色棍
  '................',
  '................',
  '................',
  '...........Ww...',
  '..........Ww....',
  '.........Ww.....',
  '........Ww......',
  '.......Ww.......',
  '......Ww........',
  '.....Ww.........',
  '....Ww..........',
  '...Ww...........',
  '..Ww............',
  '................',
  '................',
  '................',
];
const SAPLING_ART = [ // 树苗: 叶团 + 细杆(L=亮叶)
  '................',
  '......gg........',
  '.....gLgg.......',
  '....gggLgg......',
  '....gdgggg......',
  '.....gwgw.......',
  '......ww........',
  '......ww........',
  '......ww........',
  '......ww........',
  '......ww........',
  '.....wwww.......',
  '................',
  '................',
  '................',
  '................',
];
const COAL_ART = [ // 矿炭共用团块形: coal 黑亮 / charcoal 褐灰
  '................',
  '................',
  '................',
  '.....cccc.......',
  '....cccccc......',
  '...cccLcccc.....',
  '...ccccccccc....',
  '..cccLcccccc....',
  '..cccccccdcc....',
  '..cccccccccc....',
  '...ccdccccc.....',
  '....cccccc......',
  '.....cccc.......',
  '................',
  '................',
  '................',
];
const ORE_ART = [ // 矿石共用形: 石底 + 嵌斑(铁斑米粉 / 金斑明黄)
  '................',
  '................',
  '..ssLssssssdss..',
  '..sssssssssssd..',
  '..soosssssssss..',
  '..soOossssooss..',
  '..soosssssssss..',
  '..sssssssoosss..',
  '..sssssssoOoss..',
  '..sssssssoosss..',
  '..sssssdssssss..',
  '..ssssssssdsss..',
  '..sdssssssssss..',
  '..ssssssssdsss..',
  '................',
  '................',
];
const INGOT_ART = [ // 锭共用形: 上窄下宽梯形 + 亮顶
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '.....++++.......',
  '....+####-......',
  '...+######-.....',
  '...+######-.....',
  '..-########-....',
  '..----------....',
  '................',
  '................',
  '................',
  '................',
];
const DIAMOND_ART = [ // 钻石: 青蓝宝石, 亮台面 + 渐收底尖
  '................',
  '................',
  '................',
  '.....llll.......',
  '....l####d......',
  '...l######d.....',
  '...l#llll#d.....',
  '....m####d......',
  '.....m##d.......',
  '......md........',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
];
const STAR_ART = [ // 下界之星: 四芒星, 亮心 + 淡金芒(必得奖杯件)
  '................',
  '.......l........',
  '.......#........',
  '......###.......',
  '......###.......',
  '...l..###..l....',
  '...ll.###.ll....',
  '...l#######l....',
  '...l#######l....',
  '...ll.###.ll....',
  '...l..###..l....',
  '......###.......',
  '......###.......',
  '.......#........',
  '.......#........',
  '................',
];
const EYE_ART = [ // 蜘蛛眼: 红眼球 + 黑瞳 + 白高光
  '................',
  '................',
  '................',
  '.....mmmm.......',
  '....mmmmmm......',
  '...mmmmmmmm.....',
  '..mmmkkkkmmm....',
  '..mmkkhhkkmm....',
  '..mmmkkkkmmm....',
  '...mmmmmmmm.....',
  '....mmddmm......',
  '.....dddd.......',
  '................',
  '................',
  '................',
  '................',
];
const TEAR_ART = [ // 恶魂之泪: 上尖水滴 + 左上高光
  '................',
  '................',
  '.......m........',
  '.......m........',
  '......mm........',
  '......mmm.......',
  '.....mmmm.......',
  '.....mmmmm......',
  '....mmlmmmm.....',
  '....mllmmmm.....',
  '....mmmmmmm.....',
  '....mmmmmmd.....',
  '.....mmmdd......',
  '......ddd.......',
  '................',
  '................',
];
const SHELL_ART = [ // 潜影壳: 紫壳圆顶 + 竖亮缝 + 深底沿
  '................',
  '................',
  '................',
  '.....mmmm.......',
  '....mmlmmm......',
  '...mmlmmmmm.....',
  '...mlmmmmmm.....',
  '..mmmmmmmmmm....',
  '..mmmmmmmmdm....',
  '..mmmmmmmddd....',
  '..ddddddddddd...',
  '................',
  '................',
  '................',
  '................',
  '................',
];
const FLESH_ART = [ // 腐肉: 暗红不规则块 + 粉洞
  '................',
  '................',
  '................',
  '....mmmmm.......',
  '...mmlmmmm......',
  '..mmmmmpmmmmm...',
  '..mlmmmmmmmdm...',
  '..mmmpmmmmmmm...',
  '..mmmmmmmpmmm...',
  '..dmmmmmmmmdm...',
  '...mmmmpmmmm....',
  '....dmmmmm......',
  '................',
  '................',
  '................',
  '................',
];
const BONE_ART = [ // 骨头: 两端球 + 中间亮杆
  '................',
  '................',
  '................',
  '................',
  '..mmm......mmm..',
  '.mmmm......mmmm.',
  '.mmmmmmmmmmmmmm.',
  '.mmmllllllllmmm.',
  '.mmmmddddddmmmm.',
  '..mmm......mmm..',
  '..ddd......ddd..',
  '................',
  '................',
  '................',
  '................',
  '................',
];
const PILE_ART = [ // 粉堆共用形: gunpowder 灰 / bone_meal 白 / iron_nugget 铁阶
  '................',
  '................',
  '................',
  '................',
  '................',
  '.......ll.......',
  '......lmml......',
  '.....lmmlml.....',
  '....lmmlmmml....',
  '...lmmdmmmmdl...',
  '..lmmdmmmmddml..',
  '.lddddddddddddl.',
  '................',
  '................',
  '................',
  '................',
];
const STRING_ART = [ // 线: S 形弯线
  '................',
  '................',
  '.....lm.........',
  '.....mm.........',
  '....mm..........',
  '....mm..........',
  '.....mm.........',
  '......mm........',
  '.......mm.......',
  '........mm......',
  '........mm......',
  '.........mm.....',
  '.........md.....',
  '................',
  '................',
  '................',
];
const BALL_ART = [ // 圆球共用形: slimeball 绿 / clay_ball 灰蓝
  '................',
  '................',
  '................',
  '.....mmmm.......',
  '....mmmmmm......',
  '...mmlmmmmm.....',
  '...mlmmmmmmm....',
  '...mmmmmmmmm....',
  '...mmmmmmmmm....',
  '...mmmmmmmmd....',
  '....mmmmdd......',
  '.....dddd.......',
  '................',
  '................',
  '................',
  '................',
];
const WHEAT_ART = [ // 小麦: 三束穗 + 秆
  '................',
  '..l.l...l.l...l.',
  '...mm...mm...mm.',
  '...lm...lm...lm.',
  '...mm...mm...mm.',
  '...ml...ml...ml.',
  '...mm...mm...mm.',
  '...s....ss....s.',
  '...s....ss....s.',
  '...s....ss....s.',
  '...s....ss....s.',
  '...s....ss....s.',
  '...s....ss....s.',
  '................',
  '................',
  '................',
];
const SEEDS_ART = [ // 种子: 散落绿籽粒
  '................',
  '................',
  '................',
  '....mm......mm..',
  '....ml......mm..',
  '................',
  '................',
  '......mm........',
  '......lm........',
  '................',
  '...mm.......mm..',
  '...ml.......ml..',
  '................',
  '.....mm.........',
  '.....lm.........',
  '................',
];
const BRICK_ART = [ // 红砖: 单砖横放 + 孔痕
  '................',
  '................',
  '................',
  '................',
  '................',
  '..llllllllllll..',
  '..mmmmmmmmmmmm..',
  '..mmmddmmmddmm..',
  '..mmmmmmmmmmmm..',
  '..mmddmmmmmddm..',
  '..dddddddddddd..',
  '................',
  '................',
  '................',
  '................',
  '................',
];
const WALL_ART = [ // 砖墙共用形: bricks 红 / stone_bricks 灰, 错缝砌墙
  '................',
  '................',
  '..mmmmmmfmmmmm..',
  '..mmmmmmlfmmmm..',
  '..mmmmmmfmmmmm..',
  '..ffffffffffff..',
  '..mmfmmmmmmmmf..',
  '..mlfmmmmmmmlf..',
  '..mmfmmmmmmmmf..',
  '..ffffffffffff..',
  '..mmmmmmfmmmmm..',
  '..mmmmmmlfmmmm..',
  '..mmmmmmfmmmmm..',
  '..ffffffffffff..',
  '................',
  '................',
];
const SHEARS_ART = [ // 剪刀: 张开双刃 + 合流柄 + 空心双指环
  '................',
  '....ii......ii..',
  '....iiI....iiI..',
  '....iii....iii..',
  '....iii....iii..',
  '....iii....iii..',
  '.....iii..iii...',
  '......iii.iii...',
  '.......iiii.....',
  '......diid......',
  '..dddd....dddd..',
  '..d..d....d..d..',
  '..d..d....d..d..',
  '..dddd....dddd..',
  '................',
  '................',
];
const APPLE_ART = [ // 苹果: 红果 + 柄 + 叶
  '................',
  '.......st.......',
  '.......st.EEE...',
  '.....mmmmm......',
  '....mlmmmmm.....',
  '....mlmmmmmd....',
  '...mmmmmmmmdd...',
  '...mmmmmmmmdd...',
  '...mmmmmmmmmmd..',
  '...mmmmmmmmmmd..',
  '....mmmmmmmmdd..',
  '....mmmmmmddd...',
  '.....ddddd......',
  '................',
  '................',
  '................',
];
const GOLD_APPLE_ART = [ // 金苹果(F3): 苹果同构换金板, 果面缀红高光(r, 二期设计稿 §3)
  '................',
  '.......st.......',
  '.......st.EEE...',
  '.....mmmmm......',
  '....mlrmmmm.....',
  '....mlmmmmmd....',
  '...mmmrmmmmdd...',
  '...mmmmmmmmdd...',
  '...mmmmrmmmmmd..',
  '...mmmmmmmmmmd..',
  '....mmmrmmmdd...',
  '....mmmmmmddd...',
  '.....ddddd......',
  '................',
  '................',
  '................',
];
const BREAD_ART = [ // 面包: 长圆条 + 斜切纹
  '................',
  '................',
  '................',
  '................',
  '....llllllll....',
  '...llllllllll...',
  '...mmmllmmmmm...',
  '...mllmmmmmdm...',
  '...mmmmllmmmm...',
  '...mmmmmlllmm...',
  '...dmmmmmmdmm...',
  '....dddddddd....',
  '................',
  '................',
  '................',
  '................',
];
const DIRT_ART = [ // 泥土: 土色块 + 深浅噪点
  '................',
  '................',
  '..lmmlmmmmlmmm..',
  '..mmmmdmmmmmmd..',
  '..mdmmmmmmmmmm..',
  '..mmmmmlmmmdmm..',
  '..dmmmmmmmmlmm..',
  '..mmmdmmmmmmmm..',
  '..mmmmmmdmmmmm..',
  '..mmmmmmmmdmmm..',
  '..mlmmmmmmmmmd..',
  '..mmmmdmmmmmmm..',
  '..dmmmmmlmmmmm..',
  '..mmmmmmmmmmdm..',
  '................',
  '................',
];
const SAND_ART = [ // 沙子: 沙色块 + 噪点
  '................',
  '................',
  '..mmlmmmmmmlmm..',
  '..mmmmmdmmmmmm..',
  '..mdmmmmmmlmmm..',
  '..mmmmdmmmmmmd..',
  '..mlmmmmmmmmmm..',
  '..mmmmmmdmmmmm..',
  '..mmmmmmmmmdmm..',
  '..mmdmmmmmlmmm..',
  '..mmmmmmlmmmmm..',
  '..mdmmmmmmmmdm..',
  '..mmmmdmmmmmml..',
  '..mlmmmmmmmmmm..',
  '................',
  '................',
];
const COBBLE_ART = [ // 圆石: 大石面 + 蜈蚣状裂缝
  '................',
  '................',
  '.llllllllllllll.',
  '.llmmmmmmmmmmll.',
  '.lmmmmdddmmmmml.',
  '.mmmmdddddmmmmm.',
  '.mmddmmmmdddmmm.',
  '.mmmmmmmmdddmmm.',
  '.mmmdddmmmmmmmm.',
  '.mmddddmmmmmmmm.',
  '.mmmmmmmmmdddmm.',
  '.dmmmmmmmmmdddm.',
  '.ddmmmddddmmmmd.',
  '.dddddddddddddd.',
  '................',
  '................',
];
const STONE_ART = [ // 石头: 整石面 + 稀疏颗粒(比圆石干净)
  '................',
  '................',
  '..ssLsssssssds..',
  '..ssssssssssss..',
  '..ssdsssssssss..',
  '..ssssssdsssss..',
  '..sLssssssssss..',
  '..ssssssssssss..',
  '..ssssssLsssss..',
  '..sdssssssssss..',
  '..ssssssssdsss..',
  '..ssssssssssss..',
  '..ssdssssssLss..',
  '..ssssssssssds..',
  '................',
  '................',
];
const GLASS_ART = [ // 玻璃: 亮框 + 半透明面 + 斜高光(透明底)
  '................',
  '................',
  '..ffffffffffff..',
  '..fggggggggggf..',
  '..fghggggggggf..',
  '..fgghgggggggf..',
  '..fggghggggggf..',
  '..fgggghgggggf..',
  '..fggggghggggf..',
  '..fgggggghgggf..',
  '..fdgggggggggf..',
  '..fggggggggggf..',
  '..fddddddddddf..',
  '................',
  '................',
  '................',
];
const MOSSY_ART = [ // 苔石: 圆石面 + 绿苔斑覆盖
  '................',
  '................',
  '.vllllllllllllv.',
  '.llvmmmmmmmmml..',
  '.lmmmmdddmmmvml.',
  '.mmmvdddddVmmmm.',
  '.mmddmvmmdddmmm.',
  '.mmvmmmmmdddmmm.',
  '.mmmdddmmmmvmmm.',
  '.mmvdddmmmmmmmm.',
  '.mmmmmmmmvdddmm.',
  '.dVmmmmmmmmdddm.',
  '.ddmvvddddmmmmd.',
  '.dddddddddddddd.',
  '................',
  '................',
];
const LEAVES_ART = [ // 树叶: 叶团 + 透明孔洞(透隙观感)
  '................',
  '................',
  '....lmmmml......',
  '..lmmlmmmmmll...',
  '.lmmmmmlmmmmml..',
  '.mmml.mmmmmlmmm.',
  'lmmdmm.mmmmmdlmm',
  'lmmdmmm.mmmmdlmm',
  '.mmm.mmmlmm.mmm.',
  '.lmmmm.mmmm.mm..',
  '..lmm.mmmlm.ml..',
  '...lm.mm..m.l...',
  '....l..l...l....',
  '................',
  '................',
  '................',
];
const TORCH_ART = [ // 火把: 木杆 + 燃焰(外橙中亮心黄)
  '................',
  '.......ff.......',
  '......ffff......',
  '.....f2222f.....',
  '.....f2332f.....',
  '......f22f......',
  '.......WW.......',
  '.......Ww.......',
  '.......Ww.......',
  '.......Ww.......',
  '.......Ww.......',
  '.......Ww.......',
  '.......Ww.......',
  '.......Ww.......',
  '................',
  '................',
];
const TABLE_ART = [ // 工作台: 十字网格桌面板 + 拼缝侧板
  '................',
  '................',
  '..gggggggggggg..',
  '..gmmmmggmmmmg..',
  '..gmmmmggmmmmg..',
  '..gggggggggggg..',
  '..ssssssssssss..',
  '..sllsssssslls..',
  '..ssssssssssss..',
  '..ssdssssssdss..',
  '..ssssssssssss..',
  '..sllsssssslls..',
  '..ssssssssssss..',
  '..sdsdsdsdsdsd..',
  '................',
  '................',
];
const FURNACE_ART = [ // 熔炉: 石体 + 黑炉口 + 炉膛火
  '................',
  '................',
  '..ssLsssssssds..',
  '..ssssssssssss..',
  '..ssssssssssss..',
  '..sdssssssssds..',
  '..sskkkkkkkkss..',
  '..skkkkkkkkkks..',
  '..skkkkkkkkkks..',
  '..skkFFFFFFkks..',
  '..skkffffffkks..',
  '..skkkkkkkkkks..',
  '..ssssssssssss..',
  '..sdssssssdsss..',
  '................',
  '................',
];
const CHEST_ART = [ // 箱子: 亮木盖 + 深色盖缝箍 + 中央金属锁扣
  '................',
  '................',
  '..llllllllllll..',
  '..lmmmmmmmmmml..',
  '..dddddddddddd..',
  '..mmmmkkkkmmmm..',
  '..mmmmkKKkmmmm..',
  '..mmmmkkkkmmmm..',
  '..mmmmmmmmmmmm..',
  '..mllmmmllmmmm..',
  '..mmmmmmmmmmmm..',
  '..mddmmmddmmmm..',
  '..mmmmmmmmmmmm..',
  '..dddddddddddd..',
  '................',
  '................',
];
const BAGUP_ART = [ // 大背包: 线提手 + 亮革盖 + 暗缝 + 主体金扣 + 双侧贴袋
  '................',
  '................',
  '....ss....ss....',
  '....ss....ss....',
  '...LLLLLLLLLL...',
  '..lLLLLLLLLLLl..',
  '..lddddddddddl..',
  '..mmmmKKKKmmmm..',
  '..mmmmkKKkmmmm..',
  '..mmmmKKKKmmmm..',
  '..mmmmmmmmmmmm..',
  '..mLLmmmmmmLLm..',
  '..mLLmmmmmmLLm..',
  '..mmmmmmmmmmmm..',
  '..dddddddddddd..',
  '................',
];
const TNT_ART = [ // TNT: 红柱 + 白标带 + 三个黑字块(16px 画不下字母)
  '................',
  '................',
  '...rrrrrrrrrr...',
  '...rrRrrrrrrr...',
  '...rrrrrrrrrr...',
  '...wwwwwwwwww...',
  '...wkkwwkkwwk...',
  '...wkkwwkkwwk...',
  '...wwwwwwwwww...',
  '...rrrrrdrrrr...',
  '...rrrrrrrrrr...',
  '...rrRrrrrdrr...',
  '...rrrrrrrrrr...',
  '...rdrdrdrdrd...',
  '................',
  '................',
];
const PORTAL_ART = [ // 下界传送门(下界并入探险 D3): 黑曜石深色门框 + 紫色漩涡门面(同心涡环+亮心, 门框色对齐 B_OBSIDIAN, 门面紫对齐 B_PORTAL)
  '................',
  '..oooooooooooo..',
  '..OlllllllsllO..',
  '..OllllllllllO..',
  '..OlmmmmmmmmlO..',
  '..OlmddddddmlO..',
  '..OlmdlllldmlO..',
  '..OlmdlmmldmlO..',
  '..OlmdlssldmlO..',
  '..OlmdlssldmlO..',
  '..OlmdlmmldmlO..',
  '..OlmdlllldmlO..',
  '..OlmddddddmlO..',
  '..OlsmmmmmmmlO..',
  '..OOOOOOOOOOOO..',
  '................',
];
const BOW_ART = [ // 弓: 左弧木弓臂 + 右侧竖弦
  '................',
  '................',
  '......WWWss.....',
  '.....WW...s.....',
  '....WW....s.....',
  '...WW.....s.....',
  '...Ww.....s.....',
  '...Ww.....s.....',
  '...Ww.....s.....',
  '...Ww.....s.....',
  '....Ww....s.....',
  '....Ww....s.....',
  '.....WW...s.....',
  '......WWWss.....',
  '................',
  '................',
];
const MEAT_ART = [ // 肉排(F4 农场链): 生熟牛/猪/羊共用形, 色板区分生(红粉)熟(焦褐)
  '................',
  '................',
  '................',
  '...llllllll.....',
  '..lmmmmmmmmd....',
  '..lmldmmmmmd....',
  '..lmmmmmldmd....',
  '..lmmdmmmmmd....',
  '..lmmmmmmdmd....',
  '..ldmmmmmmml....',
  '...lddddddl.....',
  '................',
  '................',
  '................',
  '................',
  '................',
];
const DRUMSTICK_ART = [ // 鸡腿(F4): 生熟鸡肉共用形(骨柄白色不换板)
  '................',
  '................',
  '....llll........',
  '...lmmmml.......',
  '..lmmmmmml......',
  '..lmmmmmml......',
  '..ldmmmmml......',
  '...ldmmml.......',
  '....ldwl........',
  '.....ww.........',
  '.....ww.........',
  '......ww........',
  '......ww........',
  '.......wb.......',
  '................',
  '................',
];
const LEATHER_ART = [ // 皮革(F4): 摊开的兽皮(四角圆润 + 皮纹暗斑)
  '................',
  '................',
  '................',
  '..lllllllllll...',
  '.lmmmmmmmmmmml..',
  '.lmmdmmmmmmdml..',
  '.lmmmmmmmmmmml..',
  '.lmmmmmldmmmml..',
  '.lmmmmmmmmmmml..',
  '.lmldmmmmmmdml..',
  '.lmmmmmmmmmmml..',
  '..llddllllddl...',
  '................',
  '................',
  '................',
  '................',
];
const FEATHER_ART = [ // 羽毛(F4): 斜 45° 羽片 + 根部羽柄
  '................',
  '..........lll...',
  '.........lmdl...',
  '........lmmml...',
  '........lmmml...',
  '.......lmmml....',
  '......lmmml.....',
  '.....lmmml......',
  '....lmmml.......',
  '...lmmdl........',
  '...ldml.........',
  '...lwl..........',
  '..lww...........',
  '..ww............',
  '................',
  '................',
];
const WOOL_ART = [ // 羊毛团(F4): 蓬松云团状(暗点勾边 + 亮斑起绒)
  '................',
  '................',
  '.....llllll.....',
  '...llmmmmmmll...',
  '..lmmmmmdmmml...',
  '..lmmdmmmmmml...',
  '.lmmmmmmmmdmml..',
  '.lmdmmmmmmmmml..',
  '.lmmmmmdmmmml...',
  '..lmmmmmmmmml...',
  '..ldmmmdmmmml...',
  '...lldmdllll....',
  '................',
  '................',
  '................',
  '................',
];
const BED_ART = [ // 床(昼夜 D6): 侧视 — 白枕红毯木框四脚(§7.1 顶红毯/侧深红同语言)
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '..W...........W.',
  '..WPPpppprrrrrrW',
  '..wPpppRRRRRRRw.',
  '..wmmdRRRRRRRmw.',
  '..wmmmmmmmmmmmw.',
  '..wW.......wW.w.',
  '.dwW.......wW.wd',
  '................',
  '................',
  '................',
];
const LANTERN_ART = [ // 灯笼(昼夜 D7): 提梁挂环+深色骨架+暖黄光芯(白热亮心, §8.1 光芯配色与火把焰同语言)
  '................',
  '................',
  '......hhhh......',
  '.....h....h.....',
  '.....h....h.....',
  '....KKKKKKKK....',
  '....KfFFFFfK....',
  '....KFWWWWFK....',
  '....KFWWWWFK....',
  '....KfFFFFfK....',
  '....KKKKKKKK....',
  '.....kKKKKk.....',
  '................',
  '................',
  '................',
  '................',
];
const SNOW_ART = [ // 雪块(生态地图): 雪白块面 + 深浅噪点 + 亮闪双像素(S=闪点)
  '................',
  '................',
  '..mlmmmmmmmlmm..',
  '..mmmmmdmmmmmm..',
  '..mdmmmmmmmmdm..',
  '..mmmmmmlmmmmm..',
  '..mmmSmmmmdmmm..',
  '..mmmdmmmmmlmm..',
  '..mlmmmmSmmmmm..',
  '..mmmmmmmmmdmm..',
  '..mdmmmlmmmmmm..',
  '..mmmmmdmmmmlm..',
  '..mlmmmmmmmmdm..',
  '..mmmdmmmlmmmm..',
  '................',
  '................',
];
const CACTUS_ART = [ // 仙人掌(生态地图): 竖棱柱 — 亮棱(l)/暗缝(d)相间 + 棱尖刺点(n), 上下缘暗收
  '................',
  '....llllllll....',
  '....dmlmmlmd....',
  '....dmlmmlmd....',
  '....dnlmmlnd....',
  '....dmlmmlmd....',
  '....dmlmmlmd....',
  '....dmlmmlmd....',
  '....dnlmmlnd....',
  '....dmlmmlmd....',
  '....dmlmmlmd....',
  '....dmlmmlmd....',
  '....dnlmmlnd....',
  '....dmlmmlmd....',
  '....dddddddd....',
  '................',
];
const SANDSTONE_ART = [ // 砂岩(生态地图): 沉积层带 — 亮层(l)/砂面(m)/层间缝(d)三段循环 + 噪斑
  '................',
  '................',
  '..llllllllllll..',
  '..mmmmmmmmmmmm..',
  '..mmmdmmmmmmmm..',
  '..dddddddddddd..',
  '..llllllllllll..',
  '..mmmmmmmdmmmm..',
  '..mmmmmmmmmmmm..',
  '..dddddddddddd..',
  '..llllllllllll..',
  '..mmmmmmmmmmmm..',
  '..mmmmmmmmdmmm..',
  '..dddddddddddd..',
  '................',
  '................',
];
const FLOWER_ART = [ // 花共用形(生态地图): 绿茎双叶 + 花头外圈瓣(p/P 亮)/中心(c) — 兰花/蒲公英/雏菊换色板
  '................',
  '................',
  '................',
  '.....pppppp.....',
  '....pPppppPp....',
  '....ppccccpp....',
  '....pPccccPp....',
  '.....pppppp.....',
  '.......ss.......',
  '.......ss.......',
  '.......ss.......',
  '.....ggss.......',
  '.......ss.gg....',
  '.......ss.......',
  '.......ss.......',
  '................',
];

/* 门(合成家具, docs/door-window-design.md): 竖板双扇门形, 中缝+外框+右下门把手 */
const DOOR_ART = [
  '................',
  '...ddddddddddd..',
  '...dlmmddmmld...',
  '...dlmmddmmld...',
  '...dlmmddmmld...',
  '...dlmmddmmld...',
  '...dlmmddmmld...',
  '...dlmmddmmld...',
  '...dlmmddmKld...',
  '...dlmmddmkld...',
  '...dlmmddmmld...',
  '...dlmmddmmld...',
  '...dlmmddmmld...',
  '...dlmmddmmld...',
  '...ddddddddddd..',
  '................',
];

/* 玻璃板(窗): MC 正典物品图标口径的窄竖条(6 宽满高)——配方书里与玻璃块
   (GLASS_ART 全格方板)一眼可分, 读得出「6 方块 → 16 薄板」; 观感语言同源
   (亮框 + 半透明芯 + 斜高光, 色表同 GLASS 条目) */
const PANE_ART = [
  '................',
  '.....ffffff.....',
  '.....fggggf.....',
  '.....fghggf.....',
  '.....fghggf.....',
  '.....fgghgf.....',
  '.....fgghgf.....',
  '.....fgghgf.....',
  '.....fgghgf.....',
  '.....fgghgf.....',
  '.....fgghgf.....',
  '.....fgghgf.....',
  '.....fgghgf.....',
  '.....fggggf.....',
  '.....ffffff.....',
  '................',
];

/* 南瓜字符画(mob-crafting T1): 一张画两用——雕刻版暗脸槽 k=深棕刻痕,
   未雕刻版 k=暗橙棱影(零第二张画, 共用形换色板同款惯例); w=短茎 */
const PUMPKIN_FACE_ART = [
  '................',
  '.......ww.......',
  '......ww........',
  '....dddddddd....',
  '..ddmmmmmllmdd..',
  '.dmmlmlllmllmd..',
  '.dmlkkllllkkld..',
  '.dmlkkllllkkld..',
  '.dmlllllllllld..',
  '.dmlllllllllld..',
  '.dmllklklklkld..',
  '.dmmllklklklmd..',
  '..dmllllllllmd..',
  '...ddmmmmmddd...',
  '................',
  '................',
];

/* 篝火字符画(UI 定稿 §3.2 定稿, 篝火 T-C7 逐字符落位): 火坑柴堆侧视——上半四档
   色阶火苗(白芯→亮黄→橙), 下半原木床三档横梁+两端对角短棍+余烬炭点; 九色色板
   同源见 UI 定稿 §3.1, 密度 106 实像素与 glider 同档 */
const CAMPFIRE_ART = [
  '................',
  '................',
  '........f.......',
  '........fF......',
  '.......fFFf.....',
  '......fFWWFf....',
  '.....fFWwWFf....',
  '....fFWwwWFf....',
  '....FFWwwWFF....',
  '...fFFWWWWFFf...',
  '..keFFWWWFFek...',
  '.L..ekkeekk...L.',
  '..LllllllllllL..',
  '.dLLLLLLLLLLLLd.',
  '.dddddddddddddd.',
  '................',
];

/* 格内细件五张定稿字符画(T-W6b 接线, U1 定稿附录 A A1–A5 逐字符; 素材数据包
   .scratch/world-tuning/asset-artist/u1-icons/icons-16.txt 与稿同源可重出):
   半砖=整方面板切下半贴底(木 12 宽/圆石 14 宽)、楼梯=L 形右半高、栅栏=细柱
   +双横档(GEO-D 比例新画)——五张剪影两两互异且与母方块整方面板可分(DB-I9);
   T-W6a C12 临时三形(SLAB/STAIRS/FENCE_ART 共用换板)随定稿接线退役 */
const SLAB_PLANKS_ART = [ // A1 木板半砖: 木板整方面板(12 宽)的下半, 顶亮缘
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '..llllllllllll..',
  '..mmmmmmmmdmmm..',
  '..mmmmmmmmdmmm..',
  '..dddddddddddd..',
  '..mmmdmmmmmmmm..',
  '..dddddddddddd..',
  '................',
  '................',
];
const SLAB_COBBLE_ART = [ // A2 圆石半砖: 圆石整方面板(14 宽)的下半, 顶亮缘
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '.llllllllllllll.',
  '.mmddddmmmmmmmm.',
  '.mmmmmmmmmdddmm.',
  '.dmmmmmmmmmdddm.',
  '.ddmmmddddmmmmd.',
  '.dddddddddddddd.',
  '................',
  '................',
];
const STAIRS_PLANKS_ART = [ // A3 木板楼梯: 侧视两阶 L 形(上半阶叠右, 木板系)
  '................',
  '................',
  '........llllll..',
  '........mmdmmm..',
  '........mmdmmm..',
  '........dddddd..',
  '........llllll..',
  '........mmmmmm..',
  '..llllllmmmmmm..',
  '..dddddddddddd..',
  '..llllllllllll..',
  '..mmmmmmmmmmdm..',
  '..mmmmmmmmmmdm..',
  '..dddddddddddd..',
  '................',
  '................',
];
const STAIRS_COBBLE_ART = [ // A4 圆石楼梯: 同构 L 形(圆石系, 面板 14 宽)
  '................',
  '................',
  '........lllllll.',
  '........mmmmmll.',
  '........dmmmmml.',
  '........ddmmmmm.',
  '........mdddmmm.',
  '........mdddmmm.',
  '.lllllllmmmmmmm.',
  '.mmddddmmmmmmmm.',
  '.mmmmmmmmmdddmm.',
  '.dmmmmmmmmmdddm.',
  '.ddmmmddddmmmmd.',
  '.dddddddddddddd.',
  '................',
  '................',
];
const FENCE_PLANKS_ART = [ // A5 木板栅栏: 中央细柱 + 双横档(档顶亮缘/柱背光侧)
  '................',
  '................',
  '......lmmd......',
  '......lmmd......',
  '......lmmd......',
  '......lmmd......',
  '......lmmd......',
  '..lllllmmdllll..',
  '..ddddlmdddddd..',
  '......lmmd......',
  '......lmmd......',
  '..lllllmmdllll..',
  '..ddddlmdddddd..',
  '......lmmd......',
  '................',
  '................',
];

/* ------------------------------------------------------------
   ITEM_PIX 字符画数据表 — 键集与 ITEMS 完全一致(test 防错网断言),
   共用形状(矿炭/矿石/锭/粉堆/圆球/砖墙)多条目复用同 art 换色板
   ------------------------------------------------------------ */
const ITEM_PIX = {
  /* 木材链 */
  log: {art: LOG_ART, map: {b: '#5d3f21', m: '#7d5730', l: '#96693c', t: '#c9a06b'}},
  planks: {art: PLANKS_ART, map: {m: '#b1804f', l: '#caa06e', d: '#7d5432'}},
  stick: {art: STICK_ART, map: {W: PIX_HANDLE.light, w: PIX_HANDLE.dark}},
  sapling: {art: SAPLING_ART, map: {g: '#3f8f3f', L: '#5abf5a', d: '#2e6b2e', w: PIX_HANDLE.dark}},
  /* 矿物链 */
  coal: {art: COAL_ART, map: {c: '#242424', L: '#454545', d: '#101010'}},
  charcoal: {art: COAL_ART, map: {c: '#3a2a1e', L: '#7d746a', d: '#1f140c'}},
  iron_ore: {art: ORE_ART, map: {s: '#8a8f98', L: '#a3a8b0', d: '#6e737c', o: '#d8af93', O: '#e8cbb5'}},
  iron_ingot: {art: INGOT_ART, map: {'#': PIX_TIER.iron.main, '+': PIX_TIER.iron.light, '-': PIX_TIER.iron.dark}},
  iron_nugget: {art: PILE_ART, map: {m: PIX_TIER.iron.main, l: PIX_TIER.iron.light, d: PIX_TIER.iron.dark}}, // 铁粒小堆(crafting-grid 拍板⑤: 铁锭 1/9, 粉堆共用形换铁阶色板)
  gold_ore: {art: ORE_ART, map: {s: '#8a8f98', L: '#a3a8b0', d: '#6e737c', o: '#f0c53a', O: '#f8e08a'}},
  gold_ingot: {art: INGOT_ART, map: {'#': '#f0c53a', '+': '#f8e08a', '-': '#c79a22'}},
  diamond: {art: DIAMOND_ART, map: {'#': PIX_TIER.diamond.main, 'l': '#a5f3ea', 'd': '#2fb8aa', 'm': '#3ac4b4'}},
  /* 怪物掉落材料 */
  rotten_flesh: {art: FLESH_ART, map: {m: '#8a3a2e', l: '#a85446', d: '#5c1f14', p: '#c9877b'}},
  bone: {art: BONE_ART, map: {m: '#e8e5d8', l: '#f8f6ee', d: '#c0bcae'}},
  gunpowder: {art: PILE_ART, map: {m: '#5d5d5d', l: '#8a8a8a', d: '#3a3a3a'}},
  string: {art: STRING_ART, map: {m: '#e0ded4', l: '#f5f4ee', d: '#b5b2a6'}},
  slimeball: {art: BALL_ART, map: {m: '#5fae3f', l: '#a4e08a', d: '#3f7a28'}},
  /* 怪物掉落·正典转正件(2026-11-01): 形复用既有字符画换色板(铁粒=粉堆换板同款惯例),
     星/眼/泪/壳四个新形; 正典取证与色板语义见 docs/mc-mob-drops-research.md */
  ender_pearl: {art: BALL_ART, map: {m: '#1fa89a', l: '#7fe3d8', d: '#0e6b60'}}, // 末影珍珠青绿球
  blaze_rod: {art: STICK_ART, map: {W: '#f5b32a', w: '#c77f16'}}, // 烈焰棒橙金斜棒(木棍同构换板)
  nether_star: {art: STAR_ART, map: {'#': '#f8f4dc', 'l': '#fffef2'}}, // 下界之星四芒
  phantom_membrane: {art: GLASS_ART, map: {f: '#b8bcc8', g: 'rgba(184,188,200,0.30)', h: '#ffffff', d: '#8f93a3'}}, // 幻翼膜薄透(玻璃同构换灰蓝)
  spider_eye: {art: EYE_ART, map: {m: '#a03028', k: '#1a1a1a', h: '#f5f5f5', d: '#6b1a14'}}, // 蜘蛛眼红瞳黑仁
  magma_cream: {art: BALL_ART, map: {m: '#d8622a', l: '#f0a04a', d: '#8a3416'}}, // 岩浆膏橙膏球
  gold_nugget: {art: PILE_ART, map: {m: '#f0c53a', l: '#f8e08a', d: '#c79a22'}}, // 金粒小堆(gold_ingot 同板)
  shulker_shell: {art: SHELL_ART, map: {m: '#8a5aa0', l: '#b78ac9', d: '#54306a'}}, // 潜影壳紫圆顶
  prismarine_shard: {art: DIAMOND_ART, map: {'#': '#2f9a82', 'l': '#7fd4c0', 'd': '#1a5c4c', 'm': '#24786a'}}, // 海晶碎片蓝绿宝石形
  prismarine_crystals: {art: PILE_ART, map: {m: '#3fa08a', l: '#7fd4c0', d: '#226b5c'}}, // 海晶砂粒小堆
  copper_ingot: {art: INGOT_ART, map: {'#': '#c0703a', '+': '#e09055', '-': '#8a4a22'}}, // 铜锭(金锭同构换铜板)
  ghast_tear: {art: TEAR_ART, map: {m: '#d8dce0', l: '#f7f9fb', d: '#9aa0a8'}}, // 恶魂之泪白水滴
  /* 农耕链(二期开放, 图标先就位) */
  wheat: {art: WHEAT_ART, map: {m: '#d4b445', l: '#e8d477', s: PIX_HANDLE.light}},
  wheat_seeds: {art: SEEDS_ART, map: {m: '#7fae3f', l: '#a4d06b'}},
  bone_meal: {art: PILE_ART, map: {m: '#ece9dd', l: '#fbfaf3', d: '#c4c0b0'}},
  /* 补给包一期件 */
  clay_ball: {art: BALL_ART, map: {m: '#9aa3b5', l: '#bcc4d2', d: '#767f92'}},
  brick: {art: BRICK_ART, map: {m: '#9a4e35', l: '#b5604a', d: '#7a3a26'}},
  bricks: {art: WALL_ART, map: {m: '#9a4e35', l: '#b5604a', f: '#6e6e6e'}},
  stone_bricks: {art: WALL_ART, map: {m: '#8a8f98', l: '#a3a8b0', f: '#5f646c'}},
  shears: {art: SHEARS_ART, map: {i: PIX_TIER.iron.main, I: PIX_TIER.iron.light, d: '#5c6169'}},
  /* 食物 */
  apple: {art: APPLE_ART, map: {m: '#d83a2e', l: '#f06a4f', d: '#a02418', s: '#5d3f21', t: '#7a5228', E: '#4a8f35'}},
  golden_apple: {art: GOLD_APPLE_ART, map: {m: '#f0c53a', l: '#f8e08a', d: '#c79a22', r: '#d83a2e', s: '#5d3f21', t: '#7a5228', E: '#4a8f35'}}, // 金体与 gold_ingot 同板, 红高光取苹果主色(F3)
  bread: {art: BREAD_ART, map: {m: '#c68e4e', l: '#e0b072', d: '#9c6a34'}},
  /* 放置型方块物品 */
  dirt: {art: DIRT_ART, map: {m: '#866043', l: '#a07b56', d: '#6b4a33'}},
  sand: {art: SAND_ART, map: {m: '#dbcf9c', l: '#efe6bb', d: '#c4b47a'}},
  cobble: {art: COBBLE_ART, map: {m: '#7a7f88', l: '#93989f', d: '#5c6169'}},
  stone: {art: STONE_ART, map: {s: '#8a8f98', L: '#a3a8b0', d: '#6e737c'}},
  glass: {art: GLASS_ART, map: {f: '#cfe8ef', g: 'rgba(205,235,245,0.30)', h: '#ffffff', d: '#9fc4cf'}},
  mossy_cobble: {art: MOSSY_ART, map: {m: '#7a7f88', l: '#93989f', d: '#5c6169', v: '#5a8f3f', V: '#7fbf62'}},
  leaves: {art: LEAVES_ART, map: {m: '#3f7f34', l: '#57a34a', d: '#2c5c24'}},
  /* 站点件与功能件 */
  torch: {art: TORCH_ART, map: {f: '#e8632c', 2: '#ff9d2e', 3: '#ffd83d', W: PIX_HANDLE.light, w: PIX_HANDLE.dark}},
  craft_table: {art: TABLE_ART, map: {g: '#6b451f', m: '#b1804f', s: '#8a5a2b', l: '#caa06e', d: '#7d5432'}},
  furnace: {art: FURNACE_ART, map: {s: '#8a8f98', L: '#a3a8b0', d: '#6e737c', k: '#1a1a1a', F: '#ffc04d', f: '#ff8c1a'}},
  chest: {art: CHEST_ART, map: {m: '#b1804f', l: '#caa06e', d: '#6b451f', k: '#4a4f57', K: '#d8dde5'}},
  bed: {art: BED_ART, map: {P: '#ffffff', p: '#ececec', r: '#e05545', R: '#b83a30',
    W: '#96693c', w: '#7d5730', m: '#5d3f21', d: '#46301c'}}, // 昼夜 D6: 白枕红毯 + 原木系框脚(log 色板)
  lantern: {art: LANTERN_ART, map: {h: '#4a5058', K: '#3d434c', k: '#23272e',
    W: '#fff3b0', F: '#ffd83d', f: '#ff9d2e'}}, // 昼夜 D7: 深色铁骨架 + 暖黄光芯(焰色与火把/太阳亮心同板)
  tnt: {art: TNT_ART, map: {r: '#d0342c', R: '#f05545', w: '#ececec', k: '#1a1a1a', d: '#a02018'}},
  door: {art: DOOR_ART, map: {d: '#6b451f', l: '#caa06e', m: '#b1804f', k: '#4a4f57', K: '#d8dde5'}}, // 门(设计稿 §5.3): 板色与箱子同板
  glass_pane: {art: PANE_ART, map: {f: '#cfe8ef', g: 'rgba(205,235,245,0.30)', h: '#ffffff'}}, // 玻璃板: 框+透明芯, GLASS_ART 同板
  nether_portal: {art: PORTAL_ART, map: {o: '#2e2242', O: '#1b1426', l: '#8b3fd9', m: '#a86ef2', d: '#5c239c', s: '#e3c8ff'}}, // 下界并入探险 D3: 深色门框(B_OBSIDIAN 同调) + 紫色漩涡门面(B_PORTAL 同调)
  bag_upgrade: {art: BAGUP_ART, map: {s: '#e0ded4', L: '#caa06e', l: '#e0b482', m: '#b1804f', d: '#6b451f', K: '#f0c53a', k: '#c79a22'}}, // 大背包(2026-10): 皮革系与箱子同板, 提手=线色, 金扣与数量角标同调
  /* 生态地图件(冒险模式生态地图设计稿 §6): 三花共用 FLOWER_ART 换色板 ·
     雪球复用 BALL_ART 换白色板 · 冰复用 GLASS_ART 形换冰色板(票据 T1) */
  snow: {art: SNOW_ART, map: {m: '#e8edf2', l: '#f8fafc', d: '#c8d2dc', S: '#ffffff'}},
  snowball: {art: BALL_ART, map: {m: '#eceff2', l: '#ffffff', d: '#c5ccd3'}},
  ice: {art: GLASS_ART, map: {f: '#a8cbe8', g: 'rgba(168,205,235,0.32)', h: '#ffffff', d: '#7fb0d8'}},
  cactus: {art: CACTUS_ART, map: {m: '#4e8a2e', l: '#6fae4a', d: '#37661f', n: '#e8e8d0'}},
  sandstone: {art: SANDSTONE_ART, map: {m: '#d8c896', l: '#eaddb4', d: '#b5a377'}},
  orchid: {art: FLOWER_ART, map: {p: '#4aa8d8', P: '#8ecff0', c: '#2b6f96', s: '#3f8f3f', g: '#57a34a'}}, // 兰花(沼泽): 蓝瓣深心
  flower_y: {art: FLOWER_ART, map: {p: '#f0cf30', P: '#f8e878', c: '#d8a020', s: '#3f8f3f', g: '#57a34a'}}, // 蒲公英: 黄瓣
  flower_w: {art: FLOWER_ART, map: {p: '#f4f4f0', P: '#ffffff', c: '#e8c832', s: '#3f8f3f', g: '#57a34a'}}, // 雏菊: 白瓣黄心
  /* 二期占位 */
  bow_item: {art: BOW_ART, map: {W: PIX_HANDLE.light, w: PIX_HANDLE.dark, s: '#e0ded4'}},
  /* 农场链(F4, 二期设计稿 §4.6): 生熟肉同画异色板 · 皮革/羽毛/羊毛团 */
  raw_beef: {art: MEAT_ART, map: {m: '#c23b2e', l: '#e06a52', d: '#8a2418'}},
  cooked_beef: {art: MEAT_ART, map: {m: '#a8643c', l: '#c98c60', d: '#7a4526'}},
  raw_porkchop: {art: MEAT_ART, map: {m: '#e8938e', l: '#f5b8b0', d: '#c46a64'}},
  cooked_porkchop: {art: MEAT_ART, map: {m: '#c98a5a', l: '#e0ac7c', d: '#a06638'}},
  raw_chicken: {art: DRUMSTICK_ART, map: {m: '#f0d5b8', l: '#f8e8d4', d: '#d0b088', w: '#ece4d4', b: '#d8ccb8'}},
  cooked_chicken: {art: DRUMSTICK_ART, map: {m: '#d8a050', l: '#e8c078', d: '#a87830', w: '#ece4d4', b: '#d8ccb8'}},
  raw_mutton: {art: MEAT_ART, map: {m: '#d8604a', l: '#ec8a70', d: '#a03a28'}},
  cooked_mutton: {art: MEAT_ART, map: {m: '#b87848', l: '#d09a68', d: '#8a5428'}},
  leather: {art: LEATHER_ART, map: {m: '#a8794a', l: '#c49a68', d: '#7a5530'}},
  feather: {art: FEATHER_ART, map: {m: '#f0f0ea', l: '#ffffff', d: '#c8c8bd', w: '#e0c8a0'}},
  wool: {art: WOOL_ART, map: {m: '#ececec', l: '#fafafa', d: '#d0d0d0'}},
  /* 下界合金链材料 3 键(装备 T3): 残骸新画(深紫灰块+棕纹, DEBRIS_ART);
     碎片复用团块形 / 合金锭复用锭梯形——共用形换下界色板(iron_nugget 同款先例) */
  ancient_debris: {art: DEBRIS_ART, map: {
    '#': '#312828', '+': '#473e3f', '-': '#241f20', 'b': '#8a6a4a'}},
  netherite_scrap: {art: COAL_ART, map: {c: '#5d565d', L: '#766a76', d: '#312828'}},
  netherite_ingot: {art: INGOT_ART, map: {'#': '#5d565d', '+': '#766a76', '-': '#312828'}},
  /* 怪物合成件(mob-crafting T1): 铁块复用方块立方形换银白板(stone 同构先例);
     南瓜/雕刻共用 PUMPKIN_FACE_ART——未雕刻版暗脸槽映射暗橙棱影(零第二张画) */
  iron_block: {art: STONE_ART, map: {s: '#d8dde4', L: '#eef1f5', d: '#9aa1a8'}},
  pumpkin: {art: PUMPKIN_FACE_ART, map: {m: '#d0781e', l: '#eda34a', d: '#9a5410', k: '#b96a12', w: '#7a5228'}},
  carved_pumpkin: {art: PUMPKIN_FACE_ART, map: {m: '#d0781e', l: '#eda34a', d: '#9a5410', k: '#3a2208', w: '#7a5228'}},
  /* 格内细件五键(T-W6b 定稿接线, U1 附录 A A1–A5 各一张): 木板族三张用 planks
     系色板、圆石族两张用 cobble 系(同板双系=DB-PAL, 零新色, 逐值=planks/.cobble
     既有条目同板不另立); C12 临时三形共用换板退役——同形换板不算可分(DB-I9) */
  slab_planks: {art: SLAB_PLANKS_ART, map: {m: '#b1804f', l: '#caa06e', d: '#7d5432'}},
  slab_cobble: {art: SLAB_COBBLE_ART, map: {m: '#7a7f88', l: '#93989f', d: '#5c6169'}},
  stairs_planks: {art: STAIRS_PLANKS_ART, map: {m: '#b1804f', l: '#caa06e', d: '#7d5432'}},
  stairs_cobble: {art: STAIRS_COBBLE_ART, map: {m: '#7a7f88', l: '#93989f', d: '#5c6169'}},
  fence_planks: {art: FENCE_PLANKS_ART, map: {m: '#b1804f', l: '#caa06e', d: '#7d5432'}},
};

/* 工具 24 条 = 4 种字符画 × 六阶色板('#'主/'+'亮/'-'暗/'o'描边), 柄色固定;
   'o' 描边槽目前仅剑画消费(镐斧锹画无此字符, 多余键无副作用);
   金银阶随装备 T3 扩入(PIX_TIER 两阶, 键与 ITEMS 金银工具行逐字一致) */
for (const [kind, art] of [['pick', PICK_ART], ['axe', AXE_ART],
  ['sword', SWORD_ART], ['shovel', SHOVEL_ART]]) {
  for (const [tier, pal] of Object.entries(PIX_TIER)) {
    ITEM_PIX[kind + '_' + tier] = {art, map: {
      '#': pal.main, '+': pal.light, '-': pal.dark, 'o': pal.outline,
      'W': PIX_HANDLE.light, 'w': PIX_HANDLE.dark,
    }};
  }
}

/* 盔甲 24 条 = 4 种字符画 × 六阶色板(装备 T3, 设计稿 §4.1): 同形换板生成;
   色板 = 皮革(默认染色 #A06540 系)/锁链(灰度系) 新增 + 铁/金/钻/下界复用
   PIX_TIER(图标色板单一权威——§7.3 层贴图色板是 T4 穿戴观感的另一套, 勿混);
   'g' 金粒槽: 下界=金亮(正典下界盔甲金粒点缀), 他阶=本阶亮色融入 */
const PIX_ARMOR_TIER = {
  leather: {main: '#a06540', light: '#b97a4e', dark: '#7a4527', outline: '#3a2214'},
  chain: {main: '#969696', light: '#d8d8d8', dark: '#6b6b6b', outline: '#191919'},
  iron: PIX_TIER.iron,
  gold: PIX_TIER.gold,
  diamond: PIX_TIER.diamond,
  netherite: PIX_TIER.netherite,
};
for (const [slot, art] of [['helmet', HELMET_ART], ['chestplate', CHESTPLATE_ART],
  ['leggings', LEGGINGS_ART], ['boots', BOOTS_ART]]) {
  for (const [tier, pal] of Object.entries(PIX_ARMOR_TIER)) {
    ITEM_PIX[slot + '_' + tier] = {art, map: {
      '#': pal.main, '+': pal.light, '-': pal.dark,
      'g': tier === 'netherite' ? '#e9b115' : pal.light,
    }};
  }
}

/* 滑翔翼单条目(滑翔翼 T-G01, UI spec §5.1/§5.2 定稿逐字符): 展开双翼——
   金骨+膜亮缘+膜身+伞绳五色 map; 金骨/金高光取 PIX_TIER.gold 同源防漂移
   (色板三处同源纪律: 图标/背部翼/纸娃娃翼共用), 膜与绳为 UI spec 定稿 hex */
ITEM_PIX.glider = {art: GLIDER_ART, map: {
  'g': PIX_TIER.gold.main, 'G': PIX_TIER.gold.light,
  '+': '#d08a5a', '-': '#b0553a', 'w': '#e0ded4'}};

/* 篝火单条目(篝火 T-C7, UI 定稿 §3.1/§3.2 定稿逐字符): 火坑柴堆九色——
   焰四档(w/W/f/F)+余烬红 e+炭黑 k+原木三档(L/l/d), hex 逐字照抄 §3.1 不改档 */
ITEM_PIX.campfire = {art: CAMPFIRE_ART, map: {
  'w': '#ffffff', 'W': '#ffff97', 'f': '#ffd800', 'F': '#ff8f00',
  'e': '#e05a1a', 'k': '#2f2a26', 'L': '#8a5a2b', 'l': '#a8743d', 'd': '#6b451f'}};

/* ---------- 渲染与出口 ---------- */

/* 字符画上画布: 每字符一格 1×1, '.' 透明跳过 */
function drawArt(g, art, map) {
  for (let y = 0; y < art.length; y++) {
    const row = art[y];
    for (let x = 0; x < row.length; x++) {
      const col = map[row[x]];
      if (col) {
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
  }
}

/* 16×16 小图关平滑放大 64×64 → dataURL(tankIcon 同款管线) */
function pixToURL64(small) {
  const big = document.createElement('canvas');
  big.width = big.height = 64;
  const bg = big.getContext('2d');
  bg.imageSmoothingEnabled = false;
  bg.drawImage(small, 0, 0, 64, 64);
  return big.toDataURL();
}

/* 物品图标缓存 — 同 id 只画一次(页面生命周期内色板不变) */
const ITEM_ICON_CACHE = {};

/* 物品像素图标: 有手绘返 dataURL; 未手绘回落 ITEMS[id].icon 的 emoji
   渲染; 未注册画 '?' — 保证已注册物品永不空白。 */
function itemIcon(itemId) {
  if (Object.prototype.hasOwnProperty.call(ITEM_ICON_CACHE, itemId)) {
    return ITEM_ICON_CACHE[itemId];
  }
  const small = document.createElement('canvas');
  small.width = small.height = 16;
  const g = small.getContext('2d');
  const def = ITEM_PIX[itemId];
  if (def) {
    drawArt(g, def.art, def.map);
  } else { // 回落: emoji 文字居中上画布(各平台字形有差但形状可辨)
    const emo = (typeof ITEMS !== 'undefined' && ITEMS[itemId]) ?
      (ITEMS[itemId].icon || '?') : '?';
    g.font = '13px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(emo, 8, 8);
  }
  const url = pixToURL64(small);
  ITEM_ICON_CACHE[itemId] = url;
  return url;
}

/* 图标统一出口(T7 drops/T10 槽位运行时协议):
   有像素图 → dataURL 字符串; 未画像素图的已注册物品 → emoji 文本;
   未注册 → 空串(调用方判空跳过)。判别建议 startsWith('data:')。 */
function iconOf(itemId) {
  if (ITEM_PIX[itemId]) return itemIcon(itemId);
  if (typeof ITEMS !== 'undefined' && ITEMS[itemId]) {
    return ITEMS[itemId].icon || '';
  }
  return '';
}

/* ---------- 灰版图标(2026-11 合成面板缺料观感联动) ---------- */

/* 灰版缓存 — 键同 ITEM_ICON_CACHE, 色板不变画一次即可(缺料卡数量大头) */
const ITEM_ICON_GRAY = {};

/* 去饱和混合比: 0=原色, 1=纯灰。原 CSS filter 三档 0.55/0.6/1.0 肉眼不可辨, 单档统一 */
const GRAY_MIX = 0.6;

/* 单色去饱和: 解析 #rrggbb / rgb() / rgba() 后向亮度灰插值(alpha 原样保留);
   解析不了的颜色原样返回 — 宁彩色不可错画。 */
function desatColor(color) {
  const hex = /^#([0-9a-f]{6})$/i.exec(color);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return mixGray((n >> 16) & 255, (n >> 8) & 255, n & 255, null);
  }
  const fn = /^rgba?\(([^)]+)\)$/i.exec(color);
  if (fn) {
    const parts = fn[1].split(',').map((s) => s.trim());
    const rgbOk = parts.length >= 3 &&
        parts.slice(0, 3).every((p) => /^\d+(\.\d+)?$/.test(p));
    const alpha = parts[3] === undefined ? null : Number(parts[3]);
    if (rgbOk && (alpha === null || (Number.isFinite(alpha) && alpha >= 0 && alpha <= 1))) {
      return mixGray(Number(parts[0]), Number(parts[1]), Number(parts[2]), alpha);
    }
  }
  return color;
}

/* 三通道向亮度灰插值(GRAY_MIX 档)后回格式化色串: 无 alpha 出 #rrggbb, 带则 rgba() */
function mixGray(r, g, b, alpha) {
  const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  const mix = (c) => Math.round(c + (lum - c) * GRAY_MIX);
  if (alpha === null) {
    const to2 = (c) => mix(c).toString(16).padStart(2, '0');
    return '#' + to2(r) + to2(g) + to2(b);
  }
  return 'rgba(' + mix(r) + ',' + mix(g) + ',' + mix(b) + ',' + alpha.toFixed(2) + ')';
}

/* 灰版统一出口: 有像素画 → 色板逐色去饱和后复用 drawArt 管线重画;
   无像素画回落 iconOf(emoji 无从灰化, 由调用方 opacity 兜底)。 */
function iconOfGray(itemId) {
  if (!ITEM_PIX[itemId]) return iconOf(itemId);
  if (!Object.prototype.hasOwnProperty.call(ITEM_ICON_GRAY, itemId)) {
    const def = ITEM_PIX[itemId];
    const grayMap = {};
    for (const ch of Object.keys(def.map)) grayMap[ch] = desatColor(def.map[ch]);
    const small = document.createElement('canvas');
    small.width = small.height = 16;
    drawArt(small.getContext('2d'), def.art, grayMap);
    ITEM_ICON_GRAY[itemId] = pixToURL64(small);
  }
  return ITEM_ICON_GRAY[itemId];
}
