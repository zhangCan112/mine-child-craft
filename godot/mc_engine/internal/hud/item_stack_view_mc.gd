extends "res://addons/wyvernbox/view_extra/item_stack_view.gd"

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _Durability := preload("res://mc_engine/internal/hud/hud_durability.gd")

var _dur_track: ColorRect = null
var _dur_fill: ColorRect = null

func _ensure_bar() -> void:
	if _dur_fill != null:
		return
	_dur_track = ColorRect.new()
	_dur_track.name = "DurabilityTrack"
	_dur_track.color = Color(0, 0, 0, 1)
	_dur_track.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_dur_track.visible = false
	add_child(_dur_track)
	_dur_fill = ColorRect.new()
	_dur_fill.name = "DurabilityFill"
	_dur_fill.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_dur_fill.visible = false
	add_child(_dur_fill)
	var count := get_node_or_null("%Count")
	if count != null:
		move_child(_dur_track, count.get_index())
		move_child(_dur_fill, count.get_index())

func _bar_rect() -> Rect2:
	var icon := float(_Layout._ICON)
	var inset := float(_Layout._DUR_INSET)
	var offset := float(_Layout.ICON_OFFSET)
	return Rect2(offset + float(_Layout._ICON_IN_SLOT), offset + icon - inset,
		icon - inset, float(_Layout._BAR_H))

func update_stack(new_stack: ItemStack, unit_size: Vector2, show_background = true):
	super(new_stack, unit_size, show_background)
	_ensure_bar()
	_dur_track.visible = false
	_dur_fill.visible = false
	if new_stack == null or new_stack.count <= 0:
		return
	var tex := get_node("%Texture") as Sprite2D
	if tex == null:
		return
	var s := unit_size.x / float(_Layout.SLOT_PITCH)
	tex.scale = tex.scale * s
	var raw: Variant = new_stack.extra_properties.get("mc_data", null)
	var data: Dictionary = {}
	if raw is Dictionary:
		data = raw
	var item_id := StringName(String(new_stack.item_type.name))
	if not _Durability.damaged_data(item_id, data):
		return
	_Durability.style_bar(_dur_track, _dur_fill, _bar_rect(),
		_Durability.ratio_data(item_id, data), true, s)
