## mc_input.gd — public
## 职责：McInput 输入门面（Mc.input，8 成员）——语义动作 → InputMap mc_*、本 tick 视角增量、移动向量、最近输入设备触控标记、滚轮累计（票 W2-03 契约 1 / W3-02 契约 2）；
##   票 W10-02：触控手势 → 同一组动作（私有状态机：左半屏摇杆 / D-pad → move_vector、右半屏拖 → look_delta、点按 → use just、长按 → attack 连挖、前推双击 → sprint、控件回调 _touch_set / _touch_dpad；成员数不变）
## interface: var is_touch · register_action / is_pressed / just_pressed / look_delta / move_vector · signal action_pressed / action_released（内部：_take_wheel / _set_blocked，W3-02；_set_touch_mode / _touch_set / _touch_tap / _touch_dpad / _touch_rects，W10-02）
## 依赖: InputMap / Input 单例、internal/{rule_defaults, hud_layout, settings}、Mc（门面持有本服务；不反向引用）
## 可测性: headless GUT tests/unit/test_mc_input.gd（Input.action_press / parse_input_event / _inject_look 白盒）+ test_hud_touch_input.gd（触摸注入 → 动作断言 11 例）
## 禁止事项: 不做指针锁定 / 不做自定义布局 / 不做多点手势（第二指忽略）；不写 InputMap 于注册期之外；不含玩法数值（手势阈值全经 rule）
## 详情（票 W10-02 契约 1）：手势计时 = 自计 tick（每 3 物理帧，_ticks）；数值 tap_ticks / hold_ticks / tap_dist /
##   double_tap_ticks / touch_look_sens / touch_classic_tap 全经 rule（零包 0 ⇒ 手势整体关闭；rule ≤ 0 门防"≥ 0 恒真"）；
##   事件坐标经 _touch_viewport 父容器逆变换到 HUD 画布 GUI px；控件 rect 由 touch_controls / hotbar 注册到 _touch_rects
##   （headless is_input_handled 不可靠 ⇒ 落在控件内的按下不入手势）；_touch_once 帧计数每物理帧 −1（just 保险 2 帧）；
##   emulate_mouse_from_touch 生成的鼠标事件（device = DEVICE_ID_EMULATION）不切 is_touch、不入手势
class_name McInput
extends Node

signal action_pressed(name: StringName)
signal action_released(name: StringName)

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Settings := preload("res://mc_engine/internal/settings.gd")
const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
# D-pad 位掩码（touch_controls 上报）：1 前 / 2 后 / 4 左 / 8 右
const _DPAD_FWD := 1
const _DPAD_BACK := 2
const _DPAD_LEFT := 4
const _DPAD_RIGHT := 8
const _JUST_FRAMES := 2  # _touch_once / 脉冲保持的物理帧数（下一刻非首帧必被玩家锁存）
const _TICK_FRAMES := 3  # 每 tick 物理帧（与 McClock PHYSICS_FRAMES_PER_TICK 同口径）
const _LOOK_STALE_TICKS := 2  # 视角增量无人取走的兜底清零 tick 数（票 R2-01；2 = 容许消费者晚 1 刻）

# 票 W4-05 契约 3：getter-only 复位（按最近输入设备自动切；外部赋值 = 编译错误；_input 写 _is_touch）
var is_touch: bool:
	get:
		return _is_touch
var _is_touch: bool = false
var _look: Vector2 = Vector2.ZERO
var _frames: int = 0
var _actions: Array[StringName] = []
# 触控按钮登记（W3 HUD 接入位）：语义名 → {touch_button: bool, icon: Texture2D}
var _touch_meta: Dictionary = {}
# W3-02：滚轮累计（上 = −1 前一格 / 下 = +1 后一格，玩家 tick 经 _take_wheel 取走清零）与 HUD 开屏阻断（W3-03 调用）
var _wheel: int = 0
var _blocked: bool = false
var _look_age: int = 0  # 票 R2-01：距上次 look_delta() 取走经过的 tick 数（≥ _LOOK_STALE_TICKS 兜底清零）

# ===== 票 W10-02：触控手势状态机（全私有；McHUD.set_skin 经 _set_touch_mode 开关）=====
var _touch_mode: bool = false
var _touch_viewport: SubViewport = null  # HUD 子视口（画布尺寸 + 父容器变换 = 事件坐标 → GUI px）
var _touch_move: Vector2 = Vector2.ZERO  # 摇杆 / D-pad 合成移动向量（长度 ≤ 1，y 前 = 正）
var _touch_held: Dictionary = {}  # action → bool（按钮 / 长按保持）
var _touch_once: Dictionary = {}  # action → 剩余物理帧（just_pressed）
var _touch_pulse: Dictionary = {}  # action → 剩余物理帧（经典模式点按 = 短保持 attack）
var _touch_sprint: bool = false  # 前推双击疾跑（前推松开清）
var _touch_dpad_bits: int = 0  # D-pad 当前位掩码（控件上报；非 0 时覆盖摇杆）
var _last_fwd_tick: int = -1
var _ticks: int = 0
var _press: Dictionary = {}  # 主指按压：{kind: move|look, pos0, pos, tick0, moved, hold, fwd_edge}（空 = 无按压）
var _touch_rects: Dictionary = {}  # 控件热区（画布 GUI px）：id → Rect2；touch_controls / hotbar 注册


func _ready() -> void:
	# 票 W4-03 实测补充：project.godot 预置的 mc_* 动作此前不在 _actions（action_pressed 只发
	# 已注册动作）→ 引擎自处理动作（E / ESC / F3 / attack，plan §1.9）在生产路径永不触发。
	# 启动时从 InputMap 收编预置 mc_* 动作（不建绑定）。
	for act: StringName in InputMap.get_actions():
		var s := String(act)
		if s.begins_with("mc_"):
			var name := StringName(s.substr(3))
			if not _actions.has(name):
				_actions.append(name)
	# 票 W10-02 契约 1：触屏预热——Web iPad 首触前即真（皮肤自动选对）；桌面 / headless false
	_is_touch = DisplayServer.is_touchscreen_available()


# 仅注册期：InputMap 建 mc_<name> 并挂绑定；重复注册追加绑定；触控按钮 / 图标留 W3
func register_action(name: StringName, bindings: Array[InputEvent], touch_button := false, icon: Texture2D = null) -> void:
	var act := _action_name(name)
	if not InputMap.has_action(act):
		InputMap.add_action(act)
	for e in bindings:
		if e != null:
			InputMap.action_add_event(act, e)
	if not _actions.has(name):
		_actions.append(name)
	_touch_meta[name] = {"touch_button": touch_button, "icon": icon}


func is_pressed(name: StringName) -> bool:
	if _blocked:
		return false
	if _touch_mode and (_touch_held.get(name, false) or (name == &"sprint" and _touch_sprint)):
		return true
	var act := _action_name(name)
	return InputMap.has_action(act) and Input.is_action_pressed(act)


func just_pressed(name: StringName) -> bool:
	if _blocked:
		return false
	if _touch_mode and int(_touch_once.get(name, 0)) > 0:
		return true
	var act := _action_name(name)
	return InputMap.has_action(act) and Input.is_action_just_pressed(act)


# 本 tick 累计的鼠标 / 触控视角增量（px；触控 = 拖动 px 换算到根视口逻辑 px × touch_look_sens，票 R2-07 ⑤）；**读走清零**（票 R2-01：唯一消费者 =
# McPlayer 每刻首帧取走——此前"随 McInput 自计 tick 清零"与玩家 tick 相位无关，同帧先清后读会把整刻增量吞掉）；
# 阻断（HUD 开屏）回零；连续 2 刻无人取走（菜单 / 无玩家）→ 兜底清零防陈旧增量跳变
func look_delta() -> Vector2:
	_look_age = 0
	var d := Vector2.ZERO if _blocked else _look
	_look = Vector2.ZERO
	return d


# WASD / 摇杆归一，长度 ≤ 1；y 前 = 正（forward − back）；阻断回零；触控模式读摇杆 / D-pad 向量
func move_vector() -> Vector2:
	if _blocked:
		return Vector2.ZERO
	if _touch_mode:
		return (_touch_move + _key_vector()).limit_length(1.0)
	var neg_x := &"mc_left"
	var pos_x := &"mc_right"
	var neg_y := &"mc_back"
	var pos_y := &"mc_forward"
	if not InputMap.has_action(neg_x) or not InputMap.has_action(pos_x) \
			or not InputMap.has_action(neg_y) or not InputMap.has_action(pos_y):
		return Vector2.ZERO
	return Input.get_vector(neg_x, pos_x, neg_y, pos_y)


# 白盒测试用：注入视角增量（视同鼠标设备）
func _inject_look(d: Vector2) -> void:
	_look += d
	_is_touch = false


# W3-02：滚轮累计读走（上 = 前一格 −1 / 下 = 后一格 +1），返回后清零
func _take_wheel() -> int:
	var w := _wheel
	_wheel = 0
	return w


# W3-02：HUD 输入阻断（W3-03 开屏调用）：按键 / 移动 / 视角全部回空；票 W10-02：触控态同步清零
func _set_blocked(b: bool) -> void:
	_blocked = b
	if b:
		_clear_touch()
		_look = Vector2.ZERO  # 票 R2-01：开屏期间增量不跨屏残留（关屏后首刻不跳）


func _action_name(name: StringName) -> StringName:
	return StringName("mc_" + String(name))


# 键鼠 WASD 向量（动作未登记 = 0）
func _key_vector() -> Vector2:
	var neg_x := &"mc_left"
	var pos_x := &"mc_right"
	var neg_y := &"mc_back"
	var pos_y := &"mc_forward"
	if not InputMap.has_action(neg_x) or not InputMap.has_action(pos_x) \
			or not InputMap.has_action(neg_y) or not InputMap.has_action(pos_y):
		return Vector2.ZERO
	return Input.get_vector(neg_x, pos_x, neg_y, pos_y)


# ===== 票 W10-02：触控手势状态机（内部；全私有）=====

# 触控布局开关（McHUD.set_skin 按 skin.touch 调）；viewport = HUD 子视口（事件坐标 → 画布 GUI px 用）
func _set_touch_mode(b: bool, viewport: SubViewport = null) -> void:
	if viewport != null:
		_touch_viewport = viewport
	if _touch_mode == b:
		return
	_touch_mode = b
	_clear_touch()


# 控件回调（touch_controls 按钮 / hotbar 槽）：按下沿发 action_pressed、松开发 action_released（已登记动作才发）
func _touch_set(name: StringName, pressed: bool) -> void:
	if pressed == bool(_touch_held.get(name, false)):
		return
	if pressed:
		_touch_held[name] = true
	else:
		_touch_held.erase(name)
	if _actions.has(name):
		if pressed:
			action_pressed.emit(name)
		else:
			action_released.emit(name)


# 一拍动作（just_pressed 语义；inv / pause 等按钮用）：置 _touch_once + 立即发按下 / 松开
func _touch_tap(name: StringName) -> void:
	_touch_once[name] = _JUST_FRAMES
	if _actions.has(name):
		action_pressed.emit(name)
		action_released.emit(name)


# D-pad 位掩码上报（1 前 / 2 后 / 4 左 / 8 右）：位相加归一覆盖摇杆；前推按下沿判双击疾跑
func _touch_dpad(bits: int) -> void:
	var fwd_before := _touch_dpad_bits & _DPAD_FWD
	_touch_dpad_bits = bits
	_touch_move = _dpad_vector(bits)
	if bits & _DPAD_FWD:
		if not fwd_before:
			_fwd_edge()
	else:
		_touch_sprint = false


func _dpad_vector(bits: int) -> Vector2:
	var x := float(bool(bits & _DPAD_RIGHT)) - float(bool(bits & _DPAD_LEFT))
	var y := float(bool(bits & _DPAD_FWD)) - float(bool(bits & _DPAD_BACK))
	return Vector2(x, y).limit_length(1.0)


func _clear_touch() -> void:
	_touch_move = Vector2.ZERO
	_touch_held.clear()
	_touch_once.clear()
	_touch_pulse.clear()
	_touch_sprint = false
	_touch_dpad_bits = 0
	_press.clear()
	_last_fwd_tick = -1


# 前推按下沿：两次 ≤ double_tap_ticks → 疾跑（保持到前推松开）
func _fwd_edge() -> void:
	var window := int(_Rule.value(&"double_tap_ticks"))
	if window > 0 and _last_fwd_tick >= 0 and _ticks - _last_fwd_tick <= window:
		_touch_sprint = true
	_last_fwd_tick = _ticks


func _classic_tap() -> bool:
	return bool(_Rule.value(&"touch_classic_tap")) or _Settings.touch_classic_tap()


# 手势总开关 = rule("tap_ticks") > 0（零包 6 键皆 0 ⇒ 触摸无任何动作）
func _gestures_on() -> bool:
	return int(_Rule.value(&"tap_ticks")) > 0


# 事件根画布坐标 → HUD 画布 GUI px（子视口父容器变换逆）
func _to_canvas(p: Vector2) -> Vector2:
	var vp := _touch_viewport
	if vp == null or not is_instance_valid(vp) or vp.get_parent() is not Control:
		return p
	return (vp.get_parent() as Control).get_global_transform().affine_inverse() * p


func _canvas_size() -> Vector2:
	if _touch_viewport != null and is_instance_valid(_touch_viewport):
		return _touch_viewport.size
	return Vector2.ZERO


# 票 R2-07 ⑤：1 画布 px = 多少根视口逻辑 px（= HUD 容器缩放 s / r，与 hud_root._layout 同口径；无 HUD 视口 = 1）。
# 不用窗口物理 px（高 DPI 下随 DPI 变）；逻辑 px 系与鼠标 event.relative 同系
func _logical_px_per_canvas() -> float:
	var vp := _touch_viewport
	if vp == null or not is_instance_valid(vp) or vp.get_parent() is not Control:
		return 1.0
	return (vp.get_parent() as Control).get_global_transform().get_scale().x


# 落在控件热区内（touch_controls / hotbar 注册）= GUI 自己消费，不入手势
func _in_control(p: Vector2) -> bool:
	for r_v: Variant in _touch_rects.values():
		if (r_v as Rect2).has_point(p):
			return true
	return false


func _touch_input(event: InputEvent) -> void:
	if _blocked or not _gestures_on():
		return
	if event is InputEventScreenTouch:
		if event.index != 0:
			return
		if event.pressed:
			_touch_begin(_to_canvas(event.position))
		else:
			_touch_end()
	elif event is InputEventScreenDrag:
		if event.index != 0 or _press.is_empty():
			return
		_touch_drag(_to_canvas(event.position))


# 按下（主指）：左半屏 = 移动区（浮动摇杆，前推沿计双击）；右半屏 = 视角（点按 / 长按候选）
func _touch_begin(p: Vector2) -> void:
	if not _press.is_empty() or _in_control(p):
		return
	var c := _canvas_size()
	var kind := &"look"
	if c.x > 0 and p.x < c.x * 0.5:
		kind = &"move"
		_touch_move = Vector2.ZERO
	_press = {&"kind": kind, &"pos0": p, &"pos": p, &"tick0": _ticks, &"moved": false,
		&"hold": false, &"fwd_edge": false}
	if kind == &"move":
		_fwd_edge()
		_press[&"fwd_edge"] = true


func _touch_drag(p: Vector2) -> void:
	var dist := float(_Rule.value(&"tap_dist"))
	var pos0: Vector2 = _press[&"pos0"]
	# 位移取画布坐标差（ScreenDrag.relative 未经视口变换，不用）
	var rel := p - Vector2(_press[&"pos"])
	_press[&"pos"] = p
	if dist > 0 and p.distance_to(pos0) >= dist:
		_press[&"moved"] = true
	if _press[&"kind"] == &"look":
		# 票 R2-07 ⑤：拖动量换算到根视口逻辑 px（画布 px × 容器缩放）——此前在 426×240 画布 px 系，
		# 同一 rule 数值比旧网页版低一个缩放倍数；换算后 touch_look_sens = 相对鼠标灵敏度的倍率，与设备 / DPI / 窗口大小无关
		_look += rel * _logical_px_per_canvas() * float(_Rule.value(&"touch_look_sens"))
		return
	if _touch_dpad_bits != 0:
		return
	_touch_move = ((p - pos0) / _Layout.touch_button_size()).limit_length(1.0)
	if _touch_move.y <= 0:
		_touch_sprint = false
	elif not bool(_press[&"fwd_edge"]):
		_press[&"fwd_edge"] = true
		_fwd_edge()


# 松开（主指）：未位移的 look 短按 = 点按；长按中的 attack / use 松手；移动指回 D-pad 向量、疾跑清
func _touch_end() -> void:
	if _press.is_empty():
		return
	var moved: bool = _press[&"moved"]
	var kind: StringName = _press[&"kind"]
	if kind == &"look" and not moved and _ticks - int(_press[&"tick0"]) <= int(_Rule.value(&"tap_ticks")):
		_tap_action()
	if bool(_press[&"hold"]):
		_hold_release()
	_press.clear()
	if kind == &"move":
		_touch_move = _dpad_vector(_touch_dpad_bits)
		_touch_sprint = false


# 点按 → use（经典模式 attack：just + 短保持，玩家 is_pressed 口径也能挖一下）
func _tap_action() -> void:
	if _classic_tap():
		_touch_once[&"attack"] = _JUST_FRAMES
		_touch_pulse[&"attack"] = _JUST_FRAMES
		_hold_begin(&"attack")
	else:
		_touch_once[&"use"] = _JUST_FRAMES


# 长按 → attack（经典模式 use）：保持到松手（连挖 / 连用）
func _hold_start() -> void:
	_press[&"hold"] = true
	_hold_begin(&"use" if _classic_tap() else &"attack")


func _hold_begin(act: StringName) -> void:
	_touch_held[act] = true
	if _actions.has(act):
		action_pressed.emit(act)


func _hold_release(act: StringName = &"") -> void:
	if act == &"":
		act = &"use" if _classic_tap() else &"attack"
	_touch_held.erase(act)
	if _actions.has(act):
		action_released.emit(act)


# 每刻（3 物理帧）：长按判定——静止 < tap_dist 且 ≥ hold_ticks（rule > 0 门）
func _touch_tick() -> void:
	if _press.is_empty() or bool(_press[&"moved"]) or bool(_press[&"hold"]):
		return
	var hold := int(_Rule.value(&"hold_ticks"))
	if hold > 0 and _ticks - int(_press[&"tick0"]) >= hold:
		_hold_start()


# 每物理帧：_touch_once / 脉冲帧数递减（经典模式脉冲到期 = 松 attack）
func _touch_frame() -> void:
	for a_v: Variant in _touch_once.keys():
		var a: StringName = a_v
		_touch_once[a] = int(_touch_once[a]) - 1
		if int(_touch_once[a]) <= 0:
			_touch_once.erase(a)
	for a_v: Variant in _touch_pulse.keys():
		var a: StringName = a_v
		_touch_pulse[a] = int(_touch_pulse[a]) - 1
		if int(_touch_pulse[a]) <= 0:
			_touch_pulse.erase(a)
			_hold_release(a)  # 脉冲到期 = 松该动作（经典点按的 attack 短保持）


# 动作沿检测 + 设备口径切换 + 鼠标视角增量累计；触控模式下原始触摸入手势状态机
func _input(event: InputEvent) -> void:
	var emulated := event.device == InputEvent.DEVICE_ID_EMULATION
	if _touch_mode and (event is InputEventScreenTouch or event is InputEventScreenDrag):
		if not emulated:
			_is_touch = true
			_touch_input(event)
		return
	if event is InputEventMouseMotion:
		_is_touch = false
		_look += event.relative
	elif event is InputEventMouseButton:
		if emulated:
			return
		_is_touch = false
		# 滚轮（W3-02）：按下沿累计；下 = 后一格 +1、上 = 前一格 −1（验收 ① 口径）
		if event.pressed:
			if event.button_index == MOUSE_BUTTON_WHEEL_DOWN:
				_wheel += 1
			elif event.button_index == MOUSE_BUTTON_WHEEL_UP:
				_wheel -= 1
	elif event is InputEventScreenTouch or event is InputEventScreenDrag:
		_is_touch = true
	elif event is InputEventMouse:
		_is_touch = false
	for name in _actions:
		var act := _action_name(name)
		if event.is_action_pressed(act):
			action_pressed.emit(name)
		elif event.is_action_released(act):
			action_released.emit(name)


# 票 R2-01：每 3 物理帧（1 tick）——视角增量只在无人取走 ≥ 2 刻时兜底清零（正常由玩家 look_delta() 读走）、
# 自计 tick + 长按判定；每帧递减 just 计数
func _physics_process(_delta: float) -> void:
	_frames += 1
	if _frames >= _TICK_FRAMES:
		_frames = 0
		_look_age += 1
		if _look_age >= _LOOK_STALE_TICKS:
			_look = Vector2.ZERO
		_ticks += 1
		_touch_tick()
	_touch_frame()
