class_name Jump
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var interval_key: StringName = &"slime_jump_interval"
@export var velocity_key: StringName = &"slime_jump_velocity"
@export var is_target_goal := false

var _airborne := false

func _init() -> void:
	controls = McGoal.JUMP

func can_start(e: McEntity) -> bool:
	if int(e.data.get(&"jump_cd", 0)) != 0 or not e.is_on_floor():
		return false
	return int(_RU.number(interval_key, 0.0)) > 0

func can_continue(e: McEntity) -> bool:
	return can_start(e) or int(e.data.get(&"jump_cd", 0)) > 0

func _interval(e: McEntity) -> int:
	var iv := int(_RU.number(interval_key, 40.0))
	if e.target() != null and is_instance_valid(e.target()):
		return _RU.scale_ticks(maxi(iv / 3, 12), e)
	return _RU.scale_ticks(iv, e)

func start(e: McEntity) -> void:
	_hop(e)
	e.data[&"jump_cd"] = _interval(e)
	e.play_anim(&"walk")

func stop(e: McEntity) -> void:
	pass

func tick(e: McEntity) -> void:
	var cd := int(e.data.get(&"jump_cd", 0))
	if cd > 0:
		cd -= 1
		e.data[&"jump_cd"] = cd
		if cd == 0 and e.is_on_floor():
			_hop(e)
			e.data[&"jump_cd"] = _interval(e)
		elif e.is_on_floor() and _airborne:
			_airborne = false
			e.data["squish"] = 0.35

func _hop(e: McEntity) -> void:
	var dir := Vector3.ZERO
	var t := e.target()
	if t != null and is_instance_valid(t):
		var to_t := t.global_position - e.global_position
		dir = Vector3(to_t.x, 0, to_t.z)
		if dir.length() > 0.01:
			dir = dir.normalized()
			e.data["look_at"] = t.global_position
	var spd := _RU.number(&"slime_jump_speed", 0.0)
	if t != null and is_instance_valid(t):
		spd = maxf(spd, e.def.move_speed * 2.0)
	var vel := _RU.number(velocity_key, 0.0)
	e.data["squish"] = -0.3
	_airborne = true
	e.launch(dir * spd * 20.0 + Vector3(0, vel * 20.0, 0))
