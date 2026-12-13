class_name NearestAttackableTarget
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var requires_darkness := false
@export var anger_on_look := false
@export var is_target_goal := true

func _init() -> void:
	controls = 0

func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null

func _light_ok(e: McEntity) -> bool:
	if not requires_darkness:
		return true
	var cell := Vector3i(floori(e.global_position.x), floori(e.global_position.y), floori(e.global_position.z))
	var sky := Mc.world.get_sky_light(cell)
	var block := Mc.world.get_block_light(cell)
	return maxi(sky, block) <= int(_RU.number(&"spider_hostile_sky_light", 0.0))

func can_start(e: McEntity) -> bool:
	if anger_on_look and not bool(e.data.get("angry", false)):
		return false
	var p := _player()
	if p == null:
		return false
	if e.global_position.distance_to(p.global_position) > e.def.follow_range:
		return false
	return _light_ok(e) and e.can_see(p.global_position + Vector3(0, 1.0, 0))

func can_continue(e: McEntity) -> bool:
	var t := e.target()
	return t != null and is_instance_valid(t) and _light_ok(e)

func start(e: McEntity) -> void:
	e.data["target"] = _player()

func stop(e: McEntity) -> void:
	e.data.erase("target")
