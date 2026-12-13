extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

static func add(store: Dictionary, id: StringName, duration: int, amplifier: int = 0) -> void:
	if id == &"":
		return
	if duration <= 0:
		store.erase(id)
		return
	if store.has(id):
		var cur: Dictionary = store[id]
		var ca: int = int(cur.get("amplifier", 0))
		var cd: int = int(cur.get("duration", 0))
		if amplifier > ca or (amplifier == ca and duration > cd):
			store[id] = {"id": id, "duration": duration, "amplifier": maxi(amplifier, 0)}
		return
	store[id] = {"id": id, "duration": duration, "amplifier": maxi(amplifier, 0)}

static func remove(store: Dictionary, id: StringName) -> void:
	store.erase(id)

static func clear(store: Dictionary) -> void:
	store.clear()

static func list(store: Dictionary) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for k: Variant in store.keys():
		var e: Dictionary = store[k]
		out.append(e.duplicate())
	return out

static func level_of(store: Dictionary, id: StringName) -> int:
	if not store.has(id):
		return 0
	return int((store[id] as Dictionary).get("amplifier", 0)) + 1

const _EMPTY_MODS := {
	"speed_mult": 1.0,
	"damage_mult": 1.0,
	"damage_add": 0,
	"damage_taken_mult": 1.0,
	"mining_mult": 1.0,
	"jump_add": 0,
	"hunger_exhaust": 0,
	"fire_immune": false,
	"water_breathing": false,
	"slow_fall": false,
}

static func tick_host(store: Dictionary, host: Node, tick_n: int, is_player: bool) -> Dictionary:
	if store.is_empty():
		return _EMPTY_MODS
	var mods := _EMPTY_MODS.duplicate()
	var table_v: Variant = _Rule.value(&"status_effects")
	var table: Dictionary = table_v if table_v is Dictionary else {}
	var gone: Array[StringName] = []
	for k: Variant in store.keys():
		var id := StringName(String(k))
		var e: Dictionary = store[k]
		var def_v: Variant = table.get(k, null)
		if not (def_v is Dictionary):
			def_v = table.get(String(k), null)
		if def_v is Dictionary and host != null:
			_apply(id, e, def_v, host, tick_n, is_player, mods, gone)
		if gone.has(id):
			continue
		var left: int = int(e.get("duration", 0)) - 1
		if left <= 0:
			gone.append(id)
		else:
			e["duration"] = left
			store[k] = e
	for g: StringName in gone:
		store.erase(g)
	if host != null:
		_prune(store, table, host, is_player)
	return mods

static func _apply(id: StringName, e: Dictionary, def: Dictionary, host: Node,
		tick_n: int, is_player: bool, mods: Dictionary, gone: Array[StringName]) -> void:
	var lf := float(int(e.get("amplifier", 0)) + 1)
	if def.has("speed_per_level"):
		mods["speed_mult"] = float(mods.get("speed_mult", 1.0)) \
			+ float(def["speed_per_level"]) * lf
	if def.has("mining_per_level"):
		mods["mining_mult"] = float(mods.get("mining_mult", 1.0)) \
			+ float(def["mining_per_level"]) * lf
	if def.has("damage_add_per_level"):
		mods["damage_add"] = float(mods.get("damage_add", 0)) \
			+ float(def["damage_add_per_level"]) * lf
	if def.has("damage_taken_per_level"):
		var taken := float(mods.get("damage_taken_mult", 1.0)) \
			+ float(def["damage_taken_per_level"]) * lf
		mods["damage_taken_mult"] = maxf(taken, 1.0 - float(4) / float(4 + 1))
	if def.has("jump_add_per_level"):
		mods["jump_add"] = float(mods.get("jump_add", 0)) \
			+ float(def["jump_add_per_level"]) * lf
	if def.has("fire_immune"):
		mods["fire_immune"] = true
	if def.has("water_breathing"):
		mods["water_breathing"] = true
	if def.has("slow_fall"):
		mods["slow_fall"] = true
	_mark(host, def, lf, is_player, mods)
	if def.has("instant_heal"):
		_heal(host, float(def["instant_heal"]) * lf)
		gone.append(id)
		return
	if def.has("instant_damage"):
		_hurt(host, float(def["instant_damage"]) * lf, float(def.get("min_health", 0)))
		gone.append(id)
		return
	if def.has("heal_interval"):
		var hi := int(def["heal_interval"])
		if hi > 0 and tick_n % hi == 0:
			_heal(host, float(def.get("heal_amount", 0)) * lf)
	if def.has("damage_interval"):
		var di := int(def["damage_interval"])
		if di > 0 and tick_n % di == 0:
			_hurt(host, float(def.get("damage_amount", 0)) * lf,
				float(def.get("min_health", 0)))

static func _heal(host: Node, amount: float) -> void:
	if amount <= 0 or not host.has_method("heal"):
		return
	host.call("heal", amount)

static func _hurt(host: Node, amount: float, min_hp: float) -> void:
	if amount <= 0 or not host.has_method("damage"):
		return
	var hp_v: Variant = host.get("health")
	if not (hp_v is float or hp_v is int):
		return
	var room := float(hp_v) - min_hp
	if room <= 0:
		return
	host.call("damage", minf(amount, room), {"kind": &"magic"})

static func _mark(host: Node, def: Dictionary, lf: float, is_player: bool,
		mods: Dictionary) -> void:
	var d_v: Variant = host.get("data")
	if not (d_v is Dictionary):
		d_v = {}
	var d := d_v as Dictionary
	if bool(def.get("invisible", false)):
		d["invisible"] = true
	if bool(def.get("night_vision", false)):
		d["night_vision"] = true
	if is_player and def.has("exhaust_per_tick"):
		mods["hunger_exhaust"] = float(mods.get("hunger_exhaust", 0)) \
			+ float(def["exhaust_per_tick"]) * lf
	if def.has("shield_per_level"):
		d["absorption"] = maxf(float(d.get("absorption", 0)),
			float(def["shield_per_level"]) * lf)

static func _prune(store: Dictionary, table: Dictionary, host: Node, is_player: bool) -> void:
	var d_v: Variant = host.get("data")
	if not (d_v is Dictionary):
		return
	var d := d_v as Dictionary
	if not _any_def(store, table, "invisible"):
		d.erase("invisible")
	if not _any_def(store, table, "night_vision"):
		d.erase("night_vision")
	if is_player and not _any_def(store, table, "exhaust_per_tick"):
		d.erase("hunger_exhaust")
	if not _any_def(store, table, "shield_per_level"):
		d.erase("absorption")

static func _any_def(store: Dictionary, table: Dictionary, key: String) -> bool:
	for k: Variant in store.keys():
		var def_v: Variant = table.get(k, null)
		if not (def_v is Dictionary):
			def_v = table.get(String(k), null)
		if def_v is Dictionary and (def_v as Dictionary).has(key):
			return true
	return false
