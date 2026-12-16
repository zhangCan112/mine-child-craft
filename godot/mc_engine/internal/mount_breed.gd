extends RefCounted

const Rule := preload("res://mc_engine/internal/rule_defaults.gd")

static func drive_vehicle(player: McPlayer, vehicle: Node3D, move_vec: Vector2, jump: bool,
		in_water: bool) -> Vector3:
	if player == null or not is_instance_valid(player) \
			or vehicle == null or not is_instance_valid(vehicle):
		return Vector3.ZERO
	var ent := vehicle as McEntity
	var seat := 1.0
	if ent != null and ent.def != null:
		seat = ent.def.hitbox.y
	player.global_position = vehicle.global_position + Vector3(0, seat, 0)
	if ent != null and not ent.data.has("saddled") \
			and bool(ent.data.get("require_saddle", false)):
		return Vector3.ZERO
	var kind := _vehicle_kind(ent)
	var speed: float = 0
	var ride_speed: float = 0
	if ent != null:
		ride_speed = float(ent.data.get("ride_speed", 0))
	if kind == &"boat":
		if in_water:
			speed = float(Rule.value(&"vehicle_boat_speed"))
	elif kind == &"horse":
		if not in_water:
			speed = float(Rule.value(&"vehicle_horse_speed"))
			if ride_speed > 0:
				speed = ride_speed
	elif kind == &"rail":
		speed = float(Rule.value(&"minecart_push_speed"))
	if speed <= 0:
		return Vector3.ZERO
	var vy: float = 0
	if jump and kind == &"horse" and not in_water:
		vy = float(Rule.value(&"jump_velocity"))
		if ent != null:
			var ride_jump := float(ent.data.get("jump_strength", 0))
			if ride_jump > 0:
				vy = ride_jump
	var dir := Vector3(move_vec.x, 0, move_vec.y)
	if dir.length_squared() > 0:
		dir = dir.normalized()
	return dir * speed + Vector3(0, vy, 0)

static func feed_breed(entity: McEntity, food_id: StringName, tick_n: int) -> bool:
	if entity == null or entity.def == null:
		return false
	if bool(entity.data.get("baby", false)):
		return false
	if tick_n < int(entity.data.get("breed_cd_until", 0)):
		return false
	var foods_v: Variant = _species_table(Rule.value(&"breed_foods"), entity.def.id)
	if not (foods_v is Array):
		return false
	for f_v: Variant in (foods_v as Array):
		if StringName(String(f_v)) != food_id:
			continue
		entity.data["love_until"] = tick_n + int(Rule.value(&"breed_love_ticks"))
		return true
	return false

static func try_mate(a: McEntity, b: McEntity, tick_n: int) -> McEntity:
	if a == null or b == null or a == b or a.def == null or b.def == null:
		return null
	if a.def.id != b.def.id:
		return null
	if tick_n >= int(a.data.get("love_until", 0)) \
			or tick_n >= int(b.data.get("love_until", 0)):
		return null
	if a.global_position.distance_to(b.global_position) > 4:
		return null
	var cd := int(Rule.value(&"breed_cooldown_ticks"))
	a.data.erase("love_until")
	b.data.erase("love_until")
	a.data["breed_cd_until"] = tick_n + cd
	b.data["breed_cd_until"] = tick_n + cd
	var mid := (a.global_position + b.global_position) * 0.5
	return Mc.entities.spawn(a.def.id, mid, {"baby": true, "baby_until": tick_n + cd})

static func try_tame(entity: McEntity, player: McPlayer, item_id: StringName,
		rng: RandomNumberGenerator) -> bool:
	if entity == null or entity.def == null or player == null or rng == null:
		return false
	if bool(entity.data.get("tamed", false)):
		return false
	var entry_v: Variant = _species_table(Rule.value(&"tame_foods"), entity.def.id)
	if not (entry_v is Dictionary):
		return false
	var items_v: Variant = (entry_v as Dictionary).get("items")
	if not (items_v is Array):
		return false
	var matched := false
	for i_v: Variant in (items_v as Array):
		if StringName(String(i_v)) == item_id:
			matched = true
			break
	if not matched:
		return false
	if rng.randf() >= float((entry_v as Dictionary).get("chance", 0)):
		return false
	entity.data["tamed"] = true
	entity.data["owner"] = player.get_instance_id()
	entity.data["sitting"] = false
	entity.data["persistent"] = true
	return true

static func toggle_sit(entity: McEntity, player: McPlayer) -> bool:
	if entity == null or player == null:
		return false
	if not bool(entity.data.get("tamed", false)):
		return false
	if int(entity.data.get("owner", 0)) != player.get_instance_id():
		return false
	entity.data["sitting"] = not bool(entity.data.get("sitting", false))
	return true

static func _vehicle_kind(ent: McEntity) -> StringName:
	if ent == null:
		return &""
	var kv: Variant = ent.data.get("vehicle_kind")
	if kv is String or kv is StringName:
		return StringName(String(kv))
	if ent.def == null:
		return &""
	if ent.def.physics_kind == &"rail":
		return &"rail"
	var sid := String(ent.def.id)
	if sid.contains("boat"):
		return &"boat"
	if sid.contains("horse") or sid.contains("donkey"):
		return &"horse"
	return &""

static func _species_table(table_v: Variant, id: StringName) -> Variant:
	if not (table_v is Dictionary):
		return null
	var table := table_v as Dictionary
	var v: Variant = table.get(String(id))
	if v != null:
		return v
	return table.get(id)
