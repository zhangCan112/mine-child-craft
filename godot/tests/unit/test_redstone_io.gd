extends GutTest

const _Runtime := preload("res://mc_engine/internal/redstone_runtime.gd")
const _Shapes := preload("res://mc_engine/internal/block_shapes.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")

const SEED: int = 17
const SAVE_SLOT: int = 29
const STONE := &"minecraft:stone"
const LEVER := &"minecraft:lever"
const LAMP := &"minecraft:redstone_lamp"
const WIRE := &"minecraft:redstone_wire"
const GLASS := &"minecraft:glass"
const ORE := &"minecraft:redstone_ore"
const OBSERVER := &"minecraft:observer"
const REPEATER := &"minecraft:repeater"
const NOTE := &"minecraft:note_block"
const ROD := &"minecraft:lightning_rod"
const LIGHT_PLATE := &"minecraft:light_weighted_pressure_plate"
const STONE_PLATE := &"minecraft:stone_pressure_plate"
const HEAVY_PLATE := &"minecraft:heavy_weighted_pressure_plate"
const IRON_DOOR := &"minecraft:iron_door"
const IRON_TRAPDOOR := &"minecraft:iron_trapdoor"
const ARROW := &"minecraft:arrow"
const ITEM_ENT := &"mc:item"
const STICK := &"minecraft:stick"
const WOODS: Array[String] = ["oak", "spruce", "birch", "jungle", "acacia", "dark_oak", "pale_oak"]
const OPEN: StringName = &"open"
const UP := Vector3i(0, 1, 0)
const SOIL := Vector3i(8, -1, 6)
const SPOT := Vector3i(8, 0, 6)

var p: McPlayer = null
var _holder: Node = null
var _rules: Array[int] = []

func before_each() -> void:
	_WorldReset.reset_all(self, true)
	assert_true(Mc.packs.load("res://packs/vanilla"), "载入 vanilla 包")
	Mc.world._rollback(&"vanilla")

func after_each() -> void:
	for h in _rules:
		FX.pop_rules(h)
	_rules = []
	Mc.game.player = null
	if p != null and is_instance_valid(p):
		p.free()
	p = null
	if _holder != null and is_instance_valid(_holder):
		_holder.free()
	_holder = null
	Mc.events.off_all(self)
	_WorldReset.reset_all(self, true)

func _mc(name: String) -> StringName:
	return StringName("minecraft:" + name)

func _begin() -> void:
	Mc.world._begin(SEED)
	assert_not_null(Mc.world._gen_chunk(0, 0), "空列已生成")
	Mc.world.fill(Vector3i(0, 63, 0), Vector3i(16, 1, 16), Mc.blocks.state(STONE))
	Mc.clock._tick()

func _place(pos: Vector3i, id: StringName, props: Dictionary = {}) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id, props), &"generation"), "预置 %s @ %s" % [id, str(pos)])

func _floor_body(min_p: Vector3, size: Vector3) -> void:
	var body := StaticBody3D.new()
	body.collision_layer = McEntities.LAYER_BLOCK
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = size
	shape.shape = box
	body.add_child(shape)
	body.position = min_p + size * 0.5
	add_child(body)

func _settle() -> void:
	Mc.world._notify_ready(Vector2i.ZERO)
	Mc.clock._tick()
	Mc.clock._tick()
	_wait_quiet()

func _wait_quiet(max_ticks: int = 60) -> bool:
	var rt = Mc.world._redstone
	var updates = Mc.world._block_updates
	for i in range(max_ticks):
		if rt.dirty_count() == 0 and (rt._shape_order as Array).is_empty() \
				and (rt._queue as Array).is_empty() and (updates._queue as Array).is_empty() \
				and (updates._deferred as Array).is_empty():
			return true
		_ticks(1)
	return rt.dirty_count() == 0 and (rt._queue as Array).is_empty() \
			and (updates._queue as Array).is_empty()

func _ticks(n: int) -> void:
	for i in range(n):
		Mc.clock._tick()

func _use(pos: Vector3i) -> bool:
	var cb := Mc.hooks.get_hook(&"use_block")
	return bool(cb.call(pos, Mc.world.get_block(pos), p, McStack.new()))

func _flag(pos: Vector3i, key: StringName) -> bool:
	var v: Variant = Mc.world.get_block(pos).get_prop(key)
	return v is bool and bool(v)

func _prop(pos: Vector3i, key: StringName) -> String:
	return str(Mc.world.get_block(pos).get_prop(key))

func _num(pos: Vector3i, key: StringName) -> int:
	var v: Variant = Mc.world.get_block(pos).get_prop(key)
	return int(v) if (v is int or v is float) else -1

func _power(pos: Vector3i) -> int:
	return int(Mc.world.get_block_data(pos).get("power", -1))

func _swap(pos: Vector3i, block: McBlockState) -> void:
	assert_true(Mc.world.edit(pos, block, &"pack"), "运行期改格 %s → %s" % [str(pos), block.def_id])

func _drop(pos: Vector3, id: StringName) -> McEntity:
	var e := Mc.entities.spawn(ITEM_ENT, pos, {"stack": {"item_id": String(id), "count": 1, "data": {}}})
	assert_not_null(e, "掉落物 %s 生成" % id)
	return e

func _stuck_arrow(pos: Vector3) -> McEntity:
	var e := Mc.entities.spawn(ARROW, pos, {"stuck": true})
	assert_not_null(e, "钉住的箭生成")
	return e

func _plays(prefix: String) -> Array:
	var out: Array = []
	for r: Dictionary in Mc.audio._pool._recent_plays:
		if String(r.event).begins_with(prefix):
			out.append(r)
	return out

func _clear_plays() -> void:
	Mc.audio._pool._recent_plays.clear()

func _craft(grid: Array[McStack], width: int) -> StringName:
	var r: Variant = Mc.recipes.match(grid, width)
	return (r as McRecipe).result_id if r != null else &""

func _sandbox() -> void:
	FX.put_column()
	_holder = Node.new()
	add_child(_holder)
	FX.fill_floor(_holder)
	p = FX.make_player(self, Vector3(8.0, 0.1, 8.0))
	p.rotation = Vector3.ZERO

func _hit_at(pos: Vector3i, dx: float) -> McRayHit:
	var h := McRayHit.new()
	h.hit_kind = &"block"
	h.block_pos = pos
	h.block = Mc.world.get_block(pos)
	h.normal = Vector3.UP
	h.position = Vector3(pos.x + 0.5 + dx, pos.y + 1.0, pos.z + 0.5)
	return h

func _slot(id: StringName, count := 1) -> void:
	p.inventory.set_slot(p.selected_slot, Mc.items.stack(id, count))

func _open_box(hinge: String) -> AABB:
	var boxes := _Shapes.boxes_for(Mc.blocks.state(_mc("oak_door"),
		{&"facing": "north", &"half": "lower", &"open": true, &"hinge": hinge}))
	assert_eq(boxes.size(), 1, "开门碰撞盒 %s" % hinge)
	return boxes[0]

func test_every_wood_species_has_button_plate_door_trapdoor_gate_and_recipes() -> void:
	for w in WOODS:
		var planks := _mc(w + "_planks")
		var button := Mc.blocks.get_def(_mc(w + "_button"))
		assert_not_null(button, "%s_button 已注册" % w)
		if button == null:
			continue
		assert_true(button.tags.has(&"minecraft:wooden_buttons"), "%s_button 在 wooden_buttons 标签里" % w)
		assert_true(button.tags.has(&"minecraft:redstone_button"), "%s_button 走按钮角色" % w)
		assert_eq(String(button.hitbox), "button", "%s_button 的碰撞形状" % w)
		assert_eq(String(button.support), "side_facing", "%s_button 贴墙" % w)
		assert_true(button.properties.has(&"powered") and button.properties.has(&"facing"),
			"%s_button 的属性" % w)
		var plate := Mc.blocks.get_def(_mc(w + "_pressure_plate"))
		assert_not_null(plate, "%s_pressure_plate 已注册" % w)
		if plate != null:
			assert_true(plate.tags.has(&"minecraft:wooden_pressure_plates"), "%s 板在木质板标签里" % w)
			assert_true(plate.tags.has(&"minecraft:redstone_plate"), "%s 板走压力板角色" % w)
			assert_eq(String(plate.hitbox), "plate", "%s 板的碰撞形状" % w)
			assert_true(plate.properties.has(&"powered"), "%s 板有 powered 属性" % w)
		var door := Mc.blocks.get_def(_mc(w + "_door"))
		assert_not_null(door, "%s_door 已注册" % w)
		if door != null:
			assert_true(door.tags.has(&"minecraft:wooden_doors"), "%s_door 在木质门标签里" % w)
			assert_eq(String(door.hitbox), "door", "%s_door 的碰撞形状" % w)
			var hinge: Variant = door.properties.get(&"hinge", null)
			assert_true(hinge is Array and (hinge as Array).size() == 2
				and String((hinge as Array)[0]) == "left" and String((hinge as Array)[1]) == "right",
				"%s_door 有 hinge 属性，缺省 left" % w)
		var trap := Mc.blocks.get_def(_mc(w + "_trapdoor"))
		assert_not_null(trap, "%s_trapdoor 已注册" % w)
		if trap != null:
			assert_true(trap.tags.has(&"minecraft:wooden_trapdoors"), "%s 活板门在木质活板门标签里" % w)
			assert_eq(String(trap.hitbox), "trapdoor", "%s 活板门的碰撞形状" % w)
		var gate := Mc.blocks.get_def(_mc(w + "_fence_gate"))
		assert_not_null(gate, "%s_fence_gate 已注册" % w)
		if gate != null:
			assert_true(gate.tags.has(&"minecraft:fence_gates"), "%s 栅栏门在 fence_gates 标签里" % w)
			assert_eq(String(gate.hitbox), "gate", "%s 栅栏门的碰撞形状" % w)
		assert_true(Mc.blocks.has(planks), "%s_planks 已注册" % w)
		for id: StringName in [_mc(w + "_button"), _mc(w + "_pressure_plate"), _mc(w + "_door"),
				_mc(w + "_trapdoor"), _mc(w + "_fence_gate"), planks]:
			assert_true(Mc.items.has(id), "物品 %s 已注册" % id)
			if Mc.items.has(id):
				assert_eq((Mc.items.get_def(id) as McItemDef).place_block, id, "%s 放出自己" % id)
		var one := Mc.items.stack(planks, 1)
		var empty := McStack.new()
		assert_eq(_craft([one, one, empty, one, one, empty, one, one, empty], 3), _mc(w + "_door"),
			"%s 门：6 块木板两列三行" % w)
		assert_eq(_craft([one, empty, empty], 3), _mc(w + "_button"), "%s 按钮：1 块木板" % w)
		assert_eq(_craft([one, one], 2), _mc(w + "_pressure_plate"), "%s 压力板：2 块木板" % w)
		assert_eq(_craft([one, one, one, one, one, one], 3), _mc(w + "_trapdoor"), "%s 活板门：6 块木板" % w)
		assert_eq(_craft([Mc.items.stack(STICK, 1), one, Mc.items.stack(STICK, 1),
			Mc.items.stack(STICK, 1), one, Mc.items.stack(STICK, 1)], 3), _mc(w + "_fence_gate"),
			"%s 栅栏门：木棍夹木板" % w)
	_begin()
	for i in range(WOODS.size()):
		var x := 2 + i * 2
		_place(Vector3i(x + 1, 64, 8), STONE)
		_place(Vector3i(x + 1, 64, 7), LAMP)
		_place(Vector3i(x, 64, 8), _mc(WOODS[i] + "_button"), {&"facing": "west"})
	_settle()
	for i in range(WOODS.size()):
		assert_true(_use(Vector3i(2 + i * 2, 64, 8)), "右键 %s_button 被消费" % WOODS[i])
	_ticks(3)
	for i in range(WOODS.size()):
		assert_true(_flag(Vector3i(3 + i * 2, 64, 7), &"lit"), "%s 按钮经石块点亮灯" % WOODS[i])

func test_iron_door_iron_trapdoor_weighted_plates_note_block_and_rod_are_registered() -> void:
	var iron := Mc.items.stack(&"minecraft:iron_ingot", 1)
	var gold := Mc.items.stack(&"minecraft:gold_ingot", 1)
	var copper := Mc.items.stack(&"minecraft:copper_ingot", 1)
	var empty := McStack.new()
	var redstone := Mc.items.stack(&"minecraft:redstone", 1)
	for id: StringName in [IRON_DOOR, IRON_TRAPDOOR, LIGHT_PLATE, HEAVY_PLATE, NOTE, ROD]:
		assert_true(Mc.blocks.has(id), "方块 %s 已注册" % id)
		assert_true(Mc.items.has(id), "物品 %s 已注册" % id)
		assert_eq((Mc.items.get_def(id) as McItemDef).place_block, id, "%s 放出自己" % id)
	assert_false((Mc.blocks.get_def(IRON_DOOR) as McBlockDef).tags.has(&"minecraft:wooden_doors"),
		"铁门不在木质门标签里")
	assert_true((Mc.blocks.get_def(IRON_TRAPDOOR) as McBlockDef).tags.has(&"minecraft:trapdoors"),
		"铁活板门在 trapdoors 标签里")
	assert_true((Mc.blocks.get_def(LIGHT_PLATE) as McBlockDef).tags.has(&"minecraft:pressure_plates"),
		"轻质测重板在 pressure_plates 标签里")
	assert_true((Mc.blocks.get_def(ROD) as McBlockDef).properties.has(&"facing")
		and (Mc.blocks.get_def(ROD) as McBlockDef).properties.has(&"powered"),
		"避雷针有 facing 与 powered 属性")
	assert_eq(_craft([iron, iron, empty, iron, iron, empty, iron, iron, empty], 3), IRON_DOOR, "铁门：6 块铁锭")
	assert_eq(_craft([gold, gold], 2), LIGHT_PLATE, "轻质测重板：2 块金锭")
	assert_eq(_craft([iron, iron], 2), HEAVY_PLATE, "重质测重板：2 块铁锭")
	var oak := Mc.items.stack(_mc("oak_planks"), 1)
	assert_eq(_craft([oak, oak, oak, oak, redstone, oak, oak, oak, oak], 3), NOTE, "音符盒：木板围红石")
	assert_eq(_craft([copper, empty, empty, copper, empty, empty, copper, empty, empty], 3), ROD,
		"避雷针：3 块铜锭一列")
	assert_eq(_craft([Mc.items.stack(_mc("spruce_planks"), 1), Mc.items.stack(_mc("birch_planks"), 1),
		Mc.items.stack(_mc("jungle_planks"), 1), Mc.items.stack(_mc("acacia_planks"), 1), redstone,
		Mc.items.stack(_mc("dark_oak_planks"), 1), Mc.items.stack(_mc("pale_oak_planks"), 1),
		Mc.items.stack(_mc("oak_planks"), 1), oak], 3), NOTE, "音符盒的木板认 #planks 标签，混用七种木板")

func test_wooden_buttons_hold_ten_ticks_longer_than_stone() -> void:
	_begin()
	_place(Vector3i(5, 65, 8), STONE)
	_place(Vector3i(5, 65, 7), LAMP)
	_place(Vector3i(4, 65, 8), _mc("oak_button"), {&"facing": "west"})
	_place(Vector3i(9, 65, 8), STONE)
	_place(Vector3i(9, 65, 7), LAMP)
	_place(Vector3i(8, 65, 8), &"minecraft:stone_button", {&"facing": "west"})
	var wood := Vector3i(4, 65, 8)
	var rock := Vector3i(8, 65, 8)
	_settle()
	assert_true(_use(wood), "右键木按钮")
	assert_true(_use(rock), "右键石按钮")
	_ticks(3)
	assert_true(_flag(Vector3i(5, 65, 7), &"lit") and _flag(Vector3i(9, 65, 7), &"lit"), "两种按钮都经石块点亮灯")
	var rock_off := -1
	var wood_off := -1
	for i in range(1, 40):
		_ticks(1)
		if rock_off < 0 and not _flag(rock, &"powered"):
			rock_off = i
		if wood_off < 0 and not _flag(wood, &"powered"):
			wood_off = i
	assert_gt(rock_off, 0, "石按钮会弹起")
	assert_gt(wood_off, 0, "木按钮会弹起")
	assert_eq(wood_off - rock_off, 10, "木按钮比石按钮多按 10 刻（redstone_button_ticks：木质 30、其余 20）")
	assert_false(_flag(Vector3i(5, 65, 7), &"lit"), "弹起后灯灭")

func test_stuck_arrow_holds_a_wooden_button_down_but_never_a_stone_one() -> void:
	_begin()
	_place(Vector3i(5, 65, 8), STONE)
	_place(Vector3i(5, 65, 7), LAMP)
	_place(Vector3i(4, 65, 8), _mc("oak_button"), {&"facing": "west"})
	_place(Vector3i(9, 65, 8), STONE)
	_place(Vector3i(9, 65, 7), LAMP)
	_place(Vector3i(8, 65, 8), &"minecraft:stone_button", {&"facing": "west"})
	var wood := Vector3i(4, 65, 8)
	var rock := Vector3i(8, 65, 8)
	_settle()
	var a := Mc.entities.spawn(ARROW, Vector3(4.5, 65.5, 8.1))
	var b := Mc.entities.spawn(ARROW, Vector3(8.5, 65.5, 8.1))
	assert_not_null(a, "箭生成")
	assert_not_null(b, "箭生成")
	if a == null or b == null:
		return
	a.launch(Vector3(0, 0, 10))
	b.launch(Vector3(0, 0, 10))
	a._projectile_hit(Vector3(4.5, 65.5, 8.0), null)
	b._projectile_hit(Vector3(8.5, 65.5, 8.0), null)
	assert_true(bool(a.data.get("stuck", false)) and bool(b.data.get("stuck", false)), "两支箭都钉住")
	_ticks(3)
	assert_true(_flag(wood, &"powered"), "木按钮被箭按下（FP2：木按钮可被箭触发）")
	assert_false(_flag(rock, &"powered"), "石按钮不认箭")
	_ticks(40)
	assert_true(_flag(wood, &"powered"), "箭留在按钮里：过了 30 刻仍按下")
	a.despawn(false)
	_ticks(32)
	assert_false(_flag(wood, &"powered"), "箭消失后，下一次到点就弹起")

func test_item_entities_press_wooden_and_weighted_plates_but_not_stone() -> void:
	_begin()
	_floor_body(Vector3(0, 63, 0), Vector3(16, 1, 16))
	_place(Vector3i(4, 64, 8), &"minecraft:stone_pressure_plate")
	_place(Vector3i(6, 64, 8), _mc("oak_pressure_plate"))
	_place(Vector3i(8, 64, 8), LIGHT_PLATE)
	_place(Vector3i(10, 64, 8), HEAVY_PLATE)
	var stone_plate := Vector3i(4, 64, 8)
	var wood_plate := Vector3i(6, 64, 8)
	var light := Vector3i(8, 64, 8)
	var heavy := Vector3i(10, 64, 8)
	_settle()
	_drop(Vector3(4.5, 64.02, 8.5), &"minecraft:dirt")
	_drop(Vector3(6.5, 64.02, 8.5), &"minecraft:dirt")
	_drop(Vector3(8.5, 64.02, 8.5), &"minecraft:dirt")
	_drop(Vector3(10.5, 64.02, 8.5), &"minecraft:dirt")
	_ticks(3)
	assert_false(_flag(stone_plate, &"powered"), "石压力板不认掉落物（FP4）")
	assert_true(_flag(wood_plate, &"powered"), "木压力板被掉落物按下（FP4）")
	assert_eq(_power(light), 1, "轻质测重板被掉落物按下：1 个实体 → 1")
	assert_eq(_power(heavy), 1, "重质测重板被掉落物按下：⌈1 ÷ 10⌉ = 1")
	var player := FX.make_player(self, Vector3(4.5, 64.02, 8.5))
	await FX.push_ticks(self, 2)
	assert_true(_flag(stone_plate, &"powered"), "玩家踩上 → 石压力板按下（生物与玩家层）")
	player.global_position = Vector3(13.5, 64.02, 2.5)
	await FX.push_ticks(self, 3)
	assert_false(_flag(stone_plate, &"powered"), "玩家离开 → 石压力板弹起")

func test_minecarts_press_wooden_and_weighted_plates_but_never_stone_ones() -> void:
	_begin()
	_place(Vector3i(5, 64, 8), STONE_PLATE)
	_place(Vector3i(5, 64, 9), _mc("oak_pressure_plate"))
	_place(Vector3i(5, 64, 10), LIGHT_PLATE)
	_floor_body(Vector3(0, 63, 0), Vector3(16, 1, 16))
	var stone_plate := Vector3i(5, 64, 8)
	var wood_plate := Vector3i(5, 64, 9)
	var light := Vector3i(5, 64, 10)
	_settle()
	assert_eq(str(Mc.world.get_block(stone_plate).def_id), "minecraft:stone_pressure_plate", "前置：那是石压力板")
	for z in range(8, 11):
		assert_not_null(Mc.entities.spawn(&"minecraft:minecart", Vector3(5.5, 64.1, float(z) + 0.5), {}), "矿车生成")
	_ticks(3)
	assert_false(_flag(stone_plate, &"powered"), "石压力板不认矿车（FP4）")
	assert_true(_flag(wood_plate, &"powered"), "木压力板被矿车按下（FP4：木质板认绝大多数实体）")
	assert_eq(_power(light), 1, "轻质测重板数上矿车：1 辆 → 1")

func test_weighted_plates_scale_signal_with_entity_count() -> void:
	_begin()
	_place(Vector3i(6, 64, 8), LIGHT_PLATE)
	_place(Vector3i(10, 64, 8), HEAVY_PLATE)
	_place(Vector3i(7, 64, 8), WIRE)
	_place(Vector3i(11, 64, 8), WIRE)
	var light := Vector3i(6, 64, 8)
	var heavy := Vector3i(10, 64, 8)
	var light_wire := Vector3i(7, 64, 8)
	var heavy_wire := Vector3i(11, 64, 8)
	_settle()
	_ticks(2)
	assert_eq(_num(light_wire, &"power"), 0, "开局线不带电")
	for i in range(3):
		_stuck_arrow(Vector3(6.3 + 0.2 * i, 64.2, 8.3 + 0.2 * i))
		_stuck_arrow(Vector3(10.3 + 0.2 * i, 64.2, 8.3 + 0.2 * i))
	_ticks(3)
	assert_eq(_power(light), 3, "轻质板：3 个实体 → 3（FP5）")
	assert_eq(_power(heavy), 1, "重质板：3 个实体 → ⌈3 ÷ 10⌉ = 1（FP5）")
	assert_eq(_num(light_wire, &"power"), 3, "强度 3 传到相邻红石线")
	assert_eq(_num(heavy_wire, &"power"), 1, "强度 1 传到相邻红石线")
	var arrows: Array[McEntity] = []
	for i in range(3, 16):
		arrows.append(_stuck_arrow(Vector3(6.1 + 0.05 * i, 64.2, 8.1 + 0.04 * i)))
		arrows.append(_stuck_arrow(Vector3(10.1 + 0.05 * i, 64.2, 8.1 + 0.04 * i)))
	_ticks(3)
	assert_eq(_power(light), 15, "轻质板封顶 15（FP5）")
	assert_eq(_num(light_wire, &"power"), 15, "线上也是 15")
	assert_eq(_power(heavy), 2, "重质板：16 个实体 → ⌈16 ÷ 10⌉ = 2")
	assert_eq(_num(heavy_wire, &"power"), 2, "线上也是 2")
	for a in arrows:
		a.despawn(false)
	await FX.push_ticks(self, 1)
	_ticks(3)
	assert_eq(_power(light), 3, "实体离开后强度回落")
	assert_eq(_num(light_wire, &"power"), 3, "线跟着回落")
	assert_eq(_power(heavy), 1, "重质板回到 1")

func test_iron_door_and_iron_trapdoor_only_answer_redstone() -> void:
	_begin()
	_place(Vector3i(4, 64, 4), STONE)
	_place(Vector3i(4, 65, 4), LEVER)
	_place(Vector3i(5, 64, 4), IRON_DOOR, {&"facing": "north", &"half": "lower"})
	_place(Vector3i(5, 65, 4), IRON_DOOR, {&"facing": "north", &"half": "upper"})
	_place(Vector3i(4, 64, 6), STONE)
	_place(Vector3i(4, 65, 6), LEVER)
	_place(Vector3i(5, 64, 6), IRON_TRAPDOOR, {&"facing": "north", &"half": "bottom"})
	var lower := Vector3i(5, 64, 4)
	var upper := Vector3i(5, 65, 4)
	var door_lever := Vector3i(4, 65, 4)
	var trap := Vector3i(5, 64, 6)
	var trap_lever := Vector3i(4, 65, 6)
	_settle()
	assert_false(_use(lower), "右键铁门不被消费")
	assert_false(_use(upper), "右键铁门上半不被消费")
	assert_false(_use(trap), "右键铁活板门不被消费")
	_ticks(2)
	assert_false(_flag(lower, OPEN) or _flag(upper, OPEN) or _flag(trap, OPEN), "手动打不开铁门与铁活板门")
	assert_true(_use(door_lever), "右键拉杆")
	assert_true(_use(trap_lever), "右键拉杆")
	_ticks(3)
	assert_true(_flag(lower, OPEN) and _flag(upper, OPEN), "红石信号打开铁门")
	assert_true(_flag(trap, OPEN), "红石信号打开铁活板门")
	assert_true(_use(door_lever), "断电")
	_ticks(3)
	assert_false(_flag(lower, OPEN) or _flag(upper, OPEN), "断电后铁门关上")

func test_other_species_doors_trapdoors_and_gates_follow_redstone_and_hand() -> void:
	_begin()
	var spots: Array = []
	for i in range(WOODS.size()):
		var x := 2 + i * 2
		var w := WOODS[i]
		_place(Vector3i(x, 64, 2), _mc(w + "_door"), {&"facing": "north", &"half": "lower", &"hinge": "left"})
		_place(Vector3i(x, 65, 2), _mc(w + "_door"), {&"facing": "north", &"half": "upper", &"hinge": "left"})
		_place(Vector3i(x, 64, 6), _mc(w + "_trapdoor"), {&"facing": "north", &"half": "bottom"})
		_place(Vector3i(x, 64, 10), _mc(w + "_fence_gate"), {&"facing": "east"})
		spots.append({"cells": [Vector3i(x, 64, 2), Vector3i(x, 65, 2)], "src": Vector3i(x, 64, 3)})
		spots.append({"cells": [Vector3i(x, 64, 6)], "src": Vector3i(x, 64, 7)})
		spots.append({"cells": [Vector3i(x, 64, 10)], "src": Vector3i(x, 64, 11)})
	_settle()
	_ticks(2)
	for s: Dictionary in spots:
		for c: Vector3i in s["cells"]:
			assert_false(_flag(c, OPEN), "开局关着 %s" % str(c))
	for s: Dictionary in spots:
		_swap(s["src"], Mc.blocks.state(&"minecraft:redstone_block"))
	_ticks(3)
	for s: Dictionary in spots:
		for c: Vector3i in s["cells"]:
			assert_true(_flag(c, OPEN), "供电后打开 %s" % str(c))
	for s: Dictionary in spots:
		_swap(s["src"], McBlockState.new())
	_ticks(3)
	for s: Dictionary in spots:
		for c: Vector3i in s["cells"]:
			assert_false(_flag(c, OPEN), "断电后关上 %s" % str(c))
	var door := Vector3i(4, 64, 2)
	assert_true(_use(door), "右键云杉门被消费")
	_ticks(1)
	assert_true(_flag(door, OPEN) and _flag(door + UP, OPEN), "手动开关上下半一起翻")
	assert_true(_use(Vector3i(6, 64, 6)), "右键白桦活板门被消费")
	assert_true(_use(Vector3i(8, 64, 10)), "右键丛林栅栏门被消费")
	_ticks(1)
	assert_true(_flag(Vector3i(6, 64, 6), OPEN), "手动打开白桦活板门")
	assert_true(_flag(Vector3i(8, 64, 10), OPEN), "手动打开丛林栅栏门")

func test_door_faces_where_the_player_looks_and_hinges_on_the_clicked_half() -> void:
	_sandbox()
	_place(SOIL, STONE)
	var door := _mc("oak_door")
	assert_eq(str(Mc.blocks.state(door).get_prop(&"hinge")), "left", "hinge 缺省 left（原版缺省）")
	_slot(door, 2)
	assert_true(p._try_place(_hit_at(SOIL, -0.3)), "点左半格放门")
	assert_eq(_prop(SPOT, &"facing"), "north", "门与玩家同向：门占靠玩家的一侧，正面背向玩家（原版口径）")
	assert_eq(_prop(SPOT, &"hinge"), "left", "点玩家左手半格 → 左铰链")
	assert_eq(_prop(SPOT + UP, &"hinge"), "left", "上半同铰链")
	assert_eq(_prop(SPOT + UP, &"facing"), "north", "上下半同向")
	var left := _open_box("left")
	var right := _open_box("right")
	assert_true(left.position.x < 0.01 and left.end.x < 0.2, "左铰链开门：门板贴西侧（x 0–3/16）%s" % str(left))
	assert_true(right.position.x > 0.8 and right.end.x > 0.99, "右铰链开门：门板贴东侧（x 13/16–1）%s" % str(right))
	Mc.world.edit(SPOT, McBlockState.new(), &"player_break")
	Mc.world.edit(SPOT + UP, McBlockState.new(), &"player_break")
	_slot(door, 1)
	assert_true(p._try_place(_hit_at(SOIL, 0.3)), "点右半格放门")
	assert_eq(_prop(SPOT, &"hinge"), "right", "点玩家右手半格 → 右铰链")
	assert_eq(_prop(SPOT + UP, &"hinge"), "right", "上半同铰链")
	assert_true(Mc.world.get_block(SOIL + Vector3i(0, 3, 0)).is_air(), "没有多放")
	Mc.world.edit(SPOT, McBlockState.new(), &"player_break")
	Mc.world.edit(SPOT + UP, McBlockState.new(), &"player_break")
	_slot(door, 1)
	assert_true(p._try_place(_hit_at(SOIL, 0.0)), "点正中放门")
	assert_eq(_prop(SPOT, &"hinge"), "left", "点正中 → 缺省左铰链")

func test_door_hinge_forms_double_doors_and_prefers_the_walled_side() -> void:
	_sandbox()
	_place(SOIL, STONE)
	var door := _mc("spruce_door")
	_slot(door, 3)
	assert_true(p._try_place(_hit_at(SOIL, -0.3)), "先放一扇左铰链的门")
	assert_eq(_prop(SPOT, &"hinge"), "left", "第一扇左铰链，把手在东")
	_place(SOIL + Vector3i(1, 0, 0), STONE)
	assert_true(p._try_place(_hit_at(SOIL + Vector3i(1, 0, 0), -0.3)), "紧贴东边再放一扇（点的是左半格）")
	var twin := SPOT + Vector3i(1, 0, 0)
	assert_eq(_prop(twin, &"hinge"), "right", "相邻门的把手对着它 → 组成双开门，铰链在外侧（原版：铰链相反）")
	assert_eq(_prop(twin + UP, &"hinge"), "right", "上半同")
	_place(SOIL + Vector3i(-1, 0, 0), STONE)
	_place(SOIL + Vector3i(-2, 1, 0), STONE)
	assert_true(p._try_place(_hit_at(SOIL + Vector3i(-1, 0, 0), 0.3)), "西侧有墙，点的是右半格")
	var walled := SPOT + Vector3i(-1, 0, 0)
	assert_eq(_prop(walled, &"hinge"), "left", "一侧墙面更多 → 铰链落在那一侧（原版：相邻实心面多的一侧）")

func test_note_block_plays_once_per_rising_edge_and_follows_pitch_and_instrument() -> void:
	_begin()
	_place(Vector3i(5, 64, 8), STONE)
	_place(Vector3i(5, 65, 8), LEVER)
	_place(Vector3i(6, 64, 8), _mc("oak_planks"))
	_place(Vector3i(6, 65, 8), NOTE)
	var lever := Vector3i(5, 65, 8)
	var under := Vector3i(6, 64, 8)
	var note := Vector3i(6, 65, 8)
	_settle()
	_clear_plays()
	assert_eq(_plays("note.").size(), 0, "开局不发声")
	assert_true(_use(lever), "右键拉杆")
	_ticks(3)
	assert_eq(_plays("note.").size(), 1, "上升沿发声一次")
	if _plays("note.").size() == 1:
		assert_eq(String(_plays("note.")[0].event), "note.bass", "下方是木板 → 贝斯（音色随下方方块）")
		assert_almost_eq(float(_plays("note.")[0].pitch), 0.5, 0.001, "音高 0 = 2^((0 − 12) ÷ 12) = 0.5")
	assert_true(_flag(note, &"powered"), "powered 属性随充能")
	_ticks(10)
	assert_eq(_plays("note.").size(), 1, "持续带电不重复发声")
	p = FX.make_player(self, Vector3(12.5, 70.5, 12.5))
	assert_true(p._try_use(_hit_at(note, 0.0)), "右键调音被消费")
	_ticks(3)
	assert_eq(_plays("note.").size(), 2, "被使用也发声")
	if _plays("note.").size() == 2:
		assert_almost_eq(float(_plays("note.")[1].pitch), pow(2.0, -11.0 / 12.0), 0.001, "音高 1 = 2^((1 − 12) ÷ 12)")
	assert_eq(int(Mc.world.get_block_data(note).get("note", -1)), 1, "音高存进方块数据")
	assert_true(_use(lever), "断电")
	_ticks(3)
	assert_false(_flag(note, &"powered"), "断电后 powered 复位")
	_swap(under, Mc.blocks.state(GLASS))
	_ticks(2)
	assert_eq(_plays("note.").size(), 2, "换下方的方块本身不发声")
	assert_true(_use(lever), "再通电")
	_ticks(3)
	assert_eq(_plays("note.").size(), 3, "换乐器后再来一个上升沿又发声")
	if _plays("note.").size() == 3:
		var last: Dictionary = _plays("note.")[2]
		assert_eq(String(last.event), "note.hat", "下方换成玻璃 → 踩镲")
		assert_almost_eq(float(last.pitch), pow(2.0, -11.0 / 12.0), 0.001, "音高沿用存下的 1")

func test_observer_sees_note_block_pitch_changes() -> void:
	_begin()
	_place(Vector3i(5, 65, 8), OBSERVER, {&"facing": "west"})
	_place(Vector3i(6, 65, 8), NOTE)
	_place(Vector3i(6, 64, 8), STONE)
	var obs := Vector3i(5, 65, 8)
	var note := Vector3i(6, 65, 8)
	_settle()
	_ticks(2)
	assert_false(_flag(obs, &"powered"), "开局侦测器静默")
	p = FX.make_player(self, Vector3(12.5, 70.5, 12.5))
	assert_true(p._try_use(_hit_at(note, 0.0)), "右键调音")
	var pulses: Array = []
	for i in range(6):
		_ticks(1)
		pulses.append(_flag(obs, &"powered"))
	assert_true(pulses.has(true), "音高变化让面向它的侦测器发脉冲（FM12）%s" % str(pulses))
	assert_false(pulses[5], "脉冲结束后归零")

func test_note_pitch_survives_save_and_load() -> void:
	_begin()
	_place(Vector3i(6, 64, 8), _mc("oak_planks"))
	_place(Vector3i(6, 65, 8), NOTE)
	var note := Vector3i(6, 65, 8)
	_settle()
	p = FX.make_player(self, Vector3(12.5, 70.5, 12.5))
	for i in range(3):
		assert_true(p._try_use(_hit_at(note, 0.0)), "右键调音第 %d 次" % (i + 1))
		_ticks(1)
	assert_eq(int(Mc.world.get_block_data(note).get("note", -1)), 3, "存档前音高 3")
	var ok: bool = await Mc.save.save(SAVE_SLOT)
	assert_true(ok, "存档写盘")
	Mc.entities._clear_all()
	Mc.world._end()
	assert_true(Mc.save.load(SAVE_SLOT), "读档")
	_ticks(2)
	for c_v: Variant in Mc.world._columns.keys():
		var col: Variant = Mc.world._columns[c_v]
		if col != null and col.state < _Column._GENERATED:
			col.state = _Column._GENERATED
	Mc.world._notify_ready(Vector2i.ZERO)
	assert_eq(Mc.world.get_block(note).def_id, NOTE, "音符盒随存档恢复")
	assert_eq(int(Mc.world.get_block_data(note).get("note", -1)), 3, "重载后音高恢复 3")
	assert_true(p._try_use(_hit_at(note, 0.0)), "重载后右键调音")
	_ticks(1)
	assert_eq(int(Mc.world.get_block_data(note).get("note", -1)), 4, "音高从恢复值继续 +1 → 4")

func test_fresh_note_block_does_not_play_where_a_tuned_one_was_removed() -> void:
	_begin()
	_place(Vector3i(6, 64, 8), _mc("oak_planks"))
	_place(Vector3i(6, 65, 8), NOTE)
	var note := Vector3i(6, 65, 8)
	_settle()
	p = FX.make_player(self, Vector3(12.5, 70.5, 12.5))
	assert_true(p._try_use(_hit_at(note, 0.0)), "右键调音")
	_ticks(2)
	assert_eq(int(Mc.world.get_block_data(note).get("note", -1)), 1, "调到音高 1")
	_swap(note, McBlockState.new())
	_settle()
	_clear_plays()
	_swap(note, Mc.blocks.state(NOTE))
	_settle()
	_ticks(2)
	assert_false(Mc.world.get_block_data(note).has("note"), "新放的音符盒没有音高数据")
	assert_eq(_plays("note.").size(), 0, "新放的音符盒不该凭上一块的记忆发声 %s" % str(_plays("note.")))
	assert_true(p._try_use(_hit_at(note, 0.0)), "新音符盒右键调音")
	_ticks(2)
	assert_eq(int(Mc.world.get_block_data(note).get("note", -1)), 1, "新音符盒从 0 调到 1")
	assert_eq(_plays("note.").size(), 1, "调音发声一次")

func test_sound_reactor_replaced_by_another_kind_does_not_play_on_arrival() -> void:
	_begin()
	var rule_cb: Callable = Mc.hooks.get_hook(&"rule")
	var base: Variant = rule_cb.call(&"redstone_reactors", {})
	assert_true(base is Dictionary, "反应方表可读")
	var reactors: Dictionary = (base as Dictionary).duplicate(true)
	reactors[String(GLASS)] = (reactors[String(NOTE)] as Dictionary).duplicate(true)
	var rules := FX.push_rules({"redstone_reactors": reactors})
	_rules.append(rules)
	_place(Vector3i(6, 64, 8), _mc("oak_planks"))
	_place(Vector3i(6, 65, 8), NOTE)
	var note := Vector3i(6, 65, 8)
	_settle()
	p = FX.make_player(self, Vector3(12.5, 70.5, 12.5))
	assert_true(p._try_use(_hit_at(note, 0.0)), "右键调音")
	_ticks(2)
	assert_eq(int(Mc.world.get_block_data(note).get("note", -1)), 1, "调到音高 1")
	_clear_plays()
	_swap(note, Mc.blocks.state(GLASS))
	_settle()
	_ticks(2)
	assert_eq(String(Mc.world.get_block(note).def_id), String(GLASS), "同格直接换成另一种发声反应方")
	assert_eq(_plays("note.").size(), 0, "换成的方块不该凭前一块的记忆发声 %s" % str(_plays("note.")))
	_swap(note, Mc.blocks.state(NOTE))
	_settle()
	_ticks(2)
	assert_eq(_plays("note.").size(), 0, "再换回音符盒也不发声 %s" % str(_plays("note.")))

func test_note_block_plays_when_its_pitch_is_written_to_block_data() -> void:
	_begin()
	_place(Vector3i(5, 65, 8), OBSERVER, {&"facing": "west"})
	_place(Vector3i(6, 64, 8), STONE)
	_place(Vector3i(6, 65, 8), NOTE)
	var obs := Vector3i(5, 65, 8)
	var note := Vector3i(6, 65, 8)
	_settle()
	_ticks(2)
	assert_false(_flag(obs, &"powered"), "开局侦测器静默")
	_clear_plays()
	var data: Dictionary = Mc.world.get_block_data(note)
	data["note"] = 7
	Mc.world.set_block_data(note, data)
	var pulses: Array = []
	for i in range(6):
		_ticks(1)
		pulses.append(_flag(obs, &"powered"))
	assert_eq(_plays("note.").size(), 1, "音高被直接改写时发声一次 %s" % str(_plays("note.")))
	if _plays("note.").size() == 1:
		assert_eq(String(_plays("note.")[0].event), "note.basedrum", "下方是石头 → 低音鼓")
		assert_almost_eq(float(_plays("note.")[0].pitch), pow(2.0, -5.0 / 12.0), 0.001, "音高 7 = 2^((7 − 12) ÷ 12)")
	assert_true(pulses.has(true), "音高变化让面向它的侦测器发脉冲（FM12）%s" % str(pulses))
	_ticks(10)
	assert_eq(_plays("note.").size(), 1, "值不再变就不重复发声")
	data = Mc.world.get_block_data(note)
	data["note"] = 7
	Mc.world.set_block_data(note, data)
	_ticks(3)
	assert_eq(_plays("note.").size(), 1, "写回同样的值不发声")

func test_note_block_instruments_follow_vanilla_for_logs_signs_and_stone_family() -> void:
	_begin()
	_place(Vector3i(6, 65, 8), NOTE)
	var note := Vector3i(6, 65, 8)
	var under := Vector3i(6, 64, 8)
	_settle()
	p = FX.make_player(self, Vector3(12.5, 70.5, 12.5))
	_clear_plays()
	for pair: Array in [[_mc("oak_log"), "bass"], [_mc("stripped_oak_wood"), "bass"],
			[_mc("pale_oak_log"), "bass"], [_mc("stone_pressure_plate"), "basedrum"],
			[_mc("sandstone"), "basedrum"], [_mc("nether_bricks"), "basedrum"],
			[_mc("magma_block"), "basedrum"], [_mc("creaking_heart"), "basedrum"]]:
		_swap(under, Mc.blocks.state(pair[0]))
		_ticks(2)
		assert_true(_plays("note.").is_empty(), "换下方的方块本身不发声")
		assert_true(p._try_use(_hit_at(note, 0.0)), "右键调音")
		_ticks(2)
		if _plays("note.").size() == 1:
			assert_eq(String(_plays("note.")[0].event), "note." + String(pair[1]), "%s → %s" % [pair[0], pair[1]])
		else:
			assert_eq(_plays("note.").size(), 1, "%s 下发声一次 %s" % [pair[0], str(_plays("note."))])
		_clear_plays()
	_swap(under, McBlockState.new())
	_ticks(2)
	_place(Vector3i(5, 64, 8), STONE)
	_place(under, _mc("oak_wall_sign"), {&"facing": "east"})
	_settle()
	assert_eq(String(Mc.world.get_block(under).def_id), "minecraft:oak_wall_sign", "音符盒下面是墙上的告示牌")
	_clear_plays()
	assert_true(p._try_use(_hit_at(note, 0.0)), "右键调音")
	_ticks(2)
	assert_eq(_plays("note.").size(), 1, "告示牌下发声一次 %s" % str(_plays("note.")))
	if _plays("note.").size() == 1:
		assert_eq(String(_plays("note.")[0].event), "note.bass", "告示牌 → 贝斯（原版按 all_signs 认，包里登记烘焙产出的直接标签）")

func test_lightning_rod_box_spans_the_whole_block_along_its_facing() -> void:
	var expected := {
		"up": [Vector3(0.375, 0.0, 0.375), Vector3(0.25, 1.0, 0.25)],
		"down": [Vector3(0.375, 0.0, 0.375), Vector3(0.25, 1.0, 0.25)],
		"north": [Vector3(0.375, 0.375, 0.0), Vector3(0.25, 0.25, 1.0)],
		"south": [Vector3(0.375, 0.375, 0.0), Vector3(0.25, 0.25, 1.0)],
		"east": [Vector3(0.0, 0.375, 0.375), Vector3(1.0, 0.25, 0.25)],
		"west": [Vector3(0.0, 0.375, 0.375), Vector3(1.0, 0.25, 0.25)],
	}
	for facing: String in expected:
		var boxes := _Shapes.boxes_for(Mc.blocks.state(ROD, {&"facing": facing}))
		assert_eq(boxes.size(), 1, "%s：一个盒子" % facing)
		if boxes.size() != 1:
			continue
		var want: Array = expected[facing]
		assert_true((boxes[0] as AABB).position.is_equal_approx(want[0]),
			"%s：盒子的起点 %s，期望 %s" % [facing, str((boxes[0] as AABB).position), str(want[0])])
		assert_true((boxes[0] as AABB).size.is_equal_approx(want[1]),
			"%s：盒子的大小 %s，期望 %s（原版模型细针加顶帽沿 facing 贯穿整格）" % [facing, str((boxes[0] as AABB).size), str(want[1])])

func test_lightning_rod_emits_eight_ticks_of_fifteen_and_powers_only_its_support() -> void:
	_begin()
	var rules := FX.push_rules({"lightning_damage": 0.0, "lightning_fire_chance": 0.0})
	_rules.append(rules)
	for x in range(6, 11):
		for z in range(6, 11):
			_place(Vector3i(x, 63, z), GLASS)
	_place(Vector3i(8, 63, 8), STONE)
	_place(Vector3i(9, 63, 8), LAMP)
	_place(Vector3i(7, 63, 8), STONE)
	_place(Vector3i(8, 64, 8), ROD, {&"facing": "up"})
	_place(Vector3i(7, 64, 8), WIRE)
	_place(Vector3i(9, 64, 8), STONE)
	_place(Vector3i(10, 64, 8), LAMP)
	_place(Vector3i(8, 64, 7), NOTE)
	_place(Vector3i(8, 64, 9), REPEATER, {&"facing": "south", &"delay": 1})
	_place(Vector3i(8, 64, 10), LAMP)
	var rod := Vector3i(8, 64, 8)
	var support := Vector3i(9, 63, 8)
	var wire := Vector3i(7, 64, 8)
	var through := Vector3i(10, 64, 8)
	var relay := Vector3i(8, 64, 10)
	_settle()
	_ticks(2)
	assert_false(_flag(support, &"lit") or _flag(through, &"lit") or _flag(relay, &"lit"), "开局灯都灭")
	assert_eq(_num(wire, &"power"), 0, "开局线不带电")
	_clear_plays()
	Mc.world._weather._strike_at(rod + UP)
	var trace: Array = []
	var lit: Array = []
	var powered: Array = []
	var wires: Array = []
	var relays: Array = []
	for i in range(12):
		_ticks(1)
		trace.append(_power(rod))
		powered.append(_flag(rod, &"powered"))
		wires.append(_num(wire, &"power"))
		relays.append(_flag(relay, &"lit"))
		lit.append([_flag(support, &"lit"), _flag(through, &"lit")])
	assert_eq(trace[2], 15, "被闪电击中：输出 15")
	assert_true(powered[2], "powered 属性随带电")
	assert_eq(lit[2], [true, false], "强充能附着块（石块再点亮它旁边的灯），隔着石块的灯不亮——避雷针只强充能附着块（FP18）%s" % str(lit))
	assert_false(lit.slice(0, 8).any(func(e: Array) -> bool: return bool(e[1])), "整个脉冲期间隔着石块的灯都不亮")
	assert_eq(wires[2], 15, "贴着的红石线拿到 15（弱充能）%s" % str(wires))
	assert_true(relays[5], "背对避雷针的中继器读到它，点亮前方的灯 %s" % str(relays))
	assert_eq(_plays("note.").size(), 1, "相邻的音符盒只在上升沿发声一次")
	if _plays("note.").size() == 1:
		assert_eq(String(_plays("note.")[0].event), "note.hat", "音符盒下面是玻璃 → 踩镲")
	assert_eq(trace.slice(0, 7).count(15), 7, "8 刻脉冲：前 7 次观测都是 15 %s" % str(trace))
	assert_eq(powered.slice(0, 7).count(true), 7, "带电期间 powered 一直为真 %s" % str(powered))
	assert_false(powered[7], "归零的同时 powered 复位")
	assert_eq(trace[7], 0, "第 8 刻归零")
	assert_eq(trace.slice(7).count(0), 5, "归零后保持")
	assert_eq(wires.slice(8).count(0), 4, "避雷针归零后的下一刻，线跟着归零 %s" % str(wires))
	assert_false(_flag(support, &"lit") or _flag(relay, &"lit"), "归零后灯灭")
	assert_false(_flag(rod, &"powered"), "powered 复位")
	assert_false(_flag(Vector3i(8, 64, 7), &"powered"), "音符盒的 powered 复位")

func test_lit_redstone_ore_emits_no_power_until_a_pack_registers_it() -> void:
	_begin()
	var rules := FX.push_rules({"redstone_touch_lit_ticks": 20})
	_rules.append(rules)
	_place(Vector3i(9, 63, 8), ORE)
	_place(Vector3i(10, 63, 8), LAMP)
	_floor_body(Vector3(9, 63, 8), Vector3(1, 1, 1))
	var ore := Vector3i(9, 63, 8)
	var lamp := Vector3i(10, 63, 8)
	_settle()
	_ticks(2)
	_Runtime.touch_lit(ore, Mc.world.get_block(ore))
	_ticks(2)
	assert_true(_flag(ore, &"lit"), "触碰后点亮")
	assert_false(_flag(lamp, &"lit"), "原版口径：点亮的红石矿石不发红石信号（FO2）")
	_ticks(20)
	assert_false(_flag(ore, &"lit"), "到时熄灭")
	var extra := FX.push_rules({"redstone_touch_signal": ["#minecraft:redstone_ores"] as Array,
		"redstone_touch_lit_ticks": 20})
	_rules.append(extra)
	_Runtime.touch_lit(ore, Mc.world.get_block(ore))
	_ticks(2)
	assert_true(_flag(ore, &"lit"), "再次点亮")
	assert_eq(_power(ore), 15, "包在 redstone_touch_signal 里登记后：点亮即发 15")
	assert_true(_flag(lamp, &"lit"), "相邻的灯亮")
	_ticks(20)
	assert_false(_flag(ore, &"lit"), "到时熄灭")
	assert_eq(_power(ore), 0, "熄灭后信号归零")
	assert_false(_flag(lamp, &"lit"), "灯灭")

func test_powered_note_block_does_not_play_again_after_save_and_load() -> void:
	_begin()
	_place(Vector3i(5, 64, 8), STONE)
	_place(Vector3i(5, 65, 8), LEVER)
	_place(Vector3i(6, 64, 8), _mc("oak_planks"))
	_place(Vector3i(6, 65, 8), NOTE)
	var lever := Vector3i(5, 65, 8)
	var note := Vector3i(6, 65, 8)
	_settle()
	_clear_plays()
	assert_true(_use(lever), "右键拉杆")
	_ticks(3)
	assert_eq(_plays("note.").size(), 1, "上升沿发声一次")
	assert_eq(bool(Mc.world.get_block_data(note).get("mc:fed", false)), true, "「上一次带电」写进方块数据 mc:fed")
	var ok: bool = await Mc.save.save(SAVE_SLOT)
	assert_true(ok, "存档写盘")
	Mc.entities._clear_all()
	Mc.world._end()
	assert_true(Mc.save.load(SAVE_SLOT), "读档")
	_ticks(2)
	for c_v: Variant in Mc.world._columns.keys():
		var col: Variant = Mc.world._columns[c_v]
		if col != null and col.state < _Column._GENERATED:
			col.state = _Column._GENERATED
	Mc.world._notify_ready(Vector2i.ZERO)
	_ticks(3)
	assert_eq(_plays("note.").size(), 1, "读档后带电的音符盒没有再响一次 %s" % str(_plays("note.")))
	assert_true(_flag(note, &"powered"), "读档后仍带电")
	assert_true(_use(lever), "断电")
	_ticks(3)
	assert_eq(_plays("note.").size(), 1, "断电不响")
	assert_true(_use(lever), "再通电")
	_ticks(3)
	assert_eq(_plays("note.").size(), 2, "新的上升沿再响一次")

func test_powered_note_block_in_an_old_save_without_mc_fed_does_not_play_on_load() -> void:
	_begin()
	_place(Vector3i(5, 64, 8), STONE)
	_place(Vector3i(5, 65, 8), LEVER)
	_place(Vector3i(6, 64, 8), _mc("oak_planks"))
	_place(Vector3i(6, 65, 8), NOTE)
	var lever := Vector3i(5, 65, 8)
	var note := Vector3i(6, 65, 8)
	_settle()
	_clear_plays()
	assert_true(_use(lever), "右键拉杆")
	_ticks(3)
	assert_eq(_plays("note.").size(), 1, "上升沿发声一次")
	var ok: bool = await Mc.save.save(SAVE_SLOT)
	assert_true(ok, "存档写盘")
	var path := "user://mc/slot%d/meta.json" % SAVE_SLOT
	var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(path))
	var cells: Dictionary = ((meta.get("fragments", {}) as Dictionary).get("mc:block_data", {}) as Dictionary).get("data", {})
	var stripped := 0
	for key_v: Variant in cells.keys():
		var cell: Variant = cells[key_v]
		if cell is Dictionary and (cell as Dictionary).has("mc:fed"):
			(cell as Dictionary).erase("mc:fed")
			stripped += 1
	assert_eq(stripped, 1, "前置：写盘的方块数据里有 mc:fed，已按旧引擎写法抹掉")
	var f := FileAccess.open(path, FileAccess.WRITE)
	f.store_string(JSON.stringify(meta))
	f.close()
	Mc.entities._clear_all()
	Mc.world._end()
	assert_true(Mc.save.load(SAVE_SLOT), "读档")
	_ticks(2)
	for c_v: Variant in Mc.world._columns.keys():
		var col: Variant = Mc.world._columns[c_v]
		if col != null and col.state < _Column._GENERATED:
			col.state = _Column._GENERATED
	Mc.world._notify_ready(Vector2i.ZERO)
	_ticks(3)
	assert_eq(_plays("note.").size(), 1, "旧档没有 mc:fed：读档后按当前供电补上，同样不再响一次 %s" % str(_plays("note.")))
	assert_true(_flag(note, &"powered"), "读档后仍带电")
