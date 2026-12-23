extends "res://mc_engine/internal/hud/hud_resident.gd"

@export var tex_container: Texture2D = null
@export var tex_full: Texture2D = null
@export var tex_half: Texture2D = null

var _cells: Array[TextureRect] = []
var _pips: Array[ColorRect] = []

func _build() -> void:
	for i in range(10):
		var cell := TextureRect.new()
		add_child(cell)
		_cells.append(cell)
	for i in range(10):
		var pip := ColorRect.new()
		pip.color = Color(1.0, 0.82, 0.2)
		pip.visible = false
		add_child(pip)
		_pips.append(pip)

func _wire(player) -> void:
	player.stats_changed.connect(_refresh)

func _layout() -> void:
	var c := _canvas()
	for i in range(_cells.size()):
		var r := _Layout.touch_heart_rect(c, i) if touch_layout else _Layout.heart_rect(c, i)
		_cells[i].position = r.position
		_cells[i].size = r.size
		var p := _Layout.touch_absorption_pip_rect(c, i) if touch_layout else _Layout.absorption_pip_rect(c, i)
		_pips[i].position = p.position
		_pips[i].size = p.size

func _refresh(_p: Variant = null) -> void:
	if _player == null:
		return
	var v: float = _player.health
	var halves := floori(float(_player.get("_absorption")))
	for i in range(_cells.size()):
		var t := tex_container
		if v >= float(2 * (i + 1)):
			t = tex_full
		elif v == float(2 * i + 1):
			t = tex_half
		_cells[i].texture = t
	_layout()
	for i in range(_pips.size()):
		_pips[i].visible = halves >= 2 * (i + 1) or halves == 2 * i + 1
		if halves == 2 * i + 1:
			_pips[i].size.x = floori(_pips[i].size.x / 2)
