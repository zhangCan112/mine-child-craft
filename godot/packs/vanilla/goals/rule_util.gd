extends RefCounted

static var _c_tick: int = -1
static var _c_h: int = 0
static var _c_o: int = 0
static var _cache: Dictionary = {}

static func value(name: StringName, fallback: Variant) -> Variant:
	var cb := Mc.hooks.get_hook(&"rule")
	if not cb.is_valid():
		return fallback
	var tn := int(Mc.clock.tick_count) if Mc.clock != null else -1
	var h := cb.hash()
	var o := cb.get_object_id()
	if tn != _c_tick or h != _c_h or o != _c_o:
		_cache.clear()
		_c_tick = tn
		_c_h = h
		_c_o = o
	if tn > 0 and _cache.has(name):
		return _cache[name]
	var v: Variant = cb.call(name, fallback)
	if tn > 0:
		_cache[name] = v
	return v

static func number(name: StringName, fallback: float) -> float:
	var v: Variant = value(name, fallback)
	return float(v) if v is float or v is int else fallback

static func entry(table_name: StringName, key: Variant, fallback: float) -> float:
	var t: Variant = value(table_name, {})
	if t is Dictionary and (t as Dictionary).has(key):
		return float((t as Dictionary)[key])
	return fallback

static func _data_num(data: Dictionary, key: String, fallback: float) -> float:
	if data.has(key):
		var v: Variant = data[key]
		return maxf(float(v), 0.0) if v is float or v is int else fallback
	var sn := StringName(key)
	if data.has(sn):
		var v2: Variant = data[sn]
		return maxf(float(v2), 0.0) if v2 is float or v2 is int else fallback
	return fallback

static func _ov(e: McEntity) -> Dictionary:
	if e == null or e.def == null:
		return {}
	var rv: Variant = value(&"ai_entity_overrides", {})
	if not (rv is Dictionary):
		return {}
	var d := rv as Dictionary
	var hit: Variant = d.get(String(e.def.id), d.get(e.def.id, null))
	return hit if hit is Dictionary else {}

static func move_scale(e: McEntity) -> float:
	var gs := maxf(number(&"ai_speed_scale", 1.0), 0.0)
	var gm := maxf(number(&"ai_move_speed_scale", 1.0), 0.0)
	var ov := _ov(e)
	var os := maxf(float(ov.get("speed", 1.0)), 0.0)
	var om := maxf(float(ov.get("move", 1.0)), 0.0)
	var ds := _data_num(e.data, "ai_speed_scale", 1.0) if e != null else 1.0
	var dm := _data_num(e.data, "ai_move_speed_scale", 1.0) if e != null else 1.0
	return gs * gm * os * om * ds * dm

static func damage_bonus(e: McEntity) -> float:
	if e == null or not e.has_method("get_effects"):
		return 0.0
	var table_v: Variant = value(&"status_effects", {})
	if not (table_v is Dictionary):
		return 0.0
	var out := 0.0
	for ef_v: Variant in e.call("get_effects"):
		if not (ef_v is Dictionary):
			continue
		var ef := ef_v as Dictionary
		var def_v: Variant = (table_v as Dictionary).get(String(ef.get("id", "")), null)
		if def_v is Dictionary and (def_v as Dictionary).has("damage_add_per_level"):
			out += float((def_v as Dictionary)["damage_add_per_level"]) \
				* float(int(ef.get("amplifier", 0)) + 1)
	return out

static func reaction_scale(e: McEntity) -> float:
	var gs := maxf(number(&"ai_speed_scale", 1.0), 0.0)
	var gr := maxf(number(&"ai_reaction_scale", 1.0), 0.0)
	var ov := _ov(e)
	var os := maxf(float(ov.get("speed", 1.0)), 0.0)
	var or_v := maxf(float(ov.get("reaction", 1.0)), 0.0)
	var ds := _data_num(e.data, "ai_speed_scale", 1.0) if e != null else 1.0
	var dr := _data_num(e.data, "ai_reaction_scale", 1.0) if e != null else 1.0
	return gs * gr * os * or_v * ds * dr

static func scale_ticks(base: int, e: McEntity) -> int:
	if base <= 0:
		return base
	var r := maxf(reaction_scale(e), 0.05)
	return maxi(1, int(round(float(base) / r)))
