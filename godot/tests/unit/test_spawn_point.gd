extends GutTest

const SEED := 1

const FLOOR_MAX_TICKS := 12

func before_all() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "load vanilla")

func after_each() -> void:
	if Mc.game != null:
		await Mc.game.end_world(false)
	Mc.world._end()

func after_all() -> void:
	if Mc.packs.has(&"vanilla"):
		Mc.packs.unload(&"vanilla")

func _wait_floor(p) -> Array:
	var t0: int = Mc.clock.tick_count
	while not p.is_on_floor():
		if Mc.clock.tick_count - t0 >= FLOOR_MAX_TICKS:
			return [false, Mc.clock.tick_count - t0]
		await Mc.clock.tick
	return [true, Mc.clock.tick_count - t0]

func test_spawn_on_ground() -> void:
	var ok: bool = await Mc.game.start_world({"seed": SEED, "view_radius": 3, "ready_radius": 3})
	assert_true(ok, "start_world(seed 1)")
	var p = Mc.game.player
	assert_not_null(p, "玩家就位")
	var sp: Vector3 = Mc.world.spawn_point
	assert_true(absf(p.global_position.y - sp.y) <= 0.05,
		"出生 y 与 spawn_point 齐平（Δ = %f）" % absf(p.global_position.y - sp.y))
	var r: Array = await _wait_floor(p)
	assert_true(bool(r[0]), "落地（≤ %d 刻，实测 %d 刻）" % [FLOOR_MAX_TICKS, int(r[1])])
	var drop: float = sp.y - p.global_position.y
	assert_true(drop <= 0.05 and drop >= -0.05,
		"落地时下落量 ≤ 0.05（不再高 1 格：实测 %f）" % drop)
	assert_eq(p.health, 20.0, "health 20 不变")

func test_respawn_same() -> void:
	var ok: bool = await Mc.game.start_world({"seed": SEED, "view_radius": 3, "ready_radius": 3})
	assert_true(ok, "start_world(seed 1) 前置")
	var p = Mc.game.player
	var r0: Array = await _wait_floor(p)
	assert_true(bool(r0[0]), "首次落地前置")
	p.request_respawn()
	var sp: Vector3 = Mc.world.spawn_point
	assert_eq(p.global_position, sp, "重生位置 = spawn_point")
	var r: Array = await _wait_floor(p)
	assert_true(bool(r[0]), "重生落地（≤ %d 刻，实测 %d 刻）" % [FLOOR_MAX_TICKS, int(r[1])])
	var drop: float = sp.y - p.global_position.y
	assert_true(drop <= 0.05 and drop >= -0.05, "重生落地下落量 ≤ 0.05（实测 %f）" % drop)
	assert_eq(p.health, 20.0, "重生满血 20")

func _retry_ready(out: Array, pos: Vector3, attempts: int) -> void:
	for i in range(attempts):
		out.append(await Mc.world.ready_at(pos))

func test_ready_at_retry_during_world_end_fails_fast() -> void:
	var ok: bool = await Mc.game.start_world({"seed": SEED, "view_radius": 3, "ready_radius": 3})
	assert_true(ok, "start_world(seed 1) 前置")
	var far := Vector3(400.5, 80.0, 400.5)
	assert_false(Mc.world.is_loaded(Mc.world.chunk_of(Vector3i(400, 80, 400))), "前置：远端区块未加载")
	var results: Array = []
	_retry_ready(results, far, 3)
	assert_true(await Mc.game.end_world(false), "end_world(false)")
	for i in range(60):
		await get_tree().process_frame
		if results.size() >= 3:
			break
	assert_eq(results, [false, false, false],
		"世界结束后重试的 ready_at 每次都直接失败，不再登记没人解的等待（实测 %s）" % str(results))

func _far_spot(sp: Vector3) -> Vector3:
	return Vector3(floorf(sp.x) + 96.5, sp.y + 40.0, floorf(sp.z) + 0.5)

func _far_chunk(far: Vector3) -> Vector2i:
	return Mc.world.chunk_of(Vector3i(floorf(far.x), floorf(far.y), floorf(far.z)))

func _stream_idle() -> bool:
	return Mc.game._scheduler.pending() == 0 and Mc.game._streamer._mesh_tasks.is_empty()

func _wait_near(e: McEntity, target: Vector3, dist: float) -> bool:
	var calm := 0
	var frames := 0
	for f in range(18000):
		frames = f
		if e.global_position.distance_to(target) <= dist:
			break
		await get_tree().process_frame
		if _stream_idle():
			calm += 1
			if calm >= 6:
				break
		else:
			calm = 0
	var ok := e.global_position.distance_to(target) <= dist
	print("SPAWN_POINT|_wait_near 到位=%s 用了 %d 个渲染帧（收尾时流式加载已空闲 %d 帧）" % [str(ok), frames, calm])
	return ok

func test_entity_teleport_waits_for_unloaded_chunk() -> void:
	var ok: bool = await Mc.game.start_world({"seed": SEED, "view_radius": 3, "ready_radius": 3})
	assert_true(ok, "start_world(seed 1) 前置")
	var sp: Vector3 = Mc.world.spawn_point
	var e: McEntity = Mc.entities.spawn(&"minecraft:cow", sp + Vector3(1.5, 0.5, 0.5))
	assert_not_null(e, "实体生成前置")
	if e == null:
		return
	var near: Vector3 = sp + Vector3(3.5, 0.5, 3.5)
	e.teleport(near)
	assert_almost_eq(e.global_position.x, near.x, 0.001, "目的地已加载：立即到位")
	var far: Vector3 = _far_spot(sp)
	assert_false(Mc.world.is_loaded(_far_chunk(far)), "前置：远处区块未加载")
	e.teleport(far)
	await get_tree().physics_frame
	var stayed := e.global_position.distance_to(far) > 50.0
	assert_true(stayed, "目的地没加载：实体原地等待")
	if not stayed:
		return
	Mc.game.set_view_radius(6)
	assert_true(await _wait_near(e, far, 1.0), "区块就绪后实体到了目标点")
	assert_almost_eq(e.global_position.x, far.x, 0.001, "落位 x")
	assert_almost_eq(e.global_position.z, far.z, 0.001, "落位 z")
	assert_true(Mc.world.is_loaded(_far_chunk(far)), "目标区块已加载")

func test_entity_teleport_wait_cancelled_by_new_teleport() -> void:
	var ok: bool = await Mc.game.start_world({"seed": SEED, "view_radius": 3, "ready_radius": 3})
	assert_true(ok, "start_world(seed 1) 前置")
	var sp: Vector3 = Mc.world.spawn_point
	var e: McEntity = Mc.entities.spawn(&"minecraft:cow", sp + Vector3(1.5, 0.5, 0.5))
	assert_not_null(e, "实体生成前置")
	if e == null:
		return
	var near: Vector3 = sp + Vector3(3.5, 0.5, 3.5)
	var far: Vector3 = _far_spot(sp)
	assert_false(Mc.world.is_loaded(_far_chunk(far)), "前置：远处区块未加载")
	e.teleport(far)
	e.teleport(near)
	assert_almost_eq(e.global_position.x, near.x, 0.001, "新的传送立即到位")
	Mc.game.set_view_radius(6)
	assert_true(await Mc.world.ready_at(far), "远处区块就绪")
	await get_tree().physics_frame
	await get_tree().process_frame
	assert_gt(e.global_position.distance_to(far), 50.0, "旧的等待已作废：区块就绪后实体没有被拉走")

func test_entity_teleport_wait_dies_with_entity() -> void:
	var ok: bool = await Mc.game.start_world({"seed": SEED, "view_radius": 3, "ready_radius": 3})
	assert_true(ok, "start_world(seed 1) 前置")
	var sp: Vector3 = Mc.world.spawn_point
	var e: McEntity = Mc.entities.spawn(&"minecraft:cow", sp + Vector3(1.5, 0.5, 0.5))
	var mate: McEntity = Mc.entities.spawn(&"minecraft:cow", sp + Vector3(-1.5, 0.5, 0.5))
	assert_not_null(e, "实体生成前置")
	assert_not_null(mate, "同去的实体生成前置")
	if e == null or mate == null:
		return
	var far: Vector3 = _far_spot(sp)
	assert_false(Mc.world.is_loaded(_far_chunk(far)), "前置：远处区块未加载")
	e.teleport(far)
	mate.teleport(far + Vector3(2.0, 0.0, 0.0))
	e.despawn(false)
	await get_tree().process_frame
	await get_tree().process_frame
	assert_false(is_instance_valid(e), "布景：实体已移除")
	Mc.game.set_view_radius(6)
	assert_true(await _wait_near(mate, far + Vector3(2.0, 0.0, 0.0), 1.0),
		"同一区块就绪：还在等的那只到了")
