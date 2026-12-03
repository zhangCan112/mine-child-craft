# McEngine + VanillaPack 规格与 API 对抗性架构审查（v0.1）

> 审查者：第二层对抗性架构审查（资深引擎架构师 + MC 技术专家视角）· 2026-12-03 · 结论：**需修订后再审**
> 对象：`docs/mc-base/spec-v0.1.md`（344 行全文，下称 **S**）、`docs/mc-base/engine-api-v0.1.md`（398 行全文，下称 **A**）
> 依据：decisions-log（P1/P2/P3/P3-补、三层框架、L2-1～5、L2-Q1～3、实施分工）· mc-canonical-verification（**以它为准**，条目记作 V#n）· existing-solutions-research §2/§4 · godot-facts-verification（条目记作 F#n）
> 规则：每条引用章节/原句（L=行号）；不臆测；未改被审文件、未 git 提交。

## 0 总体判断

**需修订后再审。** 骨架成立（三层切分、"原版 = 钩子缺省实现"、VanillaPack 走公开 API、T1–T7 守门、Spike 带退路），但 v0.1 不能直接拆票，原因四类：
1. **2a/2b 切分两头漏**：熔炉/工作台（方块实体·容器·交互）、骷髅箭/苦力怕爆炸/玩家被击退、工具耐久在公开 API 上**不可达**（M1-09/10/13/15 无法只经 API 搭出）；而疲劳表/回复/进食 32 tick/烧炼 200/XP 曲线/燃烧阈值又**写死在引擎**（R-01/02/10/12）。
2. **两份文档互相矛盾**：方块射线（S 说原生 `PhysicsDirectSpaceState3D`，A 自写 DDA）、燃烧阈值（12+ vs ==15）、刷怪节拍与消失规则、goal 选择器数量、试验包时点（R-04 及 §2 一致性条）。
3. **与已核实事实冲突**：`stretch/mode=viewport` 会让 3D 世界按 GUI 分辨率渲染（F3c 原文警告未被采纳，所引"事实核查 8-8"不存在）；S §3 仍载 V#49/#50/#34/#15/#46/#47 已修正的数值；1.21.4 jar 根本没有食物/工具/燃料数据（V#139）（R-03/07/08）。
4. **守门按规格落地即失效**：T2 正则 `Input\.` 命中合法的 `McInput.`，"唯一门"执法声明对继承 `CharacterBody3D` 的公开类不可达成（R-05/06）。
API 面"宁少勿多"大体做到（29 类/174 成员/42 字段经逐类复算与登记表一致）；可删 8 个成员、需补约 12 个；15 autoload 中 4 个理由偏弱，无致命问题。19 系统的生存链在**机制补齐后**成立，当前另有 5 项无归属系统（S-02）。

## 1 🔴 必改

| # | 问题 | 证据 | 修法 | 影响章节 |
|---|---|---|---|---|
| R-01 | **方块实体 / 容器 / 交互不可达**：VanillaPack 无法只经公开 API 搭出熔炉（3 槽 + 烧炼 tick + 点亮）与工作台（右键开 3×3）；A 自己把内部"熔炉方块实体"交给皮肤，违反其 T1"公开签名出现内部类型名 = 泄漏" | A §3.8 L190 "bind(model)（McPlayer / McInventory / 熔炉方块实体 / null）"；A §3.11 钩子表（9 条）无 use/interact；A §3.13 L262 McBlockDef 12 字无 screen/inventory；S M1-09/M1-10/M1-17 | 引擎加"容器方块"最小机制：`McBlockDef.inventory_size:int`、`McBlockDef.screen:StringName`（交互→组件 id）、`McWorld.get_container(pos)->McInventory`（+3）；新钩子 `use_block(pos,state,player,tool)->bool`（0 成员，覆盖点火/门/告示牌）；烧炼逻辑（燃料/进度/经验/`lit` 翻转）全部在 VanillaPack（`block_edited` + `McClock.schedule`）；`bind` 只传 `McInventory` | A §3.1/3.8/3.11/3.13、§6 T4；S M1-09/10/17、§10.1 W3/W4 |
| R-02 | **原版数值写死在引擎**：P3-补 明列"生存数值"属 2b；A 把疲劳表、自然回复 4 s/0.5 s、饥饿 0 扣至 1（=普通难度）、进食 32 tick、击退 0.4/暴击 ×1.5、XP 升级曲线、烧炼 200 tick（McRecipe 无 cook_ticks）、燃烧阈值、>128 消失当"引擎机制"→ T3"零包可启动 ⇒ 引擎不含原版内容"不成立（零包玩家仍有原版饥饿回复） | A §3.3 L130 "生存结算是引擎机制：疲劳表（疾跑 +0.1/m…）"；L127 "add_xp # 原版升级曲线"；A §3.4 L153；A §3.13 L264 McRecipe；decisions-log L97；S §1.2 L26 "不含：任何原版内容" | 两份文档先写判据："凡 Wiki 可查的玩法数值 = 数据（def 字段 / 钩子 / 包注册的规则表），引擎只留结构常量（20 Hz、结算顺序、钳位）"。最小改法：`McHooks` 加 1 个 `rule(name, default)->Variant` 钩子（VanillaPack 一次注册全部数值；难度/游戏规则 12-6 也走它，`doDaylightCycle`/`naturalRegeneration` 才有数据面）；`McRecipe.cook_ticks:int`；§3.3 改"结算是机制、数值由钩子供给" | A §0 指标③、§3.3/3.4/3.6/3.11/3.13、§6 T3/T4；S §1.2、§1.3 P3-补、12-6 |
| R-03 | **HUD 缩放方案与 Godot 事实矛盾**：`stretch/mode=viewport` = 根 Viewport 固定为基准尺寸先渲染再整体缩放，3D 世界随之按 GUI 分辨率渲染（iPad 2048×1536、s=6 → 341×256）；事实核查明言"两者不能同时全局生效，需 spike 取舍或 3D 与 UI 分 Viewport"；引用编号"8-8"不存在（应为 F3c/3d）；`aspect=integer` 是 4.3 前旧键名 | S §6.2 L182 "项目 stretch/mode=viewport + aspect=integer … 高（事实核查 8-8）"；F3c "viewport：根 Viewport 固定为基准尺寸先渲染再整体缩放"、"像素风 HUD 用 viewport+integer，3D 用 canvas_items——两者不能同时全局生效"；F3d `stretch/scale_mode=integer` | 根 `canvas_items` + `scale_mode=integer`（3D 全分辨率、2D 整数倍），HUD 放独立 `SubViewport`（尺寸 = GUI 画布，nearest 放大 s 倍）或由皮肤根 Control 做整数缩放；补 Spike S6（iPad Safari 实机：HUD 像素是否清晰、3D 分辨率是否全幅）；改写 §6.2 与引用 | S §6.2、§11、M1-17/18；A §3.8（皮肤根节点的 Viewport 归属） |
| R-04 | **方块射线 P1 口径冲突 + `look_target` 契约歧义**：S 两处写"射线 PhysicsDirectSpaceState3D（P1）"，A 却自写"体素 DDA"；`look_target()` 写"超 reach 视为无目标"（单一 reach），正典是方块 4.5 球 / 实体 3.0 圆柱——未说两条射线如何合并、谁先 | S §1.3 L31、§4 L125 "物理/射线/寻路/噪声/动画 用 Godot 原生（P1）：CharacterBody3D、PhysicsDirectSpaceState3D…"；A §3.1 L90 "体素 DDA：确定性、不依赖碰撞形状、可命中流体"；A §3.3 L125；V#12 | 二选一并两份同改。建议：**方块目标射线 = 自写 DDA 作为 P1 显式例外**（理由：Godot 射线打不到流体面/非满块精确面，且 headless 对拍需确定性），实体射线/视线用原生；`look_target()` 改为"McWorld.raycast(4.5) 与 McPhysics.raycast(3.0) 取近者，McRayHit 标明 hit_kind"；§7 性能契约"每 0.5 格一步"改为真 DDA（无固定步长） | A §3.1/3.3/§7；S §1.3、§4、§8.3 |
| R-05 | **McPhysics"唯一门"执法声明不可达成**：`McEntity`/`McPlayer` 公开继承 `CharacterBody3D`，`position`/`velocity`/`add_child` 都是继承来的公开成员；包可 `e.position=`、`set_deferred("velocity")`、`Area3D.new()` 绕过，T2 只拦 `move_and_slide|\.velocity\s*=`；§1 用"唯一门才能执法"作为 autoload 存在理由不成立 | A L138 "class_name McEntity extends CharacterBody3D"、L116；A L48 "McPhysics 一个物理空间，'唯一门'才能执法"；A §6 L349 T2 禁词表；A §3.4 L154 不可做"goal 里改 velocity / move_and_slide / position"（position 不在正则里） | 措辞降级为"防误用 + 文档约定 + 正则 tripwire"，不再当执法承诺；T2 补 3D 节点专属正则（`\.position\s*=|global_position\s*=|set\(|set_deferred|Area3D|StaticBody3D|CollisionShape3D|CollisionObject3D`，皮肤 Control 目录白名单）；M2 评估 McEntity 改组合（内部 CharacterBody3D）；McPhysics 2 成员并入 McEntities（见 S-18） | A §0、§1 autoload 理由、§3.5、§6 T2 |
| R-06 | **T2 正则误伤合法用法；T1 解析的登记表类名不一致**：`Input\.` 命中 `McInput.register_action`（A §3.9 要求包在 `_setup` 调它）→ 所有合规包全红；`Timer.new`/`user://` 注释误报；§0 表写 `McPhysics`，§3.5 标题 `McPhysicsAdapter`，§7 又写 `McPhysics` | A §6 L349 "`Input\.\|_input\(`"；A L201 "register_action … 仅 _setup 期"；A L27 vs L155 vs L365 | 改为 `(?<![A-Za-z_])Input\.`；禁词只扫非注释代码（或注明注释也红、要求注释不写禁词）；统一类名（建议 `McPhysics`） | A §0 表、§3.5、§6 T1/T2 |
| R-07 | **事实错误：1.21.4 jar 没有 item 数据**：S 把 `assets/minecraft/items/`（1.21.4 的**物品模型定义**）当作"food 组件/工具组件"复核源；食物、工具速度/耐久、燃料、硬度、移速、攻击力在 1.21.4 全是代码常量，`data/minecraft/item|block|fuel` 1.21.5 才数据化 → 复核源不可得，flash 会去找不存在的字段 | S §3.1 L87 "Wiki … + jar `items/` food 组件"；L90 R13 "jar `items/*.json` 组件"；L109 R10 同；L111 R12；V#139 "`data/minecraft/item|block|fuel` 在 1.21.4 不存在（1.21.5 才数据化）" | R10/R12/R13 复核源改为 minecraft-data `items/foods` + wiki 镜像 + V§3 待核清单；12-4 加注"锁 1.21.4 ⇒ 食物/工具/燃料/硬度/移速全部靠 minecraft-data + wiki 补数，jar 只给配方/掉落/标签/世界生成"；或改锁 ≥1.21.5（PO 定） | S §3.1、§3.2、§5.1、12-4 |
| R-08 | **S §3 数值与 V（权威）不一致**：日落 12000–13800（V#49：12000–13000，夜 13000–23000）、"每 10 s −1"（V#50：≈7.4 s 或刻表插值；A §3.6 已用 12040/13670 正确）、骷髅箭 2–4（V#34：Java 普通 3–4）、§9.2 A6 "23 格"（V#15：ceil，23 格剩 1 HP、23.5 致死）、R1–R5 仍列"待复核"（V#46/#47/#39/#45 已定）、§7.3 原版列"群 1–4"（V#38：plains 4–4） | S L85、L199、L286、L100–104、L223；V#15/#34/#38/#39/#45/#46/#47/#49/#50；A L165 | S §3.1 改数或改引用为 V#n；§3.2 的 20 组按 V 结论重排（已定 → 直接写值；仅剩 V§3 清单）；A6 改"23 格剩 1 HP / 24 格致死"；§7.3 原版列同步 | S §3.1、§3.2、§7.1、§7.3、§9.1、§9.2 |
| R-09 | **`McGenerator.apply`"只写本区块"与树跨界矛盾**：树冠跨区块要么被截断（可见接缝），要么写邻区块（依赖加载顺序、非确定） | A L266 "apply 用 world.fill / edit 写本区块 … rng 按 (seed, chunk_pos, 规则 id) 派生，确定性"；S M1-02 "散布橡树" | 契约改为："decorate/structure 阶段须按 (seed, 规则 id) 确定性计算 ±1 区块邻域内的特征，只应用落在本区块的部分；写入邻区块禁止"；S4 判据加"同一 seed 两次生成逐字节相同 + 边界树完整" | A §3.13；S M1-02、§8.2、§11 S4 |
| R-10 | **投射物 / 爆炸 / 玩家被击退 缺口**（M1-13/15 不可达）：骷髅箭——goal 禁改 velocity/position，McEntity 无 teleport/launch；苦力怕——`edit()` 无 cause 参数（事件 cause 分 explosion 却无法由包产生）、McBlockDef 无 blast_resistance；玩家——McPlayer 无 knockback（僵尸打玩家无击退，A5"击退手感"不可对拍） | A L154 不可做"goal 里改 velocity / move_and_slide / position"；A L86 "edit(pos, state) -> bool"；A L262 字段表；A §3.3 L118–128 无 knockback；S §7.4 L233 "击退 dir×0.4 + up×0.4" | `McEntity.teleport(pos)`、`McEntity.launch(v)`（或 `McEntityDef.physics_kind: character|ballistic|static` +1 字）；`edit(pos, state, cause := &"pack")`（同数）；`McBlockDef.blast_resistance:float`；`McPlayer.knockback(v)` 并在 `damage()` 契约写明"source.attacker 非空时自动 0.4/0.4 击退" | A §3.1/3.3/3.4/3.13；S M1-13/15、§7.4 |
| R-11 | **P2 方块渲染缝不真实**：`block_material`"可整体换着色器"，但 §5 把"surface 与顶点格式（UV、顶点色通道含义）"列为永不公开——换着色器必须知道顶点格式；`McBlockDef.visual: PackedScene` 每 def 一个、不随状态变（facing/half/axis/lit），未定义立方体 vs 非立方体（火把/花/楼梯）给网格器的输入、草/叶 colormap 染色无字段；`light_emission` 不随 `lit` 变（熔炉烧炼 13 不可表达，S R8） | A L84 "block_material: ShaderMaterial # 表现层缝（P2）…可整体换着色器"；A L333 黑名单"surface 与顶点格式"；A L262 "visual: PackedScene # 离线烘好的模型场景"、"light_emission: int"；S L107 R8、L263 | 公开一份"顶点契约"（COLOR.rgb = 光照×AO、UV = 图集、tint 通道等）进 `public/` 文档而非黑名单；`visual` 改为状态→模型映射（`variants: Array[{props 子集, scene}]`）并补 `render_kind: cube|cross|custom|none`、`tint: bool`；`light_emission` 允许按 `lit` 给两档（或 `light_emission_lit`） | A §3.1/3.13/§5；S M1-03/04、§4 |
| R-12 | **工具耐久归属未定义**：`McItemDef.durability` 有字段，但栈 `data`"引擎不解释"、无"物品受损/耗尽"事件与钩子 → M1 木镐 59 耐久无人扣减；`block_broken` 事件载荷含 player，但事件"不得修改载荷对象"使包侧扣耐久合法性问题模糊 | A L114 "data 是包自定义字典（耐久 / 附魔…），引擎不解释"；L263 "durability 0 = 不坏"；L222 订阅规则；S M1-09/M1-13、V#29 | 引擎持有栈 `data.damage`（保留键）并在可采集破坏/命中时扣减、耗尽即碎（机制）；数值仍来自 def；或至少加 `item_damaged(stack, pos)` 事件并写明"事件 handler 可改玩家库存" | A §3.2/3.10/3.13；S M1-09 |

## 2 🟡 建议

| # | 建议 | 证据 |
|---|---|---|
| S-01 | `McEntityDef` 缺 `follow_range`（`can_see` 写"def 视距"却无字段）、缺 `kind`（mob/item/projectile/falling_block）——引擎对"掉落物 = `minecraft:item` 携带一个栈"是隐式特判，VanillaPack 无数据面可声明 | A L144、L72、L265 |
| S-02 | 无 M1 归属系统 5 项：第一人称手持/挥手（S §6.1 列了，19 系统无人做）、粒子（破坏/暴击/火焰，连"不做"都没写）、经验球（§7.1 "M1 只做掉落物 + 经验球"，无系统）、设置页（暂停菜单"设置"按钮）、主菜单/世界选择（组件 id 有 `title`）。各补一行"做到/不做到"或明确进 M2 | S L64–66、L176、L174、L207 |
| S-03 | 组件 id 13 个缺 `air`/`armor`/`crosshair`/`item_name`/`held_item`；`McPlayer` 无 `air` → 溺水气泡（A6 对拍项"气泡 10"）无状态源也无 HUD 落点 | A L190、L118–128；S L168、L286 |
| S-04 | `health: int`（McPlayer/McEntity）应为 float：正典伤害含 0.5（钻剑暴击 10.5、无盔甲僵尸困难 4.5） | A L118、L139；V#22/#33 |
| S-05 | tick(20 Hz) ↔ 物理帧(60 Hz) 的驱动方式未写：velocity 每 tick 设一次保持 3 帧？步高 0.6 / 潜行边缘按帧还是按刻？另补事实核查"4.7.2 CharacterBody3D 有无原生步高"（F 表无此项） | A L130、L168；F8b |
| S-06 | `McSave.save()->bool` 却"写后 force_fs_sync 并等 ≥ 1 s"——同步阻塞 1 s；应改 `-> Signal`/await（与 `start_world` 同形）并说明 `force_fs_sync` 无完成回调（F1b）；补自动存档策略（间隔、区块卸载时、退出时） | A L175、L181；F1b |
| S-07 | 事件载荷 `args: Array` 无类型；T4 只"对每个钩子签名做一次类型化调用"；各钩子 `ctx` 键名未列（break_ticks/entity_drops/can_spawn）→ 事件加 typed signal 或 T4 扩展；§3.11 补 `ctx` 键表 | A L212–222、L351、L234–238 |
| S-08 | 一致性：S §7.2 "两选择器 goalSelector/targetSelector" vs A 单一 `goals` 列表（Bedrock 口径）→ 统一为单列表并注明与 Java 差异；`GoalSelector` 标注内部类；S §7.3 "每秒扫环带投点、僵尸 1–3" vs A "每刻每区块每类别 1 点、按 def 群体大小"；S M1 ">128 即删" vs A "32–128 随机消失是引擎机制"；燃烧 S "`skyEffective>=12 && 头顶透光`" vs A "`get_sky_light == 15`"（V#43：≥12） | S L211、L223–225；A L153 |
| S-09 | 命名：S `InputAction` ↔ A `McInput` 动作；S §11 Spike S1–S5 与研究文档拉取片 S1–S8 同名（§10.1 W0 同一格 "Spike-1/2/3/4 过；资产拉取 S1–S4 / S7"）→ Spike 改 SP-n；`WorldTopology` 标注内部 | S L185、L301、L319；研究 §3 |
| S-10 | T4 时点：A 把 T4 列入门禁顺序（gdlint→T1→…→T4），12-10 默认 M2 末才有 TrialPack → W1 起即放最小 TrialPack（1 方块 1 配方）随 M1 增长 | A L344、L356；S L337 |
| S-11 | M1-09 "16 条配方全通"含**箱子**（M4 才有 UI/容器）与**面包**（M1 无小麦：农耕 M4、无村庄）→ 二者在 M1 是死内容：箱子随 R-01 容器机制进 M1 或从 16 条剔除；面包改"仅 headless 合成测试" | S L56、L64、L72；V#5 |
| S-12 | Spike 判据漏洞：S1 4–8 ms 无结论且"分片 ≤ 4 ms"可无限切薄（改吞吐 + "区块生成→可见 ≤ N 帧"）；S2 15–30 MB 无结论；S3 未指明设备与格式（预烘后 = 什么格式）；S4 "16×16 区块 ≤ 2 ms"未说是否含 384 高全列；S5 判据列截断成"不过"（无阈值）；全部未写测量设备（iPad Safari / 桌面 Chrome） | S L319–323 |
| S-13 | 风险漏项：① Web 首载体积预算（pck ≈ 6.6 + 3.3 + 0.6 + 5–15 MB，M2 + 21.7 MB 音效；wasm32 堆上限，F10c ④）；② 区块碰撞形状构建/更新成本未进 S1；③ `AStarGrid2D` 是 2D，M3 洞穴/多层需分层网格或 AStar3D，P1 口径要提前写；④ 15 autoload 本身启动成本可忽略（每个 = 一个脚本实例），真正的启动成本是 S3 的数据加载——写明以免优化错对象 | S L319–323；F7a–7d |
| S-14 | HUD 规格不足以让 flash 直接实现：缺槽距/图标尺寸/字体与阴影/物品名淡出时长/面板标题/提示框/Bedrock 按钮几何与 DPI 规则；元素表无"锚点 + 偏移公式 + 尺寸 + 贴图文件"四件套 → 补一张逐元素表，Bedrock 皮肤标"中置信"的数值先以 PO 截图校正 | S §6.1–6.3 |
| S-15 | Wyvernbox 改造工作量未估：其库存模型 ≠ `McInventory`，基场景必须绑 `McInventory`（A §3.8）→ S1 "可加载"≠"可改皮肤"；W3 前加 1 天"基场景绑 McInventory"试改；基场景拖拽应用 Control 原生 `_get_drag_data/_can_drop_data/_drop_data`（P1） | S L126；A L190 |
| S-16 | 显示名/本地化无 API：McBlockDef/McItemDef 无 name/translation key，S §5.1 的 zh_cn.json 无落点 → 用 Godot 原生 `TranslationServer`（P1）+ 键 `block.minecraft.<id>`，VanillaPack 出 `.translation`；A §7 允许列表补 `TranslationServer` | S L142；A L262–263、L364 |
| S-17 | 包数据千级 `.tres` 单文件 → manifest 允许单文件打包表（Array 资源）以便 S3 "不过"退路可表达；导出预设显式勾"文本资源转二进制"（F10b 默认开，但要写进规格） | A L254–256；F10b |
| S-18 | 可删/可并成员（预算 M 174 → 166 再补）：`McGame.world`（= McWorld autoload）、`McHooks.invoke`（= `get().call`）、`McRecipes.all()`（M2+，违反 D7 "不为未来发明接口"）、`McBlocks.ids`/`McItems.ids`、`McWorld.layer`（D7 自述）、`McHUD.debug_visible`（内部）；McPhysics → McEntities（−1 类 −1 autoload）。需补：`McGame.end_world(save := true)`（训练营会话结束）、`McWorld.spawn_point: Vector3`（重生点，床 M4）、`McPlayer.request_respawn()`（`death` 组件按钮无回调） | A L77–78、L84、L228、L112、L102、L185 |
| S-19 | 世界生成"合格口径"主观（"玩家肉眼可识别为原版"）→ 改可量：高度分位（P5/P50/P95 落在 plains 样本带）、水面占比、树密度（jar `worldgen/biome/plains.json` 推算）、矿脉 y 直方图对 jar；"平原起伏 ≈ ±30 格"偏高需 R19 复核 | S L246–249 |
| S-20 | §9.1 缺行：M1-06 溺水 300 tick/2 HP·s、M1-08 10/40·0.75·6000（V 未复核，第二批）、M1-05 放置校验链/附着 1 刻、M1-14 goal 抢占、M1-01 存档 round-trip（A8 只有手玩） | S L268–277；V§3 |
| S-21 | "不复刻 1.21 真实生成器"与 L2-Q3"正典优先：有数据表就导入"的张力未在拍板记录留痕（worldgen 也是数据表）→ 进 §5 清单 D1 | S L246；decisions-log L70 |
| S-22 | `level`(0…8) 是流体模拟等级（8 = 源），不是原版 blockstate `level`(0–15，源 = 0)；公开属性同名易混 → 文档注明并在预烘时转换 | A L114、L89 |
| S-23 | `light_opacity`/`light_emission` 每定一个值：M1 水 opacity（正典 1）要写明；M2 定向不透明度（台阶/楼梯/树叶）前必须改成按状态 | A L262；V#48 |
| S-24 | Bedrock 安全区：Web 不实现 `get_display_safe_area()`，默认 shell 无 `viewport-fit=cover`（F3b）→ 皮肤"安全区留白"= 设计常量而非运行时测量，S §6.2 与 A §7 改口径 | S L184；A L365 |
| S-25 | A §6 写定 GUT 9.7.1，但对照表最高列 4.7.1（F9a）→ 标注"W0 装后跑通为准，不过则 gdUnit4 v6.2.x" | A L344；S L292 |
| S-26 | S M1-17 "做到什么"漏准星以外的第一人称表现（手持物/挥手）与"设置"；M1-15 "做到什么"未写爆炸方块破坏口径（威力 3 = 半径？与 blast_resistance 的关系）→ 拆票前补 | S L62、L64 |

## 3 VanillaPack 纯 API 可达性矩阵

| 需求域 | 公开 API | ✅/❌ | 备注 |
|---|---|---|---|
| 方块定义与状态属性（facing/half/attach/lit/level） | McBlockDef.properties · McBlocks.state · McBlockState.with | ✅ | |
| 硬度/挖掘公式/采集等级/瞬破 | hardness · in_tag(needs_*/mineable) · 钩子 break_ticks | ✅ | |
| 方块掉落表（树叶/砂砾/矿石，时运/精准） | 钩子 block_drops（tool 栈 data 带附魔） | ✅ | |
| 方块破坏经验（煤矿 0–2） | xp_reward(entity, ctx) 仅实体 | ❌ | 泛化 source 为实体或方块位置 |
| 放置校验链 / 附着 / 邻居更新 | edit · support · is_replaceable · 钩子 can_edit | ✅ | can_edit 对哪些 kind 咨询未写 |
| 方块渲染（状态→模型、立方体/非立方体、染色） | visual: PackedScene（每 def） | ❌ | R-11 |
| 发光（火把 14；熔炉 lit 13） | light_emission:int | 🟡 | lit 不可表达（R-11） |
| 交互（开工作台/熔炉、点火、门） | 无 | ❌ | R-01 |
| 方块实体 / 容器（熔炉 3 槽、箱子 27） | 无（bind 传内部"熔炉方块实体"） | ❌ | R-01 |
| 熔炉逻辑（燃料/进度/经验/点亮） | smelt_result · fuel_ticks · xp · McClock.schedule | 🟡 | 缺容器 + cook_ticks（R-01/02） |
| 配方（有序/镜像/无序/烧炼/燃料） | McRecipes · McRecipe | ✅ | cook_ticks 缺 |
| 物品定义（堆叠/食物/工具/耐久/放块） | McItemDef | ✅ | |
| 工具耐久扣减 | durability 字段，无机制/事件 | ❌ | R-12 |
| 物品栈 / 库存 / 合并 | McStack · McInventory | ✅ | |
| 掉落物实体（拾取 10/40、合并 0.75、6000） | 引擎隐式特判 minecraft:item，无 kind 字段 | 🟡 | S-01 |
| 经验球 / 升级曲线 | add_xp（曲线在引擎） | 🟡 | R-02 |
| 生存数值（疲劳表/回复/饥饿伤害/进食 32） | 字段有、数值在引擎；exhaustion 钩只能归零 | ❌ | R-02 |
| 生命 / 伤害 / 无敌帧 / 死亡掉落 / 重生 | damage · heal · 钩子 damage_amount/death_penalty · 信号 died/respawned | 🟡 | 缺 request_respawn（S-18） |
| 氧气 / 溺水 | 无 air | ❌ | S-03 |
| 玩家被击退 | McPlayer 无 knockback | ❌ | R-10 |
| 实体定义 / 模型 / 动画 / 音效 | McEntityDef.visual · play_anim | ✅ | |
| 行为 goal（追击/逃离/诱惑/游走/看玩家） | McGoal · add_goal/remove_goal · hurt 信号 | ✅ | |
| 寻路 / 视线 / 索敌视距 | nav_to · can_see（无视距字段） | 🟡 | S-01 |
| 刷怪规则（亮度/距离/上限/草地） | 钩子 can_spawn · count_in | ✅ | 环带几何与节拍在引擎（R-02 判据适用） |
| 白天燃烧 / 消失 / 随机消失 | burns_in_daylight · despawns（阈值在引擎，S/A 冲突） | 🟡 | S-08 |
| 骷髅箭（投射物） | 无（goal 禁改 velocity；无 launch/teleport） | ❌ | R-10 |
| 苦力怕爆炸（方块/实体/击退） | overlap + damage + edit 可拼；edit 无 cause、无 blast_resistance | ❌ | R-10 |
| 世界生成（地形/树/矿/水/基岩） | McGenerator · FastNoiseLite · fill | ✅ | 跨界树 R-09 |
| 光照 / 昼夜 / 天光系数 | light_emission/opacity · sky_light_factor · get_block_light/get_sky_light | ✅ | |
| 静态水 / 游泳 / 水阻 | is_fluid · fluid_level · pose | ✅ | |
| HUD 两套皮肤 | McHudSkin · 基场景 · register_action(touch_button) | 🟡 | 组件 id 缺项、手持物无组件、分辨率方案 R-03 |
| 显示名 / 中文 | 无 | ❌ | S-16 |
| 音效 / 语音 | McAudio | ✅ | 音效 M2（12-5） |
| 存档（方块/实体/玩家/包片段/导出） | McSave · register_fragment | ✅ | save 应 await（S-06） |
| 难度 / 游戏规则（doDaylightCycle 等） | 无数据面 | ❌ | R-02 |
| 第三层：训练营自定义怪/方块/配方/皮肤 | §4.1–4.3 走查 | ✅ | |
| 第三层：时限 / 家长面板 / 共享背包 | McClock.schedule · McHUD.open + 存档片段 · McInventory | ✅ | 缺 end_world（S-18） |
| 第三层：小镇手工区域 | McGenerator structure 阶段 · fill | ✅ | 区域层 M3+（②-3） |
| 第三层：粒子/特效 | 无 | ❌ | S-02 |

## 4 P1 原生优先核对表

| 系统 | Godot 原生（P1 要求） | 规格书 | API | 判定 |
|---|---|---|---|---|
| 玩家/实体碰撞 | CharacterBody3D + 区块碰撞形状 | ✓ M1-07 | ✓ | ✅ |
| 重力/阻力驱动 | 原生 move_and_slide，引擎每刻设 velocity | ✓ | ✓ | ✅（20↔60 Hz 写法待补 S-05） |
| 步高 0.6 / 潜行边缘 | Godot 无原生（待核） | 自写（未列入 §1.3 自写白名单） | 自写 | 🟡 列入白名单 + 补事实核查 |
| 方块目标射线 | PhysicsDirectSpaceState3D（S §1.3/§4） | 原生 | 自写 DDA | ❌ 冲突 R-04 |
| 实体射线 / 视线 | 原生 | 原生 | McPhysics.raycast · can_see 原生 | ✅ |
| 噪声 | FastNoiseLite | ✓ | apply 内直接用 | ✅ |
| 寻路 | AStarGrid2D / NavigationServer | ✓ | AStarGrid2D（2D） | 🟡 M3 多层预案 |
| 动画 | AnimationPlayer | ✓ 离线采样 | ✓ | ✅（Molang 采样器 = Godot 无） |
| 实体模型导入 | L2-Q1 口述"→ glTF → 原生导入"；研究 §1.7 改直烘 ArrayMesh | 直烘 | visual PackedScene | 🟡 与拍板措辞不一致 → §5 清单 |
| 粒子 | GPUParticles3D | 未用、未写"不做" | 无 API | 🟡 未定 |
| 图像/图集 | Image/ImageTexture（离线） | 离线 | 内部 | ✅ |
| 存档压缩 | FileAccessCompressed / PackedByteArray.compress | 未写 | 未写 | 🟡 写明用原生 |
| 随机 | RandomNumberGenerator（PCG32） | — | rng 派生 | ✅ |
| 网格化 / 体素光 / 流体 / 计划刻 / 注册表 / 存档 | Godot 无 | 自写 | 内部 | ✅ 允许 |
| HUD 拖拽 | Control 原生 drag/drop | Wyvernbox 改 | 基场景脚本 | 🟡 S-15 |
| 天空 / 雾 | Sky / Environment（M2） | M2 | 引擎持有 | — |

## 5 待 PO 拍板清单（合并去重，每条默认选项）

| # | 事项 | 来源 | 默认选项 | 备选 / 备注 |
|---|---|---|---|---|
| P-01 | M1 怪物/生物子集 | S 12-1 | 僵尸、骷髅、苦力怕 + 猪、牛 | 骷髅箭依赖 R-10 |
| P-02 | 世界高度 | S 12-2 / SP-5 | −64..320 惰性区段 | 裁剪 0..256 |
| P-03 | HUD 基座 + 两套皮肤完成度 | S 12-3 + A D2 | Wyvernbox 改皮肤；Bedrock 先做快捷栏/血饥/动作键/物品栏 | 自写 Control；S-15 试改后再定 |
| P-04 | HUD/3D 分辨率方案（新增） | R-03 / F3c | 根 canvas_items + HUD SubViewport 整数倍 | 纯 viewport（3D 低分辨率，不建议）——需 SP-6 实机 |
| P-05 | 数据版本锁定 | S 12-4 + R-07 | 锁 1.21.4；食物/工具/燃料/硬度/移速由 minecraft-data + wiki 补数 | 改锁 ≥1.21.5 可全走 jar 数据 |
| P-06 | 音效是否进 M1 | S 12-5 | 不进（M2 21.7 MB） | 只 block/step/dig/ui ≈16 MB |
| P-07 | 难度与游戏规则 | S 12-6 + R-02 | 普通 + 固定规则；数值经 `rule` 钩子由 VanillaPack 提供 | 简单难度 = 第三层覆盖 |
| P-08 | 床 / 睡眠 | S 12-7 | M4 | — |
| P-09 | M1 验收平台 | S 12-8 | 桌面 + Chrome Web；iPad Safari 末周 | Spike 判据须写明设备（S-12） |
| P-10 | 实体几何来源 | S 12-9 + L2-Q1 措辞 | bedrock-samples 直烘（偏离口述的 glTF 路径，请确认） | JsonEM 校正优先 |
| P-11 | 第三层试验包时点 | S 12-10 + A T4 | **M1 末（W6）**，W1 起放最小 TrialPack | M2 末（则 A 门禁顺序须改） |
| P-12 | M1 可视距离 | S 12-11 | iPad 6 / 桌面 10 区块 | 统一 8 |
| P-13 | UI 语言 | S 12-12 | 中文 | 英文 |
| P-14 | 原版生成器验收口径 | A D1 + S §8.2 + L2-Q3 | 相似地形 + 范围对拍，不复刻种子 | 复刻密度函数（工作量大，但合 L2-Q3） |
| P-15 | 时限/家长面板要不要引擎级会话 API | A D3 | 不加；但补 `McGame.end_world()` | — |
| P-16 | 存档槽位与导出格式 | A D4 | 3 槽 + 导出 zip；格式进 ADR | — |
| P-17 | 零包缺省是否正式承诺 | A D5 + R-02 | 承诺，前提是 R-02 判据落地（否则"零包无原版内容"不成立） | — |
| P-18 | 自定义 id/事件前缀强制 | A D6 | 强制（T2 加规则） | — |
| P-19 | 多层入口时机 | A D7 | M5 再加 | — |
| P-20 | 方块目标射线自写 DDA 作为 P1 例外（新增） | R-04 | 批准例外并写入 S §1.3 | 坚持原生（放弃流体面命中与确定性） |
| P-21 | 方块实体/容器机制归属（新增） | R-01 | 引擎提供"容器方块"最小机制，熔炉/箱子逻辑在 VanillaPack | 熔炉整体进引擎（违反 P3-补，不建议） |

## 6 给修订者的清单

1. **先定两条判据并写进 S §1.2 与 A §0**：①"Wiki 可查玩法数值 = 数据"（R-02）；②"P1 自写白名单"补 DDA、步高/潜行边缘、Molang 采样器、网格化（R-04、§4）。
2. **A 改 API**：R-01 容器机制三字段 + `use_block` 钩子；R-10 `teleport/launch/knockback/cause/blast_resistance`；R-11 顶点契约 + 状态→模型映射 + lit 发光；R-12 耐久机制；S-01 follow_range/kind；S-03 air + 组件 id；S-18 删 8 补 5；更新 §0 登记表（N/M/D 重新计数，预算是否上调一并写）。
3. **A 改守门**：R-05 措辞 + 正则；R-06 词边界与类名统一；T4 加事件/ctx 类型化（S-07）；T3 加"零包无原版数值"断言（R-02 落地后）。
4. **S 改数值**：按 V#n 全量同步 §3.1/§7.1/§7.3/§9.2（R-08）；R10/R12/R13 复核源（R-07）；§3.2 重排为"已定 / V§3 待核"。
5. **S 改 HUD**：§6.2 分辨率方案（R-03）、补逐元素锚点/偏移/尺寸/贴图表（S-14）、安全区口径（S-24）、组件 id 对齐 §6.1（S-03）。
6. **S 改系统表**：补 5 个归属（S-02）；箱子/面包口径（S-11）；爆炸方块破坏口径（S-26）；生成器跨界契约与可量合格线（R-09、S-19）。
7. **S 改 Spike**：SP-1～SP-5 判据补阈值/设备/吞吐（S-12），新增 SP-6 HUD 分辨率；Spike 编号改 SP-n（S-09）。
8. **S 改验收**：§9.1 补 5 行（S-20）。
9. **一致性收尾**：S-08/S-09/S-10/S-25 各条；A §9 变更记录登记本轮；P-01～P-21 交 PO。
10. 修订后重审重点：R-01/R-02 的最终形态（容器机制与 `rule` 钩子是否真的"加一行数据不改引擎"）、更新后的登记表复算、§9.1 新行是否可 headless 执行。
