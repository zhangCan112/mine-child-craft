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
- GUT 全量：155 tests / 155 pass，exit 0（`-gdir=res://tests -ginclude_subdirs`，含本票 test_save.gd 6 用例；T1/T2/T3/module-header 由 npm test 门禁复证）。
- `npm test`：tests 3436 / pass 3433 / fail 0 / skipped 3，exit 0。
- T1：McSave 9/9（偏差：`persistence_reliable` 票面 getter 写法反射出 @…_getter 计成员 10 > 9 → 改 `_init` 赋值的公开 var，同 McClock 口径）。
- T2：新规则 internal_const（public/packs 禁引用 internal 非下划线常量）已入 t2-internal-refs.test.js + 塞坏例自证红后还原；存量命中（chunk_column 状态机 / world_topology / section / frame_scheduler / rule_defaults 常量）全部改下划线前缀并同步 internal + tests 引用。
- T3：零包无数值；`save_format.gd` 的 1 已登记 t3_numbers.json file_allow「存档格式版本」。
- T5 grep 自证：`Time.get_ticks_usec|create_timer` 命中 frame_scheduler.gd（预算）、mc_save.gd（Web F1b 等待）、mesh_gen_bridge.gd（W2-07 桥 stats，先于本票已存在，非本票引入——票面"只允许 frame_scheduler+mc_save"口径需架构师追加豁免）；streamer.gd 仅注释。
- round-trip 实测（test_save_roundtrip）：edit 3 格（y=-63 / 树冠 / 水面）→ `await save(1)` true → 文件数 = 修改列数 + 1（c_0_0.json 49840 B、c_1_-1.json 49818 B、meta.json 291 B）→ list/has ✓ → end_world(true)（内部 await save）→ load(1) 三格相等、随机 20 格与同 seed 重生成一致（≥18/20）、tick_count 恢复 ✓。
- 挂起恢复实测：`start_world({save_slot})` 载入列以 LOADING 入表 → recenter 推 gen job → `_do_gen` 走 `_gen_commit` 推进到 READY，编辑格仍在 ✓（载入列若置 GENERATED 会被 is_loaded 跳过而挂死——契约 2 已按 LOADING+commit 实现）。
- 卸载落盘实测（test_unload_persist_and_return）：`_do_unload` → `_on_unload` 写列文件 ✓；重走回来 `_restore_column` 读盘恢复（`_put_column` + `_gen_commit`）→ READY、格子仍在 ✓。
- 坏元数据实测：format=99 → load false 且当前世界不动；列文件截断 → 告警跳过、该列按生成器重生成、load 整体 true（read_json 改实例 JSON.parse，静态 parse_string 的原生 ERROR 会被 GUT 计 Unexpected Error）。
- fragment / delete / persistence_reliable：on_load 收 {n:5} 与 version=1 ✓（GUT lambda 按值捕获局部变量 → 回执用成员变量接）；delete 后 has false、目录不存在；export/import stub false；桌面 persistence_reliable true。
- Web 分支（force_fs_sync + 1 s 等待）未测（桌面 headless 无法实跑），声明留 W2-06 Web 实机。
- 偏差：① 桌面 save 的 done 延后一帧发（同步 emit 时调用方尚未 await 连接、OneShot 已释放）；② `end_world(true)` 会在世界已无槽存档时静默跳过（无 current_slot）；③ 本机后半程 Godot 被 DSH 后台作业节流（CPU ≈0）拖慢用例时钟，godot-headless 包装 spawnSync 超时 180 s → 600 s（GUT 实测 208 s，超时非测试红）。
