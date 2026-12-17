extends GutTest

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const PLANKS := &"minecraft:oak_planks"
const STICK := &"minecraft:stick"
const OFFHAND := 20 * 2

var _player: McPlayer = null
var _held: Control = null

func before_all() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	assert_true(await Mc.game.start_world({"seed": 1, "view_radius": 2}), "start_world")
	await get_tree().process_frame
	_player = Mc.game.player
	assert_not_null(_player, "玩家就绪")
	_held = Mc.hud._residents.get(&"held_item")
	assert_not_null(_held, "held_item 常驻实例化")
	if not Mc.input._actions.has(&"attack"):
		var empty: Array[InputEvent] = []
		Mc.input.register_action(&"attack", empty)

func after_all() -> void:
	await Mc.game.end_world(false)
	Mc.packs.unload(&"vanilla")
	Mc.hud.set_skin(&"mc_bare")
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	for a: StringName in [&"attack"]:
		if InputMap.has_action("mc_" + String(a)):
			Input.action_release("mc_" + String(a))

func _ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	var guard := 0
	while Mc.clock.tick_count < target and guard < 3000:
		guard += 1
		await get_tree().physics_frame
	if guard >= 3000:
		print("HELD_DBG _ticks STALL target=", target, " tick=", Mc.clock.tick_count,
			" paused=", Mc.game.is_paused())
	await get_tree().physics_frame
	await get_tree().process_frame

func _slot(i: int, id: StringName, count := 1) -> void:
	var st := McStack.new()
	st.item_id = id
	st.count = count
	_player.inventory.set_slot(i, st)
	_player.selected_slot = i
	_player.inventory.changed.emit()

func _slot_offhand(id: StringName, count := 1) -> void:
	var st := McStack.new()
	st.item_id = id
	st.count = count
	_player.inventory.set_slot(OFFHAND, st)
	_player.inventory.changed.emit()

func _arm() -> MeshInstance3D:
	return _held.get_node("Viewport/Hand/Arm") as MeshInstance3D

func _sprite() -> Sprite3D:
	return _held.get_node("Viewport/Hand/ItemSprite") as Sprite3D

func _cube() -> MeshInstance3D:
	return _held.get_node("Viewport/Hand/BlockCube") as MeshInstance3D

func _anchor(n: String) -> Node3D:
	return _held.get_node("Viewport/Hand/" + n) as Node3D

func _left_hand() -> Node3D:
	return _held.get_node("Viewport/LeftHand") as Node3D

func _left_sprite() -> Sprite3D:
	return _held.get_node("Viewport/LeftHand/ItemSprite") as Sprite3D

func _left_anchor(n: String) -> Node3D:
	return _held.get_node("Viewport/LeftHand/" + n) as Node3D

func _cube_tex() -> Texture2D:
	var mesh := _cube().mesh as BoxMesh
	var mat := mesh.material as StandardMaterial3D
	return mat.albedo_texture

func test_held_modes() -> void:
	_slot(0, &"")
	_held._refresh()
	assert_true(_arm().visible, "空手 → Arm 可见")
	assert_false(_cube().visible and _sprite().visible, "空手 → 其余隐藏")
	_slot(0, PLANKS, 37)
	_held._refresh()
	assert_true(_cube().visible, "place_block → BlockCube")
	assert_true(_arm().visible, "持方块 → Arm 仍可见")
	assert_false(_sprite().visible, "BlockCube 时 ItemSprite 隐藏")
	assert_eq(_cube_tex(), Mc.items.get_def(PLANKS).icon, "albedo_texture == def.icon")
	_slot(0, STICK, 12)
	_held._refresh()
	assert_true(_sprite().visible, "非方块物品 → ItemSprite")
	assert_eq(_sprite().texture, Mc.items.get_def(STICK).icon, "ItemSprite.texture = icon")
	_slot(0, &"")
	_slot(1, PLANKS, 5)
	_player.selected_slot = 0
	_player.stats_changed.emit(_player)
	assert_false(_cube().visible, "切回空格 → Cube 立即隐藏")
	assert_true(_arm().visible, "切回空格 → Arm 立即显示")
	_player.selected_slot = 1
	_player.stats_changed.emit(_player)
	assert_true(_cube().visible, "切回 planks → Cube 立即显示")

func test_swing() -> void:
	var t0 := int(_Rule.value(&"hand_swing_ticks"))
	assert_eq(t0, 6, "vanilla hand_swing_ticks = 6")
	var tb := Mc.clock.tick_count
	while Mc.clock.tick_count == tb:
		await get_tree().physics_frame
	var ev := InputEventMouseButton.new()
	ev.button_index = MOUSE_BUTTON_LEFT
	ev.pressed = true
	Input.parse_input_event(ev)
	var ev2 := InputEventMouseButton.new()
	ev2.button_index = MOUSE_BUTTON_LEFT
	ev2.pressed = false
	Input.parse_input_event(ev2)
	for i in 2:
		await get_tree().process_frame
	assert_eq(_held._t, t0, "attack 一帧 → _t == T")
	var base_rot: Vector3 = _held._base_rot
	var t_tick := Mc.clock.tick_count
	await _ticks(1)
	assert_eq(_held._t, t0 - (Mc.clock.tick_count - t_tick), "每 tick −1")
	for i in range(t0):
		await _ticks(1)
	assert_eq(_held._t, 0, "T tick 后回 0")
	assert_almost_eq(_held._hand.rotation.x, base_rot.x, 0.001, "Hand.rotation 回初始")
	_held.swing()
	await _ticks(1)
	var frozen := int(_held._t)
	assert_gt(frozen, 0, "挥手进行中（前置）")
	Mc.game.pause()
	for i in 12:
		await get_tree().physics_frame
	assert_eq(_held._t, frozen, "暂停期间 _t 不推进")
	Mc.game.resume()
	await _ticks(t0 + 1)
	assert_eq(_held._t, 0, "挥手已结束（前置）")
	Mc.events.emit(&"block_edited", [Vector3i.ZERO, null, null, &"player_break"])
	assert_eq(_held._t, 0, "player_break 不触发")
	Mc.events.emit(&"block_edited", [Vector3i.ZERO, null, null, &"player_place"])
	assert_eq(_held._t, t0, "player_place → 新挥手")
	await _ticks(t0 + 1)

func test_swing_loop_while_held() -> void:
	var t0 := int(_Rule.value(&"hand_swing_ticks"))
	var tb := Mc.clock.tick_count
	while Mc.clock.tick_count == tb:
		await get_tree().physics_frame
	var ev := InputEventMouseButton.new()
	ev.button_index = MOUSE_BUTTON_LEFT
	ev.pressed = true
	Input.parse_input_event(ev)
	for i in 2:
		await get_tree().process_frame
	assert_eq(_held._t, t0, "按下沿 → 首挥 T")
	var ta := Mc.clock.tick_count
	await _ticks(t0)
	assert_gt(_held._t, 0, "按住 → 挥完立即续挥（修复前此处 _t == 0）")
	var ta2 := Mc.clock.tick_count
	await _ticks(t0)
	var d2 := Mc.clock.tick_count - ta2
	var expected := t0 if d2 % t0 == 0 else t0 - (d2 % t0)
	assert_eq(_held._t, expected, "续挥按 T 循环（实过 %d 刻）" % d2)
	Input.action_release(&"mc_attack")
	var up := InputEventMouseButton.new()
	up.button_index = MOUSE_BUTTON_LEFT
	up.pressed = false
	Input.parse_input_event(up)
	await _ticks(t0 + 1)
	assert_eq(_held._t, 0, "松手 → 挥完即停")
	await _ticks(3)
	assert_eq(_held._t, 0, "松手后不再续挥")

func test_held_item_sizing() -> void:
	_slot(0, STICK, 12)
	_held._refresh()
	assert_true(_sprite().visible, "前置：ItemSprite 可见")
	assert_between(_sprite().pixel_size * 16.0, 0.3, 0.4, "16px 图标 0.3–0.4 世界单位")
	_slot(0, PLANKS, 1)
	_held._refresh()
	assert_true(_cube().visible, "前置：BlockCube 可见")
	var cube := _cube().mesh as BoxMesh
	assert_between(cube.size.x, 0.25, 0.4, "方块边长 0.25–0.4 世界单位")
	_slot(0, &"")

func test_flat_items_keep_flat_hold() -> void:
	var flat := _anchor("HoldFlat").transform
	for id: StringName in [&"minecraft:apple", &"minecraft:bread", &"minecraft:diamond_helmet"]:
		_slot(0, id, 1)
		_held._refresh()
		assert_true(_sprite().visible, "%s → ItemSprite" % id)
		assert_true(_sprite().transform.is_equal_approx(flat), "%s 保持平面持握" % id)
	_slot(0, &"")

func test_tool_weapons_grip_pose() -> void:
	var flat := _anchor("HoldFlat").transform
	var tool := _anchor("HoldTool").transform
	assert_false(tool.is_equal_approx(flat), "工具锚点不同于平面锚点")
	assert_gt(absf(tool.basis.get_euler().z), 1.0, "工具斜握角度")
	for id: StringName in [&"minecraft:wooden_sword", &"minecraft:diamond_sword",
			&"minecraft:diamond_pickaxe", &"minecraft:diamond_axe",
			&"minecraft:diamond_shovel", &"minecraft:diamond_hoe",
			&"minecraft:trident", &"minecraft:shears", &"minecraft:stick"]:
		_slot(0, id, 1)
		_held._refresh()
		assert_true(_sprite().visible, "%s → ItemSprite" % id)
		assert_true(_sprite().transform.is_equal_approx(tool), "%s 使用工具斜握" % id)
		assert_gt(_sprite().position.z, flat.origin.z, "%s 位于手前" % id)
	_slot(0, &"")

func test_ranged_and_shield_grip_pose() -> void:
	var flat := _anchor("HoldFlat").transform
	var tool := _anchor("HoldTool").transform
	var crossbow := _anchor("HoldCrossbow").transform
	var shield := _anchor("HoldShield").transform
	var cases := [
		[&"minecraft:crossbow", crossbow],
		[&"minecraft:shield", shield],
	]
	for c in cases:
		_slot(0, c[0], 1)
		_held._refresh()
		assert_true(_sprite().visible, "%s → ItemSprite" % c[0])
		assert_true(_sprite().transform.is_equal_approx(c[1]), "%s 使用专属持握" % c[0])
	for t in [crossbow, shield]:
		assert_false(t.is_equal_approx(flat), "专属锚点偏离平面")
		assert_false(t.is_equal_approx(tool), "专属锚点区别于工具斜握")
	assert_gt(crossbow.basis.get_scale().x, 1.5, "弩按原版放大")
	var cbow_basis := crossbow.basis.orthonormalized()
	assert_gt(absf(cbow_basis.get_euler().y), 1.0, "弩面斜朝前而非平贴屏幕")
	var cbow_fwd := cbow_basis * Vector3(-1.0, 1.0, 0.0).normalized()
	assert_lt(cbow_fwd.z, -0.7, "弩身沿图标前进方向朝前")
	assert_gt(shield.basis.get_scale().x, 1.0, "盾按原版放大")
	_slot(0, &"")

func test_bow_idle_and_draw_states() -> void:
	var idle := _anchor("HoldBow").transform
	var draw := _anchor("HoldBowDraw").transform
	assert_false(idle.is_equal_approx(draw), "弓放松与拉弓锚点不同")
	assert_gt(idle.basis.get_scale().x, 2.0, "弓放大接近原版")
	assert_gt(draw.basis.get_scale().x, idle.basis.get_scale().x, "拉弓更近更大")
	assert_gt(absf(idle.basis.get_euler().y), 1.0, "弓面侧立朝前而非平贴屏幕")
	assert_gt(absf(draw.basis.get_euler().y), 1.0, "满弓仍朝前")
	_slot(0, &"minecraft:bow", 1)
	_player._use_charge_ticks = 0
	_held._refresh()
	assert_true(_sprite().visible, "弓 → ItemSprite")
	assert_true(_sprite().transform.is_equal_approx(idle), "放松态用 HoldBow")
	var bow_def := Mc.items.get_def(&"minecraft:bow")
	assert_eq(_sprite().texture, bow_def.icon, "放松态贴图 = bow.png")
	_player._use_charge_ticks = 5
	_held._refresh()
	assert_true(String(_sprite().texture.resource_path).ends_with("bow_pulling_0.png"), "低蓄力 pulling_0")
	_player._use_charge_ticks = 13
	_held._refresh()
	assert_true(String(_sprite().texture.resource_path).ends_with("bow_pulling_1.png"), "0.65 蓄力 pulling_1")
	_player._use_charge_ticks = 18
	_held._refresh()
	assert_true(String(_sprite().texture.resource_path).ends_with("bow_pulling_2.png"), "0.9 蓄力 pulling_2")
	_player._use_charge_ticks = 20
	_held._refresh()
	assert_true(_sprite().transform.is_equal_approx(draw), "满蓄力用 HoldBowDraw")
	_player._use_charge_ticks = 10
	_held._refresh()
	assert_false(_sprite().transform.is_equal_approx(idle), "蓄力中姿态离开放松态")
	assert_false(_sprite().transform.is_equal_approx(draw), "蓄力中姿态未到满弓")
	_player._use_charge_ticks = 0
	_held._refresh()
	assert_true(_sprite().transform.is_equal_approx(idle), "松手回放松态")
	assert_eq(_sprite().texture, bow_def.icon, "松手回 bow.png")
	_slot(0, &"")

func test_offhand_shield_and_left_hand() -> void:
	_slot(0, &"minecraft:diamond_sword", 1)
	_slot_offhand(&"")
	_held._refresh()
	assert_false(_left_hand().visible, "空副手 → 左手隐藏")
	_slot_offhand(&"minecraft:shield", 1)
	_held._refresh()
	assert_true(_left_hand().visible, "副手盾 → 左手显示")
	assert_true(_left_sprite().visible, "盾在左手 ItemSprite")
	assert_eq(_left_sprite().texture, Mc.items.get_def(&"minecraft:shield").icon, "左手盾贴图")
	assert_true(_left_sprite().transform.is_equal_approx(_left_anchor("HoldShield").transform),
		"左手盾使用左盾锚点")
	assert_true(_sprite().transform.is_equal_approx(_anchor("HoldTool").transform),
		"主手剑保持右手斜握")
	assert_false(_left_sprite().transform.is_equal_approx(_sprite().transform), "左右手位姿不同")
	_slot(0, &"minecraft:shield", 1)
	_slot_offhand(&"")
	_held._refresh()
	assert_false(_left_hand().visible, "清空副手 → 左手隐藏")
	assert_true(_sprite().transform.is_equal_approx(_anchor("HoldShield").transform),
		"主手盾使用右手盾锚点")
	_slot(0, &"")

func test_desktop_arm_skin() -> void:
	Mc.hud.set_skin(&"java_desktop")
	_held = Mc.hud._residents.get(&"held_item")
	assert_not_null(_held, "java_desktop held_item 常驻")
	assert_true(String(_held.scene_file_path).contains("java_desktop/held_item"),
		"皮肤场景覆盖 held_item（实际 %s）" % _held.scene_file_path)
	_slot(0, &"")
	_held._refresh()
	assert_true(_arm().visible, "空手 → Arm 可见")
	var mesh := _arm().mesh
	assert_true(mesh is ArrayMesh, "手臂为 UV ArrayMesh（非纯色 BoxMesh）")
	if mesh is ArrayMesh and (mesh as ArrayMesh).get_surface_count() > 0:
		var mat := (mesh as ArrayMesh).surface_get_material(0) as StandardMaterial3D
		assert_not_null(mat, "手臂材质存在")
		assert_not_null(mat.albedo_texture, "手臂贴图非空（玩家皮肤）")
	var left_arm := _held.get_node("Viewport/LeftHand/Arm") as MeshInstance3D
	assert_true(left_arm.mesh is ArrayMesh, "左手手臂为 UV ArrayMesh")
	_slot(0, STICK, 12)
	_held._refresh()
	assert_true(_arm().visible, "持物 → Arm 仍可见")
	_slot(0, &"")
	Mc.hud.set_skin(&"mc_bare")
	_held = Mc.hud._residents.get(&"held_item")
