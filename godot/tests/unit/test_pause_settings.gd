## test_pause_settings.gd — test
## 职责：W4-03 验收 2 GUT —— ESC 暂停 / 回到游戏、GUI scale 存盘 + 子视口尺寸、可视距离缺省链、
## 皮肤切换、音量 → 总线 dB / 静音、保存并退出清场、F3 调试屏
## interface: test_*（GUT）；before_all 起 vanilla 世界（save_slot 1，⑥ 需存档），⑥ 后世界结束
## 依赖: Mc 门面、packs/vanilla、internal/settings、McAudio / AudioServer
## 可测性: headless GUT（godot-headless.test.js 包装）；无渲染 → 只断状态，不抓图
## 禁止事项: 不 load packs/trial；不释放 GrabbedItemStackView；不用墙钟
extends GutTest

const _Settings := preload("res://mc_engine/internal/settings.gd")

var _player: McPlayer = null


func _ready() -> void:
	# 暂停期间本测试节点继续跑（await physics_frame 靠 SceneTree 信号，不受 pause 影响，
	# 但 GUT runner 断言路径保险起见显式 ALWAYS）
	process_mode = Node.PROCESS_MODE_ALWAYS


func before_all() -> void:
	_reset_settings()  # 清陈旧存档 / 设置：start_world 恒走新建路径（load 陈旧 slot 实测会挂起）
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
	(load("res://mc_engine/internal/settings.gd") as GDScript)._shared = null
	_Settings.load()


func _frames(n: int) -> void:
	for i in n:
		await get_tree().physics_frame
	await get_tree().process_frame


func _pause_screen() -> Control:
	return Mc.hud._stack.back() if not Mc.hud._stack.is_empty() else null


# ① ESC → 暂停 + 栈顶 pause + 指针可见 + tick 冻结；回到游戏恢复 + CAPTURED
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
	# 偏差记票尾：headless 实测 Input.mouse_mode 不反映 CAPTURED（桌面 hud_shot 路径目检）→ 头less 跳过
	if DisplayServer.get_name() != "headless":
		assert_eq(Input.mouse_mode, Input.MOUSE_MODE_CAPTURED, "指针回捕获")
	assert_eq(Mc.hud._stack.size(), 0, "栈空")
	assert_false(Mc.hud._blocked, "阻断解除")


# ② GUI scale：2 → cfg 存在 + 子视口 (640, 360)；自动 → (426, 240)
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
		screen._on_gui_scale_selected(0)  # 自动
	await get_tree().process_frame
	assert_eq(Mc.hud._viewport.size, Vector2i(426, 240), "自动 → 子视口 426×240")
	screen._on_back_to_game()
	await get_tree().process_frame


# ③ 可视距离 6 → _default_radius == 6；0 → 缺省（桌面 8，任务 1 由 10 改 8）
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


# ④ 皮肤：_on_skin_selected(mc_bare) → _current_skin == mc_bare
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


# ⑤ 音量 50 → bus 0 ≈ linear_to_db(0.5)；0 → mute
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


# ⑦ F3：debug 可见 + 文本含 XYZ / FPS / Chunk、行数 ≥ 6、栈空未阻断；再按隐藏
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


# ⑥ 保存并退出（最后跑）：player null、has(slot)、常驻全卸、指针可见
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
