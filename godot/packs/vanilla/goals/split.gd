class_name Split
extends McGoal

@export var is_target_goal := false

func _init() -> void:
	controls = 0

func can_start(e: McEntity) -> bool:
	return int(e.data.get("size", 1)) > 1 and e.health <= 0.0

func can_continue(_e: McEntity) -> bool:
	return false
