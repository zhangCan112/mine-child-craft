## test_mc_input.gd — test
## 职责：W2-03 McInput 用例 —— register_action → is_pressed、move_vector 对角 ≤ 1、_inject_look / look_delta 随 tick 清零、action_pressed / action_released 信号、is_touch 切换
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


# ③ _inject_look → look_delta 返回并随 tick 清零
func test_look_delta_and_tick_clear() -> void:
	Mc.input._inject_look(Vector2(5, 7))
	var d := Mc.input.look_delta()
	assert_almost_eq(d.x, 5.0, 0.0001, "look_delta.x = 5")
	assert_almost_eq(d.y, 7.0, 0.0001, "look_delta.y = 7")
	for i in range(4):
		await get_tree().physics_frame
	assert_eq(Mc.input.look_delta(), Vector2.ZERO, "tick 后清零")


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
