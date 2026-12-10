class_name Climb
extends McGoal

@export var is_target_goal := false

func _init() -> void:
	controls = McGoal.JUMP

func can_start(_e: McEntity) -> bool:
	return false
