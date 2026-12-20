extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const MountBreed := preload("res://mc_engine/internal/mount_breed.gd")
const RuleDefaults := preload("res://mc_engine/internal/rule_defaults.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

const VANILLA := "res://packs/vanilla"
const BOAT_ID := &"test:skiff"

func before_each() -> void:
	var ok := Mc.packs.load(VANILLA)
	assert_true(ok or Mc.packs.has(&"vanilla"), "vanilla 载入")
	_put_boat_def()
	_put_column()

func after_each() -> void:
	_WorldReset.reset_all(self)

func _put_boat_def() -> void:
	if Mc.entities._defs.has(BOAT_ID):
		return
	var boat := McEntityDef.new()
	boat.id = BOAT_ID
	boat.kind = &"mob"
	boat.category = &"misc"
	boat.max_health = 4.0
	boat.hitbox = Vector2(0.5, 0.5)
	boat.despawns = false
	Mc.entities.register(boat)

func _put_column() -> void:
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

func _player(pos: Vector3) -> McPlayer:
	var p := McPlayer.new()
	add_child_autofree(p)
	p.teleport(pos)
	Mc.game.player = p
	return p

func _stub(id: StringName) -> McEntity:
	var e := McEntity.new()
	var d := McEntityDef.new()
	d.id = id
	e.def = d
	add_child_autofree(e)
	return e

func _rng(seed_n: int) -> RandomNumberGenerator:
	var r := RandomNumberGenerator.new()
	r.seed = seed_n
	return r

func _seed_by_roll(below: bool, threshold: float) -> int:
	for s in range(256):
		var probe := _rng(s)
		if (probe.randf() < threshold) == below:
			return s
	return -1

func test_mount_horse_drive_and_dismount() -> void:
	var p := _player(Vector3(2.5, 0.1, 8.5))
	var horse := Mc.entities.spawn(&"minecraft:horse", Vector3(2.5, 0.1, 8.5))
	assert_ne(horse, null, "马生成")
	if horse == null:
		return
	assert_true(p.mount(horse), "mount 成功")
	assert_eq(p.vehicle, horse, "p.vehicle == horse")
	assert_between(float(horse.data.get("ride_speed", 0.0)), 0.225, 0.3375,
		"马个体随机速度 ∈ [0.225, 0.3375]")
	assert_between(float(horse.data.get("jump_strength", 0.0)), 0.4, 0.7,
		"马个体随机跳跃力 ∈ [0.4, 0.7]")
	horse.data.erase("ride_speed")
	horse.data.erase("jump_strength")
	var ret := MountBreed.drive_vehicle(p, horse, Vector2(1, 0), false, false)
	assert_almost_eq(ret.x, float(RuleDefaults.value(&"vehicle_horse_speed")), 0.0001,
		"马陆地驱动 = vehicle_horse_speed")
	assert_almost_eq(p.global_position.distance_to(
		horse.global_position + Vector3(0, horse.def.hitbox.y, 0)), 0.0, 0.0001,
		"乘客同步到 vehicle.global_position + (0, seat_y, 0)")
	var jret := MountBreed.drive_vehicle(p, horse, Vector2.ZERO, true, false)
	assert_almost_eq(jret.y, float(RuleDefaults.value(&"jump_velocity")), 0.0001,
		"马蓄力跳跃初速 = jump_velocity")
	assert_eq(MountBreed.drive_vehicle(p, horse, Vector2(1, 0), false, true), Vector3.ZERO,
		"马入水无陆地驱动")
	p.dismount()
	assert_eq(p.vehicle, null, "dismount 后 p.vehicle == null")
	assert_almost_eq(p.global_position.distance_to(
		horse.global_position + Vector3(1.0, 0, 0)), 0.0, 0.0001, "下车置于安全侧位")

func test_use_entity_mounts_rail_kinds_without_taming() -> void:
	var p := _player(Vector3(2.5, 0.1, 8.5))
	var use_entity := Mc.hooks.get_hook(&"use_entity")
	assert_true(use_entity.is_valid(), "包登记了 use_entity")
	var cart := Mc.entities.spawn(&"minecraft:minecart", Vector3(2.5, 0.1, 8.5), {})
	assert_not_null(cart, "矿车生成")
	if cart == null:
		return
	assert_false(bool(cart.data.get("tamed", false)), "矿车没有驯服概念")
	assert_true(bool(use_entity.call(p, cart, McStack.new())), "未驯服的矿车也放行入座")
	assert_true(p.vehicle == cart, "坐进去")
	var ret := MountBreed.drive_vehicle(p, cart, Vector2(0, 1), false, false)
	assert_almost_eq(ret.length(), float(RuleDefaults.value(&"minecart_push_speed")), 0.0001,
		"骑乘驱动 = minecart_push_speed")
	assert_true(MountBreed.drive_vehicle(p, cart, Vector2(0, 1), true, true) == ret, "水里、跳跃都不改变推力")
	assert_almost_eq(p.global_position.distance_to(
		cart.global_position + Vector3(0, cart.def.hitbox.y, 0)), 0.0, 0.0001, "乘客同步到车顶")
	p.dismount()
	assert_null(p.vehicle, "dismount 后 p.vehicle == null")
	var stray := _stub(&"test:stray_cart")
	stray.def.kind = &"mob"
	stray.def.physics_kind = &"rail"
	assert_false(bool(use_entity.call(p, stray, McStack.new())), "不在 redstone_minecarts 表里的轨道实体：包侧不放行")
	assert_null(p.vehicle, "没有入座")
	var horse := Mc.entities.spawn(&"minecraft:horse", Vector3(6.5, 0.1, 8.5))
	assert_not_null(horse, "马生成")
	if horse == null:
		return
	horse.data["require_saddle"] = true
	assert_true(bool(use_entity.call(p, horse, McStack.new())), "马仍走原来的骑乘入口")
	assert_eq(p.vehicle, horse, "p.vehicle == horse")
	assert_true(MountBreed.drive_vehicle(p, horse, Vector2(1, 0), false, false) == Vector3.ZERO,
		"要鞍的马没鞍就不走：驯服 / 上鞍门槛不变")

func test_boat_water_drive() -> void:
	var p := _player(Vector3(6.5, 0.1, 12.5))
	var boat := Mc.entities.spawn(BOAT_ID, Vector3(6.5, 0.1, 12.5), {"vehicle_kind": &"boat"})
	assert_ne(boat, null, "船生成")
	if boat == null:
		return
	assert_true(p.mount(boat), "mount 船")
	var ret := MountBreed.drive_vehicle(p, boat, Vector2(0, -1), false, true)
	assert_almost_eq(ret.z, -float(RuleDefaults.value(&"vehicle_boat_speed")), 0.0001,
		"船水上驱动 = vehicle_boat_speed")
	assert_almost_eq(ret.x, 0.0, 0.0001, "横向零分量")
	assert_almost_eq(ret.y, 0.0, 0.0001, "船无跳跃初速")
	assert_eq(MountBreed.drive_vehicle(p, boat, Vector2(1, 0), false, false), Vector3.ZERO,
		"船离水无驱动")
	var plain := Node3D.new()
	add_child_autofree(plain)
	assert_eq(MountBreed.drive_vehicle(p, plain, Vector2(1, 0), false, true), Vector3.ZERO,
		"无类别载具零驱动")
	assert_almost_eq(p.global_position.distance_to(
		plain.global_position + Vector3(0, 1.0, 0)), 0.0, 0.0001, "非实体载具座位回退")

func test_cow_breed_and_cooldown() -> void:
	_player(Vector3(2.5, 0.1, 8.5))
	var a := Mc.entities.spawn(&"minecraft:cow", Vector3(4.5, 0.1, 4.5))
	var b := Mc.entities.spawn(&"minecraft:cow", Vector3(6.5, 0.1, 4.5))
	assert_ne(a, null, "牛 a 生成")
	assert_ne(b, null, "牛 b 生成")
	if a == null or b == null:
		return
	var tn := int(Mc.clock.tick_count)
	assert_true(MountBreed.feed_breed(a, &"minecraft:wheat", tn), "牛 a 喂小麦入恋爱")
	assert_true(MountBreed.feed_breed(b, &"minecraft:wheat", tn), "牛 b 喂小麦入恋爱")
	assert_gt(int(a.data["love_until"]), tn, "love_until > tick")
	var baby := MountBreed.try_mate(a, b, tn)
	assert_ne(baby, null, "try_mate 产出幼仔")
	if baby == null:
		return
	assert_eq(baby.def.id, &"minecraft:cow", "幼仔同种")
	assert_true(bool(baby.data.get("baby", false)), "幼仔 baby == true")
	assert_eq(int(baby.data["baby_until"]),
		tn + int(RuleDefaults.value(&"breed_cooldown_ticks")), "baby_until = tick + 冷却")
	assert_almost_eq(baby.global_position.distance_to(
		(a.global_position + b.global_position) * 0.5), 0.0, 0.0001, "幼仔在两体中点")
	assert_false(a.data.has("love_until"), "亲 a 清恋爱")
	assert_false(b.data.has("love_until"), "亲 b 清恋爱")
	assert_eq(int(a.data["breed_cd_until"]),
		tn + int(RuleDefaults.value(&"breed_cooldown_ticks")), "亲 a 置冷却")
	assert_eq(int(b.data["breed_cd_until"]),
		tn + int(RuleDefaults.value(&"breed_cooldown_ticks")), "亲 b 置冷却")
	assert_false(MountBreed.feed_breed(a, &"minecraft:wheat", tn + 1), "冷却期内不可再喂")
	assert_false(MountBreed.feed_breed(baby, &"minecraft:wheat", tn), "幼仔不可喂繁殖")

func test_breed_gates() -> void:
	_player(Vector3(2.5, 0.1, 8.5))
	var tn := int(Mc.clock.tick_count)
	var far_a := Mc.entities.spawn(&"minecraft:cow", Vector3(4.5, 0.1, 4.5))
	var far_b := Mc.entities.spawn(&"minecraft:cow", Vector3(14.5, 0.1, 4.5))
	var pig := Mc.entities.spawn(&"minecraft:pig", Vector3(4.5, 0.1, 8.5))
	var c := Mc.entities.spawn(&"minecraft:cow", Vector3(6.5, 0.1, 8.5))
	var d := Mc.entities.spawn(&"minecraft:cow", Vector3(8.5, 0.1, 8.5))
	assert_ne(far_a, null, "远距牛 a 生成")
	assert_ne(far_b, null, "远距牛 b 生成")
	assert_ne(pig, null, "猪生成")
	assert_ne(c, null, "单恋牛 c 生成")
	assert_ne(d, null, "单恋牛 d 生成")
	if far_a == null or far_b == null or pig == null or c == null or d == null:
		return
	assert_false(MountBreed.feed_breed(pig, &"minecraft:wheat", tn), "猪不吃小麦回假")
	assert_true(MountBreed.feed_breed(pig, &"minecraft:carrot", tn), "猪吃胡萝卜入恋爱")
	assert_true(MountBreed.feed_breed(far_a, &"minecraft:wheat", tn), "远距牛 a 入恋爱")
	assert_true(MountBreed.feed_breed(far_b, &"minecraft:wheat", tn), "远距牛 b 入恋爱")
	assert_eq(MountBreed.try_mate(far_a, far_b, tn), null, "距离 > 4 拒绝")
	assert_eq(MountBreed.try_mate(far_a, pig, tn), null, "异种拒绝")
	assert_true(MountBreed.feed_breed(c, &"minecraft:wheat", tn), "仅牛 c 入恋爱")
	assert_eq(MountBreed.try_mate(c, d, tn), null, "单方恋爱拒绝")
	var far := float(far_a.global_position.distance_to(far_b.global_position))
	assert_gt(far, 4.0, "前置：远距对 > 4 格")

func test_wolf_tame_and_sit() -> void:
	var p := _player(Vector3(2.5, 0.1, 8.5))
	var wolf := Mc.entities.spawn(&"minecraft:wolf", Vector3(4.5, 0.1, 8.5))
	var wolf2 := Mc.entities.spawn(&"minecraft:wolf", Vector3(8.5, 0.1, 8.5))
	var wolf3 := Mc.entities.spawn(&"minecraft:wolf", Vector3(12.5, 0.1, 8.5))
	assert_ne(wolf, null, "狼 1 生成")
	assert_ne(wolf2, null, "狼 2 生成")
	assert_ne(wolf3, null, "狼 3 生成")
	if wolf == null or wolf2 == null or wolf3 == null:
		return
	var table: Dictionary = RuleDefaults.value(&"tame_foods")
	var chance := float((table["minecraft:wolf"] as Dictionary)["chance"])
	var win := _seed_by_roll(true, chance)
	var fail := _seed_by_roll(false, chance)
	assert_gt(win, -1, "存在必中种子")
	assert_gt(fail, -1, "存在必败种子")
	assert_false(MountBreed.try_tame(wolf, p, &"minecraft:wheat", _rng(win)),
		"非驯服食物拒绝")
	assert_true(MountBreed.try_tame(wolf, p, &"minecraft:bone", _rng(win)), "骨头驯服成功")
	assert_true(bool(wolf.data.get("tamed", false)), "tamed == true")
	assert_true(bool(wolf.data.get("persistent", false)), "persistent == true")
	assert_eq(int(wolf.data.get("owner", 0)), p.get_instance_id(), "owner 归属玩家")
	assert_false(bool(wolf.data.get("sitting", true)), "驯服时初始不坐下")
	assert_false(MountBreed.try_tame(wolf, p, &"minecraft:bone", _rng(win)),
		"已驯服拒绝重复驯服")
	assert_true(MountBreed.toggle_sit(wolf, p), "主人切换坐下回真")
	assert_true(bool(wolf.data.get("sitting", false)), "sitting == true")
	assert_true(MountBreed.toggle_sit(wolf, p), "主人再次切换回真")
	assert_false(bool(wolf.data.get("sitting", true)), "sitting == false")
	var p2 := _player(Vector3(2.5, 0.1, 12.5))
	assert_false(MountBreed.toggle_sit(wolf, p2), "非主人调用拒绝回假")
	assert_false(bool(wolf.data.get("sitting", true)), "非主人不改动 sitting")
	assert_false(MountBreed.toggle_sit(wolf2, p), "未驯服拒绝坐下切换")
	assert_false(MountBreed.try_tame(wolf3, p, &"minecraft:bone", _rng(fail)),
		"掷骰失败不驯服")
	assert_false(wolf3.data.has("tamed"), "失败未写 tamed")
	assert_false(wolf3.data.has("persistent"), "失败未写 persistent")

func test_zero_pack_silent() -> void:
	Mc.packs.unload(&"vanilla")
	assert_true((RuleDefaults.value(&"breed_foods") as Dictionary).is_empty(),
		"零包 breed_foods 空表")
	assert_true((RuleDefaults.value(&"tame_foods") as Dictionary).is_empty(),
		"零包 tame_foods 空表")
	assert_eq(float(RuleDefaults.value(&"vehicle_boat_speed")), 0.0,
		"零包 vehicle_boat_speed == 0")
	assert_eq(float(RuleDefaults.value(&"vehicle_horse_speed")), 0.0,
		"零包 vehicle_horse_speed == 0")
	var p := _player(Vector3(2.5, 0.1, 8.5))
	var cow := _stub(&"minecraft:cow")
	var wolf := _stub(&"minecraft:wolf")
	var skiff := _stub(BOAT_ID)
	var horse_stub := _stub(&"minecraft:horse")
	skiff.data["vehicle_kind"] = &"boat"
	assert_false(MountBreed.feed_breed(cow, &"minecraft:wheat", 0), "零包喂食安全回假")
	assert_eq(MountBreed.try_mate(cow, wolf, 0), null, "零包配对安全回空")
	assert_false(MountBreed.try_tame(wolf, p, &"minecraft:bone", _rng(0)),
		"零包驯服安全回假")
	assert_false(MountBreed.toggle_sit(wolf, p), "零包坐下切换安全回假")
	assert_eq(MountBreed.drive_vehicle(p, skiff, Vector2(1, 0), true, true), Vector3.ZERO,
		"零包船速 0 零驱动")
	assert_eq(MountBreed.drive_vehicle(p, horse_stub, Vector2(1, 0), true, false),
		Vector3.ZERO, "零包马速 0 零驱动")
