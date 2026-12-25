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
const _Format := preload("res://mc_engine/internal/save_format.gd")
const _SaveStatus := preload("res://mc_engine/internal/save_status.gd")

const RADIUS: int = 3
const SEED: int = 1

var _p_edit: Array[Vector3i] = []
var _p_stored: Array = []

func before_each() -> void:
	_remove_slot()
	_SaveStatus.reset()
	_p_edit.clear()
	_p_stored.clear()

func after_each() -> void:
	_SaveStatus.reset()
	Mc.save._fragments.erase(&"test:frag")
	Mc.save._frag_owner.erase(&"test:frag")
	Mc.save._fragments.erase(&"test_a7:frag")
	Mc.save._frag_owner.erase(&"test_a7:frag")
	_WorldReset.reset_all(self)
	Mc.world._rollback(&"gen_fixture")
	_Fixture.rollback()
	_remove_slot()

func _remove_slot() -> void:
	var dir := "user://mc/"
	if not DirAccess.dir_exists_absolute(dir):
		return
	for f: String in DirAccess.get_files_at(dir):
		if f.begins_with("slot"):
			DirAccess.remove_absolute(dir + f)
	for d: String in DirAccess.get_directories_at(dir):
		_remove_tree(dir + d + "/")
		DirAccess.remove_absolute(dir + d)

func _remove_tree(dir: String) -> void:
	for f: String in DirAccess.get_files_at(dir):
		DirAccess.remove_absolute(dir + f)
	for sub: String in DirAccess.get_directories_at(dir):
		_remove_tree(dir + sub + "/")
		DirAccess.remove_absolute(dir + sub)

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
	assert_eq(lst[0].version, 2, "list version = 2")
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

func _items_in_world() -> Array:
	return Mc.entities.all().filter(func(e) -> bool: return e.def.kind == &"item")

func _flush_loaded_entities(c: Vector2i) -> void:
	var col = Mc.world._column_at(c)
	col.state = _Column._GENERATED
	Mc.entities._physics_process(0.016)

func test_unload_keeps_embedded_entities_across_crash() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	var p := _edit_above_spawn()
	var base := _spawn_chunk()
	var at := Vector3(float(p.x) + 0.5, float(p.y) + 1.5, float(p.z) + 0.5)
	var item := Mc.entities.spawn(&"mc:item", at,
		{"stack": {"item_id": &"minecraft:stone", "count": 3}})
	assert_not_null(item, "掉落物生成")
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "save 前置")
	var col_path := "user://mc/slot1/c_%d_%d.json" % [base.x, base.y]
	var on_disk: Dictionary = _Format.read_json(col_path)
	assert_eq((on_disk.get("entities", []) as Array).size(), 1, "前置：列文件内嵌 1 条实体")
	Mc.game._streamer._do_unload(base.x, base.y)
	assert_null(Mc.world._column_at(base), "列已卸载")
	await Mc.game.end_world(false)
	assert_true(Mc.entities.all().is_empty(), "前置：不存档退出，内存里的实体已清空")
	Mc.game._current_slot = 1
	assert_true(Mc.save.load(1), "崩溃后读档")
	_flush_loaded_entities(base)
	assert_eq(_items_in_world().size(), 1, "卸载后崩溃：内嵌实体仍在存档里")
	ok = await Mc.save.save(1)
	assert_true(ok, "读档后再整存")
	Mc.world._end()
	Mc.entities._clear_all()
	assert_true(Mc.save.load(1), "再读档")
	_flush_loaded_entities(base)
	assert_eq(_items_in_world().size(), 1, "卸载后的整存：实体只留一份")

func test_resave_leaves_clean_column_files_untouched() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	var p := _edit_above_spawn()
	var base := _spawn_chunk()
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "第一次整存")
	var col_path := "user://mc/slot1/c_%d_%d.json" % [base.x, base.y]
	var on_disk: Dictionary = _Format.read_json(col_path)
	assert_false(on_disk.is_empty(), "前置：列文件在")
	on_disk["probe"] = "keep"
	assert_true(_Format.write_json(col_path, on_disk), "前置：列文件里放一个记号")
	ok = await Mc.save.save(1)
	assert_true(ok, "没有再改动，第二次整存")
	assert_eq(_Format.read_json(col_path).get("probe", ""), "keep", "没脏的列文件一个字节都不动")
	var ended: bool = await Mc.game.end_world(true)
	assert_true(ended, "退出时再存一次")
	assert_eq(_Format.read_json(col_path).get("probe", ""), "keep", "退出保存也不动它")
	Mc.game._current_slot = 1
	assert_true(Mc.save.load(1), "读档")
	assert_eq(Mc.world.get_block(p).def_id, &"minecraft:stone", "方块仍在")

func test_edited_column_lands_in_next_save() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	var p1 := _edit_above_spawn()
	var base := _spawn_chunk()
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "第一次整存")
	var h: int = Mc.world._column_at(base).heightmap[9 + 16 * 9]
	var p2 := Vector3i(base.x * 16 + 9, h + 6, base.y * 16 + 9)
	assert_true(Mc.world.edit(p2, _stone()), "存过之后又改一格")
	ok = await Mc.save.save(1)
	assert_true(ok, "第二次整存")
	await Mc.game.end_world(false)
	Mc.game._current_slot = 1
	assert_true(Mc.save.load(1), "不存档退出后读档")
	assert_eq(Mc.world.get_block(p1).def_id, &"minecraft:stone", "上一次存的改动还在")
	assert_eq(Mc.world.get_block(p2).def_id, &"minecraft:stone", "存档之后改的格子在下一次整存里落盘")

func test_biome_change_lands_in_next_save() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	_edit_above_spawn()
	var base := _spawn_chunk()
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "第一次整存")
	var at := Vector3i(base.x * 16 + 3, 200, base.y * 16 + 3)
	assert_ne(Mc.world.get_biome(at), &"minecraft:desert", "前置：这一格不是沙漠")
	Mc.world.set_biome(at, &"minecraft:desert")
	assert_eq(Mc.world.get_biome(at), &"minecraft:desert", "前置：群系已改")
	ok = await Mc.save.save(1)
	assert_true(ok, "第二次整存")
	await Mc.game.end_world(false)
	Mc.game._current_slot = 1
	assert_true(Mc.save.load(1), "读档")
	assert_eq(Mc.world.get_biome(at), &"minecraft:desert", "存档之后改的群系在下一次整存里落盘")

func test_entity_leaving_clean_column_does_not_come_back() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	var p := _edit_above_spawn()
	var base := _spawn_chunk()
	var at := Vector3(float(p.x) + 0.5, float(p.y) + 1.5, float(p.z) + 0.5)
	var item := Mc.entities.spawn(&"mc:item", at,
		{"stack": {"item_id": &"minecraft:stone", "count": 3}})
	assert_not_null(item, "掉落物生成")
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "第一次整存：实体内嵌在列文件里")
	var col_path := "user://mc/slot1/c_%d_%d.json" % [base.x, base.y]
	assert_eq(((_Format.read_json(col_path)).get("entities", []) as Array).size(), 1,
		"前置：列文件内嵌 1 条实体")
	item.despawn(false)
	ok = await Mc.save.save(1)
	assert_true(ok, "实体没了，第二次整存")
	await Mc.game.end_world(false)
	Mc.game._current_slot = 1
	assert_true(Mc.save.load(1), "读档")
	_flush_loaded_entities(base)
	assert_eq(_items_in_world().size(), 0, "实体离开后列没再改动，读档也不复活")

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

func _register_a7_frag(seen: Array) -> void:
	var on_save := func() -> Dictionary:
		return {"n": 5}
	var on_load := func(data: Dictionary, version: int) -> bool:
		seen.append([data.duplicate(true), version])
		return true
	Mc.save._begin_pack(&"test_a7")
	Mc.save.register_fragment(&"test_a7:frag", on_save, on_load)
	Mc.save._end_pack()

func test_unregistered_fragment_survives_resave() -> void:
	Mc.world._end()
	var seen: Array = []
	_register_a7_frag(seen)
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "save 前置")
	await Mc.game.end_world(false)
	var meta_path := "user://mc/slot1/meta.json"
	var want: Dictionary = {"version": 1.0, "data": {"n": 5.0}}
	var frags: Dictionary = _Format.read_json(meta_path).get("fragments", {})
	assert_eq(frags.get("test_a7:frag"), want, "前置：片段已入档")
	Mc.save._rollback(&"test_a7")
	assert_true(Mc.save.load(1), "包缺席时读档")
	ok = await Mc.save.save(1)
	assert_true(ok, "包缺席时整存")
	frags = _Format.read_json(meta_path).get("fragments", {})
	assert_eq(frags.get("test_a7:frag"), want, "未注册的片段原样留在档里")
	Mc.world._end()
	Mc.world._begin(3)
	ok = await Mc.save.save(2)
	assert_true(ok, "另一个新世界整存到别的槽")
	frags = _Format.read_json("user://mc/slot2/meta.json").get("fragments", {})
	assert_false(frags.has("test_a7:frag"), "别的世界不带走这个片段")
	Mc.world._end()
	_register_a7_frag(seen)
	assert_true(Mc.save.load(1), "包回来后读档")
	assert_eq(seen, [[{"n": 5.0}, 1]], "包回来后 on_load 收到留下的数据")
	ok = await Mc.save.save(1)
	assert_true(ok, "包回来后整存")
	Mc.save._rollback(&"test_a7")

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

func _block_slot_dir() -> void:
	DirAccess.make_dir_recursive_absolute("user://mc/")
	var f := FileAccess.open("user://mc/slot1", FileAccess.WRITE)
	assert_not_null(f, "前置：槽路径上放一个普通文件，槽目录建不出来")
	if f != null:
		f.store_string("block")
		f.close()

func _unblock_slot_dir() -> void:
	DirAccess.remove_absolute("user://mc/slot1")

func _edit_above_spawn() -> Vector3i:
	var sp := Mc.world.spawn_point
	var base := _Topology.chunk_of(_Topology.floor_pos(sp))
	var h: int = Mc.world._column_at(base).heightmap[8 + 16 * 8]
	var p := Vector3i(base.x * 16 + 8, h + 8, base.y * 16 + 8)
	assert_true(Mc.world.edit(p, _stone()), "edit 一格")
	return p

func _spawn_chunk() -> Vector2i:
	return _Topology.chunk_of(_Topology.floor_pos(Mc.world.spawn_point))

func test_corrupt_meta_slot_refuses_to_start() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	_edit_above_spawn()
	var base := _spawn_chunk()
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "save 前置")
	await Mc.game.end_world(false)
	var dir := "user://mc/slot1/"
	var meta := dir + "meta.json"
	var f := FileAccess.open(meta, FileAccess.WRITE)
	f.store_string("{\"format\":2,\"trunc")
	f.close()
	var meta_before := FileAccess.get_file_as_string(meta)
	var col_path := dir + "c_%d_%d.json" % [base.x, base.y]
	assert_true(FileAccess.file_exists(col_path), "前置：列文件在")
	var col_before := FileAccess.get_file_as_bytes(col_path)
	var started: Array = []
	var sub: int = Mc.events.on(&"world_started", func(sd: int, slot: int) -> void:
		started.append([sd, slot]))
	var entered: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	Mc.events.off(sub)
	assert_false(entered, "坏 meta → start_world 返回 false")
	assert_eq(started, [], "不发 world_started")
	assert_null(Mc.game.player, "玩家未生成")
	assert_eq(Mc.game._current_slot, -1, "不绑槽号（自动保存写不进去）")
	assert_false(Mc.game._loaded_from_slot, "不算读档")
	assert_true(Mc.world._columns.is_empty(), "没有开成新世界")
	assert_eq(FileAccess.get_file_as_string(meta), meta_before, "meta 原样保留")
	assert_eq(FileAccess.get_file_as_bytes(col_path), col_before, "列文件原样保留")
	var lst := Mc.save.list()
	assert_eq(lst.size(), 1, "坏档仍在列表里")
	assert_eq(int(lst[0].slot), 1, "列表项是槽 1")
	assert_true(bool(lst[0].get("damaged", false)), "列表项标 damaged")

func test_end_world_keeps_world_when_save_fails() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	var p := _edit_above_spawn()
	var base := _spawn_chunk()
	var ended: Array = []
	var sub: int = Mc.events.on(&"world_ended", func() -> void: ended.append(true))
	var failed: Array = []
	var fsub: int = Mc.events.on(&"mc:save_failed", func(slot: int, kind: StringName) -> void:
		failed.append([slot, kind]))
	Mc.hud._open_screen(&"pause", null)
	await get_tree().process_frame
	assert_eq(Mc.hud._stack.size(), 1, "前置：暂停屏开着")
	_block_slot_dir()
	var ok: bool = await Mc.game.end_world(true)
	Mc.events.off(fsub)
	assert_push_error("写盘失败", "写失败有错误日志")
	assert_false(ok, "写盘失败 → end_world 返回 false")
	assert_eq(ended, [], "不发 world_ended")
	assert_eq(failed, [[1, &"save"]], "发 mc:save_failed [1, save]")
	assert_not_null(Mc.game.player, "玩家仍在")
	assert_eq(Mc.game._current_slot, 1, "槽号保留")
	assert_eq(Mc.game._radius, RADIUS, "视距保留")
	var col = Mc.world._column_at(base)
	assert_not_null(col, "内存里的列还在")
	assert_true(col.modified, "列仍是已修改")
	assert_eq(Mc.world.get_block(p).def_id, &"minecraft:stone", "改动仍在")
	assert_gt(Mc.hud._residents.size(), 0, "常驻 HUD 没拆")
	assert_eq(Mc.hud._stack.size(), 0, "屏幕已关")
	assert_gt(Mc.hud._toasts.size(), 0, "弹了失败提示")
	_unblock_slot_dir()
	var ok2: bool = await Mc.game.end_world(true)
	Mc.events.off(sub)
	assert_true(ok2, "解除故障后 end_world 成功")
	assert_eq(ended, [true], "成功才发 world_ended")
	assert_null(Mc.game.player, "玩家已释放")
	assert_true(Mc.save.load(1), "保留下来的世界已存盘")
	assert_eq(Mc.world.get_block(p).def_id, &"minecraft:stone", "改动已落盘")

func test_unload_keeps_column_when_write_fails() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	var p := _edit_above_spawn()
	var base := _spawn_chunk()
	var failed: Array = []
	var fsub: int = Mc.events.on(&"mc:save_failed", func(slot: int, kind: StringName) -> void:
		failed.append([slot, kind]))
	var strmr = Mc.game._streamer
	_block_slot_dir()
	strmr._do_unload(base.x, base.y)
	Mc.events.off(fsub)
	assert_push_error("落盘失败", "卸载写失败有错误日志")
	assert_not_null(Mc.world._column_at(base), "写失败 → 列保留")
	assert_eq(Mc.world.get_block(p).def_id, &"minecraft:stone", "改动仍在")
	assert_eq(failed, [[1, &"unload"]], "发 mc:save_failed [1, unload]")
	assert_true(strmr._on_hold(base, Mc.clock.tick_count), "退避期内不重试")
	assert_true(strmr._on_hold(base, Mc.clock.tick_count + _SaveStatus.retry_ticks() - 1),
		"间隔未满仍不重试")
	assert_false(strmr._on_hold(base, Mc.clock.tick_count + _SaveStatus.retry_ticks()),
		"过了间隔可重试")
	_unblock_slot_dir()
	strmr._do_unload(base.x, base.y)
	assert_null(Mc.world._column_at(base), "解除故障后卸载成功")
	assert_false(strmr._on_hold(base, Mc.clock.tick_count), "卸载成功后清掉退避")
	var path := "user://mc/slot1/c_%d_%d.json" % [base.x, base.y]
	assert_true(FileAccess.file_exists(path), "列文件已写")
	assert_false(FileAccess.file_exists(path + ".tmp"), "不留临时文件")
	Mc.world.stream_around(Mc.world.spawn_point, RADIUS)
	var back := false
	for guard in range(3600):
		var col = Mc.world._column_at(base)
		if col != null and col.state >= _Column._READY:
			back = true
			break
		await get_tree().process_frame
	assert_true(back, "重走回来列 READY")
	assert_eq(Mc.world.get_block(p).def_id, &"minecraft:stone", "重走回来改动仍在")

func test_write_json_is_atomic() -> void:
	var path := "user://mc/slot1/probe.json"
	DirAccess.make_dir_recursive_absolute("user://mc/slot1/")
	assert_true(_Format.write_json(path, {"v": 1}), "首次写入成功")
	assert_eq(int(_Format.read_json(path).get("v", 0)), 1, "写入后可读")
	assert_false(FileAccess.file_exists(_Format.tmp_path(path)), "成功后不留临时文件")
	assert_true(_Format.write_json(path, {"v": 2}), "覆盖写入成功")
	assert_eq(int(_Format.read_json(path).get("v", 0)), 2, "覆盖后读到新值")
	DirAccess.make_dir_recursive_absolute(_Format.tmp_path(path))
	assert_false(_Format.write_json(path, {"v": 3}), "临时文件写不进 → 返回 false")
	assert_eq(int(_Format.read_json(path).get("v", 0)), 2, "失败不动旧文件")
	DirAccess.remove_absolute(_Format.tmp_path(path))
	var src := FileAccess.get_file_as_string("res://mc_engine/internal/save_format.gd")
	assert_false(src.contains("FileAccess.open(path,"), "目标文件从不以写模式打开")

func test_failed_save_keeps_previous_meta_readable() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	_edit_above_spawn()
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "第一次 save 成功")
	var meta_path := "user://mc/slot1/meta.json"
	var before: Dictionary = _Format.read_json(meta_path)
	assert_false(before.is_empty(), "前置：meta 可读")
	var saved: Array = []
	var sub: int = Mc.events.on(&"save_saved", func(slot: int) -> void: saved.append(slot))
	var failed: Array = []
	var fsub: int = Mc.events.on(&"mc:save_failed", func(slot: int, kind: StringName) -> void:
		failed.append([slot, kind]))
	DirAccess.make_dir_recursive_absolute(_Format.tmp_path(meta_path))
	Mc.clock.tick_count += 3
	var ok2: bool = await Mc.save.save(1)
	Mc.events.off(sub)
	Mc.events.off(fsub)
	assert_push_error("meta 写盘失败", "meta 写失败有错误日志")
	assert_false(ok2, "meta 写不进 → save 返回 false")
	assert_eq(saved, [], "失败不发 save_saved")
	assert_eq(failed, [[1, &"save"]], "失败发 mc:save_failed [1, save]")
	var after: Dictionary = _Format.read_json(meta_path)
	assert_eq(int(after.get("tick_count", -1)), int(before.get("tick_count", -2)),
		"旧 meta 原样可读")
	DirAccess.remove_absolute(_Format.tmp_path(meta_path))
	Mc.clock.tick_count += 3
	var ok3: bool = await Mc.save.save(1)
	assert_true(ok3, "解除故障后 save 成功")
	var done: Dictionary = _Format.read_json(meta_path)
	assert_gt(int(done.get("tick_count", -1)), int(before.get("tick_count", -2)),
		"成功后 meta 才更新")

func test_orphan_tmp_recovers_save() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	var p := _edit_above_spawn()
	var base := _spawn_chunk()
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "save 前置")
	await Mc.game.end_world(false)
	var dir := "user://mc/slot1/"
	var meta := dir + "meta.json"
	var col_path := dir + "c_%d_%d.json" % [base.x, base.y]
	assert_true(FileAccess.file_exists(col_path), "前置：列文件在")
	assert_eq(DirAccess.rename_absolute(meta, meta + ".tmp"), OK, "模拟改名窗口：meta 只剩临时文件")
	assert_eq(DirAccess.rename_absolute(col_path, col_path + ".tmp"), OK,
		"模拟改名窗口：列只剩临时文件")
	assert_true(Mc.save.has(1), "临时文件在 → 槽仍有存档")
	assert_eq(Mc.save.list().size(), 1, "list 仍列出")
	Mc.game._current_slot = 1
	var restored = Mc.save._restore_column(base.x, base.y)
	Mc.game._current_slot = -1
	assert_not_null(restored, "只剩临时文件的列也能按需恢复")
	if restored != null:
		assert_eq(restored.cx, base.x, "恢复的是同一列")
	var entered: bool = await Mc.game.start_world({
		"seed": SEED, "save_slot": 1, "view_radius": RADIUS, "ready_radius": RADIUS})
	assert_true(entered, "从临时文件读档开局")
	assert_true(Mc.game._loaded_from_slot, "走读档分支")
	assert_eq(Mc.world.get_block(p).def_id, &"minecraft:stone", "改动从临时文件恢复")

class _SaveCol extends RefCounted:
	var cx := 0
	var modified := false
	var save_dirty := false
	var file_ents: Array = []

func _kept_entries(groups: Dictionary) -> int:
	var n: int = (groups.get("loose", []) as Array).size()
	var by_chunk: Dictionary = groups.get("by_chunk", {})
	for c: Vector2i in by_chunk:
		n += (by_chunk[c] as Array).size()
	return n

func test_regen_entity_follows_home_column_state() -> void:
	var here := _SaveCol.new()
	here.cx = 2
	here.modified = true
	here.save_dirty = true
	var home_mod := _SaveCol.new()
	home_mod.modified = true
	var home_clean := _SaveCol.new()
	home_clean.cx = 1
	var cols := {Vector2i(2, 0): here, Vector2i(0, 0): home_mod, Vector2i(1, 0): home_clean}
	var plain := {"id": "minecraft:sheep", "pos": [40.5, 70.0, 8.5], "regen": true}
	var away := {"id": "minecraft:sheep", "pos": [40.5, 70.0, 8.5], "regen": true, "gen_home": [1, 0]}
	assert_eq(_kept_entries(Mc.save._split_entities([away], cols, 5, &"overworld")), 0,
		"出生列在内存里且没改过：丢弃，读档时整群重新生成")
	away["gen_home"] = [0, 0]
	assert_eq(_kept_entries(Mc.save._split_entities([away], cols, 5, &"overworld")), 1,
		"出生列改过：随所在的已修改列保留")
	away["gen_home"] = [-3, 0]
	assert_eq(_kept_entries(Mc.save._split_entities([away], cols, 5, &"overworld")), 0,
		"出生列不在内存里、也没有列文件：丢弃")
	DirAccess.make_dir_recursive_absolute(_Format.slot_dir(5))
	assert_true(_Format.write_json(_Format.chunk_path(5, -3, 0, &"overworld"), {"probe": 1}),
		"前置：给出生列放一个列文件")
	assert_eq(_kept_entries(Mc.save._split_entities([away], cols, 5, &"overworld")), 1,
		"出生列不在内存里、但以前存过：保留（那一列不会再重新生成，丢了就没了）")
	assert_eq(_kept_entries(Mc.save._split_entities([plain], {Vector2i(2, 0): here}, 5, &"overworld")), 1,
		"没记出生列的旧条目按所在的列判：已修改 → 保留")
	home_clean.cx = 2
	assert_eq(_kept_entries(Mc.save._split_entities([plain], {Vector2i(2, 0): home_clean}, 5, &"overworld")), 0,
		"没记出生列的旧条目按所在的列判：没改过 → 丢弃")
	DirAccess.remove_absolute(_Format.chunk_path(5, -3, 0, &"overworld"))
	DirAccess.remove_absolute(_Format.slot_dir(5))

func test_unwritten_column_keeps_embedded_entries_out_of_loose() -> void:
	var prev_slot: int = Mc.game._current_slot
	Mc.game._current_slot = 5
	var col := _SaveCol.new()
	col.cx = 2
	col.modified = true
	col.save_dirty = false
	var cols := {Vector2i(2, 0): col}
	var entry := {"id": "minecraft:sheep", "pos": [40.5, 70.0, 8.5], "data": {}}
	col.file_ents = [entry.duplicate(true)]
	var groups: Dictionary = Mc.save._split_entities([entry], cols, 5, &"overworld")
	assert_eq((groups["loose"] as Array).size(), 0,
		"列文件里已有同一条内嵌实体、列不用重写：不再进全局清单（进了读档就重复）")
	assert_eq((groups["by_chunk"] as Dictionary).size(), 0, "不重写列时内嵌清单原样留在文件里")
	assert_eq((groups["write"] as Dictionary).size(), 0, "既不脏、内嵌也没变：不重写列文件")
	col.file_ents = []
	groups = Mc.save._split_entities([entry], cols, 5, &"overworld")
	assert_eq((groups["loose"] as Array).size(), 1, "列文件里没有内嵌实体、列不用重写：转全局清单，不丢")
	col.file_ents = [entry.duplicate(true)]
	var moved := {"id": "minecraft:sheep", "pos": [41.5, 70.0, 8.5], "data": {}}
	groups = Mc.save._split_entities([moved], cols, 5, &"overworld")
	assert_true((groups["write"] as Dictionary).has(Vector2i(2, 0)), "内嵌实体变了：重写列文件")
	assert_eq((groups["loose"] as Array).size(), 0, "重写列时实体随列内嵌，不进全局清单")
	assert_eq(((groups["by_chunk"] as Dictionary)[Vector2i(2, 0)] as Array).size(), 1, "内嵌清单是当前这一份")
	Mc.game._current_slot = 7
	groups = Mc.save._split_entities([entry], cols, 5, &"overworld")
	assert_eq((groups["loose"] as Array).size(), 1, "增量口径（full 为假）存到别的槽：不重写的列，实体照旧进全局清单")
	Mc.game._current_slot = -1
	groups = Mc.save._split_entities([entry], cols, 5, &"overworld")
	assert_eq((groups["loose"] as Array).size(), 1, "世界没绑槽、增量口径（full 为假）：同上")
	Mc.game._current_slot = prev_slot

func _marked_item_at(p: Vector3i) -> McEntity:
	var at := Vector3(float(p.x) + 0.5, float(p.y) + 1.5, float(p.z) + 0.5)
	return Mc.entities.spawn(&"mc:item", at,
		{"stack": {"item_id": &"minecraft:stone", "count": 3}, "marked": true})

func _marked_items() -> int:
	var n: int = 0
	for e in Mc.entities.all():
		if e != null and is_instance_valid(e) and e.def != null \
				and e.def.kind == &"item" and bool(e.data.get("marked", false)):
			n += 1
	return n

func _embedded_count(path: String) -> int:
	return ((_Format.read_json(path).get("entities", [])) as Array).size()

func test_unloaded_column_entity_is_not_duplicated_after_resave() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	var p := _edit_above_spawn()
	var base := _spawn_chunk()
	assert_not_null(_marked_item_at(p), "带记号的掉落物生成")
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "第一次整存")
	var col_path := "user://mc/slot1/c_%d_%d.json" % [base.x, base.y]
	assert_eq(_embedded_count(col_path), 1, "前置：列文件内嵌 1 条实体")
	Mc.game._streamer._do_unload(base.x, base.y)
	assert_null(Mc.world._column_at(base), "前置：列已卸载")
	assert_eq(_marked_items(), 1, "前置：实体仍在清单里")
	ok = await Mc.save.save(1)
	assert_true(ok, "列卸载后再整存")
	var meta: Dictionary = _Format.read_json(_Format.meta_path(1))
	assert_eq((meta.get("entities", []) as Array).size(), 0,
		"列文件已经内嵌它：不再写进全局清单")
	assert_eq(_embedded_count(col_path), 1, "列文件里仍内嵌 1 条")
	await Mc.game.end_world(false)
	Mc.game._current_slot = 1
	assert_true(Mc.save.load(1), "读档")
	_flush_loaded_entities(base)
	assert_eq(_marked_items(), 1, "读档后只有 1 个")

func test_unload_drops_entity_that_left_the_column() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	var p := _edit_above_spawn()
	var base := _spawn_chunk()
	var item := _marked_item_at(p)
	assert_not_null(item, "带记号的掉落物生成")
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "第一次整存")
	var col_path := "user://mc/slot1/c_%d_%d.json" % [base.x, base.y]
	assert_eq(_embedded_count(col_path), 1, "前置：列文件内嵌 1 条实体")
	item.despawn(false)
	Mc.game._streamer._do_unload(base.x, base.y)
	assert_null(Mc.world._column_at(base), "前置：列已卸载")
	assert_eq(_embedded_count(col_path), 0, "卸载重写列文件：卸载前已经离开的实体不再内嵌")
	await Mc.game.end_world(false)
	Mc.game._current_slot = 1
	assert_true(Mc.save.load(1), "读档")
	_flush_loaded_entities(base)
	assert_eq(_marked_items(), 0, "读档不复活")

func test_entity_entering_unloaded_column_still_saves_to_loose_list() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	var p := _edit_above_spawn()
	var base := _spawn_chunk()
	assert_not_null(_marked_item_at(p), "带记号的掉落物生成")
	var nb := base + Vector2i(1, 0)
	var nb_col = Mc.world._column_at(nb)
	assert_not_null(nb_col, "前置：东邻列在内存里")
	var nb_p := Vector3i(nb.x * 16 + 8, int(nb_col.heightmap[8 + 16 * 8]) + 2, nb.y * 16 + 8)
	var late := _marked_item_at(nb_p)
	assert_not_null(late, "东邻列里生成第二个")
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "第一次整存")
	var col_path := "user://mc/slot1/c_%d_%d.json" % [base.x, base.y]
	assert_eq(_embedded_count(col_path), 1, "前置：列文件内嵌 1 条实体")
	Mc.game._streamer._do_unload(base.x, base.y)
	assert_null(Mc.world._column_at(base), "前置：列已卸载")
	late.global_position = Vector3(float(p.x) + 6.5, float(p.y) + 1.5, float(p.z) + 6.5)
	ok = await Mc.save.save(1)
	assert_true(ok, "实体在列卸载之后才走进这一列，再整存")
	assert_eq(_embedded_count(col_path), 1, "列文件里只有卸载时那一个")
	var meta: Dictionary = _Format.read_json(_Format.meta_path(1))
	assert_eq((meta.get("entities", []) as Array).size(), 1,
		"卸载之后才进来的实体不在列文件里：仍进全局清单，不丢")
	await Mc.game.end_world(false)
	Mc.game._current_slot = 1
	assert_true(Mc.save.load(1), "读档")
	_flush_loaded_entities(base)
	assert_eq(_marked_items(), 2, "读档后两个都在")

func test_unloaded_column_entity_travels_to_another_slot_in_its_column_file() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	var p := _edit_above_spawn()
	var base := _spawn_chunk()
	assert_not_null(_marked_item_at(p), "带记号的掉落物生成")
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "第一次整存")
	Mc.game._streamer._do_unload(base.x, base.y)
	assert_null(Mc.world._column_at(base), "前置：列已卸载")
	var prev_slot: int = Mc.game._current_slot
	var ok2: bool = await Mc.save.save(2)
	assert_true(ok2, "存到别的槽")
	assert_eq(_embedded_count(_Format.chunk_path(2, base.x, base.y)), 1,
		"存到别的槽：列文件连同内嵌的实体一起带过去")
	var meta: Dictionary = _Format.read_json(_Format.meta_path(2))
	assert_eq((meta.get("entities", []) as Array).size(), 0,
		"列文件已经带着它：不再写进全局清单（写了读档就翻倍）")
	Mc.game._current_slot = -1
	var ok3: bool = await Mc.save.save(1)
	assert_true(ok3, "世界没绑槽时整存")
	meta = _Format.read_json(_Format.meta_path(1))
	assert_eq((meta.get("entities", []) as Array).size(), 1, "世界没绑槽：同上，实体照旧进全局清单")
	Mc.game._current_slot = prev_slot

func _mark_file(path: String) -> bool:
	var on_disk: Dictionary = _Format.read_json(path)
	on_disk["probe"] = "keep"
	return _Format.write_json(path, on_disk)

func test_new_target_gets_every_modified_column() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS})
	assert_true(ok_start, "start_world 前置（世界没绑槽）")
	assert_eq(Mc.game._current_slot, -1, "前置：没绑槽")
	var p := _edit_above_spawn()
	var base := _spawn_chunk()
	assert_not_null(_marked_item_at(p), "带记号的掉落物生成")
	var ok: bool = await Mc.save.save(3)
	assert_true(ok, "第一次整存到槽 3")
	assert_false(_Format.read_json(_Format.chunk_path(3, base.x, base.y)).is_empty(),
		"前置：这一列已写进槽 3")
	ok = await Mc.save.save(4)
	assert_true(ok, "换目标整存到槽 4")
	var missing: Array = []
	for c: Vector2i in Mc.world._columns.keys():
		var col = Mc.world._column_at(c)
		if col != null and col.modified and not FileAccess.file_exists(_Format.chunk_path(4, c.x, c.y)):
			missing.append(c)
	assert_eq(missing, [], "换目标：内存里的已修改列全部写进槽 4")
	assert_eq(_embedded_count(_Format.chunk_path(4, base.x, base.y)), 1,
		"换目标：实体随列内嵌进新槽的列文件")
	var meta: Dictionary = _Format.read_json(_Format.meta_path(4))
	assert_eq((meta.get("entities", []) as Array).size(), 0,
		"列文件已经带着它：不进全局清单（进了读档就翻倍）")
	await Mc.game.end_world(false)
	Mc.game._current_slot = 4
	assert_true(Mc.save.load(4), "从槽 4 读档")
	var loaded = Mc.world._column_at(base)
	assert_not_null(loaded, "从槽 4 读档后这一列在")
	if loaded != null:
		_flush_loaded_entities(base)
		assert_eq(_marked_items(), 1, "从槽 4 进世界：记号掉落物恰好 1 个")
	assert_eq(Mc.world.get_block(p).def_id, &"minecraft:stone", "从槽 4 进世界：没再改过的那列改动还在")

func test_same_target_resave_writes_only_dirty_columns() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS})
	assert_true(ok_start, "start_world 前置（世界没绑槽）")
	_edit_above_spawn()
	var base := _spawn_chunk()
	var nb := base + Vector2i(1, 0)
	var nb_col = Mc.world._column_at(nb)
	assert_not_null(nb_col, "前置：东邻列在内存里")
	var a_path := _Format.chunk_path(3, base.x, base.y)
	var b_path := _Format.chunk_path(3, nb.x, nb.y)
	var ok: bool = await Mc.save.save(3)
	assert_true(ok, "第一次整存到槽 3")
	assert_eq(_embedded_count(a_path), 0, "前置：A 列文件里没有内嵌实体")
	assert_true(_mark_file(a_path), "前置：A 列文件里放一个记号")
	var p2 := Vector3i(nb.x * 16 + 8, int(nb_col.heightmap[8 + 16 * 8]) + 8, nb.y * 16 + 8)
	assert_true(Mc.world.edit(p2, _stone()), "存过之后改 B 列的一格")
	ok = await Mc.save.save(3)
	assert_true(ok, "同一目标第二次整存")
	assert_eq(_Format.read_json(a_path).get("probe", ""), "keep", "同目标：没脏的 A 列文件一个字节都不动")
	assert_false(_Format.read_json(b_path).is_empty(), "同目标：这次改的 B 列落盘")
	ok = await Mc.save.save(4)
	assert_true(ok, "换目标整存到槽 4")
	assert_false(_Format.read_json(_Format.chunk_path(4, base.x, base.y)).is_empty(),
		"换目标：没脏的 A 列也写进槽 4")
	assert_false(_Format.read_json(_Format.chunk_path(4, nb.x, nb.y)).is_empty(), "换目标：B 列也写进槽 4")
	ok = await Mc.save.save(3)
	assert_true(ok, "换回槽 3")
	assert_eq(_Format.read_json(a_path).get("probe", ""), "", "换回槽 3 是换目标：A 列重写，记号没了")
	assert_true(_mark_file(a_path), "前置：A 列文件里再放一个记号")
	ok = await Mc.save.save(3)
	assert_true(ok, "之后同一目标再整存")
	assert_eq(_Format.read_json(a_path).get("probe", ""), "keep", "又是增量：没脏的 A 列文件不动")
	await Mc.game.end_world(false)

func test_other_slot_gets_unloaded_columns_with_their_entities() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	var p := _edit_above_spawn()
	var base := _spawn_chunk()
	var nb := base + Vector2i(1, 0)
	var nb_col = Mc.world._column_at(nb)
	assert_not_null(nb_col, "前置：东邻列在内存里")
	var p2 := Vector3i(nb.x * 16 + 8, int(nb_col.heightmap[8 + 16 * 8]) + 8, nb.y * 16 + 8)
	assert_true(Mc.world.edit(p2, _stone()), "再改东邻列的一格")
	assert_not_null(_marked_item_at(p), "带记号的掉落物生成")
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "第一次整存（写回自己的槽）")
	var x1 := _Format.chunk_path(1, base.x, base.y)
	assert_eq(_embedded_count(x1), 1, "前置：槽 1 的 X 列文件内嵌 1 条")
	Mc.game._streamer._do_unload(base.x, base.y)
	assert_null(Mc.world._column_at(base), "前置：X 已卸载")
	assert_true(_Format.write_json(_Format.chunk_path(1, 0, 0, &"nether"), {"probe": "nether"}),
		"前置：槽 1 里放一个其它层的列文件")
	var x2 := _Format.chunk_path(2, base.x, base.y)
	DirAccess.make_dir_recursive_absolute(_Format.slot_dir(2))
	assert_true(_Format.write_json(x2, {"probe": "old"}), "前置：槽 2 里放一个同名的旧文件")
	var orphan_src := _Format.tmp_path(_Format.chunk_path(1, 5, 6))
	var orphan_f := FileAccess.open(orphan_src, FileAccess.WRITE)
	assert_not_null(orphan_f, "前置：槽 1 里有一列只有临时文件")
	if orphan_f != null:
		orphan_f.store_string("{\"probe\": \"orphan\"}")
		orphan_f.close()
	ok = await Mc.save.save(2)
	assert_true(ok, "存到别的槽")
	assert_true(FileAccess.file_exists(x2), "换槽整存：已卸载的 X 列也带进槽 2")
	assert_eq(_embedded_count(x2), 1, "X 的列文件里内嵌恰好 1 条记号掉落物")
	assert_eq(_Format.read_json(x2).get("probe", ""), "", "目标槽里的同名旧文件被覆盖")
	assert_false(FileAccess.file_exists(_Format.tmp_path(x2)),
		"复制先写临时文件再改名：成功后不留临时文件")
	assert_true(FileAccess.file_exists(_Format.tmp_path(_Format.chunk_path(2, 5, 6))),
		"只有临时文件的列复制成目标槽的临时文件")
	assert_false(FileAccess.file_exists(_Format.chunk_path(2, 5, 6)), "临时文件不升成正式文件")
	var meta: Dictionary = _Format.read_json(_Format.meta_path(2))
	assert_eq((meta.get("entities", []) as Array).size(), 0,
		"全局清单里没有它：列文件已经带着，不丢也不翻倍")
	assert_false(_Format.read_json(_Format.chunk_path(2, nb.x, nb.y)).is_empty(),
		"内存里的已修改列也写进槽 2")
	assert_eq(_Format.read_json(_Format.chunk_path(2, 0, 0, &"nether")).get("probe", ""), "nether",
		"其它层的列文件原样复制过去")
	assert_eq(_embedded_count(x1), 1, "自己的槽不动")
	assert_eq(Mc.game._current_slot, 1, "存到别的槽后当前槽不切换")
	DirAccess.remove_absolute(orphan_src)
	DirAccess.remove_absolute(_Format.tmp_path(_Format.chunk_path(2, 5, 6)))
	await Mc.game.end_world(false)
	Mc.game._current_slot = 2
	assert_true(Mc.save.load(2), "从槽 2 读档")
	var xcol = Mc.world._column_at(base)
	assert_not_null(xcol, "从槽 2 读档后 X 列在")
	if xcol != null:
		_flush_loaded_entities(base)
		assert_eq(_marked_items(), 1, "从槽 2 进世界：记号掉落物恰好 1 个")
	assert_eq(Mc.world.get_block(p).def_id, &"minecraft:stone", "X 的改动在")
	assert_eq(Mc.world.get_block(p2).def_id, &"minecraft:stone", "东邻列的改动也在")

func test_save_to_a_blocked_slot_fails_and_keeps_own_slot_readable() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	var p := _edit_above_spawn()
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "第一次整存（写回自己的槽）")
	DirAccess.make_dir_recursive_absolute("user://mc/")
	var blocker := FileAccess.open("user://mc/slot2", FileAccess.WRITE)
	assert_not_null(blocker, "前置：槽 2 的路径上放一个普通文件，槽目录建不出来")
	if blocker != null:
		blocker.store_string("block")
		blocker.close()
	var saved: Array = []
	var sub: int = Mc.events.on(&"save_saved", func(slot: int) -> void: saved.append(slot))
	var failed: Array = []
	var fsub: int = Mc.events.on(&"mc:save_failed", func(slot: int, kind: StringName) -> void:
		failed.append([slot, kind]))
	ok = await Mc.save.save(2)
	Mc.events.off(sub)
	Mc.events.off(fsub)
	assert_push_error("列文件复制失败", "复制失败有错误日志")
	assert_push_error("写盘失败", "列与 meta 写不进也有错误日志")
	assert_false(ok, "目标槽建不出来：整存返回 false")
	assert_eq(saved, [], "失败不发 save_saved")
	assert_eq(failed, [[2, &"save"]], "失败发 mc:save_failed [2, save]")
	await Mc.game.end_world(false)
	DirAccess.remove_absolute("user://mc/slot2")
	Mc.game._current_slot = 1
	assert_true(Mc.save.load(1), "自己的槽照常能读")
	assert_eq(Mc.world.get_block(p).def_id, &"minecraft:stone", "自己的槽里的改动还在")
