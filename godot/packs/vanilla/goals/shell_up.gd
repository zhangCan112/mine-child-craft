class_name ShellUp
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var trigger_dist := 3.0
@export var hold_ticks := 100
@export var is_target_goal := false

var _left := 0
var _last_hurt: Node3D = null

func _init() -> void:
	controls = McGoal.MOVE

func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null

func _hurt_by(e: McEntity) -> Node3D:
	var v: Variant = e.data.get("hurt_by")
	if v is Node3D and is_instance_valid(v as Node3D):
		return v as Node3D
	return null

func can_start(e: McEntity) -> bool:
	var h := _hurt_by(e)
	if h != null and h != _last_hurt:
		return true
	var p := _player()
	return p != null and e.global_position.distance_to(p.global_position) \
		<= _RU.number(&"shell_trigger_dist", trigger_dist)

func can_continue(e: McEntity) -> bool:
	return _left < int(_RU.number(&"shell_ticks", float(hold_ticks)))

func start(e: McEntity) -> void:
	_left = 0
	_last_hurt = _hurt_by(e)
	e.data["shell"] = true
	e.stop_nav()
	e.play_anim(&"idle")

func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase("shell")
	_left = 0

func tick(e: McEntity) -> void:
	var h := _hurt_by(e)
	if h != null:
		_last_hurt = h
	_left += 1
	e.stop_nav()
