class_name RestrictSun
extends McGoal

@export var is_target_goal := false

func _init() -> void:
	controls = McGoal.MOVE

func can_start(_e: McEntity) -> bool:
	return false
