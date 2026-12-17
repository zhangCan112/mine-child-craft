extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _GenTreesBiomes := preload("res://packs/vanilla/gen/trees_biomes.gd")
const _TreeFell := preload("res://packs/vanilla/tree_fell.gd")
const _TreeFallVisual := preload("res://packs/vanilla/tree_fall_visual.gd")
const _ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")

const VANILLA := "res://packs/vanilla"
const STONE_ID: StringName = &"minecraft:stone"
const _KINDS: Array[String] = ["oak", "birch", "spruce", "jungle", "acacia", "dark_oak", "pale_oak"]

func before_each() -> void:
	_WorldReset.reset_all(self, true)
	assert_true(Mc.packs.load(VANILLA), "vanilla 包载入")

func after_each() -> void:
	_WorldReset.reset_all(self, true)

func _log_id(kind: String) -> StringName:
	return StringName("minecraft:%s_log" % kind)

func _leaf_id(kind: String) -> StringName:
	return StringName("minecraft:%s_leaves" % kind)

func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func _gen_ring(nc: Vector2i, r: int) -> void:
	for dcx in range(-r, r + 1):
		for dcz in range(-r, r + 1):
			Mc.world._gen_chunk(nc.x + dcx, nc.y + dcz)

func _find(kind: String, min_lx := -1) -> Dictionary:
	for s in range(1, 60):
		for cx in range(-3, 4):
			for cz in range(-3, 4):
				for t_v: Variant in _GenTreesBiomes.tree_positions_for(s, cx, cz):
					var t: Dictionary = t_v
					if String(t.kind) != kind or int(t.lx) < min_lx:
						continue
					return {"seed": s, "nc": Vector2i(cx, cz), "t": t}
	return {}

func _trunk_xz(tree: Dictionary) -> Vector2i:
	return Vector2i((tree.nc.x << 4) + int(tree.t.lx), (tree.nc.y << 4) + int(tree.t.lz))

func _find_pair() -> Dictionary:
	for s in range(1, 60):
		for cx in range(-3, 4):
			for cz in range(-3, 4):
				var trees: Array = []
				for dcx in range(-1, 2):
					for dcz in range(-1, 2):
						for t_v: Variant in _GenTreesBiomes.tree_positions_for(s, cx + dcx, cz + dcz):
							trees.append({"t": t_v, "nc": Vector2i(cx + dcx, cz + dcz)})
				for a: Dictionary in trees:
					for b: Dictionary in trees:
						var d := _trunk_xz(a) - _trunk_xz(b)
						if d != Vector2i.ZERO and d.length() <= 6.0:
							return {"seed": s, "nc": Vector2i(cx, cz), "a": a, "b": b}
	return {}

func _survey(found: Dictionary, kind: String) -> Dictionary:
	var log_id := _log_id(kind)
	var leaf_id := _leaf_id(kind)
	var cells: Dictionary = _GenTreesBiomes.tree_cells(found.t, found.nc)
	var before: Dictionary = {}
	var part: Array[Vector3i] = []
	var trunk: Array[Vector3i] = []
	for c_v: Variant in cells["logs"]:
		var c: Vector3i = c_v
		if before.has(c):
			continue
		var id := Mc.world.get_block(c).def_id
		before[c] = id
		if id == log_id:
			part.append(c)
			trunk.append(c)
	for c_v: Variant in cells["leaves"]:
		var c: Vector3i = c_v
		if before.has(c):
			continue
		var id := Mc.world.get_block(c).def_id
		before[c] = id
		if id == leaf_id:
			part.append(c)
	return {"part": part, "before": before, "trunk": trunk}

func _leaf_cells(sv: Dictionary, kind: String) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	var before: Dictionary = sv["before"]
	for c_v: Variant in before.keys():
		if before[c_v] == _leaf_id(kind):
			out.append(c_v)
	return out

func _flush_break(pos: Vector3i, cause: StringName = &"player_break") -> void:
	assert_true(Mc.world.edit(pos, McBlockState.new(), cause))
	Mc.world._flush_edits()
	Mc.world._flush_edits()

func _def_id(pos: Vector3i) -> StringName:
	return Mc.world.get_block(pos).def_id

func _item_count(id: StringName) -> int:
	var n := 0
	for e_v: Variant in Mc.entities.all():
		var e: McEntity = e_v
		if e.def != null and e.def.id == &"mc:item":
			var s: Dictionary = e.data.get("stack", {})
			if StringName(String(s.get("item_id", ""))) == id:
				n += int(s.get("count", 0))
	return n

func _visual_nodes() -> Array:
	var out: Array = []
	for c in Mc.world.get_children():
		if c.get_script() == _TreeFallVisual:
			out.append(c)
	return out

func _assert_cleared(part: Array[Vector3i], label: String) -> void:
	for c_v: Variant in part:
		var c: Vector3i = c_v
		assert_true(Mc.world.get_block(c).is_air(), "%s：成员格 %s 应变空气" % [label, str(c)])

func _fell_check(found: Dictionary, kind: String, pick: int) -> void:
	Mc.world._set_seed(found.seed)
	_gen_ring(found.nc, 1)
	var log_id := _log_id(kind)
	var sv := _survey(found, kind)
	var part: Array[Vector3i] = sv["part"]
	var trunk: Array[Vector3i] = sv["trunk"]
	assert_gt(trunk.size(), 0, "%s：树干格应已生成" % kind)
	if trunk.is_empty():
		return
	var origin: Vector3i = trunk[0] if pick < 0 else trunk[mini(pick, trunk.size() - 1)]
	var groups: Array = [0]
	var singles: Array = [0]
	var s_group := Mc.events.on(&"block_group_broken",
		func(_o: Vector3i, _m: Array, _c: StringName) -> void: groups[0] = int(groups[0]) + 1)
	var s_one := Mc.events.on(&"block_broken",
		func(_p: Vector3i, _old: McBlockState, _pl: Variant) -> void: singles[0] = int(singles[0]) + 1)
	_flush_break(origin)
	await _ticks(2)
	Mc.events.off(s_group)
	Mc.events.off(s_one)
	_assert_cleared(part, kind)
	var before: Dictionary = sv["before"]
	for c_v: Variant in before.keys():
		var c: Vector3i = c_v
		if not part.has(c):
			assert_eq(_def_id(c), before[c], "%s：不属于该树的格 %s 不动" % [kind, str(c)])
	assert_eq(groups[0], 1, "%s：整树倒事件恰 1 次" % kind)
	assert_eq(singles[0], 1, "%s：整棵只发 1 次 block_broken" % kind)
	assert_eq(_item_count(log_id), trunk.size(), "%s：掉落数 = 树干格数" % kind)
	assert_eq(_visual_nodes().size(), 1, "%s：出现 1 个倒下动画节点" % kind)

func _species_case(kind: String, pick: int) -> void:
	var found := _find(kind)
	assert_false(found.is_empty(), "%s：应找到一棵树" % kind)
	if not found.is_empty():
		await _fell_check(found, kind, pick)

func test_oak_fells_whole_from_bottom_trunk_cell() -> void:
	await _species_case("oak", 0)

func test_birch_fells_whole_from_middle_trunk_cell() -> void:
	await _species_case("birch", 2)

func test_spruce_fells_whole_from_top_trunk_cell() -> void:
	await _species_case("spruce", 99)

func test_jungle_fells_whole_from_bottom_trunk_cell() -> void:
	await _species_case("jungle", 0)

func test_acacia_fells_whole_from_top_trunk_cell() -> void:
	await _species_case("acacia", 99)

func test_dark_oak_fells_whole_from_middle_trunk_cell() -> void:
	await _species_case("dark_oak", 2)

func test_pale_oak_fells_whole_from_bottom_trunk_cell() -> void:
	await _species_case("pale_oak", 0)

func test_neighbor_tree_stays_intact() -> void:
	var pick := _find_pair()
	assert_false(pick.is_empty(), "应找到相邻两棵树")
	if pick.is_empty():
		return
	Mc.world._set_seed(pick.seed)
	_gen_ring(pick.nc, 2)
	var kind_a := String(pick.a.t.kind)
	var kind_b := String(pick.b.t.kind)
	var sv_a := _survey(pick.a, kind_a)
	var sv_b := _survey(pick.b, kind_b)
	var part_a: Array[Vector3i] = sv_a["part"]
	var trunk_a: Array[Vector3i] = sv_a["trunk"]
	var trunk_b: Array[Vector3i] = sv_b["trunk"]
	assert_gt(trunk_a.size(), 0, "目标树树干应已生成")
	assert_gt(trunk_b.size(), 0, "邻树树干应已生成")
	if trunk_a.is_empty() or trunk_b.is_empty():
		return
	var before_b: Dictionary = sv_b["before"]
	_flush_break(trunk_a[0])
	await _ticks(2)
	_assert_cleared(part_a, "目标树")
	for c_v: Variant in sv_b["part"]:
		var c: Vector3i = c_v
		if not part_a.has(c):
			assert_eq(_def_id(c), before_b[c], "邻树（%s）成员格 %s 完好" % [kind_b, str(c)])

func test_cross_chunk_tree_cleared_on_both_chunks() -> void:
	var found := {}
	for kind in _KINDS:
		found = _find(kind, 14)
		if not found.is_empty():
			break
	assert_false(found.is_empty(), "应找到树冠跨进邻区块的树（lx ≥ 14）")
	if found.is_empty():
		return
	Mc.world._set_seed(found.seed)
	_gen_ring(found.nc, 1)
	var kind := String(found.t.kind)
	var sv := _survey(found, kind)
	var part: Array[Vector3i] = sv["part"]
	var trunk: Array[Vector3i] = sv["trunk"]
	assert_gt(trunk.size(), 0, "树干格应已生成")
	if trunk.is_empty():
		return
	var cross_n := 0
	for c_v: Variant in part:
		if Mc.world.chunk_of(c_v) != found.nc:
			cross_n += 1
	assert_gt(cross_n, 0, "该树应有成员格落在邻区块")
	_flush_break(trunk[0])
	await _ticks(2)
	_assert_cleared(part, "跨区块树")

func test_mined_and_replaced_members_skipped() -> void:
	var found := _find("spruce")
	assert_false(found.is_empty(), "spruce：应找到一棵树")
	if found.is_empty():
		return
	Mc.world._set_seed(found.seed)
	_gen_ring(found.nc, 1)
	var log_id := _log_id("spruce")
	var sv := _survey(found, "spruce")
	var trunk: Array[Vector3i] = sv["trunk"]
	var leaves := _leaf_cells(sv, "spruce")
	assert_gt(trunk.size(), 0, "树干格应已生成")
	assert_gt(leaves.size(), 1, "树叶格应已生成")
	if trunk.is_empty() or leaves.size() < 2:
		return
	var mined: Vector3i = leaves[0]
	var replaced: Vector3i = leaves[leaves.size() - 1]
	_flush_break(mined)
	assert_true(Mc.world.edit(replaced, Mc.blocks.state(STONE_ID), &"generation"))
	Mc.world._flush_edits()
	_flush_break(trunk[0])
	await _ticks(2)
	assert_true(Mc.world.get_block(mined).is_air(), "事先挖空的格保持空气")
	assert_eq(_def_id(replaced), STONE_ID, "替换成石头的成员格不被移除")
	assert_eq(_item_count(STONE_ID), 0, "石头不掉落")
	assert_eq(_item_count(log_id), trunk.size(), "掉落数 = 树干格数")

func test_columns_loaded_from_save_still_fell_whole() -> void:
	var found := _find("jungle")
	assert_false(found.is_empty(), "jungle：应找到一棵树")
	if found.is_empty():
		return
	Mc.world._set_seed(found.seed)
	_gen_ring(found.nc, 1)
	var kind := String(found.t.kind)
	var sv := _survey(found, kind)
	var part: Array[Vector3i] = sv["part"]
	var trunk: Array[Vector3i] = sv["trunk"]
	assert_gt(trunk.size(), 0, "树干格应已生成")
	if trunk.is_empty():
		return
	var olds: Array = []
	var coords: Array = []
	for dcx in range(-1, 2):
		for dcz in range(-1, 2):
			var c: Vector2i = found.nc + Vector2i(dcx, dcz)
			coords.append(c)
			olds.append(Mc.world._column_at(c))
	Mc.world._columns.clear()
	Mc.world._generators.clear()
	Mc.world._gen_owner.clear()
	Mc.world._set_seed(found.seed)
	for i in range(coords.size()):
		var old = olds[i]
		var cc: Vector2i = coords[i]
		var col := _ColumnScript.new(cc.x, cc.y)
		col.sections = old.sections
		col.heightmap = old.heightmap
		col.state = _ColumnScript._GENERATED
		Mc.world._put_column(cc, col)
	_flush_break(trunk[0])
	await _ticks(2)
	_assert_cleared(part, "读档装入的树")

func test_group_for_matches_species_trunk_and_rejects_others() -> void:
	var found := _find("birch")
	assert_false(found.is_empty(), "birch：应找到一棵树")
	if found.is_empty():
		return
	Mc.world._set_seed(found.seed)
	_gen_ring(found.nc, 1)
	var sv := _survey(found, "birch")
	var part: Array[Vector3i] = sv["part"]
	var trunk: Array[Vector3i] = sv["trunk"]
	var leaves := _leaf_cells(sv, "birch")
	assert_gt(trunk.size(), 1, "树干格应已生成")
	assert_gt(leaves.size(), 0, "树叶格应已生成")
	if trunk.size() < 2 or leaves.is_empty():
		return
	var inside := trunk[1]
	var group := _TreeFell.group_for(inside, Mc.world.get_block(inside), &"player_break")
	assert_false(group.is_empty(), "白桦树干格应认出整棵树")
	assert_true(group.has(trunk[0]), "返回值含该树其余树干格")
	for c_v: Variant in group:
		assert_true(part.has(c_v), "返回的成员格都属于该树：%s" % str(c_v))
	assert_eq(group.size(), part.size(), "返回值恰好是该树当前仍存在的树干与树叶，不重不漏")
	var leaf: Vector3i = leaves[0]
	assert_eq(_TreeFell.group_for(leaf, Mc.world.get_block(leaf), &"player_break").size(), 0,
		"挖树叶不触发整树倒")
	var air_pos := leaf + Vector3i(4, 0, 0)
	var stone := Mc.blocks.state(STONE_ID)
	assert_true(Mc.world.edit(air_pos, stone, &"generation"))
	Mc.world._flush_edits()
	assert_eq(_TreeFell.group_for(air_pos, Mc.world.get_block(air_pos), &"player_break").size(), 0,
		"非树干格返回空")
