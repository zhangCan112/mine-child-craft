# 第二层 MC 引擎完备化路线图（对标 Minecraft Java 1.21.4）

> 日期：2026-12-12 · 作者：架构师（GLM-5.4）· 实施者：代码代理（GLM-5.3-Flash）· 基线 commit：`3149befb`（API `v0.1.13`）
> 口径：以 **2a `McEngine` 引擎机制完备**为主轴，**2b `VanillaPack` 原版验证与覆盖**为配套；对标 **Minecraft Java Edition 1.21.4 单人版**（排除多人联机与第三方 Mod 加载器）；优先走内部机制 / 钩子 / 事件 / `rule`，确需扩容统一收口进计划内的 **API v0.2**。

## 1. 基线快照（`3149befb`）

| 维度 | 基线实测 | 1.21.4 参照 |
|---|---|---|
| 公开 API 预算 | `N = 28/32` · `M = 180/180`（满） · `D = 56/56`（满） | 12 钩子 / 17 事件 / `rules.json` 192 键 |
| 方块定义 | 46 种（`cube:34, cross:11, box:1`；`variants:0`；流体 1 种） | ~1,070+ |
| 物品定义 | 83 种（食物 16 / 工具 16 / 可放 10） | ~1,380+ |
| 配方数据 | 1,013 条（shaped 655 / shapeless 277 / smelt 71 / fuel 10） | ~1,370+ |
| 实体定义 | 47 个（14 敌对 + 28 被动/中性/水生 + 分裂体/投射物） | ~85+ 生物 + ~25 非生物 |
| 世界生成 | 4 生成器（单平原 + 静水 + 煤矿 + 橡树） | 多群系 / 3D 洞穴 / 全矿脉 / 30+ 结构 / 3 维度 |
| 质量门禁 | T1–T10 + `bridge-parity` + `gdlint` + GUT 乱序门禁全绿 | — |

## 2. 14 域 58 项核心机制完备度统计

第 12 行 2026-12-21 改为当前实测（按红石计划的 46 行逐元件核对），其余各行仍是 2026-12-12 的基线数字，合计行没有重算。

| # | 能力域 | 项数 | 完备 | 部分 | 未做 | 2a 引擎核心缺口摘要 |
|---|---|---:|---:|---:|---:|---|
| 1 | 世界拓扑、存储与多维度 | 5 | 1 | 2 | 2 | 多维度（Layer）、区块群系存储、实体分块归属、计划刻持久化 |
| 2 | 方块网格渲染、模型与碰撞 | 6 | 1 | 2 | 3 | `custom`/`variants` 状态旋转渲染、非满块精确碰撞与 DDA、半透明通道、群系平滑着色、通用动画贴图、方块选中黑框 |
| 3 | 方块行为、流体与随机刻 | 6 | 1 | 2 | 3 | 动态流体模拟（水/岩浆）、随机刻引擎、完整邻居更新与 `side_*` 支撑、落沙/TNT 实体、非库存方块附加数据 |
| 4 | 光照、天空与天气 | 4 | 0 | 2 | 2 | 定向不透明度 + 增量减光 BFS、实体采体素光、日月相/星空/云、天气（雨雪雷暴/闪电） |
| 5 | 世界生成框架 | 3 | 1 | 0 | 2 | 群系存取接口、3D 洞穴/多群系切片与 JS 桥解耦、跨区块大型结构（Start→裁剪）管线 |
| 6 | 玩家物理、交互与游戏模式 | 7 | 2 | 3 | 2 | `use_item`（含蓄力）与 `use_entity` 钩子、爬梯/匍匐/滑翔/方块滑度、通用着火与全环境伤害、完整创造/旁观、F5 第三人称与个人重生点 |
| 7 | 装备、战斗、状态效果与附魔 | 6 | 1 | 2 | 3 | 盔甲槽与副手、状态效果引擎、护甲减伤/盾牌/弓箭/横扫、附魔/铁砧/砂轮/酿造机制 |
| 8 | 实体、AI、寻路与载具 | 6 | 1 | 3 | 2 | 3D/分层避险寻路、骑乘/载具框架、实体通用着火/溺水/坠落伤/手持穿甲、水生与群系刷怪、村民交易与 Boss 阶段 |
| 9 | 音效与音乐 | 2 | 0 | 1 | 1 | `McAudio` 3D 复音池、冷却去重、Web 预热、BGM 淡入淡出、事件自动派发与 `manifest.sounds` 加载 |
| 10 | 粒子与屏幕视觉反馈 | 2 | 0 | 1 | 1 | 轻量粒子池、原版 `destroy_stage` 裂纹、受伤/着火/FOV 反馈 |
| 11 | HUD、容器屏幕与主流程 UI | 4 | 1 | 2 | 1 | 主菜单 `title` 屏、盔甲/副手/冷却/效果/Boss/耐久条、大箱/铁砧/附魔/酿造/交易/创造/配方书屏、拖拽分堆与 Shift 批量合成 |
| 12 | 红石与机械自动化 | 46 | 14 | 27 | 5 | **2026-12-21 当前实测**（按 [红石完备化计划](redstone-completeness-plan.md) §2 的 46 行逐元件核对，替换 2026-12-12 的基线 3 / 0 / 0 / 3）：完备 14、部分 27、未做 2（钟、合成器）、按计划 §6 不纳入 3（唱机、命令方块、蛋糕 / 雕纹书架 / 重生锚 / 物品展示框的可测）；八类常见装置在生存世界里端到端实测通过（`test_redstone_world_e2e`，各过一遍存档、退出、读档、继续运行）。仍有差异：充能强弱不分与多传一层、活塞被当成导体（E18 / E19）、比较器 / 发射器 / 投掷器 / 灯的 2–4 刻延迟（E15 / E16 / E23）、放置朝向（E17）、右键调档与切模式（E21）、活塞起始延迟与推实体（CAP-39）、钟（CAP-36）；取舍见计划 §10 |
| 13 | 命令、动态规则与统计进度 | 2 | 0 | 1 | 1 | `/` 命令框架、运行期可持久化 GameRule、进度与统计 |
| 14 | 存档压缩、导入导出与包生态 | 2 | 0 | 2 | 0 | ZIP 导入导出、压缩/迁移链、多包拓扑加载、实体 def 缺失冻结 |
| **合计** | **14 域** | **58** | **9** | **23** | **26** | **先用 0 扩容打通 M2–M3，再集中规划 API v0.2 打通 M4–M7** |

## 3. 公开 API 演进策略（v0.1 → v0.2）

- **M2–M3（零公开成员扩容）**：全部走内部实现 + 新增钩子（`use_item` / `use_item_release` / `use_entity` / `random_tick` / `neighbor_update` / `fluid_interact`）+ 新增事件（`weather_changed` / `particle_spawn` / `player_slept` / `chat_command`）+ `rule` 键。维持 `N=28, M=180, D=56`。
- **API v0.2 计划内扩容（约 +13 行为成员，预算 M 180 → 195，N ≤ 32、D 维持 56）**：
  - 批 1（M4）：`McWorld.get_biome(pos)` / `set_biome(pos, id)` (+2)
  - 批 2（M5）：状态效果读写（`McPlayer`/`McEntity`）、骑乘（`mount`/`dismount`/`passenger`）、非库存方块附加数据（`get_block_data`/`set_block_data`）(+9~11)
  - 批 3（M7）：多维度 `McWorld.switch_layer(id)` / `current_layer()` (+2，P-19)
- **零扩容约定**：玩家盔甲(36–39)+副手(40) 扩展 `McPlayer.inventory` 至 41 格契约；附魔放 `McStack.data["enchants"]`；方块滑度/可燃性放 `tags` + `rules.json`。

## 4. 阶段总览（M2 → M7）

| 阶段 | 主题 | API 影响 | 核心交付 |
|---|---|---|---|
| **M2** | 感官、动态流体、完整光照与基础闭环 | 0 扩容 | 动态水/岩浆、增量/定向光照+实体采光、天空日月云+天气闪电、`McAudio` 全量实装、粒子池+瞄准框+原版裂纹、ZIP 导入导出+`title` 主菜单+创造飞行/F5 第三人称 |
| **M3** | 非满块几何、通用交互缝与基础沙盒法则 | 0 扩容（加钩子/事件） | `custom`/`variants` 旋转渲染+半透明水玻璃、精确子 AABB 碰撞与 DDA、随机刻+完整邻居更新、落沙/TNT+通用着火环境伤、`use_item`/`use_entity`+爬梯/匍匐/方块滑度、命令与动态 GameRule |
| **M4** | 宏观主世界：多群系、3D 洞穴、结构与 3D 寻路 | v0.2 批 1 | 3D 群系存储与平滑着色、多群系/3D 洞穴/全矿脉/全树种、3D/分层避险寻路、跨区块结构框架+首批结构、压缩存档+实体分块+迁移链 |
| **M5** | 完整生存面：装备/效果/附魔/酿造/农耕/骑乘/村民 | v0.2 批 2 | 41 格装备与副手+护甲/盾/弓/横扫、状态效果与酿造台、附魔/铁砧/砂轮、方块数据+农耕/床睡眠/功能块群、载具骑乘+繁殖驯服、村民交易/傀儡/袭击与全容器操作 |
| **M6** | 红石与机械自动化引擎 | 0 扩容 | 红石充能传播与元件、活塞 12 格推拉与粘连、漏斗面路由/发射器/矿车铁轨 |
| **M7** | 多维度、终局 Boss 与最终收口 | v0.2 批 3 | 多 Layer 维度底座、下界全套、末地全套+鞘翅+末影龙/凋灵、进度/统计、多包拓扑加载与全平台压测收口 |

## 5. M2–M7 全部里程碑落地实测总账（2026-12-13 收口）

| 阶段 | 状态 | API 面演进 | 核心新模块与实测套件 |
|---|---|---|---|
| **M2** | ✅ 已收口 (`48c6244a`) | 0 扩容 (`M=180`) | 动态流体水/岩浆与交互、定向与增量光照+实体采光、天空日月云+天气闪电、`McAudio` 3D 复音池与事件音效、粒子池+瞄准框+原版裂纹、ZIP 存档与 `title` 屏、创造飞行/F5 三视角/流体推力与环境伤（`test_fluid_engine` / `test_audio` / `test_save_archive` / `test_hud_title` / `test_light_incremental` / `test_sky_weather` / `test_particles_outline` / `test_creative_camera` / `test_env_damage`） |
| **M3** | ✅ 已收口 (`380776f7`) | 0 扩容 (+5 钩子 / +2 事件) | `block_shapes` / `custom_mesher` / `chunk_translucent` 半透明通道与精确子 AABB 碰撞+DDA、`random_tick` 与完整 `neighbor_update` + `side_*` 支撑、`gamerules` + 12 条 `/` 命令 + `chat` UI、`falling_tnt` 落沙/TNT 与生物环境伤、`use_item`/`use_entity`/爬梯/匍匐/滑度与 VanillaPack M3 沙盒闭环（`test_nonfull_geometry` / `test_random_tick_neighbors` / `test_commands_gamerules` / `test_falling_tnt_entity_env` / `test_use_climb_crawl_slip` / `test_vanilla_m3_sandbox`） |
| **M4** | ✅ 已收口 (`ca95a55e`) | v0.2 批 1 (`M=182/195`) | `McWorld.get_biome/set_biome` 与 4×4×4 3D 群系、`biome_blend` 5×5 混色与群系刷怪、`nav_3d` 多层避险寻路、`save_migration` v1→v2 + Deflate 压缩 + 分块实体与缺失 def 冻结、12 群系主世界+3D 洞穴+8 矿脉+全树种、`structure_engine` 跨区块零裂痕 4 类结构与 E2E 集成（`test_biome_storage_blend` / `test_nav_3d_hazard` / `test_save_v2_migration_chunks` / `test_overworld_biomes_caves` / `test_structures_cross_chunk` / `test_m4_overworld_e2e`） |
| **M5** | ✅ 已收口 (`9a9bbc1c`) | v0.2 批 2 (`M=193/195`) | 41 格装备与副手、`equipment_combat` 护甲韧性/盾挡/弓蓄力/横扫、`status_effects` 20 种效果与 `brewing_engine`、`enchant_engine` + `anvil_grindstone`、`get_block_data/set_block_data` + `farming_bed` 农耕/床睡眠、`mount`/`dismount` + `mount_breed`、`villager_raid` + `container_ops` 与 VanillaPack M5 集成（`test_equipment_combat` / `test_status_effects_brewing` / `test_enchant_anvil_grindstone` / `test_farming_bed_block_data` / `test_mount_breed_tame` / `test_villager_raid_m5_e2e`） |
| **M6** | ✅ 已收口 (`7a341d26`) | 0 扩容 (`M=193/195`) | `redstone_engine` 强弱充能 0–15 BFS 与 10 类元件、`piston_engine` 12 格推拉与粘液/蜂蜜粘连、`automation_rails` 漏斗/发射器/投掷器/矿车铁轨与 VanillaPack 红石方块 E2E（`test_redstone_engine` / `test_piston_engine` / `test_automation_rails` / `test_vanilla_m6_e2e`）；此后 2026-12-18 至 2026-12-21 按红石完备化计划逐包落地并收口验收（红石线形状、计时随存档走、火把烧毁、准连通性、漏斗 / 发射器数据驱动、铁轨形状与矿车变体、输入输出元件、感应类元件与比较器测量；收口时在生存世界里端到端验证八类装置的存读档，`test_redstone_world_e2e` 9 例），现状与差异见 [redstone-completeness-plan](redstone-completeness-plan.md) §10 |
| **M7** | ✅ 已收口 | v0.2 批 3 (`M=195/195`) | `McWorld.switch_layer/current_layer` + `mc:layers` 多维度持久化、`portal_engine` 4×5..23×23 框与 8:1 映射、`nether_terrain` / `end_terrain`、`elytra_bosses` 鞘翅与末影龙/凋灵 Boss、`advancements_stats` + `pack_resolver` 多包 Kahn 拓扑与原子加载、下界/末地 8 块追加与 E2E 终验（`test_dimensions_portals` / `test_elytra_and_bosses` / `test_advancements_pack_topo` / `test_m7_endgame_e2e`） |

**最终基线指标**（M1 收口时的快照；方块、物品与门禁项数此后继续增长，现网数字以 [engine-api-v0.1.md](engine-api-v0.1.md) §0 与 `npm run test:fast` 实测为准）：公开 API `N = 28/32 · M = 195/195 · D = 56/56`（API v0.2 满额定稿，向后兼容 `api: "0.1"` 包清单）；方块定义 46 → **90 块**（图集 216/256 槽、grid 16，既有格位零漂移）；物品 83 → **99 项**；T1–T10 静态质量门禁（`npm run test:fast` 78/78）、`gdlint` 零告警、`bridge-parity` 5/5、`texture-prune` 删 0 张全绿。

