extends "res://mc_engine/internal/hud/hud_resident.gd"

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _XpUtil := preload("res://mc_engine/internal/xp_util.gd")

@export var tex_background: Texture2D = null
@export var tex_progress: Texture2D = null

var _ratio: float = float(0)

@onready var _bg: TextureRect = $Bg
@onready var _fg: TextureRect = $Fg
@onready var _level: Label = $Level

func _build() -> void:
	_bg.texture = tex_background
	_fg.texture = tex_progress

func _wire(player) -> void:
	player.stats_changed.connect(_refresh)

func _layout() -> void:
	var c := _canvas()
	var xp := _Layout.touch_xp_rect(c) if touch_layout else _Layout.xp_rect(c)
	_bg.position = xp.position
	_bg.size = xp.size
	_fg.position = xp.position
	_fg.size = Vector2(xp.size.x * _ratio, xp.size.y)
	var lb := _Layout.touch_xp_label_pos(c) if touch_layout else _Layout.xp_label_pos(c)
	_level.position = lb.position
	_level.size = lb.size

func _refresh(_p: Variant = null) -> void:
	var ratio: float = 0
	if _player != null:
		var curve_v: Variant = _Rule.value(&"xp_level_curve")
		var curve: Array = curve_v if curve_v is Array else []
		if not curve.is_empty():
			var need := float(_XpUtil.curve_cost(curve, _player.xp_level))
			if need > 0:
				ratio = clampf(float(_player.xp_points) / need, 0, 1.0)
		_level.text = str(_player.xp_level)
	_ratio = ratio
	_fg.size = Vector2(_bg.size.x * _ratio, _bg.size.y)
