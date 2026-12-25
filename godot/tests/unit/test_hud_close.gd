extends GutTest

const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Cache := preload("res://mc_engine/internal/hud/item_type_cache.gd")
const _StackViewScene := "res://mc_engine/public/hud/item_stack_view_mc.tscn"
const VANILLA := "res://packs/vanilla"

const STICK := &"minecraft:stick"
const PLANKS := &"minecraft:oak_planks"

var _player: McPlayer = null
var _grab_host: Control = null
var _own_grab: bool = false

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	for a: StringName in [&"inventory", &"pause", &"use"]:
		if not Mc.input._actions.has(a):
			var empty: Array[InputEvent] = []
			Mc.input.register_action(a, empty)
	if GrabbedItemStackView.get_instance() == null:
		_own_grab = true
		_grab_host = Control.new()
		add_child_autofree(_grab_host)
		var grabbed: Node = load("res://addons/wyvernbox_prefabs/grabbed_item_stack_view.tscn").instantiate()
		_grab_host.add_child(grabbed)
		await get_tree().process_frame
	_player = McPlayer.new()
	add_child_autofree(_player)
	_player.global_position = Vector3(0.5, 70, 0.5)
	_player.rotation.y = PI
	Mc.game.player = _player
	Mc.hud.set_skin(&"java_desktop")
	var col := _Column.new(0, 0)
	col.state = _Column._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

func after_each() -> void:
	var gi: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if gi != null:
		gi.update_stack(null)
	Mc.hud._close_all()
	Mc.game.player = null
	if _own_grab and gi != null and gi.drop_surface_node != null \
			and is_instance_valid(gi.drop_surface_node):
		gi.drop_surface_node.free()
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")
	_Cache.shared().clear()
	for a: StringName in [&"inventory", &"pause", &"use", &"sneak", &"attack"]:
		if InputMap.has_action("mc_" + String(a)):
			Input.action_release("mc_" + String(a))

func _press(a: StringName) -> void:
	var ev := InputEventAction.new()
	ev.action = &"mc_" + String(a)
	ev.pressed = true
	Input.parse_input_event(ev)
	await get_tree().physics_frame
	await get_tree().process_frame

func _ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	while Mc.clock.tick_count < target:
		await get_tree().physics_frame
	await get_tree().physics_frame
	await get_tree().process_frame

func test_01_inventory_toggles_closed() -> void:
	await _press(&"inventory")
	await _ticks(1)
	assert_eq(Mc.hud._stack.size(), 1, "E 开屏 → 栈 1")
	await _press(&"inventory")
	await _ticks(1)
	assert_eq(Mc.hud._stack.size(), 0, "再按 E → 栈空")
	assert_false(Mc.input.get("_blocked"), "输入阻断解除")

func test_02_duplicate_open_keeps_single_layer() -> void:
	var a: Control = Mc.hud._open_screen(&"inventory", _player)
	await get_tree().process_frame
	var b: Control = Mc.hud._open_screen(&"inventory", _player)
	await get_tree().process_frame
	assert_eq(Mc.hud._stack.size(), 1, "同 id 二次打开 → 仍 1 层")
	assert_true(a != null and b == null, "二次返回 null")
	assert_false(a.is_queued_for_deletion(), "首屏未被误关")

func test_03_container_top_ignores_inventory_action() -> void:
	var inv := McInventory.new(9)
	Mc.hud._open_screen(&"inventory", _player)
	Mc.hud._open_screen(&"furnace", inv, Vector3i.ZERO)
	await get_tree().process_frame
	assert_eq(Mc.hud._stack.size(), 2, "预置两层")
	assert_eq(Mc.hud._stack.back().screen_id, &"furnace", "熔炉在顶")
	await _press(&"inventory")
	await _ticks(1)
	assert_eq(Mc.hud._stack.size(), 2, "熔炉顶按 E → 不动作")
	assert_eq(Mc.hud._stack.back().screen_id, &"furnace", "栈顶仍熔炉")
	await _press(&"pause")
	await _ticks(1)
	assert_eq(Mc.hud._stack.size(), 1, "Esc 只关顶层")
	assert_eq(Mc.hud._stack.back().screen_id, &"inventory", "剩 inventory")

func test_04_esc_then_inventory_fully_closes() -> void:
	var inv := McInventory.new(9)
	Mc.hud._open_screen(&"inventory", _player)
	Mc.hud._open_screen(&"furnace", inv, Vector3i.ZERO)
	await get_tree().process_frame
	assert_eq(Mc.hud._stack.size(), 2, "inventory 上压熔炉两层")
	await _press(&"pause")
	await _ticks(1)
	assert_eq(Mc.hud._stack.size(), 1, "Esc 只关顶层熔炉")
	assert_eq(Mc.hud._stack.back().screen_id, &"inventory", "剩 inventory")
	await _press(&"inventory")
	await _ticks(1)
	assert_eq(Mc.hud._stack.size(), 0, "再按 E 关 inventory → 栈空")
	assert_false(Mc.input.get("_blocked"), "阻断解除")

func test_05_count_label_mc_style() -> void:
	assert_true(ResourceLoader.exists(_StackViewScene), "引擎数量标签场景存在")
	var view: Control = (load(_StackViewScene) as PackedScene).instantiate()
	add_child_autofree(view)
	var count: Label = view.get_node("%Count")
	assert_eq(count.get("label_settings").font_size, 8, "数量字号 8")
	assert_eq(count.get("label_settings").shadow_offset, Vector2(1, 1), "1px 阴影")
	assert_eq(count.anchor_right, 1.0, "数量标签横向占满整格（过窄会向右溢出到相邻格）")
	assert_eq(count.offset_right, -1.0, "数量标签右边距 1")
	var screen: Control = Mc.hud._open_screen(&"inventory", _player)
	await get_tree().process_frame
	var main: InventoryView = screen.get_node("Main")
	_player.inventory.set_slot(0, Mc.items.stack(STICK, 12))
	_player.inventory.set_slot(9, Mc.items.stack(PLANKS, 64))
	await get_tree().process_frame
	var sv: ItemStackView = main.get_item_view_at_position(0, 0)
	assert_ne(sv, null, "主格物品视图就位")
	if sv != null:
		assert_true(String(sv.scene_file_path).ends_with("item_stack_view_mc.tscn"),
			"视图用引擎数量标签场景: " + sv.scene_file_path)
		var hb: ItemStackView = screen.get_node("Hotbar").get_item_view_at_position(0, 0)
		assert_ne(hb, null, "快捷栏物品视图就位")
		if hb != null:
			assert_eq(hb.get_node("%Count").get("label_settings").font_size, 8,
				"快捷栏数量字号 8")
	var proto_scene: PackedScene = load("res://mc_engine/public/hud/hotbar_base.tscn")
	var proto_view: Control = proto_scene.instantiate()
	add_child_autofree(proto_view)
	var proto: Label = proto_view.get_node("CountProto")
	assert_eq(proto.get("label_settings").font_size, 8, "常驻快捷栏字号 8")
	assert_eq(proto.horizontal_alignment, HORIZONTAL_ALIGNMENT_RIGHT, "常驻快捷栏右对齐")
	assert_eq(proto.vertical_alignment, VERTICAL_ALIGNMENT_BOTTOM, "常驻快捷栏底对齐")
	assert_eq(proto.get("label_settings").shadow_offset, Vector2(1, 1), "常驻快捷栏阴影")

func test_06_inventory_layout_matches_texture() -> void:
	var screen: Control = Mc.hud._open_screen(&"inventory", _player)
	await get_tree().process_frame
	var craft: Control = screen.get_node("Craft")
	assert_eq(craft.position, Vector2(96, 17), "2×2 合成格对位 (96,17)")
	assert_eq(craft.size, Vector2(36, 36), "2×2 合成格尺寸 36×36")
	var result: Control = screen.get_node("Result")
	assert_eq(result.position, Vector2(153, 27), "产物格对位 (153,27)")
	var title: Label = screen.get_node("Title")
	assert_true(title.size.y >= 12.0, "标题高度足够")
	var armor: Control = screen.get_node("Armor")
	assert_eq(armor.position, Vector2(8, 8), "护甲格对位贴图 (8,8)")
	assert_eq(armor.size, Vector2(18, 72), "护甲格 4 格竖排 18×72")
	var craft_screen: Control = Mc.hud._open_screen(&"crafting", _player)
	await get_tree().process_frame
	var craft3: Control = craft_screen.get_node("Craft")
	assert_eq(craft3.position, Vector2(29, 17), "3×3 合成格对位 (29,17)")
	assert_eq(craft3.size, Vector2(54, 54), "3×3 合成格尺寸 54×54")
	var result3: Control = craft_screen.get_node("Result")
	assert_eq(result3.position, Vector2(119, 29), "3×3 产物格对位 (119,29)")
	assert_eq(craft3.inventory.width, 3, "Craft 桥 3 列")
	var craft2: Control = screen.get_node("Craft")
	assert_eq(craft2.inventory.width, 2, "inventory 屏 Craft 桥 2 列")
	var furnace: Control = Mc.hud._open_screen(&"furnace", McInventory.new(3))
	await get_tree().process_frame
	assert_eq((furnace.get_node("Input") as Control).position, Vector2(56, 17), "熔炉放料格对位 (56,17)")
	assert_eq((furnace.get_node("Fuel") as Control).position, Vector2(56, 53), "熔炉燃料格对位 (56,53)")
	assert_eq((furnace.get_node("Output") as Control).position, Vector2(114, 35), "熔炉产物格对位 (114,35)")
	assert_eq((furnace.get_node("Flame") as Control).position, Vector2(56, 36), "火焰在放料与燃料之间 (56,36)")

func _to_window(p: Vector2) -> Vector2:
	var xf: Transform2D = (Mc.hud._viewport.get_parent() as Control).get_global_transform()
	return get_tree().root.get_final_transform() * (xf * p)

func _mouse_button(win_pos: Vector2, pressed: bool) -> void:
	var ev := InputEventMouseButton.new()
	ev.button_index = MOUSE_BUTTON_LEFT
	ev.position = win_pos
	ev.global_position = win_pos
	ev.pressed = pressed
	Input.parse_input_event(ev)
	Input.flush_buffered_events()

func test_07_backdrop_click_does_not_carry_attack_after_close() -> void:
	Mc.hud._open_screen(&"inventory", _player)
	await get_tree().process_frame
	var depth := [-1]
	var sub := Mc.events.on(&"mc:hud_screens", func(n: int) -> void: depth[0] = int(n))
	var pos: Vector2 = _to_window(Vector2(6, 6))
	await get_tree().physics_frame
	_mouse_button(pos, true)
	var attack_held: bool = Mc.input.is_pressed(&"attack")
	var attack_just: bool = Mc.input.just_pressed(&"attack")
	_mouse_button(pos, false)
	Mc.events.off(sub)
	assert_eq(depth[0], 0, "点遮罩关屏")
	assert_false(attack_held, "关屏那次按下之后攻击是释放状态")
	assert_false(attack_just, "关屏那次按下不算一次攻击")
