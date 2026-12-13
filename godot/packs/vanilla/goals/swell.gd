class_name Swell
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const DECAY_GRACE := 10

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

func _building(e: McEntity) -> bool:
	return _target_ok(e) or bool(e.data.get("primed", false))

func can_start(e: McEntity) -> bool:
	return _building(e) or int(e.data.get("fuse", 0)) > 0

func can_continue(e: McEntity) -> bool:
	return can_start(e)

func start(e: McEntity) -> void:
	if not e.data.has("fuse"):
		e.data["fuse"] = 0

func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase("swell_flash")
	e.data.erase("decay_from")

func tick(e: McEntity) -> void:
	var fuse := int(e.data.get("fuse", 0))
	var ticks := _fuse_ticks()
	if _building(e):
		e.data.erase("decay_from")
		fuse = mini(fuse + 1, ticks)
		if fuse >= ticks and ticks > 0:
			e.data["fuse"] = fuse
			_blow(e)
			return
	else:
		fuse = _decay(e, fuse)
		if fuse <= 0:
			_clear_swell(e)
			return
		e.data["fuse"] = fuse
		_reset_swell_visual(e)
		return
	e.data["fuse"] = fuse
	var s := float(fuse) / float(maxi(ticks, 1))
	var f := 1.0 + sin(s * 100.0) * s * 0.01
	var xz := (1.0 + s * 0.4) * f
	var y := (1.0 + s * 0.1) / f
	e.data["swell_vec"] = Vector3(xz, y, xz)
	e.data["swell_scale"] = lerpf(1.0, _RU.number(&"creeper_swell_scale", 1.0), s)
	var period := int(_RU.number(&"swell_flash_period", 4.0))
	e.data["swell_flash"] = period > 0 and fuse % period < period / 2

func _reset_swell_visual(e: McEntity) -> void:
	e.data.erase("swell_vec")
	e.data.erase("swell_scale")
	e.data.erase("swell_flash")

func _decay(e: McEntity, fuse: int) -> int:
	if fuse <= 0:
		return 0
	var now := int(Mc.clock.tick_count)
	if not e.data.has("decay_from"):
		e.data["decay_from"] = now
		return fuse
	if now - int(e.data["decay_from"]) < DECAY_GRACE:
		return fuse
	if now % 2 == 0:
		fuse = maxi(fuse - 1, 0)
	return fuse

func _clear_swell(e: McEntity) -> void:
	e.data.erase("primed")
	e.data.erase("fuse")
	e.data.erase("decay_from")
	e.data.erase("swell_vec")
	e.data.erase("swell_scale")
	e.data.erase("swell_flash")

func _blow(e: McEntity) -> void:
	var pwr := _RU.number(&"creeper_power", 0.0)
	if bool(e.data.get("charged", false)):
		pwr *= 2.0
	Mc.world.explode(e.global_position, pwr, e)
	e.data["no_loot"] = true
	e.despawn(false)
