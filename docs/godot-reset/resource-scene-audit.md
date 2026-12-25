# 资源与场景结构自检（第 2 步 · 2026-12-09）

> 触发：PO 的最高目标——以 Godot 最佳实践为标准给「我的世界底座」做诚实评估。本文在 `godot-conventions-audit.md`（上一轮 15 方面审查）基础上复查资源管理现状，并把范围扩大到**场景结构**，为第 3 步「归正为 B+」给出落点清单。
> 方法：godot-ai 编辑器 MCP（import_get / 项目设置 / 会话状态 / 实机注入）+ git 文件清单 + `npm run prune:textures` 干跑 + 源码统计。基线：`61d9dd66`（R3-01）。所有数字为 2026-12-09 实测。
> 结论口径同上一轮：**合规 = 对运行性能与长期维护有实际好处**；不为「像 Godot 项目」而重写能用的架构。

## 一句话结论

资源管理经 G-01 整治后**现状良好**（导入参数显式、死资源清零、导出预设干净），缺的只是「防回潮」的门禁。场景结构是**半场景化**：HUD 屏（43 个真节点树）和实体外观（44 个薄壳）已经是场景，但世界根、玩家、实体体节、环境、相机全部由代码运行时 `new`——编辑器里打不开游戏本体，godot-ai 的大半场景工具域闲置。这正是第 3 步要归正的面，本文给出逐项落点。

## A. 资源管理（复查）

| # | 方面 | 事实（今日实测） | 判定 | 处置 |
|---|---|---|---|---|
| A1 | 贴图导入参数 | 抽查 `entity/zombie/zombie.png`、`item/diamond.png`、`gui/sprites/hud/heart/full.png`：均 `detect_3d/compress_to=0`、`mipmaps/generate=false`、`compress/mode=0`（无损）；G-01 已把 114 张在用贴图参数显式化，抽查 3/3 合规 | 合规 | 不动；改写脚本保留（`prune-vanilla-textures.mjs` 的参数分支） |
| A2 | 死资源 | 干跑：范围内 png 114、**删除 0**；res:// 内无烘焙原料（图集源图已在 `raw/`，有 `.gdignore`）；在用 `.import` 132 个 | 合规 | 缺防回潮：干跑不进质量门禁，谁拷一张图进来不会被发现 → 见 A6 |
| A3 | 导出预设 | `exclude_filter` 已含 `addons/godot_ai/*`、`tools/*`（脚本/场景/探针）、`test-results/*`、`docs/*`、`*.md` | 合规 | 不动 |
| A4 | 烘焙原料位置 | 图集烘焙读 `raw/`，res:// 只留运行时产物（G-01） | 合规 | 不动 |
| A5 | 项目标识 / 物理层 | `icon.svg`、启动底色、`config/version=0.2.0`、6 个物理层命名（上一轮第三批） | 合规 | 不动 |
| A6 | 资源门禁 | `prune:textures` 干跑（约 2 s）目前靠手动执行 | 欠保护 | **本步已加**：`test/mc-engine/texture-prune.test.js` 进 `test:fast`，出现可删贴图即红并指出文件 |
| A7 | 音频 | 无总线布局文件（上一轮 #15） | 未成体系 | 不动（功能未到） |

## B. 场景结构（新增评估面）

**事实**

- B1. 项目 `.tscn` 共 113 个（不含 addons / .cache），分四类：

| 类 | 数量 | 现状 |
|---|---|---|
| app 入口 | 4（main / play / loading / js_proto） | 各 1 节点 + 脚本；`main.tscn` 桌面上是空壳（只打 boot 行，真正的游戏走 `play.tscn` 直启或 Web `?scene=play`） |
| HUD | 43（引擎 base 16 + vanilla 两皮肤 25 + trial 2） | **真节点树**：pause 20 节点、inventory 12、furnace 10、touch_controls 27、held_item 8…运行时经 McHud 皮肤机制 instantiate——**编辑器可打开可改** |
| 实体模型 | 44（`packs/vanilla/models/*.tscn`） | **薄壳**：1 个 MeshInstance3D + 4 行 metadata（geo/anim JSON + 贴图路径）；真模型由 model_builder 运行时从 JSON 现建 |
| tools 探针 | 20 | 1 节点 + 脚本 |

- B2. 代码构建面：`mc_engine` 19 个文件 59 处 `add_child`、148 处 `.new()`。世界根、区块列、区段（MeshInstance3D + StaticBody3D）、**玩家**（CharacterBody3D + 碰撞形状 + Camera3D + 裂纹覆盖层，`mc_player._ready` 全 new）、**实体体节**（`McEntities.spawn` → `McEntity.new()` + `def.visual.instantiate()` 挂外观）、**WorldEnvironment**（`mc_world` :261）、光照——全部运行时生成。
- B3. 编辑器可见性：打开 `play.tscn` 只见 1 个空节点（4 行）。godot-ai 的场景 / 节点 / 动画 / 导航 / GridMap 等工具域在没有可编辑场景时闲置；看运行时节点树只能开游戏走 `game_manage` 注入。
- B4. 已经场景化的恰好是「有形态」的部分（HUD 屏、实体外观壳）——与 B+ 方向一致，但**不彻底**：外观壳是空壳（无行为脚本、无体节、无碰撞），体节与外观的结合点在代码里。

**影响**

1. PO 的第 3 步验收（编辑器打开任意怪物看模型与脚本）现状不成立：打开 `zombie.tscn` 只见 1 个空 MeshInstance，行为（goal / attack）不在任何场景里。
2. godot-ai 大半工具域闲置：评估、验收、动画调整都只能走运行时注入，成本高且不可视。
3. 结构不可读：新人 / 新会话从编辑器得不到游戏结构图；回归定位缺场景上下文。
4. HUD 的工作流是反例证明：43 个 HUD 场景让 HUD 的编辑器调整**现在就可用**——世界侧补齐后同样受益。

**处置（= 第 3 步的落点清单，B+ 取舍已由 PO 定）**

| # | 落点 | 现状 → 目标 | 状态 |
|---|---|---|---|
| C1 | 实体场景真化 | 44 个薄壳 → 每种怪物一个真 `.tscn`：体节（CharacterBody3D）+ 碰撞形状 + 外观子树 + 挂载脚本；`McEntityDef.visual` 指真场景；spawn 改 instantiate（机制不变） | **完成** R3-02（a5050827）：44 个场景烘成真场景，zombie 5 行 / 1 节点 → 279 行 / 16 节点；47 个 def 零改动 |
| C2 | 玩家场景 | `mc_player.tscn`：体节 + 形状 + 相机 + 裂纹覆盖层 + 脚本；`mc_game._spawn_player` 改 instantiate | **完成** R3-02：场景路径优先、`McPlayer.new()` 代码路径保留（结果一致）。「手持挂点」未进场景——手持物是 HUD 常驻组件（`held_item_base.tscn`，挂相机），本就独立成场景 |
| C3 | 世界根场景 | 世界骨架进场景：World 根 + 环境节点 + 刷怪管理 + 区块容器等 | **部分完成 + 裁决不改**（R3-03）：World 从 `mc_world.tscn` 实例化（根 + WorldEnv 子场景）；`Mc` 的 12 服务树**不进场景**——加载序是 T1 契约、服务是纯规则无形态；`ChunkRoot` / 区段是运行时数据，不场景化 |
| C4 | 环境场景 | 两份共享 `.tres` → `env.tscn`（WorldEnvironment + 天空 + 雾）挂世界根（G-02 的实例化口径不变） | **完成** R3-03（2a70e78f）：`mc_world_env.tscn`；运行时 environment 仍是实例（场景 ExtResource 是共享模板，`_ensure_env` 统一换实例） |
| C5 | 加载页 | 已有（`loading.tscn`）保留 | **完成** R3-03：从代码 `load().instantiate()` 改为 `play.tscn` 常驻子节点（含 `EndedLabel`）；`play.gd` 的 `load` / `.new()` 调用 2 → 0 |
| C6 | 从编辑器启动 | main scene 指向新世界场景；F5 即游戏，调试器「远程」树可见 | **完成并经编辑器实机验收** R3-03：`run/main_scene` → `res://app/play.tscn`（恰改一行）；`main.tscn` 保留作 Web `?scene=` 路由壳。2026-12-10 PO 重启编辑器后 `project_run(main)` 实测：运行时树 `root{Mc{14 服务, World{WorldEnv, ChunkRoot, Player}}, Play{Loading, EndedLabel}}`，88 只实体，零脚本错误 |
| C7 | 不做（维持上一轮判定） | 区块网格场景化（运行时数据）、JSON 包改 `.tres`、引擎算法拆空节点 | 维持 |

## C. 数字汇总

| 指标 | 第 3 步前 | 第 3 步后（2026-12-10） | 来源 |
|---|---|---|---|
| 项目 `.tscn`（不含 addons/.cache） | 113 | **119**：app 4 / HUD 47 / 模型 45（44 mob + arrow）/ 引擎公开场景 3（mc_world / mc_world_env / mc_player）/ tools 20 | git ls-files |
| mob 场景节点数（zombie） | 5 行 / 1 节点 | **279 行 / 16 节点** | 逐文件 `[node` 计数 |
| `play.tscn` | 6 行 / 1 节点 | **26 行 / 3 节点** | 同上 |
| `play.gd` 建节点的 `load().instantiate()` / `.new()` | 2 | **0**（余 1 处 `Mc.packs.load()` 是载包，不是建节点） | git grep |
| 引擎代码构建节点 | `mc_engine` 59 处 `add_child` / 148 处 `.new()` | 同数量级（World / WorldEnv / Player / mob visual 四类改走场景；其余是运行时数据：区段 / 形状 / 掉落物） | git grep 计数 |
| 在用贴图（prune 范围） | 114 张，0 张可删 | 不变 | `prune:textures` 干跑（已进 test:fast） |
| 在用 `.import` | 132 个 | 不变 | git ls-files |
| 抽查导入参数合规 | 3/3 | 不变 | godot-ai `import_get` |
| 导出排除项 | godot_ai / tools / test-results / docs 全在表 | 不变 | `export_presets.cfg` |
| main_scene | `app/main.tscn`（W0 空壳） | **`app/play.tscn`**（F5 即游戏） | `project.godot` |

## 与第 3 步的衔接

本文 B/C 两节即第 3 步的输入。第 3 步已按 R3-02（C1 / C2）+ R3-03（C4 / C5 / C6，C3 裁决部分不做）落地，状态见上表末列。

**第 3 步后的结构（2026-12-10 实测，按 main_scene 启动 = F5 同路径）**：

```
Mc (autoload)                         ← 12 服务：纯规则，加载序是 T1 契约，不进场景
├── Events … Packs
├── World                             ← mc_world.tscn
│   ├── WorldEnv                      ← mc_world_env.tscn
│   ├── ChunkRoot (运行时区段)
│   └── Player                        ← mc_player.tscn（Collision / Camera / Crack）
└── Save Hud Audio Input Game
Main
└── Play                              ← app/play.tscn = main_scene
    ├── Loading                       ← app/loading.tscn 实例
    └── EndedLabel
Entities/*                            ← 44 个 mob 各自的真场景（体节 + Collision + Visual 骨骼树）
```

编辑器可见性前后：打开 `play.tscn` 1 个空节点 → 3 节点（Play / Loading / EndedLabel）；打开 `models/zombie.tscn` 1 个空 MeshInstance → 16 节点（根挂脚本 + Collision + Visual 骨骼树 + AnimationPlayer）；F5 即进游戏，调试器「远程」树与上表一致。**三项均已于 2026-12-10 在编辑器里实测确认**（`scene_get_hierarchy` / `node_get_properties` / `project_run` + `game_eval`，详见 `tickets/R3-03`）。
