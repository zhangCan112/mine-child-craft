extends GutTest

const _WorldReset = preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

class TapPlayer extends McPlayer:
	var uses: int = 0
	var drops: int = 0
	var attacks: int = 0
	func _gameplay_tick() -> void:
		if _dead:
			return
		_hotbar_tick()
		if _just_pressed(&"attack"):
			attacks += 1
		if _just_pressed(&"use"):
			uses += 1
	func _hotbar_tick() -> void:
		if Mc.input != null and _just_pressed(&"drop"):
			drops += 1

var _added_use_action: bool = false

func before_each() -> void:
	_WorldReset.reset(self)
	Mc.input._clear_touch()
	Mc.input._set_blocked(false)
	Mc.input._set_touch_mode(true)

func after_each() -> void:
	if _added_use_action:
		Input.action_release(&"mc_use")
		InputMap.erase_action(&"mc_use")
		_added_use_action = false
	Mc.input._set_touch_mode(false)
	_WorldReset.reset_all(self)

func _probe() -> TapPlayer:
	var p := TapPlayer.new()
	add_child_autofree(p)
	p.set_physics_process(false)
	return p

func _frame(p: TapPlayer) -> void:
	Mc.input._touch_frame()
	p._physics_process(1.0 / 60)

func _frames(p: TapPlayer, n: int) -> void:
	for i in range(n):
		_frame(p)

func _tick(p: TapPlayer) -> void:
	_frames(p, 3)

func _tap(action: StringName) -> void:
	Mc.input._touch_once[action] = McInput._JUST_FRAMES

func test_tap_use_on_nonfirst_frame_consumed_once() -> void:
	var p := _probe()
	_tick(p)
	_frame(p)
	_tap(&"use")
	assert_eq(int(Mc.input._touch_once.get(&"use", 0)), 2, "夹具：点按脉冲在册")
	_frame(p)
	_frame(p)
	assert_eq(p.uses, 0, "刻中不消费（玩法 tick 只在首帧）")
	_frame(p)
	assert_eq(p.uses, 1, "非首帧点按在下一刻首帧被消费一次（修复前锁存因 is_pressed 假被丢弃 = 0）")
	_tick(p)
	assert_eq(p.uses, 1, "后续刻不再消费（恰一次）")

func test_tap_drop_exactly_once() -> void:
	var p := _probe()
	_tick(p)
	_frame(p)
	_frame(p)
	_tap(&"drop")
	_frame(p)
	assert_eq(p.drops, 0, "刻中不丢")
	_frame(p)
	assert_eq(p.drops, 1, "drop 点按消费一次")
	_tick(p)
	assert_eq(p.drops, 1, "恰一次")

func test_pulse_blocked_by_screen_not_consumed() -> void:
	var rules := FX.push_rules({&"tap_ticks": 6, &"tap_dist": 10})
	var p := _probe()
	_tick(p)
	_frame(p)
	Mc.input._set_blocked(true)
	var e := InputEventScreenTouch.new()
	e.index = 0
	e.position = Vector2(200, 80)
	e.pressed = true
	Mc.input._touch_input(e)
	e = InputEventScreenTouch.new()
	e.index = 0
	e.position = Vector2(200, 80)
	Mc.input._touch_input(e)
	assert_true((Mc.input._touch_once as Dictionary).is_empty(), "阻断期点按不产生脉冲")
	assert_false(Mc.input.just_pressed(&"use"), "阻断期 just_pressed 假")
	_frame(p)
	_frame(p)
	_frame(p)
	Mc.input._set_blocked(false)
	_tick(p)
	assert_eq(p.uses, 0, "阻断期间的点按不被消费（不穿透开屏）")
	assert_eq(p.attacks, 0, "经典点按同理")
	FX.pop_rules(rules)

func _live_frame(p: TapPlayer) -> void:
	await get_tree().physics_frame
	p._physics_process(1.0 / 60)

func test_desktop_hold_just_pressed_consumed_once() -> void:
	var p := _probe()
	if not InputMap.has_action(&"mc_use"):
		InputMap.add_action(&"mc_use")
		_added_use_action = true
	Mc.input._set_touch_mode(false)
	await _live_frame(p)
	await _live_frame(p)
	Input.action_press(&"mc_use")
	await _live_frame(p)
	assert_true(p._just_latched.has(&"use"), "非首帧按下沿已锁存")
	assert_eq(p.uses, 0, "刻中不消费")
	await _live_frame(p)
	assert_eq(p.uses, 1, "按住型 just_pressed 消费一次")
	for i in 6:
		await _live_frame(p)
	assert_eq(p.uses, 1, "按住期间不重复消费")
	Input.action_release(&"mc_use")
