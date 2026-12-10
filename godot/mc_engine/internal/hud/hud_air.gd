extends Control

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

@export var tex_bubble: Texture2D = null

@export var touch_layout := false

var _player = null
var _bubbles: Array[TextureRect] = []

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	for i in range(10):
		var bubble := TextureRect.new()
		bubble.texture = tex_bubble
		add_child(bubble)
		_bubbles.append(bubble)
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
	for i in range(_bubbles.size()):
		var r := _Layout.touch_air_rect(c, i) if touch_layout else _Layout.air_rect(c, i)
		_bubbles[i].position = r.position
		_bubbles[i].size = r.size

func _refresh(_p: Variant = null) -> void:
	if _player == null:
		return
	var mx := int(_Rule.value(&"air_max_ticks"))
	var air := int(_player.air)
	visible = air < mx
	var n := 0
	if mx > 0 and air > 0:
		n = ceili(float(air) * float(10) / float(mx))
		if n > _bubbles.size():
			n = _bubbles.size()
	for i in range(_bubbles.size()):
		_bubbles[i].texture = tex_bubble
		_bubbles[i].visible = i < n
	_layout()
