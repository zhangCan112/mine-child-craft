extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")

const ORIGIN := Vector3i(4, 1, 4)
const M1 := Vector3i(4, 2, 4)
const M2 := Vector3i(4, 3, 4)
const M3 := Vector3i(5, 1, 4)
const BLOCK_ID := &"t:bg_solid"
const TOOL_ID := &"t:bg_tool"
const PACK_ID := &"t:bg_fixture"
const DOOR_ID := &"t:bg_door"

var _player: McPlayer = null
var _pick: McStack = null
var _hook_handles: Array[int] = []
var _subs: Array[int] = []

func before_each() -> void:
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	Mc.packs._loading_id = PACK_ID
	Mc.blocks._begin_pack(PACK_ID)
	var bdef := McBlockDef.new()
	bdef.id = BLOCK_ID
	bdef.hardness = 0.5
	Mc.blocks.register(bdef)
	Mc.blocks._end_pack()
	Mc.items._begin_pack(PACK_ID)
	var idef := McItemDef.new()
	idef.id = TOOL_ID
	idef.durability = 10
	Mc.items.register(idef)
	Mc.items._end_pack()
	Mc.packs._loading_id = &""
	_make_player()

func after_each() -> void:
	Mc.game.player = null
	if _player != null and is_instance_valid(_player):
		_player.free()
	_player = null
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	for id in _subs:
		Mc.events.off(id)
	_subs.clear()
	for h in _hook_handles:
		Mc.hooks.reset(h)
	_hook_handles.clear()
	Mc.world._pending_edits.clear()
	Mc.world._columns.clear()
	Mc.blocks._rollback(PACK_ID)
	Mc.items._rollback(PACK_ID)

func _make_player() -> void:
	_player = McPlayer.new()
	add_child_autofree(_player)
	_pick = McStack.new()
	_pick.item_id = TOOL_ID
	_pick.count = 1
	_player.inventory.set_slot(0, _pick)
	_player.selected_slot = 0
	Mc.game.player = _player

func _fill(pos: Vector3i, id: StringName = BLOCK_ID) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id), &"generation"))

func _set_group_hook(cb: Callable) -> void:
	_hook_handles.append(Mc.hooks.set_hook(&"break_group", cb))

func _break_origin(cause: StringName = &"player_break") -> void:
	assert_true(Mc.world.edit(ORIGIN, McBlockState.new(), cause))
	Mc.world._flush_edits()
	Mc.world._flush_edits()

func _record_drops(drops_out: Array) -> void:
	_hook_handles.append(Mc.hooks.set_hook(&"block_drops", func(old: McBlockState, tool: McStack, cause: StringName) -> Array:
		drops_out.append({"pos_state": old.def_id, "tool": tool, "cause": cause})
		return []))

func test_members_all_air_and_block_edited_once_same_cause() -> void:
	_set_group_hook(func(_p, _s, _c) -> Array: return [M1, M2, M3])
	_fill(ORIGIN)
	_fill(M1)
	_fill(M2)
	_fill(M3)
	var edited: Array = []
	_subs.append(Mc.events.on(&"block_edited", func(pos: Vector3i, _o, _n, cause: StringName) -> void:
		edited.append({"pos": pos, "cause": cause})))
	_break_origin()
	for p: Vector3i in [ORIGIN, M1, M2, M3]:
		assert_true(Mc.world.get_block(p).is_air(), "格子 %s 变空气" % str(p))
	for p: Vector3i in [ORIGIN, M1, M2, M3]:
		var hits := edited.filter(func(r: Dictionary) -> bool: return r["pos"] == p)
		assert_eq(hits.size(), 1, "block_edited 每格一次")
		assert_eq(hits[0]["cause"], &"player_break", "cause 相同")

func test_block_drops_per_member_with_player_tool() -> void:
	_set_group_hook(func(_p, _s, _c) -> Array: return [M1, M2])
	_fill(ORIGIN)
	_fill(M1)
	_fill(M2)
	var drops: Array = []
	_record_drops(drops)
	_break_origin()
	assert_eq(drops.size(), 3, "origin + 2 成员各一次 block_drops")
	var tool_ids := 0
	for r: Dictionary in drops:
		if r["tool"] == _pick:
			tool_ids += 1
	assert_eq(tool_ids, 3, "工具均为玩家手持同一把")
	var causes := drops.map(func(r: Dictionary) -> StringName: return r["cause"])
	assert_true(causes.all(func(c: StringName) -> bool: return c == &"player_break"), "cause 全为 player_break")

func test_durability_once_and_block_broken_once() -> void:
	_set_group_hook(func(_p, _s, _c) -> Array: return [M1, M2, M3])
	_hook_handles.append(Mc.hooks.set_hook(&"block_drops", func(_o, _t, _c) -> Array:
		return [Mc.items.stack(TOOL_ID, 1)]))
	_fill(ORIGIN)
	_fill(M1)
	_fill(M2)
	_fill(M3)
	var broken: Array = []
	var exhaust: Array = []
	_hook_handles.append(Mc.hooks.set_hook(&"exhaustion", func(_a, action: StringName, _p) -> float:
		exhaust.append(action)
		return 0.0))
	_subs.append(Mc.events.on(&"block_broken", func(pos: Vector3i, _o, _p) -> void: broken.append(pos)))
	_break_origin()
	assert_eq(int(_pick.data.get("damage", 0)), 1, "耐久只 −1")
	assert_eq(broken.size(), 1, "block_broken 只 1 次")
	assert_eq(broken[0], ORIGIN, "block_broken 只对 origin")
	assert_eq(exhaust, [&"mine"] as Array, "疲劳 mine 只一次")

func test_event_payload_and_members_solid_at_emit() -> void:
	_set_group_hook(func(_p, _s, _c) -> Array: return [M1, M2])
	_fill(ORIGIN)
	_fill(M1)
	_fill(M2)
	var payload: Array = []
	_subs.append(Mc.events.on(&"block_group_broken", func(origin: Vector3i, members: Array, cause: StringName) -> void:
		var m0_air: bool = Mc.world.get_block(members[0]).is_air()
		payload.append({"origin": origin, "members": members, "cause": cause, "m0_air": m0_air})))
	_break_origin()
	assert_eq(payload.size(), 1, "事件只发一次")
	assert_eq(payload[0]["origin"], ORIGIN, "载荷 origin")
	assert_eq(payload[0]["members"], [M1, M2] as Array, "载荷 members")
	assert_eq(payload[0]["cause"], &"player_break", "载荷 cause")
	assert_false(payload[0]["m0_air"], "发出时成员尚未变空气")

func test_invalid_members_filtered() -> void:
	_set_group_hook(func(_p, _s, _c) -> Array: return [
		M1, Vector3i(9, 999999, 9), Vector3i(0, 0, 0), ORIGIN,
		Vector3(4, 2, 4), Vector3i(20, 1, 4),
	])
	_fill(ORIGIN)
	_fill(M1)
	var payload: Array = []
	_subs.append(Mc.events.on(&"block_group_broken", func(_o, members: Array, _c) -> void: payload.append(members)))
	_break_origin()
	assert_eq(payload.size(), 1, "只保留合法成员 → 发事件")
	assert_eq(payload[0], [M1] as Array, "超界/未加载列/非 Vector3i/等于 origin 的成员被丢弃")
	assert_false(Mc.world.is_loaded(Vector2i(1, 0)), "未加载列成员被丢弃且未被改动")

func test_all_filtered_no_event() -> void:
	_set_group_hook(func(_p, _s, _c) -> Array: return [Vector3i(9, 999999, 9), ORIGIN, Vector3(0, 1, 0)])
	_fill(ORIGIN)
	var fired := [false]
	_subs.append(Mc.events.on(&"block_group_broken", func(_o, _m, _c) -> void: fired[0] = true))
	_break_origin()
	assert_false(fired[0], "全被丢弃 → 不发事件")
	assert_true(Mc.world.get_block(ORIGIN).is_air(), "origin 仍被破坏")

func test_member_cells_do_not_retrigger_hook() -> void:
	var calls := [0]
	_set_group_hook(func(_p, _s, _c) -> Array:
		calls[0] += 1
		return [M1, M2])
	_fill(ORIGIN)
	_fill(M1)
	_fill(M2)
	_break_origin()
	assert_eq(calls[0], 1, "钩子只在 origin 结算时被咨询一次")
	assert_true(Mc.world.get_block(M1).is_air() and Mc.world.get_block(M2).is_air(), "成员已结算")

func test_explosion_members_settle() -> void:
	_set_group_hook(func(_p, _s, _c) -> Array: return [M1])
	_fill(ORIGIN)
	_fill(M1)
	var drops: Array = []
	_record_drops(drops)
	var damaged := [0]
	_subs.append(Mc.events.on(&"item_damaged", func(_p, _s, _d) -> void: damaged[0] += 1))
	_break_origin(&"explosion")
	assert_eq(drops.size(), 2, "origin 与成员各自 block_drops")
	for r: Dictionary in drops:
		assert_eq(r["cause"], &"explosion", "成员掉落走爆炸口径")
	assert_eq(damaged[0], 0, "爆炸不扣耐久")

func _place_door() -> void:
	Mc.packs._loading_id = PACK_ID
	Mc.blocks._begin_pack(PACK_ID)
	var ddef := McBlockDef.new()
	ddef.id = DOOR_ID
	ddef.properties = {&"half": ["lower", "upper"]}
	ddef.hardness = 3.0
	ddef.blast_resistance = 3.0
	Mc.blocks.register(ddef)
	Mc.blocks._end_pack()
	Mc.packs._loading_id = &""
	assert_true(Mc.world.edit(ORIGIN, Mc.blocks.state(DOOR_ID, {&"half": "lower"}), &"generation"))
	assert_true(Mc.world.edit(M1, Mc.blocks.state(DOOR_ID, {&"half": "upper"}), &"generation"))

func test_explosion_twin_halves_drop_once() -> void:
	_hook_handles.append(Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		return 120.0 if name == &"explosion_resist_cutoff" else d))
	_place_door()
	var drops: Array = []
	_record_drops(drops)
	Mc.world.explode(Vector3(M3.x + 0.5, M3.y + 0.5, M3.z + 0.5), 4.0)
	Mc.world._flush_edits()
	Mc.world._flush_edits()
	assert_true(Mc.world.get_block(ORIGIN).is_air(), "下半被炸掉")
	assert_true(Mc.world.get_block(M1).is_air(), "上半被炸掉")
	assert_eq(drops.size(), 1, "门的两半被同一次爆炸炸掉，只掉一件（block_drops 问了 %d 次）" % drops.size())

func test_player_break_one_half_drops_once_and_removes_other() -> void:
	_place_door()
	var drops: Array = []
	_record_drops(drops)
	_break_origin()
	assert_true(Mc.world.get_block(ORIGIN).is_air(), "被砍的下半变空气")
	assert_true(Mc.world.get_block(M1).is_air(), "另一半跟着移除")
	assert_eq(drops.size(), 1, "砍一半只掉一件（block_drops 问了 %d 次）" % drops.size())

func test_pack_cause_skips_hook() -> void:
	var calls := [0]
	_set_group_hook(func(_p, _s, _c) -> Array:
		calls[0] += 1
		return [M1])
	_fill(ORIGIN)
	_fill(M1)
	assert_true(Mc.world.edit(M1, McBlockState.new(), &"pack"))
	Mc.world._flush_edits()
	assert_eq(calls[0], 0, "cause = pack 不咨询钩子")
	assert_true(Mc.world.get_block(M1).is_air(), "pack 编辑照常生效")
	assert_false(Mc.world.get_block(ORIGIN).is_air(), "origin 不受影响")

func test_no_hook_old_behavior() -> void:
	_fill(ORIGIN)
	_fill(M1)
	_fill(M2)
	var broken: Array = []
	_subs.append(Mc.events.on(&"block_broken", func(pos: Vector3i, _o, _p) -> void: broken.append(pos)))
	_break_origin()
	assert_true(Mc.world.get_block(ORIGIN).is_air(), "只少被砍的那一格")
	assert_false(Mc.world.get_block(M1).is_air(), "成员 M1 保持")
	assert_false(Mc.world.get_block(M2).is_air(), "成员 M2 保持")
	assert_eq(broken.size(), 1, "旧行为 block_broken 一次")
