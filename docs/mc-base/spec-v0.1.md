# 《我的世界》基础世界 规格书 v0.1.1（第二层）

> 状态 **v0.1.1**（2026-12-03，回应对抗审查 `.scratch/mc-base-review/spec-api-review.md`；R-01～R-12 / S-01～S-26 处置见 §14）/ 版本基准 Java 1.21.x / 读者 PO、架构师、实现者

## 0. 一页纸（给 PO）
| 问题 | 一句话 |
|---|---|
| 第二层**是**什么 | 基于 Godot 4.7.2 重建的"与真正《我的世界》一样"的基础世界：HUD 一样、底层物理一样、方块与方块行为一样；它同时是第三层的**引擎**（2a McEngine + 2b VanillaPack）。 |
| 第二层**不是**什么 | 不是旧网页版复刻；不是第三层内容（注意力训练/训练营/小镇/自定义怪——暂不触碰）；不做多人；不做任何"儿童化偏离 MC"（点哪放哪、无坠落伤害、TNT 不伤人等留给第三层覆盖）。 |
| P1 Godot 原生优先 | 凡 Godot 有原生 C++ 实现的系统（物理/射线/噪声/寻路/粒子/动画/图像/压缩）一律用；自写只限 Godot 没有的（体素存储/网格化/体素光/流体/计划刻/模式框架/注册表/存档）+ **§1.3 白名单列明的显式例外**（方块目标射线 DDA、步高 0.6 / 潜行边缘、Molang 离线采样；P-20）。 |
| P2 表现可替换 | 规则层（世界/实体/模式）与表现层（渲染风格/动画/UI 皮肤/音效）严格解耦，表现层经明确的缝接入，可整体重做不动底层。 |
| P3 分层封装 | 第二层对外只暴露**引擎 API**，区块布局/网格化/光照 BFS/物理内部/流体模拟全私有；VanillaPack 与第三层走同一套 API；API 面有上限并登记，质量门禁用例禁止第三层引用内部类。 |
| M1 是什么 | **"第一天生存循环"垂直切片**：砍树→木板→工作台→工具→挖石→熔炉→烧炼→食物，血/饥饿/掉落全程在线；**19 个系统**（§2.2）每条写明"做到什么/不做什么"，可直接拆分工单；**生物 = 主世界全套自然生成（约 42 种，P-01 已拍板，§7.1）**；最小试验包 W1 起随 M1 增长、M1 末（W11）验收（P-11）；周期 11 周 + W0。 |
| 数值归属判据 | **凡 Wiki 可查的玩法数值 = 数据**（def 字段 / `rule` 钩子 / 包注册的规则表），由 VanillaPack 供给；引擎只留结构常量（20 Hz、结算顺序、钳位、坐标换算）——"零包可启动 ⇒ 引擎不含原版内容"据此可检（§1.2、API §0 / T3）。 |
| PO 拍板（2026-12-03，§12） | P-01 全套自然生成生物进 M1；P-03 Wyvernbox 改皮肤；P-04 根 `canvas_items` + HUD SubViewport；P-05 锁 1.21.4（jar 无 item 数据）；P-06 音效不进 M1；P-07 普通 + 固定规则经 `rule`；P-20 DDA 作 P1 例外；P-21 容器方块最小机制进引擎；其余 P-02/08/09/10/11/12/13/14/15/16/17/18/19 见 §12。 |

## 1. 定位与原则
### 1.1 三层框架（PO 口述，拍板记录"三层架构框架"）
| 层 | 定义 | 现在做什么 | 参照物 |
|---|---|---|---|
| 第一层 · 游戏引擎 | Godot 4.7.2（原生优先） | 不改，只用 | Godot 官方 |
| **第二层 · MC 基础世界** | 与真正 MC 一样的基础世界 | **当前唯一工作对象** | **MC 正典**（Java 1.21.x 数值 + 两套 HUD 皮肤） |
| 第三层 · 我们的 MC | 注意力训练/训练营/小镇/自定义怪 | 暂不触碰；第二层建好后整体搬入 | 旧项目（需求基线 r1–r13，备用） |
### 1.2 第二层内部分切（P3-补）
| 件 | 含 | 不含 | 在本规格的落点 |
|---|---|---|---|
| **2a McEngine** | 世界/物理/实体/AI 架构/物品与配方机制/**容器方块最小机制**（`inventory_size` / `screen` / `get_container` + `use_block` 钩子，P-21）/存档/HUD 组件框架/事件总线/内容包注册/策略钩子/`rule` 数值通道 | 任何原版内容。**判据：凡 Wiki 可查的玩法数值 = 数据**——疲劳表、回复节奏、进食 tick、烧炼 tick、XP 曲线、燃烧/消失/刷怪阈值与节拍、击退分量、爆炸威力、工具速度/耐久/食物值全部由 VanillaPack 经 `rule` 钩子 / def 字段 / 规则表供给；引擎只留结构常量（20 Hz、结算顺序、钳位） | §7 §8 的架构部分；**API 面清单是交付物** |
| **2b VanillaPack**（第 0 号内容包） | 原版方块/物品/配方/怪/刷怪规则/**生存数值（一次 `rule` 注册）**/HUD 皮肤（Java 桌面 + Bedrock 触屏）/世界生成规则/**容器方块逻辑（熔炉燃料/进度/经验/`lit` 翻转、工作台 3×3、箱子）** | 引擎机制（结算顺序、射线、网格化、存档） | §2–§8 的内容部分；"能完整搭出"= API 充分的活体证明 |
### 1.3 四条原则在本规格的落点（可检验）
| 原则 | 落点 |
|---|---|
| P1 原生优先 | 玩家/实体碰撞 `CharacterBody3D` + 区块碰撞形状；实体射线/视线 `PhysicsDirectSpaceState3D`；噪声 `FastNoiseLite`；寻路 `AStarGrid2D`（**2D 网格**：M3 洞穴/多层需分层网格或 `AStar3D`，P1 口径先 2D 分层）/`NavigationServer`；动画 `AnimationPlayer`。**自写白名单**（Godot 没有，或显式例外）：区块存储、网格化、体素光照、流体、计划刻、注册表、存档 + ① 方块目标射线 = 自写体素 DDA（**P1 显式例外，P-20**：Godot 射线打不到流体面与非满块精确面，headless 比对需确定性）；② 步高 0.6 / 潜行边缘保护（Godot 无原生步高，W0 核 4.7.2 `CharacterBody3D`）；③ Molang 离线采样器（Godot 无） |
| P2 表现可替换 | 皮肤 = 数据 + 场景主题；HUD 组件框架只收"状态→显示"事件；两套皮肤（§6）共用同一状态源；渲染风格缝 = 材质/着色器目录，换着色器按公开的**顶点契约**（API §5）读顶点 |
| P3 封装 | 公开类/方法数上限登记；"第三层样例"= 最小试验包只靠公开 API（**W1 起最小 TrialPack 随 M1 增长，M1 末 W11 全量验收**，P-11）；质量门禁用例：第三层目录禁止 `preload` 第二层内部路径 |
| P3-补 | VanillaPack 走内容包注册、事件总线、策略钩子——与第三层同一条路；"加一行数据不改引擎"是新增配方/方块/**容器方块**的验收口径（API §4.5：加一个熔炉式方块零脚本） |

## 2. 范围
### 2.1 版本基准与边界
| 项 | 口径 |
|---|---|
| 版本基准 | **Java 1.21.x 数值为准**（L2-1）；数据与资产**锁定 1.21.4**（解析器只写这一版；1.21 起目录为单数 `recipe/` `loot_table/` `tags/block/`）。**1.21.4 jar 没有 `data/minecraft/{item,block,fuel}`**（`assets/minecraft/items/` 是物品**模型**定义；1.21.5 起才数据化，V#139）⇒ 食物/工具速度·耐久/燃料/硬度/移速/攻击力在 1.21.4 全是代码常量，锁 1.21.4 时只能靠 minecraft-data + wiki 补数，jar 只给配方/掉落/标签/世界生成（P-05） |
| HUD | 两套皮肤同一底层：桌面 Java 风格 + 触屏 Bedrock 风格（L2-1）；只差布局与输入，不差信息 |
| 主世界 → 之后 | 全套：无限地形/群系/洞穴/矿物/树/水/岩浆（L2-3）；下界/末地/红石在主世界做完后**紧接着**（L2-3，M5+） |
| 验收 | 数值对 Wiki + 并排手玩比对（L2-5）；本机无正版 MC，比对在 PO 其他设备（iPad Bedrock 可用，数值以 Java 为准） |
| 明确不做 | 多人；第三层内容；儿童化偏离；发布/分发（自用，资产不再分发）；模组/资源包加载器 |
### 2.2 M1 = "第一天生存循环"完整清单（19 系统，每条一票或数票）
| # | 系统 | 做到什么 | 不做什么（后续里程碑） |
|---|---|---|---|
| M1-01 | 区块·流式·存档 | 16×16 区块按需生成/卸载；`WorldTopology` 唯一坐标换算点；渲染用区块局部坐标；种子 + 区块 + 实体 + 玩家写 `user://`，导出存档兜底 | 环面绕回、手工区域、区域层 |
| M1-02 | 地形生成 M1 版 | 单一群系（平原 + 散布橡树）近似：高度图噪声 → 表土/石头分层 → 海平面静水 → 基岩底；煤矿最少生成（火把链路）。**跨界契约（R-09）**：树等跨界特征按 (seed, 规则 id) 在 ±1 区块邻域内确定性计算，只写本区块、禁止写邻区块；同 seed 两次生成逐字节相同、边界树完整 | 多群系、洞穴、全部矿脉、结构（M3） |
| M1-03 | 网格化与渲染 | 面剔除 + 顶点光照/AO → `COLOR`；只重建脏区块；分帧预算（Web 单线程） | 贪婪合并优化（按需） |
| M1-04 | 光照与昼夜 M1 版 | 天光直灌（高度图）+ 火把方块光 BFS（整区块重算）；24000 tick 循环 + 天光系数三段函数 | 定向不透明度、增量去重、日月/星空（M2） |
| M1-05 | 方块行为 | 硬度表驱动挖掘公式（tick 步进）、裂纹 10 阶、放置校验链（触距→可替换→不与实体重叠→支撑）、邻居更新队列、附着掉落 | PP/NC 完整语义、红石 |
| M1-06 | 静态水 | 海平面静态水：可游泳、溺水（`McPlayer.air` 300 tick → 气泡 10 → 每 2 HP/s，V#47）、水阻 | 流动/源头/岩浆（M2） |
| M1-07 | 玩家控制与物理 | `CharacterBody3D` + MC 每刻阻力序列（0.08/0.98）、跳跃 0.42、碰撞箱站/潜切换、潜行边缘保护、自动上台阶 0.6、触及 4.5/3.0（**方块目标射线 = 自写 DDA，P-20**；实体射线原生；两者取近者）、坠落伤害 `ceil(dist−3)`、玩家被击退（`McPlayer.knockback`） | 梯子、滑翔、匍匐 |
| M1-08 | 物品栏与掉落物 | 36 格（27+9）、堆叠 64/1、拾取延迟 10/40 tick、合并 0.75、消失 6000 tick、丢弃 Q、**经验球实体**（`kind=xp_orb`，拾取 → `add_xp`，曲线经 `rule`） | 盔甲槽、副手 |
| M1-09 | 合成 | 2×2 + 3×3（右键工作台开屏 = 引擎容器机制，3×3 匹配由 VanillaPack 用 `McRecipes.match` 驱动）；有序/镜像/无序匹配；吃 jar 内 `recipe/`；第一天 15 条配方全通（面包仅 headless 合成匹配——M1 无小麦；箱子随箱子 UI 归 M4，S-11） | 配方书 UI；箱子 |
| M1-10 | 熔炉 | 容器方块（`inventory_size=3` + `screen=furnace`，引擎机制）+ 火焰/箭头；**燃料/进度/经验/`lit` 翻转全部是 VanillaPack 逻辑**（`block_edited` + `McClock.schedule`），烧炼 200 tick 来自 `McRecipe.cook_ticks` 数据；烧炼中发光 13（`light_emission_lit`，V#48） | 高炉/烟熏炉 |
| M1-11 | 生命·饥饿·饱和·疲劳 | 三值模型：结算顺序（疲劳累加 → 阈值 → 先扣饱和再扣饥饿 → 回复 → 饥饿伤害）与钳位是引擎机制；**疲劳表、回复 4 s/0.5 s、饥饿伤害下限、疾跑门槛、无敌帧、XP 曲线全部由 VanillaPack `rule` 钩子注入**；死亡掉落、世界出生点重生（`request_respawn`） | 床、状态效果 |
| M1-12 | 食物与进食 | 按住使用（32 tick 来自 `rule`）、中途取消不返还；苹果/面包/熟猪排/牛排（+生猪排/生牛）；食物值来自 minecraft-data `foods`（jar 无 item 数据） | 完整食物表 |
| M1-13 | 战斗基础 | 攻击冷却 `f²`、无敌帧差值、击退 0.4/0.4（数值经 `rule`；玩家 `knockback`、实体 `knockback`）、暴击；**工具耐久**：引擎在可采集破坏方块/命中实体时扣栈 `data.damage`，达 `durability` 即碎（机制；数值来自 def） | 盾牌、横扫、附魔 |
| M1-14 | 实体框架 | `Goal` 基类 + 单一 `goals` 列表（标志互斥、优先级抢占、错峰评估）+ **VanillaPack goal 库约 20 种**（MeleeAttack / RangedAttack / Panic / Tempt / Wander / LookAtPlayer / Avoid / WaterAvoiding / RandomStroll / Fly / Swim / Teleport / Split / Swell / Ram / Climb…）；`CharacterBody3D` 碰撞；`McEntityDef.kind`（mob/item/xp_orb/projectile）与 `physics_kind`（character/flyer/ballistic/static）；`teleport`/`launch`；geo.json→ArrayMesh 直烘（全生物模型，bedrock-samples 须含 1.21.4 新增）；动画离线采样→`AnimationPlayer` | Brain、村民 AI、结构绑定生物 |
| M1-15 | 怪 M1 全套 + 刷怪（P-01） | **主世界全部自然生成敌对生物 14 种**（§7.1：僵尸族 4 / 骷髅族 3 / 苦力怕 / 蜘蛛 / 末影人 / 女巫 / 史莱姆 / 幻翼 / 嘎枝）：各自 goal（近战追击 / `launch` 射箭 / 引信爆炸〔口径 §7.4〕/ 跳扑 / 瞬移 / 药水 / 分裂 / 飞行俯冲）；24–128 环带刷怪、上限 70、白天燃烧天光 ≥12（V#43）——节拍与阈值全部经 `rule`；平原自然生成可见，其余群系敌对 M1 经 `spawn` 验证 | 结构绑定敌对（掠夺者 / 卫道士 / 洞穴蜘蛛 / 蠹虫 / 守卫者…）随结构 |
| M1-16 | 被动·中性·水生生物 M1 全套（P-01） | **28 种**（§7.1：农场族 6 / 蝙蝠 / 狼·狐 / 大型 5 / 丛林 2 / 马·驴 / 青蛙·蜜蜂 / 鱼族 4 / 鱿鱼·海豚·海龟·美西螈）：各自 goal（Panic / Tempt / Wander / 猎食 / 飞行 / 游泳 / 冲撞 / 缩壳）、掉落、着火熟肉；每种可 `spawn` 验证 | 繁殖 / 剪毛 / 下蛋 / 驯服 / 骑乘（M3–M4）；猫（村庄生成，M3，待 PO 确认） |
| M1-17 | HUD Java 桌面皮肤 | 准星/快捷栏/生命/饥饿/氧气条/经验/物品名/物品栏/工作台/熔炉/手持物与挥手（第一人称，§6.1）/暂停/设置页（GUI scale、分辨率、音量、可视距离、皮肤）/F3（§6）；中文名经 `TranslationServer`（zh_cn.json） | 箱子 UI（M4） |
| M1-18 | HUD Bedrock 触屏皮肤 | 同 §6 信息清单（含手持物/挥手、设置页）；触控布局与输入映射；固定安全边距（§6.2） | 自定义布局编辑 |
| M1-19 | 测试与质量门禁 | headless 数值比对脚本（§9.1）、GDScript 静态检查、API 面登记（T1）、零包无数值断言（T3）、最小试验包 W1 起（T4，P-11） | — |
> **S-02 五项无归属处置**：第一人称手持物/挥手 → M1-17/18（随皮肤，§6.1 组件 `held_item`）；粒子 → **M2**（破坏/暴击/火焰粒子；M1 以裂纹 overlay + 受伤闪红代替，连"不做"在此写明）；经验球 → M1-08；设置页 → M1-17/18（暂停菜单"设置"按钮有落点）；主菜单/世界选择（组件 `title`）→ M1-01 存档槽 UI（3 槽 + 导出，P-16）。S-11 箱子/面包口径见 M1-09；S-26 爆炸口径见 M1-15 与 §7.4。
### 2.3 里程碑范围速查
| 里程碑 | 新增范围 |
|---|---|
| M2 | 光照完整（定向不透明度、增量更新）、昼夜完整（日月/星空/着色）、流动水/源头/岩浆、完整刷怪规则与消失、核心音效、粒子（破坏/暴击/火焰，`GPUParticles3D`） |
| M3 | 多群系、洞穴、全部矿脉、树种、群系生物自然生成开放（§7.1 全表随群系可见）、繁殖 / 剪毛 / 下蛋、被动生成规则完整、结构绑定生物随结构（村民 / 掠夺者 / 洞穴蜘蛛 / 蠹虫 / 守卫者 / 骆驼 / 猫） |
| M4 | 装备/盔甲、箱子（方块 + 27/54 格 UI，容器机制已在 M1）、床/睡眠、剩余生存面（农耕、状态效果、附魔基础）、驯服与骑乘（狼 / 豹猫 / 马 / 驴）、村民治愈 |
| M5+ | 下界 → 末地 → 红石（PO 要求主世界后紧接着） |

## 3. 正典行为表（引用与索引）
> 三张表：`mc-canonical-behaviors-1-world.md`（表1）、`-2-survival.md`（表2）、`-3-entities.md`（表3）。置信沿用原表：高 = 已打开原页；中 = 仅搜索摘要。**本规格不改数**，与行为表不一致处只列入 §3.2。
### 3.1 系统索引
| 系统 | 行为表 § | 关键数值一句话 | 置信 | 写实现票前复核方式 |
|---|---|---|---|---|
| 玩家物理 | 表1 §1 | 碰撞箱 0.6×1.8（潜 1.5）；步速 4.317/s；跳 0.42；重力 −0.08×0.98；上台阶 0.6；触及 4.5/3.0 | 高/中混合 | Wiki Player + mcpk.wiki + 实测 |
| 挖掘 | 表1 §2 | 硬度 −1 不可破/0 瞬破；工具速度 1/2/4/6/8/9/12；`progress += speed/hardness/(canHarvest?30:100)`；瞬破 `speed≥30×hardness` | 高 | Wiki Breaking + minecraft-data `blocks.json` |
| 放置与更新 | 表1 §3 | 面贴合偏移 1 格；不可放进实体；replaceable 标签；附着方块延迟 1 刻掉落 | 高/中 | client.jar `tags/block/` + Wiki |
| 流体 | 表1 §4 | 水 7 格/5 tick；岩浆 3 格/30 tick（**低**）；源头 2 邻；氧气 15 s | 高/低 | Wiki Water/Lava/Fluid 原页 |
| 光照 | 表1 §5 | 0–15 双通道；天光垂直不衰减、横向 −1；火把 14；刷怪 `blockLight==0 && sky≤7` | 高 | Wiki Light |
| 昼夜 | 表1 §6 | 24000 tick；日落 12000–13000、夜 13000–23000、日出 23000–24000；夜间天光最低 4；约每 7.4 s −1 | ✅ 已复核（Daylight_cycle 刻表） | Wiki Daylight cycle |
| 掉落物实体 | 表1 §7 | 碰撞箱 0.25；拾取 10/40 tick；合并 0.75；消失 6000 tick | 高 | Wiki Item (entity) |
| 生命·饥饿·食物 | 表2 §1–3 | 20 HP；饥饿≥18 每 4 s 回 1、饱和加速 0.5 s；疲劳 ≥4 结算（疾跑 0.1/m、跳 0.05、挖 0.005、回血 +6）；进食 32 tick；苹果 4/2.4、面包 5/6、熟猪排 8/12.8——**数值全部是 VanillaPack `rule` 数据，非引擎常量** | 中/高 | Wiki Player/Healing/Hunger + minecraft-data `foods.json`（**1.21.4 jar 无 item/food 数据**，V#139；`assets/items/` 只是模型） |
| 物品栏与合成 | 表2 §4–5 | 27+9；堆叠 64/1/16；2×2 与 3×3；有序平移 + 水平镜像；无序 multiset；第一天 16 条配方 jar 核对（M1 全通 15 条：面包仅 headless、箱子 M4） | 中 | Wiki Inventory/Crafting + jar `recipe/` |
| 熔炉 | 表2 §6 | 烧炼 200 tick（`cook_ticks` 数据）；煤 1600；木板 300；木棍 100；烧炼中发光 13 | ✅ 已复核（V#48 + R12） | Wiki Smelting + minecraft-data + 实测 |
| 工具与盔甲 | 表2 §7 | 阶表木 59/石 131/铁 250/钻 1561/合金 2031/金 32；剑伤 4/5/6/4/7/8；剑攻速 1.6；甲点 7/11/12/15/20/20 | 阶表高/余中 | minecraft-data `items.json` + Wiki Sword/Armor |
| 掉落表 | 表2 §8 | 树苗 5%/木棍 2%/苹果 0.5%；燧石 10%；铜 2–5 | 中 | client.jar `loot_table/blocks/` |
| 实体清单（P-01 全套） | 表3 §1（仅 8 种）+ §7.1 | 约 42 种自然生成生物的属性（生命 / 攻击 / 移速 / 碰撞箱 / 掉落）以 minecraft-data `entities.json` + wiki 逐种核对为准；已核 8 种：僵尸 20 HP/伤 3；骷髅 20；苦力怕 20；蜘蛛 16；牛 10；猪 10；羊 8；鸡 4 | 已核 8 种中 / 余待核（R15） | minecraft-data `entities.json` + Wiki 各实体页 |
| Goal-selector | 表3 §2 | **单一 `goals` 列表**（Bedrock 口径，API §3.4）；优先级小者先；Control 标志互斥；索敌类不声明标志即可与移动并行（Java 的 goal/target 两选择器差异在此）；VanillaPack goal 库约 20 种覆盖 §7.1 全表 | 机制高/清单中 | bedrock-samples `behavior.*` + Yarn javadoc |
| 刷怪 | 表3 §3 | 24–128 格；上限 70/10/15/5；动物 400 tick；**群 4–4（plains：僵尸/骷髅/苦力怕/猪/牛）**；燃烧天光 **≥12**（≤11 为足够阴影）——表1 冲突已消 | ✅ 已复核（V#38/#39/#43） | Wiki Spawning/Spawn + jar `worldgen/biome/plains.json` |
| 战斗 | 表3 §4 | `T=20/attackSpeed`；`mult=0.2+((t+0.5)/T)²×0.8`；无敌 10 tick 差值；击退 0.4/0.4 | 公式高/余中 | Wiki Damage + 实测 |
| 模型与动画 | 表3 §5 | 人形部件 8/8/4/4 px；攻击 6 tick；受伤 5 tick；死亡 20 tick | 中 | bedrock-samples geo/animation JSON |
### 3.2 写实现票前必须复核的数值清单（20 组；**v0.1.1 按 V#n 重排**：已定 16 组直接以"✅/✏️"列的值为准（mc-canonical-verification 为权威），未定 4 组 R8/R16/R19/R20 + 各组残余项只剩 V§3 待核清单；"现状"列**不改**）
| # | 数值 | 现状 | 问题 | 复核方式 | 阻塞票 |
|---|---|---|---|---|---|
| R1 | 溺水伤害 | 表1 1.10 "每秒 1 点" vs 表1 4.7 "每秒 2 点" | ✏️ 已修正为 每秒 2 HP（B1 1.10 已统一，Water L630） | Wiki Water/Drowning 原页 | M1-06 |
| R2 | 岩浆伤害 | 表1 4.8 "0.5 s 4 点" vs 表2 §1 "0.5 s 5 HP" | ✏️ 已修正为 4 HP / 0.5 s（B2 §1 已改，Lava L81） | Wiki Lava 原页 | M2 |
| R3 | 亡灵白天燃烧天光 | 表1 6.5 "内部天光 ≥15" vs 表3 §3 "天光 12+" | ✅ 已复核（值：天光 ≥12，≤11 为足够阴影） | Wiki Zombie/Skeleton/Daylight | M1-15 |
| R4 | 刷怪亮度规则 | 表1 5.6 "方块光 0 且天空光 ≤7" vs 表3 §3 "天空光/32 概率压制" | ✅ 已复核（值：方块光 0 且天光 ≤7，再按 ≤rand(0..7) 抽签；"天光/32" 措辞废弃） | Wiki Spawning § Hostile | M1-15/M2 |
| R5 | 岩浆扩散 / 僵尸困难伤害 | 主世界 3 格/30 tick；困难 4（部分源 4.5） | ✅ 已复核（值：3 格/30 tick 高置信；僵尸困难 4.5 定稿） | Wiki Lava / Zombie | M2（M1 固定普通难度） |
| R6 | 玩家物理六项 | 眼高 1.62/1.27/0.4；潜行 0.3×；上台阶 0.6；触及 4.5/3.0；坠落 `floor(dist−3)`、≥23 格致死；游泳 ×0.8/刻 | ✏️ 已修正为 坠落 `ceil(dist−3)`、满血致死 23.5 格（Damage § Fall damage）；其余五项 ✅ 已复核 | Wiki Player/Damage/Water | M1-05/06/07 |
| R7 | 方块行为三项 | 采集等级（石/煤=木、铁/铜/青金石=石、金/红石/钻/绿宝石=铁、黑曜石=钻）；裂纹 10 阶；replaceable 清单 + 附着 1 刻 | ✅ 已复核（采集等级、replaceable 清单 jar 核对一致：tag 25 项不含花；裂纹 10 阶仍待核） | minecraft-data `blocks.json` + jar `tags/block/replaceable` + Wiki | M1-05 |
| R8 | 光照两项 | 定向不透明度（台阶/楼梯/雪层/耕地）；发光表非 15/14 档（熔炉烧炼中 13 等） | 中 | Wiki Opacity / Light | M1-04/M2 |
| R9 | 生存四项 | 饥饿伤害普通扣至 1 HP；窒息 1 HP/s；虚空 4 HP/s；死亡全掉、重生 20/20 饱和 5 | ✏️ 已修正为 窒息（溺水）2 HP/s（Water L630）；饥饿节奏 ✅ 已复核（普通停 1 HP/每 4 s）；虚空与死亡项仍待核 | Wiki Hunger/Damage/Death | M1-11 |
| R10 | 食物表 + 堆叠 16 | 苹果 4/2.4 … 金胡萝卜 6/14.4；雪球/蛋/画/标志堆叠 16 | ✅ 已复核（值：11 条食物饥饿/饱和全一致，饱和=饥饿×修饰×2；进食不增疲劳）；堆叠 16 仍待核（V§3） | minecraft-data `foods.json` + `stackSize` + wiki 镜像（jar 1.21.4 **无** food 组件，V#139） | M1-08/12 |
| R11 | 配方匹配 | 有序支持水平镜像 + 平移 | ✅ 已复核（值：16 条配方逐条 jar 一致；火把有序、打火石无序） | Wiki Crafting + jar `recipe/` | M1-09 |
| R12 | 熔炉燃料 + 经验 | 煤 1600/木板 300/木棍 100/煤炭块 16000/岩浆桶 20000；XP 0.1–1.0/件 | ✅ 已复核（值：燃料 5 项一致，熔炼 200 tick） | Wiki Smelting/Experience | M1-10 |
| R13 | 剑伤害/攻速 + 盔甲表 | 4/5/6/4/7/8；1.6；甲点 7/11/12/15/20/20，`max(pts/5, pts−dmg/(2+t/4))` 上限 80% | ✅ 已复核（值：剑伤/攻速/甲点/韧性/减伤公式全一致；另镐攻速 1.2、锹 1.0、锄 1.0/4.0 已修正入表3 §4） | minecraft-data `items.json` + Wiki Sword/Armor/Tiers（jar 1.21.4 **无** item/tool 组件，V#139；耐久见 V#29 含铜阶） | M1-13 / M4 |
| R14 | 掉落表概率 | 树苗 5%/木棍 2%/苹果 0.5%；燧石 10% | ✏️ 已修正为 时运 I 燧石 14.29%（1/7）（jar gravel.json chances [.1,.14285715,.25,1]）；树叶三项 ✅ 已复核 | client.jar `loot_table/blocks/` | M1-05 |
| R15 | 实体属性 + 击退/暴击（P-01 全套） | 表3 §1 仅 8 种的生命/伤害/移速/碰撞箱/掉落；击退 0.4/0.4、冲刺 +0.5、暴击 ×1.5 需充能 >0.9 | ✏️ 已修正为 骷髅箭伤 Java 2–4/3–4/4–5（原为 Bedrock 值）、僵尸困难 4.5、无敌帧补差不重置计时；8 种 ✅ 已复核（生物移速常量仍 ⚠️ 待核）；**§7.1 其余约 34 种 = 实现票前逐种复核（第二批）** | minecraft-data `entities.json` + Wiki 各实体页 + `loot_table/entities/` + Damage | M1-13/15/16 |
| R16 | **每种怪的 goal 清单与优先级**（P-01 全套，实现票前复核项） | 表3 §2 仅僵尸/骷髅/苦力怕 3 种（老版反编译） | 约 42 种逐种待补；先按族共用（僵尸族 / 骷髅族 / 农场族 / 鱼族），再补个体 goal | bedrock-samples `behavior.*`（版本须含 1.21.4 新增：沼骸 / 犰狳 / 嘎枝，W0 核）+ `client.txt` + Yarn javadoc | M1-14/15/16 |
| R17 | 刷怪细则 | 上限 70/10/15/5；24–128；动物 400 tick；群 1–4；新区块 10% 动物群、草地亮度 ≥9 | ✅ 已复核（值：上限/cap 公式/24–128/群 4–4/≥9 光照全一致；敌对光照措辞见 R4） | Wiki Spawning / Spawn | M1-15/M2/M3 |
| R18 | 实体几何 + 动画时长 | 人形 8/8/4/4；攻击 6/受伤 5/死亡 20 tick | ✏️ 已修正为 人形 6 个 ModelPart（左右臂/腿分开，几何数值不变）、蜘蛛胸 10×8×10 / 腹 10×10×10 / 腿 16×2×2（原 6×12×10/12×10×12 无依据）；动画时长仍待核 | bedrock-samples geo/animation JSON 实测 | M1-14 |
| R19 | 海平面/世界高度/矿脉 | 63；−64..320；矿脉 y 范围/大小/频率 | 中 | client.jar `worldgen/` + Wiki | M1-02/M3 |
| R20 | HUD 位置与面板尺寸 | 心行 y=高−39、经验条 y=高−32、面板 176×166/168/222、GUI scale 规则 | 中（尺寸已实测高） | Wiki Options/HUD + PO 正版截图并排 | M1-17/18 |

## 4. 现成方案采纳表
| 需求 | 结论 | 来源 | 备注 |
|---|---|---|---|
| 体素引擎 / 网格化 / 光照 | **自写**（纯 GDScript）；借算法 | 弃 Zylann godot_voxel（GDExtension 无 Web、模块需线程）借其 block/region 格式；Voxly-Core、fogleman/Craft 贪婪合并；Luanti `light.cpp`、ClassiCube `Lighting.c` | 无框架同时满足 Web 单线程 + 纯 GDScript + 4.7；只在光照相同时合并；禁每帧重建；Compatibility 无 VoxelGI → 烘顶点色 |
| 物理/射线/寻路/噪声/动画 | **用 Godot 原生**（P1）；**方块目标射线 = 自写 DDA（P1 显式例外，P-20）** | `CharacterBody3D`、`PhysicsDirectSpaceState3D`（实体射线 / 视线）、`AStarGrid2D`（2D）/`NavigationServer`、`FastNoiseLite`、`AnimationPlayer`；DDA 理由：Godot 射线打不到流体面与非满块精确面、headless 比对需确定性 | 方块目标 = DDA 4.5 球 与 原生射线 3.0 圆柱取近者；`AStarGrid2D` 规模上限待 SP-4 |
| HUD/背包/合成 UI | **用/改**：Wyvernbox 改 MC 皮肤；Inventory Example 作骨架备选 | 两者 MIT、纯 GDScript | 4.7.2 Web 可加载性 = SP-1；**W3 前加 1 天试改：基场景绑 `McInventory`（Wyvernbox 库存模型 ≠ McInventory，"可加载"≠"可改皮肤"，S-15）**，拖拽用 Control 原生 `_get_drag_data/_can_drop_data/_drop_data`（P1）；合成匹配自写并对照 VoxeLiberty；P-03 |
| 数据表 | **用** minecraft-data `pc/1.21.4`（3.3 MB）+ client.jar `data/` | PrismarineJS；Mojang | 离线预烘精简表；弃 mc-meta / minecraft-assets（重复且 >50 MB） |
| 贴图/模型/配方/战利品/标签 | **用** client.jar 1.21.4（27.0 MB）；**改**：自写 ~200 行 GDScript 模型解析器（blockstates→model→parent 链） | Mojang piston-data；借 structura-render 的 parent/UV 逻辑 | 已在本机 `E:\mc-assets\1.21.4`；离线预烘 `.tres` |
| 音效/中文语言 | **用** 资产索引 19 子集 | piston-meta `19.json` | 排除 music/records；核心 ~21.7 MB |
| 实体几何/动画 | **用** bedrock-samples geo/animation JSON → GDScript 直烘 ArrayMesh | Mojang/bedrock-samples | JsonEM 导出为校正备选；glTF 仅非原版物件 |
| AI | **借算法 + 用数据**：自写 `GoalSelector`（内部）；VanillaPack goal 库约 20 种覆盖 §7.1 全表；goal 优先级读 `behavior.*`（**每种怪的 goal 清单 = 实现票前复核项 R16**） | Bedrock AIGoalList 文档、mobs_redo、Yarn javadoc | Beehave 行为树与 MC goal 模型有差异，不作基座 |
| Godot MC 克隆项目 | **借**片段 | Zylann/voxelgame（character_controller/random_ticks/water）、genre-sandbox 模式集 | 只借纯 `.gd`；Godotcraft（C#）、2d-mining、GBIS 弃 |

## 5. 数据与资产管线
### 5.1 来源 → 导入器产出（离线脚本，产物进 Godot 工程）
| 来源 | 路径 / 片 | 导入器产出 | 用在 |
|---|---|---|---|
| client.jar 1.21.4（已在本机 `E:\mc-assets\1.21.4`） | `assets/minecraft/blockstates/`（1,097）· `models/{block,item}/`（2,213 + 1,076）· `items/`（1,385，**物品模型定义，不是 food/tool 组件**） | 方块状态→模型映射（`McBlockDef.variants`）；parent 链合并 + UV 的方块/物品模型 → `.tres`/ArrayMesh | M1-03/08/14 |
| 同上 | `textures/{block,item,gui,entity,environment,colormap}/` | 贴图图集（2.12 MB）；grass/foliage colormap；HUD 单文件 sprites（§6） | M1-03/17 |
| 同上 | `data/minecraft/recipe/`（1,370）· `loot_table/{blocks,entities,chests}/` | 配方表（shaped/shapeless/smelting；1.21.2+ 原料为 `"#tag"` 字符串）；方块/实体掉落表 | M1-05/09/10/15/16 |
| 同上 | `data/minecraft/tags/{block,item,entity_type}/` · `worldgen/` | `replaceable` `mineable/*` `logs` `planks` 等标签；群系/矿脉 configured_feature 原文（R19 复核源） | M1-05/09；M1-02/M3 |
| minecraft-data 3.117.0 | `data/pc/1.21.4/{blocks,items,recipes,foods,entities,blockCollisionShapes,…}.json`（3.3 MB） | 硬度/工具/采集等级/堆叠/食物/实体属性/碰撞形状 精简表——**食物 / 工具速度·耐久 / 燃料 / 硬度 / 移速 / 攻击力的唯一结构化来源**（jar 1.21.4 无 `data/minecraft/{item,block,fuel}`，V#139）；缺项以 wiki 镜像 + V§3 待核清单补 | M1-05/08/12/14 |
| 资产索引 19 | `minecraft/lang/zh_cn.json`（573 KB）；`en_us.json` 在 jar 内 | 方块/物品中文名 → Godot `.translation`，键 `block.minecraft.<id>` / `item.minecraft.<id>`，经 `TranslationServer` 读取（P1） | M1-17/18 |
| bedrock-samples（sparse checkout） | `resource_pack/{models/entity,animations,animation_controllers,entity}`；`behavior_pack/entities` | 实体几何→ArrayMesh；动画→AnimationPlayer 轨道；goal 优先级表 | M1-14/15/16 |
| 资产索引 19 | `minecraft/sounds/{block,step,dig,ui,liquid,item,entity}/**.ogg` + `sounds.json` | 音效事件表 | M2 |
### 5.2 资产清单与体积（1.21.4 实测，高置信）
| 片 | 体积 | 里程碑 |
|---|---|---|
| client.jar | 27.0 MB（解压只取 ≈6.6 MB） | M1 |
| minecraft-data 12 文件 + zh_cn.json | 3.3 MB + 573 KB | M1 |
| bedrock-samples 子集 | 估 5–15 MB（SP-2 量测） | M1 |
| 核心音效（1,953 对象） | 21.7 MB | M2 |
| 扩展音效 mob/ambient | 36.9 MB | M3 |
| **Web 首载体积预算（S-13 ①）** | pck ≈ 6.6（jar 取用）+ 3.3（minecraft-data）+ 0.6（zh_cn）+ 5–15（bedrock-samples）≈ **16–26 MB**；M2 再 + 21.7 MB 音效；wasm 体积以 4.7.2 导出实测为准；wasm32 堆上限 2 GB（F10c ④） | 首载 ≤ 60 s（iPad Wi-Fi）进 §9.3 |
| **不拉** | music 214 MB · records 28 MB · mc-meta · minecraft-assets | — |
### 5.3 许可证备注
- 项目**自用不发布**（L2-4）：Mojang 资产不再分发、不随 Web 导出公开托管；bedrock-samples 为仓库自定义 License Agreement，**拉取前读原文**（低置信）；minecraft-data MIT；所用插件保留 LICENSE。
- 数据版本**锁 1.21.4**（P-05），解析器只写这一版；升级版本 = 新解析器票 + §9.1 全部比对重跑。**1.21.4 无 `data/minecraft/{item,block,fuel}`（1.21.5 才数据化，V#139）**：食物 / 工具速度·耐久 / 燃料 / 硬度 / 移速 / 攻击力全靠 minecraft-data + wiki 补数，jar 只给配方 / 掉落 / 标签 / 世界生成；改锁 ≥ 1.21.5 可全走 jar 数据但需重写解析器（PO 定）。导出预设显式勾"文本资源转二进制"（F10b 默认开，写进规格）。

## 6. HUD 设计规格
> 两套皮肤**只差布局与输入，不差信息**（L2-1）。尺寸单位 = GUI 像素（GUI scale 1）。**本机 1.21.4 jar 实测（高置信）**：`gui/sprites.png` 图集已不存在，HUD 拆为单文件 `textures/gui/sprites/hud/**`，容器界面在 `textures/gui/container/*.png`（贴图文件均为 256×256 画布，面板尺寸由代码绘制，标中置信）。
### 6.1 元素清单与尺寸参照
| 元素 | Java 桌面皮肤 | Bedrock 触屏皮肤 | 原版锚点 + 偏移 + 尺寸 + 贴图（GUI px；组件 id 与 API §3.8 对齐） | 置信 |
|---|---|---|---|---|
| 准星 `crosshair` | 中心十字 `crosshair.png` | 默认无准星；可选"十字准星"模式 | 锚点屏幕中心；15×15 居中 | 尺寸高 / B 布局中 |
| 快捷栏 `hotbar` + 物品名 `item_name` | 底部居中 9 槽；1–9 键 / 滚轮切换；物品名在栏上方淡出 | 底部居中 9 槽；点按切换 | `hotbar.png` 182×22；选中框 `hotbar_selection.png` 24×23；槽 20×20；底边贴屏底；物品名锚点栏顶居中上 2 px | 高（尺寸） |
| 生命 `health` | 快捷栏上左半 10 心（半心） | 同 | `heart/*.png` 9×9；行 y = 高−39；左起 x = 宽/2−91 | 尺寸高 / 位置中 |
| 饥饿 `hunger` | 快捷栏上右半 10 腿（从右向左） | 同 | `food_*.png` 9×9；右止 x = 宽/2+91 | 尺寸高 / 位置中 |
| 氧气 `air`（M1 水下）/ 盔甲 `armor` / 效果 / 副手 | 生命上方叠行：氧气 M1（气泡 = ceil(air/30)）；盔甲 / 效果 / 副手 M4 | 同 | `air*.png` 9×9、`armor_*.png` 9×9；`hotbar_offhand_*.png` 29×24 | 尺寸高 |
| 经验条 `xp` | 快捷栏与生命行之间；等级数字居中 | 同 | `experience_bar_*.png` 182×5；y = 高−32 | 尺寸高 / 位置中 |
| 物品栏 `inventory` E | 2×2 合成 + 4 盔甲槽 + 27 格 + 9 格 | 全屏背包（同一信息） | `container/inventory.png`；面板 176×166 居中 | 贴图高 / 面板中 |
| 工作台 `crafting` | 3×3 + 结果 + 27+9 | 全屏 | `container/crafting_table.png`；面板 176×166 | 贴图高 / 面板中 |
| 熔炉 `furnace` | 输入 / 燃料 / 输出 + 火焰 + 箭头 | 全屏 | `container/furnace.png`；面板 176×166 | 贴图高 / 面板中 |
| 箱子 `chest`（M4） | 27 格 / 54 格 | 全屏 | `container/generic_54.png`；面板 176×168 单 / 176×222 双 | 贴图高 / 面板中 |
| 暂停 `pause` ESC / 主菜单·世界选择 `title` | 暂停：半透明遮罩 + 按钮（回到游戏 / 设置 / 保存退出）；title：标题 + 单人游戏 → 存档槽 3 + 导出（P-16） | 暂停按钮 + 菜单 | 遮罩全屏；按钮 200×20 居中、行距 24；`gui/title/**` 按钮几何同暂停 | 中 |
| 调试 `debug` F3 | 左上文本：坐标 / 朝向 / 光照 / FPS / 区块 | 无（开发者开关） | 文本行高 9 | 中 |
| 手持物 `held_item` / 挥手 | 右下第一人称模型 | 同 | 非 GUI 画布：3D 层右下，随 `attack` 播放挥手 | 中 |
> **通用几何（S-14，中置信——以 PO 正版截图校正后升高高置信）**：容器槽距 18 px（图标 16×16 槽内偏移 1,1）；心 / 腿行距 8 px（半心叠半图、底图 `*_container`）；字体 `font/default.png` 8 px 位图字 + 右下 1 px 阴影（`#3F3F3F`）；物品名显示 ≈2 s 后 ≈0.5 s 淡出；面板标题居中于面板顶下 6 px；提示框 `tooltip` 深紫底 `#100010` + 边框 `#5000FF`/`#28007F`，跟随指针偏移 (12,−12)；Bedrock：按钮最小触控 48 px、快捷栏槽放大按 DPI 默认档（GUI scale 滑块 1–4）。**组件 id 共 18 个**（API §3.8）：`hotbar health hunger xp air armor crosshair item_name held_item inventory crafting furnace chest tooltip pause debug title death`。
### 6.2 布局与缩放规则
| 规则 | 口径 | 置信 |
|---|---|---|
| GUI scale（Java） | 自动 = 最大整数 s 使 宽/s ≥ 320 且 高/s ≥ 240（最小 1）；可手选 1–4；HUD 以 320×240 虚拟画布布局 | 中（Wiki Options 复核） |
| GUI scale（Bedrock） | 设置内滑块；触屏按 DPI 取默认 | 中（PO iPad 对照） |
| Godot 落地（R-03 / P-04） | **根 `stretch/mode=canvas_items` + `stretch/scale_mode=integer` + `aspect=keep`**（3D 全分辨率、2D 整数倍；`Window.min_size` = 基准尺寸防裁切）；HUD 放引擎持有的独立 `SubViewport`（尺寸 = 320×240·s 画布，nearest 放大 s 倍）或皮肤根 Control 整数缩放（SP-6 二选一）。**弃 `stretch/mode=viewport`**：它把根 Viewport 固定为基准尺寸先渲染再整体缩放，3D 世界随之按 GUI 分辨率渲染（iPad 2048×1536、s=6 → 341×256，F3c）；`aspect=integer` 是 4.3 前旧键名（F3d） | 中（F3c/3d 高；方案待 SP-6 iPad 实机） |
| 贴图过滤 | 最近邻；贴图 1:1 到 GUI px | 高 |
| 安全区（S-24） | Bedrock 皮肤留**固定安全边距（设计常量）**：上 24 / 下 48 / 左右 24 GUI px，Java 不留。Web 不实现 `get_display_safe_area()`、默认 shell 无 `viewport-fit=cover` ⇒ 窗口矩形 ≈ 安全区，**不做运行时测量**（F3b）；若改自定义 shell 加 `viewport-fit=cover`，须经 CSS `env(safe-area-inset-*)` 回传 | 高（拍板 ① + F3b；边距数值中置信） |
### 6.3 两套皮肤差异点（仅布局与输入；输入层抽象 = `McInput` 动作表（API §3.9），皮肤只决定触发方式；分辨率方案 SP-6 两套皮肤各验一次）
| 维度 | Java 桌面 | Bedrock 触屏 |
|---|---|---|
| 移动 / 视角 | WASD + 鼠标指针锁定 | 左侧方向键（D-pad）、右侧拖动转视角 |
| 挖掘 / 放置 / 使用 | 左键长按 / 右键 | 长按挖掘 / 点按放置使用（模式可切） |
| 跳跃 / 潜行 / 疾跑 | 空格 / Shift / Ctrl 或双击 W | 右侧跳跃钮 / 潜行钮 / 双击前推 |
| 物品栏 / 暂停 / 丢弃 | E / ESC / Q | 快捷栏右侧物品栏钮 / 暂停钮 / 拖出快捷栏 |
| 菜单操作 | 鼠标点击拖拽 | 点按 / 长按拖拽 |

## 7. 实体与 AI
### 7.1 主世界生物清单——M1 全套（P-01 已拍板：全部自然生成生物约 42 种；属性以 minecraft-data `entities.json` + wiki 逐种核对为准，R15；已核 8 种伤害含 0.5 ⇒ `health: float`）
| 类 | 生物 | 属性摘要（生命·攻击，R15） | 所需 AI goal（M1；〔〕= 后置 M3/M4；★ = 平原自然生成可见） | 模型来源（bedrock-samples `models/entity/*.geo.json` + animations） |
|---|---|---|---|---|
| 敌对·僵尸族 | ★僵尸 / 僵尸村民（僵尸的 5%）/ 尸壳（沙漠）/ 溺尸（水体，M2 后） | 20 HP，伤 3（困难 4.5） | MeleeAttack + Wander + LookAtPlayer + 阳光燃烧（引擎，天光 ≥12）；尸壳免疫燃烧；溺尸游泳；〔僵尸村民治愈 M4〕 | `zombie` / `zombie_villager` / `husk` / `drowned` |
| 敌对·骷髅族 | ★骷髅 / 流浪者（雪原）/ 沼骸（沼泽，1.21 新增） | 20 HP；箭 3–4（Java 普通，V#34）；流浪者迟缓箭、沼骸中毒箭〔状态效果 M4，M1 仅箭伤〕 | RangedAttack（`launch` 箭，`kind=projectile, physics_kind=ballistic`）+ 距离保持 + LookAtPlayer + 阳光燃烧 | `skeleton` / `stray` / `bogged` |
| 敌对·其他 | ★苦力怕 / ★蜘蛛 / ★末影人 | 20 / 16 / 40 HP；爆炸威力 3 / 伤 2 / 伤 7（中） | 苦力怕：Swell（引信 1.5 s，口径 §7.4）+ Wander；蜘蛛：LeapAtTarget + 亮度 ≤11 敌对 + 〔爬墙 M3〕；末影人：中立、被直视激怒、Teleport + 〔搬方块 M3〕 | `creeper` / `spider` / `enderman` |
| 敌对·其他 | 女巫 / 史莱姆 / 幻翼 / 嘎枝 Creaking（苍白花园，1.21.4 新增） | 26 / 大 16·中 4·小 1 / 20 / 20 HP；药水 / 大 4·中 2·小 0 / 伤 6 / 伤 1 | 女巫：RangedAttack 药水（M1 = 伤害药水投射物，〔状态效果 M4〕）；史莱姆：Jump + 随机跳 + 死亡分裂 + Float；幻翼：失眠 3 天触发、飞行（`physics_kind=flyer`）+ 俯冲；嘎枝：夜间瞬移近身 + 近战（〔心脏绑定随苍白花园 M3〕，M1 作普通敌对） | `witch` / `slime` / `phantom` / `creaking` |
| 被动·农场族 | ★牛 / 蘑菇牛（蘑菇岛）/ ★猪 / ★羊 / ★鸡 / ★兔 | 10 / 10 / 10 / 8 / 4 / 3 HP | 共用：Panic + Tempt（小麦 / 胡萝卜 / 种子）+ Wander + LookAtPlayer；兔子：受惊跳开；〔繁殖 M3、鸡下蛋 M3、羊剪毛 M3、蘑菇牛剪蘑菇 M3〕 | `cow` / `mooshroom` / `pig` / `sheep` / `chicken` / `rabbit` |
| 环境 | 蝙蝠 | 6 HP | 飞行游走（`physics_kind=flyer`）；〔洞穴倒挂 M3 洞穴〕 | `bat` |
| 中立·犬科 | 狼 / 狐狸 | 8 / 10 HP；伤 4 / 2 | 狼：Tempt（骨头）+ 群体 MeleeAttack（被击）+ 〔驯服 FollowOwner / 坐下 M4〕；狐狸：昼伏夜出 + 猎食鸡兔鱼 + 躲玩家 + 〔信任 M4〕 | `wolf` / `fox` |
| 中立·大型 | 羊驼 / 北极熊 / 山羊 / 熊猫 / 犰狳 | 15·30 / 30 / 10 / 20 / 6 HP | 羊驼：Wander + 对狼吐唾沫 + 〔载货 M4〕；北极熊：Wander + 幼崽在场 MeleeAttack；山羊：Wander + 冲撞 ram；熊猫：Wander + 竹子 Tempt + 翻滚；犰狳：Wander + 受惊缩壳 | `llama` / `polar_bear` / `goat` / `panda` / `armadillo` |
| 被动·丛林 | 豹猫 / 鹦鹉 | 10 / 6 HP | 豹猫：Wander + 躲玩家 + 〔信任 M4〕；鹦鹉：飞行 + 〔栖肩 M4〕+ 〔模仿声音 M2 音效〕 | `ocelot` / `parrot` |
| 被动·可骑乘 | ★马 / ★驴 | 15–30 / 15–30 HP | Wander + Tempt（金苹果 / 糖）+ 〔驯服与骑乘 M4〕 | `horse` / `donkey` |
| 被动·小型 | 青蛙 / ★蜜蜂 | 10 / 10 HP | 青蛙：Jump + Tempt（黏液球）+ 〔捕食史莱姆 M3〕；蜜蜂：飞行 + 采蜜 + 蛰击后死亡 + 〔蜂巢结构 M3〕 | `frog` / `bee` |
| 水生·鱼族 | 鳕鱼 / 鲑鱼 / 河豚 / 热带鱼 | 3 / 3 / 10 / 3 HP（河豚伤 3） | 共用：Swim + 躲玩家；河豚：Puff | `cod` / `salmon` / `pufferfish` / `tropical_fish` |
| 水生·其他 | 鱿鱼 / 海豚 / 海龟 / 美西螈 | 10 / 10 / 30 / 14 HP | 鱿鱼：Swim + 喷墨逃逸；海豚：Swim + 跃出水面 + 〔船引导 M4〕；海龟：Swim + 沙滩〔下蛋 M3〕；美西螈：Swim + 猎食鱼 + 〔繁花洞穴 M3〕 | `squid` / `dolphin` / `turtle` / `axolotl` |
| 非生物 | 掉落物 `kind=item`、经验球 `kind=xp_orb`、箭 / 药水 `kind=projectile`、TNT、落沙、船、矿车 | — | M1 做掉落物 + 经验球 + 箭 / 药水；TNT / 落沙 / 船 / 矿车 M3 | （无模型或 `item` 贴图） |
> **P-01 口径**：每种生物 M1 交付 = `McEntityDef`（属性来自 minecraft-data）+ goal 组合 + 模型 / 动画直烘 + 掉落表 + 可经 `McEntities.spawn` 验证并过 §9.1 逐种比对；**M1 世界为单一平原群系**，★ 标记者自然生成可见，其余随 M3 群系 / 洞穴开放。**后置**：结构绑定生物（村民 / 掠夺者 / 卫道士 / 唤魔者 / 恼鬼 / 守卫者 / 潜影贝 / 洞穴蜘蛛 / 蠹虫 / 骆驼 / 猫〔原版仅村庄 / 女巫小屋生成，与 PO 清单冲突 → 默认 M3，待确认〕）、事件类（流浪商人 + 行商羊驼）、召唤类（雪傀儡 / 铁傀儡 / 凋灵）、下界 / 末地全套（M5+）。**每种怪的 goal 清单与优先级 = 实现票前复核项（R16）**；bedrock-samples 版本须含 1.21.4 新增（沼骸 / 犰狳 / 嘎枝），W0 核。
### 7.2 goal-selector 架构要点（表3 §2；机制高置信）
| 要点 | 规格 |
|---|---|
| 单列表（S-08） | 公开面 = 单一 `goals = [{goal, priority}]`（Bedrock 口径，API §3.4）；Java 的 `goalSelector`/`targetSelector` 两选择器差异只在：索敌类 goal **不声明控制标志**即可与移动 goal 并行；`GoalSelector` 本身是内部类，第三层只见 `McGoal` |
| `Goal` 基类 | `can_start() / can_continue() / start() / stop() / tick()` + `controls ⊆ {MOVE, LOOK, JUMP, TARGET}` |
| 优先级 | 整数小者先；仅用于抢占：运行中 goal 只被**优先级更小且标志冲突**的 goal 替换；同优先级不互替 |
| 评估节拍 | 错峰计数器，非每刻全量评估；运行中 goal 每刻 `tick()` |
| 寻路 / 索敌 | Godot `AStarGrid2D`（2D）/ `NavigationServer`（P1）；索敌球形 + 视线 raycast（`follow_range`），每 10 tick 更新 |
| 数据来源 | 每怪 goal 列表与优先级读 bedrock-samples `behavior.*`；与 1.21 Java 差异按 R16 复核 |
### 7.3 刷怪规则（原版 / M1 简化）
| 规则 | 原版（表3 §3，中置信） | M1 简化 |
|---|---|---|
| 光照 | 敌对：方块光 0 且天光 ≤7，再按 ≤rand(0..7) 抽签（V#39） | 同（阈值经 `rule`；`skyEffective` = 已乘昼夜系数的有效天光） |
| 距离 | 24–128 格环带；>128 不尝试 | 同（环带经 `rule`） |
| 上限 | 敌对 70、被动 10、环境 15、水生 5（cap×区块数/289） | 敌对 70；被动固定数量（上限经 `rule`） |
| 频率 / 群体（S-08） | 每刻每区块每类别 1 点，动物 400 tick；**群 4–4（plains：僵尸/骷髅/苦力怕/猪/牛，V#38）**、末影人 1–4，同群 ≤5 格 | **同原版节拍**（每刻每区块每类别 1 点），群按 def 群体大小；节拍与群体大小经 `rule`（儿童化包可减为 1–2） |
| 消失（S-08） | >128 即删；32–128 格无玩家 30 s 后每刻 1/800（V#43） | 同原版（引擎机制、概率经 `rule`）——v0.1 "仅 >128 即删" 已废弃，S/A 同口径 |
| 燃烧（S-08） | 僵尸 / 骷髅天光 **≥12** 且太阳高度 ≥15°（V#43）；水 / 头盔免疫 | `skyEffective >= 12 && 头顶透光`（API §3.4 同口径，阈值经 `rule`） |
### 7.4 模型与动画管线（§4 采纳：直烘为主）
| 步 | 内容 | 来源 |
|---|---|---|
| 1 几何 | `geo.json` → 每 bone 一个 `Node3D` + 每 cube 8 顶点 ArrayMesh，UV `[u,v,size]` | bedrock-samples |
| 2 贴图 | Java `textures/entity/**`（561 文件 / 422 KB） | client.jar |
| 3 动画 | `*.animation.json` 关键帧 + Molang **离线采样**为 `AnimationPlayer` 轨道；行走 swing 由速度驱动（运行时参数化） | bedrock-samples |
| 4 控制器 / 差异 | `animation_controllers.json` 状态→动画；Bedrock 与 Java 模型 / 动画少量差异 → JsonEM 导出校正（备） | bedrock-samples；R18 |
战斗（M1-13）：`T=20/attackSpeed`、`mult=0.2+((t+0.5)/T)²×0.8`、无敌帧 10 tick 取差值、击退 `dir×0.4 + up×0.4`（`McPlayer.knockback` / `McEntity.knockback`；`damage()` 的 `source.attacker` 非空时引擎自动施加）、下落中充能 >0.9 暴击 ×1.5（表3 §4，R15 复核；以上数值全经 `rule`）。爆炸（M1-15，S-26 口径，中置信·第二批复核）：威力 3（`rule`）→ 破坏半径 = 2×威力 = 6 格，每格射线衰减 0.3+0.3·rand，再减 `(blast_resistance+0.3)×0.3`，剩余 >0 即破坏；被破坏方块经 `edit(pos, AIR, &"explosion")` 入队（事件 cause = explosion），掉落概率归 `block_drops` 钩子按 cause 决定（原版 ≈ 1/半径）；实体伤害 `(f²+f)/2×7×6+1`（f = 1−d/6，近身 ≈43）+ 击退沿爆心方向。

## 8. 世界与物理
### 8.1 无限世界流式（拍板 ② / ②-1 / ②-4）
| 项 | 规格 |
|---|---|
| 拓扑 | 真·无限平面，区块坐标无界；环面绕回为后续可开关项；`WorldTopology`（内部类，S-09）是**唯一**坐标换算点，公开面只经 `McWorld.chunk_of` |
| 精度 | 渲染用区块局部坐标（相机浮动原点）；Web 无 reverse-Z、远裁剪 ≤256 → 可视距离 iPad 6–8 区块半径（≈96–128 格 + 雾）、桌面 10–12 |
| 加载 / 卸载 | 按玩家位置惰性生成 / 卸载；生成 / 网格化 / 光照按帧预算切片（Web 单线程硬边界，事实核查 1） |
| 存档（S-06） | 区块 + 实体 + 玩家写 `user://`（IDBFS 易失、异步落盘，事实核查 2）→ `McSave.save()` 返回 Signal（`await`，与 `start_world` 同形；Web 写后 `force_fs_sync` 无完成回调，F1b，引擎墙钟等 ≥1 s 再发 `saved`）+ 导出存档兜底（拍板 ⑧）；自动存档：间隔 `rule("autosave_interval_ticks")`（默认 6000）+ 区块卸载时 + `end_world` 时 |
| 世界高度 | 默认原版 −64..320（384，R19 复核），区段 16×16×16 惰性分配；退路见 SP-5 / P-02 |
| 手工区域 / 区域层 | M3 后（拍板 ②-3） |
### 8.2 地形生成——"近似"的合格标准
> 1.21 真实生成器（多阶段密度函数 + 多噪声）不复刻——与 L2-Q3"正典优先：有数据表就导入"的张力登记为 P-14。第一版合格 = **可量指标（S-19）**：① 高度分位 P5/P50/P95 落在 plains 样本带（jar `worldgen/biome/plains.json` 参数推算 + 1 个参考种子实测 ±5 格）；② 水面占比、树密度（plains vegetation 特征推算）、煤矿 y 直方图对 jar configured_feature；③ **同 seed 两次生成逐字节相同 + 边界树完整**（R-09，headless）；"玩家肉眼可识别为原版"只作 PO 手玩补充，不作合格线。范围以 client.jar `worldgen/` 原文为复核源（R19）。
| 要素 | 合格标准（第一版） | 可识别性 | 数值范围（中置信，R19） | M |
|---|---|---|---|---|
| 地形 | 高度图多倍频噪声，起伏 / 山丘 / 谷地；P50 ≈ 海平面 +2、P95 ≤ 海平面 +12 | 不像"平地 / 尖刺" | 海平面 63；平原起伏 ≈ ±6 格（v0.1 "±30" 偏高，R19 复核） | M1 |
| 群系 | M1 单一群系（平原 + 橡树）；M3 温度 / 湿度双噪声选群系，颜色随 colormap | 群系边界过渡可辨 | 群系数以 jar `worldgen/biome/` 计 | M1/M3 |
| 树 | M1 橡树（**跨界契约**：按 (seed, 规则 id) 在 ±1 区块邻域确定性计算，只写本区块，禁止写邻区块——R-09）；M3 全树种按群系 | 树冠 / 树干比例正确；区块边界树冠不截断 | 橡树高 4–7 | M1/M3 |
| 洞穴 | M3：奶酪 + 面条洞穴近似（3D 噪声阈值 + 蠕虫） | 地下有连续可走空间 | y −64..320 | M3 |
| 矿脉 | M1 煤矿；M3 全矿脉按 configured_feature 的 y 范围 / 大小 / 频率 | 深度分布感正确 | 煤高处多、铁有峰、钻深处（以 jar 为准） | M1/M3 |
| 水面 | 海平面静水（M1）；河流 / 湖泊（M3） | 有海 / 湖 | 63 | M1/M3 |
| 基岩 | 底部 1–4 层渐变 | 不可破坏 | −64 | M1 |
### 8.3 方块行为（表1 §2–§6）
| 项 | 规格 | M |
|---|---|---|
| 硬度 / 挖掘 | 表驱动（minecraft-data `blocks.json`）；tick 步进 progress；换目标清零；裂纹 10 阶 overlay；先判瞬破阈值 | M1 |
| 放置 | 方块目标 = `McWorld.raycast(4.5)`（DDA，球）与 `McEntities.raycast(3.0)`（原生，圆柱）取近者 → 命中面 → 命中格 / 放置格；校验链：触距→可替换 / 空→不与实体 AABB 重叠→支撑→邻居更新入队 | M1 |
| 邻居更新 / 计划刻 | 队列延迟到下一 tick；附着方块 1 刻后掉落；不做 NC / 红石语义；随机刻 M3（树苗 / 作物） | M1/M3 |
| 流体 | M1 静态水；M2 `level 0..8` + 队列（先下流、再权重选向、再源头生成）；岩浆伤害 / 发光 / 遇水转换。**`level` 口径（S-22）**：本引擎 `level` = 流体模拟等级（8 = 源，0–7 流动），不是原版 blockstate `level`(0–15，源 = 0)，预烘时转换并注明 | M1/M2 |
| 光照（S-23） | 双通道 `PackedByteArray`；天光直灌 + 横向 −1；火把 BFS；`skyEffective = floor(skyGeom × 时间系数)`（几何值与时间系数分离存）；不用 `Light3D` 做 gameplay 光。`light_opacity` 每定一个值：M1 水 = 1（V#48，须写进 def）；M2 做定向不透明度（台阶 / 楼梯 / 树叶）前**必须**改成按状态 | M1/M2 |
| 昼夜 | `worldTime` 每 tick +1；`timeOfDay = worldTime % 24000`；三段天光系数（1.0 → 4/15 → 回升）；日月角度绕东西轴；调试命令可快进 | M1/M2 |

## 9. 验收
### 9.1 数值比对清单（机械，headless）
| 系统 | 比对项 | 来源 | 判据 |
|---|---|---|---|
| 物理 | 步速 4.317、跳高 1.25、坠落伤害 `ceil(dist−3)`（23 格剩 1 HP / 23.5 格致死，V#15）、上台阶 0.6、触及 4.5 球 / 3.0 圆柱 | 表1 §1 | ±1% |
| 挖掘 | 徒手泥土 15 tick、钻镐石头 6 tick、钻镐黑曜石 188 tick；`speed≥30×hardness` 瞬破 | 表1 2.4 | 逐 tick 相等 |
| 生存与食物 | 回血 4 s / 0.5 s、疲劳结算顺序、饥饿 0 扣至 1、重生 20/20/5；进食 32 tick 与各食物 hunger / saturation——**全部断言 VanillaPack `rule` 表的值，T3 另断言零包下这些值为结构缺省（非原版数）** | 表2 §1–3 + minecraft-data `foods` | 逐 tick 相等 |
| 合成与熔炉 | 15 条第一天配方全通（面包仅匹配）；镜像 / 平移 / 无序用例；200 tick/件（`cook_ticks`）、煤 8 件、木板 1.5 件；容器方块 `get_container` round-trip | 表2 §5–6 + jar | 全过 / 相等 |
| 战斗 | 冷却 T、`mult` 曲线、无敌帧差值、暴击；击退 0.4/0.4；工具耐久 59 次后碎（木镐，V#29） | 表3 §4 + §7.4 | 相等 |
| 掉落 | 树叶 / 砂砾 / 矿石掉落概率 | 表2 §8 + jar | 分布检验（10⁴ 次，±2%） |
| 光照 / 昼夜 | 火把 14 BFS、天光 15 直灌、夜间最低 4、24000 循环、日落 12000–13000（V#49）、≈7.4 s/级（V#50） | 表1 §5–6 | 相等 |
| 实体 / 刷怪（P-01 全套） | §7.1 全部约 42 种逐种：生命 / 攻击（含 0.5）/ 移速 / 碰撞箱 / `spawn` 后 goal 运行与掉落；骷髅箭 3–4；上限 70、环带 24–128、燃烧天光 ≥12、群 4–4 | minecraft-data `entities.json` + 表3 §1/§3 + V#34/#38/#43 | 相等 |
| 水 / 掉落物 / 方块 / AI / 存档（S-20） | 溺气 300 tick → 2 HP/s（V#47）；拾取延迟 10/40、合并 0.75、消失 6000（V§3 待核，先按值）；放置校验链全分支 + 附着 1 刻掉落；goal 抢占（优先级更小且标志冲突才替换，同优先级不替）；存档 round-trip：写→读→逐区块逐实体逐玩家字段相等 | 表1 §3/§4/§7 + 表3 §2 + API §3.7 | 逐 tick 相等 / 相等 |
### 9.2 并排手玩比对脚本（PO，L2-5；正版 MC 与本版本各做一次，记录表同列）
| # | 动作 | 记录 |
|---|---|---|
| A1 | 出生→徒手砍橡树 1 棵→木板→工作台→木镐 | 砍树秒数、掉落数 |
| A2 | 挖石 10 块→石镐 / 石剑 / 熔炉 | 秒数 |
| A3 | 放熔炉→木板烧原木→木炭→火把 | 烧炼 10 s/件 |
| A4 | 杀猪 / 牛→烤肉→吃 | 进食 1.61 s、饥饿 / 饱和变化 |
| A5 | 夜晚：僵尸 / 骷髅 / 苦力怕各遭遇 1 只→击杀 / 被击杀 | 伤害数字、击退手感、引信 1.5 s |
| A6 | 跳 4 格 / 23 格 / 24 格高；水中憋气 | 坠落伤害（23 格剩 1 HP、23.5 格致死，V#15）、气泡 10（`air` 300 tick） |
| A7 | HUD：两皮肤各走一遍 §6.1 元素；iPad Safari 像素级放大截图 | 位置 / 尺寸截图并排；HUD 像素无插值模糊、3D 分辨率全幅（SP-6 判据） |
| A8 | 走出 / 走回区块；保存退出重进 | 加载无闪、存档一致 |
### 9.3 机械验收（质量门禁）
| 门 | 内容 |
|---|---|
| headless 测试 | Godot `--headless` 跑 GUT 9.7.1（godot_4_7 分支；对照表最高列 4.7.1、4.7.2 未显式列出——**装后跑通为准，不过则 gdUnit4 v6.2.x**，F9a/9b）；§9.1 全表 + API T1–T7 |
| 静态检查 | GDScript lint（gdtoolkit）；热循环类型化 |
| 规范质量门禁 | 第三层目录禁止引用第二层内部路径；API 面清单变更需登记（T1 按登记表复算 N/M/D）；零包无数值断言（T3）；模块头注释契约 |
| 性能质量门禁 | Web 导出 iPad 6 区块半径：网格化 / 光照每帧 ≤4 ms 分片 + 区块生成→可见 ≤ 6 帧（SP-1 判据）；首载体积 ≤ 26 MB、首载 ≤ 60 s（§5.2） |

## 10. 里程碑
### 10.1 M1 第一天生存循环（周粒度，每条可验收；**P-01 全套生物使 M1 由 6 周拉长为 11 周（W1–W11）+ W0**）
| 周 | 子目标 | 验收 |
|---|---|---|
| W0 | **SP-1～SP-6 过**（SP-6 = HUD 分辨率 iPad 实机）；资产拉取 S1–S4 / S7（研究文档编号，与 SP-n 区分）；Wyvernbox 基场景绑 `McInventory` 试改 1 天（S-15）；4.7.2 `CharacterBody3D` 步高事实核查；bedrock-samples 版本含 1.21.4 新增生物；导入器骨架；API 面清单 v0.1.1 + **最小 TrialPack（1 方块 1 配方，W1 起随 M1 增长）** | SP 判据；jar 数据可读；TrialPack T4 绿 |
| W1–2 | M1-01 区块 / 流式 / 存档（`save` → Signal）+ M1-02 单群系地形（跨界契约 + 同 seed 逐字节）+ M1-03 网格化（顶点契约文档）+ M1-07 玩家物理 + M1-05 方块行为 + DDA 射线 + M1-08 掉落物 / 经验球 | headless：走 32 区块无缝；同 seed 两次相同；§9.1 物理 / 挖掘行；Web 每帧 ≤4 ms、生成→可见 ≤ 6 帧 |
| W3–4 | M1-08 物品栏 + **容器方块机制（`inventory_size` / `screen` / `get_container` + `use_block` 钩子，R-01）** + M1-09 合成（VanillaPack 3×3 逻辑）+ M1-17 Java HUD（快捷栏 / 物品栏 / 工作台 / 手持物 / 设置页） | 15 配方全过；TrialPack 加容器方块零脚本；HUD 截图 |
| W5–6 | M1-10 熔炉（VanillaPack 规则：燃料 / 进度 / XP / `lit`）+ M1-11/12 生存与食物（**数值全部经 `rule` 注入；T3 零包无数值断言**，R-02）+ M1-04 光照昼夜 M1 版 + M1-06 静态水 | 烧炼 / 饥饿比对；T3 绿；夜晚变暗 |
| W7–8 | M1-14 实体框架（goal 库约 20 种；`kind` / `physics_kind` / `launch`）+ **敌对全套 14 种**（§7.1 行 1–4）+ 刷怪 + M1-13 战斗（耐久 R-12、击退 R-10） | §9.1 敌对 9 族逐种比对（含骷髅箭 / 苦力怕爆炸 / 嘎枝瞬移）；引信 1.5 s；木镐 59 次碎 |
| W9–10 | **被动·中性·水生全套 28 种**（§7.1 行 5–13）+ M1-18 Bedrock 皮肤 | §9.1 被动逐种比对（`spawn` + goal 运行 + 掉落）；Bedrock HUD 截图；飞行 / 游泳物理 |
| W11 | M1-19 质量门禁（**T4 TrialPack 全量：1 方块 + 1 物品 + 1 配方 + 1 怪 + 1 皮肤 + 1 钩子覆盖 + 1 容器方块**）+ A1–A8 比对 + 收尾 | PO 并排手玩全过；P-11 M1 末 |
### 10.2 后续里程碑
| M | 范围 | 验收口径 |
|---|---|---|
| M2 | 光照完整（定向不透明度 / 增量）、昼夜完整（日月 / 星空 / 着色）、流动水 / 源头 / 岩浆、刷怪完整与消失、核心音效、粒子、第三层试验包扩展（T4 已在 M1 末过，P-11） | 水岩浆交互比对；试验包只靠公开 API |
| M3 | 多群系、洞穴、全部矿脉、树种、蜘蛛 / 末影人 / 羊 / 鸡 / 蝙蝠、繁殖、被动生成 | 群系 / 矿脉范围对 jar `worldgen/` |
| M4 | 装备 / 盔甲、箱子、床 / 睡眠、剩余生存面（农耕 / 状态效果 / 附魔基础） | 盔甲减伤比对 |
| M5+ | 下界 → 末地 → 红石（主世界后紧接着） | 各维度比对脚本 |

## 11. Spike（编号 SP-n，与研究文档的资产拉取片 S1–S8 区分——S-09；**每条判据写明设备**：iPad Safari（Web 导出）/ 桌面 Chrome；S-12）
| # | 问题 | 判据（过 / 不过） | 不过的退路 |
|---|---|---|---|
| SP-1 | Web 单线程（4.7.2 Compatibility）下纯 GDScript 网格化 + 光照 BFS 的每帧预算 + 区块碰撞形状构建；Wyvernbox / Inventory Example / Voxly-Core 能否加载且 Wyvernbox 基场景可绑 `McInventory` | 设备 iPad Safari + 桌面 Chrome。过：16×16×16 区段"面剔除 + 顶点光照 + ArrayMesh 上传"≤4 ms/分片，**且区块生成→可见 ≤ 6 帧（≈100 ms @60 Hz，吞吐口径，防"无限切薄"）**，碰撞形状 ≤ 1 ms/区块；三插件可加载且 Wyvernbox 可改绑。不过：生成→可见 > 10 帧或不可加载 / 不可改绑；4–8 ms 分片 = 黄灯须配吞吐复核 | 区段改 16×16×8；先只做天光直灌不 BFS；HUD 自写 Control 皮肤（P-03） |
| SP-2 | bedrock-samples 实际体积与 `geo.json → ArrayMesh → 动画采样 → AnimationPlayer` 保真度 | 设备桌面 Chrome + iPad Safari。过：pig / zombie / player 三样本与原版截图并排无肉眼差异；子集 ≤ 15 MB。不过：> 30 MB 或 Molang 无法离线采样；**15–30 MB = 压缩贴图 / 砍非 M1 动画后 ≤ 20 MB 才过** | 改用 JsonEM 导出 Java 模型；动画手写关键帧 |
| SP-3 | 原版 JSON 在 GDScript / Web 的解析耗时 | 设备 iPad Safari；格式 = 导出 pck 内 `.res` 二进制（F10b，导出预设显式勾"文本资源转二进制"）；输入 = M1 全部数据表（blocks / items / recipes / foods / entities，原始 ≈ 4 MB）。过：首屏数据加载 ≤ 200 ms。不过：> 200 ms 或单帧卡 > 100 ms | 全部离线预烘为 `.res` 二进制；分表懒加载；千级 `.tres` 合并为单文件打包表（API §3.12，S-17） |
| SP-4 | `AStarGrid2D` 规模上限与 Web 吞吐；`FastNoiseLite` 整图 vs 逐点；**地形生成含 384 高全列** | 设备 iPad Safari。过：16×16×384 区块 terrain + surface 阶段 ≤ 2 ms（decorate 另计 ≤ 1 ms）；寻路 32×32 格 ≤ 1 ms、128×128 网格构建 ≤ 8 ms；**同 seed 两次生成逐字节相同 + 边界树完整**（R-09） | 寻路退化为直线 + 跳跃；噪声离线预生成；`AStarGrid2D` 2D 网格 → M3 洞穴 / 多层改分层网格或 `AStar3D` |
| SP-5 | 世界高度 384 惰性区段在 iPad 的内存 | 设备 iPad Safari（wasm32 堆上限 2 GB，F10c ④）。过：6 区块半径常驻 ≤ 300 MB（JS 堆报告）。不过：> 300 MB | 高度裁剪版 0..256（P-02） |
| SP-6 | **HUD 分辨率方案（R-03 / P-04）**：根 `canvas_items` + `scale_mode=integer` + HUD `SubViewport`（320×240·s，nearest） | 设备 iPad Safari 实机 2048×1536 + 桌面 Chrome 缩放。过：① 心 / 腿 / 位图字边缘像素级纯色无插值模糊（截图放大）；② 3D 截图宽 ≥ 2048（全分辨率）；③ 窗口小于基准不裁切（Safari 工具栏收起 / 展开）。不过：任一不满足 | 皮肤根 Control 整数缩放（HUD 直接画根画布）；最差：HUD 自写整数倍 |
> **风险补项（S-13）**：① Web 首载体积预算见 §5.2（pck ≈ 16–26 MB，M2 + 21.7 MB 音效）；② 区块碰撞形状构建 / 更新成本已计入 SP-1；③ `AStarGrid2D` 是 2D，M3 洞穴 / 多层需分层网格或 `AStar3D`，P1 口径已提前写进 §1.3；④ 14 个 autoload 启动成本可忽略（每个 = 一个脚本实例），真正的启动成本是 SP-3 的数据加载——勿优化错对象。

## 12. PO 拍板记录（**已拍板 2026-12-03**，按审查 §5 清单 P-01～P-21；API §8 只留指针。P-01 非默认选项，其余按默认）
| # | 事项 | 拍板结果（2026-12-03） | 备注 / 未选备选 |
|---|---|---|---|
| P-01 | M1 怪物 / 生物子集 | **主世界全套自然生成生物进 M1**（§7.1 约 42 种：敌对 14 / 被动·中性·水生 28；M1 由 6 周拉长为 11 周，§10.1）；结构绑定生物随结构后置（村民 / 掠夺者 / 洞穴蜘蛛 / 蠹虫 / 卫道士 / 守卫者 / 潜影贝 / 骆驼…） | 审查默认"僵尸 / 骷髅 / 苦力怕 + 猪 / 牛"已否；**猫在原版仅村庄 / 女巫小屋生成 → 默认后置 M3，请 PO 确认**；每种怪 goal 清单 = 实现票前复核项（R16） |
| P-02 | 世界高度 | 原版 −64..320，区段惰性分配 | 裁剪 0..256（SP-5 不过时） |
| P-03 | HUD 基座 + 两套皮肤完成度 | Wyvernbox 改 MC 皮肤（SP-1 + S-15 试改过后）；Bedrock 先做快捷栏 / 血饥 / 动作键 / 物品栏，其余复用 Java 布局 | Inventory Example 骨架 / 自写 Control |
| P-04 | HUD / 3D 分辨率方案（新增，R-03） | 根 `canvas_items` + `scale_mode=integer`，HUD `SubViewport` 整数倍（已落 §6.2） | 纯 `viewport`（3D 按 GUI 分辨率渲染）已否；SP-6 实机验证，不过走 §11 退路 |
| P-05 | 数据版本锁定 | 锁 1.21.4；食物 / 工具 / 燃料 / 硬度 / 移速由 minecraft-data + wiki 补数（jar 无 item 数据，V#139） | 改锁 ≥ 1.21.5 可全走 jar 数据，但需重写解析器 |
| P-06 | 音效是否进 M1 | 不进（M2 核心音效 21.7 MB） | M1 只 block / step / dig / ui ≈ 16 MB |
| P-07 | 难度与游戏规则 | 普通；doDaylightCycle=true；keepInventory=false；naturalRegeneration=true；**数值与规则全部经 `rule` 钩子由 VanillaPack 提供** | 简单难度 = 第三层覆盖，不在第二层改 |
| P-08 | 床 / 睡眠 | M4 | 进 M1 |
| P-09 | M1 验收平台 | 桌面 + Chrome Web；iPad Safari 末周（SP 判据均须写明设备） | 只 iPad |
| P-10 | 实体几何来源 | bedrock-samples JSON 直烘（偏离 L2-Q1 口述的 glTF 路径——已确认） | JsonEM 导出仅作校正备选 |
| P-11 | 第三层试验包时点 | **M1 末（W11）全量验收**，W1 起放最小 TrialPack 随 M1 增长 | M2 末已否（API 门禁顺序已按此改） |
| P-12 | M1 可视距离 | iPad 6 / 桌面 10 区块 | 统一 8 |
| P-13 | UI 语言 | 中文（zh_cn.json → `.translation`） | 英文 |
| P-14 | 原版生成器验收口径（新增，S-19 / L2-Q3 张力） | 相似地形 + 可量范围比对（§8.2），不复刻种子 | 复刻密度函数（合 L2-Q3，工作量大） |
| P-15 | 引擎级会话 API（API D3） | 不加；补 `McGame.end_world(save)` | — |
| P-16 | 存档槽位与导出格式（API D4） | 3 槽 + 导出 zip；文件格式进 ADR | — |
| P-17 | 零包缺省是否正式承诺（API D5） | 承诺零包无原版内容（R-02 判据已落地：T3 加零包无原版数值断言） | — |
| P-18 | 自定义 id / 事件前缀强制（API D6） | 强制（T2 加规则） | — |
| P-19 | 多层入口时机（API D7） | M5 再加 `switch_layer()` | — |
| P-20 | 方块目标射线自写 DDA 作 P1 例外（新增，R-04） | 批准，写入 §0 / §1.3 / §4 | 坚持原生（放弃流体面命中与确定性） |
| P-21 | 容器方块机制归属（新增，R-01） | 引擎提供最小容器机制，熔炉 / 箱子 / 工作台逻辑在 VanillaPack | 熔炉整体进引擎（违反 P3-补，不建议） |

## 13. 变更记录
| 版本 | 日期 | 内容 |
|---|---|---|
| v0.1 | 2026-12-03 | 初稿：按拍板记录 / 方案盘点 / 三张行为表 / 事实核查撰写；14 章；M1 19 系统；20 组待复核数值（含 4 处表间 / 表内冲突）；12 项待拍板；HUD 尺寸经本机 1.21.4 jar 实测 |
| v0.1.1 | 2026-12-03 | 回应对抗审查 + PO 拍板：R-01～R-12 全部落地（容器方块最小机制归引擎、逻辑留 VanillaPack / "Wiki 可查玩法数值 = 数据"判据 + `rule` 钩子 / HUD 改 `canvas_items`+`scale_mode=integer`+SubViewport 并新增 SP-6 / DDA 作 P1 显式例外、`look_target` 两射线取近 / 1.21.4 jar 无 item 数据 / §3 数值同步 V#15/#34/#38/#43/#49/#50 / 生成器跨界契约与可量合格线 / 投射物·爆炸·击退·耐久口径 / 顶点契约公开）；S-01～S-26 处置见 §14（25 采纳、1 部分采纳）；§12 改为 P-01～P-21 拍板记录（API §8 留指针）——**P-01 全套自然生成生物进 M1：§7.1 全表约 42 种、M1 由 6 周拉长为 11 周**；Spike 改 SP-n 并补设备 / 阈值 / 吞吐；§9.1 +2 行 |
| v0.1.2 | 2026-12-07 | M1 收口（票 W11-02）：W9–W11 票尾实测记录链接 + m1-report.md 收尾报告；海龟裁决落地（§7.1 海龟行口径 = aquatic 两栖免窒息，Swim(amphibious)） |

## 14. 审查处置记录（v0.1.1；来源 `.scratch/mc-base-review/spec-api-review.md`；"落点"为本文件章节，API 侧落点见 API §10；🟡 未采纳 = 0）
| # | 处置 | # | 处置 | # | 处置 | # | 处置 |
|---|---|---|---|---|---|---|---|
| R-01 | 采纳：§0 判据行、§1.2/§1.3 P3-补、§2.2 M1-09/10、§10.1 W3 | R-02 | 采纳：§0 判据行、§1.2、§2.2 M1-11/12、§3.1、§7.3、§9.1、§10.1 W4 | R-03 | 采纳：§6.2 Godot 落地重写（引 F3c/3d，弃"8-8"）、§11 SP-6、P-04 | R-04 | 采纳：§0 P1、§1.3 白名单、§4、§8.3 放置、P-20 |
| R-05 | 采纳：§0/§1.3 P3 措辞不含"唯一门"；降级措辞与 3D 节点正则在 API §1/§3.4/§6 | R-06 | 采纳：词边界与类名统一落 API §6 T1/T2；本文件 §9.3 质量门禁行同步 | R-07 | 采纳：§2.1、§3.1 生命行、§3.2 R10/R13、§5.1、§5.3、P-05 | R-08 | 采纳：§3.1 昼夜/刷怪/Goal、§3.2 重排、§7.1 骷髅箭 3–4、§7.3 群 4–4、§9.1、§9.2 A6 |
| R-09 | 采纳：§2.2 M1-02、§8.2 树行 + 合格线③、§11 SP-4 | R-10 | 采纳：§2.2 M1-07/13/14/15、§7.1、§7.4 爆炸口径 | R-11 | 采纳：§1.3 P2 顶点契约、§2.2 M1-10 `light_emission_lit`、§5.1 variants | R-12 | 采纳：§2.2 M1-13、§9.1 战斗行 |
| S-01 | 采纳：§2.2 M1-14、§7.1（`follow_range`/`kind`） | S-02 | 采纳：§2.2 表后注、§2.3 M2、§6.1 暂停/`title` 行 | S-03 | 采纳：§2.2 M1-06、§6.1 组件 id 18 个 + 氧气行 | S-04 | 采纳：§7.1 标题（`health: float`）、§9.1 实体行 |
| S-05 | 采纳：§1.3 白名单②、§10.1 W0 步高核查；驱动方式落 API §3.3 | S-06 | 采纳：§8.1 存档行（Signal + 自动存档策略） | S-07 | 采纳：§9.3 T4 复算；`ctx` 键表落 API §3.11 | S-08 | 采纳：§3.1、§7.2 单列表、§7.3 节拍/消失/燃烧三行同口径 |
| S-09 | 采纳：§11 SP-n、§6.3 `McInput`、§8.1 `WorldTopology` 标内部 | S-10 | 采纳：§0、§1.3 P3、§10.1 W0/W11、§10.2 M2、P-11 | S-11 | 采纳：§2.2 M1-09（箱子 M4、面包 headless）、§9.1、§10.1 W3 | S-12 | 采纳：§11 全表（设备 / 吞吐 / 15–30 MB 黄灯 / 含 384 高 / SP-5 阈值） |
| S-13 | 采纳：§5.2 首载预算行、§11 注、§1.3 寻路 2D 注 | S-14 | **部分采纳**：§6.1 表头改四件套 + 通用几何注（字体 / 淡出 / 提示框 / Bedrock 按钮）；逐元素 Bedrock DPI 表留 PO 截图校正后再补（避免写无依据数值） | S-15 | 采纳：§4 HUD 行、§10.1 W0 试改 1 天、§11 SP-1 | S-16 | 采纳：§5.1 zh_cn 行（`.translation` + `TranslationServer`） |
| S-17 | 采纳：§11 SP-3 退路、§5.3 导出预设注；manifest 格式落 API §3.12 | S-18 | 采纳：§0 判据行引用；删 8 补 5 与 McPhysics 并入落 API §0/§3 | S-19 | 采纳：§8.2 合格线改可量、地形起伏 ±6 待核 | S-20 | 采纳：§9.1 +2 行 |
| S-21 | 采纳：§8.2 引言、P-14 | S-22 | 采纳：§8.3 流体行 | S-23 | 采纳：§8.3 光照行（水 opacity 1） | S-24 | 采纳：§6.2 安全区行（设计常量，F3b） |
| S-25 | 采纳：§9.3 headless 行 | S-26 | 采纳：§2.2 M1-15/17/18、§7.4 爆炸口径 | — | — | — | — |
