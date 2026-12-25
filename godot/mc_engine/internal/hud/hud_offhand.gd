extends "res://mc_engine/internal/hud/hud_resident.gd"

const _OFFHAND := 20 * 2

@export var tex_frame: Texture2D = null

var _frame: Control = null
var _icon: TextureRect = null
var _count: Label = null

func _build() -> void:
	if tex_frame == null:
		var plain := ColorRect.new()
		plain.color = Color(0, 0, 0, 0.5)
		_frame = plain
	else:
		var tex := TextureRect.new()
		tex.texture = tex_frame
		if touch_layout:
			tex.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		_frame = tex
	_frame.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_frame)
	_icon = TextureRect.new()
	_icon.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	add_child(_icon)
	_count = (get_node("CountProto") as Label).duplicate()
	_count.visible = false
	add_child(_count)

func _layout() -> void:
	var c := _canvas()
	var fr := _Layout.touch_offhand_rect(c) if touch_layout else _Layout.offhand_rect(c)
	_frame.position = fr.position
	_frame.size = fr.size
	var ic := _Layout.touch_offhand_icon_rect(c) if touch_layout else _Layout.offhand_icon_rect(c)
	_icon.position = ic.position
	_icon.size = ic.size
	_count.position = ic.position
	_count.size = ic.size

func _refresh(_p: Variant = null) -> void:
	if _player == null:
		return
	var st: McStack = _player.inventory.get_slot(_OFFHAND)
	if st.is_empty() or not Mc.items.has(st.item_id):
		_icon.texture = null
		_count.visible = false
		return
	var def := Mc.items.get_def(st.item_id)
	_icon.texture = def.icon if def != null else null
	_count.text = str(st.count)
	_count.visible = st.count > 1
	_layout()
