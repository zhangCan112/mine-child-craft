extends "res://addons/wyvernbox/view_extra/item_stack_view.gd"

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")

func update_stack(new_stack: ItemStack, unit_size: Vector2, show_background = true):
	super(new_stack, unit_size, show_background)
	if new_stack == null or new_stack.count <= 0:
		return
	var tex := get_node("%Texture") as Sprite2D
	if tex == null:
		return
	tex.scale = tex.scale * (unit_size.x / float(_Layout.SLOT_PITCH))
