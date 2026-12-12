# M3-03 随机刻引擎与完整邻居更新（含侧向附着支撑）

## 目标
补齐体素世界的两套基础驱动机制：① 确定性随机刻采样引擎（`random_tick` 钩子，零包静默）；② 完整邻居更新队列（`neighbor_update` 钩子 + `side_*` 侧向附着支撑 + 每刻上限保护）。

## 契约

1. **随机刻引擎（填充 `godot/mc_engine/internal/random_tick.gd`，无 `class_name`）**：
   - 预置已将 `_random_tick` 挂在 `McWorld._ready()` 并在 `_on_tick` 中调用 `_random_tick.tick(_columns, _rng)`。
   - `func tick(cols: Dictionary, rng: RandomNumberGenerator) -> void`：
     - 读 `speed := int(_Rule.value(&"random_tick_speed"))`；`speed <= 0` 立即返回（零包静默）。
     - 取 `cb := Mc.hooks.get_hook(&"random_tick")`；`not cb.is_valid()` 立即返回。
     - 若 `cols.is_empty()` 或 `rng == null` 返回。
     - 读 `radius := int(_Rule.value(&"random_tick_radius"))`，计算中心区块（若 `Mc.game != null and Mc.game.player != null` 则取 `Mc.world.chunk_of(_Topo.floor_pos(Mc.game.player.global_position))`，否则 `Vector2i.ZERO`）。
     - 按排序后的列键顺序遍历（确保跨运行确定性！）：跳过 `col.state < _Column._GENERATED` 或 `radius > 0` 且切比雪夫距离 `> radius` 的列；
     - 对列内每个非空 `sec`（`sy in 0.._SECTION_COUNT - 1`）：循环 `speed` 次，用 `rng.randi_range(0, _CELLS - 1)` 抽格索引 `idx`，取 `state := sec.pal[sec.ids[idx]]`；若 `state != null and not state.is_air()`，换算世界坐标 `Vector3i(col.cx * 16 + lx, sy * 16 + _MIN_Y + ly, col.cz * 16 + lz)` 并调用 `cb.call(pos, state)`。
   - 零 T8 seam：参数 `cols`、`rng` 均不涉及 `world._xxx`；只用 `Mc.hooks.get_hook`、`Mc.world.chunk_of`、`Mc.game.player` 公开面。

2. **完整邻居更新与侧向支撑（扩展 `godot/mc_engine/internal/block_updates.gd`）**：
   - 保持 `enqueue_neighbors(pos: Vector3i, from_state: McBlockState = null) -> void` 向后兼容（1 参调用仍合法）：
     - 对 6 邻（`-X/+X/-Z/+Z/-Y/+Y`）入队，每条记录 `{"pos": p, "from": pos, "from_state": from_state}`；同一 tick 内对同一 `(p, pos)` 去重；队列总长受 `limit := int(_Rule.value(&"neighbor_update_limit"))` 上限保护（`limit <= 0` 时回落结构保护值 `1000`）。
   - `process_tick()`：
     - 取出本刻快照队列并清空，按序处理每条更新：
       1. `_check_support(pos)`：
          - `support == &"none"` 或空：跳过；
          - `support == &"floor"`：锚点 `pos + (0, -1, 0)`；
          - `support == &"ceiling"`：锚点 `pos + (0, 1, 0)`；
          - `support == &"side_north"`：锚点 `pos + (0, 0, 1)`；`&"side_south"`：`pos + (0, 0, -1)`；`&"side_east"`：`pos + (-1, 0, 0)`；`&"side_west"`：`pos + (1, 0, 0)`；
          - `support == &"side_facing"`（或方块属性 `attach == "wall"`）：读 `state.get_prop(&"facing")`，`"north"→(0,0,1)`、`"south"→(0,0,-1)`、`"east"→(-1,0,0)`、`"west"→(1,0,0)`（缺 `facing` 回落 `(0, -1, 0)`）；
          - 若锚点方块非空且 `a_def.hitbox == "full"` 且 `not a_def.is_fluid` → 有支撑；否则 `Mc.clock.schedule(1, ...)` 1 刻后以 `&"entity"` 移除（注意捕获 `pos` 而不捕获易释放 Node，沿用 `instance_id` 安全习惯）。
       2. 触发 `neighbor_update` 钩子：取 `cb := Mc.hooks.get_hook(&"neighbor_update")`，若 `cb.is_valid()` 且目标格仍在已加载列，调用 `cb.call(pos, state, from_pos, from_state)`（`from_state` 为空时兜底传 `Mc.world.get_block(from_pos)`）。
   - 注意不引入 T8 `param_seams`：`_world` 字段在 `block_updates.gd` 中只调公开方法 `is_loaded` / `get_block` / `edit`（沿用既有写法，严禁访问 `_world._xxx`）。

3. **代码与门禁铁律**：
   - 零注释（T9）、零公开 API 增员（T1）、零新 T8 seam、T3 仅用 `global_allow` 字面量（`0, 1, -1, 2, 3, 4, 6, 8, 15, 16, 20, 60, 255, 1000, 0.5, 1.0`；`4096` 写成 `16 * 16 * 16`）、`internal/` 零 `class_name`、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_random_tick_neighbors.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **随机刻零包静默**：未设 `random_tick_speed`（缺省 0）时挂 `random_tick` 钩子推进 10 刻 → 调用次数 0。
2. **随机刻采样与半径过滤**：填满 1 区段非空气方块、`random_tick_speed = 3`、`random_tick_radius = 1`，推进 10 刻 → 钩子恰好收到 30 次调用且坐标全落在该区段内；把第 2 列放到 `(5, 0)`（超半径 1）→ 远列 0 次调用。
3. **随机刻确定性**：同 `seed` 两次运行 5 刻 → 收到完全相同的 `pos` 序列。
4. **`neighbor_update` 钩子**：编辑中心格 → 下一刻 6 个相邻格各收到一次 `(pos, state, from_pos, from_state)` 回调；上限 `neighbor_update_limit = 3` 时单刻最多派发 3 条不死循环。
5. **侧向支撑 `side_facing` / `side_*`**：放置 `support = &"side_facing"` 且 `facing = "north"` 的梯子/壁挂火把，其南侧 `(0,0,+1)` 支撑墙被挖掉后 → 下一刻 +1 刻自动破坏掉落；挖掉非支撑侧方块 → 保持完好。

## 不要做
- 不修改 `mc_world.gd`、`chunk_mesher.gd`、`mc_player.gd`、`mc_entity.gd`、`rule_defaults.gd`、`rules.json`。
- 不运行 Godot / GUT；只写代码 + `npm run test:fast` + `npm run lint:gd`。

## 实测记录（2026-12-12，施工 glm-5.3-flash / 审查与验收 glm-5.4）

- 审查微调：`block_updates.gd::_anchor_of` 将 `attach == "wall"` 判定提前到 `match def.support` 之前，确保带 `support = floor` 的壁挂火把按朝向锚墙。
- 实测：`test_random_tick_neighbors.gd` **8/8 全绿**、`test_block_updates.gd` 全绿；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

