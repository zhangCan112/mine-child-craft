extends GutTest

const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")
const _Fixture := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")
const _LightEngine := preload("res://mc_engine/internal/light_engine.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

const PACK: StringName = &"m2_li"
const TORCH: StringName = &"test:torch"
const WALL: StringName = &"test:wall"
const SLAB: StringName = &"test:slab"
const SOFT: StringName = &"test:soft"
const MOB: StringName = &"test:mli_zombie"
const RADIUS: int = 2
const BOX: int = 14

var _rules: Dictionary = {}
var _rule_handle: int = -1

func before_each() -> void:
	_register_defs()
	_rules = {}
	if _rule_handle < 0:
		_rule_handle = Mc.hooks.set_hook(&"rule", _rule_hook)

func after_each() -> void:
	if _rule_handle >= 0:
		Mc.hooks.reset(_rule_handle)
		_rule_handle = -1
	_rules = {}
	if Mc.entities._visual_cache.has(MOB):
		var tpl: Node = Mc.entities._visual_cache[MOB]
		Mc.entities._visual_cache.erase(MOB)
		if tpl != null and is_instance_valid(tpl):
			tpl.free()
	_WorldReset.reset_all(self)
	Mc.world._rollback(&"gen_fixture")
	_Fixture.rollback()
	if Mc.blocks.has(TORCH):
		Mc.blocks._rollback(PACK)
	Mc.entities._rollback(PACK)
	for err in get_errors():
		err.handled = true

func _rule_hook(name: StringName, default: Variant) -> Variant:
	return _rules.get(name, default)

func _placeholder() -> PackedScene:
	var root := Node3D.new()
	root.name = "visual"
	root.set_meta(&"geo_json", "res://packs/vanilla/models/geo/zombie.json")
	root.set_meta(&"anim_json", "res://packs/vanilla/models/anim/zombie.json")
	root.set_meta(&"texture", "res://packs/vanilla/textures/entity/zombie/zombie.png")
	var ps := PackedScene.new()
	assert_eq(ps.pack(root), OK, "占位薄壳打包")
	root.free()
	return ps

func _register_defs() -> void:
	if Mc.blocks.has(TORCH) and Mc.entities._defs.has(MOB):
		return
	Mc.packs._loading_id = PACK
	Mc.packs._begin_pack(PACK)
	var torch := McBlockDef.new()
	torch.id = TORCH
	torch.light_opacity = 0
	torch.light_emission = 14
	torch.support = &"floor"
	var wall := McBlockDef.new()
	wall.id = WALL
	var slab := McBlockDef.new()
	slab.id = SLAB
	slab.hitbox = "slab"
	var soft := McBlockDef.new()
	soft.id = SOFT
	soft.light_opacity = 1
	Mc.blocks.register(torch)
	Mc.blocks.register(wall)
	Mc.blocks.register(slab)
	Mc.blocks.register(soft)
	var d := McEntityDef.new()
	d.id = MOB
	d.kind = &"mob"
	d.physics_kind = &"character"
	d.category = &"hostile"
	d.max_health = 10
	d.move_speed = 0.5
	d.follow_range = 16
	d.hitbox = Vector2(0.6, 1.9)
	d.visual = _placeholder()
	Mc.entities.register(d)
	Mc.packs._end_pack(PACK, true)
	Mc.packs._loading_id = &""

func _st(id: StringName) -> McBlockState:
	return Mc.blocks.state(id)

func _air() -> McBlockState:
	return McBlockState.new()

func _put(p: Vector3i, id: StringName) -> bool:
	return Mc.world.edit(p, _st(id), &"player_place")

func _dig(p: Vector3i) -> bool:
	return Mc.world.edit(p, _air(), &"player_break")

func _fill_box(a: Vector3i, b: Vector3i, id: StringName) -> void:
	for x in range(mini(a.x, b.x), maxi(a.x, b.x) + 1):
		for y in range(mini(a.y, b.y), maxi(a.y, b.y) + 1):
			for z in range(mini(a.z, b.z), maxi(a.z, b.z) + 1):
				var p := Vector3i(x, y, z)
				if id == &"":
					_dig(p)
				else:
					_put(p, id)

func _build_room(o: Vector3i) -> void:
	_fill_box(o, o + Vector3i(8, 6, 8), WALL)
	_fill_box(o + Vector3i(1, 1, 1), o + Vector3i(7, 5, 7), &"")

func _flat_patch(base: Vector3i, n: int) -> void:
	for x in range(base.x, base.x + n):
		for z in range(base.z, base.z + n):
			for y in range(base.y, base.y + 13):
				if not Mc.world.get_block(Vector3i(x, y, z)).is_air():
					_dig(Vector3i(x, y, z))
			_put(Vector3i(x, base.y - 1, z), WALL)

func _start_world() -> void:
	_Fixture.register()
	Mc.world._end()
	Mc.world._rollback(&"gen_fixture")
	Mc.world._begin_pack(&"gen_fixture")
	for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(sc.new())
	Mc.world._end_pack()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	assert_true(ok, "start_world 前置")
	Mc.game._scheduler.set_budget_usec(10_000_000)

func _wait_drain() -> void:
	var calm: int = 0
	var last_tick: int = -1
	for f in range(3000):
		await get_tree().physics_frame
		await get_tree().process_frame
		if Mc.clock.tick_count == last_tick:
			continue
		last_tick = Mc.clock.tick_count
		var updates = Mc.world._block_updates
		if Mc.game._scheduler.pending() == 0 and Mc.world._pending_edits.is_empty() \
				and Mc.clock._scheduled.is_empty() and updates._queue.is_empty() and updates._deferred.is_empty():
			calm += 1
			if calm >= 3:
				return
		else:
			calm = 0

func _normalize() -> void:
	var cols: Array = []
	for c: Vector2i in Mc.world._columns.keys():
		cols.append(c)
	for c: Vector2i in cols:
		var col = Mc.world._column_at(c)
		if col != null:
			Mc.world._recompute_heightmap(col)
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

func _capture_box(center: Vector3i, r: int, read: Callable) -> Dictionary:
	var got: Dictionary = {}
	for dx in range(-r, r + 1):
		for dy in range(-r, r + 1):
			for dz in range(-r, r + 1):
				var p: Vector3i = center + Vector3i(dx, dy, dz)
				if _Topology.in_world(p.y):
					got[p] = read.call(p)
	return got

func _assert_matches(got: Dictionary, read: Callable, tag: String) -> void:
	var diff: Array = []
	for p: Vector3i in got.keys():
		if got[p] != read.call(p):
			diff.append(p)
	assert_eq(diff.size(), 0, "%s 与从零重算逐格一致（偏差 %s）" % [tag, str(diff.slice(0, 8))])

func _first_mat(v: Node3D) -> StandardMaterial3D:
	var mi := v.find_children("*", "MeshInstance3D", true, false)
	if mi.is_empty():
		return null
	return (mi[0] as MeshInstance3D).material_override as StandardMaterial3D

func test_incremental_add_matches_recompute() -> void:
	await _start_world()
	var col = Mc.world._column_at(Vector2i.ZERO)
	var h: int = col.heightmap[5 + 16 * 5]
	var r := Vector3i(3, h + 8, 3)
	_build_room(r)
	_put(r + Vector3i(4, 1, 4), TORCH)
	await _wait_drain()
	var t2 := r + Vector3i(2, 1, 6)
	var inc_us: Array = []
	var full_us: Array = []
	var ch: Dictionary = {}
	for i in range(5):
		assert_true(_put(t2, TORCH), "已点亮房间放第二支火把（第 %d 次）" % (i + 1))
		var t0 := Time.get_ticks_usec()
		ch = _LightEngine.relight(Mc.world, Vector2i.ZERO, [], true)
		var t1 := Time.get_ticks_usec()
		var t4 := Time.get_ticks_usec()
		_LightEngine.block_apply(Mc.world, Vector2i.ZERO)
		var t5 := Time.get_ticks_usec()
		inc_us.append(t1 - t0)
		full_us.append(t5 - t4)
		if i < 4:
			assert_true(_dig(t2), "拆掉第二支火把（第 %d 次）" % (i + 1))
			_LightEngine.relight(Mc.world, Vector2i.ZERO, [], true)
	var inc_min: int = inc_us.min()
	var full_min: int = full_us.min()
	print("M2-02 实测：增量加光 relight %d µs（变化区段 %d；5 次 %s，取最小）" % [inc_min, ch.size(), str(inc_us)])
	print("M2-02 实测：整列重算 block_apply %d µs（增量 %d µs，比值 %.3f；5 次 %s，取最小）" % [full_min, inc_min,
		float(inc_min) / float(full_min), str(full_us)])
	await _wait_drain()
	var got := _capture_box(t2, BOX, func(p: Vector3i) -> int:
		return Mc.world.get_block_light(p))
	_normalize()
	_assert_matches(got, func(p: Vector3i) -> int:
		return Mc.world.get_block_light(p), "增量加光 14 格盒")
	assert_gt(got[t2 + Vector3i(1, 0, 0)], 0, "新火把邻格亮度 > 0")
	assert_true(inc_min * 5 <= full_min, "增量路径耗时 ≤ 整列重算 1/5（各取 5 次最小）")
	await Mc.game.end_world(false)

func test_incremental_remove_matches_recompute() -> void:
	await _start_world()
	var col = Mc.world._column_at(Vector2i.ZERO)
	var h: int = col.heightmap[5 + 16 * 5]
	var r := Vector3i(3, h + 8, 3)
	_build_room(r)
	var tp := r + Vector3i(4, 1, 4)
	_put(tp, TORCH)
	await _wait_drain()
	assert_gt(Mc.world.get_block_light(tp + Vector3i(3, 0, 0)), 0, "拆前房间已亮")
	assert_true(_dig(tp), "拆掉火把")
	var t0 := Time.get_ticks_usec()
	var ch: Dictionary = _LightEngine.relight(Mc.world, Vector2i.ZERO, [], true)
	var t1 := Time.get_ticks_usec()
	print("M2-02 实测：增量减光 relight %d µs（变化区段 %d）" % [t1 - t0, ch.size()])
	await _wait_drain()
	var got := _capture_box(tp, BOX, func(p: Vector3i) -> int:
		return Mc.world.get_block_light(p))
	_normalize()
	_assert_matches(got, func(p: Vector3i) -> int:
		return Mc.world.get_block_light(p), "增量减光 14 格盒")
	assert_eq(got[tp], 0, "火把格归 0")
	assert_eq(got[tp + Vector3i(7, 0, 0)], 0, "原照亮区 7 格外归 0")
	await Mc.game.end_world(false)

func test_sky_reclaim_roof() -> void:
	await _start_world()
	var col = Mc.world._column_at(Vector2i.ZERO)
	var h: int = col.heightmap[8 + 16 * 8]
	_flat_patch(Vector3i(6, h, 6), 7)
	_dig(Vector3i(8, h - 1, 8))
	await _wait_drain()
	assert_eq(Mc.world.get_sky_light(Vector3i(8, h - 1, 8)), 15, "盖板前坑内 15")
	for dx in range(-2, 3):
		for dz in range(-2, 3):
			assert_true(_put(Vector3i(8 + dx, h, 8 + dz), WALL), "加盖 5×5 石板")
	await _wait_drain()
	assert_eq(Mc.world.get_sky_light(Vector3i(8, h, 8)), 0, "石板格归 0")
	assert_eq(Mc.world.get_sky_light(Vector3i(8, h - 1, 8)), 0, "板下坑内归 0")
	for d in [Vector3i(3, 0, 0), Vector3i(-3, 0, 0), Vector3i(0, 0, 3), Vector3i(0, 0, -3)]:
		assert_eq(Mc.world.get_sky_light(Vector3i(8, h, 8) + d), 15, "板缘外一圈不受影响")
	var got := _capture_box(Vector3i(8, h, 8), 6, func(p: Vector3i) -> int:
		return Mc.world.get_sky_light(p))
	_normalize()
	_assert_matches(got, func(p: Vector3i) -> int:
		return Mc.world.get_sky_light(p), "加盖后天光")
	for dx in range(-2, 3):
		for dz in range(-2, 3):
			_dig(Vector3i(8 + dx, h, 8 + dz))
	await _wait_drain()
	assert_eq(Mc.world.get_sky_light(Vector3i(8, h, 8)), 15, "拆板后石板位恢复 15")
	assert_eq(Mc.world.get_sky_light(Vector3i(8, h - 1, 8)), 15, "拆板后板下恢复 15")
	var got2 := _capture_box(Vector3i(8, h, 8), 6, func(p: Vector3i) -> int:
		return Mc.world.get_sky_light(p))
	_normalize()
	_assert_matches(got2, func(p: Vector3i) -> int:
		return Mc.world.get_sky_light(p), "拆板后天光")
	await Mc.game.end_world(false)

func test_cross_chunk_place_no_overbright() -> void:
	await _start_world()
	var col = Mc.world._column_at(Vector2i.ZERO)
	var h: int = col.heightmap[8 + 16 * 8]
	_flat_patch(Vector3i(12, h, 4), 9)
	await _wait_drain()
	for dx in range(-2, 3):
		for dz in range(-2, 3):
			assert_true(_put(Vector3i(16 + dx, h + 1, 8 + dz), WALL), "跨区块边界盖板")
	await _wait_drain()
	var got := _capture_box(Vector3i(16, h, 8), 5, func(p: Vector3i) -> int:
		return Mc.world.get_sky_light(p))
	_normalize()
	var over: Array = []
	var under: Array = []
	for p: Vector3i in got.keys():
		if got[p] > Mc.world.get_sky_light(p):
			over.append(p)
		elif got[p] < Mc.world.get_sky_light(p):
			under.append(p)
	print("M2-02 实测：跨区块盖板偏亮 %d 格 / 偏暗 %d 格" % [over.size(), under.size()])
	assert_eq(over.size(), 0, "R3-09 已知限制：跨区块放置偏亮格数 = 0")
	await Mc.game.end_world(false)

func test_opacity_dir_contract() -> void:
	var soft := _st(SOFT)
	var wall := _st(WALL)
	var slab := _st(SLAB)
	for di in range(6):
		assert_eq(_LightEngine.opacity_dir(soft, di), _LightEngine.opacity(soft),
			"低不透明方块 opacity_dir = opacity")
		assert_eq(_LightEngine.opacity_dir(wall, di), 15, "全挡满块恒 15")
	_rules[&"opacity_partial"] = {String(SLAB): [15, 15, 15, 15, 15, 1]}
	for di in range(5):
		assert_eq(_LightEngine.opacity_dir(slab, di), 15, "rule 表外方向保持 15")
	assert_eq(_LightEngine.opacity_dir(slab, 5), 1, "rule 表命中方向生效")
	_rules[&"opacity_partial"] = {}
	assert_eq(_LightEngine.opacity_dir(slab, 5), 15, "空表缺省回 15（旧行为）")
	_rules[&"opacity_partial"] = {String(SLAB): [15, 15, 15, 1, 15, 15]}
	var c := _Column.new(0, 0)
	c.state = _Column._GENERATED
	c.ensure_section(4)
	c.ensure_section(5)
	c.set_block(Vector3i(4, 16, 4), _st(SLAB))
	Mc.world._put_column(Vector2i.ZERO, c)
	_LightEngine.sky_apply(c)
	assert_eq(_sky_at(c, 4, 17, 4), 15, "板上 15")
	assert_eq(_sky_at(c, 4, 15, 4), 14, "dir3 = 1 → 板下 14")
	_rules[&"opacity_partial"] = {}
	_LightEngine.sky_apply(c)
	assert_eq(_sky_at(c, 4, 15, 4), 0, "无 rule 表 → 板下 0（旧行为）")

func _sky_at(col: _Column, x: int, wy: int, z: int) -> int:
	var sec = col.section_at((wy + 64) >> 4)
	assert_not_null(sec, "区段应存在（wy=%d）" % wy)
	var i: int = x + 16 * (z + 16 * ((wy + 64) & 15))
	return sec.sky[i]

func test_entity_voxel_light_and_flash() -> void:
	_rules[&"entity_light_interval_ticks"] = 1
	_rules[&"entity_light_min"] = 0.08
	_rules[&"hurt_flash_ticks"] = 5
	await _start_world()
	var col = Mc.world._column_at(Vector2i.ZERO)
	var h: int = col.heightmap[5 + 16 * 5]
	var r := Vector3i(3, h + 8, 3)
	_build_room(r)
	var t := r + Vector3i(4, 1, 4)
	assert_true(_put(t, TORCH), "封闭石屋内放火把")
	await _wait_drain()
	var mp := r + Vector3i(6, 1, 4)
	var e: McEntity = Mc.entities.spawn(MOB, Vector3(mp.x + 0.5, mp.y + 0.1, mp.z + 0.5))
	assert_ne(e, null, "亮处僵尸已生成")
	if e == null:
		return
	e._tick_light()
	var m := _first_mat(e._visual)
	assert_true(m is StandardMaterial3D, "材质保持 StandardMaterial3D")
	var p := _Topology.floor_pos(e.global_position)
	var sl := Mc.world.get_sky_light(p)
	var bl := Mc.world.get_block_light(p)
	assert_eq(sl, 0, "封闭石屋内天光 0")
	assert_gt(bl, 0, "封闭石屋内块光 > 0")
	var want := maxf(0.08, float(bl) / 15.0)
	assert_almost_eq(m.albedo_color.r, want, 0.01, "亮处 albedo.r ≈ 块光/15")
	assert_almost_eq(m.albedo_color.g, want, 0.01, "亮处 albedo.g ≈ 块光/15")
	e.damage(1, {})
	assert_almost_eq(m.albedo_color.r, want, 0.01, "闪红时 r 不变")
	assert_true(m.albedo_color.g < want - 0.2, "受伤闪红 g 减半语义保留")
	var bx := Vector3i(20, h, 8)
	_fill_box(bx + Vector3i(-1, -1, -1), bx + Vector3i(1, 2, 1), WALL)
	_fill_box(bx, bx + Vector3i(0, 1, 0), &"")
	await _wait_drain()
	assert_eq(Mc.world.get_block_light(bx), 0, "暗盒块光 0")
	assert_eq(Mc.world.get_sky_light(bx), 0, "暗盒天光 0")
	var e2: McEntity = Mc.entities.spawn(MOB, Vector3(bx.x + 0.5, bx.y + 0.1, bx.z + 0.5))
	assert_ne(e2, null, "暗处僵尸已生成")
	if e2 == null:
		return
	e2._tick_light()
	var m2 := _first_mat(e2._visual)
	assert_almost_eq(m2.albedo_color.r, 0.08, 0.01, "黑暗中 albedo ≈ entity_light_min")
	await Mc.game.end_world(false)

func test_edit_sequence_deterministic() -> void:
	var s1 := await _run_sequence()
	var s2 := await _run_sequence()
	assert_eq(s1, s2, "同一编辑序列两次运行光照逐字节相同")

func _run_sequence() -> PackedByteArray:
	await _start_world()
	var col = Mc.world._column_at(Vector2i.ZERO)
	var h: int = col.heightmap[5 + 16 * 5]
	var r := Vector3i(3, h + 8, 3)
	_build_room(r)
	_put(r + Vector3i(4, 2, 4), TORCH)
	_put(r + Vector3i(2, 2, 2), WALL)
	_put(r + Vector3i(6, 5, 6), WALL)
	_dig(r + Vector3i(6, 5, 6))
	_put(r + Vector3i(5, 1, 5), WALL)
	await _wait_drain()
	var out := PackedByteArray()
	var keys: Array = Mc.world._columns.keys()
	keys.sort()
	for k: Vector2i in keys:
		var ck = Mc.world._column_at(k)
		if ck == null:
			continue
		out.append_array(str(k).to_utf8_buffer())
		for sy in range(_Column._SECTION_COUNT):
			var sec = ck.section_at(sy)
			if sec == null:
				out.append(255)
				continue
			out.append(254)
			out.append_array(sec.sky)
			out.append_array(sec.block_light)
	await Mc.game.end_world(false)
	return out
