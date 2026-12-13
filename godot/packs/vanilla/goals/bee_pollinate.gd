class_name BeePollinate
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const FLOWERS: Array[StringName] = [&"minecraft:dandelion", &"minecraft:poppy",
	&"minecraft:blue_orchid", &"minecraft:allium", &"minecraft:oxeye_daisy",
	&"minecraft:cornflower", &"minecraft:lily_of_the_valley", &"minecraft:torchflower",
	&"minecraft:sunflower", &"minecraft:lilac", &"minecraft:peony", &"minecraft:rose_bush"]

@export var flower_dist := 2.0
@export var scan_interval := 20
@export var pollinate_ticks := 30
@export var sting_min := 1000
@export var sting_max := 1200
@export var is_target_goal := false

func _init() -> void:
	controls = 0

func _now() -> int:
	return int(Mc.clock.tick_count) if Mc.clock != null else 0

func _flower_ids() -> Array:
	var ids: Array = Mc.blocks.in_tag(&"minecraft:bee_attractive")
	for f in FLOWERS:
		if not ids.has(f):
			ids.append(f)
	return ids

func _flower_near(e: McEntity) -> bool:
	var ids := _flower_ids()
	var p := e.global_position
	var base := Vector3i(floori(p.x), floori(p.y), floori(p.z))
	for dy in range(-1, 2):
		for dx in range(-2, 3):
			for dz in range(-2, 3):
				var st := Mc.world.get_block(base + Vector3i(dx, dy, dz))
				if st != null and st.def_id in ids:
					return true
	return false

func _scan_flower(e: McEntity) -> void:
	var now := _now()
	if now < int(e.data.get(&"bee_scan_at", 0)):
		return
	e.data[&"bee_scan_at"] = now + scan_interval
	if bool(e.data.get("has_nectar", false)):
		return
	if _flower_near(e):
		e.data["has_nectar"] = true

func _attacker(e: McEntity) -> Node3D:
	var v: Variant = e.data.get("hurt_by")
	if v is Node3D and is_instance_valid(v as Node3D):
		var n := v as Node3D
		if n is McEntity and (n as McEntity).health <= 0.0:
			return null
		if n is McPlayer and (n as McPlayer).health <= 0.0:
			return null
		return n
	return null

func _expired(e: McEntity) -> bool:
	if not e.data.has("hurt_until"):
		return false
	return _now() > int(e.data["hurt_until"])

func can_start(e: McEntity) -> bool:
	if e.data.has("sting_death_at"):
		return true
	if _attacker(e) != null and not _expired(e):
		return true
	_scan_flower(e)
	return bool(e.data.get("has_nectar", false))

func can_continue(e: McEntity) -> bool:
	if e.data.has("sting_death_at"):
		return true
	var a := _attacker(e)
	if a != null and not _expired(e) \
			and e.global_position.distance_to(a.global_position) <= e.def.follow_range * 1.5:
		return true
	return bool(e.data.get("has_nectar", false))

func start(e: McEntity) -> void:
	if e.data.has("sting_death_at"):
		return
	var a := _attacker(e)
	if a != null and not _expired(e):
		e.data["target"] = a
		return
	if bool(e.data.get("has_nectar", false)):
		e.data[&"pollinate_until"] = _now() + int(_RU.number(&"bee_pollinate_ticks",
			float(pollinate_ticks)))

func stop(e: McEntity) -> void:
	if e.data.has("sting_death_at"):
		return
	e.data.erase("target")
	e.data.erase("look_at")

func tick(e: McEntity) -> void:
	if e.data.has("sting_death_at"):
		if _now() >= int(e.data["sting_death_at"]):
			e.data.erase("sting_death_at")
			e.damage(999.0, {"kind": &"attack"})
		return
	var a := _attacker(e)
	if a != null:
		if int(e.data.get(&"cd_melee_attack", 0)) > 0:
			e.data["stung"] = true
			e.data["sting_death_at"] = _now() + e.rng.randi_range(
				int(_RU.number(&"bee_sting_death_min", float(sting_min))),
				int(_RU.number(&"bee_sting_death_max", float(sting_max))))
			e.data.erase("target")
			e.data.erase("hurt_by")
			e.data.erase("hurt_until")
			e.data.erase("panic_until")
			return
		e.data["target"] = a
		return
	if bool(e.data.get("has_nectar", false)):
		_grow_below(e)

func _grow_below(e: McEntity) -> void:
	if _now() >= int(e.data.get(&"pollinate_until", 0)):
		e.data.erase("has_nectar")
		return
	if _now() < int(e.data.get(&"bee_grow_at", 0)):
		return
	e.data[&"bee_grow_at"] = _now() + 5
	var p := e.global_position
	var base := Vector3i(floori(p.x), floori(p.y), floori(p.z))
	for dy in range(1, 5):
		for dx in range(-1, 2):
			for dz in range(-1, 2):
				var cell := base + Vector3i(dx, -dy, dz)
				var st := Mc.world.get_block(cell)
				if st == null or st.is_air():
					continue
				var d := st.def()
				if d == null or not d.properties.has(&"age"):
					continue
				var allowed: Array = d.properties[&"age"]
				if allowed.is_empty():
					continue
				var age := int(st.get_prop(&"age"))
				if age >= int(allowed[allowed.size() - 1]):
					continue
				Mc.world.edit(cell, st.with({&"age": age + 1}), &"pack")
				return
