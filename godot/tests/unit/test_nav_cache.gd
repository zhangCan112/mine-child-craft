extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _NavScan := preload("res://mc_engine/internal/nav_scan.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")

const TARGET := Vector3(12.5, 0.0, 8.5)
var _dbg: Array = []

func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.register_defs()
	var d := McEntityDef.new()
	d.id = &"test:nav_idler"
	d.kind = &"mob"
	d.category = &"passive"
	d.max_health = 10.0
	d.hitbox = Vector2(0.6, 1.8)
	Mc.entities.register(d)
	FX.put_column()
	FX.fill_floor(self)
	_NavScan._ground_cache.clear()
	_NavScan._cell_cache.clear()
	_NavScan._cell_cache_enabled = true

func after_each() -> void:
	Mc.game.player = null
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		if is_instance_valid(e):
			e.free()
	Mc.blocks._rollback(&"test")
	Mc.entities._defs.erase(&"test:nav_idler")
	Mc.entities._def_owner.erase(&"test:nav_idler")
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")
	_WorldReset.reset_all(self)
	_NavScan._cell_cache_enabled = true
	_NavScan._cell_cache.clear()

func _spawn() -> McEntity:
	var e := Mc.entities.spawn(&"test:nav_idler", Vector3(8.5, 0.1, 8.5))
	if e != null:
		e.add_goal(Climb.new(), 9)
	return e

func _put_neighbor(cx: int, cz: int) -> void:
	var col = _Column.new(cx, cz)
	col.state = _Column._GENERATED
	Mc.world._put_column(Vector2i(cx, cz), col)

func test_ready_outside_grid_no_rebuild() -> void:
	var e := _spawn()
	assert_ne(e, null, "实体生成")
	if e == null:
		return
	e.nav_to(TARGET)
	var g0 = e._nav._astar
	assert_false(e._nav._dirty, "前置：建表后不脏")
	Mc.world.chunk_ready.emit(5, 5)
	assert_false(e._nav._dirty, "网格外列就绪不置脏")
	e.nav_to(TARGET)
	assert_true(is_same(g0, e._nav._astar), "网格外列就绪后 nav_to 不重建（_ground 同一对象）")

func test_ready_of_unloaded_column_rebuilds() -> void:
	var e := _spawn()
	assert_ne(e, null, "实体生成")
	if e == null:
		return
	e.nav_to(TARGET)
	var g0 = e._nav._astar
	assert_false(bool(e._nav._grid_loaded.get(Vector2i(1, 1), true)), "前置：建表时 (1,1) 未加载")
	_put_neighbor(1, 1)
	Mc.world.chunk_ready.emit(1, 1)
	assert_true(e._nav._dirty, "建表时未加载的列就绪 → 置脏")
	e.nav_to(TARGET)
	assert_false(is_same(g0, e._nav._astar), "重建（_ground 换了对象）")
	var g1 = e._nav._astar
	e.nav_to(TARGET)
	assert_true(is_same(g1, e._nav._astar), "只重建一次")
	assert_true(bool(e._nav._grid_loaded.get(Vector2i(1, 1), false)), "新表记录 (1,1) 已加载")

func test_edit_and_unload_invalidate() -> void:
	var e := _spawn()
	assert_ne(e, null, "实体生成")
	if e == null:
		return
	var stone := Mc.blocks.state(&"minecraft:stone")
	e.nav_to(TARGET)
	var g0 = e._nav._astar
	assert_true(Mc.world.edit(Vector3i(11, 0, 8), stone), "网格内放一块石头")
	await FX.push_ticks(self, 1)
	assert_true(e._nav._dirty, "方块编辑 → 置脏")
	e.nav_to(TARGET)
	assert_false(is_same(g0, e._nav._astar), "方块编辑后重建")
	assert_eq(int(e._nav._ground.get(Vector2i(11 + 16, 8 + 16), -99)), 1, "新表：石头顶面 (11,8) 站立高 = 1")
	_put_neighbor(1, 0)
	e.nav_to(TARGET)
	var g1 = e._nav._astar
	assert_true(bool(e._nav._grid_loaded.get(Vector2i(1, 0), false)), "前置：新表记录 (1,0) 已加载")
	Mc.world._columns.erase(Vector2i(1, 0))
	e.nav_to(TARGET)
	assert_false(is_same(g1, e._nav._astar), "列卸载后 nav_to 重建")
	assert_false(bool(e._nav._grid_loaded.get(Vector2i(1, 0), true)), "新表记录 (1,0) 未加载")

func test_cell_cache_on_off_same_walkable() -> void:
	var stone := Mc.blocks.state(&"minecraft:stone")
	for p: Vector3i in [Vector3i(5, 0, 6), Vector3i(6, 0, 6), Vector3i(6, 1, 6), Vector3i(10, 0, 11),
			Vector3i(3, 0, 12), Vector3i(12, 0, 3), Vector3i(13, 0, 3)]:
		assert_true(Mc.world.edit(p, stone), "夹具起伏 %s" % p)
	var e := _spawn()
	assert_ne(e, null, "实体生成")
	if e == null:
		return
	_NavScan._cell_cache_enabled = false
	e.nav_to(TARGET)
	var a0 = e._nav._astar
	var walk0: Dictionary = e._nav._walk.duplicate()
	var ground0: Dictionary = e._nav._ground.duplicate()
	assert_gt(walk0.size(), 0, "前置：可走集非空")
	_NavScan._cell_cache_enabled = true
	_NavScan._cell_cache.clear()
	_NavScan._ground_cache.clear()
	e._nav._dirty = true
	e.nav_to(TARGET)
	assert_eq(e._nav._walk.size(), walk0.size(), "可走格数相同")
	var same_walk := true
	var same_ground := true
	for k: Variant in walk0.keys():
		if not bool(walk0[k]):
			continue
		if bool(e._nav._walk.get(k, false)) != bool(walk0[k]):
			same_walk = false
		if int(e._nav._ground.get(k, -99)) != int(ground0.get(k, -98)):
			same_ground = false
			if _dbg.size() < 6:
				_dbg.append("%s: off=%d on=%d" % [str(k), int(ground0.get(k, -98)), int(e._nav._ground.get(k, -99))])
	assert_true(same_walk, "可走集逐格相同")
	assert_true(same_ground, "站立高逐格相同 %s" % str(_dbg))
	assert_false(_NavScan._cell_cache.is_empty(), "开缓存后按格缓存有内容")

func test_cell_cache_invalidated_on_edit() -> void:
	_NavScan._cell_cache_enabled = true
	var stone := Mc.blocks.state(&"minecraft:stone")
	var e := _spawn()
	assert_ne(e, null, "实体生成")
	if e == null:
		return
	e.nav_to(TARGET)
	var cell := Vector3i(11, 0, 8)
	var col: Variant = _NavScan._cell_cache.get(Vector2i(0, 0))
	assert_true(col is Dictionary and (col as Dictionary).has(cell), "前置：(0,0) 列格 (11,0,8) 已入缓存")
	assert_eq(int((col as Dictionary).get(cell, 0)), 2, "前置：缓存值 = 空气（位 2）")
	assert_eq(int(e._nav._ground.get(Vector2i(11 + 16, 8 + 16), -99)), 0, "前置：(11,8) 站立高 0")
	assert_true(Mc.world.edit(cell, stone), "放石头")
	await FX.push_ticks(self, 1)
	assert_false((col as Dictionary).has(cell), "编辑后该格缓存项已作废")
	e.nav_to(TARGET)
	assert_eq(int(e._nav._ground.get(Vector2i(11 + 16, 8 + 16), -99)), 1, "重建后 (11,8) 站立高 = 1（读到新值）")
	assert_eq(int((col as Dictionary).get(cell, 0)), 1, "该格重新入缓存且为「非空气」（实测 %s，dirty=%s）" % [str((col as Dictionary).get(cell, "缺")), str(e._nav._dirty)])

func test_cell_cache_invalidated_on_generation_write() -> void:
	_NavScan._cell_cache_enabled = true
	var stone := Mc.blocks.state(&"minecraft:stone")
	var e := _spawn()
	assert_ne(e, null, "实体生成")
	if e == null:
		return
	e.nav_to(TARGET)
	var col: Variant = _NavScan._cell_cache.get(Vector2i(0, 0))
	var cell := Vector3i(11, 0, 11)
	assert_true(col is Dictionary and (col as Dictionary).has(cell), "前置：(11,0,11) 已入缓存")
	assert_true(Mc.world.fill(Vector3i(11, 0, 0), Vector3i(1, 2, 16), stone) > 0, "寻路实例存活时 fill 立一道 2 格高墙")
	assert_false((col as Dictionary).has(cell), "generation 写入后该格缓存立即作废（不依赖 block_edited）")
	assert_true(_NavScan._ground_cache.is_empty(), "列扫描缓存同时作废")
	e._nav._dirty = true
	e.nav_to(TARGET)
	assert_eq(int(e._nav._ground.get(Vector2i(11 + 16, 11 + 16), -99)), 2, "重建后墙顶 (11,11) 站立高 = 2（读到新值）")

func test_cache_invalidated_on_column_drop_and_world_end() -> void:
	_NavScan._cell_cache_enabled = true
	var e := _spawn()
	assert_ne(e, null, "实体生成")
	if e == null:
		return
	_put_neighbor(1, 0)
	e.nav_to(TARGET)
	assert_true(_NavScan._cell_cache.has(Vector2i(1, 0)), "前置：(1,0) 列有按格缓存")
	_NavScan.invalidate_column(1, 0)
	assert_false(_NavScan._cell_cache.has(Vector2i(1, 0)), "列卸载通知 → 该列缓存作废")
	_NavScan.invalidate_all()
	assert_true(_NavScan._cell_cache.is_empty() and _NavScan._ground_cache.is_empty(), "世界结束通知 → 整表作废")

func test_scan_is_shared_between_agents_of_same_window() -> void:
	var a := _spawn()
	var b: McEntity = Mc.entities.spawn(&"test:nav_idler", Vector3(6.5, 0.1, 8.5))
	assert_ne(a, null, "实体 a 生成")
	assert_ne(b, null, "实体 b 生成")
	if a == null or b == null:
		return
	a.nav_to(TARGET)
	b.nav_to(TARGET)
	assert_true(is_same(a._nav._cache_entry, b._nav._cache_entry), "同窗口同高度的两个实体共用一份扫描结果")
	assert_true(is_same(a._nav._astar, b._nav._astar), "A* 表随扫描结果共用")
	assert_true(_NavScan._ground_cache.values().has(a._nav._cache_entry), "这份结果住在 nav_scan 的扫描备忘里")

func test_hazard_table_change_rebuilds_on_next_nav() -> void:
	var e := _spawn()
	assert_ne(e, null, "实体生成")
	if e == null:
		return
	e.nav_to(TARGET)
	var g0 = e._nav._astar
	var gen0: int = _NavScan.sync_hazard()
	var handle := FX.push_rules({"nav_hazard_tags": {"danger": [], "avoid_fluid_emission": false}})
	assert_gt(_NavScan.sync_hazard(), gen0, "规则表换人 → 危险代数前进")
	assert_true(_NavScan._ground_cache.is_empty(), "危险规则一换，扫描备忘整体作废")
	e.nav_to(TARGET)
	assert_false(is_same(g0, e._nav._astar), "下一次 nav_to 重建网格")
	var g1 = e._nav._astar
	e.nav_to(TARGET)
	assert_true(is_same(g1, e._nav._astar), "之后照旧复用")
	FX.pop_rules(handle)
