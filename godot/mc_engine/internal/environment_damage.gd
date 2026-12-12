extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

static func cell_matches_tags(pos: Vector3i, tags_rule: StringName) -> bool:
	if Mc.world == null:
		return false
	var tags_v: Variant = _Rule.value(tags_rule)
	if not (tags_v is Array) or (tags_v as Array).is_empty():
		return false
	var st := Mc.world.get_block(pos)
	if st == null or st.is_air() or st.def() == null:
		return false
	var block_tags: Array[StringName] = (st.def() as McBlockDef).tags
	for t_v: Variant in (tags_v as Array):
		if block_tags.has(StringName(String(t_v))):
			return true
	return false

static func adjacent_matches_tags(cell: Vector3i, tags_rule: StringName) -> bool:
	if cell_matches_tags(cell, tags_rule):
		return true
	for off: Vector3i in [Vector3i(1, 0, 0), Vector3i(-1, 0, 0),
			Vector3i(0, 0, 1), Vector3i(0, 0, -1)]:
		if cell_matches_tags(cell + off, tags_rule):
			return true
	return false

static func evaluate(flags: Dictionary, rules: Dictionary) -> Dictionary:
	if bool(flags.get("creative", false)):
		return {}
	if bool(flags.get("lava", false)):
		return _hit(&"lava", rules.get("lava_damage_ticks", 0), rules.get("lava_damage", 0))
	var fire := _fire_hit(flags, rules)
	if not fire.is_empty():
		return fire
	if bool(flags.get("head_solid", false)):
		return _hit(&"in_wall", rules.get("suffocate_damage_ticks", 0),
			rules.get("suffocate_damage", 0))
	if bool(flags.get("void", false)):
		return _hit(&"void", rules.get("void_damage_ticks", 0), rules.get("void_damage", 0))
	if bool(flags.get("cactus", false)):
		return _hit(&"cactus", rules.get("cactus_damage_ticks", 0), rules.get("cactus_damage", 0))
	var snow := int(flags.get("snow_ticks", 0))
	var freeze := int(rules.get("freeze_ticks", 0))
	if freeze > 0 and snow >= freeze:
		return {"kind": &"freeze", "amount": float(rules.get("freeze_damage", 0)),
			"interval": freeze}
	return {}

static func _fire_hit(flags: Dictionary, rules: Dictionary) -> Dictionary:
	var dur := int(rules.get("fire_duration_ticks", 0))
	var left := int(flags.get("fire_left", 0))
	var every := int(rules.get("fire_damage_ticks", 0))
	if dur <= 0 or left <= 0 or every <= 0:
		return {}
	return {"kind": &"on_fire", "amount": float(rules.get("fire_damage", 0)), "interval": every}

static func _hit(kind: StringName, ticks: Variant, amount: Variant) -> Dictionary:
	var every := int(ticks)
	if every <= 0:
		return {}
	return {"kind": kind, "amount": float(amount), "interval": every}
