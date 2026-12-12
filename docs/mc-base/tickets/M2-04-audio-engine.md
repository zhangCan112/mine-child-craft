# M2-04 McAudio 音效与音乐引擎完整实装 + 自动事件派发

## 目标
将 `McAudio` 从当前仅 `set_volume` 可用的 stub 升级为完整的音效与音乐引擎底座：支持 2D / 3D 空间定位复音池、按 tick 计时的同类冷却去重、多变体音效轮播、BGM 情绪播放与停止、语音槽 `play_voice` 真实信号回执、Web 短音效预热、基于公开事件总线自动派发方块/战斗/爆炸/拾取音效，以及 `McPacks` 自动加载 `manifest.sounds` 并随包卸载回滚。

## 契约

1. **零公开 API 扩容（T1）**：
   - `godot/mc_engine/public/mc_audio.gd` 严格维持现有 **6 个公开成员**，签名不变：
     - `register_sounds(map: Dictionary) -> void`
     - `play(event: StringName, at := Vector3.INF, pitch := 1.0) -> void`
     - `set_music(mood: StringName) -> void`
     - `stop_music(fade := 1.0) -> void`
     - `play_voice(line_id: StringName) -> Signal`
     - `set_volume(bus: StringName, linear: float) -> void`
   - 所有新增辅助函数与字段一律 `_` 前缀，不暴露新公开成员。

2. **音效池与音乐调度 `godot/mc_engine/internal/audio_pool.gd`（新建，无 `class_name`）**：
   - 继承 `Node`，由 `McAudio._ready()` 实例化挂为子节点（`process_mode = Node.PROCESS_MODE_ALWAYS`）。
   - **复音池**：
     - 预建/惰性复用 `AudioStreamPlayer`（2D，用于 `at == Vector3.INF` 或 UI 音效）与 `AudioStreamPlayer3D`（用于有限坐标 `at.is_finite()` 3D 空间音效）；
     - 复音上限：触屏（`Mc.input != null and Mc.input.is_touch`）读 `Rule.read(&"audio_max_polyphony_touch", 8)`，桌面读 `Rule.read(&"audio_max_polyphony_desktop", 16)`；
     - 超过复音上限时，新播放请求优先复用空闲槽，全忙则丢弃（不崩溃、不无限创建节点）。
   - **同类冷却去重（严禁墙钟！）**：
     - 使用 `Mc.clock.tick_count`（`Mc.clock == null` 时视为 `0`）记录每个 `event` 上次播放的 tick；
     - 若距离上次播放 `< int(Rule.read(&"audio_cooldown_ticks", 1))` 且 `cooldown > 0`，跳过本次播放。
   - **声音注册表与随包回滚**：
     - 支持 `register_sounds(map)` 的值为 `AudioStream` 或 `Array`（元素为 `AudioStream`，多变体循环轮播，用确定性索引轮换不碰全局随机）；
     - 维护包归属（`_begin_pack(id)` / `_end_pack()` / `_rollback(id)`）：卸包时摘除该包注册的音效并恢复之前被覆盖的同名条目（或删除）。
   - **总线路由**：
     - 若 `AudioServer.get_bus_index("sfx") >= 0` 则短音效路由到 `"sfx"`，否则 `"Master"`；BGM 路由到 `"music"`（无则 `"Master"`）；语音路由到 `"voice"`（无则 `"Master"`）。
   - **BGM 状态机**：
     - `set_music(mood)`：若 `mood == &"none"` 或空 → 调 `stop_music()`；否则查事件名 `StringName("music." + String(mood))`（或直接 `mood`），若有已注册流则在内部 BGM `AudioStreamPlayer` 上播放（相同 mood 不重复重头播）；记住当前 `current_mood` 供测试断言；
     - `stop_music(fade)`：停止当前 BGM 并清空 `current_mood`（若在树中且 `fade > 0` 可用 `create_tween()` 渐隐音量后停播，headless/立即停止安全无报错）。
   - **语音槽 `play_voice(line_id) -> Signal`**：
     - 内部类 `class _VoiceShot extends RefCounted: signal done(status: String)`（不改 `internal/one_shot.gd`！）；
     - 查 `line_id` 或 `StringName("voice." + String(line_id))`；未找到或非 `AudioStream` → 用 `call_deferred` 发出 `done.emit("failed")`（保证调用方 `await Mc.audio.play_voice(...)` 绝不会因同步提前触发而挂死！）；
     - 找到有效流 → 用专用语音 `AudioStreamPlayer` 播放，监听 `finished` 一次后发 `done.emit("played")`（若在 headless 驱动下 `playing` 立即为 false，也通过 `call_deferred` 发出 `"played"` 避免测试挂死）。
   - **Web 短音效预热**：
     - 提供内部 `prewarm_short_sounds() -> void`：遍历已注册流，对 `get_length() <= 1.0` 且未预热过的流做一次静音触发记录，标记 `_prewarmed` 集合。
   - **可测白盒记录**：保留最近播放记录列表（上限 `16` 条，环写或裁剪）如 `recent_plays: Array[Dictionary]`（含 `event`, `at`, `pitch`, `tick`, `is_3d`），方便 headless GUT 精准断言音效派发。

3. **自动事件音效连线 `godot/mc_engine/internal/audio_events.gd`（新建，无 `class_name`）**：
   - 继承 `RefCounted`，由 `McAudio._ready()` 实例化并 `attach()`（在 `_exit_tree()` 中 `detach()` 调 `Mc.events.off_all(self)`）。
   - 仅使用公开 API `Mc.events.on` 与 `Mc.audio.play`（**零 T8 seam**！）。
   - 订阅以下事件（注意 **T10 事件订阅签名**：handler 参数个数必须精确匹配 `engine-api-v0.1.md` §3.10 载荷个数！）：
     - `&"block_broken"`：`func _on_block_broken(pos: Vector3i, state: McBlockState, _player) -> void` → 读 `state.def().sound_group`（缺省 `&"stone"`），播 `StringName("dig." + String(grp))`，位置 `Vector3(pos) + Vector3(0.5, 0.5, 0.5)`；
     - `&"block_edited"`：`func _on_block_edited(pos: Vector3i, _old: McBlockState, new_st: McBlockState, cause: StringName) -> void` → 仅当 `cause == &"player_place"` 且 `new_st != null` 且非空，读 `new_st.def().sound_group`，播 `StringName("place." + String(grp))`，位置 `Vector3(pos) + Vector3(0.5, 0.5, 0.5)`；
     - `&"explosion"`：`func _on_explosion(center: Vector3, _power: float) -> void` → 播 `&"entity.generic.explode"`，位置 `center`；
     - `&"entity_hurt"`：`func _on_entity_hurt(entity: McEntity, _amount: float, _source: Dictionary) -> void` → 播 `&"entity.generic.hurt"`，位置 `entity.global_position`（判 valid）；
     - `&"entity_died"`：`func _on_entity_died(entity: McEntity, _cause: StringName) -> void` → 播 `&"entity.generic.death"`，位置 `entity.global_position`（判 valid）；
     - `&"item_picked_up"`：`func _on_item_picked_up(player, _stack: McStack) -> void` → 播 `&"entity.item.pickup"`，位置 `player.global_position`（判 valid）；
     - `&"item_broke"`：`func _on_item_broke(player, _item_id: StringName) -> void` → 播 `&"entity.item.break"`，位置 `player.global_position`（判 valid）；
     - `&"player_died"`：`func _on_player_died(player) -> void` → 播 `&"entity.player.death"`，位置 `player.global_position`（判 valid）。

4. **`McPacks` 支持 `manifest.sounds` 自动加载与回滚（`godot/mc_engine/public/mc_packs.gd`）**：
   - 将 `Mc.audio` 加入 `_registries()` 返回数组（确保 `Mc.audio._begin_pack / _end_pack / _rollback` 随包生命周期执行；注意不增加任何 `Mc.audio._xxx` 直接调用，保持 T8 `counts` 为 3！）。
   - 在 `load()` 中，若 `manifest.has("sounds")`（字符串相对路径如 `"sounds/sounds.json"`），读取该 JSON 字典 `{ "event.name": "rel/path.ogg" | ["rel/a.ogg", ...] }`，用 `ResourceLoader.load(pack_dir + "/" + rel)` 装载 `AudioStream` 后调用 `Mc.audio.register_sounds(sound_map)`（若某音轨路径不存在则 `push_warning` 并跳过该条目，不阻断整包加载）。

5. **代码与门禁铁律**：
   - **零注释**（T9）：所有新增/修改的 `.gd` 文件（含测试文件）严禁任何 `#` 注释（除 `# gdlint…`）。
   - **T3 零数值**：`mc_engine/` 内只允许 `global_allow` 字面量（`0, 1, -1, 2, 3, 4, 6, 8, 15, 16, 20, 60, 255, 1000, 0.5, 1.0`），严禁写 `0.0`、`12` 等不在白名单的数字，严禁改 `t3_numbers.json`！
   - **零墙钟**：绝不调用 `Time.get_ticks_*` / `OS.get_ticks_*`（冷却全走 `Mc.clock.tick_count`）。
   - **T8 零新增 seam**：不新增 `Mc.<svc>._xxx`，不新增 `param_seams` / `alias_seams` / `reflect_counts`。
   - **GDScript Tab 缩进**，通过 `gdlint`。

## 验收

新建 `godot/tests/unit/test_audio.gd`（零注释，用 `AudioStreamWAV.new()` 构造程序化短音频流，不依赖外部 `.ogg` 资产，在 `after_each` 清理注册与复位）：
1. **注册与 2D/3D 播放**：注册 2D/3D 测试音效，调用 `Mc.audio.play(&"test.ui")`（`at = Vector3.INF`）与 `Mc.audio.play(&"test.hit", Vector3(1, 2, 3), 1.0)`，断言池记录正确识别 `is_3d == false/true` 与坐标/音高。
2. **多变体轮播**：注册 `Array` 包含 2 个 `AudioStreamWAV`，连续错开冷却 tick 播放 2 次，断言轮流选中两个流。
3. **tick 级冷却去重**：同一 tick 内连播 2 次同一事件 → 仅记录 1 次；推进 tick ≥ 冷却后可再播。
4. **复音上限**：超过上限连播不同事件不崩溃，池节点总数不超过上限（桌面 16 / 触屏 8）。
5. **BGM 切换与停止**：注册 `music.day` / `music.night`，调用 `set_music(&"day")` → `current_mood == &"day"`；再调 `set_music(&"night")` 切换；`stop_music(0)` 后清空。
6. **语音槽 `play_voice` 信号契约**：
   - 未注册语音 `await Mc.audio.play_voice(&"missing.line")` → 返回 `"failed"`（不挂死）；
   - 已注册语音 `await Mc.audio.play_voice(&"ok.line")` → 返回 `"played"`（不挂死）。
7. **事件总线自动派发**：发射 `block_broken`（石块 `sound_group = &"stone"`）、`block_edited(player_place)`、`explosion`、`item_picked_up`，断言自动触发对应音效事件名（`dig.stone` / `place.stone` / `entity.generic.explode` / `entity.item.pickup`）。
8. **随包加载与卸载回滚**：注册测试音效归属包后触发回滚，音效被摘除；`set_volume` 总线音量与静音行为保持通过。

## 不要做
- 不修改 `mc_world.gd`、`mc_player.gd`、`mc_save.gd`、`rule_defaults.gd`、`rules.json`、`t3_numbers.json`（Wave 1 写域互斥）。
- 不修改 `internal/one_shot.gd`（语音信号用私有内部类 `_VoiceShot`）。
- 不下载或导入大型 `.ogg` 音频资产包（音效资产导入另开后续资产票）。
- 不运行 Godot / GUT（由 lead 统一安排运行窗口）；仅写代码与跑 `gdlint`。

## 提示
- `Mc.audio` 的 `_ready()` 里 `Mc.events` 已经加载完毕（见 `engine-api-v0.1.md` §1 加载序：`events` ① 在 `audio` ⑪ 之前），直接 `Mc.events.on(...)` 即可。
- 记得 `test_audio.gd` 中不要触发未登记的自定义事件（要测事件派发请使用 `EVENTS` 已有事件名或带命名空间前缀的事件名）。
- 注意 `mc_audio.gd` 中 `register_sounds` 若在测试中未经过 `Mc.packs.load` 直接调用（`_loading_id == &""`），仍应允许注册并归属 `&""`（不随任何包回滚），这样兼容单元测试和直接调用。
- 仅写代码与跑 `gdlint`，不要运行 Godot。

## 实测记录（2026-12-12，施工 glm-5.3-flash / 审查与验收 glm-5.4）

- 审查与首轮实测修正 5 处：`audio_pool.gd` 预热静音防发声、`_recent_plays` 补 `stream` 并兼容 BGM/语音多变体数组、`_pending_shots` 强引用 `_VoiceShot` 防 `RefCounted` 悬空释放；`audio_events.gd::_pos_of` 放宽 `Variant` 入参；`test_audio.gd` 用真 `McPlayer` 测 `player_died` 联动。
- 实测：`test_audio.gd` **9/9 全绿**（2D/3D 复音池、双变体轮播、tick 冷却、复音上限 16、BGM 切换停止、语音 `"played"`/`"failed"` 信号、8 事件自动派发、随包回滚、音量静音）；`test_event_subscriptions.gd`（T10）5/5、`test_pause_settings.gd` 7/7 全绿；`npm run test:fast` 78/78、`npm run lint:gd` 零错误；T1 M 180 / T8 48 不动。

