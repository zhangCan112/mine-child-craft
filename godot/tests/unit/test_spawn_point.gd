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
