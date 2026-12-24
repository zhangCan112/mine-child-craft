extends GutTest

const VANILLA := "res://packs/vanilla"
const BASEMENT := "res://packs/basement"
const SLOT: int = 1001
const SPAWN := Vector3(0.5, 56, 0.5)
const GLOW := "minecraft:glowstone"
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")

var _play: Node = null
var _flow: Node = null

func before_all() -> void:
	ProjectSettings.set_setting("mc/world/view_radius_chunks", 2)

func after_all() -> void:
	ProjectSettings.clear("mc/world/view_radius_chunks")

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA) or Mc.packs.has(&"vanilla"), "vanilla 已加载")
	assert_true(Mc.save.delete(SLOT), "槽 1001 清空")

func after_each() -> void:
	Mc.events.off_all(self)
	if _flow != null and is_instance_valid(_flow):
		_flow.quit_after_close = true
	if Mc.game.player != null and is_instance_valid(Mc.game.player):
		await Mc.game.end_world(false)
	_play = null
	_flow = null
	await get_tree().process_frame
	Mc.save.delete(SLOT)
	Mc.packs.unload(&"basement")
	Mc.packs.unload(&"vanilla")
	_WorldReset.reset(self)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	get_tree().auto_accept_quit = true

func _spawn_play() -> void:
	_play = load("res://app/play.tscn").instantiate()
	add_child_autofree(_play)
	_flow = _play.get_node("BasementFlow")
	await get_tree().process_frame
	await get_tree().process_frame

func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func _wait_player(empty_first := false) -> bool:
	if empty_first:
		for i in range(600):
			if Mc.game.player == null or not is_instance_valid(Mc.game.player):
				break
			await get_tree().process_frame
	var n := 0
	while n < 1800 and (Mc.game.player == null or not is_instance_valid(Mc.game.player)):
		n += 1
		await get_tree().process_frame
	if Mc.game.player == null:
		return false
	await _ticks(4)
	return true

func _button() -> Button:
	if _play == null or _play._title == null:
		return null
	return _play._title.get_node_or_null("PanelMain/BtnBasement") as Button

func _enter_via_button() -> bool:
	var btn := _button()
	assert_not_null(btn, "标题屏有建造模式按钮")
	if btn == null:
		return false
	btn.pressed.emit()
	return await _wait_player()

func _check_title_button(skin: StringName, tag: String) -> void:
	var prev: StringName = Mc.hud._current_skin
	Mc.hud.set_skin(skin)
	await _spawn_play()
	var title: Control = _play._title
	assert_not_null(title, "%s：标题屏在" % tag)
	if title == null:
		Mc.hud.set_skin(prev)
		return
	var names: Array = []
	for c in title.get_node("PanelMain").get_children():
		names.append(String(c.name))
	print("check_title tag=%s path=%s children=%s" % [tag, title.scene_file_path, " ".join(names)])
	var btn := _button()
	assert_not_null(btn, "%s：有 BtnBasement" % tag)
	if btn == null:
		Mc.hud.set_skin(prev)
		return
	assert_true(title.scene_file_path.contains(String(skin)), "%s：主菜单走当前皮肤" % tag)
	assert_eq(btn.text, "建造模式", "%s：按钮文字" % tag)
	var font: Font = btn.get_theme_font("font")
	for i in range(btn.text.length()):
		assert_true(font.has_char(btn.text.unicode_at(i)), "R-13：%s 字体有「%s」的字形" % [tag, btn.text[i]])
	var canvas := Rect2(Vector2.ZERO, title.get_viewport_rect().size)
	var rect := btn.get_rect()
	assert_true(rect.size.y >= 20.0, "%s：按钮高度 %.0f" % [tag, rect.size.y])
	assert_true(canvas.encloses(rect), "%s：按钮在画布内 %s / %s" % [tag, rect, canvas])
	for child in title.get_node("PanelMain").get_children():
		if child is Control and child != btn and (child as Control).visible:
			assert_false(rect.intersects((child as Control).get_rect()), "%s：不与 %s 重叠" % [tag, child.name])
			assert_false(rect.grow(2.0).intersects((child as Control).get_rect()), "%s：与 %s 之间至少留 2 像素" % [tag, child.name])
	assert_false(Mc.packs.has(&"basement"), "%s：没点按钮前包不加载" % tag)
	print("title_button %s text=%s rect=%s canvas=%s" % [tag, btn.text, rect, canvas])
	Mc.hud.set_skin(prev)

func test_title_has_basement_button_in_desktop_skin() -> void:
	await _check_title_button(&"java_desktop", "桌面")

func test_title_has_basement_button_in_touch_skin() -> void:
	await _check_title_button(&"bedrock_touch", "触屏")

func test_button_enters_creative_basement_world() -> void:
	await _spawn_play()
	assert_true(await _enter_via_button(), "点按钮进世界")
	var p: McPlayer = Mc.game.player
	if p == null:
		return
	assert_eq(String(p.get_meta(&"game_mode", "")), "creative", "进场即创造")
	assert_true(Mc.packs.has(&"basement"), "包已加载")
	assert_true(Mc.packs._entries[&"basement"].is_active(), "会话激活")
	assert_eq(String(Mc.hooks.get_hook(&"rule").call(&"worldgen_profile", "")), "basement", "剖面 = basement")
	assert_eq(Mc.game._current_slot, SLOT, "专用槽")
	assert_almost_eq(p.global_position.x, SPAWN.x, 0.01, "出生在大厅正中")
	assert_almost_eq(p.global_position.y, SPAWN.y, 0.01)
	assert_almost_eq(p.global_position.z, SPAWN.z, 0.01)
	assert_true(_flow.is_active(), "流程节点在会话中")
	assert_false(get_tree().auto_accept_quit, "会话期关窗由流程接管")
	assert_null(_play._title, "标题屏已关")

func test_play_on_basement_slot_routes_to_basement() -> void:
	await _spawn_play()
	assert_true(await _enter_via_button(), "先经按钮建一个建造档")
	await Mc.game.end_world(true)
	await get_tree().process_frame
	await get_tree().process_frame
	assert_false(_flow.is_active(), "存档退出后会话结束")
	assert_eq(get_tree().auto_accept_quit, true, "关窗处理交还缺省")
	var title: Control = _play._title
	assert_not_null(title, "回到标题屏")
	if title == null:
		return
	assert_false(Mc.packs._entries[&"basement"].is_active(), "包仍在但会话已停")
	assert_eq(String(Mc.hooks.get_hook(&"rule").call(&"worldgen_profile", "")), "overworld", "规则已恢复")
	var idx: int = title._slot_ids.find(SLOT)
	assert_gt(idx, -1, "存档列表里有槽 1001")
	if idx <= -1:
		return
	title._on_slot_selected(idx)
	(title.get_node("PanelMain/BtnPlay") as Button).pressed.emit()
	assert_true(await _wait_player(true), "按 Play 进槽 1001")
	assert_true(_flow.is_active(), "转去建造流程")
	assert_eq(String(Mc.hooks.get_hook(&"rule").call(&"worldgen_profile", "")), "basement", "剖面 = basement")
	assert_eq(String(Mc.game.player.get_meta(&"game_mode", "")), "creative")

func test_reset_rebuilds_pristine_world() -> void:
	await _spawn_play()
	assert_true(await _enter_via_button(), "进世界")
	var mark := Vector3i(5, 56, 5)
	assert_true(Mc.world.edit(mark, Mc.blocks.state(GLOW), &"player_place"))
	Mc.game.player.inventory.set_slot(0, McStack.new())
	var ticks := [0]
	var counter := func(_n: int) -> void: ticks[0] += 1
	Mc.clock.tick.connect(counter)
	await _flow.reset()
	assert_true(await _wait_player(), "重置后重新进世界")
	Mc.clock.tick.disconnect(counter)
	print("reset_reload_ticks=%d (headless, view_radius=2, 20 tps)" % ticks[0])
	assert_true(Mc.world.get_block(mark).is_air(), "重置后改动消失")
	assert_eq(Mc.game.player.inventory.get_slot(0).item_id, &"minecraft:iron_shovel", "快捷栏回到预填")
	assert_true(_flow.is_active(), "重置后会话重新激活")
	assert_false(_play._ended, "重置途中没有进入「世界已结束」状态")
	assert_false(Mc.save.has(SLOT), "重置后在新改动自动落盘前槽是空的")

func test_r_key_triggers_reset_and_is_ignored_outside_session() -> void:
	await _spawn_play()
	await _tap_action(&"mc_basement_reset")
	await _ticks(2)
	assert_false(_flow.is_resetting(), "标题屏上按 R 不触发重置")
	assert_null(Mc.game.player, "没有因此进世界")
	assert_true(await _enter_via_button(), "进世界")
	var mark := Vector3i(5, 56, 5)
	assert_true(Mc.world.edit(mark, Mc.blocks.state(GLOW), &"player_place"))
	await _tap_action(&"mc_basement_reset")
	assert_true(await _wait_player(true), "按 R 后世界重开")
	assert_true(Mc.world.get_block(mark).is_air(), "改动被清掉")

func test_reset_during_reload_is_ignored() -> void:
	await _spawn_play()
	assert_true(await _enter_via_button(), "进世界")
	var mark := Vector3i(5, 56, 5)
	assert_true(Mc.world.edit(mark, Mc.blocks.state(GLOW), &"player_place"))
	var starts := [0]
	Mc.events.on(&"world_started", func(_s: int, _slot: int) -> void: starts[0] += 1)
	_tap_action(&"mc_basement_reset")
	for i in range(600):
		if Mc.game.player == null or not is_instance_valid(Mc.game.player):
			break
		await get_tree().process_frame
	await _ticks(2)
	await _tap_action(&"mc_basement_reset")
	assert_true(await _wait_player(), "重载窗口里再按 R，世界仍然开出来")
	await _ticks(2)
	assert_eq(starts[0], 1, "只开了一次世界")
	assert_true(_flow.is_active(), "会话仍在")
	assert_null(_play._title, "没有落回标题屏")
	assert_true(Mc.world.get_block(mark).is_air(), "改动被清掉")

func _screen_depth() -> int:
	return Mc.hud._stack.size()

func _back_home(p: McPlayer, max_ticks: int) -> bool:
	for i in range(max_ticks):
		if is_instance_valid(p) and p.global_position.distance_to(SPAWN) < 0.05:
			return true
		await _ticks(1)
	return false

func _trace_entry(max_frames: int) -> Dictionary:
	var exposed := 0
	var player_frame := -1
	var hall_frame := -1
	for f in range(max_frames):
		await get_tree().process_frame
		var p: McPlayer = Mc.game.player
		var has := p != null and is_instance_valid(p)
		var covered: bool = _play._loading.visible
		if has and player_frame < 0:
			player_frame = f
		if has and not covered and p.global_position.distance_to(SPAWN) >= 0.05:
			exposed += 1
		if has and hall_frame < 0 and p.global_position.distance_to(SPAWN) < 0.05:
			hall_frame = f
		if has and hall_frame >= 0 and not covered:
			return {"exposed": exposed, "player": player_frame, "hall": hall_frame, "uncovered": f,
				"area": _ready_columns(2), "done": true}
	return {"exposed": exposed, "player": player_frame, "hall": hall_frame, "uncovered": -1, "area": 0, "done": false}

func _ready_columns(r: int) -> int:
	var n := 0
	for dx in range(-r, r + 1):
		for dz in range(-r, r + 1):
			var col = Mc.world._column_at(Vector2i(dx, dz))
			if col != null and col.state >= _Column._READY:
				n += 1
	return n

func test_home_key_is_ignored_while_a_screen_is_open() -> void:
	await _spawn_play()
	assert_true(await _enter_via_button(), "进世界")
	var p: McPlayer = Mc.game.player
	if p == null:
		return
	p.teleport(Vector3(12.5, 56, 10.5))
	await _ticks(2)
	Mc.input.action_pressed.emit(&"chat")
	await get_tree().process_frame
	assert_gt(_screen_depth(), 0, "前置：聊天屏开着")
	await _tap_action(&"mc_basement_home")
	await _ticks(4)
	assert_almost_eq(p.global_position.x, 12.5, 0.01, "屏幕开着时按 H 不回家（实际 %s）" % p.global_position)
	assert_almost_eq(p.global_position.z, 10.5, 0.01, "屏幕开着时按 H 不回家（实际 %s）" % p.global_position)
	Mc.input.action_pressed.emit(&"pause")
	await get_tree().process_frame
	assert_eq(_screen_depth(), 0, "前置：屏幕已关")
	await _tap_action(&"mc_basement_home")
	assert_true(await _back_home(p, 120), "没有屏幕时按 H 回到出生点（实际 %s）" % p.global_position)

func test_reset_key_is_ignored_while_a_screen_is_open() -> void:
	await _spawn_play()
	assert_true(await _enter_via_button(), "进世界")
	var p: McPlayer = Mc.game.player
	if p == null:
		return
	var mark := Vector3i(5, 56, 5)
	assert_true(Mc.world.edit(mark, Mc.blocks.state(GLOW), &"player_place"))
	Mc.input.action_pressed.emit(&"chat")
	await get_tree().process_frame
	assert_gt(_screen_depth(), 0, "前置：聊天屏开着")
	await _tap_action(&"mc_basement_reset")
	await _ticks(4)
	assert_true(Mc.game.player == p and is_instance_valid(p), "屏幕开着时按 R 不重置世界")
	assert_eq(String(Mc.world.get_block(mark).def_id), GLOW, "改动还在")

func test_reset_key_during_initial_load_is_ignored() -> void:
	await _spawn_play()
	var btn := _button()
	assert_not_null(btn, "标题屏有建造模式按钮")
	if btn == null:
		return
	var starts := [0]
	Mc.events.on(&"world_started", func(_s: int, _slot: int) -> void: starts[0] += 1)
	btn.pressed.emit()
	await get_tree().process_frame
	assert_null(Mc.game.player, "前置：还在加载")
	await _tap_action(&"mc_basement_reset")
	assert_true(await _wait_player(), "世界照常开出来")
	assert_eq(starts[0], 1, "只开了一次世界")
	assert_true(_flow.is_active(), "会话仍在")
	assert_null(_play._title, "没有落回标题屏")
	if Mc.game.player != null:
		assert_almost_eq(Mc.game.player.global_position.y, 56.0, 0.01, "玩家在大厅")

func test_loading_stays_up_until_the_player_is_in_the_hall() -> void:
	await _spawn_play()
	var btn := _button()
	assert_not_null(btn, "标题屏有建造模式按钮")
	if btn == null:
		return
	btn.pressed.emit()
	var trace: Dictionary = await _trace_entry(600)
	print("entry_trace_fresh %s" % [trace])
	assert_true(bool(trace["done"]), "遮罩最终收起且玩家已在大厅")
	assert_eq(int(trace["exposed"]), 0, "遮罩收起时玩家已经在大厅（暴露 %s 帧，玩家出现在第 %s 帧，进大厅在第 %s 帧）"
		% [trace["exposed"], trace["player"], trace["hall"]])
	assert_eq(int(trace["area"]), 25, "遮罩收起时大厅周围 5×5 区块全部就绪（实际 %s/25）" % trace["area"])

func test_loading_stays_up_when_the_save_is_far_from_the_hall() -> void:
	await _spawn_play()
	assert_true(await _enter_via_button(), "进世界")
	var p: McPlayer = Mc.game.player
	if p == null:
		return
	p.global_position = Vector3(400.5, 63.0, 400.5)
	assert_true(await Mc.save.save(SLOT), "把玩家存到离大厅很远的地方")
	await Mc.game.end_world(false)
	await get_tree().process_frame
	var title: Control = _play._title
	assert_not_null(title, "回到标题屏")
	if title == null:
		return
	var idx: int = title._slot_ids.find(SLOT)
	assert_gt(idx, -1, "存档列表里有槽 1001")
	if idx <= -1:
		return
	title._on_slot_selected(idx)
	(title.get_node("PanelMain/BtnPlay") as Button).pressed.emit()
	var trace: Dictionary = await _trace_entry(1800)
	print("entry_trace_far %s" % [trace])
	assert_true(bool(trace["done"]), "遮罩最终收起且玩家已在大厅")
	assert_eq(int(trace["exposed"]), 0, "遮罩收起时玩家已经在大厅（暴露 %s 帧，玩家出现在第 %s 帧，进大厅在第 %s 帧）"
		% [trace["exposed"], trace["player"], trace["hall"]])
	assert_eq(int(trace["area"]), 25, "遮罩收起时大厅周围 5×5 区块全部就绪（实际 %s/25）" % trace["area"])

func test_touch_action_bar_has_no_basement_buttons_in_m0() -> void:
	var prev: StringName = Mc.hud._current_skin
	Mc.hud.set_skin(&"bedrock_touch")
	await _spawn_play()
	assert_true(await _enter_via_button(), "进世界")
	var tc: Control = Mc.hud._residents.get(&"touch_controls")
	assert_not_null(tc, "触屏控件在")
	if tc != null:
		var names: Array = []
		for b in tc.get_node("ActionBar").get_children():
			names.append(String(b.name))
		assert_false(names.has("Act_basement_reset"), "动作栏没有重置按钮（实际 %s）" % " ".join(names))
		assert_false(names.has("Act_basement_home"), "动作栏没有回家按钮（实际 %s）" % " ".join(names))
	assert_true(InputMap.has_action("mc_basement_reset"), "键盘绑定照常登记")
	Mc.hud.set_skin(prev)

func test_autosave_lands_in_the_slot_the_shell_passes() -> void:
	await _spawn_play()
	assert_true(await _enter_via_button(), "进世界")
	Engine.physics_ticks_per_second = 1920
	Engine.max_physics_steps_per_frame = 64
	assert_true(Mc.world.edit(Vector3i(5, 56, 5), Mc.blocks.state(GLOW), &"player_place"))
	var saved: Array = []
	Mc.events.on(&"save_saved", func(slot: int) -> void: saved.append(slot))
	for i in range(400):
		if not saved.is_empty():
			break
		await Mc.clock.tick
	Engine.physics_ticks_per_second = 60
	Engine.max_physics_steps_per_frame = 8
	assert_eq(saved, [SLOT], "经壳进场，自动保存落到壳下发的专用槽")

func _tap_action(act: StringName) -> void:
	var ev := InputEventAction.new()
	ev.action = act
	ev.pressed = true
	Input.parse_input_event(ev)
	await get_tree().physics_frame
	var ev2 := InputEventAction.new()
	ev2.action = act
	ev2.pressed = false
	Input.parse_input_event(ev2)
	await get_tree().physics_frame

func test_close_request_saves_and_ends_world() -> void:
	await _spawn_play()
	assert_true(await _enter_via_button(), "进世界")
	var mark := Vector3i(5, 56, 5)
	assert_true(Mc.world.edit(mark, Mc.blocks.state(GLOW), &"player_place"))
	_flow.quit_after_close = false
	get_tree().root.propagate_notification(Node.NOTIFICATION_WM_CLOSE_REQUEST)
	for i in range(600):
		if Mc.game.player == null or not is_instance_valid(Mc.game.player):
			break
		await get_tree().process_frame
	assert_true(Mc.game.player == null or not is_instance_valid(Mc.game.player), "关窗请求后世界结束")
	assert_true(Mc.save.has(SLOT), "关窗前存了档")
	assert_false(_flow.is_active(), "会话结束")
	assert_eq(get_tree().auto_accept_quit, true, "关窗处理交还缺省")
	assert_true(await _enter_via_button(), "再进来")
	assert_eq(String(Mc.world.get_block(mark).def_id), GLOW, "关窗前的改动还在")

func test_window_close_saves_normal_world_after_basement() -> void:
	await _spawn_play()
	assert_true(await _enter_via_button(), "先进建造模式")
	await Mc.game.end_world(true)
	await get_tree().process_frame
	await get_tree().process_frame
	assert_false(_flow.is_active(), "建造模式会话已结束")
	assert_eq(get_tree().auto_accept_quit, true, "前置：关窗处理已交还缺省")
	Mc.save.delete(1)
	_play.quit_after_close = false
	_play.enter({"seed": 1, "save_slot": 1})
	assert_true(await _wait_player(), "再进普通世界")
	assert_false(get_tree().auto_accept_quit, "普通世界进行中，关窗口由主场景接管")
	get_tree().root.propagate_notification(Node.NOTIFICATION_WM_CLOSE_REQUEST)
	for i in range(600):
		if Mc.game.player == null or not is_instance_valid(Mc.game.player):
			break
		await get_tree().process_frame
	assert_true(Mc.game.player == null or not is_instance_valid(Mc.game.player), "关窗请求后世界结束")
	assert_true(Mc.save.has(1), "关窗前给普通世界存了档")
	Mc.save.delete(1)
