class_name PandaGene
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const GENES: Array[StringName] = [&"normal", &"aggressive", &"weak",
	&"playful", &"lazy", &"worried"]

@export var roll_interval := 600
@export var is_target_goal := false

var _swung := false

func _init() -> void:
	controls = 0

func _now() -> int:
	return int(Mc.clock.tick_count) if Mc.clock != null else 0

func _gene(e: McEntity) -> StringName:
	return StringName(String(e.data.get("gene", &"normal")))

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

func _retaliates(e: McEntity) -> bool:
	return _gene(e) != &"worried" and _gene(e) != &"weak"

func _ensure_gene(e: McEntity) -> void:
	if e.data.has("gene"):
		return
	e.data["gene"] = GENES[e.rng.randi_range(0, GENES.size() - 1)]

func _roll_due(e: McEntity) -> bool:
	if not e.data.has(&"panda_roll_at"):
		e.data[&"panda_roll_at"] = _now() + int(_RU.number(&"panda_roll_interval",
			float(roll_interval)))
		return false
	return _now() >= int(e.data[&"panda_roll_at"])

func can_start(e: McEntity) -> bool:
	_ensure_gene(e)
	if _gene(e) == &"playful" and _roll_due(e):
		return true
	if _attacker(e) == null or _expired(e):
		return false
	return true

func can_continue(e: McEntity) -> bool:
	if int(e.data.get(&"panda_mode", 0)) == 2:
		return false
	if _attacker(e) == null or _expired(e):
		return false
	if not _retaliates(e):
		return true
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return false
	if t is McEntity and (t as McEntity).health <= 0.0:
		return false
	if t is McPlayer and (t as McPlayer).health <= 0.0:
		return false
	return e.global_position.distance_to(t.global_position) \
		<= e.def.follow_range * 1.5

func start(e: McEntity) -> void:
	_swung = false
	if _attacker(e) == null or _expired(e):
		e.data[&"panda_mode"] = 2
		e.data[&"panda_roll_at"] = _now() + int(_RU.number(&"panda_roll_interval",
			float(roll_interval)))
		e.play_anim(&"roll")
		return
	if not _retaliates(e):
		e.data[&"panda_mode"] = 1
		e.data.erase("target")
		return
	e.data[&"panda_mode"] = 0
	e.data["target"] = _attacker(e)
func stop(e: McEntity) -> void:
	e.data.erase(&"panda_mode")
	e.data.erase("look_at")
	e.data.erase("target")

func tick(e: McEntity) -> void:
	if int(e.data.get(&"panda_mode", 0)) == 2:
		e.data.erase(&"panda_mode")
		return
	if _attacker(e) == null:
		e.data.erase("target")
		e.data.erase("hurt_by")
		return
	if not _retaliates(e):
		e.data.erase("target")
		return
	var t := e.target()
	if t == null or not is_instance_valid(t):
		t = _attacker(e)
		if t != null:
			e.data["target"] = t
		_swung = false
		return
	if _gene(e) == &"normal" or _gene(e) == &"playful":
		if int(e.data.get(&"cd_melee_attack", 0)) > 0 and not _swung:
			_swung = true
			e.data.erase("target")
			e.data.erase("hurt_by")
			e.data.erase("panic_until")
