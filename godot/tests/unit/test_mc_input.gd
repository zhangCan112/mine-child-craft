extends GutTest

func _register(name: StringName, keycode: Key) -> Array[InputEvent]:
	var ev := InputEventKey.new()
	ev.physical_keycode = keycode
	var bindings: Array[InputEvent] = [ev]
	Mc.input.register_action(name, bindings)
	return bindings

func after_each() -> void:
	Input.action_release(&"mc_forward")
	Input.action_release(&"mc_right")
	Input.action_release(&"mc_jump")
	Mc.input.set("_is_touch", false)

func test_register_and_is_pressed() -> void:
	await get_tree().process_frame
	_register(&"hotbar_1", KEY_1)
	assert_false(Mc.input.is_pressed(&"hotbar_1"), "未按 → 假")
	Input.action_press(&"mc_hotbar_1")
	assert_true(Mc.input.is_pressed(&"hotbar_1"), "action_press → 真")
	assert_true(Mc.input.just_pressed(&"hotbar_1"), "just_pressed 同帧真")
	Input.action_release(&"mc_hotbar_1")
	assert_false(Mc.input.is_pressed(&"hotbar_1"), "release → 假")

func test_move_vector_diagonal() -> void:
	Input.action_press(&"mc_forward")
	Input.action_press(&"mc_right")
	var v := Mc.input.move_vector()
	assert_gt(v.y, 0.0, "forward → y 正")
	assert_gt(v.x, 0.0, "right → x 正")
	assert_lt(v.length(), 1.0001, "对角线长度 ≤ 1（归一）")
	assert_gt(v.length(), 0.999, "对角线非零")
	Input.action_press(&"mc_back")
	await get_tree().physics_frame
	await get_tree().physics_frame
	var v2 := Mc.input.move_vector()
	assert_almost_eq(v2.y, 0.0, 0.001, "back + forward 对消 y → 0")
	assert_almost_eq(v2.x, 1.0, 0.001, "right 仍 +x")
	Input.action_release(&"mc_back")

func test_look_delta_and_tick_clear() -> void:
	Mc.input._inject_look(Vector2(5, 7))
	var d := Mc.input.look_delta()
	assert_almost_eq(d.x, 5.0, 0.0001, "look_delta.x = 5")
	assert_almost_eq(d.y, 7.0, 0.0001, "look_delta.y = 7")
	assert_eq(Mc.input.look_delta(), Vector2.ZERO, "读走即清零（同刻再读 = 0）")
	for i in range(4):
		await get_tree().physics_frame
	assert_eq(Mc.input.look_delta(), Vector2.ZERO, "tick 后清零")

func test_look_delta_stale_clear_without_consumer() -> void:
	Mc.input._inject_look(Vector2(9, 0))
	for i in range(9):
		await get_tree().physics_frame
	assert_eq(Mc.input.look_delta(), Vector2.ZERO, "3 刻无人取走 → 兜底清零")

func test_desktop_mouse_look_consumed_by_player() -> void:
	Mc.input._set_touch_mode(false)
	assert_false(Mc.input.is_touch, "桌面口径：headless 无触屏 → is_touch 假")
	var handle: int = Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		return 0.0022 if name == &"look_sens" else d)
	var p := McPlayer.new()
	add_child_autofree(p)
	await get_tree().physics_frame
	var yaw0: float = p.rotation.y
	var pitch0: float = p._camera.rotation.x
	p.set_physics_process(false)
	var ev := InputEventMouseMotion.new()
	ev.relative = Vector2(100, -50)
	ev.screen_relative = Vector2(100, -50)
	Input.parse_input_event(ev)
	await get_tree().process_frame
	await get_tree().process_frame
	p.set_physics_process(true)
	var d: Vector2 = Mc.input.look_delta()
	assert_false(Mc.input.is_touch, "鼠标运动 → is_touch 假（不走触控路径）")
	assert_almost_eq(d.x, 100.0, 0.001, "look_delta.x = 100（_input → look 链路通）")
	assert_almost_eq(d.y, -50.0, 0.001, "look_delta.y = -50")
	var ev2 := InputEventMouseMotion.new()
	ev2.relative = Vector2(100, -50)
	ev2.screen_relative = Vector2(100, -50)
	Input.parse_input_event(ev2)
	for i in range(6):
		await get_tree().physics_frame
	assert_almost_eq(p.rotation.y - yaw0, -0.22, 0.0001, "鼠标右移 100px → yaw −0.22 rad（look_sens 0.0022）")
	assert_almost_eq(p._camera.rotation.x - pitch0, 0.11, 0.0001, "鼠标上移 50px → pitch +0.11 rad")
	assert_eq(Mc.input.look_delta(), Vector2.ZERO, "玩家已取走 → look_delta 回零")
	Mc.hooks.reset(handle)

func test_look_pitch_clamp_and_blocked() -> void:
	Mc.input._set_touch_mode(false)
	var handle: int = Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		return 0.0022 if name == &"look_sens" else d)
	var p := McPlayer.new()
	add_child_autofree(p)
	await get_tree().physics_frame
	Mc.input._inject_look(Vector2(0, -10000))
	for i in range(3):
		await get_tree().physics_frame
	assert_almost_eq(p._camera.rotation.x, PI * 0.5, 0.0001, "抬头钳 +π/2")
	Mc.input._inject_look(Vector2(0, 10000))
	for i in range(3):
		await get_tree().physics_frame
	assert_almost_eq(p._camera.rotation.x, -PI * 0.5, 0.0001, "低头钳 −π/2")
	Mc.input._set_blocked(true)
	var yaw0: float = p.rotation.y
	Mc.input._inject_look(Vector2(300, 0))
	for i in range(3):
		await get_tree().physics_frame
	assert_eq(p.rotation.y, yaw0, "阻断期间鼠标运动不落 yaw")
	Mc.input._set_blocked(false)
	Mc.hooks.reset(handle)

func test_action_signals() -> void:
	var bindings := _register(&"perspective", KEY_F5)
	var pressed: Array = []
	var released: Array = []
	Mc.input.action_pressed.connect(func(n: StringName) -> void: pressed.append(n))
	Mc.input.action_released.connect(func(n: StringName) -> void: released.append(n))
	var ev: InputEvent = bindings[0].duplicate()
	ev.pressed = true
	Input.parse_input_event(ev)
	var ev2: InputEvent = bindings[0].duplicate()
	ev2.pressed = false
	Input.parse_input_event(ev2)
	for i in range(4):
		await get_tree().process_frame
	assert_eq(pressed, [&"perspective" as StringName], "action_pressed 发出一次")
	assert_eq(released, [&"perspective" as StringName], "action_released 发出一次")

func test_is_touch_switch() -> void:
	Mc.input._inject_look(Vector2(1, 1))
	assert_false(Mc.input.is_touch, "鼠标视角注入 → 假")
	var ev := InputEventScreenTouch.new()
	ev.pressed = true
	Mc.input._input(ev)
	assert_true(Mc.input.is_touch, "触屏事件 → 真")
