extends GutTest

const Piston := preload("res://mc_engine/internal/piston_engine.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _LightEngine := preload("res://mc_engine/internal/light_engine.gd")

const ITEM_ENTITY: StringName = &"mc:item"

const PACK: StringName = &"test:piston"
const PISTON: StringName = &"test:p_piston"
const STONE: StringName = &"test:p_stone"
const BEDROCK: StringName = &"test:p_bedrock"
const OBSIDIAN: StringName = &"test:p_obsidian"
const CHEST: StringName = &"test:p_chest"
const GRASS: StringName = &"test:p_grass"
const TORCH: StringName = &"test:p_torch"
const SLIME: StringName = &"test:p_slime"
const HONEY: StringName = &"test:p_honey"
const TAG: StringName = &"test:p_immovable"
const DIR: Vector3i = Vector3i(1, 0, 0)
const P: Vector3i = Vector3i(1, 1, 4)
const HEAD: Vector3i = Vector3i(2, 1, 4)
const ROW_Y: int = 1
const ROW_Z: int = 4
const UP: Vector3i = Vector3i(0, 1, 0)
const SLOT: int = 23
const MOVED: StringName = &"moved"

class SchedDouble extends RefCounted:
	var keys: Array[String] = []

	func push(_lane: int, key: String, _job: Callable, _pri: int = 0) -> void:
		keys.append(key)

class StreamerDouble extends RefCounted:
	func _light_job(_cx: int, _cz: int) -> void:
		pass

	func _block_light_job(_cx: int, _cz: int) -> void:
		pass

	func _mesh_job(_cx: int, _cz: int, _sy: int) -> void:
		pass

var _rule_handles: Array[int] = []
var _prev_scheduler = null
var _prev_streamer = null

func before_each() -> void:
	_prev_scheduler = Mc.world._scheduler
	_prev_streamer = Mc.world._streamer
	Mc.world._scheduler = null
	Mc.world._streamer = null
	_register_blocks()

func after_each() -> void:
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	Mc.world._scheduler = _prev_scheduler
	Mc.world._streamer = _prev_streamer
	_clear_saved_slot()
	_WorldReset.reset_all(self)
	Mc.blocks._rollback(PACK)

func _register_blocks() -> void:
	Mc.blocks._rollback(PACK)
	Mc.packs._loading_id = PACK
	Mc.blocks._begin_pack(PACK)
	for id: StringName in [PISTON, STONE, SLIME, HONEY]:
		var plain := McBlockDef.new()
		plain.id = id
		Mc.blocks.register(plain)
	var bedrock := McBlockDef.new()
	bedrock.id = BEDROCK
	bedrock.hardness = -1.0
	Mc.blocks.register(bedrock)
	var obsidian := McBlockDef.new()
	obsidian.id = OBSIDIAN
	obsidian.tags = [TAG] as Array[StringName]
	Mc.blocks.register(obsidian)
	var chest := McBlockDef.new()
	chest.id = CHEST
	chest.inventory_size = 4
	Mc.blocks.register(chest)
	var grass := McBlockDef.new()
	grass.id = GRASS
	grass.is_replaceable = true
	Mc.blocks.register(grass)
	var torch := McBlockDef.new()
	torch.id = TORCH
	torch.support = &"ground"
	Mc.blocks.register(torch)
	Mc.blocks._end_pack()
	Mc.packs._loading_id = &""

func _set_rules(table: Dictionary) -> void:
	_rule_handles.append(Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		return table.get(name, d)))

func _put_column() -> void:
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

func _place(pos: Vector3i, id: StringName) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id), &"generation"),
		"前置：落位 %s ← %s" % [str(pos), String(id)])

func _row(id: StringName, x0: int, x1: int, y: int) -> void:
	for x in range(x0, x1 + 1):
		_place(Vector3i(x, y, ROW_Z), id)

func _clear(pos: Vector3i) -> void:
	assert_true(Mc.world.edit(pos, McBlockState.new(), &"generation"),
		"前置：清格 %s" % str(pos))
	Mc.world.set_block_data(pos, {})

func _flush() -> void:
	Mc.world._flush_edits()

func test_extend_push_twelve_with_block_data() -> void:
	_put_column()
	_set_rules({"piston_push_limit": 12})
	_place(P, PISTON)
	for i in range(12):
		var pos: Vector3i = Vector3i(2 + i, ROW_Y, ROW_Z)
		_place(pos, STONE)
		Mc.world.set_block_data(pos, {"k": 2 + i})
	var res := Piston.extend(P, DIR)
	assert_true(bool(res.ok), "12 块推动成功")
	assert_eq(int(res.moved), 12, "moved = 12")
	assert_eq(int(res.destroyed), 0, "destroyed = 0")
	for i in range(12):
		var tgt: Vector3i = Vector3i(3 + i, ROW_Y, ROW_Z)
		assert_eq(Mc.world.get_block(tgt).def_id, STONE, "石头推进 1 格 %d" % i)
		assert_eq(int(Mc.world.get_block_data(tgt).get("k", -1)), 2 + i,
			"block_data 随迁 %d" % i)
	assert_eq(Mc.world.get_block(HEAD).def_id, &"", "活塞头格变空气")
	assert_eq(Mc.world.get_block_data(HEAD), {}, "活塞头格无数据")
	assert_eq(Mc.world.get_block_data(Vector3i(15, ROW_Y, ROW_Z)), {}, "界外格未写")
	assert_eq(bool(Mc.world.get_block_data(P).get("extended", false)), true, "extended 置位")
	_flush()
	for i in range(12):
		var tgt: Vector3i = Vector3i(3 + i, ROW_Y, ROW_Z)
		assert_eq(Mc.world.get_block(tgt).def_id, STONE, "推进 1 刻后方块保留 %d" % i)
		assert_eq(int(Mc.world.get_block_data(tgt).get("k", -1)), 2 + i,
			"推进 1 刻后 block_data 保留 %d" % i)
	assert_eq(Mc.world.get_block_data(HEAD), {}, "推进 1 刻后活塞头格仍无数据")
	assert_eq(bool(Mc.world.get_block_data(P).get("extended", false)), true,
		"推进 1 刻后 extended 保留")

func test_extend_thirteen_rejected() -> void:
	_put_column()
	_set_rules({"piston_push_limit": 12})
	_place(P, PISTON)
	for i in range(13):
		var pos: Vector3i = Vector3i(2 + i, ROW_Y, ROW_Z)
		_place(pos, STONE)
		Mc.world.set_block_data(pos, {"k": 2 + i})
	var res := Piston.extend(P, DIR)
	assert_false(bool(res.ok), "13 块超限拒绝")
	assert_eq(int(res.moved), 0, "超限 moved = 0")
	for i in range(13):
		var pos: Vector3i = Vector3i(2 + i, ROW_Y, ROW_Z)
		assert_eq(Mc.world.get_block(pos).def_id, STONE, "原位不动 %d" % i)
		assert_eq(int(Mc.world.get_block_data(pos).get("k", -1)), 2 + i,
			"原数据不动 %d" % i)
	assert_eq(Mc.world.get_block_data(P), {}, "extended 未写")
	assert_false(Mc.world.get_block_data(HEAD).has("head"), "无活塞头标记")

func test_immovable_blocks_push() -> void:
	_put_column()
	_set_rules({"piston_push_limit": 12, "piston_immovable_tags": [String(TAG)]})
	_place(P, PISTON)
	_place(HEAD, STONE)
	var blockers: Array = [[OBSIDIAN, {}], [BEDROCK, {}], [CHEST, {"loot": 1}]]
	for row: Array in blockers:
		var bpos: Vector3i = Vector3i(3, ROW_Y, ROW_Z)
		_place(bpos, row[0])
		if not (row[1] as Dictionary).is_empty():
			Mc.world.set_block_data(bpos, row[1])
		var res := Piston.extend(P, DIR)
		assert_false(bool(res.ok), "%s 阻断推动" % String(row[0]))
		assert_eq(Mc.world.get_block(HEAD).def_id, STONE, "%s：前方石头原位" % String(row[0]))
		assert_eq(Mc.world.get_block(bpos).def_id, row[0], "%s 原位" % String(row[0]))
		assert_eq(Mc.world.get_block_data(P), {}, "%s：extended 未写" % String(row[0]))
		if row[0] == CHEST:
			assert_eq(Mc.world.get_block_data(bpos), {"loot": 1}, "容器数据原位")
		_clear(bpos)
	var ext: Vector3i = Vector3i(3, ROW_Y, ROW_Z)
	_place(ext, STONE)
	Mc.world.set_block_data(ext, {"extended": true})
	assert_false(bool(Piston.extend(P, DIR).ok), "已伸出活塞阻断推动")
	assert_eq(Mc.world.get_block_data(ext), {"extended": true}, "阻挡活塞数据原位")
	assert_eq(Mc.world.get_block_data(P), {}, "主活塞未置位")

func test_crush_replaceable_and_attached() -> void:
	_put_column()
	_set_rules({"piston_push_limit": 12})
	_place(P, PISTON)
	_row(STONE, 2, 4, ROW_Y)
	var soft: Vector3i = Vector3i(5, ROW_Y, ROW_Z)
	_place(soft, GRASS)
	var res := Piston.extend(P, DIR)
	assert_true(bool(res.ok), "压毁可替换块后推动")
	assert_eq(int(res.destroyed), 1, "destroyed = 1")
	assert_eq(int(res.moved), 3, "moved = 3")
	assert_eq(Mc.world.get_block(soft).def_id, STONE, "石头顶入被压毁格")
	assert_eq(Mc.world.get_block_data(soft), {}, "压毁格数据清空")
	_flush()
	assert_eq(Mc.world.get_block(soft).def_id, STONE, "推进 1 刻后石头保留")
	assert_eq(Mc.world.get_block_data(soft), {}, "推进 1 刻后数据仍空")
	assert_true(bool(Piston.retract(P, DIR).ok), "前置：收回复位")
	for x in range(2, 6):
		_clear(Vector3i(x, ROW_Y, ROW_Z))
	Mc.world.set_block_data(P, {})
	_row(STONE, 2, 4, ROW_Y)
	_place(soft, TORCH)
	Mc.world.set_block_data(soft, {"lit": true})
	var res2 := Piston.extend(P, DIR)
	assert_true(bool(res2.ok), "压毁附着块后推动")
	assert_eq(int(res2.destroyed), 1, "火把压毁 destroyed = 1")
	assert_eq(int(res2.moved), 3, "火把压毁 moved = 3")
	assert_eq(Mc.world.get_block(soft).def_id, STONE, "石头顶入火把格")
	assert_eq(Mc.world.get_block_data(soft), {}, "火把数据清除")
	assert_eq(Mc.world.get_block_data(HEAD), {}, "活塞头格无数据")
	assert_eq(bool(Mc.world.get_block_data(P).get("extended", false)), true, "extended 置位")
	_flush()
	assert_eq(Mc.world.get_block_data(HEAD), {}, "推进 1 刻后活塞头格仍无数据")
	assert_eq(Mc.world.get_block(soft).def_id, STONE, "推进 1 刻后石头保留")

func test_sticky_retract_pulls_block() -> void:
	_put_column()
	_set_rules({"piston_push_limit": 12})
	_place(P, PISTON)
	assert_true(bool(Piston.extend(P, DIR).ok), "前置：空推伸出")
	var src: Vector3i = P + DIR * 2
	_place(src, STONE)
	Mc.world.set_block_data(src, {"k": 9})
	var res := Piston.retract(P, DIR, true)
	assert_true(bool(res.ok), "粘性收回成功")
	assert_eq(int(res.pulled), 1, "pulled = 1")
	assert_eq(Mc.world.get_block(HEAD).def_id, STONE, "石块拉回活塞头格")
	assert_eq(Mc.world.get_block_data(HEAD), {"k": 9}, "数据随拉回迁移")
	assert_eq(Mc.world.get_block(src).def_id, &"", "原格变空气")
	assert_eq(bool(Mc.world.get_block_data(P).get("extended", true)), false, "extended 复位")
	_flush()
	assert_eq(Mc.world.get_block(HEAD).def_id, STONE, "推进 1 刻后方块保留")
	assert_eq(Mc.world.get_block_data(HEAD), {"k": 9}, "推进 1 刻后数据保留")
	assert_eq(Mc.world.get_block_data(src), {}, "推进 1 刻后原格数据清空")

func test_short_pulse_and_non_sticky_retract() -> void:
	_put_column()
	_set_rules({"piston_push_limit": 12})
	_place(P, PISTON)
	assert_true(bool(Piston.extend(P, DIR).ok), "前置：伸出")
	var src: Vector3i = P + DIR * 2
	_place(src, STONE)
	Mc.world.set_block_data(src, {"k": 7})
	var res := Piston.retract(P, DIR, true, true)
	assert_true(bool(res.ok), "短脉冲收回成功")
	assert_eq(int(res.pulled), 0, "短脉冲 pulled = 0")
	assert_eq(Mc.world.get_block(src).def_id, STONE, "吐块留在原地")
	assert_eq(Mc.world.get_block_data(src), {"k": 7}, "吐块数据保留")
	assert_eq(Mc.world.get_block(HEAD).def_id, &"", "头格空气")
	assert_eq(Mc.world.get_block_data(HEAD), {}, "头标记清除")
	assert_eq(bool(Mc.world.get_block_data(P).get("extended", true)), false, "extended 复位")
	var res2 := Piston.retract(P, DIR, false)
	assert_true(bool(res2.ok), "非粘性收回成功")
	assert_eq(int(res2.pulled), 0, "非粘性 pulled = 0")
	assert_eq(Mc.world.get_block(src).def_id, STONE, "非粘性不拉块")

func test_slime_cluster_push_and_pull() -> void:
	_put_column()
	_set_rules({"piston_push_limit": 12,
		"piston_slime_blocks": {"test:p_slime": "slime"}})
	_place(P, PISTON)
	var slime_pos: Vector3i = HEAD
	var top: Vector3i = Vector3i(2, ROW_Y + 1, ROW_Z)
	_place(slime_pos, SLIME)
	_place(top, STONE)
	var res := Piston.extend(P, DIR)
	assert_true(bool(res.ok), "粘液簇推动成功")
	assert_eq(int(res.moved), 2, "带动侧邻共 2 格")
	var s2: Vector3i = slime_pos + DIR
	var t2: Vector3i = top + DIR
	assert_eq(Mc.world.get_block(s2).def_id, SLIME, "粘液块前进")
	assert_eq(Mc.world.get_block(t2).def_id, STONE, "侧邻普通块随行")
	assert_eq(Mc.world.get_block(slime_pos).def_id, &"", "粘液原格空气")
	assert_eq(Mc.world.get_block(top).def_id, &"", "侧邻原格空气")
	var res2 := Piston.retract(P, DIR, true)
	assert_true(bool(res2.ok), "粘液簇收回成功")
	assert_eq(int(res2.pulled), 2, "整体拉回 2 格")
	assert_eq(Mc.world.get_block(slime_pos).def_id, SLIME, "粘液块拉回")
	assert_eq(Mc.world.get_block(top).def_id, STONE, "侧邻拉回")
	assert_eq(Mc.world.get_block(s2).def_id, &"", "粘液新位清空")
	assert_eq(Mc.world.get_block(t2).def_id, &"", "侧邻新位清空")
	assert_eq(Mc.world.get_block_data(slime_pos), {}, "拉回后头标记不残留")

func test_honey_not_stuck_to_slime() -> void:
	_put_column()
	_set_rules({"piston_push_limit": 12,
		"piston_slime_blocks": {"test:p_slime": "slime", "test:p_honey": "honey"}})
	_place(P, PISTON)
	var slime_pos: Vector3i = HEAD
	var honey_pos: Vector3i = Vector3i(2, ROW_Y + 1, ROW_Z)
	_place(slime_pos, SLIME)
	_place(honey_pos, HONEY)
	var res := Piston.extend(P, DIR)
	assert_true(bool(res.ok), "粘液推动成功")
	assert_eq(int(res.moved), 1, "蜂蜜不入簇 moved = 1")
	assert_eq(Mc.world.get_block(slime_pos + DIR).def_id, SLIME, "粘液前进")
	assert_eq(Mc.world.get_block(honey_pos).def_id, HONEY, "蜂蜜不被带动")
	assert_eq(Mc.world.get_block(honey_pos + DIR).def_id, &"", "蜂蜜目标格仍空气")
	var res2 := Piston.retract(P, DIR, true)
	assert_eq(int(res2.pulled), 1, "拉回仅粘液自身")
	assert_eq(Mc.world.get_block(slime_pos).def_id, SLIME, "粘液拉回")
	assert_eq(Mc.world.get_block(honey_pos).def_id, HONEY, "蜂蜜原地不动")

func test_same_group_slime_sticks() -> void:
	_put_column()
	_set_rules({"piston_push_limit": 12,
		"piston_slime_blocks": {"test:p_slime": "slime"}})
	_place(P, PISTON)
	var a: Vector3i = HEAD
	var b: Vector3i = Vector3i(2, ROW_Y + 1, ROW_Z)
	_place(a, SLIME)
	_place(b, SLIME)
	var res := Piston.extend(P, DIR)
	assert_true(bool(res.ok), "同组粘液互粘推动")
	assert_eq(int(res.moved), 2, "同组粘液簇共 2 格")
	assert_eq(Mc.world.get_block(a + DIR).def_id, SLIME, "粘液 A 前进")
	assert_eq(Mc.world.get_block(b + DIR).def_id, SLIME, "粘液 B 随行")

func test_push_into_unloaded_chunk_rejected() -> void:
	_put_column()
	_set_rules({"piston_push_limit": 12})
	var far_piston: Vector3i = Vector3i(14, ROW_Y, ROW_Z)
	_place(far_piston, PISTON)
	_place(Vector3i(15, ROW_Y, ROW_Z), STONE)
	var res := Piston.resolve_push(far_piston, DIR)
	assert_false(bool(res.ok), "推入未加载区块拒绝")
	assert_eq(Mc.world.get_block(Vector3i(15, ROW_Y, ROW_Z)).def_id, STONE, "方块原位")
	assert_true(bool(Mc.world.is_loaded(Mc.world.chunk_of(Vector3i(15, ROW_Y, ROW_Z)))),
		"前置：源格区块已加载")
	assert_false(bool(Mc.world.is_loaded(Mc.world.chunk_of(Vector3i(16, ROW_Y, ROW_Z)))),
		"前置：目标区块未加载")

func test_zero_pack_rejects_without_world_changes() -> void:
	_put_column()
	_place(P, PISTON)
	_place(HEAD, STONE)
	Mc.world.set_block_data(HEAD, {"k": 1})
	var res := Piston.resolve_push(P, DIR)
	assert_false(bool(res.ok), "零包 resolve 拒绝")
	var move: Array = res.move
	assert_true(move.is_empty(), "零包 move 空")
	var destroy: Array = res.destroy
	assert_true(destroy.is_empty(), "零包 destroy 空")
	var res2 := Piston.extend(P, DIR)
	assert_false(bool(res2.ok), "零包 extend 拒绝")
	assert_eq(Mc.world.get_block(HEAD).def_id, STONE, "方块原位")
	assert_eq(Mc.world.get_block_data(HEAD), {"k": 1}, "数据原位")
	assert_eq(Mc.world.get_block_data(P), {}, "活塞未置位")
	assert_false(Mc.world.get_block_data(P + DIR).has("head"), "无头标记写入")
	_flush()
	assert_eq(Mc.world.get_block(HEAD).def_id, STONE, "推进 1 刻后仍原位")
	assert_eq(Mc.world.get_block_data(P), {}, "推进 1 刻后活塞仍无数据")

func _put_two_columns() -> void:
	var near := ColumnScript.new(0, 0)
	near.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, near)
	var far := ColumnScript.new(1, 0)
	far.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i(1, 0), far)

func _clear_saved_slot() -> void:
	if Mc.save != null and Mc.save.has(SLOT):
		Mc.save.delete(SLOT)

func _count_items() -> int:
	var n := 0
	for ent in Mc.entities.all():
		if ent != null and is_instance_valid(ent) and ent.def != null and ent.def.id == ITEM_ENTITY:
			n += 1
	return n

func test_push_into_next_chunk_marks_modified_and_survives_save_load() -> void:
	Mc.world._begin(1)
	_put_two_columns()
	_set_rules({"piston_push_limit": 12})
	var piston: Vector3i = Vector3i(14, ROW_Y, ROW_Z)
	var src: Vector3i = piston + DIR
	var dst: Vector3i = piston + DIR * 2
	_place(piston, PISTON)
	_place(src, STONE)
	Mc.world.set_block_data(src, {"k": 5})
	var far = Mc.world._column_at(Vector2i(1, 0))
	far.modified = false
	far.save_dirty = false
	var res := Piston.extend(piston, DIR)
	assert_true(bool(res.ok), "推入相邻区块成功")
	assert_eq(Mc.world.get_block(dst).def_id, STONE, "方块落到相邻区块")
	assert_true(bool(far.modified), "目标列标记为已改动")
	assert_true(bool(far.save_dirty), "目标列标记为待保存")
	_flush()
	assert_true(bool(far.modified), "结算后目标列仍是已改动")
	var ok: bool = await Mc.save.save(SLOT)
	assert_true(ok, "存档完成")
	Mc.world._end()
	assert_true(Mc.save.load(SLOT), "读档")
	assert_eq(Mc.world.get_block(dst).def_id, STONE, "读档后被推入相邻区块的方块还在")
	assert_eq(Mc.world.get_block_data(dst).get("k", -1), 5, "读档后方块数据还在")
	assert_eq(Mc.world.get_block(src).def_id, &"", "读档后原格是空气")

func test_moved_blocks_emit_events_and_neighbor_updates_without_drops() -> void:
	_put_column()
	_set_rules({"piston_push_limit": 12})
	_place(P, PISTON)
	_place(HEAD, STONE)
	var causes: Dictionary = {}
	var broken: Array[int] = [0]
	var subs: Array[int] = []
	subs.append(Mc.events.on(&"block_edited", func(pos: Vector3i, _old, _new, cause: StringName) -> void:
		causes[pos] = cause))
	subs.append(Mc.events.on(&"block_broken", func(_pos, _state, _player) -> void:
		broken[0] += 1))
	var res := Piston.extend(P, DIR)
	assert_true(bool(res.ok), "推动成功")
	_flush()
	for id in subs:
		Mc.events.off(id)
	assert_eq(causes.get(HEAD, &""), MOVED, "腾空的格子以 moved 原因发 block_edited")
	assert_eq(causes.get(HEAD + DIR, &""), MOVED, "被推到位的格子以 moved 原因发 block_edited")
	assert_eq(broken[0], 0, "被推的方块不发 block_broken")
	assert_gt(Mc.world._block_updates._queue.size(), 0, "被推的方块触发邻居更新入队")
	assert_eq(_count_items(), 0, "被推的方块不掉落")

func test_moved_block_crossing_section_marks_mesh_and_queues_light() -> void:
	_put_column()
	_set_rules({"piston_push_limit": 12})
	var piston: Vector3i = Vector3i(1, 14, ROW_Z)
	var src: Vector3i = piston + UP
	var dst: Vector3i = src + UP
	_place(piston, PISTON)
	_place(src, STONE)
	var sched := SchedDouble.new()
	var streamer := StreamerDouble.new()
	Mc.world._scheduler = sched
	Mc.world._streamer = streamer
	var res := Piston.extend(piston, UP)
	assert_true(bool(res.ok), "向上推成功")
	Mc.world._scheduler = null
	Mc.world._streamer = null
	assert_eq(Mc.world.get_block(dst).def_id, STONE, "方块进入上一区段")
	var col = Mc.world._column_at(Vector2i.ZERO)
	var sy_lo: int = _Topo.section_of(src.y)
	var sy_hi: int = _Topo.section_of(dst.y)
	assert_eq(sy_hi - sy_lo, 1, "前置：跨了一个区段")
	assert_true(bool(col.section_at(sy_hi).dirty_mesh), "目标区段标记重建网格")
	assert_true(bool(col.section_at(sy_lo).dirty_mesh), "来源区段标记重建网格")
	assert_true(sched.keys.has("light:0,0"), "编辑进入光照重算队列")
	var xz: int = (dst.x & 15) + 16 * (dst.z & 15)
	assert_eq(int(col.heightmap[xz]), 0, "前置：高度图尚未更新")
	_LightEngine.sky_recolumn(Mc.world, col, dst.x & 15, dst.z & 15)
	assert_eq(int(col.heightmap[xz]), dst.y + 1, "光照重算后高度图随编辑更新")

func test_pull_keeps_block_data_when_head_removal_settles_first() -> void:
	_put_column()
	_set_rules({"piston_push_limit": 12})
	_place(P, PISTON)
	assert_true(bool(Piston.extend(P, DIR).ok), "前置：空推伸出")
	var src: Vector3i = P + DIR * 2
	_place(src, STONE)
	Mc.world.set_block_data(src, {"note": "x"})
	_place(HEAD, BEDROCK)
	assert_true(Mc.world.edit(HEAD, McBlockState.new(), &"pack"), "前置：收头")
	assert_true(bool(Piston.retract(P, DIR, true).ok), "回拉")
	_flush()
	assert_eq(Mc.world.get_block(HEAD).def_id, STONE, "结算 1 刻后石块在活塞头格")
	assert_eq(Mc.world.get_block_data(HEAD), {"note": "x"}, "结算 1 刻后回拉方块的数据仍在")
	assert_eq(Mc.world.get_block_data(src), {}, "原格数据清空")
