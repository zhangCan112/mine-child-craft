extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _GameRules := preload("res://mc_engine/internal/gamerules.gd")
const _NavScan := preload("res://mc_engine/internal/nav_scan.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")

const _HORIZ4: Array[Vector3i] = [
	Vector3i(1, 0, 0), Vector3i(-1, 0, 0),
	Vector3i(0, 0, 1), Vector3i(0, 0, -1),
]
const _MIN_Y := _Topo._MIN_Y
const _MAX_Y_EXCL := _Topo._MIN_Y + _Topo._WORLD_H

static var _cfg_tick: int = -1
static var _cfg_rev: int = -1
static var _cfg_cb_h: int = 0
static var _cfg_cb_o: int = 0
static var _cfg_cache: Dictionary = {}

static func _to_tag_set(v: Variant) -> Dictionary:
	var out: Dictionary = {}
	if v is Array:
		for t_v: Variant in (v as Array):
			out[StringName(String(t_v))] = true
	return out

static func tick_config() -> Dictionary:
	var t_now: int = int(Mc.clock.tick_count) if Mc.clock != null else -1
	var cb: Callable = Mc.hooks.get_hook(&"rule") if Mc.hooks != null else Callable()
	var cb_h: int = cb.hash()
	var cb_o: int = cb.get_object_id()
	var rev: int = _GameRules.rev
	if t_now > 0 and t_now == _cfg_tick and rev == _cfg_rev and cb_h == _cfg_cb_h and cb_o == _cfg_cb_o \
			and not _cfg_cache.is_empty():
		return _cfg_cache
	var fire_dur := int(_Rule.value(&"fire_duration_ticks"))
	var freeze_t := int(_Rule.value(&"freeze_ticks"))
	var cactus_t := int(_Rule.value(&"cactus_damage_ticks"))
	var rules := {
		"lava_damage_ticks": _Rule.value(&"lava_damage_ticks"),
		"lava_damage": _Rule.value(&"lava_damage"),
		"suffocate_damage_ticks": _Rule.value(&"suffocate_damage_ticks"),
		"suffocate_damage": _Rule.value(&"suffocate_damage"),
		"void_damage_ticks": _Rule.value(&"void_damage_ticks"),
		"void_damage": _Rule.value(&"void_damage"),
		"cactus_damage_ticks": cactus_t,
		"cactus_damage": _Rule.value(&"cactus_damage"),
		"freeze_ticks": freeze_t,
		"freeze_damage": _Rule.value(&"freeze_damage"),
		"fire_duration_ticks": fire_dur,
		"fire_damage_ticks": _Rule.value(&"fire_damage_ticks"),
		"fire_damage": _Rule.value(&"fire_damage"),
	}
	var cfg := {
		"rules": rules,
		"fire_dur": fire_dur,
		"freeze_ticks": freeze_t,
		"void_min_y": int(_Rule.value(&"void_min_y")),
		"cactus_ticks": cactus_t,
		"fire_tags": _to_tag_set(_Rule.value(&"fire_block_tags")),
		"cactus_tags": _to_tag_set(_Rule.value(&"cactus_block_tags")),
		"snow_tags": _to_tag_set(_Rule.value(&"powder_snow_tags")),
	}
	if t_now > 0:
		_cfg_tick = t_now
		_cfg_rev = rev
		_cfg_cb_h = cb_h
		_cfg_cb_o = cb_o
		_cfg_cache = cfg
	return cfg

static func state_matches_set(st: McBlockState, tag_set: Dictionary) -> bool:
	if tag_set.is_empty() or st == null or st.is_air():
		return false
	var d := st.def()
	if d == null or d.tags.is_empty():
		return false
	for t: StringName in d.tags:
		if tag_set.has(t):
			return true
	return false

static func adjacent_matches_set(cell: Vector3i, feet_st: McBlockState, tag_set: Dictionary) -> bool:
	if tag_set.is_empty():
		return false
	if state_matches_set(feet_st, tag_set):
		return true
	if cell.y < _MIN_Y or cell.y >= _MAX_Y_EXCL:
		return false
	var cols_v: Variant = _NavScan.columns_for_world()
	if cols_v is Dictionary:
		var cols: Dictionary = cols_v
		var lx: int = cell.x & 15
		var lz: int = cell.z & 15
		var sy: int = (cell.y - _MIN_Y) >> 4
		var ly_off: int = ((cell.y - _MIN_Y) & 15) * 16 * 16
		if lx >= 1 and lx <= 15 - 1 and lz >= 1 and lz <= 15 - 1:
			var col: Variant = cols.get(Vector2i(cell.x >> 4, cell.z >> 4))
			if col == null:
				return false
			var sec = col.sections[sy]
			if sec == null:
				return false
			var ids: PackedByteArray = sec.ids
			var i: int = lx + 16 * lz + ly_off
			var b0: int = ids[i + 1]
			var b1: int = ids[i - 1]
			var b2: int = ids[i + 16]
			var b3: int = ids[i - 16]
			if (b0 | b1 | b2 | b3) == 0:
				return false
			var pal: Array = sec.pal
			if b0 != 0 and state_matches_set(pal[b0], tag_set):
				return true
			if b1 != 0 and state_matches_set(pal[b1], tag_set):
				return true
			if b2 != 0 and state_matches_set(pal[b2], tag_set):
				return true
			if b3 != 0 and state_matches_set(pal[b3], tag_set):
				return true
			return false
		for off: Vector3i in _HORIZ4:
			var nx: int = cell.x + off.x
			var nz: int = cell.z + off.z
			var col2: Variant = cols.get(Vector2i(nx >> 4, nz >> 4))
			if col2 == null:
				continue
			var sec2 = col2.sections[sy]
			if sec2 == null:
				continue
			var bid: int = (sec2.ids as PackedByteArray)[(nx & 15) + 16 * (nz & 15) + ly_off]
			if bid != 0 and state_matches_set(sec2.pal[bid], tag_set):
				return true
		return false
	for off: Vector3i in _HORIZ4:
		if state_matches_set(Mc.world.get_block(cell + off), tag_set):
			return true
	return false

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
	if Mc.world == null:
		return false
	var tags_v: Variant = _Rule.value(tags_rule)
	if not (tags_v is Array) or (tags_v as Array).is_empty():
		return false
	return adjacent_matches_set(cell, Mc.world.get_block(cell), _to_tag_set(tags_v))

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

static func damage_gated(kind: StringName) -> bool:
	match kind:
		&"fall":
			return not bool(_Rule.value(&"do_fall_damage"))
		&"drowning", &"drown":
			return not bool(_Rule.value(&"do_drowning_damage"))
		&"lava", &"on_fire":
			return not bool(_Rule.value(&"do_fire_damage"))
	return false
