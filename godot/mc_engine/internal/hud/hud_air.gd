extends "res://mc_engine/internal/hud/hud_resident.gd"

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

@export var tex_bubble: Texture2D = null

var _bubbles: Array[TextureRect] = []

func _build() -> void:
	for i in range(10):
		var bubble := TextureRect.new()
		bubble.texture = tex_bubble
		add_child(bubble)
		_bubbles.append(bubble)

func _wire(player) -> void:
	player.stats_changed.connect(_refresh)

func _layout() -> void:
	var c := _canvas()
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
