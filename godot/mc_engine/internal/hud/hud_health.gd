extends Control

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")

@export var tex_container: Texture2D = null
@export var tex_full: Texture2D = null
@export var tex_half: Texture2D = null

@export var touch_layout := false

var _player = null
var _cells: Array[TextureRect] = []

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	for i in range(10):
		var cell := TextureRect.new()
		add_child(cell)
		_cells.append(cell)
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
	for i in range(_cells.size()):
		var r := _Layout.touch_heart_rect(c, i) if touch_layout else _Layout.heart_rect(c, i)
		_cells[i].position = r.position
		_cells[i].size = r.size

func _refresh(_p: Variant = null) -> void:
	if _player == null:
		return
	var v: float = _player.health
	for i in range(_cells.size()):
		var t := tex_container
		if v >= float(2 * (i + 1)):
			t = tex_full
		elif v == float(2 * i + 1):
			t = tex_half
		_cells[i].texture = t
	_layout()
