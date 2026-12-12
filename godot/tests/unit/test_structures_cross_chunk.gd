extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Engine := preload("res://mc_engine/internal/structure_engine.gd")
const _Gen := preload("res://packs/vanilla/gen/structures_overworld.gd")
const _Noise := preload("res://packs/vanilla/gen/plains_noise.gd")

const _PACK_ID: StringName = &"test:structures"
const _SEED: int = 2026

var _rule_handle: int = -1

func before_each() -> void:
	_WorldReset.reset_all(self)
	StructBlocks.register()

func after_each() -> void:
	Mc.world._rollback(_PACK_ID)
	if _rule_handle > 0:
		Mc.hooks.reset(_rule_handle)
	_rule_handle = -1
	StructBlocks.rollback()
	_WorldReset.reset_all(self)

func _table_for(key: String) -> Dictionary:
	var res: Variant = load("res://packs/vanilla/rules/rules.json")
	assert_true(res is JSON, "rules.json 应可加载")
	var full: Dictionary = (res as JSON).data["structure_spacing"]
	assert_true(full.has(key), "structure_spacing 应含键 " + key)
	return {key: full[key]}

func _install_rules(profile: String, biome: StringName, table: Dictionary) -> void:
	if _rule_handle > 0:
		Mc.hooks.reset(_rule_handle)
	_rule_handle = Mc.hooks.set_hook(&"rule", func(name: StringName, default: Variant) -> Variant:
		if name == &"worldgen_profile":
			return profile
		if name == &"structure_spacing":
			return table
		if name == &"structure_biome":
			return biome
		return default)

func _fresh_world(p_seed: int, biome: StringName, table: Dictionary) -> void:
	Mc.world._columns.clear()
	Mc.world._rollback(_PACK_ID)
	Mc.world._gen_warned.clear()
	Mc.world._generating_on = false
	Mc.world._set_seed(p_seed)
	Mc.world._begin_pack(_PACK_ID)
	Mc.world.register_generator(BiomeProbe.new(biome))
	Mc.world.register_generator(_Gen.new())
	Mc.world._end_pack()

func _gen(c: Vector2i) -> void:
	Mc.world._gen_chunk(c.x, c.y)
	assert_true(Mc.world._gen_warned.is_empty(), "生成 %s 应零越界警告" % str(c))

func _gen_all(cells: Array) -> void:
	for c_v: Variant in cells:
		_gen(c_v)

func _around(s: Vector2i) -> Array:
	return [s + Vector2i(-1, -1), s + Vector2i(-1, 0), s + Vector2i(0, -1), s + Vector2i(0, 0)]

func _capture(cells: Array, y_lo: int, y_hi: int) -> Dictionary:
	var got := {}
	for c_v: Variant in cells:
		var c: Vector2i = c_v
		for lx in range(16):
			for lz in range(16):
				for y in range(y_lo, y_hi + 1):
					var pos := Vector3i((c.x << 4) + lx, y, (c.y << 4) + lz)
					var st := Mc.world.get_block(pos)
					if st.is_air():
						continue
					got[pos] = st.def_id
	return got

func _expected(gen, kind: String, wseed: int, ax: int, az: int, by: int) -> Dictionary:
	var want := {}
	for piece_v: Variant in gen._pieces(kind, wseed, ax, az, by):
		var piece: Dictionary = piece_v
		var lo: Vector3i = piece["min"]
		var hi: Vector3i = piece["max"]
		var id: StringName = piece["id"]
		for y in range(lo.y, hi.y + 1):
			for x in range(lo.x, hi.x + 1):
				for z in range(lo.z, hi.z + 1):
					var pos := Vector3i(x, y, z)
					if id == &"":
						want.erase(pos)
					else:
						want[pos] = id
	return want

func _assert_maps(got: Dictionary, want: Dictionary, label: String) -> void:
	var missing := 0
	var extra := 0
	var wrong := 0
	var first_missing := Vector3i.ZERO
	var first_extra := Vector3i.ZERO
	var first_wrong := Vector3i.ZERO
	for p: Vector3i in want:
		if not got.has(p):
			missing += 1
			if missing == 1:
				first_missing = p
		elif got[p] != want[p]:
			wrong += 1
			if wrong == 1:
				first_wrong = p
	for p: Vector3i in got:
		if not want.has(p):
			extra += 1
			if extra == 1:
				first_extra = p
	assert_eq(missing, 0, "%s 缺口数应为 0（首例 %s）" % [label, str(first_missing)])
	assert_eq(wrong, 0, "%s 错块数应为 0（首例 %s）" % [label, str(first_wrong)])
	assert_eq(extra, 0, "%s 多余块数应为 0（首例 %s）" % [label, str(first_extra)])

func _bounds(map: Dictionary) -> Array:
	var lo := Vector3i(1000000, 1000000, 1000000)
	var hi := Vector3i(-1000000, -1000000, -1000000)
	for p: Vector3i in map:
		lo = Vector3i(mini(lo.x, p.x), mini(lo.y, p.y), mini(lo.z, p.z))
		hi = Vector3i(maxi(hi.x, p.x), maxi(hi.y, p.y), maxi(hi.z, p.z))
	return [lo, hi]

func _filter_by_chunk(map: Dictionary, c: Vector2i) -> Dictionary:
	var out := {}
	for p: Vector3i in map:
		if Mc.world.chunk_of(p) == c:
			out[p] = map[p]
	return out

func test_grid_start_deterministic_within_cell_margin() -> void:
	var cfgs := [[12, 4, 14357617], [10, 3, 10387312], [14, 5, 34222645], [8, 2, 29183741]]
	var cells := [Vector2i(0, 0), Vector2i(3, -2), Vector2i(-4, 5), Vector2i(9, 9)]
	var bad := 0
	var seen := {}
	for cfg_v: Variant in cfgs:
		var cfg: Array = cfg_v
		var spacing: int = cfg[0]
		var separation: int = cfg[1]
		var salt: int = cfg[2]
		for cell: Vector2i in cells:
			var first := _Engine.grid_start(_SEED, cell, spacing, separation, salt)
			if _Engine.grid_start(_SEED, cell, spacing, separation, salt) != first:
				bad += 1
			if first.x < cell.x * spacing \
					or first.x > cell.x * spacing + spacing - separation - 1:
				bad += 1
			if first.y < cell.y * spacing \
					or first.y > cell.y * spacing + spacing - separation - 1:
				bad += 1
			seen[first] = true
	assert_eq(bad, 0, "grid_start 应确定且落在 [cell*spacing .. cell*spacing+span-1]")
	assert_gt(seen.size(), 1, "不同 cell / 参数应产出不同起点")
	assert_eq(_Engine.grid_start(7, Vector2i(0, 0), 0, 0, 1), Vector2i.ZERO, "spacing<=0 退化安全")

func test_nearby_starts_enumerates_grid_cells() -> void:
	var spacing := 12
	var separation := 4
	var salt := 14357617
	assert_eq(_Engine._floor_div(-3, 12), -1, "floor_div 负数向下取整")
	assert_eq(_Engine._floor_div(5, 12), 0, "floor_div 正数整除")
	var starts := _Engine.nearby_starts(_SEED, Vector2i(5, -3), spacing, separation, salt)
	assert_eq(starts.size(), 9, "reach=1 应枚举 3×3 网格单元")
	var bx := _Engine._floor_div(5, spacing)
	var bz := _Engine._floor_div(-3, spacing)
	var ok := true
	var i := 0
	for dcx in range(-1, 2):
		for dcz in range(-1, 2):
			var want := _Engine.grid_start(_SEED, Vector2i(bx + dcx, bz + dcz), spacing,
				separation, salt)
			if starts[i] != want:
				ok = false
			i += 1
	assert_true(ok, "nearby_starts 应与逐 cell grid_start 一致")
	var wide := _Engine.nearby_starts(_SEED, Vector2i.ZERO, spacing, separation, salt, 2)
	assert_eq(wide.size(), 25, "reach=2 应枚举 5×5 网格单元")

func test_clip_box_cross_chunk_and_miss() -> void:
	var box_lo := Vector3i(-5, 70, -3)
	var box_hi := Vector3i(10, 82, 6)
	var c00: Dictionary = _Engine.clip_box(box_lo, box_hi, Vector2i(0, 0))
	assert_true(c00["hit"], "跨区块盒应命中 (0,0)")
	assert_eq(c00["min"], Vector3i(0, 70, 0), "(0,0) 裁剪 min")
	assert_eq(c00["max"], Vector3i(10, 82, 6), "(0,0) 裁剪 max")
	var cm10: Dictionary = _Engine.clip_box(box_lo, box_hi, Vector2i(-1, 0))
	assert_true(cm10["hit"], "跨区块盒应命中 (-1,0)")
	assert_eq(cm10["min"], Vector3i(-5, 70, 0), "(-1,0) 裁剪 min")
	assert_eq(cm10["max"], Vector3i(-1, 82, 6), "(-1,0) 裁剪 max")
	var cm11: Dictionary = _Engine.clip_box(box_lo, box_hi, Vector2i(-1, -1))
	assert_eq(cm11["min"], Vector3i(-5, 70, -3), "(-1,-1) 裁剪 min")
	assert_eq(cm11["max"], Vector3i(-1, 82, -1), "(-1,-1) 裁剪 max")
	var miss: Dictionary = _Engine.clip_box(box_lo, box_hi, Vector2i(1, 1))
	assert_false(miss["hit"], "无交集应 hit=false")
	var inside: Dictionary = _Engine.clip_box(Vector3i(2, 0, 2), Vector3i(9, 5, 9), Vector2i(0, 0))
	assert_eq(inside["min"], Vector3i(2, 0, 2), "盒内区块不裁剪 min")
	assert_eq(inside["max"], Vector3i(9, 5, 9), "盒内区块不裁剪 max")
	var covered := {}
	var hits := 0
	for c: Vector2i in [Vector2i(-1, -1), Vector2i(-1, 0), Vector2i(0, -1), Vector2i(0, 0)]:
		var clip: Dictionary = _Engine.clip_box(box_lo, box_hi, c)
		if not bool(clip["hit"]):
			continue
		hits += 1
		var lo: Vector3i = clip["min"]
		var hi: Vector3i = clip["max"]
		for y in range(lo.y, hi.y + 1):
			for x in range(lo.x, hi.x + 1):
				for z in range(lo.z, hi.z + 1):
					covered[Vector3i(x, y, z)] = true
	assert_eq(hits, 4, "跨 4 区块包围盒应被 4 个相邻区块裁剪命中")
	var total := 1
	for k in range(3):
		total *= box_hi[k] - box_lo[k] + 1
	assert_eq(covered.size(), total, "4 块裁剪拼合应恰好覆盖整盒零重叠零缺口")

func test_pack_grid_and_clip_match_engine() -> void:
	var gen := _Gen.new()
	var mismatch := 0
	for spacing in [8, 10, 12, 14]:
		for cell in [Vector2i(0, 0), Vector2i(2, -3), Vector2i(-1, -1), Vector2i(7, 4)]:
			for salt in [14357617, 29183741]:
				var want := _Engine.grid_start(_SEED, cell, spacing, 4, salt)
				if gen._grid_start(_SEED, cell, spacing, 4, salt) != want:
					mismatch += 1
	assert_eq(mismatch, 0, "包内网格起点应与引擎同口径")
	var boxes := [
		[Vector3i(-5, 70, -3), Vector3i(10, 82, 6)],
		[Vector3i(-16, -16, -16), Vector3i(31, 31, 31)],
		[Vector3i(16, 0, 16), Vector3i(47, 5, 47)],
	]
	var clip_mismatch := 0
	for c: Vector2i in [Vector2i(0, 0), Vector2i(-1, 0), Vector2i(2, -2), Vector2i(5, 5)]:
		for box_v: Variant in boxes:
			var box: Array = box_v
			if gen._clip_box(box[0], box[1], c).hash() != _Engine.clip_box(box[0], box[1], c).hash():
				clip_mismatch += 1
	assert_eq(clip_mismatch, 0, "包内裁剪应与引擎同口径")

func _pyramid_setup() -> Array:
	var table := _table_for("desert_pyramid")
	_install_rules("overworld", &"minecraft:desert", table)
	var cfg: Dictionary = table["desert_pyramid"]
	var s := _Engine.grid_start(_SEED, Vector2i(0, 0), int(cfg["spacing"]), int(cfg["separation"]),
		int(cfg["salt"]))
	return [table, s]

func test_pyramid_stitches_across_four_chunks() -> void:
	var setup: Array = _pyramid_setup()
	var table: Dictionary = setup[0]
	var s: Vector2i = setup[1]
	var cells := _around(s)
	_fresh_world(_SEED, &"minecraft:desert", table)
	_gen_all(cells)
	var ax: int = s.x << 4
	var az: int = s.y << 4
	var by := _Noise.height_at(_SEED, ax, az) + 1
	var want := _expected(_Gen.new(), "pyramid", _SEED, ax, az, by)
	assert_eq(want.size(), 3140, "21×12×21 金字塔挖宝室置箱插火把后应恰 3140 块")
	var bm: Array = _bounds(want)
	assert_eq(bm[0], Vector3i(ax - 10, by, az - 10), "金字塔包围盒 min 应为 21×12×21")
	assert_eq(bm[1], Vector3i(ax + 10, by + 11, az + 10), "金字塔包围盒 max 应为 21×12×21")
	var got := _capture(cells, by - 1, by + 13)
	_assert_maps(got, want, "金字塔跨 4 区块拼合")
	var span_chunks := {}
	for p: Vector3i in want:
		span_chunks[Mc.world.chunk_of(p)] = true
	assert_eq(span_chunks.size(), 4, "角锚定 21 宽金字塔应横跨恰 4 个区块")
	for c_v: Variant in cells:
		assert_true(span_chunks.has(c_v), "结构应覆盖生成区块 %s" % str(c_v))
	assert_eq(Mc.world.get_block(Vector3i(ax, by + 1, az)).def_id, &"minecraft:chest", "宝室底部中心箱子")
	assert_true(Mc.world.get_block(Vector3i(ax + 1, by + 2, az)).is_air(), "宝室应挖空")
	assert_eq(Mc.world.get_block(Vector3i(ax - 1, by, az)).def_id, &"minecraft:sandstone", "跨缝西侧连续")
	assert_eq(Mc.world.get_block(Vector3i(ax, by, az)).def_id, &"minecraft:sandstone", "跨缝东侧连续")

func test_house_stitches_across_four_chunks() -> void:
	var table := _table_for("village_house")
	_install_rules("overworld", &"minecraft:plains", table)
	var cfg: Dictionary = table["village_house"]
	var s := _Engine.grid_start(_SEED, Vector2i(0, 0), int(cfg["spacing"]), int(cfg["separation"]),
		int(cfg["salt"]))
	var cells := _around(s)
	_fresh_world(_SEED, &"minecraft:plains", table)
	_gen_all(cells)
	var ax: int = s.x << 4
	var az: int = s.y << 4
	var by := _Noise.height_at(_SEED, ax, az) + 1
	var want := _expected(_Gen.new(), "house", _SEED, ax, az, by)
	var bm: Array = _bounds(want)
	assert_eq(bm[0], Vector3i(ax - 4, by, az - 4), "小屋包围盒 min 应为 9×7×9")
	assert_eq(bm[1], Vector3i(ax + 4, by + 6, az + 4), "小屋包围盒 max 应为 9×7×9")
	var got := _capture(cells, by - 1, by + 8)
	_assert_maps(got, want, "小屋跨 4 区块拼合")
	var door := Mc.world.get_block(Vector3i(ax, by + 1, az + 4))
	assert_eq(door.def_id, &"minecraft:oak_door", "南墙中应有门")
	assert_eq(door.get_prop(&"facing"), &"south", "门朝南")
	for p: Vector3i in [Vector3i(ax - 4, by + 2, az), Vector3i(ax + 4, by + 2, az),
			Vector3i(ax, by + 2, az - 4), Vector3i(ax, by + 2, az + 4)]:
		assert_eq(Mc.world.get_block(p).def_id, &"minecraft:glass", "四面墙中应有玻璃窗 %s" % str(p))
	var post := Mc.world.get_block(Vector3i(ax - 4, by + 2, az - 4))
	assert_eq(post.def_id, &"minecraft:oak_log", "屋角应有橡木柱")
	assert_eq(post.get_prop(&"axis"), &"y", "橡木柱应竖放")
	assert_eq(Mc.world.get_block(Vector3i(ax - 4, by + 6, az - 4)).def_id, &"minecraft:oak_fence",
		"屋顶四周应有栅栏女儿墙")
	assert_true(Mc.world.get_block(Vector3i(ax + 1, by + 3, az)).is_air(), "屋内应挖空")

func test_portal_and_mineshaft_stitch() -> void:
	var table := {}
	table.merge(_table_for("ruined_portal"), true)
	table.merge(_table_for("mineshaft"), true)
	_install_rules("overworld", &"minecraft:forest", table)
	var pc: Dictionary = table["ruined_portal"]
	var mc: Dictionary = table["mineshaft"]
	var ps := _Engine.grid_start(_SEED, Vector2i(0, 0), int(pc["spacing"]), int(pc["separation"]),
		int(pc["salt"]))
	var ms := _Engine.grid_start(_SEED, Vector2i(0, 0), int(mc["spacing"]), int(mc["separation"]),
		int(mc["salt"]))
	var p_cells := _around(ps)
	var m_cells := _around(ms)
	_fresh_world(_SEED, &"minecraft:forest", table)
	_gen_all(p_cells + m_cells)
	var pax: int = ps.x << 4
	var paz: int = ps.y << 4
	var by := _Noise.height_at(_SEED, pax, paz) + 1
	var gen := _Gen.new()
	var got := _capture(p_cells, by - 1, by + 10)
	got.merge(_capture(m_cells, -18, -10), true)
	var want := _expected(gen, "portal", _SEED, pax, paz, by)
	want.merge(_expected(gen, "mineshaft", _SEED, ms.x << 4, ms.y << 4, -16), true)
	_assert_maps(got, want, "传送门 + 废矿跨区块拼合")
	var obsidian := 0
	for p: Vector3i in got:
		if got[p] == &"minecraft:obsidian":
			obsidian += 1
	assert_gt(obsidian, 0, "残框应保留黑曜石")
	assert_lt(obsidian, 22, "残框应有缺块（原框 22 格）")
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			var pos := Vector3i(pax + dx, by, paz + dz)
			assert_eq(Mc.world.get_block(pos).def_id, &"minecraft:lava", "平台中心应嵌 3×3 岩浆池")
	assert_eq(Mc.world.get_block(Vector3i(pax + 4, by + 1, paz + 2)).def_id, &"minecraft:chest",
		"废矿箱子")
	assert_eq(Mc.world.get_block(Vector3i(pax - 5, by + 1, paz - 2)).def_id, &"minecraft:gold_block",
		"残骸金块")
	var maxx: int = ms.x << 4
	var maz: int = ms.y << 4
	assert_eq(Mc.world.get_block(Vector3i(maxx - 1, -16, maz)).def_id, &"minecraft:oak_planks",
		"坑道地板跨缝西侧连续")
	assert_eq(Mc.world.get_block(Vector3i(maxx, -16, maz)).def_id, &"minecraft:oak_planks",
		"坑道地板跨缝东侧连续")
	for y in range(-15, -11):
		assert_eq(Mc.world.get_block(Vector3i(maxx, y, maz + 2)).def_id, &"minecraft:oak_log",
			"支撑木梁立柱 y=%d" % y)
	assert_eq(Mc.world.get_block(Vector3i(maxx + 6, -15, maz)).def_id, &"minecraft:chest",
		"矿车箱子")
	assert_eq(Mc.world.get_block(Vector3i(maxx + 4, -15, maz)).def_id, &"minecraft:torch",
		"坑道火把")
	assert_true(Mc.world.get_block(Vector3i(maxx + 1, -14, maz)).is_air(), "坑道走廊应挖空")

func test_chunk_order_independence() -> void:
	var table := {}
	table.merge(_table_for("village_house"), true)
	table.merge(_table_for("mineshaft"), true)
	_install_rules("overworld", &"minecraft:plains", table)
	var hc: Dictionary = table["village_house"]
	var mc: Dictionary = table["mineshaft"]
	var hs := _Engine.grid_start(_SEED, Vector2i(0, 0), int(hc["spacing"]), int(hc["separation"]),
		int(hc["salt"]))
	var ms := _Engine.grid_start(_SEED, Vector2i(0, 0), int(mc["spacing"]), int(mc["separation"]),
		int(mc["salt"]))
	var h_cells := _around(hs)
	var m_cells := _around(ms)
	var hax: int = hs.x << 4
	var haz: int = hs.y << 4
	var by := _Noise.height_at(_SEED, hax, haz) + 1
	var orders: Array = []
	var order1: Array = h_cells + m_cells
	var order2: Array = h_cells + m_cells
	order2.reverse()
	orders.append(order1)
	orders.append(order2)
	orders.append([h_cells[2], m_cells[1], h_cells[0], m_cells[3], h_cells[3], m_cells[0],
		h_cells[1], m_cells[2]])
	var runs: Array = []
	for order: Array in orders:
		_fresh_world(_SEED, &"minecraft:plains", table)
		_gen_all(order)
		var got := _capture(h_cells, by - 1, by + 8)
		got.merge(_capture(m_cells, -18, -10), true)
		runs.append(got)
	assert_gt(runs[0].size(), 0, "合并捕获应非空")
	_assert_maps(runs[1], runs[0], "倒序生成")
	_assert_maps(runs[2], runs[0], "乱序生成")

func test_each_chunk_writes_only_itself() -> void:
	var setup: Array = _pyramid_setup()
	var table: Dictionary = setup[0]
	var s: Vector2i = setup[1]
	var cells := _around(s)
	var ax: int = s.x << 4
	var az: int = s.y << 4
	var by := _Noise.height_at(_SEED, ax, az) + 1
	var want := _expected(_Gen.new(), "pyramid", _SEED, ax, az, by)
	for c_v: Variant in cells:
		var c: Vector2i = c_v
		_fresh_world(_SEED, &"minecraft:desert", table)
		_gen(c)
		var own := _filter_by_chunk(want, c)
		assert_gt(own.size(), 0, "每个相邻区块都应分到金字塔份额 %s" % str(c))
		var got := _capture([c], by - 1, by + 13)
		_assert_maps(got, own, "孤立生成 %s 应恰为本区块份额" % str(c))

func test_gates_skip_structures() -> void:
	var table := _table_for("desert_pyramid")
	var cfg: Dictionary = table["desert_pyramid"]
	var s := _Engine.grid_start(_SEED, Vector2i(0, 0), int(cfg["spacing"]), int(cfg["separation"]),
		int(cfg["salt"]))
	var cells := _around(s)
	_install_rules("plains", &"minecraft:desert", table)
	_fresh_world(_SEED, &"minecraft:desert", table)
	_gen_all(cells)
	assert_eq(_capture(cells, 50, 95).size(), 0, "profile=plains 不应生成结构")
	_install_rules("overworld", &"minecraft:plains", table)
	_fresh_world(_SEED, &"minecraft:plains", table)
	_gen_all(cells)
	assert_eq(_capture(cells, 50, 95).size(), 0, "群系不符不应生成沙漠神殿")
	_install_rules("overworld", &"minecraft:desert", {})
	_fresh_world(_SEED, &"minecraft:desert", {})
	_gen_all(cells)
	assert_eq(_capture(cells, 50, 95).size(), 0, "缺 structure_spacing 键不应生成结构")

func test_loot_fill_deterministic() -> void:
	var a := _loot_snapshot(_SEED)
	var b := _loot_snapshot(_SEED)
	assert_eq(a.size(), 27, "箱子容器应 27 格")
	var filled := 0
	for slot_v: Variant in a:
		if slot_v != null:
			filled += 1
	assert_eq(filled, 2, "必中 2 条 + 必跳过 1 条应恰占 2 格")
	assert_eq(a, b, "同 seed 战利品应逐槽一致")

func _loot_snapshot(p_seed: int) -> Array:
	var table := _table_for("mineshaft")
	_install_rules("overworld", &"minecraft:plains", table)
	_fresh_world(p_seed, &"minecraft:plains", table)
	var cfg: Dictionary = table["mineshaft"]
	var s := _Engine.grid_start(p_seed, Vector2i(0, 0), int(cfg["spacing"]),
		int(cfg["separation"]), int(cfg["salt"]))
	var chest := Vector3i((s.x << 4) + 6, -15, s.y << 4)
	_gen(s)
	var gen := _Gen.new()
	gen._fill_loot(chest, [[1.0, "minecraft:bone", 2, 4], [1.0, "minecraft:iron_ingot", 1, 3],
		[0.0, "minecraft:coal", 1, 1]])
	var inv := Mc.world.get_container(chest)
	assert_ne(inv, null, "战利品箱容器应已创建")
	if inv == null:
		return []
	var out: Array = []
	for i in range(inv.size):
		var st := inv.get_slot(i)
		if st.is_empty():
			out.append(null)
		else:
			out.append([st.item_id, st.count])
	return out

class StructBlocks extends RefCounted:
	const PACK_ID: StringName = &"test:structures"

	const DEF_PROPS := {
		&"minecraft:oak_log": {&"axis": [&"x", &"y", &"z"]},
		&"minecraft:oak_door": {&"facing": [&"north", &"south", &"west", &"east"],
			&"open": [false, true]},
		&"minecraft:torch": {&"attach": [&"floor", &"wall"]},
		&"minecraft:lava": {&"level": [8, 7, 6, 5, 4, 3, 2, 1, 0]},
	}
	const IDS: Array[StringName] = [
		&"minecraft:sandstone", &"minecraft:cobblestone", &"minecraft:mossy_cobblestone",
		&"minecraft:oak_planks", &"minecraft:oak_log", &"minecraft:oak_door", &"minecraft:glass",
		&"minecraft:crafting_table", &"minecraft:chest", &"minecraft:torch",
		&"minecraft:obsidian", &"minecraft:lava", &"minecraft:gold_block", &"minecraft:oak_fence",
	]

	static func register() -> void:
		if Mc.blocks.has(&"minecraft:sandstone"):
			return
		Mc.packs._loading_id = PACK_ID
		Mc.packs._begin_pack(PACK_ID)
		for id in IDS:
			var d := McBlockDef.new()
			d.id = id
			if DEF_PROPS.has(id):
				d.properties = DEF_PROPS[id]
			if id == &"minecraft:lava":
				d.is_fluid = true
				d.is_replaceable = true
				d.hitbox = "none"
			if id == &"minecraft:chest":
				d.inventory_size = 27
			Mc.blocks.register(d)
		Mc.packs._end_pack(PACK_ID, true)
		Mc.packs._loading_id = &""

	static func rollback() -> void:
		Mc.blocks._rollback(PACK_ID)

class BiomeProbe extends McGenerator:
	var biome: StringName = &"minecraft:plains"

	func _init(p_biome: StringName = &"minecraft:plains") -> void:
		stage = &"surface"
		priority = 0
		biome = p_biome

	func apply(chunk_pos: Vector2i, world: McWorld, _rng: RandomNumberGenerator) -> void:
		var use := biome
		var cb := Mc.hooks.get_hook(&"rule")
		if cb.is_valid():
			var v: Variant = cb.call(&"structure_biome", &"")
			if v != null and String(v) != "":
				use = StringName(String(v))
		var ox: int = chunk_pos.x << 4
		var oz: int = chunk_pos.y << 4
		for lx in range(0, 16, 4):
			for lz in range(0, 16, 4):
				for sy in range(24):
					for ly in range(0, 16, 4):
						world.set_biome(Vector3i(ox + lx, -64 + sy * 16 + ly, oz + lz), use)
