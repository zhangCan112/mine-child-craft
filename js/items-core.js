'use strict';
/* ============================================================
   物品核心 (ItemsCore, 术语见 GLOSSARY.md — 词条随 T16 收尾合入) — 引擎层·纯核心
   ------------------------------------------------------------
   物品注册表 ITEMS 是全游戏物品的唯一数据源(材料/放置型/食物/工具/
   盔甲五类条目 + 滑翔翼专属第五槽件, 加物品 = 加一行纯数据); 外加七个无状态纯函数: stackMax
   堆叠上限 · mkStack 造一摞(可耗损物带满耐久) · isTool 工具判定 ·
   toolOf 工具参数查询 · isArmor 盔甲判定 · armorOf 盔甲参数查询 ·
   durOf 可耗损物满耐久查询(工具/盔甲/灯笼, 昼夜 D7 §8.1)。
   icon 为 emoji 占位(正式像素图标归 icons.js 的 itemIcon/T8)。
   零 THREE 零 DOM, 且不依赖 config.js — 放置型的 block 字段存方块 id
   数字, 号段断言在单测, 与方块表的交叉校验归 test/drops.test.js。
   interface: ITEMS · stackMax(id) · mkStack(id, n=1) · isTool(id) · toolOf(id) ·
     isArmor(id) · armorOf(id) · durOf(id)
   依赖: 无(纯数据+纯函数; 数值出处 docs/item-crafting-design.md §3.1/§3.5/D9 ·
     盔甲与金银阶工具 docs/equipment-design.md §3, 正典取证 mc-equipment-research.md)
   可测性: 零 THREE·零 DOM·有单测(test/items-core.test.js, vm 直测)
   ============================================================ */

/* ------------------------------------------------------------
   ITEMS 物品注册表 — snake_case 键(与 mob-registry.js 的 MOB_TYPES/HeldItems 键同惯例, 设计稿 §2)
   条目形状(设计稿 §3.1 + 昼夜 D7 §8.1):
     name 中文名 · icon emoji 占位 · block 放置型=放置成的方块 id
     · fuel 燃料热值(能烧几件) · food 饥饿恢复点数(T-H04 P4 营养模型改写,
       spec §4.3——旧「吃了直接回血」语义退役, ADR 0029)
     · sat 饱和恢复点数(食物条目必带, 上限规则钳制归 hunger-core.eatPolicy)
       · heal 一次性直回 HP(带即享饱腹例外任何时候可吃, 现仅金苹果 D5)
       · sick 恶心概率(腐肉 D6: 命中一次性 +HUNGER.sickExh 耗竭折算)
     · dur 满耐久秒数=可耗损物(D7 灯笼: 不可堆叠+mkStack 满耐久, isTool 不动)
     · tool {kind, tier, dmg, dur, speed} 工具五元组(D9 数值表)
     · armor {slot, tier, pts, tough, dur, kb?} 盔甲五元组(装备系统, 设计稿 §3)
   ------------------------------------------------------------ */
const ITEMS = {
  /* —— 木材链(砍树起步) —— */
  log: {name: '原木', icon: '🪵', block: 5, fuel: 1.5}, // 木头(5); 也可烧成木炭
  planks: {name: '木板', icon: '🟫', block: 6, fuel: 1.5}, // 木板(6)
  stick: {name: '木棍', icon: '🥢', fuel: 0.5},
  sapling: {name: '树苗', icon: '🌿', block: 50, fuel: 0.5}, // B_SAPLING=50(T2 落定号段顺延); 放草地/泥土 20s 长成树; 燃料半件(MC 正典 100 ticks, farm-and-recipe D1——树苗积压的天然出口)

  /* —— 矿物链(煤直接用 · 铁/金粗矿需熔炼 · 钻直接得, 设计稿 D5) —— */
  coal: {name: '煤炭', icon: '⚫', fuel: 8},
  charcoal: {name: '木炭', icon: '🌑', fuel: 8}, // 烧原木得; 与煤等效(任选材料)
  iron_ore: {name: '铁矿石', icon: '🟠'}, // 粗矿口径: 需熔炼(研究稿 §2.2)
  iron_ingot: {name: '铁锭', icon: '⬜'},
  iron_nugget: {name: '铁粒', icon: '🔩'}, // 铁锭 1/9 小件(九宫格设计稿 §2 拍板⑤): 灯笼正典材料; 1 铁锭→9 铁粒(hand 1×1)
  gold_ore: {name: '金矿石', icon: '🟡'}, // 粗矿口径: 需熔炼
  gold_ingot: {name: '金锭', icon: '🟨'},
  diamond: {name: '钻石', icon: '💎'},
  // 下界合金链(装备系统, docs/equipment-design.md §1.1/§2): 残骸下界挖得→烧出碎片→铸合金锭;
  // 粗矿口径无 block(铁矿石/金矿石同款, 挖得即入包)
  ancient_debris: {name: '远古残骸', icon: '🪨'}, // 下界地下散布(方块号段/贴图/掉落归 T7 落块)
  netherite_scrap: {name: '下界合金碎片', icon: '🟫'}, // 烧远古残骸得(正典熔炉/高炉同产物)
  netherite_ingot: {name: '下界合金锭', icon: '🟪'}, // 4 碎片+4 金锭铸成(正典 shapeless); 下界合金装备唯一材料

  /* —— 怪物掉落材料(MOB_DROPS 掷骰产物, 设计稿 §3.3) —— */
  rotten_flesh: {name: '腐肉', icon: '🥓', food: 4, sat: 0.8, sick: 0.8}, // 僵尸; food 4/sat 0.8 正典(research §7 参照值行); sick 0.8=D6 折算(正典 80% 概率 Hunger I 全程耗竭 3.0 → 命中一次性 +HUNGER.sickExh; 掷骰在 hunger-core.eatPolicy)
  bone: {name: '骨头', icon: '🦴'}, // 骷髅; 磨骨粉
  gunpowder: {name: '火药', icon: '⚪'}, // 苦力怕 → TNT
  string: {name: '线', icon: '🧵'}, // 蜘蛛 → 弓弦/羊毛(MC white_wool 正典, farm-and-recipe D1)
  slimeball: {name: '粘液球', icon: '🟢'}, // 收集品(出口=粘液块/拴绳, 均依赖不存在的功能——登记在案不硬造, farm-and-recipe D4)

  /* —— 怪物掉落·正典转正件(2026-11-01 拍板, 正典取证 docs/mc-mob-drops-research.md):
     代位物品升级为 MC 正典物品, 全部无配方收集品(出口登记在案不硬造, slimeball 先例);
     烈焰棒例外带燃料=正典烧炼 12 件(设计稿 §3.3 二期划档落地); emoji 占位, 像素图归 icons.js —— */
  ender_pearl: {name: '末影珍珠', icon: '🔮'}, // 末影人; 正典投掷传送/末影之眼; 堆叠照本表 64(正典 16, 设计稿 §2 两档锁定, 偏离登记在案)
  blaze_rod: {name: '烈焰棒', icon: '🔆', fuel: 12}, // 烈焰人; 正典熔炉燃料 120 秒=12 件(wiki Blaze_Rod §Fuel)
  nether_star: {name: '下界之星', icon: '⭐'}, // 凋灵必得; 正典合成信标; boss 奖杯件
  phantom_membrane: {name: '幻翼膜', icon: '🫧'}, // 幻翼; 正典缓降药水/鞘翅修复
  spider_eye: {name: '蜘蛛眼', icon: '👁️'}, // 洞穴蜘蛛; 正典可食用(带毒)/酿造——毒性 debuff 儿童版不做, 照收集品登记在案
  magma_cream: {name: '岩浆膏', icon: '🌋'}, // 岩浆怪(中大型); 正典抗火药水/岩浆块
  gold_nugget: {name: '金粒', icon: '🔸'}, // 僵尸猪灵; 正典 9 粒合 1 金锭(配方出口登记在案)
  shulker_shell: {name: '潜影壳', icon: '🐚'}, // 潜影贝(正典 0-1·50%); 正典仅合成潜影盒
  prismarine_shard: {name: '海晶碎片', icon: '🔹'}, // 守卫者双怪; 正典海晶灯系; 怪物之外无获取途径(wiki 物品页仅 Mob Loot 一章)
  prismarine_crystals: {name: '海晶砂粒', icon: '❄️'}, // 守卫者双怪; 正典海晶灯(怪外可挖海晶灯得)
  copper_ingot: {name: '铜锭', icon: '🥉'}, // 溺尸稀有; 正典铜块/望远镜等
  ghast_tear: {name: '恶魂之泪', icon: '💧'}, // 恶魂; 正典再生药水/末影水晶

  /* —— 农耕链(二期开放; 一期先注册, 配方书引用不炸) —— */
  wheat: {name: '小麦', icon: '🌾'},
  wheat_seeds: {name: '小麦种子', icon: '🌱'}, // 一期来源: 打草丛 50%(D7)
  bone_meal: {name: '骨粉', icon: '✨'}, // 催熟二期; 一期配方先注册不点亮

  /* —— 补给包一期件(§3.5): 黏土-红砖链 / 石砖链 / 剪刀 —— */
  clay_ball: {name: '黏土球', icon: '🟤'}, // 黏土方块(49)挖掉得 4 个
  brick: {name: '红砖', icon: '🧱'}, // 烧黏土球得
  bricks: {name: '红砖块', icon: '🏘️', block: 9}, // 4 红砖合成; 既有装饰方块红砖(9)转入合成可得
  stone_bricks: {name: '石砖', icon: '🔲', block: 13}, // 4 石头合成; 既有装饰方块石砖(13)
  shears: {name: '剪刀', icon: '✂️', tool: {kind: 'shears', tier: 0, dmg: 2, dur: 500, speed: 5}}, // 2 铁锭合成; 剪树叶得树叶方块; 数值工程推定(MC 耐久 238×2)

  /* —— 食物(长按吃回饥饿, T-H04 P4 营养模型; 数值权威 research §7/§7.1,
        进食政策单源 hunger-core.eatPolicy, sat/heal/sick 字段口径见头注) —— */
  apple: {name: '苹果', icon: '🍎', food: 4, sat: 2.4}, // 树叶 4% 掉(D7); sat=4×0.3×2 低档(research §7 正典)
  bread: {name: '面包', icon: '🍞', food: 5, sat: 6}, // 3 小麦合成(二期农田); 旧 food 8「回血 8」口径退役(P4), 5/6 正典(research §7)
  golden_apple: {name: '金苹果', icon: '🍎', food: 4, sat: 9.6, heal: 10}, // 8 金锭+1 苹果合成(金锭出口, 二期设计稿 §3/F3); food 4/sat 9.6 正典(research §7); heal 10 一次性直回 HP(D5 简化设计值, 带 heal 即享饱腹例外); 旧 food 30+full 旗标退役(spec §9-3 不留双语义)

  /* —— 农场链(F4, 二期设计稿 §4.6): 生肉可直接吃(软引导), 熟肉 6~8 落「比生肉好得多」档;
        †=公式推导(sat=food×档位系数×2, D4: 生肉低档 0.3/熟羊肉好档 0.8, 待正典补取证) —— */
  raw_beef: {name: '生牛肉', icon: '🥩', food: 3, sat: 1.8}, // 牛; 烧成牛排; sat †低档 0.3(D4)
  cooked_beef: {name: '牛排', icon: '🍖', food: 8, sat: 12.8}, // research §7 正典(好档 0.8)
  raw_porkchop: {name: '生猪排', icon: '🥓', food: 3, sat: 1.8}, // 猪; 烧成熟猪排(†同生牛肉)
  cooked_porkchop: {name: '熟猪排', icon: '🍖', food: 8, sat: 12.8}, // research §7 正典
  raw_chicken: {name: '生鸡肉', icon: '🍗', food: 2, sat: 1.2}, // 鸡; †同生牛肉(旧「回 2 血」注随 P4 退役)
  cooked_chicken: {name: '熟鸡肉', icon: '🍗', food: 6, sat: 7.2}, // research §7 正典
  raw_mutton: {name: '生羊肉', icon: '🍖', food: 2, sat: 1.2}, // 羊; 烧成熟羊肉(†同生牛肉)
  cooked_mutton: {name: '熟羊肉', icon: '🍖', food: 6, sat: 9.6}, // sat †好档 0.8(D4, 分级表列名含熟羊肉)
  leather: {name: '皮革', icon: '🟤'}, // 收集品(出口三期护甲, Out of Scope——登记在案, farm-and-recipe D4)
  feather: {name: '羽毛', icon: '🪶'}, // 收集品(原「三期箭」出口已被弓无弹药设计架空——登记在案, farm-and-recipe D4)
  wool: {name: '羊毛', icon: '☁️', block: 52}, // B_WOOL=52(F4 §4.7); 羊掉毛转入采集, 只开白羊毛(染料 Out of Scope)

  /* —— 放置型方块物品(挖掘获得, 可放回世界) —— */
  dirt: {name: '泥土', icon: '🟫', block: 2},
  sand: {name: '沙子', icon: '🟨', block: 8}, // 湖边/矿坑; 烧成玻璃
  cobble: {name: '圆石', icon: '🪨', block: 4}, // 挖石头得; 烧回石头
  stone: {name: '石头', icon: '⬜', block: 3}, // 烧圆石得(研究稿 §5.3)
  glass: {name: '玻璃', icon: '🔷', block: 18}, // 烧沙子得
  mossy_cobble: {name: '苔石', icon: '🟩', block: 14}, // 矿洞/遗迹自然生成(§3.5 由装饰转直接采集); 键名与 config 掉落表一致
  leaves: {name: '树叶', icon: '🍃', block: 7}, // 剪刀剪树叶得(MC 口径, §3.5)

  /* —— 站点件与功能件(放置后走近 4 格解锁, 拍板④) —— */
  torch: {name: '火把', icon: '🔥', block: 48}, // 附录 A: B_TORCH(48)
  craft_table: {name: '工作台', icon: '🛠️', block: 46}, // 附录 A: B_CRAFT(46); 解锁 table 级配方
  furnace: {name: '熔炉', icon: '♨️', block: 47}, // 附录 A: B_FURNACE(47); 烧炼站点
  chest: {name: '箱子', icon: '📦', block: 51}, // B_CHEST(51); 只储物不解锁配方(合成仍要工作台); 8 木板合成(引导链 v2)
  bed: {name: '床', icon: '🛏️', block: 53}, // B_BED(53, 昼夜 D6 §7.1); 夜里点击睡觉跳夜+设床边出生点(政策在模式层)
  lantern: {name: '灯笼', icon: '🏮', dur: 300}, // 原创手持光源(昼夜 D7 §8.1, 拍板⑤): dur=可耗损物满耐久 300 秒; 天黑手持才亮才耗(政策在模式层)
  campfire: {name: '篝火', icon: '🔥', block: 81}, // B_CAMPFIRE(81, 篝火 T-C1): 放置即燃消耗品; 无 dur——燃烧账在方块侧, 可堆叠(产 ×2)
  tnt: {name: 'TNT', icon: '🧨', block: 20}, // 既有 B_TNT(config.js); 5 火药+4 沙合成
  door: {name: '门', icon: '🚪'}, // B_DOOR(64~67 四态, docs/door-window-design.md §2.3); 无 block 字段: 结构放置由探险壳拦截(下界传送门 D4 先例), 放下长出 2 格门
  glass_pane: {name: '玻璃板', icon: '🪟', block: 68}, // B_GLASS_PANE(68); 6 玻璃合成 16 块(MC 正典), 竖直薄板按邻居自动连接成窗

  /* —— 下界传送门(下界并入探险设计稿 D3/D4): 全表最贵合成——放置型但无 block
     字段, 放下长出整座 6×7 门(结构放置由探险壳拦截, 不走单格放置路径) —— */
  nether_portal: {name: '下界传送门', icon: '🌀'},

  /* —— 大背包(2026-10, docs/bag-and-drop-design.md §2): 一次性背包扩容件——
     手持使用(使用动作注册表 expand_bag 档)背包 +6 主格(27→33, BAG_EXPAND_SLOTS);
     无 block 字段(不可放置), 使用政策在模式层(已扩容礼貌拒绝不消耗) —— */
  bag_upgrade: {name: '大背包', icon: '🎒'},

  /* —— 生态地图件(冒险模式生态地图设计稿 §6): 雪原/沙漠/沼泽三图资源 ——
     雪球是投掷物纯材料(右键掷出/雪仗零伤害+击退, 壳接线归 T9);
     雪块合成反向(雪球×4=雪块, 配方归 T9); 花掉落自身可放回(收藏) */
  snow: {name: '雪块', icon: '⬜', block: 54}, // B_SNOW(54); 挖掉得 4 雪球
  snowball: {name: '雪球', icon: '⚪'}, // 投掷物(T9); 打雪仗专用
  ice: {name: '冰', icon: '🧊', block: 56}, // B_ICE(56); glass 透光透渲
  cactus: {name: '仙人掌', icon: '🌵', block: 57}, // B_CACTUS(57); 儿童版无触碰伤害
  sandstone: {name: '砂岩', icon: '🟫', block: 58}, // B_SANDSTONE(58); 沙漠地下层
  orchid: {name: '兰花', icon: '🌸', block: 60}, // B_ORCHID(60); 沼泽唯一产地
  flower_y: {name: '蒲公英', icon: '🌼', block: 61}, // B_FLOWER_Y(61); 家园花丛草场
  flower_w: {name: '雏菊', icon: '🌼', block: 62}, // B_FLOWER_W(62)

  /* —— 怪物合成件(mob-crafting-design D1, 2026-11-08): 友方铁傀儡 T 形召唤材料链 ——
     正典取证 docs/iron-golem-research.md §1(结构召唤: 4 铁块 T 形+雕刻南瓜收尾,
     不是工作台合成); 雕刻南瓜来路=剪刀对南瓜使用(原地变换, 设计稿差异 B16),
     挖已雕刻块亦得。铁块硬 5.0 石镐门槛(B_IRON_BLOCK=75 号段顺延) */
  iron_block: {name: '铁块', icon: '⬜', block: 75}, // 9 铁锭合成(MC 正典, 反向拆包配对); 召唤塔身材料
  pumpkin: {name: '南瓜', icon: '🟠', block: 76}, // 野生长点采集(mob-crafting T2 跨日回填); 剪刀雕刻成召唤头
  carved_pumpkin: {name: '雕刻南瓜', icon: '🎃', block: 77}, // T 形最后一块=召唤触发(iron-golem-research §1.1)

  /* —— 格内细件五物品(T-W6a C12 最小注册, 物品化全量归 T-W6b): 只带 name/icon/block
     三字段(行结构对齐 wool/bricks 既有 block 类先例, 无 tool/food/fuel 多余字段);
     block=基准 id(D1「结构即 id」): 半砖指下半砖 id、楼梯指朝北 id(四向/上半砖
     共用同一物品, 放置解析归 C9)、栅栏指本体 id; 挖掘掉落由 BLOCKS.drop 引用
     (config.js 格内细件 15 行 83~97, 三表互查防错网守) —— */
  slab_planks: {name: '木板半砖', icon: '🟫', block: 83}, // B_SLAB_PLANKS(83); 叠整块掉 2(雪块×4 先例)
  slab_cobble: {name: '圆石半砖', icon: '🪨', block: 86}, // B_SLAB_COBBLE(86)
  stairs_planks: {name: '木板楼梯', icon: '🪜', block: 89}, // B_STAIRS_PLANKS_N(89, 朝北基准)
  stairs_cobble: {name: '圆石楼梯', icon: '🪨', block: 93}, // B_STAIRS_COBBLE_N(93, 朝北基准)
  fence_planks: {name: '木板栅栏', icon: '🚧', block: 97}, // B_FENCE_PLANKS(97)

  /* —— 二期占位(§3.2 配方书全表引用 bow_item, 一期卡片不点亮) —— */
  bow_item: {name: '弓', icon: '🏹'},

  /* —— 工具 24 条 = 6 阶 × 镐/斧/剑/锹(D9 数值表 + 金银阶 2026-11, 逐格有单测断言) ——
     键名与手持物注册表 defs 同名(mkToolDef 生成观感; 金/下界合金两阶观感归 T3 扩生成表),
     Avatar.setItem 直用; 耐久 ≈ MC×2(拍板③) · 速度照搬 MC · dmg 对齐「hp≈原版×1.5」
     折算惯例 · tier=挖掘等级; 金阶=快而脆(speed 12 全场最快, tier 1 木阶门禁, dur 80),
     下界合金 tier 5 > 钻 4(设计稿 §3 折算注锁定) */
  pick_wood: {name: '木镐', icon: '⛏️', tool: {kind: 'pick', tier: 1, dmg: 3, dur: 120, speed: 2}},
  pick_stone: {name: '石镐', icon: '⛏️', tool: {kind: 'pick', tier: 2, dmg: 4, dur: 260, speed: 4}},
  pick_iron: {name: '铁镐', icon: '⛏️', tool: {kind: 'pick', tier: 3, dmg: 6, dur: 500, speed: 6}},
  pick_diamond: {name: '钻石镐', icon: '⛏️', tool: {kind: 'pick', tier: 4, dmg: 8, dur: 1500, speed: 8}},
  pick_gold: {name: '金镐', icon: '⛏️', tool: {kind: 'pick', tier: 1, dmg: 3, dur: 80, speed: 12}},
  pick_netherite: {name: '下界合金镐', icon: '⛏️', tool: {kind: 'pick', tier: 5, dmg: 10, dur: 2000, speed: 9}},
  axe_wood: {name: '木斧', icon: '🪓', tool: {kind: 'axe', tier: 1, dmg: 5, dur: 120, speed: 2}},
  axe_stone: {name: '石斧', icon: '🪓', tool: {kind: 'axe', tier: 2, dmg: 6, dur: 260, speed: 4}},
  axe_iron: {name: '铁斧', icon: '🪓', tool: {kind: 'axe', tier: 3, dmg: 8, dur: 500, speed: 6}},
  axe_diamond: {name: '钻石斧', icon: '🪓', tool: {kind: 'axe', tier: 4, dmg: 10, dur: 1500, speed: 8}},
  axe_gold: {name: '金斧', icon: '🪓', tool: {kind: 'axe', tier: 1, dmg: 5, dur: 80, speed: 12}},
  axe_netherite: {name: '下界合金斧', icon: '🪓', tool: {kind: 'axe', tier: 5, dmg: 12, dur: 2000, speed: 9}},
  sword_wood: {name: '木剑', icon: '🗡️', tool: {kind: 'sword', tier: 1, dmg: 7, dur: 120, speed: 2}},
  sword_stone: {name: '石剑', icon: '🗡️', tool: {kind: 'sword', tier: 2, dmg: 9, dur: 260, speed: 4}},
  sword_iron: {name: '铁剑', icon: '🗡️', tool: {kind: 'sword', tier: 3, dmg: 11, dur: 500, speed: 6}},
  sword_diamond: {name: '钻石剑', icon: '🗡️', tool: {kind: 'sword', tier: 4, dmg: 13, dur: 1500, speed: 8}},
  sword_gold: {name: '金剑', icon: '🗡️', tool: {kind: 'sword', tier: 1, dmg: 7, dur: 80, speed: 12}},
  sword_netherite: {name: '下界合金剑', icon: '🗡️', tool: {kind: 'sword', tier: 5, dmg: 15, dur: 2000, speed: 9}},
  shovel_wood: {name: '木锹', icon: '🥄', tool: {kind: 'shovel', tier: 1, dmg: 2, dur: 120, speed: 2}},
  shovel_stone: {name: '石锹', icon: '🥄', tool: {kind: 'shovel', tier: 2, dmg: 3, dur: 260, speed: 4}},
  shovel_iron: {name: '铁锹', icon: '🥄', tool: {kind: 'shovel', tier: 3, dmg: 4, dur: 500, speed: 6}},
  shovel_diamond: {name: '钻石锹', icon: '🥄', tool: {kind: 'shovel', tier: 4, dmg: 5, dur: 1500, speed: 8}},
  shovel_gold: {name: '金锹', icon: '🥄', tool: {kind: 'shovel', tier: 1, dmg: 2, dur: 80, speed: 12}},
  shovel_netherite: {name: '下界合金锹', icon: '🥄', tool: {kind: 'shovel', tier: 5, dmg: 6, dur: 2000, speed: 9}},

  /* —— 盔甲 24 条 = 6 材质 × 4 件套(装备系统, docs/equipment-design.md §1.1/§3):
     armor {slot, tier, pts, tough, dur, kb?}: pts/tough 正典逐字(minecraft.wiki Armor),
     dur ≈ 正典×2(拍板③同折算), kb 击退抗性仅下界合金 0.1/件(D10);
     键名 kind_tier 惯例(镜像工具行与生成循环, 不用正典 leather_helmet 前缀式) —— */
  helmet_leather: {name: '皮革帽', icon: '🪖', armor: {slot: 'helmet', tier: 'leather', pts: 1, tough: 0, dur: 110}},
  helmet_chain: {name: '锁链帽', icon: '🪖', armor: {slot: 'helmet', tier: 'chain', pts: 2, tough: 0, dur: 330}},
  helmet_iron: {name: '铁帽', icon: '🪖', armor: {slot: 'helmet', tier: 'iron', pts: 2, tough: 0, dur: 330}},
  helmet_gold: {name: '金帽', icon: '🪖', armor: {slot: 'helmet', tier: 'gold', pts: 2, tough: 0, dur: 154}},
  helmet_diamond: {name: '钻石帽', icon: '🪖', armor: {slot: 'helmet', tier: 'diamond', pts: 3, tough: 2, dur: 726}},
  helmet_netherite: {name: '下界合金帽', icon: '🪖', armor: {slot: 'helmet', tier: 'netherite', pts: 3, tough: 3, dur: 814, kb: 0.1}},
  chestplate_leather: {name: '皮革甲', icon: '🦺', armor: {slot: 'chestplate', tier: 'leather', pts: 3, tough: 0, dur: 160}},
  chestplate_chain: {name: '锁链甲', icon: '🦺', armor: {slot: 'chestplate', tier: 'chain', pts: 5, tough: 0, dur: 480}},
  chestplate_iron: {name: '铁甲', icon: '🦺', armor: {slot: 'chestplate', tier: 'iron', pts: 6, tough: 0, dur: 480}},
  chestplate_gold: {name: '金甲', icon: '🦺', armor: {slot: 'chestplate', tier: 'gold', pts: 5, tough: 0, dur: 224}},
  chestplate_diamond: {name: '钻石甲', icon: '🦺', armor: {slot: 'chestplate', tier: 'diamond', pts: 8, tough: 2, dur: 1056}},
  chestplate_netherite: {name: '下界合金甲', icon: '🦺', armor: {slot: 'chestplate', tier: 'netherite', pts: 8, tough: 3, dur: 1184, kb: 0.1}},
  leggings_leather: {name: '皮革裤', icon: '👖', armor: {slot: 'leggings', tier: 'leather', pts: 2, tough: 0, dur: 150}},
  leggings_chain: {name: '锁链裤', icon: '👖', armor: {slot: 'leggings', tier: 'chain', pts: 4, tough: 0, dur: 450}},
  leggings_iron: {name: '铁裤', icon: '👖', armor: {slot: 'leggings', tier: 'iron', pts: 5, tough: 0, dur: 450}},
  leggings_gold: {name: '金裤', icon: '👖', armor: {slot: 'leggings', tier: 'gold', pts: 3, tough: 0, dur: 210}},
  leggings_diamond: {name: '钻石裤', icon: '👖', armor: {slot: 'leggings', tier: 'diamond', pts: 6, tough: 2, dur: 990}},
  leggings_netherite: {name: '下界合金裤', icon: '👖', armor: {slot: 'leggings', tier: 'netherite', pts: 6, tough: 3, dur: 1110, kb: 0.1}},
  boots_leather: {name: '皮革靴', icon: '🥾', armor: {slot: 'boots', tier: 'leather', pts: 1, tough: 0, dur: 130}},
  boots_chain: {name: '锁链靴', icon: '🥾', armor: {slot: 'boots', tier: 'chain', pts: 1, tough: 0, dur: 390}},
  boots_iron: {name: '铁靴', icon: '🥾', armor: {slot: 'boots', tier: 'iron', pts: 2, tough: 0, dur: 390}},
  boots_gold: {name: '金靴', icon: '🥾', armor: {slot: 'boots', tier: 'gold', pts: 1, tough: 0, dur: 182}},
  boots_diamond: {name: '钻石靴', icon: '🥾', armor: {slot: 'boots', tier: 'diamond', pts: 3, tough: 2, dur: 858}},
  boots_netherite: {name: '下界合金靴', icon: '🥾', armor: {slot: 'boots', tier: 'netherite', pts: 3, tough: 3, dur: 962, kb: 0.1}},

  /* —— 滑翔翼(滑翔翼特性 T-G01, glider-spec §3.1 + ADR 0012/0013): 走盔甲管线
     的专属第五槽件——slot:'glider' 使 wornPut/wornNormalize 槽校验机械成立,
     pts/tough=0 盔甲点零贡献(不挡减伤), dur=1 满值占位(wornNormalize 要求
     dur>0 才过档; ADR 0012 红线: 耐久永不扣减, 豁免落地点在 equipment-core
     的 wornWear——注册红线: 不注册=存档静默丢弃, 不能下线) —— */
  glider: {name: '滑翔翼', icon: '🪂', armor: {slot: 'glider', tier: 'gold', pts: 0, tough: 0, dur: 1}},
};

/* ------------------------------------------------------------
   纯函数 — 无状态; 背包核心/合成核心/掉落物实体库与模式层共用
   ------------------------------------------------------------ */

/* 堆叠上限(设计稿 §2: 64/1 两档, 不设 16 档): 可耗损物(工具含剪刀/
   D7 灯笼, durOf>0) 1 · 已注册材料 64 · 未注册 0(=拒收, 入包门禁供背包核心判断) */
function stackMax(id) {
  const it = ITEMS[id];
  return it ? (durOf(id) > 0 ? 1 : 64) : 0;
}

/* 造一摞: 未注册返回 null; n 钳制进 [1, 上限]; 可耗损物(工具/D7 灯笼)
   附带满耐久 dur(槽形状 {id, n, dur} 见设计稿 D10; 耐久扣减与归零消失
   的政策在模式层) */
function mkStack(id, n) {
  const max = stackMax(id);
  if (!max) return null;
  const stack = {id, n: Math.max(1, Math.min(n || 1, max))};
  const dur = durOf(id);
  if (dur > 0) stack.dur = dur;
  return stack;
}

/* 工具判定: 注册条目带 tool 字段即工具(镐斧剑锹四阶 + 剪刀) */
function isTool(id) {
  return !!(ITEMS[id] && ITEMS[id].tool);
}

/* 工具参数查询: 返回 {kind, tier, dmg, dur, speed}; 非工具/未注册返回 null */
function toolOf(id) {
  return (ITEMS[id] && ITEMS[id].tool) || null;
}

/* 盔甲判定: 注册条目带 armor 字段即盔甲(六材质四件套, 装备系统) */
function isArmor(id) {
  return !!(ITEMS[id] && ITEMS[id].armor);
}

/* 盔甲参数查询: 返回 armor 五元组 {slot, tier, pts, tough, dur, kb?};
   非盔甲/未注册返回 null — equipment-core 穿戴/减伤与装备条 UI 的取数口 */
function armorOf(id) {
  return (ITEMS[id] && ITEMS[id].armor) || null;
}

/* 可耗损物满耐久查询(昼夜 D7 §8.1): 工具取 tool.dur, 盔甲取 armor.dur,
   带 dur 字段的耗损物(灯笼)取 dur, 其余/未注册返回 0 — 「可扣耐久」与
   「不可堆叠」两判定的单一权威; isTool 语义不动(灯笼/盔甲不挖不砍) */
function durOf(id) {
  const it = ITEMS[id];
  if (!it) return 0;
  if (it.tool) return it.tool.dur;
  if (it.armor) return it.armor.dur;
  return typeof it.dur === 'number' ? it.dur : 0;
}
