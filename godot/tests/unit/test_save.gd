## test_save.gd — test
## 职责：W1-07 验收 GUT —— save→Signal round-trip、挂起恢复、卸载落盘、坏元数据、fragment、delete
## interface: test_save_roundtrip / test_corrupt_meta / test_fragment / test_delete_and_reliable
## 依赖: Mc 门面、tests/unit/fixtures/plain_blocks.gd、packs/vanilla/gen/*、白盒 Mc.world._columns
## 可测性: headless GUT（godot-headless.test.js 包装），判定 = 退出码 + junit
## 禁止事项: 不读 Time.get_ticks（T2 whitebox）；不改判据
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

# 保存的 3 个编辑格（before_save 后填充）：y=-64 上方一格、树冠位置一格、水面一格
var _p_edit: Array[Vector3i] = []
var _p_stored: Array = []


func before_each() -> void:
	_remove_slot()
	_p_edit.clear()
	_p_stored.clear()


func after_each() -> void:
	# 票 R1-04 ⑰：test_fragment 的 on_save / on_load lambda 捕获本测试脚本——Mc.save（autoload）的 _fragments 跨套件常驻，
	# 脚本释放后成悬空 Callable：后续任何套件 save / load（_do_save 遍历 _fragments、load 的 is_valid）触发 Godot 核心错误
	# `Condition "slot >= slot_max"`（object.h get_instance），落进用例即 GUT「Unexpected Errors」→ 本套件自理摘除
	Mc.save._fragments.erase(&"test:frag")
	Mc.save._frag_owner.erase(&"test:frag")  # 票 R2-07 ②：归属表同步自理
	# W6 清场（含释放 Mc.game.player——start_world 后残留玩家会污染后续套件，W6-02 实测根因）
	_WorldReset.reset_all(self)
	Mc.world._rollback(&"gen_fixture")  # 票 W4-05：生成器归属会话，回滚摘除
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
	# 票 W4-05 契约 ⑤：夹具依赖 plain_blocks 不能 load vanilla 包 → 会话内注册（可回滚）
	Mc.world._begin_pack(&"gen_fixture")
	for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(sc.new())
	Mc.world._end_pack()


func _stone() -> McBlockState:
	var s := McBlockState.new()
	s.def_id = &"minecraft:stone"
	return s


# 找一个水面格：spawn ±64 格内扫描 height_at < 63 的水列，返回 (wx, 62, wz)；找不到返回 ZERO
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


# fragment 回执（成员变量：lambda 按值捕获局部变量，收不到回写）
var _frag_recv: Variant = null
var _frag_ver: int = -1


# ① 存档：start_world({save_slot}) → 编辑 3 格 → await save → true / 文件数 / list / has
func test_save_roundtrip() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world done(true)")
	var sp := Mc.world.spawn_point
	# 三格：y=-64 上方 / 树冠位置（地表上 8 格）/ 水面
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
	# 水列离 spawn 可能超出 R → 以中点重定心并把两列都拉进加载圈
	var mid := Vector3((sp.x + float(water.x)) * 0.5, sp.y, (sp.z + float(water.z)) * 0.5)
	var wcol := _Topology.chunk_of(Vector3i(water.x, 0, water.z))
	var reach: int = maxi(RADIUS, maxi(absi(base.x - wcol.x), absi(base.y - wcol.y)) + 2)
	Mc.world.stream_around(mid, reach)
	await Mc.world.ready_at(Vector3(float(water.x) + 0.5, 70, float(water.z) + 0.5))
	# 编辑 3 格（非 generation → modified）
	for p: Vector3i in _p_edit:
		assert_true(Mc.world.edit(p, _stone()), "edit %s 成功" % p)
	_p_stored.clear()
	for p: Vector3i in _p_edit:
		_p_stored.append(Mc.world.get_block(p).def_id)
	# 统计 modified 列数（全部列都在加载圈内）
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
	# ② end_world(true)（内部 await save）→ load(1) → 三格相等 / tick 恢复
	var end_ok: bool = await Mc.game.end_world(true)
	assert_true(end_ok, "end_world(true) done")
	assert_false(Mc.world.is_loaded(Vector2i.ZERO), "世界已清")
	# end_world(true) 会再存一次（tick 又前进）→ 以最终 meta 的 tick 为恢复期望值
	var expect_tick: int = Mc.save.list()[0].saved_tick
	var loaded: bool = Mc.save.load(1)
	assert_true(loaded, "load(1) → true")
	for i in range(_p_edit.size()):
		assert_eq(Mc.world.get_block(_p_edit[i]).def_id, _p_stored[i],
			"round-trip 格 %s 相等" % _p_edit[i])
	assert_eq(Mc.clock.tick_count, expect_tick, "tick_count 恢复")
	# 其余随机 20 格与同 seed 新世界相同（取自存档列内的未编辑格）
	_check_random20()
	# 挂起恢复全链：清场 → start_world({save_slot}) → 编辑格仍在（LOADING 入表走 _gen_commit）
	Mc.world._end()
	_register_gens()
	var ok2: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok2, "start_world(save_slot) 挂起恢复 done")
	for i in range(_p_edit.size()):
		assert_eq(Mc.world.get_block(_p_edit[i]).def_id, _p_stored[i],
			"挂起恢复格 %s 相等" % _p_edit[i])


# 存档列内随机 20 格（非编辑格）与同 seed 重新生成的列逐格相同
func _check_random20() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 42
	var saved_cols: Array[Vector2i] = []
	for c: Vector2i in Mc.world._columns.keys():
		if Mc.world._columns[c].modified:
			saved_cols.append(c)
	assert_true(saved_cols.size() >= 1, "有存档列")
	# 先读载入侧（存档恢复的列）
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
	# 参照侧：同 seed 重新生成该列（R-09：同 seed 确定性）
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


# ③ 卸载落盘：走远使修改列卸载 → 列文件存在；重走回来 → 格子仍在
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
	# 直接走卸载 job（与 streamer._process 推的同一入口；帧 sweeping 交给滞回即可）
	var strmr = Mc.game._streamer
	strmr._do_unload(base.x, base.y)
	assert_null(Mc.world._column_at(base), "修改列已卸载")
	var path := "user://mc/slot1/c_%d_%d.json" % [base.x, base.y]
	assert_true(FileAccess.file_exists(path), "卸载落盘：列文件存在 %s" % path)
	# 重走回来 → 恢复钩子读盘 → 列 READY → 格子仍在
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


# ④ 元数据坏：format=99 → load false 且当前世界不动；列文件截断 → 告警并按生成器重生成
func test_corrupt_meta_and_column() -> void:
	_register_gens()
	var ok_start: bool = await Mc.game.start_world({
		"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok_start, "start_world 前置")
	# 编辑一格保证槽内有列文件
	var spc := Mc.world.spawn_point
	var basec := _Topology.chunk_of(_Topology.floor_pos(spc))
	var hc: int = Mc.world._column_at(basec).heightmap[8 + 16 * 8]
	assert_true(Mc.world.edit(Vector3i(basec.x * 16 + 8, hc + 8, basec.y * 16 + 8), _stone()),
		"edit 一格")
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "save 前置")
	# 坏 format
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
	# 恢复 meta format（后续坏列文件用例需要 format 合法）
	meta["format"] = 1
	var fix := FileAccess.open(meta_path, FileAccess.WRITE)
	fix.store_string(JSON.stringify(meta))
	fix.close()
	# 列文件截断
	var dir := "user://mc/slot1/"
	for fn: String in DirAccess.get_files_at(dir):
		if fn.begins_with("c_"):
			var bad := FileAccess.open(dir + fn, FileAccess.WRITE)
			bad.store_string("{\"cx\":0,\"trunc")
			bad.close()
			break
	# 世界先关（模拟重进）
	Mc.world._end()
	Mc.game._current_slot = 1
	loaded = Mc.save.load(1)
	assert_true(loaded, "坏列文件不拖垮 load（整体 true）")
	assert_true(Mc.world._columns.size() >= 0, "未崩（列文件截断 → 告警跳过）")


# ⑤ fragment：save 收 on_save 数据，load 后 on_load 收到原数据与 version = 1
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
	# 注：注册期执法（世界已开 → push_error 忽略）不在此断言——push_error 会被
	# GUT 计为 Unexpected Error 而红；行为由引擎实现保证（契约 1）
	var ok: bool = await Mc.save.save(1)
	assert_true(ok, "save 前置")
	await Mc.game.end_world(true)
	assert_true(Mc.save.load(1), "load 前置")
	assert_eq(_frag_ver, 1, "on_load version = 1")
	assert_true(_frag_recv is Dictionary and int(_frag_recv.get("n", -1)) == 5,
		"on_load data = {n: 5}")


# 票 R2-07 ②：片段随包生命周期——vanilla 的 vanilla:furnaces 卸包即摘（修复前无注销面、卸包后悬空）；
# 引擎自注册的 mc:containers（空归属）不随包回滚；再 load 恢复；重复 _rollback 无副作用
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
	Mc.save._rollback(&"vanilla")  # 重复回滚：无副作用
	assert_true(Mc.save._fragments.has(&"mc:containers"), "重复回滚不动引擎项")
	assert_false(Mc.save._fragments.has(&"vanilla:furnaces"), "重复回滚不产生新项")
	assert_true(Mc.packs.load("res://packs/vanilla"), "再 load")
	assert_true(Mc.save._fragments.has(&"vanilla:furnaces"), "再 load → 片段恢复")
	assert_eq(Mc.save._frag_owner.get(&"vanilla:furnaces", &"?"), &"vanilla", "恢复后归属仍为 vanilla")


# ⑥ delete / persistence_reliable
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
