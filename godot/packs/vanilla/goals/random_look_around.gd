class_name RandomLookAround
extends McGoal

const LOOK_DIST := 4.0

@export var chance := 60
@export var is_target_goal := false

var _look_time := 0
var _look_dir := Vector3.ZERO

func _init() -> void:
	controls = McGoal.LOOK

func can_start(e: McEntity) -> bool:
	if _look_time > 0 or chance <= 0:
		return false
	return e.rng.randf() < 1.0 / float(chance)

func can_continue(_e: McEntity) -> bool:
	return _look_time > 0

func start(e: McEntity) -> void:
	var ang := e.rng.randf_range(0.0, TAU)
	_look_dir = Vector3(cos(ang), 0.0, sin(ang))
	_look_time = e.rng.randi_range(20, 40)

func stop(e: McEntity) -> void:
	_look_time = 0
	_look_dir = Vector3.ZERO
	e.data.erase("look_at")

func tick(e: McEntity) -> void:
	if _look_time > 0:
		_look_time -= 1
	e.data["look_at"] = e.global_position + _look_dir * LOOK_DIST
