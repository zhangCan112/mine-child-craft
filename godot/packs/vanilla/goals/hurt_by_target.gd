class_name HurtByTarget
extends McGoal

@export var is_target_goal := true

func _init() -> void:
	controls = 0

func _attacker(e: McEntity) -> Node3D:
	var v: Variant = e.data.get("hurt_by")
	if is_instance_valid(v) and v is Node3D:
		return v as Node3D
	return null

func _owner_node(e: McEntity) -> Node:
	var v: Variant = e.data.get("owner")
	if v is int:
		var n: Variant = instance_from_id(int(v))
		if n is Node:
			return n as Node
	if is_instance_valid(v) and v is Node:
		return v as Node
	return null

func _alive(n: Node3D) -> bool:
	if n is McEntity:
		return (n as McEntity).health > 0.0
	if n is McPlayer:
		return (n as McPlayer).health > 0.0
	return false

func _expired(e: McEntity) -> bool:
	if not e.data.has("hurt_until"):
		return false
	if Mc.clock == null:
		return false
	return int(Mc.clock.tick_count) > int(e.data["hurt_until"])

func _bites_owner(e: McEntity, a: Node3D) -> bool:
	if not bool(e.data.get("tamed", false)):
		return false
	var o := _owner_node(e)
	return o != null and a == o

func can_start(e: McEntity) -> bool:
	var a := _attacker(e)
	if a == null or not _alive(a):
		return false
	if _expired(e):
		e.data.erase("hurt_by")
		e.data.erase("hurt_until")
		return false
	if _bites_owner(e, a):
		e.data.erase("hurt_by")
		return false
	return true

func can_continue(e: McEntity) -> bool:
	var t := e.target()
	if t == null or not is_instance_valid(t) or not _alive(t):
		return false
	if _expired(e):
		e.data.erase("hurt_by")
		e.data.erase("hurt_until")
		return false
	if e.def != null and e.global_position.distance_to(t.global_position) > e.def.follow_range * 1.5:
		return false
	return true

func start(e: McEntity) -> void:
	e.data["target"] = _attacker(e)

func stop(e: McEntity) -> void:
	e.data.erase("target")
