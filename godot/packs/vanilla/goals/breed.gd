class_name Breed
extends McGoal

@export var breed_item: StringName = &""
@export var is_target_goal := false

func _init() -> void:
	controls = McGoal.MOVE

func can_start(_e: McEntity) -> bool:
	return false

func can_continue(_e: McEntity) -> bool:
	return false
