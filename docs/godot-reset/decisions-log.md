# PO 拍板记录（Godot 重置）

> 按时间追加。每条：日期 · 决策 · 选项 · 对需求基线 / 架构提案的影响 · 待办。基线与架构的正式修订以 v0.2 为准，本文件是唯一拍板事实源。

## 2026-12-03 · 基线 §7.1 八项 🔴 拍板

| # | 决策 | PO 选择 | 影响 | 状态 |
|---|---|---|---|---|
| ① 目标输入设备矩阵 | **A 双端同一套玩法语义，iPad Safari 为验收设备** | 与默认一致 | MISSION 删"触屏 out of scope/无指针锁定"；输入层抽象、UI 热区/安全区按触控规格；架构 4.9/4.10 不变 | ✅ 已定 |
| ② 世界形态 | **改为无限世界**："我走多远，世界就有多大"；可做成球面般的绕回（从北走到南回到前一个世界的接缝处），扩展的新世界"接到球里"；须考虑**动态加载/卸载**与**可视范围**的重定 | 推翻默认（LOD 可插拔/默认关）与现行"地图切换制" | **重写** r6（切图/边缘传送/白闪/外扩居中）、r12（有限尺寸档/480² 烘焙/layout 迁移/LOD 退役）、R13（分带→环带/径向）；架构 4.1/4.2/4.3/4.8 大改 → 立独立设计稿 | 🔵 讨论中（世界拓扑/维度安放/可视距离待定） |
| ③ 基线锚点 | **A 4fa622d 基线 + r13 增量附录** | 与默认一致 | 现有 15 份提炼不动；main 再前滚追加增量 | ✅ 已定 |
| ④ TTS | **B 预录语音库** | 不走 JS 桥 speechSynthesis | 新需求：话术资产清单与录制管线、体积预算与懒加载、"播放失败→文字气泡"降级链仍需；解除 zh-CN 可得性与 iOS 手势依赖；注意 Web 单线程 Sample 首播整条解码（事实 5d）→ 短句 + 流式/按场景分包 | ✅ 已定，待写 FR |
| ⑤ `?dev=1` 口径 | **去掉 URL dev 旗标**：DEV 只为调试服务；项目已有调试模式（体验馆/实验室区），"Debug 模式下可开实验室区"，**Web 服务与正式打包时 debug 默认关闭** | 推翻默认（唯一 DEV 开关 + `?preview=1`） | 新需求：调试入口改为**构建期**开关（编辑器/开发构建可见，正式 Web/打包导出不可见且不可达）；robot 的"家长免刷看后续带"诉求并入家长面板或不做；ADR 0025 的 dev 会话隔离随之简化 | ✅ 已定，待写 FR |
| ⑥ 回归口径 | **A 新底座自洽确定 + 游玩模式行为面不回归**，不跨引擎逐字节复刻 | 与默认一致 | 旧 LCG/hashRand/遍历序/物理不复刻；黄金标样按新底座自建；验收清单写"游玩模式行为面"全集 | ✅ 已定 |
| ⑦ file:// 入口 | **A 桌面导出双击为主 + Web 导出走 http**；政策（零安装/自动降级/功能不缺）保留 | 与默认一致 | 双产物分发；MISSION Constraints 改写为引擎无关表述 | ✅ 已定 |
| ⑧ 进度找回 | **A 浏览器持久存储 + 导出/导入存档文件**，服务端同步降为可选增强 | 与默认一致 | "换设备继续"改口为"导出存档带走"；家长加时走本机/家长面板；存档体积预算重定 | ✅ 已定 |

### 由 ② 连带的拍板（2026-12-03 同日补记）

| # | 决策 | PO 选择 | 影响 | 状态 |
|---|---|---|---|---|
| ②-1 世界拓扑 | **I 真·无限平面，拓扑做成一道缝（环面绕回可后续打开）** | 与推荐一致 | 区块坐标无界、按需生成/卸载；`WorldTopology` 为唯一坐标换算点 | ✅ 已定 |
| ②-2 内容安放 | **A 主世界统一大地图；下界/副本保留为独立"层"（经传送门，每层各自流式）** | 与推荐一致 | 小镇从"白闪进维度"变为地图上真实可走到的地点；切图/边缘传送/白闪/外扩居中/layout 迁移等需求作废 | ✅ 已定 |
| ②-3 手工内容 | **程序化世界 + 手工镶嵌组合**：家园/小镇/森林地标为固定坐标的手工区域，周边程序生成过渡 | 与推荐一致（口径更明确） | 需要"区域层"决定何处生成什么；手工区域需要烘焙/缓存工具 | ✅ 已定 |
| ②-4 可视距离 | **A iPad 6–8 区块半径（≈96–128 格 + 雾），桌面 10–12**（引擎缺省值自 2026-12-08 A-08 起取 8） | 与推荐一致 | 可视距离 = 内存主旋钮；远处简化作为可选外圈，先量内存再定 | ✅ 已定 |

> ② 全部子项已定 → 待办：立"流式无限世界"设计稿（ADR + 架构 §4.1/4.2/4.3/4.8 重写），基线 r6/r12/R13 相关需求作废/改写清单。

## 2026-12-03 · 底层原则（PO 口述）

| # | 原则 | PO 原话要点 | 对架构的影响 | 状态 |
|---|---|---|---|---|
| P1 | **Godot 原生优先** | "新游戏的底层是基于 Godot 引擎的，这样可以达到最大的性能和效率"；"我们不用 Godot 的物理，我并没有这样的想法" | **推翻**架构 4.4"自写 AABB/DDA、不用 Godot 物理"：改为 `CharacterBody3D` + 区块碰撞形状 + 原生射线/区域；凡 Godot 有原生 C++ 实现的系统（物理、射线、噪声、寻路、粒子、动画、图像运算、压缩）一律用原生；**自写只限于 Godot 没有的东西**：体素存储/网格化/体素光/流体与级联等世界规则/计划刻/模式框架/注册表/存档 | ✅ 已定，待重写 4.4 与相关节 |
| P2 | **表现层可替换** | "上层的表现我们是可以改的。我为什么换引擎，就是因为我现在对上层表现并不是很满意" | 规则层（世界/实体/模式）与表现层（渲染风格/动画/UI 皮肤/音效）严格解耦，表现层通过明确的缝接入，可整体重做而不动底层 | ✅ 已定，架构 §3 分层补"表现层可替换"约束 |

> P1 连带的待核实事实：Godot 4.7.2 Web 单线程下物理引擎（Jolt / Godot Physics）可用性与默认；`GPUParticles3D` 在 Compatibility 的支持面；`FastNoiseLite` 原生噪声在 Web 的吞吐（整图 `get_image_3d` vs 逐点）；`AStarGrid2D` 规模上限。→ 下一轮事实核查。

## 2026-12-03 · 三层架构框架（PO 口述，统摄后续全部工作）

| 层 | 定义 | 现在做什么 | 参照物 |
|---|---|---|---|
| **第一层 · 游戏引擎** | Godot 4.7.2（原生优先，P1） | 不改；只用 | Godot 官方 |
| **第二层 · 《我的世界》基础世界** | 基于 Godot 重建一个**与真正《我的世界》一样**的我的世界：HUD 设计一样、底层物理一样、方块与方块行为一样 | **当前唯一工作对象** | **《我的世界》正典**（Minecraft Java/Bedrock 原版行为）——不是旧网页版 |
| **第三层 · 我们的网页版《我的世界》** | 注意力训练 / 训练营 / 小镇 / 自定义怪物等现有内容 | **暂不触碰**；第二层建好后再整体搬到新底座 | 旧项目（需求基线 r1–r13 已提炼完毕，备用） |

PO 原话要点："我想先建好这样一个我的世界基础，然后再把我们现在做的我的世界里的东西搬到这样的一个我的世界底座上。所以说，目前我们要做的东西其实和当前项目里的东西没有太大关系。"

**后果**：
- 已交付的需求基线与架构提案定位调整为**第三层的输入**（备用，不作废）；其中体素引擎部分（世界/网格化/光照/物理）要在第二层里**按 MC 正典重新规格化**，游戏框架部分归第三层。
- 第二层的参照源改为 **Minecraft 官方 Wiki + 原版实测比对**；旧项目的 `docs/mc-*-research.md`（MC 正典取证）只作二手参考，须对照 Wiki 复核。
- 旧项目"儿童化刻意偏离 MC"的口径（点哪放哪、不走长按、无坠落伤害、TNT 不伤人……）**不属于第二层**——第二层忠实还原，偏离留给第三层按需覆盖。
- 待 PO 定：基准版本（Java / Bedrock）、第二层范围（是否含生存循环）、世界内容范围、素材版权处理、验收方式。

### 2026-12-03 · 第二层范围拍板

| # | 决策 | PO 选择 | 影响 |
|---|---|---|---|
| L2-1 版本基准 | **A Java 数值为准；HUD 两套皮肤**（桌面 Java 风格 + 触屏 Bedrock 风格，同一底层） | 与推荐一致 | 行为表以 Java Edition 最新版（1.21.x）为来源 |
| L2-2 范围 | **B 生存循环从 M1 就要** | 推翻"先创造式" | **M1 = "第一天生存循环"垂直切片**：砍树→木板→工作台→工具→挖石→熔炉→烧炼→食物，血/饥饿/掉落全程在线 |
| L2-3 世界内容 | **A 主世界全套**（无限地形/群系/洞穴/矿物/树/水/岩浆）；**记录：主世界做完后紧接着做下界/末地/红石** | 与推荐一致 + 补充顺序要求 | 下界/末地/红石进 M5+，不后置无限期 |
| L2-4 素材与方案 | **自用项目不发布，无版权顾虑：能拿现成的就不自己创建；能搜到已存在方案就不自己想，除非不靠谱** | 推翻"自绘同风格" | 资产走 Minecraft 资产镜像仓库 / 本机正版（本机未安装 MC）；数据表走原版数据镜像（配方/战利品表/方块状态）与结构化数据集；Godot 侧先盘点现成框架，Web 单线程不支持的才弃用 |
| L2-5 验收 | **A 数值对 Wiki + 并排手玩比对** | 与推荐一致 | 本机无正版 MC，比对在 PO 其他设备上进行（iPad Bedrock 可用，数值以 Java 为准） |

### 2026-12-03 · 第二层质量底线（PO 口述）

| # | 底线 | PO 原话要点 | 落实方式 |
|---|---|---|---|
| L2-Q1 **实体造型与动画** | "之前 Web 版人物 AI、怪物 AI 做得都比较差劲；除方块以外的特定素材造型做得很差，这一版要改善" | 造型差、AI 差是换引擎的直接动机之一 | **实体系统进入第二层**：怪物/生物/玩家 = 原版模型 + 原版贴图 + 原版动画（Bedrock 版的 JSON geometry/animation 或 Blockbench 转换件 → glTF → Godot 原生导入与 AnimationPlayer）；非方块造型（楼梯/栅栏/门/火把/花草/箱子/手持物）用**原版 block/item model JSON** 导入烘焙 |
| L2-Q2 **AI** | 同上 | AI 是"表现"的一部分，也要和原版一样 | 原版 **goal-selector 架构**（目标 + 优先级 + 标志位）在 GDScript 中重建，寻路用 Godot 原生（AStarGrid2D / NavigationServer）；每种怪的行为表来自 Wiki；刷怪规则（亮度/距离/被动生物草地生成）同原版 |
| L2-Q3 **正典优先** | "如果正典里面已经有了的，直接拿来用" | 与 L2-4 一致 | 凡原版有模型/贴图/动画/数据表的，一律导入而非自造；自造只补原版没有的（第三层内容） |

## 2026-12-03 · A-02 网格化热循环路线（SP-1 判"不过"后 PO 拍板）

| # | 事实 | 决策 |
|---|---|---|
| A-02 | SP-1 实测（W0-06，桌面 headless，Core Ultra 7 265K）：GDScript 逐顶点网格化 **52–55 区块/s**，远低于 180 判据；Godot 无原生体素网格器（P1 覆盖不到）；另实测 4.7.2 `CharacterBody3D` 无内建自动上台阶（步高 0.6 须自写） | **先优化重测，并行 JS 桥原型**：W1 首票 = 极限优化 GDScript 网格器（贪婪合并 + 预分配 PackedArray + 面模板）并重跑基准；并行 Spike = Web 端 JS 桥 typed-array 热循环原型（base64 进 / typed array 出） |
| A-02-补 | PO 口述（2026-12-03）："无限世界会动态加载和卸载，不强求 180；**iPad 端有 loading 页、10 秒内能进入页面即可；主要保证走近之后不卡**" | **判据改为体验指标**：① 进场：iPad Safari 从 loading 页到可操作 ≤ 10 s（初始可视集合按 P-12 iPad 6 区块半径）；② 走动：走近新区块时每帧分片预算不破（网格化/光照 ≤4 ms/帧，脚下圈就绪 ≤0.2 s，无可见卡顿）；吞吐数字（区块/s）只作回归监控不作判据。180 区块/s 的 SP-1 判据作废；W1-01 优化目标改为"≥2× 且满足①②的桌面代理推算"，终局以 iPad 实机为准；JS 桥原型仍做，按①②的实测决定是否启用 |
| A-02-终局 | 实测（2026-12-03）：W1-01 优化后 GDScript 网格器 **205 区段/s（3.8×）**、两次逐字节相同，但 iPad 代理推算脚下圈 332–532 ms（>200 ms）NOT_OK；W1-02 Web 实测（Chrome headless/CDP）：纯 JS 热循环 **0.036 ms/区段**（Node 上界）、桥往返 ≈0.4 ms/次（字符串搬运占 87%）、gd_web 0.75 ms/区段 | **lead 裁决：Web 走批量 JS 桥网格适配器（一次调用批量处理多区段，摊薄桥开销），桌面走优化后 GDScript；两路逐字节差分比对锁为不变量。** 网格器接口保持单一（`internal/chunk_mesher.gd` 契约），适配器在 W2 接入（新票 W2-07）；桌面 205/s 已满足进场与走动预算，不再优化。终验仍以 iPad 实机 ①② 为准（W2-06） |

## 2026-12-03 · 实施期分工模型（PO 定，额度最大化 + 质量保证）

| 角色 | 由谁做 | 做什么 |
|---|---|---|
| **架构 / 计划 / 设计 / 审查** | glm-5.4（lead 或同级模型） | 架构设计与 ADR、模块与接口契约、任务拆解与排期、UI 设计、场景设计、**最终代码 review**（标准轴 + 规格轴） |
| **代码实现** | glm-5.3-flash | 按契约与票面实现；测试先行；每个模块一票，范围收窄在单次上下文内（一次一个工具调用、边做边落盘） |
| **质量门禁（机械）** | 仓库质量门禁 | Godot headless 测试 + GDScript 静态检查 + 规范质量门禁用例；flash 的实现回执必须附测试输出 |
| **验收** | PO | 并排手玩比对（L2-5） |

原则：5.4 只花在"想清楚"和"把关"上；flash 只在契约已定、验收可机械判定的票上写代码；每一票都是"5.4 出契约 → flash 实现 → 5.4 review → 质量门禁绿 → 合入"。

## 2026-12-03 · P3 第二层是第三层的引擎（PO 口述，核心设计原则）

| # | 原则 | PO 原话要点 | 落实方式（规格书里必须可检验） |
|---|---|---|---|
| P3 **分层封装 / 信息隐藏** | "第二层能是开发第三层的一个引擎……能隐藏细节的就隐藏细节，让第三层做起来像基于第二层搭积木；每一层隐藏一定细节、暴露对应功能，让上一层需要理解的上下文更少、做得更快质量更好" | 软件的封装逻辑；PO "非常希望做好这样的设计" | ① 第二层对外只暴露**引擎 API**（世界/玩家/实体/AI/物品/存档/HUD 组件/事件/策略钩子），区块布局、网格化、光照 BFS、物理内部、流体模拟等全部私有；② 第三层 = 数据驱动的"内容包"（方块/物品/配方/怪/关卡/对话）+ 模式脚本 + UI 皮肤，**只经 API 与事件**；③ **可检验指标**：API 面清单（公开类/方法数有上限并登记）、"第三层样例"（一个只靠公开 API 写成的小模式，作为活体测试）、质量门禁用例（第三层代码禁止引用第二层内部类/目录）、新内容"加一行数据不改引擎"；④ 扩展缝显式化：内容包注册、事件总线、策略钩子（供第三层覆盖儿童化规则）、自定义实体行为注册 | ✅ 已定 |

> 与 P1（Godot 原生优先）、P2（表现层可替换）共同构成第二层架构的三条支柱：原生优先决定"用什么造"，封装决定"怎么分"，表现可替换决定"上层怎么改"。

### P3-补 · 第二层的定义（PO 口述）

> "第二层本身确实可以是一个'我的世界'，但是它本身又有能力，基于这个基础'我的世界'来再造新的'我的世界'。"

落实：第二层内部再分两件——
- **2a 引擎（McEngine）**：无内容的机制层——世界/物理/实体/AI 架构/物品与配方机制/存档/HUD 组件框架/事件总线/内容包注册/策略钩子。只认"数据 + 脚本"，不含任何原版内容。
- **2b 原版内容包（VanillaPack，第 0 号内容包）**：原版方块/物品/配方/怪/刷怪规则/生存数值/HUD 皮肤（Java 桌面 + Bedrock 触屏）/世界生成规则——全部以 2a 的内容包形式实现，**与第三层走同一套 API**。

推论：原版内容包能完整搭出 = 引擎 API 充分的活体证明；第三层 = 在同一个引擎上再装一个内容包（可与原版包并存或替换）。P3 的"第三层样例"即由 VanillaPack 充当，另加一个最小"第三层试验包"验证并存。

## 2026-12-03 · 第二层规格/API 审查后 21 项拍板

| # | 事项 | PO 选择 |
|---|---|---|
| P-01 | M1 怪物/生物子集 | **主世界全套自然生成生物都进 M1**（结构绑定生物随结构后置）——审查默认为 3 敌对 + 2 被动，PO 扩大 |
| P-02 | 世界高度 | 原版 −64..320 惰性区段 |
| P-03 | HUD 基座 | Wyvernbox 改皮肤；Bedrock 触屏皮肤先做快捷栏/血饥/动作键/物品栏 |
| P-04 | HUD/3D 分辨率 | 根 canvas_items + HUD SubViewport 整数倍（需实机 Spike） |
| P-05 | 数据版本 | 锁 1.21.4；食物/工具/燃料/硬度/移速由 minecraft-data + Wiki 补数 |
| P-06 | 音效进 M1 | 不进（M2 一次性接入 ≈22 MB） |
| P-07 | 难度与规则 | 普通难度 + 固定规则；数值经 `rule` 钩子由 VanillaPack 提供 |
| P-08 | 床/睡眠 | M4 |
| P-09 | M1 验收平台 | 桌面 + Chrome Web；iPad Safari 末周 |
| P-10 | 实体几何来源 | bedrock-samples JSON 直烘 ArrayMesh（偏离口述的 glTF 路径，PO 确认） |
| P-11 | 第三层试验包 | M1 末；W1 起放最小 TrialPack |
| P-12 | M1 可视距离 | iPad 6 / 桌面 10 区块（桌面缺省自 2026-12-08 A-08 起为 8） |
| P-13 | UI 语言 | 中文 |
| P-14 | 生成器验收口径 | 相似地形 + 数值范围比对，不复刻种子 |
| P-15 | 引擎级会话 API | 不加；补 `McGame.end_world()` |
| P-16 | 存档 | 3 槽 + 导出 zip；格式进 ADR |
| P-17 | 零包缺省 | 承诺（前提：R-02"Wiki 可查玩法数值 = 数据"判据落地） |
| P-18 | 自定义 id/事件前缀 | 强制校验 |
| P-19 | 多层入口 | M5 |
| P-20 | 方块射线自写 DDA | 批准为 P1 原生优先的例外 |
| P-21 | 容器方块机制 | 引擎提供最小机制（3 字段 + use/interact 钩子），熔炉/箱子逻辑在 VanillaPack |

## 2026-12-03 · A-01 单一门面 autoload（实测驱动，lead 裁决）

| 项 | 内容 |
|---|---|
| **事实** | W0-01 实测：Godot 4.7.2 **不允许** `class_name McX` 与同名 autoload 并存——`--import` 即报 `Class "McBlocks" hides an autoload singleton.` ×4（连坐 `Cannot call non-static function "list()" on the class "McPacks"`）；删掉空壳里的 `class_name` 行后 `--import`/`--quit`/GUT 全绿。即 API 面 v0.1.1 §1 的"14 个同名 autoload"在编译期就不成立。 |
| **裁决** | 只保留 **1 个 autoload：`Mc`**（`res://mc_engine/public/mc.gd`，**无 `class_name`**），作为门面。所有公开 service 仍是带 `class_name McXxx` 的 `Node` 子类（`mc_engine/public/mc_xxx.gd`），由 `Mc._ready()` 按 API §1 加载序逐个 `new()` + `add_child`，以 snake_case 只读属性暴露：`Mc.events: McEvents` · `Mc.hooks` · `Mc.clock` · `Mc.blocks` · `Mc.items` · `Mc.recipes` · `Mc.entities` · `Mc.world` · `Mc.save` · `Mc.hud` · `Mc.audio` · `Mc.input` · `Mc.packs` · `Mc.game`（后者依赖前者，`game` 末位）。服务间依赖只能经 `Mc.xxx`（禁止 `get_node("/root/McXxx")`）。`Mc` 自己的公开面只有这 14 个只读属性 + `Mc.version() -> String`（API 版本）；`Mc.free()` / 卸载由 `Mc` 逆序负责。T1 登记表以 `path` 为锚（不变），autoload 列表改为 1 项；§0 预算 N 不变（28 类）、M +1（`Mc.version`，176 → 177）。 |
| **影响** | ① API 面写法统一为 `Mc.xxx.method`（`McRecipes.match` → `Mc.recipes.match`，engine-api §3/§4/§6/§7 全文）；② Web 启动只加载 1 个 autoload（其余 14 个 service 由门面在 `_ready` 实例化，不再进 `[autoload]`）；③ engine-api 升 **v0.1.2**：§0 登记表形态列 `autoload` → `Mc.xxx`；§1 autoload 清单 14 → 1（理由 + 实测事实 + 加载序）、命名注"门面无 class_name 例外"；§3 开头访问写法 + 各域标题（autoload）→（`Mc.xxx`）；§6 T1 门面断言（autoload 恰 1 项、`mc.gd` 无 class_name、14 属性 + `version()`）、T2 禁 `get_node("/root/Mc…")` 且 `Mc.` 合法、T3 门面零包断言；§9 变更记录 v0.1.2；§10 处置记录追加 A-01。 |
| **待办** | W0-01 骨架同步改为门面：`godot/project.godot` `[autoload]` 收为 `Mc=res://mc_engine/public/mc.gd` 一项；14 个 service 恢复 `class_name McXxx extends Node`（不再注册为 autoload）；`mc.gd` 实例化序 = API §1 加载序、逆序释放；T1/T2/T3 门面断言落地后复跑 headless 全绿。 |

## 2026-12-03 · A-02-终局-补：Web 批量 JS 桥同时承担地形生成

| 事实 | 实测（W1-05）：GDScript 平原地形生成 ≈ **25 ms/区块**（快速路径已开；慢因 ~2000 次逐格 fill/edit 调用），169 区块初始集桌面 ≈ 4.2 s，iPad 代理 20–34 s，超"进场 ≤10 s" |
|---|---|
| 裁决 | **lead**：A-02-终局扩展——Web 的批量 JS 桥适配器同时承担**生成（噪声 + 填充）与网格化**；算法与 VanillaPack 生成规则逐字节同构（差分比对锁）；桌面继续用 GDScript（4.2 s 进场可接受）。新票 W2-07（适配器）+ W2-06 改为模拟 169 区块初始加载的进场计时与帧分片断言 |
| 待办 | W2-07 由架构师出票；生成规则须有"可导出到 JS"的纯函数口径（无 Godot API 依赖）——W1-05 的 packs/vanilla/gen/*.gd 若依赖 FastNoiseLite，JS 侧需同口径噪声实现并逐字节比对，或改为引擎内"噪声查表由原生一次性产出、填充由 JS 做"的分工（架构师在票里裁决） |
## 2026-12-09 · A-10 环境实例化 + 天空色随昼夜 + 距离雾与可见距离裁剪（票 G-02，lead 裁决）

| 项 | 内容 |
|---|---|
| **事实** | ① 改前 `McWorld` 在两份**共享的** `Environment` 资源（`internal/env/day.tres` / `underwater.tres`）之间切换，运行期无法改属性。② 天空色固定为白天蓝，夜里只有方块经材质 `sky_factor` 变暗。③ 无距离雾：视距 R 的方形加载区边界处地形直接裸露为天空色，两阶段进场后外圈区块逐秒出现看得见。④ 区段 `MeshInstance3D` 无 `visibility_range*`，相机远裁剪面为 Camera3D 缺省，视距内全部区段都提交绘制（站立 draw call p50/p95/max = 267/317/317，R=10）。 |
| **裁决 ① 环境实例化** | 两份 `.tres` 只作模板，`McWorld._ensure_env()` 各 `duplicate()` 一份实例（`_env_day` / `_env_under`），按需建一次、跨世界复用；运行期只改实例，模板不被写。水下实例保持模板的指数雾原样。 |
| **裁决 ② 天空色随昼夜** | 颜色值不住引擎：VanillaPack `rules.json` 新增 `sky_day_color` / `sky_night_color`（RGBA 0–255 数组，与原版 jar 色值同写法——rules.json 此前无颜色键）；零包结构缺省两键同为 `[120,167,255,255]`（= `day.tres` 的白天蓝，零包天空不随时间变）。原版值：白天 = plains 群系天色 0x78A7FF；夜间 = #0A1430（既有调研 `docs/mc-daylight-torch-design.md` §2.3 的观测值，中置信，非 jar 常量）。每刻与 `sky_factor` 同处、仅值变时写实例的 `background_color` 与 `fog_light_color`。水下环境不受昼夜影响。 |
| **偏差 归一化** | 票面写 `background_color = night.lerp(day, f)`、`f = sky_light_factor()`。原版夜间天光因子下限为 4/15 ≈ 0.267，`f` 到不了 0，照票面写午夜天空只能到夜色与白天色之间。实装为 `_day_phase(f) = (f − 夜底) / (1 − 夜底)`，夜底 = `daylight_curve` 各点最小因子（零包曲线空 → 夜底 0、`f` 恒 1 → 恒白天）。`sky_light_factor` 曲线本身未改。lead 认可。 |
| **裁决 ③ 距离雾** | 白天实例：`fog_enabled`、`FOG_MODE_DEPTH`、`fog_depth_curve = 1`、`fog_density = 1`、`fog_sky_affect = 1`、`fog_aerial_perspective = 0`、`fog_sun_scatter = 0`；`fog_depth_end = (R + 0.5) × 16`、`fog_depth_begin = end − 24`，雾色 = 背景色。R 到达世界的入口 = 现有 `Mc.world.stream_around()`（内部方法 `_sync_view_range`，零新公开成员），设置页改视距与 `start_world(view_radius)` 两条路径都经此。进场期不延长雾程。 |
| **实测 雾通道** | gl_compatibility（Godot 4.7.2 桌面）下，未声明 `fog_disabled` 的自定义 `unshaded` 区块着色器**自动应用 Environment 深度雾**。同机位 R=8 正午三组截图：Environment 雾 / 片元手动 `smoothstep` 雾 / 全关——前两者画面一致（远端地形融入天空色），全关组远处地形原色清晰、边界裸露。证据 `godot/test-results/g02/probe_fog_{env,manual,none}.png`。据此只保留 Environment 雾一条通道，手动雾代码已删除（不留默认关闭的分支）。实体 `StandardMaterial3D` 与区块同一套雾；手持物与方块裂纹在近处（距离小于雾起点）不受影响，未见吃两遍。 |
| **裁决 ④ 可见距离裁剪** | 区段节点 `visibility_range_end = (R + 1) × 16`、余量 0、`VISIBILITY_RANGE_FADE_DISABLED`（Compatibility 不支持淡入淡出，硬切由雾遮挡）。R 由 streamer 用自有 `_radius` 经 `ChunkView.setup(cx, cz, radius)` / `sync_section(…, radius)` 显式传入；R 变化时 `_sync_view_range` 遍历 `_chunk_root` 回写已建节点。相机 `far = (R + 2) × 16`。 |
| **偏差 相机 far** | 相机参数由 world 侧经视口查询回写（`get_viewport().get_camera_3d()`，按相机身份缓存、仅换相机或 R 变化时写）。根因：`mc_player.gd` / `mc_game.gd` 的 T8 下划线访问基线已满（2/2、11/11），world 侧再读玩家私有成员即推高。lead 暂时接受；后续若预算放开应改由玩家自设。 |
| **裁决 ⑤ 改视距回退** | 既有缺陷：设置页改视距只调 `Mc.world.stream_around(…, n)`，`Mc.game._radius` 未同步，玩家下一次跨区块时跟随流式把视距推回开局值。调用方 `hud_pause.gd` 的 T8 下划线访问基线已满（5/5），不能直写私有成员；lead 授权新增公开方法 **`Mc.game.set_view_radius(radius: int) -> void`**（M 179 → **180**，用掉最后一个预算槽；engine-api v0.1.12）：钳 ≥ 1 → 写 `_radius` → 以玩家当前位置（无玩家 = 出生点）重定加载区。设置页改走该公开面。用例 `test_world_env::test_set_view_radius_persists_across_chunks`（R=3 开局 → 改 2 → 雾程 / 区段同步 → 玩家跨区块后半径仍 2）。 |
| **实测 截图** | `godot/test-results/g02/g02_r{8,10}_{noon,midnight,underwater}.png`（站出生点平视；探针 `tools/hud_shot.gd --scene=horizon`）。午夜天空为 #0A1430 暗蓝、雾色同步、加载区外沿融入天空看不出裸边；正午远处渐隐；水下为蓝雾。 |

| 口径（Godot 4.7.2 桌面、1280×720、seed 1、`--slot=-1`） | draw call p50 / p95 / max | 图形图元 p50 | > 16.7 ms 帧 |
|---|---|---|---|
| 改前 站立 R=10（基线 `r208/perf_probe_stand_r10.json`） | 267 / 317 / 317 | 约 15.9 万 | — |
| 改后 站立 R=10 | **232 / 232 / 232**（p95 −27%） | 13.1 万 | 0.1% |
| 改后 站立 R=8（桌面缺省） | 159 / 159 / 159 | 8.7 万 | 0.0% |
| 改后 走动 60 s R=8 | 154 / 173 / 174 | 8.9 万 | 0.2%（基线 0.2%，未升） |

原始数据：`godot/test-results/g02/perf_probe_{stand,stand_r10,walk}.json`。

## 2026-12-09 · A-11 实体模型懒建 → 进场期预热（票 G-03，lead 裁决）

| 项 | 内容 |
|---|---|
| **事实** | 实体模型在**首次生成时**才现场 `load_json(geo)` + `load_json(anim)` + `ModelBuilder.build()`（W7-03 契约 2 懒建缓存）。只读探针 `godot/tools/model_load_probe.{gd,tscn}` 桌面实测 44 个模型：「解析 + 建模」合计 64.3 ms、中位 0.99 ms；超过 8 ms 可见卡顿线的只有 axolotl 9.60 ms；player 5.63、armadillo 4.43、fox 2.90、rabbit 2.47、frog 2.37。iPad Web 口径（×2–4，**推算非实测**）：axolotl 19–38、player 11–23、armadillo 9–18 ms。风险集中在 6 个 anim JSON > 100 KB 的模型。包加载 289–300 ms 的大头不在 JSON 解析（真实被解析的包数据约 2.6 MB，解析约几十毫秒）⇒ 包加载不立项。数据：`godot/test-results/g03/model_load{,_desktop}.{json,md}`。 |
| **裁决 预热而非烘焙** | **不做二进制烘焙**（原方案作废，工单留作备查）。全部模型加起来才 64 ms，问题只是「第一次刷出时才建」⇒ 改在**进场期**把已登记实体的模型分帧建好并写入**现有**视觉缓存，首次生成零开销。理由：改动小、不引入新资源格式、TrialPack / 第三方包自动受益、建模代码不变故无一致性风险（`test_model_bake` 行为断言原样有效）。 |
| **实装** | **自驱预热，零耦合**：全部在 `Mc.entities` 内部，不经调度器、`McGame._do_start` 不加触发点（先试过「调度器任务 + `_do_start` await」与「懒建改调 `Mc.entities._template_for`」两处，均推高 T8 下划线访问基线而撤回）。世界开始（`spawn_point` 非 ZERO）后首个物理帧算出名单（带占位模型的已登记 def，按 id 排序，确定性），之后每个物理帧建一个模型写入**现有** `_visual_cache`，建完即止；世界结束名单清空、下次开始重算；卸包回滚同时摘名单条目与缓存条目，不泄漏。预热建模与 `McEntity._build_mob_visual` 懒建同式（两处并列，注释互指，改一处须同改另一处）。不保证早于首次生成：预热在进场加载期的前 44 个物理帧内完成，此间若有实体刷出仍按懒建（结果相同，只是该次仍付建模耗时）。 |
| **实测 进场时长** | perf_probe 桌面 R=8 缺省、seed 1、`--slot=-1`：基线 2.52 s / 153 帧，本次 2.60–2.61 s / 163–164 帧（`perf_probe_stand_g03.json`），差异与运行间抖动同量级。**但其中预热成本为零**：vanilla manifest 无 `entities` glob，真机从未登记任何原版生物 def（只有内置 mc:item / mc:xp_orb），预热名单为空。预热机制就绪、4 例证明；def 登记由 R2-10 补上后自动生效，届时须重测进场。GUT 57 例 0 失败；探针去 player 后 43 模型合计 58.3 ms（桌面）。 |
| **说明** | `McPlayer` 自身的模型不经 `Mc.entities` 缓存（玩家不是 McEntity）。`models/anim/player.json`（280 KB）及其占位 tscn / geo **无任何运行期消费者**（实体 def 无一引用、引擎零命中，只有工具脚本 glob 到它）⇒ lead 裁决为死数据去除：烘焙脚本加排除名单（含 `player`；第三人称 / 多人时移出名单重烘）、删三件产物（44 → 43 模型，合计 64.3 → 58.3 ms）、`steve.png` 保留作贴图回退候选。已知代价：`test_model_bake` 姿势锁 ⑦（`sneaking.v1.0`）的被测物只在 player.json 里，现挂 pending 待定。 |

## 2026-12-09 · A-12 看不到动物：清单漏登记 + 慢节拍被切片 + 缺地形生成动物群；实体模拟范围（票 R2-10，lead 裁决）

| 项 | 内容 |
|---|---|
| **根因（三层）** | ① **首要**：vanilla `manifest.json` 的 `data` 没有 `entities`，`McPacks` 的实体登记路径从未被走到 ⇒ 真实游戏里 `Mc.entities._defs` 只有内置 `mc:item` / `mc:xp_orb`，从没有任何原版生物（敌对也没有）；测试全靠夹具手动登记才绿。M1.5 ⑧ 当时已发现「靠前序套件直登且永不回滚」，只做了隔离、没有修。② R2-03 轮转切片对每刻刷的 hostile 成立，但 passive / ambient 400 tick 才尝试一次，节拍刻也只扫 k 列 ⇒ 密度降一个数量级。③ 缺原版「区块生成时按群系表成群出动物」这一半。 |
| **裁决** | ① manifest 加 `"entities": "entities/**/*.tres"`（47 def，全 `minecraft:` 命名空间，与 `mc:` / `trial:` 无冲突）；夹具不再在载包前预登原版 def（带 owner 的登记跨用例泄漏，会让后续载包报「重复 id」），零包用例自己登记并在 teardown 经 `goal_fixture.rollback_defs()` 回滚。② hostile 维持切片；passive / ambient 在节拍刻全量扫描。③ 新 rule `spawn_gen_passive_chance` / `spawn_gen_group_min` / `spawn_gen_group_max`；`spawn_engine.on_column_generated` 内部入口（仍过 `can_spawn`，rng = hash([seed, "spawn_gen", cx, cz])）；`streamer._gen_commit` 的 `generated` **缺省为真**（批量桥的三处 commit 不传参即自动覆盖；读档恢复与 LOADING 入表显式传假）。地形生成路径的 ctx 带 `from_generation: true`，VanillaPack 据此**跳过类别上限门**（对齐原版区块生成；周期性刷新不带此键，上限门照常）。④ 新 rule `entity_tick_range`：范围外的 mob 不 tick、不 `move_and_slide`；掉落物 / 经验球 / 投射物是别的 kind 天然不受限。四项零包缺省均 0。 |
| **数值与来源** | 概率 0.1 = 群系字段 `creature_spawn_probability` 缺省（`plains.json` 未写），中高置信（wiki + 既有复核，未做字节码确认）；群规模 4–4 = jar `plains.json` `spawners.creature` 主力四种 minCount–maxCount，高置信，马 2–6 / 驴 1–3 未区分。`entity_tick_range` 80 = 专用服务器 `simulation-distance` 缺省 5 区块（单机缺省 12 区块 = 192 格在 R=8 下不起作用），中高置信；原版是方形区域，本引擎取水平欧氏距离。数值只住 VanillaPack，日后调整走包规则或设置页，不改引擎。 |
| **实测 动物** | 只读探针 `godot/tools/animal_probe.{gd,tscn}`，seed 1、R=8、headless：修前（HEAD）0 / 30 / 60 s 全为 0 只；修后玩家 48 格内 **17 / 17 / 17** 只（羊 4、牛 4、鸡 4、驴 4、猪 1），全场被动 21 / 63 / 83，60 s 时敌对 70（上限）、冻结 96。目标（30 s ≥ 3、60 s ≥ 8）达成。 |
| **实测 性能（未达目标）** | perf_probe 走动 60 s、seed 1、R=8、`--slot=-1`、桌面，同机同时段五组：今日 HEAD 基线超预算帧 **0.30%**（R2-06b 历史基线 0.20%）→ 门开 + 无动物 **8.2%** → 门开 + 有动物（当前主树）**25.0%**（>33 ms 110 帧、>50 ms 60 帧）→ 门关 + 有动物 **50.6%**（>50 ms 289 帧）。模拟范围门把超预算帧减半，但离「不高于基线」差两个数量级。归因：有动物时每物理帧 p50 0.12 → 2.58 ms（约 80 只在范围内 tick），「刻前（时钟 / 刷怪 / 玩家）」一桶占超预算帧 432；无动物时的 8.2% 与动物无关，来自清单登记后的其它开销或同期未提交改动，未拆分。原始 JSON：`godot/test-results/r210/`。**需 lead / PO 裁决**（密度、上限、范围都是 PO 口径的数值）。 |
| **连带发现** | 载包墙钟首次 276.7 → 566.3 ms（+290 ms，都在载包那一帧），卸后重载 66 → 87 ms；`play.gd` 先载包后建加载页 ⇒ 这 0.29 s 停顿发生在加载页出现之前。读档（存档 → 重进，seed 7、R=3、槽 1，headless）：修前 4.61 s ×3 稳定，修后 5.96 / 6.61 / 7.00 s，且**每读一次档实体多 10 只**（读档回来的被动在未加载列里挂起、不计入类别上限，周期性刷新又补满 10）⇒ 跨会话无界增长，待查。GUT 清单后新红 2 例（水中跳、`test_12_save_reload`）由 lead 接手，线索见工单「遗留」。 |

## 2026-12-10 · A-16 整体性物件·树：钩子 `break_group` + 按 seed 重算（票 R3-05，PO 逐项确认，lead 设计）

| 项 | 内容 |
|---|---|
| **需求** | PO 五步之第 ⑤ 步：树仍是方块；砍任意一节树干整棵消失、掉落照常；加整体倒下动画（表现层）；以后推广到家具 / 房屋。做法一 · 结构识别。 |
| **归属记录** | 候选：① 生成期登记「根格 → 成员」并随存档持久化；② 破坏时按方块类型 BFS；③ **按需重算**（采纳）。依据：`trees_oak.gd` 的 `tree_positions_for(seed, cx, cz)` 是纯函数，一棵树最多跨 3×3 区块，任意时刻可重算；存档读回的列经 `_put_column` 直接装入、不重跑生成器，① 在这里会漏树且要进存档；② 在树冠相连时会误连。③ 无状态、不进存档，成员再逐格核对「当前仍是该树原木 / 树叶」。 |
| **机制落点** | 引擎不知道「树」：只加钩子 `break_group(pos, state, cause) -> Array[Vector3i]`（缺省 `[]`，零包行为不变）与事件 `block_group_broken [origin, members, cause]`。结算处（`mc_world.gd` `_flush_edits`）咨询钩子 → 先发事件（成员尚在）→ 成员以同一 cause 逐格 `edit` 为空气。掉落链零改动即「逐格照常」；整件只扣一次耐久 / 疲劳、发一次 `block_broken`；成员格不再触发钩子。爆炸先完成球内 edit 再扩散，不改爆炸射线结果。 |
| **预算** | 钩子行与事件名不计入行为成员（T1 只数公开类成员并断言 M = 180；先例 `explosion` 事件、`rule` 键）：M 180 / N 28 / D 56 三栏不动。lead 提问时曾误称「+1 M、预算提到 181」，核实后更正。 |
| **掉落**（PO） | 逐格照常：每格走 `block_drops`（工具判定、原版概率、爆炸 1/6）。不简化。 |
| **触发**（PO） | 破坏任意一节树干（玩家挖 / 爆炸 / 其它外力）；挖树叶不倒。 |
| **动画**（PO） | 第一版盒体近似：支点在树干底，整棵作为一体背向玩家倒（ease in），`rule("tree_fall_seconds")` = 0.8，末段渐隐后自毁，无碰撞；数值住 VanillaPack rules.json。PO 亲手看过再定是否精修为贴图外观。 |
| **分工** | lead 设计 / 文档 / 审查；glm-5.3-flash 分两路编码（引擎；原版包 + 动画 + 用例），文件范围不重叠。 |
| **验收** | 质量门禁 + GUT 新套件全绿；倒下观感以 PO 亲手验证为准（清单见 `tickets/R3-05-tree-fell.md`）。 |

## 2026-12-09 · A-15 调度器可续 job：gen / prelight 不再独占一帧（票 R2-13，lead 裁决）

| 项 | 内容 |
|---|---|
| **问题** | 调度器的 job 是一次 `Callable` 调用、原子执行，预算只决定还开不开下一个 ⇒ 一个 13 ms 的 gen / 12 ms 的 prelight 总能独占一帧（R2-12 实测：调度器每帧 p50 6.2 / p95 13.6 ms，走动超预算帧 12.6%）。 |
| **协议** | job 可以返回一个 Callable（下一段）而不是返回值：调度器把它放回同车道队首（保 key 与 pri、不重复计入去重表），并在「本帧已用 ≥ 切片预算」时本帧停、留到下一帧。job 内部用 `FrameScheduler.should_yield()`（只在调度器 `_process` 内为真）决定是否让出。切片预算 `mc/world/job_slice_usec`，缺省 0 = 走动预算的一半（2000 µs）。不变量：同 key 同时刻只有一段在队；`cancel(key)` 能取消续段；`pending()` 不因续段变化；EDIT 车道不切片；无返回值的旧 job 逐字节不变。 |
| **loading 档不切** | 进场期预算是 `loading_budget_usec`，此时切片预算取 0（`slice_usec()`）：大 job 连跑，进场秒数与之前一致。原因：进场没有可感知的卡顿对象，切成多帧只会拉长进场。被外部直接调用（测试 / 探针）时续段当场跑完。 |
| **prelight** | `sky_spread` 拆成可续的 `sky_spread_new` + `sky_spread_step`，让出点在自然边界（种子按 9 个列逐列入桶、BFS 每弹 64 格、每个亮度级结束），弹出入桶的先后与一次性执行同一序列。 |
| **gen** | 列生成分项实测：地形 8.2 ms（89%）、sky_apply 4.5 ms、重算高度图 1.0 ms、其余生成器 < 0.4 ms。`McWorld._gen_chunk(cx, cz, yield_cb, task)` 可续，单元 = 一个生成器步 / 一次整体 apply / 重算高度图；`_generating_on` 只在单元执行期间为真（让出期间别的列的编辑照常）。生成器**可选协议** `apply_step(chunk_pos, world, rng, state) -> bool`（真 = 没做完；已登记 engine-api 生成器表）；平原地形按行推进，`apply` = 循环调 `apply_step`，随机数调用顺序不变。`sky_apply` 按区段可续。桥 / 读档恢复 / 自定义执行器仍走一次性 `_gen_commit`。 |
| **mesh 不切** | mesh job p50 6 / p95 11 ms，由 `_mesh_request`（GDScript 边界表约 4 ms）+ `chunk_mesher.build` 组成，都在禁区；目标达成后不再切。登记为可选项：iPad 实测 mesh 成瓶颈时再开，入口就是这两处。 |
| **实测** | perf_probe 走动 60 s、seed 1、R=8、`--slot=-1`、桌面，各 2 次：开地形生成 > 16.7 ms 帧 12.6% / 12.8% → **2.4% / 2.1%**；关地形生成 5.2% / 6.4% → **0.6% / 0.5%**。调度器每帧 p50 / p95 / max 6.2 / 13.9 / 22 → 2.9 / 8.5 / 14.4 ms；gen 段 p50 2.1 ms、p95 2.8 ms；prelight 段 p50 2.3–2.4 ms。gen 60 s 总耗时 7.5–8.2 s → 6.0–6.2 s；排队积压 pending p50 144 → 201。进场 2.66–3.01 s（同机切片前 2.64–2.99 s）。 |
| **等价性** | 强制每个让出点都让：列生成 4 列 SHA-256 与高度图逐字节相同、天光直灌逐字节相同、横向天光逐字节相同；bridge parity 过（fixture 重生成）。 |
| **剩余** | > 50 ms 帧 开 27–32 / 关 0–14：全部是实体侧尖峰（单实体 tick 8–40 ms，100% 伴随寻路网格重建，约 90 次 / 分钟），不是调度器 job；归 R2-12 实体范畴，修法由 lead 另定。全量 GUT 剩 R2-10 遗留的负载敏感老例。原始数据 `godot/test-results/r213/`。 |

## 2026-12-09 · A-14 生物进场后的读档增长与实体性能：结构性优化清单（票 R2-12，lead 裁决）

| 项 | 内容 |
|---|---|
| **读档增长根因** | 工单假设「类别上限只数已加载列」不成立：`count_in` 本来就数全部存活实体。实际是 `McGame._do_end` 不清实体，上一会话的 mob 留在树里，新世界再按地形生成一遍。修法（lead 裁决走事件驱动）：`McEntities` 订阅 `world_ended` 清场（存活实体 + 未加载列挂起表），`mc_game.gd` 不加调用点。被动数 10 → 20 → 30 → 40 变为 10 → 10 → 10 → 10；重进墙钟 3217–3744 ms → 2839–2855 ms（= 新世界 ± 1.3%）。 |
| **mob 不入存档** | 事实登记（`mc-canonical-behaviors-3-entities.md` §3）：`_save_list` 只收掉落物与经验球；玩家改动过的列重进后动物消失（未改动列由地形生成确定性重建）。对齐原版要 mob 入档，难点是 `data` 里的节点引用要按实体 id 序列化，另开票。 |
| **二分** | 隔离工作树 perf_probe 同参数、关地形生成：`1ffdaafe` 0.8–1.1% → `12e2d379` 1.5–2.6% → `65cf9f48` 12.9–13.1%。调度器三类 job 的次数与总耗时四组相同，预热排除；差全在物理相（p50 0.23 → 0.98 ms，p99 2 → 47–62 ms）。 |
| **优化 1 寻路** | `nav_grid.gd`：① 列就绪只在本网格 3×3 内、且建表时该列未加载才置脏（卸列无事件，每次 nav_to 用 9 次 `is_loaded` 惰性核对）；② 48×48 列扫描结果按 [原点, 底 y, 头高] 进程内共享；③ 每格的「非空气 / 头部可穿过」进程内共享缓存。作废由 McWorld 主动通知（`invalidate_cell` 任何 cause、`invalidate_column`、`invalidate_all`，public → internal 的公开静态函数，零 seam）；未加载列在通知入口直接返回（否则生成期 gen job p50 13.2 → 18.6 ms）。单实体 tick 50–80 ms 的尖峰（100% 是扫描重建）→ 60 s 内 0–2 次。行为口径：新列就绪后网格把它当可走要等到下一次重建。 |
| **优化 2 空闲跳步** | `mc_entity.gd`：落地且本刻速度为零的 mob 只在 tick 帧滑一次，其余物理帧跳过 move_and_slide（脚下被挖 ≤ 1 刻恢复下落，击退立即生效）。 |
| **优化 3 碰撞体** | `chunk_view.gd` + 新 `collision_builder.gd`：实心区段碰撞由三角网格改为贪心合并长方体，挂在 StaticBody3D 的 shape owner 上（不建节点）。三角网格窄相逐面扫描（每区段约 1200–2900 面），一次滑动约 75 µs → 约 13 µs。每区段盒数 p50 40 / p95 211 / max 226。`streamer._mesh_commit` 把区段引用与实心调色板放进 result（lead 为此解除该处局部禁区，纯新增）。 |
| **优化 4 摆腿** | 静止 / 冻结的 mob 不每刻重写同一摆腿姿态。AI 刻 p50：开地形生成 7.36 → 3.3 ms，全冻结 4.66 → 0.96 ms。 |
| **实测（未达目标）** | perf_probe 走动 60 s、seed 1、R=8、`--slot=-1`、桌面：超预算帧 29.6% → 24.9% → 19.1–20.3%（碰撞体）→ 12.6–12.8%（最终）；> 50 ms 帧 79 → 24–26；物理相每帧 p50 3.40 → 0.76–0.80 ms。关地形生成对照 10.5–11.8% → 5.2–6.4%。目标 ≤ 3% 未达：剩余是调度器 gen / prelight / mesh job（禁区）。全量 GUT 剩 3 个负载敏感的老用例（R2-10 遗留 1 / 5），在干净基线上同样红。原始数据 `godot/test-results/r212/`。 |
| **未做 / 转出** | 载包首帧只改了顺序（加载页先画一帧），预热延后与「关地形生成」的预热归因没做；mob 入档另开票；调度器 job 拆分属网格化路线。 |

## 2026-12-09 · A-13 网格化填充数组的「棱」记 0（无证据不遮挡）（票 R2-11，lead 裁决）

| 项 | 内容 |
|---|---|
| **事实** | `chunk_mesher.gd` `scan()` 的 18³ 填充数组先 `fill(1)`（越界即实心），边界循环再写六张边界面。两张面**都写不到**的 12 条棱（两个坐标同为越界层）停在 1。AO 的侧邻 / 角采样 `pad[npq+ou(+ov)]` 会读到棱：区段顶层（y=15）边缘格的顶面、以及贴边格的侧面向另一条边方向偏移时。表现 = 顶点色 b 通道 0.2 / 0 → 湖面沿区块边界的近黑直线与黑十字。取证（区块 (2,-1) sy=7）：光照通道全 15、`_build_border` 索引正确、邻列 READY 且有 view；`Mesher.scan` 同输入 rec (15,15,5) f=2 ao=0220，复刻 pad 在 +Y 邻格层 x=15 的 side / corner 全 1、x=13/14 全 0。R2-09 的「水|水 侧面」剔除对截图**字节无变化**，已证不是来源。 |
| **裁决** | **棱一律记 0**。棱格对应邻列对角 / 斜上方的格，本区段拿不到它的实心性，没有证据就不遮挡。未取「两侧边界面皆实心才记 1」：那样的格在两侧确为实心时会让角点多计 1（b 从 0.2 再降到 −0.2 截 0），但没有任何实测场景需要它，先不加。 |
| **同步面** | JS 桥 `mesh_gen_bridge.gd` 的 scan 镜像同口径（iPad 走这条路）；`tests/unit/helpers/reference_mesher.gd` 的 AO 出界口径改为「两轴同时出界不算实心」（单轴出界仍按实心，仅剔面用）；`bridge_fixture.bin` 重生成；`bridge-parity` 加「R2-11 棱」用例；GUT 加 3 例。只改顶点色、不改面数、不改 AO 公式与 `_build_border` / `_build_light_border`。 |
| **实测** | 同机位截图 `godot/test-results/r209/lake_fixed.png`（修前）对比 `godot/test-results/r211/lake_fixed.png`（修后）：暗线、黑十字、线以远偏暗全部消失。scan 单次耗时（密集夹具 3000 次 p50）修前 2264 / 2258 / 2272 µs → 修后 2295 / 2334 / 2282 µs（+1.1% ~ +1.5%）。perf 站立 R=10 draw p50/p95/max 209 / 238 / 238（基线 267 / 317 / 317）。 |

## 2026-12-08 · A-09 水面贴图路线 + 群系着色落点（票 R2-08，lead 裁决）

| 项 | 内容 |
|---|---|
| **事实** | ① `water_still.png` 16×512 = 32 帧、`.mcmeta` frametime 2；原烘焙器只取首帧 → 水面为静帧且无着色。② 水是 tintindex 面，顶点色 = 群系 `effects.water_color`（`rendertype_translucent` ColorModulator = (1,1,1,1)，1.21.4 无额外固定系数；缺省 0x3F76E4）。③ 草 / 叶色 = `colormap/grass.png`、`foliage.png` 按温度 / 降雪取样，烘焙自检实测索引为 x = (1−T)·255、y = (1−T·H)·255（有效湿度 = T·H；首版按 (1−H) 轴取 plains 得 #8ABF57 ≠ 0x91BD59，反查坐标后改正）。④ 引擎无按坐标的群系数据面（`spawn_engine` 恒 plains、`VanillaPack` 单常数 `_GRASS_TINT`）。 |
| **裁决 ① 水面** | **路线 (a) 图集加槽**：32 帧全烘进 256² 图集（2 列 × 16 行、首帧格 cell0 = 0；55 + 31 = 86 槽、grid 不变），`block_atlas.json` `_meta.anim` 记 cell0 / frames / cols / frametime；shader `water_anim` + `water_frame` 把落首帧格的片元 UV 偏移到当前帧格。帧号由 VanillaPack 在 `Mc.clock.tick` 写（20 Hz、暂停即停）。draw call 零增量、几何不改。理由：路线 (b) 独立水材质必增 draw call，与工单「不得显著增加 draw call」冲突。偏差：顶面不降高（原版水位 14/16）；水格侧面格内 V 取 [1/9, 1] 近似水位段，顶面全格。 |
| **裁决 ② 着色落点** | **顶点色（网格化期算色）**，不在 shader 逐像素查 colormap：`COLOR.a` 语义由 0/1 tint 标志改为**着色类 / 8**（0 不着色、1 grass、2 foliage、3 water；shader 解码类号后乘 `uniform vec4 tint_colors[8]`，有效项数 `tint_count`），零新通道；删 R2-02 的 `tint_color` uniform。mesher `emit()` 新增可选 `opts.tint_face`（每 def 六面着色类，烘焙自 `raw/models/block` 的 tintindex 沿 parent 链）/ `fluid`，缺省输出与旧口径逐字节相同。**原方案的 24 位 RGB 编码 a = (1 + rgb888)/2^24 实测被否**：Godot 4.7 把顶点色按 8 位（RGBA8）落 mesh（已提交网格读回 a = 145/255、63/255），float 编码在 GPU 侧被量化破坏 → 按预案切回退方案。色值 / 帧数全住 VanillaPack（T3），引擎不写死；Web 桥的 GDScript 侧 emit 同步透传 opts，JS 协议不变。 |
| **影响** | 新烘焙产物：`packs/vanilla/textures/atlas/block_tints.json`（不可放 `blocks/`——McPacks 把 `blocks/*.json` 当方块表加载，实测登记失败）、`packs/vanilla/biome/biome_colors.json`（65 群系 + 六群系自检）；图集帧布局 = 第 k 帧格 cell0 + k%cols + ⌊k/cols⌋·grid（首版按顺序格烘焙、shader 按块读 → 水采样到空格 / 泥土格，截图实测发现并改正）；`chunk_mesher.gd` 改动 → bridge fixture 须重生成；`VERTEX_CONTRACT.md` COLOR.a 契约更新。 |
| **缺口** | 群系按坐标来源未建：当前单群系回退（plains）。多群系着色需「区段 → 群系」数据面（地形群系生成的子问题），另出票；接口已就绪（`tint_colors` 按区段给不同色即可）。另记：`mangrove_swamp` 的 `0x8DB127` 是叶色 override、`0x3A7A6A` 是水色（前任调研标注互换）；swamp 草色为噪声调制非单值，表中记 `grass_modifier`。 |

## 2026-12-08 · A-08 进场两阶段 + 桌面缺省视距 R=8（票 R2-06 + 任务 1，lead 拍板）

| 项 | 内容 |
|---|---|
| **事实** | 改前 `McGame._do_start` 等整个视距 R 的列全 READY 才生成玩家：桌面缺省 R=10 实测进场 **≈ 40 s**（见下表），6 岁孩子等不起；体验判据 A-02-补 要求 10 s 内进入页面。 |
| **裁决 ①** | **进场两阶段**：`start_world` 加选项 `ready_radius`（切比雪夫 ≤ r 的列全 READY 即返回；缺省 `min(2, view_radius)`，钳到 view_radius；新建 / 读档同口径）。全量 R 仍由 `stream_around` 近到远后台补齐，`world_started` 后照旧切走动档预算——**不加「进场后加速档」**（会把卡顿带回进场后的第一分钟）。加载顺序、帧预算数值不动。 |
| **裁决 ②** | **桌面缺省视距 10 → 8**（设置键 view_distance = 0 / 未定义时；Web 6 不变）。进场时长随 R 增长（下表 R=6 6.9 s、R=8 10.3 s、R=10 14.7 s），且远景区块逐个出现是原版也有的表现，缩 R 是最直接的进场收益；2026-12-03 P-12「桌面 10」自此按本条读作 8。 |
| **实测** | Godot 4.7.2 桌面、1280×720、`tools/perf_probe.tscn` 站立口径、seed 1、`--slot=-1`（新世界，不碰存档）；改前 / 改后同机同环境（改后 = HEAD d2fc6767 + 本票改动，隔离工作树；2026-12-08 21:40）。原始 JSON：`godot/test-results/r206-entry/`。 |
| **缺口** | 验收「R=8 进场 ≤ 8 s」**未达到**（10.31 s）。进场期各阶段计数显示：返回前**整个 R+1 数据环已全部生成、整个 R 环已全部预光照**（与 ready_radius 无关），只有网格化按内圈截断——即队列按阶段成批（全部生成 → 全部预光照 → 网格化），内圈网格化须等全量预光照完成。下限 ≈ 生成 4.7 s + 预光照 3.9 s（R=8）。要再降须让生成 / 预光照也按近到远分批（`streamer` 范围，另议）；R=6 可达 6.9 s。 |

| 口径 | R | 内圈 r | 进场 wall | 进场帧 | 进场时已生成列 | 进场期 生成 / 预光照 / 网格化（次数 · 耗时） | 进场后 60 s 内 > 16.7 ms 帧 |
|---|---|---|---|---|---|---|---|
| 改前（R 全就绪，缺省）×2 | 10 | — | **40.12 / 39.55 s** | 2500 | 529 | 529 · 6.88 s / 441 · 6.00 s / 3957 · 26.23 s | 0 |
| 改后 桌面缺省 | 8 | 2 | **10.31 s** | 676 | 361 | 361 · 4.68 s / 289 · 3.92 s / 224 · 1.46 s | 4（0.0%） |
| 改后 `--radius=10` | 10 | 2 | 14.69 s | 971 | 529 | 529 · 6.87 s / 441 · 5.99 s / 224 · 1.47 s | 3（0.0%） |
| 改后 `--radius=8 --ready-radius=4` | 8 | 4 | 13.72 s | 876 | 361 | 361 · 4.72 s / 289 · 3.91 s / 729 · 4.74 s | 4（0.0%） |
| 改后 `--radius=6` | 6 | 2 | 6.92 s | 452 | 225 | 225 · 2.91 s / 169 · 2.33 s / 224 · 1.47 s | 3（0.0%） |

注：进场帧全部超预算（loading 档本就允许）；进场后录制窗口未聚焦、实际帧率 700–1900 fps，超预算帧按「单帧 > 16.7 ms」计，四组均为个位数。内圈 r 从 2 加到 4 多等 3.4 s（多网格化 505 次），故缺省取 2。Web 的 `entry_s` 自此为「内圈就绪」口径，与 2026-12-04 的 8.6 s 不可直接比。

**R2-06b（2026-12-08，lead 裁决，补上表「缺口」）**：帧调度器 STREAM 车道加可选优先级 `pri`（`push(lane, key, job, pri := 0)`）：小者先出、同 pri 保持 FIFO、线性扫描不引入堆；**pri = 0 = 「未标优先级 = 最高优先级」**，所以玩家编辑触发的重网格（不带 pri）排在远处环的生成之前，缺省 pri 的旧调用方行为逐字节不变。`streamer` 推 gen 时 `pri =` 环距 r，同一列的预光照 / 网格化带同一 pri ⇒ 生成 / 预光照 / 网格化按环距交错、近到远推进（此前按阶段成批）。预算数值、`_ring` 顺序、`_build_border` / `_mesh_commit` 未动。实测（同环境、同口径）：桌面缺省 R=8 进场 **10.31 s → 2.50 s**（返回前只生成 48 列、预光照 25 列；余下 1.49 s 是内圈网格化本身），R=6 2.47 s；改前 R=10 全就绪为 40.1 s，合计缺省进场 **40.1 s → 2.5 s**。进场后 60 s 走动超预算帧 0.2%（50 帧，归因 mesh 32 / prelight 16 / 引擎 2；基线 3.0%，未升）；站立 R=8 21 帧、R=6 11 帧。详见 `tickets/R2-06b-stream-priority.md`。

## 2026-12-08 · M1.5 遗留清还拍板（lead 裁决，PO 指令"先处理遗留项"）


| # | 裁决 |
|---|---|
| A-04 | T8 别名式 seam 4 处**登记白名单**而非新增公开成员（M 保持 179，为 M2 留预算） |
| A-05 | gdlint 规则集以"不改语义"为界：命名/顺序/行宽类与现有口径冲突的 14 条规则禁用并登记，其余零命中 |
| A-06 | Molang 子集边界：不含 pre_animation/eturn/多语句/??/结构体；query 经输入表登记；外部变量固定输入表（swell 1.4/1.1 取 pre_animation 公式） |
| A-07 | 乱序质量门禁 	est:gut:shuffle 作为独立门禁（不进 test:fast）；乱序后按权重均衡分桶 |
| 遗留 | 点按非首帧丢、egister_fragment 无注销面、贴列缘逃离抖动、swell 动画静态输入 → M2 |
## 2026-12-04 · A-02 实测结论（W2-07b，Chrome 158 headless/CDP，169 区块初始集）

| 口径 | entry_s | parity_ok | fallbacks | walk_over_budget | 结论 |
|---|---|---|---|---|---|
| Web 桥开 ×2 | **8.71 / 8.61 s** | true（scan 16 区段逐字节 + gen 9 区块逐区段 SHA） | 0 | 0 | ✅ 满足 A-02-补 ①（≤10 s）② |
| Web 桥关 ×2 | 17.30 / 16.44 s | — | — | — | 基线，不满足 |
| 桌面 GDScript | ≈4 s（推算） | — | — | — | ✅ |

根因复盘：W2-07 未过的"rng 分歧"实为两处协议错位（基岩位图行/列主序、canonical 调色板槽序），非算法分歧。iPad Safari 实机仍待 W2-06/W11（本机只能桌面 Chrome）。裁决维持：Web 批量 JS 桥、桌面 GDScript。
## 2026-12-04 · A-03 修订：T1 计数口径修正、恢复 getter-only（W4-05 执行）

| 事实 | 架构 review（\.scratch/mc-engine/arch-review-w3.md\ 遗留项三）：T1 把 \@x_getter\ 生成的访问器算作成员，迫使服务类把本应只读的属性改成公开 \ar\——门禁反过来塑造了接口；A-03 的"服务类公开属性用普通 var"是权宜口径 |
| 裁决 | **lead 推翻 A-03 的该条**：T1 对属性只计一次、忽略 \@\ 开头的生成访问器；恢复 getter-only（health/hunger/air/xp/inventory/pose/is_touch 等），需校验的用 setter 钳位；门面 14 属性不变。W4-05 清还票执行；W4-05 另含 T8 棘轮（跨模块 \_xxx\ 只减不增）、掉落结算并入 \edit()\、值类型盖戳、生成器归包注册与卸载回滚、bench 页迁 tools |
| 另记 | API §3.10 事件表补 \world_started\ / \world_ended\（W4-06 可玩入口需要）；遗留项四（rule/event 名拼写保护）与删 \_test_player\ 已立即执行 |
## 2026-12-03 · A-03 API 命名修正（实测驱动）

| 项 | 内容 |
|---|---|
| **事实** | ① Godot 4.7.2 禁止覆写 `Object.set/get`：`McHooks` 按 API §3.11 字面名实现 `set/get` 即 Parse Error，实际实现为 `set_hook/get_hook`（`mc_engine/public/mc_hooks.gd`）；`internal/rule_defaults.gd` 的读值方法名 `read`（内部类，不入公开面）。② 服务类公开属性若做成 getter-only，T1 反射计数会把 `@x_getter` 算作成员而误红。③ `internal/section.gd` 格读写为 `get_cell/set_cell`（撞 `Object` 原生签名；内部类，不入公开面）。 |
| **裁决** | 命名：`McHooks` 公开方法定为 `set_hook(hook, handler, priority) -> int` / `get_hook(hook) -> Callable`（`reset` 不变），API 文档 §3.11 与 §4 走查全部同步；内部类不入登记表、不受此限。公开属性口径：**服务类的公开属性用普通 `var`**（T1 反射计数口径，只读语义靠注释与 review 保证），**只有门面 `Mc` 的 14 个属性保持 getter-only**（§1 已写明门面例外）。 |
| **影响** | engine-api 升 **v0.1.3**：标题/状态行、§1 命名注追加公开属性口径、§3.11 签名与契约、§4 走查调用示例、§9 变更记录 v0.1.3、§10 处置记录追加 A-03。登记表 `api_registry.json` 只记成员计数（McHooks members=3），不改；T1 实测绿（N=28/32 M=177/180 D=53/56）。第三方作者若沿用旧文档的 `Mc.hooks.set(...)` 写法会编译失败，须改 `set_hook/get_hook`。 |

## 2026-12-13 · 42 种生物建模与 AI 全面改造（W0–W4，lead 拍板与实测）

| 项 | 内容 |
|---|---|
| **Bedrock 旋转与欧拉序** | 经 Godot `euler_probe.gd` 实测确认：`Basis.from_euler((-rx, -ry, +rz), EULER_ORDER_XYZ)` 对应 `Rx·Ry·Rz`（Blockbench/Bedrock 矩阵乘法序）；静态骨骼与 `AnimationPlayer` 旋转关键帧统一使用 `_bedrock_basis`，实拍确认僵尸举臂/攻击挥臂、马驴脖尾、蜜蜂翅膀、豹猫两节尾、狐狸水平躯干与尾巴全部对齐原版。 |
| **`bind_pose_rotation` 语义** | 仅旋转本骨骼自身的 cube 顶点与法线，不带动子骨骼；两趟建骨先建齐所有节点再按 `parent` 挂接，避免子骨先于父骨声明时挂错到根。 |
| **东 / 西面 U 轴与贴图错配** | 东面 U 轴沿 -Z、西面沿 +Z，解决鱼类与美西螈断尾；跨版本贴图在离线工具 `extract-entity-textures.mjs` / `bake-entity-models.mjs` 统一修正（5 张双层外衣合成、4 张发光眼提取、狐狸对齐 Java 48×32 UV 布局），运行期零开销。 |
| **单材质变体着色通道** | 为守住 `1.00` 材质/mob 与 `1` Surface/骨红线，不增新贴图或着色器变体：`mc_entity.gd` 新增 `data["tint"]` 脏检查（存在时替代 `_mat_base` 防与热带鱼静态默认色 `default_tint` 二次相乘），投射物与死亡淡出同步保色；22 种热带鱼、16 色绵羊、5 色美西螈/鹦鹉、3 色青蛙、雪狐、药水瓶 4 色均走单材质实现，零 DrawCall 增长。 |
| **Goal 通道与性能对冲** | 非目标后台辅助 Goal（如 `DolphinGrace`）不得用 `controls = 0`（会进 `is_target` 槽与 `HurtByTarget` 互斥），改用独立位 `McGoal.TARGET`；飞行体近战通过 `dive_gate`/`die_on_hit`/`flyer_look_only` setter 置 `McGoal.LOOK` 不抢 `Fly` 的 `MOVE`。性能侧经 `rule_util.gd` 同刻缓存、`Avoid`/`PreyHunt` 改空间 `overlap` + 节流、`RestrictSun` 改 10 点随机抽样 + 20 刻冷却、`mc_entity.gd` 静止快路径与同刻脚格缓存，实测 `entity_probe`（20 s，seed=1，headless）`entity_ai_tick` p95 **8.43 → 7.41 ms（-12.1%）**，p99 **10.67 → 8.54 ms**，max **12.08 → 8.94 ms**，单实体 >10 ms 尖峰 0 次。 |
| **产出与验证** | 提交链 `76b3c422`（W0）→ `b66a3b13`（W1）→ `310680c3`（W2）→ `9655657f`（W3）→ `452bc224`（W4）；详账见 `docs/mc-base/mob-audit-report.md` §9。`test:fast` 78/78、`gdlint` 0 错误、`parse_geo.test.mjs` 13/13，新建 7 套 60 项 GUT 用例 100% 通过，全量 134 套 / 1067 用例 0 新增回归。 |

## 2026-12-14 · 生物与生态改造续篇及默认 `overworld` 切换（W5–W9，终极验收）

| 项 | 内容 |
|---|---|
| **无损关键帧抽稀瘦身（W5）** | 为消除载包首帧物理追赶导致的 3 项历史测试漂移，选择在 `model_builder.gd` 烘焙阶段做无损关键帧抽稀（常量轨折叠 + 共线插值误差 ≤ 0.0005），而非引入二进制 `.scn` 或延迟加载；全部 `.tscn` 动画体积减少 **61.2%**（1084.9 → 421.5 KB），18 项精度断言全通，全量 GUT 历史失败彻底归零。 |
| **护甲绕过与幼年加速隔离（W5）** | 按原版 `BYPASSES_ARMOR` 将 `on_fire` 加入护甲绕过列表，确保僵尸开启 2 点天然护甲后白天燃烧与既有火焰伤害测试语义一致；幼年僵尸 1.5 倍速使用独立键 `baby_speed_mult`，避免污染 `speed_mult`。 |
| **三套零 DrawCall 表现通道（W6）** | 引擎侧新增 `texture_path`（静态贴图缓存，变化时写入）、`part_tint`（`wool_*` 等部位骨骼共享克隆材质，隔离红闪/白闪且保持白脸不染色）、`held_item`（Sprite3D 挂点按 `rightItem → held_item → rightArm → head` 解析）；高压苦力怕采用隐藏 `charge_aura` 骨骼按需点亮，平时零渲染开销。雷击转化对苦力怕/哞菇实施伤害保底 `min(amount, health - 1)` 确保先转化不先死亡。 |
| **NPC 与生态闭环边界（W7–W8）** | 村庄小屋生成通过带命名空间事件 `vanilla:village_house` 通知内容包刷怪（满足 `McEvents` 命名校验）；掠夺者自然刷怪走 `spawn_table_extra` 避免整表覆盖群系既有敌怪；僵尸村民治愈采用立即标记 `cured=true` 并生成真村民、原体延迟 40 刻销毁，兼容既有观测窗口；水桶放生在 `spawn` 失败时返回 `false` 保留生物桶防实体丢失；拴绳复用 10 刻公共时钟，不增新调度周期。 |
| **默认切 `overworld` 与 3D 寻路优化（W9）** | 补齐蘑菇岛与苍白花园并将默认 `worldgen_profile` 切换为 `overworld`；原平原假设夹具（`spawn_fixture.gd`、`test_day_one_loop.gd` 等）显式声明 `plains` 档位保持原测试语义，`spawn_engine.gd` 区分地表树冠下探测深度 `_SCAN_DEPTH = 16` 与洞穴起始深度 `_CAVE_TOP = 8`。针对多群系复杂地形实测暴露的 3D A* 尖峰（p95 13.57 ms、30 次 >10 ms 尖峰），在 `nav_3d.gd` 实施水平邻格剪枝与区段调色板位掩码缓存、在 `nav_grid.gd` 实施距离短路与 128 节点活体预算、在 `melee_attack.gd` / `ranged_attack.gd` / `villager_ai.gd` 实施失败重寻路退避；复测 `entity_probe`（20 s，seed=1，headless）`entity_ai_tick` p95 降至 **5.922 ms（-29.7% 低于 8.43 ms 红线）**，单实体 >10 ms 尖峰 **0 次**（最慢 4.795 ms）。 |
| **产出与验证** | 提交链 `c82a3fb5`（W5）→ `c2387511`（W6）→ `482618eb`（W7）→ `3acb17ea`（W8）→ W9 终验提交；详账见 `docs/mc-base/mob-audit-report.md` §10。全部 47 种生物（49 定义）双视角实拍无畸形，`test:fast` 78/78、`gdlint` 0 错误、`parse_geo.test.mjs` 13/13，全量 GUT 139 套 / 1095 用例 100% 通过。 |

## 2026-12-14 · 高危底层 Bug 修复与残留清理（光照跨区块 Z 边界 / 读档持久化 / 急迫疲劳 / 零掉落与幽灵配方 / API 0.2 兼容）

| 项 | 内容 |
|---|---|
| **跨区块方块光 Z 边界** | `mc_world.gd` 发光变更的邻区块入队判定把区块内 y（= 世界高度）当成了 lz：北缘永不入队、南缘恒入队。改为 `p.z`，并补对角邻区块（两轴到边距离之和 < 14 时入队）；x 轴口径不变。 |
| **读档按存档坐标流式加载** | `McSave.load()` 把存档玩家坐标写进 `McWorld` meta `loaded_player_pos`；`McGame._do_start` 读档分支以它为流式中心、就绪等待中心与出生位，`world_started` 后清除。`app/loading.gd` 内圈计数中心同源（否则远档加载页等的是出生点那一圈，永不结束）。玩家不再被传回世界出生点。走 meta 而非 `Mc.save._loaded_player` 是为不新增 T8 seam。 |
| **玩家存档补字段** | `McPlayer._save_dict / _load_dict` 增 `game_mode / flying / look（yaw, pitch）/ fire_ticks / snow_ticks / effects / bed_pos`，并真正恢复 `pose`（旧档只存不读）。缺键的旧档按缺省处理；零公开成员扩容。 |
| **个人床重生点** | 引擎订阅 `player_slept` → 玩家 meta `bed_pos`；`request_respawn` 走 `FarmingBed.respawn_pos_for`（床位 `block_data` 带 `bed_spawn` / `spawn_override` 且未被拆 → 床上，否则世界出生点；床所在列未加载时仍认床）。`m5_survival._sleep` 同时写两键，引擎与包两侧口径合拢。 |
| **生物入档规则** | `McEntities._is_persistent`：item / xp_orb / falling_block / tnt 恒入档；mob 带 `persistent` / `tamed` 入档；不自然消失且非敌对（村民、铁傀儡、猫、家畜）入档，但无 persistent / tamed 标记者记 `regen` —— 仅当所在列已改动（走区块档）才写，未改动列由地形确定性重建，避免「读一次档多一批」（A-12 记录过的无界增长）。村庄 NPC 生成时显式 `persistent`。`Vector3i`（嘎枝心坐标）序列化为 `{"__v3i__": [x, y, z]}`；主人（McPlayer）序列化为 `"__player__"`，还原时玩家未就绪则保留标记，`world_started` 时 `McEntities` 统一补连，`FollowOwner._owner` 与 `vanilla_pack` 受击判定都能识别该标记。 |
| **急迫 / 挖掘疲劳** | 引擎 `status_effects.mining_levels` 按 rule 表 `mining_per_level` 的正负拆出急迫 / 疲劳等级，`McPlayer._mine_ctx` 传真实等级（旧为写死 0，包侧读的正是这两个键）；`vanilla_pack._on_break_ticks` 照常消费。 |
| **弓耐久 / 40 级经验** | `_fire_bow` 成功射出后弓耐久 −1（耐久耗尽照发 `item_broke`）。`xp_util.curve_cost` 越过曲线按末项斜率（9n − 158 ⇒ 步长 9）外推；`add_xp`、`spend_levels`、经验条 HUD 同源。 |
| **零掉落方块与幽灵配方** | 新增 41 个物品（5 种原木、7 种花、`raw_gold / gold_ingot / emerald / quartz / clay_ball / snowball`、建筑与红石方块等）并补 `loot/blocks.json`（金矿 → raw_gold、绿宝石矿 → emerald、下界石英矿 → quartz、荧石 → 萤石粉、黏土 → 黏土球 ×4、雪块 → 雪球 ×4、灰化土 → 泥土、深板岩 → 自身、枯木丛 / 树叶 → 木棍等）；除原版即无掉落的基岩 / 水 / 岩浆 / 火 / 末地传送门框架外零掉落归零。`bake-vanilla-recipes.mjs` 只收录产物已注册的配方（1013 → 165 条），运行期 `McRecipes.match / smelt_result` 再守一层。TrialPack 补 `trial:test_block` / `trial:stick` 物品（其配方产物此前即未注册）。 |
| **API 0.2 兼容** | `McPacks.load` 接受 `api` 0.1 / 0.2（`_COMPAT_APIS`），其余仍拒绝；`API_VERSION` 仍报 0.1。 |
| **清理** | 删除误生成目录 `godot/zombie,zombie_villager,…/`（28 个文件）与调试脚本 `godot/_probe.gd(.uid)`。 |
| **验证** | 新增 `tests/unit/test_high_risk_bugfix.gd` 11 例（登记进 GUT 存档组 worker 0）；`test:fast` 78/78；`gdlint` 0；全量 GUT 144 套件 / 1130 用例 0 失败。 |

## 2026-12-14 · 音频与背景音乐系统（独立总线 / BGM 导演 / 引擎触发器 / vanilla 曲库）

| 项 | 内容 |
|---|---|
| **范围与公开面** | 落地独立总线布局、声音池增强、引擎自带触发器与 vanilla 曲库。`McAudio` 仍是 6 个成员、签名不变，`api_registry.json` 零改动（T1 实测 N 28 / M 195 / D 56），T8 基线不动，不新增事件与钩子。全部数值走 `rule`：新增 29 个 `audio_*` 键，`rule_defaults` 同步带零包缺省（无内容包时静音）。设计、事件词表与取舍见 [mc-base/audio-system.md](../mc-base/audio-system.md)。 |
| **总线与音量** | `godot/default_bus_layout.tres`（Master / music / sfx / voice）由 `project.godot` 挂载，`McAudio._ready` 另有补建总线的路径。`set_volume` 按名解析（大小写不敏感，未知名回落 Master），实际音量 = 线性值 × `audio_bus_base`，为 0 时同时置静音。设置键新增 `volume_music / volume_sfx / volume_voice`，暂停页各配一个滑块。 |
| **声音池** | `internal/audio_pool.gd`：修掉 3D 声部复用时音量被上一事件残留的问题（起播前复位音量 / 音高 / 总线）；冷却 = 前缀表 `audio_cooldowns`（最长前缀匹配）+ 按「事件 @ 空间格」去重，同一事件在相邻格互不压制；3D 按 `audio_3d_unit_size / audio_3d_max_distance` 裁剪；满员时抢最久未用的声部；未登记的三段式事件 `a.b.c` 回落 `a.generic.c`。池节点为 `PROCESS_MODE_ALWAYS`，暂停时音乐与界面音不断。 |
| **BGM 导演** | 取 `music.<情绪>` 歌单，洗牌袋加 16 首历史环避免短期重复；首曲延迟与曲间静默走 `rule` 区间并经 `Mc.clock.schedule` 排程（引擎零墙钟），`stop_music` 取消未起播的排程；双播放器交叉淡化；语音播放时闪避。情绪名由包定义，引擎只认 `music.` 前缀。 |
| **触发器** | `internal/audio_events.gd`（事件到声音的连线：方块破坏 / 放置 / 开关、受击 / 死亡 / 爆炸、拾取、天气循环、环境音导演）与 `internal/player_audio.gd`（玩家侧的节奏判定：脚步、划水、入水、挖掘敲击、进食、拉弓、盾挡、升级、开屏），`mining_controller.gd` 回传挖掘进度。vanilla 侧 `music_director.gd` 在进世界 / 昼夜 / 维度切换时自动 `set_music`（情绪未变不重设），玩家被非被动类别的生物打中后 200 刻内切 `battle`。 |
| **界面按钮音** | 接在 `McHUD.open()` 这一个入口，没有逐个皮肤去改：界面进树后给其中全部 `BaseButton` 接 `pressed → ui.click`，与皮肤无关、一次覆盖；常驻的触控按键不经过 `open()`，走路跳跃不响。开屏后才创建的按钮（如附魔选项行）经场景树的 `node_added` 补接。先试过监听界面根的 `child_entered_tree`，「空容器先进场、按钮后放进去」的情形接不上——单测暴露的是真实漏洞，不是测试刁难。第一版补接用 `_stack.has()` 向上找所属界面，`_stack` 是 `Array[Control]`，遍历到 `SubViewport` 这类非 Control 祖先时类型校验失败、报引擎错误，6 个既有 HUD 套件因此变红；改为逐项比较。 |
| **vanilla 曲库** | `tools/bake-vanilla-sounds.mjs` 产出 `packs/vanilla/sounds/`：205 个音频、247 个事件（54 个配多轨随机）。BGM 与 11 个通用音效转码自 `assets/audio/` 的 CC0 曲库，其余 186 个由工具确定性合成，不含 Minecraft / C418 原声。`manifest.json` 加 `"sounds"` 字段。ffmpeg 探测顺序为 `FFMPEG` 环境变量 → `node_modules/ffmpeg-static` → `PATH`（本机只有第一种可用）。Ogg 流序列号按文件名归一，同机重复烘焙逐字节一致；跨机不保证（Ogg 内嵌编码器版本串、合成 WAV 依赖 Node 版本），所以质量门禁只查结构，字节比对留在工具的 `--verify`。工具把 `sounds.json` 与 `CREDITS.md` 的 sha1 合并进 `bake-manifest.json`，烘焙顺序为 blocks → lang → sounds。 |
| **削波与混音** | 独立复测发现 `cc0/impactsoft_heavy.wav`（玩家与通用受击音）有 35 个满刻度采样：源 AAC 峰值 +0.65 dBFS，转 PCM16 时硬削。给该条目加 `gainDb: -1.2`，并把「WAV 零满刻度采样」写进门禁（用真实素材验证过门禁会报错，恢复后通过）。`audio_gain` 的原值是没有素材时定的，按实测重定（每个事件取最响 50 ms 窗的 RMS，叠加增益后 242 个事件从 −35.3 … −9.2 dBFS 收到 −29.6 … −12.1）：挖掘敲击与脚步抬高，受击 / 出手 / 成就提示 / 鹦鹉压低。增益只能衰减，源素材之间的响度差没有逐文件归一。 |
| **顺带修的数据缺陷** | vanilla 盾的物品定义缺 `shield` 标签，而引擎 `_is_shield_stack()` 只认这个标签，原版盾在游戏里无法格挡——集成测试在真实数据上首跑时暴露。修在烘焙工具的盾条目（`tags: ['shield']`），重烘后物品表只有这一处变化。 |
| **设置页布局的回归与修正** | 加三路音量滑块时把设置面板改成双栏，全量 GUT 报触屏皮肤的「完成」按钮落出安全区。用探针量下来问题更宽：标题两侧出屏、左列标签从画布外开始、滑块右端出屏 40 px；既有测试只查按钮，所以没有报。按实测最小尺寸重排：触屏侧半宽 ±136、行距 22，「完成」与「经典触控点按」开关并排（168 高的安全区竖排放不下）；桌面侧半宽 ±168、行距 27（12 px 字体下标签高 26.5、下拉高 25，`皮肤` 下拉显示 `bedrock_touch` 时宽 169）。两款皮肤都截图目视确认。新增 `test_pad_touch_hud_e2e.gd` 的 `test_07`，查「全部控件在安全区 / 画布内且互不重叠」，并把滑块故意移出安全区验证过它会报错。 |
| **集成测试的环境隔离** | `test_audio_world.gd` 的进食用例单独跑通过、全量跑失败。先以为只是时序余量（等待从 34 刻放宽到 `eat_ticks + 12`），仍失败；在 `damage_amount` 钩子上逐次记录后才查实：一只自然刷出的骷髅在约 25 格外射玩家，`damage()` 会把 `_eat_left` 清零，所以进食反复重开；击退还让攻击用例丢失准星。单独跑时不出现，是因为自然刷怪取决于区块就绪的时序。处置：套件开局先 `_WorldReset.reset_all`、用 `can_spawn` 钩子关掉自然刷怪、每个用例前清掉 64 格内的非被动生物。攻击用例另有两处修正：不再为定住牛而关它的 `_physics_process`（关掉后碰撞体不再同步，射线时而看不到它），并等准星确实指向目标再按键。此前复现失败的 7 套件序列连跑 5 次全过。排查中否定过一个假设：读代码时以为落在游戏拍的按键会被锁存逻辑跳过，用三种相位各按三次的探针验证为 9/9 响应，不存在这个缺陷。「喝完不打嗝」原来在没喝完时也会通过，补了「确实喝完」的断言。 |
| **顺带修的既有间歇性用例** | `test_food_eat.gd::test_apple_32_ticks` 要求 31 拍后 `_eat_left` 恰为 1，但它的 `_ticks` 在循环后还多等一个 `process_frame`，负载高时一帧里补跑的物理步会让下一拍溜进断言之前。只带它和另一个套件、不含任何音频套件，连跑 3 次失败 1 次，确认与本次改动无关。改为在物理步粒度等到 `_eat_left` 恰为 1 再断言，原意不变，之后连跑 3 次全过。`test_day_one_loop.gd::test_10_drown` 在四轮全量里失败两次（走夹具水柱回退路径后未判定入水），`test_held_item.gd::test_swing` 失败一次（「attack 一帧」差 1 拍），`test_w2_land_mobs.gd::test_panda_gene_and_retaliation` 失败一次；前两者单独跑 3/3、5/5 通过，相关逻辑本次未改动（已对照 HEAD 确认 `_update_fluid_state` 的入水判定逐行未变），属于并行负载下才出现的既有敏感用例，未改动，留待其归属方处理。 |
| **留待** | 全部音频只做了测量校验，没有经过人耳试听；`music.calm` 已配歌单但没有玩法态选它；`ambience.village` 与 `entity.generic.splash` 已登记而无触发器；生物变体共用原型音；仓库只有中文翻译表。 |
| **验证** | 音频三套件 `test_audio.gd` 9 + `test_audio_system.gd` 34 + `test_audio_world.gd` 17 全绿；`test_pad_touch_hud_e2e.gd` 7（含新增的 `test_07`）；`test:fast` 84/84（含新增 `vanilla-sounds.test.js` 6 例）；`gdlint` 0；全量 `npm test`：前三轮分别 4 / 7 / 2 个失败，逐轮定位并处置（设置页布局回归、`ui.click` 接线的类型错误、集成套件的环境隔离、既有的间歇性用例，见上）；处置后的第四、五轮各 2 个失败：第四轮是上一行所述的两个既有负载敏感用例；第五轮是本套件的 `test_attack_hit_sounds`（并行负载下一次按压未命中，根因未锁定，已改为避开游戏拍那一步再按键、未命中则最多重按三次）与既有的 `test_w2_land_mobs.gd::test_panda_gene_and_retaliation`。第六轮 146 套件 / 1182 例 0 失败；随后在真实入口场景套件 `test_play_scene.gd` 补了 `test_play_scene_audio`（`app/play.tscn` + vanilla：总线存在、进世界定情绪、首曲起播、挖掘与走路有声，11 条断言，单独连跑 3 次全过），最终树上的第七轮为 146 套件 / 1183 例 0 失败，`npm test` 3510 项中 3509 通过、0 失败、1 项跳过（molang 解析器测试里既有的跳过项）。既有的负载敏感用例在并行全量下仍可能偶发失败，本次未改动。 |

## 2026-12-15 · 多群系视觉 / 图集 512 / 动画贴图 / 地表花草 / 天气与选中框

| 项 | 内容 |
|---|---|
| **范围与公开面** | 四件事都在既有公开面内完成：`godot/api_registry.json` 零改动，T8 基线不动，不新增公开事件与钩子；另加 1 个 `mc:` 前缀的引擎内部事件 `mc:hud_screens`（不在 `McEvents.EVENTS` 名表里）。全部数值走 `rule`：新增 8 个键 `rain_fall_speed / rain_gravity / snow_fall_speed / snow_gravity / precip_fall_height / biome_precipitation / lightning_fire_block / lightning_fire_chance`，`rule_defaults` 同步带零包缺省（全 0 或空，即零包无降水、闪电不引燃）；`biome_colors` 每项加 `sky` 通道。模块说明见 [engine-modules](../mc-base/engine-modules.md) 末节，顶点与着色器细节见 `godot/mc_engine/public/VERTEX_CONTRACT.md`。 |
| **群系着色：从「算了不用」到按区段生效** | 修前的实际情况有两处：`streamer._section_biome_tint` 只读本区块那一列，窗口取区块中心 ± 半径（半径 2 时落在第 6–10 格，实际只有中间那一两个群系格），没有跨区块混合；算出来的 `biome_tint` 也没有消费者——着色器只有一组全局 `tint_colors`，包给的是 plains 色，所以每个区段都是平原色。修后窗口 = 本区块 4×4 群系格向外扩 `biome_blend_radius` 格（真实读邻区块），三个通道各自对有该通道的群系求平均；结果写进一张全局「区段 → 三色」查找表贴图，着色器按区段原点查表。 |
| **为什么是查找表而不是每区段一个材质** | 渲染后端是 `gl_compatibility`，材质一拆就是每区段一次绘制调用，区段数量下开销不可接受；把三种颜色塞进顶点色又受 8 位量化限制（`COLOR.a` 只敢编码 3 位，见 VERTEX_CONTRACT）。折中：一个共享材质 + 一张 64×256 RGBA8 查找表（4096 槽；键 = 区段坐标三个字节的低 8 位，槽 = 键 × 2654435761 取高 12 位），顶点着色器用 `texelFetch` 线性探查至多 16 槽。零逐帧成本，网格器不改（bridge fixture 不受影响）。表由 `chunk_view.gd` 维护，提交区段网格时写入，每帧最多上传一次。键每 256 区块回绕一次，视距内不会撞键。 |
| **天空色** | 与区段着色用同一个窗口函数、同一个混合半径：白天天色 = 相机所在区块与区段的窗口内 `biome_colors.sky` 的平均，按「区块 + 区段」缓存。`bake-biome-colors.mjs` 多取 jar 的 `effects.sky_color`；核对时发现 rules.json 里 6 个手抄的天空值与 jar 不符，已改正。空表时回落的 `sky_day_color` 须等于 plains 的 `sky`。 |
| **沼泽草色的取值** | vanilla 的沼泽草色不是一个值：按噪声在 5011004（`#4C763C`）与 6975545（`#6A7039`）之间取舍（minecraft.wiki 群系页与中文 wiki 的群系定义格式页口径一致）。引擎没有逐位置噪声，取其一即可——沿用既有选择 `#6A7039`（与叶色相同）。新门禁据此要求沼泽草色落在这一对里，而不是照抄色图原值 `#6AC44E`；其他带 `grass_modifier` 的群系若进表会先报「尚无单色取值规则」。 |
| **图集 512 与三组动画** | 256 图集已占 242/256 槽，放不下逐帧贴图；`bake-block-atlas.mjs` 改为 512×512（32×32 格，容量 1024，现占 242 槽，含三条动画条共 278 个矩形），`_meta.anim` 记每个动画条的首帧格、帧数、每行帧数与每帧刻数。着色器把水的 `water_anim / water_frame` 扩成三组对称 uniform（lava、fire 同构），片元 UV 依次过三组偏移，所以水、岩浆、火焰同时播放。帧号由 vanilla 包订 `Mc.clock.tick` 推进（引擎零墙钟）；半透明材质每刻从方块材质同步一次共享参数。 |
| **地表花草** | 新生成器 `packs/vanilla/gen/flora_surface.gd`（decorate 段、优先级 30，排在树之后，仅 `worldgen_profile == overworld` 时工作）。按群系表分布：草的概率随一张低频噪声起伏，花只在噪声值超过 0.2 的花簇里按权重抽，枯木只长在沙 / 泥土类地表。已定义的 9 种花草全部到场（7 种花 + 短草 + 枯木）。随机种子取 `hash([world.seed, 区块坐标, 脚本路径])`，与地形噪声独立；按 4 行一片分步执行。 |
| **天气** | 降水类型 = 相机所在位置的群系 → `biome_precipitation`（雪原下雪，沙漠与热带草原无降水，其余下雨）；雨与雪各读一组下落速度与重力，粒子寿命 = 穿过 `precip_fall_height` 的时间（匀加速公式）。闪电落点按 `lightning_fire_chance` 放 `lightning_fire_block`，受 gamerule `doFireTick` 约束，落点须为空气或可替换方块。零包缺省全 0 时下落时间为 0：不显示降水，也不把寿命写成 0——这一点是全量 GUT 报出来的：`test_sky_weather` 4 例因引擎报「Particles lifetime must be greater than 0」失败，首版把 0 直接写进了粒子寿命。 |
| **选中框** | 按方块实际形状画：cross 类是内缩 1/8、高 3/4 的小盒，其余取 `block_shapes` 的每个子盒（随方块状态变），全部子盒的棱合成一个线框网格。HUD 屏幕栈非空时隐藏：`mc_hud.gd` 在 `open / close / _close_screen_id / _close_all` 之后发内部事件 `mc:hud_screens [栈深]`，选中框订阅它。 |
| **顺带修的既有缺陷：cross 方块坐标** | 做视觉探针时发现火焰和花草悬在空中。`chunk_mesher.gd` 的 cross 循环把体素序 `x + 16·(z + 16·y)` 里的 y、z 读反，所有 cross 方块都被画在 `(x, z, y)`。这个缺陷从网格器成形时就在，既有用例用的是对称格 (8, 8, 8)，所以从未暴露。修正后新增非对称格用例（格 3, 8, 11；修前 32 条断言失败），bridge fixture 已重生成。教训：几何用例要用非对称坐标。 |
| **T8 抓出的 5 处私有访问** | 收尾跑 `test:fast` 时 T8 报红：首版 `biome_blend.gd` 直接读 `world._column_at`，`weather.gd` 读 `Mc.world._weather`，`block_outline.gd` 读 `Mc.hud._stack`。T8 的约定是新代码不得加私有缝、基线只减不增，所以改设计而不是改基线：群系格走公开的 `Mc.world.get_biome`（下标与原直读同值），相机位置函数改成静态，HUD 状态走内部事件。T8 基线未动（param_seams 总量 33，低于基线 37）。 |
| **全量 GUT 暴露的三处** | 第一轮全量 5 个用例失败（8 条断言），逐个定位：① `test_item_entity` 把「单个图集格」写死成 1/16，512 图集下实际是 1/32，掉落物贴图本身是对的——这是本次图集升级带出的过期期望，改为按 `atlas_grid` 取期望；② `test_atlas_animations` 的半透明材质用例依赖执行顺序：半透明材质是进程内单例，只靠每刻同步，包重新装载后到下一刻之间取用会拿到上一份参数——改为取用时也同步，并补一条确定性用例（修前失败、修后通过）；③ `test_goals_move::test_panic` 与 `test_ai_tuning::test_03` 的失败值恰是期望的 1.5 倍：僵尸生成有 5% 概率是幼体（`baby_speed_mult = 1.5`），两条用例没有排除——显式置 `baby = false`，断言不变。后两处与本次改动无关，处理方式记在这里备查。`test_held_item::test_swing`（负载敏感，见「留待」）第一轮失败、第二轮通过。 |
| **test:ci 的两个问题** | 往 `test:ci` 加新门禁时发现它已经坏了很久：清单里仍有 `test/mc-engine/module-header.test.js`（3e3095db 已删），一启动就报找不到文件；而且脚本丢弃子进程退出码，永远返回 0——实测带 2 个失败门禁时仍打印 exit=0。已删除失效路径并透传退出码（对照：旧写法返回 0，新写法返回 1）。 |
| **门禁与工具** | `test/mc-engine/biome-colors.test.js` 4 例：rules.json 的 14 群系 × 四通道与烘焙表逐通道比对（沼泽例外见上）、生成器群系常量集合 == 着色表键集合、`sky_day_color` 回退值、内存里逐类改坏副本的自证；已接进 `test:fast` 与 `test:ci`。`godot/tools/biome_probe.gd` 是带窗口的视觉探针（headless 编译不了新 GLSL）：最终树上输出 `BIOME_PROBE_OK biomes=12 sky_transfer=identity leaf_mask=340`，seed 1 在 40 区块内找到 14 群系中的 12 个（沼泽、蘑菇岛没找到），每个找到的群系天空像素与表值逐像素相等，查找表内容等于表值，把本区段查找表项改写成平原色后画面与平原完全相同；动画帧间像素差：石头 0.00（对照），水 1.95/15，岩浆 17.70/64，火焰 32.79/255。`tools/atlas_probe.gd` 的 UV 写死 1/16，已改为按 `atlas_grid`。烘焙链（blocks → lang → sounds）重跑后 1552 个包文件逐字节不变，只有 `bake-manifest.json` 的 rules.json 指纹更新；六个烘焙工具 `--verify` 全过。 |
| **留待** | ① 沼泽与蘑菇岛没有被探针拍到，两群系的颜色只有门禁与 GUT 层面的验证；② 树叶仍按不透明立方体网格化；③ 群系混合按区段取平均，区段边界处颜色是台阶而不是逐顶点插值；④ `test_held_item::test_swing`、`test_day_one_loop::test_10_drown`、`test_w2_land_mobs::test_panda_gene_and_retaliation`、`test_play_scene::test_play_scene_smoke_six` 的负载敏感问题仍待定（最后一条在第三轮全量里失败一次：设置相机俯仰后立即取瞄准射线、未等变换更新，前置「准星命中地形」不成立，单独重跑通过）；⑤ 其余生成僵尸并断言精确速度的用例同样暴露在 5% 幼体之下，这次只修了实际失败的两条；⑥ 截图只由代理读像素与裁图核对，没有人眼复看。 |
| **验证** | `npm test`（全量）：3514 例中 3513 通过、0 失败、1 跳过（T7 性能门禁默认跳过），其中 GUT 151 套件 / 1224 用例 0 失败；`npm run test:fast` 88/88；`npm run test:ci` 57/57；`npm run lint:gd` 0；`node --test test/conventions.test.js` 24/24；`biome_probe` 在最终树上重跑通过、stderr 0 行。新增套件：`test_biome_visuals` 12、`test_atlas_animations` 8、`test_surface_flora` 5、`test_weather_precip` 7、`test_block_outline` 7；`test_chunk_mesher_contract` 21（+1）；bridge-parity 5/5。 |

## 2026-12-15 · 原版 NBT 结构模板引擎（村庄 / 雪屋 / 掠夺者前哨站 / 废弃传送门）

| 项 | 内容 |
|---|---|
| **范围与公开面** | 在既有公开面内完成：`godot/api_registry.json` 零改动，T8 基线不动，不新增公开事件与钩子；生成器多了一个鸭子类型的可选协议 `stamps(chunk_pos, world, rng) -> Array`（与 `apply_step` 同级，`McGenerator` 成员数不变），另加 1 个引擎内部存档片段 `mc:structure_spawns`。数值全部走 `rule`：新增 1 个键 `structure_templates`（零包缺省 `{}`），`structure_spacing` 表的键改为 `desert_pyramid / village / igloo / pillager_outpost / ruined_portal / mineshaft`，实测 407 键。模块说明见 [engine-modules](../mc-base/engine-modules.md) 末节。 |
| **为什么是离线烘焙，不在运行期解析 NBT** | GDScript 没有 NBT 读取器，而 `.nbt` 模板是静态数据：用 Node 侧的 `tools/nbt.mjs`（13 种标签，未压缩 / gzip 容器）在烘焙阶段读完，写成一份 JSON（`packs/vanilla/structures/vanilla_structures.json`：112 模板 / 329 拼图接口 / 32 实体 / 17 池 / 4 结构 / 7 战利品表，约 314 KB）。`cells` 以 base64 字节数组存放（一格一字节，0 = 未列出），调色板保留方块状态；运行期只需 `Marshalls.base64_to_raw`。烘焙还做了三件事：`list_pool_element` 展平成一层；从门方块与其朝向算出每件的 `doors`（位置 + 外向），供走道铺设；把梯子的 `facing` 翻成引擎「背对所附墙」的口径。`--verify` 与 jar 逐字节比对。 |
| **引擎只做印章，规划留在包里** | `internal/structure_engine.gd` 是零内容的底座：给它一批请求（模板 + 原点 + 旋转 + 镜像 + 落地方式 + 清空盒 + 垫路盒 + 实体 + 战利品表），它按区块裁剪后写进世界。拼图怎么挂、雪屋怎么叠、地基填多深、走道铺多长全在 `packs/vanilla/gen/structure_planner.gd`，数值来自 `structure_templates`。沙漠神殿与废弃矿井的旧盒清单经 `box_template` 转成同一格式走同一条路，引擎里不出现任何原版方块 id。 |
| **旋转与镜像的约定** | 先镜像后旋转；`rot` 1 = 俯视顺时针 90°（北→东），与拼图挂接的「子件 front 对上源外向」同一口径；奇数旋转时放置尺寸的 x、z 互换。方块状态随之改写：`facing` 北→东→南→西，镜像 x 东西互换、镜像 z 南北互换，奇数旋转 `axis` x↔z。用例用「往返 + 双射 + 手算锚点」三重对照，锚点保证方向没有转反。 |
| **跨区块裁剪 = 放置盒 ∪ 清空盒 ∪ 垫路盒** | 每个请求只处理「本区块 ∩ 并集」。首版只按放置盒裁剪，伸出模板之外的走道与清空区在相邻区块被整段丢掉——门口走道只铺到模板边界，雪屋入口的清空区被地形重新盖住。改为取并集后，同一批请求发给任何相邻区块都只写各自那一列，三种顺序与四份孤立切片的结果逐格等于整体。 |
| **层与软硬格** | 一座结构有多层相叠的件（雪屋：顶层、井段、地下室；前哨站：底板、塔、贴地的小件）。同一批里高层件的格压过低层件，高层没列出的格保留低层；地基类的改写不得动同层或更高层已写的格。中空件（动物圈、田垄、底板）给层 −1，它留下的空格可以被地基填充——前哨站的底板因此不会被塔基的填充实心块顶掉。贴地件最先写且记为软格，刚体件的地基可以盖过软格（街道与房屋相接处）。这套记录只在同一批内有效，所以生成器每次 `stamps` 必须返回整份计划。 |
| **门洞与走道** | 旧的硬编码小屋把玻璃窗排满了四面墙，门被玻璃堵住；模板自带的门洞由 `doors` 驱动走道：门外一格铺台阶，门内走道列里该高度不是实心格的铺走道，从模板外第一列铺到 `entrance_length`，向上清 `entrance_headroom − 1` 格。用例逐门检查门块、门上、门前走道畅通且相邻列高差不超过 1。带入口的件在地形检查时向外扩 `entrance_length`，邻居的房屋不会把走道占掉。 |
| **贴着真实地表** | 高度统一取 `biomes_overworld.height_at`（不再用旧的地形噪声）。放置盒内地形起伏（每 4 格采样）超过 `max_relief`（村庄 5、雪屋 6、前哨站 10、传送门 6）的候选不要；房屋落地层每列从地表填到基座（`foundation_depth` 上限，默认不覆盖已有实心块），地表高于基座的列从基座清到地表。用例对村庄每件检查落地层每格下方非空、模板空气格保持空气。 |
| **拼图挂接** | 从 `start_pool` 取首件，沿每件的拼图接口逐层挂接：挂接规则是源与目标的 `target` 相等；对齐旋转由源外向与目标 `front` 决定，`rollable` 的接口随机转；贴地源的接合点 y 取地表。候选拒绝：离村庄中心超过 `max_distance`、与已有刚体盒（含入口外扩）或已占格重合、地形起伏超限。村民、猫、铁傀儡等按 `pool_chance` 抽稀。整村可按 `mirror_chance` 沿 x 镜像。 |
| **雪屋三层的对齐** | 顶层的活板门在局部 (3,0,5)，井段的梯子柱在段内 (1,0,1)，地下室的梯子柱在室内 (3,·,7)。各件原点按「活板门与梯子柱对齐」换算——两个尺寸不同的盒各自旋转后相减。首版先把未旋转的偏移算好再整体旋转，旋转 90° / 270° 时梯子柱错位，梯子井不连通；改为逐件在放置空间里换算后，四种旋转下活板门下的梯子都连续直通地下室。 |
| **实体与战利品** | 模板与请求里的实体位置是模板局部坐标，换算后只入队所在区块，等该列天光算完一次性刷出，每列只刷一次（存档片段 `mc:structure_spawns` 记已刷过的列，读档后不重刷）。箱子战利品按位置定种子，逐槽确定；池的 `chance / rolls / weight / min / max` 语义由引擎实现，表来自 jar 的 `loot_table/chests`。 |
| **过程里踩到的坑** | ① 存在静态变量里的 lambda 会让 Godot 在进程退出时崩溃（结果已保存后 0xC0000005）：规划器的高度回调改成静态方法的 `Callable`；`Callable.bind` 把参数接在末尾。② T3 把数组下标 `5` 也算作数值：盒角点改用循环取下标，不去扩白名单。③ GUT 的 `assert_eq` 对元素类型严格（`String` 与 `StringName` 不等）：用例里的期望值统一用与被测值相同的类型。④ 测试世界重置时要一并清 `_containers` / `_block_data`，否则上一个世界的箱子库存会带进下一个世界。⑤ GDScript 布尔字面量是小写 `true / false`。⑥ 盒模板缓存：`box_template` 首版只按类别名缓存，同一进程里所有废弃矿井 / 沙漠神殿都落在第一份的原点——单独跑用例看不出来（一个进程只生成一座），全量里排在加载 vanilla 的套件之后就暴露；改为包围盒最小角相同才复用，并补两条回归用例。⑦ 编辑器竞争：开着的 Godot 编辑器会在文件被改写的瞬间自动导入，音效烘焙写到一半的 `calm-piano.ogg` 被它抓去导入，`.import` 留下 `valid=false`，加载该资源的用例随即报错；删掉那份 `.import` 重新导入即恢复，此后每次烘焙后查一遍 `valid=false`。 |
| **既有用例随数据更新** | 图集映射 102 → 174 块（`test_m7_endgame_e2e`）；图集余量阈值 700 → 600（`test_atlas_animations`，174 块占 332 槽、余 692）；7 种台阶 / 楼梯 / 墙的物品图标别名指向不存在的贴图（`block/dark_oak` 一类），在 `bake-vanilla-blocks.mjs` 补成 `dark_oak_planks` / `spruce_planks` / `stone_bricks`；`test_world_env` 的正午天色用例改为显式设正午——原先靠时钟计数小而碰巧落在白天段，排进 `test_clock` 之后就是黄昏色，新的分桶把它排到了后面（成对复跑通过）。 |
| **留待** | ① 沙漠神殿与废弃矿井仍是盒清单转模板，没有换成 jar 里的 `.nbt`；② 村庄只在平原生成（`structure_templates.village.biomes`），其他群系的村庄件没有烘焙；③ 拼图深度（`depth` 6）与 `max_distance` 48 是按 6 岁孩子的活动范围定的，没有对照原版的村庄规模；④ 截图只由探针核对，没有人眼复看前哨站与雪屋的实际观感；⑤ 栅栏门的开关切换（m3）未做；⑥ 开着的编辑器会与烘焙竞争导入，烘焙期间最好关掉编辑器，这一点没有工具层面的保护。 |
| **验证** | `npm test`（全量，最终树）：3514 例中 3513 通过、0 失败、1 项既有跳过，其中 GUT 153 套件 / 1251 用例 0 失败（此前 151 / 1224）；`npm run test:fast` 88/88；`npm run lint:gd` 0；bridge-parity 5/5（fixture 已重生成）；烘焙链重跑（blocks → lang → sounds → structures）后 7 个工具 `--verify` 全过，`prune:textures` dry-run 删除 0。新增套件：`test_structure_engine` 19、`test_structures_village` 7；`test_structures_cross_chunk` 11 → 12（按模板口径重写，另加两条盒模板回归用例）。第一轮全量有 6 个用例失败，逐个定位后处置（盒模板缓存缺陷、缺图标、两处写死的图集计数、天色用例的顺序依赖，见上两行；另一条 `test_audio_world::test_attack_hit_sounds` 是既有的负载敏感用例，第二轮通过，未改动），第二轮全量 0 失败。 |

## 2026-12-15 · 生存闭环补全（状态效果 / 附魔 / 药水 / 农田与床 / 双格方块与状态贴图）

| 项 | 内容 |
|---|---|
| **范围与公开面** | 在既有公开面内完成：`godot/api_registry.json` 零改动，T8 基线不动，不新增公开事件与钩子；引擎只多 1 个内部模块 `internal/night_vision.gd`。数值全部走 `rule`：新增 22 个键（药水 3、效果 2、农田与床 8、附魔 9；其中 `tillable_blocks` / `crop_soils` / `enchant_efficiency_base` 只由 VanillaPack 读，其余在 `rule_defaults.gd` 带零包缺省），来源与口径记在 `_source_survival`。模块说明见 [engine-modules](../mc-base/engine-modules.md) 末节，API 侧见 [engine-api](../mc-base/engine-api-v0.1.md) v0.1.20 行。 |
| **状态效果：从"记下来"到"被消费"** | `status_effects.gd` 原先把 `invisible / night_vision / absorption` 记进宿主的 `data`——玩家没有 `data`，等于丢弃；而且没有任何地方读它们。现在修饰表 `mods` 直接携带这三项，宿主自己留 `_absorption` 余量：吸收护盾先于生命扣减、随存档走；抗性覆盖除虚空与饥饿以外的全部伤害类型（旧实现里魔法 / 溺水这些绕过盔甲的类型不吃抗性），减免封顶 80%；`can_see` 对隐身目标把距离压到 3 格，隐身实体的模型隐藏；夜视把区块材质的 `night_vision` uniform 置 1。创造模式也走同一条链（`_effects_tick` 从生存刻里拆出来），药水因此可以喝。怪物走同一套 `damage()`（抗性 / 吸收），`_integrate` 吃 `jump_add`。 |
| **力量 / 虚弱留在包里** | 近战伤害本来就在包的目标脚本里（`melee_attack` / `slime_hop_attack` / `puff`），引擎插不进去；力量 / 虚弱走包内 `rule_util.damage_bonus(e)`（`status_effects` 表的 `damage_add_per_level`），三个目标各加一次。抗性 / 吸收 / 跳跃提升则在引擎里，所有实体都受益。 |
| **11 种附魔的实际效果** | 引擎：耐久（磨损前按 1/(级+1) 掷骰，挖掘与命中都走 `EnchantEngine.roll_durability`）、亡灵杀手（每级 +2.5，目标表 `enchant_smite_targets`）、击退（每级 +0.5）、火焰附加（每级 80 刻）、力量（弓伤 ×(1 + 0.25 × (级+1))）、无限（不耗箭；`enchant_infinity_needs_arrow` 为真时背包无箭射不出，Java 口径）、经验修补（每点经验修 2 点耐久，先修再计升级）、摔落缓冲（每级 EPF 3，进 `armor_stats`）。包：效率（挖速 + 级² + 1）、精准采集（掉方块本身，不越过工具等级）、时运（战利品条目的 `fortune` 标记；作物条目带 `age_min / age_max`，未成熟只掉种子）。玻璃条目 `drops: []`，只有精准采集才掉。为此补了锄头 / 喷溅药水 / 石头与矿石等方块物品的数据。 |
| **药水** | 装水在包里（`_fill_bottle`：玻璃瓶对水位 8 的水源 → 水瓶，流水不行）；喝药水在引擎 `_eat_tick`（带 `data.effects` 或 `mc:drinkable` 标签的栈满饥饿也能喝，喝完按 `potion_container_item` 返还容器，喷溅药水带 `splash` 标记不可喝）；投掷在包里（`splash_potion` 物品 → 实体，载荷带效果与投掷者）；喷溅结算在引擎（伤害取载荷 `damage`、回落 `potion_damage`，时长 × (1 − 距离 / `potion_splash_falloff`)，投掷者自己也在范围内——女巫的药水走同一入口）。酿造燃料槽经 `inv_bridge` 的 `accept` 回调只收 `brewing_fuel_item`（烈焰粉）。 |
| **农田与床接进实时循环** | 引擎 `random_tick.tick` 每次采样在 `random_tick` 钩子之后调 `_farm`：带 `moisture` 属性的走 `step_farmland`（四格内有水则保湿，否则变干，干透且上方为空时变回 `farmland_revert_block`），带 `age` 属性的走 `step_crop`（光照 ≥ `crop_light_min`、概率 `crop_growth_chance`、脚下湿润翻倍）。包的随机刻过滤表补上 `age / moisture`，采样只在掩码命中的格上派发；包里旧的 `_grow_crop` / `_sleep` 删除。锄地在包里（`tillable_blocks`，水源四格内直接满湿）。床：引擎 `_try_use` 先按 `bed_tag` 认床，`try_sleep` 先把床位绑成个人重生点（点一次就绑，白天也算），再按「夜晚或雷暴」「8 格内无敌对生物」放行——时间归零、发 `mc:set_weather` 晴天、发 `player_slept`；被拒的原因经 `bed_sleep_denied_<reason>` 取提示文案。 |
| **双格方块** | 半边属性表里 `lower / upper` 是竖向叠放（门、高草），`foot / head` 是沿 `facing` 横向排（床）。`block_updates.twin_offset` 是「另一半在哪」的唯一口径：放置时第二格 = 第一格 + 偏移（两格都要可替换、无实体阻挡；横向时各自要有支撑），破坏时 `mc_world._twin_of` 用同一偏移找另一半并以 `pack` 原因移除（不结算掉落，只掉一件）。朝向：带 `foot / head` 的取玩家视线（床头朝远处），其余带 `facing` 的取视线反向（熔炉、楼梯正面朝玩家），与 Java 一致。门改成真正的两格：`oak_door` 补 `half: [lower, upper]`，上半以下半为支撑（`stacked_on_twin`，不再要求自己脚下实心），结构烘焙不再把门的上半格烘成空气，包里开关门同时翻两半，开关音只由下半发一次。床的两半碰撞盒改成整格（原先各占外侧半格，中间空一格）。 |
| **状态贴图** | 图集映射条目新增 `states` 表（键「属性=值」，多条件逗号分隔，取全部命中且条件最多的一条覆盖槽位）；网格器 `face_cells(def_id, cross, atlas, grid, state)` 按调色板里的状态取六面格位——`front` 槽落在 `facing` 面（原先恒在北面，玩家放的熔炉正面从来不朝自己），`axis x / z` 的端面贴图挪到对应两端。烘焙 `STATE_FACES` 表烘出熔炉 / 高炉 / 烟熏炉点燃、红石灯点亮、干耕地、小麦 0–7 龄、门上下半、床头枕头（枕头居中，四种朝向都成立）。图集 332 → 350 槽。 |
| **过程里踩到的坑** | ① `&"north"` 这类 `StringName` 字面量经 `_normalize` 后原样存进方块状态，而下游全用 `is String` 判断（`facing_anchor` / `anchored_state` / `block_shapes` 的朝向旋转）——玩家放的梯子被锚到脚下、半砖侧面挂得住东西、楼梯与门忽略朝向、床的另一半找不到。根因修在 `McBlocks._normalize`：一律存定义允许表里的规范值。② 作物龄有两个来源（方块属性与块数据）：包里骨粉只改方块态，块数据里的旧龄会把作物拉回去；改为方块态是唯一真相，块数据龄只服务没有 `age` 属性的纯数据作物，骨粉同步写回。③ 床的半边是横向的：首版沿用竖向叠放的偏移，床头放到了床脚上方。④ 用例里整区段铺满小麦、脚下没有耕地——支撑检查一层层把作物拆光，看起来像随机刻在"吃"作物；测试场景必须满足支撑规则（后来用耕地 / 小麦隔层铺）。⑤ GDScript 里 `String(null)` / `String(int)` / `int(null)` 没有对应构造——运行期报 `Nonexistent constructor` 并中止当前函数（开关门音因此整段静默，只有 GUT 的 Unexpected Errors 把它揪出来）；取属性一律先判空再用 `str()`；GUT 测试对象上的 `_set` 是 `Object` 虚方法，布景助手不能叫这个名字。⑥ PowerShell 5.1 读无 BOM 的脚本按 ANSI 解码，脚本里的 `ℹ` 把字符串截断——临时脚本只用 ASCII。 |
| **既有用例随数据更新** | `test_high_risk_bugfix::test_ghost_recipes_intercepted` 原先拿圆石台阶当"产物未注册"的样本；台阶物品已随结构方块注册，配方重新烘焙后这条配方（3 圆石 → 6 台阶）正常烘入，样本不再成立——断言改成正向命中，"幽灵配方不命中"由同一条用例里的两道守卫继续覆盖（已注册配方的产物全部已注册；运行期注册产物未注册的配方不命中）。`test_structures_village` 的 `_blocks` 助手把门视为不堵路（门上半现在是门方块）；`test_chunk_mesher_contract` +1 例（`face_cells` 随状态）；`BASELINE_SEC` 登记两个新套件。 |
| **留待** | ① 红石灯没有电力模拟，`lit` 只能由外部置位（贴图与光照已就绪）；② 门没有铰链侧（`hinge`），开门方向固定；③ 骨粉仍由包按 +1 龄推进（引擎 `apply_bonemeal` 的 2–5 步进没有调用方，包不能引用 `mc_engine/internal`）；④ HUD 不画吸收之心（要动 HUD 得开 T8 参数缝白名单）；⑤ `import-vanilla --verify` 报 `raw/textures/entity/chest` 数量漂移（磁盘 7 张、清单 10 张），是既有状态，不在本次烘焙链里，未处理。 |
| **验证** | `npm test`（全量，最终树，第 4 轮）：3514 例中 3513 通过、0 失败、1 项既有跳过（T7 性能门禁默认跳过），其中 GUT 155 套件 / 1287 用例 0 失败（此前 153 / 1251，+36 = 新增两套件 18 + 16、`test_chunk_mesher_contract` +1、`test_stations_hud_e2e` +1）；`npm run test:fast` 88/88；`npm run lint:gd` 0；`node --test test/conventions.test.js` 24/24；bridge-parity 5/5（fixture 已重生成）；烘焙链重跑（blocks → recipes → lang → sounds → structures → atlas）后 7 个工具 `--verify` 全过，`--import` 后 `valid=false` 为 0。全量共跑四轮，如实记录：第 1 轮（修复前）3 个用例失败——两处真回归（`String(null)` 让开关门音整段静默；圆石台阶配方样本过期）已修并单独复验，另一处 `test_audio_world::test_attack_hit_sounds` 是既有的负载敏感用例；第 2 轮 0 失败（树 = 最终树减去后来新增的一条 HUD 用例）；第 3 轮（最终树）1 个失败 = `test_w2_land_mobs::test_panda_gene_and_retaliation`，熊猫出生有 1/16 概率抽到 brown 基因而该用例只认六种性格，相关三个文件与 HEAD 相同，单独复跑通过，按「不加固抖动套件」未改动；第 4 轮（最终树，文件零改动）0 失败。`import-vanilla --verify` 的既有漂移见「留待」。 |

## 2026-12-16 · 红石 / 多维度 / 终局接线（红石刻循环 / 传送门穿梭 / 鞘翅与 Boss / 袭击 / 进度自动计数）

| 项 | 内容 |
|---|---|
| **范围与公开面** | 在既有公开面内完成：`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56，T8 基线不动，不新增公开事件与钩子；引擎多 5 个内部模块（`layer_defs` / `portal_runtime` / `redstone_runtime` / `boss_runtime` / `raid_runtime`），四个刻循环都是 `McWorld` 持有的内部实例。数值全部走 `rule`：新增 32 个键（红石 10、传送门 13、鞘翅与 Boss 4、袭击 5，全部带零包缺省），来源记在 `_source_redstone_runtime` / `_source_boss_runtime`。接的是此前「已实现、未接线」的模块：`redstone_engine` / `piston_engine` / `automation_rails` / `portal_engine` / `elytra_bosses` / `villager_raid` 没有任何调用方，`advancements_stats` 的片段早已登记但 `bind_events` 从未被调过。模块说明见 [engine-modules](../mc-base/engine-modules.md) 同日一节，API 侧见 [engine-api](../mc-base/engine-api-v0.1.md) v0.1.21 行。 |
| **层切换接成一条链** | `switch_layer` 原先只换列 / 容器 / 块数据的字典并清缓存：旧层的区段视图与碰撞体还挂在树上，实体完全不隔离，下界层会用主世界的生成器出地形。现在切层时：在途生成的列不入快照（切回来按生成器重生成），所有 `ready_at` 等待者失败，流式器 `relayer()` 整体退场再按玩家重新定心（帧调度器在跑时推迟到帧末），生成器只保留 meta `profile` 等于当前层剖面的那些（根层仍回落 `worldgen_profile`，测试里把剖面覆盖成 `plains` 的做法不受影响），环境按 `layer_defs` 换天光系数 / 环境光 / 天色（无天光的层只剩方块光）。层剖面、天光这些读数收在 `layer_defs.gd` 一个地方。 |
| **实体与容器按层隔离** | 实体生成时打标签 `data["mc:layer"]`。切层时外层实体先让骑在上面的玩家下车，导出成存档条目进 `_layer_stash`，再不带掉落地移除；新层的条目原样刷回。容器的隔离在层快照里（此前 `_layers_save` 不存容器，切回去箱子是空的）。存档：区块文件按层命名（根层仍是 `c_<cx>_<cz>.json`，旧存档原样可读），元数据记活跃层，读档先切到那一层再只载入该层的列，其他层惰性恢复；实体片段 `mc:layer_entities`。实体数据里的 `Vector3` 往返为 `{"__v3__": [x, y, z]}`，Boss 状态里的圆心与水晶位置因此随存档走。 |
| **传送门** | `portal_engine` 的框架方块从写死的 id 改读 `portal_frame_tags`。运行期 `portal_runtime`：点火在 `mc_player._try_use` 的 `use_block` 钩子之前（手持 `portal_igniter_item`、点击面贴着框架方块、相邻格可替换 → 沿两个轴向识别框架 → 内部填门块）；每笔结算的编辑唤醒该格与六邻，门块沿轴向或上下不再挨着门块或框架就以 `pack` 原因移除（拆一块框架整扇门级联消失；角上的框架不参与判定，与原版一致）。末地门由带框架标签的方块改写触发：枚举它可能所属的 3×3 中心，12 个框架格都带 `eye` 就把内部填成 `end_portal_block`；末影之眼对框架的使用在包里。穿梭 = 脚或头站在门内累计 `portal_stay_ticks`（末地门立即）→ 切层 → 流式到落点 → 等 `ready_at`（至多 1000 帧，序号守卫：期间再切层则作废）→ `portal_search_radius` 内按列调色板全高找最近的门，找不到就贴地起 4 宽 × 5 高的框架加门块并补两侧落脚台 → 传送 → 冷却。落点：下界坐标按 `nether_coord_scale` 换算；末地门进末地落在 `end_entry`，出末地回根层出生点。进层时按 `advancement_layer_stats` 记自定义统计（进下界 → `enter_nether`）。 |
| **红石：延迟归运行期，求值器保持纯函数** | `redstone_engine` 的 `evaluate_torch` / `evaluate_repeater` 是立即写入的，运行期自己管延迟：给引擎加两个只读的纯函数 `torch_target` / `repeater_target`，原函数改为先调它们再写入（既有单测语义不变），运行期比较目标态与当前态，不同才起计时器（火把 `redstone_torch_delay`、中继器按自身 `delay`、按钮 `redstone_button_ticks`、侦测器 `redstone_observer_delay_ticks` 后输出 `redstone_observer_pulse_ticks` 刻的脉冲）。计时器只在内存里，读档后由扫描重新收敛；中继器被侧向锁定时取消计时。活塞只写数据，运行期负责放 / 收 `redstone_piston_head` 方块与 `extended` 状态属性。器件的识别全靠 `redstone_tags` 的角色与 `redstone_pistons` / `redstone_containers` / `redstone_rails` 的角色表，引擎零内容。 |
| **红石：唤醒靠登记表，不扫邻域** | 首版每个被唤醒的实心格都扫 6×6 邻域做「强充能转发」，每次查又逐个角色读规则表——铺 256 块地板后的那一帧要 65 ms（拆掉运行期只要 20.7 ms），帧追赶到下一帧多挤进一次时钟 tick，`test_hostile_families::test_ballistic` 因此多数了一刻。改成：方块分类按定义缓存（四张规则表任一换对象就整表重算）；器件、电源、活塞、容器、铁轨按区段登记成表（列就绪扫描与每次求值时维护，实心方块与空气不登记）；导体的转发与侦测器的通知只查这张表——相邻的登记格直接唤醒，隔一格的登记格要当中隔着实心导体才唤醒。语义不变（同一批格子被唤醒），批量编辑的代价降到每格一次查表，同一场景最长的一帧回到 20.7 ms，与拆掉运行期时相同。侦测器另外记住被监视格的签名（`hash([def_id, props])`），签名变了才触发——没有这份签名时它会被自己断电的那一下再次触发，永远脉冲下去。 |
| **模型与数据** | 铁轨、拉杆、红石线、按钮、两种传送门、活塞头改为 `custom` + `decal:` 贴片：按 `block_shapes` 出子盒、可选中可射线命中，不进碰撞体、寻路当空格。新增 12 种方块、26 件物品、5 种实体（矿车、末影龙、末影水晶、凋灵、凋灵头颅，Bedrock 几何 / 动画 + jar 贴图），方块 174 → 186、实体 55 → 60、图集 350 → 437 槽。凋灵骷髅头没有原版方块贴图，烘焙时从生物贴图裁头部面放大合成。红石火把的缺省状态改为点亮（原版口径），烘焙工具的 `PROPERTIES` 改后整条烘焙链重跑。 |
| **鞘翅与 Boss** | 鞘翅：胸甲位是 `elytra_item` 且空中下落即滑翔（`Motor.post_tick` 之后 `step_glide`），下沉封顶 `elytra_max_sink`、滑翔不积摔落；手持 `elytra_boost_item` 右键沿视线推进并消耗一个。Boss：`elytra_bosses` 的状态机是字典，`boss_runtime` 按 `bosses` 表把它们接到真实实体上——状态存进 `ent.data["boss"]` 随存档走，实体打 `mc:drive`（没有 goal 也按 `wish3d` 积分）。末影龙在末地层等 `spawn_delay` 刻后于入口上空生成，水晶生成在半径 36 的 10 根黑曜石柱顶（柱子以世界原点为圆心，所以 `crystal_ring.center` 是 `[0, 0]` 而不是入口坐标）；盘旋 / 俯冲 / 栖停三阶段各 60 刻轮转，存活水晶每刻回血，摧毁绑定水晶给龙 10 点爆发伤害，死亡在落点铺 3×3 基岩 + 末地门环 + 龙蛋并记自定义统计（→ `free_the_end`）。凋灵：灵魂沙 / 灵魂土 T 形加 3 颗凋灵骷髅头召唤，220 刻充能无敌后以威力 7 引爆，悬停在玩家上方并保持距离，每 30 刻发射 8 伤的头颅并附 200 刻凋零，半血以下免疫投射物；死亡记统计（→ `kill_wither`）。 |
| **`pierce` 标志** | 水晶爆发要打到龙身上，但实体受伤有一道无敌帧门槛：无敌期内伤害不高于上次就不算。只对这一处开口子等于加特例，所以给 `McEntity.damage` 的 `source` 加了一个通用的布尔键 `pierce`——绕过补差门槛，记账照旧；另加 `mc:damage_immune` / `mc:projectile_immune` 两个实体数据标志（凋灵充能期、护甲期用），投射物的 `data.gravity` 可覆盖缺省重力（头颅直线飞行）。 |
| **袭击触发** | `villager_raid` 的 `start_raid` / `step_raid` 此前没有调用方。运行期：玩家带 `raid_bad_omen_effect` 且 `raid_trigger_radius`（32 格）内有村民 → 以该村民所在格为中心开袭并移除凶兆，每 `raid_step_ticks` 推进一步。没有沿用「按块数据里的村中心标记触发」的设想：标记只在村庄中心那一格，玩家站在村庄边缘永远触发不了。队长与凶兆在包里：自然生成的掠夺者按 `raid_captain_chance` 成为队长（袭击刷出的带 `raider` 标记，不算），队长被玩家杀死给凶兆。 |
| **进度自动计数** | `mc_world._begin` 绑定 `_AdvStats.bind_events()`（`block_broken` / `entity_died` / `recipe_crafted`），`_end` 解绑。`entity_died` 把 `data.hurt_by` 是玩家的那一位记为统计主体；`recipe_crafted` 载荷里没有玩家（载荷元数已冻结），记本地玩家。层切换与 Boss 击杀的自定义统计走内部 `_record`。 |
| **过程里踩到的坑** | ① T3 的数值白名单里没有 `0.0`（只有 `0` 与 `1.0`），缺省值一律写 `float(0)`。② GDScript 里 `if a and await b` 这种写法不安全，await 要单独成句。③ 下界与主世界的地面高度差超过 16 格，回程门按 ±16 的立方体找会漏掉原来的门而另建一扇——找门要按列扫全高。④ GUT 只认 `test_` 前缀的脚本，新脚本要跑一次 `godot --import` 才看得见；测试助手不能叫 `_ready`（会盖掉 GutTest 的）。⑤ 用例世界只生成了 (0,0) 一列：坐标要落在 16×16 内，袭击的刷怪圈半径 6 也得整圈落在这一列里（村民放在区块中心）。⑥ `bool(null)` / `int(null)` 在测试里是脚本错误，先用 `_flag` / `_num` 之类的守卫取值。⑦ 元数据名不能带冒号；lambda 不能存进静态变量。⑧ 任何一次 headless `--import` 碰到被重写过的贴图，都会把那份 `.import` 的 `detect_3d/compress_to` 从 1 改成 0——收尾时在最后一次导入之后把它们改回去。⑨ 相关格登记表只收器件与电源：列扫描若把实心方块也登记进去，脏队列要好几刻才排空，残留的队列项让按钮的按下早一刻被看到（用例按刻数断言自动弹起）。 |
| **既有用例随数据更新** | `test_m7_endgame_e2e` 的图集方块数 185 → 186（凋灵骷髅头）并跳过 `states` 键的比对；`test_vanilla_m6_e2e` 的拉杆与铁轨改为 `custom` + `decal:`；`test_atlas_animations` 的余量阈值 600 → 500；`test_dimensions_portals` 的末地穿梭用例用 `FX.push_rules({"bosses": {}})` 关掉 Boss（龙在进末地 40 刻后生成，会把生存模式的玩家打死）。 |
| **留待** | ① 凋灵骷髅头物品在生存里没有来源（没有凋灵骷髅实体与掉落表），只能创造模式拿到；末影水晶物品没有使用方式（不能放到末地框架上）；烟花火箭只有鞘翅推进一种用途。② 龙的「栖停」是悬停在圆心上方 2 格，不是落到柱子上；没有龙息、龙的碰撞推击与阶段性的落地；龙的出口门固定在落点地面。③ 水晶死亡本身不产生爆炸（只对龙结算爆发伤害）；凋灵头颅只会直线飞行（没有蓝色头颅），不破坏方块。④ Boss 没有音效（烘焙的 verify 会提示 `ender_crystal` / `ender_dragon` / `wither` 等缺声音键）；鞘翅没有展开姿态与起飞动画（穿着就开始滑翔）。⑤ 袭击队长没有旗帜外观（没加 `ominous_banner`），袭击进度不进存档（读档后袭击状态消失）。⑥ 红石不驱动门 / 活板门 / 栅栏门 / TNT / 音符盒；矿车只有普通矿车一种（没有箱子矿车 / 漏斗矿车 / TNT 矿车），铁轨只有直轨（没有弯曲与分叉）；计时器与电路延迟不进存档。⑦ 传送门只在玩家脚或头进入时触发（非玩家实体不穿梭）；回程门在找不到既有门时一律按 4×5 新建。 |
| **验证** | `npm test`（全量，最终树）：3514 例中 3513 通过、0 失败、1 项既有跳过（T7 性能门禁默认跳过），其中 GUT 160 套件 / 1338 用例 0 失败（此前 155 / 1287，+51 = 新增五套件 47 例、`test_dimensions_portals` +4）；`npm run test:fast` 88/88；`npm run lint:gd` 0。本任务未改 `chunk_mesher.gd` 与 `gen/*.gd`，bridge-parity 门禁随 `test:fast` 通过，fixture 没有重生成；数据烘焙链（blocks → recipes → lang → sounds → structures → atlas）在最后一次 rules.json 改动后重跑，`import-vanilla --verify` 只报既有的 `raw/textures/entity/chest` 数量漂移，`prune:textures` dry-run 删除 0，`--import` 后 `valid=false` 为 0，121 份被导入重置的 `.import` 在最后一次导入后改回 `compress_to=1`（与 HEAD 逐字节相同）。新增套件：`test_dimension_layers` 16、`test_redstone_live` 14、`test_boss_fight_live` 10、`test_raid_live` 4、`test_advancements_live` 3。定向回归批（28 套件）首轮 1 个失败 = `test_hostile_families::test_ballistic`，不是抖动：单独复跑同样失败，定位到上面「唤醒靠登记表」一行的性能缺陷，修复后复跑 `test_redstone_live` 等 10 套件全过（含 `test_hostile_families` 9/9），再跑全量 0 失败。 |

## 2026-12-16 · HUD 完备化 / 寻路修复 / Web 端收口（常驻状态条 / 村民交易与创造目录 / 聊天 / 2D 寻路 / 开门 / 浏览器导入）

| 项 | 内容 |
|---|---|
| **范围与公开面** | 在既有公开面内完成：`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56，T8 基线不动，不新增公开事件与钩子；引擎多 12 个内部脚本（七个常驻组件 `hud_armor` / `hud_offhand` / `hud_attack` / `hud_effects` / `hud_durability` / `hud_bossbar` / `hud_feedback`、聊天两件 `chat_history` / `hud_chat_overlay`〔`hud_chat` 重写〕、两个屏幕 `hud_trade` / `hud_creative`、Web 导入 `save_web_import`）。数值全部走 `rule`：新增 7 个键（HUD 与镜头 6、开门 1，全部带零包缺省），`status_effects` 各项补 `color`。皮肤须继承的引擎基场景 26 → 35。模块说明见 [engine-modules](../mc-base/engine-modules.md) 同日一节，API 侧见 [engine-api](../mc-base/engine-api-v0.1.md) v0.1.22 行。 |
| **常驻组件：信号加刻，不要帧回调** | HUD 脚本不得有帧回调（`test_no_process_methods`），常驻组件的刷新分三类：随数据变的（盔甲条、副手槽、耐久条）订阅 `stats_changed` / `inventory.changed`；随时间变的（攻击冷却条、效果剩余时长、Boss 血条、反馈覆盖层）订阅 `Mc.clock.tick`；受伤红闪没有信号可听——`McPlayer` 只有 `stats_changed`，在它里面比较生命值与上次之差，下降即起 `hud_hurt_flash_ticks` 刻的红闪，`respawned` 重置基线。冲刺视野角放在 `McPlayer._update_fov()`（每物理帧按 `fov_lerp` 向「`camera_fov` + 冲刺时的 `sprint_fov_add`」插值），HUD 不碰相机。 |
| **Boss 条与袭击条** | 离玩家最近的 Boss（`rule` 键 `bosses` 各子表的 `def`）优先，显示 `health ÷ max_health`；没有 Boss 而有带 `data.raider` 的活实体时显示袭击——条的比例是「剩余数量 ÷ 本轮出现过的最大数量」，没有接袭击波次表：袭击状态在 `raid_runtime` 里，HUD 不去读它，只按现存的袭击者数量画一条由满变空的条。顺手修了 `boss_runtime._alive()`：对已释放的实体做 `is` 判断会在 Boss 被移除后每刻报一次引擎错误，改为先判 `is_instance_valid`。 |
| **状态效果徽章：图标按 id 走皮肤表** | 首版徽章只有色块加等级数字，评审要求按效果 id 画原版图标。图标是内容，引擎不认得任何效果 id：`hud_effects` 只导出一张 `icons` 表（效果 id → `Texture2D`），由皮肤来填；画徽章时先查这张表，查到就画图标、不叠色块，查不到回落成色块（零包与皮肤漏配的效果都还有徽章）。等级数字从徽章中央挪到右下角四分之一，不挡图标主体。原版 jar（1.21.4）的图标在 `assets/minecraft/textures/mob_effect/`（18×18，39 张，按效果 id 命名），不在 `gui/sprites/effect/`；`import-vanilla.mjs` 取进 raw 再拷到包的 `textures/gui/sprites/effect/`，两套皮肤的 `effects.tscn` 各带一份 39 项的 `icons` 表，`status_effects` 登记的 22 个效果都在其中。 |
| **性能：热路径按需计算，目标 100 倍** | 先量后改：基准工具 `tools/perf_task_modules.gd` 在同一台机器上、负载安静时分别跑改动前与改动后的代码（换回原文件跑 `--tag=before`，换上优化跑 `--tag=after`，每次换文件后核对哈希），`tools/perf_compare.mjs` 出逐项对比。最终一轮 78 项（44 项正式用例 + 34 项分解诊断）：7 项过 100 倍、15 项过 10 倍、33 项过 2 倍，几何平均 4.97 倍（全部正式用例）/ 11.23 倍（被优化触及的 29 项），无回退。**过 100 倍的 6 条正式路径**：3D 寻路重复查询 `find_path` 1.02 ms → 2.14 µs（474 倍，结果缓存命中）、较短路径的重复查询 449 µs → 2.08 µs（216 倍）、已有网格的实体重寻路 1.04 ms → 9.03 µs（115 倍）、Boss 条空闲（100 个非 Boss 实体）69.8 µs → 204 ns（342 倍）、Boss 在场 73.8 µs → 268 ns（275 倍）、5 名袭击者 75.6 µs → 548 ns（138 倍）。**改法**：① 「状态没变就不做」——效果徽章把文字（每秒一变）与遮罩（每像素一变）的下一次变化时刻登记在 60 格时间轮上，其余刻一次比较即返回；`stats_changed` 刷新时效果集合没变就沿用顺序，徽章身份只在 id / 等级 / 颜色表变了时重写；Boss 条只在实体集合进出时重扫，每刻把候选实体的血量与快照比较；攻击冷却条缓存冷却曲线的三个系数；反馈层输入没变不重算；盔甲条只在防御值变化时写。② 重复计算记结果——`nav_3d.find_path` 按「起点 + 终点 + 选项」记住至多 16 条，任何方块编辑、列增删、区块就绪或两张规则表换对象即清空；命中返回浅拷贝、路点字典只读（与缓存共享），搜索上下文的创建挪到未命中之后，选项打包成 `Vector4i`，不在两段之间来回传 `Dictionary`。③ 避开引擎的贵操作——徽章标签用 `Label.new()` 加 `LabelSettings`（`Label.duplicate()` 每枚 43 µs），创造目录的格子按钮复用（一次重建 4.4 ms → 0.14 ms，约 31 倍），开门检查缓存站位格 / 朝向 / 路点 / 编辑戳（约 4–7 倍），寻路扫描把高度图快路径的判定按区块缓存、没有危险格时不加权（新网格 6.3 ms → 3.9 ms，约 1.6 倍）。**没到 100 倍的部分如实记录（实测下限）**：16 个效果的每刻刷新 108 µs → 1.29 µs（净 84 倍，触屏皮肤 96 倍；基准的前置钩子不扣则是 30 倍）——余下的是每秒一次、共 16 枚的标签文字更新，属于显示内容本身；四个常驻组件合计每刻 192 µs → 3.3 µs（58 倍）；带 16 个效果的 `stats_changed` 335 µs → 93 µs（3.6 倍，其余是别的组件各自的刷新）；3D 寻路真正的新查询仍是一次 0.2 ms 的完整 A*（1 倍）；开屏（6–7 ms）与换皮（5–7 ms）的成本在引擎侧的场景实例化与 `add_child`（1.0–1.2 倍）；一次 48×48 扫描受 GDScript 逐列循环限制；基线已低于 2 µs 的耐久条、副手槽、视野角没有动。 |
| **顺手修掉：创造目录没按 id 排序** | `hud_creative.catalog()` 对 `Array[StringName]` 调 `sort()`，而 Godot 4.7 的这个排序不按字典序（实测 speed、regeneration、apple、bedrock、zombie 原样不动），目录顺序因此是引擎内部顺序，与模块说明写的「按 id 排序」不符。改为转成 `String` 排序后整张缓存（标签成员数变化时重建），补一条在旧实现上失败、修复后通过的用例（旧实现里 `minecraft:yellow_bed` 排在 `minecraft:pumpkin` 前）。 |
| **交易屏与创造目录：包开基场景，皮肤经 `open()` 接管** | 交易表一直在包里（`villager_raid.trades_for / execute_trade`），引擎屏只经这条既有内部函数读报价，零内容。包不再自己拼界面：对村民右键 = 实例化 `trade_base.tscn` + `bind(entity)` + `Mc.hud.open(inst, true)`。`McHUD.open()` 的皮肤替换此前只换场景，绑定会丢——现在把入参上的 `_model` / `_screen_pos` 转到皮肤实例并重新 `bind`（为此 `hud_screen.gd` 把模型存成成员 `_model`）。报价按钮只增不减、原地改文字与可用态（不在按钮自己的 `pressed` 回调里释放它）。创造目录：`McItems.register` 给每件物品登记隐式标签 `mc:all_items`，目录 = 这个标签的全部成员，按 id 或显示名过滤、分页，点一格给一组；`inventory` 动作在创造模式下改开目录屏（玩家把游戏模式镜像到 meta `game_mode`，HUD 不读私有变量）。 |
| **聊天：日志留在屏外，历史放进程内** | 提交即关屏是既有的交互（Enter 收起输入框），结果行跟着屏一起没了。没有改成交互式常驻聊天框，而是：聊天屏发 `log_closed`，`McHUD` 挂一层 `hud_chat_overlay`（8 行、`chat_log_ticks` 刻后 20 刻淡出、世界结束即收），历史放静态的 `chat_history`（命令行结果与输入历史各一张表，上限 `chat_history_max`，不进存档）。中文：皮肤只给输入框配了带 CJK 回落的字体，日志行沿用输入框的字体与字号；`toast()` 同样取 `item_name` 的字体（此前是裸 `Label.new()`，没有指定字体）。 |
| **铁砧与附魔台的两个竞态** | 铁砧：产出被拿走 → 延迟一格才消耗输入，中间的空档里预览会把产出再填一次；`spend_levels` 的返回值也没人看，经验不够照样出货。改为拿走时先立 `_pending`、同步付经验、再延迟消耗；付不起就把产出放回产出格并放弃结算。附魔台：词条种子里混的是当前刻数，重开必重摇；随机数改存附魔台那格的方块数据 `enchant_nonce`（首次按种子 + 坐标散列，随存档走），每选一次前进一代。 |
| **主菜单先于世界** | `app/play.gd` 的 `_ready()` 直接 `_enter()`，标题屏只在世界结束后出现。改为先开标题屏：`hud_title.gd` 加信号 `start_requested(opts)`（有人订阅就发，没有订阅照旧直接 `start_world`），`play.gd` 订阅它再 `_enter(opts)`。标题屏自己不管世界怎么起，测试与工具直接开标题屏的行为不变。 |
| **Web 导入走文件选择器** | 浏览器里没有目录可扫（`user://mc/imports/` 里不会凭空出现 ZIP），此前 `import_file()` 在 Web 上恒失败。`save_web_import.gd` 往页面挂一个隐藏的 `<input type="file">`，文件读成字节后经 `JavaScriptBridge.create_callback` 以 base64 回到 GDScript，写进 `user://mc/imports/` 后走桌面的同一条 `import_zip`。回调是异步的，`import_file()` 的返回值只表示选择器已打开，所以结果经内部事件 `mc:import_finished [ok, slot]` 送达，标题屏订阅它再刷新列表。文件名过 `_safe_zip_name` 清洗后落盘。 |
| **2D 寻路：先查脚下与头顶，再信高度图** | 两个缺陷出在同一处扫描。① 未改区块走高度图快路径，`hm` 落在扫描带内就当地面，树冠、花草顶都成了可走格——快路径补两条：脚下那格实心且不危险（`_hm_trusted`）、站位到头顶全部可穿过（`_hm_head_clear`），不成立就逐格扫。不能改成「只信 `modified` 列」：活塞与结构模板以 `generation` 原因做的编辑既不置 `modified` 也不更新高度图。② 2D 完全不看危险，岩浆面就是地面。现在调色板逐态标记危险 / 流体 / 支撑物（与 `nav_3d` 同读 `nav_hazard_tags`），危险格不当地面，邻格加权（`COST_HAZARD_ADJ`）、非水生踩水加权（`COST_WATER`）——有绕行就绕，没有绕行才肯多付代价，与 3D 同一口径。另加孤岛剔除：四邻没有高度相近的格不算可走，树干顶不再拦断直线。 |
| **开门：标志由规则给，门由引擎开** | `nav_3d` 早已支持 `can_open_doors` 让路径穿门格，但引擎里没有任何地方置这个标志，也没有任何东西真去开门。实体生成时按 `rule` 键 `door_opener_entities` 置 `data.can_open_doors`（VanillaPack：村民、僵尸、僵尸村民）；移动前看面前 1–2 格与路径上下两个路点，距离内的关门以 `pack` 原因打开（两半一起）。`nav_3d._collect_neighbors` 的过期掩码一并修：此前遍历四邻之后才读 `c.last_mask`，访问别的区段会改写它，跨区段的攀爬格因此漏掉向上一步。 |
| **JS 生成桥：不适用不是失败** | 桥的 `gen` 只会复刻旧平原四件套，世界换成 `overworld` 剖面后自检注定不符——同步生成 9 个真实区块、`parity_ok` 永远为假、每次开世界告警。没有去把群系与结构搬进 JS，而是先判适用性（`gen_applicable`：已登记生成器恰好是四件套才适用）；不适用就跳过生成自检，那一列由 GDScript 生成，`parity_ok` 只看网格自检。桌面上用假桥（GDScript 引用顶替 JS）把这条路径测到。 |
| **过程里踩到的坑** | ① `edit(pos, block, &"generation")` 不置 `col.modified`、不更新高度图——寻路的快路径不能只信其中任何一个。② 高度图快路径原本连头顶都不查：只补「脚下实心」时，头顶被树冠盖住的格子仍会被当成可走。③ GUT 对解析失败的脚本只打一行 `[GUT WARNING] Ignoring script` 就跳过，通过 / 失败数一片空白时先找这一行。④ GDScript：`Array.get` 只收一个参数；`PackedByteArray` 有 `insert` 没有 `insert_array`；负数常量上用 `<<` 是解析错误；信号处理函数的参数个数必须与信号一致；把已释放的实例赋给带类型的变量、对它做 `is` 判断都会报引擎错误，取成员前先 `is_instance_valid`。⑤ 测试里把方块 id 当成危险标签写进 `nav_hazard_tags.danger`：那张表认的是方块**标签**（`minecraft:base_stone_overworld` 这类），与 `nav_3d` 的既有口径一致。⑥ 用例里临时换掉 `Mc.world._streamer` 的套件，卸载例程对没装过的用例也执行，把 null 写回了世界：此前没起过世界的进程里察觉不到（`Mc.game._ensure_scheduler()` 会重建流式器），起过之后再 `start_world` 就永久等待，表现为并行全量里一个 worker 整体超时——用有序的单进程 GUT 运行二分到三套件的最小组合才定位到。⑦ 并行 worker 共用 `user://mc/`：会删存档槽的套件必须登记进 `SHARED_USER_DIR` 串行到同一个 worker，否则会与别的 worker 里检查槽位是否存在的用例相撞。⑧ 新增套件会改变并行分桶，把此前不在同一进程里的套件排到一起，既有的顺序依赖（引擎缓存里的模板被 `compile()` 原地回写 `compiled` 键）与既有的概率性用例（僵尸 5% 幼体）都会冒出来；逐条定性：确定性的修在用例侧，概率性的沿用 2026-12-15 的处置（实际失败的显式置 `baby = false`，断言不变），负载敏感的单独复跑、如实记录、不改动。⑨ 原版 jar 的状态效果图标不在直觉上的 `gui/sprites/effect/`，而在 `assets/minecraft/textures/mob_effect/`（18×18）；新拷进包的贴图必须被某个文本源（皮肤场景、脚本或数据）引用，`prune:textures` 只保留引用集里的文件——效果图标由两套皮肤的 `effects.tscn` 的 `icons` 表引用，dry-run 删除 0。新贴图首次 `--import` 生成的 `.import` 是 `detect_3d/compress_to=1`，界面贴图按 `gui/sprites/` 同目录惯例改回 0。⑩ Godot 4.7 里 `Array[StringName].sort()` 不按字典序，要按 id 排序先把键转成 `String` 再排。⑪ T8 的参数式缝正则连 `bind(player)` 里的一处 `player._x` 都会命中，读私有状态要走成员变量而不是参数。⑫ 性能基准里反馈层「空闲也花 1.2 µs」：`_apply()` 写在 `if _hurt_left > 0:` 之外，每刻都重算——缩进错一层就是一处每刻的浪费。⑬ `Label.duplicate()` 每枚约 43 µs（连同 `LabelSettings` 深拷贝），`Label.new()` 再抄一份 `label_settings` 只要 6 µs；`Array.duplicate(true)` 深拷贝每个路点字典约 0.4 µs，比浅拷贝贵 30 倍——结果缓存命中时返回浅拷贝，路点字典设只读。⑭ 基准工具要能在改动前的代码上跑：调到基线上不存在的函数（`_sync_all`）或参数个数不同的函数（`_try_nav_3d`），量到的是报错打印的耗时（6.6 ms），要用 `has_method` 与参数个数守卫，只存在于优化后代码的用例不进对比表。⑮ 对比脚本把对数均值当成几何平均打印（1.60 而不是 e^1.60 = 4.97），搬进仓库重写时才发现；逐行的前后耗时与倍数不受影响。⑯ 想给列加载状态的逐格核对加版本号捷径（`Mc.world._cols_ver`）：`test_nav_cache::test_edit_and_unload_invalidate` 直接从 `Mc.world._columns` 删列、不走 `_drop_column`，版本号不变——这条核对必须保留逐格轮询。⑰ 同一台机器上量性能要先看负载：别的进程占满核的那一分钟里，开屏用例从 6.2 ms 变成 8.4 ms；交错地「优化 / 基线 / 优化 / 基线」各跑一遍才分得清回退与噪声。 |
| **既有用例随行为更新** | `test_nav_3d_hazard` 的两条 2D 用例钉的是修掉的行为：`test_2d_compat_when_disabled` 原先断言「2D 直线照旧穿过危险格柱」，改为「路径上没有危险格柱、且绕行后到达目标格柱」；`test_fallback_to_2d_when_3d_fails` 的目标格本身就是火，原先断言 2D 回落路径的末点就是那一格，改为「不站进危险格、停在它外侧两格以内」。`test_play_scene`：进场景不再自动进世界，`before_each` 显式调 `_enter`，新增 `test_play_scene_title_first`（启动即主菜单、点 Play 进世界、主菜单关闭）。`test_menu_click_regression::test_05` 随之断言启动停在主菜单（栈 1、无玩家），从菜单新建世界后玩家就绪。`test_w7_npcs_village` 的交易用例从「右键直接成交」改为「右键开交易屏（栈顶 `trade`）→ 屏内选报价成交，次数与经验的记账不变」。并行全量暴露的四处（都不改断言的期望值）：`test_bridge_selfcheck`（本任务新增）的卸载例程改为没装过就不动世界流式器，并加 `test_fake_swap_restores_world_streamer`；`test_play_scene_title_first`（本任务新增）开头显式切到 `java_desktop`、结尾恢复原皮肤（同桶的 `test_pause_settings` 把皮肤留在 `mc_bare`）；`test_structure_engine::test_template_lookup_and_compile` 比对时两边各去掉引擎回写的 `compiled` 键；`test_ai_tuning::test_05` 给两只僵尸显式置 `baby = false`。测试调度器 `godot-headless.test.js` 的 `SHARED_USER_DIR` 补 `test_raid_live` / `test_redstone_live` / `test_spawning_passive`（三者都会删或用共享的存档槽，此前与其他 worker 并行）。 |
| **留待** | ① 副手槽是只读图标（不能拖放交换）；状态效果徽章只画图标、等级与剩余时长的暗色遮罩，没有原版效果将结束时的闪烁，触屏皮肤不列名字与剩余时间。② 聊天历史只在进程内（不进存档），没有自动补全。③ 村民交易屏只列报价与成交，等级取实体数据，屏内没有等级进度；开门只开 `oak_door` 这一种 `hitbox == "door"` 的方块（活板门、栅栏门不开），实体不会随手关门；2D 寻路的危险邻格只看四邻（斜角不算）。④ Web 导入只认 `.zip`，整份文件经 base64 过 JS 桥（内存约翻倍），没有分块。⑤ JS 生成桥在 `overworld` 剖面下不再参与生成（只剩网格），群系 / 结构没有搬进 JS。⑥ 性能上没有到 100 倍的部分是实测下限，不是待办：16 个效果的每刻刷新余下的是每秒一次的标签文字更新（约 84 倍）；开屏与换皮的成本在引擎侧的场景实例化；3D 寻路的新查询仍是一次完整 A*；结果缓存只对重复的同一查询有效，实体挪到另一格之后起点变了就是新查询。 |
| **验证** | `npm test`（全量，性能优化后的最终树，第 8 轮）：3514 例中 3513 通过、0 失败、1 项既有跳过（T7 性能门禁默认跳过），其中 GUT 165 套件 / 1393 用例 0 失败（HUD 任务前的 160 / 1338，+5 套件 +55 例；性能优化新增 4 例：创造目录按 id 排序、寻路结果缓存的副本与失效、Boss 条跟随血量、效果刷新只改变化的徽章），日志里 `[GUT WARNING]` 与 `SCRIPT ERROR` 都是 0 行；`npm run test:fast` 88/88（含 bridge-parity 5/5：`chunk_mesher.gd` 与 `gen/*.gd` 未改，fixture 没有重生成；`prune:textures` dry-run 删除 0）；`npm run lint:gd` 0；`node --test test/conventions.test.js` 24/24；`--import` 后 `valid=false` 为 0，被跟踪的 `.import` 零改动（新增 11 份界面贴图与 39 份状态效果图标的 `.import` 按同目录惯例置 `detect_3d/compress_to=0`）。性能对比（同一天、同一台机器、负载安静）：改动前与改动后的代码各跑一次基准，逐文件核对哈希后换入，78 项里 7 项过 100 倍、15 项过 10 倍、33 项过 2 倍，无回退（逐项数字见「性能」行）。定向回归单独复跑全过：HUD / 播放场景 / 寻路 / 桥 / 存档 / 标题屏及其同桶邻居 51 套件；状态效果改画图标后受影响的五套件（`test_hud_status_bars` 11 / 11、`test_hud_touch_skin` 6 / 6、`test_hud_touch_screens` 8 / 8、`test_pad_touch_hud_e2e` 7 / 7、`test_vanilla_hud` 6 / 6）；性能优化后受影响的十三套件（HUD 状态条 13 / 13、3D 寻路 14 / 14、树冠与危险 15 / 15、寻路缓存 7 / 7、交易与创造目录 5 / 5、触屏端到端 7 / 7、触屏屏幕 8 / 8、两套皮肤 6 / 6、vanilla HUD 6 / 6、目标移动 10 / 10、overworld 端到端 4 / 4、AI 战斗回归 5 / 5、AI 调参 5 / 5）。全量共跑八轮，如实记录：第 1 轮 GUT 阶段失败——worker 2 整体超时（`test_bridge_selfcheck` 把世界流式器写成 null，见「坑」⑥）与 worker 0 的 `test_play_scene_title_first`（皮肤状态）；第 2 轮 165 套件首次全部跑完，3 个用例失败——`test_structure_engine::test_template_lookup_and_compile` 是确定性的顺序依赖（已修），`test_day_one_loop::test_08_food_eat` 与 `test_audio_world::test_attack_hit_sounds` 是负载敏感用例（单独复跑通过，未改动）；第 3 轮 3 个失败——`test_play_scene_smoke_six` 的存档槽竞争（已修隔离）、`test_ai_tuning::test_05` 的幼体僵尸（已按先例处理）、`test_attack_hit_sounds`（负载敏感）；第 4 轮 1 个失败 = `test_ai_tuning::test_05`（幼体僵尸，第二次）；第 5 轮（当时的最终树，文件零改动）0 失败；第 6 轮（状态效果改为按 id 画图标后的最终树，含图标改动后的 `--import`）0 失败，此前负载敏感的 `test_attack_hit_sounds` 与 `test_08_food_eat` 在并行全量里直接通过；第 7 轮（性能优化第一批之后）1 个失败 = `test_held_item::test_swing`（负载敏感，单独复跑 5 / 5，未改动）；第 8 轮（性能优化最终树）0 失败。`import-vanilla --verify` 只报既有的 `raw/textures/entity/chest` 数量漂移（上一节的「留待」），`raw/textures/mob_effect` 的数量与 sha1 一致。 |

## 2026-12-16 · 模块架构提升（常驻组件的契约 / 开门器独立 / 寻路两侧的接口 / HUD 零帧回调无例外 / 列扫描独立成模块）

| 项 | 内容 |
|---|---|
| **范围与公开面** | 对象是同日两件事（HUD 完备化 / 寻路修复 / Web 端收口、热路径性能优化）改过的模块。公开面零变化：`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56，不新增公开事件、钩子与 `rule` 键；引擎多三个内部脚本（`hud_resident.gd`、`door_opener.gd`、`nav_scan.gd`），`HUD_PROCESS_ALLOW` 例外名单清空。模块说明见 [engine-modules](../mc-base/engine-modules.md) 同日「模块架构提升」一节。 |
| **先清点再动手** | 按「模块 = 接口 + 实现」的口径清点这批模块：行数 / 函数数 / 变量声明数、超过 35 行的函数、`对象._成员` 的伸手次数。五条发现按价值排序（第一轮；第二轮补做时又清点出两条，记在 ⑥⑦）：① 七个常驻组件各写一遍同一套接线（`bind` / `_ready` 各 7 处，`_layer` 3 份，另有 6 处内联构造图层）；② 开门逻辑嵌在 2075 行的 `McEntity` 里（1 个静态量 + 12 个字段 + 7 个函数）；③ `nav_grid` 构造 `nav_3d` 的 `_Ctx`、调 `_prep_ctx` / `_state_bits`、读 `_F_LETHAL` / `_F_SUPPORT`，两侧之间没有命名的接口；④ HUD「零帧回调」有且只有一例例外（`hud_screen._process` 轮询长按）；⑤ 守这条规则的 GUT 用例写死 7 个旧 id。⑥ `nav_grid.gd`（981 行、55 个函数）装着列绑定与随内容失效的缓存、纯列扫描算法、每个实体的网格、路径跟随四件事，`mc_world.gd` 为调四个绑定与作废函数直接预加载它。⑦ 九个早于基类的常驻组件仍是旧写法：`mouse_filter`、视口重排的订阅、`_player`、`bind()` 骨架各 9 份，`hud_layout` 的预加载 7 份，同一目录下两代写法并存。 |
| **常驻组件：契约进基类** | 新增 `hud_resident.gd`，`McHUD._resident_ids` 的十六个常驻组件全部继承它（第一轮七个新组件；第二轮把九个早于基类的组件迁上去）。接口是四个钩子 `_build` / `_wire` / `_layout` / `_refresh`，加三样每家都要的东西（`touch_layout`、`_canvas()`、图层工厂 `_layer` / `_tint`）；实现是 `_ready` 的「建 → 摆 → 刷」、`bind` 的「存玩家 → 订阅 → 刷新」、`mouse_filter` 与视口重排的接线。基类声明过的常量子类不能再声明同名的一份，`hud_layout` 的预加载因此只在基类留一份。各家的差异只落在该落的地方：Boss 条覆盖 `_wire` 成不订阅（按血量快照比较）、反馈层覆盖 `_wire` 订阅 `respawned`、攻击冷却条把 `_refresh` 定义成 `_on_tick(0)`。没有为「条」再抽一层基类：攻击冷却条、Boss 条、经验条的图层相同，但标题、袭击变体、比例来源各不相同，硬抽出来只会得到一层薄壳。第二轮迁九个旧组件时各家原有的接法一处没变，只是写进了 `_wire`：经验条、生命、饥饿、氧气只听 `stats_changed`；物品名把两路信号接到自己的 `_check`；准星与调试信息什么都不订阅（用缺省接线会让它们白接两路信号）；手持物走缺省接线，再按设置决定是否把手挂到相机下。基类的 `_ready` 先于子类自己的初始化跑，场景里已有的子节点靠 `@onready` 取，进 `_build` 时已经就绪，九个里有五个依赖这一点。顺手修掉一处：经验条的进度宽度原先只在数据变化时重算，窗口缩放后要等下一次经验变化才跟上。新增一条结构用例守住「常驻组件全部继承基类」——往 `_resident_ids` 里加组件却沿用旧写法会直接失败。 |
| **开门器：从实体里拿出来，且只在用得上时存在** | `door_opener.gd` 的接口是 `setup() -> bool` 与 `tick()`。`setup()` 查 `door_opener_entities`，命中才置 `data.can_open_doors`、订阅区块就绪并返回真；实体据此决定留不留这个对象——不在名单上的实体没有开门器，每刻只付一次空值判断（实测 0.16 → 0.12 µs）。没有在实体上留一个转发用的 `_open_doors_ahead()`：转发方法只是把私有字段换个名字暴露给用例；用例与基准工具改经 `_door_opener.tick()` 驱动，并多断言一条「不在名单上的实体 `_door_opener == null`」。搬的时候顺手修掉缓存里的一处越界（见「坑」①）。 |
| **寻路两侧：给被调面起名字** | `nav_3d` 新增 `hazard_ctx(hz)`、`state_lethal(st, ctx)`、`state_supports(st, ctx)`，`_find_packed` 改名 `find_path_packed`；`nav_grid` 只调这些不带下划线的名字与 `pack_opts` / `bind_world` / `note_world_change`，对 `nav_3d` 私有成员的访问 5 个名字 → 0。`find_path(from, to, opts)` 留作测试与工具用的字典形态，两条入口是同一件事。 |
| **寻路：列扫描独立成模块** | `nav_grid.gd`（981 行、55 个函数）拆成两个脚本。`nav_scan.gd` 拿走列扫描连同它独占的全部状态：世界的列绑定（`bind_world` / `columns_for_world` / `column_loaded`）、方块状态按危险规则归类、48×48 窗口的扫描（`scan(hh, aquatic, org_chunk, base_y)`，结果按 [原点区块, 底 y, 头高, 水生] 连同列加载快照进程内共享）、孤岛剔除与权重，以及所有随世界内容失效的缓存和危险规则的代数（`sync_hazard()` 返回代数）；世界侧的作废口 `invalidate_cell` / `invalidate_column` / `invalidate_all` 与编辑戳 `edit_stamp` / `bump_edit_stamp` 一并归它。`nav_grid.gd`（374 行、24 个函数）只剩每个实体的寻路代理：实例登记与共享监听、复用核对（原点、底 y、脏标记、列加载状态）、A* 表与可走集、`nav_to` 与路点跟随，网格向 `nav_scan` 要。调用方各认各的入口：`mc_world.gd`、`door_opener.gd`、`environment_damage.gd` 改找 `nav_scan`，`mc_entity` 建的仍是 `nav_grid`。两处有意的取舍：① 危险规则一换，原先由扫描侧把所有实例标脏（扫描反向伸手进实例登记表），现在 `nav_scan` 只让代数前进，代理每次刷新先比代数、发现变了就重建——依赖只从代理指向扫描；② 搬动的 44 个函数与拆分前逐字一致（只差改名 `_is_col_loaded` → `column_loaded`、`_hz_sync` → `sync_hazard`），不改算法、不夹带优化，便于用对照证明行为没变。搬的时候删掉三个无人调用的私有函数（实例上的 `_on_block_edited`、`_cell_of`、`_hm_head_clear`）。没有在 `nav_grid` 上留转发用的同名静态函数：转发只是把调用点换个名字留在原处，边界等于没立。 |
| **HUD 零帧回调：去掉唯一的例外** | `hud_screen` 的触屏长按原先每帧轮询 `Mc.clock.tick_count`，而条件只在刻边界变化。现在按下时订阅 `Mc.clock.tick`，到刻即触发（比原先早不到一帧），触发、松开或关屏后的下一刻自行退订，空闲时没有任何轮询。`module-structure.test.js` 的 `HUD_PROCESS_ALLOW` 清空——该测试自带「例外名单不得陈旧」的断言，例外一旦消失名单必须跟着删。GUT 侧的 `test_no_process_methods` 从写死 7 个 id 改为枚举 `internal/hud/hud_*.gd`（32 个）。 |
| **评估过、没有做的** | ① `mc_hud.gd` 的 toast 与聊天日志层是两套并行的临时层管理，抽成一个模块要动 `toast()` 在用例里的接法（`test_container` 读 `Mc.hud._toasts`），收益小于改动面。② 用例大量读私有成员（`_ratio`、`_nav._path`、`_ground_cache`）是既有状况：这批模块没有公开面可测，只在与本次改动直接相关处改经新接口驱动（开门器），并把调用点改到新的归属上（`nav_scan`），没有顺手重写别的用例。③ `_scan_fast`（121 行）仍是这批模块里最长的函数：高度图快路径与逐格路径共用十来个局部量，再往下拆要把这些局部量打包传参，读起来更费劲——没有拆。④ 已有网格的快速路径上多出两次跨脚本的静态调用（取危险代数、取列字典），每次寻路约多 0.1–0.3 µs（约 2%）；把两个检查揉成一个函数能省回一半，但接口会变得说不清楚，按原样保留。第一轮留作单独的事的两件——拆 `nav_grid.gd`、迁九个旧常驻组件——第二轮做了，见上面两行。 |
| **性能没有回退** | 架构改动后重跑基准，与性能优化最终一轮对照：寻路结果缓存命中 2.14 → 2.15 µs，已有网格的实体重寻路 9.03 → 9.29 µs，Boss 条 204 / 268 / 548 → 198 / 270 / 549 ns，16 个效果的每刻刷新 3.64 → 3.62 µs（毛），四组件合计 5.64 → 5.51 µs（毛），开屏 6.07 → 6.28 ms（噪声范围内）。开门器多一次经对象的调用：带标志实体 0.82 → 0.99 µs（仍是基线 4.3 µs 的 4.3 倍）。第二轮（列扫描拆分后）再量，旧新交错各 3 轮、还原前后核对哈希：冷扫描 `diag_scan_a_scan` 旧 2.34 / 新 2.33 ms，`nav_natural_2d_cold` 旧 4.03 / 新 4.07 ms，`nav_natural_cold` 旧 4.02 / 新 4.02 ms，3D 寻路结果缓存命中 2.15 → 2.11 µs，开门器三例 0.99 / 1.00 / 0.98 µs 对 1.00 / 1.00 / 1.02 µs。有一处如实记下：已有网格的快速路径上多了两次跨脚本的静态调用，`nav_flat_warm` 四对交错对照里新的一侧高 0.1–0.2 µs（中位数约 9.3 → 9.5 µs，约 2%），`nav_flat_2d_warm` 高 0.1–0.35 µs；其余热路径持平。 |
| **过程里踩到的坑** | ① 开门器的缓存有一处越界是搬之前就在的（性能优化第一批写进去的，此前两轮全量都没撞上）：缓存记着「路径前两个路点格」，路径从 1 个节点长到 2 个以上而站位格、朝向、编辑戳都没变时，旧代码先把缓存判失效、却仍然按下标去读旧数组，`_ahead[1]` 越界；本轮全量里 `test_spawning_cap::test_burn` 的一只僵尸撞上，GUT 把脚本错误记成用例失败。修法是数量不符就只判失效、不再读；补一条确定性复现的用例（先寻一个节点外的目标、再寻三个节点外的目标），旧代码上复现同一条越界报错，修后通过。② 让开门器只在名单内实体上存在之后，基准工具里 `door_opener_no_flag` 原先拿的是牛的开门器，会得到空对象——该用例改为直接量「非开门实体每刻付的那次判断」。③ 基类的 `_ready` 顺序是「建 → 摆 → 刷」，与各组件原先的顺序略有出入（效果徽章原先只有「建 → 刷」）；逐个核对过空闲时的终态一致后才合并。④ 往实体里插新调用时位置就是语义：开门器的 `tick()` 必须留在 `_integrate()` 之前（先开门再走），第一次改差点放到了 `_apply_look_at` 之后。⑤ 基准工具在运行时探 `_weights` 的参数个数再决定传几个；函数搬成跨脚本的静态调用后签名固定，8 参数的分支过不了解析器。gdlint 不查参数个数，GUT 也不加载 `tools/` 下的脚本，静态门禁和定向批都没拦住：场景脚本没挂上，Godot 空转到 900 秒被杀。`tools/` 下的脚本只能靠真的跑一遍，或用带 autoload 的场景探针加载来发现（`-s` 直跑没有 autoload `Mc`，报出来的全是假错）。⑥ 交错对照的「旧」侧必须整套换回去：只换旧 `nav_grid.gd` 而留下新的 `mc_world.gd` 时，世界绑定的是 `nav_scan`，旧寻路代理拿不到列字典，冷扫描走了逐格回落的慢路径（156 ms 对 3.8 ms），直接调 `_scan_fast` 又因未绑定立即返回——那一轮的旧侧数据整个作废，连同 `mc_world.gd` 一起换才得到有效的对照。⑦ 毫秒级的冷扫描用例在这台机器上每次之间的抖动有 ±15–30%，一次运行开跑时负载 31% 就让对比表出现一排 0.9x；判定有没有回退要看同一段代码的重复测量和旧新交错，不看单次。⑧ `test_pause_settings` 把皮肤选成 `mc_bare` 后，这份配置留在沙盒的 `user://mc/settings.cfg` 里（它的清理只删子目录）；下一个进程启动时 `_Settings.skin()` 非空，`McHUD._auto_select_skin()` 直接返回，皮肤停在 `mc_bare`。上一轮全量里两个套件同在 worker 0，只是菜单点击排在暂停设置之前（按 junit 的记录顺序），才没有撞上——分桶按负载均衡，先后并不保证；按「暂停设置 → 菜单点击」的顺序单独跑就确定性失败。清理补删这份配置，不是加固抖动。 |
| **验证** | `npm test`（全量，第二轮架构提升后的最终树，第 11 轮）：3514 例中 3513 通过、0 失败、1 项既有跳过（T7 性能门禁默认跳过），其中 GUT 165 套件 / 1397 用例 0 失败（第 10 轮 1394，+3 = 常驻组件全部继承基类 1 例、寻路缓存 2 例），日志里 `[GUT WARNING]`、`Ignoring script`、`SCRIPT ERROR`、`Parse Error` 都是 0 行；`npm run test:fast` 88/88（含 `module-structure` 与 T3：数值登记 `48` / `8` 随列扫描从 `nav_grid.gd` 挪到 `nav_scan.gd`，没有陈旧登记）；`npm run lint:gd` 0；`node --test test/conventions.test.js` 24/24；`--import` 后 `valid=false` 为 0，被跟踪的 `.import` 零改动。定向回归分两批单独复跑全过：HUD 批 19 套件（HUD 组件 8 / 8、HUD 布局 3 / 3、HUD 状态条 13 / 13、手持物 5 / 5、vanilla HUD 6 / 6、两套皮肤 6 / 6、触屏屏幕 8 / 8、触屏输入 12 / 12、触屏端到端 7 / 7、播放场景 3 / 3、暂停设置 7 / 7、菜单点击回归 5 / 5、溺水 5 / 5、标题屏 6 / 6、关屏 6 / 6、预览 3 / 3、聊天历史 7 / 7、交易与创造目录 5 / 5、工作站端到端 9 / 9）；寻路与 AI 批 22 套件（寻路缓存 9 / 9、3D 寻路 14 / 14、树冠危险与开门 16 / 16、目标移动 10 / 10、目标选择 11 / 11、AI 战斗回归 5 / 5、AI 调参 5 / 5、NPC 与村庄 8 / 8、生成上限 5 / 5、环境伤害 11 / 11、战斗目标 9 / 9、选目标 4 / 4、共享目标 6 / 6、陆地生物 10 / 10、水生被动 11 / 11、敌对家族 9 / 9、其他敌对 11 / 11、袭击 4 / 4、Boss 战 10 / 10、死亡重生 6 / 6、被动生成 10 / 10、生成环 5 / 5）。如实记录：HUD 批第一遍 `test_menu_click_regression` 4 / 5，是「坑」⑧ 的套件间串扰（与本轮代码无关），修掉清理后按同样顺序复跑 5 / 5。性能：旧新交错对照见「性能没有回退」行。第一轮的全量记录：第 9 轮 1 个失败——`test_spawning_cap::test_burn` 撞上开门缓存的越界（见「坑」①，已修并补用例），同轮 `test_attack_hit_sounds` 是既有的负载敏感用例（单独复跑通过，未改动）；第 10 轮（第一轮最终树）0 失败，GUT 165 套件 / 1394 用例，定向回归三批共 27 套件全过。 |

## 2026-12-17 · 整体性物件·树覆盖默认地图全部生成树种

| 项 | 内容 |
|---|---|
| **需求** | PO：默认地图里的树砍一格要整棵倒；「假树」= 砍了不会整棵倒的树；独立渲染 / 独立物件只是手段不是目标；所有树种都要生效（2026-12-17 口述）。 |
| **病因** | R3-05（2026-12-10）做整棵倒时游戏里只有 `trees_oak.gd` 一种橡树；12-12 M4 加入多群系与 7 个树种（`trees_biomes.gd`），12-14 W9 默认地图切到 `overworld` 后 `trees_oak.gd` 被档位过滤不再运行。`tree_fell.gd` 只按 `trees_oak.tree_positions_for` 反推树位、只认 `oak_logs` 标签，默认地图所有树（含橡树）都认不出。修复前新套件实跑 12/12 失败，失败原因 = 砍一格后其余树干 / 树叶仍在、`block_group_broken` 0 次、掉落 1 格、无动画节点。 |
| **做法** | 只改原版包 `packs/vanilla/tree_fell.gd`：`group_for` 先按树种表（取自 `trees_biomes.gd` 的 `_SPECIES`，以后新增树种自动纳入）认出原木 id，对该格所在区块的 3×3 邻域逐个 `trees_biomes.tree_positions_for(seed, cx, cz)` + `tree_cells(t, nc)`，原木格表含被砍格即命中该树；成员逐格核对当前方块——**树干位只认该树种的树干、树叶位只认该树种的树叶**（生成器不查树间距，A 的树叶模板位可能压着邻树 B 的原木：树叶位上的原木属于邻树，不随 A 倒）。仍不建登记表、不写存档、不改引擎（公开成员零变化）；`trees_oak.gd` 平原路径原样保留在树种表之后。苍白橡树树干里的 `creaking_heart` 与树叶里的蜂巢不是树干 / 树叶，按「只移除树自身方块」留在原地，挖它们本身不触发整棵倒。 |
| **不变** | 掉落逐格照常（各走 `block_drops`）、整棵只扣一次耐久 / 疲劳 / 一次 `block_broken`、挖树叶不触发、爆炸炸树干整棵倒、按 seed 重算的读档装入列照常生效；倒下动画沿用 R3-05 盒体近似（表现层本次未改）。 |
| **验证** | 新增 `godot/tests/unit/test_tree_fell_species.gd`（12 用例）：7 个树种各砍一处树干（底 / 中 / 顶）整棵清空、掉落数 = 树干格数、`block_group_broken` 恰 1 次、`block_broken` 恰 1 次、出现 1 个动画节点；邻树树干与树叶完好；跨区块树两侧清空；事先挖空 / 替换成石头的成员格不动；`_put_column` 读档装入照常整棵倒；`group_for` 返回值不重不漏、挖树叶与非树干格返回空。既有 `test_tree_fell`（11 例）与 `test_block_group`（11 例）保持全绿。 |

## 2026-12-17 · 整体性物件·植物：树苗橡树 / 仙人掌 / 竹子按结构识别

| 项 | 内容 |
|---|---|
| **需求** | PO：按位置反推认不出来的植物也要砍一格整株倒，与树一致。范围 = 树苗长出的橡树（`m3_behaviors.gd` 的 `_grow_oak`，长在玩家种树苗的位置）、仙人掌、竹子（含 `trees_biomes.gd` 在丛林树旁侧生的竹子与玩家自己种出的竹子）。 |
| **做法** | 仍在 `packs/vanilla/tree_fell.gd`，按被砍格周围当前方块的结构识别，不建登记表、不改存档格式、不改引擎（公开成员零变化）。识别顺序：树种表（生成的 7 个树种，按 seed 重算）→ plains 档 `trees_oak.gd` 橡树（按 seed，先于模板，避免平原有角橡树被模板截胡）→ 树苗模板；仙人掌 / 竹子走列识别。 |
| **树苗橡树** | 模板取自 `_grow_oak` 的形状：树干高 h ∈ {4,5,6}，树叶三层（h-2 与 h-1 为 r2 去四角各 20 格、h 为 r1 共 8 格、顶 h+1 十字 4 格，共 52 格）。被砍格须落在一个候选窗口的树干列内：树干里当前仍有 ≥ 1 格橡木原木（爆炸同批打掉多格树干时这些格已是空气，照样按“原木 + 空气”计），模板树叶位当前仍是橡树叶 ≥ 8 格。多个候选同时成立按「树叶多 → 现存原木多 → 更高」择优（h=4 窗口与 h=5/6 的树冠层完全重合，只靠树叶数会平手）。成员 = 该窗口当前仍是橡木原木的树干格 + 当前仍是橡树叶的模板树叶格；被换成其它方块的格不在内。玩家搭的 4–6 格原木柱（无叶或零星几片叶）不匹配，不整株倒。 |
| **仙人掌 / 竹子** | 整株 = 被砍格所在竖直方向上连续同种方块的整段（向上向下走，遇到别的方块停）。丛生竹、并排仙人掌天然是各自独立的一列；玩家种的竹子 / 仙人掌同样按列识别。被替换成其它方块的格把列断开：该格不动，隔断另一段是另一株。只有 1 格高的单株返回空，走普通单格破坏（无整株事件与动画）。 |
| **支撑脱落的边界** | 引擎支撑检查对上半截竹子 / 仙人掌判“无支撑”（方块 hitbox 不是全格），邻格被编辑时这些格会以 `cause = entity` 脱落（既有行为，本次未改）。植物列在 `cause == entity` 时不做整株扩张，保持既有逐格脱落：否则倒一棵丛林树会连带把旁边侧生竹柱各算一次整株事件；`player_break` 与 `explosion` 照常整株倒。 |
| **验证** | 新增 `godot/tests/unit/test_tree_fell_plants.gd`（9 用例）：树苗橡树 h=4/5/6 砍底 / 中 / 顶整株清空、掉落数 = 树干格数、整株事件 1 次、`block_broken` 1 次、1 个动画节点；树苗树被换成石头的树叶格不动且邻树完好；无叶 / 零星叶原木柱不整株倒；生成仙人掌整株倒；玩家种的竹子整株倒且相邻竹子列不受影响；丛林树侧生竹整株倒且树干不受影响；柱中被换成石头的格不动、隔断的另一段不随倒；`_put_column` 读档装入照常整株倒；爆炸波及树苗树与竹柱同样整株倒（cause = explosion）。修复前新套件 8/9 失败（失败原因 = 砍一格后其余部分仍在）。既有 `test_tree_fell`、`test_tree_fell_species`、`test_block_group` 保持全绿。 |

## 2026-12-17 · 整体性物件·树/植物倒下动画改为真实方块外观

| 项 | 内容 |
|---|---|
| **需求** | PO：倒下动画从纯色方块换成真实方块外观——每个成员格按它真实的方块贴图绘制（各树种树干侧面与顶面、树叶、仙人掌、竹子），与站立时同样的贴图与着色；其余表现不变（支点在树干底、背向玩家倒、时长读 `tree_fall_seconds`、末段渐隐后自毁、无碰撞、不影响玩法、世界结束或卸包清理节点）。 |
| **做法** | `packs/vanilla/tree_fall_visual.gd` 按成员格生成 `ArrayMesh`（每个外露面 4 顶点，相邻成员格之间的内部面剔除；顶点数 = 外露面数 × 4）。UV 取方块图集格：面槽 side / top / bottom、四角顺序、绕序与 UV 翻转照搬区块网格器（同表），竹子按十字面片双面双绕序（16 顶点 / 格）；顶点色沿用区块网格器约定（r = 方块光、g = 天光 1、b = 面明暗 1、a = 着色种类 / 8，树叶 2/8，8 位顶点色下即 63/255）。图集映射与 `tint_face` 读 `Mc.world.block_material` 上的包自设元数据，方块光取公开的 `Mc.world.get_block_light`（自身与六邻格取最大）。倾斜段网格面材质直接用 `Mc.world.block_material`（同图集、同着色表、同群系调色板 LUT）；取不到图集时回退旧的纯色 MultiMesh。 |
| **渐隐与公开面缺口** | 世界方块 shader 显式写死 `ALPHA = tex.a` 与 `ALPHA_SCISSOR_THRESHOLD`（alpha 裁剪、不混合），`GeometryInstance3D.transparency` 只设 shader 的默认 `ALPHA`（文档口径）而被覆盖、实测无效。未动引擎公开面：包内自持 `packs/vanilla/tree_fall.gdshader`（`chunk_material.gdshader` 的透明版：`discard` 镂空 + `ALPHA` 混合 + `fade`；`biome_org` 显式传被砍格所在区块与截面的原点做群系 LUT 键），材质参数从公开的 `Mc.world.block_material.get_shader_parameter` 拷贝（atlas / biome_lut / tint_colors / tint_count / sky_factor 等）。渐隐开始时把网格面材质切到它并 tween `fade` 0→1，时长仍 `max(tree_fall_seconds × 0.3, 0.05)`。如实记缺口：引擎以后若改 `chunk_material.gdshader` 的着色 / 光照公式，包内这份渐隐 shader 要跟着同步。 |
| **验证** | 新增 `godot/tests/unit/test_tree_fall_visual.gd`（5 用例）：树苗橡树整株倒的倾斜段材质 = 世界方块材质、顶点数 = 外露面数 × 4、UV 全部落在成员方块的真实图集格内（原木侧 / 顶 / 底与树叶都出现）、树叶顶点着色种类 = 2、原木不着色、天光与面明暗通道；竹子每格 16 顶点全在竹子十字贴图格；仙人掌两格上下相邻各露 5 面、顶 / 侧 / 底贴图都出现；末段切透明渐隐材质（参数与世界材质一致、`fade` 推进）并在 `tree_fall_seconds` + 余量内释放；`world_ended` 与卸包清理在播节点。既有 `test_tree_fell`、`test_tree_fell_species`、`test_tree_fell_plants`、`test_block_group` 保持全绿（五套件 48 例）。真窗口截图工具 `tools/tree_fall_shot.tscn`（独立进程、自己的窗口，不碰用户窗口）实拍：中段树苗橡树（原木树皮与年轮 + 镂空树叶）、竹柱、仙人掌柱均为真实贴图；渐隐段（fade ≈ 0.60）三者半透明渐隐。 |

## 2026-12-17 · 整株倒下路径性能优化（无窗口探针：基线对比与实测结论）

| 项 | 内容 |
|---|---|
| **需求与口径** | PO：在优化前基线上把整株倒下路径的性能提升 100 倍（每项耗时 ≤ 基线 1%），行为不变；范围 = `break_group` 钩子处理（`packs/vanilla/tree_fell.gd`）、成员格移除结算、倒下动画节点创建（`packs/vanilla/tree_fall_visual.gd`）。达不到的项如实报告实测倍数、瓶颈与证据，不放宽口径、不虚报。 |
| **探针** | `godot/tools/tree_fell_perf.gd/.tscn`（无窗口，参考 `perf_probe.gd`）：默认地图（`worldgen_profile = overworld`）、固定 seed，5 个固定场景：`oak_4`（小橡树，seed 1 区块 (-1,-4)，63 成员）、`jungle_11`（最大丛林树 h=11，seed 5 区块 (4,2)，66 成员）、`sapling_oak`（`_grow_oak` h=6，seed 1，57 成员）、`cactus`（沙漠仙人掌 3 高，seed 2 区块 (2,0)，3 格 2 成员）、`bamboo`（丛林树侧生竹 7 高，seed 5，6 成员）。三项指标：`recognize_us`（钩子调用单次耗时，批量 100 次 / 样本取中位，亚微秒分辨率）、`remove_us`（`edit(origin, air, player_break)` 起直到 `_pending_edits` 清空、全部成员格为空气，含掉落与动画节点创建，24 次中位）、`visual_us`（`new + setup + add_child`，24 次中位）。运行：`Godot --headless --path godot res://tools/tree_fell_perf.tscn -- --tag=<名>`，结果写 `godot/test-results/tree_fell_perf_<名>.json`（含每场景成员坐标与 SHA 签名）；本轮基线 `--tag=baseline`、优化后 `--tag=after`。 |
| **实测数字（中位，µs）** | `oak_4`：识别 95.43 → 47.92（1.99×），移除 5037.5 → 3343.0（1.51×），动画节点 1289.5 → 334.0（3.86×）。`jungle_11`：74.15 → 50.44（1.47×），5236.0 → 3757.5（1.39×），1414.5 → 372.0（3.80×）。`sapling_oak`：754.18 → 79.36（9.50×），5354.5 → 3240.0（1.65×），1241.5 → 325.0（3.82×）。`cactus`：3.86 → 3.39（1.14×），506.5 → 404.5（1.25×），115.5 → 54.5（2.12×）。`bamboo`：7.09 → 6.72（1.06×），935.5 → 804.5（1.16×），166.5 → 52.0（3.20×）。参考值：空钩子 `Callable.call` 0.19–0.21 µs。**15 项里 0 项达到 100 倍（1% 线）**，范围 1.06×–9.50×。签名对比：5 场景成员数、SHA 全同（`MEMBERS_IDENTICAL true`）。 |
| **做了的优化** | ① 识别（`tree_fell.gd`）：按区块构建并缓存「树干列 → 树记录（预去重 logs / leaves）」索引（种子变化或超 256 区块清空），平原 `trees_oak` 同样建索引（此前每调用重算 9 区块 RNG + `tree_cells`）；命中后只逐格 `get_block` 过滤当前方块；树苗模板改为「一次读被砍格上下 11 格、列候选按 现有原木数→高度→底面 排序、树叶模板按顶面缓存、满 52 格提前结束」且模板偏移量预生成；仙人掌/竹子快路径（先判 id，不经 `state.def()`，增量 Vector3i）。② 动画节点（`tree_fall_visual.gd`）：按方块 id 缓存模板（6 面 UV 四角 + 着色种类 + 十字面片几何，随图集/着色表换引用清空）；两遍法先数外露面再 `resize` 预分配 Packed 数组按下标写入；光照由每格 7 次 `get_block_light`（取格自身 + 六邻最大值）改为按可见面取该面外侧邻格的方块光（与区块网格器取光位置一致，未受光处观感不变，火把旁更贴近站立效果）；材质参数列表固定常量。③ 结算（引擎内部，不新增公开成员）：`_flush_edits` 里群组扩张与成员标记由 `Array.has` 的 O(n²) 改为 Dictionary 集合，`block_drops` / `xp_reward` 钩子每轮预取一次，`McBlockState.new()` 空状态复用；`_BreakSettlement.settle` 钩子有效时不再先分配默认掉落、RNG 仅在有掉落生成时初始化；`_twin_of` 无 `half` 属性早退；`block_updates.enqueue_neighbors` 用单值/数组替代每邻格一个内部字典；`mc_events.emit` 单订阅快路径（免快照复制）；`fluid_engine.on_edit` 邻居扫描内联空气跳过与边界判断；`mc_world.get_block_light` 内联节索引；vanilla 掉落表加 StringName 键副本（`_on_block_drops` / `_on_xp_reward` 不再每格 `String(def_id)`）；`_on_entity_spawned` 物品/经验球提前返回、`find_child` 移入北极熊分支、`_is_furnace` 单次 `def()`；`McEntity._ready` 仅 mob 建门开门器。 |
| **为什么达不到 100 倍（实测瓶颈证据）** | 单项微测（同机、`--headless`、debug 构建）：`Mc.world.get_block` 0.68 µs/次；`get_block_light` 优化后 0.54 µs/次（原 1.27）；空 `Callable.call` 0.19–0.21 µs。识别下界：生成树 63–66 个成员每格必须用公开 `get_block` 核对当前是否仍是该树原木/树叶（被替换的格要排除、行为不变），约 43–45 µs 已占优化后 48–50 µs 的九成；树苗树 11 + 52 = 63 次读取约 42 µs 下界（实测 79）；仙人掌 4 次读取约 2.7 µs + 分派（实测 3.39，目标 0.04 µs = 40 ns，连空钩子调用 0.2 µs 都超 5 倍）；竹子 8 次读取约 5.3 µs（实测 6.72，目标 0.07 µs）。动画节点下界：每节点必读 63 次 `get_block`（≈43 µs）+ 约 128–150 个可见面各 1 次 `get_block_light`（≈70–80 µs）+ 约 2000+ 个顶点/索引写入 GDScript 循环（≈150–200 µs），目标 12.9 µs 低于单是读方块。移除结算下界：每个成员格语义上都要走一次 `block_drops` 钩子（微测叶 3.7 / 原木 6.4 µs）、一次 `block_edited` 事件（3 个订阅者，微测 3.8 µs）、一次 `edit`（微测约 10 µs：`col.set_block` 1.4、`can_edit` 钩子 0.67、`get_block` 0.68、`_mark_dirty_and_queue` 1.1、`_nav_scan.invalidate_cell` 0.34 等）、邻居入队与流体检查，掉落每件生成一个 `mc:item` 实体（微测 53–62 µs/个，每棵树 4–15 件，约 400–900 µs）；仅 `block_drops` 钩子 ×63 就 250–400 µs，已超目标（≤ 50 µs）5 倍以上，且不掉落/不改事件语义就无法省掉。结论：三项均未达 100 倍；若要继续逼近需批量方块读取/批量结算的公开接口或引擎级批处理语义（会改「公开成员预算已满」的约束或行为口径），本次未做。 |
| **验证** | 五场景成员签名与基线全同；定向 GUT 14 套件 126 例 0 失败（`test_tree_fall_visual`、`test_tree_fell`、`test_tree_fell_species`、`test_tree_fell_plants`、`test_block_group`、`test_block_updates`、`test_event_subscriptions`、`test_fluid_engine`、`test_item_entity`、`test_place`、`test_entity_scenes`、`test_furnace`、`test_vanilla_m3_sandbox`、`test_day_one_loop`）；`npm run test:fast`、`npm run lint:gd`、`npm test` 全量零错误（见提交）。未改 `chunk_mesher.gd` 或 `packs/vanilla/gen/`。 |

## 2026-12-17 · 树林行走掉帧（掉落物实体热路径：休眠 / 空间网格 / 虚空清理）

| 项 | 内容 |
|---|---|
| **需求与口径** | PO 口述：Godot 版在树林里行走时帧率掉得特别快，最差约 70 帧，正常 110–120 帧；要求做性能优化（口述「提升一百倍」）。口径：不新增公开成员（`api_registry.json` 零改动，M 195 / N 28 / D 56）、不新增 rule 键；先复现并定位树林里的实际帧耗，再同场景对比；达不到的倍数如实记录。 |
| **复现与根因** | 给 `tools/perf_probe.gd` 加可选参数 `--pos=x,z`、`--dir=x,z`、`--terrain-walk`、`--face-walk`（不改默认行为），在 seed 1 已存在存档（`slot1`，158 列）里传送到树林段 (80,-72) 沿 +x 地面行走 20 s：`fps_effective` 95.8、帧 p50/p95/p99/max = 9.32 / 22.07 / 26.64 / 32.12 ms、>16.7 ms 占 20.7%、物理相每帧 mean 7.48 ms、实体 p50 353；同参数干净新世界（`--slot=-1`）119.4 fps、p50 7.86 ms、p95 14.01 ms、实体 p50 106。该存档的列文件与元数据里共 412 个 `mc:item` + 1 个 `mc:xp_orb`（337 个列文件实体含 1 只兔子，77 个 meta 实体含 1 个 `mc:xp_orb`）：其中 321 个 `mc:item` 已在虚空（y < -128，主要是在丛林木旁掉落的竹子，y 低至 -14490）；把实体剥掉后的同存档对照 117.1 fps、物理 mean 3.62 ms → 掉帧来自树林区块里加载的大量掉落物实体，而不是渲染或区块流式。 |
| **实测数字（端到端，窗口 1280×720 / vsync 120）** | 同一 `slot1` 快照、同一探针命令（20 s 走林）：`fps_effective` 95.8 → **118.2**（+23.4%），帧 p50 / p95 / p99 / max 9.32 / 22.07 / 26.64 / 32.12 → **7.44 / 16.18 / 18.06 / 29.41 ms**，>16.7 ms 帧 396（20.7%）→ **77（3.3%）**，物理相每帧 mean 7.48 → **3.49 ms**（p95 15.67 → 8.07），实体 p50 353 → **163**（其中掉落物 99：休眠 88 / 静止 6 / 活跃 5）。同命令干净新世界 119.4 fps（树林行走已贴近 120 Hz 上限）。 |
| **掉落物探针（无窗口微测，`tools/item_perf.gd/.tscn`）** | 测试夹具：6 个已生成列 + 地面碰撞 + 下方实体方块层（使「静止在方块上」路径生效），300 个 `mc:item` 等距 2 格（互不合并），固定玩家；`--deep` 对照组放在 y=-1000。基准（`--tag=baseline`）→ 优化后（`--tag=after`）：近地静止 `item_tick` **14.04 → 2.29 µs/个**（6.1×，单批 300 个 4.21 → 0.69 ms）、`item_physics` **8.25 → 0.25 µs/个**（33.3×，单批 2.47 → 0.07 ms）；虚空组 `item_tick` **12.65 → 0.035 µs/个**（366×，首 tick 清掉后后续跳过）、`item_physics` 0.62 → 0.035 µs/个（17.9×）。辅助微测（同机）：`_try_merge` 空间网格查询 1.67 µs/个；`Mc.world.fluid_level` 1.35 µs；`_item_support_ok` 1.46 µs。**口径核对：FPS 无法提升 100 倍**（已贴 120 Hz 垂直同步上限，干净世界天花板 119.4）；单项最高为虚空掉落物 tick 366×（首 tick 清理后不再参与），近地静止物理回调 33×，近地静止 tick 6×；固定引擎/渲染/流式成本仍在，未虚报。 |
| **做了的优化** | 只改引擎内部实现（`public/mc_entity.gd`、`public/mc_entities.gd`，均私有成员/字段，公开面零变化）：① 掉落物/经验球的每刻规则读取按 tick 缓存在静态 `_item_cfg`（含玩家位置快照，避免每个实体每刻 `Rule.value` 与 `_player()`）；② 合并查询不再用每实体每刻 `Mc.entities.overlap` 创建 `SphereShape3D` + `PhysicsShapeQueryParameters3D` 做物理查询，改为按 tick 惰性重建的 2D 整数键空间网格（`_item_grid`，仅 `item`，跳过虚空/休眠）查 3×3 邻格后按 3D 距离筛选；只在发现候选时才分配 `McStack`；③ 静止休眠：`is_on_floor()` 且水平 `_v` 接近 0 且下方方块有碰撞（`_item_support_ok` 读 `get_block` 不依赖碰撞体）时置 `_item_resting` 并 `set_physics_process(false)`，静止 tick 只做寿命/拾取延迟/邻近拾取，每 4 刻复核区块已加载、范围、支撑与脚下流体，支撑消失/流体/`launch`/`knockback`/`teleport` 时唤醒恢复物理帧；④ 远处冻结：对 `item`/`xp_orb` 套用既有 `rule("entity_tick_range")`（3D 距离），超出范围置 `_item_dormant`，关 `_process` 旋转与 `_physics_process`（像 mob 一样暂停寿命/拾取/合并），玩家靠近当刻唤醒；⑤ 虚空清理：`y < minY - 64`（即 y < -128，对齐原版 minBuildHeight-64 口径）的 `item`/`xp_orb` 在 tick 里 `despawn(false)`，并在 `McEntities._restore_entry` 读档/生成前直接跳过，现有存档里的 321 个虚空掉落物不再实例化；⑥ `test_item_entity.gd` 补 4 例：虚空清除与读档过滤、静止休眠/支撑移除唤醒、休眠中拾取与合并、远处冻结/暂停寿命/靠近唤醒。 |
| **为什么达不到 100 倍与未改的边界** | ① 帧率上限是 120 Hz（vsync=1），从 70/96 到 118 已接近干净新世界的 119.4；再降只能在显示/引擎侧调 vsync 或降低画面，不属于本次范围。② 近地静止掉落物每 tick 仍必须经 `McClock.tick` 信号回调一次（约 0.2 µs 回调底 + 年龄/拾取近距判断），单次调用无法压到基线 1%（140 ns）以下；在没有渲染/物理回调的情况下，`item_tick` 6×、`item_physics` 33× 是当前 GDScript 实体模型的实测上限附近。③ 未改渲染/网格/流式/刷怪逻辑；未改掉落物合并半径、拾取范围、寿命（6000 刻）等玩法数值；虚空清理只针对已经掉到世界底以下 64 格、玩家不可达的掉落物/经验球。④ 存档兼容：读档时过滤虚空实体，下次保存自然清掉；旧存档与现有 `slot1` 可继续加载。 |
| **验证** | `test_item_entity` 14 例通过（原 10 + 新 4）；`test_xp_orb`、`test_entity_scenes`、`test_entity_tick_range`、`test_save`、`test_combat`、`test_food_eat`、`test_day_one_loop` 定向回归全绿；`npm run lint:gd` 0；`npm run test:fast` 88/88（T3 已登记 `64.0`、`0xFFF`、`12` 三项结构常量）；`npm test` 全量 3514 例中 3513 通过、0 失败、1 项既有跳过（T7 性能门禁默认跳过）；新增探针 `tools/item_perf.gd/.tscn`（结果写 `godot/test-results/item_perf_<tag>_{near,deep}.json`）与 `tools/perf_probe.gd` 的 4 个可选参数；未改 `chunk_mesher.gd` 或 `packs/vanilla/gen/`。 |

## 2026-12-17 · 树干发黑：环境光遮蔽（AO）把遮挡格数了两遍

| 项 | 内容 |
|---|---|
| **需求** | PO：Godot 版里树干渲染成纯黑（截图：树冠下一根通体发黑的高树干），要求查明原因并修复。 |
| **复现与根因** | 把 PO 当时的存档（`slot2`，seed 12345）复制成临时 `slot7` 起世界（不碰真实存档），用临时探针逐面读已提交网格的顶点色：607 个原木面共 2428 个顶点，COLOR.b（AO）的分布是 1.0 × 754、0.6 × 108、0.2 × 1459（60%）、0 × 107（4.4%）。根因在 `internal/chunk_mesher.gd`：AO 写的是 `1 − 0.2 × s`，而 s 把角点的三邻固体数乘了 2——W0-06 参考网格器的 `_ao_solids` 沿两条切向轴各循环一遍，每个遮挡格数了两次；优化版网格器为与参考实现逐顶点相等而沿用了这个口径，`VERTEX_CONTRACT.md` 也照实写成「s = 2 × 三邻固体数，最暗 = −0.2」。四档实际是 1 / 0.6 / 0.2 / −0.2，而不是 1 / 0.8 / 0.6 / 0.4。落到画面上：片元光 = max(方块光, 天光 × sky_factor) × AO；树冠下天光多为 12–13/15，AO 0.2 时片元光约 0.17，云杉树皮 (122,90,52) / (59,39,19) 乘出来是 (21,16,9) / (10,7,3)，肉眼即黑；三个遮挡格时 AO = −0.2，被 Godot 的 8 位顶点色钳成 0，纯黑。站在地面的树干侧面贴地顶点固定有两个遮挡格（脚下的地面 + 对角），树冠下更多，所以整根发黑；砍掉旁边的树后露出的邻树通体可见，就是截图里的样子。 |
| **做法** | ① `chunk_mesher.gd` emit 的 solid / decor 两处 `1.0 - AO_STEP * float(s * 2)` → `float(s)`，AO 四档变回 1 / 0.8 / 0.6 / 0.4；② `tests/unit/helpers/reference_mesher.gd` 与 `tools/bench_meshing.gd` 的 `_ao_solids` 改为两条边邻 + 对角各计一次（AO 计数在这三处各有一份，必须同改）；③ `VERTEX_CONTRACT.md` 的 COLOR.b 行与变更记录改成新口径；④ 按 AGENTS.md 重生成 bridge fixture（`chunk_mesher.gd` 改任何字节都要重生成），两次重生成 SHA256 一致。未新增公开成员与 rule 键，`build()` 签名、顶点属性布局与桥协议不变。这是全局口径变化：所有内角与贴地的底边比以前亮一档。 |
| **验证** | 先红后绿：`test_chunk_mesher_contract.gd` 新增 `test_ao_one_step_per_occluder`（AO 恰好四档 1 / 0.8 / 0.6 / 0.4，无 0.2、无 −0.2）与 `test_trunk_on_ground_keeps_light`（满天光下贴地树干侧面顶点光 = 0.6），修复前报 `[0.2] expected to equal [0.6]`；既有 COLOR.b 范围断言改为 [0.4, 1]、边棱 AO 用例期望改 0.6 / 0.8（`test_nonfull_geometry.gd` 同步范围）。实测（同一 `slot7` 存档、同一玩家位置，探针用完已删）：AO 分布 0 × 107 / 0.2 × 1459 / 0.6 × 108 / 1.0 × 754 → 0.4 × 107 / 0.6 × 1459 / 0.8 × 108 / 1.0 × 754；近处（< 14 格）44 个云杉原木面的最小顶点光 0 → 0.28，含全黑顶点的面 5 → 0；无存档世界近处（< 12 格）顶点最小光 0.000 → 0.293。真窗口截图同机位前后对比：树冠下与右侧的云杉树干由黑变棕。`npm run test:fast` 88/88、`npm run lint:gd` 0 错，GUT 定向 7 套件（`test_chunk_mesher_contract`、`test_nonfull_geometry`、`test_biome_tint_mesher`、`test_mesh_gen_bridge`、`test_streaming`、`test_light_engine`、`test_block_light`）通过。`npm test` 全量首跑：GUT 1435 例中 1 例失败（见旁支 ①），其余全过；复跑时与另一项任务的 GUT 并发，按「两个 Godot 实例不同时跑 GUT」中止。机器空闲后在 HEAD `23679246`（本提交之上叠了另一项任务的提交、工作树干净）补跑：`npm test` 全量通过，退出码 0、无失败项，GUT 1436 例 0 失败，首跑失败的那例这次通过。 |
| **旁支（均未修，建议单独开票）** | ① `npm test` 全量首跑的 1 例失败是 `test_w2_land_mobs.gd::test_panda_gene_and_retaliation`（`gene ∈ 六性格（实测 brown）`）。与本次改动无关，两个文件都没动：`packs/vanilla/mob_variants.gd::_apply_panda` 用 `hash([def.id, 实例 id, tick])` 做种子掷骰，1/16 概率给出 `brown` 基因，而该用例的断言不接受 `brown`；单独跑这个套件 3 次全过，之后的全量补跑里也通过——既有的时序敏感用例。② 远处已提交网格的烘焙光照与当前光照不一致：无存档世界里有 27–34 个原木 / 木板面在 72–118 格外烘焙天光 = 0、当前光照也是 0（画面上是黑块），存档世界有 17 个原木面的烘焙天光与当前天光不一致。与 AO 无关，未定位是光照半径小于网格半径还是网格没随光照刷新。③ 起世界后直接 `get_tree().quit()` 的进程在收尾阶段以 0xC0000005 退出（探针的全部工作已完成、日志零错误）；10 行最小场景（起世界 → 等 60 帧 → quit）同样复现，与探针代码无关；GUT 各 worker 的退出码正常。AO 是纯算术改动，不可能引发原生访问冲突，但调查期间 HEAD 前进到 `8af20284`，未回退对照，原因未定位。④ PO 从编辑器启动的游戏日志里反复出现 `hud_screen.gd::_on_touch_gui: Method expected 3 argument(s), but called with 2`：`internal/hud/hud_screen.gd:221-225` 把 `_on_touch_gui.bind(view)` 同时接到 `gui_input`（只带 event）和 `item_stack_gui_input`，前者永远缺 `stack_view`。文件未动，既有缺陷。 |

## 2026-12-17 · 偶发掉帧（结构规划预取 / 满池网格回退）与远距离重生窒息

| 项 | 内容 |
|---|---|
| **需求与口径** | PO：上一轮掉落物优化后仍偶发掉到 80 帧；远距离死亡后点重生回出生点会继续死亡（截图 `slot2`，死亡坐标 `8.14 / 56.19 / 8.50`，HUD 显示 FPS 102、frame p95 24.7 ms、max job 12.3 ms）。公开成员零变化（`api_registry.json` 零改动，M 195 / N 28 / D 56），不改玩法数值、存档格式与 `chunk_mesher.gd`。 |
| **重生根因与修复** | `request_respawn` 只做 `teleport` 到出生点；远距离死亡时出生点区块已卸载，玩家在区块加载完成前从 y=67 下坠到 y=64.5 并卡进方块、持续窒息。修在 `mc_player.gd`：目标出生区块未加载时置 `_respawn_hold`，物理帧冻结玩家速度 / 输入 / 环境 tick，`await Mc.world.ready_at(target)` 就绪后解除；`_respawn_wait_id` 防止连续重生时旧 await 误解冻。`test_death_respawn.gd` 新增 `test_respawn_waits_for_spawn_chunk_and_stays_safe`（远传送 → 卸载出生区块 → 死亡 → 重生 → 等待解除冻结 → 断言存活、满血、未跌入地形）。 |
| **结构生成根因与优化** | 规划器 `pillager_outpost` 单次热路径约 19.8 ms（逐格旋转模板 + 实心格集合），首次应用 JSON 模板 `StructureEngine.run` 约 6.6 ms，造成偶发超预算 job（截图 max job 12.3 ms）。做法：`StructureEngine.prewarm` 在 `McWorld._begin` 预编译全部模板；`_Planner.prewarm` 预编译模板实心局部坐标与各旋转偏移缓存；规划器碰撞检查改为只遍历实际实心格并用缓存偏移；新增纯采样器 `overworld_sampler.gd`（独立噪声包 + 高度/群系缓存，供工作线程使用）；`structures_overworld.gd` 新增工作线程 `prefetch`，在 `_gen_run` 任务开始时为当前区块预计算 `stamps`，`stamps` 等待并复用结果（无玩家时跳过，测试夹具仍走同步确定性路径）；请求的高度/群系 callable 改绑定静态函数 + 采样器参数，保证被静态规划缓存持有期间采样器对象存活；`_write_air` 跳过已经是空气的重复 edit；`McWorld._end` / `_rollback` / `_exit_tree` 调用生成器的 `cancel_prefetch` 等待未完成任务，消除 WorkerThreadPool 悬挂导致进程退出访问冲突。实测 `StructureEngine.run` 约 6.6 → 0.98 ms，outpost 规划约 19.8 → 5.2 ms（同步）；加入预取后探针在 outpost 区块 `stamps` 等待约 15 µs，规划移出主线程。 |
| **网格 job 根因与优化** | `streamer._mesh_job` 在 16 个异步任务满时回退主线程同步 `Mesher.build`，且 READY 列的重新网格化始终同步；单次构建 6–8 ms（截图 max job 12.3 ms 的来源之一）。做法：池满时不再同步构建，返回 `_mesh_job.bind(...)` 交给帧调度器下一帧重试；`_drain_mesh_tasks` 每次最多提交 4 个已完成任务；流式积压（`_sched.pending() >= 8`）时 READY 列重建也走异步工作线程（静置后的单次编辑仍同步，保持交互与既有测试语义）。实测 slot2 树林行走 mesh job >4 ms 次数 16 → 0、mesh max 8.9 → 2.7 ms。 |
| **实测（窗口 1280×720，vsync 120，slot2 沙盒副本，seed 12345，同命令 20 s 行走）** | 命令：`perf_probe --mode=walk --seconds=20 --warmup=2 --slot=2 --pos=104,-55 --dir=0,-1 --terrain-walk --face-walk --no-gen-animals`。优化前（`slot2_items_noanimals`）：fps 119.0、帧 p50/p95/p99/max = 7.13/16.03/17.46/25.33 ms、>16.7 ms 帧 48（2.0%）、sched max job 8.90 ms（mesh）、mesh >4 ms 16、gen >4 ms 5、prelight >4 ms 1。优化后：fps 119.7、帧 p50/p95/p99/max = 7.31/14.79/15.80/25.71 ms、>16.7 ms 帧 10（0.4%，复跑在 0.4%–1.9% 间波动）、sched max job 4.30 ms（gen）、mesh >4 ms 0、gen >4 ms 2、prelight >4 ms 0；剩余超预算帧归因为 `physics:pre(clock/spawner/player)`，非调度 job 尖峰。**未达 100 倍**：帧率已贴近 120 Hz 垂直同步上限（干净新世界约 119.4，无法百倍）；可达成的硬指标是 job 尖峰显著收窄（mesh max 8.9 → 2.7 ms，整套 sched max 8.9 → 4.3 ms）。 |
| **验证与遗留** | `test_death_respawn`（含新增回归）、`test_streaming`、`test_structures_village`、`test_structures_cross_chunk`、`test_structure_engine`、`test_spawn_point`、`test_m4_overworld_e2e`、`test_surface_flora`、`test_item_entity` 定向通过；`npm run lint:gd` 0；`npm run test:fast` 88/88；全量 `npm test` 3514 例中 3513 通过、1 项既有跳过、0 失败（GUT 全绿）。如实记录：窗口化 `perf_probe` 进程在完成输出后以 0xC0000005 退出（改动前基线同样复现，属既有退出路径问题，不影响探针数据）；入口加载阶段仍有约 24 ms 的 gen job 峰值（进城阶段，不计入 20 s 记录段）。 |

## 2026-12-18 · 存档可靠性：原子写 / 先列后 meta / 失败不静默 / 坏档拒开（核查报告 A3 + A8）

| 项 | 内容 |
|---|---|
| **需求与口径** | PO：修 Godot 版引擎的存档不可靠（`.scratch/mc-engine/engine-audit-2026-12-17.md` 的 A3、A8）。四条要求：写盘原子化；保存顺序保证中断后旧档完整可读；写失败不再静默（保存并退出失败不拆世界、不丢内存里的列，卸载写失败保留该列，给玩家可见的提示）；meta 坏掉的槽不得按新世界启动覆盖，应中止进入、保留原文件并在标题屏提示。先写会失败的 GUT 用例复现，再修。公开 API 预算已满（N 28 / M 195 / D 56），不扩容：没有新的公开成员，新能力走内部脚本、`mc:` 前缀的内部事件与 `rule` 键；不改测试迁就实现；数值只经 rule 表。公开面实测零变化（`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56）。 |
| **病因** | ① `internal/save_format.gd::write_json` 以写模式直接打开目标文件，先截断再写，进程在写的中途被杀就留下半截文件。② `public/mc_save.gd::_do_save` 先写 meta 再写列：中途被杀 = 新 meta + 旧列，而 meta 是「这局存到哪」的凭据；列写失败与 meta 写失败都只 `push_error`，`save_saved` 照发、`save_dirty` 照清。③ `public/mc_game.gd::_do_end` 不看 `Mc.save.save()` 的返回值，照常拆世界；而且第一步就是 `Mc.hud._on_world_ended()`（关全部屏幕并释放常驻 HUD），保存排在它后面，失败时 HUD 已经没了。④ `internal/streamer.gd::_do_unload` 调完 `_on_unload` 无条件丢列，写失败也丢。⑤ `_do_start` 只看 meta 文件在不在，`load()` 返回 false 后照常往下走，`_current_slot` 仍指向坏档，下次自动保存就覆盖；标题屏的 `Mc.save.list()` 跳过读不出 meta 的槽，坏档在标题屏上根本看不见。 |
| **做法：写盘** | `write_json` 先写 `<目标>.tmp`，`store_string` + `flush` 后查 `get_error()`，出错删掉临时文件返回 false；无误再用 `DirAccess.rename_absolute` 换名替换，换名失败保留临时文件并返回 false。`read_json` 在主文件缺失或解析失败时回退读同名临时文件——Godot 4.7.2 在 Windows 上的换名是「先删目标再改名」，被杀在这一瞬就只剩临时文件（改动前先用无窗口探针实测 4.7.2：目标已存在时换名成功且临时文件消失；目标是目录时换名失败、临时文件保留；父路径是普通文件时 `FileAccess.open` 得到空对象，而 `make_dir_recursive_absolute` 仍返回 OK，所以不能拿建目录的返回值当「能写」）。`_restore_column`（流式器按需读回卸载过的列）同样先问 `has_committed`，只剩临时文件的列也能读回来。 |
| **做法：提交顺序** | `_do_save` 先写全部改动列，全部成功才写 meta——meta 是提交点。任一失败：不写 meta、不清该列的 `save_dirty`、不发 `save_saved`，`save()` 的 Signal 发 false。中断结果是「旧 meta + 新旧混合的列」，旧档照样能读。 |
| **做法：失败不静默** | 新内部脚本 `internal/save_status.gd`（静态）：`save_failed(kind, slot)` 发内部事件 `mc:save_failed [slot, kind]`（kind ∈ `save` 整存 / `unload` 列卸载）并弹 toast，同一个 `save_retry_ticks` 内只弹一条；`enter_failed(slot)` 记下被拒的槽，`take_enter_failed()` 给标题屏取。`_do_end` 先发内部事件 `mc:hud_close_all`（`McHUD` 订阅到 `_close_all`：只关屏幕——光标上的物品与合成格里的物品先退还进背包——不拆常驻组件），再保存；失败就返回 false，世界、HUD、内存里的列全部留着；成功才 `_on_world_ended()` 与拆世界。`_on_unload` 改返回 bool；写失败返回 false，`streamer._do_unload` 收到 false 就不丢列，记 `_unload_hold[c] = 当前刻 + save_retry_ticks`，`_process` 在这之前不再给它推卸载任务。自动保存走同一条 `save_failed`。 |
| **做法：坏档拒开** | `_do_start` 里 `load()` 返回 false → 恢复进入前的槽号绑定、记下被拒的槽、等一帧后 `done(false)`。等一帧的原因：`start_world()` 先返回 Signal、调用方随后才 await，同步发没人接；也不能用 `call_deferred`——`_do_start` 一返回 OneShot 就没有引用者，延迟调用拿到空对象（第一版在这里出错，GUT 报 `Parameter "obj" is null` 与 `Error connecting to signal: done during await`，改等一帧后消失）。`Mc.save.has()` 的口径从「meta 文件在」扩成「槽里有存档数据」（meta 或其临时文件在，或槽目录里有文件），`next_free_slot()` 同步跳过这类槽：以前「从来没完整存过盘的世界」留下的目录（自动保存间隔没到就退了，改动过的列卸载时已经写进去）会被新建世界选中，旧列文件混进新世界。标题屏把坏档列出来（`list()` 多一个 `damaged` 键），选中即提示，Play 禁用、Delete / Export 仍可用；没有订阅者的引擎直连开局路径改成成功才关自己。`godot/app/play.gd` 加载结束后玩家不在树里就重开标题屏。 |
| **rule 键** | `save_retry_ticks`（缺省与原版包都是 200）、`save_failed_message`、`save_enter_failed_message`、`save_damaged_label`（三句文案缺省空串 = 引擎英文回落，vanilla `rules.json` 落中文）。T3 数值登记两条：`rule_defaults.gd` 的 200、`save_status.gd` 的 5.0（提示停留秒数）。 |
| **验证** | ① 先写的失败用例：先写 5 例并在修复前实跑确认失败（`test_save.gd` 3 例：坏 meta 时 `start_world` 仍返回 true、写盘失败时 `end_world(true)` 仍返回 true 并拆了世界、卸载写失败后列被丢；`test_hud_title.gd` 1 例：坏档不进列表；`test_play_scene.gd` 1 例：坏档照样生成玩家）。② 修复后补 4 例，并用对照运行确认新用例确实抓得住旧行为：把 `mc_save.gd` / `mc_game.gd` / `save_archive.gd` 临时换回改动前的内容、`save_format.gd` 只留新加的纯查询函数、`streamer.gd` 的 `_on_hold` 改成恒假，直接起 Godot 跑 `test_save.gd`，12 例里恰好 6 例新用例失败、6 例既有用例通过；`_restore_column` 的新断言在换回旧判断后失败（得到空列），`next_free_slot` 的新用例在换回旧函数后失败（得 2，应为 3）。新增用例共 9 例（`test_save.gd` 6、`test_save_archive.gd` 1、`test_hud_title.gd` 1、`test_play_scene.gd` 1），既有用例的断言一条没改（`test_save.gd` 的清理助手 `_remove_slot` 扩成递归并顺带清掉槽路径上的同名文件，只为故障注入收尾）。③ 最终树：`npm run test:fast` 88/88（T1 实测 M 195 / N 28 / D 56；T8 seam 总量 48 = 基线）；`npm run lint:gd` 0；`node --test test/conventions.test.js` 24/24；定向套件 `test_save.gd` 12 / 12、`test_save_archive.gd` 12 / 12、`test_save_v2_migration_chunks.gd` 4 / 4、`test_hud_title.gd` 7 / 7、`test_play_scene.gd` 5 / 5；`npm run test:engine` 77 / 77，其中 GUT 168 套件 / 1448 例 0 失败 0 错误，墙钟 498.6 s（包装器自己的断言全部通过：worker 退出码 0、输出里没有 `SCRIPT ERROR` / `Parse Error` 行、套件数 168 = 测试脚本数即没有脚本被静默丢弃；它在全量通过时不打印 worker 输出，所以 `[GUT WARNING]` 这类行没有取证——本句原写「输出里都是 0 行」，2026-12-18 复核 A1 时更正）。④ 全量如实记录，共两轮：第 1 轮（推迟的两处改动之前）GUT 1447 例中 1 例失败 = `test_audio_world::test_attack_hit_sounds`，是既有的负载敏感用例（单独复跑 17 / 17 通过，2026-12-14 音频一节多次记过同一个用例），未改动；这一轮还落在下一行所说的污染窗口内（类缓存当时指向备份副本，副本取自当时的真文件），所以不把它算作最终验证。第 2 轮（最终树，清理之后）0 失败。 |
| **过程记录** | 对照运行一度得出「换回旧代码后新断言照样通过」的假象，查了很久才定位：我把引擎脚本的备份副本放在了 `godot/test-results/redproof/`，它在 Godot 工程目录内（`res://test-results/…`），副本带 `class_name McSave` / `McGame`；`--import` 扫描后全局类缓存把 `McSave` 指到了备份副本，于是经 npm 包装器（先 `--import` 再跑 GUT）启动的进程跑的是副本，直接起 Godot 的进程跑的才是真文件。处置：删掉全部副本与临时脚本，重新 `--import`，核对类缓存里 `McSave` / `McGame` / `McHUD` 都指回 `mc_engine/public/`、`res://test-results/` 下零登记，之后才做最终树上的全部验证。教训：不要在 `res://` 之下（含 `godot/test-results/`）放带 `class_name` 的脚本副本或探针。 |
| **已知边界** | ① `save_saved` 没有加成败位（公开事件名表与载荷受 T1 约束）：成败经 `save()` / `end_world()` 的 Signal 返回，失败另有内部事件。② Web 端 `user://` 的既有口径不变：`force_fs_sync()` 无完成回调，Signal 发出 ≠ 已落盘。③ 故障注入只模拟「文件打不开」（目标路径上是文件或目录）；「写到一半磁盘满」由 `get_error()` 兜住，没有单独用例。④ 只剩临时文件的槽导不出 ZIP（`export_slot` 仍要求 `meta.json` 在）。⑤ 关窗不存档（A10）、卸载重写列文件不带内嵌实体（A4）、自动保存全量重编码（A6）不在本次范围，仍在 `docs/mc-base/engine-backlog.md`。⑥ 标题屏的 Notice 标签只有一行高，文案写得短，没有改皮肤布局。 |

## 2026-12-18 · 挂起实体入档：读档后没去的区块里的实体，再存档不再丢（核查报告 A1）

| 项 | 内容 |
|---|---|
| **需求与口径** | PO：修 Godot 版引擎「读档后未加载区块里的实体在下次保存时丢失」（`.scratch/mc-engine/engine-audit-2026-12-17.md` 的 A1）。现状：`public/mc_entities.gd::_restore_entry` 在区块未加载时把实体条目放进 `_pending`，而 `_save_list()` 只序列化 `_list` 与 `_frozen_unknown`，于是持久生物、村民、驯服的宠物、远处的掉落物在「存档退出 → 读档 → 不去那个区块 → 再存档」之后从存档里消失。四条要求：保存时把仍在 `_pending` 里、属于当前层的实体条目一并写入存档；保持既有的 regen 口径与 `mc:layer_entities` 片段对其它层实体的分工；读档后不访问那些区块直接再存档，重新读档时实体仍然存在；世界结束、切层时 `_pending` 的归属行为不变。先写会失败的 GUT 用例复现，并补切层与世界结束的回归。公开 API 预算已满，不扩容：没有新的公开成员、钩子、事件或 `rule` 键，存档格式不变（`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56）；不改测试迁就实现；自写代码零注释、GDScript 用 Tab 缩进。 |
| **病因** | 两处，都漏在保存这一头；读档时列不在内存的条目进 `_pending[列坐标]`、等列加载后由 `_physics_process` 刷出，这条路本身是对的。① 挂起表没有出口：`_save_list()` 只导出在场的实体（`_list`）与定义缺失的冻结条目（`_frozen_unknown`），挂起条目既不在场（没有对应的 `McEntity`），也不在层暂存里（那里放的是别的层的实体）。只要玩家读档后没走近那些区块，下一次保存就把它们从存档里抹掉，再读档时它们已经不存在。驯服的宠物留在远处、村民在没去的村庄、远处的掉落物，都是这条路径。② 挂起条目的数据形态不对（修完 ① 复核新路径时发现）：`_restore_entry` 先把条目的 `data` 经 `_restore_data` 还原成运行期形态（`{"__v3__": […]}` → `Vector3`、`{"__v3i__": […]}` → `Vector3i`），再存进 `_pending`；而挂起条目有两个导出点把它当存档形态直接写盘——`_save_list()`（① 新加的路，写 meta 的 `entities` 清单）与切层时的 `_park_foreign_pending()`（转进层暂存，经 `mc:layer_entities` 片段入档；2026-12-16 起就有）。`Vector3` 经 `JSON.stringify` 被写成 `"(3.5, 71.25, 9.5)"` 这样的字符串，再读档时 `_restore_val` 原样返回，字段就成了字符串。受影响的是 `data` 里带 `Vector3` 的实体：vanilla 的 goal 会写 `wish3d`、`look_at`、`swell_vec`，Boss 状态里也有；引擎里有 `_visual.scale = data["swell_vec"] as Vector3` 这样的类型化读取。 |
| **做法** | 都在 `public/mc_entities.gd`，公开面零变化。① `_save_list()` 在 `_list` 与 `_frozen_unknown` 之后追加挂起表里属于当前层的条目（`_entry_layer(entry) == String(Mc.world.current_layer())`，按 `data["mc:layer"]` 判层，没有标签的是根层）。追加进去的条目与在场实体走同一条分流（`mc_save._split_entities`，按位置判）：列在内存且已改动 → 写进列文件；列不在内存或未改动 → 进 meta 的 `entities` 清单。② `_restore_entry` 建挂起条目时带上来源条目的 `regen` 标记。② 是 ① 的必要配套：`_split_entities` 靠 `regen` 丢弃可重生成的生物类（否则读档后地形重生成会再刷一批，叠加翻倍），挂起条目不带这个标记的话，未加载列里的普通家畜会被当成持久实体写进存档。③ 挂起表只存存档形态：`_restore_entry` 进 `_pending` 的条目，`data` 存读档解析出来的原始字典，不经 `_restore_data`；还原挪到生成实体的前一步——新增私有函数 `_spawn_data(entry)`（`_restore_data` + `stack.item_id` 转 `StringName`），已加载区块直接生成与 `_physics_process` 刷出两条路径都调它。刷出路径原先就会再调一次 `_restore_data`（对已还原的数据幂等），本来就是按原始形态写的；现在两条生成路径各还原一次。这样 `_pending` 与 `_frozen_unknown`、`_layer_stash` 一样只存存档形态，两个导出点都不必各自记得归一。评估过的另一种做法是导出时经 `_data_to_save`：要改 `_save_list()` 与 `_park_foreign_pending()` 两处，且挂起表仍是运行期形态，没有采用。切层与世界结束时挂起表的归属没有动：切层时 `_park_foreign_pending` 把外层条目转进 `_layer_stash`（经 `mc:layer_entities` 片段入档），当前层的条目留在挂起表里；`_clear_all` 在世界结束时清空 `_pending`。 |
| **验证** | ① 先写的用例，修复前实跑确认失败：`test_dimension_layers.gd::test_pending_entities_survive_resave_without_visiting`（283 行「挂起表里的条目写进了存档」）、`test_dimension_layers.gd::test_pending_regen_entries_keep_regen_rule`（324 行「挂起的持久条目进存档」）、`test_high_risk_bugfix.gd::test_pending_entities_survive_save_quit_reload_and_resave`（432 行「再读档：三个实体仍在挂起表里」）；同批写的两条回归 `test_layer_switch_keeps_pending_ownership`、`test_world_end_clears_pending` 在修复前就通过，它们断言的是不该变的行为。② 对照运行，确认 `regen` 标记的保留有用例覆盖：只撤掉 `_restore_entry` 里保留 `regen` 的两行（其余修复保留），`test_dimension_layers` 20 例里恰好 `test_pending_regen_entries_keep_regen_rule` 一例失败（325 行「挂起的可重生成类不进存档」）；文件随后逐字节还原（哈希比对一致）。③ 病因 ② 的两条用例先失败后通过。`test_dimension_layers.gd::test_pending_entries_resave_vector_data_in_file_form` 与 `test_dimension_layers.gd::test_parked_pending_entries_keep_file_form` 在只含做法 ①② 的代码上实跑：22 例里恰好这两条失败，共 14 条断言。前者 10 条：再存档后盘上 `nest` 成了 `{"cell":"(1, 2, 3)","pos":"(3.5, 71.25, 9.5)","visits":["(3.5, 71.25, 9.5)"]}`、掉落物的 `stack.data` 成了 `{"from":"(1.5, 70.0, 2.5)"}`，再读档并加载区块后 `nest.pos`、`nest.cell`、数组元素、`stack.data.from` 都不再是原类型。后者 4 条：`mc:layer_entities` 片段里不是 `__v3__` 形态，存读档后切回并加载区块，三个字段类型都不对。做法 ③ 之后通过。再做对照运行，确认这两条用例覆盖的就是「挂起表只存存档形态」：把挂起条目改回存已还原的形态，恰好这两条失败（同样 14 条断言），其余 32 例（含 `test_high_risk_bugfix` 12 例）通过；文件逐字节还原，`godot/` 下没有残留脚本。④ 定向：`test_dimension_layers` 22 / 22（6 条新用例的断言数依次 18 / 5 / 12 / 4 / 38 / 18），`test_high_risk_bugfix` 12 / 12（新增的端到端那条 24）。⑤ 最终代码：`npm run test:fast` 88 / 88（T1 实测 M 195 / N 28 / D 56）；`npm run lint:gd` 0；`node --test test/conventions.test.js` 24 / 24；`npm run test:legacy` 3392 例中 3391 通过、0 失败、1 项既有跳过。⑥ `npm run test:engine` 在最终代码上跑了 2 轮，如实记录：第 1 轮 1455 例中 1 例失败 = `test_held_item::test_swing`（110 行「attack 一帧 → _t == T」，得 5 期望 6），是 `docs/mc-base/engine-backlog.md` 的 R27 登记的四条负载敏感用例之一，与本次改动无关（手持物挥动动画，断言靠合成鼠标按下 / 抬起后等 2 帧的时序），未改动，单独复跑 3 次都是 10 / 10 通过；该轮其余 1454 例通过、0 错误、无 `SCRIPT ERROR` / `Parse Error`、套件 168 = 脚本 168，墙钟 495 s。第 2 轮：77 / 77，其中 GUT 168 套件 / 1455 例 0 失败 0 错误，墙钟 494.1 s；既有的负载敏感用例 `test_attack_hit_sounds` 与 `test_swing` 这一轮都通过。⑦ 取证口径：包装器（`test/mc-engine/godot-headless.test.js`）在全量通过时不打印 worker 输出，只在失败时随断言信息输出，所以日志里数不到 `[GUT WARNING]` 这类行；它自己断言的是：worker 退出码 0、输出里没有 `SCRIPT ERROR` / `Parse Error` 行、每个测试脚本都出现在 junit 里（套件数 = 脚本数）、失败 + 错误 = 0。用包装器同款命令单独跑这两个脚本看完整输出，有两类既有的测试卫生噪声，都不是引擎泄漏，本次未处理：`test_high_risk_bugfix.gd` 末尾的「4 unfreed children」= GUT 自己的 `awaiter` + 该脚本夹具挂在测试脚本下的 3 个 `StaticBody3D`（换成该脚本的 HEAD 版本同样有）；逐用例的孤儿报告里，每条走真实 `start_world` → `end_world` 的用例报 4 个（首个是名为 `visual` 的 `Node3D`），是实体模型模板 `McEntities._visual_cache`（进程存活期常驻）被测试助手 `world_reset.gd:85` 只 `clear()` 不 `free()`，本次新增的端到端用例让该脚本的孤儿数从 12 变 16。全量日志里唯一的 WARN 是既有的「未知权重 3 项」（已登记为 TG-15）。⑧ 时序：只含做法 ①② 的那一版代码先跑过一轮全量（168 套件 / 1453 例 0 失败 0 错误，墙钟 494.7 s）。最终代码的两轮全量之间与之后都没有再改代码；`engine-backlog.md`、`engine-modules.md` 与上一节的一处措辞更正是在第 1 轮运行期间写的，本节与 `engine-api-v0.1.md` 的最终文字在第 2 轮运行之后写的。引擎测试只读 `engine-api-v0.1.md`（T1），文档改完后重跑了 `npm run test:fast`。 |
| **已知边界** | ① 挂起条目只写当前层；别的层的实体仍只经 `mc:layer_entities` 片段入档（分工不变）。② 挂起条目不是实体、不 tick，而掉落物的存活时间本来就不入档（D9）——所以未加载区块里的掉落物现在会跨存档一直留着。这是 A1 的预期结果（以前是直接丢），会不会无限累积归 D9，本次没有加清理。③ 列卸载时重写的列文件不带内嵌实体（A4）不在本次范围：写进 meta 的 `entities` 清单的那部分不受它影响，写在列文件里的实体仍受 A4 的崩溃窗口影响。④ 修复前已经按旧代码存过档的槽，当时丢掉的实体找不回来；病因 ② 已经把 `Vector3` 写成字符串的存档同样不会自己恢复。⑤ 挂起条目的 `data` 现在按引用持有读档解析出来的字典（此前是还原后的副本）；读档列表是局部量、没有人在之后改写它，没有做防御性拷贝。 |

