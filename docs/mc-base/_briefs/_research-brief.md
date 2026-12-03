# 第二层调研简报（内部工作文件）

> 三份调研共同口径。工作目录 `E:\my-craft-demo-godot-reset`。**纪律：一次只发一个工具调用；先写出全部章节骨架并落盘，每完成一节立刻更新（运行时偶有中断）；每条事实附来源 URL；只看搜索摘要未打开页面的标"中/低置信"。**

## A · 现成方案盘点（输出 `docs/mc-base/existing-solutions-research.md`，≤ 220 行）

PO 原则："能拿过来就不自己创建；能搜到已存在的方案就不自己想办法，除非那个方案不靠谱。" 项目自用不发布（版权不作否决理由）。

**硬门槛（任一不满足即"弃"或"只借算法"）**：Godot **4.7.2**；Web 导出**单线程**（无 Thread / WorkerThreadPool 真并行 / GDExtension 预编译不含 Web）；**GDScript**（不能依赖 C#）；**Compatibility 渲染器**。

盘点面（每面至少 3 个候选，GitHub / 官方文档为准）：
1. **Godot 体素框架/插件**：Zylann godot_voxel、Voxel Gems（SerenityResearch）、以及其他 Godot 4 体素引擎/地形插件——逐个判：许可证、最近活跃（2025–2026 有无提交）、4.7 兼容、**Web 单线程能否跑**、是否纯 GDScript、提供什么（生成/网格化/光照/流式/编辑）。
2. **Godot 的开源 Minecraft 克隆/教程项目**（搜 "godot 4 minecraft clone" / "godot voxel minecraft"）：可借鉴的网格化/流式/物理/HUD 实现与许可证。
3. **Godot 4 的 MC 风格 HUD/背包/合成 UI 插件**。
4. **原版数据镜像**：`misode/mc-meta`（每版本原版数据：recipes / loot_tables / blocks / tags / registries）、`PrismarineJS/minecraft-data`（blocks 硬度/工具、items、foods、recipes）、其他（如 vanilla 数据生成器说明）——判：覆盖面、格式、版本新鲜度（1.21.x）、许可证、体积、GDScript 直接吃 JSON 的可行性。
5. **原版资产镜像**：`InventivetalentDev/minecraft-assets` 等按版本提取的贴图/模型/音效/语言文件仓库——判：目录结构、各子集体积（textures/block、textures/item、textures/gui、sounds）、按需拉取方式（本机网络 ~60 KB/s，必须可分片下载）。
6. **可借算法的开源克隆**（只借代码思路不借资产）：Minetest/Luanti、ClassiCube、Craft 等——各在哪块（光照/流体/挖掘公式/网格化）值得参考。

输出结构：候选总表（名称 | 提供什么 | 许可证 | 活跃 | Web 单线程 | 纯 GDScript | 结论 用/改/弃/借算法 | 理由）→ 按需求的推荐（体素引擎、网格化、光照、HUD、数据表、资产、算法参考）→ **拉取计划**（要下什么、体积、分片顺序）→ 风险与 Spike（如"某框架声称支持 Web 但需实测"）。

## B · MC 正典行为表（Java 版 1.21.x 为准；来源 Minecraft Wiki `minecraft.wiki.fandom.com` / `minecraft.wiki`）

输出两张表，每条：数值/规则 | 来源 URL | 备注（Java vs Bedrock 差异一句话，如有）。公式写成伪代码。

**B1 → `docs/mc-base/mc-canonical-behaviors-1-world.md`（≤ 240 行）**：玩家物理（碰撞箱/眼高/步行/疾跑/潜行速度、跳跃初速与重力阻力、游泳、梯子、自动上台阶、触及距离、坠落伤害、潜行边缘保护）· 挖掘（硬度语义、破坏时间公式与工具速度表、 Harvest Level 要求、立即破坏阈值、刻步进）· 放置（面贴合、不可放进玩家、可替换方块、需支撑方块、朝向规则、邻居更新）· 流体（水/岩浆水位 0–7、扩散距离、更新间隔、源头生成规则、流向、水岩浆交互、溺水/游泳物理、岩浆伤害）· 光照（0–15、不透明度表、天空光直灌与横向衰减、方块光 BFS、发光方块表、对刷怪阈值）· 昼夜（24000 tick 时间轴、日夜分界、天光随时间衰减表、日月角度）· 实体物理基础（掉落物重力/合并/拾取延迟/消失时间、落沙实体、TNT 引信与爆炸）。

**B2 → `docs/mc-base/mc-canonical-behaviors-2-survival.md`（≤ 240 行）**：生命（20 点、自然回复条件与代价、各伤害来源数值、饥饿伤害、死亡掉落与重生）· 饥饿（20 点 + 饱和 + 疲劳机制全表：各动作疲劳值、疲劳≥4 的处理、饥饿 0 的效果）· 食物表（饱食度/饱和度、进食时间、进食减速）· 物品栏（36 格、堆叠上限、右键拆半/单放/shift/丢弃、UI 布局：背包 2×2 / 工作台 3×3 / 熔炉 3 槽 / 箱子 27）· 合成（有序/无序匹配规则、镜像、原版配方总数、"第一天"核心配方清单）· 熔炉（烧炼 200 tick、燃料值表、燃料消耗逻辑、经验）· 工具与盔甲（材质阶：耐久/速度/采掘等级/攻击力/附魔能力；剑伤害与攻击冷却；盔甲点数/韧性/减伤公式）· 掉落（第一天链路的方块掉落表、树叶掉率、燧石、矿石掉落）。
