extends "res://mc_engine/internal/hud/hud_resident.gd"

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

@export var tex_background: Texture2D = null
@export var tex_progress: Texture2D = null

var _bg: Control = null
var _fg: Control = null
var _ratio: float = 1.0
var _speed_item: StringName = &""
var _speed_v: Variant = null
var _cd_table = null
var _cd_tmin: float = 1.0
var _cd_bias: float = float(0)
var _cd_span: float = float(0)

func _build() -> void:
	_bg = _layer(tex_background, Color(0, 0, 0, 0.5))
	_fg = _layer(tex_progress, Color(1, 1, 1))
	add_child(_bg)
	add_child(_fg)
	Mc.clock.tick.connect(_on_tick)
	_apply(1.0)

func _refresh(_p: Variant = null) -> void:
	_on_tick(0)

func _layout() -> void:
	var c := _canvas()
	var r := _Layout.attack_rect(c)
	_bg.position = r.position
	_bg.size = r.size
	_fg.position = r.position
	_fg.size = Vector2(r.size.x * _ratio, r.size.y)

func _period() -> float:
	var inv: McInventory = _player._inventory
	var stack: McStack = inv._slots[_player._selected_slot]
	var item: StringName = stack.item_id
	if item != _speed_item:
		_speed_item = item
		_speed_v = null
		if not stack.is_empty() and Mc.items.has(item):
			var idef: McItemDef = Mc.items.get_def(item)
			if idef != null and idef.tool is Dictionary:
				_speed_v = (idef.tool as Dictionary).get("attack_speed", null)
	var speed := float(_speed_v) if _speed_v != null else float(_Rule.value(&"hand_attack_speed"))
	return float(20) / speed if speed > float(0) else float(0)

func _apply(ratio: float) -> void:
	var show := ratio < 1.0 and _player != null
	if ratio == _ratio and visible == show:
		return
	_ratio = ratio
	var r := _bg.size
	_fg.position = _bg.position
	_fg.size = Vector2(r.x * ratio, r.y)
	visible = show

func _on_tick(_n: int) -> void:
	if _player == null:
		return
	var period := _period()
	if period <= float(0):
		_apply(1.0)
		return
	var cd: Variant = _Rule.value(&"attack_cooldown")
	if not is_same(cd, _cd_table):
		_cd_table = cd
		var table: Dictionary = cd if cd is Dictionary else {}
		_cd_tmin = float(table.get("min", 1.0))
		_cd_bias = float(table.get("bias", float(0)))
		_cd_span = float(table.get("span", float(0)))
	var t := int(Mc.clock.tick_count) - int(_player._last_attack_tick)
	var u := clampf((float(t) + _cd_bias) / period, float(0), 1.0)
	_apply(clampf(_cd_tmin + u * u * _cd_span, _cd_tmin, 1.0))
