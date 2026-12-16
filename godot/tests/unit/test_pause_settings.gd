extends GutTest

const _Settings := preload("res://mc_engine/internal/settings.gd")

var _player: McPlayer = null

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS

func before_all() -> void:
	_reset_settings()
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	assert_true(await Mc.game.start_world({"seed": 1, "save_slot": 1, "view_radius": 2}),
		"start_world（save_slot 1）")
	await get_tree().process_frame
	_player = Mc.game.player
	assert_not_null(_player, "玩家就绪")
	if not Mc.input._actions.has(&"pause"):
		var empty: Array[InputEvent] = []
		Mc.input.register_action(&"pause", empty)
	if not Mc.input._actions.has(&"debug"):
		var empty: Array[InputEvent] = []
		Mc.input.register_action(&"debug", empty)

func after_all() -> void:
	if Mc.game.player != null:
		await Mc.game.end_world(false)
	Mc.packs.unload(&"vanilla")
	Mc.hud._current_skin = &"mc_bare"
	_reset_settings()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

func _reset_settings() -> void:
	var dir := "user://mc/"
	if DirAccess.dir_exists_absolute(dir):
		for d: String in DirAccess.get_directories_at(dir):
			for f: String in DirAccess.get_files_at(dir + d):
				DirAccess.remove_absolute(dir + d + "/" + f)
			DirAccess.remove_absolute(dir + d)
	if FileAccess.file_exists(_Settings._PATH):
		DirAccess.remove_absolute(_Settings._PATH)
	(load("res://mc_engine/internal/settings.gd") as GDScript)._shared = null
	_Settings.load()

func _frames(n: int) -> void:
	for i in n:
		await get_tree().physics_frame
	await get_tree().process_frame

func _pause_screen() -> Control:
	return Mc.hud._stack.back() if not Mc.hud._stack.is_empty() else null

func test_1_pause_toggle() -> void:
	var ev := InputEventKey.new()
	ev.physical_keycode = KEY_ESCAPE
	ev.pressed = true
	Input.parse_input_event(ev)
	var ev2 := InputEventKey.new()
	ev2.physical_keycode = KEY_ESCAPE
	ev2.pressed = false
	Input.parse_input_event(ev2)
	await _frames(3)
	assert_true(Mc.game.is_paused(), "mc_pause → is_paused")
	var screen := _pause_screen()
	assert_not_null(screen, "栈顶屏存在")
	if screen != null:
		assert_eq(screen.screen_id, &"pause", "栈顶 screen_id == pause")
	assert_eq(Input.mouse_mode, Input.MOUSE_MODE_VISIBLE, "指针可见")
	assert_true(Mc.hud._blocked, "输入阻断")
	var n0 := Mc.clock.tick_count
	await _frames(10)
	assert_eq(Mc.clock.tick_count, n0, "10 帧 tick 不变（暂停冻结）")
	if screen != null and screen.has_method("_on_back_to_game"):
		screen._on_back_to_game()
	await _frames(3)
	assert_false(Mc.game.is_paused(), "回到游戏 → 恢复")
	if DisplayServer.get_name() != "headless":
		assert_eq(Input.mouse_mode, Input.MOUSE_MODE_CAPTURED, "指针回捕获")
	assert_eq(Mc.hud._stack.size(), 0, "栈空")
	assert_false(Mc.hud._blocked, "阻断解除")

func test_2_gui_scale() -> void:
	var screen := _pause_screen()
	if screen == null:
		Mc.game.pause()
		screen = Mc.hud._open_screen(&"pause", null)
		await get_tree().process_frame
	if screen.has_method("_on_gui_scale_selected"):
		screen._on_gui_scale_selected(2)
	await get_tree().process_frame
	assert_true(FileAccess.file_exists("user://mc/settings.cfg"), "settings.cfg 存在")
	assert_eq(Mc.hud._viewport.size, Vector2i(640, 360), "scale 2 → 子视口 640×360")
	if screen.has_method("_on_gui_scale_selected"):
		screen._on_gui_scale_selected(0)
	await get_tree().process_frame
	assert_eq(Mc.hud._viewport.size, Vector2i(426, 240), "自动 → 子视口 426×240")
	screen._on_back_to_game()
	await get_tree().process_frame

func test_3_view_distance() -> void:
	var screen := _pause_screen()
	if screen == null:
		Mc.game.pause()
		screen = Mc.hud._open_screen(&"pause", null)
		await get_tree().process_frame
	screen._on_view_distance_changed(6.0)
	assert_eq(Mc.game._default_radius(), 6, "可视距离 6 → _default_radius == 6")
	_Settings.set_key("view_distance", 0)
	assert_eq(Mc.game._default_radius(), 8, "0 → 缺省（桌面 8）")
	screen._on_back_to_game()
	await get_tree().process_frame

func test_4_skin() -> void:
	Mc.hud.set_skin(&"java_desktop")
	assert_eq(Mc.hud._current_skin, &"java_desktop", "前置：java_desktop")
	var screen := _pause_screen()
	if screen == null:
		Mc.game.pause()
		screen = Mc.hud._open_screen(&"pause", null)
		await get_tree().process_frame
	screen._on_skin_selected(&"mc_bare")
	assert_eq(Mc.hud._current_skin, &"mc_bare", "切 mc_bare 生效")
	screen._on_back_to_game()
	await get_tree().process_frame

func test_5_volume() -> void:
	var screen := _pause_screen()
	if screen == null:
		Mc.game.pause()
		screen = Mc.hud._open_screen(&"pause", null)
		await get_tree().process_frame
	screen._on_volume_changed(50.0)
	assert_almost_eq(AudioServer.get_bus_volume_db(0), linear_to_db(0.5), 0.1,
		"音量 50 → bus0 dB ≈ linear_to_db(0.5)")
	assert_false(AudioServer.is_bus_mute(0), "50 → 不静音")
	screen._on_volume_changed(0.0)
	assert_true(AudioServer.is_bus_mute(0), "0 → bus0 静音")
	screen._on_back_to_game()
	await get_tree().process_frame

func test_7_f3_debug() -> void:
	var dbg: Control = Mc.hud._residents.get(&"debug")
	assert_not_null(dbg, "debug 常驻实例化")
	assert_false(dbg.visible, "默认隐藏")
	var ev := InputEventKey.new()
	ev.physical_keycode = KEY_F3
	ev.pressed = true
	Input.parse_input_event(ev)
	var ev2 := InputEventKey.new()
	ev2.physical_keycode = KEY_F3
	ev2.pressed = false
	Input.parse_input_event(ev2)
	await _frames(3)
	assert_true(dbg.visible, "mc_debug → 可见")
	if dbg.has_method("_refresh"):
		dbg._refresh()
	var text := (dbg.get_node("Info") as Label).text
	assert_true(text.contains("XYZ:"), "含 XYZ:")
	assert_true(text.contains("FPS:"), "含 FPS:")
	assert_true(text.contains("Chunk:"), "含 Chunk:")
	assert_true(text.split("\n").size() >= 6, "行数 ≥ 6")
	assert_eq(Mc.hud._stack.size(), 0, "栈空")
	assert_false(Mc.hud._blocked, "未阻断")
	Input.parse_input_event(ev)
	Input.parse_input_event(ev2)
	await _frames(3)
	assert_false(dbg.visible, "再按 → 隐藏")

func test_6_save_and_quit() -> void:
	Mc.game.pause()
	var screen: Control = Mc.hud._open_screen(&"pause", null)
	await get_tree().process_frame
	assert_not_null(screen, "暂停屏开屏（前置）")
	screen._on_save_and_quit()
	for i in 600:
		if Mc.game.player == null:
			break
		await get_tree().physics_frame
	await get_tree().process_frame
	assert_null(Mc.game.player, "保存并退出 → player == null")
	assert_true(Mc.save.has(1), "存档已写 slot 1")
	assert_eq(Mc.hud._residents.size(), 0, "常驻组件全卸")
	assert_eq(Mc.hud._stack.size(), 0, "栈空")
	assert_eq(Input.mouse_mode, Input.MOUSE_MODE_VISIBLE, "指针可见")
