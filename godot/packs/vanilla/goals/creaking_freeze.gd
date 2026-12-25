class_name CreakingFreeze
extends McGoal

const GAZE_DIST := 32.0
const GAZE_DOT := 0.7

@export var is_target_goal := false

func _init() -> void:
	controls = McGoal.MOVE | McGoal.LOOK

func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null

func _is_day() -> bool:
	return Mc.clock != null and Mc.clock.sky_light_factor() > 0.5

func _player_look(p: McPlayer) -> Vector3:
	for c in p.get_children():
		var cam := c as Camera3D
		if cam == null or not is_instance_valid(cam):
			continue
		var fwd := cam.global_transform.basis * Vector3(0, 0, -1)
		if absf(wrapf(cam.rotation.y, -PI, PI)) > PI * 0.5:
			fwd = -fwd
		return fwd
	return Basis(Vector3.UP, p.rotation.y) * Vector3(0, 0, -1)

func _gazed(e: McEntity, p: McPlayer) -> bool:
	var eye := p.eye_pos()
	var to := e.global_position + Vector3(0, e.def.hitbox.y * 0.5, 0) - eye
	var d := to.length()
	if d > GAZE_DIST or d < 0.01:
		return false
	if _player_look(p).dot(to / d) <= GAZE_DOT:
		return false
	return e.can_see(eye)

func can_start(e: McEntity) -> bool:
	if _is_day():
		return true
	var p := _player()
	return p != null and _gazed(e, p)

func can_continue(e: McEntity) -> bool:
	return can_start(e)

func start(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase("look_at")
	e.play_anim(&"sway")

func stop(e: McEntity) -> void:
	e.data.erase("frozen_by_gaze")
	e.data.erase("look_at")
	e.stop_nav()

func tick(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase("look_at")
	e.play_anim(&"sway")
	if _is_day():
		e.data.erase("frozen_by_gaze")
		return
	e.data["frozen_by_gaze"] = true
