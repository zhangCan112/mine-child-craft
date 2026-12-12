extends RefCounted


static func step_falling(pos: Vector3, vel: Vector3, age: int, on_floor: bool,
		rules: Dictionary) -> Dictionary:
	var g: float = float(rules.get("falling_block_gravity", 0))
	var drag: float = float(rules.get("falling_block_drag", 1.0))
	var max_t: int = int(rules.get("falling_block_max_ticks", 0))
	if g <= 0:
		return {"action": &"noop", "v": vel}
	if max_t > 0 and age >= max_t:
		return {"action": &"drop", "v": Vector3.ZERO}
	var nv := vel
	nv.y = (nv.y - g) * drag
	nv.x *= drag
	nv.z *= drag
	if on_floor:
		return {"action": &"land", "v": Vector3.ZERO}
	return {"action": &"move", "v": nv}


static func step_tnt(vel: Vector3, fuse: int, on_floor: bool, rules: Dictionary) -> Dictionary:
	var g: float = float(rules.get("falling_block_gravity", 0))
	var drag: float = float(rules.get("falling_block_drag", 1.0))
	var left := fuse - 1
	if left <= 0:
		return {"action": &"explode", "fuse": 0, "v": Vector3.ZERO,
			"power": float(rules.get("tnt_power", 0))}
	var nv := vel
	nv.y = (nv.y - g) * drag
	nv.x *= drag
	nv.z *= drag
	if on_floor:
		nv.x = 0
		nv.z = 0
		nv.y = maxf(nv.y, 0)
	return {"action": &"tick", "fuse": left, "v": nv}
