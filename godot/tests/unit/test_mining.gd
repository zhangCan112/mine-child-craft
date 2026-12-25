extends GutTest

const Mining := preload("res://mc_engine/internal/mining_controller.gd")
const Settlement := preload("res://mc_engine/internal/break_settlement.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const VANILLA := "res://packs/vanilla"

const DIRT := Vector3i(4, 0, 4)
const STONE := Vector3i(6, 0, 4)
const OBSIDIAN := Vector3i(8, 0, 4)
const TORCH := Vector3i(10, 0, 4)
const SOFT := Vector3i(12, 0, 4)
const DIRT2 := Vector3i(14, 0, 4)
const SOFT_ID := &"test:soft_pick"

var _player: McPlayer = null
var _damaged: Array = []
var _subs: Array[int] = []

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	_fill(DIRT, &"minecraft:dirt")
	_fill(STONE, &"minecraft:stone")
	_fill(OBSIDIAN, &"minecraft:obsidian")
	_fill(TORCH, &"minecraft:torch")
	_register_soft()
	_fill(SOFT, SOFT_ID)
	_damaged = []

func after_each() -> void:
	Mc.game.player = null
	if _player != null and is_instance_valid(_player):
		_player.free()
	_player = null
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	for id in _subs:
		Mc.events.off(id)
	_subs.clear()
	Mc.events.off_all(self)
	Mc.world._columns.clear()
	Input.action_release(&"mc_attack")
	Mc.packs.unload(&"vanilla")
	Mc.blocks._rollback(&"wo4_fixture")

func _fill(pos: Vector3i, id: StringName) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id), &"generation"))

func _register_soft() -> void:
	Mc.packs._loading_id = &"wo4_fixture"
	Mc.blocks._begin_pack(&"wo4_fixture")
	var def := McBlockDef.new()
	def.id = SOFT_ID
	def.hardness = 0.25
	def.tags = [StringName("minecraft:mineable/pickaxe")] as Array[StringName]
	Mc.blocks.register(def)
	Mc.blocks._end_pack()
	Mc.packs._loading_id = &""

func _hit(pos: Vector3i) -> McRayHit:
	var h := McRayHit.new()
	h.hit_kind = &"block"
	h.block_pos = pos
	h.block = Mc.world.get_block(pos)
	h.normal = Vector3(0, 1, 0)
	h.position = Vector3(pos) + Vector3(0.5, 1.0, 0.5)
	return h

func _ctx() -> Dictionary:
	return {"is_underwater": false, "is_on_ground": true, "haste": 0, "mining_fatigue": 0}

func _tool(id: StringName) -> McStack:
	var s := McStack.new()
	s.item_id = id
	s.count = 1
	return s

func _ticks_until_broke(m, pos: Vector3i, tool: McStack, ctx: Dictionary) -> int:
	var n := 0
	while n < 1000:
		n += 1
		var res: Dictionary = m.step(_hit(pos), true, tool, ctx, Mc.hooks)
		if res["broke"]:
			return n
	return -1

func test_break_rows() -> void:
	var m
	m = Mining.new()
	assert_eq(_ticks_until_broke(m, DIRT, McStack.new(), _ctx()), 15, "徒手泥土 15 tick")
	m = Mining.new()
	assert_eq(_ticks_until_broke(m, STONE, McStack.new(), _ctx()), 150, "徒手石 150 tick")
	var drops_cb := Mc.hooks.get_hook(&"block_drops")
	assert_true((drops_cb.call(Mc.world.get_block(STONE), McStack.new(), &"player_break") as Array).is_empty(),
		"徒手挖石 block_drops 为空")
	m = Mining.new()
	assert_eq(_ticks_until_broke(m, STONE, _tool(&"minecraft:diamond_pickaxe"), _ctx()), 6, "钻镐石 6 tick")
	m = Mining.new()
	assert_eq(_ticks_until_broke(m, OBSIDIAN, _tool(&"minecraft:diamond_pickaxe"), _ctx()), 188, "钻镐黑曜石 188 tick")
	m = Mining.new()
	assert_eq(_ticks_until_broke(m, STONE, _tool(&"minecraft:wooden_pickaxe"), _ctx()), 23, "木镐石 23 tick（公式）")
	m = Mining.new()
	assert_eq(_ticks_until_broke(m, TORCH, McStack.new(), _ctx()), 1, "火把首 tick 瞬破")
	var bt := Mc.hooks.get_hook(&"break_ticks")
	assert_eq(int(bt.call(Mc.world.get_block(TORCH), McStack.new(), _ctx())), 0, "火把 break_ticks = 0")

func test_instant_threshold() -> void:
	var bt := Mc.hooks.get_hook(&"break_ticks")
	assert_eq(int(bt.call(Mc.world.get_block(SOFT), _tool(&"minecraft:diamond_pickaxe"), _ctx())), 0,
		"钻镐 8 ≥ 30×0.25 → 0 tick")
	assert_true(int(bt.call(Mc.world.get_block(SOFT), McStack.new(), _ctx())) > 0,
		"徒手 1 < 7.5 → 非 0 tick")
	assert_true(int(bt.call(Mc.world.get_block(DIRT), _tool(&"minecraft:diamond_pickaxe"), _ctx())) > 0,
		"钻镐泥土不瞬破")

func test_reset_crack_cooldown() -> void:
	var m := Mining.new()
	var last := -1
	for i in range(14):
		var res: Dictionary = m.step(_hit(DIRT), true, McStack.new(), _ctx(), Mc.hooks)
		var stage := int(res["crack_stage"])
		assert_true(stage >= last, "裂纹单调（tick %d）" % (i + 1))
		if i == 0:
			assert_eq(stage, 0, "首 tick 裂纹 0")
		last = stage
	assert_true(m.step(_hit(DIRT), true, McStack.new(), _ctx(), Mc.hooks)["broke"],
		"第 15 tick 破坏")
	_fill(DIRT2, &"minecraft:dirt")
	m = Mining.new()
	var total := 0
	total += _ticks_until_broke(m, DIRT, McStack.new(), _ctx())
	total += _ticks_until_broke(m, DIRT2, McStack.new(), _ctx())
	assert_eq(total, 36, "15 + 6 + 15 = 36 步")
	m = Mining.new()
	for i in range(5):
		m.step(_hit(DIRT), true, McStack.new(), _ctx(), Mc.hooks)
	assert_almost_eq(m.progress, 5.0 / 15.0, 0.0001, "5 tick 后进度 5/15")
	m.step(_hit(STONE), true, McStack.new(), _ctx(), Mc.hooks)
	assert_almost_eq(m.progress, 1.0 / 150.0, 0.0001, "换目标 → 清零后从新方块重计")
	for i in range(5):
		m.step(_hit(STONE), true, McStack.new(), _ctx(), Mc.hooks)
	m.step(_hit(STONE), false, McStack.new(), _ctx(), Mc.hooks)
	assert_almost_eq(m.progress, 0.0, 0.0001, "松开 → 清零")
	assert_false(m._has_target, "松开 → 目标清")

func test_water_air_penalty() -> void:
	var under := _ctx()
	under["is_underwater"] = true
	var m := Mining.new()
	assert_eq(_ticks_until_broke(m, DIRT, McStack.new(), under), 75, "水下徒手泥土 75 tick")
	var air := _ctx()
	air["is_on_ground"] = false
	m = Mining.new()
	assert_eq(_ticks_until_broke(m, DIRT, McStack.new(), air), 75, "空中徒手泥土 75 tick")
	var fatigue := _ctx()
	fatigue["mining_fatigue"] = 1
	m = Mining.new()
	assert_eq(_ticks_until_broke(m, DIRT, McStack.new(), fatigue), 50, "疲劳 I 徒手泥土 50 tick")

func test_player_break_integration() -> void:
	if not InputMap.has_action(&"mc_attack"):
		var key := InputEventKey.new()
		var bindings: Array[InputEvent] = [key]
		Mc.input.register_action(&"attack", bindings)
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(64, 1, 64)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(0, -0.5, 0)
	add_child_autofree(body)
	var target := Vector3i(4, 0, 4)
	_fill(target, &"minecraft:dirt")
	_player = McPlayer.new()
	add_child_autofree(_player)
	_player.global_position = Vector3(4.5, 0, 4.5)
	_player._camera.rotation.x = -PI / 2
	Mc.game.player = _player
	for i in range(4):
		await get_tree().physics_frame
	var hit := _player.look_target()
	assert_eq(hit.hit_kind, &"block", "玩家射线命中目标格")
	assert_eq(hit.block_pos, target, "命中夹具泥土")
	Input.action_press(&"mc_attack")
	var b0 := Mc.clock.tick_count
	while Mc.clock.tick_count == b0:
		await get_tree().physics_frame
	var ticks := 0
	while Mc.clock.tick_count - b0 < 40:
		await get_tree().physics_frame
		if Mc.world.get_block(target).is_air():
			break
	ticks = Mc.clock.tick_count - b0
	Input.action_release(&"mc_attack")
	assert_between(ticks, 14, 15, "玩家实机徒手泥土 15 tick 破坏（±1 帧相位）")
	assert_true(Mc.world.get_block(target).is_air(), "泥土变空气")
	var guard := 0
	while Mc.entities.all().is_empty() and guard < 6:
		await get_tree().physics_frame
		guard += 1
	assert_true(Mc.entities.all().size() >= 1, "破坏 → 掉落物实体生成")
	if Mc.entities.all().size() >= 1:
		var item := Mc.entities.all()[0]
		assert_eq(item.def.id, &"mc:item", "掉落物 kind = mc:item")
		assert_eq((item.data["stack"] as Dictionary)["item_id"], &"minecraft:dirt", "掉落 = 泥土")

func test_tool_damage() -> void:
	_player = McPlayer.new()
	add_child_autofree(_player)
	Mc.game.player = _player
	var pick := _tool(&"minecraft:wooden_pickaxe")
	_player.inventory.set_slot(0, pick)
	_player.selected_slot = 0
	_subs.append(Mc.events.on(&"item_damaged", func(_p, _s, d: int) -> void: _damaged.append(d)))
	for i in range(15):
		_fill(STONE, &"minecraft:stone")
		_player._break_block(_hit(STONE))
		Mc.world._flush_edits()
		assert_eq(int(_player.inventory.get_slot(0).data.get("damage", 0)), i + 1,
			"第 %d 次 → damage == %d" % [i + 1, i + 1])
	assert_eq(_damaged.size(), 15, "每次 item_damaged")
	assert_eq(_player.inventory.get_slot(0).count, 1, "59 耐久未耗尽 → 不碎")

func _pick_player() -> Array:
	_player = McPlayer.new()
	add_child_autofree(_player)
	Mc.game.player = _player
	_player.inventory.set_slot(0, _tool(&"minecraft:wooden_pickaxe"))
	_player.selected_slot = 0
	var exhausted: Array = []
	var h := Mc.hooks.set_hook(&"exhaustion", func(_a, action: StringName, _p) -> float:
		exhausted.append(action)
		return 0.0)
	return [exhausted, h]

func test_tool_damage_and_exhaustion_without_drops() -> void:
	var setup := _pick_player()
	var exhausted: Array = setup[0]
	var drops_cb := Mc.hooks.get_hook(&"block_drops")
	_subs.append(Mc.events.on(&"item_damaged", func(_p, _s, d: int) -> void: _damaged.append(d)))
	_fill(STONE, &"minecraft:iron_ore")
	_fill(DIRT2, &"minecraft:glass")
	var pick := _player.inventory.get_slot(0)
	assert_eq((drops_cb.call(_hit(STONE).block, pick, &"player_break") as Array).size(), 0,
		"木镐挖铁矿无掉落（前置）")
	assert_eq((drops_cb.call(_hit(DIRT2).block, pick, &"player_break") as Array).size(), 0,
		"镐挖玻璃无掉落（前置）")
	_player._break_block(_hit(STONE))
	Mc.world._flush_edits()
	assert_eq(int(pick.data.get("damage", 0)), 1, "工具等级不够无掉落，也耗 1 耐久")
	assert_eq(_damaged.size(), 1, "无掉落也发 item_damaged")
	assert_eq(exhausted, [&"mine"] as Array, "无掉落也积累 mine 疲劳")
	_player._break_block(_hit(DIRT2))
	Mc.world._flush_edits()
	Mc.hooks.reset(setup[1])
	assert_eq(int(pick.data.get("damage", 0)), 2, "玻璃无掉落，镐再耗 1 耐久")
	assert_eq(_damaged.size(), 2, "玻璃也发 item_damaged")
	assert_eq(exhausted, [&"mine", &"mine"] as Array, "玻璃也积累 mine 疲劳")

func test_instant_block_costs_no_tool_durability() -> void:
	var setup := _pick_player()
	var exhausted: Array = setup[0]
	var drops_cb := Mc.hooks.get_hook(&"block_drops")
	assert_eq((drops_cb.call(_hit(TORCH).block, _player.inventory.get_slot(0),
		&"player_break") as Array).size(), 1, "火把正常掉落（前置）")
	_player._break_block(_hit(TORCH))
	Mc.world._flush_edits()
	Mc.hooks.reset(setup[1])
	assert_eq(int(_player.inventory.get_slot(0).data.get("damage", 0)), 0, "天然即碎的方块不耗工具耐久")
	assert_eq(exhausted, [&"mine"] as Array, "仍积累 mine 疲劳")

func test_no_drops_hand_stone() -> void:
	_player = McPlayer.new()
	add_child_autofree(_player)
	Mc.game.player = _player
	var drops: Array = Settlement.settle(Mc.world, STONE, Mc.world.get_block(STONE), McStack.new(), &"player_break")
	assert_true(drops.is_empty(), "徒手石无掉落")
	assert_eq(Mc.entities.all().size(), 0, "无实体生成")
	var xp_cb := Mc.hooks.get_hook(&"xp_reward")
	assert_eq(int(xp_cb.call({"block": STONE, "state": Mc.world.get_block(STONE)}, {})), 0, "石无经验")

func test_crack_overlay_world_anchored() -> void:
	var Topo := preload("res://mc_engine/internal/world_topology.gd")
	var parent := Node3D.new()
	add_child_autofree(parent)
	parent.global_position = Vector3(10, 5, 7)
	parent.rotation.y = 0.7
	var crack: MeshInstance3D = preload("res://mc_engine/internal/crack_overlay.gd").new()
	parent.add_child(crack)
	assert_true(crack.top_level, "R3-01：覆盖层 top_level（父变换不参与）")
	var pos := Vector3i(3, 9, -2)
	crack.update_overlay(pos, 3)
	assert_true(crack.visible, "stage > 0 → 可见")
	var center: Vector3 = Topo.cell_center(pos)
	for ax in 3:
		assert_almost_eq(crack.global_position[ax], center[ax], 0.001,
			"全局位置 == 格心（轴 %d）" % ax)
	parent.global_position += Vector3(-4, 2, 9)
	var pos2 := Vector3i(-1, 2, 5)
	crack.update_overlay(pos2, 5)
	var center2: Vector3 = Topo.cell_center(pos2)
	for ax in 3:
		assert_almost_eq(crack.global_position[ax], center2[ax], 0.001,
			"换目标后仍贴格心（轴 %d）" % ax)
	crack.hide_overlay()
	assert_false(crack.visible, "隐藏 → visible 假")
