## volume_dda.gd — internal
## 职责：体素 DDA 射线纯函数（Amanatides–Woo；P-20 显式例外，可脱离 SceneTree 单测）
## interface: static traverse(blocks: Callable, from: Vector3, dir: Vector3, max_dist: float, hit_fluids: bool) -> Dictionary
## 依赖: McBlockState（public 值类型）、world_topology（floor_pos）
## 可测性: Dictionary 夹具 + blocks 回调（tests/unit/test_volume_dda.gd）
## 禁止事项: 不用 PhysicsServer 做方块射线；hitbox none 的非流体 W2 按满块处理（偏差记票尾，M2 形状精确）
extends RefCounted

const WorldTopology := preload("res://mc_engine/internal/world_topology.gd")


# 逐体素步进；blocks(pos: Vector3i) -> McBlockState（未加载 = 空气）
# 命中 → {"hit_kind": block|fluid, "position", "normal", "block_pos", "block", "is_fluid"}；否则 {"hit_kind": none}
static func traverse(blocks: Callable, from: Vector3, dir: Vector3, max_dist: float, hit_fluids: bool) -> Dictionary:
	if dir == Vector3.ZERO or max_dist <= 0:
		return {"hit_kind": &"none"}
	var pos: Vector3i = WorldTopology.floor_pos(from)
	# t_delta = 1/|dir|；t_max 按轴（dir 分量为 0 → INF）
	var t_delta := Vector3(INF, INF, INF)
	var t_max := Vector3(INF, INF, INF)
	if dir.x != 0:
		t_delta.x = absf(1.0 / dir.x)
		if dir.x > 0:
			t_max.x = (floorf(from.x) + 1.0 - from.x) / dir.x
		else:
			t_max.x = (from.x - floorf(from.x)) / -dir.x
	if dir.y != 0:
		t_delta.y = absf(1.0 / dir.y)
		if dir.y > 0:
			t_max.y = (floorf(from.y) + 1.0 - from.y) / dir.y
		else:
			t_max.y = (from.y - floorf(from.y)) / -dir.y
	if dir.z != 0:
		t_delta.z = absf(1.0 / dir.z)
		if dir.z > 0:
			t_max.z = (floorf(from.z) + 1.0 - from.z) / dir.z
		else:
			t_max.z = (from.z - floorf(from.z)) / -dir.z
	var step := Vector3i(signf(dir.x), signf(dir.y), signf(dir.z))
	# 步数上限（结构常量 4 / 4 已在 T3 global）
	var max_steps: int = ceili(max_dist) * 4 + 4
	# 起点格即命中 → position = from、normal = ZERO
	var state: McBlockState = blocks.call(pos)
	var kind := _hit_kind(state, hit_fluids)
	if kind != &"":
		return _result(kind, from, Vector3.ZERO, pos, state)
	var normal := Vector3.ZERO
	for s in range(max_steps):
		# 取 t_max 最小轴前进；t_enter = 前进前的 t_max
		var axis := 0
		if t_max.y < t_max[axis]:
			axis = 1
		if t_max.z < t_max[axis]:
			axis = 2
		var t_enter: float = t_max[axis]
		if t_enter > max_dist:
			break
		if axis == 0:
			pos.x += step.x
			normal = Vector3(-step.x, 0, 0)
			t_max.x += t_delta.x
		elif axis == 1:
			pos.y += step.y
			normal = Vector3(0, -step.y, 0)
			t_max.y += t_delta.y
		else:
			pos.z += step.z
			normal = Vector3(0, 0, -step.z)
			t_max.z += t_delta.z
		state = blocks.call(pos)
		kind = _hit_kind(state, hit_fluids)
		if kind != &"":
			return _result(kind, from + dir * t_enter, normal, pos, state)
	return {"hit_kind": &"none"}


# 空气 / null 跳；流体按 hit_fluids；未注册 def（null）与 hitbox none 非流体按实心
static func _hit_kind(state: McBlockState, hit_fluids: bool) -> StringName:
	if state == null or state.is_air():
		return &""
	var def := state.def()
	if def != null and def.is_fluid:
		if hit_fluids:
			return &"fluid"
		return &""
	return &"block"


static func _result(kind: StringName, position: Vector3, normal: Vector3, pos: Vector3i, state: McBlockState) -> Dictionary:
	return {
		"hit_kind": kind,
		"position": position,
		"normal": normal,
		"block_pos": pos,
		"block": state,
		"is_fluid": kind == &"fluid",
	}
