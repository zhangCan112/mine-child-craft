# R3-03 B+ 归正（二）：世界环境进场景 + 加载页进场景 + 从编辑器启动（自检报告 C4 / C5 / C6）
> 依赖：R3-02 已合入（a5050827）· 预估 0.5 d · 实现者 lead · 上游：PO 第 3 步最终确认「游戏改为从编辑器启动，用调试器→远程看实时节点树」
> C3（世界根骨架）经评估**不进主场景**——理由见下「设计取舍」。

## 设计取舍（lead 裁决）

- **`Mc` autoload 的服务树不动**：`Mc._ready` 按 API §1 依赖序（events → hooks → clock → … → game）建 12 个服务，这条加载序由 T1 登记表与 W1-04 用例锁定，是引擎的产品契约。把它塞进主场景 = 用场景文件表达依赖序，既丢了测试保护，又让「引擎即库」的第三方复用路径（P-01～P-21）多一个前置条件。**B+ 的「有形态用场景」判据在这里不成立**：服务是纯规则节点，没有形态。
- **真正有形态的是 `WorldEnvironment`**（环境资源 + 雾 + 天空色）——从 `McWorld._ensure_env` 的 `new()` 搬进 `mc_world.tscn` 的子场景（C4）。
- **`_chunk_root` / 区段节点不进场景**：区块是运行时数据（上一轮审查 #5 已判定合规），场景化只多一层间接。
- **加载页 `Loading` 已是场景**（`app/loading.tscn`），但由代码 `load().instantiate()`；改为 `play.tscn` 的子节点（C5），与「世界结束」提示 Label 一并进场景。

## 契约

1. **C4 环境场景**：新增 `mc_engine/public/mc_world_env.tscn`——根 `WorldEnvironment`（environment = 白天实例，仍是 `env/day.tres` 的 duplicate，不共享模板）。`McWorld._ensure_env`：优先 `$WorldEnv`（场景路径），缺则 `new()`（代码路径，结果一致）。G-02 的实例化口径、`_sync_view_range` 雾程、`_update_sky_color` 天空色、水下切换全部不变。
2. **C5 加载页进场景**：`app/play.tscn` 加 `Loading`（instance `app/loading.tscn`，初始 `visible = false`）与 `EndedLabel`（Label，初始隐藏）两个子节点；`play.gd` 改 `@onready` 取节点，不再 `load().instantiate()` / `Label.new()`。`loading.tscn` 自身不动（HUD 皮肤机制的 `_resolve_scene` 口径不受影响）。
3. **C6 从编辑器启动**：`application/run/main_scene` 从 `res://app/main.tscn`（W0 空壳，只打 boot 行）改为 `res://app/play.tscn`——F5 即进游戏。**`main.gd` / `main.tscn` 保留不动**：它是 Web 入口（`?scene=proto|bridge|bench|play` 路由）与零包启动壳，`export_presets` 与 W0 boot 用例依赖它。改设置走 `project_manage settings_set`（防 project.godot 被 Godot 进程重写）；编辑器不可用时用 edit 工具直改 `project.godot` 并 `git diff` 核对只动这一行。
4. **调试器远程树**：C6 生效后，从编辑器 F5 启动 →「调试器 → 远程」即可见 `Mc`（autoload，12 服务）+ `Play`（Loading / EndedLabel）+ 运行时的 `World/ChunkRoot/Player` 与 `Entities/*`——这是 PO 验收口径，实机截图为证。

## 验收

1. GUT：`test_world_env`（现有 7 例）全绿——环境实例化、天空色、雾程、水下切换行为不变；`test_play_scene`（smoke six）全绿——加载页改子节点后六项链路不变。新增 `test_scene_structure`：`mc_world_env.tscn` 根类型 = WorldEnvironment 且 environment 非空；`play.tscn` 含 `Loading`（instance）与 `EndedLabel`；`project.godot` 的 `main_scene` == `res://app/play.tscn`（读 ProjectSettings，锁定 C6）。
2. `npm run test:fast`（65/65）、`npm run lint:gd` 零命中、T8 基线不升（`mc_world.gd` 已有 `_env` 缝，本票不加新缝：`get_node_or_null` 是 Node 公开 API）。
3. 实机：headless 起 `res://app/play.tscn` → 玩家就绪、`Mc.world._env` 指向场景节点（非 new 出来的）、加载页走过、无脚本错误。
4. 前后数字：`play.tscn` 6 行 1 节点 → 含 2 子节点；`mc_world_env.tscn` 新增 1 场景；`project.godot` main_scene 1 行变更；`play.gd` 的 `load(...)` / `.new()` 调用数 2 → 0。

## 不要做

- 不动 `Mc._ready` 服务加载序、`mc.gd`、`main.gd` / `main.tscn`、`export_presets.cfg`、`loading.tscn`。
- 不把 `_chunk_root` / 区段 / 实体列表节点放进场景（运行时数据）。
- 不 git stash；改文件只用 edit / write 工具；**清理进程只按自己启动的 pid**（R3-02 事故教训）。

## 实测记录（2026-12-10 凌晨，Godot 4.7.2 headless）

### C4 环境进场景
- 新增 `mc_engine/public/mc_world.tscn`（根 Node 挂 mc_world.gd + `WorldEnv` instance `mc_world_env.tscn`）与 `mc_world_env.tscn`（WorldEnvironment 根，environment = `env/day.tres`）。`mc.gd` 改 `_WorldScene.instantiate()`（name / 加载序不变）；`mc_world._ensure_env` 优先 `get_node_or_null("WorldEnv")`，缺则 `WorldEnvironment.new()`。
- **踩坑（已在代码注释登记）**：场景里的 `environment = ExtResource(day.tres)` 是**共享模板**，G-02 契约要求白天实例可被 `_update_sky_color` 改写 → `_ensure_env` 末尾统一 `_env.environment = _env_day`（duplicate），两路都换成实例。用例 ② 锁定「改实例不污染模板」。
- 行为不变：`test_world_env` 7/7 绿（实例化 / 天空色 / 雾程 / 水下切换 / 视距同步）。

### C5 加载页进场景
- `play.tscn` 6 行 1 节点 → 26 行 3 节点（+ `Loading` instance、`EndedLabel`，均 `visible = false`）；`play.gd` 的 `load(...).instantiate()` / `Label.new()` 调用 **2 → 0**，改 `@onready` 取节点 + visible 切换。
- **重进风险（已修）**：加载页从「每次新建」变「常驻复用」→ `loading.start()` 显式复位 `_count = 0` + `visible = true` + 摘旧 `chunk_ready` 订阅，防同一信号重复挂。`test_play_scene` smoke six 绿（含 ⑥ 保存退出 → Enter 重进）。

### C6 从编辑器启动
- `project.godot` 恰改一行：`run/main_scene` → `res://app/play.tscn`。`main.gd` / `main.tscn` **保留**（Web `?scene=` 路由 + W0 boot 用例依赖）。全仓 grep 确认项目代码 / 导出脚本 / Node 测试无 `main.tscn` 硬依赖。

### 实机验证（headless，按 main_scene 启动 = F5 同路径，零脚本错误）
```
Mc (autoload)
├── Events Hooks Clock Blocks Items Recipes Entities Packs   ← 服务（纯规则，不动）
├── World                    ← mc_world.tscn
│   ├── WorldEnv             ← mc_world_env.tscn，environment 是实例（非 day.tres 模板）
│   ├── ChunkRoot (48 区段)
│   └── Player               ← mc_player.tscn（R3-02）
└── Save Hud Audio Input Game
Main
└── Play                     ← app/play.tscn（main_scene）
    ├── Loading              ← app/loading.tscn 实例（进场后 visible=false）
    └── EndedLabel           ← visible=false
```
进场后实体 24 只。这就是 PO「调试器 → 远程」将看到的树。

### 门禁
- `lint:gd` 零命中；`test:fast` 65/65；GUT `test_scene_structure`（新，4 例）+ `test_world_env` 7 + `test_play_scene` 1 + `test_game_start` 7 + `test_day_one_loop` 12 全绿。
- 用例编写踩坑两处（已改）：`PackedScene.get_state().get_node_type(i)` 对 **instance 节点**返回空 StringName（改用 instantiate 后验类型）；`SceneState` 无 `is_instance`（改用实例的 `scene_file_path` 验来源）。

### 编辑器实机验收（2026-12-10 12:30，PO 重启编辑器后，godot-ai 4.5.3 / Godot 4.7.2）

- **场景结构可见**（PO 第 3 步验收核心）：编辑器打开 `app/play.tscn` → 3 节点（Play / Loading / EndedLabel）；打开 `packs/vanilla/models/zombie.tscn` → **16 节点**（根 CharacterBody3D 挂 `res://mc_engine/public/mc_entity.gd`〔`node_get_properties` 确认〕+ Collision + Visual/body{head, rightArm, leftArm, rightLeg, leftLeg 各带 mesh} + AnimationPlayer）。
- **C6 从编辑器启动**：`project_run(mode=main)` 按 `application/run/main_scene = res://app/play.tscn` 启动（`settings_get` 确认）。运行时树（`game_eval` 实读）：`root{Mc{_mcp_game_helper}, Play{Loading, EndedLabel}}`；`Mc` 14 子节点 `Events Hooks Clock Blocks Items Recipes Entities Packs World Save Hud Audio Input Game`；`World` 子节点 `WorldEnv / ChunkRoot / Player`；玩家就绪、88 只实体、`crack.top_level=true`、`WorldEnv.environment` 是实例（非 day.tres 模板）。进场后 Loading / EndedLabel 均 `visible=false`。
- 游戏画面正常（截图：HUD 心 / 饥饿 / 快捷栏在，第一人称视角），游戏日志零脚本错误。
- 编辑器打开 / 运行期间**未重写** `project.godot`（`git status` 干净）——之前因编辑器不可用而用 edit 工具直改的那一行与编辑器识别一致。
- 备注：F5 启动时主场景根名是 `Play`（不是 `Main`——`Main` 是 Web `?scene=` 路由壳的根名）；调试器「远程」面板里按此名找。
