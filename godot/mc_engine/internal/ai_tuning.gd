extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

static func _num(v: Variant, fallback: float) -> float:
	if v is float or v is int:
		return maxf(float(v), float(0))
	return fallback

static func _data_num(data: Dictionary, key: String, fallback: float) -> float:
	if data.has(key):
		return _num(data[key], fallback)
	var sn := StringName(key)
	if data.has(sn):
		return _num(data[sn], fallback)
	return fallback

static func _override_entry(e: McEntity, overrides: Dictionary) -> Dictionary:
	if e == null or e.def == null or overrides.is_empty():
		return {}
	var k := String(e.def.id)
	var v: Variant = overrides.get(k, overrides.get(e.def.id, null))
	return v if v is Dictionary else {}

static func move_scale(e: McEntity, g_speed: float = -1.0, g_move: float = -1.0,
		overrides: Variant = null) -> float:
	var gs := _num(_Rule.value(&"ai_speed_scale"), 1.0) if g_speed < float(0) else g_speed
	var gm := _num(_Rule.value(&"ai_move_speed_scale"), 1.0) if g_move < float(0) else g_move
	var ov_map: Dictionary = {}
	if overrides is Dictionary:
		ov_map = overrides as Dictionary
	else:
		var rv: Variant = _Rule.value(&"ai_entity_overrides")
		if rv is Dictionary:
			ov_map = rv as Dictionary
	var ov := _override_entry(e, ov_map)
	var os := _num(ov.get("speed", 1.0), 1.0)
	var om := _num(ov.get("move", 1.0), 1.0)
	var ds := 1.0
	var dm := 1.0
	if e != null:
		ds = _data_num(e.data, "ai_speed_scale", 1.0)
		dm = _data_num(e.data, "ai_move_speed_scale", 1.0)
	return maxf(gs * gm * os * om * ds * dm, float(0))

static func reaction_scale(e: McEntity, g_speed: float = -1.0, g_react: float = -1.0,
		overrides: Variant = null) -> float:
	var gs := _num(_Rule.value(&"ai_speed_scale"), 1.0) if g_speed < float(0) else g_speed
	var gr := _num(_Rule.value(&"ai_reaction_scale"), 1.0) if g_react < float(0) else g_react
	var ov_map: Dictionary = {}
	if overrides is Dictionary:
		ov_map = overrides as Dictionary
	else:
		var rv: Variant = _Rule.value(&"ai_entity_overrides")
		if rv is Dictionary:
			ov_map = rv as Dictionary
	var ov := _override_entry(e, ov_map)
	var os := _num(ov.get("speed", 1.0), 1.0)
	var or_v := _num(ov.get("reaction", 1.0), 1.0)
	var ds := 1.0
	var dr := 1.0
	if e != null:
		ds = _data_num(e.data, "ai_speed_scale", 1.0)
		dr = _data_num(e.data, "ai_reaction_scale", 1.0)
	return maxf(gs * gr * os * or_v * ds * dr, float(0))

static func eval_interval(e: McEntity, base: int) -> int:
	var r := reaction_scale(e)
	if r <= float(0):
		return 0
	return maxi(1, int(round(float(base) / r)))
