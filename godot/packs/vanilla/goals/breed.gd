class_name Breed
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const SCAN_DIST := 8.0
const MATE_STOP := 2.5
const CONTINUE_DIST := 10.0

@export var breed_item: StringName = &""
@export var is_target_goal := false

var _mate: McEntity = null

func _init() -> void:
	controls = McGoal.MOVE

func _tick_now() -> int:
	return int(Mc.clock.tick_count) if Mc.clock != null else 0

func _in_love(e: McEntity, now: int) -> bool:
	return int(e.data.get("love_until", 0)) > now or int(e.data.get("love", 0)) > 0

func _valid_mate(e: McEntity, other: McEntity, now: int) -> bool:
	if other == null or other == e or not is_instance_valid(other):
		return false
	if other.def == null or other.def.id != e.def.id:
		return false
	if other.health <= 0.0:
		return false
	if bool(other.data.get("baby", false)):
		return false
	if int(other.data.get("breed_cd_until", 0)) > now:
		return false
	return _in_love(other, now)

func _find_mate(e: McEntity, now: int) -> McEntity:
	var best: McEntity = null
	var best_d := SCAN_DIST
	for other in Mc.entities.all():
		if not _valid_mate(e, other, now):
			continue
		var d := e.global_position.distance_to(other.global_position)
		if d <= best_d:
			best_d = d
			best = other
	return best

func can_start(e: McEntity) -> bool:
	if e == null or e.def == null:
		return false
	if bool(e.data.get("baby", false)):
		return false
	if Mc.clock == null:
		return false
	var now := _tick_now()
	if int(e.data.get("breed_cd_until", 0)) > now:
		return false
	if not _in_love(e, now):
		return false
	_mate = _find_mate(e, now)
	return _mate != null

func can_continue(e: McEntity) -> bool:
	if Mc.clock == null:
		return false
	var now := _tick_now()
	if not _valid_mate(e, _mate, now):
		return false
	if not _in_love(e, now):
		return false
	return e.global_position.distance_to(_mate.global_position) <= CONTINUE_DIST

func start(e: McEntity) -> void:
	e.play_anim(&"walk")

func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase("look_at")
	_mate = null

func tick(e: McEntity) -> void:
	if _mate == null or not is_instance_valid(_mate):
		_mate = null
		return
	var now := _tick_now()
	if int(e.data.get("love", 0)) > 0:
		e.data["love"] = int(e.data["love"]) - 1
	if int(e.data.get("breed_cd_until", 0)) > now or int(_mate.data.get("breed_cd_until", 0)) > now:
		_mate = null
		return
	e.data["look_at"] = _mate.global_position + Vector3(0, _mate.def.hitbox.y * 0.5, 0)
	var d := e.global_position.distance_to(_mate.global_position)
	if d > MATE_STOP:
		e.nav_to(_mate.global_position)
		return
	e.stop_nav()
	_finish(e, now)

func _finish(e: McEntity, now: int) -> void:
	var mate := _mate
	if mate == null or not is_instance_valid(mate):
		_mate = null
		return
	var mid := (e.global_position + mate.global_position) * 0.5
	var cd := int(_RU.number(&"breed_cooldown_ticks", 6000.0))
	for pair_member in [e, mate]:
		pair_member.data.erase("love_until")
		pair_member.data.erase("love")
		pair_member.data["breed_cd_until"] = now + cd
		pair_member.data["persistent"] = true
	if e.def != null and e.def.id == &"minecraft:turtle":
		e.data["has_egg"] = true
		var belly := e.find_child("eggbelly", true, false)
		if belly is Node3D:
			(belly as Node3D).visible = true
	else:
		Mc.entities.spawn(e.def.id, mid, {"baby": true, "baby_until": now + 24000, "persistent": true})
	Mc.entities.spawn(&"mc:xp_orb", mid, {"value": e.rng.randi_range(1, 7)})
	_mate = null
