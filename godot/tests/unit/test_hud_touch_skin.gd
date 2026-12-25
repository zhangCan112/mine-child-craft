extends GutTest

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _Settings := preload("res://mc_engine/internal/settings.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _RESIDENT_IDS: Array[StringName] = [
	&"crosshair", &"hotbar", &"xp", &"health", &"hunger", &"air", &"item_name", &"held_item",
]

var _player: McPlayer = null

func before_all() -> void:
	_Settings.set_key("skin", "")
	for a: StringName in [&"inventory", &"pause"]:
		var empty: Array[InputEvent] = []
		Mc.input.register_action(a, empty)
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	Mc.hud._close_all()
	await _start()

func after_all() -> void:
	await _end()
	Mc.packs.unload(&"vanilla")
	Mc.hud.set_skin(&"mc_bare")
	_Settings.set_key("skin", "")
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	_WorldReset.reset_all(self)

func after_each() -> void:
	Mc.hud.set_skin(&"java_desktop")

func _start() -> void:
	assert_true(await Mc.game.start_world({"seed": 1, "view_radius": 2}), "start_world")
	await get_tree().process_frame
	_player = Mc.game.player
	assert_not_null(_player, "玩家就绪")

func _end() -> void:
	if Mc.game.player == null or not is_instance_valid(Mc.game.player):
		return
	await Mc.game.end_world(false)
	_player = null

func _canvas() -> Vector2:
	return Mc.hud._viewport.size

func _rect(ctrl: Control) -> Rect2:
	return Rect2(ctrl.global_position, ctrl.size)

func _assert_button(ctrl: Control, label: String, c: Vector2) -> void:
	var r := _rect(ctrl)
	assert_true(r.size.x >= 48.0 and r.size.y >= 48.0, "%s ≥ 48×48（实际 %s）" % [label, str(r.size)])
	assert_true(_Layout.in_safe(r, c), "%s ⊆ 安全区（%s，画布 %s）" % [label, str(r), str(c)])

func test_bedrock_skin_residents() -> void:
	Mc.hud.set_skin(&"bedrock_touch")
	assert_eq(Mc.hud._current_skin, &"bedrock_touch", "当前皮肤 bedrock_touch")
	for id: StringName in _RESIDENT_IDS:
		var node: Control = Mc.hud._residents.get(id)
		assert_not_null(node, "%s 常驻已建" % id)
		if node != null:
			assert_true(node.scene_file_path.begins_with("res://packs/vanilla/hud/bedrock_touch/"),
				"%s 根 = bedrock_touch/（实际 %s）" % [id, node.scene_file_path])
	assert_true(Mc.hud._residents.has(&"touch_controls"), "touch_controls 常驻已挂")
	assert_true(Mc.input._touch_mode, "McInput 触控模式开")
	assert_false(Mc.hud._stack.has(Mc.hud._residents[&"touch_controls"]), "控件不在屏幕栈")
	assert_eq(Mc.hud._root.get_child(0).name, &"HeldItem", "held_item 仍在 hud_root 最底")
	await get_tree().process_frame
	var n_hb := 0
	for ch in Mc.hud._viewport.get_children():
		if String(ch.name).begins_with("Hotbar"):
			n_hb += 1
	assert_eq(n_hb, 1, "热重建后 Hotbar 只剩 1 份")

func test_touch_controls_geometry() -> void:
	Mc.hud.set_skin(&"bedrock_touch")
	var c := _canvas()
	var tc: Control = Mc.hud._residents.get(&"touch_controls")
	assert_not_null(tc, "touch_controls 在")
	if tc == null:
		return
	for which: String in ["Dpad/Up", "Dpad/Down", "Dpad/Left", "Dpad/Right", "Jump", "Sneak", "Inv", "Pause"]:
		_assert_button(tc.get_node(which), which, c)
	var dpad := _rect(tc.get_node("Dpad"))
	assert_eq(dpad.size, Vector2(96, 96), "D-pad 96×96")
	assert_true(_Layout.in_safe(dpad, c), "D-pad ⊆ 安全区")
	var names := ["Jump", "Sneak", "Inv", "Pause", "Dpad"]
	for i in range(names.size()):
		for j in range(i + 1, names.size()):
			assert_false(_rect(tc.get_node(names[i])).intersects(_rect(tc.get_node(names[j]))),
				"%s 与 %s 不重叠" % [names[i], names[j]])
	var hotbar: Control = Mc.hud._residents[&"hotbar"]
	var slots: Array = hotbar.get("_slots")
	assert_eq(slots.size(), 9, "9 槽热区")
	assert_eq(slots[0].size, Vector2(32, 32), "槽 32 px")
	var hb := _Layout.touch_hotbar_rect(c)
	assert_almost_eq((hotbar.get("_panel") as Control).position.y, hb.position.y, 0.01, "快捷栏底贴安全区")
	var crosshair: Control = Mc.hud._residents[&"crosshair"]
	assert_false(crosshair.visible, "Bedrock 默认无准星")
	var rects: Dictionary = Mc.input._touch_rects
	for k: StringName in [&"dpad", &"jump", &"sneak", &"inv", &"pause", &"hotbar"]:
		assert_true(rects.has(k), "热区 %s 已注册" % k)
	assert_eq(rects.get(&"jump"), _Layout.touch_button_rect(c, &"jump"), "jump 热区 = hud_layout 矩形")

func test_switch_back_desktop() -> void:
	Mc.hud.set_skin(&"bedrock_touch")
	Mc.hud.set_skin(&"java_desktop")
	assert_eq(Mc.hud._current_skin, &"java_desktop", "当前皮肤 java_desktop")
	assert_false(Mc.hud._residents.has(&"touch_controls"), "touch_controls 已卸")
	assert_false(Mc.input._touch_mode, "触控模式关")
	for id: StringName in [&"crosshair", &"hotbar", &"xp", &"health", &"hunger", &"air", &"item_name"]:
		var node: Control = Mc.hud._residents.get(id)
		assert_not_null(node, "%s 常驻已建" % id)
		if node != null:
			assert_true(node.scene_file_path.begins_with("res://packs/vanilla/hud/java_desktop/"),
				"%s 根 = java_desktop/（实际 %s）" % [id, node.scene_file_path])
	assert_true((Mc.hud._residents[&"crosshair"] as Control).visible, "crosshair 可见")
	await get_tree().process_frame
	assert_false(Mc.input._touch_rects.has(&"jump"), "卸载后 jump 热区已清")
	var hotbar: Control = Mc.hud._residents[&"hotbar"]
	assert_almost_eq((hotbar.get("_panel") as Control).position.y, _Layout.hotbar_rect(_canvas()).position.y, 0.01,
		"java 快捷栏回贴屏底")

func _to_window(p: Vector2) -> Vector2:
	var box := Mc.hud.find_children("*", "SubViewportContainer", true, false)[0] as Control
	return get_tree().root.get_final_transform() * (box.get_global_transform() * p)

func _touch_at(p: Vector2, pressed: bool) -> void:
	var e := InputEventScreenTouch.new()
	e.index = 0
	e.position = _to_window(p)
	e.pressed = pressed
	Input.parse_input_event(e)
	Input.flush_buffered_events()

func _drag_to(p: Vector2) -> void:
	var e := InputEventScreenDrag.new()
	e.index = 0
	e.position = _to_window(p)
	e.relative = Vector2(20, 0)
	Input.parse_input_event(e)
	Input.flush_buffered_events()

func test_touch_zones_survive_reskin() -> void:
	var emulated := Input.emulate_mouse_from_touch
	Input.emulate_mouse_from_touch = false
	Mc.hud.set_skin(&"java_desktop")
	await get_tree().process_frame
	var c := _canvas()
	var probes: Array = [
		["dpad", _Layout.touch_button_rect(c, &"dpad").get_center()],
		["jump", _Layout.touch_button_rect(c, &"jump").get_center()],
		["hotbar", _Layout.touch_slot_rect(c, 7).get_center()],
	]
	for step: int in 2:
		Mc.hud.set_skin(&"bedrock_touch")
		await get_tree().process_frame
		for probe: Array in probes:
			var p: Vector2 = probe[1]
			_touch_at(p, true)
			_drag_to(p + Vector2(20, 0))
			var moved := Mc.input.move_vector()
			var looked := Mc.input.look_delta()
			_touch_at(p + Vector2(20, 0), false)
			assert_true(moved == Vector2.ZERO and looked == Vector2.ZERO,
				"第 %d 次换皮后按住 %s 热区拖动不触发移动 / 视角（move=%s look=%s）" % [step + 1, probe[0], moved, looked])
	Input.emulate_mouse_from_touch = emulated

func test_switch_while_screen_open() -> void:
	var first: Control = Mc.hud._open_screen(&"inventory", _player)
	assert_not_null(first, "开屏")
	assert_true(first.scene_file_path.contains("java_desktop/inventory"), "前置：java 物品栏根")
	Mc.hud.set_skin(&"bedrock_touch")
	assert_eq(Mc.hud._stack.size(), 1, "切皮肤后栈不变")
	assert_eq(Mc.hud._stack.back(), first, "栈顶仍是原屏")
	assert_true(Mc.hud._blocked, "屏仍阻断输入")
	Mc.hud.close(first)
	assert_eq(Mc.hud._stack.size(), 0, "关屏")
	var second: Control = Mc.hud._open_screen(&"inventory", _player)
	assert_not_null(second, "再开")
	assert_true(second.scene_file_path.begins_with("res://packs/vanilla/hud/bedrock_touch/inventory.tscn"),
		"再开 = bedrock_touch/inventory（%s）" % second.scene_file_path)
	Mc.hud.close(second)
	assert_false(Mc.hud._blocked, "阻断解除")

func test_auto_select_by_is_touch() -> void:
	await _end()
	Mc.hud.set_skin(&"mc_bare")
	_Settings.set_key("skin", "")
	Mc.input.set("_is_touch", true)
	await _start()
	assert_eq(Mc.hud._current_skin, &"bedrock_touch", "is_touch 真 → 自动 bedrock_touch")
	assert_true(Mc.hud._residents.has(&"touch_controls"), "触控控件随自动选皮挂上")
	await _end()
	Mc.hud.set_skin(&"mc_bare")
	Mc.input.set("_is_touch", false)
	await _start()
	assert_eq(Mc.hud._current_skin, &"java_desktop", "is_touch 假 → 自动 java_desktop")
	assert_false(Mc.hud._residents.has(&"touch_controls"), "桌面无触控控件")
	_Settings.set_key("skin", "bedrock_touch")
	assert_eq(String(_Settings.skin()), "bedrock_touch", "设置皮肤键可写")
	_Settings.set_key("skin", "")

func test_no_reflection_and_scene_rules() -> void:
	var src := FileAccess.get_file_as_string("res://packs/vanilla/vanilla_pack.gd")
	assert_false(src.contains("get(\"_"), "vanilla_pack.gd 零 get(\"_")
	assert_true(src.contains("bedrock_touch/skin.tres"), "bedrock_touch 皮肤已登记")
	for f: String in ["hotbar", "health", "hunger", "air", "xp", "item_name", "crosshair", "held_item", "touch_controls"]:
		var txt := FileAccess.get_file_as_string("res://packs/vanilla/hud/bedrock_touch/%s.tscn" % f)
		assert_false(txt.contains("type=\"Script\""), "%s.tscn 无脚本" % f)
		assert_false(txt.contains("addons/"), "%s.tscn 不引 addons" % f)
		assert_true(txt.contains("mc_engine/public/hud/"), "%s.tscn 继承引擎基场景" % f)
	var rules: Dictionary = (load("res://packs/vanilla/rules/rules.json") as JSON).data
	assert_eq(int(rules.get("tap_ticks", -1)), 6, "tap_ticks 6")
	assert_eq(int(rules.get("hold_ticks", -1)), 8, "hold_ticks 8")
	assert_eq(int(rules.get("tap_dist", -1)), 10, "tap_dist 10")
	assert_eq(int(rules.get("double_tap_ticks", -1)), 10, "double_tap_ticks 10")
	assert_almost_eq(float(rules.get("touch_look_sens", -1.0)), 1.0, 0.001, "touch_look_sens 1.0")
	assert_false(bool(rules.get("touch_classic_tap", true)), "touch_classic_tap false")
