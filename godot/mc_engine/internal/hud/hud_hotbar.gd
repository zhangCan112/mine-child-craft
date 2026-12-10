extends Control

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")

@export var tex_panel: Texture2D = null
@export var tex_selection: Texture2D = null

@export var touch_layout := false

var _player = null
var _panel: TextureRect = null
var _sel: TextureRect = null
var _icons: Array[TextureRect] = []
var _counts: Array[Label] = []
var _slots: Array[Control] = []
var _drag: Dictionary = {}

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_panel = TextureRect.new()
	_panel.texture = tex_panel
	if touch_layout:
		_panel.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_sel = TextureRect.new()
	_sel.texture = tex_selection
	if touch_layout:
		_sel.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	add_child(_panel)
	add_child(_sel)
	var proto: Label = get_node("CountProto")
	for i in range(9):
		var icon := TextureRect.new()
		if touch_layout:
			icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		add_child(icon)
		_icons.append(icon)
		var count: Label = proto.duplicate()
		add_child(count)
		_counts.append(count)
		var slot := Control.new()
		slot.mouse_filter = Control.MOUSE_FILTER_STOP
		slot.gui_input.connect(_on_slot_input.bind(i))
		add_child(slot)
		_slots.append(slot)
	get_viewport().size_changed.connect(_layout)
	_layout()

func bind(player) -> void:
	_player = player
	if player == null:
		return
	player.inventory.changed.connect(_refresh)
	player.stats_changed.connect(_refresh)
	_refresh()

func _exit_tree() -> void:
	var inp := _inp()
	if inp != null:
		inp._touch_rects.erase(&"hotbar")

func _inp() -> McInput:
	return Mc.input

func _on_slot_input(i: int, ev: InputEvent) -> void:
	if ev is InputEventScreenTouch and ev.pressed:
		accept_event()
		_drag = {"i": i, "start": ev.position, "pos": ev.position}
		if _inp() != null:
			_inp()._touch_tap(StringName("hotbar_%d" % (i + 1)))
	elif ev is InputEventScreenTouch and not ev.pressed and int(_drag.get("i", -1)) == i:
		_drag["pos"] = ev.position
		_try_drag_drop(i)
		_drag = {}
	elif ev is InputEventScreenDrag and int(_drag.get("i", -1)) == i:
		_drag["pos"] = ev.position
	elif ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT \
			and ev.device != InputEvent.DEVICE_ID_EMULATION:
		if _inp() != null:
			_inp()._touch_tap(StringName("hotbar_%d" % (i + 1)))

func _try_drag_drop(i: int) -> void:
	var inp := _inp()
	var start: Vector2 = _drag.get("start", Vector2.ZERO)
	var end_pos: Vector2 = _drag.get("pos", Vector2.ZERO)
	var hb := Rect2(_panel.position, _panel.size)
	if inp == null or start.distance_to(end_pos) <= _Layout.TOUCH_BUTTON \
			or hb.has_point(end_pos):
		return
	inp._touch_set(&"sprint", true)
	inp._touch_tap(&"drop")
	get_tree().create_timer(0.5).timeout.connect(_release_sprint)

func _release_sprint() -> void:
	if _inp() != null:
		_inp()._touch_set(&"sprint", false)

func _layout() -> void:
	var c := get_viewport().get_visible_rect().size
	var hb := _Layout.touch_hotbar_rect(c) if touch_layout else _Layout.hotbar_rect(c)
	_panel.position = hb.position
	_panel.size = hb.size
	var slot := 0
	if _player != null:
		slot = _player.selected_slot
	var sr := _Layout.touch_selection_rect(c, slot) if touch_layout else _Layout.selection_rect(c, slot)
	_sel.position = sr.position
	_sel.size = sr.size
	for i in range(_icons.size()):
		var ic := _Layout.touch_icon_rect(c, i) if touch_layout else _Layout.icon_rect(c, i)
		_icons[i].position = ic.position
		_icons[i].size = ic.size
		_counts[i].position = ic.position
		_counts[i].size = ic.size
		var sl := _Layout.touch_slot_rect(c, i) if touch_layout else _Layout.slot_rect(c, i)
		_slots[i].position = sl.position
		_slots[i].size = sl.size
	if touch_layout:
		_inp()._touch_rects[&"hotbar"] = hb

func _refresh(_p: Variant = null) -> void:
	if _player == null:
		return
	for i in range(_icons.size()):
		var st: McStack = _player.inventory.get_slot(i)
		var icon: TextureRect = _icons[i]
		var count: Label = _counts[i]
		if st.is_empty() or not Mc.items.has(st.item_id):
			icon.texture = null
			count.visible = false
			continue
		var def := Mc.items.get_def(st.item_id)
		icon.texture = def.icon if def != null else null
		count.text = str(st.count)
		count.visible = st.count > 1
	_layout()
