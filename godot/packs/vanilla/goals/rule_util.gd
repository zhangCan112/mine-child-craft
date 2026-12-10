extends RefCounted

static func value(name: StringName, fallback: Variant) -> Variant:
	var cb := Mc.hooks.get_hook(&"rule")
	if not cb.is_valid():
		return fallback
	return cb.call(name, fallback)

static func number(name: StringName, fallback: float) -> float:
	var v: Variant = value(name, fallback)
	return float(v) if v is float or v is int else fallback

static func entry(table_name: StringName, key: Variant, fallback: float) -> float:
	var t: Variant = value(table_name, {})
	if t is Dictionary and (t as Dictionary).has(key):
		return float((t as Dictionary)[key])
	return fallback
