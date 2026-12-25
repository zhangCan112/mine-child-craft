extends GutTest

const _Fixture := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")
const _LightEngine := preload("res://mc_engine/internal/light_engine.gd")

const RADIUS: int = 2
const WAIT_LIMIT: int = 600

func after_each() -> void:
	_WorldReset.reset_all(self)
	Mc.world._rollback(&"gen_fixture")
	Mc.blocks._rollback(&"probe_lamp")
	_Fixture.rollback()
	for err in get_errors():
		err.handled = true

func _start_world() -> void:
	_Fixture.register()
	Mc.world._end()
	Mc.world._rollback(&"gen_fixture")
	Mc.world._begin_pack(&"gen_fixture")
	for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(sc.new())
	Mc.world._end_pack()

func _wait_frames(n: int) -> void:
	for f in range(n):
		await get_tree().physics_frame
	await get_tree().process_frame

func _wait_until(pred: Callable) -> bool:
	for f in range(WAIT_LIMIT):
		if pred.call():
			return true
		await get_tree().physics_frame
	await get_tree().process_frame
	return pred.call()

func _find_leaf(sc: Vector2i):
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			var c := sc + Vector2i(dx, dz)
			var col = Mc.world._column_at(c)
			if col == null:
				continue
			for sy in range(_Column._SECTION_COUNT):
				var sec = col.section_at(sy)
				if sec == null:
					continue
				for i in range(sec.ids.size()):
					var st = sec.pal[sec.ids[i]]
					if st.def_id != &"minecraft:oak_leaves":
						continue
					var x: int = i & 15
					var z: int = (i >> 4) & 15
					var ly: int = i >> 8
					var wy: int = sy * 16 + ly + _Topology._MIN_Y
					if wy + 1 >= 320:
						continue
					var clear_above := true
					for up in range(1, 17):
						if not Mc.world.get_block(Vector3i(c.x * 16 + x, wy + up, c.y * 16 + z)).is_air():
							clear_above = false
							break
					if not clear_above:
						continue
					if not Mc.world.get_block(Vector3i(c.x * 16 + x, wy - 1, c.y * 16 + z)).is_air():
						continue
					return {"c": c, "sy": sy, "pos": Vector3i(c.x * 16 + x, wy, c.y * 16 + z),
						"below": Vector3i(c.x * 16 + x, wy - 1, c.y * 16 + z)}
	return null

func test_dig_leaf() -> void:
	_start_world()
	var found := {}
	for s in range(1, 13):
		var ok: bool = await Mc.game.start_world({"seed": s, "view_radius": RADIUS})
		assert_true(ok, "start_world 前置（seed %d）" % s)
		var sc := Mc.world.chunk_of(_Topology.floor_pos(Mc.world.spawn_point))
		found = _find_leaf(sc)
		if not found.is_empty():
			break
		var done: bool = await Mc.game.end_world(false)
		assert_true(done, "换 seed 重试 end_world")
	assert_false(found.is_empty(), "12 个 seed 内应存在可挖树叶样本")
	var c: Vector2i = found["c"]
	var sy: int = found["sy"]
	var view = Mc.world._streamer._views[c]
	var vc0: int = view.section_vertex_count(sy)
	var below: Vector3i = found["below"]
	assert_true(Mc.world.get_sky_light(below) < 15, "挖前下方天光 < 15（树叶过滤）")
	assert_true(Mc.world.edit(found["pos"], McBlockState.new()), "挖掉树叶成功")
	await _wait_drain()
	assert_eq(Mc.world.get_sky_light(below), 15, "挖后下方天光 15")
	assert_ne(view.section_vertex_count(sy), vc0, "该区段已重新网格（顶点数变化）")
	await Mc.game.end_world(false)

func test_five_edits_one_job() -> void:
	_start_world()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	assert_true(ok, "start_world 前置")
	var sc := Mc.world.chunk_of(_Topology.floor_pos(Mc.world.spawn_point))
	var col = Mc.world._column_at(sc)
	var h: int = col.heightmap[8 + 16 * 8]
	var wy: int = h + 2
	for k in range(5):
		var p := Vector3i(sc.x * 16 + k, wy, sc.y * 16 + 2 * k)
		assert_true(Mc.world.edit(p, Mc.blocks.state(&"minecraft:stone")), "edit %d 成功" % k)
	assert_eq(Mc.world._light_cols.size(), 1, "只有本区块一个键")
	var set_c: Dictionary = Mc.world._light_cols[sc]
	assert_eq(set_c.size(), 5, "5 列都登记")
	var key := "light:%d,%d" % [sc.x, sc.y]
	assert_true(Mc.game._scheduler._queued.has(key), "light job 已排队")
	var cnt := 0
	for q: Array in Mc.game._scheduler._queues:
		for it in q:
			if it.key == key:
				cnt += 1
	assert_eq(cnt, 1, "同键去重 → 恰 1 个 job")
	var drained := func() -> bool:
		return Mc.world._light_cols.is_empty()
	assert_true(await _wait_until(drained), "light job 结算并清空集合")
	await Mc.game.end_world(false)

func _wait_drain() -> void:
	var calm: int = 0
	for f in range(3000):
		await get_tree().physics_frame
		await get_tree().process_frame
		if Mc.game._scheduler.pending() == 0 and Mc.world._pending_edits.is_empty():
			calm += 1
			if calm >= 6:
				return
		else:
			calm = 0

func _stone() -> McBlockState:
	return Mc.blocks.state(&"minecraft:stone")

func _air() -> McBlockState:
	return McBlockState.new()

func _put(p: Vector3i, st: McBlockState) -> void:
	Mc.world.edit(p, st, &"player_place")

func _dig(p: Vector3i) -> void:
	Mc.world.edit(p, _air(), &"player_break")

func _fill(a: Vector3i, b: Vector3i, st: McBlockState) -> void:
	for x in range(mini(a.x, b.x), maxi(a.x, b.x) + 1):
		for y in range(mini(a.y, b.y), maxi(a.y, b.y) + 1):
			for z in range(mini(a.z, b.z), maxi(a.z, b.z) + 1):
				_put(Vector3i(x, y, z), st)

func _normalize() -> void:
	var cols: Array = []
	for c: Vector2i in Mc.world._columns.keys():
		cols.append(c)
	for c: Vector2i in cols:
		var col = Mc.world._column_at(c)
		if col != null:
			_LightEngine.sky_apply(col)
	for c: Vector2i in cols:
		if Mc.world.is_loaded(c):
			_LightEngine.sky_spread(Mc.world, c)
	for c: Vector2i in cols:
		if Mc.world.is_loaded(c):
			_LightEngine.block_apply(Mc.world, c)

func _register_lamp() -> void:
	Mc.packs._loading_id = &"probe_lamp"
	Mc.packs._begin_pack(&"probe_lamp")
	var lamp := McBlockDef.new()
	lamp.id = &"probe:lamp"
	lamp.light_emission = 14
	Mc.blocks.register(lamp)
	Mc.packs._end_pack(&"probe_lamp", true)
	Mc.packs._loading_id = &""

func _assert_dug_matches(dug: Array, read: Callable, tag: String) -> void:
	var got: Dictionary = {}
	for p: Vector3i in dug:
		got[p] = read.call(p)
	_normalize()
	for p: Vector3i in dug:
		assert_gt(got[p], 0, "%s 挖出格亮度 > 0 %s" % [tag, str(p)])
		assert_eq(got[p], read.call(p), "%s 挖出格与从零重算一致 %s" % [tag, str(p)])

func test_shelter_dig_down_sky() -> void:
	_start_world()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	assert_true(ok, "start_world 前置")
	await _wait_drain()
	var col = Mc.world._column_at(Vector2i.ZERO)
	var h: int = col.heightmap[5 + 16 * 5]
	var o := Vector3i(3, h, 3)
	_fill(o + Vector3i(-2, 3, -2), o + Vector3i(6, 3, 6), _stone())
	await _wait_drain()
	_normalize()
	var dug: Array = []
	for k in range(1, 4):
		var p: Vector3i = o + Vector3i(2, -k, 2)
		_dig(p)
		dug.append(p)
	await _wait_drain()
	_assert_dug_matches(dug, func(p: Vector3i) -> int:
		return Mc.world.get_sky_light(p), "屋棚下挖")
	await Mc.game.end_world(false)

func test_closed_room_dig_wall_sky() -> void:
	_start_world()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	assert_true(ok, "start_world 前置")
	await _wait_drain()
	var h: int = 0
	for wx in range(2, 14):
		for wz in range(9, 21):
			var hc = Mc.world._column_at(Vector2i(wx >> 4, wz >> 4))
			if hc != null:
				h = maxi(h, hc.heightmap[(wx & 15) + 16 * (wz & 15)])
	var o := Vector3i(3, h, 3)
	var r: Vector3i = o + Vector3i(0, 0, 8)
	_fill(r, r + Vector3i(8, 6, 8), _stone())
	await _wait_drain()
	_fill(r + Vector3i(1, 1, 1), r + Vector3i(7, 5, 7), _air())
	await _wait_drain()
	for cz in range(0, 2):
		Mc.world._recompute_heightmap(Mc.world._column_at(Vector2i(0, cz)))
	_normalize()
	var dug: Array = []
	for y in range(2, 4):
		for z in range(3, 6):
			var p: Vector3i = r + Vector3i(8, y, z)
			_dig(p)
			dug.append(p)
	await _wait_drain()
	_assert_dug_matches(dug, func(p: Vector3i) -> int:
		return Mc.world.get_sky_light(p), "石屋挖墙")
	await Mc.game.end_world(false)

func test_lamp_room_dig_wall_block() -> void:
	_start_world()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	assert_true(ok, "start_world 前置")
	_register_lamp()
	await _wait_drain()
	var col = Mc.world._column_at(Vector2i.ZERO)
	var h: int = col.heightmap[5 + 16 * 5]
	var o := Vector3i(3, h, 3)
	var r: Vector3i = o + Vector3i(0, 8, 20)
	_fill(r, r + Vector3i(8, 6, 8), _stone())
	await _wait_drain()
	_fill(r + Vector3i(1, 1, 1), r + Vector3i(7, 5, 7), _air())
	_put(r + Vector3i(4, 2, 4), Mc.blocks.state(&"probe:lamp"))
	await _wait_drain()
	_normalize()
	var dug: Array = []
	for y in range(2, 4):
		for z in range(3, 6):
			var p: Vector3i = r + Vector3i(8, y, z)
			_dig(p)
			dug.append(p)
	await _wait_drain()
	_assert_dug_matches(dug, func(p: Vector3i) -> int:
		return Mc.world.get_block_light(p), "灯屋挖墙")
	Mc.blocks._rollback(&"probe_lamp")
	await Mc.game.end_world(false)

func _freeze_scheduler() -> void:
	Mc.game._scheduler.set_budget_usec(0)

func _unfreeze_scheduler() -> void:
	Mc.game._scheduler.set_budget_usec(10_000_000)

func _run_scheduler_once() -> void:
	var sched: Node = Mc.game._scheduler
	var keep: int = sched.budget_usec
	sched.set_budget_usec(10_000_000)
	sched._process(0.0)
	sched.set_budget_usec(keep)

func _surface_air(c: Vector2i) -> Vector3i:
	var h: int = Mc.world._column_at(c).heightmap[8 + 16 * 8]
	return Vector3i(c.x * 16 + 8, h, c.y * 16 + 8)

func _commit_neighbors(c: Vector2i) -> void:
	var st: Node = Mc.world._streamer
	for d: Vector2i in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
		var n: Vector2i = c + d
		st._gen_commit(n, Mc.world._gen_chunk(n.x, n.y))

func test_light_updates_resume_after_column_unloaded_before_light_job() -> void:
	_start_world()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	assert_true(ok, "start_world 前置")
	await _wait_drain()
	var st: Node = Mc.world._streamer
	var sched: Node = Mc.game._scheduler
	var sc := Mc.world.chunk_of(_Topology.floor_pos(Mc.world.spawn_point))
	var c := sc + Vector2i(1, 0)
	_freeze_scheduler()
	assert_eq(Mc.world._column_at(c).state, _Column._READY, "前置：目标列 READY")
	var p := _surface_air(c)
	assert_true(Mc.world.edit(p, _stone()), "改不透明度的编辑成功")
	var key := "light:%d,%d" % [c.x, c.y]
	assert_true(sched._queued.has(key), "光照任务已排队")
	st._do_unload(c.x, c.y)
	assert_null(Mc.world._column_at(c), "光照任务跑之前这一列已卸载")
	_run_scheduler_once()
	assert_false(sched._queued.has(key), "排着的光照任务已跑掉")
	assert_false(Mc.world._light_block.has(c), "列卸载后跑掉的光照任务把光照表项清干净")
	assert_false(Mc.world._light_cols.has(c), "列光照集合同样清掉")
	_unfreeze_scheduler()
	Mc.world.stream_around(Mc.world.spawn_point, RADIUS)
	var done: bool = await Mc.world.ready_at(Vector3(p.x, p.y, p.z))
	assert_true(done, "列重新加载并就绪")
	await _wait_drain()
	var dug := _surface_air(c) + Vector3i(0, -1, 0)
	assert_eq(Mc.world.get_sky_light(dug), 0, "前置：地表格天光 0")
	assert_true(Mc.world.edit(dug, _air()), "重载后再编辑：挖掉地表格")
	await _wait_drain()
	assert_false(Mc.world._light_block.has(c), "重载后编辑的光照任务已结算")
	assert_eq(Mc.world.get_sky_light(dug), 15, "重载后挖放仍更新光照")
	await Mc.game.end_world(false)

func test_light_request_waits_until_column_ready_then_applies() -> void:
	_start_world()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	assert_true(ok, "start_world 前置")
	await _wait_drain()
	var st: Node = Mc.world._streamer
	var sched: Node = Mc.game._scheduler
	_freeze_scheduler()
	var c := Vector2i(60, 0)
	var col = Mc.world._gen_chunk(c.x, c.y)
	st._gen_commit(c, col)
	assert_eq(col.state, _Column._LIT, "前置：列已点亮")
	assert_false(st._neighbors_generated(c), "前置：邻居未生成")
	var p := _surface_air(c)
	assert_eq(Mc.world.get_sky_light(p), 15, "前置：地表上方天光 15")
	assert_true(Mc.world.edit(p, _stone()), "邻居未生成时放一块石头")
	var key := "light:%d,%d" % [c.x, c.y]
	assert_true(sched._queued.has(key), "光照任务已排队")
	_run_scheduler_once()
	assert_false(sched._queued.has(key), "任务跑过一次")
	assert_true(Mc.world._light_block.has(c), "列未就绪：请求留着等")
	assert_eq(Mc.world.get_sky_light(p), 15, "列未就绪：光照还没结算")
	assert_true(Mc.world.edit(p + Vector3i(1, 0, 0), _stone()), "等待期间又一次编辑")
	assert_false(sched._queued.has(key), "等待期间不重复排队")
	_commit_neighbors(c)
	assert_true(sched._queued.has(key), "列就绪后挂起的光照请求重新排队")
	_run_scheduler_once()
	assert_false(Mc.world._light_block.has(c), "结算后光照表项清空")
	assert_false(Mc.world._light_cols.has(c), "结算后列光照集合清空")
	assert_eq(Mc.world.get_sky_light(p), 0, "就绪后补做：石块格天光归 0")
	assert_eq(Mc.world.get_sky_light(p + Vector3i(1, 0, 0)), 0, "等待期间的编辑一并结算")
	assert_true(Mc.world.edit(p, _air()), "就绪后再编辑")
	assert_true(sched._queued.has(key), "就绪后的编辑照常排队")
	_run_scheduler_once()
	assert_eq(Mc.world.get_sky_light(p), 15, "挖掉后天光回到 15")
	await Mc.game.end_world(false)

func test_waiting_light_request_is_forgotten_when_column_unloads() -> void:
	_start_world()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	assert_true(ok, "start_world 前置")
	await _wait_drain()
	var st: Node = Mc.world._streamer
	var sched: Node = Mc.game._scheduler
	_freeze_scheduler()
	var c := Vector2i(60, 0)
	var col = Mc.world._gen_chunk(c.x, c.y)
	st._gen_commit(c, col)
	var p := _surface_air(c)
	assert_true(Mc.world.edit(p, _stone()), "邻居未生成时放一块石头")
	var key := "light:%d,%d" % [c.x, c.y]
	_run_scheduler_once()
	assert_false(sched._queued.has(key), "前置：任务跑过一次，请求在等")
	assert_true(Mc.world._light_block.has(c), "前置：请求还在等")
	st._do_unload(c.x, c.y)
	assert_null(Mc.world._column_at(c), "列已卸载")
	assert_false(Mc.world._light_block.has(c), "卸载时清掉等待中的光照表项")
	assert_false(Mc.world._light_cols.has(c), "卸载时清掉等待中的列光照集合")
	_commit_neighbors(c)
	assert_false(sched._queued.has(key), "卸载后邻居就绪也不再重新排队")
	st._gen_commit(c, Mc.world._gen_chunk(c.x, c.y))
	assert_eq(Mc.world.get_sky_light(p), 15, "重载后地表上方天光 15")
	assert_true(Mc.world.edit(p, _stone()), "重载后编辑")
	assert_true(sched._queued.has(key), "重载后的编辑照常排队")
	_run_scheduler_once()
	assert_eq(Mc.world.get_sky_light(p), 0, "重载后的编辑光照已结算")
	await Mc.game.end_world(false)
