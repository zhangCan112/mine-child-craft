extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")
const _TreeFell := preload("res://packs/vanilla/tree_fell.gd")
const _TreeFallVisual := preload("res://packs/vanilla/tree_fall_visual.gd")

const VANILLA := "res://packs/vanilla"
const LOG_ID: StringName = &"minecraft:oak_log"
const LEAF_ID: StringName = &"minecraft:oak_leaves"
const STONE_ID: StringName = &"minecraft:stone"

var _player: McPlayer = null

class RefTrees extends McGenerator:
	const _TreesRef := preload("res://packs/vanilla/gen/trees_oak.gd")
	const _CORNER_KEYS: Array = [[-2, -2], [2, -2], [-2, 2], [2, 2]]
	func _init() -> void:
		stage = &"decorate"
		priority = 20
	func apply(chunk_pos: Vector2i, world: McWorld, _rng: RandomNumberGenerator) -> void:
		var log_b := Mc.blocks.state(&"minecraft:oak_log")
		var leaf_b := Mc.blocks.state(&"minecraft:oak_leaves")
		var wseed: int = world.seed
		for dcx in range(-1, 2):
			for dcz in range(-1, 2):
				var nc := chunk_pos + Vector2i(dcx, dcz)
				for t in _TreesRef.tree_positions_for(wseed, nc.x, nc.y):
					var tx: int = (nc.x << 4) + int(t.lx)
					var tz: int = (nc.y << 4) + int(t.lz)
					var base: int = t.base
					var th: int = t.th
					for y in range(base + 1, base + th + 1):
						_edit_own(chunk_pos, world, Vector3i(tx, y, tz), log_b)
					for li in range(2):
						var ly: int = base + th - 2 + li
						for lx2 in range(-2, 3):
							for lz2 in range(-2, 3):
								if lx2 == 0 and lz2 == 0:
									continue
								if absi(lx2) == 2 and absi(lz2) == 2:
									var ci: int = _CORNER_KEYS.find([lx2, lz2])
									if t.corners[li * 4 + ci]:
										continue
								_leaf_own(chunk_pos, world, Vector3i(tx + lx2, ly, tz + lz2), leaf_b)
					for lx2 in range(-1, 2):
						for lz2 in range(-1, 2):
							if lx2 == 0 and lz2 == 0:
								continue
							_leaf_own(chunk_pos, world, Vector3i(tx + lx2, base + th, tz + lz2), leaf_b)
					for d in [Vector2i.ZERO, Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
						_leaf_own(chunk_pos, world, Vector3i(tx + d.x, base + th + 1, tz + d.y), leaf_b)
	func _edit_own(chunk_pos: Vector2i, world: McWorld, pos: Vector3i, block: McBlockState) -> void:
		if world.chunk_of(pos) == chunk_pos:
			world.edit(pos, block, &"generation")
	func _leaf_own(chunk_pos: Vector2i, world: McWorld, pos: Vector3i, block: McBlockState) -> void:
		if world.chunk_of(pos) == chunk_pos and world.get_block(pos).is_air():
			world.edit(pos, block, &"generation")

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))

func after_each() -> void:
	Mc.game.player = null
	if _player != null and is_instance_valid(_player):
		_player.free()
	_player = null
	_WorldReset.reset_all(self)

func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func _fresh(p_seed: int, with_trees := true) -> void:
	Mc.world._columns.clear()
	Mc.world._generators.clear()
	Mc.world._gen_owner.clear()
	Mc.world._gen_warned.clear()
	Mc.world._generating_on = false
	Mc.world._set_seed(p_seed)
	for sc in [_GenTerrain, _GenWater, _GenCoal]:
		Mc.world.register_generator(sc.new())
	if with_trees:
		Mc.world.register_generator(_GenTrees.new())

func _gen3(nc: Vector2i) -> void:
	for dcx in range(-1, 2):
		for dcz in range(-1, 2):
			Mc.world._gen_chunk(nc.x + dcx, nc.y + dcz)

func _find_tree(min_lx: int = 0) -> Dictionary:
	for s in range(1, 60):
		for cx in range(-3, 4):
			for cz in range(-3, 4):
				for t_v: Variant in _GenTrees.tree_positions_for(s, cx, cz):
					var t: Dictionary = t_v
					if int(t.lx) >= min_lx:
						return {"seed": s, "nc": Vector2i(cx, cz), "t": t}
	return {}

func _cells(found: Dictionary) -> Array:
	return _GenTrees.tree_cells(found.t, found.nc)

func _log_cells(found: Dictionary) -> Array:
	return _cells(found).slice(0, int(found.t.th))

func _leaf_cells(found: Dictionary) -> Array:
	return _cells(found).slice(int(found.t.th))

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

func test_break_mid_trunk_fells_tree_and_drops_logs() -> void:
	var found := _find_tree()
	assert_false(found.is_empty(), "应找到一棵树")
	_fresh(found.seed)
	_gen3(found.nc)
	var logs := _log_cells(found)
	var cells := _cells(found)
	var mid: Vector3i = logs[logs.size() >> 1]
	_flush_break(mid)
	await _ticks(2)
	for c_v: Variant in cells:
		var c: Vector3i = c_v
		assert_true(Mc.world.get_block(c).is_air(), "成员格 %s 应变空气" % str(c))
	assert_eq(_item_count(LOG_ID), logs.size(), "oak_log 掉落数 = 原木格数")

func test_break_top_log_fells_tree() -> void:
	var found := _find_tree()
	assert_false(found.is_empty(), "应找到一棵树")
	_fresh(found.seed)
	_gen3(found.nc)
	var logs := _log_cells(found)
	var cells := _cells(found)
	_flush_break(logs[logs.size() - 1])
	await _ticks(2)
	for c_v: Variant in cells:
		var c: Vector3i = c_v
		assert_true(Mc.world.get_block(c).is_air(), "顶节树干也整棵清空 %s" % str(c))
	assert_eq(_item_count(LOG_ID), logs.size(), "oak_log 掉落数 = 原木格数")

func test_leaf_break_does_not_fell_tree() -> void:
	var found := _find_tree()
	assert_false(found.is_empty(), "应找到一棵树")
	_fresh(found.seed)
	_gen3(found.nc)
	var logs := _log_cells(found)
	var leaves := _leaf_cells(found)
	_flush_break(leaves[0])
	await _ticks(2)
	assert_true(Mc.world.get_block(leaves[0]).is_air(), "只少挖掉的那格树叶")
	for l_v: Variant in logs:
		assert_eq(_def_id(l_v), LOG_ID, "挖树叶原木不倒")
	for i in range(1, leaves.size()):
		assert_eq(_def_id(leaves[i]), LEAF_ID, "其余树叶保持")
	assert_eq(_item_count(LOG_ID), 0, "无原木掉落")

func test_neighbor_tree_unaffected() -> void:
	var pick := {}
	for s in range(1, 60):
		for cx in range(-3, 4):
			var trees: Array = []
			for dcx in range(-1, 2):
				for dcz in range(-1, 2):
					for t_v: Variant in _GenTrees.tree_positions_for(s, cx + dcx, dcz):
						trees.append({"t": t_v, "nc": Vector2i(cx + dcx, dcz)})
			if trees.size() >= 2:
				var a: Dictionary = trees[0]
				var b: Dictionary = trees[1]
				var ta: Vector2i = Vector2i((a.nc.x << 4) + int(a.t.lx), (a.nc.y << 4) + int(a.t.lz))
				var tb: Vector2i = Vector2i((b.nc.x << 4) + int(b.t.lx), (b.nc.y << 4) + int(b.t.lz))
				if ta != tb:
					pick = {"seed": s, "nc": Vector2i(cx, 0), "a": a, "b": b}
					break
		if not pick.is_empty():
			break
	assert_false(pick.is_empty(), "应找到相邻两棵树")
	if pick.is_empty():
		return
	_fresh(pick.seed)
	_gen3(pick.nc)
	var cells_b := _GenTrees.tree_cells(pick.b.t, pick.b.nc)
	var th_b := int(pick.b.t.th)
	var logs_b := cells_b.slice(0, th_b)
	var leaves_b := cells_b.slice(th_b)
	var cells_a := _GenTrees.tree_cells(pick.a.t, pick.a.nc)
	var logs_a := cells_a.slice(0, int(pick.a.t.th))
	var shared := {}
	for c_v: Variant in cells_b:
		shared[c_v] = true
	var before := {}
	for c_v: Variant in cells_a:
		var c: Vector3i = c_v
		before[c] = _def_id(c)
	_flush_break(logs_a[0])
	await _ticks(2)
	for l_v: Variant in logs_b:
		var l: Vector3i = l_v
		if not shared.has(l):
			assert_eq(_def_id(l), LOG_ID, "邻树原木无损 %s" % str(l))
	for lf_v: Variant in leaves_b:
		var lf: Vector3i = lf_v
		if not shared.has(lf):
			assert_eq(_def_id(lf), LEAF_ID, "邻树树叶无损 %s" % str(lf))
	for c_v: Variant in cells_a:
		var c: Vector3i = c_v
		if before[c] == LOG_ID or before[c] == LEAF_ID:
			assert_true(Mc.world.get_block(c).is_air(), "目标树整棵清空 %s" % str(c))
		else:
			assert_eq(_def_id(c), before[c], "生成时未属于目标树的格不动 %s" % str(c))

func test_cross_chunk_tree_cleared_on_both_chunks() -> void:
	var found := _find_tree(14)
	assert_false(found.is_empty(), "应找到树冠跨界的树（lx ≥ 14）")
	if found.is_empty():
		return
	_fresh(found.seed)
	_gen3(found.nc)
	var cells := _cells(found)
	var logs := _log_cells(found)
	var nc: Vector2i = found.nc
	var cross_n := 0
	for c_v: Variant in cells:
		if Mc.world.chunk_of(c_v) != nc:
			cross_n += 1
	assert_gt(cross_n, 0, "树冠应跨进邻列")
	_flush_break(logs[0])
	await _ticks(2)
	for c_v: Variant in cells:
		var c: Vector3i = c_v
		assert_true(Mc.world.get_block(c).is_air(), "跨区块树两区块都清干净 %s" % str(c))

func test_put_column_restored_tree_falls() -> void:
	var found := _find_tree()
	assert_false(found.is_empty(), "应找到一棵树")
	_fresh(found.seed)
	_gen3(found.nc)
	var nc: Vector2i = found.nc
	var old = Mc.world._column_at(nc)
	assert_not_null(old, "本列已生成")
	_fresh(found.seed, false)
	var col := ColumnScript.new(nc.x, nc.y)
	col.sections = old.sections
	col.heightmap = old.heightmap
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(nc, col)
	var logs := _log_cells(found)
	var cells := _cells(found)
	_flush_break(logs[0])
	await _ticks(2)
	for c_v: Variant in cells:
		var c: Vector3i = c_v
		if Mc.world.chunk_of(c) == nc:
			assert_true(Mc.world.get_block(c).is_air(), "读档装入的列照常整棵倒 %s" % str(c))

func test_explosion_fells_tree() -> void:
	var found := _find_tree()
	assert_false(found.is_empty(), "应找到一棵树")
	_fresh(found.seed)
	_gen3(found.nc)
	var cells := _cells(found)
	var logs := _log_cells(found)
	var causes: Array = []
	var sub := Mc.events.on(&"block_group_broken", func(_o: Vector3i, _m: Array, cause: StringName) -> void:
		causes.append(cause))
	var center: Vector3 = Vector3(logs[0]) + Vector3(0.5, 0.5, 0.5)
	Mc.world.explode(center, 2.0)
	Mc.world._flush_edits()
	Mc.world._flush_edits()
	await _ticks(2)
	Mc.events.off(sub)
	assert_gt(causes.size(), 0, "爆炸触发整树倒事件")
	for c_v2: Variant in causes:
		assert_eq(c_v2, &"explosion", "cause = explosion")
	for c_v: Variant in cells:
		var c: Vector3i = c_v
		assert_true(Mc.world.get_block(c).is_air(), "爆炸炸树干整棵倒 %s" % str(c))

func test_premined_and_replaced_members_skipped() -> void:
	var found := _find_tree()
	assert_false(found.is_empty(), "应找到一棵树")
	_fresh(found.seed)
	_gen3(found.nc)
	var logs := _log_cells(found)
	var leaves := _leaf_cells(found)
	var mined: Vector3i = leaves[0]
	var replaced: Vector3i = leaves[1]
	_flush_break(mined)
	assert_true(Mc.world.edit(replaced, Mc.blocks.state(STONE_ID), &"generation"))
	Mc.world._flush_edits()
	_flush_break(logs[0])
	await _ticks(2)
	assert_true(Mc.world.get_block(mined).is_air(), "事先挖空的格保持空气")
	assert_eq(_def_id(replaced), STONE_ID, "替换成石头的成员格不被移除")
	assert_eq(_item_count(STONE_ID), 0, "石头不掉落")
	assert_eq(_item_count(LOG_ID), logs.size(), "oak_log 掉落数仍 = 原木格数")

func test_group_for_filter_and_non_log_reject() -> void:
	var found := _find_tree()
	assert_false(found.is_empty(), "应找到一棵树")
	_fresh(found.seed)
	_gen3(found.nc)
	var logs := _log_cells(found)
	var leaves := _leaf_cells(found)
	var mined: Vector3i = leaves[0]
	var replaced: Vector3i = leaves[1]
	_flush_break(mined)
	assert_true(Mc.world.edit(replaced, Mc.blocks.state(STONE_ID), &"generation"))
	Mc.world._flush_edits()
	var state := Mc.world.get_block(logs[0])
	var group := _TreeFell.group_for(logs[0], state, &"player_break")
	assert_false(group.has(mined), "空气格不在 group_for 返回值里")
	assert_false(group.has(replaced), "被替换的格不在 group_for 返回值里")
	assert_true(group.has(logs[1]), "其余原木在返回值里")
	assert_eq(_TreeFell.group_for(leaves[2], Mc.world.get_block(leaves[2]), &"player_break").size(),
		0, "挖树叶 group_for 返回空")
	assert_eq(_TreeFell.group_for(replaced, Mc.world.get_block(replaced), &"player_break").size(),
		0, "非原木格 group_for 返回空")

func test_visual_node_boxes_direction_and_release() -> void:
	var found := _find_tree()
	assert_false(found.is_empty(), "应找到一棵树")
	_fresh(found.seed)
	_gen3(found.nc)
	var cells := _cells(found)
	var logs := _log_cells(found)
	var origin: Vector3i = logs[0]
	var got: Array = []
	var sub := Mc.events.on(&"block_group_broken", func(_o: Vector3i, members: Array, _c: StringName) -> void:
		got.append(members))
	_flush_break(origin)
	await _ticks(1)
	Mc.events.off(sub)
	var nodes := _visual_nodes()
	assert_eq(nodes.size(), 1, "事件后出现 1 个动画节点")
	if nodes.size() != 1 or got.size() != 1:
		return
	var n: Node3D = nodes[0]
	assert_false((got[0] as Array).has(origin), "载荷成员不含被砍的 origin 格")
	assert_eq((n as Node3D).box_count(), (got[0] as Array).size(), "盒数 = 事件成员数（不含已挖掉的 origin）")
	assert_eq((n as Node3D).fall_dir, Vector3(1, 0, 0), "玩家空 → 倒向 +X")
	assert_eq((n as Node3D).fall_axis, Vector3(0, 0, -1), "旋转轴 = 竖直轴 × +X")
	var guard := 0
	while is_instance_valid(n) and guard < 900:
		guard += 1
		await get_tree().physics_frame
		await get_tree().process_frame
	assert_lt(guard, 900, "动画在 tree_fall_seconds + 余量内结束")
	assert_false(is_instance_valid(n), "动画节点已释放")
	assert_eq(_visual_nodes().size(), 0, "Mc.world 下无残留动画节点")

func test_visual_node_falls_away_from_player() -> void:
	var found := _find_tree()
	assert_false(found.is_empty(), "应找到一棵树")
	_fresh(found.seed)
	_gen3(found.nc)
	var logs := _log_cells(found)
	_player = McPlayer.new()
	add_child_autofree(_player)
	_player.global_position = Vector3(float(logs[0].x) + 3.0, float(logs[0].y), float(logs[0].z) + 0.5)
	Mc.game.player = _player
	_flush_break(logs[0])
	await _ticks(1)
	var nodes := _visual_nodes()
	assert_eq(nodes.size(), 1, "事件后出现 1 个动画节点")
	if nodes.size() == 1:
		var n: Node3D = nodes[0]
		assert_eq((n as Node3D).fall_dir, Vector3(-1, 0, 0), "倒向 = 玩家反向")
		assert_eq((n as Node3D).fall_axis, Vector3(0, 0, 1), "旋转轴 = 竖直轴 × −X")
	var guard := 0
	while nodes.size() > 0 and is_instance_valid(nodes[0]) and guard < 900:
		guard += 1
		await get_tree().physics_frame
		await get_tree().process_frame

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

func test_refactored_generation_byte_identical() -> void:
	var found := _find_tree()
	assert_false(found.is_empty(), "应找到一棵树")
	var cells := [found.nc, found.nc + Vector2i(1, 0), found.nc + Vector2i(0, 1),
		found.nc + Vector2i(-1, 0), found.nc + Vector2i(0, -1)]
	_fresh(found.seed)
	Mc.world._generators.clear()
	Mc.world._gen_owner.clear()
	Mc.world.register_generator(_GenTerrain.new())
	Mc.world.register_generator(_GenWater.new())
	Mc.world.register_generator(_GenCoal.new())
	Mc.world.register_generator(RefTrees.new())
	for c in cells:
		Mc.world._gen_chunk(c.x, c.y)
	var ref_shas := {}
	for c in cells:
		ref_shas[c] = _sha(c.x, c.y)
	_fresh(found.seed)
	for c in cells:
		Mc.world._gen_chunk(c.x, c.y)
	for c in cells:
		assert_eq(_sha(c.x, c.y), ref_shas[c], "重构前后列 %s 逐字节相同" % str(c))
