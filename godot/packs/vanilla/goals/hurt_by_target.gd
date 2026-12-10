class_name HurtByTarget
extends McGoal

@export var is_target_goal := true

func _init() -> void:
	controls = 0

func _attacker(e: McEntity) -> Node3D:
	var v: Variant = e.data.get("hurt_by")
	if v is Node3D and is_instance_valid(v as Node3D):
		return v as Node3D
	return null

func _alive(n: Node3D) -> bool:
	if n is McEntity:
		return (n as McEntity).health > 0.0
	if n is McPlayer:
		return (n as McPlayer).health > 0.0
	return false

func can_start(e: McEntity) -> bool:
	var a := _attacker(e)
	return a != null and _alive(a)

func can_continue(e: McEntity) -> bool:
	var t := e.target()
	return t != null and is_instance_valid(t) and _alive(t)

func start(e: McEntity) -> void:
	e.data["target"] = _attacker(e)

func stop(e: McEntity) -> void:
	e.data.erase("target")
