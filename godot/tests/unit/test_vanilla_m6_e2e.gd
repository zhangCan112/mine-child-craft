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

func _place(pos: Vector3i, id: StringName, props: Dictionary = {}) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id, props), &"generation"),
		"预置 " + String(id) + " @ " + str(pos))

func _find_entity(id: StringName) -> McEntity:
	for e in Mc.entities.all():
		if e.def != null and e.def.id == id:
			return e
	return null
