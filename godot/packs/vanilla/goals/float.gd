class_name FloatGoal
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var slow_fall := false
@export var is_target_goal := false

func _init() -> void:
	controls = McGoal.JUMP

func _feet_in_fluid(e: McEntity) -> bool:
	var p := e.global_position
	var cell := Vector3i(floori(p.x), floori(p.y + 0.1), floori(p.z))
	var st := Mc.world.get_block(cell)
	return st != null and st.def() != null and st.def().is_fluid

func can_start(e: McEntity) -> bool:
	if slow_fall:
		return not e.is_on_floor()
	return _feet_in_fluid(e)

func can_continue(e: McEntity) -> bool:
	return can_start(e)

func start(e: McEntity) -> void:
	if slow_fall:
		e.data[&"slow_fall"] = _RU.number(&"chicken_slow_fall", 1.0)

func stop(e: McEntity) -> void:
	e.data.erase("wish_y")
	if slow_fall:
		e.data.erase(&"slow_fall")

func tick(e: McEntity) -> void:
	if slow_fall:
		return
	e.data["wish_y"] = 1.0
