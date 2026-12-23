extends GutTest

const SF := preload("res://tests/unit/fixtures/spawn_fixture.gd")
const SpawnEngine := preload("res://mc_engine/internal/spawn_engine.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

func before_each() -> void:
	SF.setup()

func after_each() -> void:
	SF.teardown(self)

func test_cap() -> void:
	await SF.start_world(self)
	SF.night()
	var guard := 0
	while Mc.entities.count_in(&"hostile") < 70 and guard < 400:
		guard += 1
		var e := SF.spawn_zombie_at(self, Vector2(randf_range(-30, 30), randf_range(-30, 30)))
		if e != null:
			e.teleport(e.global_position + Vector3(0, 0.1, 0))
	var n0 := Mc.entities.count_in(&"hostile")
	assert_eq(n0, 70, "预放 70 只（夹具点全可站）")
	for i in range(1000):
		Mc.game._spawn_tick(i)
	assert_eq(Mc.entities.count_in(&"hostile"), n0, "预放 %d 只 → 1000 tick 不再增（cap ≤ 预放数）" % n0)
	SF.hostiles()[0].despawn(false)
	var after := Mc.entities.count_in(&"hostile")
	for i in range(50):
		Mc.game._spawn_tick(i)
		if Mc.entities.count_in(&"hostile") >= n0:
			break
	assert_true(Mc.entities.count_in(&"hostile") >= n0,
		"杀 1 只 → 50 tick 内回 %d（实测 %d，起点 %d）" % [n0, Mc.entities.count_in(&"hostile"), after])

func test_group_shape() -> void:
	await SF.start_world(self)
	SF.night()
	var zdef: McEntityDef = Mc.entities._defs[&"minecraft:zombie"]
	var c := _Topo.chunk_of(_Topo.floor_pos(Mc.game.player.global_position + Vector3(40, 0, 0)))
	var col = Mc.world._column_at(c)
	assert_not_null(col, "群夹具列已加载")
	var pos := SpawnEngine._pick_y(Mc.world, col, c, 4, 4, 2)
	assert_ne(pos, Vector3.ZERO, "夹具列有可站格")
	if pos == Vector3.ZERO:
		return
	var rng := RandomNumberGenerator.new()
	rng.seed = hash([Mc.world.seed, &"spawn", 1])
	SpawnEngine._spawn_group(Mc.world, Mc.game.player, zdef, pos, col, c, 289, rng,
		func(_d, _p, _ctx) -> bool: return true)
	var group := SF.hostiles()
	assert_true(group.size() >= 4, "单次成功 ≥ 4 只")
	assert_true(group.size() <= 4, "单次成功 ≤ 4 只（僵尸 4–4）")
	for i in range(group.size()):
		for j in range(i + 1, group.size()):
			var d: float = (group[i] as Node3D).global_position \
				.distance_to((group[j] as Node3D).global_position)
			assert_true(d <= 5.0, "同群两两只距 ≤ 5（实测 %.2f）" % d)

func test_despawn() -> void:
	await SF.start_world(self)
	SF.day()
	SF.push_rules({"spawn_max_dist": 0})
	var far := SF.spawn_zombie_at(self, Vector2(40, 0))
	assert_ne(far, null)
	if far == null:
		return
	far.teleport(Mc.game.player.global_position + Vector3(130, 0, 0))
	far._tick_mob()
	assert_true(far._dead, "距 130 > 128 → 下一 tick despawn")
	var crowd: Array[McEntity] = []
	for i in range(100):
		var e := SF.spawn_zombie_at(self, Vector2(randf_range(40, 60), randf_range(-60, 60)))
		if e != null:
			crowd.append(e)
	assert_true(crowd.size() >= 90, "闲置夹具 100 只已放（实测 %d）" % crowd.size())
	for t in range(1400):
		for e in crowd:
			if not e._dead:
				e._tick_mob()
	var alive := 0
	for e in crowd:
		if not e._dead:
			alive += 1
	var dead := crowd.size() - alive
	assert_between(dead, int(crowd.size() * 0.53), int(crowd.size() * 0.73),
		"闲置 1400 tick（含 600 闲置 + 800 抽签）despawn ≈ 63%%（实测 %d/%d，±2σ）"
		% [dead, crowd.size()])
	var near := SF.spawn_zombie_at(self, Vector2(40, 0))
	assert_ne(near, null)
	if near == null:
		return
	for t in range(100):
		near._tick_mob()
	assert_gt(int(near.data.get("_idle", 0)), 0, "闲置计数已累计")
	Mc.game.player.teleport(near.global_position + Vector3(2, 0, 0))
	near._tick_mob()
	assert_eq(int(near.data.get("_idle", 0)), 0, "玩家靠近 → idle 归 0")

func test_ctx_keys() -> void:
	await SF.start_world(self)
	var p := Mc.game.player.global_position
	var c := _Topo.chunk_of(_Topo.floor_pos(p))
	var col = Mc.world._column_at(c)
	var ic := _Topo.in_chunk(_Topo.floor_pos(p))
	var ctx := SpawnEngine._build_ctx(Mc.world, p, col, c, ic.x, ic.z, 289)
	assert_eq(typeof(ctx["category_count"]), TYPE_INT, "category_count int")
	assert_eq(typeof(ctx["block_light"]), TYPE_INT, "block_light int")
	assert_eq(typeof(ctx["sky_light"]), TYPE_INT, "sky_light int")
	assert_eq(typeof(ctx["is_surface"]), TYPE_BOOL, "is_surface bool")
	assert_eq(typeof(ctx["biome"]), TYPE_STRING_NAME, "biome StringName")
	assert_eq(typeof(ctx["chunk_count"]), TYPE_INT, "chunk_count int（W7-05 新键）")
	assert_eq(typeof(ctx["ground"]), TYPE_STRING_NAME, "ground StringName（W9-04 新键）")
	assert_eq(ctx["ground"], &"minecraft:grass_block", "玩家脚下 = 草方块")

func test_burn() -> void:
	await SF.start_world(self)
	SF.day()
	var open := Vector2(8, 0)
	for k in range(24):
		var g := SF.surface(self, Vector2(8 + k, 0))
		if g == Vector3.ZERO:
			continue
		if Mc.world.get_sky_light(Vector3i(g) + Vector3i(0, 2, 0)) == 15:
			open = Vector2(8 + k, 0)
			break
	var z := SF.spawn_zombie_at(self, open)
	var c := Mc.entities.spawn(&"test:creeper", SF.surface(self, open + Vector2(2, 0)))
	assert_ne(z, null)
	assert_ne(c, null)
	if z == null or c == null:
		return
	await SF.FX.push_ticks(self, 20)
	assert_true(bool(z.data.get("burning", false)), "白天僵尸 burning = true")
	assert_almost_eq(z.health, 19.0, 0.01, "20 tick 后 health 20 → 19")
	await SF.FX.push_ticks(self, 20)
	assert_almost_eq(z.health, 18.0, 0.01, "再 20 tick → 18（每 20 tick −1）")
	assert_false(bool(c.data.get("burning", false)), "burns_in_daylight 假白天不烧")
	var sc := _Topo.chunk_of(_Topo.floor_pos(z.global_position))
	var sh: int = Mc.world._column_at(sc).heightmap[8 + 16 * 8]
	z.teleport(Vector3(sc.x * 16 + 8.5, sh, sc.y * 16 + 8.5))
	z.set("_v", Vector3.ZERO)
	z.velocity = Vector3.ZERO
	await SF.settle(self)
	var head := Vector3i(_Topo.floor_pos(z.global_position)) + Vector3i(0, 2, 0)
	for ly in range(1, 5):
		for dx in range(-5, 6):
			for dz in range(-5, 6):
				Mc.world.edit(head + Vector3i(dx, ly, dz),
					Mc.blocks.state(&"minecraft:oak_leaves"), &"pack")
	await SF.settle(self)
	z.teleport(Vector3(head.x + 0.5, head.y - 1.0, head.z + 0.5))
	z.set("_v", Vector3.ZERO)
	z.velocity = Vector3.ZERO
	await SF.settle(self)
	print("SPAWNING|canopy sky_head=%d" % Mc.world.get_sky_light(head))
	assert_lt(Mc.world.get_sky_light(head), 12, "树冠下天光 < 12")
	var zanchor: Vector3 = z.global_position
	await _held_ticks(40, z, zanchor)
	assert_false(bool(z.data.get("burning", false)), "天光 < 12 不烧")
	assert_almost_eq(z.health, 18.0, 0.01, "阴影内不再扣血")
	var feet := Vector3i(_Topo.floor_pos(z.global_position))
	var water := Mc.blocks.state(&"minecraft:water")
	Mc.world.edit(feet, water, &"pack")
	Mc.world.edit(feet + Vector3i(0, 1, 0), water, &"pack")
	await _held_settle(z, zanchor)
	await _held_ticks(40, z, zanchor)
	assert_false(bool(z.data.get("burning", false)), "脚格 / 身格水不烧")
	var head2 := Vector3i(_Topo.floor_pos(z.global_position)) + Vector3i(0, 2, 0)
	for ly in range(1, 5):
		for dx in range(-5, 6):
			for dz in range(-5, 6):
				Mc.world.edit(head2 + Vector3i(dx, ly, dz), McBlockState.new(), &"pack")
	await _held_settle(z, zanchor)
	var zfeet := Vector3i(_Topo.floor_pos(z.global_position))
	for dy in range(2):
		for dx in range(-2, 3):
			for dz in range(-2, 3):
				var wp := zfeet + Vector3i(dx, dy, dz)
				var wst := Mc.world.get_block(wp)
				if wst != null and wst.def() != null and wst.def().is_fluid:
					Mc.world.edit(wp, McBlockState.new(), &"pack")
	await _held_settle(z, zanchor)
	await _held_ticks(2, z, zanchor)
	assert_true(bool(z.data.get("burning", false)), "拆棚后白天恢复燃烧（天光 15）")
	Mc.clock.set_time_of_day(12542)
	await _held_settle(z, zanchor)
	await _held_ticks(2, z, zanchor)
	var sky12542 := Mc.world.get_sky_light(head2 + Vector3i(0, 1, 0))
	print("SPAWNING|sky12542=%d burning=%s" % [sky12542, str(z.data.get("burning", false))])
	Mc.clock.set_time_of_day(12600)
	await _held_settle(z, zanchor)
	await _held_ticks(2, z, zanchor)
	assert_false(bool(z.data.get("burning", false)), "傍晚 12600（有效天光 ≤ 11）停燃")

func _hold(z: McEntity, anchor: Vector3) -> void:
	z.teleport(anchor)
	z.set("_v", Vector3.ZERO)
	z.velocity = Vector3.ZERO

func _held_ticks(n: int, z: McEntity, anchor: Vector3) -> void:
	for i in range(n):
		await SF.FX.push_ticks(self, 1)
		_hold(z, anchor)

func _held_settle(z: McEntity, anchor: Vector3) -> void:
	for i in range(6):
		await get_tree().physics_frame
		_hold(z, anchor)
	await get_tree().process_frame
	_hold(z, anchor)

func _ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	while Mc.clock.tick_count < target:
		await get_tree().physics_frame

func _far_rule() -> float:
	return float(_Rule.value(&"despawn_far_dist"))

func _tick_range_rule() -> float:
	return float(_Rule.value(&"entity_tick_range"))

func test_frozen_far_hostile_despawns_on_clock_tick() -> void:
	await SF.start_world(self)
	SF.push_rules({"spawn_max_dist": 0})
	SF.clear_hostiles()
	var far := _far_rule()
	assert_eq(_Rule.value(&"spawn_max_dist"), 0, "前置：自然刷怪已关")
	assert_gt(far, 0.0, "前置：远距消失开着")
	assert_gt(far, _tick_range_rule(), "前置：远距消失线在模拟范围之外（%.0f > %.0f）" % [far, _tick_range_rule()])
	var dist := far + 12.0
	var z := SF.spawn_zombie_at(self, Vector2(6, 0))
	assert_ne(z, null, "近处放一只僵尸")
	if z == null:
		return
	assert_true(z.def.despawns, "前置：僵尸是会消失的自然生物")
	assert_eq(Mc.entities.count_in(&"hostile"), 1, "放好后敌对类别计数 1")
	z.teleport(Mc.game.player.global_position + Vector3(dist, 0, 0))
	assert_true(z._out_of_sim_range(), "前置：距 %.0f 格，已超出模拟范围，下一刻起冻结" % dist)
	var guard := 0
	while guard < 20 and is_instance_valid(z) and not z._dead:
		guard += 1
		await _ticks(1)
	assert_true(not is_instance_valid(z) or z._dead,
		"超出 %.0f 格的僵尸在真实时钟里 %d 刻内被移除（冻结不得跳过远距消失）" % [dist, guard])
	assert_lte(guard, 2, "移除发生在冻结后的头两刻内（实测 %d 刻），不靠闲置计时" % guard)
	assert_eq(Mc.entities.count_in(&"hostile"), 0, "敌对类别计数回落到 0")
	assert_eq(SF.hostiles().size(), 0, "实体表里不再有它")

func test_far_frozen_hostiles_do_not_hold_spawn_cap() -> void:
	await SF.start_world(self)
	SF.night()
	SF.clear_hostiles()
	var p := Mc.game.player
	var far := _far_rule()
	var limit: int = int((_Rule.value(&"mob_cap") as Dictionary).get("hostile", 0))
	assert_gt(limit, 0, "前置：敌对类别有上限")
	var guard := 0
	while Mc.entities.count_in(&"hostile") < limit and guard < 400:
		guard += 1
		var e := SF.spawn_zombie_at(self, Vector2(randf_range(-30, 30), randf_range(-30, 30)))
		if e != null:
			e.teleport(p.global_position + Vector3(far + 12.0 + (guard % 7) * 1.5, 0, (guard % 5 - 2) * 2.0))
	assert_eq(Mc.entities.count_in(&"hostile"), limit,
		"上限 %d 被放到 %.0f 格外的僵尸占满" % [limit, far + 12.0])
	var origin := p.global_position
	var near_spawns := {"n": 0}
	var on_spawned := func(e: McEntity) -> void:
		if e != null and e.def != null and e.def.category == &"hostile" \
				and (e as Node3D).global_position.distance_to(origin) <= far:
			near_spawns["n"] = int(near_spawns["n"]) + 1
	var sub: int = Mc.events.on(&"entity_spawned", on_spawned)
	for i in range(10):
		await _ticks(1)
	var far_left := 0
	for e in SF.hostiles():
		if e.global_position.distance_to(p.global_position) > far:
			far_left += 1
	assert_eq(far_left, 0, "10 刻后 %.0f 格外不再有敌对怪" % far)
	guard = 0
	while int(near_spawns["n"]) == 0 and guard < 400:
		guard += 1
		await _ticks(1)
	Mc.events.off(sub)
	assert_gt(int(near_spawns["n"]), 0,
		"上限不再被远处的冻结怪占着：%d 刻内近处（%.0f 格内）重新刷出敌对怪" % [guard, far])

func test_frozen_in_despawn_band_never_idle_despawns() -> void:
	await SF.start_world(self)
	SF.night()
	SF.push_rules({"spawn_max_dist": 0, "despawn_idle_ticks": 20, "despawn_chance": 1.0})
	SF.clear_hostiles()
	var band := (_tick_range_rule() + _far_rule()) * 0.5
	assert_eq(int(_Rule.value(&"despawn_idle_ticks")), 20, "前置：闲置规则已调到 20 刻")
	var frozen := SF.spawn_zombie_at(self, Vector2(6, 0))
	var active := SF.spawn_zombie_at(self, Vector2(randf_range(40.0, 48.0), randf_range(-48.0, 48.0)))
	assert_ne(frozen, null, "带内夹具僵尸已放")
	assert_ne(active, null, "近处对照僵尸已放")
	if frozen == null or active == null:
		return
	frozen.teleport(Mc.game.player.global_position + Vector3(band, 0, 0))
	assert_true(frozen._out_of_sim_range(), "前置：距 %.0f 格，超出模拟范围" % band)
	assert_gt(_far_rule(), band, "前置：仍在远距消失线内")
	assert_false(active._out_of_sim_range(), "前置：对照僵尸在模拟范围内")
	for i in range(80):
		await _ticks(1)
	assert_true(not is_instance_valid(active) or active._dead,
		"对照：范围内 32 格外的僵尸按闲置规则消失（闲置 20 刻、必中）")
	assert_true(is_instance_valid(frozen) and not frozen._dead,
		"冻结的僵尸：闲置规则调到 20 刻、必中，80 刻后仍在")
	if is_instance_valid(frozen):
		assert_true(frozen._frozen, "它仍是冻结状态")
		assert_eq(int(frozen.data.get("_idle", 0)), 0, "冻结期间不累计闲置计数")
	assert_eq(Mc.entities.count_in(&"hostile"), 1, "敌对类别计数只剩它")

func test_frozen_persistent_mob_stays_past_despawn_far() -> void:
	await SF.start_world(self)
	SF.push_rules({"spawn_max_dist": 0})
	SF.clear_hostiles()
	var far := _far_rule()
	var e := Mc.entities.spawn(&"test:creeper", SF.surface(self, Vector2(6, 0)))
	assert_ne(e, null, "放一只不消失的敌对怪（test:creeper）")
	if e == null:
		return
	assert_false(e.def.despawns, "前置：它不是会消失的自然生物")
	e.teleport(Mc.game.player.global_position + Vector3(far + 12.0, 0, 0))
	for i in range(20):
		await _ticks(1)
	assert_true(is_instance_valid(e) and not e._dead,
		"超出 %.0f 格、冻结 20 刻：不消失的生物仍在" % far)
	if is_instance_valid(e):
		assert_true(e._frozen, "它仍是冻结状态")
	assert_eq(Mc.entities.count_in(&"hostile"), 1, "类别计数不变")

func test_frozen_far_hostile_stays_when_far_despawn_off() -> void:
	await SF.start_world(self)
	SF.push_rules({"spawn_max_dist": 0, "despawn_far_dist": 0})
	SF.clear_hostiles()
	var z := SF.spawn_zombie_at(self, Vector2(6, 0))
	assert_ne(z, null, "放一只僵尸")
	if z == null:
		return
	assert_eq(_far_rule(), 0.0, "前置：远距消失关着（rule 0）")
	z.teleport(Mc.game.player.global_position + Vector3(_tick_range_rule() + 60.0, 0, 0))
	assert_true(z._out_of_sim_range(), "前置：已超出模拟范围")
	for i in range(20):
		await _ticks(1)
	assert_true(is_instance_valid(z) and not z._dead, "远距消失关着：冻结 20 刻仍在")
	if is_instance_valid(z):
		assert_true(z._frozen, "它仍是冻结状态")
	assert_eq(Mc.entities.count_in(&"hostile"), 1, "类别计数不变")
