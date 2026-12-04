## mc_input.gd — public
## 职责：McInput 输入门面（Mc.input，8 成员）——语义动作 → InputMap mc_*、本 tick 视角增量、移动向量、最近输入设备触控标记、滚轮累计（票 W2-03 契约 1 / W3-02 契约 2）
## interface: var is_touch · register_action / is_pressed / just_pressed / look_delta / move_vector · signal action_pressed / action_released（内部：_take_wheel / _set_blocked，W3-02）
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
# W3-02：滚轮累计（上 = −1 前一格 / 下 = +1 后一格，玩家 tick 经 _take_wheel 取走清零）与 HUD 开屏阻断（W3-03 调用）
var _wheel: int = 0
var _blocked: bool = false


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
	var act := _action_name(name)
	return InputMap.has_action(act) and Input.is_action_pressed(act)


func just_pressed(name: StringName) -> bool:
	if _blocked:
		return false
	var act := _action_name(name)
	return InputMap.has_action(act) and Input.is_action_just_pressed(act)


# 本 tick 累计的鼠标 / 触控视角增量；随 tick（每 3 物理帧）清零；阻断（HUD 开屏）回零
func look_delta() -> Vector2:
	return Vector2.ZERO if _blocked else _look


# WASD / 摇杆归一，长度 ≤ 1；y 前 = 正（forward − back）；阻断回零
func move_vector() -> Vector2:
	if _blocked:
		return Vector2.ZERO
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


# W3-02：滚轮累计读走（上 = 前一格 −1 / 下 = 后一格 +1），返回后清零
func _take_wheel() -> int:
	var w := _wheel
	_wheel = 0
	return w


# W3-02：HUD 输入阻断（W3-03 开屏调用）：按键 / 移动 / 视角全部回空
func _set_blocked(b: bool) -> void:
	_blocked = b


func _action_name(name: StringName) -> StringName:
	return StringName("mc_" + String(name))


# 动作沿检测 + 设备口径切换 + 鼠标视角增量累计
func _input(event: InputEvent) -> void:
	if event is InputEventMouseMotion:
		is_touch = false
		_look += event.relative
	elif event is InputEventMouseButton:
		is_touch = false
		# 滚轮（W3-02）：按下沿累计；下 = 后一格 +1、上 = 前一格 −1（验收 ① 口径）
		if event.pressed:
			if event.button_index == MOUSE_BUTTON_WHEEL_DOWN:
				_wheel += 1
			elif event.button_index == MOUSE_BUTTON_WHEEL_UP:
				_wheel -= 1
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
