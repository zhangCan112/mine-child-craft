extends GutTest

const _Bridge := preload("res://mc_engine/internal/mesh_gen_bridge.gd")
const _Streamer := preload("res://mc_engine/internal/streamer.gd")
const _Scheduler := preload("res://mc_engine/internal/frame_scheduler.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")
const _Fake := preload("res://tests/unit/fixtures/fake_mesh_bridge.gd")
const _Extra := preload("res://tests/unit/fixtures/recording_generator.gd")
const _Fixture := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")

const PACK: StringName = &"selfcheck_fixture"
const REQ := Vector2i(4, -3)

var _fake = null
var _streamer = null
var _prev_streamer = null

func before_each() -> void:
	_WorldReset.reset_all(self)
	_Fixture.register()
	Mc.world._begin_pack(PACK)

func after_each() -> void:
	if _fake != null and is_instance_valid(_fake):
		_fake.free()
	_fake = null
	_teardown_streamer()
	Mc.world._columns.clear()
	Mc.world._rollback(PACK)
	Mc.world._gen_warned.clear()
	Mc.world._generating_on = false
	_WorldReset.reset_all(self)
	_Fixture.rollback()

func test_gen_applicable_requires_exact_quartet() -> void:
	assert_true(_Bridge.gen_applicable(_quartet()), "恰为规范四件套 → true")
	var shuffled: Array = _quartet()
	shuffled.reverse()
	assert_true(_Bridge.gen_applicable(shuffled), "与注册顺序无关")
	var more: Array = _quartet()
	more.append(_Extra.new())
	assert_false(_Bridge.gen_applicable(more), "多一个生成器 → false")
	var fewer: Array = _quartet()
	fewer.pop_back()
	assert_false(_Bridge.gen_applicable(fewer), "少一个生成器 → false")
	var dup: Array = _quartet()
	dup[3] = _GenTerrain.new()
	assert_false(_Bridge.gen_applicable(dup), "数量相同但有重复 → false")
	assert_false(_Bridge.gen_applicable([]), "零生成器 → false")

func test_applicable_quartet_passes_and_commits() -> void:
	_register_quartet()
	var fake = _install_fake()
	assert_false(bool(fake.stats.gen_applicable), "stats.gen_applicable 缺省 false")
	var res: Variant = fake.exec("gen", {"cx": REQ.x, "cz": REQ.y})
	assert_eq(res, _Streamer.HANDLED, "返回 Streamer.HANDLED")
	assert_true(bool(fake.stats.gen_applicable), "gen_applicable true")
	assert_true(bool(fake.stats.gen_ok), "gen_ok true")
	assert_true(bool(fake.stats.mesh_ok), "mesh_ok true")
	assert_true(bool(fake.stats.parity_ok), "parity_ok true")
	assert_false(bool(fake._dead.gen), "gen 未判死")
	assert_false(bool(fake._dead.mesh), "mesh 未判死")
	assert_eq(int(fake.stats.fallbacks.gen), 0, "fallbacks.gen 0")
	assert_eq(int(fake.stats.fallbacks.mesh), 0, "fallbacks.mesh 0")
	assert_eq(int(fake.stats.fallbacks.slow), 0, "fallbacks.slow 0")
	assert_eq(int(fake.gen_calls), 1, "JS gen 恰调用一次")
	assert_eq(int(fake.scan_calls), 1, "JS scan 恰调用一次")
	assert_eq(Mc.world._columns.size(), 9, "自检生成 3×3")
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			var c := REQ + Vector2i(dx, dz)
			assert_true(Mc.world.is_loaded(c), "列 %s 已生成" % c)
			assert_true(_streamer._gen_frame.has(c), "列 %s 已提交" % c)
			assert_gte(int(Mc.world._column_at(c).state), _Column._LIT, "列 %s 提交后 ≥ LIT" % c)
	assert_false(bool(fake._dead.gen), "自检通过后 gen 仍存活：后续 gen 继续走 JS 批")

func test_extra_generator_skips_gen_selfcheck() -> void:
	_register_quartet()
	var extra: RefCounted = _Extra.new()
	Mc.world.register_generator(extra)
	var fake = _install_fake()
	var res: Variant = fake.exec("gen", {"cx": REQ.x, "cz": REQ.y})
	assert_eq(res, _Streamer.HANDLED, "返回 Streamer.HANDLED")
	assert_false(bool(fake.stats.gen_applicable), "gen_applicable false")
	assert_true(bool(fake.stats.mesh_ok), "mesh 自检照常通过")
	assert_true(bool(fake.stats.parity_ok), "parity_ok = mesh_ok（gen 不适用，非失败）")
	assert_false(bool(fake.stats.gen_ok), "gen_ok 保持 false（未校验）")
	assert_true(bool(fake._dead.gen), "_dead.gen true")
	assert_false(bool(fake._dead.mesh), "_dead.mesh false")
	assert_eq(int(fake.stats.fallbacks.gen), 0, "不记 gen 回落")
	assert_eq(int(fake.stats.fallbacks.mesh), 0, "fallbacks.mesh 0")
	assert_eq(int(fake.gen_calls), 0, "JS gen 从未被调用")
	assert_eq(int(fake.scan_calls), 1, "JS scan 仍自检一次")
	assert_eq(Mc.world._columns.size(), 1, "只生成被请求的列，不做 3×3")
	assert_true(Mc.world.is_loaded(REQ), "请求列已由 GDScript 生成")
	assert_true(_streamer._gen_frame.has(REQ), "请求列已提交")
	assert_gte(int(Mc.world._column_at(REQ).state), _Column._LIT, "请求列提交后 ≥ LIT")
	assert_gt(int(extra.get_meta(&"writes", 0)), 0, "额外生成器经 GDScript 路径执行")
	assert_eq(Mc.world.get_block(Vector3i(REQ.x * 16, _Topology._MIN_Y, REQ.y * 16)).def_id,
		&"minecraft:bedrock", "请求列内容来自 GDScript 生成")
	assert_null(fake.exec("gen", {"cx": REQ.x + 1, "cz": REQ.y}), "gen 已死：后续 gen 返回 null 回落 GDScript")

func test_wrong_mesh_kills_only_mesh() -> void:
	_register_quartet()
	var fake = _install_fake()
	fake.wrong_mesh = true
	var res: Variant = fake.exec("gen", {"cx": REQ.x, "cz": REQ.y})
	assert_eq(res, _Streamer.HANDLED, "返回 Streamer.HANDLED")
	assert_true(bool(fake.stats.gen_applicable), "gen_applicable true")
	assert_true(bool(fake.stats.gen_ok), "gen_ok true")
	assert_false(bool(fake.stats.mesh_ok), "mesh_ok false")
	assert_false(bool(fake.stats.parity_ok), "parity_ok false")
	assert_false(bool(fake._dead.gen), "只杀 mesh：gen 存活")
	assert_true(bool(fake._dead.mesh), "_dead.mesh true")
	assert_eq(int(fake.stats.fallbacks.mesh), 1, "fallbacks.mesh 1")
	assert_eq(int(fake.stats.fallbacks.gen), 0, "fallbacks.gen 0")
	assert_eq(Mc.world._columns.size(), 9, "gen 自检照常提交 3×3")
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			assert_true(_streamer._gen_frame.has(REQ + Vector2i(dx, dz)), "列 (%d,%d) 已提交" % [dx, dz])

func test_not_applicable_with_wrong_mesh_still_commits_requested() -> void:
	_register_quartet()
	Mc.world.register_generator(_Extra.new())
	var fake = _install_fake()
	fake.wrong_mesh = true
	var res: Variant = fake.exec("gen", {"cx": REQ.x, "cz": REQ.y})
	assert_eq(res, _Streamer.HANDLED, "返回 Streamer.HANDLED")
	assert_false(bool(fake.stats.gen_applicable), "gen_applicable false")
	assert_false(bool(fake.stats.parity_ok), "parity_ok false（mesh 失败）")
	assert_true(bool(fake._dead.gen), "_dead.gen true")
	assert_true(bool(fake._dead.mesh), "_dead.mesh true")
	assert_eq(int(fake.stats.fallbacks.mesh), 1, "fallbacks.mesh 1")
	assert_eq(int(fake.stats.fallbacks.gen), 0, "fallbacks.gen 0")
	assert_eq(int(fake.gen_calls), 0, "JS gen 从未被调用")
	assert_eq(Mc.world._columns.size(), 1, "只生成被请求的列")
	assert_true(_streamer._gen_frame.has(REQ), "请求列已提交")

func test_fake_swap_restores_world_streamer() -> void:
	var before = Mc.world._streamer
	var sentinel: Node = _Streamer.new()
	Mc.world._streamer = sentinel
	_install_fake()
	assert_ne(Mc.world._streamer, sentinel, "装假桥期间世界流式器换成测试用的")
	_teardown_streamer()
	assert_eq(Mc.world._streamer, sentinel, "卸载后还原成装入前的世界流式器")
	_teardown_streamer()
	assert_eq(Mc.world._streamer, sentinel, "没装过的卸载不动世界流式器")
	Mc.world._streamer = before
	sentinel.free()

func _quartet() -> Array:
	return [_GenTerrain.new(), _GenWater.new(), _GenCoal.new(), _GenTrees.new()]

func _register_quartet() -> void:
	for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(sc.new())

func _install_fake():
	_prev_streamer = Mc.world._streamer
	_streamer = _Streamer.new()
	_streamer.attach(Mc.world, _Scheduler.new())
	Mc.world._streamer = _streamer
	Mc.world._set_seed(1)
	_fake = _Fake.new()
	_fake.setup(Mc.world)
	_fake._js_ready = true
	return _fake

func _teardown_streamer() -> void:
	if _streamer == null:
		return
	if is_instance_valid(_streamer):
		_streamer.teardown()
		var sched = _streamer._sched
		if sched != null and is_instance_valid(sched):
			sched.free()
		_streamer.free()
	_streamer = null
	Mc.world._streamer = _prev_streamer
	_prev_streamer = null
