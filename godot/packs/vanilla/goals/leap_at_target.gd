class_name LeapAtTarget
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const MIN_LEAP_DIST := 1.5

@export var leap_dist := 4.0
@export var cooldown := 40
@export var is_target_goal := false

var _air_ticks := 0

func _init() -> void:
	controls = McGoal.JUMP

func _leap_dist() -> float:
	return _RU.number(&"spider_leap_dist", leap_dist)

func _cooled(e: McEntity) -> bool:
	var now := int(Mc.clock.tick_count) if Mc.clock != null else 0
	if now < int(e.data.get(&"leap_cd_until", 0)):
		return false
	if not e.data.has(&"leap_cd_until") and int(e.data.get(&"leap_cd", 0)) != 0:
		return false
	return true

func can_start(e: McEntity) -> bool:
	if not _cooled(e) or not e.is_on_floor():
		return false
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return false
	var d := e.global_position.distance_to(t.global_position)
	return d <= _leap_dist() and d >= MIN_LEAP_DIST

func can_continue(e: McEntity) -> bool:
	return _air_ticks < 20 and not (e.is_on_floor() and _air_ticks > 2)

func start(e: McEntity) -> void:
	_leap(e)
	var cd := _RU.scale_ticks(int(_RU.number(&"spider_leap_cooldown", float(cooldown))), e)
	if Mc.clock != null:
		e.data[&"leap_cd_until"] = int(Mc.clock.tick_count) + cd
	e.data[&"leap_cd"] = cd
	_air_ticks = 0

func stop(e: McEntity) -> void:
	pass

func tick(e: McEntity) -> void:
	_air_ticks += 1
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
