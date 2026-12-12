# M3-06 `/` 命令引擎、持久化动态 GameRule 与命令栏 UI

## 目标
补齐沙盒控制面：① 运行期动态可持久化的 `GameRules` 系统（修改即同步覆盖对应引擎 `rule` 键并存档）；② 支持相对坐标 `~` 与包扩展的 `/` 命令引擎（12 条核心命令）；③ 零帧回调的 `chat` 命令栏 HUD 基场景。

## 契约

1. **动态 GameRule（填充 `godot/mc_engine/internal/gamerules.gd`，无 `class_name`）**：
   - 预置已在 `rule_defaults.gd::read()` 接入 `_GameRules.override_for(name)`、在 `mc_world.gd` 注册 `mc:gamerules` 存档片段并在 `_end()` 清理、在 `world_reset.gd` 调用 `_GameRules.reset()`。
   - 静态接口（零 T8 seam）：
     - `static func override_for(rule_key: StringName) -> Variant`：无覆盖快速返回 `null`；有覆盖返回覆写值（供 `Rule.read` 热路径 O(1) 读取）。
     - `static func get_rule(name: StringName, default: Variant = null) -> Variant`：先查 `_values`，否则查 `Rule.value(&"gamerule_defaults")`（带重入保护 `_in_defaults` 防与 `Rule.read` 递归），最后回 `default`。
     - `static func set_rule(name: StringName, raw_val: Variant) -> bool`：
       - 从 `gamerule_defaults` 查已知键与期望类型（`bool` / `int`）；若 `gamerule_defaults` 非空且不含 `name`，返回 `false`；
       - 支持字符串解析（`"true"/"false"` → `bool`，合法整数字符串 → `int`）；类型不符返回 `false`；
       - 写入 `_values[name] = val`，按 `gamerule_rule_map`（如 `"keepInventory" → "keep_inventory"`）写入 `_rule_overrides[mapped_key] = val`；
       - 发出 `Mc.events.emit(&"gamerule_changed", [name, val])` 并返回 `true`。
     - `static func list() -> Dictionary`：返回 `gamerule_defaults` 合并 `_values` 的浅副本。
     - `static func snapshot() -> Dictionary`：返回 `_values` 的字符串键字典用于存档。
     - `static func restore(data: Dictionary, _version: int = 1) -> bool`：清空并重放 `data` 中的覆盖，重建 `_rule_overrides`（须接受 `McSave` 传入的 `(data, version)` 双参）。
     - `static func reset() -> void`：清空 `_values` 与 `_rule_overrides`。

2. **命令引擎（新建 `godot/mc_engine/internal/command_engine.gd`，无 `class_name`）**：
   - `static func register(cmd: StringName, handler: Callable) -> void` / `static func unregister(cmd: StringName) -> void` / `static func reset_custom() -> void`（允许内容包/测试扩展自定义命令）。
   - `static func execute(raw: String, sender = null) -> Dictionary`：
     - 去掉首尾空白及前导 `/`；空串返回 `{"ok": false, "command": &"", "message": "空命令", "data": null}`。
     - 按空格分词，命令名转小写 `StringName`；优先查自定义注册表，否则分派内置 12 条命令：
       1. `gamemode <survival|creative|s|c|0|1>`：校验模式，发 `Mc.events.emit(&"mc:set_gamemode", [p, mode])`（零 T8 seam！）。
       2. `tp <x> <y> <z>`：支持 `~` / `~offset` 相对 `sender.global_position`，调用 `p.teleport(pos)`。
       3. `give <item_id> [count]`：无 `:` 自动补 `minecraft:`，校验 `Mc.items.has(id)`，向 `p.inventory.add(Mc.items.stack(id, count))`（默认 count = 1，上限 `16 * 4` = 64）。
       4. `time <set|add|query> <arg>`：`set` 支持 `day(1000)` / `noon(6000)` / `night(13000)` / `midnight(18000)` 或整数（注意 T3：`6000 = 6 * 1000`、`13000 = 13` 改 `15 - 2` × `1000`、`18000 = (16 + 2) * 1000` 或读 `rule("day_phases")`！优先从 `rule("day_phases")` 取命名相位更合规且零魔法数！）；`add` 增 `time_of_day`；`query daytime/gametime` 返回 `time_of_day` / `tick_count`。
       5. `weather <clear|rain|thunder>`：校验状态，发 `Mc.events.emit(&"mc:set_weather", [state])`。
       6. `gamerule <name> [value]`：无 value 查询 `GameRules.get_rule`，有 value 调用 `GameRules.set_rule`。
       7. `kill`：对目标玩家调用 `p.damage(1000.0, {"kind": &"void"})`。
       8. `clear [item_id]`：清空玩家背包全部槽位或移除指定 `item_id`。
       9. `summon <entity_id> [x y z]`：无 `:` 补 `minecraft:`，支持 `~` 坐标，调用 `Mc.entities.spawn(id, pos)`。
       10. `setblock <x> <y> <z> <block_id>`：无 `:` 补 `minecraft:`，校验 `Mc.blocks.has(id)`，调用 `Mc.world.edit(pos, Mc.blocks.state(id), &"pack")`。
       11. `fill <x1> <y1> <z1> <x2> <y2> <z2> <block_id>`：支持 `~`，求规范化起止点与尺寸，体积上限 `16 * 16 * 16` 防误炸，调用 `Mc.world.fill(mn, sz, Mc.blocks.state(id))`。
       12. `seed`：返回 `Mc.world.seed`。
     - 无论成功或失败均发出 `Mc.events.emit(&"chat_command", [sender, raw, result])` 并返回 `result`（含 `ok: bool`, `command: StringName`, `message: String`, `data: Variant`）。
   - 坐标解析纯函数：`static func parse_coord(tok: String, base: float) -> Dictionary` → `{"ok": bool, "value": float}`。

3. **命令栏 UI（新建 `godot/mc_engine/internal/hud/hud_chat.gd` + `godot/mc_engine/public/hud/chat_base.tscn`）**：
   - `hud_chat.gd` 继承 `Control`（无 `class_name`），`var screen_id: StringName = &"chat"`，**严禁 `_process` / `_physics_process`**（HUD 结构约束！）。
   - 子节点：历史日志列表 `Log`（`VBoxContainer` / `Label`）+ 输入框 `Input`（`LineEdit`）；`_ready()` 订阅 `chat_command` 事件追加日志行（上限保留 20 条），`_exit_tree()` 退订。
   - 提供 `func submit(text: String) -> Dictionary`（调用 `_CommandEngine.execute(text, Mc.game.player)` 并清空输入）与 `LineEdit.text_submitted` 连接（提交后经 `Mc.hud.close(self)` 关闭）。
   - `chat_base.tscn` 挂 `hud_chat.gd` 与对应节点结构，可经 `Mc.hud` 直接打开。

4. **代码与门禁铁律**：
   - 零注释（T9）、零公开 API 增员（T1）、零新 T8 seam、T3 引擎仅用 `global_allow` 字面量（`0, 1, -1, 2, 3, 4, 6, 8, 15, 16, 20, 60, 255, 1000, 0.5, 1.0`；`0.0` 用 `0` 替代）、`internal/` 零 `class_name`、HUD 零帧回调、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_commands_gamerules.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **GameRule 生效与映射**：`/gamerule keepInventory true` → `Rule.value(&"keep_inventory")` 变为 `true` 且发 `gamerule_changed`；`/gamerule randomTickSpeed 10` → `Rule.value(&"random_tick_speed") == 10`；非法类型 `/gamerule keepInventory abc` 或未知规则名返回 `ok == false`。
2. **GameRule 存档持久化**：修改 `keepInventory` 与 `randomTickSpeed` 后 `Mc.save.save(slot)` → 清空覆盖 → `Mc.save.load(slot)` → 恢复原覆写值且 `Rule.value` 同步恢复。
3. **12 条核心命令**：逐条测试 `/gamemode creative` & `survival`、`/tp ~5 10 ~-2`、`/give oak_planks 8`、`/time set night` & `add 200` & `query daytime`、`/weather rain` & `clear`、`/gamerule`、`/clear`、`/setblock`、`/fill`、`/summon`、`/seed`、`/kill`；验证 `chat_command` 事件载荷 `[sender, raw, result]`。
4. **自定义命令与零包安全**：`CommandEngine.register(&"ping", ...)` 可执行自定义命令；零包下 `/give unknown` 与 `/setblock 0 0 0 unknown` 返回 `ok == false` 且无引擎报错。
5. **命令栏 HUD**：实例化 `chat_base.tscn` 打开后 `submit("/seed")` 更新日志并执行命令，退树后无泄漏。

## 不要做
- 不修改 `rule_defaults.gd`、`mc_world.gd`、`mc_player.gd`、`mc_hud.gd`、`mc_input.gd`、`weather.gd`（已由预置完成挂点）。
- 不运行 Godot / GUT；只写代码 + `npm run test:fast` + `npm run lint:gd`。

## 实测记录（2026-12-12，施工 glm-5.3-flash / 审查与验收 glm-5.4）

- 审查优化：`gamerules.gd` 移除与 `rule_defaults.gd` 的循环 preload（直接经 `Mc.hooks.get_hook(&"rule")` 读缺省/映射表）并兼容 `String` / `StringName` 字典键；`test_commands_gamerules.gd` 修正 `Vector2i.y` 与 `assert_gte` 拼写并登记进 `SHARED_USER_DIR`。
- 实测：`test_commands_gamerules.gd` **6/6 全绿**、`test_save.gd` / `test_t4_trial_pack.gd` 全绿；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

