# W1-07 存档接口（`save` → Signal、`user://`、版本字段、只存脏列）
> 依赖：W1-06 · 预估 1.0 d · 上游：m1-w1-plan §1.8、engine-api §3.7（McSave 9 成员）、spec §8.1 存档行、API §6 T5 / 存档 round-trip（S-20）· 对应验收 A7

## 目标
`McSave` 服务 9 成员全部声明并实作核心 6 个：`save(slot) -> Signal`（可 await，Web 等 ≥ 1 s 再发）、`load / has / delete / list`、`register_fragment` 最小实现、`persistence_reliable`；`export_file / import_file` 桌面 / Web 文件对话框留 W3–4 接 HUD（本票 stub 返回 false）。存档布局按 §1.8：`meta.json` + **只存 `modified` 列**的逐列文件，版本字段 `format = 1`。

## 契约
> **W1 审查（R-03）前置三条时序约束——接线实现必须遵守，违反任一即丢档 / 挂死：**
> 1. **`end_world(save=true)` 必须 `await Mc.save.save()` 完成后再 teardown / 清列**——存档协程未读完列就清 `_columns` = 丢档（API §3 McGame 明文）。`_do_end` 因此是协程，`call_deferred` 启动照旧。
> 2. **`load(slot)` 不得早于调度器启动**：`start_world({save_slot})` 须先 `_ensure_scheduler()`（streamer 已 attach、可接收 mesh job），再 `Mc.save.load(slot)`；且载入的 modified 列若以 GENERATED 态入表，`recenter` 的 `is_loaded` 会跳过它们 → 永不 LIT/MESH → `_wait_area_ready` 挂死。载入列必须入表为 LOADING 并走 `_gen_commit`，或 load 后对这些列补 `_push_mesh_jobs`。
> 3. **save 期间冻结流式 tick**：`save()` 协程读列期间暂停调度器 / 流式器（或至少保证列不被 unload / 状态推进），存档完成后恢复，防读列时列被并发修改或卸载。
1. `godot/mc_engine/public/mc_save.gd`（`class_name McSave extends Node`，9 成员）：`var persistence_reliable: bool`（getter：`OS.is_userfs_persistent()`）· `func save(slot: int) -> Signal` · `func load(slot: int) -> bool` · `func has(slot: int) -> bool · func delete(slot: int) -> bool · func list() -> Array[Dictionary]`（`[{slot, version, saved_tick, label}]`，`label` = meta 的 `label` 或空）· `func export_file() -> bool · func import_file() -> bool`（stub：`push_warning("W3–4 接 HUD 文件对话框")` 返回 false）· `func register_fragment(id: StringName, on_save: Callable, on_load: Callable) -> void`（仅注册期：世界已开 → `push_error` 忽略；存入 `_fragments[id]`）。
2. `save(slot)`：`var shot := OneShot.new()` → `_do_save(shot, slot)`（协程，不 await）→ `return shot.done`。`_do_save`：`meta = {format: 1, api: Mc.version(), seed, tick_count, time_of_day, spawn_point, player: Mc.game.player?._save_dict(), entities: Mc.entities?._save_list()（W2-05 前为 []）, fragments: {id: {version: 1, data: on_save()}}}` → 写 `user://mc/slot<N>/meta.json` → 对每个 `modified && save_dirty` 的列写 `c_<cx>_<cz>.json`（`chunk_codec.encode`）并清 `save_dirty` → 发 `Mc.events.emit(&"save_saved", [slot])` → 桌面 `shot.ok(true)`；Web（`OS.has_feature("web")`）：`JavaScriptBridge.force_fs_sync()` → `await get_tree().create_timer(1.0).timeout` → `shot.ok(true)`。任一写失败 → `shot.ok(false)` 并 `push_error`。
3. `load(slot)`：`format != 1` → `push_warning` 返回 false；读 meta → `Mc.world._begin(seed)` → 列文件全部 `chunk_codec.decode` 成列（`state = GENERATED`、`modified = true`、`save_dirty = false`，网格由 streamer 推进）→ `tick_count` 恢复 → `fragments[id]` 逐个 `on_load(data, version)`（任一抛 / 返回 false → 记录，整体仍返回 true——片段失败不拖垮世界，但 `push_warning`）→ `Mc.events.emit(&"save_loaded", [slot])` → true。本票不恢复玩家 / 实体（W2-03 / W2-05 接 `_save_dict / _save_list` 的消费端）。
4. `godot/mc_engine/internal/chunk_codec.gd`（静态）：`encode(col) -> Dictionary`：`{"cx", "cz", "sections": {"<sy>": {"pal": [[def_id: String, props: Dictionary], …], "ids": Marshalls.raw_to_base64(col.ids)}}}`（只收非空区段；调色板只存到最大被引用索引 + 1）；`decode(dict) -> ChunkColumn`：`Mc.blocks.state(def_id, props)` 还原（未注册 id 原样保留 def_id），`base64_to_raw`，重算 `heightmap`。`save_format.gd`（静态）：`const FORMAT := 1`（T3 登记）· `slot_dir(slot) -> String`（`user://mc/slot<N>/`）· `meta_path / chunk_path(cx, cz)` · `write_json(path, dict) -> bool`（`FileAccess.open(WRITE)` + `store_string(JSON.stringify(dict))`）· `read_json(path) -> Dictionary`（不存在 → `{}`）· `remove_slot(slot)`。
5. 接入点：`Mc.save._on_unload(col)`（W1-06 streamer 调用）：`col.modified` → 写列文件；未 modified 但槽目录里残留同名文件 → 删除（上次存档的旧编辑被本次生成覆盖的情形）。自动存档：`McGame` 每 tick 检查 `Rule.value(&"autosave_interval_ticks")`（0 = 关）到期 `save(current_slot)`；`end_world(true)` 先 `await save(slot)`。`start_world({save_slot})` 把 `save_slot` 记为 `current_slot`。
6. `mc.gd` 按序在 `world` 之后加 `save`；`api_registry.json` 不改。`t3_numbers.json`：`save_format.gd` 的 1 登记理由"存档格式版本"。

## 验收
1. `--import` 零错误；`npm test` 全绿（T1：McSave ≤ 9；T5 仍绿——`mc_engine/` 内 `Time.get_ticks_usec / create_timer` 只出现在 `frame_scheduler.gd` 与 `mc_save.gd`，用 grep 自证写进实测记录）。
2. `GUT(res://tests/unit/test_save.gd)`（夹具同 W1-06；`before_each` 删 `user://mc/slot1/`）：① `start_world({seed: 1, view_radius: 3, save_slot: 1})` → `edit` 三格（一格在 y = −64 上方、一格树冠位置、一格水面）→ `var ok = await Mc.save.save(1)` → true → `DirAccess.dir_exists_absolute(slot_dir)`、文件数 = 修改列数 + 1、`list()[0].saved_tick == Mc.clock.tick_count`、`has(1)` 真；② `end_world(true)` → `load(1)` → 三格相等、其余随机 20 格与"同 seed 新世界"相同、`tick_count` 恢复；③ 卸载落盘：`stream_around` 走远使修改列卸载 → 该列文件存在；重走回来 → 三格仍在；④ 元数据坏：手改 meta `format = 99` → `load` false 且当前世界不动；列文件 JSON 截断 → `push_warning` 且该列按生成器重生成（不崩）；⑤ fragment：注册 `{id, on_save: -> {"n": 5}, on_load: (d, v) -> bool}` → save → load 后 `on_load` 收到 `{"n": 5}` 与 `version = 1`；⑥ `delete(1)` → `has` false、目录不存在；`persistence_reliable` 桌面 = true。
3. 票尾 `## 实测记录`：文件数、meta 大小、列文件大小、Web 分支未测声明。

## 不要做
- 不做压缩 / 二进制容器 / 迁移链 / zip 导出（后续票；P-16 的格式 ADR 另立）；不存未修改列；不存光照（重算）；不存计划刻（W5）。
- 不在 `mc_save.gd` 以外的引擎文件用 `FileAccess / DirAccess / JavaScriptBridge / user://`；不在引擎存墙钟时间戳（只存 `tick_count`）。
- 不实现 `export_file / import_file` 的真实对话框（W3–4）；不给内部文件加 `class_name`。

## 提示
- 协程启动写法：`_do_save(shot, slot)` 直接调用（不 await）即启动到第一个 `await`；`shot.done` 是 Signal，调用方 `await Mc.save.save(1)` 得到 `ok`。
- `JSON.stringify` 对 `Vector3i / Vector2i` 不识别 → meta 里全部转数组 `[x, y, z]`；`props` 里只会有 StringName / int / bool / String，`JSON` 会把 StringName 变 String，`decode` 时用 `StringName(...)` 还原键与值（`Mc.blocks.state` 内部归一化）。
- 测试里读 `user://` 用 `FileAccess.get_file_as_string(path)`；删目录先删文件再 `DirAccess.remove_empty_directory`。
- 自动存档的 tick 检查放在 `McGame._on_tick`（订阅 `Mc.clock.tick`），别在 `_process` 里。
- 日志 write 直写，禁 `| Out-File`；提交消息避免 `~` `#` em-dash。

## 实测记录
（完成后填：文件数 / 大小；round-trip 结果；grep 自证；偏差；≤ 15 行）
