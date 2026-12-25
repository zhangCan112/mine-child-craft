extends GutTest

const _Rails := preload("res://mc_engine/internal/automation_rails.gd")
const _Shapes := preload("res://mc_engine/internal/rail_shapes.gd")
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
const BASE_ID: StringName = &"test:base"
const FLAME_ID: StringName = &"test:flame"
const SPARK_ID: StringName = &"test:spark"
const BOOM_ID: StringName = &"test:boom"
const BOOM_ENT_ID: StringName = &"test:boom_ent"
const CART_ID: StringName = &"test:cart"
const CART_ENT_ID: StringName = &"test:cart_ent"
const CART_RAIL_ID: StringName = &"test:cart_rail"
const CART_POS := Vector3(4.5, 2, 4.5)
const CART_CELL := Vector3i(4, 2, 4)
const NORTH := Vector3i(0, 0, -1)
const SOUTH := Vector3i(0, 0, 1)
const WEST := Vector3i(-1, 0, 0)
const TRACK_ID: StringName = &"test:track"
const TRACK_TAG: StringName = &"test:track_tag"
const PELLET_ID: StringName = &"test:pellet"
const PELLET_ENT_ID: StringName = &"test:pellet_ent"
const OVEN_ID: StringName = &"test:oven"
const OVEN_TAG: StringName = &"test:oven_tag"
const ORE_ID: StringName = &"test:ore"
const COAL_ID: StringName = &"test:coal"
const FUELS_TAG: StringName = &"test:fuels"
const GOO_JUG_ID: StringName = &"test:goo_jug"
const EMPTY_JUG_ID: StringName = &"test:empty_jug"
const FUSE_RULE: StringName = &"tnt_fuse_ticks"

const HOPPER_POS := Vector3i(4, 2, 4)
const SIDE_POS := Vector3i(5, 2, 4)
const ABOVE_POS := Vector3i(4, 3, 4)
const DISPENSER_POS := Vector3i(4, 2, 8)
const FRONT_DISPENSER := Vector3i(5, 2, 8)
const UNDER_FRONT := Vector3i(5, 1, 8)
const DROPPER_POS := Vector3i(4, 2, 12)
const FRONT_DROPPER := Vector3i(5, 2, 12)
const EAST := Vector3i(1, 0, 0)
const UP := Vector3i(0, 1, 0)
const DOWN := Vector3i(0, -1, 0)
const OVEN_POS := Vector3i(10, 2, 4)
const OVEN_TOP_HOPPER := Vector3i(10, 3, 4)
const OVEN_SIDE_HOPPER := Vector3i(9, 2, 4)
const OVEN_UNDER_HOPPER := Vector3i(10, 1, 4)
const OVEN_LOW_POS := Vector3i(10, 2, 6)
const OVEN_LOW_HOPPER := Vector3i(10, 1, 6)
const SIDE_OVEN_POS := Vector3i(10, 2, 5)
const SIDE_DROPPER_POS := Vector3i(9, 2, 5)
const ABOVE_OVEN_DROPPER := Vector3i(10, 3, 5)
const UNDER_OVEN_DROPPER := Vector3i(10, 1, 5)
const FLOW_ABOVE := Vector3i(4, 3, 2)
const FLOW_HOPPER := Vector3i(4, 2, 2)
const FLOW_BELOW := Vector3i(4, 1, 2)
const FULL_ABOVE := Vector3i(6, 3, 2)
const FULL_HOPPER := Vector3i(6, 2, 2)
const FULL_BELOW := Vector3i(6, 1, 2)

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
	Mc.recipes._rollback(PACK)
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


func test_hopper_pushes_before_it_pulls_so_a_full_hopper_keeps_flowing() -> void:
	_set_rules({"hopper_cooldown_ticks": 8})
	_place(FULL_HOPPER, HOPPER_ID)
	_place(FULL_ABOVE, CHEST_ID)
	_place(FULL_BELOW, CHEST_ID)
	for i in range(5):
		_fill(FULL_HOPPER, i, STUFF_ID, 64)
	_fill(FULL_ABOVE, 0, STUFF_ID, 4)
	var hopper := Mc.world.get_container(FULL_HOPPER)
	assert_eq(hopper.add(Mc.items.stack(STUFF_ID, 1)), 1, "前置：漏斗五格都叠满，再放不进任何东西")
	var res: Dictionary = _Rails.tick_hopper(FULL_HOPPER, DOWN, false, 100)
	assert_true(bool(res.pushed), "满漏斗先推 1 件")
	assert_true(bool(res.pulled), "推完腾出空位，同一刻再抽 1 件")
	assert_eq(Mc.world.get_container(FULL_BELOW).count_of(STUFF_ID), 1, "下箱 +1")
	assert_eq(Mc.world.get_container(FULL_ABOVE).count_of(STUFF_ID), 3, "上箱 −1")
	assert_eq(hopper.count_of(STUFF_ID), 320, "漏斗仍是满的")


func test_hopper_moves_one_item_through_per_cycle_after_the_first_pull() -> void:
	_set_rules({"hopper_cooldown_ticks": 8})
	_place(FLOW_HOPPER, HOPPER_ID)
	_place(FLOW_ABOVE, CHEST_ID)
	_place(FLOW_BELOW, CHEST_ID)
	_fill(FLOW_ABOVE, 0, STUFF_ID, 5)
	var hopper := Mc.world.get_container(FLOW_HOPPER)
	var upper := Mc.world.get_container(FLOW_ABOVE)
	var lower := Mc.world.get_container(FLOW_BELOW)
	var first: Dictionary = _Rails.tick_hopper(FLOW_HOPPER, DOWN, false, 100)
	assert_false(bool(first.pushed), "漏斗是空的，第一个周期推不动")
	assert_true(bool(first.pulled), "第一个周期只抽 1 件")
	assert_eq(upper.count_of(STUFF_ID), 4, "上箱 5 → 4")
	assert_eq(lower.count_of(STUFF_ID), 0, "下箱还是空的")
	assert_eq(hopper.count_of(STUFF_ID), 1, "漏斗 1 件")
	for cycle in range(1, 4):
		for tick_n in range(100 + (cycle - 1) * 8 + 1, 100 + cycle * 8):
			var idle: Dictionary = _Rails.tick_hopper(FLOW_HOPPER, DOWN, false, tick_n)
			assert_false(bool(idle.pushed) or bool(idle.pulled), "冷却内零传输（刻 %d）" % tick_n)
		assert_eq(lower.count_of(STUFF_ID), cycle - 1, "冷却内下箱不动")
		var step: Dictionary = _Rails.tick_hopper(FLOW_HOPPER, DOWN, false, 100 + cycle * 8)
		assert_true(bool(step.pushed) and bool(step.pulled), "第 %d 个周期先推后抽" % (cycle + 1))
		assert_eq(lower.count_of(STUFF_ID), cycle, "每个周期恰有 1 件从上箱转到下箱")
		assert_eq(upper.count_of(STUFF_ID), 4 - cycle, "上箱每个周期 −1")
		assert_eq(hopper.count_of(STUFF_ID), 1, "漏斗存量不变")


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


func test_hopper_routing_sends_items_by_face_and_filter() -> void:
	_set_rules({"hopper_cooldown_ticks": 8, "hopper_routing": _oven_routing()})
	_place(OVEN_POS, OVEN_ID)
	_place(OVEN_TOP_HOPPER, HOPPER_ID)
	_place(OVEN_SIDE_HOPPER, HOPPER_ID)
	_place(OVEN_UNDER_HOPPER, HOPPER_ID)
	var oven := Mc.world.get_container(OVEN_POS)
	_fill(OVEN_TOP_HOPPER, 0, ORE_ID, 1)
	var top: Dictionary = _Rails.tick_hopper(OVEN_TOP_HOPPER, DOWN, false, 100)
	assert_true(bool(top.pushed), "顶面：推进熔炉类容器")
	assert_eq(oven.get_slot(0).item_id, ORE_ID, "顶面只进原料格")
	_fill(OVEN_SIDE_HOPPER, 0, ORE_ID, 1)
	var side: Dictionary = _Rails.tick_hopper(OVEN_SIDE_HOPPER, EAST, false, 100)
	assert_false(bool(side.pushed), "侧面：燃料格空着也不放不是燃料的物品")
	assert_eq(Mc.world.get_container(OVEN_SIDE_HOPPER).get_slot(0).count, 1, "矿石留在漏斗里")
	assert_true(oven.get_slot(1).is_empty(), "燃料格里没有矿石")
	assert_eq(oven.count_of(ORE_ID), 1, "原料格没有被侧面塞进东西")
	_fill(OVEN_SIDE_HOPPER, 1, COAL_ID, 1)
	side = _Rails.tick_hopper(OVEN_SIDE_HOPPER, EAST, false, 108)
	assert_true(bool(side.pushed), "逐槽试到能放进去的那一件")
	assert_eq(oven.get_slot(1).item_id, COAL_ID, "侧面只进燃料格")
	assert_eq(oven.get_slot(1).count, 1, "煤进了燃料格")
	assert_eq(Mc.world.get_container(OVEN_SIDE_HOPPER).get_slot(0).item_id, ORE_ID,
		"进不去的矿石仍留在第一格")
	_fill(OVEN_SIDE_HOPPER, 0, COAL_ID, 1)
	side = _Rails.tick_hopper(OVEN_SIDE_HOPPER, EAST, false, 116)
	assert_true(bool(side.pushed), "并进燃料格里已有的煤")
	assert_eq(oven.get_slot(1).count, 2, "煤进了燃料格")
	oven.set_slot(1, Mc.items.stack(COAL_ID, 64))
	_fill(OVEN_SIDE_HOPPER, 0, COAL_ID, 1)
	side = _Rails.tick_hopper(OVEN_SIDE_HOPPER, EAST, false, 124)
	assert_false(bool(side.pushed), "燃料格叠到上限就不再放")
	assert_eq(oven.get_slot(1).count, 64, "燃料格没有超过堆叠上限")
	oven.set_slot(1, Mc.items.stack(COAL_ID, 3))
	oven.set_slot(2, Mc.items.stack(ORE_ID, 2))
	var under: Dictionary = _Rails.tick_hopper(OVEN_UNDER_HOPPER, EAST, false, 100)
	assert_true(bool(under.pulled), "下方漏斗从熔炉类容器抽")
	assert_eq(oven.get_slot(2).count, 1, "只抽产物格")
	assert_eq(oven.get_slot(1).count, 3, "燃料格不动")
	oven.set_slot(2, McStack.new())
	under = _Rails.tick_hopper(OVEN_UNDER_HOPPER, EAST, false, 108)
	assert_false(bool(under.pulled), "产物格空了就不抽")
	assert_eq(oven.get_slot(1).count, 3, "仍不碰燃料格")


func test_hopper_routing_rejects_unlisted_face_and_leaves_unrouted_containers_generic() -> void:
	_set_rules({"hopper_cooldown_ticks": 8, "hopper_routing": _oven_routing()})
	_place(OVEN_LOW_POS, OVEN_ID)
	_place(OVEN_LOW_HOPPER, HOPPER_ID)
	_fill(OVEN_LOW_HOPPER, 0, ORE_ID, 1)
	var res: Dictionary = _Rails.tick_hopper(OVEN_LOW_HOPPER, UP, false, 100)
	assert_false(bool(res.pushed), "没有登记的面（底面）不放")
	assert_eq(Mc.world.get_container(OVEN_LOW_HOPPER).get_slot(0).count, 1, "物品留在漏斗里")
	assert_eq(Mc.world.get_container(OVEN_LOW_POS).count_of(ORE_ID), 0, "容器里没有东西")
	_place(HOPPER_POS, HOPPER_ID)
	_place(SIDE_POS, CHEST_ID)
	_fill(HOPPER_POS, 0, ORE_ID, 1)
	res = _Rails.tick_hopper(HOPPER_POS, EAST, false, 100)
	assert_true(bool(res.pushed), "没有登记路由的容器照旧通用转移")
	assert_eq(Mc.world.get_container(SIDE_POS).get_slot(0).item_id, ORE_ID, "箱子第一格收入")


func test_hopper_routing_matches_blocks_by_tag_and_tries_groups_in_order() -> void:
	_set_rules({"hopper_cooldown_ticks": 8, "hopper_routing": {"#" + String(OVEN_TAG): {
		"insert": {"top": [{"slots": [0], "items": [String(ORE_ID)]}, {"slots": [2]}]},
		"extract": [1],
	}}})
	_place(OVEN_POS, OVEN_ID)
	_place(OVEN_TOP_HOPPER, HOPPER_ID)
	_place(OVEN_SIDE_HOPPER, HOPPER_ID)
	_place(OVEN_UNDER_HOPPER, HOPPER_ID)
	var oven := Mc.world.get_container(OVEN_POS)
	_fill(OVEN_SIDE_HOPPER, 0, STUFF_ID, 1)
	var res: Dictionary = _Rails.tick_hopper(OVEN_SIDE_HOPPER, EAST, false, 100)
	assert_false(bool(res.pushed), "侧面没有登记 → 不放")
	assert_eq(Mc.world.get_container(OVEN_SIDE_HOPPER).get_slot(0).count, 1, "物品留在漏斗里")
	assert_true(oven.get_slot(2).is_empty(), "第三格什么都收，但侧面没有登记就进不来")
	_fill(OVEN_TOP_HOPPER, 0, ORE_ID, 1)
	res = _Rails.tick_hopper(OVEN_TOP_HOPPER, DOWN, false, 100)
	assert_true(bool(res.pushed), "按 #标签 找到路由")
	assert_eq(oven.get_slot(0).item_id, ORE_ID, "第一组：原料进第一格")
	_fill(OVEN_TOP_HOPPER, 0, STUFF_ID, 1)
	res = _Rails.tick_hopper(OVEN_TOP_HOPPER, DOWN, false, 108)
	assert_true(bool(res.pushed), "不合约定的物品接着试下一组")
	assert_eq(oven.get_slot(2).item_id, STUFF_ID, "第二组：任何物品进第三格")
	oven.set_slot(1, Mc.items.stack(COAL_ID, 2))
	res = _Rails.tick_hopper(OVEN_UNDER_HOPPER, EAST, false, 100)
	assert_true(bool(res.pulled), "下方的漏斗按 extract 抽取")
	assert_eq(oven.get_slot(1).count, 1, "只抽第二格")
	assert_eq(oven.get_slot(0).count, 1, "第一格不动")
	assert_eq(oven.get_slot(2).count, 1, "第三格不动")
	assert_eq(Mc.world.get_container(OVEN_UNDER_HOPPER).get_slot(0).item_id, COAL_ID,
		"抽到的是第二格的煤")


func test_dropper_inserts_through_the_side_routing_and_stays_when_rejected() -> void:
	_set_rules({"hopper_cooldown_ticks": 8, "hopper_routing": _oven_routing(),
		"item_throw_speed": 0.5})
	_place(SIDE_OVEN_POS, OVEN_ID)
	_place(SIDE_DROPPER_POS, DROPPER_ID)
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	var oven := Mc.world.get_container(SIDE_OVEN_POS)
	var dropper := Mc.world.get_container(SIDE_DROPPER_POS)
	_fill(SIDE_DROPPER_POS, 0, ORE_ID, 1)
	var res: Dictionary = _Rails.fire_dispenser(SIDE_DROPPER_POS, EAST, false, rng)
	assert_false(bool(res.fired), "燃料格空着也拒收不是燃料的物品 → 不触发")
	assert_true(oven.get_slot(1).is_empty(), "矿石没有进容器")
	assert_eq(dropper.get_slot(0).count, 1, "矿石留在投掷器里")
	assert_eq(_entity_count(ITEM_ENT_ID), 0, "也不弹出")
	_fill(SIDE_DROPPER_POS, 0, COAL_ID, 1)
	res = _Rails.fire_dispenser(SIDE_DROPPER_POS, EAST, false, rng)
	assert_true(bool(res.fired), "投掷器把燃料转进熔炉类容器")
	assert_eq(oven.get_slot(1).item_id, COAL_ID, "侧面只进燃料格")
	assert_true(dropper.get_slot(0).is_empty(), "转进去的物品离开投掷器")
	oven.set_slot(1, Mc.items.stack(COAL_ID, 64))
	_fill(SIDE_DROPPER_POS, 0, COAL_ID, 1)
	res = _Rails.fire_dispenser(SIDE_DROPPER_POS, EAST, false, rng)
	assert_false(bool(res.fired), "燃料格叠满 → 拒收，不触发")
	assert_eq(dropper.get_slot(0).count, 1, "煤留在投掷器里")
	assert_eq(_entity_count(ITEM_ENT_ID), 0, "也不弹出")


func test_dropper_inserts_through_the_face_it_points_at() -> void:
	_set_rules({"hopper_cooldown_ticks": 8, "hopper_routing": _oven_routing(),
		"item_throw_speed": 0.5})
	_place(SIDE_OVEN_POS, OVEN_ID)
	_place(ABOVE_OVEN_DROPPER, DROPPER_ID)
	_place(UNDER_OVEN_DROPPER, DROPPER_ID)
	var oven := Mc.world.get_container(SIDE_OVEN_POS)
	var under := Mc.world.get_container(UNDER_OVEN_DROPPER)
	var rng := RandomNumberGenerator.new()
	rng.seed = 43
	_fill(ABOVE_OVEN_DROPPER, 0, COAL_ID, 1)
	var res: Dictionary = _Rails.fire_dispenser(ABOVE_OVEN_DROPPER, DOWN, false, rng)
	assert_true(bool(res.fired), "上方的投掷器朝下：按容器的顶面收，顶面什么都收")
	assert_eq(oven.get_slot(0).item_id, COAL_ID, "从顶面进来的一律落原料格")
	assert_true(oven.get_slot(1).is_empty(), "没有因为它是燃料就落进燃料格")
	oven.set_slot(0, McStack.new())
	_fill(UNDER_OVEN_DROPPER, 0, COAL_ID, 1)
	res = _Rails.fire_dispenser(UNDER_OVEN_DROPPER, UP, false, rng)
	assert_false(bool(res.fired), "下方的投掷器朝上：容器的底面没有登记 → 不触发")
	assert_eq(under.get_slot(0).count, 1, "煤留在投掷器里")
	assert_eq(_entity_count(ITEM_ENT_ID), 0, "也不弹出")
	assert_true(oven.get_slot(1).is_empty(), "燃料格没有煤")
	_fill(UNDER_OVEN_DROPPER, 0, ORE_ID, 1)
	res = _Rails.fire_dispenser(UNDER_OVEN_DROPPER, UP, false, rng)
	assert_false(bool(res.fired), "矿石同样转不进底面")
	assert_eq(oven.count_of(ORE_ID), 0, "容器里没有矿石")


func test_dispenser_behavior_table_launch_projectile() -> void:
	_set_rules({"arrow_speed": 40.0, "arrow_damage": [3.0, 4.0], "potion_speed": 30.0,
		"potion_splash_radius": 1.5, "dispenser_behaviors": _behaviors()})
	_place(DISPENSER_POS, DISPENSER_ID)
	var rng := RandomNumberGenerator.new()
	rng.seed = 20261212
	_fill(DISPENSER_POS, 0, ARROW_ID, 3)
	var res: Dictionary = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "表里 #minecraft:arrows → launch_projectile")
	assert_eq(Mc.world.get_container(DISPENSER_POS).get_slot(0).count, 2, "箭 −1")
	var proj := _find_entity(ARROW_ID)
	assert_not_null(proj, "投射物生成")
	if proj != null:
		assert_almost_eq(proj.position.x, 5.5, 0.001, "在前方格中心")
		assert_almost_eq(proj.velocity.x, 40.0, 0.001, "速度取 speed 指的 rule")
		var dmg := float(proj.data.get("damage", 0.0))
		assert_true(dmg >= 3.0 and dmg <= 4.0, "伤害取 damage 指的 rule 区间（实测 %s）" % dmg)
		proj.despawn(false)
	var inv := Mc.world.get_container(DISPENSER_POS)
	var fx: Array = [{"id": "test:haste"}]
	inv.set_slot(0, Mc.items.stack(PELLET_ID, 2, {"effects": fx}))
	res = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "另一种投射物也走 launch_projectile")
	assert_eq(inv.get_slot(0).count, 1, "投掷物 −1")
	var pellet := _find_entity(PELLET_ENT_ID)
	assert_not_null(pellet, "投射物生成")
	if pellet != null:
		assert_almost_eq(pellet.velocity.x, 30.0, 0.001, "速度取自己的 speed")
		assert_almost_eq(float(pellet.data.get("blast", 0.0)), 1.5, 0.001,
			"rules：实体数据取 rule 值")
		assert_eq(pellet.data.get("effects", []), fx, "carry：物品数据随投射物走")
		pellet.despawn(false)


func test_dispenser_behavior_table_place_block_wears_tool_and_needs_support() -> void:
	_set_rules({"dispenser_behaviors": _behaviors(), "item_throw_speed": 0.5})
	_place(DISPENSER_POS, DISPENSER_ID)
	var rng := RandomNumberGenerator.new()
	rng.seed = 11
	_fill(DISPENSER_POS, 0, SPARK_ID, 1)
	var res: Dictionary = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(Mc.world.get_block(FRONT_DISPENSER).is_air(), "脚下没有支撑不放火")
	assert_eq(_entity_count(ITEM_ENT_ID), 1, "动作不成立 → 按投掷器方式丢出")
	_place(UNDER_FRONT, BASE_ID)
	_fill(DISPENSER_POS, 0, SPARK_ID, 1)
	res = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "有支撑 → 点火")
	assert_eq(Mc.world.get_block(FRONT_DISPENSER).def_id, FLAME_ID, "前方格放了 test:flame")
	var spark := Mc.world.get_container(DISPENSER_POS).get_slot(0)
	assert_eq(spark.item_id, SPARK_ID, "工具留在槽里")
	assert_eq(int(spark.data.get("damage", -1)), 1, "耐久扣 1")
	_place_air(FRONT_DISPENSER)
	_fill(DISPENSER_POS, 0, SPARK_ID, 1)
	Mc.world.get_container(DISPENSER_POS).set_slot(0, Mc.items.stack(SPARK_ID, 1, {"damage": 3}))
	res = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "最后一次使用")
	assert_eq(Mc.world.get_block(FRONT_DISPENSER).def_id, FLAME_ID, "火照放")
	assert_true(Mc.world.get_container(DISPENSER_POS).get_slot(0).is_empty(), "耐久用完工具消失")


func test_dispenser_behavior_table_prime_block_then_place_block() -> void:
	_set_rules({"dispenser_behaviors": _behaviors(), FUSE_RULE: 30, "item_throw_speed": 0.5})
	_place(DISPENSER_POS, DISPENSER_ID)
	_place(FRONT_DISPENSER, BOOM_ID)
	var rng := RandomNumberGenerator.new()
	rng.seed = 13
	_fill(DISPENSER_POS, 0, SPARK_ID, 1)
	var res: Dictionary = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "点火车对着可引爆的方块")
	assert_true(Mc.world.get_block(FRONT_DISPENSER).is_air(), "方块被换成实体")
	var boom := _find_entity(BOOM_ENT_ID)
	assert_not_null(boom, "生成引爆实体")
	if boom != null:
		assert_eq(int(boom.data.get("fuse", -1)), 30, "引信取 fuse 指的 rule")
		assert_eq(StringName(String(boom.data.get("block_id", ""))), BOOM_ID, "带着方块 id")
		assert_almost_eq(boom.position.x, 5.5, 0.001, "在前方格中心")
		boom.despawn(false)
	var spark := Mc.world.get_container(DISPENSER_POS).get_slot(0)
	assert_eq(int(spark.data.get("damage", -1)), 1, "工具耐久扣 1")
	_place_air(FRONT_DISPENSER)
	_place(UNDER_FRONT, BASE_ID)
	res = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "同一行的下一个动作接着试")
	assert_eq(Mc.world.get_block(FRONT_DISPENSER).def_id, FLAME_ID, "面前没有可引爆的方块 → 放火")


func test_dispenser_behavior_table_spawn_primed() -> void:
	_set_rules({"dispenser_behaviors": _behaviors(), FUSE_RULE: 45})
	_place(DISPENSER_POS, DISPENSER_ID)
	var rng := RandomNumberGenerator.new()
	rng.seed = 17
	_fill(DISPENSER_POS, 0, BOOM_ID, 2)
	var res: Dictionary = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "引爆物 → spawn_primed")
	assert_eq(Mc.world.get_container(DISPENSER_POS).get_slot(0).count, 1, "物品 −1")
	var boom := _find_entity(BOOM_ENT_ID)
	assert_not_null(boom, "前方生成引爆实体")
	if boom != null:
		assert_almost_eq(boom.position.x, 5.5, 0.001, "在前方格中心")
		assert_eq(int(boom.data.get("fuse", -1)), 45, "引信取 fuse 指的 rule")
		assert_eq(StringName(String(boom.data.get("block_id", ""))), BOOM_ID, "带着方块 id")
		boom.despawn(false)


func test_dispenser_behavior_table_place_fluid() -> void:
	_set_rules({"dispenser_behaviors": _behaviors(), "item_throw_speed": 0.5})
	_place(DISPENSER_POS, DISPENSER_ID)
	var rng := RandomNumberGenerator.new()
	rng.seed = 19
	_fill(DISPENSER_POS, 0, GOO_JUG_ID, 1)
	var res: Dictionary = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "满容器 → place_fluid")
	assert_eq(Mc.world.get_block(FRONT_DISPENSER).def_id, WATER_ID, "前方倒出流体")
	var slot := Mc.world.get_container(DISPENSER_POS).get_slot(0)
	assert_eq(slot.item_id, EMPTY_JUG_ID, "换回 leaves 指的物品")
	assert_eq(slot.count, 1, "空容器 1 件")
	_place(FRONT_DISPENSER, BASE_ID)
	_fill(DISPENSER_POS, 0, GOO_JUG_ID, 1)
	res = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "前方不是空气 → 动作不成立，按投掷器方式丢出")
	assert_eq(Mc.world.get_block(FRONT_DISPENSER).def_id, BASE_ID, "方块没被冲掉")
	assert_eq(_entity_count(ITEM_ENT_ID), 1, "丢出的是物品")


func test_dispenser_behavior_table_take_fluid() -> void:
	_set_rules({"dispenser_behaviors": _behaviors(), "item_throw_speed": 0.5})
	_place(DISPENSER_POS, DISPENSER_ID)
	_place(FRONT_DISPENSER, WATER_ID)
	var rng := RandomNumberGenerator.new()
	rng.seed = 23
	_fill(DISPENSER_POS, 0, EMPTY_JUG_ID, 2)
	var res: Dictionary = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "面对流体源 → take_fluid")
	assert_true(Mc.world.get_block(FRONT_DISPENSER).is_air(), "流体源被收走")
	var inv := Mc.world.get_container(DISPENSER_POS)
	assert_eq(inv.get_slot(0).count, 1, "空容器 −1")
	assert_eq(inv.get_slot(1).item_id, GOO_JUG_ID, "装满的容器放进空格")
	assert_eq(inv.get_slot(1).count, 1, "装满的容器 1 件")
	inv.set_slot(1, McStack.new())
	_fill(DISPENSER_POS, 0, EMPTY_JUG_ID, 1)
	res = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "面前没有流体源 → 按投掷器方式丢出空容器")
	assert_eq(_entity_count(ITEM_ENT_ID), 1, "丢出的是物品")
	_place(FRONT_DISPENSER, WATER_ID, {&"level": 3})
	_fill(DISPENSER_POS, 0, EMPTY_JUG_ID, 1)
	res = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "面前是流动的水而不是源 → 按投掷器方式丢出")
	assert_eq(Mc.world.get_block(FRONT_DISPENSER).def_id, WATER_ID, "流水没被收走")
	assert_eq(Mc.world.get_block(FRONT_DISPENSER).get_prop(&"level"), 3, "流水还是 3 级")
	assert_eq(_entity_count(ITEM_ENT_ID), 2, "丢出的是物品")


func test_dispenser_behavior_table_spawn_entity_needs_tag() -> void:
	_set_rules({"dispenser_behaviors": _behaviors(), "item_throw_speed": 0.5})
	_place(DISPENSER_POS, DISPENSER_ID)
	_place(FRONT_DISPENSER, TRACK_ID)
	var rng := RandomNumberGenerator.new()
	rng.seed = 29
	_fill(DISPENSER_POS, 0, CART_ID, 1)
	var res: Dictionary = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "面前是登记了标签的方块 → spawn_entity")
	assert_true(Mc.world.get_container(DISPENSER_POS).get_slot(0).is_empty(), "物品 −1")
	var cart := _find_entity(CART_ENT_ID)
	assert_not_null(cart, "前方生成实体")
	if cart != null:
		assert_almost_eq(cart.position.x, 5.5, 0.001, "在前方格中心")
		assert_almost_eq(cart.position.y, 2.5, 0.001, "在前方格中心（高）")
		cart.despawn(false)
	_fill(DISPENSER_POS, 0, CART_ID, 1)
	_place_air(FRONT_DISPENSER)
	res = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "面前不是那种方块 → 按投掷器方式丢出")
	assert_null(_find_entity(CART_ENT_ID), "不生成实体")
	assert_eq(_entity_count(ITEM_ENT_ID), 1, "丢出的是物品")


func test_dispenser_first_matching_row_wins_and_unknown_action_is_skipped() -> void:
	_set_rules({"dispenser_behaviors": [
		{"match": String(STUFF_ID), "action": "no_such_action"},
		{"match": String(STUFF_ID), "action": "place_block", "block": String(FLAME_ID)},
		{"match": String(STUFF_ID), "action": "spawn_entity", "entity": String(CART_ENT_ID)},
	], "item_throw_speed": 0.5})
	_place(DISPENSER_POS, DISPENSER_ID)
	var rng := RandomNumberGenerator.new()
	rng.seed = 31
	_fill(DISPENSER_POS, 0, STUFF_ID, 1)
	var res: Dictionary = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "未知动作跳过，下一条匹配的行生效")
	assert_eq(Mc.world.get_block(FRONT_DISPENSER).def_id, FLAME_ID, "第二行的动作执行了")
	assert_true(Mc.world.get_container(DISPENSER_POS).get_slot(0).is_empty(), "没有 wear → 物品用掉")
	assert_null(_find_entity(CART_ENT_ID), "第三行不再执行")


func test_dispenser_without_registered_behavior_acts_like_a_dropper() -> void:
	_set_rules({"dispenser_behaviors": _behaviors(), "item_throw_speed": 0.5})
	_place(DISPENSER_POS, DISPENSER_ID)
	_place(FRONT_DISPENSER, CHEST_ID)
	var rng := RandomNumberGenerator.new()
	rng.seed = 37
	_fill(DISPENSER_POS, 0, STUFF_ID, 2)
	var res: Dictionary = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "表里没有的物品照常触发")
	assert_eq(Mc.world.get_container(FRONT_DISPENSER).get_slot(0).count, 1, "面前有容器 → 转进去")
	assert_eq(_entity_count(ITEM_ENT_ID), 0, "转进去不吐实体")
	_place_air(FRONT_DISPENSER)
	res = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "面前是空气")
	assert_eq(_entity_count(ITEM_ENT_ID), 1, "吐出掉落物")
	_set_rules({"dispenser_behaviors": []})
	_fill(DISPENSER_POS, 0, ARROW_ID, 1)
	res = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "空表：箭也按投掷器方式丢出")
	assert_eq(_entity_count(ARROW_ID), 0, "不生成投射物")
	assert_eq(_entity_count(ITEM_ENT_ID), 2, "吐出的是掉落物")


func test_dropper_ignores_the_behavior_table() -> void:
	_set_rules({"dispenser_behaviors": _behaviors(), "item_throw_speed": 0.5})
	_place(DROPPER_POS, DROPPER_ID)
	var rng := RandomNumberGenerator.new()
	rng.seed = 41
	_fill(DROPPER_POS, 0, SPARK_ID, 1)
	var res: Dictionary = _Rails.fire_dispenser(DROPPER_POS, EAST, false, rng)
	assert_true(bool(res.fired), "投掷器照常弹出")
	assert_true(Mc.world.get_block(FRONT_DROPPER).is_air(), "行为表对投掷器不起作用")
	assert_eq(_entity_count(ITEM_ENT_ID), 1, "吐出的是掉落物")
	_fill(DROPPER_POS, 0, BOOM_ID, 1)
	res = _Rails.fire_dispenser(DROPPER_POS, EAST, false, rng)
	assert_true(bool(res.fired), "表里登记了引爆的物品也照常弹出")
	assert_null(_find_entity(BOOM_ENT_ID), "投掷器不执行 spawn_primed")
	assert_eq(_entity_count(ITEM_ENT_ID), 2, "引爆物以掉落物形式吐出")
	_fill(DROPPER_POS, 0, ARROW_ID, 1)
	res = _Rails.fire_dispenser(DROPPER_POS, EAST, false, rng)
	assert_true(bool(res.fired), "表里登记了发射的物品也照常弹出")
	assert_null(_find_entity(ARROW_ID), "投掷器不执行 launch_projectile")
	assert_eq(_entity_count(ITEM_ENT_ID), 3, "箭以掉落物形式吐出")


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


func test_minecart_powered_brake_detector_and_straight() -> void:
	_set_rules({"rail_max_speed": 0.4, "rail_boost_accel": 0.06})
	var res: Dictionary = _Rails.step_minecart(Vector3(4.5, 2, 4.5), Vector3(0.2, 0, 0),
		&"powered", &"east_west", true)
	assert_true(bool(res.on_rail), "充能轨在轨")
	assert_almost_eq((res.vel as Vector3).x, 0.26, 0.0001, "通电沿切向加速 +boost")
	var vel: Vector3 = res.vel
	for i in range(8):
		res = _Rails.step_minecart(Vector3(4.5, 2, 4.5), vel, &"powered", &"east_west", true)
		vel = res.vel
	assert_almost_eq(vel.x, 0.4, 0.0001, "钳速至 rail_max_speed")
	assert_eq(int(res.detector_signal), 0, "充能轨无信号")
	res = _Rails.step_minecart(Vector3(4.5, 2, 4.5), Vector3.ZERO, &"powered", &"east_west", true)
	assert_almost_eq((res.vel as Vector3).x, 0.06, 0.0001, "静止给启动初速")
	var brake: Dictionary = _Rails.step_minecart(Vector3(4.5, 2, 4.5), Vector3(0.4, 0, 0),
		&"powered", &"east_west", false)
	assert_almost_eq((brake.vel as Vector3).x, 0.2, 0.0001, "断电制动 ×0.5")
	brake = _Rails.step_minecart(Vector3(4.5, 2, 4.5), brake.vel, &"powered", &"east_west", false)
	assert_almost_eq((brake.vel as Vector3).x, 0.1, 0.0001, "继续制动")
	brake = _Rails.step_minecart(Vector3(4.5, 2, 4.5), brake.vel, &"powered", &"east_west", false)
	assert_true((brake.vel as Vector3) == Vector3.ZERO, "三步停稳归零")
	res = _Rails.step_minecart(Vector3(4.5, 2, 4.5), Vector3(0.3, 0, 0), &"detector",
		&"east_west", false)
	assert_eq(int(res.detector_signal), 15, "探测轨输出信号 15")
	assert_almost_eq((res.vel as Vector3).x, 0.3, 0.0001, "探测轨保持速度")
	res = _Rails.step_minecart(Vector3(4.5, 2, 4.5), Vector3(0.3, 0, 0.3), &"rail",
		&"north_south", false)
	var turned: Vector3 = res.vel
	assert_almost_eq(turned.x, 0, 0.0001, "直轨清掉轴向以外的分量")
	assert_almost_eq(turned.z, 0.3, 0.0001, "直轨沿轴向保留速度")
	assert_true(bool(res.on_rail), "普通轨在轨")
	assert_eq(res.asc, Vector3.ZERO, "直轨没有坡度")


func test_minecart_curve_turns_at_cell_center() -> void:
	_set_rules({"rail_max_speed": 0.4, "rail_boost_accel": 0.06})
	var mid := Vector3(4.5, 2, 4.5)
	var east := Vector3(0.3, 0, 0)
	var north := Vector3(0, 0, -0.3)
	var res: Dictionary = _Rails.step_minecart(Vector3(4.5, 2, 4.95), north, &"rail", &"south_east", false)
	assert_true(bool(res.on_rail), "弯道在轨")
	assert_true((res.vel as Vector3) == north, "到格心前沿原方向走")
	res = _Rails.step_minecart(Vector3(4.5, 2, 4.9), north, &"rail", &"south_east", false)
	assert_true((res.vel as Vector3) == north, "离格心还有 0.4：整格沿原方向")
	res = _Rails.step_minecart(Vector3(4.5, 2, 4.7), north, &"rail", &"south_east", false)
	assert_almost_eq((res.vel as Vector3).z, -0.2, 0.0001, "这一刻越过的 0.2 格沿原方向")
	assert_almost_eq((res.vel as Vector3).x, 0.1, 0.0001, "剩下的 0.1 格转到东边")
	res = _Rails.step_minecart(mid, north, &"rail", &"south_east", false)
	assert_almost_eq((res.vel as Vector3).x, 0.3, 0.0001, "到格心拐弯：从南边来 → 向东")
	assert_almost_eq((res.vel as Vector3).z, 0, 0.0001, "旧轴清零")
	res = _Rails.step_minecart(Vector3(4.6, 2, 4.5), east, &"rail", &"south_east", false)
	assert_true((res.vel as Vector3) == east, "拐过去之后顺着腿走，不再拐回来")
	res = _Rails.step_minecart(mid, Vector3(-0.3, 0, 0), &"rail", &"south_east", false)
	assert_almost_eq((res.vel as Vector3).x, 0, 0.0001, "从东边来 → 向南")
	assert_almost_eq((res.vel as Vector3).z, 0.3, 0.0001, "旧轴清零")
	res = _Rails.step_minecart(Vector3(4.4, 2, 4.5), east, &"rail", &"south_east", false)
	assert_true((res.vel as Vector3) == east, "从弯道背面（西边）来 → 直行穿过")
	res = _Rails.step_minecart(mid, east, &"rail", &"south_east", false)
	assert_true((res.vel as Vector3) == east, "背面穿过：格心处也不拐")
	res = _Rails.step_minecart(mid, east, &"rail", &"south_west", false)
	assert_almost_eq((res.vel as Vector3).z, 0.3, 0.0001, "south_west 从西边来 → 向南")
	assert_almost_eq((res.vel as Vector3).x, 0, 0.0001, "旧轴清零")
	res = _Rails.step_minecart(mid, east, &"rail", &"north_west", false)
	assert_almost_eq((res.vel as Vector3).z, -0.3, 0.0001, "north_west 从西边来 → 向北")
	res = _Rails.step_minecart(mid, east, &"rail", &"north_east", false)
	assert_true((res.vel as Vector3) == east, "north_east 的背面也在西边 → 直行穿过")
	res = _Rails.step_minecart(mid, Vector3(0, 0, 0.3), &"rail", &"north_west", false)
	assert_almost_eq((res.vel as Vector3).x, -0.3, 0.0001, "north_west 从北边来 → 向西")
	assert_almost_eq((res.vel as Vector3).z, 0, 0.0001, "旧轴清零")
	res = _Rails.step_minecart(mid, north, &"rail", &"north_west", false)
	assert_true((res.vel as Vector3) == north, "north_west 从南边（背面）来 → 直行穿过")
	res = _Rails.step_minecart(mid, Vector3(0.5, 0, 0), &"rail", &"south_west", false)
	assert_almost_eq((res.vel as Vector3).length(), 0.4, 0.0001, "弯道也钳速至 rail_max_speed")
	res = _Rails.step_minecart(mid, Vector3.ZERO, &"rail", &"south_east", false)
	assert_true((res.vel as Vector3) == Vector3.ZERO, "弯道上静止的车不动")


func test_minecart_slope_keeps_speed_and_brakes() -> void:
	_set_rules({"rail_max_speed": 0.4, "rail_boost_accel": 0.06, "furnace_minecart_speed": 0.2})
	var res: Dictionary = _Rails.step_minecart(Vector3(4.8, 2, 4.5), Vector3(0.3, 0, 0),
		&"rail", &"ascending_east", false)
	assert_true(bool(res.on_rail), "斜坡在轨")
	assert_eq(res.asc, Vector3(1, 0, 0), "ascending_east 报上行方向")
	assert_almost_eq((res.vel as Vector3).x, 0.3, 0.0001, "上坡水平速度不减")
	res = _Rails.step_minecart(Vector3(4.8, 2, 4.5), Vector3(-0.3, 0, 0), &"rail",
		&"ascending_east", false)
	assert_eq(res.asc, Vector3(1, 0, 0), "下坡时坡度方向不变")
	assert_almost_eq((res.vel as Vector3).x, -0.3, 0.0001, "下坡水平速度不变")
	res = _Rails.step_minecart(Vector3(4.8, 2, 4.5), Vector3(0.3, 0, 0), &"powered",
		&"ascending_east", true)
	assert_almost_eq((res.vel as Vector3).x, 0.36, 0.0001, "斜坡上的充能轨照常加速")
	assert_eq(res.asc, Vector3(1, 0, 0), "加速时仍在斜坡上")
	var brake: Dictionary = _Rails.step_minecart(Vector3(4.8, 2, 4.5), Vector3(0.2, 0, 0),
		&"powered", &"ascending_east", false)
	assert_almost_eq((brake.vel as Vector3).x, 0.1, 0.0001, "斜坡上断电的充能轨刹停 ×0.5")
	brake = _Rails.step_minecart(Vector3(4.8, 2, 4.5), brake.vel, &"powered", &"ascending_east", false)
	assert_true((brake.vel as Vector3) == Vector3.ZERO, "两步归零")
	brake = _Rails.step_minecart(Vector3(4.8, 2, 4.5), Vector3(0.2, 0, 0), &"powered",
		&"ascending_east", false, {"furnace": 0.2, "facing": Vector3(1, 0, 0)})
	assert_almost_eq((brake.vel as Vector3).x, 0.2, 0.0001, "动力矿车过断电充能轨不减速")
	res = _Rails.step_minecart(Vector3(4.8, 2, 4.5), Vector3(0.3, 0, 0), &"rail",
		&"ascending_north", false)
	assert_eq(res.asc, Vector3(0, 0, -1), "ascending_north 报上行方向")
	assert_almost_eq((res.vel as Vector3).x, 0, 0.0001, "南北坡约束到 z 轴")
	assert_almost_eq((res.vel as Vector3).z, 0, 0.0001, "x 分量清零")


func test_minecart_start_direction_away_from_block() -> void:
	_set_rules({"rail_max_speed": 0.4, "rail_boost_accel": 0.06})
	var res: Dictionary = _Rails.step_minecart(CART_POS, Vector3.ZERO, &"powered",
		&"east_west", true, {"start": Vector3(1, 0, 0)})
	assert_almost_eq((res.vel as Vector3).x, 0.06, 0.0001, "start 朝东 → 向东起")
	res = _Rails.step_minecart(CART_POS, Vector3.ZERO, &"powered",
		&"east_west", true, {"start": Vector3(-1, 0, 0)})
	assert_almost_eq((res.vel as Vector3).x, -0.06, 0.0001, "start 朝西 → 向西起")
	res = _Rails.step_minecart(CART_POS, Vector3.ZERO, &"powered",
		&"north_south", true, {"start": Vector3(0, 0, -1)})
	assert_almost_eq((res.vel as Vector3).z, -0.06, 0.0001, "start 朝北 → 向北起")
	res = _Rails.step_minecart(CART_POS, Vector3.ZERO, &"powered",
		&"east_west", true, {"start": Vector3(0, 0, 1)})
	assert_almost_eq((res.vel as Vector3).x, 0.06, 0.0001, "start 不在轨道轴上 → 取正方向")
	res = _Rails.step_minecart(CART_POS, Vector3.ZERO, &"powered",
		&"east_west", false)
	assert_true((res.vel as Vector3) == Vector3.ZERO, "断电时静止的车不起动")
	res = _Rails.step_minecart(CART_POS, Vector3(-0.2, 0, 0), &"powered",
		&"east_west", true, {"start": Vector3(1, 0, 0)})
	assert_almost_eq((res.vel as Vector3).x, -0.26, 0.0001, "已在运动的车沿原方向加速，不看 start")


func test_rail_shape_names_and_geometry() -> void:
	assert_eq(_strs(_Shapes.ends_of(&"east_west")), "[(1, 0, 0), (-1, 0, 0)]", "east_west 的两端")
	assert_eq(_strs(_Shapes.ends_of(&"south_east")), "[(0, 0, 1), (1, 0, 0)]", "south_east 的两端")
	assert_eq(_strs(_Shapes.ends_of(&"ascending_north")), "[(0, 0, 1), (0, 0, -1)]", "斜坡两端同轴")
	assert_eq(_Shapes.ends_of(&"bogus").size(), 0, "不认识的形状没有两端")
	assert_eq(_Shapes.ascent_of(&"ascending_north"), NORTH, "ascending_north 朝北上行")
	assert_eq(_Shapes.ascent_of(&"ascending_south"), SOUTH, "ascending_south 朝南上行")
	assert_eq(_Shapes.ascent_of(&"east_west"), Vector3i.ZERO, "平轨没有上行方向")
	assert_true(_Shapes.is_curve(&"north_west"), "north_west 是弯道")
	assert_true(_Shapes.is_curve(&"south_east"), "south_east 是弯道")
	assert_false(_Shapes.is_curve(&"ascending_west"), "斜坡不是弯道")
	assert_false(_Shapes.is_curve(&"north_south"), "直轨不是弯道")
	assert_eq(_Shapes.axis_of(&"ascending_south"), Vector3(0, 0, 1), "ascending_south 沿 z 轴")
	assert_eq(_Shapes.axis_of(&"east_west"), Vector3(1, 0, 0), "east_west 沿 x 轴")
	assert_eq(_Shapes.axis_of(&"south_west"), Vector3.ZERO, "弯道没有单一轴向")
	assert_eq(_strs(_Shapes.connected_cells(CART_CELL, &"ascending_east")), "[(3, 2, 4), (5, 3, 4)]",
		"斜坡的低端在同层、高端在上一层")
	assert_eq(_strs(_Shapes.connected_cells(CART_CELL, &"north_west")), "[(4, 2, 3), (3, 2, 4)]",
		"弯道连到两条腿")
	assert_almost_eq(_Shapes.climb_at(Vector3(4.25, 2, 4.5), CART_CELL, EAST), 0.25, 0.0001, "东行坡西低")
	assert_almost_eq(_Shapes.climb_at(Vector3(4.25, 2, 4.5), CART_CELL, WEST), 0.75, 0.0001, "西行坡西高")
	assert_almost_eq(_Shapes.climb_at(Vector3(4.5, 2, 4.75), CART_CELL, SOUTH), 0.75, 0.0001, "南行坡南高")
	assert_almost_eq(_Shapes.climb_at(Vector3(4.5, 2, 4.75), CART_CELL, NORTH), 0.25, 0.0001, "北行坡北低")
	assert_almost_eq(_Shapes.climb_at(Vector3(3.5, 2, 4.5), CART_CELL, EAST), 0.0, 0.0001, "西边出了格钳到 0")
	assert_almost_eq(_Shapes.climb_at(Vector3(5.5, 2, 4.5), CART_CELL, EAST), 1.0, 0.0001, "东边出了格钳到 1")
	assert_almost_eq(_Shapes.climb_at(Vector3(4.5, 2, 4.5), CART_CELL, Vector3i.ZERO), 0.5, 0.0001,
		"平轨不抬升")


func test_rail_shape_follows_neighbors() -> void:
	var p := Vector3i(4, 2, 4)
	var up := UP
	var down := DOWN
	var none := _rail_set([])
	assert_eq(_Shapes.desired_shape(p, &"east_west", true, none), &"east_west", "没有邻轨保持原状")
	assert_eq(_Shapes.desired_shape(p, &"north_south", true, _rail_set([p + EAST])), &"east_west",
		"东边一段 → 东西向")
	assert_eq(_Shapes.desired_shape(p, &"east_west", true, _rail_set([p + NORTH])), &"north_south",
		"北边一段 → 南北向")
	assert_eq(_Shapes.desired_shape(p, &"north_south", true, _rail_set([p + EAST, p + WEST])),
		&"east_west", "东西都有 → 直线")
	assert_eq(_Shapes.desired_shape(p, &"east_west", true, _rail_set([p + NORTH, p + SOUTH])),
		&"north_south", "南北都有 → 直线")
	assert_eq(_Shapes.desired_shape(p, &"north_south", true, _rail_set([p + EAST, p + SOUTH])),
		&"south_east", "东 + 南 → 南东弯")
	assert_eq(_Shapes.desired_shape(p, &"north_south", true, _rail_set([p + WEST, p + SOUTH])),
		&"south_west", "西 + 南 → 南西弯")
	assert_eq(_Shapes.desired_shape(p, &"north_south", true, _rail_set([p + WEST, p + NORTH])),
		&"north_west", "西 + 北 → 北西弯")
	assert_eq(_Shapes.desired_shape(p, &"north_south", true, _rail_set([p + EAST, p + NORTH])),
		&"north_east", "东 + 北 → 北东弯")
	assert_eq(_Shapes.desired_shape(p, &"east_west", true,
		_rail_set([p + EAST, p + WEST, p + SOUTH])), &"south_east", "三向 T 字口取南东")
	assert_eq(_Shapes.desired_shape(p, &"east_west", true,
		_rail_set([p + NORTH, p + EAST, p + WEST])), &"north_east", "三向 T 字口没有南边取北东")
	assert_eq(_Shapes.desired_shape(p, &"east_west", true,
		_rail_set([p + NORTH, p + SOUTH, p + EAST, p + WEST])), &"south_east", "四岔口弯向南到东")
	assert_eq(_Shapes.desired_shape(p, &"east_west", true, _rail_set([p + WEST, p + EAST + up])),
		&"ascending_east", "东边高一层 → 向东上行")
	assert_eq(_Shapes.desired_shape(p, &"east_west", true, _rail_set([p + EAST, p + WEST + up])),
		&"ascending_west", "西边高一层 → 向西上行")
	assert_eq(_Shapes.desired_shape(p, &"north_south", true, _rail_set([p + EAST + up])),
		&"ascending_east", "只有东边上一层有轨也成坡")
	assert_eq(_Shapes.desired_shape(p, &"east_west", true,
		_rail_set([p + WEST + up, p + EAST + up])), &"ascending_west", "两边都高：偏好西")
	assert_eq(_Shapes.desired_shape(p, &"north_south", true,
		_rail_set([p + NORTH, p + SOUTH + up])), &"ascending_south", "南边高一层 → 向南上行")
	assert_eq(_Shapes.desired_shape(p, &"north_south", true,
		_rail_set([p + NORTH + up, p + SOUTH])), &"ascending_north", "北边高一层 → 向北上行")
	assert_eq(_Shapes.desired_shape(p, &"north_south", true, _rail_set([p + SOUTH + down])),
		&"north_south", "南边低一层只是邻轨，不成坡")
	var cross := _rail_set([p + EAST, p + SOUTH])
	assert_eq(_Shapes.desired_shape(p, &"east_west", false, cross), &"east_west",
		"直线铁轨取当前轴：东西向")
	assert_eq(_Shapes.desired_shape(p, &"north_south", false, cross), &"north_south",
		"直线铁轨取当前轴：南北向")
	assert_eq(_Shapes.desired_shape(p, &"ascending_east", false, cross), &"east_west",
		"当前是坡也按它的轴")
	assert_eq(_Shapes.desired_shape(p, &"south_east", false, cross), &"east_west",
		"当前没有单一轴向时按西东南北取一个")
	assert_eq(_Shapes.desired_shape(p, &"north_south", false,
		_rail_set([p + NORTH, p + SOUTH, p + EAST + up])), &"north_south",
		"直线铁轨在 T 字口取当前轴，不被旁边的坡带走")
	assert_eq(_Shapes.desired_shape(p, &"east_west", false,
		_rail_set([p + NORTH, p + SOUTH, p + EAST + up])), &"ascending_east",
		"直线铁轨的当前轴上有坡就成坡")


func test_minecart_kinds_containers_and_drag_from_rules() -> void:
	_set_rules({"redstone_minecarts": {String(CART_RAIL_ID): {"kind": "chest"}},
		"entity_containers": {String(CART_RAIL_ID): {"size": 27, "screen": "chest"}},
		"minecart_drag": {"keep": 0.98, "per_level": 0.001}, "redstone_max_power": 15})
	var cart := _spawn_cart(CART_POS)
	assert_not_null(cart, "生成轨道实体")
	if cart == null:
		return
	assert_eq(_Rails.cart_kind(cart.def), &"chest", "种类来自 redstone_minecarts")
	assert_eq(String(_Rails.container_spec(cart).get("screen", "")), "chest", "屏幕来自 entity_containers")
	assert_false(cart.data.has("container"), "用到才建容器")
	var inv := _Rails.cart_container(cart)
	assert_not_null(inv, "有容器表 → 建容器")
	if inv == null:
		return
	assert_eq(inv.size, 27, "运输矿车 27 格")
	assert_true(cart.data.get("container") == inv, "容器存在实体数据里")
	assert_true(_Rails.cart_container(cart) == inv, "再取是同一个")
	assert_almost_eq(_Rails.cart_drag(cart), 0.995, 0.0001, "空车动量保留 0.98 + 0.001 × 15")
	var full := McStack.new()
	full.item_id = STUFF_ID
	full.count = 64
	for i in range(27):
		inv.set_slot(i, full)
	assert_almost_eq(_Rails.cart_drag(cart), 0.98, 0.0001, "满车 0.98")
	_set_rules({"redstone_minecarts": {String(CART_RAIL_ID): {"kind": "plain"}}})
	assert_eq(_Rails.cart_kind(cart.def), &"plain", "普通矿车")
	assert_almost_eq(_Rails.cart_drag(cart), 1.0, 0.0001, "普通矿车不额外减速")
	assert_eq(String(_Rails.container_spec(cart).get("size", "无")), "无", "没有容器表就没有容器")


func test_minecart_hopper_tnt_furnace_ticks() -> void:
	_set_rules({"redstone_minecarts": {String(CART_RAIL_ID): {"kind": "hopper"}},
		"entity_containers": {String(CART_RAIL_ID): {"size": 5}}, "hopper_minecart_rate": 1})
	var cart := _spawn_cart(CART_POS)
	assert_not_null(cart, "生成漏斗矿车")
	if cart == null:
		return
	_place(ABOVE_POS, CHEST_ID)
	_fill(ABOVE_POS, 0, STUFF_ID, 3)
	var inv := _Rails.cart_container(cart)
	assert_not_null(inv, "漏斗矿车有容器")
	if inv == null:
		return
	assert_eq(inv.size, 5, "漏斗矿车 5 格")
	_Rails.cart_tick(cart, CART_CELL)
	assert_eq(inv.get_slot(0).count, 1, "每刻从上方容器抽 1 件")
	_Rails.cart_tick(cart, CART_CELL)
	assert_eq(inv.get_slot(0).count, 2, "再抽 1 件")
	assert_eq(Mc.world.get_container(ABOVE_POS).get_slot(0).count, 1, "上箱剩 1")
	cart.data["enabled"] = false
	_Rails.cart_tick(cart, CART_CELL)
	assert_eq(Mc.world.get_container(ABOVE_POS).get_slot(0).count, 1, "停用的漏斗矿车不抽")
	cart.data["enabled"] = true
	_Rails.cart_tick(cart, CART_CELL)
	assert_true(Mc.world.get_container(ABOVE_POS).get_slot(0).is_empty(), "恢复后抽走最后一件")
	cart.data["damage"] = 3
	_Rails.cart_tick(cart, CART_CELL)
	assert_eq(int(cart.data["damage"]), 2, "伤害累计每刻 −1")
	_Rails.ignite_cart(cart)
	assert_false(cart.data.has("fuse"), "漏斗矿车点不燃")
	_set_rules({"redstone_minecarts": {String(CART_RAIL_ID): {"kind": "tnt"}},
		"tnt_minecart_fuse_ticks": 3, "tnt_power": 0})
	var bomb := _spawn_cart(CART_POS)
	assert_not_null(bomb, "生成 TNT 矿车")
	if bomb == null:
		return
	_Rails.ignite_cart(bomb)
	assert_eq(int(bomb.data.get("fuse", -1)), 3, "点燃写入 rule 的引信")
	_Rails.ignite_cart(bomb)
	assert_eq(int(bomb.data.get("fuse", -1)), 3, "已点燃不重置")
	_Rails.cart_tick(bomb, CART_CELL)
	_Rails.cart_tick(bomb, CART_CELL)
	assert_eq(int(bomb.data.get("fuse", -1)), 1, "引信每刻 −1")
	assert_false(bomb.is_queued_for_deletion(), "引信未尽车还在")
	_Rails.cart_tick(bomb, CART_CELL)
	assert_true(bomb.is_queued_for_deletion(), "引信烧完车消失")
	assert_eq(_entity_count(CART_RAIL_ID), 1, "从实体表移除")
	_set_rules({"redstone_minecarts": {String(CART_RAIL_ID): {"kind": "furnace"}}})
	var engine := _spawn_cart(CART_POS)
	assert_not_null(engine, "生成动力矿车")
	if engine == null:
		return
	engine.data["fuel"] = 2
	var ahead := _spawn_cart(CART_POS + Vector3(0.8, 0, 0))
	var behind := _spawn_cart(CART_POS + Vector3(-0.8, 0, 0))
	var far := _spawn_cart(CART_POS + Vector3(2, 0, 0))
	engine.velocity = Vector3(4, 0, 0)
	_Rails.cart_tick(engine, CART_CELL)
	assert_eq(int(engine.data["fuel"]), 1, "燃料每刻 −1")
	assert_true(ahead.data.get("ride_drive") == Vector3(0.2, 0, 0), "推动前方的车")
	assert_false(behind.data.has("ride_drive"), "不拉后方的车")
	assert_false(far.data.has("ride_drive"), "1 格外的车不推")
	engine.data["fuel"] = 1
	engine.velocity = Vector3(-4, 0, 0)
	_Rails.cart_tick(engine, CART_CELL)
	assert_false(int(engine.data.get("fuel", 0)) > 0, "燃料烧完")
	ahead.data.erase("ride_drive")
	_Rails.cart_tick(engine, CART_CELL)
	assert_false(ahead.data.has("ride_drive"), "没有燃料就不推")


func test_zero_pack_minecarts_silent() -> void:
	var cart := _spawn_cart(CART_POS)
	assert_not_null(cart, "零包也能生成 physics_kind = rail 的实体")
	if cart == null:
		return
	assert_eq(_Rails.cart_kind(cart.def), &"", "零包没有矿车种类表")
	assert_true(_Rails.container_spec(cart).is_empty(), "零包没有实体容器表")
	assert_null(_Rails.cart_container(cart), "零包矿车没有容器")
	assert_false(cart.data.has("container"), "零包不建容器")
	assert_almost_eq(_Rails.cart_drag(cart), 1.0, 0.0001, "零包没有阻力表")
	cart.data["damage"] = 3
	_Rails.cart_tick(cart, CART_CELL)
	assert_eq(int(cart.data["damage"]), 2, "伤害衰减与包无关")
	_Rails.ignite_cart(cart)
	assert_false(cart.data.has("fuse"), "零包点不燃")
	cart.data["fuel"] = 5
	_Rails.cart_tick(cart, CART_CELL)
	assert_eq(int(cart.data["fuel"]), 5, "零包没有种类表：不耗燃料")
	cart.data["fuse"] = 2
	_Rails.cart_tick(cart, CART_CELL)
	assert_false(cart.is_queued_for_deletion(), "零包没有种类表：引信不走")
	assert_null(Mc.world.get_container(CART_CELL), "零包该格没有容器方块也没有容器实体")
	var res: Dictionary = _Rails.step_minecart(CART_POS, Vector3(0.3, 0, 0), &"rail", &"south_east", false)
	assert_false(bool(res.on_rail), "零包弯道不在轨")
	assert_true((res.vel as Vector3) == Vector3(0.3, 0, 0), "零包弯道返回原速")


func _spawn_cart(pos: Vector3) -> McEntity:
	return Mc.entities.spawn(CART_RAIL_ID, pos, {})


func _rail_set(cells: Array) -> Callable:
	return func(c: Vector3i) -> Variant:
		return true if cells.has(c) else null


func _strs(items: Array) -> String:
	var out: Array[String] = []
	for v: Variant in items:
		out.append(str(v))
	return "[" + ", ".join(out) + "]"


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
		&"east_west", true)
	assert_true((res.vel as Vector3) == Vector3(0.3, 0, 0), "零包铁轨返回原速")
	assert_eq(int(res.detector_signal), 0, "零包探测轨无信号")
	assert_false(bool(res.on_rail), "零包不在轨")
	res = _Rails.step_minecart(Vector3(4.5, 2, 4.5), Vector3(0.3, 0, 0), &"powered",
		&"ascending_east", true, {"start": Vector3(-1, 0, 0)})
	assert_false(bool(res.on_rail), "零包斜坡不在轨")
	assert_true((res.vel as Vector3) == Vector3(0.3, 0, 0), "零包斜坡返回原速")
	_set_rules({"hopper_cooldown_ticks": 8, "dispenser_behaviors": []})
	_place(OVEN_TOP_HOPPER, HOPPER_ID)
	_place(OVEN_POS, OVEN_ID)
	_place(OVEN_SIDE_HOPPER, HOPPER_ID)
	_fill(OVEN_TOP_HOPPER, 0, ORE_ID, 1)
	res = _Rails.tick_hopper(OVEN_TOP_HOPPER, DOWN, false, 100)
	assert_true(bool(res.pushed), "零包没有路由表：漏斗照常推")
	assert_eq(Mc.world.get_container(OVEN_POS).get_slot(0).item_id, ORE_ID, "进第一格")
	_fill(OVEN_SIDE_HOPPER, 0, ORE_ID, 1)
	res = _Rails.tick_hopper(OVEN_SIDE_HOPPER, EAST, false, 100)
	assert_true(bool(res.pushed), "零包没有路由表：侧面也照常推")
	assert_eq(Mc.world.get_container(OVEN_POS).get_slot(0).count, 2, "同物合并进第一格")
	_place(DISPENSER_POS, DISPENSER_ID)
	_fill(DISPENSER_POS, 0, ARROW_ID, 2)
	var rng := RandomNumberGenerator.new()
	rng.seed = 43
	res = _Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "零包没有行为表：发射器按投掷器方式弹出")
	assert_eq(_entity_count(ARROW_ID), 0, "不生成投射物")
	assert_eq(_entity_count(ITEM_ENT_ID), 1, "弹出的是掉落物")


func _oven_routing() -> Dictionary:
	return {String(OVEN_ID): {
		"insert": {"top": [0], "side": {"slots": [1], "items": ["@fuel"]}},
		"extract": [2],
	}}


func _behaviors() -> Array:
	return [
		{"match": "#" + String(ARROWS_TAG), "action": "launch_projectile", "entity": String(ARROW_ID),
			"speed": "arrow_speed", "damage": "arrow_damage"},
		{"match": String(PELLET_ID), "action": "launch_projectile", "entity": String(PELLET_ENT_ID),
			"speed": "potion_speed", "rules": {"blast": "potion_splash_radius"},
			"carry": ["effects"]},
		{"match": String(SPARK_ID), "actions": [
			{"action": "prime_block", "block": String(BOOM_ID), "entity": String(BOOM_ENT_ID),
				"fuse": String(FUSE_RULE), "wear": true},
			{"action": "place_block", "block": String(FLAME_ID), "wear": true,
				"needs_support": true},
		]},
		{"match": String(BOOM_ID), "action": "spawn_primed", "entity": String(BOOM_ENT_ID),
			"fuse": String(FUSE_RULE), "block": String(BOOM_ID)},
		{"match": String(GOO_JUG_ID), "action": "place_fluid", "fluid": String(WATER_ID),
			"leaves": String(EMPTY_JUG_ID)},
		{"match": String(EMPTY_JUG_ID), "action": "take_fluid",
			"fluids": {String(WATER_ID): String(GOO_JUG_ID)}},
		{"match": String(CART_ID), "action": "spawn_entity", "entity": String(CART_ENT_ID),
			"on_tag": "#" + String(TRACK_TAG)},
	]


func _register_pack() -> void:
	Mc.blocks._rollback(PACK)
	Mc.items._rollback(PACK)
	Mc.entities._rollback(PACK)
	Mc.recipes._rollback(PACK)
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
	water.properties = {"level": [8, 7, 6, 5, 4, 3, 2, 1, 0]}
	Mc.blocks.register(water)
	var lava := McBlockDef.new()
	lava.id = LAVA_ID
	lava.is_fluid = true
	lava.is_replaceable = true
	lava.hitbox = "none"
	Mc.blocks.register(lava)
	for block_id: StringName in [BASE_ID, FLAME_ID, BOOM_ID]:
		var simple := McBlockDef.new()
		simple.id = block_id
		Mc.blocks.register(simple)
	var track := McBlockDef.new()
	track.id = TRACK_ID
	var track_tags: Array[StringName] = [TRACK_TAG]
	track.tags = track_tags
	track.hitbox = "none"
	Mc.blocks.register(track)
	var oven := McBlockDef.new()
	oven.id = OVEN_ID
	oven.inventory_size = 3
	var oven_tags: Array[StringName] = [OVEN_TAG]
	oven.tags = oven_tags
	Mc.blocks.register(oven)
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
	var spark := McItemDef.new()
	spark.id = SPARK_ID
	spark.max_stack = 1
	spark.durability = 4
	Mc.items.register(spark)
	for item_id: StringName in [BOOM_ID, CART_ID, PELLET_ID, ORE_ID, GOO_JUG_ID, EMPTY_JUG_ID]:
		var plain := McItemDef.new()
		plain.id = item_id
		Mc.items.register(plain)
	var coal := McItemDef.new()
	coal.id = COAL_ID
	var coal_tags: Array[StringName] = [FUELS_TAG]
	coal.tags = coal_tags
	Mc.items.register(coal)
	Mc.items._end_pack()
	Mc.recipes._begin_pack(PACK)
	var fuel := McRecipe.new()
	fuel.kind = &"FUEL"
	fuel.input = COAL_ID
	fuel.burn_ticks = 300
	Mc.recipes.register(fuel)
	Mc.recipes._end_pack()
	Mc.entities._begin_pack(PACK)
	var proj := McEntityDef.new()
	proj.id = ARROW_ID
	proj.kind = &"projectile"
	proj.physics_kind = &"ballistic"
	proj.despawns = true
	Mc.entities.register(proj)
	var pellet := McEntityDef.new()
	pellet.id = PELLET_ENT_ID
	pellet.kind = &"projectile"
	pellet.physics_kind = &"ballistic"
	pellet.despawns = true
	Mc.entities.register(pellet)
	var boom := McEntityDef.new()
	boom.id = BOOM_ENT_ID
	boom.kind = &"tnt"
	boom.physics_kind = &"character"
	boom.hitbox = Vector2(0.98, 0.98)
	Mc.entities.register(boom)
	var cart := McEntityDef.new()
	cart.id = CART_ENT_ID
	cart.kind = &"mob"
	cart.physics_kind = &"static"
	Mc.entities.register(cart)
	var rail_cart := McEntityDef.new()
	rail_cart.id = CART_RAIL_ID
	rail_cart.kind = &"mob"
	rail_cart.physics_kind = &"rail"
	Mc.entities.register(rail_cart)
	Mc.entities._end_pack()
	Mc.packs._loading_id = &""


func _set_rules(table: Dictionary) -> void:
	_rule_handles.append(Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		return table.get(name, d)))


func _put_column() -> void:
	var col := _Column.new(0, 0)
	col.state = _Column._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)


func _place(pos: Vector3i, id: StringName, props: Dictionary = {}) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id, props), &"generation"), "edit %s" % str(pos))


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
