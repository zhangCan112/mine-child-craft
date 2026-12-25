extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const _ROOT: StringName = &"overworld"

static func defs() -> Dictionary:
	var v: Variant = _Rule.value(&"layer_defs")
	return v if v is Dictionary else {}

static func def(layer: StringName) -> Dictionary:
	var all: Dictionary = defs()
	if all.is_empty():
		return {}
	var hit: Variant = all.get(layer, null)
	if hit == null:
		hit = all.get(String(layer), null)
	return hit if hit is Dictionary else {}

static func root() -> StringName:
	return _ROOT

static func has_sky(layer: StringName) -> bool:
	var d := def(layer)
	return bool(d["has_sky"]) if d.has("has_sky") else true

static func ambient(layer: StringName) -> float:
	var v: Variant = def(layer).get("ambient_light", null)
	return float(v) if (v is int or v is float) else float(0)

static func fixed_sky(layer: StringName) -> Variant:
	var v: Variant = def(layer).get("fixed_sky_factor", null)
	return float(v) if (v is int or v is float) else null

static func profile(layer: StringName) -> String:
	if layer != _ROOT:
		var p_v: Variant = def(layer).get("profile", null)
		if p_v is String or p_v is StringName:
			var p := String(p_v)
			if p != "":
				return p
	return String(_Rule.value(&"worldgen_profile"))

static func sky_color(layer: StringName) -> Variant:
	var v: Variant = def(layer).get("sky_color", null)
	if v is Color:
		return v
	if v is Array and (v as Array).size() >= 3:
		var a: Array = v
		return Color8(int(a[0]), int(a[1]), int(a[2]))
	return null
