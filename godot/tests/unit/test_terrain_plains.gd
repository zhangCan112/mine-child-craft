extends GutTest

const _Fixture := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")

const _LOG: StringName = &"minecraft:oak_log"
const _LEAF: StringName = &"minecraft:oak_leaves"
const _WATER: StringName = &"minecraft:water"
const _BEDROCK: StringName = &"minecraft:bedrock"

class GenProbe extends McGenerator:
	var edit_self_res: bool = false
	var edit_nb_res: Array = []
	var fill_cross_n: int = -1
	func _init() -> void:
		stage = &"terrain"
		priority = -1
	func apply(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> void:
		var stone := Mc.blocks.state(&"minecraft:stone")
		edit_self_res = world.edit(Vector3i((chunk_pos.x << 4) + 5, 70, (chunk_pos.y << 4) + 5), stone, &"generation")
		var nb := Vector3i(((chunk_pos.x + 1) << 4), 70, chunk_pos.y << 4)
		edit_nb_res.append(world.edit(nb, stone, &"generation"))
		edit_nb_res.append(world.edit(nb, stone, &"generation"))
		fill_cross_n = world.fill(Vector3i((chunk_pos.x << 4) + 15, 70, chunk_pos.y << 4), Vector3i(2, 1, 1), stone)

func after_each() -> void:
	_Fixture.rollback()
	Mc.world._columns.clear()
	Mc.world._rollback(&"gen_fixture")
	Mc.world._rollback(&"gen_probe")
	Mc.world._gen_warned.clear()
	Mc.world._generating_on = false
	Mc.world._set_seed(0)

func _fresh_world(p_seed: int, with_generators: bool = true) -> void:
	Mc.world._columns.clear()
	Mc.world._rollback(&"gen_fixture")
	Mc.world._gen_warned.clear()
	Mc.world._generating_on = false
	Mc.world._set_seed(p_seed)
	if with_generators:
		Mc.world._begin_pack(&"gen_fixture")
		for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
			Mc.world.register_generator(sc.new())
		Mc.world._end_pack()

func _gen_all(cells: Array) -> void:
	for c in cells:
		Mc.world._gen_chunk(c.x, c.y)

func _sha(cx: int, cz: int) -> String:
	var col = Mc.world._column_at(Vector2i(cx, cz))
	assert_not_null(col, "列 %s,%s 应已生成" % [cx, cz])
	var ctx := HashingContext.new()
	ctx.start(HashingContext.HASH_SHA256)
	for sy in range(24):
		var sec = col.section_at(sy)
		if sec != null:
			ctx.update(sec.hash_bytes())
	return ctx.finish().hex_encode()

func _tree_cells(t: Dictionary, nc: Vector2i) -> Dictionary:
	var out := {}
	var tx: int = (nc.x << 4) + int(t.lx)
	var tz: int = (nc.y << 4) + int(t.lz)
	var base: int = t.base
	var th: int = t.th
	for y in range(base + 1, base + th + 1):
		out[Vector3i(tx, y, tz)] = _LOG
	var corner_keys := [[-2, -2], [2, -2], [-2, 2], [2, 2]]
	for li in range(2):
		var ly: int = base + th - 2 + li
		for lx2 in range(-2, 3):
			for lz2 in range(-2, 3):
				if lx2 == 0 and lz2 == 0:
					continue
				if absi(lx2) == 2 and absi(lz2) == 2:
					if t.corners[li * 4 + corner_keys.find([lx2, lz2])]:
						continue
				out[Vector3i(tx + lx2, ly, tz + lz2)] = _LEAF
	for lx2 in range(-1, 2):
		for lz2 in range(-1, 2):
			if lx2 == 0 and lz2 == 0:
				continue
			out[Vector3i(tx + lx2, base + th, tz + lz2)] = _LEAF
	for d in [Vector2i.ZERO, Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
		out[Vector3i(tx + d.x, base + th + 1, tz + d.y)] = _LEAF
	return out

func test_sliced_gen_identical() -> void:
	_Fixture.register()
	var cells := [Vector2i(0, 0), Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1)]
	var first := {}
	var hm := {}
	_fresh_world(7)
	_gen_all(cells)
	for c in cells:
		first[c] = _sha(c.x, c.y)
		hm[c] = PackedInt32Array(Mc.world._column_at(c).heightmap)
	_fresh_world(7)
	var always := func() -> bool: return true
	var pauses := 0
	for c in cells:
		var res: RefCounted = Mc.world._gen_chunk(c.x, c.y, always)
		while res != null and res.has_method("is_gen_task"):
			pauses += 1
			res = Mc.world._gen_chunk(c.x, c.y, always, res)
		assert_ne(res, null, "分片生成做完返回列")
		assert_eq(res.state, 2, "列状态 GENERATED")
	for c in cells:
		assert_eq(_sha(c.x, c.y), first[c], "列 %s 分片生成与一次性逐字节相同" % c)
		assert_eq(PackedInt32Array(Mc.world._column_at(c).heightmap), hm[c], "列 %s 高度图相同" % c)
	assert_gt(pauses, 16 * cells.size(), "确实分了很多段（实测让出 %d 次）" % pauses)
	assert_false(Mc.world._generating_on, "让出期间 / 做完后生成快速路径关闭")

func test_same_seed_two_runs_identical() -> void:
	_Fixture.register()
	var cells := [Vector2i(0, 0), Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1)]
	var first := {}
	_fresh_world(1)
	_gen_all(cells)
	for c in cells:
		first[c] = _sha(c.x, c.y)
	_fresh_world(1)
	_gen_all(cells)
	for c in cells:
		assert_eq(_sha(c.x, c.y), first[c], "同 seed 二次生成逐字节相同（%s）" % c)

func test_order_independent() -> void:
	_Fixture.register()
	_fresh_world(1)
	_gen_all([Vector2i(1, 0), Vector2i(0, 0)])
	var a0 := _sha(0, 0)
	var a1 := _sha(1, 0)
	_fresh_world(1)
	_gen_all([Vector2i(0, 0), Vector2i(1, 0)])
	assert_eq(_sha(0, 0), a0, "顺序无关 (0,0)")
	assert_eq(_sha(1, 0), a1, "顺序无关 (1,0)")

func test_boundary_tree_canopy() -> void:
	_Fixture.register()
	var found := {}
	for s in range(1, 11):
		for cx in range(0, 1000):
			for t in _GenTrees.tree_positions_for(s, cx, 0):
				if t.lx >= 14:
					found = {"seed": s, "cx": cx, "t": t}
					break
		if not found.is_empty():
			break
	assert_not_null(found.get("seed"), "≤10 个 seed 内应找到 lx ≥ 14 的边界树")
	if found.is_empty():
		return
	var s: int = found.seed
	var cx: int = found.cx
	var t: Dictionary = found.t
	var expected := _tree_cells(t, Vector2i(cx, 0))
	var cross := {}
	for pos in expected:
		if Mc.world.chunk_of(pos) == Vector2i(cx + 1, 0):
			cross[pos] = expected[pos]
	assert_true(cross.size() > 0, "树冠应跨进右邻列（lx=%d）" % t.lx)
	_fresh_world(s)
	_gen_all([Vector2i(cx + 1, 0), Vector2i(cx, 0)])
	var sha_nb_a := _sha(cx + 1, 0)
	var sha_own_a := _sha(cx, 0)
	for pos in cross:
		var got: StringName = Mc.world.get_block(pos).def_id
		assert_true(got == cross[pos] or got == _LOG,
			"跨列树冠格 %s 应存在且为叶/干，实际 %s" % [pos, got])
	_fresh_world(s)
	_gen_all([Vector2i(cx, 0), Vector2i(cx + 1, 0)])
	assert_eq(_sha(cx + 1, 0), sha_nb_a, "边界树冠右列顺序无关")
	assert_eq(_sha(cx, 0), sha_own_a, "边界树冠本列顺序无关")

func test_bedrock_layers() -> void:
	_Fixture.register()
	_fresh_world(1)
	var cells: Array = []
	for x in range(4):
		for z in range(4):
			cells.append(Vector2i(x, z))
	_gen_all(cells)
	var counts := [0, 0, 0]
	for cx2 in range(4):
		for cz2 in range(4):
			for lx in range(16):
				for lz in range(16):
					var wx: int = (cx2 << 4) + lx
					var wz: int = (cz2 << 4) + lz
					assert_eq(Mc.world.get_block(Vector3i(wx, -64, wz)).def_id, _BEDROCK,
						"y=-64 应全基岩")
					for k in range(3):
						if Mc.world.get_block(Vector3i(wx, -63 + k, wz)).def_id == _BEDROCK:
							counts[k] += 1
	assert_true(counts[0] > counts[1] and counts[1] > counts[2],
		"基岩渐变应逐层递减：%s" % str(counts))

func test_sea_level_water() -> void:
	_Fixture.register()
	_fresh_world(1)
	var cells: Array = []
	for x in range(2):
		for z in range(2):
			cells.append(Vector2i(x, z))
	_gen_all(cells)
	var water_cols: int = 0
	var land_cols: int = 0
	for cx2 in range(2):
		for cz2 in range(2):
			for lx in range(16):
				for lz in range(16):
					var wx: int = (cx2 << 4) + lx
					var wz: int = (cz2 << 4) + lz
					var h: int = preload("res://packs/vanilla/gen/plains_noise.gd").height_at(1, wx, wz)
					if h < 63:
						water_cols += 1
						for y in range(h + 1, 64):
							assert_eq(Mc.world.get_block(Vector3i(wx, y, wz)).def_id, _WATER,
								"h=%d 水列 y=%d 应为水" % [h, y])
					else:
						land_cols += 1
						var water_hits: int = 0
						var col = Mc.world._column_at(Vector2i(wx >> 4, wz >> 4))
						for sy in range(24):
							var sec = col.section_at(sy)
							if sec == null:
								continue
							for i in range(sec.pal.size()):
								if sec.pal[i].def_id != _WATER:
									continue
								for v in sec.ids:
									if v == i:
										water_hits += 1
						assert_eq(water_hits, 0, "h=%d 陆列 (%d,%d) 不应有水" % [h, wx, wz])
	assert_true(water_cols > 0 or land_cols > 0, "统计应非空（水 %d / 陆 %d）" % [water_cols, land_cols])

func test_generation_fast_path() -> void:
	_Fixture.register()
	Mc.world._set_seed(1)
	var probe := GenProbe.new()
	Mc.world._begin_pack(&"gen_probe")
	Mc.world.register_generator(probe)
	Mc.world._end_pack()
	Mc.world._gen_chunk(0, 0)
	assert_true(probe.edit_self_res, "生成期写本列应成功")
	assert_eq(probe.edit_nb_res, [false, false], "生成期写未加载邻列应拒绝")
	assert_eq(probe.fill_cross_n, 1, "跨边 fill 只计本列格（16×1 行中本列 1 格 ×1 层）")
	assert_true(Mc.world._gen_warned.has(Vector2i(1, 0)), "邻列应被记录告警一次")
	assert_eq(Mc.world._gen_warned.size(), 1, "同列多次尝试只 push_warning 一次")
	var probe2 := GenProbe.new()
	Mc.world._generators.clear()
	Mc.world._gen_owner.clear()
	Mc.world._gen_chunk(1, 0)
	Mc.world._begin_pack(&"gen_probe")
	Mc.world.register_generator(probe2)
	Mc.world._end_pack()
	Mc.world._gen_chunk(0, 0)
	assert_eq(probe2.edit_nb_res, [false, false], "生成期写已生成邻列也应拒绝")

func test_neighbor_tree_isolation() -> void:
	_Fixture.register()
	_fresh_world(1)
	_gen_all([Vector2i(0, 0), Vector2i(1, 0)])
	var sha_after := _sha(1, 0)
	_fresh_world(1)
	_gen_all([Vector2i(1, 0)])
	assert_eq(_sha(1, 0), sha_after, "(1,0) 不受 (0,0) 是否先生成影响")

const _COAL: StringName = &"minecraft:coal_ore"

func _coal_count(cx: int, cz: int) -> int:
	var col = Mc.world._column_at(Vector2i(cx, cz))
	var n: int = 0
	for sy in range(24):
		var sec = col.section_at(sy)
		if sec == null:
			continue
		var coal_idx: int = -1
		for i in range(sec.pal.size()):
			if sec.pal[i].def_id == _COAL:
				coal_idx = i
				break
		if coal_idx < 0:
			continue
		for v in sec.ids:
			if v == coal_idx:
				n += 1
	return n

func test_coal_world_coords_far_chunks() -> void:
	_Fixture.register()
	var far: Array = []
	var near: Array = [Vector2i(0, 0), Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(1, 1), Vector2i(-1, -1)]
	for i in range(20):
		far.append(Vector2i(3 + i * 2, 5 + i * 3))
	_fresh_world(1)
	_gen_all(near)
	_gen_all(far)
	var far_counts: Array = []
	var near_counts: Array = []
	for c in near:
		near_counts.append(_coal_count(c.x, c.y))
	for c in far:
		far_counts.append(_coal_count(c.x, c.y))
	var far_total: int = 0
	for n in far_counts:
		far_total += n
	assert_true(far_total > 0, "20 个远区块合计应有煤（合计=%d）" % far_total)
	var far_mean: float = float(far_total) / far_counts.size()
	var near_mean: float = 0.0
	for n in near_counts:
		near_mean += n
	near_mean /= near_counts.size()
	var ratio: float = far_mean / maxf(near_mean, 1.0)
	assert_true(ratio >= 0.3 and ratio <= 3.0,
		"远区块煤均值 %.1f 与近区块均值 %.1f 之比 %.2f 应在 [0.3, 3]" % [far_mean, near_mean, ratio])
	_fresh_world(1)
	_gen_all([Vector2i(3, 5)])
	var sha_far := _sha(3, 5)
	_fresh_world(1)
	_gen_all([Vector2i(3, 5)])
	assert_eq(_sha(3, 5), sha_far, "远区块 (3,5) 同 seed 逐字节相同")
