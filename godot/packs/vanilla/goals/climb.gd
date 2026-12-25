class_name Climb
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var is_target_goal := false

func _init() -> void:
	controls = McGoal.JUMP

func can_start(e: McEntity) -> bool:
	return e.is_on_wall() and e.target() != null

func can_continue(e: McEntity) -> bool:
	return e.is_on_wall() and e.target() != null

func start(e: McEntity) -> void:
	pass

func stop(e: McEntity) -> void:
	e.data.erase("wish_y")

func tick(e: McEntity) -> void:
	e.data["wish_y"] = _RU.number(&"climb_speed", 0.2)
