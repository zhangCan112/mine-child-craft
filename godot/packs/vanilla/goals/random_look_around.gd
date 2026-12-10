class_name RandomLookAround
extends McGoal

const LOOK_DIST := 4.0

@export var chance := 60
@export var is_target_goal := false

var _looking := false

func _init() -> void:
	controls = McGoal.LOOK

func can_start(e: McEntity) -> bool:
	if _looking:
		return false
	if chance <= 0:
		return false
	return e.rng.randf() < 1.0 / float(chance)

func can_continue(e: McEntity) -> bool:
	return _looking

func start(e: McEntity) -> void:
	_looking = true

func stop(e: McEntity) -> void:
	_looking = false
	e.data.erase("look_at")

func tick(e: McEntity) -> void:
	var ang := e.rng.randf_range(0.0, TAU)
	var p := e.global_position
	e.data["look_at"] = p + Vector3(cos(ang) * LOOK_DIST, 0.0, sin(ang) * LOOK_DIST)
