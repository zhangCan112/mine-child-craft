class_name SlimeHopAttack
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var is_target_goal := false

var _cd := 0

func _init() -> void:
	controls = McGoal.LOOK

func _alive(n: Node) -> bool:
	if n == null or not is_instance_valid(n):
		return false
	if n is McEntity:
		return (n as McEntity).health > 0.0
	if n is McPlayer:
		return (n as McPlayer).health > 0.0
	return false

func _reach(e: McEntity) -> float:
	var t := e.target()
	var pad := _RU.number(&"melee_reach_pad", 0.0)
	var mine := e.def.hitbox.x * 0.5
	var theirs := 0.3
	if t is McEntity:
		theirs = (t as McEntity).def.hitbox.x * 0.5
	elif t is McPlayer:
		theirs = 0.3
	return mine + theirs + pad

func can_start(e: McEntity) -> bool:
	var t := e.target()
	return t != null and _alive(t)

func can_continue(e: McEntity) -> bool:
	return can_start(e)

func start(e: McEntity) -> void:
	_cd = 0

func stop(_e: McEntity) -> void:
	pass

func tick(e: McEntity) -> void:
	if _cd > 0:
		_cd -= 1
		return
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return
	if e.global_position.distance_to(t.global_position) > _reach(e):
		return
	var dmg := maxf(_RU.entry(&"mob_attack", e.def.id, 0.0) + _RU.damage_bonus(e), 0.0)
	if dmg <= 0.0:
		return
	t.damage(dmg, {"kind": &"attack", "attacker": e})
	var speed := _RU.entry(&"mob_attack_speed", e.def.id, 1.0)
	if speed <= 0.0:
		speed = 1.0
	_cd = int(20.0 / speed)
	e.data["_atk_anim"] = 8.0
	e.play_anim(&"attack")
