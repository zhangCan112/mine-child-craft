## test_block_updates.gd — test
## 职责：W2-04 邻居更新队列用例（票验收 4）——拆支撑 → 当 tick block_edited、下一 tick PP、
##   再 1 tick 附着方块变 AIR + 掉落物（火把 / 树苗同）；石头邻居无变化；handler 内 edit×100（T6）
## interface: test_*（GUT）；tick 推进 = await 3 物理帧
## 依赖: Mc 门面、vanilla 包、GUT
## 可测性: headless GUT（godot-headless.test.js 包装）
extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const VANILLA := "res://packs/vanilla"

const GROUND := Vector3i(4, 0, 4)
const ABOVE := Vector3i(4, 1, 4)

var _edited: Array = []
var _broken: Array = []
var _subs: Array[int] = []  # 票 W4-05 契约 ⑧：订阅 id 记账，after_each 显式退订（lambda 无 owner，off_all 兜不住）


func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	_edited = []
	_broken = []


func after_each() -> void:
	for id in _subs:
		Mc.events.off(id)
	_subs.clear()
	Mc.events.off_all(self)
	# W5 审查 §4：Mc.world._end()（edit 写入的 _light_cols 不再靠后续文件兜底）+ 清实体 + 卸包
	_WorldReset.reset_all(self)


func _fill(pos: Vector3i, id: StringName) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id), &"generation"))


func _record_events() -> void:
	_subs.append(Mc.events.on(&"block_edited", func(pos, _old, _new, cause) -> void:
		_edited.append([pos, cause])))
	_subs.append(Mc.events.on(&"block_broken", func(pos, _state, _player) -> void:
		_broken.append(pos)))


# 精确推进 n 个 tick 边界（轮询 clock.tick_count，与 await 时的帧相位无关）+ 一帧收尾；
# 护栏 1800 帧（≈200 tick）：时钟停摆时不挂死（票 W4-05 挂死修复）
func _ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	var guard := 0
	while Mc.clock.tick_count < target and guard < 1800:
		guard += 1
		await get_tree().physics_frame
	await get_tree().physics_frame
	await get_tree().process_frame


func _torch_items() -> Array:
	var out: Array = []
	for e in Mc.entities.all():
		if e.def != null and e.def.id == &"mc:item":
			var s: Dictionary = e.data.get("stack", {})
			if StringName(String(s.get("item_id", ""))) == &"minecraft:torch":
				out.append(e)
	return out


# 拆支撑 → 当 tick block_edited、下一 tick PP 处理、再 1 tick 火把变 AIR + mc:item（torch）
func test_torch_falls_when_support_broken() -> void:
	_fill(GROUND, &"minecraft:dirt")
	_fill(ABOVE, &"minecraft:torch")
	_record_events()
	Mc.world.edit(GROUND, McBlockState.new(), &"player_break")
	# 票 W4-05 ⑧：等首条 block_edited 落拍（护栏 600 帧防挂死）
	var g2 := 0
	while _edited.is_empty() and g2 < 600:
		g2 += 1
		await get_tree().physics_frame
	assert_lt(g2, 600, "block_edited 护栏内落拍")
	# 观测点 ≤ 1 帧后于首拍结算，火把最早 2 刻后才破坏 → 此刻当拍断言成立、不依赖后续相位
	assert_eq(_edited.size(), 1, "当 tick block_edited")
	assert_eq(_broken.size(), 1, "player_break → block_broken")
	assert_true(Mc.world.get_block(GROUND).is_air(), "泥土已拆")
	assert_false(Mc.world.get_block(ABOVE).is_air(), "火把仍在（PP 尚未处理或延迟中）")
	# 下一拍起：PP 检查 → 1 刻计划刻延迟 → 破坏（轮询至多 8 tick，跨相位稳健）
	var guard := 0
	while not Mc.world.get_block(ABOVE).is_air() and guard < 4:
		await _ticks(1)
		guard += 1
	assert_true(guard >= 1, "附着延迟 ≥ 1 刻才破坏")
	assert_true(Mc.world.get_block(ABOVE).is_air(), "火把变 AIR")
	var items := _torch_items()
	assert_eq(items.size(), 1, "场景多一个 mc:item")
	if items.size() == 1:
		var s: Dictionary = items[0].data.get("stack", {})
		assert_eq(StringName(String(s.get("item_id", ""))), &"minecraft:torch",
			"data.stack.item_id == minecraft:torch")


# 花 / 树苗同（oak_sapling support = floor，掉落表 chance 1.0 → 确定性）
func test_sapling_falls_like_torch() -> void:
	_fill(GROUND, &"minecraft:dirt")
	_fill(ABOVE, &"minecraft:oak_sapling")
	Mc.world.edit(GROUND, McBlockState.new(), &"player_break")
	await _ticks(3)
	assert_true(Mc.world.get_block(ABOVE).is_air(), "树苗附着掉落")
	var found := false
	for e in Mc.entities.all():
		if e.def != null and e.def.id == &"mc:item":
			var s: Dictionary = e.data.get("stack", {})
			if StringName(String(s.get("item_id", ""))) == &"minecraft:oak_sapling":
				found = true
	assert_true(found, "场景多一个 mc:item（oak_sapling）")


# 石头被拆 → 邻居无变化（无附着 / 无重力入口的邻居不动）
func test_stone_neighbors_unchanged() -> void:
	_fill(GROUND, &"minecraft:stone")
	_fill(GROUND + Vector3i(1, 0, 0), &"minecraft:stone")
	_fill(ABOVE, &"minecraft:stone")
	Mc.world.edit(GROUND, McBlockState.new(), &"player_break")
	await _ticks(3)
	assert_true(Mc.world.get_block(GROUND).is_air(), "石头已拆")
	assert_eq(Mc.world.get_block(GROUND + Vector3i(1, 0, 0)).def_id, &"minecraft:stone",
		"东邻无变化")
	assert_eq(Mc.world.get_block(ABOVE).def_id, &"minecraft:stone", "上方无变化")
	assert_eq(Mc.entities.all().size(), 0, "石头徒手拆 → 无掉落物")


# T6：block_edited handler 内 edit 同格 100 次 → 无递归无崩、100 次都成功、事件按队列再结算
func test_handler_edit_100_times() -> void:
	_fill(GROUND, &"minecraft:stone")
	var ok := [0]
	var sid := [0]
	var handler := func(pos, _old, _new, _cause) -> void:
		if pos != GROUND:
			return
		for i in range(100):
			if Mc.world.edit(GROUND, Mc.world.get_block(GROUND), &"pack"):
				ok[0] += 1
		# 挂死根因（2026-12-04）：handler 首次结算后仍订阅 → 其 100 条 edit 下一拍结算时
		# 每条再触发 handler → pending 逐拍 ×100 指数膨胀，引擎 flush 死循环占住主循环。
		# 首次结算内立即退订（emit 用快照，本次派发不受影响）。
		if sid[0] != 0:
			Mc.events.off(sid[0])
	var sub := Mc.events.on(&"block_edited", handler)
	sid[0] = sub
	Mc.world.edit(GROUND, McBlockState.new(), &"player_break")
	# 等 handler 首次结算落拍（护栏 600 帧防挂死）
	var hg := 0
	while ok[0] == 0 and hg < 600:
		hg += 1
		await get_tree().physics_frame
	assert_lt(hg, 600, "handler 首次结算护栏内落拍")
	# 首次结算触发 handler（once）→ 100 次 edit 成功并全部入下一 tick 队列
	assert_eq(ok[0], 100, "handler 内 100 次 edit 全部成功")
	await _ticks(2)
	# 100 条后续事件照常结算（无递归、无崩）
	assert_true(Mc.world.get_block(GROUND).is_air(), "世界状态一致，无死循环")
