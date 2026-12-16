extends GutTest

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _Settings := preload("res://mc_engine/internal/settings.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

const _ALL_STATIONS: Array[StringName] = [
	&"inventory", &"crafting", &"furnace", &"chest",
	&"enchanting", &"anvil", &"grindstone", &"brewing",
	&"hopper", &"dispenser", &"dropper",
]

func before_all() -> void:
	_Settings.set_key("skin", "")
	for a: StringName in [&"inventory", &"pause", &"attack", &"use"]:
		if not Mc.input._actions.has(a):
			var empty: Array[InputEvent] = []
			Mc.input.register_action(a, empty)
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	assert_true(await Mc.game.start_world({"seed": 1, "view_radius": 2}), "start_world")
	await get_tree().process_frame
	Mc.hud.set_skin(&"bedrock_touch")

func after_all() -> void:
	await Mc.game.end_world(false)
	Mc.packs.unload(&"vanilla")
	Mc.hud.set_skin(&"mc_bare")
	_Settings.set_key("skin", "")
	_Settings.save()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	_WorldReset.reset_all(self)

func after_each() -> void:
	var gi := GrabbedItemStackView.get_instance()
	if gi != null:
		gi.update_stack(null)
	Mc.hud._close_all()
	Mc.game.resume()

func _canvas() -> Vector2:
	return Mc.hud._viewport.size

func _rect(ctrl: Control) -> Rect2:
	return Rect2(ctrl.global_position, ctrl.size)

func _model_for(id: StringName) -> Variant:
	match id:
		&"furnace":
			return McInventory.new(3)
		&"chest":
			return McInventory.new(27)
		&"brewing":
			return McInventory.new(5)
		&"hopper":
			return McInventory.new(5)
		&"dispenser", &"dropper":
			return McInventory.new(9)
	return Mc.game.player

func test_01_dpad_buttons_inside_dpad_frame_and_distinct() -> void:
	Mc.hud.set_skin(&"bedrock_touch")
	await get_tree().process_frame
	var tc: Control = Mc.hud._residents.get(&"touch_controls")
	assert_not_null(tc, "touch_controls 在")
	var dpad_rect := _rect(tc.get_node("Dpad"))
	var centers: Array[Vector2] = []
	for dir: String in ["Up", "Down", "Left", "Right"]:
		var btn: Control = tc.get_node("Dpad/" + dir)
		var r := _rect(btn)
		assert_true(r.size.x >= 48.0 and r.size.y >= 48.0, "Dpad/%s ≥ 48×48" % dir)
		assert_true(dpad_rect.encloses(r),
			"Dpad/%s 位于 Dpad 框内（btn=%s vs dpad=%s）" % [dir, str(r), str(dpad_rect)])
		for prev: Vector2 in centers:
			assert_gt(r.get_center().distance_to(prev), 10.0, "Dpad/%s 与其余方向键不重合" % dir)
		centers.append(r.get_center())

func _assert_station_layout(scr: Control, id: StringName, c: Vector2, tag: String) -> void:
	var panel: Control = scr.get_node("Panel")
	assert_eq(_rect(panel), _Layout.BEDROCK_SAFE,
		"%s Panel 在 %s == BEDROCK_SAFE（实际 %s）" % [id, tag, str(_rect(panel))])
	assert_true(_Layout.in_safe(_rect(panel), c),
		"%s Panel 在 %s 落入安全区（%s）" % [id, tag, str(_rect(panel))])
	var close_btn: Button = scr.get_node_or_null("CloseBtn")
	assert_not_null(close_btn, "%s 在 %s 含 CloseBtn" % [id, tag])
	var items: Array[Control] = []
	for v: Node in scr.find_children("*", "InventoryView", true, false):
		var ctrl := v as Control
		if ctrl.visible:
			items.append(ctrl)
			assert_true(_Layout.in_safe(_rect(ctrl), c),
				"%s/%s 在 %s 落入安全区（%s）" % [id, ctrl.name, tag, str(_rect(ctrl))])
	for b_n: Node in scr.find_children("*", "Button", true, false):
		var btn := b_n as Control
		if btn.visible and not btn is OptionButton:
			items.append(btn)
			assert_true(btn.size.x >= 48.0 and btn.size.y >= 48.0,
				"%s/%s 在 %s 尺寸 ≥ 48×48（%s）" % [id, btn.name, tag, str(btn.size)])
			assert_true(_Layout.in_safe(_rect(btn), c),
				"%s/%s 在 %s 落入安全区（%s）" % [id, btn.name, tag, str(_rect(btn))])
	for i in range(items.size()):
		for j in range(i + 1, items.size()):
			var ri := _rect(items[i]).grow(-0.5)
			var rj := _rect(items[j]).grow(-0.5)
			assert_false(ri.intersects(rj),
				"%s 在 %s 中 %s(%s) 与 %s(%s) 零重叠" % [
					id, tag, items[i].name, str(ri), items[j].name, str(rj)])

func test_02_all_touch_screens_in_safe_no_overlap_with_close_btn() -> void:
	Mc.hud.set_skin(&"bedrock_touch")
	var c := _canvas()
	for id: StringName in _ALL_STATIONS:
		var scr: Control = Mc.hud._open_screen(id, _model_for(id))
		assert_not_null(scr, "触屏打开 %s" % id)
		await get_tree().process_frame
		assert_true(scr.scene_file_path.contains("bedrock_touch/"),
			"%s 使用 bedrock_touch 皮肤（%s）" % [id, scr.scene_file_path])
		_assert_station_layout(scr, id, c, str(c))
		var close_btn: Button = scr.get_node_or_null("CloseBtn")
		if close_btn != null:
			close_btn.pressed.emit()
		await get_tree().process_frame
		assert_eq(Mc.hud._stack.size(), 0, "%s 点击 CloseBtn 即可关闭" % id)

func test_03_pad_quick_mode_craft_all_and_backdrop_close() -> void:
	Mc.hud.set_skin(&"bedrock_touch")
	var p := Mc.game.player
	p.inventory.set_slot(9, Mc.items.stack(&"minecraft:stick", 6))
	var scr: Control = Mc.hud._open_screen(&"crafting", p)
	await get_tree().process_frame
	scr._craft.set_slot(0, Mc.items.stack(&"minecraft:oak_log", 3))
	await get_tree().process_frame
	var craft_all: Button = scr.get_node_or_null("CraftAllBtn")
	assert_not_null(craft_all, "触屏合成页含全合按钮")
	if craft_all != null:
		craft_all.pressed.emit()
	assert_eq(p.inventory.count_of(&"minecraft:oak_planks"), 12, "点全合按钮一次合成 12 块木板")
	var quick_btn: Button = scr.get_node_or_null("QuickBtn")
	assert_not_null(quick_btn, "触屏含快移开关")
	if quick_btn != null:
		quick_btn.toggled.emit(true)
	assert_true(bool(scr.get("_quick_mode")), "快移模式开")
	var main: InventoryView = scr.get_node("Main")
	var sv: ItemStackView = main.get_item_view_at_position(0, 0)
	assert_not_null(sv, "Main(0,0) stick 就位")
	var ev := InputEventScreenTouch.new()
	ev.index = 0
	ev.pressed = true
	ev.position = sv.global_position + Vector2(4, 4)
	scr._on_touch_gui(ev, sv, main)
	assert_true(p.inventory.get_slot(9).is_empty(), "快移点按直接把槽 9 移出主背包")
	assert_eq(p.inventory.count_of(&"minecraft:stick"), 6, "stick 进入快捷栏总量不变")
	var bd: ColorRect = scr.get_node_or_null("Backdrop")
	assert_not_null(bd, "含背景暗罩")
	var ev_out := InputEventScreenTouch.new()
	ev_out.pressed = true
	scr._on_backdrop_input(ev_out)
	await get_tree().process_frame
	assert_eq(Mc.hud._stack.size(), 0, "点面板外阴影自动关屏")

func test_04_two_skins_view_parity_all_stations() -> void:
	var counts := {}
	for skin: StringName in [&"java_desktop", &"bedrock_touch"]:
		Mc.hud.set_skin(skin)
		for id: StringName in _ALL_STATIONS:
			var packed: PackedScene = Mc.hud._resolve_scene(id)
			assert_not_null(packed, "%s/%s 可解析" % [skin, id])
			var node: Control = packed.instantiate()
			var n := 0
			for ch: Node in node.find_children("*", "InventoryView", true, false):
				if (ch as Control).visible:
					n += 1
			counts["%s/%s" % [skin, id]] = n
			node.free()
	Mc.hud.set_skin(&"bedrock_touch")
	for id: StringName in _ALL_STATIONS:
		assert_eq(counts["java_desktop/%s" % id], counts["bedrock_touch/%s" % id],
			"%s 双端皮肤可见 InventoryView 数量一致" % id)

func _set_canvas(sz: Vector2i) -> void:
	Mc.hud._viewport.size = sz
	Mc.hud._root._container.size = Vector2(sz)

func test_05_pad_aspect_ratios_compact_and_wide_in_safe() -> void:
	Mc.hud.set_skin(&"bedrock_touch")
	var canvases: Array[Vector2i] = [
		Vector2i(320, 240),
		Vector2i(341, 256),
		Vector2i(384, 240),
		Vector2i(426, 240),
		Vector2i(426, 266),
	]
	for sz: Vector2i in canvases:
		_set_canvas(sz)
		await get_tree().process_frame
		var c := Vector2(sz)
		for id: StringName in _ALL_STATIONS:
			var scr: Control = Mc.hud._open_screen(id, _model_for(id))
			assert_not_null(scr, "%s 屏在 %s 打开" % [id, str(sz)])
			await get_tree().process_frame
			_assert_station_layout(scr, id, c, str(sz))
			var close_btn: Button = scr.get_node_or_null("CloseBtn")
			if close_btn != null:
				close_btn.pressed.emit()
			await get_tree().process_frame
			assert_eq(Mc.hud._stack.size(), 0, "%s 在 %s 点 CloseBtn 关闭" % [id, str(sz)])
	Mc.hud._root._layout()
	await get_tree().process_frame

func test_06_all_touch_menus_buttons_min_48_in_safe() -> void:
	Mc.hud.set_skin(&"bedrock_touch")
	var canvases: Array[Vector2i] = [
		Vector2i(320, 240),
		Vector2i(341, 256),
		Vector2i(384, 240),
		Vector2i(426, 240),
	]
	for sz: Vector2i in canvases:
		_set_canvas(sz)
		await get_tree().process_frame
		var c := Vector2(sz)
		var pause_s: Control = Mc.hud._open_screen(&"pause", null)
		await get_tree().process_frame
		for bn: String in ["PanelPause/BtnBack", "PanelPause/BtnSettings", "PanelPause/BtnQuit"]:
			var b: Control = pause_s.get_node(bn)
			assert_true(b.size.y >= 48.0, "pause %s 在 %s 高 ≥ 48（%s）" % [bn, str(sz), str(b.size)])
			assert_true(_Layout.in_safe(_rect(b), c), "pause %s 在 %s 安全区内" % [bn, str(sz)])
		pause_s._on_open_settings()
		await get_tree().process_frame
		var done_b: Control = pause_s.get_node("PanelSettings/BtnDone")
		assert_true(done_b.size.y >= 48.0, "pause BtnDone 在 %s 高 ≥ 48（%s）" % [str(sz), str(done_b.size)])
		assert_true(_Layout.in_safe(_rect(done_b), c), "pause BtnDone 在 %s 安全区内" % str(sz))
		Mc.hud.close(pause_s)
		var death_s: Control = Mc.hud._open_screen(&"death", Mc.game.player)
		await get_tree().process_frame
		for bn: String in ["BtnRespawn", "BtnQuit"]:
			var b: Control = death_s.get_node(bn)
			assert_true(b.size.y >= 48.0, "death %s 在 %s 高 ≥ 48（%s）" % [bn, str(sz), str(b.size)])
			assert_true(_Layout.in_safe(_rect(b), c), "death %s 在 %s 安全区内" % [bn, str(sz)])
		Mc.hud.close(death_s)
		var title_s: Control = Mc.hud._open_screen(&"title", null)
		await get_tree().process_frame
		assert_true(title_s.scene_file_path.contains("bedrock_touch/title"), "title 使用触屏皮肤")
		for bn: String in ["PanelMain/BtnPlay", "PanelMain/BtnNew", "PanelMain/BtnDelete",
				"PanelMain/BtnExport", "PanelMain/BtnImport"]:
			var b: Control = title_s.get_node(bn)
			assert_true(b.size.y >= 48.0, "title %s 在 %s 高 ≥ 48（%s）" % [bn, str(sz), str(b.size)])
			assert_true(_Layout.in_safe(_rect(b), c), "title %s 在 %s 安全区内" % [bn, str(sz)])
		title_s._on_new_world()
		await get_tree().process_frame
		for bn: String in ["PanelNew/BtnCreate", "PanelNew/BtnCancel"]:
			var b: Control = title_s.get_node(bn)
			assert_true(b.size.y >= 48.0, "title %s 在 %s 高 ≥ 48（%s）" % [bn, str(sz), str(b.size)])
			assert_true(_Layout.in_safe(_rect(b), c), "title %s 在 %s 安全区内" % [bn, str(sz)])
		Mc.hud.close(title_s)
		var chat_s: Control = Mc.hud._open_screen(&"chat", Mc.game.player)
		await get_tree().process_frame
		assert_true(chat_s.scene_file_path.contains("bedrock_touch/chat"), "chat 使用触屏皮肤")
		for bn: String in ["BtnSend", "BtnClose"]:
			var b: Control = chat_s.get_node(bn)
			assert_true(b.size.y >= 48.0 and b.size.x >= 48.0,
				"chat %s 在 %s ≥ 48×48（%s）" % [bn, str(sz), str(b.size)])
			assert_true(_Layout.in_safe(_rect(b), c), "chat %s 在 %s 安全区内" % [bn, str(sz)])
		Mc.hud.close(chat_s)
	Mc.hud._root._layout()
	await get_tree().process_frame

func test_07_pause_settings_controls_in_safe_no_overlap() -> void:
	var cases: Array = [
		[&"bedrock_touch", Vector2i(320, 240), true],
		[&"bedrock_touch", Vector2i(341, 256), true],
		[&"bedrock_touch", Vector2i(384, 240), true],
		[&"bedrock_touch", Vector2i(426, 240), true],
		[&"java_desktop", Vector2i(341, 256), false],
		[&"java_desktop", Vector2i(426, 240), false],
	]
	for case: Array in cases:
		var skin: StringName = case[0]
		var sz: Vector2i = case[1]
		var in_safe: bool = case[2]
		Mc.hud.set_skin(skin)
		_set_canvas(sz)
		await get_tree().process_frame
		var c := Vector2(sz)
		var tag := "%s@%s" % [skin, str(sz)]
		var pause_s: Control = Mc.hud._open_screen(&"pause", null)
		await get_tree().process_frame
		assert_true(pause_s.scene_file_path.contains("%s/pause" % skin), "设置页用 %s 皮肤（%s）" % [skin, tag])
		pause_s._on_open_settings()
		await get_tree().process_frame
		await get_tree().process_frame
		var names: Array[String] = []
		var rects: Array[Rect2] = []
		for node_v: Variant in pause_s.get_node("PanelSettings").get_children():
			var ctl := node_v as Control
			assert_true(ctl.visible, "设置页 %s 可见（%s）" % [ctl.name, tag])
			var r := _rect(ctl)
			assert_true(Rect2(Vector2.ZERO, c).encloses(r),
				"设置页 %s 在画布内（%s：%s）" % [ctl.name, tag, str(r)])
			if in_safe:
				assert_true(_Layout.in_safe(r, c), "设置页 %s 在安全区内（%s：%s）" % [ctl.name, tag, str(r)])
			names.append(String(ctl.name))
			rects.append(r)
		for i in range(rects.size()):
			for j in range(i + 1, rects.size()):
				assert_false(rects[i].intersects(rects[j]),
					"设置页控件不重叠（%s：%s %s 与 %s %s）" % [tag, names[i], rects[i], names[j], rects[j]])
		Mc.hud.close(pause_s)
	Mc.hud.set_skin(&"bedrock_touch")
	Mc.hud._root._layout()
	await get_tree().process_frame
