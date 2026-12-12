extends GutTest

const _Rails := preload("res://mc_engine/internal/automation_rails.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")

const PACK: StringName = &"test:m6_rails"
const HOPPER_ID: StringName = &"test:hopper"
const CHEST_ID: StringName = &"test:chest"
const DISPENSER_ID: StringName = &"test:dispenser"
const DROPPER_ID: StringName = &"test:dropper"
const FIRE_ID: StringName = &"minecraft:fire"
const WATER_ID: StringName = &"minecraft:water"
const LAVA_ID: StringName = &"minecraft:lava"
const STUFF_ID: StringName = &"test:stuff"
const ARROW_ID: StringName = &"minecraft:arrow"
const FLINT_ID: StringName = &"minecraft:flint_and_steel"
const WATER_BUCKET_ID: StringName = &"minecraft:water_bucket"
const LAVA_BUCKET_ID: StringName = &"minecraft:lava_bucket"
const BUCKET_ID: StringName = &"minecraft:bucket"
const ARROWS_TAG: StringName = &"minecraft:arrows"
const ITEM_ENT_ID: StringName = &"mc:item"

const HOPPER_POS := Vector3i(4, 2, 4)
const SIDE_POS := Vector3i(5, 2, 4)
const ABOVE_POS := Vector3i(4, 3, 4)
const DISPENSER_POS := Vector3i(4, 2, 8)
const FRONT_DISPENSER := Vector3i(5, 2, 8)
const DROPPER_POS := Vector3i(4, 2, 12)
const FRONT_DROPPER := Vector3i(5, 2, 12)
const EAST := Vector3i(1, 0, 0)

var _rule_handles: Array[int] = []


func before_each() -> void:
	_register_pack()
	_put_column()


func after_each() -> void:
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	_WorldReset.reset_all(self)
	Mc.blocks._rollback(PACK)
	Mc.items._rollback(PACK)
	Mc.entities._rollback(PACK)
	Mc.packs._loading_id = &""


func test_hopper_pull_push_cooldown_and_lock() -> void:
	_set_rules({"hopper_cooldown_ticks": 8})
	_place(HOPPER_POS, HOPPER_ID)
	_place(ABOVE_POS, CHEST_ID)
	_place(SIDE_POS, CHEST_ID)
	_fill(ABOVE_POS, 0, STUFF_ID, 3)
	_fill(HOPPER_POS, 0, STUFF_ID, 1)
	var res: Dictionary = _Rails.tick_hopper(HOPPER_POS, EAST, false, 100)
	assert_false(bool(res.locked), "未充能不锁止")
	assert_true(bool(res.pushed), "同刻推入侧向箱子")
	assert_true(bool(res.pulled), "同刻从上方箱子抽取")
	assert_eq(Mc.world.get_container(ABOVE_POS).get_slot(0).count, 2, "上箱 3 → 2")
	assert_eq(Mc.world.get_container(HOPPER_POS).get_slot(0).count, 1, "漏斗推 1 抽 1 余 1")
	assert_eq(Mc.world.get_container(SIDE_POS).get_slot(0).count, 1, "侧箱 0 → 1")
	assert_eq(int(Mc.world.get_block_data(HOPPER_POS).get("next_tick", -1)), 108,
		"传输后 next_tick = 100 + 8")
	var moved := 0
	for tick_n in range(101, 108):
		var step: Dictionary = _Rails.tick_hopper(HOPPER_POS, EAST, false, tick_n)
		if bool(step.pushed) or bool(step.pulled):
			moved += 1
	assert_eq(moved, 0, "8 刻冷却内零传输")
	assert_eq(Mc.world.get_container(ABOVE_POS).get_slot(0).count, 2, "冷却内上箱不动")
	assert_eq(Mc.world.get_container(SIDE_POS).get_slot(0).count, 1, "冷却内侧箱不动")
	res = _Rails.tick_hopper(HOPPER_POS, EAST, false, 108)
	assert_true(bool(res.pushed) and bool(res.pulled), "到期恢复推拉")
	assert_eq(Mc.world.get_container(ABOVE_POS).get_slot(0).count, 1, "上箱 2 → 1")
	assert_eq(Mc.world.get_container(SIDE_POS).get_slot(0).count, 2, "侧箱 1 → 2")
	res = _Rails.tick_hopper(HOPPER_POS, EAST, true, 200)
	assert_true(bool(res.locked), "红石充能锁止")
	assert_false(bool(res.pushed), "锁止不推")
	assert_false(bool(res.pulled), "锁止不拉")
	assert_eq(Mc.world.get_container(ABOVE_POS).get_slot(0).count, 1, "锁止上箱不动")
	assert_eq(Mc.world.get_container(SIDE_POS).get_slot(0).count, 2, "锁止侧箱不动")


func test_hopper_sucks_item_entity() -> void:
	_set_rules({"hopper_cooldown_ticks": 8})
	_place(HOPPER_POS, HOPPER_ID)
	var above := Vector3(HOPPER_POS) + Vector3(0.5, 1.2, 0.5)
	var ent := Mc.entities.spawn(ITEM_ENT_ID, above, {
		"stack": {"item_id": String(STUFF_ID), "count": 1, "data": {}},
		"thrown": false,
	})
	assert_not_null(ent, "前置：上方掉落实体")
	await _frames(2)
	var res: Dictionary = _Rails.tick_hopper(HOPPER_POS, EAST, false, 50)
	assert_true(bool(res.pulled), "吸走 1 件")
	assert_false(bool(res.pushed), "前方无容器不推")
	var inv := Mc.world.get_container(HOPPER_POS)
	assert_eq(inv.get_slot(0).item_id, STUFF_ID, "漏斗收入 STUFF")
	assert_eq(inv.get_slot(0).count, 1, "漏斗 1 件")
	assert_eq(_entity_count(ITEM_ENT_ID), 0, "耗尽掉落实体已 despawn")
	var ent2 := Mc.entities.spawn(ITEM_ENT_ID, above, {
		"stack": {"item_id": String(STUFF_ID), "count": 2, "data": {}},
		"thrown": false,
	})
	assert_not_null(ent2, "前置：第二件掉落实体")
	await _frames(2)
	res = _Rails.tick_hopper(HOPPER_POS, EAST, false, 60)
	assert_true(bool(res.pulled), "再吸 1 件")
	assert_eq(inv.get_slot(0).count, 2, "同物合并至 2 件")
	assert_eq(_entity_count(ITEM_ENT_ID), 1, "未耗尽实体保留")
	var left := _find_entity(ITEM_ENT_ID)
	assert_not_null(left, "残留实体可查")
	if left != null:
		assert_eq(int(left.data.get("stack", {}).get("count", -1)), 1, "实体余 1 件")


func test_dispenser_arrow_flint_and_buckets() -> void:
	_set_rules({"arrow_speed": 40.0, "arrow_damage": [3.0, 4.0]})
	_place(DISPENSER_POS, DISPENSER_ID)
	var rng := RandomNumberGenerator.new()
	rng.seed = 20261212
	_fill(DISPENSER_POS, 0, ARROW_ID, 3)
	var res: Dictionary = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "发射器射箭")
	assert_eq(Mc.world.get_container(DISPENSER_POS).get_slot(0).count, 2, "箭 −1")
	assert_eq(_entity_count(ARROW_ID), 1, "投射物生成")
	var proj := _find_entity(ARROW_ID)
	assert_not_null(proj, "投射物可查")
	if proj != null:
		assert_almost_eq(proj.position.x, 5.5, 0.001, "箭在前方格中心")
		assert_almost_eq(proj.velocity.x, 40.0, 0.001, "launch 速度 = arrow_speed")
		proj.despawn(false)
	_clear_slot(DISPENSER_POS, 0)
	_place_air(FRONT_DISPENSER)
	_fill(DISPENSER_POS, 0, FLINT_ID, 1)
	res = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "打火石点火")
	assert_eq(Mc.world.get_block(FRONT_DISPENSER).def_id, FIRE_ID, "前方空气格燃起 minecraft:fire")
	var flint_stack := Mc.world.get_container(DISPENSER_POS).get_slot(0)
	assert_eq(flint_stack.item_id, FLINT_ID, "打火石保留在槽")
	assert_eq(int(flint_stack.data.get("damage", -1)), 1, "耐久扣 1")
	_clear_slot(DISPENSER_POS, 0)
	_place_air(FRONT_DISPENSER)
	_fill(DISPENSER_POS, 0, WATER_BUCKET_ID, 1)
	res = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "水桶倾倒")
	assert_eq(Mc.world.get_block(FRONT_DISPENSER).def_id, WATER_ID, "倒出 minecraft:water 源")
	assert_eq(Mc.world.get_container(DISPENSER_POS).get_slot(0).item_id, BUCKET_ID, "换回空桶")
	assert_eq(Mc.world.get_container(DISPENSER_POS).get_slot(0).count, 1, "空桶 1 件")
	_clear_slot(DISPENSER_POS, 0)
	_place_air(FRONT_DISPENSER)
	_fill(DISPENSER_POS, 0, LAVA_BUCKET_ID, 1)
	res = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "岩浆桶倾倒")
	assert_eq(Mc.world.get_block(FRONT_DISPENSER).def_id, LAVA_ID, "倒出 minecraft:lava 源")
	assert_eq(Mc.world.get_container(DISPENSER_POS).get_slot(0).item_id, BUCKET_ID, "岩浆桶也换回空桶")


func test_dropper_moves_to_container_and_throws() -> void:
	_set_rules({"item_throw_speed": 0.5})
	_place(DROPPER_POS, DROPPER_ID)
	_place(FRONT_DROPPER, CHEST_ID)
	var rng := RandomNumberGenerator.new()
	rng.seed = 42
	_fill(DROPPER_POS, 0, STUFF_ID, 2)
	var res: Dictionary = _Rails.fire_dispenser(DROPPER_POS, EAST, false, rng)
	assert_true(bool(res.fired), "投掷器向容器移物")
	assert_eq(Mc.world.get_container(FRONT_DROPPER).get_slot(0).count, 1, "前箱收入 1")
	assert_eq(Mc.world.get_container(DROPPER_POS).get_slot(0).count, 1, "投掷器余 1")
	assert_eq(_entity_count(ITEM_ENT_ID), 0, "移物不吐实体")
	_place_air(FRONT_DROPPER)
	_fill(DROPPER_POS, 0, STUFF_ID, 1)
	res = _Rails.fire_dispenser(DROPPER_POS, EAST, false, rng)
	assert_true(bool(res.fired), "投掷器向空气吐出")
	assert_null(Mc.world.get_container(FRONT_DROPPER), "前格为空气无容器")
	assert_true(Mc.world.get_container(DROPPER_POS).get_slot(0).is_empty(), "槽清空")
	assert_eq(_entity_count(ITEM_ENT_ID), 1, "吐出 1 个 mc:item")
	var dropped := _find_entity(ITEM_ENT_ID)
	assert_not_null(dropped, "吐出实体可查")
	if dropped != null:
		assert_eq(StringName(String(dropped.data.get("stack", {}).get("item_id", ""))), STUFF_ID,
			"吐出 STUFF")
		assert_eq(int(dropped.data.get("stack", {}).get("count", -1)), 1, "吐 1 件")
		assert_true(bool(dropped.data.get("thrown", false)), "thrown = true")
		assert_almost_eq(dropped.velocity.x, 10.0, 0.001, "沿 dir 推出（0.5 × 20 格/秒）")


func test_minecart_powered_brake_detector_and_curve() -> void:
	_set_rules({"rail_max_speed": 0.4, "rail_boost_accel": 0.06})
	var res: Dictionary = _Rails.step_minecart(Vector3(4.5, 2, 4.5), Vector3(0.2, 0, 0),
		&"powered", Vector3(1, 0, 0), true)
	assert_true(bool(res.on_rail), "充能轨在轨")
	assert_almost_eq((res.vel as Vector3).x, 0.26, 0.0001, "通电沿切向加速 +boost")
	var vel: Vector3 = res.vel
	for i in range(8):
		res = _Rails.step_minecart(Vector3(4.5, 2, 4.5), vel, &"powered", Vector3(1, 0, 0), true)
		vel = res.vel
	assert_almost_eq(vel.x, 0.4, 0.0001, "钳速至 rail_max_speed")
	assert_eq(int(res.detector_signal), 0, "充能轨无信号")
	res = _Rails.step_minecart(Vector3(4.5, 2, 4.5), Vector3.ZERO, &"powered", Vector3(1, 0, 0), true)
	assert_almost_eq((res.vel as Vector3).x, 0.06, 0.0001, "静止给启动初速")
	var brake: Dictionary = _Rails.step_minecart(Vector3(4.5, 2, 4.5), Vector3(0.4, 0, 0),
		&"powered", Vector3(1, 0, 0), false)
	assert_almost_eq((brake.vel as Vector3).x, 0.2, 0.0001, "断电制动 ×0.5")
	brake = _Rails.step_minecart(Vector3(4.5, 2, 4.5), brake.vel, &"powered", Vector3(1, 0, 0), false)
	assert_almost_eq((brake.vel as Vector3).x, 0.1, 0.0001, "继续制动")
	brake = _Rails.step_minecart(Vector3(4.5, 2, 4.5), brake.vel, &"powered", Vector3(1, 0, 0), false)
	assert_true((brake.vel as Vector3) == Vector3.ZERO, "三步停稳归零")
	res = _Rails.step_minecart(Vector3(4.5, 2, 4.5), Vector3(0.3, 0, 0), &"detector",
		Vector3(1, 0, 0), false)
	assert_eq(int(res.detector_signal), 15, "探测轨输出信号 15")
	assert_almost_eq((res.vel as Vector3).x, 0.3, 0.0001, "探测轨保持速度")
	res = _Rails.step_minecart(Vector3(4.5, 2, 4.5), Vector3(0.3, 0, 0.3), &"rail",
		Vector3(0, 0, 1), false)
	var turned: Vector3 = res.vel
	assert_almost_eq(turned.x, 0, 0.0001, "弯轨清掉旧轴分量")
	assert_almost_eq(turned.z, 0.3, 0.0001, "弯轨沿新切向保留速度")
	assert_true(bool(res.on_rail), "普通轨在轨")


func test_zero_pack_silent() -> void:
	_place(HOPPER_POS, HOPPER_ID)
	_place(ABOVE_POS, CHEST_ID)
	_fill(ABOVE_POS, 0, STUFF_ID, 3)
	var res: Dictionary = _Rails.tick_hopper(HOPPER_POS, EAST, false, 100)
	assert_false(bool(res.locked), "零包不锁")
	assert_false(bool(res.pushed), "零包冷却 0 → 不推")
	assert_false(bool(res.pulled), "零包冷却 0 → 不拉")
	assert_eq(Mc.world.get_container(ABOVE_POS).get_slot(0).count, 3, "零包不搬运")
	assert_true(Mc.world.get_block_data(HOPPER_POS).is_empty(), "零包不写 next_tick")
	res = _Rails.tick_hopper(HOPPER_POS, EAST, true, 100)
	assert_true(bool(res.locked), "零包仍响应红石锁止")
	res = _Rails.step_minecart(Vector3(4.5, 2, 4.5), Vector3(0.3, 0, 0), &"powered",
		Vector3(1, 0, 0), true)
	assert_true((res.vel as Vector3) == Vector3(0.3, 0, 0), "零包铁轨返回原速")
	assert_eq(int(res.detector_signal), 0, "零包探测轨无信号")
	assert_false(bool(res.on_rail), "零包不在轨")


func _register_pack() -> void:
	Mc.blocks._rollback(PACK)
	Mc.items._rollback(PACK)
	Mc.entities._rollback(PACK)
	Mc.packs._loading_id = PACK
	Mc.blocks._begin_pack(PACK)
	var hopper := McBlockDef.new()
	hopper.id = HOPPER_ID
	hopper.inventory_size = 5
	Mc.blocks.register(hopper)
	var chest := McBlockDef.new()
	chest.id = CHEST_ID
	chest.inventory_size = 27
	Mc.blocks.register(chest)
	var dispenser := McBlockDef.new()
	dispenser.id = DISPENSER_ID
	dispenser.inventory_size = 9
	Mc.blocks.register(dispenser)
	var dropper := McBlockDef.new()
	dropper.id = DROPPER_ID
	dropper.inventory_size = 9
	Mc.blocks.register(dropper)
	var fire := McBlockDef.new()
	fire.id = FIRE_ID
	Mc.blocks.register(fire)
	var water := McBlockDef.new()
	water.id = WATER_ID
	water.is_fluid = true
	water.is_replaceable = true
	water.hitbox = "none"
	Mc.blocks.register(water)
	var lava := McBlockDef.new()
	lava.id = LAVA_ID
	lava.is_fluid = true
	lava.is_replaceable = true
	lava.hitbox = "none"
	Mc.blocks.register(lava)
	Mc.blocks._end_pack()
	Mc.items._begin_pack(PACK)
	var stuff := McItemDef.new()
	stuff.id = STUFF_ID
	Mc.items.register(stuff)
	var arrow := McItemDef.new()
	arrow.id = ARROW_ID
	var arrow_tags: Array[StringName] = [ARROWS_TAG]
	arrow.tags = arrow_tags
	Mc.items.register(arrow)
	var flint := McItemDef.new()
	flint.id = FLINT_ID
	flint.max_stack = 1
	flint.durability = 64
	Mc.items.register(flint)
	var wb := McItemDef.new()
	wb.id = WATER_BUCKET_ID
	wb.max_stack = 16
	Mc.items.register(wb)
	var lb := McItemDef.new()
	lb.id = LAVA_BUCKET_ID
	lb.max_stack = 16
	Mc.items.register(lb)
	var bucket := McItemDef.new()
	bucket.id = BUCKET_ID
	bucket.max_stack = 16
	Mc.items.register(bucket)
	Mc.items._end_pack()
	Mc.entities._begin_pack(PACK)
	var proj := McEntityDef.new()
	proj.id = ARROW_ID
	proj.kind = &"projectile"
	proj.physics_kind = &"ballistic"
	proj.despawns = true
	Mc.entities.register(proj)
	Mc.entities._end_pack()
	Mc.packs._loading_id = &""


func _set_rules(table: Dictionary) -> void:
	_rule_handles.append(Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		return table.get(name, d)))


func _put_column() -> void:
	var col := _Column.new(0, 0)
	col.state = _Column._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)


func _place(pos: Vector3i, id: StringName) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id), &"generation"), "edit %s" % str(pos))


func _place_air(pos: Vector3i) -> void:
	assert_true(Mc.world.edit(pos, McBlockState.new(), &"generation"), "air %s" % str(pos))


func _fill(pos: Vector3i, slot: int, id: StringName, count: int) -> void:
	var inv := Mc.world.get_container(pos)
	assert_not_null(inv, "container %s" % str(pos))
	if inv == null:
		return
	var s := McStack.new()
	s.item_id = id
	s.count = count
	inv.set_slot(slot, s)


func _clear_slot(pos: Vector3i, slot: int) -> void:
	var inv := Mc.world.get_container(pos)
	if inv != null:
		inv.set_slot(slot, McStack.new())


func _entity_count(id: StringName) -> int:
	var n := 0
	for ent in Mc.entities.all():
		if ent.def != null and ent.def.id == id:
			n += 1
	return n


func _find_entity(id: StringName) -> McEntity:
	for ent in Mc.entities.all():
		if ent.def != null and ent.def.id == id:
			return ent
	return null


func _frames(n: int) -> void:
	for i in range(n):
		await get_tree().physics_frame
