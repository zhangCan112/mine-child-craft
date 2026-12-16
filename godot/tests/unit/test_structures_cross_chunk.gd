extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Engine := preload("res://mc_engine/internal/structure_engine.gd")
const _Gen := preload("res://packs/vanilla/gen/structures_overworld.gd")
const _Planner := preload("res://packs/vanilla/gen/structure_planner.gd")
const _Biomes := preload("res://packs/vanilla/gen/biomes_overworld.gd")

const _PACK_ID: StringName = &"test:structures"
const _SEED: int = 2026
const _DESERT: StringName = &"minecraft:desert"
const _SANDSTONE: StringName = &"minecraft:sandstone"
const _AIR: String = ""

var _rule_handle: int = -1

func before_each() -> void:
	_WorldReset.reset_all(self)
	StructBlocks.register()

func after_each() -> void:
	if _rule_handle > 0:
		Mc.hooks.reset(_rule_handle)
		_rule_handle = -1
	Mc.world._rollback(_PACK_ID)
	StructBlocks.rollback()
	_WorldReset.reset_all(self)

func _table_for(key: String) -> Dictionary:
	var res: Variant = load("res://packs/vanilla/rules/rules.json")
	assert_true(res is JSON, "rules.json 应可加载")
	var full: Dictionary = (res as JSON).data["structure_spacing"]
	assert_true(full.has(key), "structure_spacing 应含键 " + key)
	return {key: full[key]}

func _install_rules(profile: String, table: Dictionary) -> void:
	if _rule_handle > 0:
		Mc.hooks.reset(_rule_handle)
	_rule_handle = Mc.hooks.set_hook(&"rule", func(name: StringName, default: Variant) -> Variant:
		if name == &"worldgen_profile":
			return profile
		if name == &"structure_spacing":
			return table
		return default)

func _fresh_world(p_seed: int) -> void:
	Mc.world._columns.clear()
	Mc.world._containers.clear()
	Mc.world._block_data.clear()
	Mc.world._rollback(_PACK_ID)
	Mc.world._gen_warned.clear()
	Mc.world._generating_on = false
	Mc.world._set_seed(p_seed)
	Mc.world._begin_pack(_PACK_ID)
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

func _raster(pieces: Array) -> Dictionary:
	var want := {}
	for piece_v: Variant in pieces:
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
	var diff := _map_diff(got, want, -1000000)
	assert_eq(diff, [], "%s 缺块 / 错块 / 多余块应为 0" % label)

func _map_diff(got: Dictionary, want: Dictionary, fill_below: int) -> Array:
	var out: Array = []
	for p: Vector3i in want:
		if not got.has(p):
			out.append("缺 %s=%s" % [str(p), String(want[p])])
		elif got[p] != want[p]:
			out.append("错 %s=%s 应为 %s" % [str(p), String(got[p]), String(want[p])])
	for p: Vector3i in got:
		if want.has(p):
			continue
		if got[p] == _SANDSTONE and p.y < fill_below:
			continue
		out.append("多 %s=%s" % [str(p), String(got[p])])
	return out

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

func _start(seed: int, cfg: Dictionary) -> Vector2i:
	return _Engine.grid_start(seed, Vector2i(0, 0), int(cfg["spacing"]), int(cfg["separation"]),
		int(cfg["salt"]))

func _seed_for_desert(want_desert: bool) -> int:
	var cfg: Dictionary = _table_for("desert_pyramid")["desert_pyramid"]
	for seed in range(256):
		var s := _start(seed, cfg)
		var biome := StringName(String(_Biomes.biome_at(seed, s.x << 4, s.y << 4)))
		if (biome == _DESERT) == want_desert:
			return seed
	return -1

func _pyramid_case() -> Dictionary:
	var table := _table_for("desert_pyramid")
	var seed := _seed_for_desert(true)
	assert_gte(seed, 0, "应找到起点落在沙漠的 seed")
	if seed < 0:
		return {}
	var s := _start(seed, table["desert_pyramid"])
	var ax: int = s.x << 4
	var az: int = s.y << 4
	return {"table": table, "seed": seed, "cells": _around(s), "ax": ax, "az": az,
		"by": _Biomes.height_at(seed, ax, az) + 1}

func _foundation(seed: int, ax: int, az: int, by: int, depth: int) -> Dictionary:
	var out := {}
	for x in range(ax - 10, ax + 11):
		for z in range(az - 10, az + 11):
			var top: int = _Biomes.height_at(seed, x, z)
			for y in range(maxi(top + 1, by - depth), by):
				out[Vector3i(x, y, z)] = _SANDSTONE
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

func test_pack_grid_start_matches_engine() -> void:
	var gen := _Gen.new()
	var mismatch := 0
	for spacing in [8, 10, 12, 14]:
		for cell in [Vector2i(0, 0), Vector2i(2, -3), Vector2i(-1, -1), Vector2i(7, 4)]:
			for salt in [14357617, 29183741]:
				var want := _Engine.grid_start(_SEED, cell, spacing, 4, salt)
				if gen._grid_start(_SEED, cell, spacing, 4, salt) != want:
					mismatch += 1
	assert_eq(mismatch, 0, "包内网格起点应与引擎同口径")

func test_box_template_is_rebuilt_when_origin_moves() -> void:
	var gen := _Gen.new()
	var a := _Planner.box_template("vanilla:mineshaft", gen._mineshaft_pieces(0, 64))
	assert_eq(a["origin"], Vector3i(-12, -16, 62))
	var b := _Planner.box_template("vanilla:mineshaft", gen._mineshaft_pieces(40, 8))
	assert_eq(b["origin"], Vector3i(28, -16, 6), "原点变了必须重新栅格化，不得复用上一份")
	assert_true(is_same(_Planner.box_template("vanilla:mineshaft", gen._mineshaft_pieces(40, 8)), b),
		"同原点复用同一份")

func test_mineshaft_follows_its_own_start_across_worlds() -> void:
	var table := _table_for("mineshaft")
	_install_rules("overworld", table)
	var seen := {}
	var checked := 0
	for seed in range(64):
		var s := _start(seed, table["mineshaft"])
		if seen.has(s):
			continue
		seen[s] = true
		_fresh_world(seed)
		_gen(s)
		assert_eq(Mc.world.get_block(Vector3i(s.x << 4, -16, s.y << 4)).def_id, &"minecraft:oak_planks",
			"seed %d 的矿井应落在自己的起点 %s" % [seed, str(s)])
		checked += 1
		if checked >= 3:
			break
	assert_eq(checked, 3, "应先后生成三个不同起点的矿井")

func test_box_template_rasterizes_pieces_into_palette_and_cells() -> void:
	var pieces := [
		_gen_box(Vector3i(2, 70, 3), Vector3i(4, 70, 4), &"minecraft:cobblestone"),
		_gen_box(Vector3i(3, 70, 3), Vector3i(3, 70, 3), &"minecraft:oak_log", {"axis": "y"}),
		_gen_box(Vector3i(4, 70, 4), Vector3i(4, 70, 4), &"minecraft:chest", {}, "mineshaft"),
		_gen_box(Vector3i(2, 70, 3), Vector3i(2, 70, 3), &""),
	]
	var tpl := _Planner.box_template("test:box_template", pieces)
	assert_eq(tpl["origin"], Vector3i(2, 70, 3), "盒模板原点取包围盒最小角")
	assert_eq(tpl["size"], [3, 1, 2], "盒模板尺寸")
	assert_eq(tpl["palette"], [{"id": "minecraft:cobblestone"},
		{"id": "minecraft:oak_log", "props": {"axis": "y"}},
		{"id": "minecraft:chest", "loot": "mineshaft"}, {"id": ""}], "调色板按（方块 / 属性 / 战利品）去重")
	assert_eq(Marshalls.base64_to_raw(String(tpl["cells"])), PackedByteArray([4, 2, 1, 1, 1, 3]),
		"格序 x 最快、其后 z、最后 y；后写覆盖先写")
	_fresh_world(_SEED)
	_gen(Vector2i.ZERO)
	Mc.world._generating = Vector2i.ZERO
	Mc.world._generating_on = true
	_Engine.run(Mc.world, Vector2i.ZERO, [{"template": tpl, "origin": tpl["origin"], "rot": 1,
		"mirror": ""}])
	Mc.world._generating_on = false
	assert_eq(Mc.world.get_block(Vector3i(3, 70, 4)).def_id, &"minecraft:oak_log", "rot1：原木格转到 (3,·,4)")
	assert_eq(Mc.world.get_block(Vector3i(3, 70, 4)).get_prop(&"axis"), &"y")
	assert_eq(Mc.world.get_block(Vector3i(2, 70, 5)).def_id, &"minecraft:chest", "rot1：箱子格转到 (2,·,5)")
	assert_true(Mc.world.get_block(Vector3i(3, 70, 3)).is_air(), "rot1：空格转到 (3,·,3)")
	assert_eq(Mc.world.get_block(Vector3i(2, 70, 3)).def_id, &"minecraft:cobblestone")
	assert_eq(Mc.world.get_block(Vector3i(2, 70, 4)).def_id, &"minecraft:cobblestone")
	assert_eq(Mc.world.get_block(Vector3i(3, 70, 5)).def_id, &"minecraft:cobblestone")

func _gen_box(min_p: Vector3i, max_p: Vector3i, id: StringName, props: Dictionary = {},
		loot: String = "") -> Dictionary:
	return {"min": min_p, "max": max_p, "id": id, "props": props, "loot": loot}

func test_pyramid_template_stitches_across_four_chunks() -> void:
	var c := _pyramid_case()
	if c.is_empty():
		return
	var ax: int = c["ax"]
	var az: int = c["az"]
	var by: int = c["by"]
	_install_rules("overworld", c["table"])
	_fresh_world(int(c["seed"]))
	_gen_all(c["cells"])
	var want := _raster(_Gen.new()._pyramid_pieces(ax, az, by))
	assert_eq(want.size(), 3140, "21×12×21 金字塔挖宝室置箱插火把后应恰 3140 块")
	var bm: Array = _bounds(want)
	assert_eq(bm[0], Vector3i(ax - 10, by, az - 10), "金字塔包围盒 min 应为 21×12×21")
	assert_eq(bm[1], Vector3i(ax + 10, by + 11, az + 10), "金字塔包围盒 max 应为 21×12×21")
	var got := _capture(c["cells"], by - 12, by + 13)
	var fill := _foundation(int(c["seed"]), ax, az, by, 8)
	assert_gt(fill.size(), 0, "沙丘地形下基座应需要砂岩地基")
	want.merge(fill, true)
	assert_eq(_map_diff(got, want, -1000000), [], "金字塔跨 4 区块拼合应恰等于模板 + 基座下砂岩地基")
	var span_chunks := {}
	for p: Vector3i in want:
		span_chunks[Mc.world.chunk_of(p)] = true
	assert_eq(span_chunks.size(), 4, "角锚定 21 宽金字塔应横跨恰 4 个区块")
	for c_v: Variant in c["cells"]:
		assert_true(span_chunks.has(c_v), "结构应覆盖生成区块 %s" % str(c_v))
	assert_eq(Mc.world.get_block(Vector3i(ax, by + 1, az)).def_id, &"minecraft:chest", "宝室底部中心箱子")
	assert_true(Mc.world.get_block(Vector3i(ax + 1, by + 2, az)).is_air(), "宝室应挖空")
	assert_eq(Mc.world.get_block(Vector3i(ax - 1, by, az)).def_id, _SANDSTONE, "跨缝西侧连续")
	assert_eq(Mc.world.get_block(Vector3i(ax, by, az)).def_id, _SANDSTONE, "跨缝东侧连续")
	assert_eq(Mc.world.get_block(Vector3i(ax + 10, by, az + 10)).def_id, _SANDSTONE, "基座角")

func test_pyramid_chunk_order_independence_and_isolated_slices() -> void:
	var c := _pyramid_case()
	if c.is_empty():
		return
	_install_rules("overworld", c["table"])
	var by: int = c["by"]
	var rev: Array = (c["cells"] as Array).duplicate()
	rev.reverse()
	var mixed := [c["cells"][2], c["cells"][1], c["cells"][3], c["cells"][0]]
	var runs: Array = []
	for order: Array in [c["cells"], rev, mixed]:
		_fresh_world(int(c["seed"]))
		_gen_all(order)
		runs.append(_capture(c["cells"], by - 12, by + 13))
	assert_gt((runs[0] as Dictionary).size(), 0, "合并捕获应非空")
	_assert_maps(runs[1], runs[0], "倒序生成")
	_assert_maps(runs[2], runs[0], "乱序生成")
	for c_v: Variant in c["cells"]:
		_fresh_world(int(c["seed"]))
		_gen(c_v)
		var own := _filter_by_chunk(runs[0], c_v)
		assert_gt(own.size(), 0, "每个相邻区块都应分到金字塔份额 %s" % str(c_v))
		_assert_maps(_capture([c_v], by - 12, by + 13), own, "孤立生成 %s 应恰为本区块份额" % str(c_v))

func test_mineshaft_template_stitches_across_four_chunks() -> void:
	var table := _table_for("mineshaft")
	_install_rules("overworld", table)
	var s := _start(_SEED, table["mineshaft"])
	var cells := _around(s)
	_fresh_world(_SEED)
	_gen_all(cells)
	var ax: int = s.x << 4
	var az: int = s.y << 4
	var want := _raster(_Gen.new()._mineshaft_pieces(ax, az))
	assert_eq(want.size(), 244, "24 宽坑道（地板 120 / 顶 72 / 立柱 48 / 火把 3 / 箱子 1）应恰 244 块")
	_assert_maps(_capture(cells, -18, -10), want, "废矿跨 4 区块拼合")
	assert_eq(Mc.world.get_block(Vector3i(ax - 1, -16, az)).def_id, &"minecraft:oak_planks",
		"坑道地板跨缝西侧连续")
	assert_eq(Mc.world.get_block(Vector3i(ax, -16, az)).def_id, &"minecraft:oak_planks",
		"坑道地板跨缝东侧连续")
	for y in range(-15, -11):
		assert_eq(Mc.world.get_block(Vector3i(ax, y, az + 2)).def_id, &"minecraft:oak_log",
			"支撑木梁立柱 y=%d" % y)
	assert_eq(Mc.world.get_block(Vector3i(ax, -15, az + 2)).get_prop(&"axis"), &"y")
	assert_eq(Mc.world.get_block(Vector3i(ax + 6, -15, az)).def_id, &"minecraft:chest", "矿车箱子")
	assert_eq(Mc.world.get_block(Vector3i(ax + 4, -15, az)).def_id, &"minecraft:torch", "坑道火把")
	assert_true(Mc.world.get_block(Vector3i(ax + 1, -14, az)).is_air(), "坑道走廊应挖空")

func test_gates_skip_structures() -> void:
	var table := _table_for("desert_pyramid")
	var cfg: Dictionary = table["desert_pyramid"]
	var s := _start(_SEED, cfg)
	var cells := _around(s)
	_install_rules("plains", table)
	_fresh_world(_SEED)
	_gen_all(cells)
	assert_eq(_capture(cells, 50, 95).size(), 0, "profile=plains 不应生成结构")
	var other := _seed_for_desert(false)
	assert_gte(other, 0, "应找到起点不在沙漠的 seed")
	if other >= 0:
		var other_cells := _around(_start(other, cfg))
		_install_rules("overworld", table)
		_fresh_world(other)
		_gen_all(other_cells)
		assert_eq(_capture(other_cells, 50, 95).size(), 0, "起点不在沙漠不应生成沙漠神殿")
	_install_rules("overworld", {})
	_fresh_world(_SEED)
	_gen_all(cells)
	assert_eq(_capture(cells, 50, 95).size(), 0, "缺 structure_spacing 键不应生成结构")
	_install_rules("overworld", {"desert_pyramid": {"spacing": 0, "separation": 4, "salt": 1}})
	_fresh_world(_SEED)
	_gen_all(cells)
	assert_eq(_capture(cells, 50, 95).size(), 0, "spacing<=0 不应生成结构")

func test_loot_fill_deterministic() -> void:
	var a := _loot_snapshot(_SEED)
	var b := _loot_snapshot(_SEED)
	assert_eq(a.size(), 27, "箱子容器应 27 格")
	var filled := 0
	for slot: String in a:
		if slot != _AIR:
			filled += 1
	assert_eq(filled, 2, "必中 2 条 + 必跳过 1 条应恰占 2 格")
	assert_eq(a, b, "同 seed 战利品应逐槽一致")

func _loot_snapshot(p_seed: int) -> Array:
	var table := _table_for("mineshaft")
	_install_rules("overworld", table)
	_fresh_world(p_seed)
	var s := _start(p_seed, table["mineshaft"])
	_gen(s)
	var gen := _Gen.new()
	var pool: Array = gen._pool([[1.0, "minecraft:bone", 2, 4], [1.0, "minecraft:iron_ingot", 1, 3],
		[0.0, "minecraft:coal", 1, 1]])
	var chest := Vector3i((s.x << 4) + 6, -15, s.y << 4)
	assert_eq(Mc.world.get_block(chest).def_id, &"minecraft:chest", "矿车箱子应已就位")
	_Engine._fill_loot(chest, pool)
	var inv := Mc.world.get_container(chest)
	assert_ne(inv, null, "战利品箱容器应已创建")
	if inv == null:
		return []
	var out: Array = []
	for i in range(inv.size):
		var st := inv.get_slot(i)
		out.append(_AIR if st.is_empty() else "%s x%d" % [String(st.item_id), st.count])
	return out

class StructBlocks extends RefCounted:
	const PACK_ID: StringName = &"test:structures"

	const DEF_PROPS := {
		&"minecraft:oak_log": {&"axis": [&"y", &"x", &"z"]},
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
	const ITEMS: Array[StringName] = [&"minecraft:bone", &"minecraft:iron_ingot", &"minecraft:coal"]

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
		for id in ITEMS:
			var item := McItemDef.new()
			item.id = id
			Mc.items.register(item)
		Mc.packs._end_pack(PACK_ID, true)
		Mc.packs._loading_id = &""

	static func rollback() -> void:
		Mc.blocks._rollback(PACK_ID)
		Mc.items._rollback(PACK_ID)
