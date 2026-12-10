class_name LeapAtTarget
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var leap_dist := 4.0
@export var cooldown := 40
@export var is_target_goal := false

func _init() -> void:
	controls = McGoal.JUMP

func _leap_dist() -> float:
	return _RU.number(&"spider_leap_dist", leap_dist)

func can_start(e: McEntity) -> bool:
	if int(e.data.get(&"leap_cd", 0)) != 0 or not e.is_on_floor():
		return false
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return false
	return e.global_position.distance_to(t.global_position) <= _leap_dist()

func can_continue(e: McEntity) -> bool:
	var t := e.target()
	return t != null and is_instance_valid(t)

func start(e: McEntity) -> void:
	_leap(e)
	e.data[&"leap_cd"] = int(_RU.number(&"spider_leap_cooldown", float(cooldown)))

func stop(e: McEntity) -> void:
	pass

func tick(e: McEntity) -> void:
	var cd := int(e.data.get(&"leap_cd", 0))
	if cd > 0:
		e.data[&"leap_cd"] = cd - 1

func _leap(e: McEntity) -> void:
	var t := e.target()
	if t == null:
		return
	var to_t := t.global_position - e.global_position
	var dir := Vector3(to_t.x, 0, to_t.z)
	if dir.length() < 0.01:
		return
	var horiz := _RU.number(&"leap_horizontal", 0.0) * 20.0
	var vert := _RU.number(&"leap_vertical", 0.0) * 20.0
	e.launch(dir.normalized() * horiz + Vector3(0, vert, 0))
