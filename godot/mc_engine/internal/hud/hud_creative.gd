extends "res://mc_engine/internal/hud/hud_screen.gd"

const _HudText := preload("res://mc_engine/internal/hud_text.gd")

const _TITLE := "创造模式物品目录"
const _CATALOG_TAG := &"mc:all_items"
const _DESKTOP_COLS := 9
const _DESKTOP_ROWS := 4
const _TOUCH_COLS := 5
const _TOUCH_ROWS := 1
const _DESKTOP_CELL := 18
const _TOUCH_CELL := 48
const _TOUCH_GAP := 4

var _ids: Array[StringName] = []
var _cells: Array[Button] = []
var _page: int = 0
var _filter: String = ""

func _init() -> void:
	screen_id = &"creative"

func bind(model) -> void:
	_model = model
	_player = model if model is McPlayer else (Mc.game.player if Mc.game != null else null)
	_container = null
	_quick_mode = false
	_clear_drag()
	if _player != null:
		bind_player_views($"Main", $"Hotbar", _player.inventory, _bridges)
	var fe := get_node_or_null("Filter") as LineEdit
	if fe != null and not fe.text_changed.is_connected(_on_filter_changed):
		fe.text_changed.connect(_on_filter_changed)
	for pair: Array in [[&"Prev", -1], [&"Next", 1]]:
		var btn := get_node_or_null(String(pair[0])) as Button
		if btn != null and not btn.pressed.is_connected(_on_page_pressed):
			btn.pressed.connect(_on_page_pressed.bind(int(pair[1])))
	_connect_grabbed()
	_connect_tooltips()
	_ensure_chrome()
	_layout_screen()
	_rebuild()

func page_size() -> int:
	return _TOUCH_COLS * _TOUCH_ROWS if _is_touch_screen() else _DESKTOP_COLS * _DESKTOP_ROWS

func page_count() -> int:
	return maxi(1, ceili(float(_ids.size()) / float(page_size())))

static var _sorted_ids: Array[StringName] = []
static var _sorted_n: int = -1

func catalog() -> Array[StringName]:
	var members: Array = Mc.items.in_tag(_CATALOG_TAG)
	if _sorted_n != members.size():
		var keys: Array[String] = []
		for id: StringName in members:
			if Mc.items.has(id):
				keys.append(String(id))
		keys.sort()
		_sorted_ids.clear()
		for k: String in keys:
			_sorted_ids.append(StringName(k))
		_sorted_n = members.size()
	var needle := _filter.to_lower()
	if needle == "":
		return _sorted_ids.duplicate() as Array[StringName]
	var out: Array[StringName] = []
	for id: StringName in _sorted_ids:
		if String(id).to_lower().contains(needle) or _HudText.item_name(id).to_lower().contains(needle):
			out.append(id)
	return out

func page_items() -> Array[StringName]:
	var out: Array[StringName] = []
	var start := _page * page_size()
	for i in range(page_size()):
		var idx := start + i
		if idx < _ids.size():
			out.append(_ids[idx])
	return out

func _rebuild() -> void:
	_ids = catalog()
	_page = clampi(_page, 0, page_count() - 1)
	var grid := get_node_or_null("Grid") as GridContainer
	if grid == null:
		return
	var touch := _is_touch_screen()
	var cell := _TOUCH_CELL if touch else _DESKTOP_CELL
	var gap := _TOUCH_GAP if touch else 0
	grid.columns = _TOUCH_COLS if touch else _DESKTOP_COLS
	grid.add_theme_constant_override("h_separation", gap)
	grid.add_theme_constant_override("v_separation", gap)
	var proto := get_node_or_null("CellProto") as Button
	var items := page_items()
	while _cells.size() < mini(items.size(), page_size()):
		var btn: Button = proto.duplicate() if proto != null else Button.new()
		btn.visible = true
		btn.custom_minimum_size = Vector2(cell, cell)
		btn.focus_mode = Control.FOCUS_NONE
		btn.pressed.connect(_on_pick_index.bind(_cells.size()))
		grid.add_child(btn)
		_cells.append(btn)
	var cell_sz := Vector2(cell, cell)
	for i in range(_cells.size()):
		_cells[i].custom_minimum_size = cell_sz
		_fill_cell(_cells[i], items[i] if i < items.size() else &"", i < items.size())
	var prev := get_node_or_null("Prev") as Button
	var next := get_node_or_null("Next") as Button
	if prev != null:
		prev.disabled = _page <= 0
	if next != null:
		next.disabled = _page >= page_count() - 1
	var title := get_node_or_null("Title") as Label
	if title != null:
		if touch:
			title.text = "%d/%d" % [_page + 1, page_count()]
		else:
			title.text = "%s %d/%d" % [_TITLE, _page + 1, page_count()]

func _fill_cell(btn: Button, id: StringName, has: bool) -> void:
	btn.visible = has
	btn.disabled = true
	btn.icon = null
	btn.tooltip_text = ""
	if not has:
		return
	var idef := Mc.items.get_def(id)
	if idef == null or idef.id != id:
		return
	btn.icon = idef.icon
	btn.expand_icon = true
	btn.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
	btn.tooltip_text = _HudText.item_name(id)
	btn.disabled = false

func _on_pick_index(index: int) -> void:
	var items := page_items()
	if index < items.size():
		give(items[index])

func turn_page(step: int) -> int:
	_page = clampi(_page + step, 0, page_count() - 1)
	_rebuild()
	return _page

func set_filter(text: String) -> int:
	_filter = text.strip_edges()
	_page = 0
	_rebuild()
	return _ids.size()

func give(id: StringName) -> int:
	if _player == null or not Mc.items.has(id):
		return -1
	var idef := Mc.items.get_def(id)
	var rem: int = _player.inventory.add(Mc.items.stack(id, idef.max_stack))
	if rem > 0:
		Mc.hud.toast("背包已满：%s" % _HudText.item_name(id))
	return rem

func _on_pick(id: StringName) -> void:
	give(id)

func _on_page_pressed(step: int) -> void:
	turn_page(step)

func _on_filter_changed(text: String) -> void:
	set_filter(text)
