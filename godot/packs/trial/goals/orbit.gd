class_name Orbit
extends McGoal

@export var radius := 3.0
@export var step := 0.025

func _init() -> void:
	controls = McGoal.MOVE

func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null

func can_start(e: McEntity) -> bool:
	return _player() != null

func can_continue(e: McEntity) -> bool:
	return can_start(e)

func start(e: McEntity) -> void:
	var p := _player()
	if p == null:
		return
	var off := e.global_position - p.global_position
	e.data["orbit_phase"] = atan2(off.z, off.x)
	e.data["orbit_ticks"] = int(e.data.get("orbit_ticks", 0))

func stop(e: McEntity) -> void:
	e.stop_nav()

func tick(e: McEntity) -> void:
	var p := _player()
	if p == null:
		return
	e.data["orbit_ticks"] = int(e.data.get("orbit_ticks", 0)) + 1
	var ang := float(e.data.get("orbit_phase", 0.0)) + TAU * step
	e.data["orbit_phase"] = ang
	var point := p.global_position + Vector3(cos(ang), 0.0, sin(ang)) * radius
	point.y = e.global_position.y
	e.nav_to(point)
