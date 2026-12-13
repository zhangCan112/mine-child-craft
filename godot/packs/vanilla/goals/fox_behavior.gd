class_name FoxBehavior
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const PREY: Array[StringName] = [&"minecraft:chicken", &"minecraft:rabbit"]

@export var wake_dist := 6.0
@export var pounce_min := 2.5
@export var pounce_max := 6.0
@export var pounce_cooldown := 100
@export var is_target_goal := false

var _sleeping := false

func _init() -> void:
	controls = McGoal.MOVE | McGoal.LOOK

func _now() -> int:
	return int(Mc.clock.tick_count) if Mc.clock != null else 0

func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null

func _cell(e: McEntity) -> Vector3i:
	var p := e.global_position
	return Vector3i(floori(p.x), floori(p.y), floori(p.z))

func _night(e: McEntity) -> bool:
	var max_l := _RU.number(&"sky_light_max", 0.0)
	if max_l <= 0.0:
		return true
	var factor := float(Mc.world.get_sky_light(_cell(e))) / max_l
	return factor < _RU.number(&"night_factor_max", 0.0)

func _hurt_by(e: McEntity) -> Node3D:
	var v: Variant = e.data.get("hurt_by")
	if v is Node3D and is_instance_valid(v as Node3D):
		return v as Node3D
	return null

func _prey_near(e: McEntity) -> McEntity:
	var best: McEntity = null
	var best_d := INF
	for o_v in Mc.entities.overlap(e.global_position,
			_RU.number(&"fox_pounce_max", pounce_max)):
		var o := o_v as McEntity
		if o == null or o == e or o.def == null or o.health <= 0.0:
			continue
		if not (o.def.id in PREY):
			continue
		var d := e.global_position.distance_to(o.global_position)
		if d >= _RU.number(&"fox_pounce_min", pounce_min) and d < best_d:
			best_d = d
			best = o
	return best

func _wake_up(e: McEntity) -> bool:
	if _night(e):
		return true
	if _hurt_by(e) != null:
		return true
	if e.target() != null:
		return true
	var p := _player()
	if p != null and p.pose != &"sneak" \
			and e.global_position.distance_to(p.global_position) <= wake_dist:
		return true
	return false

func can_start(e: McEntity) -> bool:
	if _now() < int(e.data.get(&"fox_pounce_cd", 0)):
		return false
	if not _night(e):
		if _wake_up(e):
			return false
		return e.is_on_floor()
	if e.target() != null or _hurt_by(e) != null:
		return false
	return e.is_on_floor() and _prey_near(e) != null

func can_continue(e: McEntity) -> bool:
	if not _sleeping:
		return false
	return not _wake_up(e)

func start(e: McEntity) -> void:
	if not _night(e):
		_sleep(e)
		return
	var t := _prey_near(e)
	if t == null:
		return
	var to_p := t.global_position - e.global_position
	var d := maxf(to_p.length(), 0.5)
	var dir := Vector3(to_p.x, 0.0, to_p.z)
	if dir.length() < 0.01:
		dir = Vector3.FORWARD
	dir = dir.normalized()
	var up := _RU.number(&"fox_pounce_velocity", 0.42) * 20.0
	e.launch(dir * (d / 10.0) * 20.0 + Vector3(0, up, 0))
	e.play_anim(&"pounce")
	e.data[&"fox_pounce_cd"] = _now() + int(_RU.number(&"fox_pounce_cooldown",
		float(pounce_cooldown)))

func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase("look_at")
	if _sleeping:
		_unsleep(e)

func tick(e: McEntity) -> void:
	if _sleeping:
		e.stop_nav()

func _sleep(e: McEntity) -> void:
	_sleeping = true
	e.data["sleeping"] = true
	e.stop_nav()
	e.data.erase("look_at")
	var vis := e.get_node_or_null(^"Visual")
	if vis != null:
		var head := vis.find_child("head_mesh", true, false)
		if head is Node3D:
			(head as Node3D).visible = false
		var sh := vis.find_child("head_sleeping", true, false)
		if sh is Node3D:
			(sh as Node3D).visible = true
	e.play_anim(&"sleep")

func _unsleep(e: McEntity) -> void:
	_sleeping = false
	e.data.erase("sleeping")
	var vis := e.get_node_or_null(^"Visual")
	if vis != null:
		var head := vis.find_child("head_mesh", true, false)
		if head is Node3D:
			(head as Node3D).visible = true
		var sh := vis.find_child("head_sleeping", true, false)
		if sh is Node3D:
			(sh as Node3D).visible = false
