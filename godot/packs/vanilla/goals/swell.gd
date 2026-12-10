class_name Swell
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var is_target_goal := false

func _init() -> void:
	controls = McGoal.MOVE

func _trigger_dist() -> float:
	return _RU.number(&"creeper_trigger_dist", 3.0)

func _abort_dist() -> float:
	return _RU.number(&"creeper_abort_dist", 6.0)

func _fuse_ticks() -> int:
	return int(_RU.number(&"creeper_fuse_ticks", 30.0))

func _target_ok(e: McEntity) -> bool:
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return false
	var d := e.global_position.distance_to(t.global_position)
	var aim := t.global_position + Vector3(0, 1.0, 0)
	return d <= _trigger_dist() and e.can_see(aim)

func can_start(e: McEntity) -> bool:
	return _target_ok(e)

func can_continue(e: McEntity) -> bool:
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return false
	return e.global_position.distance_to(t.global_position) <= _abort_dist() \
		and e.can_see(t.global_position + Vector3(0, 1.0, 0))

func start(e: McEntity) -> void:
	if not e.data.has("fuse"):
		e.data["fuse"] = 0

func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase("swell_scale")

func tick(e: McEntity) -> void:
	var fuse := int(e.data.get("fuse", 0))
	var ticks := _fuse_ticks()
	fuse = mini(fuse + 1, ticks)
	if fuse >= ticks and ticks > 0:
		e.data["fuse"] = fuse
		_blow(e)
		return
	e.data["fuse"] = fuse
	var period := int(_RU.number(&"swell_flash_period", 4.0))
	e.data["swell_flash"] = period > 0 and fuse % period < period / 2
	var scale := lerpf(1.0, _RU.number(&"creeper_swell_scale", 1.0), float(fuse) / float(ticks))
	e.data["swell_scale"] = scale

func _blow(e: McEntity) -> void:
	Mc.world.explode(e.global_position, _RU.number(&"creeper_power", 0.0), e)
	e.despawn(true)
