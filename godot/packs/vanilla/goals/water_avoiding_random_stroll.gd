class_name WaterAvoidingRandomStroll
extends RandomStroll

const TRIES := 4

func _pick(e: McEntity) -> Vector3:
	var d := _RU.number(&"wander_dist", dist)
	var p := e.global_position
	for i in TRIES:
		var c := Vector3(p.x + e.rng.randf_range(-d, d), p.y, p.z + e.rng.randf_range(-d, d))
		if not _is_fluid(c):
			return c
	return p

func _is_fluid(pos: Vector3) -> bool:
	var cell := Vector3i(floori(pos.x), floori(pos.y), floori(pos.z))
	var st := Mc.world.get_block(cell)
	return st != null and st.def() != null and st.def().is_fluid
