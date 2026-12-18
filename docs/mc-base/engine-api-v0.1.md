# McEngine 公开 API 面 v0.1.29

> 状态：**v0.1.29**（v0.1.8 清单冻结后仅加不计预算的钩子 / 事件 / rule 键，见 §9；冻结记录：2026-12-07 票 W11-01：M1 收口前 API 面清单冻结——M **179** / N 28 / D **55**，§0 登记表与 `godot/api_registry.json` 逐行相等，§9 末行；v0.1.7 = 2026-12-07 票 W8-04 收口：M 179 / N 28 / D 55 定稿；2026-12-05，票 W7-02：`McEntity.target()` +1 方法（M 177 → 178）、`McEntityDef.spawn_group` +1 字段（D 54 → 55）；v0.1.6 = 2026-12-05，W5 审查修订：§1 属性口径 A-03 修订 / §3.1 `is_loaded` 签名 / §3.10 去重 / §3.11 `can_edit` 实参；v0.1.5 = 2026-12-04，票 W5-04 一次性同步：`smelt_result` 返回类型修正 / `feed` 增量 / §3.6 计划刻口径 / `furnace_progress` 事件 / §3.11 rule 26 键；v0.1.3 = A-03 命名修正：`McHooks.set_hook/get_hook` + 服务类公开属性口径；v0.1.2 = autoload → 单一门面 `Mc`，A-01，实测驱动、lead 裁决；v0.1.1 回应对抗审查 `.scratch/mc-base-review/spec-api-review.md`，R/S 处置见 §10）· PO 已拍板（规格书 §12 P-01～P-21；本文 §8 只留指针）· 读者：VanillaPack 作者 = 第三层作者 = 同一类客户
> 依据：[decisions-log](../godot-reset/decisions-log.md) P1/P2/P3 与 L2-1…5 · [existing-solutions-research](existing-solutions-research.md) §2 · 三张正典行为表的"实现要点" · [godot-facts-verification](../godot-reset/godot-facts-verification.md) 8 条关键结论。词汇口径：深模块 / 浅接口（interface = 调用者必须知道的一切：签名 + 不变量 + 顺序 + 错误模式 + 性能特征）。

## 0. 设计目标与检验标准

**目标**：第三层作者**只读本文**就能写出完整内容包（方块 / 物品 / 配方 / 怪 / 刷怪规则 / 生存数值 / HUD 皮肤 / 世界生成规则），不读引擎源码。接口就是产品：能隐藏的全部隐藏，第三层像搭积木（P3）；VanillaPack 作为第 0 号包走**同一套 API**，它是 API 充分性的活体证明——VanillaPack 需要内部能力的时刻，就是 API 面缺口的时刻。
**深模块三问**（每加一个成员前）：① VanillaPack 或第三层真的需要？② 删掉它，复杂度会扩散到几处？只 1 处 → 并入调用方。③ 调用者是否被迫了解内部顺序 / 帧预算 / 存储布局？是 → 重做。
**判据（先于预算，R-02）**：**凡 Wiki 可查的玩法数值 = 数据**（def 字段 / `rule` 钩子 / 包注册的规则表），引擎只留结构常量（20 Hz、结算顺序、钳位、坐标换算）——`Mc.hooks.rule(name, default)` 是数值进入引擎的唯一通道，VanillaPack 一次注册全部（§3.11）。**预算**：公开类 **N ≤ 32（已用 28）** · 行为成员 **M ≤ 180（方法 + 信号 + 运行时属性，已用 180：v0.1.12 票 G-02 `McGame.set_view_radius` +1，lead 授权）** · 数据字段 **D ≤ 56（已用 55）**。v0.1.8 预算演进：v0.1.7 → v0.1.8 = **+0**（W9–W11 零新成员，触控映射 / 水生积分 / 皮肤回滚全在内部；W11-01 冻结）。v0.1.7 预算演进：v0.1.6 → v0.1.7 = +2 成员（`McWorld.explode` / `McEntity.target`）+1 字段（`McEntityDef.spawn_group`）+1 类 `McGoal` 不计 N（已含 28）。v0.1 → v0.1.1：删 7 成员 + 1 类（S-18：`McPhysics` 并入 `McEntities`〔其 2 成员随之迁移〕、`ids()`×2、`all()`、`invoke`、`world`、`layer`、`debug_visible`），补 9 成员（R-01/R-10/S-01/S-03/S-18：`get_container`、`teleport`/`launch`、`knockback`、`air`、`request_respawn`、`end_world`、`spawn_point`、`hit_kind`），补 11 字段（R-01/R-10/R-11/S-01/S-18：`inventory_size` `screen` `blast_resistance` `variants` `render_kind` `tint` `light_emission_lit` `cook_ticks` `kind` `physics_kind` `follow_range`）⇒ **D 预算 48 → 56**。v0.1.1 → v0.1.2（A-01）：**N 不变**（28 类——`Mc` 门面无 `class_name`，不计入 N；其 14 个属性只是既有 service 的访问路径，不另计）、**M +1**（`Mc.version()`）、D 不变。超预算 = T1 红；提高预算必须改本表并记 §9。内部类（`_Mc*` / `internal/`）不计，但禁止出现在 `res://packs/`（T2）。

**登记表**（T1 解析本表逐行比对；"成"= 行为成员数，"字"= 数据字段数；职责见 §3。"形态"= 第三层的访问形态：`Mc.xxx` = 经门面 `Mc` 的只读属性取到的 service（皆为 `class_name McXxx extends Node`，A-01）；autoload **只有 `Mc` 一个**——它无 `class_name`、不在本表，其唯一行为成员 `version()` 计入 M）：

| # | 类 | 形态 | 成 | # | 类 | 形态 | 成 |
|---|---|---|---|---|---|---|---|
| 1 | McGame | Mc.game | 7 | 15 | McAudio | Mc.audio | 6 |
| 2 | McClock | Mc.clock | 8 | 16 | McInput | Mc.input | 8 |
| 3 | McWorld | Mc.world | 24 | 17 | McEvents | Mc.events | 5 |
| 4 | McBlocks | Mc.blocks | 6 | 18 | McHooks | Mc.hooks | 3 |
| 5 | McItems | Mc.items | 6 | 19 | McPacks | Mc.packs | 6 |
| 6 | McRecipes | Mc.recipes | 4 | 20 | McPack | 基类 | 4 |
| 7 | McEntities | Mc.entities | 6 | 21 | McBlockDef | 数据 | 20 字 |
| 8 | McPlayer | 节点 | 29 | 22 | McItemDef | 数据 | 9 字 |
| 9 | McEntity | 节点 | 23 | 23 | McRecipe | 数据 | 10 字 |
| 10 | McGoal | 基类 | 6 | 24 | McEntityDef | 数据 | 14 字 |
| 11 | McGenerator | 基类 | 3 | 25 | McStack | 值 | 6 |
| 12 | McSave | Mc.save | 9 | 26 | McInventory | 值 | 7 |
| 13 | McHUD | Mc.hud | 5 | 27 | McBlockState | 值 | 6 |
| 14 | McHudSkin | 数据 | 3 字 | 28 | McRayHit | 值 | 7 |

**三条可检验指标**（§6 落为测试）：① **质量门禁禁内部引用**——`res://packs/**` 出现 `_Mc` / `mc_engine/internal/` / `PhysicsServer*` / `RenderingServer` / `Time.get_ticks` / `FileAccess`（McSave 之外）等禁词即红（T2）。② **加怪加配方不改引擎**——TrialPack 只靠公开 API 新增 1 方块（含 1 个熔炉式容器方块，§4.5）+ 1 物品 + 1 配方 + 1 怪（含自定义 goal）+ 1 皮肤 + 1 条规则覆盖，`res://mc_engine/` 零改动全部生效（T4）。③ **VanillaPack 全部经 API**——`res://packs/vanilla/` 受同一禁令；引擎**零内容包可启动**证明引擎不含原版内容：零包下 12 个钩子全空、`rule` 全回缺省、玩家无疲劳累加 / 无自然回复 / 升级曲线为空表（T2 + T3，R-02 判据落地后才成立）。

## 1. 分层与目录

```
第三层应用  res://app/            模式脚本、关卡、对话、家长面板        ──┐ 只许 import ↓ public 与 packs
第三层内容  res://packs/<id>/      数据 + 入口脚本 + 皮肤 + 音图        ──┤
2b 原版包   res://packs/vanilla/   第 0 号包；原版规则 = 钩子的缺省实现  ──┤
════════════════════════ 公开面（seam）════════════════════════
2a 引擎     res://mc_engine/public/     class_name Mc*，28 类（§0）+ mc.gd（唯一 autoload `Mc`，门面，无 class_name）+ VERTEX_CONTRACT.md（§5）  ← 第三层唯一可见目录
            res://mc_engine/internal/   区块存储 / 网格化 / 光照 BFS / 流体 / 物理内部 / 序列化 / 帧预算 / 寻路网格 / HUD 组件脚本 / 资产烘焙
第一层      Godot 4.7.2（原生优先：物理 / 射线 / 噪声 / 寻路 / 粒子 / 动画 / Resource）
```

**命名**：公开类 `class_name McXxx`（`res://mc_engine/public/mc_xxx.gd`，一文件一类）；门面 `mc.gd` 是**唯一例外——不给 `class_name`**（与 autoload 同名并存会冲突，A-01 实测）；内部类**默认不给 `class_name`**（只靠 `preload`，全局名表里根本不存在），极少数必须全局的用 `_Mc` 前缀；`public/` 签名里出现内部类型名 = 泄漏（T1）；包内类名不得以 `Mc` 开头（T2）。
**依赖**：`packs → public → internal → Godot` 单向；2a 不知道 2b——引擎 `project.godot` 不含任何原版 id / 贴图路径 / 数值表。
**autoload 只有 1 个：门面 `Mc`**（`res://mc_engine/public/mc.gd`，无 `class_name`，A-01）。**实测事实（W0-01，Godot 4.7.2）**：`class_name McX` 与同名 autoload 并存，`--import` 即报 `Class "McBlocks" hides an autoload singleton.`（并连坐 `Cannot call non-static function … on the class`）——"14 个同名 autoload"在编译期就不成立，故改单一门面。**形态**：14 个公开 service 仍是带 `class_name McXxx` 的 `Node` 子类（`mc_engine/public/mc_xxx.gd`），由 `Mc._ready()` 按下列**加载序**逐个 `new()` + `add_child`，以 snake_case **只读属性**暴露；`Mc` 自己的公开面只有这 14 个属性 + `version() -> String`（API 版本），**卸载逆序由 `Mc` 负责**；服务间依赖**只能经 `Mc.xxx`**（禁止 `get_node("/root/…")`，T2 tripwire）；枚举常量仍按类名访问（`McGoal.MOVE`、`McEntities.LAYER_*`）。**公开属性口径（A-03 修订，W4-05 执行）**：T1 对属性只计一次、忽略 `@` 开头的生成访问器 ⇒ 带不变量的属性用 **getter-only**（`McPlayer.health / air / saturation / exhaustion / xp_level / xp_points / inventory`、`McInput.is_touch`、`McEntity.health`、`McWorld.seed / spawn_point / block_material`；backing 字段 `_health` 等，引擎内写入点写字段），需校验的用 setter 钳位（`McPlayer.selected_slot` 钳 0–8、`pose` 校验）；其余服务类公开属性仍用普通 `var`，门面 `Mc` 的 14 个属性保持 getter-only。**加载序（= 依赖序，后者可用前者）与各 service 一句"为何全局可达"**：① `events: McEvents` 跨对象通知，订阅者寿命长于任何场景 · ② `hooks: McHooks` 规则点与 `rule` 数值表被多方咨询，必须处处可达 · ③ `clock: McClock` tick 计数是全局单调量，否则出现"两个现在" · ④ `blocks: McBlocks` ⑤ `items: McItems` ⑥ `recipes: McRecipes` ⑦ `entities: McEntities` 注册表是全局命名空间，id 跨包唯一；McEntities 同时持有实体清单与原生查询（`raycast` / `overlap`，碰撞层由引擎分配）——包不碰 `PhysicsServer` 是**文档约定 + T2 tripwire，不是执法承诺**（继承 `CharacterBody3D` 的公开 `position` / `velocity` 挡不住；R-05，M2 评估 McEntity 改组合）· ⑧ `world: McWorld` 同一时刻只有一个活动世界 · ⑨ `save: McSave` 存档横跨世界 / 玩家 / 各包片段，一个收集点一个版本号 · ⑩ `hud: McHUD` 屏幕栈与输入阻断是全局状态，两个 HUD 会互相抢输入 · ⑪ `audio: McAudio` 一张音频图（总线 / 复音 / 预热）· ⑫ `input: McInput` 一个 InputMap 一个设备档 · ⑬ `packs: McPacks` 加载序 = 依赖拓扑序是全局事实，只有它能保证 vanilla 第 0 个 · ⑭ `game: McGame` 一局一个会话（开局 / 暂停 / 玩家与世界入口），依赖以上全部故最后加载。**不设** `McUI` / `McMode` / `McSession` / `McPhysics`：模式框架 / 对话 / 家长面板是第三层的事，用 `Mc.hud.open()` 挂屏即可；物理查询并入 McEntities（S-18）。

## 2. 核心概念与术语

口径：术语 / 定义 / _Avoid_（旧名或歧义名，本文与代码一律不用）。本文是 McEngine 子域的词汇权威，稳定后升格进项目 GLOSSARY。

| 术语 | 定义 | Avoid |
|---|---|---|
| 世界 World | 一个存档对应的方块 + 实体 + 时间的整体；v0.1 单层 | 地图、场景、关卡（第三层概念） |
| 区块 Chunk | 16×16 列 × 世界高；流式、网格化、序列化的最小单位，第三层只用区块坐标换算 | section、region、tile |
| 层 Layer | 世界的平行空间（主世界 / 下界），各自流式；v0.1 恒 `overworld` | 维度、切图（旧语义已作废） |
| 方块 Block / 方块状态 BlockState | 方块 = **定义** `McBlockDef`；状态 = 世界里一格的值（id + 属性：朝向 / 半砖 / 水位…），查询与编辑的唯一单位 | 用"方块"指一格；block data、metadata |
| 物品 Item / 物品栈 Stack | 物品 = 定义 `McItemDef`；栈 = `McStack{id,count,data}`，库存 / 掉落 / 合成的单位 | 用"物品"指库存里的一格 |
| 库存 Inventory | `McInventory` 槽位数组；玩家背包 / 箱子 / 熔炉 / 合成格同一模型 | 背包（仅玩家主库存）、容器（指方块时用"容器方块"） |
| 容器方块 Container block | `McBlockDef.inventory_size > 0` 或 `screen` 非空的方块：交互打开 HUD 组件 `screen`，容器内容 = `Mc.world.get_container(pos)` 返回的持久 `McInventory`；烧炼 / 合成 / 翻页逻辑**在包里**，引擎只管存取与开屏（R-01） | 方块实体、TileEntity、GUI 方块 |
| 规则 Rule | `Mc.hooks.rule(name, default) -> Variant`：按名取一个玩法数值（疲劳表 / 回复节奏 / 进食 tick / XP 曲线 / 燃烧与消失阈值 / 刷怪节拍 / 游戏规则开关…）；VanillaPack 一次注册全部，零包全回缺省——**Wiki 可查的玩法数值只能从这里进引擎**（R-02） | 常量、配置、硬编码、GameRule（引擎无此类） |
| 实体 Entity | `McEntity` 节点：怪、动物、掉落物、TNT、落沙；原生物理 | 怪 / 生物（子类概念）、单位、角色 |
| 行为 Goal | `McGoal`：可开始 / 可继续 / 每刻执行的意图，带优先级与控制标志 | AI、状态机、行为树、任务 |
| 生成规则 Generator | `McGenerator`：按阶段、按区块填充世界的规则；只承诺"规则可注册" | 地形、噪声、世界类型 |
| 内容包 Pack | `res://packs/<id>/`：manifest + 数据 + 入口脚本 + 皮肤 + 音图；VanillaPack 是第 0 号 | 模组、插件、数据包、DLC |
| 钩子 Hook | 规则点：引擎在决策处咨询 `McHooks`，**只有一个赢家**；原版规则 = VanillaPack 注册的钩子 | 回调、拦截器、中间件、事件 |
| 事件 Event | 总线上的通知：**已发生、不可改结果、多订阅者** | 信号（Godot 机制名）、消息、广播 |
| 计划刻 Scheduled tick | `Mc.clock.schedule`：N tick 后执行一次 | 定时器、Timer 节点、延迟（墙钟语义） |
| 皮肤 Skin | `McHudSkin`：HUD 组件 id → 场景；内置 Java 桌面 / Bedrock 触屏两套 | 主题、UI 包、样式表 |
| 玩家 Player | `McPlayer`：会话里唯一的主角节点 | 用户、角色、相机 |

**必须分清**：① 钩子 vs 事件——要**改变**结果用钩子，要**知道**结果用事件；事件回调里的 `edit` 会被延后到下一 tick（3.1）。② tick vs 帧——tick = 固定 20 Hz 逻辑步，帧 = 渲染；玩法计时一律 tick，墙钟只许出现在 `McSave` 与性能剖析。**边界场景**：物品栈是数据、掉落物是实体（`McEntityDef.kind = item`，携带一个栈；不是对 `minecraft:item` 的隐式特判）；火把是方块状态（`attach` 属性）不是实体；熔炉 / 工作台 / 箱子是**容器方块**（`inventory_size` / `screen`），不是实体，其逻辑在 VanillaPack；TNT 平时是方块状态、点燃后变实体（`kind = projectile` 同类的 `physics_kind = ballistic`）；流水是方块状态（`level`：8 = 源、0–7 流动——与原版 blockstate `level`(0–15，源 = 0) 不同名，预烘时转换，S-22）不是实体。

## 3. 公开 API（按域）

**访问写法（A-01）**：第三层只经唯一 autoload——门面 **`Mc`**——取 service：`Mc.events` `Mc.hooks` `Mc.clock` `Mc.blocks` `Mc.items` `Mc.recipes` `Mc.entities` `Mc.world` `Mc.save` `Mc.hud` `Mc.audio` `Mc.input` `Mc.packs` `Mc.game`（14 个只读属性，按 §1 加载序）+ `Mc.version() -> String`（API 版本，与 manifest `api` 同口径）。各域标题里的 `McXxx` 是 service 的 `class_name`（皆 `extends Node`，由 `Mc` 在 `_ready` 按 §1 序实例化并持有、逆序释放）；第三层**不**自行 `new()` service、不 `get_node("/root/…")`，**本文所有调用一律写 `Mc.xxx.method`**。`McGame` 位于加载序末位（⑭，依赖其余 13 个），会话入口读法 `Mc.game.start_world(...)`。
```gdscript
class_name McGame extends Node                       # Mc.game（加载序末位）；一局一个会话（开局 / 暂停 / 玩家与世界入口）
func start_world(opts: Dictionary) -> Signal · func end_world(save := true) -> Signal · func pause() -> void · func resume() -> void · func is_paused() -> bool  # 可等待：出生区块就绪、玩家已生成（opts = {seed, save_slot, game_mode: survival|creative}）· 结束会话：true 时先 await save 再卸世界（训练营 / 回主菜单，P-15）· 停 tick + 开屏 · 恢复 · 查询
`start_world` 选项 `view_radius: int = -1`（视距 R，-1 = 设置键 → 平台缺省：桌面 8 / Web 6，A-08）· `ready_radius: int = -1`（**进场就绪圈内圈半径**，切比雪夫 ≤ r 的列全 READY 即返回；-1 = `min(2, view_radius)`；> view_radius 钳到 view_radius；新建与读档同口径。v0.1.11 / A-08，结构缺省、非玩法数值）——全量 R 仍由 `stream_around` 近到远后台补齐，`world_started` 后切走动档预算
`start_world` · `end_world` 的失败结果（v0.1.23）：`save_slot` 指向的槽有存档数据却读不出（meta 缺失、损坏或版本不支持）时**不开局**——不发 `world_started`、玩家不生成、槽号不绑定（进入前若已有世界在跑，沿用它原来的槽号），等一帧后 `done(false)`，原文件不动；`end_world(true)` 保存失败同样 `done(false)`，世界、HUD 与内存里的列全部保留（屏幕已关，可再试一次），成功才 `done(true)` 并发 `world_ended`
var player: McPlayer                                 # 只读入口（start_world 完成前为 null）；世界入口 = `Mc.world`（`world` 字段已删，S-18）
func set_view_radius(radius: int) -> void            # 运行期改视距（v0.1.12 / A-10，票 G-02）：钳 ≥ 1（上限由调用方约束）→ 同步跟随流式半径（玩家跨区块不再推回开局视距）→ 以玩家当前位置（无玩家 = 出生点）重定加载区；雾程 / 区段可见距离 / 相机远裁剪面随之同步。无世界时只记值
```
约定：签名为 GDScript；行尾 `#` 为**一句契约**；同行多个签名以 `·` 分隔（紧凑写法，非合法源码）；"不可做"= 该域永远不该由第三层做的事；"仅 `_setup` 期"= 只能在包加载回调里调用，运行期调用推送错误并忽略（世界开始后注册表只读）。

### 3.1 McWorld — 世界的查与改（`Mc.world`）
```gdscript
var seed: int · var spawn_point: Vector3 · var block_material: ShaderMaterial  # 只读，派生 RNG 的根 · 世界出生点（开局定下、随存档；`request_respawn` 无床时用它，v0.1.25 起在非根层死亡回根层的这个点；有床回床，不改写它）· 表现层缝（P2）：方块网格共用材质，可整体换着色器——顶点契约与承诺的 uniform 见 public/VERTEX_CONTRACT.md（§5）
func get_block(pos: Vector3i) -> McBlockState        # 未加载区块 → 空气；要区分先问 is_loaded
func edit(pos: Vector3i, state: McBlockState, cause := &"pack") -> bool  # 唯一写入口：先经钩子 can_edit；级联 / 流体 / 邻居更新自动跟随（下一 tick 结算）；未加载 → false。cause ∈ player_break / player_place / entity / fluid / explosion / generation / pack / moved，进 block_edited 事件与 block_drops 钩子（苦力怕爆炸传 &"explosion"，R-10）。`moved`（v0.1.29）= 方块被活塞推到 / 拉到新位置或因此腾空：不结算掉落、不发 `block_broken`、不扣耐久，其余与 `pack` 相同；`generation` 只在生成期使用，不入结算队列、不发事件
func fill(origin: Vector3i, size: Vector3i, state: McBlockState) -> int  # 批量写（结构 / 手工区域），返回实际格数；一次结算
func explode(center: Vector3, power: float, source: Node = null) -> void  # 爆炸（票 W8-02 / spec §7.4 S-26）：半径 2×power；球内每格射线衰减（每穿格 −(0.3+0.3×rng)、抗性格再 −(blast_resistance+0.3)×0.3）；到格 I>0 → edit(pos, AIR, &"explosion")（掉落归 block_drops 钩子 cause==explosion 抽 explosion_drop_chance 1/6）；blast_resistance ≥ rule("explosion_resist_cutoff")（120）不破坏且阻断；流体不破坏不阻断。实体：overlap(center, R) 内 f = clamp(1−d/R, 0, 1)，视线被方块挡 → f×=explosion_occlusion_mult，伤害 (f²+f)×base×mult+add（explosion_damage {7,6,1}）× difficulty_scale，击退沿爆心方向 f×explosion_knockback。末尾发 explosion 事件。零包（cutoff 缺省 0）= 无爆炸
func get_container(pos: Vector3i) -> McInventory   # 容器方块（def.inventory_size > 0）的持久库存（随存档）；非容器 / 未加载 → null；首次访问创建（R-01）
func get_block_light(pos: Vector3i) -> int · func get_sky_light(pos: Vector3i) -> int  # 方块光 / 有效天光 0–15（天光已乘昼夜系数）
func get_biome(pos: Vector3i) -> StringName · func set_biome(pos: Vector3i, id: StringName) -> void  # 3D 4×4×4 群系读写（API v0.2 批 1，M4；未加载或未写返回 &""，生成期仅允许写本生成列）
func get_block_data(pos: Vector3i) -> Dictionary · func set_block_data(pos: Vector3i, data: Dictionary) -> void  # 非库存方块附加数据（API v0.2 批 2，M5；告示牌/作物/床/音符盒，经 mc:block_data 持久化，替换方块自动清除）
func switch_layer(id: StringName) -> bool · func current_layer() -> StringName  # 多维度切换与查询（API v0.2 批 3，M7；overworld / nether / the_end，各层列/容器/方块数据独立隔离并经 mc:layers 持久化；v0.1.21 起是完整链路：流式器重建视图、实体按 data["mc:layer"] 隔离并存读档、生成器按层剖面选、区块文件按层命名，打火石点火与走进传送门的穿梭由引擎完成，见 engine-modules 同日一节）
func fluid_level(pos: Vector3i) -> int               # 非流体 → -1；源 → 8；流动 → 0–7（§2 边界场景：与原版 level 口径不同）
func raycast(from: Vector3, dir: Vector3, max_dist: float, hit_fluids := false) -> McRayHit  # 体素 DDA（P1 显式例外，P-20）：逐体素步进无固定步长、确定性、不依赖碰撞形状、可命中流体；玩家方块目标 = 本函数 4.5（球）与 Mc.entities.raycast 3.0（圆柱）取近者，hit_kind 标明来源
func is_loaded(c: Vector2i) -> bool · func chunk_of(pos: Vector3i) -> Vector2i  # 加载判定（收**区块坐标**，先经 chunk_of）· 坐标缝：方块格 → 区块坐标，换算只此一处
func stream_around(pos: Vector3, radius_chunks: int) -> void · func ready_at(pos: Vector3) -> Signal · func register_generator(gen: McGenerator) -> void  # 维持半径内加载（0 = 停；`Mc.game` 每刻按玩家所在区块变化自动跟随调用——W6-02）· 可等待区块就绪 · 注册生成规则（仅 _setup 期，按 stage 再 priority）
signal chunk_ready(cx: int, cz: int)                 # 生成 → 网格 → 天光直灌 → 方块光 BFS 全部完成
```
- **写与读**：`edit` = 破坏 / 放置 / 状态变更合一，之后自动 6 邻居 PP 更新（西→东→北→南→下→上）、附着检查（1 刻后掉落）、流体入队，全部**延后到下一 tick**——事件回调里再 `edit` 也安全（不重入网格化 / BFS）。光照两通道各 0–15、渲染取 `max(block, sky)`，几何值与时间系数分离存。流体 `level` 与行为表 4.1 一致：8 = 源、0–7 = 流动，水 5 刻 / 岩浆 30 刻重算。就绪**不是同步的**：Web 单线程下生成 / 网格 / 光照按帧预算切片，一个区块可能跨多帧就绪；`Mc.game.start_world` 已对出生点 `await ready_at`。
- **不可做**：直接改区块数据 / 触发网格重建 / 读写光照数组 / 动流体队列；用 `Light3D` 做玩法光照（体素光烘顶点色；Compatibility 每网格 ≤ 8 盏动态光是表现预算）；假设区块尺寸以外的任何布局。
### 3.2 McBlocks / McItems / McRecipes — 注册表（`Mc.blocks` / `Mc.items` / `Mc.recipes`）
```gdscript
class_name McBlocks
func register(def: McBlockDef) -> void                # 仅 _setup 期；重复 id → 推送错误并忽略
func get_def(id: StringName) -> McBlockDef            # 未注册 → 推送错误并返回内置占位 def（不崩）
func has(id: StringName) -> bool                        # ids() 已删（S-18）：遍历请用包自己的清单或 in_tag
func state(id: StringName, props: Dictionary = {}) -> McBlockState  # 状态工厂：非法属性名 / 值 → 推送错误并回落缺省值
func in_tag(tag: StringName) -> Array[StringName]     # 标签成员（vanilla 标签 ∪ 包标签）
func register_tag(tag: StringName, ids: Array[StringName], append := true) -> void  # 仅 _setup 期
class_name McItems                                   # register / get_def / has / ids / in_tag / register_tag 与 McBlocks 同形同契约（def 换 McItemDef）
func stack(id: StringName, count := 1, data: Dictionary = {}) -> McStack  # 栈工厂；count 钳到 [0, max_stack]
class_name McRecipes
func register(recipe: McRecipe) -> void               # 仅 _setup 期；kind ∈ CRAFT_SHAPED | CRAFT_SHAPELESS | SMELT | FUEL
func match(grid: Array[McStack], width: int) -> McRecipe  # 2×2 / 3×3 格 → 首个匹配：有序含镜像、可整体平移；无序 = 多重集；无 → null
func smelt_result(input_id: StringName) -> McRecipe · func fuel_ticks(item_id: StringName) -> int  # 无 → null（烧炼 tick 数在 McRecipe.cook_ticks，VanillaPack 的容器逻辑读它）· 非燃料 → 0
```
- **方块状态与属性**：`properties` = 属性名 → 允许值表（首个缺省）。约定属性名 `facing`(north/south/west/east) · `half`(bottom/top) · `type`(bottom/top/double) · `level`(0…8) · `attach`(floor/ceiling/north…) · `lit`(true/false)。状态相等 = id + 全部属性相等；存档只存与缺省不同的属性。堆叠：`max_stack`（64 / 工具 1 / 雪球蛋 16），`can_merge` ⇔ 同 id、同 data、count 之和 ≤ max_stack；`data` 是包自定义字典（附魔 / 第三层标记），引擎**只解释保留键 `damage: int`**（R-12：可采集破坏方块 / 命中实体时 +1，达 `durability` 即碎并发 `item_broke`；HUD 耐久条按 damage/durability 画）。
- **不可做**：运行期注册；绕过 `Mc.blocks.state` 手造状态；在定义里写行为（硬度 / 掉落 / 挖掘时间由钩子决定，定义只有声明值）。
### 3.3 McPlayer — 玩家（`class_name McPlayer extends CharacterBody3D`，引擎生成，`Mc.game.player` 只读暴露）
```gdscript
var health: float · var hunger: int · var air: int     # 0–20；health 只读（float：正典伤害含 0.5，S-04），写经 damage / heal（走钩子）；air = 剩余氧气 tick 0–300（气泡 = ceil(air/30)），出水即回满
var saturation: float · var exhaustion: float          # 隐藏值：饱和钳 ≤ hunger；疲劳累加器，结算阈值 = rule("exhaustion_threshold")
var xp_level: int · var xp_points: int · var selected_slot: int  # 选中格 0–8；升级所需点数 = rule("xp_level_curve")[level]
var inventory: McInventory                            # 36 格：0–8 快捷栏，9–35 主格
var pose: StringName                                  # stand | sneak | swim | crawl；写即切碰撞箱，头顶受阻拒绝起身
func damage(amount: float, source: Dictionary) -> bool  # 经钩子 damage_amount(target, amount, source)；无敌帧 rule("invulnerable_ticks") 内只补差值且**不重置计时**（V#24，票 W8-03 修正：_invuln 仅新伤置值，每刻 −1）；返回是否实际受伤
func heal(amount: float) -> void · func feed(hunger: int, saturation: float) -> void  # 钳上限 · 进食完成时调用（增量：hunger = min(20, +hunger)、_saturation = min(hunger, _saturation + saturation)；进食时长 = rule("eat_ticks")）
func add_xp(points: int) -> void · func look_target() -> McRayHit  # 累加 + 按 rule 曲线升级 · 眼 → Mc.world.raycast(4.5) 与 Mc.entities.raycast(3.0) 取近者；皆空 = hit_kind none
func attack() -> float                                # 对 look_target 的实体近战（票 W8-03 实装）：冷却倍率 mult = min + ((t+bias)/T)²×span（T = 20/attack_speed，rule("attack_cooldown")）、暴击 ×crit_multiplier（下落 + 充能 > crit_charge_mult + 非疾跑非水中）、疾跑命中击退加成 +sprint_knockback_bonus 并取消疾跑、挥空也进冷却、切换快捷栏归零 t；免疫命中不扣耐久；工具命中 → 栈 data.damage +1（达 durability 即碎 + item_broke）；疲劳 attack 累加点；返回**名义伤害** base×mult×crit（偏差：damage() 无实际扣除量返回值，W8-03 契约 2⑧）
func teleport(pos: Vector3) -> void · func eye_pos() -> Vector3  # 远程传送：内部 await ready_at，期间免物理 · 眼高随 pose 1.62 / 1.27 / 0.4
func knockback(v: Vector3) -> void · func request_respawn() -> void  # 被击退（叠加速度）· death 屏按钮回调（S-18）：先定层再定点（v0.1.25）——绑过床就切到床所在的层、床还在则重生在床边；床已不在或没绑过床而当前不在根层，切回根层重生在 `Mc.world.spawn_point`。目标区块没就绪（含刚切层、网格与碰撞待重建）先冻结，就绪再放开；等待期间再死一次或世界结束都不会停在冻结态
signal died(player) · signal respawned(player) · signal stats_changed(player)  # 生命 / 饥饿 / 氧气 / 饱和 / 疲劳 / 经验任一变化；HUD 绑此不轮询
```
- **物理是原生、引擎驾驶**：`CharacterBody3D` + 区块碰撞形状；重力 / 阻力按 MC 每刻序列（`vy=(vy−0.08)×0.98`，系数 = `rule`）、自动上台阶 0.6、潜行不越缘（Godot 无原生步高，自写白名单）、fallDistance 只在下落落地结算、入水 / 上梯清零；物理非确定性可接受（不做回放依赖）。**生存结算是机制、数值由 `rule` 供给**（R-02）：引擎只实现顺序——疲劳累加 → 达阈值 → 先扣饱和再扣饥饿 → 回复判定 → 饥饿伤害 → 钳位；疲劳表（疾跑 / 跳 / 挖掘 / 攻击 / 游泳 / 回血耗疲劳）、回复节奏（原版 ≥18 每 4 s 1 HP、满饥饿有饱和 0.5 s）、疾跑门槛、饥饿伤害下限、进食 tick、XP 曲线、无敌帧、击退分量、`natural_regeneration` / `do_daylight_cycle` 等游戏规则开关——**全部是 VanillaPack 在 `_setup` 一次 `rule` 注册的表**；零包 = 全缺省（无累加、无回复、曲线为空表），儿童化 = 覆盖 `exhaustion` 钩子返回 0 或改 `rule`。
- **tick ↔ 物理帧**（S-05）：20 Hz tick、60 Hz 物理帧；引擎每 tick 末按 MC 序列写一次 `velocity`，随后 3 个物理帧 `move_and_slide` 保持该值不插值；步高 0.6 / 潜行边缘 / 碰撞箱切换按**物理帧**判定，玩法计时一律按 tick。
- **不可做**：直接改 `health / hunger`（绕过钩子）；调 `move_and_slide` / 改 `velocity` / 改碰撞形状；拿 `_physics_process` 的 delta 做玩法计时。
### 3.4 McEntity 与 AI — 实体、行为、寻路、外观
```gdscript
class_name McEntities extends Node                   # Mc.entities
func register(def: McEntityDef) -> void              # 仅 _setup 期
func spawn(id: StringName, pos: Vector3, data: Dictionary = {}) -> McEntity  # 不做刷怪条件判定（那是钩子 can_spawn）；区块未加载 → null
func all() -> Array[McEntity] · func count_in(category: StringName) -> int  # 已加载实体（含掉落物 / TNT / 落沙）· 刷怪上限判定用
func raycast(from: Vector3, dir: Vector3, max_dist: float, layers := -1) -> McRayHit · func overlap(center: Vector3, radius: float, layers := -1) -> Array[McEntity]  # 原生实体层射线（-1 = 全部层；命中方块碰撞体时回填 block_pos）· 球内实体：爆炸半径 / 群体计数 / 索敌。原 McPhysics 并入（S-18）；enum LAYER_{BLOCK, ENTITY, PLAYER, ITEM, PROJECTILE, TRIGGER}
class_name McEntity extends CharacterBody3D
var def: McEntityDef · var health: float              # def 只读 · health 只读（float），写经 damage / heal
var rng: RandomNumberGenerator · var data: Dictionary  # 本实体专属、按 world.seed 派生，随机只许用它 · 包自定义持久数据（随存档），引擎不解释（引擎自用的键带 `mc:` 前缀，包请避开：`mc:layer` 所在层、`mc:drive` 无 goal 也按 `wish3d` 积分、`mc:damage_immune` / `mc:projectile_immune` 免伤；Vector3 值随存档往返）
func damage(amount: float, source: Dictionary) -> bool · func heal(amount: float) -> void  # 与 McPlayer.damage 同语义（damage_amount 钩子 + 无敌帧补差不重置 V#24 + attacker 非空自动击退 rule("knockback")，source.knockback 向量优先；source 的两个布尔键 v0.1.21：pierce 绕过无敌帧补差门槛、projectile 被 mc:projectile_immune 挡下）；致死 → died → entity_died [entity, cause] → entity_drops / xp_reward 掉落链（despawn(true) 同链，cause = data._last_hurt_kind）
func despawn(drop_loot := false) -> void · func knockback(velocity: Vector3) -> void  # 移出世界，true 时经钩子 entity_drops / xp_reward 结算掉落 + XP 球 · 叠加速度（受击 / 爆炸；mob 叠加 _v 格/刻，与玩家同口径）
func teleport(pos: Vector3) -> void · func launch(v: Vector3) -> void  # 远程传送（内部 await ready_at；末影人 / 嘎枝）· 设初速：physics_kind = ballistic 时引擎 `_tick_projectile` 每刻积分（_v.y −= rule("projectile_gravity") 0.05、_v ×= rule("projectile_drag") 0.99），每物理帧沿上帧→本帧位置线段做 Mc.entities.raycast 扫掠（R10 口径），命中实体 → `.damage(data.damage, {attacker: data.owner, projectile: true})` 后 despawn（splash_potion 另按 data.splash_radius 对 `overlap` 邻近实体溅射同伤害）；命中方块 → data.stuck = true 停积分，rule("arrow_stuck_ticks")（1200）后消失；寿命 rule("arrow_life_ticks")（1200）
func nav_to(target: Vector3) -> void                 # AStarGrid2D 包装（2D 网格；M3 洞穴 / 多层改分层或 AStar3D）：可走格 = 脚下实心 + 头上两格可穿过；允许上 1 格、落 ≤ 3 格
func stop_nav() -> void · func can_see(target: Vector3) -> bool · func play_anim(name: StringName) -> void  # 停寻路 · 原生射线 + def.follow_range（不含隐身 / 亮度）· 转发给 visual 根 AnimationPlayer，无则忽略
func add_goal(goal: McGoal, priority: int) -> void · func remove_goal(goal: McGoal) -> void  # 运行期加 / 移行为（驯服 / 转化 / 剧本）
func target() -> Node3D                               # 当前目标（运行中目标 goal 在 start(e) 内写 e.data["target"]，引擎保留键；无 → null）
signal died(entity) · signal hurt(entity, amount) · signal nav_finished(reached: bool)  # died 在掉落与移除之前
class_name McGoal extends RefCounted                  # 行为 = 第三层继承它
var controls: int                                    # 位标志 McGoal.MOVE | LOOK | JUMP | TARGET；索敌类不声明标志即可与移动并行
func can_start(e: McEntity) -> bool                  # 能否开始（可带概率，用 e.rng）
func can_continue(e: McEntity) -> bool · func start(e: McEntity) -> void · func stop(e: McEntity) -> void  # 每刻问，false → stop · 开始 / 结束
func tick(e: McEntity) -> void                       # 每个 tick；移动只经 e.nav_to，转向用 Node3D.look_at（原生）
```
- **goal-selector 公开面**：单一 `goals = [{goal, priority}]`（Bedrock 口径；Java 的 goal / target 两选择器差异 = 索敌类 goal 不声明控制标志即可与移动并行，S-08），数值小者优先；运行中的 goal **只被**"同标志、优先级更小、`can_start` 为真"者替换，同优先级互不替换；评估节拍按优先级错开（内部）。原版每只生物的 goal 表来自 Bedrock `behavior.*` 数据，VanillaPack 照抄优先级并自带约 20 种 goal 库（规格书 §7.1 全套生物，P-01）。**刷怪循环是引擎机制、条件与节拍是钩子 / `rule`**：每刻每区块每类别取 1 个 24–128 格环带随机点（环带与节拍 = `rule`）→ `can_spawn` → 真则按 def 群体大小生成；上限 70/10/15/5、亮度阈值、被动草地规则全在 VanillaPack 钩子里；消失（> 128 格立即移除、32–128 每 tick `rule("despawn_chance")`）、白天燃烧（`burns_in_daylight` 且 `get_sky_light >= rule("daylight_burn_sky_light")`，原版 12，V#43）是引擎机制；冻结（超出 `rule("entity_tick_range")` 或所在区块待定）只跳过 AI 与物理，不跳过远距消失——`despawns` 的生物每刻仍判「超出 `rule("despawn_far_dist")` 即移除」，闲置计数只在未冻结时累计（v0.1.27）。**外观挂载点**：`visual: PackedScene`（glTF 或 Bedrock geo/animation JSON 离线烘成的场景），引擎按移动距离驱动 `walk` 动画速度，`idle` 为缺省循环；烘焙管线是内部工具。
- **不可做**：goal 里改 `velocity` / `position` / `move_and_slide`（用 `nav_to`、`launch`、`teleport` 或 `Mc.world.edit`；T2 对 3D 节点专属正则只做 tripwire，见 §6）；用全局 `randi()`；假设 `nav_to` 同步到达（到位看 `nav_finished`）。
### 3.5 McPhysics ——已删除，并入 §3.4 `Mc.entities.raycast / overlap` 与 `McEntities.LAYER_*`（S-18 / R-06 类名统一）
- **契约**（不变）：碰撞层由引擎分配，包不碰 ProjectSettings 层名；射线不含流体（打流体用 `Mc.world.raycast`）；物理只用于手感与即时查询——光照 / 流水 / 掉落结算等确定性逻辑**不经物理引擎**（官方明文 not deterministic）。
- **不可做**：包内出现 `PhysicsServer3D` / `PhysicsDirectSpaceState3D`；自建 `StaticBody3D / Area3D / Shape3D` 做玩法判定（触发区 = `overlap` + tick）；改重力 / solver / tick 率。
### 3.6 McClock — 固定 tick 与计划刻（`Mc.clock`）
```gdscript
var tick_count: int · var time_of_day: int            # 世界时间 uint64 单调（天数 = / 24000）· 只读 = tick_count % 24000
func sky_light_factor() -> float                     # 白天 1.0 → 日落 12040–13670 线性降到 4/15 → 夜恒 4/15 → 日出回升
func schedule(delay_ticks: int, callback: Callable) -> int  # 计划刻：delay 个 tick 后执行一次，返回 id；delay ≤ 0 视为 1
func cancel(id: int) -> void · func set_time_of_day(t: int) -> void  # 撤销计划刻 · 调试 / 睡床跳时：只推进到下一个 t，不回拨
signal tick(n: int) · signal phase_changed(phase: StringName)  # 固定 20 Hz（每 3 个物理帧），一切玩法计时以此为准 · day | sunset | night | sunrise
```
- **契约**：物理 60 Hz、逻辑 20 Hz；掉帧时 Godot 最多追 8 步后**慢放**而非跳 tick——接受慢放不补逻辑。`Mc.game.pause()` 停发 `tick`，计划刻随之冻结、**不随存档**；包按自身存档片段在 `world_started` 后重排（引擎级计划刻持久化不做）。需要随机的行为 / 生成规则只用自己的 `rng`，不设全局随机。
- **不可做**：`Time.get_ticks_*` / `get_unix_time` / `_process(delta)` / `Timer` 做玩法计时；`await get_tree().create_timer()`（墙钟）；`Tween` 驱动玩法（只许表现）。
### 3.7 McSave — 存档（`Mc.save`）
```gdscript
var persistence_reliable: bool                       # Web 上 = OS.is_userfs_persistent()；false 时皮肤应提示"导出存档"
func save(slot: int) -> Signal                        # 可等待（与 start_world 同形，S-06）：写 user:// → Web 上 force_fs_sync()（无完成回调，F1b）→ 引擎墙钟等 ≥ 1 s 后发 saved(ok: bool)；桌面写完即发。ok = true 当且仅当全部文件写入并提交（v0.1.23：先写全部改动列、最后写 meta，meta 是提交点；任一文件写失败 → ok = false、不发 `save_saved`、内存里的世界原样保留）
func load(slot: int) -> bool                         # 版本不同先跑迁移链；meta 读不出（缺失、损坏或版本不支持）→ false 且不动当前世界。v0.1.23：主文件缺失或损坏时回退读同名 `.tmp`（写到一半被杀留下的那一份）
func has(slot: int) -> bool · func delete(slot: int) -> bool · func list() -> Array[Dictionary]  # has = 槽里有存档数据（v0.1.23：meta 或其 .tmp 在，或槽目录里有文件）· list = [{slot, version, saved_tick, label}]；meta 读不出或版本不支持的槽也列出，带 `damaged: true`（version / saved_tick 为 0、label 为空）
func export_file() -> bool · func import_file() -> bool  # 桌面：文件对话框；Web：download_buffer（须在用户手势内）/ <input type=file> 经 JS 桥；导入为新槽不覆盖
func register_fragment(id: StringName, on_save: Callable, on_load: Callable) -> void  # 仅 _setup 期；on_save() -> Dictionary；on_load(data, from_version: int) -> bool。票 R2-07 ②：片段归属登记时正在加载的包，卸包随 `McPacks` 注册表协议自动摘除（与皮肤同口径；包外 / 引擎自注册的片段不随包回滚），无独立注销面
```
- **契约**：一个全局版本号 + 每片段自己的版本，迁移按片段各自处理（`on_load` 收到旧版本号自己升）。包被卸载后其片段数据**保留不加载**，重装即恢复。`user://` 在 Web 是 IndexedDB、写后下一帧才异步落盘、关页丢尾——`save()` 的 Signal 发出 = "已写入且 sync 等待已满"，不是落盘确认；**自动存档** = 每 `rule("autosave_interval_ticks")`（0 = 关）+ 区块卸载时 + `end_world(true)`；HUD 在重要节点后调 `export_file()` 兜底。**写盘与失败（v0.1.23）**：每个文件都先写 `<文件名>.tmp` 再换名替换，目标文件不会被截断重写；保存中途被杀，盘上是旧 meta + 新旧混合的列，旧档照常可读。写失败不再静默：引擎发内部事件 `mc:save_failed [slot: int, kind: StringName]`（kind ∈ `save` 整存 / `unload` 列卸载；`mc:` 前缀 = 引擎内部事件，不在 `McEvents.EVENTS` 内）并弹 toast（文案 `save_failed_message`，同一个 `save_retry_ticks` 内只弹一次）；列卸载时写失败的列留在内存里，隔 `save_retry_ticks` 再试。**实体清单（v0.1.24）**：`save()` 导出的实体清单包含读档时因列未加载而挂起的当前层条目——「存档退出 → 读档 → 不去那个区块 → 再存档」不再丢掉持久生物、村民、驯服的宠物与远处的掉落物；挂起条目按存档形态写入（`data` 里的 `Vector3` 仍是 `{"__v3__": [x, y, z]}`），切层时转进 `mc:layer_entities` 片段的挂起条目同样；可重生成的类照旧不入档，其它层的实体照旧归 `mc:layer_entities`。
- **不可做**：包内 `FileAccess` / `DirAccess` / `user://` / `JavaScriptBridge`；把第三层进度写进引擎片段（各包只经自己的片段）；存墙钟时间戳（存 `tick_count`）。
### 3.8 McHUD — HUD 组件与皮肤（`Mc.hud`）
```gdscript
func register_skin(skin: McHudSkin) -> void · func set_skin(id: StringName) -> void  # 仅 _setup 期，同 id 覆盖 · 运行期可切；缺省按输入设备选 java_desktop / bedrock_touch（F3 调试页 = 内部组件 debug，经 open 打开，不再是公开属性——S-18）。**随包回滚**（v0.1.8 落地）：皮肤归属注册它的包，`Mc.packs.unload` 自动摘除；当前皮肤被摘 → 回落 `mc_bare`（同 `set_skin` 口径：触控模式 + 常驻组件重建）
func open(screen: Control, blocks_input := true) -> Control · func close(screen: Control) -> void  # 压入屏幕栈顶并返回实际打开的 Control（未挂树且带 `screen_id` 时若当前皮肤提供不同场景则自动替换并 `queue_free` 入参实例，调用方须用返回值做 `bind` / `close`；入参已 `bind` 过模型时，替换出的皮肤实例带同一模型与方块位置重新 `bind`（v0.1.22）；同 `screen_id` 去重返回 null；blocks_input 时世界输入停、指针解锁、清保持键）· 弹到该屏含其上全部 · 界面内的 `BaseButton` 按下时播 `ui.click`（v0.1.17，含开屏后才创建的按钮；常驻触控按键不经过 `open`，不响）
func toast(text: String, seconds := 2.0) -> void     # 提示条，经当前皮肤渲染；语音失败也走这里降级
```
- **组件 id（18 个固定，S-03）**：`hotbar health hunger xp air armor crosshair item_name held_item inventory crafting furnace chest tooltip pause debug title death`；`McHudSkin.scenes: Dictionary[id → PackedScene]`，缺的 id 回落引擎 `mc_bare` 最小皮肤（纯文字 + 矩形，只为零包可启动）。**皮肤 = 浅接口**：皮肤场景**必须继承**引擎基场景 `res://mc_engine/public/hud/<id>_base.tscn`（拖拽 / 右键分配 / 双击归并 / Shift 转移 / 触屏长按逻辑都在基场景脚本里，脚本内部不公开），只改布局 / 贴图 / 字体 / 安全区；根实例化后被调 `bind(model)`（`McPlayer` / `McInventory` / null——容器屏拿到的就是 `Mc.world.get_container(pos)` 的 McInventory，引擎不暴露任何"方块实体"类型，R-01），皮肤自己绑 `stats_changed` / `changed` 刷新。**Viewport 归属（R-03）**：根 Viewport 走 `canvas_items` + `scale_mode=integer`（3D 全分辨率），HUD 挂在引擎 `Mc.hud` 持有的 `SubViewport`（320×240·s 画布，nearest 整数放大）或皮肤根 Control 整数缩放——由引擎决定，皮肤只管 320×240 画布内的布局；安全区 = 皮肤内设计常量（Web 不实现 `get_display_safe_area()`，F3b）。**显示名**：走 Godot `TranslationServer`，键 `block.minecraft.<id>` / `item.minecraft.<id>`，VanillaPack 出 `.translation`（S-16），def 不含 name 字段。**两套内置皮肤**由 VanillaPack 提供：`java_desktop`（键鼠 + 指针锁定）、`bedrock_touch`（拇指摇杆 + 右侧动作键 + 安全区）；`register_action(..., touch_button = true)` 的动作自动出现在当前皮肤动作栏。**`McHudSkin.touch` 语义（v0.1.8）**：`touch = true` = 该皮肤要求触控布局——`set_skin` 时引擎置 `Mc.input` 内部 `_touch_mode`（与 `is_touch`"最近一次输入设备"是两件事）并实例化内部组件 `touch_controls`（D-pad / 跳跃 / 潜行 / 物品栏 / 暂停 + 动作栏；场景：皮肤 `scenes.touch_controls` → 引擎基场景 `res://mc_engine/public/hud/touch_controls_base.tscn`〔第 16 个基场景，`internal/hud/touch/touch_controls.gd` 不公开〕→ 无则跳过）。**自动选皮**：世界开始时 `Settings.skin` 为空 + 当前为 `mc_bare` + 两套内置皮肤已登记 → `set_skin(Mc.input.is_touch ? bedrock_touch : java_desktop)`。**热切换**：`set_skin` 运行期立即重建常驻组件（屏幕栈内已开的屏保持到关闭，下次开屏用新皮肤）。**v0.1.22 新增**：常驻组件 id `offhand` / `attack` / `effects` / `durability` / `bossbar` / `feedback`（`armor` 早已在表内，本版起有常驻实现），屏幕 id `trade`（村民交易，`bind` 的 model 是 `McEntity`）与 `creative`（创造模式物品目录，`bind` 的 model 是 `McPlayer`；`inventory` 动作在创造模式下开它）；引擎基场景 26 → 35，两套内置皮肤各多 9 个场景。
- **不可做**：包内自建第二个屏幕栈 / 往根 Viewport 直接 `add_child`；轮询玩家状态刷新 UI；HUD 里读内部类。
### 3.9 McAudio 与 McInput — 声音与语义输入（`Mc.audio` / `Mc.input`）
```gdscript
class_name McAudio
func register_sounds(map: Dictionary) -> void         # 仅 _setup 期；{事件名: AudioStream 或 Array[AudioStream]（多轨随机取一）}，同事件后者覆盖
func play(event: StringName, at := Vector3.INF, pitch := 1.0) -> void  # 音效事件（dig.stone / step.grass / entity.player.hurt / ui.click…，词表见 audio-system.md）；at 有限 = 3D 定位
func set_music(mood: StringName) -> void · func stop_music(fade := 1.0) -> void  # BGM 情绪（情绪名由包定义，引擎取 music.<mood> 歌单；vanilla：day / night / calm / battle / nether），歌单轮播、随机曲间留白、交叉淡化
func play_voice(line_id: StringName) -> Signal · func set_volume(bus: StringName, linear: float) -> void  # 语音槽：Signal 发 "played" / "failed"，调用方自行降级为文字 · master | music | sfx | voice
class_name McInput
var is_touch: bool                                    # 当前设备档，按最近一次输入类型自动切换
func register_action(name: StringName, bindings: Array[InputEvent], touch_button := false, icon: Texture2D = null) -> void  # 仅 _setup 期；touch_button → 出现在触屏皮肤动作栏
func is_pressed(action: StringName) -> bool · func just_pressed(action: StringName) -> bool  # 语义动作：move_forward/back/left/right · jump · sneak · sprint · attack · use · drop · inventory · hotbar_1…9 · pause · perspective · debug
func look_delta() -> Vector2 · func move_vector() -> Vector2  # 视角增量 px（读走清零，唯一消费者 = McPlayer 每刻首帧 × rule look_sens；票 R2-01）· 移动向量（摇杆 / WASD 已归一，长度 ≤ 1）
signal action_pressed(action: StringName) · signal action_released(action: StringName)
```
- **声音**：Web 默认 Sample 模式，每条流首播在主线程整段解码（3 s ≈ 1 MB）→ 引擎在"开始"手势后把 ≤ 1 s 的短音效各预热一次（音量 0）；同时发声 ≤ 8（触屏）/ 12（桌面），同类冷却窗内不重复；脚步走单 `AudioStreamPolyphonic`；BGM 每首 ≤ 60 s、≤ 4 首。**Godot 版实装（v0.1.17）**：独立 `AudioBusLayout`（Master / music / sfx / voice，`set_volume` 分总线调音，数值基线走 `rule` 键 `audio_bus_base`）；事件池带前缀冷却 / 增益、按空间位置的冷却去重、3D 衰减、满员时抢最旧声部；BGM 导演做歌单轮播 + 随机曲间留白 + 切歌交叉淡化 + 语音闪避；引擎触发器覆盖脚步 / 挖掘敲击 / 进食饮水 / 水花划水 / 攻击拉弓盾挡 / 开关门箱 / 天气雨雷 / 生物环境音。vanilla 曲库 8 首、单曲最长 160 s、每情绪 ≤ 4 首——超出上面面向 Web 的「每首 ≤ 60 s、≤ 4 首」预算，取舍与事件词表见 [audio-system](audio-system.md)。语音缺失 / 解码失败 / 手势前调用 → `failed`，不静默。**输入**：玩法只读动作名，不知道设备；失焦 / 后台 / 暂停 / 开屏清保持键；`emulate_mouse_from_touch` 留给 UI 按钮，世界层吃原始触摸（未被 GUI 消费时）。**`is_touch` 预热**（v0.1.8）：`_ready` 时 `DisplayServer.is_touchscreen_available()` 为真即置 `is_touch`（Web iPad 首次触摸前自动选皮即对）。**触控手势 → 动作表**（v0.1.8，仅皮肤 `touch = true` 时生效；阈值全为 `rule`，零包缺省 0 = 无映射）：

| 手势 | 动作 | 口径 |
|---|---|---|
| 左下 D-pad（4 / 8 向）或摇杆拖动 | `move_vector()` | D-pad 按位相加 / 摇杆 (pos − center) / radius 钳 1；`_touch_mode` 下 `move_vector()` 回触摸向量 |
| 右半屏拖动（非控件区） | `look_delta()` | 相对位移 × `rule("touch_look_sens")` |
| 点按（≤ `tap_ticks` 且位移 < `tap_dist`） | `use`（just_pressed 一帧） | `rule("touch_classic_tap")` 真 = 经典模式，点按 = `attack`（§6.3"模式可切"） |
| 长按（≥ `hold_ticks` 且静止） | `attack` 按住（连挖）→ 松手 release | `is_pressed(&"attack")` 在 `_touch_mode` 读触摸态 |
| 双击前推（≤ `double_tap_ticks` 内两次） | `sprint` 按住直到松开前推 | — |
| 跳跃 / 潜行 / 物品栏 / 暂停钮 + 动作栏（`touch_button` 动作） | `jump` / `sneak`（切换钮）/ `inventory` / `pause` / 对应动作 just_pressed | 控件 `button_down / button_up` → 引擎内部 `_touch_set`，按下沿发 `action_pressed` |
| 快捷栏槽点按 | `hotbar_1…9` just_pressed | `hotbar_base` 槽 `gui_input`（桌面鼠标点击同样生效） |
| 多指并行 | 第二指忽略 | 只取 `index 0` 为移动 / 视角主指 |
- **不可做**：包内原生 `Input.*`（T2 用词边界 `(?<![A-Za-z_])Input\.`，`Mc.input.register_action` 合法——R-06）/ `InputEventMouseButton` / `set_input_as_handled` / 改 ProjectSettings 输入表 / `_input` 读触屏；自建 `AudioStreamPlayer*` / `AudioServer`。
### 3.10 McEvents — 事件总线（`Mc.events`）
```gdscript
func on(event: StringName, handler: Callable) -> int · func once(event: StringName, handler: Callable) -> int  # 订阅，返回订阅 id
func off(subscription_id: int) -> void · func off_all(owner: Object) -> void  # 退订 · `Mc.packs.unload` 时按包入口对象自动调用
func emit(event: StringName, args: Array = []) -> void  # 第三层自定义事件，名须带包前缀 `myth:round_won`
```
| 事件 | 载荷 `args`（括号内为类型；T4 对每行做一次类型化断言——S-07） | 何时（都在 tick 内同步派发） |
|---|---|---|
| `block_edited` · `block_broken` | `[pos: Vector3i, old: McBlockState, new: McBlockState, cause: StringName]` · `[pos, state, player\|null]` | 任何 edit 结算后（cause ∈ player_break / player_place / entity / fluid / explosion / pack / moved；`generation` 不入结算队列、不发事件——v0.1.29 改对，此前这里多列了它；VanillaPack 的熔炉逻辑据此重启烧炼计划刻）· player_break 时额外发 |
| `furnace_progress` | `[pos: Vector3i, burn: float, cook: float]` | 熔炉活跃刻每刻 1 次（VanillaPack 熔炉计划刻发；比例 0–1，`burn_max` / `cook_ticks` 为 0 时 0；零包无人发——W5-03 补，2026-12-04）；HUD 熔炉屏按 pos 过滤驱动火焰 / 箭头（零轮询） |
| `entity_spawned` · `entity_died` · `entity_hurt` | `[entity: McEntity]` · `[entity, cause: StringName]`（cause = `source.kind`，票 W8-03 接通） · `[entity, amount: float, source: Dictionary]` | 与实体信号同源，供跨对象订阅；所有 `spawn`（刷怪 / 掉落 / 分裂 / 投射物）同源发 `entity_spawned`（T4 逐名类型化断言，W11-01） |
| `player_changed` · `player_died` · `player_respawned` | `[player, what]` · `[player]` | 与 McPlayer 信号同源 |
| `recipe_crafted` · `item_picked_up` | `[recipe, count]` · `[player, stack]` | 从结果格取走 / 入包成功 |
| `item_damaged` · `item_broke` | `[player, stack_snapshot: McStack, damage: int]` · `[player, item_id: StringName]` | 引擎扣耐久后 / 耗尽即碎时（R-12；快照不可改，玩家 inventory 可改） |
| `world_started` · `world_ended` | `[seed: int, slot: int]` · `[]` | `start_world` 就绪（HUD/指针锁定在此钩起） / `end_world` 完成（存档与卸载已结束）后同步派发（W4-06 补，2026-12-04） |
| `tick` · `phase_changed` | `[n: int]` · `[phase: StringName, time: int]` | 与 `Mc.clock` 同源，给不持有时钟的纯脚本；`phase_changed` 由日相跨越 `day_phases` 阈值时派发（票 W10-01 D9，载荷补 `time = time_of_day`；`Mc.clock` 同名信号仍只有 `phase`） |
| `explosion` | `[center: Vector3, power: float]` | `Mc.world.explode` 结算末尾 1 次（票 W8-02；方块 edit 已入队、实体伤害已完成；HUD / 音效 / 粒子 M2 订阅） |
| `block_group_broken` | `[origin: Vector3i, members: Array[Vector3i], cause: StringName]` | 破坏结算时 `break_group` 钩子返回了非空成员（票 R3-05）：成员格**尚未移除**时发 1 次，随后引擎以同一 cause 移除它们。表现层（整体倒下动画 / 音效）订阅它；玩法结果已定，不可改 |
| `weather_changed` · `lightning_struck` | `[state: StringName, thunder: bool]` · `[pos: Vector3i]` | 天气状态切换（clear / rain / thunder，票 M2-03）· 闪电落点触发（供生物转化 / 表现订阅，票 M2-03） |
| `view_changed` | `[player: McPlayer, mode: int]` | 玩家视角模式切换（0 第一人称 / 1 背向第三人称 / 2 正向第三人称，票 M2-06b） |
| `chat_command` · `gamerule_changed` · `player_slept` | `[sender, raw: String, result: Dictionary]` · `[name: StringName, value: Variant]` · `[player: McPlayer, bed_pos: Vector3i]` | `/` 命令执行回执（M3-06）· 动态 GameRule 变更（M3-06）· 玩家夜晚入睡跳过至黎明（M5-04） |
| `layer_changed` · `advancement_earned` | `[from_layer: StringName, to_layer: StringName]` · `[player: McPlayer\|null, id: StringName]` | 多维度切换完成（M7-01）· 进度解锁（M7-03） |
| `save_loaded` · `save_saved` · `pack_loaded` · `pack_unloaded` | `[slot]` / `[pack_id]` | 加载 / 写入完成 · 包装卸 |
- **订阅规则**：handler 里 `edit` 安全（延后到下一 tick）；不得修改载荷对象（`pos` / `state` / 栈快照；玩家 `inventory` 与实体 `data` **不属于载荷**，handler 可改——VanillaPack 据此在 `block_broken` 外做自己的扣减）；不得递归 emit 同名事件（深度 > 4 推送错误并丢弃）；handler 抛错 → 记录并继续派发，不断总线；订阅必须成对 `off`，或写在包 `_setup` 里靠 `off_all` 自动回收。
- **不可做**：把事件当钩子用（事件不可改结果）；在 handler 里做重活（`tick` 事件 handler > 0.5 ms 应改用计划刻分片）。
### 3.11 McHooks — 策略钩子 / 规则点（`Mc.hooks`）
```gdscript
func set_hook(hook: StringName, handler: Callable, priority := 0) -> int  # 返回句柄；优先级数字小者赢，同级后注册者赢
func reset(handle: int) -> void                       # 撤回一次 set_hook；`Mc.packs.unload` 时按包自动撤回
func get_hook(hook: StringName) -> Callable             # 当前赢家（无 → 空 Callable），用来"在原版之上再包一层"——直接 .call（`invoke` 已删，S-18）
```
| 钩子 | 签名 | 引擎缺省（零包） | VanillaPack 注册的 = 原版规则 |
|---|---|---|---|
| `rule` | `(name: StringName, default: Variant) -> Variant` | 返回 default（零包无数值） | **一次注册的数值表**（R-02）——**398 键**（v0.1.17 实测 2026-12-14 = `packs/vanilla/rules/rules.json` 顶层 432 − 34 个 `_source*` 元键，其中含音频段 29；下列 v0.1.13 / v0.1.8 数字与构成为历史口径，其后各票新增的键未逐一回填本行：v0.1.13 时 177；v0.1.8 实测 176 = `packs/vanilla/rules/rules.json` 顶层 191 − 15 个 `_source*` 元键，票 R3-05 +1 `tree_fall_seconds`；构成 = 既有 100〔26 + 74〕+ W9 被动段 29 + W10-02 触控 6〔`tap_ticks` `hold_ticks` `tap_dist` `double_tap_ticks` `touch_look_sens` `touch_classic_tap`〕+ 引擎结构键由 vanilla 落值 41〔`gravity` … `autosave_interval_ticks`〕；计划估 139 未计结构键，偏差记 W11-01 票尾）。26 既有：`exhaustion`（疲劳表 14 项）· `exhaustion_threshold` · `natural_regeneration` · `regen_hunger_min` · `regen_ticks` · `regen_fast_ticks` · `regen_fast_cap` · `starve_damage_interval_ticks` · `starve_min_health` · `sprint_hunger_min` · `invulnerable_ticks` · `eat_ticks` · `eat_slow_mult` · `drown_damage_ticks` · `drown_damage` · `death_xp_per_level` · `death_xp_cap` · `respawn_saturation` · `keep_inventory` · `water_drag` · `water_sprint_drag` · `water_gravity` · `water_accel` · `water_swim_up` · `player_hitbox_swim` · `do_daylight_cycle`（+ 既有 `air_max_ticks` / `xp_level_curve` / `daylight_curve` / `day_ticks` 等）；新增 74（W7–8，逐名）：刷怪段 `spawn_min_dist` · `spawn_max_dist` · `mob_cap` · `spawn_max_sky_light` · `spawn_sky_roll_max` · `spawn_table` · `spawn_table_extra` · `spawn_pack_spread` · `despawn_far_dist` · `despawn_near_dist` · `despawn_idle_ticks` · `despawn_chance` · `daylight_burn_sky_light` · `fire_damage_ticks` · `fire_damage`；goal 参数段 `wander_interval` · `wander_dist` · `look_distance` · `panic_speed_mult` · `follow_speed_mult` · `ranged_keep_dist` · `ranged_cooldown` · `skeleton_melee_dist` · `spider_hostile_sky_light` · `leap_vertical`；表现段 `limb_swing_amp` · `limb_swing_per_block` · `hurt_flash_ticks` · `death_anim_ticks`；敌对 / 战斗段 `mob_attack` · `mob_attack_speed` · `melee_reach_pad` · `arrow_speed` · `arrow_damage` · `arrow_stuck_ticks` · `arrow_life_ticks` · `projectile_gravity` · `projectile_drag` · `knockback` · `sprint_knockback_bonus` · `crit_charge_mult` · `crit_multiplier` · `hand_attack_speed` · `hand_attack_damage` · `attack_cooldown` · `mob_xp`；爆炸 / 敌对特化段 `creeper_trigger_dist` · `creeper_abort_dist` · `creeper_fuse_ticks` · `creeper_swell_scale` · `creeper_power` · `swell_flash_period` · `explosion_damage` · `explosion_knockback` · `explosion_resist_cutoff` · `explosion_occlusion_mult` · `explosion_drop_chance` · `difficulty_scale` · `spider_leap_dist` · `spider_leap_cooldown` · `leap_horizontal` · `enderman_teleport_range` · `enderman_teleport_cooldown` · `night_factor_max` · `potion_speed` · `potion_damage` · `potion_splash_radius` · `witch_throw_cooldown` · `slime_jump_interval` · `slime_jump_velocity` · `slime_jump_speed` · `phantom_dive_speed_mult` · `phantom_dive_cooldown` · `creaking_teleport_range` · `creaking_teleport_cooldown`；音频段 29（v0.1.17，`rule_defaults` 同步带零包缺省、vanilla 落值）：`audio_max_polyphony_touch` · `audio_max_polyphony_desktop` · `audio_cooldown_ticks` · `audio_cooldowns` · `audio_gain` · `audio_bus_base` · `audio_pitch_jitter` · `audio_3d_unit_size` · `audio_3d_max_distance` · `audio_step_distance` · `audio_swim_distance` · `audio_splash_fall` · `audio_dig_hit_ticks` · `audio_eat_bite_ticks` · `audio_ambient_scan_ticks` · `audio_ambient_min_ticks` · `audio_ambient_max_ticks` · `audio_ambient_radius` · `audio_baby_pitch` · `audio_birds_chance` · `audio_bgm_first_min_ticks` · `audio_bgm_first_max_ticks` · `audio_bgm_gap_min_ticks` · `audio_bgm_gap_max_ticks` · `audio_bgm_fade_in_sec` · `audio_bgm_crossfade_sec` · `audio_duck_level` · `audio_duck_sec` · `audio_unduck_sec`；生存闭环段 22（v0.1.20）：`potion_splash_falloff` · `potion_container_item` · `brewing_fuel_item` · `absorption_max` · `invisibility_see_range` · `crop_light_min` · `crop_data_age_max` · `farmland_revert_block` · `bed_tag` · `bed_sleep_denied_not_night` · `bed_sleep_denied_hostile_nearby` · `enchant_smite_per_level` · `enchant_smite_targets` · `enchant_fire_aspect_ticks` · `enchant_knockback_bonus` · `enchant_power_step` · `enchant_infinity_needs_arrow` · `enchant_feather_falling_epf` · `enchant_mending_per_xp`，另 3 个只由 VanillaPack 读：`tillable_blocks` · `crop_soils` · `enchant_efficiency_base`；红石刻循环段 10（v0.1.21）：`redstone_updates_per_tick` · `redstone_observer_delay_ticks` · `redstone_observer_pulse_ticks` · `redstone_pistons` · `redstone_piston_head` · `piston_immovable_blocks` · `redstone_containers` · `redstone_rails` · `minecart_push_speed` · `minecart_off_rail_gravity`；多维度与传送门段 13：`portal_frame_tags` · `portal_block` · `portal_frame_block` · `portal_igniter_item` · `portal_links` · `portal_stay_ticks` · `portal_cooldown_ticks` · `portal_search_radius` · `end_portal_frame_tag` · `end_portal_block` · `end_portal_layer` · `end_entry` · `advancement_layer_stats`；鞘翅与 Boss 段 4：`elytra_item` · `elytra_boost_item` · `elytra_max_sink` · `bosses`；袭击段 5：`raid_bad_omen_effect` · `raid_bad_omen_ticks` · `raid_trigger_radius` · `raid_step_ticks` · `raid_captain_chance`；HUD 与开门段 7（v0.1.22）：`hud_hurt_flash_ticks` · `camera_fov` · `sprint_fov_add` · `fov_lerp` · `chat_log_ticks` · `chat_history_max` · `door_opener_entities`，另 `status_effects` 每项新增可选子键 `color: [r, g, b]`；存档可靠性段 4（v0.1.23）：`save_retry_ticks`（列卸载写失败后的重试间隔与失败提示的节流，刻）· `save_failed_message` · `save_enter_failed_message` · `save_damaged_label`（三句文案，缺省空串 = 引擎英文回落）；未知名返回 default 并记录 |
| `use_block` | `(pos: Vector3i, state: McBlockState, player, tool: McStack) -> bool` | `false`（无交互） | 门 / 点火 / 告示牌；返回 true = 已消费本次"使用"。**容器开屏不经过它**：引擎先查 `def.screen`，非空即 `Mc.hud.open(screen)` + `bind(Mc.world.get_container(pos))`（R-01） |
| `damage_amount` | `(target, amount: float, source: Dictionary) -> float` | 原样返回 | 盔甲减伤公式、难度缩放；儿童包：`source.kind == "fall"` → 0 |
| `exhaustion` | `(amount: float, action: StringName, player) -> float` | 0（零包不累加） | 查 `rule("exhaustion")` 表原样返回；儿童包 → 0（整体关饥饿） |
| `break_ticks` | `(state, tool: McStack, ctx: Dictionary) -> int` | `hardness × 20`（−1 不可破、0 瞬破） | 完整公式：工具速度 / 急迫 / 水下 ÷5 / 空中 ÷5 / 挖掘疲劳 / canHarvest ÷100 |
| `block_drops` | `(state, tool: McStack, cause: StringName) -> Array[McStack]` | `[自身物品]` | 掉落表 + 工具等级 + 时运；`cause == "explosion"` 时按 `rule("explosion_drop_chance")` 抽签（R-10） |
| `entity_drops` | `(entity, ctx: Dictionary) -> Array[McStack]` | 按 `def.loot` 掷 | 掉落表 + 抢夺 + 最近伤害来源 |
| `xp_reward` | `(source, ctx) -> int`（source = 实体 **或** `{block: pos, state}`） | 0 | 原版每怪经验 + 矿石经验（煤矿 0–2，方块破坏走 block 分支） |
| `can_spawn` | `(def: McEntityDef, pos: Vector3, ctx) -> bool` | **false**（零包不刷怪） | 亮度（方块光 0 且有效天光 ≤ 7）/ 24–128 格 / 空间 / 类别上限 70·10·15·5 / 被动草地（阈值全查 `rule`） |
| `can_edit` | `(kind: StringName, pos: Vector3i, state: McBlockState, player: McPlayer\|null) -> bool` | `true` | `true`；儿童包：禁放 TNT、禁拆家。`state` = `kind == "player_place"` 时为**将放置的新状态**，其余 kind 为**被替换的旧状态**（W5 修订 R2：此前第 3 参恒传旧状态、第 4 参误传 McBlockState）；`player` = `Mc.game.player`（无世界时 null） |
| `death_penalty` | `(player) -> Dictionary` | `{drop_inventory: true, xp: 1.0}` | 同缺省；儿童包 → `{false, 0.0}` |
| `break_group` | `(pos: Vector3i, state: McBlockState, cause: StringName) -> Array[Vector3i]` | `[]`（只少被破坏的那一格） | 「这一格正被破坏时，还有哪些格属于同一物件」（票 R3-05 整体性物件）。cause ∈ player_break / entity / explosion 时在结算处咨询；返回的成员格里当前非空气且已加载的，引擎先发 `block_group_broken`，再以同一 cause 逐格 `edit` 为空气——**掉落逐格照常**（各走一次 `block_drops`，工具沿用触发格的手持）；整件只扣一次耐久、一次疲劳、发一次 `block_broken`。成员格不再触发本钩子。VanillaPack：所有树种的树干原木（`trees_biomes.gd` 的 7 个树种：橡树 / 白桦 / 云杉 / 丛林树 / 金合欢 / 深色橡树 / 苍白橡树，经 `trees_biomes.tree_positions_for` + `tree_cells` 按 seed 重算；以及 plains 档 `trees_oak.gd` 的橡树）→ 该树当前仍是树干（树干位只认该树种原木）或树叶（树叶位只认该树种树叶）的格；按结构识别：树苗长出的橡树（`_grow_oak` 模板：树干高 4–6 + 模板树叶 ≥ 8 格，被换掉的原木/树叶格不随倒）与仙人掌 / 竹子（被砍格上下连续同种方块列，被换掉的格隔断列；`cause = entity` 的支撑脱落不扩张）；其余 `[]`。handler 须纯且快（不 `edit`） |
| `random_tick` | `(pos: Vector3i, state: McBlockState) -> void` | 无动作（零包 `random_tick_speed = 0` 不采样） | 随机刻采样命中非空气方块时调用（票 M3-03）：草蔓延/退化、树苗生长、作物/火等 |
| `neighbor_update` | `(pos: Vector3i, state: McBlockState, from_pos: Vector3i, from_state: McBlockState) -> void` | 无动作 | 相邻方块变动后下一刻在完成附着支撑检查后调用（票 M3-03）：沙/砾石重力检测、红石、门等 |
| `use_item` | `(player: McPlayer, stack: McStack, hit: McRayHit) -> bool` | `false`（不消费） | 右键未由容器开屏或 `use_block` 消费时调用（票 M3-05）：打火石生火、水/岩浆桶、投掷物等；返回 `true` 阻止后续放块 |
| `use_item_release` | `(player: McPlayer, stack: McStack, charge_ticks: int) -> bool` | `false` | 长按右键蓄力松开时调用（票 M3-05）：弓箭、三叉戟等 |
| `use_entity` | `(player: McPlayer, entity: McEntity, stack: McStack) -> bool` | `false`（不消费） | 右键命中实体时优先调用（票 M3-05）：喂食、驯服、交易、剪毛、骑乘等；返回 `true` 消费本次右键 |
- **`ctx` 键表**（S-07，T4 逐钩子类型化断言）：`break_ticks.ctx = {is_underwater: bool, is_on_ground: bool, haste: int, mining_fatigue: int}` · `entity_drops.ctx = {last_attacker: McEntity|McPlayer|null, looting_level: int, cause: StringName, burning: bool}`（票 W9-04 +`burning`：着火死亡 → 熟肉；`_DEFAULTS`/引擎写入点以 W9-04 落地为准，T4 落了则断 bool）· `xp_reward.ctx = {attacker, tool: McStack}`（source = 实体或 `{block: pos, state}`；实测引擎实体分支传 `{entity}`，T4 两形皆收）· `can_spawn.ctx = {category_count: int, block_light: int, sky_light: int, is_surface: bool, biome: StringName, chunk_count: int, ground: StringName}`（票 W8-04 补 `chunk_count`：上限折算用的已加载区块数；票 W9-04 +`ground`：脚下方块 id，被动"只刷草方块"判据；票 R2-10 +`from_generation: bool`：**只在**地形生成动物群路径出现且为 true，VanillaPack 据此跳过类别上限门，周期性刷新的 ctx 不带此键——包侧用 `ctx.get("from_generation", false)` 读）。
- **契约**：引擎在决策点调用**唯一赢家**，不做责任链——要组合就用 `get_hook()` 取当前赢家、在自己的 handler 里先调它再改结果。handler 必须纯且快（不 `edit`、不 `await`）；抛错 → 该次回落引擎缺省并记录。`source: Dictionary` 固定键 `kind`（fall / lava / fire / drowning / attack / explosion / suffocation / void / starvation）+ `attacker`（实体或 null）。**原版 = 缺省实现**：VanillaPack 的 `_setup` 就是上表右列的 12 次 `Mc.hooks.set_hook`（10 条规则钩子 + `break_group` + 1 个 `rule` 数值表 handler）——儿童化 = 另一个包用更高优先级覆盖其中几条（或只覆盖 `rule` 里的几个键），其余原版规则不动。
- **不可做**：用钩子做通知（无返回值的逻辑用事件）；在一个 handler 里改另一个钩子；缓存跨 tick 的可变状态（状态放实体 `data` 或包自己的节点）。
### 3.12 McPacks — 内容包格式
```gdscript
class_name McPacks extends Node                        # Mc.packs
func load(pack_dir: String) -> bool                   # 读 manifest.json → 依赖拓扑序 → 自动登记 data 清单 → 实例化入口 → _setup；已加载 → false
func unload(id: StringName) -> bool                   # 回滚该包全部注册（方块 / 物品 / 配方 / 实体 def / 生成规则 / 皮肤 / 音图 / 存档片段）→ _teardown；钩子与事件订阅由包 `_teardown` 自行 `reset` / `off_all`（实测口径，v0.1.8：引擎只自动回滚登记表类注册）
func has(id: StringName) -> bool · func list() -> Array[StringName]  # 按加载序
signal pack_loaded(id: StringName) · signal pack_unloaded(id: StringName)
class_name McPack extends RefCounted                  # 包入口脚本继承它（可无入口 = 纯数据包）
var id: StringName · var dir: String                  # = manifest.id · 包根目录，用来 load 自己的场景 / 贴图 / 音频
func _setup() -> void · func _teardown() -> void      # 覆写：_setup 内的一切注册自动归属本包、卸载自动回滚 · _teardown 只清自己 new 出来的非注册资源
```
manifest 示例（vanilla）：`{"id":"vanilla","version":"1.21.4","api":"0.1","priority":-1000,"depends":[],"entry":"vanilla_pack.gd","data":{"blocks":"blocks/**/*.tres","items":"items/**/*.tres","recipes":"recipes/**/*.tres","entities":"entities/**/*.tres"},"skins":["hud/java_desktop/skin.tres","hud/bedrock_touch/skin.tres"],"sounds":"sounds/sounds.json"}`
- **`data.entities`（v0.1.8 落地，票 W11-01 G1）**：`entities/**/*.tres` → `McEntityDef` 逐个 `Mc.entities.register`，归属本包、卸包自动回滚（def 摘除后 `spawn` 回 null；**该包 def 的存活实体一并 `despawn(false)`**——"def 缺失冻结"未实装，记 §6 T7）。注册窗口与其它注册表同口径：`Mc.packs` 登记期内（含世界已有列时再 `load`）放行，窗口外运行期注册拒绝。皮肤随包（G2，§3.8）。
- **格式与序**：`res://packs/<id>/manifest.json` + 数据（`.tres`，导出自动转二进制——导出预设须显式勾选"文本资源转二进制"，F10b 默认开，S-17）+ 可选入口脚本 + 皮肤 + 音图；`data` glob 由 `Mc.packs` 自动登记——**纯数据包零脚本**；glob 的值也可指向**单个打包表资源**（`Array[Resource]`，千级 `.tres` 合并为一个文件，S-17）；`api` 不符 → 拒绝加载。`depends` 拓扑序 → `priority` 升序 → id；vanilla `-1000` 永远第 0 个；依赖缺失 / 成环 → 整包不加载（无半加载态）。**热重载边界**：`unload + load` 只保证注册表回滚重放，不保证已生成世界一致：未再注册的方块 id 渲染为占位格、存档保留原 id、重注册即恢复；def 缺失的实体冻结不 tick；指向已卸载包的计划刻被取消；皮肤缺失回落 `mc_bare`；容器方块随其 def 一起回滚（容器内容保留在存档片段，重注册即恢复）。
- **VanillaPack（第 0 号包）清单结构**：`manifest.json`（如上，`data` 另含 `rules`）· `vanilla_pack.gd`（`extends McPack`，`_setup` = 12 次钩子注册 + 生成规则注册 + **容器逻辑**：熔炉燃料 / 进度 / 经验 / `lit` 翻转 = 订阅 `block_edited` + `Mc.clock.schedule`，进度存自己的存档片段；工作台 3×3 = HUD `crafting` 基场景调 `Mc.recipes.match`；箱子 = 纯容器，R-01）· `blocks/ items/ recipes/ entities/ rules/`（minecraft-data `pc/1.21.4` + client.jar `data/` 离线预烘；食物 / 工具 / 燃料 / 硬度 / 移速取 minecraft-data + wiki，jar 1.21.4 无 item 数据；`rules` = `rule` 数值表）· `gen/`（terrain / caves / ores / trees `extends McGenerator`——**相似地形，不承诺复刻 1.21 真实生成器**，P-14）· `structures/`（原版 `.nbt` 结构模板的离线烘焙 JSON，v0.1.19）· `hud/java_desktop/ hud/bedrock_touch/` · `lang/`（`.translation`）· `sounds/sounds.json` + `textures/`（atlas）。
- **不可做**：包目录外写文件；`load()` 时改世界（只能 `_setup` 注册）；两个包注册同一 id（后者报错忽略，覆盖意图靠 `depends` + 钩子优先级表达）。
### 3.13 数据与值类型（定义载体；字段一行一类，紧凑签名）

| 类 | 字段 / 方法 | 契约 |
|---|---|---|
| McBlockDef `extends Resource` | `id: StringName` · `properties: Dictionary` · `tags: Array[StringName]` · `hardness: float` · `blast_resistance: float` · `light_opacity: int` · `light_emission: int` · `light_emission_lit: int` · `is_fluid: bool` · `is_replaceable: bool` · `support: StringName` · `hitbox: String` · `render_kind: StringName` · `visual: PackedScene` · `variants: Array[Dictionary]` · `tint: bool` · `inventory_size: int` · `screen: StringName` · `sound_group: StringName` · `cull_self: bool` | id 命名空间:路径；properties = 属性名 → 允许值数组（首个缺省）；hardness −1 不可破 / 0 瞬破；blast_resistance 原版爆炸抗性（爆炸射线按 `(blast_resistance+0.3)×0.3` 折减，R-10）；opacity 15 = 全挡（M1 水写 1，V#48；M2 定向不透明度前须改为按状态，S-23）；light_emission_lit ≥ 0 时 `lit=true` 用它（熔炉烧炼 13），−1 = 不区分（R-11）；support ∈ none/floor/ceiling/`side_<facing>`，失效 → 1 刻后掉落；hitbox ∈ full/none/原版 collisionShapes 键，或 **`decal:<形状>`**（v0.1.21）= 贴片：按 `block_shapes` 出子盒、可选中可射线命中，但不进碰撞体、寻路当空格（铁轨、红石线、拉杆、按钮、传送门、活塞头）；render_kind ∈ cube/cross/box/custom/none（cross = 两交叉面网格器输入：火把 / 花；custom = visual 内 MeshInstance3D 直接烘：楼梯 / 门；**box**（票 R3-08）= 比方块小一圈的不透明盒体（水平缩进 1/16、高 14/16、贴地），各面取 top / side / bottom / front 槽位贴图且 UV 内缩到贴图内容区；自身六面永远出、邻居不因它剔面、不产生 AO；碰撞仍按 `hitbox`；首例 = VanillaPack 箱子）；visual = 缺省状态模型，variants = [{props 子集, scene}] 属性全匹配者优先（facing / half / axis / lit）；**双格方块（v0.1.20）**：`properties.half` 的取值含 `lower / upper` = 竖向两格（上格以下格为支撑，不再要求自己脚下实心），含 `foot / head` = 沿 `facing` 的横向两格（头 = 脚 + 朝向）；玩家放置一次写两格（第二格也要可替换、无实体阻挡，横向时两格各自要有支撑），拆任一半时另一半以 `pack` 原因一并移除且不结算掉落；带 `foot / head` 的方块放置时朝向取玩家视线，其余带 `facing` 的取视线反向。**状态贴图（v0.1.20）**：方块图集映射（材质 meta `atlas_map`）的条目可带 `states: {"属性=值": {槽位: 矩形}}`（多条件逗号分隔，取全部命中且条件最多的一条覆盖 top / side / bottom / front / cross 槽位）；`front` 槽落在 `facing` 面，`axis x / z` 的端面贴图挪到对应两端；tint = 顶点色乘 grass/foliage colormap（草 / 叶）；inventory_size > 0 = 容器方块（熔炉 3 / 箱子 27），`get_container` 据此建 McInventory；screen = 交互打开的 HUD 组件 id（空 = 不开屏，走 `use_block` 钩子）；sound_group ∈ stone/wood/grass/gravel/sand/glass/cloth/snow；**cull_self**（票 R2-04）= 同类相邻是否剔共享面，缺省 true（实心方块口径），false = 分层方块：两个 cull_self=false 的 cube 相邻时各自的面照画（Java 精致图形树叶叶|叶六面全画；快速图形才互剔），对其他方块的遮挡 / AO / 光照不变，值住包（VanillaPack oak_leaves）。**顶点契约**（COLOR.r 方块光 / COLOR.g 几何天光 / COLOR.b AO / COLOR.a tint 标记 / UV 图集）公开在 `public/VERTEX_CONTRACT.md`（§5） |
| McItemDef `extends Resource` | `id` · `max_stack: int` · `food: Vector2` · `tool: Dictionary` · `durability: int` · `visual: PackedScene` · `tags` · `place_block: StringName` · `icon: Texture2D` | max_stack 缺省 64（工具 1、雪球 / 蛋 16）；food = (hunger, saturation)，ZERO = 非食物（进食 tick = `rule("eat_ticks")`）；tool = {type, tier 0–4, speed, attack_damage, attack_speed}，空 = 非工具；durability 0 = 不坏，> 0 时引擎在可采集破坏 / 命中实体时给栈 `data.damage` +1、达值即碎（R-12 机制）；HUD 图标离线从 visual 烘；place_block 空 = 非方块物品；显示名走 `TranslationServer` 键 `item.minecraft.<id>`（S-16）；icon = HUD 2D 图标（W3-04，M1 平面近似） |
| McRecipe `extends Resource` | `kind: StringName` · `pattern: PackedStringArray` · `key: Dictionary` · `ingredients: Array[StringName]` · `result_id: StringName` · `result_count: int` · `input: StringName` · `xp: float` · `burn_ticks: int` · `cook_ticks: int` | kind ∈ CRAFT_SHAPED/CRAFT_SHAPELESS/SMELT/FUEL；pattern 如 ["PPP",".S.",".S."]；key = 字符 → 物品 id 或 "#tag"；ingredients = 多重集；.tres 不嵌对象，注册时转 McStack；SMELT 用 result_id/xp/**cook_ticks**（原版 200 来自数据而非引擎常量，R-02），FUEL 用 input/burn_ticks |
| McEntityDef `extends Resource` | `id` · `kind: StringName` · `physics_kind: StringName` · `category: StringName` · `max_health: float` · `move_speed: float` · `follow_range: float` · `hitbox: Vector2` · `goals: Array[Dictionary]` · `visual: PackedScene` · `loot: Array[Dictionary]` · `burns_in_daylight: bool` · `despawns: bool` · `spawn_group: Vector2i` | kind ∈ mob/item/xp_orb/projectile/falling_block/tnt（掉落物 = kind item 携带一个栈，不再是隐式特判，S-01；`item` / `xp_orb` 只被存活的 `Mc.game.player` 拾取，已死亡未重生时不拾取，v0.1.26）；physics_kind ∈ character（CharacterBody3D 重力）/ flyer（无重力，velocity 直接写：蝙蝠 / 蜜蜂 / 鹦鹉 / 幻翼）/ ballistic（`launch` 后引擎积分：箭 / 药水 / 投掷物，`data.gravity` 可覆盖缺省重力）/ static（R-10）/ **`rail`**（v0.1.21：矿车——脚下是铁轨时速度约束在铁轨轴向并按 `step_minecart` 积分，脱轨按 `minecart_off_rail_gravity` 下落，可骑乘）——**无 `swim` 值**：水生由 `category == aquatic` 判定（引擎 `_integrate` 按类别切水中积分），`Swim` 是 goal 名不是 physics_kind（v0.1.8 注）；category ∈ hostile/passive/ambient/aquatic/misc；move_speed 格/tick（僵尸 0.23、牛 0.2，数据）；follow_range = `can_see` 与索敌最大距离（僵尸 35，S-01）；hitbox 宽×高；goals = [{goal: McGoal 子资源（模板，spawn 时按脚本复制 + 拷贝 @export 参数）, priority: int 小者先}]；visual 根含 AnimationPlayer（walk/idle/hurt/death），空 = 纯逻辑实体；loot = [{item, min, max, chance}]，缺省 entity_drops 读它；despawns 敌对 true、动物 false；spawn_group = 群体大小 min–max（刷怪引擎按 def 读，零包缺省 (1,1) 非原版数） |
| McGenerator `extends RefCounted` | `stage: StringName` · `priority: int` · `apply(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> void` | stage ∈ terrain/carve/surface/decorate/structure，同 stage 小者先；apply **只写本区块**（fill / edit）。**跨界契约（R-09）**：decorate / structure 阶段须按 (seed, 规则 id) 对 ±1 区块邻域内的特征做确定性计算，只应用落在本区块的部分；写邻区块禁止（引擎对邻区块 edit 返回 false 并记录）。合格 = 同 seed 两次生成逐字节相同 + 边界树完整（T4 / 规格书 SP-4）。rng 按 (seed, chunk_pos, 规则 id) 派生，确定性。**可选分片协议（票 R2-13）**：生成器可另实现 `apply_step(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator, state: Dictionary) -> bool`——每调一次做一个自然单元，真 = 没做完（引擎在此时可让出到下一帧），假 = 做完；`state` 是本生成器自有的进度字典，引擎在每个生成器开始前清空；rng 的调用顺序须与一次性执行相同。有 `apply_step` 时引擎只调它，没有就整体调 `apply`；`apply` 的契约不变（进场期 / 不切片时引擎也可能直接走可续路径但不让出，结果相同）。**可选印章协议（v0.1.19）**：生成器可另实现 `stamps(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> Array`——返回一组结构印章请求（字典数组，字段见 engine-modules「结构模板引擎」一节），引擎在本生成器的 `apply_step` / `apply` 之前交给结构引擎，按固定原点、旋转 0–3、镜像把离线烘焙的模板盖进世界并按区块裁剪。请求须只由 (seed, 区块坐标) 确定：同一结构对每个相邻区块返回同一份请求，引擎保证每个区块只写自己那一列，拼合无接缝；生成期写邻区块同样被拒。鸭子类型，与 `apply_step` 同为可选协议，`McGenerator` 的 3 个成员不变 |
| McHudSkin `extends Resource` | `id: StringName` · `scenes: Dictionary` · `touch: bool` | scenes = 组件 id → PackedScene（须继承引擎基场景）；touch = 触屏皮肤，引擎按 `Mc.input.is_touch` 自动选 |
| McStack `extends RefCounted` | `item_id: StringName` · `count: int` · `data: Dictionary` · `is_empty() -> bool` · `can_merge(other: McStack) -> bool` · `with_count(n: int) -> McStack` | 值语义；data = 附魔 / 包自定义 + **保留键 `damage: int`**（引擎解释：耐久扣减，R-12；其余键引擎不解释）；can_merge ⇔ 同 id、同 data、count 之和 ≤ max_stack；with_count 返回新栈 |
| McInventory `extends RefCounted` | `size: int` · `get_slot(i: int) -> McStack` · `set_slot(i: int, stack: McStack) -> void` · `add(stack: McStack) -> int` · `remove(id: StringName, n: int) -> int` · `count_of(id: StringName) -> int` · `signal changed` | 玩家 / 箱子 / 熔炉 / 合成格共用；set 越界 → 推送错误并忽略；add 先叠后空格，返回未放入数；remove 返回实际移除数；changed 是唯一通知口 |
| McBlockState `extends RefCounted` | `def_id: StringName` · `props: Dictionary` · `def() -> McBlockDef` · `get_prop(name: StringName) -> Variant` · `with(props: Dictionary) -> McBlockState` · `is_air() -> bool` | 值语义；props 只存与缺省不同的属性，值一律是 `properties` 允许表里的规范值（v0.1.20：传 `StringName` 也存回表里的 `String`，下游 `is String` 判断不再落空）；get_prop 含缺省值，未声明 → null；with 返回新状态 |
| McRayHit `extends RefCounted` | `position: Vector3` · `normal: Vector3` · `block_pos: Vector3i` · `block: McBlockState` · `entity: McEntity` · `is_fluid: bool` · `hit_kind: StringName` | block 为空气 = 未命中方块；entity null = 未命中实体；is_fluid = 命中流体面；hit_kind ∈ block / entity / fluid / none——`look_target` 合并 DDA 4.5 与原生 3.0 两条射线后标明来源（R-04） |

- 值类型全部值语义（`with_*` 返回新对象，钩子可写成纯函数）；定义里不许有行为。**不可做**：给数据 Resource 写 `_init` 之外的逻辑；用 Dictionary 替代 `McStack / McBlockState` 在包间传递。

## 4. 内容包作者指南

四个走查只用公开 API。示例包 `myth` 依赖 `vanilla`（其 `_setup` 在 vanilla 之后运行）；包内脚本类名**不得**以 `Mc` 开头。
### 4.1 加一种怪（实体定义 + 自定义行为）
```
res://packs/myth/manifest.json             {"id":"myth","api":"0.1","depends":["vanilla"],"entry":"myth_pack.gd","data":{"entities":"entities/**/*.tres"}}
res://packs/myth/entities/math_golem.tres  McEntityDef：id=myth:math_golem · kind=mob · physics_kind=character · category=hostile · max_health=30 · follow_range=16 · hitbox=(0.9,2.4) · visual=res://packs/myth/models/math_golem.glb
                                            goals=[{goal:<GolemAttack 子资源>, priority:1}, {goal:<原版 RandomStroll 子资源>, priority:3}]
res://packs/myth/scripts/golem_attack.gd   见下
```
```gdscript
extends McGoal                                   # 作为子资源挂到 goals[0].goal
func _init() -> void: controls = McGoal.MOVE | McGoal.LOOK
func can_start(e: McEntity) -> bool:
	var p := Mc.game.player
	return is_instance_valid(p) and p.health > 0 and e.can_see(p.eye_pos()) and e.global_position.distance_to(p.global_position) < 12.0
func can_continue(e: McEntity) -> bool: return can_start(e)
func tick(e: McEntity) -> void: e.nav_to(Mc.game.player.global_position); e.play_anim("walk")
```
刷怪：原版 `can_spawn` 对未知 def 返回 false，所以在 `myth_pack.gd` 的 `_setup` 里 `Mc.hooks.get_hook("can_spawn")` 取原版赢家、再 `set_hook` 一层"def.id 以 `myth:` 开头 → 只查亮度与距离，其余交给原版"。
### 4.2 加一张配方（纯数据，零脚本）
```
res://packs/myth/items/round_shield.tres    McItemDef：id=myth:round_shield · max_stack=1 · durability=120 · visual=res://packs/myth/models/round_shield.glb
res://packs/myth/recipes/round_shield.tres  McRecipe：kind=CRAFT_SHAPED · pattern=["PIP","ISI","PIP"] · key={P:"#minecraft:planks", I:"minecraft:iron_ingot", S:"minecraft:stick"} · result_id=myth:round_shield
```
manifest 的 `data.items / data.recipes` glob 自动登记；工作台 3×3 放对即出产物，2×2 背包格因形状放不下自动不匹配——平移 / 镜像 / 多重集匹配是引擎机制，包不写一行代码。
### 4.3 加一个 HUD 皮肤（表现层可替换，P2）
```
res://packs/myth/hud/kid/skin.tres          McHudSkin：id=myth:kid · touch=true · scenes={hotbar: hotbar.tscn, health: health.tscn, hunger: hunger.tscn, inventory: inventory.tscn, pause: pause.tscn}
res://packs/myth/hud/kid/hotbar.tscn         继承 res://mc_engine/public/hud/hotbar_base.tscn——只改贴图 / 字号 / 边距 / 安全区；拖拽与触屏长按逻辑来自基场景
```
```gdscript
extends McPack
func _setup() -> void:
	Mc.hud.register_skin(load("res://packs/myth/hud/kid/skin.tres"))
	Mc.hud.set_skin("myth:kid")   # 或在设置页按 Mc.input.is_touch 在 java_desktop / bedrock_touch / myth:kid 间切换
```
未提供的组件自动回落 `mc_bare`；`Mc.hud.set_skin("java_desktop")` 即换回原版，玩法代码不知道皮肤存在。
### 4.4 覆盖一条规则（钩子：原版之上再包一层）
```gdscript
extends McPack
func _setup() -> void:
	var vanilla_damage: Callable = Mc.hooks.get_hook("damage_amount")   # 先取原版赢家（vanilla 已先加载）
	Mc.hooks.set_hook("damage_amount", func(target, amount: float, source: Dictionary) -> float:
		if source.get("kind") == "fall": return 0.0                 # 坠落伤害归零
		return vanilla_damage.call(target, amount, source) if vanilla_damage.is_valid() else amount, -10)  # 优先级 −10 < 0 → 赢
	Mc.hooks.set_hook("exhaustion", func(_amount, _action, _player) -> float: return 0.0, -10)   # 整体关饥饿
	Mc.hooks.set_hook("can_edit", func(kind, _pos, state, _player) -> bool: return state.def_id != "minecraft:tnt" if kind == "player_place" else true, -10)
```
`unload("myth")` 时这三次 `set` 自动撤回、原版规则原样回来——不需要写任何清理代码。
### 4.5 加一个熔炉式容器方块 + 改一个数值（R-01 / R-02 的活体证明：零脚本，TrialPack T4 必含）
```
res://packs/myth/blocks/oven.tres        McBlockDef：id=myth:oven · hardness=3.5 · inventory_size=3 · screen=furnace · light_emission=0 · light_emission_lit=13 · render_kind=custom · variants=[{props:{lit:true}, scene:oven_lit.tscn}]
res://packs/myth/recipes/bake_ore.tres   McRecipe：kind=SMELT · input=myth:raw_ore · result_id=myth:baked_ore · xp=0.7 · cook_ticks=120   ← 烧炼时长是数据
```
VanillaPack 的烧炼循环对**任何** `screen=furnace` 的容器方块生效（读 `smelt_result().cook_ticks` / `fuel_ticks`，写 `get_container(pos)` 与 `lit`），`myth:oven` 不写一行脚本；要改"烧炼多快"只需在自己的 `_setup` 里 `Mc.hooks.set_hook("rule", func(name, d): return {"smelt_xp": 0.7}.get(name, d), -10)`——引擎常量零改动。

## 5. 明确不公开的细节（黑名单）

第三层**永远**不该看到、也不该需要的东西。若某位第三层作者"真的需要"其中一项，先怀疑 API 面：在 §8 登记缺口，由架构师评估加一个公开方法，而不是放开内部。T2 把这张表变成正则禁词；公开签名里若出现任何内部类型名，T1 直接红。

| 域 | 永不公开 |
|---|---|
| 区块存储 | 调色板 / 区段布局 / `PackedByteArray` 索引公式 / 世界高度范围 / 区块表数据结构 / 未加载区块的占位策略 |
| 网格化 | 面剔除与贪婪合并、`ArrayMesh` / `SurfaceTool` 构建、脏区块队列与每帧预算（**顶点格式不再保密**：`public/VERTEX_CONTRACT.md` 公开——`COLOR.r` 方块光 0–1、`COLOR.g` 几何天光 0–15/15、`COLOR.b` AO 0–1、`COLOR.a` tint 标记 0 无 / 1 grass / 2 foliage，`UV` = 图集像素坐标含 ½ 像素内缩；shader 承诺 uniform `atlas: sampler2D` 与 `sky_factor: float`，最终光 = `max(r, g × sky_factor) × b`。换 `block_material` 必须按它读顶点——R-11） |
| 光照 | 双通道数组、BFS 队列与去重、减光反向传播、天光高度图、几何值与时间系数的分离存储 |
| 物理 | 区块碰撞形状的生成 / 更新 / 合并、`CharacterBody3D` 参数与步高 / 潜行边缘探测、fallDistance 累计、碰撞层分配 |
| 流体 | 更新队列、权重选向算法、源头生成判定、重算间隔（只有 `level` 属性值公开） |
| AI 内部 | goal 选择器的评估节拍与错开计数、`AStarGrid2D` 网格缓存与可走性判定、视线射线合并、刷怪循环的随机点采样（环带与节拍是 `rule`，不是秘密） |
| 序列化 / 调度 / RNG | 存档文件格式 / 压缩 / 区块编码 / 片段打包 / 迁移链 / `user://` 目录布局 · tick 与物理帧对齐 / 帧预算切片 / 计划刻堆实现 / 暂停冻结范围 · `(seed, chunk_pos, 规则 id)` 派生哈希 |
| 资产烘焙 / HUD | Bedrock geo / animation JSON → `ArrayMesh` / `AnimationPlayer`，blockstate / model JSON 解析，atlas 打包 · 组件脚本与基场景脚本（`_McHud*`，皮肤只继承场景不读脚本） |
| Godot 服务器 / 表现内部 | `PhysicsServer3D` / `RenderingServer` / `NavigationServer3D` / `AudioServer` / `TextServer` 直调 · 方块材质 shader 的 uniform 名（`block_material` 可整体替换，只承诺顶点契约 + `atlas` / `sky_factor` 两个 uniform，其余内部参数名不承诺） |

## 6. 可检验指标与质量门禁

全部为 headless 机械门禁（GUT 9.7.1 godot_4_7 分支：`godot --headless -s addons/gut/gut_cmdln.gd -gdir=res://test/gate -gexit`；对照表最高列 4.7.1、4.7.2 未显式列出——装后跑通为准，不过则 gdUnit4 v6.2.x，F9a/9b，S-25）+ `gdlint`（R1-05：规则集 `godot/.gdlintrc`；本地缺 gdlint 则 skip，`GDLINT_REQUIRED=1` / CI 下必红）。顺序：`gdlint` → T1 → T2 → T3 → T4（含 T5/T6/T7 子用例）→ T8（下划线第二接口棘轮，Node 静态）→ 引擎单测。**TrialPack 自 W1 起随 M1 增长**（最小 = 1 方块 + 1 配方），M1 末（规格书 §10.1 W11）全量断言（S-10 / P-11）。

| # | 测试 | 做什么 | 红 → 说明 |
|---|---|---|---|
| T1 | API 面登记 | 扫 `res://mc_engine/public/` 的 `class_name Mc*`，脚本反射数方法 / 信号 / 属性 / `@export` 字段，解析 §0 登记表逐行比对（**类名以 §0 表为准：28 类，`McPhysics` 已不存在**——R-06）；**门面断言（A-01）**：`project.godot` 的 `[autoload]` **恰 1 项**（`Mc=res://mc_engine/public/mc.gd`）、`mc.gd` 无 `class_name`、反射其公开成员恰为 §1 的 14 个只读属性（名字与 §0 形态列 `Mc.xxx` 逐一对应）+ `version()`，各 service 脚本皆 `extends Node` | 多一个未登记的类或成员、任一类超表内数字、总超 N/M/D、公开签名里出现内部类型名；autoload ≠ 1 项 / 门面多出成员 / service 非 Node 子类 |
| T2 | 内部引用禁令 | 正则扫 `res://packs/**/*.{gd,tres,tscn}`，**先剥离注释**（`#…` 与 `"""…"""`）再匹配：`_Mc[A-Z]`、`mc_engine/internal/`、`PhysicsServer3D\|PhysicsDirectSpaceState3D\|RenderingServer\|NavigationServer3D\|AudioServer`、`FileAccess\|DirAccess\|user://\|JavaScriptBridge`、`Time.get_ticks\|get_unix_time\|create_timer\|Timer.new`、`(?<![A-Za-z_])Input\.\|_input\(`（词边界：`Mc.input.register_action` 合法——R-06）、`move_and_slide\|\.velocity\s*=`、`class_name Mc`、`get_node\(\s*["'](/root/)?Mc`（A-01：绕过门面抓单例，含旧 `/root/McXxx` 路径）；**`Mc\.` 调用写法合法**（`class_name Mc` 只禁声明）；**3D 节点专属 tripwire（R-05，只扫 .gd，皮肤目录 `hud/**` 白名单）**：`\.position\s*=\|global_position\s*=\|\.set\(\|set_deferred\|\b(Area3D\|StaticBody3D\|RigidBody3D\|CollisionShape3D\|CollisionObject3D)\b`；**前缀强制（P-18）**：无 `命名空间:` 前缀的自定义 id / 事件名 → 红 | 任一命中；`res://packs/vanilla/` 同受此禁令 → 指标 ①③。**口径**：T2 是防误用 + 文档约定的 tripwire，不是对继承 `CharacterBody3D` 公开成员的执法承诺（R-05） |
| T3 | 零内容包启动 | 不加载任何包启动：无报错；**门面（A-01）**：autoload 只 `Mc` 一项即启动，`_ready` 后 14 个属性按 §1 序皆非 null、各 service 仅实例化一次，`Mc.version()` 回 `"0.1"`；`Mc.hooks.get_hook` 对 12 个钩子全为空；`rule(name, default)` 对任意名返回 default；`can_spawn` 缺省 false；`Mc.world.get_block` 全空气；HUD 回落 `mc_bare`；**零包无数值（R-02）**：玩家静止 1000 tick 疲劳 / 饥饿 / 生命不变、`add_xp` 不升级（曲线为空表）、破坏方块 break_ticks 走 `hardness×20` 缺省、不刷怪不燃烧不消失 | 引擎里混进了原版内容或原版数值 → 指标 ③；门面属性缺失 / 多 autoload → A-01 回归 |
| T4 | 第三层试验包 TrialPack | 只靠公开 API：1 方块（**含 1 个熔炉式容器方块，§4.5**）+ 1 物品 + 1 配方 + 1 怪（含自定义 goal `Orbit`，目标类 goal `Pellet` 以 `physics_kind=ballistic` 的 `trial:pellet` 用 `launch`——v0.1.8 落地）+ 1 皮肤（`trial:bare`，`set_skin` 热切）+ 1 条钩子覆盖 + 1 个 `rule` 覆盖（链回前赢家）。断言：注册生效 → `spawn` 后 goal 每 tick 被调 → `Mc.recipes.match` 命中 → `get_container` 返回 3 槽且随存档 → `set_skin` 后组件换根节点 → 钩子返回覆盖值 → `rule` 覆盖后引擎读新值 → `unload` 后注册表 / 实体 def / 皮肤 / 订阅全部回滚；**12 个钩子签名各做一次类型化调用 + `ctx` 键表断言（ctx 由引擎真实调用点采得）+ 每个事件载荷类型断言（S-07，`EVENTS` 逐名）**；同 seed 两次生成逐字节相同 + 边界树完整（R-09）；`git diff --stat res://mc_engine/` 为空；§7 的性能数字计时断言 | 任一失败 = API 缺口 → 指标 ② |
| T5 | 零墙钟 | T2 子集单列：玩法包里出现墙钟 API 即红；headless 跑 1000 tick 断言 `tick_count` 与 `schedule` 回调计数一致 | 指标 ② 的隐含前提 |
| T6 | 重入与纯度 | `block_edited` handler 里 `edit` 同一格 100 次 → 无递归无崩；钩子里 `edit` → 记录错误并回落缺省；同名事件递归 emit 深度 5 → 第 5 次丢弃并记录 | 总线 / 钩子契约被破坏 |
| T7 | 热重载边界 | 运行中 `unload("trial")`：trial 方块渲染为占位、存档仍含原 id、该包计划刻被取消；再 `load` → 全部恢复。**实测口径（v0.1.8）**：卸包时该包 def 的存活实体一并 despawn（不留冻结实体），"def 缺失冻结不 tick"未实装（T4 ⑤ 断 def 摘除后 `spawn` 回 null + 再 load 恢复） | 卸载回滚不完整 |
| T8 | 下划线第二接口棘轮（Node 静态，`test/mc-engine/t8-internal-seam.test.js`，基线 `tools/t8-baseline.json` 格式 v2） | 三桶各自只减不增：① `Mc.<模块>._私员` 直接 seam（public/app，48 处）；② **反射绕门** `Mc.<…>.get/set("_x")`（含 `Mc.game.player.get` 形态；public/app 2 处）；③ **参数式私有访问白名单 `param_seams`**（只扫 `mc_engine/internal/**`：对 `world|player|hud|entities|e|target|inp` 的 `_私员` 访问与 `.get("_x")` 形态须逐成员登记、带理由，9 文件 37 处——`light_engine._column_at` / `break_settlement._ensure_rng,_rng,_v,_exhaust` / `held_item._camera`〔反射〕/ `hud_hotbar` 与 `touch_controls` 的 `_inp()` 缝 / `hud_pause._skin_ids,_root` / `spawn_engine._columns`〔反射〕等；登记而已无命中 = 基线过期须下调）；packs 三规则 + 别名式（`var x := Mc.<svc>; x._y`）零容忍。红自证：seam / 反射 / 参数式 / 别名式 / 白名单外各一夹具必红。已知盲区：别名式在引擎树暂不棘轮（实测 4 处均为 W9 在改文件，W11-02 登记） | 任一 bucket 被推高 / packs 任一命中 / `param_seams` 出现未登记成员或过期条目 |
| T9 | 注释禁令 + 结构约定（Node 静态，票 R3-04；`no-comments.test.js` / `no-comments-self.test.js` / `strip-js-self.test.js` / `module-structure.test.js`） | 自写代码零注释——范围 `godot/{app,mc_engine,packs,tests,tools}` + `test/mc-engine`（gd / gdshader / js / mjs，2026-12-10 全部清零，共 296 文件）；唯一例外 = 给工具看的指令行（`# gdlint…` / `// eslint-disable…`）；不扫 addons / .cache / export（导出产物）/ 旧网页版 `js/`。JS 一路走词法级（正则字面量 / 嵌套模板 / 除号判定；stripper 与 checker 同一套）。**T2 / T3 的豁免不再写行内标记**：T3 数值在 `t3_numbers.json file_allow` 即放行，T2 按行文本精确匹配 `t2-allow.json` 的 `lines` 段；两表登记了却无命中 = 基线过期须删。结构约定替代原「模块头五要素」：① class_name↔文件名 ② public 全有 class_name（例外 mc.gd）③ internal 零 class_name ④ 引擎零墙钟（例外表 frame_scheduler / mesh_gen_bridge）⑤ HUD 零帧回调（例外 hud_screen）。原模块头 / 门禁头的职责与取舍归档在 `docs/mc-base/engine-modules.md` 与 `quality-gates.md` | 已清零范围出现注释 / T2·T3 基线陈旧 / 结构约定违反 / 例外表积陈旧项 |
| T10 | 事件订阅签名（GUT，票 R3-04；`tests/unit/test_event_subscriptions.gd`） | GDScript `Callable.callv` 对参数类型不匹配**静默不调用**（无报错无 warning）——handler 写错签名 = 永远不执行。两层：arity（`Callable.get_argument_count()` ≥ 本表 §3.10 载荷个数，遍历 `Mc.events._subs`）+ 行为（真实载荷实弹派发；含「个数对、类型错 ⇒ 静默跳过」实证）。发现背景：VanillaPack `_on_entity_spawned` 写成 `func(payload: Array)` 收 `[entity: McEntity]`，自 W9-02 起从未执行（幼年北极熊 600 次 spawn 出现 0 次，修复后 135 次） | 任一订阅少参 / 关键事件 handler 收不到 / 幼年北极熊出现率异常 |

TrialPack 永久住在仓库里，作为"第三层最小样例"（P3 可检验指标 ②）——它坏了就意味着某次引擎改动破坏了第三层的搭积木能力。

## 7. 与 Godot 原生的关系

P1 原生优先：Godot 有 C++ 实现的系统一律用原生，但"用"分三档。

| 档 | Godot 能力 | 口径 |
|---|---|---|
| **直接给第三层用** | `Node` / `Node3D` / `Control`（包自己的屏幕与 visual）· `PackedScene` / `Resource` / `.tres` · `AnimationPlayer`（包自己的 visual 里）· Signal 与 `await`（对引擎公开 Signal）· `Node3D.look_at` · `Tween`（**只许驱动表现**）· `Theme` / `FontFile` / `TextureRect` 等 Control 子类（皮肤内）· `TranslationServer` + `.translation`（显示名，键 `block.minecraft.<id>` / `item.minecraft.<id>`，S-16）· `FastNoiseLite`（在 `McGenerator.apply` 里直接用）· `Image` / `ImageTexture` 运算 · `CharacterBody3D` 继承（只经 `McPlayer` / `McEntity`） | 不包一层：只转发的"封装"是浅模块 |
| **必须经封装** | 射线 / 区域 → `Mc.world.raycast`（方块 DDA）· `Mc.entities.raycast / overlap`（实体层）· 寻路 `AStarGrid2D` / `NavigationServer3D` → `McEntity.nav_to` · 文件 IO / `JavaScriptBridge` → `Mc.save` · `Input` / InputMap → `Mc.input` · `Time` / `Timer` → `Mc.clock` · `DisplayServer`（TTS / 安全区 / 下载）→ `Mc.hud` / `Mc.audio` / `Mc.save`（安全区在 Web 不可测：`get_display_safe_area()` 未实现，皮肤用设计常量留白，F3b——S-24）· `AudioStreamPlayer*` → `Mc.audio` · 玩法光照 → 方块 `light_emission`（不用 `Light3D`）· `WorldEnvironment` / `DirectionalLight3D` → 引擎持有 · `RandomNumberGenerator` → 实体 / 生成规则 `rng`（种子由引擎派生）· 碰撞层 → `McEntities.LAYER_*` | 第三层看得见能力、看不见服务器：`*Server` 名字不出现在 `res://packs/` |
| **禁止** | `RenderingServer.mesh_create` 等网格直提（区块网格归引擎）· `MultiMesh` 画方块 · 运行时改根 Viewport / `ProjectSettings` · `OS.execute` · `Thread` / `WorkerThreadPool`（Web 单线程不可用）· `load_threaded_*` · GDExtension / C#（Web 不支持） | 不只是"别用"，是导出就不工作或破坏帧预算 |

**性能特征属于接口**：单线程 Web 下一个区块从 `edit` 到网格更新 ≤ 1 帧（顶点 ≤ 8 ms，否则拆两帧）、从生成到可见 ≤ 6 帧；`get_block` O(1)；`Mc.world.raycast` 真 DDA（逐体素步进、无固定步长，R-04）：4.5 格典型 ≤ 32 步、最坏 ≤ 64 步；`Mc.entities.raycast` 原生一次；`overlap` 半径 8 格内 ≤ 0.3 ms；`nav_to` 32 格内路径计算 ≤ 2 ms、超 64 格拒绝（`nav_finished(false)`）；`get_container` O(1)（容器字典按 pos 索引）。

## 8. 待 PO 拍板 / 风险

**待拍板：已拍板（2026-12-03）。权威清单在规格书 §12（P-01～P-21），本文只留指针**：与 API 直接相关的 7 条——P-14 生成器验收口径（相似地形 + 范围比对，原 D1）· P-03 两套皮肤完成度（Bedrock 先做快捷栏 / 血饥 / 动作键 / 物品栏，原 D2）· P-15 不加引擎级会话 API 但补 `Mc.game.end_world()`（原 D3）· P-16 3 槽 + 导出 zip，格式进 ADR（原 D4）· P-17 承诺零包无原版内容，R-02 判据已落地（原 D5）· P-18 强制 `命名空间:` 前缀，T2 加规则（原 D6）· P-19 多层入口 M5（原 D7）；另有 P-20 DDA 作 P1 例外、P-21 容器方块最小机制进引擎、P-04 HUD SubViewport 归引擎持有、P-05 1.21.4 jar 无 item 数据、P-01 全套自然生成生物进 M1（VanillaPack goal 库约 20 种，§3.4）。新增待拍板项一律先登记到规格书 §12，本文不再单列。

**风险**：

| 风险 | 影响 | 缓解 / 触发 |
|---|---|---|
| GDScript 网格化 + 光照 BFS 在 iPad Safari 超帧预算（SP-1 未过） | 接口不变，但 `ready_at` 等待变长、可视距离缩 | 先量再定；退路 = 可视半径 6 → 4、顶点分两帧 |
| 实体动画管线保真度（Bedrock JSON + Molang 离线采样；P-01 全套约 42 种生物） | 原版怪"看起来不像"；M1 W7–10 生物周放量 | SP-2 用 pig / zombie / player 三样本先过；`visual: PackedScene` 接口不受影响；goal 库按族共用 |
| `McPlayer` / `McEntity` 继承 `CharacterBody3D`，公开 `position` / `velocity` 包可直接改（R-05） | 绕过引擎物理序列，T2 只能 tripwire | 文档"不可做" + T2 3D 节点正则；M2 评估 McEntity 改组合（内部 CharacterBody3D） |
| HUD 分辨率方案（`canvas_items` + HUD `SubViewport`）在 iPad Safari 像素不纯 / 裁切（R-03） | HUD 模糊或 3D 降分辨率 | SP-6 实机先过；退路 = 皮肤根 Control 整数缩放 |
| 两个第三层包覆盖同一钩子或同一 `rule` 键，后者静默赢 | 儿童化规则被另一个包意外压掉 | T4 加"同钩子多赢家"告警；`priority` 显式化 |
| 字典载荷（`source` / `ctx` / `data` / `rule` 返回值）类型不安全 | 拼错键名运行期才发现 | 本文 §3.11 `ctx` 键表即契约；T4 对 12 个钩子 + 每个事件做类型化断言（S-07） |
| 事件回调做重活 / Web 存档丢尾（事实 1b） | 卡顿难定位；最后一段进度丢 | T6 测 handler 耗时（`tick` handler > 0.5 ms 记录）· `persistence_reliable` 驱动皮肤提示 + 重要节点后 `export_file()` |

## 9. 变更记录

| 日期 | 版本 | 变更 |
|---|---|---|
| 2026-12-03 | v0.1 | 首版：29 公开类 / 174 行为成员 / 42 数据字段（预算 32 / 180 / 48）；12 域 + 3.13 数据类型；四走查只用公开 API；T1–T7 质量门禁；D1–D7 待拍板。紧凑签名（`·` 同行）以满足 ≤ 400 行 |
| 2026-12-03 | v0.1.1 | 回应对抗审查 + PO 拍板：28 公开类 / 176 行为成员 / 53 数据字段（预算 32 / 180 / **56**）；R-01 容器方块机制（`inventory_size` / `screen` / `get_container` + `use_block` 钩子，§4.5 走查）；R-02 `rule` 钩子 + §0 判据 + T3 零包无数值断言；R-04 DDA 作 P1 例外、`look_target` 两射线取近、`hit_kind`；R-05 "唯一门"措辞降级 + T2 3D 节点正则；R-06 词边界 + 类名统一；R-10 `teleport` / `launch` / `knockback` / `cause` / `blast_resistance` / `physics_kind`；R-11 顶点契约公开 + `variants` / `render_kind` / `tint` / `light_emission_lit`；R-12 `data.damage` 机制 + `item_damaged` / `item_broke`；R-09 跨界契约；S-01 `kind` / `follow_range`；S-03 `air` + 18 组件 id；S-04 health float；S-06 `save` → Signal；S-18 删 7 补 9、McPhysics 并入 McEntities；§8 改为指针；§10 处置记录 |
| 2026-12-03 | v0.1.2 | **A-01 autoload → 单一门面（实测驱动，lead 裁决）**：W0-01 实测 Godot 4.7.2 不允许 `class_name McX` 与同名 autoload 并存（`Class "McBlocks" hides an autoload singleton.`）→ autoload 14 → 1（`Mc`，`public/mc.gd`，无 class_name）；14 个 service 改为 `class_name McXxx extends Node`，由 `Mc._ready()` 按 §1 加载序 `new()` + `add_child`、以 `Mc.xxx` 只读属性暴露、逆序卸载；`Mc` 公开面 = 14 属性 + `Mc.version()`；N 不变（28）、M 176 → 177、D 不变；登记表形态列 autoload → `Mc.xxx`；全文调用写法统一 `Mc.xxx.method`（§3/§4/§6/§7）；§6 T1 门面断言、T2 禁 `get_node("/root/Mc…")`、T3 门面零包断言；ADR 见 decisions-log 2026-12-03 A-01 |
| 2026-12-03 | v0.1.3 | **A-03 命名修正（实测驱动）**：`McHooks.set/get` 改 `set_hook/get_hook`（Godot 4.7.2 禁止覆写 `Object.set/get`，Parse Error）；§1 追加公开属性口径——服务类公开属性用普通 `var`（T1 反射计数口径），门面 `Mc` 14 属性例外保持 getter-only；ADR 见 decisions-log 2026-12-03 A-03 |
| 2026-12-04 | v0.1.4 | McItemDef 加 icon（HUD 图标走数据，P2）；D 53 → 54 |
| 2026-12-04 | v0.1.5 | 签名修正 1（`smelt_result` 返回 `McRecipe`，§3.2——原 `McStack` 拿不到 `cook_ticks` / `xp`）；`feed` 补增量语义（§3.3）；§3.6 计划刻修正"不随存档；包按自身片段在 `world_started` 后重排"；§3.10 +`furnace_progress` 事件（+1 名，不计 M）；§3.11 `rule` 行列出 26 键（计划 §1.3 表）；M 177 / N 28 / D 54 不变（票 W5-04 一次性同步） |
| 2026-12-05 | v0.1.6 | **文档修订 4 处 + 钩子实参修正 1**（W5 代码审查 `.scratch/mc-engine/w5-review.md` §5 #2/#5）：§1 公开属性口径改为 **A-03 修订**（T1 属性只计一次、忽略 `@` 访问器 ⇒ 带不变量属性 getter-only + 校验 setter）；§3.1 `is_loaded(c: Vector2i)` 收区块坐标（原误写 `pos: Vector3i`）、`ready_at(pos: Vector3)`、`stream_around` 注明 `Mc.game` 按玩家跨区块自动跟随（W6-02）；§3.10 删重复的 `furnace_progress` 行；§3.11 `can_edit` 实参落实为 `(kind, pos, state, player)`——`state` 在 `player_place` 时为**新状态**、其余为**旧状态**（原实现第 3 参恒旧状态、第 4 参误传 McBlockState，§4.4 "禁放 TNT"示例因此失效），`player: McPlayer\|null`；§3.1 `start_world` 的 `opts.game_mode` 自 W6-02 起生效（`creative` = 不受伤、不饥饿）。M 177 / N 28 / D 54 不变 |
| 2026-12-05 | v0.1.7 | **票 W7-02（goal-selector 落地）**：`McEntity.target() -> Node3D` +1 方法（M 177 → **178**——当前目标 = 运行中目标 goal 在 `start(e)` 内写的 `e.data["target"]` 保留键，引擎只读不解释；`add_goal` / `remove_goal` 签名收窄 `McGoal`、成员数不变）；`McEntityDef.spawn_group: Vector2i` +1 字段（D 54 → **55**，群体大小 min–max，零包缺省 (1,1)）；§3.4 `target()` 行 + §3.13 `spawn_group` / goals 模板口径同步。goal-selector 机制（单列表 / 2 tick 错峰决策 / 标志互斥 / 同优先级永不互替 / 目标锁）与 `nav_to` AStarGrid2D 实装为内部实现，不计 API。`McWorld.explode` 归 W8-02（届时 M 178 → 179）；本行 W8-04 收口 |
| 2026-12-06 | v0.1.7（续，票 W8-02） | **`McWorld.explode(center, power, source := null)` +1 方法**（M 178 → **179**，§3.1 新行；实现在 `internal/explosion.gd`，`mc_world` 只转发）；§3.10 `explosion` 事件 +1 名（载荷 `[center: Vector3, power: float]`，不计 M）；§3.1 `edit` 的 `cause = &"explosion"` 结算补通掉落链（`_flush_edits` 按 block_drops 钩子抽 `explosion_drop_chance`，R-10 落地）；`entity_died` 事件接通（`McEntity.damage` 致死分支发 `[entity, cause]`）；rule 键 +29（W8-02 契约 9 段 + `mob_attack` / `mob_attack_speed` / `melee_reach_pad` 战斗段，值表在 VanillaPack rules.json）。7 种敌对 def / goal 接线 / 模型占位为包数据，不计 API。本行 W8-04 收口 | 2026-12-06 | v0.1.7（续，票 W8-03） | **`McPlayer.attack()` 实装**（§3.3 新口径：冷却 f² / 暴击 / 疾跑击退加成 / 免疫不扣耐久 / 返回名义伤害——偏差记票）；**签名修正 V#24**：`McPlayer.damage` / `McEntity.damage` 无敌帧补差**不重置计时**（签名不变）；`McEntity.damage` 补齐 `damage_amount(target, amount, source)` 钩子 + 自动击退 + `entity_hurt` 载荷改 3 元 `[entity, amount, source]`；死亡掉落链接通（`entity_drops` / `xp_reward` 实体分支 → `mc:item` / `mc:xp_orb`）；rule 键 +9（W8-03 战斗段 8 + `mob_xp`，值表在 VanillaPack rules.json）。本行 W8-04 收口 |
| 2026-12-07 | v0.1.7（收口，票 W8-04） | **收口核对**：M **179** / N 28 / D **55** 与 §0 登记表逐行相等；§3.1 `explode(center, power, source)` 契约句、§3.3 `attack()` 口径与 `damage()` 补差不重置（V#24）、§3.4 `target()` / `add_goal(goal: McGoal, priority)` / goals 元素格式 / `_tick_projectile` 口径（ballistic 积分 + 线段扫掠 + `data.damage` / `data.splash_radius`）、§3.10 `entity_died` 载荷补 `cause = source.kind`、§3.11 `rule` 行 26 → **100 键**（逐名列新增 74，计划 §1.6 表）+ `can_spawn.ctx` 补 `chunk_count`、§3.13 `McEntityDef` 14 字（`spawn_group`）；`api_registry.json` 核对（McWorld 18 · McEntity 20 · McEntityDef 14 · McGoal 6 · 总计 179/55）。v0.1.7 三行（W7-02 / W8-02 / W8-03）至此全部收口，无成员变更 |
| 2026-12-07 | v0.1.8（**冻结**，票 W11-01） | **API 面清单冻结**：M **179** / N 28 / D 55，+0 成员 +0 字段（`api_registry.json` 逐行同步；McInput 8 / McHUD 5 / McHudSkin 3 字 / McEntityDef 14 字零变）。一次性同步：§3.8 `McHudSkin.touch` 语义 + `touch_controls` 内部组件（`touch_controls_base` 第 16 基场景）+ 自动选皮规则 + `set_skin` 热重建 + 皮肤随包回滚（引擎缺口 G2 本票补齐）；§3.9 触控手势 → 动作表 + `is_touch` 预热 + `touch_classic_tap`；§3.10 `phase_changed` 载荷补 `time`、`entity_spawned` 类型注；§3.11 `rule` 行 100 → **176 键**（实测 rules.json）+ `entity_drops.ctx` +`burning` + `can_spawn.ctx` +`ground`；§3.12 `data.entities` glob + 实体 def 随包回滚（引擎缺口 G1 本票补齐）+ 卸载口径"钩子 / 订阅由 `_teardown` 自撤"；§3.13 `physics_kind` 加"无 `swim`、水生由 `category` 判定、`Swim` 是 goal 名"注；§6 T4 行落地（Orbit / Pellet）、T7 实测口径、新增 T8 行（反射正则 + `param_seams` 白名单，基线格式 v2）。TrialPack 全量化（`trial:drone` / `trial:pellet` / `trial:bare` / `trial_speed`）与 T4 +7 用例为测试资产，不计 API |
| 2026-12-07 | v0.1.9（票 R1-04，M1.5 三票各行同步——本行只写 R1-04） | **无成员变更**（M 179 / N 28 / D 55 不动）。测试基建两约定回写：① `godot/tests` 分桶权重表 `BASELINE_SEC`（`test/mc-engine/godot-headless.test.js`，72 套件全覆盖（R1-04 ③：`test_spawning.gd` 632 s 按用例组拆 `_ring` / `_cap` / `_passive` 三套件，公共夹具 `tests/unit/fixtures/spawn_fixture.gd`），来源 = 全量 junit suite time；缺表项缺省 1 + `WARN 未知权重`；并行 worker 超时 = `max(600, 最长 worker 预估 × 1.5)` 向上取百）；② 乱序门禁 `npm run test:gut:shuffle`（`GUT_SHUFFLE=<seed>`：脚本级乱序 + 仍按权重均衡分桶，两遍 seed = 日期 +1 / +2，`GUT_SHUFFLE_SEEDS=a,b` 可指定复现；分桶 / 权重表变更须两遍绿 + `test:gut` 两次绿；不进 `test:fast`）。GUT 9.7 无用例级乱序 |
| 2026-12-08 | v0.1.10（票 R2-04，PO「树叶太透」；W11-01 冻结的预算内例外，lead 授权） | **+1 字段**：`McBlockDef.cull_self: bool`（D 55 → **56**，预算 56 内；M 179 / N 28 不动）——false = 分层方块：两个 cull_self=false 的 cube 相邻时共享面照画（Java 精致图形树叶叶|叶六面全画，快速图形才互剔），对其他方块的遮挡 / AO / 光照不变；缺省 true = 旧口径逐字节不变。值住包数据（`vanilla_blocks.json` oak_leaves=false，bake-vanilla-blocks `NO_CULL_SELF`）；引擎 `_pal_table("opaque")` / border 三态（2）→ `chunk_mesher.scan` 叶|叶不剔 + AO 钳位，JS 桥 `scan` 同口径（wire 不变，旧 fixture 0/1 输出不变）。§0 第 7 行 20 字、§3.13 字段行 + 口径句同步 |
| 2026-12-09 | v0.1.12（票 G-02，冻结后预算内例外，lead 授权） | **+1 方法**：`McGame.set_view_radius(radius: int) -> void`（M 179 → **180**，预算 180 用满；N 28 / D 56 不动）——运行期改视距：钳 ≥ 1、同步跟随流式半径、重定加载区，距离雾程 / 区段可见距离 / 相机远裁剪面随之同步（`McWorld` 内部方法 `_sync_view_range`，不计 API）。背景：设置页改视距此前只推 `stream_around`，玩家下一次跨区块即被推回开局视距；修复需同步 `McGame._radius`，而调用方 `hud_pause.gd` 的 T8 基线已满，故走公开面。同票其余内容（环境实例化、天空色随昼夜、距离雾、可见距离裁剪、rule 键 `sky_day_color` / `sky_night_color` +2）无成员变更，见 decisions-log A-10 |
| 2026-12-08 | v0.1.11（票 R2-06 + 任务 1，lead 拍板） | **无成员变更**（M 179 / N 28 / D 56 不动）：`start_world` 新选项 `ready_radius`（Dictionary 键，不占公开面；§3 开头 `McGame` 块加一行）——进场判据由「整个视距 R 的列全 READY」改为「出生点周围切比雪夫 ≤ ready_radius 的列全 READY」，缺省 `min(2, view_radius)`、钳到 view_radius、新建与读档同口径，全量 R 仍后台补齐；`McGame` 新增内部成员 `_ready_radius`（下划线，不占 T1 预算）。同票任务 1：桌面缺省视距 10 → **8**（`view_radius` / 设置键 view_distance = 0 时；Web 6 不变）。Web 加载页 `app/loading.gd` 计数半径改用同一内圈（`entry.json` 加 `ready_radius`，`entry_s` 自此为「内圈就绪」口径）。实测与理由见 decisions-log 2026-12-08 A-08 |
| 2026-12-10 | v0.1.13（票 R3-05，PO 五步之第 ⑤ 步） | **无成员变更**（M 180 / N 28 / D 56 不动；钩子行与事件名不计 M）。+1 钩子 `break_group(pos, state, cause) -> Array[Vector3i]`（§3.11 末行，缺省 `[]`）+ 1 事件 `block_group_broken [origin, members, cause]`（§3.10）——整体性物件的引擎机制：结算处咨询钩子，成员格以同一 cause 逐格移除、掉落照常、整件只扣一次耐久 / 疲劳 / `block_broken`；引擎零内容词。VanillaPack 首例 = 橡树（砍任意一节树干整棵倒，按 seed 重算成员，不登记不进存档）+ 表现层倒下动画；rule 键 +1 `tree_fall_seconds`（176 → **177**）。设计与五个拍板见 decisions-log A-16 |
| 2026-12-11 | v0.1.13（票 R3-06，HUD 缺陷修复） | **无成员变更**（M 180 / N 28 / D 56 不动）。皮肤须继承的引擎基场景 +1：`res://mc_engine/public/hud/chest_base.tscn`（箱子容器屏，`bind` 的 model 为 `Mc.world.get_container(pos)` 返回的 McInventory，与玩家背包同屏互拖；第 17 个基场景）。`Mc.hud.open()` 与 `_open_screen` 对同一 `screen_id` 去重；`inventory` 动作在栈顶为背包屏时关闭它。格子数量标签统一为 `public/hud/item_stack_view_mc.tscn`（皮肤继承基场景即生效）。背包 / 工作台 / 熔炉基场景各视图按原版界面贴图槽位归位，皮肤只改样式时坐标随之正确 |
| 2026-12-11 | v0.1.13（票 R3-07 / R3-08） | **无成员变更**（M 180 / N 28 / D 56 不动）。数据语义扩展两处：§3.13 `McBlockDef.render_kind` 新增取值 **`box`**（部分方块：缩进盒体、六面永远出、邻居不剔面、无 AO；首例箱子）；图集 map 的槽位名新增 **`front`**（落在 −Z 面，无 front 的方块输出不变）。皮肤须继承的引擎基场景数量不变。R3-07 另有引擎新内部组件 `internal/hud/hud_preview.gd`（背包人物预览，导出 model / texture）与 `public/hud/item_stack_view_mc.tscn` |
| 2026-12-12 | v0.1.14（M2 Wave 1：票 M2-01 / M2-04 / M2-06a） | **无成员变更**（M 180 / N 28 / D 56 不动；T8 基线不动）。① M2-01 动态流体核心引擎（`internal/fluid_engine.gd`，`McWorld.fluid_level` 按 `level` 属性返回 0..8 / −1；新增 `rule` 键 `fluid_rules` / `fluid_interactions` / `fluid_push_scale`；`McBlocks._from_dict` 对 JSON 整型属性数组做 float→int 归一化；VanillaPack 新增 `minecraft:lava` 与 `water`/`lava` `level:[8..0]`）；② M2-04 `McAudio` 实装（`internal/audio_pool.gd` + `internal/audio_events.gd`，2D/3D 复音池、tick 冷却、BGM、语音信号、`McPacks` 支持 `manifest.sounds` 与随包回滚）；③ M2-06a 存档 ZIP 导入导出（`internal/save_archive.gd` + `McSave.export_file/import_file` 落地）+ 第 18 个皮肤基场景 `public/hud/title_base.tscn`（`internal/hud/hud_title.gd`） |
| 2026-12-12 | v0.1.15（M2 Wave 2A：票 M2-02 / M2-03 / M2-05） | **无成员变更**（M 180 / N 28 / D 56 不动；T8 基线不动）。新增 3 事件 `weather_changed` / `lightning_struck` / `view_changed`（不计 M）。① M2-02 完整体素光照（`light_engine.gd` 定向不透明度 `opacity_dir`、增量加/减光 BFS `block_update`、`sky_recolumn` 实时高度图、跨区块天光减光回收 `_sky_reclaim`）与实体采体素光（`model_builder.gd` unshaded + `mc_entity.gd`）；② M2-03 天空与天气系统（`sky_math.gd`、`sky_rig.gd`、天空球与云层着色器、`weather.gd` 晴/雨/雷暴状态机与 `mc:weather` 存档片段、天光压暗、`minecraft:lightning` 落雷）；③ M2-05 粒子引擎（`particle_engine.gd` MultiMesh 环形池）、方块瞄准黑框（`block_outline.gd`）与原版 10 阶裂纹图集（`bake-destroy-stages.mjs` + `crack_overlay.gd`） |
| 2026-12-14 | v0.1.16（HUD 交互修复 / 功能站闭环 / 触屏规范 / AI 调速） | **无成员变更**（N/M/D 与 T8 基线不动）。① §3.8 `McHUD.open(screen, blocks_input := true) -> Control` 改为返回实际打开的 Control：入参未挂树且携带已登记 `screen_id` 时若当前皮肤提供不同场景则自动实例化皮肤场景、`queue_free` 原入参并返回新实例，供 `app/play.gd` 打开 `title` 经当前皮肤渲染；② 新增 7 个功能站基场景（`enchanting_base` / `anvil_base` / `grindstone_base` / `brewing_base` / `hopper_base` / `dispenser_base` / `dropper_base`）及双端皮肤，触屏皮肤统一 `BEDROCK_SAFE` (272×168) 布局、触控按钮 ≥ 48 px，可选 `CloseBtnAnchor`/`QuickBtnAnchor`/`CraftAllBtnAnchor` 锚点节点由皮肤自定按钮位；③ 新增 6 个 `rule` 键：`ai_speed_scale` / `ai_move_speed_scale`（VanillaPack 默认 0.5 对齐 Mojang `Mob.setSpeed` `zza=speed` 推导的原版步行速度，`rule_defaults` 零包 1.0）/ `ai_reaction_scale` / `ai_entity_overrides`（支持单实体 `data` 键乘积叠加）及 `enchant_lapis_item` / `enchant_bookshelf_tag` |
| 2026-12-14 | v0.1.17（音频与背景音乐系统） | **无成员变更**（`godot/api_registry.json` 零改动，T1 实测 N 28 / M 195 / D 56；T8 基线不动；不新增事件 / 钩子）。① 独立 `AudioBusLayout`（`godot/default_bus_layout.tres`：Master / music / sfx / voice，由 `project.godot` 挂载），`Mc.audio.set_volume` 分总线调音并以 `rule` 键 `audio_bus_base` 作数值基线；② `internal/audio_pool.gd`：事件池（前缀冷却 / 增益、按空间位置冷却去重、3D 衰减、满员抢最旧声部）+ BGM 导演（歌单轮播、首曲延迟、随机曲间留白、淡入 / 交叉淡化、语音闪避）+ 循环通道；③ `internal/audio_events.gd` / `internal/player_audio.gd`：脚步、挖掘敲击、进食饮水、水花划水、攻击 / 拉弓 / 盾挡、开关门箱、天气雨雷、生物环境音触发器；④ VanillaPack 落 `sounds/`（205 个音频 / 247 个事件，由 `tools/bake-vanilla-sounds.mjs` 生成）、`manifest.json` 的 `sounds` 字段与 `music_director.gd`（进世界 / 昼夜 / 维度 / 危险度切换自动 `set_music`）；⑤ 新增 29 个 `rule` 键（§3.11 音频段）；⑥ 顺手修数据缺陷：vanilla 盾物品补 `shield` 标签（此前 `_is_shield_stack` 恒假，原版盾无法格挡）；⑦ `McHUD.open()` 给界面内全部 `BaseButton` 接上 `pressed → ui.click`（开屏后才创建的按钮经场景树 `node_added` 补接），并把加了三路音量滑块的设置面板按实测最小尺寸重排——触屏皮肤全部控件落在安全区内、桌面皮肤落在画布内，两者任意两个控件矩形不重叠。设计与取舍见 [audio-system](audio-system.md) |

| 2026-12-15 | v0.1.18（多群系视觉 / 图集 512 / 地表花草 / 天气与选中框） | **无成员变更**（`godot/api_registry.json` 零改动，T8 基线不动；公开事件名表与钩子不变，另加 1 个 `mc:` 前缀的引擎内部事件 `mc:hud_screens [栈深: int]`，不在 `McEvents.EVENTS` 内）。新增 8 个 `rule` 键（零包缺省全 0 / 空，即零包无降水、闪电不引燃）：`rain_fall_speed` / `rain_gravity` / `snow_fall_speed` / `snow_gravity` / `precip_fall_height` / `biome_precipitation` / `lightning_fire_block` / `lightning_fire_chance`；`biome_colors` 每项新增 `sky: [r, g, b]` 通道（14 群系对齐 client-1.21.4.jar 的 `effects.sky_color`，`test/mc-engine/biome-colors.test.js` 与烘焙表逐通道比对）。① 群系着色真正按区段生效：`streamer` 为每个区段按「本区块 4×4 群系格向外扩 `biome_blend_radius` 格」的窗口求草 / 叶 / 水平均色，写进一张全局查找表贴图，着色器按区段原点查表（`VERTEX_CONTRACT.md`「shader 承诺」）；白天天色取同一窗口的 `sky` 通道，回落 `sky_day_color`。② 方块图集 512×512（32×32 格），水 / 岩浆 / 火焰三组动画同时播放（着色器三组对称 uniform，包在 `Mc.clock.tick` 上推进帧号）。③ vanilla 新增地表花草生成器 `gen/flora_surface.gd`（decorate 段，按群系分布已定义的 9 种花草）。④ 天气按群系降水（雪原下雪）、下落速度 / 重力 / 高度可配、闪电落点按概率引燃；选中框按方块子盒绘制，HUD 屏幕栈非空时隐藏。⑤ 修正既有缺陷：cross 类方块的格坐标 y / z 解码交换（花草悬空、火焰不可见）。详见 decisions-log 同日一节。 |
| 2026-12-15 | v0.1.19（原版 NBT 结构模板引擎） | **无成员变更**（`godot/api_registry.json` 零改动，T8 基线不动；不新增公开事件与钩子，另加 1 个引擎内部存档片段 `mc:structure_spawns [[cx, cz], …]`，不在公开名表内）。① `McGenerator` 可选印章协议 `stamps(chunk_pos, world, rng) -> Array`（§3.13，鸭子类型，不计 M）：`internal/structure_engine.gd` 把离线烘焙的模板按固定原点、旋转 0–3、镜像 x / z 盖进世界并按区块裁剪，跨区块无接缝；② 新增 1 个 `rule` 键 `structure_templates`（零包缺省 `{}`），`structure_spacing` 表的键改为 `desert_pyramid / village / igloo / pillager_outpost / ruined_portal / mineshaft`（零包缺省仍 `{}`，实测 407 键）；③ VanillaPack 新增 `structures/vanilla_structures.json`（client-1.21.4.jar 的 112 个 `.nbt` 模板离线烘焙，含拼图接口 / 实体 / 战利品表）与规划器 `gen/structure_planner.gd`：平原村庄按拼图装配、雪屋三层相叠、掠夺者前哨站、废弃传送门由模板生成，地形高度取 `biomes_overworld.height_at`，建筑贴地表、门洞外铺走道；沙漠神殿与废弃矿井的盒清单经同一模板格式写入；④ 数据：方块表新增结构方块与贴图（174 种）、战利品掉落 +14 条（数据，不计 API）。模块说明见 engine-modules 末节，设计与取舍见 decisions-log 同日一节。 |
| 2026-12-15 | v0.1.20（生存闭环补全：状态效果 / 附魔 / 药水 / 农田与床 / 双格方块与状态贴图） | **无成员变更**（`godot/api_registry.json` 零改动，T8 基线不动；不新增公开事件与钩子）。新增 22 个 `rule` 键（§3.11 生存闭环段）。① 状态效果的消费链补齐：吸收护盾先于生命扣减、抗性覆盖除虚空与饥饿外的全部类型（封顶 80%）、隐身把怪物探测距离压到 `invisibility_see_range`、夜视经区块材质 uniform 生效、怪物同样吃抗性 / 吸收 / 跳跃提升（力量 / 虚弱在包的近战目标里），创造模式下效果照常 tick、药水可喝。② 11 种附魔有实际效果：耐久（磨损前掷骰）、亡灵杀手、击退、火焰附加、效率、精准采集、时运、经验修补、力量、无限、摔落缓冲。③ 药水：玻璃瓶对水源装水（包）、喝药水按 `potion_container_item` 返还容器、喷溅药水可投掷（伤害取载荷、时长按 `potion_splash_falloff` 衰减、投掷者也在范围内）、酿造燃料槽只收 `brewing_fuel_item`。④ 农田与床接进实时循环：随机刻在 `random_tick` 钩子之后推进带 `age / moisture` 属性的方块（作物龄以方块态为唯一真相），床的使用由引擎处理（先绑定个人重生点；夜晚或雷暴且 8 格内无敌对生物才入睡 → 时间归零、放晴、`player_slept`，被拒原因经 `bed_sleep_denied_<reason>` 取文案）。⑤ 方块状态语义扩展（§3.13）：`half` 的 `lower / upper` 为竖向双格、`foot / head` 为沿 `facing` 的横向双格，玩家放置一次写两格、拆一半两格同掉一件；图集映射条目可带 `states` 表按状态换贴图，`front` 槽落在 `facing` 面、`axis x / z` 的端面贴图随之换面。数据：`oak_door` 补 `half` 属性成为双格门，4 把锄头与 `splash_potion` 物品，战利品表带时运与作物龄门槛，图集 350 槽。模块说明见 engine-modules 末节，设计与取舍见 decisions-log 同日一节。 |
| 2026-12-16 | v0.1.21（红石刻循环 / 多维度穿梭 / 鞘翅与 Boss / 袭击 / 进度自动计数接线） | **无成员变更**（`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56；T8 基线不动；不新增公开事件与钩子，另加 1 个引擎内部存档片段 `mc:layer_entities`，不在公开名表内）。新增 32 个 `rule` 键（§3.11 红石刻循环 / 多维度与传送门 / 鞘翅与 Boss / 袭击四段），既有表新增子键（`layer_defs` 的 `profile / has_sky / ambient_light / fixed_sky_factor / sky_color`、`redstone_tags.detector`、`status_effects` 的 `minecraft:bad_omen`、`advancements` 的 `kill_wither`、`translucent_alpha` 的 `nether_portal`）。① `McWorld.switch_layer / current_layer`（既有成员）接成完整链路：流式器重建视图、实体按 `data["mc:layer"]` 隔离并存读档、生成器按层剖面选、区块文件按层命名；打火石点火、末影之眼填门与走进传送门的穿梭由引擎完成。② 红石、活塞、漏斗 / 发射器、铁轨与矿车接进实时刻循环（§3.13 `physics_kind` 新增取值 `rail`；`hitbox` 新增 `decal:<形状>` 贴片）。③ 鞘翅滑翔与烟花推进在 `McPlayer`；末影龙 / 末影水晶 / 凋灵由 `rule` 键 `bosses` 表驱动的运行期接到真实实体上。④ 袭击由「凶兆 + 32 格内有村民」触发；进度统计的 `block_broken / entity_died / recipe_crafted` 自动计数接线。⑤ `McEntity.damage` 的 `source` 新增两个布尔键 `pierce / projectile`；实体 `data` 里 `Vector3` 随存档往返。数据：方块 174 → 186、物品 274 → 300、实体 55 → 60、图集 437 槽。模块说明见 engine-modules 同日一节，设计与取舍见 decisions-log 同日一节。 |
| 2026-12-16 | v0.1.22（HUD 完备化 / 村民交易与创造目录 / 寻路修复 / Web 端收口） | **无成员变更**（`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56；T8 基线不动；不新增公开事件与钩子，另加 1 个 `mc:` 前缀的引擎内部事件 `mc:import_finished [ok: bool, slot: int]`，不在 `McEvents.EVENTS` 内）。新增 7 个 `rule` 键（§3.11 HUD 与开门段），既有表 `status_effects` 每项新增可选子键 `color`。皮肤须继承的引擎基场景 +9（26 → 35）：7 个常驻组件 `armor` / `offhand` / `attack` / `effects` / `durability` / `bossbar` / `feedback` 与 2 个屏幕 `trade` / `creative`。① §3.8 `McHUD.open()` 的皮肤替换把入参已绑的模型与方块位置转到皮肤实例并重新 `bind`；`inventory` 动作在创造模式下开 `creative`（玩家把游戏模式镜像到 meta `game_mode`）。② `McSave.import_file()` 在 Web 上改走浏览器文件选择器（`internal/save_web_import.gd`），完成后发 `mc:import_finished`；其余平台口径不变。③ `McPlayer` 冲刺视野角（`camera_fov` / `sprint_fov_add` / `fov_lerp`）。④ 实体数据 `data.can_open_doors`（`nav_3d` 既有的穿门标志）由 `rule` 键 `door_opener_entities` 在生成时置位，实体移动时由引擎开门。⑤ `McItems.register` 给每件物品登记隐式标签 `mc:all_items`。⑥ `internal/mesh_gen_bridge.gd` 新增 static `gen_applicable`（内部模块，不计 M），`stats` 多一个 `gen_applicable` 键。数据：`rules.json` 7 个新键的落值与效果颜色；HUD 贴图 12 张（盔甲图标、攻击冷却条、副手槽、效果底框、Boss 条、村民交易界面底图）与状态效果图标 39 张（原版 `textures/mob_effect/`，18×18；两套内置皮肤的 `effects` 场景经 `hud_effects` 的导出表 `icons`〔效果 id → 贴图〕按 id 引用，皮肤没配图标的效果回落成色块）。模块说明见 engine-modules 同日一节，设计与取舍见 decisions-log 同日一节。 |
| 2026-12-18 | v0.1.23（存档可靠性：原子写 / 先列后 meta / 失败不静默 / 坏档拒开） | **无成员变更**（`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56；T8 基线不动；不新增公开事件与钩子，另加 2 个 `mc:` 前缀的引擎内部事件 `mc:save_failed [slot: int, kind: StringName]` 与 `mc:hud_close_all []`，不在 `McEvents.EVENTS` 内）。新增 4 个 `rule` 键（§3.11 存档可靠性段）。既有成员的口径变化（签名不变）：`McSave.save()` 的 ok 只在全部文件写入并提交时为真（先写全部改动列、最后写 meta，任一失败不发 `save_saved`）；`McSave.load()` 在主文件缺失或损坏时回退读同名 `.tmp`；`McSave.has()` = 槽里有存档数据（不再只是 meta 文件在）；`McSave.list()` 把坏档也列出来并带 `damaged: true`；`McGame.start_world()` 遇到读不出的存档返回 `done(false)` 且不开局、原文件不动；`McGame.end_world(true)` 保存失败返回 `done(false)`，世界与 HUD 保留。新内部模块 `internal/save_status.gd`（失败事件、提示节流、被拒槽号、三句文案的 rule 读取）；标题屏列出坏档并提示，坏档的 Play 禁用；引擎直连开局路径改为成功才关自己。模块说明见 engine-modules 同日一节，病因、做法与验证见 decisions-log 同日一节。 |
| 2026-12-18 | v0.1.24（挂起实体入档：读档后没去的区块里的实体再存档不丢） | **无成员变更**（`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56；T8 基线不动；不新增事件、钩子与 `rule` 键，存档格式不变）。既有成员的口径变化（签名不变）：`McSave.save()` 导出的实体清单从此包含读档时因列未加载而挂起的当前层条目（§3.7 契约的「实体清单」）——「存档退出 → 读档 → 不去那个区块 → 再存档」不再丢掉持久生物、村民、驯服的宠物与远处的掉落物；挂起条目按存档形态写入，`data` 里的 `Vector3` 仍是 `{"__v3__": [x, y, z]}`；可重生成的类照旧不入档，其它层的实体照旧归引擎内部片段 `mc:layer_entities`。模块说明见 engine-modules 同日一节，病因、做法与验证见 decisions-log 同日一节。 |
| 2026-12-18 | v0.1.25（重生落点：非根层死亡回根层出生点，有床跨层回床） | **无成员变更**（`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56；T8 基线不动；不新增事件、钩子与 `rule` 键）。既有成员的口径变化（签名不变）：`McPlayer.request_respawn()` 先定层再定点（§3.3）——绑过床就切到床所在的层，床还在则重生在床边；床已不在或没绑过床而当前不在根层，则切回根层重生在 `Mc.world.spawn_point`。切层后目标区块的网格与碰撞要重建，冻结到区块就绪才放开；等待期间再死一次（重生点换了也一样）或世界结束都不会停在冻结态。玩家存档多一个可选键 `bed_layer`（床所在的层，睡床时记下；旧档没有它时按床在根层处理）。`Mc.world.spawn_point` 的口径不变（首次进入新层时沿用进入前的值，末地回程传送门依赖它）。模块说明见 engine-modules 同日一节，病因、做法与验证见 decisions-log 同日一节。 |
| 2026-12-18 | v0.1.26（死亡后不吸回掉落物：已死亡未重生的玩家不拾取） | **无成员变更**（`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56；T8 基线不动；不新增事件、钩子与 `rule` 键）。既有机制的口径变化：`kind` 为 `item` / `xp_orb` 的实体只在 `Mc.game.player` 存活（`health > 0`）时才会被它拾取——已死亡未重生时不拾取任何掉落物与经验球，不发 `item_picked_up`，经验不回账；重生后照旧。判生死的时机是拾取的那一刻，同一刻里先被打死、晚一步处理的经验球也不会被吸回。死亡惩罚（`death_penalty` 钩子）与 `keepInventory` 的读法不变；vanilla 包在 `keepInventory` 为真时仍掉经验球（登记为 C8），此前这个经验球会被当刻吸回，现在留在死亡地点。模块说明见 engine-modules 同日一节，病因、做法与验证见 decisions-log 同日一节。 |
| 2026-12-18 | v0.1.27（冻结的生物仍判远距消失：超出 despawn_far_dist 的自然生物照常消失） | **无成员变更**（`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56；T8 基线不动；不新增事件、钩子与 `rule` 键；刷怪环、上限、消失距离等数值一个没改）。既有机制的口径变化（§3.4 刷怪循环一段）：`entity_tick_range` 外或所在区块待定而冻结的 mob，此前整刻不 tick、连 `_tick_despawn()` 也走不到；`despawn_far_dist`（128）又比 `entity_tick_range`（80）远，冻结的自然生物永不消失，照算进 `mob_cap`。现在冻结只跳过 AI 与物理：`despawns` 的生物每刻仍判「超出 `rule("despawn_far_dist")` 即移除」，类别计数随之回落；闲置消失、白天燃烧等仍只在未冻结时结算，冻结的其它行为不变。`despawn_far_dist` 为 0（零包缺省）时照旧什么都不消失。模块说明见 engine-modules 同日一节，病因、做法与验证见 decisions-log 同日一节。 |
| 2026-12-18 | v0.1.28（末影龙每个存档只被击败一次：击败后不再重生，标志随存档走） | **无成员变更**（`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56；T8 基线不动；不新增公开事件与钩子，不新增 `rule` 键；另加 1 个引擎内部存档片段 `mc:bosses {"dragon_defeated": bool}`，不在公开名表内，旧档没有它时按「未击败」处理）。既有机制的口径变化（`rule` 键 `bosses` 的龙一段）：此前龙一死，下一刻就按「当前没有活龙 + 在 `layer` 层 + 进层刻数 ≥ `spawn_delay`」重新生成龙和 `crystal_ring` 的水晶；现在龙首次被击败时置「已击败」标志，之后这个存档里不再生成龙与水晶（离开末地再回来、存档再读档都成立）；尚未击败时的首次生成不变。出口门（`exit_block` / `portal_block` / `egg_block`）与自定义统计 `stat`（→ 进度 `free_the_end`）只在首次击败时结算一次。模块说明见 engine-modules 同日一节，病因、做法与验证见 decisions-log 同日一节。 |
| 2026-12-18 | v0.1.29（活塞移动：编辑原因 `moved`、方块数据随移动迁走、粘性活塞短脉冲吐块） | **无成员变更**（`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56；T8 基线不动；不新增公开事件与钩子）。`McWorld.edit()` 的 `cause` 取值集合 +1：`moved`（方块被活塞推到或拉到新位置，以及因此腾空的格子）——不结算掉落、不发 `block_broken`、不扣耐久，其余与 `pack` 相同：照常发 `block_edited`、通知六邻、进光照重算与网格重建、把所在列标记为已改动并随存档保存。`generation` 从此只在生成期使用（§3.1 与 §3.10 的 cause 清单同步改对：此前 §3.10 把它列在会发 `block_edited` 的 cause 里，代码从不为它发）。结算时方块数据的擦除规则改为按格子看最终状态：结算后是空气就擦；否则新旧方块不同、且本批没有 `moved` 写入落在这格才擦——被活塞移动的方块带着数据走，粘性活塞回拉时数据不再被同一刻「收活塞头」的那笔擦掉。新增 1 个 `rule` 键 `piston_move_ticks`（活塞伸出耗时，vanilla 2，零包 0 = 不做判定）：粘性活塞「收回」被求值的时刻距「伸出」不超过这个刻数时不回拉，方块留在前方（原版的吐块）。模块说明见 engine-modules 同日一节，病因、做法与验证见 decisions-log 同日一节。 |

## 10. 审查处置记录（v0.1.1；来源 `.scratch/mc-base-review/spec-api-review.md`；"落点"为本文章节，规格书侧落点见 spec §14；🟡 未采纳 = 0）
| # | 处置 | # | 处置 | # | 处置 | # | 处置 |
|---|---|---|---|---|---|---|---|
| R-01 | 采纳：§0 指标②、§2 容器方块、§3.1 `get_container`、§3.8 `bind` 只传 McInventory、§3.11 `use_block`、§3.13 `inventory_size`/`screen`、§4.5 | R-02 | 采纳：§0 判据、§3.3 结算顺序、§3.11 `rule`、§3.13 `cook_ticks`、§6 T3、§3.12 VanillaPack 清单 | R-03 | 采纳：§3.8 Viewport 归属（根 canvas_items + HUD SubViewport 由引擎持有） | R-04 | 采纳：§1 P1 口径、§3.1 raycast 真 DDA、§3.3 `look_target` 两射线取近、§3.13 `hit_kind`、§7 性能 |
| R-05 | 采纳：§1 autoload 理由改"约定 + tripwire"、§3.4 不可做、§6 T2 3D 节点正则、§8 风险 | R-06 | 采纳：§0 表删 McPhysics、§3.5 并入 McEntities、§6 T1 类名以 §0 为准、T2 `(?<![A-Za-z_])Input\.` + 剥离注释 | R-07 | 采纳：§3.12 VanillaPack 数据来源注（规格书 §2.1/§5 为主） | R-08 | 采纳：§3.4 燃烧 ≥12 经 rule、§3.11 can_spawn 注（数值同步在规格书 §3） |
| R-09 | 采纳：§3.13 McGenerator 跨界契约、§6 T4 同 seed 逐字节 | R-10 | 采纳：§3.1 `edit(cause)`、§3.3 `knockback`、§3.4 `teleport`/`launch`、§3.11 block_drops cause、§3.13 `blast_resistance`/`physics_kind` | R-11 | 采纳：§3.1 `block_material` 注、§3.13 `variants`/`render_kind`/`tint`/`light_emission_lit`、§5 顶点契约出黑名单 | R-12 | 采纳：§3.2 data.damage、§3.10 `item_damaged`/`item_broke`、§3.13 McItemDef/McStack |
| S-01 | 采纳：§3.4 `follow_range`、§3.13 `kind`/`physics_kind`、§2 边界场景 | S-02 | 采纳（规格书 §2.2 注 / §2.3；本文无 API 变化） | S-03 | 采纳：§3.3 `air`、§3.8 组件 id 18 个 | S-04 | 采纳：§3.3/§3.4/§3.13 health/max_health float |
| S-05 | 采纳：§3.3 tick ↔ 物理帧 bullet、§3.6 契约 | S-06 | 采纳：§3.7 `save` → Signal + 自动存档策略 | S-07 | 采纳：§3.10 载荷类型、§3.11 `ctx` 键表、§6 T4 类型化断言 | S-08 | 采纳：§3.4 单列表 + 节拍/消失/燃烧经 rule（规格书 §7.2/§7.3 同口径） |
| S-09 | 采纳（规格书 SP-n / `McInput` / 内部类标注；本文无变化） | S-10 | 采纳：§6 TrialPack W1 起、M1 末全量 | S-11 | 采纳（规格书 M1-09；本文无变化） | S-12 | 采纳（规格书 §11；本文无变化） |
| S-13 | 采纳（规格书 §5.2/§11；本文无变化） | S-14 | 部分采纳（规格书 §6.1 通用几何注；Bedrock DPI 逐元素表待 PO 截图） | S-15 | 采纳（规格书 §4/§10.1/SP-1；本文 §3.8 基场景契约不变） | S-16 | 采纳：§3.8 TranslationServer、§7 允许列表、§3.13 McItemDef |
| S-17 | 采纳：§3.12 单文件打包表 + 导出预设注 | S-18 | 采纳：§0 删 7 补 9、§3.1/§3.2/§3.3/§3.4/§3.5/§3.8/§3.11 对应行 | S-19 | 采纳（规格书 §8.2；本文 §3.12 引 P-14） | S-20 | 采纳（规格书 §9.1；本文无变化） |
| S-21 | 采纳（规格书 P-14） | S-22 | 采纳：§2 边界场景 level 口径 | S-23 | 采纳：§3.13 light_opacity 注 | S-24 | 采纳：§3.8 安全区设计常量、§7 必须经封装行 |
| S-25 | 采纳：§6 GUT 9.7.1 注 + gdUnit4 备选 | S-26 | 采纳（规格书 M1-15/§7.4；本文 §3.11 cause 口径） | — | — | — | — |

**A-01 · autoload → 门面（实测驱动，2026-12-03，lead 裁决；非审查项，来源 = W0-01 票尾实测记录）**：采纳——**事实**：Godot 4.7.2 下 `class_name McX` 与同名 autoload 并存，`--import` 即报 `Class "McBlocks" hides an autoload singleton.`（v0.1.1 §1 的"14 个同名 autoload"在编译期不成立）。**裁决**：autoload 收为 1 个门面 `Mc`（`public/mc.gd`，无 `class_name`）；service 保持 `class_name McXxx extends Node`，由 `Mc._ready()` 按 §1 加载序实例化、以 `Mc.xxx` 只读属性暴露、逆序卸载；服务间依赖只经 `Mc.xxx`，禁 `get_node("/root/…")`。**落点**：标题/状态 v0.1.2 · §0 预算 N 不变 / M +1（`Mc.version`）、登记表形态列 `autoload` → `Mc.xxx` · §1 autoload 清单 14 → 1（理由 + 实测事实 + 加载序）、命名注（门面无 class_name 例外）· §3 开头访问写法、各域标题（autoload）→（`Mc.xxx`）、全部调用写法 · §4 四走查改 `Mc.xxx.method` · §6 T1 门面断言 / T2 禁 `get_node("/root/Mc…")` 且 `Mc.` 合法 / T3 门面零包断言 · §7 封装表 · §9 v0.1.2。ADR：[decisions-log](../godot-reset/decisions-log.md) 2026-12-03 A-01。**待办**：W0-01 骨架同步改为门面。

**A-03 · API 命名修正（实测驱动，2026-12-03，lead 裁决；非审查项，来源 = 实测记录）**：采纳——**事实**：Godot 4.7.2 禁止覆写 `Object.set/get`，`McHooks.set/get` 编译期 Parse Error，已实现为 `set_hook/get_hook`（`public/mc_hooks.gd`）；服务类公开属性若做成 getter-only，T1 反射计数会把 `@x_getter` 算作成员而误红。**裁决**：§3.11 与 §4 调用写法统一 `Mc.hooks.set_hook/get_hook`；公开属性口径——服务类公开属性用普通 `var`（T1 反射计数口径，只读语义靠注释与 review 保证），门面 `Mc` 14 属性例外保持 getter-only。**落点**：标题/状态 v0.1.3 · §3.11 签名与契约、§4 走查示例 · §1 命名注 · §9 v0.1.3。ADR：[decisions-log](../godot-reset/decisions-log.md) 2026-12-03 A-03。
