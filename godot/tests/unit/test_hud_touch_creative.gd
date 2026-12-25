extends GutTest

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _Settings := preload("res://mc_engine/internal/settings.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

var _player: McPlayer = null

func before_all() -> void:
	_Settings.set_key("skin", "")
	_Settings.set_key("touch_classic_tap", false)
	for a: StringName in [&"inventory", &"pause", &"attack", &"use", &"drop", &"sprint"]:
		if not Mc.input._actions.has(a):
			var empty: Array[InputEvent] = []
			Mc.input.register_action(a, empty)
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	Mc.clock.set_time_of_day(_WorldReset.NOON)
	assert_true(await Mc.game.start_world({"seed": 1, "view_radius": 2}), "start_world")
	await get_tree().process_frame
	_player = Mc.game.player
	assert_not_null(_player, "玩家就绪")
	Mc.hud.set_skin(&"bedrock_touch")

func after_all() -> void:
	await Mc.game.end_world(false)
	Mc.packs.unload(&"vanilla")
	Mc.hud.set_skin(&"mc_bare")
	Mc.input.set("_is_touch", false)
	_Settings.set_key("skin", "")
	_Settings.set_key("touch_classic_tap", false)
	_Settings.save()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	_WorldReset.reset_all(self)

func after_each() -> void:
	var gi: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if gi != null:
		gi.update_stack(null)
	Mc.hud._close_all()
	Mc.game.resume()
	Mc.input._clear_touch()
	Mc.hud._root._layout()
	if _player != null and is_instance_valid(_player):
		Mc.events.emit(&"mc:set_gamemode", [_player, &"survival"])

func _set_canvas(sz: Vector2i) -> void:
	Mc.hud._viewport.size = sz
	Mc.hud._root._container.size = Vector2(sz)

func _rect(ctrl: Control) -> Rect2:
	return Rect2(ctrl.global_position, ctrl.size)

func _clear_player() -> void:
	for i in range(_player.inventory.size):
		_player.inventory.set_slot(i, McStack.new())
	_player.selected_slot = 0
	var gi: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if gi != null:
		gi.update_stack(null)

func _open_creative() -> Control:
	var screen: Control = Mc.hud._open_screen(&"creative", _player)
	assert_not_null(screen, "开创造目录屏")
	await get_tree().process_frame
	await get_tree().process_frame
	return screen

func _visible_cells(grid: GridContainer) -> Array[Button]:
	var out: Array[Button] = []
	for child in grid.get_children():
		var btn := child as Button
		if btn != null and btn.visible:
			out.append(btn)
	return out

func _assert_touch_creative_layout(screen: Control, canvas: Vector2) -> void:
	var controls: Array[Control] = []
	for n: String in ["Title", "Filter", "Grid", "Main", "Hotbar", "Prev", "Next", "CloseBtn", "QuickBtn"]:
		var ctl := screen.get_node_or_null(n) as Control
		assert_not_null(ctl, "创造屏含节点 %s" % n)
		if ctl == null:
			continue
		controls.append(ctl)
		assert_true(ctl.visible, "%s 可见" % n)
		assert_true(_Layout.in_safe(_rect(ctl), canvas),
			"%s 在安全区内（%s）" % [n, str(_rect(ctl))])
	var min_px := _Layout.touch_button_size()
	for ctl in controls:
		if ctl is BaseButton or ctl is LineEdit:
			assert_true(minf(ctl.size.x, ctl.size.y) >= min_px,
				"%s 最小边 ≥ %.0f（%s）" % [ctl.name, min_px, str(ctl.size)])
	for i in range(controls.size()):
		for j in range(i + 1, controls.size()):
			var ri := _rect(controls[i]).grow(-0.5)
			var rj := _rect(controls[j]).grow(-0.5)
			assert_false(ri.intersects(rj), "%s 与 %s 不重叠（%s / %s）" % [
				controls[i].name, controls[j].name, str(ri), str(rj)])
	var grid := screen.get_node("Grid") as GridContainer
	var grid_rect := _rect(grid)
	var cells := _visible_cells(grid)
	assert_eq(cells.size(), 5, "触屏一页 5 格")
	for cell in cells:
		assert_true(grid_rect.encloses(_rect(cell)),
			"格子落在 Grid 内（%s）" % str(_rect(cell)))
		assert_true(minf(cell.size.x, cell.size.y) >= min_px,
			"格子最小边 ≥ %.0f（%s）" % [min_px, str(cell.size)])

func test_01_touch_creative_shows_search_page_title_main_hotbar() -> void:
	_clear_player()
	Mc.events.emit(&"mc:set_gamemode", [_player, &"creative"])
	for sz: Vector2i in [Vector2i(320, 240), Vector2i(426, 240)]:
		_set_canvas(sz)
		await get_tree().process_frame
		var screen := await _open_creative()
		assert_true(screen.scene_file_path.contains("bedrock_touch/creative"),
			"创造屏走触屏皮肤（%s）" % screen.scene_file_path)
		var title := screen.get_node("Title") as Label
		var filter := screen.get_node("Filter") as LineEdit
		var main := screen.get_node("Main") as Control
		var hotbar := screen.get_node("Hotbar") as Control
		assert_true(title.visible, "标题页码行可见")
		assert_true(title.text.contains("1/"), "首页页码显示 1/N（%s）" % title.text)
		assert_true(filter.visible, "搜索框可见")
		assert_true(main.visible and main is InventoryView, "Main 行可见")
		assert_true(hotbar.visible and hotbar is InventoryView, "Hotbar 行可见")
		assert_true((screen.get_node("Prev") as Button).visible, "上一页按钮可见")
		assert_true((screen.get_node("Next") as Button).visible, "下一页按钮可见")
		_assert_touch_creative_layout(screen, Vector2(sz))
		Mc.hud.close(screen)
		await get_tree().process_frame
	Mc.hud._root._layout()
	await get_tree().process_frame

func test_02_touch_creative_search_filters_catalog() -> void:
	_clear_player()
	Mc.events.emit(&"mc:set_gamemode", [_player, &"creative"])
	var screen := await _open_creative()
	var filter := screen.get_node("Filter") as LineEdit
	var grid := screen.get_node("Grid") as GridContainer
	var title := screen.get_node("Title") as Label
	assert_eq(_visible_cells(grid).size(), 5, "未过滤时首页 5 格")
	filter.text = "苹果"
	filter.text_changed.emit(filter.text)
	await get_tree().process_frame
	var cells := _visible_cells(grid)
	assert_eq(cells.size(), 2, "搜索「苹果」只剩 2 件匹配物品")
	for cell in cells:
		assert_true(cell.tooltip_text.contains("苹果"),
			"匹配格物品名含「苹果」（%s）" % cell.tooltip_text)
	assert_true(title.text.contains("1/1"), "过滤后页码 1/1（%s）" % title.text)
	var before := _player.inventory.count_of(&"minecraft:apple")
	cells[0].pressed.emit()
	assert_eq(_player.inventory.count_of(&"minecraft:apple"),
		before + Mc.items.get_def(&"minecraft:apple").max_stack, "点匹配格得一组苹果")
	filter.text = ""
	filter.text_changed.emit("")
	await get_tree().process_frame
	assert_eq(_visible_cells(grid).size(), 5, "清空搜索恢复 5 格")
	assert_true(title.text.contains("1/"), "清空后页码回首页")
	Mc.hud.close(screen)

func test_03_touch_creative_page_buttons_turn_pages() -> void:
	_clear_player()
	Mc.events.emit(&"mc:set_gamemode", [_player, &"creative"])
	var screen := await _open_creative()
	var prev := screen.get_node("Prev") as Button
	var next := screen.get_node("Next") as Button
	var title := screen.get_node("Title") as Label
	var grid := screen.get_node("Grid") as GridContainer
	assert_true(prev.visible and next.visible, "翻页按钮可见")
	assert_true(prev.disabled, "首页 Prev 禁用")
	assert_false(next.disabled, "首页 Next 可用")
	var first_page: Array = []
	for cell in _visible_cells(grid):
		first_page.append(cell.tooltip_text)
	assert_eq(first_page.size(), 5, "首页 5 格")
	next.pressed.emit()
	await get_tree().process_frame
	assert_true(title.text.contains("2/"), "Next 翻到第 2 页（%s）" % title.text)
	assert_false(prev.disabled, "第 2 页 Prev 可用")
	var second_page: Array = []
	for cell in _visible_cells(grid):
		second_page.append(cell.tooltip_text)
	assert_eq(second_page.size(), 5, "第 2 页 5 格")
	assert_true(second_page != first_page, "第 2 页物品与第 1 页不同")
	for t: Variant in second_page:
		assert_true(String(t) != "", "第 2 页格子有物品名")
	prev.pressed.emit()
	await get_tree().process_frame
	assert_true(title.text.contains("1/"), "Prev 翻回第 1 页（%s）" % title.text)
	assert_true(prev.disabled, "回首页 Prev 禁用")
	Mc.hud.close(screen)

func test_04_touch_creative_hotbar_row_shows_and_switches_hotbar() -> void:
	_clear_player()
	_player.selected_slot = 0
	_player.inventory.set_slot(2, Mc.items.stack(&"minecraft:apple", 5))
	_player.inventory.set_slot(9, Mc.items.stack(&"minecraft:stick", 3))
	Mc.events.emit(&"mc:set_gamemode", [_player, &"creative"])
	var screen := await _open_creative()
	var main := screen.get_node("Main") as InventoryView
	var hotbar := screen.get_node("Hotbar") as InventoryView
	assert_true(main.visible, "Main 行可见")
	assert_true(hotbar.visible, "Hotbar 行可见")
	var hb_view: ItemStackView = hotbar.get_item_view_at_position(2, 0)
	assert_not_null(hb_view, "Hotbar 行第 3 格显示快捷栏物品")
	if hb_view != null and hb_view.stack != null:
		assert_eq(String(hb_view.stack.item_type.name), "minecraft:apple", "Hotbar 第 3 格 = 苹果")
		assert_eq(hb_view.stack.count, 5, "Hotbar 第 3 格数量 5")
	var main_view: ItemStackView = main.get_item_view_at_position(0, 0)
	assert_not_null(main_view, "Main 行第 1 格显示主背包物品")
	if main_view != null and main_view.stack != null:
		assert_eq(String(main_view.stack.item_type.name), "minecraft:stick", "Main 第 1 格 = 木棍")
		assert_eq(main_view.stack.count, 3, "Main 第 1 格数量 3")
	var quick := screen.get_node_or_null("QuickBtn") as Button
	assert_not_null(quick, "触屏创造屏含快移钮")
	if quick == null or main_view == null:
		return
	quick.toggled.emit(true)
	assert_true(bool(screen.get("_quick_mode")), "点快移钮开快移模式")
	var ev := InputEventScreenTouch.new()
	ev.index = 0
	ev.pressed = true
	ev.position = main_view.global_position + Vector2(4, 4)
	screen._on_touch_gui(ev, main_view, main)
	await get_tree().process_frame
	assert_true(_player.inventory.get_slot(9).is_empty(), "快移点 Main 物品后主格 9 清空")
	assert_eq(String(_player.inventory.get_slot(0).item_id), "minecraft:stick", "木棍进快捷栏槽 0")
	assert_eq(_player.inventory.get_slot(0).count, 3, "整组 3 个进快捷栏")
	assert_eq(_player.inventory.count_of(&"minecraft:stick"), 3, "木棍总量不变")
	var hb_stick: ItemStackView = hotbar.get_item_view_at_position(0, 0)
	assert_not_null(hb_stick, "Hotbar 行显示快移进来的木棍")
	if hb_stick == null:
		return
	var ev2 := InputEventScreenTouch.new()
	ev2.index = 0
	ev2.pressed = true
	ev2.position = hb_stick.global_position + Vector2(4, 4)
	screen._on_touch_gui(ev2, hb_stick, hotbar)
	await get_tree().process_frame
	assert_eq(String(_player.inventory.get_slot(9).item_id), "minecraft:stick", "快移点 Hotbar 物品回主格 9")
	assert_true(_player.inventory.get_slot(0).is_empty(), "快捷栏槽 0 清空")
	Mc.hud.close(screen)
