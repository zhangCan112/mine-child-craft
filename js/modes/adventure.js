'use strict';
/* ============================================================
   探险模式 (AdventureMode) — 应用层·模式壳
   ------------------------------------------------------------
   物品与合成系统的第一个消费者(设计稿 D11)。本文件是壳: mkMode 装配 /
   THREE·DOM 观感 / 话术与 toast / 生命周期与存档; 全部政策纯函数与
   地形/任务表在 js/adventure-core.js 与 js/adventure-maps-core.js
   (先于本文件加载, 政策口径以其头注释与段注释为权威——此处只留指针)。
   特性叙事与拍板史按主题下沉在设计稿(改行为先读对应稿):
   · 物品/合成/烧炼/大宝箱/任务链 → docs/item-crafting-design.md ·
     docs/story-quest-research.md
   · 下界相位/传送门 → docs/nether-merge-design.md
   · 多地图远征/地图门 → docs/adventure-maps-design.md
   · 怪物巢穴副本(黑巢/den 维度/夜袭涌出) → docs/den-nest-design.md
   · 维度规格注册表(ADV_DIMS: 下界/副本切界政策一行注册) → docs/dimension-registry-design.md
   · 昼夜·夜怪·床·灯笼 → docs/mc-daylight-torch-design.md §2/§6/§7/§8
   · 统一冒险壳/dev profile → docs/adventure-shell-unification-design.md(ADR 0005)
   现行行为速览(逐特性细节见上列设计稿与 GLOSSARY「探险模式」「冒险地图」
   「下界传送门」「牧场」「大宝箱」词条):
   160×160 确定性草原(2026-10-27 扩容)四图远征 home/沙漠/雪原/沼泽 +
   下界相位(恒夜暗红天, 唯一危险=岩浆, 死亡切回上界) + 巢穴副本相位
   (黑巢巢厅巢之心切入的地下巨洞: 祭坛刷怪+矿藏+宝箱, 恒暗, 死亡切回
   主世界; 夜间主巢洞口涌出怪在巢穴周围游荡); 出生小屋门口,
   血量 30+头顶血条; 挖放按住蓄力(tier 不足=挖不动: 方块原地不动+TTS 节流)、掉落
   真空拾取、树苗 20s 长成(计时 Map 不落盘); 工作台/熔炉走近 4 格解锁,
   炉态随档持久化(挖炉/掀炉退料); TNT 延时爆炸不伤玩家; 牧场「收获」
   口径; 大宝箱全局单账户; 任务链 15 步+终章(事件挂点只向计数账本累计,
   0.5s 节流查步不越级); 死亡救护代价(血 5+背包保留+回出生点+TTS 安抚, D 稿 S-1/S-9);
   昼夜: 唯一置位 dayCycleOn 的模式(时间推进在 main.js 主循环, 重进
   时间连续); 提醒: 低耐久语音预警+背包快满一次性 toast+TTS; 与竞技场/
   建造/坦克共享儿童时限(gated, 不新增账本); 存档四份——背包(ADR 0002,
   经 backpack 壳唯一持有)/世界(确定性重建+edits 重放+玩家态+dayTime)/
   任务/宝箱, 触点收拢进存档 store 缝 advStore(ADR 0005 票 U1, 真档
   adapter 缺省装配, 触点口径见该缝头注释)。
   interface: AdventureMode(mkMode 深接口: init/cleanup/update/onKey/
     onMouse/hud/touch) · AdventureMode.adv — 接线挂点与单测触达面(61 键,
      G3 基座同步合并后语法层实数 2026-11-16: T2b 后 54 键 + T-NPC-13 两挂点
      advTownPatrolTick/advTownPatrolApply + T-FOR-05 巢位接线五缝
      advApplyMapRow/advSeedMapMobs/advSpawnNest/advNestTick/advNestTierAt;
     状态账本/存档 seam·getSaveView 只读快照/布置缝/交互链入口/丢弃与扩容
     执行器(advDropSlot/advTryExpandBag/advReclaimThrown, 2026-10);
     adventure-core 的常量表与纯函数不再转发——测试侧 core 直调) ·
     advEdgeSkyTick(〔边界转正·T7〕边界天/雾渐变编排: 混合色走 setSkyBase
     缝+雾距直写, home 图专属, 锚点纯函数在 adventure-core.advEdgeSkyAt) ·
      advEdgeTick(〔世界边界·T8〕边缘传送触发+近前引导装配: home 图专属,
      触发线/引导区/开放判据纯函数在 adventure-core(advEdgeTransitDirAt/
      advEdgeHintAt/advEdgeOpenDir), 方向映射在 adventure-maps-core
      (ADV_EDGE_DIR_MAP); 白闪变体挂 #portalVeil.edge(css)) ·
      advTownReturnTick(T-SEAM-03 镇侧回程触发线装配: town 维度专属,
      z≥132 带式白闪回 home, 线值常量 ADV_TOWN_RETURN_Z; 几何=
      town-map-design §6.3.5, east 来向锚在 adventure-maps-core
      ADV_HOME_EDGE_GATES) ·
      advTownInteractBoot(T-SEAM-04 镇内交互宿主建机: 进镇建 mkTownTargets
      机器/离镇弃机, 每次进场新机不串轮, core 只消费不复制) ·
      advTownTargets(壳层镇内交互机运行态, 经 advTownState 挂点透出;
      与模式壳 town.js 旧接线两宿主变量空间互不触碰) ·
      advTownAnchorTick(T-NPC-12 锚点动态化消费机: 逐锚 anchorOf 取数
      比对 prev 账本, 到站跳变且聚焦时重发 targetFocus 同形状事件——
      零协议增项; prev 账本随建机建/随离镇弃机清, legById 生产供数=
      T-NPC-13 巡逻推进者) ·
      advTownPatrolTick(T-NPC-13 巡逻推进者消费机: 逐巡逻行 step 写赢+
      产 legById「HUD 下一站」映射) ·
      advTownPatrolApply(T-NPC-13 位姿/走摆施加机: 恒写 root.x/z/yaw+
      快照同步, 仅 moving 帧写四肢, 停驻帧让位 idle)
   依赖(均经全局名, 调用期解析): adventure-core 的常量表与政策纯函数 ·
      adventure-spawn-core 的 advRingSpot(巢穴首刷环带掷点, 候选 2 改调,
       index.html 加载序在 adventure-core 之前) ·
      adventure-maps-core 的 ADV_MAPS/advMapArrive/advMapArriveAt/
       advMapUnlocked/advGateHoldStep(地图行数据与地图门政策, index.html
      加载序: adventure-core → adventure-maps-core → 本文件) ·
     backpack.js 的 Backpack · config.js 的 BLOCKS/PLAYER/B_* 常量 ·
     voxel.js 的 getBlock/blockKey/raycastVoxel/collidesAtPlayer ·
     world.js 的 loadScene/editBlock · items-core 的 ITEMS/isTool/toolOf/durOf ·
     item-use-registry 的 itemUses(使用动作注册表, 加载序在 items-core 后) ·
     inventory-core 的 add/count/remove/moveSlot/take/damageTool/serialize · craft-core 的
     breakTime/fuelUnits · drops.js 的 rollBlockDrop/rollDrops(纯)/
     spawn/update/onCollect/clear · mobs.js 的 spawn/hit/onDeath/update/
     render/steer/move/gait/debrisColor/clear(退出清场) · combat-core.js
     的 CombatCore(节拍/弹道/盒判定) · effects.js 的 sfx/Fx(boom/arc/
     pop/debrisBurst 爆炸·引信·仪式观感) · input.js 的 Input.holdPt(触屏
     长按屏幕点, 进度环跟手) · mode-kit.js 的 mkMode/mkHotbar/mkCraftPanel/mkFurnacePanel/
     mkChestPanel(大宝箱)与 CombatKit 玩家战斗件套(mkFighter/mkHurtAlarm/
     mkMelee/mkArrows/mkHpBar 头顶血条, C6-T3) · sync.js 的 SyncDB.slot ·
     world-journal-core.js 的 mkWorldJournal/fluidCell(世界改动日志: edits 账本/脏标/
     5s 节流/关页兜底/流体格双通道重放收编深模块, 建造同款互锁) · speech.js 的
     SpeechKit · avatar.js 的 Avatar(setItem/swing/flash) · icons 的 drawArt 与
     button-icons 的 BTN_PIX.flame(炉口火焰贴图)与 btnImg(时段图标, 两者加载序
     在本文件之后, 运行期才取——F2/昼夜 D1) · world.js 的 dayTime/dayCycleOn/
     applyDaylight 与 daylight-core 的 Daylight(昼夜, 跨文件可写绑定) ·
     town-npc-behavior-core 的 townPatrolState/townPatrolStep/townPatrolPose/
     townPatrolLegById(T-NPC-13 巡逻纯核心, 加载序 anchor-core 后、本文件前)
   可测性: THREE/DOM 惰性创建(头顶血条/箭矢网格/进度环/炉口火焰), Node 测试可
     安全加载(test/adventure-mode.test.js, 真引擎件经 vm 装载)
   ============================================================ */

/* ---------- 模式状态账本(常量表与政策纯函数在 adventure-core.js) ---------- */
/* 当前地图行(冒险地图 T2 池参数化): 巢穴池/夜怪池的读取权威——壳层一切池
   消费经此行, 不再直读 ADV_NESTS/ADV_NIGHT 常量; 缺省 home 行与常量同一
   引用, home 池行为逐字节不变(本票红线)。ADV_MAPS 各行以替换语义自带
   nests/nightPool, advSetMap 在此换装(行内容见 js/adventure-maps-core.js) */
let advMapRow = ADV_HOME_ROW;
let advMap = 'home'; /* 当前主世界图(advSetMap 唯一入口; nether 期间保持最后主世界图) */
const ADV_SCENE_KEYS = ADV_MAPS.map((r) => r.id).concat(ADV_DIMS.map((r) => r.id)); /* 分桶键全集(两注册表
    派生: 地图行 ADV_MAPS + 维度行 ADV_DIMS, den-nest D8——新维度自动跟随零手抄) */
const ADV_WATER_ALL_DEFAULT = [BLOCKS[B_WATER].all[0], BLOCKS[B_WATER].all[1],
  BLOCKS[B_WATER].all[2]]; /* 水色缺省(cleanup 复位, 不渗其他模式; 逐元素抄=宿主域数组) */
const ADV = {ground: ADV_GROUND, spawn: ADV_SPAWN, hut: ADV_HUT, lake: ADV_LAKE,
  pits: ADV_PITS, cave: ADV_CAVE, nests: advMapRow.nests,
  player: {hp: 30, maxHp: 30, /* 饥饿三值活账本(T-H03, spec §3.1): init 灌账对齐(档三键
    在位则随档; 无档/老档缺键 20/5/0)——写面唯一在下方饥饿装配段, 双写镜像同 hp 惯例 */
    hunger: 20, sat: 5, exh: 0},
  quest: {step: 0, counts: {}}, panelOpen: false,
  chestOpen: false, killCount: 0, homeCd: -1e9};

/* ---------- 会话复位注册表(子系统自注册, camp-kit onStop「退出收口权」同形) ----------
   「新会话归零」知识的唯一登记处: 各子系统段把复位件 push 进来, init 与 cleanup
   两口各跑一遍——新增子系统只登记一处, 复位知识随子系统段落走(此前同一批复位行
   在 init/cleanup 两处手抄, 已发生值域漂移: advTouchUseOn 声明 'boot' 域、init
   复位却写 false)。纪律: 只收「会话级运行时状态归零」; init 独有的首查预置
   (advQuestT/advBagT/advWarnLow/advPickT 等)与 cleanup 独有的观感拆卸(面板 DOM/
   血条/监听)不进表; 依赖读档/场景顺序的复位留在原位; advSceneLeave 是场景级
   清单(切图/切界要保住 advDim 等会话态), 不跑本表、只共用子系统件(advTntReset)。
   残余审计(卡3, 2026-11-07): 其余顶层状态皆有主——init 换装(advChest/advWorn/
   advLivestockAll/advOreRegen/advUnlockedSeen/advDenDaily)、advNightReset 对齐
   (advNightT/advWasNight/advDawnLit)、时间戳/按住类自愈(ADV.homeCd 时间戳节流/
   advClockDragging window pointerup/advMouseHeld onHold(false))、设计性不复位
   (advStoneGifted 全会话一次零惩罚); ADV.swingCd 死字段已移除(真冷却在
   advMelee kit, reset 口径), 钟盘全局拖拽监听随 cleanup 摘除(堆积修复)。 */
const advSessionResets = [];
function advRunSessionResets() {
  for (const fn of advSessionResets) fn();
}

/* 死亡救护话术轮换计数(S-9): 会话内按序轮换(盖上组 ①②③① / 揭幕组
    ①②①②), init/cleanup 随注册表归零——新会话从 ① 重来。两组共享
    一个计数器, 各按表长取模(表长有专测钉: 3/2) */
let advRescueSayN = 0;
advSessionResets.push(() => {
  advRescueSayN = 0;
});
function advRescueSayNext() {/* 取本轮死亡的两拍话术: 盖上句(T0 拍)与揭幕句
    (到家帧)同序号取模, 取完计数 +1; 返回 {arrive, home} 两条 */
  const say = {arrive: ADV_RESCUE_SAY.arrive[advRescueSayN % 3],
    home: ADV_RESCUE_SAY.home[advRescueSayN % 2]};
  advRescueSayN += 1;
  return say;
}

/* ---------- 世界/任务两份存档(D12): mkSaveSlot 语义, SyncDB 槽创建即注册回填 ----------
    全局唯一背包存档不在此开键——经背包壳 js/backpack.js 唯一持有
    (ADR 0002: 专注训练营等未来消费方同走该壳, 不得自开键) */
const ADV_WORLD_KEY = 'adventure_world_save';
const ADV_QUEST_KEY = 'adventure_quest_save';
function advSceneEditsDecode(sv) {/* 档 → 桶账本(T6 分桶泛化, 三档型全兼容, 全函数式
    不抛错): 新形状 edits={home:[…],desert:[…],…} 按键收养(Map/数组皆可);
    一代老档(裸 edits 数组)全归 home 桶; 二代老档(顶层 netherEdits)迁入 nether
    桶——对已归一化的桶对象幂等(重进/坏档兜底再走一遍结果不变) */
  const out = {};
  for (const k of ADV_SCENE_KEYS) out[k] = new Map();
  const e = sv && sv.edits;
  if (Array.isArray(e)) {
    out.home = new Map(e); /* 一代老档: 两界合并前的裸 edits 恒属于 home */
  } else if (e && typeof e === 'object') {
    for (const k of ADV_SCENE_KEYS) {
      const v = e[k];
      if (v instanceof Map) out[k] = v;
      else if (Array.isArray(v)) out[k] = new Map(v);
    }
  }
  const ne = sv && sv.netherEdits;
  if (!(e && typeof e === 'object' && !Array.isArray(e) && e.nether != null)) {
    if (ne instanceof Map) out.nether = ne; /* 二代老档: 顶层 netherEdits 迁入 nether 桶 */
    else if (Array.isArray(ne)) out.nether = new Map(ne);
  }
  return out;
}
function advSceneEditsEncode(b) {/* 桶账本 → 档(五桶恒写全: 形状确定, 空桶写空数组) */
  const out = {};
  for (const k of ADV_SCENE_KEYS) out[k] = [...b[k].entries()];
  return out;
}
function advLivestockDecode(v) {/* 牧场账按图归一(档形 v3): 五桶各经
    advLivestockNormBucket 收敛历代档形(v3 {dead,bred,sheared} / v2 {dead,bred} /
    二代索引数组 / 老单账 {dead:[..]}→home 桶); 拷贝入账(档文本与运行账不共享引用) */
  const out = {};
  for (const k of ADV_SCENE_KEYS) out[k] = advLivestockNormBucket(v && v[k]);
  if (v && Array.isArray(v.dead)) {/* 老单账优先(两形状并存时; 三栏形状恒完整——缺 sheared 是残缺桶) */
    out.home = {dead: v.dead.slice(), bred: [], sheared: {}};
  }
  return out;
}
function advOreRegenDecode(v) {/* 矿位开采账归一(生态恢复 C 通道): 只收 {<场景>:x,y,z: 日期串},
   异形键值整条丢弃(坏档兜底空账) */
  const out = {};
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    for (const k in v) {
      if (typeof v[k] === 'string' && advOreParseKey(k)) out[k] = v[k];
    }
  }
  return out;
}
function advPumpkinRegenDecode(v) {/* 南瓜采集账归一(mob-crafting T2): 只收 {'0'..'2': 采集时
    dayTime}(游戏日时钟域 0..TICKS), 异形键值整条丢弃(坏档兜底空账) */
  const out = {};
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const n = advPumpkinSpots().length;
    for (const k in v) {
      if (/^\d+$/.test(k) && +k < n && Number.isInteger(v[k]) &&
        v[k] >= 0 && v[k] < DAYLIGHT.TICKS) out[k] = v[k];
    }
  }
  return out;
}
function advDenDailyDecode(v) {/* 每日副本态归一(D20): 只收 {day 'Y-M-D', wave ≥1 整数,
   chestDone 布尔, deadGuards 整数数组}, 异形整条丢弃 null(老档/坏档=首进全新) */
  if (!v || typeof v !== 'object' || typeof v.day !== 'string' ||
      typeof v.wave !== 'number' || !(v.wave >= 1) ||
      typeof v.chestDone !== 'boolean' || !Array.isArray(v.deadGuards)) return null;
  return {day: v.day, wave: v.wave, chestDone: v.chestDone,
    deadGuards: v.deadGuards.filter((i) => Number.isInteger(i))};
}
function advDenPosDecode(v) {/* 副本落点快照归一(D23): 只收 {x,y,z[,yaw]} 数值,
   异形整条丢弃 null(无快照=重进不回副本, 照旧主世界出生) */
  if (!v || typeof v !== 'object') return null;
  const num = (n) => typeof n === 'number' && isFinite(n);
  return (num(v.x) && num(v.y) && num(v.z)) ?
    {x: v.x, y: v.y, z: v.z, yaw: num(v.yaw) ? v.yaw : 0} : null;
}
function advDenMobsDecode(v) {/* 副本活怪快照归一(D23): 条目只收 {t 怪种, x/y/z/hp/mhp
   数值, gi/wv 整数, spd/dmg/hx/hz 数值可空}, 异形条目整条丢弃; 怪种不在谱系
   (跨版本坏档)整条丢弃——回放侧零守卫。Node 测试夹具不挂谱系表时放行(测试
   注入合法怪种, 防线只在浏览器真环境收口) */
  if (!Array.isArray(v)) return [];
  const num = (n) => typeof n === 'number' && isFinite(n);
  const types = (typeof MOB_TYPES !== 'undefined') ? MOB_TYPES : null;
  const out = [];
  for (const e of v) {
    if (!e || typeof e !== 'object' || typeof e.t !== 'string' ||
        (types && !types[e.t]) ||
        !num(e.x) || !num(e.y) || !num(e.z) || !num(e.hp) || !num(e.mhp)) continue;
    out.push({t: e.t, x: e.x, y: e.y, z: e.z,
      hp: Math.max(1, e.hp), mhp: Math.max(1, e.mhp),
      gi: Number.isInteger(e.gi) ? e.gi : null,
      wv: Number.isInteger(e.wv) ? e.wv : null,
      spd: num(e.spd) ? e.spd : null, dmg: num(e.dmg) ? e.dmg : null,
      hx: num(e.hx) ? e.hx : null, hz: num(e.hz) ? e.hz : null});
  }
  return out;
}
const advWorldSlot = SyncDB.slot(ADV_WORLD_KEY, {
  /* v3(存档迁移 A, ADR 0026 布局记录驱动; 门号段步沿革 v2, 2026-10-28 5708c24):
     熄门 B_PORTAL_DIM 占 63 把门段从 63~67 推到 64~68, 间隙档的旧 id = 关门读作
     熄门(solid:false 能穿透)/开门读作门上半(实心挡路)。migrate 链只留门号段步
     (from === 1, 门号段步只在 1→2): advDoorIdsMigrate 检 63 铁证即整体 +1(判据
     与局限见 adventure-core 同名段); 原 from ≥1 在 v3 下会让 2→3 步重跑门号段
     全账扫描, 故收紧。布局对账在 decode: SaveMigration.adv 每次读档按档内布局
     记录对账平移(版本号只是「带布局记录」的格式代标, 幂等由记录保证); from 0
     无操作——v0 档早于门与玻璃板, 天然无门 id */
  version: 3,
  migrate: (s, from) => (from === 1 ? advDoorIdsMigrate(s) : s),
  /* map: 当前主世界图键(老档缺省 home; nether 期间保持最后主世界图——维度不进档 D9,
     重进 pos=null → 该图回程门出生); pos(含 yaw)/hp: 玩家状态随世界档(仅主世界图随
     当前图存); furnaces: 每炉独立炉态(F1 拍板①, 炉键带图/界前缀); livestock: 牧场账
     **按图分桶**(档形 v3: {dead 死畜索引, bred 繁育账, sheared 初始畜剪毛账},
     初始清单可推导);
     oreRegen: 矿位开采账(生态恢复, '<场景>:x,y,z'→'Y-M-D', 跨天回填); dayTime: 昼夜全局单钟 */
  /* v3(2026-10-28 剪羊毛): livestock 桶增剪毛账 sheared({初始畜索引: 剪毛时刻
     dayTime}; 繁育畜剪毛时刻挂 bred 条目上)——跨天长回判据的持久化半边 */
  defaults: {edits: [], map: 'home', pos: null, hp: null,
    hunger: null, sat: null, exh: null, /* 饥饿三值(T-H03, spec §6): null=无档/老档缺键,
       init 灌账兜底 20/5/0(hp:null 先例同款「两条路径都成立」纪律); 节拍累加器不进档 */
    furnaces: [], campfires: [],
    den: null, /* 每日副本态(D20): {day 'Y-M-D', wave, chestDone, deadGuards 守卫表序} */
    denMobs: [], /* 副本活怪快照(D23): [{t,x,y,z,hp,mhp,gi?,wv?,spd?,dmg?,hx?,hz?}]——
       关页续局的怪半边(在副本内落盘时刷新, 出副本/跨窗清空) */
    denPos: null, /* 副本落点快照(D23): {x,y,z,yaw}|null——关页续局的人半边;
       pos 字段判据不动(维度不进档), 副本位置走副本专属字段 */
    armor: null, /* 穿戴档(装备 T5): null=老档/无档(decode wornNormalize → 空穿) */
    livestock: ADV_SCENE_KEYS.reduce((o, k) => {/* 桶集注册表派生(加维度零手抄) */
      o[k] = {dead: [], bred: [], sheared: {}};
      return o;
    }, {}),
    oreRegen: {}, pumpkinRegen: {},
    golems: ADV_SCENE_KEYS.reduce((o, k) => (o[k] = [], o), {}), /* golems 桶(D6 拍板 P3):
      {图键: [{x, z, hp}]} 召唤入桶/死亡出桶/修理更 hp——存活跨档, 死亡销账 */
    dayTime: 0},
  /* livestock defaults 桶集从 ADV_SCENE_KEYS 派生: 无档路径 clone(defaults) 不经 decode
     (save-slot load 语义), 半形状 defaults 会让播种读 undefined 桶——
     形状必须两条路径都成立; golems 桶同款两条路径纪律 */
  encode: (st) => ({edits: advSceneEditsEncode(st.edits),
    map: st.map,
    pos: st.pos || null,
    hp: (typeof st.hp === 'number') ? st.hp : null,
    /* 饥饿三值入档(T-H03/D12): typeof 三问 hp 键同式; hunger 整数取整、sat/exh 千分位
       量化(HungerCore.norm 钳域+量化一口收口); 节拍累加器不进档(spec §5.4) */
    hunger: (typeof st.hunger === 'number') ? HungerCore.norm(st.hunger, 0, HUNGER.max, 1) : null,
    sat: (typeof st.sat === 'number') ? HungerCore.norm(st.sat, 0, HUNGER.max, 0.001) : null,
    exh: (typeof st.exh === 'number') ? HungerCore.norm(st.exh, 0, HUNGER.exhMax, 0.001) : null,
    furnaces: advFurnaceClean(st.furnaces), /* 空炉条目清扫(存档防膨胀) */
    campfires: advCampfiresClean(st.campfires), /* 燃烧态台账档键(T-C5, §3.8
       furnaces 同款形状 [[posKey,{left}]]; ≤0 残账清扫; 只记燃烧态——熄灭态
       状态全在方块 id, edits 账本天然重放零侧账, §6 红线 7) */
    den: st.den || null, /* 每日副本态(D20) */
    denMobs: Array.isArray(st.denMobs) ? st.denMobs : [], /* 副本活怪快照(D23) */
    denPos: st.denPos || null, /* 副本落点快照(D23) */
    armor: st.armor || null, /* 穿戴档直取(装备 T5: worn 归一形状, decode 侧归一兜底) */
    livestock: st.livestock || {},
    oreRegen: st.oreRegen || {},
    pumpkinRegen: st.pumpkinRegen || {},
    golems: st.golems || {},
    dayTime: (typeof st.dayTime === 'number') ? st.dayTime : 0,
    /* 布局记录(ADR 0026): encode 侧写档唯一出口; 不进 defaults——记录是动态
       字段, 史前档经 defaults 补缺后 layout 仍是 undefined, 正好读作史前 */
    layout: SaveMigration.stamp({w: WORLD_W, d: WORLD_D})}),
  decode: (sv) => {
    /* v3 读档先对账(布局记录驱动, ADR 0026): SaveMigration.adv
       平移后统一读产物 s——漏读 s 直读 sv 即漏迁该键; 对账住槽 schema 不上提
       (体验馆 dev store 内存档会被二次平移) */
    const s = SaveMigration.adv(sv, {w: WORLD_W, d: WORLD_D});
    /* 饥饿三值归一(T-H03, spec §6): 钳域+量化(hunger 取整 [0,20]; exh [0,exhMax];
       sat 千分位且钳 ≤hunger——上限不变式读档三处钳之一, spec §9-6);
       老档缺键回落 20/5/0(儿童零惩罚兜底, hp:null/armor:null 先例同款);
       hunger 三键非坐标键——迁移层全键透传只平移坐标键, 经 s 直读不漏迁 */
    const advHg = (typeof s.hunger === 'number') ?
      HungerCore.norm(s.hunger, 0, HUNGER.max, 1) : HUNGER.initHunger;
    return {edits: advSceneEditsDecode(s), /* 桶归一(三档型兼容, 幂等) */
      map: ADV_MAPS.some((r) => r.id === s.map) ? s.map : 'home',
      /* 坏键兜底 home(map 键权威=ADV_MAPS 行, 维度键不在此域——dimension-registry) */
      pos: s.pos || null,
      hp: (typeof s.hp === 'number') ? s.hp : null,
      hunger: advHg,
      sat: (typeof s.sat === 'number') ?
        Math.min(HungerCore.norm(s.sat, 0, HUNGER.max, 0.001), advHg) : HUNGER.initSat,
      exh: (typeof s.exh === 'number') ?
        HungerCore.norm(s.exh, 0, HUNGER.exhMax, 0.001) : HUNGER.initExh,
      furnaces: new Map((s.furnaces || []).filter((e) => advFurnaceValid(e && e[1]))), /* 非法炉态整条拒收 */
      campfires: advCampfiresDecode(s.campfires), /* 台账档键解码(T-C5, §3.8):
         [[posKey,{left}]] → Map(posKey→{x,y,z,left}); 非法条目整条拒收不抛,
         旧档缺键 undefined → 空 Map 零迁移 */
      den: advDenDailyDecode(s.den), /* 每日副本态归一(老档/坏档 null=首进全新, D20) */
      denMobs: advDenMobsDecode(s.denMobs), /* 副本活怪快照归一(D23; 老档缺键=空) */
      denPos: advDenPosDecode(s.denPos), /* 副本落点快照归一(D23; 老档缺键=null) */
      armor: wornNormalize(s.armor), /* 穿戴档归一(装备 T5 §7: 老档缺键→空穿, 坏件逐条丢弃, 幂等) */
      livestock: advLivestockDecode(s.livestock), /* 按图分桶归一(三代档形收敛) */
      oreRegen: advOreRegenDecode(s.oreRegen), /* 矿位开采账归一(缺省 {}) */
      pumpkinRegen: advPumpkinRegenDecode(s.pumpkinRegen), /* 南瓜采集账归一(mob-crafting T2, 缺省 {}) */
      golems: advGolemsLoad(s.golems), /* golems 桶归一+键集补全(D6: 异形条目丢弃, 缺省全空桶) */
      dayTime: (typeof s.dayTime === 'number' && s.dayTime >= 0 &&
        s.dayTime < DAYLIGHT.TICKS) ? s.dayTime : 0, /* 越界/坏档兜底清晨 */
    };
  },
});
/* T15 任务进度: mkSaveSlot defaults 只补缺失字段——老档 {step:N} 自动补空 counts */
const advQuestSlot = SyncDB.slot(ADV_QUEST_KEY, {defaults: {step: 0, counts: {}}});
/* 引导链 v2 大宝箱: 全局共享账户(所有放置的箱子同一份存储; 挖掉箱子内容
   保留在账户里, 零损失)——defaults 只补缺失字段, init 归一化成满长槽数组。
   两轨容量(ADR 0007): 存档 size 字段=材料阶梯基础格 base; 总容量 size =
   base + ADV_CHEST_PER×现存箱子数(chests 由世界账本现算, 不落盘) */
const ADV_CHEST_KEY = 'adventure_chest_save';
const advChestSlot = SyncDB.slot(ADV_CHEST_KEY, {defaults: {size: ADV_CHEST_START, slots: []}});
let advChest = {size: ADV_CHEST_START, base: ADV_CHEST_START, chests: 0, slots: []}; /* 账户本体(init 换装) */

/* ---------- 下界相位·地图态与按图分桶 edits 账本(D8 泛化, 票据 T6) ----------
     切图/切界 = advStore.journal.edits 换装当前桶(build 模式 buildEdits[id] 同款缝):
     journal 的 mark()/flush() 动态查 J.edits, 记账/重放/落盘全自动跟桶。
     桶键 = 四张主世界图 + nether(两界机制的 netherEdits 桶并入同一封套);
     各桶在 init 里从档收养(老档两代自动迁移, 见 advSceneEditsDecode);
     pos 仅主世界图随当前图存, nether 期间存 null(D9: 维度不进档) */
let advDim = 'overworld'; /* 当前维度(切界唯一入口 advSetDim; nether 期间 advMap 不动) */
let advPortalCd = 0; /* 传送冷却秒(ADV_PORTAL.cd): 落地空眩晕, 两界门都不触发 */
let advExitSpot = null; /* 回上界落点(进门时刻 advPortalExit 的记录, 最后进入者优先 D6) */
/* 维度相位会话复位(注册表): 重进恒主世界(维度不进档), 冷却/回程点随会话归零 */
advSessionResets.push(() => {
  advDim = 'overworld';
  advPortalCd = 0;
  advExitSpot = null;
});
/* 城镇翻新 TIDEA-12/13(镇内安静模式): 冒险壳战斗 chrome 的镇内显隐门控。
   event-driven 纪律: 挂点只在维度切换三个时点各跑一次(init 复位对齐/
   advSetDim 换维/模式 cleanup 退场), 从 advDim 派生 body class, 不做每帧
   轮询; 显隐本体收在 css/style.css(body.adv-dim-town …)——镇内隐准星/
   hotbar 淡档, 镇外选择器不命中=像素零变化。会话开合档(town-dialog-open)
   由 town-ui.js dialogEvent 增减, 与本门控正交; 离镇兜底摘会话档(开面板
   直接走回程线的极端序也回到干净态)。 */
function advSyncTownChrome() {
  const town = advDimRow(advDim) === ADV_TOWN_DIM_ROW; /* 行身份比对(T-SEAM-04 先例口径):
      零 town 字面特判——「三条全局判据零新分支」守门红线, 维度政策住 ADV_DIMS 行 */
  if (typeof document === 'undefined' || !document.body) return; /* Node 单测无 DOM */
  document.body.classList.toggle('adv-dim-town', town);
  if (!town) document.body.classList.remove('town-dialog-open');
}
const advSceneEdits = {}; /* 桶账本(advSceneEditsDecode 归一化形状; init 装桶) */
for (const k of ADV_SCENE_KEYS) advSceneEdits[k] = new Map();
function advSceneKey() {/* 当前场景键(地图 id | 'nether' | 'den')——换桶/炉键/火焰门禁的单一口径 */
  return advDim === 'overworld' ? advMap : advDim;
}

/* 世界改动日志(WorldJournal, js/world-journal-core.js): edits 账本/脏标/5s 节流/
   关页兜底/双通道重放五件事收编深模块(两模式互锁); 探险适配器只出档形政策——
   payload 键随读随装(两界桶各归各键), 背包+任务档在主档之后联写; 全量落盘时机
   (节流/退出兜底/死亡·回家·睡醒即时)由 journal 的 flush/tick/pageHide 统一驱动 */
const advJournal = mkWorldJournal(advWorldSlot, {
  /* R5 界谓词: 合法旧档平移后不可能越界(越界只来自异常档)——拒绝并留痕
     即「失败不丢档」的写面防线 */
  inBounds: (x, y, z) => x >= 0 && x < WORLD_W && y >= 0 && y < WORLD_H && z >= 0 && z < WORLD_D,
  payload: () => {/* 桶账本整封装套(不变式: advStore.journal.edits === advSceneEdits[当前键],
      由 init/advSetMap/advSetDim/cleanup 四处换装维持)——mark/flush 记的账
      自动落在当前桶里, 各图互不串档(T6 分桶红线)。
      D23: 在副本内落盘顺手刷新活怪/落点快照(5s 节流粒度+pagehide 关页末拍)
      ——不在副本不动快照(出副本/跨窗已清): 关页时人停在哪, 重进就在哪 */
    if (advDim === 'den') {
      advDenMobsSave = advDenMobsSnapshot();
      advDenPosSave = {x: pos.x, y: pos.y, z: pos.z, yaw};
    }
    return {
      edits: advSceneEdits,
      map: advMap, /* 当前主世界图键(nether/den 期间保持最后主世界图) */
      pos: advDim !== 'overworld' ? null : {x: pos.x, y: pos.y, z: pos.z, yaw},
      /* 维度不进档(nether D9+den D8 单点判据, dimension-registry §2); 副本关页
        续局走 denPos/denMobs 副本专属字段(D23), pos 判据本身不动 */
      hp: ADV.player.hp, /* 饥饿三值活引用直取(T-H03, spec §6): encode 侧量化钳域 */
      hunger: ADV.player.hunger, sat: ADV.player.sat, exh: ADV.player.exh,
      furnaces: advFurnaces, campfires: advCampfires.map,
      livestock: advLivestockAll, oreRegen: advOreRegen,
      pumpkinRegen: advPumpkinRegen, dayTime,
      golems: advGolemsAll, /* golems 桶随世界档(mob-crafting D6: 存活跨档——漏此键
        桶只在内存, 重进全丢; slot encode/decode 与本 payload 两处都要在) */
      armor: advWorn, /* 穿戴档(装备 T5): worn 归一形状, init 侧 wornNormalize 兜底老档缺键 */
      den: advDenDaily, /* 每日副本态(D20/D23 两日窗口): 续局/重置的持久半边 */
      denMobs: advDenMobsSave, /* 副本活怪快照(D23): 关页续局的怪半边 */
      denPos: advDenPosSave}; /* 副本落点快照(D23): 关页续局的人半边 */
  },
  onFlush: () => {/* 伴随联写经存档 store 缝: U3 换装 dev store 后三档联写自动跟丢弃语义 */
    advStore.saveBag(); /* 背包存档经背包壳(ADR 0002), 形状与时机不变 */
    advStore.saveQuest(ADV.quest); /* T15: 任务进度随 5s 节流一起落盘(步进时另有即时落盘) */
  },
});
let advLivestockAll = ADV_SCENE_KEYS.reduce((o, k) => {/* 牧场账按图/维度分桶(档形 v3; init 从世界档换装; 桶集注册表派生零手抄) */
  o[k] = {dead: [], bred: [], sheared: {}};
  return o;
}, {});
/* 牧场账按图分桶(档形 v3; init 从世界档换装): dead=初始死畜索引(只增不减,
    初始清单可推导); bred=繁育账 [{k: 怪物键, b: 出生日'Y-M-D', sheared?: 剪毛
    时刻}](死亡=除名); sheared=初始畜剪毛账 {索引: 剪毛时刻 dayTime}(长回=销账);
    游荡位置不存档, 重进回群位锚点 */
let advOreRegen = {}; /* 矿位开采账(生态恢复 C 通道): '<场景>:x,y,z'→'Y-M-D' 开采日,
    跨天回填(拍板②); init 从世界档换装, 回填/销账即 touch */
let advPumpkinRegen = {}; /* 南瓜采集账(mob-crafting T2): '<点位索引>'→采集时 dayTime,
    游戏日一茬(羊毛长回同款时钟): 回填判据=账值>当前 dayTime(跨过午夜回绕沿),
    账值即完整状态(无会话计数); init 从世界档换装 */
function advGolemsLoad(v) {/* golems 桶换装缝(壳侧): core 归一(advGolemsNorm) + 键集补全
   ——ADV_SCENE_KEYS 权威在本文件(L82), Node require 域装载 core 时它未到场,
   core 侧键白名单循环是空集; 本缝保证两路径(无档 defaults/有档 decode)桶键恒全 */
  const out = advGolemsNorm(v);
  for (const k of ADV_SCENE_KEYS) if (!Array.isArray(out[k])) out[k] = [];
  return out;
}
let advGolemsAll = advGolemsLoad(null); /* golems 桶(mob-crafting D6 拍板 P3): {图键:
    [{x, z, hp}]}——召唤入桶/死亡出桶/修理更 hp, 存活跨档; init 从世界档换装,
    变更即 touch */
const advTreeRegen = new Map(); /* 凋零树位恢复计时 "x,y,z"→{x,y,z,left}; 计时不落盘,
    重进经 advRescanTreeRegen 重建(树苗同惯例; 仅 home 图——树位清单是 home 常量派生) */
/* 站点坐标缓存(T13): "x,y,z"→{x,y,z,id}——B_CRAFT/B_FURNACE 只可能来自玩家
   放置(edits 全量差异), 重进由 advRescanStations 重放收集, 增删经 advMarkEdit
   顺路维护——advStationOk 只查缓存, 不每帧扫全图 */
const advStations = new Map();

function advMarkEdit(x, y, z, id) {/* T12 挖掘/放置在 editBlock 后调此记账(build 同款); T13 顺路维护站点缓存 */
  const k = blockKey(x, y, z);
  const prev = advStations.get(k);
  const pv = advStore.journal.edits.get(k); /* 记账前旧账(ADR 0007 箱子增删判据) */
  advStore.mark(k, id); /* 记账+置脏(世界改动日志, 经存档 store 缝); 站点缓存/挖炉退包是探险私事, 留在本函数 */
  if (id === B_CRAFT || id === B_FURNACE) advStations.set(k, {x, y, z, id});
  else advStations.delete(k); /* 挖除/覆盖皆注销(爆炸掀掉站点同样走此 seam) */
  /* F1: 炉子消失(挖/TNT/覆盖) → 炉内三笔退包; 炉态键带界前缀(D14) */
  if (prev && prev.id === B_FURNACE && id !== B_FURNACE) advFurnace.drop(advFurnKey(x, y, z));
  /* 篝火破坏钩(T-C1): 台账即 presence Map——不读世界值, 未知格 drop 零炸零副作用
     (挖除/TNT/覆盖/燃尽收尾同走此 seam; 放置格也过此缝, drop 幂等) */
  advCampfires.drop(x, y, z);
  advCampfireFx.dig(x, y, z); /* 篝火特效挖掘=摘(T-C9 §5.1: 即刻摘零过渡零 pop; 幂等 presence 口径) */
  /* ADR 0007: 箱子进账/出账(放置/挖除/TNT 掀/覆盖同走此缝) → 容量随之重算;
     结构宝箱不在账本里, 天然不触发 */
  if ((id === B_CHEST) !== (pv === B_CHEST)) advChestResync();
  /* 召唤检测缝(mob-crafting D4): 放雕刻南瓜/剪普通南瓜两条路都汇此(活体编辑);
     重放走 setBlockRaw 不经本函数——老档重进不重复召唤(红线, 测试钉死) */
  if (id === B_CARVED_PUMPKIN) advGolemTrySummon(x, y, z);
}
function advMeshTouch(x, z) {/* setBlockRaw 直写后的网格收口(点亮仪式/自放门/树长成共用):
    setBlockRaw 只写 worldCells 不入脏队列——直写的门面/门体/树要等跨环或重进才被
    重网格,「看着门亮起来」当帧不成立(解锁后门仍是黑框的用户报告即此)。markDirty/
    flushDirty 是 world.js 的网格 seam, Node 桩缺席时静默跳过(ADV_B 守卫同款)。
    光场不追: 门面 glass 透光不衰减, 直写前后光值一致(自放门的黑曜石/发光岩光差
    是 nether 合并 D6 的既有口径, 观感可接受, 不在本修范围) */
  if (typeof markDirty === 'function') markDirty(x, z);
}
function advMeshFlush() {/* 批量 touch 后一次入队收口(markDirty→flushDirty, editBlock 同款) */
  if (typeof flushDirty === 'function') flushDirty();
}

/* ---------- 全局唯一背包(Backpack 壳, ADR 0002) + 快捷栏镜像(9 item 型槽, D10) ----------
    advInv 引用跨 load 稳定(面板闭包持同一引用), 换存档只原地换 slots 数组 */
const advBag = Backpack.mkBackpack();
const advInv = advBag.inv;
const advHbItems = []; /* 槽描述符: {item:id} + cnt/dur 访问器(refresh 实时重读) */
for (let i = 0; i < HOTBAR_SLOTS; i++) {
  advHbItems.push({
    item: '',
    cnt: () => (advInv.slots[i] ? advInv.slots[i].n : 0),
    dur: () => {
      const s = advInv.slots[i];
      const d = s ? durOf(s.id) : 0;
      return d > 0 ? (s.dur || 0) / d : 0; /* 可耗损物画耐久条(工具/D7 灯笼, 满耐久 durOf 单一权威) */
    },
  });
}
const advHb = ModeKit.mkHotbar({items: advHbItems, onPick: (i) => advHeldChanged(i)});

/* ============================================================
   存档 store 缝 (advStore) — 模式层·四份档的供给与持久化唯一面
   ------------------------------------------------------------
   世界档(journal)/任务档/大宝箱档/共享背包的槽供给与持久化语义收拢成
   一个可整体替换的缝(ADR 0005 票 U1): 壳内一切读档·落盘·置脏·节流·
   关页兜底触点只认本面, 不再直碰槽与背包实例——体验馆(U3)在 init 前
   把本缝换装成全内存 dev store(零键字面量·落盘丢弃), 冒险壳编排零改动。
   缺省装配 = 真档 adapter: SyncDB 三槽 + 背包壳实例 + 挂在世界档槽上的
   journal(journal 是范本缝: 内存槽喂进同一个 mkWorldJournal 工厂即得
   dev 版, 不为 journal 造第二实现; 槽创建留在上方顶层, SyncDB 键注册
   回填不动)。
   直调口径(journal 薄调用去留的登记): touch/flush/tick/pageHide/load/
   mark 语义已精确, 本缝以同名薄方法收录而非让触点散直调 advJournal——
   方法体在调用期读 advStore 字段, 换装后触点自动跟随; 账本机械面(edits
   遍历/换桶/replay)不是「何时落盘」的决策而是世界账本操作, 不包方法,
   触点直取 advStore.journal.X, 换装 journal 实例时同样动态跟随。
   interface: 供给 worldSlot/questSlot/chestSlot/bag/journal(U3 换装点;
     worldSlot 仅供给登记——默认 journal 在构造期闭包持有它, 换装世界档 =
     换 journal 实例, 不改字段) + 语义面 load/mark/touch/flush/tick/
     pageHide(世界档) · loadQuest/saveQuest · loadChest/saveChest ·
     loadBag/saveBag(三份伴生档)
   依赖(均经全局名, 调用期解析): 上方定义区四份供给(advWorldSlot/
     advQuestSlot/advChestSlot/advBag/advJournal) · advChest(账户本体,
     init 换装, saveChest 调用期读)
   可测性: 纯薄委托零新逻辑, 行为由 test/adventure-mode.test.js 既有
     断言守卫(U1 零改动); 顶层 let = 登记 U4 体验馆门面的跨文件换装/还原写
   ============================================================ */
const advStoreDefault = {/* 真档 adapter 缺省(U4 还原锚点): 名字即还原目标 */
  /* —— 槽供给(四份档; U3 dev store 换装点: 整体换本缝或换单字段皆可) —— */
  worldSlot: advWorldSlot, /* 世界档槽(真档: SyncDB 注册回填在创建期已定) */
  questSlot: advQuestSlot, /* 任务档槽 */
  chestSlot: advChestSlot, /* 大宝箱档槽 */
  bag: advBag, /* 共享背包实例(ADR 0002: 存档键唯一持有在背包壳) */
  journal: advJournal, /* 世界档记账(范本缝; 换装世界档 = 换整个实例, 见上) */
  /* —— 世界档持久化语义面(薄委托 journal, 调用期读 advStore.journal) —— */
  load() {
    return advStore.journal.load();
  },
  mark(k, v) {
    advStore.journal.mark(k, v);
  },
  touch() {
    advStore.journal.touch();
  },
  flush() {
    return advStore.journal.flush();
  },
  tick() {
    return advStore.journal.tick();
  },
  pageHide() {
    advStore.journal.pageHide();
  },
  /* —— 三份伴生档语义面(槽/背包藏在身后, 触点只见业务语义) —— */
  loadQuest() {
    return advStore.questSlot.load();
  },
  saveQuest(st) {
    advStore.questSlot.save(st);
  },
  loadChest() {
    return advStore.chestSlot.load();
  },
  /* 账户落盘: 存取/扩容是离散动作, 即做即存不等 5s 节流(原 advChestSave 口径)。
     显式只写存档形状 {size: base, slots}——运行态的 chests/size(总容量) 是
     世界账本派生值(ADR 0007), 不进档; slots 全长保存, 超容存量不丢 */
  saveChest() {
    advStore.chestSlot.save({size: advChest.base, slots: advChest.slots});
  },
  loadBag() {
    return advStore.bag.load();
  },
  saveBag() {
    advStore.bag.save();
  },
};
let advStore = advStoreDefault; /* 存档缝本体(U4 体验馆门面 init 前整体换装 dev store, cleanup 收尾还原) */

/* ============================================================
   政策缝 (advProfile) — 模式层·冒险壳政策点的唯一读取面
   ------------------------------------------------------------
   冒险壳统一(ADR 0005 票 U2, docs/adventure-shell-unification-design.md):
   体验馆未来要分叉的政策点收拢成一个可整体换装的 profile 对象,
   壳内一切政策读取只认本面(缺省 = 真档政策, 行为逐字等于现行值)——
   政策不再焊死在编排函数里。体验馆(U4)在 init 前换装 dev profile
   (篡改政策值), 冒险壳编排零改动; 顶层 let 登记跨文件换装写(advStore 同款)。
   媒体三通道(TTS/sfx/toast)经下方薄包装 advSpeak/advSfx/advToast 走本面:
   壳内直接调用点与 kit 装配 opts(say/speak/sfx)全部经包装, 缺省直通。
   每条缝的分叉方向与 U4 消费方(dev profile 政策值):
   · death 'home'|'inPlace'  死亡去向: 切图回出生点(现行) | 原地满血复活
     (体验馆 D5 拍板①: 清夜怪保调试现场, showroom 薄死亡同款)
   · sleepWakeSetsSpawn      睡醒设床边出生点(现行 MC 口径) | false=只跳清晨+
     清场两连(体验馆无死亡/回家政策)
   · nightLay(dt)            夜怪铺法: 环带节拍(现行, advNightLayRing) | 入夜上沿
     固定点位铺 N 只(体验馆 D5 拍板①; 清场两侧同源共用 advSweepNightMobs)
   · speak/sfx/toast         媒体降噪: 直通 SpeechKit/sfx/showToast(现行) | dev
     全静默 speak/sfx, toast 保留面自定
   · stationAlwaysOpen       合成站点 4 格门禁(现行) | 恒真(台级配方随处可摆)
   · hiddenRecipesOpen       隐藏配方锁(现行) | 全开(二期卡进馆可测)
   · leftoverDrops           满包余量掉地上拾回(现行零损失) | 静默丢弃(体验馆
     无存档, 掉落只是噪音; 合成 leftover/关面板退料/挖炉退料三处同口径)
   interface: advProfile(政策对象) · advSpeak/advSfx/advToast(媒体薄包装);
      缺省对象名单独命名 advProfileDefault = U4 体验馆门面的还原锚点
   依赖(均经全局名, 调用期解析): SpeechKit/sfx/showToast(媒体直通缺省) ·
     advNightLayRing(本文件下方昼夜 D5 段的环带铺法, 函数声明加载期即在场)
   可测性: 缺省政策 = 既有行为, 由 test/adventure-mode.test.js 既有断言守卫
     (U2 测试零改动); 换装行为由 U4 的 dev profile 落测
   ============================================================ */
const advProfileDefault = {
  death: 'home', /* 死亡去向: 'home'=切图回出生点(现行) · 'inPlace'=原地满血复活(U4 体验馆) */
  sleepWakeSetsSpawn: true, /* 睡醒沿设床边出生点+落位(现行) · false=只跳清晨+清场(U4 体验馆) */
  nightLay: advNightLayRing, /* 夜怪铺法(缺省=环带节拍) · U4 体验馆注入固定点位铺法 */
  speak: (t) => SpeechKit.speak(t), /* TTS 通道(缺省直通) · U4 dev 全静默 */
  sfx: (k) => sfx(k), /* 音效通道(缺省直通 effects 的 sfx) · U4 dev 全静默 */
  toast: (t) => showToast(t), /* toast 通道(缺省直通) · U4 dev 自定保留面 */
  stationAlwaysOpen: false, /* 合成站点门禁: false=走近 4 格(现行) · true=恒真(U4 体验馆) */
  hiddenRecipesOpen: false, /* 隐藏配方: false=锁(现行) · true=全开(U4 体验馆) */
  leftoverDrops: true, /* 满包余量: true=掉地上拾回(现行) · false=静默丢弃(U4 体验馆) */
  hunger: true, /* 饥饿系统总开关(T-H03, spec §3.8/§9-10 新行为锚点): true=探险照常运作 ·
     false=体验馆整段跳过(tick/入账/门控/HUD 全关, D10)——dev 换装在 showroom.js showroomProfile */
};
let advProfile = advProfileDefault; /* 政策缝本体(U4 体验馆门面 init 前整体换装 dev 政策值, cleanup 收尾还原) */
function advSpeak(text) {/* 媒体缝·TTS: 经 profile 取通道(缺省直通 SpeechKit.speak) */
  advProfile.speak(text);
}
function advSfx(kind) {/* 媒体缝·音效: 经 profile 取通道(缺省直通 effects 的 sfx) */
  advProfile.sfx(kind);
}
function advToast(text) {/* 媒体缝·toast: 经 profile 取通道(缺省直通 showToast) */
  advProfile.toast(text);
}

/* ============================================================
   饥饿装配 (advHungerTick 族) — 模式层·接线段
   ------------------------------------------------------------
   T-H03: 把 HungerCore(T-H01 应用层纯核心)与 voxel 引擎缝(T-H02)接进探险壳
   (行为权威 .scratch/hunger/spec.md §3.1–§3.5/§3.8, 装配清单 §5.4):
   ADV.player 扩 hunger/sat/exh 三值(活账本——每口 op 先拉账本进节拍器、结算后
   双写镜像回去, hp 双账本同款惯例; 注入/断言面=ADV.player 三键); update 每帧喂
   tick(引擎米表读即清→accrue→tick→意图结算), 暂停不喂 dt 即冻结(spec §9-5);
   回血/快速回血意图双账本写 HP(maxHp 钳), 饿伤意图走 advEnvHurt mute 路径
   (简单难度 10HP 下限由核心拍跳过语义保证, 模式层零第二下限); 疾跑门控经
   setSprintPolicy 缝注册 canSprint 政策(活账本直读, 每帧重判自然生效;
   cleanup 置 null 复位恒许; 体验馆 dev 政策 hunger=false 整段跳过); 耗竭
   事件族挂点: 近战命中(advMelee onHit)/受击(advHitPlayer 战斗漏斗, 过甲口径
   D7)/玩家直接破坏(advBreakBlock 消费侧 bt.drops 同门, 级联不计 D8); 低饥饿
   首次跌破疾跑域(跨沿 ≤6)会话级一次性温和提醒(旗标登记 advSessionResets, D14)。
   interface: advHungerTick(dt)(update 喂点: 环境伤事件结算段之后、advBubbles
     HUD 喂点之前; 维度不门禁) · advHungerAccrue(acts)(事件族挂点薄封装,
     profile 关闭零入账) · advHungerReset()(死亡/重生 20/5/0 口径) ·
     advHungerBeat(节拍累加器, 会话态不进档——档只存三值, spec §5.4/D15)
   依赖(均经全局名, 调用期解析): HungerCore(js/hunger-core.js, 参数全注入
     H=config HUNGER 表, 核心不读 config) · setSprintPolicy/takePlayerMeters
     (js/voxel.js 引擎缝, T-H02) · advProfile.hunger 政策键(缺省 true, D10
     体验馆 false 整段跳) · advEnvHurt/advGetPEnt/ADV.player/advSpeak/advToast/
     advSessionResets(本文件既有件)
   可测性: 三值/政策/节拍全经 ADV.player 与缝桩观测(test/adventure-mode.test.js
     T-H03 段 hungerSeam 两镜像桩; 节拍累加器不导出——红测以「不进档」行为面
     钉死, 测试 14); 存档四点(payload/defaults/encode/decode)在 advWorldSlot
     schema 与 advJournal(上方), hp 键同式
   ============================================================ */
const advHungerBeat = HungerCore.mkState(); /* 节拍累加器(秒域三拍: 自然回血/快速回血/
    饿伤): 会话态不进档——init 换装清零, 拍中途退场余量不接力(spec §5.4/测试 14) */
let advHungerWarned = false; /* 低饥饿一次性提醒旗标(D14): 本会话首次「跨沿 ≤6」后置位 */
advSessionResets.push(() => {
  advHungerWarned = false; /* 会话级一次性: init/cleanup 两口随注册表复位, 新会话重新武装 */
});
function advHungerPull() {/* 三值拉取: 账本(ADV.player)→节拍器——活账本注入面(每口 op 前跑) */
  advHungerBeat.hunger = ADV.player.hunger;
  advHungerBeat.sat = ADV.player.sat;
  advHungerBeat.exh = ADV.player.exh;
}
function advHungerPush() {/* 三值双写镜像: 节拍器→账本(每口 op 后跑, hp 双账本同款惯例) */
  ADV.player.hunger = advHungerBeat.hunger;
  ADV.player.sat = advHungerBeat.sat;
  ADV.player.exh = advHungerBeat.exh;
}
function advHungerAccrue(acts) {/* 耗竭事件族挂点薄封装(米表族不经此——update 直喂);
    profile 关闭零入账(D10 体验馆整段跳过) */
  if (advProfile.hunger === false) return;
  advHungerPull();
  HungerCore.accrue(advHungerBeat, acts, HUNGER);
  advHungerPush();
}
function advHungerReset() {/* 死亡/重生口径 20/5/0(D15): 三值与节拍累加器就地清零 */
  HungerCore.reset(advHungerBeat);
  advHungerPush();
}
function advHungerRescue() {/* 死亡救护口径(D 稿表 SETTLE, T-FOR-08 S-2): 先拉
    账本→rescue(饥饿减半/饱和耗竭清零)→推回镜像——三步与 advHungerReset
    同款, 只换核心入口; inPlace 体验馆路径仍走 reset 20/5/0 */
  advHungerPull();
  HungerCore.rescue(advHungerBeat);
  advHungerPush();
}
function advHungerTick(dt) {/* update 喂点(暂停不喂即冻结, spec §9-5): 米表读即清→
    accrue→tick→意图结算; 跨沿判断取结算前账本值(注入面即时可断) */
  if (advProfile.hunger === false) return; /* 体验馆: tick/入账/门控/HUD 全跳(D10) */
  const advHungerPrev = ADV.player.hunger;
  advHungerPull();
  HungerCore.accrue(advHungerBeat, takePlayerMeters(), HUNGER); /* 引擎米表四桶(读即清,
      每帧恰消费一次, spec §3.2); 事件族已在挂点即时入账 */
  const advIt = HungerCore.tick(advHungerBeat, dt, HUNGER,
      {hp: advGetPEnt().hp, maxHp: ADV.player.maxHp}); /* ctx.hp 仅饿伤下限判定 */
  advHungerPush();
  /* 回血/快速回血意图: 双账本写 HP + maxHp 钳(HP 结算归模式层, spec §3.3; 两拍合一写) */
  if (advIt.regen + advIt.fast > 0) {
    const advPe = advGetPEnt();
    advPe.hp = Math.min(ADV.player.maxHp, advPe.hp + (advIt.regen + advIt.fast) * HUNGER.regenHp);
    ADV.player.hp = advPe.hp;
  }
  /* 饿伤意图: mute 路径原值直扣不经甲(spec §3.4/D14); 下限拍核心已吐零意图零结算
     (清账不留债)——模式层零第二下限 */
  for (let i = 0; i < advIt.starve; i++) advEnvHurt(HUNGER.starveHp, null, {mute: true});
  /* 低饥饿一次性提醒(D14/测试 16): 「跨沿」跌破疾跑域(prev ≥sprintMin → 现 <sprintMin)
     才提醒——起步就在域内(读档/饿到 0)不响, 与红测钉死的静默面一致; 两通道各一次 */
  if (!advHungerWarned && advHungerPrev >= HUNGER.sprintMin &&
      ADV.player.hunger < HUNGER.sprintMin) {
    advHungerWarned = true;
    advSpeak('肚子饿得咕咕叫，跑不动了——快吃点东西吧！');
    advToast('🍗 肚子饿了，跑不动啦——吃点东西吧！');
  }
}

/* ---------- 城镇翻新波次三 TIDEA-02: 进镇迎宾钟三响 ----------
   白闪落定(advVeilArrive town 到达)同拍首响, 500ms 温和节律三响(儿童舒适
   口径: 不急促不惊吓, 音量走 registry g=1+总线纪律); 回程不响=仅 town
   分支调用。setTimeout 真墙钟(Node 沙盒同样存在, 测试可等待); 句柄登记
   离场清(切图/退出迟到响不跨场漏播) */
const ADV_TOWN_BELL_GAP_MS = 500;
let advTownBellTimers = [];
function advTownBellRing() {
  advSfx('bell_town');
  for (let i = 1; i <= 2; i++) {
    advTownBellTimers.push(setTimeout(() => advSfx('bell_town'),
        ADV_TOWN_BELL_GAP_MS * i));
  }
}
function advTownBellClear() {/* 迟到发句柄清(advSetDim 换维/cleanup 双挂点) */
  for (const h of advTownBellTimers) clearTimeout(h);
  advTownBellTimers = [];
}

/* ---------- 城镇翻新波次三 TIDEA-11: 景区四声(区域一次性触发) ----------
   ADR-0011 增补口径: 进区播一声、离区重臂, 禁定点循环。四区边界按
   TOWN_MAP 地标权威坐标划(圆区, 进区半径 r/离区半径 r+2 迟滞防边界
   徘徊抖动), 一次性 flag 会话态(advSessionResets 挂钩清, 重进可再响):
   风车=落位圈(windmill 锚同心); 鸡窝=鸡店西门(派单权威 (105,76),
   lava-chicken 锚北侧); 市集=广场摊位簇(market 锚); 樱花=南门门廊
   双株中点(sakura-gate-w/e)。零新机制: 纯距离判定挂 update 已有每帧
   触点(town 维度专属早退, 同 TIDEA-12 event-driven 精神) */
const ADV_TOWN_AMBIENCE_ZONES = [
  {id: 'windmill', kind: 'amb_windmill', x: 56, z: 47, r: 8},
  {id: 'rooster', kind: 'amb_rooster', x: 105, z: 76, r: 6},
  {id: 'market', kind: 'amb_market', x: 85, z: 75, r: 10},
  {id: 'sakura', kind: 'amb_birds', x: 79, z: 101.5, r: 7},
];
const ADV_TOWN_AMBIENCE_HYST = 2;
let advTownAmbDone = {};
advSessionResets.push(() => {
  advTownAmbDone = {};
});
function advTownAmbienceTick() {
  if (advDimRow(advDim) !== ADV_TOWN_DIM_ROW) return;
  for (const zn of ADV_TOWN_AMBIENCE_ZONES) {
    const dx = pos.x - zn.x;
    const dz = pos.z - zn.z;
    const d2 = dx * dx + dz * dz;
    const done = !!advTownAmbDone[zn.id];
    if (!done && d2 <= zn.r * zn.r) {
      advTownAmbDone[zn.id] = true; /* 进区: 一次性播一声 */
      advSfx(zn.kind);
    } else if (done && d2 > (zn.r + ADV_TOWN_AMBIENCE_HYST) *
        (zn.r + ADV_TOWN_AMBIENCE_HYST)) {
      advTownAmbDone[zn.id] = false; /* 离区(迟滞窗外): 重臂 */
    }
  }
}

function advSyncHeldVisual() {/* 手持观感 = 选中槽内容(「手持与物品栏一致」的单一出口):
   工具/方块/食物/材料全经 HeldItems.defFor 解析, 空槽 = 空手(MC 口径) */
  const s = advInv.slots[advHb.sel];
  Avatar.setItem(s ? s.id : null);
}
function advHeldChanged(i) {/* 选中槽: 观感经 advSyncHeldVisual 跟随选中;
  「X在手」播报已随 ItemHint 统一提示撤除(mkHotbar.select 对全部槽型读提示,
  docs/item-hint-design.md §4) */
  advSyncHeldVisual();
  advHb.refresh();
  advTouchMainSync();
}
function advMainPlaceable() {/* 智能主动作的手持判定(纯 seam, 单测直触): 选中
   放置型物品(ITEMS.block 字段, D4)才走放置; 空手/工具/武器/食物/材料全走
   挖/打(探险 onMouse(0) 已内建 TNT→站点→打怪→吃→蓄力 的次序, 无需改) */
  const s = advInv.slots[advHb.sel];
  /* nether_portal 无 block 字段但也是放置型(整座门由 advTryPlace 拦截分支放置, §3.3) */
  return !!(s && ITEMS[s.id] && (ITEMS[s.id].block != null || s.id === 'nether_portal' || s.id === 'door'));
}
let advTouchUseOn = 'boot'; /* 触屏条状态签名('boot'=未声明 | 'hand'=空手(基表+锄地键) |
   物品id(有使用档, 基表+使用键) | 'item'=普通物品(基表)): 状态翻转才重声明条 */
advSessionResets.push(() => {
  advTouchUseOn = 'boot';
}); /* 会话复位回到「未声明」(曾漂移成 false——值域外魔法值;
   行为侥幸等价: 两者都必然触发边沿重声明) */
function advTouchMainSync() {/* 主动作键观感随手持刷新(放置=砖块/其余=镐,
   2026-10-24 手持感知拍板; 持弓主键不再是弓态——2026-10-28 Route A 拍板:
   主键恒挖/打(MC 正典回归), 弓图标由专用射箭键承载); 特殊物品 = 基表 +
   使用动作键的边沿重声明(本函数挂 advSyncHotbar, 每次拾物都跑, 不能
   每次重建条——只在使用动作「有无」翻转时 setActions); input.js 未加载(桌面/Node 单测)时静默
   (2026-10-26 别名收口: 过渡名 refreshTouchMain 已撤, 走 Input.refreshMain) */
  if (typeof Input === 'undefined' || !Input || typeof Input.refreshMain !== 'function') return;
  const place = advMainPlaceable();
  Input.refreshMain(place ? 'brick' : 'pick', place ? '放置' : '挖/打');
  const s = advInv.slots[advHb.sel];
  const on = s ? (itemUses(s.id) ? s.id : 'item') : 'hand'; /* 三态签名: 空手↔普通物↔使用档物
    都要重声明(farm-and-recipe D3: 空手才有锄地键, 手持种子/骨粉才有播种/催熟键) */
  if (on !== advTouchUseOn) {
    advTouchUseOn = on;
    advTouchDeclare();
  }
}
const advTouchBase = [ /* ⛏️ 智能主动作键(手持感知, 用户拍板 2026-10-24): 拿可放置物→放置
    一次(mkMainAct 返 false 不连发), 空手/工具/食物→打/挖起步+按住连挖;
    🎒🏠 低频 → 顶部小键区, 不占拇指操作区。基表静态声明(mkMode init 用),
    特殊物品的使用动作键由 advTouchMainSync 边沿重声明追加 */
  {icon: 'pick', label: '挖/放', holdAct: mkMainAct(advMainPlaceable)},
  {icon: 'chest', label: '背包', act: () => advPanelToggle(), rare: true},
  {icon: 'quest', label: '任务', act: () => advQuestReminder(), rare: true}, /* ❗ 任务提醒(2026-11-07 用户票, 同 Q 键): MMO 黄叹号 */
  {icon: 'house', label: '回家', act: () => advGoHome(), rare: true}, /* 受困逃生口: 回出生小屋(60s 冷却) */
];
function advTouchList() {/* 触屏条清单 = 基表 + 空手锄地键 + 手持物品的使用动作键(使用动作
    注册表驱动, 2026-10-28 拍板「弓 = 射箭 + 空手两个键」): 专用键直调执行器不走 aimClick(2)——
    专用键身份 = 恒执行使用动作(指到熔炉也射), 与轻点(走完整使用链 = MC 正典
    交互优先)是两个不同 affordance; holdAct 返 false = 一次性动作不进连发
    (input.js 对 holdAct 键自动给 main 尺寸); 空手锄地键 = 农田链 D7 两步正典的
    触屏入口(点错地方静默, 引导话术在执行器) */
  const s = advInv.slots[advHb.sel];
  const uses = (s && itemUses(s.id)) || [];
  const hoeBtn = s ? [] : [{icon: 'hoe', label: '锄地', holdAct: () => {
    advTryHoe();
    return false;
  }}];
  return advTouchBase.concat(hoeBtn, uses.map((u) => ({icon: u.icon, label: u.label,
    holdAct: () => {
      advUseRun[u.act]();
      return false;
    }})));
}
function advTouchDeclare() {/* 触屏条声明唯一出口: Input.setActions 可运行时重调
    (input.js 重build条 DOM, 安全); Node 单测缺 Input.setActions 时回落
    setTouchActions 假桩(mkMode init 同款回落口径) */
  const list = advTouchList();
  if (typeof Input !== 'undefined' && Input && typeof Input.setActions === 'function') {
    Input.setActions(list);
  } else if (typeof setTouchActions === 'function') {
    setTouchActions(list);
  }
}
let advHbSig = '';
function advSyncHotbar() {/* 背包变动后同步快捷栏: 换物重渲染, 只变数量/耐久走轻刷新 */
  let sig = '';
  let changed = false;
  for (let i = 0; i < HOTBAR_SLOTS; i++) {
    const id = advInv.slots[i] ? advInv.slots[i].id : '';
    if (advHbItems[i].item !== id) {
      advHbItems[i].item = id;
      changed = true;
    }
    sig += id + '|';
  }
  if (sig !== advHbSig || changed) advHb.render();
  else advHb.refresh();
  advHbSig = sig;
  advSyncHeldVisual(); /* 背包变动可能换了手上物: 放光/吃光/被搬换 → 手上观感跟进
    (Avatar.setItem 同目标幂等, 无变化零开销; 修: 放完最后一个方块人物仍举着方块) */
  advTouchMainSync(); /* 主动作键观感同口径跟进(放置=砖/其余=镐) */
}

function advInvMove(from, to) {/* 背包面板点选搬运(2026-10-24 交互优化): moveSlot 纯核心
  搬移(空位搬家/同物并堆/异种对调, 耐久随堆); 选中槽被搬换时手持观感安静跟进;
  离散动作即做即存(大宝箱同口径)——快捷栏腾位/换序后想要的东西随手可用 */
  if (!moveSlot(advInv, from, to)) return;
  advSyncHotbar();
  if (from === advHb.sel || to === advHb.sel) advSyncHeldVisual(); /* 选中槽被搬换: 观感安静跟进(不播「在手」) */
  advStore.saveBag();
  advSfx('pick');
}

/* ---------- 背包+配方书面板(T10 mkCraftPanel) + 熔炉面板(T13 实例化) ---------- */
function advStationOk() {/* 站点解锁(D8 拍板④ + 隔墙修复 2026-10-28): 已放置工作台距玩家 ≤4 格
    (水平距离, 查站点缓存不扫全图), 且站点到人眼中间无实心墙(advLosBlocked 段采样,
    玻璃板/开门不挡=看得见即可用; 隔墙站点不算数, TTS 沿检测同此判据一并静音) */
  return advNearStation(advStations.values(), pos.x, pos.z, ADV_STATION_R, B_CRAFT,
      (st) => !advLosBlocked(getBlock, isOpaque, st.x + 0.5, st.y + 0.5, st.z + 0.5,
          pos.x, pos.y + PLAYER.eye, pos.z));
}
function advStationGate() {/* 合成站点门禁缝(U2, craftPanel 的 station opts): 缺省=4 格门禁
    (advStationOk 现行口径); U4 体验馆 stationAlwaysOpen=true 恒真——台级配方随处可摆 */
  return advProfile.stationAlwaysOpen || advStationOk();
}
function advLeftoverSpawn(items, x, y, z) {/* 满包余量政策缝(U2): 缺省掉地上拾回(零损失,
    合成 leftover/关面板退料/挖炉退料三处同口径); U4 体验馆 leftoverDrops=false 静默丢弃。
    存留期用丢弃件同款 10 分钟(刻意存放的余量比挖落件更耐等) */
  if (!advProfile.leftoverDrops) return;
  for (const it of items) Drops.spawn(it.id, it.n, x, y, z, {life: ADV_DROP_LIFE});
}

/* —— 丢弃链常量(2026-10, docs/bag-and-drop-design.md §1) —— */
const ADV_DROP_REPICK_T = 1.5; /* 丢弃静默秒: 扔出后 1.5s 内不吸附(MC 拾取延迟儿童化) */
const ADV_DROP_LIFE = 600; /* 丢弃/余量件存留 10 分钟(挖落件 3 分钟不变——刻意存放期更长) */
function advDropSlot(slot) {/* 背包/快捷面板「丢弃」: 整摞从包里取出 → 朝玩家面朝方向
    抛出(掉落物实体库接管落地弹跳/贴地浮动/真空吸附), holdFar+stillT 双门=
    「走远了才捡得回」——站着不动不吃回去; 工具耐久随件, 捡回不重铸(mkStack
    红线)。面板骨架(mkPanelShell 丢弃头钮)驱动, 政策/话术/存档在本层 */
  const st = advInv.slots[slot];
  if (!st) return;
  const dropped = remove(advInv, slot); // 整摞(inventory-core 槽级移除, 耐久随拷贝走)
  if (!dropped) return;
  const fx = -Math.sin(yaw); const fz = -Math.cos(yaw); // 前向单位向量(voxel 移动同式)
  Drops.spawn(dropped.id, dropped.n, pos.x + fx * 1.1, pos.y + 0.8, pos.z + fz * 1.1, {
    vx: fx * 2.2, vz: fz * 2.2, /* 定向前抛(覆盖随机散布) */
    stillT: ADV_DROP_REPICK_T, holdFar: true, thrown: true,
    life: ADV_DROP_LIFE,
    dur: (dropped.dur != null) ? dropped.dur : undefined, /* 耐久随件(undefined=无) */
  });
  advSyncHotbar();
  advStore.saveBag();
  advSfx('snow_throw'); /* 掷出「噗」(与雪球/播种同款脱手音) */
  const name = (ITEMS[dropped.id] && ITEMS[dropped.id].name) || dropped.id;
  advToast('👋 ' + name + ' ×' + dropped.n + ' 扔在地上啦');
}
function advOnCraft(out) {/* 合成成功(T13, D8): TTS 具体表扬(产物名入句, 夸努力口径) +
  leftover 转脚下掉落物(背包满零惩罚) — T15 任务进度在此挂合成事件;
  F3 金苹果首获仪式也挂此(合成入包侧, 与钻石首获在挖掘侧各归其位) */
  const firstGold = out.item === 'golden_apple' && !ADV.quest.counts.craft_golden_apple;
  const name = (ITEMS[out.item] && ITEMS[out.item].name) || out.item;
  advSpeak(name + '做好啦！你真会想办法！');
  if (out.leftover > 0) advLeftoverSpawn([{id: out.item, n: out.leftover}], pos.x, pos.y + 0.5, pos.z);
  advSyncHotbar();
  advToast('✅ ' + name + ' 做好啦！');
  advTally('craft_' + out.item, out.n); /* T15: 合成件数记账(事件处只 +=, 推进归节流查) */
  if (firstGold) advGoldRite(); /* F3: 首获判据取自记账前的 counts(与钻石同口径); 仪式放最后, TTS 压过常规表扬 */
}
/* 面板开合旗标会话复位(注册表): panelOpen=mkMode chrome 的面板开关真值, chestOpen=
   大宝箱面板开态(引导链 v2)——init/cleanup 两处手抄收编此处 */
advSessionResets.push(() => {
  ADV.panelOpen = false;
  ADV.chestOpen = false;
}); /* 引导链 v2: 箱子面板开态一并复位 */
const advPanel = ModeKit.mkCraftPanel({
  inv: advInv,
  station: advStationGate, /* 站点门禁经政策缝(缺省 4 格门禁; U4 体验馆恒真) */
  get allow() {/* 隐藏配方锁经政策缝(U2): kit 算可见集时调用期读 o.allow, getter 动态取值
      (U4 init 前换装 profile 即生效, 不受本装配期限制); KIT_HIDDEN_RECIPES 是
      mode-kit 顶层 const(Node 模块态不可见, typeof 守卫, showroom 先例)。
      探险缺省=挂账解锁子集(farm-and-recipe D2: 面包=首收小麦/骨粉=首杀骷髅/
      弓=首杀蜘蛛, 谓词在 adventure-core); 体验馆 hiddenRecipesOpen 仍全开。
      大背包「只扩一次」门禁(2026-10): 未扩容时放开卡片, 已顶格即隐藏——
      隐藏配方不参与摆放匹配, 连误合成都不会发生 */
    if (advProfile.hiddenRecipesOpen && typeof KIT_HIDDEN_RECIPES !== 'undefined') {
      return KIT_HIDDEN_RECIPES.slice();
    }
    const base = typeof advUnlockedRecipes === 'function' ?
      advUnlockedRecipes(ADV.quest.counts) : undefined;
    if (advInv.slots.length < BAG_MAX_SLOTS) {
      return (base || []).concat(['bag_upgrade']);
    }
    return base;
  },
  /* 装备页数据/意图缝(装备 T9, 设计稿 §9.3): mode-kit 零装备知识, 全由本层
     注入——worn/pts 取数 · 点槽脱下(onSlot→advWornTakeOff 同 T5 编排) ·
     点格穿上(onWearAt→advTryWear, 政策链同 wear 使用档) · 预览工厂
     (mkPreview→mkPaperDoll, 惰性建: 首次进装备页才碰 THREE) */
  equip: {
    worn: () => advWorn,
    pts: () => armorPoints(advWorn),
    onSlot: (s) => advWornTakeOff(s),
    onWearAt: (i) => advTryWear(i),
    mkPreview: (p) => mkPaperDoll(p),
  },
  onCraft: advOnCraft,
  onMove: (from, to) => advInvMove(from, to), /* 背包格点选搬运(政策在本层, 面板只管格子) */
  onDrop: (slot) => advDropSlot(slot), /* 丢弃头钮→整摞扔地上(2026-10, 政策在 advDropSlot) */
  onGridMove: () => {/* 摆放台动了背包(摆入/退回/摆入卡备料): 快捷栏+在手表征同步 + 存档 */
    advSyncHotbar();
    advSyncHeldVisual(); /* 起手槽可能是选中槽: 数量变化观感安静跟进 */
    advStore.saveBag();
  },
  onReturnLeft: (left) => {/* 关面板退料装不下的余量 → 脚下掉落物(零惩罚, crafting-grid §5);
      满包余量政策经 profile 取(缺省掉地上, U4 dev 静默丢弃) */
    advLeftoverSpawn(left, pos.x, pos.y + 0.5, pos.z);
  },
  onClose: () => advPanelClose(), /* ✕/Esc 统一出口: 状态同步 + 指针回锁(修: 曾直 hide 卡 panelOpen=true) */
  onSort: () => {
    advSyncHotbar();
    advToast('🧹 整理好啦！');
  },
});
/* 熔炉装配(T4): 面板开合/取产物/自动放料/逐炉推进/挖炉退料收编共享熔炉 kit
   (js/furnace-kit.js, 体验馆同款两消费者), 探险的政策全走 4 语义事件缝——
   onPanel 指针配套/onInvTouched 背包分派(儿童满包提示·拾取音·挖炉火焰
   即时清)/onRefundLeft 余量掉炉位/onMade 烧成记账+完成播报; 开态唯一
   真值= advFurnace.isOpen()(无镜像旗标); 炉态 Map 引用即 kit 的 Map
   (F1 持久化照旧, encode/decode 在本文件世界档段) */
const advFurnace = FurnaceKit.mkFurnaceStation({
  inv: advInv, /* 探险背包: 引用跨 load 稳定(对象供给形态) */
  onDrop: (slot) => advDropSlot(slot), /* 炉面板丢弃头钮(2026-10, 与背包面板同政策) */
  onPanel: (isOpen) => {/* 开合配套: 开=放鼠标点面板(解锁不弹菜单: onMenu 守卫), 收=回锁 */
    if (isOpen) advFreeMouse();
    else advRelock();
  },
  onInvTouched: (reason, posKey) => {/* kit 动了背包: 按 reason 分派(同一动作只来一次) */
    if (reason === 'drop') {/* 挖炉收尾: 炉口火焰即时清(不等下一帧差异增删) + 快捷栏刷新 */
      advFlameOff(posKey);
      advSyncHotbar();
      return;
    }
    if (reason === 'collect-full') {/* 满包拒收: 产物/整摞留在炉里(儿童提示) */
      advToast('🎒 背包满啦，东西先躺在炉里');
      return;
    }
    advSyncHotbar(); /* collect/autofill/manual-put: 快捷栏镜像刷新 */
    if (reason === 'collect') advSfx('pick'); /* 东西入包: 拾取音 */
  },
  onRefundLeft: (posKey, left) => {/* 挖炉满包余量: 掉在炉位上方(零损失口径); 满包余量政策
      经 profile 取(缺省掉地上, U4 dev 静默丢弃); 炉键带界前缀(D14),
      坐标解析统一走 advFurnPos(剥 'n|' 再拆三段) */
    const p = advFurnPos(posKey);
    advLeftoverSpawn(left, p.x + 0.5, p.y + 0.5, p.z + 0.5);
  },
  onMade: (k, n, made) => {/* T15 烧成件数记账(炉内产出即算, 不等入包) + 完成播报(只对绑定炉, 节流) */
    advTally('smelt_' + n.out.id, made);
    if (advFurnace.isOpen() && advFurnace.at() === k && advSmeltTtsT <= 0) {
      advSmeltTtsT = ADV_SMELT_TTS_T;
      const name = (ITEMS[n.out.id] && ITEMS[n.out.id].name) || n.out.id;
      advSpeak(name + '烧好啦！继续加油！');
    }
  },
});
/* ---------- 篝火账 kit 实例(CampfireKit, 篝火 T-C1) ---------- ----------
    装载序三域解析(town-ui core 解析先例): 经典 script 里 campfire-kit 先于
    本文件装载, 共享词法全局名直用; Node CJS 装具未铺全局名则走 kit 的 CJS
    导出面(require 存在性守卫); 陈列壳等既无全局名也不带 require 的 vm 域
    回落零刻空账(账本形状不变, 消费面零判空——陈列壳零篝火交互)。
    政策走 onBurnout 缝: 燃尽收尾照抄 breakBlock 收尾序(记账→editBlock→
    级联, place-kit breakBlock 同款)——掉落除外=干净消失无掉落(ADR 0018 ⭐R1-06);
    quest=false: 燃尽非亲手挖, 不计任务账(级联 quest 口径同 TNT 链) */
function cfKitResolve() {
  if (typeof CampfireKit !== 'undefined') return CampfireKit;
  if (typeof require === 'function') return require('../campfire-kit.js');
  /* 陈列壳 vm 域兜底: 零刻空账(账本形状不变, 消费面零判空) */
  const bareLedger = {
    map: new Map(),
    plant() {/* 无源域: 陈列壳零篝火交互 */},
    tick() {/* 同上: 不喂即冻结 */},
    drop() {/* 同上 */},
    readd() {/* 同上: 无 sim 可挂(T-C5 对账缝缺席=零注册) */},
    simClear() {/* 同上: 登记册作废零动作(T-C5) */},
    reset() {/* 同上 */},
    encode() {
      return [];
    },
  };
  return {mkCampfireLedger: () => bareLedger};
}
/* 台账退场复位缝(T-C5 dev 口径): reset 的无字面量别名——showroom.js 源码
   零 campfire 字样守门(C9 同壳机械面, /campfire/i 全词扫描)下, 体验馆
   cleanup 经此挂「退场即清」; 语义与 advCampfires.reset() 逐字节一致
   (台账+登记册+累积器归零, 纯内存态)。探险壳自身 cleanup 不调(退场不清
   账、档已落, 炉态先例)。 */
function advLedgerReset() {
  advCampfires.reset();
}
/* 跨图收尾记账(T-C5, campfire-spec §3.8): 燃尽/浇熄发生在键所属场景之外时
   (下界的火在上界烧到头), 按台账键归属定桶, 落一笔裸键世界真值——edits 重放
   按裸键解析落格, 重进那张图火格如实消失/换熄; 台账键形笔曾双写, 评审 SPEC-1
   判死数据删除(重放/settle lit/stations 均不消费带前缀键, 净效应=随档死数据
   +NaN 无效写); 当前世界零碰零级联(touch 置脏让收尾随档; editBlock 只属于
   「人在场」的收尾)。 */
function advCampfireCrossMark(k, x, y, z, val) {
  const scene = advFurnKeyDim(k);
  advSceneEdits[scene].set(blockKey(x, y, z), val);
  advStore.touch();
}
const advCampfires = cfKitResolve().mkCampfireLedger({
  /* 气流注册/注销缝(篝火 T-C2, spec §3.5): 燃烧态=plant 即 add、燃尽到期/
     挖除/浇熄=remove, 单源装配=world.js 装配的 UPDRAFT_SIM(fluid sim 同装配位);
     经典 script 共享词法经 world.js 装载序在前直用, Node require 域无
     world.js → typeof 守卫回落 null(kit 缝未注入=全程容忍零炸) */
  updraft: (typeof UPDRAFT_SIM !== 'undefined') ? UPDRAFT_SIM : null,
  /* 水浇读缝(篝火 T-C3, spec §3.4): 传体素读面, kit tick 每刻经
     advCampfireQuenchHit 问浇熄几何(命中=删条+气流注销+onQuench); Node
     require 域无 voxel.js → typeof 守卫回落 null(零问询零炸, 燃尽路径原样) */
  read: (typeof getBlock === 'function') ? getBlock : null,
  /* 键形注入(T-C5 跨图同烧, D14 炉键同源): 前缀知识单份在 ADV_FURN_PREFIX,
     home 不前缀=旧档天然兼容; 台账/encode/两回调全链同一键形 */
  key: (x, y, z) => ADV_FURN_PREFIX[advSceneKey()] + blockKey(x, y, z),
  /* 浇熄问询门禁(T-C5 误淬防线): 跨图条目拒答当前世界的水问询——下界的火
     不因上界同坐标的水被误淬(门禁只拦跨图, 本图浇熄照常) */
  sceneGate: (k) => advFurnKeyDim(k) === advSceneKey(),
  /* 浇熄收尾(T-C3): 照 onBurnout 收尾序(记账→editBlock)做 id 互换
     燃→熄(editBlock 非零 id 不触发级联, 浇熄≠挖掘零掉落)——存档红线件走
     编辑链记账(重进重放同态), 熄灭态零侧账(条目已由 kit 删); 第 4 参 k=
     台账键(T-C5): 跨图键只按归属场景记账, 当前世界零碰零级联 */
  onQuench: (x, y, z, k) => {
    advCampfireFx.quench(x, y, z); /* 白汽即刻摘(T-C9 §5.7): 先摘后记账——dig 幂等不吞过渡尾巴 */
    if (advFurnKeyDim(k) !== advSceneKey()) {
      advCampfireCrossMark(k, x, y, z, B_CAMPFIRE_OUT); /* 跨图兜底(sceneGate
        拒答在先, 生产 wiring 不可达; kit 直调域防线两道) */
      return;
    }
    advMarkEdit(x, y, z, B_CAMPFIRE_OUT); /* 浇熄格先记账(id 互换, 后写覆盖才对) */
    editBlock(x, y, z, B_CAMPFIRE_OUT); /* 编辑链 id 互换(掉光场变化, 不掉落) */
  },
  onBurnout: (x, y, z, k) => {
    advCampfireFx.burnout(x, y, z); /* 渐熄+轻灰 pop+尾烟(T-C9 §5.6): 先摘后记账同幂等序 */
    if (advFurnKeyDim(k) !== advSceneKey()) {
      advCampfireCrossMark(k, x, y, z, 0); /* 跨图燃尽: 收尾落归属场景的桶
         (回那张图重放后火格消失, 不串当前世界; 燃尽声不响——与浇熄跨图分支
         同理, 声=玩家可感知的消失瞬间, 只挂本图 editBlock 同步体) */
      return;
    }
    advSfx('campfire_out'); /* 燃尽声=方块移除帧, 与 editBlock 移除同一同步体(T-C11,
        spec §3.7「消失瞬间」/UI 定稿 §5.6-5「同拍」; 不等渐熄粒子清尾观感尾巴) */
    advMarkEdit(x, y, z, 0); /* 燃尽格先记账(级联清单不含触发格, 后写覆盖才对) */
    advCascadeApply(editBlock(x, y, z, 0), false); /* 编辑链移除+级联(上方依附 thin 块随底座脱落) */
  }});
/* ---------- 篝火特效管理器(CampfireFxCore, 篝火 T-C9) ---------- ----------
   装载序三域解析(cfKitResolve 同款): 经典 script 里 campfire-fx-core 先于
   本文件装载共享词法直用; Node CJS 装具走 require 导出面; 两路皆缺(纯 vm
   陈列域)回落零观感空转管理器(句柄面形状不变, 消费面零判空)。
   参数注入单源: 柱满高/燃尽满刻=config CAMPFIRE(Node 装具退 spec §3.9 初值
   同 campfire-kit 纪律), 低核档=IS_LOWCORE_TOUCH, distOf 注入玩家距离喂
   多篝火预算分档(§5.9)。渲染适配在 effects.js campfireField(句柄制),
   无引擎域自然缺席零挂。 */
function cfFxResolve() {
  if (typeof CampfireFxCore !== 'undefined' && CampfireFxCore &&
      typeof CampfireFxCore.mkCampfireFx === 'function') return CampfireFxCore;
  if (typeof require === 'function') {
    const m = require('../campfire-fx-core.js');
    if (m && typeof m.mkCampfireFx === 'function') return m;
  }
  return null;
}
const advCampfireFx = (function() {
  const core = cfFxResolve();
  if (!core) {
    const empty = () => ({flame: [], smoke: [], vortex: [], transients: []});
    return {open() {}, quench() {}, burnout() {}, dig() {}, clear() {}, tick() {},
      active: () => false, activeCount: () => 0, emitters: () => null,
      particles: empty, setLeft() {}, fadeState: () => ({active: false}),
      columnOpacityAt: () => 0, cells: () => [], now: () => 0, params: null};
  }
  const cfFxParams = typeof CAMPFIRE !== 'undefined' ? CAMPFIRE : null;
  return core.mkCampfireFx({
    lowcore: typeof IS_LOWCORE_TOUCH !== 'undefined' ? !!IS_LOWCORE_TOUCH : false,
    columnH: (cfFxParams && cfFxParams.columnH > 0) ? cfFxParams.columnH : 20,
    fullTicks: (cfFxParams && cfFxParams.ticks > 0) ? cfFxParams.ticks : 6000,
    distOf: (x, y, z) => Math.hypot(x - pos.x, y - pos.y, z - pos.z),
  });
})();
if (typeof Fx !== 'undefined' && Fx && typeof Fx.campfireField === 'function') {
  Fx.campfireField(advCampfireFx); /* 篝火特效场挂渲染适配器(句柄制, 无引擎域缺席零挂) */
}
/* 大宝箱面板(引导链 v2): 政策与存档在本文件下方箱子段, 面板只管格子 */
const advChestPanel = ModeKit.mkChestPanel({inv: advInv, chest: () => advChest,
  next: () => advChestNext(advChest.base), have: (id) => count(advInv, id),
  onPut: (i) => advChestDeposit(i), onTake: (i) => advChestWithdraw(i),
  onDrop: (slot) => advDropSlot(slot), /* 箱面板丢弃头钮(2026-10, 与背包面板同政策) */
  onExpand: () => advChestExpand(), onClose: () => advChestClose()});
/* 指针锁配套(桌面; 触屏无此概念): 开面板放鼠标出来点卡片 — 解锁事件不弹菜单
   (onMenu 有面板守卫收 overlay); 关面板在用户手势里回锁, 游戏无缝继续 */
function advFreeMouse() {
  if (!IS_TOUCH && typeof document !== 'undefined' && document.pointerLockElement) {
    document.exitPointerLock();
  }
}
function advRelock() {
  if (IS_TOUCH || typeof document === 'undefined' || document.pointerLockElement) return;
  if (typeof renderer !== 'undefined') renderer.domElement.requestPointerLock();
}
function advPanelClose() {/* 关闭唯一出口(Tab/✕/Esc 共用): 状态同步 + 回锁 */
  if (!ADV.panelOpen) return;
  ADV.panelOpen = false;
  advPanel.hide();
  advRelock();
}
function advPanelToggle() {/* 🎒/Tab 入口 */
  if (ADV.panelOpen) {
    advPanelClose(); return;
  }
  ADV.panelOpen = true;
  advPanel.show();
  advFreeMouse();
}

/* ---------- 玩家实体(受击/受死共用状态, CombatKit 工厂 — nether 同款归一) ---------- */
let advPEnt = null;
function advGetPEnt() {
  if (advPEnt) return advPEnt;
  advPEnt = CombatKit.mkFighter({hp: ADV.player.hp, maxHp: ADV.player.maxHp,
    dmg: 3, range: ADV_MELEE_R});
  return advPEnt;
}

/* ---------- 玩家战斗壳(CombatKit, C6-T3): 受击提醒/近战/骷髅箭管线/击杀观感 ----------
   冷却与话术节流自持在 kit(update 只喂 tick); 伤害=手持工具 D9 表、
   命中扣耐久、击杀记账与掉落政策留模式层 ---------- */
const advHurt = CombatKit.mkHurtAlarm({setHp: (v) => {
  ADV.player.hp = v;
}});
const advMelee = CombatKit.mkMelee({range: ADV_MELEE_R, cooldown: ADV_SWING_CD,
  aimCos: ADV_AIM_COS, /* 准星锥门槛(纯方向, 不依赖相机 — lookDir 同式 yaw 朝向) */
  skip: (m) => !!m.__baby || !!m.__golem, /* 幼崽免伤(生态恢复差异 6) + 友军傀儡免伤
    (mob-crafting D5): 不被选为目标——挥击落空, 点击自然落到挖掘/放置/使用,
    静默保护(零惩罚, 不给伤害也不给击退) */
  dmg: () => {
    const held = advInv.slots[advHb.sel];
    return advSwingDmg(held ? held.id : '');
  },
  onWear: () => advWearHeld('hit'), /* 命中才扣耐久(空手/非工具不扣) */
  onHit: (m, r) => {/* F4: 受击存活的牧场动物开逃窜(怪/死畜不动作) */
    if (!r.freshDead) advHerdPanic(m);
    advHungerAccrue({attacks: 1}); /* T-H03 采样(spec §4.2): 近战命中 +attackExh——
        onHit 才采样(挥空零入账), 击杀同计(freshDead 不豁免) */
  },
  onKill: (m) => advOnKill(m)});
const advArrows = CombatKit.mkArrows({color: 0xd8d0b8, player: advGetPEnt,
  hurtPlayer: advArmorFold, /* 减伤+击退抗性缝(装备 T6): 命中玩家前过折算, kit 不知盔甲 */
  onHitPlayer: (res) => {
    advWearArmorOnHit(); /* 命中磨损(装备 T6): 骷髅箭同吃甲(漏斗同序 hit→wear) */
    if (res.freshDead) advPlayerDied();
    else advHurt.hit(res);
  }});
/* 雪球管线(T9 第二实例, 一实例一弹种): sphere 白球·不 lookAt·伤害默认 1 点+
   击退政策在逐发 spec; muteSfx 抑制内置 shoot/hit 音(音效归本层字面量,
   sfx 守门口径), 命中观感白絮 = Fx.debrisBurst 现成件(debrisBurst 白色);
   伤害 1 可击杀 → 击杀记账走 advOnKill(掉落在 Mobs.onDeath 回调, 弓箭同拍),
   受击存活照 F4 逃窜 */
const advSnowballs = CombatKit.mkArrows({mesh: 'sphere', color: 0xffffff, lookAt: false,
  muteSfx: true,
  onHitMob: (m, res) => {
    advSfx('snow_hit'); /* 命中「噗嗤」(打雪仗主反馈音) */
    Fx.debrisBurst(m.pos.x, m.pos.y + 1, m.pos.z, 5, {color: 0xffffff, life: 0.5});
    if (res.freshDead) advOnKill(m);
    else advHerdPanic(m);
  }});
/* 玩家弓箭管线(第三实例, 一实例一弹种): 盒形箭与骷髅箭同观感(弹道方向即归属,
   不必另配色); 命中政策与近战挥击同拍——击杀走 advOnKill(任务记账+击杀观感,
   掉落在 onDeath 回调), 受击存活的牧场动物照 F4 逃窜; 历史口径=nether 玩家箭
   (模式已退役, 2026-10-28 弓物品化随冒险侧使用档回归) */
const advBolts = CombatKit.mkArrows({origin: () => ({x: pos.x, y: pos.y + PLAYER.height * 0.72, z: pos.z}),
  skip: (m) => !!m.__baby, /* 幼崽免伤: 箭矢直接穿过(生态恢复差异 6) */
  /* 箭从人物弓位(height*0.72)出膛不随相机——修第三人称箭从人物背后飞出
    (2026-10-28); 雪球实例不注入 origin(未报障, 最小改动; combat-kit 缺省
    = 原相机起点行为, 向后兼容) */
  onHitMob: (m, res) => {
    if (res.freshDead) advOnKill(m);
    else advHerdPanic(m);
  }});

/* 环境伤害(liquid D9): 溺水/岩浆计息事件到点 → 扣血走受击观感(音/闪红/
   节流话术与战斗伤害同源, r.line 换来源话术), 致死走既有死亡计划。
   opts.mute(T-G05 摔落): 零 TTS 路径——ADR 0014 明文禁新增播报, 受击观感
   三件(音/闪红/震屏)与战斗同源保留, 话术豁免; 不经 advHurt.hit
   (mkHurtAlarm 无条件节流 speak, combat-kit 非本票所有权——静音收在本文件) */
function advEnvHurt(dmg, line, opts) {
  const pe = advGetPEnt();
  pe.hp = Math.max(0, pe.hp - dmg);
  ADV.player.hp = pe.hp;
  if (pe.hp <= 0) {
    advPlayerDied();
    return;
  }
  if (opts && opts.mute) {
    sfx('hurt'); /* 受击音/闪红/轻震屏: 与 mkHurtAlarm.hit 非话术段同款(spec: 环境伤观感与战斗同源) */
    Avatar.flash(0.4);
    Fx.kick(0.35);
    return;
  }
  advHurt.hit({hp: pe.hp, line});
}

/* ---------- 头顶血条: CombatKit.mkHpBar 深接口(S2, C6-T3 自 mode-kit 迁入) ----------
    每帧喂 {hp, maxHp, 世界坐标}(头顶 2.2 格), 重绘节流收在深接口。
    城镇翻新波次三专项二(t2-00 底片定性): THREE Sprite 世界血条在 body
    .adv-dim-town DOM 门控之外, 镇内漏出——visible 政策缝(深接口预留位)
    行身份比对收口(安静模式全套=战斗 chrome 含世界层); 镇内无伤害源
    (§6.3.4 机制无怪=因), 隐条零信息损失。visible 挂 update 已有每帧
    触点(零新增轮询, TIDEA-12 event-driven 口径不破) */
const advHpBar = CombatKit.mkHpBar({
  visible: () => advDimRow(advDim) !== ADV_TOWN_DIM_ROW,
});
let advBubbles = null; /* 溺气泡条(liquid D10, init 建/cleanup 收) */
/* 穿戴状态(装备 T5, 设计稿 §5/§7): worn 归一形状(equipment-core mkWorn 形),
   wear/脱下/破碎唯一改写口在本文件三函数(advTryWear/advWornTakeOff/
   advWearArmorOnHit, 编排红线); 观感经 Avatar.setArmor, 档随 journal
   payload armor 键(init decode wornNormalize 兜底老档缺键) */
let advWorn = mkWorn();
let advArmorBar = null; /* 装备条(init 建/cleanup 收, mkArmorBar 签名节流) */
let advHungerBar = null; /* 饥饿条(T-H05, init 建/update 喂/cleanup 收, mkHungerBar 签名节流;
    D10 体验馆政策关不装配——不建不喂不留; pop 消费挂 advOnEatVisual 完成事件, U3) */
let advHeartsBar = null; /* 心形生命条(T-H05b, init 建/update 喂/cleanup 收, mkHeartsBar
    hpCeil 签名节流; 心条与 hunger 政策无关——体验馆照常装配, UI 稿 §3.5) */
let advVitalRow = null; /* 心/饥饿镜像行容器(T-H05b, pairbar 挂 doc.body, UI 稿 §3.1:
    心条组第一子件(左)+饥饿条组第二子件(右); 容器在 hunger 门控外恒建) */
let advEatBar = null; /* 进食进度条容器(D9 终审 B-2, init 建/update 喂/cleanup 收):
    快捷栏上方细进度条, 仅进食中可见——hidden 类由 update 喂点 toggle 维护 */
let advEatFill = null; /* 进度填充条子件(宽度=advEatFraction×100 每帧刷, D9 终审 B-2) */

/* ---------- 战斗受击单一漏斗(装备 T6, 设计稿 §6): 减伤→受击→磨损三段收口 ----------
   怪物近战/苦力怕自爆/骷髅箭(经 hurtPlayer 缝)三链全走此漏斗——正典减伤
   armorReduce(盔甲点/韧性取自穿戴档)先折 → Mobs.hit 结算(击退经 kbResist
   折 kpow, D10) → wornWear 命中磨损 1/件(破碎件话术+槽清空+观感对齐,
   归零消失=工具同款)。环境伤害不经漏斗(advEnvHurt 原值直扣, D8)。 */
function advArmorFold(dmg, kpow) {/* 减伤+击退抗性合一变换(mkArrows hurtPlayer 缝注入形,
    kit 不知盔甲——折算用的穿戴档归探险层自有) */
  return {dmg: armorReduce(dmg, armorPoints(advWorn), toughPoints(advWorn)),
    kpow: kpow * (1 - kbResist(advWorn))};
}
function advWearArmorOnHit() {/* 命中磨损仪式: 每件 dur−1, 破件话术+槽清空+观感对齐 */
  const worn = advWorn;
  if (!EQUIP_SLOTS.some((s) => worn[s])) return; /* 空穿零开销(不换档不 touch) */
  const wr = wornWear(worn, 1); /* 纯函数: 破件入 broke 清单, 返回值槽已清空 */
  for (const s of EQUIP_SLOTS) worn[s] = wr.worn[s]; /* 原地落账(档引用恒定——
    advSaveView/journal 活引用消费方免重取; 改写口红线见上方 advWorn 声明) */
  for (const slot of wr.broke) {
    const id = (worn[slot] || {}).id; /* 破件 id 取自磨损前快照(wr.worn 槽已空) */
    const name = (ITEMS[id] && ITEMS[id].name) || id;
    advSpeak(name + '碎掉了！不怕，再做一件更棒的吧！');
    advToast('💔 ' + name + ' 碎掉了');
  }
  if (wr.broke.length) advSyncArmor(); /* 破件观感对齐(overlay 卸件+装备条卸格) */
  advStore.touch(); /* 磨损余量/破碎随 journal 节流落盘(payload 读 advWorn 活引用) */
}
function advHitPlayer(dmg, kdx, kdz, kpow, line) {/* 玩家受击唯一入口(三链收口) */
  advHungerAccrue({hurts: 1}); /* T-H03 采样(spec §4.2/D7): 受击 +hurtExh——战斗漏斗
      过甲口径, 环境伤漏斗(advEnvHurt)不经此=零耗竭; 先于死亡结算(致死拍入账随重置冲销) */
  const f = advArmorFold(dmg, kpow);
  const r = Mobs.hit(advGetPEnt(), f.dmg, kdx, kdz, f.kpow); /* 玩家受击结算(漏斗内恰一次) */
  const pe = advGetPEnt(); /* 回执对齐实体(防御性同值写回: 现产线 MobCore.hitState
      就地写实体后返回值快照, 此处恒自赋值零行为变化; 防 hitState 未来改返回
      净快照时假死残留泄漏——实体 dead 卡死会让怪物 AI 永不索敌) */
  pe.hp = r.hp; pe.dead = !!r.dead;
  advWearArmorOnHit(); /* hit → wear(设计稿 §6 序): 致命一击也照磨(破碎=消失) */
  if (r.freshDead) advPlayerDied();
  else advHurt.hit({hp: r.hp, line});
}

/* ---------- 提醒账本(S4): 判据纯函数在 adventure-core, 这里只持账本与话术 ---------- */
const advWarnLow = new Set(); /* 已低耐久预警的工具 id(advWearWarn 消费; 破板即 delete 重置) */
let advBagArmed = true; /* 背包快满提醒账本(advBagFullStep 消费: 回落再满才再提醒) */
let advBagT = 0; /* 快满检查节流计时(ADV_BAG_CHECK_T 秒) */
function advBagTick(dt) {/* 背包快满提醒(S4②): 占用槽经纯函数判 fire, 一次性 toast+TTS;
  冷却口径 = 「回落再满」的上升沿(整理/合成腾格子后再满会再提醒一次), 持续
  满格不重复轰炸——节流即节流窗 + 账本, 不额外按时间冷却(口径详见 core) */
  advBagT -= dt;
  if (advBagT > 0) return;
  advBagT = ADV_BAG_CHECK_T;
  let used = 0;
  for (const s of advInv.slots) if (s) used++;
  const r = advBagFullStep(used, advBagArmed, advInv.slots.length); /* 容量感知(扩容档 30/33 才提醒) */
  advBagArmed = r.armed;
  if (r.fire) {
    /* 引导链 v2 联动: 已放置过箱子(任务链教过的收纳机制)→提醒指向箱子,
       否则维持合成出口——提醒复用玩家已被教过的机制, 不引入新知识 */
    if ((ADV.quest.counts.place_chest || 0) >= 1) {
      advSpeak('背包快满啦，把宝贝放进箱子里吧！');
      advToast('🎒 背包快满啦，把宝贝放进箱子里吧');
    } else {
      advSpeak('背包快满啦，去合成一些吧！');
      advToast('🎒 背包快满啦，去合成一些吧');
    }
  }
}

/* ============================================================
   巢穴战斗壳段 (T14) — 刷怪节律 / 玩家战斗 / 怪物 AI / 箭矢 / 收集
   (常量与节拍/伤害/掉落/播报纯函数在 adventure-core.js)
   ============================================================ */
const advNestT = advMapRow.nests.map(() => 0); /* 各巢独立计时器(秒): 全清后累计 */
const advNestLitPrev = advMapRow.nests.map(() => -1); /* 各巢平息沿账本(上一拍巢心六邻
    光读数; -1=未武装不误触; advApplyMapRow 随行伸缩, T-FOR-05) */
const advNestMobs = []; /* 本场巢怪引用账(advSpawnNest 落账, 远场卸载扫描的唯一来源):
    真引擎 Mobs.list() 是活怪全集, 但装具窄面 spawn 只记账不进 list——壳自账是
    卸载触达 spawn 记录的唯一通道; 失效项(dead/gone)扫描期过滤, 真引擎里
    advNestMobs ⊆ Mobs.list(), 行为等价 */
const ADV_NEST_LORD_HP_MULT = 1.3; /* 巢主血量乘数(FR-NESTLORD-HP=1.3, 总纲 §7.4):
    Mobs.spawn opts.hpMult 通道 */
const ADV_NEST_LORD_SPEED_MULT = 1.15; /* 巢主速度乘数(FR-NESTLORD-SPEED=1.15):
    逐实例 speedMult 通道(cfg 是共享表禁改) */
const ADV_NEST_LORD_SCALE_MULT = 1.15; /* 巢主体型乘数(FR-NESTLORD-SCALE=1.15):
    Mobs.scaleTo 通道 */
const ADV_NEST_RING_LEGACY = [1.5, 4.5]; /* 旧装具退化环带(巢位核心缺席缝专用):
    值同巢位核心 ADV_NEST_RING(唯一权威), 仅作装具退化分支的现网常数
    (advMobDmg 退化 ADV_DMG_CAP 同辙); 浏览器恒走巢位核心, 不消费本常量 */
function advNestAlive(i) {/* 巢内存活数(m.nest 挂件是归属唯一依据; 尸体不计) */
  let n = 0;
  for (const m of Mobs.list()) {
    if (!m.dead && !m.gone && m.nest === i) n++;
  }
  return n;
}
function advNestTierAt(i) {/* 巢锚环带档读数(null=退化档, T-FOR-05 读档口径裁决):
    巢守存量/再刷间隔按「巢锚所在环带档」读数而非玩家位——seed 发生在玩家尚在
    出生点时(HOME 档), 按玩家位读会把首刷读成 0 只; y<17 行走地层档(R-G10
    地层分支)。伤害封顶/索敌收队仍按玩家档走 advTierNow 通道(T-FOR-03), 本票
    不碰。维度门: 副本面(den/nether/town)恒 null=退化(advTierNow 同款守卫,
    副本退化档红线); 难度核心未铺的旧装具恒 null=现网常量(逐字节等价);
    非森林行(无 tiers 旗标)恒 LEGACY 同一引用(§A.4-2, 远征图行为不变) */
  if (advDim !== 'overworld') return null;
  if (typeof advTierAt !== 'function') return null; /* 难度核心缺席=旧装具退化 */
  if (!advMapRow || !advMapRow.tiers) {
    return advTierOf(null, 0, 0); /* 非森林行 → 核心无行分支 = LEGACY 同一引用出口
        (difficulty-core 未导出 advLegacyTier, 装具全局名单只收导出面, 经此同引用
        可达并与 adventure-core 的 advLegacyTier 转发出口同源, N13 同引用断言) */
  }
  const nest = advMapRow.nests[i];
  return (nest.y != null && nest.y < 17) ? advTierY(nest.y) : advTierAt(nest.x, nest.z);
}
function advNestDimOk() {/* 巢位维度门(T-FOR-05 直调缝面): 副本面(den/nether/town)
    恒惰, 单条件收口。上一版对 D23 续局会话的放行分叉(advDenRestoreGate)经红方
    裁决撤销: 续局会话内直调巢穴会在副本场景播主世界巢, 恰是维度门红线(impl-plan
    T-FOR-03 评审 F1 同款)要防的「副本内巢位机制误激活」; 生产零需要(seed 调用点
    恒先于 init 的续局切界且彼时 advDim='overworld', update 链上游 :6214 已门禁)。
    装具会话泄漏已由红方在 freshW5 清介质解决(测试侧 be35882), N15 den 直调惰 ✓ */
  return advDim === 'overworld';
}
function advSpawnNest(i) {/* 本巢首刷/再刷: 池内取种 → 巢位核心掷点落位
    (显式 y 直写站位层+三掷作废) → 巢主随王座箱经三门入场(T-FOR-05 §B.2)。
    落位校验对播种同样生效(FR-K-NEST-SPAWN-RETRY 三掷不过本拍作废): 生产序=
    建场(腔体就绪)后播种, 校验恒过, 可观测量不变——上一版的播种直写旁路
    (seedLay 第二参, 环带单掷+y 直写零校验)经红方裁决撤除, 其唯一消费方(红方
    N12 旧错序)已在测试侧修复(be35882: carve 先于 swapRows)。维度门首行:
    副本面恒惰不播主世界巢(advNestDimOk, 直调缝亦须惰) */
  if (!advNestDimOk()) return;
  const nest = advMapRow.nests[i];
  const tier = advNestTierAt(i);
  const lo = tier ? tier.nestMin : ADV_NEST_MIN; /* 存量读档(锚位档; null=退化现网) */
  const hi = tier ? tier.nestMax : ADV_NEST_MAX;
  const count = advNestCountAt(Math.random, lo, hi);
  const nestCoreOk = typeof advNestSpot === 'function'; /* 巢位核心在場?(旧装具
      adventure-mode/showroom/sized-world 等不铺巢位核心 → 现网退化分支) */
  for (let k = 0; k < count; k++) {
    const type = nest.kinds[Math.floor(Math.random() * nest.kinds.length)];
    let spot = null;
    if (nestCoreOk) {
      spot = advNestSpot(nest, Math.random, getBlock);
    } else {
      const s = advRingSpot(nest.x, nest.z, ADV_NEST_RING_LEGACY[0],
          ADV_NEST_RING_LEGACY[1], Math.random);
      spot = {x: s.x, y: null, z: s.z}; /* 现网单掷贴列顶(核心 y 缺省行同形) */
    }
    if (!spot) continue; /* 显式 y 三掷全废: 本拍作废不 spawn(概率不结转) */
    const m = Mobs.spawn(type, spot.x, spot.z, {yaw: 0});
    if (spot.y != null) m.pos.y = spot.y; /* 显式 y 落位直写(advDenLay 先例;
        缺省行 y:null 走列顶=现状) */
    m.nest = i; /* 模式私有挂件: 巢穴归属(AI 收队/清巢计数的唯一依据) */
    advNestMobs.push(m); /* 巢怪引用账(卸载扫描唯一来源, advNestMobs 注) */
  }
  if (nestCoreOk && nest.lord != null) {/* 巢主: 王座箱在位才随刷(重生门读格);
      三门复用 advNestGate(lord/throne 语义在核心, 守卫 ctx.lord=false 不受 throne 门) */
    const throne = getBlock(nest.cx, nest.cy, nest.cz);
    if (throne === B_LOOT_CHEST || throne === B_LOOT_CHEST_SMALL) {
      const gate = advNestGate(nest, tier, {px: pos.x, pz: pos.z,
        lit: advNestCoreLit((x, y, z) => lightBlockAt(x, y, z), nest),
        lord: true, throne: true});
      if (gate.spawn) {
        const spot = advNestSpot(nest, Math.random, getBlock);
        if (spot) {
          const m = Mobs.spawn(nest.lord, spot.x, spot.z,
              {yaw: 0, hpMult: ADV_NEST_LORD_HP_MULT}); /* 血量 ×1.3 走 spawn 通道 */
          if (spot.y != null) m.pos.y = spot.y;
          m.speedMult = ADV_NEST_LORD_SPEED_MULT; /* 速度 ×1.15 逐实例乘数 */
          Mobs.scaleTo(m, ADV_NEST_LORD_SCALE_MULT); /* 体型 ×1.15(§7.4 三通道) */
          m.nest = i;
          advNestMobs.push(m);
        }
      }
    }
  }
}
function advNestTick(dt) {/* 巢穴节律(逐巢独立计时, T-FOR-05 §B.2): 远场卸载滞回 →
    待首刷哨兵(进带当拍即播) / 按档再刷节拍(三门门序消费 {spawn, reason} 不改门序)
    → 平息沿反馈(与门无关独立)。维度门首行: 副本面恒惰(advNestDimOk; update 链
    已有门, 直调缝亦须惰, N15 den 钉测口径) */
  if (!advNestDimOk()) return;
  const nestCoreOk = typeof advNestUnload === 'function'; /* 巢位核心在場?(旧装具
      退化: 现网节拍逐字节——无门/无卸载/无平息沿) */
  for (let i = 0; i < advMapRow.nests.length; i++) {
    if (!nestCoreOk) {
      const legacy = advNestStep(advNestAlive(i), advNestT[i], dt); /* 节拍纯函数段 */
      advNestT[i] = legacy.t;
      if (legacy.spawn) advSpawnNest(i);
      continue;
    }
    const nest = advMapRow.nests[i];
    const lit = advNestCoreLit((x, y, z) => lightBlockAt(x, y, z), nest); /* 巢心六邻
        方块光最大值(核心读数器, A.7-2 六邻读法) */
    const tier = advNestTierAt(i);
    if (advNestUnload(nest, pos.x, pos.z)) {/* 远场卸载: near+16 滞回带外整巢移除
        (不掉落不计击杀, Mobs.remove 天然如此), 计时归 -1 回带重走首刷。
        扫描期顺手压实账面(补强 3): dead/gone 失效条目剔除, 本巢卸载条目移除后
        同拍剔除(Mobs.remove 置 gone=回收确认)——账内恒为「本场 spawn 过且尚未
        回收确认」的引用, 防长会话逐次再刷累积无界增长, 扫描成本随账面收缩;
        三处清空点(advApplyMapRow/init/回界)不动 */
      let w = 0;
      for (let k = 0; k < advNestMobs.length; k++) {
        const m = advNestMobs[k];
        if (m.dead || m.gone) continue; /* 失效条目: 压实剔除 */
        if (m.nest === i) {
          Mobs.remove(m); /* 本巢远场卸载(gone 即回收确认), 同拍剔除出账 */
          continue;
        }
        advNestMobs[w++] = m;
      }
      advNestMobs.length = w;
      advNestT[i] = -1;
      advNestLitPrev[i] = -1;
      continue;
    }
    const ctx = {px: pos.x, pz: pos.z, lit, lord: false}; /* 守卫三门 ctx(巢主的
        lord/throne 门在 advSpawnNest 内独立消费) */
    if (advNestT[i] < 0) {/* 待首刷态: 进带当拍即播(不等再刷间隔); 有活怪不重复播 */
      const gate = advNestGate(nest, tier, ctx);
      if (gate.spawn && advNestAlive(i) === 0) {
        advSpawnNest(i);
        advNestT[i] = 0;
      }
      continue;
    }
    /* 再刷态: 按档周期节拍(退化档=ADV_NEST_RESPAWN_T), 到拍再过三门 gate.spawn 才播
       (发令后掷点/光照不过=整拍作废不结转, advSpawnPulse 单点语义) */
    const step = advNestStepAt(advNestAlive(i), advNestT[i], dt,
        tier ? tier.respawnT : ADV_NEST_RESPAWN_T);
    advNestT[i] = step.t;
    if (step.spawn) {
      const gate = advNestGate(nest, tier, ctx);
      if (gate.spawn) advSpawnNest(i);
    }
    /* 平息沿(与门无关独立): 巢心光跨 <ADV_NEST_LIT → >=ADV_NEST_LIT 一次性沿——
       音效复用 win + toast 逐字主稿 §3.5.3; 账本逐拍对表(-1=未武装不误触) */
    if (advNestLitPrev[i] !== -1 && advNestLitPrev[i] < ADV_NEST_LIT && lit >= ADV_NEST_LIT) {
      advSfx('win');
      advToast('巢穴安静下来了');
    }
    advNestLitPrev[i] = lit;
  }
}

/* ============================================================
   昼夜 D5 夜怪壳段(mc-daylight-torch §6.2) — 夜刷怪/防刷怪圈/黎明清场
   (常数与节拍/光照/清场谓词纯函数在 adventure-core.js 的 ADV_NIGHT 段)
   ============================================================ */
let advNightT = 0; /* 夜怪节拍器(秒, 环带铺法 advNightLayRing 的私有状态; init 复位) */
let advWasNight = false; /* 入夜跨沿账本(isNight 上升沿 → 入夜播报) */
let advDawnLit = true; /* 黎明跨沿账本(advDawnSweep 上升沿 → 清场; init 对齐当下防误触) */

function advNightRead(x, z) {/* 落点光查询 seam: groundTop+1 的格(Mobs.spawn 落点同口径)
   双通道读数交核心 advNightCanSpawn 复核目标格; 界外返 null(核心拒绝本拍) */
  const bx = Math.floor(x); const bz = Math.floor(z);
  if (bx < 0 || bz < 0 || bx >= WORLD_W || bz >= WORLD_D) return null;
  const y = groundTop(bx, bz) + 1;
  return {sky: lightSkyAt(bx, y, bz), block: lightBlockAt(bx, y, bz), y};
}

function advNightAlive() {/* 怪物存量(CAP 配额的分母, hud 同款口径: 尸体/已移除/牧场动物不算怪物) */
  let n = 0;
  for (const m of Mobs.list()) {
    if (!m.dead && !m.gone && m.cfg && !m.cfg.passive) n++;
  }
  return n;
}

function advSlimeWaterOk(x, z) {/* 史莱姆夜刷水边门(审查修复 P4, 设计 §3「夜间水边
    专属」): 落点 6 格内有水(沼泽浅水洼水面齐 y24, 只读 y24 层)才放行; 13×13 有界
    扫描, 2s 一拍的频率成本可忽略; 远水点本拍作废——与光照不过同口径, 下一拍再掷 */
  for (let dx = -6; dx <= 6; dx++) {
    for (let dz = -6; dz <= 6; dz++) {
      if (getBlock(x + dx, ADV_GROUND, z + dz) === B_WATER) return true;
    }
  }
  return false;
}

/* 当前环带档(壳内取档 helper, 森林重规划 T-FOR-03): 维度门(评审 F1)+行旗标
    tiers(森林图专属, impl-plan §A.4-2)+难度核心在場(typeof 守卫, 未铺核心的
    既有装具恒 null)+玩家位置在場才取档, 档随玩家位置走(主稿 §3.4.2 环带读数
    随人走)。〔维度门〕环带读数只在主世界维度生效(advDim==='overworld' 精确:
    home+三张远征图共用主世界面, advSetMap 对副本维度有硬门不换行), den/nether/
    town 等副本面恒 null=退化档=现网常量(impl-plan §0 副本退化档红线 + 主稿
    §3.1.3「不动: 副本维度内部」——修前进 den 后 advMapRow 仍 home 行, 玩家位置
    撞 home 环带几何定出伪 HOME/D0/D1 档, 副本怪伤害封顶与索敌随站位漂移)。
    null=退化档, 消费方各回落现网常量——远征图行无 tiers 字段恒 null, 行为
    逐字节不变(退化档红线)。tier 非空即难度核心在場, 其安全区/落点判据
    (advSafeZoneAt/advHomeSafeAt/advLandingSafeAt)随之可用, 不逐个 typeof */
function advTierNow() {
  return (advDim === 'overworld' && advMapRow && advMapRow.tiers &&
      typeof advTierOf === 'function' && pos) ?
    advTierOf(advMapRow, pos.x, pos.z) : null;
}

function advNightLayRing(dt) {/* 环带铺怪(缺省夜怪铺法, 政策缝 advProfile.nightLay 的缺省实现,
    U2 抽出不改一字): 纯函数节拍(夜间每 2s 一拍)掷环带+光照门出单 → 壳层按配额
    (CAP−现存怪数, 含巢穴怪)落地并挂私有字段; 节拍器 advNightT 是本铺法的私有状态。
    〔世界边界·T11〕池来源换装: home 图按落点邻接带主题查表换池(过渡带主题夜怪),
    腹地/东带与远征图回落当前行池——只换「铺什么怪」不换「怎么铺」, 节拍/环带/
    光照门/CAP 配额/清场/家锚全走既有路径。
    U4 体验馆注入「入夜上沿固定点位铺 N 只」铺法(D5 拍板①, 全带 __nightMob 标记),
    清场两侧同源共用 advSweepNightMobs(下降沿/睡醒温和清场) */
  /* 〔难度接线·T-FOR-03〕封顶读档(主稿 §3.4.4: 配额=玩家所在档封顶−现存全部
     敌对怪; HOME 档封顶 0=家环零落单 §3.1.2 H1①; 涌出通道 advEruptTick 同源
     同读, 共享怪物总量红线不变); null=退化档回落 ADV_NIGHT.CAP */
  const tier = advTierNow();
  const nightCap = tier ? tier.nightCap : ADV_NIGHT.CAP;
  /* 〔难度接线·T-FOR-03〕池来源三层优先(§7.1 #3 夜池按环带): 带主题池(home 图
     门控不变) → 档池(非空才用——HOME 档 pool 为空, 空池喂 advWeightedPick 会取
     pool[-1][0] 崩) → 行池回落(远征图=现状逐位) */
  let nightPool = advMapRow.id === 'home' ? advEdgeNightPoolAt(pos.x, pos.z) : null;
  if (!nightPool && tier && tier.pool.length) nightPool = tier.pool;
  if (!nightPool) nightPool = advMapRow.nightPool;
  const r = advNightStepPool(advNightT, dt, dayTime, advNightRead, pos, Math.random, nightPool);
  advNightT = r.t;
  if (r.spawn && advNightAlive() < nightCap &&
      !(tier && (advHomeSafeAt(r.spawn.x, r.spawn.z) ||
          advLandingSafeAt(r.spawn.x, r.spawn.z))) && /* 〔难度接线〕落点门
          (H1①+三门落点保护带 N-M05): 家环与落点安全圈内掷点本拍作废, 与光照
          不过同口径——不 spawn, 节拍器照走(下一拍再掷) */
      (r.spawn.type !== 'slime' || advSlimeWaterOk(r.spawn.x, r.spawn.z))) {
    /* slime 限水边(P4): 其余怪种全域放行, 不动既有口径 */
    const m = Mobs.spawn(r.spawn.type, r.spawn.x, r.spawn.z, {yaw: 0});
    m.__nightMob = true; /* 私有挂件(Mobs 许可): 黎明清场/床跳夜清场的唯一依据 */
    m.__nightHome = {x: r.spawn.x, z: r.spawn.z}; /* 家锚=出生环点(AI 收敛同巢穴口径, 不归巢) */
  }
  advEruptTick(dt); /* 黑巢夜袭涌出(den-nest §2.2): 缺省铺法的第二通道——dev 整缝
      换装(showroom 固定点位)后自然不跑, home 图以外无主巢不跑 */
}
let advEruptT = 0; /* 涌出节拍器(秒, advEruptStep 的状态; advNightReset 对齐) */
advSessionResets.push(() => {
  advEruptT = 0;
}); /* 会话复位: 涌出节拍器归零(原 init 手抄, advNightReset 同拍口径) */
function advEruptAlive() {/* 涌出怪存量(QUOTA 配额分母: 本铺法自持记账) */
  let n = 0;
  for (const m of Mobs.list()) {
    if (!m.dead && !m.gone && m.__erupt) n++;
  }
  return n;
}
function advEruptTick(dt) {/* 涌出落地(夜间每 3s 一拍+概率+自持配额): 从巢口出生 1 只,
    家锚=巢口(AI leash 收敛在巢穴周围——「出来在周围游荡」), 夜怪账照挂(黎明清场)。
    总量仍受 ADV_NIGHT.CAP 封顶(den-nest D5: 与环带共享怪物总量红线, 涌出配额
    只防「把环带名额吃光」) */
  const e = advEruptStep(advEruptT, dt, dayTime, advEruptAlive(), Math.random);
  advEruptT = e.t;
  /* 〔难度接线·T-FOR-03〕同一封顶口径(§3.4.4): 涌出与环带共享玩家所在档配额
     (den-nest D5 共享怪物总量红线不变), null=退化档回落 ADV_NIGHT.CAP */
  const tier = advTierNow();
  const nightCap = tier ? tier.nightCap : ADV_NIGHT.CAP;
  if (!e.spawn || advNightAlive() >= nightCap) return;
  const m = Mobs.spawn(e.spawn.type, ADV_DEN_NEST_DOOR.x, ADV_DEN_NEST_DOOR.z, {yaw: 0});
  m.__nightMob = true; /* 黎明清场/床跳夜清场同夜怪 */
  m.__nightHome = {x: ADV_DEN_NEST_DOOR.x, z: ADV_DEN_NEST_DOOR.z}; /* 游荡不离家 */
  m.__erupt = true; /* 涌出自持配额记账(advEruptAlive) */
}

function advNightTick(dt) {/* 夜怪节拍 + 入夜/黎明两个跨沿(设计稿 §6.2): 铺怪经政策缝
    advProfile.nightLay(缺省=环带节拍 advNightLayRing, U4 dev 注入固定点位铺法);
    入夜播报(首夜并句火把引导, firstNight 一次性随任务档); 黎明上沿温和清场 */
  const night = Daylight.isNight(dayTime);
  if (night && !advWasNight) {/* 入夜上沿: SpeechKit 是 cancel-then-speak, 引导并句 */
    if (!ADV.quest.firstNight) {
      ADV.quest.firstNight = true;
      advStore.saveQuest(ADV.quest); /* 一次性即时落盘(重进夜里不重教) */
      advSpeak('天黑了，放个火把照亮周围吧！');
    } else {
      advSpeak('天黑了');
    }
  }
  advWasNight = night;
  advProfile.nightLay(dt);
  const lit = advDawnSweep(dayTime);
  if (lit && !advDawnLit) advSweepNightMobs(); /* 黎明上沿: 日出温和清场(advSweepNightMobs=清夜怪唯一实现, 床跳夜 D6 同调) */
  advDawnLit = lit;
}

/* ============================================================
   昼夜 D7 灯笼壳段(mc-daylight-torch §8.2) — 手持光源/耗秒/燃尽消失
   (三前置与持满 1 秒节拍纯函数 advLanternStep 在 adventure-core.js)
   ============================================================ */
let advLanternT = 0; /* 耗秒累计器(秒, advLanternStep 的状态; init 复位) */
advSessionResets.push(() => {
  advLanternT = 0;
}); /* 会话复位: 灯笼耗秒累计器归零, 重进从整秒重新累计(原 init/cleanup 手抄) */

function advLanternTick(dt) {/* 灯笼政策(§8.2): 纯函数出三决策(累计/点亮/扣单)
  → setPlayerGlow 开关随身光(world.js 机制缝: 方块侧 uGlowPos/uGlowR 顶点衰减
  + 实体侧 PointLight 同位, 政策全在此) · 持满 1 秒走 advLanternWear 扣耐久 */
  const s = advInv.slots[advHb.sel];
  const r = advLanternStep(advLanternT, dt, s ? s.id : '', s ? (s.dur || 0) : 0,
      Daylight.skyDim(dayTime));
  advLanternT = r.t;
  setPlayerGlow(r.glow);
  if (r.drain) advLanternWear();
}

function advLanternWear() {/* 持满 1 秒扣 1 耐久(背包耐久管线 damageTool); 归零 =
  灯笼整槽消失 + TTS 安抚「灯笼用完了，我们再做一个吧」(§8.2 拍板句, D4/D9
  破板安抚惯例) + 手持观感回落空手; 燃尽是时间驱动的持续消耗, 顺路置脏档
  (与 dayTime 连续同哲学, 5s 节流落盘)。低耐久预警不做(S4① 工具专属口径) */
  const slot = advHb.sel;
  const s = advInv.slots[slot];
  const left = damageTool(advInv, slot);
  if (left === 0 && s) {/* 燃尽: n=1 整槽消失, 安抚话术 */
    remove(advInv, slot);
    Avatar.setItem(null); /* 槽已空 = 空手(advWearHeld 破板同口径, MC 正典) */
    advSpeak('灯笼用完了，我们再做一个吧');
    advToast('🏮 灯笼用完了，我们再做一个吧');
  }
  advStore.touch(); /* 耐久变化随 5s 节流世界档落盘(退出兜底即时存) */
  advSyncHotbar();
}

/* 玩家挥击已收 CombatKit.mkMelee(C6-T3, advMelee 实例): 准星锥内最近怪(锥内无怪
   不出手不空挥, 点击留给挖掘/放置 — T12 语义不抢), 冷却/伤害/磨损/击杀经 cfg 注入 */
/* 手持工具耐久结算(S3 合一: 原 advWearTool(命中)/advDamageHeld(挖掘)两份
   同形实现合并, 来源参数 src 只剩标注用途——行为同一: damageTool 返 0 =
   破板信号(inventory-core 口径) → remove 清槽 + 安抚 TTS 并句当前任务步
   指路(S4③, advBreakToolText) + 观感回落锄头 + 预警账本重置; 非破板顺路
   做低耐久语音预警(S4①: 耐久比首次 <0.25, 每工具每命一次, 破板即重置) */
function advWearHeld(src) {
  const slot = advHb.sel;
  const s = advInv.slots[slot];
  if (!s || !isTool(s.id)) return; /* 空手/非工具不扣耐久(灯笼耗秒走 advLanternTick 专属管线, 昼夜 D7 §8.2) */
  const left = damageTool(advInv, slot);
  if (left === 0) {/* 破板: 工具 n=1 整槽消失(D4/D9), 话术并句任务指路 */
    const name = (ITEMS[s.id] && ITEMS[s.id].name) || s.id;
    const q = ADV_QUESTS[ADV.quest.step];
    remove(advInv, slot);
    advWarnLow.delete(s.id); /* 断掉即重置: 再做一把同款还能再预警(S4①) */
    Avatar.setItem(null); /* 槽已空 = 空手(与 advSyncHeldVisual 空槽同一口径, MC 正典) */
    advSpeak(advBreakToolText(name, q ? q.hint : null));
    advToast('💔 ' + name + ' 用坏了，再做一把更棒的吧！');
  } else if (left != null && s) {/* 未破: 低耐久预警判据(S4①, 空手/非工具 left=null 不进) */
    const t = toolOf(s.id);
    if (t && advWearWarn(advWarnLow, s.id, (s.dur || 0) / t.dur)) {
      advSpeak(((ITEMS[s.id] && ITEMS[s.id].name) || s.id) + '快没劲啦，记得再做一把新的哦！');
    }
  }
  advSyncHotbar();
}
function advOnKill(m) {/* 击杀观感(CombatKit.killBurst, nether 同源): 碎块+计数 toast;
   掉落在 onDeath 回调; 任务记账只认亲手击杀(挥击/箭/TNT 三路都经此——
   TNT 掀方块不算挖掘, 但炸死怪物算战果)。
   F4(二期设计稿 §4.5): passive 动物 verb 用「收获」(温和口径替代「击杀」),
   kill_mob 记账排除——冒险章战斗步只认怪物, 动物是收获不是战斗;
   苦力怕王(§7 关底)击杀有专属话术与 toast——关底仪式感 */
  ADV.killCount++;
  const passive = !!(m.cfg && m.cfg.passive);
  if (!passive) {
    advTally('kill_mob', 1); /* 引导链 v2: 战斗教学步(铁镐后钻石前) */
    advTally('kill_' + m.type, 1); /* 怪种分账(T8 远征章): 沼骸步按种认, 与总账并行 */
  }
  CombatKit.killBurst(m, ADV.killCount, {verb: passive ? '收获' : '击杀'});
  if (m.type === 'creeper_king') {
    advToast('👑 打败了苦力怕王！');
    advSpeak('哇！你打败了苦力怕王！它是这座巢穴里最厉害的守护者，拿走它的宝藏吧！');
  }
}

/* 自爆残料概率(2026-10-30 用户拍板, 同日二次上调): 60% 掉 1 火药——自爆不再
   两手空空, 但与击杀掉落区分开(击杀走 MOB_DROPS 保底 100% ≥1, 未自爆成功=稳拿)。
   苦力怕王同走此掷(bomber 一族一口径; 王的击杀掉落 10 火药+钻石剑不受影响) */
const ADV_BOOM_LOOT_P = 0.6;

/* 苦力怕自爆结算(bomber 原型, 副本 §7): AOE 伤玩家(伤害走 advMobDmg 封顶
   通道, 与近战同一条儿童红线), 不拆方块——副本岩体是可探索空间不是矿场,
   「爆炸开矿」的唯一出口仍是 TNT(D4 口径不松动); 自爆 30% 残料(用户拍板
   见 ADV_BOOM_LOOT_P), 观感与 TNT 同一视觉语言(Fx.boom+boom 音) */
function advCreepBoom(m, p) {
  const R = m.cfg.boomR || 2.6; /* 王座 3.4 / 常款 2.6(mob-registry fuseS/boomR) */
  Fx.boom(m.pos.x, m.pos.y + 0.9, m.pos.z, {r1: R + 1, n: 12});
  advSfx('boom');
  if (Math.random() < ADV_BOOM_LOOT_P) {
    Drops.spawn('gunpowder', 1, m.pos.x, m.pos.y + 0.8, m.pos.z); /* 落点=爆心(与击杀掉落同观感) */
  }
  Mobs.remove(m); /* 自爆残躯立即移除(引擎回收管线, 竞技场同款) */
  const d = Math.hypot(p.pos.x - m.pos.x, p.pos.z - m.pos.z);
  if (!p.dead && d <= R && Math.abs(p.pos.y - m.pos.y) < 3) {
    advHitPlayer(advMobDmg(m), p.pos.x - m.pos.x, p.pos.z - m.pos.z, 0.9); /* 漏斗收口(装备 T6) */
  }
}

/* 受击提醒已收 CombatKit.mkHurtAlarm(C6-T3, advHurt 实例 — nether 全套同源):
   账本同步 + 受击音 + 闪红 + 震屏 + 语音 3s 节流 */

/* ---------- 怪物烫伤节拍结算 (篝火票据 T-C4, campfire-spec §3.6, ADR 0019/R2-2) ----------
   「怪物也怕火」防御工事玩法: 怪物支撑格=燃烧态篝火→与玩家同节拍同伤害。
   判据/步进=adventure-core 纯件(与引擎计息器同一语义单源); 逐帧脚格采样
   (advTempleTrapTick 同款 floor(y−0.05)), per-mob __fireAcc 挂 mob 体
   (__nightHome 同款), 离火即刻清零(再踩从零起拍)。结算归模式层怪物更新
   (引擎只报事件): 到拍 Mobs.hit 后三参全零=零击退零归属; freshDead 不走
   advOnKill——killCount/任务分账/toast 均属击杀归属, 环境烫死零特判, 掉落
   归 mobs.js onDeath 现有链; 死亡回执镜像 m.dead(真库 hitState 已置位,
   幂等重申, 窄面桩不回写时由此冻结参与)。维度无关不门禁(nether/副本同烫),
   怪物不主动避火=本期零 AI(门口烧火=防御工事玩法成立)。 */
function advMobFireTick(dt) {
  for (const m of Mobs.list()) {
    if (m.dead || m.gone) continue; /* 尸体/已回收零参与 */
    const under = getBlock(Math.floor(m.pos.x), Math.floor(m.pos.y - 0.05), Math.floor(m.pos.z));
    if (!advCampfireBurnHit(under)) {
      m.__fireAcc = 0; /* 离火即刻清零 */
      continue;
    }
    const r = advCampfireBurnStep(m.__fireAcc || 0, dt, CAMPFIRE.burnTick);
    m.__fireAcc = r.acc;
    for (let i = 0; i < r.fires; i++) {
      const hr = Mobs.hit(m, CAMPFIRE.burnHp, 0, 0, 0); /* 零击退零归属参数(拍板④口径) */
      if (hr && hr.dead) m.dead = true; /* 尸体不再参与(见段注释) */
    }
  }
}

/* 怪物 AI(nether 同款骨架 + 巢穴收敛): 索敌=玩家且同巢; 超收队半径掉头回巢;
   近战逼近→贴身打, 骷髅(ranged)保持 7 格巡航放箭(leadAim 预测弹道) */
function advMobAI(dt) {
  const p = advGetPEnt();
  /* 〔难度接线·T-FOR-03〕帧首取档: 索敌/收队半径随玩家所在档读数(主稿 §3.4.2
     索敌 12~16 / 收队 16~24), 退化档 null → 现网常量(远征图逐字节不变)。
     安全区门(R-U10∪H1②, 一帧一判一个条件): 玩家在安全区(家圆∪新手硐道,
     难度核心判据)内时任何敌对怪不索敌, 已在追的走同一翻转立即收队回巢锚 */
  const tier = advTierNow();
  const aggroR = tier ? tier.aggroR : ADV_NEST_AGGRO_R;
  const leashR = tier ? tier.leashR : ADV_NEST_LEASH_R;
  const inSafe = tier ? advSafeZoneAt(p.pos.x, p.pos.y, p.pos.z) : false;
  for (const m of Mobs.list()) {
    if (m.dead || m.gone || m.cfg.passive || m.__golem) continue; /* F4 牧场动物走 advHerdTick(恐惧游荡),
        友军傀儡走 advGolemTick 三态机(mob-crafting D5)——两族都不进战斗 AI。
        傀儡漏 skip 会在此被当战斗怪: 家锚回落 nests[0], 塔近巢时照常 aggro
        对玩家出手(壳 3332 行注释「友军不进 advMobAI 战斗轨」的本意) */
    CombatCore.tickCadence(m, dt); /* 攻击节拍(战斗核心, 与竞技场/下界同一条) */
    /* 苦力怕引信推进(bomber 原型, 副本 §7): 点着就站桩膨胀+白闪倒数(竞技场
       tickCreepFuse 同构), 到点自爆; 读条早期(前 30%)玩家拉开 2.2×range
       可取消——「看到绿朋友鼓起来就后退」是可教的动作课。引信时长是
       注册表行值: 常款 3s(儿童反应窗)/王 2s(王不犹豫, 用户拍板) */
    if (m.__fuse >= 0) {
      m.__fuse += dt;
      const ft = m.cfg.fuseS || 1.15; /* 兜底缺省(两 boom 行都有显式值) */
      const fp = Math.min(1, m.__fuse / ft);
      Mobs.scaleTo(m, 1 + fp * 0.35); /* 引信膨胀 */
      const fv = Math.sin(m.__fuse * 25) > 0 ? 1.9 : 1;
      Mobs.pulseTint(m, fv, fv, fv); /* 引信白闪(instanceColor 增亮) */
      if (m.__fuse >= ft) {
        advCreepBoom(m, p);
        continue; /* 已自爆移除, 本帧不再走 AI/步态 */
      }
    }
    /* 报复分派(mob-crafting D5): 被傀儡打过的近战夜怪转火那只傀儡(正典被打必
       报复; 仇恨随傀儡死亡/回收即解除, 回落盯玩家)。骷髅/苦力怕不分派——
       箭道/引信是玩家伤害通道, 傀儡 DPS 拦截即守护(实现注记, 测试钉近战报复);
       默认只盯玩家: 傀儡不打它就不结仇 */
    let tgt = p;
    if (m.__hurtBy === 'golem' && !m.cfg.ranged && !m.cfg.boom) {
      const g = m.__hurtByMob;
      if (g && !g.dead && !g.gone) {
        tgt = g;
      } else {
        m.__hurtBy = null; m.__hurtByMob = null; /* 仇恨对象没了: 解除回落盯玩家 */
      }
    }
    /* 家锚(收队/索敌的 leash 原点): 夜怪=出生环点(昼夜 D5, 不归巢穴), 巢穴怪=本巢
       ——家锚坐标壳自取 ax/az 缺省(nest.ax ?? nest.x; 平移器对缺席字段不物化,
       T-FOR-05 评审注记②), 逐分支单次赋值不引入每帧分配 */
    let hx; let hz;
    if (m.__nightHome) {
      hx = m.__nightHome.x - m.pos.x;
      hz = m.__nightHome.z - m.pos.z;
    } else {
      const nr = advMapRow.nests[m.nest != null ? m.nest : 0];
      hx = (nr.ax != null ? nr.ax : nr.x) - m.pos.x;
      hz = (nr.az != null ? nr.az : nr.z) - m.pos.z;
    }
    const dxP = tgt.pos.x - m.pos.x; const dzP = tgt.pos.z - m.pos.z;
    const distP = Math.hypot(dxP, dzP) || 1e-9;
    const distHome = Math.hypot(hx, hz) || 1e-9;
    const speed = (m.cfg.speed || 2) * (m.speedMult || 1); /* 波次强化走逐实例乘数(§7), cfg 是共享表禁改 */
    let moved = 0; /* 本帧实际速度(喂步态) */
    /* 索敌视野=实走距离(2026-11 穿墙票): 直线量距可穿墙——墙后玩家在半径内
       会被假索敌, 怪贴脸穿墙追。改走 Mobs.walkDist(4 邻实走搜索, 墙列不可入),
       超圈=视觉外站桩不动。直线是实走的下界, 先粗筛免空跑; 0.4s 节流缓存
       (私有字段 __wdT/__wdD 不落盘, 怪物本就不进档) */
    if (!tgt.dead && distP <= aggroR) {
      m.__wdT = (m.__wdT || 0) - dt;
      if (m.__wdT <= 0) {
        m.__wdT = 0.4;
        m.__wdD = Mobs.walkDist(m.pos.x, m.pos.z, m.pos.y, tgt.pos.x, tgt.pos.z, aggroR);
      }
    } else m.__wdD = Infinity;
    const aggro = !inSafe && !tgt.dead && m.__wdD <= aggroR && distHome <= leashR;
    if (aggro) {
      Mobs.steer(m, Math.atan2(dxP, dzP));
      if (m.cfg.ranged) {/* 骷髅: 炮台巡航(7 格), 太远逼近太近拉开, 节拍到就放箭 */
        const want = 7;
        if (distP > want) {
          Mobs.move(m, dxP / distP * speed * dt, dzP / distP * speed * dt, dt); moved = speed;
        } else if (distP < want - 2) {
          Mobs.move(m, -dxP / distP * speed * dt, -dzP / distP * speed * dt, dt); moved = speed;
        }
        if (Math.abs(p.pos.y - m.pos.y) < 3 && distP <= want && m.attackCd <= 0) {
          m.attackCd = m.cfg.cd; m.attackT = ADV_ATTACK_T;
          advArrows.shootFromMob(m, p, {speed: ADV_ARROW_SPEED, dmg: advMobDmg(m),
            kpow: 0.6, g: 6, life: 2.5}); /* 骷髅箭(伤害封顶 ADV_DMG_CAP 在纯核心) */
        }
      } else if (m.cfg.boom) {/* 苦力怕族: 压上→贴身点引信(站桩自爆); 读条早期
          (前 30%——常款 3s 引信即 0.9s 内)玩家跑远即取消(竞技场 moveBoom 同款
          判据, 窗口随引信时长等比); 无近战平A——引信即全部; 贴身门带实走
          __wdD ≤3(对角列余量, 穿墙票)——隔薄墙直线 2.4 内也不点引信 */
        if (m.__fuse >= 0) {
          if (m.__fuse < (m.cfg.fuseS || 1.15) * 0.3 && distP > m.cfg.range * 2.2) {
            m.__fuse = -1;
            Mobs.scaleTo(m, 1);
            Mobs.pulseTint(m, 1, 1, 1); /* 收引信回常态 */
          }
        } else if (distP <= m.cfg.range + 0.4 && Math.abs(p.pos.y - m.pos.y) < 2.5 && m.__wdD <= 3) {
          m.__fuse = 0;
          advSfx('fuse'); /* 起燃嘶声(音效注册表 'fuse') */
        } else {
          Mobs.move(m, dxP / distP * speed * dt, dzP / distP * speed * dt, dt); moved = speed;
        }
      } else if (distP > m.cfg.range ||
          (m.__wdD > 2 && distP > 1.2)) {/* 近战逼近+贴脸续进(2026-11-06 用户票
          「站着不动怪物不打」死锁修复: 原逼近只在 range 圈外驱动, 怪停在圈上
          但列距 >2(对角跨柱角)时攻击门不开也不追=永久僵立, 玩家一动/一打
          几何变了才出手; 放行走门未开时继续贴到 1.2 格内——开阔地该距离列距
          必 ≤2 即出手, 隔墙物理贴墙到不了 1.2, 穿墙禁令(下分支实走门)不动摇 */
        Mobs.move(m, dxP / distP * speed * dt, dzP / distP * speed * dt, dt); moved = speed;
      } else if (Math.abs(tgt.pos.y - m.pos.y) < 2.5 && m.__wdD <= 2 && m.attackCd <= 0) {/* 贴身攻击:
          实走门 ≤2 格——隔薄墙直线 2.1 内也不出手(穿墙票; 立柱/墙头玩家
          由 walkDist 末步免爬可达, 不误伤)。目标分派: 玩家走受击漏斗,
          傀儡走零击退命中(报复转火, mob-crafting D5) */
        m.attackCd = m.cfg.cd; m.attackT = ADV_ATTACK_T;
        if (tgt === p) {
          advHitPlayer(advMobDmg(m), p.pos.x - m.pos.x, p.pos.z - m.pos.z, 0.4); /* 漏斗收口(装备 T6) */
        } else {
          Mobs.hit(tgt, advMobDmg(m), 0, 0, 0); /* 打傀儡零击退(拍板④不击飞) */
        }
      }
    } else if (distHome > (m.__erupt ? ADV_ERUPT.WANDER_R : ADV_NEST_HOME_R)) {/* 收队: 慢步回巢(掉头不恋战)。
        涌出怪游荡边 FR-K-DEN-WANDER-R=10(K 稿 J.2): __erupt 记账怪走涌出锚游荡边
        10——生产档 480 涌出锚 (66.5,269.5) 北游荡边距西径 band 0 南缘 23.5(改造 D3 §1.4;
        开发档旧址口径「距西径 K 段 13.5~14.5 / 畜栏西栅 13.5」仍成立), 游荡边不到路不进栏;
        非涌出夜怪/巢守走 ADV_NEST_HOME_R=2 现状门不动。ADV_ERUPT 是 dims-core
        全局名(装载序 dims-core 先于壳, 调用期解析) */
      Mobs.steer(m, Math.atan2(hx, hz));
      const sp = speed * 0.6;
      Mobs.move(m, hx / distHome * sp * dt, hz / distHome * sp * dt, dt); moved = sp;
    }
    Mobs.settle(m, dt); /* 无位移收敛兜底(引擎 move/setPos 内部序已贴地):
       站桩帧/den 布防直写 y 的落点残差在此收敛; 飞行怪走
       引擎 settle 内部分支缓回巡航高度, 模式层不另判 fly */
    Mobs.gait(m, dt, moved, ADV_ATTACK_T); /* 步态+战斗姿态(引擎同一入口) */
  }
}

/* ============================================================
   F4 牧场动物(二期设计稿 §4.3/§4.4) — 恐惧游荡 + 散布/存活记账
   ------------------------------------------------------------
   动物不反击不追击不索敌(不进 advMobAI); 位移全走 Mobs.move/steer
   意图 API(引擎帧序契约); 受击逃窜计时挂实体私有字段 __fleeT(Mobs
   「模式可挂私有字段」许可), 闲逛换向计时 __ambleT/__ambleDir 同款。
   剪羊毛(2026-10-28, MC 剪刀口径): 手持剪刀对准羊使用 = 剪毛不伤羊,
   掉 1~3 团羊毛, 羊进没毛态(羊毛 overlay 独立骨整骨隐藏——mobs.js
   render 逐实例跳过 hideSlots), 隔一个游戏日毛再长出来。跨天账本:
   会话侧 advWoolDayN(日回绕计数, advHerdTick 检沿自持) + 档侧
   bucket.sheared / bred 条目 sheared 字段(剪毛时刻 dayTime, 世界档
   v3); 长回判据 = 当前 dayTime 回绕到剪毛时刻之前(= 次日黎明/睡醒)。
   ============================================================ */
const ADV_WOOL_SLOTS = ['woolBody', 'woolHead']; /* 羊毛独立骨槽名(造型档案 quad wool 参数派生) */
let advWoolPrevT = null; /* 跨沿检测的上帧 dayTime(null=未初始化, 首帧对表) */
let advWoolDayN = 0; /* 会话日计数(检测到 dayTime 回绕/睡醒跳零即 +1) */
advSessionResets.push(() => {
  advWoolPrevT = null;
  advWoolDayN = 0;
}); /* 会话复位: 跨沿账本归零(prevT 重对表——stale 上帧值遇重进更早的 dayTime
   会伪计回绕沿, 当天剪的毛提前长回; 原从不复位, 观察项收口) */
function advWoolSeed(m, sAt) {/* 重进播种剪毛态(施加, advSeedMapMobs 消费):
    sAt=剪毛时刻 dayTime; 当前时刻 ≥ 剪毛时刻 = 尚未跨天(挂没毛态),
    < 剪毛时刻 = 离场期间已长回(返 true 让调用方销账); 无账返 false */
  if (sAt == null) return false;
  if (dayTime >= sAt) {
    m.__sheared = true;
    m.__shearDay = advWoolDayN;
    m.hideSlots = ADV_WOOL_SLOTS;
    return false;
  }
  return true;
}
function advWoolRegrow(m, bucket) {/* 毛长回来(施加): 清实体态+销剪毛账+白絮观感(静默, MC 口径) */
  m.__sheared = false;
  m.hideSlots = null;
  if (m.__livestockIdx != null) delete bucket.sheared[m.__livestockIdx];
  else if (m.__bredRef) delete m.__bredRef.sheared;
  advStore.touch();
  Fx.debrisBurst(m.pos.x, m.pos.y + 1, m.pos.z, 4, {color: 0xffffff, life: 0.4});
}
function advShearSheep(m) {/* 剪毛施加(advTryShear 的 act 体): 实体态+剪毛账+羊毛
    掉落(MC 1~3 团)+耐久/音效/观感; 剪毛不伤羊(零伤害, 温和收获口径) */
  m.__sheared = true;
  m.__shearDay = advWoolDayN;
  m.hideSlots = ADV_WOOL_SLOTS;
  const bucket = advLivestockAll[advMap];
  if (m.__livestockIdx != null) bucket.sheared[m.__livestockIdx] = dayTime;
  else if (m.__bredRef) m.__bredRef.sheared = dayTime;
  advStore.touch();
  const n = 1 + Math.floor(Math.random() * 3); /* MC 口径: 1~3 团 */
  Drops.spawn('wool', n, m.pos.x, m.pos.y + 0.8, m.pos.z); /* 落点同击杀掉落(尸体上方 0.8) */
  advWearHeld('shear'); /* 剪一次扣 1 耐久(挖掘/命中同一条耐久管线) */
  advSfx('shear');
  Fx.debrisBurst(m.pos.x, m.pos.y + 1, m.pos.z, 6, {color: 0xffffff, life: 0.5});
  advToast('✂️ 咔嚓！剪到了 ' + n + ' 团羊毛，过一天还会再长出来哦');
  advSpeak('咔嚓咔嚓，羊毛剪好啦！小羊凉凉快快，明天毛就长回来啦');
}
function advHerdPanic(m) {/* 受击存活 → 3 秒逃窜(挥击 onHit / TNT 波及两路都进这) */
  if (!m.cfg || !m.cfg.passive) return; /* 怪物/死畜不动作 */
  m.__fleeT = ADV_HERD_FLEE_T;
}

function advHerdTick(dt) {/* 恐惧游荡(update 每帧): 决策纯函数段在 adventure-core(advHerdStep);
   受击逃窜(3s, speed×2.2 背向玩家) > 玩家贴近让开(≤2.5 格, speed×0.8) > 闲逛吃草
   (换向计时自持, 六成时间缓步); 每次位移后栏内钳制(advHerdClamp, 仅 home 图)——
   踏石到栏顶差恰 1 牲畜爬得出, 钳制是兜底防线(出栏个体同被收回);
   帧首兼管剪羊毛跨天账本(dayTime 回绕沿检测 → 毛长回施加, 见上段) */
  if (advWoolPrevT == null) advWoolPrevT = dayTime; /* 首帧对表(不把装场当跨天) */
  else if (dayTime < advWoolPrevT) {
    advWoolDayN++; /* 回绕沿(自然过午夜/睡醒跳零)= 新的一天 */
    advPumpkinRegenTick(); /* 南瓜游戏日一茬(mob-crafting T2): 睡醒/过夜当帧结账 */
  }
  advWoolPrevT = dayTime;
  const p = advGetPEnt();
  const inPen = advMap === 'home'; /* 四畜全套留 home, 他图无牲畜不钳 */
  const bucket = advLivestockAll[advMap];
  for (const m of Mobs.list()) {
    if (m.dead || m.gone || !m.cfg || !m.cfg.passive) continue;
    if (m.__sheared && advWoolDayN > m.__shearDay) advWoolRegrow(m, bucket); /* 隔天毛长回 */
    if (m.__breedCd > 0) m.__breedCd = Math.max(0, m.__breedCd - dt); /* 繁殖冷却递减 */
    if (m.__baby) {/* 幼崽成长计时(当次内秒表; 计时不落盘——重进按繁育账 b 重挂, 差异 5) */
      m.__babyT -= dt;
      if (m.__babyT <= 0) {
        m.__baby = false;
        Mobs.scaleTo(m, 1); /* 长成: 体型回成年 */
      }
    }
    const dx = m.pos.x - p.pos.x; const dz = m.pos.z - p.pos.z;
    const dist = Math.hypot(dx, dz) || 1e-9;
    const st = advHerdStep(dist, m.cfg.speed || 1, m.__fleeT || 0, dt);
    m.__fleeT = st.fleeT;
    if (st.speed > 0) {/* 恐惧: 背向玩家让开/逃窜(模型面朝 +Z, steer 同 wanderStep 口径) */
      Mobs.steer(m, Math.atan2(dx, dz));
      Mobs.move(m, dx / dist * st.speed * dt, dz / dist * st.speed * dt, dt);
      Mobs.gait(m, dt, st.speed);
      if (inPen) {/* 栏内钳制: 位移后强钳回内带(出栏防线+存量收回) */
        const c = advHerdClamp(m.pos.x, m.pos.z);
        Mobs.setPos(m, c.x, c.z, dt); /* 钳回走意图出口: 引擎内部序自动贴地(白名单合规) */
      }
      continue;
    }
    /* 闲逛: 换向计时自持(私有字段不落盘——动物位置本就不存档, 设计稿 §6 差异清单);
       节拍纯函数 advAmbleStep 在 adventure-core(掷点 dir→t→walk, 随机注入) */
    const am = advAmbleStep(m.__ambleT || 0, m.__ambleDir || 0, !!m.__ambleWalk, dt, Math.random);
    m.__ambleT = am.t; m.__ambleDir = am.dir; m.__ambleWalk = am.walk;
    if (am.walk) {
      const sp = (m.cfg.speed || 1) * ADV_HERD_AMBLE_MULT;
      Mobs.steer(m, Math.atan2(Math.cos(am.dir), Math.sin(am.dir)));
      Mobs.move(m, Math.cos(am.dir) * sp * dt, Math.sin(am.dir) * sp * dt, dt);
      Mobs.gait(m, dt, sp);
      if (inPen) {/* 栏内钳制: 同逃窜分支 */
        const c = advHerdClamp(m.pos.x, m.pos.z);
        Mobs.setPos(m, c.x, c.z, dt); /* 钳回走意图出口: 引擎内部序自动贴地(白名单合规) */
      }
    }
    Mobs.settle(m, dt); /* 无位移收敛兜底(引擎 move/setPos 内部序已贴地): 站桩吃草帧仍随地形收敛
       (栏下被掏空不悬空; 逃窜分支的贴地已由引擎内部序收走) */
  }
}

/* 自动繁育(生态恢复 §2, 拍板①): 2s 节流扫描——同种成年邻近配对(判据纯函数
   advBreedPairOk 在 adventure-core), 中点产崽入繁育账(世界档 v2 bred), 双亲进
   冷却, 幼崽挂三件(体型/免伤旗/成长计时); 活畜上限闸门(初始 10 + 余量 6)。
   一帧至多添一只(上限逼近时逐拍生效); 粉絮爆点=小爱心观感(Fx 现成件)。 */
let advBreedT = 0;
advSessionResets.push(() => {
  advBreedT = 0;
}); /* 会话复位: 繁育节拍归零(重进首查即跑; 原从不复位, 观察项收口) */
function advBreedTick(dt) {
  advBreedT -= dt;
  if (advBreedT > 0) return;
  advBreedT = 2;
  if (!Number.isFinite(advTodayOrd())) return; /* 精简装载环境: 无日期源不繁育(幼崽出生日无法记) */
  if (!advMapRow || advMapRow.livestock !== 'herds') return; /* 四畜全套留 home */
  const bucket = advLivestockAll[advMap];
  const snaps = [];
  for (const m of Mobs.list()) {
    if (m.dead || m.gone || !m.cfg || !m.cfg.passive) continue;
    snaps.push({m, type: m.type, baby: !!m.__baby, cd: m.__breedCd || 0});
  }
  if (snaps.length >= ADV_LIVESTOCK_CAP) return;
  for (let i = 0; i < snaps.length; i++) {
    for (let j = i + 1; j < snaps.length; j++) {
      const a = snaps[i]; const b = snaps[j];
      const dist = Math.hypot(a.m.pos.x - b.m.pos.x, a.m.pos.z - b.m.pos.z);
      if (!advBreedPairOk(a, b, dist)) continue;
      const entry = {k: a.type, b: budgetDateStr(Date.now())}; /* 裁决修测(票外潜伏缺陷
          最小处置, 待追认): 裸调用 = new Date(undefined) = 'NaN-NaN-NaN', 繁育账
          日期全坏; 与 :3237 advDenToday 的带参先例同款 */
      bucket.bred.push(entry);
      const mx = (a.m.pos.x + b.m.pos.x) / 2;
      const mz = (a.m.pos.z + b.m.pos.z) / 2;
      const baby = Mobs.spawn(a.type, mx, mz, {yaw: 0});
      baby.__bredRef = entry; /* 死亡记账唯一依据(与初始清单 __livestockIdx 同地位) */
      baby.__baby = true;
      baby.__babyT = ADV_BABY_GROW_S;
      Mobs.scaleTo(baby, ADV_BABY_SCALE);
      a.m.__breedCd = ADV_BREED_CD_S;
      b.m.__breedCd = ADV_BREED_CD_S;
      Fx.debrisBurst(mx, a.m.pos.y + 1, mz, 4, {color: 0xff9ec4, life: 0.6});
      advStore.touch();
      return;
    }
  }
}

/* 骷髅箭矢已收 CombatKit.mkArrows(C6-T3, advArrows 实例 — nether 投射同源):
   leadAim 预测弹道 + 重力(stepShot 步进), 命中玩家走受击/死亡回调;
   弹道单向(怪 → 玩家, 玩家近战无远程), mesh/寿命/geo 缓存自持 */

/* 传送包装(T-G05): ModeKit.spawn 落位置 pos/vel 并清离地标记(onGround
   归引擎口径), 但不重置引擎落差累计器 fallPeakY(写面钉死 voxel.js
   physics)——传送后首物理步的触地跃迁沿会拿残留峰值造幻影 land 事件
   (landFall=残留峰−落点, 大额, 重生即二次蒸发的路径)。免疫旗=消费缝吞
   传送后首个 land 事件, 之后真实摔落照常结算: 地面锚定落位的首事件
   本就是 vel=0 落位伪事件, 不吞真实摔落; 空中续档(init 悬空档位/den
   快照落点)首落点的落差账随首事件一并吞免, 漏结一次为已知儿童友好向
   局限(引擎面根治已登记本票回执票外发现)。收口判据=本模式一切
   ModeKit.spawn 落位皆经本包装(死亡/回家/睡醒/切图切界/init 有档
   无档同一落位点), 唯一例外 inPlace 死亡分支(原地复活无传送,
   resetFighter 不动位置且摔死帧已贴地无跃迁沿——天然无幻影,
   置旗反造误吞窗) */
let advLandImmuneNext = false;
function advTeleport(x, y, z, o) {
  ModeKit.spawn(x, y, z, o);
  advLandImmuneNext = true;
}

/* 死亡结算(T14 致命一击/坠出世界共用): 政策纯函数 advDeathPlan/advDeathSpawn(core);
   只动玩家状态与位置, 背包一个不动; 血 5 救护代价+饥饿减半(表 SETTLE, D 稿 v1.0.2)。
   死亡去向经政策缝 advProfile.death(U2): 缺省 'home'=救护回家(切图回出生点,
   落点按近家安全圈选, S-10); 'inPlace'=原地满血复活(U4 体验馆 D5 拍板①:
   清夜怪保调试现场, 不切图/不落盘, showroom 薄死亡同款) */
function advPlayerDied() {
  advEatCancel(); /* 进食取消源含死亡(T-H04, spec §3.6): 两重生路径同口, 零消耗零事件 */
  advGlideDeathReset(); /* 滑翔装配(T-G04): 滑翔态观感清场+镜像吸收 stale
      (重生首帧不误展误播; inPlace/home 两重生路径同口) */
  if (advProfile.death === 'inPlace') {/* dev 政策: 满血重置+清夜怪+原地复活+toast;
      媒体经包装(U4 dev 只剩 toast), HP 双账本镜像同写(dev 档 hp=满血, 无害) */
    const e0 = advGetPEnt();
    CombatKit.resetFighter(e0); /* 复活五字段不变量(阵亡去向政策在此=原地) */
    e0.hp = e0.maxHp; ADV.player.hp = e0.maxHp;
    advHungerReset(); /* T-H03: 死亡重置三值 20/5/0(D15, inPlace 路径; 重生口径 research §1) */
    advSweepNightMobs();
    advToast('💀 不怕不怕，满血原地重来！');
    return;
  }
  const say = advRescueSayNext(); /* S-9 轮换取句: 本轮死亡两拍话术(盖上+揭幕,
      会话内按序轮换, advSessionResets 归零) */
  advSpeak(say.arrive); /* T0 拍: 盖上安抚句在先(黑屏期); 到家句在揭幕帧(函数尾) */
  if (advDim !== 'overworld') {/* D11/D14: 下界/副本死亡同一条——顺带切回主世界(小屋语义,
      不用 advPortalExit); advExitSpot 作废——人已死, 回程记录无意义。判据单点
      「维度不进档」(dimension-registry §2) */
    advExitSpot = null;
    advSetDim('overworld', ADV.spawn);
  } else if (advMap !== 'home') {/* T6(§2.2/§10拍板②): 远征图死亡切回 home(满血+小屋,
      与死亡计划同语义; advExitSpot 是主世界门回程账, 与死亡无关) */
    advExitSpot = null;
    advSetMap('home', ADV.spawn);
  }
  const e = advGetPEnt();
  /* 死亡落点(S-10/J-4): 账本落点(床边)在近家安全圈内才采用, 圈外回落小屋门口;
     半径读 difficulty-core 全局名 ADV_HOME_SAFE_R(单一权威, 每次调用期解析——
     同源判据随常量拨动, 不缓存不抄字面量) */
  let spot = advDeathSpawn(ADV.spawn, ADV_HUT_C.x, ADV_HUT_C.z, ADV_HOME_SAFE_R);
  /* T-10 可站立性复核(只查账本床边被选用的情形, ADV_SPAWN 门口天然可信):
     站位两格净空+脚下实心支承(advBedSpot 同款判据, 方块读在切图同步建场后的
     结算帧有效); 被围则同样回落小屋门口——救人不能落进围死的坑 */
  if (spot !== ADV_SPAWN) {
    const bx = Math.floor(spot.x);
    const bz = Math.floor(spot.z);
    const sup = BLOCKS[getBlock(bx, spot.y - 1, bz)];
    if (getBlock(bx, spot.y, bz) !== 0 || getBlock(bx, spot.y + 1, bz) !== 0 ||
        !sup || sup.solid === false || sup.thin != null) spot = ADV_SPAWN;
  }
  const plan = advDeathPlan(e, spot); /* 血 5(ADV_DEATH_HP); 落点含所选账本 yaw */
  CombatKit.resetFighter(e); /* 复活五字段不变量(阵亡去向政策在此) */
  e.hp = plan.hp; ADV.player.hp = plan.hp;
  advHungerRescue(); /* T-H03: 死亡救护三值(表 SETTLE: 饥饿减半/饱和耗竭清零, home 路径);
     死亡即时 flush 顺带覆盖三值(inPlace 体验馆路径仍走 advHungerReset 20/5/0) */
  advTeleport(plan.x, plan.y, plan.z, {yaw: plan.yaw});
  advStore.flush(); /* 重生态即时落盘: 防 5s 节流窗口内关页面 → 重进在死亡点残血(与死亡语义矛盾);
     炉态不动也不退(F1 拍板①: 炉内物品随档保留, 死亡不碰炉子) */
  advSpeak(say.home); /* 揭幕句(表 SAY-R 第二组轮换): 到家+表扬+引导; 死亡路径零 toast(R-17) */
}

/* ---------- 回小屋(受困逃生口, 2026-10-23 玩法实测补): 自挖竖井/TNT 弹坑
   可能困住玩家(跳跃 1.42 格 < 2 格直壁), 与死亡同一传送口径但零惩罚措辞;
   60s 冷却判据纯函数 advHomeReady/ADV_HOME_CD 在 adventure-core。 */
function advGoHome() {
  const now = typeof performance !== 'undefined' ? performance.now() / 1000 : Date.now() / 1000;
  if (!advHomeReady(ADV.homeCd, now)) {
    advToast('🏠 小屋还在休息, 稍等一下哦'); return;
  }
  ADV.homeCd = now;
  if (advDim !== 'overworld') advSetDim('overworld', ADV.spawn); /* 下界/副本回家: 先切回主世界再落小屋(与死亡同语义, 不走门) */
  else if (advMap !== 'home') advSetMap('home', ADV.spawn); /* 远征图回家同语义: 先切回 home 图再落小屋(T6) */
  const e = advGetPEnt();
  e.hp = e.maxHp; ADV.player.hp = ADV.player.maxHp; /* 顺带回满血(回家=安全休整, nether 先例) */
  advTeleport(ADV.spawn.x, ADV.spawn.y, ADV.spawn.z, {yaw: ADV.spawn.yaw});
  advStore.flush(); /* 回家态即时落盘(与死亡同口径): 满血+小屋位置即刻入档, 防节流窗口 */
  advSpeak('回家咯！休息一下再出发！');
  advToast('🏠 回到小屋');
}

/* ============================================================
   床·睡觉时钟 (昼夜 D6, mc-daylight-torch §7.2; 2026-10-28 用户拍板时钟改版:
   点床不再一键睡到天亮, 开「时钟拨盘」自选醒来时刻——原神式时间跳跃观感)
   — 观感与接线段
   ------------------------------------------------------------
   点击床 → 怪圈判据(advSleepCheck 一条件制, 夜窗已撤销)过 → 开时钟拨盘
   (拨盘数学 clockSnap/clockDelta/clockPhase/clockLabel 在 daylight-core,
   时间轴派生量归引擎; 面板 DOM 在本段)。确认 → advSleepStep 转场状态机
   (#fade 渐黑→全黑→渐亮, 纯函数在 adventure-core) → 唤醒沿: dayTime 推进
   到拨盘时刻(clockDelta 现算——渐黑期世界时间照走) + 非夜时刻温和清场 +
   出生点设床边。拨盘缺省拨到清晨(tick 0) = MC 一键跳夜的正典等价路径。
   出生点沿既有缝: ADV.spawn 账本换床边(死亡/回家同缝消费) +
   ModeKit.spawn 落位顺带记忆(onVoidFall 兜底), 不开第二实现。
   ============================================================ */
const advSleep = {on: false, t: 0, target: 0, x: 0, y: 0, z: 0};
/* 转场状态: on=转场中 · target=醒来时刻(tick, 已吸附) · x/y/z=床方块坐标 */

function advFadeEl() {/* #fade 全屏遮罩(index.html 既有 DOM; Node 测试取 document 桩) */
  return (typeof document !== 'undefined' && document.getElementById) ?
    document.getElementById('fade') : null;
}
function advFadeSet(op) {/* 直驱遮罩透明度: 关掉 CSS 自带 0.45s transition, 由状态机逐帧接管(§7.2 的 1.5s 渐变) */
  const el = advFadeEl();
  if (!el) return;
  el.style.transition = 'none';
  el.style.opacity = op;
}
function advSleepFadeReset() {/* 收尾/中断: 遮罩归零, transition 还回 CSS(昏迷/关卡切换黑场的既有语义) */
  const el = advFadeEl();
  if (!el) return;
  el.style.transition = '';
  el.style.opacity = 0;
}

function advSweepNightMobs() {/* 夜怪温和清场(§6.2 观感; 黎明清场与床跳夜共用的唯一实现, D6 命名归一——
   D5 原实现 advClearNightMobs 已并入本函数): 按 __nightMob 私有字段过滤(D5 夜怪节拍
   advNightTick 出生时挂上; 尸体一并收=「全部 __nightMob」口径), 原地灰白烟
   碎屑 + Mobs.remove + 一句 TTS; 巢穴怪/牧场动物不带该字段天然不清(脚本怪与昼夜解耦) */
  let n = 0;
  for (const m of Mobs.list()) {
    if (m.gone || !m.__nightMob) continue;
    Fx.debrisBurst(m.pos.x, m.pos.y + 0.6, m.pos.z, 8, {color: 0xe6e6e6, life: 0.9}); /* 灰白烟(色阶 0.9, §6.2) */
    Mobs.remove(m);
    n++;
  }
  if (n > 0) advSpeak('天亮了，怪物回家啦');
  return n;
}

function advSleepWake() {/* 唤醒沿(§7.2 时钟改版): 跳拨盘时刻 + (非夜)夜怪清场 + 出生点设床边;
   顺带即时落盘(醒来时刻与床边位即刻入档——死亡/回家同口径, 防 5s 节流窗口内关页面回旧时刻)。
   清场判据: 醒在天亮段(!isNight)夜怪回家(与黎明清场同缝); 醒在夜里不清(夜怪照常——
   夜铺怪层 advNightTick 每帧现算, 跳进夜里/夜里跳时会自然接住); 黎明窗(22330..23000,
   isNight=true)跳入时次帧 advDawnSweep 跨沿自动清场, 不在此重复。
   床边出生点经政策缝 advProfile.sleepWakeSetsSpawn(U2): 缺省 true(现行 MC 口径);
   U4 体验馆 false——唤醒瘦身为「跳时刻+清场」两连(showroom 先例, 无出生点改写/无落位) */
  dayTime = Daylight.advance(dayTime, Daylight.clockDelta(dayTime, advSleep.target) / 20);
  if (!Daylight.isNight(dayTime)) advSweepNightMobs();
  if (advProfile.sleepWakeSetsSpawn) {/* 出生点账本换床边: 死亡(advDeathPlan)/回家/坠虚同缝消费 */
    const spot = advBedSpot(advSleep.x, advSleep.y, advSleep.z, getBlock,
        {x: pos.x, y: pos.y, z: pos.z, yaw}); /* 四邻全堵回落玩家当前位(选址纯函数在 core) */
    ADV.spawn = spot;
    advTeleport(spot.x, spot.y, spot.z, {yaw: spot.yaw}); /* 落位+记忆(顺带把黑屏期游走的玩家拉回床边醒来); T-G05 经包装挂幻影免疫 */
  }
  const ph = Daylight.clockPhase(dayTime);
  if (ph.id === 'day' || ph.id === 'dawn') {
    advSpeak('睡饱啦，天亮了！');
    advToast('☀️ 睡饱啦，天亮了！');
  } else {
    advSpeak('睡了一觉，现在是' + ph.name + '呀');
    advToast(ph.icon + ' 醒来了，现在是' + ph.name);
  }
  advStore.flush(); /* 落盘调用点不动: U3 dev store 丢弃式, 换装后自动无害 */
}

function advSleepTick(dt) {/* 转场推进(update 每帧): 纯函数时间账 + 遮罩直驱 + 唤醒沿/收尾 */
  if (!advSleep.on) return;
  const s = advSleepStep(advSleep.t, dt);
  advSleep.t = s.t;
  advFadeSet(s.opacity);
  if (s.wake) advSleepWake();
  if (s.phase === 'done') {
    advSleep.on = false;
    advSleepFadeReset();
  }
}

/* ---------- 时钟拨盘面板(2026-10-28 时钟改版): 惰性 DOM 单例, Node 桩可安全创建 ---------- */
const advSleepClock = {on: false, target: 0, x: 0, y: 0, z: 0};
/* 拨盘态: on=面板开着 · target=醒来时刻(tick, 已吸附) · x/y/z=床方块坐标 */
let advClockDom = null; /* 惰性单例 {root, box, cv, read} — 开盘建, cleanup 卸 */
let advClockDragging = false; /* 拨针拖拽中(pointermove 现算) */

/* 表盘角: 正午朝上(MC tick 6000=正午), 顺时针走时——日出(0)在左 · 日落在右,
   白天弧朝上夜晚弧朝下, 孩子一眼读出「指针在哪边=天什么色」 */
function advClockAngle(tick) {
  return ((tick - 6000) / DAYLIGHT.TICKS) * Math.PI * 2;
}

function advClockDraw() {/* 表盘绘制: 昼夜四段色环 + 现在针(细白) + 拨针(粗琥珀);
   canvas 不可用(Node 桩 fakeEl 无 getContext)静默跳过——面板仍可预设钮/确认 */
  if (!advClockDom) return;
  const cv = advClockDom.cv;
  const g = (typeof cv.getContext === 'function') ? cv.getContext('2d') : null;
  if (!g) return;
  const S = cv.width; const c = S / 2; const r = c - 14;
  g.clearRect(0, 0, S, S);
  const k = DAYLIGHT.DIM_KEYS; /* 相位断点与 Daylight.clockPhase 同源, 零手抄 */
  const segs = [
    {a0: 0, a1: k[1][0], col: '#a8ddf7'}, /* 白天 */
    {a0: k[1][0], a1: k[2][0], col: '#ff9d5c'}, /* 傍晚 */
    {a0: k[2][0], a1: k[3][0], col: '#1d2f57'}, /* 夜晚 */
    {a0: k[3][0], a1: DAYLIGHT.TICKS, col: '#ffb3a3'}, /* 清晨 */
  ];
  for (const s of segs) {
    g.beginPath();
    g.strokeStyle = s.col;
    g.lineWidth = 18;
    g.arc(c, c, r, advClockAngle(s.a0) - Math.PI / 2, advClockAngle(s.a1) - Math.PI / 2);
    g.stroke();
  }
  g.font = '16px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('☀️', c, c - r + 24); /* 正午(上) */
  g.fillText('🌙', c, c + r - 24); /* 午夜(下) */
  g.fillText('🌅', c - r + 24, c); /* 日出(左) */
  g.fillText('🌇', c + r - 24, c); /* 日落(右) */
  const hand = (tick, w, col) => {
    const a = advClockAngle(tick);
    g.beginPath();
    g.strokeStyle = col;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.moveTo(c, c);
    g.lineTo(c + Math.sin(a) * (r - 12), c - Math.cos(a) * (r - 12));
    g.stroke();
  };
  hand(dayTime, 3, '#f5f9ff'); /* 现在针 */
  hand(advSleepClock.target, 6, '#ffb84d'); /* 拨针(醒来时刻) */
  g.beginPath();
  g.fillStyle = '#ffb84d';
  g.arc(c, c, 5, 0, Math.PI * 2);
  g.fill();
}

function advClockPointTick(e) {/* 指针位置 → 表盘 tick(clockSnap 吸附后; 圆心死区返 null) */
  const cv = advClockDom && advClockDom.cv;
  if (!cv || typeof cv.getBoundingClientRect !== 'function') return null;
  const b = cv.getBoundingClientRect();
  const dx = e.clientX - (b.left + b.width / 2);
  const dy = e.clientY - (b.top + b.height / 2);
  if (Math.hypot(dx, dy) < 8) return null;
  let a = Math.atan2(dx, -dy); /* 屏幕向量 → tick 角(正午朝上口径, 与 advClockAngle 互逆) */
  if (a < 0) a += Math.PI * 2;
  return Daylight.clockSnap(((a / (Math.PI * 2)) * DAYLIGHT.TICKS + 6000) % DAYLIGHT.TICKS);
}

function advClockRefresh() {/* 读数行 + 重绘: 现在/醒来/相位/睡几小时(拨针与预设共用) */
  if (!advClockDom) return;
  const now = Daylight.clockPhase(dayTime);
  const to = Daylight.clockPhase(advSleepClock.target);
  const hrs = Math.round(Daylight.clockDelta(dayTime, advSleepClock.target) / 100) / 10;
  advClockDom.read.textContent = '现在 ' + Daylight.clockLabel(dayTime) + ' ' + now.icon + ' ' +
      now.name + ' → ⏰ ' + Daylight.clockLabel(advSleepClock.target) + ' ' + to.icon + ' ' +
      to.name + ' · 睡 ' + hrs + ' 小时';
  advClockDraw();
}

function advClockBuild() {/* 建面板 DOM(壳模式专用): 遮罩+盒+表盘+读数+预设+睡觉/✕ */
  const root = document.createElement('div');
  root.className = 'slp-mask';
  const box = document.createElement('div');
  box.className = 'slp-box';
  root.appendChild(box);
  const title = document.createElement('div');
  title.className = 'slp-title';
  title.textContent = '⏰ 拨到想醒的时间';
  box.appendChild(title);
  const cv = document.createElement('canvas');
  cv.width = 240;
  cv.height = 240;
  cv.className = 'slp-dial';
  box.appendChild(cv);
  const read = document.createElement('div');
  read.className = 'slp-read';
  box.appendChild(read);
  const presets = document.createElement('div');
  presets.className = 'slp-presets';
  for (const p of [['🌅', '清晨', 0], ['☀️', '正午', 6000], ['🌇', '傍晚', 12000], ['🌙', '半夜', 18000]]) {
    const b = document.createElement('button');
    b.className = 'slp-preset';
    b.textContent = p[0] + p[1];
    b.onclick = () => {
      advSleepClock.target = p[2];
      advClockRefresh();
    };
    presets.appendChild(b);
  }
  box.appendChild(presets);
  const go = document.createElement('button');
  go.className = 'slp-go';
  go.textContent = '😴 睡觉';
  go.onclick = () => advSleepClockConfirm();
  box.appendChild(go);
  const x = document.createElement('button');
  x.className = 'slp-x';
  x.textContent = '✕';
  x.onclick = () => advSleepClockClose();
  box.appendChild(x);
  /* 拨针拖拽(pointer 事件, 触屏/鼠标同源): down 开拖 + move 现算 + up 收 */
  cv.onpointerdown = (e) => {
    advClockDragging = true;
    const t = advClockPointTick(e);
    if (t != null) {
      advSleepClock.target = t;
      advClockRefresh();
    }
  };
  /* 拨针拖拽(pointer 事件, 触屏/鼠标同源): down 开拖 + move 现算 + up 收。
     监听句柄随单例透出(cleanup 摘除)——window 全局挂接每次重建都净堆一对,
     不摘会无限累积(守卫使旧监听幂等, 但同帧重复重绘) */
  const onMove = (e) => {
    if (!advClockDragging) return;
    const t = advClockPointTick(e);
    if (t != null) {
      advSleepClock.target = t;
      advClockRefresh();
    }
  };
  const onUp = () => {
    advClockDragging = false;
  };
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }
  document.body.appendChild(root);
  root.style.display = 'none';
  return {root, box, cv, read, onMove, onUp};
}

function advSleepClockOpen(x, y, z) {/* 开拨盘(怪圈已过): 缺省拨到清晨(tick 0)=MC 一键跳夜的正典等价 */
  advSleepClock.on = true;
  advSleepClock.target = 0;
  advSleepClock.x = x;
  advSleepClock.y = y;
  advSleepClock.z = z;
  if (!advClockDom) advClockDom = advClockBuild();
  advClockDom.root.style.display = 'flex';
  ADV.panelOpen = true; /* 复用面板门卫: onMouse 挖/放/打与 TNT/蓄力全关(顶层判 panelOpen) */
  advFreeMouse(); /* 放鼠标拨针(解锁不弹菜单: onMenu 有面板守卫) */
  advClockRefresh();
  advSpeak('想睡到什么时候呀？');
}

function advSleepClockClose() {/* 收拨盘(✕/Tab/onKey 共用): 状态同步 + 回锁 */
  if (!advSleepClock.on) return;
  advSleepClock.on = false;
  if (advClockDom) advClockDom.root.style.display = 'none';
  ADV.panelOpen = false;
  advRelock();
}

function advSleepClockConfirm() {/* 「睡觉」: 收拨盘 → 开转场(醒来时刻随行, 唤醒沿跳到点) */
  advSleep.on = true;
  advSleep.t = 0;
  advSleep.target = advSleepClock.target;
  advSleep.x = advSleepClock.x;
  advSleep.y = advSleepClock.y;
  advSleep.z = advSleepClock.z;
  advSleepClockClose();
  advMineStop(); /* 蓄力中则收手(黑屏期不再挖) */
  advSpeak('呼——呼——'); /* 鼾声(§7.2) */
  advFadeSet(0); /* 接管遮罩: 从全透开始渐黑 */
}

function advTrySleep(hit, lookId) {/* 点击床(§7.2 时钟改版, 挖掘左键与轻点/右键共用入口): 怪圈纯函数
   advSleepCheck(床边 8 格无怪; 夜窗已撤销——拨盘本身就是选时刻)不过 → toast;
   过 → 开时钟拨盘(确认才开转场)。两格床改版: 床头 53/床尾 69 任一半可睡。
   返回 true=消费了本次点击(不放不挖) */
  if (!hit || (lookId !== B_BED && lookId !== B_BED_FOOT)) return false;
  if (advSleep.on || advSleepClock.on) return true; /* 转场/拨盘中重复点击吞掉(输入另由 onMouse 顶层门挡) */
  const mobs = Mobs.list().map((m) => ({x: m.pos.x, z: m.pos.z, dead: m.dead, gone: m.gone,
    passive: !!(m.cfg && m.cfg.passive)})); /* 快照采集: 牧场动物 passive 不拦(F4 口径) */
  const chk = advSleepCheck(mobs, hit.x + 0.5, hit.z + 0.5);
  if (!chk.ok) {
    advToast('👾 附近有怪物，睡不着');
    return true;
  }
  advSleepClockOpen(hit.x, hit.y, hit.z);
  return true;
}

/* 点击门开关 → kit 薄转发(左键/⛏️键空手专属, 2026-11-04 拆门票: 此前左右两条链
   都走开关, 蓄力挖掘永远进不去=门拆不掉; 现口径左键=开关/右键=拆, 对门不再进蓄力) */
function advTryDoor(hit, lookId) {
  return advPlaceKit.tryDoorToggle(hit, lookId);
}

/* 右键/触屏轻点拆门(2026-11-04 用户票「左键是开关门, 右键可以拆掉门, pad 对应
   两键」——轻点=aimClick(2) 同路拆除, ⛏️键空手=aimClick(0) 同路开关): 命中门
   任一半 → kit breakBlock 破坏结算一条链(pairedBreakApply 配对整扇回收 ×1+
   记账+掉落, 与蓄力挖到点同一出口, 不造第二份规则)。返回 true=消费了本次点击 */
function advTryDoorRemove(hit, lookId) {
  if (!hit || !advIsDoor(lookId)) return false;
  advPlaceKit.breakBlock(hit.x, hit.y, hit.z, lookId, {drops: true});
  advToast('🚪 门拆下来啦');
  return true;
}

/* ============================================================
   下界相位·切图装配 (docs/nether-merge-design.md §3.3 泛化, 票据 T6) —
   切图/切界/天空调色板/光束/传送触发
   ------------------------------------------------------------
   nether 模式退役后, 下界 = 探险模式内部 phase(D1); T6 又把两界机制泛化
   为 N 图: advDim('overworld'|'nether') 之上的 advMap(home/desert/snow/
   swamp) 管四张主世界图, nether 期间保持最后主世界图。维度/地图态与按图
   分桶 edits 在文件头 advSceneEdits 段; 门框建场/内口判定/放置校验/出口
   折算纯核心在 adventure-core 下界段(ADV_PORTAL/ADV_NETHER 等), 地图行
   数据在 adventure-maps-core(ADV_MAPS)。本段只做装配: 换桶→重装场景
   (地图行 build+当前桶重放→门体建场)→调色板→清场→出生→站点重扫→节拍器复位→
   光束重锚一条链, 以及 update 内的传送触发节拍(地图门站桩/nether 门即时分流, T7 装配见下「地图门」段)。
   ============================================================ */

/* ---------- 下界方块段 id 集中解析(精简装载守卫, mode-kit typeof 先例) ----------
     旧 Node 装载序(test/adventure-mode.test.js 的 vm api)可能没铺下界常量——
     typeof 取值缺省 0(方块 id ≥1, 永不命中=传送机制整体静默停用), 浏览器与
     全量装载(test/adventure-nether.test.js)拿到真值 */
const ADV_B = {
  portal: (typeof B_PORTAL !== 'undefined') ? B_PORTAL : 0,
  portalDim: (typeof B_PORTAL_DIM !== 'undefined') ? B_PORTAL_DIM : 0, /* 熄门微光门面(不可触发, id 异于 B_PORTAL) */
  obsidian: (typeof B_OBSIDIAN !== 'undefined') ? B_OBSIDIAN : 0,
  netherrack: (typeof B_NETHERRACK !== 'undefined') ? B_NETHERRACK : 0,
  glowstone: (typeof B_GLOWSTONE !== 'undefined') ? B_GLOWSTONE : 0,
  brick: (typeof B_NETHER_BRICK !== 'undefined') ? B_NETHER_BRICK : 0,
  spawner: (typeof B_SPAWNER !== 'undefined') ? B_SPAWNER : 0, /* 怪物巢穴之心(den-nest D9; 精简装载缺 0=入口判定静默) */
};

/* ---------- 天空(主世界口径; 下界/副本天穹在维度行 ADV_DIMS[].sky) ----------
     维度天穹参数走维度注册表(2026-10-30 迁出本文件); 纯渲染态, Node/无渲染
     场景静默跳过; 日月天体显隐归 dayCycleOn(维度行不置位即隐藏) */
const ADV_SKY_OVER = {color: 0x8fc7ff, fogNear: 90, fogFar: 230, sunI: 0.75};
/* 下界/副本天穹参数已迁维度行 ADV_DIMS[].sky(js/adventure-dims-core.js, 2026-10-30) */
function advApplySky(k) {
  if (typeof scene === 'undefined' || !scene.fog) return;
  scene.background.set(k.color);
  scene.fog.color.set(k.color);
  scene.fog.near = k.fogNear;
  scene.fog.far = k.fogFar;
  if (typeof sun !== 'undefined') sun.intensity = k.sunI;
}

/* ---------- 〔边界转正·T7〕边界天/雾渐变编排（T7 转正收编, 2026-11-06 定稿） ----------
   只走既有缝, 不另开直写通道: 天/雾色经 world.js setSkyBase 换白日端点——
   昼夜插值仍归 applyDaylight(渐变与昼夜切换不打架的结构保证); 雾距是
   advApplySky 的私产口径(只写 scene.fog.near/far, 不碰颜色)。混合色/雾浓度
   由 adventure-core 的 advEdgeSkyAt 纯函数算(home 图专属: 下界/副本与他图
   不跑; 他图/退场的天色复位由 advApplyMapPalette/advMapRowCleanup 既有链负责)。
   雾浓度→雾距映射: home 全量 near90/far230 ↔ 全雾 near4/far36, 中间线性。 */
function advEdgeSkyQ8(v) {/* 天/雾色 8bit 量化档(P5②共用): 旧字符串键的逐通道
  档位原样保留(8bit 色档/百分位雾档), 只换键表示不换档 */
  return Math.round(v * 255);
}
let advEdgeSkyKeyHi = null; /* P5②量化键·高 31bit: 天色 RGB8×3(24bit)×128 + 雾百分位 7bit。
  七通道全打包需 55bit, 超 JS number 2^53 精确域(3.6e16 > 9.0e15, 该量级 ULP=8 会让
  相邻键碰撞=同值误判漏写), 拆 Hi/Lo 双 number(均 ≤2^31 严格精确)保「七通道元组 ↔
  键对」双射 */
let advEdgeSkyKeyLo = null; /* P5②量化键·低 24bit: 雾色 RGB8×3 */
advSessionResets.push(() => {
  advEdgeSkyKeyHi = null;
  advEdgeSkyKeyLo = null;
}); /* 会话复位: 双量化键复位(重进首帧必写——上局可能停在带内, 按键跳写会漏掉
   首帧渐变; P5②拆双键双复位; 原 init/cleanup 手抄) */
function advEdgeSkyTick() {
  if (advDim !== 'overworld' || advMap !== 'home') return;
  if (typeof setSkyBase !== 'function' || typeof scene === 'undefined' || !scene.fog) return;
  const m = advEdgeSkyAt(Math.floor(pos.x), Math.floor(pos.z));
  /* P5 可选优化②量化键零分配: 旧「每帧 q 闭包 + 7 通道 round + 字符串拼接」
     改整数对比较, 每帧键分配归零(腹地帧连 m 都走 P5① 共享常量=全帧零分配);
     量化档位逐通道不变 → 同值不重写的 memo 判定与旧字符串键逐位等价(双射)。 */
  const keyHi = ((advEdgeSkyQ8(m.sky[0]) * 256 + advEdgeSkyQ8(m.sky[1])) * 256 +
    advEdgeSkyQ8(m.sky[2])) * 128 + Math.round(m.fog * 100);
  const keyLo = (advEdgeSkyQ8(m.fogC[0]) * 256 + advEdgeSkyQ8(m.fogC[1])) * 256 +
    advEdgeSkyQ8(m.fogC[2]);
  if (keyHi === advEdgeSkyKeyHi && keyLo === advEdgeSkyKeyLo) return;
  advEdgeSkyKeyHi = keyHi;
  advEdgeSkyKeyLo = keyLo;
  setSkyBase(m.sky, m.fogC);
  scene.fog.near = Math.round(90 + (4 - 90) * m.fog);
  scene.fog.far = Math.round(230 + (36 - 230) * m.fog);
}

/* ---------- 地图行换装与调色板(T6) ----------
     advApplyMapRow: 池/常量视图/巢穴计时器一次换装(T2 通道唯一入口);
     advApplyMapPalette: 行 palette 的天/水色基准——天基色经 world.js 的
     setSkyBase 缝(昼夜插值仍走 Daylight/applyDaylight, 只换白日端点,
     设计 §2.1), 水色写 BLOCKS[B_WATER].all(纯色方块, 须在 loadScene 前
     换——网格重建烘色), 雾距/日光沿用主世界口径。home 行与全局缺省逐字节
      同值(观感零变化); 维度不走此缝(ADV_DIMS[].sky 口径不变) */
function advApplyMapRow(row) {
  advMapRow = row;
  ADV.nests = row.nests; /* 常量视图跟行(测试面 ADV.nests 与池权威一致) */
  advNestT.length = row.nests.length; /* 计时器随行伸缩(每图巢数不同) */
  advNestT.fill(0); /* 节拍器复位: 进图重播=全清后 60s 再刷口径 */
  advNestLitPrev.length = row.nests.length; /* 平息沿账本随行伸缩(T-FOR-05) */
  advNestLitPrev.fill(-1); /* 全部未武装: 首拍对表, 不误触跨沿 */
  advNestMobs.length = 0; /* 巢怪引用账清(行换装后旧世界引用不残留, 卸载扫描卫生) */
}
function advApplyMapPalette(row) {
  if (typeof setSkyBase === 'function') setSkyBase(row.palette.sky);
  BLOCKS[B_WATER].all = row.palette.water.slice();
  const c = row.palette.sky;
  const skyHex = (Math.round(c[0] * 255) << 16) | (Math.round(c[1] * 255) << 8) | Math.round(c[2] * 255);
  advApplySky({color: skyHex, fogNear: ADV_SKY_OVER.fogNear,
    fogFar: ADV_SKY_OVER.fogFar, sunI: ADV_SKY_OVER.sunI});
}
function advMapRowCleanup() {/* 退场复位(T6): 图账本/行视图/调色板归缺省——home 行与
    全局缺省逐字节同值, 天基色缝归 null, 雾距/日光回主世界口径(观感零残留) */
  advMap = 'home';
  advApplyMapRow(ADV_HOME_ROW);
  if (typeof setSkyBase === 'function') setSkyBase(null);
  BLOCKS[B_WATER].all = ADV_WATER_ALL_DEFAULT.slice();
  advApplySky(ADV_SKY_OVER);
}

/* ---------- 传送门紫色光束(常驻动效): 特效唯一入口 Fx.portalBeam ----------
     多门多束(advBeamHs 句柄清单); 锚定 = 下界/副本回程门(固定坐标) + home 巢穴
     之门(advDenDoor 查表, 建场件不在 edits) + 地图门建场(建场件) + 当前桶 edits
     里值===B_PORTAL 的格子(玩家门只以 edits 形态存在)——按 z 分组、同 z 相邻
     x 连续段为一个内口(内口 4×5 全格是门面, min-x/min-y 各退 1 即门基)。
     切界先全清再重锚; Node/fake Fx 无入口时句柄为 null 占位, remove 无害 */
let advBeamHs = []; /* 当前界的光束句柄(Fx.portalBeam 返回值; null=无渲染环境) */
function advBeamAdd(by, px, pz, mw, mh) {/* 单门一束(束心=门基宽中点/内口底/门面
    z+0.5); 内口宽高缺省=下界门(ADV_PORTAL.w-2 × h-2), 巢穴之门 2×2 小面显式
    传实宽高(px=门框左沿, px+mw/2+1 即门面中点——下界门 mw=4 时即旧式
    px+ADV_PORTAL.w/2, 既有调用点零改动) */
  const w = mw === undefined ? ADV_PORTAL.w - 2 : mw;
  const h = mh === undefined ? ADV_PORTAL.h - 2 : mh;
  advBeamHs.push(Fx.portalBeam ? Fx.portalBeam(px + w / 2 + 1, by + 1, pz + 0.5,
      {w: w, h: h}) : null);
}
function advBeamAddX(by, px, pz) {/* x 平面门一束(〔世界边界·T8〕advBeamAdd 转置镜像):
    Fx.portalBeam 是竖直光柱(boltBox 缩放柱体, x/z 对称无朝向), 锚点按转置
    (px+0.5, by+1, pz+w/2+1) 落在门面中线上即可 */
  const w = ADV_PORTAL.w - 2; const h = ADV_PORTAL.h - 2;
  advBeamHs.push(Fx.portalBeam ? Fx.portalBeam(px + 0.5, by + 1, pz + w / 2 + 1,
      {w: w, h: h}) : null);
}
function advBeamsClear() {/* 全清(切界/cleanup): 悬空句柄再 remove 无害 */
  for (const h of advBeamHs) if (h && Fx.removeBeam) Fx.removeBeam(h);
  advBeamHs.length = 0;
}
function advBeamsRelayout() {/* 重锚当前界全部门: 下界/副本回程门(基座, 不在 edits) +
    home 巢穴之门(查表派生) + 地图门建场(建场件, 不在 edits) + edits 扫描 */
  if (advDim === 'nether') {
    advBeamAdd(ADV_NETHER.ground, ADV_NETHER.portal.px, ADV_NETHER.portal.pz);
  } else if (advDim === 'den') {
    advBeamAdd(ADV_DEN.ground, ADV_DEN.gate.px, ADV_DEN.gate.pz); /* 副本回程裂隙门(常亮) */
  } else {
    for (const g of advMapRow.gates) {
      if (!advGateLit(g)) continue; /* 亮门才有束(熄门无门面) */
      if (advGateIsX(g)) advBeamAddX(ADV_GROUND, g.px, g.pz); /* x 平面门: 锚点转置 */
      else advBeamAdd(ADV_GROUND, g.px, g.pz);
    }
    /* 巢穴之门(2026-10-30 巢穴观感票补束): 建场直写不在 edits 也不在地图门表——
       advDenDoor 查表派生(单一权威, 巢门坐标不抄第二份; home 图限定与
       advPortalTick 认领同口径), 2×2 面束宽高显式传实值(缺省=下界门 4×5) */
    if (advMap === 'home' && ADV_B.portal) {
      advBeamAdd(advDenDoor.y1 - 1, advDenDoor.x1 - 1, advDenDoor.z,
          advDenDoor.x2 - advDenDoor.x1 + 1, advDenDoor.y2 - advDenDoor.y1 + 1);
    }
  }
  const cols = new Map(); /* z → 门面格清单 [{x,y}...] */
  for (const [k, v] of advStore.journal.edits) {
    if (v !== ADV_B.portal) continue;
    const p = k.split(',');
    const z = +p[2];
    if (!cols.has(z)) cols.set(z, []);
    cols.get(z).push({x: +p[0], y: +p[1]});
  }
  for (const [z, pts] of cols) {
    const xs = [...new Set(pts.map((q) => q.x))].sort((a, b) => a - b); /* 同列 5 格去重 */
    let start = 0;
    for (let i = 1; i <= xs.length; i++) {/* 相邻 x 连续段 = 一个内口(两门紧贴时正确分束) */
      if (i < xs.length && xs[i] === xs[i - 1] + 1) continue;
      let minY = Infinity;
      for (const q of pts) if (q.x >= xs[start] && q.x <= xs[i - 1] && q.y < minY) minY = q.y;
      advBeamAdd(minY - 1, xs[start] - 1, z); /* 门基 = 内口 min-x/min-y 各退 1 */
      start = i;
    }
  }
}

/* ---------- 地图门(票据 T7/T9, 设计稿 §4): 建场/绑定/解锁读 ----------
     〔世界边界·T9〕home 三扇门阵退役(拍板 7: 边缘传送是去远征图的唯一入口)
     ——现仅远征图单回程门(home 行 gates 恒空数组, 下方循环天然零命中; 查表
     机制保留, 旧档与「门体不进 edits 账本」口径不变)。
     门→目标图的绑定 = 当前地图行 gates 固定坐标表(ADV_MAPS 各行, T4 权威);
     门体是建场件(setBlockRaw 直写不记账, 与 nether 回程门同款互锁口径——
     每次装场重建同一份, 门体不进 edits 账本); 解锁读任务档 counts 键
     (advMapUnlocked, 开放仪式归 T8); 门框/门面方块走「声明式不可破坏」
     (无 hard 字段, 蓄力链给 advMineHardText 儿童话术——nether 门先例) */
function advGateLit(g) {/* 门亮否: 目标图解锁(回程门 to=home 恒亮); 纯读任务档 */
  return advMapUnlocked(g.to, ADV.quest.counts);
}
function advGateIsX(g) {/* 门面法线 ±x 的门(face east/west, 〔世界边界·T8〕):
    沼泽东缘回程门走 advPortalFrameX 转置镜像; face 缺省=z 平面 */
  return g.face === 'east' || g.face === 'west';
}
function advGatesBuild() {/* 当前图门建场(loadScene 基座段收尾, 不记账): 远征图单
    回程门(home 行 gates 恒空数组〔世界边界·T9〕, 循环天然零命中); 熄门立框+
    **暗紫微光门面**(2026-10-27 用户拍板: 从「只立框空洞黑」改为 B_PORTAL_DIM——
    读得出「这是传送门, 只是还没开」; 无 portal 旗标且 id 不同, advInPortal
    天然不命中=「不可触发」口径不变), T8 点亮仪式以 B_PORTAL 原位覆写换装
    门体才「长亮脸」。
    ADV_B.portal=0(精简装载守卫)时整体静默——门体核心引用下界方块常量 */
  if (advDim !== 'overworld' || !ADV_B.portal || !ADV_B.obsidian) return; /* 非主世界无门(副本回程门/下界回程门在 advSetDim 建场段) */
  for (const g of advMapRow.gates) {
    const lit = advGateLit(g);
    (advGateIsX(g) ? advPortalFrameX : advPortalFrame)((x, y, z, id) => {
      if (id === ADV_B.portal && !lit) {
        if (ADV_B.portalDim) setBlockRaw(x, y, z, ADV_B.portalDim); /* 熄门: 门面降级微光 */
        return;
      }
      setBlockRaw(x, y, z, id);
    }, ADV_GROUND, g.px, g.pz); /* 全部门恒经典下界建材(g.look 随 T9 门阵退役
      删除); 门面平面按 face 分派(x 平面门走转置镜像——修波次一过渡态: 沼泽门
      (154,70) 若仍走 z 平面会写到 x=160 越界行) */
  }
}
function advGateAt(x, z) {/* 门包围盒查表(advInPortal 命中后): 玩家脚格落在当前行
    某扇门的门面平面 → 返回该门 {to,px,pz}; 未命中返回 null = 玩家自放的
    nether 门(保持 D6 即时语义)。z 平面门: fx∈门框 6 宽且 fz=门面 z; x 平面门
    (face east/west, 转置镜像): 恰好对调——fx=门面 x 且 fz∈门框 6 宽(组 8 钉的
    镜像谓词契约 fx===g.px && fz∈[pz, pz+ADV_PORTAL.w−1]) */
  if (advDim !== 'overworld') return null;
  const fx = Math.floor(x); const fz = Math.floor(z);
  for (const g of advMapRow.gates) {
    if (advGateIsX(g)) {
      if (fx !== g.px) continue; /* 门面是单 x 平面(advPortalFrameX 口径) */
      if (fz >= g.pz && fz <= g.pz + ADV_PORTAL.w - 1) return g;
      continue;
    }
    if (fz !== g.pz) continue; /* 门面是单 z 平面(advPortalFrame 口径) */
    if (fx >= g.px && fx <= g.px + ADV_PORTAL.w - 1) return g;
  }
  return null;
}

/* ---------- 上界怪播种/实体回调重挂(init 与切界共用) ----------
     Mobs.clear/Drops.clear 会解除死亡/收集回调(与实例同生命周期)——切界清场
     后必须重挂, 回挂在 init 与 advSetDim 是同一份(单一实现) */
function advEntitiesClear() {/* 实体清场件(原 sceneLeave/init/cleanup 三处手抄收编):
    怪/掉落/箭/雪球/弩箭五池一并清 + 地上丢弃件收回包(零损失红线)。执行序=
    原三处手抄的共同序(Mobs → reclaim → Drops → 箭/雪球/弩箭)。引擎回调重挂
    (advHookEntityCbs)不进件: 三口时机各异——sceneLeave 立即重挂 / init 延后
    重挂 / cleanup 退场不挂(下一口按需) */
  Mobs.clear(); /* 清怪+解除击杀回调(与实例同生命周期, 重挂见下 advHookEntityCbs) */
  advReclaimThrown(); /* 丢弃件收回包(零损失红线: 扔下的宝贝不蒸发) */
  Drops.clear(); /* 清掉落物+解除收集回调 */
  advArrows.clear();
  advSnowballs.clear(); /* 雪球(T9: 双实例清场纪律) */
  advBolts.clear(); /* 玩家弓箭(弓物品化: 三实例清场纪律) */
}
function advHookEntityCbs() {
  Mobs.onDeath((m) => {/* 击杀掉落链路(D6): 掷骰→逐条 spawn(尸体落点上方 0.8)。
      F4 牧场记账并进同一回调: 初始畜挂清单索引(死畜账只增不减), 繁育畜按
      __bredRef 从繁育账除名(种群收缩)——掉落与落账同帧。
      每日副本守卫尸账并进此处(D20): __denGuard=守卫表序, 阵亡即入档——
      同日重进不复活(任何死法都算, 不只亲手击杀) */
    if (m.__denGuard != null && advDenDaily && advDenDaily.deadGuards.indexOf(m.__denGuard) < 0) {
      advDenDaily.deadGuards.push(m.__denGuard);
    }
    const bucket = advLivestockAll[advMap];
    if (m.__livestockIdx != null && bucket.dead.indexOf(m.__livestockIdx) < 0) {
      bucket.dead.push(m.__livestockIdx);
      delete bucket.sheared[m.__livestockIdx]; /* 死畜剪毛账一并销(索引不再生成, 账不留孤儿) */
      advStore.touch();
    }
    if (m.__bredRef) {/* 繁育畜死亡 = 繁育账除名(生态恢复 §2; 不进死畜索引——初始清单推导不含它) */
      const bi = bucket.bred.indexOf(m.__bredRef);
      if (bi >= 0) bucket.bred.splice(bi, 1);
      advStore.touch();
    }
    if (m.__golem) {/* 傀儡死亡销账(mob-crafting D6 拍板③): 桶除名——当天/跨档均不再
       复活; 掉落走 MOB_DROPS.golem 既有行(铁锭 3~5: 净亏 36 锭成本 → 遗物 4 锭,
       天然无刷铁漏洞); 家锚匹配=桶条目键(锚唯一) */
      const arr = advGolemsAll[advSceneKey()];
      const gi = arr.findIndex((g) => g.x === m.__golemHome.x && g.z === m.__golemHome.z);
      if (gi >= 0) arr.splice(gi, 1);
      advStore.touch();
    }
    for (const s of advDeathDrops(m)) {
      if (m.__sheared && s.id === 'wool') continue; /* 剪过毛的羊身上没毛可掉(MC 口径; 肉照掉) */
      Drops.spawn(s.id, s.n, s.x, s.y, s.z);
    }
  });
  Drops.onCollect((id, n, dur) => {/* 收集并线(T12×T14): 入包/镜像/逐件 toast(T12) → 3s 合并播报窗(T14) */
    if (!advOnCollect(id, n, dur)) return false; /* 满包拒返 false → 1.2s 冷却重试(D6) */
    advPickBuf.set(id, (advPickBuf.get(id) || 0) + n); /* 并入 3s 合并播报窗 */
    advPickT = ADV_PICKUP_WINDOW;
  });
}
function advSeedMapMobs() {/* 主世界怪播种(T6 行化): 当前行巢穴首刷 + 牲畜(仅
    home 行 herds——初始清单按死畜账跳过已杀(不重生 MC 口径), 繁育账逐条重播:
    跨天成年/当日幼崽重挂成长计时) + swamp 行女巫小屋常驻(家锚=小屋位,
    收队不流浪); init 与切图/回界共用同一份(单一实现) */
  if (!advNestDimOk()) return;/* 维度门罩全函数: 巢穴段 + 牲畜/女巫段(直调缝在副本
      面全惰, N15 尾断言口径——牲畜若不圈门会在 den 直调时重播 +10); 巢穴循环
      内另有 near 哨兵分流 */
  if (advDim === 'overworld') {/* 巢穴段维度门(T-FOR-05 N15 钉: 副本面不播主世界巢;
      near 行不 seed 只武装首刷哨兵(-1=进带当拍即播), 无 near 行进场即刷=现状四巢/黑巢 */
    for (let i = 0; i < advMapRow.nests.length; i++) {
      if (advMapRow.nests[i].near == null) advSpawnNest(i);
      else advNestT[i] = -1;
    }
  }
  if (advMapRow.livestock === 'herds') {
    const bucket = advLivestockAll[advMap];
    const today = advTodayOrd();
    const spots = advLivestockSpots();
    for (const e of advLivestockPlan()) {
      if (bucket.dead.indexOf(e.idx) >= 0) continue;
      const m = Mobs.spawn(e.type, e.x, e.z, {yaw: 0});
      m.__livestockIdx = e.idx; /* 模式私有挂件(Mobs 许可) */
      if (e.type === 'sheep' && advWoolSeed(m, bucket.sheared[e.idx])) {
        delete bucket.sheared[e.idx]; /* 离场期间已跨天长回: 销账(矿位回填同款卫生) */
        advStore.touch();
      }
    }
    for (let bi = 0; bi < bucket.bred.length; bi++) {/* 繁育畜重播(位置不存档, 回群位锚点) */
      const b = bucket.bred[bi];
      const spot = spots[advBreedHerdOf(b.k) % spots.length];
      const m = Mobs.spawn(b.k, spot.x + 0.5 + (bi % 3) * 0.8, spot.z + 0.5, {yaw: 0});
      m.__bredRef = b;
      if (b.k === 'sheep' && advWoolSeed(m, b.sheared)) {
        delete b.sheared; /* 同上: 离场期间已长回(繁育畜账挂条目上, 销字段) */
        advStore.touch();
      }
      if (!advBabyAdult(CampCore.dayIndex(b.b), today)) {/* 当日出世: 幼崽形态重挂成长计时 */
        m.__baby = true;
        m.__babyT = ADV_BABY_GROW_S;
        Mobs.scaleTo(m, ADV_BABY_SCALE);
      }
    }
  }
  if (advMapRow.witchHut) {/* 常驻女巫: 小屋室内落位(地板 y+1, groundTop 会量到屋顶) */
    const w = Mobs.spawn('witch', advMapRow.witchHut.x + 0.5, advMapRow.witchHut.z + 0.5, {yaw: Math.PI});
    w.pos.y = ADV_GROUND + 5; /* 小屋地板 y=GROUND+4, 站立位在其上(Mobs 许可直写) */
    w.__nightHome = {x: advMapRow.witchHut.x, z: advMapRow.witchHut.z}; /* 家锚复用夜怪缝 */
  }
}
function advNightReset() {/* 夜怪账本对齐当下(昼夜 D5): 节拍器归零 + 入夜/黎明跨沿
    账本取当下值(重进/回上界夜里不补播「天黑了」, 明侧不误触黎明清场);
    涌出节拍器同拍归零(黑巢涌出与环带同一夜门) */
  advNightT = 0;
  advEruptT = 0;
  advWasNight = Daylight.isNight(dayTime);
  advDawnLit = advDawnSweep(dayTime);
}

/* ---------- 场景 BGM 情绪(2026-10-27 换曲) ----------
   mode-registry 的 adventure 是基线; 真正播什么由维度×昼夜决定:
   下界/副本=维度行 mood · 上界夜=night · 上界昼=adventure(纯映射
   advMusicMood 在 adventure-dims-core 读维度行)。advMood 是已报给 AudioMixer 的缓存 — 同值不重复报,
   换值才触发 1.2s 淡出 + 1.5~4s 后新曲。 */
let advMood = null; /* null = 本场尚未同步(首帧 update 必报一次) */
advSessionResets.push(() => {
  advMood = null;
}); /* 会话复位: 场景曲缓存清(下一场重新同步, 不把本场缓存带出去) */
function advSyncMood() {
  const m = advMusicMood(advDim, Daylight.isNight(dayTime));
  if (m === advMood) return;
  advMood = m;
  AudioMixer.setMood(m);
}

/* ---------- 熔炉图/界键(D14 泛化, T6): nether 'n|'/远征图各带前缀, home 键不前缀 ----------
     参照 nether 合并的 'n|' 先例: 各图炉位互不串档; home(=两界时代的上界)不
     前缀 → 旧档天然兼容。**前缀知识单份在 ADV_FURN_PREFIX**(审查修复 S2: 正则/
     场景数组原先各持一份字面量, 加第五张图要改三处——两处派生物全部从表派生) */
const ADV_FURN_PREFIX = {home: '', desert: 'd|', snow: 's|', swamp: 'w|', nether: 'n|', den: 'k|', town: ''};
const ADV_FURN_PREFIXED = Object.keys(ADV_FURN_PREFIX) /* 带前缀场景清单(表派生, 长度序同表序) */
    .filter((s) => ADV_FURN_PREFIX[s])
    .sort((a, b) => ADV_FURN_PREFIX[b].length - ADV_FURN_PREFIX[a].length);
function advFurnKey(x, y, z) {/* 方块坐标 → 当前场景的炉态键(开炉/建炉/退炉全走此) */
  return ADV_FURN_PREFIX[advSceneKey()] + blockKey(x, y, z);
}
function advFurnPos(k) {/* 炉态键 → 方块坐标(退料落点/火焰挂点解析; 剥图/界前缀再拆三段) */
  const rx = new RegExp('^(?:' + /* 前缀正则从表派生(审查修复 S2): 加图只改表一处 */
      ADV_FURN_PREFIXED.map((s) => ADV_FURN_PREFIX[s].replace('|', '\\|')).join('|') + ')');
  const p = k.replace(rx, '').split(',');
  return {x: +p[0], y: +p[1], z: +p[2]};
}
function advFurnKeyDim(k) {/* 炉态键属于哪个场景(火焰挂载门禁/核销消费) */
  for (const s of ADV_FURN_PREFIXED) {
    if (k.slice(0, ADV_FURN_PREFIX[s].length) === ADV_FURN_PREFIX[s]) return s;
  }
  return 'home';
}
function advFurnaceSettle(sceneKey) {/* 炉态核销(参照 decode 侧 advFurnaceValid「非法
    整条拒收」口径): 该场景炉键在场景重放后块已不是 B_FURNACE(手工改档/旧档
    错位) → 炉态丢弃; 他图/界键留到进那张图建场后再核 */
  for (const k of [...advFurnaces.keys()]) {
    if (advFurnKeyDim(k) !== sceneKey) continue;
    const p = advFurnPos(k);
    if (getBlock(p.x, p.y, p.z) !== B_FURNACE) advFurnaces.delete(k);
  }
}

/* ---------- 篝火重放对账 (T-C5, campfire-spec §3.8: 重放后一次完成, 双向宽容) ----------
    与炉态核销(advFurnaceSettle)同段同拍四处挂: init/切图/切界两分支。对账体:
    lit=扫当前场景桶收燃烧态(campfire 全为玩家放置, edits 全量权威) → 纯函数
    advCampfiresReconcile 三清单 → 灌装(缺账补满孩子不亏/僵账核销/keep 留);
    随后当前场景燃烧格逐格 sim 重注册(readd, §3.8 验收=注册数对齐燃烧块数)
    +特效重开(fx.open, C9 评审 SPEC-3 移交)。调用点恒在 loadScene 重放之后
    (sim 已随清场清空)。 */
function advCampfireSettle(sceneKey) {
  advCampfires.simClear(); /* sim 侧注册已随 loadScene 清场: 登记册作废, 其后 readd 全数重挂 */
  const lit = new Set();
  const prefix = ADV_FURN_PREFIX[sceneKey]; /* lit 灌台账规范键形(带本场景前缀):
      edits 桶键=裸键(blockKey), 台账键=带前缀(D14 同源)——键形对齐归本缝,
      纯函数只按键体比较(advCampfiresReconcile 契约) */
  for (const [k, v] of advSceneEdits[sceneKey]) {
    const id = (v && typeof v === 'object') ? v.id : v; /* 流体格 {id,lv} 双通道解包 */
    if (id === B_CAMPFIRE) lit.add(prefix + k);
  }
  const r = advCampfiresReconcile(advCampfires.map, {
    lit,
    sceneOf: (k) => advFurnKeyDim(k) === sceneKey, /* 布尔闭包: 跨图键不入三清单 */
  });
  for (const [k, e] of r.plant) advCampfires.map.set(k, e); /* 在世无账=补满(直灌对偶形, 键形已对齐台账) */
  for (const k of r.drop) advCampfires.map.delete(k); /* 在账无世=僵账核销 */
  for (const [k, e] of advCampfires.map) {
    if (advFurnKeyDim(k) !== sceneKey) continue; /* 他图条目: 进那张图再核(炉键同口径) */
    advCampfires.readd(e.x, e.y, e.z); /* 气流柱重挂(presence+登记册幂等) */
    advCampfireFx.open(e.x, e.y, e.z); /* 特效重开(T-C9 句柄制 open 幂等, C9 评审
       SPEC-3 移交本票接线): 读档/切图回场后燃烧格发射器在位; 熄灭态格不在
       台账=天然零开; 渐起语义归 fx 侧(重开走其实现口径, 本缝不钉速率) */
  }
}

/* ---------- 切图/切界(D8/D10/D11 泛化, §3.3 + 票据 T6) ----------
     换装共通清单抽 advSceneLeave(nether 合并既有清单照抄扩位): 换桶→清蓄力/
     TNT 判定/炉面板/光束/火焰/转体(spinner)/树苗计时/引信→清怪清掉落清箭→
     重挂实体回调。
     advSetDim 切维度(nether 期间 advMap 保持最后主世界图), advSetMap 切主世界
     图(T7 的地图门站桩触发器接此; 本票可被测试直调) */
function advSceneLeave() {/* 离开当前场景的共通清单: 世界无关观感/实体/计时一次清空 */
  advStore.journal.edits = advSceneEdits[advSceneKey()]; /* 换桶: mark/flush 动态查 J.edits, 记账/重放/落盘自动跟桶 */
  advMineStop(); /* 蓄力目标在旧世界: 清零(准星跨世界无意义) */
  advTntReset(); /* TNT 短按判定同上 + 已点燃引信一并清(TNT 链子系统件, init/cleanup 注册表共用) */
  if (advFurnace.isOpen()) advFurnace.close(); /* 炉面板绑定旧场景炉: 先收 */
  advBeamsClear(); /* 光束句柄全清再重锚(旧世界的束不跨场) */
  advFlamesClear(); /* 炉口火焰 Sprite 同理(炉态随档跨场保留, 观感不跨) */
  /* 转体清场(T-SPINNER-LEAK, 旧世界的转体不跨场): 镇风车叶片 mesh 只在
     townBuild 的 spinner case 注册挂 scene, 离场一律排空注册表并卸载旧
     mesh(scene.remove+geometry/material dispose 收口在此——SpinnerCore
     纯核只交引用); 与 advBeamsClear「旧世界的束不跨场」同原则。写法照抄
     townBuild 现存 drain 循环(那里自留重入护栏不删); 装具域无 SpinnerCore/
     scene 时零副作用。 */
  if (typeof SpinnerCore !== 'undefined') {
    for (const s of SpinnerCore.drain()) {
      if (typeof scene !== 'undefined') {
        scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        if (s.mesh.material && s.mesh.material.dispose) s.mesh.material.dispose();
      }
    }
  }
  advSaplings.clear(); /* 树苗计时不跨场(进图重扫重建, 防旧图坐标在新图长树——串档事故) */
  advTreeRegen.clear(); /* 凋零树位恢复计时同不跨场(同款串档防线) */
  advEntitiesClear(); /* 实体五池清+丢弃件收回包(不跨场: 门只渡人——下界无怪,
     回主世界重播; 零损失红线见件内注释) */
  advHookEntityCbs(); /* clear 解除回调: 重挂(击杀掉落/收集并线, init 同一份) */
}
function advMapSpawn(spot) {/* 主世界缺省出生: 显式点 > home 出生账本 > 远征图回程门
    (advMapArrive 口径: 落地就在回程门跟前, 门在身后) */
  if (spot) return spot;
  if (advMap === 'home') return ADV.spawn;
  return advMapArrive(advMapRow);
}
function advOverworldReload() {/* 主世界当前图整场重建(〔世界边界·T8〕提单一实现):
    advSetDim overworld 分支与 advVeilArrive rite 分支(解锁让开同图重建)共用
    这一份 loadScene 体——advBuildScene 基座确定性重建+当前桶重放+门体重建+
    树苗/麦/树位重挂+矿位回填+站点重扫+炉键核销。纯重构: 行为与原内联闭包
    逐字节一致(既有换图/下界切换断言回归保障)。不跑 applySweep——那是 init
    旧档治愈专用, 切回来的世界本来就是干净的 */
  loadScene(() => {
    advBuildScene(advMapRow);
    /* 〔改造 D3 §9.2〕巢穴迁位旧址 edits 遗弃(重放前, 480 档一次性; 遗弃矩形是 home 图世界坐标,
       只在 home 桶上做——删键随下一次节流落盘持久化, 再进即空操作) */
    if (advMap === 'home' && advEditScrapIn(advStore.journal.edits, advEditScrapRows()) > 0) advStore.touch();
    advStore.journal.replay({block: setBlockRaw, fluid: setFluidLv});
    advGatesBuild(); /* 地图门重建(T7): 重放之后立门——玩家对门区的误放被门体盖回 */
    advRescanSaplings(); /* 世界里的树苗重挂 20s 计时(计时 Map 不落盘) */
    advRescanWheats(); /* 未熟麦重挂生长计时(farm-and-recipe D3, 计时 Map 不落盘) */
    advRescanTreeRegen(); /* 凋零树位重挂恢复计时(仅 home 图有树位清单) */
    advOreRegenTick(); /* 到期矿位回填(跨天口径; 只结本场景的账) */
    advPumpkinRegenTick(); /* 到期南瓜位回填(mob-crafting T2: 只结 home 的账) */
    advGolemsRespawn(); /* 按桶重召当前图傀儡(mob-crafting D6: 存活跨档, 家锚+hp 复原) */
    advRescanStations();
    advFurnaceSettle(advMap);
    advCampfireSettle(advMap); /* T-C5: 重放对账(缺账补满/僵账核销)+气流重注册 */
  });
}
function advSetDim(dim, spot) {/* 切界: 换桶 → 重装场景(基座+当前桶重放) → 换天/昼夜门 →
    清场 → 出生 → 站点重扫 → 光束重锚。spot 显式出生点: 死亡/回家传小屋
    (ADV.spawn 账本, 与 advPortalExit 无关), 正常回上界缺省用 advExitSpot
    (最后进入的门, D6)——其坐标属于离开时的那张图, 回界即回该图 */
  if (dim === advDim) return;
  advTownBellClear(); /* TIDEA-02: 迟到迎宾钟句柄清(换维即清, 漏响不跨场) */
  if (advDimRow(advDim) === ADV_TOWN_DIM_ROW) {/* 离镇弃机+清场(T-SEAM-04/
      T-NPC-10, ADR-0011 决策 6a): 机器与镇民傀儡同链清——离开 town 的所有
      出口同源(直呼切界/回程白闪到达/死亡回家), 下次进场新机新摆不串轮;
      首行幂等守卫挡住镇内重复调用(建机不重置), 行身份比对=回程触发线门
      先例口径(壳层零 town 字面量特判, dims-core 在册) */
    advTownTargets = undefined;
    advTownAnchors = undefined; /* T-NPC-12 prev 账本随弃机清(每次进场
        新账不串轮, 与建机步同链) */
    advTownPuppetsLeave();
  }
  advDim = dim; /* advMap 不动: 副本/下界期间保持最后主世界图(T6) */
  advSyncTownChrome(); /* 城镇翻新 TIDEA-12/13: 换维一次性切安静档(进镇挂/出镇摘) */
  /* 城镇翻新 TIDEA-17: 回程预告臂随维度行结转(进镇重臂=一次/进场, 出镇
     清零; 行身份比对=本文件回程触发线门先例口径, 零 town 字面量) */
  advTownReturnArmed = advDimRow(dim) === ADV_TOWN_DIM_ROW;
  advSceneLeave();
  let denFresh = false;
  if (dim === 'den') {/* 副本刷新判据(D20/D23 两日窗口)——必须在 loadScene 之前:
      桶清要先落, build+重放才落在空桶上(跨窗=原始地貌; 放在重放后就只清了账
      没修世界) */
    const step = advDenDailyStep(advDenDaily, advDenTodayKey(), advDenYesterdayKey());
    advDenDaily = step.state;
    denFresh = step.fresh;
    if (denFresh) {
      advSceneEdits.den.clear(); /* 桶清=地形破坏愈合+玩家摆设清+通关宝箱账清——
          跨窗军全新(小宝箱补给随建场回来=窗口一次); 炉态由 advFurnaceSettle
          对重放后世界自动核销, 不用另清 */
      advGolemsAll.den.length = 0; /* 副本傀儡跨窗除名(用户票 2026-11-08: 副本一切
          同命——同窗进出照存(下方 advGolemsRespawn 重召), 跨窗军全新=傀儡一并
          清; D6 的「存活跨档」在副本收窄为「存活同窗」) */
      advDenMobsSave = []; /* 活怪快照随窗作废(D23): 旧窗的怪位置/血量不进新窗 */
      advDenPosSave = null; /* 落点快照随之(重置后回复活点, 不回旧窗副本) */
      advStore.touch(); /* 除名与桶清入档(5s 节流; 不摸=立即关页旧账随重放回归) */
    }
  }
  const drow = advDimRow(dim);
  if (drow) {/* 维度相位(下界/巢穴副本): 建场序列/天穹/昼夜/落点全读维度行
      (ADV_DIMS 行=切界政策唯一权威, docs/dimension-registry-design.md);
      den 专属步(节拍器复位/首刷)是「不进表」清单刻意留壳的真差异(§5) */
    loadScene(() => {/* 基座建场直写不记账——互锁红线; 建场序列含维度差异:
        nether 的回程门框/den 的矿位白名单先清后建都收在行 build 闭包 */
      drow.build();
      advStore.journal.replay({block: setBlockRaw, fluid: setFluidLv});
      advRescanStations(); /* 站点缓存只反映当前场景(读当前桶); 与炉键核销分属
          advStations/advFurnaces 两不相交的状态, 先后次序无观测差 */
      advFurnaceSettle(dim); /* 维度炉键('n|'/'k|')此时才有块可对(D14 泛化) */
      advCampfireSettle(dim); /* T-C5: 维度篝火键('n|'/'k|')重放对账+气流重注册 */
    });
    if (drow.dayCycle === true) {/* 循环维度(town, ADR-0012 决策 1): 定死切界序四步
        (对齐 overworld 回界分支现序, 票面 §4)——行色必走天基色缝落白日端点(直写会被
        applyDaylight 每 50 tick 覆写回主世界端点); 分支内补昼夜首拍=白闪遮罩内首帧
        即正确, 天体/云/uDim 冻结遗留态随链复活自然消解(ADR §2-5) */
      if (typeof setSkyBase === 'function') {/* mode 装具无 world.js——typeof 守卫
          (advEdgeSkyTick 先例): 缺席跳过=白日端点走缺省蓝, 浏览器拿到真缝 */
        setSkyBase(advEdgeRgb(drow.sky.color)); /* hex→[r,g,b] 0..1(adventure-core 现成助手) */
      }
      advApplySky(drow.sky); /* 雾距 75/200 私产直写(applyDaylight 无雾距写点)+首帧
          初值(sunI 0.92; 循环接管后=基底 0.75) */
      dayCycleOn = true; /* 时间推进+场景驱动同闸开(main.js 主循环消费) */
      applyDaylight(); /* 一次: 落当前时刻天色/光强/日月(时间源=全局 dayTime 单钟照推) */
    } else {
      advApplySky(drow.sky); /* 暗红/近黑天穹: 行参数, 一眼就知道到了哪个维度 */
      dayCycleOn = drow.dayCycle; /* 维度恒停 dayTime(日月天体随之隐藏, D10/D6) */
    }
    setPlayerGlow(false); /* 灯笼随身光熄灭(维度不亮不耗, 门禁见 update) */
    advLanternT = 0; /* 耗秒累计器归零(回主世界从整秒重新累计) */
    if (dim === 'den') {
      if (denFresh) {
        advToast('🔔 新的副本刷新啦！');
        advSpeak('新的副本刷新啦，所有怪物都回来了！');
      }
      if (!denFresh && advDenMobsSave.length > 0) {
        advDenMobsRestore(); /* 关页续局(D23): 活怪快照原位原血回场——快照只在
            「上次退出时人在副本」时非空(出副本即清), 会话内重进照走 seed */
      } else {
        advDenSeed(denFresh); /* 布防: 全新=全量守卫+第一波; 窗内=活守卫+断点波(D20) */
      }
      advGolemsRespawn(); /* 按桶重召副本傀儡(切界装场之 den 足, D6; fresh 窗桶已清
          =自然零召, 窗内=家锚+桶血复原——用户票 2026-11-08: 反复进出都该在) */
    }
    if (drow === ADV_TOWN_DIM_ROW) advTownInteractBoot(); /* 进镇建机(T-SEAM-04,
        ADR-0011 决策 6a): 壳层 town 专属步, den 专属步同位先例(§5 不进表
        清单); 行身份比对口径同弃机步, 「T-UI 票只换 emit 不改机器」契约 */
    if (drow === ADV_TOWN_DIM_ROW) advTownPuppetsPlace(); /* 进镇摆 14 实体
        (T-NPC-10): 建机同节拍独立语句, 宿主建机步逐字零扰动(town-ui 接线
        守门锁原行), 行身份比对口径同上 */
    const dsp = spot || drow.spawn; /* 行落点(结构常量派生); D23 关页续局传快照落点 */
    advTeleport(dsp.x, dsp.y, dsp.z, {yaw: (dsp.yaw != null) ? dsp.yaw : drow.spawn.yaw});
    setFly(false); /* 落地推前进=离开门, 不会一头弹回上界(走意图入口) */
  } else {
    advDenMobsSave = []; /* 出副本即清续局快照(D23): 关页时人在哪, 重进就在哪——
        死亡/回家/回程门三路都汇本分支, 清理点单一 */
    advDenPosSave = null;
    advOverworldReload();
    advApplyMapPalette(advMapRow); /* 行调色板换装(home 行=缺省同值, 天色随后由昼夜驱动接管) */
    dayCycleOn = true;
    applyDaylight(); /* 恢复到暂停时刻的天色/光强/日月 */
    advNightReset(); /* 夜怪节拍与跨沿账本对齐暂停后的当下 */
    advNestT.fill(0); /* 巢穴节律从头计(世界重播=全清后 60s 再刷口径) */
    advNestLitPrev.fill(-1); /* 平息沿账本复位(回界重对表, T-FOR-05) */
    advNestMobs.length = 0; /* 巢怪引用账清(出副本重播卫生) */
    const sp = spot || advExitSpot || advMapSpawn(null); /* 显式点 > 回程记录 > 图缺省 */
    advTeleport(sp.x, sp.y, sp.z, {yaw: (sp.yaw != null) ? sp.yaw : 0});
    setFly(false);
    advSeedMapMobs(); /* 主世界怪重播(当前行巢穴+牲畜/女巫, init 同款) */
  }
  advBeamsRelayout();
  advSyncMood(); /* 切界即换场景曲: 下界=nether / 回上界按当下昼夜 */
}

function advSetMap(mapId, spot) {/* 切主世界图(T6, T7 地图门站桩传送的装配终点): 地图行
    换装(池/计时器) → 共通清场 → 行调色板(先于 loadScene——水色烘进重建网格)
    → loadScene(行 build+当前桶重放) → 昼夜复位 → 出生(回程门口径) → 站点
    重扫 → 炉键核销 → 怪物重播 → 光束重锚。dayTime 全局单钟不随图重置 */
  if (advDim !== 'overworld' || mapId === advMap) return; /* 下界不切图; 幂等 */
  const row = ADV_MAPS.find((r) => r.id === mapId);
  if (!row) return; /* 未知图键: 静默不动作(注册表权威) */
  advMap = mapId;
  advApplyMapRow(row);
  advSceneLeave();
  advApplyMapPalette(row);
  loadScene(() => {
    advBuildScene(row);
    advStore.journal.replay({block: setBlockRaw, fluid: setFluidLv});
    advGatesBuild(); /* 地图门重建(T7): 重放之后立门(远征图回程门常亮) */
    advRescanSaplings();
    advRescanWheats();
    advRescanTreeRegen();
    advOreRegenTick();
    advPumpkinRegenTick(); /* 到期南瓜位回填(mob-crafting T2: 只结 home 的账) */
    advGolemsRespawn(); /* 按桶重召当前图傀儡(mob-crafting D6: 存活跨档, 家锚+hp 复原) */
    advRescanStations();
    advFurnaceSettle(advMap);
    advCampfireSettle(advMap); /* T-C5: 切图重放对账(远征图各自的燃烧态)+气流重注册 */
  });
  dayCycleOn = true; /* 主世界图昼夜照转(D10 只关 nether) */
  applyDaylight(); /* 天色按行 skyBase 基准落到当前时刻 */
  advNightReset(); /* 夜怪节拍与跨沿账本对齐当下(夜池已随行换装) */
  const sp = advMapSpawn(spot) || ADV.spawn; /* 显式点(死亡/回家/T7 门绑定) > 图缺省 */
  advTeleport(sp.x, sp.y, sp.z, {yaw: (sp.yaw != null) ? sp.yaw : 0});
  setFly(false);
  advSeedMapMobs();
  advBeamsRelayout();
}

/* ============================================================
   怪物巢穴副本壳段 (den-nest-design §3) — 副本刷怪/入口站桩/涌出接线
   ------------------------------------------------------------
   副本 = 探险第三维度 advDim 'den'(切界装配读维度行 ADV_DIMS, 见
   advSetDim): 布防表/波次计划/弯隧道纯数据与纯函数在 adventure-dims-core
   (ADV_DEN 副本段), 本段只做落地: 进场布防+清怪波次(§7 苦力怕主题改造,
   家锚=房心, advMobAI leash 复用; 5 轮封顶+通关宝箱刷出 §7.5) + 苦力怕
   引信自爆(bomber 分支在 advMobAI)
   + 主世界黑巢洞口紫门的入口站桩 + 夜间巢口涌出(涌出节拍纯函数
   advEruptStep 亦在 adventure-dims-core, 落地挂在缺省夜怪铺法
   advNightLayRing 尾部)
   + 副本窗口(D20→D23 两日窗口+关页续局): 真实日历日判窗内窗外(窗口=建局日+
    次日共两天——小朋友每天游戏时间短一天打不完, 2026-11-11 用户票)——判据
    纯函数 advDenDailyStep 在 dims-core, 日键经 js/daily-budget.js 的
    budgetDateStr(与每日预算/图章同钟), 状态走世界档 den/denMobs/denPos 字段;
    关页时人在副本=快照续局(活怪原位原血+人物回落点), 出副本即清, 跨窗重置
    回主世界复活点(与改版前重置行为一致)。
    ============================================================ */
let advDenT = 0; /* 副本清怪计时(秒, advDenStep 的状态; 全清才累计, 见怪即归零;
    会话内计时器, 重进归零不落档) */
advSessionResets.push(() => {
  advDenT = 0;
  advDenMobsSave = [];
  advDenPosSave = null;
}); /* 会话复位: 副本计时归零+续局快照出清(维度不进档重进恒主世界;
    波次/通关旗/快照走世界档字段, init 收养回装——cleanup 先 flush 后复位,
    关页前最后一场副本快照已入档) */
let advDenDaily = null; /* 每日副本态(D20): {day 'Y-M-D', wave, chestDone, deadGuards
    守卫表序}——世界档 den 字段(init 收养/进副本判窗内窗外); 窗内续局=怪尸/
    波次/通关旗/活怪快照保持, 跨窗重置=一切还原(真实日历日, 与每日预算/图章
    同钟; D23 起窗口=建局日+次日共两天) */
let advDenMobsSave = []; /* 副本活怪快照(D23): 守卫+当波活怪的位置/血量/波标/
    守卫账键/家锚——关页续局的怪半边(在副本内 payload 时刷新, 出副本/跨窗清,
    init 收养; 傀儡不入快照, golems 桶专管) */
let advDenPosSave = null; /* 副本落点快照(D23): {x,y,z,yaw}——关页续局的人半边,
    同上生命周期。pos 字段的维度不进档判据不动, 副本位置走专属字段 */
let advDenTodayOverride = null; /* 日键覆写(测试缝): 每日刷新用例模拟跨天 */
function advDenTodayKey() {/* 每日副本的「今天」(D20): 真钟=DailyBudget 同一日期串 */
  return advDenTodayOverride || DailyBudget.budgetDateStr(Date.now());
}
function advDenDayShift(key, n) {/* 日键平移 n 天('Y-M-D' 无前导零, budgetDateStr 同
    格式): 本地历表换算(月界/闰年交给 Date), 判据核心保持零 Date 依赖 */
  const p = /^(\d+)-(\d+)-(\d+)$/.exec(key || '');
  if (!p) return '';
  return DailyBudget.budgetDateStr(new Date(+p[1], +p[2] - 1, +p[3] + n).getTime());
}
function advDenYesterdayKey() {/* 两日窗口的「昨天」(D23): 由今天键平移一日——
    测试缝 advDenTodaySet 只覆写今天, 昨天自动跟随(单缝原则) */
  return advDenDayShift(advDenTodayKey(), -1);
}
function advDenRestoreGate() {/* 关页续局判据(D23): 落点快照在场且副本窗口未翻篇
    → init 后直接回副本(人物回快照落点, 活怪回快照); 翻篇/无快照 = 照旧主世界
    出生(与重置前行为一致——重置回复活点, 2026-11-11 用户票) */
  if (!advDenPosSave || !advDenDaily) return false;
  return !advDenDailyStep(advDenDaily, advDenTodayKey(), advDenYesterdayKey()).fresh;
}
function advDenWaveAlive() {/* 当波波次怪存量(波次门专用, advNightAlive 同口径:
    尸体/已移除/动物不算)——只数带 __denWave 标的实体。2026-11-02 用户实测修正
    「祭坛打完一波就没再出」: 旧口径 advDenAlive 数全副本活怪, 30 只固定守卫
    散在七房不清完波次永不推进; 收窄=当波全清, 守卫清不清只影响探索不掉波次
    (den-nest D22) */
  let n = 0;
  for (const m of Mobs.list()) {
    if (m.__denWave == null) continue;
    if (!m.dead && !m.gone && m.cfg && !m.cfg.passive) n++;
  }
  return n;
}
function advDenLay(list, mult, waveTag) {/* 布防落地(固定守卫与波次共用): spawn 贴列顶
    (副本岩顶, 女巫先例的显式落位) + 波次三乘数(hp 走 spawn 的 hpMult 通道,
    速度/伤害走逐实例字段——cfg 是共享注册表对象, 严禁原地改) + 家锚=房心。
    守卫条目可带 gi(守卫表序)→ 实体标 __denGuard(阵亡入档键, D20);
    waveTag=波次号 → 实体标 __denWave(波次门只数当波怪, 见 advDenWaveAlive) */
  for (const g of list) {
    const m = Mobs.spawn(g.type, g.x + 0.5, g.z + 0.5,
        {yaw: 0, hpMult: mult ? mult.hpMult : 1});
    m.pos.y = (g.y != null ? g.y : ADV_DEN.ground + 1);
    if (mult && mult.spdMult) m.speedMult = mult.spdMult;
    if (mult && mult.dmgMult) m.dmgMult = mult.dmgMult;
    if (g.gi != null) m.__denGuard = g.gi;
    if (waveTag != null) m.__denWave = waveTag;
    m.__nightHome = {x: g.hx != null ? g.hx : g.x + 0.5, z: g.hz != null ? g.hz : g.z + 0.5};
  }
}
function advDenSeed(fresh) {/* 副本进场布防(§7+D20/D23): fresh=全新(跨窗重置/首刷)——
    全量守卫+第一波; 窗内续局=只铺活守卫(deadGuards 表序不铺——打死的窗内不
    复活)+断点波(整波重铺)。关页续局走 advDenMobsRestore(活怪快照原位原血),
    不走本函数; 本函数仍是窗内重进(快照已在出副本时清空)的续局路径 */
  advDenT = 0;
  const dead = fresh ? [] : advDenDaily.deadGuards;
  const alive = [];
  ADV_DEN_GUARDS.forEach((g, i) => {
    if (dead.indexOf(i) >= 0) return;
    alive.push(Object.assign({}, g, {gi: i}));
  });
  advDenLay(alive);
  advDenDaily.wave = fresh ? 1 : Math.max(1, advDenDaily.wave || 1);
  if (!fresh && advDenDaily.chestDone) return; /* 窗内已通关: 熄火到跨窗(D20/D23) */
  const w = advDenWavePlan(advDenDaily.wave, Math.random);
  advDenLay(w.spawns, w, advDenDaily.wave);
}
function advDenMobsSnapshot() {/* 副本活怪快照(D23): 守卫+当波活怪逐只取位置/血量/
    波标/守卫账键/家锚——「关页再回, 怪还在老地方、还剩老血」的取材半边。
    死怪(gone)/傀儡(__golem, golems 桶专管)/被动怪不入。坐标 2 位小数(厘米级,
    存档不膨胀); mhp 随行(波次乘数的 maxHp 定格值, 回放不重算计划) */
  const out = [];
  const r2 = (n) => Math.round(n * 100) / 100;
  for (const m of Mobs.list()) {
    if (m.dead || m.gone || m.__golem || !m.cfg || m.cfg.passive) continue;
    out.push({t: m.type, x: r2(m.pos.x), y: r2(m.pos.y), z: r2(m.pos.z),
      hp: Math.round(m.hp), mhp: Math.round(m.maxHp),
      gi: m.__denGuard != null ? m.__denGuard : null,
      wv: m.__denWave != null ? m.__denWave : null,
      spd: m.speedMult != null ? m.speedMult : null,
      dmg: m.dmgMult != null ? m.dmgMult : null,
      hx: m.__nightHome ? r2(m.__nightHome.x) : null,
      hz: m.__nightHome ? r2(m.__nightHome.z) : null});
  }
  return out;
}
function advDenMobsRestore() {/* 副本活怪快照回场(D23): 位置/血量/波标/守卫账键/
    家锚逐只原样落地——守卫账键照带(阵亡入档链不断), 波标照带(当波门照数)。
    显式落位(advDenLay 同款: 副本列顶=岩穹, 不写 y=站穹顶); hp 钳进 [1, mhp]
    (波乘数的 maxHp 快照直还, 不走 hpMult 重spawn) */
  for (const e of advDenMobsSave) {
    const m = Mobs.spawn(e.t, e.x, e.z, {yaw: 0});
    m.pos.y = e.y;
    m.maxHp = Math.max(1, Math.round(e.mhp));
    m.hp = Math.max(1, Math.min(Math.round(e.hp), m.maxHp));
    if (e.gi != null) m.__denGuard = e.gi;
    if (e.wv != null) m.__denWave = e.wv;
    if (e.spd != null) m.speedMult = e.spd;
    if (e.dmg != null) m.dmgMult = e.dmg;
    m.__nightHome = {x: e.hx != null ? e.hx : e.x, z: e.hz != null ? e.hz : e.z};
  }
}
function advDenTick(dt) {/* 副本波次节拍(update 每帧, den 门禁内): 门=当波全清
    (波次怪还活着计时归零——固定守卫不挡波次, 见 advDenWaveAlive)——清空累计
    WAVE_S 秒出下一波; 第 WAVES 波全清 → 刷战利品宝箱(恰一次); 封顶判据在纯核
    advDenStep, 壳层只落地(§7.5/D15/D22)。波次/通关旗直接读写 advDenDaily
    (每日态=唯一权威, 档随 payload 落盘, D20) */
  const step = advDenStep(advDenWaveAlive() === 0, advDenT, dt, advDenDaily.wave, advDenDaily.chestDone);
  advDenT = step.t;
  if (step.spawn) {
    advDenDaily.wave++;
    const w = advDenWavePlan(advDenDaily.wave, Math.random);
    advDenLay(w.spawns, w, advDenDaily.wave);
  }
  if (step.chest) {
    advDenDaily.chestDone = true;
    advDenLootSpawn();
  }
}
function advDenLootSpawn() {/* 第 5 波全清: 战利品宝箱刷出(深处祭坛房北墙 2 格,
    den-nest §7.5/D16): 直写当帧可见+落账(D23 改——账是「事件建场件」的正规
    税: 关页续局窗内重放复原宝箱(通关没敲就下线, 回来还在); 打碎走破坏链
    记账在后, 后写赢=不复活; 跨窗桶清=全新重跑再刷。原「直写不记账」是
    建场件口径误挂——宝箱是波次事件产物, 与塔材消耗同记一类); mesh 两列
    当帧收口 */
  const L = ADV_DEN.loot;
  setBlockRaw(L.x, L.y, L.z, B_LOOT_CHEST);
  setBlockRaw(L.x + 1, L.y, L.z, B_LOOT_CHEST);
  advMarkEdit(L.x, L.y, L.z, B_LOOT_CHEST); /* 记账走单点挂钩(重放不经此, 不重复触发);
      红金双格与结构宝箱一样不在 B_CHEST 账户内, 钩内各缝天然无感 */
  advMarkEdit(L.x + 1, L.y, L.z, B_LOOT_CHEST);
  advMeshTouch(L.x, L.z);
  advMeshTouch(L.x + 1, L.z);
  advMeshFlush();
  advSfx('win');
  advSpeak('五波全清！祭坛后面出现了战利品宝箱！');
  advToast('🎁 战利品宝箱出现啦！敲碎它拿奖励！');
}

/* ---------- 副本入口门(den-nest §2.1; 2026-10-30 从「巢厅巢之心旁半径站桩」迁到洞口
   画廊北端的显眼紫门——用户反馈「传送门不知道在哪, 莫名被传送」): 门体在
   advBuildDenNest 建场(黑曜石门槛+2×2 B_PORTAL 门面+发光岩门楣), 触发收编进
   advPortalTick(advDenDoorAt 认领 → 地图门同款站桩 2s 可反悔, 与地图门共用
   advGateHold)。巢厅巢之心(B_SPAWNER)保留为地标, 不再判定 */
const advDenDoor = {/* 门面判定盒: 与 advBuildDenNest 门体同源派生(z 平面含界) */
  x1: ADV_NESTS[3].x - 1, x2: ADV_NESTS[3].x,
  y1: 22, y2: 23, z: ADV_NESTS[3].z + 3,
};
function advDenDoorAt(x, y, z) {/* 脚格落入门面(脚层 y22~23 即身体整体在 2 高门内) */
  const fx = Math.floor(x); const fy = Math.floor(y); const fz = Math.floor(z);
  return fx >= advDenDoor.x1 && fx <= advDenDoor.x2 && fz === advDenDoor.z &&
      fy >= advDenDoor.y1 && fy <= advDenDoor.y2;
}

/* ---------- 地图门站桩与渐晕遮罩(票据 T7, 设计稿 §4.1 时序) ----------
     时序: 门面内站桩 2s(走出门面即刻归零, 可反悔; 纯步进 advGateHoldStep 在
     adventure-maps-core) → 站满进渐晕: 400ms 淡入 → 满格瞬间切图(advSetMap,
     同步实测一二帧) → 400ms 淡出 + 到达音/TTS 播报。全程 2.8s(遮罩红线 ≤5s,
     真正看不见画面仅 0.8s); 渐晕是紫白径向渐变(index.html #portalVeil +
     css/style.css, 幼儿忌纯黑)。冷却复用 ADV_PORTAL.cd(落地空眩晕, 两类门同款) */
const advGateHold = {t: 0}; /* 门面站桩秒累计(advGateHoldStep 的状态; nether 门不入账) */
advSessionResets.push(() => {
  advGateHold.t = 0;
}); /* 会话复位: 门面站桩归零(T7, 转场不跨场次; 巢穴门已共用此状态) */
const ADV_VEIL_T = 0.4; /* 渐晕单段时长秒(双段共 0.8s) */
/* 渐晕转场态: idle/in/out · to=目标图 · from=来时图(找对应回程门) ·
   kind=map 地图门切图 | den 巢穴副本(advVeilArrive 分流, den-nest §3.3) */
const advVeil = {phase: 'idle', t: 0, to: '', from: '', kind: 'map'};
function advVeilEl() {/* #portalVeil 渐晕遮罩(index.html; Node 测试取 document 桩, 缺席静默) */
  return (typeof document !== 'undefined' && document.getElementById) ?
    document.getElementById('portalVeil') : null;
}
function advVeilSet(op) {/* 直驱渐晕透明度(advFadeSet 同款: 关 transition 逐帧接管) */
  const el = advVeilEl();
  if (!el) return;
  el.style.transition = 'none';
  el.style.opacity = op;
}
function advVeilEdgeCls(on) {/* 白闪变体 class 开关(〔世界边界·T8〕): kind='edge'/'rite'
    挂 #portalVeil.edge(css 白色径向渐变——忌纯白刺眼忌纯黑, 调研 D3 幼儿口径),
    map/den 维持紫色不挂。el/classList 缺席静默(Node 假 DOM 有桩) */
  const el = advVeilEl();
  if (el && el.classList) el.classList.toggle('edge', !!on);
}
function advVeilReset() {/* 收尾/中断: 转场归零 + 遮罩收起 + 白闪变体摘除(不渗其他模式) */
  advVeil.phase = 'idle';
  advVeil.t = 0;
  advVeilEdgeCls(false);
  advVeilSet(0);
  if (typeof veilClear === 'function') veilClear(); /* 过渡页缝(W4-05): 清内容层与格片; 装配层缺席静默 */
}
advSessionResets.push(() => advVeilReset()); /* 会话复位: 渐晕遮罩收起归零(T7; 中途退出不留紫屏) */
function advVeilFire(gate) {/* 站满发令: 开渐晕转场 + 进冷却(0.8s 盖过整个转场窗, 防连触)。
    gate.kind='den'(巢穴副本入口, den-nest §3.3)/'edge'(边缘越线, 世界边界·T8)/
    'rite'(解锁让开演出, 世界边界·T8)缺省 'map'(地图门切图) */
  advVeil.phase = 'in';
  advVeil.t = 0;
  advVeil.to = gate.to;
  advVeil.from = advMap; /* 来时图: 到达侧找 to===from 的那扇门(沙漠门进沙漠门出) */
  advVeil.kind = gate.kind || 'map';
  advVeilEdgeCls(advVeil.kind === 'edge' || advVeil.kind === 'rite'); /* 白闪变体(紫门不挂) */
  advGateHold.t = 0;
  advPortalCd = ADV_PORTAL.cd;
  if (typeof veilShow === 'function') veilShow(gate); /* 过渡页缝(W4-05): 皮与内容层按 kind 换装(挂点乙); 装配层缺席静默 */
}
function advVeilArrive() {/* 渐晕满格瞬间(§4.1 ②③): kind 分流——den=切副本 / rite=解锁
    让开同图重建 / map(含 edge)=切图(kind='edge' 天然落入 map 到达路径零改动:
    ADV_MAPS.find(to) → gates.find(to===from)=挪边后的回程门 → advSetMap+到达
    记账+portal_travel 音+播报, 世界边界·T8)；维度行分流(T-SEAM-02, ADR-0011
    决策 2): to ∈ ADV_DIMS → advSetDim(den 同文件先例, 分支内定值播报) */
  advSfx('portal_travel'); /* 双段式第二段: 与遮罩满格同拍 */
  if (advVeil.kind === 'den') {
    advSetDim('den'); /* 换桶/建场/暗黑天穹/首刷在切界装配(den-nest §3.3 ②) */
    advSpeak('你钻进了苦力怕巢穴深处！');
    advToast('🕳️ 钻进了苦力怕巢穴深处！');
    return;
  }
  if (advVeil.kind === 'rite') {
    /* 解锁让开演出(〔世界边界·T8〕拍板 Q4): 白闪满格瞬间**同图重建**(屏障显隐
        是建场读键, advOverworldReload 整链≈换图量级, 满格遮蔽下同步执行——
        孩子看到: 白闪起→白闪退=屏障让开的新地貌, 与换图同款体验)。不切图
        不记账不清场实体(任务档键已在仪式前置位, 重建读键即让开) */
    advOverworldReload();
    advBeamsClear(); /* 仪式增量束先摘: 重锚单一权威(rebuild 后门态读键已变) */
    advBeamsRelayout();
    const rrow = ADV_MAPS.find((r) => r.id === advVeil.to);
    const rtxt = ADV_EDGE_SIDE_TXT[ADV_EDGE_DIR_OF[advVeil.to]];
    advSpeak('通往' + (rrow ? rrow.name : '') + '的路打开啦！从家的' +
        (rtxt ? rtxt.mid : '') + '一直走就能到！');
    advToast('🧭 通往' + (rrow ? rrow.name : '') + '的路打开啦！');
    return;
  }
  if (ADV_DIMS.find((r) => r.id === advVeil.to)) {
    /* 维度行分流(T-SEAM-02): 必须在下方 map 守卫之前——town 不在 ADV_MAPS
        (!row 会吞)且维度期间 advMap 冻结 home(row.id===advMap 也会吞),
        实证坑见 ADR-0011 决策 2; 到达播报分支内定值(den 先例, 维度行
        不加 name 字段=行契约纯净)。切界不改图账(advSetDim advMap 不动),
        visit_town 到达记账不做(den 先例不记账) */
    advSetDim(advVeil.to);
    advSpeak('到小镇啦！');
    advToast('🏘️ 到小镇啦！'); /* C 项裁决保留: ADR-0011 seam 到达播报语义, 既有 toast 系(PO 返工 2026-11-15 非反馈对象) */
    advTownBellRing(); /* 城镇翻新 TIDEA-02: 迎宾钟三响(白闪落定同拍, 回程不响) */
    return;
  }
  if (advVeil.to === 'home' && advDim !== 'overworld') {
    /* 维度回程到达(T-SEAM-03, ADR-0011 决策 4/§6.3.5): to='home' 而当前在
        维度=镇内越线白闪的满格瞬间, 同样必须抢在下方 map 守卫之前
        (row.id===advMap 的 'home'==='home' 会静默吞)。来向口径=到达侧读
        权威维态 advDim——维度期间 advVeil.from 冻结在 advMap='home',
        直喂反查落空兜底南锚(实证坑, maps-core 红测试反例锁); town 反查
        east 锚(门口内侧 2.5 格面西)。切界走 advSetDim('overworld', landing):
        advSetMap 首行守卫会静默吞维度期间切图(nether 侧行为在册测试锁定,
        不动守卫), 而 advSetDim overworld 分支自带 advOverworldReload/
        dayCycleOn=true/applyDaylight 昼夜照转整链, spot 显式落点直喂
        east 锚落点。播报沿用 to='home' 现成句零新增; home 无 visit 记账 */
    const g = advHomeArriveGate(advDim); /* 来向=维度 id 喂反查(town→east 锚) */
    advSetDim('overworld', advMapArriveAt(g)); /* 切界唯一入口; 落点=advMapArriveAt 单一权威 */
    advSpeak('回到家啦！');
    advToast('🏡 回到家啦！');
    return;
  }
  const row = ADV_MAPS.find((r) => r.id === advVeil.to);
  if (!row || row.id === advMap) return; /* 未知键/已在该图(死亡竞态): 静默 */
  /* 落点权威二分(〔世界边界·T9〕): 回 home 走来向缘虚拟门位锚(家已无门阵,
      沙漠回家落南缘/雪原北缘/沼泽西缘——从哪缘出去回哪缘); 去远征图走
      对应回程门(单门图兜底 gates[0]) */
  const g = (advVeil.to === 'home') ? advHomeArriveGate(advVeil.from) :
    (row.gates.find((q) => q.to === advVeil.from) || row.gates[0]);
  advSetMap(advVeil.to, advMapArriveAt(g)); /* advMapArriveAt 单一权威(锚/门内侧 2.5 格) */
  if (advVeil.to !== 'home') advTally('visit_' + advVeil.to, 1); /* 到达记账(T8 发现型): home 无此键 */
  const home = advVeil.to === 'home';
  advSpeak(home ? '回到家啦！' : '到' + row.name + '啦！');
  advToast(home ? '🏡 回到家啦！' : '🌀 到' + row.name + '啦！');
}
function advVeilTick(dt) {/* 转场推进(update 每帧): 淡入→满格沿→揭幕闸(可选)→淡出→收起 */
  if (advVeil.phase === 'idle') return;
  advVeil.t += dt;
  if (advVeil.phase === 'in') {
    advVeilSet(Math.min(1, advVeil.t / ADV_VEIL_T));
    if (advVeil.t >= ADV_VEIL_T) {
      const t0 = performance.now(); /* 同步段墙钟: 分流判据(短=快进快出, 长=揭幕闸) */
      try {
        advVeilArrive(); /* 看不见画面的峰值瞬间执行切图(loadScene 先脚下后远景) */
      } finally {
        /* 抛错也进 out(事实 g: 相位停 in 会每帧重抛、渐晕停满格成死页);
           成功路径先后序一字不变, 末尾新增过渡页缝(读数入核分流) */
        advVeil.phase = 'out';
        advVeil.t = 0;
        advVeilSet(1);
        if (typeof veilArrived === 'function') veilArrived(performance.now() - t0);
      }
    }
    return;
  }
  /* out 段(W4-05 揭幕闸): 核心入闸时保持满格直到格片接管; 未入闸(短同步段/
     读数缺席/装配层缺席)走现状淡出原样(逐帧同形, 既有测试零改动)。不新增
     phase 值 — 闸期间相位仍是 out, 越线传送早退链照旧挡住连触(C13) */
  const s = (typeof veilStep === 'function') ? veilStep(dt * 1000) : 'idle'; /* 秒→毫秒 */
  if (s === 'hold') {
    advVeilSet(1); /* 闸: 保持满格等脚下圈(封顶 250ms, C7) */
    return;
  }
  if (s === 'tiles') {
    advVeilSet(0); /* 撤皮与铺格片同帧: 格片是不透明皮的分片, 整屏逐像素不变 */
    return;
  }
  if (s === 'reveal') return; /* 格片已接管整屏(自行淡出), 皮保持已撤 */
  if (s === 'done') {
    advVeilReset();
    return;
  }
  advVeilSet(Math.max(0, 1 - advVeil.t / ADV_VEIL_T)); /* 淡出: 渐进收尾已铺开 */
  if (advVeil.t >= ADV_VEIL_T) advVeilReset();
}

function advPortalTick(dt) {/* 传送触发(update 每帧): 冷却递减 + 脚/头格任一在紫色
    门面内(advInPortal, 玩家门/回程门/地图门同一条判据) → 门包围盒查表分流
    (advGateAt, T7): 命中=地图门走站桩(2s 可反悔), 否则=玩家 nether 门即时切界。
    巢穴洞口紫门由 advDenDoorAt 认领(2026-10-30 从巢之心旁站桩迁来, 同走站桩;
    不认领就会坠进 nether 即时切界——B_PORTAL 全局同判据的代价, 必须先拦)。
    进下界前把 advPortalExit 落点记账(回上界出生用, 最后进入者优先 D6);
    下界任意门(回程门/玩家放的门)回上界语义统一。y 用 pos.y 原样(来向地面
    已知安全)。ADV_B.portal=0(精简装载守卫)时整体静默——判据纯核心引用
    下界方块常量 */
  if (advPortalCd > 0) advPortalCd = Math.max(0, advPortalCd - dt);
  if (advPortalCd > 0 || !ADV_B.portal || advSleep.on) return; /* 冷却/睡觉转场/无下界段不触发 */
  if (!advInPortal(getBlock, pos.x, pos.y, pos.z)) {
    advGateHold.t = advGateHoldStep(advGateHold.t, false, dt).t; /* 走出门面即刻归零(可反悔红线) */
    return;
  }
  let gate = advGateAt(pos.x, pos.z); /* 门→目标图绑定: 门包围盒查表 */
  const denDoor = !gate && advDim === 'overworld' && advMap === 'home' &&
      advDenDoorAt(pos.x, pos.y, pos.z); /* 巢穴洞口紫门认领(主世界 home 限定) */
  if (denDoor) gate = {to: 'den', kind: 'den'}; /* 伪门对象: 复用地图门站桩/渐晕整链 */
  const was = advGateHold.t;
  const hold = advGateHoldStep(advGateHold.t, !!gate, dt); /* 站桩步进只对地图门累计 */
  advGateHold.t = hold.t;
  if (gate && was === 0 && hold.t > 0) {
    advSfx('portal_charge'); /* 站桩起步蓄能音(§4.1 双段式第一段) */
    if (denDoor) advSpeak('紫色的巢穴之门在嗡嗡响…站稳 2 秒，就能钻进怪物巢穴！');
  }
  if (gate) {
    if (hold.fire) {
      if (denDoor) {
        advExitSpot = {x: pos.x, y: pos.y, z: pos.z, yaw}; /* 入口落点记账(回主世界落此, D6 语义复用) */
      }
      advVeilFire(gate); /* 站满: 进渐晕转场(冷却/切图在转场段) */
    }
    return; /* 地图门只走站桩——熄门无门面(advInPortal 进不来), 不落 nether 语义 */
  }
  advPortalCd = ADV_PORTAL.cd;
  if (advDim === 'overworld') {
    advExitSpot = advPortalExit(pos.x, pos.y, pos.z, yaw);
    advSetDim('nether');
    advSpeak('进了下界！回到紫色门里就能回家啦！');
    advToast('🌌 进了下界！回到紫色门里就能回家啦！');
  } else {
    advSetDim('overworld');
    advSpeak('回到上界啦');
    advToast('🏡 回到上界啦');
  }
}

/* ---------- 边缘传送触发与近前引导(〔世界边界·T8〕, T8-A/T8-B 壳装配) ----------
     home 图专属两条线(远征图无触发线): 开放向走到最外一行格=越线瞬间传送
     (无站桩, 拍板 6——判据纯函数 advEdgeTransitDirAt/单一开放判据
     advEdgeOpenDir 都在 adventure-core, 这里只装配); 锁定向走近屏障近地带=
     节流 30s 分向话术(advEdgeHintAt, 引导回任务不传送)。触发读 pos 在壳层,
     引擎零改动(R8); 早退链 O(1) 零分配零世界读(§3 性能口径) */
let advEdgeHintT = 0; /* 近前引导话术节流秒(函数顶递减) */
advSessionResets.push(() => {
  advEdgeHintT = 0;
}); /* 会话复位: 边缘近前引导节流归零(世界边界·T8;
   counts 引用不清——R10: 进场 init 重注入同对象幂等) */
const ADV_EDGE_HINT_CD = 30; /* 同缘带提示间隔(不啰嗦; G3 实机走查拍板 2026-11-07:
    6s 太密改 30s——孩子走近听一遍就够, 停在近前 30s 后才再提) */
/* 目的图→来向方向词(ADV_EDGE_DIR_MAP 反查表, rite 播报用); 分向话术素材
    (占位, 终稿归 G3 话术过目环节): 拟人+指回任务+给期待, 一律**不引用门**
    (R9 已随 T9 兑现——home 门阵拆除, 指向只用方向词/地平线) */
const ADV_EDGE_DIR_OF = {snow: 'north', desert: 'south', swamp: 'west'};
const ADV_EDGE_SIDE_TXT = {
  north: {mid: '北边', far: '北边雪山', open: '雪就会让开的'},
  south: {mid: '南边', far: '南边大沙丘', open: '沙子就会让开的'},
  west: {mid: '西边', far: '西边雾气', open: '雾就会散开的'},
};
function advEdgeTick(dt) {/* 边缘机制装配(update 每帧, advEdgeSkyTick 相邻位,
    同 gate advDim==='overworld' && advMap==='home'): 早退链(冷却/转场中/睡觉,
    advPortalTick 同款口径)→触发线判据→开放即 advVeilFire(白闪+冷却在 veil 段);
    未解锁→近前引导节流话术 */
  advEdgeHintT = Math.max(0, advEdgeHintT - dt);
  advTownTntSayT = Math.max(0, advTownTntSayT - dt); /* U4 镇域 TNT 拦截话术节流(同拍递减, 账本声明见 advTownTntSayOnce 旁) */
  if (advPortalCd > 0 || advVeil.phase !== 'idle' || advSleep.on) return; /* 冷却/白闪进行中/睡觉不触发 */
  if (advDim !== 'overworld' || advMap !== 'home') return; /* 边缘机制 home 图专属(两比较先退) */
  const dir = advEdgeTransitDirAt(Math.floor(pos.x), Math.floor(pos.z));
  if (dir && advEdgeOpenDir(dir)) {
    advVeilFire({to: ADV_EDGE_DIR_MAP[dir], kind: 'edge'}); /* 越线瞬间传送(无站桩, 拍板 6) */
    return;
  }
  const hint = advEdgeHintAt(Math.floor(pos.x), Math.floor(pos.z));
  if (!hint || advEdgeHintT > 0) return; /* 未命中近前带/节流窗内: 静默 */
  advEdgeHintT = ADV_EDGE_HINT_CD;
  const nm = (ADV_MAPS.find((r) => r.id === ADV_EDGE_DIR_MAP[hint]) || {}).name || '';
  const st = ADV_EDGE_SIDE_TXT[hint];
  const uq = advUnlockQuest(ADV_EDGE_DIR_MAP[hint]); /* 前置任务(挂 unlock 的那条) */
  if (!uq || ADV.quest.step < ADV_QUESTS.indexOf(uq)) {/* 链还没走到: 泛指先做任务
      (不剧透未来步——2026-10-27 用户实测踩坑教训同款分级) */
    advSpeak(st.far + '那边的路还在睡觉呢！先把任务卡上的任务做完，' + st.open +
        '，就能去' + nm + '啦！');
    advToast('🔒 先做完任务卡的任务，通往' + nm + '的路就会打开');
  } else {/* 前置任务已是当前步: 点名具体做什么 */
    advSpeak('先' + uq.goal + '，' + st.open + '，通往' + nm + '的路就打开啦！');
    advToast('🔒 先' + uq.goal + '，通往' + nm + '的路就打开啦');
  }
}

/* ---------- 镇侧回程触发线(T-SEAM-03, town-map-design §6.3.5, ADR-0011 决策 4) ----------
   双向边缘白闪收口的回程半边(去程=advEdgeTick 的 east 带, T-SEAM-02): town
   维度专属带式触发线, 「不进表」清单惯例的 town 专属新分支(维度行不带此缝,
   den 布防留壳同款先例)。判据 z ≥ 132(任意 x)=核心区南界 z127 外 5 格缓冲:
   南彩蛋带(z94~127)整段在线北零误触, 镇外过渡带(z128~159)无内容物; 缓冲
   格数是防误触参数可微调、判据形状不变。触发即 advVeilFire({to:'home',
   kind:'edge'}) 与去程逐字节同形(零契约变更)复用现成白闪整链(0.4s×2/
   0.8s 冷却/满格同步切/portal_travel 音), 到达分流在 advVeilArrive 维度
   回程分支。回程无门件(紫调地图门语义不进镇口), 恒开放不设条件分支。
   早退链说明(施工探针 probe-return-timing 实证): 端到端契约场景=去程发令
   28 帧(0.467s)后即踩回程线——此刻 advPortalCd 尚余 0.33s 且去程白闪正处
   淡出期(phase 'out'), 冷却闸与 idle 闸都会吞掉契约发令; 故本 tick 只挡
   白闪**推进中**(phase 'in', 转场窗内防连触的承重闸——发令帧起 to/from
   冻结, 再入会串目标)与睡觉两闸, 'out' 淡出期放行(白闪未散尽的画面上
   白光再起=回程起步的自然读法); 防回程自连触的其余面: 发令即 phase='in'
   挡 0.4s 推进窗, 满格到达即离开 town 维度(维度闸接管), 三闸合力无
   二次传送窗口 */
/* W1c-06b 缝⑤: 回程线随核平移——o 用 typeof 守卫取(与 ③④ 同款防御风格;
   本文件产线总在完整链, 守卫只护窄装具域), 160² o.z=0 逐值同旧字面量 */
const advO = typeof ADV_O !== 'undefined' ? ADV_O : {x: 0, z: 0};
const ADV_TOWN_RETURN_Z = 132 + advO.z; /* 镇侧回程触发线 z=132(内容)+o(核心区南界 z127 外 5 格缓冲,
    南彩蛋带 z94~127 整段在线北零误触; 防误触参数可微调、判据形状不变,
    几何唯一权威=town-map-design §6.3.5, 不抄第二份几何) */
/* 缝⑤沿革注(W1c-07 前置迁移): 本声明旧形为字面量 132(T1a 票面曾显式钉其
    文本形态), 本卡按蓝本 §4.9 缝⑤迁移为 132 + o.z 派生形态: 160² 基准档
    (o.z=0)与旧形逐值同值, T1a 断言的几何与缓冲判据行为面零改动事实不变,
    仅线值获得随核平移能力; 非基准档(240²+)线值随核平移(T1a 钉已随之迁为
    行为锁——重放声明表达式锁基准与平移双值, 段 J 回程线钉测同款口径) */
const ADV_TOWN_DIM_ROW = ADV_DIMS.find((r) => r.id === 'town'); /* 镇维度行(表内唯一权威):
    回程触发线的维度门用**行身份比对**(advDimRow(advDim) 是否即此行)——
    「三条全局判据零新分支」守门禁壳层 advDim 对 'town' 的字面量判据
    (dims-core 在册), 本缝=ADR-0011 决策 4 明令的「真差异留壳」(den 布防
    同款先例), 行身份形态两全: 行为上镇维度专属, 文面上零字面维度判据;
    行若除名则 find=undefined 门恒关(回程静默, 失败安全) */
let advTownReturnArmed = false; /* 回程预告臂(TIDEA-17, U-06): true=缓冲带
    预告可发(一次); advSetDim 进镇重臂(一次/进场), 触发即撤, 迟滞退距
    重臂(见 advTownReturnTick)——hover 在线边不刷屏 */
function advTownReturnTick(dt) {/* 回程触发装配(update 每帧, advEdgeTick 相邻位,
    互斥维度门): 早退链(白闪推进中/睡觉)→维度门→缓冲带预告→带式判据→
    advVeilFire(白闪+冷却在 veil 段, 到达分流在 advVeilArrive) */
  if (advVeil.phase === 'in' || advSleep.on) return; /* 白闪推进中/睡觉不触发(淡出期放行, 见上) */
  if (advDimRow(advDim) !== ADV_TOWN_DIM_ROW) return; /* 回程触发线镇维度专属
      (行身份比对见上; 维度冻结期 advMap 不参判) */
  /* 城镇翻新 TIDEA-17(U-06): 缓冲带回程预告——线南 6 格一次性邀请句
      「再往前就回家啦!」(7 字判据合规, 不碰 ADR-0011 决策 3 home 侧话术
      锁/决策 4 白闪触发线); 迟滞重臂防刷: 撤臂后退到线南 12 格才再可预告
      (线边徘徊不重复弹), armed 由 advSetDim 进镇置位 */
  if (advTownReturnArmed && pos.z >= ADV_TOWN_RETURN_Z - 6) {
    advTownReturnArmed = false;
    advToast('🌼 再往前就回家啦！');
  } else if (!advTownReturnArmed && pos.z <= ADV_TOWN_RETURN_Z - 12) {
    advTownReturnArmed = true;
  }
  if (pos.z < ADV_TOWN_RETURN_Z) return; /* 未越线(任意 x 带式判据, 无 x 依赖) */
  advVeilFire({to: 'home', kind: 'edge'}); /* 越线瞬间发令(与去程同形, 无站桩) */
}

/* ---------- 镇内交互机宿主挂载(T-SEAM-04, ADR-0011 决策 6a) ----------
   mkTownTargets 机器(T-MAP-04 core 产物, 只消费不复制)的壳层宿主: 进镇
   建机/离镇弃机(「不进表」清单惯例, den 布防留壳同款先例, §5), 每次进场
   新机不串轮。模式壳 town.js 旧接线共存期独立建机(TownMode.init 原链,
   05 撤卡才撤), adv 前缀变量名与模式壳 townTargets 两宿主互不触碰(经典
   script 同词法, 复用同名单会重复声明炸页面)。emit 空实现旁路与模式壳
   先例同款(T-UI 票只换 emit 不改机器); 不建 UI(DOM/CSS 归 T-UI-01)。 */
let advTownTargets; /* 壳层运行态: 进镇建机在位, 离镇弃机清空(未进镇=undefined,
    A.advTownState 挂点透出机器引用) */
/* 建机(town.js townInteractBoot 先例形状+adv 前缀): 构造期即跑注册校验,
   坏清单即抛; core 不在装载序时跳过(引擎替身沙盒最小装载容差, town.js 同款) */
function advTownInteractBoot() {
  if (typeof mkTownTargets === 'undefined') return;
  /* T-UI-01 只换 emit 不改机器; town-ui.js 未装载沙盒退回空旁路 */
  advTownTargets = mkTownTargets({emit: (typeof townUiTargetEvent === 'function') ? townUiTargetEvent : () => {}});
  /* 城镇翻新波次三专项一(lead 扩权最薄接线): 锚定功能档相机源注入(幂等
     重挂同 fn, town-ui 未装载沙盒 typeof 守卫旁路)。点亮面=hover 判定+
     气泡锚定投影(「hover→气泡→点选会话」整链, 点选随 hover 连带激活);
     T-UI-03 标记视觉档仍随 camRef=null 休眠(授权边界, 登记不动) */
  if (typeof townUiAttachBubbleCam === 'function') {
    townUiAttachBubbleCam(advTownBubbleCam);
  }
  /* T-NPC-12 prev 账本随建机建: 对全部锚 id 记缺省腿快照——到站
     跳变的比对基线; 锚点核心未装载沙盒跳过(tick 缺席旁路容差)。
     c2(T-NPC-13 §11.7.0-④): 日程锚基线=当前段目标 leg 快照(dayTime
     单钟裸名 typeof 守卫, 缺席回落 0=day 段 leg0=工作位现网零漂移;
     夜间进镇 prev=家——摆放/建账/注入三方同源零首拍跳变) */
  if (typeof TOWN_NPC_ANCHORS !== 'undefined' && typeof anchorOf !== 'undefined') {
    advTownAnchors = {};
    const dayTimeNow = (typeof dayTime !== 'undefined') ? dayTime : 0;
    for (const row of TOWN_NPC_ANCHORS) {
      const isSched = typeof TOWN_SCHEDULE_PLANS !== 'undefined' &&
          typeof townScheduleState === 'function' &&
          Object.prototype.hasOwnProperty.call(TOWN_SCHEDULE_PLANS, row.id);
      advTownAnchors[row.id] = isSched ?
        anchorOf(row.id, townScheduleState(row.id, dayTimeNow).leg) :
        anchorOf(row.id);
    }
  }
}

/* ---------- 镇民傀儡摆放宿主(T-NPC-10 接线票) ----------
   mkTownNpcPuppet/placeTownNpc(T-NPC-05 渲染适配件, 只消费不复制)的壳层
   宿主: 进镇同步摆 14 实体(注册表 TOWN_NPCS 全行=10 村民+G01+3 氛围动物,
   动物随注册表 category 一并摆放=纯氛围照常在场)、离镇清场——建机/弃机
   同节拍(「不进表」清单惯例, advTownInteractBoot 同位先例), 每次进场
   新摆不串轮。快照=纯标量 {id, look, x, y, z, yaw}(JSON 往返可测, 禁含
   THREE 对象), 傀儡 root 另账持有(快照零渲染对象, 清场摘场景用); 适配
   件/锚点表不在装载序时整段跳过(引擎替身沙盒最小装载容差, 建机 typeof
   容差同款)。站位=anchorOf(锚点表权威, 静态锚取首航点, G01 巡逻取
   leg0)+站立面 y+1(placeTownNpc 内建口径); 到站 legIndex 推进归
   T-NPC-13 巡逻账(下方 advTownPatrols), 本机摆放只建账。 */
let advTownPuppets = []; /* 只读快照账: 进镇摆放在位(纯标量行), 离镇回空
    (A.advTownState 挂点透出, T-SEAM-04 挂点先例扩形) */
let advTownPuppetRoots = []; /* 傀儡 root 另账(与快照行同序, 不透出挂点) */
let advTownIdleParts = []; /* 待机微动画骨柄账(案卷③): 行含 THREE 骨柄
    {id,kind,root,bones,x,z,baseY,yaw,off,headYaw}(非纯标量快照口径,
    advTownIdleState 验收缝透出), 摆放建/离镇清与两账同节拍 */
let advTownIdleT = 0; /* 待机相位账(秒): 注入 dt 累计(零墙钟), 空账/离镇复位 */
let advTownPatrols = []; /* 巡逻账(T-NPC-13): 行恰五键 {id,anchorId,root,
    bones,state}(root/bones 含引擎骨柄=非纯标量, advTownIdleParts 同口径;
    A.advTownState 挂点透出), 仅多航点锚入账(静态 13 锚恒 leg0 零扰动
    零事件), 摆放建/离镇清与傀儡账同节拍 */
/* 摆放(advSetDim town 分支 loadScene 之后调用, 不进 build 回调——建机
   同位先例; 同步位置零插值, MobLookKit.puppet 产物 root 直挂场景):
   幂等由 advSetDim 首行守卫保证(dim===advDim 即 return, 镇内重复进镇
   不重摆不翻倍), 摆前先清两账=任何路径零残留 */
function advTownPuppetsPlace() {
  if (typeof mkTownNpcPuppet === 'undefined' ||
      typeof placeTownNpc === 'undefined' || typeof TOWN_NPCS === 'undefined' ||
      typeof anchorOf === 'undefined') return;
  advTownPuppets.length = 0;
  advTownPuppetRoots.length = 0;
  advTownIdleParts.length = 0; /* 案卷③ idle 账摆前同步清(任何路径零残留) */
  advTownIdleT = 0;
  advTownPatrols.length = 0; /* T-NPC-13 巡逻账摆前同步清(任何路径零残留) */
  /* c2 日程读数(T-NPC-13 §11.7.0-④): 全局 dayTime 单钟裸名 typeof 守卫
     (沙盒容差惯例, 昼夜 seam 同款)——缺席回落 0=day 段(现网零漂移) */
  const dayTimeNow = (typeof dayTime !== 'undefined') ? dayTime : 0;
  for (const row of TOWN_NPCS) {
    const puppet = mkTownNpcPuppet(row.id);
    /* c2 建账分流判据=「TOWN_SCHEDULE_PLANS 含该锚」(票面 §11.7.0-④):
       日程锚带初始 leg 建日程账(G01 不在册走巡逻机, 数据面同源判定);
       核心缺席的旧沙盒照旧零账/缺省 leg(idle 建账容差同款) */
    const isSched = typeof TOWN_SCHEDULE_PLANS !== 'undefined' &&
        typeof townScheduleState === 'function' &&
        Object.prototype.hasOwnProperty.call(TOWN_SCHEDULE_PLANS, row.anchorId);
    const leg0 = isSched ?
      townScheduleState(row.anchorId, dayTimeNow).leg : 0;
    const spot = placeTownNpc(puppet, anchorOf(row.anchorId, leg0));
    if (typeof scene !== 'undefined') scene.add(puppet.root); /* 沙盒无引擎
        则只记账不挂场(advFlameMount scene 守卫同形) */
    advTownPuppetRoots.push(puppet.root);
    advTownPuppets.push({id: row.id, look: puppet.look,
      x: spot.x, y: spot.y, z: spot.z, yaw: spot.yaw});
    if (typeof townNpcIdleKindOf === 'function' &&
        typeof townNpcIdlePhaseOffset === 'function') {/* 案卷③ idle 纯面
        在册才建账(town-npc.js idle 段缺席的旧沙盒照旧零账) */
      advTownIdleParts.push({id: row.id, kind: townNpcIdleKindOf(puppet.look),
        root: puppet.root, bones: puppet.bones,
        x: spot.x, z: spot.z, baseY: spot.y, yaw: spot.yaw,
        off: townNpcIdlePhaseOffset(row.id), headYaw: 0});
    }
    const anchorRow = (typeof TOWN_NPC_ANCHORS !== 'undefined') ?
      TOWN_NPC_ANCHORS.find((a) => a.id === row.anchorId) : null;
    if (isSched) {/* c2 日程账: state=townScheduleState(id, dayTime) 带段
        初值(白天=工作位/夜间=家, 与摆放同源零首拍跳变)——账行五键零扩形
        (与巡逻账同账本异机种) */
      advTownPatrols.push({id: row.id, anchorId: row.anchorId,
        root: puppet.root, bones: puppet.bones,
        state: townScheduleState(row.anchorId, dayTimeNow)});
    } else if (anchorRow && anchorRow.waypoints.length > 1 &&
        typeof townPatrolState === 'function') {/* T-NPC-13 巡逻账(G01):
        仅多航点锚入账(静态 13 锚恒 leg0 零扰动零事件), 行为层纯核心在册
        才建账(旧沙盒缺席照旧零账, idle 建账容差同款) */
      advTownPatrols.push({id: row.id, anchorId: row.anchorId,
        root: puppet.root, bones: puppet.bones,
        state: townPatrolState(row.anchorId)});
    }
  }
}
/* 清场(advSetDim 离镇弃机同链): root 摘场景(world.js clearWorld 只清
   chunk 网格, 自挂件须自摘——advFlameOff 先例; 悬空句柄再 remove 无害)
   +两账清空(快照回空, 下次进场新摆, 与建机/弃机同节拍) */
function advTownPuppetsLeave() {
  if (typeof scene !== 'undefined') {
    for (const root of advTownPuppetRoots) scene.remove(root);
  }
  advTownPuppetRoots.length = 0;
  advTownPuppets.length = 0;
  advTownIdleParts.length = 0; /* 案卷③ idle 账离镇同链清(骨柄引用零残留) */
  advTownIdleT = 0;
  advTownPatrols.length = 0; /* T-NPC-13 巡逻账离镇同链清(状态不串轮) */
}

/* ---------- 锚点动态化消费机(T-NPC-12, README §3.3 裁决三) ----------
   装配层每帧取数(town 维度专属早退, 行身份门): 逐锚 anchorOf(id,
   legIndex) 与 prev 账本比对(anchorChanged 谓词在锚点核心, 经全局名
   消费), 到站跳变且 policy='always' 或该 NPC 正被主目标 focus 时,
   重发同形状既有事件 TOWN_UI_EVENTS.targetFocus(payload.target=
   townTargetOf 六键, anchor 恰三键 {x,y,z} 携新航点——face 不入协议
   载荷, registry 快照口径)——零协议增项(town-interact-core 冻结面零
   改动, 只消费全局名, 不在壳层定义协议件); 重发是刷新非迁移: 机器
   focusId/states 零扰动。legIndex 推进者=T-NPC-13 巡逻账(advTownPatrolTick
   每帧供数 legById「HUD 下一站」), 静态 13 锚不进表恒缺省 leg0=静态站位
   天然成立; prev 账本随建机建/随离镇
   弃机清, 每次进场新账不串轮。 */
let advTownAnchors; /* prev 快照账本: 进镇记全部 14 锚 id 的缺省腿快照,
    离镇清空(未进镇=undefined, tick 缺席旁路容差) */
function advTownAnchorTick(legById, policy = 'focused') {/* 锚点动态化消费机
    (update 每帧, 生产 legById=T-NPC-13 巡逻推进者每帧供数): 返回 {changed,
    events}——事件经返回值+emit 双面暴露(mkTownTargets 同款惯例);
    changed=本 tick 是否有任一跳变(与事件分账: 默认策略无焦点时跳变照记账零事件) */
  if (advDimRow(advDim) !== ADV_TOWN_DIM_ROW) {
    return {changed: false, events: []};
  }
  /* 锚点核心/协议面缺席或账本未建(未进镇/沙盒最小装载)旁路: 取数免费,
      容差零炸 */
  if (typeof anchorOf === 'undefined' || typeof anchorChanged === 'undefined' ||
      typeof TOWN_NPC_ANCHORS === 'undefined' ||
      typeof townTargetOf === 'undefined' || typeof TOWN_UI_EVENTS === 'undefined' ||
      typeof TOWN_INTERACTS === 'undefined' || !advTownTargets || !advTownAnchors) {
    return {changed: false, events: []};
  }
  const emit = (typeof townUiTargetEvent === 'function') ? townUiTargetEvent : () => {};
  const snap = advTownTargets.snapshot(); /* 一次 snapshot 供全 tick 用(只读:
      判定 focusId 与取 states, 零迁移零扰动) */
  const events = [];
  let changed = false;
  for (const row of TOWN_NPC_ANCHORS) {
    const next = anchorOf(row.id, legById ? legById[row.id] : undefined);
    if (!anchorChanged(advTownAnchors[row.id], next)) continue;
    advTownAnchors[row.id] = next; /* 账本写赢: 同腿重复 tick 零跳变(稀疏幂等) */
    changed = true;
    if (policy !== 'always' && snap.focusId !== row.id) continue; /* 默认聚焦才发 */
    const entry = TOWN_INTERACTS.find((e) => e.id === row.id);
    if (!entry) continue; /* 零协议条目锚(动物不入册)不重发, 跳变照记账 */
    const target = townTargetOf(entry,
        {anchor: {x: next.x, y: next.y, z: next.z}, state: snap.states[row.id]});
    const ev = {name: TOWN_UI_EVENTS.targetFocus, payload: {target}};
    emit(ev.name, ev.payload); /* 双面暴露: 返回值与 emit 同一 payload 对象 */
    events.push(ev);
  }
  return {changed, events};
}

/* ---------- 镇民待机微动画消费机(案卷③, PO 验收「NPC 站得太死」) ----------
   idle 纯面六函数(town-npc.js 案卷③段, 经全局名消费)的镇维度消费机,
   advTownAnchorTick 同位同节拍(update 链直调): 逐行 humanoid 先头转
   (headTarget 注视距离门→headStep 限步收敛; 动物头不追踪玩家, 形态表),
   再 pose(相位账+逐 id 错峰相位)→apply(骨骼旋转+根浮)。dt 注入确定性:
   零墙钟零随机零怪物库路径; 空账自愈(相位复位), 维度门在相位累计前;
   账由 advTownPuppetsPlace 建/advTownPuppetsLeave 清, 本机只消费。 */
function advTownNpcIdleTick(dt) {
  if (!advTownIdleParts.length) {
    advTownIdleT = 0; /* 空账自愈: 相位复位(重放/未进镇口径) */
    return;
  }
  if (advDimRow(advDim) !== ADV_TOWN_DIM_ROW) return; /* 维度门(镇专属) */
  if (typeof townNpcIdlePose !== 'function' ||
      typeof townNpcIdleApply !== 'function' ||
      typeof townNpcIdleHeadTarget !== 'function' ||
      typeof townNpcIdleHeadStep !== 'function' ||
      typeof pos === 'undefined') return; /* idle 纯面/玩家位缺席旁路容差 */
  advTownIdleT += dt;
  for (const row of advTownIdleParts) {
    if (row.kind === 'humanoid') {/* 头转朝玩家(动物不追踪, 形态表) */
      row.headYaw = townNpcIdleHeadStep(row.headYaw,
          townNpcIdleHeadTarget(row.yaw, row.x, row.z, pos.x, pos.z).yaw, dt);
    }
    const idlePose = townNpcIdlePose(advTownIdleT + row.off, row.kind);
    townNpcIdleApply(row, row.kind, idlePose, row.baseY, row.headYaw);
  }
}

/* ---------- 巡逻推进者+位姿施加消费机(T-NPC-13, a2+b1 拍板口径) ----------
   行为层纯核心(town-npc-behavior-core.js 四函数, 经全局名消费)的镇维度
   装配机, advTownAnchorTick 同位同节拍(update 链直调):
   · advTownPatrolTick(dt): 逐巡逻行 step(核心恒返新对象, 写赢行 state)
     并产 legById「HUD 下一站」映射((leg+1)%n——行走中标记=到站锚而本体
     在路上, 到站瞬间 legIndex 推进刷新标记, 裁决三到站跳变节奏逐字保持)
     返回给 update 链喂 advTownAnchorTick 供数; 静态 13 锚不进映射(恒
     leg0 零扰动零事件)。
   · advTownPatrolApply(): 恒写 root.x/z/yaw+快照行同步(快照=实位,
     T-SEAM-04 一致性缝, 零写 y——y 通道归 idle 呼吸), 仅 moving 帧写
     四肢(与 townNpcIdleApply 同号约定: armL=+armSwing/armR=−armSwing/
     legL=+legSwing/legR=−legSwing, 左臂右腿同相自然步态; 停驻帧零写
     四肢=idle 接管, 通道分账); G01 flower/hip 等恒零骨不在写集=零触碰。
   dt 注入确定性零墙钟零随机; 维度门+空账+核心缺席旁路容差(旧沙盒最小
   装载不炸, idle 同款); 账由 advTownPuppetsPlace 建/advTownPuppetsLeave
   清, 本机只消费。 */
function advTownPatrolTick(dt) {
  if (advDimRow(advDim) !== ADV_TOWN_DIM_ROW) return null; /* 维度门(镇专属) */
  if (!advTownPatrols.length || typeof townPatrolStep !== 'function' ||
      typeof townPatrolLegById !== 'function') return null; /* 空账/核心
      缺席旁路容差(取数免费零炸, idle 缺席旁路同款) */
  /* c2 日程读数: 全局 dayTime 单钟裸名 typeof 守卫(沙盒容差惯例)——
     日程机=纯函数 f(dayTime), 每帧读数经参数注入(零墙钟) */
  const dayTimeNow = (typeof dayTime !== 'undefined') ? dayTime : 0;
  const legById = {};
  for (const row of advTownPatrols) {
    /* c2 逐行分流(票面 §11.7.0-④): PLANS 在册=日程机 townScheduleStep(
       state, dayTime, dt); 否则巡逻机 townPatrolStep(state, dt) 原样
       (G01 零触碰)——机种由建账分流定, 本处按锚 id 再判同源判据 */
    if (typeof TOWN_SCHEDULE_PLANS !== 'undefined' &&
        typeof townScheduleStep === 'function' &&
        Object.prototype.hasOwnProperty.call(TOWN_SCHEDULE_PLANS, row.anchorId)) {
      row.state = townScheduleStep(row.state, dayTimeNow, dt);
      legById[row.anchorId] = townScheduleLegById(row.state)[row.anchorId];
    } else {
      row.state = townPatrolStep(row.state, dt);
      legById[row.anchorId] = townPatrolLegById(row.state)[row.anchorId];
    }
  }
  return legById;
}

function advTownPatrolApply() {
  if (advDimRow(advDim) !== ADV_TOWN_DIM_ROW) return; /* 维度门(镇专属) */
  if (!advTownPatrols.length || typeof townPatrolPose !== 'function') return;
  for (const row of advTownPatrols) {
    /* c2 位姿供给分流(§11.7.0-④「日程 pose 恰七键同形」的消费面): 日程行
       走 townSchedulePose(from=wp[leg] to=wp[leg+dir]——逆行腿 dir=-1 的
       插值通道; 巡逻 pose 恒取 leg+1 对逆行腿会反插), 位姿写入/快照同步/
       四肢通道分账循环体逐字复用零改形 */
    const isSched = typeof TOWN_SCHEDULE_PLANS !== 'undefined' &&
        typeof townSchedulePose === 'function' &&
        Object.prototype.hasOwnProperty.call(TOWN_SCHEDULE_PLANS, row.anchorId);
    const pose = isSched ? townSchedulePose(row.state) : townPatrolPose(row.state);
    if (row.root && row.root.position) {
      row.root.position.x = pose.x;
      row.root.position.z = pose.z;
      if (row.root.rotation) row.root.rotation.y = pose.yaw;
    }
    const snap = advTownPuppets.find((s) => s.id === row.id);
    if (snap) {/* 快照=实位逐键同步(零 y 键: y 通道归 idle, 零写) */
      snap.x = pose.x;
      snap.z = pose.z;
      snap.yaw = pose.yaw;
    }
    if (pose.moving && pose.walkPose) {/* 仅行走帧写四肢; 停驻帧零写
        (idle 微动画接管——「停驻望广场」+呼吸不中断, 通道分账) */
      const bones = row.bones || {};
      if (bones.armL) bones.armL.rotation.x = pose.walkPose.armSwing;
      if (bones.armR) bones.armR.rotation.x = -pose.walkPose.armSwing;
      if (bones.legL) bones.legL.rotation.x = pose.walkPose.legSwing;
      if (bones.legR) bones.legR.rotation.x = -pose.walkPose.legSwing;
    }
  }
}

let advBubbleCamVec = null; /* 视采样复用向量(250ms 采样拍频, 零每帧垃圾) */
function advTownBubbleCam() {/* 波次三专项一: 真相机参数读数(引擎对象只读,
    引擎文件零改动)。相机视线≠玩家视角射线(第三人称 rig, 波次二走查实证
    差 10.6°), 投影口径=getWorldDirection 反算视角朝向(townHlProject voxel
    朝向式: 朝向零值面北 -Z, 仰角正=仰视)+fov/aspect 直读+origin=相机位
    (屏幕像素级准)。Node/替身沙盒 camera/THREE 缺席早退 null(零伪造,
    与 mkTownUi camRef 缺省 null 同守卫形)。命名 dirYaw/dirPitch(规范守门:
    模式文件玩家六绑定字面零直写, 局部名避开 yaw/pitch 裸字) */
  if (typeof camera === 'undefined' || !camera || !camera.position ||
      typeof THREE === 'undefined' || !camera.getWorldDirection) return null;
  if (!advBubbleCamVec) advBubbleCamVec = new THREE.Vector3();
  const d = camera.getWorldDirection(advBubbleCamVec);
  const dirPitch = Math.asin(Math.max(-1, Math.min(1, d.y)));
  const dirYaw = Math.atan2(-d.x, -d.z);
  return {
    origin: {x: camera.position.x, y: camera.position.y, z: camera.position.z},
    dir: {x: d.x, y: d.y, z: d.z},
    yaw: dirYaw, pitch: dirPitch,
    fovDeg: camera.fov, aspect: camera.aspect,
    vw: window.innerWidth, vh: window.innerHeight,
  };
}

/* 神殿可疑地板踩塌(审查修复 P1): 站上神殿室内中央 2×2 砂岩地板 → 4 格塌空
   (先记账后破坏, 爆炸段同款 seam——editBlock 走光场/级联/脏标全链) + 塌沙音 +
   话术; 正下方 y22~23 是建场竖井, 掏掉地板即坠入宝箱室(落室地板 y17, 无摔落
   伤害=坠落限速口径)。幂等: 塌后脚下不是砂岩, 判据天然不复发; edits 已记账
   重进不复位(一次性机关, 塌开的入口保持敞开); 级联不进任务(机关塌落不算孩子挖的) */
function advTempleTrapTick() {
  if (advMap !== 'desert') return;
  const bx = Math.floor(pos.x); const bz = Math.floor(pos.z);
  const by = Math.floor(pos.y - 0.05); /* 脚下支撑格(站上地板=trapY 层) */
  if (getBlock(bx, by, bz) !== B_SANDSTONE || !advTempleTrapOn(bx, bz)) return;
  for (const c of advTempleTrapCells()) {
    if (getBlock(c.x, c.y, c.z) === 0) continue; /* 已塌格跳过(半塌态补刀) */
    advMarkEdit(c.x, c.y, c.z, 0);
    advCascadeApply(editBlock(c.x, c.y, c.z, 0), false);
  }
  advSfx('sand_collapse');
  advSpeak('哇——地板塌啦！下面藏着宝贝！');
  advToast('🕳️ 可疑地板塌啦！');
}

/* ============================================================
   T12 挖掘与采集 — 交互段(挂 onMouse/update)
   (蓄力步进/放置合法性/食物政策/树苗计时纯函数在 adventure-core.js;
    蓄力循环/放置/破坏/门开关的壳段在 place-kit.js, 本段只剩状态与输入)
   ============================================================ */
const advSaplings = new Map(); /* 树苗计时 "x,y,z"→{x,y,z,left}; 重进经全图扫描重建 */
const advMine = {down: false, t: 0, key: '', need: 0, drops: true, swingT: 0}; /* 蓄力状态机 */
let advMouseHeld = false; /* 桌面按住标志(document mousedown/up 维护; 失焦/解锁经 onHold(false) 自愈 —
  丢 mouseup 不再卡连挖): 按住连挖, 触屏单击挖一块 */

/* TNT 短按/按住二分(D3, 挖掘硬度修正): mousedown 只记账不点燃 — 松手
   <0.25s = 点燃(现状口径), 按住 ≥0.25s = 转蓄力挖走回收(hard 0)。
   触屏单击天然走「松手」分支(advMouseHeld 恒 false)。状态机纯步进
   advTntTapStep/ADV_TNT_TAP_T 在 adventure-core, 这里持状态与面板守卫。 */
let advTntTap = null; /* {x, y, z, held} | null */
function advTntTapTick(dt) {
  const r = advTntTapStep(advTntTap, advMouseHeld, ADV.panelOpen || advFurnace.isOpen(), dt);
  advTntTap = r.state;
  if (r.act && r.act.ignite && getBlock(r.act.x, r.act.y, r.act.z) === B_TNT) {
    advIgnite(r.act.x, r.act.y, r.act.z); /* 块还在才点(被掀走则作废) */
  }
  if (r.act && r.act.mine) advMine.down = true; /* 按住转蓄力(准星已移开则蓄力链自清) */
}

/* 准星命中(每帧蓄力判定用) → kit 静态件薄转发(Node 测试无相机件返 null) */
function advAimHit() {
  return PlaceKit.aimHit();
}

/* PO 案④(树 3c89723) 穿体豁免判据: 视线段(CameraRig.aim(camera) 的 origin
   起 PLAYER.reach 长)与镇傀儡盒(账本单源 advTownPuppets, 盒=x±0.5/y..y+2/
   z±0.5, placeTownNpc 站立面 y=锚+1 故盒顶=锚+3)做 seg-AABB 相交测试——
   镇内(账本非空)视线穿镇民身体即挡, 挖掘两入口豁免(onMouse(0) 不起蓄力/
   advMineTick 喂点熄火); 主世界账本恒空恒 false 零影响(锄地/播种/雕刻等
   advAimHit 其余消费面不经此门)。相机件缺席(Node 沙盒)恒 false */
function advTownAimBlocked() {
  if (!advTownPuppets.length) return false;
  if (typeof CameraRig === 'undefined' || typeof camera === 'undefined') return false;
  const a = CameraRig.aim(camera);
  for (const p of advTownPuppets) {
    if (advSegHitsBox(a.origin, a.dir, PLAYER.reach,
        p.x - 0.5, p.x + 0.5, p.y, p.y + 2, p.z - 0.5, p.z + 0.5)) return true;
  }
  return false;
}

/* 线段-轴对齐盒相交(slab 法): [origin, origin+dir*len] 与盒 [x0,x1]*[y0,y1]*
   [z0,z1] 逐轴投影区间求交, 公共段 [t0,t1] 与 [0,len] 非空即相交; 轴平行
   分量(dir 分量为 0)退化为原点片内判定 */
function advSegHitsBox(o, d, len, x0, x1, y0, y1, z0, z1) {
  let t0 = 0;
  let t1 = len;
  const slabs = [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]];
  for (let i = 0; i < slabs.length; i++) {
    const oc = slabs[i][0];
    const dc = slabs[i][1];
    const lo = slabs[i][2];
    const hi = slabs[i][3];
    if (dc === 0) {
      if (oc < lo || oc > hi) return false; /* 轴平行且在片外: 永不相交 */
      continue;
    }
    let ta = (lo - oc) / dc;
    let tb = (hi - oc) / dc;
    if (ta > tb) {
      const swap = ta;
      ta = tb;
      tb = swap;
    }
    if (ta > t0) t0 = ta;
    if (tb < t1) t1 = tb;
    if (t0 > t1) return false;
  }
  return true;
}

/* 蓄力清零(松手/换目标不可挖/面板打开/退出模式) → kit 薄转发 */
function advMineStop() {
  advPlaceKit.mineStop(advMine);
}

/* 级联块结算(方块级联设计稿 D4/D5/P6): 记账编排(移动两格/树苗撤表/掉落清单/
   任务旗标)纯段在 adventure-core(advCascadeLedger, 存档红线件——重进不复活:
   漏记会复活半棵树), 编辑动作经 sink 接线到本壳的记账/掉落/任务入口;
   观感(整树倒话术)留此回调。quest=true 蓄力链视同玩家亲手挖; TNT 链传
   false——「TNT 掀掉的不算」既有口径。 */
const advCascadeSink = {
  mark: advMarkEdit,
  sapling: (x, y, z) => advSaplings.delete(blockKey(x, y, z)),
  crop: (x, y, z) => advWheats.delete(blockKey(x, y, z)), /* 麦苗脱落撤生长计时(farm-and-recipe D3) */
  drop: (id, n, x, y, z) => Drops.spawn(id, n, x, y, z),
  questMine: advQuestMine,
  mined: advOreMined, /* 生态恢复: 矿位开采记账(挖掘/TNT 两路同经 advCascadeLedger) */
};
/* ---------- 放置链 kit 实例(PlaceKit, docs/showroom-design.md §8): 探险政策全走缝 ----------
    规则(合法性/结构/级联/掉落/蓄力)早已在纯函数与 kit, 这里只注入探险侧
    政策: 世界档 journal+站点缓存(onEdit=advMarkEdit) · 任务 tally+树苗挂表
    (onPlaced) · 快捷栏同步(onConsume) · 级联 sink(advCascadeSink 原样) ·
    整树倒话术 · 磨损(advWearHeld('mine')) · 儿童 TTS/toast/音效 · 准星环/
    挥动 · 网格收口(传送门直写) · 硬块话术(advMineHardText 纯 seam 原样)。
    体验馆是同一缝上的另一个 adapter(dev 降噪: 无 journal/无 TTS/静默)。 */
const advPlaceKit = PlaceKit.mkEditor({
  inv: advInv,
  sel: () => advHb.sel,
  pos: () => pos,
  yaw: () => yaw, /* 床放置轴向(两格床改版): 玩家朝向主导轴定床头伸向 */
  onEdit: advMarkEdit,
  onPlaced: (blockId, x, y, z) => {
    if (blockId === B_CRAFT) advTally('place_craft_table', 1); /* T15: 站点放置记账(任务链消费的两键) */
    if (blockId === B_FURNACE) advTally('place_furnace', 1);
    if (blockId === B_CHEST) advTally('place_chest', 1); /* 引导链 v2: 箱子步(合成/放置/打开三条件) */
    if (BLOCKS[blockId] && BLOCKS[blockId].campfire) {
      advCampfires.plant(x, y, z); /* 篝火放置即燃: 侧账建满时长(树苗挂表同缝, spec §3.3) */
      advCampfireFx.open(x, y, z); /* 放置即燃特效(T-C9 §5.5): 点燃 pop+三发射器 0.5s 渐起 */
      advSfx('campfire_lit'); /* 点燃声与点燃过渡同拍(T-C11 登记接线, spec §3.7「点燃 1 声(放置/重燃同点)」/§5.5-3) */
    }
    if (blockId === B_SAPLING) {
      advTally('place_sapling', 1); /* 引导链 v2: 种树苗步(砍了树要种回去) */
      advSapPlant(x, y, z);
    }
  },
  onLootChestBreak: (x, y, z, id, quest) => {
    /* 探宝任务键随箱型迁移(D19): 副本宝箱室的小宝箱可敲不可开——chest_den
        计数从「打开 B_CHEST」迁到「打碎小宝箱」, 场景+坐标双判定照旧
        (advMapChestKey 防冒名); TNT 链 quest=false 不计数(P6: 掀掉的不算
        任务), 补给照掉。他图结构键仍是 B_CHEST 开箱计数, 与此互不干扰 */
    if (!quest) return;
    const ck = advMapChestKey(advSceneKey(), x, y, z);
    if (ck) advTally(ck, 1);
  },
  onConsume: advSyncHotbar,
  /* 破坏结算成功钩(T-H04 补票, T-H03 遗留漏挂收拢): 玩家直接破坏采样 +breakExh
     (spec §4.2/D8 0.005/格)——挂 kit 一处收拢三路(蓄力链 mineTick 内直调/右键拆门/
     advBreakBlock 测试包装), 级联 applyCascade 与 TNT 引擎结算不经 breakBlock=
     天然零加账; 体验馆同 kit 实例, profile 门关零入账(advHungerAccrue 内 gate) */
  onBreak: () => advHungerAccrue({breaks: 1}),
  onPortalPlaced: (by, px, pz) => advBeamAdd(by, px, pz), /* 这扇门的光束顺路锚上(切界时随全量重锚) */
  /* 篝火重燃后钩(篝火 T-C3, spec §3.4): tryCampfireRelight 命中(id 已互换
     熄→燃)回来挂账+话术——台账归消费方, kit 零世界写零世界读纪律不破。
     plant=满时长重建(重燃=新的一炉, 非余量续算); 话术单源 advCampfireRelightHint
     (tts/desc 逐字定稿, 零第二文案源) */
  onCampfireRelit: (x, y, z) => {
    advCampfires.plant(x, y, z);
    advCampfireFx.open(x, y, z); /* 重燃=新的一炉(T-C9 §5.5 点燃过渡共用): 重开渐起重爬非续旧 */
    advSpeak(advCampfireRelightHint.tts); /* TTS 通道零改动(评审 SPEC-1: 触发时点原样) */
    /* 视觉通道=kitHintShow 气泡(T-C3 评审 SPEC-1 裁定): 重燃提示是「物品认知」
       教学面(ADR 0018 可供性), 走 mode-kit §② 气泡通道——name+desc 双行全消费,
       3.2s 档复用其渲染路径(零第二份实现); toast 通道退役(两通道分工: toast
       承载系统消息, 气泡承载物品认知, mode-kit 头注 §②) */
    ModeKit.kitHintShow(advCampfireRelightHint, document);
    advSfx('campfire_lit'); /* 点燃声与气泡/TTS 同拍(T-C11: 熄灭态点击重燃成功同拍, 与放置同键共用, §7.1 触发列) */
  },
  cascade: advCascadeSink,
  /* 级联随迁缝(重力 TNT, 2026-12 用户票): TNT=fall 旗标后点燃中被级联移动的
     引信坐标跟到落点(挖掘/蓄力链/TNT 链/配对方块四路径全经 applyCascade
     一缝收口; 体验馆共用本 kit 实例——无引信, 空转无害) */
  onCascade: (removed) => advFusesFollow(removed),
  /* T7 R10 补口(波次二): 级联链豁免——屏障件脚下的普通地形可被炸/挖(放开语义,
     判据只保件不保土), 但 fell 连桩判定(cascade-core P15)会把原木桩/栈桩整串
     放倒, 且级联移除在 editBlock→cascadeRemove 内已直写世界(不经 sink 四出口、
     不留 edit 记账)——上波次一只拦 sink 挡不住这条旁路。cascadeGuard 在账本前
     把受保护格原位复原(直写+网格收口, 不掷掉落)并从清单剔除(纯桩倒不喊整树倒);
     TNT/蓄力链/配对方块三路径同经 applyCascade, 一缝收口。判据复用
     advEdgeTntProtected(场景门同款, 下界/副本静默) */
  cascadeGuard: (removed) => removed.filter((r) => {
    if (!advEdgeTntProtected(r.x, r.y, r.z)) return true;
    if (r.id && !getBlock(r.x, r.y, r.z)) {
      setBlockRaw(r.x, r.y, r.z, r.id); /* 原位复原(voxel setBlockRaw 自失效高度缓存) */
      advMeshTouch(r.x, r.z); /* 复原格网格收口(直写不经 editBlock 的触链) */
    }
    return false;
  }),
  onFelled: () => {/* 整树倒: 只为含原木的级联喊话(火把/草丛脱落不出声) */
    advSpeak('哇！大树倒啦！');
    advToast('🌳 大树倒啦！');
  },
  wear: () => advWearHeld('mine'),
  say: advToast, /* say/speak/sfx 媒体三通道经包装走政策缝 advProfile(U2): 缺省直通, U4 dev 静默 */
  speak: (t) => advSpeak(t),
  hint: (h) => ModeKit.kitHintShow(h, document), /* T-C10b 篝火失败教学气泡(kitHintShow 单源, C3 重燃气泡同装配) */
  sfx: advSfx,
  ring: advRingSet,
  swing: () => Avatar.swing(),
  mesh: {touch: advMeshTouch, flush: advMeshFlush},
  hardText: advMineHardText,
  /* T7 禁放柱守卫(方案 P3): 三向屏障足迹列整列禁放(北山体/南沙脊/西深水带,
     y 全高; 东向不设禁放柱=翻栅栏彩蛋, 拍板语义), 翻越拦截口径=垫塔/架桥
     第一格必落禁放列。场景门=主世界 home 图(边界带只建在 home, 下界/副本
     共享坐标域必须排除——advSceneKey 同款判); 判据消费 AC 契约函数
     advEdgeProtectedZone(波次一甲并行落地, typeof 守卫=未落地时静默不拦)。
     showroom 与冒险共用本 kit 实例(v2 统一终态, showroom.js「pk = advPlaceKit」),
     其世界同为 home 边界带世界=守卫语义一致非误伤; R9 的「不误伤无边界带
     世界」由场景门保证(下界/副本零影响) */
  placeGuard: (x, y, z) => advTownPlaceGuardAt(x, y, z) ||
      (advDim === 'overworld' && advMap === 'home' &&
      typeof advEdgeProtectedZone === 'function' && advEdgeProtectedZone(x, z)),
});
function advCascadeApply(removed, quest) {
  return advPlaceKit.applyCascade(removed, quest);
}

/* 破坏结算 → kit 薄转发(挂点名保留, advBreakBlock 既有测试/TNT 链零改动)。
   T-H04 补票: 耗竭采样收拢进 kit onBreak 钩(破坏结算成功一处)——蓄力链
   mineTick 内直调不经本包装, 旧「采样挂包装」漏挂蓄力链, 现三路同经 kit 钩
   一处(本包装→kit→钩, 行为面不变仍恰一次) */
function advBreakBlock(x, y, z, id, bt) {
  advPlaceKit.breakBlock(x, y, z, id, bt);
}

/* 「挖不动」话术(微默认3, D5/D7): 无 hard 方块 = 声明式不可破坏, 蓄力链不起
   进度, 改给 3s 节流的儿童话术(节流账本在 place-kit 实例内, tickTimers 递减);
   判据用 ADV_B 集中解析(精简装载守卫), 其余无 hard 方块(水等)保持静默 */
function advMineHardText(id, x, y, z) {/* 目标格 → 话术(纯 seam, 单测直触); 空串 = 不出声。
    T7 扩签名 (id,x,y,z): 坐标供边界屏障判据(PK mineTick 起手统一问询——屏障
    件与带内可挖件同 id, 只有坐标判据能分; 老调用 (id) 形态坐标缺席=undefined,
    屏障分支自然跳过零影响) */
  /* U4 镇域话术缝(T2b, ADR-0018): 镇维度**早返**——只消费镇判据, 命中出
     镇话术, 未命中静默, 绝不落 home 方位分支(镇坐标喂 home 高度场/方位桶
     =跨图误判语义错位: pier/翼墙域 z29..31 撞 home 北雪桶 z≤31 等)。维度
     门=行身份比对(壳层先例口径); 判据消费 townProtectedAt(typeof 守卫=
     判据件缺席时静默零炸)。话术=design-lead 定稿 2026-11-16, 见把关记录
     「U4 话术定稿」节(.scratch/town-east-boundary/gate-review-town-side.md);
     测试只锁非空+零 home 方位特征词, 换字面不破测试 */
  if (advDimRow(advDim) === ADV_TOWN_DIM_ROW) {
    if (x != null && typeof townProtectedAt === 'function' && townProtectedAt(x, y, z)) {
      return '小镇的东西盖得牢牢的，挖不动哦——它们护着你回家呢！';
    }
    return '';
  }
  /* T7 屏障拒绝(方案 P2): 判据命中(未解锁屏障体)→分向占位文案。文案骨架=各向
     spec 建议(北=§6 例句原文; 南/西=§7/§6 挡路主案改「挖不动」同族占位;
     东=§7 拒绝话术原文, T-SEAM-02 随恒开放改稿→视觉 spec §B.4 定稿见下),
     称谓与终稿归 T8 话术过目——R8 纪律: 不改文案骨架。
     判据消费 AC 契约函数 advEdgeProtectedAt(波次一甲并行落地, typeof 守卫=
     甲未落地时此分支静默零炸)。
     〔world-tuning·W1-02〕分向改派生: 方向词取自 AC advEdgeProtectedDir
     (判据唯一权威, 与 At 同源同票——At 命中则 Dir 必非空), mode 层带缘
     阈值副本(z≤31/z≥128/x≤31)收口退役; 映射检序北/南/西, 其余(=east)→栅栏句 */
  if (x != null && typeof advEdgeProtectedAt === 'function' && advEdgeProtectedAt(x, y, z)) {
    const dir = advEdgeProtectedDir(x, y, z); /* AC 方向词权威(判据唯一份, 零第二份) */
    if (dir === 'north') return '这堆雪冻得硬邦邦的，挖不动——先去把任务做完，它自己会让开的！';
    if (dir === 'south') return '沙丘晒得硬邦邦的，挖不动——先去把任务做完，等风停了它就让路！';
    if (dir === 'west') return '这片雾塘又深又沉，挖不动——先去把任务做完，沼泽会一直等你！';
    /* T-SEAM-02 east 改稿(视觉 spec §B.4 定稿逐字): 保护理由换成指路,
       零否定收尾——「还没盖好」与恒开放(随时可去)矛盾, 退役 */
    return '栅栏和牌子不能拆哦～从小路走过去就是小镇啦！'; /* 其余=east(恒开放向) */
  }
  if (id === ADV_B.portal || id === ADV_B.obsidian) return '传送门是魔法做的，挖不动哦';
  if (id === ADV_B.netherrack || id === ADV_B.glowstone || id === ADV_B.brick) {
    return '这块石头太硬啦，挖不动哦';
  }
  return '';
}

/* 蓄力推进(update 每帧) → kit 薄转发: 状态(advMine)/准星(advAimHit)/
   按住(advMouseHeld)/面板守卫是探险输入, 循环编排与破坏结算全在 kit */
function advMineTick(dt) {
  /* 穿盒喂 null 熄火(PO 案④按住半边): kit 收 null 视同指空→mineStop,
      按住态不跟挖过镇民; 判据与 onMouse(0) 起步豁免同源单份 */
  advPlaceKit.mineTick(advMine, advTownAimBlocked() ? null : advAimHit(), dt,
      {held: advMouseHeld, panelOpen: ADV.panelOpen || advFurnace.isOpen()});
}

/* 放置交互 → kit 薄转发(挂点名保留, 既有测试/触屏 mkMainAct 零改动):
   单格放置 + 门/传送门结构拦截分支全在 kit, 树苗挂表经 onPlaced 缝回来 */
function advTryPlace(hit) {
  return advPlaceKit.tryPlace(hit);
}

/* 下界传送门放置 → kit 薄转发(挂点名保留; 结构/记账/扣件全在 kit,
   光束观感经 onPortalPlaced 缝回探险) */
function advPlacePortal(hit) {
  return advPlaceKit.placePortal(hit);
}

/* 门放置 → kit 薄转发(挂点名保留, door-window 既有测试零改动) */
function advPlaceDoor(hit) {
  return advPlaceKit.placeDoor(hit);
}

/* 配对方块破坏 → kit 薄转发(TNT 链 quest=false 同走此处; 门/床/宝箱全族
    一张行注册表 js/paired-block-core.js, 移除点不再逐个点名接线——
    2026-11-04 架构评审候选①; 蓄力链在 kit breakBlock 内直调, 不经此转发。
    id=被破坏方块号: 触发格身份门(bed/lchest 旗标)读它) */
function advPairedBreakApply(bx, by, bz, quest, id) {
  advPlaceKit.pairedBreakApply(bx, by, bz, quest, id);
}

/* 树苗挂表: 20s 后长成(D7); 重进经 advRescanSaplings 全图重建计时 */
function advSapPlant(x, y, z) {
  advSaplings.set(blockKey(x, y, z), {x, y, z, left: ADV_SAP_GROW});
}

/* 树苗长成: SceneKit.tree(确定性外观与地形树一致) + 足迹逐块记账(纯段
   advGrowMark 在 adventure-core: y..y+7 / ±2 粗扫, 重放同值幂等) */
function advGrowTree(x, y, z, line) {/* 长树全链: SceneKit.tree + 足迹逐块记账(纯段
   advGrowMark: y..y+7 / ±2 粗扫, 重放同值幂等) + 网格收口 + toast(树苗/自主恢复两路共用) */
  SceneKit.tree(x, y, z);
  advGrowMark(x, y, z, getBlock, advMarkEdit);
  for (let dx = -2; dx <= 2; dx++) {/* 网格收口: 树 footprint ±2 与 advGrowMark 同款——
      SceneKit.tree 也是 setBlockRaw 直写, 不标脏会长出「看不见的树」 */
    for (let dz = -2; dz <= 2; dz++) advMeshTouch(x + dx, z + dz);
  }
  advMeshFlush();
  advToast(line || '🌱 小树苗长成大树啦！');
}

/* 树苗计时推进(update 每帧): 到期先过占位预检(拒绝式——被实体方块围住就
   不长, 重挂 20s 再试, MC 受阻树苗同语义, 调研稿 §2.2), 过检才长 */
function advSapTick(dt) {
  for (const s of advSapDue(advSaplings, dt)) {
    if (!advTreeSpotOpen(s.x, s.y, s.z, getBlock)) {
      advSapPlant(s.x, s.y, s.z);
      continue;
    }
    advGrowTree(s.x, s.y, s.z);
  }
}

/* 全图扫树苗重建计时(init 重放 edits 后调): 计时不落盘, 重进重挂 20s */
function advRescanSaplings() {
  for (let x = 0; x < WORLD_W; x++) {
    for (let z = 0; z < WORLD_D; z++) {
      for (let y = 1; y < WORLD_H; y++) {
        if (getBlock(x, y, z) === B_SAPLING) advSapPlant(x, y, z);
      }
    }
  }
}

/* ---------- 农田生长(farm-and-recipe 设计稿 D3): 计时 Map 不落盘, 重进
   advRescanWheats 全图扫未熟麦重挂——树苗计时同款三通道(挂表/推进/撤表);
   纯判定(下一阶段/可垦/可种/可催)在 adventure-core ---------- */
const advWheats = new Map(); /* 生长计时 "x,y,z"→{x,y,z,left}; 每阶段 20s(D7) */
function advWheatArm(x, y, z) {
  advWheats.set(blockKey(x, y, z), {x, y, z, left: ADV_WHEAT_GROW});
}
/* 阶段推进: 换 id + 记账 + 收口(setBlockRaw 直写不标脏会长出「看不见的麦子」,
   advGrowTree 同理); 未熟重挂下一阶段, 成熟撤表静等收割(0=无下一步不动作) */
function advWheatAdvance(x, y, z) {
  const nxt = advWheatNext(getBlock(x, y, z));
  if (!nxt) return;
  setBlockRaw(x, y, z, nxt);
  advMarkEdit(x, y, z, nxt);
  advMeshTouch(x, z);
  advMeshFlush();
  if (advRipenOk(nxt)) advWheatArm(x, y, z);
}
function advWheatTick(dt) {/* 生长推进(update 每帧): 复用 advSapDue 通用到期步进 */
  for (const s of advSapDue(advWheats, dt)) advWheatAdvance(s.x, s.y, s.z);
}
function advRescanWheats() {/* 全图扫未熟麦重建计时(init 重放 edits 后调) */
  for (let x = 0; x < WORLD_W; x++) {
    for (let z = 0; z < WORLD_D; z++) {
      for (let y = 1; y < WORLD_H; y++) {
        if (advRipenOk(getBlock(x, y, z))) advWheatArm(x, y, z);
      }
    }
  }
}

/* ============================================================
/* ============================================================
   生态恢复·壳装配 (docs/eco-recovery-design.md §1/§3, ADR 0006) — 账本接线
   纯函数段(占位预检/凋零派生/矿位结算)在 adventure-core; 这里只持账本与
   施加(树苗同款: 计时不落盘, 重进重扫重建)。
   ============================================================ */
function advTodayOrd() {/* 今日日序数(生态恢复日期唯一换算点): 精简装载环境
   (体验馆 vm 子集)无 CampCore/budgetDateStr 时回落 NaN——消费方 NaN 比较
   恒不到期/成年兜底, item-hint 的 SpeechKit 守卫同款口径 */
  return (typeof budgetDateStr === 'function' && typeof CampCore !== 'undefined') ?
    CampCore.dayIndex(budgetDateStr(Date.now())) : NaN; /* 裁决修测: 裸调用产
    'NaN-NaN-NaN' → today 恒 NaN → 回填链不可达(E-10 基线测现形; 票外潜伏
    缺陷最小处置, 待追认) */
}
function advBuildScene(row) {/* 建场统一缝(init/切图/回界三处共用): 矿位白名单
   先清后建——建场期 advTryOre 逐位记录, 同 seed 同清单, 回填只认本场清单 */
  advOreSpotsReset();
  advLootReset(); /* 真宝箱登记表与矿位同拍清空(R-01): 每场重建, 建场件重新登记 */
  row.build();
}
function advOreMined(id, x, y, z) {/* 生态恢复开采记账(级联账本 mined sink——挖掘/TNT
   两路同经 advCascadeLedger): 矿石记开采日(oreRegen 跨天回填依据), home 南瓜
   生长点记采集时 dayTime(pumpkinRegen 游戏日一茬, mob-crafting T2), 当日均不回填 */
  if (advIsOre(id)) {
    advOreRegen[advOreKey(advSceneKey(), x, y, z)] = budgetDateStr(Date.now()); /* 裁决修测:
        裸调用产 'NaN-NaN-NaN' → 开采账日期全坏 → 永不到期(票外潜伏缺陷最小处置, 待追认) */
    advStore.touch();
    return;
  }
  if (id === B_PUMPKIN && advMap === 'home') {
    const hit = advPumpkinSpots().find((s) => s.x === x && s.y === y && s.z === z);
    if (hit) {
      advPumpkinRegen[hit.i] = dayTime;
      advStore.touch();
    }
  }
}
function advRescanTreeRegen() {/* 进场重扫(advRescanSaplings 同拍同法): 凋零树位逐个
   挂抖动恢复计时——SceneKit.rand 派生 ±JIT 错峰; 树位清单是 home 常量派生,
   他图清账不挂(远征图树不参与自主恢复, 附录 B 差异 2 的范围注记) */
  advTreeRegen.clear();
  if (advMap !== 'home') return;
  for (const s of advTreeRegenSpots(advTreeSpots(), ADV_GROUND, advHeightAt, getBlock)) {
    const jit = (SceneKit.rand(s.x, s.z, 7301) * 2 - 1) * ADV_TREE_REGROW_JIT;
    advTreeRegen.set(blockKey(s.x, s.y, s.z), {x: s.x, y: s.y, z: s.z, left: ADV_TREE_REGROW_S + jit});
  }
}
function advTreeRegenTick(dt) {/* 凋零树位到期(update 每帧, 与树苗同拍): 基格已有
   原木=孩子补种赢了 → 撤销; 占位预检不过 → 重挂再试(拆了占位建筑树会回来);
   过检 → 走 advGrowTree 全链(足迹记账+网格收口, 重放幂等) */
  for (const s of advSapDue(advTreeRegen, dt)) {
    if (getBlock(s.x, s.y, s.z) === ADV_LOG_ID) continue;
    if (!advTreeSpotOpen(s.x, s.y, s.z, getBlock)) {
      advTreeRegen.set(blockKey(s.x, s.y, s.z), {x: s.x, y: s.y, z: s.z, left: ADV_TREE_REGROW_RETRY_S});
      continue;
    }
    advGrowTree(s.x, s.y, s.z, '🌲 空地上的小树悄悄长回来啦！');
  }
}
function advOreRegenTick() {/* 到期矿位回填(跨天拍板②): 只结当前场景的账——日期早于
   今日的矿位, 空气位回填原矿种(edits 记账+网格收口, 重放幂等), 被占位销账
   (玩家改建永久优先于恢复); 矿种从建场期白名单查, 查无=孤儿账一并销 */
  const keys = Object.keys(advOreRegen);
  if (!keys.length) return; /* 空账速返(常见路径) */
  const today = advTodayOrd();
  if (Number.isNaN(today)) return; /* 精简装载环境: 无法判「今日」→ 保守不回填 */
  const scene = advSceneKey();
  const entries = [];
  for (const k of keys) {
    const p = advOreParseKey(k);
    if (!p || p.scene !== scene) continue;
    const dayOrd = CampCore.dayIndex(advOreRegen[k]);
    if (!Number.isNaN(dayOrd) && advOreDue(dayOrd, today)) entries.push(p);
  }
  if (!entries.length) return;
  const spots = {};
  for (const s of advOreSpots) spots[s.x + ',' + s.y + ',' + s.z] = s.id;
  const plan = advOreRefillPlan(entries, getBlock);
  for (const e of plan.drop) delete advOreRegen[advOreKey(e.scene, e.x, e.y, e.z)];
  let n = 0;
  for (const e of plan.fill) {
    const id = spots[e.x + ',' + e.y + ',' + e.z];
    delete advOreRegen[advOreKey(e.scene, e.x, e.y, e.z)];
    if (id == null) continue;
    setBlockRaw(e.x, e.y, e.z, id);
    advMarkEdit(e.x, e.y, e.z, id);
    advMeshTouch(e.x, e.z);
    n++;
  }
  if (n) {
    advMeshFlush();
    advToast('⛏️ 矿山慢慢长回来了一些！');
  }
}

function advPumpkinRegenTick() {/* 到期南瓜位回填(mob-crafting T2 游戏日一茬): 账值
    (采集时 dayTime)>当前 dayTime = 期间跨过午夜回绕沿(自然过夜/睡醒跳零同判)
    → 位空回填(edits 记账+网格收口, 重放幂等), 位上被占销账(玩家改建永久优先);
    未到期留账(同游戏日采集), 坏账销(档侧归一兜底, 内存侧防孤儿)。仅 home 图
    结账——他图场景未装, 直写会串桶; 调用点=三处装场结算 + advHerdTick 回绕沿 */
  if (advMap !== 'home') return;
  const keys = Object.keys(advPumpkinRegen);
  if (!keys.length) return; /* 空账速返(常见路径) */
  const spots = advPumpkinSpots();
  let n = 0;
  for (const k of keys) {
    const s = spots[+k];
    const at = advPumpkinRegen[k];
    if (!s || !Number.isInteger(at) || at < 0 || at >= DAYLIGHT.TICKS) {
      delete advPumpkinRegen[k];
      continue;
    } /* 坏账/孤儿账销 */
    if (!(at > dayTime)) continue; /* 未到期: 留账(回绕沿后再结) */
    delete advPumpkinRegen[k]; /* 结算即销账(回填/占位放弃两路都不留尾账) */
    if (!advPumpkinSpotOpen(s.x, s.y, s.z, getBlock)) continue; /* 被占: 玩家改建优先 */
    setBlockRaw(s.x, s.y, s.z, B_PUMPKIN);
    advMarkEdit(s.x, s.y, s.z, B_PUMPKIN);
    advMeshTouch(s.x, s.z);
    n++;
  }
  if (n) {
    advMeshFlush();
    advToast('🎃 田里的南瓜又长出来啦！');
  }
}

/* ---------- 进食长按状态机(T-H04, spec §3.6/D9; 行为权威 adventure-mode 红测) ----------
   按下=起步(桌面左/右键两路与触屏按住同路, 吞点击——吃优先于挖掘/放置既有事实),
   按住=推进(advMouseHeld 轨道: 桌面 mousedown 保持/input.js clearHeldInput 同缝,
   触屏 mkHoldMine 同缝), update 每帧累计 ≥HUNGER.eatS(1.6s)完成; 触屏轻点
   (按下即松, 按住缺席)=起步后零推进取消——不再立即进食(D9 统一按住钉死)。
   取消清单=松开/换槽/手持变更/开面板/睡觉/滑翔/死亡 → 零消耗零事件, 进度不接力
   (重按需满 eatS); 受伤不打断进食、主动攻击重置(挂 melee 分支, Controls 正典)。
   完成结算序: 扣件→advSyncHotbar→HungerCore.eatPolicy(三值入账+sick 掷骰,
   体验馆 bypassFull 豁免 D10; rnd 缺省回落 Math.random)→settle(每次入账后检查
   spec §3.1)→heal 双账本(D5, maxHp 钳)→advSfx('eat_done')+advSpeak+advToast→
   advOnEatVisual 发事件(视觉缝 PO 裁定: 本票只发, T-H05 消费 pop; 取消/饱腹拒零发)。
   PO 裁定: 饱嗝第三声不做(eat_done 并入); 按住吃完一份后饥饿未满自动续吃下一份
   (BE 行为近似); 进度读数 advEatFraction(0..1)挂进食驱动状态供 T-H05b 视觉票
   消费——本票零视觉。音效: eat_bite 每口 ~0.4s 节拍(设计值, 数值不钉)+eat_done
   完成恰一次(登记先于调用, audio-registry 白名单守门)。 */
const ADV_EAT_BITE_S = 0.4; /* 每口节拍秒(spec §3.6 设计值, 实现期可调不判需求变更) */
let advEating = false; /* 进食蓄力在途(疾跑政策体同帧读: canSprint && !advEating, spec §3.5) */
let advEatT = 0; /* 进食进度秒(update 注入 dt 累计, 暂停不喂即冻结) */
let advEatBiteT = 0; /* 每口音效节拍秒 */
let advEatSlot = -1; /* 起步槽位(换槽取消判据) */
let advEatKey = ''; /* 起步手持物 id(手持变更取消判据) */
const advEatVisualCbs = []; /* 视觉事件订阅面(T-H05 消费; 完成结算恰发一次) */
function advOnEatVisual(cb) {/* 视觉缝订阅(PO 裁定 T-H04 只发事件, T-H05 pop() 消费) */
  advEatVisualCbs.push(cb);
}
function advEatCancel() {/* 取消=清空驱动状态: 零消耗零事件, 进度不接力(spec §3.6) */
  advEating = false;
  advEatT = 0;
  advEatBiteT = 0;
  advEatSlot = -1;
  advEatKey = '';
}
function advEatFraction() {/* 进度最小读数 API(0..1; 未在吃=0): T-H05b 视觉票消费面 */
  return advEating ? Math.min(1, advEatT / HUNGER.eatS) : 0;
}
function advTryEat() {/* 按下起步 attempt: 手持食物=true 吞点击(不进挖掘蓄力/不落放置) */
  const slot = advHb.sel;
  const s = advInv.slots[slot];
  const it = s ? ITEMS[s.id] : null;
  if (!it || it.food == null) return false;
  /* 饱腹禁食恒算 attempt(spec §3.6, 现行满血拒吃同口径): toast 不进蓄力不扣件;
     heal 食物例外(D5 金苹果任何时候可吃)/体验馆 bypassFull 豁免(D10) */
  if (ADV.player.hunger >= HUNGER.max && !it.heal && advProfile.hunger !== false) {
    advToast('现在饱饱的，还不饿哦！');
    advEatCancel(); /* 旧进度不接力: 拒吃后重按需满 eatS(spec §3.6) */
    return true;
  }
  advEating = true;
  advEatT = 0;
  advEatBiteT = 0;
  advEatSlot = slot;
  advEatKey = s.id;
  return true;
}
function advEatTick(dt) {/* update 喂点: 按住推进/取消源巡检/完成结算 */
  if (!advEating) return;
  const s = advInv.slots[advEatSlot];
  /* 取消清单(spec §3.6): 松开/换槽/手持变更/开面板/睡觉/滑翔——零消耗零事件 */
  if (!advMouseHeld || advEatSlot !== advHb.sel || !s || s.id !== advEatKey ||
      ADV.panelOpen || advFurnace.isOpen() || ADV.chestOpen || advSleep.on ||
      advGlideOn()) {
    advEatCancel();
    return;
  }
  advEatT += dt;
  advEatBiteT += dt;
  if (advEatBiteT >= ADV_EAT_BITE_S) {/* 每口咔嚓(进食中, spec §3.6 两枚 SFX 之 bite) */
    advEatBiteT -= ADV_EAT_BITE_S;
    advSfx('eat_bite');
  }
  if (advEatT < HUNGER.eatS) return;
  advEatFinish(advEatSlot, advEatKey);
}
function advEatFinish(slot, id) {/* 完成结算序(T-H04 红测钉死, 见段头注) */
  const it = ITEMS[id];
  remove(advInv, slot, 1);
  advSyncHotbar();
  advHungerPull(); /* 账本→节拍器(活账本注入面, T-H03 pull/push 镜像) */
  const pol = HungerCore.eatPolicy(advHungerBeat, it, {
    sickExh: HUNGER.sickExh, /* 腐肉恶心折算耗竭量(D6) */
    bypassFull: advProfile.hunger === false, /* 体验馆饱腹豁免(D10) */
  });
  HungerCore.settle(advHungerBeat, HUNGER); /* 每次入账后检查(spec §3.1; sick 跨阈即结) */
  advHungerPush(); /* 节拍器→账本(三值双写) */
  const e = advGetPEnt();
  if (pol.heal) {/* heal 一次性直回 HP 双账本(D5; maxHp 钳归模式层, hp 惯例) */
    e.hp = Math.min(e.maxHp, e.hp + pol.heal);
    ADV.player.hp = e.hp;
  }
  advEatCancel(); /* 先收驱动状态(自动续吃判据读干净态) */
  advSfx('eat_done');
  advSpeak('咔嚓咔嚓真好吃！'); /* 咀嚼话术沿用(spec §3.6) */
  if (pol.heal) advToast('😋 吃掉 ' + it.name + '，生命 +' + pol.heal); /* 金苹果保留「生命 +N」口径 */
  else advToast('😋 吃掉 ' + it.name + '，饥饿 +' + it.food); /* 文案字面(spec §3.6) */
  for (const cb of advEatVisualCbs) cb({id, slot}); /* 完成恰发一次(T-H05 pop 消费) */
  /* 按住连吃(PO 裁定, BE 行为近似): 仍按住且饥饿未满 → 自动续吃下一份;
     手持已空/饱腹(体验馆三值回账即满)/面板/滑翔则自然不续 */
  if (advMouseHeld && ADV.player.hunger < HUNGER.max && !ADV.panelOpen &&
      !advFurnace.isOpen() && !ADV.chestOpen && !advSleep.on && !advGlideOn()) {
    advTryEat();
  }
}

/* 投掷雪球(T9): 手持雪球右键/触屏轻点 — swingAction 占冷却与剑同一条轨道
   (换手不躲冷却, 下界弓口径), 弹沿准星出膛(低初速高重力), 消耗手持 1 颗;
   伤害默认 1 点(2026-11-16 用户拍板, ADV_SNOWBALL_DMG), 命中观感/音效归
   advSnowballs.onHitMob; 触屏专用键经使用动作注册表 act 'throw_snowball' 两路同达 */
function advTryThrowSnowball() {
  const slot = advHb.sel;
  const s = advInv.slots[slot];
  if (!s || s.id !== 'snowball') return false;
  const threw = advMelee.swingAction(advGetPEnt(), {cooldown: ADV_SNOWBALL_CD, act: () => {
    advSnowballs.shootFromAim({speed: ADV_SNOWBALL_SPEED, dmg: ADV_SNOWBALL_DMG, kpow: ADV_SNOWBALL_KPOW,
      g: ADV_SNOWBALL_G, life: ADV_SNOWBALL_LIFE});
    remove(advInv, slot, 1);
    advTally('throw_snowball', 1); /* 投掷记账(T8 雪原远征步): 掷出即算, 不问命中 */
    advSyncHotbar();
  }});
  if (threw) advSfx('snow_throw'); /* 掷出「噗」(冷却内连点不播) */
  return true; /* 手持雪球: 点击恒算投掷 attempt, 不落放置 */
}

/* 大背包使用器(2026-10, docs/bag-and-drop-design.md §2): 手持 bag_upgrade 使用
   (右键使用档/触屏专用键两处触达, ItemUseRegistry 'expand_bag' 档) → 背包就地
   +BAG_EXPAND_SLOTS 空槽(27→33, push 保引用稳定——面板/快捷栏闭包不脱钩);
   一次性=已顶格礼貌拒绝不消耗(配方卡也已隐藏, 这是孩子硬留旧件时的兜底话术) */
function advTryExpandBag() {
  const slot = advHb.sel;
  const s = advInv.slots[slot];
  if (!s || s.id !== 'bag_upgrade') return false;
  if (advInv.slots.length >= BAG_MAX_SLOTS) {
    advSpeak('背包已经是最大的啦！');
    advToast('🎒 背包已经扩过容啦');
    return true; /* 恒算使用 attempt 不落放置(弓同口径), 也不消耗 */
  }
  for (let i = 0; i < BAG_EXPAND_SLOTS; i++) advInv.slots.push(null);
  remove(advInv, slot, 1); /* 消耗手持件(农田链同款扣件) */
  advSyncHotbar();
  advStore.saveBag(); /* 扩容即存: slots 长度 33 随背包存档落盘(重进不缩回; ADR 0002 键面在背包壳) */
  advTally('expand_bag', 1);
  advSfx('level'); /* 晋升琶音(仪式音): 背包变大的庆祝感 */
  advSpeak('哇！背包变大啦，可以装更多宝贝了！');
  advToast('🎒 背包扩容成功！多了 6 格');
  return true;
}

/* ---------- 穿戴编排(装备 T5, 设计稿 §5): wear/脱下/观感/档 三事收口 ----------
   政策全在本层(行为不进注册表红线): wornPut 换装 → 被换下旧件回背包(满包=
   拒绝穿戴+话术, 零损失红线——先 add 旧件再消耗手持, add 余量>0 即整体回退)
   → 手持件消耗进槽 → Avatar.setArmor 观感对齐 → journal touch(armor 键随节
   流落盘) → sfx+toast+TTS。手持互斥=穿上即从背包移除(mkHeldSync 哨兵语义不
   变——手持槽没了自然回落空手)。破碎清槽在 advWearArmorOnHit(装备 T6 同一改写口)。 */
function advSyncArmor() {
  Avatar.setArmor(advWorn); /* 观感对齐(T4 骨挂 overlay, 同目标幂等) */
  if (advArmorBar) advArmorBar.update(advWorn); /* 装备条重画(kit 签名节流, 磨损不闪) */
  if (ADV.panelOpen) advPanel.refresh(); /* 面板开着: 装备页槽位/预览一帧重画
    (装备 T9; 拾取刷新同先例——刷新单一路径=模式层动账后 advPanel.refresh) */
  /* 滑翔装备位对账(T-G04): 唯一通道 setGliderEquipped(T-G02)——穿/卸/读档/
      破件全路径随本口同步引擎(先同步装备位, 再由沿检测消费 isGliding) */
  if (typeof setGliderEquipped === 'function') {
    setGliderEquipped(!!(advWorn && advWorn.glider));
  }
}

/* 盔甲槽形入包(耐久保真): add 给满耐久(mkStack)会把磨损余量洗满——零损失
   红线的暗面, 故手动占首个空位塞 {id, n:1, dur}(盔甲不可堆叠, 与 add 的
   空位阶段语义等价; 返回余量 1=满包) */
function advAddPiece(id, dur) {
  const i = advInv.slots.findIndex((s) => !s);
  if (i < 0) return 1;
  advInv.slots[i] = {id, n: 1, dur};
  return 0;
}

function advTryWear(at) {
  const sel = typeof at === 'number' ? at : advHb.sel; /* 装备 T9 槽参: 装备页
    一键穿上免选中(指定槽); 缺省=手持槽(wear 使用档原路径不变) */
  const s = advInv.slots[sel];
  if (!s || !isArmor(s.id)) return false; /* 非盔甲: 回落常规链(wornPut 拒收三路前置) */
  const a = armorOf(s.id);
  const r = wornPut(advWorn, a.slot, s); /* 纯函数: advWorn 不动, 旧件从 out 交还 */
  if (r.out && advAddPiece(r.out.id, r.out.dur) > 0) {
    advSpeak('背包装不下啦，先腾个格子再换吧！');
    advToast('🎒 背包满了，换不了装备');
    return true; /* 恒算使用 attempt(弓同口径): 满包不消耗不换装(未动任何账) */
  }
  remove(advInv, sel, 1); /* 手持件消耗进槽(穿上=从背包移除) */
  advWorn = r.worn;
  advSyncHotbar();
  advSyncArmor();
  advSyncHeldVisual(); /* 手持互斥: 槽没了, 手持观感回落空手 */
  advStore.touch(); /* armor 键随 journal 节流落盘(payload 读 advWorn 活引用) */
  advSfx('level'); /* 仪式音(穿上=小小晋升感, 扩容同款) */
  if (a.slot !== 'glider') advSpeak('穿上' + ITEMS[s.id].name + '啦，更厉害了！');
  /* 滑翔翼零穿上 TTS(glider-spec: 滑翔播报一律不配; 物品认知走 ItemHint 通道) */
  advToast('🛡️ 穿上了' + ITEMS[s.id].name);
  return true;
}

function advWornTakeOff(slot) {
  const piece = advWorn[slot];
  if (!piece) {
    advSpeak('这里还空着呢，先穿上盔甲吧！');
    return;
  }
  if (advAddPiece(piece.id, piece.dur) > 0) {
    advSpeak('背包装不下啦，先腾个格子再脱吧！');
    advToast('🎒 背包满了，脱不下来');
    return; /* 零损失红线: 满包不脱(槽里东西不消失) */
  }
  advWorn = {...advWorn, [slot]: null}; /* 槽清空(其余槽原样, 纯浅拷不动入参) */
  advSyncHotbar();
  advSyncArmor();
  advStore.touch();
  advGlideUnequipEdge(); /* 卸翼沿(A6): 滑翔中卸=立即观感收翼(wing_close+翼
      hidden+金描边 off); 非滑翔零操作(装备与滑翔两信号独立) */
  if (slot !== 'glider') advSpeak('脱下了' + ITEMS[piece.id].name);
  /* 滑翔翼零 TTS(glider-spec: 滑翔播报一律不配; 物品认知走 ItemHint 通道) */
  advToast('👕 脱下了' + ITEMS[piece.id].name);
}

/* ============================================================
   滑翔装配·消费面 (T-G04; 行为契约 glider-spec §3.4 状态总表逐行/§3.6
   相机路径 B; UI 权威 glider-ui-spec v1.2 §3.2/§3.3/§7.1/§8)
   ————————————————————————————————————————————
   接线: 装备位唯一通道 setGliderEquipped(T-G02)随 advSyncArmor 全路径
   对账(穿/卸/读档/破件); 翼显隐=引擎滑翔态迁移沿(isGliding 镜像差分):
   展沿 setWings('spread')+wing_open+金描边 on+清蓄力, 收沿四触发(落地/
   触水/主动取消/卸翼)同点 setWings('hidden')+wing_close+金描边 off;
   非滑翔穿/卸零 setWings(v1.2: 装备与滑翔两信号独立分流)。FOV 微扩走
   相对偏移相位机(idle/out/hold/back), back 中途再展反向续推零跳变,
   复原端点钳位精确回基值。金描边收沿走 className 整串重组摘类——
   classList.remove 计入假 DOM __classOps 观测账, 重组不计数=沿沿恰
   一次零闪烁。兜底三路: init 对账吸收 stale 镜像(重进零误播) · 死亡
   复位观感不清镜像(死亡零惩罚不卸装备, 引擎滑翔态残留至重生首 physics
   帧落地自收; 镜像清零反会在重生首帧差分误展误播) · cleanup 覆盖清零
   (装备位 off+翼复位+FOV 复原, 切模式后引擎下一 physics 帧自收)。
   HUD 第五槽滑翔中点击静默抑制(PO 口径 glider-spec §8②: 锁槽防误脱),
   装备页面板口(advWornTakeOff)承担 A6「随时可卸」全语义。媒体零话术:
   翼展/收零 TTS(R1-09), 音效每沿恰一次——沿驱动是镜像差分(同态早退)天然
   单次, 叠爆防护归 SFX_KINDS 注册表 coolMs(audio-registry §7.1, 发声层
   职责; 模式层不再叠防抖账——会吞 16 帧内的真沿, 诊断实证)。可达性
   守卫: isGliding/setGliderEquipped/Avatar.setWings/camera 按装具缺席
   各自回落(nether/showroom 沙盒面不全时滑翔面零参与); GLIDE 读取只在
   相位激活路径(与 T-G05 伤害消费同纪律, 无滑翔环境永不可达)。
   ============================================================ */
let advGliding = false; /* 引擎滑翔态镜像(沿差分基准; 死亡吸收 stale/切模式清零两口径) */
let advGlideFovPhase = 'idle'; /* FOV 相位: idle 静止 · out 渐扩 · hold 满幅 · back 渐复 */
let advGlideFovOff = 0; /* FOV 相对偏移(度, 0~GLIDE.fovKick 钳位) */
let advGlideFovBase = 0; /* FOV 基值(展沿起步帧捕获; 复原终点) */
let advGlideSlotBtn = null; /* HUD 第五槽按钮(init 抓/cleanup 收; kit 重画恒同实例) */

function advGlideOn() {/* 引擎滑翔态读: isGliding 装具缺席=永不滑翔面(沙盒回落) */
  return typeof isGliding === 'function' && isGliding();
}

function advWings(mode) {/* 翼目标态声明(v1.2 §6.4): 展/收沿唯一观感写口 */
  if (typeof Avatar !== 'undefined' && Avatar && typeof Avatar.setWings === 'function') {
    Avatar.setWings(mode);
  }
}

function advWingsReset() {/* 翼观感对账兜底(切模式/死亡): forceWingsHidden 优先
    (无条件立即隐藏, 残影清零), setWings('hidden') 回落(观测面同键记录) */
  if (typeof Avatar === 'undefined' || !Avatar) return;
  if (typeof Avatar.forceWingsHidden === 'function') Avatar.forceWingsHidden();
  else if (typeof Avatar.setWings === 'function') Avatar.setWings('hidden');
}

function advGoldEdge(on) {/* 金描边沿切换(UI spec §3.3): on 单次 classList.add;
    off 走 className 整串重组摘 'glide-glow'——不计数 classOps.remove
    (收沿恰一次零闪烁; kit 重画的 .off 增摘不受扰, 槽上其余类保真) */
  const el = advGlideSlotBtn;
  if (!el) return;
  if (on) {
    if (el.className.indexOf('glide-glow') < 0) el.classList.add('glide-glow');
  } else if (el.className.indexOf('glide-glow') >= 0) {
    el.className = el.className.split(' ').filter((c) => c && c !== 'glide-glow').join(' ');
  }
}

function advGlideFovCan() {/* 相机写口可达(world.js PerspectiveCamera);
    沙盒缺席=FOV 面静默跳过, 沿观感其余面不受影响 */
  return typeof camera !== 'undefined' && camera && typeof camera.fov === 'number' &&
      typeof camera.updateProjectionMatrix === 'function';
}

function advGlideFovSnap() {/* FOV 立即回基值+熄相位(切模式收场口);
    idle 早退=从未滑翔的会话零触碰相机 */
  if (advGlideFovPhase === 'idle') return;
  if (advGlideFovCan()) {
    camera.fov = advGlideFovBase;
    camera.updateProjectionMatrix();
  }
  advGlideFovPhase = 'idle';
  advGlideFovOff = 0;
}

function advGlideFovTick(dt) {/* FOV 相位推进(spec §3.6 路径 B): out 匀速渐扩
    (fovTime 秒达 fovKick 度)→hold 满幅 · back 匀速渐复→idle; 相对偏移+
    端点钳位=back 中途再展反向续推零跳变, 复原终点精确回基值 */
  if (advGlideFovPhase === 'idle' || !advGlideFovCan()) return;
  const kick = GLIDE.fovKick; /* GLIDE 只在相位激活路径读(与 T-G05 伤害消费同纪律) */
  if (advGlideFovPhase === 'back') {
    advGlideFovOff = Math.max(0, advGlideFovOff - kick * dt / GLIDE.fovTime);
    if (advGlideFovOff <= 0) {
      advGlideFovOff = 0;
      advGlideFovPhase = 'idle';
    }
  } else {
    advGlideFovOff = Math.min(kick, advGlideFovOff + kick * dt / GLIDE.fovTime);
    advGlideFovPhase = advGlideFovOff >= kick ? 'hold' : 'out';
  }
  camera.fov = advGlideFovBase + advGlideFovOff;
  camera.updateProjectionMatrix(); /* fov 变更帧必更新投影才可见 */
}

function advGlideTick(dt) {/* 滑翔沿驱动(update 每帧, 先于 advMineTick): FOV 推进
    (先于沿检测: 展翼起步帧 fov 不动, 首帧=基值) → 镜像差分沿(同态早退,
    滑翔稳态帧零观感操作; 音效沿沿恰一次, 叠爆防护归注册表 coolMs) */
  advGlideFovTick(dt);
  const gNow = advGlideOn();
  if (gNow === advGliding) return;
  advGliding = gNow;
  if (gNow) {/* 展沿: 自动展(离地>2)与空中主动再展同点(spec §3.4) */
    advWings('spread');
    advSfx('wing_open');
    advGoldEdge(true);
    advMineStop(); /* 清蓄力(R1-18): 按住挖到一半进滑翔无半途残留 */
    if (advGlideFovPhase === 'idle') {/* 相位机起步: 捕获基值+偏移清零
        (back 未完的中途再展=续推不重起) */
      advGlideFovBase = advGlideFovCan() ? camera.fov : 0;
      advGlideFovOff = 0;
    }
    advGlideFovPhase = 'out';
  } else {/* 收沿: 落地/触水/主动取消/卸翼四触发同点(spec §3.4) */
    advWings('hidden');
    advSfx('wing_close');
    advGoldEdge(false);
    if (advGlideFovPhase !== 'idle') advGlideFovPhase = 'back'; /* 匀速复原 */
  }
}

function advGlideUnequipEdge() {/* 卸翼沿(A6, 装备页面板口=「随时可卸」全语义):
    装备位已随 advSyncArmor 同步 off, 滑翔中卸=观感立即收沿(引擎滑翔态下一
    physics 帧自收, 观感不等帧防无翼残影)且镜像前收——后续帧沿检测同态早退,
    收翼音效不双发; 非滑翔卸=零操作 */
  if (!advGliding) return;
  advGliding = false;
  advWings('hidden');
  advSfx('wing_close');
  advGoldEdge(false);
  if (advGlideFovPhase !== 'idle') advGlideFovPhase = 'back';
}

function advGlideSlotUnequip(slot) {/* HUD 装备条点槽口(PO 口径 glider-spec §8②):
    滑翔中第五槽静默抑制——锁槽防误脱, 零副作用零话术不报意图; 其余槽/
    非滑翔照常脱下编排 */
  if (slot === 'glider' && advGlideOn()) return;
  advWornTakeOff(slot);
}

function advGlideReconcile() {/* 进场对账: 镜像吸收引擎当前滑翔态(跨模式 stale
    窗口不误播——重进时引擎态照抄为基准, 此后真沿才驱动观感); 严禁在此发
    setWings/音效(非沿事件, 翼观感复位由切模式 cleanup 兜底) */
  advGliding = advGlideOn();
}

function advGlideDeathReset() {/* 死亡复位(advPlayerDied 顶部, 两重生路径同口):
    滑翔中致死=观感清场(翼无条件 hidden+金描边 off+FOV 匀速复原)而镜像不清
    零——吸收引擎 stale(死亡零惩罚不卸装备, 滑翔态残留至重生首 physics 帧
    落地自收; 镜像若清零, 重生首帧差分反会误展误播)。非滑翔死亡零副作用 */
  if (!advGliding && advGlideFovPhase === 'idle') return;
  if (advGliding) {
    advWingsReset();
    advGoldEdge(false);
  }
  if (advGlideFovPhase !== 'idle') advGlideFovPhase = 'back';
  advGliding = advGlideOn();
}

function advGlideCleanup() {/* 切模式清场(覆盖清零, 与死亡吸收 stale 相对):
    装备位 off(引擎下一 physics 帧必收滑翔态) · 翼复位 hidden · FOV 立即
    回基值 · 镜像清零(清场后无沿可误触; 重进经 init 对账再吸收)。观感复位
    仅滑翔面曾激活时发(纯地面会话零 Avatar/camera 触碰, 观测账零污染) */
  if (typeof setGliderEquipped === 'function') setGliderEquipped(false);
  if (advGliding || advGlideFovPhase !== 'idle') advWingsReset();
  advGlideFovSnap();
  advGliding = false;
  advGlideSlotBtn = null;
}

const advUseRun = {shoot: () => advTryShootBow(),
  plant: () => advTryPlant(), ripen: () => advTryRipen(),
  expand_bag: () => advTryExpandBag(),
  shear: () => advTryShear(),
  repair_golem: () => advTryRepairGolem(),
  throw_snowball: () => advTryThrowSnowball(), /* 雪球投掷执行器(触屏专用键直调, T9) */
  wear: () => advTryWear()}; /* 使用动作注册表 act 键 → 执行器
   (行为不进注册表——「战斗政策在模式层」红线, 手持物注册表词条同款口径;
    plant/ripen 为农田链两键, farm-and-recipe D3; expand_bag 为扩容件, 2026-10;
    shear 为剪羊毛键, 2026-10-28; repair_golem 为傀儡修理键, mob-crafting D5;
    throw_snowball 为扔雪球键, 2026-11-16 用户票——触屏此前只能靠轻点画布,
    对 6 岁孩子不可发现, 补弓同款专用键 affordance) */
function advTryUseHeld() {/* 使用档通用分派(2026-10-28 Route A): 选中物品在使用动作
   注册表有条目 → 逐 act 调执行器, 有使用动作的物品点击恒算使用 attempt
   不落放置(弓同雪球口径); 未注册物品返 false 回落吃/放置链 */
  const s = advInv.slots[advHb.sel];
  const uses = s ? itemUses(s.id) : null;
  if (!uses) return false;
  for (const u of uses) {
    if (advUseRun[u.act]) advUseRun[u.act]();
  }
  return true;
}

/* 射箭(手持弓, 2026-10-28 弓物品化): 'shoot' 执行器——onMouse(2) 使用档经
   advTryUseHeld(使用动作注册表驱动)与触屏 🏹 专用键两处触达; 攻击键不放箭
   (2026-10-28 Route A 拍板回归 MC 正典: 持弓左键=空手挖/打, 近战伤害空手
   3 点——1148fe2 的攻击键弓分支撤销); swingAction 占剑同一条冷却轨道(拉弓
   0.55s, 换武器不躲冷却, nether 弓口径), 出手观感=弓 def 的蓄力前送
   (Avatar.swing 随 def 走), 弹由 advBolts 管线步进(shoot/hit 音效与骷髅箭
   同源, mkArrows 默认内置);
   无弹药设计(儿童版): 箭不消耗、弓无耐久不磨损, 冷却即节奏——远程优势不设资源门槛 */
function advTryShootBow() {
  const slot = advHb.sel;
  const s = advInv.slots[slot];
  if (!s || s.id !== 'bow_item') return false;
  advMelee.swingAction(advGetPEnt(), {cooldown: ADV_BOW_CD, act: () => {
    advBolts.shootFromAim({speed: ADV_BOW_SPEED, dmg: ADV_BOW_DMG, kpow: ADV_BOW_KPOW,
      g: ADV_BOW_G, life: ADV_BOW_LIFE});
  }});
  return true; /* 手持弓: 点击恒算放箭 attempt, 不落放置 */
}

/* ---------- 剪羊毛执行器(2026-10-28, F4 牧场延伸) ----------
   手持剪刀对准羊使用: 桌面右键(使用档经 advTryUseHeld)与触屏 ✂️ 专用键
   两处触达(弓同款两 affordance)。目标 = 准星锥内最近目标(与挥击同一瞄准,
   advMelee.aim)中可剪的羊: 成年(幼崽免伤同口径)且未剪过。剪毛零伤害
   (温和收获口径——攻击键照旧能伤羊, 剪是另一回事); 挥击/剪共用一条冷却
   轨道(swingAction), 防连点连剪。点错目标给引导话术(农田链同款节流),
   指空静默(右键悬空不叨叨)。恒算使用 attempt 不落放置(弓同口径) */
function advTryShear() {
  const s = advInv.slots[advHb.sel];
  if (!s || s.id !== 'shears') return false;
  const m = advMelee.aim(advGetPEnt());
  if (m && m.type === 'sheep' && !m.__baby && !m.__sheared) {
    advMelee.swingAction(advGetPEnt(), {act: () => advShearSheep(m)});
  } else if (m) {
    advFarmHint(m.type === 'sheep' ? '这只羊刚剪过啦，等毛长回来再剪哦' : '要对着毛茸茸的羊才能剪哦');
  } else {
    advTryCarve(); /* 实体半边落空 → 方块半边: 准星命中南瓜即雕刻(mob-crafting D3
      目标分派), 指空/非南瓜静默(恒算使用 attempt 不落放置, 弓同口径) */
  }
  return true;
}

/* ---------- 剪刀雕刻南瓜(mob-crafting D3, 剪毛档复用) ----------
   手持剪刀对准 B_PUMPKIN 使用: 原地变换 B_CARVED_PUMPKIN(不掉落不捡起, 差异
   B16 改造——少一次放拾循环; 雕刻出的雕刻南瓜可挖走(掉 carved_pumpkin, D1 掉落
   自指)摆去别处搭)。advMarkEdit 记账=活体编辑——D4 召唤检测缝(实现票 T4 接:
   T 形齐了就地出傀儡, 正典「剪一下即生成」)。扣剪刀耐久(剪毛同一条管线)+pick
   正反馈叮; 桌面右键与触屏 ✂️ 键同达(advTryShear 分派, 入口零新增);
   swingAction 与剪羊共用一条冷却轨道(防连点连雕) */
function advTryCarve() {
  const hit = advAimHit();
  if (!hit || !advCarveOk(getBlock(hit.x, hit.y, hit.z))) return;
  advMelee.swingAction(advGetPEnt(), {act: () => {
    if (getBlock(hit.x, hit.y, hit.z) !== B_PUMPKIN) return; /* 块还在才雕(挥动间隙被掀走则作废, TNT 点燃同款) */
    setBlockRaw(hit.x, hit.y, hit.z, B_CARVED_PUMPKIN);
    advMarkEdit(hit.x, hit.y, hit.z, B_CARVED_PUMPKIN); /* 记账钩自然触发 D4 检测(T4) */
    advMeshTouch(hit.x, hit.z);
    advMeshFlush();
    advWearHeld('shear'); /* 雕一次扣 1 耐久(剪毛同款) */
    advSfx('pick');
    advToast('🎃 南瓜雕出笑脸啦！');
    advSpeak('咔嚓！南瓜雕好啦，放到铁块塔顶试试吧');
  }});
}

/* ---------- 铁傀儡召唤(mob-crafting D4, advMarkEdit 单点挂钩) ----------
   触发=雕刻南瓜就位的活体编辑(放置/雕刻两路汇 advMarkEdit 缝; 重放不经此
   ——老档重进不重复召唤红线)。结构成立: **先消耗塔材(壳散成碎屑)再落地**——
   Mobs.spawn 落塔锚列中心 (x+0.5, z+0.5), 傀儡从塔壳原位破壳拼装立起(用户票;
   原臂外落点废除——头格随壳消耗, 免站南瓜头的顾虑不存在, 贴墙塔也不再需要
   镜像列兜底; 召唤/重召同几何, 桶只存家锚), 挂 __golem + __golemHome={x,z}
   家锚(D5 巡逻锚), 入桶(D6 拍板 P3 存活跨档)。**结构消耗**(2026-11-08 用户票:
   拆头重放能再召=白嫖刷傀儡; 正典同——JE 搭建成功 4 铁块+南瓜随生成消失,
   36 锭一座傀儡): 直写空气+记账+网格收口(南瓜回填同款四连), 账上最后写赢=
   空气, 重放不复活塔。事后拆塔不影响已召唤傀儡的语义不变(傀儡独立于塔)。
   诞生仪式: 挂 __golemBirthT(advGolemTick 拼装缩放, 落地金圈) + 壳散逐格碎屑
   (头橙/铁灰) + 重锤音。上限 ADV_GOLEM_MAX(提案 P2): 满员结构成立不召唤**
   也不消耗**(塔留给玩家), 钉死话术「铁傀儡够多啦」。形状不成立: 静默(随便
   放个雕刻南瓜不叨叨) */
function advGolemTrySummon(x, y, z) {
  const site = advGolemSiteOk(x, y, z, getBlock);
  if (!site) return;
  const n = Mobs.list().filter((m) => m.__golem && !m.dead && !m.gone).length;
  if (n >= ADV_GOLEM_MAX) {
    advSpeak('铁傀儡够多啦，先让它们守着吧');
    advToast('🤖 铁傀儡够多啦');
    return;
  }
  /* 塔材消耗五格(先消耗再落地——破壳叙事: 壳先散, 傀儡在空出的原位拼装;
     groundTop 同时回到地形口径): 头(本格)+身两格+臂两格(axis 定向)——记账
     必须走 advMarkEdit(不记=重进 edits 重放把塔复活), 记的值是空气不触发
     召唤缝(判据只认头=雕刻南瓜) */
  const cells = [[x, y, z], [x, y - 1, z], [x, y - 2, z]];
  if (site.axis === 'x') cells.push([x - 1, y - 1, z], [x + 1, y - 1, z]);
  else cells.push([x, y - 1, z - 1], [x, y - 1, z + 1]);
  for (const [bx, by, bz] of cells) {
    setBlockRaw(bx, by, bz, 0);
    advMarkEdit(bx, by, bz, 0);
    Fx.debrisBurst(bx + 0.5, by + 0.5, bz + 0.5, 5,
        {color: by === y ? 0xe68a2e : 0xcdd0d8, life: 0.7}); /* 壳散: 头橙/铁灰(造型档案 debris 同源) */
    advMeshTouch(bx, bz);
  }
  advMeshFlush();
  const m = advGolemSpawnAt(x, z, y - 2); /* 脚踩面=塔基自报: 腿格 y-2 立在 y-3
      地面上, 地面顶面即 y-2——傀儡立于塔壳原位破壳(显式落位见 advGolemSpawnAt) */
  m.__golemBirthT = 0; /* 诞生仪式态(advGolemTick 消费; 桶重召不带此态=不重播) */
  advGolemsAll[advSceneKey()].push({x, z, hp: m.hp}); /* 入桶(D6): 锚+满血(修理另更) */
  advStore.touch();
  advSfx('boom'); /* 重锤一声: 壳散傀儡立(落地叮在诞生完成时) */
  advToast('🤖 铁傀儡站起来啦！');
  advSpeak('哇！铁块拼起来啦，铁傀儡活啦！它会守护这一片哦');
}

function advGolemSpawnAt(x, z, floorY) {/* 傀儡落点唯一实现(召唤/重召两路同几何):
    塔锚列中心 (x+0.5, z+0.5) 贴地——召唤路先消耗塔材再落地, 傀儡恰从塔壳原位
    **破壳而出**(用户票; 三格塔壳刚清空, 2.8 高恰容身; 贴墙塔也成立——锚列本身
    必是空气, 原臂外撞岩体换镜像列的兜底随落点废除)。floorY=脚踩面(召唤路=塔基
    自报 y-2): **必须显式落位**——Mobs.spawn 的 groundTop 是「列顶」口径, 地下
    维度(副本巨洞, 整图岩体掏洞)列顶=岩穹顶, 不写傀儡会站到穹顶上——玩家看不见、
    AI 却照打怪(用户票); 缺省(主世界重召路, 列顶=地面)维持旧口径, 副本重召由
    advGolemsRespawn 传厅地面(同款显式落位)。返回实体 */
  const m = Mobs.spawn('golem', x + 0.5, z + 0.5, {yaw: 0});
  if (floorY != null) m.pos.y = floorY;
  m.__golem = true;
  m.__golemHome = {x, z};
  return m;
}

function advGolemsRespawn() {/* 装场后按桶重召当前场景傀儡(D6 拍板 P3): 家锚=
    存档位(游荡位置不存档, 牧场同口径), hp 逐只恢复(修理投资不丢);
    死亡销账后桶无条目=不再复活(拍板③)。塔不在也照召(塔材召唤即已消耗,
    傀儡独立于塔——桶是唯一权威)。装场挂点: init(advSeedMapMobs 之后)/
    切图(advSetMap)/切界(overworld 走 advOverworldReload; den 走 advSetDim
    den 分支——副本傀儡同日进出照存, 次日随桶清除名, 用户票 2026-11-08)。
    副本地下巨洞列顶=岩穹, 重召显式落厅地面(advDenLay 同款显式 y);
    主世界列顶=地面, 缺省口径不变 */
  for (const g of advGolemsAll[advSceneKey()] || []) {
    const m = advGolemSpawnAt(g.x, g.z,
        advDim === 'den' ? ADV_DEN.ground + 1 : undefined);
    m.hp = Math.min(g.hp, m.maxHp);
  }
}

/* ---------- 友方傀儡三态机(mob-crafting D5, 每帧 update 挂钩) ----------
   决策纯函数 advGolemStep 在 core; 位移走 Mobs.move/steer 意图 API
   (advHerdTick 先例——友军不进 advMobAI 战斗轨); 攻击结算在此:
   命中挂 __hurtBy 报复标记(advMobAI 分派转火) + Mobs.hit 击退参数恒 0
   (拍板④不击飞)。游荡节拍 __golemAmb* 私有字段不落盘(牧场同口径,
   重进回锚点)。敌怪候选每帧收集(存活非傀儡非 passive, 苦力怕在内 P1) */
function advGolemTick(dt) {
  for (const gm of Mobs.list()) {
    if (gm.dead || gm.gone || !gm.__golem) continue;
    if (gm.__golemBirthT != null) {/* 诞生仪式(召唤现场限一次, 桶重召不带此态):
        缩放 0.25→1 拼装爬升 + 越拼越亮的铁光, 站桩不走 AI 不出手; 落地
        金圈+叮一声收尾(用户票: 召唤要有过程才激动) */
      gm.__golemBirthT += dt;
      const p = Math.min(1, gm.__golemBirthT / ADV_GOLEM_BIRTH_T);
      Mobs.scaleTo(gm, 0.25 + 0.75 * p);
      Mobs.pulseTint(gm, 1 + (1 - p) * 0.6, 1 + (1 - p) * 0.6, 1 + (1 - p) * 0.6);
      Mobs.settle(gm, dt); /* 贴地收敛照走(无位移) */
      if (p >= 1) {
        delete gm.__golemBirthT;
        Mobs.scaleTo(gm, 1);
        Mobs.pulseTint(gm, 1, 1, 1); /* 着色还原(下帧引擎 tintFlash 管线接管) */
        Fx.pop(gm.pos.x, gm.pos.y + 1.4, gm.pos.z, {color: 0xffd23f, r0: 0.3, r1: 2.2, dur: 0.6});
        advSfx('pick');
      }
      continue;
    }
    CombatCore.tickCadence(gm, dt); /* 攻击节拍(战斗核心同一条) */
    const candidates = [];
    for (const m of Mobs.list()) {
      if (m === gm || !advGolemEnemy(m)) continue;
      candidates.push({m, d: Math.hypot(m.pos.x - gm.pos.x, m.pos.z - gm.pos.z)});
    }
    const step = advGolemStep(gm, {dt, rnd: Math.random, candidates});
    Mobs.steer(gm, Math.atan2(step.ux, step.uz));
    let moved = 0;
    if (step.amb) {/* 游荡节拍回写(纯函数重掷结果, 壳持有——advHerdTick 同款) */
      gm.__golemAmbT = step.amb.t;
      gm.__golemAmbDir = step.amb.dir;
      gm.__golemAmbWalk = step.amb.walk;
    }
    if (step.move) {
      const sp = (gm.cfg.speed || 2) * (step.speedMult || 1);
      Mobs.move(gm, step.ux * sp * dt, step.uz * sp * dt, dt);
      moved = sp;
    }
    if (step.attack && step.target) advGolemStrike(gm, step.target);
    Mobs.settle(gm, dt); /* 贴地收敛(advMobAI 同款兜底) */
    Mobs.gait(gm, dt, moved, ADV_ATTACK_T); /* 步态+战斗姿态(引擎同一入口) */
  }
}

function advGolemStrike(gm, t) {/* 傀儡攻击结算: cd/挥击姿态+报复标记+零击退命中 */
  gm.attackCd = gm.cfg.cd;
  gm.attackT = ADV_ATTACK_T;
  t.__hurtBy = 'golem'; /* 报复标记(D5 正典被打必报复): advMobAI 侧分派转火 */
  t.__hurtByMob = gm; /* 仇恨对象(死亡/回收即解除, 分派侧判) */
  Mobs.hit(t, advMobDmg(gm), 0, 0, 0); /* 击退参数恒 0: 受击零位移(拍板④不击飞,
    抗性语义=受击不位移; 伤害走夜怪封顶漏斗同一条) */
  advSfx('hit');
}

/* ---------- 修理傀儡(mob-crafting D5, 铁锭使用档 act 'repair_golem') ----------
   手持铁锭对准近旁受伤友方傀儡使用: 扣 1 锭回 ADV_GOLEM_HEAL(正典「1 锭=
   一档裂纹」) + 桶 hp 同步(D6 修理投资跨档不丢) + pick 正反馈叮 + TTS;
   满血 noop+话术节流(农田链同款); 触屏使用键按选中物签名自动出现;
   无傀儡近旁返 false 回落使用链(铁锭本无放置语义, 无事发生) */
function advTryRepairGolem() {
  const slot = advHb.sel;
  const s = advInv.slots[slot];
  if (!s || s.id !== 'iron_ingot') return false;
  const p = advGetPEnt();
  let best = null; let bd = ADV_GOLEM_R_REPAIR;
  for (const m of Mobs.list()) {
    if (m.dead || m.gone || !m.__golem) continue;
    const d = Math.hypot(m.pos.x - p.pos.x, m.pos.z - p.pos.z);
    if (d < bd) {
      bd = d; best = m; /* 最近者(修理 3 格近旁扫描) */
    }
  }
  if (!best) return false;
  if (best.hp >= best.maxHp) {
    advFarmHint('它满满的，不用修啦');
    return true;
  }
  remove(advInv, slot, 1); /* 扣 1 锭(背包核心, 雪球掷出同款) */
  best.hp = Math.min(best.maxHp, best.hp + ADV_GOLEM_HEAL);
  const arr = advGolemsAll[advSceneKey()];
  const g = arr.find((g) => g.x === best.__golemHome.x && g.z === best.__golemHome.z);
  if (g) g.hp = best.hp; /* 桶同步: 修理投资跨档不丢(拍板 P3) */
  advStore.touch();
  advSfx('pick');
  advToast('🔧 傀儡修好一些啦！');
  advSpeak('咔嚓，铁块贴上去，傀儡精神多啦！');
  return true;
}
const ADV_GOLEM_R_REPAIR = 3; /* 修理近旁距离(格): 手递手修, 不隔远取锭 */

/* ---------- 农田交互三执行器(farm-and-recipe 设计稿 D3) ----------
   纯判定(advHoeOk/advPlantOk/advWheatNext/advRipenOk)在 adventure-core;
   世界写=setBlockRaw 直写+记账+收口(advGrowTree 同款), 扣件经背包核心
   remove(雪球掷出同款), 引导话术 3s 节流(挖不动话术同拍)。 */
let advFarmHintT = 0; /* 引导话术节流账本(update 递减) */
advSessionResets.push(() => {
  advFarmHintT = 0;
}); /* 会话复位: 农田引导节流归零(重进可重提示; 原从不复位, 观察项收口) */
function advFarmHint(text) {
  if (advFarmHintT > 0) return;
  advFarmHintT = 3;
  advSpeak(text);
}
/* 锄地(空手=锄, D7 两步正典): 桌面右键空手点击/触屏🪓锄地键两处触达;
   非可垦块返 false 回落放置链(空手 noop); **手持任意物品直接让路**——
   右键归使用/放置链(MC 口径: 拿着东西点击=用/放, 不锄地) */
function advTryHoe() {
  const held = advInv.slots[advHb.sel];
  if (held) return false;
  const hit = advAimHit();
  if (!hit) return false;
  if (!advHoeOk(getBlock(hit.x, hit.y, hit.z), getBlock(hit.x, hit.y + 1, hit.z))) return false;
  setBlockRaw(hit.x, hit.y, hit.z, B_FARMLAND);
  advMarkEdit(hit.x, hit.y, hit.z, B_FARMLAND);
  advMeshTouch(hit.x, hit.z);
  advMeshFlush();
  advSfx('sand_collapse');
  advFarmHint('地翻好啦！拿着种子点耕地就能种麦子哦');
  return true;
}
/* 播种(手持种子, 注册表 act 'plant'): 点耕地落麦苗+扣 1 件+挂生长计时;
   点错地方给引导话术不扣件, 恒算使用 attempt 不落放置(弓同口径) */
function advTryPlant() {
  const hit = advAimHit();
  if (!hit || !advPlantOk(getBlock(hit.x, hit.y, hit.z), getBlock(hit.x, hit.y + 1, hit.z))) {
    advFarmHint('种子要种在翻好的耕地上哦');
    return true;
  }
  remove(advInv, advHb.sel, 1);
  setBlockRaw(hit.x, hit.y + 1, hit.z, B_WHEAT_0);
  advMarkEdit(hit.x, hit.y + 1, hit.z, B_WHEAT_0);
  advMeshTouch(hit.x, hit.z);
  advMeshFlush();
  advWheatArm(hit.x, hit.y + 1, hit.z);
  advSyncHotbar();
  advSfx('snow_throw');
  advTally('plant_wheat', 1);
  return true;
}
/* 催熟(手持骨粉, 注册表 act 'ripen'): 麦苗 +1 阶段(D7 确定性, MC 随机 2-5 的
   差异登记在案)+扣 1 件; 催到成熟有庆祝句(收成的仪式感) */
function advTryRipen() {
  const hit = advAimHit();
  const cur = hit ? getBlock(hit.x, hit.y, hit.z) : 0;
  if (!advRipenOk(cur)) {
    advFarmHint('骨粉要撒在麦苗上哦');
    return true;
  }
  remove(advInv, advHb.sel, 1);
  const nxt = advWheatNext(cur);
  setBlockRaw(hit.x, hit.y, hit.z, nxt);
  advMarkEdit(hit.x, hit.y, hit.z, nxt);
  advMeshTouch(hit.x, hit.z);
  advMeshFlush();
  advWheats.delete(blockKey(hit.x, hit.y, hit.z));
  if (advRipenOk(nxt)) advWheatArm(hit.x, hit.y, hit.z);
  advSyncHotbar();
  advSfx('pick');
  if (!advRipenOk(nxt)) advSpeak('小麦熟啦！你真有耐心！');
  return true;
}

/* 掉落物收集回调(Drops.onCollect, init 挂/cleanup 随 Drops.clear 解除):
   入包并堆, 一件都放不下才拒返 false(掉落物停地上冷却重试, D6 背包满);
   dur 非 null=玩家丢弃的耐久件(工具/灯笼): 空槽直放不经 add——mkStack
   会把耐久重铸满(捡回即白得耐久=作弊), 与 advChestTake 同一红线;
   收集 TTS 合并播报(3s 节流)归 T14, 这里只 toast+音效 */
function advOnCollect(itemId, n, dur) {
  if (dur != null) {
    const i = advInv.slots.findIndex((t) => !t);
    if (i < 0) {
      advToast('🎒 背包满啦');
      return false;
    }
    advInv.slots[i] = {id: itemId, n, dur}; /* 耐久原样回家 */
    advTally('collect_' + itemId, n);
    advSyncHotbar();
    advSfx('pick');
    const dname = (ITEMS[itemId] && ITEMS[itemId].name) || itemId;
    advToast('🎒 捡回 ' + dname + ' ×' + n);
    return true;
  }
  const left = add(advInv, itemId, n);
  if (left >= n) {
    advToast('🎒 背包满啦');
    return false;
  }
  advTally('collect_' + itemId, n - left); /* T15: 实收件数记账(满包部分入包按收到的算) */
  advSyncHotbar();
  advSfx('pick');
  const name = (ITEMS[itemId] && ITEMS[itemId].name) || itemId;
  advToast('🎒 捡到 ' + name + ' ×' + n);
  return true;
}

/* 丢弃件退场回收(2026-10, docs/bag-and-drop-design.md §1): 切图/重进/退出
   模式前, 地上还没被捡回的丢弃件(thrown 旗)原样收回归包——「扔出去的东西
   不因退场蒸发」(零损失红线; 挖落/怪落件不在册, 沿用旧到期口径)。装不下的
   部分(整摞无空槽/并堆余量)转普通掉落物留地上: 摘掉 thrown/holdFar 旗,
   掐断「回收→再回收」循环, 按旧口径到点静默消失 */
function advReclaimThrown() {
  let touched = false;
  for (const d of Drops.list()) {
    if (!d.thrown || d.gone) continue;
    d.gone = true; /* 先按收走记账(不触发收集回调——退场播报没有意义) */
    if (d.dur != null) {/* 耐久件: 空槽直放, 不经 add(mkStack 重铸红线) */
      const i = advInv.slots.findIndex((t) => !t);
      if (i >= 0) {
        advInv.slots[i] = {id: d.id, n: d.n, dur: d.dur};
        touched = true;
        continue;
      }
    } else {
      const left = add(advInv, d.id, d.n);
      if (left === 0) {
        touched = true;
        continue;
      }
      d.n = left; /* 部分入包: 余量留地上 */
    }
    d.gone = false;
    d.thrown = false;
    d.holdFar = false;
  }
  if (touched) advSyncHotbar();
}

/* ---------- 挖掘进度环(conic-gradient 圆环, 自建 DOM 不依赖 index.html) ----------
   位置: 触屏长按期间画在指尖(Input.holdPt, MC 口径"进度图形跟手"),
   桌面/准星口径仍在屏幕中心 */
let advRingEl = null;
function advRingSet(p) {
  if (typeof document === 'undefined') return;
  if (!advRingEl) {
    if (p < 0) return;
    advRingEl = document.createElement('div');
    advRingEl.style.cssText = 'position:fixed;left:50%;top:50%;width:40px;height:40px;' +
        'margin:-20px 0 0 -20px;border-radius:50%;pointer-events:none;z-index:9;';
    advRingEl.style.webkitMask = advRingEl.style.mask =
        'radial-gradient(circle, transparent 12px, #000 13px)'; /* 中心留孔露出准星 */
    document.body.appendChild(advRingEl);
  }
  advRingEl.style.display = p < 0 ? 'none' : 'block';
  if (p >= 0) {
    const hp = (typeof Input !== 'undefined' && Input.holdPt) ? Input.holdPt : null;
    advRingEl.style.left = hp ? hp.x + 'px' : '50%';
    advRingEl.style.top = hp ? hp.y + 'px' : '50%';
    advRingEl.style.background =
        'conic-gradient(#ffd23f ' + Math.round(p * 360) + 'deg, rgba(255,255,255,0.3) 0)';
  }
}
function advRingDispose() {
  if (!advRingEl) return;
  if (advRingEl.parentNode) advRingEl.parentNode.removeChild(advRingEl);
  advRingEl = null;
}

/* ---------- 桌面按住检测(capture 阶段先于 input.js 的 mousedown 路由) ---------- */
function advMouseHeldOn() {
  advMouseHeld = true;
}
function advMouseHeldOff() {
  advMouseHeld = false;
}
function advMouseListeners(on) {
  if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
  const opt = {capture: true};
  if (on) {
    document.addEventListener('mousedown', advMouseHeldOn, opt);
    document.addEventListener('mouseup', advMouseHeldOff, opt);
  } else {
    document.removeEventListener('mousedown', advMouseHeldOn, opt);
    document.removeEventListener('mouseup', advMouseHeldOff, opt);
  }
}

/* 收集播报合并窗(D6): 进账并入缓冲并开/续 3s 窗, 到期一句合并播报 */
const advPickBuf = new Map(); /* 物品 id → 窗内累计数量 */
let advPickT = 0;
function advPickupTick(dt) {
  if (advPickBuf.size === 0) return;
  advPickT -= dt;
  if (advPickT > 0) return;
  advSpeak(advPickupText(advPickBuf));
  advPickBuf.clear();
}

/* ============================================================
   T13 合成与烧炼 — 交互段(挂 onMouse/update)
   (站点判定/烧炼节律/退炉政策/TNT 掷骰纯函数在 adventure-core.js)
   ============================================================ */

/* 站点沿检测(update 每帧): 首次靠近工作台给一句 TTS 引导(上升沿一次不唠叨;
    隔墙不算「靠近」——advStationOk 的视线缝一并管住播报, 门外不误报);
    开着配方书走近 → 亮灰实时重算(table 级卡片点亮) */
let advTableNear = false;
advSessionResets.push(() => {
  advTableNear = false;
}); /* 会话复位: 工作台接近旗归零 */
function advStationTick() {
  const near = advStationOk();
  if (near && !advTableNear) {
    advSpeak('走到工作台旁边啦！打开背包，更多配方亮起来咯！');
    if (ADV.panelOpen) advPanel.refresh();
  }
  advTableNear = near;
}

/* 世界重放后重建站点缓存(init 调): 站点只可能来自玩家放置 → O(edits) 收集 */
function advRescanStations() {
  advStations.clear();
  for (const [k, v] of advStore.journal.edits) {
    if (v !== B_CRAFT && v !== B_FURNACE) continue;
    const p = k.split(',');
    advStations.set(k, {x: +p[0], y: +p[1], z: +p[2], id: v});
  }
}

/* 熔炉状态机(F1 拍板①: 每炉独立 + 随世界档持久化) — T4 起装配收编共享熔炉
   kit(js/furnace-kit.js, 体验馆同款): 面板开合/取产物/自动+手动放料/炉槽
   取回/逐炉推进/签名节流喂显(产物槽 out→output 桥接随 kit 修复)/挖炉退料/
   燃料余量比全在 kit; 本壳经 advFurnace 站点实例直达(open/close/isOpen/at/
   state/autoFill/manualPut/slotClick/drop/map——开态唯一真值 isOpen, 炉态
   Map 引用即 kit 的 Map, 测试触达面经此不再另设名号薄委托), 探险特有的
   完成播报节流计时(原 advFurnaceTick 的节律尾钩拆归 update)。 */
const advFurnaces = advFurnace.map; /* 炉态 Map(引用即 kit 的 Map, init 重灌/火焰差异增删消费) */
let advSmeltTtsT = 0; /* 完成播报节流计时(update 递减, kit onMade 消费) */
advSessionResets.push(() => {
  advSmeltTtsT = 0;
}); /* 会话复位: 熔炼完成播报节流归零(重进首件即报; 原从不复位, 观察项收口) */

/* ---------- 炉口火焰(F2 点燃观感, 设计稿 §2.1): 纯观感层, 不进方块数据/存档 ----------
   燃烧判定 heat>0 && input(与 smeltStep 推进条件一致——无料有热不算烧);
   advFlames 差异增删挂在 advFurnaceTick 尾部(起燃加/熄灭删), Sprite 惰性
   创建(mkHpBar 同款守卫: THREE/DOM/scene 缺任一不建观感, 逻辑集照记 null——
   Node 单测经 advFlameCount() 断言增删节律); 明确不采用「燃烧换方块 id」
   (lit furnace 会污染 edits 账本, plan 决策 7) */
const advFlames = new Map(); /* posKey → THREE.Sprite(无渲染环境值为 null) */
let advFlameTex = null; /* 共享贴图: 全部火焰一个 16×16 CanvasTexture(drops.texCache 口径, 不随实例销毁) */
let advFlamePhase = 0; /* 脉动相位(update 的 dt 累计, 全炉同相) */
const ADV_FLAME_T = 0.9; /* 脉动周期(秒, 设计稿 §2.1 参数表) */
const ADV_FLAME_SIZE = 0.38; const ADV_FLAME_AMP = 0.07; /* 基准尺寸与振幅 */
const ADV_FLAME_COLOR = 0xffa040; /* 加色混合暖色 */

function advFlameTexture() {/* 贴图惰性建一次: 按钮工坊 flame 字符画 16×16 画布 → CanvasTexture
  (button-icons 加载序在本文件之后, 故运行期才取 BTN_PIX——mkHpBar 用 heart 同款) */
  if (advFlameTex || typeof THREE === 'undefined' || typeof document === 'undefined') return advFlameTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 16;
  drawArt(cv.getContext('2d'), BTN_PIX.flame.art, BTN_PIX.flame.map);
  advFlameTex = new THREE.CanvasTexture(cv);
  return advFlameTex;
}
function advFlameMount(posKey) {/* 起燃建 Sprite 挂场景: 炉顶(x+0.5, y+1.05, z+0.5), 加色混合
  暖色, renderOrder 高于方块(设计稿 §2.1 参数表); 无渲染环境返 null */
  const tex = advFlameTexture();
  if (!tex || typeof scene === 'undefined') return null;
  const p = advFurnPos(posKey); /* 炉键解析统一走界键助手(剥 'n|', D14) */
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, color: ADV_FLAME_COLOR}));
  sp.renderOrder = 10;
  sp.position.set(+p[0] + 0.5, +p[1] + 1.05, +p[2] + 0.5);
  sp.scale.set(ADV_FLAME_SIZE, ADV_FLAME_SIZE, 1);
  scene.add(sp);
  return sp;
}
function advFlameOff(posKey) {/* 熄灭/消失单清: 摘场景销毁材质(贴图共享不销), 逻辑集出列 */
  const sp = advFlames.get(posKey);
  if (sp && typeof scene !== 'undefined') {
    scene.remove(sp);
    sp.material.dispose();
  }
  advFlames.delete(posKey);
}
function advFlamesClear() {/* 全清(退出模式/init 复位): 场景对象不渗漏 */
  for (const k of [...advFlames.keys()]) advFlameOff(k);
}
function advFlameTick(dt) {/* 节律: 相位累计 → 差异增删(燃烧判定逐炉) → 尺寸正弦脉动;
  异界键不挂 Sprite(D14): 炉照烧(advFurnace.tick 不门禁)但火焰只属于玩家所在界 */
  advFlamePhase += dt * Math.PI * 2 / ADV_FLAME_T;
  for (const [k, f] of advFurnaces) {
    const lit = f.heat > 0 && f.input;
    if (lit && !advFlames.has(k) && advFurnKeyDim(k) === advSceneKey()) {
      advFlames.set(k, advFlameMount(k)); /* 起燃加(本场景键) */
    }
    if (!lit) advFlameOff(k); /* 熄灭删(不在列时 delete 幂等) */
  }
  for (const k of [...advFlames.keys()]) {
    if (!advFurnaces.has(k)) advFlameOff(k); /* 炉没了(挖/TNT 兜底): 火焰必须没了 */
  }
  const sz = ADV_FLAME_SIZE + ADV_FLAME_AMP * Math.sin(advFlamePhase); /* 0.38 ± 0.07 */
  for (const sp of advFlames.values()) if (sp) sp.scale.set(sz, sz, 1);
}
/* F2 余量比(设计稿 §2.2)已随 T4 上收共享熔炉 kit(furnaceFuelR, 体验馆同源) */

/* ---------- TNT 链(D4): 放置走 advTryPlace → 点击点燃 → 引信 → 爆炸 ---------- */
const advFuses = []; /* 已点燃引信 {x,y,z,t,sparkT} */
function advTntReset() {/* TNT 链会话复位(原 init/cleanup/advSceneLeave 三处手抄收编一处):
    短按判定与已点燃引信一并清(引信不跨场引爆——会在新图坐标起爆, 串档事故) */
  advTntTap = null;
  advFuses.length = 0;
}
advSessionResets.push(advTntReset); /* 按引用登记(advSceneLeave 场景级清单也直接调它) */
function advIgnite(x, y, z) {/* 点击点燃(手持任意, onMouse 左键最前拦截); 重复点击不叠加 */
  for (const f of advFuses) {
    if (f.x === x && f.y === y && f.z === z) return;
  }
  advFuses.push({x, y, z, t: ADV_TNT_FUSE, sparkT: 0});
  advSfx('click');
  advSpeak('点燃啦，快退后！');
  advToast('🧨 点燃啦，快退后！');
}
function advFuseTick(dt) {/* 引信倒计时: 顶上火花弧观感 + 到点起爆 */
  for (let i = advFuses.length - 1; i >= 0; i--) {
    const f = advFuses[i];
    f.t -= dt;
    f.sparkT -= dt;
    if (f.sparkT <= 0) {
      f.sparkT = 0.3;
      Fx.arc(f.x + 0.5, f.y + 1.2, f.z + 0.5, {color: 0xffd23f, dur: 0.22}); /* 引信火花 */
    }
    if (f.t <= 0) {
      advFuses.splice(i, 1);
      /* 块还在才爆(建造 buildFuseTick 同款守卫): 被挖走/被同级联吞并的 TNT,
         残留引信就地熄灭(重力 TNT 时代旧坐标可能已是空格——防空气爆) */
      if (getBlock(f.x, f.y, f.z) === B_TNT) {
        advExplode(f.x, f.y, f.z);
      }
    }
  }
}
/* 引信随迁(重力 TNT, 2026-12 用户票; 建造 buildFusesFollow 同款语义):
    TNT=fall 旗标方块(config 级联白名单)——支撑被炸/挖掉时点燃中的 TNT 按级联
    规则④整体下沉, 引信坐标跟到落点(漏迁=引信旧坐标空烧, 块不在就熄灭永不爆,
    且落下的 TNT 成哑块)。只认移动条目({x,y,z,id,to}): TNT 是 fall 块, 级联
    对它只移不拆。接线在 place-kit applyCascade 的 onCascade 注入缝——挖掘/
    蓄力链/TNT 链/配对方块四路径全经那里, 一缝收口。 */
function advFusesFollow(removed) {
  for (const r of removed) {
    if (r.id !== B_TNT || !r.to) continue;
    for (const f of advFuses) {
      if (f.x === r.x && f.y === r.y && f.z === r.z) {
        f.x = r.to.x; f.y = r.to.y; f.z = r.to.z;
        break;
      }
    }
  }
}
/* 爆炸结算: Fx.boom 观感(旧 TNT 模式口径) + 半径遍历/链式引爆/树苗撤表/
   70% 掷骰掉落(纯段 advExplodeCells 在 adventure-core, read/sink 注入) +
   波及怪物受击(线性衰减, 清单纯函数 advTntWave)。
   不伤玩家——儿童挖矿神器口径(D4 只给火药一个挖矿出口) */
/* T7 TNT 链豁免判据(R10, 方案 P2): 屏障格爆炸豁免——防 TNT 掀屏障绕过守卫。
   逐字核对结论: 爆炸格结算的遍历+掷骰在 AC 纯段 advExplodeCells, 但破坏动作
   经 sink 注入落在本文件(advExplodeSink)——守卫拦 sink 四出口(edit/sapling/
   crop/drop)即整格豁免: 方块原地不动+不撤计时+不掷掉落(防「块不掉物」的
   掷骰刷物口)。源块清除(advExplode 直清段)不设防: 源块=TNT 自身格, 新放置
   已被 placeGuard 拦在禁放列外, 正常玩法无此形态(老档旧 TNT 自清不属掀屏障,
   口径登记备查)。场景门与 placeGuard 同款; 判据消费 AC 契约函数
   advEdgeProtectedAt(波次一甲并行落地, typeof 守卫=未落地时静默)。
   【R10 补口(波次二)】sink 四出口拦不住级联链: 脚下普通地形被炸/挖(放开语义)
   → fell 连桩判定把原木桩/栈桩整串放倒, 移除在 cascadeRemove 内已直写——
   补 cascadeGuard 缝(见 advPlaceKit 注入处)在账本前复原+剔除。 */
function advEdgeTntProtected(x, y, z) {
  /* U4 镇分支前置(T2b, ADR-0018): 镇维度同守镇域——判据同单源
     townProtectedAt(typeof 守卫同款形态), 维度门=行身份比对(壳层先例
     口径, 禁 advMap==='town' 死门——镇态 advMap 恒 'home'(T6)) */
  if (advDimRow(advDim) === ADV_TOWN_DIM_ROW) {
    return typeof townProtectedAt === 'function' && townProtectedAt(x, y, z);
  }
  if (advDim !== 'overworld' || advMap !== 'home') return false;
  return typeof advEdgeProtectedAt === 'function' && advEdgeProtectedAt(x, y, z);
}
/* U4 镇域 TNT 拦截话术链(T2b 微改包, 把关记录 :145 授权归工程; advEdgeHintT
   节流账本先例同构): 一次爆炸多格豁免→3s 账本只播一遍。镇维度门在函数内——
   home 屏障格豁免不播镇话术; 文本=design-lead 定稿 2026-11-16, 见把关记录
   「U4 话术定稿」节(town-boundary worktree 只读版 :140), 测试锁非空不锁字面 */
let advTownTntSayT = 0; /* 镇域 TNT 拦截话术节流秒(advEdgeTick 函数顶同拍递减) */
advSessionResets.push(() => {
  advTownTntSayT = 0;
}); /* 会话复位(advEdgeHintT 先例; counts 引用不清——进场 init 重注入同对象幂等) */
const ADV_TOWN_TNT_SAY_CD = 3; /* 同爆节流(place-kit hardT 3s 先例, 不啰嗦) */
function advTownTntSayOnce(x, y, z) {
  if (advDimRow(advDim) !== ADV_TOWN_DIM_ROW) return; /* 镇维度门=行身份比对(死门禁用, ADR-0018) */
  if (typeof townProtectedAt !== 'function' || !townProtectedAt(x, y, z)) return; /* 判据件缺席静默/非镇域件不播 */
  if (advTownTntSayT > 0) return; /* 节流窗内: 静默 */
  advTownTntSayT = ADV_TOWN_TNT_SAY_CD;
  advSpeak('镇的东西盖得牢牢的，TNT 也炸不动哦！');
}
/* U4 放置缝镇侧守卫(T2b, ADR-0018): 镇侧守卫具名提取+挂点导出(测试挂点
   纪律, advMineHardText 挂点先例)——行身份门+townProtectedAt; 消费方
   placeGuard 表达式 OR 并列(镇/home 判据坐标域不相交, 架构方案 §3.2
   「并列 OR」授权), home 侧表达式零改动 */
function advTownPlaceGuardAt(x, y, z) {
  if (advDimRow(advDim) !== ADV_TOWN_DIM_ROW) return false;
  return typeof townProtectedAt === 'function' && townProtectedAt(x, y, z);
}
const advExplodeSink = {
  ignite: advIgnite,
  edit: (bx, by, bz, id) => {/* 触发格先记账(级联移动可能落回此格) → 破坏+级联记账(不进任务, P6); id 由 advExplodeCells 透传(配对方块触发格身份门读它) */
    if (advEdgeTntProtected(bx, by, bz)) {/* T7: 屏障格跳过破坏(R10) */
      advTownTntSayOnce(bx, by, bz); /* U4: 镇域件被炸→节流话术(镇维度门在函数内, home 屏障不播; 只接 edit 主出口——镇墙圈皆实块, 爆炸波及必经 edit) */
      return;
    }
    advMarkEdit(bx, by, bz, 0);
    advCascadeApply(editBlock(bx, by, bz, 0), false);
    advOreMined(id, bx, by, bz); /* 被炸格开采记账(与挖掘链同账, 2026-11-08 补起点——级联清单不含触发格) */
    advPairedBreakApply(bx, by, bz, false, id); /* TNT 掀配对方块=整结构回收(门/床/宝箱行表驱动, 不进任务 P6; 床 2026-11-04 补接线) */
  },
  sapling: (bx, by, bz) => {
    if (advEdgeTntProtected(bx, by, bz)) return; /* T7: 豁免格不撤树苗计时(方块在=照常生长, R10 整格豁免) */
    advSaplings.delete(blockKey(bx, by, bz));
  },
  crop: (bx, by, bz) => {
    if (advEdgeTntProtected(bx, by, bz)) return; /* T7: 豁免格不撤生长计时(同上; farm-and-recipe D3) */
    advWheats.delete(blockKey(bx, by, bz)); /* 掀掉麦苗撤生长计时(D3) */
  },
  drop: (id, n, x, y, z) => {
    /* T7: 方块未破坏不掉物(掷骰落点=格坐标 floor(+0.5/+0.8) 还原, 防掷骰刷物, R10) */
    if (advEdgeTntProtected(Math.floor(x), Math.floor(y), Math.floor(z))) return;
    Drops.spawn(id, n, x, y, z);
  },
};
function advExplode(x, y, z) {
  Fx.boom(x + 0.5, y + 0.5, z + 0.5, {r1: ADV_TNT_R + 1.5, n: 14});
  /* 源块直接清除不经掷骰(圈内 TNT 链式点燃分支在前, D3); 级联块默认表掉落
     不进任务(P6: TNT 掀掉的不算——级联同理) */
  advMarkEdit(x, y, z, 0);
  advCascadeApply(editBlock(x, y, z, 0), false);
  advPairedBreakApply(x, y, z, false, B_TNT); /* 源块正上方若立着门, 一并整扇回收(TNT 非配对方块, 床/箱行身份门自拒) */
  advExplodeCells(x, y, z, getBlock, advExplodeSink);
  for (const w of advTntWave(Mobs.list(), x, y, z)) {/* 波及怪物: 线性衰减伤害+击退 */
    if (w.m.__baby) continue; /* 幼崽免伤: TNT 不波及(生态恢复差异 6, 零惩罚) */
    const r2 = Mobs.hit(w.m, w.dmg, w.kdx, w.kdz, 0.8);
    if (r2.freshDead) advOnKill(w.m);
    else advHerdPanic(w.m); /* F4: 受击存活的牧场动物逃窜(怪物 no-op) */
  }
}

/* ============================================================
   大宝箱 (引导链 v2 / ADR 0007) — 全局共享账户 + 点选搬运面板 +
   两轨容量(材料阶梯基础格 + 每个已放置箱子加 9 格, 不设上限)
   (阶梯表与政策纯函数 advChestNext/advChestPut/advChestCapacity/
   advCountChestEdits 在 adventure-core.js)
   ============================================================ */
/* 容量重算(ADR 0007): chests 从五桶世界账本现算(玩家放置的箱子才进账本),
   size=总容量=base+9×chests; 触点=init 归一化 + advMarkEdit 唯一记账缝的
   箱子增删检测——挖/TNT 掀/覆盖全路径自动覆盖, 无漂移无第二账本。
   体验馆与冒险同口径(2026-10-28 真机验证拍板): 展馆陈列箱本身是 edits,
   一并计入容量, 不为体验馆造第二口径 */
function advChestResync() {
  advChest.chests = advCountChestEdits(advSceneEdits);
  advChest.size = advChestCapacity(advChest.base, advChest.chests);
}
function advChestOpenPanel() {/* 走近箱子点击打开: open_chest 记账(步 4 三条件之一) + 回显 */
  ADV.chestOpen = true;
  advTally('open_chest', 1);
  advChestPanel.show();
  advChestPanel.refresh();
  advFreeMouse(); /* 放鼠标点面板(解锁不弹菜单: onMenu 守卫) */
}
function advChestClose() {/* 收面板(✕/Tab/Esc/onClose 共用): 账户无会话态, 直接收 */
  ADV.chestOpen = false;
  advChestPanel.hide();
  advRelock();
}
/* 存入(背包槽整摞搬进账户): advChestPut 只认前 size 格, 放不下的余量留在
   背包原槽——满箱只拒收不惩罚 */
function advChestDeposit(slotIdx) {
  const s = advInv.slots[slotIdx];
  if (!s) return;
  const left = advChestPut(advChest, s);
  if (left >= s.n) {
    advToast('📦 箱子满啦');
    return;
  }
  if (left > 0) s.n = left; else advInv.slots[slotIdx] = null;
  advStore.saveChest();
  advSyncHotbar();
  advSfx('pick');
}
/* 取出(账户槽整摞搬回背包): 政策纯函数 advChestTake 在 adventure-core(与
   advChestPut 镜像成对)——可堆叠 add 并堆/可耗损物连耐久整槽搬(禁走 add
   重铸)/满包整摞留在箱里; 这里只管满包提示与落盘观感 */
function advChestWithdraw(i) {
  const r = advChestTake(advChest, advInv, i);
  if (r === 'full') {
    advToast('🎒 背包满啦');
    return;
  }
  if (r !== 'ok') return; /* 空槽无动作 */
  advStore.saveChest();
  advSyncHotbar();
  advSfx('pick');
}
/* 扩容(面板 ＋ 按钮出口): canAfford 验费 → take 扣料 → 基础档升格重算容量落盘;
   材料不够温和提示(零惩罚; 阶梯取任务链产物, 目标随进度自然到期)。
   阶梯升的是基础格 base(ADR 0007): 提示报总容量——箱子轨的加格照算在内 */
function advChestExpand() {
  const nx = advChestNext(advChest.base);
  if (!nx) return;
  if (!take(advInv, nx.cost)) {
    advToast('材料还不够，先去挖一挖吧！');
    advSpeak('扩容的材料还不够，先去挖一挖，等会儿再来！');
    return;
  }
  advChest.base = nx.size;
  advChestResync();
  advStore.saveChest();
  advSyncHotbar();
  advSfx('level');
  advSpeak('宝箱变大啦！能放更多宝贝咯！');
  advToast('📦 宝箱扩到 ' + advChest.size + ' 格！');
}

/* ============================================================
   T15 任务链 — 计数账本 + 推进引擎 + 任务卡 + 仪式
   (QUESTS 数据表与谓词纯函数在 adventure-core.js)
   ============================================================ */
let advQuestT = 0; /* 谓词检查节流计时(init 复位一个整窗, 首查在进场半秒后) */
const advUnlockedSeen = []; /* 已播报解锁配方(farm-and-recipe D2): init 从 counts 播种, 差集只报新鲜达成 */

function advTally(kind, n) {/* 任务计数: 事件挂点只 += 不做判断(推进归 advQuestTick 节流查);
   counts 只增不减 = 跳步防护(计数依赖事件, 不可逆); 顺路挂脏标记随 5s 存档节流落盘 */
  ADV.quest.counts[kind] = (ADV.quest.counts[kind] || 0) + n;
  advStore.touch();
}

/* 发现型记账(远征章 T8): 玩家脚格进 home 家园广场 → visit_plaza 首次记账
   (查后写去重, 与 advQuestMine 首钻判定同款——目标型键只记一次) */
function advQuestVisitTick() {
  if (ADV.quest.counts.visit_plaza || advDim !== 'overworld' || advMap !== 'home') return;
  if (advInRect(Math.floor(pos.x), Math.floor(pos.z), ADV_GATE_PLAZA)) advTally('visit_plaza', 1);
}

/* 挖掘挂点(advBreakBlock 尾部): 矿物记账 + 钻石首获仪式(与任务步无关——
   第 12 步之前挖到第一颗同样庆祝, 仪式属于"第一颗"这个时刻) */
function advQuestMine(id, x, y, z) {
  const firstDia = id === B_DIAMOND_ORE && !ADV.quest.counts.mine_diamond_ore;
  const k = ADV_MINE_TALLY[id];
  if (k) advTally(k, 1);
  if (firstDia) advDiamondRite(x, y, z);
}

/* 钻石首获仪式(D11): 钻色+金光双层冲击波 · 钻色碎块 · 金弧 · 专属琶音——
   现成件组合约 1s 收场, 克制不抢戏(不做慢镜: 引擎无 timescale 先例, 不为
   一处观感动主循环) */
function advDiamondRite(x, y, z) {
  advSfx('gem');
  Fx.pop(x + 0.5, y + 1.1, z + 0.5, {color: 0x4ee1d2, r0: 0.3, r1: 2.4, dur: 0.7});
  Fx.pop(x + 0.5, y + 1.1, z + 0.5, {color: 0xffd23f, r0: 0.2, r1: 1.6, dur: 0.9, opacity: 0.7});
  Fx.debrisBurst(x + 0.5, y + 1.2, z + 0.5, 10, {color: 0x4ee1d2, life: 1.3});
  for (let i = 0; i < 3; i++) {
    Fx.arc(x + 0.5, y + 1.4 + i * 0.5, z + 0.5, {color: 0xffd23f, dur: 0.3, spread: 1.2, pts: 5});
  }
  advSpeak('哇！挖到钻石啦！亮晶晶的宝贝！你找得真仔细！');
  advToast('💎 第一颗钻石！一共要挖 3 颗哦！');
}

/* F3 金苹果首获仪式(advDiamondRite 轻量版, 二期设计稿 §3): 金光双层冲击波 +
   gem 琶音 + 专属 TTS/toast——挂 advOnCraft 合成入包侧首获(钻石在挖掘侧,
   口径各归其位); 位置取玩家(合成发生在面板前, 无方块坐标可挂), 现成件
   组合约 1s 收场, 克制不抢戏 */
function advGoldRite() {
  advSfx('gem');
  Fx.pop(pos.x, pos.y + 1.1, pos.z, {color: 0xffd23f, r0: 0.3, r1: 2.4, dur: 0.7});
  Fx.pop(pos.x, pos.y + 1.1, pos.z, {color: 0xfff3b0, r0: 0.2, r1: 1.6, dur: 0.9, opacity: 0.7});
  advSpeak('哇！金灿灿的苹果！挖到的金子变成宝贝啦！');
  advToast('🍎 第一个金苹果！吃一口就能回满血！');
}

/* 通关烟花(D11 终章): 玩家四周四色礼花(pop 冲击波球+碎块), 不震屏不轰鸣 */
function advFireworks() {
  const cols = [0xff5a5a, 0xffd23f, 0x4ee1d2, 0xb78af7];
  for (let i = 0; i < cols.length; i++) {
    const a = (i / cols.length) * Math.PI * 2 + 0.6;
    const fx = pos.x + Math.cos(a) * 2.5;
    const fz = pos.z + Math.sin(a) * 2.5;
    const fy = pos.y + 2 + (i % 2) * 0.8;
    Fx.pop(fx, fy, fz, {color: cols[i], r0: 0.4, r1: 2.2, dur: 0.6});
    Fx.debrisBurst(fx, fy + 0.2, fz, 8, {color: cols[i], life: 1.4});
  }
}

/* 任务推进节流入口(update 每帧): 到窗查**当前步**谓词(不越级——第 n 步只认
   第 n 步; 计数提前灌满也一步一周期逐级走), 完成 → 音效+完成 toast → 表扬
   TTS(与下一步引导并句, 防 cancel 打断) → 新任务图标 toast → 步进+落盘+重画 */
function advQuestTick(dt) {
  advQuestT -= dt;
  if (advQuestT > 0) return;
  advQuestT = ADV_QUEST_CHECK_T;
  const st = ADV.quest;
  /* 配方解锁播报(farm-and-recipe D2): 与任务谓词同拍 0.5s 差集; seen 在 init
     从 counts 播种——老档已解锁的不重播, 只报游玩中新鲜达成的 */
  for (const id of advRecipeUnlockedNew(advUnlockedSeen, st.counts)) {
    advUnlockedSeen.push(id);
    const name = (ITEMS[id] && ITEMS[id].name) || id;
    advSfx('gate_unlock');
    advToast('🎉 新配方解锁：' + name + '！');
    advSpeak(name + '配方解锁啦！打开背包看看吧！');
  }
  const q = ADV_QUESTS[st.step];
  if (!q || !q.check(st.counts)) return;
  advSfx(q.finale ? 'win' : 'level');
  advToast('✅ ' + q.icon + ' ' + q.goal + ' 完成！');
  if (q.finale) {/* 终章: 称号入档(step 走到下一步不再查) + 烟花, 重进不重复授予;
      远征章接棒(T8): 钻石剑后远征召唤——终章句并句远征首条引导(老玩家无缝知道下一步) */
    st.title = ADV_QUEST_TITLE;
    const nxt = ADV_QUESTS[st.step + 1];
    advSpeak(q.praise + '你获得了「' + ADV_QUEST_TITLE + '」称号！为你放烟花！' +
        (nxt ? ' 接下来：' + nxt.hint : ''));
    advToast('🏅 获得称号：' + ADV_QUEST_TITLE + '！');
    advFireworks();
  } else {
    const nxt = ADV_QUESTS[st.step + 1];
    advSpeak(q.praise + (nxt ? ' 接下来：' + nxt.hint : ''));
    if (nxt) advToast(nxt.icon + ' 新任务：' + nxt.goal);
  }
  st.step += 1;
  if (q.unlock) {/* 解锁链(T8/T9, §2.3): 完成挂 unlock 的任务 → 任务档 counts 置
      T4 键名键(解锁即成就, 语义同源) → 开放仪式; 键在 save 前置位(落盘含键) */
    ADV.quest.counts[ADV_UNLOCK_KEYS[q.unlock]] = 1;
    advStore.touch();
    advUnlockRite(q.unlock);
  }
  advStore.saveQuest(st);
  advQuestPaint();
}

/* 边缘开放仪式(T8 仪式骨架 + 〔世界边界·T9〕改版): 解锁键置位后的观感接线 —
   gate_unlock 四音琶音 + home 图白闪让开(满格瞬间同图重建, advVeilArrive rite
   分支 0.4s 后播方向句) / 远征图纯播报。home 三扇门阵退役后「点亮门面」
   g-branch 与 Fx.pop 冲击波整体删除——「开放」的观感=屏障让开的新地貌
   (建场读键), 不再有门面变脸; 远征图完成时门在 home 对应缘(不在当前图),
   只播报「回到家里就能看到」(建场读键延迟生效, 零额外机制) */
function advUnlockRite(mapId) {
  advSfx('gate_unlock');
  if (advDim === 'overworld' && advMap === 'home') {
    /* 解锁让开演出(〔世界边界·T8〕拍板 Q4 原样保留): 琶音先落, 白闪其后
        一拍不抢戏(R7); 白闪满格瞬间同图重建归 advVeilArrive rite 分支
        (屏障让开=建场读键), 方向句在到达段播 */
    advVeilFire({to: mapId, kind: 'rite'});
    return;
  }
  const row = ADV_MAPS.find((r) => r.id === mapId);
  const nm = row ? row.name : mapId;
  advSpeak(nm + '的路打开啦！回到家里就能看到！');
  advToast('✨通往' + nm + '的路打开啦！');
}

/* 任务卡(背包面板 aside, 打开背包即见): 当前步大图标+进度条, 已完成步划线史,
   称号置顶; 未来步不剧透(一步步揭示) */
function advQuestPaint() {
  const st = ADV.quest;
  const q = ADV_QUESTS[st.step];
  let html = '<div class="advq-head">📖 探险任务</div>';
  if (st.title) html += '<div class="advq-badge">🏅 ' + st.title + '</div>';
  if (q) {
    const p = Math.min(q.prog(st.counts), q.target);
    html += '<div class="advq-cur"><span class="advq-ic">' + q.icon + '</span>' +
        '<div><div class="advq-goal">' + q.goal + '</div>' +
        '<div class="advq-pg">' + p + ' / ' + q.target + '</div>' +
        '<div class="advq-bar"><i style="width:' + Math.round(p / q.target * 100) + '%"></i></div></div></div>';
  } else {
    html += '<div class="advq-done">🎉 全部完成！<br>自由探险咯！</div>';
  }
  if (st.step > 0) {
    html += '<div class="advq-hist">' + ADV_QUESTS.slice(0, st.step).map((h) =>
      '<div class="advq-row"><s>' + h.icon + ' ' + h.goal + '</s></div>').join('') + '</div>';
  }
  advPanel.questEl.innerHTML = html;
  return advPanel.questEl; /* 重画并返回任务卡(只读查询面) */
}

/* 任务提醒(2026-11-07 用户票「有时候玩家不知道自己该做哪个任务了」): 任务卡在
   背包面板里, 不开背包看不见; 完成链的 TTS 引导只在步进瞬间播一次, 走神即失。
   📖 触屏键/桌面 Q 键随时唤出: TTS 播当前任务+进度+指路(6 岁口语口径), toast
   同句带进度数字; 2s 节流防连点刷屏(performance 防御式同 advGoHome 先例) */
let advQuestRemindAt = -1e9; /* 上次播报时刻(s, performance/Date 双源) */
advSessionResets.push(() => {
  advQuestRemindAt = -1e9;
}); /* 会话复位: 任务提醒节流戳复位(2026-11-07 用户票, 同族 timer 惯例: 重进=新会话) */
const ADV_QUEST_REMIND_CD = 2; /* 节流秒 */
function advQuestReminder() {
  const now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  if (now - advQuestRemindAt < ADV_QUEST_REMIND_CD) return;
  advQuestRemindAt = now;
  const st = ADV.quest;
  const q = ADV_QUESTS[st.step];
  if (!q) {/* 全部完成(含终章称号): 免查档, 有称号报称号 */
    advSpeak('所有任务都完成啦！' + (st.title ? '你是「' + st.title + '」！' : '') + '自由探险咯！');
    advToast('🎉 任务全部完成，自由探险！');
    return;
  }
  const p = Math.min(q.prog(st.counts), q.target);
  const left = q.target - p;
  const progSay = p <= 0 ? '' : (left > 0 ? '，已经做好 ' + p + ' 步、还差 ' + left + ' 步' : '，就差一点点啦！');
  advSpeak('当前任务：' + q.goal + progSay + '。' + q.hint);
  advToast('📖 ' + q.goal + '（' + p + '/' + q.target + '）');
}

/* ---------- 石阵夜晚彩蛋(2026-10-27 用户拍板): 判据/节流常量在 adventure-core,
   观感(Fx/SpeechKit/Drops)在此。点击中心灯坛: 夜里 = 四色烟花 + 远古牧人小
   故事 + 首次赠灯笼(Drops 真空拾取, 全会话一次防连点刷); 白天 = 温和提示
   「等天黑再来」(零惩罚不强迫)。距离口径与站点同半径(太远只提示) ---------- */
let advStoneEggT = 0; /* 点击节流秒(update 递减, 同款节流 timer) */
advSessionResets.push(() => {
  advStoneEggT = 0;
}); /* 会话复位: 石阵点击节流归零(重进首点即响应; 原从不复位, 观察项收口) */
let advStoneGifted = false; /* 灯笼已赠旗(全会话一次, 不入档——重开页面可再得, 零惩罚) */

function advStoneEggActivate(hit) {/* 灯坛点击(轻点/右键共用入口 advUseStation 转接) */
  if (Math.hypot(hit.x + 0.5 - pos.x, hit.z + 0.5 - pos.z) > ADV_STATION_R) {
    advToast('🏮 走近一点再点灯坛啦');
    return;
  }
  const act = advStoneEggPick(advStoneEggT, Daylight.isNight(dayTime));
  if (!act) return; /* 节流窗内: 静默吞掉点击(防音效/话术连刷) */
  advStoneEggT = act === 'egg' ? ADV_STONE_EGG_CD : ADV_STONE_HINT_CD;
  if (act === 'hint') {/* 白天: 灯坛「不算数」, 温和指引夜里再来 */
    advSpeak('天还亮着呢，等天黑再来点亮灯坛吧！');
    advToast('🌙 天黑再来，石阵藏着故事');
    return;
  }
  advSfx('gem');
  advStoneFireworksAt(hit.x + 0.5, hit.y + 1.2, hit.z + 0.5);
  if (!advStoneGifted) {/* 首次: 灯笼落在灯坛旁(走既有收集链真空入包) */
    advStoneGifted = true;
    Drops.spawn(ADV_STONE_EGG_GIFT, 1, hit.x + 1.2, hit.y + 1.2, hit.z + 0.5);
    advToast('🏮 灯坛送你一只灯笼！');
  }
  advSpeak('远古牧人赶羊回家的夜里，会点亮这座石阵——走散的羊看见灯光，就自己找到回家的路啦！');
}

function advStoneFireworksAt(fx, fy, fz) {/* 灯坛四色礼花(advFireworks 同语言换锚点:
   以灯坛为心小半径, 不震屏不轰鸣) */
  const cols = [0xff5a5a, 0xffd23f, 0x4ee1d2, 0xb78af7];
  for (let i = 0; i < cols.length; i++) {
    const a = (i / cols.length) * Math.PI * 2 + 0.6;
    const px = fx + Math.cos(a) * 1.8; const pz = fz + Math.sin(a) * 1.8;
    const py = fy + (i % 2) * 0.6;
    Fx.pop(px, py, pz, {color: cols[i], r0: 0.4, r1: 2.0, dur: 0.6});
    Fx.debrisBurst(px, py + 0.2, pz, 6, {color: cols[i], life: 1.2});
  }
}

/* 使用型站点交互(熔炉/箱子, 挖掘左键与轻点/右键共用): 走近 4 格开面板,
   太远只提示不误触; 消耗了本次点击返回 true。
   箱子不是站点(不在 advStations 缓存), 对点击块直算水平距离(与站点同半径口径)。 */
function advUseStation(hit, lookId) {
  if (!hit) return false;
  if (advStoneAltarHit(hit.x, hit.y, hit.z, lookId)) {/* 石阵灯坛(判据在 core):
      轻点/右键都转接彩蛋链(白天提示/夜晚烟花+故事+赠礼), 消耗本次点击 */
    advStoneEggActivate(hit);
    return true;
  }
  if (lookId === B_FURNACE) {
    /* F1: 对点击的这台炉直算距离(箱子同款)并绑定它——多炉各有各的内容 */
    if (hit && Math.hypot(hit.x + 0.5 - pos.x, hit.z + 0.5 - pos.z) <= ADV_STATION_R) {
      advFurnace.open(advFurnKey(hit.x, hit.y, hit.z)); /* 界键(D14): 下界炉与上界同坐标炉互不串档 */
    } else {
      advToast('♨️ 走近一点就能用熔炉啦');
    }
    return true;
  }
  if (lookId === B_CHEST) {
    if (Math.hypot(hit.x + 0.5 - pos.x, hit.z + 0.5 - pos.z) <= ADV_STATION_R) {
      const ck = advMapChestKey(advSceneKey(), hit.x, hit.y, hit.z); /* 结构宝箱键(T8 探宝型): 场景+坐标双判定
          (场景键=地图 id 或副本 den——advMap 在副本期间保持主世界图, 不能用它) */
      if (ck) advTally(ck, 1); /* 他图/自放箱返 null 只走 open_chest, 防冒名 */
      advChestOpenPanel();
    } else {
      advToast('📦 走近一点就能打开箱子啦');
    }
    return true;
  }
  return false;
}

/* HUD 行构造(具名提出: mkMode 把 cfg.hud 收进帧循环不外露, 挂点经此触达——
   查询 seam 口径, 下界态分支见内注释) */
function advHudLines(hit) {
  const s = advInv.slots[advHb.sel];
  const q = ADV_QUESTS[ADV.quest.step];
  const qTxt = q ? q.icon + ' ' + q.goal + ' ' + Math.min(q.prog(ADV.quest.counts), q.target) + '/' + q.target :
      (ADV.quest.title ? '🏅 ' + ADV.quest.title : '全部完成 🎉');
  const alive = Mobs.list().filter((m) => !m.dead && !m.gone && !m.cfg.passive).length; /* F4: 牧场动物不算怪物 */
  const drow = advDimRow(advDim);
  if (drow) {/* 维度态(下界/副本, 读维度行): 首行换行横幅; 不显时段行(维度恒停
      dayTime, 时段行无信息); 怪物行按行显隐——下界无怪恒 0 徒增困惑, 副本照显(配额观感) */
    /* 城镇翻新 TIDEA-12(镇内安静模式, PO 拍板全套): 战斗 chrome 行(生命/位置/
       手上/家图任务/注视键位)不进镇, 只留镇名牌横幅——镇=安全的地方由 UI 语义
       直接给出; 家图任务不泄漏进镇(镇内任务语义归会话/指引交互, 原 L1 提示卡
       已随 PO 返工 2026-11-15 移除)。行身份比对零 town 字面(守门红线);
       nether/den 不受影响; 行语义零改动(entry-hud-spec §4.1 继续有效)。 */
    if (drow === ADV_TOWN_DIM_ROW) return [drow.hud.banner];
    return [
      drow.hud.banner,
      `位置: ${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}, ${pos.z.toFixed(1)}`,
      ...(drow.hud.showMobs ? [`👾 怪物: ${alive} · ☠️ 击杀: ${ADV.killCount}`] : []),
      `🎒 背包: Tab / 🎒 · 手上: ${s ? ((ITEMS[s.id] && ITEMS[s.id].name) || s.id) : '空手'}`,
      `📖 任务: ${qTxt}`,
      `注视: ${ModeKit.lookName(hit)} · B 菜单`,
    ];
  }
  return [
    advMapRow.hud, /* 图名行随地图行(T6): 一眼知道自己在哪张图 */
    `位置: ${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}, ${pos.z.toFixed(1)}`,
    Daylight.isNight(dayTime) ? btnImg('moon') + ' 夜晚' : btnImg('sun') + ' 白天', /* 时段两态(昼夜 D1 §2.4): 太阳/月亮像素图, 不加时分 */
    `👾 怪物: ${alive} · ☠️ 击杀: ${ADV.killCount}`,
    `🎒 背包: Tab / 🎒 · 手上: ${s ? ((ITEMS[s.id] && ITEMS[s.id].name) || s.id) : '空手'}`,
    `📖 任务: ${qTxt}`,
    `注视: ${ModeKit.lookName(hit)} · B 菜单`,
  ];
}

/* ============================================================
   模式对象
   ============================================================ */
const AdventureMode = mkMode({
  id: 'adventure',

  hotbar: advHb, /* 快捷栏 9 item 型槽(镜像背包, 数字键/滚轮/点选全自动) */
  chrome: {score: 'none', hotbar: 'flex'},

  init() {
    /* 篝火特效场重挂(T-C13-R5 A 区装配缺口修复): switchMode 单一收口序
       cleanup → Fx.clear() → clearWorld → init(), Fx.clear 已摘掉顶层装载期
       挂的场( effects.js fields 清空)—— 每进场在此自挂回场, 幂等单例句柄
       (effects.js campfireField 同 fx 二次挂返回既有句柄)保证不双绘。
       守卫形态与顶层挂场一致: 无引擎域(effects.js 未载)缺席零挂。 */
    if (typeof Fx !== 'undefined' && Fx && typeof Fx.campfireField === 'function') {
      Fx.campfireField(advCampfireFx);
    }
    const advLoad = advStore.load(); /* 读档+decode(桶归一化/老档两代迁移在 advSceneEditsDecode) */
    /* 地图/维度相位装桶(D8/D9 泛化, T6): 维度不进档——重进恒主世界(下界退出时
       pos 存 null); map 键恢复最后主世界图(老档缺省 home), 桶从档收养
       (Map 原样/数组转 Map/旧档缺省空——decode 已归一, 此处整只换装) */
    advRunSessionResets(); /* 会话复位注册表跑表(维度相位/触屏基表态/面板旗/计时器/
       遮罩/量化键等, 登记点见各子系统段; 进场首帧必写口径——上局可能停在带内,
       按键跳写会漏掉首帧渐变) */
    advSyncTownChrome(); /* 城镇翻新 TIDEA-12/13: 进场对齐安静档(会话复位恒主世界→清档;
        同会话内他模式折返且停在镇维度的挂档由 advSetDim 兜住, 此处只管复位后的干净态) */
    if (typeof advSetEdgeBarriersHidden === 'function') {
      advSetEdgeBarriersHidden(typeof location !== 'undefined' &&
        /edgeUnlocked=1/.test(location.search || '')); /* 解锁态过渡参数:
        ?edgeUnlocked=1 隐藏三向屏障件(进度驱动落地前的解锁态预览缝;
        T8 将换解锁进度驱动, AC advEdgeBarriersHidden 注已登记。建场在
        下方 loadScene, 先于建场置位生效) */
    }
    advMap = advLoad.map;
    advApplyMapRow(ADV_MAPS.find((r) => r.id === advMap) || ADV_HOME_ROW);
    const advBuckets = advSceneEditsDecode(advLoad); /* 幂等再归一(decode 坏档兜底路径
        会漏跑 slot decode, 此处对 defaults/数组/桶对象三种输入都成立) */
    for (const k of ADV_SCENE_KEYS) advSceneEdits[k] = advBuckets[k];
    advStore.journal.edits = advSceneEdits[advSceneKey()]; /* 当前桶换装 */
    /* 昼夜时刻随世界档恢复(昼夜 D1, mc-daylight-torch §2.2/§2.5): decode 已兜底
       清晨 0; 探险是唯一置位 dayCycleOn 的模式, 天色/雾/光强/日月轨道由
       world.applyDaylight 每帧驱动(进场先刷一次, 夜晚重进当帧即夜) */
    dayTime = advLoad.dayTime;
    dayCycleOn = true;
    advApplyMapPalette(advMapRow); /* 行调色板先于建场(水色烘进网格); 天色随下句 applyDaylight */
    applyDaylight();
    advNightReset(); /* 夜怪账本复位并对齐当下(昼夜 D5; 切图/回界共用) */
    /* 位置与血量随世界档保留(2026-10 拍板): 老档/坏档无 pos/hp → 图缺省出生/满血
       (home=小屋 ADV_SPAWN 口径, 远征图=回程门 advMapArrive); hp 钳 1~maxHp;
       存的 pos 是退出时站的合法空腔——同坐标系前提下不必二次校验; 〔改造 D3 §9.3〕巢穴迁位后
       旧址回实心, 埋住回落判据在 loadScene 之后(advSpawnBuried) */
    const svPos = advLoad.pos;
    let advSpawnAt = (svPos && typeof svPos.x === 'number' && typeof svPos.y === 'number' &&
        typeof svPos.z === 'number') ?
      {x: svPos.x, y: svPos.y, z: svPos.z, yaw: (typeof svPos.yaw === 'number') ? svPos.yaw : ADV_SPAWN.yaw} :
      advMapSpawn(null);
    const advHpIn = (typeof advLoad.hp === 'number' && advLoad.hp >= 1) ?
      Math.min(advLoad.hp | 0, ADV.player.maxHp) : ADV.player.maxHp;
    ADV.quest = advStore.loadQuest();
    /* T15 归一化: 老档 {step:N} 无 counts(或损坏) → 补空表, 当前步从零累计——
       历史计数不追溯(玩家挖过什么无法从世界状态重建); step 钳进表界(表外=终章完成) */
    if (!ADV.quest.counts || typeof ADV.quest.counts !== 'object') ADV.quest.counts = {};
    ADV.quest.step = Math.max(0, Math.min(ADV.quest.step | 0, ADV_QUESTS.length));
    if (typeof advSetEdgeUnlockCounts === 'function') {
      advSetEdgeUnlockCounts(ADV.quest.counts); /* 解锁进度账注入(〔世界边界·T8〕):
          **引用不复制**——任务链原地写键(ADV.quest.counts[...] = 1)自动可见,
          零重注入; 放在 counts 归一化之后(老档补空表再注入)。cleanup 不清
          引用(R10: 进场重注入同对象幂等), AC 侧 counts 缺省 null=全锁与
          T7 现状逐位一致 */
    }
    /* 大宝箱账户(引导链 v2 / ADR 0007): 存档 size 字段=阶梯基础格 base(老档
       零迁移——老档无箱子数概念, base=老 size 恰好兼容); chests 从五桶世界
       账本现算, size=总容量=base+9×chests; 槽位数组补齐到容量但永不截断——
       容量缩水(挖箱)后超容存量不清理不丢失, 容量回来自然可见(零损失口径) */
    advChest = advStore.loadChest();
    if (!Array.isArray(advChest.slots)) advChest.slots = [];
    advChest.base = Math.max(ADV_CHEST_START, Math.min(advChest.size | 0, ADV_CHEST_SLOTS));
    advChestResync();
    for (let i = 0; i < advChest.size; i++) if (!advChest.slots[i]) advChest.slots[i] = null;
    if (advChest.slots.length < advChest.size) advChest.slots.length = advChest.size;
    advQuestT = ADV_QUEST_CHECK_T; /* 谓词检查节流复位(进场半秒后首查) */
    advUnlockedSeen.length = 0;
    for (const id of advUnlockedRecipes(ADV.quest.counts)) advUnlockedSeen.push(id); /* 解锁集合播种(读档后, 老档不重播报, D2) */
    advQuestPaint();
    advStore.loadBag(); /* 全局背包经背包壳读档(原地换槽, 面板/快捷栏闭包不脱钩) */
    /* 流体账本缝(liquid D8): 流体写格(流动/消退/混合/冲毁)即时入 edits 账本——
       逐格最后写赢, 重进精确恢复水位; 流体格带 {id,lv}, 其余保持数字(旧档零迁移) */
    setFluidEditSink((x, y, z, id, lv) => {
      advStore.mark(x + ',' + y + ',' + z, fluidCell(id, lv, BLOCKS));
      /* 流体写格入节流窗: 漏置位 → 只动水时永不触发 5s 落盘, 关页即丢水位(mark 自带置脏) */
    });
    advBubbles = mkBubbleBar(); /* 溺气泡条(liquid D10): 剩 3 泡 TTS 提醒, 气满藏条 */
    /* 穿戴档换装(装备 T5): decode 侧 wornNormalize 已归一有档; **无档路径**
       走 defaults clone 不经 decode(save-slot load 语义) → armor=null 仍会漏进,
       init 侧再兜一层(幂等, 与 livestock defaults「两条路径都成立」同款纪律) */
    advWorn = wornNormalize(advLoad.armor || null);
    advArmorBar = mkArmorBar({onUnequip: advGlideSlotUnequip}); /* HUD 常驻装备条(点槽=脱下意图; 第五槽滑翔中静默抑制 T-G04) */
    advGlideSlotBtn = Array.from(advArmorBar.root.children)
        .find((b) => b.dataset && b.dataset.slot === 'glider') || null; /* 第五槽引用
      (金描边沿操作; kit 重画只动 class/innerHTML 恒同实例) */
    /* 心/饥饿镜像行(T-H05b, ui-hud-spec §3.1/§7.2): 模式层拼容器挂 doc.body
       (advBubbles 同款挂法); 心条组第一子件(左)先挂、饥饿条组第二子件(右)后挂
       ——镜像序由装配次序定。容器与心条在 hunger 门控外: D10 政策关只跳饥饿条,
       心条照常装配(UI 稿 §3.5, 体验馆锚测守门); 重进防残先收旧件(幂等) */
    if (advHeartsBar) advHeartsBar.dispose();
    if (advVitalRow && advVitalRow.parentNode) advVitalRow.parentNode.removeChild(advVitalRow);
    advVitalRow = document.createElement('div');
    advVitalRow.className = 'pairbar';
    document.body.appendChild(advVitalRow);
    advHeartsBar = mkHeartsBar({
      mount: advVitalRow,
      lowcore: typeof IS_LOWCORE_TOUCH !== 'undefined' && !!IS_LOWCORE_TOUCH,
    });
    advHeartsBar.update(advGetPEnt().hp, ADV.player.maxHp); /* 初值满血进画(实体账喂点, §7.2) */
    if (advHungerBar) advHungerBar.dispose(); /* 重进防残(装具 freshInit 直叠不 cleanup
        的口径——上一循环条先收, findClass 恒命中新条; 生产 cleanup 恒跑此行不命中, 幂等) */
    if (advProfile.hunger !== false) {/* D10: 政策关 → 不建不喂不留(UI 稿 §3.5, 体验馆锚测守门) */
      /* HUD 十格鸡腿条(T-H05): 恒显 D17; mount 进镜像行第二子件(右);
         lowAt 注入(kit 不读 config); 低核降档注入 */
      advHungerBar = mkHungerBar({
        mount: advVitalRow,
        lowAt: HUNGER.sprintMin,
        lowcore: typeof IS_LOWCORE_TOUCH !== 'undefined' && !!IS_LOWCORE_TOUCH,
      });
      if (typeof advOnEatVisual === 'function') {/* 进食完成→pop(T-H05 消费端一行, U3:
          发射端归 T-H04 完成结算; T-H04 未落地时 typeof 守卫静默跳过, 落地即活) */
        advOnEatVisual(() => {
          if (advHungerBar) advHungerBar.pop();
        });
      }
    }
    /* 进食进度条(D9, 终审 B-2: advEatFraction 0..1 的唯一消费端): advVitalRow 同款
       挂 doc.body, 定位实值归 css(快捷栏上方细条); hunger 政策不门控——体验馆
       进食照常可吃(D10 豁免口径), 进度条跟进食状态机走不跟政策走 */
    if (advEatBar && advEatBar.parentNode) advEatBar.parentNode.removeChild(advEatBar); /* 重进防残(幂等, advVitalRow 同款) */
    advEatBar = document.createElement('div');
    advEatBar.className = 'eat-progress hidden'; /* 初始隐藏(仅进食中可见, 喂点 toggle 维护) */
    advEatFill = document.createElement('div');
    advEatFill.className = 'eat-progress-fill';
    advEatFill.style.width = '0%'; /* 初值归零(每帧喂点重刷) */
    advEatBar.appendChild(advEatFill);
    document.body.appendChild(advEatBar);
    advSyncArmor(); /* 进场观感对账(残影修复, 2026-11-05 用户反馈): Avatar 跨
      模式存活, 上局穿过的 overlay 网格不会自己消失——读档 worn 可能已空
      (体验馆 dev 账不落盘), 不对账就是「装备没了身上还有甲」; setArmor
      同目标幂等, 每次进场跑一次零成本 */
    advGlideReconcile(); /* 滑翔装配对账(T-G04): 镜像吸收引擎当前滑翔态(装备位
      已随上行 advSyncArmor 同步; stale 窗口照抄为基准, 此后真沿才驱动观感) */
    advOreRegen = advOreRegenDecode(advLoad.oreRegen); /* 矿位开采账换装(生态恢复; 归一兜底——
       dev store/旧档缺键 → 空账; 先于 loadScene, 回填在其内结算) */
    advPumpkinRegen = advPumpkinRegenDecode(advLoad.pumpkinRegen); /* 南瓜采集账换装(mob-crafting T2;
       归一兜底——dev store/旧档缺键 → 空账) */
    advGolemsAll = advGolemsLoad(advLoad.golems); /* golems 桶换装(D6; 归一+键集补全——旧档缺键 → 全空桶) */
    advDenDaily = advLoad.den || null; /* 每日副本态收养(D20): 老档/坏档 null=首进全新 */
    advDenMobsSave = advLoad.denMobs || []; /* 副本活怪快照收养(D23; decode 已归一,
        defaults 路径给空桶) */
    advDenPosSave = advLoad.denPos || null; /* 副本落点快照收养(D23) */
    loadScene(() => {/* 场景装填 seam: 清场→建场(当前地图行 build, T6)→收尾入队一步到位 */
      advBuildScene(advMapRow);
      /* 〔改造 D3 §9.2〕巢穴迁位旧址 edits 遗弃(重放前, 480 档一次性; advOverworldReload 同款):
         搭在已撤丘体上的孤儿块(旧黑巢址火把 / 门 / 箱)不重放, 不悬空在草地上 */
      if (advMap === 'home' && advEditScrapIn(advStore.journal.edits, advEditScrapRows()) > 0) advStore.touch();
      advStore.journal.replay({block: setBlockRaw, fluid: setFluidLv}); /* 双通道重放(liquid D8): 流体格→方块+水位, 裸值→方块 */
      /* P14 世界卫生清扫(设计稿 D9): 级联合并前的旧档浮空(孤儿冠/悬浮树/浮沙/
         悬空依附块)在重进时一次性治愈——静默结算(装场期迁移不是游戏事件:
         无掉落无话术无任务, 防刷档), 逐块记 edits 幂等(D5 红线: 治愈落盘后
         重进无违例, 清扫成空操作)。建造模式不清扫(故意搭的浮空装饰保护)。 */
      for (const r of applySweep()) {
        if (r.to) {/* 移动两格记账(与 advCascadeApply 同口径, D7) */
          advMarkEdit(r.x, r.y, r.z, 0);
          advMarkEdit(r.to.x, r.to.y, r.to.z, r.id);
        } else {
          advMarkEdit(r.x, r.y, r.z, 0);
        }
      }
      advRescanSaplings(); /* 世界里的树苗重挂 20s 计时(计时 Map 不落盘; 清扫之后跑——被治愈掀掉的悬空树苗不再重挂) */
      advRescanWheats(); /* 未熟麦重挂生长计时(farm-and-recipe D3, 计时 Map 不落盘) */
      advRescanTreeRegen(); /* 凋零树位重挂恢复计时(仅 home 图; 清扫之后跑) */
      advOreRegenTick(); /* 到期矿位回填(跨天口径; 只结本场景的账, 重放后结算) */
      advPumpkinRegenTick(); /* 到期南瓜位回填(mob-crafting T2: 只结 home 的账, 重放后结算) */
      /* 傀儡重召**不挂这里**(mob-crafting D6): init 的 advEntitiesClear 在 loadScene
         之后(4320 巢穴战斗段), 挂进 loadScene 召出来即被清——init 侧重召移到
         advSeedMapMobs 之后(4333, 与巢穴怪/牧场播种同批); 切图/切界的清场都
         在各自 loadScene 之前, 两处钩挂 loadScene 内是安全的 */
      advGatesBuild(); /* 地图门建场(T7): 治愈之后立门——门体不被清扫/重放翻动, 每次装场同一份 */
      advRescanStations(); /* 已放置站点收进缓存(T13: edits 重放收集, O(edits)) */
    });
    /* 〔改造 D3 §9.3 / R-D3-2〕载入埋住回落(一次性): 存档 pos 落在迁位后回实心的旧址洞道 / 巢厅 /
       地窖里 → 脚格或头格实心 → 回落小屋门口 ADV_SPAWN(与 advDeathSpawn「圈外回落」同一条规则;
       远征图回落该图回程门)。须在 loadScene 之后判: 世界已建场 + edits 已重放才是载入点的真值
       (上方「不必二次校验」注作废: 那是迁位前「存档坐标系 = 基座坐标系」的前提) */
    if (advSpawnBuried(advSpawnAt, getBlock, BLOCKS)) {
      advSpawnAt = advMap === 'home' ? ADV_SPAWN : advMapSpawn(null);
    }
    /* 有档用档: 上次退出的位置+朝向; T-G05 经 advTeleport 挂幻影免疫
       (同会话切模式重进时 fallPeakY 残留若高于落点即幻影扣血) */
    advTeleport(advSpawnAt.x, advSpawnAt.y, advSpawnAt.z, {yaw: advSpawnAt.yaw});
    setFly(false); /* 探险步行(不沿用建造的飞行; 走意图入口) */
    advBeamsClear(); /* init 无 advSceneLeave: 旧句柄先摘(重进幂等纪律, 同切界) */
    advBeamsRelayout(); /* 光束重锚(init 也锚: 亮门/巢穴之门的常驻束不再等首次切图/切界才出现) */
    advSyncHeldVisual(); /* 进场观感对齐选中槽(空档 = 空手) */
    advFurnace.reset(); /* T4: 炉态/绑定/开态/签名复位(kit Map 引用不变, 开态真值在 kit 不设镜像); 档里有什么恢复什么(F1) */
    advCampfires.reset(); /* 篝火账内存态复位(T-C1: 台账不落盘, 读档火不续烧属预期——档键+重放对账归 T-C5) */
    advCampfireFx.clear(); /* 篝火特效连带清场(T-C9 §5.1: 台账复位同拍, 粒子零残留) */
    advFlamesClear(); /* F2: 炉口火焰一并复位(上一场的观感不渗进来) */
    for (const [k, s] of advLoad.furnaces) advFurnaces.set(k, s); /* F1: 每炉独立炉态重进照旧(decode 已过滤非法) */
    advFurnaceSettle(advMap); /* D14: 当前图炉键对重放后的世界核销(块没了炉态丢); 他图/界键进那张图建场后再核 */
    for (const [k, e] of advLoad.campfires) advCampfires.map.set(k, e); /* T-C5: 台账档键灌装
       (decode 已拒非法条目; 直灌不走 plant——注册归对账 readd, 防双挂) */
    advCampfireSettle(advMap); /* T-C5: 重放对账双向一次(缺账补满/僵账核销)+气流重注册 */
    advMineStop(); /* 蓄力状态复位(上次退出可能按住) */
    advMouseListeners(true); /* 桌面按住连挖检测(capture) */
    advSyncHotbar();
    advWarnLow.clear(); /* S4① 预警账本复位: 新一命重新预警 */
    advBagArmed = true; /* S4② 快满提醒复位(进场满包会在首查时提醒一次) */
    advBagT = ADV_BAG_CHECK_T; /* 首查在进场半秒后(欢迎语音先落地不被顶掉) */
    /* —— 巢穴战斗段(T14): 清残留 → 重挂引擎回调(clear 会解除, 每次进场重挂) → 三巢首刷 */
    advEntitiesClear(); /* 实体五池清+丢弃件收回包(上一场残留不渗进来; 件见回调重挂段) */
    ADV.killCount = 0;
    advMelee.reset(); advHurt.reset(); /* 冷却/受击节流不复场 */
    advPickBuf.clear(); advPickT = 0;
    advNestT.fill(0);
    advNestLitPrev.fill(-1); /* 平息沿账本复位(进场重对表, T-FOR-05) */
    advNestMobs.length = 0; /* 巢怪引用账清(上一场残留不渗进来) */
    const pe = advGetPEnt(); /* 进场血量随世界档(重进保留残血); 老档/坏档 → 满血 */
    pe.hp = advHpIn; ADV.player.hp = advHpIn;
    /* 饥饿三值灌账(T-H03, spec §6): 档三键经 decode 钳域归一(老档缺键 20/5/0);
       无档路径(defaults null)兜底 20/5/0——两条路径都成立; 节拍累加器随会话新装,
       拍中途退场余量不接力(spec §5.4/D15) */
    HungerCore.reset(advHungerBeat); /* 20/5/0 + 三拍累加器清零 */
    advHungerPush(); /* 账本先落兜底值(长寿 ADV.player 跨 init 不残留上局注值) */
    if (typeof advLoad.hunger === 'number') ADV.player.hunger = advLoad.hunger;
    if (typeof advLoad.sat === 'number') ADV.player.sat = advLoad.sat;
    if (typeof advLoad.exh === 'number') ADV.player.exh = advLoad.exh;
    advHungerPull(); /* 节拍器三值对齐账本 */
    /* 疾跑门控装配(T-H03, spec §3.5/§5.4): canSprint 政策经引擎缝注册(双参注入形,
       活账本直读——引擎每帧询问, ≤6 中断/≥7 恢复自然生效); 体验馆 dev 政策
       hunger=false 整段跳过(缝保持 null=恒许, D10); cleanup 置 null 复位 */
    if (advProfile.hunger !== false) {
      /* 政策体扩进食判定(T-H04, spec §3.5/D9): canSprint && !advEating——
         进食期间疾跑暂停(同一政策函数内判定), 取消即恢复 */
      setSprintPolicy(() => HungerCore.canSprint(ADV.player, HUNGER) && !advEating);
    }
    advHookEntityCbs(); /* 击杀掉落/收集并线两回调(Mobs/Drops.clear 解除后重挂, 切界共用同一份) */
    /* F4 牧场(设计稿 §4.4): 死畜账先换装再播种——确定性清单按死畜账跳过已杀索引
        生成, 不重生(MC 口径动物也不刷, 牧场会空是「保护动物」的隐性教育);
        游荡位置不存档(重进回散布原位); 实体挂 __livestockIdx 是记账唯一依据 */
    advLivestockAll = advLivestockDecode(advLoad.livestock); /* 牧场账换装(档形 v2 归一——dev store
        字面量/二代老档数组均收敛 {dead,bred}; 世界档 decode 同一函数, 双路径同口径) */
    advSeedMapMobs(); /* 当前行巢穴首刷 + 牧场清单/女巫常驻(切图/回界的怪物重播共用同一份, T6) */
    advGolemsRespawn(); /* 按桶重召当前图傀儡(mob-crafting D6: 存活跨档, 家锚+hp 复原)——
        必在 advEntitiesClear(4320)之后: 与巢穴怪/牧场播种同批, 不然召出即被清 */
    if (advDenRestoreGate()) {
      /* D23 副本关页续局: 上次退出停在副本且窗口未翻篇 → 直接回副本(人物回快照
          落点, 活怪/傀儡/破坏/波次全部接上; 走 advSetDim 整链=建场+快照回场+
          天穹+光束, 不另抄装配)。翻篇/无快照走 else=照旧主世界出生(重置回复
          活点, 与改版前一致) */
      advSetDim('den', advDenPosSave);
      advSpeak('欢迎回到怪物巢穴深处！怪物还在老地方等你！');
      advToast('🕳️ 回到怪物巢穴深处 · 接着闯！');
    } else {
      advDenMobsSave = []; /* 翻篇/无快照: 过期续局快照作废(D23)——重置回复活点,
          不留旧窗怪账在下一次落盘里 */
      advDenPosSave = null;
      const qNow = ADV_QUESTS[ADV.quest.step]; /* 进场欢迎句带上当前步引导(hint 并句, 防 cancel 打断;
          「小小探险家」字样留给终章称号的仪式感) */
      advSpeak('欢迎来到探险草原！' + (qNow ? qNow.hint : '任务全部完成啦，自由探险咯！'));
      advToast('🌲 探险草原 · 按 Tab 或点 🎒 打开背包');
    }
  },

  onPageHide() {/* 关页兜底存档(main.js pagehide 收口, 2026-10 树苗丢档修复):
      世界档 5s 节流窗口内直接关页/刷新 → 窗口内的世界改动(种下的树苗/挖掘/
      放置/水位)全丢, 而任务档步进是即时落盘 → 重进出现「任务说树苗种过了、
      世界里却没有」的错位。这里同步落盘(localStorage 同步写, pagehide 内
      安全); 服务器 push 由 main.js 统一补发 */
    advStore.pageHide();
  },

  cleanup() {
    /* F1 拍板①: 退世界不清炉不退料——炉态随下方落盘, 重进原样接着烧 */
    advStore.flush();
    advGlideCleanup(); /* 滑翔装配清场(T-G04): 装备位 off+翼复位 hidden+FOV
      复原(滑翔中切模式无残影; 引擎滑翔态在装备位 off 后下一 physics 帧自收) */
    /* 昼夜复位(昼夜 D1, 设计稿 §2.2): 关循环 + 白天观感复位(幂等)——其余模式
       与下界换天(applySky)都不再被每帧昼夜驱动打扰 */
    dayCycleOn = false;
    applyDaylight();
    advRunSessionResets(); /* 会话复位注册表跑表(维度相位/遮罩/计时/量化键等归零,
       登记点见各子系统段; 天/雾色复位由下行 advMapRowCleanup 内含) */
    setSprintPolicy(null); /* T-H03: 摘疾跑政策缝(切模式无幽灵政策, 缺省恒许复位, spec §3.5) */
    advSyncTownChrome(); /* 城镇翻新 TIDEA-12/13: 退场摘安静档(复位恒主世界→门控类清零,
       他模式 chrome 零打扰) */
    advMapRowCleanup(); /* 行调色板复位内含 advApplySky(ADV_SKY_OVER), 不另重复调用 */
    advBeamsClear(); /* 红天光束不渗进其他模式 */
    advStore.journal.edits = advSceneEdits.home; /* journal 桶换回 home */
    setPlayerGlow(false); /* 灯笼随身光一并熄灭(昼夜 D7): PointLight 不渗入其他模式 */
    setFluidEditSink(null); /* 流体账本缝解除(liquid D8: 不渗进其他模式) */
    if (advBubbles) {
      advBubbles.dispose(); advBubbles = null; /* 溺气泡条收 DOM(liquid D10) */
    }
    if (advArmorBar) {
      advArmorBar.dispose(); advArmorBar = null; /* 装备条收 DOM(装备 T5, 重进重建) */
    }
    if (advHungerBar) {
      advHungerBar.dispose(); advHungerBar = null; /* 饥饿条收 DOM(T-H05, 重进重建; D10 体验馆不装配) */
    }
    if (advHeartsBar) {
      advHeartsBar.dispose(); advHeartsBar = null; /* 心条收 DOM(T-H05b, 重进重建) */
    }
    if (advVitalRow) {
      advVitalRow.remove(); advVitalRow = null; /* 镜像行容器一并收口(T-H05b, 零幽灵) */
    }
    if (advEatBar) {
      advEatBar.remove(); advEatBar = null; /* 进食进度条收 DOM(D9 终审 B-2, 重进重建; 填充条随容器一并摘) */
    }
    advEatFill = null; /* 填充条引用收口(容器已摘, 零幽灵引用) */
    advEntitiesClear(); /* 实体五池清+丢弃件收回包(不渗进其他模式; 回调重挂不在
       cleanup——下一口 init/sceneLeave 各自按需重挂) */
    advFlamesClear(); /* F2: 炉口火焰 Sprite 一并摘除(炉态随档保留, 观感重建) */
    advPanel.remove(); /* 卸载面板 DOM */
    advFurnace.panel.remove(); /* T13: 熔炉面板一并卸载 */
    advChestPanel.remove(); /* 引导链 v2: 箱子面板一并卸载 */
    advStore.saveChest(); /* 账户兜底落盘(存取/扩容已即做即存, 双保险口径) */
    Avatar.setItem(PLAYER.heldItem); /* 手持物复位(Avatar 跨模式存活) */
    advMouseListeners(false);
    advMineStop(); /* 蓄力清零 + 进度环收起 */
    advSleep.on = false; /* 睡觉转场中断复位(昼夜 D6): 未到唤醒沿不跳时刻 */
    advSleep.t = 0;
    advSleepClock.on = false; /* 拨盘开着退出模式: 状态复位(panelOpen 已归零) */
    if (advClockDom) { // 拨盘 DOM 随模式卸载, 重进惰性重建
      if (advClockDom.root.parentNode) advClockDom.root.parentNode.removeChild(advClockDom.root);
      if (advClockDom.onMove && typeof window !== 'undefined' && window.removeEventListener) {
        window.removeEventListener('pointermove', advClockDom.onMove);
        window.removeEventListener('pointerup', advClockDom.onUp); /* 全局拖拽监听随单例摘 */
      }
      advClockDom = null;
    }
    advSleepFadeReset(); /* 遮罩归零还 CSS transition, 不渗入其他模式 */
    advSaplings.clear(); /* 计时不落盘, 重进经全图扫描重建 */
    advTreeRegen.clear(); /* 恢复计时同不落盘, 重进经 advRescanTreeRegen 重建 */
    advStations.clear(); /* 站点缓存重进由 advRescanStations 重建 */
    advPlaceKit.resetTimers(); /* 话术节流复位(账本在 place-kit 实例) */
    advRingDispose();
    advHpBar.dispose(); /* 头顶血条回收(S2 深接口) */
    advTownBellClear(); /* TIDEA-02: 迟到迎宾钟句柄清(会话退场零漏响) */
    /* PO 案②(树 3c89723): 镇内直接切模式的残机/残傀儡清场 — 离镇链(:2410)
       同源三行无条件清(不挂维度门: cleanup 时镇内外都可能; 未进镇=
       undefined/空账容差自守卫, 零炸幂等): 机器不渗下模式(town-ui sync 掉机
       感知走 leaveTown defer 收口), 傀儡 root 摘净跨模式零残留(体验馆复用
       同 scene 建场零残影) */
    advTownTargets = undefined;
    advTownAnchors = undefined;
    advTownPuppetsLeave();
  },

  update(dt) {
    advStore.tick(); /* 世界存档节流 5s(build 同款, 时序收编 journal) */
    advSyncMood(); /* 场景曲随昼夜/维度走(同值空转; 首帧补报夜间重进) */
    advGlideTick(dt); /* 滑翔装配沿驱动(T-G04): 翼观感/金描边/FOV 迁移点消费
        (先于 advMineTick——展翼沿当帧清挖掘蓄力, R1-18) */
    advEdgeSkyTick(); /* 〔边界转正·T7〕边界天/雾渐变(home 图专属, 同值空转):
        走 setSkyBase/雾距既有缝, 昼夜插值仍归 applyDaylight */
    advEdgeTick(dt); /* 〔世界边界·T8〕边缘传送触发+近前引导(home 图专属):
        早退链→越线瞬间白闪传送(解锁向)/近前话术节流(锁定向) */
    advTownReturnTick(dt); /* T-SEAM-03 镇侧回程触发线(town 维度专属, 与上行
        互斥维度门): 早退链→z≥132 越线瞬间白闪回 home(§6.3.5) */
    advTownAmbienceTick(); /* TIDEA-11 景区四声区域触发(town 维度专属早退):
        进区播一声离区重臂, 一次性 flag 会话态(禁定点循环, ADR-0011 增补) */
    const advLegById = advTownPatrolTick(dt); /* T-NPC-13 巡逻推进者(town
        维度专属早退): 逐巡逻行 step 写赢+产 legById「HUD 下一站」映射
        (行走中标记=到站锚而本体在路上, 静态 13 锚不进表) */
    advTownAnchorTick(advLegById); /* T-NPC-12 锚点动态化消费机(town 维度
        专属早退): 巡逻 legById 注入供数(缺省/null 恒 leg0), 逐锚取数
        比对 prev 账本, 到站跳变且聚焦时重发 targetFocus */
    advTownNpcIdleTick(dt); /* 案卷③ 镇民待机微动画(town 维度专属早退):
        逐傀儡 idle pose(t+错峰相位)→apply 骨骼旋转+根浮, humanoid 头转
        朝玩家(注视距离门+限步); dt 注入确定性(零墙钟零随机) */
    advTownPatrolApply(); /* T-NPC-13 位姿/走摆施加: 恒写 root.x/z/yaw+
        快照同步(快照=实位), 仅行走帧压四肢通道, 停驻帧让位 idle(通道
        分账序: 施加在 idle 后) */
    advPlaceKit.tickTimers(dt); /* tier/硬块话术节流递减(账本在 place-kit 实例, T12/微默认3) */
    advStationTick(); /* 站点沿检测: 首次靠近工作台 TTS 引导 + 开面板亮灰刷新(T13) */
    advQuestTick(dt); /* 任务链推进: 节流查当前步谓词, 完成走表扬/引导/落盘(T15) */
    advQuestVisitTick(); /* 发现型记账(T8): 脚格进家园广场首记 visit_plaza(每帧查, 内部去重) */
    advBagTick(dt); /* 背包快满提醒(S4②): 0.5s 节流查占用槽 */
    advSmeltTtsT = Math.max(0, advSmeltTtsT - dt); /* 完成播报节流递减(T13) */
    advFurnace.tick(dt); /* 烧炼节律常开(面板只是回显, 烧成经 kit onMade 回调), ✕ 关闭对账(T13);
      下界照烧不门禁(MC 口径, 炉态键已分界 D14) */
    /* 篝火刻账推进(T-C1: 20tps 量化整刻, furnace 同缝——菜单/未锁定/暂停
       不喂即冻结, spec §4): kit tick 单次调用以 guard=8 刻封顶(小口喂养,
       掉帧防螺旋), 模式侧按 0.4s(恰 8 刻)切片连喂——标准帧 0.5s=两口恰
       10 刻, 长帧多口, 整刻零漂零丢 */
    for (let cfT = 0; cfT < dt; cfT += 0.4) {
      advCampfires.tick(Math.min(dt - cfT, 0.4));
    }
    advCampfireFx.tick(dt); /* 篝火特效粒子推进(T-C9: 发射节拍/过渡尾巴/预算重排, 零玩法) */
    for (const cfE of advCampfires.map.values()) {
      advCampfireFx.setLeft(cfE.x, cfE.y, cfE.z, cfE.left); /* 渐弱窗喂缝(§5.8: 剩余刻驱动火苗降档, 气柱烟不衰减) */
    }
    advFlameTick(dt); /* F2 炉口火焰: 差异增删 + 脉动(原烧炼节律尾钩, T4 起独立挂 update) */
    advFuseTick(dt); /* TNT 引信倒计时到点起爆(T13, 先于怪物 AI——当帧爆炸位置不漂移) */
    advTntTapTick(dt); /* TNT 短按/按住判定(D3): 转蓄力需先于 advMineTick 同帧生效 */
    advSleepTick(dt); /* 床·睡觉转场推进(昼夜 D6): 遮罩直驱+唤醒沿跳拨盘时刻/设床边出生点 */
    advVeilTick(dt); /* 地图门渐晕转场推进(T7): 淡入→满格切图→淡出(先于传送触发: 发令帧从零起淡) */
    advStoneEggT = Math.max(0, advStoneEggT - dt); /* 石阵灯坛点击节流递减(彩蛋段) */
    advPortalTick(dt); /* 传送触发(§3.3/T7): 冷却递减 + 门面判定 → 地图门站桩/nether 切界分流(巢穴洞口紫门在此认领) */
    advTempleTrapTick(); /* 神殿可疑地板踩塌(审查修复 P1): 站上 2×2 砂岩地板即塌入宝箱室 */
    advMineTick(dt); /* 挖掘蓄力: 进度环+挥动循环+到点破坏(T12) */
    advMelee.tick(dt); /* 挥击冷却递减(kit 自持, T14 口径不变) */
    advHurt.tick(dt); /* 受击语音节流递减(T14) */
    /* 流体环境伤害(liquid D9): 引擎计息到点的事件在此结算 HP(探险有 HP 账本);
       下界不门禁——岩浆是下界唯一危险(D2) */
    if (worldEvents.drownTick) {
      worldEvents.drownTick = false;
      advEnvHurt(FLUID.drownDps, '呛水啦，快抬头换气！');
    }
    if (worldEvents.lavaTick) {
      worldEvents.lavaTick = false;
      advEnvHurt(FLUID.lavaDps, '好烫！快离开岩浆！');
    }
    /* 篝火烫伤(篝火 T-C4, campfire-spec §3.6/§3.9): 引擎计息到点的事件在此
       结算 HP——环境伤 advEnvHurt 原值直扣不经甲(与摔落/岩浆同通道, D8),
       mute=零 TTS 路径(ADR 0014 零新增播报, 受击观感三件照走既有 hurt 通道);
       血尽走 advPlayerDied 现有零惩罚死亡流程(不开第二套血尽语义) */
    if (worldEvents.fireTick) {
      worldEvents.fireTick = false;
      advEnvHurt(CAMPFIRE.burnHp, null, {mute: true});
    }
    advMobFireTick(dt); /* 怪物同规则(R2-2): 每帧脚格采样计息, 与玩家同节拍同伤害 */
    /* 无翼摔落伤害(T-G05, ADR 0014 对零惩罚哲学的显式例外): 消费引擎 land
       事件(触地跃迁沿, 与流体环境伤同位先例) → 伤害=max(0, floor(landFall)
       −GLIDE.safeFall)×GLIDE.fallHp 经 advEnvHurt 原值直扣(环境伤漏斗, 血尽
       走 advPlayerDied 现有死亡流程) · landGliding=true 滑翔触地零伤害 ·
       零 TTS(ADR 0014 明文: 不配安抚/预警, advEnvHurt mute 路径, 受击观感
       与战斗同源) · advLandImmuneNext=传送免疫吞首个事件(advTeleport 置旗,
       fallPeakY 残留峰值的幻影防护) · 无伤事件只消费不结算(消费即清契约) */
    if (worldEvents.land) {
      const advFall = worldEvents.landFall; /* 读数先取: 三字段置位同帧, 消费即还原 */
      const advGlideLand = worldEvents.landGliding;
      worldEvents.land = false;
      if (advLandImmuneNext) {
        advLandImmuneNext = false; /* 免疫只吞传送后首个事件: 此后真实摔落照常结算 */
      } else if (!advGlideLand) {
        const advDmg = Math.max(0, Math.floor(advFall) - GLIDE.safeFall) * GLIDE.fallHp;
        if (advDmg > 0) advEnvHurt(advDmg, null, {mute: true});
      }
    }
    advEatTick(dt); /* 进食长按状态机(T-H04, spec §3.6): 按住推进/取消源巡检/完成结算——
        与饥饿 tick 同拍零墙钟(暂停不喂即冻结); 体验馆 delegation 同路(饱腹豁免在结算 opts) */
    if (advEatFill) advEatFill.style.width = Math.round(advEatFraction() * 100) + '%'; /* 进度条喂点(D9
        终审 B-2): advEatTick 之后同帧读数——完成/取消已在 tick 内收口, 读数即净态;
        未在吃 fraction=0 照刷(T-H05 喂点口径), width=round(fraction×100)% */
    if (advEatBar) advEatBar.classList.toggle('hidden', !advEating); /* 进度条可见性同帧维护(D9):
        仅进食中可见——未吃/取消/完成全归隐, 与宽度读数同帧一致 */
    advHungerTick(dt); /* 饥饿 tick(T-H03, spec §5.4): 环境伤事件结算段之后(饿伤扣血
        与环境伤同拍同观感通道)、advBubbles HUD 喂点之前; 维度不门禁(spec §3.8);
        暂停不喂 dt 即冻结(spec §9-5) */
    if (advBubbles) advBubbles.update(playerAirS / FLUID.airMaxS); /* 溺气泡条(liquid D10) */
    if (advArmorBar) advArmorBar.update(advWorn); /* 装备条(kit 签名节流——非 worn 变更帧零重画) */
    if (advHeartsBar) advHeartsBar.update(advGetPEnt().hp, ADV.player.maxHp); /* 心条(T-H05b, hpCeil 签名——
        同档帧零 DOM 写): 实体账喂点(HP 双账本同写惯例, 只喂 ADV.player.hp 读不到受击) */
    if (advHungerBar) advHungerBar.update(ADV.player.hunger, ADV.player.sat); /* 饥饿条(T-H05, 签名节流——同档帧零 DOM 写) */
    if (advDim === 'overworld') {/* 维度门禁(§3.3 泛化, T6 + den-nest §3.2): 人在下界/副本时
        停掉主世界专属子系统——树苗计时若在别界跑, 树会长在「当前世界」且足迹记账进
        别界桶(串档事故); 巢穴节律/夜怪刷怪/牧场 AI 是主世界怪的系统(池随当前地图行);
        灯笼耗秒是主世界夜晚机制(别界恒暗由天穹呈现, 不亮不耗)。切图不门禁(各图都有
        树苗/巢穴/夜晚, 计时账随 advSceneLeave 清空防跨图坐标串档)。任务/背包提醒照旧 */
      advSapTick(dt); /* 树苗 20s 计时到期长树(T12; 占位预检拒绝式) */
      advWheatTick(dt); /* 麦 20s/阶段生长推进(farm-and-recipe D3) */
      if (advFarmHintT > 0) advFarmHintT -= dt; /* 农田引导话术节流递减 */
      advTreeRegenTick(dt); /* 凋零树位恢复计时到期长回(生态恢复 A 通道) */
      advHerdTick(dt); /* F4 牧场动物: 恐惧游荡/闲逛(与战斗 AI 互斥的两条驱动) */
      advBreedTick(dt); /* 自动繁育: 同种成年邻近配对产崽(生态恢复 B 通道, 拍板①) */
      advNestTick(dt); /* 巢穴节律: 全清 60s 再刷(每巢独立计时) */
      advNightTick(dt); /* 夜怪节拍 + 入夜/黎明跨沿(昼夜 D5: 环带刷怪/配额/温和清场/播报) */
      advLanternTick(dt); /* 灯笼政策(昼夜 D7): 天黑手持才亮才耗, 持满 1 秒扣耐久 */
    }
    if (advDim === 'den') advDenTick(dt); /* 副本刷怪补员(den-nest §3.2: 祭坛环带+光照门+配额) */
    if (advDim !== 'nether') {
      advMobAI(dt); /* 战斗 AI: 主世界巢穴怪+副本怪共用一套(下界无怪不跑;
          副本怪家锚 __nightHome=祭坛; 副本维度走退化档(advTierNow 维度门),
          索敌/收队半径恒现网常量, 环带读数只在 overworld 生效, T-FOR-03 F1) */
      advGolemTick(dt); /* 友方傀儡三态机(mob-crafting D5): 巡逻/索敌/归位——
          与战斗 AI 互斥的两条驱动(advHerdTick 同款拆轨), 无傀儡零开销 */
    }
    Mobs.update(dt);
    Mobs.render();
    advArrows.update(dt); /* 骷髅箭矢弹道 */
    advSnowballs.update(dt); /* 雪球弹道(T9 双实例并喂) */
    advBolts.update(dt); /* 玩家弓箭弹道(弓物品化, 三实例并喂) */
    Drops.update(dt, {x: pos.x, y: pos.y + PLAYER.height * 0.62, z: pos.z}); /* 真空拾取(挖掘/击杀两链共用, 玩家胸口点) */
    Drops.render();
    advPickupTick(dt); /* 收集播报合并窗 */
    advHpBar.update(advGetPEnt().hp, ADV.player.maxHp, pos.x, pos.y + 2.2, pos.z); /* 头顶血条 */
  },

  onMouse(button, hit) {/* 左键并线(T12×T13×T14): TNT 短按点燃/按住挖走(D3)/熔炉走近点击开面板(T13, 准星块
    精确命中故在最前)/箱子走近点击开面板(引导链 v2, 站点缓存外故按点击块直算距离), 准星锥内有
    活怪→挥击(T14, 持弓=空手伤害 3 点——2026-10-28 Route A 拍板回归 MC 正典,
    射箭只在右键/触屏专用键), 否则吃/挖掘蓄力(T12); 右键放置; 床=点击开时钟拨盘
    (昼夜 D6 时钟改版, 判据与拨盘在 advTrySleep); 门=左键开关/右键拆(2026-11-04
    用户票「门拆不来了」, advTryDoor/advTryDoorRemove) */
    if (ADV.panelOpen || advFurnace.isOpen() || ADV.chestOpen || advSleep.on) return; /* 面板/睡觉黑屏遮罩兜底: 不挖不放不打 */
    if (button === 0) {
      const lookId = hit ? getBlock(hit.x, hit.y, hit.z) : 0;
      if (lookId === B_TNT) {/* TNT(D3): 短按=点燃(松手<0.25s 在 advTntTapTick 判定),
        按住=蓄力挖走回收 — mousedown 只记账不点燃, 与现状点击点燃逐点一致 */
        advTntTap = {x: hit.x, y: hit.y, z: hit.z, held: 0};
        return;
      }
      if (advUseStation(hit, lookId)) return; /* 熔炉/箱子: 走近开面板(见下) */
      if (advTrySleep(hit, lookId)) return; /* 床: 点击睡觉(昼夜 D6, 使用先于打/挖) */
      if (advTryDoor(hit, lookId)) return; /* 门: 左键开关(⛏️键空手同路, 设计稿 §4.2; 右键拆=advTryDoorRemove) */
      /* 滑翔中动作暂停(T-G04, R1-18): 挖/攻/吃/放四类无效(不触发不消耗无残留),
         禁列以四项为准——门/站定交互/穿戴不在禁列照常, 拦在各自落点不整链一刀切
         (引擎残留窗口误拦穿翼的实证教训) */
      if (!advGlideOn() && advMelee.aim(advGetPEnt())) {/* 锥内有活怪: 本击归战斗(冷却中也占住, 不落挖;
        持弓=空手 3 点——2026-10-28 Route A 回归 MC 正典, 射箭走右键/触屏专用键) */
        advEatCancel(); /* 主动攻击重置进食(PO 裁定, Controls 正典; 受伤不打断) */
        advMelee.swing(advGetPEnt());
        return;
      }
      if (!advGlideOn() && advTryEat()) return; /* 手持食物: 按下起步长按进食(T-H04 状态机),
        不进挖掘蓄力(滑翔中吃无效) */
      if (hit && !advGlideOn() && !advTownAimBlocked()) advMine.down = true; /* 准星指住方块: 蓄力开始(推进在 update;
         滑翔中不落(T-G04); PO 案④: 视线段穿镇傀儡盒=镇民命中豁免不起蓄力(与 advMineTick 喂点熄火同判据)) */
    } else if (button === 2) {
      /* 轻点/右键 = 使用优先(MC 正典: 交互先于放置): 熔炉/箱子走近开面板 →
         手持食物吃 → 手持雪球掷出(T9) → 使用动作物品放箭(弓, 注册表驱动) → 放置。TNT 点燃不走轻点(用户拍板 2026-10-24 防误触):
         ⛏️ 键短按点燃/按住挖走(onMouse(0) 的 advTntTap 二分) */
      const lookId = hit ? getBlock(hit.x, hit.y, hit.z) : 0;
      if (advUseStation(hit, lookId)) return;
      if (advTrySleep(hit, lookId)) return; /* 床: 点击睡觉(昼夜 D6 §7.2, 使用先于吃/放) */
      if (advTryDoorRemove(hit, lookId)) return; /* 门: 右键拆除(触屏轻点同路, 2026-11-04 用户票; 开关走左键) */
      if (!advGlideOn() && advTryEat()) return; /* 手持食物: 按下起步长按进食(T-H04), 滑翔中吃无效(R1-18 四项禁列) */
      if (advTryThrowSnowball()) return; /* 手持雪球: 掷出(T9, 使用档在吃与放置之间) */
      if (advTryUseHeld()) return; /* 手持使用动作物品(弓/种子/骨粉): 注册表驱动使用(farm-and-recipe D3
        +弓 Route A), 恒算使用 attempt 不落放置——MC 正典弓走使用键 */
      if (advTryHoe()) return; /* 空手锄地(D7 两步正典): 指可垦块才命中, 否则回落放置(空手 noop) */
      if (advPlaceKit.tryCampfireRelight(hit)) return; /* 篝火重燃(T-C3, spec §3.4 使用先于放置):
        熄灭态命中=true 吞点击(id 互换+记账+mesh+onCampfireRelit 挂账话术), 空手可点零扣件;
        燃烧态/非篝火=false 落放置链照常 */
      if (!advGlideOn()) advTryPlace(hit); /* 放置在滑翔中无效(R1-18 四项禁列), 落地即恢复 */
    }
  },

  onKey(code) {
    if (code === 'Tab') {
      if (advSleepClock.on) {/* 拨盘开着先收拨盘(body 级遮罩不叠层) */
        advSleepClockClose();
        return;
      }
      if (ADV.chestOpen) {/* 箱子开着先收箱子(body 级遮罩不叠层) */
        advChestClose();
        return;
      }
      if (advFurnace.isOpen()) {/* 熔炉开着先收熔炉(两块 body 级遮罩不叠层) */
        advFurnace.close();
        return;
      }
      advPanelToggle(); /* 🎒/Tab 开关背包+配方书 */
    }
    if (code === 'KeyQ') advQuestReminder(); /* 📖 任务提醒(2026-11-07 用户票): Q=Quest, 播当前任务+进度 */
    if (code === 'KeyH') advGoHome(); /* 🏠 回小屋(受困逃生口, 桌面键) */
  },

  onVoidFall() {/* 坠出世界: 与死亡同一零惩罚出口(T14 的致命一击走 advPlayerDied) */
    advPlayerDied();
  },

  onMenu() {/* 解锁回调(Esc/✕开面板期的 exitPointerLock 都会到这): 面板开着 =
      放鼠标不是回菜单 — 收掉 onLockChanged 弹起的 overlay 即可(修: 曾在此
      强收面板+翻出发页, 表现为「关背包弹出发菜单」); 面板全关时才是真回菜单 */
    if (ADV.panelOpen || advFurnace.isOpen() || ADV.chestOpen) {
      overlay.style.display = 'none'; return;
    }
    showPage('adventure');
  },

  hud: advHudLines, /* HUD 行构造(下界态分支在内; 具名提出供挂点触达) */

  touch: advTouchList(), /* 触屏条初表(空手=⛏️主键+🪓锄地键+rare 🎒🏠, farm-and-recipe D3;
    装载期求值一次, init 读档后 advSyncHotbar→advTouchMainSync 按实际手态重声明); 手持
    特殊物品时 advTouchMainSync 边沿重声明为 advTouchList()(基表 + 使用动作键) */
  /* 触屏长按连挖(input.js 手势路由): 复用桌面按住标志 — 蓄力链自动连挖/触屏松手即停 */
  onHold(active) {
    advMouseHeld = active;
  },
});

/* T12~T15 的接线挂点(内部接口, 不进模式公共行为; 2026-10 评审候选 5 收敛为 20 键测试面,
    下界相位装配追加 5 键、冒险地图 T6 追加 advSetMap、T5 圈层高度场与审查修复
    advSlimeWaterOk 再追加、时钟改版追加 advSleepClock/advSleepClockConfirm、
    装备 T9 追加 advTryWearSlot、怪物合成 T2 追加 advPumpkinRegen/advPumpkinRegenTick、
    生态恢复 C 通道 E-10 追加 advOreRegen/advOreRegenTick(矿位账缝)、
    T5/T6 追加 advGolemsAll/advGolemTick/advTryRepairGolem/advSweepNightMobs、
    T-SEAM-04 追加 advTownState(壳层镇内交互机只读快照, ADR-0011 决策 6a)、
    T-NPC-12 追加 advTownAnchorTick(锚点动态化消费机直调缝, 到站重发)——
    现 41 键(键计数以本清单为准); 键清单即 interface——
    adventure-core 常量表与纯函数经 core 直调不再转发):
    · 状态账本: ADV · advMine(蓄力) · advSaplings(树苗计时) · advSleep(睡觉转场)
      · advSleepClock(时钟拨盘态) · advNetherState(下界相位·地图态只读快照: dim/map/portalCd/exitSpot)
      · advTownState(镇内交互机只读快照)
      · advTownAnchorTick(锚点动态化消费机, T-NPC-12 到站重发直调缝)
      · advPumpkinRegen(南瓜采集账访问器, mob-crafting T2 测试播种缝) · advPumpkinRegenTick(回填直调)
      · advOreRegen(矿位开采账访问器, 生态恢复 C 通道 T-FOR-11 E-10 测试播种缝) · advOreRegenTick(矿位回填直调)
      · advGolemsAll(golems 桶访问器, T6 断言缝) · advGolemTick(AI 直调, 清场测试用)
      · advTryRepairGolem(修理直调, 行为面同触屏键) · advSweepNightMobs(清场直调, 免疫测试缝)
    · 存档面: advJournal(世界档记账 seam) · getSaveView(四份存档只读快照)
    · 布置缝: advGetInv · advGetPEnt · advFurnace(熔炉站点直达: map/state/at/open/
      close/isOpen/autoFill/manualPut/slotClick/drop) · advFlameCount
    · 下界相位·切图: advSetDim(切界唯一入口) · advSetMap(切图唯一入口, T7 触发器
      接此) · advSceneEdits(按图分桶账本) · advNetherState
    · 交互链入口: advBreakBlock · advOnCraft · advInvMove · advChest{Deposit,Withdraw,Expand}
      · advPanelClose(幂等守卫回归锚点) · advMineHardText(挖不动话术判据)
      · advSleepClockConfirm(拨盘「睡觉」确认, 测试与触屏共用行为面)
      · advHitPlayer/advEnvHurt(战斗受击漏斗与环境对照, 装备 T6 测试挂点)
      · advTryWearSlot(指定槽穿上意图, 装备 T9 装备页一键穿上行为面)
    · 查询 seam: advStationOk · advNightRead · advQuestPaint(重画并返回任务卡) · advHudLines(HUD 行)
    已删键的行为面等价物: advPlayerDied→onVoidFall · advGoHome→onKey('KeyH') ·
    advChestOpenPanel/advChestClose→点击与 onKey('Tab') · advExplode→TNT 引信行为链 ·
    advGetTntTap/advMouseHeldOn/Off→onHold+advMine.down · advMainPlaceable→holdAct ·
    advOnKill/advWearHeld→挥击行为链 · advMarkEdit→advJournal.mark(非站点格) ·
    advPlacePortal→onMouse(2) 手持 nether_portal */
function advSaveView() {/* 四份存档的可断言快照(只读缝): 与 journal payload 同构的 world 键
    (按图分桶/当前图键/维度感知 pos) + 任务档 + 大宝箱账户 + 背包 serialize; 槽/清单为浅拷贝,
    调用方改不动壳内状态 */
  return {
    world: {edits: advSceneEditsEncode(advSceneEdits),
      map: advMap,
      pos: advDim !== 'overworld' ? null : {x: pos.x, y: pos.y, z: pos.z, yaw}, /* 维度不进档(与 journal payload 同判据) */
      hp: ADV.player.hp, furnaces: advFurnaceClean(advFurnaces), livestock: advLivestockAll, dayTime,
      pumpkinRegen: Object.assign({}, advPumpkinRegen) /* 南瓜采集账浅拷贝透出(mob-crafting T2 测试缝) */,
      golems: advGolemsAll, /* golems 桶透出(D6, livestock 同款引用) */
      den: advDenDaily, /* 每日副本态透出(D20 测试缝, 与 payload 同源) */
      denMobs: advDenMobsSave, /* 副本活怪快照透出(D23 测试缝) */
      denPos: advDenPosSave}, /* 副本落点快照透出(D23 测试缝) */
    quest: {step: ADV.quest.step, counts: ADV.quest.counts, title: ADV.quest.title,
      firstNight: ADV.quest.firstNight},
    chest: {size: advChest.size, slots: advChest.slots.slice()},
    inv: serialize(advInv),
    armor: advWorn, /* 穿戴档透出(装备 T5: worn 归一形状, 与 journal payload 同源) */
  };
}
AdventureMode.adv = {ADV, advJournal, getSaveView: advSaveView,
  advPumpkinRegen: () => advPumpkinRegen, advPumpkinRegenTick,
  advOreRegen: () => advOreRegen, advOreRegenTick, /* 生态恢复 C 通道测试缝(T-FOR-11 E-10: 矿位账引用透出+回填直调, advPumpkinRegen 同款先例) */
  advGolemsAll: () => advGolemsAll, advGolemTick, advTryRepairGolem, /* mob-crafting T5/T6 测试缝 */
  advSweepNightMobs, /* 黎明/床跳夜清场直调(清场免疫测试缝: 傀儡无 __nightMob 天然跳过) */
  advGetInv: () => advInv, advGetPEnt, advMine, advSaplings, advSleep, advSleepClock,
  advSleepClockConfirm,
  heightAt: advHeightAt, /* T5 圈层高度场(建场件与测试共用的唯一高度权威) */
  advFurnace, advFlameCount: () => advFlames.size,
  advCampfires, /* 篝火账 kit 实例(T-C1 测试缝: 台账 Map/放置/燃尽链直断言, advFurnace 同款) */
  advCampfireFx, /* 篝火特效管理器(T-C9 测试缝: 句柄/发射器快照直断言, advCampfires 同款) */
  advBreakBlock, advOnCraft, advInvMove, advDropSlot, advTryExpandBag, advReclaimThrown,
  advOnEatVisual, advEatFraction, /* T-H04: 视觉事件缝(T-H05 pop 消费) + 进度最小读数(0..1, T-H05b) */
  advChestDeposit, advChestWithdraw, advChestExpand, advPanelClose,
  advStationOk, advNightRead, advQuestPaint, advSlimeWaterOk,
  advSetDim, advSetMap, advSceneEdits,
  advDenState: () => advDenDaily, /* 每日副本态(D20 测试挂点: 活绑定读/注入尸账) */
  advTntFuses: () => advFuses, /* TNT 引信清单只读快照(重力随迁测试挂点,
      2026-12 用户票——引信坐标随级联移动的断言面, advDenState 活绑定读先例) */
  advDenTodaySet: (v) => {
    advDenTodayOverride = v; /* 日键覆写(每日刷新用例模拟跨天) */
  },
  advSessionLedger: () => ({woolPrevT: advWoolPrevT, woolDayN: advWoolDayN,
    farmHintT: advFarmHintT, breedT: advBreedT, smeltTtsT: advSmeltTtsT,
    stoneEggT: advStoneEggT}), /* 会话节流/跨沿账本只读快照(注册表复位用例断言面) */
  advSessionLedgerSet: (o) => {
    /* 同上写入缝(advDenTodaySet 先例): 污染账本验证注册表复位 */
    if ('woolPrevT' in o) advWoolPrevT = o.woolPrevT;
    if ('woolDayN' in o) advWoolDayN = o.woolDayN;
    if ('farmHintT' in o) advFarmHintT = o.farmHintT;
    if ('breedT' in o) advBreedT = o.breedT;
    if ('smeltTtsT' in o) advSmeltTtsT = o.smeltTtsT;
    if ('stoneEggT' in o) advStoneEggT = o.stoneEggT;
  },
  advNetherState: () => ({dim: advDim, map: advMap, portalCd: advPortalCd, exitSpot: advExitSpot}),
  advTownState: () => ({targets: advTownTargets, puppets: advTownPuppets,
    patrol: advTownPatrols}), /* 壳层镇内交互机+镇民傀儡+巡逻只读快照
      (恰三键 {targets,puppets,patrol}, T-SEAM-04 挂点先例扩形 T-NPC-10:
      targets=mkTownTargets 机器引用, 可调 focus/found/reset/snapshot 四方
      法+引用比较验换代; puppets=纯标量 {id,look,x,y,z,yaw} 行的只读账,
      离镇回空, 禁含引擎对象; patrol=T-NPC-13 巡逻账 {id,anchorId,root,
      bones,state} 行——root/bones 含骨柄=非纯标量, advTownIdleState()
      .parts 同口径, 仅多航点锚入账, 离镇回空; ADR-0011 决策 6a) */
  advTownAnchorTick, /* 锚点动态化消费机(T-NPC-12: 逐锚取数比对 prev 账本,
      到站跳变且聚焦时重发 targetFocus 同形状事件; 注入式验收缝,
      legById/policy 参数化) */
  advTownNpcIdleTick, /* 案卷③ 待机微动画消费机(逐傀儡 pose(t+错峰)→
      apply 骨骼旋转+根浮, humanoid 头转 headTarget/headStep; dt 注入
      确定性, 空账自愈+维度门) */
  advTownPatrolTick, /* T-NPC-13 巡逻推进者消费机(逐巡逻行 step 写赢+
      产 legById「HUD 下一站」映射, update 链喂锚点消费机供数) */
  advTownPatrolApply, /* T-NPC-13 位姿/走摆施加机(恒写 root.x/z/yaw+
      快照同步[快照=实位], 仅 moving 帧写四肢, 停驻帧让位 idle——通道分账) */
  advTownIdleState: () => ({t: advTownIdleT, parts: advTownIdleParts}), /* 案卷③
      待机账只读缝(恰二键 {t,parts}): t=注入 dt 累计相位(秒), parts=骨柄
      引用账(含 THREE 骨柄非纯标量快照口径, 与 advTownPuppets 纯标量账
      对照), 注入式验收缝(T-NPC-12 先例): 假骨行注入直测消费机, 生产由
      advTownPuppetsPlace 建/advTownPuppetsLeave 清 */
  advMineHardText, advHudLines,
  advEdgeTntProtected, advTownPlaceGuardAt, /* U4 镇域三缝挂点(T2b: TNT 同守
      +镇侧放置守卫, 测试挂点纪律——红面三缝行为测试触达面, ADR-0018) */
  advWornState: () => advWorn, /* 穿戴档只读快照(装备 T5 测试挂点; 形状=mkWorn 归一形) */
  advHitPlayer, advEnvHurt, /* 战斗受击两缝(装备 T6 测试挂点: 漏斗行为面/D8 环境对照) */
  advWornTakeOff, /* 装备条点槽的同一条脱下编排(模式层回包, 装备 T5) */
  advApplyMapRow, advSeedMapMobs, advSpawnNest, advNestTick, /* T-FOR-05 巢位接线
      行为缝(N1 挂点: 行换装/播种/首刷/节拍直调面; swapRows 注入行视图用) */
  advNestTierAt: (i) => advNestTierAt(i), /* 巢锚档读数缝(N13 同引用断言面; 括号形
      =转发防陈旧, advDenState 同辙) */
  advTryWearSlot: (i) => advTryWear(i)}; /* 指定槽穿上(装备 T9: 装备页点格
    一键穿上, 与 wear 使用档同链——免选中, 行为测试面) */

if (typeof module !== 'undefined' && module.exports) module.exports = AdventureMode;
