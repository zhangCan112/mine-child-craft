extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const _EPS: float = 1.0 / 1000

const _ATTACH_PROPS: Array[StringName] = [&"attach", &"axis"]

const _DECAL_PREFIX: String = "decal:"

static func shape_key(def: McBlockDef) -> String:
	var hit: String = def.hitbox
	if hit.begins_with(_DECAL_PREFIX):
		return hit.substr(_DECAL_PREFIX.length())
	return hit

static func is_decal(def: McBlockDef) -> bool:
	return def != null and def.hitbox.begins_with(_DECAL_PREFIX)

static func boxes_for(state: McBlockState) -> Array[AABB]:
	var out: Array[AABB] = []
	if state == null or state.is_air():
		return out
	var def: McBlockDef = state.def()
	if def == null or def.is_fluid or def.hitbox == "none":
		return out
	var hit: String = shape_key(def)
	if hit == "full" and def.render_kind != &"box":
		out.append(AABB(Vector3.ZERO, Vector3.ONE))
		return out
	var shapes_v: Variant = _Rule.value(&"block_shapes")
	if not (shapes_v is Dictionary):
		return out
	var shapes: Dictionary = shapes_v
	var facing := "north"
	var facing_v: Variant = state.get_prop(&"facing")
	if facing_v is String or facing_v is StringName:
		facing = String(facing_v)
	var pinned: String = hit + ":" + facing
	var pre_rotated: bool = shapes.has(pinned)
	var raw_v: Variant = shapes[pinned] if pre_rotated else _shape_entry(shapes, state, hit)
	if raw_v is Dictionary:
		raw_v = (raw_v as Dictionary).get("boxes", [])
	if not (raw_v is Array):
		return out
	var mirror := false
	var half_v: Variant = state.get_prop(&"half")
	if half_v is String and String(half_v) == "top" and not shapes.has(hit + ":top"):
		mirror = true
	for ev: Variant in (raw_v as Array):
		if not (ev is Array) or (ev as Array).size() < 6:
			continue
		var e: Array = ev
		var x0: float = float(e[0])
		var y0: float = float(e[1])
		var z0: float = float(e[2])
		var x1: float = float(e[3])
		var y1: float = float(e[4])
		var z1: float = float(e[3 + 2])
		if mirror:
			var my0: float = 1.0 - y1
			var my1: float = 1.0 - y0
			y0 = my0
			y1 = my1
		var rx0: float = x0
		var ry0: float = y0
		var rz0: float = z0
		var rx1: float = x1
		var rz1: float = z1
		if facing == "east" and not pre_rotated:
			x0 = 1.0 - rz1
			x1 = 1.0 - rz0
			z0 = rx0
			z1 = rx1
		elif facing == "south" and not pre_rotated:
			x0 = 1.0 - rx1
			x1 = 1.0 - rx0
			z0 = 1.0 - rz1
			z1 = 1.0 - rz0
		elif facing == "west" and not pre_rotated:
			x0 = rz0
			x1 = rz1
			z0 = 1.0 - rx1
			z1 = 1.0 - rx0
		var mnx: float = minf(x0, x1)
		var mny: float = minf(y0, y1)
		var mnz: float = minf(z0, z1)
		var mxx: float = maxf(x0, x1)
		var mxy: float = maxf(y0, y1)
		var mxz: float = maxf(z0, z1)
		out.append(AABB(Vector3(mnx, mny, mnz), Vector3(mxx - mnx, mxy - mny, mxz - mnz)))
	return out

static func is_full_cube(state: McBlockState) -> bool:
	var boxes := boxes_for(state)
	if boxes.size() != 1:
		return false
	var a: AABB = boxes[0]
	return a.position.x <= _EPS and a.position.y <= _EPS and a.position.z <= _EPS \
		and a.end.x >= 1.0 - _EPS and a.end.y >= 1.0 - _EPS and a.end.z >= 1.0 - _EPS

static func ray_hit(from_local: Vector3, dir: Vector3, max_t: float, boxes: Array[AABB]) -> Dictionary:
	if max_t <= 0:
		return {"hit": false}
	var best_t: float = max_t
	var best_n := Vector3.ZERO
	var found := false
	for a: AABB in boxes:
		var t_lo: float = 0
		var t_hi: float = max_t
		var axis: int = -1
		var ok := true
		for ax in range(3):
			var o: float = from_local[ax]
			var d: float = dir[ax]
			var lo: float = a.position[ax]
			var hi: float = a.end[ax]
			if d == 0:
				if o < lo or o > hi:
					ok = false
					break
				continue
			var t0: float = (lo - o) / d
			var t1: float = (hi - o) / d
			if t0 > t1:
				var tmp: float = t0
				t0 = t1
				t1 = tmp
			if t0 > t_lo:
				t_lo = t0
				axis = ax
			if t1 < t_hi:
				t_hi = t1
		if not ok or t_lo > t_hi:
			continue
		if found and t_lo >= best_t:
			continue
		var sg := 1.0
		if axis == 0:
			sg = -1.0 if dir.x > 0 else 1.0
			best_n = Vector3(sg, 0, 0)
		elif axis == 1:
			sg = -1.0 if dir.y > 0 else 1.0
			best_n = Vector3(0, sg, 0)
		elif axis == 2:
			sg = -1.0 if dir.z > 0 else 1.0
			best_n = Vector3(0, 0, sg)
		else:
			best_n = Vector3.ZERO
		best_t = t_lo
		found = true
	if not found:
		return {"hit": false}
	return {"hit": true, "t": best_t, "normal": best_n}

static func has_parts(def: McBlockDef) -> bool:
	if def == null:
		return false
	var shapes_v: Variant = _Rule.value(&"block_shapes")
	if not (shapes_v is Dictionary):
		return false
	var raw_v: Variant = (shapes_v as Dictionary).get(shape_key(def))
	return raw_v is Dictionary and (raw_v as Dictionary).get("parts") is Array

static func parts_for(state: McBlockState) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	if state == null or state.is_air():
		return out
	var def: McBlockDef = state.def()
	if def == null:
		return out
	var shapes_v: Variant = _Rule.value(&"block_shapes")
	if not (shapes_v is Dictionary):
		return out
	var raw_v: Variant = _shape_entry(shapes_v, state, shape_key(def))
	if not (raw_v is Dictionary):
		return out
	var parts_v: Variant = (raw_v as Dictionary).get("parts", [])
	if not (parts_v is Array):
		return out
	for part_v: Variant in parts_v:
		if not (part_v is Dictionary):
			continue
		var part: Dictionary = part_v
		var box_v: Variant = part.get("box")
		if box_v is Array and (box_v as Array).size() >= 6 and cond_match(part.get("when", {}), state):
			out.append(part)
	return out

static func cond_match(cond: Variant, state: McBlockState) -> bool:
	if not (cond is Dictionary):
		return false
	for key_v: Variant in (cond as Dictionary):
		var want: Variant = (cond as Dictionary)[key_v]
		if key_v == &"any" or key_v == "any":
			if not (want is Array):
				return false
			var hit := false
			for sub_v: Variant in want:
				if cond_match(sub_v, state):
					hit = true
			if not hit:
				return false
		elif key_v == &"all" or key_v == "all":
			if not (want is Array):
				return false
			for sub_v: Variant in want:
				if not cond_match(sub_v, state):
					return false
		elif key_v == &"not" or key_v == "not":
			if cond_match(want, state):
				return false
		else:
			var got: Variant = state.get_prop(StringName(String(key_v)))
			if want is Array:
				if not (want as Array).has(got):
					return false
			elif got != want:
				return false
	return true

static func _shape_entry(shapes: Dictionary, state: McBlockState, hit: String) -> Variant:
	var type_v: Variant = state.get_prop(&"type")
	if type_v != null:
		var kt: String = hit + ":" + String(type_v)
		if shapes.has(kt):
			return shapes[kt]
	var open_v: Variant = state.get_prop(&"open")
	if open_v != null:
		var ko: String = hit + (":open" if bool(open_v) else ":closed")
		var hinge_v: Variant = state.get_prop(&"hinge")
		if hinge_v != null and shapes.has(ko + ":" + String(hinge_v)):
			return shapes[ko + ":" + String(hinge_v)]
		if shapes.has(ko):
			return shapes[ko]
	var half_v: Variant = state.get_prop(&"half")
	if half_v != null:
		var kh: String = hit + ":" + String(half_v)
		if shapes.has(kh):
			return shapes[kh]
	for prop: StringName in _ATTACH_PROPS:
		var v: Variant = state.get_prop(prop)
		if v != null:
			var kp: String = hit + ":" + String(v)
			if shapes.has(kp):
				return shapes[kp]
	if shapes.has(hit):
		return shapes[hit]
	return null
