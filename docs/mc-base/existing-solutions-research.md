# 现成方案盘点 — Godot 4 体素 MC 风格游戏（A 节）

> 口径见 `_briefs/_research-brief.md`。硬门槛：Godot **4.7.2** · Web 导出**单线程**（无 Thread/WorkerThreadPool 真并行、GDExtension 预编译不含 Web）· **纯 GDScript**（不依赖 C#）· **Compatibility** 渲染器。
> 项目自用不发布，版权不作否决理由。PO 原则：能拿就不造。
> 置信标注：**高** = 已打开页面/仓库正文核实；**中** = 仅看搜索摘要或 README 摘录；**低** = 推断。
> 网络 ~60 KB/s：所有拉取均需可分片、可后台，见 §3。

## 0. 结论速览

1. **体素引擎/网格化/光照：全部自写（纯 GDScript）**，没有现成框架同时满足 Web 单线程 + 纯 GDScript + 4.7；只借算法（Zylann 格式规格、Voxly-Core 贪婪网格化、Luanti/ClassiCube 光照）。Voxel Gems 未能定位仓库。
2. **HUD/背包：用 Wyvernbox（改 MC 皮肤）或 Inventory Example（作骨架）**，合成匹配自写；两者 MIT、纯 GDScript（4.7.2 Web 实测列为 Spike）。
3. **数据表：minecraft-data `pc/1.21.4`（3.3 MB）+ client.jar 内 `data/`**；mc-meta / minecraft-assets 仓库内容重复且 > 50 MB，弃。注意 1.21 起目录为单数 `recipe/`、`loot_table/`、`tags/block/`。
4. **资产：client.jar（27.0 MB，贴图仅 2.12 MB）+ 资产索引 19 子集**（音效排除 music/records 后 ~58 MB；`zh_cn.json` 573 KB），全部走官方 CDN 单文件/逐对象下载，天然分片。
5. **实体/动画：bedrock-samples 官方 geo/animation JSON → GDScript 直烘 ArrayMesh**；Java 模型用 JsonEM 导出校正；AI 走 Bedrock `behavior.*` 优先级数据 + 自写 goal 选择器（mobs_redo/Beehave 借思路）。
6. **拉取总量**：核心 ~34 MB（≈10 min）/ 完整 ~76 MB（≈21 min）/ 含扩展音效 ~113 MB（≈32 min）；详见 §3。
7. **最需 Spike 的三件事**：① Web 单线程下 GDScript 网格化+光照 BFS 的每帧预算与插件可加载性；② bedrock-samples 实际体积与"JSON → ArrayMesh → AnimationPlayer"管线保真度；③ 原版 JSON 在 GDScript/Web 的解析耗时与预烘范围。

## 1. 候选总表

### 1.1 Godot 体素框架/插件

> 环境说明：本次调研 **github.com / raw.githubusercontent.com / cdn.jsdelivr.net 均不可达**（fetch failed），GitHub 仓库内容通过 `data.jsdelivr.com` 的文件清单端点核实结构，其余依赖搜索摘要，已逐条标置信。
> Web 单线程底线（高置信）：Godot 4.3+ 支持单线程 Web 导出，"不能用线程、性能较差"；Web 上渲染器固定为 Compatibility（WebGL 2），C# 不能导出 Web（4.7.2 仍如此）。来源：[Exporting for the Web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)、[Web Export in Godot 4.3+](https://github.com/jame581/godotprompter/blob/b24a33b742887c8001e9f7e35ce7db7c3f65a957/skills/web-export/SKILL.md)。

| 名称 | 提供什么 | 许可证 | 活跃 | Web 单线程 | 纯 GDScript | 结论 | 理由 |
|---|---|---|---|---|---|---|---|
| [Zylann/godot_voxel（Voxel Tools）](https://voxel-tools.readthedocs.io/en/latest/getting_the_module/) | C++ 模块 + GDExtension：块状/平滑地形、流式、编辑、生成器图、序列化（region/SQLite）、BoxMover、AStar | MIT | **高**（2026-10-01 仍有提交；90 天 30 commits，[deps.dev](https://deps.dev/project/github/zylann%2fgodot_voxel)）；1.7 版 2026-08 | **否**：GDExtension 平台表只有 Win/Linux/mac/iOS/Android，无 Web（高置信，官方文档）；模块版"需要线程"且需自建导出模板；[#442](https://github.com/Zylann/godot_voxel/issues/442) 称 WebAssembly "低优先级" | 否（C++） | **弃 / 借算法** | 硬门槛三项全踩。可借：`VoxelMesherBlocky` 的面剔除思路、block_format/region_format 规格文档（[specs](https://voxel-tools.readthedocs.io/en/latest/specs/block_format_v4/)）做存档格式参考 |
| Voxel Gems（SerenityResearch） | 简报点名；**未能定位仓库** | ? | ? | ? | ? | **待核实（低置信）** | 三种命名 `VoxelGems`/`voxel-gems`/`Voxel-Gems` 在 [jsdelivr GH API](https://data.jsdelivr.com/v1/package/gh/SerenityResearch/voxel-gems) 均 404，搜索引擎无命中。需人工给出准确 URL 后补查 Web 声明 |
| [ClarkThyLord/Voxly-Core](https://godotassetlibrary.com/asset/zFs3M9/voxly-core) | 体素**模型**编辑器与运行时：VoxelSet/VoxelModel3D、笔刷、MagicaVoxel 导入、GDScript 贪婪网格化、图集贴图 | MIT（高置信，仓库 LICENSE 1073 B） | 中（v1.0.0，资产库 2026-09-28 更新；Godot **4.6+**） | **是**（全 `.gd`，无 .gdextension，高置信） | **是** | **借** | 定位是"体素物件/角色/道具"，不是地形流式引擎；其 `voxel_mesher_gdscript.gd`（23 KB）与 `shaders/greedy_meshing_textured.gdshader` 可作纯 GDScript 贪婪网格化参考（文件清单见 [jsdelivr](https://data.jsdelivr.com/v1/package/gh/ClarkThyLord/Voxly-Core@master/flat)） |
| [ClarkThyLord/Voxel-Core](https://github.com/ClarkThyLord/Voxel-Core)（前身） | 同上，Godot **3.x** 版 | MIT | 低（2024-05 后无提交） | 声称"Runs anywhere Godot does (desktop, web, mobile)"（中置信，README 摘录） | 是 | **弃** | 仅 Godot 3，4.7 不可用；思路已被 Voxly-Core 继承 |
| [javier-adrian/voxel-gds](https://github.com/javier-adrian/voxel-gds) | GDScript 体素引擎（terrain/clone 关键词） | MIT | 低（2024-05 后无提交） | 理论是（GDScript） | 是 | **弃** | 两年无维护，无法确认 4.7 兼容；价值低于 Voxly-Core |
| [venitstudios/godot-voxelspace](https://codeberg.org/venitstudios/godot-voxelspace) | Voxel Space（Comanche 式高度图渲染）而非方块世界 | 见仓库 LICENSE（未读） | 低（2 commits，2026-02） | **是**：`export_presets.cfg` 含 Web 预设 `thread_support=false`（高置信） | 是（95.8%） | **弃** | 非 MC 方块地形；仅 2 次提交；可作"GDScript 项目 Web 单线程导出预设"的样例 |

### 1.2 Godot 4 开源 Minecraft 克隆/教程项目

| 名称 | 提供什么 | 许可证 | 活跃 | Web 单线程 | 纯 GDScript | 结论 | 理由 |
|---|---|---|---|---|---|---|---|
| [Zylann/voxelgame](https://github.com/Zylann/voxelgame) | MC 风格玩法原型：角色控制器、放置/破坏交互、随机刻、水、方块/物品定义、HUD、多人同步；**地形依赖 godot_voxel 模块** | MIT（LICENSE.md 1088 B，高置信） | 中（2025-12 更新，769★） | 否（需模块） | 部分（玩法脚本是 `.gd`） | **借** | 可借的纯 GDScript 片段：`project/blocky_game/player/character_controller.gd`(3.5 KB)、`avatar_interaction.gd`(5.2 KB)、`random_ticks.gd`(2.7 KB)、`water.gd`(2.8 KB)、`blocks/blocks.gd`(6.3 KB)；文件清单见 [jsdelivr](https://data.jsdelivr.com/v1/package/gh/Zylann/voxelgame@master/flat) |
| [MiniDigger/Godotcraft](https://github.com/MiniDigger/Godotcraft) | 真 MC 协议**客户端**（连原版服务器）：数据包、区块调色板解析、区块渲染、控制台 | MIT（LICENSE 1076 B） | 中（2026-10 更新，59★） | **否**（C#） | **否**（`.cs` + `.csproj`） | **弃** | 硬门槛（C# 不能导出 Web，非 GDScript）；仅 `scripts/world/palette/*.cs` 的调色板思路可参考（[jsdelivr 清单](https://data.jsdelivr.com/v1/package/gh/MiniDigger/Godotcraft@master/flat)） |
| [Flockbay "Voxel Sandbox" 模板](https://flockbay.com/templates/godot-voxel-game-template/) | Godot 4 GDScript 生存沙盒：流式体素世界+生物群系、挖掘/建造、合成/农耕、夜间围攻；声称 MIT、60 fps | MIT（中置信，页面自述） | 中（2026-10 页面更新） | 未声明（**需 Spike**） | 是（自述） | **待核实（中置信）** | 需安装 Flockbay 闭源桌面应用才能拿到工程，未见独立 Git 仓库；若可导出则是最接近"整套拿来"的候选 |
| [Griiimon/2d-mining-sandbox](https://github.com/griiimon/2d-mining-sandbox) | 2D 泰拉瑞亚式社区教学工程：挖掘、物品、合成、UI | GPL-3.0 | 低（2025-04 后无提交，23★） | 理论是 | 是 | **借（UI/数据结构思路）** | 2D 不合需求，但背包/合成/热键栏的 GDScript 组织方式可借鉴；GPL 不影响"只借思路" |
| [xen-42/Minecraft-Clone](https://repos.ecosyste.ms/topics/godotengine3) | GDScript MC 克隆 | ? | 低 | — | 是 | **弃** | Godot 3.x（topic `godotengine3`），4.7 不可用 |
| [thedivergentai · godot-genre-sandbox](https://github.com/thedivergentai/Game-Dev-Agentic-Skills/blob/main/skills/godot-genre-sandbox/SKILL.md) | 非工程、是 GDScript 模式集：`MultiMeshInstance3D`+贪婪网格化、`RenderingServer` 直提 mesh、脏区块批处理、RLE 存档、放置校验 | 未标注 | 中（2026-02 更新） | 是（纯 GDScript 模式） | 是 | **借** | 模式与反模式清单可直接作为实现约束（"只重建脏区块"、"不要每帧更新 MultiMesh"、"网格量化 O(1) 放置"） |

### 1.3 MC 风格 HUD/背包/合成 UI 插件

> 来源：Godot 资产库 API `filter=inventory&godot_version=4.0`（共 7 条，2026-12 查询）。全部标 MIT；"纯 GDScript"为推断（中置信：资产库条目未列 GDExtension，Wyvernbox 自述为 GDScript addon）。

| 名称 | 提供什么 | 许可证 | 活跃 | Web 单线程 | 纯 GDScript | 结论 | 理由 |
|---|---|---|---|---|---|---|---|
| [Wyvernbox](https://github.com/don-tnowe/godot-wyvernbox-inventory)（[资产页](https://godotengine.org/asset-library/asset/1919)） | 4 种背包类型、堆叠、Shift 快速转移、**合成（含替代材料/随机产物）**、装备槽、2D/3D 掉落物、物品过滤、自动存档、拖拽 | MIT | **高**（v1.3.14，2025-06，25 个版本；[更新日志页](https://godotengine.org/asset-library/asset/edit/11161)） | 是（GDScript，理论） | 是 | **用/改** | 功能最全且带合成；需改：默认 ARPG 风格 UI → MC 2×2/3×3 网格与热键栏皮肤；4.7 兼容需 Spike |
| [Inventory Example（hajster）](https://godotengine.org/asset-library/asset/3824) | 拖拽、堆叠、盔甲专用槽、物品 Resource、**"minecraft-styled" 简单合成** | MIT | 中（v1.2，Godot 4.3，2025-04） | 是 | 是 | **用（作骨架）** | 定位就是 MC 风格模板，体量小易改；合成只是"简单"版，有序/镜像匹配需自补 |
| [GBIS-Grid Base Inventory System](https://godotengine.org/asset-library/asset/4128) | 网格背包（俄罗斯方块式占地）、拖拽 | MIT | 中（v2.2.1，2025-08） | 是 | 是 | **弃** | 泰拉瑞亚式占地网格，与 MC 的 1 格 1 槽/堆叠模型不同，改造成本高于收益 |
| [Inventory Forge](https://github.com/Menkos/inventory-forge)（[资产页](https://godotengine.org/asset-library/asset/4645)） | 可视化物品数据库编辑器 + 多语言，RPG 向 | MIT | 中（v1.2.0，2026-01，22★） | 是 | 是 | **借** | 物品 Resource 数据模型与编辑器可参考；合成/HUD 非其重点 |
| [Modular Inventory](https://codeberg.org/alvlp/modular-inventory)（[资产页](https://godotengine.org/asset-library/asset/5186)） | 模块化背包 | MIT | 中（v2.0.0，2026-06） | 是 | 是 | **待核实** | 功能描述未读（仅资产库条目）；备选 |
| [Inventory（thunderplugins）](https://github.com/thunderplugins/inventory-for-godot-4)（[资产页](https://godotengine.org/asset-library/asset/4155)） | 通用背包 | MIT | 中（v1.0.0，2025-11） | 是 | 是 | **待核实** | 首版，备选 |

### 1.4 原版数据镜像（recipes / loot / blocks / tags）

> **关键核实（高置信，本机实测）**：1.21.x 的原版数据**就在 client.jar 里**（`data/minecraft/**`），且 1.21 起目录名已改**单数**：`recipe/`、`loot_table/`、`tags/block/`、`tags/item/`（简报示例 `recipes/` 是 1.20 及以前的写法；[改名清单](https://www.planetminecraft.com/forums/minecraft/datapacks/how-can-i-get-my-data-packs-to-work-in-1-21-685861/)）。
> 1.21.4 client.jar（sha1 `a7e5a602…`，27.0 MB）解压统计：`data/minecraft/recipe/` **1,370 文件/345 KB**；`loot_table/` 1,237/1.10 MB（其中 `blocks/` **1,015/657 KB**，另有 chests 29、gameplay 18、entities 16、shearing 18、spawners 5）；`tags/` 562/137 KB（`block/` ~215、`item/` ~170、`fluid/` 2、`entity_type/` ~40）；`advancement/` 1,481/1.06 MB（含 `recipes/` 解锁进度 = "第一天配方"现成清单）。来源：[piston-meta 1.21.4.json](https://piston-meta.mojang.com/v1/packages/256c9d8059c0430ad426016ec35858e6ad90436f/1.21.4.json)。

| 名称 | 覆盖面与格式 | 版本新鲜度 | 许可证 | 体积 | GDScript 吃 JSON | 结论 | 理由 |
|---|---|---|---|---|---|---|---|
| **官方 client.jar（piston-data）** | 原版数据包全量（recipe/loot_table/tags/advancement/blockstates…）+ 模型 + 贴图 + `en_us.json`；标准 JSON | 跟 Mojang 发行同步（当前最新 26.3） | Mojang EULA（项目自用不发布） | 27.0 MB 一次下载 | 是（直接 `JSON.parse_string`） | **用** | 权威、单文件、可断点续传；不需要任何第三方镜像就能拿到 §1.4/§1.5 全部内容 |
| [misode/mc-meta](https://github.com/misode/mc-meta) | 每版本一个分支，内容 = 数据生成器输出（与 jar 内 `data/` 同源）+ `version.json`；配套 [mcmeta `summary` 分支](https://github.com/misode/mcmeta) 给 registries 计数与 blocks 报告 | 高（每快照更新） | 未标注（数据归 Mojang） | 单分支 > 50 MB（jsdelivr 403/404，[探测](https://data.jsdelivr.com/v1/package/gh/misode/mc-meta@1.21.4/flat)） | 是 | **弃（改为 jar）** | 内容与 jar 重复；整分支克隆历史过重。仅当需要 `reports/blocks.json`（方块属性报表）时做 sparse checkout |
| [PrismarineJS/minecraft-data](https://github.com/PrismarineJS/minecraft-data)（npm `minecraft-data@3.117.0`） | **加工后**的单文件表：`blocks.json`(790 KB，硬度/工具/掉落/碰撞)、`items.json`(171 KB)、`recipes.json`(376 KB)、`foods.json`(8.5 KB)、`entities.json`(82 KB)、`blockCollisionShapes.json`(1.75 MB)、`enchantments/effects/materials/particles/sounds/tints` | 高（覆盖 1.21.1/1.21.3/1.21.4/1.21.5…1.21.11/26.1） | MIT | `data/pc/1.21.4/` 18 文件共 4.1 MB（去掉 protocol 262 KB + proto.yml 99 KB + language 442 KB 后 **3.3 MB**） | 是（JSON；`JSON.parse` 后按 id 索引） | **用** | 已把"挖掘公式需要的 hardness/tool/tier"整理成一张表，省去从 loot_table/recipe 反推；[文件清单实测](https://unpkg.com/minecraft-data@3.117.0/minecraft-data/data/pc/1.21.4/?meta) |
| [InventivetalentDev/minecraft-assets](https://github.com/InventivetalentDev/minecraft-assets) | 见 §1.5（只含 assets，无 data） | 高 | 未标注 | > 50 MB/分支 | — | **弃（改为 jar）** | 同上，jar 已含 assets |
| Mojang 官方映射 `client.txt`（10.3 MB，[1.21.4.json](https://piston-meta.mojang.com/v1/packages/256c9d8059c0430ad426016ec35858e6ad90436f/1.21.4.json) 内 `client_mappings`） | 混淆→可读类名：实体模型类（`*Model`/`LayerDefinitions`）、AI goal 类名（`*Goal`） | 跟版本 | Mojang | 10.3 MB | 否（文本） | **借** | 做实体/AI 时对照类名的唯一官方来源；只借"结构名"，不反编译 |

**GDScript 直接吃 JSON 的可行性**：`JSON.parse_string` 在 Web 单线程可用，但 `blockCollisionShapes.json` 1.75 MB 的解析耗时会卡帧 → 建议**离线预处理**（Node/Python 脚本把三张表合并成一份精简 JSON 或 Godot `.tres`，只保留项目用到的字段），运行时只读小表。见 §4 Spike-3。

### 1.5 原版资产镜像（贴图/模型/音效/语言）

> **关键核实（高置信，本机实测）**：贴图/模型/blockstates/`items/` 定义都在 **client.jar**（27.0 MB）；**音效与中文语言文件不在 jar 里**，在资产索引 `19`（[index](https://piston-meta.mojang.com/v1/packages/6fc29083938965cb8374a1362f1d3be7c95b94c1/19.json)，4,041 对象/406 MB），每个对象可从 `https://resources.download.minecraft.net/<hash前两位>/<hash>` 单独下载 —— 天然可分片。

| 名称 | 目录结构 | 版本 | 许可证 | 体积（1.21.4 实测） | 分片方式 | 结论 | 理由 |
|---|---|---|---|---|---|---|---|
| **官方 client.jar** | `assets/minecraft/{blockstates,models,items,textures,lang,atlases,equipment,particles,font,shaders}` | 最新 | Mojang EULA | 27.0 MB；`textures/` **3,297 文件/2.12 MB**（block 1,088/310 KB · item 644/137 KB · gui 545/905 KB · entity 561/422 KB · painting 51/160 KB · particle 241/31 KB · environment 6/21 KB · colormap 2/20 KB）；`models/` 3,289/967 KB（block 2,213 · item 1,076）；`blockstates/` 1,097/928 KB；`items/` 1,385/292 KB；`lang/en_us.json` 442 KB | 单文件 `curl -C -` 断点续传 | **用** | 贴图总共才 2 MB，整包最省事 |
| **官方资产索引 19（sounds/lang）** | `minecraft/sounds/<子目录>/*.ogg`、`minecraft/lang/*.json`、`minecraft/sounds.json`(529 KB，音效事件定义) | 1.21.4 | Mojang EULA | sounds 3,855 文件/**302 MB**：music 60/214 MB · records 19/28 MB · **mob 1,532/20.1 MB · ambient 188/16.8 MB · block 1,343/15.2 MB** · item 234/2.8 MB · entity 241/2.3 MB · liquid 24/0.5 MB · step 59/0.4 MB · ui 16/0.3 MB · dig 36/0.2 MB；lang 144/89 MB（`zh_cn.json` 573 KB） | 按对象逐个下载（哈希路径），按子目录分片 | **用（只取子集）** | 排除 music/records 后音效仅 **~58 MB**；先拉 `block/`+`step/`+`dig/`+`ui/`+`liquid/`（~16 MB）就能覆盖挖掘/放置/脚步/UI |
| [InventivetalentDev/minecraft-assets](https://github.com/InventivetalentDev/minecraft-assets) | 每版本分支，从 jar 抽出的 `assets/minecraft/**`（不含音效对象） | 高 | 未标注 | > 50 MB/分支（[jsdelivr 403](https://data.jsdelivr.com/v1/package/gh/InventivetalentDev/minecraft-assets@1.21.4/flat)） | git sparse checkout | **弃（改为 jar）** | 与 jar 内容重复，且多一层镜像延迟 |
| [Mojang/bedrock-samples](https://github.com/Mojang/bedrock-samples) | `resource_pack/{models/entity/*.geo.json, animations/*.animation.json, animation_controllers/, entity/*.entity.json, textures/entity/}` + `behavior_pack/entities/*.entity.json` | `main`=最新正式版，`preview`=每周预览；releases 页有按版本 zip（[MS Learn](https://learn.microsoft.com/zh-hk/minecraft/creator/documents/moreinfosources?view=minecraft-bedrock-experimental)） | 仓库自带 License Agreement（**需读原文**，低置信） | > 50 MB（[jsdelivr 403](https://data.jsdelivr.com/v1/package/gh/Mojang/bedrock-samples@main/flat)）；所需 JSON 子集估计 5–15 MB（**Spike**） | sparse checkout 三个目录 | **用（实体几何/动画）** | 唯一官方、按版本的 Bedrock 几何+动画镜像，见 §1.7 |
| [misode/mcmeta `assets` 相关分支](https://github.com/misode/mcmeta) | 处理后的资产索引/版本历史 | 高 | 未标注 | summary 分支 > 50 MB | — | **弃** | 本项目不需要资产历史 |
### 1.6 可借算法的开源克隆（只借思路不借资产）

| 名称 | 值得参考的块 | 语言 | 许可证 | 结论 | 理由 |
|---|---|---|---|---|---|
| [Luanti（原 Minetest）](https://github.com/luanti-org/luanti) | **光照**：`src/light.cpp` 天光直灌 + 方块光 BFS 传播（与 MC 同构）；**流体**：`src/liquid.cpp` 0–7 水位、源头生成、流向；**网格化**：`src/mapblock_mesh_generator.cpp` 面剔除 + 合并 | C++（游戏层 Lua） | LGPL-2.1+（引擎） | **借算法** | 光照/流体两块与 B 节需求一一对应，代码短、注释多，是最易读的参考实现 |
| [VoxeLiberty（原 MineClone2）](https://content.luanti.org/packages/Wuzzy/mineclone2/) | 在 Luanti 里**用 Lua 复刻 MC 生存机制**：饥饿/疲劳、工具阶与挖掘速度、合成（有序/无序/镜像）、熔炉、掉落表 | Lua | GPL-3.0（代码） | **借算法** | 把 B2 节的正典数值"落成代码"的现成对照，便于校验我们自己的表（中置信：未读源码，仅知项目定位） |
| [TenPlus1/mobs_redo](https://github.com/tenplus1/mobs_redo) | 生物 AI 状态机：`attack / runaway / follow / walk / stand`，带视距、冷却、群体召唤；Lua 约 1 份文件 | Lua | MIT | **借算法** | 结构简单，可一对一翻成 GDScript 的 goal 选择器（见 §1.7d） |
| [ClassiCube](https://github.com/ClassiCube/ClassiCube) | **玩家物理**（`src/Physics.c`：AABB 扫掠、自动上台阶、水中阻力）；**光照**（`src/Lighting.c`：天光高度图 + 方块光 BFS）；脏区块批处理；**已有 Web 构建** | C | MIT | **借算法** | 代码极紧凑，物理与光照的实现思路与 MC 经典版一致；Web 版证明"纯软件光照+网格"在浏览器可行 |
| [fogleman/Craft](https://github.com/fogleman/Craft) | 贪婪网格化（合并同材质面）与区块列表渲染；极简 | C | MIT | **借算法** | 贪婪网格化最短可读版本，适合做 GDScript 版的对照 |
| [Pumpkin-MC/Pumpkin](https://github.com/Pumpkin-MC/Pumpkin) | Rust 原版服务端：`assets/{blocks,items,entities,fluids,properties}.json` 等加工后数据表（[NOTICE](https://raw.githubusercontent.com/Pumpkin-MC/Pumpkin/HEAD/assets/NOTICE.md)） | Rust | MIT | **借（数据表备选）** | 另一套整理好的方块/物品/实体属性表，可作 minecraft-data 的交叉校验（中置信） |

### 1.7 原版实体/方块模型与动画：获取与 Godot 导入路径（PO 范围扩充）

> 结论先行：**几何 + 动画走 Bedrock 官方 JSON（Mojang/bedrock-samples），贴图走 Java client.jar 的 `textures/entity/`；Java 版实体模型不直接用**（它是代码定义，社区没有权威的 .bbmodel/glTF 转换仓库，中置信）。Godot 侧走"**JSON → GDScript 直烘 ArrayMesh**"，glTF 只是备选。

| 名称 | 提供什么 | 许可证 | 版本/完整度 | Godot 导入路径 | 结论 | 理由 |
|---|---|---|---|---|---|---|
| (a) [Mojang/bedrock-samples](https://github.com/Mojang/bedrock-samples) | `resource_pack/models/entity/*.geo.json`（bones+cubes，[schema](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/schemasreference/schemas/minecraftschema_geometry_1.19.30?view=minecraft-bedrock-stable)）、`animations/*.animation.json`（Molang 表达式）、`animation_controllers/*.animation_controllers.json`（状态→动画）、`entity/*.entity.json`（动画/贴图绑定） | 仓库 License Agreement（需读原文，低置信） | `main`/`preview` 双分支 + releases 按版本 zip（[MS Learn](https://learn.microsoft.com/zh-hk/minecraft/creator/documents/moreinfosources?view=minecraft-bedrock-experimental)）；**全量原版生物** | **直烘**：GDScript 读 geo.json → 每 bone 一个 `Node3D`（pivot/rotation）+ `ArrayMesh`（每 cube 8 顶点/6 面/UV `[u,v,size]`）→ 动画 JSON 的 rotation/position 关键帧与 Molang 表达式**离线采样为 AnimationPlayer 轨道** | **用** | 官方、数据驱动、按版本；无需运行 MC。注意 Bedrock 与 Java 模型有少量差异（中置信） |
| (a) 社区按版本镜像 | 未找到可信的"按版本 Bedrock 资源包"镜像（搜索无命中，中置信） | — | — | — | **弃** | 官方 releases 已满足按版本需求 |
| (b) [FoundationGames/jsonem](https://github.com/foundationgames/jsonem)（[Modrinth](https://modrinth.com/mod/jsonem)） | Fabric 模组：`dump_models=true` 可把**全部 Java 实体模型**导出为 JSON（bones/cubes），兼容 1.21.4 | MIT | 活跃（2026 更新） | 一次性导出后同 (a) 直烘 | **备（改）** | 需要跑一次 Fabric 客户端；作为"Bedrock 几何与 Java 不一致时"的校正源 |
| (b) [structura-render（PyPI）](https://pypi.org/project/structura-render/0.3.0/) | Python：走 blockstate→model→element 旋转→UV 管线渲染结构；含"每个原版实体的静态中性姿态模型"（到 26.2），可导出 **glTF/GLB** | 未核实 | 0.3.0（2026-09） | 生成 glTF → Godot 原生导入 | **借算法** | 其 blockstate/model 解析逻辑可借来做方块模型解析器；实体模型来源与授权需核实 |
| (c) [Godot glTF 原生导入](https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/importing_3d_scenes/available_formats.html) | `.gltf/.glb` 导入为场景，动画进 `AnimationPlayer`（Godot 4 原生；4.5 改过 glTF 导入默认值、4.7 改过 Import 默认值，见 [4.7 迁移](https://docs.godotengine.org/en/stable/tutorials/migrating/upgrading_to_godot_4.7.html)） | MIT | 4.7.2 | 走 ResourceImporterScene | **备** | 适合"先在 Blockbench/Blender 做好再导"的非原版物件；原版实体仍以 JSON 直烘为主 |
| (c) **Block model JSON 解析器**：规则简述 | `blockstates/<id>.json`：`variants{"facing=north": {"model": "...", "x":90}}` 或 `multipart{when/apply}`；`models/block/*.json`：`parent` 链（`block/cube_all → block/cube → block/block`）、`textures{particle,all,side,top}`、`elements[]{from,to,faces{uv,texture,rotation}}`；1.21.4 新增 `items/<id>.json`（物品模型定义 → `model` 类型） | — | 1.21.4：blockstates 1,097、models/block 2,213、models/item 1,076、items 1,385 | **自写 GDScript 解析器（~200 行）**，借 structura-render 的 parent 合并/UV 翻转逻辑 | **改** | 规则封闭且小；离线预烘成 `.tres` 更稳 |
| (d) [Bedrock AI 组件文档](https://github.com/microsoftdocs/minecraft-creator/blob/d02ef345/creator/Reference/Content/EntityReference/Examples/AIGoalList.md) + bedrock-samples `behavior_pack/entities/*.entity.json` | **优先级驱动的 goal 列表**（`minecraft:behavior.random_stroll/look_at_player/avoid_mob_type/melee_attack/…`，`priority` 小者先）；原版每只生物的 goal 配置就是数据 | CC-BY（文档）/ 仓库协议 | 跟版本 | 读 entity.json 的 `components.minecraft:behavior.*` → GDScript goal 对象表 | **借算法 + 用数据** | 直接拿到"原版每只生物有哪些 goal 及优先级"，比手抄 Wiki 可靠 |
| (d) [TenPlus1/mobs_redo](https://github.com/tenplus1/mobs_redo) / [bitbrain/beehave](https://github.com/bitbrain/beehave) | Lua 状态机式生物 AI；Beehave 是纯 GDScript 行为树（selector/sequence/decorator/blackboard，~45 文件，[文件清单](https://data.jsdelivr.com/v1/package/gh/bitbrain/beehave@main/flat)） | MIT / MIT | mobs_redo 活跃；Beehave Godot 4 | 选项 1：自写 `GoalSelector`（优先级表）；选项 2：Beehave 的 `Selector` 节点即优先级选择 | **改（以 Bedrock 数据驱动自写）** | 没找到 MC 专用的 GDScript goal 实现（中置信）；Beehave 可作基座但行为树与 MC 的"可中断优先级 goal"模型有差异 |

## 2. 按需求的推荐

| 需求 | 推荐 | 用/改/弃/借 | 要点 |
|---|---|---|---|
| 体素引擎 | **自写**（纯 GDScript 区块/流式/存档），借 Zylann 的格式规格与 genre-sandbox 的脏区块模式 | 弃框架 / 借算法 | 没有任何现成体素引擎同时满足"Web 单线程 + 纯 GDScript + 4.7"（§1.1）；流式必须分帧预算（无 Thread） |
| 网格化 | **自写面剔除网格化**（每面顶点带光照/AO → `COLOR`），借 Voxly-Core `voxel_mesher_gdscript.gd`、fogleman/Craft 的贪婪合并（仅在光照相同时合并） | 借 + 自写 | `ArrayMesh.add_surface_from_arrays` / `RenderingServer` 直提在 Web 可用；禁止每帧重建 |
| 光照 | **自写 MC 光照**（天光直灌 + 方块光 BFS，0–15），借 Luanti `light.cpp`、ClassiCube `Lighting.c` | 借算法 | Compatibility 渲染器不支持 VoxelGI/SDFGI（[文档](https://docs.godotengine.org/zh-tw/4.x/classes/class_voxelgi.html)），光照必须烘进顶点色/自定义 shader |
| HUD/背包/合成 | **Wyvernbox（改皮肤）** 或 **Inventory Example（作骨架）**；合成匹配规则自写并对照 VoxeLiberty | 用/改 | 两者均 MIT 纯 GDScript；MC 的 2×2/3×3 有序/无序/镜像匹配需自补 |
| 数据表 | **minecraft-data `pc/1.21.4`**（blocks/items/recipes/foods/entities）+ **client.jar 内 `data/`**（loot_table/tags/advancement 原文） | 用 | 离线预烘成精简表；mc-meta / minecraft-assets 仓库弃（内容重复、体积大） |
| 资产 | **client.jar**（贴图/模型/blockstates/items/en_us）+ **资产索引 19 子集**（音效 ~58 MB，排除 music/records；`zh_cn.json`） | 用 | 音效按对象哈希逐个下载，天然分片；贴图总共 2 MB |
| 实体/动画 | **bedrock-samples 几何+动画 JSON → GDScript 直烘 ArrayMesh**；JsonEM 作校正备选 | 用 / 改 | 优先级：官方数据 > 社区转换件；glTF 仅用于非原版物件 |
| 算法参考 | Luanti（光照/流体）、ClassiCube（物理/光照）、VoxeLiberty（生存数值）、mobs_redo（AI 状态机）、Bedrock `behavior.*`（goal 优先级数据） | 借算法 | 只借思路，不搬资产；许可证见 §1.6/§1.7 |

## 3. 拉取计划（可分片、可后台，~60 KB/s ≈ 3.6 MB/min）

> 原则：**能用官方 CDN 单文件就不用 git 仓库**；每片可断点续传（`curl -C -`）、可后台、互不依赖；先小后大。体积为 1.21.4 实测（高置信）。

| 片 | 内容 | 仓库与路径 | 体积估算 | 方式 | 顺序/备注 |
|---|---|---|---|---|---|
| S1 | 贴图/模型/数据全量 | piston-data `objects/a7e5a6024bfd3cd614625aa05629adf760020304/client.jar`（[1.21.4.json](https://piston-meta.mojang.com/v1/packages/256c9d8059c0430ad426016ec35858e6ad90436f/1.21.4.json)） | **27.0 MB（≈8 min）** | `curl -C -`，校验 sha1 | ① 第一片；解压只取 `assets/minecraft/{textures/block,textures/item,textures/gui,models,blockstates,items,lang/en_us.json}` 与 `data/minecraft/{recipe,loot_table,tags,advancement}`（合计 ≈ 6.6 MB） |
| S2 | 资产索引（音效/多语言清单） | piston-meta `packages/6fc29083938965cb8374a1362f1d3be7c95b94c1/19.json` | 465 KB（≈8 s） | curl | ② 生成 S5 的下载清单 |
| S3 | 中文字体语言文件 | `resources.download.minecraft.net/a8/9aca01fd0955d28441b062821040acb7233902`（= `minecraft/lang/zh_cn.json`） | 573 KB（≈10 s） | curl | ③ 物品/方块中文名 |
| S4 | 加工后数据表 | unpkg `minecraft-data@3.117.0/minecraft-data/data/pc/1.21.4/{blocks,items,recipes,foods,entities,blockCollisionShapes,enchantments,effects,materials,particles,tints,biomes}.json` | **3.3 MB（≈55 s，12 文件）** | 逐文件 curl（unpkg 直链） | ④ 可与 S1 并行；不取 protocol/proto.yml/language |
| S5a | 核心音效 | `minecraft/sounds/{block,step,dig,ui,liquid,item,entity}/**.ogg`（索引内 1,343+59+36+16+24+234+241 = 1,953 个对象） | **21.7 MB（≈6 min）** | 按索引逐对象下载（哈希路径），每对象 ~10 KB | ⑤ 挖掘/放置/脚步/UI/水 |
| S5b | 扩展音效（可延后） | `minecraft/sounds/{mob,ambient}/**.ogg`（1,532+188 个对象） | 36.9 MB（≈10 min） | 同上 | ⑦ **不要** music(214 MB)/records(28 MB) |
| S6 | 实体几何/动画/AI 数据 | `Mojang/bedrock-samples` sparse：`resource_pack/{models/entity,animations,animation_controllers,entity}` + `behavior_pack/entities` | 估 5–15 MB（**Spike 量测**；整仓 > 50 MB） | `git clone --filter=blob:none --depth 1 --sparse` + `sparse-checkout set …` | ⑥ 第 7 面；先量体积再决定是否全拉 |
| S7 | Godot 插件 | 资产库 [Wyvernbox 1919](https://godotengine.org/asset-library/asset/1919)、[Inventory Example 3824](https://godotengine.org/asset-library/asset/3824)、[Beehave](https://data.jsdelivr.com/v1/package/gh/bitbrain/beehave@main/flat)（~45 文件）、Voxly-Core `addons/voxly-core/classes/*.gd`（~100 KB） | 合计估 3–6 MB（≈1–2 min） | 资产库 zip / jsdelivr 单文件 | ⑧ 只取 MIT 插件；GBIS/Inventory Forge 不拉 |
| S8（可选） | 官方映射（类名对照） | piston-data `objects/0cf2a0b7f056da1a5a5dd99fc6dc752f33987150/client.txt` | 10.3 MB（≈3 min） | curl | ⑨ 仅做实体/AI 时对照类名 |
| — | mc-meta / minecraft-assets 仓库 | 见 §1.4/§1.5 | 各 > 50 MB | — | **不拉**（内容已在 S1） |

**总量**：核心（S1–S4 + S7）≈ **34 MB ≈ 10 min**；完整（+S5a 21.7 + S6 ~10 + S8 10.3）≈ **76 MB ≈ 21 min**；含 S5b 扩展音效 ≈ **113 MB ≈ 32 min**。

## 4. 风险与 Spike

- **Spike-1（最高优先）Web 单线程下纯 GDScript 的网格化/生成吞吐**：在 4.7.2 Web 导出（Compatibility）里测一个 16×16×16 区段"面剔除 + 顶点光照 + `ArrayMesh` 上传"的耗时，以及天光/方块光 BFS 的每帧预算；目标每帧 ≤ 4 ms 分片完成。同时实测 Wyvernbox / Inventory Example / Voxly-Core 在 4.7.2 Web 能否加载（"纯 GDScript 应该能"是推断，未实证）。来源：[Web 导出限制](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)。
- **Spike-2 实体管线**：量 S6 实际体积；用 `pig`/`zombie`/`player` 三个样本走通 `geo.json → ArrayMesh 直烘 → 动画 JSON（含 Molang 表达式）离线采样 → AnimationPlayer`；评估 Bedrock 与 Java 模型/动画差异是否可接受（必要时用 JsonEM 导出校正）。来源：[geometry schema](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/schemasreference/schemas/minecraftschema_geometry_1.19.30?view=minecraft-bedrock-stable)、[JsonEM](https://modrinth.com/mod/jsonem)。
- **Spike-3 原版 JSON 在 GDScript/Web 的加载成本**：`JSON.parse_string` 读 `blocks.json`(790 KB)+`recipes.json`(376 KB)+`blockCollisionShapes.json`(1.75 MB)+ jar 内 1,370 个 recipe 文件的耗时；据此决定离线预烘范围（精简 JSON / `.tres` / 二进制块）。
- **风险：无法核实的候选**。Voxel Gems（简报点名）三种仓库名均 404、搜索无命中；Flockbay 模板需装闭源桌面应用才能拿到工程——两者均标"待核实"，不纳入推荐。
- **风险：许可证**。bedrock-samples 为仓库自定义 License Agreement（未读原文）；mc-meta / minecraft-assets 未标注许可证（本项目自用不发布，不作否决理由，但不得再分发）。
- **风险：数据格式随版本漂移**。1.21 起目录改单数；1.21.2+ 配方原料改为 `"#tag"` 字符串、无序配方 `ingredients` 变二维（中置信，[misode 技术性更新日志](http://vanillalibrary.mcfpp.top/datapack-index/index/changelog.html)）；1.21.4 新增 `items/*.json` 物品模型定义。**锁定 1.21.4** 作为唯一数据版本，解析器只写这一版。
- **风险：Compatibility 渲染器能力**。无 VoxelGI/SDFGI/体积雾/SSR；最多有限数量的 OmniLight（Web 上更少）——发光方块的光必须走顶点色而非真实光源。
- **风险：音效体积与格式**。音效对象为 Ogg Vorbis，Godot 原生支持；但 3,855 个文件逐个下载在 60 KB/s 下开销主要在请求往返，建议并发 4–8 路。
