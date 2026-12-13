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
