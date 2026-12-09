## test_nav_cache.gd — test
## 职责: 票 R2-12 甲② B + D 验收——寻路网格缓存（internal/nav_grid.gd）：B 按需作废 3 例（网格外的新列就绪不重建 / 建表时未加载后来就绪重建一次 / 方块编辑与列卸载照常作废）；D 按格缓存 4 例（开 / 关缓存可走集逐格相等 / 编辑后该格缓存被作废并反映新值 / generation 写入同样立即作废 / 列卸载与世界结束通知）
## interface: test_ready_outside_grid_no_rebuild / test_ready_of_unloaded_column_rebuilds / test_edit_and_unload_invalidate / test_cell_cache_on_off_same_walkable / test_cell_cache_invalidated_on_edit / test_cell_cache_invalidated_on_generation_write / test_cache_invalidated_on_column_drop_and_world_end（GUT）
## 依赖: goal_fixture（夹具列 / 地板 / def）、internal/nav_grid.gd 白盒（_ground_cache / _cell_cache / _cell_cache_enabled）、Mc.world.chunk_ready 信号、GUT
## 可测性: headless GUT（godot-headless.test.js 包装）；重建与否看实例 _ground 字典的对象同一性
## 禁止事项: 不碰 addons/；不改引擎；夹具只有一个已加载列 (0,0)（网格覆盖 (−1..1, −1..1) 九列，其余八列未加载）
extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _NavScript := preload("res://mc_engine/internal/nav_grid.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")

const TARGET := Vector3(12.5, 0.0, 8.5)
var _dbg: Array = []


func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.register_defs()
	# 无 goal 的夹具 def（register 须在列入表前）：寻路只由用例的 nav_to 触发，结果可确定
	var d := McEntityDef.new()
	d.id = &"test:nav_idler"
	d.kind = &"mob"
	d.category = &"passive"
	d.max_health = 10.0
	d.hitbox = Vector2(0.6, 1.8)
	Mc.entities.register(d)
	FX.put_column()
	FX.fill_floor(self)
	_NavScript._ground_cache.clear()
	_NavScript._cell_cache.clear()
	_NavScript._cell_cache_enabled = true  # 引擎缺省开；D 的「关缓存」对照例自行关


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
	_NavScript._cell_cache_enabled = true  # 引擎缺省开；D 的「关缓存」对照例自行关
	_NavScript._cell_cache.clear()


func _spawn() -> McEntity:
	var e := Mc.entities.spawn(&"test:nav_idler", Vector3(8.5, 0.1, 8.5))
	if e != null:
		e.add_goal(Climb.new(), 9)  # stub goal（can_start 恒 false）：让引擎每刻积分，不主动寻路
	return e


func _put_neighbor(cx: int, cz: int) -> void:
	var col = _Column.new(cx, cz)
	col.state = _Column._GENERATED
	Mc.world._put_column(Vector2i(cx, cz), col)


# ===== B ①：网格 3×3 之外的新列就绪 → 不置脏、不重建 =====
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


# ===== B ②：建表时未加载、后来就绪的列 → 置脏，下一次 nav_to 重建一次 =====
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


# ===== B ③：方块编辑 / 列卸载 → 照常作废 =====
func test_edit_and_unload_invalidate() -> void:
	var e := _spawn()
	assert_ne(e, null, "实体生成")
	if e == null:
		return
	var stone := Mc.blocks.state(&"minecraft:stone")
	e.nav_to(TARGET)
	var g0 = e._nav._astar
	assert_true(Mc.world.edit(Vector3i(11, 0, 8), stone), "网格内放一块石头")
	await FX.push_ticks(self, 1)  # block_edited 下一 tick 结算
	assert_true(e._nav._dirty, "方块编辑 → 置脏")
	e.nav_to(TARGET)
	assert_false(is_same(g0, e._nav._astar), "方块编辑后重建")
	assert_eq(int(e._nav._ground.get(Vector2i(11 + 1, 8 + 1), -99)), 1, "新表：石头顶面 (11,8) 站立高 = 1")
	# 列卸载：放入邻列 (1,0) 并建表 → 摘掉该列（无事件）→ 下一次 nav_to 惰性发现并重建
	_put_neighbor(1, 0)
	e.nav_to(TARGET)
	var g1 = e._nav._astar
	assert_true(bool(e._nav._grid_loaded.get(Vector2i(1, 0), false)), "前置：新表记录 (1,0) 已加载")
	Mc.world._columns.erase(Vector2i(1, 0))
	e.nav_to(TARGET)
	assert_false(is_same(g1, e._nav._astar), "列卸载后 nav_to 重建")
	assert_false(bool(e._nav._grid_loaded.get(Vector2i(1, 0), true)), "新表记录 (1,0) 未加载")


# ===== D ①：开 / 关按格缓存，可走集与站立高逐格相同（夹具加几处起伏） =====
func test_cell_cache_on_off_same_walkable() -> void:
	var stone := Mc.blocks.state(&"minecraft:stone")
	for p: Vector3i in [Vector3i(5, 0, 6), Vector3i(6, 0, 6), Vector3i(6, 1, 6), Vector3i(10, 0, 11),
			Vector3i(3, 0, 12), Vector3i(12, 0, 3), Vector3i(13, 0, 3)]:
		assert_true(Mc.world.edit(p, stone), "夹具起伏 %s" % p)
	var e := _spawn()
	assert_ne(e, null, "实体生成")
	if e == null:
		return
	_NavScript._cell_cache_enabled = false
	e.nav_to(TARGET)
	var a0 = e._nav._astar
	var walk0: Dictionary = e._nav._walk.duplicate()
	var ground0: Dictionary = e._nav._ground.duplicate()
	assert_gt(walk0.size(), 0, "前置：可走集非空")
	_NavScript._cell_cache_enabled = true  # 第二遍开缓存
	_NavScript._cell_cache.clear()
	_NavScript._ground_cache.clear()
	e._nav._dirty = true
	e.nav_to(TARGET)
	assert_eq(e._nav._walk.size(), walk0.size(), "可走格数相同")
	var same_walk := true
	var same_ground := true
	for k: Variant in walk0.keys():
		if not bool(walk0[k]):
			continue  # 不可走格不进 _ground
		if bool(e._nav._walk.get(k, false)) != bool(walk0[k]):
			same_walk = false
		if int(e._nav._ground.get(k, -99)) != int(ground0.get(k, -98)):
			same_ground = false
			if _dbg.size() < 6:
				_dbg.append("%s: off=%d on=%d" % [str(k), int(ground0.get(k, -98)), int(e._nav._ground.get(k, -99))])
	assert_true(same_walk, "可走集逐格相同")
	assert_true(same_ground, "站立高逐格相同 %s" % str(_dbg))
	assert_false(_NavScript._cell_cache.is_empty(), "开缓存后按格缓存有内容")


# ===== D ②：编辑一格 → 该格（及上下邻格）缓存被作废，重建反映新值 =====
func test_cell_cache_invalidated_on_edit() -> void:
	_NavScript._cell_cache_enabled = true
	var stone := Mc.blocks.state(&"minecraft:stone")
	var e := _spawn()
	assert_ne(e, null, "实体生成")
	if e == null:
		return
	e.nav_to(TARGET)
	var cell := Vector3i(11, 0, 8)
	var col: Variant = _NavScript._cell_cache.get(Vector2i(0, 0))
	assert_true(col is Dictionary and (col as Dictionary).has(cell), "前置：(0,0) 列格 (11,0,8) 已入缓存")
	assert_eq(int((col as Dictionary).get(cell, 0)), 2, "前置：缓存值 = 空气（位 2）")
	assert_eq(int(e._nav._ground.get(Vector2i(11 + 1, 8 + 1), -99)), 0, "前置：(11,8) 站立高 0")
	assert_true(Mc.world.edit(cell, stone), "放石头")
	await FX.push_ticks(self, 1)
	assert_false((col as Dictionary).has(cell), "编辑后该格缓存项已作废")
	e.nav_to(TARGET)
	assert_eq(int(e._nav._ground.get(Vector2i(11 + 1, 8 + 1), -99)), 1, "重建后 (11,8) 站立高 = 1（读到新值）")
	assert_eq(int((col as Dictionary).get(cell, 0)), 1, "该格重新入缓存且为「非空气」（实测 %s，dirty=%s）" % [str((col as Dictionary).get(cell, "缺")), str(e._nav._dirty)])


# ===== D ③：generation 写入（不发 block_edited）同样立即作废该格缓存——寻路实例存活时 fill 立墙，重建后读到墙 =====
func test_cell_cache_invalidated_on_generation_write() -> void:
	_NavScript._cell_cache_enabled = true
	var stone := Mc.blocks.state(&"minecraft:stone")
	var e := _spawn()
	assert_ne(e, null, "实体生成")
	if e == null:
		return
	e.nav_to(TARGET)
	var col: Variant = _NavScript._cell_cache.get(Vector2i(0, 0))
	var cell := Vector3i(11, 0, 11)
	assert_true(col is Dictionary and (col as Dictionary).has(cell), "前置：(11,0,11) 已入缓存")
	assert_true(Mc.world.fill(Vector3i(11, 0, 0), Vector3i(1, 2, 16), stone) > 0, "寻路实例存活时 fill 立一道 2 格高墙")
	assert_false((col as Dictionary).has(cell), "generation 写入后该格缓存立即作废（不依赖 block_edited）")
	assert_true(_NavScript._ground_cache.is_empty(), "列扫描缓存同时作废")
	e._nav._dirty = true  # generation 写入不派发 block_edited，实例脏标记不会自己置位（既有口径）
	e.nav_to(TARGET)
	assert_eq(int(e._nav._ground.get(Vector2i(11 + 1, 11 + 1), -99)), 2, "重建后墙顶 (11,11) 站立高 = 2（读到新值）")


# ===== D ④：列卸载 / 世界结束 → invalidate_column / invalidate_all =====
func test_cache_invalidated_on_column_drop_and_world_end() -> void:
	_NavScript._cell_cache_enabled = true
	var e := _spawn()
	assert_ne(e, null, "实体生成")
	if e == null:
		return
	_put_neighbor(1, 0)
	e.nav_to(TARGET)
	assert_true(_NavScript._cell_cache.has(Vector2i(1, 0)), "前置：(1,0) 列有按格缓存")
	_NavScript.invalidate_column(1, 0)
	assert_false(_NavScript._cell_cache.has(Vector2i(1, 0)), "列卸载通知 → 该列缓存作废")
	_NavScript.invalidate_all()
	assert_true(_NavScript._cell_cache.is_empty() and _NavScript._ground_cache.is_empty(), "世界结束通知 → 整表作废")
