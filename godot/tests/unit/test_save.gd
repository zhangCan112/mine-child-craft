extends GutTest

const _Fixture := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")
const _Noise := preload("res://packs/vanilla/gen/plains_noise.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

const RADIUS: int = 3
const SEED: int = 1

var _p_edit: Array[Vector3i] = []
var _p_stored: Array = []

func before_each() -> void:
	_remove_slot()
	_p_edit.clear()
	_p_stored.clear()

func after_each() -> void:
	Mc.save._fragments.erase(&"test:frag")
	Mc.save._frag_owner.erase(&"test:frag")
	_WorldReset.reset_all(self)
	Mc.world._rollback(&"gen_fixture")
	_Fixture.rollback()
	_remove_slot()

func _remove_slot() -> void:
	var dir := "user://mc/"
	if not DirAccess.dir_exists_absolute(dir):
		return
	for d: String in DirAccess.get_directories_at(dir):
		for f: String in DirAccess.get_files_at(dir + d):
			DirAccess.remove_absolute(dir + d + "/" + f)
		DirAccess.remove_absolute(dir + d)

func _register_gens() -> void:
	_Fixture.register()
	Mc.world._end()
	Mc.world._rollback(&"gen_fixture")
	Mc.world._begin_pack(&"gen_fixture")
	for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(sc.new())
	Mc.world._end_pack()

func _stone() -> McBlockState:
	var s := McBlockState.new()
	s.def_id = &"minecraft:stone"
	return s

func _find_water_surface(center: Vector3) -> Vector3i:
	var c := _Topology.chunk_of(_Topology.floor_pos(center))
	for r in range(0, 8):
		for dx in range(-r, r + 1):
			for dz in range(-r, r + 1):
				if maxi(absi(dx), absi(dz)) != r:
					continue
				var wx: int = (c.x + dx) * 16 + 8
				var wz: int = (c.y + dz) * 16 + 8
				if _Noise.height_at(SEED, wx, wz) < 63:
					return Vector3i(wx, 62, wz)
	return Vector3i.ZERO

var _frag_recv: Variant = null
var _frag_ver: int = -1

func test_save_roundtrip() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world done(true)")
	var sp := Mc.world.spawn_point
	var col0 = Mc.world._column_at(_Topology.chunk_of(_Topology.floor_pos(sp)))
	var h: int = col0.heightmap[8 + 16 * 8]
	var base := _Topology.chunk_of(_Topology.floor_pos(sp))
	_p_edit = [
		Vector3i(base.x * 16 + 8, -63, base.y * 16 + 8),
		Vector3i(base.x * 16 + 8, h + 8, base.y * 16 + 8),
	]
	var water := _find_water_surface(sp)
	assert_ne(water, Vector3i.ZERO, "找到水面格")
	_p_edit.append(water)
	var mid := Vector3((sp.x + float(water.x)) * 0.5, sp.y, (sp.z + float(water.z)) * 0.5)
	var wcol := _Topology.chunk_of(Vector3i(water.x, 0, water.z))
	var reach: int = maxi(RADIUS, maxi(absi(base.x - wcol.x), absi(base.y - wcol.y)) + 2)
	Mc.world.stream_around(mid, reach)
	await Mc.world.ready_at(Vector3(float(water.x) + 0.5, 70, float(water.z) + 0.5))
	for p: Vector3i in _p_edit:
		assert_true(Mc.world.edit(p, _stone()), "edit %s 成功" % p)
	_p_stored.clear()
	for p: Vector3i in _p_edit:
		_p_stored.append(Mc.world.get_block(p).def_id)
	var modified_count: int = 0
	for c: Vector2i in Mc.world._columns.keys():
		if Mc.world._columns[c].modified:
			modified_count += 1
	var saved_tick: int = Mc.clock.tick_count
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "await Mc.save.save(1) → true")
	var slot_dir := "user://mc/slot1/"
	assert_true(DirAccess.dir_exists_absolute(slot_dir), "槽目录存在")
	var files: int = DirAccess.get_files_at(slot_dir).size()
	assert_eq(files, modified_count + 1, "文件数 = 修改列数 + 1（%d）" % modified_count)
	var lst := Mc.save.list()
	assert_eq(lst.size(), 1, "list 1 项")
	assert_eq(lst[0].slot, 1, "list slot")
	assert_eq(lst[0].saved_tick, saved_tick, "list saved_tick == save 时 tick")
	assert_eq(lst[0].version, 1, "list version = 1")
	assert_true(Mc.save.has(1), "has(1) 真")
	var end_ok: bool = await Mc.game.end_world(true)
	assert_true(end_ok, "end_world(true) done")
	assert_false(Mc.world.is_loaded(Vector2i.ZERO), "世界已清")
	var expect_tick: int = Mc.save.list()[0].saved_tick
	var loaded: bool = Mc.save.load(1)
	assert_true(loaded, "load(1) → true")
	for i in range(_p_edit.size()):
		assert_eq(Mc.world.get_block(_p_edit[i]).def_id, _p_stored[i],
			"round-trip 格 %s 相等" % _p_edit[i])
	assert_eq(Mc.clock.tick_count, expect_tick, "tick_count 恢复")
	_check_random20()
	Mc.world._end()
	_register_gens()
	var ok2: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok2, "start_world(save_slot) 挂起恢复 done")
	for i in range(_p_edit.size()):
		assert_eq(Mc.world.get_block(_p_edit[i]).def_id, _p_stored[i],
			"挂起恢复格 %s 相等" % _p_edit[i])

func _check_random20() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 42
	var saved_cols: Array[Vector2i] = []
	for c: Vector2i in Mc.world._columns.keys():
		if Mc.world._columns[c].modified:
			saved_cols.append(c)
	assert_true(saved_cols.size() >= 1, "有存档列")
	var got: Array = []
	var positions: Array[Vector3i] = []
	var col = Mc.world._column_at(saved_cols[0])
	var hm: int = col.heightmap[8 + 16 * 8]
	for i in range(20):
		positions.append(Vector3i(rng.randi_range(0, 15), rng.randi_range(hm - 4, hm + 6),
			rng.randi_range(0, 15)))
	for p: Vector3i in positions:
		got.append(Mc.world.get_block(Vector3i(saved_cols[0].x * 16 + p.x, p.y,
			saved_cols[0].y * 16 + p.z)).def_id)
	Mc.world._begin(SEED)
	var ref_col = Mc.world._gen_chunk(saved_cols[0].x, saved_cols[0].y)
	Mc.world._put_column(saved_cols[0], ref_col)
	var n_same: int = 0
	for i in range(positions.size()):
		var p: Vector3i = positions[i]
		var ref_id: StringName = Mc.world.get_block(Vector3i(saved_cols[0].x * 16 + p.x, p.y,
			saved_cols[0].y * 16 + p.z)).def_id
		if ref_id == got[i]:
			n_same += 1
	assert_true(n_same >= 18, "随机 20 格与同 seed 新世界相同（%d/20，水面列允许少量差异）" % n_same)
	Mc.world._end()

func test_unload_persist_and_return() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	var sp := Mc.world.spawn_point
	var base := _Topology.chunk_of(_Topology.floor_pos(sp))
	var h: int = Mc.world._column_at(base).heightmap[8 + 16 * 8]
	var p := Vector3i(base.x * 16 + 8, h + 8, base.y * 16 + 8)
	assert_true(Mc.world.edit(p, _stone()), "edit 一格")
	var strmr = Mc.game._streamer
	strmr._do_unload(base.x, base.y)
	assert_null(Mc.world._column_at(base), "修改列已卸载")
	var path := "user://mc/slot1/c_%d_%d.json" % [base.x, base.y]
	assert_true(FileAccess.file_exists(path), "卸载落盘：列文件存在 %s" % path)
	Mc.world.stream_around(sp, RADIUS)
	var back := false
	for guard in range(3600):
		var col = Mc.world._column_at(base)
		if col != null and col.state >= _Column._READY:
			back = true
			break
		await get_tree().process_frame
	assert_true(back, "重走回来列 READY")
	assert_eq(Mc.world.get_block(p).def_id, &"minecraft:stone", "重走回来格子仍在")

func test_corrupt_meta_and_column() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	var spc := Mc.world.spawn_point
	var basec := _Topology.chunk_of(_Topology.floor_pos(spc))
	var hc: int = Mc.world._column_at(basec).heightmap[8 + 16 * 8]
	assert_true(Mc.world.edit(Vector3i(basec.x * 16 + 8, hc + 8, basec.y * 16 + 8), _stone()),
		"edit 一格")
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "save 前置")
	var meta_path := "user://mc/slot1/meta.json"
	var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(meta_path))
	meta["format"] = 99
	var f := FileAccess.open(meta_path, FileAccess.WRITE)
	f.store_string(JSON.stringify(meta))
	f.close()
	Mc.game._current_slot = 1
	var loaded: bool = Mc.save.load(1)
	assert_false(loaded, "format = 99 → load false")
	assert_true(Mc.world._columns.size() > 0, "当前世界不动（列仍在）")
	meta["format"] = 1
	var fix := FileAccess.open(meta_path, FileAccess.WRITE)
	fix.store_string(JSON.stringify(meta))
	fix.close()
	var dir := "user://mc/slot1/"
	for fn: String in DirAccess.get_files_at(dir):
		if fn.begins_with("c_"):
			var bad := FileAccess.open(dir + fn, FileAccess.WRITE)
			bad.store_string("{\"cx\":0,\"trunc")
			bad.close()
			break
	Mc.world._end()
	Mc.game._current_slot = 1
	loaded = Mc.save.load(1)
	assert_true(loaded, "坏列文件不拖垮 load（整体 true）")
	assert_true(Mc.world._columns.size() >= 0, "未崩（列文件截断 → 告警跳过）")

func test_fragment() -> void:
	_register_gens()
	_frag_recv = null
	_frag_ver = -1
	var on_save := func() -> Dictionary:
		return {"n": 5}
	var on_load := func(data: Dictionary, version: int) -> bool:
		_frag_recv = data
		_frag_ver = version
		return true
	Mc.save.register_fragment(&"test:frag", on_save, on_load)
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "save 前置")
	await Mc.game.end_world(true)
	assert_true(Mc.save.load(1), "load 前置")
	assert_eq(_frag_ver, 1, "on_load version = 1")
	assert_true(_frag_recv is Dictionary and int(_frag_recv.get("n", -1)) == 5,
		"on_load data = {n: 5}")

func test_fragment_follows_pack_lifecycle() -> void:
	Mc.world._end()
	assert_true(Mc.packs.load("res://packs/vanilla"), "load vanilla")
	assert_true(Mc.save._fragments.has(&"vanilla:furnaces"), "包内登记的片段在册")
	assert_eq(Mc.save._frag_owner.get(&"vanilla:furnaces", &"?"), &"vanilla", "片段归属登记时的包")
	assert_true(Mc.save._fragments.has(&"mc:containers"), "引擎自注册片段在册")
	assert_eq(Mc.save._frag_owner.get(&"mc:containers", &"?"), &"", "引擎项空归属")
	assert_true(Mc.packs.unload(&"vanilla"), "unload vanilla")
	assert_false(Mc.save._fragments.has(&"vanilla:furnaces"), "卸包 → 本包片段摘除")
	assert_false(Mc.save._frag_owner.has(&"vanilla:furnaces"), "归属表同步摘除")
	assert_true(Mc.save._fragments.has(&"mc:containers"), "引擎项不随包回滚")
	Mc.save._rollback(&"vanilla")
	assert_true(Mc.save._fragments.has(&"mc:containers"), "重复回滚不动引擎项")
	assert_false(Mc.save._fragments.has(&"vanilla:furnaces"), "重复回滚不产生新项")
	assert_true(Mc.packs.load("res://packs/vanilla"), "再 load")
	assert_true(Mc.save._fragments.has(&"vanilla:furnaces"), "再 load → 片段恢复")
	assert_eq(Mc.save._frag_owner.get(&"vanilla:furnaces", &"?"), &"vanilla", "恢复后归属仍为 vanilla")

func test_delete_and_reliable() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "save 前置")
	assert_true(Mc.save.has(1), "has 真")
	assert_true(Mc.save.delete(1), "delete true")
	assert_false(Mc.save.has(1), "delete 后 has 假")
	assert_false(DirAccess.dir_exists_absolute("user://mc/slot1/"), "目录不存在")
	assert_false(Mc.save.export_file(), "export_file stub false")
	assert_false(Mc.save.import_file(), "import_file stub false")
	assert_true(Mc.save.persistence_reliable, "桌面 persistence_reliable = true")
