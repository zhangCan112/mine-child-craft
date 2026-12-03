## mc_input.gd — public
## 职责：McInput 输入门面（Mc.input，8 成员）——语义动作 → InputMap mc_*、本 tick 视角增量、移动向量、最近输入设备触控标记（票 W2-03 契约 1）
## interface: var is_touch · register_action / is_pressed / just_pressed / look_delta / move_vector · signal action_pressed / action_released
## 依赖: InputMap / Input 单例、Mc（门面持有本服务；不反向引用）
## 可测性: headless GUT tests/unit/test_mc_input.gd（Input.action_press / parse_input_event / _inject_look 白盒）
## 禁止事项: 不做指针锁定 / 触控手势（W3 HUD）；不写 InputMap 于注册期之外；不含玩法数值
class_name McInput
extends Node

signal action_pressed(name: StringName)
signal action_released(name: StringName)

# 偏差记票尾：契约要求 getter（按最近输入设备自动切），但 getter 生成 @is_touch_getter 反射方法
# 致 T1 计成员 9 > 8（同 McClock 口径）→ 改普通 var，由 _input 按设备事件维护，只读语义靠约定
var is_touch: bool = false
var _look: Vector2 = Vector2.ZERO
var _frames: int = 0
var _actions: Array[StringName] = []
# 触控按钮登记（W3 HUD 接入位）：语义名 → {touch_button: bool, icon: Texture2D}
var _touch_meta: Dictionary = {}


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
	var act := _action_name(name)
	return InputMap.has_action(act) and Input.is_action_pressed(act)


func just_pressed(name: StringName) -> bool:
	var act := _action_name(name)
	return InputMap.has_action(act) and Input.is_action_just_pressed(act)


# 本 tick 累计的鼠标 / 触控视角增量；随 tick（每 3 物理帧）清零
func look_delta() -> Vector2:
	return _look


# WASD / 摇杆归一，长度 ≤ 1；y 前 = 正（forward − back）
func move_vector() -> Vector2:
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
	is_touch = false


func _action_name(name: StringName) -> StringName:
	return StringName("mc_" + String(name))


# 动作沿检测 + 设备口径切换 + 鼠标视角增量累计
func _input(event: InputEvent) -> void:
	if event is InputEventMouseMotion:
		is_touch = false
		_look += event.relative
	elif event is InputEventScreenTouch or event is InputEventScreenDrag:
		is_touch = true
	elif event is InputEventMouse:
		is_touch = false
	for name in _actions:
		var act := _action_name(name)
		if event.is_action_pressed(act):
			action_pressed.emit(name)
		elif event.is_action_released(act):
			action_released.emit(name)


# 与 McPlayer 同帧序：每 3 物理帧（1 tick）清一次视角增量
func _physics_process(_delta: float) -> void:
	_frames += 1
	if _frames >= 3:
		_frames = 0
		_look = Vector2.ZERO
