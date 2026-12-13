extends GutTest

const VANILLA := "res://packs/vanilla"
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

var _play: Node = null
var _world_ended := false

func before_all() -> void:
	ProjectSettings.set_setting("mc/world/view_radius_chunks", 3)
	Mc.game.player = null

func after_all() -> void:
	ProjectSettings.clear("mc/world/view_radius_chunks")

func before_each() -> void:
	if not Mc.packs.has(&"vanilla"):
		assert_true(Mc.packs.load(VANILLA))
	assert_true(Mc.save.delete(1))
	_world_ended = false
	_play = load("res://app/play.tscn").instantiate()
	add_child_autofree(_play)
	assert_true(await _wait_player(), "play 场景 → 玩家就绪")

func after_each() -> void:
	for act in [&"mc_forward", &"mc_attack", &"mc_use", &"mc_inventory", &"mc_pause"]:
		Input.action_release(act)
	Mc.events.off_all(self)
	await Mc.game.end_world(false)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	Mc.save.delete(1)
	Mc.packs.unload(&"vanilla")
	_WorldReset.reset(self)

func _wait_player() -> bool:
	var n := 0
	while n < 1800 and Mc.game.player == null:
		n += 1
		await get_tree().process_frame
	return Mc.game.player != null

func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func _tap_action(act: StringName) -> void:
	var ev := InputEventAction.new()
	ev.action = act
	ev.pressed = true
	Input.parse_input_event(ev)
	await get_tree().physics_frame
	var ev2 := InputEventAction.new()
	ev2.action = act
	ev2.pressed = false
	Input.parse_input_event(ev2)
	await get_tree().physics_frame

func test_play_scene_smoke_six() -> void:
	var p: McPlayer = Mc.game.player
	assert_true(p != null, "① 前置：玩家在树")
	await _ticks(10)
	var p0: Vector3 = p.global_position
	Input.action_press(&"mc_forward")
	await _ticks(30)
	Input.action_release(&"mc_forward")
	await _ticks(6)
	var d: Vector3 = p.global_position - p0
	var horiz := Vector2(d.x, d.z).length()
	assert_gt(horiz, 2.0, "① 走 30 tick 水平位移 ≥ 2.0")
	print("PLAY_SMOKE walk=%.3f blocks/30ticks" % horiz)
	var foot := Vector3i(int(floorf(p.global_position.x)), int(floorf(p.global_position.y)) - 1,
		int(floorf(p.global_position.z)))
	assert_false(Mc.world.get_block(foot).is_air(), "② 前置：脚下格非空气")
	p._camera.rotation.x = -PI / 2
	var n0 := _count_items()
	Input.action_press(&"mc_attack")
	var dig := 0
	while dig < 60 and not Mc.world.get_block(foot).is_air():
		dig += 1
		await _ticks(1)
	Input.action_release(&"mc_attack")
	await _ticks(1)
	assert_true(Mc.world.get_block(foot).is_air(), "② 脚下格变空气（≤ 60 tick）")
	assert_eq(_count_items(), n0 + 1, "② 掉落 mc:item + 1")
	print("PLAY_SMOKE dig=%d ticks" % dig)
	var drain := 0
	while drain < 300 and Mc.game._scheduler.pending() > 0:
		drain += 1
		await get_tree().physics_frame
	await get_tree().process_frame
	p.inventory.add(Mc.items.stack(&"minecraft:oak_planks", 5))
	var slot := -1
	for i in range(9):
		if p.inventory.get_slot(i).item_id == &"minecraft:oak_planks":
			slot = i
			break
	assert_true(slot >= 0, "③ 前置：木板入快捷栏")
	p.selected_slot = slot
	p._camera.rotation.x = -0.55
	var hit := p.look_target()
	assert_true(hit != null and hit.hit_kind == &"block", "③ 前置：准星命中地形")
	var place: Vector3i = hit.block_pos + Vector3i(int(hit.normal.x), int(hit.normal.y),
		int(hit.normal.z))
	var placed := false
	for i in range(12):
		if not Mc.world.get_block(place).is_air():
			break
		Input.action_press(&"mc_use")
		await _ticks(2)
		Input.action_release(&"mc_use")
		await _ticks(1)
		if Mc.world.get_block(place).is_air():
			p._try_use(p.look_target())
			await _ticks(1)
	placed = not Mc.world.get_block(place).is_air()
	assert_true(placed, "③ 目标格非空气")
	assert_eq(p.inventory.get_slot(slot).count, 4, "③ 手持 5 → 4")
	p._camera.rotation.x = 0.0
	await _tap_action(&"mc_inventory")
	await get_tree().process_frame
	var stack: Array = Mc.hud.get("_stack")
	assert_true(stack.size() > 0, "④ 物品栏入栈")
	assert_eq(stack.back().screen_id, &"inventory", "④ 栈顶 screen_id = inventory")
	await _tap_action(&"mc_pause")
	await get_tree().process_frame
	assert_eq((Mc.hud.get("_stack") as Array).size(), 0, "④ ESC → 栈空")
	assert_false(Mc.hud.get("_blocked"), "④ 输入阻断解除")
	if DisplayServer.get_name() != "headless":
		assert_eq(Input.mouse_mode, Input.MOUSE_MODE_CAPTURED, "④ 指针回捕获")
	var residents: Dictionary = Mc.hud.get("_residents")
	for id in [&"hotbar", &"health", &"hunger"]:
		var node: Control = residents.get(id)
		assert_true(node != null and is_instance_valid(node) and node.visible,
			"⑤ 常驻 %s 在树且可见" % String(id))
	Mc.events.on(&"world_ended", func() -> void: _world_ended = true)
	await Mc.game.end_world(true)
	assert_true(_world_ended, "⑥ world_ended 回执")
	assert_true(Mc.save.has(1), "⑥ 槽 1 存档在")
	_play._enter()
	assert_true(await _wait_player(), "⑥ Enter 重进 → 玩家重新就绪")
	print("PLAY_SMOKE reenter=ok world_ended=true save_slot1=true")

func _count_items() -> int:
	var n := 0
	for e in Mc.entities.all():
		if e.def != null and e.def.id == &"mc:item":
			n += 1
	return n
