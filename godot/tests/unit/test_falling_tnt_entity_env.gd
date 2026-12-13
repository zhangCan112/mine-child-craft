extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const VANILLA := "res://packs/vanilla"
const DEF_OWNER := &"test:falling_tnt"
const BLOCK_OWNER := &"test:falling_tnt_blocks"
const LANDING := Vector3i(4, 0, 4)
const NIGHT := 18000

var _booms: Array = []

func _put_col() -> void:
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

func after_each() -> void:
	_WorldReset.reset_all(self)
	Mc.entities._rollback(DEF_OWNER)
	Mc.blocks._rollback(BLOCK_OWNER)

func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func _fill_ground(id: StringName = &"minecraft:grass_block") -> void:
	_put_col()
	var ground := Mc.blocks.state(id)
	Mc.world.fill(Vector3i(0, -1, 0), Vector3i(16, 1, 16), ground)
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(16, 1, 16)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(8, -0.5, 8)
	add_child_autofree(body)

func _register_defs() -> void:
	if Mc.entities._defs.has(&"test:falling_sand"):
		return
	var prev: StringName = Mc.entities._loading_id
	Mc.entities._loading_id = DEF_OWNER
	var falling := McEntityDef.new()
	falling.id = &"test:falling_sand"
	falling.kind = &"falling_block"
	falling.hitbox = Vector2(0.5, 0.5)
	Mc.entities.register(falling)
	var tnt := McEntityDef.new()
	tnt.id = &"test:tnt"
	tnt.kind = &"tnt"
	tnt.hitbox = Vector2(0.5, 0.5)
	Mc.entities.register(tnt)
	var mob := McEntityDef.new()
	mob.id = &"test:dummy_mob"
	mob.kind = &"mob"
	mob.category = &"hostile"
	mob.max_health = 20.0
	mob.hitbox = Vector2(0.6, 1.8)
	Mc.entities.register(mob)
	Mc.entities._loading_id = prev

func _register_tag_blocks() -> void:
	if Mc.blocks.has(&"test:ftnt_flame"):
		return
	var prev: StringName = Mc.packs._loading_id
	Mc.packs._loading_id = BLOCK_OWNER
	Mc.blocks._begin_pack(BLOCK_OWNER)
	var fire := McBlockDef.new()
	fire.id = &"test:ftnt_flame"
	fire.tags = [&"minecraft:fire"] as Array[StringName]
	Mc.blocks.register(fire)
	var cactus := McBlockDef.new()
	cactus.id = &"test:ftnt_cactus"
	cactus.tags = [&"minecraft:cactus"] as Array[StringName]
	Mc.blocks.register(cactus)
	var snow := McBlockDef.new()
	snow.id = &"test:ftnt_snow"
	snow.tags = [&"minecraft:powder_snow"] as Array[StringName]
	Mc.blocks.register(snow)
	Mc.blocks._end_pack()
	Mc.packs._loading_id = prev

func _register_silent_blocks() -> void:
	if Mc.blocks.has(&"test:ftnt_stone"):
		return
	var prev: StringName = Mc.packs._loading_id
	Mc.packs._loading_id = BLOCK_OWNER
	Mc.blocks._begin_pack(BLOCK_OWNER)
	var stone := McBlockDef.new()
	stone.id = &"test:ftnt_stone"
	Mc.blocks.register(stone)
	var lava := McBlockDef.new()
	lava.id = &"test:ftnt_lava"
	lava.is_fluid = true
	lava.light_emission = 2
	Mc.blocks.register(lava)
	Mc.blocks._end_pack()
	Mc.packs._loading_id = prev

func _spawn_zombie(pos: Vector3) -> McEntity:
	var e := Mc.entities.spawn(&"minecraft:zombie", pos)
	assert_ne(e, null, "僵尸 spawn 非空")
	if e == null:
		return null
	for s_v in (e._selector._slots as Array).duplicate():
		e.remove_goal(s_v["goal"] as McGoal)
	e.data.erase("armor")
	e._v = Vector3.ZERO
	return e

func test_falling_block_lands_and_restores() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	_fill_ground()
	_register_defs()
	var e := Mc.entities.spawn(&"test:falling_sand", Vector3(4.5, 3, 4.5),
		{"block_id": "minecraft:sand"})
	assert_ne(e, null, "falling_block spawn 非空")
	if e == null:
		return
	var waited := 0
	while waited < 60 and is_instance_valid(e):
		await _ticks(1)
		waited += 1
	assert_lt(waited, 60, "悬空 3 格在 60 tick 内落地")
	assert_true(not is_instance_valid(e), "触地后实体消失")
	assert_eq(Mc.world.get_block(LANDING).def_id, &"minecraft:sand", "落点还原 minecraft:sand")

func test_falling_block_onto_torch_drops_item() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	_fill_ground()
	_register_defs()
	Mc.world.edit(LANDING, Mc.blocks.state(&"minecraft:torch"), &"generation")
	var e := Mc.entities.spawn(&"test:falling_sand", Vector3(4.5, 3, 4.5),
		{"block_id": "minecraft:sand"})
	assert_ne(e, null, "falling_block spawn 非空")
	if e == null:
		return
	var waited := 0
	while waited < 60 and is_instance_valid(e):
		await _ticks(1)
		waited += 1
	assert_true(not is_instance_valid(e), "触地后实体消失")
	assert_eq(Mc.world.get_block(LANDING).def_id, &"minecraft:torch", "火把未被覆盖")
	var drops := 0
	var drop_id := &""
	for x_v in Mc.entities.all():
		var x := x_v as McEntity
		if x == null or not is_instance_valid(x) or x.def == null or x.def.id != &"mc:item":
			continue
		drops += 1
		var s := x._stack()
		if s != null:
			drop_id = s.item_id
	assert_eq(drops, 1, "生成恰好 1 个 mc:item 掉落物")
	assert_eq(drop_id, &"minecraft:sand", "掉落物 = minecraft:sand")

func test_tnt_fuse_explodes() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	_fill_ground()
	_register_defs()
	for dx in range(3):
		for dy in range(3):
			for dz in range(3):
				Mc.world.edit(Vector3i(7 + dx, 1 + dy, 3 + dz),
					Mc.blocks.state(&"minecraft:stone"), &"generation")
	var e := Mc.entities.spawn(&"test:tnt", Vector3(8.5, 0.1, 4.5), {"fuse": 5})
	assert_ne(e, null, "tnt spawn 非空")
	if e == null:
		return
	_booms.clear()
	Mc.events.on(&"explosion", func(_center: Vector3, power: float) -> void:
		_booms.append(power))
	await _ticks(6)
	assert_eq(_booms.size(), 1, "explosion 事件恰一次")
	if _booms.size() == 1:
		assert_almost_eq(float(_booms[0]), 4.0, 0.0001, "威力 = vanilla tnt_power 4")
	assert_true(not is_instance_valid(e), "引信归 0 实体销毁")
	assert_true(Mc.world.get_block(Vector3i(8, 2, 4)).is_air(), "周围石头被炸出坑")

func test_mob_lava_ignite_and_water_clear() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	_fill_ground()
	Mc.clock.set_time_of_day(NIGHT)
	var lava := Mc.blocks.state(&"minecraft:lava")
	Mc.world.fill(Vector3i(7, 0, 3), Vector3i(3, 1, 3), lava)
	var water := Mc.blocks.state(&"minecraft:water")
	Mc.world.edit(Vector3i(14, 0, 4), water, &"generation")
	Mc.world.edit(Vector3i(13, 0, 4), Mc.blocks.state(&"minecraft:stone"), &"generation")
	Mc.world.edit(Vector3i(15, 0, 4), Mc.blocks.state(&"minecraft:stone"), &"generation")
	Mc.world.edit(Vector3i(14, 0, 3), Mc.blocks.state(&"minecraft:stone"), &"generation")
	Mc.world.edit(Vector3i(14, 0, 5), Mc.blocks.state(&"minecraft:stone"), &"generation")
	var e := _spawn_zombie(Vector3(8.5, 0.1, 4.5))
	if e == null:
		return
	await _ticks(25)
	assert_almost_eq(e.health, 12.0, 0.1, "岩浆中每 10 tick 扣 4 HP")
	assert_true(bool(e.data.get("burning", false)), "岩浆点燃 burning")
	assert_gt(int(e.data.get("_fire", 0)), 0, "着火倒计时已点燃")
	e.teleport(Vector3(12.5, 0.1, 4.5))
	await _ticks(25)
	assert_almost_eq(e.health, 11.0, 0.1, "走出岩浆后持续燃烧每 20 tick 扣 1 HP")
	assert_gt(int(e.data.get("_fire", 0)), 0, "着火倒计时未耗尽")
	e.teleport(Vector3(14.5, 0.1, 4.5))
	await _ticks(2)
	assert_eq(int(e.data.get("_fire", 0)), 0, "入水着火清零")
	assert_false(bool(e.data.get("burning", false)), "入水熄灭")

func test_mob_suffocate_and_void() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	_fill_ground()
	Mc.clock.set_time_of_day(NIGHT)
	var e := _spawn_zombie(Vector3(8.5, 0.1, 4.5))
	if e == null:
		return
	Mc.world.edit(Vector3i(8, 1, 4), Mc.blocks.state(&"minecraft:stone"), &"generation")
	await _ticks(25)
	assert_almost_eq(e.health, 19.0, 0.1, "头嵌实心方块每 20 tick 窒息扣 1 HP")
	e.teleport(Vector3(8.5, -200.0, 4.5))
	await _ticks(15)
	assert_almost_eq(e.health, 15.0, 0.1, "y < void_min_y 每 10 tick 扣 4 HP")

func test_mob_cactus_contact() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	_fill_ground()
	_register_tag_blocks()
	Mc.clock.set_time_of_day(NIGHT)
	var e := _spawn_zombie(Vector3(8.5, 0.1, 4.5))
	if e == null:
		return
	Mc.world.edit(Vector3i(9, 0, 4), Mc.blocks.state(&"test:ftnt_cactus"), &"generation")
	await _ticks(25)
	assert_almost_eq(e.health, 18.0, 0.1, "贴靠 cactus tag 方块每 10 tick 扣 1 HP")

func test_mob_fire_tag_ignites() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	_fill_ground()
	_register_tag_blocks()
	Mc.clock.set_time_of_day(NIGHT)
	var e := _spawn_zombie(Vector3(8.5, 0.1, 4.5))
	if e == null:
		return
	Mc.world.edit(Vector3i(8, 0, 4), Mc.blocks.state(&"test:ftnt_flame"), &"generation")
	await _ticks(25)
	assert_true(bool(e.data.get("burning", false)), "火方块点燃 burning")
	assert_gt(int(e.data.get("_fire", 0)), 0, "火方块点燃着火倒计时")
	assert_lt(e.health, 20.0, "火方块着火期扣血")

func test_mob_powder_snow_freeze() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	_fill_ground()
	_register_tag_blocks()
	Mc.clock.set_time_of_day(NIGHT)
	var h := FX.push_rules({"freeze_ticks": 8, "freeze_damage": 1.0})
	var e := _spawn_zombie(Vector3(8.5, 0.1, 4.5))
	if e == null:
		Mc.hooks.reset(h)
		return
	Mc.world.edit(Vector3i(8, 0, 4), Mc.blocks.state(&"test:ftnt_snow"), &"generation")
	await _ticks(20)
	assert_almost_eq(e.health, 19.0, 0.1, "站入细雪累计 freeze_ticks 后冻伤 1 HP")
	assert_eq(int(e.data.get("_snow", 0)), 8, "细雪累计计数封顶在 freeze_ticks")
	Mc.hooks.reset(h)

func test_zero_pack_silent() -> void:
	assert_eq(float(Rule.value(&"falling_block_gravity")), 0.0, "零包 falling_block_gravity = 0")
	assert_eq(float(Rule.value(&"tnt_power")), 0.0, "零包 tnt_power = 0")
	_register_defs()
	_register_silent_blocks()
	_fill_ground(&"test:ftnt_stone")
	var e := Mc.entities.spawn(&"test:falling_sand", Vector3(4.5, 3, 4.5),
		{"block_id": "test:ftnt_stone"})
	assert_ne(e, null, "falling_block spawn 非空")
	if e == null:
		return
	await _ticks(5)
	assert_true(is_instance_valid(e), "重力 0 → 不下落")
	assert_almost_eq(e.global_position.y, 3.0, 0.01, "位置未变")
	_booms.clear()
	Mc.events.on(&"explosion", func(_center: Vector3, _power: float) -> void:
		_booms.append(1))
	var t := Mc.entities.spawn(&"test:tnt", Vector3(8.5, 0.1, 4.5), {"fuse": 2})
	assert_ne(t, null, "tnt spawn 非空")
	if t == null:
		return
	await _ticks(4)
	assert_eq(_booms.size(), 0, "tnt_power 0 → 不炸")
	assert_true(not is_instance_valid(t), "引信烧完实体销毁但无爆炸")
	Mc.world.edit(Vector3i(8, 0, 4), Mc.blocks.state(&"test:ftnt_lava"), &"generation")
	var z := Mc.entities.spawn(&"test:dummy_mob", Vector3(8.5, 0.1, 4.5))
	assert_ne(z, null, "dummy mob spawn 非空")
	if z == null:
		return
	await _ticks(25)
	assert_almost_eq(z.health, 20.0, 0.01, "环境规则全 0 → 不受环境伤")
