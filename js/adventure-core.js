'use strict';
/* ============================================================
   探险核心 (AdventureCore) — 应用层·纯核心
   ------------------------------------------------------------
   探险模式的政策与地形核心(js/modes/adventure.js 的纯函数段剥出,
   先例: world→mesh-core / tank→tank-core / mobs→mob-core): 零 THREE
   零 DOM——地形段经 setBlockRaw/getBlock 写读体素模型, 政策段经
   items/craft/inventory/drops 的纯接口取数, 全局名一律调用期解析,
   加载零副作用(仅常量与函数声明)。壳(mkMode 装配/THREE/DOM/话术/
   生命周期)留在 js/modes/adventure.js, 在本文件之后加载并经共享
   词法环境消费。
   interface: 地图常量表(ADV_GROUND/HUT/SPAWN/LAKE/PITS/CAVE/NESTS/
     ORES/TREES + T5 圈层高度场 ADV_RING/ADV_FLATS/advHeightAt 与核心圈
     建场件 ADV_GATE_PLAZA/ADV_FARM/ADV_PEN/ADV_PATH + 2026-10-27 扩容
     主题五件 ADV_PINE/ADV_TOWER/ADV_STONES/ADV_MEADOW/ADV_POND) · 地形生成
     advBuildWorld 一族(树落位清单 advTreeSpots 与 F4 牧场共用; 花丛/草丛
     随高度场贴地; 松林/花田/南池/望塔/石阵建场件同族) · 政策纯函数
     advDeathPlan/advNestCount/advNestStep/advNestCountAt/advNestStepAt/advSwingDmg/advMobDmg/
     advDeathDrops/advPickupText/advMineStep/advPlaceCheck/
     advSapDue/advNearStation(losOk 视线缝可选)/advLosBlocked(站点隔墙段采样)/advFurnaceValid/
     advFurnaceClean(F1 每炉独立+持久化的存档防错与清扫; 进度钳制界读
     craft-core 的 SMELT_T)/advTntRoll/
     advTntDmg/advWearWarn/advBagFullStep/advBreakToolText · 篝火 T-C1/C3
     纯件 advCampfiresStep/advCampfiresClean(刻账/档账)·
     advCampfiresDecode(档键解码, T-C5)/advCampfiresReconcile(重放对账
     三清单, T-C5)·
     advCampfireQuenchHit(浇熄几何, read 注入)/advCampfireRelightHint(重燃
     话术常量, name 引用熄灭态方块名) · 篝火 T-C4 advCampfireBurnHit(燃烧
      判据)/advCampfireBurnStep(节拍步进) · 昼夜 D5 夜怪
      政策 ADV_NIGHT/advNightCanSpawn/advNightStep(缺省池薄壳, 签名冻结)/
      advDawnSweep · home 地图行缺省 ADV_HOME_ROW(巢穴池/夜怪池的
      行缺省权威, 冒险地图 T2——壳与 T4 注册表各行经它换池, 常量本体不动) · F4 牧场
     advLivestockPlan(确定性散布清单)/advHerdStep(恐惧游荡决策) · 床·睡觉
     政策(昼夜 D6 §7.2) advSleepCheck(两条件)/advSleepStep(转场时间账) 与
     常量 ADV_BED_MOB_R/ADV_SLEEP_* · 灯笼耗秒政策(昼夜 D7 §8.2)
     ADV_LANTERN/advLanternStep(天黑才亮才耗三前置+持满 1 秒节拍) · 任务表
     ADV_QUESTS/ADV_MINE_TALLY · 大宝箱政策 ADV_CHEST_START/ADV_CHEST_SLOTS/
     ADV_CHEST_PER/ADV_CHEST_TIERS/advChestNext/advChestCapacity(两轨容量:
     阶梯基础+每箱加格, ADR 0007)/advCountChestEdits(世界账本现算箱子数)/
     advChestPut/advChestTake(整摞出箱, 与 Put 镜像) · 节律常量 ADV_* ·
     政策下沉包(评审候选 5, 2026-10 自壳迁入;
     世界读/随机/动作全经注入 seam): advHomeReady/ADV_HOME_CD(回家冷却
     判据) · advBedSpot(床边出生位选址, 方块读注入) · ADV_TNT_TAP_T/
     advTntTapStep(TNT 短按/按住二分纯步进) · advCascadeLedger(级联清单→
     edits 账本的记账编排, 编辑动作经 sink 注入——存档红线件) · advGrowMark
     (树苗长成足迹记账, y..y+7/±2 界限——重进幂等关键) · advExplodeCells
     (TNT 半径遍历编排)/advTntWave(波及怪物清单, 线性衰减) ·
     ADV_HERD_AMBLE_WALK_P/advAmbleStep(闲逛吃草节拍, 随机注入) ·
     ADV_HERD_PAD/advHerdClamp(栏内钳制——出栏防线, 踏石爬行路线兜底) ·
     生态恢复(docs/eco-recovery-design.md, ADR 0006): advTreeSpotOpen(树位占位
     预检, 拒绝式生长)/advTreeRegenSpots(凋零树位派生)/ADV_TREE_REGROW_* ·
     advOreSpots/advOreSpotsReset(矿位白名单, advTryOre 建场期记录)/advIsOre/
     advOreKey/advOreParseKey/advOreDue/advOreRefillPlan(矿位跨天回填纯段) ·
     advBreedPairOk(繁育配对判据)/advBabyAdult(幼崽成年判)/advLivestockNormBucket
     (牧场桶四代档形归一, v3 增剪毛账 sheared)/advShearedNorm(剪毛账归一)/
     advBreedHerdOf/ADV_BREED 族/ADV_BABY 族 ·
     石阵夜晚彩蛋(2026-10-27): ADV_STONE_EGG_CD/ADV_STONE_HINT_CD/
     ADV_STONE_EGG_GIFT/advStoneAltarHit(灯坛命中)/advStoneEggPick(昼夜
     分支裁决——观感归壳) ·
      传送门段(远征回程门/下界门/玩家自放门三家共用, docs/nether-merge-design.md §3.2):
      ADV_PORTAL 常量 · advPortalFrame(整座门, set 注入; 经典下界建材四参
      ——look 主题换装随〔世界边界·T9〕home 门阵退役删除) ·
      advInPortal(内口判定, read 注入) · advPortalSiteOk(放置校验,
      read 注入) · advPortalExit(传送出口, 来向退 2.5 格+yaw 反向) ·
      黑巢主巢 ADV_NESTS[3](den 旗标行)/ADV_DEN_NEST_DOOR(洞口涌出锚点)
      ——维度专属段(ADV_NETHER/advNetherBuild/ADV_ERUPT/advEruptStep/
      ADV_DEN/advDenBuild/副本刷怪四件套/advMusicMood)已迁
      js/adventure-dims-core.js(2026-10-30, docs/dimension-registry-design.md) ·
      四方向过渡带(〔边界转正·T7〕2026-11-06 定稿收编, 源出 T2~T5 spec 走查
      定稿, docs/world-edge-design/*-spec.md): ADV_EDGE_SKY 天/雾锚点表·
      advEdgeSkyAt(按玩家到边距离的分段 lerp+主导边混合, 纯函数)·
      ADV_EDGE_HOME_SKY(腹地快速旁路共享常量, P5①)·advBuildEdgeBands(带内
      地表确定性改写+屏障件+远景剪影, 正式建场件, home 图专属, advBuildWorld
      总装内建)·advEdgeNorthMountainH(北山体几何唯一权威, 保护判据与测试
      共用)·advEdgeBarriersHidden+advSetEdgeBarriersHidden(强制全开调试缝
      与唯一写入口——URL ?edgeUnlocked=1 走查参数驱动; 〔世界边界·T8〕降级:
      OR 垫在进度派生之下)·advEdgeUnlockCounts+advSetEdgeUnlockCounts(解锁
      进度账唯一写入口, 壳 init 注入 quest counts 引用不复制)·
      advEdgeOpenDir(单一开放判据: east 短路恒开放[T-SEAM-02] OR 强制缝 OR
      解锁派生——屏障建场早退/保护门控/西带地表分支/西带雾表四方共吃)·
      advEdgeTransitDirAt(越线传送触发线纯几何, east=主径带式 z74~75)·
      advEdgeHintAt(锁定向屏障近前引导区, 解锁态静默, east 恒 null)·
      ADV_EDGE_SKY_WEST_OPEN(西带解锁态雾减半表,
      advEdgeSkyAt 换表)·advEdgeProtectedAt/advEdgeProtectedDir/advEdgeProtectedZone(边界保护
      政策纯函数, T7 转正新增: T6 修订 v2 不可挖判据/三向足迹列禁放判据
      ——三向随 advEdgeOpenDir 逐向门控, 东向镇界件恒保护(中段矮墙+门框柱+远段栅栏, v2 §4.1 分段形制)·门口开间 z74/75 让位(T-SEAM-02);
      W1-02 增方向词版 advEdgeProtectedDir=判据权威, At=同源薄壳)·
      advContentOffset/ADV_O(内容偏移 o 单一权威, 外扩·居中派生; W1c-02a
      装载序前置到地图常量段——坐标表先消费)+
      advShift/advShiftAll/advContentRand(W1c-02a: 坐标表装载期平移派生器
      ——逐字段显式点名 x/z, 字面量表原位不改名; 核区建场件坐标散列
      内容坐标化——减 o 还原内容坐标再掷, 160² 恒等)+
      advInCore(W1c-02b: 内容核格纯几何判据——[32,128)×[24,128),
      advTreeSpots 候选域分治消费; W1c-03 advNewlandBand 同域)+
      ADV_NEWLAND/advNewlandBand/advNewlandRim(W1c-03: 分带参数槽集中一处带
      默认值——W1-3 定稿回填落定, W4-03 增屏障三新槽 rimPass/rimEnd/rimFoot,
      消费点一律引槽不抄数; 新区分带纯几何判据 core/near/far, 调用方先用带
      矩形排除)·advNewlandRim 最外地形屏障山脊形(W4-03 屏障完整形态: 垭口
      沿边升坡+端头收坡, 仍逐格纯函数, 中段纯剖面不变, core 与带内恒零)·
      advNewlandFoot 坡脚补平项(W4-03 表 RIM-F R4: 建场期惰性表兼高度缓存,
      rimFoot=0 降级开关恒零, advNewlandFootStats 只读观测面; advHeightAt
      加第三项)+ 新区橡树/草丛/花散布分支(新盐引槽: 树 7002/
      草丛 9401/花 9402·花色 9403; 核区与带内老路逐字节不变; 新区树逐格
      独立概率不进 advTreeSpots 清单)+
      树家族核区调用点传 org=ADV_O(advPlantTrees 的 tree/advBuildPineGrove
      的 pine)· mound 调用点传 v.org=ADV_O(advBuildNest)+
      〔世界森林重制·T-FOR-16〕ADV_GROVES 簇清单(内容坐标表, 不经
      advShiftAll, 红测钉与簇源细节见簇清单段注)+ADV_GROVE_KEEPOUT/
      ADV_K20_DEFERRED(S 稿 G.1/G.2 路界 keep-out 与 K-20 排除锚,
      内容单源)+advGroveSiteOk/advGroveDistToPolyline/advGroveDistToCols
      (逐锚判据)+advBuildGroves/advBuildGrove/advGroveGiant(簇建场,
      门=advOnlyProdTier 只在 480; advBuildPineGrove 同法确定性掷点;
      巨树几何与锚核算见簇建场段注)+advTreeBlocked 接簇域(生产档门;
      K-20 域不接 keep-out)+
      ADV_NEWLAND.tree.far 0.0004(主稿 §7.1 #16/E-3)+
      ADV_PATH_EAST/东向主路链接段(W1c-04: 东段行提成具名常量免下标引用,
      链接段行装载期 push 进 ADV_PATH——仅 ADV_O.x > 0 且在 ADV_EDGE_GEOM
      求值之后, 行值全由东段行与 east.rect.x1 派生无新字面量; 160² 不追加,
      x 109..131 × z 74..75 缺口逐值不变; 铺装/树禁区/畜群避让三消费者遍历
      ADV_PATH 零改动自动覆盖)+
      〔改造 D1〕ADV_FOREST(三层林相环带表: rings 五档/r3 方位树种/belt/belts 10 段/salt)·
      advForestRing/advForestDensity/advForestSpecies/advForestBeltAt(四个纯函数, 零世界读;
      开发档回落两档槽与橡树, 门=advOnlyProdTier)·ADV_GROVES 18 簇(part 'K' 两道门
      advGroveCorridorOk; quota 无 giant* 跳过巨树; 护沿门改环带+G-S3 id 豁免并列)·
      ADV_FLATS 表尾 16 圆 only480 带 base(D1 地形件 L1~L12)+advFlats 视图缓存·
      ADV_FOREST_KEEPOUT(保留区 K 空表起步)/advKeepoutHit(scope+layer 命中判据: 条目
      layer 'all' 缺省两层都拦, 'newland' 只拦新区散布——D2 §7.1 裁决)·
      advLandformSiteOk(地形件零影响判据, 施工自检用)+
      ADV_EDGE_BASE/advEdgeGeom/ADV_EDGE_GEOM(边缘几何权威: 160 基准表→
      世界坐标纯几何+装载期常量, 含 homeGates 门表派生缝供给端; W1c-05 增
      expedition 节→expeditionGates 远征三图回程门派生, 三图 gate 装载期
      消费——maps-core 排在本文件之后))+
      advEdgeFrame(带帧: 带建场 160 基准局部坐标 a=沿边内容坐标/r=深度行→
      世界坐标换算器, 散列吃局部坐标·POI 引用走世界坐标; 四向接线 W1-03 南/
      W1-04 东/W1-05 北/W1-06 西)+
      ADV_TOWN_GATE_OPEN_Z/ADV_TOWN_WALL_ZONE(W1-02 派生别名: 引用恒等
      ADV_EDGE_GEOM.east.openZ/wall, 门口开间/镇界矮墙同源不抄第二份)+
      advEdgeCornerFrame(W1-06 角区帧包: 深度轴两偏移 offX/offZ 一次算好,
      四角 post-pass 世界坐标换算, 不进逐格循环)+
      advBandHitAt(T-FOR-14: 四向带矩形命中薄判据——与 advTreeBlocked 首行
      同源, 几何唯一权威=ADV_EDGE_GEOM; 铁坑/山洞口 K 组带档门消费)
   依赖(均经全局名, 调用期解析): adventure-spawn-core.js 的 advSpawnPulse/
      advWeightedPick/advRingSpot(刷怪三件, 候选 2 归一——advNestStep 薄壳/
      advNightStepPool 组装消费, 加载序先于本文件) · config.js 的
      BLOCKS/B_* 常量/世界(门段政策消费 B_DOOR 系 id; 门段 interface: advIsDoor/
      advIsDoorLower/advDoorSiteOk/advDoorTogglePlan——身份旗标判据/放置校验/
      开关计划, docs/door-window-design.md §3; 床两格结构 interface:
      advBedSiteOk——放置校验, 两格床改版; 配对破坏计划已迁
      js/paired-block-core.js 配对方块行注册表, 2026-11-04 架构评审候选①)
     尺寸 · daylight-core 的 Daylight(昼夜 D5 夜怪判定与 D6 睡觉夜窗) ·
     voxel.js 的 getBlock/setBlockRaw/hashRand · scene-kit.js 的
     SceneKit · prefab-kit.js 的 PrefabKit(mound 行, 2026-11-12 P1 收编:
     home 巢穴丘几何) · shape-core 的 ShapeCore.mkPolicy(BLOCKS).topFlat
      (advTopFlatOf 域桥: thin 支承/门床落点顶面全高平坦判据, T-W6a C10——
      调用期惰性装配零装载副作用, 浏览器/vm 全局直读·Node 单测域读模块
      导出, 缺件域退化旧 solid 单判) · items-core 的 ITEMS/toolOf/stackMax/durOf ·
     inventory-core 的 add · craft-core 的 fuelUnits/smeltOf/SMELT_T ·
     drops.js 的 rollDrops/
     rollBlockDrop(加载序: 上述文件在 index.html 均先于本文件) ·
     adventure-maps-core.js 的 advEdgeDirUnlocked/ADV_EDGE_DIR_MAP(〔世界
     边界·T8〕解锁派生消费, 加载序后于本文件——共享 defer 词法调用期解析,
     index.html 顺序 spawn-core → 本文件 → maps-core → dims → modes)
   可测性: 零 THREE·零 DOM·有单测(test/adventure-core.test.js,
     vm 装真引擎件直测, 地形确定性对着真散布函数断言)
   ============================================================ */

/* ---------- 地图常量(随 NCX/NCZ 世界尺寸自适应; 2026-10-27 扩容 160×160:
   默认档(160 基准)逐字节不变, 非默认档由边缘几何权威与内容偏移派生
   (js/adventure-core.js ADV_EDGE_BASE→advEdgeGeom→ADV_EDGE_GEOM +
   advContentOffset)——扩容通道预留口径) ---------- */
const ADV_GROUND = 24; /* 草原表层 y: 下 4 层泥(y20~23), 再下石头到 y0(D5 压缩分层) */

/* ---------- 〔world-tuning·T-W1〕W1-01 内容偏移 o 单一权威(W1c-02a 装载序前置):
   外扩·居中, 新图边长 S=160·M ⇒ o=(S−160)/2; 160² ⇒ {0,0}。
   前移说明: 下方坐标表(ADV_HUT..ADV_PUMPKIN_SPOTS_XZ)装载期就要经 advShift
   消费 ADV_O, 故 o 权威先于坐标表求值; WORLD_W/WORLD_D 是 config.js 全局
   (装载序先于本文件, vm 装具经 globalThis 注入同理), 前移不改变求值前提;
   尺寸档是真源, o 永远是派生量不进存档(T-W3 约束 C1) ---------- */
function advContentOffset(W, D) {/* 内容偏移(格): 外扩·居中, 新图边长 S=160·M ⇒ o=(S−160)/2;
   160² ⇒ {0,0}; 单一权威: 全仓 WORLD_W−160/WORLD_D−160 只许此处一处(grep 验收) */
  return {x: (W - 160) / 2, z: (D - 160) / 2};
}
const ADV_O = advContentOffset(WORLD_W, WORLD_D); /* 装载期一次求值; 尺寸档是真源,
   o 永远是派生量不进存档(T-W3 约束 C1) */

/* W1c-02a 表平移与内容散列三件(挨着 o 权威, 蓝本 §4.5(a)(b)):
   advShift/advShiftAll = 坐标表装载期派生器——返回新对象/新数组, 只给点名的
   x/z 字段加 ADV_O(y 不动); **逐字段显式是硬要求**: 表里混着 r/size/y/salt/
   groundY/face/kinds 等非坐标数值, 绝不按「所有数字」扫, 嵌套结构逐层点名。
   advContentRand = 内容坐标散列(核区建场件专用): 减 o 还原内容坐标再掷,
   160²(o=0)逐值恒等; 贴边锚定的掷点(带与角)不适用——带等价由帧守着(T-W1) */
function advShift(obj, xFields, zFields) {
  const out = Object.assign({}, obj);
  for (const f of xFields) out[f] = obj[f] + ADV_O.x;
  for (const f of zFields) out[f] = obj[f] + ADV_O.z;
  return out;
}
function advShiftAll(list, xFields, zFields) {
  return list.map((obj) => advShift(obj, xFields, zFields));
}
function advContentRand(x, z, salt) {
  return SceneKit.rand(x - ADV_O.x, z - ADV_O.z, salt);
}
function advInCore(x, z) {/* 是否内容核格(纯几何, W1c-02b 蓝本 §4.5(b)(d)/§4.6): 内容坐标
   c = 世界 − ADV_O,c ∈ [32,128)×[24,128) = 160² 内容窗减四带足印的核域;
   160² 恒等核区, 非默认档把带足印像与新区格挡掉(advTreeSpots 分治消费;
   W1c-03 advNewlandBand 的 'core' 段与本判据同域) */
  const cx = x - ADV_O.x;
  const cz = z - ADV_O.z;
  return cx >= 32 && cx < 128 && cz >= 24 && cz < 128;
}

function advOnlyProdTier() {/* 生产默认档判据(纯几何, T-FOR-09): 仅生产默认
   档(480², o=(S−160)/2 ≥ 160)为真——only480 行为的消费判据(advFlats 过滤;
   R-G4: 非 480 档若生成 only480 压平圈, 320² 近圈被压出一串圆) */
  return ADV_O.x >= 160;
}
function advInKRect(x, z) {/* K 矩形判据(纯几何, T-FOR-09): 世界坐标入参判
   内容坐标 (x−ADV_O.x, z−ADV_O.z) ∈ [0,160)²(闭开区间 >=0 && <160)——
   K 分区新件落位域(K 矩形 = 160² 内容窗整体的世界像 [o, o+160)²) */
  const cx = x - ADV_O.x;
  const cz = z - ADV_O.z;
  return cx >= 0 && cx < 160 && cz >= 0 && cz < 160;
}
function advOnOpenLand(x0, z0, x1, z1) {/* 开阔地判据(纯几何, T-FOR-09): 闭
   区间矩形 [x0,x1]×[z0,z1] 全在世界内且不压 ADV_EDGE_GEOM 任何带足迹矩形
   (与四向 rect 无交格)——160² 带足迹恰包住核域外一切, 本判据与 advInCore
   补集等价(矩形族对偶断言); 480² 下 K 矩形 [160,320)² 全开(带足迹在外缘
   深处, 不压带) */
  if (!(x0 >= 0 && x1 < WORLD_W && z0 >= 0 && z1 < WORLD_D &&
      x1 >= x0 && z1 >= z0)) {
    return false;
  }
  const g = ADV_EDGE_GEOM;
  const hits = (r) => x0 <= r.x2 && x1 >= r.x1 && z0 <= r.z2 && z1 >= r.z1;
  return !hits(g.north.rect) && !hits(g.south.rect) &&
      !hits(g.west.rect) && !hits(g.east.rect);
}

/* ---------- 〔world-tuning·W1c-03〕分带参数槽(挨着 o 权威与 advInCore,
   蓝本 §4.6): 新区(内容核与新边缘带之间的一切 = 旧带足印平移像 ∪ 外环)
   最小生成的全部参数, 集中一处带默认值。**W1-3 定稿回填(定稿 §WA-2,
   docs/design/world-tuning-map-expansion-sample-visual-spec.md); 槽值
   演进是设计线常态, 再回填仍只改槽值**——新区密度消费点一律 ADV_NEWLAND.xxx[band] 引槽,
   不抄数值字面量(槽值集中守门测试执法)。nearW: 近圈进深(自内容核界向外,
   格)——旧带足印(深 24~32)整段落近圈; rimW/rimH/rimGap: 最外地形屏障
   宽 / 高 / 门洞走廊半宽(格), rimW ≥ 2·rimH 保 rim 纯剖面相邻差 ≤1;
   rimPass/rimEnd/rimFoot(W4-03 屏障完整形态三新槽, U3+U4 合稿 §6 表
   SLOT-F): 垭口两侧沿边升坡格数 / 环带端头收坡格数 / 坡脚补平开(1)关(0
   = 降级开关)——稿定稿约束 rimPass ≥ rimH、rimEnd ≥ rimH(收坡段逐格差
   ≤1 的充分条件), 叠地形噪声后坡脚差 2 对由补平项收顺(见 advNewlandRim
   与 advNewlandFoot 注);
   tree/tuft/flower: 新区橡树 / 草丛 / 花的每格落位概率, 各 {near, far} 两档 ---------- */
const ADV_NEWLAND = {
  nearW: 32, /* 近圈进深(格): 旧带足印(深 24~32)整段落近圈 */
  rimW: 16, rimH: 3, rimGap: 4, /* 屏障: 宽 / 高 / 门洞走廊半宽(格) */
  rimPass: 4, /* 垭口两侧沿边升坡格数(W4-03 表 SLOT-F; 约束 ≥ rimH):
      走廊边外 rimPass 格内逐格差 ≤1 升到满高——路堑式门洞改贴边齐地渐进升坡 */
  rimEnd: 8, /* 环带端头收坡格数(W4-03 表 SLOT-F; 约束 ≥ rimH):
      端头格加高 0 起 rimEnd 格内逐格差 ≤1 升到满高——直面改岭脚没入带 */
  rimFoot: 1, /* 坡脚补平开(1)/关(0 = 降级开关, 表 RIM-F R4):
      屏障带内非垭口格的坡脚高差 2 邻对收顺, 补平项见 advNewlandFoot */
  tree: {near: 0.0044, far: 0.0004}, /* 新区橡树落位概率(每格; near=设计线局部
      密度口径定稿〔WA-2〕不动; far 由 T-FOR-16 回填 0.0008 → 0.0004——主稿
      §7.1 #16/E-3: 远圈密度降半 + 成簇野林(ADV_GROVES 簇建场)取代匀铺,
      取代关系登记 world-forest-redesign-spec, 旧规格表 DENS-F 已加后继指针;
      槽值演进是设计线常态, 再回填仍只改槽值) */
  tuft: {near: 0.045, far: 0.012}, /* 草丛(现网约 4.5% 列; 工程现值即定稿) */
  flower: {near: 0.005, far: 0.001}, /* 花(定稿〔WA-2〕; 旧样例 0.02/0.004
      核心圈过密 P-3 观感撤) */
};

function advNewlandBand(x, z) {/* 新区分带(纯函数, W1c-03 蓝本 §4.6): 内容坐标
   c = 世界 − ADV_O,c ∈ [32,128)×[24,128)(advInCore 同域)→ 'core'; 否则
   d = 到该矩形的切比雪夫格距离,d ≤ ADV_NEWLAND.nearW → 'near',否则 'far'。
   带与角不在值域里——调用方先用 ADV_EDGE_GEOM 的带矩形排除(三重排除次序:
   先带矩形/角, 再非 core), 否则会把带内格当新区 */
  if (advInCore(x, z)) return 'core';
  const cx = x - ADV_O.x;
  const cz = z - ADV_O.z;
  const d = Math.max(Math.max(32 - cx, cx - 127, 0), Math.max(24 - cz, cz - 127, 0));
  return d <= ADV_NEWLAND.nearW ? 'near' : 'far';
}

/* ---------- 〔世界森林重制·T-FOR-16〕成簇野林簇清单 (主稿 R-15/§5.3;
   N 稿 F.1 四行盐 9221~9224 规格明文; S 稿 G.2 四行, F.5 盐表未给簇盐,
   红方按主稿 §5.3 S 段顺延定 9341~9344) ----------
   **内容坐标表**(红测钉 got.cx === 内容值, 与 t16-spec-tables 同缝书写:
   世界 480 = 内容 + ADV_O)——**不经 advShiftAll 平移**(消费点加 ADV_O 判,
   与既有世界坐标表不同缝, 见 advBuildGrove/advTreeBlocked)。
   9 簇清单按票面验收项「K 稿 K-20 巨橡是 P1 不进本票」收窄 8 簇(K-20 排除锚
   防扩票守门在簇建场候选过滤——advBuildGrove okCell 显式排除该盘域,
   清单本就无 K-20 行, 双保险); 簇建场 advBuildGrove(门=
   advOnlyProdTier: 簇只在 480 生产档生成, 160/240/320 零簇)。
   quota 键: birch=SceneKit.tree ids 桦(98/99) / pine=SceneKit.pine /
   oak=SceneKit.tree 橡 / giantBirch=巨桦(巨橡几何换 98/99 皮) /
   giantOak=巨橡 / giantPine=巨松(三层锥冠无台阶) / deadwood=枯木(原木柱
   3~5 高无冠, 仅 S 簇); 每簇合计 32 = 普通树 31 + 巨树 1(FR-GROVE-TREES)。 */
const ADV_GROVES = [
  {id: 'G-N1', part: 'N', cx: 24, cz: -62, r: 13, salt: 9221,
    quota: {birch: 31, giantBirch: 1}, note: '白桦林: 守林人小屋屋后(N 稿 F.1)'},
  {id: 'G-N2', part: 'N', cx: 96, cz: -94, r: 12, salt: 9222,
    quota: {pine: 31, giantPine: 1}, note: '纯黑松: 垭口以东、猎人崖以北'},
  {id: 'G-N3', part: 'N', cx: 106, cz: -24, r: 12, salt: 9223,
    quota: {birch: 16, pine: 15, giantOak: 1}, note: '混交: 外环东北段的林间道'},
  {id: 'G-N4', part: 'N', cx: 216, cz: -26, r: 12, salt: 9224,
    quota: {oak: 31, giantOak: 1}, note: '橡林: 镇郊田野西缘'},
  {id: 'G-S1', part: 'S', cx: 102, cz: 146, r: 14, salt: 9341,
    quota: {oak: 25, deadwood: 6, giantOak: 1},
    note: '避让: 南池支径 x=258 中心线 2 格 keep-out; 不进 S-12 场地(S 稿 G.2)'},
  {id: 'G-S2', part: 'S', cx: -48, cz: 118, r: 14, salt: 9342,
    quota: {oak: 25, deadwood: 6, giantOak: 1},
    note: '避让: 不进 S-06 河床(z<=253 不种); 离 S-04 足印 >=8 格'},
  {id: 'G-S3', part: 'S', cx: 178, cz: 202, r: 13, salt: 9343,
    quota: {oak: 25, deadwood: 6, giantOak: 1},
    note: '避让: 不进 S-07 前庭(x>=352 不种); 离 S-08 泻湖足印 >=6 格'},
  {id: 'G-S4', part: 'S', cx: -8, cz: 256, r: 10, salt: 9344,
    quota: {oak: 25, deadwood: 6, giantOak: 1},
    note: '避让: 不进南屏障(z>=430 不种); 离 S-03 梯田足印 >=8 格'},
  /* 〔改造 D1 §2.3〕K 两翼与内部新增 10 簇(盐 9231~9234 / 9345~9347 / 9121~9123
     不撞既有; part 'K' = okCell 追加路床/落点两道门, advGroveCorridorOk;
     r ≤7 小簇 quota 无 giant* 键 → 跳过巨树选址, 全部配额按普通树铺) */
  {id: 'G-N5', part: 'K', cx: 180, cz: 26, r: 12, salt: 9231,
    quota: {oak: 20, birch: 11, giantOak: 1}, note: '橡 + 桦: 外环东段以东, 与 L1 松岭隔路相望'},
  {id: 'G-N6', part: 'K', cx: -20, cz: 20, r: 10, salt: 9232,
    quota: {birch: 15, pine: 16, giantBirch: 1}, note: '桦 + 松: 外环西北段东侧, 与 L2 桦台相邻'},
  {id: 'G-W1', part: 'K', cx: -94, cz: 24, r: 10, salt: 9233,
    quota: {oak: 31, giantOak: 1}, note: '橡: 西野 R3 的西林墙'},
  {id: 'G-W2', part: 'K', cx: -66, cz: 30, r: 12, salt: 9234,
    quota: {birch: 31, giantBirch: 1}, note: '白桦: 西野 R2/R3 交界, 林间道两侧'},
  {id: 'G-S5', part: 'S', cx: 176, cz: 134, r: 11, salt: 9345,
    quota: {oak: 25, deadwood: 6, giantOak: 1}, note: '橡 + 枯木: 外环东南段以东'},
  {id: 'G-S6', part: 'S', cx: 90, cz: 214, r: 11, salt: 9346,
    quota: {oak: 25, deadwood: 6, giantOak: 1}, note: '橡 + 枯木: 外环南段以南, 石圈以西'},
  {id: 'G-S7', part: 'S', cx: 30, cz: 172, r: 10, salt: 9347,
    quota: {oak: 18, birch: 13, giantOak: 1}, note: '橡 + 桦: 外环西南段以北, 旱梯田以北'},
  {id: 'G-K1', part: 'K', cx: 12, cz: 26, r: 7, salt: 9121,
    quota: {oak: 12, birch: 8}, note: 'R1 小簇(无巨树): 铁坑西北, 湖与北径之间的第一片林子'},
  {id: 'G-K2', part: 'K', cx: 132, cz: 90, r: 6, salt: 9122,
    quota: {oak: 9, birch: 5}, note: 'R1 小簇(无巨树): 望塔与石阵之间'},
  {id: 'G-K4', part: 'K', cx: 8, cz: 124, r: 6, salt: 9123,
    quota: {oak: 14}, note: 'R1 小簇(无巨树): 老屋基以南'},
];

/* ---------- 〔改造 D1 §2.2/§2.4/§2.5〕三层林相环带表(生产档新区密度/树种/
    簇间林带的唯一权威; 规格 docs/design/world-forest-redesign-rework-spec-forest.md
    §2.6 字面量): rings 按序取第一个 dMax ≥ d 的行(d = 到小屋心 ADV_HUT_C 的
    欧氏距离, 世界坐标); species 为累积概率表或 'gradient'(R3 按方位取 r3 表);
    belt = 簇间林带半宽与密度加成; belts 端点 = 簇 id; salt 不踩 7001/7002。
    消费: advForestRing/advForestDensity/advForestSpecies/advForestBeltAt 四个纯
    函数(零世界读, 零字面量); 开发档(160/240/320)不读本表——回落 ADV_NEWLAND
    两档槽(§6.3: 开发档行为零变化), 门 = advOnlyProdTier。 ---------- */
const ADV_FOREST = {
  rings: [
    {id: 'R0', dMax: 40, tree: 0.0044, tuft: 0.045, flower: 0.005, species: {oak: 1}},
    {id: 'R1', dMax: 85, tree: 0.010, tuft: 0.045, flower: 0.003, species: {oak: 0.7, birch: 0.3}},
    {id: 'R2', dMax: 150, tree: 0.012, tuft: 0.065, flower: 0.001, species: {oak: 0.4, birch: 0.3, pine: 0.3}},
    {id: 'R3a', dMax: 190, tree: 0.014, tuft: 0.050, flower: 0.001, species: 'gradient'},
    {id: 'R3b', dMax: Infinity, tree: 0.005, tuft: 0.040, flower: 0.001, species: 'gradient'},
  ],
  r3: {N: {oak: 0.2, birch: 0.3, pine: 0.5}, E: {oak: 0.8, birch: 0.2, pine: 0},
    S: {oak: 0.7, birch: 0, pine: 0.3}, W: {oak: 0.4, birch: 0.4, pine: 0.2}},
  belt: {halfW: 5, tree: 0.030},
  belts: [['G-N1', 'G-N3'], ['G-N3', 'G-N5'], ['G-N6', 'G-N2'], ['G-W1', 'G-W2'], ['G-W2', 'G-N6'],
    ['G-S1', 'G-S5'], ['G-S1', 'G-S7'], ['G-S2', 'G-S7'], ['G-N4', 'G-N5'], ['G-S3', 'G-S5']],
  /* 盐(不踩 7001/7002): species 由规格 7003 改 7099——SceneKit.rand 相邻盐与密度掷点
     7002 低尾强相关(实扫: 盐 7003 下种出的树桦 85%/橡 10%/松 4%), 7099 = 7003~7399
     扫出的条件分布最贴树种表者(41/29/29); birch/pine 为干高散列盐(skTrunkH 吃 (x+7,z+3)) */
  salt: {species: 7099, birch: 7004, pine: 7005},
};

/* 开发档回落槽(§6.3): 非生产档的 density 取值仍走 ADV_NEWLAND 两档槽
   (size-tiers 槽值守门: 消费点引槽不抄数, 本函数即三处引槽点) */
function advForestDevSlot(kind, band) {
  if (kind === 'tree') return ADV_NEWLAND.tree[band];
  if (kind === 'tuft') return ADV_NEWLAND.tuft[band];
  return ADV_NEWLAND.flower[band];
}
function advForestRing(x, z) {/* 环带行(纯函数): d = hypot(x − ADV_HUT_C.x, z − ADV_HUT_C.z),
    按序取第一个 dMax ≥ d 的行; 簇心/任意世界坐标同用(护沿门按簇心取环带) */
  const d = Math.hypot(x - ADV_HUT_C.x, z - ADV_HUT_C.z);
  const rings = ADV_FOREST.rings;
  for (let i = 0; i < rings.length; i++) {
    if (d <= rings[i].dMax) return rings[i];
  }
  return rings[rings.length - 1];
}
/* 林带线段表(装载期派生, 内容坐标; ADV_FOREST.belts 的簇 id 对 → 簇心坐标,
 * 与 ADV_TREE_YIELDS 同款「清单存 id、消费前派生」缝): 每格掷点免做 id 查找 */
const ADV_FOREST_BELT_SEGS = ADV_FOREST.belts.map(([a, b]) => {
  const ga = ADV_GROVES.find((g) => g.id === a);
  const gb = ADV_GROVES.find((g) => g.id === b);
  return [ga.cx, ga.cz, gb.cx, gb.cz];
});
function advForestInGrove(cx, cz) {/* 内容坐标 (cx,cz) 落在任一簇盘内(簇自管, 不加成) */
  for (let i = 0; i < ADV_GROVES.length; i++) {
    const g = ADV_GROVES[i];
    if (Math.hypot(cx - g.cx, cz - g.cz) <= g.r) return true;
  }
  return false;
}
function advForestBeltSegAt(cx, cz) {/* 内容坐标 (cx,cz) 到任一林带线段距 ≤ halfW */
  const hw2 = ADV_FOREST.belt.halfW * ADV_FOREST.belt.halfW;
  const segs = ADV_FOREST_BELT_SEGS;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const ex = s[2] - s[0]; const ez = s[3] - s[1];
    const l2 = ex * ex + ez * ez;
    let t = l2 === 0 ? 0 : ((cx - s[0]) * ex + (cz - s[1]) * ez) / l2;
    t = t < 0 ? 0 : (t > 1 ? 1 : t);
    const fx = cx - (s[0] + ex * t); const fz = cz - (s[1] + ez * t);
    if (fx * fx + fz * fz <= hw2) return true;
  }
  return false;
}
function advForestCorridor(x, z) {/* 路床通廊判据(paths-core 在后装载, typeof 守卫同
    ADV_TREE_YIELDS 先例; 缺席 = 无通廊): → null | {kind, band?} */
  return typeof advPathCorridorAt === 'function' ? advPathCorridorAt(x, z) : null;
}
function advForestLanding(x, z) {/* 落点安全区判据(同上 typeof 守卫) */
  return typeof advLandingZoneAt === 'function' && advLandingZoneAt(x, z);
}
/* ---------- 〔D1-impl-2 诊断修〕规则 1 补充: band 0 净空两格 ----------
   规则 1 只按干排除(band 0 树密度 0), band 1(d=4)的树冠(rad 2)会探进 band 0 到
   d=2: 平地冠叶最低层在地表 +3 以上不碍事, 坡地(干在低处、路格高处)可落地表 +2 =
   头高(实测 (401,25,237)/(402,25,237), 干 (401,239) 在坡下)。本补丁: 基质树立柱前
   查冠足印(5×5 缺角 = tree/pine 的 rad2 层)内每个 band 0 格, 冠叶最低层须 ≥ 该格
   地表 + 3, 否则不种(design-lead 口径「中心 ±2 净空两格必须空」; 按 band 0 整带执法
   比口径再严一列——复用 advForestCorridor, 不另造轴距判据)。核区 37 橡与簇树不吃
   本判据(前者受保护不动, 后者 okCell 两道门自管)。 ---------- */
function advForestCrownLowY(x, baseY, z, sp) {/* 冠叶最低层 y: 橡/桦 = baseY + 干高 − 2
    (SceneKit.tree 的 dy=−1 层), 松 = baseY + 2(pine 自 baseY+2 起铺 rad2 层) */
  if (sp === 'pine') return baseY + 2;
  return baseY + SceneKit.trunkH(x, z, sp === 'birch' ? ADV_FOREST.salt.birch : undefined, ADV_O) - 2;
}
function advForestCrownClear(x, baseY, z, sp) {/* 冠足印内 band 0 格净空判据(纯读:
    通廊判据 + 高度场, 零方块读——立柱前的预判) */
  const lowY = advForestCrownLowY(x, baseY, z, sp);
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      if (dx === 0 && dz === 0) continue;
      if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue; /* rad2 层缺角 */
      const c = advForestCorridor(x + dx, z + dz);
      if (!c || c.band !== 0) continue;
      if (lowY < ADV_GROUND + advHeightAt(x + dx, z + dz) + 3) return false;
    }
  }
  return true;
}
function advForestBeltAt(x, z, cor) {/* 簇间林带判据(纯函数): 到任一林带线段距 ≤ halfW ∧
    不在任一簇盘(簇自管) ∧ 路床通廊 band ≤ 1(含外环/落点走廊)不加成; cor = 调用方
    已算好的通廊判据(可选, 省一次重复计算, 语义同自算) */
  const cx = x - ADV_O.x; const cz = z - ADV_O.z; /* 线段端点按簇内容坐标书写 */
  if (advForestInGrove(cx, cz)) return false;
  const c = cor !== undefined ? cor : advForestCorridor(x, z);
  if (c && !(c.band > 1)) return false;
  return advForestBeltSegAt(cx, cz);
}
function advForestDensity(x, z, kind) {/* 新区每格落位概率(纯函数, 零世界读零字面量; kind =
    'tree'|'tuft'|'flower'): ① 基值 = 环带行的 kind 槽; ② tree 且在林带 → 基值 +
    belt.tree; ③ tree 且路床通廊 band 0 / 落点安全区 → 0(路床永远无树, §2.2 规则 1)。
    开发档回落两档槽(见 advForestDevSlot)。4~8 格外带的 R0~R1 让树(规则 2)是种植
    函数的跳过判据, 不在本函数(草丛/花照常)。 */
  if (!(typeof advOnlyProdTier === 'function' && advOnlyProdTier())) {
    return advForestDevSlot(kind, advNewlandBand(x, z));
  }
  const ring = advForestRing(x, z);
  if (kind === 'tree') {
    const c = advForestCorridor(x, z);
    if ((c && c.band === 0) || advForestLanding(x, z)) return 0;
    return ring.tree + (advForestBeltAt(x, z, c) ? ADV_FOREST.belt.tree : 0);
  }
  return kind === 'tuft' ? ring.tuft : ring.flower;
}
/* 密度上界视图(私有, 装载后首次调用一次求值并缓存; advFlats 视图缓存同款先例):
   kind 槽在全部环带行的最大值(tree 再加林带加成 belt.tree——规则 ①② 的合成上限;
   规则 ③ 通廊/落点只会归 0 不抬)与 ADV_NEWLAND 两档槽最大值(开发档回落)取大,
   两档通用。〔D1-impl-2 耗时〕消费点先拿掷点值对上界早退: 掷点 ≥ 上界 ⇒ 必 ≥ 该格
   密度(树), 掷点 < 1 − 上界 ⇒ 必 < 1 − 密度(草丛/花, IEEE 减法单调)——96%+ 的格
   免算 advForestDensity(每格 ≈2.8μs: 环带 + 通廊 + 落点 + 林带); 上界内的格照常算
   密度函数, 判定逐字节同值(几何零变) */
let advForestCeilView = null;
function advForestDensityCeil(kind) {
  if (advForestCeilView === null) {
    const c = {tree: 0, tuft: 0, flower: 0};
    for (const r of ADV_FOREST.rings) {
      if (r.tree > c.tree) c.tree = r.tree;
      if (r.tuft > c.tuft) c.tuft = r.tuft;
      if (r.flower > c.flower) c.flower = r.flower;
    }
    c.tree += ADV_FOREST.belt.tree;
    for (const band of ['near', 'far']) {/* 开发档回落槽(引槽点同 advForestDevSlot) */
      const t = advForestDevSlot('tree', band); if (t > c.tree) c.tree = t;
      const u = advForestDevSlot('tuft', band); if (u > c.tuft) c.tuft = u;
      const f = advForestDevSlot('flower', band); if (f > c.flower) c.flower = f;
    }
    advForestCeilView = c;
  }
  return advForestCeilView[kind];
}
function advForestSpecies(x, z) {/* 基质树种(纯函数): s = advContentRand(x, z, salt.species)
    按环带树种累积概率取 'oak'|'birch'|'pine'; 'gradient' 环带按「从家指向该格」的
    方位取 r3 表(|dx| ≥ |dz| 取东西, 否则南北; §2.5 四方风土)。开发档恒 'oak'
    (§6.3 开发档行为零变化, 门 = advOnlyProdTier) */
  if (!(typeof advOnlyProdTier === 'function' && advOnlyProdTier())) return 'oak';
  let sp = advForestRing(x, z).species;
  if (sp === 'gradient') {
    const dx = x - ADV_HUT_C.x; const dz = z - ADV_HUT_C.z;
    sp = ADV_FOREST.r3[Math.abs(dx) >= Math.abs(dz) ? (dx >= 0 ? 'E' : 'W') : (dz < 0 ? 'N' : 'S')];
  }
  const s = advContentRand(x, z, ADV_FOREST.salt.species);
  let acc = 0;
  for (const k of Object.keys(sp)) {
    acc += sp[k];
    if (s < acc) return k;
  }
  return 'oak';
}

/* ---------- 〔改造 D1 §2.7 + D2 §7.1 裁决〕保留区 K(面状禁树 / 禁起伏 / 禁草丛花;
    点状让树仍走 ADV_TREE_YIELDS, 路床走 advPathCorridorAt, 压平走 ADV_FLATS):
    空表起步, 条目由 D2 / D3 在各自段登记。行格式(内容坐标书写, 消费点 + ADV_O):
    {id, owner, shape: 'rect'(x1,x2,z1,z2 含界) | 'disc'(cx,cz,r) | 'corridor'(ax,az,bx,bz,halfW),
     scope: 'tree' | 'tuft'(草丛花同禁) | 'landform'(地形件不起伏) | 'all',
     layer: 'newland' | 'all'(缺省 'all'), why}
    layer 口径: 'all' 两层树都拦(核区树清单 advTreeSpots 经 advTreeBlocked + 新区散布
    advPlantNewlandTrees); 'newland' 只拦新区散布, 不进 advTreeBlocked 的核区段
    (ADV_TREES 散布域是整个 K 区, 受保护的 37 棵核心橡树不被 D2 地标条目吃掉)。
    门 = advOnlyProdTier(条目按 480 世界坐标设计, 开发档零效应)。 ---------- */
const ADV_FOREST_KEEPOUT = [
  /* ---------- D3：巢与副本入口的保留区（足印 + pad 8；D1 §2.7 格式；内容坐标 = 世界 − ADV_O） ----------
     改造 D3 §7 代码块逐条誊抄(代码块实为 25 条: 稿面 prose 计「24 行」与代码块差一, 以代码块为准):
     半径 = 地表读法外沿 + pad 8(普通 r16 · 精英 r18 · 区域之主 r24 · 黑巢 r20; 唯一例外 K-19 r14 贴
     D1 簇 G-S5, 订正 ⑰); tree 域 20 条让树, tuft 域 5 条让草丛花(= 地盘环内, 地面料才读得出)。
     layer 口径: 24 条全在核心域外取缺省 'all'; 唯 K09-s-door 通视锥自丘心 (304,206) 朝西南(环 9
     东路口 (279,222) 方向)伸出 18 格, 锥体西端探进核心域东缘(内容 x∈[122,127], 51 格), 按改造 D2
     §7.1 同款裁决挂 'newland'(只拦新区散布, 核区树清单不受影响——核区 37 橡逐棵不动钉所系; 实测锥内
     零清单橡)。K09-yard 院盘 (304,206) r16 全在核心域外(西缘恰切 x=288), 取缺省 'all'。
     〔D3-impl-2, design-lead 裁定方案 C〕K-09 终址 = 丘心 (304,206) d=90.1: 院盘/地盘环/通视锥三形
     随址迁入(稿面 (261,172) 被 T15 内环W环8 路床正压, 裁定取代)。
     已知规格几何缺口(施工线申报 design-lead, 裁决在案): 本表只被新区散布(advPlantNewlandTrees)
     与核区树清单(advTreeSpots→advTreeBlocked)消费; K-12 松林(T5 件 advBuildPineGrove (282,188) r15)
     与 D1 簇建场(advBuildGrove)不查本表——K10-s-door 与松林盘重叠(余松 2 棵); K09-yard 院盘与松林盘
     外沿相交但盘内零松(K-12 松仅 (288,191) 一棵随新址压平圆渐变带基座抬 1 格 y23→24, design-lead 裁定
     登记接受; 家向石 WAYS (121,41)=(281,201) 周边地表抬 1 同属新址影响圈, D1 新区包络内);
     K11-s-door 通视锥原南端探进簇 G-K1 (172,186) r7(稿面 §7 末条只核了 *-yard 圆对簇盘 ≥12、未核通视锥),
     〔D3-impl-2 裁定〕已裁短 bz 20→13(锥长 18→11): 胶囊(半宽 6)与簇盘几何不相交、簇盘让树归零,
     读数钉在 test/adventure-territory-core.test.js P8 段。 */
  {id: 'K04-den-yard', owner: 'D3', shape: 'disc', cx: -94, cz: 102, r: 20, scope: 'tree',
    why: '黑巢丘 r5 + 前庭 r12 + pad 8'},
  {id: 'K04-den-floor', owner: 'D3', shape: 'disc', cx: -94, cz: 102, r: 12, scope: 'tuft',
    why: '黑巢前庭内不长草丛花（苔石斑/弹坑可读）'},
  {id: 'K04-den-n-view', owner: 'D3', shape: 'corridor', ax: -94, az: 78, bx: -94, bz: 95, halfW: 6,
    scope: 'tree', why: '西径→北坡看台通视锥（先看后去）'},
  {id: 'K04-den-s-door', owner: 'D3', shape: 'corridor', ax: -94, az: 104, bx: -94, bz: 124, halfW: 6,
    scope: 'tree', why: '丘南门/涌出台阶的来路通视'},
  {id: 'K09-yard', owner: 'D3', shape: 'disc', cx: 144, cz: 46, r: 16, scope: 'tree',
    why: '近巢丘+地盘环 r8 + pad 8（R2 东丘心 (304,206), 全在核心域外）'},
  {id: 'K09-floor', owner: 'D3', shape: 'disc', cx: 144, cz: 46, r: 8, scope: 'tuft',
    why: '地盘环内无花无草丛'},
  {id: 'K09-s-door', owner: 'D3', shape: 'corridor', ax: 143, az: 47, bx: 128, bz: 57, halfW: 6,
    scope: 'tree', layer: 'newland', why: '环 9 东路口方向看丘的正面通视锥（西南朝向; 锥体西端探进核心域东缘, 只拦新区层）'},
  {id: 'K10-yard', owner: 'D3', shape: 'disc', cx: 128, cz: -2, r: 18, scope: 'tree',
    why: '蛛巢废墟环+地盘环 r10 + pad 8'},
  {id: 'K10-floor', owner: 'D3', shape: 'disc', cx: 128, cz: -2, r: 10, scope: 'tuft',
    why: '地盘环内无花无草丛'},
  {id: 'K10-s-door', owner: 'D3', shape: 'corridor', ax: 128, az: 0, bx: 128, bz: 18, halfW: 6,
    scope: 'tree', why: '外环 NE 方向看门洞的通视锥'},
  {id: 'K11-yard', owner: 'D3', shape: 'disc', cx: 8, cz: 0, r: 18, scope: 'tree',
    why: '苦力怕窝废墟环+地盘环 r10 + pad 8（B3 林带内的空地）'},
  {id: 'K11-floor', owner: 'D3', shape: 'disc', cx: 8, cz: 0, r: 10, scope: 'tuft',
    why: '地盘环内无花无草丛'},
  {id: 'K11-s-door', owner: 'D3', shape: 'corridor', ax: 8, az: 2, bx: 8, bz: 13, halfW: 6,
    scope: 'tree', why: '内环 I-2 方向看门洞的通视锥（D3-impl-2 裁定裁短: 南端 z13 与簇 G-K1 (12,26) r7 心距 13.60 ≥ 7+6, 胶囊不进簇盘）'},
  {id: 'K19-yard', owner: 'D3', shape: 'disc', cx: 151, cz: 124, r: 14, scope: 'tree',
    why: '看守屋废墟环+地盘环 r8 + pad 6（pad 8 会贴到 D1 簇 G-S5 盘缘，§2.4）'},
  {id: 'K19-floor', owner: 'D3', shape: 'disc', cx: 151, cz: 124, r: 8, scope: 'tuft',
    why: '地盘环内无花无草丛'},
  {id: 'N07-yard', owner: 'D3', shape: 'disc', cx: -64, cz: -84, r: 24, scope: 'tree',
    why: '迷雾高塔前庭 r16 + pad 8（P1）'},
  {id: 'N08-yard', owner: 'D3', shape: 'disc', cx: -10, cz: -68, r: 18, scope: 'tree',
    why: '怪树林精英巢（P2；林内 3 只地表锚位另有通视要求归附录二）'},
  {id: 'N09-yard', owner: 'D3', shape: 'disc', cx: 192, cz: -64, r: 18, scope: 'tree',
    why: '前哨站精英巢（P1）'},
  {id: 'N12-yard', owner: 'D3', shape: 'disc', cx: 4, cz: -100, r: 16, scope: 'tree',
    why: '冻土巢（P1）'},
  {id: 'N13-yard', owner: 'D3', shape: 'disc', cx: 174, cz: -102, r: 16, scope: 'tree',
    why: '骷髅箭场（P1）'},
  {id: 'S07-yard', owner: 'D3', shape: 'disc', cx: 208, cz: 228, r: 24, scope: 'tree',
    why: '掠夺者营地前庭 r16 + pad 8（P1）'},
  {id: 'S08-yard', owner: 'D3', shape: 'disc', cx: 192, cz: 158, r: 18, scope: 'tree',
    why: '沉船湾精英巢（P1）'},
  {id: 'S13-yard', owner: 'D3', shape: 'disc', cx: -40, cz: 196, r: 18, scope: 'tree',
    why: '史莱姆沼巢精英巢（P1）'},
  {id: 'S14-yard', owner: 'D3', shape: 'disc', cx: 170, cz: 256, r: 16, scope: 'tree',
    why: '尸壳巢（P1）'},
  {id: 'S15-yard', owner: 'D3', shape: 'disc', cx: 108, cz: 262, r: 16, scope: 'tree',
    why: '南沙箭场（P1）'},
];

/* 保留区包围盒索引(内容坐标, 惰性建一次; 表长变即重建): D3 25 条落表后每个新区格都要过本门
   (advPlantNewlandTrees + advScatterTufts 两消费方, 480² ≈40 万次), 逐条 hypot / 折线距离
   (含每次分配端点数组)实测量 480² 建场 +60%(1670→2680ms, k-core / loot-build 建场③ 耗时
   1.5x 判据红)——先按条目包围盒做整数比较预判(advTreeBlocked 簇盘段「包围盒预判」同款先例),
   盒外免算几何。包围盒是各形的外接盒, 盒内才做精确判据, 命中集恒等。 */
let advKeepoutBoxList = null;
let advKeepoutBoxListN = -1;
function advKeepoutBoxes() {/* 全表外接盒清单(第 i 条 ↔ [x1, z1, x2, z2] 内容坐标); 表长变即重建 */
  if (advKeepoutBoxListN !== ADV_FOREST_KEEPOUT.length) {
    advKeepoutBoxList = ADV_FOREST_KEEPOUT.map((k) => {
      if (k.shape === 'rect') return [k.x1, k.z1, k.x2, k.z2];
      if (k.shape === 'disc') return [k.cx - k.r, k.cz - k.r, k.cx + k.r, k.cz + k.r];
      return [Math.min(k.ax, k.bx) - k.halfW, Math.min(k.az, k.bz) - k.halfW,
        Math.max(k.ax, k.bx) + k.halfW, Math.max(k.az, k.bz) + k.halfW];
    });
    advKeepoutBoxListN = ADV_FOREST_KEEPOUT.length;
  }
  return advKeepoutBoxList;
}
function advKeepoutHit(x, z, scope, layer) {/* 保留区命中判据(纯函数): scope = 消费方
    要查的面('tree'|'tuft'|'landform'), 条目 scope 为同面或 'all' 即命中; layer = 消费方
    所在树层('core' 核区清单 | 'newland' 新区散布 | 'any' 地形面不分层): 条目 layer
    'all' 两层皆命中, 'newland' 只命中新区层。→ 命中条目 | null */
  if (!(typeof advOnlyProdTier === 'function' && advOnlyProdTier())) return null;
  const cx = x - ADV_O.x; const cz = z - ADV_O.z;
  const boxes = advKeepoutBoxes();
  const n = ADV_FOREST_KEEPOUT.length;
  for (let i = 0; i < n; i++) {
    const k = ADV_FOREST_KEEPOUT[i];
    if (k.scope !== scope && k.scope !== 'all') continue;
    const kl = k.layer === undefined ? 'all' : k.layer;
    if (kl !== 'all' && kl !== layer) continue;
    const b = boxes[i];
    if (cx < b[0] || cx > b[2] || cz < b[1] || cz > b[3]) continue; /* 包围盒预判: 盒外免算几何 */
    let hit = false;
    if (k.shape === 'rect') {
      hit = true; /* 矩形 = 外接盒本身 */
    } else if (k.shape === 'disc') {
      hit = Math.hypot(cx - k.cx, cz - k.cz) <= k.r;
    } else if (k.shape === 'corridor') {
      hit = advGroveDistToPolyline([[k.ax, k.az], [k.bx, k.bz]], x, z) <= k.halfW;
    }
    if (hit) return k;
  }
  return null;
}

/* 成簇野林 S 簇 keep-out 单源(直界四条 = S 稿 G.2 世界 480 明文, 本建场件
   只在 480 档运行故按世界坐标直判; 折线/列带/支径为内容坐标 = 世界 - 160,
   消费点 + ADV_O 还原世界坐标判; 与 ADV_GROVES 同缝, 不经 advShiftAll):
   外环 S 段折线顶点序 / 南径中轴列带 / 南池支径中心线 / 四条直界。 */
const ADV_GROVE_KEEPOUT = {
  outerRingS: [[181, 80], [140, 172], [57, 202], [-26, 172], [-58, 80]],
  southPathCols: [56, 57, 160, 287],
  g1PathColX: 98,
  s12SouthZ: 336, s06BedZ: 253, s07CourtX: 352, southBarrierZ: 430,
};
/* K-20 排除锚(P1 巨橡归 T-FOR-24, 本票不建不扩): 内容 (24,138) = 世界 480
   (184,298)——防扩票守门: 簇建场候选过滤显式排除该盘域(advBuildGrove
   okCell, 切比雪夫 <=12 格; 清单无 K-20 行, 双保险)。〔T-FOR-16 返工〕
   advTreeBlocked 不接此 keep-out——K-20 域既有近圈散布树原样保留(核区与
   近圈不动是规格红线; 红测 K-20 锚域干锚新旧全等判据)。 */
const ADV_K20_DEFERRED = {cx: 24, cz: 138, r: 12};

function advGroveDistToPolyline(pts, x, z) {/* 点到折线欧氏距离(逐段投影截断,
    advBuildGrove S 簇路 keep-out 专用; 与 test/helpers/t16-spec-tables 同式) */
  let m = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0] + ADV_O.x; const az = pts[i][1] + ADV_O.z;
    const bx = pts[i + 1][0] + ADV_O.x; const bz = pts[i + 1][1] + ADV_O.z;
    const l2 = (bx - ax) * (bx - ax) + (bz - az) * (bz - az);
    let t = l2 === 0 ? 0 : ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2;
    t = Math.max(0, Math.min(1, t));
    m = Math.min(m, Math.hypot(x - (ax + (bx - ax) * t), z - (az + (bz - az) * t)));
  }
  return m;
}

function advGroveDistToCols(band, x, z) {/* 点到列带欧氏距离(带=内容坐标
    [x1,x2,z1,z2], 世界 = +ADV_O) */
  const x1 = band[0] + ADV_O.x; const x2 = band[1] + ADV_O.x;
  const z1 = band[2] + ADV_O.z; const z2 = band[3] + ADV_O.z;
  return Math.hypot(Math.max(x1 - x, 0, x - x2), Math.max(z1 - z, 0, z - z2));
}

function advGroveSiteOk(g, x, z) {/* 簇内树址逐锚判据(S 稿 G.2: 树只长草上由
    调用方守卫; 路界 keep-out 中心线 2 格=锚距线 >=3): N 簇只吃簇几何(盘域
    已由 F.1 簇位保证离岭/离走廊), S 簇逐锚吃 G.1/G.2 keep-out——锚格本身
    与其 2x2 巨树足印都按同判据筛(调用方传足印格)。直界**逐簇专用**(规格
    表逐行给界, 表值为世界 480 明文, 本建场件只在 480 档运行): G-S1 不进
    S-12 场地(z>=336) / G-S2 不进 S-06 河床(z<=253) / G-S3 不进 S-07 前庭
    (x>=352) / G-S4 不进南屏障(z>=430)。 */
  if (g.part !== 'S') return true;
  const k = ADV_GROVE_KEEPOUT;
  if (g.id === 'G-S1' && z >= k.s12SouthZ) return false;
  if (g.id === 'G-S2' && z <= k.s06BedZ) return false;
  if (g.id === 'G-S3' && x >= k.s07CourtX) return false;
  if (g.id === 'G-S4' && z >= k.southBarrierZ) return false;
  if (advGroveDistToPolyline(k.outerRingS, x, z) < 3) return false;
  if (advGroveDistToCols(k.southPathCols, x, z) < 3) return false;
  if (g.id === 'G-S1' && Math.abs(x - (k.g1PathColX + ADV_O.x)) < 3) return false;
  return true;
}

function advGroveCorridorOk(x, z) {/* K 簇两道门(纯函数, 改造 D1 §2.3 part 'K'): 路床通廊
    band 0(四径轴线 ±3 / 外环 ±2)或落点安全区 → false(paths-core 在后装载, typeof
    守卫); advBuildGrove okCell 对 part 'K' 行消费——K 两翼与内部的簇不种进路床 */
  const c = advForestCorridor(x, z);
  if (c && c.band === 0) return false;
  return !advForestLanding(x, z);
}

/* 出生小屋: 7×7, 北墙正中门洞——坐标经 advShift 装载期派生(字面量=160 基准, W1c-02a) */
const ADV_HUT = advShift({x1: 58, x2: 64, z1: 78, z2: 84}, ['x1', 'x2'], ['z1', 'z2']);
const ADV_SPAWN = advShift({x: 61.5, y: ADV_GROUND + 1, z: 76.5, yaw: 0}, ['x'], ['z']); /* 门口两步, 面朝旷野(y/yaw 不随平移) */
const ADV_LAKE = advShift({cx: 36, cz: 58, r: 7}, ['cx'], ['cz']); /* 湖: 资源圈(T5 圈层重排, 设计稿 §2.4)——挪近小屋,
   黏土教学链步行可达; 沙岸+可趟水+湖底黏土 */
const ADV_PITS = advShiftAll([ /* 露天矿坑: 阶梯漏斗坑(每级 1 格 — 玩家跳跃 1.42 格, 下得去也上得来;
  2026-10-23 实测 2 格级困人), 坑壁矿化做可见性教学; T5 两坑分踞东西矿业圈(探索动线成环) */
  {cx: 100, cz: 52, r: 8, floor: 12, ore: {id: B_COAL_ORE, yLo: 12, yHi: 20, salt: 4101}},
  {cx: 24, cz: 44, r: 9, floor: 10, ore: {id: B_IRON_ORE, yLo: 6, yHi: 16, salt: 4207}},
], ['cx'], ['cz']); /* 嵌套 ore(id/yLo/yHi/salt)非坐标, 不平移(逐字段显式) */
/* 山洞: 2 宽台阶隧道 y23→y3, 穴室镶钻; T5 洞口挪北边缘 (62,10), 隧道**向南**深潜
   (原隧道向北 zStart72→zEnd52, 方向反转——穴室 z30 在最深处), 深险圈入口 */
const ADV_CAVE = advShift({x1: 61, x2: 62, zStart: 10, steps: 20, y0: 23, zEnd: 30}, ['x1', 'x2'], ['zStart', 'zEnd']);
const ADV_NESTS = advShiftAll([ /* 怪物巢穴位点(土丘洞穴): 难度序 = 三普通巢距小屋由近到远(设计稿 §2.4 巢穴梯度,
  单测只锁普通巢单调递增——黑巢 2026-11-06 迁西带后难度移交门序, 见下行 den 行);
  kinds=本巢刷怪池(主打种在前, 重复即权重), 节律见巢穴战斗段(T14);
  den:true = 黑巢主巢(docs/den-nest-design.md §2)——地表巨丘+深洞道+巢厅巢之心,
  建场走 advBuildDenNest 分派(普通巢走 advBuildNest), 刷怪/AI/避让与普通巢同机制 */
  /* 〔改造 D3 §10.1 第 9 行 / Q-1 取「开发档也换」〕守卫池换 困困僵尸 ×2 · 僵尸 ×1(D3 §2.2 K-09 行,
     两档同换——新怪两档登记在案): 首险规则 3 第 ② 级「第一个有名字的巢要温和」的载体,
     J6 钉在 test/adventure-first-risk.test.js */
  {x: 44, z: 60, y: 19, near: 48, ring: [3, 7.3], kinds: ['sleepy_zombie', 'sleepy_zombie', 'zombie']},
  /* 近巢·资源圈: 僵尸一家(温和)。T-FOR-18 近巢地窖行字段(R-04 机制第一个
     真实消费者, 出处 10-core.md §D.1 + §D.0 落位/首刷行):
     y=19 巢心室站位层(D.1 s19, 显式 y=巢守站位层, advDenLay 先例);
     near=48 近场首刷半径(D.0 首刷/卸载行「锚 48 格内」, ADV_NEST_NEAR_R
     同值——seed 不播只武装首刷哨兵; 开发档旧址出生点 d≈24<48 进场首拍即播,
     生产档 480 经 ADV_NEST_RELOC480 迁 (304,206) 后出生点 d≈88>48 出场近场零巢守
     = D3 §3 J4); ring=[3,7.3] 地下巢环带按巢给值(D.0 落位行
     「普通巢绕巢心格中心」)——覆盖巢心室径向全段 [3.0, 7.28](室最近格
     (47,·) 距锚 3.0, 最远角 (51,58/62) 7.28), 通道 3.61~4.47 与入口厅
     5.0~7.28 一并在带内, 掷点经落位校验(站格空气+脚下实心)必落腔 */
  {x: 96, z: 36, kinds: ['spider', 'spider', 'zombie']}, /* 中巢·矿业圈: 虫虫族主打蜘蛛 */
  {x: 20, z: 16, kinds: ['creeper', 'creeper', 'spider']}, /* 远巢·深险圈: 草木族苦力怕(最难) */
  {x: 26, z: 72, den: true, kinds: ['creeper', 'creeper', 'cave_spider']}, /* 黑巢·沼泽门(西带入口段; 开发档口径——
       生产档 480 经 ADV_NEST_RELOC480 迁西野南麓 (66,262), 改造 D3 §1.2):
      主巢(副本入口)。守卫池 R-10 黑巢地上布点重排(PO 2026-11-29 授权地上布点重排):
      苦力怕 x2 主打种在前 + 洞穴蜘蛛 x1 保留(cave_spider 首秀=它的家, den-nest D7,
      MC 刷怪笼地牢正典)——只换池不改配额(ADV_NEST_MIN/MAX 2/3 不动); 与地上
      前庭件(K 稿 B.4, advBuildK)同批落地;
      洞口涌出锚点 door 在丘南敞廊外(夜袭涌出的出生点, 节拍见 ADV_ERUPT 段)。
      2026-11-06 走查修订: 自北带东段 (100,8) 迁驻西带——苦力怕的副本蹲雪山边不合理,
      改驻沼泽门(西 spec 走查修订段)。落位口径: 丘体 r5 全在带内(x21..31)且裙边
      离深水带 k13~18 两格外(x21>18), 避高脚木屋(x0~4,z22~26)/铁坑压平圈(24,44),
      丘心 z72 偏北于 home 中轴(z≈81)——从家看得见, 不挡西向观感主轴; 副本难度
      改由「沼泽门=解锁链末环」承担, 不再由距小屋距离梯度承担 */
  /* 〔T-FOR-12〕三处矿场守卫巢位行(D.3 :748-752, 尾部追加保 0..3 下标稳定 §B.7):
     显式 y = 巢守站位层(D.3 腔体层); near=48 近场首刷(ADV_NEST_NEAR_R 同值,
     R-G1 全项目口径); custom=true = 腔体由地下分区建场函数负责(advBuildMine,
     §A.7-3), 通用丘跳过(advBuildWorld 巢位分派); 行键恰 {x,z,y,near,custom,
     kinds} 六键(不加 ring/不加 look, A.4-1 schema 内)。
     存量口径注记: D.3/F.2 写存量 2/3/3, 主稿 §3.4.2 L2 行=巢守存量 4——机制按
     已并档表走(nestMin/Max 读 advTierAt), 行级存量域不在本票红测(歧义列回执)。 */
  {x: 129, z: 48, y: 11, near: 48, custom: true, kinds: ['zombie', 'zombie']},
  /* U-01 东工具房 巢位锚 (289.5,11,208.5): 腔体=工具房(240² 起 advT12ToolRoom) */
  {x: 1, z: 43, y: 9, near: 48, custom: true, kinds: ['zombie', 'zombie', 'spider']},
  /* U-02 西掌子面 巢位锚 (161.5,9,203.5): 腔体=掌子面(240² 起 advT12FaceW) */
  {x: 74, z: 187, y: 8, near: 48, custom: true, kinds: ['zombie', 'zombie', 'skeleton']},
  /* U-04 守卫房 巢位锚 (234.5,8,347): P1 腔体不建行先落(B.12/T-FOR-26,
     480² 起锚入世界像; 巢心不落=D.4 探针) */
], ['x'], ['z']); /* 黑巢落位注释里的带内口径字面量=160 基准沿革留档, 平移后坐标随表走 */
/* 〔改造 D3 §10.1 #1〕480-only 重定位增量表(单一权威; 行下标 → [dx,dz], 内容坐标增量 =
   世界坐标增量): 仅生产默认档(advOnlyProdTier)在装载期加到 ADV_NESTS[i].x/z——
   160/240/320 逐字节不变, 行键零新增(ADV_NEST_SCHEMA 16 键不动), 下标 0..6 不动。
   新址(世界 480, D3 稿 §2.3 + design-lead 裁定 D3-impl-2): K-09 (304,206) d=90.1 R2 东丘心
   (原稿面 (261,172) 被内环W环8 路床正压, 裁定改方案 C, 见 K-09 院布局注) · K-10 (288,158) ·
   K-11 (168,160) · 黑巢 (66,262) d=156.4 西野南麓。派生面(ADV_FLATS 巢丘圆/涌出锚/
   守卫锚/ax·az 回写/advBuildDenNest/门框/advDenDoorAt/紫门光柱/4 处 r9 排除圈)全在
   ADV_NESTS 之后求值, 自动跟走零改; 三张手写登记表(真宝箱 K-09-C1/交叉登记 K-09 圆/
   advBuildK09 内容坐标)各读 advNestReloc(0) 同量平移(D3 稿 §14.1: 增量收敛到一个函数) */
const ADV_NEST_RELOC480 = {0: [100, -14], 1: [32, -38], 2: [-12, -16], 3: [-120, 30]};
function advNestReloc(i) {/* 巢位行 i 的重定位增量 [dx,dz]: 非生产默认档恒 [0,0](RELOC480 不生效);
    下标不在表内(矿场守卫 custom 行)恒 [0,0] */
  if (!advOnlyProdTier()) return [0, 0];
  return ADV_NEST_RELOC480[i] || [0, 0];
}
ADV_NESTS.forEach((n, i) => {/* 装载期平移: 只动 x/z 两个已在 schema 内的键 */
  const d = advNestReloc(i);
  n.x += d[0]; n.z += d[1];
});
/* 〔改造 D3 · 工程判断, 回执 Q 项〕迁位普通巢的旧址: K-09 / K-10 / K-11 三行丘体随增量迁走后, 旧址的
   r8 压平圆与「丘锚 4 格内禁树」是否一并撤走? 实测(480², 撤走态): 压平圆在控制格高度场里的影响半径是
   r+32, 撤走后自然地形回出来——K-10 旧址 (256,196) 一带隆起 +2 丘(1254 格高度变化), 3 棵受保护核心橡
   (241,194)(261,189)(256,191) 随地表升降 1~2 格, 旧址圆内另长出第 38 棵清单橡 (255,199); K-11 旧址
   (180,176) 一带抬 +1(924 格)。「核区 37 棵核心橡树逐棵不动」是 D3 派令红线, 且旧址凭空一座 +2 丘会被
   孩子读成「巢丘还在」。故三处旧址保留压平圆(地形面)与丘锚禁树圈(advTreeBlocked 同款 <4), 只撤丘体与
   洞——地面与迁位前逐格相同。黑巢(下标 3)不在此列: D3 §1.8 明文「旧址回自然地面」, 其撤走态后果
   (363 格高度变化, 西径 K 段 x∈[165,185] 地表 -1)申报 design-lead / D2(I-1 改线时一并复核)。
   480-only: 开发档增量为零无旧址; 生产档三行增量皆非零, 三处旧址全派生(K-09 (204,220) · K-10 (256,196) ·
   K-11 (180,176))。 */
const ADV_NEST_OLDSITE_FLAT_ROWS = [0, 1, 2];
let advNestOldSiteCache = null; /* 惰性建一次(表装载后静态; advTreeBlocked 逐格消费, 免每格分配) */
function advNestOldSites() {/* 迁位普通巢的旧址锚 {x, z}(世界坐标): 该巢增量非零才有旧址 */
  if (advNestOldSiteCache) return advNestOldSiteCache;
  const out = [];
  for (const i of ADV_NEST_OLDSITE_FLAT_ROWS) {
    const d = advNestReloc(i);
    if (d[0] === 0 && d[1] === 0) continue;
    out.push({x: ADV_NESTS[i].x - d[0], z: ADV_NESTS[i].z - d[1]});
  }
  advNestOldSiteCache = out;
  return out;
}
/* ---------- 〔改造 D3 §9 存档兼容〕巢穴迁位的一次性处置(纯函数段, 零新存档键) ----------
   全部巢件都是基座建场(重进重放), 玩家 edits 重放赢过新基座; 迁位带来的唯一新问题是
   ① 孤儿 edits(搭在已撤丘体上的玩家块) ② 载入点被埋(在旧洞道 / 地窖里下线)。 */
/* ① 旧址 edits 遗弃矩形(D3 §9.2 表第 1 行, 世界坐标 480 闭矩形 × 巢位行下标): 迁位后旧址基座
   全撤回自然地面, 搭在已不存在的丘上的非空气 edits(火把 / 门 / 箱 / 玩家放的块)重放会悬空在
   草地上——重放前丢弃; 空气 edits(玩家挖过丘)写空气无害不滤; 地下体积(洞道 / 巢厅 / 地窖)的
   edits 一律重放(嵌在实心里不可见——平息态火把留在旧地窖 = 炉子搬家口径, 新址巢心是醒的)。
   每行只在「该巢增量非零」时生效(生产档两行皆生效; 开发档增量零, 两行皆不生效)。 */
const ADV_EDIT_SCRAP = [
  {nest: 3, x1: 181, x2: 191, z1: 227, z2: 237, y1: 25, y2: 39}, /* 旧黑巢地上丘体 */
  {nest: 0, x1: 201, x2: 207, z1: 217, z2: 223, y1: 25, y2: 26}, /* 旧 K-09 丘体 */
];
function advEditScrapRows() {/* 当前生效的遗弃行: 仅生产默认档(条目按 480 世界坐标设计)且该巢增量非零 */
  if (!advOnlyProdTier()) return [];
  return ADV_EDIT_SCRAP.filter((r) => advNestReloc(r.nest).some((d) => d !== 0));
}
function advEditScrapIn(bucket, rows) {/* 遗弃矩形内非空气 edits 原地删键(桶 = Map "x,y,z"→id|{id,lv}),
    返回丢弃条数; 调用方据返回值 touch 落盘(删键随下一次节流落盘持久化 = 一次性) */
  let n = 0;
  for (const [k, v] of bucket) {
    const c = k.split(',');
    const x = +c[0]; const y = +c[1]; const z = +c[2];
    const id = (v && typeof v === 'object') ? v.id : v;
    if (id === 0) continue; /* 空气写空气无害 */
    if (rows.some((r) => x >= r.x1 && x <= r.x2 && y >= r.y1 && y <= r.y2 && z >= r.z1 && z <= r.z2)) {
      bucket.delete(k);
      n++;
    }
  }
  return n;
}
/* ② 载入埋住判据(D3 §9.3): 存档 pos 的脚格或头格为实心(非空气且非可穿行件——草丛 / 花 / 火把
   可站入不算埋)→ true, 调用方回落小屋门口 ADV_SPAWN(与 advDeathSpawn「圈外回落」同一条规则;
   远征图回落该图回程门——小屋坐标不属那张图的世界)。既有判据核对(Q-3, 2026-12-02): 壳层原注
   「存的 pos 不必二次校验」= 埋住判据不存在, 本处新建。read = 方块读数器, blocks = BLOCKS */
function advSpawnBuried(spawn, read, blocks) {
  const x = Math.floor(spawn.x); const y = Math.floor(spawn.y); const z = Math.floor(spawn.z);
  const solid = (id) => id !== 0 && (!blocks || !blocks[id] || blocks[id].solid !== false);
  return solid(read(x, y, z)) || solid(read(x, y + 1, z));
}
const ADV_DEN_NEST_DOOR = {x: ADV_NESTS[3].x + 0.5, z: ADV_NESTS[3].z + 7.5}; /* 黑巢洞口外涌出点(夜怪从洞里爬出来的落位,
    敞廊南缘外 2 格——出生即「爬出洞口」观感, 家锚=洞口在壳层挂)。
    派生自 ADV_NESTS[3](单一权威, 不抄第二份坐标)——2026-11-06 副本迁驻西带, 锚随表走 */
/* 黑巢地上守卫家锚(R-10/K 稿 B.4): 守卫出生环心 = 丘南涌出台阶东侧 n+(3,8)——
    开发档 480 世界系 (189,240)(K 稿 B.4 微调窗内); 生产档 480 随 RELOC480 迁到
    (69,270)(改造 D3 §1.3: 西野南麓新址, 丘北坡与西半侧永远无守卫)。派生自
    ADV_NESTS[3](单一权威, 不抄第二份坐标, ADV_DEN_NEST_DOOR 同款)——地上布点
    重排(PO 2026-11-29 授权)后日间守卫绕此锚出生, 丘西/北外延不布守卫(锚减出生环
    半径 4.5 不及); 生产档锚到西径 band 0 南缘(z=236) 33 格(旧址 ≥14 的绕行承诺
    退场, D3 §1.9 I-1) */
const ADV_DEN_GUARD_ANCHOR = {x: ADV_NESTS[3].x + 3, z: ADV_NESTS[3].z + 8};
Object.assign(ADV_NESTS[3], {ax: ADV_DEN_GUARD_ANCHOR.x, az: ADV_DEN_GUARD_ANCHOR.z}); /* 守卫家锚回写行:
    行键 ax/az 已在巢位核心 ADV_NEST_SCHEMA 清单(A.4-1 schema 坐标族, advNestRows
    对 ax/az 与 x/z 同族装载期平移, 缺席字段不物化); 消费 = advNestSpot 掷环心
    自取 ax/az(守卫出生环绕锚, 缺 ax 行回落 x/z 现状), K 稿 B.4 守卫家锚语义 */
/* 四矿物深度带(D5: 煤 y12~20 簇 4-8 · 铁 y6~16 簇 3-5 · 金 y2~10 簇 2-3 · 钻 y0~5 簇 1-2)
   p=种子点密度(每列), 盐值分层避免矿种互相踩散列;
   p 密度回填(T-FOR-11 E-9, 主稿 §3.2.1 四档新口径: 煤 .005/铁 .0016/
   金 .0012/钻 .0006, U稿 B.15 表 1 同值): 把散布矿从「到处都是」收成
   「要下井找」——y 带与簇体量一字不改, 减出的壁面可见密度由批 B 富脉/
   保底矿按设计落位补(全经 advTryOre) */
const ADV_ORES = [
  {id: B_COAL_ORE, yLo: 12, yHi: 20, sizeLo: 4, sizeHi: 8, p: 0.005, salt: 101},
  {id: B_IRON_ORE, yLo: 6, yHi: 16, sizeLo: 3, sizeHi: 5, p: 0.0016, salt: 211},
  {id: B_GOLD_ORE, yLo: 2, yHi: 10, sizeLo: 2, sizeHi: 3, p: 0.0012, salt: 311},
  {id: B_DIAMOND_ORE, yLo: 0, yHi: 5, sizeLo: 1, sizeHi: 2, p: 0.0006, salt: 411},
];
const ADV_TREES = 56; /* 橡树林目标棵数(候选按散列值排序取前 N, 空间无偏)——
  2026-10-27 扩容 160×160 后按面积比例上调(40×1.56≈56, 密度感不稀释) */

/* ---------- T5 家园核心圈新建场件(设计稿 §2.4): 家园广场/初始农田/畜牧围栏/圆石小径 ---------- */
/* 家园广场(§2.4 核心圈): 屋东 15×15 压平+圆石铺装——〔世界边界·T9〕home 三扇
   门阵退役(拍板 7: 边缘传送是去远征图的唯一入口)后, 广场是纯家园地标:
   q16 visit_plaza 触发矩形/植被建场避让照旧消费本矩形; 名字里的 GATE 是
   旧门阵沿革留档(改名将波及 q16 触发/避让/展馆/测试四方, 不值)。
   2026-10-27 用户拍板沿革: 广场东移 8 格(屋墙 x64 → 塔楼 x79) */
const ADV_GATE_PLAZA = advShift({
  x1: 78, x2: 92, z1: 74, z2: 88,
}, ['x1', 'x2'], ['z1', 'z2']);
/* 初始农田(§2.4 核心圈·屋南): 4×3 耕地+熟麦(点亮种子→小麦→面包教学第一环), 西缘 x1-1 列水路(从简) */
const ADV_FARM = advShift({x1: 59, x2: 62, z1: 86, z2: 88}, ['x1', 'x2'], ['z1', 'z2']);
/* 畜牧围栏(§2.4 核心圈·屋西): 原木柱角+木板栏一圈 2 高(台阶步进 ≤1.05 的牲畜翻不出,
   孩子踩东侧踏石两级可越), 栏内留草地(四畜在场内, F4 AI 零改动) */
const ADV_PEN = advShift({x1: 40, x2: 54, z1: 74, z2: 90}, ['x1', 'x2'], ['z1', 'z2']);
const ADV_PATH_EAST = {x1: 93, x2: 108, z1: 74, z2: 75}; /* 东段行(W1c-04 提名常量):
   内容坐标字面量本体——advShiftAll 派生像进 ADV_PATH(新对象, 本体不被改写),
   东向链接段装载期追加(见 ADV_EDGE_GEOM 求值之后)以它为源行, 免下标引用 */
const ADV_PATH = advShiftAll([ /* 圆石小径(§2.4 原则 2 动线成环): 门口↔广场↔农田 + 2026-10-27
   扩容延伸两段(广场→望塔/农田→花田——新元素入环, 方向引导不铺满), 2 宽走廊内
   (x+z) 偶数格间断铺圆石 */
  {x1: 62, x2: 77, z1: 76, z2: 77}, /* 门口段: 北门洞向东接广场西缘(广场东移后同步拉长) */
  {x1: 65, x2: 66, z1: 78, z2: 88}, /* 南下段: 贴屋东墙南下 */
  {x1: 63, x2: 66, z1: 87, z2: 88}, /* 西折段: 屋东南角西折接农田东缘 */
  ADV_PATH_EAST, /* 东段: 广场东缘向东指引望塔(矿业圈外侧)——内容 {x1: 93, x2: 108, z1: 74, z2: 75} */
  {x1: 60, x2: 61, z1: 89, z2: 110}, /* 南段: 农田南缘南下指引花田 */
], ['x1', 'x2'], ['z1', 'z2']);
/* 〔T-FOR-13〕屋西小径锚链(K 稿 B.1 小屋周边③/N-K12, 内容坐标 = 480 − 160):
   门口 (61,76) → 屋西 → 畜栏东门 → 农田西南角 (57,89), advBuildPath 同语言
   圆石铺装(锚间理想线逐点落床, 与 paths-core 斜段同式——间断铺跳写会让
   相邻写点距超 1) */
const ADV_WEST_PATH_ANCHORS = [[61, 76], [57, 77], [57, 84], [56, 85],
  [57, 88], [57, 89]].map(([x, z]) => [x + ADV_O.x, z + ADV_O.z]);
/* 〔T-FOR-13〕家区新件树禁区(K 稿 B.1~B.3; A.2 第三硬规则的植被接线点):
   核区树候选覆写新件格的拦截(建场序 树最后写)。矩形申报足迹 ±2 冠幅包络
   ⊆ t13 申报足迹 x[39,92]×z[56,106]; 灯柱 L3/L5/L6/L7/L8/L9 与 P2 贴足迹
   边缘, ±2 越界不申报(现网树位探针零冲突, 候选表确定性钉死); 西南路标石
   (76,89) 不设矩形: 树冠底 y27 恒高于石顶 y26, 且矩形会吞两棵保护核心橡树
   (77,91)(82,89)——滑翔落区差分零变化钉所系(K 稿 B.1 既有件不动) */
const ADV_HOME_LAMPS = [[83, 94], [74, 103], [48, 103], [74, 59],
  [83, 69], [56, 77], [67, 78], [67, 85], [56, 84], [63, 89], [79, 76]];
/* 灯柱位内圈 11 处(±2 包络合规者: L1/L2/L4/L10/L11/A/B/C/D/E/P1;
   L3/L5/L6/L7/L8/L9/P2 贴 t13 足迹边缘不申报) */
const ADV_HOME_KEEP_OUT = advShiftAll([
  {x1: 68, x2: 72, z1: 85, z2: 89}, /* 东畦+畦东水路+稻草人 */
  {x1: 55, x2: 56, z1: 86, z2: 88}, /* 西畦空耕 6 格 */
  {x1: 56, x2: 61, z1: 76, z2: 89}, /* 屋西小径锚链走廊 */
  {x1: 68, x2: 76, z1: 92, z2: 98}, /* 风车塔基+叶盘地面投影(核心橡树 (76,99) 在册不吞) */
].concat(ADV_HOME_LAMPS.map(([x, z]) => ({
  x1: x - 2, x2: x + 2, z1: z - 2, z2: z + 2,
}))), ['x1', 'x2'], ['z1', 'z2']);

/* ---------- 2026-10-27 扩容新增元素(主题五件, 坐标避让既有圈层) ----------
   世界 128→160 后东部/南部新敞出来的草甸, 五个POI 分主题落位:
   松林(东北·针叶林)/望塔(东·登高)/远古石阵(东南·夜景)/花田(南·花海)/
   南池(南·水景)。全部确定性建场(零 Math.random), 盐值 77xx/78xx/79xx 分层
   不踩既有散布; 压平/避让登记见 ADV_FLATS 与 advTreeBlocked */
const ADV_PINE = advShift({cx: 122, cz: 28, r: 15, n: 14, salt: 7701}, ['cx'], ['cz']); /* 松林: 云杉形针叶林
   (树形与雪原云杉同语言, 自持盐值), 橡树散布避让本圈 */
const ADV_TOWER = advShift({x: 114, z: 66}, ['x'], ['z']); /* 望塔: 7×7 石砖塔(室内红蓝羊毛内旋梯登顶)+顶平台宝箱,
   矿业圈东侧的高点地标 */
const ADV_STONES = advShift({cx: 126, cz: 106, r: 6, n: 8, salt: 7801}, ['cx'], ['cz']); /* 远古石阵: 苔石列石环 +
   中心灯块基座(夜间发光地标), 深险圈南侧 */
const ADV_MEADOW = advShift({cx: 72, cz: 126, r: 11, salt: 7901}, ['cx'], ['cz']); /* 花田: 蒲公英/雏菊密铺花海
   (~四成半列), 家园南侧的目的地 */
const ADV_POND = advShift({cx: 98, cz: 132, r: 5}, ['cx'], ['cz']); /* 南池: 小水泊(沙岸+沙底), 花田以东的南水景 */

/* ---------- 圈层高度场(T5, 设计稿 §2.4): SceneKit.heightAt 接入 ----------
   幅度按距小屋距离分环(核心圈 0 → 深险圈 ±3), 结构压平区并集回落 y24;
   坡度红线(全图相邻高差 ≤1)由 heightAt 的插值构造保证, 建场侧只消费不破坏 */
const ADV_RING = {CORE: 18, DEEP: 60}; /* 圈层距小屋半径界(§2.4 圈层表): ≤18 家园核心圈 · >60 深险圈 */
const ADV_HUT_C = {x: (ADV_HUT.x1 + ADV_HUT.x2) / 2, z: (ADV_HUT.z1 + ADV_HUT.z2) / 2}; /* 小屋中心: 圈层锚点 */
function advRingAmp(d) {/* 距小屋 d → 丘体幅度: 核心圈 0, 深险圈 3, 中间按距离阶梯(圈层越远丘越高) */
  if (d <= ADV_RING.CORE) return 0;
  if (d >= ADV_RING.DEEP) return 3;
  return Math.round((d - ADV_RING.CORE) / (ADV_RING.DEEP - ADV_RING.CORE) * 3);
}
const ADV_FLATS = [ /* 结构压平区清单(heightAt 的 flats 参数, 全部回落 base 0=y24)——
   与建场件足印一一对应(单测锁足印归 0): 湖盆/两坑口/山洞口/三巢丘 + T5 新增广场/农田/围栏
   + 2026-10-27 扩容新增望塔/石阵/南池(花田/松林走自然起伏, 花草随高度场扎根不压平) */
  {cx: ADV_LAKE.cx, cz: ADV_LAKE.cz, r: ADV_LAKE.r + 2}, /* 湖盆(含水岸) */
  {cx: ADV_PITS[0].cx, cz: ADV_PITS[0].cz, r: ADV_PITS[0].r + 4}, /* 煤坑口漏斗 */
  {cx: ADV_PITS[1].cx, cz: ADV_PITS[1].cz, r: ADV_PITS[1].r + 4}, /* 铁坑口漏斗 */
  {cx: ADV_CAVE.x2, cz: ADV_CAVE.zStart - 1, r: 12}, /* 山洞口小丘+敞廊(含隧道北端露天台阶) */
  {cx: ADV_NESTS[0].x, cz: ADV_NESTS[0].z, r: 8}, /* 近巢丘 */
  {cx: ADV_NESTS[1].x, cz: ADV_NESTS[1].z, r: 8}, /* 中巢丘 */
  {cx: ADV_NESTS[2].x, cz: ADV_NESTS[2].z, r: 8}, /* 远巢丘 */
  {cx: ADV_NESTS[3].x, cz: ADV_NESTS[3].z, r: 9}, /* 黑巢主巢丘+洞口敞廊(den-nest §2):
      丘 r5 比普通巢大一圈, 压平半径随之 9 */
  /* 〔改造 D3〕迁位普通巢旧址压平圆(K-09/K-10/K-11, 见 ADV_NEST_OLDSITE_FLAT_ROWS 注; 480-only 派生, 开发档空) */
  ...advNestOldSites().map((s) => ({cx: s.x, cz: s.z, r: 8})),
  {cx: (ADV_GATE_PLAZA.x1 + ADV_GATE_PLAZA.x2) / 2, /* 家园广场(T9 后纯地标) */
    cz: (ADV_GATE_PLAZA.z1 + ADV_GATE_PLAZA.z2) / 2, r: 12},
  {cx: (ADV_FARM.x1 + ADV_FARM.x2) / 2, cz: (ADV_FARM.z1 + ADV_FARM.z2) / 2, r: 5}, /* 农田+水路 */
  {cx: (ADV_PEN.x1 + ADV_PEN.x2) / 2, cz: (ADV_PEN.z1 + ADV_PEN.z2) / 2, r: 12}, /* 畜牧围栏 */
  {cx: ADV_TOWER.x, cz: ADV_TOWER.z, r: 20}, /* 望塔台地——深险圈丘陵带小半径压平会被
    16 格控制网格插值出 ±1 肩坡, 半径须 ≥16+结构外沿(沙漠神殿 r18 同口径) */
  {cx: ADV_STONES.cx, cz: ADV_STONES.cz, r: ADV_STONES.r + 14}, /* 石阵环场(同上口径) */
  {cx: ADV_POND.cx, cz: ADV_POND.cz, r: ADV_POND.r + 12}, /* 南池盆(同上口径, 保水面齐整) */
  /* T-FOR-13 风车压平区申报行(K 稿 B.3, 内容 (72,95) = 480 (232,255) =
     ADV_HUT_C + (11,14)): 不带 only480——规格在册两档一致。高度场消费面
     见 advFlats 注: 该域在自然高度场下已是核心圈平地 y24(圈层 amp 在
     d≤18 为 0, 塔基最远角 d=20.6 → amp=round(0.19)=0), 压平语义天然
     成立; 而 r10 压平圆在控制格高度场里的实际影响半径是 r+32(±16 渐变
     带 × 双线性邻域), 会把肩坡扰动泄进 t13 申报足迹外的野区(实测 426
     格差分泄漏)——故本行只作规格申报与可读性, 不入高度场消费面。 */
  {cx: 72 + ADV_O.x, cz: 95 + ADV_O.z, r: 10, specOnly: true},
  /* 〔改造 D1 §3.3〕地形件 16 圆(12 件), only480 + 行内 base 偏移: 圆心区整片抬到
     base(丘/台地 +2/+3)或压到 base(洼地 −2/−3), 四周由引擎既有 16 格渐变带过渡
     (相邻高差 ≤1 由插值构造保证); 表序即混合序(only480 行最后混合), 与既有行
     圆心距 ≥40 两域不相交。内容坐标书写 = 世界 − 160; 开发档经 advFlats 滤除。 */
  {cx: 159 + ADV_O.x, cz: 16 + ADV_O.z, r: 6, base: 3, only480: true}, /* L1 松岭 a: 外环东段翻岭 */
  {cx: 159 + ADV_O.x, cz: 36 + ADV_O.z, r: 6, base: 3, only480: true}, /* L1 松岭 b */
  {cx: -42 + ADV_O.x, cz: 26 + ADV_O.z, r: 7, base: 2, only480: true}, /* L2 桦台: 外环西北段台地 */
  {cx: 102 + ADV_O.x, cz: 184 + ADV_O.z, r: 8, base: -2, only480: true}, /* L3 南洼: 外环南段 */
  {cx: 52 + ADV_O.x, cz: -56 + ADV_O.z, r: 6, base: 3, only480: true}, /* L4 垭口前坡 a: 北径翻岭回头点 */
  {cx: 66 + ADV_O.x, cz: -56 + ADV_O.z, r: 6, base: 3, only480: true}, /* L4 垭口前坡 b */
  {cx: 72 + ADV_O.x, cz: -76 + ADV_O.z, r: 8, base: -3, only480: true}, /* L5 北岭洼地: 北径东侧 */
  {cx: 150 + ADV_O.x, cz: -80 + ADV_O.z, r: 7, base: 2, only480: true}, /* L6 松林台地: 北岭湖以东 */
  {cx: 130 + ADV_O.x, cz: 252 + ADV_O.z, r: 8, base: 3, only480: true}, /* L7 沙线台地: 往沙线最后一道高台 */
  {cx: 36 + ADV_O.x, cz: 244 + ADV_O.z, r: 8, base: -2, only480: true}, /* L8 沙线洼地: 旱梯田东北 */
  {cx: -90 + ADV_O.x, cz: -56 + ADV_O.z, r: 5, base: 2, only480: true}, /* L9 雾沼岭 a: 往沼泽门去的岭 */
  {cx: -90 + ADV_O.x, cz: -40 + ADV_O.z, r: 5, base: 2, only480: true}, /* L9 雾沼岭 b */
  {cx: 222 + ADV_O.x, cz: 4 + ADV_O.z, r: 7, base: 2, only480: true}, /* L10 镇郊台: 镇郊田野里的高台 */
  {cx: 232 + ADV_O.x, cz: 108 + ADV_O.z, r: 8, base: -2, only480: true}, /* L11 东南洼: 东径以南 */
  {cx: -48 + ADV_O.x, cz: 208 + ADV_O.z, r: 5, base: 3, only480: true}, /* L12 西南岭 a: 石冢以北 */
  {cx: -48 + ADV_O.x, cz: 224 + ADV_O.z, r: 5, base: 3, only480: true}, /* L12 西南岭 b */
];
let advFlatsView = null; /* 压平按档视图缓存(advNoiseAt 每格调一次, 建场期约百万次——
    装载后首次调用一次求值; 缓存键 = ADV_FLATS.length, 表 push 新行即重算) */
let advFlatsViewLen = -1;
function advFlats() {/* 压平清单按档视图(纯函数, T-FOR-09): only480 行仅生产
   默认档(advOnlyProdTier)保留——现状表零 only480 行, 行为恒等(SNAP_160 七
   场景锁兜底); R-G4: 非 480 档滤除 only480 行, 防 320² 近圈被压出一串圆;
   specOnly 行(T-FOR-13)为规格申报行, 不进高度场消费(理由见 ADV_FLATS 行注)。〔改造 D1 §3.2〕视图缓存: 装载后首次调用一次求值(advNoiseAt 每格
    调一次, 建场期约百万次), 返回共享只读数组, 调用方不得改写; 表 push 新行(长度变)即重算 */
  if (advFlatsViewLen !== ADV_FLATS.length) {
    const view = ADV_FLATS.filter((f) => (!f.only480 || advOnlyProdTier()) && !f.specOnly);
    /* 〔T-FOR-13〕K 稿 B.3 字面行镜像(仅回归档): K 稿申报 {cx:232, cz:255, r:10}
       为 480 世界系坐标——「480 世界系坐标的高度场查询」在回归档同样命中
       (两档一致性, K03-c 探针)。160² 档镜像圆全在界外(world 232/255 > 160),
       建场零格子效应零差分; 240/320 档无此查询语义, 不派发(野区零扰动)。 */
    if (ADV_O.x === 0) view.push({cx: 232, cz: 255, r: 10});
    advFlatsView = view;
    advFlatsViewLen = ADV_FLATS.length;
  }
  return advFlatsView;
}
function advLandformSiteOk(x, z) {/* 地形件零影响判据(纯函数, 施工自检用, 改造 D1
    §3.5/§6.1 #7): 真 = (x,z) 的四个角控制格都不落在任一在档地形件(base 行)的
    r+16 渐变带内(控制格寻址与 SceneKit.heightAt 同式), 且不在 scope 'landform'/'all'
    的 K 条目内——足印内逐格为真 ⇒ advHeightAt 与地形件前基线逐格相等。
    D2/D3 新件落位自检用。 */
  if (advKeepoutHit(x, z, 'landform', 'any')) return false;
  const ox = ADV_O.x; const oz = ADV_O.z;
  const i = Math.floor((x - ox) / 16); const j = Math.floor((z - oz) / 16);
  for (const f of ADV_FLATS) {
    if (f.base === undefined || f.specOnly) continue;
    if (f.only480 && !advOnlyProdTier()) continue;
    for (const [ci, cj] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) {
      if (Math.hypot(ci * 16 + ox - f.cx, cj * 16 + oz - f.cz) < f.r + 16) return false;
    }
  }
  return true;
}
function advNewlandRampAt(x, z, g) {/* 升坡形态屏障纯剖面(私有单源, W4-03):
   advNewlandRim 与补平建表基路径(advFootBuildTable)共吃同一公式——建表
   走本私有名不经 advNewlandRim/advHeightAt 按名调用面(vm 改写坑, 拆解
   §11 探针坑; 改体一处同源两处生效)。逐格纯函数: 只读装载期常量 */
  if (advInCore(x, z)) return 0;
  if (z <= g.north.rect.z2 || z >= g.south.rect.z1 ||
      x <= g.west.rect.x2 || x >= g.east.rect.x1) return 0;
  const w = ADV_NEWLAND.rimW; const h = ADV_NEWLAND.rimH;
  const gap = ADV_NEWLAND.rimGap;
  const pass = ADV_NEWLAND.rimPass;
  const endW = ADV_NEWLAND.rimEnd;
  const gates = g.homeGates;
  /* 四向环带归属(e = 到本向带内缘的距离 ∈ (0, rimW]) */
  const eN = z - (g.north.rect.z2 + 1);
  const eS = g.south.rect.z1 - z;
  const eW = x - (g.west.rect.x2 + 1);
  const eE = g.east.rect.x1 - x;
  const inN = eN > 0 && eN <= w; const inS = eS > 0 && eS <= w;
  const inW = eW > 0 && eW <= w; const inE = eE > 0 && eE <= w;
  if (!inN && !inS && !inW && !inE) return 0;
  /* 纯剖面(山脊形, R1 中段定稿: 0 1 1 2 2 2 3 3 3 2 2 2 1 1 0 0, e = 1..rimW) */
  const prof = (e) => Math.round(h * (1 - Math.abs(2 * e - w) / w));
  /* 两处升坡系数(稿 §2.5 参考算法: 岭高 = round(纯剖面 × 端头系数 × 沿边系数)):
     垭口——到本向门轴沿边距离 a ≤ gap 系数 0(走廊全环深 0), a ≥ gap + pass
     系数 1, 中间线性; 端头——到本向环带端头的沿边距离 b(两端取近) ≤ 0 系数 0,
     b ≥ rimEnd 系数 1, 中间线性(端头格 b = 0 系数 0, 岭脚没入相邻带) */
  const passF = (a) => a <= gap ? 0 : (a >= gap + pass ? 1 : (a - gap) / pass);
  const endF = (b) => b <= 0 ? 0 : (b >= endW ? 1 : b / endW);
  /* 沿边端头距离: 北/南环沿边坐标 = x, 西/东环 = z, 两端取近
     (西端 d = 0 在首格; 东端末格 d = 1——endF(1) = 1/rimEnd 配 prof 顶
     同样起坡归 0, 端头格加高恒 0 两侧同义) */
  const xEnd = Math.min(x - (g.west.rect.x2 + 1), g.east.rect.x1 - x);
  const zEnd = Math.min(z - (g.north.rect.z2 + 1), g.south.rect.z1 - z);
  /* 各向独立算, 交叠取 max(屏障不因双环降高); 东向主路两行(openZ)系数恒 0
     全环深(主路穿垭口而过, 走廊结构面 R5/R6) */
  let r = 0;
  let v;
  if (inN) {
    v = Math.round(prof(eN) * endF(xEnd) * passF(Math.abs(x - gates.north.px))); if (v > r) r = v;
  }
  if (inS) {
    v = Math.round(prof(eS) * endF(xEnd) * passF(Math.abs(x - gates.south.px))); if (v > r) r = v;
  }
  if (inW) {
    v = Math.round(prof(eW) * endF(zEnd) * passF(Math.abs(z - gates.west.pz))); if (v > r) r = v;
  }
  if (inE && z !== g.east.openZ[0] && z !== g.east.openZ[1]) {
    v = Math.round(prof(eE) * endF(zEnd) * passF(Math.abs(z - gates.east.pz))); if (v > r) r = v;
  }
  return r;
}
function advNewlandRim(x, z, g = ADV_EDGE_GEOM) {/* 最外地形屏障(逐格纯函数,
   W1c-03 蓝本 §4.6; W4-03 屏障完整形态改体不改约——U3+U4 合稿 §2.5 表
   RIM-F): 对新区格(非 core、非带矩形)给山脊形额外高度, 公式体在私有单源
   advNewlandRampAt(本壳保签名/缺省 g = ADV_EDGE_GEOM/纯函数性质不变)。
   中段(两处升坡系数都为 1 的格)纯剖面逐格不变(R1 锁); 垭口(R2): 走廊由
   「直切归零」改沿边乘升坡系数——走廊格与东向主路两行全环深恒 0, 自走廊
   边起 rimPass 格内逐格差 ≤1 升到满高(路堑式门洞两壁收顺); 端头(R3): 自
   环带端头起 rimEnd 格内逐格差 ≤1 升到满高, 端头格加高 0(直面收顺)。
   坡脚高差 2 邻对的收顺不在本函数(逐格纯函数看不了邻格)——另立
   advNewlandFoot 建场期表项, advHeightAt 加第三项。约束(稿): rimW ≥ 2·rimH
   (纯剖面相邻差 ≤1, 既有行为锁)、rimPass ≥ rimH、rimEnd ≥ rimH(F-1/F-2
   行为断言钉)。core 与带矩形内恒 0(带建场件 top 不受影响; 160² 全域
   ⊆ core ∪ 带 → 恒 0, 快照零漂移; 缺省 g 调用期解析) */
  return advNewlandRampAt(x, z, g);
}

/* ---------- 〔world-tuning·W4-03〕坡脚补平项(U3+U4 合稿 §2.5 表 RIM-F R4):
   屏障带内非垭口格的坡脚高差 2 邻对收顺(触屏自动跳上得去, 不横走找路)。
   补平要看邻格, 而 advNewlandRim 是逐格纯函数——落位 = **建场期惰性算一张
   表**(首次问到时建, **兼作高度缓存**: 表覆盖格的噪声此后不再算, 一次建场
   净增 ≈ 0, 同页重建复用; 不兼做就是每次建场白付一遍屏障带噪声 480² 约
   365ms, 附录 C3)。域 = 屏障带内非垭口格(走廊格与东向主路两行一律不动
   ——落点区与走廊形状由 R5/R6 钉死, 补平不能把它们填掉)。算法 = 可升可降
   不动点(稿参考做法): 每轮固定扫描序(z 外 x 内), 有邻居高 2 先升 1, 升不了
   (低的那格是垭口格)再降 1; 每格 |补平项| ≤ 1(上限钉绝对值——升过的格可以
   再降回去, 不限改动次数); 迭代到无高差 2 邻对或轮数上限停住——**不收敛不
   抛错**(建场路径抛错 = 闪退红线), 留可观测计数(advNewlandFootStats)。
   输入只许装载期常量(ADV_NEWLAND/ADV_EDGE_GEOM/WORLD_W/WORLD_D/ADV_O/
   ADV_FLATS), 不读方块状态(白闪重建/存档重放/孩子挖洞都会改方块); 运行期
   改槽不在契约内(测试要改槽开新上下文)。确定性: 固定扫描序 → 同值跨调用
   跨建场、与询问先后无关。rimFoot = 0 恒 0 且不建表(调用期判, 降级开关)。
   恒 0 域: core 与带矩形内、屏障带外、垭口格、160² 全图(屏障带为空)。
   建表基底走不含补平项的私有路径(advNoiseAt + advNewlandRampAt), **不自
   嵌套调 advHeightAt**(原函数体按名调用会被 vm 改写坑, 拆解 §11)。 ---------- */
let advFootTab = null; /* 补平表(惰性建): {h, has, delta, stats} — 全图尺寸
   Uint8/Int8Array 各一张(480² 合计约 675KiB, 只存屏障带是后续优化不是契约);
   h[has 格] = 最终高度(噪声+升坡+补平)兼 advHeightAt 缓存, delta = 补平项 */
function advNoiseAt(x, z) {/* 圈层丘体噪声项(私有, 单源): advHeightAt 与补平
   建表共用的同一表达式(抽函数防两处漂移); ‖0 把 Math.round 负零归一 +0
   (strictEqual 语义/档一致性), 与 advHeightAt 原式逐字节同值 */
  return SceneKit.heightAt(x, z, {salt: 3305, base: 0, flats: advFlats(), org: ADV_O,
    amp: (i, j) => advRingAmp(Math.hypot(
        i * 16 + ADV_O.x - ADV_HUT_C.x, j * 16 + ADV_O.z - ADV_HUT_C.z))}) || 0;
}
function advFootBuildTable() {/* 建表(装载期常量 → 确定性不动点): 域标记 →
   域+四邻覆盖基底(噪声+升坡, 私有路径) → 可升可降迭代 → 表兼缓存 */
  const W = WORLD_W; const D = WORLD_D; const g = ADV_EDGE_GEOM;
  const w = ADV_NEWLAND.rimW; const gap = ADV_NEWLAND.rimGap;
  const gates = g.homeGates;
  const z2 = g.north.rect.z2; const z1 = g.south.rect.z1;
  const x2 = g.west.rect.x2; const x1 = g.east.rect.x1;
  const road1 = g.east.openZ[0]; const road2 = g.east.openZ[1];
  const total = W * D;
  const dom = new Uint8Array(total); /* 补平域: 新区 ∩ 屏障带 ∩ 非垭口格 */
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      if (z <= z2 || z >= z1 || x <= x2 || x >= x1 || advInCore(x, z)) continue;
      const eN = z - (z2 + 1); const eS = z1 - z;
      const eW = x - (x2 + 1); const eE = x1 - x;
      const inN = eN > 0 && eN <= w; const inS = eS > 0 && eS <= w;
      const inW = eW > 0 && eW <= w; const inE = eE > 0 && eE <= w;
      if (!inN && !inS && !inW && !inE) continue;
      /* 垭口格(任一命中向的走廊或东向主路两行)一律不动(R5/R6 结构面) */
      if ((inN && Math.abs(x - gates.north.px) <= gap) ||
          (inS && Math.abs(x - gates.south.px) <= gap) ||
          (inW && Math.abs(z - gates.west.pz) <= gap) ||
          (inE && (Math.abs(z - gates.east.pz) <= gap || z === road1 || z === road2))) continue;
      dom[z * W + x] = 1;
    }
  }
  const has = new Uint8Array(total); /* 缓存覆盖位: 域 + 四邻(迭代要读邻格高度) */
  const H = new Int8Array(total); /* 工作高度(基底起, 迭代原地改; 覆盖格终值 = 最终高度) */
  const delta = new Int8Array(total); /* 补平项(域内格 −1/0/+1, 域外恒 0) */
  const seed = (x, z) => {/* 覆盖一格: 基底 = 噪声 + 升坡纯剖面(私有路径, 不经
      advHeightAt/advNewlandRim 按名面) */
    if (x < 0 || x >= W || z < 0 || z >= D) return;
    const i = z * W + x;
    if (has[i]) return;
    has[i] = 1;
    H[i] = advNoiseAt(x, z) + advNewlandRampAt(x, z, g);
  };
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      if (!dom[z * W + x]) continue;
      seed(x, z); seed(x - 1, z); seed(x + 1, z); seed(x, z - 1); seed(x, z + 1);
    }
  }
  /* 可升可降迭代(稿参考做法 + 探针 tw4-rimfoot-probe 同款): 先看能不能升
     (有邻居高 2 抬 1), 升不了再降 1; 固定扫描序(z 外 x 内)保确定性;
     轮数上限到顶停住不抛错, 收敛与否进 stats(归零由测试断言 F-3/F-4) */
  const MAX_ROUNDS = 60;
  let changed = 1; let rounds = 0; let raised = 0; let lowered = 0;
  for (rounds = 0; rounds < MAX_ROUNDS && changed > 0; rounds++) {
    changed = 0;
    for (let z3 = 0; z3 < D; z3++) {
      for (let x3 = 0; x3 < W; x3++) {
        const i = z3 * W + x3;
        if (!dom[i]) continue;
        let hi = -99; let lo = 99; let j;
        if (x3 + 1 < W) {
          j = i + 1; if (H[j] > hi) hi = H[j]; if (H[j] < lo) lo = H[j];
        }
        if (x3 > 0) {
          j = i - 1; if (H[j] > hi) hi = H[j]; if (H[j] < lo) lo = H[j];
        }
        if (z3 + 1 < D) {
          j = i + W; if (H[j] > hi) hi = H[j]; if (H[j] < lo) lo = H[j];
        }
        if (z3 > 0) {
          j = i - W; if (H[j] > hi) hi = H[j]; if (H[j] < lo) lo = H[j];
        }
        /* 先看能不能升(有邻居高 2 抬 1), 升不了再降 1 */
        if (hi >= H[i] + 2 && delta[i] < 1) {
          H[i]++; delta[i]++; raised++; changed++;
        } else if (lo <= H[i] - 2 && delta[i] > -1) {
          H[i]--; delta[i]--; lowered++; changed++;
        }
      }
    }
  }
  let touched = 0; let upCells = 0; let downCells = 0;
  for (let i = 0; i < total; i++) {
    if (delta[i] !== 0) {
      touched++; if (delta[i] > 0) upCells++; else downCells++;
    }
  }
  advFootTab = {h: H, has, delta, stats: {
    rounds: changed > 0 ? rounds + 1 : rounds, /* 到上限仍动 = 未收敛, 记实跑轮数 */
    raised, lowered, touched, up: upCells, down: downCells,
    converged: changed === 0, domain: dom.reduce((s, v) => s + v, 0),
  }};
}
function advNewlandFoot(x, z) {/* 坡脚补平项(值域 {−1, 0, +1}): 建场期惰性建表
   (首问即建, 兼 advHeightAt 高度缓存), rimFoot = 0 时恒 0 且不建表(调用期判
   ——降级开关, 含表已建的上下文里翻 0 的读法)。恒 0 域见段头注(core 与带
   矩形内/屏障带外/垭口格/160² 全图); 越界坐标防御性归 0(域外恒 0 的自然
   延伸), 正常消费面全在图内 */
  if (!ADV_NEWLAND.rimFoot) return 0;
  if (advFootTab === null) advFootBuildTable();
  if (x < 0 || x >= WORLD_W || z < 0 || z >= WORLD_D) return 0;
  return advFootTab.delta[z * WORLD_W + x];
}
function advNewlandFootStats() {/* 只读观测面(回执/运维读数): 建表迭代计数
   (轮数/升/降格次/动格数/收敛与否/域格数); 未建表(尚无询问或 rimFoot = 0)
   返回 null。返回浅拷贝, 调用方改不动内部表 */
  if (advFootTab === null) return null;
  const s = advFootTab.stats;
  return {rounds: s.rounds, raised: s.raised, lowered: s.lowered, touched: s.touched,
    up: s.up, down: s.down, converged: s.converged, domain: s.domain};
}
function advHeightAt(x, z) {/* 表面高度偏移(相对 ADV_GROUND): 圈层丘体 + 结构压平并集。
  amp 通道按控制格(16×16 格心)距小屋取圈层幅度; 建场件与树/草丛/花共用的唯一高度权威。
  〔world-tuning·W1c-02a〕org=ADV_O: 噪声吃内容坐标; amp 回调拿到的是**内容**
  控制格下标(i/j), 距小屋要换算世界——控制格世界位 = i·16+ADV_O.x, 小屋中心
  ADV_HUT_C 是平移后的世界坐标表(160² 时 ADV_O 零向量, 数学恒等)。
  〔world-tuning·W1c-03〕+ advNewlandRim: 最外地形屏障项——160² 全域
  ⊆ core ∪ 带, rim 恒 0 返回值逐字节不变(快照锁兜); 非默认档新区格山脊形抬升。
  〔world-tuning·W4-03〕+ advNewlandFoot: 坡脚补平项(表 RIM-F R4)——160² 与
  rimFoot = 0 恒 0; 非默认档首次问到时惰性建补平表并兼作高度缓存(表覆盖格
  噪声此后不再算, 附录 C3), 表覆盖格直读终值(= 噪声+升坡+补平, 与下方三
  项和同式同值, 噪声负零归一在 advNoiseAt 同款 ‖0)。仍是唯一高度权威,
  调用点零改动; 测试桩 advHeightAt = () => 0 照旧有效(整函数绑定替换,
  不经本表)。 */
  const t = advFootTab;
  if (t !== null && x >= 0 && x < WORLD_W && z >= 0 && z < WORLD_D) {
    const i = z * WORLD_W + x;
    if (t.has[i]) return t.h[i]; /* 表覆盖格: 建表期已按同式算好, 兼缓存 */
  }
  return advNoiseAt(x, z) +
    advNewlandRim(x, z) +
    advNewlandFoot(x, z);
}

/* ============================================================
   地形生成 — 全部确定性(SceneKit.rand/hashRand 散布, 零 Math.random)
   ============================================================ */
function advBaseTerrain() {/* 草原地层随圈层高度场(T5): 表面 y=24+advHeightAt 处草 /
  下 4 层泥 / 再下石头——丘体起伏来自 SceneKit.heightAt, 建场侧零随机数 */
  for (let x = 0; x < WORLD_W; x++) {
    for (let z = 0; z < WORLD_D; z++) {
      const top = ADV_GROUND + advHeightAt(x, z);
      for (let y = 0; y <= top - 5; y++) setBlockRaw(x, y, z, 3);
      for (let y = top - 4; y < top; y++) setBlockRaw(x, y, z, 2);
      setBlockRaw(x, top, z, 1);
    }
  }
}

function advBuildLake() {/* 湖: 水面齐草地 + 沙底 + 黏土层 2~3 格厚(§3.5 红砖链源头) */
  const L = ADV_LAKE;
  for (let x = L.cx - L.r; x <= L.cx + L.r; x++) {
    for (let z = L.cz - L.r; z <= L.cz + L.r; z++) {
      const d = Math.hypot(x - L.cx, z - L.cz);
      if (d > L.r) continue;
      if (d < L.r - 1.2) {/* 湖心: 水 + 沙底 + 湖底黏土 */
        setBlockRaw(x, ADV_GROUND, z, B_WATER);
        setBlockRaw(x, ADV_GROUND - 1, z, 8);
        const clayT = 2 + (advContentRand(x, z, 31) > 0.5 ? 1 : 0); /* 2~3 格(黏土掷点吃内容坐标, W1c-02a) */
        for (let y = ADV_GROUND - 2; y > ADV_GROUND - 2 - clayT; y--) setBlockRaw(x, y, z, B_CLAY);
      } else {/* 沙岸 */
        setBlockRaw(x, ADV_GROUND, z, 8);
        setBlockRaw(x, ADV_GROUND - 1, z, 8);
      }
    }
  }
}

function advOreCluster(x, y, z, o) {/* 小簇随机游走(每步沿一轴 ±1, 只镶进石头)。
  掷点吃内容坐标(advContentRand, W1c-02a): 种子点内容坐标同格 → 游走轨迹逐值协变 */
  const n = o.sizeLo + Math.floor(advContentRand(x, z, o.salt + 2) * (o.sizeHi - o.sizeLo + 1));
  let cx = x; let cy = y; let cz = z;
  for (let k = 0; k < n; k++) {
    advTryOre(cx, cy, cz, o.id);
    const r = advContentRand(x + k * 13, z + k * 7, o.salt + 3 + k);
    const sgn = advContentRand(x - k * 11, z + k * 17, o.salt + 53 + k) > 0.5 ? 1 : -1;
    const axis = Math.floor(r * 3);
    if (axis === 0) cx = Math.max(1, Math.min(WORLD_W - 2, cx + sgn));
    else if (axis === 1) cy = Math.max(o.yLo, Math.min(o.yHi, cy + sgn)); /* 钳回矿带 */
    else cz = Math.max(1, Math.min(WORLD_D - 2, cz + sgn));
  }
}
function advScatterOres() {/* 种子点散布: 每列按密度掷种子, 深度带内取 y。
  掷点吃内容坐标(advContentRand, W1c-02a): 循环走世界格, 散列锚内容格——
  大图全域铺矿且核区逐列与 160² 平移协变(蓝本 §4.5(b)) */
  for (const o of ADV_ORES) {
    for (let x = 1; x < WORLD_W - 1; x++) {
      for (let z = 1; z < WORLD_D - 1; z++) {
        if (advContentRand(x, z, o.salt) < 1 - o.p) continue;
        const y = o.yLo + Math.floor(advContentRand(x, z, o.salt + 1) * (o.yHi - o.yLo + 1));
        advOreCluster(x, y, z, o);
      }
    }
  }
}

function advBuildPit(p) {/* 露天矿坑: 阶梯漏斗坑(每级 1 格深)挖到目标层, 坑壁矿化; 每级恰 1 格 = 跳跃可登, 上得来(修复: 曾为 2 格级只下不上) */
  for (let dx = -p.r; dx <= p.r; dx++) {
    for (let dz = -p.r; dz <= p.r; dz++) {
      const d = Math.hypot(dx, dz);
      if (d > p.r) continue;
      const depth = Math.floor(p.r - d);
      const floorY = Math.max(p.floor, ADV_GROUND - depth);
      const x = p.cx + dx; const z = p.cz + dz;
      for (let y = floorY + 1; y <= ADV_GROUND + 2; y++) setBlockRaw(x, y, z, 0); /* 挖空漏斗 */
      for (let y = Math.max(1, floorY - 2); y <= floorY; y++) setBlockRaw(x, y, z, 3); /* 露岩阶梯面 */
    }
  }
  for (let dx = -p.r; dx <= p.r; dx++) {/* 矿化: 坑内暴露的石头按确定性概率镶矿 */
    for (let dz = -p.r; dz <= p.r; dz++) {
      if (Math.hypot(dx, dz) > p.r) continue;
      for (let y = p.floor - 2; y <= ADV_GROUND; y++) {
        if (y < p.ore.yLo || y > p.ore.yHi) continue;
        if (getBlock(p.cx + dx, y, p.cz + dz) !== 3) continue;
        if (advContentRand(p.cx + dx, p.cz + dz, p.ore.salt) < 0.65) continue; /* 坑壁矿化掷点吃内容坐标
            (p.cx 是 advShift 后的世界坐标, W1c-02a: 核区建场件坐标散列内容化) */
        advTryOre(p.cx + dx, y, p.cz + dz, p.ore.id);
      }
    }
  }
}

const advOreSpots = []; /* 矿位白名单(生态恢复 C 通道, docs/eco-recovery-design.md §3):
  建场期 advTryOre 逐位记录——回填只认这份清单(插件「位置记录」套路, 调研稿 §10),
  玩家建筑不在其中天然免疫; 同 seed 同清单, 进场由壳 advBuildScene 清空重建, 零存档 */
function advOreSpotsReset() {
  advOreSpots.length = 0;
}

function advTryOre(x, y, z, id) {/* 只镶进石头 + 矿位记账(白名单唯一写入点, 四处布点
  主矿带/坑壁/洞壁/固定钻全收口在此) */
  if (getBlock(x, y, z) === 3) {
    setBlockRaw(x, y, z, id);
    advOreSpots.push({x, y, z, id});
  }
}
function advBuildCave() {/* 山洞: 洞口小丘 + 2 宽台阶隧道 y23→y3 向南深潜 + 深处穴室(镶钻);
  T5 洞口挪北边缘——小丘坐在隧道北端(zStart-2)上方, 敞廊朝南(面向来路), 穴室在最深南端 */
  const c = ADV_CAVE;
  /* 洞口小丘(石芯泥皮): 让"山洞入口"在地表上读得出来 */
  const mcx = c.x2; const mcz = c.zStart - 2;
  for (let dx = -3; dx <= 3; dx++) {
    for (let dz = -3; dz <= 3; dz++) {
      const d = Math.hypot(dx, dz);
      if (d > 3) continue;
      const h = d < 0.8 ? 4 : (d < 1.8 ? 3 : (d < 2.9 ? 2 : 1));
      for (let y = 25; y <= ADV_GROUND + h; y++) setBlockRaw(mcx + dx, y, mcz + dz, y === ADV_GROUND + h ? 2 : 3);
    }
  }
  SceneKit.fill(c.x1, 22, mcz, c.x2, 27, mcz + 3, 0); /* 南侧敞廊: 翻进洞口不用挖(与隧道口 zStart..zStart+1 合并敞开) */
  /* 台阶隧道: 每步 z+1·y-1(向南深潜), 洞身+头顶净空 4 高, 垫底防漏 */
  for (let i = 0; i <= c.steps; i++) {
    const z = c.zStart + i;
    const y = c.y0 - i;
    for (let x = c.x1; x <= c.x2; x++) {
      for (let yy = y; yy <= y + 3; yy++) setBlockRaw(x, yy, z, 0);
      if (getBlock(x, y - 1, z) === 0) setBlockRaw(x, y - 1, z, 3);
    }
    /* 沿途矿带(可见性教学): 铁带每 3 步 · 金带每 4 步 · 钻带每 5 步镶两侧洞壁 */
    for (const wx of [c.x1 - 1, c.x2 + 1]) {
      if (y >= 6 && y <= 16 && i % 3 === 1) advTryOre(wx, y, z, B_IRON_ORE);
      if (y >= 2 && y <= 10 && i % 4 === 2) advTryOre(wx, y, z, B_GOLD_ORE);
      if (y <= 5 && i % 5 === 4) advTryOre(wx, y, z, B_DIAMOND_ORE);
    }
  }
  /* 深处穴室(5×5, y2~5 掏空): 底板镶保底钻石(仪式感预演, 任务第 12 步的目的地) */
  SceneKit.fill(c.x1 - 2, 1, c.zEnd - 2, c.x2 + 1, 1, c.zEnd + 2, 3);
  SceneKit.fill(c.x1 - 2, 2, c.zEnd - 2, c.x2 + 1, 5, c.zEnd + 2, 0);
  advTryOre(c.x1 - 2, 1, c.zEnd - 2, B_DIAMOND_ORE);
  advTryOre(c.x2 + 1, 1, c.zEnd + 2, B_DIAMOND_ORE);
  advTryOre(c.x1, 1, c.zEnd, B_DIAMOND_ORE);
  /* 〔T-FOR-14〕山洞口地表组(K 稿 B.8, 内容坐标书写, 写块经 ADV_O 平移):
     ① 东侧阶 2 格——(63,24,12) 掏空+(63,23,12) 换圆石(站 24)、(63,24/23,11)
     掏空+(63,22,11) 换圆石(站 23), 自 (63,13) 站 25 一格级下到 (62,11) 站 22
     (西折一步), 双向可走; ② 削 1 格泥皮 (59,25,8) 写 0(露草皮, 2 宽北径贴丘
     而过)。带档门 advBandHitAt: 足迹压 160² 北带矩形(z≤23), 每格写前过门
     命中即跳过——160² 整组不生成(E-8 同族: U 侧硐道掏面/T15 引导物同门),
     非带档 240²+ 照建; 门坐标吃世界坐标(内容+ADV_O)。直写不记账(T15 路碑
     先例): 本组格零 advTryOre 零宝箱账 */
  for (const [cx, cy, cz] of [[63, 24, 12], [63, 24, 11], [63, 23, 11]]) {
    if (!advBandHitAt(cx + ADV_O.x, cz + ADV_O.z)) {
      setBlockRaw(cx + ADV_O.x, cy, cz + ADV_O.z, 0);
    }
  }
  for (const [cx, cy, cz] of [[63, 23, 12], [63, 22, 11]]) {
    if (!advBandHitAt(cx + ADV_O.x, cz + ADV_O.z)) {
      setBlockRaw(cx + ADV_O.x, cy, cz + ADV_O.z, 4);
    }
  }
  if (!advBandHitAt(59 + ADV_O.x, 8 + ADV_O.z)) {
    setBlockRaw(59 + ADV_O.x, 25, 8 + ADV_O.z, 0);
  }
}

function advCavePostPaths() {/* 〔T-FOR-14〕山洞口地表组后写收口(B.8 vs G.1 环8 共格仲裁):
  东侧阶掏面格 (63,24,11) 与内环W环8 路床((x+z) 偶格间断铺)共格——床写者在
  advBuildPaths(序位在本收口之前)会回填 y24 圆石, 把 B.8 的 1 格级台阶眼
  又填平; 本收口在路网之后按 B.8 终态重申整组(T-FOR-13 advBuildHomeMill
  「共格须后写」同款先例: 规格优先格后写取胜), 写格与写值同 advBuildCave
  的申报组, 带档门同门(160² 门关零写入), 幂等重申共格外格零差分 */
  for (const [cx, cy, cz] of [[63, 24, 12], [63, 24, 11], [63, 23, 11]]) {
    if (!advBandHitAt(cx + ADV_O.x, cz + ADV_O.z)) {
      setBlockRaw(cx + ADV_O.x, cy, cz + ADV_O.z, 0);
    }
  }
  for (const [cx, cy, cz] of [[63, 23, 12], [63, 22, 11]]) {
    if (!advBandHitAt(cx + ADV_O.x, cz + ADV_O.z)) {
      setBlockRaw(cx + ADV_O.x, cy, cz + ADV_O.z, 4);
    }
  }
  if (!advBandHitAt(59 + ADV_O.x, 8 + ADV_O.z)) {
    setBlockRaw(59 + ADV_O.x, 25, 8 + ADV_O.z, 0);
  }
}

function advBuildHut() {/* 出生小屋: 原木角柱+木板墙/顶/地+檐板一圈(下半砖), 东窗玻璃板+
  窗台上半砖, 北门洞正对出生点; 站点件不送(T-W6a C11 檐板/东窗/窗台) */
  const h = ADV_HUT;
  SceneKit.fill(h.x1, ADV_GROUND, h.z1, h.x2, ADV_GROUND, h.z2, 6); /* 室内地板与草地齐平 */
  for (const cn of [[h.x1, h.z1], [h.x2, h.z1], [h.x1, h.z2], [h.x2, h.z2]]) {
    SceneKit.fill(cn[0], 25, cn[1], cn[0], 27, cn[1], 5); /* 角柱 y25~27(y28 留给屋顶, 与树干可区分) */
  }
  for (const y of [25, 26, 27]) {
    SceneKit.fill(h.x1 + 1, y, h.z1, h.x2 - 1, y, h.z1, 6);
    SceneKit.fill(h.x1 + 1, y, h.z2, h.x2 - 1, y, h.z2, 6);
    SceneKit.fill(h.x1, y, h.z1 + 1, h.x1, y, h.z2 - 1, 6);
    SceneKit.fill(h.x2, y, h.z1 + 1, h.x2, y, h.z2 - 1, 6);
  }
  SceneKit.fill(h.x1, 28, h.z1, h.x2, 28, h.z2, 6); /* 木板平顶 */
  /* 檐板(T-W6a C11, DB-L1): 盒外扩一格的 9×9 外圈 32 格, y28 下半砖——薄檐挑出观感。
     字面 id(83=B_SLAB_PLANKS): 宿主 require 域(den/mode/nether 装具)不注 config
     细件常量, 裸名会 ReferenceError——同函数 5/6/0 字面同款口径 */
  SceneKit.fill(h.x1 - 1, 28, h.z1 - 1, h.x2 + 1, 28, h.z1 - 1, 83);
  SceneKit.fill(h.x1 - 1, 28, h.z2 + 1, h.x2 + 1, 28, h.z2 + 1, 83);
  SceneKit.fill(h.x1 - 1, 28, h.z1, h.x1 - 1, 28, h.z2, 83);
  SceneKit.fill(h.x2 + 1, 28, h.z1, h.x2 + 1, 28, h.z2, 83);
  const doorX = Math.floor((h.x1 + h.x2) / 2);
  SceneKit.fill(doorX, 25, h.z1, doorX, 26, h.z1, 0); /* 北门洞 */
  setBlockRaw(doorX, 27, h.z1, 19); /* 门灯(T-FOR-13 K 稿 B.1: 门楣上那块木板墙
      换灯块 19 光 15——转身见灯, 家区常亮 H2 的锚) */
  SceneKit.fill(h.x2, 26, h.z1 + 3, h.x2, 26, h.z1 + 3, 68); /* 东窗玻璃板(DB-L2, 墙体后落; 68=B_GLASS_PANE) */
  setBlockRaw(h.x2 + 1, 25, h.z1 + 3, 84); /* 窗台上半砖(DB-L2, 东墙外地面上; 84=B_SLAB_PLANKS_TOP) */
}

function advBuildNest(n) {/* 怪物巢穴: 苔石点缀的土丘 + 朝南洞口(刷怪归 T14)。
    2026-11-12 P1 薄壳化: 形与掷点判据归 PrefabKit 'mound' 行(签名/调用点
    不动; 盐 5101 显式传保现值——三图口径缺省 5102)。〔world-tuning·T-W1c〕
    W1c-02b: v.org=ADV_O——丘体掷点吃内容坐标(蓝本 §4.5(b), 160² 恒等) */
  PrefabKit.place('mound', n.x, ADV_GROUND, n.z, {top: 2, rock: 14, salt: 5101, org: ADV_O});
}

function advBuildDenNest(n) {/* 黑巢主巢(den-nest-design §2): 黑石巨丘(r5, 黑石王冠——
  丘冠黑曜石为主+丘身苔石斑+丘裙素石苔, 纵剖面自冠向裙渐亮) + 南敞廊 + 向南深潜
  洞道(y24→y12, 沿途镶煤铁, 山洞同款 1 格级台阶) + 进厅台阶 + 地下巢厅(y8~11 腔室):
  中央怪物巢穴之心(B_SPAWNER, 巢厅地标——副本入口 2026-10-30 已迁洞口紫门) +
  角落发光岩(微弱路标) + 洞口巢穴之门(黑曜石门框柱+紫门面+发光楣, 全件上图集贴图) +
  丘顶苦力怕王半身像(巢穴地标, 观感票二批)。确定性零 Math.random; 门口刷怪归
  T14 巢穴机制(n.den 行照常进 advNestTick) */
  for (let dx = -5; dx <= 5; dx++) {
    for (let dz = -5; dz <= 5; dz++) {
      const d = Math.hypot(dx, dz);
      if (d > 5) continue;
      const h = d < 1.2 ? 5 : (d < 2.4 ? 4 : (d < 3.6 ? 3 : 2));
      for (let y = ADV_GROUND + 1; y <= ADV_GROUND + h; y++) {
        const r = advContentRand(n.x + dx, n.z + dz + y * 131, 5103); /* y 入盐: 逐格掷点,
            旧版整列同 id 的「黑柱串」观感消除; W1c-02b 掷点吃内容坐标——n 为平移后
            世界坐标表, 减 o 即还原内容锚(160² 恒等) */
        /* 黑曜石斑(挖不得的黑石质感=危险预告)+苔石+石芯, 纵向渐变: 丘冠(d<1.2)
           黑曜石为主=黑石王冠(中心柱整柱黑——峰顶任何角度读黑), 丘身石芯+苔石斑+
           偶黑曜石(原版比例 72/16/12), 丘裙只石苔——黑块不再撒到草皮边; 不用煤矿:
           矿带断言锁「煤矿只在 y12~20」全图红线(adventure-core.test), 丘体装饰不入矿带 */
        const id = d < 1.2 ? ((dx === 0 && dz === 0) || r > 0.35 ? B_OBSIDIAN : 3) :
          (d < 3.6 ? (r > 0.88 ? B_OBSIDIAN : (r > 0.72 ? 14 : 3)) :
            (r > 0.84 ? 14 : 3));
        setBlockRaw(n.x + dx, y, n.z + dz, id);
      }
    }
  }
  SceneKit.fill(n.x - 1, 22, n.z + 3, n.x, 27, n.z + 5, 0); /* 南敞廊: 翻进洞口不用挖 */
  /* 深洞道: 每步 z+1·y-1 向南深潜(洞身+头顶净空 4 高, 垫底防漏——山洞同款骨架),
     中段最深 y12; 沿途洞壁镶矿(煤每 2 步/铁每 3 步, 可见性教学同山洞) */
  for (let i = 0; i <= 11; i++) {
    const z = n.z + 5 + i;
    const y = 23 - i;
    for (let x = n.x - 1; x <= n.x; x++) {
      for (let yy = y; yy <= y + 3; yy++) setBlockRaw(x, yy, z, 0);
      if (getBlock(x, y - 1, z) === 0) setBlockRaw(x, y - 1, z, 3);
    }
    for (const wx of [n.x - 2, n.x + 1]) {
      if (i % 2 === 0) advTryOre(wx, y + 1, z, B_COAL_ORE);
      if (y >= 6 && y <= 16 && i % 3 === 1) advTryOre(wx, y, z, B_IRON_ORE);
    }
  }
  /* 南入口台阶(洞道 i=1..2 的 carve 顶穿草皮, 南口留下 4 格壕沟困人——露天矿坑
     2 格级困人的同款教训): z+7 回填 y21..23(顶 y23, 站 24, 与南侧草皮站 25 差 1)·
     z+6 回填 y22(顶 y22, 站 23, 与洞口步 z+5 站 23 平走)——露天段剖面全程 1 格级
     双向可走; 夜袭涌出点就在 z+7, 涌出怪站在台阶上, 「从洞口爬出来」观感不变 */
  for (let yy = 21; yy <= 23; yy++) {
    setBlockRaw(n.x - 1, yy, n.z + 7, 3);
    setBlockRaw(n.x, yy, n.z + 7, 3);
  }
  setBlockRaw(n.x - 1, 22, n.z + 6, 3);
  setBlockRaw(n.x, 22, n.z + 6, 3);
  /* 进厅台阶(巢心 z+17..z+20, y11→y8, 1 格级) + 巢厅(9×7, 地板 y7 填石/腔 y8~11 掏空) */
  for (let i = 12; i <= 15; i++) {
    const z = n.z + 5 + i;
    const y = 23 - i; /* i=12→y11 · i=15→y8(曾误写 35-i: 台阶铺到地表层, 洞道→厅断桥) */
    for (let x = n.x - 1; x <= n.x; x++) {
      for (let yy = y; yy <= y + 3; yy++) setBlockRaw(x, yy, z, 0);
      if (getBlock(x, y - 1, z) === 0) setBlockRaw(x, y - 1, z, 3);
    }
  }
  SceneKit.fill(n.x - 4, 7, n.z + 16, n.x + 4, 7, n.z + 22, 3); /* 厅地板 */
  SceneKit.fill(n.x - 4, 8, n.z + 17, n.x + 4, 11, n.z + 22, 0); /* 厅腔(巢心 z+17..z+22)——北墙(z+16)保留:
      洞道末步垫底不被掏(洞道→台阶→厅的 1 格级动线完整, 不出「直接掉进厅」) */
  /* 厅台阶重铺(厅腔 fill 在台阶之后跑, 掏空了前两步垫底——垫块须回铺):
     z+17 顶 y10(站 11)·z+18 顶 y9(站 10)·z+19 顶 y8(站 9, x 列同格由巢之心占位=
     末块踏面)——续接洞道末步站 12, 进厅全程 1 格级 */
  setBlockRaw(n.x - 1, 10, n.z + 17, 3);
  setBlockRaw(n.x, 10, n.z + 17, 3);
  setBlockRaw(n.x - 1, 9, n.z + 18, 3);
  setBlockRaw(n.x, 9, n.z + 18, 3);
  setBlockRaw(n.x - 1, 8, n.z + 19, 3); /* 台阶末块(东邻格同层即巢之心) */
  setBlockRaw(n.x, 8, n.z + 19, B_SPAWNER); /* 怪物巢穴之心: 巢厅地标(2026-10-30 起不再
      判定副本入口——入口已迁洞口紫门), 立在厅地板上的凸格(腔第一层) */
  setBlockRaw(n.x - 3, 8, n.z + 21, B_GLOWSTONE); /* 角落微光路标 */
  /* 巢穴之门(den-nest §2.1; 2026-10-30 用户拍板: 入口从「巢厅巢之心旁站桩」迁到洞口
     ——「传送门不知道在哪, 莫名被传送」): 画廊北端(z+3, 楼梯尽头)小门——黑曜石门槛+
     2×2 B_PORTAL 紫门面+发光岩门楣(画廊露天采光, 下楼梯即见); 触发在壳层
     advPortalTick(advDenDoorAt 认领, 地图门同款站桩 2s 可反悔)。建场直写不进 edits
     账本(光束扫描/nether 判据不误认——壳层查表先行认领) */
  for (const gx of [n.x - 1, n.x]) {
    setBlockRaw(gx, 21, n.z + 3, B_OBSIDIAN); /* 黑曜石门槛(嵌画廊地板, 经典门基) */
    for (let yy = 22; yy <= 23; yy++) setBlockRaw(gx, yy, n.z + 3, B_PORTAL); /* 紫门面 2×2 */
    setBlockRaw(gx, 24, n.z + 3, B_GLOWSTONE); /* 发光岩门楣(夜间也一眼可见) */
  }
  /* 门框柱(巢穴观感票): 门面两侧贴廊壁各一根黑曜石柱(y22~24, 画廊地面到草皮面)
     ——经典门框观感, 远看即「这里有一扇门」。廊壁格(x±2 列)在敞廊 fill(x-1..x)
     之外, 天然地形 y22~23 泥/y24 草, 覆写即成框柱; 触发域(门面格)不动 */
  for (const gx of [n.x - 2, n.x + 1]) {
    for (let yy = 22; yy <= 24; yy++) setBlockRaw(gx, yy, n.z + 3, B_OBSIDIAN);
  }
  /* 苦力怕王半身像(巢穴观感票二批, den-nest §2.1): 丘顶地标——一眼读出「苦力怕的
     巢穴」。方块拼像(MC 玩家造像同款语言, 三种材料全上图集贴图): 黑曜石基座坐黑石
     王冠顶 → 苔石像身与头颅(丘裙同款绿感石=「绿色苦力怕」的石像读法) → 黑曜石正典
     脸纹(苦力怕王「认脸是教学锚」不改脸, 面朝南=巢穴之门与来路方向) → 发光岩金冠
     四尖桩(苦力怕王头顶四尖金冠的方块镜像, 夜间自亮=巢穴灯塔; 门口/涌出两路刷怪
     均无光照门, 光源不改机制)。确定性直写零掷点 */
  SceneKit.fill(n.x - 1, 30, n.z - 1, n.x + 1, 30, n.z + 1, B_OBSIDIAN); /* 基座 3×3 */
  SceneKit.fill(n.x - 1, 31, n.z - 1, n.x + 1, 32, n.z + 1, 14); /* 像身胸肩 3×3×2 苔石 */
  SceneKit.fill(n.x - 2, 33, n.z - 2, n.x + 2, 37, n.z + 2, 14); /* 头颅 5×5×5 苔石 */
  /* 脸纹(南面 z+2, 苦力怕正典脸 5 宽缩放): 眼 y36 一对 · 嘴心中柱 y35~34 · 垂腿 y34 两侧 */
  for (const fx of [n.x - 1, n.x + 1]) setBlockRaw(fx, 36, n.z + 2, B_OBSIDIAN);
  setBlockRaw(n.x, 35, n.z + 2, B_OBSIDIAN);
  for (const fx of [n.x - 1, n.x, n.x + 1]) setBlockRaw(fx, 34, n.z + 2, B_OBSIDIAN);
  /* 金冠 y38~39: 头顶四角发光岩尖桩 */
  for (const [cx, cz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
    SceneKit.fill(n.x + cx, 38, n.z + cz, n.x + cx, 39, n.z + cz, B_GLOWSTONE);
  }
}

function advInRect(x, z, r) {/* 矩形含界判据(建场件占位/避让共用, r 带 x1/x2/z1/z2) */
  return x >= r.x1 && x <= r.x2 && z >= r.z1 && z <= r.z2;
}

function advTreeBlocked(x, z, g = ADV_EDGE_GEOM) {/* 树木禁区: 出生区/湖/矿坑/山洞(含洞口小丘)/巢穴/家园广场/农田/围栏/小径(T5 建场件全避)
  + 2026-10-27 扩容新增(松林圈让位给针叶松/望塔/石阵/花田/南池——橡树不进新元素场)
  + 〔边界转正·T7〕四方向过渡带——橡树不进带: 首跑观测 56 棵有 33 棵落带内
  (雪原橡树/沙面橡树/西带水面立树/穿沙暴墙), 「少数过渡杂木」前提不成立且破
  「树脚下草皮」不变量; 带内树由带建场件自管(云杉/孤杉/圆冠树同 spec 语言)。
  〔world-tuning·W1-02〕首行四向带排除改边缘几何权威派生(g 缺省): 四向带矩形
  随尺寸重锚; 其余禁区(内容常量)按 160 基准内容坐标登记——默认档逐字节不变,
  非默认档由边缘几何权威(js/adventure-core.js ADV_EDGE_BASE→advEdgeGeom)与
  内容偏移(js/adventure-core.js advContentOffset)派生落位(T-W1c 内容表平移) */
  if (z <= g.north.rect.z2 || z >= g.south.rect.z1 || x <= g.west.rect.x2 || x >= g.east.rect.x1) return true;
  const h = ADV_HUT;
  if (x >= h.x1 - 2 && x <= h.x2 + 2 && z >= h.z1 - 2 && z <= h.z2 + 2) return true;
  if (Math.hypot(x - ADV_LAKE.cx, z - ADV_LAKE.cz) <= ADV_LAKE.r + 2) return true;
  for (const p of ADV_PITS) {
    if (Math.hypot(x - p.cx, z - p.cz) <= p.r + 1) return true;
  }
  for (const n of ADV_NESTS) {
    if (n.custom) continue; /* 地下腔巢(T-FOR-12 D.3)无地表丘, 植被不清(§A.7-3):
        custom 行不吃地表避让——丘锚清圈是「丘体占地面」语义, 腔体在地下不占 */
    if (Math.hypot(x - n.x, z - n.z) < 4) return true;
  }
  for (const s of advNestOldSites()) {/* 〔改造 D3〕迁位普通巢旧址丘锚禁树圈同款(地面与迁位前逐格相同, 见表注) */
    if (Math.hypot(x - s.x, z - s.z) < 4) return true;
  }
  const c = ADV_CAVE;
  /* 隧道向南: 洞口小丘在北(zStart-5), 穴室在南(zEnd+4) */
  if (x >= c.x1 - 3 && x <= c.x2 + 3 && z >= c.zStart - 5 && z <= c.zEnd + 4) return true;
  /* 广场改用整矩形(T9 门体足迹 PAD 退役) */
  if (advInRect(x, z, ADV_GATE_PLAZA) || advInRect(x, z, ADV_FARM) || advInRect(x, z, ADV_PEN)) return true;
  for (const r of ADV_PATH) {
    if (advInRect(x, z, r)) return true;
  }
  if (Math.hypot(x - ADV_PINE.cx, z - ADV_PINE.cz) <= ADV_PINE.r) return true; /* 松林圈: 只长松 */
  if (Math.hypot(x - ADV_TOWER.x, z - ADV_TOWER.z) <= 6) return true; /* 望塔(含楼梯带) */
  if (Math.hypot(x - ADV_STONES.cx, z - ADV_STONES.cz) <= ADV_STONES.r + 2) return true; /* 石阵环场 */
  if (Math.hypot(x - ADV_MEADOW.cx, z - ADV_MEADOW.cz) <= ADV_MEADOW.r + 2) return true; /* 花田留白 */
  if (Math.hypot(x - ADV_POND.cx, z - ADV_POND.cz) <= ADV_POND.r + 2) return true; /* 南池水岸 */
  /* 〔T-FOR-13〕家区新件禁区(树覆写拦截) */
  for (const r of ADV_HOME_KEEP_OUT) {
    if (advInRect(x, z, r)) return true;
  }
  /* 〔世界森林重制·T-FOR-16〕接簇: 盘域(内容+ADV_O 欧氏 <= r)返回真——散布
     橡树让位簇盘(门 = 生产默认档: 簇只在 480 生成, 非生产档判据缺席即恒假,
     240/320 行为零变化)。簇自管: 簇建场 advBuildGrove 不吃本判据(候选域
     自筛 keep-out), 只挡外部散布(advPlantNewlandTrees 等)。
     〔T-FOR-16 返工〕K-20 keep-out 撤除: K-20 域(P1 巨橡归 T-FOR-24, 本票
     不建不扩)既有近圈散布树必须原样保留——核区与近圈不动是规格红线, 域内
     树格被域拒会让旧世界已立之树在新世界消失(480 差分落近圈即红)。防扩票
     守门改挂簇建场候选过滤(advBuildGrove okCell 显式排除盘域), 本判据
     不再消费 K-20: 该域散布/核区树行为与旧世界全等。 */
  if (typeof advOnlyProdTier === 'function' && advOnlyProdTier()) {
    for (const g of ADV_GROVES) {
      const dx = x - (g.cx + ADV_O.x);
      const dz = z - (g.cz + ADV_O.z);
      /* 〔D1-impl-2 耗时〕包围盒预判: hypot ≥ |dx|, 任一轴超 r 必不在盘内——免 hypot, 判定恒等 */
      if (dx > g.r || dx < -g.r || dz > g.r || dz < -g.r) continue;
      if (Math.hypot(dx, dz) <= g.r) return true;
    }
  }
  /* 〔改造 D1 §2.7 + D2 §7.1 裁决〕保留区 K 核区段: layer 'all'(缺省) 的 scope
     'tree'/'all' 条目命中即禁树(核区树清单与经本函数的新区散布都吃到);
     layer 'newland' 条目不进本段——ADV_TREES 散布域是整个 K 区, 受保护的
     37 棵核心橡树不被 D2 地标条目吃掉(新区层由 advPlantNewlandTrees 自查) */
  if (advKeepoutHit(x, z, 'tree', 'core')) return true;
  return false;
}
function advBandHitAt(x, z) {/* 四向带矩形命中薄判据(T-FOR-14, A.5 薄函数先例):
  铁坑组/山洞口地表组 K 建场的带档门(E-8 同族裁: 组足迹压 160² 带矩形的档
  整组不生成, 非带档 240²+ 照建); 几何唯一权威=ADV_EDGE_GEOM——与
  advTreeBlocked 首行同源四带矩形, 不抄第二份坐标; 裸装载缝: ADV_EDGE_GEOM
  缺席(裸域/求值前语境)返 false 不拦 */
  if (typeof ADV_EDGE_GEOM === 'undefined' || !ADV_EDGE_GEOM) return false;
  const g = ADV_EDGE_GEOM;
  return z <= g.north.rect.z2 || z >= g.south.rect.z1 ||
      x <= g.west.rect.x2 || x >= g.east.rect.x1;
}
function advTreeSpots() {/* 树林落位清单(advPlantTrees 的唯一权威): 候选按散列值排序取
  前 ADV_TREES——纯函数零世界读; F4 牧场群位避树复用同一清单(设计稿 §4.4 的
  「重进完全复现」要求清单不随玩家改动漂移, 故不走 getBlock)。
  〔world-tuning·T-W1c〕W1c-02b 候选域分治(蓝本 §4.5(d)): 核格判据 advInCore——
  内容坐标 ∈ [2,158)² 且不在 160² 带足印, 恰是 160² 的候选域(带排除已由
  advTreeBlocked 首行承担, 160² 恒等); 散列吃内容坐标(advContentRand)。
  非默认档候选世界坐标全体 = 160² 候选域 + o, 散列值逐格相同、并列打破键
  (a.x − b.x)/(a.z − b.z) 平移不变仍保序——前 N 棵 = 160² 的逐棵平移像。
  新区暂不进全局排序(密度分支归 W1c-03) */
  const cands = [];
  for (let x = 2; x < WORLD_W - 2; x++) {
    for (let z = 2; z < WORLD_D - 2; z++) {
      /* 〔D1-impl-2 耗时〕核格判据前置: 两道排除皆纯函数, 交换次序候选集恒等——
         advTreeBlocked 每格 ≈2.7μs(内容禁区链 + 18 簇盘), 核外格(全图 96%)免算 */
      if (!advInCore(x, z)) continue; /* W1c-02b 分治: 非核格排除出全局排序 */
      if (advTreeBlocked(x, z)) continue;
      const r = advContentRand(x, z, 7001);
      if (r > 0.995) cands.push({x, z, r});
    }
  }
  /* 〔T-FOR-15〕让树表接线(typeof 守卫两态——裸装载退化语义, 维度门红线):
     paths-core 在册时让树位从核区候选滤除(删除清单生效); 无在册时候选
     照旧, 不 ReferenceError。清单存世界坐标(ADV_TREE_YIELDS 已派生)。 */
  if (typeof ADV_TREE_YIELDS !== 'undefined') {
    const yieldSet = new Set(ADV_TREE_YIELDS.map((r) => r.x + ',' + r.z));
    for (let i = cands.length - 1; i >= 0; i--) {
      if (yieldSet.has(cands[i].x + ',' + cands[i].z)) cands.splice(i, 1);
    }
  }
  cands.sort((a, b) => (a.r - b.r) || (a.x - b.x) || (a.z - b.z));
  return cands.slice(0, ADV_TREES);
}
function advPlantTrees() {/* 树林 ~40: 落位清单逐棵种(advTreeSpots); 树随高度场
  扎根本地草皮表面(丘上不悬空, T5 贴地红线)。〔world-tuning·T-W1c〕W1c-02b:
  org=ADV_O——干高散列吃内容坐标(散列原点缝, 蓝本 §4.5(b); 盐传 undefined
  占位保缺省 hashRand 口径, 160² 恒等) */
  for (const cd of advTreeSpots()) {
    SceneKit.tree(cd.x, ADV_GROUND + advHeightAt(cd.x, cd.z) + 1, cd.z, undefined, ADV_O);
  }
}

function advPlantNewlandTrees() {/* 新区橡树(W1c-03 蓝本 §4.6 逐规则接线): 新区格
  (非 core、非带矩形)逐格独立概率落树, **不进 advTreeSpots 清单**——清单语义
  = 核区树(F4 牧场避让与树再生复用), 新区树在核外无冲突。排除链: 先核(清单域)→ 再带矩形
  (advTreeBlocked 首行, 角 ⊆ 带)→ K 保留区新区层(advKeepoutHit)→ 密度早退 → 按 band 引槽 → 让树位 → T15 路床格(干不落床 +
  冠足印不含床格, 〔D3-impl-2 裁定①〕; 仅生产默认档, 置于密度早退后保建场耗时);
  内容禁区(山洞/黑巢圈等平移表)自动覆盖新区段。四向回家落点(homeGates
  世界坐标)3 格内不落——出门走廊不被树堵。脚下草皮、顶上无物守卫同老路。
  org=ADV_O 干高散列吃内容坐标(核区树同款); 160² 全域 ⊆ core ∪ 带 →
  零落树零掷点, 快照零漂移。建场序: 核区树之后、松林/南瓜/草丛之前——
  草丛「顶上无物」判据天然让位新区树干 */
  const gates = ADV_EDGE_GEOM.homeGates;
  /* 〔T-FOR-15〕让树表(typeof 守卫, 缺失=裸装载退化): 通廊内新地树让位(E-6)
     ——让位仅生产档生效(E-6 轴线通廊是 480 设计; 非生产档保留原密度,
     size-tiers 近圈橡树密度钉所迫), 裸装载缺 advOnlyProdTier 视同生产。 */
  /* 生产档门: 环带表密度/树种分派/规则 2 只在生产默认档生效(开发档零变化) */
  const prod = typeof advOnlyProdTier === 'function' && advOnlyProdTier();
  const yieldSet = typeof ADV_TREE_YIELDS !== 'undefined' &&
    (typeof advOnlyProdTier !== 'function' || advOnlyProdTier()) ?
    new Set(ADV_TREE_YIELDS.map((r) => r.x + ',' + r.z)) : null;
  for (let x = 2; x < WORLD_W - 2; x++) {
    for (let z = 2; z < WORLD_D - 2; z++) {
      if (advInCore(x, z)) continue; /* 核区树归 advTreeSpots 清单(W1c-02b 分治) */
      if (advTreeBlocked(x, z)) continue; /* 四向带矩形(角 ⊆ 带) + 内容禁区(平移表) */
      if (advKeepoutHit(x, z, 'tree', 'newland')) continue; /* K 新区层: 面状禁树(scope tree/all) */
      /* 〔D1-impl-2 耗时〕掷点先对密度上界早退, 上界内再算密度函数(advForestDensityCeil) */
      const r02 = advContentRand(x, z, 7002);
      if (r02 >= advForestDensityCeil('tree') || r02 >= advForestDensity(x, z, 'tree')) continue;
      if (prod) {/* 规则 2: 4~8 格外带 R0~R1 让树(田园圈通视), R2~R3 允许(密林) */
        const c = advForestCorridor(x, z);
        if (c && c.band === 1) {
          const rid = advForestRing(x, z).id;
          if (rid === 'R0' || rid === 'R1') continue;
        }
      }
      if (yieldSet && yieldSet.has(x + ',' + z)) continue; /* 让树位: 廊内新地树让位 */
      /* 〔D3-impl-2 裁定①〕T15 路床永远无树(D1 §2.2 规则 1 漏项: 环路圆石/草地棋盘的草地格能过
         下方「脚下草皮」守卫): 干不落床格且冠足印(5×5 缺角)内不含床格——冠叶亦不落床; 草丛/花照常
         (不走本链, D1 规则 1 原文)。只武装生产默认档(prod, 同规则 2 先例: 240/320² 开发档同样有路网与
         新区树, 开发档逐字节不变是红线); paths-core 后装载, typeof 守卫同 advPathCorridorAt 先例;
         置于密度早退之后 = 只对将立柱的格查冠足印(置于早退前实测 480² 多耗 1.3 s 撞建场③ 耗时钉) */
      if (prod && typeof advPathsRoadInCrown === 'function' && advPathsRoadInCrown(x, z)) continue;
      let nearGate = false;
      for (const dir in gates) {
        if (Math.hypot(x - gates[dir].px, z - gates[dir].pz) < 3) nearGate = true;
      }
      if (nearGate) continue;
      const top = ADV_GROUND + advHeightAt(x, z);
      if (getBlock(x, top, z) !== 1) continue; /* 脚下草皮(沙/水/铺装天然排除) */
      if (getBlock(x, top + 1, z) !== 0) continue; /* 顶上无物 */
      const sp = advForestSpecies(x, z);
      if (prod && !advForestCrownClear(x, top + 1, z, sp)) continue; /* 规则 1 补充: band 0 净空两格 */
      if (sp === 'birch') {
        SceneKit.tree(x, top + 1, z, ADV_FOREST.salt.birch, ADV_O, {log: B_BIRCH_LOG, leaf: B_BIRCH_LEAVES});
      } else if (sp === 'pine') {
        SceneKit.pine(x, top + 1, z, ADV_FOREST.salt.pine, ADV_O, {log: 5, leaf: B_PINE_LEAVES}); /* 松叶皮(§6.1 #9) */
      } else {
        SceneKit.tree(x, top + 1, z, undefined, ADV_O);
      }
    }
  }
}

function advScatterTufts() {/* 草丛散布(T11 缺口, D7 草丛链): 确定性掷点, 只长
  草地表层顶上且上方无物(不占树干/不飘在沙/水上); 密度 ~4.5% 列 — 草原上
  可发现但不铺满, 挖掉 50% 掉小麦种子(config drop 表); 巢穴 3 格内不长
  (洞口朝南 y25~26 掏空, 草下真空会被误种进洞口)。
  〔world-tuning·W1c-03〕分带路由: 新区格(非 core、非带矩形——三重排除
  先带矩形后核)走新盐 9401 + 槽内概率(ADV_NEWLAND.tuft 近/远圈两档,
  回填只改槽值); core 与带内格走老路逐字节不变(带内草丛与带建场的交互
  行为无差异); 巢/草皮/无物守卫两路共用 */
  const g = ADV_EDGE_GEOM;
  for (let x = 2; x < WORLD_W - 2; x++) {
    for (let z = 2; z < WORLD_D - 2; z++) {
      if (x > g.west.rect.x2 && x < g.east.rect.x1 &&
          z > g.north.rect.z2 && z < g.south.rect.z1 && !advInCore(x, z)) {
        /* 新区: 新盐引槽(槽值集中守门执法不抄数) */
        if (advKeepoutHit(x, z, 'tuft', 'newland')) continue; /* K 新区层: 不长草丛花(scope tuft/all) */
        /* 〔D1-impl-2 耗时〕掷点先对密度上界早退, 上界内再算密度函数(advForestDensityCeil) */
        const rTuft = advContentRand(x, z, 9401);
        if (rTuft < 1 - advForestDensityCeil('tuft') || rTuft < 1 - advForestDensity(x, z, 'tuft')) continue;
      } else if (advContentRand(x, z, 9101) < 0.955) continue; /* core/带内: 老路(W1c-02b 掷点吃内容坐标) */
      let nearNest = false;
      for (const n of ADV_NESTS) {
        if (n.custom) continue; /* 地下腔巢(T-FOR-12 D.3)不吃地表避让(§A.7-3) */
        if (Math.hypot(x - n.x, z - n.z) < 3) nearNest = true;
      }
      if (nearNest) continue;
      const top = ADV_GROUND + advHeightAt(x, z); /* 表面随圈层丘体(T5): 草丛跟草皮走 */
      if (getBlock(x, top, z) !== 1) continue; /* 脚下是草地(沙岸/湖/矿坑/铺装天然排除) */
      if (getBlock(x, top + 1, z) !== 0) continue; /* 顶上无物(树干/小屋墙不占) */
      setBlockRaw(x, top + 1, z, B_GRASS_TUFT);
    }
  }
}

function advBuildPlaza() {/* 家园广场(T5, §2.4 核心圈): 压平区(ADV_FLATS)上圆石满铺;
  〔世界边界·T9〕三门退役后是纯地标铺装, 建场逻辑零变 */
  const p = ADV_GATE_PLAZA;
  for (let x = p.x1; x <= p.x2; x++) {
    for (let z = p.z1; z <= p.z2; z++) setBlockRaw(x, ADV_GROUND, z, 4);
  }
}

function advBuildFarm() {/* 初始农田(T5, §2.4 核心圈·屋南): 4×3 耕地+熟麦 + 西缘 1×3 水路
  (水路从简——灌溉观感, 不做流渠); 压平区保证与屋前草地同层 */
  const f = ADV_FARM;
  for (let x = f.x1; x <= f.x2; x++) {
    for (let z = f.z1; z <= f.z2; z++) {
      setBlockRaw(x, ADV_GROUND, z, B_FARMLAND);
      setBlockRaw(x, ADV_GROUND + 1, z, B_WHEAT_3); /* 已熟(教学链从收成开始) */
    }
  }
  for (let z = f.z1; z <= f.z2; z++) setBlockRaw(f.x1 - 1, ADV_GROUND, z, B_WATER);
  /* 〔T-FOR-13〕农田扩容(K 稿 B.1/N-K12): ①东畦 x[68,71]×z[85,88]——z∈[85,87]
     保底畦(耕地+熟麦 4×3)、z=88 空耕地「等着你来种」; 畦东水路 x=72(水 24,
     与初始农田西缘水路同语言); ②西畦 x[55,56]×z[86,88] 全空耕地 6 格;
     ③稻草人蓝图行 scarecrow(P-K01) 锚 (68,24,89) 镇维度同款锚法缺省材质 */
  const ox13 = ADV_O.x;
  const oz13 = ADV_O.z;
  for (let x = 68; x <= 71; x++) {
    for (let z = 85; z <= 88; z++) {
      setBlockRaw(x + ox13, ADV_GROUND, z + oz13, B_FARMLAND);
      setBlockRaw(x + ox13, ADV_GROUND + 1, z + oz13, z <= 87 ? B_WHEAT_3 : 0);
    }
  }
  for (let z = 85; z <= 88; z++) setBlockRaw(72 + ox13, ADV_GROUND, z + oz13, B_WATER);
  for (let x = 55; x <= 56; x++) {
    for (let z = 86; z <= 88; z++) {
      setBlockRaw(x + ox13, ADV_GROUND, z + oz13, B_FARMLAND);
      setBlockRaw(x + ox13, ADV_GROUND + 1, z + oz13, 0);
    }
  }
  PrefabKit.place('scarecrow', 68 + ox13, ADV_GROUND, 89 + oz13);
}

function advBuildPen() {/* 畜牧围栏(T5, §2.4 核心圈·屋西): 角柱原木 2 高 + 栅栏一圈透空
  (T-W6a C11 DB-L4/L5: 旧木板 2 高栏退役, 非角位 y25 换木栅栏细件 97——碰撞顶
  格+1.75 仍 > 台阶步进 1.05, 牲畜翻不出; y26 一圈全空, 隔栏可视角物),
  东侧栏外一颗圆石踏石(孩子 地面→踏石→栏碰撞顶 0.75 差两级翻越; 动物侧由
  advHerdClamp 栏内钳制兜底, 踏石保留给孩子), 栏内草地不动 */
  const p = ADV_PEN;
  for (let x = p.x1; x <= p.x2; x++) {
    for (const z of [p.z1, p.z2]) {
      if (x === p.x1 || x === p.x2) {/* 四角原木柱两层(y25+y26)保留 */
        setBlockRaw(x, 25, z, 5);
        setBlockRaw(x, 26, z, 5);
      } else {
        setBlockRaw(x, 25, z, 97); /* 非角位栅栏一层(97=B_FENCE_PLANKS, 字面同小屋
            檐板口径——宿主 require 域不注 config 细件常量), y26 不落(透空) */
      }
    }
  }
  for (let z = p.z1 + 1; z < p.z2; z++) {/* 东西栏线(不含角, 四角已由南北线落原木柱) */
    for (const x of [p.x1, p.x2]) {
      if (z === Math.floor((p.z1 + p.z2) / 2)) {
        /* 〔T-FOR-13〕畜栏两道门(K 稿 B.1/N-K12): 居中门位(内容 z=82, 480 242)
           门 64 + 门上叶 65 换掉原位木栅栏——推门就进, 不必再翻栏 */
        setBlockRaw(x, 25, z, 64);
        setBlockRaw(x, 26, z, 65);
      } else {
        setBlockRaw(x, 25, z, 97);
      }
    }
  }
  setBlockRaw(p.x2 + 1, 25, Math.floor((p.z1 + p.z2) / 2), 4); /* 踏石(栏外东侧居中) */
  /* 〔T-FOR-13〕畜栏升级(K 稿 B.1/N-K12): 饮水槽/鸡窝(P-K02 锚 (51,24,88)
     缺省材质)/料堆树叶 ×3(角柱原木菱形 4 内, 真清扫器有依)——踏石保留不动 */
  const ox13 = ADV_O.x;
  const oz13 = ADV_O.z;
  setBlockRaw(43 + ox13, ADV_GROUND, 76 + oz13, B_WATER); /* 饮水槽 (203/204,24,236) */
  setBlockRaw(44 + ox13, ADV_GROUND, 76 + oz13, B_WATER);
  PrefabKit.place('hencoop', 51 + ox13, ADV_GROUND, 88 + oz13);
  for (const [fx, fy, fz] of [[41, 25, 88], [42, 25, 88], [41, 26, 88]]) {
    setBlockRaw(fx + ox13, fy, fz + oz13, 7);
  }
}

function advBuildPath() {/* 圆石小径(T5, §2.4 原则 2 动线成环): 门口↔广场↔农田 + 扩容
  延伸两段(广场→望塔/农田→花田)走廊, (x+z) 偶数格间断铺圆石——方向引导不铺满
  (不新增方块, 克制边界)。铺装贴本地表面(ADV_GROUND+高度场): 核心圈段恒 y24
  (高度场归 0, 逐字节同旧), 丘陵段随坡起伏不断裂 */
  for (const r of ADV_PATH) {
    for (let x = r.x1; x <= r.x2; x++) {
      for (let z = r.z1; z <= r.z2; z++) {
        if ((x + z) % 2 === 0) setBlockRaw(x, ADV_GROUND + advHeightAt(x, z), z, 4);
      }
    }
  }
  /* 屋西小径(T-FOR-13, K 稿 B.1 小屋周边③/N-K12): 锚链门口→屋西→畜栏东门→
     农田西南角——锚格与锚间理想线逐点落床(paths-core 斜段同语言, 圆整采样
     同式; 贴地表随高度场), 门口格即出生格 (61,76)。耕地/水面让位:
     理想线圆整采样会擦过西畦东北角 (56,86)(农田 41), 农畦优先于小径
     (K 稿 B.1 西畦「全部空耕地」与「(56,85)→(57,88) 折线」的共格仲裁) */
  for (let i = 0; i < ADV_WEST_PATH_ANCHORS.length - 1; i++) {
    const [ax, az] = ADV_WEST_PATH_ANCHORS[i];
    const [bx, bz] = ADV_WEST_PATH_ANCHORS[i + 1];
    const steps = Math.max(Math.abs(bx - ax), Math.abs(bz - az));
    for (let j = 0; j <= steps; j++) {
      const t = steps === 0 ? 0 : j / steps;
      const x = Math.round(ax + (bx - ax) * t);
      const z = Math.round(az + (bz - az) * t);
      const y = ADV_GROUND + advHeightAt(x, z);
      const face = getBlock(x, y, z);
      if (face === 41 || face === 24) continue; /* 耕地/水路让位(农田扩容先建) */
      setBlockRaw(x, y, z, 4);
    }
  }
}

/* ---------- 2026-10-27 扩容新增建场件(主题五件, 全确定性零 Math.random) ---------- */

function advBuildPond() {/* 南池: 小水泊(水面齐 y24 可趟)+沙岸环绕+沙底——黏土教学
  仍是湖的专属(不复制), 南池只做水景; 压平区保水面齐整 */
  const p = ADV_POND;
  for (let dx = -p.r; dx <= p.r; dx++) {
    for (let dz = -p.r; dz <= p.r; dz++) {
      const d = Math.hypot(dx, dz);
      if (d > p.r) continue;
      const x = p.cx + dx; const z = p.cz + dz;
      if (d < p.r - 1.2) {
        setBlockRaw(x, ADV_GROUND, z, B_WATER);
        setBlockRaw(x, ADV_GROUND - 1, z, 8);
      } else {
        setBlockRaw(x, ADV_GROUND, z, 8);
        setBlockRaw(x, ADV_GROUND - 1, z, 8);
      }
    }
  }
}

function advBuildTower() {/* 望塔: 7×7 石砖塔(外沿环墙, 室内 5×5 大厅)+内旋楼梯登顶——
  梯贴内壁沿东墙向北盘旋 8 级(每级恰 1 格=跳跃可登, 矿坑级教训), 门进屋即见
  梯级(旧版塔底死屋+外挂折返梯的可发现性缺陷就此收掉); 楼梯红蓝羊毛逐级交替
  (2026-10-28 用户拍板: 一色石梯藏在石砖墙里不显眼, 孩子进塔找不到楼梯——纯色
  羊毛在灰石环境里一眼锁定; 15/16 无级联旗标, 与圆石同行为); 顶平台木板(心部
  灯砖/宝箱/满圈垛口/四角原木柱火把)——登高看全岛的地标, 垛口满圈是给幼儿的防失足墙。
  楼梯口=6~8 级顶开在平台北缘(平台板会挡 32~34 脚位的头顶净空), 掉进口=落在
  梯级上, 零坠落伤害; 楼梯/石材均无级联旗标, 结构全部实心落地不悬空。
  〔T-FOR-14〕顶台两件原地升级(K 稿 B.10, 主稿 §10.7 #31/R-G12): ① 起飞坪
  ——平台圈 3×3 中 8 格木板换圆石(中心心灯砖不动=放篝火格, 乘流起飞的落点
  记号); ② 顶台护沿——垛口上 y35 木栅栏 ×20(周圈 24 去四角原木柱位不立,
  柱顶火把保留): 垛口 1 高+栅栏碰撞 1.75=组合沿 2.75, 触屏自动跳跳不过——
  站位 y34 离地 9 格的高台失足防护(#31 逐处排查行) */
  const t = ADV_TOWER;
  const x1 = t.x - 3; const x2 = t.x + 3; const z1 = t.z - 3; const z2 = t.z + 3;
  SceneKit.fill(x1, ADV_GROUND + 1, z1, x2, ADV_GROUND + 1, z2, 4); /* 基座满铺(大厅地板) */
  for (let x = x1; x <= x2; x++) {/* 台阶层: 环边圆石(南面正中留门洞坎) */
    for (let z = z1; z <= z2; z++) {
      if (x === x1 || x === x2 || z === z1 || z === z2) setBlockRaw(x, ADV_GROUND + 2, z, 4);
    }
  }
  for (let y = ADV_GROUND + 3; y <= ADV_GROUND + 8; y++) {/* 塔身石砖环墙(内室 5×5) */
    for (let x = x1; x <= x2; x++) {
      for (let z = z1; z <= z2; z++) {
        if (x === x1 || x === x2 || z === z1 || z === z2) setBlockRaw(x, y, z, 13);
      }
    }
  }
  setBlockRaw(t.x, ADV_GROUND + 2, z2, 0); /* 南门洞 2 高(坎层+墙层, 上方石砖门楣) */
  setBlockRaw(t.x, ADV_GROUND + 3, z2, 0);
  setBlockRaw(t.x, ADV_GROUND + 2, t.z, B_TORCH); /* 厅心火把(落地站膛, 防清扫) */
  const steps = [ /* 内旋楼梯 8 级(东南内角起步 → 沿东墙向北 → 北缘折西半圈):
      每级恰 +1、全部实心落地(不悬空), 首级就在门洞右前方——进屋即见;
      内圈 5×5 的周格: 东列 z2-1..z1+1 五格 + 北列 x2-2..x1+2 五格 */
    [x2 - 1, z2 - 1, 1], [x2 - 1, z2 - 2, 2], [x2 - 1, t.z, 3], [x2 - 1, z1 + 2, 4],
    [x2 - 1, z1 + 1, 5], [x2 - 2, z1 + 1, 6], [t.x, z1 + 1, 7], [t.x - 1, z1 + 1, 8],
  ];
  /* 红蓝羊毛逐级交替(16 红=奇数级 / 15 蓝=偶数级): 整柱同色——挖开任何一截,
      断口颜色仍在讲「这是第几级」; 8 级 4 红 4 蓝首尾异色, 半圈一眼数清 */
  for (let i = 0; i < steps.length; i++) {
    const [sx, sz, up] = steps[i];
    for (let y = ADV_GROUND + 2; y <= ADV_GROUND + 1 + up; y++) setBlockRaw(sx, y, sz, i % 2 ? 15 : 16);
  }
  SceneKit.fill(x1, ADV_GROUND + 9, z1, x2, ADV_GROUND + 9, z2, 6); /* 顶平台木板(y33) */
  for (const [sx, sz] of steps.slice(5, 7)) setBlockRaw(sx, ADV_GROUND + 9, sz, 0); /* 楼梯口:
      6~7 级格开天井(平台板会挡 32~33 脚位的头顶净空); 8 级柱顶恰为平台层,
      平台铺装原位盖板无缝出梯, 不可清 */
  setBlockRaw(t.x, ADV_GROUND + 9, t.z, B_GLOWSTONE); /* 平台心灯砖(发光地面) */
  setBlockRaw(x2 - 1, ADV_GROUND + 10, z2 - 1, B_LOOT_CHEST_SMALL); /* 顶角真宝箱(登顶奖励,
      与楼梯口对角, 上来转头就见)——T-FOR-06 K-13-C1 望塔顶角换型(51→72, T2 档;
      PO 第 7 点禁储物箱作场景战利品); 落位由件负责, 数据查清单登记(R-01) */
  advLootRegister('K-13-C1'); /* 建场期登记: 坐标与档只查 ADV_LOOT_CHESTS, 不抄第二份 */
  for (let x = x1; x <= x2; x++) {/* 满圈垛口墙(幼儿防失足) */
    for (const z of [z1, z2]) setBlockRaw(x, ADV_GROUND + 10, z, 4);
  }
  for (let z = z1 + 1; z < z2; z++) {
    for (const x of [x1, x2]) setBlockRaw(x, ADV_GROUND + 10, z, 4);
  }
  for (const [px, pz] of [[x1, z1], [x2, z1], [x1, z2], [x2, z2]]) {/* 四角原木柱+火把 */
    setBlockRaw(px, ADV_GROUND + 11, pz, 5);
    setBlockRaw(px, ADV_GROUND + 12, pz, B_TORCH);
  }
  /* 〔T-FOR-14〕① 顶台起飞坪(K 稿 B.10): y33 3×3 圈 8 格木板换圆石 4
     (t.x±1/t.z±1 环减中心); 中心 (t.x,t.z) 心灯砖 B_GLOWSTONE 不动=放篝火格;
     圈不碰楼梯口 (t.x|t.x+1, y33, t.z-2) 开天井与顶角箱 (x2-1, y34, z2-1)
     ——两处都在圈外(z1+1..z2-1 × x-1..x+1 不含北缘 z1 行与东缘外格) */
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      if (dx === 0 && dz === 0) continue; /* 坪心灯砖保留 */
      setBlockRaw(t.x + dx, ADV_GROUND + 9, t.z + dz, 4);
    }
  }
  /* 〔T-FOR-14〕② 顶台护沿(#31): 垛口上 y35 木栅栏 97 ×20=周圈 24 格去四角
     (四角原木柱位不立, 火把 y36 保留); 写序在四角柱之后——高台顶失足防护
     组合沿 2.75(R-G12), 与满圈垛口(幼儿防失足墙)叠加成双保险 */
  for (let x = x1 + 1; x <= x2 - 1; x++) {
    for (const z of [z1, z2]) setBlockRaw(x, ADV_GROUND + 11, z, 97);
  }
  for (let z = z1 + 1; z < z2; z++) {
    for (const x of [x1, x2]) setBlockRaw(x, ADV_GROUND + 11, z, 97);
  }
}

function advBuildStones() {/* 远古石阵: 8 根苔石列柱(石英压顶)围成环 + 中心苔石基座
  托灯块(光 15, 夜间暖光地标); 柱高 2-3 确定性掷点(盐值 7802)——
  纯观感目的地, 不刷怪不挂任务 */
  const s = ADV_STONES;
  for (let k = 0; k < s.n; k++) {
    const a = k / s.n * Math.PI * 2;
    const px = s.cx + Math.round(Math.cos(a) * s.r);
    const pz = s.cz + Math.round(Math.sin(a) * s.r);
    const h = advContentRand(px, pz, s.salt + 2) > 0.5 ? 3 : 2; /* W1c-02b 掷点吃内容坐标 */
    for (let y = ADV_GROUND + 1; y <= ADV_GROUND + h; y++) setBlockRaw(px, y, pz, 14);
    setBlockRaw(px, ADV_GROUND + h + 1, pz, 17); /* 石英压顶 */
  }
  setBlockRaw(s.cx, ADV_GROUND + 1, s.cz, 14); /* 中心基座 */
  setBlockRaw(s.cx, ADV_GROUND + 2, s.cz, 19); /* 灯块 */
}

/* ---------- 石阵夜晚彩蛋(2026-10-27 用户拍板: 夜晚限定互动) ----------
   点击中心灯坛(19 灯块)触发: 夜里 = 烟花 + 远古牧人小故事 + 首次赠灯笼
   (全会话一次防连点刷); 白天 = 温和提示「等天黑再来」(零惩罚不强迫)。
   命中判据/昼夜分支/节流常量在此(纯函数可单测), 观感(Fx/SpeechKit/
   Drops)归壳。判据零世界读、零 Math.random */
const ADV_STONE_EGG_CD = 8; /* 夜间彩蛋(故事+烟花)重播节流秒(防连点) */
const ADV_STONE_HINT_CD = 6; /* 白天提示节流秒(与锁门提示同量级) */
const ADV_STONE_EGG_GIFT = 'lantern'; /* 首次赠礼: 灯笼(灯坛夜之伴, 手持光源) */

function advStoneAltarHit(x, y, z, id) {/* 灯坛命中判据: 坐标 + 灯块 id 双重
  (防下界门角发光岩/望塔心灯砖等同 id 误触发)——壳的交互链先过这里 */
  return id === 19 && x === ADV_STONES.cx && y === ADV_GROUND + 2 && z === ADV_STONES.cz;
}

function advStoneEggPick(coolT, night) {/* 点击时刻的分支裁决: 节流窗内静默
  (null); 到窗按昼夜分——夜里全彩蛋 'egg', 白天只提示 'hint'。节流秒由壳按
  发放类型回填(夜 ADV_STONE_EGG_CD / 昼 ADV_STONE_HINT_CD, 夜长昼短) */
  if (coolT > 0) return null;
  return night ? 'egg' : 'hint';
}

function advBuildPineGrove() {/* 松林: 圈内候选确定性掷点取前 N(空间无偏, advTreeSpots
   同法), 橡树散布避让本圈(advTreeBlocked), 松随高度场扎根(丘上不悬空);
   树形几何走 SceneKit 树家族(2026-11-12 收编, 同盐同形零变更) */
  const g = ADV_PINE;
  const cands = [];
  for (let x = 2; x < WORLD_W - 2; x++) {
    for (let z = 2; z < WORLD_D - 2; z++) {
      if (Math.hypot(x - g.cx, z - g.cz) > g.r) continue;
      const r = advContentRand(x, z, g.salt); /* W1c-02b 掷点吃内容坐标 */
      if (r > 0.96) cands.push({x, z, r}); /* 4% 列候选取前 N——圈小候选池浅, 密度比整图散布调高 */
    }
  }
  cands.sort((a, b) => (a.r - b.r) || (a.x - b.x) || (a.z - b.z));
  for (const cd of cands.slice(0, g.n)) {
    /* W1c-02b: org=ADV_O——干高散列吃内容坐标(核区以 ADV_O 为原点是对的, 带内才传帧 fs.org) */
    SceneKit.pine(cd.x, ADV_GROUND + advHeightAt(cd.x, cd.z) + 1, cd.z, g.salt + 1, ADV_O);
  }
}

/* ============================================================
   〔世界森林重制·T-FOR-16〕成簇野林建场 (主稿 R-15/§3.7.1/§3.7.2;
   N 稿 F.1; S 稿 G.2; advBuildPineGrove 同法: 圈内候选确定性掷点取前 N)
   ------------------------------------------------------------
   门 = advOnlyProdTier(): 簇只在 480 生产档生成(160/240/320 零簇——
   N 稿 J.1 全部 N 件只在 480 档; 240/320 的差分只有密度槽回撤面)。
   候选 = 盘内(dist <= r-2: 冠 rad 3 不出申报足迹 r+2)草皮顶格+顶上无物
   + keep-out 逐锚判据, 掷点 advContentRand(x, z, g.salt) 排序取前——
   池深 0.5(半数格入池), 配额 32 足额(盘内合格格 ≫ 32, 实跑验证)。
   树种配额: 桦=SceneKit.tree ids 桦皮 / 松=SceneKit.pine / 橡=SceneKit.tree /
   枯木=原木柱 3~5 高无冠(S 稿: 不入再生白名单)。间距 = 枯木双向 3(欧氏,
   保「干顶无冠」判据)、普通树互 2.23(对角 packing); 离巨树四柱 >=6.5
   (链窗净空: 邻冠叶触及 6.5-2.24=4.26 > 链窗最远格 Euclid 3.61, 邻叶进
   不了台阶扫描框; 巨树每簇恰 1 棵, 2x2 干(主稿 §3.7.1):
   干高 10(crownTop = 干基+11 <= 37: 站位 <=38; 选址只取 heightAt <=1 的格)。
   巨树锚核算(红测 trunkAnchors 口径: 干列高 >=10 恰 1 锚 + 2x2 判据只查
   col2 底/顶两格 + col3/col4 底格): col1 全高 10(唯一高锚) · col2 基段 8 +
   草节 1(顶段锚 below 须草皮) + 顶格 1(is2x2 顶检) · col3/col4 基部短柱 1
   (is2x2 底检)——巨树贡献 5 锚(col2 基段/顶格与双短柱计入该树种的干锚数,
   故实种普通树 = quota - 4, 红测锚数断言按「锚」计自洽)。
   巨橡/巨桦冠 = 三层连续冠体+平台: 低层 T-1 / 中层 T / 冠带 T+1(干轴
   上方 2x2, 红方复裁二稿补带) / 顶层 crownTop=T+2(2x2 平台可站, 东向
   4 格外沿)——红测行为语义锚实测最高叶层 maxLeafY(=crownTop): 起向下
   crownTop/T+1/T 三层连续有叶(冠体贴平台);
   台阶 = 绕干叶阶 1 格级(主稿 §3.7.2), 自干基+1 每层一枚至 T-2 含(红方
   修测「台阶铺满干段」裁定; 二格循环东环), 顶阶与冠层首阶水平相邻(链
   不断), T-1 以上步位由冠叶/冠带/平台外沿兼任(红测扫描序逐层 cd 1..3
   有步); 巨松 = 三层锥冠无台阶
   (N 稿 F.1: 巨松替巨橡, 顶帽在 crownTop);
   冠顶护沿(T-FOR-16-R1): 橡/桦冠顶上一层外沿致死漏格行 6 格立木栅栏
   97(东阶口与内圈设计留口不立), K-20 J.3 #29 先例同款; G-S3 确定
   R3 豁免不立(rail 门, 簇建场调用点传), 巨松锥冠分支天然无。
   叶落空气格才写(sweep 面: 桦叶 need 98 距 4 / 橡叶 need 5 距 4 自洽,
   台阶与冠层格对同层干柱 taxicab <=4); 全件确定性(advContentRand +
   SceneKit.rand, 零 Math.random)。
   ============================================================ */
function advGroveGiant(x, z, y, logId, leafId, pine, rail) {/* 巨树: (x,z)=干锚格,
    y=干基(草皮+1), logId/leafId=皮, pine=锥冠形(无台阶无平台),
    rail=冠顶护沿(T-FOR-16-R1; G-S3 R3 豁免不传, 巨松 pine 分支天然无) */
  const top = y + 9; /* 干顶层 T(crownTop = top+2 = y+11 <= 37) */
  for (let i = 0; i < 10; i++) setBlockRaw(x, y + i, z, logId); /* col1 全高(唯一高锚) */
  for (let i = 0; i < 8; i++) setBlockRaw(x + 1, y + i, z, logId); /* col2 基段(run 8) */
  setBlockRaw(x + 1, y + 8, z, 1); /* 草节: col2 顶段锚的 below 须草皮(锚核算见段注) */
  setBlockRaw(x + 1, top, z, logId); /* col2 顶格(is2x2 顶检格) */
  setBlockRaw(x, y, z + 1, logId); /* col3 短柱(is2x2 底检格) */
  setBlockRaw(x + 1, y, z + 1, logId); /* col4 短柱(is2x2 底检格) */
  /* 螺旋台阶(橡/桦): 干基+1 起干段每层一枚至 T-2 含(红方修测 2026-12-01
     「台阶铺满干段」裁定: 链窗 干底+1..冠顶 共干高+1 层; 二格循环东环
     [(2,1),(1,2)], 相对干锚格——步格层干柱 = col1 (0,0) + col2 (1,0,
     col2 基段至 T-2), 台阶格对 col2 taxicab = 2; 相邻层步格切比雪夫 = 1
     (二格位互为 (1,1) 邻); 末阶 (2,1) 与冠层低层首阶 (1,2) 切比雪夫 1
     衔接; 格位均在红测 cd 值域 [1,3] 内——(2,3) 是 cd 3.5 的界外格不可
     作步格)。注意: 复裁二稿判据锚实测最高叶层(maxLeafY=crownTop)而非
     冠窗推导位——台阶层 T-2 在冠体低层下方, 不参与「三层连续」判据;
     台阶链窗口 = 干底+1..maxLeafY 每层找 cd 1..3 步格, T-1 以上步位由
     冠叶/冠带/平台外沿兼任。 */
  if (!pine) {
    const cycle = [[2, 1], [1, 2]];
    let ci = 0;
    for (let ly = y + 1; ly <= top - 2; ly++) {
      const dx = cycle[ci % 2][0]; const dz = cycle[ci % 2][1]; ci++;
      if (getBlock(x + dx, ly, z + dz) === 0) setBlockRaw(x + dx, ly, z + dz, leafId);
    }
  }
  /* 三层冠(相对干锚格 dx/dz; 只落空气格)。**taxicab 按真实干柱算**: 干基段
     y+1..y+7 两柱 col1 (0,0)/col2 (1,0), y+8 草节层只剩 col1, y+9 (T) =
     col1 + col2 顶格, crownTop = y+11 高出干顶 2 格——冠/台阶格对最近干格
     taxicab 全部 <=4(桦叶 need 98 / 橡叶 need 5 的 sweep 自洽硬门)。
     冠窗(crownTop-4..crownTop)内 T-2/T+1 两层无叶(红测「恰 3 层」判据);
     三冠层台阶首格按红测扫描序落 (1,2)/(1,1)/(0,1), 相邻衔接(链贯通至平
     台层)。 */
  const leafAt0 = (dx, dz, ly) => getBlock(x + dx, ly, z + dz) === 0;
  if (pine) {/* 巨松锥冠: T 层 rad 环 / T+1 层紧环 / crownTop 顶帽+十字——
     格位全部对真实干柱 (0,0)/(1,0) 收在 taxicab <=4 内(锥冠收敛向 col2 侧) */
    for (let dx = -2; dx <= 3; dx++) {
      for (let dz = -2; dz <= 3; dz++) {
        const near = Math.min(Math.abs(dx) + Math.abs(dz), Math.abs(dx - 1) + Math.abs(dz),
            Math.abs(dx) + Math.abs(dz - 1), Math.abs(dx - 1) + Math.abs(dz - 1));
        if (near >= 1 && near <= 3 && leafAt0(dx, dz, top)) setBlockRaw(x + dx, top, z + dz, leafId);
        if (near >= 1 && near <= 2 && leafAt0(dx, dz, top + 1)) setBlockRaw(x + dx, top + 1, z + dz, leafId);
      }
    } for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1], [1, -1], [2, 0], [0, 2]]) {
      if (leafAt0(dx, dz, top + 2)) setBlockRaw(x + dx, top + 2, z + dz, leafId);
    }
    return;
  }
  /* 巨橡/巨桦: 低层 T-1(=草节层, 干只剩 col1): 东向五格 / 中层 T(两柱):
     东环七格 / 冠带 T+1: 干轴上方 2x2 / 顶层 crownTop: 平台 2x2 + 东向
     外沿 4 格(站位 crownTop+1 <= 38; (2,2) 因 taxicab 5 出局)。 */
  const low = top - 1;
  const lowCells = [[1, 2], [2, -1], [2, 0], [2, 1], [3, 0]];
  for (const [dx, dz] of lowCells) {
    if (leafAt0(dx, dz, low)) setBlockRaw(x + dx, low, z + dz, leafId);
  }
  const mid = top;
  const midCells = [[1, 1], [1, 2], [2, -1], [2, 0], [2, 1], [2, 2], [3, 0]];
  for (const [dx, dz] of midCells) {
    if (leafAt0(dx, dz, mid)) setBlockRaw(x + dx, mid, z + dz, leafId);
  }
  /* 冠带层 T+1(红方复裁二稿 2026-12-01 三层连续判据, 修法 B): 干轴上方
     2x2 冠叶——原 T+1 空缺致冠体断层(平台 crownTop 与冠体 T 之间隔空
     1 层, 红测「最高叶层起向下 3 层连续」红); 补带后 crownTop/T+1/T
     连续有叶, 平台与冠体贴合。台阶链 T+1 步位由冠带兼任((0,1) cd 1.5
     在步格值域, 对下层 (1,1)/平台步格切比 1, 链贯通); 层内无干柱,
     4 格对最近干格(col1/col2 顶格 y=T) taxicab 1/1/2/2 全 <=2(sweep
     need 距 4 自洽硬门)。 */
  const belt = top + 1;
  for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    if (leafAt0(dx, dz, belt)) setBlockRaw(x + dx, belt, z + dz, leafId);
  }
  const crown = top + 2;
  for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2], [2, 0], [2, 1]]) {
    if (leafAt0(dx, dz, crown)) setBlockRaw(x + dx, crown, z + dz, leafId);
  }
  /* 冠顶护沿(T-FOR-16-R1, K-20 J.3 #29 先例同款): 冠顶上一层立木板栅栏
     97(97=B_FENCE_PLANKS, 字面同小屋), 立在外沿格叶面上(脚下冠顶叶/头顶
     空)。封外沿致死漏格行: 冠顶 8 格中 4 邻有致死漏格(冠顶减 2 无叶踏面,
     落差 13 摔伤面)的 6 格全数立; 设计留口 2 格不立——东阶口 (2,0)(其两
     域外邻格 (3,0)/(2,-1) 在冠顶减 2 层有叶踏面, 2 格落差安降 = 台阶衔接
     面)与内圈 (1,1)(四邻全冠顶格, 零漏格)。栅栏碰撞 1.75 触屏自动跳越
     不过(R-G12 失足不可能); 非树叶不受 BLOCKS need 约束(建场④清扫器
     零移除保持); 空气格才写(与冠叶同守则, 不覆盖既有件); rail 门关
     (G-S3 R3 豁免)整段跳过。 */
  if (rail) {
    for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [2, 1], [0, 2], [1, 2]]) {
      if (getBlock(x + dx, crown + 1, z + dz) === 0) {
        setBlockRaw(x + dx, crown + 1, z + dz, 97);
      }
    }
  }
}

function advBuildGrove(g) {/* 单簇建场: 候选池(草皮+净空+keep-out)确定性排序,
   巨树选址(2x2 全合格同高 + 地面 heightAt <=1 保 crownTop <=37)后按配额间距
   取普通/枯木——普通树实种数 = quota - 4(巨树 col2 基段/顶格与双短柱 4 锚
   计入该树种的干锚数, 红测锚数断言按「锚」计, 见簇建场段注);
   org=ADV_O 内容坐标散列(核区建场件同缝)。 */
  const gx = g.cx + ADV_O.x; const gz = g.cz + ADV_O.z;
  const okCell = (x, z) => {
    if (x < 2 || x >= WORLD_W - 2 || z < 2 || z >= WORLD_D - 2) return false;
    if (Math.hypot(x - gx, z - gz) > g.r - 1) return false; /* 冠 rad3 恰收在申报足迹 r+2 包络内 */
    /* 〔T-FOR-16 返工〕K-20 盘域显式排除(防扩票守门, 生产档同簇门): K-20
       (P1 巨橡归 T-FOR-24)不在 ADV_GROVES 清单, 此为双保险第二道; 该域
       既有近圈散布树不动(核区与近圈不动红线, advTreeBlocked 不接 K-20)。 */
    if (Math.max(Math.abs(x - (ADV_K20_DEFERRED.cx + ADV_O.x)),
        Math.abs(z - (ADV_K20_DEFERRED.cz + ADV_O.z))) <= ADV_K20_DEFERRED.r) return false;
    /* 〔改造 D1 §2.3〕part 'K' 两道门: 路床通廊 band 0 / 落点安全区不合格(480-only) */
    if (g.part === 'K' && !advGroveCorridorOk(x, z)) return false;
    const top = ADV_GROUND + advHeightAt(x, z);
    if (getBlock(x, top, z) !== 1) return false; /* 树只长草上(S 稿 G.2) */
    if (getBlock(x, top + 1, z) !== 0) return false; /* 顶上无物 */
    return advGroveSiteOk(g, x, z);
  };
  const cands = [];
  for (let x = gx - g.r; x <= gx + g.r; x++) {
    for (let z = gz - g.r; z <= gz + g.r; z++) {
      if (!okCell(x, z)) continue;
      cands.push({x, z, r: advContentRand(x, z, g.salt)});
    }
  }
  cands.sort((a, b) => (a.r - b.r) || (a.x - b.x) || (a.z - b.z));
  /* 巨树: 2x2 全合格的候选里取**离簇心最远**者(确定性: 距离降序, 并列取
     rand/x/z 升序)——巨树靠盘缘立, 中央留给普通树 packing(小簇 r10 尤其
     依赖: 居中巨树的 7 格净空盘会把环带挤到装不下配额); 四柱同高
     heightAt = h0 <= 1——各柱干基 below 须自家草皮(锚草皮判据),
     crownTop = h0+25+11 <= 37 */
  let giant = null;
  let gd2 = -1; let gr2 = -1; let gx2 = -1; let gz2 = -1;
  const wantsGiant = Object.keys(g.quota).some((k) => k.indexOf('giant') === 0);
  for (let ci0 = 0; wantsGiant && ci0 < cands.length; ci0++) {
    const cd = cands[ci0];
    const h0 = advHeightAt(cd.x, cd.z);
    if (h0 > 1) continue;
    const cells = [[cd.x, cd.z], [cd.x + 1, cd.z], [cd.x, cd.z + 1], [cd.x + 1, cd.z + 1]];
    if (!cells.every(([cx2, cz2]) => okCell(cx2, cz2) && advHeightAt(cx2, cz2) === h0)) continue;
    const d2 = (cd.x - gx) * (cd.x - gx) + (cd.z - gz) * (cd.z - gz);
    if (!giant || d2 > gd2 ||
        (d2 === gd2 && (cd.r < gr2 ||
          (cd.r === gr2 && (cd.x < gx2 || (cd.x === gx2 && cd.z < gz2)))))) {
      giant = cd;
      gd2 = d2; gr2 = cd.r; gx2 = cd.x; gz2 = cd.z;
    }
  }
  const placed = [];
  if (giant) {
    placed.push({x: giant.x, z: giant.z, kd: 'giant'});
    /* 巨松皮(§6.1 #9): 锥冠分支的 leafId 换松叶, 干仍原木 5 */
    const skin = g.quota.giantBirch ? [B_BIRCH_LOG, B_BIRCH_LEAVES] :
        (g.quota.giantPine ? [5, B_PINE_LEAVES] : [5, 7]);
    /* 冠顶护沿门(T-FOR-16-R1): 票面 6 棵可登巨树立护沿(巨桦/巨橡);
       G-S3 确定 R3 豁免(订正批登记落差 13 与摔伤 10)不立;
       G-N2 巨松无台阶不可步行登, pine 分支天然无护沿(票面外零护沿锁)。 */
    /* 〔改造 D1 §2.3 / §7 ⑩〕护沿门: 簇心所在环带 R3b 豁免 + G-S3 维持 T-FOR-16-R1
       的 id 豁免并列(实测 18 簇心 d 全 ≤ 190 无 R3b 簇; G-S3 d=168 落 R3a——规格
       「≠ R3b」字面单独照搬会给 G-S3 立护沿, 与「G-S3 仍豁免」冲突, 回执呈裁) */
    advGroveGiant(giant.x, giant.z, ADV_GROUND + advHeightAt(giant.x, giant.z) + 1,
        skin[0], skin[1], !!g.quota.giantPine,
        g.id !== 'G-S3' && advForestRing(gx, gz).id !== 'R3b');
  }
  const farFromGiant = (x, z) => !giant ||
    (Math.hypot(x - giant.x, z - giant.z) >= 6.5 && Math.hypot(x + 1 - giant.x, z - giant.z) >= 6.5 &&
     Math.hypot(x - giant.x, z + 1 - giant.z) >= 6.5 && Math.hypot(x + 1 - giant.x, z + 1 - giant.z) >= 6.5);
  /* 普通树/枯木: 排序候选依序取, 两档间距——枯木双向 3(欧氏; 「干顶无冠」
     判据靠同列净空: 邻干 >=3 时邻冠叶进不了枯木 own 列), 普通树互 >=2
     (紧凑 packing; 邻冠叶写进对方 own 列会被对方干柱占位挡掉(只落空气格),
     锚各自成立); 实种 = quota - 4(巨树 4 锚吸收: 巨桦扣桦; 巨松/巨橡干皮
     为 id 5, 4 锚计入 liveOak(橡+松合计)——橡在扣橡, 无橡扣松)。
     种植序 = 枯木→松→桦→橡: 松的冠环心叶(ly=top)是条件写, 桦冠叶若先落
     同格会把松的该格顶成 99, 松锚的 cap 检查(格≠7 即枯)就误判——松先种
     占住 7, 后种桦/橡的叶全走条件写非空气不落, 帽格各自无条件写必赢。 */
  const want = [];
  const absorbId5 = giant && !g.quota.giantBirch ? 4 : 0;
  if (g.quota.deadwood) want.push(['dead', g.quota.deadwood]);
  if (g.quota.pine) {
    want.push(['pine', g.quota.pine - (g.quota.oak ? 0 : absorbId5)]);
  }
  if (g.quota.birch) {
    want.push(['birch', g.quota.birch - (g.quota.giantBirch ? 4 : 0)]);
  }
  if (g.quota.oak) {
    want.push(['oak', g.quota.oak - absorbId5]);
  }
  const placedKinds = [];
  let ci = 0;
  for (const [kind, n] of want) {
    let got = 0;
    while (got < n && ci < cands.length) {
      const cd = cands[ci++];
      if (cd === giant) continue; /* 巨树址不复用 */
      const okDist = placed.every((p) => {
        const d = Math.hypot(p.x - cd.x, p.z - cd.z);
        return d >= (p.kd === 'dead' || kind === 'dead' ? 3 : 2);
      });
      if (!okDist) continue;
      if (!farFromGiant(cd.x, cd.z)) continue;
      placed.push({x: cd.x, z: cd.z, kd: kind});
      const y = ADV_GROUND + advHeightAt(cd.x, cd.z) + 1;
      if (kind === 'birch') {
        SceneKit.tree(cd.x, y, cd.z, g.salt + 3, ADV_O,
            {log: B_BIRCH_LOG, leaf: B_BIRCH_LEAVES});
      } else if (kind === 'pine') {
        SceneKit.pine(cd.x, y, cd.z, g.salt + 5, ADV_O, {log: 5, leaf: B_PINE_LEAVES}); /* 松叶皮(§6.1 #9) */
      } else if (kind === 'oak') {
        SceneKit.tree(cd.x, y, cd.z, undefined, ADV_O);
      } else {/* 枯木: 原木柱 3~5 高无冠(S 稿 G.2, 不入再生白名单) */
        const h = 3 + Math.floor(advContentRand(cd.x, cd.z, g.salt + 11) * 3);
        for (let i = 0; i < h; i++) setBlockRaw(cd.x, y + i, cd.z, 5);
      }
      got++;
    }
  }
}

function advBuildGroves() {/* 成簇野林总装: 生产档门(簇只在 480)+逐簇建场;
   序位: 植被段内核区树之后、新区散布之前——簇先立, 散布经 advTreeBlocked
   接簇判据让位盘内(红测 480 差分的足迹外回撤面只剩密度槽效应)。 */
  if (typeof advOnlyProdTier === 'function' && !advOnlyProdTier()) return;
  for (const g of ADV_GROVES) advBuildGrove(g);
}

function advBuildMeadow() {/* 花田: 蒲公英黄/雏菊白密铺(~四成半列, 核心圈散布密度的
  20 倍以上)——贴本地草皮表面、顶上无物才落(最后跑, 天然不叠草丛/树); 高度场
  自然起伏不压平, 花随坡扎根 */
  const m = ADV_MEADOW;
  for (let dx = -m.r; dx <= m.r; dx++) {
    for (let dz = -m.r; dz <= m.r; dz++) {
      if (Math.hypot(dx, dz) > m.r) continue;
      const x = m.cx + dx; const z = m.cz + dz;
      if (advContentRand(x, z, m.salt) < 0.55) continue; /* W1c-02b 掷点吃内容坐标 */
      const top = ADV_GROUND + advHeightAt(x, z);
      if (getBlock(x, top, z) !== 1) continue; /* 脚下草皮(沙/水/铺装天然排除) */
      if (getBlock(x, top + 1, z) !== 0) continue; /* 顶上无物 */
      setBlockRaw(x, top + 1, z, advContentRand(x, z, m.salt + 1) > 0.5 ? B_FLOWER_Y : B_FLOWER_W);
    }
  }
}

function advScatterFlowers() {/* 花丛草场(T5, §2.4 核心圈): 蒲公英黄/雏菊白沿核心圈草场
  确定性散布(密度 ~2% 列); 脚下草皮贴本地表面、顶上净空——广场/农田/小径铺装替掉草皮
  天然排除, 围栏(牧场)不占; 与草丛互不叠格(后跑的一方顶上无物判据吃掉同格)。
  〔world-tuning·W1c-03〕分带路由: 新区格(非 core、非带矩形)走新盐 9402 +
  槽内概率(ADV_NEWLAND.flower 近/远圈两档)+ 显式巢 3 格守卫(老路无此判据
  ——核心圈半径守卫天然排除巢区; 新区无半径守卫且黑巢驻新区西段, 须补),
  花色掷点新区用 9403(老路 9202); core 与带内格老路逐字节不变。
  花的豁免圈判据(南花海沙化豁免)在带建场侧, 随内容自动协变, 此处不加 */
  const g = ADV_EDGE_GEOM;
  for (let x = 2; x < WORLD_W - 2; x++) {
    for (let z = 2; z < WORLD_D - 2; z++) {
      let inNewland = false;
      if (x > g.west.rect.x2 && x < g.east.rect.x1 &&
          z > g.north.rect.z2 && z < g.south.rect.z1 && !advInCore(x, z)) {
        /* 新区: 新盐引槽(槽值集中守门执法不抄数) */
        inNewland = true;
        if (advKeepoutHit(x, z, 'tuft', 'newland')) continue; /* K 新区层: 不长草丛花(scope tuft/all) */
        /* 〔D1-impl-2 耗时〕掷点先对密度上界早退, 上界内再算密度函数(advForestDensityCeil) */
        const rFlower = advContentRand(x, z, 9402);
        if (rFlower < 1 - advForestDensityCeil('flower') || rFlower < 1 - advForestDensity(x, z, 'flower')) continue;
        let nearNest = false;
        for (const n of ADV_NESTS) {
          if (n.custom) continue; /* 地下腔巢(T-FOR-12 D.3)不吃地表避让(§A.7-3) */
          if (Math.hypot(x - n.x, z - n.z) < 3) nearNest = true;
        }
        if (nearNest) continue;
      } else {
        if (advContentRand(x, z, 9201) < 0.98) continue; /* core/带内: 老路(W1c-02b 掷点吃内容坐标) */
        if (Math.hypot(x - ADV_HUT_C.x, z - ADV_HUT_C.z) > ADV_RING.CORE) continue;
        if (advInRect(x, z, ADV_PEN)) continue;
      }
      const top = ADV_GROUND + advHeightAt(x, z);
      if (getBlock(x, top, z) !== 1) continue;
      if (getBlock(x, top + 1, z) !== 0) continue;
      setBlockRaw(x, top + 1, z, inNewland ?
        (advContentRand(x, z, 9403) > 0.5 ? B_FLOWER_Y : B_FLOWER_W) :
        (advContentRand(x, z, 9202) > 0.5 ? B_FLOWER_Y : B_FLOWER_W));
    }
  }
}

/* ============================================================
   〔边界转正·T7〕四方向过渡带（正式观感建场件, 2026-11-06 定稿收编）
   ------------------------------------------------------------
   docs/world-edge-design/{north,south,west,east}-spec.md 定稿的游戏内实现
   (T2~T5 轻量原型经两轮实机走查通过后转正): 带内地表渐变(确定性改写) +
   未解锁屏障件(雪崩堆/沙暴墙静态化/迷雾深水带/东向栅栏+告示牌拼块) +
   远景剪影。红线: 零 Math.random(散布全走 SceneKit.rand 坐标哈希, 两次建场
   逐字节一致); 带是 home 图专属(总装只挂 advBuildWorld, 三张远征图不挂);
   政策层(T7 转正新增: 不可挖判据/禁放柱/翻越拦截)见段末「边界保护政策」
   (advEdgeProtectedAt/advEdgeProtectedZone); 边缘传送判据层(触发线/引导区/
   单一开放判据/西带解锁两态/雾减半表)〔世界边界·T8〕已落本段, 白闪/音效/
   壳装配与存档档形归波次二(壳)——判据全部纯函数可单测。
   落位坐标口径: 带矩形不写死世界坐标——由边缘几何权威(js/adventure-core.js
   ADV_EDGE_BASE→advEdgeGeom→ADV_EDGE_GEOM)按世界尺寸派生: 北=−z 带 d<depth
   全 x · 南=+z 带 d<depth 全 x · 西=−x 带 d<depth 全 z · 东=+x 带(内缘=
   栅栏线−east.innerFromFence(表字段, 160²=29), 栅栏线离东缘 fenceD/隔离带贴外缘); 默认档(160 基准, 160×160×48)
   与旧字面(北 z∈[0,24)/南 z∈[128,160)/西 x∈[0,32)/东 x∈[128,159], 栅栏线
   x157)逐字节一致, 非默认档由内容偏移(js/adventure-core.js advContentOffset)
   派生。
   地表改写守卫: 只换「草皮顶块」(id 1)——巢丘/洞口小丘/矿坑/铺装/水面天然不碰;
   南花海(ADV_MEADOW)加豁免圈(沙化毁花海)。〔2026-11-06 迁注〕黑巢巨丘原踞北屏障线
   充天然续障, 迁西带腹地(26,72)后不再承担屏障——丘基草皮被西带改写换装成泥面
   (「黑巢从沼泽里长出来」, 见 west-spec 走查修订段)。
   ============================================================ */

let advEdgeBarriersHidden = false; /* 强制全开调试缝(壳写入: URL ?edgeUnlocked=1
   走查参数驱动, 拍板 Q5 保留——T10 实机走查测「解锁态传送」有此缝不必先打穿
   任务链, 登记为调试缝不属玩家可达面)。〔世界边界·T8〕已降级: 进度驱动的
   单一开放判据是 advEdgeOpenDir(OR 语义把本开关垫在派生层下), 建场早退/
   保护门控/西带地表分支/西带雾表四方共吃那一口 */
function advSetEdgeBarriersHidden(v) {
  advEdgeBarriersHidden = !!v;
} /* 唯一写入口:
   壳与各测试域经导出消费(模块 let 不随 exports 过 vm/Node 域墙——showroom/
   adventure-mode 直写会 ReferenceError; 浏览器共享词法下同归此口) */

let advEdgeUnlockCounts = null; /* 解锁进度账(壳 init 注入 ADV.quest.counts
   **引用不复制**——任务链原地写键自动可见, 零重注入; null=缺省全锁, 与 T7
   现状行为逐位一致, 老档零迁移) */
function advSetEdgeUnlockCounts(counts) {
  advEdgeUnlockCounts = counts || null; /* 唯一写入口(advSetEdgeBarriersHidden
     同款缝模式; 传 falsy 一律归 null=全锁) */
}

function advEdgeOpenDir(dir) {/* 单一开放判据(〔世界边界·T8〕, 四方共吃一口):
   east 短路恒开放(T-SEAM-02, ADR-0011 决策 3/§8 M9 PO 拍板「随时可去」
   ——无任务解锁键/无时段窗/无渐进解锁, 条件开放变体一律挡回), 其余三向
   强制缝 OR 解锁派生——advEdgeDirUnlocked(AMC, advMapUnlocked 复用不绕过)
   查 advEdgeUnlockCounts; counts 缺省(null)=三向全锁, 行为与 T7 单开关
   false 逐位一致。消费方: 三向屏障建场早退/保护政策逐向门控/西带解锁态
   地表分支/西带雾表换档 + 壳传送触发与引导(波次二装配) */
  if (dir === 'east') return true; /* 恒开放: 短路在 OR 派生前(east 不进解锁键) */
  return advEdgeBarriersHidden || advEdgeDirUnlocked(dir, advEdgeUnlockCounts);
}

/* ---------- 〔world-tuning·T-W1〕W1-01 边缘几何权威: 160 基准表 + 纯几何派生
   (o 单一权威 advContentOffset/ADV_O 已前移至文件首地图常量段——W1c-02a 坐标表
   装载期派生要先消费 ADV_O; 本段经调用期解析照常引用, 同源 grep 允许面仍从
   ADV_EDGE_BASE 声明起算) ---------- */

/* 160 基准权威表: d=离外缘格数(重锚恒定), along=沿边内容坐标(重锚 +o)。
   只收跨消费者量(判据/门/建场三方共吃), 单消费者装饰位留在建场函数局部
   字面量; 变异测试经 advEdgeGeom 第三参注入改表验「三者同动」。
   〔world-tuning·W1-P2 清表〕非消费字段 11 个已移除(北/南/西的 transitD 与
   gate.d、东的 depth/transitD/signD/padD/gate.d, architect 裁)——它们是表内
   第二份副本(北/南/西 gate.d 恒等于 depth−1, 东 gate.d=fenceD+0.5, 东门系
   常数挂栅栏线), 160² 门系布局值只留
   test/adventure-core.test.js W1-01 段回归锚夹具 */
const ADV_EDGE_BASE = {
  north: {
    depth: 24, hintD: 18,
    gate: {along: 58},
    taperFromFence: 13, /* 山脊收势起点 = 栅栏线 − 此值 */
  },
  south: {
    depth: 32, hintD: 19,
    gate: {along: 54},
    ridge: {dLo: 12, dHi: 15}, /* 沙丘脊线离南缘 d 区间 */
  },
  west: {
    depth: 32, hintD: 22,
    gate: {along: 70},
    deep: {dLo: 13, dHi: 18}, /* 迷雾深水带离西缘 d 区间 */
  },
  east: {
    fenceD: 2,
    innerFromFence: 29, /* 带内缘 = 栅栏线 − 此值(W1-P2 升表, 原建场字面量) */
    gate: {along: 72.5}, /* 门沿边内容坐标(px=栅栏线−0.5, .5 二进制精确) */
    openAlong: [74, 75], /* 门口开间(ADV_TOWN_GATE_OPEN_Z 同源, W1-02 改派生别名) */
    wallAlong: {lo: 66, hi: 90}, /* 镇界矮墙中段(ADV_TOWN_WALL_ZONE 同源, W1-02 改派生别名) */
  },
  /* 〔world-tuning·W1c-05〕远征三图回程门节(蓝本 §4.9): 三张远征图的回程门与
     home 门同一条重锚规则——离边距离 d 不变、沿边内容坐标 along + o。
     160 基准锚形 = 三图旧字面量(沙漠北缘 (58,3) / 雪原南缘 (58,155) /
     沼泽东缘 (154,70)), 160² 派生逐值相同(快照锁与 T8 门位测试零漂移);
     advEdgeGeom 消费本节输出 expeditionGates({px,pz,face}), 三图 gate 改
     装载期派生(adventure-maps-core.js, 排在本文件之后)。160² 字面值仍在
     test/size-tiers.test.js 段 B/H 回归锚夹具(双保险, 不删) */
  expedition: {
    desert: {face: 'north', d: 3, along: 58}, /* 沙漠门=北缘: home 在沙漠图北方 */
    snow: {face: 'south', d: 4, along: 58}, /* 雪原门=南缘: home 在雪原图南方 */
    swamp: {face: 'east', d: 5, along: 70}, /* 沼泽门=东缘: home 在沼泽图东方 */
  },
};

function advEdgeGeom(W, D, base = ADV_EDGE_BASE) {/* 边缘几何派生(纯函数, 不读全局):
   (W, D)+160 基准表 → 世界坐标几何。重锚规则〔W1-07 改挂结构线〕: 带矩形/
   触发线/门系(门·门墩·门楼)全部由本向结构量派生——east 门系挂栅栏线 fenceX,
   北/南/西门贴本带内缘, 变异基准表任一常量即三者同移(同源变异测试钉死);
   沿边位置 = along + o; gate {px,pz,face} 形状与 maps-core 门表零改兼容。
   〔world-tuning·W1-07〕门系挂结构线不挂世界缘: 北 pz=rect.z2(=depth−1)、
   南 pz=rect.z1(=D−depth)、西 px=rect.x2(=depth−1), 东门 px=栅栏线−0.5、
   门墩/门楼=离栅栏线 3/1 格——depth/fenceD 变异时带矩形/触发线/门三者同动
   (同源验收), 160² 下逐值同旧 d 锚。
   字段契约由 test/adventure-core.test.js W1-01 段钉死, W1-02 判据层与门表
   派生按此消费; 本卡只加不接(新符号尚无生产消费者)。
   〔world-tuning·W1c-05〕输出增 expeditionGates(远征三图回程门, expedition
   节派生): 离边距离不变、沿边 + o(与 home 门重锚规则同一条), {px,pz,face}
   形状与 maps-core 门表零改兼容; 三图 gate 装载期改派生消费 */
  const o = advContentOffset(W, D);
  const bN = base.north;
  const bS = base.south;
  const bW = base.west;
  const bE = base.east;
  const bX = base.expedition;
  const fenceX = W - 1 - bE.fenceD;
  const north = {
    depth: bN.depth,
    rect: {x1: 0, x2: W - 1, z1: 0, z2: bN.depth - 1},
    gate: {px: bN.gate.along + o.x, pz: bN.depth - 1, face: 'north'}, /* 〔W1-07〕贴带内缘=rect.z2 */
    hintZ: bN.hintD,
    taperX: fenceX - bN.taperFromFence,
  };
  const south = {
    depth: bS.depth,
    rect: {x1: 0, x2: W - 1, z1: D - bS.depth, z2: D - 1},
    gate: {px: bS.gate.along + o.x, pz: D - bS.depth, face: 'south'}, /* 〔W1-07〕pz=rect.z1 同源 */
    hintZ: (D - 1) - bS.hintD,
    ridge: {z1: (D - 1) - bS.ridge.dHi, z2: (D - 1) - bS.ridge.dLo},
  };
  const west = {
    depth: bW.depth,
    rect: {x1: 0, x2: bW.depth - 1, z1: 0, z2: D - 1},
    gate: {px: bW.depth - 1, pz: bW.gate.along + o.z, face: 'west'}, /* 〔W1-07〕贴带内缘=rect.x2 */
    hintX: bW.hintD,
    deep: {x1: bW.deep.dLo, x2: bW.deep.dHi},
  };
  const east = {
    rect: {x1: fenceX - bE.innerFromFence, x2: W - 1, z1: 0, z2: D - 1}, /* 内缘=栅栏线−innerFromFence */
    /* 〔W1-07〕门系全挂栅栏线: 门=栅栏线上再退半格, 门墩/门楼=离栅栏线 3/1 格 */
    gate: {px: fenceX - 0.5, pz: bE.gate.along + o.z, face: 'east'},
    fenceX,
    transitX: fenceX, /* 触发线=栅栏线(T-SEAM-02), 开间条件在判据层(W1-02 接线) */
    padX: fenceX - 3,
    signX: fenceX - 1,
    openZ: [bE.openAlong[0] + o.z, bE.openAlong[1] + o.z],
    wall: {lo: bE.wallAlong.lo + o.z, hi: bE.wallAlong.hi + o.z},
  };
  const expeditionGates = {/* 〔W1c-05〕远征回程门: d 锚(离边)不变, along 锚(沿边)+o;
     160² 派生=旧字面量逐值(desert pz=3=d / snow pz=D−5=D−1−4 / swamp px=W−6=W−1−5) */
    desert: {px: bX.desert.along + o.x, pz: bX.desert.d, face: bX.desert.face},
    snow: {px: bX.snow.along + o.x, pz: D - 1 - bX.snow.d, face: bX.snow.face},
    swamp: {px: W - 1 - bX.swamp.d, pz: bX.swamp.along + o.z, face: bX.swamp.face},
  };
  return {
    o, north, south, west, east,
    homeGates: {north: north.gate, south: south.gate, west: west.gate, east: east.gate},
    expeditionGates,
  };
}
const ADV_EDGE_GEOM = advEdgeGeom(WORLD_W, WORLD_D); /* 装载期一次求值(门表派生缝的供给端) */

/* ---------- 〔world-tuning·W1c-04〕东向主路链接段(蓝本 §4.8, 装载期追加):
   非默认档把东段行东端与东带内缘接起来——主路两行(z 74/75 + o.z)沿伸到东门,
   沿主路可一路走到东触发线(东带内由门前路接管, §1.6(f); z 向对位由同源保证
   ——开间 openZ 与主路两行都是内容 74/75 + o)。仅 ADV_O.x > 0 时追加: 160²
   不追加, x 109..131 × z 74..75 的 46 格缺口是现网既有状态逐值不变(需求线
   裁定记录不修)。位置必须在 ADV_EDGE_GEOM 求值之后(装载序: x2 要消费
   east.rect.x1); const 绑定不可变而内容可变, push 合法不改 let。行值无新
   字面量——全部从东段行(内容坐标)与边缘几何派生; advBuildPath(偶数格铺装)/
   advTreeBlocked(树禁区)/advLivestockHerdOk(畜群避让)三个消费者遍历
   ADV_PATH, 零改动自动生效 ---------- */
if (ADV_O.x > 0) {
  ADV_PATH.push({
    x1: ADV_PATH_EAST.x2 + 1 + ADV_O.x,
    x2: ADV_EDGE_GEOM.east.rect.x1 - 1,
    z1: ADV_PATH_EAST.z1 + ADV_O.z,
    z2: ADV_PATH_EAST.z2 + ADV_O.z,
  });
}

const ADV_TOWN_GATE_OPEN_Z = ADV_EDGE_GEOM.east.openZ; /* 门口开间主径带(town-map-design §6.3.1, T-SEAM-02):
   east 主径轴线两格开间——越线触发/回程门墩/东栅栏让位/开间保护/x-pad 门墩保护五处同源消费。
   〔world-tuning·W1-02〕派生别名, 同源消费: 引用恒等 ADV_EDGE_GEOM.east.openZ, 不抄第二份 */
const ADV_TOWN_WALL_ZONE = ADV_EDGE_GEOM.east.wall; /* 镇界矮墙中段 z 范围(v2 spec §4.1):
   中段石砖矮墙分段(远段木栅栏维持)——建场(advEdgeEastFence)与保护判据
   (advEdgeProtectedAt)同源吃这一份几何, 不抄第二份。
   〔world-tuning·W1-02〕派生别名, 同源消费: 引用恒等 ADV_EDGE_GEOM.east.wall */
function advEdgeTransitDirAt(x, z, g = ADV_EDGE_GEOM) {/* 越线传送触发线(纯几何, 解锁判定分离可
   分维测试): 「中心进入最外一行格」与碰撞钳制面等效(voxel.js physics 把玩家
   中心钳在 [PLAYER.hx, WORLD_W−PLAYER.hx] × [PLAYER.hz, WORLD_D−PLAYER.hz],
   hx、hz 取 js/config.js 的 PLAYER 表, floor 坐标 === 0 或 === 尺寸−1 即物理可达的贴墙位); east 带式
   主径触发线(T-SEAM-02, town-map-design §6.3.1——「走到路尽头才触发」: 主径
   轴线两格开间×栅栏线, 轴向带式判据与三向全缘行形状不同; 壳层传 floor
   坐标, 与翻越彩蛋天然分流——彩蛋落点 z 出带不触发); 角区检序北→南→西取先
   (advEdgeSkyAt cand 检序同源——NE 走查定稿同款裁定; east 带居图中部不入角区)。
   〔world-tuning·W1-02〕南缘行与东栅栏线改边缘几何权威派生(g 缺省, 世界坐标
   签名零改): 南 z>=g.south.rect.z2(最外 1 行)、东 x>=g.east.transitX(=栅栏线),
   160² 下逐值同旧字面量(D−1 / 157) */
  if (z < 1) return 'north';
  if (z >= g.south.rect.z2) return 'south';
  if (x < 1) return 'west';
  if (x >= g.east.transitX && ADV_TOWN_GATE_OPEN_Z.includes(z)) return 'east'; /* 主径带内即触发 */
  return null;
}

function advEdgeHintAt(x, z, g = ADV_EDGE_GEOM) {/* 锁定向屏障近前引导区(纯几何): 命中返回该向
   (壳节流 30s 播分向话术), 先判开放——已开放→null(解锁态静默); 东向恒 null。
   带缘常量与各 spec 带矩形同源(不抄第二份几何): 北 d≤18=山体南麓带内(北
   spec §2, 山体足迹 z4..15)/南 d≤19=apron 起原点侧(south-spec §2)/
   西 d≤22=深水带东缘外一圈(west-spec §4); 角区检序同 transit。
   〔world-tuning·W1-02〕三向阈值改边缘几何权威派生(g 缺省, 世界坐标签名零改):
   北 z<=g.north.hintZ / 南 z>=g.south.hintZ / 西 x<=g.west.hintX, 160² 下
   逐值同旧字面量(18 / 140 / 22) */
  if (z <= g.north.hintZ && !advEdgeOpenDir('north')) return 'north';
  if (z >= g.south.hintZ && !advEdgeOpenDir('south')) return 'south';
  if (x <= g.west.hintX && !advEdgeOpenDir('west')) return 'west';
  return null;
}

/* ---------- 天/雾锚点表与混合纯函数(壳层经 world.js setSkyBase 缝消费) ---------- */

const ADV_EDGE_HOME_SKY = [0.56, 0.78, 1]; /* home 纯天/纯雾 #8FC7FF */

/* 行格式: [到边距离 d(格), 天色 hex, 雾浓度 0..1, 雾色 hex|null(缺省随天色)],
   d 降序; 全部数值逐字取自各 spec 锚点表(北 §3/南 §3/西 §3; 东向 §4 拍板
   「保持 home 天色不做全带渐变」, 只留栅栏前雾起的走查校准档) */
const ADV_EDGE_SKY = {
  north: [[36, 0x8fc7ff, 0, null], [24, 0xa7d0fb, 0.15, null],
    [12, 0xc0d9f7, 0.35, null], [6, 0xccdef5, 0.55, null], [0, 0xccdef5, 1, null]],
  south: [[32, 0x8fc7ff, 0, null], [16, 0xbaccce, 0.25, null], [0, 0xe6d19e, 0.55, null]],
  west: [[68, 0x8fc7ff, 0, null], [40, 0x8ac0f4, 0.08, null], [24, 0x93b3d8, 0.3, null],
    [15, 0x9ea8a3, 0.88, 0xbcc5bf], [8, 0x9ea8a3, 0.9, 0xbcc5bf], [2, 0x9ea8a3, 1, 0xbcc5bf]],
  east: [[36, 0x8fc7ff, 0, null], [8, 0x8fc7ff, 0.2, null], [2, 0x8fc7ff, 0.5, null]],
};

/* 西带解锁态雾表(〔世界边界·T8〕west-spec §4.3「横雾带 opacity 约减半」):
   仅 west 行, 锚点距离/天色/雾色与 ADV_EDGE_SKY.west 逐位相同, 雾浓度整行
   减半(0.08/0.3/0.88/0.9/1 → 0.04/0.15/0.44/0.45/0.5)——步道露出的同时
   留「沼泽气息」。北/南/东不设解锁表(山体/沙丘消失不改天色目标, 雪原/
   沙漠 palette 渐变照旧)。advEdgeSkyAt 在主导边=west 且开放时换本表;
   counts 缺省(全锁)选表与现状逐位一致(测试组 9 钉) */
const ADV_EDGE_SKY_WEST_OPEN = {
  west: [[68, 0x8fc7ff, 0, null], [40, 0x8ac0f4, 0.04, null], [24, 0x93b3d8, 0.15, null],
    [15, 0x9ea8a3, 0.44, 0xbcc5bf], [8, 0x9ea8a3, 0.45, 0xbcc5bf], [2, 0x9ea8a3, 0.5, 0xbcc5bf]],
};

/* P5 可选优化①腹地旁路的返回共享常量: {dir:null, sky/fogC=home 天色, fog:0}。
   只读契约——消费方(advEdgeSkyTick/测试)不得改写, 改写会跨帧污染共享引用。 */
const ADV_EDGE_HOME_SKY_RET = {dir: null, sky: ADV_EDGE_HOME_SKY, fog: 0, fogC: ADV_EDGE_HOME_SKY};
/* 旁路阈值=四向首锚最大值(现表=west 68), 从表派生不抄死值——表改锚自动跟随。
   旁路触发区 ⊆ 全向进度 ≤0 区(进度 t>0 需 d<该向首锚), 命中时全量路径本就
   返回 home 档, 故共享常量直返与全量路径逐字段相同=行为等价(构造保证, 测试另钉)。 */
const ADV_EDGE_SKY_HOME_D = Math.max(ADV_EDGE_SKY.north[0][0], ADV_EDGE_SKY.south[0][0],
    ADV_EDGE_SKY.west[0][0], ADV_EDGE_SKY.east[0][0]);

function advEdgeRgb(hex) {/* hex → [r,g,b](0..1) */
  return [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255];
}

function advEdgeRowsAt(rows, d) {/* 分段线性: d 落在相邻锚点间按比例插值, 两端 clamp */
  if (d >= rows[0][0]) {
    const r = rows[0];
    return {sky: advEdgeRgb(r[1]), fog: r[2], fogC: advEdgeRgb(r[3] !== null ? r[3] : r[1])};
  }
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i]; const b = rows[i + 1];
    if (d > b[0]) {
      const t = (a[0] - d) / (a[0] - b[0]);
      const mix = (x, y) => x + (y - x) * t;
      const sa = advEdgeRgb(a[1]); const sb = advEdgeRgb(b[1]);
      const fa = advEdgeRgb(a[3] !== null ? a[3] : a[1]);
      const fb = advEdgeRgb(b[3] !== null ? b[3] : b[1]);
      return {sky: [mix(sa[0], sb[0]), mix(sa[1], sb[1]), mix(sa[2], sb[2])],
        fog: mix(a[2], b[2]),
        fogC: [mix(fa[0], fb[0]), mix(fa[1], fb[1]), mix(fa[2], fb[2])]};
    }
  }
  const r = rows[rows.length - 1];
  return {sky: advEdgeRgb(r[1]), fog: r[2], fogC: advEdgeRgb(r[3] !== null ? r[3] : r[1])};
}

function advEdgeSkyAt(x, z) {/* 玩家位 → 边界天/雾观感(纯函数, 单测可断言)。
  混合口径(保守, T7 转正断言已钉: 测试「边界天/雾」块+P5① 旁路等价): 四方向各算
  进度 t∈[0,1], 取 t 最大者为主导边
  ——角部两带同时邻边时只表现更近的一条边, 不叠加混色(north-spec §1 留口的
  「四角重叠归属」在观感上的最小裁定; 同分按北/南/西/东检序取先) */
  /* P5 可选优化①腹地快速旁路: 距四缘均 > 最远首锚(west 68=ADV_EDGE_SKY_HOME_D)
     → 四向进度全 ≤0, 直接原引用返回 home 共享常量(零查表零分配, 主城腹地
     绝大多数帧命中; 等价性见 ADV_EDGE_SKY_HOME_D 注, 测试钉原引用与边界值)。 */
  if (x > ADV_EDGE_SKY_HOME_D && z > ADV_EDGE_SKY_HOME_D &&
      WORLD_W - 1 - x > ADV_EDGE_SKY_HOME_D && WORLD_D - 1 - z > ADV_EDGE_SKY_HOME_D) {
    return ADV_EDGE_HOME_SKY_RET;
  }
  const cand = [['north', z], ['south', WORLD_D - 1 - z], ['west', x], ['east', WORLD_W - 1 - x]];
  let best = null;
  for (const [dir, d] of cand) {
    const rows = ADV_EDGE_SKY[dir];
    const t = (rows[0][0] - d) / (rows[0][0] - rows[rows.length - 1][0]);
    if (t <= 0) continue;
    if (!best || t > best.t) best = {dir, d, t: Math.min(1, t)};
  }
  if (!best) return {dir: null, sky: ADV_EDGE_HOME_SKY, fog: 0, fogC: ADV_EDGE_HOME_SKY};
  /* 〔世界边界·T8〕西带解锁态换雾表(浓度减半档); 其余向/锁定态走原表逐位不变 */
  const rows = best.dir === 'west' && advEdgeOpenDir('west') ?
    ADV_EDGE_SKY_WEST_OPEN.west : ADV_EDGE_SKY[best.dir];
  const m = advEdgeRowsAt(rows, best.d);
  return {dir: best.dir, sky: m.sky, fog: m.fog, fogC: m.fogC};
}

/* ---------- 带帧(world-tuning·T-W1 §2.6, W1-03 南向接线): 局部坐标→世界坐标换算器 ---------- */

function advEdgeFrame(dir, g = ADV_EDGE_GEOM) {/* 带建场件的 160 基准「局部坐标」→
   世界坐标换算器, 换算只发生在带建场件与世界 I/O 的边界——a=沿边内容坐标
   (大图上可达 [−o, 159+o], 可为负), r=深度行(160 基准原字面量: 北 z 0..23 /
   南 z 128..159 / 西 x 0..31 / 东 x 128..159)。三条硬规则: ①散列自变量永远
   局部坐标(rand 吃 (a,r); 西/东帧内换序保 160² 相位); ②POI 引用用世界坐标
   (豁免圈 advEdgeKeep 在 rewrite 内吃 wx/wz=POI 内容锚, World 域比较);
   ③贴边件按离边距离(帧只管换算, 政策在调用方)。160² 恒等映射, 回归由七场景
   字节级快照锁兜底; 每次 advBuildEdgeBands() 每向建一次, 不进逐格循环。
   本卡(南)接线; 北/西/东映射按 §2.6 表先落, 消费随 W1-04/05/06 */
  const o = g.o;
  const lat = dir === 'west' || dir === 'east'; /* 西/东: 沿边轴是 z, wx/wz 与 rand 帧内换序 */
  const rBand = dir === 'north' ? [0, 23] : dir === 'south' ? [128, 159] :
      dir === 'west' ? [0, 31] : [128, 159];
  const wxOf = lat ? ((a, r) => dir === 'west' ? r : r + (g.east.fenceX - 157)) :
      ((a, r) => a + o.x); /* 东: 栅栏线相对 157 基准的位移(160² 恒 0) */
  const wzOf = lat ? ((a, r) => a + o.z) : dir === 'north' ? ((a, r) => r) :
      ((a, r) => r + 2 * o.z); /* 南: 深度贴世界南缘(r+2·o.z, 与 D−160 恒等) */
  /* 按向散列原点 org(硬规则①: 树家族吃局部坐标): SceneKit 家族以
     (x−org.x, z−org.z) 反解回该向带局部散列约定——north (a,r) / south (a,r)
     (深度重锚扣 D−160=2·o.z 回 160 基准行) / west·east (r,a)(与帧 rand 换序
     一致); 160² 下四向全 {x:0, z:0}=恒等, 七场景快照锁不动 */
  const org = lat ? {x: dir === 'east' ? g.east.fenceX - 157 : 0, z: o.z} :
      dir === 'north' ? {x: o.x, z: 0} : {x: o.x, z: 2 * o.z};
  return {
    dir, o, org, aLo: lat ? -o.z : -o.x, aHi: 159 + (lat ? o.z : o.x),
    rLo: rBand[0], rHi: rBand[1],
    wx: wxOf, wz: wzOf,
    get(a, y, r) {
      return getBlock(wxOf(a, r), y, wzOf(a, r));
    },
    put(a, y, r, id) {
      setBlockRaw(wxOf(a, r), y, wzOf(a, r), id);
    },
    top(a, r) {
      return ADV_GROUND + advHeightAt(wxOf(a, r), wzOf(a, r));
    },
    surfaceId(a, r) {
      return advEdgeSurfaceId(wxOf(a, r), wzOf(a, r));
    },
    rand(a, r, salt) {
      return lat ? SceneKit.rand(r, a, salt) : SceneKit.rand(a, r, salt);
    },
    rewrite(a1, a2, r1, r2, pick) {/* 原 advEdgeRewrite 帧版: pick(a, r) 收局部坐标;
        豁免圈用世界坐标(advEdgeKeep=POI 内容锚, 硬规则②); 逐字同判据(只换草皮) */
      for (let a = a1; a <= a2; a++) {
        for (let r = r1; r <= r2; r++) {
          const wx = wxOf(a, r); const wz = wzOf(a, r);
          if (advEdgeKeep(wx, wz)) continue;
          const top = ADV_GROUND + advHeightAt(wx, wz);
          if (getBlock(wx, top, wz) !== 1) continue; /* 只换草皮(结构/坑/水天然不碰) */
          const pair = pick(a, r);
          setBlockRaw(wx, top, wz, pair[0]);
          if (pair[1]) setBlockRaw(wx, top - 1, wz, pair[1]);
          if (pair[0] === B_ICE) {
            setBlockRaw(wx, top - 1, wz, B_WATER);
            setBlockRaw(wx, top - 2, wz, 2);
          }
        }
      }
    },
    decorate(a, r, id) {/* 原 advEdgeDecorate 帧版: 顶上无物才落; 脚下须实感地面 */
      const top = ADV_GROUND + advHeightAt(wxOf(a, r), wzOf(a, r));
      const sid = getBlock(wxOf(a, r), top, wzOf(a, r));
      if (sid === 0 || sid === B_WATER) return false;
      if (getBlock(wxOf(a, r), top + 1, wzOf(a, r)) !== 0) return false;
      setBlockRaw(wxOf(a, r), top + 1, wzOf(a, r), id);
      return true;
    },
  };
}

/* ---------- 带内地表确定性改写(共享缝) ---------- */

const ADV_EDGE_KEEP = [ /* 带内豁免圈: 观感件不被带覆盖(南花海——沙化毁花海) */
  {cx: ADV_MEADOW.cx, cz: ADV_MEADOW.cz, r: ADV_MEADOW.r + 1},
];
function advEdgeKeep(x, z) {
  for (const c of ADV_EDGE_KEEP) if (Math.hypot(x - c.cx, z - c.cz) <= c.r) return true;
  return false;
}

function advEdgeRewrite(x1, x2, z1, z2, pick) {/* 矩形带内草皮顶块确定性改写:
  pick(x,z) 返回 [地表 id, 垫底 id]; B_ICE 特例=冰面下垫水+泥(雪原湖先例) */
  for (let x = x1; x <= x2; x++) {
    for (let z = z1; z <= z2; z++) {
      if (advEdgeKeep(x, z)) continue;
      const top = ADV_GROUND + advHeightAt(x, z);
      if (getBlock(x, top, z) !== 1) continue; /* 只换草皮(结构/坑/水天然不碰) */
      const pair = pick(x, z);
      setBlockRaw(x, top, z, pair[0]);
      if (pair[1]) setBlockRaw(x, top - 1, z, pair[1]);
      if (pair[0] === B_ICE) {
        setBlockRaw(x, top - 1, z, B_WATER);
        setBlockRaw(x, top - 2, z, 2);
      }
    }
  }
}

function advEdgeSurfaceId(x, z) {/* 列表面块 id(带内装饰守卫用) */
  return getBlock(x, ADV_GROUND + advHeightAt(x, z), z);
}

function advEdgeDecorate(x, z, id) {/* 顶上无物才落(草丛/花同款判据); 脚下须实感地面 */
  const top = ADV_GROUND + advHeightAt(x, z);
  const sid = getBlock(x, top, z);
  if (sid === 0 || sid === B_WATER) return false;
  if (getBlock(x, top + 1, z) !== 0) return false;
  setBlockRaw(x, top + 1, z, id);
  return true;
}

/* ---------- 北带·雪原(z∈[0,24), 6 patch 序, 北 spec §2/§4/§5) ---------- */

function advEdgeNorthSurface(a, r) {/* patch 表(2026-11-06 走查修订: 植物过渡节奏)——
  草85:雪草15 → 草45:雪草55 → 雪60:雪草40 → 纯雪 → 纯雪→冰湖缘(每 patch 独立盐值,
  混铺在 4×4 patch 窗口内交错): 草皮占比沿 r 递减, home 草丛/花(「脚下草皮」判据)
  随之在带内自然渐稀——植物过渡发生在带内而非带缘一刀切。
  〔world-tuning·W1-05〕帧化: 参数改带局部坐标 (a, r)(纯局部查表, 参数在 160²
  即局部量; rewrite 的 pick 收 (a, r), 散列 fs.rand(a, r, 盐) 相位过帧——大图
  地表不再按世界 x 散列)——160² 恒等(a=x, r=z 逐位同旧) */
  const k = Math.floor((23 - r) / 4); /* 0..5 = p1..p6 */
  const rv = SceneKit.rand(a, r, 8101 + k);
  if (k === 0) return rv < 0.15 ? [B_SNOWY_GRASS, 0] : [1, 0];
  if (k === 1) return rv < 0.55 ? [B_SNOWY_GRASS, 0] : [1, 0];
  if (k === 2) return rv < 0.6 ? [B_SNOW, 0] : [B_SNOWY_GRASS, 0];
  if (k === 3) return [B_SNOW, 0];
  if (k === 4) return [B_SNOW, 0];
  /* p6: 冰湖缘——r 越北冰越多, r0 整行成镜面横带(远景「冰湖横带」的带内落地) */
  if (r === 0) return [B_ICE, 0];
  return SceneKit.rand(a, r, 8106) < 0.3 + (3 - r) * 0.1 ? [B_ICE, 0] : [B_SNOW, 0];
}

function advEdgeNorthStand(fs, a, r) {/* 带内材质守卫(装饰只落雪原面上)〔world-tuning·
  W1-05〕帧化: 材质查表走 fs.surfaceId(a, r); 黑巢 POI 圈不落——巢丘/敞廊是副本
  门脸, 装饰杉冠会顶高入口剖面列(观感守); 半径 9 = ADV_FLATS 黑巢压平圈同款。
  黑巢 2026-11-06 走查修订迁驻西带(26,72), 本圈随 ADV_NESTS 表键自动跟走、北带内
  已是无害空转——原样保留, 防表键回迁时北带装饰失守。硬规则②: 巢圈 hypot 用
  世界坐标(fs.wx/fs.wz 对巢世界坐标, POI 引用不过帧)——160² 恒等(wx=a, wz=r) */
  if (Math.hypot(fs.wx(a, r) - ADV_NESTS[3].x, fs.wz(a, r) - ADV_NESTS[3].z) <= 9) return false;
  const sid = fs.surfaceId(a, r);
  return sid === B_SNOW || sid === B_SNOWY_GRASS || sid === B_ICE;
}

function advEdgeNorthPile(fs, a, r) {/* 雪堆: 单块雪(〔world-tuning·W1-05〕帧化:
  守卫与落位全走帧局部坐标) */
  if (!advEdgeNorthStand(fs, a, r)) return;
  fs.decorate(a, r, B_SNOW);
}

function advEdgeNorthSpruce(fs, a, r, salt) {/* 寒带落雪杉(落位政策+雪根座; 锥冠几何与
  覆雪置换走 SceneKit.pineSnowy, 2026-11-12 树家族收编): 原木干+
  锥形叶冠, 冠顶帽与冠肩两层正交位盖覆雪树叶 B_SNOWY_LEAVES——「落满雪的针叶树」
  观感 (2026-11-06 走查修订: 雪原里绿树不合理, 全带杉一律落雪, 角叶留绿透针叶底色;
  同日 T12 级联修订: 冠盖原盖 B_SNOW 无级联性质, 树倒后悬空残留——换覆雪树叶
  (need:{id:5,dist:4} 与树叶同口径), 树倒冠雪随冠一起消散, 用户实机走查拍板)。
  雪根座: 干基先垫雪(洼地越深垫越高), 干基恒 ≥y26——雪原杉永不呈现「y25/26
  双格原木干柱」剖面, 树根埋雪堆也合寒带语义, 不与家园侧选树/砍树级联口径相撞。
  〔world-tuning·W1-05〕帧化: 材质/柱读写全走帧局部坐标; 山体足迹判据走世界坐标
  调 MountainH(判据已 g 化, 函数内部自换内容 a); pineSnowy 加尾参 fs.org(帧按向
  散列原点——干高散列吃内容坐标 (a, r), 大图与 160² 同相位, 带等价关键) */
  const sid = fs.surfaceId(a, r);
  /* 草皮也接(只此一件放宽 stand): 渐衰草皮上的雪杉=过渡带「树线」语义;
     其余建造面(巢丘/敞廊/水/裸岩)照旧排除 */
  if (sid !== 1 && sid !== B_SNOWY_GRASS && sid !== B_SNOW && sid !== B_ICE) return;
  if (advEdgeNorthMountainH(fs.wx(a, r), fs.wz(a, r)) > 0) return; /* 山体足迹不落杉(几何同一权威) */
  const top = fs.top(a, r);
  if (fs.get(a, top + 1, r) !== 0) return;
  const ped = 1 + Math.max(0, ADV_GROUND - top); /* 雪根座: 高度场 -n → 垫 n+1 层 */
  for (let i = 1; i <= ped; i++) fs.put(a, top + i, r, B_SNOW);
  /* 覆雪锥冠: 家族两遍式置换(冠顶/冠肩正交四叶换雪叶+顶帽), crown 家族内部
     派生——旧「同式复算干高找 crown」段随收编删除 */
  SceneKit.pineSnowy(fs.wx(a, r), top + ped + 1, fs.wz(a, r), salt, B_SNOWY_LEAVES, fs.org);
}

function advEdgeNorthMountainH(x, z, g = ADV_EDGE_GEOM) {/* 山体格高纯函数(0=足迹外): 峰高/半宽/脊线段锚
  插值 + t^2.6 凹坡剖面, 东端收势同款折算——Barrier 建体与 Dress 落杉共用同一
  几何权威(杉不落足迹: 干埋石里会让「砍树重建复活半截山」成为级联红线破绽)。
  〔world-tuning·W1-02〕段索引自变量改沿边内容坐标 a=x−g.o.x 并**去掉 160 基准
  隐藏夹紧**(s 延到负与 >9); 东端收势起点改 g.north.taperX(=栅栏线−13, 让位
  东带随尺寸重锚)。160²(o=0, x<160 时 s≤9, taper=144)逐值与旧字面量一致——
  存量测试是裁判 */
  if (x < 0 || x >= WORLD_W || z < 1 || z > 23) return 0;
  const a = x - g.o.x;
  const s = Math.floor(a / 16);
  const f = (a - s * 16) / 16;
  const H0 = 13 + Math.floor(SceneKit.rand(s, 0, 8141) * 6);
  const H1 = 13 + Math.floor(SceneKit.rand(s + 1, 0, 8141) * 6);
  const W0 = 5 + Math.floor(SceneKit.rand(s, 1, 8142) * 3);
  const W1 = 5 + Math.floor(SceneKit.rand(s + 1, 1, 8142) * 3);
  const Z0 = 9 + Math.floor(SceneKit.rand(s, 2, 8143) * 3);
  const Z1 = 9 + Math.floor(SceneKit.rand(s + 1, 2, 8143) * 3);
  let H = Math.round(H0 + (H1 - H0) * f);
  const W = Math.round(W0 + (W1 - W0) * f);
  const zc = Math.round(Z0 + (Z1 - Z0) * f);
  if (x >= g.north.taperX) H = Math.round(H * Math.max(0, 1 - (x - g.north.taperX) / 13));
  const dz = Math.abs(z - zc);
  if (dz >= W) return 0;
  return Math.max(0, Math.round(H * Math.pow((W - dz) / W, 2.6)));
}

function advEdgeNorthBarrier(fs) {/* 未解锁屏障=巍峨高山脊(北 spec §4, 2026-11-06 走查修订
  替换雪崩堆矮丘——用户反馈「雪山也是墙的感觉, 要巍峨高山、有爬的欲望」):
  连绵山脊横贯全带, 每 16 列一段锚(峰高 13~18 / 半宽 5~7 / 脊线 z 9~11 微蜿蜒),
  段间线性插值=山势起伏无锯齿; 剖面几何唯一权威=advEdgeNorthMountainH(纯函数)。
  剖面为凹坡: 南麓起步 1~2 级 1 格缓阶(看得见脚点=「爬的欲望」), 随即升到 ≥2
  格级差(本游戏跳跃约 1 格, 翻不过——屏障语义不变, 不可挖保护判据已落地
  (advEdgeProtectedAt, T7 转正))。
  雪顶石身: 石芯(id 3)+顶盖 B_SNOW 1~3 层随峰高加厚, 檐下缘散 B_ICE 冻舌;
  南麓碎石坡(雪堆/裸石)稀疏点景。东端收势经 MountainH 内 g.north.taperX(栅栏线
  −13, 让位东带栅栏/小镇天际线)。豁免走地表守卫天然让位: 巢丘(土面)/山洞口小丘
  (泥面)/两处敞廊(空气面)不落山体——洞口与洞道从山体鞍部/山腹穿过(山压洞顶=
  「山腹隧道」观感, 动线零改动)。盐值 8141~8145(北带 81xx 段未用位, 旧雪崩堆
  8131/8132 随件退役)。
  〔world-tuning·W1-05〕帧化: 循环界改 a 域(fs.aLo..fs.aHi, 带矩形世界域由帧
  映射给出, 不再拿 WORLD_W 当界; r=深度行 160 基准原字面量 1..23)、柱读写/
  散列全走帧(fs.rand(a, r, 盐) 硬规则①)、山体剖面走世界坐标调 MountainH
  (判据内部自换内容 a)——160² 恒等(a=x, r=z 逐位同旧) */
  if (advEdgeOpenDir('north')) return; /* 〔世界边界·T8〕单一开放判据换源:
     强制缝或北随 snow 解锁即不建山体(建场读键, 清场重建自动生效) */
  for (let a = fs.aLo; a <= fs.aHi; a++) {
    for (let r = 1; r <= 23; r++) {
      const h = advEdgeNorthMountainH(fs.wx(a, r), fs.wz(a, r));
      if (h <= 0) continue;
      const top = fs.top(a, r);
      const sid = fs.get(a, top, r);
      if (sid !== B_SNOW && sid !== B_SNOWY_GRASS && sid !== B_ICE) continue;
      const cap = h >= 11 ? 3 : (h >= 7 ? 2 : 1); /* 雪盖随峰高: 高峰 3 层矮峰 1 层 */
      for (let i = 1; i <= h; i++) {
        let id = 3; /* 石身 */
        if (i > h - cap) {
          id = B_SNOW; /* 顶盖雪 */
        } else if (i > h - cap - 2 && fs.rand(a, r + i * 7, 8144) < 0.15) {
          id = B_ICE; /* 檐下冻舌: 雪线正下方偶发冻结带 */
        }
        fs.put(a, top + i, r, id);
      }
    }
    /* 南麓碎石坡: 山足外缘稀疏雪包/裸石(寒带点景, 顶上无物才落; 山足行从
       MountainH 剖面反推, 与山体几何同一权威) */
    if (fs.rand(a, 0, 8145) < 0.1) {
      let foot = 0;
      for (let r = 23; r >= 1; r--) {
        if (advEdgeNorthMountainH(fs.wx(a, r), fs.wz(a, r)) > 0) {
          foot = r;
          break;
        }
      }
      const rr = foot + 1 + Math.floor(fs.rand(a, 1, 8145) * 2);
      if (foot > 0 && rr <= 23) {
        fs.decorate(a, rr, fs.rand(a, 2, 8145) < 0.5 ? B_SNOW : 3);
      }
    }
  }
}

function advEdgeNorthDress(fs) {/* p1~p3 装饰件(北 spec §2 表 2026-11-06 走查修订):
  160 列分 10 窗, 每窗按密度落位, 窗内坐标散列决定(确定性); 植物过渡节奏与地表
  查表联动——z19~21 草缘零星雪堆(home 植物渐稀处寒带件登场), z16~18 山根孤杉+
  雪堆, z13~15 坡麓云杉+雪堆(寒带植被渐密; 命中山体足迹的杉由落杉守卫自动跳过
  =树线贴着山根走); 全带杉一律落雪(冠盖见 advEdgeNorthSpruce); 旧 p5 冰点随
  山体占地并入取消。
  〔world-tuning·W1-05〕帧化+延展: 窗口索引 w∈[floor(aLo/16), floor(aHi/16)]
  (Math.floor 负索引——大图 aLo=−o.x → w=−5 起, 窗随内容 a 域延展); fR 下标序
  散列(w=窗序内容相位, 非世界坐标)原样不动; 落位 bx+fR 即内容 a, 喂帧换算世界
  坐标(大图窗外溢出落在 a 域闭环内: floor 对齐保证落位⊆[aLo, aHi])——
  160² 恒等(w=0..9, 落位/散列逐位同旧) */
  const fR = (w, k, salt, n) => Math.floor(SceneKit.rand(w, k, salt) * n);
  for (let w = Math.floor(fs.aLo / 16); w <= Math.floor(fs.aHi / 16); w++) {
    const bx = w * 16;
    advEdgeNorthPile(fs, bx + fR(w, 1, 8111, 16), 19 + fR(w, 2, 8111, 3)); /* p1 草缘初雪堆 */
    advEdgeNorthSpruce(fs, bx + fR(w, 3, 8121, 16), 16 + fR(w, 4, 8121, 3), 8122); /* p2 山根孤杉(落雪) */
    advEdgeNorthPile(fs, bx + fR(w, 5, 8123, 16), 16 + fR(w, 6, 8123, 3)); /* p2 雪堆 */
    fs.decorate(bx + fR(w, 7, 8125, 16), 15 + fR(w, 8, 8125, 6), 3); /* 裸石: 寒带碎石点景 */
    advEdgeNorthSpruce(fs, bx + fR(w, 9, 8126, 16), 14 + fR(w, 10, 8126, 3), 8124); /* p3 坡麓云杉(落雪) */
    advEdgeNorthPile(fs, bx + fR(w, 11, 8127, 16), 13 + fR(w, 12, 8127, 3)); /* p3 雪堆 */
    advEdgeNorthPile(fs, bx + fR(w, 13, 8133, 16), 1 + fR(w, 14, 8133, 3)); /* p6 冰湖缘雪堆(山北麓) */
  }
}

function advEdgeNorthFar(fs) {/* 远景剪影(北 spec §5, 2026-11-06 走查修订): 主剪影已是
  高山脊本体(见 advEdgeNorthBarrier), 本段只留山脚点景——落雪云杉 3 株+冰崖一件
  (B_ICE 崖身+雪盖, 山足冰川舌)+远排小杉, 全部地形生成物, 零新贴图。
  〔world-tuning·W1-05〕帧化: 定点件随内容平移——三杉 (80,3)/(86,2)/(92,3)、
  冰崖 a40..43、远排小杉 a118..142 全是内容 a(大图 +o.x 贴世界缘), 读写走帧。
  160² 恒等(帧零偏移) */
  advEdgeNorthSpruce(fs, 80, 3, 8134);
  advEdgeNorthSpruce(fs, 86, 2, 8135);
  advEdgeNorthSpruce(fs, 92, 3, 8136);
  /* 冰崖: 崖身 3~4 高 + 雪盖(r0..2 在山体足迹外, 山脚下临冰湖) */
  for (let a = 40; a <= 43; a++) {
    for (let r = 0; r <= 2; r++) {
      if (!advEdgeNorthStand(fs, a, r)) continue;
      const top = fs.top(a, r);
      if (fs.get(a, top + 1, r) !== 0) continue;
      const h = 3 + ((a + r) % 2 === 0 ? 1 : 0);
      for (let i = 1; i <= h; i++) fs.put(a, top + i, r, B_ICE);
      fs.put(a, top + h + 1, r, B_SNOW);
    }
  }
  for (let a = 118; a <= 142; a += 6) advEdgeNorthSpruce(fs, a, 2, 8137 + a); /* 远排小杉——
    r=2 起(非 r=1): setBlockRaw 无界检查, r=1 的冠层 dz=-2 会把叶子写进 r=-1,
    平面数组下标回卷落南缘行(污染南带+破确定性); r=2 起冠层贴 r0 冰面
    走真实空气守卫; 山体足迹 r≥3 且 r3 处剖面值恒 0, 本排不受山体影响 */
}

function advEdgeNorth(fs) {/* 〔world-tuning·W1-05〕帧化: 收北带帧, 带矩形世界域由帧
  映射(a 域全宽 [−o.x, 159+o.x], r=深度行 160 基准原字面量, 北向 wz=r 原点侧
  恒等)给出, 不再拿 WORLD_W 当界; 地表改写走 fs.rewrite(pick 收 (a, r), 豁免圈
  advEdgeKeep 帧内已按世界坐标处理)——160² 恒等, 大图整带随帧平移 */
  fs.rewrite(fs.aLo, fs.aHi, 0, 23, advEdgeNorthSurface);
  advEdgeNorthDress(fs);
  advEdgeNorthBarrier(fs);
  advEdgeNorthFar(fs);
}

/* ---------- 南带·沙漠(z∈[128,160), 32 列查表, 南 spec §2/§4) ---------- */

const ADV_EDGE_SOUTH_ROW = 'GGGGSGGSSGSSSSSSSSSSSSSSSWWSSSS'; /* b0..31 查表(spec §2 权威
  + 走查反馈修订 2026-11-06): G=保留草皮 S=沙(8) W=绿洲水+沙底; 沙斑点注释与 §3
  「b4 才见沙斑」以查表为准; 修订: b13 草残点改沙——apron z139..143 全裸沙不落件
  (防垫脚/搭桥翻丘, 见 south-spec 走查反馈修订·修订1) */
function advEdgeSouthSurface(x, z) {
  const c = ADV_EDGE_SOUTH_ROW[z - 128];
  if (c === 'G') return [1, 0];
  if (c === 'S') return [8, 0];
  return [B_WATER, 8]; /* W */
}

function advEdgeSouthSwell(x, z) {/* 背风沙海起伏高度(z148..159): 双正弦叠加取整 0..3,
  0=丘间洼地(远端零星绿意的落点); 确定性纯函数, 与主脊线合成「一大片沙丘丘原」 */
  if (z < 148 || z > 159) return 0;
  const sw = 1.6 * Math.sin(x * 0.083 + z * 0.19 + 2.1) + 1.2 * Math.sin(x * 0.031 + 0.7);
  return Math.max(0, Math.round(sw));
}

function advEdgeSouthTop(fs, a, r) {/* 带内柱顶(帧局部坐标): 地形(世界高度场经帧
  换算 fs.top)+沙海堆高(局部量 Swell); 丘区饰件/露头坐落基准 */
  return fs.top(a, r) + advEdgeSouthSwell(a, r);
}

function advEdgeSouthCrest(x) {/* 主脊线高度场(4..10): 双正弦不同周期叠加, 沿 x 连绵
  起伏(相邻列高度变化 ≤~0.3=缓), 4 下限保屏障语义、10 上限不压远景天际线 */
  const h = 7 + 2.2 * Math.sin(x * 0.11 + 1.7) + 1.6 * Math.sin(x * 0.041 + 0.6);
  return Math.max(4, Math.min(10, Math.round(h)));
}

function advEdgeSouthDecorate(fs, a, r, id) {/* 丘区版饰件落位(帧局部坐标): 坐标含
  沙海堆高, 判据同 advEdgeDecorate(脚下实感地面 + 顶上无物才落) */
  const top = advEdgeSouthTop(fs, a, r);
  const sid = fs.get(a, top, r);
  if (sid === 0 || sid === B_WATER) return false;
  if (fs.get(a, top + 1, r) !== 0) return false;
  fs.put(a, top + 1, r, id);
  return true;
}

function advEdgeSouthScrub(fs, a, r, salt) {/* 低矮耐旱树(走查修订 2「多点低矮的树」)
  落位政策薄壳(帧局部坐标): 矮干+扁小冠的几何走 SceneKit.scrub(2026-11-12 树家族
  收编, 同盐同形零变更), 总高 3~4=home 橡树/松杉一半高; org=fs.org(帧按向散列
   原点)首个消费者
  (干高/缺角散列吃内容坐标, 带等价同相位); 界内守卫改 a 域(带沿边世界域由帧
  映射+SceneKit 内核守卫兜), 沙面/顶上净空判据在此 */
  if (a < fs.aLo + 1 || a > fs.aHi - 1) return false;
  const top = advEdgeSouthTop(fs, a, r);
  if (fs.get(a, top, r) !== 8) return false; /* 只立沙面/丘面(草面归 home 树) */
  if (fs.get(a, top + 1, r) !== 0) return false;
  SceneKit.scrub(fs.wx(a, r), top, fs.wz(a, r), salt, fs.org);
  return true;
}

function advEdgeSouthOutcrop(fs, a, r) {/* 砂岩露头(帧局部坐标, 定点内容锚随帧
  平移): 2~3 高单柱 + 贴脚一块(坐标含丘面堆高, 基部半埋进丘面=岩石露头观感) */
  const top = advEdgeSouthTop(fs, a, r);
  const h = 2 + (fs.rand(a, r, 8204) > 0.5 ? 1 : 0);
  for (let i = 1; i <= h; i++) fs.put(a, top + i, r, B_SANDSTONE);
  fs.put(a + 1, top + 1, r, B_SANDSTONE);
}

function advEdgeSouthDress(fs) {/* 段C 饰件(南 spec §2 + 走查反馈修订 2·植被过渡;
  〔world-tuning·W1-03〕帧化: 循环界改 a 域、散列自变量全改局部坐标 fs.rand,
  字面量/盐/密度逐字不动——160² 恒等):
  入口侧 b0..b3 草丛+花密度较高逐行渐降 → 带内沙斑(b4..b10)零星草丛渐稀 + 低矮
  耐旱树(b5..b8, 距 apron ≥8 列=树冠搭不了桥) → 背风沙海(b20..b31)丘原起伏 +
  洼地零星草丛/低矮树; b10/b28 枯灌木 · b21 仙人掌 2 高 · b23/b25 砂岩露头沿用;
  apron z139..143 裸沙不落件(修订 1: 防垫脚翻丘); 建场序=先堆沙海后落饰件
  (饰件坐标吃堆高, 不被沙海埋掉) */
  for (let a = fs.aLo; a <= fs.aHi; a++) {
    /* 入口侧 home 植被(草面上, 0.26→0.20→0.15→0.10 逐行渐降; 花不在此撒——
    花田(ADV_MEADOW)花海 r 圈已自然漫到 b9, 「花丛只在核心圈/花田/东带」的
    全图扫描口径不被南带新花破掉) */
    if (fs.rand(a, 128, 8212) > 0.74) advEdgeSouthDecorate(fs, a, 128, B_GRASS_TUFT);
    if (fs.rand(a, 129, 8212) > 0.80) advEdgeSouthDecorate(fs, a, 129, B_GRASS_TUFT);
    if (fs.rand(a, 130, 8212) > 0.85) advEdgeSouthDecorate(fs, a, 130, B_GRASS_TUFT);
    if (fs.rand(a, 131, 8212) > 0.90) advEdgeSouthDecorate(fs, a, 131, B_GRASS_TUFT);
    /* 带内沙斑零星草丛(0.12→0.08→0.05 渐稀, 只长沙面=「沙里一撮撮绿」) */
    if (fs.rand(a, 132, 8215) > 0.88 && fs.surfaceId(a, 132) === 8) {
      advEdgeSouthDecorate(fs, a, 132, B_GRASS_TUFT);
    }
    if (fs.rand(a, 135, 8215) > 0.92 && fs.surfaceId(a, 135) === 8) {
      advEdgeSouthDecorate(fs, a, 135, B_GRASS_TUFT);
    }
    if (fs.rand(a, 138, 8215) > 0.95 && fs.surfaceId(a, 138) === 8) {
      advEdgeSouthDecorate(fs, a, 138, B_GRASS_TUFT);
    }
    /* 低矮耐旱树(沙斑里零星; b≤8 距坡脚 b16 ≥8 行, 树冠够不着坡脚) */
    if (fs.rand(a, 134, 8216) > 0.955) {
      advEdgeSouthScrub(fs, a, 133 + Math.floor(fs.rand(a, 135, 8217) * 4), 8218);
    }
    /* b10/b28 枯灌木(沿用 spec §2) */
    if (fs.rand(a, 138, 8201) > 0.92) advEdgeSouthDecorate(fs, a, 138, B_DEAD_BUSH);
    if (fs.rand(a, 156, 8202) > 0.92) advEdgeSouthDecorate(fs, a, 156, B_DEAD_BUSH);
  }
  /* 背风沙海: 0..3 丘原起伏(只堆沙面, 绿洲水不碰; 先堆后饰) */
  for (let r = 148; r <= 159; r++) {
    for (let a = fs.aLo; a <= fs.aHi; a++) {
      const sh = advEdgeSouthSwell(a, r);
      if (sh <= 0) continue;
      const top = fs.top(a, r);
      if (fs.get(a, top, r) !== 8) continue;
      for (let i = 1; i <= sh; i++) fs.put(a, top + i, r, 8);
    }
  }
  /* b21 仙人掌 2 高(沿用 spec §2, 丘面坐标; 步进起点 6/步长 12 是内容相位,
  不动——界改 a 域) + b23/b25 砂岩露头(沿用 spec §5) */
  for (let a = 6; a <= fs.aHi; a += 12) {
    const t = advEdgeSouthTop(fs, a, 149);
    if (fs.get(a, t, 149) === 8 && fs.get(a, t + 1, 149) === 0) {
      fs.put(a, t + 1, 149, B_CACTUS);
      fs.put(a, t + 2, 149, B_CACTUS);
    }
  }
  advEdgeSouthOutcrop(fs, 52, 151);
  advEdgeSouthOutcrop(fs, 104, 153);
  /* 沙海零星绿意(修订 2 的远端档): 草丛只落洼地(堆高=0), 低矮树沙面上零星;
  a 从 1 起(冠层 dx±1 守卫语义在 a 域保持, 落位政策在 advEdgeSouthScrub) */
  for (let a = 1; a <= fs.aHi - 1; a++) {
    if (fs.rand(a, 152, 8219) > 0.958) {
      advEdgeSouthScrub(fs, a, 150 + Math.floor(fs.rand(a, 153, 8220) * 7), 8221);
    }
    const vz = 150 + Math.floor(fs.rand(a, 155, 8222) * 8);
    if (fs.rand(a, 155, 8223) > 0.955 && advEdgeSouthSwell(a, vz) === 0) {
      advEdgeSouthDecorate(fs, a, vz, B_GRASS_TUFT);
    }
  }
}

function advEdgeSouthBarrier(fs) {/* 未解锁屏障=连绵大沙丘(南 spec §4 + 走查反馈修订 1·
  2026-11-06): 原沙暴墙柱阵被走查读成「一堵墙」——改沙丘丘原语言: 脊线沿 a 双正弦
  起伏(4..10 高渐次, 丘非墙), 剖面四段=迎风坡脚(h1 ≥2)→陡升(h2−h1=2)→脊顶(C)→
  背风肩(h4=C−2 缓落接沙海); 砂岩只做脊顶零星露头(非柱芯节奏); 屏障语义不变:
  坡脚级差 ≥2(跳跃 1.42 格翻不过)+陡升级差恒 2(垫脚石即便够到坡脚顶也止步于此),
  位置 b16..19 与 spec §4 一致; 不可挖/禁放保护判据已落地(advEdgeProtectedAt/
  advEdgeProtectedZone, T7 转正); 沙暴动效销项: 不做(C4, 2026-11-06——纯沙丘
  地形无特效件, 走查通过; 沙丘地形直接作解锁态「沙暴散去」的地形底)。
  〔world-tuning·W1-03〕帧化: 循环界改 a 域、rand 改局部坐标, 剖面算术逐字不动 */
  if (advEdgeOpenDir('south')) return; /* 〔世界边界·T8〕单一开放判据换源:
     强制缝或南随 desert 解锁即不建沙丘 */
  for (let a = fs.aLo; a <= fs.aHi; a++) {
    const C = advEdgeSouthCrest(a);
    const h1 = Math.max(2, Math.round(C / 2)); /* 迎风坡脚: 级差 ≥2=跳不过 */
    const h2 = Math.min(C, Math.max(h1 + 2, C - 2)); /* 陡升: 级差 ≥2 续障(C ≥ h1+2 恒成立) */
    const h4 = Math.max(1, C - 2); /* 背风肩: 缓落进沙海 */
    for (const [r, h] of [[144, h1], [145, h2], [146, C], [147, h4]]) {
      const top = fs.top(a, r);
      if (fs.get(a, top, r) !== 8) continue; /* 只立在带内沙面上 */
      for (let i = 1; i <= h; i++) fs.put(a, top + i, r, 8);
    }
    /* 脊顶砂岩零星露头: 脊顶 1~2 块换砂岩(岩石从沙脊里探头, 走查修订「零星点缀」) */
    if (fs.rand(a, 146, 8224) > 0.93) {
      const top = fs.top(a, 146);
      if (fs.get(a, top + C, 146) === 8) {
        fs.put(a, top + C, 146, B_SANDSTONE);
        if (fs.rand(a, 147, 8225) > 0.5) fs.put(a, top + C - 1, 146, B_SANDSTONE);
      }
    }
  }
}

function advEdgeSouth(fs) {/* 〔world-tuning·W1-03〕帧化: 收南带帧, 带矩形世界域
  由帧映射(a 域全宽)给出, 不再拿 WORLD_W 当界; 160² 恒等, 大图贴世界南缘 */
  fs.rewrite(fs.aLo, fs.aHi, 128, 159, advEdgeSouthSurface);
  advEdgeSouthDress(fs);
  advEdgeSouthBarrier(fs);
}

/* ---------- 西带·沼泽(x∈[0,32), 7 patch 序, 西 spec §2/§4/§5) ---------- */

function advEdgeWestSurface(fw, a, r) {/* 带内格序 k=31−r(东→西): 草掺泥25% → 泥嵌草斑
  → 全泥 →〔屏障深水带 k13~18〕→ 泥+苔石斑 → 沼泽暗绿 → 沼泽纯色。
  登记偏差: ⑥⑦「暗绿 #4D753D」无图集格位(零新贴图红线), 以泥/草混铺替代
  〔world-tuning·W1-06〕帧化: 参数改带局部坐标 (a=沿边 z, r=深度 x), 散列过帧
  fw.rand(a, r, 盐)(西向帧内换序 (r, a) 保 160² 相位); 黑巢走廊比较走世界坐标
  (fw.wx/fw.wz 对 ADV_NESTS[3], 硬规则②——big 侧巢平移, 圆随 POI 走) */
  /* 黑巢涌出走廊钉泥(走查修订 2026-11-06): 洞口前坪 z+6..z+9 双列钉泥面——
     草丛不长上门脸(colTop 断言: 入口剖面列不被草丛顶高, 涌出怪落位不踩草皮缝) */
  const ddx = fw.wx(a, r) - ADV_NESTS[3].x; const ddz = fw.wz(a, r) - ADV_NESTS[3].z;
  if (ddx >= -1 && ddx <= 0 && ddz >= 6 && ddz <= 9) return [2, 0];
  const k = 31 - r;
  const rv = fw.rand(a, r, 8301);
  if (k <= 3) return rv < 0.25 ? [2, 0] : [1, 0];
  if (k <= 7) return rv < 0.75 ? [2, 0] : [1, 0];
  if (k <= 12) return [2, 0];
  if (k <= 18) {/* 迷雾深水带: 六格水体南北贯穿(泥底=沼泽水洼先例)。〔世界边界·T8〕
      解锁态换泥岸步道(west-spec §4.3 定稿内容: 同格位同坐标, 不挪带不挪传送线)
      ——泥面打底, 最西四列(k15..18)各散一个落点: k16..18 苔石垫脚×3/k15 残留
      小水洼 1 格; 锁定态冒头位 (15,48)/(16,104) 在解锁态不再落水,
      advEdgeWestBarrier 的水守卫自然让位(两处无头, 无需改 barrier)。盐 8306
      (83xx 段新档, 8301~8305 已在册不踩); 掷点域收窄 a∈[24,127]: 北避 NW 角
      内容行 a16..19(CornerSweep 融冰区), 南避 a≥128(南带沙行会被改写守卫
      「只换草皮」跳过 → 垫脚不足 3); 以局部深度 r 掷、第二参保持占位 0(原
      「以世界 x 掷」的列一掷确定性——x 本就是恒等深度轴 r, 不过帧), 掷出的
      行值按内容 a 比较随帧平移(160² 恒等; 确定性逐字节可钉: 实算 r13→a108/
      r14→a122/r15→a84 苔石, r16→a98 水洼) */
    if (!advEdgeOpenDir('west')) return [B_WATER, 2];
    if (r > 16) return [2, 0]; /* r17/18(靠岸两列 k13/k14)纯泥, 不落垫脚 */
    const wa = 24 + Math.floor(SceneKit.rand(r, 0, 8306) * 104);
    if (a !== wa) return [2, 0];
    return r === 16 ? [B_WATER, 2] : [14, 0]; /* r16 残留水洼/r13..15 苔石垫脚 */
  }
  if (k <= 22) return rv < 0.18 ? [14, 0] : [2, 0]; /* 苔石斑(id 14 T_MOSSY) */
  if (k <= 26) return rv < 0.75 ? [2, 0] : [1, 0];
  return [2, 0];
}

function advEdgeWestPools(fw) {/* 水洼(②③⑥⑦ patch): 2 格宽(沿深度 r)+泥底, 稀疏确定性;
  守卫=地表草/泥(屏障水带与丘体不碰); 走查修订(2026-11-06): 密度西向渐密
  (②段 0.8% → ③段 1.25%, 入口水洼稀→带内密, 配合兰花 ramp 的植被过渡),
  黑巢 r9 圈不落(副本迁驻西带随迁的守卫——水洼不淹洞口台阶/敞廊前坪,
  r9=ADV_FLATS 黑巢压平圈同款口径)。〔world-tuning·W1-06〕帧化: 循环域
  a∈[fw.aLo, fw.aHi](沿边全宽, 大图自动延展), 散列过帧 fw.rand(a, r, 盐),
  r9 圈比较走世界坐标(fw.wx/fw.wz 对 ADV_NESTS[3], 硬规则②) */
  for (let a = fw.aLo; a <= fw.aHi; a++) {
    for (let r = 0; r < 31; r++) {
      const k = 31 - r;
      const inPool = (k >= 4 && k <= 12) || (k >= 23 && k <= 26) || k >= 27;
      if (!inPool) continue;
      if (fw.rand(a, r, 8302) <= (k <= 7 ? 0.992 : 0.9875)) continue;
      for (const rr of [r, r + 1]) {
        const ddx = fw.wx(a, rr) - ADV_NESTS[3].x; const ddz = fw.wz(a, rr) - ADV_NESTS[3].z;
        if (ddx * ddx + ddz * ddz <= 81) continue; /* 黑巢 r9 圈: 副本门脸前坪不淹 */
        const top = fw.top(a, rr);
        const sid = fw.get(a, top, rr);
        if (sid !== 1 && sid !== 2) continue;
        fw.put(a, top, rr, B_WATER);
        fw.put(a, top - 1, rr, 2);
      }
    }
  }
}

function advEdgeWestBarrier(fw) {/* 迷雾深水带的点睛件: 苔石冒头 ×2(暗示水深路断);
   横雾带不走物件——由天/雾锚点在屏障处的 0.88 浓度档承担(advEdgeSkyAt west 行)。
   T7 转正(E3 销项): 岸边兰花 (13,47)/(13,105) 两处调用删除——落点在深水带列
   (r13..18), advEdgeDecorate 水面守卫恒拒=从未落花的死调用(观感零变化, 逐格
   核对两格顶上恒空); 「岸边兰花」观感诉求登记备查——若补须挪 r12/r19 泥岸列,
   属新观感须再走查, 默认不做。〔world-tuning·W1-06〕帧化: 冒头位是内容定点
   (r=15, a=48)/(r=16, a=104), 读写过帧随带平移(160² 恒等) */
  for (const [a, r] of [[48, 15], [104, 16]]) {
    const top = fw.top(a, r);
    if (fw.get(a, top, r) === B_WATER) fw.put(a, top + 1, r, 14);
  }
}

function advEdgeWestHut(fw) {/* 远景·高脚木屋剪影(西 spec §5): 几何已收编
    PrefabKit(蓝图件库 P0: 西带款 v——5×5/桩脚逐柱跟地形/无门/阶梯顶/顶沿火把,
    等价迁移零行为变更), 立在屏障以西雾区(「雾中显影」由天/雾锚点承担);
    近旁兰花是落位政策, 留壳不进 kit。〔world-tuning·W1-06〕帧化: 定点内容
    (r=2, a=24) 随帧平移(place 收世界坐标=帧换算值; ground 回调本就收世界
    坐标, 原样透传), 近旁兰花 decorate 过帧(a=20/28, r=6) */
  PrefabKit.place('stilt-hut', fw.wx(24, 2), ADV_GROUND, fw.wz(24, 2), {
    size: {hx: 2, back: 2, front: 2},
    piles: 'terrain', ground: advHeightAt,
    door: false, roof: 'stepped', chest: false, torch: 'rim', steps: 0,
  });
  fw.decorate(20, 6, B_ORCHID); /* 木屋近旁兰花 ×2(远景清单) */
  fw.decorate(28, 6, B_ORCHID);
}

function advEdgeWestOrchids(fw) {/* ⑤段/⑦段兰花散布(西 spec §2 表): 稀疏确定性;
  走查修订(2026-11-06): 增入口段渐密 ramp(r28..31 0.3% → r24..27 0.5% →
  r19..23 0.8%, 盐 8305 新档不踩既有 83xx)——home 草丛随带内草皮份额自然消长
  (改写段草皮东密西疏), 兰花反向渐密, 植被消长全程发生在带内;
  黑巢 r9 圈不落(副本门脸不长花, 压平圈同款口径)。
  〔world-tuning·W1-06〕帧化: 循环域 a∈[fw.aLo, fw.aHi], 散列过帧
  fw.rand(a, r, 盐)(ramp 档位按内容深度 r), r9 圈比较走世界坐标(硬规则②) */
  for (let a = fw.aLo; a <= fw.aHi; a++) {
    if (fw.rand(a, 11, 8303) > 0.995) {
      fw.decorate(a, 10 + Math.floor(fw.rand(a, 11, 8304) * 4), B_ORCHID);
    }
    if (fw.rand(a, 2, 8303) > 0.995) {
      fw.decorate(a, Math.floor(fw.rand(a, 2, 8304) * 5), B_ORCHID);
    }
    for (let r = 19; r <= 31; r++) {
      const k = 31 - r;
      const p = k <= 3 ? 0.003 : (k <= 7 ? 0.005 : 0.008);
      if (fw.rand(a, r, 8305) <= 1 - p) continue;
      const ddx = fw.wx(a, r) - ADV_NESTS[3].x; const ddz = fw.wz(a, r) - ADV_NESTS[3].z;
      if (ddx * ddx + ddz * ddz <= 81) continue; /* 黑巢 r9 圈 */
      fw.decorate(a, r, B_ORCHID);
    }
  }
}

function advEdgeWest(fw) {/* 〔world-tuning·W1-06〕帧化: 收西带帧, 带矩形世界域
  由帧映射(a 域全宽 [−o.z, 159+o.z], r=深度列 0..31 原点侧恒等)给出, 不再拿
  WORLD_D 当界; 160² 恒等, 大图沿边全高延展(西缘贴世界西缘) */
  fw.rewrite(fw.aLo, fw.aHi, 0, 31, (a, r) => advEdgeWestSurface(fw, a, r));
  advEdgeWestPools(fw);
  advEdgeWestBarrier(fw);
  advEdgeWestHut(fw);
  advEdgeWestOrchids(fw);
}

/* ---------- 东带·小镇(x∈[128,159], ①②③ 段, 东 spec §3/§5/§6) ----------
   T7 拍板 Q1 销项登记(2026-11-06, 登记偏差①②④维持走查通过现状; ③已解除见下):
   ①栅栏碰撞「1.5 格(MC 先例)」≈桩 2/缝 1 的整格近似——跳缝=翻越彩蛋;
   ②花田红花无图集格位, 维持黄/白二色;
   ③告示牌牌面=拼块形制无字(已由 2026-11-15 东带门坊化改稿解除: 牌面=钟塔+小径拼块图案, 见 docs/design/town-east-boundary-landscape-spec.md §3.1);
   ④远景剪影以石色替代(深蓝灰系无格位)。未来升级(牌面写字/深蓝灰格位/红花)
   一律走独立图集票, 不回 T7。 */

function advEdgeEastDress(fs) {/* 渐变节奏(东 spec §3): 草色全程不插值, 渐变全靠地表块
  种类密度——①入口段土路斑 1 patch(内容 r132~135, 主径线 a73~76)·②渐密段土斑
  2 patch + 花田 2 处(主径两侧各 5 朵)。登记偏差: 花田「黄/红/白」红花无图集
  格位(零新贴图), 以黄/白二色铺(T7 拍板 Q1 销项: 维持二色)。
  v2 spec §5 件 P·引道花径+灯柱(r148~155, 收编 v1 登记项 E3/E5): 主径延长+
  花带 8 丛+灯柱 3 对——路(a74/75)·花(a73/76)·灯(a72/77)三层断面, 夜里三对
  暖光点渐次引向门楼; 新件全落既有件零重叠格位。
  〔world-tuning·W1-04〕帧化: 改写/饰件/灯柱全走带局部坐标(a=沿边内容 z,
  r=深度列 160 基准原字面量, 世界坐标由帧映射), SceneKit.rand 下标序散列
  内容无关原样保留——160² 恒等, 大图随帧贴栅栏线平移 */
  const dirt = () => [2, 0];
  const stone = () => [13, 0]; /* 石砖面(G1 主径石板化: 观感纯材质, 高度场零改动) */
  fs.rewrite(73, 76, 132, 135, dirt);
  fs.rewrite(70, 73, 140, 143, dirt);
  fs.rewrite(76, 79, 148, 151, dirt);
  for (let i = 0; i < 5; i++) {
    fs.decorate(66 + i * 2, 144 + (i % 3),
        SceneKit.rand(i, 0, 8401) > 0.5 ? B_FLOWER_Y : B_FLOWER_W);
    fs.decorate(84 - i * 2, 144 + ((i + 1) % 3),
        SceneKit.rand(i, 1, 8401) > 0.5 ? B_FLOWER_Y : B_FLOWER_W);
  }
  fs.rewrite(74, 75, 152, 156, stone); /* ③主径: 与既有东向小径同轴延长(G1a 石板化) */
  /* 主径延长(v2 §5 件 P)+石板化(G1a): r148..151×a74/75 补铺石砖——连续段起点
     自 r152 提前到 r148(花田东侧直通门口); 与花田区(r144~146)零重叠, r147 留草面
     =延长段不噬花田的边界见证; 材质 dirt→13 石砖为观感纯材质返工, 垫高/高度场零改动 */
  fs.rewrite(74, 75, 148, 151, stone);
  /* 花带 8 丛(v2 §5 件 P): 北列 a73 偶数位·南列 a76 奇数位=对角交错;
     黄/白由显式盐 8404 掷定(两列走 rand 子流 0/1, 花田 8401 同款) */
  for (let i = 0; i < 4; i++) {
    fs.decorate(73, 148 + i * 2,
        SceneKit.rand(i, 0, 8404) > 0.5 ? B_FLOWER_Y : B_FLOWER_W);
    fs.decorate(76, 149 + i * 2,
        SceneKit.rand(i, 1, 8404) > 0.5 ? B_FLOWER_Y : B_FLOWER_W);
  }
  /* 引道灯柱 3 对(v2 §5 件 P): r148/151/154 × a72/77 夹道——石英柱身 2 高+
     灯块柱顶(light 15 恒亮); 建场常量零盐, 与花带丛位(a73/76)错行零重叠;
     柱基同源锚=本地表面(r148/151 的 a77 柱落 v1 土斑 patch 面上, spec
     「柱基草面」措辞对该两柱不成立, 已知票外发现按本地表面直落) */
  const lampPosts = [[148, 72], [148, 77], [151, 72], [151, 77], [154, 72], [154, 77]];
  for (const [pr, pa] of lampPosts) {
    const yb = fs.top(pa, pr);
    for (let y = yb + 1; y <= yb + 2; y++) fs.put(pa, y, pr, 17);
    fs.put(pa, yb + 3, pr, 19);
  }
}

function advEdgeEastArrivePad(fs) {/* 回家门墩(T-SEAM-03, town-map-design §6.3.5):
  east 来向锚落点 (154.5,75) 脚箱覆盖格 (154,74)/(154,75) 垫到基准地表 y24 顶
  (带区高度场 −1=地表 y23, 三向现锚皆 heightAt 0 唯 east 缺——advMapArriveAt
  y=ADV_GROUND+1 的「门位压平区建场保证 y24 顶面」口径在此兑现)。主径石板
  同材质垫高成门槛读法(2 格全幅跨主径; G1b 观感纯材质返工: dirt→13 石砖,
  垫高格 y 位与顶面高度零改动), 探针实测 y24 实垫 y25/26 净空。
  〔world-tuning·W1-04〕帧化: 垫高列=帧局部 r154(=栅栏线−3, 经帧映射恰为
  g.east.padX, 与 W1-02 判据分支同源同式); 开间 z 继续消费 ADV_TOWN_GATE_OPEN_Z
  派生别名(世界语义, 引用同源), 减 fs.o.z 得内容 a 喂帧——160² 恒等 */
  for (const wz of ADV_TOWN_GATE_OPEN_Z) {
    const a = wz - fs.o.z; /* 世界别名 → 内容 a(160² 恒等) */
    fs.put(a, fs.top(a, 154) + 1, 154, 13);
  }
}

function advEdgeEastSign(fs) {/* 镇门楼(原镇门牌坊/原告示牌, 东带 v2 spec §3 件 G): 石砌城楼式
  ——门洞 3 格高净空 a74/75 yb+1..+3 禁填=穿行契约(不写即净空, v1 2 格升 3 格
  =「门高大」); 侧柱 5 高石砖 a73/76 yb+1..+5, 壁灯 yb+3 嵌柱覆写该格(灯块
  light 15 昼夜迎宾); 横梁 a74/75 yb+4 石砖(净空上缘); 门额牌面 a74/75 yb+5
  门额牌×2(镇徽=钟塔图案, 穿门仪式视觉焦点); 柱头 a73/76 yb+6 石英收边;
  檐口 a72..77 yb+7 石英(白檐一线出挑, 宽出墙身一圈); 屋面 a72..77 yb+8
  陶橙瓦+屋脊 a73..76 yb+9 陶橙瓦(阶梯收分, 脊不出 a72/77)。函数名沿革留档
  不更名(ADV_GATE_PLAZA 先例); 全建场常量零 Math.random 零新盐; 保护判据
  随件改稿(advEdgeProtectedAt 门楼列分支, v2 spec §8.1)。
  〔world-tuning·W1-04〕帧化: 全件走带局部坐标——门楼列=帧局部 r156(=栅栏
  线−1, 经帧映射恰为 g.east.signX), 锚列 fs.top(74, r)=advHeightAt(signX,
  74+o.z) 与 W1-02 判据分支同式同源; 沿边字面量即内容 a——160² 恒等 */
  const r = 156;
  const yb = fs.top(74, r);
  /* 门洞侧柱 a73/76 yb+1..+5 石砖(体量感来源); 壁灯 yb+3 嵌柱覆写; 柱头 yb+6 石英 */
  for (const a of [73, 76]) {
    for (let y = yb + 1; y <= yb + 5; y++) fs.put(a, y, r, 13);
    fs.put(a, yb + 3, r, 19);
    fs.put(a, yb + 6, r, 17);
  }
  /* 门洞横梁(a74/75 净空上缘)+门额牌面(双徽各贴同图); 门额上方 yb+6 让空。
     门额牌=id 80(B_GATE_SIGN)/陶橙瓦=id 79(B_ROOF_TILE)——本文件惯例数字
     字面量(13/17/19 同款): 测试加载清单未收集新块常量, 常量名在 require
     域不可见, 字面量双环境(浏览器 script/Node require)皆成立 */
  fs.put(74, yb + 4, r, 13);
  fs.put(75, yb + 4, r, 13);
  fs.put(74, yb + 5, r, 80);
  fs.put(75, yb + 5, r, 80);
  /* 檐口一线(a72..77 石英)+屋面瓦檐一级+屋脊收分二级(a73..76, 脊不出 a72/77) */
  for (let a = 72; a <= 77; a++) {
    fs.put(a, yb + 7, r, 17);
    fs.put(a, yb + 8, r, 79);
  }
  for (let a = 73; a <= 76; a++) {
    fs.put(a, yb + 9, r, 79);
  }
}

function advEdgeEastFence(fs) {/* 远段木栅栏+中段石砖矮墙分段镇界(帧局部 r157=栅栏线,
   东 spec §5+v2 spec §4.1 件 W): 远段(a≤65 ∪ a≥91)原式——原木柱(2 高)每 3 格
   一根, 缝格木板横杆(1 高), 缝口净空露出剪影=「看得见、过不去、但不堵心」;
   碰撞≈桩 2/缝 1 整格近似(T7 拍板 Q1 销项, 跳缝=翻越彩蛋)。中段(ADV_TOWN_
   WALL_ZONE, 内容 a66..90)石砖矮墙 13 两高(U1 已裁 2 格): 门框柱 a73/76 同砖
   两高+17 石英柱头(原两高原木桩退役), 端头柱帽 a66/a90 落墙顶石英 17, 墙头花
   a68/72/78/82/86 各一丛黄/白(丛位序入 SceneKit.rand, 显式盐 8404)。门口开间
   (T-SEAM-02, town-map-design §6.3.1): 主径轴线 a74~75 两格让位——开间内无墙件
   (主径自此穿镇界而过)。挖/替换保护判据已落地(advEdgeProtectedAt 东向段随件
   同源), 放置不设禁放柱(翻越=彩蛋口径, T7 转正)。
   〔world-tuning·W1-04〕帧化: 全程带局部 a(内容相位)——远段桩距 a%3、门框柱
   a73/76、墙头花 flowerZ[68..86](丛位序散列内容无关)全按内容 a 比较(大图与
   160² 同相位; 滞留世界 z 相位即 BUG-1 东带桩错位), 开间/矮墙区间继续消费
   ADV_TOWN_GATE_OPEN_Z/ADV_TOWN_WALL_ZONE 派生别名(世界语义, a+fs.o.z 换算),
   循环界改 a 域(带矩形世界域由帧给出); 列高 fs.top(a, 157) 同源列(经帧映射
   =栅栏线列); 160² 恒等 */
  const flowerZ = [68, 72, 78, 82, 86]; /* 墙头花位 5 丛(中段节奏铺位; 下标=丛位序, 入盐 8404) */
  for (let a = fs.aLo; a <= fs.aHi; a++) {
    const wz = a + fs.o.z; /* 内容 a → 世界 z(派生别名消费口径) */
    if (ADV_TOWN_GATE_OPEN_Z.includes(wz)) continue; /* 门口开间: 两格净空无墙无桩 */
    const y = fs.top(a, 157) + 1;
    if (wz >= ADV_TOWN_WALL_ZONE.lo && wz <= ADV_TOWN_WALL_ZONE.hi) {
      fs.put(a, y, 157, 13); /* 中段矮墙石砖两高(含端头/门框柱身, U1 已裁 2 格) */
      fs.put(a, y + 1, 157, 13);
      if (a === 73 || a === 76) {
        fs.put(a, y + 2, 157, 17); /* 门框柱石英柱头(墙顶正上一格) */
      } else if (wz === ADV_TOWN_WALL_ZONE.lo || wz === ADV_TOWN_WALL_ZONE.hi) {
        fs.put(a, y + 2, 157, 17); /* 端头柱帽石英(墙顶正上一格, 中段两端收口) */
      } else if (flowerZ.includes(a)) {
        fs.put(a, y + 2, 157,
            SceneKit.rand(flowerZ.indexOf(a), 0, 8404) > 0.5 ? B_FLOWER_Y : B_FLOWER_W); /* 墙头花黄/白(丛位序) */
      }
    } else if (a % 3 === 0) {/* 远段桩位(内容相位): 原木柱两高(NE 融雪楔/SE 栈桩皆落远段, 载体零触碰) */
      fs.put(a, y, 157, 5);
      fs.put(a, y + 1, 157, 5);
    } else {
      fs.put(a, y, 157, 6); /* 远段缝格: 木板横杆 1 高 */
    }
  }
}

function advEdgeEastSkyline(fs) {/* 前街重排(v2 spec §4.2 件 F, 2026-11-15): 门前石板+
  迎宾灯柱+房×4 门脸化+钟塔+圆冠树×2, 落栅栏外隔离带——v1「雾中剪影」
  (光盒子+石色房)升格为「穿过门看到的第一条街」, 构成(房×4 高低错落+塔最高+同轴)
  继承、材质形制全升级; v1 灯点计数返回值(lamps)全仓零消费, 随重排退役。
  瓦顶消费新块 79 陶橙瓦(config 纯色行注册); 本函数沿用既有字面量风格写 79
  (同 2/3/5/6 先例——B_ROOF_TILE 是 vm 域 config 词法, 本 host 域模块不可见);
  全建场常量零 Math.random 零新盐。
  〔world-tuning·W1-04〕帧化: 隔离带整带按栅栏线相对映射(帧局部 r158/159,
  经帧映射=fenceX+1/+2), 房位 a24/56/88/120、钟塔 a73..75、迎宾灯柱 a72/77
  全按内容 a; SceneKit.fill 帧内换算世界坐标(wxr/wzA 两个局部换算垫), tree
  加尾参 fs.org(帧向散列原点——大图散列恰落在 160² 原世界坐标, 带等价的
  散列同相位关键); 160² 恒等 */
  const wxr = (r) => fs.wx(0, r); /* 隔离带列世界 x(r158/159→fenceX+1/+2, 160² 恒等) */
  const wzA = (a) => fs.wz(a, 0); /* 沿边内容 a → 世界 z(160² 恒等) */
  /* 门前石板(件 D 材质升级): 开间正后隔离带 r158~159×a74~75 表面草皮改石砖 13——
     路穿门的材质升级=「进了镇界」(家门外土路/镇里石板路), 石板直铺塔脚与门楼
     同料(几何零改动, v1 土面正是这一笔落的); helper 只换草皮 id1, 建场常量零新盐 */
  fs.rewrite(74, 75, 158, 159, () => [13, 0]);
  /* 房×4 门脸化: 石墙 id3→木头 5(暖木墙)+西面门(6 木板)窗(18 玻璃, 写墙后覆写)+
     陶橙平瓦盖 top+h+1(2×2=r158..159×a 向两格, 悬挑取 a+1 南向——票文未裁,
     每屋恰 4 格)+窗灯火把上移瓦顶正上 top+h+2(4 屋全亮, v1「首屋 a24 留白凑
     3+1」退役) */
  const houses = [[24, 3], [56, 5], [88, 4], [120, 3]]; /* [a, 高]——高低错落 3~5 格 */
  for (const [a, h] of houses) {
    const top = fs.top(a, 158);
    for (const rr of [158, 159]) {
      for (let y = top + 1; y <= top + h; y++) fs.put(a, y, rr, 5);
    }
    fs.put(a, top + 1, 158, 6); /* 西面门(门脸 yb+1) */
    fs.put(a, top + 2, 158, 18); /* 西面窗(yb+2) */
    SceneKit.fill(wxr(158), top + h + 1, wzA(a), wxr(159), top + h + 1, wzA(a + 1), 79); /* 平瓦盖(覆 v1 火把位) */
    fs.put(a, top + h + 2, 158, B_TORCH); /* 窗灯火把落瓦顶上(原 top+h+1 位上移) */
  }
  /* 钟塔(推翻 v1 剪影钟楼): 石砖塔身 8 高(footprint r158..159×a73..75, v1 单列宽
     加宽)+西面空气龛门 yb+1..+2(龛内火把贴 r159 后壁=「有门的塔」)+石英钟面竖排
     ×2+白檐 10 格出挑 a72..76(檐心换灯块=塔檐灯)+陶橙阶梯瓦顶二级收分——总高
     恰 yb+11 全场最高(塔最高原则, 上方净空) */
  const tt = fs.top(74, 158);
  SceneKit.fill(wxr(158), tt + 1, wzA(73), wxr(159), tt + 8, wzA(75), 13); /* 塔身石砖 yb+1..+8 */
  fs.put(74, tt + 1, 158, 0); /* 掏龛: 西面 yb+1 净空 */
  fs.put(74, tt + 2, 158, 0); /* 掏龛: 西面 yb+2 净空 */
  fs.put(74, tt + 1, 158, B_TORCH); /* 龛灯(贴 r159 后壁, 夜亮语义) */
  fs.put(74, tt + 6, 158, 17); /* 钟面石英下格(西面竖排) */
  fs.put(74, tt + 7, 158, 17); /* 钟面石英上格 */
  SceneKit.fill(wxr(158), tt + 9, wzA(72), wxr(159), tt + 9, wzA(76), 17); /* 塔檐石英(白檐, 与门楼檐口同语言) */
  fs.put(74, tt + 9, 158, 19); /* 塔檐灯(檐心灯块 light15 恒亮) */
  SceneKit.fill(wxr(158), tt + 10, wzA(73), wxr(159), tt + 10, wzA(75), 79); /* 瓦顶一级(a73..75 全宽) */
  SceneKit.fill(wxr(158), tt + 11, wzA(74), wxr(159), tt + 11, wzA(74), 79); /* 瓦顶二级=塔尖(a74 收分) */
  /* 迎宾灯柱×2(跨门槛两侧 a72/77, 各用本列 fs.top): 石英柱身两高+灯块顶
     ——「镇给你点灯」的第一秒 */
  for (const a of [72, 77]) {
    const wt = fs.top(a, 158);
    fs.put(a, wt + 1, 158, 17);
    fs.put(a, wt + 2, 158, 17);
    fs.put(a, wt + 3, 158, 19);
  }
  /* 圆冠树 ×2(贴边裁冠: 树家族带盐口径+内核越界守卫, 2026-11-12 收编,
     同盐 8402 同形零变更——r158 冠层 lx=160 界外就地裁半; org=fs.org 使
     干高散列吃内容坐标 (158,40)/(158,108), 大图同相位) */
  SceneKit.tree(wxr(158), fs.top(40, 158) + 1, wzA(40), 8402, fs.org);
  SceneKit.tree(wxr(158), fs.top(108, 158) + 1, wzA(108), 8402, fs.org);
}

function advEdgeEast(fs) {/* 〔world-tuning·W1-04〕帧化: 收东带帧, 带矩形世界域由帧
  映射(a 域全宽, r=深度列 160 基准原字面量)给出, 不再拿 WORLD_W/WORLD_D 当界;
  160² 恒等, 大图整带贴栅栏线重锚(含「栅栏外隔离带」同式相对映射) */
  advEdgeEastDress(fs);
  advEdgeEastArrivePad(fs); /* 回家门墩(T-SEAM-03): east 来向锚落点 y24 实垫 */
  advEdgeEastSign(fs);
  advEdgeEastFence(fs);
  advEdgeEastSkyline(fs);
}

/* ---------- 四角交接·post-pass(〔边界转正·T7〕第 5 员工, 2026-11-06) ----------
   四向带区总装后的一处收口: 相邻两个目标生态在角区「握手」——地形让势 + 植物
   消长, 零悬空/零浮树/零穿模。四角定义: NW=x0..31×z0..23, NE=x128..159×z0..23,
   SW=x0..31×z128..159, SE=x128..159×z128..159。红线遵守: 不改写四向已审函数段
   (本段只换世界已有表面块, 顶上有物一律跳过=树脚/仙人掌/饰件脚下不掏); 东带
   定稿件(栅栏 x157/告示牌/主径/花田/剪影/圆冠树)坐标零重叠——栈桩落在栅栏件
   正下方的水面格, 不写栅栏坐标; 北山脊/南沙丘主体剖面不动(角区只做端部收尾
   让势); 黑巢 r9 圈不在本段射程(西带中段, 非角区)。装饰盐 8501~8507(85xx 新段,
   全仓 grep 无撞号: 北 81xx/南 82xx/西 83xx/东 84xx/远征图 62xx~64xx)。
   建场次序背景(2026-11-06 勘察结论): advBuildEdgeBands 北→南→西→东, 后写者赢
   ——但 advEdgeRewrite 只换草皮(id 1), 北带雪/南带沙顶住后续改写, 故: NW 角=
   北雪压西沼(西向泥水只在草皮行 z16..23 现身成马赛克); SW 角=南带 G 行草皮被
   西带改写成泥水, 与沙行拼成条纹马赛克, 深水带 x13..18 在 z135 一刀切断;
   SE 角=东栅栏后写嵌进沙丘脊迎风面(读作流沙半埋)且绿洲水行 z153/154/南缘水
   z159 的桩杆脚下是水(真悬空); NE 角=山体东端收势已让位栅栏, 唯 z12..15 雪线
   贴栅栏过直。 */

/* ---------- 四角梯度参数(T7 P7 提常量, 四 spec 四角交接小节出处; 原式逐字
   搬运含浮点运算序——快照零漂移, 验收=重构前后 advBuildWorld 逐字节一致。
   命名口径: 数据表=CONSTANT_CASE; 公式型梯度(返回函数的常量)走 adv camelCase
   (new-cap 红线: 大写名按构造函数把门), 同段集中不改) ---------- */
const ADV_EDGE_CORNER_NW_P_ICE = [0.75, 0.55, 0.35, 0.15];
/* NW 浮冰密度(按 z16..19 索引): 北密南疏(north/west spec 四角交接) */
const ADV_EDGE_CORNER_NW_P_MUD = [0.6, 0.45, 0.3, 0.15];
/* NW 泥融密度(按 z16..19 索引): 同向北强 */
const ADV_EDGE_CORNER_NE_P_THAW = [0.7, 0.6, 0.45, 0.25];
/* NE 融雪密度(按 z12..15 索引): 北强南弱, 往带内递减(north/east spec 四角交接) */
const advEdgeCornerSwFz = (z) => Math.max(0, 1 - (z - 128) / 14);
/* SW 带缘衰减(z128..142): 愈深入沙带愈轻, z142 归零(south/west spec 四角交接) */
const ADV_EDGE_CORNER_SW_P_WATER = {135: 0.55, 136: 0.4, 138: 0.3, 139: 0.2, 140: 0.12, 141: 0.06, 142: 0.03};
/* SW 潮尾概率(z135..142 逐键; z137 缺键=该行不落水) */
const advEdgeCornerSeFz = (z) => Math.max(0, Math.min(1, (138 - z) / 10 + 0.25));
/* SE 草甸楔带缘强(z128..138): apron 前收势(east/south spec 四角交接) */
const advEdgeCornerSeP = (x) => Math.max(0, Math.min(1, (x - 136) / 21));
/* SE 草甸楔横向强: 近栅栏强、西向弱 */

function advEdgeCornerNW() {/* NW 角·雪原×沼泽(冻沼渐变): 西带深水带/泥楔被北带雪原
  改写挡到 z16 才现身(单格水洼嵌雪=马赛克断层)——补一段向北渐冻: 水面→冰(浮冰
  越北越密, 接 z15 纯雪带), 泥面→雪覆草(越北越融, 草探头=消长); 西带兰花 ramp
  穿带误落雪/冰/石面者, 脚下换融斑泥点(植株原地留=融雪湖畔开花)。盐 8502/8503/8504。
  〔world-tuning·W1-06〕核对免改: 两轴皆深度恒等(NW=x0..31 西深×z0..23 北深,
  世界坐标=内容坐标, 两侧同世界格), rand(x, z, 85xx) 相位恒等——保持现状即可 */
  for (let z = 16; z <= 19; z++) {
    const pIce = ADV_EDGE_CORNER_NW_P_ICE[z - 16];
    const pMud = ADV_EDGE_CORNER_NW_P_MUD[z - 16];
    for (let x = 0; x <= 31; x++) {
      const t = ADV_GROUND + advHeightAt(x, z);
      const sid = getBlock(x, t, z);
      if (sid === B_WATER) {
        if (SceneKit.rand(x, z, 8502) < pIce) {
          setBlockRaw(x, t, z, B_ICE);
          if (getBlock(x, t - 1, z) === 2) setBlockRaw(x, t - 1, z, B_WATER); /* 冰下垫水(北带冰湖先例) */
        }
      } else if (sid === 2 && getBlock(x, t + 1, z) === 0 &&
          SceneKit.rand(x, z, 8503) < pMud) {
        setBlockRaw(x, t, z, B_SNOWY_GRASS);
      }
    }
  }
  /* 误落兰花脚下换泥(只动地表不搬植株) */
  for (let z = 0; z <= 23; z++) {
    for (let x = 0; x <= 31; x++) {
      const t = ADV_GROUND + advHeightAt(x, z);
      if (getBlock(x, t + 1, z) !== B_ORCHID) continue;
      const sid = getBlock(x, t, z);
      if (sid === B_SNOW || sid === B_SNOWY_GRASS || sid === 3) {
        setBlockRaw(x, t, z, 2); /* 融斑泥点; 冰面不换——z0 冰湖镜带整行冰是北带定稿 */
      }
    }
  }
}

function advEdgeCornerNE(fc) {/* NE 角·雪山×小镇(镇郊融雪楔): 山体东端收势(x144 起峰高
  线性收没)已由 MountainH 让位栅栏, 角区只补一小步——x146..156 雪面→雪覆草, 越
  北越稀(草线绕栅栏北端轻微回勾, 与 p2 草雪混铺行相接); 山体足迹格(顶上有石/冰)
  与已定稿的远排小杉(x118..142)天然让位。盐 8501。
  〔world-tuning·W1-06〕帧化(贴边件, 硬规则③): 融雪楔按离栅栏距离贴——x 字面量
  146..156 → [fenceX−11, fenceX−1](fc.offX=fenceX−157 平移, 离栅栏距离不变);
  散列相位按带局部坐标(总则): rand(x−offX, z, 8501)(z 北深恒等), 160² 恒等 */
  for (let z = 12; z <= 15; z++) {
    const p = ADV_EDGE_CORNER_NE_P_THAW[z - 12];
    for (let x = 146 + fc.offX; x <= 156 + fc.offX; x++) {
      const t = ADV_GROUND + advHeightAt(x, z);
      if (getBlock(x, t, z) !== B_SNOW) continue;
      if (getBlock(x, t + 1, z) !== 0) continue; /* 山体足迹/饰件不换 */
      if (SceneKit.rand(x - fc.offX, z, 8501) < p) setBlockRaw(x, t, z, B_SNOWY_GRASS);
    }
  }
}

function advEdgeCornerSW(fc) {/* SW 角·沙丘×沼泽(沙洲没入沼泽): 南带 G 行草皮被西带改写
  成泥/水后与沙行拼成条纹马赛克, 深水带 x13..18 在 z135 一刀切断——补两笔让势:
  ①角区西半沙面→泥(75%)/草斑(25%), 强度随距西缘/带缘衰减(角区东缘让给沙丘,
  脊线 z144..147 与丘原 z148+ 冻结不碰); ②潮尾: 深水带列的沙面接回绿洲水+沙底
  (南带 W 行同语言)向南渐稀归零。误落沙面的兰花换枯灌木(沙地语义, 原地换种)。
  盐 8505/8507/8504。
  〔world-tuning·W1-06〕帧化(深度轴换算): x=西深恒等(世界=字面量), z=南深随
  fc.offZ=D−160 平移(世界 wz=内容行 r+offZ); 散列与衰减/概率表键全吃局部行 r
  (ADV_EDGE_CORNER_SW_P_WATER 同一张表, 键=z−offZ), 160² offZ=0 恒等 */
  for (let wz = 128 + fc.offZ; wz <= 142 + fc.offZ; wz++) {
    const r = wz - fc.offZ;
    const fz = advEdgeCornerSwFz(r);
    for (let x = 0; x <= 31; x++) {
      const t = ADV_GROUND + advHeightAt(x, wz);
      if (getBlock(x, t, wz) !== 8) continue; /* 只融沙(G 行泥/水已是沼泽语言) */
      if (getBlock(x, t + 1, wz) !== 0) continue; /* 耐旱树/仙人掌/饰件脚下不掏 */
      /* 潮尾优先(只列 x13..18): 沙面→绿洲水(水面+沙底), 向南渐稀 */
      if (x >= 13 && x <= 18 && r >= 135) {
        const pW = ADV_EDGE_CORNER_SW_P_WATER[r];
        if (pW && SceneKit.rand(x, r, 8507) < pW) {
          setBlockRaw(x, t, wz, B_WATER);
          setBlockRaw(x, t - 1, wz, 8);
          continue;
        }
      }
      const p = Math.max(0, 1 - x / 36) * fz; /* 西缘强、角区东缘弱(沙丘东行不碰) */
      if (p <= 0.02) continue;
      const rv = SceneKit.rand(x, r, 8505);
      /* 草斑只铺 x≤18(深水带以西的沼泽侧): x19..23 是西带「全泥段」——
         西带植被过渡单测钉死该列带全 z 无草皮(rDeep===0), 草皮语言不得越列 */
      if (x <= 18 && rv < p * 0.25) setBlockRaw(x, t, wz, 1); /* 草斑: home 草皮随散布长草丛 */
      else if (rv < p) setBlockRaw(x, t, wz, 2); /* 泥: 沼泽吞沙 */
    }
  }
  /* 误落沙面的兰花→枯灌木(沙地语义) */
  for (let wz = 128 + fc.offZ; wz <= 159 + fc.offZ; wz++) {
    for (let x = 0; x <= 31; x++) {
      const t = ADV_GROUND + advHeightAt(x, wz);
      if (getBlock(x, t + 1, wz) === B_ORCHID && getBlock(x, t, wz) === 8) {
        setBlockRaw(x, t + 1, wz, B_DEAD_BUSH);
      }
    }
  }
}

function advEdgeCornerSE(fc) {/* SE 角·沙丘×小镇(流沙半埋栅栏+草甸南侵): 东栅栏后写嵌进
  沙丘脊迎风面(z144..147 的嵌木读作「流沙半埋栅栏」, 脊线剖面冻结不动)——真悬空
  只有一处: 绿洲水行 z153/154 与南缘水 z159 的桩/杆脚下是水, 落原木栈桩支起(栅栏
  桩打在水床的读法, 坐标在栅栏件正下方, 不写栅栏件本身); 镇南郊补草甸南侵楔:
  近栅栏平沙→草皮(草丛随散布归乡, 两端植物此消彼长), apron z139..143 净空(防垫脚
  翻丘, 南带走查修订 1)不碰——楔止步 z138; 仙人掌/枯灌木/草丛脚下不掏。盐 8506。
  〔world-tuning·W1-06〕帧化(两轴皆深度): x=东深贴栅栏相对(+fc.offX 随栅栏线
  平移, 离栅栏距离不变), z=南深(+fc.offZ 随南缘平移); 散列与衰减函数吃局部
  内容(x−offX, wz−offZ), 160² offX=offZ=0 恒等 */
  for (const z of [153, 154, 159]) {
    const wx = 157 + fc.offX; const wz = z + fc.offZ;
    const t = ADV_GROUND + advHeightAt(wx, wz);
    if (getBlock(wx, t, wz) === B_WATER && getBlock(wx, t + 1, wz) !== 0) {
      setBlockRaw(wx, t, wz, 5); /* 原木栈桩(半埋水面格, 支起栅栏桩/杆) */
    }
  }
  for (let wz = 128 + fc.offZ; wz <= 138 + fc.offZ; wz++) {
    const r = wz - fc.offZ;
    const fz = advEdgeCornerSeFz(r);
    for (let wx = 144 + fc.offX; wx <= 157 + fc.offX; wx++) {
      const t = ADV_GROUND + advHeightAt(wx, wz);
      if (getBlock(wx, t, wz) !== 8) continue; /* 只接平沙(G 行草皮/脊线不碰) */
      if (getBlock(wx, t + 1, wz) !== 0) continue; /* 仙人掌/枯灌木/草丛脚下不掏 */
      const p = advEdgeCornerSeP(wx - fc.offX) * fz;
      if (SceneKit.rand(wx - fc.offX, r, 8506) < p) setBlockRaw(wx, t, wz, 1); /* 草皮: 镇郊草甸南侵 */
    }
  }
}

function advEdgeCornerSweep(fc) {/* 角区收尾安检: 植物件(草丛/枯灌木/兰花/花)脚下是水
  的悬空株一律垫泥洲(水面格换泥, 植株原地落脚)——南带 G 行草丛先落、西带改写/池
  水后至造成的「草丛漂水面」在角区归零(零悬空红线)。
  〔world-tuning·W1-06〕帧化: 四象限矩形按深度换算(NW 两轴恒等; NE x+offX;
  SW z+offZ; SE 两者), 零散列, 160² offX=offZ=0 恒等 */
  for (const [x1, x2, z1, z2] of [
    [0, 31, 0, 23],
    [128 + fc.offX, 159 + fc.offX, 0, 23],
    [0, 31, 128 + fc.offZ, 159 + fc.offZ],
    [128 + fc.offX, 159 + fc.offX, 128 + fc.offZ, 159 + fc.offZ]]) {
    for (let z = z1; z <= z2; z++) {
      for (let x = x1; x <= x2; x++) {
        const t = ADV_GROUND + advHeightAt(x, z);
        const pid = getBlock(x, t + 1, z);
        if (pid !== B_GRASS_TUFT && pid !== B_DEAD_BUSH && pid !== B_ORCHID &&
            pid !== B_FLOWER_Y && pid !== B_FLOWER_W) continue;
        if (getBlock(x, t, z) !== B_WATER) continue;
        setBlockRaw(x, t, z, 2); /* 泥洲垫脚 */
      }
    }
  }
}

function advEdgeCornerFrame(g = ADV_EDGE_GEOM) {/* 〔world-tuning·W1-06〕角区帧包:
  四角 post-pass 只涉及深度轴(蓝本 §2.6——NW 两轴皆深度恒等; NE 的 z 是北深、
  x 贴栅栏; SW 的 x 是西深、z 是南深; SE 两轴皆深度), 不需要沿边量——两个
  深度偏移即全部换算: offX=fenceX−157(东深贴栅栏相对, 160² 恒 0)、offZ=
  南带内缘世界 z−128(g.south.rect.z1=D−depth 派生, 不抄字面量副本——同源
  grep 守门口径), 各角散列相位按带局部坐标总则(NE (x−offX, z) / SW (x, z−offZ) /
  SE 两者 / NW 恒等), 每次 advBuildEdgeBands() 建一次, 不进逐格循环 */
  return {offX: g.east.fenceX - 157, offZ: g.south.rect.z1 - 128};
}

function advEdgeCorners(fc) {/* 四角 post-pass 总入口(挂 advBuildEdgeBands 末, 一处收口):
  先让势后安检——各角函数只换表面块/垫桩, 零 Math.random(SceneKit.rand 确定性)。
  〔world-tuning·W1-06〕收角区帧包(advEdgeCornerFrame), NW 免改(两轴恒等无参) */
  advEdgeCornerNW();
  advEdgeCornerNE(fc);
  advEdgeCornerSW(fc);
  advEdgeCornerSE(fc);
  advEdgeCornerSweep(fc);
}

function advBuildEdgeBands() {/* 边界带总装(确定性): 建场序挂结构段之后/植被之前——
  带内地表换装后, 草丛/花田的「脚下草皮」判据天然不在雪/沙/泥上重播; 橡树落位
  清单(advTreeSpots 纯函数)不受影响, 少数树落进带内=可接受的过渡杂木;
  北→南→西→东后写者赢, 末尾四角 post-pass 收口(相邻生态角区握手+角区安检) */
  advEdgeNorth(advEdgeFrame('north')); /* 〔world-tuning·W1-05〕北向建帧(每向一次,
     不进逐格循环); 四向全接线(W1-06 补西) */
  advEdgeSouth(advEdgeFrame('south')); /* 〔world-tuning·W1-03〕南向建帧(每向一次,
     不进逐格循环); 四向全接线(W1-06 补西) */
  advEdgeWest(advEdgeFrame('west')); /* 〔world-tuning·W1-06〕西向建帧(每向一次,
     不进逐格循环); 四向全接线——带域由帧给出(西 a 域全高延展, 大图贴世界南缘) */
  advEdgeEast(advEdgeFrame('east')); /* 〔world-tuning·W1-04〕东向建帧(每向一次,
     不进逐格循环); 南 W1-03/东 W1-04/北 W1-05/西 W1-06 全接线 */
  advEdgeCorners(advEdgeCornerFrame()); /* 〔world-tuning·W1-06〕角区帧包(深度
     偏移 offX/offZ 一次算好)接四角 post-pass(第 5 员工): 见四角段头注 */
}

function advBuildWorld() {/* 建场总装: 场景函数确定性重建(build 模式同款架构);
  T5 核心圈四件(广场/农田/围栏/小径)在地形与既有结构之后、树之前——树与散布件
  经避让判据/顶上无物判据自动让位; 2026-10-27 主题五件入列: 南池/望塔/石阵随
  结构段, 松林随树段, 花田殿后(贴草皮顶上无物判据, 不叠草丛);
  〔边界转正·T7〕四方向过渡带挂结构段末(带是 home 图专属, 远征图不挂) */
  advBaseTerrain();
  advBuildLake();
  advBuildUndergroundCarve(); /* U 批 A: 只掏不加件(湖后散矿前, U 稿 B.13/§A.5) */
  advScatterOres();
  for (const p of ADV_PITS) advBuildPit(p);
  advBuildCave();
  advBuildUndergroundDress(); /* U 批 B: 两坑与山洞后巢穴建场前(U 稿 B.13/§A.5) */
  advBuildHut();
  /* 巢位行分派: den 行走黑巢分派(den-nest §2); custom 行腔体由分区建场函数
     负责(§A.7-3), 跳过通用丘; 其余走通用巢丘 */
  for (const n of ADV_NESTS) {
    if (n.den) {
      advBuildDenNest(n);
    } else if (!n.custom) {
      advBuildNest(n);
    }
  }
  advBuildPlaza();
  advBuildFarm();
  advBuildPen();
  advBuildPath();
  advBuildPond();
  advBuildTower();
  advBuildStones();
  advBuildK(); /* K 分区新件入口(存量件原地升级留原函数, §A.5/U 稿 B.13) */
  advBuildNorth(); /* N 分区建场(§A.5/U 稿 B.13) */
  advBuildSouth(); /* S 分区建场(§A.5/U 稿 B.13) */
  advBuildPaths(); /* 路网与引导物: 结构件后边缘带与植被前(§A.5/U 稿 B.13) */
  advBuildHomeMill(); /* 〔T-FOR-13〕K-03 家标风车段: 风车支径床格与塔基 dy0 共格,
      塔基石砖板 6×6 须整板后写(k-core 全局名, 装载序在其后; 挂在路网后、
      边缘带与植被前——树避让矩形在 advTreeBlocked 家区禁区, 树最后写仍生效) */
  advCavePostPaths(); /* 〔T-FOR-14〕山洞口地表组后写收口: 东侧阶掏面格与
      内环W环8 路床偶格共格, 路网床会回填 B.8 台阶眼——按 B.8 终态重申
      (带档门同门, 160² 零写入; 共格仲裁注记见函数头) */
  advBuildEdgeBands(); /* 〔边界转正·T7〕四方向过渡带(正式建场件, T7 转正收编) */
  advPlantTrees();
  advBuildGroves(); /* 成簇野林(T-FOR-16): 生产档门; 簇先立, 新区散布经接簇判据让位盘内——序位在 advPlantNewlandTrees 之前 */
  advPlantNewlandTrees(); /* 新区橡树(W1c-03): 核区树后松林/南瓜/草丛前——草丛「顶上无物」天然让位新区树干 */
  advBuildPineGrove(); /* 松林圈内橡树已被避让判据排除, 序仅定确定性 */
  advPlantPumpkins(); /* 南瓜生长点(mob-crafting T2): 树后草丛前——占位预检让位树干, 草丛/花田顶上无物判据让位南瓜 */
  advScatterTufts(); /* 树立好再撒草丛(顶上无物判据吃树干占位) */
  advScatterFlowers();
  advBuildMeadow();
}

/* ---------- 边界保护政策(T7 转正新增, 施工方案 §2 P2/P3; 判据依据 T6 修订 v2
   唯一保护清单) ----------
   选型=「坐标+件纯函数」(方案 P2 裁定): 零状态(无模块级 Set/旗标位)·零
   THREE/DOM·零 Math.random·零建场改动。同源原则(方案 R3): 判据直接调用各向
   建场权威函数/同一坐标式, 不抄几何公式第二份; 实施中发现判据与建场漂移,
   以建场为准修判据。三向保护随 advEdgeOpenDir 单一开放判据**逐向**门控
   (〔世界边界·T8〕落地: 强制缝 OR 解锁派生, T7 的 R6「判据自动跟随」承诺
   由它兑现——分向解锁只让开对应向); 东向栅栏/告示牌/栈桩无解锁语义,
   恒保护。消费方(波次一·乙 / 波次二 TEST): 挖掘守卫
   与放置替换守卫经 hardText 扩缝调 advEdgeProtectedAt; 翻越拦截经
   opts.placeGuard 注入调 advEdgeProtectedZone——两者均为事件路径(mineTick
   起手/tryPlace 点击), 零逐帧成本(方案 §3.2-5)。 */

function advEdgeProtectedDir(x, y, z, g = ADV_EDGE_GEOM) {/* 不可挖判据·方向词版(T6 v2: 三向
  未解锁屏障件+东向栅栏/告示牌/栈桩): 命中保护返回 'north'/'south'/'west'/'east',
  未命中 null——判据唯一权威, 检序北→南→西→东。
  〔world-tuning·W1-02〕票面外发现随票(经理裁定): 供壳层 advMineHardText 分向
  话术消费, mode 层带缘阈值副本收口; advEdgeProtectedAt = (dir !== null) 同源
  薄壳, 零第二份判据。南脊/西深水/东门墩/东栅栏/东门楼改边缘几何权威派生
  (g 缺省, 世界坐标签名零改); 东向沿边比较(门框柱/桩位/栈桩/门楼开间)按架构
  §2.4 以内容坐标 a=z−g.o.z 与建场同相位, 160²(o=0)逐值同旧字面量 */
  const top = ADV_GROUND + advHeightAt(x, z); /* 列地形面(与带内地表改写同一高度权威) */
  /* 北·山体列: 几何唯一权威=advEdgeNorthMountainH(Barrier 建体同源), 命中
     范围以函数现算为准(当前种子实测 z4..15; 北 spec §7 旧矩形 z∈[11,13]
     已失准不用)。误伤登记(R2 同款): 让势格无山体实体也在保——山洞口小丘
     (x61..62/z6..13 泥面)/敞廊空气面落在山体足迹内, 洞口顶面挖/放受限,
     解锁态随判据整体让开; G2 实机走查复核接受度 */
  if (!advEdgeOpenDir('north') && advEdgeNorthMountainH(x, z) > 0 && y >= top) return 'north';
  /* 南·沙丘脊列(离南缘 d∈[12,15] 随尺寸重锚): 权威剖面在 advEdgeSouthBarrier(脊体立带内沙面,
     top+1..top+h), y≥地形面整段在保(含脊顶砂岩露头; south-spec §4) */
  if (!advEdgeOpenDir('south') && z >= g.south.ridge.z1 && z <= g.south.ridge.z2 && y >= top) return 'south';
  /* 西·迷雾深水带列(离西缘 d∈[13,18], 原点侧不变): 权威=advEdgeWestSurface 的[水,泥底]
     列带+advEdgeWestBarrier 苔石冒头(top+1)——水体格(面)/泥岸格(底)/苔石
     坐标一格不落(west-spec §4; 判据按列带坐标不读块 id, 角区后写换装
     (NW 融冰/SW 潮尾水)天然同在保; 〔世界边界·T8〕解锁态判据让开与地表
     换泥岸步道同口advEdgeOpenDir, 步道块可正常挖放) */
  if (!advEdgeOpenDir('west') && x >= g.west.deep.x1 && x <= g.west.deep.x2 &&
      y >= top - 1 && y <= top + 1) return 'west';
  /* 东·回家门墩(离东缘 d=5 随尺寸重锚)(PO 裁决 2026-11-16 加保护): 门墩=回程功能件(T-SEAM-03
      垫高锚落点), 与 U2 镇界不可挖/U4 防坠墙不可挖同族「牢固镇界设施群」
      保护语义。保护范围=仅门墩垫高格: y=ADV_GROUND+advHeightAt(padX,z)+1
      (建场权威 advEdgeEastArrivePad 同源同式, 160² 实测 y24), z 域共用
      ADV_TOWN_GATE_OPEN_Z(门口开间五处同源消费之一); 该两列其余 y 不在保
      ——表面主径石面(G1a 范围)与上方净空 y25/26 维持不在保(N2 带内可挖
      口径维持); 门墩两列之外(开间以外)不进本分支, 既有口径零外溢。
      垫高格外继续走后续分支(与栅栏线/门楼 x 互斥, 后续均不命中→null——与旧
      「分支内 return 具体布尔」逐值等价, 存量测试钉着) */
  if (x === g.east.padX && ADV_TOWN_GATE_OPEN_Z.includes(z)) {
    if (y === ADV_GROUND + advHeightAt(g.east.padX, z) + 1) return 'east'; /* 仅垫高格, 表面/净空不在保 */
  }
  /* 东·镇界分段线(=栅栏线, 离东缘 d=2 随尺寸重锚)(east-spec §5 改稿+T-SEAM-02 门口开间):
      开间让保护(开间内无墙件, 主径通路——town-map-design §6.3.1 门口开间条); 中段
      ADV_TOWN_WALL_ZONE 矮墙分段(v2 spec §8.1, 与建场同源)——门框柱(内容 a73/76)
      y0..y0+2 在保(石柱两高+石英柱头), 其余格矮墙全高 y0..y0+1(墙头花/端帽层
      y0+2 不在保, N2 带内可挖可放维持); 远段(其余 a)原式维持——桩/杆基 y0 恒在
      (全 z 无条件写, 判据同式无条件), 桩顶 y0+1 只内容 a%3===0 桩位(建场算内容
      坐标、判据算 z−o 同相位, 架构 §2.4), 栈桩 y0−1 只内容 a153/154/159(SE 角
      post-pass 原木桩脚; 已逐格核对三格均实落桩=建场实录) */
  if (x === g.east.fenceX) {
    const y0 = top + 1; /* = ADV_GROUND + advHeightAt(fenceX,z)+1(advEdgeEastFence 同式) */
    const a = z - g.o.z; /* 沿边内容坐标(与建场同相位; 160² o=0 逐值同旧字面量) */
    if (ADV_TOWN_GATE_OPEN_Z.includes(z)) return null; /* T-SEAM-02 门口开间: 栅栏层让保护(开间即通路, §6.3.1) */
    if (z >= ADV_TOWN_WALL_ZONE.lo && z <= ADV_TOWN_WALL_ZONE.hi) {
      if (a === 73 || a === 76) return (y >= y0 && y <= y0 + 2) ? 'east' : null; /* 门框柱: 石柱两高+石英柱头全在保 */
      return (y === y0 || y === y0 + 1) ? 'east' : null; /* 矮墙全高在保(花/端帽层 y0+2 不在保, 桩顶判据本段不适用) */
    }
    if (y === y0) return 'east';
    if (a % 3 === 0 && y === y0 + 1) return 'east';
    if ((a === 153 || a === 154 || a === 159) && y === y0 - 1) return 'east';
  }
  /* 东·镇门楼(原镇门牌坊, 东带 v2 spec §8.1; 离东缘 d=3 随尺寸重锚): 柱列(内容 a73/76)
      yb+1..yb+9 全列在保(侧柱含壁灯格+柱头+檐/瓦/脊同列格); 门额带(内容 a74/75)
      yb+4..yb+9(横梁+门额牌+檐/瓦/脊中段); 檐角列(内容 a72/77)只 yb+7..yb+9
      (檐/瓦出挑格, 脊虽不建也在保); 门洞净空(内容 a74/75)yb+1..+3 不加分支恒
      不在保(穿行契约, 建场同式禁填, v1 2 格扩 3 格); 锚 yb 取
      advHeightAt(signX, 内容 a74)(advEdgeEastSign 同式同源) */
  if (x === g.east.signX) {
    const yb = ADV_GROUND + advHeightAt(g.east.signX, 74 + g.o.z);
    const a = z - g.o.z; /* 沿边内容坐标(与建场同相位) */
    if ((a === 73 || a === 76) && y >= yb + 1 && y <= yb + 9) return 'east';
    if ((a === 74 || a === 75) && y >= yb + 4 && y <= yb + 9) return 'east';
    if ((a === 72 || a === 77) && y >= yb + 7 && y <= yb + 9) return 'east';
  }
  return null;
}

function advEdgeProtectedAt(x, y, z, g = ADV_EDGE_GEOM) {/* 不可挖判据(T6 v2 布尔薄壳):
  三向未解锁屏障件+东向栅栏/告示牌/栈桩=像基岩, 不可挖不可替换——判据唯一
  权威在 advEdgeProtectedDir, 此处同源换形零第二份(W1-02) */
  return advEdgeProtectedDir(x, y, z, g) !== null;
}

function advEdgeProtectedZone(x, z, g = ADV_EDGE_GEOM) {/* 翻越拦截判据(P3, T6 v2 授权口径): 三向
  未解锁屏障足迹列整列禁放(y 全高——垫塔/架桥第一格必落禁放列, 零旁路, 判据
  最简纯 x/z 不读高度场); 东向恒 false=翻栅栏彩蛋(拍板语义: 桩 2 格跳不过,
  缝格木板 1 格可跳)。
  〔world-tuning·W1-02〕南脊/西深水改边缘几何权威派生(g 缺省, 世界坐标签名
  零改), 与 advEdgeProtectedDir 同源同一份 g 派生 */
  if (!advEdgeOpenDir('north') && advEdgeNorthMountainH(x, z) > 0) return true; /* 北: 山体足迹列 */
  if (!advEdgeOpenDir('south') && z >= g.south.ridge.z1 && z <= g.south.ridge.z2) {
    return true; /* 南: 沙丘脊列(south-spec §4, 离南缘 d∈[12,15] 随尺寸重锚) */
  }
  if (!advEdgeOpenDir('west') && x >= g.west.deep.x1 && x <= g.west.deep.x2) return true; /* 西: 深水带列(west-spec §4) */
  return false;
}

/* ============================================================
   〔世界边界·T11〕过渡带主题夜怪（邻接世界主题换怪, T7 拍板 Q2 立票实施）
   ------------------------------------------------------------
   2026-11-06 用户拍板「按主题换怪」（未采纳「全域同池」推荐,
   docs/world-edge-tickets.md T11 段为权威）: home 图过渡带夜间刷怪按
   玩家落点邻接带主题换怪。判据=落点 → 邻接带主题 O(1) 查表, 主题池返回
   共享常量引用或 null——壳层夜怪铺法每帧消费零分配零世界读（性能红线
   同 T7: 零逐帧新增）。
   · 带矩形与四带建场权威同源（不抄第二份几何）: 北 z<24=advEdgeNorth
     建场矩形 z0..23 / 南 z≥128=advEdgeSouth z128..159 / 西 x<32=
     advEdgeWest x0..31（本文件 T2~T5 建场段「落位坐标口径」段头同文;
     改带先改建场, 本判据数值随改）。东向不设主题（x≥128 → null=home
     同池——小镇是彩蛋收尾方向, 票面「东向或维持 home 同池」取维持）。
   · 四角重叠归属按既有检序北→南→西取先（advEdgeTransitDirAt/advEdgeHintAt
     同款裁定; 东向无主题不参序）。
   · 怪种配置表: 北雪原带=流浪者 stray / 南沙漠带=尸壳 husk（用户拍板
     既定, 皮肤资产在册 mob-look）; 西沼泽带=沼骸 bogged（在册怪种按
     沼泽主题选型: MC 官方沼泽骷髅变体, 与远征沼泽图夜池主角同款——
     adventure-maps-core swamp 行 nightPool 同怪, T2 池参数化先例）。
   · 与夜怪封顶兼容: 只换「铺什么怪」不换「怎么铺」——ADV_NIGHT.CAP/
     环带/光照门/节拍/清场/家锚全走既有路径（壳 advNightLayRing 只换
     池来源一行, js/modes/adventure.js 同名段）。
   ============================================================ */
const ADV_EDGE_NIGHT_POOL = {/* 带主题 → 夜怪池（格式同 ADV_NIGHT.POOL 的
   [种, 权重] 二元组清单; 各带单种——主题换怪是「换主角」不是「换整池」,
   权重位留池格式同构, CAP 配额语义不变） */
  snow: [['stray', 1]], /* 北雪原带: 流浪者(雪原骷髅变体) */
  desert: [['husk', 1]], /* 南沙漠带: 尸壳(沙漠僵尸变体) */
  swamp: [['bogged', 1]], /* 西沼泽带: 沼骸(沼泽骷髅变体, 选型理由见段头) */
};

function advEdgeThemeAt(x, z, g = ADV_EDGE_GEOM) {/* 玩家落点 → 邻接带主题键(纯几何 O(1) 查表,
    零分配零世界读; 命中返回 ADV_EDGE_NIGHT_POOL 键, 带外腹地返回 null=
    home 同池)。带矩形与四带建场矩形一字同源(见段头), 角区检序北→南→西。
    〔world-tuning·W1-02〕三向带缘改边缘几何权威派生(g 缺省, 世界坐标签名
    零改): z<g.north.rect.z2+1 / z>=g.south.rect.z1 / x<g.west.depth,
    160² 下逐值同旧字面量(24 / 128 / 32) */
  if (z < g.north.rect.z2 + 1) return 'snow'; /* 北带全 x(advEdgeNorth 建场矩形) */
  if (z >= g.south.rect.z1) return 'desert'; /* 南带全 x(advEdgeSouth 建场矩形) */
  if (x < g.west.depth) return 'swamp'; /* 西带全 z(advEdgeWest 建场矩形) */
  return null; /* 腹地与东带=home 同池(东向不设主题) */
}

function advEdgeNightPoolAt(x, z) {/* 落点 → 主题夜怪池(壳层铺法的换装缝):
    命中返回共享池引用(零分配), 未命中 null=壳回落当前地图行池(现状逐位) */
  const theme = advEdgeThemeAt(x, z);
  return theme ? ADV_EDGE_NIGHT_POOL[theme] : null;
}

/* ---------- 死亡政策(纯函数段): 血 5 + 回出生点 + 背包保留(救护代价口径,
    D 稿 death-rescue-transition-visual-spec v1.0.2 表 SETTLE/S-1: 死亡不是
    满血重来, 血保留 5 点(PO 2026-11-29 原话)——被照顾, 不是失败) ---------- */
const ADV_DEATH_HP = 5; /* 死亡复活血量(绝对值非 5 颗心, 表 SETTLE; 读档兜底不回填) */
function advDeathPlan(player, spawn) {
  return {hp: ADV_DEATH_HP, x: spawn.x, y: spawn.y, z: spawn.z, yaw: spawn.yaw, keepInv: true};
}

function advDeathSpawn(spawn, cx, cz, r) {/* 死亡落点选择(S-10/J-4): 账本落点(床边)
    在近家安全圈内(闭圆: 水平距离 ≤ r, y 不参与判距)则原样采用(x/y/z/yaw
    一个不动), 圈外回落小屋门口 ADV_SPAWN。半径 r 由调用方传参——单一权威
    ADV_HOME_SAFE_R 在 difficulty-core, 本核心不读难度全局(锚点调用期解析
    哲学同辙) */
  return Math.hypot(spawn.x - cx, spawn.z - cz) <= r ? spawn : ADV_SPAWN;
}

/* 死亡救护话术表(S-9, 表 SAY-R 逐字照抄): 盖上组 3 句(安抚轮换) +
    揭幕组 2 句(到家+表扬+引导轮换); 轮换取句在壳层(会话计数器),
    本核心只存纯数据。零禁词零 emoji——被照顾, 不是失败 */
const ADV_RESCUE_SAY = {
  arrive: ['不怕不怕，救护小狗来接你回家啦。', '别担心，小狗医生抬你回家休息。',
    '没事的，救护队来啦，我们回家。'],
  home: ['到家啦！你一直在努力，先吃点东西吧。', '到家啦，背包里的宝贝都在。吃点东西，再去冒险！'],
};

/* ---------- 回小屋逃生口(2026-10-23 玩法实测补): 冷却判据纯函数 ----------
    自挖竖井/TNT 弹坑可能困住玩家(跳跃 1.42 格 < 2 格直壁), 与死亡同一传送
    口径但零惩罚措辞; 60s 冷却防滥用(躲怪用)。壳 advGoHome 只做传送/回血/
    落盘/话术, 判据在此。 */
const ADV_HOME_CD = 60; /* 回家冷却秒数(窗口内拒绝) */
function advHomeReady(cd, now) {/* 冷却判据(边界恰 ADV_HOME_CD 秒算就绪); cd 为上次
    使用的时刻账(壳持有, 初始 -1e9=从未用过), now 为当前秒 */
  return now - cd >= ADV_HOME_CD;
}

/* ============================================================
   巢穴战斗掉落 (T14, 设计稿 D6/D11/D9) — 常量与纯函数段
   ------------------------------------------------------------
   儿童可控口径(半径与节拍自行配平, 出处标注):
   · 每巢存量 2~3 只(MC 刷怪笼感觉, 但封顶不滚雪球) · 全清 60s 再刷
     (每巢独立计时 — 一个巢清完不影响另外两个) · 出生环带 1.5~4.5 格
     (洞口附近不贴脸: 巢中心 2 格土丘, 环带落在丘脚一圈)。
   · 索敌半径 12: 玩家进巢区才被追(草原视距内看得见来敌, 巢间不串联);
     收队半径 16: 怪被击退/引诱出巢超此距离就掉头回家(不会一路追到
     出生小屋 — 三巢到小屋最近 ~27 格, 永远收队)。
   · 单击伤害封顶 10(苦力怕表值 33 → 10: 满血 30 三击才倒, 不秒杀)。
   · 挥击 meleeR 3.0 / swingCd 0.38 / 攻击姿态 0.5s 全部照 nether 口径,
     玩家触及盖过全部近战怪(2.0~2.2) — 先手优势给孩子的。
   ============================================================ */
const ADV_NEST_MIN = 2; const ADV_NEST_MAX = 3; /* 每巢存量(D11) */
const ADV_NEST_RESPAWN_T = 60; /* 全清到再刷的间隔秒数(D11) */
const ADV_NEST_AGGRO_R = 12; /* 索敌半径: 玩家距怪 ≤ 此值才开战 */
const ADV_NEST_LEASH_R = 16; /* 收队半径: 怪离巢超此值不再追, 掉头回巢 */
const ADV_NEST_HOME_R = 2; /* 到家判定: 距巢 ≤ 此值原地驻守 */
/* 出生环带常量已收口(T-FOR-05 删旧, N2 钉): 唯一权威=巢位核心 ADV_NEST_RING([1.5,4.5]),
   壳层落位掷点经 advNestSpot→advRingSpot 单一权威消费, 本文件不再誊第二份 */
const ADV_DMG_CAP = 10; /* 怪物对玩家单击伤害封顶(儿童不秒杀) */
const ADV_MELEE_R = 3.0; const ADV_SWING_CD = 0.38; /* 玩家挥击触及/冷却(nether 口径) */
const ADV_FIST_DMG = 3; /* 空手伤害(D9) */
const ADV_AIM_COS = 0.5; /* 准星锥余弦(±60°): 「对准星方向最近怪」的朝向门槛 */
const ADV_ATTACK_T = 0.5; /* 怪物挥击姿态时长(nether 同款, gait 第 4 参) */
const ADV_ARROW_SPEED = 16; /* 骷髅箭速(竞技场/nether 弹道档) */
const ADV_SNOWBALL_SPEED = 12; const ADV_SNOWBALL_G = 14; /* 雪球弹道: 低初速高重力(比箭慢比箭坠, T9 打雪仗) */
const ADV_SNOWBALL_KPOW = 1.1; /* 雪球击退力(重击退档, 打雪仗主反馈) */
const ADV_SNOWBALL_DMG = 1; /* 雪球伤害默认 1 点(2026-11-16 用户拍板——撤旧「零伤害红线」, 雪仗也能打疼) */
const ADV_SNOWBALL_LIFE = 1.6; const ADV_SNOWBALL_CD = 0.6; /* 雪球寿命/投掷冷却秒(T9) */
const ADV_BOW_SPEED = 22; const ADV_BOW_G = 9.5; /* 玩家弓箭弹道: 高初速低重力(nether
   箭道口径; 2026-10-28 弓物品化启用——雪球之外的第二条使用档弹道, 比雪球快且平) */
const ADV_BOW_DMG = 10; const ADV_BOW_KPOW = 0.35; /* 弓箭伤害/击退: 铁剑(11)略下一档——
   远程安全的代价(儿童版不设蓄力档, 单发定值) */
const ADV_BOW_LIFE = 3; const ADV_BOW_CD = 0.55; /* 弓箭寿命/拉弓冷却秒(nether bowCd 原值;
   与挥击同一条冷却轨道——换武器不躲冷却) */
const ADV_PICKUP_WINDOW = 3; /* 收集播报合并窗秒数(D6: 计数累计 3 秒合并播报) */

/* 每巢刷怪数量: 2~3 只(D11), rand 可注入(缺省 Math.random) */
function advNestCount(rand) {
  const r = (rand || Math.random)();
  return ADV_NEST_MIN + Math.floor(r * (ADV_NEST_MAX - ADV_NEST_MIN + 1));
}

/* 巢穴节拍: 巢里有活怪 → 不刷且计时归零; 全清 → 累计到 60s 发刷怪令并归零。
   返回 {spawn, t} — t 由调用方逐巢各存一份(计时独立是结构保证) */
function advNestStep(alive, t, dt) {
  const m = advSpawnPulse(alive <= 0, t, dt, ADV_NEST_RESPAWN_T); /* 刷怪核心薄壳 */
  return {spawn: m.fire, t: m.t};
}

/* 按档存量: [lo,hi] 闭区间均匀整数掷(advNestCount 同式参数化——环带档/地层档各带
   nestMin..nestMax 读数, D2=4..4/L3=5..5/HOME=0..0 同走本式; rand 可注入,
   T-FOR-05 §A.4-2, 新名不动既有签名) */
function advNestCountAt(rand, lo, hi) {
  const r = (rand || Math.random)();
  return lo + Math.floor(r * (hi - lo + 1));
}

/* 按档节拍: advNestStep 同构薄壳(周期参数化——D0/D1=60s/D2=90s/L3=120s 随档走;
   语义同: 有活怪不出令且归零, 全清累计到拍发令并归零) */
function advNestStepAt(alive, t, dt, respawnT) {
  const m = advSpawnPulse(alive <= 0, t, dt, respawnT); /* 刷怪核心薄壳 */
  return {spawn: m.fire, t: m.t};
}

/* 挥击伤害: 手持工具按 D9 表(toolOf.dmg), 空手/非工具 3 */
function advSwingDmg(heldId) {
  const t = heldId ? toolOf(heldId) : null;
  return t ? t.dmg : ADV_FIST_DMG;
}

/* 怪物对玩家伤害: 表值单击封顶(儿童不秒杀)。森林图行(tiers 旗标)改读环带封顶
   经难度核心(玩家所在档 dmgCap: D0=4/D1=10/D2=11/D3=12, 主稿 §3.4.2/#18 只减不增);
   守卫链全链短路求值——壳层行绑定 advMapRow 与玩家位置 pos 只在浏览器经典 script
   同一全局词法环境可见(Node require 语境装具不可见), 行旗标/难度核心/位置任一
   缺席 → 退化旧常量 ADV_DMG_CAP(裸核心装具与远征图语境逐字节等价旧断言)。
   〔维度门·评审 F1〕副本/下界维度(advDim 非 overworld)恒退化 ADV_DMG_CAP:
   副本面环带读数只在主世界生效, 玩家在 den 内撞 home 环带几何不得定伪档;
   advDim 是壳顶层 let 全局绑定(浏览器经典 script 装载期经全局名可见), 本模块
   Node 装具无 advDim 全局 → typeof undefined 短路放行 → 既有装具零漂移 */
function advMobDmg(m) {
  const cap = (typeof advMapRow !== 'undefined' && advMapRow && advMapRow.tiers &&
      (typeof advDim === 'undefined' || advDim === 'overworld') &&
      typeof advTierOf === 'function' && typeof pos !== 'undefined' && pos) ?
    advTierOf(advMapRow, pos.x, pos.z).dmgCap : ADV_DMG_CAP;
  return Math.min(cap, Math.round(m.cfg.dmg * (m.dmgMult || 1)));
}

/* 击杀掉落清单(D6 链路的事件侧): onDeath 报实体 → 掷骰 → 逐条 spawn 落点
   (尸体落点上方 0.8 — 从击杀碎块里蹦出来的观感)。rollDrops 种子可注入 */
function advDeathDrops(m, rand) {
  const out = [];
  for (const s of rollDrops(m.type, rand)) {
    out.push({id: s.id, n: s.n, x: m.pos.x, y: m.pos.y + 0.8, z: m.pos.z});
  }
  return out;
}

/* 合并播报文案: 「捡到 2 个煤炭、1 根骨头！」(Map 迭代序=进账序, 同项已合数量) */
function advPickupText(buf) {
  const parts = [];
  for (const entry of buf) {
    const name = (ITEMS[entry[0]] && ITEMS[entry[0]].name) || entry[0];
    parts.push(entry[1] + ' 个' + name);
  }
  return '捡到 ' + parts.join('、') + '！';
}

/* ============================================================
   昼夜 D5 夜怪政策(mc-daylight-torch §6.1) — 常量与纯函数段
   ------------------------------------------------------------
   节拍器 advNightStep 与 advNestStep 同构(状态进 · {t, spawn} 出);
   光照门 advNightCanSpawn 一条表达式(MC 1.18+ 口径: 方块光 0 且
   internalSky≤7)——火把半径 13 菱形内方块光 ≥1, 天然防刷怪圈
   (「放火把守家」成立); 上限配额(CAP−现存怪数)与实体记账在壳层
   advNightTick(Mobs 是壳层依赖, 核心保持零实体耦合)。
   ============================================================ */
const ADV_NIGHT = {
  CAP: 12, /* 夜怪上限(含巢穴怪在内的怪物总量口径: 配额 = CAP − 现存怪数, 壳层结算) */
  RING_LO: 24, RING_HI: 40, /* 出生环带(MC 24 格内不刷——research TL;DR #5) */
  TRY_MS: 2000, /* 每 2 秒一次刷怪尝试(夜间才跑) */
  POOL: [['zombie', 2], ['creeper', 1], ['spider', 1]], /* 无骷髅: 夜间无远程(差异 #8) */
};

/* home 地图行缺省数据(冒险地图 T2 池参数化): 巢穴池/夜怪池从「模块常量被壳
   直读」改为「行缺省」——壳经当前地图行读取(缺省即本行, 同一引用), T4 的
   ADV_MAPS 注册表各行以替换语义自带池, T6 壳换装当前行即成覆盖; 常量本体
   与导出口径不动(home 池行为逐字节不变是本票红线)。
   tiers: true 是难度接线的行能力旗标(森林重规划 T-FOR-03, impl-plan §A.4-2):
   壳层与 advMobDmg 见此旗标才走档取值(环带封顶/索敌收队半径/夜池), 三张
   远征图行不加 → 恒退化档=现网常量, 其他图行为逐字节不变 */
const ADV_HOME_ROW = {id: 'home', nests: ADV_NESTS, nightPool: ADV_NIGHT.POOL,
  tiers: true};


/* 夜怪出生格判定(单表达式, MC 1.18+ 语义): 方块光为 0(火把圈=防刷怪圈)
   且内部天空光 ≤7(白天地表 15 自动拒绝; 洞穴与夜地表通过——时间维度
   已折进 internalSky, 节拍器另有一道 isNight 硬门) */
function advNightCanSpawn(skyAt, blockAt, dayTime) {
  return blockAt === 0 && Daylight.internalSky(skyAt, dayTime) <= 7;
}

/* 夜怪节拍·池注入版(冒险地图 T2 通道): 第 7 参 pool = [种, 权重] 二元组清单,
   缺省回落 ADV_NIGHT.POOL(home 行缺省口径); 节拍/环带/光照门仍取 ADV_NIGHT
   常量, 不随池换。其余口径同 advNightStep(其签名冻结, 本函数是它的全参实现,
   供壳层喂当前地图行池, T4/T6 替换语义的注入缝) */
function advNightStepPool(s, dt, dayTime, read, playerPos, rnd, pool) {
  const P = pool || ADV_NIGHT.POOL;
  const m = advSpawnPulse(Daylight.isNight(dayTime), s, dt, ADV_NIGHT.TRY_MS / 1000);
  if (!m.fire) return {t: m.t, spawn: null}; /* 白天等门关: 节拍器归零 */
  const spot = advRingSpot(playerPos.x, playerPos.z, ADV_NIGHT.RING_LO, ADV_NIGHT.RING_HI, rnd);
  const lt = read(spot.x, spot.z);
  if (!lt || !advNightCanSpawn(lt.sky, lt.block, dayTime)) return {t: 0, spawn: null};
  return {t: 0, spawn: {type: advWeightedPick(P, rnd), x: spot.x, z: spot.z}};
}

/* 夜怪节拍(advNestStep 同构: 前置不满足即归零 · 到拍出单): s 为秒累计,
   read(x,z)→{sky,block}|null 是落点光查询 seam(壳层封装 groundTop+1
   同一格的双通道读数, null=界外), rnd 可注入。到拍掷环带一点(角度/半径
   均匀), 光照不过 → 本拍作废(2s 后再掷, MC 式逐拍独立); 过 → POOL 按
   权重取种出刷怪令。返回 {t, spawn}(spawn=null 或 {type,x,z})。
   签名冻结(T2 红线): 缺省池薄壳, 全参实现见 advNightStepPool */
function advNightStep(s, dt, dayTime, read, playerPos, rnd) {
  return advNightStepPool(s, dt, dayTime, read, playerPos, rnd);
}

/* 黎明清场谓词: internalSky(15) ≥12(= skyDim≤3)——夜末(skyDim 11)为
   false, 日出折线下穿 3(≈tick 23517)翻 true; 上升沿(跨沿)由壳层账本
   检测后触发清场, 本函数只给时刻不持状态 */
function advDawnSweep(dayTime) {
  return Daylight.internalSky(15, dayTime) >= 12;
}


/* ============================================================
   F4 牧场(二期设计稿 §4.4/§4.3) — 确定性散布清单 + 恐惧游荡决策
   ------------------------------------------------------------
   散布=纯函数零世界读(树避让复用 advTreeSpots 清单): 重进完全复现,
   玩家挖掘/放块不改变清单; 世界档只存已杀索引 livestock.dead(初始
   清单可推导, 存档最小)。恐惧游荡只做标量决策(方向/位移归壳的
   advHerdTick, 走 Mobs.move/steer 意图 API)。
   ============================================================ */
const ADV_LIVESTOCK_SPAWN_R = 15; /* 群位离出生点最小距离(设计稿 §4.4: ≥15 格) */
const ADV_LIVESTOCK_HERD_R = 10; /* 两群彼此最小间距(群位互斥, 不叠群) */
const ADV_LIVESTOCK_RING_LO = 0.8; const ADV_LIVESTOCK_RING_HI = 1.8; /* 群内散布环带(≤1.8 保证不撞 ±3 避树盒外的树干列) */
const ADV_LIVESTOCK_HERDS = advShiftAll([ /* 2 群共 10 只(设计稿 §4.4); T5 群位挪进屋西围栏内——
  栏内可用面 11×13 容不下「全图无偏扫描 + 两群 ≥10」, 群位改显式坐标(距墙 ≥3·
  离出生 ≥15·两群 ≥10, 约束成立由单测对 advLivestockHerdOk 逐点断言) */
  {x: 43, z: 77, kinds: ['cow', 'cow', 'sheep', 'sheep']}, /* 群位 A·栏内北段: 牛×2+羊×2 */
  {x: 46, z: 87, kinds: ['pig', 'pig', 'pig', 'chicken', 'chicken', 'chicken']}, /* 群位 B·栏内南段: 猪×3+鸡×3 */
], ['x'], ['z']);
const ADV_HERD_AVOID_R = 2.5; /* 玩家贴近让开距离(设计稿 §4.3: ≤2.5 格) */
const ADV_HERD_AVOID_MULT = 0.8; /* 让开速度系数(speed×0.8, 缓步) */
const ADV_HERD_FLEE_T = 3; /* 受击逃窜秒数(设计稿 §4.3: 3 秒) */
const ADV_HERD_FLEE_MULT = 2.2; /* 逃窜速度系数(speed×2.2) */
const ADV_HERD_AMBLE_MULT = 0.5; /* 闲逛速度系数(吃草步, 六成时间在走) */
const ADV_HERD_AMBLE_WALK_P = 0.6; /* 闲逛掷点在走概率(四成时间站着吃草, 设计稿 §4.3) */

function advLivestockHerdOk(x, z, trees) {/* 群位约束(设计稿 §4.4): 离出生点 ≥15 · 避湖/
  矿坑/巢穴/山洞/小屋(外扩裕量盖过群内环带) · 避树干 ±3 盒 · T5 起避家园广场/农田/小径
  (群位挪进围栏后此三条为防御性约束, 供 T4 异图复用); 零世界读——基础草原面
  在禁区外天然是整块平草地(advBaseTerrain), 不必逐格验草 */
  if (Math.hypot(x - ADV_SPAWN.x, z - ADV_SPAWN.z) < ADV_LIVESTOCK_SPAWN_R) return false;
  if (Math.hypot(x - ADV_LAKE.cx, z - ADV_LAKE.cz) <= ADV_LAKE.r + 4) return false;
  for (const p of ADV_PITS) {
    if (Math.hypot(x - p.cx, z - p.cz) <= p.r + 4) return false;
  }
  for (const n of ADV_NESTS) {
    if (Math.hypot(x - n.x, z - n.z) < 6) return false; /* 怪物窝边不放牧场 */
  }
  const h = ADV_HUT;
  if (x >= h.x1 - 5 && x <= h.x2 + 5 && z >= h.z1 - 5 && z <= h.z2 + 5) return false;
  const c = ADV_CAVE;
  if (x >= c.x1 - 5 && x <= c.x2 + 5 && z >= c.zStart - 6 && z <= c.zEnd + 5) return false; /* 隧道向南同向矩形 */
  if (advInRect(x, z, ADV_GATE_PLAZA) || advInRect(x, z, ADV_FARM)) return false; /* 避广场/农田 */
  for (const r of ADV_PATH) {
    if (advInRect(x, z, r)) return false; /* 避小径 */
  }
  for (const t of trees) {
    if (Math.abs(t.x - x) <= 3 && Math.abs(t.z - z) <= 3) return false;
  }
  return true;
}

function advLivestockSpots() {/* 群位清单(advLivestockPlan 的位点权威, 单测直触): T5 群位
  挪进屋西围栏内, 坐标由 ADV_LIVESTOCK_HERDS 显式携带(见其注释), 本函数退化为
  投影清单——约束成立(离出生 ≥15·避湖/坑/巢/洞/广场/农田/小径·两群 ≥10)由单测
  对 advLivestockHerdOk 逐点断言, 零世界读保持(清单不随玩家改动漂移) */
  return ADV_LIVESTOCK_HERDS.map((h) => ({x: h.x, z: h.z}));
}

function advLivestockPlan() {/* 确定性散布清单(设计稿 §4.4, SceneKit.rand 同种子口径):
  群内条目按环带确定性散布。条目 {idx,type,x,y,z}, idx 0..9 稳定——世界档
  livestock.dead 只存索引, 重进按本清单对账 */
  const out = [];
  let idx = 0;
  advLivestockSpots().forEach((s, herd) => {
    for (const type of ADV_LIVESTOCK_HERDS[herd].kinds) {
      const a = advContentRand(s.x + idx, s.z - idx, 7400 + idx) * Math.PI * 2; /* W1c-02b 掷点吃内容坐标 */
      const rr = ADV_LIVESTOCK_RING_LO +
          advContentRand(s.x - idx, s.z + idx, 7500 + idx) * (ADV_LIVESTOCK_RING_HI - ADV_LIVESTOCK_RING_LO);
      out.push({idx: idx++, type, x: s.x + 0.5 + Math.cos(a) * rr, y: ADV_GROUND + 1,
        z: s.z + 0.5 + Math.sin(a) * rr});
    }
  });
  return out;
}

/* 恐惧游荡决策(纯函数, 设计稿 §4.3): 返回 {fleeT, speed} — 受击逃窜计时优先
   (3 秒 speed×2.2), 到期回落玩家贴近判定(≤2.5 格 speed×0.8 缓步让开),
   否则不动(闲逛归壳的换向计时)。方向由调用方算(背向玩家), 这里只管标量 */
function advHerdStep(dist, speed, fleeT, dt) {
  if (fleeT > 0) return {fleeT: Math.max(0, fleeT - dt), speed: speed * ADV_HERD_FLEE_MULT};
  if (dist <= ADV_HERD_AVOID_R) return {fleeT: 0, speed: speed * ADV_HERD_AVOID_MULT};
  return {fleeT: 0, speed: 0};
}

/* 闲逛吃草节拍(纯函数, 随机经 rnd 注入——rand-core 口径: 随机源由调用方供给):
   t 递减, 归零即重掷——方向均匀 0..2π · 时长 2~5s · ADV_HERD_AMBLE_WALK_P
   概率在走(四成站着吃草); 重掷三掷的次序 dir→t→walk 与历史壳实现逐字一致
   (同 rnd 序列同行为)。方向/位移的施加归壳 advHerdTick(Mobs.move/steer 意图 API) */
function advAmbleStep(t, dir, walk, dt, rnd) {
  const nt = t - dt;
  if (nt > 0) return {t: nt, dir, walk}; /* 未到期: 只递减, 方向/在走原样续期 */
  const nd = rnd() * Math.PI * 2;
  const ntt = 2 + rnd() * 3;
  const nw = rnd() < ADV_HERD_AMBLE_WALK_P;
  return {t: ntt, dir: nd, walk: nw};
}

/* 栏内钳制(2026-10-27 出栏修复): 牲畜每次位移后强钳回围栏内带——踏石(栏外
   东侧)到栏顶高差恰 1(≤1.05 爬行口径), 动物能沿「地面→踏石→栏顶→栏外」
   爬出(建场旧注释「仍差 2」是 block-y 口径算错); 钳制带自墙列内缩 1.1 格
   (不贴栏站立), 存量出栏个体也会被逐步收回。纯函数可单测, 壳 advHerdTick
   施加(仅 home 图——四畜全套留 home, 他图无牲畜) */
const ADV_HERD_PAD = 1.1; /* 钳制带内缩格(墙列占整格, 留 0.1 贴面余量) */

function advHerdClamp(x, z) {/* 位置 → 钳回栏内带(四边独立 min/max, 角上同收) */
  const p = ADV_PEN;
  return {x: Math.min(Math.max(x, p.x1 + ADV_HERD_PAD), p.x2 + 1 - ADV_HERD_PAD),
    z: Math.min(Math.max(z, p.z1 + ADV_HERD_PAD), p.z2 + 1 - ADV_HERD_PAD)};
}

/* ============================================================
   生态恢复·牧场繁育 (docs/eco-recovery-design.md §2, ADR 0006) — 常量与纯函数段
   MC 繁殖模型照抄(调研稿 §6): 冷却+成长+上限三闸门防指数爆炸; 触发力按拍板
   改自动(同种成年邻近即成对, 附录 B 差异 4——猪无对应食物物品); 幼崽免伤为
   永久偏差(差异 6, 零惩罚哲学)。
   ============================================================ */
const ADV_BREED_CD_S = 300; /* 繁殖冷却秒(MC 6000 刻=5min 1:1, 调研稿 §6.2) */
const ADV_BABY_GROW_S = 600; /* 幼崽当次成长秒(MC 24000 刻=20min 砍半: 日限内可见, 差异 5) */
const ADV_BREED_R = 4; /* 配对水平距离(格) */
const ADV_LIVESTOCK_CAP = 16; /* 活畜上限(初始 10 + 繁育余量 6; MC creature 上限 10 锚点) */
const ADV_BABY_SCALE = 0.55; /* 幼崽体型(MC 约半体型) */

function advBredNorm(v) {/* 繁育账条目归一(纯函数): 只收 {k: 怪物键, b: 日期串[, sheared: 剪毛
    时刻 tick]}(v3 剪毛字段可选), 异形整条丢弃; sheared 非有限数值即剥除(回落有毛) */
  return (Array.isArray(v) ? v : [])
      .filter((e) => e && typeof e.k === 'string' && typeof e.b === 'string')
      .map((e) => (typeof e.sheared === 'number' && Number.isFinite(e.sheared)) ?
        {k: e.k, b: e.b, sheared: e.sheared} : {k: e.k, b: e.b});
}

function advShearedNorm(v) {/* 剪毛账归一(纯函数, 档形 v3): 只收 {初始畜索引: 剪毛时刻 tick}
    的有限数值对, 异形键值整条丢弃(坏档兜底空账); 繁育畜的剪毛时刻挂在
    bred 条目上(advBredNorm), 两者分工与 dead/bred 同构 */
  const out = {};
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    for (const k of Object.keys(v)) {
      if (/^\d+$/.test(k) && typeof v[k] === 'number' && Number.isFinite(v[k])) out[k] = v[k];
    }
  }
  return out;
}

function advLivestockNormBucket(v) {/* 牧场桶形状归一(纯函数, 世界档 v3): 四代档形收敛——
    v3 {dead:[..], bred:[..], sheared:{idx: 剪毛时刻}} 校验拷贝 · v2 {dead,bred}
    → sheared 空 · 二代纯死畜索引数组 → bred/sheared 空 · 坏值兜底空 */
  if (Array.isArray(v)) return {dead: v.slice(), bred: [], sheared: {}};
  if (v && typeof v === 'object') {
    return {dead: Array.isArray(v.dead) ? v.dead.slice() : [], bred: advBredNorm(v.bred),
      sheared: advShearedNorm(v.sheared)};
  }
  return {dead: [], bred: [], sheared: {}};
}

function advBreedPairOk(a, b, dist) {/* 配对判据(纯谓词): 快照 {type,baby,cd} × 实距——
   同种·双成年·双不在冷却·距离 ≤R; 实体扫描与产崽施加归壳 */
  return a.type === b.type && !a.baby && !b.baby &&
    a.cd <= 0 && b.cd <= 0 && dist <= ADV_BREED_R;
}

function advBabyAdult(bornOrd, todayOrd) {/* 幼崽成年判(纯函数): 出生日序数 ≠ 今日即成年
   (跨天必成年; 'Y-M-D' 无前导零不可字典序比较, 序数换算归壳 CampCore.dayIndex) */
  return bornOrd !== todayOrd;
}

function advBreedHerdOf(kind) {/* 繁育畜归群(纯函数): kind 首个所属群的群号, 查无回落 0
   ——重播落位只用作围栏锚点(游荡位置不存档) */
  for (let i = 0; i < ADV_LIVESTOCK_HERDS.length; i++) {
    if (ADV_LIVESTOCK_HERDS[i].kinds.indexOf(kind) >= 0) return i;
  }
  return 0;
}

/* ============================================================
   挖掘与采集政策 (T12, 设计稿 D4/D7) — 常量与纯函数段
   ============================================================ */
const ADV_MINE_SWING = 0.28; /* 蓄力期间挥动节拍(秒/挥, Avatar.swing 循环喂 HeldItems.swingPose) */
const ADV_SAP_GROW = 20; /* 树苗 20s 长成(D7) */

/* 蓄力单步(纯函数): m 为当前状态 {t,key,need,drops}, key 为准星目标
   blockKey、bt 为 breakTime 结果 {time,drops}。同目标累加 t, 换目标/指空
   清零重来; need 每帧以 bt.time 刷新(中途换工具重估), 到点 done 且 t 钳
   在 need(不外漏超额给消费方)。 */
function advMineStep(m, key, bt, dt) {
  if (!key || !bt) return {t: 0, key: '', need: 0, drops: true, done: false};
  if (m.key !== key) return {t: dt, key, need: bt.time, drops: bt.drops, done: dt >= bt.time};
  const t = m.t + dt;
  return {t: Math.min(t, bt.time), key, need: bt.time, drops: bt.drops, done: t >= bt.time};
}

/* shape-core 域桥(place-kit 的 shapeResolveFn 同族, C10 起三处支承判据共用):
   topFlat 谓词唯一权威在 ShapeCore(拆解件 §7.2), 这里零复制防两份漂移——
   浏览器/vm 共享词法全局直读, Node 单测域读其模块导出; 缺件域落 null,
   advTopFlatOf 退化为恒真(=旧 solid 单判口径, 精简装载守卫先例)。
   调用期惰性装配缓存(装载零副作用纪律: 仅常量与函数声明) */
let advTopFlatCache = null; /* 装配缓存: null=未装配; false=缺件域 */
function advTopFlatOf(id) {
  if (advTopFlatCache === null) {
    const sc = (typeof ShapeCore !== 'undefined' && ShapeCore && ShapeCore.mkPolicy) ?
      ShapeCore :
      (typeof require === 'function' ? (() => {
        try {
          return require('./shape-core.js');
        } catch (e) {
          return null; /* 缺件域 */
        }
      })() : null);
    advTopFlatCache = (sc && sc.mkPolicy) ? sc.mkPolicy(BLOCKS).topFlat : false;
  }
  return advTopFlatCache ? advTopFlatCache(id) : true;
}

/* 放置合法性(纯函数): hit 为准星命中 {x,y,z,nx,ny,nz}(C7 形状感知射线另带
   命中点 px/py/pz, py 缺省=旧调用兜底), blockId 为物品的
   block 字段, lookId 为命中格方块 id, targetId 为落点格现有方块 id,
   belowId 为被点格正下方方块 id(仅覆盖放置的 thin 新块消费, 可省)。
   规则(D4): 落点必须空气 · thin 块(火把/树苗)只放实心面顶(点击面法线
   朝上, 支承块 solid), 支承顶面全高平坦(topFlat 判据, T-W6a C10 拆解件
   §7.2: 下半砖 83/87/栅栏 97 拒, 上半砖 84/楼梯格顶/叠整块/整块承——楼梯
   低踏面按命中分数 py−格 y=0.5 拒、格顶 py=格 y+1 承) · wall 旗标薄块
   (火把)额外认实心侧面(墙火把, 支承照旧 solid 口径不查 topFlat, 守行) ·
   树苗支承限草地/泥土(D7)。
   覆盖放置(用户拍板 2026-10-28, config replaceable 旗标): 命中 replaceable
   薄块(花草/火把)时落点=被点格本身, 新块盖掉它——镂空薄块占整格却几乎
   看不见, 新块架在半空很出戏; thin 新块(火把/树苗)的支承改认 belowId
   (被覆盖格正下方, 同 topFlat 判据), 面法线支承路径不适用。返回 {ok,x,y,z} 或
   {ok:false}(不可放置的旗标语义: 草丛/麦等薄块自身 solid:false, 天然
   当不了支承; 草丛/麦物品不存在 block 字段, 进不了本函数)。 */
function advPlaceCheck(hit, blockId, lookId, targetId, belowId) {
  const def = blockId != null ? BLOCKS[blockId] : null;
  if (!hit || !def) return {ok: false};
  const lookDef = lookId != null ? BLOCKS[lookId] : null;
  if (lookDef && lookDef.replaceable) {/* 覆盖放置: 落点=被点格, 盖掉旧薄块 */
    const x = hit.x; const y = hit.y; const z = hit.z;
    if (def.thin != null) {/* thin 新块依附口径: 支承=被覆盖格正下方(实心+顶面全高平坦) */
      const below = belowId != null ? BLOCKS[belowId] : null;
      const solidSup = below && below.solid !== false && below.thin == null &&
          advTopFlatOf(belowId);
      if (!solidSup) return {ok: false};
      if (blockId === B_SAPLING && belowId !== 1 && belowId !== 2) return {ok: false}; /* 树苗限草地/泥土 */
    }
    return {ok: true, x, y, z};
  }
  if (targetId !== 0) return {ok: false}; /* 落点非空气 → 拒(不可叠放) */
  const x = hit.x + hit.nx;
  const y = hit.y + hit.ny;
  const z = hit.z + hit.nz;
  if (def.thin != null) {/* 薄块依附口径(B_FUSE 同款): 顶面认实心支承(顶面
      全高平坦 topFlat+命中面齐格顶, C10); wall 旗标(火把)额外认实心侧面
      (墙火把照旧 solid 口径, 守行)——点击侧面时支承=被点格, 取向由
      邻块派生不存档(cascade/mesh 同判据, 见 config B_TORCH 注) */
    const support = lookId != null ? BLOCKS[lookId] : null;
    const sideFace = hit.ny === 0 && (hit.nx !== 0 || hit.nz !== 0);
    const solidSup = support && support.solid !== false && support.thin == null &&
        (sideFace || (advTopFlatOf(lookId) &&
            (hit.py == null || hit.py - hit.y === 1)));
    const attached = sideFace ?
      (def.wall === true && solidSup) : (hit.ny === 1 && solidSup);
    if (!attached) return {ok: false};
    if (blockId === B_SAPLING && lookId !== 1 && lookId !== 2) return {ok: false}; /* 树苗限草地/泥土 */
  }
  return {ok: true, x, y, z};
}

/* 树苗计时到期(纯函数): 全员递减 dt, 到期项出清单并移出 Map, 未到期留队。
   20s 的挂表政策在交互段(advSapPlant), 这里只管时间账(D7) */
function advSapDue(map, dt) {
  const due = [];
  for (const [k, s] of map) {
    s.left -= dt;
    if (s.left <= 0) {
      due.push(s);
      map.delete(k);
    }
  }
  return due;
}

/* 树苗长成足迹记账(纯政策段, D7): y..y+7 / ±2 的粗扫界限是**重进幂等关键**——
   SceneKit.tree 冠幅不超过此盒, 盒内逐格非空即记 edits(重放同值幂等, 邻居
   地形冗余记账无害); read/mark 全注入, 壳 advGrowTree 只管种树与 toast */
function advGrowMark(x, y, z, read, mark) {
  for (let yy = y; yy <= y + 7; yy++) {
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const id = read(x + dx, yy, z + dz);
        if (id !== 0) mark(x + dx, yy, z + dz, id);
      }
    }
  }
}

/* ============================================================
   农田链判定(farm-and-recipe 设计稿 D3) — 锄/种/长/催四步的纯判定段
   ------------------------------------------------------------
   D7 二期农田链落地: 状态机政策在纯函数, 世界写/扣件/计时表在壳。
   与 MC 差异(登记 farm-and-recipe 附录): 锄头不是物品(空手=锄, 免耐久
   免 tier) · 耕地不需水不退化 · 骨粉确定 +1 阶段(MC 随机 2-5)。
   ------------------------------------------------------------ */
const ADV_WHEAT_GROW = 20; /* 每阶段生长秒数(D7: 4 阶段×20s; 与 ADV_SAP_GROW 同拍) */

/* 可垦判定: 草地(1)/泥土(2) 且上方空(播种位, 也挡「麦苗嵌进草丛」);
   雪覆草/耕地不可再锄(MC 口径: 开垦只对土面) */
function advHoeOk(id, aboveId) {
  return (id === 1 || id === 2) && !aboveId;
}

/* 播种判定: 目标格是耕地且上方空 */
function advPlantOk(id, aboveId) {
  return id === B_FARMLAND && !aboveId;
}

/* 下一生长阶段: 42→43→44→45, 成熟(45)/非麦格返 0(无下一步) */
function advWheatNext(id) {
  if (id === B_WHEAT_0) return B_WHEAT_1;
  if (id === B_WHEAT_1) return B_WHEAT_2;
  if (id === B_WHEAT_2) return B_WHEAT_3;
  return 0;
}

/* 可催熟判定: 麦苗 0~2 阶段(成熟 45 骨粉无意义, MC 同口径) */
function advRipenOk(id) {
  return id >= B_WHEAT_0 && id < B_WHEAT_3;
}

/* ============================================================
   生态恢复·树位再生 (docs/eco-recovery-design.md §1, ADR 0006) — 常量与纯函数段
   MC 拒绝式生长语义(调研稿 §2.2/§8.2): 执行前逐格检查, 被实体方块挡住就
   整株放弃——宁可不长, 绝不改写玩家建筑。预检盒 = SceneKit.tree 实际会写
   的格子超集(树干柱 + 冠层双环带), 比 advGrowMark 粗扫盒贴树形, 坡邻地形
   不会造成永久误拒。
   ============================================================ */
const ADV_TREE_REGROW_S = 180; /* 凋零树位恢复基准秒(±抖动错峰长出; MC 树苗约每分钟一次尝试) */
const ADV_TREE_REGROW_JIT = 60; /* 恢复计时抖动幅(SceneKit.rand 派生) */
const ADV_TREE_REGROW_RETRY_S = 90; /* 占位预检不过的重试间隔(受阻树苗无限重试语义) */
const ADV_LOG_ID = 5; /* 原木方块 id(树干判据, SceneKit.tree 同源) */

function advTreeSpotOpen(x, y, z, read) {/* 树位占位预检(纯函数): 脚下草地/泥土
   (树苗放置同款基底判据) + 树干柱(x,z 列 y..y+5)与冠层环带(y+2..y+5 半径 2
   去四角 / y+4..y+6 半径 1)全为空气或 replaceable 薄块(草丛/花——MC
   #replaceable_by_trees 思路)——任何实体方块(玩家建筑/地形)即 false。read 注入保零全局 */
  const g = read(x, y - 1, z);
  if (g !== 1 && g !== 2) return false;
  const open = (cx, cy, cz) => {
    const id = read(cx, cy, cz);
    if (id === 0) return true;
    const def = BLOCKS[id];
    return !!(def && def.replaceable);
  };
  for (let yy = y; yy <= y + 5; yy++) {
    if (!open(x, yy, z)) return false; /* 树干柱 */
  }
  for (let yy = y + 2; yy <= y + 5; yy++) {/* 冠层主环(半径 2, 四角不算——SceneKit.tree 同款) */
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
        if (!open(x + dx, yy, z + dz)) return false;
      }
    }
  }
  for (let yy = y + 4; yy <= y + 6; yy++) {/* 冠层小环(半径 1) */
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (!open(x + dx, yy, z + dz)) return false;
      }
    }
  }
  return true;
}

function advTreeRegenSpots(spots, groundY, heightAt, read) {/* 凋零树位派生(纯函数):
   位清单逐位判基格无原木 → 凋零位清单(壳挂恢复计时)。零全局, 单测直触 */
  const out = [];
  for (const s of spots) {
    const y = groundY + heightAt(s.x, s.z) + 1;
    if (read(s.x, y, s.z) !== ADV_LOG_ID) out.push({x: s.x, y, z: s.z});
  }
  return out;
}

/* ============================================================
   生态恢复·矿位回填 (设计稿 §3) — 纯函数段
   插件三件套(调研稿 §10): 位置记录(advOreSpots 白名单) + 类型白名单(advIsOre)
   + 基底检查(只回填空气位)。日期走序数比较——budgetDateStr 的 'Y-M-D' 无前导零,
   字典序会错(9 月 vs 10 月), 序数换算归壳 CampCore.dayIndex。
   ============================================================ */
const ADV_ORE_IDS = [B_COAL_ORE, B_IRON_ORE, B_GOLD_ORE, B_DIAMOND_ORE];

function advIsOre(id) {
  return ADV_ORE_IDS.indexOf(id) >= 0;
}

function advOreKey(scene, x, y, z) {
  return scene + ':' + x + ',' + y + ',' + z;
}

function advOreParseKey(k) {/* 账键解析(纯函数): '<场景>:x,y,z' → {scene,x,y,z} | null */
  const i = k.indexOf(':');
  if (i < 0) return null;
  const parts = k.slice(i + 1).split(',');
  if (parts.length !== 3) return null;
  const x = +parts[0]; const y = +parts[1]; const z = +parts[2];
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) return null;
  return {scene: k.slice(0, i), x, y, z};
}

function advOreDue(dayOrd, todayOrd) {
  return dayOrd < todayOrd;
} /* 跨天口径(拍板②) */

function advOreRefillPlan(entries, read) {/* 到期矿位结算分流(纯函数): 目标格空气 →
   回填; 被占 → 销账(玩家改建永久优先于恢复) */
  const fill = []; const drop = [];
  for (const e of entries) {
    if (read(e.x, e.y, e.z) === 0) fill.push(e);
    else drop.push(e);
  }
  return {fill, drop};
}

/* ============================================================
   南瓜生长点 (mob-crafting-design D2) — 纯函数段 + 建场播撒
   ------------------------------------------------------------
   插件三件套同矿位恢复(位置记录=常量清单/类型=B_PUMPKIN 单值/基底检查
   =拒绝式预检): 点位是 home 农田东南的 3 处草地常量(零世界读, 确定性
   重放红线——清单不随玩家改动漂移, advLivestockSpots 投影同款)。采集记
   采集时 dayTime 归壳 pumpkinRegen 桶(羊毛长回同款游戏日时钟), 回填只回
   空气位(玩家改建永久优先)。
   ============================================================ */
const ADV_PUMPKIN_SPOTS_XZ = advShiftAll([ /* 农田东南草地 3 处(拍板②「生长几个」取下限): 几何
   对位避农田(ADV_FARM)/水路(x58 列)/小径南下段(ADV_PATH[4])/围栏(ADV_PEN)/
   广场(ADV_GATE_PLAZA); y 建场期经 advHeightAt 派生(圈层高度场唯一权威,
   常量点在核心圈幅 0 → y25)。〔T-FOR-15 G9 裁决 2026-12-01〕首点 (64,90)
   与本票农田东南岔口路碑(t15 SIGNS [64,90,4,2])同格相挤, 搬迁 x64→66
   (世界 480 档 (224,250) → (226,250)), 过既有南瓜守卫为准 */
  {x: 66, z: 90}, {x: 66, z: 91}, {x: 68, z: 92},
], ['x'], ['z']);

function advPumpkinSpots() {/* 点位清单(单测直触): xz 常量 + advHeightAt 派生种植面
   ——零世界读保持(清单不随玩家改动漂移); i=桶键(稳定下标, 世界档只存它) */
  return ADV_PUMPKIN_SPOTS_XZ.map((s, i) =>
    ({i, x: s.x, y: ADV_GROUND + advHeightAt(s.x, s.z) + 1, z: s.z}));
}

function advPumpkinSpotOpen(x, y, z, read) {/* 拒绝式预检(纯函数, read 注入测试直驱):
   位上空气 + 底下有支撑——浮空南瓜不成立; 树干/玩家建筑占位天然让位 */
  return read(x, y, z) === 0 && read(x, y - 1, z) !== 0;
}

function advCarveOk(id) {/* 雕刻判据(mob-crafting D3 纯段, 单测直触): 目标=B_PUMPKIN
   才可雕(剪刀右键目标分派的方块半边; 羊归 advMelee.aim 实体半边) */
  return id === B_PUMPKIN;
}

/* ============================================================
   铁傀儡召唤 (mob-crafting-design D4) — 结构判据纯函数
   ------------------------------------------------------------
   正放直立 T(拍板①形态=结构召唤): 头=雕刻南瓜, 身体竖柱双铁块,
   手臂两轴向任一双铁块; 另一轴向臂候选位+选定轴向臂上方共四格
   必须空气(差异 B4 照搬: 草丛/水占位即阻断, 玩家自查)。
   返回 null=不成立 / {axis:'x'|'z'}=成立带轴向(壳层选臂外 spawn 侧)。
   横放/倒放不识别(差异 B); 触发=雕刻南瓜最后就位(advMarkEdit 挂钩,
   放置/雕刻两条路汇此缝), 重放不经此缝(老档重进不重复召唤)。
   ============================================================ */
const ADV_GOLEM_MAX = 3; /* 傀儡上限(提案 P2): 满员结构照常成立但不召唤 */

function advGolemSiteOk(x, y, z, read) {/* 召唤结构判据(纯函数, read 注入测试直驱):
   身体(x,y−1,z)+(x,y−2,z)双铁块 + 手臂(x±1 或 z±1, y−1)双铁块 + 四空气位 */
  if (read(x, y, z) !== B_CARVED_PUMPKIN) return null; /* 头=雕刻南瓜(本体) */
  if (read(x, y - 1, z) !== B_IRON_BLOCK || read(x, y - 2, z) !== B_IRON_BLOCK) return null;
  const okX = read(x - 1, y - 1, z) === B_IRON_BLOCK && read(x + 1, y - 1, z) === B_IRON_BLOCK &&
    read(x, y - 1, z - 1) === 0 && read(x, y - 1, z + 1) === 0 &&
    read(x - 1, y, z) === 0 && read(x + 1, y, z) === 0; /* x 轴向: 臂+另一轴臂位空+肩上位空 */
  const okZ = read(x, y - 1, z - 1) === B_IRON_BLOCK && read(x, y - 1, z + 1) === B_IRON_BLOCK &&
    read(x - 1, y - 1, z) === 0 && read(x + 1, y - 1, z) === 0 &&
    read(x, y, z - 1) === 0 && read(x, y, z + 1) === 0; /* z 轴向: 同构换轴 */
  if (okX) return {axis: 'x'};
  if (okZ) return {axis: 'z'};
  return null;
}

/* ============================================================
   铁傀儡 AI (mob-crafting-design D5) — 决策纯函数段
   ------------------------------------------------------------
   三态机(巡逻/索敌/归位): 决策在此(advHerdStep/advAmbleStep 先例),
   位移与攻击结算归壳 advGolemTick(Mobs.move/steer 意图 API——友军
   不进 advMobAI 战斗轨)。索敌=锁定至死(正典单一目标口径): 锁回写
   gm.__golemTarget 由壳持有, 目标死亡/出 R_LOSE 即丢锁回落归位。
   击飞不搬(拍板④): 壳层攻击结算击退参数恒 0。
   ============================================================ */
const ADV_GOLEM_R_SIGHT = 12; /* 索敌视野(格): 锚点巡逻半径同宽, 守护即守锚点圈 */
const ADV_GOLEM_R_LOSE = 16; /* 丢锁半径: 追击出此圈即放弃(不离锚太远, 拍板⑤) */
const ADV_GOLEM_R_PATROL = 12; /* 巡逻半径(锚点缓步圈内; 超出=归位走回) */
const ADV_GOLEM_R_PATROL_SOFT = 10; /* 巡逻软圈(用户票: 圈沿前后反复抖动): 巡逻在走
    且朝向圈外、越此圈即弧巡缓转向家(每帧 ω·dt, 越近硬圈转越急)——先于硬圈 12
    拐弯, 巡逻永不触达 return 边界; 硬圈归位只留给追击释放/超界放置等非巡逻来路 */
const ADV_GOLEM_ARC_W = 3; /* 弧巡转向基速(rad/s, 随深度 ×0.5~×1.5): 转弯半径
    ≈ speed/ω ≈ 0.7~1.3 格, 观感=沿领地边缘遛弯。一报用「立即折向家」是 180°
    单帧掉头, 拉锯抖动仍在(二报)——掉头必须改连续弧线 */
const ADV_GOLEM_ARC_MAX_OFF = 1.92; /* 圈沿重掷朝向离家最大偏角(110°): 外向重掷+
    缓转来不及拐 = 重越硬圈触发归位(圈沿模式抖振)——圈沿重掷一律拉回向内半平面 */
const ADV_GOLEM_ARC_IN_DOT = 0.15; /* 弧巡停转阈(·dh): 朝向与家向夹 ≤arccos(0.15)≈
    81°(切向再向内 ~9°)即停转沿弦走回——停在天量切向(dot≈0)会 1 帧蹭转 30 帧直走,
    等效转速 ω/30, 贴圈螺旋外漂仍会重越硬圈(探针实测归位触发 71 次) */
const ADV_GOLEM_HEAL = 28; /* 修理一锭回血(正典「1 锭=一档裂纹」: ceil(110/4)) */
const ADV_GOLEM_BIRTH_T = 0.9; /* 召唤诞生动画时长(秒): 缩放 0.25→1 拼装爬升,
    落地时金圈+叮一声——「铁块塔散开拼出傀儡」的激动态(用户票: 召唤要有过程) */

function advGolemEnemy(m) {/* 敌怪谓词(纯函数): 存活非傀儡非 passive 牧场四怪——
   苦力怕在内(P1 拍板: 夜怪主力是苦力怕, 守护怪无视头号威胁读不出守护) */
  return !m.dead && !m.gone && !m.__golem && !(m.cfg && m.cfg.passive);
}

function advGolemStep(gm, env) {/* 三态机决策(纯函数): env={dt, rnd, candidates:[{m,d}]}
   (候选敌怪由壳收集——决策零世界扫描); 返回 {mode, ux, uz, move, speedMult,
   attack, target, amb}: ux/uz=单位方向向量(壳施加 move/steer), amb=游荡节拍
   回写(__golemAmb* 私有字段, 不落盘——游荡位置存档口径与牧场一致) */
  let t = gm.__golemTarget;
  if (t && (t.dead || t.gone || !advGolemEnemy(t))) t = null; /* 目标已死/已回收 */
  if (t) {
    const dx = t.pos.x - gm.pos.x; const dz = t.pos.z - gm.pos.z;
    if (Math.hypot(dx, dz) > ADV_GOLEM_R_LOSE) t = null; /* 追出丢锁圈 */
  }
  if (!t) {/* 无锁: 视野内最近敌怪锁定(单一目标, 正典口径) */
    let best = null; let bd = ADV_GOLEM_R_SIGHT;
    for (const c of env.candidates) {
      if (c.d < bd) {
        bd = c.d; best = c.m; /* 最近者锁定 */
      }
    }
    t = best;
  }
  gm.__golemTarget = t;
  if (t) {
    const dx = t.pos.x - gm.pos.x; const dz = t.pos.z - gm.pos.z;
    const d = Math.hypot(dx, dz) || 1e-9;
    return {mode: 'chase', ux: dx / d, uz: dz / d,
      move: d > gm.cfg.range, /* 射程内停步站桩(攻击门在壳) */
      attack: d <= gm.cfg.range + 0.4 && gm.attackCd <= 0, target: t};
  }
  const hx = gm.__golemHome.x + 0.5 - gm.pos.x; const hz = gm.__golemHome.z + 0.5 - gm.pos.z;
  const dh = Math.hypot(hx, hz) || 1e-9;
  if (dh > ADV_GOLEM_R_PATROL) {/* 归位: 走回锚点(慢步, 收队同款节拍)。amb 向家
      续拍(朝向=家向照走)——交回巡逻时朝向天然向内, 不给弧巡留外向旧账 */
    return {mode: 'return', ux: hx / dh, uz: hz / dh, move: true, speedMult: 0.6,
      amb: {t: gm.__golemAmbT || 0, dir: Math.atan2(hx, hz), walk: true}};
  }
  const reroll = (gm.__golemAmbT || 0) - env.dt <= 0; /* 本帧节拍重掷(advAmbleStep
      的 nt=t−dt≤0 同判): 圈沿约束只该落在重掷帧的新朝向上 */
  const amb = advAmbleStep(gm.__golemAmbT || 0, gm.__golemAmbDir || 0,
      !!gm.__golemAmbWalk, env.dt, env.rnd); /* 巡逻: 锚点圈内缓步游走(牧场同款节拍) */
  let dir = amb.dir;
  /* 软圈弧巡(用户票二报: 一报的立即折向=180° 单帧掉头, 圈沿拉锯抖动仍在):
     ① 圈沿重掷约束——新朝向拉回「离家 ≤110°」(外向重掷+缓转来不及拐=重越硬圈);
     ② 连续弧转——在走、越软圈且朝向未足够向内(朝向·家向 < 0.15·dh, 即切向
        再向内 ~9° 之前)每帧朝家向缓转 ω·dt(越近硬圈越急), 转够即沿弦自然走回。
     **弧向逐帧写回 amb.dir**(壳回写 __golemAmbDir)——下一帧在已转方向上续转,
     不写回=每帧都从冻结的旧外向起步, 等于没转 */
  if (dh > ADV_GOLEM_R_PATROL_SOFT) {
    const home = Math.atan2(hx, hz);
    if (reroll && amb.walk) {
      let off = home - dir;
      off = Math.atan2(Math.sin(off), Math.cos(off)); /* 卷绕到 (-π, π] */
      if (Math.abs(off) > ADV_GOLEM_ARC_MAX_OFF) {
        dir = home + Math.sign(off) * ADV_GOLEM_ARC_MAX_OFF;
      }
    }
    if (amb.walk && Math.sin(dir) * hx + Math.cos(dir) * hz <
        ADV_GOLEM_ARC_IN_DOT * dh) {
      const depth = Math.min(1, (dh - ADV_GOLEM_R_PATROL_SOFT) /
          (ADV_GOLEM_R_PATROL - ADV_GOLEM_R_PATROL_SOFT));
      const omega = ADV_GOLEM_ARC_W * (0.5 + depth);
      let diff = home - dir;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff)); /* 卷绕到 (-π, π] */
      dir += Math.sign(diff) * Math.min(Math.abs(diff), omega * env.dt);
    }
  }
  return {mode: 'patrol', ux: Math.sin(dir), uz: Math.cos(dir),
    move: amb.walk, amb: {t: amb.t, dir, walk: amb.walk}};
}

function advGolemsNorm(v) {/* golems 桶归一(D6, 拍板 P3 存活跨档): {图键: [{x, z, hp}]}
   只收整数格坐标与 (0, golem maxHp] 血量条目(修理投资跨档不丢), 异形整条丢弃,
   坏桶置空——livestock 归一先例同构。
   键白名单三级回退: ADV_SCENE_KEYS(壳, 经典脚本共享词法) → ADV_MAPS/ADV_DIMS
   注册表派生(同真键集, Node require 域可见) → 空。**键集不可见时若退成空集,
   归一返 {} 会把整桶真数据刷没**(壳侧 advGolemsLoad 补键循环只补空数组不救
   数据)——注册表回退保证两种装载域(browser/Node 测试)都拿得到真键集 */
  const maxHp = (typeof MOB_TYPES !== 'undefined' && MOB_TYPES.golem) ? MOB_TYPES.golem.hp : 110;
  const keys = (typeof ADV_SCENE_KEYS !== 'undefined') ? ADV_SCENE_KEYS :
    [].concat(typeof ADV_MAPS !== 'undefined' ? ADV_MAPS.map((r) => r.id) : [],
      typeof ADV_DIMS !== 'undefined' ? ADV_DIMS.map((r) => r.id) : []);
  const out = {};
  for (const k of keys) out[k] = [];
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const k of keys) {
    const arr = v[k];
    if (!Array.isArray(arr)) continue;
    out[k] = arr.filter((g) => g && typeof g === 'object' &&
      Number.isInteger(g.x) && Number.isInteger(g.z) &&
      Number.isInteger(g.hp) && g.hp > 0 && g.hp <= maxHp);
  }
  return out;
}

function advPlantPumpkins() {/* 建场播撒(确定性建场件): 只种空气位——挂在树后,
   树干/松占位天然让位; 草丛/花田的顶上无物判据在本函数之后播撒, 也让位南瓜;
   不记 edits(建场件同牧场散布口径)——玩家挖走/覆盖由 journal 重放兜底,
   采集经壳 mined sink 记 pumpkinRegen, 次游戏日 advPumpkinRegenTick 回填 */
  for (const s of advPumpkinSpots()) {
    if (advPumpkinSpotOpen(s.x, s.y, s.z, getBlock)) setBlockRaw(s.x, s.y, s.z, B_PUMPKIN);
  }
}

/* ============================================================
   方块级联记账政策(设计稿 D4/D5/P6) — 级联清单 → edits 账本的编排
   ------------------------------------------------------------
   存档红线件: editBlock 返回的级联清单逐块入账, 顺序即契约——
   · 移动项(r.to, 落沙 D7)两格记账: 先原格 0 后落格 id(漏格/错序重进即错位);
   · 移除项: 记 0 + 树苗撤计时表 + fell 旗标(整树倒话术依据) + 默认表掉落
     (不传工具=砸倒不是剪, 零惩罚) + quest 旗标(蓄力链视同亲手挖; TNT 链
     传 false——「TNT 掀掉的不算」既有口径)。
   编辑/撤表/掉落/任务动作全经 sink 注入({mark, sapling, drop, questMine, mined}),
   观感(fell 话术/Fx)留壳回调; 返回 {felled} 供壳决定是否喊话。
   确定性重放红线: 同一 removed 清单+同一 sink 必产生同一动作序(测试锁)。 */
function advCascadeLedger(removed, quest, sink) {
  let felled = false;
  for (const r of removed) {
    if (r.to) {/* 移动(落沙, D7): 方块存活——不掉落不进任务, 记账两格(漏一格重进错位) */
      sink.mark(r.x, r.y, r.z, 0);
      sink.mark(r.to.x, r.to.y, r.to.z, r.id);
      continue;
    }
    sink.mark(r.x, r.y, r.z, 0);
    if (r.id === B_SAPLING) sink.sapling(r.x, r.y, r.z);
    if (BLOCKS[r.id] && BLOCKS[r.id].crop && sink.crop) sink.crop(r.x, r.y, r.z); /* 麦苗脱落撤生长计时(farm-and-recipe D3) */
    if (BLOCKS[r.id] && BLOCKS[r.id].fell) felled = true;
    if (sink.mined) sink.mined(r.id, r.x, r.y, r.z); /* 生态恢复: 矿位开采记账(TNT/挖掘两路同经此处) */
    for (const d of rollBlockDrop(BLOCKS[r.id], null, null)) sink.drop(d.id, d.n, r.x + 0.5, r.y + 0.8, r.z + 0.5);
    if (quest) sink.questMine(r.id, r.x, r.y, r.z);
  }
  return {felled};
}

/* ============================================================
   站点解锁·炉存档防错·TNT 政策 (T13/F1, 设计稿 D8/D4) — 常量与纯函数段
   (烧炼单步 smeltStep/退炉 furnaceRefund/节拍 SMELT_T 已迁 craft-core
   与烧炼表同居; ADV_SMELT_TTS_T 是探险话术政策, 留守此地)
   ============================================================ */
const ADV_STATION_R = 4; /* 站点解锁半径(拍板④: 走近 4 格; 水平距离口径与巢穴 AI 一致) */
const ADV_TNT_FUSE = 1.5; /* TNT 引信秒数(旧 TNT 模式 1.0 → 儿童留足走开时间) */
const ADV_TNT_R = 3.5; /* 爆炸破坏半径(旧 TNT 模式 radius 先例口径) */
const ADV_TNT_HURT_R = 4.5; /* 波及怪物半径(旧 TNT 模式 hurtR 先例口径) */
const ADV_TNT_DMG_HI = 30; /* 爆心伤害(僵尸 30 一击清场——挖矿神器兼防身) */
const ADV_TNT_DMG_LO = 12; /* 波及边缘伤害(与半径内线性衰减) */
const ADV_TNT_DROP_P = 0.7; /* 爆炸掉落率(D4: MC 30% → 儿童加倍 70%, 附录 B) */
const ADV_SMELT_TTS_T = 3; /* 烧炼完成播报节流秒数(受击语音同款节拍) */

/* 站点解锁判定: stations 为缓存值集合({x,z,id}), 玩家水平距离 ≤r 且 id 匹配
   (wantId 省略=任意站点)即命中——缓存即判据, 不碰世界数据;
   losOk(st) 可选视线缝(隔墙修复 2026-10-28): 距离命中后逐站点再问一眼,
   返回 false 视作不命中继续找下一个(缺省不传=纯距离, 既有口径零变化) */
function advNearStation(stations, px, pz, r, wantId, losOk) {
  for (const st of stations) {
    if (wantId != null && st.id !== wantId) continue;
    if (Math.hypot(st.x + 0.5 - px, st.z + 0.5 - pz) <= r) {
      if (!losOk || losOk(st)) return true;
    }
  }
  return false;
}

/* 视线阻断判定(隔墙修复 2026-10-28): 站点方块中心(a*)到人眼(b*)的体素段
   等步采样, 任一中间格 opaque 即隔墙不可用——两端点格(站点自身/人眼所在格)
   跳过(站点实心不挡自己); 步长 0.25 格(4 格半径至多 ~20 采样, 每帧仅对
   距离命中的站点才调, 可忽略)。read(x,y,z)→方块 id, opaque(id)→实心墙判定
   (壳传 voxel isOpaque: 玻璃板/开门不挡——「看得见即可用」, 与光照挡光
   判据同源; 关门挡)。返回 true=中间有墙 */
function advLosBlocked(read, opaque, ax, ay, az, bx, by, bz) {
  const axc = Math.floor(ax); const ayc = Math.floor(ay); const azc = Math.floor(az);
  const bxc = Math.floor(bx); const byc = Math.floor(by); const bzc = Math.floor(bz);
  const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay, bz - az) / 0.25));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = Math.floor(ax + (bx - ax) * t);
    const y = Math.floor(ay + (by - ay) * t);
    const z = Math.floor(az + (bz - az) * t);
    if ((x === axc && y === ayc && z === azc) ||
        (x === bxc && y === byc && z === bzc)) continue; /* 两端点格不算墙 */
    if (opaque(read(x, y, z))) return true;
  }
  return false;
}

/* F1 炉状态形状校验(拍板①: 每炉独立+持久化): 世界档 decode 侧逐条防错,
   非法整条拒收(不炸模式, 材料随损坏档损失——mkSaveSlot 损坏回落先例)。
   槽形状 {id,n}(id 在 ITEMS 注册且 n≥1) · heat ≥0 · prog ∈[0, SMELT_T] */
function advFurnaceValid(s) {
  if (!s || typeof s !== 'object') return false;
  const slot = (v) => v === null || (typeof v === 'object' && v !== null &&
      !!ITEMS[v.id] && Number.isFinite(v.n) && v.n >= 1);
  if (!slot(s.input) || !slot(s.fuel) || !slot(s.out)) return false;
  return Number.isFinite(s.heat) && s.heat >= 0 &&
      Number.isFinite(s.prog) && s.prog >= 0 && s.prog <= SMELT_T;
}

/* F1 空炉条目清扫(encode 侧): 三槽全空且无余热的炉不进存档(长期游玩防膨胀);
   返回 [posKey, state] entries 数组(世界档 furnaces 字段的存档形状) */
function advFurnaceClean(map) {
  const out = [];
  for (const [k, s] of map) {
    if (s.input || s.fuel || s.out || s.heat > 0) out.push([k, s]);
  }
  return out;
}

/* ---------- 篝火刻账纯函数双件 (篝火 T-C1, campfire-spec §4/§3.8, ADR 0018) ----------
   台账条目形状 {x,y,z,left}(树苗 advSaplings 同款, 坐标在册供燃尽收尾回调);
   步进只管整刻账(spec §4 拍板案: 20tps 累积器量化在 campfire-kit 侧, 这里见到
   的 ticks 已是整数), 清扫只管存档形状([[posKey,{left}]], T-C5 档键同形)。 */

/* 燃尽步进(纯函数): 全员 −ticks 整刻递减; left ≤ ticks 的条目本步内燃尽——
   账面记 left−ticks+1(最后一刻算它自己的, 大步超杀透支照记为负), 出清单并
   从台账删条。调用方逐条做燃尽收尾(坐标在册), 删条后零重复回调。 */
function advCampfiresStep(map, ticks) {
  const due = [];
  for (const [k, e] of map) {
    if (e.left > ticks) {
      e.left -= ticks; /* 未到期: 整步 −ticks 留队(多条互不串) */
      continue;
    }
    e.left -= ticks - 1; /* 到期: 含燃尽那一刻的账面(一步跨多刻也只出一条) */
    due.push(e);
    map.delete(k);
  }
  return due;
}

/* 档账清扫(纯函数, encode 侧): 刻数 ≤0 的燃尽残账不进档(存档防膨胀);
   条目=[posKey,{left}] 二元组只挑 left——坐标可由 posKey 还原, 不双写。 */
function advCampfiresClean(map) {
  const out = [];
  for (const [k, e] of map) {
    if (e.left > 0) out.push([k, {left: e.left}]);
  }
  return out;
}

/* ---------- 篝火 T-C5: 档键解码与重放对账 (campfire-spec §3.8/§6 红线 7) ----------
   decode: [[posKey,{left}]] → Map(posKey→{x,y,z,left})(mode 一行灌装, furnaces
   decode 先例同族); 非法条目整条拒收不抛(advFurnaceValid「非法整条拒收」口径)。
   reconcile: 纯查询三清单——lit=当前场景燃烧态 posKey 集(edits 全量权威),
   sceneOf(posKey)→是否属于当前场景(布尔, mode 层闭包); 跨图键不入三清单
   (跨图同烧保留, §3.8)。 */

/* 档键解码(纯函数, slot decode 灌装缝): 存档 campfires 数组 → 台账形状 Map
   (posKey→{x,y,z,left})。逐条独立校验: 键(可带场景前缀——'n|' 图前缀族,
   encode 按台账键原样出档, 最后一个竖线之后是坐标段)剥前缀后恰三段整数且
   在世界内(WORLD_W/H/D 经全局名调用期解析), 值对象 left 恒正整数(encode
   清扫永不产 ≤0, 进档即坏)。坏条整条拒收不抛(混合批合法零夹带);
   旧档缺键(undefined)/空档 → 空 Map 零迁移。 */
function advCampfiresDecode(list) {
  const out = new Map();
  if (!Array.isArray(list)) return out;
  for (const e of list) {
    if (!Array.isArray(e) || e.length !== 2) continue;
    const k = e[0];
    const v = e[1];
    if (typeof k !== 'string' || !v || typeof v !== 'object') continue;
    const body = k.slice(k.lastIndexOf('|') + 1); /* 剥场景前缀(裸键无竖线原样) */
    const parts = body.split(',');
    if (parts.length !== 3) continue;
    const x = +parts[0];
    const y = +parts[1];
    const z = +parts[2];
    if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) continue;
    if (x < 0 || x >= WORLD_W || y < 0 || y >= WORLD_H || z < 0 || z >= WORLD_D) continue;
    if (!Number.isInteger(v.left) || v.left < 1) continue;
    out.set(k, {x, y, z, left: v.left});
  }
  return out;
}

/* 重放对账(纯查询, 对账落点灌装缝): 台账 × 当前场景燃烧态集 → 三清单。
   keep=在账在世(刻数原样) · drop=在账无世(僵账核销) · plant=在世无账
   (缺账补满——孩子不亏, [[posKey,条目]] 对偶形可直灌, 满时长=CAMPFIRE.ticks
   经全局名调用期解析, 无参数块域回落 6000=spec §3.9 初值)。台账零改动
   (灌装归消费方); 跨图键(sceneOf=false)不入三清单, 他图条目留档跨图同烧。
   键形口径: 台账键可带场景前缀('n|' 图前缀族), lit 集的键形由消费方定——
   比较按键体(最后一个竖线之后的坐标段, 与 decode 剥前缀同规约)对齐, plant
   键=lit 给出的键原样(键形权威在消费方: 探险灌前缀键形与台账同源)。 */
function advCampfiresReconcile(map, opts) {
  const o = opts || {};
  const lit = (o.lit instanceof Set) ? o.lit : new Set();
  const sceneOf = (typeof o.sceneOf === 'function') ? o.sceneOf : () => true;
  const full = (typeof CAMPFIRE !== 'undefined' && CAMPFIRE && CAMPFIRE.ticks > 0) ?
    CAMPFIRE.ticks : 6000;
  const bodyOf = (k) => k.slice(k.lastIndexOf('|') + 1); /* 剥场景前缀(裸键原样) */
  const keep = [];
  const drop = [];
  const plant = [];
  for (const [k] of map) {
    if (!sceneOf(k)) continue; /* 跨图键: 不核销不补种(跨图同烧保留) */
    if (lit.has(bodyOf(k)) || lit.has(k)) keep.push(k);
    else drop.push(k);
  }
  for (const k of lit) {
    if (map.has(k) || map.has(bodyOf(k)) || !sceneOf(k)) continue;
    const p = bodyOf(k).split(',');
    const x = +p[0];
    const y = +p[1];
    const z = +p[2];
    if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) continue;
    plant.push([k, {x, y, z, left: full}]);
  }
  return {plant, drop, keep};
}

/* ---------- 篝火浇熄几何/重燃话术 (篝火票据 T-C3, campfire-spec §3.4 两态互换) ---------- */

/* 浇熄几何(纯函数): 十字面四水平邻 + 正上共五格见水(B_WATER)=熄——正下不熄
   (火在实体块顶, 底面不沾水), 斜角不熄(十字面+顶, 非 3×3), 岩浆不熄(浇熄只
   认水)。read 是 (x,y,z)→方块 id 注入缝(campfire-kit tick 每刻传世界读缝,
   纯测传假 read; 缝缺席返 false 零炸); B_WATER 经全局名调用期解析。
   边界注(T-C3 评审 SPEC-3): 本判据按 id(===B_WATER)与流体引擎旗标判据
   (fluid-core mkPolicy 的 kindOf==='water')在现结构下等价——本项目水=单 id
   B_WATER, 源/流动同 id 仅水位分档; 若未来新增第二种水族方块(药水染色水/
   沼泽水等), id 比较将漏判, 须改走 fluid 旗标判据(政策上收 mkPolicy 派生面)。 */
function advCampfireQuenchHit(x, y, z, read) {
  if (typeof read !== 'function') return false;
  return read(x + 1, y, z) === B_WATER || read(x - 1, y, z) === B_WATER ||
      read(x, y, z + 1) === B_WATER || read(x, y, z - 1) === B_WATER ||
      read(x, y + 1, z) === B_WATER;
}

/* 重燃话术常量(空手点击熄灭态篝火的手把手引导): name=熄灭态方块名(getter
   调用期解析——引用不誊写; Node require 域无 id 常量全局名, typeof 守卫后按
   campfire 身份旗标回落扫行, 单源不变); desc 逐字定稿(⭐R2-3 不剧透红线,
   禁改写); tts=desc 同一句话零第二文案源。 */
const ADV_CAMPFIRE_RELIGHT_DESC = '点一下，就能再点着的火堆';
const advCampfireRelightHint = {
  get name() {
    if (typeof B_CAMPFIRE_OUT !== 'undefined') return BLOCKS[B_CAMPFIRE_OUT].name;
    for (const k of Object.keys(BLOCKS)) {/* 回落: 熄灭态行=campfire 旗标 'out'(全表唯一) */
      const b = BLOCKS[k];
      if (b && b.campfire === 'out') return b.name;
    }
    return '';
  },
  desc: ADV_CAMPFIRE_RELIGHT_DESC,
  tts: ADV_CAMPFIRE_RELIGHT_DESC,
};

/* ---------- 篝火烫伤纯函数双件 (篝火票据 T-C4, campfire-spec §3.6/§4, ADR 0019) ----------
   支撑格采样判据与节拍累计(20tps 计划刻→秒换算, campfire-kit CF_STEP_S 同款
   口径): 引擎计息器(voxel.js)与模式层怪物结算(adventure.js)共用同一判据语义
   ——判据单源=config campfire 身份旗标(spec §6-6 只读旗标), 零第二份 id 清单。 */

/* 燃烧态判据(纯函数): id 查方块表 campfire 旗标==='lit' 才是烫面。不烫面
   (ADR 0019 例外边界): 熄灭态(旗标 'out')/空气(燃尽后方块消失=无采样)/
   普通方块/未知 id(防御式, 表驱动)一律 false; BLOCKS 经全局名调用期解析。 */
function advCampfireBurnHit(id) {
  const b = BLOCKS[id];
  return !!(b && b.campfire === 'lit');
}

/* 节拍累计(纯函数): acc+=dt 进账, 每满 beatTicks(刻, 20tps 游戏钟=1s)出 1 拍,
   亚拍余量回累积器(不丢账); 大 dt 跨多拍同步追平(掉帧不丢拍), 零 dt 零拍。
   返回 {acc, fires}: acc=新余量, fires=本步拍数(调用方逐拍结算)。 */
function advCampfireBurnStep(acc, dt, beatTicks) {
  const beatS = beatTicks / 20;
  let a = acc + dt;
  let fires = 0;
  while (a >= beatS) {
    a -= beatS;
    fires++;
  }
  return {acc: a, fires};
}

/* TNT 爆炸掉落掷骰(D4): 方块先掷 70% 门槛, 中签才走 rollBlockDrop(保底+
   概率条目原样掷, 不传工具=默认表)。rand 可注入; tnt 旗标守卫恒空手 —
   TNT 不经爆炸自掉(圈内 TNT 走链式点燃分支本就不进掷骰, 守卫与 drop
   字段解耦, 挖掘硬度修正 D3) */
function advTntRoll(id, rand) {
  rand = rand || Math.random;
  const def = BLOCKS[id];
  if (!def || def.tnt) return [];
  return rand() < ADV_TNT_DROP_P ? rollBlockDrop(def, rand) : [];
}

/* TNT 波及伤害: 爆心 HI → 波及边缘 LO 线性衰减(水平距离, 越界钳制) */
function advTntDmg(d) {
  const t = Math.max(0, Math.min(1, d / ADV_TNT_HURT_R));
  return Math.round(ADV_TNT_DMG_HI - (ADV_TNT_DMG_HI - ADV_TNT_DMG_LO) * t);
}

/* ---------- TNT 短按/按住二分(D3, 挖掘硬度修正) — 纯步进 ----------
   mousedown 只记账不点燃: 松手 <窗口 = 点燃, 按住 ≥窗口 = 转蓄力挖走回收
   (hard 0)。触屏单击天然走「松手」分支。壳 advTntTapTick 持状态与面板守卫,
   步进在此: state 为 {x,y,z,held}|null, held 为当前是否按住(桌面鼠标/
   触屏 onHold), blocked 为面板期取消旗标, dt 为帧步。返回 {state, act} —
   act 为 null / {ignite:true,x,y,z}(松手短按, 块还在与否由壳验) /
   {mine:true}(按住转蓄力, 准星已移开则蓄力链自清)。 */
const ADV_TNT_TAP_T = 0.25; /* 短按窗口(秒) */
function advTntTapStep(state, held, blocked, dt) {
  if (!state) return {state: null, act: null};
  if (blocked) return {state: null, act: null}; /* 面板期取消不点燃 */
  const h2 = state.held + dt;
  if (!held) {/* 松手: 短按=点燃(块还在才点), 长按已转蓄力不在此 */
    if (h2 < ADV_TNT_TAP_T) return {state: null, act: {ignite: true, x: state.x, y: state.y, z: state.z}};
    return {state: null, act: null};
  }
  if (h2 >= ADV_TNT_TAP_T) return {state: null, act: {mine: true}}; /* 按住转蓄力 */
  return {state: {x: state.x, y: state.y, z: state.z, held: h2}, act: null};
}

/* TNT 爆炸半径遍历编排(纯政策段): 圈内逐格分派——圈内 TNT 链式点燃接力
   (旧模式 chainR 口径) · 可采集方块破坏(hard 缺失=空气/水/创造专属免疫)
   · 掀掉的树苗撤计时 · 70% 掷骰掉落(advTntRoll, rand 注入保可测)。
   read 为方块读 seam, 动作全经 sink({ignite, edit, sapling, drop}) 注入——
   edit 对应「触发格先记账+editBlock+级联记账」的整段(壳接线), 签名附带方块
   id(奖励箱家族破坏计划认主: 小箱按 id、大箱按四邻, D18), 爆炸观感
   (Fx.boom)与怪物波及(advTntWave)不在此。
   **两拍读扫**(重力 TNT, 2026-12 用户票): 先整圈读快照(ring, dx→dy→dz 序)
   再动手——引爆与破坏的判据全部取自爆炸前世界。旧单趟交错扫描里, 圈内
   TNT 的支撑若排在它前面被炸(浅层先于深层), 支撑塌掉它当场下沉, 扫到
   原格已是空气——「下沉逃过接力」成永不爆的哑块; 两拍后拍一先点燃全圈
   TNT, 拍二炸塌支撑引发的级联下沉由模式层引信随迁缝接住(advFusesFollow)。
   拍一零世界写不产账; 拍二破坏 edit 序与旧单趟逐字一致 = edits 账本序
   不变(确定性重放红线)。 */
function advExplodeCells(x, y, z, read, sink, rand) {
  const cx = x + 0.5; const cy = y + 0.5; const cz = z + 0.5;
  const r = Math.ceil(ADV_TNT_R);
  const ring = [];
  for (let dx = -r; dx <= r; dx++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dz = -r; dz <= r; dz++) {
        const bx = x + dx; const by = y + dy; const bz = z + dz;
        if (Math.hypot(bx + 0.5 - cx, by + 0.5 - cy, bz + 0.5 - cz) > ADV_TNT_R) continue;
        ring.push([bx, by, bz]);
      }
    }
  }
  /* 拍一: 圈内 TNT 全部接力点燃(不破坏, MC 爆前同判口径) */
  for (const c of ring) {
    if (read(c[0], c[1], c[2]) === B_TNT) sink.ignite(c[0], c[1], c[2]);
  }
  /* 拍二: 可采集格逐格破坏(序同旧单趟) */
  for (const c of ring) {
    const id = read(c[0], c[1], c[2]);
    /* 拍一已点燃(不破坏不重复点; 中途级联挪走的读新位照跳) */
    if (id === B_TNT) continue;
    const def = id ? BLOCKS[id] : null;
    if (!def || def.hard == null) continue; /* 空气/水/创造专属免疫(字段缺失判据) */
    sink.edit(c[0], c[1], c[2], id); /* id 附带透传(奖励箱家族计划认主, D18; 旧 sink 桩少参不炸) */
    if (id === B_SAPLING) sink.sapling(c[0], c[1], c[2]);
    if (def.crop && sink.crop) sink.crop(c[0], c[1], c[2]); /* 掀掉麦苗撤生长计时(farm-and-recipe D3) */
    for (const d of advTntRoll(id, rand)) sink.drop(d.id, d.n, c[0] + 0.5, c[1] + 0.8, c[2] + 0.5);
  }
}

/* TNT 波及怪物清单(纯函数): 水平距离 ≤HURT_R 且垂距 ≤3 的活怪逐只附线性衰减
   伤害与击退向量(爆心指向怪); 空间筛与算伤在此, Mobs.hit/击杀/逃窜观感归壳
   (快照进、决策出——mob 实体只读不改, 与 advMobDmg 同口径) */
function advTntWave(mobs, x, y, z) {
  const cx = x + 0.5; const cy = y + 0.5; const cz = z + 0.5;
  const out = [];
  for (const m of mobs) {
    if (m.dead || m.gone) continue;
    const dx = m.pos.x - cx; const dz = m.pos.z - cz;
    const dist = Math.hypot(dx, dz);
    if (dist > ADV_TNT_HURT_R || Math.abs(m.pos.y - cy) > 3) continue;
    out.push({m, dmg: advTntDmg(dist), kdx: dx, kdz: dz});
  }
  return out;
}

/* ============================================================
   任务链数据表 (T15, 设计稿 D11) — 谓词纯函数 + 计数键口径
   ============================================================ */
const ADV_QUEST_CHECK_T = 0.5; /* 谓词检查节流秒(update 内, 最坏延迟半秒无感) */
const ADV_QUEST_TITLE = '小小探险家'; /* 通关称号(D11 终章, 随 quest 存档) */

/* 挖掘→计数键映射: 石头/圆石都产圆石(步 7 口径「挖 8 圆石」)。只认玩家蓄力
   挖掘(advBreakBlock 挂点)——TNT 爆炸掀掉的不算, 任务链是亲手做的教学 */
const ADV_MINE_TALLY = {
  3: 'mine_cobble', 4: 'mine_cobble',
  [B_COAL_ORE]: 'mine_coal_ore', [B_IRON_ORE]: 'mine_iron_ore', [B_DIAMOND_ORE]: 'mine_diamond_ore',
  [(typeof B_CACTUS !== 'undefined') ? B_CACTUS : 0]: 'mine_cactus', /* 远征章(T8): 沙漠仙人掌收集步;
      T1 方块常量旧测试装载序可能没铺——typeof 守卫缺省 0(方块 id ≥1 永不命中, ADV_B 同哲学) */
};

/* 主线任务表(引导链 v2, 15 步+终章; 12 步版与插步依据见
   docs/story-quest-research.md): 每条 = 纯函数谓词 check + 语音引导 hint +
   图标 icon + 完成表扬 praise(夸努力不夸聪明口径); target 是进度分母,
   prog 算分子(复合步取各条件已得之和, 超量钳回)。counts 键七类(事件处只
   += 不判断): collect_<物品> 拾取件数 · craft_<物品> 合成件数 · mine_<矿>
   挖掉块数 · place_<方块> 放置次数 · open_<站点> 打开次数 · smelt_<物品>
   炉内烧成件数 · kill_mob 击杀只数。
   步序设计: 安家章(1~5 原木→木板→工作台→箱子→树苗, 5 原木=20 板恰好
   覆盖 工作台4+箱子8+木镐3+木棍2=17 板) → 挖矿章(6~10 工具两阶+燃料)
   → 冶炼章(11~13 铁链) → 冒险章(14 战斗教学, 15 钻石) → 终章(钻石剑)。 */
const ADV_QUESTS = [
  {id: 'q1_log', icon: '🪵', goal: '砍树收集 5 根原木', target: 5,
    hint: '去找一棵大树，按住挖树干，捡回 5 根原木哦！',
    praise: '原木收集齐啦！你一直在努力，真棒！',
    prog: (c) => Math.min(c.collect_log || 0, 5), check: (c) => (c.collect_log || 0) >= 5},
  {id: 'q2_planks', icon: '🟫', goal: '合成 4 块木板', target: 4,
    hint: '打开背包，用原木合成木板吧！',
    praise: '木板做好啦！你真会想办法！',
    prog: (c) => Math.min(c.craft_planks || 0, 4), check: (c) => (c.craft_planks || 0) >= 4},
  {id: 'q3_table', icon: '🛠️', goal: '合成并放下工作台', target: 2,
    hint: '先用木板合成工作台，再找块空地放下它！',
    praise: '工作台放好啦！能做的东西越来越多咯！',
    prog: (c) => Math.min(c.craft_craft_table || 0, 1) + Math.min(c.place_craft_table || 0, 1),
    check: (c) => (c.craft_craft_table || 0) >= 1 && (c.place_craft_table || 0) >= 1},
  {id: 'q4_chest', icon: '📦', goal: '合成、放下并打开箱子', target: 3,
    hint: '站到工作台旁边，用木板合成一个箱子，找块空地放下，再点一点把它打开！',
    praise: '箱子放好啦！你的宝贝有家咯，你安排得真好！',
    prog: (c) => Math.min(c.craft_chest || 0, 1) + Math.min(c.place_chest || 0, 1) +
        Math.min(c.open_chest || 0, 1),
    check: (c) => (c.craft_chest || 0) >= 1 && (c.place_chest || 0) >= 1 && (c.open_chest || 0) >= 1},
  {id: 'q5_sapling', icon: '🌱', goal: '种下 1 棵树苗', target: 1,
    hint: '打一打树叶，可能会掉下小树苗！把它种在泥土上，等它长成大树哦！',
    praise: '小树苗种好啦！你懂得爱护大自然，真棒！',
    prog: (c) => Math.min(c.place_sapling || 0, 1), check: (c) => (c.place_sapling || 0) >= 1},
  {id: 'q6_pick_wood', icon: '⛏️', goal: '合成木镐', target: 1,
    hint: '站到工作台旁边，合成一把木镐！',
    praise: '木镐做好啦！石头也难不倒你！',
    prog: (c) => Math.min(c.craft_pick_wood || 0, 1), check: (c) => (c.craft_pick_wood || 0) >= 1},
  {id: 'q7_cobble', icon: '🪨', goal: '挖 8 块圆石', target: 8,
    hint: '用木镐去挖石头，石头会掉成圆石哦！',
    praise: '圆石挖够啦！你挖得又稳又认真！',
    prog: (c) => Math.min(c.mine_cobble || 0, 8), check: (c) => (c.mine_cobble || 0) >= 8},
  {id: 'q8_pick_stone', icon: '⛏️', goal: '合成石镐', target: 1,
    hint: '回到工作台，用圆石合成更硬的石镐！',
    praise: '石镐做好啦！你在一步步变厉害！',
    prog: (c) => Math.min(c.craft_pick_stone || 0, 1), check: (c) => (c.craft_pick_stone || 0) >= 1},
  {id: 'q9_coal', icon: '⚫', goal: '挖 5 个煤矿', target: 5,
    hint: '矿坑和山洞里有黑亮的煤矿，去挖 5 个！',
    praise: '煤矿挖够啦！火把有燃料咯！',
    prog: (c) => Math.min(c.mine_coal_ore || 0, 5), check: (c) => (c.mine_coal_ore || 0) >= 5},
  {id: 'q10_torch', icon: '🔥', goal: '合成 4 支火把', target: 4,
    hint: '用煤和木棍合成火把，山洞里就不怕黑啦！',
    praise: '火把做好啦！你想得真周到！',
    prog: (c) => Math.min(c.craft_torch || 0, 4), check: (c) => (c.craft_torch || 0) >= 4},
  {id: 'q11_iron', icon: '🟠', goal: '挖 5 块铁矿', target: 5,
    hint: '铁矿藏在更深的地方，带上火把去挖 5 块！',
    praise: '铁矿挖够啦！你真勇敢！',
    prog: (c) => Math.min(c.mine_iron_ore || 0, 5), check: (c) => (c.mine_iron_ore || 0) >= 5},
  {id: 'q12_smelt', icon: '♨️', goal: '放下熔炉，烧出 3 块铁锭', target: 4,
    hint: '用圆石合成熔炉放下来，把铁矿烧成铁锭！',
    praise: '铁锭烧好啦！等一等就有收获，你真有耐心！',
    prog: (c) => Math.min(c.place_furnace || 0, 1) + Math.min(c.smelt_iron_ingot || 0, 3),
    check: (c) => (c.place_furnace || 0) >= 1 && (c.smelt_iron_ingot || 0) >= 3},
  {id: 'q13_pick_iron', icon: '⛏️', goal: '合成铁镐', target: 1,
    hint: '用铁锭合成铁镐，最硬的矿石也能挖啦！',
    praise: '铁镐做好啦！钻石就在不远处等你！',
    prog: (c) => Math.min(c.craft_pick_iron || 0, 1), check: (c) => (c.craft_pick_iron || 0) >= 1},
  {id: 'q14_fight', icon: '⚔️', goal: '打败 1 只怪物', target: 1,
    hint: '拿起工具，去怪物窝打败 1 只小怪物！害怕了就跑回家，一点都不丢人！',
    praise: '怪物被你打败啦！你真勇敢！',
    prog: (c) => Math.min(c.kill_mob || 0, 1), check: (c) => (c.kill_mob || 0) >= 1},
  {id: 'q15_diamond', icon: '💎', goal: '挖到 3 颗钻石', target: 3,
    hint: '去山洞最深处找亮晶晶的钻石，挖 3 颗！',
    praise: '钻石挖够啦！你坚持到了最后，真了不起！',
    prog: (c) => Math.min(c.mine_diamond_ore || 0, 3), check: (c) => (c.mine_diamond_ore || 0) >= 3},
  {id: 'finale', icon: '🗡️', goal: '合成钻石剑', target: 1, finale: true,
    hint: '用 2 颗钻石和 1 根木棍，合成属于你的钻石剑！',
    praise: '钻石剑做好啦！',
    prog: (c) => Math.min(c.craft_sword_diamond || 0, 1), check: (c) => (c.craft_sword_diamond || 0) >= 1},
  /* 远征章(T8, 冒险地图设计稿 §2.3 解锁链): 追加在终章之后——前 16 条序不变,
     老档 step 不回退(已通关档 step=16 顺位接棒远征章, 称号保留); 线性解锁链
     home→desert→snow→swamp, unlock 字段 = 该任务完成时开放的远征方向(目标图
     id, 〔世界边界·T9〕home 门阵退役后「开放」= 解开对应边缘屏障, 不再点亮
     广场门体), 壳层置 ADV_UNLOCK_KEYS[unlock] 键(键名权威在 adventure-maps-core, T4)。
     counts 新增四类(事件处仍只 += 不判断): visit_<图> 到达记账(站桩切图时) ·
     chest_<结构> 结构宝箱开箱(建场件坐标判定, 玩家自放箱不算) ·
     throw_<物品> 投掷件数 · kill_<怪种> 按怪种击杀(与 kill_mob 并行记账) */
  {id: 'q16_plaza', icon: '🏛️', goal: '去东边的广场看一看', target: 1, unlock: 'desert',
    hint: '小屋东边有一座石头广场，沿着小径走过去看一看吧！',
    praise: '找到广场啦！你观察得真仔细！',
    prog: (c) => Math.min(c.visit_plaza || 0, 1), check: (c) => (c.visit_plaza || 0) >= 1},
  {id: 'q17_desert', icon: '🏜️', goal: '走进黄沙沙漠', target: 1,
    hint: '南边的路打开啦！朝南边大沙丘一直走，沙子就会让开，送你去黄沙沙漠咯！',
    praise: '到黄沙沙漠啦！你真勇敢！',
    prog: (c) => Math.min(c.visit_desert || 0, 1), check: (c) => (c.visit_desert || 0) >= 1},
  {id: 'q18_cactus', icon: '🌵', goal: '挖 3 根仙人掌', target: 3,
    hint: '沙漠里有绿绿的仙人掌，挖 3 根带回家吧！',
    praise: '仙人掌挖到啦！你收获满满！',
    prog: (c) => Math.min(c.mine_cactus || 0, 3), check: (c) => (c.mine_cactus || 0) >= 3},
  {id: 'q19_temple', icon: '📦', goal: '打开沙漠神殿的宝箱', target: 1, unlock: 'snow',
    hint: '找到大金字塔，踩一踩地上颜色不一样的地板，下面藏着宝箱哦！',
    praise: '神殿宝箱打开啦！你像小侦探一样厉害！',
    prog: (c) => Math.min(c.chest_temple || 0, 1), check: (c) => (c.chest_temple || 0) >= 1},
  {id: 'q20_snow', icon: '🌨️', goal: '走进白雪雪原', target: 1,
    hint: '北边的路打开啦！朝北边大雪山一直走，雪就会让开，送你去白雪雪原咯！',
    praise: '到白雪雪原啦！雪白的世界真漂亮！',
    prog: (c) => Math.min(c.visit_snow || 0, 1), check: (c) => (c.visit_snow || 0) >= 1},
  {id: 'q21_snowball', icon: '❄️', goal: '扔 5 个雪球', target: 5,
    hint: '挖雪块能拿到雪球，拿着雪球点「扔雪球」键，扔出去吧！',
    praise: '雪球扔得又远又好！你玩得真开心！',
    prog: (c) => Math.min(c.throw_snowball || 0, 5), check: (c) => (c.throw_snowball || 0) >= 5},
  {id: 'q22_igloo', icon: '📦', goal: '打开雪屋里的宝箱', target: 1, unlock: 'swamp',
    hint: '找到圆圆的雪屋，屋里的雪面下藏着宝箱哦！',
    praise: '雪屋宝箱打开啦！你找得真仔细！',
    prog: (c) => Math.min(c.chest_igloo || 0, 1), check: (c) => (c.chest_igloo || 0) >= 1},
  {id: 'q23_swamp', icon: '🌿', goal: '走进青苔沼泽', target: 1,
    hint: '西边的路打开啦！朝西边浓雾一直走，雾就会散开，送你去青苔沼泽咯！',
    praise: '到青苔沼泽啦！你的胆子越来越大啦！',
    prog: (c) => Math.min(c.visit_swamp || 0, 1), check: (c) => (c.visit_swamp || 0) >= 1},
  {id: 'q24_bogged', icon: '⚔️', goal: '打跑 2 只小沼骸', target: 2,
    hint: '沼泽里住着小沼骸，拿起工具打跑 2 只！打不过就先跑回家，一点也不丢人！',
    praise: '小沼骸被你打跑啦！你越来越勇敢！',
    prog: (c) => Math.min(c.kill_bogged || 0, 2), check: (c) => (c.kill_bogged || 0) >= 2},
  {id: 'q25_witch_chest', icon: '📦', goal: '打开女巫小屋的宝箱', target: 1,
    hint: '高高的木头小屋里住着女巫，小心一点，打开屋里的宝箱吧！',
    praise: '女巫的宝箱打开啦！你是真正的大探险家！',
    prog: (c) => Math.min(c.chest_witch || 0, 1), check: (c) => (c.chest_witch || 0) >= 1},
  {id: 'q26_den_chest', icon: '🕳️', goal: '打碎怪物巢穴深处的宝箱', target: 1,
    hint: '西边的黑石丘藏着怪物的巢穴，钻进最深处，敲碎小宝箱吧！',
    praise: '巢穴宝箱敲碎啦！黑暗深处也难不倒你！',
    prog: (c) => Math.min(c.chest_den || 0, 1), check: (c) => (c.chest_den || 0) >= 1},
  // 滑翔翼(R2-05, glider-spec §3.7): 链尾追加不插队——step 存数组下标, 插队=
  //   已通关老档的 step 指错任务(T8 远征章同款老档兼容纪律); 计数走 craft_glider
  //   既有记账通道(配方注册即有, 零新机制), 无 unlock 无 finale(无实物奖励)
  {id: 'q27_glider', icon: '🪂', goal: '合成滑翔翼', target: 1,
    hint: '用 4 块金锭、2 根线、2 张皮革，在工作台合成滑翔翼！',
    praise: '滑翔翼做好啦！穿上它，从高处跳下就会张开翅膀，飞起来咯！',
    prog: (c) => Math.min(c.craft_glider || 0, 1), check: (c) => (c.craft_glider || 0) >= 1},
];

/* 解锁链反查(§2.3 锁定话术与开放仪式共用): 目标图 id → 挂 unlock 的那条
   任务(每图至多一条, 表结构由单测锁定); home 恒开/未知图 → null 不炸 */
function advUnlockQuest(mapId) {
  return ADV_QUESTS.find((q) => q.unlock === mapId) || null;
}

/* ------------------------------------------------------------
   隐藏配方解锁表(farm-and-recipe 设计稿 D2, 2026-10-28 用户拍板①)
   ------------------------------------------------------------
   KIT_HIDDEN_RECIPES(mode-kit 一期锁)的配方卡在探险缺省隐藏, 达成因果
   事件即解锁——解锁本身是教学时刻。谓词纯读 counts 记账键(事件处只 +=
   不判断的既有红线不破), 键 = 配方 id; 挂任务链解锁、不插任务步序
   (插步移老档 step 下标, 远征章「只追加」先例)。
   ------------------------------------------------------------ */
const ADV_RECIPE_UNLOCK = {
  bread: (c) => (c.collect_wheat || 0) >= 1, /* 首收小麦: 收成→食物链入口 */
  bone_meal: (c) => (c.kill_skeleton || 0) >= 1, /* 首杀骷髅: 骨头→骨粉 */
  bow_item: (c) => (c.kill_spider || 0) >= 1, /* 首杀蜘蛛: 线→弓(因果与骨粉同构) */
};

/* 当前已解锁清单(纯函数): 键序稳定(表声明序), 供壳 allow getter 与差集播报 */
function advUnlockedRecipes(counts) {
  return Object.keys(ADV_RECIPE_UNLOCK).filter((id) => ADV_RECIPE_UNLOCK[id](counts));
}

/* 新解锁差集(纯函数): now 有而 prev 没有的键——壳在任务节拍里播报「解锁啦」,
   prev 为壳侧已播集合快照 */
function advRecipeUnlockedNew(prev, counts) {
  const seen = new Set(prev);
  return advUnlockedRecipes(counts).filter((id) => !seen.has(id));
}

/* ============================================================
   大宝箱政策 (引导链 v2 / ADR 0007) — 纯函数段: 全局共享账户 +
   两轨容量(材料阶梯基础格 + 每个已放置箱子加格)
   ============================================================ */
const ADV_CHEST_SLOTS = 27; /* 材料阶梯顶格档(基础格上限, 与背包同宽) */
const ADV_CHEST_START = 9; /* 初始基础格数: 合成解锁的第一档 */
const ADV_CHEST_PER = 9; /* 每个已放置箱子的容量加格(ADR 0007: 多放箱子多格子) */
/* 材料扩容阶梯(拍板: 箱子只储物+全局共享+材料扩容): 9→18 档 8 圆石(第 7 步挖
   圆石即凑齐) · 18→27 档 4 铁锭(第 12 步烧铁)——材料刻意取任务链产物,
   扩容目标随引导进度自然到期; 挖掉箱子内容保留在账户里(零损失口径) */
const ADV_CHEST_TIERS = [
  {size: 18, cost: {cobble: 8}},
  {size: 27, cost: {iron_ingot: 4}},
];

/* 当前基础格数 → 下一档 {size, cost} | null(已顶格) */
function advChestNext(size) {
  for (const t of ADV_CHEST_TIERS) if (t.size > size) return t;
  return null;
}

/* 总容量(两轨合成, ADR 0007): 阶梯基础格 base + 每个已放置箱子 ADV_CHEST_PER
   格, 不设上限; chests 为负数按 0 兜底(坏档/异常不倒扣) */
function advChestCapacity(base, chests) {
  return base + ADV_CHEST_PER * Math.max(0, chests | 0);
}

/* 现存已放置箱子数(世界账本现算, 不落盘——ADR 0007): 各场景 edits 桶
   (advSceneEdits, 桶键→Map "x,y,z"→id|{id,lv})里值 === B_CHEST 的条数。
   只有玩家放置/挖除才进账本: 结构宝箱(神殿/雪屋/女巫小屋, 确定性建场)
   天然不计入; 挖掉的箱子账面变空气即除名; 流体格是 {id,lv} 对象,
   === 永不误中。调用时机=箱子增删(init/advMarkEdit 缝), edits 量级小 */
function advCountChestEdits(buckets) {
  let n = 0;
  for (const k of Object.keys(buckets)) {
    for (const v of buckets[k].values()) if (v === B_CHEST) n++;
  }
  return n;
}

/* 整摞入箱: 前 size 格先并堆(可堆叠)再进空位, 返回放不下的余量件数
   (0=全部收下; 满箱只拒收不惩罚, 余量由调用方留在背包原槽)。
   与 InventoryCore.add 的两处刻意差异: ① 只认前 size 格(总容量, 两轨合成
   见 advChestCapacity); ② 工具按原耐久整槽搬——add 经 mkStack 会把工具
   重铸满耐久, 不能复用 */
function advChestPut(chest, stack) {
  const max = stackMax(stack.id);
  if (!max) return stack.n; /* 未注册 = 拒收门禁(items-core, add 同口径): 不落格不污染 */
  let n = stack.n;
  if (max > 1) {
    for (let i = 0; i < chest.size && n > 0; i++) {
      const t = chest.slots[i];
      if (t && t.id === stack.id && t.n < max) {
        const mv = Math.min(max - t.n, n);
        t.n += mv; n -= mv;
      }
    }
  }
  for (let i = 0; i < chest.size && n > 0; i++) {
    if (chest.slots[i]) continue;
    const mv = Math.min(n, max);
    const st = {id: stack.id, n: mv};
    if (stack.dur != null) st.dur = stack.dur; /* 工具耐久原样保留 */
    chest.slots[i] = st;
    n -= mv;
  }
  return n;
}

/* 整摞出箱(advChestPut 的镜像): 可堆叠走 add 并堆; 可耗损物(工具/D7 灯笼)
   连耐久找空位整槽搬——add 经 mkStack 会把工具重铸满耐久, 可耗损物禁走
   (灯笼放箱一晚再取不能白得新耐久); 背包满整摞留在箱里。返回 'ok'(已搬)/
   'full'(满包拒收, 箱格原样)/'empty'(空槽无动作); 掉落/存档/观感归壳 */
function advChestTake(chest, inv, i) {
  const st = chest.slots[i];
  if (!st) return 'empty';
  if (!durOf(st.id)) {
    const left = add(inv, st.id, st.n);
    if (left >= st.n) return 'full';
    if (left > 0) st.n = left; else chest.slots[i] = null;
    return 'ok';
  }
  const j = inv.slots.findIndex((t) => !t);
  if (j < 0) return 'full';
  inv.slots[j] = st;
  chest.slots[i] = null;
  return 'ok';
}

/* ============================================================
   提醒政策 (code-review 修复轮 S4) — 纯函数段
   ============================================================ */
const ADV_WEAR_WARN_AT = 0.25; /* 低耐久预警线: 耐久比 <0.25 提醒(D9 耐久条红档同阈值) */
const ADV_BAG_FULL_BUFFER = 3; /* 背包快满周转格数: 占用 ≥ 容量-3 提醒(27 档=24, 33 扩容档=30) */
const ADV_BAG_CHECK_T = 0.5; /* 快满检查节流秒(update 内, 与任务链节拍同量级) */

/* 低耐久语音预警(S4①): 耐久比首次跌破 ADV_WEAR_WARN_AT → 返回 true(提醒
   一次)。warned 为调用方持有的工具 id 账本(Set)——同一把命只提醒一次
   (节流不唠叨), 破板/换掉由调用方 delete 重置; 纯函数不改入参以外的状态 */
function advWearWarn(warned, id, ratio) {
  if (!(ratio < ADV_WEAR_WARN_AT)) return false; /* 未到线不提醒 */
  if (warned.has(id)) return false; /* 本命已提醒过 */
  warned.add(id);
  return true;
}

/* 背包快满提醒(S4②): 占用槽 ≥ 容量-ADV_BAG_FULL_BUFFER → fire 一次; armed 为
   调用方持有的布尔账本——冷却口径=「回落再满」的上升沿: 占用回落到线下即
   重新武装(不按时间冷却, 整理/合成腾出格子后再满会再提醒一次); 持续满格
   不重复轰炸。cap 省略=基础 27 档(扩容档传 inv.slots.length)。返回新账本
   {armed, fire} */
function advBagFullStep(used, armed, cap) {
  const fullN = (typeof cap === 'number' && isFinite(cap)) ?
    Math.max(1, cap - ADV_BAG_FULL_BUFFER) : INV_SLOTS - ADV_BAG_FULL_BUFFER;
  if (used < fullN) return {armed: true, fire: false};
  return armed ? {armed: false, fire: true} : {armed: false, fire: false};
}

/* 工具坏话术(S4③): 安抚句 + 当前任务步 hint 并句——SpeechKit 是 cancel-
   then-speak, 拆两句会被后句顶掉前句(与任务链「表扬+引导并句」同口径);
   hint 为空(任务全部完成)不拼引导 */
function advBreakToolText(name, hint) {
  return '哎呀，' + name + ' 用坏了！不哭，我们再做一个更棒的！' +
      (hint ? ' 接下来：' + hint : '');
}

/* ============================================================
   床·睡觉政策 (昼夜 D6, mc-daylight-torch §7.2; 2026-10-28 用户拍板时钟改版:
   床点击不再一键睡到天亮, 开「时钟拨盘」自选醒来时刻——拨盘纯函数在
   daylight-core 的 clock* 族(时间轴派生量归引擎), 这里只剩睡觉判据) —
   常量与纯函数段
   ------------------------------------------------------------
   睡觉条件一条件制(原「夜窗+床边无怪」两条件, 时钟改版撤销夜窗——
   拨盘本身就是选时刻, 白天也可拨; 怪圈保留): 床 8 格(水平)内无活怪
   (MC 口径; passive 牧场动物不算怪——F4「动物不算怪」同口径)。
   转场观感(#fade 遮罩/TTS/跳时刻/出生点设床边)在壳 modes/adventure.js,
   这里只有判据与时间账。
   ============================================================ */
const ADV_BED_MOB_R = 8; /* 床边无怪判定半径(水平格, 含等号——advNearStation 同口径) */
const ADV_SLEEP_FADE = 1.5; /* 渐黑秒数(§7.2) */
const ADV_SLEEP_HOLD = 2; /* 全黑停留秒数(§7.2) */
const ADV_SLEEP_TOTAL = 5; /* 总时长 ≈ MC 101 tick=5.05s 观感等价(差异 #2) */

/* 睡觉条件(时钟改版后一条件制): mobs 为怪物快照([{x,z,dead?,gone?,passive?}]
   壳层从 Mobs.list() 采集成), bx/bz 为床格心坐标。返回 {ok, why}:
   'mob'(→toast「附近有怪物，睡不着」)。夜窗撤销(2026-10-28 时钟改版):
   白天点床=开拨盘选时刻, 不再 toast「晚上才能睡哦」。 */
function advSleepCheck(mobs, bx, bz) {
  for (const m of mobs) {
    if (m.dead || m.gone || m.passive) continue; /* 尸体/已移除/牧场动物不拦 */
    if (Math.hypot(m.x - bx, m.z - bz) <= ADV_BED_MOB_R) return {ok: false, why: 'mob'};
  }
  return {ok: true, why: ''};
}

/* 睡觉转场时间账(纯函数): t 为已进行秒, 返回 {t, phase, opacity, wake} —
   phase: 'out' 渐黑(opacity=t/1.5) → 'hold' 全黑停 → 'in' 渐亮
   (opacity=(5−t)/1.5) → 'done'; wake=true 恰在跨过 1.5+2=3.5s 的一步
   (渐亮起沿, 壳层在此做 dayTime=0 + 夜怪清场 + 出生点设床边), 大步跨沿
   也只发一次; t 钳在总时长 */
function advSleepStep(t, dt) {
  const nt = Math.min(ADV_SLEEP_TOTAL, t + dt);
  const edge = ADV_SLEEP_FADE + ADV_SLEEP_HOLD; /* 唤醒沿 = 渐黑+停留 */
  const wake = t < edge && nt >= edge;
  let phase = 'out';
  let opacity = nt / ADV_SLEEP_FADE;
  if (nt >= ADV_SLEEP_TOTAL) {
    phase = 'done';
    opacity = 0;
  } else if (nt >= edge) {
    phase = 'in';
    opacity = (ADV_SLEEP_TOTAL - nt) / ADV_SLEEP_FADE;
  } else if (nt >= ADV_SLEEP_FADE) {
    phase = 'hold';
    opacity = 1;
  }
  return {t: nt, phase, opacity, wake};
}

/* 床边出生位选址(§7.2 MC 口径, 纯函数): 床四水平邻(取序 +x/−x/+z/−z)取
   「两格净空+脚下实心支承」的首格格心(advPlaceCheck 同款支承判: 薄块/
   无定义当不了支承); 四邻全堵回落 fb(壳传玩家当前位——点得到床必在触达内,
   人本就在床边)。方块读经 getB 注入(seam 先例: advNightStep 的 read)。 */
function advBedSpot(bx, by, bz, getB, fb) {
  for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = bx + d[0]; const nz = bz + d[1];
    if (getB(nx, by, nz) !== 0 || getB(nx, by + 1, nz) !== 0) continue; /* 站位两格净空 */
    const sup = BLOCKS[getB(nx, by - 1, nz)];
    if (!sup || sup.solid === false || sup.thin != null) continue; /* 脚下实心 */
    return {x: nx + 0.5, y: by, z: nz + 0.5, yaw: 0};
  }
  return fb;
}

/* ============================================================
   昼夜 D7 灯笼耗秒政策(mc-daylight-torch §8.2) — 常量与纯函数段
   ------------------------------------------------------------
   节拍器 advLanternStep 与 advNightStep 同构(状态进 · {t, 决策} 出);
   三前置「选中灯笼 且 耐久>0 且 skyDim>0」= 天黑才亮才耗(白天/手持
   别物/燃尽全不亮不耗, 耗秒器归零)。扣耐久(damageTool 管线)/归零
   消失+TTS 安抚/setPlayerGlow 双通道光照开关(引擎机制缝, D3 备好)
   全在壳 modes/adventure.js 的 advLanternTick——核心保持零实体耦合。
   ============================================================ */
const ADV_LANTERN = {
  ID: 'lantern', /* 灯笼物品键(items-core 注册, 可耗损物 dur=300) */
  DRAIN_S: 1, /* 每持满 1 秒扣 1 耐久(dt 累计器, §8.2) */
};

/* 灯笼耗秒节拍: s 为秒累计, heldId 为快捷栏选中物品 id, dur 为灯笼
   当前耐久, skyDim 为天空暗度(壳层从 Daylight.skyDim(dayTime) 取)。
   返回 {t, glow, drain} — t=新累计秒 · glow=是否点亮(壳层喂
   setPlayerGlow) · drain=本步是否持满 1 秒(壳层 damageTool 扣 1) */
function advLanternStep(s, dt, heldId, dur, skyDim) {
  if (heldId !== ADV_LANTERN.ID || dur <= 0 || skyDim <= 0) {
    return {t: 0, glow: false, drain: false}; /* 前置不满足: 不亮不耗且累计器归零 */
  }
  const nt = s + dt;
  if (nt < ADV_LANTERN.DRAIN_S) return {t: nt, glow: true, drain: false};
  return {t: nt - ADV_LANTERN.DRAIN_S, glow: true, drain: true}; /* 余时结转下一秒 */
}

/* ============================================================
   传送门段 (docs/nether-merge-design.md §3.2) — 门词汇三家共用
   ------------------------------------------------------------
   地图门/下界/巢穴副本三家共用的传送门结构与判定留本文件
   (ADV_PORTAL 门框几何·advPortalFrame 整门建场·advInPortal O(1) 内口判定·
   advPortalSiteOk 放置校验·advPortalExit 落点口径)。维度专属段
   (ADV_NETHER/advNetherBuild、ADV_ERUPT/advEruptStep、ADV_DEN 副本段与
   advMusicMood) 已随维度 vocabulary 归家迁入 js/adventure-dims-core.js
   (2026-10-30, docs/dimension-registry-design.md)。
   ============================================================ */
const ADV_PORTAL = {w: 6, h: 7, cd: 0.8};
/*   门框宽×高(内口 4×5) + 传送冷却秒(落地时空眩晕, 两界门都不触发) */

/* 整座下界传送门: 黑曜石框 + 紫色内口门面 + 塔楼 + 门楣 + 发光岩 + 前后
   步道 —— 逐字迁自 nether 模式 buildPortalFrame(行为逐字等价)。
   set(x,y,z,id) 注入缝: 场景基座传 setBlockRaw, 玩家放置传「setBlockRaw+
   逐格记账」sink(结构以 edits 形态存在, 重放即重建——与 journal 互锁
   红线同构)。
   〔世界边界·T9〕look 观感主题退役: 曾有 {tower, crown, path, pathAlt}
   四建材随目的地换装 + 步道前缘双火把灯柱(2026-10-27 home 门阵精细化)
   ——唯一消费方门阵退役后参数删除, 全部门体恒经典下界建材(黑曜石框环/
   下界砖步道, 紫色门面**永不换装**——「传送门魔法」的辨识底座)。
   逐格契约: 内口 4×5 门面(px+1..px+4 / by+1..by+5 / 单 z 平面)与结构
   包围盒(px-1..px+W, pz-1..pz+1)不变——advGateAt/advPortalSiteOk/光束
   锚定全靠它 */
function advPortalFrame(set, by, px, pz) {
  const W = ADV_PORTAL.w; const H = ADV_PORTAL.h;
  const tw = B_OBSIDIAN; /* 塔楼主体(经典下界建材) */
  const cr = B_OBSIDIAN; /* 冠带: 塔顶带/门楣横带 */
  const p1 = B_NETHER_BRICK; /* 步道主砖 */
  const p2 = p1; /* 步道花砖(与主砖同材=经典整铺) */
  for (let x = px; x <= px + W - 1; x++) set(x, by, pz, B_OBSIDIAN); /* 底边 */
  for (let x = px; x <= px + W - 1; x++) set(x, by + H - 1, pz, B_OBSIDIAN); /* 顶边 */
  for (let y = by + 1; y <= by + H - 2; y++) {
    set(px, y, pz, B_OBSIDIAN); /* 侧柱 */
    set(px + W - 1, y, pz, B_OBSIDIAN);
    for (let x = px + 1; x <= px + W - 2; x++) set(x, y, pz, B_PORTAL); /* 内口 = 紫色门面 */
  }
  for (const gx of [px, px + W - 1]) {/* 开口四角发光岩 */
    for (const gy of [by + 1, by + H - 2]) set(gx, gy, pz, B_GLOWSTONE);
  }
  for (const tx of [px - 1, px + W]) {/* 两侧塔楼: 主体收顶 + 冠带 + 发光岩灯 */
    for (let y = by; y <= by + H - 1; y++) set(tx, y, pz, tw);
    set(tx, by + H, pz, cr);
    set(tx, by + H + 1, pz, B_GLOWSTONE);
  }
  for (let x = px; x <= px + W - 1; x++) set(x, by + H, pz, cr); /* 门楣: 冠带横贯(与塔顶带同高) */
  for (let x = px + 1; x <= px + W - 2; x++) set(x, by + H + 1, pz, cr); /* 上带逐层收窄 */
  for (let x = px + 2; x <= px + W - 3; x++) set(x, by + H + 2, pz, B_GLOWSTONE); /* 顶心发光岩 */
  for (const dz of [-1, 1]) {/* 前后步道(与地表齐平): 后排主/花砖相间出纹理, 前排整条主砖 */
    for (let x = px - 1; x <= px + W; x++) {
      set(x, by, pz + dz, dz < 0 ? (((x - px) % 2 === 0) ? p1 : p2) : p1);
    }
  }
}

/* x 平面门体变体(〔世界边界·T8〕world-edge-t8-plan §2 T8-C): 门面法线 ±x 的
   门——沼泽东缘回程门「内侧 2.5 格面朝图内」字面成立的唯一几何(z 平面门的
   内向位移会落进门框柱/塔楼柱实心格, 孩子东行回家还得侧身蹭门)。实现用
   **转置包装**(几何零第二份, 同源原则): 内层 advPortalFrame 以原点为锚建
   标准 z 平面门, 写入缝做坐标转置 (x,y,z) → set(px+z, y, pz+x, id)——得
   x∈[px−1,px+1]、z∈[pz−1,pz+6] 的镜像门, 内口 4×5 门面在 x=px 单平面上;
   黑曜石框/门面/发光岩/步道全继承, 观感件零重写。所有 z_local=0 元素
   (底/顶边/柱/门面/发光岩/门楣/塔楼)全落 x=px 单平面, 塔楼在 (px,·,pz−1)/
   (px,·,pz+6), 步道在 x=px±1。消费点(advGatesBuild/advGateAt/光束锚 x 平面
   分派)归波次二壳层, 本体只建场 */
function advPortalFrameX(set, by, px, pz) {
  advPortalFrame((x, y, z, id) => set(px + z, y, pz + x, id), by, 0, 0);
}

/* 传送门内口判定(O(1), 免门位注册表): 玩家浮点坐标 → 脚格(floor x,
   floor y, floor z)与头格(+1)任一为 B_PORTAL 即在门内——玩家放置的门
   与下界回程门同一条判据; read 为方块读 seam(壳传 getBlock) */
function advInPortal(read, x, y, z) {
  const fx = Math.floor(x); const fy = Math.floor(y); const fz = Math.floor(z);
  return read(fx, fy, fz) === B_PORTAL || read(fx, fy + 1, fz) === B_PORTAL;
}

/* 传送门放置校验: 结构包围盒(x: px-1..px+ADV_PORTAL.w, y: by..by+
   ADV_PORTAL.h+2, z: pz-1..pz+1——塔楼/门楣/步道外沿全含)内全部格为
   空气, 且玩家(浮点 {x,y,z}, 按脚格判)不入盒(放置瞬间不被结构罩住)。
   返回 {ok:true} | {ok:false, reason:'blocked'|'inside'} */
function advPortalSiteOk(read, p, by, px, pz) {
  const x1 = px - 1; const x2 = px + ADV_PORTAL.w;
  const y1 = by; const y2 = by + ADV_PORTAL.h + 2;
  const z1 = pz - 1; const z2 = pz + 1;
  for (let x = x1; x <= x2; x++) {
    for (let y = y1; y <= y2; y++) {
      for (let z = z1; z <= z2; z++) {
        if (read(x, y, z) !== 0) return {ok: false, reason: 'blocked'};
      }
    }
  }
  const inside = Math.floor(p.x) >= x1 && Math.floor(p.x) <= x2 &&
      Math.floor(p.y) >= y1 && Math.floor(p.y) <= y2 &&
      Math.floor(p.z) >= z1 && Math.floor(p.z) <= z2;
  if (inside) return {ok: false, reason: 'inside'};
  return {ok: true};
}

/* 传送出口: 沿玩家来向退 2.5 格、yaw 反向(落地推前进=离开门)——yaw 约定
   forward=(sin yaw, cos yaw), 与 Mobs.steer 的 atan2(dx,dz) 同源, 单测
   钉死数值; y 原样(来向地面已知安全)。回上界出生点用进门时刻记录的
   本函数结果(设计稿 §3.3) */
function advPortalExit(x, y, z, yaw) {
  return {x: x - Math.sin(yaw) * 2.5, y, z: z - Math.cos(yaw) * 2.5, yaw: yaw + Math.PI};
}


/* ============================================================
   门与玻璃板段 (docs/door-window-design.md §3) — 合成家具政策
   ------------------------------------------------------------
   门 = 2 格真结构(拍板①), 放置校验/开关计划在此段(引擎零改动): 级联旗标
   不可用(isSupport=实心判定, 下半开门态非实心会误判失撑, 见设计稿 §2.2),
   走「放置校验 / 开关计划」纯函数 + 配对破坏在配对方块行注册表
   (js/paired-block-core.js, 2026-11-04 架构评审候选①), 壳与 kit 只认行表。
   玻璃板无专门政策——常规单格放置路径天然成立。
   ============================================================ */
/* 门四态 id 集(下/上半 × 关/开, config B_DOOR~B_DOOR_TOP_OPEN):
   身份判据读 config 旗标(door/doorLower, config.js:410 哲学——mesh-core
   同源; 配对方块行注册表 js/paired-block-core.js 消费同款), 不含位置/
   朝向条件(级联身份原则同款) */
function advIsDoor(id) {
  const b = BLOCKS[id];
  return !!(b && b.door);
}
function advIsDoorLower(id) {
  const b = BLOCKS[id];
  return !!(b && b.door && b.doorLower);
}

/* 玩家(浮点 {x,y,z})是否占据 (x,y,z) 与 (x,y+1,z) 两格之一(按脚/头格判) */
function advDoorPlayerIn(p, x, y, z) {
  const px = Math.floor(p.x); const py = Math.floor(p.y); const pz = Math.floor(p.z);
  return px === x && pz === z && (py === y || py === y + 1 || py + 1 === y || py + 1 === y + 1);
}

/* 门放置校验(结构放置, advPortalSiteOk 同款缝): 目标格与上格全空气 +
   下方支承(实心+顶面全高平坦 topFlat, T-W6a C10——下半砖 83 顶 0.5 不承
   两格门, 上半砖/整块承) + 玩家不入两格。
   返回 {ok:true, cells:[{x,y,z,id}×2 闭合态对]} | {ok:false, reason} */
function advDoorSiteOk(read, p, x, y, z) {
  if (read(x, y, z) !== 0 || read(x, y + 1, z) !== 0) return {ok: false, reason: 'blocked'};
  const belowId = read(x, y - 1, z);
  const below = BLOCKS[belowId];
  if (!below || below.solid === false || !advTopFlatOf(belowId)) {
    return {ok: false, reason: 'nosupport'};
  }
  if (advDoorPlayerIn(p, x, y, z)) return {ok: false, reason: 'inside'};
  return {ok: true, cells: [{x, y, z, id: B_DOOR}, {x, y: y + 1, z, id: B_DOOR_TOP}]};
}

/* 门开关计划(交互纯段): lookId 命中门任一半 → 定位下半格 → 产出两格的
   成对换 id 写入(64↔66 / 65↔67, 状态即 id)。关门且玩家站门洞 → 拒
   (children 话术由壳出; 怪物不查, 附录 B)。开不查人(开门永不受阻)。
   双开耦合(MC 口径, 2026-11-04 修订): 四向(x±1/z±1)直接相邻门列随动写入目标态
   (南北墙双门/地上沿 z 摆的双门此前不在 x±1 内各开各的; 目标态同步让状态发散
   一步收敛), 关门占位检查含随动列; 只耦合直接相邻一列不链式传播(三连门点中间
   带两扇 = 可接受退化)。2 格门洞放两扇即成双开门, 一点全开。
   返回 {ok:true, writes:[{x,y,z,id}×2 或 ×4], open} | {ok:false} */
function advDoorTogglePlan(read, lookId, p, x, y, z) {
  if (!advIsDoor(lookId)) return {ok: false};
  const ly = advIsDoorLower(lookId) ? y : y - 1; /* 命中上半 → 下半在脚下 */
  const lowId = read(x, ly, z);
  if (!advIsDoorLower(lowId)) return {ok: false, reason: 'half'}; /* 半扇残门: 无从开关 */
  const opening = lowId === B_DOOR;
  if (!opening && advDoorPlayerIn(p, x, ly, z)) return {ok: false, reason: 'occupied'};
  const topId = read(x, ly + 1, z);
  const writes = [{x, y: ly, z, id: opening ? B_DOOR_OPEN : B_DOOR},
    {x, y: ly + 1, z, id: opening ? (topId === B_DOOR_TOP ? B_DOOR_TOP_OPEN : topId) : B_DOOR_TOP}];
  /* 双开耦合(2026-11-04 修订): 四向直接相邻门列(x±1/z±1, 南北墙双门与地上
     沿 z 摆的双门此前各开各的)随动写入**目标态**(非「同状态才耦合」——状态
     发散(开侧放新门等)一步收敛同态); 已在目标态零写入(占位检查仍含);
     只耦合直接相邻一列不链式传播(三连门点中间带两扇 = 可接受退化) */
  const lo = opening ? B_DOOR_OPEN : B_DOOR;
  for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const nx = x + dx; const nz = z + dz;
    const nLow = read(nx, ly, nz);
    if (!advIsDoorLower(nLow)) continue;
    if (!opening && advDoorPlayerIn(p, nx, ly, nz)) return {ok: false, reason: 'occupied'};
    const nTop = read(nx, ly + 1, nz);
    const hi = opening ? (nTop === B_DOOR_TOP ? B_DOOR_TOP_OPEN : nTop) : B_DOOR_TOP;
    if (nLow === lo && nTop === hi) continue; /* 已在目标态: 不产冗余写入 */
    writes.push({x: nx, y: ly, z: nz, id: lo}, {x: nx, y: ly + 1, z: nz, id: hi});
  }
  return {ok: true, open: opening, writes};
}

/* 门配对破坏计划: 已迁 js/paired-block-core.js(配对方块行注册表, 2026-11-04
   架构评审候选①)——三态补发口径在彼处唯一权威; 门身份判据仍在此文件
   (advIsDoor/advIsDoorLower 读 config door/doorLower 旗标)。 */

/* ---------- 床两格结构 (两格床改版 2026-10-29, 门结构放置同款缝) ----------
   床头 53 + 床尾 69 成对, 取向不存档(确定性重放红线): 配对用正典形
   「床头恒在轴向较小坐标端」从世界状态唯一重建——放置按此形落格
   (advBedSiteOk); 配对破坏按此形认亲(advBedBreakPlan, 已迁
   js/paired-block-core.js 配对方块行注册表, 正典形判据+触发格身份门随迁)。 */
/* 床放置校验: 目标格与床头格(沿玩家朝向的邻格)全空气 + 两格下方支承
   (实心+顶面全高平坦 topFlat, T-W6a C10 门同款——下半砖拒上半砖承) +
   玩家不入两格(advDoorPlayerIn 同款两格高判)。
   返回 {ok:true, cells:[{x,y,z,id}×2 床头/床尾]} | {ok:false, reason} */
function advBedSiteOk(read, p, yaw, x, y, z) {
  if (read(x, y, z) !== 0) return {ok: false, reason: 'blocked'};
  const fx = -Math.sin(yaw); const fz = -Math.cos(yaw); /* 朝向(camera-rig lookDir 同式) */
  const dx = Math.abs(fx) > Math.abs(fz) ? Math.sign(fx) : 0; /* 朝向取主导轴(45° 平局归 z, 确定性) */
  const dz = Math.abs(fx) > Math.abs(fz) ? 0 : Math.sign(fz);
  const hx = x + dx; const hz = z + dz; /* 床头候选格(沿朝向的邻格) */
  if (read(hx, y, hz) !== 0) return {ok: false, reason: 'blocked'};
  const belowTId = read(x, y - 1, z); const belowHId = read(hx, y - 1, hz);
  const belowT = BLOCKS[belowTId]; const belowH = BLOCKS[belowHId];
  if (!belowT || belowT.solid === false || !advTopFlatOf(belowTId) ||
      !belowH || belowH.solid === false || !advTopFlatOf(belowHId)) {
    return {ok: false, reason: 'nosupport'};
  }
  if (advDoorPlayerIn(p, x, y, z) || advDoorPlayerIn(p, hx, y, hz)) {
    return {ok: false, reason: 'inside'};
  }
  const headFirst = (dx !== 0) ? (hx < x) : (hz < z); /* 正典形: 床头在较小坐标端 */
  return {ok: true, cells: [
    {x: headFirst ? hx : x, y, z: headFirst ? hz : z, id: B_BED},
    {x: headFirst ? x : hx, y, z: headFirst ? z : hz, id: B_BED_FOOT},
  ]};
}

/* 床配对破坏计划: 已迁 js/paired-block-core.js(配对方块行注册表, 2026-11-04
   架构评审候选①)——正典形认亲 + 触发格身份门(bed 旗标)在彼处唯一权威 */

/* ---------- 门号段存档迁移(2026-10-28 用户报告「关门能穿/开门过不去」根因) ----------
   门与玻璃板首落地号段 63~67(6461fa9), 熄门 B_PORTAL_DIM 占 63 后整体 +1
   (5708c24)——间隙里落盘的世界档 edits 账本存的是旧 id: 旧关门(63/64)新读作
   B_PORTAL_DIM(solid:false → 门关着也能穿)与 B_DOOR(错位), 旧开门(65/66)新读
   作 B_DOOR_TOP(实心 → 门开着也过不去)。
   迁移触发 = 账本里出现 63: 熄门是建场件(setBlockRaw 直写不记账, T7)+声明式
   不可破坏(无 hard)+TNT 免疫, 新档的 63 永不进账本——有 63 即旧档铁证, 此时
   63~67 逐值 +1(单遍映射, 无连锁移位); 无 63 不动(新档 64~68 合法在档, 盲移
   会误伤)。已知保守局限: 旧档账本终态只剩开门态(65/66, 关门格全被后写覆盖)
   时无 63 不触发——宁漏移不误移, 该形态只能靠后续版本位兜底。
   接线: adventure.js advWorldSlot schema version 3 的 migrate 链只留门号段步
   (from === 1, 门号段步只在 1→2; v0 档早于门与玻璃板天然无门); 幂等由触发
   条件保证——移位后 63 清零, 且 2→3 不再进链(原 from ≥1 会让 v3 步重跑门号
   段全账扫描); v3 起布局对账在 decode(SaveMigration.adv, 布局记录驱动
   ADR 0026), 落盘 _v:3 不再进链。 */
function advDoorEditBuckets(sv) {/* 原始档 → 数组账本清单(三代档形, 原引用不拷贝) */
  const out = [];
  if (!sv || typeof sv !== 'object') return out;
  if (Array.isArray(sv.edits)) out.push(sv.edits); /* 一代老档: 裸 edits 数组恒属 home */
  else if (sv.edits && typeof sv.edits === 'object') {
    for (const k in sv.edits) if (Array.isArray(sv.edits[k])) out.push(sv.edits[k]);
  } /* 现行分桶对象: home/desert/snow/swamp/nether 各一数组 */
  if (Array.isArray(sv.netherEdits)) out.push(sv.netherEdits); /* 二代老档: 顶层 nether 账 */
  return out;
}
function advDoorIdsStale(sv) {/* 旧档判定: 任一账本格值 = 63(旧 B_DOOR, 今熄门) */
  for (const arr of advDoorEditBuckets(sv)) {
    for (const e of arr) {
      if (!Array.isArray(e)) continue;
      const v = e[1];
      const id = (v && typeof v === 'object') ? v.id : v;
      if (id === 63) return true;
    }
  }
  return false;
}
function advDoorIdsMigrate(sv) {/* 原地移位 63~67 → +1; 无旧档特征原样返回 */
  if (!advDoorIdsStale(sv)) return sv;
  for (const arr of advDoorEditBuckets(sv)) {
    for (const e of arr) {
      if (!Array.isArray(e)) continue;
      const v = e[1];
      if (typeof v === 'number') {
        if (v >= 63 && v <= 67) e[1] = v + 1;
      } else if (v && typeof v === 'object' && typeof v.id === 'number' &&
          v.id >= 63 && v.id <= 67) {
        v.id += 1; /* 流体格 {id,lv} 同窗兜底(窗口内本无流体, 形状对齐 fluidCell) */
      }
    }
  }
  return sv;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {ADV_GROUND, ADV_HUT, ADV_SPAWN, ADV_LAKE, ADV_PITS, ADV_CAVE, ADV_NESTS,
    ADV_ORES, ADV_TREES, ADV_RING, ADV_HUT_C, ADV_FLATS, advRingAmp, advHeightAt,
    ADV_GATE_PLAZA, ADV_FARM, ADV_PEN, ADV_PATH, advInRect,
    ADV_PINE, ADV_TOWER, ADV_STONES, ADV_MEADOW, ADV_POND,
    ADV_GROVES, ADV_GROVE_KEEPOUT, ADV_K20_DEFERRED,
    ADV_FOREST, ADV_FOREST_KEEPOUT, /* 改造 D1: 三层林相环带表 + 保留区 K 表 */
    advForestRing, advForestDensity, advForestSpecies, advForestBeltAt, /* 改造 D1 四个纯函数 */
    advKeepoutHit, advLandformSiteOk, advGroveCorridorOk, /* 改造 D1: K 命中判据/地形件零影响/K 簇两道门 */
    advBuildGroves, advBuildGrove, advGroveSiteOk,
    advBaseTerrain, advBuildLake, advOreCluster, advScatterOres,
    advBuildPit, advTryOre, advBuildCave, advBuildHut, advBuildNest, advTreeBlocked,
    advBandHitAt, /* T-FOR-14 四向带矩形命中薄判据(K 组带档门消费) */
    advBuildPlaza, advBuildFarm, advBuildPen, advBuildPath, advScatterFlowers,
    advBuildPond, advBuildTower, advBuildStones, advBuildPineGrove, advBuildMeadow,
    advPlantTrees, advTreeSpots, advScatterTufts, advBuildWorld, advDeathPlan,
    ADV_DEATH_HP, advDeathSpawn, ADV_RESCUE_SAY, /* 死亡救护口径(T-FOR-08)三件 */
    ADV_PUMPKIN_SPOTS_XZ, advPumpkinSpots, advPumpkinSpotOpen, advPlantPumpkins, advCarveOk,
    ADV_GOLEM_MAX, advGolemSiteOk,
    ADV_GOLEM_R_SIGHT, ADV_GOLEM_R_LOSE, ADV_GOLEM_R_PATROL, ADV_GOLEM_HEAL, ADV_GOLEM_BIRTH_T,
    advGolemEnemy, advGolemStep, advGolemsNorm,
    ADV_NEST_MIN, ADV_NEST_MAX, ADV_NEST_RESPAWN_T, ADV_NEST_AGGRO_R, ADV_NEST_LEASH_R,
    ADV_NEST_HOME_R, ADV_DMG_CAP, ADV_MELEE_R,
    ADV_SWING_CD, ADV_FIST_DMG, ADV_AIM_COS, ADV_ATTACK_T, ADV_ARROW_SPEED, ADV_PICKUP_WINDOW,
    ADV_SNOWBALL_SPEED, ADV_SNOWBALL_G, ADV_SNOWBALL_KPOW, ADV_SNOWBALL_DMG, ADV_SNOWBALL_LIFE, ADV_SNOWBALL_CD,
    ADV_BOW_SPEED, ADV_BOW_G, ADV_BOW_DMG, ADV_BOW_KPOW, ADV_BOW_LIFE, ADV_BOW_CD,
    advNestCount, advNestStep, advNestCountAt, advNestStepAt, advSwingDmg, advMobDmg, advDeathDrops,
    advPickupText,
    advLegacyTier: () => (typeof advTierOf === 'function' ? advTierOf(null, 0, 0) : null),
    /* 退化档出口转发(T-FOR-05 N13 同引用断言面): difficulty-core 未导出 advLegacyTier,
       经其 advTierOf 无行分支取同一 LEGACY 引用; 难度核心缺席语境(裸装具)兜 null */
    ADV_NIGHT, ADV_HOME_ROW, advNightCanSpawn, advNightStep, advNightStepPool,
    advDawnSweep,
    ADV_MINE_SWING, ADV_SAP_GROW, advMineStep, advPlaceCheck, advSapDue,
    ADV_STATION_R, ADV_TNT_FUSE, ADV_TNT_R, ADV_TNT_HURT_R, ADV_TNT_DMG_HI,
    ADV_TNT_DMG_LO, ADV_TNT_DROP_P, ADV_SMELT_TTS_T, advNearStation, advLosBlocked,
    advFurnaceValid, advFurnaceClean, advTntRoll, advTntDmg,
    advCampfiresStep, advCampfiresClean, /* 篝火刻账纯函数双件(T-C1) */
    advCampfiresDecode, advCampfiresReconcile, /* 档键解码/重放对账(T-C5) */
    advCampfireQuenchHit, advCampfireRelightHint, /* 浇熄几何/重燃话术(T-C3) */
    advCampfireBurnHit, advCampfireBurnStep, /* 烫伤燃烧判据/节拍累计纯函数双件(T-C4) */
    ADV_LIVESTOCK_SPAWN_R, ADV_LIVESTOCK_HERD_R, ADV_LIVESTOCK_RING_LO,
    ADV_LIVESTOCK_RING_HI, ADV_LIVESTOCK_HERDS, ADV_HERD_AVOID_R, ADV_HERD_AVOID_MULT,
    ADV_HERD_FLEE_T, ADV_HERD_FLEE_MULT, ADV_HERD_AMBLE_MULT,
    advLivestockHerdOk, advLivestockSpots, advLivestockPlan, advHerdStep,
    ADV_HERD_PAD, advHerdClamp,
    ADV_BREED_CD_S, ADV_BABY_GROW_S, ADV_BREED_R, ADV_LIVESTOCK_CAP, ADV_BABY_SCALE,
    advBredNorm, advShearedNorm, advLivestockNormBucket, advBreedPairOk, advBabyAdult, advBreedHerdOf,
    ADV_TREE_REGROW_S, ADV_TREE_REGROW_JIT, ADV_TREE_REGROW_RETRY_S, ADV_LOG_ID,
    advTreeSpotOpen, advTreeRegenSpots,
    ADV_ORE_IDS, advIsOre, advOreKey, advOreParseKey, advOreDue, advOreRefillPlan,
    advOreSpots, advOreSpotsReset,
    ADV_STONE_EGG_CD, ADV_STONE_HINT_CD, ADV_STONE_EGG_GIFT,
    advStoneAltarHit, advStoneEggPick,
    ADV_EDGE_SKY, advEdgeRgb, advEdgeSkyAt, advBuildEdgeBands,
    ADV_EDGE_SKY_WEST_OPEN, /* 〔世界边界·T8〕组 9 钉「缺省选表逐位一致」消费 */
    advEdgeNorth, advEdgeSouth, advEdgeWest, advEdgeEast,
    advSetEdgeBarriersHidden, advSetEdgeUnlockCounts,
    advEdgeOpenDir, advEdgeTransitDirAt, advEdgeHintAt,
    advEdgeProtectedAt, advEdgeProtectedDir, advEdgeProtectedZone, /* W1-02: Dir=方向词权威, At=同源薄壳 */
    ADV_EDGE_NIGHT_POOL, advEdgeThemeAt, advEdgeNightPoolAt, /* 〔世界边界·T11〕过渡带主题夜怪判据 */
    advEdgeNorthMountainH, advEdgeSouthCrest, ADV_EDGE_HOME_SKY, /* T7/T9 测试消费(找山体/沙丘屏障列) */
    advContentOffset, ADV_O, ADV_EDGE_BASE, advEdgeGeom, ADV_EDGE_GEOM, /* W1-01 边缘几何权威(o+160 基准表+纯几何派生+装载期常量) */
    advShift, advShiftAll, advContentRand, /* W1c-02a 坐标表装载期派生与核区内容坐标散列 */
    advInCore, /* W1c-02b 内容核格纯几何判据(树分治消费; W1c-03 分带同域) */
    advOnlyProdTier, advInKRect, advOnOpenLand, advFlats, /* T-FOR-09 档位判据三件与压平按档视图 */
    ADV_NEWLAND, advNewlandBand, advNewlandRim, advPlantNewlandTrees, /* W1c-03 分带参数槽 + 新区判据 + 地形屏障 + 新区橡树 */
    advNewlandFoot, advNewlandFootStats, /* W4-03 坡脚补平项(表 RIM-F R4) + 只读迭代计数面 */
    advEdgeFrame, /* W1-03 带帧(南 W1-03/东 W1-04 已接线; 北/西映射同体, W1-05/06 消费) */
    ADV_QUEST_CHECK_T, ADV_QUEST_TITLE, ADV_MINE_TALLY, ADV_QUESTS, advUnlockQuest,
    ADV_CHEST_SLOTS, ADV_CHEST_START, ADV_CHEST_PER, ADV_CHEST_TIERS, advChestNext,
    advChestCapacity, advCountChestEdits, advChestPut, advChestTake,
    ADV_WEAR_WARN_AT, ADV_BAG_FULL_BUFFER, ADV_BAG_CHECK_T, advWearWarn, advBagFullStep,
    advBreakToolText, ADV_HOME_CD, advHomeReady,
    ADV_BED_MOB_R, ADV_SLEEP_FADE, ADV_SLEEP_HOLD, ADV_SLEEP_TOTAL,
    advSleepCheck, advSleepStep, advBedSpot,
    ADV_LANTERN, advLanternStep,
    ADV_TNT_TAP_T, advTntTapStep, advCascadeLedger, advGrowMark,
    advExplodeCells, advTntWave, ADV_HERD_AMBLE_WALK_P, advAmbleStep,
    ADV_PORTAL, advPortalFrame, advPortalFrameX,
    advInPortal, advPortalSiteOk, advPortalExit,
    ADV_DEN_NEST_DOOR, ADV_DEN_GUARD_ANCHOR, /* 黑巢双锚: 涌出点 + 地上守卫家锚(R-10 派生) */
    ADV_NEST_RELOC480, advNestReloc, /* 改造 D3 §10.1 #1: 480-only 巢位重定位增量表 + 取增量缝 */
    ADV_EDIT_SCRAP, advEditScrapRows, advEditScrapIn, advSpawnBuried, /* 改造 D3 §9: 迁位旧址 edits 遗弃 + 载入埋住判据 */
    ADV_NEST_OLDSITE_FLAT_ROWS, advNestOldSites, /* 改造 D3 工程判断: 迁位普通巢旧址压平圆 / 禁树圈(回执 Q 项) */
    advIsDoor, advIsDoorLower, advDoorSiteOk, advDoorTogglePlan,
    advDoorIdsStale, advDoorIdsMigrate,
    advBedSiteOk,
    ADV_WHEAT_GROW, advHoeOk, advPlantOk, advWheatNext, advRipenOk,
    ADV_RECIPE_UNLOCK, advUnlockedRecipes, advRecipeUnlockedNew};
}
