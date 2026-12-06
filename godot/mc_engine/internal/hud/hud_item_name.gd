## hud_item_name.gd — internal
## 职责：常驻组件 `item_name`——选中格 id 变 → HudText.item_name(id) 显示，hold / fade ticks 后线性淡出
## interface: bind(player)（无 class_name）
## 依赖: internal/{hud_layout, hud_text, rule_defaults}、Mc（clock）、McPlayer / McInventory
## 可测性: headless GUT tests/unit/test_hud_components.gd（⑥ 切槽显示 / 40 tick 后 fade / 50 tick 后 0）
## 禁止事项: 无 _process / _physics_process；不写原版 id；文本样式（字体）归 W4-04
## 详情：居中 Label（底 = hotbar.y − 2）；计时只订 Mc.clock.tick，零轮询
extends Control

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _HudText := preload("res://mc_engine/internal/hud_text.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

var _player = null
var _last_id: StringName = &""
var _hold: int = 0
var _fade: int = 0

@onready var _label: Label = $Name

# Bedrock 触屏几何（票 W10-02）：真 = 物品名贴放大快捷栏上方（心行顶上 2 px）
@export var touch_layout := false


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	get_viewport().size_changed.connect(_layout)
	_layout()
	Mc.clock.tick.connect(_on_tick)


func bind(player) -> void:
	_player = player
	if player == null:
		return
	player.stats_changed.connect(_check)
	player.inventory.changed.connect(_check)
	_check()


func _layout() -> void:
	var c := get_viewport().get_visible_rect().size
	var r := _Layout.touch_item_name_rect(c) if touch_layout else _Layout.item_name_rect(c)
	_label.position = r.position
	_label.size = r.size


# 选中格 id 变 → 换文本 + 重置 hold / fade；不变不重置（原版：重复切回不清计时）
func _check(_p: Variant = null) -> void:
	if _player == null:
		return
	var st: McStack = _player.inventory.get_slot(_player.selected_slot)
	var id: StringName = &"" if st.is_empty() else st.item_id
	if id == _last_id:
		return
	_last_id = id
	if id == &"":
		_label.text = ""
		return
	_label.text = _HudText.item_name(id)
	modulate.a = 1.0  # t3:allow 1.0 = 淡出初值（global_allow）
	_hold = int(_Rule.value(&"item_name_hold_ticks"))
	_fade = int(_Rule.value(&"item_name_fade_ticks"))


# 计时（仅订 Mc.clock.tick）：hold 到期 → fade 内 alpha 线性到 0
func _on_tick(_n: int) -> void:
	if _hold > 0:
		_hold -= 1
		return
	if _fade > 0:
		_fade -= 1
		var total := int(_Rule.value(&"item_name_fade_ticks"))
		modulate.a = float(_fade) / float(total) if total > 0 else 0
