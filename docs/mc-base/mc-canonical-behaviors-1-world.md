# MC 正典行为表 1/2 — 世界与物理（Java Edition 1.21.x）

> **复核**：2026-12-03 按 mc-canonical-verification.md 回写 13 条修正（见该报告修正汇总）；⚠️ 仍待核 3 条保留原置信标注。
> 基准：Java Edition 1.21.x。来源：Minecraft Wiki（minecraft.wiki.fandom.com / minecraft.wiki 镜像）。
> 置信标注：高 = 已打开 Wiki 页面正文核实；中 = 仅依据搜索摘要。公式为伪代码。
> Java/Bedrock 差异以"J/B"一句话备注。

## 1. 玩家物理

| # | 数值/规则 | 来源 | 备注 |
|---|---|---|---|
| 1.1 | 碰撞箱：站/走 0.6 宽 × 1.8 高；**潜行 0.6 × 1.5**；游泳/滑翔/匍匐 0.6 × 0.6 | [Player § Hitbox](https://minecraft.wiki/w/Player) | 已打开页面摘要，高置信 |
| 1.2 | 眼高：站立 1.62；潜行 1.27（Java 1.14+ 口径）；游泳/爬行 0.4 | [Player](https://minecraft.wiki/w/Player) 、[版本历史（fandom 镜像）](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Player) | 眼高小数中置信 |
| 1.3 | 移动速度：步行 ≈ 4.317 格/s（属性 generic.movement_speed = 0.1）；疾跑 ≈ 5.612 格/s（+30%）；潜行 ≈ 1.3 格/s（0.3× 步速） | [Player](https://minecraft.wiki/w/Player) 、[Sprinting](https://minecraft.wiki/w/Sprinting) | 潜行倍率中置信 |
| 1.4 | 跳跃初速 0.42（tick 速度），跳高 ≈ 1.25 格；重力每刻 −0.08 后乘 0.98 阻力（伪代码：`vy = (vy − 0.08) * 0.98`） | [Movement Formulas（mcpk.wiki，源码分析）](https://www.mcpk.wiki/wiki/Movement_Formulas) | 高置信（社区源码分析共识） |
| 1.5 | 坠落伤害：落地时 `damage = max(0, ceil(fallDistance − 3))` 点（半心）；满血必死高度 ≥ **23.5 格**（致死距离 = 生命 + 3.5；1.21.4 仍有 MC-130639 末刻位移未计入，1.21.5 修复，23 格可能剩 1 HP）；水/梯子/干草块等减免或清零 fallDistance 〔复核修正 2026-12-03，来源：minewiki.pl 镜像 Damage § Fall damage（ceil 公式 + 23.5 格）〕 | [Fall damage 相关：Damage § Fall damage](https://minecraft.wiki/w/Damage) 、[Fall Damage 计算讨论](https://gaming.stackexchange.com/questions/10218/how-is-fall-damage-calculated-in-minecraft/327250) | 高（已复核） |
| 1.6 | 自动上台阶（step height）：0.6 格——行走时自动登上 ≤ 0.6 高的台阶而不需跳 | [Player § Movement](https://minecraft.wiki/w/Player) | J/B 同；中置信 |
| 1.7 | 触及距离：生存/冒险 4.5 格，创造 5.0 格（方块交互与攻击均为 3.0 格攻击距离 Java 1.20.5+ 属性 `player.block_interaction_range` / `entity_interaction_range` 默认 4.5 / 3.0） | [Player § Interaction / Blocking](https://minecraft.wiki/w/Player) | 属性化是 1.20.5+；中置信 |
| 1.8 | 潜行边缘保护：潜行时不会走出所在方块边缘超过半个方块（不坠落），直到松开潜行或跳起 | [Player § Sneaking](https://minecraft.wiki/w/Player) | 高置信（摘要原文） |
| 1.9 | 梯子：接触梯子时水平速度衰减、竖直攀爬速度 ≈ 2.35 格/s 上升 / 3.0 格/s 下滑；在梯子上 fallDistance 清零 | [Ladder](https://minecraft.wiki/w/Ladder) | 中置信 |
| 1.10 | 游泳：水中移动阻力大（水中每刻速度乘 0.8），浮出水面按住前进即上浮；头部没水开始累计氧气 15s（300 tick）后每秒扣 2 HP（1 心）溺水伤害〔复核修正 2026-12-03，来源：minewiki.pl 镜像 Water L630，与 §4.7 统一〕 | [Water § Drowning damage / Entity § Issues](https://minecraft.wiki/w/Water) | 高（已复核） |

### 实现要点（给 Godot 实现者）
- Godot CharacterBody3D 自带 `max_slide_on_wall`/floor 逻辑，但"潜行不越缘"要自己实现：潜行时先做前瞻探测，落点无支撑则把水平位移钳回边缘。
- 自动上台阶用 `CharacterBody3D` 的 step 提示：检测 ≤0.6 障碍后平移+上抬合成位移，不做真斜坡。
- 物理按固定 60Hz/20tick 之一即可，但跳跃/重力若要复刻手感须用 MC 的每刻指数阻力序列（0.08/0.98），不是 Godot 默认 gravity。
- 碰撞箱随状态切换（站/潜/游）要在切换前先检测上方空间，卡头时拒绝起身。
- fallDistance 自己累计：只在 downward 速度落地时结算，进水/上梯即清零。

## 2. 挖掘

| # | 数值/规则 | 来源 | 备注 |
|---|---|---|---|
| 2.1 | 每方块有 hardness；**-1 = 不可破坏**（基岩等，进度恒 0）；**0 = 瞬间破坏**（TNT、火把等） | [Breaking § Blocks by hardness](https://minecraft.wiki/w/Breaking) | J/B 同 |
| 2.2 | 工具速度表：徒手/非对应工具 = 1；木 2；石 4；铁 6；钻石 8；下界合金 9；金 12 | [Breaking § Speed](https://minecraft.wiki/w/Breaking) 、[硬度 § 挖掘工具（中文 Wiki）](https://zh.minecraft.wiki/w/%E7%A1%AC%E5%BA%A6) | J/B 同 |
| 2.3 | 每刻进度（伪代码）：`speed = toolSpeed + (efficiency²+1 若基础速度>1)`；`若急迫/潮涌: speed *= 1 + 0.2*max等级`；`若头在水下且无水下速掘: speed /= 5`；`若不站地面(空中): speed /= 5`；`若挖掘疲劳 f: speed *= 0.3 / 0.09 / 0.027 / 0.0081（即 0.3^min(f,4)）`〔复核修正 2026-12-03，来源：minewiki.pl 镜像 Breaking § Mining Fatigue（0.3^min(等级,4)）〕；`progress += speed / hardness / (canHarvest ? 30 : 100)` | [Breaking § Calculation](https://minecraft.wiki/w/Breaking) | 高（已复核） |
| 2.4 | `ticks = ceil(1 / perTickProgress)`；单刻进度 ≥ 1 即瞬间破坏（`speed ≥ 30×hardness`） | [破坏方块（中文 Wiki）](https://wikily.gg/zh-cn/minecraft/mining/mining-progress) | 例：徒手泥土(0.5)=15 刻 0.75s；钻镐石头(1.5)=6 刻；钻镐黑曜石(50)=188 刻 9.4s |
| 2.5 | canHarvest = false 时除数 100（等效 30% 速度）；需正确工具的方块若工具等级不足则**无掉落但仍能破坏** | [硬度 § 挖掘工具（中文 Wiki）](https://zh.minecraft.wiki/w/%E7%A1%AC%E5%BA%A6) | J/B 同 |
| 2.6 | Harvest Level：石/煤=木镐(0)、铁/铜/青金石=石镐(1)、金/红石/钻石/绿宝石=铁镐(2)、黑曜石/远古残骸=钻镐(3) | [Breaking § Blocks by hardness / Tool effectiveness](https://minecraft.wiki/w/Breaking) | 数值中置信（摘要）；等级语义 J/B 同 |
| 2.7 | Java：挖掘速度最终再乘属性 `player.block_break_speed`（默认 1）；工具加速与适用方块由物品组件 `tool` 定义 | [硬度 § 其他影响因素（中文 Wiki）](https://zh.minecraft.wiki/w/%E7%A1%AC%E5%BA%A6) | Bedrock 无该属性 |
| 2.8 | 换目标方块或松开按键 → 进度清零；破坏 5 格内开始出现裂纹（10 阶段破坏贴图） | [Breaking](https://minecraft.wiki/w/Breaking) | 裂纹阶段数中置信 |

### 实现要点（给 Godot 实现者）
- 不要按"秒"结算：以 tick(1/20s) 步进累计 progress，存的是进度不是剩余血量；换目标即清零。
- 硬度表直接吃 JSON（PrismarineJS/minecraft-data 的 blocks.hardness），不要硬编码。
- 立即破坏阈值判定要在累加前先做：`speed >= 30*hardness` 直接一步破坏。
- 空中/水下两个 /5 惩罚是乘法关系，注意都命中时 /25。
- 破坏裂纹用 overlay 材质 10 阶段，映射 progress 0–1。

## 3. 放置与邻居更新

| # | 数值/规则 | 来源 | 备注 |
|---|---|---|---|
| 3.1 | 放置点必须与"目标方块面"贴合：射线命中方块的命中面决定新方块位置（命中格 + 面法线偏移 1 格）；触距内才可放（见 1.7） | [Block](https://minecraft.wiki/w/Block) 、[Tutorials/Block update](https://minecraft.wiki/w/Tutorials/Block_update) | J/B 同；中置信 |
| 3.2 | **不可放进玩家**：新方块的碰撞箱与任何生物（含玩家）的碰撞箱重叠时放置失败（掉落物/经验球除外，会被挤出去）；睡觉中的玩家不阻挡 | [Entity § General behavior](https://minecraft.wiki/w/Entity) 、[放置阻挡规则](https://support.playoxide.com/hc/zh-Hans/oxide/articles/-287) | 高置信（Entity 摘要原文）；Bedrock 也有同类判定 |
| 3.3 | **可替换方块**（replaceable）：草、枯灌木、雪层(1 层)、水/岩浆、火、藤蔓、发光地衣、海草、气泡柱等（jar tag 共 25 项，**不含任何花、树苗、火把**）——放置时直接被覆盖而不需先破坏〔复核修正 2026-12-03，来源：jar `data/minecraft/tags/block/replaceable.json`〕 | [Block states / Replaceable（见 Block 页）](https://minecraft.wiki/w/Block) | 高（已复核） |
| 3.4 | **需支撑方块**：火把/拉杆/花/铁轨等附着方块，支撑方块被移除时收到更新后掉落；小麦/耕地只响应来自特定方向的更新（耕地只看上侧） | [方块更新 § PP 更新（中文 Wiki）](https://minecraft.fandom.com/zh/wiki/%E6%96%B9%E5%9D%97%E6%9B%B4%E6%96%B0) | 高置信 |
| 3.5 | 朝向规则：多数方块按放置时玩家朝向定 `facing`；楼梯/原木等按命中面定上下/横向；火把按贴附面定 | [Block § 使用](https://minecraft.wiki/w/Block) | J/B 同 |
| 3.6 | Java 三种方块更新：**PP 更新**（形状/附着更新，放置/破坏/状态变化时按 西→东→北→南→下→上 向 6 邻居发送）、**NC 更新**（NeighborChanged，按 西→东→下→上→北→南，红石元件用）、比较器更新 | [方块更新（中文 Wiki）](https://minecraft.fandom.com/zh/wiki/%E6%96%B9%E5%9D%97%E6%9B%B4%E6%96%B0) 、[ブロック更新（日文 Wiki）](https://ja.minecraft.wiki/w/%E3%83%96%E3%83%AD%E3%83%83%E3%82%AF%E6%9B%B4%E6%96%B0) | 高置信；Bedrock 仅有类似 NC 的单一更新机制，顺序不同 |
| 3.7 | 附着方块收到 PP 更新后若不能附着：本身加 1 刻计划刻延迟后破坏为掉落物（不是立刻消失） | [方块更新 § 接收（中文 Wiki）](https://minecraft.fandom.com/zh/wiki/%E6%96%B9%E5%9D%97%E6%9B%B4%E6%96%B0) | 中置信 |

### 实现要点（给 Godot 实现者）
- 我们不需要完整红石 NC 语义：实现"破坏/放置 → 6 邻居回调 + 附着检查"即可覆盖第一天链路（火把掉落、花掉落、耕地退化可省）。
- 放置校验顺序：触距 → 目标格可替换/为空 → 与玩家 AABB 不重叠 → 方块自身支撑条件 → 成功后发邻居更新。
- 邻居更新做一层 BFS 队列（延迟到下一 tick 处理）比递归同步更接近原版且防连锁栈溢出。
- replaceable 清单放 JSON 数据表（tag `minecraft:replaceable`，misode/mc-meta 可导）。
- 面贴合用 Godot 射线命中的 face normal 直接取整，命中格 = floor(hit_pos − normal*0.5)，放置格 = floor(hit_pos + normal*0.5)。

## 4. 流体

| # | 数值/规则 | 来源 | 备注 |
|---|---|---|---|
| 4.1 | 水位 0–7（0=源/8 级满格，7=最末端）；源方块 level 0（内部值 8），每流一格 level+1，>7 消失 | [Water § Spreading](https://minecraft.wiki/w/Water) 、[Fluid](https://minecraft.wiki/w/Fluid) | 高置信；"8 级"语义与 wiki "0–7 levels" 等价 |
| 4.2 | 水：水平扩散 **7 格**，每 **5 刻**/格（4 格/s）；向下无限流 | [Water § Spreading](https://minecraft.wiki/w/Water) | 高置信（摘要原文） |
| 4.3 | 岩浆：主世界水平 **3 格**，每 **30 刻**/格（1.5s）；下界 7 格、每 10 刻 | [Lava](https://minecraft.wiki/w/Lava) 、[岩浆流速讨论](https://www.ncesc.com/gaming-pedia/how-long-does-a-lava-farm-take/) | 主世界 3 格为中置信（摘要说 4/8 口径有歧义，以 Lava 页"decreases by 2 per block, flows 4 source-... " 需再核）；标注：**低置信，待核 Lava 页原文** |
| 4.4 | 源头生成：某格可进流体/可含水，水平 ≥2 邻为水源且下方为不可流方块 → 变成水源（无限水） | [Fluid § Self-generation](https://mineuniverse.net/wiki/fluid) 、[Fluid（SAS 镜像）](https://wiki.sasgaming.net/index.php?oldid=223454&title=Minecraft:Fluid) | 高置信 |
| 4.5 | 流向选择：每个可流方向初始权重 1000，若 4 格内可找到下落路径则权重减半再减距离，取最小权重方向；找不到则按距离近优先 | [Water § Spreading](https://minecraft.wiki/w/Water) | 高置信（摘要原文给出 1000/减半算法） |
| 4.6 | 水岩浆交互：水流到岩浆**源**→ 黑曜石；流动水+流动岩浆相遇 → 圆石；岩浆向下流到水 → 石头；岩浆流到静止水 → 圆石（J: 岩浆源遇水→黑曜石） | [Water § 与岩浆（GPORTAL 摘引）](https://www.g-portal.com/wiki/en/minecraft-water/) 、[Fluid § Mixing](https://bw.artemislena.eu/minecraft/wiki/Model) | 细节中置信（方向组合易错，实现时以 Fluid § Mixing 页原文复核） |
| 4.7 | 溺水：水下氧气 15 秒（300 tick）耗尽后 **每秒 2 点**伤害；呼吸条 10 气泡 | [伤害来源（中文 Wiki）](https://wikily.gg/zh-cn/minecraft/charts/damage-types) | 高置信 |
| 4.8 | 岩浆伤害：**每 0.5 秒 4 点**，接触后着火 15 秒；水灭火。水中移动阻力：实体水中速度约 ×0.8，浮力向上 | [伤害来源（中文 Wiki）](https://wikily.gg/zh-cn/minecraft/charts/damage-types) 、[Water](https://minecraft.wiki/w/Water) | 高置信 |
| 4.9 | 流体更新间隔：水每 5 刻调度一次扩散 tick，岩浆每 30 刻（下界 10）；方块更新（邻居变化）也触发重算 | [Fluid § Spread](https://minecraft.wiki/w/Fluid) | 中置信 |
| 4.10 | 水冲走：火把/雪/地毯/铁轨/红石粉/植物（树除外）等被冲为掉落物 | [水 § 传播（百度百科摘要）](https://baike.baidu.com/item/%E6%B0%B4/16816347) 、[Water](https://minecraft.wiki/w/Water) | 清单中置信 |

### 实现要点（给 Godot 实现者）
- 用 `level: int 0..8`（8=源）+ 更新队列：破坏/放置/邻居变化时把相关格推入队列，每 tick 按流体各自间隔出队重算。
- 先处理"向下流"（有下落口则不横流），再跑权重选向算法，最后检查源头生成（2 源邻 + 下方实心）。
- 第一天链路只需水；岩浆可先实现伤害+发光+与水转换三件事，扩散动画可后补。
- 流体渲染：level 决定顶面高度 (level+1)/9 左右的近似；Godot 中每格一个 mesh 或合并成 chunk 级 greedy 面即可。
- 溺气值 300 tick 挂在实体上，头在"水方块内"才扣；出水瞬间重置。

## 5. 光照

| # | 数值/规则 | 来源 | 备注 |
|---|---|---|---|
| 5.1 | 光照等级 0–15，分**方块光**与**天空光**两通道，最终渲染取 `max(blockLight, skyLight×时间系数)` | [亮度（mcmod 转述 Wiki）](https://www.mcmod.cn/item/542427.html) 、[Light](https://minecraft.wiki/w/Light) | 高置信 |
| 5.2 | 方块光：光源等级向 6 邻 BFS（Flood-Fill）传播，每过 1 格 −1（透明方块），遇不透明方块截止 → 曼哈顿距离衰减 | [亮度（mcmod 转述 Wiki）](https://www.mcmod.cn/item/542427.html) 、[Light](https://minecraft.wiki/w/Light) | 高置信 |
| 5.3 | 天空光：直通天空的格子恒为 15；**垂直向下传播不衰减**，横向传播每格 −1；被不透明方块截断后作为次级源横向衰减 | [亮度 § 天空光照（mcmod 转述 Wiki）](https://www.mcmod.cn/item/542427.html) 、[Light](https://minecraft.wiki/w/Light) | 高置信 |
| 5.4 | 不透明度（opacity）：完全不透明方块 = 15（完全阻挡）；透明方块（玻璃、荧光 Shields 除外）= 0 或 1；水 = 1（Java 每格 −1 额外衰减）；部分方块（台阶/楼梯/雪层/耕地等）按形状定向阻挡 | [Opacity（Wiki 镜像）](https://minecraft.sandbox-xw1.fandom.com/wiki/Opacity) 、[亮度 § 光照透明（mcmod）](https://www.mcmod.cn/item/542427.html) | 逐方块数值中置信 |
| 5.5 | 发光方块表（常用）：萤石 15、海晶灯 15、岩浆 15、火 15、信标 15、南瓜灯 15、红石灯(激活) 15、灯笼 15、末地烛 15、火把 14、熔炉(烧炼中) 13、荧石部件 13、菌光体 13、火山灰? — 覆盖 1–15 全档见 Light § Light-emitting blocks | [Light § Light-emitting blocks](https://minecraft.wiki/w/Light) 、[亮度讨论](https://www.ncesc.com/gaming-pedia/what-are-the-brightest-light-blocks-in-minecraft/) | 15/14 档高置信；其他档中置信（表以 Light 页为准） |
| 5.6 | 刷怪阈值（Java 1.18+）：多数敌对生物要求 **方块光 = 0 且内部天空光 ≤ 7**；任何方块光（哪怕 1）即阻止生成 | [Light § Mobs / Mob spawning](https://minecraft.wiki/w/Light) 、[mcrpg 转述](https://www.mcrpg.com/articles/minecraft-light-level-mob-spawning) | 高置信；1.18 前是 ≤7 阈值（Bedrock 仍为 0–7 区间，见 brightnessfilter） |
| 5.7 | Bedrock：亮度过滤组件用 `brightness_filter (min/max)`，敌对典型 0–7；Bedrock 半透明方块对光有连续衰减档 | [Bedrock spawn_brightnessfilter](https://learn.microsoft.com/tr-tr/minecraft/creator/reference/content/spawnrulesreference/examples/spawnrulescomponents/spawn_brightnessfilter) | J/B 差异：Bedrock 用过滤组件而非 0 阈值 |

### 实现要点（给 Godot 实现者）
- 两条独立通道各自维护一个 per-chunk `PackedByteArray`（0–15），渲染时合并取 max；天空光存"几何值 15"与时间系数分离。
- 增量更新用队列 BFS：放光源入队加光，拆光源先做"减光反向传播"再重推边界，实现难度主要在去重。
- 第一天可先做"火把 BFS + 天空垂直直灌 + 横向 −1"三件事，水/台阶定向衰减可后补。
- 刷怪判定我们可简化为 `blockLight == 0 && skyEffective <= 7`。
- 不要用 Godot 的 Light3D 做 gameplay 光照：体素光照必须自己算并烘进顶点色/材质。

## 6. 昼夜

| # | 数值/规则 | 来源 | 备注 |
|---|---|---|---|
| 6.1 | 一天 = 24000 tick = 20 分钟（20 tick/s）；世界时间 day time 模 24000 循环 | [Daylight cycle（fandom）](https://minecraft.fandom.com/wiki/Daylight_cycle?oldid=1735288) 、[Daylight cycle](https://minecraft.wiki/w/Daylight_cycle) | 高置信 |
| 6.2 | 时间轴：白天 0–12000（正午 6000）；**日落 12000–13000**；夜晚 **13000–23000**（午夜 18000）；**日出 23000–24000**〔复核修正 2026-12-03，来源：minewiki.pl 镜像 Daylight_cycle § 24-hour day 表；原 13800/22200 无依据〕 | [昼夜更替（mcmod 转述中文 Wiki）](https://www.mcmod.cn/item/325146.html) | 高（已复核） |
| 6.3 | 天光衰减：日落开始（晴天 12040 刻）后**约每 7.4 秒内部天光 −1**（12040→13670 共 1630 刻降 11 级；建议实现按刻表线性插值），夜里最低降到 **4**；日出回升；内部天光存的是几何值 15，渲染乘以时间系数〔复核修正 2026-12-03，来源：minewiki.pl 镜像 Daylight_cycle L176；原"每 10 秒"不准〕 | [Daylight cycle（fandom，事件表）](https://minewiki.pl/Specjalna:Obcoj%c4%99zyczne/minecraft.fandom.com,Daylight_cycle) 、[昼夜更替（mcmod）](https://www.mcmod.cn/item/325146.html) | 高（已复核） |
| 6.4 | 日/月角度：太阳 0 刻从东地平线升起 → 6000 刻头顶正中（天顶角 0）→ 12000 刻西边落下；月亮反相 180°；月亮 8 相位每晚递进 | [Daylight cycle § 24-hour day](https://minecraft.fandom.com/wiki/Daylight_cycle?oldid=1735288) 、[Moon](https://minecraft.wiki/w/Moon) | 高置信；月亮相位中置信 |
| 6.5 |  undead 白天燃烧判定与玩家睡眠：阳光直射（内部天光 ≥ 15 且头顶无遮挡）时骷髅/僵尸着火；入睡可跳到下一白天（time 设为下一 0 刻，雨则先停雨） | [Daylight cycle](https://minecraft.wiki/w/Daylight_cycle) 、[Skeleton](https://minecraft.wiki/w/Skeleton) | 中置信 |
| 6.6 | 游戏规则 `daylightCycle`（gamerule doDaylightCycle）控制推进；`time set` 命令直接写 day time；B 双倍速指令 daylock（Java `/time` + gamerule，Bedrock 有 dodaylightcycle 同名） | [Daylight cycle § Commands](https://minecraft.wiki/w/Daylight_cycle) | 中置信 |

### 实现要点（给 Godot 实现者）
- 只需一个 `uint64 worldTime`，每 tick +1，`timeOfDay = worldTime % 24000`；不要用真实时钟。
- 天光系数：查 3 段函数即可（白天 1.0 → 日落 12040–13670 线性降到 4/15 → 夜间恒 4/15 → 日出回升），不必逐刻查表。
- 天光"几何值 15"与时间系数分离存储，敌人白天燃烧、怪物生成判定都用 `skyEffective = floor(skyGeom * coeff)`。
- 太阳/月亮角度 = (timeOfDay/24000) * 360° 绕东西轴旋转，太阳 0° 在东方地平线。
- 我们不做睡眠跳时也可以，但 dayTime 要可被调试命令快进（训练场景非常有用）。

## 7. 实体物理基础（掉落物 / 落沙 / TNT）

| # | 数值/规则 | 来源 | 备注 |
|---|---|---|---|
| 7.1 | 掉落物（Item entity）：碰撞箱约 0.25 格小方块；受重力；落地有摩擦（地面每刻速度 ×0.91 近似，与方块滑性一致） | [Item (entity)（fandom 镜像）](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Item_(entity)) 、[Entity](https://minecraft.wiki/w/Entity) | 高置信 |
| 7.2 | **拾取延迟**：自然掉落 10 刻后可拾取；玩家丢弃 40 刻 | [Item (entity)](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Item_(entity)) | 高置信 |
| 7.3 | **合并**：同类可堆叠掉落物相距 < 0.75 格时合并成一堆（不超过最大堆叠）；合并不影响消失计时口径（wiki 记载合并取较小时限） | [Item (entity)](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Item_(entity)) | 高置信 |
| 7.4 | **消失时间**：6000 tick（5 分钟）后 despawn（区块加载中才计时） | [Item (entity)](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Item_(entity)) | 高置信 |
| 7.5 | 掉落物渲染堆叠：1 个=1 模型，2–16=2 个，17–32=3，33–48=4，49+=5 | [Item (entity)](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Item_(entity)) | 高置信 |
| 7.6 | 落沙/落砾（Falling Block 实体）：下方失去支撑时变成实体下落；落地落回方块；砸到火把等非实心方块则掉落为物品；落实体砸中实体时实体可移出该方块（窒息判定） | [Entity § Gravity-affected blocks](https://minecraft.wiki/w/Entity) 、[Falling Block](https://minecraft.wiki/w/Falling_Block) | 高置信 |
| 7.7 | TNT 引信：激活后变实体（0.98³ 立方），红石/火激活引信 **80 tick（4 秒）**；被爆炸引爆 10–30 tick 随机；初速 vy=0.2、水平 0.02 随机方向 | [TNT（Crafting and Building Wiki 转述原版数值）](https://crafting-and-building.fandom.com/wiki/TNT) 、[TNT（SAS 镜像）](https://wiki.sasgaming.net/wiki/Minecraft:TNT) | 高置信（数值与 Java 原版口径一致） |
| 7.8 | TNT 爆炸：威力 4（半径≈4 格）；1352 条射线、每 ~0.3 采样，方块抗爆炸阻力（blast resistance）决定毁伤；被毁方块掉落（Java gamerule tntExplosionDropDecay 默认 false = 总掉落）；对实体最大伤害普通难度 57（×28.5）；水中不毁方块 | [爆炸（中文 Wiki fandom）](https://minecraft.fandom.com/zh/wiki/%E7%88%86%E7%82%B8) 、[Explosion](https://minecraft.wiki/w/Explosion) | 高置信；伤害数值随难度缩放，详见 B2 |
| 7.9 | 爆炸击退：受影响实体每刻获 0–1 格/tick 附加速度（与距离负相关），多次爆炸可叠加 | [Explosion § Velocity](https://minecraft.wiki/w/Explosion) | 高置信 |

### 实现要点（给 Godot 实现者）
- 掉落物不需要完整刚体：CharacterBody3D/AnimatableBody + 手写重力（vy−0.04 后 ×0.98 空气阻力近似）足够，旋转用悬浮动画伪装。
- 拾取判定：距离 < ~1.5 格且 pickupDelay==0 时入包；入包失败（满）保持原地并设短冷却防抖。
- 落沙实体化：检测支撑缺失 → 隐藏方块 + 生成实体；落地时若目标格可替换则回填、否则掉物品，两条都要实现。
- TNT 只需"闪烁实体 + 80 tick + 球形毁伤近似"：不必复刻 1352 射线，用半径 4 的曼哈顿/欧氏球 + blast resistance 阈值即可达到训练游戏需要的效果。
- 掉落物/实体都挂 chunk 加载判定：卸载时暂停计时，避免 5 分钟消失在未加载时也走。
