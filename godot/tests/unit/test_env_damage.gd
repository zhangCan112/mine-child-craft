extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const EnvDmg := preload("res://mc_engine/internal/environment_damage.gd")
const FluidEngine := preload("res://mc_engine/internal/fluid_engine.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const VANILLA := "res://packs/vanilla"

const FULL_RULES := {
	"lava_damage_ticks": 10, "lava_damage": 4.0,
	"suffocate_damage_ticks": 20, "suffocate_damage": 1.0,
	"void_damage_ticks": 10, "void_damage": 4.0,
	"cactus_damage_ticks": 10, "cactus_damage": 1.0,
	"fire_duration_ticks": 300, "fire_damage_ticks": 20, "fire_damage": 1.0,
	"freeze_ticks": 140, "freeze_damage": 1.0,
}

var p: McPlayer = null

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

func after_each() -> void:
	p = null
	_WorldReset.reset_all(self)

func _player_at(pos: Vector3, mode := &"survival") -> McPlayer:
	p = McPlayer.new()
	add_child_autofree(p)
	p.global_position = pos
	p.set("_game_mode", mode)
	return p

func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func _fill_ground() -> void:
	var grass := Mc.blocks.state(&"minecraft:grass_block")
	Mc.world.fill(Vector3i(0, -1, 0), Vector3i(16, 1, 16), grass)
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(16, 1, 16)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(8, -0.5, 8)
	add_child_autofree(body)

func test_evaluate_zero_rules_silent() -> void:
	assert_eq(EnvDmg.evaluate({"lava": true}, {}), {}, "零包 rule 缺省 → 岩浆无伤害")
	assert_eq(EnvDmg.evaluate({"head_solid": true, "void": true, "cactus": true}, {}),
		{}, "窒息 / 虚空 / 仙人掌零包静默")
	assert_eq(EnvDmg.evaluate({"fire_left": 280}, {}), {}, "着火零包静默")
	assert_eq(EnvDmg.evaluate({"snow_ticks": 140}, {}), {}, "细雪零包静默")

func test_evaluate_creative_immune() -> void:
	assert_eq(EnvDmg.evaluate({"creative": true, "lava": true, "head_solid": true,
		"void": true, "cactus": true, "fire_left": 20, "snow_ticks": 140}, FULL_RULES),
		{}, "creative 全类型免疫")

func test_evaluate_kinds_and_priority() -> void:
	var lava := EnvDmg.evaluate({"lava": true}, FULL_RULES)
	assert_eq(lava["kind"], &"lava", "岩浆 kind")
	assert_almost_eq(float(lava["amount"]), 4.0, 0.0001, "岩浆伤害 4")
	assert_eq(int(lava["interval"]), 10, "岩浆间隔 10 tick")
	var wall := EnvDmg.evaluate({"head_solid": true}, FULL_RULES)
	assert_eq(wall["kind"], &"in_wall", "窒息 kind")
	assert_eq(int(wall["interval"]), 20, "窒息间隔 20 tick")
	assert_eq(EnvDmg.evaluate({"void": true}, FULL_RULES)["kind"], &"void", "虚空 kind")
	assert_eq(EnvDmg.evaluate({"cactus": true}, FULL_RULES)["kind"], &"cactus", "仙人掌 kind")
	var burn := EnvDmg.evaluate({"fire_left": 280}, FULL_RULES)
	assert_eq(burn["kind"], &"on_fire", "着火期恒返回")
	assert_almost_eq(float(burn["amount"]), 1.0, 0.0001, "着火伤害 1")
	assert_eq(int(burn["interval"]), 20, "着火间隔 20 tick")
	var burn_late := EnvDmg.evaluate({"fire_left": 299}, FULL_RULES)
	assert_eq(burn_late["kind"], &"on_fire", "着火任意时刻均返回（节奏由调用方统一计数）")
	assert_eq(EnvDmg.evaluate({"fire_left": 0}, FULL_RULES), {}, "不着火不结算")
	var frozen := EnvDmg.evaluate({"snow_ticks": 140}, FULL_RULES)
	assert_eq(frozen["kind"], &"freeze", "细雪冻满恒返回")
	assert_eq(int(frozen["interval"]), 140, "冻结间隔 = freeze_ticks")
	assert_eq(EnvDmg.evaluate({"snow_ticks": 100}, FULL_RULES), {}, "未冻满不结算")
	var both := EnvDmg.evaluate({"lava": true, "head_solid": true, "void": true}, FULL_RULES)
	assert_eq(both["kind"], &"lava", "多源同时 → 岩浆优先")

func test_lava_damage_fire_and_water_clear() -> void:
	_fill_ground()
	var lava := Mc.blocks.state(&"minecraft:lava")
	Mc.world.fill(Vector3i(7, 0, 3), Vector3i(3, 1, 3), lava)
	var water := Mc.blocks.state(&"minecraft:water")
	Mc.world.edit(Vector3i(14, 0, 4), water, &"generation")
	Mc.world.edit(Vector3i(13, 0, 4), Mc.blocks.state(&"minecraft:stone"), &"generation")
	Mc.world.edit(Vector3i(15, 0, 4), Mc.blocks.state(&"minecraft:stone"), &"generation")
	Mc.world.edit(Vector3i(14, 0, 3), Mc.blocks.state(&"minecraft:stone"), &"generation")
	Mc.world.edit(Vector3i(14, 0, 5), Mc.blocks.state(&"minecraft:stone"), &"generation")
	_player_at(Vector3(8.5, 0.1, 4.5))
	Mc.game.player = p
	await _ticks(25)
	assert_lt(p.health, 19.0, "岩浆中每 10 tick 掉 4 HP")
	assert_gt(int(p.get("_fire_ticks")), 0, "岩浆点燃着火倒计时")
	assert_gt(int(p.get("_env_ticks")), 0, "环境暴露计数在跑")
	p.teleport(Vector3(12.5, 0.1, 4.5))
	await _ticks(25)
	assert_lt(p.health, 16.0, "走出岩浆后持续燃烧每 20 tick 扣 1 HP")
	assert_gt(int(p.get("_fire_ticks")), 0, "着火倒计时未耗尽")
	assert_eq(String(p.get("_env_kind")), "on_fire", "燃烧期 kind = on_fire")
	p.teleport(Vector3(14.5, 0.1, 4.5))
	await _ticks(2)
	assert_eq(int(p.get("_fire_ticks")), 0, "入水着火清零")

func test_suffocate_and_void() -> void:
	_fill_ground()
	_player_at(Vector3(8.5, 0.1, 4.5))
	Mc.game.player = p
	Mc.world.edit(Vector3i(8, 1, 4), Mc.blocks.state(&"minecraft:stone"), &"generation")
	await _ticks(25)
	assert_almost_eq(p.health, 19.0, 0.1, "头嵌实心方块每 20 tick 掉 1 HP")
	p.teleport(Vector3(8.5, -200.0, 4.5))
	await _ticks(15)
	assert_almost_eq(p.health, 15.0, 0.1, "y < void_min_y 每 10 tick 掉 4 HP")

func test_void_zero_pack_silent() -> void:
	_fill_ground()
	var h := FX.push_rules({&"void_min_y": -1000, &"void_damage_ticks": 0,
		&"void_damage": 0.0})
	_player_at(Vector3(8.5, -200.0, 4.5))
	Mc.game.player = p
	await _ticks(12)
	assert_eq(p.health, 20.0, "零包 void 缺省 → 虚空无伤害")
	Mc.hooks.reset(h)

func test_creative_env_immune_live() -> void:
	_fill_ground()
	var lava := Mc.blocks.state(&"minecraft:lava")
	Mc.world.fill(Vector3i(7, 0, 3), Vector3i(3, 1, 3), lava)
	Mc.world.edit(Vector3i(8, 1, 4), Mc.blocks.state(&"minecraft:stone"), &"generation")
	_player_at(Vector3(8.5, 0.1, 4.5), &"creative")
	Mc.game.player = p
	await _ticks(30)
	assert_eq(p.health, 20.0, "creative 岩浆 / 窒息全免")

func test_fall_damage_reset_tags() -> void:
	_fill_ground()
	_player_at(Vector3(11.5, 8.0, 4.5))
	Mc.game.player = p
	await _ticks(60)
	assert_lt(p.health, 20.0, "对照：裸地高坠受伤")
	var h := FX.push_rules({&"fall_damage_reset_tags": [&"test:soft_land"]})
	var def := McBlockDef.new()
	def.id = &"test:soft_land_block"
	def.tags = [&"test:soft_land"] as Array[StringName]
	Mc.packs._loading_id = &"m2_06b"
	Mc.blocks._begin_pack(&"m2_06b")
	Mc.blocks.register(def)
	Mc.blocks._end_pack()
	Mc.packs._loading_id = &""
	var soft := Mc.blocks.state(&"test:soft_land_block")
	Mc.world.fill(Vector3i(6, 0, 3), Vector3i(4, 1, 4), soft)
	if p != null and is_instance_valid(p):
		p.free()
	p = null
	_player_at(Vector3(7.5, 8.0, 4.5))
	Mc.game.player = p
	await _ticks(60)
	assert_eq(p.health, 20.0, "落在 fall_damage_reset_tags 方块 → 摔伤清零")
	Mc.hooks.reset(h)
	Mc.blocks._rollback(&"m2_06b")

func test_fluid_push_player_downstream() -> void:
	_fill_ground()
	var src := Mc.blocks.state(&"minecraft:water", {"level": 8})
	var mid := Mc.blocks.state(&"minecraft:water", {"level": 7})
	Mc.world.edit(Vector3i(10, 0, 4), src, &"generation")
	Mc.world.edit(Vector3i(9, 0, 4), mid, &"generation")
	_player_at(Vector3(9.5, 0.1, 4.5))
	Mc.game.player = p
	await _ticks(3)
	assert_lt(float(p.get("_v").x), 0.0, "流动水中玩家获得下游推力（−X 远离源）")
	assert_eq(FluidEngine.flow_vector(Vector3i(9, 0, 4)),
		Vector3(-1, 0, 0) * 0.014, "flow_vector 指向下游且乘 fluid_push_scale")

func test_fluid_push_mob_downstream() -> void:
	_fill_ground()
	var src := Mc.blocks.state(&"minecraft:water", {"level": 8})
	var mid := Mc.blocks.state(&"minecraft:water", {"level": 7})
	Mc.world.edit(Vector3i(10, 0, 4), src, &"generation")
	Mc.world.edit(Vector3i(9, 0, 4), mid, &"generation")
	_player_at(Vector3(13.5, 0.1, 10.5))
	Mc.game.player = p
	FX.register_defs()
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(9.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	for s_v in (e._selector._slots as Array).duplicate():
		e.remove_goal(s_v["goal"] as McGoal)
	e.add_goal(McGoal.new(), 9)
	e._v = Vector3.ZERO
	var x0 := e.global_position.x
	var item := Mc.entities.spawn(&"mc:item", Vector3(9.5, 0.2, 4.5), {
		"stack": {"item_id": "minecraft:stone", "count": 1, "data": {}},
	})
	assert_ne(item, null)
	if item == null:
		return
	var ix0 := item.global_position.x
	await _ticks(8)
	assert_lt(e.global_position.x, x0, "流动水中 mob 被推向下游")
	assert_lt(item.global_position.x, ix0, "流动水中掉落物被推向下游")

func test_zero_pack_no_flow() -> void:
	assert_eq(FluidEngine.flow_vector(Vector3i(9, 0, 4)), Vector3.ZERO,
		"无流体格 flow_vector 恒零")
