## test_hud_touch_input.gd — test
## 职责：票 W10-02 验收 1 GUT —— McInput 触控手势状态机 11 例（测试自带 rule 钩子落 6 键，不载 vanilla、不起世界；
##   画布 = HUD 子视口 426×240，触摸经 Input.parse_input_event 注入并 flush，坐标经子视口容器 + 根视口变换到窗口系）
## interface: test_*（GUT）；before_all 挂 rule 钩子 + 开触控模式，after_all 复位
## 依赖: Mc 门面（input / hud / hooks）、internal/{settings, hud_layout}
## 可测性: headless GUT（godot-headless.test.js 包装）
## 禁止事项：不 headless 抓图；不 load packs（规则值由本文件钩子供给）
extends GutTest

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _Settings := preload("res://mc_engine/internal/settings.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

# 触控段 6 键（vanilla 值，m1-w9-plan §1.8 表；零包 = 全 0 / false，见 ⑪）
var _rules: Dictionary = {
	&"tap_ticks": 6, &"hold_ticks": 8, &"tap_dist": 10, &"double_tap_ticks": 10,
	&"touch_look_sens": 1.0, &"touch_classic_tap": false,
}
var _rule_handle: int = -1
var _pressed_count: int = 0


func before_all() -> void:
	_rule_handle = Mc.hooks.set_hook(&"rule", func(name: StringName, default: Variant) -> Variant:
		return _rules.get(name, default))
	# 组件 / 玩家读的动作补登记（信号只发已登记动作）
	for a: StringName in [&"jump", &"sneak", &"sprint", &"attack", &"use", &"inventory", &"pause", &"hotbar_1"]:
		var empty: Array[InputEvent] = []
		Mc.input.register_action(a, empty)
	Mc.input.action_pressed.connect(func(_n: StringName) -> void: _pressed_count += 1)
	Mc.hud._ensure_root()
	Mc.input._set_touch_mode(true, Mc.hud._viewport)
	# 本套件只测 McInput 层：关触摸→鼠标模拟（否则注入的触摸会经 InputMap 按下 mc_attack 等鼠标键动作）
	Input.emulate_mouse_from_touch = false


func after_all() -> void:
	Mc.input._set_touch_mode(false)
	Input.emulate_mouse_from_touch = true
	Mc.input.set("_is_touch", false)  # 注入触摸置真了设备口径：复位，免得同 worker 后续套件自动选皮选到 bedrock_touch
	if _rule_handle > 0:
		Mc.hooks.reset(_rule_handle)
	# 票 R1-03：autoload 级共享状态归零（Settings / 钩子表 / 触控态 / 物理帧率）
	_WorldReset.reset_all(self)


func before_each() -> void:
	_rules = {
		&"tap_ticks": 6, &"hold_ticks": 8, &"tap_dist": 10, &"double_tap_ticks": 10,
		&"touch_look_sens": 1.0, &"touch_classic_tap": false,
	}
	_Settings.set_key("touch_classic_tap", false)
	Mc.input._set_blocked(false)
	Mc.input._clear_touch()
	Mc.input.look_delta()  # 票 R2-01：look_delta 改读走清零——排空上一用例残留增量（无玩家消费时 ≤ 2 刻才兜底清）
	_pressed_count = 0
	print("PROBE start attack=", Input.is_action_pressed(&"mc_attack"), " canvas=", _canvas(),
		" win=", get_window().size, " w(326,80)=", _to_window(Vector2(326, 80)), " w(376,80)=", _to_window(Vector2(376, 80)),
		" back=", Mc.input._to_canvas(_to_window(Vector2(376, 80))), " ticks=", Mc.input._ticks, " clock=", Mc.clock.tick_count)


func after_each() -> void:
	_Settings.set_key("touch_classic_tap", false)
	Mc.input._set_blocked(false)
	Mc.input._clear_touch()


# ===== 注入工具（画布 GUI px → 根画布 → 窗口坐标；parse 后立即 flush = 同步派发到 _input）=====

func _canvas() -> Vector2:
	return Mc.hud._viewport.size


func _to_window(p: Vector2) -> Vector2:
	var xf: Transform2D = (Mc.hud._viewport.get_parent() as Control).get_global_transform()
	return get_tree().root.get_final_transform() * (xf * p)


# 票 R2-07 ⑤：1 画布 px = 多少根视口逻辑 px（HUD 容器缩放；与 McInput._logical_px_per_canvas 同式，测试侧独立算）
func _logical_px_per_canvas() -> float:
	var xf: Transform2D = (Mc.hud._viewport.get_parent() as Control).get_global_transform()
	return xf.get_scale().x


func _touch(p: Vector2, pressed: bool, index := 0) -> void:
	var e := InputEventScreenTouch.new()
	e.index = index
	e.position = _to_window(p)
	e.pressed = pressed
	Input.parse_input_event(e)
	Input.flush_buffered_events()


func _drag(to: Vector2, index := 0) -> void:
	var e := InputEventScreenDrag.new()
	e.index = index
	e.position = _to_window(to)
	e.relative = Vector2(1, 0)
	Input.parse_input_event(e)
	Input.flush_buffered_events()


func _ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	while Mc.clock.tick_count < target:
		await get_tree().physics_frame
	await get_tree().process_frame


func _frames(n: int) -> void:
	for i in range(n):
		await get_tree().physics_frame
	await get_tree().process_frame


# ① D-pad 前钮 → move_vector().y > 0.9；清 → 0
func test_dpad_forward() -> void:
	Mc.input._touch_dpad(1)
	var v := Mc.input.move_vector()
	assert_gt(v.y, 0.9, "D-pad 前 → y > 0.9")
	assert_almost_eq(v.x, 0.0, 0.001, "D-pad 前 → x 0")
	Mc.input._touch_dpad(1 | 8)
	var d := Mc.input.move_vector()
	assert_almost_eq(d.length(), 1.0, 0.001, "前 + 左 对角归一 = 1")
	Mc.input._touch_dpad(0)
	assert_eq(Mc.input.move_vector(), Vector2.ZERO, "松开 → 0")


# ② 右半屏拖 (50, 0) → look_delta().x > 0
func test_look_drag() -> void:
	var c := _canvas()
	_touch(Vector2(c.x - 100, 80), true)
	_drag(Vector2(c.x - 50, 80))
	var d := Mc.input.look_delta()
	assert_gt(d.x, 0.0, "右拖 → look_delta.x > 0（实际 %s）" % str(d))
	assert_almost_eq(d.x, 50.0 * _logical_px_per_canvas(), 0.01, "× touch_look_sens 1.0 → 50 画布 px 换算到逻辑 px（票 R2-07 ⑤）")
	assert_true(Mc.input.is_touch, "触摸 → is_touch 真")
	_touch(Vector2(c.x - 50, 80), false)
	assert_false(Mc.input.just_pressed(&"use"), "位移 > tap_dist 的松手不是点按")


# ③ 点按（按下即松、位移 0）→ just_pressed(use) 真、随后 3 物理帧内假
func test_tap_use() -> void:
	var c := _canvas()
	_touch(Vector2(c.x - 100, 80), true)
	_touch(Vector2(c.x - 100, 80), false)
	assert_true(Mc.input.just_pressed(&"use"), "点按 → just_pressed(use) 真")
	assert_false(Mc.input.is_pressed(&"attack"), "点按不是长按")
	await _frames(3)
	assert_false(Mc.input.just_pressed(&"use"), "第 2 tick 假")


# ④ 长按 9 tick 静止 → is_pressed(attack) 真；松开 → 假
func test_hold_attack() -> void:
	var c := _canvas()
	_touch(Vector2(c.x - 100, 80), true)
	await _ticks(6)
	assert_false(Mc.input.is_pressed(&"attack"), "6 tick（< hold_ticks 8）未触长按")
	await _ticks(3)
	assert_true(Mc.input.is_pressed(&"attack"), "9 tick 静止 → 长按 attack")
	_touch(Vector2(c.x - 100, 80), false)
	assert_false(Mc.input.is_pressed(&"attack"), "松开 → 假")
	assert_false(Mc.input.just_pressed(&"use"), "长按松手不是点按")


# ⑤ 双击前推（两次按下 ≤ 10 tick）→ sprint 真；松前推 → 假（摇杆路径 + D-pad 路径）
func test_double_tap_sprint() -> void:
	var c := _canvas()
	_touch(Vector2(100, 120), true)
	_touch(Vector2(100, 120), false)
	await _ticks(2)
	_touch(Vector2(100, 120), true)
	assert_true(Mc.input.is_pressed(&"sprint"), "摇杆二次按下 ≤ 10 tick → sprint")
	_touch(Vector2(100, 120), false)
	assert_false(Mc.input.is_pressed(&"sprint"), "松前推 → 假")
	await _ticks(12)
	Mc.input._touch_dpad(1)
	Mc.input._touch_dpad(0)
	await _ticks(2)
	Mc.input._touch_dpad(1)
	assert_true(Mc.input.is_pressed(&"sprint"), "D-pad 前双击 → sprint")
	Mc.input._touch_dpad(0)
	assert_false(Mc.input.is_pressed(&"sprint"), "D-pad 前松开 → 假")
	await _ticks(12)
	Mc.input._touch_dpad(1)
	assert_false(Mc.input.is_pressed(&"sprint"), "间隔 > double_tap_ticks 不触发")


# ⑥ 控件回调：jump 按下 → is_pressed 真 + action_pressed 1 次；sneak 切换态（重复按下不翻转）；松开 → 假
func test_touch_set_buttons() -> void:
	Mc.input._touch_set(&"jump", true)
	assert_true(Mc.input.is_pressed(&"jump"), "jump 按下 → 真")
	assert_eq(_pressed_count, 1, "action_pressed 1 次")
	Mc.input._touch_set(&"jump", true)
	assert_eq(_pressed_count, 1, "重复按下不重发")
	Mc.input._touch_set(&"jump", false)
	assert_false(Mc.input.is_pressed(&"jump"), "jump 松开 → 假")
	Mc.input._touch_set(&"sneak", true)
	assert_true(Mc.input.is_pressed(&"sneak"), "潜行切换钮按下 → 按住")
	Mc.input._touch_set(&"sneak", false)
	assert_false(Mc.input.is_pressed(&"sneak"), "再按 → 解除")
	Mc.input._touch_tap(&"inventory")
	assert_true(Mc.input.just_pressed(&"inventory"), "inv 钮 → just_pressed(inventory)")


# ⑦ touch_classic_tap 真 → 点按 = attack just、长按 = use
func test_classic_tap() -> void:
	_Settings.set_key("touch_classic_tap", true)
	var c := _canvas()
	_touch(Vector2(c.x - 100, 80), true)
	_touch(Vector2(c.x - 100, 80), false)
	assert_true(Mc.input.just_pressed(&"attack"), "经典：点按 → attack just")
	assert_false(Mc.input.just_pressed(&"use"), "经典：点按不发 use")
	await _frames(3)
	assert_false(Mc.input.is_pressed(&"attack"), "经典点按短保持已松")
	_touch(Vector2(c.x - 100, 80), true)
	await _ticks(9)
	assert_true(Mc.input.is_pressed(&"use"), "经典：长按 → use")
	assert_false(Mc.input.is_pressed(&"attack"), "经典：长按不 attack")
	_touch(Vector2(c.x - 100, 80), false)
	assert_false(Mc.input.is_pressed(&"use"), "松开 → 假")


# ⑧ _set_blocked(true) → move_vector 0、attack 假、_touch_once 空；阻断期触摸无动作
func test_blocked() -> void:
	var c := _canvas()
	Mc.input._touch_dpad(1)
	_touch(Vector2(c.x - 100, 80), true)
	await _ticks(9)
	assert_true(Mc.input.is_pressed(&"attack"), "前置：长按中")
	Mc.input._set_blocked(true)
	assert_eq(Mc.input.move_vector(), Vector2.ZERO, "阻断 → 移动 0")
	assert_false(Mc.input.is_pressed(&"attack"), "阻断 → attack 假")
	assert_true((Mc.input._touch_once as Dictionary).is_empty(), "阻断 → _touch_once 空")
	assert_true((Mc.input._touch_held as Dictionary).is_empty(), "阻断 → _touch_held 空")
	_touch(Vector2(c.x - 100, 80), false)
	_touch(Vector2(c.x - 100, 80), true)
	await _ticks(9)
	assert_false(Mc.input.is_pressed(&"attack"), "阻断期触摸 → 无动作")
	Mc.input._set_blocked(false)
	assert_eq(Mc.input.move_vector(), Vector2.ZERO, "解除阻断后 D-pad 态不复活")
	_touch(Vector2(c.x - 100, 80), false)


# ⑨ 第二指 drag 不改 look_delta
func test_second_finger_ignored() -> void:
	var c := _canvas()
	_touch(Vector2(c.x - 100, 80), true, 1)
	_drag(Vector2(c.x - 50, 80), 1)
	assert_eq(Mc.input.look_delta(), Vector2.ZERO, "第二指拖动 → 视角不变")
	_touch(Vector2(c.x - 100, 80), false, 1)
	assert_false(Mc.input.just_pressed(&"use"), "第二指松开不是点按")


# ⑩ 左半屏按下、hold_ticks 内位移 > tap_dist → 摇杆 move_vector 长度 ∈ (0, 1]、不触长按
func test_joystick_drag() -> void:
	_touch(Vector2(100, 120), true)
	_drag(Vector2(100 + int(_Layout.touch_button_size()), 120))
	var v := Mc.input.move_vector()
	assert_gt(v.length(), 0.0, "拖动 → 有位移")
	assert_lte(v.length(), 1.0, "钳长度 ≤ 1")
	assert_gt(v.x, 0.9, "拖满一个按钮宽 → x ≈ 1")
	_drag(Vector2(100 + int(_Layout.touch_button_size()) * 3, 120))
	assert_almost_eq(Mc.input.move_vector().length(), 1.0, 0.001, "超出半径仍钳 1")
	await _ticks(9)
	assert_false(Mc.input.is_pressed(&"attack"), "位移 > tap_dist → 不触长按")
	_touch(Vector2(400, 120), false)
	assert_eq(Mc.input.move_vector(), Vector2.ZERO, "松开 → 0")


# ⑪ 零包：6 键全 0 / false → 触控模式 + 触摸（拖 / 点 / 长按 / 摇杆）→ 一切动作假、移动 0、视角 0
func test_zero_pack_no_touch_actions() -> void:
	for k: StringName in _rules.keys():
		_rules[k] = false if k == &"touch_classic_tap" else 0
	var c := _canvas()
	_touch(Vector2(100, 120), true)
	_drag(Vector2(200, 120))
	assert_eq(Mc.input.move_vector(), Vector2.ZERO, "零包：摇杆不动")
	_touch(Vector2(100, 120), false)
	_touch(Vector2(c.x - 100, 80), true)
	_drag(Vector2(c.x - 50, 80))
	assert_eq(Mc.input.look_delta(), Vector2.ZERO, "零包：视角不动")
	await _ticks(9)
	assert_false(Mc.input.is_pressed(&"attack"), "零包：长按不 attack")
	_touch(Vector2(c.x - 100, 80), false)
	assert_false(Mc.input.just_pressed(&"use"), "零包：松手不 use")
	assert_false(Mc.input.is_pressed(&"sprint"), "零包：不疾跑")


# ⑫ 控件热区：落在注册 rect 内的按下不入手势（headless is_input_handled 不可靠的替代口径）
func test_control_rect_skips_gesture() -> void:
	var r := Rect2(200, 20, 48, 48)
	Mc.input._touch_rects[&"test_btn"] = r
	_touch(r.position + Vector2(24, 24), true)
	await _ticks(9)
	assert_false(Mc.input.is_pressed(&"attack"), "控件内按下不触长按")
	_touch(r.position + Vector2(24, 24), false)
	assert_false(Mc.input.just_pressed(&"use"), "控件内松手不是点按")
	Mc.input._touch_rects.erase(&"test_btn")
	# 热区外同列位置照常入手势
	_touch(Vector2(200, 100), true)
	await _ticks(9)
	assert_true(Mc.input.is_pressed(&"attack"), "热区外 → 长按照常")
	_touch(Vector2(200, 100), false)
