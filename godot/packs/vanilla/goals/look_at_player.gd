class_name LookAtPlayer
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var distance := 8.0
@export var is_target_goal := false

func _init() -> void:
	controls = McGoal.LOOK

func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null

func can_start(e: McEntity) -> bool:
	var p := _player()
	if p == null:
		return false
	return e.global_position.distance_to(p.global_position) <= _RU.number(&"look_distance", distance)

func can_continue(e: McEntity) -> bool:
	return can_start(e)

func stop(e: McEntity) -> void:
	e.data.erase("look_at")

func tick(e: McEntity) -> void:
	if can_start(e):
		e.data["look_at"] = _player().eye_pos()
