# M4-04 3D / 分层避险寻路引擎（洞穴多层 + 危险避让 + 门/梯通过）

## 目标
将生物寻路从单层 2D 高度表扩展到支持洞穴多层、桥梁立交、危险格避让（岩浆 / 火 / 仙人掌）与门/梯通过的 3D 稀疏体素 A* 寻路，同时零回归保留既有平地寻路性能与契约。

## 契约

1. **3D 稀疏体素寻路器（新建 `godot/mc_engine/internal/nav_3d.gd`，无 `class_name`）**：
   - 纯静态 + 轻量结构体，全部通过公开 `Mc.world.get_block` / `Mc.world.fluid_level` 与 `Rule.value` 工作，**零 T8 seam**！
   - `static func find_path(from: Vector3i, to: Vector3i, opts: Dictionary = {}) -> Array[Dictionary]`：
     - 参数 `opts`：`max_nodes`（默认 `16 * 16` = 256，封顶 `1000`）、`max_drop`（默认 `3`）、`can_open_doors`（默认 `false`）、`can_climb`（默认 `false`）、`avoid_hazards`（默认 `true`）、`entity_height`（默认 `2`）。
     - **节点可行性判定 `_is_standable(cell, height, opts)`**：
       - `cell` 及上方 `height - 1` 格为可通行空间（空气 / `hitbox == "none"` / `is_replaceable` / 开启的门或 `can_open_doors` 时的门 / `can_climb` 时的梯子），且非致命危险格；
       - 下方 `cell + (0, -1, 0)` 为实心支撑格（非空气、非流体、`hitbox != "none"`），或 `can_climb` 时本格为可攀爬格。
     - **危险代价 `_cell_cost(cell, opts) -> float`**：
       - 命中 `rule("nav_hazard_tags")["danger"]`（如 `minecraft:fire` / `minecraft:cactus`）或发光流体（岩浆，`is_fluid and light_emission > 0`）→ 视为不可行（返回 `-1`）；
       - 邻近危险格或非发光水格 → 施加较高代价（如 `4` / `8`，优先绕行安全陆路，无安全路时仍可渡水）。
     - **邻接转移（3D 多层）**：
       - 四水平邻 `(±1, 0, 0) / (0, 0, ±1)`：支持平走（`dy = 0`）、跳上 1 格（`dy = +1`，需起点头顶通畅，`jump = true`）、安全跳下（`dy ∈ [-max_drop .. -1]`，需目标上方至起点高度通畅）；
       - 若 `can_climb` 且当前格或上方格含 `climbable_tags`：支持垂直 `(0, +1, 0)` / `(0, -1, 0)` 攀爬转移！
     - 返回路径节点数组 `[{"pos": Vector3(x + 0.5, y, z + 0.5), "jump": bool, "climb": bool}]`；不可达或超 `max_nodes` 返回空数组 `[]`。

2. **接入 `godot/mc_engine/internal/nav_grid.gd`**：
   - 在 `nav_to(target: Vector3)` 中：
     - 若 `bool(_Rule.value(&"nav_3d_enabled"))` 为真，优先尝试 `_Nav3D.find_path(from_3d, to_3d, opts)`：
       - 若返回非空路径，直接写入 `_path` 并 `_active = true`（支持 3D 洞穴上下层、桥下穿行与绕开岩浆/仙人掌！）；
       - 若返回空且 `from`/`to` 在 2D 网格内，可回落既有 2D `AStarGrid2D` 或失败。
     - 零包 `nav_3d_enabled == false` 时 100% 保持既有 2D 路径不变。
   - `progress()` 中遇 `climb == true` 节点时经 `e.data["wish_y"]` 给出攀爬上升速度（仅在存在 `climb` 键时生效，不改变普通地面移动）。

3. **代码与门禁铁律**：
   - 零注释（T9）、T1 零扩容、T8 零新 seam、T3 仅用 `global_allow` 字面量、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_nav_3d_hazard.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **多层洞穴 / 桥下穿行**：构建两层实心楼板（底层 `y=0` 通道、上层 `y=4` 顶棚），终点在同一 `(x, z)` 区域的下层或经台阶联通上层 → `Nav3D.find_path` 找到真实 3D 路径（验证既不穿墙也不被上层顶棚误锁死）。
2. **危险避让**：直线中间放 1 格岩浆或带 `minecraft:cactus` / `minecraft:fire` tag 方块，两侧有安全绕行路 → 路径完全绕开危险格（路径中零危险格坐标）；若四周全被岩浆封死 → 返回空不可达。
3. **跨水代价**：直线有水池、旁侧有干燥陆桥 → 优先走干燥陆桥；陆桥拆除后 → 仍可渡水到达。
4. **攀爬与门**：开启 `can_climb: true` 面对垂直梯子 → 产出含 `climb == true` 的垂直路径；`can_open_doors: false` 关门阻挡，`can_open_doors: true` 可穿过门格。
5. **零包 / 2D 兼容**：`nav_3d_enabled == false` 时既有 `NavGrid` 行为零变动；`test_goals_move` 保持全绿。

## 不要做
- 不修改 `mc_world.gd`、`mc_entity.gd`、`streamer.gd`、`chunk_codec.gd`。
- 不运行 Godot / GUT；只写代码 + `gdlint`。

## 实测记录（2026-12-12，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 审查调整：`nav_grid.gd::_try_nav_3d` 透传 `can_climb`（缺省 `true`）与 `can_open_doors`（来自 `e.data`）；`test_nav_3d_hazard.gd` 补齐真实台阶墙体与 `_loading_id` 注册窗口及 2D 柱位口径。
- 实测：`test_nav_3d_hazard.gd` **13/13 全绿**、`test_goals_move.gd` **10/10 全绿**、`test_goal_selector.gd` 全绿；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

