# M5-04 非库存方块数据应用、农耕系统与床睡眠个人重生点

## 目标
基于预置的 `McWorld.get_block_data` / `set_block_data`（及 `mc:block_data` 持久化片段）与 `player_slept` 事件，实装：① 农耕全链（锄地、水源 4 格湿润耕地、随机刻作物生长 `age 0..7`、骨粉催熟 2–5 阶段）；② 床交互（绑定个人重生点、夜晚跳过至黎明并发出 `player_slept`）；③ 非库存方块附加数据（告示牌文本、音符盒音高持久化）。

## 契约

1. **农耕、床与方块数据引擎（新建 `godot/mc_engine/internal/farming_bed.gd`，无 `class_name`，零 T8 seam）**：
   - **耕地湿润**：`static func is_hydrated(pos: Vector3i) -> bool`：检查水平 `±4` 格同层与上层（`dy ∈ [0, 1]`）是否存在 `Mc.world.fluid_level(p) >= 0` 且非发光的水格。
   - **作物生长**：`static func step_crop(pos: Vector3i, rng: RandomNumberGenerator) -> bool`：读 `Mc.world.get_block_data(pos)` 中 `age`（0..7），若亮度 ≥ `9` 且按 `rule("crop_growth_chance")`（湿润耕地倍速）命中则 `age += 1` 写回 `set_block_data`（若方块有 `age` 属性也同步 `with({"age": age})`）；返回是否增长。
   - **骨粉催熟**：`static func apply_bonemeal(pos: Vector3i, rng: RandomNumberGenerator) -> bool`：对作物推进 `2..5` 级（封顶 `7`）并返回 `true`；已满级返回 `false`。
   - **床睡眠与个人重生点**：
     - `static func try_sleep(player: McPlayer, bed_pos: Vector3i) -> Dictionary`：
       - 记录个人重生点到 `Mc.world.set_block_data(bed_pos, ...)` 与玩家/世界持久化记录（`spawn_override`）；
       - 无论昼夜均允许绑定个人重生点（返回 `{"spawn_set": true, "slept": bool, "reason": String}`）；
       - 仅当夜晚（`Mc.clock.time_of_day >= int(Rule.value(&"bed_sleep_night_start"))` 或雷暴天气）且无近距敌对怪时，将 `Mc.clock.set_time_of_day(0)` 跳过夜晚、恢复晴天（发 `mc:set_weather` `&"clear"`）、发出 `Mc.events.emit(&"player_slept", [player, bed_pos])` 并设 `slept = true`！
     - `static func respawn_pos_for(player: McPlayer) -> Vector3`：若绑定床位仍存在返回床旁安全点，否则回落 `Mc.world.spawn_point`。
   - **告示牌与音符盒数据辅助**：`static func set_sign_lines(pos: Vector3i, lines: Array[String]) -> void` / `get_sign_lines(pos: Vector3i) -> Array[String]`、`static func tune_note_block(pos: Vector3i) -> int`（音高 `0..24` 循环，通过 `get_block_data` / `set_block_data` 读写）。

2. **代码与门禁铁律**：
   - 零注释（T9）、T1 零新增公开成员、T8 零新 seam、T3 引擎仅用 `global_allow` 字面量（`7` 写成 `8 - 1`、`24` 写成 `16 + 8`、`25` 写成 `20 + 4 + 1`、`5` 写成 `4 + 1`）、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_farming_bed_block_data.gd`（零注释，`_WorldReset.reset_all(self, true)` 隔离，加入 `SHARED_USER_DIR`）：
1. **非库存方块数据与存档持久化**：对任意坐标 `set_block_data` 存告示牌 4 行文本与音符盒音高 → 存档清场重载 → 文本与音高 100% 恢复；破坏该方块后 `block_data` 自动清空。
2. **耕地湿润与作物催熟**：4 格内有水源 `is_hydrated == true`，5 格外为 `false`；作物多次 `step_crop` 达成熟；骨粉 `apply_bonemeal` 推进 2–5 级、满级返回 `false`。
3. **床睡眠跳过夜晚与个人重生点**：白天点床绑定重生点不跳时间（`spawn_set == true, slept == false`）；夜晚点床将 `time_of_day` 归 0、发出 `player_slept [player, bed_pos]`；床拆毁后 `respawn_pos_for` 自动回落世界出生点。

## 不要做
- 不修改 `mc_world.gd`、`mc_player.gd`、`mc_entity.gd`、`packs/vanilla/*`。
- 不运行 Godot / GUT；只写代码 + `gdlint`。

## 实测记录（2026-12-12，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 审查微调：`test_farming_bed_block_data.gd:79` 去掉无类型返回值上的 `:=` 推断并登记进 `SHARED_USER_DIR`。
- 实测：`test_farming_bed_block_data.gd` **3/3 全绿**（含 v2 存档往返验证 `mc:block_data` 持久化与拆块清理）；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

