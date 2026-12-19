extends GutTest

const RedstoneEngine := preload("res://mc_engine/internal/redstone_engine.gd")
const PistonEngine := preload("res://mc_engine/internal/piston_engine.gd")
const Rails := preload("res://mc_engine/internal/automation_rails.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")

const VANILLA := "res://packs/vanilla"

const M6_BLOCKS: Array[StringName] = [
	&"minecraft:redstone_block", &"minecraft:redstone_lamp", &"minecraft:lever",
	&"minecraft:piston", &"minecraft:sticky_piston", &"minecraft:slime_block",
	&"minecraft:honey_block", &"minecraft:hopper", &"minecraft:dispenser",
	&"minecraft:dropper", &"minecraft:rail", &"minecraft:powered_rail",
	&"minecraft:detector_rail",
]

const EAST := Vector3i(1, 0, 0)
const LEVER_POS := Vector3i(0, 1, 0)
const STONE_POS := Vector3i(1, 1, 0)
const LAMP_POS := Vector3i(2, 1, 0)
const PISTON_POS := Vector3i(1, 1, 4)
const HEAD_POS := Vector3i(2, 1, 4)
const STONE_TOP_POS := Vector3i(2, 2, 4)
const HONEY_POS := Vector3i(2, 1, 5)
const HOPPER_POS := Vector3i(4, 2, 8)
const CHEST_POS := Vector3i(4, 3, 8)
const DISPENSER_POS := Vector3i(5, 2, 8)
const DISPENSER_FRONT := Vector3i(6, 2, 8)
const UNDER_DISPENSER_FRONT := Vector3i(6, 1, 8)
const DOWN := Vector3i(0, -1, 0)
const FURNACE_POS := Vector3i(8, 3, 12)
const FURNACE_TOP_HOPPER := Vector3i(8, 4, 12)
const FURNACE_SIDE_HOPPER := Vector3i(7, 3, 12)
const FURNACE_UNDER_HOPPER := Vector3i(8, 2, 12)
const CART_DISPENSER_POS := Vector3i(6, 1, 14)
const CART_RAIL_POS := Vector3i(7, 1, 14)

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

func after_each() -> void:
	Mc.game.player = null
	_WorldReset.reset_all(self)
	Mc.world._columns.clear()

func test_m6_blocks_registered_with_tags_containers_and_light() -> void:
	for id in M6_BLOCKS:
		assert_true(Mc.blocks.has(id), String(id) + " 已注册")
	var lamp := Mc.blocks.get_def(&"minecraft:redstone_lamp")
	assert_eq(lamp.light_emission_lit, 15, "红石灯点亮发光 15")
	assert_true(lamp.properties.has(&"lit"), "红石灯有 lit 属性")
	var lever := Mc.blocks.get_def(&"minecraft:lever")
	assert_eq(lever.render_kind, &"custom", "拉杆非十字：自定义盒体渲染")
	assert_true(lever.hitbox.begins_with("decal:"), "拉杆 hitbox 为 decal（可选中原位、无碰撞）")
	assert_eq(lever.support, &"floor", "拉杆贴地支撑")
	assert_true(lever.tags.has(&"minecraft:redstone_lever"), "拉杆带 redstone_lever tag")
	assert_true(lever.properties.has(&"powered"), "拉杆有 powered 属性")
	var piston := Mc.blocks.get_def(&"minecraft:piston")
	assert_true(piston.properties.has(&"facing"), "活塞有 facing 属性")
	assert_true(piston.properties.has(&"extended"), "活塞有 extended 属性")
	assert_true(piston.tags.has(&"minecraft:piston"), "活塞带 piston tag")
	assert_true(Mc.blocks.get_def(&"minecraft:sticky_piston").tags.has(&"minecraft:sticky_piston"),
		"粘性活塞带 sticky_piston tag")
	assert_true(Mc.blocks.get_def(&"minecraft:redstone_block").tags.has(&"minecraft:redstone_block"),
		"红石块带 redstone_block tag")
	assert_true(Mc.blocks.get_def(&"minecraft:slime_block").tags.has(&"minecraft:slime_blocks"),
		"粘液块带 slime_blocks tag")
	assert_true(Mc.blocks.get_def(&"minecraft:honey_block").tags.has(&"minecraft:slime_blocks"),
		"蜂蜜块带 slime_blocks tag")
	assert_eq(Mc.blocks.get_def(&"minecraft:hopper").inventory_size, 5, "漏斗 5 槽")
	assert_true(Mc.blocks.get_def(&"minecraft:hopper").tags.has(&"minecraft:hopper"), "漏斗带 hopper tag")
	assert_eq(Mc.blocks.get_def(&"minecraft:dispenser").inventory_size, 9, "发射器 9 槽")
	assert_true(Mc.blocks.get_def(&"minecraft:dispenser").tags.has(&"minecraft:dispenser"),
		"发射器带 dispenser tag")
	assert_eq(Mc.blocks.get_def(&"minecraft:dropper").inventory_size, 9, "投掷器 9 槽")
	assert_true(Mc.blocks.get_def(&"minecraft:dropper").tags.has(&"minecraft:dropper"),
		"投掷器带 dropper tag")
	for rail_id in [&"minecraft:rail", &"minecraft:powered_rail", &"minecraft:detector_rail",
			&"minecraft:activator_rail"]:
		var rail_def := Mc.blocks.get_def(rail_id)
		assert_true(rail_def.tags.has(&"minecraft:rails"), String(rail_id) + " 带 rails tag")
		assert_eq(rail_def.render_kind, &"custom", String(rail_id) + " 非十字：扁平轨道盒体渲染")
		assert_true(rail_def.hitbox.begins_with("decal:"), String(rail_id) + " hitbox 为 decal（无碰撞）")
		assert_eq(rail_def.support, &"floor", String(rail_id) + " 贴地支撑")
	assert_true(Mc.blocks.get_def(&"minecraft:obsidian").tags.has(&"minecraft:obsidian"),
		"黑曜石带 obsidian tag（活塞不可推表匹配）")

func test_use_block_flips_lever_powered_prop_and_data() -> void:
	_place(LEVER_POS, &"minecraft:lever")
	var use_block := Mc.hooks.get_hook(&"use_block")
	assert_true(use_block.is_valid(), "vanilla 加载 → use_block 已注册")
	assert_true(bool(use_block.call(LEVER_POS, Mc.world.get_block(LEVER_POS), null, McStack.new())),
		"右键拉杆消费本次使用")
	assert_true(bool(Mc.world.get_block(LEVER_POS).get_prop(&"powered")), "powered 属性翻转 true")
	assert_true(bool(Mc.world.get_block_data(LEVER_POS).get("powered", false)),
		"block_data powered 同步 true")
	assert_true(bool(use_block.call(LEVER_POS, Mc.world.get_block(LEVER_POS), null, McStack.new())),
		"再右键拉杆消费")
	assert_false(bool(Mc.world.get_block(LEVER_POS).get_prop(&"powered")), "powered 属性翻回 false")
	assert_false(bool(Mc.world.get_block_data(LEVER_POS).get("powered", true)),
		"block_data powered 同步 false")
	assert_true(Mc.packs.unload(&"vanilla"))
	assert_false(Mc.hooks.get_hook(&"use_block").is_valid(), "卸载后 use_block 干净 reset")

func test_redstone_lever_strong_charges_stone_to_light_lamp() -> void:
	_place(LEVER_POS, &"minecraft:lever", {&"powered": true})
	_place(STONE_POS, &"minecraft:stone")
	_place(LAMP_POS, &"minecraft:redstone_lamp")
	assert_gt(RedstoneEngine.strong_power_from(LEVER_POS, EAST), 0, "开启拉杆输出强充能")
	assert_gt(RedstoneEngine.weak_power_at(STONE_POS), 0, "石块经强充能进入弱充能态")
	assert_true(RedstoneEngine.update_lamp(LAMP_POS), "红石灯点亮")
	assert_true(bool(Mc.world.get_block_data(LAMP_POS).get("lit", false)), "灯 lit 写回 block_data")
	var use_block := Mc.hooks.get_hook(&"use_block")
	assert_true(bool(use_block.call(LEVER_POS, Mc.world.get_block(LEVER_POS), null, McStack.new())),
		"右键关闭拉杆")
	assert_eq(RedstoneEngine.strong_power_from(LEVER_POS, EAST), 0, "关闭拉杆输出 0")
	assert_false(RedstoneEngine.update_lamp(LAMP_POS), "红石灯熄灭")
	assert_false(bool(Mc.world.get_block_data(LAMP_POS).get("lit", true)), "lit 写回 false")

func test_sticky_piston_slime_push_pull_stone_without_honey() -> void:
	_place(PISTON_POS, &"minecraft:sticky_piston")
	_place(HEAD_POS, &"minecraft:slime_block")
	_place(STONE_TOP_POS, &"minecraft:stone")
	_place(HONEY_POS, &"minecraft:honey_block")
	var res := PistonEngine.extend(PISTON_POS, EAST)
	assert_true(bool(res.ok), "粘性活塞 + 粘液块推动成功")
	assert_eq(int(res.moved), 2, "粘液块带动石块共 2 格")
	assert_eq(int(res.destroyed), 0, "无压毁")
	assert_eq(Mc.world.get_block(HEAD_POS + EAST).def_id, &"minecraft:slime_block", "粘液块前进 1 格")
	assert_eq(Mc.world.get_block(STONE_TOP_POS + EAST).def_id, &"minecraft:stone", "石块随粘液块随行")
	assert_eq(Mc.world.get_block(HEAD_POS).def_id, &"", "粘液块原格空气")
	assert_eq(Mc.world.get_block(HONEY_POS).def_id, &"minecraft:honey_block", "蜂蜜块不同组不被粘连")
	assert_eq(Mc.world.get_block(HONEY_POS + EAST).def_id, &"", "蜂蜜块目标格仍空气")
	assert_true(bool(Mc.world.get_block_data(PISTON_POS).get("extended", false)), "extended 置位")
	var ret := PistonEngine.retract(PISTON_POS, EAST, true)
	assert_true(bool(ret.ok), "粘性收回成功")
	assert_eq(int(ret.pulled), 2, "粘液块 + 石块整体拉回 2 格")
	assert_eq(Mc.world.get_block(HEAD_POS).def_id, &"minecraft:slime_block", "粘液块拉回原位")
	assert_eq(Mc.world.get_block(STONE_TOP_POS).def_id, &"minecraft:stone", "石块拉回原位")
	assert_eq(Mc.world.get_block(HEAD_POS + EAST).def_id, &"", "粘液块新位清空")
	assert_eq(Mc.world.get_block(HONEY_POS).def_id, &"minecraft:honey_block", "蜂蜜块全程原地")
	Mc.world._flush_edits()
	assert_eq(Mc.world.get_block(HEAD_POS).def_id, &"minecraft:slime_block", "结算 1 刻后粘液块保留")
	assert_eq(Mc.world.get_block(STONE_TOP_POS).def_id, &"minecraft:stone", "结算 1 刻后石块保留")
	assert_false(bool(Mc.world.get_block_data(PISTON_POS).get("extended", true)), "extended 复位")

func test_hopper_moves_chest_items_into_dispenser_then_fires() -> void:
	_place(HOPPER_POS, &"minecraft:hopper")
	_place(DISPENSER_POS, &"minecraft:dispenser")
	_place(CHEST_POS, &"minecraft:chest")
	var chest_inv := Mc.world.get_container(CHEST_POS)
	var hopper_inv := Mc.world.get_container(HOPPER_POS)
	var disp_inv := Mc.world.get_container(DISPENSER_POS)
	assert_ne(chest_inv, null, "箱子容器就绪")
	assert_ne(hopper_inv, null, "漏斗容器就绪")
	assert_ne(disp_inv, null, "发射器容器就绪")
	assert_eq(hopper_inv.size, 5, "漏斗容器 5 槽")
	chest_inv.set_slot(0, Mc.items.stack(&"minecraft:dirt", 3))
	var first: Dictionary = Rails.tick_hopper(HOPPER_POS, EAST, false, 100)
	assert_false(bool(first.locked), "未充能不锁止")
	assert_false(bool(first.pushed), "漏斗为空先推不动")
	assert_true(bool(first.pulled), "从上方箱子抽取 1 件")
	assert_eq(chest_inv.get_slot(0).count, 2, "箱 3 → 2")
	assert_eq(hopper_inv.get_slot(0).count, 1, "漏斗收入 1 件")
	assert_eq(int(Mc.world.get_block_data(HOPPER_POS).get("next_tick", -1)), 108,
		"next_tick = 100 + 8（rule hopper_cooldown_ticks）")
	for n in range(101, 108):
		Rails.tick_hopper(HOPPER_POS, EAST, false, n)
	assert_true(disp_inv.get_slot(0).is_empty(), "冷却内发射器不动")
	var second: Dictionary = Rails.tick_hopper(HOPPER_POS, EAST, false, 108)
	assert_true(bool(second.pushed), "冷却到期推入发射器")
	assert_true(bool(second.pulled), "同刻继续抽取")
	assert_eq(disp_inv.get_slot(0).item_id, &"minecraft:dirt", "发射器收到泥土")
	assert_eq(disp_inv.get_slot(0).count, 1, "发射器 1 件")
	assert_eq(chest_inv.get_slot(0).count, 1, "箱 2 → 1")
	var locked: Dictionary = Rails.tick_hopper(HOPPER_POS, EAST, true, 200)
	assert_true(bool(locked.locked), "红石充能锁止漏斗")
	disp_inv.set_slot(0, Mc.items.stack(&"minecraft:water_bucket", 1))
	var rng := RandomNumberGenerator.new()
	rng.seed = 20261213
	var pour: Dictionary = Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(pour.fired), "发射器倒水")
	assert_eq(Mc.world.get_block(DISPENSER_FRONT).def_id, &"minecraft:water", "前方格倒出水源")
	assert_eq(disp_inv.get_slot(0).item_id, &"minecraft:bucket", "水桶换回空桶")
	disp_inv.set_slot(0, Mc.items.stack(&"minecraft:arrow", 2))
	var shoot: Dictionary = Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(shoot.fired), "发射器射箭")
	assert_eq(disp_inv.get_slot(0).count, 1, "箭 −1")
	var proj := _find_entity(&"minecraft:arrow")
	assert_not_null(proj, "箭投射物生成")
	if proj != null:
		assert_almost_eq(proj.position.x, 6.5, 0.001, "箭在前方格中心")
		assert_almost_eq(proj.velocity.x, 52.0, 0.001, "launch 速度 = rule arrow_speed")
		proj.despawn(false)

func test_minecart_boost_and_brake_on_powered_rail() -> void:
	_place(Vector3i(8, 1, 8), &"minecraft:powered_rail")
	_place(Vector3i(9, 1, 8), &"minecraft:detector_rail")
	_place(Vector3i(10, 1, 8), &"minecraft:rail")
	var res: Dictionary = Rails.step_minecart(Vector3(8.5, 2, 8.5), Vector3(0.2, 0, 0),
		&"powered", Vector3(1, 0, 0), true)
	assert_true(bool(res.on_rail), "通电充能轨在轨")
	assert_almost_eq((res.vel as Vector3).x, 0.26, 0.0001, "0.2 + rule rail_boost_accel 加速")
	var vel: Vector3 = res.vel
	for i in range(8):
		res = Rails.step_minecart(Vector3(8.5, 2, 8.5), vel, &"powered", Vector3(1, 0, 0), true)
		vel = res.vel
	assert_almost_eq(vel.x, 0.4, 0.0001, "钳速至 rule rail_max_speed")
	var brake: Dictionary = Rails.step_minecart(Vector3(8.5, 2, 8.5), Vector3(0.4, 0, 0),
		&"powered", Vector3(1, 0, 0), false)
	assert_almost_eq((brake.vel as Vector3).x, 0.2, 0.0001, "断电制动 ×0.5")
	brake = Rails.step_minecart(Vector3(8.5, 2, 8.5), brake.vel, &"powered", Vector3(1, 0, 0), false)
	assert_almost_eq((brake.vel as Vector3).x, 0.1, 0.0001, "继续制动")
	brake = Rails.step_minecart(Vector3(8.5, 2, 8.5), brake.vel, &"powered", Vector3(1, 0, 0), false)
	assert_true((brake.vel as Vector3) == Vector3.ZERO, "三步停稳归零")
	var det: Dictionary = Rails.step_minecart(Vector3(9.5, 2, 8.5), Vector3(0.3, 0, 0),
		&"detector", Vector3(1, 0, 0), false)
	assert_eq(int(det.detector_signal), 15, "探测轨输出信号 15")

func test_hopper_routes_into_vanilla_furnace_by_face() -> void:
	_place(FURNACE_POS, &"minecraft:furnace")
	_place(FURNACE_TOP_HOPPER, &"minecraft:hopper", {&"facing": "down"})
	_place(FURNACE_SIDE_HOPPER, &"minecraft:hopper", {&"facing": "east"})
	_place(FURNACE_UNDER_HOPPER, &"minecraft:hopper", {&"facing": "east"})
	var furnace := Mc.world.get_container(FURNACE_POS)
	assert_eq(furnace.size, 3, "熔炉 3 格：原料、燃料、产物")
	Mc.world.get_container(FURNACE_TOP_HOPPER).set_slot(0, Mc.items.stack(&"minecraft:raw_iron", 1))
	var top: Dictionary = Rails.tick_hopper(FURNACE_TOP_HOPPER, DOWN, false, 100)
	assert_true(bool(top.pushed), "顶面的漏斗推进熔炉")
	assert_eq(furnace.get_slot(0).item_id, &"minecraft:raw_iron", "顶面只进原料格")
	var side_inv := Mc.world.get_container(FURNACE_SIDE_HOPPER)
	side_inv.set_slot(0, Mc.items.stack(&"minecraft:raw_iron", 1))
	var side: Dictionary = Rails.tick_hopper(FURNACE_SIDE_HOPPER, EAST, false, 100)
	assert_false(bool(side.pushed), "燃料格空着也不放燃料以外的物品")
	assert_eq(side_inv.get_slot(0).count, 1, "矿石留在漏斗里")
	assert_true(furnace.get_slot(1).is_empty(), "燃料格里没有矿石")
	assert_eq(furnace.count_of(&"minecraft:raw_iron"), 1, "原料格没有被侧面塞进第二件")
	side_inv.set_slot(1, Mc.items.stack(&"minecraft:coal", 1))
	side = Rails.tick_hopper(FURNACE_SIDE_HOPPER, EAST, false, 108)
	assert_true(bool(side.pushed), "侧面的漏斗逐槽试到煤，把煤推进熔炉")
	assert_eq(furnace.get_slot(1).item_id, &"minecraft:coal", "侧面只进燃料格")
	assert_eq(furnace.get_slot(1).count, 1, "燃料格 1 块煤")
	assert_eq(side_inv.get_slot(0).count, 1, "矿石仍留在第一格")
	furnace.set_slot(1, Mc.items.stack(&"minecraft:coal", 3))
	furnace.set_slot(2, Mc.items.stack(&"minecraft:iron_ingot", 2))
	var under: Dictionary = Rails.tick_hopper(FURNACE_UNDER_HOPPER, EAST, false, 100)
	assert_true(bool(under.pulled), "熔炉下面的漏斗抽取")
	assert_eq(furnace.get_slot(2).count, 1, "只抽产物格")
	assert_eq(furnace.get_slot(1).count, 3, "燃料格不动")

func test_vanilla_dispenser_primes_tnt_lights_fire_and_scoops_fluid() -> void:
	_place(DISPENSER_POS, &"minecraft:dispenser", {&"facing": "east"})
	_place(UNDER_DISPENSER_FRONT, &"minecraft:stone")
	var inv := Mc.world.get_container(DISPENSER_POS)
	var rng := RandomNumberGenerator.new()
	rng.seed = 20261218
	inv.set_slot(0, Mc.items.stack(&"minecraft:tnt", 2))
	var res: Dictionary = Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "TNT 物品 → 点燃的 TNT 实体")
	assert_eq(inv.get_slot(0).count, 1, "TNT 物品 −1")
	var boom := _find_entity(&"minecraft:tnt")
	assert_not_null(boom, "面向的格子里生成 minecraft:tnt 实体")
	if boom != null:
		assert_eq(int(boom.data.get("fuse", -1)), 80, "引信 = rule tnt_fuse_ticks")
		assert_eq(StringName(String(boom.data.get("block_id", ""))), &"minecraft:tnt", "带着方块 id")
		assert_almost_eq(boom.position.x, 6.5, 0.001, "在发射器面向的格子里")
		boom.despawn(false)
	_place(DISPENSER_FRONT, &"minecraft:tnt")
	inv.set_slot(0, Mc.items.stack(&"minecraft:flint_and_steel", 1))
	res = Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "打火石对着 TNT")
	assert_true(Mc.world.get_block(DISPENSER_FRONT).is_air(), "TNT 方块换成实体")
	boom = _find_entity(&"minecraft:tnt")
	assert_not_null(boom, "点燃的 TNT 实体生成")
	if boom != null:
		assert_eq(int(boom.data.get("fuse", -1)), 80, "引信 = rule tnt_fuse_ticks")
		boom.despawn(false)
	var flint := inv.get_slot(0)
	assert_eq(flint.item_id, &"minecraft:flint_and_steel", "打火石留在槽里")
	assert_eq(int(flint.data.get("damage", -1)), 1, "耐久扣 1")
	assert_eq(_entity_count(&"mc:item"), 0, "点燃 TNT 不掉落物品")
	res = Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "打火石对着有支撑的空气格")
	assert_eq(Mc.world.get_block(DISPENSER_FRONT).def_id, &"minecraft:fire", "放火")
	assert_eq(int(inv.get_slot(0).data.get("damage", -1)), 2, "再扣 1 点耐久")
	_place_air(DISPENSER_FRONT)
	_place(DISPENSER_FRONT, &"minecraft:water")
	inv.set_slot(0, Mc.items.stack(&"minecraft:bucket", 2))
	res = Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "空桶对着水源")
	assert_true(Mc.world.get_block(DISPENSER_FRONT).is_air(), "水源被收走")
	assert_eq(inv.get_slot(0).count, 1, "空桶 −1")
	assert_eq(inv.get_slot(1).item_id, &"minecraft:water_bucket", "装满的水桶放进空格")
	inv.set_slot(0, Mc.items.stack(&"minecraft:splash_potion", 1,
		{"effects": [{"id": "minecraft:healing", "duration": 1, "amplifier": 0}]}))
	res = Rails.fire_dispenser(DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "喷溅药水 → 投掷物")
	var potion := _find_entity(&"minecraft:splash_potion")
	assert_not_null(potion, "喷溅药水投射物生成")
	if potion != null:
		assert_almost_eq(potion.velocity.x, 30.0, 0.001, "速度 = rule potion_speed")
		assert_almost_eq(float(potion.data.get("splash_radius", 0.0)), 1.5, 0.001,
			"溅射半径 = rule potion_splash_radius")
		assert_eq(potion.data.get("effects", []).size(), 1, "药水效果随投射物走")
		potion.despawn(false)

func test_vanilla_dispenser_places_minecart_only_on_rails() -> void:
	_place(CART_DISPENSER_POS, &"minecraft:dispenser", {&"facing": "east"})
	_place(CART_RAIL_POS, &"minecraft:rail")
	var inv := Mc.world.get_container(CART_DISPENSER_POS)
	var rng := RandomNumberGenerator.new()
	rng.seed = 20261219
	inv.set_slot(0, Mc.items.stack(&"minecraft:minecart", 1))
	var res: Dictionary = Rails.fire_dispenser(CART_DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "矿车 → 面前是铁轨")
	assert_true(inv.get_slot(0).is_empty(), "矿车物品用掉")
	var cart := _find_entity(&"minecraft:minecart")
	assert_not_null(cart, "铁轨上生成矿车实体")
	if cart != null:
		assert_almost_eq(cart.position.x, 7.5, 0.001, "在面前的铁轨格")
		assert_almost_eq(cart.position.y, 1.5, 0.001, "在铁轨格的中心高度")
		cart.despawn(false)
	_place_air(CART_RAIL_POS)
	inv.set_slot(0, Mc.items.stack(&"minecraft:minecart", 1))
	res = Rails.fire_dispenser(CART_DISPENSER_POS, EAST, true, rng)
	assert_true(bool(res.fired), "面前不是铁轨 → 按投掷器方式丢出")
	assert_null(_find_entity(&"minecraft:minecart"), "不生成矿车实体")
	assert_true(inv.get_slot(0).is_empty(), "矿车物品用掉")
	var dropped := _find_entity(&"mc:item")
	assert_not_null(dropped, "丢出矿车物品")
	if dropped != null:
		assert_eq(StringName(String(dropped.data.get("stack", {}).get("item_id", ""))),
			&"minecraft:minecart", "丢出的是矿车")

func test_vanilla_dispenser_and_hopper_tables_match_java_1_21_4() -> void:
	var behaviors: Variant = _rule(&"dispenser_behaviors")
	assert_true(behaviors is Array, "rule：dispenser_behaviors 是一张有序表")
	var by_match: Dictionary = {}
	if behaviors is Array:
		for row_v: Variant in (behaviors as Array):
			if row_v is Dictionary:
				by_match[String((row_v as Dictionary).get("match", ""))] = row_v
	assert_true(by_match.has("#minecraft:arrows"), "箭按标签匹配")
	assert_eq(String((by_match["#minecraft:arrows"] as Dictionary).get("action", "")),
		"launch_projectile", "箭 → 发射")
	for bucket_id in ["minecraft:water_bucket", "minecraft:lava_bucket"]:
		assert_true(by_match.has(bucket_id), String(bucket_id) + " 有登记")
		if by_match.has(bucket_id):
			var row: Dictionary = by_match[bucket_id]
			assert_eq(String(row.get("action", "")), "place_fluid", String(bucket_id) + " → 倒出")
			assert_eq(String(row.get("leaves", "")), "minecraft:bucket", "倒完留下空桶")
	assert_eq(String((by_match.get("minecraft:bucket", {}) as Dictionary).get("action", "")),
		"take_fluid", "空桶 → 舀流体源")
	assert_eq(String((by_match.get("minecraft:tnt", {}) as Dictionary).get("action", "")),
		"spawn_primed", "TNT → 点燃的 TNT")
	assert_eq(String((by_match.get("minecraft:tnt", {}) as Dictionary).get("fuse", "")),
		"tnt_fuse_ticks", "引信读 rule")
	var cart: Dictionary = by_match.get("minecraft:minecart", {})
	assert_eq(String(cart.get("action", "")), "spawn_entity", "矿车 → 生成实体")
	assert_eq(String(cart.get("on_tag", "")), "#minecraft:rails", "只在铁轨上生成")
	var flint: Variant = by_match.get("minecraft:flint_and_steel", {})
	assert_true(flint is Dictionary and (flint as Dictionary).get("actions") is Array,
		"打火石按顺序试两个动作")
	if flint is Dictionary and (flint as Dictionary).get("actions") is Array:
		var acts: Array = (flint as Dictionary)["actions"]
		assert_eq(String((acts[0] as Dictionary).get("action", "")), "prime_block", "先看是不是 TNT")
		assert_eq(String((acts[1] as Dictionary).get("action", "")), "place_block", "再放火")
		assert_eq(String((acts[1] as Dictionary).get("block", "")), "minecraft:fire", "放的是火")
		assert_true(bool((acts[1] as Dictionary).get("needs_support", false)), "火要有支撑")
	var routing: Variant = _rule(&"hopper_routing")
	assert_true(routing is Dictionary, "rule：hopper_routing 是一张表")
	for oven_id in ["minecraft:furnace", "minecraft:blast_furnace", "minecraft:smoker"]:
		assert_true(routing is Dictionary and (routing as Dictionary).has(oven_id),
			String(oven_id) + " 有路由")
		if not (routing is Dictionary) or not (routing as Dictionary).has(oven_id):
			continue
		var route: Dictionary = (routing as Dictionary)[oven_id]
		var insert: Dictionary = route.get("insert", {})
		assert_eq(_ints(insert.get("top", [])), [0] as Array, String(oven_id) + "：顶面进原料格")
		var side: Dictionary = insert.get("side", {})
		assert_eq(_ints(side.get("slots", [])), [1] as Array, String(oven_id) + "：侧面进燃料格")
		assert_eq(side.get("items", []), ["@fuel"] as Array, String(oven_id) + "：侧面只进燃料")
		assert_false(insert.has("bottom"), String(oven_id) + "：底面不放")
		assert_eq(_ints(route.get("extract", [])), [2] as Array, String(oven_id) + "：下面只抽产物格")

func _ints(v: Variant) -> Array:
	var out: Array = []
	if v is Array:
		for x_v: Variant in (v as Array):
			if x_v is int or x_v is float:
				out.append(int(x_v))
	return out

func _rule(name: StringName) -> Variant:
	var cb := Mc.hooks.get_hook(&"rule")
	return cb.call(name, null) if cb.is_valid() else null

func _entity_count(id: StringName) -> int:
	var n := 0
	for e in Mc.entities.all():
		if e.def != null and e.def.id == id:
			n += 1
	return n

func _place_air(pos: Vector3i) -> void:
	assert_true(Mc.world.edit(pos, McBlockState.new(), &"generation"), "清空 " + str(pos))

func _place(pos: Vector3i, id: StringName, props: Dictionary = {}) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id, props), &"generation"),
		"预置 " + String(id) + " @ " + str(pos))

func _find_entity(id: StringName) -> McEntity:
	for e in Mc.entities.all():
		if e.def != null and e.def.id == id:
			return e
	return null
