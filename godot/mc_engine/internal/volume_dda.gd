extends RefCounted

const WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const _BlockShapes := preload("res://mc_engine/internal/block_shapes.gd")

static func traverse(blocks: Callable, from: Vector3, dir: Vector3, max_dist: float, hit_fluids: bool) -> Dictionary:
	if dir == Vector3.ZERO or max_dist <= 0:
		return {"hit_kind": &"none"}
	var pos: Vector3i = WorldTopology.floor_pos(from)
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
	var max_steps: int = ceili(max_dist) * 4 + 4
	var state: McBlockState = blocks.call(pos)
	var kind := _hit_kind(state, hit_fluids)
	if kind != &"":
		if kind == &"block":
			var sub: Dictionary = _shape_hit(state, from, dir, max_dist, pos)
			if bool(sub.get("pass", false)):
				kind = &""
			elif not (sub.get("hit", {}) as Dictionary).is_empty():
				return sub["hit"]
		if kind != &"":
			return _result(kind, from, Vector3.ZERO, pos, state)
	var normal := Vector3.ZERO
	for s in range(max_steps):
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
			if kind == &"block":
				var sub: Dictionary = _shape_hit(state, from, dir, max_dist, pos)
				if bool(sub.get("pass", false)):
					continue
				if not (sub.get("hit", {}) as Dictionary).is_empty():
					return sub["hit"]
			return _result(kind, from + dir * t_enter, normal, pos, state)
	return {"hit_kind": &"none"}

static func _shape_hit(state: McBlockState, from: Vector3, dir: Vector3, max_dist: float, pos: Vector3i) -> Dictionary:
	if state == null:
		return {"pass": false, "hit": {}}
	var def: McBlockDef = state.def()
	if def == null or def.is_fluid or def.hitbox == "full" or def.hitbox == "none":
		return {"pass": false, "hit": {}}
	var boxes := _BlockShapes.boxes_for(state)
	if boxes.is_empty() or _BlockShapes.is_full_cube(state):
		return {"pass": false, "hit": {}}
	var hit: Dictionary = _BlockShapes.ray_hit(from - Vector3(pos), dir, max_dist, boxes)
	if not bool(hit.get("hit", false)):
		return {"pass": true, "hit": {}}
	var t: float = float(hit.get("t", 0))
	var n: Vector3 = hit.get("normal", Vector3.ZERO)
	return {"pass": false, "hit": _result(&"block", from + dir * t, n, pos, state)}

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
