# my-craft-demo · 体素注意力训练游戏

为 6 岁孩子构建的我的世界风格游戏：竞技、解谜、建造玩法，以及基于六维实证范式的专注训练营（详见 MISSION.md）。

## 词条一览（检索索引：只报家门，定义见下文各分区）

- **大分块**（89）: 引擎层（Engine） · 体素模型（VoxelModel） · 流体核心（FluidCore） · 方块级联（Block Cascade） · 场景装填（loadScene） · 世界改动日志（WorldJournal） · 冒险存档 store（AdventureStore） · 存档迁移核心（SaveMigrationCore） · 冒险壳政策缝（AdventureProfile） · 昼夜核心（DaylightCore） · 光照核心（LightCore） · 网格化核心（MeshCore） · 形状核心（ShapeCore） · 贴图图集 · 旋转核心（SpinnerCore） · 距离环（Chunk Rings） · Fx · 热气流（Updraft） · 气流源（Updraft Source） · 篝火 kit（CampfireKit） · 篝火账（Campfires Ledger） · 声音清单注册表（AudioRegistry） · 音频核心（AudioCore） · 确定性随机核心（RandCore） · AudioMixer · SpeechKit · 头顶血条（mkHpBar） · 玩家战斗 kit（CombatKit） · 训练营壳 kit（CampKit） · 模式面板 kit（ModeKit） · 熔炉装配 kit（FurnaceKit） · 放置链 kit（PlaceKit） · 篝火特效核心（CampfireFxCore） · 配对方块（PairedBlock） · SceneKit · 蓝图件库（PrefabKit） · 画质核心（QualityCore） · 触控手势核心（TouchCore） · 相机装置（CameraRig） · 玩家形象（Avatar） · 第一人称手持视图（HandView） · 玩家状态（PlayerState） · 手持物注册表（HeldItems） · 物品核心 · 物品提示（ItemHint） · 使用动作注册表（ItemUseRegistry） · 背包核心 · 装备核心（EquipmentCore） · 穿戴几何 overlay（ArmorOverlay） · 纸娃娃预览（PaperDoll） · 合成核心 · 掉落物实体库 · 像素图标工坊 · 按钮像素图标工坊 · 探险核心（AdventureCore） · 冒险地图 · 竞技场核心（ArenaCore） · 训练营机制核心（CampCore） · 背包壳（Backpack） · 载具（Tank） · 怪物库（Mobs） · 怪物谱系（Mob Taxonomy） · 造型档案（MobLook） · 战斗核心（CombatCore） · 应用层（Application） · 模式注册表（ModeRegistry） · 切换清场（switchMode 兜底） · 城镇地图核心（TownMapCore） · 城镇交互核心（TownInteractCore） · 镇民注册表（TownNpcRegistry） · 镇民锚点表（TownNpcAnchorCore） · 镇民行为层核心（TownNpcBehaviorCore） · 镇民适配器（TownNpc） · 城镇 HUD 决策核心（TownUiCore） · 会话状态机纯核心（TownDialogCore） · 城镇 HUD 适配层（TownUi） · 饥饿核心（HungerCore） · 疾跑政策缝（setSprintPolicy） · 饥饿条心条（mkHungerBar/mkHeartsBar） · 营养语义（ITEMS Nutrition） · 真宝箱分档核心（AdventureLoot） · 真宝箱登记清单（AdventureLootRegistry） · 交界接口表（AdventureJunctionRegistry） · 路网与引导物（AdventurePaths） · 地下分区建场（AdventureUnderground） · 北分区建场（AdventureNorth） · 南分区建场（AdventureSouth） · 核心分区建场（AdventureK） · 地盘标记核心（AdventureTerritory）
- **政策与进度**（5）: 共享背包（Shared Backpack） · 每日预算（DailyBudget） · 训练营轮换（CampRotation） · 儿童时限 · 游玩模式（Play modes）
- **游戏模式**（63）: 竞技场（Arena） · 建造模式 · 坦克演习场（TankRangeMode） · 专注训练营 · 矿洞大扫除（Search Dim） · 回声矿洞（Echo Block） · 矿袋（Loot Bag） · 宝物柜（FocusCabinet） · 图章日历（Stamps Calendar） · 集章里程碑（Stamp Milestones） · 每日体检（Daily Check） · 魔鬼特训（Devil Training） · 训练师村长（Chief） · 数学冒险岛（MathMode） · 数学关卡参数表（MathLevels） · 谜题纯核心（PuzzleCore） · 数学屏流引擎 · 数学情境变体（MATH_CONTEXTS） · 数学图章 · 跳一跳世界轨纯核心（HopWorld） · 数学世界轨（MathWorldTrack） · 摆与搭世界引擎（BuildWorld） · 世界轨驱动器（WorldTrackDriver） · 怪物指挥官（RobotMode） · 下界冒险（NetherMode） · 下界传送门（Nether Portal） · 探险模式 · 传送门阵 · 格内细件（Detail Blocks） · 边缘传送（Edge Transit） · 触发线（Edge Trigger Line） · 边缘几何权威 · 扩容倍数（Expansion Multiplier M） · 产线默认档（WT_PROD_SIZE） · 外扩居中（Expand-and-Center） · 分带（Band Generation） · 回程门挪边（Return Gate Relocation） · 白闪变体（Veil Edge Variant） · 大宝箱（Chest Vault） · 牧场（Livestock） · 铁傀儡（Iron Golem） · 生态恢复（Eco Recovery） · 体验馆 · dev 模式（DEV） · 指令模拟器（RobotCore） · 棋盘世界宿主（RobotWorld） · 怪物巢穴（Den） · 困困僵尸（sleepy_zombie） · 荆棘仔（thornling） · 地盘标记环（Territory Ring） · 保留区（Keepout） · 维度规格（ADV_DIMS） · 小镇维度（Town Dimension） · 副本素材（Den Assets） · 刷怪核心（AdventureSpawnCore） · 滑翔翼 · 滑翔状态 · 篝火（Campfire） · 乘流 · 燃尽（Burnout） · 熄灭态 · 烫伤 · 过渡页（Transition Page）
- **玩法时间预算**（2）: 每日儿童时限（每日预算 DailyBudget） · 家长加时（play_extra_save）

## 语言

### 大分块

**引擎层（Engine）**:
不含玩法与政策的可复用底座：体素模型、物理、网格化渲染、输入、特效、场景搭建工具。引擎不知道任何具体玩法。
_Avoid_: 底层、框架、核心库

**体素模型（VoxelModel）**:
方块世界的数据与规则：存取、碰撞、物理、射线。不含渲染——渲染是它之上的 adapter。物理段含滑翔分支（滑翔态唯一权威，见「滑翔状态」词条——滑翔绑定写面归 physics 自身+setGliderEquipped 意图入口，模式层零直写，glider-spec §5 红线 1）。
_Avoid_: 世界数据（仅指 Map 本体时可用）、引擎核心

**流体核心（FluidCore）**:
引擎层纯核心（js/fluid-core.js，零 THREE·零 DOM·有单测）：MC 液体的计划刻模拟——每格 `{源?, 水位 0-8}` 存**并行水位面**（voxel.js 的 fluidLv，与 worldCells 同布局，ADR 0004；编码沿用 MC liquid_depth：0=源、1-7 流动渐弱、8=下落柱，渲染高度=水量/9、上方同流体=整格）。队列按排程序（入队序）驱动、零墙钟——同编辑序必同终态（确定性重放红线）；步进=非源先重算水位（断供→消退）→ 下落优先（不耗水平距离）→ 坡向寻路侧铺（四方向 4 步内找洞取最短，只朝最低方向）；流入目标结算：异流体→混合表（圆石/石头/黑曜石）、thin→冲毁（掉落归装配层）、空气→源再生判定（水可成源=无限水，岩浆不可）。界外一律不可流入（世界底/图界不渗透）。装配在 world.js（编辑挂点与方块级联同面 / pumpFluids 每帧计划刻泵 / activateFluids 装场全场激活 / setFluidEditSink 模式存档账本缝）；玩家水内物理（浮力/溺水/岩浆伤害事件）在 voxel.js physics，HP 结算在模式层。参数表 config FLUIDS+FLUID（水 5 ticks/7 格、岩浆 30 ticks/3 格全球一套）。设计权威 docs/liquid-design.md（附录 B 逐条登记与 MC 的差异），调研底座 docs/mc-liquid-research.md。
_Avoid_: 流水系统/水物理（散称）、把水位编进方块 id 段（已否决的候选，见 ADR 0004）

**方块级联（Block Cascade）**:
编辑后世界自洽的引擎能力（js/cascade-core.js 纯核心 + world.js 两编辑入口装配，设计权威 docs/block-lifecycle-design.md）：破坏方块后依身份旗标连锁结算失撑方块——原木组件**接地判定**与**树桩连带**（被移除原木正下方同柱残段一并倒——砍任何一节=整树倒，横向结构脚下非同柱不受牵连）、树叶失依而落（taxicab 4 内无原木）、thin 依附块随底座脱落（wall 旗标薄块额外认四水平实心邻为支承，取向从邻块派生不存档）、沙子/TNT **重力下沉**（连续段整体下移=移动语义，落沙砸碎沿途依附块、穿水沉底，放置半空即落；TNT 2026-12 用户票入列——支撑被炸/挖掉即下沉，**点燃引信坐标随级联移动**：随迁缝模式层各一份，建造 buildFusesFollow 吃爆炸/挖放两处级联清单、探险 advFusesFollow 挂 place-kit applyCascade 的 onCascade 注入缝四路径收口，漏迁=引信旧坐标空烧永不爆）。**身份原则**：判据只读 config BLOCKS 旗标（fell/need/thin/fall/wall），不含位置/模式条件；触发面=破坏全旗标、放置仅 fall（原木/树叶/thin 放置永不触发——建造装饰保护）。**世界卫生清扫**：探险 init 重放 edits 后全图治愈既有浮空违例（孤儿叶/悬浮树/浮沙/悬空依附块；不动点迭代、逐块记 edits 幂等、静默无掉落——装场期迁移不是游戏事件），建造模式不清扫。破坏入口三件套：editBlock（单格，挖除反馈碎屑）、editBlockDirty（单格免逐格收口，坦克炮击批量链）、editBlockBulk（多格一次结算，建造 TNT 聚叠爆专用——光场 updateBulk 合并区域重算取代逐格 841 列重扫，空气/免疫格不入结果）。editBlock/editBlockDirty/editBlockBulk 返回级联清单——{x,y,z,id}=移除（掉落/任务照常），带 to=移动（方块存活，**记账必须两格**：原格 0+落格 id，触发格先记移动后记，漏格/错序重进即错位）；引擎只报事件，掉落/记账/话术是模式政策；观感为纯 overlay（落块 Fx.fallBlock/碎屑），数据永远即时结算（确定性重放红线）。
_Avoid_: 倒树系统（树只是第一个消费者）、物理引擎（无刚体无连续力学）、把级联政策（掉落/任务）写进引擎

**场景装填（loadScene）**:
world.js 渲染 adapter 的建场 seam：loadScene(buildFn) = 清场 → 批量建 → 收尾入队一步到位。"建完必须 rebuildAll 否则整场不可见"的收尾纪律收在 seam 里（曾有模式漏调，进场一片天蓝）；收尾是渐进的——全部区块按距玩家距离入铺满队列（近处优先），由 pumpRemesh 每帧按预算构建，进场先见脚下、远景数帧铺满。清场幂等。编辑管线同理由 pumpRemesh 自动收口脏区块——漏调 flushDirty 最迟下帧入队，不再永远不可见。
_Avoid_: clearWorld+build+rebuildAll 三连（历史惯用套路）、手动 flushDirty（即时提交的可选优化，不再是必需）

**世界改动日志（WorldJournal）**:
应用层纯核心（js/world-journal-core.js，零 THREE·零 DOM·槽/世界写入口/时钟全注入，有同名单测）：体素世界「玩家改动账本」的存档深接口——edits 差异账记账（`"x,y,z"→id|{id,lv}`，逐格最后写赢）、脏标、5s 节流落盘（墙钟口径）、关页兜底（pagehide 同步写）、双通道重放（流体格 `{id,lv}`→setBlockRaw+setFluidLv 两笔，裸值→方块一笔）收进 `mkWorldJournal(slot, opts)` 工厂；档形政策全经 opts 注入——payload 装档（探险六键 pos/hp/furnaces/livestock/dayTime/netherEdits〔末键=下界分桶〕；建造 scene+按场景分桶）、onFlush 伴随联写（背包/任务档在主档后）、overSize 超限守卫（建造 190KB toast）。R5 重放界检查：重放入口带可注入界谓词 `opts.inBounds(x, y, z)`——界外键整条拒绝+计数留痕（返回被拒条数，≥1 时 warn 一次带首条样本），不静默写进世界；界外键留在账本里照常写回不丢，缺省不注入行为零变化。`fluidCell(id, lv, blocks)` 是流体格编码判据的唯一权威（fluid 旗标→`{id,lv}`，lv0=源；其余裸 id，旧档零迁移）。消费方只剩缝上的适配器：探险的站点缓存/挖炉退包留在 advMarkEdit 顺路做，建造的分桶 `{sceneId: Map}` 经「当前桶换装 journal.edits」吸收。互锁红线：同一份 edits（含流体格）经两形状适配器重放后世界状态必须一致（test/world-journal-core.test.js 对症断言）。
_Avoid_: advEdits/buildEdits 直接当账本误以为还有模式层实现（历史形态——两份镜像已收编，模式文件里只剩 journal.edits 的引用）、把流体格编码 `(BLOCKS[id]&&BLOCKS[id].fluid)?{id,lv}:id` 誊写回消费方（判据单份在 fluidCell，源文本守门）、在 journal 里写探险/建造任何一方的档形政策（payload 分叉是刻意设计）

**冒险存档 store（AdventureStore）**:
冒险壳四份存档（世界档/任务档/大宝箱档/共享背包）的供给与持久化唯一缝（js/modes/adventure.js 顶层，ADR 0005）：槽供给 worldSlot/questSlot/chestSlot/bag/journal + 世界档语义面 load/mark/touch/flush/tick/pageHide（薄委托且方法体调用期读 advStore.journal——换装实例后触点自动跟随）+ 三份伴生档语义面 loadQuest/saveQuest · loadChest/saveChest · loadBag/saveBag（槽与背包藏在身后，触点只见业务语义）。缺省装配=真档 adapter（SyncDB 三槽+背包壳实例+挂世界档槽的 journal，`advStoreDefault` 是还原锚点）；体验馆经 showroom-core 的 mkShowroomStore 整体换装全内存 dev store（零键字面量、落盘面全丢弃、mark 正常——edits 活内存账本）。**换装单位**：journal 的槽是 mkWorldJournal 构造期闭包持有——换世界档=换 `advStore.journal` 整实例（内存槽喂同一工厂即得 dev 版，不为 journal 造第二份实现）。直调口径（缝头注释登记）：「何时落盘」的决策点全走缝；edits 遍历/换桶/replay 是世界账本机械操作，触点直取 `advStore.journal.X` 同样动态跟随。
_Avoid_: 把四份档的读写散写回行为函数（历史形态——24 个函数 28 处触点已收拢）、为 dev 造第二份 journal 实现（槽注入即得）、绕过缝直碰槽与背包实例、cleanup 时不还原真档缺省（dev 装配会渗进下一个模式）

**存档迁移核心（SaveMigrationCore）**:
应用层纯核心（js/save-migration-core.js，零 THREE · 零 DOM · 有同名单测）：世界档随尺寸档换布局时的坐标迁移唯一权威。档内 `layout {w, d}` 记录自身尺寸档（不记偏移、不记比例）；每次读档对账：记录（无记录＝史前档，读作 160² 内容坐标帧）≠ 当前布局 ⇒ 全部坐标键平移 Δ＝o(当前) − o(记录)，y 不动（K＝1 无换算）；相同 ⇒ 不动。interface：`SaveMigration{stamp(cur) · adv(sv, cur) · build(sv, cur) · ADV_KEYS}`。逐键盘点的权威（探险档八坐标键 / 十非坐标键〔含 hunger-system 并入的饥饿三值〕，建造档 edits 分桶），决策全文 docs/adr/0026-save-migration-strategy-a.md。
_Avoid_: 存档格式升级（那是 mkSaveSlot 的版本链；布局迁移不挂版本号）、把偏移 o 或比例写进档（0023 决策 1 / 0026）、在 advStore / journal / init 层做对账（体验馆 dev store 的内存档没有记录，会被二次平移）

**冒险壳政策缝（AdventureProfile）**:
冒险壳政策点的唯一读取面（js/modes/adventure.js 顶层，冒险壳统一 U2，ADR 0005）：death（'home' 切图回出生点｜'inPlace' 原地满血复活）· sleepWakeSetsSpawn（睡醒设床边出生点开关）· nightLay(dt)（夜怪铺法：缺省环带节拍 advNightLayRing——T11 起 home 图按落点邻接带主题换怪种〔advEdgeThemeAt 判据 + ADV_EDGE_NIGHT_POOL 池表，东带与腹地 home 同池；CAP/节拍不动〕｜体验馆入夜上沿固定点位、边沿状态自持）· speak/sfx/toast（媒体三通道——壳内直接调用点全量经薄包装 advSpeak/advSfx/advToast 路由）· stationAlwaysOpen/hiddenRecipesOpen（合成站点门禁与隐藏配方）· leftoverDrops（满包余量掉地上拾回｜静默丢弃，三处余量一个实现 advLeftoverSpawn）。缺省值 = 现行冒险行为**逐字等价**（`advProfileDefault` 是还原锚点）；体验馆整体替换为 dev 政策值（D5 拍板保留项：原地复活/床边无出生点/固定点位夜怪）。kit 装配在脚本加载期而换装在 init 前——station 传函数、allow 用 getter，调用期动态求值，换装即生效。
_Avoid_: 往壳里加政策分支不经缝（历史形态——死亡切图/睡醒出生点/夜怪铺法三处焊死在编排函数里已拆）、把编排当政策参数化（update 喂序/onMouse 使用链是编排契约不是政策，两侧同一份）、给内部相位逻辑建缝（维度门禁等 dev 同行为的不设缝）

**昼夜核心（DaylightCore）**:
引擎层纯核心（js/daylight-core.js，零 THREE·零 DOM，有单测）：MC 同表的一日 24000 tick 时间轴与全部派生量的纯函数单一权威——advance 时间推进回绕（dt 秒 ×20 tick/秒，一日回绕）· skyDim 天空暗度折线（0..11，DIM_KEYS 五点分段线性：正午 0→夜 11→次日 0）· isNight 夜晚判定（[13000, 23000) 简化口径，MC 精确值 13188/22812——差异 #15）· internalSky 内部天空光（遮挡列天空等级随时间再衰减，负值钳 0）· renderBright 渲染亮度（三锚点拟合，差异 #14）· skyTint 天空染色与 skyColor 天色（白日↔月光蓝/深夜蓝按 skyDim/11 插值，黄昏橙不做）· sleepWindow 睡觉窗口（精确 tick 界 SLEEP_A/SLEEP_B 入常量表、不经折线派生；2026-10-28 床时钟改版后消费方缺位，函数保留备用）· clock 族时钟拨盘（clockSnap 吸附 CLOCK_STEP=500 tick=游戏内 30 分钟 / clockDelta 前进账〔表盘语义「下一次到达该时刻」，同刻=24000〕 / clockPhase 相位四段〔白天/傍晚/夜晚/清晨，断点=DIM_KEYS 转折 tick〕 / clockLabel HH:MM 文案〔tick 0=06:00〕——2026-10-28 床时钟改版入列，拨盘 UI 在壳）· nightGlow 夜灯亮度因子（0..1，自发光面片载体的 dusk/dawn 渐变窗读数面——dusk 随天暗线性渐亮 0→1 →夜稳恒 1 →dawn 随天亮线性渐熄 1→0 →其余熄稳 0，窗端点四断点连续无跳变、窗内线性禁瞬亮瞬灭；断点读 DIM_KEYS 零新常量零新魔法数，消费方 world.js 夜灯注册缝 registerNightGlow〔基色快照 + 50 tick 比较键广播〕——夜间氛围定稿 §3.b/§5-E3）。常量表 DAYLIGHT（TICKS/CLOCK_STEP/NIGHT_A/NIGHT_B/SLEEP_A/SLEEP_B/DIM_KEYS）。数值权威 docs/mc-daylight-torch-design.md §2（MC 数值依据 docs/mc-daylight-torch-research.md）；消费方 world.js（场景驱动：天色/雾/日光强度/日月轨道）/main.js（主循环推进）/modes/adventure.js（dayTime 存档与 HUD 时段行/床时钟拨盘）——时间何时推进（暂停不推进）、何时入夜刷怪是模式政策，核心只算数。
_Avoid_: 昼夜系统（散称）、把折线/窗口判据散写回消费方（派生量语义单份在这里）、在核心里碰 THREE/DOM（场景接线在 world.js）

**光照核心（LightCore）**:
引擎层纯核心（js/light-core.js，零 THREE·零 DOM，有单测）：MC 双通道体素光场的算法唯一权威（docs/mc-daylight-torch-design.md §3）——方块光（六邻 BFS 逐格衰减）与天空光（列顶直灌至首个挡光块，横向/向上每格 −1，垂直下落不衰减）；挡光规则 opaque=实心且非玻璃（玻璃/水/薄块/十字片全透光，差异 #7），挡光格两通道恒 0、唯光源格例外（MC 灯口径）。interface：mkPolicy(BLOCKS)→{lightOf · opaque}（config 派生装配一次，world.js 与单测共用同一装配防两份漂移）· computeAll（全量：装场一次写满）· updateEdit（增量：方块通道增/撤两趟 BFS；天空通道 x±14 × z±14 列带区域重算，返回脏格包围盒供脏盒记账；保不变量「增量累计 === 全量重算」）· updateBulk（批量增量，TNT 聚叠爆 seam：edits 平铺账一次合并结算，天空通道变化列包围盒 ±14 列带一次重算取代逐格重扫——满簇数千格逐格重算是大爆卡顿根因，同一 ≤14 横传论证；world.js editBlockBulk 装配消费）。光场契约：sky/block 为 Uint8Array(W·D·H)，布局 idx=(y·D+z)·W+x 与 voxel.js cellIdx 同式（布局即契约），updateEdit 读写一体（撤光必须读旧值）；光场存储在 voxel.js，经 packChunkData 光照圈喂网格化核心烘 aSky/aBlock 顶点光。逻辑亮度=max(internalSky, blockLight) 是消费侧口径，本核心只产出两个独立通道；依赖零全局（read/W·D·H/BLOCKS 全部参数注入）。
_Avoid_: 光照系统/光照引擎（散称）、把传播/撤光算法写进 voxel 或 world（算法单份在这里：存储在 voxel、烘焙在网格化核心、场景接线在 world）、光衰减与挡光判据散写第二份（mkPolicy 是唯一装配缝）

**网格化核心（MeshCore）**:
区块数据 → 顶点裸数组 的纯变换（js/mesh-core.js，零 THREE · 零 DOM，有单测）：全细节四通道（实心/玻璃/TNT 贴图/贴图图集——atlas 布局经 opts.atlas 注入，与 tntTiles 同惯例，未注入时入集方块回落纯色通道）。输入是体素模型的 packChunkData 打包（含邻块边界圈供跨区块剔面），hashRand 由调用方注入——同一份代码在主线程（同步兜底）与网格 Worker（http 服务主路径）里运行，布局即跨线程契约。
_Avoid_: 网格生成器（散称）、把 THREE 装配混进纯核心

**形状核心（ShapeCore）**:
引擎层纯核心（js/shape-core.js，零 THREE·零 DOM·加载零副作用，有单测）：方块 id → 格内盒的几何唯一权威（T-W6a 拆解件 §2，ADR 0028 D2）——格内细件的碰撞盒（格单位 AABB 列，物理/射线/实体贴地读）与视觉部件（px/16，渲染读）两套盒加形状谓词（列顶高/顶面齐格/整面遮挡/栅栏连接）全在这里；调用方只需知道「给 id，还你盒（或谓词）」，朝向旋正（楼梯 facing 0北1东2南3西）、栅栏连接拼装（连接现算零存储，links={n,e,s,w}）、px↔格换算都藏在后面。interface：mkPolicy(BLOCKS)→{isDetail · boxesOf · partsOf · topOf · topFlat · occludesUnitFace · connectTo}（config 派生装配一次，world.js/单测共用同一装配防两份漂移；resolvePlace(hit,heldId,yaw,get,opts) 已随 C9 扩入——放置解析纯函数：命中面+手持细件基准 id → 落点与最终 id {x,y,z,id}／null（拒放），半砖半位、同材质补半叠整块（判据=命中块 slab 且顶面且手持同族 slab，纯解析不建模遮挡、无「上格空气」前提）、楼梯朝向四向取整（桌面=前向 (−sin yaw,−cos yaw)，触屏且水平距离>2 格取向=人物→命中点方向）、覆盖放置、越界与目标非空拒，blocks/world 经 opts 注入，两条放置 adapter mode-kit.editHit 与 place-kit.tryPlace 共用；rayBox 已随 C7 形状感知射线扩入——AABB 射线求交单函数，命中 {t, face}／未命中 null，盒内起步 t=0·face 全零）。「结构即 id」（ADR 0028 D1）下形状身份只读 BLOCKS 的 shape/facing/parent 字段；非细件（无 shape 行，含叠成整块 85/88）一律缺省整格零特判；栅栏碰撞满格脚印高 1.75（裁决⑨，越格件高出本格 0.75）。依赖零全局（BLOCKS 经 mkPolicy 参数注入，浏览器/vm/Worker 三域可装载）。
_Avoid_: 盒表数字进 BLOCKS（config 是数据表不是算法，几何与读它的算法分家）、把形状特判散写进 voxel/mesh（两套盒唯一权威在这里）、把叠成整块当细件（无 shape=普通整块行，渲染/碰撞/挡光/剔面零特判）

**贴图图集**:
程序化 16×16 像素画风方块贴图的图集（js/texture-atlas.js，引擎层）：新方块 36~50 全量（四矿嵌斑/草丛/耕地/麦四阶段/工作台/熔炉/火把/树苗/黏土）+ 存量基础方块升级款（草顶/泥土/石头颗粒/圆石/苔石/木板缝/木头年轮树皮/树叶孔洞/沙子）+ 黑巢地上件（黑曜石/发光岩——2026-10-30 巢穴观感票，此前纯色兜底是「黑巢读不出黑」的根因；门面/熄门不入集——贴图三试三否已回退，见「怪物巢穴（Den）」）+ 副本战利品宝箱（71 红金双格·2026-10-30 二批，den-nest §7.5；72 低档奖励箱复用同格——同日三批 D18，零新增画师格位）+ 远古残骸（73 螺旋纹整格·装备系统 T7，docs/equipment-design.md §2.3——暗棕斑驳底+同心方环亮带，正典残骸观感）+ 覆雪树叶（74 雪盖针叶整格·世界边界 T12，docs/world-edge-design/north-spec.md §11——松针深绿底+白雪覆盖大部，北带落雪杉冠盖件：need 与树叶同口径，树倒冠雪随冠消散）+ 冰（56 冰裂纹整格·世界边界·T8，G3 走查拍板 2026-11-07——淡蓝冰底+深蓝裂纹折线+霜斑高光，北带冰湖缘/山足冻舌/雪原冻湖共用；原 glass 纯色半透在雪原读作「脏渍」，入集随手摘 glass 旗标走 74 同款标准不透明通道）+ 篝火存档格 62~67（v1.0 全脸两格 62/63+v1.9 分面四格 64~67——T-C13 v1.10 起作废存档不删，存档六测守着「存档不删」政策）+ 篝火几何建模九格 68~76（T-C13-R1 v1.10：原木端面 68/皮侧 69/炭堆燃顶 70·燃侧 71/熄顶 72·熄侧 73/焰帧 74~76，燃熄成对 fallback=70↔72、71↔73；经 layout.tiles[81]/[82] 部件表接线 {logEnd,logSide,top,side} 喂 MeshCore 多部件几何，count=77），像素全部自绘（零外部素材，MC 观感语言逐块手调）。像素先写进纯数据缓冲、画布只是惰性壳——Node 可逐像素直测；噪点/斑点用种子化伪随机，同 seed 同图（重进世界观感逐像素一致）。layout（方块 id→格号）是网格化核心的 UV 契约：经 opts.atlas 注入（与 tntTiles 同惯例），Worker 侧 importScripts 共读；未入集方块（水等玻璃透渲件与未升级存量）仍走 faceColor 纯色兜底。interface：layout / count / paintAll / tileUV / makeCanvas。
_Avoid_: 材质包（那是外部素材，这里全部程序自绘）、把图集布局散写在渲染层（layout 是唯一权威）

**旋转核心（SpinnerCore）**:
引擎层纯核心（js/spinner-core.js，零 THREE·零 DOM·有单测）：镇内场景匀速旋转体的注册表唯一权威（ADR-0011 增补①, PO 亲裁破例件）——register（条目 {mesh, axis, period, phase}：axis ∈ x|z 轮面竖直、period 秒钳 ≥1s 下限（快旋破「祥和无威胁」节奏口径）、缺省 5=4-6s 设计带中点、phase 0..1 绕回）/tickSpinners（dt 折算圈数写 rotation[axis]=phase·2π；消费在 main.js 帧循环 pumpFluids 邻行一行, 暂停冻结=不喂 dt, 同 fluids/昼夜口径）/drain（清场排空交引用, scene.remove+dispose 归消费方 dims）。范围护栏：只此一件旋转体（风车叶片单 mesh, TIDEA-01——几何半边在 adventure-dims-core mkSpinnerMesh：PrefabKit.spinnerOf 差分查叶片组件 → 单 BufferGeometry 烘焙面亮度 MeshBasicMaterial vertexColors, 仓库零灯光, 云朵 Basic 同款先例）, **不开通用动画系统**——无缓动/无插值/无多类型注册面, 第二件旋转体须再过 PO。
_Avoid_: 动画系统/动画引擎（泛化称呼——本核心只「注册表+tick」两件事）、把缓动/插值塞进来（匀速恒转速是设计口径）、第二件旋转体不过 PO（ADR-0011 增补红线）
**距离环（Chunk Rings）**（2026-11-07 已退役，词条保留作历史索引）:
旧机制=近实远虚的渲染预算分配（曾住 world.js，参数曾挂 config 的 VIEW）：环心=玩家（驾驶中=坦克）——全细节环内实时构建完整网格，LOD 环用降采样粗网格（成本 ~1/lodStep²），更远卸载（GPU 释放、体素数据保留、走近重建）；低核触屏档（IS_LOWCORE_TOUCH）环半径收紧 full/lod 8/15→6/10。**2026-11-07 用户实机拍板全局退役**（docs/world-edge-tickets.md T14）：探针实测 10×10 chunk 小图上桌面档 full 环 8 chunk 近乎覆盖全图——LOD 收益趋零，代价是跨区块批量形态翻转（沙漠图北→南一趟 158 chunk·次、单批最大 100 chunk 整图重排，原地晃动同触发），正是「雪地/沙漠斑驳块走动疯狂闪动」的根因②，拍板原文「如果你为了边界交互处好看用了什么特殊技术的话，我建议放弃这种方式」。现行语义=**全图全细节常驻**：每 chunk 只建 full mesh（四通道），进场经 rebuildAll 渐进铺满（近处优先）后全部驻留，不随距离卸载/降级；meshGen+token 防陈旧响应与编辑重建走 Worker 的管线不变。环半径分档随退役消失（IS_LOWCORE_TOUCH 只剩 DPR 上限一处消费）；全细节常驻的内存上升预期数十 MB，iPad 实机复验归 T10。
_Avoid_: 近实远虚/环形态机/fullChunks·lodChunks·lodStep（旧机制与死参数——2026-11-07 退役，复活须先立票）、把铺满队列叫环队列（历史名——ringQueue/ringQueued 已更名 fillQueue/fillQueued）

**Fx**:
特效的唯一入口：爆炸组合、冲击波球、闪电弧（arc）、落雷（bolt，盒段拼装的粗闪电）、碎块、震屏。条目形状与动画是它的 implementation，调用方不可见。
_Avoid_: effects 数组、震屏变量（那是内部状态）

**声音清单注册表（AudioRegistry）**:
游戏声音清单的唯一权威（js/audio-registry.js，纯数据+纯函数，有单测）：SFX 条目 `kind → {file 样本 + synth 合成回退, g/gTouch 双端增益, prio 抢占优先级, coolMs 同类冷却}`、BGM 曲目表（file/mood/g/durMs——durMs 是判曲毕的唯一依据）、主菜单情绪 MOODS（仅 `menu: 'calm'` 一键——各游玩模式的情绪唯一权威在 mode-registry 各行 mood 字段，镜像键已删）。标 file 走样本、无 file 或加载失败自动落条目内 synth——file 与 synth 互锁「永不哑」（A2 的「二选一」口径已作废）；TNT 下线死键（引线嘶声/铁门/水花）不迁入。加一种音效 = 这里改一行数据，播放器不自持清单；手滑防线在 test/audio-registry.test.js：扫 js/** 全部 `sfx('…')` 字面量 ⊆ SFX_KINDS 键（漏登记即红）、素材文件存在且 assets/audio/CREDITS.md 双向覆盖（正向=注册表引用必记载，反向=目录内文件漏记即红）。
_Avoid_: SFX_DEFS（历史名——effects.js 的音效段自带合成定义表，已迁入并降级为条目内回退）、音效表/曲目表（散称——三张表同属一个注册表）。扫描面注（T-C11 翻新 2026-11-17）：守门正则扩罩 `advSfx('…')`——冒险壳媒体三通道薄包装（speak/sfx/toast 全经 advSpeak/advSfx/advToast 路由，AdventureProfile 词条）路由的字面量与 sfx 直调同权纳入扫描，扫面 62→104 处，漏登记即红口径不变。

**音频核心（AudioCore）**:
音频系统的纯决策核心（js/audio-core.js，零 THREE·零 DOM·零全局可变依赖，时间与随机由调用方注入，有同名单测），藏住「何时允许一声 / 何时起停音乐」：mkVoiceGate 发声准入——活跃数未满放行（触屏 ≤8 / 桌面 ≤12）、满员时新声 prio 严格大于最老活跃声才抢占（victim 恒为最老、供停声）、同类冷却窗内忽略；mkMusicDirector BGM 稀疏调度状态机——tick 吐 start/stop/gain 纯数据事件（解锁后 5~30s 起曲、曲毕随机 60~180s 静默、换情绪 1.2s 淡出后 15~45s 起曲、同 mood 续播不打断、duck 让路）；mkVolState 音量滑杆状态（baseline() 双端基线快照是装配层取基准的统一口径）；musicBusTarget 音乐总线目标换算——duck 让路只降不升（上限 0.08，不把压低/静音的总线抬响）；AUDIO_MIX 儿童保守响度常数表。WebAudio 节点的真实启停不在此——在 AudioMixer。
_Avoid_: 限声器/调度器（散称——准入与调度是两个工厂一个核心）、把决策逻辑写进 audio.js（那是执行层 adapter）

**确定性随机核心（RandCore）**:
全仓种子确定随机的唯一实现（js/rand-core.js，引擎层纯核心，零 THREE·零 DOM·有单测）：mkRand 同常数 LCG（seed 缺省回落 Math.random 的既定口径——不回落则首步 NaN、掉率虚涨 100%，NaN 回归防线）；shuffle 非突变拷贝式 Fisher–Yates（rnd 注入，入参不动、返回洗好的新数组，原地用法赋值回原变量）；seedAt 索引派生（base*7919+i*101+(j||0)+13，j 缺省 0——关卡/小节种子统一口径，2026-10 归一三套历史公式：math.js 的 i*7919+13、math-track.js 的 i*7919+si*101、math-build-world.js 的 seed*31+idx*101+7）；childSeed 从父随机流派生子种子（值域 [0, 2147483646]，喂给 PuzzleCore/BuildWorldCore 等以 seed 为入参的生成器）。interface：mkRand(seed?) · shuffle(rnd, arr) · seedAt(base, i, j?) · childSeed(rnd)。
_Avoid_: mkLootRand/mathLootRand/mRand/pzSeed/shuffleArr 等各文件本地副本（历史名——五份 LCG 四份洗牌已归一）、把派生公式散写回消费方

**AudioMixer**:
js/audio.js 的引擎层门面，全部声音的唯一出口：AudioContext 生命周期（手势解锁、interrupted/回前台恢复、挂起不排队）、双总线音频图（音效/音乐分账，触屏音效前置 ~160Hz 高通——音乐低频是内容不滤）、样本懒加载缓存与合成兜底解释器、坦克引擎嗡鸣、MusicDirector 事件流到真实节点的执行、duck。interface：`AudioMixer{sfx, engineHum, setMood, setMusicVol, setSfxVol, duck, tick, preload}`；全局 `sfx(kind)`/`engineHum(level)` 签名不变（60+ 调用点零改动）。决策在音频核心、清单在声音清单注册表，本门面只装配与执行。
_Avoid_: effects.js 的音效段（历史归属——sfx/engineHum/unlockAudio 原住在那里，A4 已整体迁出，effects.js 只剩视觉特效与 toast）、音频系统（散称）

**SpeechKit**:
全游戏共用的语音 interface：speak 与 cancel。声音挑选与播报策略收在它的 implementation。
_Avoid_: focusSpeak（历史名——语音已不属于专注子系统）

**头顶血条（mkHpBar）**:
玩家战斗 kit 的血条深接口（C6-T3 自 mode-kit 迁入 js/combat-kit.js）：canvas 贴图 Sprite，update(hp,maxHp,x,y,z) 惰性建条、血量变化才重绘（逐帧纹理上传是移动端掉帧源），可选 visible() 回调控制显隐（能力面保留；历史口径「下界只在下界显示」已随下界模式退役）；dispose 收网格与纹理。曾为下界/探险两模式的同形实现归一，2026-10 下界并入探险后唯一消费方是探险——上界/下界两相位恒显，模式层只喂血量与世界坐标。
_Avoid_: ensureHpBar/updateHpBar（历史名——两模式各自的内联实现已撤）、把它留在 mode-kit（战斗 vocabulary 已归 combat-kit）

**玩家战斗 kit（CombatKit）**:
应用层装配（js/combat-kit.js，THREE/DOM 惰性，有契约单测）：玩家战斗壳的归一，现消费方 = 探险（下界并入后唯一玩家战斗消费者）+ 坦克演习场（仅击杀观感）——mkFighter 玩家战斗实体（MobCore 状态字段 + 政策注入）、mkHurtAlarm 受击提醒（账本同步 + 音 + 闪红 + 震屏 + 3s 话术节流，节流自持）、mkMelee 近战（准星锥门槛可选/swingOnMiss 无目标也出手口径/swingAction 弓占同一冷却轨道、冷却自持、伤害函数/耐久磨损/击杀经注入）、mkArrows 箭矢管线（一实例一弹种：发射 leadAim/沿准星 → 战斗核心 stepShot 步进 → 命中政策回调，弹数组与 geo 缓存自持）、killBurst 击杀观感（碎块 + 计数 toast + 尾回调，动词可注入）、resetFighter 复活五字段不变量、mkHpBar。interface：`CombatKit{mkFighter · mkHurtAlarm · mkMelee · mkArrows · killBurst · resetFighter · mkHpBar}`；行为面由 adventure-mode 既有断言兜底（interface 即测试面）。。
_Avoid_: getPEnt/advGetPEnt/netherOnHurt/advOnHurt/netherShoot/advShootArrow 等模式内联实现（历史名——已归一至 kit 实例；nether* 前缀各名已随下界模式退役）、把怪物 AI 骨架塞进来（激怒/归巢/飞行/封顶/供怪五维策略差异留模式层）、战斗冷却/节流状态放回模式顶层（kit 自持，update 只喂 tick）

**训练营壳 kit（CampKit）**:
应用层装配（js/camp-kit.js，THREE/DOM 惰性，Node 测试可安全加载）：focus/math 两训练营模式壳机器的收编地——两模式 ≈500+ 行换前缀镜像复制的归一（拍板记录见 docs/camp-kit-unification-design.md），家族差异全经工厂入参注入：budget 预算访问器、f-/m- DOM 前缀（CSS 契约不变）、defaultOrigin 缺省飞行起点、onFull 满包回调、badge/awardIcon 两道观感缝。T1 战利品回路：mkCampTicker 训练时长 ticker（每秒 accrue 实际毫秒 + 单拍钳制 2s——只认连续在场的真实训练时长，后台挂机不灌入每日预算；start 幂等/stop 复位）；mkLootHud 矿袋战利品 HUD 一实例一家族（grantIntoBag 经 CampCore.grantLoot 入包且入包即 save〔ADR 0002〕、满包每关至多一次 onFull、noteTap 飞行起点、fly 贝塞尔弧线飞入、addSlot 落袋并槽计数、recapHtml/runRecap 结算列队回顾、begin 每关会话开张、clear 清场；会话状态自持实例）。T2 图章仪式：mkStampRites 一实例一家族（calendarHtml 本月日历条——当日 min/big 章线、30 章金章常驻；awardHtml 授予仪式块——有图文本包进 {p}-award-text；wirePicker 三选一图案选中即写档+sfx+TTS 读章名；firework 一次性 CSS 粒子；kindOf 损坏存档回落家族缺省章；章白名单/章名表/日期键/计数/写档/根容器访问器全经 opts 注入，数值表留各自 levels）。T3 面板件：mkParentGate 算术门一实例一家族（两随机数∈[5,9] 加法、干扰项 ans±1..3 下限钳 2、与正解恒不撞、经 RandCore.shuffle 洗牌；答对 onPass 开面板/答错 onFail 零羞辱静默回落；渲染经 screen 缝、按钮查询范围经 scope 缝注入）、sparkSvg 迷你折线（数值域 max=100(focus)↔1(math) 与空态文案经 cfg 保真）、downloadCsv（BOM+Blob+click+5s revoke 仪式件，行构造留家族面）、mkSettleBits 结算件一实例一家族（starSpans 三星行、popStars 逐星 pop、armAuto 自动续程计时——时长 4000(focus)↔4500(math) 经 autoMs 保真且可逐次覆盖、clear 供换屏与 cleanup 收口）。T4 壳骨架：mkCampShell 一实例一家族（ensureRoot 惰性建根——根级 pointerdown 可经 onRootPointerDown 缝自记、bindRoot 回写模式层根变量〔mathRoot 是 math-world/track/build-world 三处直读的跨文件契约〕、screen 挂屏——换屏清自动续程 + onScreen 钩子 + headerExtra 屏头附加缝 + 返回钮接线、exit/init/cleanup 骨架——init=建根→initPre→显示→收 overlay→共享背包读档〔ADR 0002 重进必重读〕→initPost、**onStop 停止钩子注册表**〔「退出收口权」核心 vocabulary：模式专属停止件自注册，exit 与 cleanup 都跑——挂钩件可达状态恒等〕、存档槽三件套与预算访问器〔saveKey/saveDefaults/saveMigrate/budgetName 注入，SyncDB.slot 同构件〕）；pickLine 话术随机取行件（话术表本体留 modes，全局名 praiseLine/comfortLine/mathPraiseLine/mathComfortLine 是引擎调用契约不动）。interface：`CampKit{mkCampTicker · mkLootHud · mkStampRites · mkParentGate · sparkSvg · downloadCsv · mkSettleBits · mkCampShell · pickLine}`；决策类件有单测（test/camp-kit.test.js），DOM 观感件不直测，行为面由 boot 冒烟 + math-paradigms 流程断言兜底。
_Avoid_: 把两训练营的 HUD/计时/授予复制体当独立实现（历史形态——已收编 kit 实例，模式层家族名是薄委托）、把家族政策写进 kit（段位变率/族池掷骰留各自 levels；连败换路 unlocked 推进 vs 0 星占位是存档政策分叉、今日页/onLevelEnd 结算流程是家族面，均留 modes；focusStreakChimes/focusLootDry 奖励调优专属计数留 focus 模式层）

**模式面板 kit（ModeKit）**:
应用层 shell 服务（js/mode-kit.js，DOM 惰性、假 doc 可注入单测）：服务面向引擎 chrome/HUD/物品面板族的**游玩模式**（竞技场/建造/坦克演习场/探险）——mkMode 模式壳装配（chrome 显隐、每帧 HUD 文本〔hit 由主循环注入〕、触屏动作声明、KeyB 默认暂停、坠虚回最近出生点兜底、onPageHide 关页兜底存档钩子——白名单透传，main.js pagehide 收口分发）、mkHotbar 快捷栏（digit/wheel/点选选块全自动 + 物品槽像素图标+计数+耐久条）、mkMainAct 触屏主动作键（手持感知分派：手持可放置物按下=放置一次且不进连发、空手/工具=打/挖起步连挖）、editHit 挖/放编辑原语（button 0 挖=世界底层 y0 守卫+儿童话术；2 放=placeId 手持感知+目标格空置+不与玩家碰撞三重守卫沿命中面法线落位；返回 {x,y,z,id,removed}〔removed=级联清单〕或 null，存档记账/掉落政策留消费方）、mkHoldMine 触屏按住连挖驱动（250ms/块与桌面单击同路；onHold 起止+每帧 step、准星长按跟随指尖、指空/底层静默；fire(hit) 注入挖路径，桌面不触发）、mkCraftPanel 合成面板（配方书卡片+摆放台+背包格点选搬运，无拖拽；合成两步制：点卡=fillGrid 一键备料、点产出槽执行——单击一发/长按 0.4s 进连做；卡序=刚做过且仍可造→可制造→缺料〔材料尽的灰卡不置顶〕+卡片 DOM 签名复用〔长列表滚动性能，2026-11〕）、mkFurnacePanel 熔炉面板（三槽+进度/燃料条+常驻背包区手动放入：18 主格+9 快捷镜像点击报 onPut 意图，可烧/燃料物亮显、其余 dim；点炉三槽报 onSlot 意图取回/收取——路由与扣加在 FurnaceKit）、mkChestPanel 大宝箱面板（全局账户点选搬运+容量提示行+材料扩容行）、sortInv 整理底座（主格区同项合并）、mkHeldSync 手持感知同步件（调色板+'shovel' 哨兵槽+数字方块/物品槽双路判定〔物品槽经 ITEMS[id].block 映射放置块 id——T-W6b 泛化，数字调色板行为逐字节不变〕+Avatar.setItem+主动作键图标切换——哨兵语义藏实现，消费方只见 isBlock/itemId/sync）、mkMobPicker 选怪按钮组（Mobs.face 头像+名字+families() 谱系分组簇+active 高亮；差异经 opts：headKeys/groupOf/itemTag·itemCls·itemHtml/titleOf）、spawn/lookName/confirmBtn 工具件。三面板（craft/furnace/chest）共用**内部底座 mkPanelShell**（不对外）：遮罩/头/✕/丢弃头钮（onDrop 提供方才有——armed 态点背包格报丢弃意图，docs/bag-and-drop-design.md §1）/背包格区（主格按现容量+9 快捷镜像）双循环/格子渲染/Esc/开合生命周期收编一处，面板=底座+差异段；refresh 语义统一=重画内容不碰开合态（复明归 show）；内部卸载名 unmount（对外成员仍 remove——摆放台槽级取走裸调 remove 不再被同名遮蔽）；摆放堆叠上限经 stackMax；图标/格子/材料 chip 渲染收口 kitIconHtml/kitCellHtml/kitChipHtml；三面板同吐 `cellAt(背包槽号→栈快照)` 只读查询面。mkArmorBar 装备条（装备系统 T5，设计稿 §5：HUD 常驻五槽穿戴条——iconOf 像素图标+空槽虚位，点槽报脱下意图 onUnequip〔只报意图不执行——回包政策归模式层〕，update 五槽 id 签名节流——磨损只变 dur 不重画；槽序即装备核心 EQUIP_SLOTS）。mkHpBar 已随战斗 vocabulary 迁 CombatKit。interface：`ModeKit{mkMode · mkHotbar · mkMainAct · mkHeldSync · editHit · mkHoldMine · mkMobPicker · mkCraftPanel · mkFurnacePanel · mkChestPanel · mkBubbleBar · mkArmorBar · sortInv · spawn · lookName · confirmBtn}`。
_Avoid_: 把训练营壳件塞回 mode-kit（壳机器在 camp-kit——两 kit 分工：mode-kit 服务引擎 chrome/物品面板族的游玩模式，camp-kit 收两训练营壳）、kitSpawn（内部名——不占共享全局最裸的 spawn 一词，对外经 ModeKit.spawn）、三面板各自复制的面板骨架（历史形态——已收编 mkPanelShell 底座）、面板内 64 堆叠魔数与 globalThis.remove 绕行（历史写法——上限归 stackMax、遮蔽已随 unmount 改名消除）、arenaHeld*/buildHeld* 五件套（历史形态——已收编 mkHeldSync）、选怪按钮内联制造术（历史形态——已收编 mkMobPicker）、模式层自写的挖/放守卫三连与连挖计时器（历史形态——已收编 editHit/mkHoldMine；建造 buildHoldStep 本地副本已撤）

**熔炉装配 kit（FurnaceKit）**:
应用层装配（js/furnace-kit.js，DOM 惰性、假 doc 可测，有契约单测）：探险与体验馆两模式熔炉装配段的共享 kit——mkFurnaceStation 一工厂收编面板开合/取产物/自动放料/手动放料（背包槽整摞路由+异种整摞对调）/炉槽取回（料/燃料回包·产物即收）/逐炉推进喂显（三槽签名节流+产物槽 out→output 桥接，契约测试锁回归）/挖炉退料/退场退炉/燃料余量比；烧炼状态机与退炉政策不在此——走合成核心纯函数（探险的炉与体验馆的炉是同一缝上的两个 adapter，不造第二份实现）。消费方政策全走 4 语义事件缝（同一动作同一 reason 至多发一次）：onPanel(open)（指针配套；开态唯一真值是 station.isOpen()，消费方勿自抄镜像旗标）· onInvTouched(reason, posKey?)（背包被动过；reason 全集 collect/collect-full/autofill/manual-put/drop——'drop' 附带 posKey 供炉位收尾观感，契约测试锁死）· onRefundLeft（挖炉余量掉落物政策，与背包政策分缝）· onMade（烧成记账+TTS）；inv 两供给形态等价：背包对象（探险，引用跨 load 稳定）或取数器（体验馆，进场换新实例）。interface：`FurnaceKit.mkFurnaceStation(opts) → {map · panel · open · close · isOpen · at · state · ensure · autoFill(plan?, posKey?) · manualPut(idx, posKey?) 手动放料（可烧物→料槽·燃料→燃料槽·两性物优先当料烧；空槽整摞入炉/同种并堆/异种整摞对调〔炉内那摞回源槽，无损不走 add〕/不可入炉原样放回） · slotClick(name, posKey?) 炉槽点击（料/燃料整摞取回包、'out' 立即收取） · tick · drop · refundAll · reset · dispose}`。
_Avoid_: 把熔炉装配写回模式层（两模式镜像的旧形态已收编）、为 kit 造第二份烧炼实现（状态机归合成核心）、把探险持久化塞进 kit（世界档 encode/decode 留消费方）

**放置链 kit（PlaceKit）**:
应用层装配（js/place-kit.js，THREE/DOM 全经注入缝与运行期守卫，假环境可全链驱动，有契约单测）：探险与体验馆两模式「放置/破坏/门开关」装配段的共享 kit（两模式的挖放是同一缝上的两个 adapter，docs/showroom-design.md §8）——mkEditor 一工厂收编单格放置（advPlaceCheck 合法性+玩家碰撞+fall 移动两格记账）/门与传送门结构放置（advDoorSiteOk·advPortalSiteOk 校验+逐格记账+传送门 setBlockRaw 直写的 mesh 收口）/门开关（advDoorTogglePlan 成对换 id·四向耦合同步）/破坏结算（editBlock+级联 advCascadeLedger+配对方块行注册表 pairedBreakApply+掉落 rollBlockDrop+磨损钩）/蓄力循环编排（advMineStep 状态机+硬块话术节流 tickTimers/resetTimers）/PlaceKit.aimHit 准星命中；合法性/结构/级联/掉落/蓄力规则全在纯函数（adventure-core+craft-core+drops+paired-block-core），kit 不造第二份规则实现（与 FurnaceKit 同思路）。消费方政策全走 opts 缝：onEdit（世界档 journal——体验馆 noop，改动只活当次进场=恢复原装）· onPlaced（任务 tally+树苗挂表）· onConsume（快捷栏同步）· cascade 四键 sink（mark/sapling/drop/questMine）· onFelled（整树倒话术）· onPortalPlaced（锚光束）· wear · say/speak/sfx（体验馆 dev 降噪全静默）· hint（教学气泡缝，T-C10b 失败话术气泡=消费方装配 kitHintShow）· ring/swing · mesh{touch,flush} · hardText；inv 两供给形态与 sel/pos 取数器同 FurnaceKit 惯例。interface：`PlaceKit.mkEditor(opts) → {tryPlace · placeDoor · placePortal · tryDoorToggle · breakBlock · pairedBreakApply · applyCascade · mineTick(mine,hit,dt,view) · mineStop(mine) · tickTimers(dt) · resetTimers()} · PlaceKit.aimHit()`。
_Avoid_: 把放置合法性/门结构/级联规则抄进 kit 或模式层（规则唯一权威在 adventure-core 纯函数）、把 TNT 点燃/床睡觉/进食/雪球塞进 kit（探险专属系统，体验馆未接入）、把世界档 journal 写进 kit（onEdit 缝归消费方）、绕过 kit 在体验馆另写一份挖放循环

**篝火特效核心（CampfireFxCore）**:
应用层纯核心（js/campfire-fx-core.js，零引擎·零 DOM·零墙钟·零裸随机，有同名单测）：篝火世界特效的观感状态单源（观感权威 docs/design/campfire-visual-spec.md §5）——`CampfireFxCore.mkCampfireFx(opts{lowcore,columnH,fullTicks,distOf,seed})` 产句柄制管理器：open/quench/burnout/dig/clear 句柄五纪律（放置=开、燃尽/浇熄/挖掘=摘、clear 连带清场、悬空无害、摘后重开恢复）+ tick 喂刻推进三常驻发射器（火苗/烟柱/柔柱+旋涡，参数表 §5.2–5.4 单源）+ setLeft 喂燃尽余量驱动渐弱窗（§5.8：火苗线性降档 40%+焰色向 #e05a1a 插值，气柱烟恒满额）+ distOf 注入多篝火预算分档（§5.9：≤3 座全额、第 4 座起火苗旋涡减半、>40 格只留烟）。纯函数 flameColorAt/fadeTint/smokeRiseAt 是焰色三锚（#ffff97→#ff8f00→#e05a1a）与烟速曲线的唯一权威；焰片面查询面（v1.10 R-3 增量）：flamePhase(x,y,z)=cellSeed 派生相位 ∈[0,1)（同格同流/异格异流/重开一致）+flameFrameAt(x,y,z)=翻页帧号纯函数（参数行 params.flamePlanes{frames:3,frameS:0.15,fadeMul,lowMul} 单源——渐弱窗 frameS×(1+tint·fadeMul) 降档、低核 ×lowMul），喂渲染适配的焰片翻页与错相；粒子随机走 mulberry32 每源派生（同格同流、异格异流=多火相位错开）。台账/燃尽时钟归 CampfireKit（玩法账），本核心零玩法判定；渲染在 js/effects.js 的 campfireField 适配器（句柄制，鸭型注入零应用符号；三发射器粒子池+焰片全场景共享单 mesh sheet——静态部件驻 chunk 批网格，ADR 0020）。
_Avoid_: 把粒子状态散写进模式层（散装特效的历史形态）、在核心里碰引擎件（渲染归 adapter）、第二份参数表（§5.2–5.4 单源在本核心）

**热气流（Updraft）**:
燃烧中篝火产生的向上气流柱，也是引擎层可复用气流机制的机制名（js/updraft-core.js，引擎层纯核心，零 THREE·零 DOM·零时钟·零随机·零全局——read/solidOf 全参数注入，fluid-core mkSim 同款装配纪律，有同名单测 test/updraft-core.test.js；ADR 0017 PO 点名硬约束，spec §6-1）。判定语义（spec §3.5 技术裁定）：水平截面=玩家格与源格 Chebyshev 距离 ≤r（缺省 3×3=半径 1，整数格列离散）；垂直=柱底开柱顶开区间（py>sy 且 py<sy+柱高——站火旁同地面可乘）；遮挡截断=query 时对玩家所在 (x,z) 列自源格+1 上扫至玩家高度，遇首个实体方块即截断（该列此高程无升力，≤柱高格零预计算）；多柱重叠=max 语义（取升力最强一柱不求和，遮挡过滤先于 max）。参数三件挂 config CAMPFIRE（columnH 20/columnR 1/lift 3.0——柱高 20 为 ⭐R1-10 PO 拍板「能上山头，飞得更爽」）。装配单源在 world.js：`UPDRAFT_SIM = UpdraftCore.mkSim({read: getBlock, solidOf: isSolid})`（fluid sim 同装配位，UpdraftCore 缺位=null 恒零行为）；loadScene 清场链 UPDRAFT_SIM.clear() 连带清空注册（切模式/换图无幽灵气柱，重注册归模式层 init）。消费面两处：voxel.js 滑翔分支（乘流词条）+ campfire-kit 经 opts.updraft 缝注册/注销（气流源词条）。篝火只是第一个注册源，机制不写死篝火（将来风柱/喷泉复用同一注册面）。行为权威 docs/campfire-spec.md §3.5、ADR 0017。
_Avoid_: wind/heat（命名弃案——机制名非源名：wind 太宽、heat 描述的是源不是机制）、气流场/风场（散称）、把柱参数誊写进消费方（config CAMPFIRE 三参单源）

**气流源（Updraft Source）**:
updraft-core 注册表的一个条目 `{x, y, z, r, h, lift}`（源格心/水平半径/柱高/升速）——引擎只知「气流源」不知源是什么，篝火/将来风柱/喷泉同构（引擎不知道玩法红线，spec §6-1/6-2）。interface（`UpdraftCore.mkSim(env)` 单入口，导出面=FluidCore 同形）：sim.add 整组覆盖（同位重注册=放置覆盖/重燃形）、sim.remove 未知格零炸零副作用、sim.query(px,py,pz)→{lift, top}|null 最强命中柱、sim.count/sim.clear 观察与清场。注册/注销是装配层政策：campfire-kit 经 opts.updraft 鸭型缝（{add, remove}）挂接——plant 即 add、燃尽到期/挖除/浇熄=remove、readd 按台账 presence 幂等重挂（柱三参单源转 config CAMPFIRE，模式层零誊抄）、simClear 登记册作废（loadScene 清场后调用，其后 readd 全数重挂生效）。缝未注入全程容忍（装配前/Node 语境零炸）。
_Avoid_: 把源写死成篝火（机制可复用是 ADR 0017 硬约束）、在引擎里判玩法状态（燃烧与否是注册侧政策——源在册=气在）、第二份柱参数表（config CAMPFIRE 单源）

**篝火 kit（CampfireKit）**:
应用层装配（js/campfire-kit.js，零 THREE·零 DOM·零墙钟·零随机，契约测试 test/campfire-kit.test.js）：探险与体验馆（共享同一 place-kit 实例=同缝）篝火侧账的共享 kit——`CampfireKit.mkCampfireLedger(opts)` 一工厂收编台账 Map 与计划刻泵：tick(dt) 把帧增量量化成 1/20s 整刻（pumpFluids fluidAcc 同款、guard=8 掉帧防螺旋），燃尽到期经 onBurnout、水邻命中经 onQuench 逐条回调（浇熄先于燃尽）；plant 满时长建条+气流 add、drop 删条+气流 remove、readd presence 幂等重挂、simClear 登记册作废、reset 重进场清空、encode()=[[posKey,{left}]] 存档形状（advCampfiresClean 同形）。opts 缝全可缺省（未注入=静默删条/零问询，Node 装具语境零炸）：onBurnout/onQuench（第 4 参 k=台账键，T-C5 跨图收尾按键落自己场景的账）、read（水浇读缝）、key（键形注入——前缀知识单份在 ADV_FURN_PREFIX，台账/encode/回调全链同一键形）、sceneGate（浇熄问询门禁：跨图条目拒答当前世界的水问询，误淬防线）、updraft（气流注册缝）。键形纪律（T-C5 裁决沉淀）：凡从台账条目反查（回调/收尾/核销）一律用迭代键或 step 前采样键，禁按当下场景重拼——跨图燃尽曾因此漂移出裸键。刻账/档账/浇熄几何/烫伤判据纯函数宿主在 adventure-core（advCampfiresStep/advCampfiresClean/advCampfireQuenchHit 等，装载序双栖解析），kit 只收装配段不造第二份规则；世界写零参与（燃尽/浇熄的 editBlock 收尾全在消费方回调）。
_Avoid_: 模式层第二份台账（两模式一实现，体验馆差异全经 opts 缝）、kit 内写世界状态（收尾归消费方回调）、与 CampfireFxCore 混同（那是观感状态单源，本 kit 是玩法账——特效无台账）、camp-kit（训练营壳 kit，撞名无关系）

**篝火账（Campfires Ledger）**:
世界档 payload 键 `campfires: [[posKey, {left}]]`——燃烧中篝火的余刻账（left=剩余整刻），furnaces 侧账同族（数组条目/图前缀/encode 清扫/decode 过滤三件套同款，spec §3.8/§6-7；js/modes/adventure.js payload 组装，ADR 0005 payload 家族）：encode 经 advCampfiresClean、decode 经 advCampfiresDecode。只记燃烧态——熄灭态零侧账（状态全在方块两态 id，edits 天然重放）；台账 Map 是 kit 内存态（篝火 kit 词条），读档路径=edits 重放重建方块+台账重灌+readd 重挂气流柱（simClear 登记册作废在先；T-C5 重放对账双向：档在账不在/账在档不在都回填一致）。跨图键形=ADV_FURN_PREFIX 图前缀（home 不前缀=旧档天然兼容），台账键与 encode/回调全链同一键形。体验馆 dev store：campfires 裸 payload 直供不走 decode（js/showroom-core.js mkShowroomStore），只活当次进场零落盘（dev store 惯例）。零墙钟红线：余量全按整刻记账（20tps 计划刻游戏钟，spec §4 拍板案），整数入档零漂。
_Avoid_: 把台账当燃烧/熄灭的唯一权威（方块 id 才是，台账只记燃烧余量）、墙钟秒账（零墙钟红线 spec §6-8）、裸键跨图（键形纪律见篝火 kit 词条）、为熄灭态立第二侧账（浇熄=删条+id 互换，状态在方块）

**配对方块（PairedBlock）**:
应用层纯核心（js/paired-block-core.js，零 THREE 零 DOM，有同名单测）：「多格共享一命」方块家族（门/床/战利品宝箱）配对破坏的唯一权威——任一格被清，余格整结构回收、掉落恰一次。行注册表 advPairedBlockRows 是家族清单唯一权威（conventions §1.10 升格：清单 ≥3 处+手滑必炸已发生——TNT 链曾漏接床留下 lone 半）：行={name, plan(read,x,y,z,ctx)→null|{cells,drops}, hook?}，行序小箱先于大箱（D18 先认 id 后认四邻）；破坏编排（place-kit pairedBreakApply）与每个移除点（蓄力/TNT/右键拆）只认行表，新配对方块=加一行、不再逐移除点接线。门/床计划在此，宝箱计划留 adventure-dims-core（副本词汇归家）按契约入行；触发格身份门读 config 旗标（door/doorLower/bed/lchest，config.js「身份判据只读旗标」哲学）——床的正典形校验只挡轴向误配、箱的四邻认亲无取向歧义，垂直邻格/贴墙邻格的假命中由身份门钉死（2026-11-04 架构评审候选①）。
_Avoid_: 逐移除点接线清单（历史形态——TNT 漏接床的根因）、在 kit 或模式层造第二份找伴/补发判据（「防双掉」口径唯一权威在各 plan）、身份判据硬编码 id 集（config 旗标是唯一真值源，mesh-core 同源）、doorBreakApply/bedBreakApply/lootChestApply（历史名——三份镜像 apply 已收编 pairedBreakApply 单编排）

**真宝箱分档核心（AdventureLoot）**:
应用层纯核心（js/adventure-loot-core.js，零 THREE 零 DOM，有同名单测）：真宝箱分档（R-01）的运行期机制面——建场期按编号登记「坐标→档」、破坏期按位置取档表，掷骰把扩形词汇归一成标准表后收口；查不到的坐标回落现网两表，副本与体验馆零变化。interface：`advLootReset()`（清运行期索引，与 advOreSpotsReset 同拍清空）· `advLootRegister(id)`（按 id 查 ADV_LOOT_CHESTS 登记，双格箱两格都登；查无此 id 直接 throw 炸建场，不静默）· `advLootTableAt(x, y, z, small)`（命中返回 ADV_LOOT_TIERS[tier] 本体或行 table 覆盖，未命中返回 ADV_DEN_LOOT_SMALL/ADV_DEN_LOOT 本体——本体不克隆）· `advLootRoll(rnd, table)`（归一 any 等权候选与材料包单门后交既有 advDenLootRoll，掷骰本体零改）。装载序 adventure-spawn-core 之后、adventure-core 之前。

**真宝箱登记清单（AdventureLootRegistry）**:
应用层注册表（js/adventure-loot-registry.js，零 THREE 零 DOM，有同名单测）：真宝箱分档（R-01）的静态唯一权威——全图 74 只箱的「编号/坐标/箱型/档」清单与 T1~T4 四张掉落表；建场件落位只报编号（advLootRegister 查清单），坐标与档不抄第二份；表内容权威在主稿 §3.3.2，落点权威在四附录 E 节。interface：`ADV_LOOT_CHESTS`（74 行 {id, x, y, z, type, tier, x2?, table?}：K 段 16 行内容坐标 advShiftAll 装载期平移；N/S/U 按四附录 E 节携带，待后票按新地建场坐标系校准）· `ADV_LOOT_TIERS`（T1~T4 四档表；扩形词汇只有 any 等权候选与材料包 rare 子清单两种）。装载序 adventure-core 之后（顶层 advShiftAll 平移）。

**交界接口表（AdventureJunctionRegistry）**:
应用层注册表（js/adventure-junction-registry.js，零 THREE 零 DOM，有同名单测）：分区交界几何的静态唯一权威——U 稿 I.1 接口锚点表 16 行（硐口/井口/山洞口/连通点/落水洞口等站位锚）与 I.2 地下禁入足迹表 8 显式行（三巢/黑巢丘/两坑/山洞；N/S 十行引用型随 P2 径接线票补行）；三巢/两坑逐值，山洞=I.2 缓冲矩形(59-64,8-32; 东界以源码为准，非 ADV_CAVE 字面；订正批 2026-12-01 · 依据 09 评审⑫词条副本同步)。坐标内容书写（= U 稿 480² 世界系 − 160），装载期 advShiftAll 平移派生世界坐标，160² 钉档恒等书写值。interface：`ADV_JUNCTIONS`（16 行 {id, x, y?, z, x2?/z2?}，y=站位格脚底高度）· `ADV_U_KEEPOUT`（disc 行 {id, shape, cx, cz, r, yLo?, yHi?} / rect 行 {id, shape, x1, x2, z1, z2, yLo?, yHi?}，yLo/yHi 缺省=全深）。装载序 adventure-core 之后（顶层 advShiftAll 平移）。

**路网与引导物（AdventurePaths）**:
应用层建场件（js/adventure-paths-core.js，零 THREE 零 DOM，有同名单测）：K/N/S 三分区共用的路网与引导物建场件仓单一入口——路床 K 段 22 段（直段/断点/斜段三形态，圆石间断铺与踩出的道两语言）与 K 段引导物（冷篝火/灭灯柱/路标石/家向石尖指家锚派生）+ 落点三石三床的建场总装（U 稿 B/F 节、K 稿 G.1~G.5、N/S 稿 G 节）；建场序位=结构件后边缘带与植被前。件 y 一律随地表写（ADV_GROUND+advHeightAt+up；K 稿五处稿面字面 y 与现地表不符处，红方裁决随地表写——浮件会被清扫器移除，K 稿 G.1「嵌平件随地表写」为准）。interface：`advBuildPaths()`（建场总入口）· `advPathCorridorAt(x,z)`（R-G11 通廊判据：null 或 {kind:'path'|'ring'|'landing', band?}，世界坐标入参换内容比对）· `advLandingZoneAt(x,z)`（落点安全区自派几何：三门 9 圆+走廊矩形+南矩形；sized-world 装具不装 difficulty-core，自派为装具域可活唯一形）· `advLampPost/advHomeWayStone/advSignStone/advColdFire/advTakeoffPad`（五建场件）· `ADV_TREE_YIELDS`（让树表，内容坐标书写+advShiftAll 派生世界表，junction-registry 同缝；消费=advTreeSpots/advPlantNewlandTrees typeof 守卫两态接线）。装载序 junction-registry 之后、分区核心之前。

**地下分区建场（AdventureUnderground）**:
应用层建场件（js/adventure-underground-core.js，零 THREE 零 DOM，有同名单测）：U 分区（地下）建场件仓——两批总装入口（advBuildUndergroundCarve=U 批 A 只掏不加件，插湖后散矿前；advBuildUndergroundDress=U 批 B，插两坑与山洞后，U 稿 B.13）+五标准件（硐道/矿场/洞穴网/井筒/落水洞）；实体化在 T-FOR-10/11/12。维度门义务（T-FOR-03 F1 红线）：实体化时凡消费行旗标/档位的入口必须带 advDim 门——U 件只在地下图生成。几何表内容坐标书写（= U 稿 480 世界系 − 160，junction-registry 同口径，160² 钉档恒等书写值），运行期经 advU10O 读 ADV_O 平移写入。interface：`advBuildUndergroundCarve()` · `advBuildUndergroundDress()` · `advBuildAdit()` · `advBuildMine()` · `advBuildCaveNet()` · `advBuildShaft()` · `advBuildSink()`。装载序 dims-core 之后（分区四件之首）。

**北分区建场（AdventureNorth）**:
应用层建场件（js/adventure-north-core.js，零 THREE 零 DOM，有同名单测）：N 分区建场件仓单一入口（N 稿 B/F 节各件）；分区之间零依赖，交界几何只经交界接口表锚点表。interface：`advBuildNorth()`（N 分区建场总入口；T-FOR-09 恒等空壳，实体化随 N 线建场票）。装载序 dims-core 之后（north 之后 south、k）。

**南分区建场（AdventureSouth）**:
应用层建场件（js/adventure-south-core.js，零 THREE 零 DOM，有同名单测）：S 分区建场件仓单一入口（S 稿 B/F 节各件）；分区之间零依赖，交界几何只经交界接口表锚点表。interface：`advBuildSouth()`（S 分区建场总入口；T-FOR-09 恒等空壳，实体化随 S 线建场票）。装载序 dims-core 之后（north 之后 south、k 之前）。

**核心分区建场（AdventureK）**:
应用层建场件（js/adventure-k-core.js，零 THREE 零 DOM，有同名单测）：K 分区「新件」入口（K 稿 B 节各件）——**存量件的原地升级留在 adventure-core 原函数**（望塔/广场/农田等不动窝），advBuildK 只接新件，这是模块边界的钉死语义。interface：`advBuildK()`（K 分区新件建场总入口；已实体化——首件 K-04 黑巢地上前庭（T-FOR-17），后续 K 新件随票入列；订正批 2026-12-01 · 依据 17 评审⑤）。装载序 dims-core 之后（分区四件最后一件）。

**地盘标记核心（AdventureTerritory）**:
应用层纯核心（js/adventure-territory-core.js，零 THREE 零 DOM，有同名单测）：巢的地盘标记环的纯决策单源（森林改造 D3，docs/design/world-forest-redesign-rework-spec-mobs.md §5）——巢类四行 `ADV_TERR_KINDS`（普通 / 精英 / 黑巢 / 区域之主：三环外缘 rings + 各环地面料掷点概率 cover，§5.1 / §5.0-3）· K 四行巢类 `ADV_TERR_KIND_K` · K 五处盐 `ADV_TERR_SALTS`（9140~9144，§5.2）· 一米件位表 `ADV_TERR_PIECES`（丘心相对偏移，§1.4 / §5.2 格级）；函数 `advTerrRing(r, kind)` 距丘心 r → 环号 0/1/2/-1 · `advTerrHit(x, z, nest, salt, idx)` 覆盖率门（掷点走 advContentRand 内容坐标散列，零 Math.random）· `advTerrKindOf(nest, idx)` · `advTerrPieces(idx)`。机制不携建场：消费在 adventure-k-core（K-04 苔石环环带判据 / K-09 迁位环覆盖率门，经 typeof 守卫）与各分区 build；装载序 south-core 之后、k-core 之前。

**SceneKit**:
坐在体素模型之上的场景搭建工具：填充、树家族、确定性散布、高度场。树家族 = 树形几何的单一权威（2026-11-12 六份散装树函数收编）：圆冠 tree（可选盐，缺省 hashRand 口径）· 锥冠 pine（松/云杉同形换盐）· 覆雪锥冠 pineSnowy（snowLeafId 注入，crown 家族内部派生）· 矮丛 scrub。成员按形命名不按图命名；几何与落位政策分线——立面包门禁/雪根座/散布密度留调用方；越界守卫在家族内核（界外不写，防平面回卷）。四个游玩模式（竞技场/建造/坦克演习场/探险）的场景构建共用它。maps-core 树形抄本备案（S3）已随收编撤销。
_Avoid_: fillB / plantTree / fxHash（历史名，已归并）· advPineTree / advSnowTree / advEdgeEastTree（历史名——几何已归并树家族）· 把树形几何再散写回模式层（advEdgeNorthSpruce / advEdgeSouthScrub 保留为落位政策薄壳，几何段走家族）

**蓝图件库（PrefabKit）**:
引擎层组合件（js/prefab-kit.js，坐 SceneKit 原语层之上，零 THREE 零 DOM，有同名单测）：具名建筑蓝图的几何单一权威——一份蓝图=几何内核+脚印声明+变种参数面，消费方一句落位。interface：PrefabKit.place(id, x, y, z, v?)（返回世界脚印盒）· PrefabKit.footOf(id, x, y, z, v?)（同参同盒零写纯查询——测试「写出格⊆脚印盒」口径，未来 flats/blocked 接线的现成缝，本期不接线）· PrefabKit.spinnerOf(id, x, y, z, v?)（旋转组件查询第三门, TIDEA-01：两遍差分收叶片组件 {center, axis, cells} 世界系零写——门面「恰好两个入口」拍板自此三门, 偏差登记 arch 回执）。行表 kit 自持十八行（stilt-hut/under-room/mound 收编基底 + tower-belfry/shop-awning/stash-hut/windmill-tower/cottage-gable/house-loft/stall-canopy 城镇 T-PREFAB-01..07 ingest + scarecrow/clothesline/woodpile/hencoop/board-pool 波次一陈设五行——board-pool 经 PO 裁决转正 + iron-golem PO 亲需全身守卫立像一行(头版未落位即升级全身=零死行, 山脚裙板 x70/y25/z30 南向嵌面, footprint 9×4 高 18) + town-gate 镇侧门楼(T1a ②) + mine-support 矿用支架(T-FOR-A2 P-U01, U 稿 §F.5)——末两行补录, 订正批 2026-12-01 · 依据 T-FOR-A2 带回④），按形命名不按图命名，树家族同纪律；变种=调用方 v 对象显式覆写（材质注入/尺寸/室形与出路/家具开关/桩脚模式/顶形/台阶/散布盐），朝向 face 四正交向+mirror（缺省=行现朝向，旋转序=face−行 facing0 的 90° 倍数，缺省恒等映射保等价迁移逐字节）；mirror 盒口径两式并存（偶宽域 pfOrient −dx 先翻后旋=盒平移一格：shop-awning/stash-hut/house-loft/stall-canopy vs cottage-gable kernel 自管 cgO 域内镜像盒不动——跨行统一属行为变更挂架构线，两类写笔在 place 通道注释明示）；枚举轴值域单份表驱动（PF_ENUMS，§1.10 升格，错误消息/测试由表同源派生）；掷点=SceneKit.rand 世界坐标散列、盐经 v.salt 轴（mound 首消费——散列喂变换后世界坐标，换系即换纹理红线）。错误模式两档：未知 id/未知 v 键/枚举值非法（PF_ENUMS 十轴）/terrain 缺 ground/必传轴缺（mat/top/rock）→throw（拼写防火墙）；几何数值域→钳。越界守卫逐格界外不写（树家族同款）。缺省材质逐槽对 config 实义核真（危险/错义 id 禁作缺省——tnt/可点燃/可穿行装饰/耕地/传送门/功能站点等，测试黑名单钉死；注入是调用方自由）。
_Avoid_: 把蓝图写成带生命周期钩子的表行（ADV_DIMS D4 警告——interface 会与 implementation 一样宽）、材质/方块 id 焊进引擎（id 注入，缺省裸数字）、散列喂局部系坐标（旧代码散列世界坐标，换系即换纹理——等价红线）、脚印接线 flats/blocked（未来票）

**画质核心（QualityCore）**:
触屏 DPR 自适应的纯决策核心：主循环每半秒喂一个 fps 采样——降档快（持续低帧 3 秒即降，不受冷却）、升档慢（持续高帧 30 秒且度过降档后 60 秒冷却才升）、45~55fps 死区不积累证据、升档观察窗（升后 60 个采样）内又降则该档本场封顶。低核触屏（config 的 IS_LOWCORE_TOUCH：触屏且 ≤2 逻辑核，A9 级如 iPad 5）初始 DPR 上限 LOWCORE_DPR_MAX=1.5 且 mk 语义=初始即本场封顶，档内仍可自适应回落（docs/ipad5-performance-design.md 票①）。低电量守卫 mkLpmGuard：吃主循环每帧原始 rAF 间隔（毫秒），紧带 31.5~36ms 连续 60 帧判定系统把 rAF 钉在 30fps（WebKit 无查询 API），锁存期间调用方冻结喂采样——LPM 的 30fps 不是"带不动"，防一路降到下限钉死；任一快帧（<31.5ms）解锁重攒。interface：mk / step / mkLpmGuard。初始 DPR 拉满在渲染 adapter（world.js），换档的 setPixelRatio 施加在主循环，核心不碰 renderer；桌面端不参与自适应。
_Avoid_: 自适应分辨率（历史名——现在管的是画质档决策）、dprCap/lowFpsStreak（被取代的内联实现）

**触控手势核心（TouchCore）**:
引擎层纯核心（js/touch-core.js，零 THREE·零 DOM，有单测）：触屏指针流 → tap（轻点=放置/交互，作用于指尖）· drag（拖动=视角）· hold（长按，分类保留防静置手指误判轻点——挖掘/攻击已收进显式 ⛏️ 主动作键，长按当前无动作）三分类状态机，判据=按时长 × 位移阈值，一指一局互不串扰；到点升级（due）由调用方定时询问——纯核心不持定时器。手势底座按 MC 基岩版新触控口径（调研在 docs/mc-touch-controls-research.md，按钮策略经用户 2026-10-24 pinpoint 备注调整）；input.js 把 tap 分发为 aimClick(2) 于触点（CameraRig.holdAim 瞬态注入）。主动作键（holdAct：**手持感知智能分派**——手持可放置物按下=放置一次且返 false 不进连发（mode-kit 的 mkMainAct），空手/工具/铲子按下=打/挖起步、按住经 onHold 连挖；图标经 input.js 的 Input.refreshMain 随手持切换镐/铲↔砖块——旧散全局名 refreshTouchMain/refreshTouchUI 已随消费方收口撤销（adventure 走 Input.refreshMain、build 走 Input.refreshUI，2026-10-26），仅剩 setTouchActions 为 math-build-world 的过渡别名）与低频键顶部小键区（rare）同在 input.js 的按钮系统里。
_Avoid_: 手势识别器（散称）、把定时器塞进纯核心（到点驱动归调用方）

**相机装置（CameraRig）**:
玩家视角的唯一入口：视角模式（第一人称 / 第三人称背后 / 正面）、载具锚 mount（挂载后轨道换 CAM_TANK 车尾跟随，apply 恒返回 0，玩家形象按既有契约隐藏）、轨道距离与越肩偏移（人物落画面左侧，准心不被挡）、防穿墙收拢，以及统一的角色瞄准射线 aim（准星所指即所操作，且不瞄到人物身旁/身后）；触屏长按期间 holdAim 屏幕点接管 aim（眼睛穿过指尖发射——挖/高亮跟手，MC 触控"所见即所点"口径）。主循环只调 apply；瞄准不得从 camera.position 自行发射。
_Avoid_: 相机跟随、第三人称开关（那是它的 implementation）

**玩家形象（Avatar）**:
玩家人物模型与动画：建模走造型档案（MobLookKit.puppet('player')——官方 8/12/12px 等比人形 + 64×64 自绘皮肤，身份件权威＝D5 人物细节定稿表 PD-ID（docs/design/world-tuning-player-detail-visual-spec.md：换装贴图＋帽冠/帽檐环/背包立体件三只盒，T-W9 落实施——落实施前代码仍持旧版全贴图身份件），旧 Q 版盒子建模已退役；**骨架名≠解剖学左右**：官方 bedrock 数据把 armR/legR 建在 −X 侧，怪物经 z 镜像（+Z 朝向）后 −X 恰为解剖学右手，玩家傀儡 −Z 原生不镜像、解剖学右手在 +X=骨架名 armL——Avatar 装配处按解剖学交换左右骨绑定，手持物/挥击恒在右手，2026-10-26 左手持物回归修复）、走路摆臂、头部俯仰、随相机距离显隐、受击闪红（flash：皮肤材质向红插值再淡出，模式层意图 API，观感能力不漏玩法知识）、动作轻润饰（AN-1：起伏/前倾/疾跑步幅/落地缓冲/待机张望+镜片反光——张望与反光只属场景里的玩家形象，装备页纸娃娃恒常态头正：反光走私有快照材质，kit 共享贴图/材质零触碰，PD-A4）。setItem/swing 是双层漏斗：体内各一行镜像转发 HandView（第一人称观感层），10+ 调用点零改动，自身担第三人称身体+手持渲染。加载即挂场景、跨模式存活；每帧由主循环喂 dt 与 CameraRig.apply 的返回距离，其余不可见。
_Avoid_: 玩家皮肤（那是官方素材概念，本项目皮肤程序自绘归造型档案）、人物模型（散称）

**穿戴几何 overlay（ArmorOverlay）**:
四槽盔甲骨挂 overlay 几何的唯一权威（js/armor-overlay.js，引擎层渲染件，装备 T9 自 avatar.js T4 内联闭包抽件，docs/equipment-design.md §9.4）：`mkArmorOverlay(puppet) → {apply(worn), dispose()}`——盔 9×9×9 面具前脸（额带+眼窗+护颊+护鼻，前脸贴图 alphaTest 抠窗露五官）、胸甲主盒+臂骨挂甲袖（正典肩甲语言=臂上段袖筒）、护腿+髋带、靴+鞋头；apply 按五槽 id 集签名幂等（同穿戴零重建），观感=每 tier 程序生成 16×16 像素贴图（底色经 HeldItems.ARMOR_TIER_COLORS 穿戴层色板取色，唯一色源；画布/THREE 不可用回落纯色）。消费方两处共享同一几何权威：avatar.js（玩家身上 setArmor 委托，载入即建、跨模式存活不释放）与 paper-doll.js（纸娃娃预览，unmount 才 dispose）。
_Avoid_: 各处自画盔甲盒（几何双份漂移）、把分档配色誊写进本件（单份在手持物注册表）

**纸娃娃预览（PaperDoll）**:
背包面板装备页的 3D 定格预览（js/paper-doll.js，引擎层渲染件，装备 T9，docs/equipment-design.md §9.3）：`mkPaperDoll(opts) → {el, paint(worn), dispose()}`——MobLookKit.puppet('player') 独立小人 + 穿戴几何 overlay 共享盔甲几何 + 自建小 WebGLRenderer。**零 rAF 循环**（拍板「3D 定格不转」：不旋转、worn 变化按需重画一帧，省电照顾低配 iPad）；paint 五槽 id 签名幂等；THREE/DOM 全惰性（首次 paint 才建，boot 桩环境零触碰，Node 不直测由 boot 冒烟罩）；dispose 遍历释放几何/材质 + forceContextLoss（免 WebGL 上下文泄漏），面板 hide 不 dispose（重开复用）、unmount 才退役。消费方 mode-kit 经 equip 缝的 mkPreview 工厂注入（mode-kit 保持零 THREE，测试用桩工厂替身）。
_Avoid_: 常驻渲染循环（已否决的候选——省电口径）、mode-kit 直碰 THREE（预览经工厂缝注入）

**第一人称手持视图（HandView）**:
第一人称视角下手与手持物的唯一渲染入口（js/hand-view.js，引擎层 adapter，THREE 顶层装配、boot 冒烟覆盖不直测）：自建 handScene（固定灯、无雾）+ handCam，主渲染后清深度再画——手永不插墙；空手=裸臂、持物臂照画，持物槽经 HeldItems.swap 装配并按 def.fp 两族姿态施加。动态四件（equip 沉底换物 / swing 挥击 / 走路 bob / 鼠标滞后）全在本模块推进；可见性自判 mode===0 且非驾驶（CameraRig.mounted），隐藏帧只推进动画不渲染。加载序 held-item → hand-view → avatar。interface：`HandView{setItem(id) · swing() · update(dt) · render(renderer, camera)}`。
_Avoid_: 第一人称渲染器 / 手部渲染（散称）、把 viewmodel 塞回 Avatar（viewmodel 是独立 vocabulary——Avatar 第三人称层 vs HandView 第一人称层，MC 两层渲染器同构）

**玩家状态（PlayerState）**:
voxel.js 玩家段的六绑定 pos/vel（const 对象、成员可写、与 THREE.Vector3 鸭子类型兼容）与 onGround/yaw/pitch/flyMode（顶层 let）——共享词法环境里全仓可读。可写白名单的唯一权威在 voxel.js 玩家段头注释：physics 自身 · input.js 视角热路径（唯一属主+事件频率高于帧率）· math-world.js 自持 rAF（主循环物理门控的已知症状，治理归引擎「非锁定宿主驱动入口」未来票）· tank.js 引擎同侪四类例外。意图入口：传送/出生走 ModeKit.spawn（mode-kit.js，顺带记住出生点供 onVoidFall 兜底），飞行态走 setFly（voxel.js，切换清垂直速度）；模式文件零直写由 test/conventions.test.js 守门断言把口。combat-kit 的 mkFighter 把 pos/vel 可变引用别名进战斗实体——意图入口只原地改字段、不替换绑定。
_Avoid_: 把六绑定当模式可写状态（模式层直写已被守门断言拦）、给 setFly 加第二实现（语义单份在 voxel.js）

**手持物注册表（HeldItems）**:
手持物的唯一数据源：部件表、握持姿态、挥击与待机参数。两级供给——**defs 注册表**（手工武器 + 工具 16 条由 mkToolDef 加载期批量生成，工厂供单测直调；弓 def=bow_item 键与物品 id 逐字一致，形状照 MC 正典 bow.json：16×16 像素图挤出薄片，art 部件经像素图标工坊 ITEM_PIX 贴图〔正面/背面镜像、侧面单色、alphaTest 裁透明角〕，工坊或画布不可用回落纯色薄板；剪刀 def=shears 同款像素薄片管线〔2026-10-28 观感补齐，此前 defFor 落 mkPlateDef 单色薄板=「白色板状」，drops.test 工具观感豁免集随之清空〕；剑（手工 sword 模板 + 工具四阶 sword_*）2026-10-29 同款像素薄片化——正典剑=handheld 挤出薄片、原版无 3D 盒几何、四阶同形换色板〔docs/mc-sword-model-research.md，此前为纯色盒体四件拼装〕；hoe/sword 是无同名物品的观感族模板，defFor 永不命中）+ **defFor 惰性出口**（运行时唯一取 def 通道：工具/武器→defs；贴墙薄块〔火把，wall 全表唯一，物品 id 或数字方块 id〕→mkTorchDef 细棒+炭头，与世界内 pushTorch 同款 2×10×2px 小盒；细件形状物品（T-W6b：半砖/楼梯/栅栏五键）→mkDetailDef 缩小细件本体（半砖扁盒/楼梯两盒偏侧/栅栏柱+档，母方块纯色，握摆沿方块族）；方块〔物品 id 或数字方块 id，建造/竞技场调色板直传〕→mkBlockDef 方块本体；棒状材料→mkRodDef；其余注册物品→mkPlateDef 薄片；空槽/未注册→null=空手，MC 口径）；附无状态入口——swingPose 第三人称挥击关节角纯函数、swingView 第一人称挥击偏移纯函数、mount 按 def 装配网格、swap 释放旧网格+mount 新 def（第三/第一人称渲染器共用换装生命周期）；defs 条目内嵌 fp 第一人称姿态（方块/手持物两族常量，缺 fp 回落手持物族）。加武器 = 加一份 def；肢体动画与握持施加收在玩家形象（Avatar）的 implementation 里，Avatar.setItem 声明目标、换物走「下沉-换-抬起」装备动画（沉到底才换网格）。
_Avoid_: 武器表、物品系统（合称——物品核心/背包核心/合成核心/掉落物实体库各归各词条）

**物品核心**:
引擎层纯核心（js/items-core.js，零 THREE 零 DOM，有单测）：物品注册表 ITEMS 是全游戏物品的唯一数据源（材料/放置型/食物/工具四类条目，加物品=加一行纯数据），外加四个无状态纯函数——stackMax 堆叠上限（未注册=0，即入包拒收门禁）· mkStack 造一摞（工具自带满耐久）· isTool 工具判定 · toolOf 工具五元组查询（D9 数值表）。icon 字段只是 emoji 占位，正式图标归像素图标工坊的 itemIcon/iconOf。不依赖 config——放置型的 block 字段存方块 id 数字，号段交叉校验在单测。
_Avoid_: 物品表（散称）、把背包规则写进这里（归背包核心）

**物品提示（ItemHint）**:
全游戏「这个物品是什么」儿童提示语清单的唯一权威（js/item-hint-registry.js，应用层·清单注册表，纯数据+纯函数，有单测）：点到什么读什么（语音+文字气泡）的话术数据与解析。ITEM_HINTS 物品键→一句儿童说明（键集必须与 ITEMS 全键一致，单测守门——新增物品忘写提示即红）+ BLOCK_HINTS 方块 id→说明（覆盖建造/竞技场调色板号段 1~19）；名字唯一权威在 ITEMS/BLOCKS，本表只补说明不复述名字；tts 拼装口径（有说明=名字+'，'+说明）收在此处。出口：hintForItem(id) · hintForSlot(槽描述符)（三型槽分支 + 空槽判空——item 型 cnt()≤0=没东西可介绍）→ {name, desc, tts} | null。触发面与装配在 mode-kit（模式层零接线免费获得）：mkHotbar.select（点选/数字键/滚轮统一漏斗）+ 合成/熔炉/宝箱三面板格子点击 + 灰配方卡点击（读产物+「现在还做不了哦」尾句，替代原先的静默无反馈）→ kitHint 气泡（div.hint-bubble 挂 body，3.2s 淡出，与 #toast 两条通道互不抢占）+ SpeechKit 语音（cancel-then-speak，最新一句优先）；解析与语音均经 typeof 守卫（精简装载的 Node 单测可缺装，静默无提示）。设计定稿 docs/item-hint-design.md。
_Avoid_: 在手播报（历史形态——探险模式仅工具仅文字的「X 在手！」toast，已随统一提示撤除）、把儿童话术写进 items-core（话术属应用层，引擎层不知道玩法的分层红线）

**使用动作注册表（ItemUseRegistry）**:
应用层·清单注册表（js/item-use-registry.js，纯数据+纯函数，有单测）：「手持特殊物品时右键使用档/触屏专用键做什么」的稀疏清单唯一权威——只收有专属使用动作的物品（现 bow_item/wheat_seeds/bone_meal/bag_upgrade/shears 五键，中两键=农田链使用档〔docs/farm-and-recipe-design.md D3〕、末二键=大背包扩容档〔docs/bag-and-drop-design.md §2〕与剪羊毛档〔2026-10-28〕），普通物品（工具/食物/放置型/材料）不进表，吃/放/挖分派仍在模式使用链与 mkMainAct。条目只存数据：act 执行键 · icon 按钮图标键（走 button-icons 委托表） · label 无障碍名；**行为不进注册表**——act 键由模式层执行器表绑定行为（探险 advUseRun：shoot→advTryShootBow · plant→advTryPlant · ripen→advTryRipen · expand_bag→advTryExpandBag），「战斗政策在模式层」红线，手持物注册表词条同款口径。键集 ⊆ ITEMS（稀疏表防死键守门，不做全键奇偶校验——区别于 item-hint-registry 的全键覆盖）。消费两处：onMouse(2) 使用档 advTryUseHeld（有条目=恒算使用 attempt 不落放置）+ 触屏条边沿重声明（advTouchList=基表+空手锄地键+使用动作键，「选中物+有无使用档」签名翻转才 setActions）。出口：itemUses(itemId)→条目数组|null。
_Avoid_: 把使用行为写进 ITEMS/held-item defs（行为归模式层执行器）、给稀疏表加全键奇偶校验（普通物品本就不进表）

**背包核心**:
引擎层纯核心（js/inventory-core.js，有单测）：可变容量背包模型（基础 27 槽：槽 0~8 快捷栏直显 + 9~26 主格；大背包扩容 +6 主格至上限 33，BAG_EXPAND_SLOTS/BAG_MAX_SLOTS——docs/bag-and-drop-design.md §2）与全部背包规则的单一权威——入包并堆/拒收、跨槽计数、按 cost 扣料（含任选材料）、槽级移除、点选搬运（moveSlot：空位整摞搬家/同物并堆/异种对调，工具耐久随堆不重铸——背包面板快捷栏↔主格腾位与快捷栏换序的底座）、工具耐久扣减、存档往返（slots 长度即容量，27/33 两档同形）。全部规则按 inv.slots.length 现容量遍历——扩容=模式层 push 空槽，无第二套代码路径。耐久归零后的「消失+TTS 安抚」政策在模式层（D4/D9）。interface：mkInventory · add · count · canAfford · take · remove · moveSlot · damageTool · serialize · deserialize（附常量 HOTBAR_SLOTS/MAIN_SLOTS/INV_SLOTS/BAG_EXPAND_SLOTS/BAG_MAX_SLOTS）。
_Avoid_: 物品栏、inventory 对象（那是实现）、把扣料逻辑复制进合成（canAfford/take 的语义唯一权威在这里）、为扩容建第二套定长循环（容量即 slots.length）

**装备核心（EquipmentCore）**:
引擎层纯核心（js/equipment-core.js，零 THREE 零 DOM，有同名单测）：穿戴槽模型与减伤公式的纯函数唯一权威——EQUIP_SLOTS 五槽表（盔甲四联+滑翔翼第五槽〔ADR 0013〕，键名照 MC Equipmentslot 口径，顺序即装备条 UI 展示序唯一权威）· mkWorn 空穿戴账（五槽全 null，encode 侧原样五键全出，glider 键恒在消费方零判空）· wornPut 换装（栈形 {id,n,dur} 穿入存槽形 {id,dur}——穿戴件不可堆叠 n 剥弃、dur 缺省满耐久兜底；被换下旧件原样从 out 交还，回包入包/满包拒绝是模式政策；槽不符/非盔甲/坏槽名返回原账+out:null 防手滑不抛）· armorPoints/toughPoints 穿戴合计盔甲点与韧性（armorReduce 两入参的取数口——模式层不手搓第二遍遍历；盔甲判据单份读 items-core 的 armorOf 只读不复制，空槽/坏件记 0）· armorReduce 正典减伤公式（dmg × (1 − min(20, max(armor/5, armor − dmg/(2+tough/4))) / 25)，逐字照搬 minecraft.wiki Armor#Damage reduction，D7；1e-5 圆整数值卫生——浮点尾差不外漏消费方）· kbResist 穿戴合计击退抗性（kb 仅下界合金 0.1/件→真上限 0.4 全套；0.8 封顶是防御性不变量，真数据到不了）· wornWear 命中磨损（每件在穿盔甲 dur−1 扣到 ≤0 即槽清空且 slot 入 broke 清单——模式层据此做破碎仪式〔音/toast/手持同步〕，归零消失=工具同款口径；glider 槽豁免——滑翔翼无消耗永久，任何代码路径不得扣减其耐久，此槽原样带过不入磨损不入 broke，「翼坏了」不存在，ADR 0012 红线）· wornNormalize 存档归一（缺键补 null/坏件逐条丢弃〔未注册/槽不符/dur 非正数〕/多余键不带走，恒出 mkWorn 形状消费方零判空；不修复 dur——存档 dur 缺失=坏件宁丢弃不脑补，满耐久兜底只在穿入侧；幂等）。worn 形状 {helmet: {id, dur}|null, …} 与背包槽形兼容（槽对象省 n）。数值表（正典→儿童折算）docs/equipment-design.md §3，正典取证 docs/mc-equipment-research.md。interface：EQUIP_SLOTS · mkWorn · armorPoints · toughPoints · armorReduce · kbResist · wornWear · wornPut · wornNormalize。
_Avoid_: 在模式层手搓减伤公式/合计遍历（armorReduce/armorPoints 是唯一取数口——战斗路径组装经此，不抄公式）、把盔甲判据复制进来（armorOf 单份在 items-core，本文件只读）、给 wornPut 加回包入包逻辑（满包拒绝是模式政策，函数只管换）、在 wornNormalize 里修复 dur（宁丢弃不脑补——与穿入侧的满耐久兜底是两条政策勿混）

**合成核心**:
引擎层纯核心（js/craft-core.js，有单测）：合成烧炼的唯一数据源——RECIPES 全表（crafting-grid 设计稿：随身 13 条摆 2×2 随身格随时可做 + 工作台级 28 条摆 3×3 摆放台需走近 4 格（含门/玻璃板，docs/door-window-design.md §2.4；补链 3 条砂岩/线羊毛/铁粒回炉见 docs/farm-and-recipe-design.md D1；大背包 1 条=2 线+6 皮革的一次性扩容件，docs/bag-and-drop-design.md §2；滑翔翼 1 条=金锭×4+线×2+皮革×2 工作台级 3×3 镜像图案（翼尖骨/中脊鞍/侧膜绳，glider-spec §3.2/ADR 0015，craft-core.js RECIPES 头注释同记——全表 77 条））；条目带 shape 图案——rows 有序行数组/any 无序，格子规约=id 或候选数组〔煤/木炭任选=MC tag 口径〕，材料计费由 shapeCost 从图案派生不另存）· SMELTS 烧炼映射 · FUEL 燃料择优序（从 ITEMS 的 fuel 字段按热值降序派生）；外加无状态纯函数组——canCraft 背包预检（缺失清单三形状驱动配方卡亮灰）· matchGrid 摆放→配方匹配（口径全正典 minecraft.wiki：裁剪外圈平移+每行逆序水平镜像重试+无序多重集恰好相等，见 docs/mc-crafting-grid-research.md §2）· gridCraft 摆放台合成执行（RECIPES 数组序取首中、每占用格扣 1、产栈入包 leftover 零惩罚）· fillGrid BE 口径一键摆入（异物清扫+逐规约格并堆+1，重复调=再备一套）· fuelUnits 热值查询 · smeltOf 烧炼产物 · smeltStep 烧炼单步（每件秒数常量 SMELT_T 与表同居——步进政策与烧炼表同一权威）· furnaceRefund 退炉政策（满包余量清单）· breakTime 破坏时间（MC JE 正交口径：工具品类对即吃速度乘数、canHarvest 管 ×1.5/×5 系数与掉落；儿童封顶 8s 下限 0.15s；tier 不足 drops:false（2026-11-04 用户票：挖不动就是真挖不动——蓄力链不起进度、破坏链整链拒绝，方块原地不动）。背包操作全部经背包核心接口，扣料语义不做第二份实现；旧 cost 计费自动合成 craft() 已退役（gridCraft 接棒）。interface：RECIPES · SMELTS · FUEL · shapeCost · canCraft · matchGrid · gridCraft · fillGrid · fuelUnits · smeltOf · SMELT_T · smeltStep · furnaceRefund · breakTime。
_Avoid_: 配方系统（散称）、cost 计费字段（材料量从 shape 派生）、craft() 自动合成（已退役）、网格拖拽（拍板②：点选搬运/点卡摆入，不做拖拽）

**掉落物实体库**:
引擎层的掉落物实体模块（js/drops.js）：顶层纯函数段——rollDrops 读 mob-registry 的 MOB_DROPS 掷骰（保底必得、50% 加成次数、rare 独立掷）· rollBlockDrop 读 BLOCKS.drop 三元组（可选第三参手持工具：剪刀 × shearDrop 存在时掷专属表——剪树叶得树叶方块，爆炸路径不传天然走默认表）· pickupCheck 拾取距离（≤0.6 收集 · ≤2.5 真空吸附），掷骰语义收在这里、表只存数据；壳段管实体生命周期——落地弹跳一次 → 贴地浮动+缓旋 → 2.5 格内加速飞向玩家 → 0.6 格触发收集回调（签名 (itemId, n, dur?)，dur 仅玩家丢弃件携带；返回 false=背包满拒收，停在地上稍后再试）→ 到期静默消失（逐实体 life，缺省 3 分钟）。spawn 第六参 opts 供玩家丢弃件（docs/bag-and-drop-design.md §1）：{vx,vz} 定向初速 · {stillT} 拾取静默秒 · {holdFar} 「玩家离开过吸附圈才解锁拾取」门（扔地上=放下而非喂回）· {life} 存留秒 · {dur} 耐久随件 · {thrown} 丢弃旗（模式层退场回收判据）。图标经全局 iconOf（存在像素图标工坊则优先像素图）、emoji 兜底，本模块只消费不定义。
_Avoid_: 战利品系统（散称）、把掉落表掷骰写在模式层（语义归这里）

**像素图标工坊**:
手绘像素图标的工坊（js/icons.js）：16×16 字符画（字符查表上色，'.'=透明）→ 关平滑放大 64×64 → dataURL。tankIcon（主菜单坦克卡入口图标——emoji 各平台渲染不可控）+ 物品图标扩展 itemIcon/iconOf：ITEM_PIX 字符画数据表覆盖 ITEMS 全量（工具 16 条共用 4 张字符画，'#'主/'+'亮/'-'暗 三字符按木/石/铁/钻四阶色板替换，色板与 mkToolDef 同源），一期已全量替换 emoji 占位；iconOf 是物品图标统一出口——有像素图返 dataURL、未手绘返 emoji 文本、未注册返空串，掉落物 Sprite/快捷栏 item 槽/配方书卡片共用；iconOfGray 灰版出口（2026-11 缺料观感）——色板字符串按亮度去饱和〔GRAY_MIX 单档〕重画同款管线，无像素图回落 iconOf、emoji 由调用方 opacity 兜底，替代 CSS filter: grayscale 的逐卡离屏栅格化。怪物头像在怪物库，专注图标在 focus-icons.js。管线同形内联（mobs.face/tank icon 的放大尾、focus-icons 的 to96）是工坊声明的分地而非失控散写——底座化已裁决不做（2026-10，证据与重开条件见 docs/pixel-pipeline-design.md）。
_Avoid_: emoji 图标（各平台渲染不可控）、把图标绘制散写在各消费方

**按钮像素图标工坊**:
全游戏按钮/chrome 图标的唯一工坊（js/button-icons.js，应用层·图标资源）：16×16 手绘字符画走像素图标工坊同款管线（复用 drawArt/pixToURL64），替换全部按钮 emoji（⬆️📷⛏️🎒🧹✕🎵❤ 等——各平台渲染不可控）。语义与视觉语言对照 MC 一手来源逐条调研（docs/mc-button-icons-research.md；版权口径 D13——只取语义与观感语言，像素全部自绘）。委托不二画：物品系按钮（镐/剑/苹果/箱…）直接走 itemIcon 同一图源，坦克/苦力怕/鬼村长复用 tankIcon/Mobs.face/chiefFace。interface：btnIcon(name)→dataURL|'' · btnImg(name, cls)→img HTML · BTN_PIX（字符画表）· BTN_CARD_ICON（模式卡图标键表，注入走模式注册表驱动）。触屏按钮经引擎层 input.js 的 Input.icon seam 注入（引擎不反向依赖应用层，main.js 组合根接线，未注入回落中文文案）；静态 index.html 按钮（菜单卡/返回/音量/出发）由工坊加载期 IIFE 手术式换装（只动文本节点，不重建已接线的元素）；面板 chrome 图标在 show() 期注入（构造期工坊可能未加载——adventure.js 顶层建面板，boot 冒烟守此加载序）。防错网：test/button-icons.test.js 扫 js/** 全部 icon:'…'/btnImg('…') 字面量 ⊆ 工坊键集。
_Avoid_: 按钮用 emoji（观感业余且各平台字形漂移）、把按钮图标画进像素图标工坊的 ITEM_PIX（那是物品图标的地界）、在引擎层直连 btnIcon（必须走 Input.icon seam）

**探险核心（AdventureCore）**:
应用层纯核心（js/adventure-core.js，零 THREE 零 DOM，有单测）：探险模式的政策与地形段——地图常量表（湖/矿坑/山洞/巢穴/矿带）、确定性建场一族（advBuildWorld）、**下界段**（常量表 ADV_PORTAL〔门框宽×高+传送冷却秒〕/ADV_NETHER〔平地顶层/回程门位/落点〕· advNetherBuild 下界建场〔平地下界岩+3×3 成片熔岩池，SceneKit.rand 确定性布池〕· advPortalFrame 整座门〔set 注入缝：场景基座传 setBlockRaw，玩家放置传逐格记账 sink〕· advInPortal 门面 O(1) 判定〔脚/头格任一为 B_PORTAL，read 注入，玩家门与回程门同一条判据〕· advPortalSiteOk 放置校验〔包围盒全空气+玩家不入盒〕· advPortalExit 回程落点〔来向退 2.5 格+yaw 反向〕；设计权威 docs/nether-merge-design.md）、政策纯函数（死亡计划/巢穴节拍/挥击与怪物伤害/击杀掉落清单/收集播报/蓄力步进/放置合法性/食物政策/树苗计时/**农田四判定与配方解锁表**〔advHoeOk/advPlantOk/advWheatNext/advRipenOk + ADV_RECIPE_UNLOCK/advUnlockedRecipes，docs/farm-and-recipe-design.md D2/D3〕/站点判定/炉存档校验/TNT 掷骰与衰减/大宝箱阶梯与入箱 advChestNext·advChestPut、政策下沉包〔世界读/随机/动作全经注入 seam〕：回小屋冷却 advHomeReady · 床边出生位选址 advBedSpot（方块读注入）· 两格床放置校验 advBedSiteOk（正典形「床头在轴向较小坐标端」落格; 配对破坏见「配对方块」词条, 2026-11-04 候选①迁出）· TNT 短按/按住二分纯步进 advTntTapStep · **级联清单→edits 账本的记账编排 advCascadeLedger**（存档红线件：移动两格先原格后落格、动作经 sink 注入，观感留壳）· 树苗长成足迹记账 advGrowMark（y..y+7/±2 界限=重进幂等关键）· TNT 半径遍历 advExplodeCells/波及清单 advTntWave · 闲逛节拍 advAmbleStep（随机注入）· 出箱 advChestTake（与 advChestPut 镜像））、石阵夜晚彩蛋（advStoneAltarHit 灯坛命中 + advStoneEggPick 昼夜分支，ADV_STONE_EGG_* 节流/赠礼常量——观感归壳）、任务表 ADV_QUESTS 与计数键口径、提醒政策三件（低耐久预警/背包快满/工具坏话术）。地图行化：巢穴池/夜怪池改为地图行缺省注入（ADV_HOME_ROW，advNestStep/advNightStep 签名零改动），ADV_QUESTS 扩远征章 10 条+解锁反查 advUnlockQuest；四图注册表与切图/地图门政策见「冒险地图」「传送门阵」词条。壳（js/modes/adventure.js）只留 mkMode 装配/THREE·DOM 观感/话术/生命周期，经共享词法环境消费。
_Avoid_: 把政策纯函数写回模式壳（S1 剥核先例：world→mesh-core / tank→tank-core / mobs→mob-core）

**冒险地图**:
应用层纯核心（js/adventure-maps-core.js，零 THREE 零 DOM，有同名单测）：探险模式多地图体系（home/desert/snow/swamp 四图）的数据唯一权威——**ADV_MAPS 注册表每行=一张图**：id · name/hud（HUD 图名行）· palette 调色板四元组（地表/植被/水/天基准色 RGB 0..1——壳 advApplyMapPalette 据此换天/雾/水色，先于装场）· build 建场函数（确定性零 Math.random，两次建场逐字节一致是单测红线）· nests 巢穴池 · nightPool 夜怪池（**替换语义**：整池换防不混刷——desert 无 zombie 有 husk / snow 无 skeleton 有 stray / swamp 无 skeleton 有 bogged+slime）· gates 门位清单 · livestock 畜牧分布键（四畜全套留 home）· swamp 行另带 witchHut 常驻标记；home 行并入探险核心的 ADV_HOME_ROW（同一引用不复制），结构坐标的底层唯一权威在图常量 ADV_DESERT/ADV_SNOW/ADV_SWAMP（行字段从图常量派生同引用，坐标不写两处）。政策纯函数：advMapUnlocked 门解锁判定（任务档 counts 键 ADV_UNLOCK_KEYS）· advGateHoldStep 门面站桩步进（2s 可反悔，状态进 {t,fire} 出）· advMapArriveAt(gate)/advMapArrive(row) 到达落点（回程门内侧 2.5 格、面朝外，advPortalExit 同口径）· advMapDeathPlan 死亡回家（远征图死=满血+home 门口）。**切图=壳层 advSetMap 唯一入口**（换桶→清场→调色板→建场+当前桶重放→出生→怪物重播；nether 期间不切图、保持最后主世界图）；存档按图分桶（世界档 edits 图桶+当前图键 map，含 nether 桶，老档自动迁移）。设计权威 docs/adventure-maps-design.md。
_Avoid_: 生态群系/大地图（散称——一张图是一行注册表数据+一个建场函数，不是生物群系生成器）、把地图行数据写进壳层（行数据唯一权威在本核心，壳只消费；门位/巢穴/调色板同理）

**竞技场核心（ArenaCore）**:
应用层纯核心（js/arena-core.js，零 THREE 零 DOM，有单测）：竞技场模式的政策与数值段唯一权威——常数表（ARENA 几何〔中心由 config 世界尺寸加载期派生〕· HOTBAR 选块物品栏 · ARENA_POWER 配平战力 · ID_* 地形方块别名 · TIER_MULT/TIER_NAME 晋升档位 · COUNTER 克制关系 · FLY_KNOCK_R/FLY_ORBIT_R 飞行边界两档 · MAX_MOBS 数量上限）· 叶子纯函数（angleLerp 环形角度插值 · mobSpeed 移速修正 · tierStars/tierHot 晋升星级名牌 · comebackMult 翻盘系数〔入参为双方总血量占比〕 · fusingCreeperNear 苦力怕合体探测〔入参为读条清单〕）· 配平三件套（unitPower/teamPower/balanceTeams，选边 lastEdited 与写回归壳）· 晋升阈值公式 promoThresholds · 击杀信用判定半 killCredit（观感半 levelUp 留壳）· 队伍血量占比 teamHpFrac · 编队池构造与抽取（mixPool/mixAvgPower/mixBuckets/pickMix，核心零 Mobs 依赖——spawnable 清单与 MOB_TYPES 由壳注入）· 地形段（floorBlock/wallBlock/generate）· 快照→意图段——索敌权重 retarget（候选快照+rand 注入；权重是玩法概念，不进 mob-core/combat-core）· 袭击协同计数 raidTick · 分裂决策半 splitReq（返回延迟队列条目）· 计时递减半 decayTimers（13 字段，光环呼吸留壳）· 判负判定半 battleEnd · 骷髅节奏两件 volleyDiv/skeletonHeavySwing · 阴风判定 ghostChill · 家传技能 tick 族（rageTick/burstTick/chargeTick/guardTick/blinkTick，统一信封意图 writes/tint/buff/shock/tp/fx·sfx 标签）· 晋升数值半 levelUpIntent（heal 基数=新上限，壳按 m.maxHp 算）· 击杀结算决策半 awardKillPlan（苦力怕特权转投）· 技能表 FAMILY_SKILLS/MOB_QUIRKS（声明式，tick 直引 core 函数；laser 旗标型 tickLaserCharge **拍板永久留壳**——它是壳的 vocabulary）· 分发 familyMain/familyTick/familyOnDead。统一口径：**输入快照→输出纯数据（字段新值、队列条目或意图信封），core 不碰 Mobs 实例与观感**，壳负责落回字段与 fx/sfx。依赖：config（WORLD_W/WORLD_D 加载期求几何）· mob-registry（MOB_TYPES 调用期折算）· voxel 的 hashRand/setBlockRaw 与 scene-kit 的 SceneKit 经全局名调用期解析，加载序在前，Node 测试先载四件再 require。壳（js/modes/arena.js）只留观感/编排/装配（SKILL_FX 观感参数表与 landSkill 意图落回 · tickLaserCharge · 弹道挂件 · 配平 UI 与会话状态 autoBalance/lastEdited/teamInitHp），经共享词法环境消费。
_Avoid_: 把观感挂件/弹道 mesh 写进 core（留壳）、tickLaserCharge 迁入 core（拍板永久留壳——状态机×三类意图×观感交织，它是壳的 vocabulary）、与 mob-core/combat-core 重复建 vocabulary（身体本能/弹道步进在那边，索敌权重是玩法概念归本 core）、把 lastEdited/autoBalance/teamInitHp 等会话状态搬进 core（选边与写回归壳）、core 反向写 Mobs 实例（快照进、意图出）

**训练营机制核心（CampCore）**:
应用层纯核心（js/camp-core.js，零 THREE·零 DOM·有单测）：两训练营家族逐字镜像机制的唯一实现——mkStampBook 图章一本工厂（rewards/keepDays/dailyCap 注入，30 步长递进线，八件 record/trim/count/milestones/rewardsDue/rewardFor/rewardClaimed/nextLine）、日期三件套 todayStr（委托 budgetDateStr 唯一拼装点）/dayIndex/trimLog（未来日期保留的零惩罚口径）、loot 基座 pickWeighted/grantLoot（余量静默+full 标记）；家族函数名（stampRecord/mathStampRecord 等）是 focus-levels/math-levels 的薄委托 interface；掷骰政策（段位变率 vs 族池）留各自 levels。
_Avoid_: 把两家族函数当独立实现（历史认知——机制已同源）、把掷骰政策塞进 CampCore（政策不对称是有意设计）、在 levels 之外再复制图章/裁剪逻辑

**背包壳（Backpack）**:
应用层薄壳（js/backpack.js）：全游戏唯一背包存档键的唯一持有者（ADR 0002——专注训练营接入物品系统后升格为跨模式共享背包，未来消费方必须经此壳，不得自开存档键；test/backpack.test.js 以键字面量守门）。interface：mkBackpack() → {inv（可变容量背包本体，27 基础/33 扩容档，引用跨 load 稳定）· load（原地换槽，长度随存档走）· save}；背包规则全部归背包核心，本壳不复制。
_Avoid_: inventory_save 直开（消费方自建存档槽违反 ADR 0002）、背包存档服务（散称）

**载具（Tank）**:
引擎层的可驾驶实体模块：体素建模（含履带滚动/炮管后坐）、上下车状态机（toggle 返回 entered/exited/far）、相机锚源挂载、输入映射与开炮。坦克型号注册表（config 的 TANK_MODELS）驱动六款坦克（迷彩战车 · 沙漠之鹰 · 极地冰狼 · 熔岩勇士 · 雷霆战神 · 张廷彧号）：性能经 spec 透传坦克驾驶核心逐键回落基线，建模、炮弹观感（弹色/曳光/爆风）与像素图标（icon）各款一套；可选 salvo 齐射与 homing 追踪（转向数学在 TankCore.homeShell 纯函数，敌人坐标经 targeter 钩子注入）。interface：place（含 model 型号键）/ update / toggle / driving / nearby（返回 {d, name}）/ at（驾驶中车体状态快照 {x,y,z,yaw}，供碾压/索敌；不外泄可变物理状态）/ exitAll / clear / fire / onExplode / targeter / icon（另 protect 爆炸保护与 obstacle 炮弹障碍两个模式钩子）。model(key) 是型号查询的单一回落（未知键回落 classic 并告警，模式层不得手抄 || 回落）；模式钩子为会话级接线——clear() 只清实体不解除钩子，模式加载时注册一次即可。驾驶物理、炮弹弹道与爆炸破坏收在坦克驾驶核心（TankCore，纯核心：差速转向、惯性、履带爬台阶、最近车距门控、追踪转向、球形爆炸）；提示文案与话术在模式层。
_Avoid_: 坦克实体、载具系统、坦克皮肤（型号不止换色，性能/炮弹/建模整套不同）

**怪物库（Mobs）**:
引擎层的怪物实体模块：全怪物建模走造型档案（js/mob-look/&lt;type&gt;.js 一怪一文件〔官方像素骨架+自绘贴图，见「造型档案」词条〕——消费点一律走 rigOf 直查；实例化合批渲染——每型一份贴图材质）、数值表驱动（js/mob-registry.js 的 MOB_TYPES——-registry 契约；旗标 ranged/boom/fly/boss 决定行为模式）、血量/受击（闪白·踉跄·击退）/死亡（倒地沉没）/游荡的通用本能。interface：spawn / update / render / hit / near / clear / onDeath（击杀事件：hit 判定存活→死亡的瞬间逐回调恰一次、参数为怪物实体；引擎只报事件不解释死因不做掉落，掷骰归消费方，clear 一并解除注册）（附 list / face / hasSlot / families 谱系分组查询（面板分组唯一入口：按主族归组、无族落独行侠、FAMILIES 未定义时退化单桶；帧序契约在 mobs.js 头注释——update 与模式 AI 相对顺序宽容（dead||gone 双侧自兜底），render 必须最后）/ gait 步态+战斗姿态（第 4 参 attackT 窗口 → 通用挥臂——挥击手=持械手：骨架表 weaponArm 声明持械臂（造型档案声明字段，held 追加骨挂 armL），缺省抡右拳/头前扑，竞技场与探险同一条入口）/ debrisColor 击杀碎块色，以及意图 API——stagger 硬直 / pulseTint 着色 / scaleTo 体型 / move·setPos 水平位移（位移即贴地——贴地收尾是引擎内部序，调用方不可见） / shift 无碰撞平移（不贴地） / steer 面向 / heal·setMaxHp 生命 / remove 立即移除 / settle 贴地回巡航（独立出口：无位移收敛兜底） / walkDist 实走距离·索敌口径 / groundUnderAt 列边判据查询（墙拦/洞底贴地单源，竞技场移动注入消费——候选④），模式不直写引擎的位移/生命/硬直/着色/体型字段，战斗节拍字段（attackCd/attackT/target）由 spawn 置零、模式读写（可写字段白名单见 mobs.js 头注释）。战斗 AI、阵营、晋升、表扬话术在模式层，模式可在 spawn 返回的怪物上挂私有字段；竞技场与坦克演习场都是它的调用方，实例数组归它私有。
_Avoid_: 怪物系统（散称）、mob 数组（那是实现）

**怪物谱系（Mob Taxonomy）**:
怪物种类的双层分类体系：行为原型（proto，战斗 AI 模板位：冲锋/弹道/自爆/伏击/俯冲/炮台/分裂/游击 + 闲逛 grazer=无战斗占位）× 种族（family 标签数组，**种族=长相接近的血统组**，守卫组是唯一职责组例外；不按地域/维度分族；**无兜底族**——每怪必归种族，单员族合法（龙族/海族））。数据在 js/mob-registry.js（-registry 契约，2026-10 自 config 拆出）：MOB_TYPES（family 有序多标签，首位=主族；多族合法——僵尸猪灵/僵尸疣猪兽=猪物种+僵尸血统）+ FAMILIES/PROTOS 注册表；主族折算与家传技能表（FAMILY_SKILLS）/个体特化表（MOB_QUIRKS，tick 钩子型（末影人颤栗瞬移）、laser 声明型（守卫者系蓄力激光）、familySkill:false 豁免型）在 js/arena-core.js（2026-10 随竞技场剥核迁入，见「竞技场核心」词条）；面板分组走怪物库 families()（内联簇式：组头+组员成簇随行流动，未注册键兜底键名不丢桶）。12 个种族：僵尸一家（狂暴）/骷髅一家（强力节奏）/虫虫族（疾爬突进）/猪猪一家（蛮冲）/鬼一族（阴风）/守卫组（磐石）/灾厄帮（袭击协同）/软软族（分裂）/草木族/龙族/海族（后三族家传三期补）/农场一家（passive 牧场动物，见「牧场」词条——不进战斗面板）；个体特化=每怪至多一招；新怪按变体公式"同族骨架⊕环境特化⊕一招专属⊕数值微调"扩展。
_Avoid_: 怪物分类（散称）、怪物种族（单继承树的暗示——谱系是多标签组合）、按地域/维度分族（下界帮已撤——那是产地不是物种）、独行侠（兜底族已撤——每怪必归种族）

**造型档案（MobLook）**:
怪物/人物「一怪一对象」的造型唯一权威（js/mob-look-kit.js 缝 + js/mob-look/&lt;type&gt;.js 一怪一文件声明，文件名=declare 键 ∈ 战斗注册表 MOB_TYPES∪player ∪ town_ 镇民注册表（town-npc-registry）双域——键与文件名零变换，设计 docs/mob-look-design.md）：声明 = {base 基座骨 · bones 追加骨（含 axis 翼槽/cube 级 rx·rz 倾斜/inflate overlay）· tex 自绘贴图（五档 32/64/128/256/512；tex.dens 密度乘子缺省 1——>1 时画布与 UV 区按乘子放大而几何/枢轴不动〔SK-2 路 A，spec §3.2〕，player 2× 档 256² 为 SK-2 交付密度，其余 look 零漂移；tex.patch(g, R) 变体补丁画笔——在基座缓冲的独立副本落墨，基座缓存零污染〔T-FOR-07〕）· from 变体基座键（变体档案 <base>-<variant> 必声明且与名内基座一致〔T-FOR-07〕）· armStyle 步态 · weaponArm · debris 碎块色 · scale}，几何全部**官方模型像素**（1px=1/16 格，数据源与逐怪规格见 docs/mc-mob-models-research.md——D13 版权口径：只取结构比例，像素自绘）。四种基座生成器（人形 humanoid〔headW 宽头参数〕/ 细骨 skeleton / 灾厄 illager〔头 8×10×8+鼻+袍 overlay〕/ 四足 quad〔bodyUV/headUV/legUVs 布局覆写；wool 参数=羊毛**独立骨** woolBody/woolHead——身/头同盒 inflate 的第二层不再是同槽第二盒，独立成槽渲染侧才好做逐实例隐藏，羊毛头骨 poseKey:'head' 随头俯仰〕）+ 自有骨架（苦力怕/蜘蛛式全量 bones）+ scale 变体（基座骨×系数）。kit 负责：px→世界换算（怪物 z 镜像成 +Z / 玩家傀儡 −Z 原生——同一份数据的两个 adapter）· 六面 UV 铺展（区域自外部看，inflate overlay 一等字段）· 程序贴图（纯数据缓冲+种子化随机，画布惰性，texture-atlas 同惯例）· 头像裁切（head 正面→16×16，Mobs.face 自动跟皮肤）· 碎块色。消费方：mobs.js（rigOf 直查；实体 hideSlots 数组=逐实例跳过槽位的引擎能力，剪毛羊隐藏羊毛骨用）· avatar.js（puppet 傀儡）。全覆盖白名单三道（超集口径，非等式；订正批 2026-12-01 · 依据 T-FOR-07 评审③）：① 存量键集（MOB_TYPES 全怪除 mix + player）⊆ keys——注册表加怪漏档案仍红（漏迁即红）；② 非 MOB_TYPES 键必 town_ 前缀且 ∈ 镇民注册表键集——私生 look 即红；③ 变体键 <base>-<variant> 放行须声明 from 且与名内基座一致——变体缺「基于谁」或基座不符即红（T-FOR-07）。test/mob-look.test.js 断言键集/布局合法性（不出界+无部分重叠）/贴图全覆盖/确定性。
_Avoid_: 皮肤文件（那是官方素材概念，这里全部程序自绘）、把贴图/UV/镜像换算散写回消费方（语义单份在 kit）、MOB_RIG（已拆——造型档案是唯一骨架权威，消费点一律走 rigOf）

**战斗核心（CombatCore）**:
引擎层纯逻辑模块（js/combat-core.js，零全局依赖，有单测）：leadAim 预测弹道方向（目标移动提前量 + 重力补偿抬枪）、tickCadence 攻击节拍递减（attackCd/attackT，与 Mobs.spawn 置零配套）、hitBody 投射物对身体的盒判定（水平 hitR × 垂直身高段）、stepShot 弹道步进（C6-T1：重力/寿命/欧拉积分/撞块，非变更式返回 {vel,life,x,y,z,hitBlock,dead}，getBlock 注入保零全局——竞技场/下界/探险三份手写步进并一于此；hitBlock 单列保竞技场巨石口径：撞块触发 AoE、寿命尽只移除）。竞技场箭矢/巨石与探险骷髅箭都是它的调用方（历史调用方下界火球已随模式退役）。弹道观感与伤害政策留在模式层。
_Avoid_: 弹道系统（散称）、AI 核心（它不懂战术与阵营）、把弹道步进写回模式层（三份曾各自手写）

**应用层（Application）**:
玩法与政策所在之处：游戏模式、每日预算、存档、语音、菜单。应用可依赖引擎，引擎不得依赖应用。
_Avoid_: 上层、业务层、游戏逻辑层

**模式注册表（ModeRegistry）**:
游玩模式清单的唯一权威（js/mode-registry.js，纯数据+纯函数）：一行派生模式卡/菜单页/返回/出发按钮的 DOM id、脚本路径、儿童时限成员、限额文案里的模式名。main.js 只消费不另持影子——唯一存留是 MODES 手写映射：它是注册表的**仅存合法影子**（模式对象是经典 script 顶层 const，纯数据 registry 反射不到；2026-10 模式切换收口已上双道断言——boot 探针动态键集等价/每键 init 可调 + registry 测试静态源断言，漏行在 CI 当场红，而不是等孩子点新卡炸 undefined.init()）；命名约定（id ↔ cardXxx ↔ menuXxx）由 test/mode-registry.test.js 对着 index.html 逐条断言。
_Avoid_: MODE_CARDS（历史名——三份影子表达已归一）、模式列表散称

**切换清场（switchMode 兜底）**:
模式切换的共享层单一收口（js/main.js switchMode，位于旧模式 cleanup 之后、新模式 init 之前，与 Fx.clear/clearWorld 同拍）：清 Mobs/Tank/Drops 三本共享实体账 + 复位 Avatar 手持物（PLAYER.heldItem）与 voxel.js 的 flyMode——只收共享引擎层的实体账与跨模式存活状态；模式私有物（自管投射物/面板/计时队列）仍归各模式 cleanup，兜底不是其替代（保守版各模式 cleanup 共性行保留为幂等双保险）。两个守恒契约定时序：① Tank.clear 只清实体不解除模式钩子（钩子会话级常驻，tank-range 加载期一次注册）→ 无条件清安全幂等；② Mobs/Drops 的 clear 解除会话回调、由新模式 init 重挂 → 兜底必须在新 init 之前，放之后会抹掉刚挂的回调。拍板记录见 docs/mode-switch-unification-design.md（候选 4，2026-10）。
_Avoid_: 把兜底当模式 cleanup 的替代（私有物不清）、在兜底里解除 Tank 钩子（不存在该 API，契约禁）

**城镇地图核心（TownMapCore）**:
应用层纯核心（js/town-map-core.js，零运行时依赖，有同名单测）：Midport Village 城镇布局唯一权威——一份确定性纯数据 TOWN_MAP 十段（core 核心区闭域+size/groundY · plaza 广场闭域 · beyond 越界白名单五段闭域（ADR-0013，T0 判据票）· zones 六带清单 · anchors 导览锚〔spawn 唯一，南主路上面北〕· prefab/roads/ground/backdrop/scatter 六清单，闭区间整数坐标，z 小=北）+ 建场步骤平铺纯函数 townBuildSteps()：六清单按 phase 全序展开成一张步骤表（地表→远景→路网→建筑→散布→锚点，docs/town-architecture-design.md §5.1.6 建场次序；每步=源条目浅拷贝+phase 标签，同参同输出零副作用），嵌套 v 与源清单共享引用、消费方只读。坐标拍板全部藏在这里——建场装配与材质注入只消费不自定坐标（js/adventure-dims-core.js 维度段起被 townBuild 的 townAssemblyPhases/townSpawnIntent 消费；T-MAP-03 起实拼注入）。
_Avoid_: 城镇地图（散称）——模块名唯一，指代 js/town-map-core.js 时一律称城镇地图核心/TownMapCore

**城镇交互核心（TownInteractCore）**:
应用层纯核心（js/town-interact-core.js，零 THREE·零 DOM·零墙钟·零运行时依赖，有同名单测）：城镇场景内交互锚点与轻任务状态钩子的数据与事件协议层——冻结协议常量 TOWN_UI_EVENTS（四事件名表）· TOWN_INTERACT_KINDS（交互四类 landmark|npc|prop|task）· TOWN_SESSION_KINDS（会话五值 greet|tour|seek|help|care），注册清单 TOWN_INTERACTS（二十条：六锚点条目 id 恒等 TOWN_MAP.anchors 锚 id，三轻任务 task: 前缀，11 条 npc 条目 id 恒等注册表站位锚 npc: 前缀〔T-NPC-10 入册，iconKey 走 UI-01 语义键定稿：村民统一 help/G01 care〕）；townInteractRegistry(清单?) 纯派生（校验拼写域即抛，锚点坐标单源 TOWN_MAP.anchors，taskRef 恒派生自 id，同参同输出零副作用）· townTargetOf（消费最小面恰六键 {id,kind,iconKey,label,anchor,state}）· 状态机 mkTownTargets({emit}) → {focus, found, reset, snapshot}：focus(id|null) 切主目标发 target/focus、found(id) 单向 active→done 发 target/update、reset 全量回 active 零事件、snapshot 拷贝隔离，事件经 events+emit 暴露，状态域只有 active|done（零惩罚）；HUD/指针/对话框只消费此 seam（渲染归 T-UI 线）。
_Avoid_: 城镇交互系统（散称）、把 HUD/指针渲染/对话框组件写进核心（本件只产数据与事件，观感归 T-UI）、给状态机加失败/倒计时/墙钟语义（零惩罚协议红线）

**城镇 HUD 决策核心（TownUiCore）**:
应用层纯核心（js/town-ui-core.js，零 THREE·零 DOM·零墙钟·零运行时依赖，有同名单测）：城镇内 HUD 的全部决策拍板单收口——冻结参数表 TOWN_UI_PARAMS（U4-U8+P 前缀布局/收敛/阈值全键，深冻结含区间数组，PO 一处改）· 纯状态机 townHudCardState(state, event) → {state, intents}（五态 hidden|idle-exploring|active|step-done|dialog-dimmed，任意事件序列无失败态零惩罚；intents 恰 praise-show|tts-hint；会话中零新意图）· townHudDimming(state, dialogOpen) → L1-L4 显隐档（L4 恒 normal，安全返回不收敛）· townHintSentence(label) 纯话术（「我们去X吧！」）。适配层只消费此 seam；DOM/语音/计时落地归城镇 HUD 适配层。

_Avoid_: 墙钟/定时语义进核心（停留与表扬节奏归装配层计时）、HUD 决策散写进 adventure.js（拍板唯一在此）、浅冻结核心参数表（区间数组同样 Object.isFrozen）

**会话状态机纯核心（TownDialogCore）**:
应用层纯核心（js/town-dialog-core.js，零 THREE·零 DOM·零墙钟·零运行时依赖，有同名单测）：小镇 NPC 会话的全部决策拍板单收口——九态状态机+关闭三值路由+徽章累积+TTS 仲裁+HUD 收敛档+三件套视图/话术派生；DOM/语音/计时落地归城镇 HUD 适配层（js/town-ui.js 会话三件套段）。interface：DIALOG_STATES（冻结九态 idle|bubble|greet|guide|seek|help|respond|praise|complete）· DIALOG_INTENTS（冻结十一意图）· DIALOG_TRANSITIONS（冻结转移表，数组值=多值边：payload.to 显式优先→route 按 sessionKind→next-step 缺省 complete）· DIALOG_OPTS（冻结参数表 B1-B8+N 系，零倒计时零失败键）· TTS_PRIORITIES（五级 ambient 0/aTask 2/step 4/praise 4/replay 5）· DIALOG_EVENTS（事件名常量）· ROUTE_BY_KIND（route 分路映射 sessionKind→目标态，冻结三键 tour|seek|help；映射本体单份在 core，T-NPC-11 起随 CJS 导出面双栖可见：浏览器共享词法/CJS 同源一份，适配层驱动缝的在册判据经此单份消费）· mkDialogMachine({emit}) → {handle, state, snapshot}（非法意图零惩罚拒绝；open 恰发一次；close 三值 deferred|done|continue 且事件先于复位派生；snapshot 深拷贝）· dialogBadgesAfter（尾追加封顶丢新入参零突变）· ttsPlanFor（drop|now|queue 三裁决）· hudConvergenceFor（A 收敛档单源）· dialogViewFor（三件套视图，只出语义键）· dialogUtterFor（{n} 插值，无句态返回 null）。
_Avoid_: 墙钟/表扬停留节奏进核心（归装配层 timer）、emoji/glyph 进视图（只出语义键，翻译归装配层）、给会话加倒计时/失败/惩罚语义（零压力红线）

**镇民注册表（TownNpcRegistry）**:
应用层纯数据注册表（js/town-npc-registry.js，-registry 契约，零 THREE·零 DOM·零墙钟·零随机，有同名单测）：14 实体（V01~V10 十村民 + G01 铁傀儡 + A01~A03 氛围动物）模型清单的唯一权威——命名/贴图引用/几何血统/配色出处/站位锚引用/交互协议形状一处收口，消费方只派生不复制（不入 MOB_TYPES 战斗注册表，引擎渲染管线由 mob-look-kit 共享，look 白名单走 town_ 前缀域）。interface：TOWN_NPCS（14 行纯数据，行键集按 category 恰好定型：villager/golem 各 15 键 · animal 12 键，动物零交互字段）· townNpcRegistry(list?) 纯函数（校验+快照：id/key 唯一 · category/sessionKind 拼写域 · 动物必无 sessionKind · look 与锚点在册性 · tex 声明一致，违规值进消息构造即抛；快照=源字段透传+label(name)+faceSrc('facePixels')，同参同输出零副作用）。依赖均经全局名调用期解析：MobLookKit（has/textureBuffer）· TOWN_SESSION_KINDS（town-interact-core 冻结五值）· TOWN_NPC_ANCHORS（站位锚在册性）。
_Avoid_: 镇民清单散称复制（消费方只派生不复制）、把镇民塞进 MOB_TYPES 战斗注册表（镇民不入战斗）、村民表（漏 G01 与动物——注册的是 14 实体不止村民）

**镇民锚点表（TownNpcAnchorCore）**:
应用层纯核心（js/town-npc-anchor-core.js，零运行时依赖，有同名单测）：14 实体站位与巡逻锚点的唯一权威——一份确定性纯数据航点表 + 纯取数器，藏住全部站位坐标拍板；锚点只在到站（legIndex 变化）时跳变，不随移动插值。interface：TOWN_NPC_ANCHORS（14 行纯数据，每行恰四键 {id, npcId, waypoints, note}；id = 'npc:' + npcId 小写，镜像 task: 先例，与 TOWN_MAP.anchors 导览锚 id 空间零碰撞；静态站位=单航点，G01 巡逻环=四航点轴对齐闭环；航点恰四键 {x,y,z,face}，face ∈ 上/北/南/东/西 五值朝向词表，y 恒=groundY 贴地）· anchorOf(id, legIndex) → {x,y,z,face} 快照拷贝（静态锚任意 legIndex 恒返 waypoints[0]，巡逻锚归一取模、负数归一到末腿，未知 id 抛拼写域错，每次新对象外部改写不反渗数据表）· anchorChanged(prev, next) → boolean（快照比较纯谓词：四键 {x,y,z,face} 逐键比较，任一异即真；任一侧非对象保守判真——宁重发不漏发；T-NPC-12 重发判定落）。站位合法性（不压脚印/避散布/避导览锚/巡逻可走/语义窗口）全在测试侧锁死，镜像 town-map-core 先例；站位锚 14 行已升格并入 TOWN_MAP.anchors 成单一布局权威（T-NPC-10 会师落位），本表保留为航点计划+anchorOf 真源，双表一致性由对账测试锁。
_Avoid_: 站位坐标散写消费方（坐标拍板唯一在本表）、双表漂移（并入后 TOWN_NPC_ANCHORS 与 TOWN_MAP.anchors 改其一必过对账测试）、随移动插值（锚点只在到站跳变）

**镇民行为层核心（TownNpcBehaviorCore）**:
应用层纯核心（js/town-npc-behavior-core.js，零运行时依赖，有同名单测）：G01 巡逻环与十三村民日程时间轴的 legIndex 推进者（c2 扩日程面：dayTime 全局单钟驱动四段日程 工作位→聚集→家→回岗，G01 巡逻机与村民日程机并存分流）——纯时间状态机把 T-NPC-12 留白的「legIndex 随时间推进」补上（dt 注入零墙钟零随机，同 dt 序列确定性重放），到站判定=t 计时沿，锚点身份判定单源留在消费机 anchorChanged（本核心不复制重发判定，判据单份红线）。interface 恰十二名（巡逻五名+c2 日程七名）：TOWN_NPC_PATROL（参数表恰六键 {LEG_T=26 每腿秒, DWELL_T=3 到站停驻秒, TURN_T=1.2 起步朝向过渡秒, SWING_HZ=0.9 摆频, WALK_ARM_AMP=0.55, WALK_LEG_AMP=0.7}，字面锁进测试、PO 后验可调）· townPatrolState(anchorId) → 恰七键 {anchorId, leg, t, phase, dwellT, yaw, yawFrom}（leg=当前腿出发航点索引；phase ∈ 'dwell'|'walk'；t=腿内进度 0..1；未知锚 id 抛拼写域错）· townPatrolStep(state, dt) → 新状态对象（入参零突变恒新对象；停驻满 DWELL_T 起步、行走满 LEG_T 到站推进 leg=(leg+1)%n、大 dt 只单过渡不连跳两腿、dt≤0/非有限回落零步）· townPatrolPose(state) → 恰七键 {x, z, yaw, moving, progress, swingPhase, walkPose}（航点线性插值匀速滑行；零 y 键——y 通道归 idle 呼吸；walkPose 恰六键同 idle 形、floatY 恒 0、摆臂/摆腿反号=左臂右腿同相自然步态）· townPatrolLegById(state) → {锚id: legIndex}（「HUD 下一站」语义=(leg+1)%n：行走中标记=到站锚而本体在路上、停驻中=下一站，仅到站帧变值；键域恰巡逻锚，静态 13 锚不进表=零扰动零事件的数据前提）· TOWN_NPC_SCHEDULE（c2 日程参数表恰四键 {SPEED_GPT=1 秒/格, DUSK_T=12040/NIGHT_T=13670/DAWN_T=22330=DAYLIGHT.DIM_KEYS 转折值字面零新魔法数}）· TOWN_SCHEDULE_PLANS（13 村民段表：锚 id 键控每行恰四段 {from,leg,phase}，phase=Daylight.clockPhase 四值词表零新枚举，G01 不在册=装配机种分流判据）· townScheduleLegOf(anchorId, dayTime) → {leg, phase}（纯函数 f(dayTime) 本体，24000 归一回绕、from≤t 左闭沿）· townScheduleState(anchorId, dayTime) → 恰七键（无 dwellT=停驻无时长与巡逻机差异点；leg=当前段目标 leg，夜间进镇直接在家=摆放同源零首拍跳变）· townScheduleStep(state, dayTime, dt)（恒新对象零突变/dt≤0 非有限回落零步/段切起步余量弃/到站 leg+=dir 单沿交接不连跳两腿/腿中段切沿延迟到腿尾=滑行惯性）· townSchedulePose(state)（停驻精确落航点/行走航点线性插值；走摆相位复用 TOWN_NPC_PATROL 摆频三参数，不复制第二份摆频表）· townScheduleLegById(state)（dwell=本体位——村民停驻以小时计，HUD 气泡在脚下；walk=行进目标腿，每腿起步帧恰一跳）。face 双语义拆分（c2）：停驻朝向=锚点 face 语义（工作位 SEM 朝向/聚集面钟塔主轴/家面镇心），行进朝向=legYawOf 几何派生（北 0/南 π/东 −π/2/西 π/2，与 townYawOfFace 前向向量同式）——行进朝向不得复用 face。face→yaw 同式源生 patrolYawOfFace（语义锚定维度段权威 townYawOfFace 同式：north=0/south=π/west=π/2/east=−π/2；不引第二份模块依赖，测试锚定值防漂）。消费机=adventure.js advTownPatrolTick（逐行按「PLANS 在册」分流：日程行 townScheduleStep（dayTime 全局单钟裸名 typeof 守卫）/G01 行 townPatrolStep 原样——step 写赢+产 legById 供 advTownAnchorTick）与 advTownPatrolApply（pose 供给按机种分流：日程行 townSchedulePose/G01 行 townPatrolPose；恒写 root.x/z/yaw+快照同步「快照=实位」T-SEAM-04 缝，仅 moving 帧写四肢、停驻让位 idle——通道分账）；建账=advTownPuppetsPlace 同判据分流（日程锚带初始 leg 建账+摆放同源，prev 账本同源=进镇首拍零重发）。
_Avoid_: legById 键域散写（键域=巡逻锚一项，静态锚进表即漂移零扰动前提）、到站判定复制（身份判定单源在消费机 anchorChanged）、锚点逐帧插值化（裁决三：锚点只在到站跳变，本体滑行是渲染面）、通用动画系统（本核心只服务镇民 14 实体，不开通用注册面）、face 双语义混用（行进朝向复用锚点 face=逆行腿反向朝向——停驻/行进两语义拆分，c2）、日程摆频第二份表（走摆复用 TOWN_NPC_PATROL 三参数，c2）

**镇民适配器（TownNpc）**:
应用层渲染适配件（js/town-npc.js，无后缀 adapter，THREE/DOM 允许且惰性创建，有同名单测）：把注册表条目与造型档案装配成可摆放的渲染傀儡——藏住「注册表→kit 傀儡→站位」装配链，调用方只给 id 与锚点。interface：mkTownNpcPuppet(id, opts?) → 恰四键 {root, bones, look, anchorHeight}（root/bones 系 MobLookKit.puppet(key) 产物透传不改名，look=注册表 key，anchorHeight 格：V 系 2.0/G01 2.7 票面权威字面，动物随几何=声明盒顶字面；显隐预留只透传 bones 不预造 API）· placeTownNpc(puppet, anchor) → 恰四键纯快照 {x, y, z, yaw}（站立面 y+1，townSpawnIntent 先例；入参零突变，不触场景/模式态）· 待机微动画六纯面（案卷③）：townNpcIdleKindOf(look)→形态 kind（humanoid|bird|cat|llama，未知抛中文域错）· townNpcIdlePhaseOffset(id)→确定性 [0,1) 相位错峰（FNV-1a）· townNpcIdlePose(t, kind, params?)→恰六键 {floatY,armSwing,legSwing,headPitch,tailYaw,neckPitch}（全 sin 驱动，形态分通道）· townNpcIdleHeadTarget(bodyYaw,x,z,px,pz,params?)→恰二键 {yaw,engaged}（注视距离门+角域钳）· townNpcIdleHeadStep(cur,target,dt,params?)（±π 回绕最短方向限步+钳）· townNpcIdleApply(puppet,kind,pose,baseY,headYaw)（骨骼旋转+根浮恒幂等，缺骨跳过，骨 position 恒零触）；参数缺省调用期 typeof 懒解析 TOWN_UI_PARAMS（装载序先于 town-ui-core.js），消费机=adventure.js advTownNpcIdleTick（镇维度专属）。face→yaw 单源：placeTownNpc 消费维度段权威 townYawOfFace（js/adventure-dims-core.js），本件自带映射已消名（T-NPC-10 备忘②落槌）。依赖均经全局名调用期解析：MobLookKit（puppet(key)）· TOWN_NPCS（id→key 唯一权威）· townYawOfFace（维度段权威）· TOWN_UI_PARAMS（idle 参数，懒解析）；index.html 挂载已落（T-NPC-10 挂载链）。
_Avoid_: 镇民渲染散写（装配链单收口在此）、傀儡字段突变（入参零突变，快照出口）、face→yaw 映射散写复制（单源=维度段 townYawOfFace，消费不复制）

**城镇 HUD 适配层（TownUi）**:
应用层渲染适配件（js/town-ui.js，无后缀 adapter，DOM/语音/计时落地，有同名单测）：把 TownUiCore 五态决策落成 #townHud 四槽 DOM——机器身份对账（进镇挂/离镇收/新机清，挂点 adventure.js advTownState().targets 只读感知）· townUiTargetEvent(name, payload)（adventure.js 建机步 emit 实参，守卫式）· dialogEvent(name, payload) 会话避让（open 收敛 L1/L2 保持 L4；close 按 prev 恢复，done+taskRef 落完成一步；会话中 praise/tts 意图抑制=会话播报优先）· rAF 250ms 节流对账 · 重播钮 cancel-then-speak。interface：mkTownUi({doc, machineRef, poseRef, speech, timer, showPage, raf}) → {targetEvent, dialogEvent, sync, start, cardState, root} · TownUi（自动实例）。依赖经全局名调用期解析（core 走 CJS 导出面双栖）；index.html 装载序 interact-core < ui-core < 本件 < mode-registry。

_Avoid_: 装载序错置（core 缺席双栖解析落 null，进镇 feed 即炸）、意图落地绕过会话冻结（会话中弹全局表扬/开麦）、L2 槽位越界造指引（归 T-UI-02）

**饥饿核心（HungerCore）**:
应用层纯核心（js/hunger-core.js，零 THREE·零 DOM·零墙钟·零裸随机，有同名单测）：MC Java 三值饥饿系统的全部数学（行为权威 docs/hunger-spec.md，数值权威 docs/mc-hunger-research.md，ADR 0029/0030）——三值账本 hunger 0–20 整数 / sat 隐藏浮点（恒 ≤ hunger） / exh 0–4 计数器（档键短名 hunger/sat/exh，sat/exh 千分位量化、hunger 取整，旧档缺键回落 20/5/0）；耗竭结算 exh≥4.0 即刻：减 4 保溢出 → sat>0 扣 sat 1、sat 尽改扣 hunger 1 → 钳 sat≤hunger；三只秒域节拍器：自然回血（hunger≥18 每 4s +1HP、耗 exh+6.0）、快速回血（hunger 满且 sat>0 每 0.5s +1HP 耗 sat−1.5 替代普通拍）、简单难度饿伤（hunger 0 每 4s −1HP，hp≤10 的拍跳过——不饿死人）；进食政策（hunger+food 钳 20、sat=min(sat+食物sat, hunger)、饱腹禁食、heal 食物饱腹例外、腐肉 sick 概率掷骰折算 exh+3.0）。tick 吐纯数据拍数意图 {regen, fast, starve}，HP 双账本写账与 maxHp 钳归模式层。interface：mkState() · reset(st)（重生/死亡回 20/5/0，回家/睡觉不重置） · accrue(st, acts, H)（耗竭入账后内部结算） · settle(st, H) · tick(st, dt, H, ctx) · canSprint(st, H)（hunger≥H.sprintMin=7，即 >6） · eatPolicy(st, item, opts{rnd, bypassFull, sickExh}) · norm(v, lo, hi, step)（decode 钳域）。参数全注入：H=HUNGER 表逐调用注入（核心不读 config）、dt 由 update 注入（暂停不喂即冻结）、rnd 缺省回落 Math.random（RandCore 同款）；消费方=探险壳 advHungerTick 装配段（体验馆经 advProfile.hunger=false 整段跳过）。
_Avoid_: foodLevel/foodSaturationLevel/foodExhaustionLevel 全名族（档键统一短名 hunger/sat/exh 零映射——GLOSSARY D13 钉名）、把节拍/结算散写回模式层（数学单份在核心，模式层只写 HP 账）、core 直读 config（H 表全注入）、把 ITEMS.food 字段误读为当前饥饿值（那是食物的营养恢复点数，见「营养语义」词条）、为体验馆造第二份饥饿实现（政策缝 hunger:false 关闭，U2 正路）

**疾跑政策缝（setSprintPolicy）**:
voxel.js 玩家段的两枚引擎中性注入缝（ADR 0030，引擎零玩法词红线）——①疾跑政策：`setSprintPolicy(fn)` 意图入口注入「能否疾跑」布尔政策（模式层唯一写面，setGliderEquipped 同款纪律；传 null 复位缺省恒许=现行行为逐字等价，其余模式零波及），physics 疾跑企图点每帧询问 `wantSprint = 企图 && (sprintPolicy ? sprintPolicy() : true)`，政策抛异常按不许计（fail-closed：政策故障不停物理帧也不误放疾跑）；探险装配 `canSprint && !advEating`（进食中疾跑暂停同一缝），cleanup 置 null。②动作米表：`takePlayerMeters()` 清零式读数 {sprintM, swimM, jumps, sprintJumps}（读即清，装配层每帧恰消费一次）——疾跑米=wantSprint 为真帧实际水平位移、swim 态帧入 swimM（蹚水不计）、起跳按疾跑态分桶两桶互斥（autoJump 计入）、滑翔与 flyMode 分支不累计；引擎只给原始计量，耗竭换算（0.1/米等）归 HUNGER 表消费在模式层 HungerCore.accrue。绑定写面=physics 自身+两意图入口（voxel.js 玩家段头注释白名单登记，docs/player-state-seam-design.md 同步）。
_Avoid_: 引擎裸读玩法状态（hunger/eating 等词不进 voxel.js——ADR 0030 硬约束）、模式层直写 sprintPolicy/米表绑定（只经意图入口——直写守门正则暂未覆盖这批新绑定，白名单登记+评审把口，扩列归后继票）、第二份位移采样（米表单份在 physics 帧末进账段）、把门槛数值写进引擎（sprintMin 归 HUNGER 表）、政策故障误放疾跑（fail-closed 口径，异常按不许计）

**饥饿条心条（mkHungerBar/mkHeartsBar）**:
模式面板 kit（ModeKit）HUD 条家族两件（js/mode-kit.js，T-H05/T-H05b，视觉权威 docs/design/hunger-ui-spec.md，契约单测假 doc 注入）：mkHungerBar(opts{doc?, mount?, lowAt?, lowcore?})→{update(hunger, sat) · pop(ms?) · dispose() · root}——10 格鸡腿像素条、每点=半格，满格靠右堆积·半格贴满格左·左端先空（与心条互为镜像朝屏幕中线排空，research §8.1）；sat≤0 根类 sat-empty 整条 ±1px 抖动（MC 正典饱和信号）、hunger<lowAt 根类 hunger-low 亮度脉冲（lowAt 注入 HUNGER.sprintMin=7 即 ≤6 亮，与失疾跑门槛对齐；kit 缺省 7 仅 Node 容错）、pop 进食完成弹跳（advOnEatVisual 缝消费）；mkHeartsBar(opts{doc?, mount?, lowcore?})→{update(hp, maxHp) · dispose() · root}——15 心像素条（maxHp=30 每心 2HP、hpCeil 向上取整、满心靠左·半心贴满心右·右端先空）、hpCeil≤4 根类 hp-low 剧烈抖动。两件签名节流（同档连喂零 DOM 写）、图标委托像素图标工坊/按钮像素图标工坊（调用期 typeof 防御式解析）、img+空 alt 零文字；低核档 lowcore 根类降频不降形。探险装配：pairbar 镜像行容器挂 doc.body（心左鸡腿右），体验馆心条在 hunger 门控外照常装配；临时 🍗/❤️ 文本行已随正式条退役。
_Avoid_: 逐格错相抖动与数值文本 N/20（儿童降噪+零文字红线）、条内自持计时器（状态面喂点每帧重判）、图标第三处二画（委托不二画，chrome 归按钮工坊）、把 kit 缺省 lowAt 当生产值（生产恒注入 HUNGER.sprintMin）、hp-low/sat-empty/hunger-low 类串条（互不串红线，css 扫描守门）

**营养语义（ITEMS Nutrition）**:
ITEMS 食物字段的语义域（js/items-core.js 食物段，ADR 0029 不可逆改写）：`food`=饥饿恢复点数、`sat`=饱和度恢复点数（12 食物对齐 research §7 正典，生肉四件与熟羊肉 sat 为公式推导值 sat=food×档位系数×2 待补取证）、`heal`=一次性直回 HP（存在即兼饱腹例外——现仅金苹果 food4/sat9.6/heal10）、`sick`=恶心概率（腐肉 0.8→命中一次 exh+3.0）；旧「food=直接回血」语义与 `full` 旗标已退役删除（面包 8→5/6、金苹果 30+full→4/9.6/heal——语义域换轨非数值微调），普通食物进食后不再回 HP（食物回饥饿、饥饿回血）。进食交互是探险壳长按状态机（advTryEat/advEatTick）：手持食物按住 1.6 秒（HUNGER.eatS，桌面左右键与触屏按住同口径）→完成扣一件→eatPolicy 三值入账→金苹果 heal 双账本直回→腐肉 sick 掷骰（rnd 注入）→advOnEatVisual 缝发事件（饥饿条 pop 消费）→eat_bite/eat_done 音效；取消（松开/换槽/开面板/滑翔/死亡）零消耗；饱腹拒吃恒算 attempt 不进蓄力；体验馆 bypassFull 豁免随时可吃。
_Avoid_: 把 ITEMS.food 当回血值读（历史语义——P4 改写，见 ADR 0029）、full 旗标（已退役删除，不留双语义过渡）、进食退回瞬发点击（长按是 MC 移动端口径，触屏轻点不再立即进食）、为体验馆另写一份进食实现（bypassFull 政策豁免）、把耗竭速率表写进 items-core（归 config HUNGER 表，消费在 HungerCore）

### 政策与进度

**共享背包（Shared Backpack）**:
全游戏唯一的背包本体（存档键 `inventory_save` 的数据面，政策出 ADR 0002）：27 基础槽、大背包扩容后 33（docs/bag-and-drop-design.md §2）。探险模式（消耗侧：合成/烧炼/耐久/丢弃/扩容）与专注训练营（产出侧：只产不耗，不接配方/耐久/挖掘/放置）两个消费方跨模式共享同一份物品。存取一律经背包壳（js/backpack.js，唯一持有存档键，不得自开键）；训练营侧口径 = 进模式 init() 时 load 一次（双消费方共用介质，重进必重读）、授予即 save；**里程碑工具不进包**（F3 混装核定选型 B：双模式可堆叠种类并集 35 + 6 件不并堆工具 > 27 槽，工具记账进训练营存档 tools 字段，附带免疫"白送铁镐"贬值探险任务链）。
_Avoid_: focusBag（那是训练营模式层的共享背包实例变量名，非模块名）、模式私有背包键（如 focus_inventory_save——两套账本回潮，违反 ADR 0002）

**每日预算（DailyBudget）**:
一天内可花费的额度，含时长（毫秒）与关数两个维度；儿童时限与专注每日限额都是它的一种配置。
_Avoid_: 时限、限额、限制（混称两种机制时）

**训练营轮换（CampRotation）**:
三训练营（专注/数学/怪物指挥官）的每日放行政策（js/camp-rotation-core.js 纯核心 + main.js 接线，设计权威 docs/camp-rotation-design.md）：每天按轮换表只放出一个今日营（robot→focus→math 按日期天序循环，2026-10-28 上线日=robot，测试钉住），未放行的营卡在主菜单彻底隐藏（?dev=1 全显调试）。表现奖励：今日营 6 关全做完（预算关数封顶）× 关卡内总用时 ≤8 分钟（预算 spentMs）× 平均正确率 ≥80%（各营结算先 noteCampResult 上报当关正确率再 count(1)——onExhausted 同步评估，顺序颠峰漏计第 6 关），当天解锁一个奖励营（剩余两营二选一，点卡即定），一天至多 2 营。账本单键 camp_rotation_save（SyncDB）：{date, reward, bonus, acc:{n,sum}}，午夜翻转同每日预算惯例；各营自身 6 关/20 分钟预算不动——只改「开不开门」，不碰防沉迷红线。
_Avoid_: 训练营限制（混称每日预算——那是每营额度，这是放行政策）、机器人模式（轮换表键 id robot=怪物指挥官，被控的是怪物不是机器人）

**儿童时限**:
面向孩子的防沉迷政策：竞技场、建造模式、坦克演习场、探险模式（下界已是探险的内部相位，不单列）共享的同一份每日预算。
_Avoid_: 游玩限制、防沉迷开关

**游玩模式（Play modes）**:
消耗同一份儿童时限的四个模式：竞技场、建造模式、坦克演习场、探险模式（TNT 密室已随 c69177c 下线、下界冒险已并入探险为其内部下界相位——2026-10，决策见 docs/nether-merge-design.md，均不再单列）。专注训练营不属于游玩模式。

### 游戏模式

**竞技场（Arena）**:
双阵营怪物对战玩法。怪物由怪物库（Mobs）提供，本层只保留战斗 AI、阵营对抗与晋升；技能按怪物谱系发放——家传技能走 FAMILY_SKILLS 族模板（主族折算），个体特化每怪至多一招。政策与数值段（常数表/配平/晋升/索敌权重/家传技能 tick/技能表）在 js/arena-core.js（见「竞技场核心」词条，2026-10 剥核），壳只留观感/编排/装配。

**建造模式**:
自由建造玩法，改动按场景云同步保存。28 格物品栏第 3 格 TNT（2026-12 用户票）：放置后**左键**点击（挖动作路径，手持任意）点燃——引信 1.5s + 顶上火花，到点**聚叠爆**（Fx.boom）：爆源**基础半径 3.5 内**的 TNT 并入同一次爆炸，半径随簇内块数增长（每块 +1.25，最多 8 块封顶=半径 12.25）；吸收半径不随簇增长——长条不会被一口吞成巨爆，圈内更远的 TNT **链式依次点燃**（各自引信各自爆，一节节炸过去，按点燃顺序先点的先爆）。空气/水免疫（hard 缺失判据）、不伤玩家；右键/触屏轻点（摆放键）不触发 TNT，照常贴面摆放。TNT=fall 重力方块（方块级联词条）：支撑被炸/挖掉即整体下沉（放置半空即落 P9），点燃中的引信坐标随级联移动（buildFusesFollow），到点在落点起爆。口径随探险 TNT 链，爆炸破坏走 editBlockBulk 批量结算（光场合带一次重算）即时入世界档账本（重进保留弹坑），引信不跨场景/模式存活。

**坦克演习场（TankRangeMode）**:
载具的第一个投放场：96×96 多地形（丘陵 · 峡谷 · 乱石阵 · 爬坡瞭望台）+ 五类可破坏靶（靶排 · 环靶 · 靶墙 · 靶屋红心 · 远距靶塔）。主菜单坦克卡先进**出发配置页**（坦克一行按 order 排序 + 怪物一行——种类来自怪物库 Mobs.spawnable()，与游戏内 👾 面板共用 mobCfg），点"出发"才重建演习场（选择没变则直回战场保进度），Esc 随时回来换；怪物走怪物库（竞技场同款全怪物，有血量可受击），一次性部署（无波次），清场按 R 再来；开炮炸靶/炸地形，场景每次进入重建（退出即还原，坦克位置不存档）。

**专注训练营**:
基于六维实证范式的百关注意力训练；拥有独立的每日预算（时长 + 关数）。2.0 增量（难度坡道/战利品回路/脑锻炼结构层）的数值唯一权威在 js/focus-levels.js（纯函数+数据表，有单测），屏幕流与观感装配在 js/modes/focus.js——子系统词条见下方：矿袋 · 宝物柜 · 图章日历 · 集章里程碑 · 每日体检 · 魔鬼特训 · 训练师村长 · 矿洞大扫除 · 回声矿洞；跨模式训练营壳共用件（战利品回路/图章仪式/家长门与面板件/结算星显与续程/壳骨架生命周期）在 js/camp-kit.js（见「训练营壳 kit」）。第六维增量（2026-10，视觉搜索「矿洞大扫除」+ 交互翻新：mousedown 即判定/教学三级脚手架/今日页层级/具体过程性表扬与连败策略话术/家长努力口径区块/矿洞深度图 + gonogo tier≥12 拆弹窗）设计权威 docs/focus-search-dim-design.md，升格与存量进度重排决策 docs/adr/0008-search-sixth-dim.md。

**矿袋（Loot Bag）**:
训练营的战利品回路 HUD（观感件自 C1-T1 起住 CampKit.mkLootHud 的 focusLootHud 实例，css/focus.css 观感）：正式试次答对按段位奖励表掷骰（FOCUS_REWARD_STAGES 四段递增，奖励调优 2026-10：品质镜像探险深度带——段1 煤带→段4 钻带，钻石仅段4 出现、金段3 首见、铁锭全程不发（烧炼教学归探险）；变率 p 0.06→0.15 随 tier 递增并乘试次归一（corsi 6 序列与 cpt 20+ 试次每关期望产次趋同）；连对保底已退役（预期的实物工资形态，动机研究 d=−0.36），防空关挫败改关内干燥兜底（连续 10 个答对未掉必得，dry 计数模式层维护、关开始/答错/掉落即清零）；教学关豁免；通关/三星按段位表展开（三星追加段4 才有钻石）），战利品沿贝塞尔弧线飞入矿袋槽位（复刻掉落物真空吸附观感）+ 落袋音，结算页列队回顾；掉落最终进共享背包。满包静默忽略 + 每关至多一次「背包满啦」toast。掷骰/结算/授予政策是种子可注入的纯函数（rollFocusLoot · levelBonusLoot · grantFocusLoot，focus-levels.js，有单测）——掷骰政策在 focus-levels，机制基座（pickWeighted/grantLoot）在训练营机制核心；DOM 动画不直测。集章奖励的矿袋皮肤挂 body.f-bag-iron 类钩子。数值依据与后续模式复用契约见 docs/focus-reward-tuning-design.md。
_Avoid_: f-bag（那是 HUD 的 CSS 类名）、把矿袋当第二背包（它只是共享背包的会话级观感，无独立存档）

**宝物柜（FocusCabinet）**:
训练营今日页的收集展示屏（showFocusCabinet，modes/focus.js）：分组网格（材料/矿物/食物/工具/方块，FOCUS_CABINET_GROUPS 数据表）+ 数量角标 + 点击 TTS 读物品名（iconOf 像素图标），村长导览台词。数据源双轨：材料/矿物/食物/方块组从共享背包计数渲染；工具组从训练营存档 tools 字段按里程碑表序渲染（选型 B 口径：**只认训练营授予的里程碑工具，探险合成所得工具不进柜**——F10 收口维持，柜是训练营成就展示而非全背包镜像）。
_Avoid_: 收集柜/宝物箱（散称）、把工具组改从共享背包渲染（双记账来源，违反选型 B）

**图章日历（Stamps Calendar）**:
训练营的习惯打卡记录（F7，设计稿 §8 B1）：当日完成 ≥1 关得像素图章、满 3 关得大图章，漏签无任何负面标记；今日页本月日历条渲染。存档形状 `stamps={日期: 当日关数}`（1~6 钳制、同日取 max——鬼章同落不双计），滚动保留 90 天（FOCUS_STAMP_KEEP_DAYS）。落账/裁剪/计数机制在训练营机制核心（CampCore.mkStampBook），stampRecord · stampTrim · stampCount 是 focus-levels.js 的薄委托（有单测）。
_Avoid_: stamps 字段名当模块名（那是训练营存档字段，机制在训练营机制核心）、断签/补签（没有这个概念——漏签零惩罚）

**集章里程碑（Stamp Milestones）**:
习惯阶梯的奖励线（F7，与里程碑工具的进度阶梯双轨独立计数、互不折算）：3/7/14/30 章四条达成线（FOCUS_STAMP_REWARDS），奖励只发观感/收集类（自选图章图案 · 矿袋皮肤 · 宝物柜烟花 · 金图章），30 章起每 30 章递进金图章；领取记账 `stampClaimed=[达成线]`，到期判定 stampRewardsDue。红线：永不解锁关卡/范式/难度。
_Avoid_: 里程碑（单称歧义——工具里程碑按解锁关数走 FOCUS_MILESTONES，集章按打卡天数，两条线）

**每日体检（Daily Check）**:
每天一次约 100 秒的状态仪式（F8，设计稿 §8 B3）：复用大师关六维连跑机制（FOCUS_CHECK_PARAMS 各维 tier2 短参数 · focusDispatch sections 分发），计入时长不占关数额度，当日做完入口消失；产出三档探险家火苗（focusFlame：≥85 大 / ≥70 中 / 其余小），只与自己近 7 天体检均值比（checkBaseline，窗口不含今天）、只显示变亮不显示回落，小火苗配中性温暖文案。存档形状 `checks={日期:{acc,flame}}`，滚动 90 天（FOCUS_LOG_KEEP_DAYS）。
_Avoid_: checks 字段名当物理名、专注年龄/智商分/百分位排名（标签化单一指标，合同 Out of Scope）

**魔鬼特训（Devil Training）**:
每日一次的高强度挑战（F8，设计稿 §8 B8，参照《5 分钟鬼训练》外壳；**n-back 永不引入**，MISSION <8 岁排除条款）：5 分钟硬顶（FOCUS_DEVIL_TIME_MS，到点当前小节打完即强制结束、当日锁定入口），计 2 关额度 + 计入时长；维度按日轮换（devilDimFor，天数 % 维度数，六维六天一轮），挑战档 = 该维度当前档 +2 封顶 19（devilTierFor · devilParams）；每维度独立鬼等级 1~10 按 85/66 双阈进退（devilStep：≥85 升 / 66~84 保持 / ≤65 降），失败零扣损、降级文案中性（鬼村长坏笑「下次再来！」）；通关得鬼图章。存档形状 `devil={levels:{维度:鬼等级}, days:{日期:训况}}`，滚动 90 天。
_Avoid_: devil 字段名当物理名、鬼计算/n-back（招牌内核即 N-back，被排除）、扣损/重置（零惩罚哲学）

**矿洞大扫除（Search Dim）**:
专注训练营第六维（2026-10，视觉搜索/划消，游戏名「矿洞大扫除」，引擎 runSearch 在 focus-paradigms.js）：回合制自定步调划消——石头堆里把全部钻石点出来，首回合纯目标、后回合渐入干扰矿（density）与绿宝石相似混入（similarMix，与 gonogo 伪装同式同门槛）；**无时窗压迫**（自定步调红线），acc=(找到−误点)/目标总数（乱扫天然被压分，找齐才进下一回合），反应时只进家长面板；试次归一 3×6=18 与 FOCUS_REWARD_TRIAL_REF 对齐（掉落经济零新增）。证据 TEA-Ch2 J Balloon Hunt 系 5-7 岁常模子测验（docs/focus-interaction-research.md §A1）；数值唯一权威 paramsFor('search', tier)（focus-levels.js，有单测）；升格决策 docs/adr/0008-search-sixth-dim.md。
_Avoid_: 找不同/连连看（那是别的玩法）、给它加时限（TEA-Ch2 的 15 秒回合是常模化需要，训练自定步调）、第六维（散称——维度序列唯一权威 FOCUS_DIMS）

**回声矿洞（Echo Block）**:
专注训练营的听觉附加块（2026-10 P1，数狼嚎报总数，TEA-Ch2 J Barking 系，游戏名「回声矿洞」，引擎 runEcho）：今日页附加入口（不进 100 关螺旋，存量进度零重排），计 1 关额度+计入时长、每日一次；每回合先"听"——长间隔声序列（isi 1.5~2.2s，任务刻意"不抓"注意，考核自主维持），decoyRate 渐入猫叫干扰（音色可分，只数狼嚎），听完点一样多的点阵答案格（零文字）；难度随孩子当前档（echoParamsFor，focus-levels 纯函数）。存档 `echo={days:{日期:{acc,rounds}}}` 滚动 90 天；历史记录 i=-1 不指涉编排关卡。证据与设计 docs/focus-interaction-research.md §A2 / docs/focus-search-dim-design.md 二轮增量。
_Avoid_: 第七维（它不是螺旋维度）、TTS 数声（目标声用注册表恒定合成 bark，合成/TTS 音色漂移即知觉干扰）、逐声按键当主形态（报总数是 Barking 计分口径）

**训练师村长（Chief）**:
训练营的像素主持人格（js/focus-icons.js 的 chiefFace，16×16 字符画→96px 既有管线）：微笑/喝彩/打盹三表情 + 魔鬼特训鬼化变体（矿工帽加鬼角 + 坏笑，mood='devil'），主持开场/规则/喝彩/授予仪式/宝物柜导览；文案与语音走既有应用层话术与 SpeechKit 通道（夸努力不夸聪明）。同库相伴：stampIcon（六图章）与 flameIcon（火苗三态，CSS 摇曳底图）。
_Avoid_: NPC/向导（散称）、把表情画散写在模式层（像素画归 focus-icons 管线）

**数学冒险岛（MathMode）**:
第一学段（1~2 年级）数学思维训练营模式（js/modes/math.js，训练营类同专注训练营：全屏接管 UI、独立每日预算 6 关/20 分钟、不计儿童时限、无菜单页）；120 关关卡地图（G4 扩容，四带 × 30）= 六族 × 四学期带螺旋混编，难度双轨（数值跟带不超前、思维跳到附加题级）；关卡流程（今日页→地图→屏流/世界轨关卡→结算）与家长面板（六族×四带矩阵/思维挑战通过率/近 7 日趋势迷你图/CSV 导出/诚实口径说明）在此装配；跨模式训练营壳共用件（战利品回路/图章仪式/家长门与面板件/结算星显与续程/壳骨架生命周期）在 js/camp-kit.js（见「训练营壳 kit」）。_Avoid_: 数学模式（散称）、数学游戏

**数学关卡参数表（MathLevels）**:
`js/math-levels.js`，数学关卡数值唯一权威：六族元数据与情境变体登记（MATH_CONTEXTS）、四带数值轴、双轨难度曲线（**mathParamsFor**——不叫 paramsFor，focus-levels 已占用该全局名；变体级曲线覆写 = 变体表 **tune(p, tier)** 字段，G4 起 dualview/bridge 的推理档/候选/视图/预算在变体内重爬）、120 关编排（**MATH_LEVEL_MIX** 每带目标次数表 + 均匀交错）、通过门槛/三星（挑战挂钩 + **mathLevelStars** 三星回溯：素质线达标记 ready，补过挑战后地图重算点亮，stars 表只作历史最高）、战利品表与掷骰、图章一本（机制同源训练营机制核心 CampCore，家族名薄委托）、家长面板聚合（mathPanelMatrix/mathPanelCsv/mathPanelTrend）、存档默认值/迁移（**版本位 v**：关号语义变化时一次性清空关号三表）。_Avoid_: MATH_LEVELS 影子表、paramsFor 直呼（那是专注训练营的名字）

**谜题纯核心（PuzzleCore）**:
`js/math-puzzles-core.js`，出题与判分的纯数据变换（种子注入，同 seed 同输出）：图案镜像/平移/旋转与对称补全、俯视图纸投影、正视/侧视投影与双视角推理（US24：任一单视图与干扰共享、综合两视图才唯一锁定）、隐藏块/露面计数、数列与周期、合成多解枚举、天平代换链、线索排队、间隔问答；呈现红线常数 LIMITS（组块≤4/线索≤3）。_Avoid_: 题库（不是题库，是生成器）

**数学屏流引擎**:
`js/math-paradigms.js`，屏流族（数一数/算一算/找一找/站位比大小/情境三馆）的呈现-点选-反馈流程与小部件（DOM 惰性、零渲染引擎、假 doc 可测）；世界轨驱动器的**第三交互插件**（T5 迁入，2026-10——16 屏流变体在统一注册表 MATH_TRACK_RUNNERS 注册，键集加载期自本文件 MATH_SCREEN_ENGINES 引擎表派生；清完再发 end 的 DOM 项由 stop 清 area 担保）；mathScreenDispatch 仍是引擎内部的"变体→引擎"纯函数表（测试锁）——清单存在性权威在驱动器注册表，两表互锁由测试担保。_Avoid_: 数学范式（范式是专注训练营的词）

**数学情境变体（MATH_CONTEXTS）**:
挂在六族上的情境皮肤变体（登记表在 js/math-levels.js）：人民币商店（craft/shop）、钟表时刻（hop/clock）、测距步数（count/measure）——不独立成族，编排生成器在每情境族每带首个轮转位只换 variant（共 12 关），tier/kind/params 与承载族曲线同源，数值跟带。_Avoid_: 情境族（不是族）、独立模式

**数学图章**:
数学冒险岛独立的集章一本（家族名 mathStampRecord/Trim/Count/Milestones/RewardsDue 在 js/math-levels.js）：日历式记录（钳日限 1~6）、滚动 90 天、自选章图案（宝石/星星/加号）、集章达成线领奖纯观感永不解锁玩法；与专注训练营图章互不相通——账本独立、机制同源：纯函数机制在训练营机制核心（CampCore.mkStampBook），math-levels 家族名为薄委托。_Avoid_: 与专注图章混称

**跳一跳世界轨纯核心（HopWorld）**:
`js/hop-world-core.js`，hop 族世界变体（掷骰前进/跳格子任务/间隔问题+规律跳）的出题与判分纯函数：线性数路布局（蛇行只是视觉折行、数序沿路不变——Ramani & Siegler 线性数板口径，环形无效）、骰步、跳格试次、间隔/规律题的格空间包装（PuzzleCore 神谕 + 平移/换算）、恰 4 项数字选项条。_Avoid_: 把路径布局写进模式层（判分纯逻辑归此核心）

**数学世界轨（MathWorldTrack）**:
`js/math-world.js`，世界轨驱动器（js/math-track.js）的 **hop 交互插件**（混合宿主）：混合宿主（透明 mathRoot + 点选接球层 + 任务卡覆层，全程不锁指针、纯鼠标点选）、场景装填（≤32×32 草岛数字路，进场装场退出清场）、Avatar 走子逐格读数、相机跟随、试次循环与逐试次 onTrial 交回驱动器（记分/节拍在 MathTrackCore，生命周期与清完再发 end 由驱动器担保）。_Avoid_: 世界轨渲染/交互写单测（判分已下沉纯核心，装配由 boot 冒烟兜底）

**摆与搭世界引擎（BuildWorld）**:
`js/math-build-world.js`（THREE/DOM 装配，指针锁宿主）+ `js/math-build-world-core.js`（纯核心·有单测：谜题形状派生/候选与数字点阵/图纸像素投影/最省桥——bridgePlan 两岸地形+可证最少块数 par（逐列步行高度最短路 DP）、bridgeGrade 三判据判分（步行连通/建造区/不悬空，≤par 判"最省"、>par 给"能过但不最省"）、bridgeOk 推理档判分口径（reverse 档能过即对/multi-solve 档要最省）、mkBridgePuzzle 出题包装（跨度跟 blocks 预算）、mkWorldDualView 双视角装配裁剪（候选 2/4 与视图 1/2 按变体曲线注入，single 档单正视图即唯一解））——摆一摆（mirror）/搭一搭（plan）两族世界变体的呈现-点选-反馈引擎：每试次经场景装填（loadScene）装一个 ≤32×32 小场景（石英画布+玻璃标记+世界内候选牌/立式投影牌），放置类走瞄准射线点选放置/撤除（最省桥经 canPlace 缝限定河面桥线）+发光石「好啦」交卷（摆对即时自动过关，判分经 gradeCells 缝可定制），选答类点世界内图纸牌/七段数字牌/候选建筑或屏底答案条（触屏进行态 DOM 可点：#mathWorldChoices 大图/大数字直点即判分；桌面指针锁定下 DOM 点不到，答案条降级为选项对照图，答案牌长在世界里，两路判分同一 settle 口径）；判分全部委托谜题纯核心（gradeSymmetry/gradeBlueprint/hiddenBlocks/exposedFaces），最省桥例外（地形语义判分收在 BuildWorldCore.bridgeGrade）。进场装场·退出清场·不写建造存档。与 hop 的混合宿主（js/math-world.js，不锁指针）并列，同为世界轨驱动器（js/math-track.js）的交互插件，分发/生命周期/boss 串链由驱动器统一持有。_Avoid_: 把摆与搭判分写进装配层（纯逻辑归 math-build-world-core）、math-world.js（那是 hop 世界轨的文件）

**世界轨驱动器（WorldTrackDriver）**:
数学冒险岛关卡节的唯一运行 seam（`js/math-track.js` 应用层装配 + `js/math-track-core.js` 纯核心，均有单测）：变体分发（dispatch(family,variant)→'screen'|'world'|null 纯查表，未册键返 null）、单节生命周期（run：屏流/世界同一入口，**清完再发 end**——离场含 clearWorld/HUD/指针收口先于消费方结算，时序由 seam 担保不靠各引擎自觉）、boss 小节串链（runBoss：400ms 接力 + alive 旗整链中止）、退出收口（leave=单节离场 / stop=整链一刀，幂等）。三交互插件经统一注册表 **MATH_TRACK_RUNNERS**（{kind:'screen'|'world', run} 形状，29 键=16 屏流+13 世界；屏流键集加载期自 MATH_SCREEN_ENGINES 引擎表派生，两表互锁由测试担保）收在驱动器：js/math-world.js（hop 混合宿主）、js/math-build-world.js（摆与搭指针锁宿主）、js/math-paradigms.js（屏流引擎）；试次循环骨架（记分账本/连对连错节拍/试次钳制/boss 规划/聚合）在 MathTrackCore 纯核心。interface：`MathTrack{dispatch · run · runBoss · leave · stop · active · mouse · runners}`。
_Avoid_: mathCtrl/mathBossStop（历史名——控制柄与链旗两条命已合一）、mathWorldLeave/mathStopRun（历史名——退出收口已收进驱动器）、MATH_WORLD_RUNNERS（历史名——统一注册表已改名 MATH_TRACK_RUNNERS，屏流 T5 并入后 29 键）、把「清完再发 end」时序下放回引擎或模式层（纪律归 seam）、在世界插件里自持清场以外的退出收口（HUD/触屏键/指针归 stop 统一收）


**怪物指挥官（RobotMode）**:
编程解谜训练营模式（js/modes/robot.js，训练营类同专注/数学：全屏接管 UI、独立每日预算 6 关/20 分钟、不计儿童时限、无菜单页）：孩子提前编排指令序列（槽位队列点选，无拖拽、v1 无循环），回放看怪物从起点走到终点旗（失败倒放回滚零惩罚，Robot Turtles 范式）；训练营壳家族第三员（CampKit.mkCampShell，prefix 'r'，存档键 robot_camp_save）。关卡数值唯一权威在 js/robot-levels.js（怪物包解锁制/图章一本/存档迁移/加关纪律 D9/转弯爬坡 D15 v7——预算全关给足 + 盘位风味(boardFlavor 预算盒枚举, 盘位按序错开) + mkBoardUnique 同关指令防重 ⇒ par 阶梯(5→6→8→9→10)逐关只升不降、同关 4 盘指令互不重复；转弯跨带不回降：带0 1→2 · 带1 boom 1/smash 2 · 带2 2→3 · 带3 恒 3，直线盘只剩全游戏第一盘）；指令模拟在指令模拟器（RobotCore），棋盘装场与回放在棋盘世界宿主（RobotWorld）。设计权威 docs/robot-program-design.md（五维嵌入与防挫败阶梯），调研底座 docs/robot-program-research.md。_Avoid_: 机器人模式（被控的是怪物不是机器人——id robot 是品类名）、编程模式（散称）

**指令模拟器（RobotCore）**:
怪物指挥官的引擎无关纯核心（js/robot-core.js，零 THREE·零 DOM·有单测）：mkBoard 确定性出题（全硬墙起底→刻可解路径→特征落位，80 次重试子种子；直路盘走同行目标偏置游走(教学带 F 教学, 最短解恒 3 卡直线)、转向盘（turnsMin>0，D15）走路点走廊——L/Z/阶梯形 1 格宽无岔路 ⇒ BFS 最短解唯一，dz 恒取上限 ⇒ par 恰满预算；收盘三闸=预算 parCap/教学 S 承重/形状 sol 转向数足额，装不下逐级静默降档；t≥3 地洞装饰清零=装饰让位——洞只可能抄近路不可能帮弯）、stepSim 单卡纯步进（状态进/意图出：move/turn/skill/win/bonk/splash/nap/spin/nothing/idle）、parSolution BFS 最短指令序列（演示路径与三星 par 同一权威；stateKey 必须含 asleep——打盹过渡与炸后状态同键会被 seen 丢弃）。消费方：robot-levels（presetFor/debugPresetFor/跨层可出盘测试）与 robot-world（回放账本零判定逻辑）。_Avoid_: 模拟器（散称——判定与账本单份在这里，世界宿主只演不算）、把 par 第二实现写进世界宿主或关卡库

**棋盘世界宿主（RobotWorld）**:
怪物指挥官的 3D 装配层（js/robot-world.js，THREE/DOM 允许、顶层零执行）：loadScene 建浮空棋盘岛（方块映射/终点旗/观景台）、按怪物包 spawn Q 版木偶（scaleTo 0.6）、按 stepSim 意图演回放/单步/演示（脚印灯块 previewSec 淡出）/倒放四类驱动；tick 由模式层自持 rAF 泵喂（main.js update 只在指针锁/触屏态分发，纯 DOM 模式吃不到——math-world 先例）；动画全走怪物库意图 API（setPos/steer/settle/gait/stagger），退出收口=handle.stop+Mobs.clear+clearWorld。_Avoid_: 怪物剧场（散称）、在世界宿主里写判定/账本（零逻辑红线——只演不算）、直接写引擎位移字段（白名单例外仅 pitch，voxel.js 已登记）


**下界冒险（NetherMode）**:
已退役模式（2026-10-26 拍板：下界并入探险模式成为其内部相位，js/modes/nether.js 与 test/nether-mode.test.js 已删；决策清单 D1-D17 与施工契约见 docs/nether-merge-design.md）。现在想去下界 = 在探险模式合成全表最贵物品「下界传送门」放置踏入（见「下界传送门」词条），地形/门框/判定纯函数已剥核进探险核心下界段（见「探险核心」词条）。退役前形态（决策考古，细节见设计稿）：上界复用建造模式精选场景「巨大地下室」作地形（场景随模式退役），踩进传送门 phase 切换到下界——平整下界岩+成片熔岩池+回程传送门；下界怪物（猪灵系/凋灵骷髅/烈焰人/恶魂/岩浆怪…）全部 hostile 主动攻击（走路步态/攻击挥臂走怪物库 gait）；主人公自动武装——武器栏（mkHotbar）在 ⚔️剑（近战即时判定）与 🏹弓（竞技场同款重力弹道）间切换，手持物随注册表 def 变观感（回上界/退出模式换回锄头），伤害/触及/箭速/冷却都是模式政策常量（手持物 def 只管观感，不漏玩法知识）；受击提醒=闪红（Avatar.flash）+头顶血条+3 秒节流语音；阵亡=送回家（切上界满血落地家门口、清怪物与投射物，波次从头开——零挫败设计，不在原地重生被围殴）。波次/AI/火球管线/独立武器栏已随退役裁撤（D2），未迁入探险。

**下界传送门（Nether Portal）**:
探险模式全表最贵的合成物（8 金锭环形 + 中心 1 钻石，station 'table'，追加在 RECIPES 最末——配方书压轴，D3）与放置型物品（ITEMS 键 nether_portal，无 block 字段——放下长出整座门的结构放置由探险壳拦截，不走单格放置路径，D4；可重复合成、放多座，下界内也允许放——任何下界的门都通往「最后进入的上界门」旁，D6）。门体：黑曜石主框 6 宽 × 7 高，内口 4 宽 × 5 高填紫色半透明门面方块（B_PORTAL：`glass:true` 走透明渲染通道——勿用 thin，LOD 降采样会跳过；`solid:false` 可直接穿入；`portal:true` 旗标为身份）；外观件（塔楼/门楣/步道等）全部对称且都在内口判定区之外；门框/门面声明式不可破坏（无 `hard`，含 TNT 免疫判据）+ 挖它给儿童话术，D5。门中常驻紫色光束动效（Fx.portalBeam：句柄制——removeBeam 摘除、clear 连带清场，模式层只报开口锚点）。踩入内口即传送（上界↔下界双向，冷却 ADV_PORTAL.cd 落地空眩晕）；传送判定（探险核心 advInPortal，脚/头格任一为 B_PORTAL 的 O(1) 判定）只认内口方块身份，与外观件完全解耦——改外观不破坏判定。建场/门框/判定/校验/落点纯函数在探险核心下界段（advNetherBuild/advPortalFrame/advInPortal/advPortalSiteOk/advPortalExit），切界装配在探险壳；设计权威 docs/nether-merge-design.md。

**探险模式**:
物品与合成系统的第一个消费者（壳 js/modes/adventure.js + 纯核心 js/adventure-core.js，见「探险核心」词条；壳的测试面 `AdventureMode.adv` 已收敛为 28 键（getSaveView 等存档只读快照——键清单即 interface，以壳层键清单注释为准））：确定性草原（产线默认档 480²，W4-01 扩容转正；160² = 回归基线钉档；重进逐块复现，只存玩家差异）——树林 · 湖（湖底黏土，红砖链源头）· 2 露天矿坑（坑壁裸露煤/铁矿）· 山洞隧道通 y<10 钻石带 · 出生小屋 · 3 怪物巢穴（每巢限量 2~3 只、清空 60s 再刷、索敌收敛不追出巢区——儿童可控口径）。挖掘按住蓄力（breakTime 驱动，tier 不足=挖不动：方块原地不动+TTS 节流提示（2026-11-04 用户票，原「只碎不掉」废止））→ 掉落真空拾取；放置型物品点准星面放置、树苗 20s 长成树（计时 Map 不落盘，重进重建）；食物点击吃、工具耐久归零消失+TTS 安抚、低耐久比 <0.25 语音预警（每工具每命一次）；工作台/熔炉走近 4 格解锁（MC 式放置解锁）——工作台 3×3 摆放台按配方图案摆材料合成（随身 2×2 摆放格随时可摆；配方卡=BE 口径一键摆入、产出槽点击一发/长按连做，九宫格改造见 crafting-grid 设计稿）+ 熔炉 2.5s/件自动烧炼·**每炉独立+炉态随世界档持久化**（重进接着烧、挖炉/TNT 掀炉三笔退包；旧「退世界/死亡全额退料」政策已退役）；TNT 合成→放置→空手点燃→延时爆炸（半径 3.5、方块 70% 掉落、不伤玩家——儿童挖矿神器）；金苹果=金锭出口（8 金锭+1 苹果，吃了回满血）；牧场（见专条）。任务链 QUESTS 数据表 15 步+终章（引导链 v2，安家/挖矿/冶炼/冒险四章步序见 js 与 docs/story-quest-research.md）：事件挂点（挖掘/拾取/合成/放置/开箱/烧成/击杀）只向计数账本累计（只增不减=跳步防护，只认玩家亲手做——TNT 掀掉的不算，TNT 炸死怪物算战果），0.5s 节流查当前步谓词不越级；**任务提醒**（2026-11-07 用户票「玩家不知道该做哪个任务」）：📖 触屏键/桌面 Q 键随时唤出——TTS 播当前任务+进度+指路、toast 同句带进度数字（如「🪵 砍树收集 5 根原木（3/5）」），2s 节流防连点（init 复位戳）；任务卡本身仍在背包面板 aside，这是不开包的随时通道；终章合成钻石剑得「小小探险家」称号+烟花。死亡=背包保留+回出生点满血+TTS 安抚（零惩罚）。背包占用 ≥24/27 一次性 toast+TTS。大宝箱见专条。**下界相位**（2026-10 下界冒险并入，设计权威 docs/nether-merge-design.md）：合成「下界传送门」（全表最贵，见专条）放置踏入——平地下界岩+成片熔岩池的远征地图、无怪无昼夜（恒夜暗红天，dayTime 暂停）、唯一危险=岩浆、改动记账落盘（世界档 netherEdits 分桶重放）、死亡顺带切回上界；门/判定/落点纯政策在探险核心下界段。多地图远征（沙漠/雪原/沼泽三张生态图，边缘越线传送去程+回程门/来向锚回家，见「冒险地图」「传送门阵」词条）。四份存档：inventory_save（全局唯一背包，跨模式共享，经背包壳 Backpack 唯一持有——ADR 0002）/ adventure_world_save（确定性重建+edits 重放）/ adventure_quest_save（任务进度）/ adventure_chest_save（大宝箱账户）。与其它游玩模式共享儿童时限，不新增账本。
_Avoid_: 生存模式（死亡零惩罚——非生存口径；饥饿已上线但饥饿域不涉生死：掉条/失疾跑/饿伤 10HP 停见「饥饿核心」词条，死亡重置兜底不变；**有昼夜**：夜怪/床/灯笼/火把光照见 docs/mc-daylight-torch-design.md）

**传送门阵**:
探险模式的跨图传送子系统（壳装配 js/modes/adventure.js，站桩/落点/解锁政策纯函数在冒险地图核心，门体几何复用探险核心 ADV_PORTAL/advPortalFrame，设计稿 §2.3/§4）。**home 屋东三扇门阵已于 T9 退役**（2026-11-07，拍板 7：边缘传送是去远征图与进小镇维度的唯一入口——east 门口缝进 town 随 T-SEAM-02 落地，ADR-0011 决策 2/3；屋东 T5 广场保留为纯家园地标，ADV_GATE_PLAZA 名字里的 GATE 是沿革留档不更名）。现存门位=各远征图一扇回程门常驻（to=home 恒亮，挪边坐标见「边缘传送」词条）+ 玩家自放 nether 门 + 巢穴之门（见「黑巢副本」词条）。**门→图绑定=门位包围盒查表**（advGateAt：脚格命中当前行某扇门的门面平面）——命中=地图门，未命中=玩家自放的 nether 门（保持「即时+冷却」语义，不套站桩）；home 行 gates 恒空数组，查表机制对空表天然零命中（机制一份两用：远征回程门仍走它）。地图门时序：门面内 2s 站桩可反悔（走出门面即刻归零，纯步进 advGateHoldStep）→ 400ms 紫白渐晕淡入（#portalVeil 径向渐变忌纯黑，幼儿口径）→ 满格瞬间 advSetMap 同步切图（160² 口径 12–25ms 一二帧；U6 稿实测 22–48ms 含建场与重挂、480² 133–583ms 开发机单轮，iPad 读数归 W4-06b 实测回填）+ 双段音效（起步蓄能/portal_travel）+ TTS 到达播报 → 400ms 淡出，全程 2.8s（160² 口径，红线 ≤5s；480² 上同步块可能吃掉大半〔iPad 估算 0.5–3 秒，未实测〕，全程读数以 W4-06b 实测为准）。**回家落点**（T9 后）：advVeilArrive 落点二分——回 home 走 ADV_HOME_EDGE_GATES 来向缘虚拟门位锚（advHomeArriveGate 经 ADV_EDGE_DIR_MAP 反查，未知图兜底南锚；「从哪缘越线出去回哪缘」：四向来向锚均由边缘几何权威从 (W, D) 派生（见「边缘几何权威」词条）——北/南/西=各带内缘一行虚拟门位、东=东栅栏线虚拟门面恰贴门口开间带（T-SEAM-03；锚行=东栅栏线虚拟门面 px+0.5=157 恰贴门口开间 z74~75，门面取栅栏线、内口 z 跨取中，落点=门面内侧 2.5 格、floor x=154<157 天然避 east 去程带）；160² 基线值（门表派生自内容坐标，产线 480² 随 o 自动外移）：北落 (60.5,26)/南 (56.5,126)/西 (34,72.5)/东落 (154.5,75) 面朝西=从小镇维度回家（floor x=154<157 在栅栏线内侧、所落格 (154,74)/(154,75) 由建场垫墩保证 y24 实垫——三向现锚皆 heightAt 0 唯 east 缺），探针实测平草实底净空；锚位同不落触发线口袋），去远征图走对应回程门；两路同归 advMapArriveAt 单一权威（门内侧 2.5 格面朝图内）。**解锁**（语义随 T9 改版）：任务档 counts 键（ADV_UNLOCK_KEYS）分向派生（见「边缘传送」词条）+ 开放仪式 advUnlockRite 二分——home=gate_unlock 琶音+白闪让开（满格瞬间同图重建=建场读键的新地貌，方向句归到达段播）、远征图=纯播报「○○的路打开啦！回到家里就能看到！」（建场读键延迟生效零额外机制）；旧「点亮门面」（熄→亮 B_PORTAL 覆写+光束）与 B_PORTAL_DIM 熄门观感、锁门半径话术（advGateLockTick）随 home 门阵整体退役，走近引导职责归「触发线」词条的 advEdgeHintAt 30s 分级话术。冷却复用 ADV_PORTAL.cd（落地空眩晕，两类门同款）。
_Avoid_: 把站桩/渐晕遮罩叫加载屏（它是到达仪式——切图本体同步成本：160² 口径 12–25ms〔U6 稿实测 22–48ms 含建场与重挂〕，480² 133–583ms 开发机单轮，iPad 走 W4-06b 实测回填；遮罩是观感设计不是性能遮羞布）、把门位写死在壳层（行数据权威在 ADV_MAPS）、给 nether 门套站桩（即时口径已拍板不变）、把 home 三门当现存机制或指望 home 行 gates 查表（T9 已拆——回 home 落点走 ADV_HOME_EDGE_GATES 来向锚，home 行 gates 恒空）

**格内细件（Detail Blocks）**:
D1＝(a)「按《我的世界》比例不缩＋格内细件」拍板派生的格内小件线：半砖（上/下）· 楼梯（正置·四向）· 栅栏（连接现算）三形状 P0 × 木板/圆石两材质，形状与贴图取法按 MC（PO 亲测 fine 档为基准），贴图只取母方块贴图的对应像素窗、**零新图集格**（视觉权威＝docs/design/world-tuning-detail-blocks-visual-spec.md 表 KIND）。与既有 thin 薄块（贴地装饰、不参与物理、站立面整格贴齐）的本质区别＝**真实碰撞与可站立**（踩半砖脚底贴面、走台阶不用跳、栅栏挡 1.75 格）——整格碰撞模型须扩半格贴面，物理方案归 T-W6a 票内第一步（先定方案过派令方再施工）。产线落位只动出生小屋（薄檐+窗台）与畜栏（透空栅栏），表 KEEP-D 既有整块楼梯不动（机制件重验面）；物品化（合成 6/4/3·图标剪影·手持装配）归 T-W6b。实施票 T-W6a/T-W6b（2026-11-28 立票）。
_Avoid_: 把格内细件当 thin 薄块的加厚版（thin 不参与物理）、把 demo ① U9 样例规格当产线规格（样例级丢弃式，权威＝U1 定稿）

**边缘传送（Edge Transit）**:
探险模式世界边界的越线传送链（世界边界·T8，设计权威 docs/world-edge-t8-plan.md；纯函数在探险核心边缘段，壳装配 advEdgeTick）：home 图三向最外缘行「玩家中心进入即传送」——触发线判据 advEdgeTransitDirAt（见「触发线」词条）命中且 advEdgeOpenDir(dir) 开放 → advVeilFire({to: ADV_EDGE_DIR_MAP[dir], kind: 'edge'}) 白闪转场（见「白闪变体」词条），越线瞬间直达无站桩（拍板 6「越线瞬间传送」语义——站桩是地图门专属），0.8s 冷却盖过转场窗防连触（ADV_PORTAL.cd 复用）；到达走 advVeilArrive kind='edge'（ADV_MAPS.find(to)；T9 落点二分：回 home=来向缘锚 advHomeArriveGate、去远征图=挪边后的回程门 → advSetMap+到达记账+portal_travel 音+播报）。方向→目的唯一权威 ADV_EDGE_DIR_MAP={north:'snow', south:'desert', west:'swamp', east:'town'}（js/adventure-maps-core.js）；east=带式触发线进 town 维度（T-SEAM-02，ADR-0011 决策 2/3——主路尽头门口开间判据 x≥east 栅栏线且 z∈门口开间（均 ADV_EDGE_GEOM 派生，见「边缘几何权威」词条）、恒开放随时可去，到达走 advVeilArrive 维度行分流 advSetDim，§6.3.6 #1 名实同步）。解锁判定与触发分离——advEdgeOpenDir=强制缝 `?edgeUnlocked=1`（OR 强制全开调试缝）OR advEdgeDirUnlocked 解锁派生（复用 advMapUnlocked 不绕过）；政策缝 advSetEdgeUnlockCounts(null=三向全锁，与 T7 现状逐位一致，老档零迁移)。分向解锁=任务档 counts 键各自派生（北随 snow/南随 desert/西随 swamp——三向一体会锁死 q17 任务链，T8 拍板）。advEdgeTick 挂 update 每帧、home 图专属，早退链=冷却/白闪中/睡觉（advPortalTick 同款口径）。
_Avoid_: 把越线传送叫掉出世界（它是到达语义不是出界事故）、给边缘传送套站桩（「越线瞬间」是拍板语义）、给 east 恒开放挂任务解锁键/时段窗/渐进解锁（PO 拍板随时可去，ADR-0011 决策 3——条件开放变体一律挡回）

**触发线（Edge Trigger Line）**:
越线传送的纯几何判定线（js/adventure-core.js advEdgeTransitDirAt，世界边界·T8）：home 图三向最外一行格的「中心进入」=与碰撞钳制面等效的判据（voxel.js physics 把玩家中心钳在 [PLAYER.hx, WORLD_W−PLAYER.hx] × [PLAYER.hz, WORLD_D−PLAYER.hz]，hx、hz 取 js/config.js 的 PLAYER 表，floor 坐标===0 或===尺寸−1 即物理可达的贴墙位）——north z<1 / south z≥WORLD_D−1 / west x<1；角区检序北→南→西取先（advEdgeSkyAt cand 检序同源，NE 走查定稿同款裁定）。**east=带式主径触发线**（T-SEAM-02，town-map-design §6.3.1）：`x≥east 栅栏线且 z∈门口开间带`（transitX 与 ADV_TOWN_GATE_OPEN_Z 均 ADV_EDGE_GEOM 派生、随档自动外移（产线 480² 值随之放大），160² 基线值 157/[74,75]——见「边缘几何权威」词条）——「走到路尽头才触发」的轴向带式判据，与三向全缘行形状不同（壳层传 floor 坐标，与翻越彩蛋天然分流：彩蛋落点 z 出带不触发）；开放判定 east 短路恒开放（见「边缘传送」词条）。触发线只管几何不管权限——开放判定分离在 advEdgeOpenDir（分维可测试）。配套近前引导区 advEdgeHintAt（锁定向屏障近前带：北 z≤ADV_EDGE_GEOM.north.hintZ（160²=18）山体南麓带内〔north-spec §2〕/南 z≥ADV_EDGE_GEOM.south.hintZ（160²=140）apron 起〔south-spec §2〕/西 x≤ADV_EDGE_GEOM.west.hintX（160²=22）深水带东缘外一圈〔west-spec §4〕，带缘阈值与各 spec 带矩形同源不抄第二份几何；先判开放——已开放→null 解锁态静默；east 不设引导区恒 null——东向恒开放（T-SEAM-02），引导靠世界内语言（主径/门坊/剪影灯点））：壳节流 30s（ADV_EDGE_HINT_CD，G3 实机走查拍板 2026-11-07：6s 太密）播分向话术（拟人+指回任务+给期待，**不引用门**〔R9——已随 T9 兑现：home 门阵拆除，指向只用方向+地平线〕；分级不剧透未来步，已退役的 advGateLockTick 2026-10-27 踩坑教训同款）。
_Avoid_: 把触发线画成可见墙（判定面不是渲染体——屏障观感是 T7 建场件）、把引导区当第二道触发线（引导区只播话术不传送）

**边缘几何权威**:
四方向过渡带全部几何的派生链唯一权威（js/adventure-core.js，world-tuning W1-01 落地；权威本体可逆不立 ADR——docs/world-tuning-spec.md §4.6 #1；o 的消费纪律另立 docs/adr/0023-content-offset-single-authority.md）：**ADV_EDGE_BASE → advEdgeGeom(W, D) → ADV_EDGE_GEOM** 三环——ADV_EDGE_BASE=160 基准权威表（d=离外缘格数重锚恒定、along=沿边内容坐标重锚 +o，只收跨消费者量）· advEdgeGeom=纯几何派生（带矩形/触发线/门系全由本向结构量派生：east 门系挂栅栏线、北/南/西门贴带内缘，基准表任一常量变异三者同移，同源变异测试钉死）· ADV_EDGE_GEOM=装载期一次求值常量（homeGates 门表派生缝供给端）。配套：advContentOffset/ADV_O（内容偏移 o 单一权威，外扩·居中，S=160·M ⇒ o=(S−160)/2，不落盘）· advEdgeFrame（带建场局部坐标 a=沿边/r=深度行 → 世界坐标换算）· advEdgeCornerFrame（角区深度轴两偏移）· 派生别名 ADV_TOWN_GATE_OPEN_Z/ADV_TOWN_WALL_ZONE（引用恒等 ADV_EDGE_GEOM.east.openZ/wall）。**默认档（160 基准）逐字节不变；非默认档 (W, D) 由本链与内容偏移派生**——扩容/换档不写死坐标。
_Avoid_: 在权威表外写第二份边缘坐标字面量（同源变异测试钉「三者同动」）、在权威表里留没人读的派生副本字段（W1-P2 已清表：非消费字段 11 个移除——北/南/西的 transitD 与 gate.d、东的 depth/transitD/signD/padD/gate.d；160² 门系布局值只留回归锚夹具；新字段入表前先对账消费者）、把 o 写进存档（o 永远是派生量——T-W3 约束，见 docs/adr/0023-content-offset-single-authority.md）

**扩容倍数（Expansion Multiplier M）**:
尺寸旋钮的放大倍数（world-tuning T-W1c）：新世界边长 = 160 × M，内容偏移 o = (WORLD_W−160)/2 = 80×(M−1)——WT_SIZES 白名单 160/240/320/480 对应 M = 1/1.5/2/3（js/config.js，spec §5.7）。产线默认 M = 3（480²，W4-01 转正，D2 拍板）⇒ o = 160；160²（M = 1）= 回归基线钉档（零变化红线：160² 七场景快照逐字节，test/size-tiers.test.js 段 A sha256，仍钉 M = 1 路径）；非默认档 = 开发专属入口 `?wtSize=` 选档（demo 三档 160/320/480 = 锚名 WT-M-DEMO；无 UI 无模式卡、孩子的 URL 不带参数即零可见；重载生效——js/voxel.js 四体素平面装载期一次分配）。运行期尺寸档（`WT_SIZE`）是真源，o 永远派生、不落盘（docs/adr/0023-content-offset-single-authority.md 决策 1）；存档侧由世界档自记尺寸档并按 Δo 迁移坐标键（docs/adr/0026-save-migration-strategy-a.md）——零迁移的只有生成物。
_Avoid_: 扩大系数/扩容倍率（散称）、把 o 写进存档（0023 决策 1）、用版本号判布局迁移的幂等（0026 决策 4）、把 240² 当产线档（240 进测试矩阵专打非 16 对齐偏移，demo 产线三档是 160/320/480）、640²（访谈件口径「到 640² 才评估」，未触发不立项）

**过渡页（Transition Page）**:
进图阻塞期的呈现盖层（world-tuning W4-05，设计权威 docs/design/world-tuning-loading-visual-spec.md〔U6〕；纯核心 js/transition-page-core.js〔表 SKIN/TILE/COPY/MOTION/WT_LOAD + dress + mk，零依赖零副作用〕+ DOM 装配 js/transition-page.js，一套 class 两挂点共用）。挂两处：模式卡按下前导（挂点甲，#transCard）与渐晕链（挂点乙，#portalVeil 皮换装 + 内容层 + 108 片揭幕层）。三个入口名——**按下即盖**：pointerdown 预判会建场即 cardArm，提交过一帧（rAF）才保持，没提交立即撤（R5）；**揭幕闸**：切图满格后等脚下圈就绪再揭，封顶 WT-LOAD-GATE-HOLD 250ms（C7 ≤ 600）；**脚下圈**：world.js ringMounted 只读查询（玩家所在区块 r=1 的 3×3 全服务才揭，越界不计、空区块算已服务）。分流：同步段 < blockFast 200ms 或读数缺席恒快进快出（卡 350ms / 渐晕 400ms 与现状淡出同长）；四类入口（E1 启动兜底挪 finally / E2 模式卡 / E3 切图切界 / E4 白闪重建）皮肤按 kind 取 night / purple / warmwhite（见「边缘传送」「白闪变体」词条）。_Avoid_: 叫它加载条/加载屏（没有加载条——PO 两时点诉求是「按下即盖的到达仪式」）；为盖得住把建场挪后（零时序改动是本件设计底线，盖得住靠按下前导，不靠延后建场）。

**产线默认档（WT_PROD_SIZE）**:
产线默认尺寸档——孩子不带任何参数进游戏即落的那一档，唯一权威 js/config.js 的 `WT_PROD_SIZE` 具名常量（world-tuning T-W4 W4-00 立名；现值 160，W4-01 翻 480；值引 spec §5.1，全设备同一张地图，不读任何设备信号）。config 解析器三处回退（缺省/非白名单/异常）与 js/sync.js 的存档隔离判定 `WT_DEV_SYNC` 都引常量、不写档位字面——判定只认产线档：白名单里其余档一律开发档（隔离进内存表，slot 不注册、init 旁路），`|| WT_DEMO` 析取项原样保留（demo 宿主同面隔离）。`?wtSize=` 是开发专属入口，缺省/非法回产线默认档；白名单里的 160 = 回归基线档（测试侧钉档口径 `?wtSize=160` + `file:` 降级，conventions §7.8 显式定档约定）。守门：test/conventions.test.js（解析器回退引常量零档位字面 + sync 判定行零档位字面 + 测试侧钉档守门）。
_Avoid_: 在解析器回退或隔离判定行重写档位字面（两处各写一遍、改一漏一 = 产线丢档或 160² 坐标写真实档——具名常量就是这个删除测试）、按设备信号取默认档（低核给小图违反 H4 全设备同一张地图，spec §2.2.4）、把 160 恒当产线档（W4-01 翻值后产线 = 480，160 身份 = 回归基线档）

**外扩居中（Expand-and-Center）**:
扩容布局语义（票面与 spec 写法「外扩·居中」；词条名不用中点系一览分隔符即该中点、守门按「·」切条目——test/conventions.test.js GLOSSARY 词条确定性检查）：内容核整体平移 (o, o) 到大图中央、出生点随内容平移；边缘侧内容不随核平移、由边缘几何权威重锚新边（spec §2.2.2）。实现纪律 = 平移只发生在书写面的缝上：场景表以 160 基准内容坐标书写、装载期派生（表字段 +o——ADV_EDGE_BASE/ADV_NEWLAND 家族/SHOWROOM/TANK_RANGE/维度锚点表），或执行器帧注入（建场入口帧外设偏移、场内结构字面零动——建造 bfX/bfZ 帧包裹、坦克 TR_O、数学岛 wwO、指挥官 build org 参、跳一跳 hopPathPlan(p, org)、SceneKit.tree org）；跨文件原点一律 PHASE1_CENTER − 64 通道（≡ ADV_O ≡ 图心 − 16 恒等式，config 钉测背书；typeof 守卫兜零保 Node require 域同名单测）。机制决策全文 docs/adr/0024-expand-and-center-content-coordinates.md（蓝本 §7 X2 落笔）。
_Avoid_: 逐个改写坐标字面量（失控面——每新增字面即一个漏改点，480²/240² 每档重犯）、把平移算式散进建场循环体（帧注入统一形态，蓝本 §4.3）、写死任何具体档的尺寸数字（零新尺寸字面纪律；160² 特判同禁——恒等式 o=0 自然回原值，特判会破坏派生自洽）

**分带（Band Generation）**:
新区最小生成语义（world-tuning T-W1c，demo 级两档）：内容核与新边缘之间的环形带**复用现有生成规则、不新增内容类型**——近圈保持现有密度、远圈稀疏，最外一道地形屏障（山脊环 js/adventure-core.js advNewlandRim，门洞走廊内归零、角侧交叠取 max）让边缘不是「地面突然断掉」（spec §2.2.2）。密度与半径是参数槽：ADV_NEWLAND 集中一处带默认值（近圈半径/密度、远圈起环/密度、rim 高宽——判据 advNewlandBand 近圈/advNewlandRim 屏障纯几何；取值引槽不在判据里散落写死；定稿回填走 W1-3 先例——工程临时样例不判需求变更）。完整观感与统一扩走查清单逐项签收归 Wave 2 U3 与 T-W4。
屏障完整形态（U3+U4 合稿 §2.5 表 RIM-F，W4-03 定稿）：最外屏障三处硬边收顺，参数槽增三键（rimPass 4 垭口两侧沿边升坡格数 / rimEnd 8 环带端头收坡格数 / rimFoot 1 坡脚补平开 1 关 0，表 SLOT-F；约束 rimPass ≥ rimH、rimEnd ≥ rimH）。advNewlandRim 改体不改约——仍逐格纯函数，垭口由「直切归零」改沿边乘升坡系数、端头收坡岭脚没入带，中段纯剖面 0 1 1 2 2 2 3 3 3 2 2 2 1 1 0 0 逐格不变（R1）；坡脚补平另立 **advNewlandFoot(x, z)**（值域 {−1, 0, +1}，建场期惰性建表兼高度缓存、固定扫描序确定性、rimFoot=0 即降级开关恒 0 且不建表，advNewlandFootStats 只读迭代计数），advHeightAt 加第三项、仍是唯一高度权威。
远征三图不分带为定稿（合稿 §2.7：三图散布规则整图一张，分带等于新规则；动线只是路变长）——斜坡屏障 advMapRimH 只跟 rimW/rimH，零引三新槽（守门执法）。
_Avoid_: 新区内容设计（候选 O7 未选——分带只复用旧规则是票面要求 3 的红线）、按场景分配地形数据（Q7 未选）、把带参数写死进判据（参数槽集中一处带默认值，spec §5.1）、把补平塞进 advNewlandRim 函数体（逐格纯函数契约与降级开关都会坏——补平要看邻格，走建场期表）、给远征三图接密度分带或三新槽（§2.7 定稿裁退）

**回程门挪边（Return Gate Relocation）**:
远征图回程门从图心旧位 (58,70) 挪到面向 home 的那条边缘（拍板 8 用户补充，世界边界·T8）：沙漠图北缘 (58,3) / 雪原图南缘 (58,155) / 沼泽图东缘 (154,70)——「home 哪边出、远征图哪边进」的到达语义闭环（home 北缘越线→雪原图南缘门内侧落地）。实现三件：advPortalFrameX（原 advPortalFrame 的 x 平面朝向泛化版，z 缘/x 缘共吃一口）+ ADV_GATE_FACE_* 门面朝向表（advGateAt 门面命中随行数据走）+ advMapArriveAt face 泛化（落点=新缘门内侧 2.5 格面朝图内、所落格可站立）。回程门 to=home 恒亮保留为唯一回家路（拍板 10；远征图回程门与下界门/玩家自放门不动是 T9 边界）。旧位无门体（建场不再落，防双门歧义）。
_Avoid_: 把挪边叫搬图（地图本体零改动，只是门位行数据）、回程门留图心（「唯一回家路」不容第二扇）

**白闪变体（Veil Edge Variant）**:
渐晕转场的白闪皮肤（js/modes/adventure.js advVeilFire/advVeilEdgeCls，世界边界·T8）：转场遮罩 #portalVeil 的 `edge` class 开关——kind='edge'（越线传送）/'rite'（解锁让开演出）挂白闪，kind='map'（地图门切图）/'den'（副本入口）维持紫调（紫=地图门语义、白=大地让开语义，观感分流零新机制）；发令即挂、收尾/中断 advVeilReset 摘除（不渗其他模式）。rite 分支（advVeilArrive）：白闪满格瞬间 advOverworldReload **同图重建**（屏障显隐是建场读键，重建≈换图量级在满格遮蔽下同步执行——孩子看到：白闪起→白闪退=屏障让开的新地貌；R6 背书与换图重播同构），不切图不记账不清场实体（任务档键已在点亮仪式前置位）；触发点=advUnlockRite 末尾（远征图上完成点亮只播「回家就能看到」播报，回 home 建场读键自动生效）。转场窗全程由 0.8s 冷却盖过防连触。
_Avoid_: 把白闪叫第二套转场系统（同一遮罩换 class）、rite 重建改异步（满格遮蔽窗内的同步重建是体验契约——异步会露重建中间态）

**怪物巢穴（Den）**:
探险模式的地下副本子系统（2026-10-29 立，2026-10-30 苦力怕主题改造，设计权威 docs/den-nest-design.md §1-6+§7）：主世界 home 图西带沼泽的「黑巢」POI（ADV_NESTS[3] den 旗标行——2026-11-06 走查修订自北带东段 (100,8) 迁驻 (26,72)：苦力怕副本蹲雪山边不合理，「距小屋单调递增」难度梯度作废、改由门序承担（沼泽=末环）——地表黑石巨丘〔丘顶苦力怕王半身像地标, 观感票二批〕+南敞廊+深洞道 y24→y12+地下巢厅）白天走既有巢穴机制（门口 2~3 只），夜间**涌出**铺法（ADV_ERUPT/advEruptStep 节拍+壳 advEruptTick 落地，挂缺省夜怪铺法尾部——dev 整缝换装后自然不跑）从洞口（ADV_DEN_NEST_DOOR）爬怪、家锚=巢口游荡不离家；洞口画廊北端**巢穴之门**（2026-10-30 从巢之心旁站桩迁来——用户反馈「传送门不知道在哪，莫名被传送」：黑曜石门槛+门框柱+2×2 B_PORTAL 门面+发光岩门楣；门面走 glass 通道平紫半透明——贴图三试三否 2026-10-30 拍板回退，辨识度由常驻紫光束承担〔advBeamsRelayout 经 advDenDoor 查表补束，init 即锚〕，advBuildDenNest 建场、壳层 advDenDoorAt 认领+advPortalTick 地图门同款站桩 2s 可反悔，与地图门共用 advGateHold）站桩 2s 经渐晕（advVeil kind='den'）切入**副本维度 den**（advDim 第三值；巢厅中央**怪物巢穴之心**（B_SPAWNER=70，无 hard 不可破坏+light 5 微红光，图集 T_SPAWNER）保留为巢厅地标，不再判定入口）：地下巨洞世界（advDenBuild 岩体掏**七房+七条弯曲隧道**——大厅集散+西翼苦力怕巢 A/B+东翼矿腔煤铁/金钻+宝箱室+北关底王座房+西北深处祭坛房；隧道折线 ADV_DEN_TUNNELS 每条 ≥2 转折，用户拍板「弯弯曲曲增加恐怖气氛」），恒暗（ADV_SKY_DEN+dayCycleOn=false）、**谱系分层布防**（ADV_DEN_GUARDS 固定表 30 只：苦力怕低级主力（合计含波次 ≥60%，测试钉死）+虫虫族/僵尸一家中层+凋灵骷髅高层+西翼两巢房各驻一只**突变巨型苦力怕**窝主小 boss（mutant_creeper——2026-10-30 第六批，掉 4~6 火药+25% 铁锭，阶梯居中：高于常款低于王）+关底 boss 苦力怕王；家锚=房心（大厅例外=厅北集结点 80,72——布防位/家锚收敛位距进场落点 > 索敌半径 12 测试钉死，传送落地安全缓冲 2026-10-30 用户反馈「刚传送门口 2 个苦力怕」，den-nest-design §7.1 D13），怪守本房）、**波次制刷怪**（advDenStep 门=当波全清——2026-11-02 D22 收窄：波次怪带 __denWave 标、守卫不挡波次，清怪 10s 后 advDenWavePlan 从深处祭坛环带涌出下一波，逐波 hp/速度/伤害成长到封顶——「打完 10 秒刷新+越来越厉害」的儿童可控版；**5 轮封顶**〔ADV_DEN.WAVES=5，2026-10-30 二批拍板：第 5 波全清即刷**战利品宝箱**——B_LOOT_CHEST=71 占 2 格同 id 双格、配对破坏挖任一半整箱消失掉落恰一次、敲 2 秒 hard 1.33、红金贴图图集格 50/51；低档小奖励箱家族款=B_LOOT_CHEST_SMALL=72 单格无配对（D18 体验馆试玩工位；D19 起副本宝箱室建场预置一只——原木箱换小宝箱，敲 2 秒碎箱掉补给铁剑1+苹果10，任务键 chest_den 计数「打开→打碎」随迁〔kit 政策缝 onLootChestBreak，TNT 不计数〕，打碎经 edits 记账重进不复活）；副本=两日窗口实例〔D20→D23：真实日历日与每日预算同钟，窗口=建局日+次日滚动两天（2026-11-11 用户票：小朋友每天游戏时间短一天打不完）——窗内重进续局（守卫尸账/地形破坏/波次通关旗全保持，打死的守卫窗内不复活），第三日进入 den 桶清空彻底复原（地形愈合+玩家摆设清+全量布防+小宝箱补给回来=窗口一次；副本召唤的铁傀儡同窗照存、跨窗一并除名——见「铁傀儡」词条），状态走世界档 den 字段；**关页续局**（D23）：上次退出停在副本且窗口未翻篇 → 重进网页直回副本——世界档 denMobs（活怪快照：位置/血量/波标/守卫账键/家锚）+denPos（人物落点）两字段，payload 在副本内落盘时刷新/出副本即清/翻篇作废，init 判 gate 命中即 advSetDim('den', 落点) 整链回场（活怪原位原血），重置回复活点与改版前一致〕；与玩家箱 B_CHEST 不同物=非储物箱不进大宝箱账户；掉落表 ADV_DEN_LOOT（火药3+50%加成/铁锭2+50%/金锭1+50%/苹果2/钻石必得，2026-10-30 用户拍板占位即终版）；宝箱=通关演出件与波次同命不落盘，打碎经 edits 让空位保持到下次通关，封顶判据在纯核 wave/chestDone 入参→chest 信号出参〕；祭坛已从大厅迁祭坛房，房内刻意无火把）、**关底苦力怕王**（creeper_king：草木族 boss/bomber 原型/120 血/引信自爆 2s 半径 3.4（常款 3s——用户二次拍板加长儿童反应窗，王更短=更果断）/造型=放大 1.6 苦力怕+金冠；掉 10 火药+必得钻石剑；王座房有黑曜石台+壁雕+六火把照明）；苦力怕引信自爆走 advMobAI bomber 分支（贴身点引信→膨胀白闪→AOE 伤玩家（advMobDmg 封顶）不拆方块、自爆 60% 掉 1 火药〔ADV_BOOM_LOOT_P，2026-10-30 用户拍板覆盖 MC「自爆无掉落」口径；击杀=MOB_DROPS 保底 100% ≥1 火药——此前「打了不掉」是 drops.js 悬浮线恒读列顶（副本列顶=穹顶岩壳）把掉落物吸上穹顶外的引擎 bug，修后走 groundUnderAt 地下感知贴脚下洞底，den-nest-design §7.1 D14〕；读条早期（前 30%）拉开可取消）；走出回程门落 advExitSpot（入口记录，D6 语义复用）；存档走 ADV_SCENE_KEYS 'den' 桶（edits/livestock/矿位账/炉键前缀 'k|'），pos 副本期间存 null（维度不进档），波次状态不落盘（重进重铺 wave 1）。引擎侧配套「脚下地面」感知（mobs.js groundUnderAt——列顶远高于脚时贴脚下洞底，副本怪不被贴上穹顶）。
_Avoid_: 把波次怪锚大厅祭坛（祭坛已迁深处房）、在祭坛房放火把（黑暗是波次房语义）、给苦力怕爆炸加拆方块（副本不是矿场，TNT 才是挖矿出口）
_Avoid_: 把黑巢当第四张生态图（它是 home 图 POI+独立维度，不进 ADV_MAPS）、把副本叫下界二番（nether 无怪恒岩浆，den 有怪恒黑暗——两维度并列不嵌套）、给涌出怪另起账本（__nightMob 黎明清场/__nightHome 家锚全部复用夜怪既有缝）、动 WORLD_H 抬地表换地下厚度（老档 edits 错位红线——「厚」由黑巢深洞道与副本巨洞承担，穹顶高度收在 ADV_DEN.roof 常量）

**困困僵尸（sleepy_zombie）**:
K-09「僵尸一家的地窖」的巢守（森林改造 D3 §6.1，新怪入谱 A2）：僵尸一家最小的两只——hp 20 / dmg 3 / speed 1.7（全游戏最慢，步行 4.317 的 39%），无甲十击才倒；首险规则 3 第 ② 级「第一个有名字的巢要温和」的载体（走开就甩掉，不用跑）。造型 = 僵尸 kit 缩放 0.85 + 睡帽 + 闭眼（js/mob-look/sleepy_zombie.js）。`ADV_NESTS[0].kinds` 两档同为 困困僵尸 ×2 · 僵尸 ×1（Q-1 取「开发档也换」）。
_Avoid_: 睡僵尸 / 小僵尸（散称）

**荆棘仔（thornling）**:
草木族里「不炸的那一只」（森林改造 D3 §6.2，新怪入谱 A2）：hp 20 / dmg 4 / speed 2.2，charger 近战；K-11 苦力怕窝守卫 ×1（替掉原池的蜘蛛，随 P1 建场出），N-08 怪树林嘎枝备选（P2）。造型 = 会走的小树丛（橡叶圆身 ≈1.2 格 + 笑脸 + 叶脚，js/mob-look/thornling.js）。不做新怪则 K-11 维持 苦力怕 ×2 · 蜘蛛 ×1。
_Avoid_: 小树怪 / 树精（散称）

**地盘标记环（Territory Ring）**:
巢口向外由密到疏的族记号（森林改造 D3 §5，docs/design/world-forest-redesign-rework-spec-mobs.md）：地面料（苔石斑 / 耕地 / 泥土斑 / 石英点阵）按环带覆盖率掷点——内环 ≥35% → 中环 ≥18% → 外环 ≥6% → 环外 0；每族至少两种「一米件」（翻倒灯柱 / 栅栏垛 / 茧 / 弹坑群 / 旗标），外环就有 1 件（孩子在路上先看见它）。环带半径自丘心量：普通 r 4~8 · 精英 r 4~10 · 黑巢 r 5~12（内 = 丘裙不铺）· 区域之主前庭 r 12~16；每巢一个盐，掷点全走 advContentRand，零 Math.random。判据与件位的单一权威 = 地盘标记核心（AdventureTerritory）。
_Avoid_: 地盘环 / 领地标记（散称）

**保留区（Keepout）**:
森林改造的「这里不让什么东西长」几何条目表（`ADV_FOREST_KEEPOUT`，js/adventure-core.js；格式 D1 §2.7）：shape rect / disc / corridor，scope tree（让树）· tuft（让草丛与花）· landform（地形件不起伏）· all；layer all（两层树都拦）· newland（只拦新区散布，核区树清单不受影响）；owner 标设计归属（D2 / D3），why 一句理由。消费 = `advKeepoutHit(x, z, scope, layer)`，仅生产默认档生效（条目按 480 世界坐标设计，开发档零效应）；消费方 = 新区散布 advPlantNewlandTrees / advScatterTufts 与核区树清单 advTreeSpots→advTreeBlocked（簇建场与松林不查本表）。现有登记：D3 巢与副本入口 25 条（足印 + pad 8，rework-spec-mobs §7；K-19 唯一例外 r14）。

**维度规格（ADV_DIMS）**:
探险模式维度相位（下界 nether/巢穴副本 den）切界政策的唯一权威（js/adventure-dims-core.js，应用层纯核心，有同名单测，设计权威 docs/dimension-registry-design.md）：**一行注册一个维度**——id/build 建场闭包（nether=advNetherBuild+回程门框；den=矿位白名单先清后建+advDenBuild，差异收进闭包不设旗标）/sky 天穹四参（壳层 ADV_SKY_* 常量已退役）/mood 曲目/dayCycle 昼夜开关/spawn 落点（加载期从结构常量派生，坐标唯一权威仍在 ADV_NETHER/ADV_DEN）/hud{banner,showMobs}/assets 预留缝（见「副本素材」）。壳层 advSetDim/advPlayerDied/advHudLines/advSyncMood/ADV_SCENE_KEYS 派生全读表（advDimRow 取行唯一入口）；维度 vocabulary 随迁同文件：ADV_NETHER/ADV_DEN/ADV_ERUPT 常量、advNetherBuild/advDenBuild/advDenMineRoom 建场、副本波次与布防件（ADV_DEN_TUNNELS 弯隧道折线/ADV_DEN_GUARDS 固定布防表/advDenRoomCenter 房心/advDenStep 全清波次节拍/advDenWavePlan 波次计划——2026-10-30 §7 改造后随机刷怪通道已撤）、advEruptStep、advMusicMood（维度×昼夜桥接）。三条全局判据刻意不设行字段（不变量不是每维政策）：pos 进档与死亡语义都是「维度不进档」单点判据（`advDim !== 'overworld'`；D23 副本关页续局走 denPos/denMobs 副本专属字段——pos 判据本身不动）、分桶键=ADV_MAPS+ADV_DIMS 派生（livestock 桶/showroomSceneKeys 同源）。新副本=一行+一处炉键前缀（ADV_FURN_PREFIX 是 S2 单份权威不动，守门测试锁键集覆盖）。
_Avoid_: 把维度政策写回壳层 if 分支（历史形态——12+ 处 advDim 分支已收口，den 落地时曾漏 pos 判据即出血证据）、给表加生命周期钩子（onEnter/tick——「不进表」清单见设计稿 §5，等第三维度现身再议）、把维度行塞进 ADV_MAPS（den-nest D1：维度是相位不是生态图）

**副本素材（Den Assets）**:
一个副本全部观感供给的单一声明单位（GLOSSARY 占坑 2026-10-30，暂无第一个实体）：四供给=方块行（config BLOCKS）/贴图格（贴图图集 T_*）/建场（建场函数）/建模（非标准盒体或怪物体型，未来）。坑位=维度规格行的 assets 字段（null=走缺省方块集）；**字段细形未定**——第一个带专属贴图+建模的副本来时再设计（design-it-twice），勿提前填实。
_Avoid_: 建空注册表/提前定字段（one adapter = hypothetical seam，conventions §1.10 清单 ≥3 处才升格）、素材数据散写四文件不登记（现状即如此——den 的方块行/图集格/常量/建场散在 config/atlas/dims-core，第一个素材对象落地时收编进声明单位）

**刷怪核心（AdventureSpawnCore）**:
探险模式刷怪节律的机制三件套（js/adventure-spawn-core.js，应用层纯核心，零 THREE 零 DOM，有同名单测）——节拍/取种/掷点的参数化归一（2026-10-30 架构评审候选 2）：四个同构节拍器（advNestStep/advNightStepPool/advEruptStep/advDenStep）与三份加权取种、两份环带掷点的循环誊写收敛为组装，第五个刷怪副本起组装不再誊写。机制不携政策：池/环带/节拍常量留各政策核心（ADV_NIGHT/ADV_ERUPT/ADV_DEN），计时状态留壳层逐通道各存一份（计时独立是结构保证）；三件零状态零全局读、rnd 全注入。interface：advSpawnPulse(open, t, dt, interval)→{fire, t}（门关→计时归零 · 未满→只累计 · 到拍→发令并归零——「逐拍独立」「配额满归零」语义单点，发令后掷点/光照/概率不过即整拍作废不结转；**门语义是参数不是机制**——副本波次把门从「配额未满」换成「当波全清」（D22 收窄），同一pulse 两用）· advWeightedPick(pool, rnd)→type（[[种,权重]] 加权掷种，浮点尽头兜底末段）· advRingSpot(cx, cz, lo, hi, rnd)→{x, z}（环带掷点，角度/半径均匀， rnd 序先角度后半径）。消费方：adventure-core（advNestStep 薄壳/advNightStepPool 组装）· adventure-dims-core（advEruptStep 组装/advDenStep 薄壳/advDenWavePlan 内 advRingSpot 组装）· 壳 advSpawnNest（巢穴首刷掷点改调）；index.html 加载序在 adventure-core 之前。光照门（advNightCanSpawn）刻意不归一——单表达式无循环重复，等第三处出现再按 conventions §1.10 升格（advDenCanSpawn 已随 §7 波次制撤销——副本刷怪不再走随机光照门通道）。
_Avoid_: 刷怪导演（票名/报告卡用词——三件无状态无编排不是 director，仓内 director 唯一先例 mkMusicDirector 是有状态调度器，词感误导）、把池/环带/节拍常量搬进本核心（政策留消费方）、光照门提前归一（见上）

**大宝箱（Chest Vault）**:
探险模式的储物子系统（引导链 v2 拍板：只储物不解锁配方、全局共享账户；容量两轨制 ADR 0007）：箱子=8 木板·工作台级合成（MC 正典），放置后走近 4 格点击打开（熔炉同款门槛）mode-kit 的 mkChestPanel 面板——箱子格/背包格两栏**点选搬运**（无拖拽，拍板②），可堆叠并堆、工具连耐久整槽搬（不走 InventoryCore.add——add 经 mkStack 会把工具重铸满耐久）；满箱/满包只拒收不惩罚。**全局唯一账户**：所有放置的箱子打开同一份存储（存档键 adventure_chest_save，{size, slots}——size 字段语义=材料阶梯基础格），挖掉箱子内容保留在账户里（零损失）。**两轨容量（ADR 0007）**：总容量=基础格+每箱加格——①材料轨：三档阶梯 9→18 格（8 圆石）→27 格（4 铁锭），材料刻意取任务链产物（第 7/12 步自然到期）；②箱轨：**每放一个箱子 +9 格不设上限**（放箱即扩、挖箱即缩，容量随现存箱子数缩放；超出容量的存量留档不丢不可见，容量回来自然可见）。现存箱子数**不落盘**，从五桶世界账本（advSceneEdits）现算——只有玩家放置的箱子进账本（结构宝箱在确定性建场里天然不计入），增删检测挂在 advMarkEdit 唯一记账缝（挖/TNT 掀/覆盖全路径覆盖，F1 炉退包同款先例）；阶梯与容量政策纯函数 advChestNext/advChestCapacity/advCountChestEdits/advChestPut 在探险核心。联动：背包快满提醒在放置过箱子后话术升级为「把宝贝放进箱子里吧」（提醒复用已教过的机制）。
_Avoid_: 箱子系统（散称）、把箱子做成合成站点（拍板：合成仍要工作台）、每箱独立存储/内容散落（全局账户是拍板——儿童零丢失口径，绕开每箱挂载记账）、给箱子数开存档计数器（账本现算是唯一权威，第二账本必漂移）、材料阶梯与箱轨二选一（两轨并存是拍板——材料轨接任务链产物节奏，箱轨接「多造箱子有回报」）

**牧场（Livestock）**:
探险模式的被动动物子系统（二期设计稿 §4，拍板④）：草原确定性散布 2 群 10 只（牛×2+羊×2 / 猪×3+鸡×3）——清单纯函数 advLivestockSpots/advLivestockPlan 在探险核心（**零世界读**：树位复用 advTreeSpots 纯清单，同 seed 同清单、玩家改动不漂移）；存活记账=世界档 livestock 桶（档形 v3：`{dead 死畜索引, bred 繁育账, sheared 剪毛账}`——v2 加第三栏，advLivestockNormBucket 四代档形收敛；剪毛账=初始畜 `{索引: 剪毛时刻 dayTime}`，繁育畜剪毛时刻挂 bred 条目 `sheared` 字段；击杀并进既有 onDeath 掉落回调落账，只存已杀——初始清单可推导；**凭空重生不做**，种群恢复走自动繁育见「生态恢复」词条；游荡位置不存档，重进回群位锚点）。引擎侧：MOB_TYPES 农场四怪（牛 15/猪 15/羊 12/鸡 6=MC×1.5）带 **passive 旗标** + grazer 原型（无战斗占位）+ farm_line「农场一家」种族；**spawnable() 收窄为「可战斗部署」**（排除 mix 伪类型与 passive——竞技场 MIX_POOL/坦克演习场 RANGE_MOB_KEYS 零改动自然排除）。行为全在模式层 advHerdTick（不进 advMobAI）：受击逃窜（实体私有字段 __fleeT 3 秒 ×2.2 背向玩家；入口两路=挥击经 combat-kit mkMelee 的 onHit seam/TNT 波及）> 玩家贴近 ≤2.5 格让开（×0.8）> 闲逛吃草（__ambleT/__ambleDir 自持计时，六成时间缓步）；决策纯函数 advHerdStep；**栏内钳制**（advHerdTick 每次位移后经纯函数 advHerdClamp 强钳回围栏内带 ADV_HERD_PAD=1.1——兜底防线，踏石保留给孩子，仅 home 图施加）。击杀走**「收获」口径**（killBurst verb=收获，kill_mob 任务记账排除——动物是收获不是战斗），掉落生肉/皮革/羽毛/羊毛接**熟食链**（SMELTS 烤肉 4 条，熟肉回血镜像 MC 饥饿值：生 3→熟 8）。**剪羊毛**（2026-10-28，MC 剪刀口径）：手持剪刀（使用动作注册表 act 'shear'，桌面右键/触屏 ✂️ 专用键）对准成年未剪的羊使用=**剪毛不伤羊**（零伤害温和收获；幼崽免剪同免伤口径），掉羊毛 1~3 团+剪刀扣耐久，羊进没毛态（羊毛独立骨经 hideSlots 整骨隐藏）；**隔一个游戏日毛再长回**——跨天判据=dayTime 回绕到剪毛时刻之前（自然过午夜/睡醒跳零都算；会话侧 advWoolDayN 日计数+档侧 sheared 时刻双半边），重进播种 advWoolSeed 复现没毛态/离场已跨天即销账；剪过毛的羊死亡不掉羊毛（MC 口径，肉照掉）。
_Avoid_: 把动物当怪物（不反击/不进战斗部署面板/不算击杀任务）、动物凭空重生（MC 也不刷——恢复走繁育通道见「生态恢复」，牧场会空是「保护动物」的隐性教育）、给牧场开第二份存档键（牧场账在世界档 livestock 桶里，与 furnaces 同一份）、拿攻击左键当剪毛（攻击照旧能伤羊——剪是右键/专用键的使用档，两回事）

**铁傀儡（Iron Golem）**:
探险模式的友方守护怪（docs/mob-crafting-design.md；MC 正典口径）。合成链=南瓜雕刻（剪刀右键 B_PUMPKIN 原地变换 B_CARVED_PUMPKIN，走 advJournal.mark 记账）→ 直立 T 塔（双铁块身+双铁块臂+雕刻南瓜头，`advGolemSiteOk` 纯判据两轴向皆可）→ 头就位即召唤（**advMarkEdit 单点挂钩**——journal 重放不经此，老档重进不重召红线）；**塔材召唤即消耗**（头+身×2+臂×2 五格直写空气+记账，账上最后写赢=空气、重进重放不复活塔——拆头重放不能再召，36 锭一座傀儡无白嫖漏洞，2026-11-08 用户票；正典同，JE 搭建成功材料随生成消失）；**诞生仪式**（塔材逐格碎屑+重锤音+`__golemBirthT` 拼装缩放 0.25→1 落地金圈，桶重召不带此态不重播）。上限 `ADV_GOLEM_MAX=3`（满员结构成立但不召唤+钉死话术）；落点恒塔锚列中心 `(x+0.5, z+0.5)` 破壳原位（**先消耗塔材再落地**——傀儡从塔壳空出的原位拼装立起，召唤/重召同几何；贴墙塔也成立——锚列刚清空必是空气，臂外落点与镜像列兜底随「防站南瓜头」的顾虑一并废除，2026-11-08 用户票「从摆放的位置破壳而出」）。行为：三态机决策纯函数 `advGolemStep`（chase 锁定至死 · R_LOSE=16 追出丢锁 · 视野 12 内最近锁定 · return 归位 ×0.6 · patrol 复用 advAmbleStep 锚点缓步+**软圈 10 弧巡**（圈沿重掷朝向拉回离家 ≤110°；在走且朝外越 10 格软圈每帧朝家缓转 ω·dt、越近硬圈越急，转过切向内 ~9° 即沿弦走回，弧向写回节拍 `__golemAmbDir`，归位途中 amb 向家续拍——巡逻永不触发归位〔硬圈 patrol/return 无滞回+冻结外向节拍复燃=圈沿逐帧换向「前后反复抖动」；一报「立即折向」是 180° 单帧掉头拉锯仍在——二报改连续弧线，2026-11-08 用户票两报，闭环回归测试钉死归位 0/掉头 0/圈沿单帧转向 ≤0.5rad〕），壳层 `advGolemTick` 位移走 Mobs.move/steer 意图 API，**不进 advMobAI 战斗轨**（skip `__golem`——漏 skip 会被当战斗怪锁玩家打，回归测试钉死）；敌怪谓词 `advGolemEnemy`（存活非傀儡非 passive，苦力怕在内——P1 拍板：无视头号威胁读不出守护）；攻击零击退（拍板④不击飞=抗性语义），被打的近战夜怪挂 `__hurtBy='golem'` 报复转火（骷髅/苦力怕不分派——箭道/引信是玩家通道，实现注记）。修理：手持铁锭对近旁（3 格扫描不走准星，孩子友好）受伤傀儡使用=扣 1 锭回 28 血（ceil(110/4)，正典「1 锭=一档裂纹」），满血 noop 节流话术。持久化：世界档 golems 桶 `{图键: [{x, z, hp}]}`（`advGolemsNorm` 归一——键白名单三级回退 ADV_SCENE_KEYS→ADV_MAPS/ADV_DIMS 派生→空，壳 `advGolemsLoad` 补键；**payload/encode/decode 三处都在**，漏一处桶只在内存），死亡 onDeath 出桶（家锚匹配）不再复活（拍板③），掉落走 MOB_DROPS.golem 铁锭 3~5（36 锭成本净亏，无刷铁漏洞）；重召=装场按桶复原家锚+hp（init 侧挂 advSeedMapMobs 之后——init 的 advEntitiesClear 在 loadScene 之后，挂 loadScene 内召出即被清；切图挂 advSetMap；**切界 den 分支挂 advSetDim 内 advDenSeed/advDenMobsRestore 之后**——副本傀儡同窗进出照存，跨窗随窗重置除名〔2026-11-08 用户票「副本一切同命」：存活跨档在副本收窄为存活同窗；den 是地下巨洞，列顶=岩穹顶，重召显式落厅地面 `ADV_DEN.ground+1`〕）；重召不依赖塔（塔材召唤即已消耗，golems 桶是唯一权威）。
_Avoid_: 把傀儡当战斗怪（不进 advMobAI/不算击杀任务——友军）、给傀儡开第二份存档（golems 桶在世界档 payload 里，与 livestock 同一份）、把 init 侧重召挂进 loadScene 回调（清场在其后，召出即清）、南瓜当头（判据只认 B_CARVED_PUMPKIN，普通南瓜拒）、修理走准星（3 格近旁扫描是拍板——孩子瞄不准）、拆头重放再召（塔材已消耗，头位账上是空气——刷傀儡漏洞已堵死）、满员时把塔也吃掉（满员不召唤也不消耗，塔留给玩家）

**生态恢复（Eco Recovery）**:
被消耗资源缓慢自愈的系统（docs/eco-recovery-design.md，ADR 0006；调研底座 docs/minecraft-eco-recovery-research.md——MC「拒绝式生长 + 位置白名单」安全不变量）。三通道：树位自主恢复（home 图橡树凋零位 180±60s 长回，`advTreeSpotOpen` 占位预检拒绝式——被建筑挡住就重挂再试；计时 Map 不落盘）· 矿位跨天回填（建场期 advOreSpots 白名单 + 世界档 oreRegen 开采日账；只回填空气位，被占销账=玩家改建永久优先）· 牧场自动繁育（同种成年邻近配对 advBreedPairOk，幼崽 0.55 体型免伤、当次 10 分钟/跨天成年；上限 16+冷却 5min 双闸门）。政策纯函数在探险核心，账本接线在探险壳（advBuildScene/advOreMined/advRescanTreeRegen/advTreeRegenTick/advOreRegenTick/advBreedTick）。
_Avoid_: 动物凭空重生（繁育才是恢复通道，MC 同款）、随机刻（不移植的 MC 底座——恢复走模式层计时+日期账本，block-lifecycle 既有决策）、全图扫描式恢复（恢复只认位置账本：树位清单/矿位白名单，玩家建筑天然免疫）

**体验馆**:
仅开发人员可见的调试模式（js/modes/showroom.js 门面 + js/showroom-core.js 供给派生/展馆账本派生/dev store 工厂；注册表 dev:true 字段——卡在场但默认隐藏，URL ?dev=1 解锁显示）：**统一冒险壳的 dev profile 门面（ADR 0005，设计权威 docs/adventure-shell-unification-design.md）**——「冒险模式的复制 + 存档篡改 + 存档固化」的架构表达：init 前把冒险存档 store 缝整体换成 mkShowroomStore 全内存 dev store（零键字面量、落盘面全丢弃、cleanup 在 dev 装配下跑完后还原真档缺省），冒险壳政策缝换成 dev 政策值；模式钩子全委托冒险壳，任务链/地图切换/地图门/下界相位/牧场/灯笼随统一自动进馆。**世界即存档**：展馆以「home 图上建造过并保存」的形态存在——showroom-core 用仿真 diff（基座建场快照 vs 基座+绘制快照）从布局常量派生 ~7600 条 edits 账本（绘制函数 showroomPaint* 是 v2 建场族的地平参数化版，地平平移到家营 ADV_GROUND），经 journal.replay 同一条链重放，无建场函数路径。篡改档（全解锁/全顶格）：任务档 = 终章后自由探险态 + 门解锁键全置 + 称号在档；大宝箱 = 基础格顶格 27 派生物资预填（**全局单账户**——多箱方块打开同一账户；陈列仓库箱与冒险同口径按箱子计入总容量，展馆造箱也 +9，ADR 0007 修正）；pos = 房内出生、hp = 满、dayTime = 清晨、背包 = RECIPES 材料并集套餐原地重铸。D5 政策保留：death 'inPlace' 原地满血复活保调试现场、床边不设出生点、夜怪入夜上沿固定点位铺（SHOWROOM.nightMobs 三点位，池不排骷髅——远程半边自然缺席）、出生炉旁常备试玩奖励箱双工位（showroomLootChest：B_LOOT_CHEST 双格·2026-10-30 试玩工位 + B_LOOT_CHEST_SMALL 单格低档款·同日三批 D18 北邻错行不共线——进场直写不记账，敲 2 秒就地试「配对破坏+掉落链」与「单格破坏+补给掉落」，内存世界重进必得新箱）；媒体降噪：TTS/音效静默 toast 保留（kit 内置受击/击杀音不经缝，存活是既有口径）、合成站点恒真 + 隐藏配方全开、满包余量静默丢弃。**背包闭包绑定**：dev bag 包壳的真档 inv 对象（身份永不变、内容随 load 原地重铸）——壳的 kit/面板在加载期捕获的 inv 闭包全对，真键零写入。展台展品派生排除 need 旗标块（树叶失依即落，P14 清扫每场收走）。红线不变：不计儿童时限（gated:false）、不读不写任何孩子存档键（ADR 0002——数据隔离由 dev store 的内存 adapter 保证，两文件源文本键扫测试守门）、不接指针锁定。体验馆是常驻工具，没有"毕业进正式模式"的概念。
_Avoid_: 镜像装配（v2 形态——~600 行编排镜像 + 每个冒险特性一张追赶票，已于统一时全删，壳内同名能力接管）、实验室（旧废弃名——2026-10-25 正名）、把体验馆当玩法模式（不进孩子限额清单、无菜单页）、体验馆自开存档键（数据隔离红线）、手抄物品/材料清单进体验馆（供给必须从 ITEMS/RECIPES 派生——手抄表是同步漂移的根源）、为体验馆造第二份烧炼/合成/箱存取/journal/建场实现（全走壳与重放链）、在门面里复活政策实现（dev 政策只经两条缝注入）

**dev 模式（DEV）**:
开发模式能力面的唯一口径（js/config.js 顶层 `const DEV`——`?dev=1` 防御式读取，IS_TOUCH 同款惯例；设计权威 docs/dev-mode-design.md）：URL 带 `?dev=1` 时对开发者的读侧旁路全集——① dev 向模式卡可见（main.js `body.dev-on`，体验馆）；② 每日预算全开（daily-budget 的 `dev` 选项：`blocked()` 恒 false 且 warn/exhausted 回调不触发——儿童时限与训练营限额的唯一闸门在预算核心，一处旁路覆盖 play/focus/math 三本账，消费方零改动）；③ 训练关卡全开（数学岛 `mathLevelUnlocked` 短路恒 true=120 关全亮可点；专注训练营今日页加跳关行直达 `startFocusLevel(i)`——训练营本无关卡选择 UI）；④ 每日体检/魔鬼特训入口常显可重复进（模式层消费点 `DEV ||`，纯核心零改动——零全局依赖是 -core 契约）。红线：无参数路径行为零变化（dev 只旁路"锁不锁/开不开"的读侧判定）；**存档照常写**（拍板 2026-10-28：验收要测结算/落账/图章全链路，dev 设备的档即测试档；accrue/count 记账不能断——训练营图章序号取 spentCount）。已知影响：dev 设备当天玩掉的量照常入账，同设备无参数进入会被正常拦住。
_Avoid_: debug 模式（散称——DEV 是旗标名）、把 dev 判定写进纯核心（-core 零全局依赖，旁路一律放模式层消费点或经 opts 注入）、在 dev 下断记账（图章/家长面板的数据源会断，拍板是照常写档）

**小镇维度（Town Dimension）**:
探险模式第三维度相位（ADV_DIMS town 行，js/adventure-dims-core.js 维度段，docs/town-map-design.md §6.3 / ADR-0011 · 昼夜解冻 ADR-0017）——进镇=home 图主路尽头触发线→白闪(kind='edge')→advSetDim('town')，随世界钟昼夜(dayCycle:true——时间随全局 dayTime 单钟推进+天体/云解隐，白日端点经 setSkyBase 落行色（advSetDim 循环行四步切界序）、夜侧=Daylight 折线自带月光蓝，ADR-0017 决策 1)/无怪/恒 calm 曲；回程=南缘带式触发线(z≥132)白闪回 home 落 east 键锚；建场=维度段六装配件（townBuild 平铺消费 townAssemblyOps(townBuildSteps()) 逐 op 经 townConsumeOp 引擎唯一触点面（词表封闭 {fill,tree,scrub,recolor,place}），锚点段出生收口 townSpawnIntent（spawn 锚 y+1 站立面+face 派生朝向 yaw=0 北望广场），townAssemblyPhases 权威 phase 序分组，townYawOfFace 四正交 face→yaw）；镇内交互机宿主=adventure 壳 town 分支（advSetDim('town') 专属步建机/离镇弃机，机器本体=城镇交互核心零改动）；儿童时限随探险模式共享（无独立时限面）。
_Avoid_: 小镇漫步（TownMode 旧名——独立模式缝已撤，ADR-0009 被 ADR-0011 取代，点卡入口/模式壳退场）、城镇模式（散称别名）、绕过分组函数直拼清单（装配纪律=组序恒等权威序，不信输入序）、给 town 维度行挂 gates 字段（维度行是相位不是生态图，ADR-0011 决策 4）

**滑翔翼**:
探险模式专属装备道具（glider-spec §3/§6，ADR 0012–0016；特性收尾 T-G01）：物品 id=装备槽键=存档第五键，三处同名 `glider`——装备栏专属第五槽（装备核心 EQUIP_SLOTS 尾部追加，与盔甲四件互不排斥全身可同穿——ADR 0013）、无消耗永久使用（wornWear 对 glider 槽豁免——任何代码路径不得扣减其耐久、「翼坏了」不存在；pts/tough 全 0=盔甲点/韧性零贡献；装备页第五槽永不渲染耐久条——ADR 0012 红线）。获取仅合成：工作台级 3×3，金锭×4+线×2+皮革×2（金=翼骨/线=伞绳/皮革=翼面），镜像对称图案「翼尖骨/中脊鞍/侧膜绳」照图标直译、唯一空格在正上方中央（见「合成核心」词条；首次合成推进任务链尾 q27「合成滑翔翼」小庆祝，无实物奖励）。物品三件接线（漏一即守门红）：ITEMS 行（js/items-core.js，armor 判据 `{slot:'glider', tier:'gold', pts:0, tough:0, dur:1}`——dur 恒满值占位任何路径不扣）· ITEM_HINTS 行（js/item-hint-registry.js，话术「穿上它，从高处跳下就会张开翅膀滑翔啦」，无耐久/损坏暗示）· ITEM_PIX 键（js/icons.js GLIDER_ART 16×16 展开双翼意象，PO 工单 7cd34ace 定稿）。背上翼观感=造型档案玩家档 wingL/wingR 语义翼槽（js/mob-look/player.js，骨杆+膜平面盒+翼尖金粒五色同源色板）：**翼只在滑翔时可见**（UI spec v1.2 PO 实机拍板「完全隐藏」口径——装备未滑翔/纸娃娃/非滑翔任意态零翼，滑翔展收走「滑翔状态」词条的 setWings 沿）；「已装备」的常驻可见信号=HUD 第五槽+装备页槽位像素图标+ItemHint 话术（信息补偿）。行为权威 docs/glider-spec.md §3，视觉权威 docs/design/glider-ui-spec.md。
_Avoid_: 翅膀（观感件散称——翼是滑翔态观感、滑翔翼是装备道具，两词各归各）、降落伞（只缓降不操控的误导——滑翔有左右转向）、耐久装备（无消耗，ADR 0012：任何路径不得扣减，wornWear 豁免是落地点）

**滑翔状态**:
已装备滑翔翼且翼已展开的空中运动态（glider-spec §3.4/§6，ADR 0016；滑翔物理唯一权威在引擎层 voxel.js physics 滑翔分支——模式文件禁直写玩家六绑定，见「体素模型」「玩家状态」词条）：进入=装备+离地 >2 格+未闩锁（向下列探离地高度整格比较，**不分跳跃/走落/被击飞规则一元**；平地跳高 ≈1.42 格永不误展的自洽锚）；行为=垂直恒速缓降（高度只减不增、无任何爬升手段）·水平=yaw 同源转向操控（不享受疾跑）·挖/放/攻击/吃四类动作暂停（门/开关等站定交互不禁）；退出四触发=落地自动收/水面软着陆/主动取消（滑翔中再点跳跃）/滑翔中卸翼（装备页卸下=立刻收翼按无翼坠落——零惩罚哲学例内的有意设计非 bug；HUD 槽滑翔中抑制点击防误脱，全语义归装备页面板口）。spec §6 六概念归并入本词条：**展翼**（进入瞬间动作——自动=离地 >2 格、主动=闩锁态空中再点跳跃；伴随翼 spread+`wing_open`）·**收翼**（退出瞬间动作——落地/入水/主动取消/卸翼四触发同点；翼 hidden+`wing_close`）·**取消闩锁**（主动取消后自动展翼暂停至落地/入水，空中再点跳跃=解除+再展，落地/入水无条件清除——voxel.js 滑翔绑定 glideLatch）·**软着陆**（滑翔触水面即收翼安全入水转游泳；无翼落水同样零伤——落差清零）·**无翼高坠**（未滑翔高处落地扣血：落差 ≤3 格无伤、4 格起每格 1 血，`max(0, floor(落差)−3)` 经 advEnvHurt 环境伤漏斗原值直扣、血尽走现有死亡流程，全程零 TTS——对零惩罚哲学的唯一显式例外，ADR 0014）·**落差**（本次连续无翼下落段峰值−落地点高度——voxel.js 滑翔绑定 fallPeakY 累计器：展翼瞬间重置、贴地/滑翔/身处流体锚定当前高度、腾空取最高、入水清零）。信号源三件同拍：翼形态（avatar.js `setWings('hidden'|'spread')` 目标态声明——0.25s 匀速过渡、四态机 hidden/spreading/spread/folding；对账兜底 `forceWingsHidden()` 无条件立即隐藏，切模式/读档/死亡重生由模式层调用）、HUD 第五槽金描边呼吸（#e9b115，触发 class 切换零逐帧重画）、wing_open/wing_close 音效（coolMs 300 防连点叠爆）。模式层消费缝（js/modes/adventure.js，T-G04 接线）：装备位唯一通道 `setGliderEquipped(on)`（voxel.js 意图入口，随 advSyncArmor 全路径对账——穿/卸/读档/破件）·展/收沿检测=`isGliding()` 镜像差分（advGlideOn）·摔落伤害结算=模式 update 读 worldEvents.land（T-G05 消费缝，滑翔触地零伤害，传送免疫吞读档落位伪事件）·FOV 微扩 +7°/0.3s（U-01 相机路径 B 定稿：第一人称退化，准星常显）。参数表 config.js `GLIDE` 块（deployHeight 展翼阈值 2/sink 缓降 −1.2（PO 二次实飞调参 2026-11-16，原 spec §3.9 初值 −3.0，实现期可调不判需求变更）/speed 操控 5.0/safeFall 无伤阈值 3/fallHp 每格扣血 1/fovKick 7/fovTime 0.3——规则形状 ADR 0014/0016 钉死，数值调参不判需求变更）。体验馆与探险同口径开放（spec §3.8，不造第二口径）。
_Avoid_: 飞行（只缓降不爬升——「想去哪飘到哪」无高度控制）、飞行模式（那是 flyMode 创造飞行意图入口 setFly——滑翔是生存运动态，两入口互斥不混用）、滑翔中（口语可用但词条名定稿「滑翔状态」，spec §6 口径）、俯冲加速/急停（spec §2.2 范围外——进阶操控将来另开特性）

**篝火（Campfire）**:
探险模式（体验馆同口径开放）可合成消耗品方块道具——放置即燃的照明+热气流源+顺手防御工事（怪物也怕火），纯玩具零任务零话术剧透（⭐R1-13；spec §1「家门口的起飞器」验收锚）。物品行 `campfire`（js/items-core.js ITEMS：block 81、无 dur 可堆叠、产 ×2）：配方=工作台 3×3 MC 正典图案直译「煤在上、棍成三角、原木垫底」，煤/木炭候选任选（js/craft-core.js RECIPE 表 campfire 行，产 n:2 消耗品路线补偿 ADR 0018）。方块两态 id B_CAMPFIRE=81/B_CAMPFIRE_OUT=82（js/config.js BLOCKS，campfire:'lit'/'out' 身份旗标——判据只读旗标哲学 spec §6-6；light 15/0、thin 0.4375+solid:true=可碰撞可站立矮半格实体块（thin 0.4375 当不了放置支承=顶防叠放机械达成 spec §3.3）、hard:0 徒手可挖、两态 drop 同=[['campfire',1,0]]=任意态挖掘回收；v1.10 渲染=几何建模终态（静态部件驻 chunk 批网格+焰片全场景共享单 mesh sheet——ADR 0020 渲染产权裁定；图集几何建模九格 68~76 经 layout.tiles[81]/[82] 部件表接线 {logEnd:68,logSide:69,top:70|72,side:71|73}+焰帧 74~76，62~67 旧稿作废存档不删，UI 定稿 §4 B 区）。放置走 block 字段既有放置链（PlaceKit.tryPlace，torch 同款，不进 item-use-registry——spec §6-5），onPlaced 钩=台账 plant+特效 open+campfire_lit 同拍（js/modes/adventure.js 放置链政策注入）。生命周期全链（ADR 0018）：放置即燃→燃烧（光/热气流/烫伤）→两终局（燃尽干净消失｜水浇转熄灭态，点击重燃满时长重置）→任意态挖掘回收→随档恢复余时——各态分见「燃尽」「熄灭态」「篝火账」词条，特效归 CampfireFxCore、装配归 CampfireKit、气流归热气流词条。⚠️ **camp-core 撞车警示**：js/camp-core.js（CampCore）/js/camp-kit.js（CampKit）=**训练营机制**，与篝火零关系（spec §6-11）——语境「训练营」归 CampCore、「篝火」归本特性，文档与代码不混称（本特性新文件一律 updraft-*/campfire-* 命名，评审走查项「全仓无 camp/campfire 混用」）。行为权威 docs/campfire-spec.md §3，视觉权威 docs/design/campfire-visual-spec.md，ADR 0017–0019。
_Avoid_: camp-core/camp-kit（训练营同名撞车——零关系，见上警示句）、营火（永久燃烧的 MC/BotW 形态——本项目是自然燃尽消耗品，ADR 0018 有意偏离）、火把（torch=常驻小光源，无气流无生命周期账）

**乘流**:
滑翔态玩家处于活跃热气流柱内被托升的行为——滑翔翼唯一爬升手段（ADR 0017 对 ADR 0016「无任何爬升手段」契约的显式修订=「**气流柱外**无任何爬升手段」；例外只开「柱内垂直速度可为正」+「柱内展翼门槛」两处不得外溢，spec §6-4）。物理收在引擎 voxel.js 滑翔分支（模式文件禁直写玩家六绑定，spec §6-3）：柱内 query 命中且非闩锁→升力替换缓降 vel.y=+lift（出柱即回缓降；闩锁态不给升力——解闩即回完整未闩滑翔态、升力自然给回，零特判）；柱内展翼豁免=处活跃柱内且（跳跃沿或离地腾空）→无视 >2 阈值直接展翼——站火边一跳即升空、踩火起跳同此、柱内走落矮坎离地即展；贴地静立/步行不触发（路过篝火不上天，ADR 0017 D 案「装备即吸升」否决面）。范围护栏：只认装备滑翔翼的玩家（风托的是翼不是人），无翼玩家/怪物/掉落物零参与；踩火起飞不被烫（接触不满 1 秒节拍，见烫伤词条）；「只缓降」其余面（匀速/转向/落地收翼/取消闩锁/水面软着陆/动作暂停）柱内柱外全部照旧。判定几何见热气流词条（Chebyshev 3×3×20、遮挡截断、max 语义）。
_Avoid_: 风托人（无翼也升——D 案否决）、叠加升力（多柱 max 不求和）、把乘流写进模式层（引擎滑翔分支单点）、柱顶外无限升（到顶回卷出柱即回缓降）

**燃尽（Burnout）**:
篝火烧完自然消亡的终局（ADR 0018「自然燃尽的消耗品」立项拍板——对 BotW 永久营火的有意偏离，spec §10 正名条款）：6000 刻=300 秒（config CAMPFIRE.ticks，20tps 计划刻游戏钟 spec §4 拍板案，campfire-kit tick(dt) 量化整刻零墙钟）。干净消失无掉落（A 案拍板：B「掉 1 木炭」/C「留灰烬残渣」均否决——「烧完就没了」）：onBurnout 收尾序（js/modes/adventure.js，第 4 参 k=台账键）=渐熄特效（CampfireFxCore burnout：火苗 0.4s 降 0+轻灰 pop+尾烟一撮，≤2s 粒子全清 UI 定稿 §5.6）+advSfx('campfire_out')（方块移除帧同拍）+advMarkEdit 记账+editBlock 移除+级联（上方依附 thin 块随底座脱落）；跨图条目收尾落归属场景的桶、燃尽声不响（声=玩家可感知的消失瞬间，只挂本图 editBlock 同步体）。渐弱窗（UI 定稿 §5.8）：剩余 ≤600 刻（≤10%=最后 30 秒双写口径）火苗速率线性降至 40%+焰色向 #e05a1a 插值（setLeft 喂 CampfireFxCore），气柱观感与判定完全不衰减（乘流可预期到最后一秒），禁任何 UI 倒计时件。地面干净=无碎块无残渣（debrisBurst 禁用）。
_Avoid_: 木炭补偿掉落（B 案否决）、灰烬残渣方块（C 案否决）、墙钟计时（零墙钟红线 spec §6-8）、燃尽声延迟到粒子清尾（声挂移除帧同拍）

**熄灭态**:
被水浇熄后的篝火方块形态（方块 B_CAMPFIRE_OUT=82，campfire:'out' 旗标）：不发光/不冒烟/无气流/不烫/不计时，可长期保留（直到挖走或重燃）。浇熄检测：kit tick 每刻经 advCampfireQuenchHit 问浇熄几何（本格上方+四水平邻共 5 格见水即命中，js/adventure-core.js 纯件，read 注入缝）——sceneGate 门禁拦跨图误淬（下界的火不因上界同坐标的水被误熄）；命中=删条+气流 remove+白汽过渡（UI 定稿 §5.7：白汽 pop 即刻、三发射器无残帧、不配声——PO 两声拍板）+id 互换一笔编辑（editBlock B_CAMPFIRE_OUT，掉光场不掉落，浇熄≠挖掘零掉落）；熄灭态零侧账（条目已删，状态全在方块 id，edits 重放天然复现，spec §6-6）。空手点击重燃=满时长重置（PlaceKit.tryCampfireRelight，不继承熄灭前余量——「重燃=新的一炉」ADR 0018 钉死语义，改需 PO），onCampfireRelit 钩=台账 plant+特效 open（渐起重爬非续旧）+TTS 话术（advCampfireRelightHint「点一下，就能再点着的火堆」逐字定稿零第二文案源）+kitHintShow 气泡（name+desc 双行）+campfire_lit 同拍（js/modes/adventure.js 放置链政策注入）。挖掘掉篝火道具与燃烧态同（回收重放）。
_Avoid_: 浇熄即消失（B 案否决——「被浇灭」与「烧完了」两种没了孩子无法区分）、余量续算重燃（满时长重置是钉死语义）、浇熄音效（PO 两声拍板，复用 lava_hiss 与否归 UI 定稿 §9.2-1）、把熄灭态记进侧账（零侧账，状态在方块 id）

**烫伤**:
踩上燃烧中篝火方块的节拍制环境伤：每满 1 秒扣 1 血（config CAMPFIRE.burnTick=20 刻/burnHp=1），玩家+怪物同规则（ADR 0019，零惩罚哲学显式例外第二条——第一条高坠 ADR 0014；PO 改拍「要轻微扣血」教「火是烫的」安全意识）。引擎只报事件不知 HP（分层红线）：voxel.js 物理段 onGround 且支撑格（脚下整格——可站立前提=thin 0.5+solid:true）带 campfire:'lit' 旗标→fireAcc 计息满 burnTick/20 秒置位 worldEvents.fireTick、任何非接触帧即刻清零（滞空火上方=离火）；模式层结算 advEnvHurt 原值直扣不经甲（mute 零 TTS，受击观感三件照走既有通道），血尽走现有零惩罚死亡流程（js/modes/adventure.js update 消费缝）。怪物同规则 advMobFireTick：每帧脚格采样（floor(y−0.05)）per-mob __fireAcc 挂体，判据/步进=adventure-core 纯件（advCampfireBurnHit/advCampfireBurnStep，与引擎计息器同一语义单源——判据只读 campfire 旗标零第二份 id 清单），到拍 Mobs.hit 零击退零归属、烫死掉落归 mobs.js 现有链；怪物不主动避火=本期零 AI（门口烧火=防御工事玩法 R2-2）。「踩火起飞不被烫」=接触不满节拍天然豁免（有意设计非 bug，不得特判修掉也不得补烫，ADR 0019）。例外边界：只覆盖生物踩**燃烧态**方块——熄灭态/物品形态/掉落物形态/气柱本身一律不烫。
_Avoid_: 接触瞬间扣血（C 案否决——「碰一下」语义弱且起飞必烫）、起飞特判无敌帧（节拍天然豁免）、高频大额伤害（违背「轻微」拍板，将来调整需 PO）、把 HP 结算写进引擎（引擎只报 fireTick 事件，结算归模式层）

### 玩法时间预算

**每日儿童时限（每日预算 DailyBudget）**:
所有游玩模式共用同一份 play 预算，不新增账本。

**家长加时（play_extra_save）**:
为单台设备当日叠加的儿童时限额度 `{date, ms}`。服务器权威：家长写 `data/play-extra.json`（`{设备ID:{date,ms}}`），`GET /progress` 读时注入、客户端回写冲不掉；客户端读时求值（纯函数 readExtraMs 在 daily-budget.js，接线在 main.js setupBudgets），次日自动回落默认限额。
