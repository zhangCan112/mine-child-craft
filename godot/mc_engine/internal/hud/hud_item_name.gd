extends "res://mc_engine/internal/hud/hud_resident.gd"

const _HudText := preload("res://mc_engine/internal/hud_text.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

var _last_id: StringName = &""
var _hold: int = 0
var _fade: int = 0

@onready var _label: Label = $Name

func _build() -> void:
	Mc.clock.tick.connect(_on_tick)

func _wire(player) -> void:
	player.stats_changed.connect(_check)
	player.inventory.changed.connect(_check)

func _layout() -> void:
	var c := _canvas()
	var r := _Layout.touch_item_name_rect(c) if touch_layout else _Layout.item_name_rect(c)
	_label.position = r.position
	_label.size = r.size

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
	modulate.a = 1.0
	_hold = int(_Rule.value(&"item_name_hold_ticks"))
	_fade = int(_Rule.value(&"item_name_fade_ticks"))

func _on_tick(_n: int) -> void:
	if _hold > 0:
		_hold -= 1
		return
	if _fade > 0:
		_fade -= 1
		var total := int(_Rule.value(&"item_name_fade_ticks"))
		modulate.a = float(_fade) / float(total) if total > 0 else 0
