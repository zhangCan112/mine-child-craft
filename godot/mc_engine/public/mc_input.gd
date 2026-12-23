class_name McInput
extends Node

signal action_pressed(name: StringName)
signal action_released(name: StringName)

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Settings := preload("res://mc_engine/internal/settings.gd")
const _Layout := preload("res://mc_engine/internal/hud_layout.gd")

const _DPAD_FWD := 1
const _DPAD_BACK := 2
const _DPAD_LEFT := 4
const _DPAD_RIGHT := 8
const _JUST_FRAMES := 2
const _TICK_FRAMES := 3
const _LOOK_STALE_TICKS := 2

var is_touch: bool:
	get:
		return _is_touch
var _is_touch: bool = false
var _look: Vector2 = Vector2.ZERO
var _frames: int = 0
var _actions: Array[StringName] = []

var _touch_meta: Dictionary = {}

var _wheel: int = 0
var _blocked: bool = false
var _look_age: int = 0

var _touch_mode: bool = false
var _touch_viewport: SubViewport = null
var _touch_move: Vector2 = Vector2.ZERO
var _touch_held: Dictionary = {}
var _touch_once: Dictionary = {}
var _touch_pulse: Dictionary = {}
var _touch_sprint: bool = false
var _touch_dpad_bits: int = 0
var _last_fwd_tick: int = -1
var _ticks: int = 0
var _press: Dictionary = {}
var _touch_rects: Dictionary = {}
var _screen_press: Dictionary = {}

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	for act: StringName in InputMap.get_actions():
		var s := String(act)
		if s.begins_with("mc_"):
			var name := StringName(s.substr(3))
			if not _actions.has(name):
				_actions.append(name)
	_is_touch = DisplayServer.is_touchscreen_available()
	_ensure_default_action(&"perspective", [KEY_F5])
	_ensure_default_action(&"chat", [KEY_T, KEY_SLASH])

func _ensure_default_action(name: StringName, keys: Array) -> void:
	var act := _action_name(name)
	if InputMap.has_action(act):
		return
	var bindings: Array[InputEvent] = []
	for k in keys:
		var ev := InputEventKey.new()
		ev.physical_keycode = int(k) as Key
		bindings.append(ev)
	register_action(name, bindings)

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
	if _blocked or _pressed_on_screen(name):
		return false
	if _touch_mode and (_touch_held.get(name, false) or (name == &"sprint" and _touch_sprint)):
		return true
	var act := _action_name(name)
	return InputMap.has_action(act) and Input.is_action_pressed(act)

func just_pressed(name: StringName) -> bool:
	if _blocked or _pressed_on_screen(name):
		return false
	if _touch_mode and int(_touch_once.get(name, 0)) > 0:
		return true
	var act := _action_name(name)
	return InputMap.has_action(act) and Input.is_action_just_pressed(act)

func _pressed_on_screen(name: StringName) -> bool:
	if not _screen_press.has(name):
		return false
	if Input.is_action_pressed(_action_name(name)):
		return true
	_screen_press.erase(name)
	return false

func look_delta() -> Vector2:
	_look_age = 0
	var d := Vector2.ZERO if _blocked else _look
	_look = Vector2.ZERO
	return d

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

func _inject_look(d: Vector2) -> void:
	_look += d
	_is_touch = false

func _take_wheel() -> int:
	var w := _wheel
	_wheel = 0
	return w

func _set_blocked(b: bool) -> void:
	_blocked = b
	if b:
		_clear_touch()
		_look = Vector2.ZERO

func _action_name(name: StringName) -> StringName:
	return StringName("mc_" + String(name))

func _key_vector() -> Vector2:
	var neg_x := &"mc_left"
	var pos_x := &"mc_right"
	var neg_y := &"mc_back"
	var pos_y := &"mc_forward"
	if not InputMap.has_action(neg_x) or not InputMap.has_action(pos_x) \
			or not InputMap.has_action(neg_y) or not InputMap.has_action(pos_y):
		return Vector2.ZERO
	return Input.get_vector(neg_x, pos_x, neg_y, pos_y)

func _set_touch_mode(b: bool, viewport: SubViewport = null) -> void:
	if viewport != null:
		_touch_viewport = viewport
	if _touch_mode == b:
		return
	_touch_mode = b
	_clear_touch()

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

func _touch_tap(name: StringName) -> void:
	_touch_once[name] = _JUST_FRAMES
	if _actions.has(name):
		action_pressed.emit(name)
		action_released.emit(name)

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

func _fwd_edge() -> void:
	var window := int(_Rule.value(&"double_tap_ticks"))
	if window > 0 and _last_fwd_tick >= 0 and _ticks - _last_fwd_tick <= window:
		_touch_sprint = true
	_last_fwd_tick = _ticks

func _classic_tap() -> bool:
	return bool(_Rule.value(&"touch_classic_tap")) or _Settings.touch_classic_tap()

func _gestures_on() -> bool:
	return int(_Rule.value(&"tap_ticks")) > 0

func _to_canvas(p: Vector2) -> Vector2:
	var vp := _touch_viewport
	if vp == null or not is_instance_valid(vp) or vp.get_parent() is not Control:
		return p
	return (vp.get_parent() as Control).get_global_transform().affine_inverse() * p

func _canvas_size() -> Vector2:
	if _touch_viewport != null and is_instance_valid(_touch_viewport):
		return _touch_viewport.size
	return Vector2.ZERO

func _logical_px_per_canvas() -> float:
	var vp := _touch_viewport
	if vp == null or not is_instance_valid(vp) or vp.get_parent() is not Control:
		return 1.0
	return (vp.get_parent() as Control).get_global_transform().get_scale().x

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
	var rel := p - Vector2(_press[&"pos"])
	_press[&"pos"] = p
	if dist > 0 and p.distance_to(pos0) >= dist:
		_press[&"moved"] = true
	if _press[&"kind"] == &"look":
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

func _tap_action() -> void:
	if _classic_tap():
		_touch_once[&"attack"] = _JUST_FRAMES
		_touch_pulse[&"attack"] = _JUST_FRAMES
		_hold_begin(&"attack")
	else:
		_touch_once[&"use"] = _JUST_FRAMES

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

func _touch_tick() -> void:
	if _press.is_empty() or bool(_press[&"moved"]) or bool(_press[&"hold"]):
		return
	var hold := int(_Rule.value(&"hold_ticks"))
	if hold > 0 and _ticks - int(_press[&"tick0"]) >= hold:
		_hold_start()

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
			_hold_release(a)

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
		if event.pressed and not _blocked:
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
			if _blocked:
				_screen_press[name] = true
			else:
				_screen_press.erase(name)
			action_pressed.emit(name)
		elif event.is_action_released(act):
			_screen_press.erase(name)
			action_released.emit(name)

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
