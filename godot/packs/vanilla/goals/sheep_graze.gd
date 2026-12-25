class_name SheepGraze
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var interval := 400
@export var graze_ticks := 40
@export var is_target_goal := false

var _left := 0

func _init() -> void:
	controls = McGoal.MOVE

func _now() -> int:
	return int(Mc.clock.tick_count) if Mc.clock != null else 0

func _interval() -> int:
	return int(_RU.number(&"sheep_graze_interval", float(interval)))

func _hold() -> int:
	return int(_RU.number(&"sheep_graze_ticks", float(graze_ticks)))

func _grass_below(e: McEntity) -> bool:
	var p := e.global_position
	var st := Mc.world.get_block(Vector3i(floori(p.x), floori(p.y) - 1, floori(p.z)))
	return st != null and st.def_id == &"minecraft:grass_block"

func _due(e: McEntity) -> bool:
	if bool(e.data.get("force_graze", false)):
		return true
	if not e.data.has(&"graze_next_tick"):
		e.data[&"graze_next_tick"] = _now() + _interval()
		return false
	return _now() >= int(e.data[&"graze_next_tick"])

func can_start(e: McEntity) -> bool:
	if bool(e.data.get("baby", false)):
		return false
	if not _due(e):
		return false
	return _grass_below(e)

func can_continue(e: McEntity) -> bool:
	return _left < _hold()

func start(e: McEntity) -> void:
	_left = 0
	e.stop_nav()
	e.play_anim(&"grazing.v2")

func stop(e: McEntity) -> void:
	e.stop_nav()
	_left = 0
	_finish(e)

func tick(e: McEntity) -> void:
	_left += 1
	e.stop_nav()

func _finish(e: McEntity) -> void:
	e.data.erase("force_graze")
	e.data[&"graze_next_tick"] = _now() + _interval()
	var p := e.global_position
	var cell := Vector3i(floori(p.x), floori(p.y) - 1, floori(p.z))
	var st := Mc.world.get_block(cell)
	if st != null and st.def_id == &"minecraft:grass_block":
		Mc.world.edit(cell, Mc.blocks.state(&"minecraft:dirt"), &"pack")
	if not bool(e.data.get("sheared", false)):
		return
	e.data.erase("sheared")
	var vis := e.get_node_or_null(^"Visual")
	if vis == null:
		return
	for n in vis.find_children("wool*", "", true, false):
		if n is Node3D:
			(n as Node3D).visible = true
