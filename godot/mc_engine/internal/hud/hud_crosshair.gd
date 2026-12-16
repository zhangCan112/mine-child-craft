extends "res://mc_engine/internal/hud/hud_resident.gd"

@export var texture: Texture2D = null

func _wire(_pl) -> void:
	pass

func _layout() -> void:
	var r := _Layout.crosshair_rect(_canvas())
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
