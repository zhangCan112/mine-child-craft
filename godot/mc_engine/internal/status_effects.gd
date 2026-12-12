extends RefCounted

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

static func tick_host(store: Dictionary, _host: Node, _tick_n: int, _is_player: bool) -> Dictionary:
	var gone: Array[StringName] = []
	for k: Variant in store.keys():
		var e: Dictionary = store[k]
		var left: int = int(e.get("duration", 0)) - 1
		if left <= 0:
			gone.append(k)
		else:
			e["duration"] = left
			store[k] = e
	for id: StringName in gone:
		store.erase(id)
	return {
		"speed_mult": 1.0,
		"damage_mult": 1.0,
		"damage_add": 0,
		"damage_taken_mult": 1.0,
		"mining_mult": 1.0,
		"jump_add": 0,
		"fire_immune": false,
		"water_breathing": false,
		"slow_fall": false,
	}
