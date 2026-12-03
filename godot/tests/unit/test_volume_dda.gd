## test_volume_dda.gd — test
## 职责：W2-02 DDA 用例 —— 六向命中格与法线 / 斜向步数 / none / 负坐标 / 起点在固体 / 流体开关 / hitbox none 满块 / world.raycast 转换
## interface: test_axis_six_dirs / test_diagonal_steps / test_air_none / test_zero_inputs / test_negative_coords / test_start_inside / test_fluid_switch / test_hitbox_none_full / test_world_raycast
## 依赖: internal/volume_dda（白盒）、McWorld.raycast、Mc.blocks（流体 / 火把 def）、GUT
## 可测性: Dictionary 夹具 + blocks 回调，headless GUT 跑，判定 = 退出码 + junit
extends GutTest

const VolumeDda := preload("res://mc_engine/internal/volume_dda.gd")
const ChunkColumn := preload("res://mc_engine/internal/chunk_column.gd")

var _states: Dictionary = {}
var _calls: int = 0


func before_each() -> void:
	_states = {}
	_calls = 0


func after_each() -> void:
	# 回滚测试注册的 def 与测试写入的世界列
	Mc.blocks._rollback(&"test:w2t")
	Mc.items._rollback(&"test:w2t")
	Mc.world._columns.clear()


# blocks 回调：夹具查表，缺省 = 共享 AIR；顺带计数（步数断言）
func _blocks(p: Vector3i) -> McBlockState:
	_calls += 1
	if _states.has(p):
		return _states[p]
	return McBlockState.new()


func _solid(id: StringName) -> McBlockState:
	var s := McBlockState.new()
	s.def_id = id
	return s


func _register_defs() -> void:
	Mc.packs._loading_id = &"test:w2t"
	Mc.packs._begin_pack(&"test:w2t")
	var water := McBlockDef.new()
	water.id = &"test:water"
	water.is_fluid = true
	Mc.blocks.register(water)
	var torch := McBlockDef.new()
	torch.id = &"test:torch"
	torch.hitbox = "none"
	Mc.blocks.register(torch)
	Mc.packs._end_pack(&"test:w2t", true)


func test_axis_six_dirs() -> void:
	_states[Vector3i(2, 0, 0)] = _solid(&"test:stone")
	_states[Vector3i(-2, 0, 0)] = _solid(&"test:stone")
	_states[Vector3i(0, 2, 0)] = _solid(&"test:stone")
	_states[Vector3i(0, -2, 0)] = _solid(&"test:stone")
	_states[Vector3i(0, 0, 2)] = _solid(&"test:stone")
	_states[Vector3i(0, 0, -2)] = _solid(&"test:stone")
	var from := Vector3(0.5, 0.5, 0.5)
	var cases := [
		[Vector3(1, 0, 0), Vector3i(2, 0, 0), Vector3(-1, 0, 0)],
		[Vector3(-1, 0, 0), Vector3i(-2, 0, 0), Vector3(1, 0, 0)],
		[Vector3(0, 1, 0), Vector3i(0, 2, 0), Vector3(0, -1, 0)],
		[Vector3(0, -1, 0), Vector3i(0, -2, 0), Vector3(0, 1, 0)],
		[Vector3(0, 0, 1), Vector3i(0, 0, 2), Vector3(0, 0, -1)],
		[Vector3(0, 0, -1), Vector3i(0, 0, -2), Vector3(0, 0, 1)],
	]
	for c in cases:
		var res := VolumeDda.traverse(Callable(self, "_blocks"), from, c[0], 4.5, false)
		assert_eq(res.hit_kind, &"block", "六向 +x 命中 block")
		assert_eq(res.block_pos, c[1], "命中格 %s" % str(c[1]))
		assert_eq(res.normal, c[2], "法线 %s" % str(c[2]))
		assert_eq(res.block, _states[c[1]], "block 回原状态")
		assert_false(res.is_fluid, "非流体 is_fluid = false")
		assert_true(res.position.distance_to(from) <= 4.5, "命中点距起点 ≤ max_dist")
	print(" DDA 轴向 4.5 格步数实测（六向合计回调次数）= %d，均值 %.1f" % [_calls, _calls / 6.0])


func test_diagonal_steps() -> void:
	_states[Vector3i(3, 3, 3)] = _solid(&"test:stone")
	var dir := Vector3(1, 1, 1).normalized()
	var res := VolumeDda.traverse(Callable(self, "_blocks"), Vector3(0.5, 0.5, 0.5), dir, 4.5, false)
	assert_eq(res.hit_kind, &"block", "斜向命中")
	assert_eq(res.block_pos, Vector3i(3, 3, 3), "斜向命中格")
	# 斜向等分界：三轴 t_max 数学相等，末步进轴由浮点误差决定 → 法线 = 任一步进轴取反
	var n: Vector3 = res.normal
	assert_true(n in [Vector3(-1, 0, 0), Vector3(0, -1, 0), Vector3(0, 0, -1)],
		"斜向法线 = 末步进轴取反，实测 %s" % str(n))
	assert_true(res.position.distance_to(Vector3(0.5, 0.5, 0.5)) <= 4.5, "4.5 格内命中")
	assert_true(_calls <= 22, "步数 ≤ 22，实测 %d" % _calls)
	print(" DDA 斜向 4.5 格步数实测 = %d（回调次数）" % _calls)


func test_air_none() -> void:
	var res := VolumeDda.traverse(Callable(self, "_blocks"), Vector3(0.5, 0.5, 0.5), Vector3(1, 0, 0), 4.5, false)
	assert_eq(res.hit_kind, &"none", "全空气 → none")


func test_zero_inputs() -> void:
	var r1 := VolumeDda.traverse(Callable(self, "_blocks"), Vector3(0.5, 0.5, 0.5), Vector3(1, 0, 0), 0.0, false)
	assert_eq(r1.hit_kind, &"none", "max_dist = 0 → none")
	var r2 := VolumeDda.traverse(Callable(self, "_blocks"), Vector3(0.5, 0.5, 0.5), Vector3.ZERO, 4.5, false)
	assert_eq(r2.hit_kind, &"none", "dir 零向量 → none")


func test_negative_coords() -> void:
	# 偏差：票面 from z = -3.5，floor_pos(-3.5) = -4（禁 int 截断），故命中格 z = -4 而非票面 -3（记票尾实测记录）
	_states[Vector3i(-1, 10, -4)] = _solid(&"test:stone")
	var res := VolumeDda.traverse(Callable(self, "_blocks"), Vector3(-2.5, 10.5, -3.5), Vector3(1, 0, 0), 4.5, false)
	assert_eq(res.hit_kind, &"block", "负坐标命中")
	assert_eq(res.block_pos, Vector3i(-1, 10, -4), "负 x / 负 z 命中格")
	assert_eq(res.normal, Vector3(-1, 0, 0), "负坐标法线")
	# 对照：z ∈ [-3, -2) 时命中票面格 (-1, 10, -3)
	_states = {Vector3i(-1, 10, -3): _solid(&"test:stone")}
	_calls = 0
	var res2 := VolumeDda.traverse(Callable(self, "_blocks"), Vector3(-2.5, 10.5, -2.5), Vector3(1, 0, 0), 4.5, false)
	assert_eq(res2.block_pos, Vector3i(-1, 10, -3), "对照：命中 (-1, 10, -3)")


func test_start_inside() -> void:
	_states[Vector3i(0, 0, 0)] = _solid(&"test:stone")
	var from := Vector3(0.2, 0.5, 0.3)
	var res := VolumeDda.traverse(Callable(self, "_blocks"), from, Vector3(1, 0, 0), 4.5, false)
	assert_eq(res.hit_kind, &"block", "起点在固体内命中")
	assert_eq(res.position, from, "position = from")
	assert_eq(res.normal, Vector3.ZERO, "normal = ZERO")
	assert_eq(res.block_pos, Vector3i(0, 0, 0), "起点格")


func test_fluid_switch() -> void:
	_register_defs()
	_states[Vector3i(1, 0, 0)] = _solid(&"test:water")
	var r1 := VolumeDda.traverse(Callable(self, "_blocks"), Vector3(0.5, 0.5, 0.5), Vector3(1, 0, 0), 4.5, false)
	assert_eq(r1.hit_kind, &"none", "hit_fluids = false 穿过流体")
	var r2 := VolumeDda.traverse(Callable(self, "_blocks"), Vector3(0.5, 0.5, 0.5), Vector3(1, 0, 0), 4.5, true)
	assert_eq(r2.hit_kind, &"fluid", "hit_fluids = true 命中流体")
	assert_true(r2.is_fluid, "is_fluid = true")
	assert_eq(r2.block_pos, Vector3i(1, 0, 0), "流体命中格")


func test_hitbox_none_full() -> void:
	_register_defs()
	_states[Vector3i(1, 0, 0)] = _solid(&"test:torch")
	var res := VolumeDda.traverse(Callable(self, "_blocks"), Vector3(0.5, 0.5, 0.5), Vector3(1, 0, 0), 4.5, false)
	# 偏差：hitbox none 的非流体 W2 按满块命中（记票尾，M2 形状精确）
	assert_eq(res.hit_kind, &"block", "hitbox none 火把按满块命中")
	assert_false(res.is_fluid, "火把非流体")


func test_world_raycast() -> void:
	_register_defs()
	var col := ChunkColumn.new(0, 0)
	col.state = ChunkColumn._GENERATED
	var stone := _solid(&"test:stone")
	col.set_block(Vector3i(2, 0, 0), stone)
	Mc.world._put_column(Vector2i(0, 0), col)
	var hit := Mc.world.raycast(Vector3(0.5, 0.5, 0.5), Vector3(1, 0, 0), 4.5)
	assert_eq(hit.hit_kind, &"block", "Mc.world.raycast 命中 block")
	assert_eq(hit.block_pos, Vector3i(2, 0, 0), "world.raycast 命中格")
	assert_eq(hit.block, stone, "world.raycast 回方块状态")
	assert_eq(hit.entity, null, "entity 恒 null")
	assert_false(hit.is_fluid, "world.raycast 缺省不打流体")
	var miss := Mc.world.raycast(Vector3(0.5, 0.5, 0.5), Vector3(0, 1, 0), 4.5)
	assert_eq(miss.hit_kind, &"none", "world.raycast 未命中 none")
