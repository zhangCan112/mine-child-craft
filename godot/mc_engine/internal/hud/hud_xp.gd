extends Control

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

@export var tex_background: Texture2D = null
@export var tex_progress: Texture2D = null

@export var touch_layout := false

var _player = null

@onready var _bg: TextureRect = $Bg
@onready var _fg: TextureRect = $Fg
@onready var _level: Label = $Level

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_bg.texture = tex_background
	_fg.texture = tex_progress
	get_viewport().size_changed.connect(_layout)
	_layout()

func bind(player) -> void:
	_player = player
	if player == null:
		return
	player.stats_changed.connect(_refresh)
	_refresh()

func _layout() -> void:
	var c := get_viewport().get_visible_rect().size
	var xp := _Layout.touch_xp_rect(c) if touch_layout else _Layout.xp_rect(c)
	_bg.position = xp.position
	_bg.size = xp.size
	_fg.position = xp.position
	var lb := _Layout.touch_xp_label_pos(c) if touch_layout else _Layout.xp_label_pos(c)
	_level.position = lb.position
	_level.size = lb.size

func _refresh(_p: Variant = null) -> void:
	var ratio: float = 0
	if _player != null:
		var curve_v: Variant = _Rule.value(&"xp_level_curve")
		var curve: Array = curve_v if curve_v is Array else []
		if _player.xp_level < curve.size():
			var need := float(curve[_player.xp_level])
			if need > 0:
				ratio = float(_player.xp_points) / need
		_level.text = str(_player.xp_level)
	_fg.size = Vector2(_bg.size.x * ratio, _bg.size.y)
