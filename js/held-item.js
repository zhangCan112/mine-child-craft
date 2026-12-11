'use strict';
/* ============================================================
   手持物注册表 (HeldItems, 术语见 GLOSSARY.md) — 引擎层
   ------------------------------------------------------------
   手持物的唯一数据源: 部件表 + 握持姿态 + 第一人称姿态(fp 两族常量)
   + 挥击/待机参数。
   两级供给: defs 注册表(个性武器 = 加一份纯数据; 镐/斧/剑/锹六阶
   工具 = mkToolDef 加载期批量生成 24 条, 工厂供单测直调; 盔甲 24 条 =
   mkArmorDef 工厂经 defFor 惰性首做驻 defs——held-item 顶层零表依赖,
   index.html 加载序 held-item 在 items-core 之前, 装备 T3) +
   defFor 惰性出口(运行时一律经此: wall 薄块(火把) → mkTorchDef 细棒
   +炭头, bed 薄块(床) → mkBlockDef 床形装配, thin/pane 薄块(植物/玻璃
   板/篝火) → mkPlateDef art 薄片(IMT-02 正典路由), 细件(slab/slabTop/
   stairs/fence) → mkDetailDef 缩小的细件本体(T-W6b §7.3), 方块 →
   mkBlockDef 方块本体, 棒状材料 → mkRodDef, lantern → mkLanternDef
   灯笼专形(IMT-04), 其余注册
   物品 → mkPlateDef 薄片, 空槽/未注册 → null=空手; MC 口径见
   docs/mc-held-item-render-research.md)。
   外加四个无状态入口: swingPose 第三人称挥击关节角 · swingView 第一
   人称挥击偏移(两支纯函数) · mount 按 def 装配网格(atlas 部件走共享图集
   纹理+remapBoxUV 逐面重映射 IMT-05; translucent 半透盒/art6 art 立方
   IMT-06) · swap 释放旧网格+mount 新 def
   (第三/第一人称渲染器共用换装生命周期)。fp 姿态
   数值口径见 docs/first-person-hand-design.md D3/D6。
   肢体动画与握持施加收在 Avatar。顶层零 THREE → Node vm
   可直接加载单测; mount()/defFor()/swap() 调用期才触碰 THREE/表依赖。
   依赖: config.js 的 BLOCKS 与 items-core.js 的 ITEMS(均 defFor
   调用期惰性读; 顶层不触碰, 单测 vm 同境先载两件)。
   ============================================================ */

/* 空手等价 def: 未持物时 Avatar 的挥击/待机缺省(形状与 defs 条目一致) */
const HELD_BARE = {
  label: '空手',
  swing: {dur: 0.24, amp: 1.1, curlZ: 0},
  sway: {idle: 0.03},
};

/* 装备动画半程秒数(两层共享, design D6): 第三人称 Avatar 与第一人称
   HandView 的 equip 下沉/抬起同拍——正典 mainHandHeight ±0.4/tick ≈
   0.15s 半程的折算(docs/mc-held-item-render-research.md Q4)。此前
   avatar.js/hand-view.js 各持一份 0.14 靠注释互指, 收口一份防两层漂移。 */
const HELD_EQUIP_HALF = 0.14;

/* ---------- 第一人称姿态两族常量 (fp) — design D3 / 调研 Q4 ----------
   MC 第一人称 display 坍缩为两族(docs/mc-first-person-hand-research.md Q4):
   方块 = block/block.json firstperson_righthand rot[0,45,0]/scale 0.40;
   手持物全族统一 = rot[0,-90,25] + translation[1.13,3.2,1.13]/16 + scale 0.68
   (handheld 镐斧剑锹锄 + generated 食物/材料 + 弓——bow 正典 display 与
   handheld 完全同值=继承)。折算口径: translation 单位 1/16 像素格 →
   本仓库格直接除 16; MC 的 scale 作用在全长 1.0 的模型上, 本仓库部件
   尺寸已自带缩放 → 比例再折算: 方块 def 本体边 0.38(≈正典 0.375–0.40
   终观感已内建, 见 mkBlockDef) → scale 1.0; 工具全长 ~0.85 →
   0.68/0.85 ≈ 0.8。数值=观感折算起点(design D6, 调参不判红),
   不做像素级校真, 形状与族归属正确即可。唯一例外=剑(sprite 对角 45°
   补偿走 FP_SWORD 见下——2026-11-06 用户截图反馈第一人称剑「横扛」观感)。 */
const FP_BLOCK = {pos: [0, 0, 0], rot: [0, 0.785, 0], scale: 1.0}; /* 45° 绕 Y: 两面示人 */
/* rot 即正典 [-90,25]° 折弧度: 长轴指向画面内 + 斜握 */
const FP_HANDHELD = {pos: [1.13 / 16, 3.2 / 16, 1.13 / 16], rot: [0, -1.5708, 0.4363], scale: 0.8};
/* 族常量 → 条目内嵌副本(工厂展开, 零逐条复制; 拷贝防条目间共享可变别名) */
/* 剑第一人称例外档(2026-11-06 用户截图反馈「木棍角度好, 剑不好」):
   剑长轴是 sprite 像素画对角线(与薄片 +y 夹 45°), FP_HANDHELD 的 RZ(25°)
   直接施于薄片 → 屏幕长轴合成 ~70° 斜、刃尖(深度 -0.53)朝观者外撇=横扛;
   RZ+45° 补偿(→70°)后第一人称探针实测屏幕长轴与木棍完全同形(顶朝屏幕
   中心收, 与竖直夹角同分值), 刃尖深度 -0.95 朝画面内。RZ 在薄片平面内
   转: 正面朝相机不变(面朝向由 RY 决定), 无镜像风险; 第三人称 grip 是
   独立旋钮不受影响。pos/scale 沿手持物族。 */
const FP_SWORD = {pos: [1.13 / 16, 3.2 / 16, 1.13 / 16], rot: [0, -1.5708, 1.2217], scale: 0.8};
const fpOf = (F) => ({pos: [...F.pos], rot: [...F.rot], scale: F.scale});

/* swingView 挥击幅度(正典 ITEM_SWING_* 常量, 单位格/弧度, 调研 Q3):
   x −0.4 横扫 · y +0.2 上挑 · z −0.2 前伸 · pitch −80° 劈砍主力 · yaw −20° 摆头;
   基线 amp 1.3(hoe/pick/rod/block 档)对应正典全额 1.0 倍 */
const FP_SWING_AMP_BASE = 1.3;
const FP_SWING = {
  posX: -0.4, posY: 0.2, posZ: -0.2,
  rotX: -80 * Math.PI / 180, rotY: -20 * Math.PI / 180,
};

/* ---------- 工具 def 工厂 (mkToolDef): 镐/斧/剑/锹 × 木/石/铁/钻 ----------
   部件同构 = 木柄 + 工具头(形状按 kind 分四套), 头色按 tier 换材质色板;
   grip/swing 按 kind 分档(剑快阔 · 镐中 · 斧锹沉)。每次调用产出全新对象,
   16 个生成条目与 hoe/sword/bow_item 手工条目同住 defs(工具与 bow_item
   键名与物品 id 逐字一致, 供 Avatar.setItem 直用, 见设计稿 §3.1/D2;
   hoe/sword 是观感族模板——无同名物品, defFor 永不命中)。 */

/* 材质六阶色板: 工具头颜色(工单 T4 / 设计稿 §3.1 抄录; 金银阶随装备 T3
   扩入——图标色板同源, 调研 mc-equipment-research §7.2; 锁链/皮革无工具行
   故不进本表, mkToolDef 越界抛错守门) */
const TOOL_HEAD_COLORS = {
  wood: 0x8a5a2b,
  stone: 0x8a8f98,
  iron: 0xd8dde4,
  diamond: 0x4ee1d2,
  gold: 0xe9b115,
  netherite: 0x5d565d,
};

/* 标签用字: 阶名(钻石不带「石」字, 同设计稿 §3.1 name 口径) × 种名 */
const KIND_LABELS = {pick: '镐', axe: '斧', sword: '剑', shovel: '锹'};
const TIER_LABELS = {wood: '木', stone: '石', iron: '铁', diamond: '钻石',
  gold: '金', netherite: '下界合金'};

/* 工具头部件表: 每种一套(c 为该阶材质色; 部件坐标系以握点为原点, -Z 为前) */
const TOOL_HEAD_PARTS = {
  /* 镐: 柄顶横梁 + 左右两端前倾尖 */
  pick: (c) => [
    {w: 0.30, h: 0.06, d: 0.06, color: c, pos: [0, 0.44, 0]},
    {w: 0.08, h: 0.05, d: 0.05, color: c, pos: [-0.16, 0.39, -0.03]},
    {w: 0.08, h: 0.05, d: 0.05, color: c, pos: [0.16, 0.39, -0.03]},
  ],
  /* 斧: 柄顶装颈 + 单侧宽刃(+X 侧, 微前伸) */
  axe: (c) => [
    {w: 0.09, h: 0.15, d: 0.075, color: c, pos: [0, 0.43, 0]},
    {w: 0.06, h: 0.19, d: 0.11, color: c, pos: [0.075, 0.43, -0.02]},
  ],
  /* 剑: MC 正典「16×16 像素贴图挤出薄片」(item/handheld→builtin/generated,
     原版资产无 3D 盒几何 — docs/mc-sword-model-research.md §1/§5.1), 与
     bow_item/shears 同管线: art 部件经 mkArtMats 贴工坊字符画(正反面镜像
     + alphaTest 裁透明角, 挤出侧壁不可见(「相框」artifact, mkArtMats 详注);
      四阶同形换色板即
     正典做法(§2.4), artKey 由 mkToolDef 传 kind_tier(=ITEM_PIX 工具键) */
  sword: (c, artKey) => [
    /* 对角全长 0.62·√2≈0.88(旧盒剑 0.84, 尺度感不跳变); pos 抬移把
       柄段中心(片中心 (-0.17,-0.17) 处)落到握点, shears 同款手法 */
    {w: 0.62, h: 0.62, d: 0.05, color: c, art: artKey, pos: [0.17, 0.17, 0]},
  ],
  /* 锹: 柄顶装颈 + 前伸薄铲头 */
  shovel: (c) => [
    {w: 0.075, h: 0.07, d: 0.075, color: c, pos: [0, 0.42, 0]},
    {w: 0.14, h: 0.17, d: 0.05, color: c, pos: [0, 0.44, -0.06]},
  ],
};

/* 握持分档: 镐斧锹统一一档; 剑=正典 thirdperson [0,-90,55]° 复刻+MC
   translation [1.13,3.2,1.13]/16 抬持折算(2026-11-06 四轮观感收官;
   同日五~七轮微调: 用户「剑更朝前一点」——RZ 单旋钮 55°→95°(前倾
   10°→50°; 五轮试 77.5° 偏贴身, 六轮 75° 用户验收「好多了」, 七轮
   「幅度再大 20 度」→95°), RY(-90°) 侧棱朝向不动=镜像修复不回退)。
   剑史: 正典直折「尖戳腋」(旧 pos.y 坠手 -0.5, 尖悬甲袖带 1.22~1.53)
   → 加前倾 20°/40.7° 两轮仍贴身 → 并入工具档「越修越离谱」——texel 级
   探针(建入 BoxGeometry 面镜像)复现截图定位真根因: 薄片背面镜像。
   玩家面朝相机时第三人称看到 -z 背面(水平镜像), 工具档前倾下镜像把
   尖/柄两端对调: 剑尖贴胸内被身体挡住, 柄尾甩外下垂到膝=拎着剑耷拉。
   终案回正典旋转: RY(-90°) 使薄片侧棱对前后相机=薄刃剪影(正典第三
   人称剑观感, 镜像换面在剪影上不显形), RZ 长轴仰角单旋钮; 与一轮
   的关键差=抬高(MC translation y +3.2/16), z -0.18 前移避开甲袖前脸。
   五轮探针扫档(70/77.5/85): 前倾比 55° 显著朝前且袖距更好(≥0.18,
   四轮 0.04); 85° 尖垂 y 1.11 朝「拎着剑耷拉」旧观感回头淘汰; 六轮
   75°(前倾 30°) 用户验收「好多了」; 七轮 +20°→95°(前倾 50°): 站立
   尖端 (0.41,1.35,-0.70), 四姿态躯干距≥0.13 · 袖距≥0.26 · 尖最低
   y 1.01(摆后/跳, 前下探, 距身盒 z 余量 0.47); 75° 留作回落档。
   前倾角直读: 前倾 = RZ − 45°(对角带 √2 归一恒等式, 逐度线性)。
   镐斧锹=盒体几何无贴图镜像问题, 维持 2026-10-24 前移+前倾口径;
   正典第三人称 display 折算记录: docs/mc-sword-model-research.md §3/§5.4 */
const TOOL_GRIPS = {
  pick: {pos: [0, -0.50, -0.10], rot: [-0.71, 0, 0]},
  axe: {pos: [0, -0.50, -0.10], rot: [-0.71, 0, 0]},
  sword: {pos: [0.10, -0.30, -0.18], rot: [0, -1.5708, 1.6581]},
  shovel: {pos: [0, -0.50, -0.10], rot: [-0.71, 0, 0]},
};

/* 挥击分档: 剑快而阔(照手工剑) · 镐中(照锄头) · 斧锹更沉(dur 长 amp 收) */
const TOOL_SWINGS = {
  pick: {dur: 0.24, amp: 1.3, curlZ: 0.12},
  axe: {dur: 0.30, amp: 1.1, curlZ: 0.15},
  sword: {dur: 0.20, amp: 1.6, curlZ: 0.05},
  shovel: {dur: 0.28, amp: 1.2, curlZ: 0.10},
};

/* 工具 def 工厂(纯数据): 越界 kind/tier 直接抛错, 不静默产出残缺 def。
   剑 = 单 art 薄片(正典贴图自带柄段——item/generated 全剑一张图, 不再
   加通用木柄盒); 镐/斧/锹 = 通用木柄盒 + 工具头 */
const mkToolDef = (kind, tier) => {
  const heads = TOOL_HEAD_PARTS[kind];
  if (!heads || TOOL_HEAD_COLORS[tier] === undefined) {
    throw new Error('mkToolDef: 未知 kind/tier → ' + kind + '/' + tier);
  }
  const grip = TOOL_GRIPS[kind];
  const swing = TOOL_SWINGS[kind];
  const parts = (kind === 'sword') ? [
    ...heads(TOOL_HEAD_COLORS[tier], kind + '_' + tier),
  ] : [
    {w: 0.055, h: 0.55, d: 0.055, color: 0x8a5a2b, pos: [0, 0.16, 0]}, // 木柄(同锄头)
    ...heads(TOOL_HEAD_COLORS[tier]),
  ];
  return {
    label: TIER_LABELS[tier] + KIND_LABELS[kind],
    parts,
    grip: {pos: [...grip.pos], rot: [...grip.rot]},
    fp: fpOf(kind === 'sword' ? FP_SWORD : FP_HANDHELD),
    /* 第一人称: 手持物族(剑=对角补偿例外档 FP_SWORD, 余族不变) */
    swing: {...swing},
    sway: {idle: 0.03},
  };
};

/* 16 个工具 def 一次生成: 键名 kind_tier, 与 items-core 物品 id 逐字一致 */
const TOOL_DEFS = {};
for (const kind of Object.keys(TOOL_HEAD_PARTS)) {
  for (const tier of Object.keys(TOOL_HEAD_COLORS)) {
    TOOL_DEFS[kind + '_' + tier] = mkToolDef(kind, tier);
  }
}

/* ---------- 盔甲手持薄片 (mkArmorDef, 装备 T3 / 设计稿 §4.2) ----------
   MC 口径: 盔甲手持 = 图标挤出薄片(item/generated——原版非方块物品统一为
   16×16 贴图挤出薄片模型, 与弓/剪刀/剑同管线), art 键=ITEM_PIX 盔甲键
   (工坊同形换板 24 键, icons.js), 挤出侧壁不可见(「相框」artifact 同剑,
   mkArtMats 详注); grip/swing 走手持物
   族档(工具组同款前移离臂 + 镐/锄中档挥击——盔甲拿起看的场景是「摆一下」,
   不需要个性档)。24 条经 defFor 惰性首做驻 HELD_DEFS(顶层零表依赖纪律,
   见下方 ARMOR 段注释; defFor 返回恒等引用, 键名=物品 id)。 */
const ARMOR_SIDE_COLORS = {
  leather: 0xa06540, chain: 0x969696, iron: 0xd8dde4,
  gold: 0xe9b115, diamond: 0x4ee1d2, netherite: 0x5d565d,
};

/* 穿戴层色板(装备 T4 / 设计稿 §4.3): Avatar.setArmor 的 overlay 盒单色,
   值=调研 mc-equipment-research §7.3 **盔甲层贴图色板**(humanoid 层主色;
   皮革=wiki 默认染色)——与 §7.2 **物品图标色板**(icons.js PIX_TIER/
   ARMOR_TIER 用)是两套独立调色, 勿混: 金 层 #e0b230 ≠ 图标 #e9b115、
   下界 层 #49393f ≠ 图标 #5d565d(双色板纪律, 两处测试互钉)。收本文件
   与 TOOL_HEAD_COLORS 同居同惯例(T4 消费面=avatar 经全局名读)。 */
const ARMOR_TIER_COLORS = {
  leather: 0xa06540,
  chain: 0xa4a5a4,
  iron: 0xd1d1d1,
  gold: 0xe0b230,
  diamond: 0x30d0be,
  netherite: 0x49393f,
};

const mkArmorDef = (id) => {
  const a = armorOf(id); /* 盔甲判据单份在 items-core(T1), 本文件只读不复制 */
  if (!a) throw new Error('mkArmorDef: 非盔甲 id → ' + id);
  return {
    label: ITEMS[id].name,
    parts: [
      /* 薄片中点抬高让握点落在片下部(持甲展示的观感, shears 同款手法) */
      {w: 0.62, h: 0.62, d: 0.05, color: ARMOR_SIDE_COLORS[a.tier], art: id, pos: [0, 0.14, 0]},
    ],
    grip: {pos: [0, -0.50, -0.10], rot: [-0.71, 0, 0]},
    fp: fpOf(FP_HANDHELD), /* 第一人称: 手持物族(generated 与 handheld 正典同值) */
    swing: {dur: 0.24, amp: 1.3, curlZ: 0.12},
    sway: {idle: 0.03},
  };
};

/* 24 个盔甲 def 不在加载期生成——held-item 顶层零表依赖纪律(index.html
   加载序 held-item 在 items-core 之前, 顶层读 ITEMS/armorOf 必炸): 首做
   驻 defs 由 defFor 惰性完成(调用期表已全在), 效果等同加载期注册——
   defs 最终含 24 条, defFor 返回恒等引用, 新增盔甲行零手工清单 */

const HELD_DEFS = {
  /* 锄头: 木柄 + 铁箍 + 前伸锄刃, 部件坐标系以握点为原点, -Z 为前 */
  hoe: {
    label: '锄头',
    parts: [
      {w: 0.055, h: 0.55, d: 0.055, color: 0x8a5a2b, pos: [0, 0.16, 0]}, // 木柄
      {w: 0.075, h: 0.07, d: 0.075, color: 0x4a4d52, pos: [0, 0.42, 0]}, // 铁箍
      {w: 0.20, h: 0.045, d: 0.07, color: 0x6a6f78, pos: [0, 0.435, -0.115]}, // 锄刃(前伸)
    ],
    /* 挂在右臂手部枢轴: 手心略前, 柄顶前倾离臂(直接派生自 TOOL_GRIPS.pick 防漂移) */
    grip: {pos: [...TOOL_GRIPS.pick.pos], rot: [...TOOL_GRIPS.pick.rot]},
    fp: fpOf(FP_HANDHELD), /* 第一人称: 手持物族(正典 handheld, 锄无一例外, 调研 Q4) */
    /* 挥击: 0.24 秒内前挥 1.3 rad, 带轻微内收 */
    swing: {dur: 0.24, amp: 1.3, curlZ: 0.12},
    /* 待机呼吸浮动幅度(可调 0 关闭) */
    sway: {idle: 0.03},
  },
  /* 剑: MC 正典「16×16 像素贴图挤出薄片」(item/handheld→builtin/generated,
     原版资产无 3D 盒几何 — docs/mc-sword-model-research.md §1), 2026-10-29
     观感升级: 旧纯色盒体四件(剑柄/柄尾/护手/剑身)退役, 换单 art 薄片——
     贴图走像素图标工坊 ITEM_PIX.sword_iron 字符画(正典结构: 对角线 3px
     刃带+通长亮线+垂刃斜杆护手+柄尾圆头), 工坊/画布不可用回落铁灰色薄板
     (Node 单测口径, 与弓/剪刀同纪律); pos 抬移把握点对准柄段(shears 同款
     手法)。(口径出下界冒险「进下界换剑」——模式已退役, 条目留存为工具剑族
     模板; 伤害/触及等战斗政策在模式层, 不进 def) */
  sword: {
    label: '剑',
    parts: [
      {w: 0.62, h: 0.62, d: 0.05, color: 0xd8dde4, art: 'sword_iron', pos: [0.17, 0.17, 0]},
    ],
    /* 挂在右臂手部枢轴: 直接派生自 TOOL_GRIPS.sword 防两处漂移 */
    grip: {pos: [...TOOL_GRIPS.sword.pos], rot: [...TOOL_GRIPS.sword.rot]},
    fp: fpOf(FP_SWORD), /* 第一人称: 剑对角补偿档(同工具剑族, 见 FP_SWORD) */
    /* 挥击: 比锄头更快更阔(剑感) */
    swing: {dur: 0.2, amp: 1.6, curlZ: 0.05},
    /* 待机呼吸浮动幅度 */
    sway: {idle: 0.03},
  },
  /* 弓: MC 正典「16×16 像素图挤出薄片」——vanilla bow.json parent=item/generated
     (1.20.4 一手, docs/mc-held-item-render-research.md Q2: 非方块物品统一为图标
     挤出薄片模型, 弓不是 3D 盒模型); 姿态照抄 thirdperson_righthand
     rotation[-80,260,-40]/scale0.9 的折算(长轴前倾上举、弦面转向身体侧,
     MC 持弓的斜握观感); 贴图走像素图标工坊的 ITEM_PIX.bow_item 字符画
     (art 字段, mount 调用期画布上色), 工坊/画布不可用时回落木色薄板(Node
     单测口径); 键名与物品 id 逐字一致(items-core bow_item, Avatar.setItem
     直用——2026-10-28 弓物品化, 旧键 'bow' 无同名物品已修正)。
     箭矢伤害/弹道等战斗政策在模式层, 不进 def */
  bow_item: {
    label: '弓',
    parts: [
      /* 弓薄片(正反面贴像素图, 侧面木色); 中点即握点——持弓握弓腹中段 */
      {w: 0.62, h: 0.62, d: 0.05, color: 0x8a5a2b, art: 'bow_item', pos: [0, 0.02, 0]},
    ],
    /* 挂在右臂手部枢轴: MC thirdperson 折算([-80,260,-40]°=[-1.40,-1.75,-0.70]rad,
       XYZ 序与 MC display 同构), 与工具组同款前移离臂 */
    grip: {pos: [0, -0.50, -0.10], rot: [-1.40, -1.75, -0.70]},
    /* 第一人称: 手持物族——正典 bow 第一人称 display 与 handheld/generated
       完全同值(等价于继承, mc-first-person-hand-research.md Q4 表) */
    fp: fpOf(FP_HANDHELD),
    /* 挥击=放箭的蓄力前送(幅度接近剑的挥砍, 放箭动作要看得见): 挥臂观感随 def 走 */
    swing: {dur: 0.3, amp: 1.1, curlZ: 0},
    /* 待机呼吸浮动幅度 */
    sway: {idle: 0.03},
  },

  /* 剪刀: MC 正典「16×16 像素图挤出薄片」(item/generated, 与弓同管线)——
     贴图走像素图标工坊 ITEM_PIX.shears 字符画(art 字段, mount 调用期画布上色,
     alphaTest 裁透明角), 工坊/画布不可用回落铁灰色薄板(Node 单测口径)。
     键名与物品 id 逐字一致(items-core shears, Avatar.setItem 直用)——
     2026-10-28 剪刀观感补齐(此前 defFor 落 mkPlateDef 单色薄板 =
     「白色板状不像剪刀」的用户反馈); drops.test 的工具观感豁免集同步收紧。
     握点对准片下部(刀刃朝上, 持剪捏剪柄的观感), 剪羊毛行为政策在模式层
     (使用动作注册表 act 'shear'), 不进 def */
  shears: {
    label: '剪刀',
    parts: [
      /* 剪刀薄片(正反面贴像素图, 侧面铁灰色); 片心抬高让握点落在剪柄段 */
      {w: 0.62, h: 0.62, d: 0.05, color: 0xb8bec6, art: 'shears', pos: [0, 0.14, 0]},
    ],
    /* 挂在右臂手部枢轴: 与工具组同口径(前移+前倾离臂, 刃口朝前上) */
    grip: {pos: [0, -0.50, -0.10], rot: [-0.71, 0, 0]},
    /* 第一人称: 手持物族——MC generated 物品与 handheld 正典同值(弓同款继承) */
    fp: fpOf(FP_HANDHELD),
    /* 挥击: 与镐/锄同档(咔嚓一剪的手感) */
    swing: {dur: 0.24, amp: 1.3, curlZ: 0.12},
    /* 待机呼吸浮动幅度 */
    sway: {idle: 0.03},
  },

  /* 镐/斧/剑/锹 × 六阶共 24 条: mkToolDef 批量生成(TOOL_HEAD_COLORS 是
     本文件自有常量, 加载期安全); 盔甲 24 条不在字面展开——defFor 惰性
     首做驻入(见 mkArmorDef 段注释, 顶层不触碰 ITEMS 纪律) */
  ...TOOL_DEFS,
};

/* ---------- 惰性 def 工厂: 方块本体 / 通用薄片 / 棒 (defFor 调用期解析) ----------
   MC 口径(docs/mc-held-item-render-research.md): 方块手持 = 缩小的方块
   本体(block model 单 16³ element, 顶/侧可异色), 非方块物品 = 16×16 贴图
   挤出薄片, 木棍用工具握法(handheld——按用途不按类目)。产物不进 defs:
   defs 仍是手工武器 + 工具的唯一权威, 工厂调用期才读 BLOCKS/ITEMS。 */

/* BLOCKS 的 rgb 三元组(0..1 浮点) → 24 位颜色数 */
const heldHex = (c) =>
  (Math.round(c[0] * 255) << 16) | (Math.round(c[1] * 255) << 8) | Math.round(c[2] * 255);

/* 图集条目 → 手持 part.atlas 三键(IMT-06, mkBlockDef 折算用): 镜像
   mesh-core atlasTileOf 的分面语义补齐——number 简写=三面同格; 分面对象
   缺 bottom 用 top、缺 top 用 side、缺 side 用 top(与 atlasTileOf 的
   顶/底/侧取格规则一致, 手持与世界同观感)。 */
function atlasFacesOf(ae) {
  if (typeof ae === 'number') return {top: ae, side: ae, bottom: ae};
  return {
    top: ae.top !== undefined ? ae.top : ae.side,
    side: ae.side !== undefined ? ae.side : ae.top,
    bottom: ae.bottom !== undefined ? ae.bottom : ae.top,
  };
}

/* 方块 def 工厂: 单 box 本体(边 0.38 ≈ MC 手持 scale 0.375 的观感)。
   top/side 异色方块(原木/草地/转辙器)在顶/底加端面盖(原木年轮口径):
   盖略宽防共面闪烁, 主体略矮使各面互不共面。grip: 中心在握点前上方,
   与手臂留出间隙不贴臂(2026-10-24 用户观感反馈), 绕 Y 45° 两面示人 +
   后仰让第三人称看到顶面(MC thirdperson rot[75,45,0] 的观感折算, 数值可调)。
   床(bed 旗标, 2026-10-28 床观感票)不走单盒: 床形装配——床垫+床头/床脚板
   (木色), 白毯木框与 BED_ART/图集床贴图同一语言(MC 手持床=缩小床本体的
   观感折算; IMT-06 床垫贴图化吃 T_BED_TOP 顶图+撤白枕盒——枕已画进顶图,
   双枕重复)。
   IMT-06 贴图接线(world 有贴图的手里也要有): 调用期折算 TextureAtlas
   条目(顶层零表依赖纪律不变, Node 无 TextureAtlas → ae undefined →
   全回落存量纯色路径, 存量断言零改动照过)——
   · glass 旗标(玻璃 18/水 24/传送门面): translucent 半透色盒(世界同走
     透渲纯色通道, 无贴图一致不割裂; 冰已摘 glass 旗标入集, 不走此支);
   · tnt 旗标: art6='tnt' art 立方(六面同贴 ITEM_PIX.tnt 侧图; 顶面无
     引信为已知取舍——六岁观感 TNT 字带可读优先);
   · ae 存在: 单部件带 atlas 三键(atlasFacesOf 折算), 六面吃共享图集
     (IMT-05 mount 管线); b.side 分面装配只在 ae 不存在时走(Node 回落);
   · ae 不存在(bricks/stone_bricks/石英等图集未收录): 原路纯色盒零改动
     (世界内它们也是 faceColor 纯色, 一致不算割裂)。 */
function mkBlockDef(blockId) {
  const b = BLOCKS[blockId];
  if (!b) return null;
  const ae = (typeof TextureAtlas !== 'undefined') ? TextureAtlas.layout.tiles[blockId] : undefined;
  if (b.bed) {
    /* 床垫贴图化(IMT-06): 从 tiles[床块] 折算 atlas, 不硬编码格号; 撤白
       枕盒(枕已画进 T_BED_TOP 顶图, 双枕重复), 床头/床脚板木色件保留 */
    const mattress = {w: 0.38, h: 0.12, d: 0.62, color: heldHex(b.top), pos: [0, 0.06, 0]};
    if (ae) mattress.atlas = atlasFacesOf(ae);
    return {
      label: b.name,
      parts: [
        {w: 0.42, h: 0.18, d: 0.05, color: 0x8a5a2b, pos: [0, 0.15, -0.30]}, // 床头板(前)
        {w: 0.42, h: 0.14, d: 0.05, color: 0x8a5a2b, pos: [0, 0.13, 0.30]}, // 床脚板(后)
        mattress, // 床垫(毯红→顶图枕+毯, IMT-06 贴图化; 白枕盒已撤防双枕)
      ],
      grip: {pos: [0, -0.42, -0.20], rot: [0.50, 0.785, 0]},
      fp: fpOf(FP_BLOCK), /* 第一人称: 方块族(rotY 45° 两面示人) */
      swing: {dur: 0.24, amp: 1.3, curlZ: 0.12},
      sway: {idle: 0.03},
    };
  }
  /* glass 旗标 → 半透明色盒(无贴图, 与世界透渲通道同观感; 不消费 ae) */
  if (b.glass) {
    return {
      label: b.name,
      parts: [{w: 0.38, h: 0.38, d: 0.38, color: heldHex(b.all), pos: [0, 0, 0], translucent: true}],
      grip: {pos: [0, -0.42, -0.20], rot: [0.50, 0.785, 0]},
      fp: fpOf(FP_BLOCK), /* 第一人称: 方块族(rotY 45° 两面示人) */
      swing: {dur: 0.24, amp: 1.3, curlZ: 0.12},
      sway: {idle: 0.03},
    };
  }
  /* tnt 旗标 → art 立方(六面同贴 ITEM_PIX.tnt 侧图; 顶面无引信为已知取舍) */
  if (b.tnt) {
    return {
      label: b.name,
      parts: [{w: 0.38, h: 0.38, d: 0.38, color: heldHex(b.all), pos: [0, 0, 0], art6: 'tnt'}],
      grip: {pos: [0, -0.42, -0.20], rot: [0.50, 0.785, 0]},
      fp: fpOf(FP_BLOCK), /* 第一人称: 方块族(rotY 45° 两面示人) */
      swing: {dur: 0.24, amp: 1.3, curlZ: 0.12},
      sway: {idle: 0.03},
    };
  }
  /* ae 存在 → 单部件 atlas 贴图立方(IMT-06 主线: 世界有贴图的手里也要有) */
  if (ae) {
    return {
      label: b.name,
      parts: [{w: 0.38, h: 0.38, d: 0.38, color: heldHex(b.side || b.all), pos: [0, 0, 0],
        atlas: atlasFacesOf(ae)}],
      grip: {pos: [0, -0.42, -0.20], rot: [0.50, 0.785, 0]},
      fp: fpOf(FP_BLOCK), /* 第一人称: 方块族(rotY 45° 两面示人) */
      swing: {dur: 0.24, amp: 1.3, curlZ: 0.12},
      sway: {idle: 0.03},
    };
  }
  const parts = b.side ? [
    {w: 0.38, h: 0.34, d: 0.38, color: heldHex(b.side), pos: [0, 0, 0]},
    {w: 0.40, h: 0.04, d: 0.40, color: heldHex(b.top), pos: [0, 0.17, 0]},
    {w: 0.40, h: 0.04, d: 0.40, color: heldHex(b.bottom || b.top), pos: [0, -0.17, 0]},
  ] : [
    {w: 0.38, h: 0.38, d: 0.38, color: heldHex(b.all), pos: [0, 0, 0]},
  ];
  return {
    label: b.name,
    parts,
    grip: {pos: [0, -0.42, -0.20], rot: [0.50, 0.785, 0]},
    fp: fpOf(FP_BLOCK), /* 第一人称: 方块族(rotY 45° 两面示人) */
    swing: {dur: 0.24, amp: 1.3, curlZ: 0.12},
    sway: {idle: 0.03},
  };
}

/* 通用薄片 def 工厂: MC 非方块物品 = 16×16 图标挤出薄片(item/generated,
   IMT-01 薄片化票 2026-11-30): 部件与 mkArmorDef 盔甲薄片逐字同构——
   0.62×0.62×0.05 + art 键=物品 id(ITEM_PIX 全覆盖, icons-item.test 守门),
   走 mkArtMats 贴工坊字符画(浏览器); 工坊/画布不可用回落 PLATE_COLORS
   单色薄板(Node 单测口径, 旧 0.30 单色板退役)。grip 从旧前伸档
   ([-1.13,0,0])改前倾档([-0.71,0,0] = TOOL_GRIPS/盔甲薄片档): 薄片现在
   是「一张画」, 展示面朝外比朝下插更可读(拿起展示观感); fp 族不变,
   第一人称观感不动。 */
const PLATE_COLORS = {/* 薄片色板(物品→单色; 未登记回落中性灰)。
     两用途: ①Node/无画布回落观感(浏览器态被 art 贴图盖住) ②挤出侧面色
     (mkArtMats 侧壁 invisible, 仅回落路径可见)。值=icons.js 该键
     ITEM_PIX[id].map 主色(字符画出现最多的非透明字符色)折 24bit;
     IMT-01 扩 30 键覆盖全部薄片兜底件, 存量 20 键留史不动。 */
  apple: 0xd23b2e, bread: 0xc89858, rotten_flesh: 0x9a7048,
  coal: 0x2e2e30, charcoal: 0x3a2c22, iron_ore: 0xd7a878, gold_ore: 0xe8c668,
  iron_ingot: 0xd8dde4, gold_ingot: 0xe8c63e, diamond: 0x4ee1d2,
  bone: 0xe8e4d8, gunpowder: 0x8f9498, string: 0xd8d8d4, slimeball: 0x6fc44a,
  wheat: 0xd4b44a, wheat_seeds: 0x8bb04a, bone_meal: 0xe8e8e0,
  clay_ball: 0xa8845c, brick: 0xb0523e, shears: 0xb8bec6,
  /* --- IMT-01 扩表 30 键(主色取 ITEM_PIX.map 折 24bit) --- */
  iron_nugget: 0xd8dde4, ancient_debris: 0x312828,
  netherite_scrap: 0x5d565d, netherite_ingot: 0x5d565d,
  ender_pearl: 0x1fa89a, nether_star: 0xf8f4dc,
  phantom_membrane: 0xb8bcc8, /* 主色为 rgba(184,188,200,.3) 半透明, 取 RGB 分量 */
  spider_eye: 0xa03028, magma_cream: 0xd8622a, gold_nugget: 0xf0c53a,
  shulker_shell: 0x8a5aa0, prismarine_shard: 0x2f9a82, prismarine_crystals: 0x3fa08a,
  copper_ingot: 0xc0703a, ghast_tear: 0xd8dce0, golden_apple: 0xf0c53a,
  raw_beef: 0xc23b2e, cooked_beef: 0xa8643c,
  raw_porkchop: 0xe8938e, cooked_porkchop: 0xc98a5a,
  raw_chicken: 0xf0d5b8, cooked_chicken: 0xd8a050,
  raw_mutton: 0xd8604a, cooked_mutton: 0xb87848,
  leather: 0xa8794a, feather: 0xffffff,
  door: 0x6b451f, nether_portal: 0x8b3fd9, bag_upgrade: 0xb1804f, snowball: 0xeceff2,
};
function mkPlateDef(id) {
  const it = ITEMS[id];
  if (!it) return null;
  return {
    label: it.name,
    /* MC 口径: 非方块物品 = 16×16 图标挤出薄片(item/generated)——与
       mkArmorDef 同构, art 键=物品 id(ITEM_PIX 全覆盖, icons-item.test
       守门); color 仅 Node/无画布回落观感。薄片尺寸/pos 与盔甲薄片
       逐字同构(坐姿已验证的展示观感)。 */
    parts: [{w: 0.62, h: 0.62, d: 0.05, color: PLATE_COLORS[id] || 0x9aa0a8, art: id, pos: [0, 0.14, 0]}],
    /* 盔甲薄片同档(拿起展示观感): 前倾 -0.71 离臂, 展示面朝外 */
    grip: {pos: [0, -0.50, -0.10], rot: [-0.71, 0, 0]},
    fp: fpOf(FP_HANDHELD), /* 第一人称: 手持物族(generated 与 handheld 正典同值) */
    swing: {dur: 0.24, amp: 1.1, curlZ: 0},
    sway: {idle: 0.03},
  };
}

/* 棒状材料 def 工厂: 木柄件同款细长棒(vanilla 木棍用 handheld 握法),
   握持与 TOOL_GRIPS 同口径(前移+前倾离臂)。IMT-03: 烈焰棒入棒档——
   形状/握持/grip 完全沿用木柄件(vanilla 烈焰棒 handheld 同口径), 只换色。 */
const ROD_IDS = ['stick', 'blaze_rod'];
/* 棒色表: id → 棒身色(木棍=仓库木色系; 烈焰橙=ITEM_PIX.blaze_rod map 主色
   W:#f5b32a, 未登记回落木色) */
const ROD_COLORS = {stick: 0x8a5a2b, blaze_rod: 0xf5b32a};
function mkRodDef(id) {
  const it = ITEMS[id];
  if (!it) return null;
  return {
    label: it.name,
    parts: [{w: 0.055, h: 0.55, d: 0.055, color: ROD_COLORS[id] || 0x8a5a2b, pos: [0, 0.16, 0]}],
    grip: {pos: [0, -0.50, -0.10], rot: [-0.71, 0, 0]},
    fp: fpOf(FP_HANDHELD), /* 第一人称: 手持物族(vanilla 木棍用 handheld 握法) */
    swing: {dur: 0.24, amp: 1.3, curlZ: 0.12},
    sway: {idle: 0.03},
  };
}

/* 火把 def 工厂: 与世界内 pushTorch 同款专用小盒(MC 2×10×2px 正典, 0.125 断面
   × 0.625 长, mc-torch-model-research §1.2——手持态与世界内共用同一盒模型,
   不再当方块本体画 0.38 小立方): 细棍身 + 顶部炭头(炭头色取 BLOCKS.all 块色
   =单一数据源; 棍身用仓库木色系, 同木棍/工具柄)。非 wall 薄块返回 null,
   defFor 落回 mkBlockDef 方块本体路径。grip/swing 沿木棍 rod 档。 */
function mkTorchDef(blockId) {
  const b = BLOCKS[blockId];
  if (!b || !b.wall) return null;
  return {
    label: b.name,
    parts: [
      {w: 0.125, h: 0.50, d: 0.125, color: 0x8a5a2b, pos: [0, 0.10, 0]}, // 棍身(MC 2×8×2px)
      {w: 0.125, h: 0.125, d: 0.125, color: heldHex(b.all), pos: [0, 0.4125, 0]}, // 炭头(2px, 块 all 色亮端)
    ],
    grip: {pos: [0, -0.50, -0.10], rot: [-0.71, 0, 0]},
    fp: fpOf(FP_HANDHELD), /* 第一人称: 手持物族(正典火把属手持物, 同木棍) */
    swing: {dur: 0.24, amp: 1.3, curlZ: 0.12},
    sway: {idle: 0.03},
  };
}

/* 细件 def 工厂(T-W6b, U1 定稿 §7.3): 手持细件=缩小的细件本体(床多件装配
   先例同族), 纯色取母方块色(F12 同口径不贴图; config 细件行 all 照抄母方块
   行, heldHex(b.all) 与 heldHex(BLOCKS[parent].all) 逐值相等——blocks-fields
   锁); 握法/挥击/待机沿方块族档(mkBlockDef 逐值), fp 用方块族(FP_BLOCK)。
   盒尺寸=表 GEO-D 按方块手持盒 0.38 等比(÷16×0.38, §7.3 表逐格): 半砖=一只
   扁盒 0.38×0.19×0.38(上半砖贴上半格); 楼梯=两只盒(下盒全幅+上盒半宽偏一侧
   半盒位 0.095, 台阶一眼看出); 栅栏=一柱 0.095 见方全高+左右各两档(截面
   0.05, 各伸半格 0.19 对称——像一段栅栏不像一根木棍, §7.3 UI 建议)。各盒
   防共面微差属实现自由度(§7.3), 盒尺寸与偏移量值是合同。非细件方块
   (BLOCKS[id].shape 不在册)返回 null, defFor 落回 mkBlockDef 方块本体路径。 */
const DETAIL_SHAPES = {slab: 1, slabTop: 1, stairs: 1, fence: 1}; /* 细件形状身份集(config 细件行 shape 同源) */
function mkDetailDef(blockId) {
  const b = BLOCKS[blockId];
  if (!b || !DETAIL_SHAPES[b.shape]) return null;
  const color = heldHex(b.all); /* 母方块纯色(五件同母方块, 零第二色) */
  let parts;
  if (b.shape === 'slab' || b.shape === 'slabTop') {
    /* 半砖: 单扁盒(半高 0.19), 下/上半砖各贴本格半层 */
    parts = [{w: 0.38, h: 0.19, d: 0.38, color,
      pos: [0, b.shape === 'slabTop' ? 0.095 : -0.095, 0]}];
  } else if (b.shape === 'stairs') {
    /* 楼梯: 下盒全幅 + 上盒半宽偏一侧(半盒位 0.095)——侧视台阶 */
    parts = [
      {w: 0.38, h: 0.19, d: 0.38, color, pos: [0, -0.095, 0]},
      {w: 0.19, h: 0.19, d: 0.38, color, pos: [0.095, 0.095, 0]},
    ];
  } else {
    /* 栅栏: 全高柱 + 左右各两档(档心 ±0.095 各伸半格 0.19, 高低双档对称) */
    parts = [
      {w: 0.095, h: 0.38, d: 0.095, color, pos: [0, 0, 0]},
      {w: 0.19, h: 0.05, d: 0.05, color, pos: [0.095, 0.06, 0]},
      {w: 0.19, h: 0.05, d: 0.05, color, pos: [-0.095, 0.06, 0]},
      {w: 0.19, h: 0.05, d: 0.05, color, pos: [0.095, -0.06, 0]},
      {w: 0.19, h: 0.05, d: 0.05, color, pos: [-0.095, -0.06, 0]},
    ];
  }
  return {
    label: b.name,
    parts,
    grip: {pos: [0, -0.42, -0.20], rot: [0.50, 0.785, 0]},
    fp: fpOf(FP_BLOCK), /* 第一人称: 方块族(rotY 45° 两面示人) */
    swing: {dur: 0.24, amp: 1.3, curlZ: 0.12},
    sway: {idle: 0.03},
  };
}

/* 灯笼 def 工厂(IMT-04 专形小装配): 手持光源件值得立体——金属框+暖芯,
   总高 ~0.45 格比 0.38 方块略高显瘦(件表尺寸以握点为原点、-Z 前)。
   金属灰/暖黄取 ITEM_PIX.lantern map 同源(K #3d434c 深金属/h #4a5058
   金属/暖芯 0xffd24a=图标 F #ffd83d 同族的 spec 折算值)。5 件基础装配
   (加 4 根 w:0.03 立柱补「笼」意会到 9 件, 超件数 ≤8 上限, 不加);
   暖芯(y 0.135~0.305)在顶盖(底缘 0.325)与底座(顶缘 0.125)之间可见。
   灯笼光效政策(手持才亮才耗)在模式层 uGlowPos, 本 def 只管造型。
   就一件, 不造表; defFor 链 plate 兜底前专判。 */
function mkLanternDef(id) {
  const it = ITEMS[id];
  if (!it) return null;
  return {
    label: it.name,
    parts: [
      {w: 0.05, h: 0.07, d: 0.05, color: 0x3d434c, pos: [0, 0.42, 0]}, // 吊环(挂钩)
      {w: 0.17, h: 0.05, d: 0.17, color: 0x4a5058, pos: [0, 0.35, 0]}, // 顶盖
      {w: 0.13, h: 0.17, d: 0.13, color: 0xffd24a, pos: [0, 0.22, 0]}, // 暖芯(发光体观感)
      {w: 0.17, h: 0.05, d: 0.17, color: 0x4a5058, pos: [0, 0.10, 0]}, // 底座
      {w: 0.15, h: 0.05, d: 0.15, color: 0x3d434c, pos: [0, 0.045, 0]}, // 底脚
    ],
    grip: {pos: [0, -0.50, -0.10], rot: [-0.71, 0, 0]}, /* 提灯笼=棒档握 */
    fp: fpOf(FP_HANDHELD), /* 第一人称: 手持物族 */
    swing: {dur: 0.24, amp: 1.1, curlZ: 0},
    sway: {idle: 0.03},
  };
}

/* ---------- 手持图集贴图管线 (IMT-05, mount 调用期消费) ----------
   方块手持贴图化三件套的管线侧: 惰性共享纹理 + UV 重映射纯函数。
   (part.atlas 字段的折算在 mkBlockDef, 见 IMT-06; 顶层零表依赖纪律
   不变——TextureAtlas 只准调用期触碰。) */

/* 惰性共享图集纹理: world.js makeAtlasTexture 同口径——CanvasTexture 吃
   TextureAtlas.makeCanvas 画布, NearestFilter 关平滑 + generateMipmaps=false
   (禁 mip 防透明边串色)。模块级缓存含 **null 回落缓存**(armor-overlay
   ARMOR_TEX_CACHE 同纪律): TextureAtlas/document/THREE 任一不可用(Node
   单测/桩环境)→ null, 且 try/catch 兜 boot Proxy 桩 makeCanvas 半途假成功。
   **共享贴图不随 swap 释放**: swap 的收口只 dispose 材质(r128 材质 dispose
   不触贴图), 本纹理模块级缓存全局复用, 永不释放。 */
let heldAtlasTexCache; /* undefined=未初始化 · null=回落缓存 · CanvasTexture=共享纹理 */
function heldAtlasTex() {
  if (heldAtlasTexCache !== undefined) return heldAtlasTexCache;
  let tex = null;
  try {
    if (typeof TextureAtlas !== 'undefined' && typeof document !== 'undefined' &&
        typeof THREE !== 'undefined') {
      tex = new THREE.CanvasTexture(TextureAtlas.makeCanvas(document));
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
    }
  } catch (e) {
    tex = null; /* 桩环境半途假成功兜底: 缓存 null 走纯色回落, 不反复重试 */
  }
  heldAtlasTexCache = tex;
  return tex;
}

/* BoxGeometry UV 重映射纯函数(供单测直调——mkToolDef 出口同款纪律):
   uvAttr 为 count===24 的 uv attribute(r128 BoxGeometry 默认段数, 面序
   [+x,-x,+y,-y,+z,-z] 每面 4 顶点, 四角 (0,1)(1,1)(0,0)(1,0)), rects =
   {top, side, bottom} 各 [u0,v0,u1,v1](取自 TextureAtlas.tileUV)。面向
   折算镜像 mesh-core atlasTileOf 分面语义: 面 2(+y)=top、面 3(−y)=bottom、
   其余四面=side; 映射 u' = u0 + u*(u1-u0)(v 同理), 保持面内四角相对位置。
   守卫 count!==24 直接原样返回(桩环境天然跳过, 不炸不半映射); rects 缺键
   整批不动(防半映射出花面)。 */
function remapBoxUV(uvAttr, rects) {
  if (!uvAttr || uvAttr.count !== 24) return;
  if (!rects || !rects.top || !rects.side || !rects.bottom) return; /* 缺键整批不动(防半映射) */
  /* BoxGeometry 面序 [+x,-x,+y,-y,+z,-z]: 索引 2=+y 顶、3=−y 底 */
  for (let f = 0; f < 6; f++) {
    const r = f === 2 ? rects.top : (f === 3 ? rects.bottom : rects.side);
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uvAttr.setXY(i,
          r[0] + uvAttr.getX(i) * (r[2] - r[0]),
          r[1] + uvAttr.getY(i) * (r[3] - r[1]));
    }
  }
}

/* art 立方纹理缓存(IMT-06, art6 部件): mkArtMats 同款 16×16 字符画
   CanvasTexture(NearestFilter)但单材质六面同图——**独立小函数, 不重构
   mkArtMats**(红线: 其分支一字不动)。缓存表含 null 回落(heldAtlasTex 同
   纪律): 工坊/画布不可用 → null(mount 回落纯色); 共享纹理不随 swap 释放
   (材质 dispose 不触贴图, 表级复用防每次 mount 泄漏一张)。 */
const artTexCache = {}; /* art 键 → CanvasTexture | null(回落缓存) */
function artTex(key) {
  if (artTexCache[key] !== undefined) return artTexCache[key];
  let tex = null;
  try {
    if (typeof document !== 'undefined' && typeof THREE !== 'undefined' &&
        typeof ITEM_PIX !== 'undefined' && typeof drawArt === 'function' && ITEM_PIX[key]) {
      const cv = document.createElement('canvas');
      cv.width = 16; cv.height = 16;
      drawArt(cv.getContext('2d'), ITEM_PIX[key].art, ITEM_PIX[key].map);
      tex = new THREE.CanvasTexture(cv);
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
    }
  } catch (e) {
    tex = null; /* 桩环境假成功兜底, 同 heldAtlasTex */
  }
  artTexCache[key] = tex;
  return tex;
}

const HeldItems = {
  defs: HELD_DEFS,
  bare: HELD_BARE,
  equipHalf: HELD_EQUIP_HALF, /* 装备动画半程秒数(Avatar/HandView 两层同拍, design D6) */
  /* 工具 def 工厂: kind×tier → 全新 def。加载期已批量生成 16 条进 defs
     (本入口即那段装配代码的单测直调面), 非运行时按需入口——运行时
     消费方一律读 defs, 不经此现做 */
  mkToolDef,
  /* 穿戴层色板(装备 T4): Avatar.setArmor 消费(经全局名亦可, 出口供单测直调) */
  ARMOR_TIER_COLORS,
  /* 盔甲 def 工厂: 物品 id → 全新薄片 def(装备 T3)。加载期已批量生成
     24 条进 defs(单测直调面), 非盔甲 id 抛错(mkToolDef 同款纪律) */
  mkArmorDef,
  /* 惰性 def 工厂(单测直调面, 运行时一律经 defFor): mkBlockDef 收数字
      方块 id, mkTorchDef 收数字方块 id(wall 薄块, 火把), mkDetailDef 收
      数字方块 id(细件: slab/slabTop/stairs/fence), mkRodDef/mkPlateDef
      收物品 id; 越界返回 null 不抛 */
  mkBlockDef, mkTorchDef, mkDetailDef, mkRodDef, mkPlateDef, mkLanternDef,

  /* UV 重映射纯函数(IMT-05 出口, 单测直调面): BoxGeometry uv attribute ×
      {top,side,bottom} tileUV 矩形 → 逐面重映射; count!==24 原样返回 */
  remapBoxUV,

  /* def 惰性出口(Avatar.setItem 的唯一取 def 通道): 工具/武器 → defs ·
      数字方块 id(建造/竞技场调色板直传)或放置型物品 → wall 薄块走
      mkTorchDef(火把细棒+炭头)、细件形状走 mkDetailDef(缩小细件本体,
      T-W6b)、其余方块走 mkBlockDef 方块本体 ·
      棒状 → mkRodDef · 其余注册物品 → mkPlateDef · 空槽/未注册 →
      null(空手, MC 口径)。产物缺 fp 时回落手持物族(design D3 兜底:
      未来手滑新增不炸、观感可用; 兜底走浅拷贝, 不改原条目, 有 fp 的
      条目保持原引用恒等)。 */
  defFor(id) {
    if (id == null) return null;
    let def = HELD_DEFS[id] || null;
    if (!def && typeof id === 'number') {
      def = mkTorchDef(id) || mkDetailDef(id) || mkBlockDef(id);
    }
    if (!def) {
      const it = ITEMS[id];
      if (!it) return null;
      if (it.block != null) {
        const b = BLOCKS[it.block];
        /* IMT-02 thin/pane 路由 + T-W6b 细件路由(两线并装): thin(十字面片/
           贴地薄块)与 pane(竖直薄板)= 世界内薄片语言, 手持按正典落
           item/generated 薄片(设计定稿 §0 裁决: 不做交叉双平面)——返回
           null 让下方链落 mkPlateDef 薄片档; wall(火把) 先命中 mkTorchDef,
           bed 有 thin 旗标但走床形装配(!b.bed 保护), 细件形状先命中
           mkDetailDef(缩小细件本体, T-W6b §7.3 定稿——纯色口径不变)。
           数字方块 id 路径(建造调色板)同走细件(上方 number 分支)。 */
        def = mkTorchDef(it.block) || mkDetailDef(it.block) ||
              (b && (b.thin || b.pane) && !b.bed ? null : mkBlockDef(it.block));
      }
      /* 后续链顺序: rod → armor(惰性首做驻 defs) → lantern 专形(IMT-04)
         → plate(art 薄片); 薄块路由 null 落到这里走薄片 */
      if (!def && ROD_IDS.indexOf(id) >= 0) def = mkRodDef(id);
      if (!def && armorOf(id)) def = HELD_DEFS[id] = mkArmorDef(id); /* 盔甲薄片: 惰性首做驻 defs(T3) */
      if (!def && id === 'lantern') def = mkLanternDef(id); /* 灯笼专形(IMT-04): plate 兜底前专判 */
      if (!def) def = mkPlateDef(id);
    }
    return def.fp ? def : {...def, fp: fpOf(FP_HANDHELD)};
  },

  /* 挥击关节角(纯函数): p 为 0..1 的挥击进度。
     sin(p·π) 包络 → 端点严格归零, Avatar 以加法式叠加在
     走/跳/飞姿态上, 边界自动连续, 无需混合状态机。 */
  swingPose(p, def) {
    const s = Math.sin(Math.max(0, Math.min(1, p)) * Math.PI);
    return {x: s * def.swing.amp, z: s * def.swing.curlZ};
  },

  /* 第一人称挥击偏移(纯函数): p 为 0..1 的挥击进度 → {px,py,pz,rx,ry}。
     曲线照正典家族(docs/mc-first-person-hand-research.md Q3): 位移走
     sin(πp) 半波包络(ITEM_SWING_*_POS_SCALE −0.4/+0.2/−0.2, 单位格),
     旋转走 sin(π√p) 先快后慢(ITEM_SWING_*_ROT_AMOUNT −80°/−20°, 劈砍
     主力在 pitch)。正典裸臂路径专属的 sin(2π√p)「先抬后劈」项本仓库
     未采用: 裸臂与持物共用本函数(HandView 同一施加路径)。幅度随
     def.swing.amp 归一(基线 1.3=正典全额)。契约不变量(design D3):
     p=0 与 p=1 全零(端点归零, 与 swingPose 同纪律); 0<p<1 时 px<0
     (横扫前送)。 */
  swingView(p, def) {
    const q = Math.max(0, Math.min(1, p)); /* 钳制越界进度, 端点安全归零 */
    const k = def.swing.amp / FP_SWING_AMP_BASE; /* 幅度归一: 基线档=正典全额 */
    const wave = Math.sin(q * Math.PI); /* sin(πp): 半波包络(位移项) */
    const slash = Math.sin(Math.sqrt(q) * Math.PI); /* sin(π√p): 先快后慢(旋转项) */
    return {
      px: FP_SWING.posX * wave * k,
      py: FP_SWING.posY * wave * k,
      pz: FP_SWING.posZ * wave * k,
      rx: FP_SWING.rotX * slash * k,
      ry: FP_SWING.rotY * slash * k,
    };
  },

  /* 惰性共享图集纹理(IMT-05): world.js makeAtlasTexture 同口径——
     风), 只贴 ±Z 两大面(薄板正/背面同图, 背面镜像=MC 挤出薄片同款观感),
     alphaTest 裁透明角(弓弧中空处透出背景); 挤出侧面**不可见**(2026-11-06
     用户报告「拿着相框」: 单色侧壁围着整张矩形走, sprite 透明区没有几何,
     斜视角下侧壁投影成悬空亮色边框——MC 的逐像素挤出只沿不透明像素轮廓
     包边, 单盒近似做不到 → 撤壁, 侧视变纸片=可接受代价; visible=false
     走 r128 渲染器逐 group 检查, 零绘制成本)。
     工坊(icons.js 的 ITEM_PIX/drawArt 全局, 加载序在本文件之后)或画布
     不可用 → null(回落纯色薄板, Node 单测口径) */
  mkArtMats(p) {
    if (!p.art || typeof document === 'undefined' || typeof THREE === 'undefined' ||
        typeof ITEM_PIX === 'undefined' || typeof drawArt !== 'function' ||
        !ITEM_PIX[p.art]) return null;
    const cv = document.createElement('canvas');
    cv.width = 16; cv.height = 16;
    drawArt(cv.getContext('2d'), ITEM_PIX[p.art].art, ITEM_PIX[p.art].map);
    const tex = new THREE.CanvasTexture(cv);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    /* side=FrontSide: 正/背面各自外向半球可见(从背后看仍是镜像图, MC 同款)。
       不能用 DoubleSide——它会从正面半球也渲染背面内侧, 透过 alphaTest 透明孔
       看到「第二把镜像武器」(2026-10-29 用户报告的剑/剪刀第一人称破相根因,
       反馈环: 透孔射线命中背面内侧 DoubleSide=红 / FrontSide=绿) */
    const face = new THREE.MeshLambertMaterial({map: tex, alphaTest: 0.5, side: THREE.FrontSide});
    const edge = new THREE.MeshLambertMaterial({color: p.color});
    edge.visible = false; /* 相框回归锁: 见上注 */
    return [edge, edge, edge, edge, face, face]; /* BoxGeometry 面序 [+x,-x,+y,-y,+z,-z] */
  },

  /* 按 def 装配手持物网格(仅浏览器: 调用期才触碰 THREE)。
     返回以握点为原点的 Group; 握持姿态(grip)由 Avatar 施加,
     因为那是手臂坐标系的知识。def 为空 → null(空手)。
     part 带 art 字段走 mkArtMats 像素薄片(MC item/generated 正典);
     part 带 atlas 字段走共享图集纹理+逐面 UV 重映射(IMT-05 贴图立方);
     part 带 translucent 字段走半透色盒、art6 字段走 art 立方(IMT-06,
     判定均先于 art/纯色——不可用时回落下方存量纯色路径, mkArtMats
     分支与纯色回落表达式零改动)。 */
  mount(def) {
    if (!def) return null;
    const g = new THREE.Group();
    for (const p of def.parts) {
      let mesh = null;
      if (p.atlas) {
        /* IMT-05 atlas 贴图立方: 六面吃共享图集(CanvasTexture 全 def 共享
           一张, 见 heldAtlasTex 注——共享贴图不随 swap 释放), alphaTest 0.5
           承接树叶孔洞/镂空格; side 恒 FrontSide——手持方块永不包围相机,
           无 DoubleSide 需求(与 mkArtMats 的相框锁是两回事, 同样写死)。 */
        const tex = heldAtlasTex();
        if (tex) {
          mesh = new THREE.Mesh(
              new THREE.BoxGeometry(p.w, p.h, p.d),
              new THREE.MeshLambertMaterial({map: tex, alphaTest: 0.5, side: THREE.FrontSide}));
          const uvA = mesh.geometry.attributes.uv;
          /* count 守卫可判假: boot Proxy 桩下 uvA.count 非 number, 天然跳过 */
          if (uvA && uvA.count === 24) {
            remapBoxUV(uvA, {
              top: TextureAtlas.tileUV(p.atlas.top),
              side: TextureAtlas.tileUV(p.atlas.side),
              bottom: TextureAtlas.tileUV(p.atlas.bottom),
            });
          }
        } /* tex null → 落下方 p.color 纯色材质(存量路径, Node 单测口径) */
      } else if (p.translucent) {
        /* IMT-06 玻璃/水半透色盒: world glassMat 观感折算——transparent
           + opacity 0.32 + depthWrite false(手持无内侧视, FrontSide 防
           排序毛刺, 与世界透渲通道同观感) */
        mesh = new THREE.Mesh(
            new THREE.BoxGeometry(p.w, p.h, p.d),
            new THREE.MeshLambertMaterial({color: p.color, transparent: true,
              opacity: 0.32, depthWrite: false, side: THREE.FrontSide}));
      } else if (p.art6) {
        /* IMT-06 art 立方: 六面同贴工坊字符画(artTex 单材质共享纹理;
           alphaTest 0.5 + FrontSide, 同 atlas 分支口径); tex null 回落纯色 */
        const tex = artTex(p.art6);
        if (tex) {
          mesh = new THREE.Mesh(
              new THREE.BoxGeometry(p.w, p.h, p.d),
              new THREE.MeshLambertMaterial({map: tex, alphaTest: 0.5, side: THREE.FrontSide}));
        }
      }
      if (!mesh) {
        /* 存量路径零改动: art 薄片(mkArtMats, 浏览器)或纯色回落 */
        mesh = new THREE.Mesh(
            new THREE.BoxGeometry(p.w, p.h, p.d),
            HeldItems.mkArtMats(p) || new THREE.MeshLambertMaterial({color: p.color}));
      }
      mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
      g.add(mesh);
    }
    return g;
  },

  /* 换装生命周期收口(design D3): 释放旧网格(traverse 逐 Mesh dispose
     geometry+material, mkArtMats 的材质数组同收) + mount 新 def → 返回
     新 Group|null(def 空=空手 null, 旧组照常释放)。第三人称 Avatar.mountItem
     与第一人称 HandView(T2a)共用同一套「沉底换网格」舞步, 收口一份;
     本票只交付+直测, 消费方接线在 T2a/T3。调用期触碰 THREE(同 mount)。 */
  swap(oldGroup, def) {
    if (oldGroup) {
      oldGroup.traverse((o) => {
        if (!o.isMesh) return;
        if (o.geometry) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) if (m) m.dispose();
      });
    }
    return HeldItems.mount(def);
  },
};
if (typeof module !== 'undefined' && module.exports) module.exports = HeldItems;
