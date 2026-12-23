extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Weather := preload("res://mc_engine/internal/weather.gd")
const _LayerDefs := preload("res://mc_engine/internal/layer_defs.gd")

const _AGE_KEY: StringName = &"age"
const _MOISTURE_KEY: StringName = &"moisture"
const _HYDRATE_SPAN: int = 4
const _SPAWN_KEY: StringName = &"spawn_override"
const _BED_SPAWN_KEY: StringName = &"bed_spawn"
const _BED_META: StringName = &"bed_pos"
const _BED_LAYER_META: StringName = &"bed_layer"
const _BED_TAG: StringName = &"bed_tag"
const _BED_DENIED: String = "bed_sleep_denied_"
const _SIGN_KEY: StringName = &"sign_lines"
const _SIGN_LINES: int = 4
const _BONEMEAL_MIN: int = 2
const _BONEMEAL_ROLL: int = 3
const _HOSTILE_RANGE: int = 8


static func is_bed(state: McBlockState) -> bool:
	if state == null or state.is_air():
		return false
	var def := state.def()
	var tag := StringName(String(_Rule.value(_BED_TAG)))
	return def != null and tag != &"" and def.tags.has(tag)


static func use_bed(player: McPlayer, bed_pos: Vector3i) -> void:
	var res := try_sleep(player, bed_pos)
	if bool(res.get("slept", false)):
		return
	var reason := String(res.get("reason", ""))
	if reason == "":
		return
	var text := String(_Rule.value(StringName(_BED_DENIED + reason)))
	if text != "" and Mc.hud != null:
		Mc.hud.toast(text)


static func is_hydrated(pos: Vector3i) -> bool:
	for dx in range(-_HYDRATE_SPAN, _HYDRATE_SPAN + 1):
		for dz in range(-_HYDRATE_SPAN, _HYDRATE_SPAN + 1):
			for dy in range(0, 2):
				if _is_water(pos + Vector3i(dx, dy, dz)):
					return true
	return false


static func step_farmland(pos: Vector3i) -> bool:
	var st := Mc.world.get_block(pos)
	var max_m := _prop_max(st, _MOISTURE_KEY)
	if max_m < 0:
		return false
	var m := clampi(int(st.get_prop(_MOISTURE_KEY)), 0, max_m)
	if is_hydrated(pos):
		if m >= max_m:
			return false
		Mc.world.edit(pos, st.with({_MOISTURE_KEY: m + 1}), &"pack")
		return true
	if m > 0:
		Mc.world.edit(pos, st.with({_MOISTURE_KEY: m - 1}), &"pack")
		return true
	var revert := StringName(String(_Rule.value(&"farmland_revert_block")))
	if revert == &"" or not Mc.blocks.has(revert):
		return false
	if not Mc.world.get_block(pos + Vector3i(0, 1, 0)).is_air():
		return false
	Mc.world.edit(pos, Mc.blocks.state(revert), &"pack")
	return true


static func step_crop(pos: Vector3i, rng: RandomNumberGenerator) -> bool:
	if rng == null:
		return false
	var st := Mc.world.get_block(pos)
	if st.is_air():
		return false
	var data := Mc.world.get_block_data(pos)
	var max_age := _age_max(st, data)
	if max_age < 0:
		return false
	var age := _crop_age(st, data, max_age)
	if age < 0 or age >= max_age:
		return false
	if maxi(Mc.world.get_sky_light(pos), Mc.world.get_block_light(pos)) < _grow_light():
		return false
	var chance := float(_Rule.value(&"crop_growth_chance"))
	if chance <= 0:
		return false
	if is_hydrated(pos + Vector3i(0, -1, 0)):
		chance *= 2
	if rng.randf() >= minf(chance, 1.0):
		return false
	_write_age(pos, st, data, age + 1)
	return true


static func apply_bonemeal(pos: Vector3i, rng: RandomNumberGenerator) -> bool:
	if rng == null:
		return false
	var st := Mc.world.get_block(pos)
	if st.is_air():
		return false
	var data := Mc.world.get_block_data(pos)
	var max_age := _age_max(st, data)
	if max_age < 0:
		return false
	var age := _crop_age(st, data, max_age)
	if age < 0 or age >= max_age:
		return false
	var jump := rng.randi_range(_BONEMEAL_MIN, _BONEMEAL_MIN + _BONEMEAL_ROLL)
	_write_age(pos, st, data, mini(age + jump, max_age))
	return true


static func use_bonemeal(stack: McStack, pos: Vector3i) -> bool:
	var item := String(_Rule.value(&"bonemeal_item"))
	if item == "" or stack == null or stack.is_empty() or String(stack.item_id) != item:
		return false
	var rng := RandomNumberGenerator.new()
	rng.seed = hash([Mc.world.seed, pos, int(Mc.clock.tick_count) if Mc.clock != null else 0])
	return apply_bonemeal(pos, rng)


static func try_sleep(player: McPlayer, bed_pos: Vector3i) -> Dictionary:
	_bind_spawn(player, bed_pos)
	var night := Mc.clock.time_of_day >= int(_Rule.value(&"bed_sleep_night_start"))
	if not night and _Weather.current != &"thunder":
		return {"spawn_set": true, "slept": false, "reason": "not_night"}
	if _hostile_near(bed_pos):
		return {"spawn_set": true, "slept": false, "reason": "hostile_nearby"}
	Mc.clock.set_time_of_day(0)
	Mc.events.emit(&"mc:set_weather", [&"clear"])
	Mc.events.emit(&"player_slept", [player, bed_pos])
	return {"spawn_set": true, "slept": true, "reason": "slept"}


static func respawn_layer_for(player: McPlayer) -> StringName:
	if player != null and player.has_meta(_BED_META) and player.has_meta(_BED_LAYER_META):
		var v: Variant = player.get_meta(_BED_LAYER_META)
		if (v is String or v is StringName) and String(v) != "":
			return StringName(String(v))
	return _LayerDefs.root()


static func has_respawn_bed(player: McPlayer) -> bool:
	if player == null or not player.has_meta(_BED_META):
		return false
	var bed := player.get_meta(_BED_META) as Vector3i
	var data := Mc.world.get_block_data(bed)
	if not (data.has(_SPAWN_KEY) or data.has(_BED_SPAWN_KEY)):
		return false
	if Mc.world.is_loaded(Mc.world.chunk_of(bed)) and Mc.world.get_block(bed).is_air():
		return false
	return true


static func respawn_pos_for(player: McPlayer) -> Vector3:
	if has_respawn_bed(player):
		return Vector3(player.get_meta(_BED_META) as Vector3i) + Vector3(0.5, 1.0, 0.5)
	return Mc.world.spawn_point


static func set_sign_lines(pos: Vector3i, lines: Array[String]) -> void:
	var data := Mc.world.get_block_data(pos)
	var out: Array = []
	for i in range(_SIGN_LINES):
		if i < lines.size():
			out.append(lines[i])
		else:
			out.append("")
	data[_SIGN_KEY] = out
	Mc.world.set_block_data(pos, data)


static func get_sign_lines(pos: Vector3i) -> Array[String]:
	var out: Array[String] = []
	var raw: Variant = Mc.world.get_block_data(pos).get(_SIGN_KEY)
	if raw is Array:
		for v: Variant in raw:
			out.append(String(v))
	return out


static func _is_water(p: Vector3i) -> bool:
	var st := Mc.world.get_block(p)
	if st.is_air() or Mc.world.fluid_level(p) < 0:
		return false
	var d := st.def()
	return d == null or d.light_emission <= 0


static func _crop_age(st: McBlockState, data: Dictionary, max_age: int) -> int:
	var v: Variant = st.get_prop(_AGE_KEY)
	if v is int:
		return clampi(int(v), 0, max_age)
	if data.has(_AGE_KEY):
		return clampi(int(data[_AGE_KEY]), 0, max_age)
	return -1


static func _prop_max(st: McBlockState, key: StringName) -> int:
	if st == null or st.is_air():
		return -1
	var def := st.def()
	if def == null:
		return -1
	var allowed: Variant = def.properties.get(key, null)
	if not (allowed is Array) or (allowed as Array).is_empty():
		return -1
	return int((allowed as Array)[(allowed as Array).size() - 1])


static func _age_max(st: McBlockState, data: Dictionary) -> int:
	var m := _prop_max(st, _AGE_KEY)
	if m >= 0 or not data.has(_AGE_KEY):
		return m
	return int(_Rule.value(&"crop_data_age_max"))

static func _grow_light() -> int:
	return int(_Rule.value(&"crop_light_min"))


static func _write_age(pos: Vector3i, st: McBlockState, data: Dictionary, age: int) -> void:
	data[_AGE_KEY] = age
	Mc.world.set_block_data(pos, data)
	var d := st.def()
	if d == null or not d.properties.has(_AGE_KEY):
		return
	Mc.world.edit(pos, st.with({_AGE_KEY: age}), &"pack")


static func _bind_spawn(player: McPlayer, bed_pos: Vector3i) -> void:
	if player == null:
		return
	var data := Mc.world.get_block_data(bed_pos)
	data[_SPAWN_KEY] = true
	Mc.world.set_block_data(bed_pos, data)
	if not player.has_meta(_BED_META) or (player.get_meta(_BED_META) as Vector3i) != bed_pos:
		player.set_meta(_BED_META, bed_pos)
	player.set_meta(_BED_LAYER_META, Mc.world.current_layer())


static func _hostile_near(bed_pos: Vector3i) -> bool:
	if Mc.entities == null:
		return false
	var center := Vector3(bed_pos) + Vector3(0.5, 0.5, 0.5)
	for e_v: Variant in Mc.entities.overlap(center, _HOSTILE_RANGE):
		var e := e_v as McEntity
		if e != null and e.def != null and e.def.category == &"hostile":
			return true
	return false
