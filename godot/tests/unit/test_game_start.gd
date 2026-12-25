extends GutTest

const _Fixture := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Settings := preload("res://mc_engine/internal/settings.gd")

const RADIUS: int = 4

const _FROZEN_BUDGET: int = 50

var _budget_prev: int = -1
var _setting_prev = null
var _setting_had: bool = false

func after_each() -> void:
	_WorldReset.reset_all(self, true)
	Mc.world._rollback(&"gen_fixture")
	_Fixture.rollback()
	_unfreeze_loading_budget()

func _start_world() -> void:
	_Fixture.register()
	Mc.world._end()
	Mc.world._rollback(&"gen_fixture")
	Mc.world._begin_pack(&"gen_fixture")
	for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(sc.new())
	Mc.world._end_pack()

func _freeze_loading_budget() -> void:
	if Mc.game._scheduler != null:
		_budget_prev = Mc.game._scheduler.loading_budget_usec
		Mc.game._scheduler.loading_budget_usec = _FROZEN_BUDGET
	_setting_had = ProjectSettings.has_setting("mc/world/loading_budget_usec")
	_setting_prev = ProjectSettings.get_setting("mc/world/loading_budget_usec", null)
	ProjectSettings.set_setting("mc/world/loading_budget_usec", _FROZEN_BUDGET)

func _unfreeze_loading_budget() -> void:
	if _budget_prev >= 0 and Mc.game._scheduler != null:
		Mc.game._scheduler.loading_budget_usec = _budget_prev
	_budget_prev = -1
	if _setting_had:
		ProjectSettings.set_setting("mc/world/loading_budget_usec", _setting_prev)
	elif ProjectSettings.has_setting("mc/world/loading_budget_usec"):
		ProjectSettings.clear("mc/world/loading_budget_usec")
	_setting_had = false

func _spawn_chunk() -> Vector2i:
	return _Topology.chunk_of(_Topology.floor_pos(Mc.world.spawn_point))

func _all_ready(sc: Vector2i, r: int) -> bool:
	for dx in range(-r, r + 1):
		for dz in range(-r, r + 1):
			var col = Mc.world._column_at(Vector2i(sc.x + dx, sc.y + dz))
			if col == null or col.state < _Column._READY:
				return false
	return true

func _not_ready_in_ring(sc: Vector2i, r_min: int, r_max: int) -> int:
	var n := 0
	for dx in range(-r_max, r_max + 1):
		for dz in range(-r_max, r_max + 1):
			var r: int = maxi(absi(dx), absi(dz))
			if r < r_min:
				continue
			var col = Mc.world._column_at(Vector2i(sc.x + dx, sc.y + dz))
			if col == null or col.state < _Column._READY:
				n += 1
	return n

func test_default_waits_inner_ring_only() -> void:
	_start_world()
	_freeze_loading_budget()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	assert_true(ok, "start_world done(true)")
	var sc := _spawn_chunk()
	assert_true(_all_ready(sc, 2), "返回时切比雪夫 ≤ 2 全 READY")
	assert_gte(_not_ready_in_ring(sc, 3, RADIUS), 1, "返回时 r = 3..4 至少 1 列尚未 READY（没等全量）")
	assert_gt(Mc.game._scheduler.pending(), 0, "全量 R 仍在后台推（调度队列非空）")
	assert_gt(Mc.world._columns.size(), 25, "已生成列多于内圈 25（数据环 R+1 已推）")
	assert_eq(Mc.game._ready_radius, 2, "_ready_radius 缺省 = mini(2, 4)")

func test_ready_radius_1() -> void:
	_start_world()
	_freeze_loading_budget()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS, "ready_radius": 1})
	assert_true(ok, "start_world done(true)")
	var sc := _spawn_chunk()
	assert_true(_all_ready(sc, 1), "返回时切比雪夫 ≤ 1 全 READY")
	assert_gte(_not_ready_in_ring(sc, 2, RADIUS), 1, "返回时 r = 2..4 至少 1 列尚未 READY")
	assert_eq(Mc.game._ready_radius, 1, "_ready_radius = 1")

func test_ready_radius_clamped_to_view_radius() -> void:
	_start_world()
	_freeze_loading_budget()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 1, "ready_radius": 5})
	assert_true(ok, "start_world done(true)")
	var sc := _spawn_chunk()
	assert_true(_all_ready(sc, 1), "返回时切比雪夫 ≤ 1 全 READY")
	assert_eq(Mc.game._ready_radius, 1, "ready_radius 5 钳到 view_radius 1")

func test_default_ready_radius_value() -> void:
	_start_world()
	_freeze_loading_budget()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 1})
	assert_true(ok, "start_world done(true)")
	assert_eq(Mc.game._ready_radius, 1, "缺省 = mini(2, 1) = 1")
	assert_eq(Mc.game._radius, 1, "跟随流式半径仍是 view_radius")

func test_loaded_path_waits_inner_ring() -> void:
	_start_world()
	_freeze_loading_budget()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 1, "save_slot": 1})
	assert_true(ok, "新建世界 done(true)")
	assert_true(await Mc.save.save(1), "save 前置")
	assert_true(await Mc.game.end_world(false), "end_world(false)")
	_start_world()
	ok = await Mc.game.start_world({"save_slot": 1, "view_radius": 3})
	assert_true(ok, "读档 start_world done(true)")
	assert_true(Mc.game._loaded_from_slot, "走的是读档分支")
	var sc := _spawn_chunk()
	assert_true(_all_ready(sc, 1), "读档返回时切比雪夫 ≤ 1 全 READY")
	assert_gte(_not_ready_in_ring(sc, 2, 3), 1, "读档返回时 r = 2..3 至少 1 列尚未 READY")

func _not_generated_in_ring(sc: Vector2i, r_min: int, r_max: int) -> int:
	var n := 0
	for dx in range(-r_max, r_max + 1):
		for dz in range(-r_max, r_max + 1):
			var r: int = maxi(absi(dx), absi(dz))
			if r < r_min:
				continue
			var col = Mc.world._column_at(Vector2i(sc.x + dx, sc.y + dz))
			if col == null or col.state < _Column._GENERATED:
				n += 1
	return n

func test_gen_is_near_to_far() -> void:
	_start_world()
	_freeze_loading_budget()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 6})
	assert_true(ok, "start_world done(true)")
	var sc := _spawn_chunk()
	assert_true(_all_ready(sc, 2), "返回时切比雪夫 ≤ 2 全 READY")
	assert_gte(_not_generated_in_ring(sc, 4, 6), 1, "返回时 r = 4..6 至少 1 列尚未 GENERATED")
	assert_gt(Mc.game._scheduler.pending(), 0, "外圈仍在后台推（调度队列非空）")

func test_default_radius_is_8() -> void:
	_Settings.set_key("view_distance", 0)
	_setting_had = ProjectSettings.has_setting("mc/world/view_radius_chunks")
	_setting_prev = ProjectSettings.get_setting("mc/world/view_radius_chunks", null)
	if _setting_had:
		ProjectSettings.clear("mc/world/view_radius_chunks")
	var r: int = Mc.game._default_radius()
	if _setting_had:
		ProjectSettings.set_setting("mc/world/view_radius_chunks", _setting_prev)
	_setting_had = false
	if OS.has_feature("web"):
		assert_eq(r, 6, "web 缺省视距 6 不变")
	else:
		assert_eq(r, 8, "桌面缺省视距 8（任务 1，原 10）")

func _start_probe(out: Array) -> void:
	out.append(await Mc.game.start_world({"seed": 1, "view_radius": RADIUS}))

func _interrupted_start(frames: int) -> Array:
	_start_world()
	_freeze_loading_budget()
	var started: Array = []
	var sid := Mc.events.on(&"world_started", func(_seed: int, _slot: int) -> void: started.append(1))
	var first: Array = []
	_start_probe(first)
	for i in range(frames):
		await get_tree().process_frame
	assert_true(await Mc.game.end_world(false), "end_world(false)")
	_start_world()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	assert_true(ok, "第二次 start_world done(true)")
	for i in range(600):
		if not first.is_empty():
			break
		await get_tree().process_frame
	assert_true(Mc.game.player != null and is_instance_valid(Mc.game.player), "玩家在位")
	Mc.events.off(sid)
	return [first, started.size()]

func test_start_interrupted_late_by_end_world_fails() -> void:
	var r: Array = await _interrupted_start(12)
	assert_eq(r[0], [false], "开局中途被 end_world 打断：那次 start_world 以失败收场（实测 %s）" % str(r[0]))
	assert_eq(r[1], 1, "world_started 只发一次")

func test_start_interrupted_early_by_end_world_fails() -> void:
	var r: Array = await _interrupted_start(2)
	assert_eq(r[0], [false], "开局刚起步就被 end_world 打断：那次 start_world 以失败收场、不挂起（实测 %s）" % str(r[0]))
	assert_eq(r[1], 1, "world_started 只发一次")

func test_second_start_without_end_fails_the_first() -> void:
	_start_world()
	_freeze_loading_budget()
	var started: Array = []
	var sid := Mc.events.on(&"world_started", func(_seed: int, _slot: int) -> void: started.append(1))
	var first: Array = []
	_start_probe(first)
	for i in range(2):
		await get_tree().process_frame
	var second: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	Mc.events.off(sid)
	assert_true(second, "第二次 start_world done(true)")
	for i in range(600):
		if not first.is_empty():
			break
		await get_tree().process_frame
	assert_eq(first, [false],
		"连调两次 start_world、中间不 end_world：第一次以失败收场、不挂起（实测 %s）" % str(first))
	assert_eq(started.size(), 1, "world_started 只发一次")
