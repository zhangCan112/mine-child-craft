extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

static var _stats: Dictionary = {}
static var _earned: Dictionary = {}

static func record_stat(category: StringName, key: StringName, delta: int = 1) -> int:
	return _record(category, key, delta, null)

static func get_stat(category: StringName, key: StringName) -> int:
	var row_v: Variant = _stats.get(category)
	if not (row_v is Dictionary):
		return 0
	return int((row_v as Dictionary).get(key, 0))

static func has_advancement(id: StringName) -> bool:
	return _earned.has(id)

static func earned_list() -> Array[StringName]:
	var out: Array[StringName] = []
	for id_v: Variant in _earned.keys():
		out.append(StringName(String(id_v)))
	return out

static func grant(id: StringName, player = null) -> bool:
	if _earned.has(id):
		return false
	var def_v: Variant = _defs().get(id)
	if not (def_v is Dictionary):
		return false
	var parent := StringName(String((def_v as Dictionary).get("parent", "")))
	if parent != &"" and not _earned.has(parent):
		return false
	_earned[id] = true
	if Mc.events != null:
		Mc.events.emit(&"advancement_earned", [player, id])
	return true

static func bind_events() -> Array[int]:
	if Mc.events == null:
		return []
	return [
		Mc.events.on(&"block_broken", _on_block_broken),
		Mc.events.on(&"entity_died", _on_entity_died),
		Mc.events.on(&"recipe_crafted", _on_recipe_crafted),
	]

static func unbind_events(subs: Array[int]) -> void:
	if Mc.events == null:
		return
	for id in subs:
		Mc.events.off(int(id))

static func snapshot() -> Dictionary:
	var stats: Dictionary = {}
	for c_v: Variant in _stats.keys():
		var row_v: Variant = _stats[c_v]
		var row: Dictionary = {}
		if row_v is Dictionary:
			for k_v: Variant in (row_v as Dictionary).keys():
				row[String(k_v)] = int((row_v as Dictionary)[k_v])
		stats[String(c_v)] = row
	var earned: Array = []
	for id_v: Variant in _earned.keys():
		earned.append(String(id_v))
	return {"stats": stats, "earned": earned}

static func restore(data: Dictionary, _version: int = 1) -> bool:
	_stats = {}
	_earned = {}
	var stats_v: Variant = data.get("stats", {})
	if not (stats_v is Dictionary):
		return false
	for c_v: Variant in (stats_v as Dictionary).keys():
		var row_v: Variant = (stats_v as Dictionary)[c_v]
		if not (row_v is Dictionary):
			return false
		var row: Dictionary = {}
		for k_v: Variant in (row_v as Dictionary).keys():
			var n_v: Variant = (row_v as Dictionary)[k_v]
			if not (n_v is int or n_v is float):
				return false
			row[StringName(String(k_v))] = int(n_v)
		_stats[StringName(String(c_v))] = row
	var earned_v: Variant = data.get("earned", [])
	if not (earned_v is Array):
		return false
	for id_v: Variant in (earned_v as Array):
		_earned[StringName(String(id_v))] = true
	return true

static func reset() -> void:
	_stats = {}
	_earned = {}

static func _record(category: StringName, key: StringName, delta: int, player) -> int:
	var row_v: Variant = _stats.get(category)
	var row: Dictionary = {}
	if row_v is Dictionary:
		row = row_v
	_stats[category] = row
	var cur := int(row.get(key, 0)) + delta
	row[key] = cur
	_evaluate(category, key, cur, player)
	return cur

static func _evaluate(category: StringName, key: StringName, value: int, player) -> void:
	var defs := _defs()
	for id_v: Variant in defs.keys():
		var id := StringName(String(id_v))
		if _earned.has(id):
			continue
		var def_v: Variant = defs[id_v]
		if not (def_v is Dictionary):
			continue
		var def: Dictionary = def_v
		if StringName(String(def.get("category", ""))) != category \
				or StringName(String(def.get("key", ""))) != key:
			continue
		if value < int(def.get("count", 1)):
			continue
		grant(id, player)

static func _defs() -> Dictionary:
	var v: Variant = _Rule.value(&"advancements")
	if not (v is Dictionary):
		return {}
	return v

static func _on_block_broken(_pos: Vector3i, state: McBlockState, player) -> void:
	if state == null or state.def_id == &"":
		return
	_record(&"mined", state.def_id, 1, player)

static func _on_entity_died(entity: McEntity, _cause: StringName) -> void:
	if entity == null or entity.def == null or entity.def.id == &"":
		return
	var who: Variant = entity.data.get("hurt_by", null)
	_record(&"killed", entity.def.id, 1, who if is_instance_valid(who) and who is McPlayer else null)

static func _on_recipe_crafted(recipe: McRecipe, count: int) -> void:
	if recipe == null or recipe.result_id == &"":
		return
	_record(&"crafted", recipe.result_id, count, Mc.game.player if Mc.game != null else null)
