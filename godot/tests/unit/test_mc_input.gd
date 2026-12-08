## test_mc_input.gd — test
## 职责：W2-03 McInput 用例 —— register_action → is_pressed、move_vector 对角 ≤ 1、_inject_look / look_delta 读走清零、action_pressed / action_released 信号、is_touch 切换；票 R2-01：桌面 InputEventMouseMotion → look_delta 非零 → McPlayer 消费落 yaw / pitch、俯仰钳、阻断不落视角
## interface: test_*（GUT）
## 依赖: Mc 门面（Mc.input）、InputMap / Input、GUT
## 可测性: headless GUT（godot-headless.test.js 包装）
extends GutTest

# 缺的动作补注册（W0 已建 13 个；hotbar_1 / perspective 走 register_action）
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


# ① register_action 后 is_pressed 随 Input.action_press 真 / 假
func test_register_and_is_pressed() -> void:
	# 票 R1-04：GUT 续跑协程的上下文随前一脚本末次 await 变——若在 physics_frame 信号回调里起跑，Godot 的
	# Input.is_action_just_pressed 走物理帧口径判假（实测 inventory_screen → mc_input：pressed 真、just_pressed 假）。
	# 先落回 process 帧再测（与单跑口径一致）
	await get_tree().process_frame
	_register(&"hotbar_1", KEY_1)
	assert_false(Mc.input.is_pressed(&"hotbar_1"), "未按 → 假")
	Input.action_press(&"mc_hotbar_1")
	assert_true(Mc.input.is_pressed(&"hotbar_1"), "action_press → 真")
	assert_true(Mc.input.just_pressed(&"hotbar_1"), "just_pressed 同帧真")
	Input.action_release(&"mc_hotbar_1")
	assert_false(Mc.input.is_pressed(&"hotbar_1"), "release → 假")


# ② move_vector：对角线长度 ≤ 1（归一）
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


# ③ _inject_look → look_delta 读走返回并清零（票 R2-01：读走清零语义；tick 后仍零）
func test_look_delta_and_tick_clear() -> void:
	Mc.input._inject_look(Vector2(5, 7))
	var d := Mc.input.look_delta()
	assert_almost_eq(d.x, 5.0, 0.0001, "look_delta.x = 5")
	assert_almost_eq(d.y, 7.0, 0.0001, "look_delta.y = 7")
	assert_eq(Mc.input.look_delta(), Vector2.ZERO, "读走即清零（同刻再读 = 0）")
	for i in range(4):
		await get_tree().physics_frame
	assert_eq(Mc.input.look_delta(), Vector2.ZERO, "tick 后清零")


# ③b 票 R2-01：无人取走的增量 ≥ 2 刻后兜底清零（菜单 / 无玩家不积累陈旧增量）
func test_look_delta_stale_clear_without_consumer() -> void:
	Mc.input._inject_look(Vector2(9, 0))
	for i in range(9):
		await get_tree().physics_frame
	assert_eq(Mc.input.look_delta(), Vector2.ZERO, "3 刻无人取走 → 兜底清零")


# ⑥ 票 R2-01（PO 桌面试玩反馈：鼠标不能转向）：桌面口径（is_touch 假、_touch_mode 假）注入 InputEventMouseMotion
# → Mc.input.look_delta() 非零 → McPlayer 每刻首帧取走并落到 yaw / pitch；同刻再读 = 0（已消费）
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
	p.set_physics_process(false)  # ① 先验链路：玩家暂停消费，look_delta 由本测试读
	# ① 链路：parse_input_event → McInput._input → look_delta 非零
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
	# ② 消费：注入后一刻内玩家 yaw 减 100×0.0022、pitch 加 50×0.0022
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


# ⑦ 票 R2-01：俯仰钳 ±π/2；阻断（HUD 开屏）期间运动不落视角
func test_look_pitch_clamp_and_blocked() -> void:
	Mc.input._set_touch_mode(false)
	var handle: int = Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		return 0.0022 if name == &"look_sens" else d)
	var p := McPlayer.new()
	add_child_autofree(p)
	await get_tree().physics_frame
	Mc.input._inject_look(Vector2(0, -10000))  # 上移 10000px → 22 rad → 钳到 +π/2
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


# ④ action_pressed / action_released 各发出一次（经 parse_input_event 驱动 _input 沿检测）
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


# ⑤ is_touch 按最近输入设备切换：注入视同鼠标 → 假；触屏事件 → 真
func test_is_touch_switch() -> void:
	Mc.input._inject_look(Vector2(1, 1))
	assert_false(Mc.input.is_touch, "鼠标视角注入 → 假")
	var ev := InputEventScreenTouch.new()
	ev.pressed = true
	Mc.input._input(ev)
	assert_true(Mc.input.is_touch, "触屏事件 → 真")
