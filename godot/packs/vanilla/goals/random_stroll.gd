class_name RandomStroll
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var interval := 120
@export var dist := 10.0
@export var speed_mult := 1.0
@export var is_target_goal := false

var _moving := false

func _init() -> void:
	controls = McGoal.MOVE

func can_start(e: McEntity) -> bool:
	if _moving:
		return false
	var iv := _RU.number(&"wander_interval", float(interval))
	if iv <= 0.0:
		return false
	var scaled := float(_RU.scale_ticks(int(round(iv)), e))
	return e.rng.randf() < 1.0 / scaled

func can_continue(e: McEntity) -> bool:
	return _moving

func start(e: McEntity) -> void:
	e.data[&"speed_mult"] = _RU.number(&"follow_speed_mult", speed_mult)
	e.play_anim(&"walk")
	_moving = true
	if not e.nav_finished.is_connected(_on_nav_done):
		e.nav_finished.connect(_on_nav_done, CONNECT_ONE_SHOT)
	e.nav_to(_pick(e))

func stop(e: McEntity) -> void:
	_moving = false
	if e.nav_finished.is_connected(_on_nav_done):
		e.nav_finished.disconnect(_on_nav_done)
	e.stop_nav()
	e.data.erase(&"speed_mult")

func tick(_e: McEntity) -> void:
	pass

func _pick(e: McEntity) -> Vector3:
	var d := _RU.number(&"wander_dist", dist)
	var p := e.global_position
	return Vector3(p.x + e.rng.randf_range(-d, d), p.y, p.z + e.rng.randf_range(-d, d))

func _on_nav_done(_reached: bool) -> void:
	_moving = false
