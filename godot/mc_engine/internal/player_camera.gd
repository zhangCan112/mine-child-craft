extends RefCounted

const Rule := preload("res://mc_engine/internal/rule_defaults.gd")

static func eye_offset(mode: int, back: Vector3, hit: Callable) -> Vector3:
	var dist := float(Rule.value(&"third_person_distance"))
	if mode == 0 or dist <= 0 or back.length_squared() <= 0:
		return Vector3.ZERO
	var dir := back.normalized()
	if mode == 2:
		dir = -dir
	var d := dist
	if hit.is_valid():
		var found := float(hit.call(dir, dist))
		if found >= 0:
			d = maxf(found - 0.5, 0.5)
	return dir * d
