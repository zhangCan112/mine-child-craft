extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const VANILLA := "res://packs/vanilla"

const GROUND := Vector3i(4, 0, 4)
const ABOVE := Vector3i(4, 1, 4)

var _edited: Array = []
var _broken: Array = []
var _subs: Array[int] = []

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
	_WorldReset.reset_all(self)

func _fill(pos: Vector3i, id: StringName) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id), &"generation"))

func _record_events() -> void:
	_subs.append(Mc.events.on(&"block_edited", func(pos, _old, _new, cause) -> void:
		_edited.append([pos, cause])))
	_subs.append(Mc.events.on(&"block_broken", func(pos, _state, _player) -> void:
		_broken.append(pos)))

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

func test_torch_falls_when_support_broken() -> void:
	_fill(GROUND, &"minecraft:dirt")
	_fill(ABOVE, &"minecraft:torch")
	_record_events()
	Mc.world.edit(GROUND, McBlockState.new(), &"player_break")
	var g2 := 0
	while _edited.is_empty() and g2 < 600:
		g2 += 1
		await get_tree().physics_frame
	assert_lt(g2, 600, "block_edited 护栏内落拍")
	assert_eq(_edited.size(), 1, "当 tick block_edited")
	assert_eq(_broken.size(), 1, "player_break → block_broken")
	assert_true(Mc.world.get_block(GROUND).is_air(), "泥土已拆")
	assert_false(Mc.world.get_block(ABOVE).is_air(), "火把仍在（PP 尚未处理或延迟中）")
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
		if sid[0] != 0:
			Mc.events.off(sid[0])
	var sub := Mc.events.on(&"block_edited", handler)
	sid[0] = sub
	Mc.world.edit(GROUND, McBlockState.new(), &"player_break")
	var hg := 0
	while ok[0] == 0 and hg < 600:
		hg += 1
		await get_tree().physics_frame
	assert_lt(hg, 600, "handler 首次结算护栏内落拍")
	assert_eq(ok[0], 100, "handler 内 100 次 edit 全部成功")
	await _ticks(2)
	assert_true(Mc.world.get_block(GROUND).is_air(), "世界状态一致，无死循环")

func test_sand_placed_in_air_falls_on_next_tick() -> void:
	_fill(GROUND, &"minecraft:stone")
	var sand := Vector3i(4, 5, 4)
	assert_true(Mc.world.get_block(sand + Vector3i(0, -1, 0)).is_air(), "前置：沙下方悬空")
	assert_true(Mc.world.edit(sand, Mc.blocks.state(&"minecraft:sand"), &"player_place"), "空中放沙")
	await _ticks(3)
	assert_true(Mc.world.get_block(sand).is_air(), "下一刻沙离开原格（被编辑的那一格自己也收到更新）")
	var fell := false
	for e in Mc.entities.all():
		if e != null and is_instance_valid(e) and e.def != null \
				and e.def.id == &"minecraft:falling_block":
			fell = true
	assert_true(fell, "生成下落实体")

func test_big_batch_break_notifies_every_detached_torch() -> void:
	var torch := Mc.blocks.state(&"minecraft:torch")
	var supports: Array[Vector3i] = []
	for y in [0, 2, 4]:
		for x in range(0, 16, 2):
			for z in range(0, 16, 2):
				var base := Vector3i(x, y, z)
				if Mc.world.edit(base, Mc.blocks.state(&"minecraft:stone"), &"generation") \
						and Mc.world.edit(base + Vector3i(0, 1, 0), torch, &"generation"):
					supports.append(base)
	assert_eq(supports.size(), 192, "前置：192 根火把各立在一块石头上，火把之间互不相邻")
	var limit := int(Mc.hooks.get_hook(&"rule").call(&"neighbor_update_limit", 0))
	assert_gt(supports.size() * 6, limit, "前置：这批更新的条数超过邻居更新上限 %d" % limit)
	var broken := 0
	for base in supports:
		if Mc.world.edit(base, McBlockState.new(), &"pack"):
			broken += 1
	assert_eq(broken, 192, "同一刻拆掉全部支撑")
	await _ticks(8)
	var floating := 0
	for base in supports:
		if not Mc.world.get_block(base + Vector3i(0, 1, 0)).is_air():
			floating += 1
	assert_eq(floating, 0, "批次超过邻居更新上限后，每根火把都收到了更新")

func test_bamboo_stacks_on_bamboo_and_falls_when_its_soil_goes() -> void:
	var top := ABOVE + Vector3i(0, 1, 0)
	_fill(GROUND, &"minecraft:dirt")
	_fill(ABOVE, &"minecraft:bamboo")
	_fill(top, &"minecraft:bamboo")
	Mc.world.edit(GROUND + Vector3i(1, 1, 0), Mc.blocks.state(&"minecraft:stone"), &"player_place")
	Mc.world.edit(GROUND + Vector3i(1, 2, 0), Mc.blocks.state(&"minecraft:stone"), &"player_place")
	await _ticks(3)
	assert_eq(Mc.world.get_block(ABOVE).def_id, &"minecraft:bamboo", "旁边的方块变了：竹子根部还在")
	assert_eq(Mc.world.get_block(top).def_id, &"minecraft:bamboo", "叠在竹子上的那一节也有支撑，不脱落")
	Mc.world.edit(GROUND, McBlockState.new(), &"player_break")
	await _ticks(8)
	assert_true(Mc.world.get_block(ABOVE).is_air(), "泥土没了：根部脱落")
	assert_true(Mc.world.get_block(top).is_air(), "上面那一节跟着脱落")
	var cut := 0
	for e in Mc.entities.all():
		if e != null and is_instance_valid(e) and e.def != null and e.def.id == &"mc:item":
			var s: Dictionary = e.data.get("stack", {})
			if StringName(String(s.get("item_id", ""))) == &"minecraft:bamboo":
				cut += int(s.get("count", 0))
	assert_eq(cut, 2, "两节竹子都掉了出来（掉落物合并成一栈）")
