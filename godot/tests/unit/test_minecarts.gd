extends GutTest

const _Runtime := preload("res://mc_engine/internal/redstone_runtime.gd")
const _Rails := preload("res://mc_engine/internal/automation_rails.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const SEED: int = 17
const STONE := &"minecraft:stone"
const DIRT := &"minecraft:dirt"
const STICK := &"minecraft:stick"
const RAIL := &"minecraft:rail"
const ACTIVATOR := &"minecraft:activator_rail"
const CHEST := &"minecraft:chest"
const CART := &"minecraft:minecart"
const CHEST_CART := &"minecraft:chest_minecart"
const HOPPER_CART := &"minecraft:hopper_minecart"
const FURNACE_CART := &"minecraft:furnace_minecart"
const TNT_CART := &"minecraft:tnt_minecart"
const COAL := &"minecraft:coal"
const FLINT := &"minecraft:flint_and_steel"
const ITEM_ENT := &"mc:item"
const RAIL_Y: int = 64
const ROW: int = 8
const FUEL_TICKS: int = 3600
const FUSE_TICKS: int = 80

func before_each() -> void:
	_WorldReset.reset_all(self, true)
	assert_true(Mc.packs.load("res://packs/vanilla"), "载入 vanilla 包")
	Mc.world._rollback(&"vanilla")

func after_each() -> void:
	for a: StringName in [&"forward", &"sneak"]:
		if InputMap.has_action("mc_" + String(a)):
			Input.action_release("mc_" + String(a))
	_WorldReset.reset_all(self, true)

func _begin() -> void:
	Mc.world._begin(SEED)
	assert_not_null(Mc.world._gen_chunk(0, 0), "空列已生成")
	Mc.world.fill(Vector3i(0, 63, 0), Vector3i(16, 1, 16), Mc.blocks.state(STONE))
	Mc.clock._tick()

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

func _track_x(x_from: int, x_to: int, z: int = ROW) -> void:
	for x in range(x_from, x_to + 1):
		assert_true(Mc.world.edit(Vector3i(x, RAIL_Y, z), Mc.blocks.state(RAIL), &"pack"),
			"铺轨 %d,%d" % [x, z])
	Mc.clock._tick()
	_floor_body(Vector3(x_from, RAIL_Y - 1, z), Vector3(x_to - x_from + 1, 1, 1))
	_settle()

func _track_z(z_from: int, z_to: int, x: int = 8) -> void:
	for z in range(z_from, z_to + 1):
		assert_true(Mc.world.edit(Vector3i(x, RAIL_Y, z), Mc.blocks.state(RAIL), &"pack"),
			"铺轨 %d,%d" % [x, z])
	Mc.clock._tick()
	_floor_body(Vector3(x, RAIL_Y - 1, z_from), Vector3(1, 1, z_to - z_from + 1))
	_settle()

func _spawn(id: StringName, pos: Vector3) -> McEntity:
	var e := Mc.entities.spawn(id, pos, {})
	assert_not_null(e, "生成 %s" % id)
	return e

func _count(id: StringName) -> int:
	var n := 0
	for ent in Mc.entities.all():
		if ent != null and is_instance_valid(ent) and ent.def != null and ent.def.id == id:
			n += 1
	return n

func _entity_hit(cart: McEntity) -> McRayHit:
	var hit := McRayHit.new()
	hit.hit_kind = &"entity"
	hit.entity = cart
	return hit

func test_four_cart_variants_are_registered_with_recipes() -> void:
	var kinds := {CHEST_CART: "chest", HOPPER_CART: "hopper", FURNACE_CART: "furnace", TNT_CART: "tnt"}
	var parts := {CHEST_CART: CHEST, HOPPER_CART: &"minecraft:hopper", FURNACE_CART: &"minecraft:furnace",
		TNT_CART: &"minecraft:tnt"}
	for id_v: Variant in kinds.keys():
		var id: StringName = id_v
		assert_true(Mc.entities._defs.has(id), "实体 %s 已注册" % id)
		assert_true(Mc.items.has(id), "物品 %s 已注册" % id)
		var def := Mc.entities._defs[id] as McEntityDef
		assert_eq(String(_Rails.cart_kind(def)), String(kinds[id]), "%s 的种类" % id)
		assert_eq(def.physics_kind, &"rail", "%s 走轨道" % id)
		var recipe := Mc.recipes.match([Mc.items.stack(parts[id], 1), Mc.items.stack(CART, 1)], 2)
		assert_not_null(recipe, "%s 能用矿车 + 部件合成" % id)
		if recipe != null:
			assert_eq((recipe as McRecipe).result_id, id, "配方产物是 %s" % id)
	assert_eq(String(_Rails.cart_kind((Mc.entities._defs[CART] as McEntityDef))), "plain", "普通矿车")
	assert_eq(int(_Rails.container_spec_of(Mc.entities._defs[CART] as McEntityDef).get("size", 0)), 0,
		"普通矿车没有容器")
	assert_eq(int(_Rails.container_spec_of(Mc.entities._defs[HOPPER_CART] as McEntityDef).get("size", 0)), 5,
		"漏斗矿车 5 格")

func test_use_empty_cart_rides_forward_and_sneak_dismounts() -> void:
	_begin()
	_track_z(4, 12)
	var p := FX.make_player(self, Vector3(8.5, 65, 8.5))
	p.rotation.y = 0.0
	var cart := _spawn(CART, Vector3(8.5, RAIL_Y + 0.1, 8.5))
	if cart == null:
		return
	assert_true(p._try_use(_entity_hit(cart)), "右键空矿车被消费")
	assert_true(p.vehicle == cart, "坐进去")
	assert_true(cart.data.get("rider") == p, "矿车记下骑手")
	Input.action_press("mc_forward")
	await FX.push_ticks(self, 6)
	Input.action_release("mc_forward")
	assert_lt(cart.global_position.z, 7.8, "按前进能走（z=%.2f）" % cart.global_position.z)
	assert_almost_eq(cart.global_position.x, 8.5, 0.02, "沿南北向轨道")
	assert_almost_eq(p.global_position.z, cart.global_position.z, 0.06, "骑手跟着车走")
	var z0 := cart.global_position.z
	await FX.push_ticks(self, 6)
	assert_lt(cart.global_position.z, z0 - 0.5, "松开前进后靠惯性继续走")
	Input.action_press("mc_sneak")
	await FX.push_ticks(self, 2)
	Input.action_release("mc_sneak")
	assert_null(p.vehicle, "潜行下车")
	assert_false(cart.data.has("rider"), "车上的骑手记录清掉")
	assert_false(cart.data.has("ride_drive"), "下车时清掉推力")
	var ghost := Node3D.new()
	add_child(ghost)
	cart.data["rider"] = ghost
	ghost.free()
	assert_true(p._try_use(_entity_hit(cart)), "骑手记录已经失效的车仍能坐")
	assert_true(p.vehicle == cart, "再次入座")
	p.dismount()

func test_placing_rail_takes_shape_from_look_direction() -> void:
	_begin()
	var p := FX.make_player(self, Vector3(8.5, 65, 8.5))
	var hit := McRayHit.new()
	hit.hit_kind = &"block"
	hit.normal = Vector3.UP
	for id: StringName in [RAIL, &"minecraft:powered_rail", &"minecraft:detector_rail", &"minecraft:activator_rail"]:
		var def := Mc.blocks.get_def(id)
		p.rotation.y = -PI / 2
		assert_eq(p._place_props(def, hit).get(&"shape", &""), &"east_west", "%s 朝东西看 → east_west" % id)
		p.rotation.y = 0.0
		assert_eq(p._place_props(def, hit).get(&"shape", &""), &"north_south", "%s 朝南北看 → north_south" % id)

func test_right_click_chest_cart_opens_screen_and_get_container_finds_it() -> void:
	_begin()
	_track_x(4, 12)
	var cell := Vector3i(8, RAIL_Y, ROW)
	var cart := _spawn(CHEST_CART, Vector3(8.5, RAIL_Y + 0.1, ROW + 0.5))
	if cart == null:
		return
	await FX.push_ticks(self, 2)
	assert_eq(_shape(cell), "east_west", "东西向轨道")
	var inv := Mc.world.get_container(cell)
	assert_not_null(inv, "get_container 在该格找到运输矿车的库存")
	if inv == null:
		return
	assert_eq(inv.size, 27, "运输矿车 27 格")
	inv.set_slot(0, Mc.items.stack(STONE, 5))
	var p := FX.make_player(self, Vector3(6.5, 65, ROW + 0.5))
	assert_true(p._try_use(_entity_hit(cart)), "右键运输矿车被消费")
	assert_null(p.vehicle, "运输矿车不给人坐")
	assert_false(cart.data.has("ride_drive"), "开屏不推车")
	assert_eq((Mc.hud._stack as Array).size(), 1, "打开了 1 个屏幕")
	if (Mc.hud._stack as Array).size() == 1:
		var top: Control = (Mc.hud._stack as Array).back()
		assert_eq(StringName(String(top.get("screen_id"))), &"chest", "是 chest 屏")
	Mc.hud._close_all()
	assert_eq(int(_Rails.container_spec(cart).get("size", 0)), 27, "容器规格来自 entity_containers")
	assert_true(_Rails.cart_container(cart) == inv, "同一格拿到的是同一个库存")

func test_cart_container_and_kind_data_survive_save_and_load() -> void:
	_begin()
	_track_x(4, 12)
	var cart := _spawn(CHEST_CART, Vector3(5.5, RAIL_Y + 0.1, ROW + 0.5))
	if cart == null:
		return
	var inv := _Rails.cart_container(cart)
	inv.set_slot(0, Mc.items.stack(STONE, 5))
	inv.set_slot(26, Mc.items.stack(COAL, 3))
	var entry: Dictionary = Mc.entities._entry_of(cart)
	assert_false(entry.is_empty(), "运输矿车进存档")
	var saved: Dictionary = entry.get("data", {})
	assert_true(saved.has("container"), "容器随实体数据存")
	assert_true(saved.get("container") is Dictionary and (saved["container"] as Dictionary).has("__inv__"),
		"容器按 __inv__ 编码")
	var restored: Dictionary = Mc.entities._restore_data(saved)
	var inv_v: Variant = restored.get("container")
	assert_true(inv_v is McInventory, "读回是 McInventory")
	if inv_v is McInventory:
		var back := inv_v as McInventory
		assert_eq(back.size, 27, "格数不变")
		assert_eq(back.get_slot(0).item_id, STONE, "第 0 格还是石头")
		assert_eq(back.get_slot(0).count, 5, "数量不变")
		assert_eq(back.get_slot(26).item_id, COAL, "第 26 格还是煤")
		assert_eq(back.get_slot(26).count, 3, "数量不变")
	var ghost := Node3D.new()
	add_child(ghost)
	cart.data["rider"] = ghost
	ghost.free()
	var with_ghost: Dictionary = Mc.entities._entry_of(cart)
	assert_false(with_ghost.is_empty(), "实体数据里留着已释放的引用时存档照常")
	assert_true((with_ghost.get("data", {}) as Dictionary).has("container"), "容器仍在存档里")
	assert_false((with_ghost.get("data", {}) as Dictionary).has("rider"), "已释放的引用不进存档")
	cart.data.erase("rider")
	var engine := _spawn(FURNACE_CART, Vector3(7.5, RAIL_Y + 0.1, ROW + 0.5))
	if engine == null:
		return
	engine.data["fuel"] = 7
	engine.data["facing"] = Vector3(1, 0, 0)
	var saved2: Dictionary = Mc.entities._data_to_save(engine.data)
	assert_eq(int(saved2.get("fuel", 0)), 7, "燃料刻数存档")
	assert_true(saved2.get("facing") is Dictionary, "方向按向量存档")
	var back2: Dictionary = Mc.entities._restore_data(saved2)
	assert_eq(int(back2.get("fuel", 0)), 7, "燃料刻数读回")
	assert_true(back2.get("facing") == Vector3(1, 0, 0), "方向读回")
	var hopper := _spawn(HOPPER_CART, Vector3(9.5, RAIL_Y + 0.1, ROW + 0.5))
	if hopper == null:
		return
	hopper.data["enabled"] = false
	var back3: Dictionary = Mc.entities._restore_data(Mc.entities._data_to_save(hopper.data))
	assert_false(bool(back3.get("enabled", true)), "漏斗矿车的启停状态读回")

func test_hopper_cart_picks_up_drops_and_pulls_from_chest_above() -> void:
	_begin()
	_track_x(4, 12)
	assert_true(Mc.world.edit(Vector3i(8, RAIL_Y + 1, ROW), Mc.blocks.state(CHEST), &"pack"),
		"轨道上方放箱子")
	Mc.world.get_container(Vector3i(8, RAIL_Y + 1, ROW)).set_slot(0, Mc.items.stack(DIRT, 2))
	var cart := _spawn(HOPPER_CART, Vector3(4.5, RAIL_Y + 0.1, ROW + 0.5))
	if cart == null:
		return
	assert_eq(_Rails.cart_container(cart).size, 5, "漏斗矿车 5 格")
	var dropped := Mc.entities.spawn(ITEM_ENT, Vector3(6.5, RAIL_Y + 0.5, ROW + 0.5), {
		"stack": {"item_id": String(STICK), "count": 2, "data": {}},
	})
	assert_not_null(dropped, "掉落物生成")
	await FX.push_ticks(self, 1)
	assert_true(_Runtime.push_cart(cart, Vector3(1, 0, 0)), "推车向东")
	await FX.push_ticks(self, 26)
	var inv := _Rails.cart_container(cart)
	assert_eq(inv.count_of(STICK), 2, "经过掉落物时把它收进来")
	assert_eq(inv.count_of(DIRT), 2, "经过上方箱子时每刻抽 1 件")
	assert_eq(Mc.world.get_container(Vector3i(8, RAIL_Y + 1, ROW)).count_of(DIRT), 0, "箱子空了")
	assert_gt(cart.global_position.x, 9.0, "车已驶过")
	cart.data["enabled"] = false
	var dropped2 := Mc.entities.spawn(ITEM_ENT, Vector3(10.5, RAIL_Y + 0.5, ROW + 0.5), {
		"stack": {"item_id": String(STICK), "count": 1, "data": {}},
	})
	assert_not_null(dropped2, "第二个掉落物生成")
	assert_true(_Runtime.push_cart(cart, Vector3(1, 0, 0)), "再推")
	await FX.push_ticks(self, 8)
	assert_eq(inv.count_of(STICK), 2, "停用的漏斗矿车不收物")

func test_activator_rail_disables_and_reenables_hopper_cart() -> void:
	_begin()
	_track_x(4, 14)
	assert_true(Mc.world.edit(Vector3i(10, RAIL_Y, ROW), Mc.blocks.state(ACTIVATOR), &"pack"),
		"放激活轨")
	Mc.clock._tick()
	_settle()
	assert_eq(_shape(Vector3i(10, RAIL_Y, ROW)), "east_west", "激活轨取直")
	var cart := _spawn(HOPPER_CART, Vector3(5.5, RAIL_Y + 0.1, ROW + 0.5))
	if cart == null:
		return
	await FX.push_ticks(self, 1)
	assert_true(_Runtime.push_cart(cart, Vector3(1, 0, 0)), "推车向东")
	await FX.push_ticks(self, 36)
	assert_gt(cart.global_position.x, 11.5, "车已驶过激活轨（x=%.2f）" % cart.global_position.x)
	assert_true(bool(cart.data.get("enabled", true)), "经过未通电的激活轨 → 漏斗矿车启用")
	_swap_power(Vector3i(10, RAIL_Y - 1, ROW), &"minecraft:redstone_block")
	Mc.clock._tick()
	Mc.clock._tick()
	Mc.clock._tick()
	assert_eq(_prop(Vector3i(10, RAIL_Y, ROW), &"powered"), true, "激活轨带电")
	var rail := Vector3i(10, RAIL_Y, ROW)
	assert_true(_Runtime.push_cart(cart, Vector3(-1, 0, 0)), "先推一把抵消东行的惯性")
	await FX.push_ticks(self, 2)
	assert_true(_Runtime.push_cart(cart, Vector3(-1, 0, 0)), "再推回西边")
	await FX.push_ticks(self, 16)
	assert_false(bool(cart.data.get("enabled", true)), "经过通电的激活轨 → 漏斗矿车停用（x=%.2f）"
		% cart.global_position.x)
	assert_not_null(_drop_item(Vector3(cart.global_position.x - 1.5, RAIL_Y + 0.3, ROW + 0.5)), "车前放一个掉落物")
	assert_true(_Runtime.push_cart(cart, Vector3(-1, 0, 0)), "停用状态下继续往西")
	await FX.push_ticks(self, 14)
	assert_lt(cart.global_position.x, 7.5, "车已驶过那个掉落物（x=%.2f）" % cart.global_position.x)
	assert_eq(_item_count(STICK), 1, "停用期间轨道上的掉落物不被收走")
	assert_eq(_Rails.cart_container(cart).count_of(STICK), 0, "车里没有东西")
	_swap_power(Vector3i(10, RAIL_Y - 1, ROW), STONE)
	Mc.clock._tick()
	Mc.clock._tick()
	Mc.clock._tick()
	assert_false(_prop(rail, &"powered"), "激活轨断电")
	assert_not_null(_drop_item(Vector3(9.0, RAIL_Y + 0.3, ROW + 0.5)), "回程的路上、激活轨西侧放一个掉落物")
	assert_not_null(_drop_item(Vector3(11.6, RAIL_Y + 0.3, ROW + 0.5)), "激活轨东侧再放一个掉落物")
	assert_true(_Runtime.push_cart(cart, Vector3(1, 0, 0)), "先推一把抵消西行的惯性")
	await FX.push_ticks(self, 2)
	assert_true(_Runtime.push_cart(cart, Vector3(1, 0, 0)), "推回东边")
	await FX.push_ticks(self, 38)
	assert_gt(cart.global_position.x, 12.8, "车已驶过激活轨与两个掉落物（x=%.2f）" % cart.global_position.x)
	assert_true(bool(cart.data.get("enabled", true)), "再经过断电的激活轨 → 漏斗矿车恢复")
	assert_eq(_item_count(STICK), 2, "停用期间驶过的那个还在，恢复后驶过的那个被收走")
	assert_eq(_Rails.cart_container(cart).count_of(STICK), 1, "收进车里")

func test_furnace_cart_takes_fuel_runs_and_pushes_another_cart() -> void:
	_begin()
	_track_x(4, 14)
	var p := FX.make_player(self, Vector3(5.5, 65, ROW + 0.5))
	p.rotation.y = -PI / 2
	p.inventory.set_slot(0, Mc.items.stack(COAL, 2))
	p.inventory.set_slot(1, Mc.items.stack(STONE, 1))
	p.selected_slot = 0
	var cart := _spawn(FURNACE_CART, Vector3(6.5, RAIL_Y + 0.1, ROW + 0.5))
	var lead := _spawn(CART, Vector3(7.4, RAIL_Y + 0.1, ROW + 0.5))
	if cart == null or lead == null:
		return
	var hit := _entity_hit(cart)
	assert_true(p._try_use(hit), "拿煤右键动力矿车被消费")
	assert_eq(int(cart.data.get("fuel", 0)), FUEL_TICKS, "加一次煤 = rule furnace_minecart_fuel_ticks")
	var facing_v: Variant = cart.data.get("facing")
	assert_true(facing_v is Vector3 and (facing_v as Vector3).y == float(0)
		and is_equal_approx((facing_v as Vector3).length(), 1.0), "朝玩家面对的水平方向")
	assert_eq(p.inventory.count_of(COAL), 1, "煤消耗 1")
	assert_null(p.vehicle, "动力矿车不给人坐")
	p.selected_slot = 1
	assert_true(p._try_use(hit), "拿非燃料右键动力矿车：包侧不加油，引擎按推车处理")
	assert_eq(int(cart.data.get("fuel", 0)), FUEL_TICKS, "燃料不变")
	assert_null(p.vehicle, "不坐人")
	assert_true(cart.data.has("ride_drive"), "退到引擎的推车")
	cart.data.erase("ride_drive")
	p.selected_slot = 0
	assert_true(p._try_use(hit), "再加一次煤")
	assert_eq(int(cart.data.get("fuel", 0)), FUEL_TICKS * 2, "燃料累加")
	assert_eq(p.inventory.count_of(COAL), 0, "煤用完")
	await FX.push_ticks(self, 10)
	assert_gt(cart.global_position.x, 7.8, "动力矿车自己往前走（x=%.2f）" % cart.global_position.x)
	assert_gt(lead.global_position.x, 8.6, "推着前面的车走（x=%.2f）" % lead.global_position.x)
	var fuel := int(cart.data.get("fuel", 0))
	assert_true(fuel > FUEL_TICKS * 2 - 13 and fuel <= FUEL_TICKS * 2 - 9, "燃料每刻 −1（%d）" % fuel)

func test_tnt_cart_ignites_by_flint_or_fire_and_explodes_after_fuse() -> void:
	_begin()
	_track_x(4, 14)
	var p := FX.make_player(self, Vector3(13.5, 65, ROW + 0.5))
	p.inventory.set_slot(0, Mc.items.stack(FLINT, 1))
	p.selected_slot = 0
	var blasts: Array = []
	var sub: int = Mc.events.on(&"explosion", func(center: Vector3, power: float) -> void:
		blasts.append([center, power]))
	var bomb := _spawn(TNT_CART, Vector3(4.5, RAIL_Y + 0.1, ROW + 0.5))
	if bomb == null:
		Mc.events.off(sub)
		return
	assert_false(bomb.data.has("fuse"), "开局没点燃")
	assert_true(p._try_use(_entity_hit(bomb)), "拿打火石右键 TNT 矿车被消费")
	assert_eq(int(bomb.data.get("fuse", -1)), FUSE_TICKS, "引信 = rule tnt_minecart_fuse_ticks")
	assert_eq(int(p.inventory.get_slot(0).data.get("damage", 0)), 1, "打火石扣 1 点耐久")
	assert_null(p.vehicle, "TNT 矿车不给人坐")
	var boom_at := -1
	for i in range(FUSE_TICKS + 10):
		Mc.clock._tick()
		if _count(TNT_CART) == 0:
			boom_at = i + 1
			break
	assert_eq(boom_at, FUSE_TICKS, "引信走完（80 刻）才爆，一刻不多不少")
	assert_eq(_count(TNT_CART), 0, "TNT 矿车消失")
	assert_eq(_item_count(TNT_CART), 0, "爆炸的 TNT 矿车不掉落")
	assert_eq(blasts.size(), 1, "爆炸事件恰 1 次")
	var burned := _spawn(TNT_CART, Vector3(6.5, RAIL_Y + 0.1, ROW + 0.5))
	if burned == null:
		Mc.events.off(sub)
		return
	burned.data["_fire"] = 1
	Mc.clock._tick()
	assert_true(burned.data.has("fuse"), "着火的 TNT 矿车被点燃")
	Mc.events.off(sub)

func test_minecart_damage_accumulates_and_breaks_with_drops() -> void:
	_begin()
	_track_x(4, 12)
	var cart := _spawn(CHEST_CART, Vector3(6.5, RAIL_Y + 0.1, ROW + 0.5))
	if cart == null:
		return
	_Rails.cart_container(cart).set_slot(0, Mc.items.stack(STONE, 3))
	var drops_cb := Mc.hooks.get_hook(&"entity_drops")
	assert_true(drops_cb.is_valid(), "包登记了 entity_drops")
	var drops: Array = drops_cb.call(cart, {}) if drops_cb.is_valid() else []
	assert_eq(drops.size(), 2, "运输矿车掉自身 1 件 + 容器里的东西")
	if drops.size() == 2:
		assert_eq((drops[0] as McStack).item_id, CHEST_CART, "掉运输矿车")
		assert_eq((drops[1] as McStack).item_id, STONE, "连容器内容物一起掉")
		assert_eq((drops[1] as McStack).count, 3, "数量不变")
	assert_true(cart.damage(3, {}), "3 点伤害")
	assert_eq(int(cart.data.get("damage", 0)), 30, "每 1 点伤害累计 minecart_damage_scale")
	assert_false(cart._dead, "没超过 minecart_break_threshold 不毁")
	await FX.push_ticks(self, 2)
	assert_true(int(cart.data.get("damage", 0)) <= 29, "累计值每刻减 1（%d）" % int(cart.data.get("damage", 0)))
	assert_true(cart.damage(1, {}), "再 1 点")
	assert_false(cart._dead, "累计不超 40 仍不毁（%d）" % int(cart.data.get("damage", 0)))
	assert_true(cart.damage(5, {}), "5 点一击")
	assert_true(cart._dead, "超过 40 即毁（%d）" % int(cart.data.get("damage", 0)))
	assert_eq(_item_count(CHEST_CART), 1, "毁掉时掉自身")
	assert_eq(_item_count(STONE), 1, "毁掉时掉容器内容物")
	var plain := _spawn(CART, Vector3(9.5, RAIL_Y + 0.1, ROW + 0.5))
	if plain == null:
		return
	assert_true(plain.damage(4, {}), "4 点")
	assert_false(plain._dead, "恰好 40 不毁（%d）" % int(plain.data.get("damage", 0)))

func _item_count(id: StringName) -> int:
	var n := 0
	for ent in Mc.entities.all():
		if ent == null or not is_instance_valid(ent) or ent.def == null or ent.def.id != ITEM_ENT:
			continue
		var raw: Variant = (ent.data.get("stack", {}) as Dictionary).get("item_id", "")
		if StringName(String(raw)) == id:
			n += 1
	return n

func _shape(pos: Vector3i) -> String:
	return String(_prop(pos, &"shape"))

func _prop(pos: Vector3i, key: StringName) -> Variant:
	return Mc.world.get_block(pos).get_prop(key)

func _swap_power(pos: Vector3i, id: StringName) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id), &"pack"), "放电源 %s" % id)

func _drop_item(pos: Vector3) -> McEntity:
	return Mc.entities.spawn(ITEM_ENT, pos, {
		"stack": {"item_id": String(STICK), "count": 1, "data": {}},
	})
