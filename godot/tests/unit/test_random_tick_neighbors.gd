extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

const PACK: StringName = &"m3rt"
const SOLID: StringName = &"m3rt:solid"
const DECO: StringName = &"m3rt:deco"
const LADDER: StringName = &"m3rt:ladder"
const SPEED: int = 3
const MEASURE_TICKS: int = 10

var _rule_handles: Array[int] = []
var _rt: Array = []
var _nu: Array = []

func before_each() -> void:
	_register_blocks()
	_rt = []
	_nu = []

func after_each() -> void:
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	_WorldReset.reset_all(self)
	Mc.blocks._rollback(PACK)

func _register_blocks() -> void:
	Mc.blocks._rollback(PACK)
	Mc.packs._loading_id = PACK
	Mc.blocks._begin_pack(PACK)
	var solid := McBlockDef.new()
	solid.id = SOLID
	Mc.blocks.register(solid)
	var deco := McBlockDef.new()
	deco.id = DECO
	deco.support = &"side_facing"
	deco.properties = {&"facing": ["north", "south", "east", "west"]}
	Mc.blocks.register(deco)
	var ladder := McBlockDef.new()
	ladder.id = LADDER
	ladder.support = &"side_east"
	Mc.blocks.register(ladder)
	Mc.blocks._end_pack()
	Mc.packs._loading_id = &""

func _set_rules(table: Dictionary) -> void:
	_rule_handles.append(Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		return table.get(name, d)))

func _put_column(c: Vector2i) -> void:
	var col := ColumnScript.new(c.x, c.y)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(c, col)

func _fill_section(c: Vector2i) -> void:
	var origin := Vector3i(c.x * 16, 0, c.y * 16)
	var n: int = Mc.world.fill(origin, Vector3i(16, 16, 16), Mc.blocks.state(SOLID))
	assert_eq(n, 16 * 16 * 16, "整区段填满非空气")

func _ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	var guard := 0
	while Mc.clock.tick_count < target and guard < 1800:
		guard += 1
		await get_tree().physics_frame

func test_random_tick_silent_when_speed_zero() -> void:
	_put_column(Vector2i.ZERO)
	_fill_section(Vector2i.ZERO)
	var h := Mc.hooks.set_hook(&"random_tick", func(pos: Vector3i, _st: McBlockState) -> void:
		_rt.append(pos))
	await _ticks(10)
	Mc.hooks.reset(h)
	assert_eq(_rt.size(), 0, "未设 random_tick_speed（缺省 0）→ 钩子零调用")

func test_random_tick_samples_with_radius_filter() -> void:
	_put_column(Vector2i.ZERO)
	_put_column(Vector2i(5, 0))
	_fill_section(Vector2i.ZERO)
	_fill_section(Vector2i(5, 0))
	_set_rules({"random_tick_speed": SPEED, "random_tick_radius": 1})
	await _ticks(2)
	var h := Mc.hooks.set_hook(&"random_tick", func(pos: Vector3i, _st: McBlockState) -> void:
		_rt.append(pos))
	await _ticks(MEASURE_TICKS)
	Mc.hooks.reset(h)
	assert_eq(_rt.size(), SPEED * MEASURE_TICKS, "speed 3 × 10 刻 → 恰 30 次采样")
	var in_section := 0
	var far := 0
	for p_v: Variant in _rt:
		var p: Vector3i = p_v
		if p.x >= 0 and p.x < 16 and p.y >= 0 and p.y < 16 and p.z >= 0 and p.z < 16:
			in_section += 1
		if p.x >= 80:
			far += 1
	assert_eq(in_section, _rt.size(), "全部坐标落在 (0,0) 区块 y 0..15 区段内")
	assert_eq(far, 0, "切比雪夫距离 5 > 半径 1 的 (5,0) 列零采样")

func test_random_tick_same_seed_same_sequence() -> void:
	var first: Array = await _sample_seeded(7)
	var second: Array = await _sample_seeded(7)
	assert_eq(first.size(), SPEED * 5, "5 刻 × speed 3 → 15 次采样")
	assert_eq(first, second, "同 seed 两次运行 pos 序列完全一致")

func _sample_seeded(seed_value: int) -> Array:
	Mc.world._end()
	Mc.world._set_seed(seed_value)
	_put_column(Vector2i.ZERO)
	_fill_section(Vector2i.ZERO)
	_set_rules({"random_tick_speed": SPEED, "random_tick_radius": 0})
	await _ticks(2)
	var calls: Array = []
	var h := Mc.hooks.set_hook(&"random_tick", func(pos: Vector3i, _st: McBlockState) -> void:
		calls.append(pos))
	await _ticks(5)
	Mc.hooks.reset(h)
	return calls

func test_neighbor_update_hook_after_edit() -> void:
	_put_column(Vector2i.ZERO)
	var center := Vector3i(4, 4, 4)
	var h := Mc.hooks.set_hook(&"neighbor_update", func(pos: Vector3i, _st: McBlockState, fp: Vector3i, fs: McBlockState) -> void:
		_nu.append([pos, fp, fs]))
	Mc.world.edit(center, Mc.blocks.state(SOLID), &"pack")
	await _ticks(3)
	Mc.hooks.reset(h)
	assert_eq(_nu.size(), 6, "中心格编辑 → 下一刻 6 邻居各收到一次回调")
	var positions: Array = []
	for rec_v: Variant in _nu:
		var rec: Array = rec_v
		assert_eq(rec[1], center, "from_pos == 被编辑中心格")
		assert_eq((rec[2] as McBlockState).def_id, SOLID, "from_state == 新状态")
		positions.append(rec[0])
	for off: Vector3i in [Vector3i(1, 0, 0), Vector3i(-1, 0, 0), Vector3i(0, 0, 1),
			Vector3i(0, 0, -1), Vector3i(0, 1, 0), Vector3i(0, -1, 0)]:
		assert_true(positions.has(center + off), "邻居 %s 收到回调" % str(center + off))

func test_neighbor_update_limit_caps_dispatch() -> void:
	_put_column(Vector2i.ZERO)
	_set_rules({"neighbor_update_limit": 3})
	var h := Mc.hooks.set_hook(&"neighbor_update", func(pos: Vector3i, _st: McBlockState, _fp: Vector3i, _fs: McBlockState) -> void:
		_nu.append(pos))
	Mc.world.edit(Vector3i(4, 4, 4), Mc.blocks.state(SOLID), &"pack")
	await _ticks(3)
	assert_eq(_nu.size(), 3, "limit 3 → 单刻最多派发 3 条")
	await _ticks(2)
	assert_eq(_nu.size(), 3, "快照清空 → 无死循环无追加派发")
	Mc.hooks.reset(h)

func test_side_facing_breaks_with_support_wall() -> void:
	_put_column(Vector2i.ZERO)
	var deco := Vector3i(4, 1, 4)
	var wall := Vector3i(4, 1, 5)
	Mc.world.edit(wall, Mc.blocks.state(SOLID), &"generation")
	Mc.world.edit(deco, Mc.blocks.state(DECO, {&"facing": "north"}), &"generation")
	Mc.world.edit(wall, McBlockState.new(), &"pack")
	await _ticks(1)
	assert_false(Mc.world.get_block(deco).is_air(), "附着延迟：检查刻不掉落")
	var guard := 0
	while not Mc.world.get_block(deco).is_air() and guard < 4:
		guard += 1
		await _ticks(1)
	assert_true(Mc.world.get_block(deco).is_air(), "南侧 (0,0,+1) 支撑墙拆 → 1 刻后自动破坏")

func test_side_facing_survives_unrelated_break() -> void:
	_put_column(Vector2i.ZERO)
	var deco := Vector3i(4, 1, 4)
	Mc.world.edit(Vector3i(4, 1, 5), Mc.blocks.state(SOLID), &"generation")
	Mc.world.edit(deco, Mc.blocks.state(DECO, {&"facing": "north"}), &"generation")
	Mc.world.edit(Vector3i(4, 1, 3), McBlockState.new(), &"pack")
	await _ticks(3)
	assert_false(Mc.world.get_block(deco).is_air(), "非支撑侧方块被拆 → 壁挂块保持完好")

func test_side_east_breaks_with_minus_x_wall() -> void:
	_put_column(Vector2i.ZERO)
	var ladder := Vector3i(6, 1, 6)
	var wall := Vector3i(5, 1, 6)
	Mc.world.edit(wall, Mc.blocks.state(SOLID), &"generation")
	Mc.world.edit(ladder, Mc.blocks.state(LADDER), &"generation")
	Mc.world.edit(wall, McBlockState.new(), &"pack")
	await _ticks(3)
	assert_true(Mc.world.get_block(ladder).is_air(), "side_east 锚点 (−1,0,0) 拆 → 自动破坏")
