## touch_controls.gd — internal
## 职责：内部组件 `touch_controls`（票 W10-02 契约 3；皮肤 touch 真时由 McHUD 挂 HUD 子视口）——Bedrock 触屏常驻控件：D-pad 4 向（位掩码 → McInput 私有 _touch_dpad）/
##   跳跃 / 潜行（切换钮，sneak 翻转）/ 物品栏 / 暂停 + 动作栏（register_action touch_button 真且无专属钮的动作，竖排）→ McInput 私有 _touch_set；按钮 = TextureButton（STOP 吃触摸）+ Panel 占位底 + Label 符号
## interface: bind(player)（无 class_name）· @export rect_dpad / rect_jump / rect_sneak / rect_inv / rect_pause / action_bar_origin / button_size
## 依赖: internal/hud_layout、Mc（input）、基场景节点 Dpad/{Up,Down,Left,Right} · Jump · Sneak · Inv · Pause · ActionBar
## 可测性: headless GUT tests/unit/test_hud_touch_skin.gd（5 控件 ≥ 48×48 ⊆ 安全区 / 热区注册 / D-pad → move_vector）
## 禁止事项：无 _process；不写贴图路径（皮肤场景覆盖样式）；不碰玩家状态（只走动作名，双端同一套语义）
## 详情：_layout 把 5 + 动作栏矩形注册到 Mc.input._touch_rects（画布 GUI px；世界层手势跳过控件区——headless
##   is_input_handled 不可靠）；_exit_tree 清注册。潜行 = 切换钮（触屏无 Shift 保持）：按下翻转 _touch_held[sneak] + 视觉按下态。
##   引擎 internal → McInput 私有回调经 _inp() 取门面服务（单点内部缝）
extends Control

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
# 位掩码与 McInput._DPAD_* 同值：1 前 / 2 后 / 4 左 / 8 右
const _BIT_UP := 1
const _BIT_DOWN := 2
const _BIT_LEFT := 4
const _BIT_RIGHT := 8
# 已有专属按钮的动作（不入动作栏）
const _OWNED: Array[StringName] = [&"jump", &"sneak", &"inventory", &"pause"]

# 皮肤覆盖点：矩形为零 = 读 hud_layout.touch_button_rect 缺省
@export var rect_dpad := Rect2()
@export var rect_jump := Rect2()
@export var rect_sneak := Rect2()
@export var rect_inv := Rect2()
@export var rect_pause := Rect2()
@export var action_bar_origin := Vector2.ZERO
@export var button_size: float = 48.0  # t3:allow 触控按钮最小 48 GUI px = hud_layout.TOUCH_BUTTON（规格 §6.1，票 W10-02 契约 3）

var _player = null
var _bits: int = 0
var _sneak_on: bool = false
var _bar: Array[TextureButton] = []

@onready var _dpad: Control = $Dpad
@onready var _up: TextureButton = $Dpad/Up
@onready var _down: TextureButton = $Dpad/Down
@onready var _left: TextureButton = $Dpad/Left
@onready var _right: TextureButton = $Dpad/Right
@onready var _jump: TextureButton = $Jump
@onready var _sneak: TextureButton = $Sneak
@onready var _inv: TextureButton = $Inv
@onready var _pause: TextureButton = $Pause
@onready var _bar_root: Control = $ActionBar


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_wire_dir(_up, _BIT_UP)
	_wire_dir(_down, _BIT_DOWN)
	_wire_dir(_left, _BIT_LEFT)
	_wire_dir(_right, _BIT_RIGHT)
	_wire_hold(_jump, &"jump")
	_wire_hold(_inv, &"inventory")
	_wire_hold(_pause, &"pause")
	_sneak.button_down.connect(_on_sneak)
	_sneak.gui_input.connect(_on_btn_gui_input)
	_build_action_bar()
	get_viewport().size_changed.connect(_layout)
	_layout()


# 签名对齐组件契约；控件只走动作名，不订玩家信号
func bind(player) -> void:
	_player = player


func _exit_tree() -> void:
	var inp := _inp()
	if inp == null:
		return
	for k: StringName in [&"dpad", &"jump", &"sneak", &"inv", &"pause", &"action_bar"]:
		inp._touch_rects.erase(k)


# 门面输入服务（内部缝：引擎 internal → McInput 私有触控回调）
func _inp() -> McInput:
	return Mc.input


# D-pad 向钮：按下 / 松开 → 位掩码增减 → _touch_dpad
func _wire_dir(btn: TextureButton, bit: int) -> void:
	btn.button_down.connect(_on_dir.bind(bit, true))
	btn.button_up.connect(_on_dir.bind(bit, false))
	btn.gui_input.connect(_on_btn_gui_input)


# 保持钮（jump / inventory / pause）：按下 / 松开 → _touch_set
func _wire_hold(btn: TextureButton, action: StringName) -> void:
	btn.button_down.connect(_on_hold.bind(action, true))
	btn.button_up.connect(_on_hold.bind(action, false))
	btn.gui_input.connect(_on_btn_gui_input)


# 控件内触摸标 handled（世界层 _input 先于 GUI 已按 _touch_rects 跳过，这里只拦 _unhandled 消费者）
func _on_btn_gui_input(ev: InputEvent) -> void:
	if ev is InputEventScreenTouch or ev is InputEventScreenDrag:
		accept_event()


func _on_dir(bit: int, pressed: bool) -> void:
	_bits = (_bits | bit) if pressed else (_bits & ~bit)
	var inp := _inp()
	if inp != null:
		inp._touch_dpad(_bits)


func _on_hold(action: StringName, pressed: bool) -> void:
	var inp := _inp()
	if inp != null:
		inp._touch_set(action, pressed)


# 潜行切换钮：每次按下翻转；视觉按下态 = 按钮变暗
func _on_sneak() -> void:
	_sneak_on = not _sneak_on
	var inp := _inp()
	if inp != null:
		inp._touch_set(&"sneak", _sneak_on)
	_set_pressed_visual(_sneak, _sneak_on)


func _set_pressed_visual(btn: TextureButton, on: bool) -> void:
	btn.modulate = Color(0.5, 0.5, 0.5) if on else Color.WHITE


# 动作栏：已登记 touch_button 真且无专属按钮的动作 → Jump 钮为模板复制，竖排（icon 贴图或动作名文字）
func _build_action_bar() -> void:
	var inp := _inp()
	if inp == null:
		return
	for name_v: Variant in inp._touch_meta.keys():
		var name: StringName = name_v
		var meta: Dictionary = inp._touch_meta[name]
		if not bool(meta.get("touch_button", false)) or _OWNED.has(name):
			continue
		var btn: TextureButton = _jump.duplicate()
		btn.name = "Act_" + String(name)
		var lbl: Label = btn.get_node("Panel/Symbol")
		var icon: Texture2D = meta.get("icon")
		lbl.text = "" if icon != null else String(name)
		if icon != null:
			btn.texture_normal = icon
			btn.ignore_texture_size = true
		btn.button_down.connect(_on_hold.bind(name, true))
		btn.button_up.connect(_on_hold.bind(name, false))
		_bar_root.add_child(btn)
		_bar.append(btn)


# 布局：@export 矩形优先（零 = hud_layout 缺省）→ 摆钮 → 注册热区（画布 GUI px）
func _layout() -> void:
	var c := get_viewport().get_visible_rect().size
	var b := button_size
	var r_dpad := _rect(&"dpad", rect_dpad, c)
	var r_jump := _rect(&"jump", rect_jump, c)
	var r_sneak := _rect(&"sneak", rect_sneak, c)
	var r_inv := _rect(&"inv", rect_inv, c)
	var r_pause := _rect(&"pause", rect_pause, c)
	_dpad.position = r_dpad.position
	_dpad.size = r_dpad.size  # 容器 = 热区矩形（D-pad 整体 96×96，4 向钮各半宽）
	var half := r_dpad.size.x * 0.5
	_place(_up, r_dpad.position + Vector2(half, 0), Vector2(half, half))
	_place(_down, r_dpad.position + Vector2(half, half), Vector2(half, half))
	_place(_left, r_dpad.position + Vector2(0, half), Vector2(half, half))
	_place(_right, r_dpad.position + Vector2(r_dpad.size.x - half, half), Vector2(half, half))
	_place(_jump, r_jump.position, Vector2(b, b))
	_place(_sneak, r_sneak.position, Vector2(b, b))
	_place(_inv, r_inv.position, Vector2(b, b))
	_place(_pause, r_pause.position, Vector2(b, b))
	var origin := action_bar_origin if action_bar_origin != Vector2.ZERO else _Layout.touch_action_bar_origin(c)
	var bar_rect := Rect2(origin, Vector2.ZERO)
	for i in range(_bar.size()):
		var p := origin + Vector2(0, (b + _Layout.TOUCH_BTN_GAP) * float(i))
		_place(_bar[i], p, Vector2(b, b))
		bar_rect = bar_rect.merge(Rect2(p, Vector2(b, b)))
	var inp := _inp()
	if inp == null:
		return
	inp._touch_rects[&"dpad"] = r_dpad
	inp._touch_rects[&"jump"] = r_jump
	inp._touch_rects[&"sneak"] = r_sneak
	inp._touch_rects[&"inv"] = r_inv
	inp._touch_rects[&"pause"] = r_pause
	inp._touch_rects[&"action_bar"] = bar_rect


func _rect(which: StringName, custom: Rect2, c: Vector2) -> Rect2:
	return custom if custom.size.x > 0 else _Layout.touch_button_rect(c, which)


func _place(btn: Control, p: Vector2, size: Vector2) -> void:
	btn.position = p
	btn.size = size
