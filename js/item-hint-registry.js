'use strict';
/* ============================================================
   物品提示注册表 (ItemHintRegistry, 术语见 GLOSSARY.md「物品提示」) — 应用层·清单注册表
   ------------------------------------------------------------
   全游戏「这个物品是什么」儿童提示语清单的唯一权威: 点到什么读什么
   (语音+气泡) 的话术数据与解析纯函数。名字的唯一权威在物品核心(ITEMS)
   与方块表(BLOCKS)——本表只补一句儿童说明, 不复述名字; tts 拼装口径
   (有说明 = 名字+'，'+说明) 收在此处, 消费方不做第二份实现。
   空槽不报(item 型 cnt()≤0 = 没东西可介绍); icon 型槽名字即说明。
   interface: hintForItem(id) · hintForSlot(slot) · ITEM_HINTS · BLOCK_HINTS
   依赖(均经全局名, 调用期解析): items-core 的 ITEMS · config 的 BLOCKS
     (加载序在前; Node 单测同 vm 依序装载, 镜像 drops.test.js 惯例)
   可测性: 零 THREE·零 DOM·有单测(test/item-hint-registry.test.js)
   ============================================================ */

/* ------------------------------------------------------------
   ITEM_HINTS — 物品键 → 一句儿童说明(≤16 字, 只讲是什么/干什么用,
   不念数值; 话术口径见 docs/item-hint-design.md §4)。键集必须与
   ITEMS 全键一致(单测守门: 新增物品忘写提示即红)。
   ------------------------------------------------------------ */
const ITEM_HINTS = {
  /* —— 木材链 —— */
  log: '砍大树得到的木头，能烧火',
  planks: '原木锯成的板子，用处可多啦',
  stick: '细细的小棍子，做工具要用',
  sapling: '种在泥土上，会长成大树',

  /* —— 矿物链 —— */
  coal: '黑亮亮的，生火最棒',
  charcoal: '烧原木得到的，和煤一样棒',
  iron_ore: '放进熔炉烧一烧，变铁锭',
  iron_ingot: '结实的铁，能做好多工具',
  iron_nugget: '小小的铁粒，做灯笼要用',
  iron_block: '九个铁锭压成的大铁块，能搭铁傀儡',
  gold_ore: '金色的矿石，烧出金锭',
  gold_ingot: '黄澄澄的金子，能做金苹果',
  diamond: '亮晶晶的宝贝，能做最棒的工具',
  // 下界合金链(装备系统 2026-11): 残骸→碎片→锭的烧炼铸造链
  ancient_debris: '藏在下界的黑硬块，烧一烧有宝贝',
  netherite_scrap: '烧远古残骸得到的碎片',
  netherite_ingot: '碎片加金锭铸的最硬锭子',

  /* —— 怪物合成件(mob-crafting-design D1): 铁傀儡召唤材料 —— */
  pumpkin: '野地里长的大南瓜，剪一剪变南瓜头',
  carved_pumpkin: '刻好脸的南瓜头，搭铁傀儡要用它',

  /* —— 格内细件五物品(T-W6a C12 最小注册): 话术只讲形状用途 —— */
  slab_planks: '半块厚的木板，能搭小台阶',
  slab_cobble: '半块厚的石板，能搭小台阶',
  stairs_planks: '木头小楼梯，一格一格走上',
  stairs_cobble: '石头小楼梯，一格一格走上',
  fence_planks: '木头小栅栏，围个小院子',

  /* —— 怪物掉落材料 —— */
  rotten_flesh: '僵尸掉的小肉，饿了能吃',
  bone: '骷髅留下的白骨头',
  gunpowder: '做TNT的粉末，轰的一声',
  string: '蜘蛛吐的细丝线',
  slimeball: '软软弹弹的小球球',

  /* —— 怪物掉落·正典转正件(2026-11-01) —— */
  ender_pearl: '末影人掉的绿珍珠',
  blaze_rod: '烈焰人掉的火棒，特别耐烧',
  nether_star: '打败凋灵得到的星星宝贝',
  phantom_membrane: '幻翼掉的薄薄的膜',
  spider_eye: '蜘蛛掉的眼睛，黑亮亮',
  magma_cream: '岩浆怪挤出的橙色膏',
  gold_nugget: '僵尸猪灵掉的小金粒',
  shulker_shell: '潜影贝背上的紫壳',
  prismarine_shard: '守卫者掉的蓝绿碎片',
  prismarine_crystals: '守卫者掉的亮晶晶砂粒',
  copper_ingot: '溺尸掉的橙亮铜锭',
  ghast_tear: '恶魂掉的眼泪',

  /* —— 农耕链 —— */
  wheat: '金黄的麦子，能做面包',
  wheat_seeds: '种在地里，长出小麦',
  bone_meal: '撒一撒，小苗长得快',

  /* —— 补给包件 —— */
  clay_ball: '河边挖的泥球，烧成红砖',
  brick: '烧好的小红砖，砌墙用',
  bricks: '红红的砖墙，真漂亮',
  stone_bricks: '切得整整齐齐的石砖',
  shears: '咔嚓咔嚓，剪树叶的剪刀',

  /* —— 食物 —— */
  apple: '香香甜甜，吃了能回血',
  bread: '小麦烤的面包，香喷喷',
  golden_apple: '金色的苹果，吃了血全满',

  /* —— 农场链 —— */
  raw_beef: '牛肉，烧熟了更好吃',
  cooked_beef: '香喷喷的牛排，快吃吧',
  raw_porkchop: '猪肉，烧熟了更好吃',
  cooked_porkchop: '烤熟的猪排，香香的',
  raw_chicken: '鸡肉，烧熟了更好吃',
  cooked_chicken: '烤得金黄的鸡肉，真香',
  raw_mutton: '羊肉，烧熟了更好吃',
  cooked_mutton: '烤好的羊肉，吃了回血',
  leather: '软软的皮子，做衣服用',
  feather: '轻轻的羽毛，飘啊飘',
  wool: '软软的羊毛，白白的',

  /* —— 放置型方块物品 —— */
  dirt: '松软的土，能种树苗',
  sand: '细细的，能烧成玻璃',
  cobble: '挖石头掉下来的碎石',
  stone: '烧圆石得到的平整石头',
  glass: '透明的，能看见外面',
  mossy_cobble: '长了绿苔的旧石头',
  leaves: '树上剪下来的，绿绿的',

  /* —— 站点件与功能件 —— */
  torch: '一点就亮，照亮黑黑的地方',
  craft_table: '站在旁边，能做更多东西',
  furnace: '轰隆隆，把矿石烧成锭',
  chest: '把宝贝存进大箱子',
  door: '装在门口，点一下就开关',
  glass_pane: '装在墙上当窗子，透光',
  tnt: '轰！点着了快跑远一点',
  nether_portal: '放下长出紫色大门，走进去到下界',

  /* —— 昼夜件(昼夜 D6/D7 合入补写: 守门断言 ITEMS 全键覆盖) —— */
  bed: '夜里睡一觉，一下就天亮',
  lantern: '天黑提着它，照亮前面的路',
  campfire: '放在地上，烧好久好久，又亮又暖', // 篝火 T-C1: UI 定稿 §6.1 逐字定稿(禁改写; 零乘流剧透字样 ⭐R2-3)

  /* —— 生态地图件(冒险模式生态地图设计稿 §6) —— */
  snow: '白白的雪块，捏得成雪球',
  snowball: '圆圆的雪球，扔着玩打雪仗',
  ice: '滑滑的冰，亮亮的能透光',
  cactus: '沙漠里的绿刺柱，不扎手',
  sandstone: '一层层的砂岩，沙漠里挖到',
  orchid: '沼泽里的蓝兰花，真好看',
  flower_y: '黄黄的蒲公英，吹一吹',
  flower_w: '白白的雏菊，像小太阳',

  /* —— 二期占位 —— */
  bow_item: '嗖嗖射箭的远程武器',

  /* —— 大背包(2026-10, docs/bag-and-drop-design.md §2): 拿在手里点一下就变大 —— */
  bag_upgrade: '拿在手里点一下，背包就能多装 6 格',

  /* —— 工具 24 条 = 6 阶 × 镐/斧/剑/锹(镐讲能挖到什么——挖矿门槛是任务链卡点;
        金阶快而脆 · 下界合金全场最棒, 装备系统 2026-11) —— */
  pick_wood: '能挖石头的木头镐',
  pick_stone: '更硬啦，能挖铁矿石',
  pick_iron: '硬邦邦，能挖到钻石',
  pick_diamond: '最棒的镐子，什么都挖得动',
  pick_gold: '挖石头飞快的金镐，就是不经用',
  pick_netherite: '全场最棒的镐，什么矿都挖得动',
  axe_wood: '砍树更快的小斧头',
  axe_stone: '砍树更快的石斧头',
  axe_iron: '锋利的铁斧，砍树飞快',
  axe_diamond: '最棒的斧头，砍树超快',
  axe_gold: '砍树超快的金斧头',
  axe_netherite: '全场最厉害的斧头',
  sword_wood: '打怪用的小木剑',
  sword_stone: '石头剑，更厉害一点',
  sword_iron: '锋利的铁剑，真厉害',
  sword_diamond: '最厉害的剑，闪闪发光',
  sword_gold: '亮闪闪的金剑，好看又厉害',
  sword_netherite: '全场最厉害的剑',
  shovel_wood: '挖土和沙子的小铲子',
  shovel_stone: '挖土更快的石铲子',
  shovel_iron: '挖土飞快的铁铲子',
  shovel_diamond: '最棒的铲子，挖土超快',
  shovel_gold: '挖土超快的金铲子',
  shovel_netherite: '全场最快的铲子',

  /* —— 盔甲 24 条 = 6 材质 × 4 件套(装备系统 2026-11: 讲穿上的好处, 不念数值) —— */
  helmet_leather: '软软的皮帽子，戴着防护',
  chestplate_leather: '皮背心，穿上打怪不那么痛',
  leggings_leather: '皮裤子，护住两条腿',
  boots_leather: '皮靴子，走路稳稳的',
  helmet_chain: '小铁环圈编成的帽子',
  chestplate_chain: '小铁环圈编成的背心',
  leggings_chain: '小铁环圈编成的裤子',
  boots_chain: '小铁环圈编成的靴子',
  helmet_iron: '硬邦邦的铁帽子',
  chestplate_iron: '结实的铁甲，保护身体',
  leggings_iron: '铁裤子，腿不怕撞啦',
  boots_iron: '铁靴子，踩什么都不怕',
  helmet_gold: '亮晶晶的金帽子，真神气',
  chestplate_gold: '金闪闪的护甲，又漂亮又结实',
  leggings_gold: '金裤子，亮闪闪真好看',
  boots_gold: '金靴子，穿上亮闪闪',
  helmet_diamond: '钻石头盔，超级坚硬',
  chestplate_diamond: '钻石护甲，最坚固的背心',
  leggings_diamond: '钻石护腿，又硬又帅气',
  boots_diamond: '钻石靴子，跑跳都轻快',
  helmet_netherite: '下界合金头盔，全场最棒',
  chestplate_netherite: '下界合金护甲，怪兽推不动',
  leggings_netherite: '下界合金护腿，超级帅气',
  boots_netherite: '下界合金靴子，又硬又酷',

  /* —— 滑翔翼(滑翔翼 T-G01, UI spec §5.3 定稿话术逐字; ADR 0012:
        无耐久/损坏暗示——「翼坏了」不存在) —— */
  glider: '穿上它，从高处跳下就会张开翅膀滑翔啦',
};

/* ------------------------------------------------------------
   BLOCK_HINTS — 方块 id → 一句儿童说明(建造/竞技场调色板全号段
   1~20, 单测对消费端断言; 名字唯一权威在 BLOCKS, 未收录回落名字-only)
   ------------------------------------------------------------ */
const BLOCK_HINTS = {
  1: '长着绿草的泥土', // 草地
  2: '松软的土，能种树苗', // 泥土
  3: '结结实实的灰石头', // 石头
  4: '挖石头掉下来的碎石', // 圆石
  5: '大树的主干，能盖房子', // 木头
  6: '原木锯成的板子', // 木板
  7: '绿绿的树叶', // 树叶
  8: '松松软软的细沙', // 沙子
  9: '红红的砖头', // 红砖
  10: '坦克身上硬硬的壳', // 装甲
  11: '坦克用来走路的带子', // 履带
  12: '亮亮的金属块', // 金属
  13: '切得整整齐齐的石砖', // 石砖
  14: '长了绿苔的旧石头', // 苔石
  15: '蓝蓝的软羊毛', // 蓝羊毛
  16: '红红的软羊毛', // 红羊毛
  17: '白白的石英石', // 石英
  18: '透明的，能看见外面', // 玻璃
  19: '亮亮的，一放就发光', // 灯块
  20: '摆好后点一下就会爆炸', // TNT(建造第 3 格, 2026-12 用户票)
};

/* ------------------------------------------------------------
   解析纯函数 — mode-kit 五个触发点共用(点到什么读什么)
   返回形状: {name, desc, tts} | null(null = 静默: 空槽/未注册)
   ------------------------------------------------------------ */

/* 物品键 → 提示; 未注册/空键返回 null */
function hintForItem(id) {
  const it = ITEMS[id];
  if (!it) return null;
  const desc = ITEM_HINTS[id] || '';
  return {name: it.name, desc, tts: desc ? it.name + '，' + desc : it.name};
}

/* 方块 id → 提示(名字取方块表, 说明缺省回落名字-only) */
function hintForBlock(id) {
  const b = (typeof BLOCKS !== 'undefined') ? BLOCKS[id] : null;
  if (!b) return null;
  const desc = BLOCK_HINTS[id] || '';
  return {name: b.name, desc, tts: desc ? b.name + '，' + desc : b.name};
}

/* mkHotbar 槽描述符三分支: {item} | {block} | {icon,lbl} —— 空槽静默 */
function hintForSlot(it) {
  if (!it) return null;
  if (it.item !== undefined) {
    if (!it.item) return null; /* 空槽位(探险初始 '') */
    if (it.cnt && it.cnt() <= 0) return null; /* 数量归零: 没东西可介绍 */
    return hintForItem(it.item);
  }
  if (it.block !== undefined) return hintForBlock(it.block);
  return it.lbl ? {name: it.lbl, desc: '', tts: it.lbl} : null; /* icon 型: 名字即说明 */
}
