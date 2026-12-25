class_name Tempt
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var item: StringName = &"minecraft:wheat"
@export var items: Array[StringName] = []
@export var speed_mult := 1.0
@export var is_target_goal := false

var _nav_cell := Vector3i(1 << 28, 0, 1 << 28)
var _stopped := false

func _init() -> void:
	controls = McGoal.MOVE

func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null

func _holding(p: McPlayer) -> bool:
	var i := maxi(p.selected_slot, 0)
	var st := p.inventory.get_slot(i)
	if st == null or st.count <= 0:
		return false
	if items.is_empty():
		return st.item_id == item
	return st.item_id in items

func can_start(e: McEntity) -> bool:
	var p := _player()
	if p == null or not _holding(p):
		return false
	return e.global_position.distance_to(p.global_position) <= _RU.number(&"tempt_range", 10.0)

func can_continue(e: McEntity) -> bool:
	return can_start(e)

func start(e: McEntity) -> void:
	if not is_equal_approx(speed_mult, 1.0):
		e.data[&"speed_mult"] = speed_mult
	else:
		e.data[&"speed_mult"] = _RU.number(&"follow_speed_mult", speed_mult)
	e.play_anim(&"walk")
	_stopped = false

func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase(&"speed_mult")
	e.data.erase("look_at")
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	_stopped = false

func tick(e: McEntity) -> void:
	var p := _player()
	if p == null:
		return
	e.data["look_at"] = p.eye_pos()
	var dist := e.global_position.distance_to(p.global_position)
	if dist <= _RU.number(&"tempt_stop_dist", 0.0):
		if not _stopped:
			_stopped = true
			_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
			e.stop_nav()
			e.nav_finished.emit(true)
		return
	if _stopped:
		_stopped = false
	var cell := Vector3i(floori(p.global_position.x), 0, floori(p.global_position.z))
	if cell != _nav_cell:
		_nav_cell = cell
		e.nav_to(p.global_position)
