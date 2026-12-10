extends Control

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")

@export var texture: Texture2D = null

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	get_viewport().size_changed.connect(_layout)
	_layout()

func _layout() -> void:
	var r := _Layout.crosshair_rect(get_viewport().get_visible_rect().size)
	position = r.position
	size = r.size
	queue_redraw()

func _draw() -> void:
	if texture != null:
		draw_texture_rect(texture, Rect2(Vector2.ZERO, size), false)
		return
	var w := size.x
	var h := size.y
	draw_rect(Rect2(w * 0.5 - 0.5, 0, 1.0, h), Color.WHITE)
	draw_rect(Rect2(0, h * 0.5 - 0.5, w, 1.0), Color.WHITE)

func bind(_player) -> void:
	pass
