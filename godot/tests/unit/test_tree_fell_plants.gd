extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _GenTreesBiomes := preload("res://packs/vanilla/gen/trees_biomes.gd")
const _M3 := preload("res://packs/vanilla/m3_behaviors.gd")
const _TreeFallVisual := preload("res://packs/vanilla/tree_fall_visual.gd")
const _ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")

const VANILLA := "res://packs/vanilla"
const STONE_ID: StringName = &"minecraft:stone"
const OAK_LOG: StringName = &"minecraft:oak_log"
const OAK_LEAVES: StringName = &"minecraft:oak_leaves"
const CACTUS: StringName = &"minecraft:cactus"
const BAMBOO: StringName = &"minecraft:bamboo"
const JUNGLE_LOG: StringName = &"minecraft:jungle_log"
const BASE_Y: int = 120

func before_each() -> void:
	_WorldReset.reset_all(self, true)
	assert_true(Mc.packs.load(VANILLA), "vanilla 包载入")

func after_each() -> void:
	_WorldReset.reset_all(self, true)

func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func _stage() -> void:
	Mc.world._set_seed(1)
	for dcx in range(-1, 2):
		for dcz in range(-1, 2):
			Mc.world._gen_chunk(dcx, dcz)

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

func _spawn_column(x: int, y0: int, z: int, count: int, id: StringName) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	assert_true(Mc.world.edit(Vector3i(x, y0 - 1, z), Mc.blocks.state(STONE_ID), &"generation"))
	var st := Mc.blocks.state(id)
	for i in range(count):
		var p := Vector3i(x, y0 + i, z)
		assert_true(Mc.world.edit(p, st, &"generation"))
		out.append(p)
	return out

func _assert_all_air(cells: Array, label: String) -> void:
	for c_v: Variant in cells:
		var c: Vector3i = c_v
		assert_true(Mc.world.get_block(c).is_air(), "%s：%s 应变空气" % [label, str(c)])

func _seed_for_h(target: int) -> int:
	for s in range(1, 400):
		var r := RandomNumberGenerator.new()
		r.seed = s
		if r.randi_range(4, 6) == target:
			return s
	return 1

func _sapling_cells(base: Vector3i) -> Dictionary:
	var logs: Array[Vector3i] = []
	var y := base.y
	while _def_id(Vector3i(base.x, y, base.z)) == OAK_LOG:
		logs.append(Vector3i(base.x, y, base.z))
		y += 1
	var leaves: Array[Vector3i] = []
	for dx in range(-2, 3):
		for dz in range(-2, 3):
			for dy in range(2, 9):
				var c := Vector3i(base.x + dx, base.y + dy, base.z + dz)
				if _def_id(c) == OAK_LEAVES:
					leaves.append(c)
	return {"logs": logs, "leaves": leaves}

func _grow_sapling_oak(base: Vector3i, h: int) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = _seed_for_h(h)
	_M3._grow_oak(base, rng)
	Mc.world._flush_edits()
	Mc.world._flush_edits()

func test_sapling_grown_oak_fells_whole_for_each_height() -> void:
	_stage()
	var bases: Array[Vector3i] = [Vector3i(2, BASE_Y, 2), Vector3i(10, BASE_Y, 2), Vector3i(18, BASE_Y, 2)]
	var picks: Array = [0, 2, 99]
	var total_logs := 0
	for idx in range(3):
		var target_h: int = 4 + idx
		total_logs += target_h
		var base: Vector3i = bases[idx]
		_grow_sapling_oak(base, target_h)
		var cells := _sapling_cells(base)
		var logs: Array[Vector3i] = cells["logs"]
		var leaves: Array[Vector3i] = cells["leaves"]
		assert_eq(logs.size(), target_h, "树苗橡树 h=%d 树干格数" % target_h)
		assert_gt(leaves.size(), 20, "树苗橡树 h=%d 树叶已长出" % target_h)
		var pick: int = picks[idx]
		var origin: Vector3i = logs[0] if pick < 0 else logs[mini(pick, logs.size() - 1)]
		var groups: Array = [0]
		var singles: Array = [0]
		var s_group := Mc.events.on(&"block_group_broken",
			func(_o: Vector3i, _m: Array, _c: StringName) -> void: groups[0] = int(groups[0]) + 1)
		var s_one := Mc.events.on(&"block_broken",
			func(_p: Vector3i, _old: McBlockState, _pl: Variant) -> void: singles[0] = int(singles[0]) + 1)
		var vis_before := _visual_nodes().size()
		_flush_break(origin)
		await _ticks(2)
		Mc.events.off(s_group)
		Mc.events.off(s_one)
		_assert_all_air(logs, "树苗橡树 h=%d 树干" % target_h)
		_assert_all_air(leaves, "树苗橡树 h=%d 树叶" % target_h)
		assert_eq(groups[0], 1, "树苗橡树 h=%d 整株事件恰 1 次" % target_h)
		assert_eq(singles[0], 1, "树苗橡树 h=%d 只发 1 次 block_broken" % target_h)
		assert_eq(_item_count(OAK_LOG), total_logs, "树苗橡树 h=%d 累计掉落数 = 累计树干格数" % target_h)
		assert_eq(_visual_nodes().size(), vis_before + 1, "树苗橡树 h=%d 出现 1 个倒下动画节点" % target_h)

func test_sapling_oak_replaced_cell_untouched_and_neighbor_tree_intact() -> void:
	_stage()
	var a := Vector3i(2, BASE_Y, 2)
	var b := Vector3i(8, BASE_Y, 2)
	_grow_sapling_oak(a, 5)
	_grow_sapling_oak(b, 5)
	var ca := _sapling_cells(a)
	var cb := _sapling_cells(b)
	var logs_a: Array[Vector3i] = ca["logs"]
	var leaves_a: Array[Vector3i] = ca["leaves"]
	var logs_b: Array[Vector3i] = cb["logs"]
	var leaves_b: Array[Vector3i] = cb["leaves"]
	assert_gt(leaves_a.size(), 20, "A 树叶已长出")
	assert_gt(leaves_b.size(), 20, "B 树叶已长出")
	var replaced: Vector3i = leaves_a[0]
	assert_true(Mc.world.edit(replaced, Mc.blocks.state(STONE_ID), &"generation"))
	Mc.world._flush_edits()
	var before_b := {}
	for c_v: Variant in [logs_b, leaves_b]:
		for c: Vector3i in c_v:
			before_b[c] = _def_id(c)
	_flush_break(logs_a[1])
	await _ticks(2)
	assert_eq(_def_id(replaced), STONE_ID, "替换成石头的树叶格不动")
	assert_eq(_item_count(STONE_ID), 0, "石头不掉落")
	for c_v: Variant in logs_a:
		if c_v != replaced:
			assert_true(Mc.world.get_block(c_v).is_air(), "A 树干 %s 应空气" % str(c_v))
	for c_v: Variant in leaves_a:
		if c_v != replaced:
			assert_true(Mc.world.get_block(c_v).is_air(), "A 树叶 %s 应空气" % str(c_v))
	assert_eq(_item_count(OAK_LOG), logs_a.size(), "A 掉落数 = 树干格数")
	for c_v: Variant in before_b.keys():
		var c: Vector3i = c_v
		assert_eq(_def_id(c), before_b[c], "邻树成员 %s 完好" % str(c))

func test_player_built_oak_log_pillar_and_sparse_leaves_not_felled() -> void:
	_stage()
	var col1 := _spawn_column(2, BASE_Y, 2, 5, OAK_LOG)
	Mc.world._flush_edits()
	_flush_break(col1[2])
	for i in [0, 1, 3, 4]:
		assert_eq(_def_id(col1[i]), OAK_LOG, "无叶原木柱其余格不被整株移除")
	assert_eq(_item_count(OAK_LOG), 1, "只掉 1 根原木")
	var col2 := _spawn_column(10, BASE_Y, 2, 5, OAK_LOG)
	var leaf := Mc.blocks.state(OAK_LEAVES)
	for off: Vector3i in [Vector3i(1, 3, 0), Vector3i(-1, 3, 0), Vector3i(0, 3, 1)]:
		assert_true(Mc.world.edit(col2[0] + off, leaf, &"generation"))
	Mc.world._flush_edits()
	_flush_break(col2[2])
	for i in [0, 1, 3, 4]:
		assert_eq(_def_id(col2[i]), OAK_LOG, "少量树叶不构成树")
	assert_eq(_item_count(OAK_LOG), 2, "两处各掉 1 根原木")
	assert_eq(_visual_nodes().size(), 0, "无倒下动画")

func _find_kind(kind: String, min_th: int) -> Dictionary:
	for s in range(1, 60):
		for cx in range(-4, 5):
			for cz in range(-4, 5):
				for t_v: Variant in _GenTreesBiomes.tree_positions_for(s, cx, cz):
					var t: Dictionary = t_v
					if String(t.kind) == kind and int(t.th) >= min_th:
						return {"seed": s, "nc": Vector2i(cx, cz), "t": t}
	return {}

func test_generated_cactus_column_fells_whole() -> void:
	var found := _find_kind("cactus", 3)
	if found.is_empty():
		found = _find_kind("cactus", 2)
	assert_false(found.is_empty(), "应找到沙漠仙人掌")
	if found.is_empty():
		return
	Mc.world._set_seed(found.seed)
	for dcx in range(-1, 2):
		for dcz in range(-1, 2):
			Mc.world._gen_chunk(found.nc.x + dcx, found.nc.y + dcz)
	var cells: Array = _GenTreesBiomes.tree_cells(found.t, found.nc)["logs"]
	var col: Array[Vector3i] = []
	for c_v: Variant in cells:
		var c: Vector3i = c_v
		if _def_id(c) == CACTUS:
			col.append(c)
	assert_gt(col.size(), 1, "仙人掌柱应有 ≥2 格")
	if col.size() < 2:
		return
	var origin: Vector3i = col[col.size() >> 1]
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
	_assert_all_air(col, "仙人掌柱")
	assert_eq(groups[0], 1, "仙人掌整株事件恰 1 次")
	assert_eq(singles[0], 1, "仙人掌只发 1 次 block_broken")
	assert_eq(_item_count(CACTUS), col.size(), "仙人掌掉落数 = 柱子格数")
	assert_eq(_visual_nodes().size(), 1, "仙人掌出现 1 个倒下动画节点")

func test_placed_bamboo_column_fells_whole_and_neighbor_column_intact() -> void:
	_stage()
	var col := _spawn_column(2, BASE_Y, 2, 5, BAMBOO)
	var other := _spawn_column(4, BASE_Y, 2, 3, BAMBOO)
	Mc.world._flush_edits()
	var groups: Array = [0]
	var singles: Array = [0]
	var s_group := Mc.events.on(&"block_group_broken",
		func(_o: Vector3i, _m: Array, _c: StringName) -> void: groups[0] = int(groups[0]) + 1)
	var s_one := Mc.events.on(&"block_broken",
		func(_p: Vector3i, _old: McBlockState, _pl: Variant) -> void: singles[0] = int(singles[0]) + 1)
	_flush_break(col[2])
	await _ticks(2)
	Mc.events.off(s_group)
	Mc.events.off(s_one)
	_assert_all_air(col, "竹子柱")
	assert_eq(groups[0], 1, "竹子整株事件恰 1 次")
	assert_eq(singles[0], 1, "竹子只发 1 次 block_broken")
	assert_eq(_item_count(BAMBOO), col.size(), "竹子掉落数 = 柱子格数")
	assert_eq(_visual_nodes().size(), 1, "竹子出现 1 个倒下动画节点")
	for c_v: Variant in other:
		assert_eq(_def_id(c_v), BAMBOO, "相邻竹子列 %s 不受影响" % str(c_v))

func _find_jungle_bamboo() -> Dictionary:
	var tries := 0
	for s in range(1, 21):
		Mc.world._set_seed(s)
		Mc.world._columns.clear()
		Mc.world._gen_warned.clear()
		for cx in range(-6, 7):
			for cz in range(-6, 7):
				for t_v: Variant in _GenTreesBiomes.tree_positions_for(s, cx, cz):
					var t: Dictionary = t_v
					if String(t.kind) != "jungle":
						continue
					if tries >= 12:
						return {}
					tries += 1
					var nc := Vector2i(cx, cz)
					for dcx in range(-1, 2):
						for dcz in range(-1, 2):
							Mc.world._gen_chunk(nc.x + dcx, nc.y + dcz)
					var tx: int = (nc.x << 4) + int(t.lx)
					var tz: int = (nc.y << 4) + int(t.lz)
					var base_y: int = int(t.base)
					for off: Vector2i in [Vector2i(2, 0), Vector2i(-2, 1)]:
						var bx: int = tx + off.x
						var bz: int = tz + off.y
						var run: Array[Vector3i] = []
						var y: int = base_y + 1
						while _def_id(Vector3i(bx, y, bz)) == BAMBOO:
							run.append(Vector3i(bx, y, bz))
							y += 1
						if run.size() >= 2:
							return {"tree": {"t": t, "nc": nc}, "side": run}
	return {}

func test_jungle_side_bamboo_fells_whole() -> void:
	var pick := _find_jungle_bamboo()
	assert_false(pick.is_empty(), "应找到带侧生竹的丛林树")
	if pick.is_empty():
		return
	var side: Array[Vector3i] = pick.side
	var logs: Array = _GenTreesBiomes.tree_cells(pick.tree.t, pick.tree.nc)["logs"]
	var tree_logs: Array[Vector3i] = []
	for c_v: Variant in logs:
		if _def_id(c_v) == JUNGLE_LOG:
			tree_logs.append(c_v)
	assert_gt(tree_logs.size(), 0, "丛林树干应已生成")
	var groups: Array = [0]
	var s_group := Mc.events.on(&"block_group_broken",
		func(_o: Vector3i, _m: Array, _c: StringName) -> void: groups[0] = int(groups[0]) + 1)
	var origin: Vector3i = side[side.size() >> 1]
	_flush_break(origin)
	await _ticks(2)
	Mc.events.off(s_group)
	_assert_all_air(side, "丛林侧生竹")
	assert_eq(groups[0], 1, "侧生竹整株事件恰 1 次")
	assert_eq(_item_count(BAMBOO), side.size(), "侧生竹掉落数 = 竹柱格数")
	assert_eq(_visual_nodes().size(), 1, "侧生竹出现 1 个倒下动画节点")
	for c_v: Variant in tree_logs:
		assert_eq(_def_id(c_v), JUNGLE_LOG, "旁边丛林树干 %s 不受影响" % str(c_v))

func test_replaced_cell_in_bamboo_column_untouched() -> void:
	_stage()
	var col := _spawn_column(2, BASE_Y, 2, 5, BAMBOO)
	assert_true(Mc.world.edit(col[4], Mc.blocks.state(STONE_ID), &"generation"))
	Mc.world._flush_edits()
	_flush_break(col[1])
	await _ticks(2)
	for i in [0, 2, 3]:
		assert_true(Mc.world.get_block(col[i]).is_air(), "竹子柱成员 %s 应空气" % str(col[i]))
	assert_eq(_def_id(col[4]), STONE_ID, "替换成石头的格不动")
	assert_eq(_item_count(STONE_ID), 0, "石头不掉落")
	assert_eq(_item_count(BAMBOO), 4, "掉落的竹子 = 被移除的竹子格数")
	var col2 := _spawn_column(10, BASE_Y, 2, 5, BAMBOO)
	assert_true(Mc.world.edit(col2[2], Mc.blocks.state(STONE_ID), &"generation"))
	Mc.world._flush_edits()
	_flush_break(col2[0])
	await _ticks(2)
	assert_true(Mc.world.get_block(col2[1]).is_air(), "石头上方一段随被砍段同倒")
	assert_eq(_def_id(col2[2]), STONE_ID, "柱中石头不动")
	assert_eq(_def_id(col2[3]), BAMBOO, "石头隔开的另一段不随倒")
	assert_eq(_def_id(col2[4]), BAMBOO, "石头隔开的另一段不随倒")

func test_columns_loaded_from_save_fell_whole() -> void:
	_stage()
	var base := Vector3i(2, BASE_Y, 2)
	_grow_sapling_oak(base, 5)
	var col_b := _spawn_column(10, BASE_Y, 2, 5, BAMBOO)
	Mc.world._flush_edits()
	var ca := _sapling_cells(base)
	var logs: Array[Vector3i] = ca["logs"]
	var leaves: Array[Vector3i] = ca["leaves"]
	assert_gt(leaves.size(), 20, "树苗树树叶已长出")
	var olds: Array = []
	for dcx in range(-1, 2):
		for dcz in range(-1, 2):
			olds.append(Mc.world._column_at(Vector2i(dcx, dcz)))
	Mc.world._columns.clear()
	Mc.world._generators.clear()
	Mc.world._gen_owner.clear()
	Mc.world._set_seed(1)
	var i := 0
	for dcx in range(-1, 2):
		for dcz in range(-1, 2):
			var old = olds[i]
			i += 1
			var col := _ColumnScript.new(dcx, dcz)
			col.sections = old.sections
			col.heightmap = old.heightmap
			col.state = _ColumnScript._GENERATED
			Mc.world._put_column(Vector2i(dcx, dcz), col)
	_flush_break(logs[2])
	_flush_break(col_b[1])
	await _ticks(2)
	_assert_all_air(logs, "读档树苗树树干")
	_assert_all_air(leaves, "读档树苗树树叶")
	_assert_all_air(col_b, "读档竹子柱")

func test_explosion_fells_sapling_oak_and_bamboo_column() -> void:
	_stage()
	var base := Vector3i(2, BASE_Y, 2)
	_grow_sapling_oak(base, 6)
	var bcol := _spawn_column(10, BASE_Y, 2, 10, BAMBOO)
	Mc.world._flush_edits()
	var ca := _sapling_cells(base)
	var logs: Array[Vector3i] = ca["logs"]
	var leaves: Array[Vector3i] = ca["leaves"]
	assert_gt(leaves.size(), 20, "树苗树树叶已长出")
	var causes: Array = []
	var sub := Mc.events.on(&"block_group_broken",
		func(_o: Vector3i, _m: Array, c: StringName) -> void: causes.append(c))
	Mc.world.explode(Vector3(base.x + 0.5, base.y + 0.5, base.z + 0.5), 2.0)
	Mc.world._flush_edits()
	Mc.world._flush_edits()
	await _ticks(2)
	_assert_all_air(logs, "爆炸树苗树树干")
	_assert_all_air(leaves, "爆炸树苗树树叶")
	assert_eq(causes.size(), 1, "树苗树整株事件恰 1 次")
	if causes.size() > 0:
		assert_eq(causes[0], &"explosion", "树苗树 cause = explosion")
	causes.clear()
	Mc.world.explode(Vector3(bcol[0].x + 0.5, bcol[0].y + 0.5, bcol[0].z + 0.5), 2.0)
	Mc.world._flush_edits()
	Mc.world._flush_edits()
	await _ticks(2)
	Mc.events.off(sub)
	_assert_all_air(bcol, "爆炸竹子柱")
	assert_false(causes.is_empty(), "竹子柱整株事件发出")
	if not causes.is_empty():
		assert_eq(causes[0], &"explosion", "竹子 cause = explosion")
